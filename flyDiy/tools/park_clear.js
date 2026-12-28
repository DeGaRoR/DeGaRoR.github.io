#!/usr/bin/env node
// park_clear.js - WS-739. The user 28 Dec via A0, first: "You've added the parking areas to every strip as I've asked. That's okay.
// But you haven't cleared anything. I would really need that you place an area with vegetation exclusion and an appropriate surface
// type below these things, and then you also have a little way towards the runway with a little apron so it can reach it". Then,
// THE RULE THIS TOOL WRITES (the user, 28 Dec evening, via A0): "on the apron, simpler is better. Leave them as they are, only place
// an apron below, and make that a group. If they're close to the runway, no need for an apron. 3 categories; more than 1200 m,
// 1200-600 and shorter. The shorter ones only need a single plane parking for a cessna like plane, 1200-600 a PC6 and a DC3 for more.
// For larger airports, parking spots will be placed on the main apron ... No need for a new place, there is a central apron with
// everything required." (A0 28 Dec: the stand moves with its group: yes; w14's old park goes, its stand onto the apron: yes.)
//
// ONE RULE FOR EVERY LAND STRIP, nothing written per strip (SKIP names the two the rule leaves alone, each with its reason):
//   - A STRIP WITH A MAIN APRON (over 1200 m, a paved area of its own beside it - mainApronOf): no new place. Its plane park
//     (the zone `zp_<id>`) moves onto that apron, MAIN_SPOTS DC-3-class spots in it, clear of the buildings, the objects, the
//     roads, the car parks and the runway; the strip's stand is the first spot, its way out straight onto the centreline.
//   - EVERY OTHER STRIP: its zone and its stand stay where they are. Under them ONE apron (`pk_apron_<id>`): a rounded rectangle
//     sized for one plane of the strip's class, cleared (trees and rocks excluded; its paint kills the grass, the bushes and the
//     sticks - coverAt, G1003), levelled (a ramp), on the strip's own surface and look. Where it lies within JOIN m of the
//     runway's edge it reaches the edge itself (no other piece); farther off, one plain joining way (`pk_way_<id>`, a graded road
//     of the strip's surface, named by the runway's `taxiOutVia`). The zone and its apron are ONE GROUP (`group`): the editor
//     moves them, and the stand in the park, together (27_premises groupMembers / shiftEntry).
//
//   node tools/park_clear.js [--only=w1,w12] [--write] [--json=FILE] [--fixture=FILE]
//     --write      writes the fixture (JSON 1-space, as the ship writes it); without it, a dry run that prints the plan
//     --json=FILE  the plan, strip by strip (the drawing and GATE PARKCLEAR read the same rule through plan())
// Needs a fresh flight_core.js (node tools/build.js first): it composes the island to read the strips' heights.
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname;

// THE CLASS, by the strip's length (one table, the only place these figures live): the plane it parks - its span and length -
// and the joining way's width (ICAO Annex 14 taxiway widths: code B, span 15-24 m, 10.5 m; code C, span 24-36 m, 15 m; a code A
// Cessna's 7.5 m is drawn at code B's 10.5 here, the width a PC-6 already needs on the same island)
const CLASSES = [
  { upTo: 600, name: 'C172 class', span: 11, length: 8.3, way: 10.5 },
  { upTo: 1200, name: 'PC-6 class', span: 16, length: 11, way: 10.5 },
  { upTo: Infinity, name: 'DC-3 class', span: 29, length: 20, way: 15 },
];
const MAIN_SPOTS = 2;       // spots on a main apron
const SPOT_GAP = 3;         // m between two parked planes' wingtips
const SPOT_CLEAR = 3;       // m round a parked plane on a main apron: to the apron's edge, a building's door lane, a road, an object
const BLD = 25;             // m from a building's anchor (a site that holds items) to a parked plane's footprint
const MARGIN = 6;           // m from the parked plane to its apron's edge (the crowns stay off the wings)
const CORNER = 4;           // m, an apron's rounded corners
const CLEAR_TIP = 3;        // m: a parked plane's nose clears the runway's edge by this (reported, the stand is not moved for it)
const JOIN = 15;            // m: an apron this near the runway's edge reaches the edge itself
const FEATHER = 12;         // m: the levelled ground blends into the slope around it over this...
const BANK = 0.25;          // ...or over cut / BANK where the cut or fill is deeper (the feather's steepest bank)
const MAIN_REACH = 40;      // m: a main apron comes this near the runway's box
const MAIN_MIN = 1500;      // m2: a main apron is at least this big
const PAVED = { asphalt: 1, concrete: 1 };   // the looks' classes a main apron is drawn in (RUNWAY_LOOKS cls)
const SKIP = {
  HOME: 'its parks stand on its own apron (af_m_park) and its six stands already',
  tw_ski: "Skyline Altiport has its own parking area (SKYLINE-RESORT's apron)",
};
const isWater = r => +r.surface === 4 || r.look === 'none';
const ROAD_CLS = { grass: 'track', gravel: 'gravel', dirt: 'gravel', sand: 'gravel', asphalt: 'paved', concrete: 'paved', snow: 'track', mud: 'track' };

const classOf = r => CLASSES.find(c => +r.len < c.upTo);
const rr = (v, k) => +(+v).toFixed(k === undefined ? 2 : k);
const polyArea = P => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; };

// THE MAIN APRON of a strip: the biggest area that is not a zone, is drawn in a paved look, is MAIN_MIN m2 or more and comes within
// MAIN_REACH m of the runway's box. Only a DC-3-class strip (over 1200 m) parks on one. null: none
function mainApronOf(PG, L, r) {
  const box = PG.runwayBox(r, MAIN_REACH);
  let best = null;
  for (const a of L.areas || []) {
    if (!a || PG.zoneOfArea(a) || !Array.isArray(a.poly) || a.poly.length < 3) continue;
    const P = a.props || {}, LK = P.draw && P.draw.look && PG.RUNWAY_LOOKS[P.draw.look];
    if (!LK || !PAVED[LK.cls] || !P.wheels) continue;
    const ar = polyArea(a.poly);
    if (ar < MAIN_MIN || !(a.poly.some(p => PG.inPoly(box, p[0], p[1])) || box.some(p => PG.inPoly(a.poly, p[0], p[1])))) continue;
    if (!best || ar > best.area) best = { id: a.id, area: ar, poly: a.poly, look: P.draw.look };
  }
  return best;
}

// THE PLAN for one record (rec: the bare record; W: its world)
function plan(PG, rec, W, opts) {
  const O = Object.assign({ only: null }, opts || {});
  const L = PG.normalise(JSON.parse(JSON.stringify(rec))).layers, F = PG.frameOf(rec, W), out = [];
  const H = (x, z) => { const w = F.toWorld(x, z); return W.terrainH(w[0], w[1]); };
  const wet = (x, z) => { if (typeof W.waterH !== 'function') return false; const w = F.toWorld(x, z), y = W.waterH(w[0], w[1]); return isFinite(y) && y > W.terrainH(w[0], w[1]) + 0.05; };
  const areas = L.areas || [];
  const zoneOf = id => areas.find(a => a && a.id === 'zp_' + id && a.props && a.props.zone && a.props.zone.type === 'plane_park');
  const others = (L.runways || []).filter(q => q && !isWater(q));
  for (const r of L.runways || []) {
    if (!r || isWater(r)) continue;
    if (O.only && O.only.indexOf(r.id) < 0) continue;
    const K = classOf(r);
    if (SKIP[r.id]) { out.push({ id: r.id, len: +r.len, cls: K.name, skip: SKIP[r.id] }); continue; }
    const zone = zoneOf(r.id);
    if (!zone) { out.push({ id: r.id, len: +r.len, cls: K.name, skip: 'no plane_park zone zp_' + r.id }); continue; }
    const E = PG.runwayEnds(r), d = E.d, n = E.n, half = r.len / 2, S = K.span, Lp = K.length;
    const toUV = (x, z) => [(x - r.c[0]) * d[0] + (z - r.c[1]) * d[1], (x - r.c[0]) * n[0] + (z - r.c[1]) * n[1]];
    const toXZ = (u, v) => [r.c[0] + d[0] * u + n[0] * v, r.c[1] + d[1] * u + n[1] * v];
    const zc = zone.round ? zone.round.c : zone.rect ? zone.rect.c : PG.polyCentroid(zone.poly);
    const st0 = r.stand && isFinite(+r.stand.x) ? [+r.stand.x, +r.stand.z] : [+zc[0], +zc[1]];
    const [u0, v0] = toUV(st0[0], st0[1]);
    let sg = v0 >= 0 ? 1 : -1;   // the park's side of the runway (a main apron's own side, below)
    const hC = u => { const q = toXZ(Math.max(-half, Math.min(half, u)), 0); return H(q[0], q[1]); };
    const levelAt = u => { const uq = Math.max(-half + 10, Math.min(half - 10, u)); let s = 0; for (let k = -3; k <= 3; k++) s += hC(uq + k); return { level: s / 7, slope: (hC(uq + 10) - hC(uq - 10)) / 20 }; };
    const hdgDeg = Math.atan2(d[0], d[1]) * 180 / Math.PI;
    const look = r.look && r.look !== 'none' ? r.look : 'grass', LK = PG.RUNWAY_LOOKS[look] || {};
    const noseOf = () => Math.atan2(-sg * n[1], -sg * n[0]);   // a parked plane's yaw: its nose toward the runway (placeAtAerodrome's hdg)
    const reach = PG.polyBBox(PG.runwayBox(r, 250));
    const nearRoads = (L.roads || []).filter(ro => ro && Array.isArray(ro.pts) && ro.pts.length >= 2 && !/^pk_/.test(ro.id || '')).map(ro => ({ ro, ln: PG.roadLine(ro) }))
      .filter(q => { const b = PG.polyBBox(q.ln); return !(b.x1 < reach.x0 || b.x0 > reach.x1 || b.z1 < reach.z0 || b.z0 > reach.z1); });
    // what stands in a box of the strip's frame [ua, ub] x [va, vb] (va, vb across, on the park's side), m metres round it
    const blockers = (ua, ub, va, vb, m, bld) => {
      const why = [], inB = (x, z, k) => { const [u, v] = toUV(x, z), s = sg * v; return u >= ua - k && u <= ub + k && s >= va - k && s <= vb + k; };
      for (const ob of L.objects || []) if (ob && isFinite(+ob.x) && inB(+ob.x, +ob.z, m)) why.push('object ' + ob.id);
      for (const s of L.sites || []) if (s && s.at && (s.items || []).length && inB(+s.at.x, +s.at.z, bld)) why.push('building ' + s.id);
      for (const a of areas) { const z = a && a !== zone && PG.zoneOfArea(a); if (z && z.type === 'car_park' && Array.isArray(a.poly) && a.poly.some(p => inB(p[0], p[1], m))) why.push('car park ' + a.id); }
      for (const q of others) if (q !== r) { const B = PG.runwayBox(q, 0); if (B.some(p => inB(p[0], p[1], m)) || [[ua, va], [ub, va], [ua, vb], [ub, vb]].some(([u, v]) => { const g = toXZ(u, sg * v); return PG.inPoly(B, g[0], g[1]); })) why.push('runway ' + q.id); }
      for (const { ro, ln } of nearRoads) {
        const w2 = (+ro.w || 6) / 2 + m; let hit = false;
        for (let u = ua; u <= ub + 1e-6 && !hit; u += 2) for (let v = va; v <= vb + 1e-6 && !hit; v += 2) { const g = toXZ(u, sg * v); for (let i = 0; i + 1 < ln.length; i++) if (PG.distPtSeg(g[0], g[1], ln[i], ln[i + 1]) < w2) { hit = true; break; } }
        if (hit) why.push('road ' + ro.id);
      }
      for (let u = ua; u <= ub + 1e-6; u += 3) for (let v = va; v <= vb + 1e-6; v += 3) { const g = toXZ(u, sg * v); if (wet(g[0], g[1])) { why.push('water'); u = Infinity; break; } }
      return why;
    };
    const vClear = Math.max(r.wid / 2, S / 2) + CLEAR_TIP + Lp / 2;   // a parked plane's centre this far across: its nose CLEAR_TIP off the edge and a centreline plane's tip
    const base = { id: r.id, name: r.name || null, len: +r.len, cls: K.name, span: S, length: Lp, way: K.way, look, surface: +r.surface, stand0: st0.map(v => rr(v)), note: [] };
    const M = K.upTo === Infinity ? mainApronOf(PG, L, r) : null;
    if (M) {
      // ON THE MAIN APRON: the spots where the whole footprint (span x length, SPOT_CLEAR round it) lies in the apron and nothing
      // stands in it - the nearest the runway first, then the next beside it along the strip
      const sg0 = sg; sg = M.poly.reduce((t, p) => t + toUV(p[0], p[1])[1], 0) >= 0 ? 1 : -1;
      const UV = M.poly.map(p => toUV(p[0], p[1])), uMin = Math.min(...UV.map(q => q[0])), uMax = Math.max(...UV.map(q => q[0])), vs = UV.map(q => sg * q[1]);
      const fits = (u, v) => {
        const ua = u - S / 2 - SPOT_CLEAR, ub = u + S / 2 + SPOT_CLEAR, va = v - Lp / 2 - SPOT_CLEAR, vb = v + Lp / 2 + SPOT_CLEAR;
        for (let a = ua; a <= ub + 1e-6; a += (ub - ua) / 6) for (let b = va; b <= vb + 1e-6; b += (vb - va) / 4) { const g = toXZ(a, sg * b); if (!PG.inPoly(M.poly, g[0], g[1])) return false; }
        return !blockers(u - S / 2, u + S / 2, v - Lp / 2, v + Lp / 2, SPOT_CLEAR, BLD).length;
      };
      const cand = [];
      for (let v = Math.max(vClear, Math.min(...vs)); v <= Math.max(...vs); v += 2) for (let u = Math.max(-half + S, uMin); u <= Math.min(half - S, uMax); u += 2) if (fits(u, v)) cand.push([u, v]);
      cand.sort((a, b) => a[1] - b[1] || Math.abs(a[0] - u0) - Math.abs(b[0] - u0));
      const spots = [];
      for (const q of cand) { if (spots.length >= MAIN_SPOTS) break; if (spots.every(s => Math.abs(s[0] - q[0]) >= S + SPOT_GAP || Math.abs(s[1] - q[1]) >= Lp + SPOT_GAP)) spots.push(q); }
      if (spots.length) {
        const sp = spots.map(([u, v]) => { const g = toXZ(u, sg * v); return { x: rr(g[0]), z: rr(g[1]), yaw: rr(noseOf(), 4) }; });
        const us = spots.map(q => q[0]), vv = spots.map(q => q[1]), uc = (Math.min(...us) + Math.max(...us)) / 2, vc = (Math.min(...vv) + Math.max(...vv)) / 2;
        const zc2 = toXZ(uc, sg * vc);
        const zoneRect = { c: [rr(zc2[0]), rr(zc2[1])], hw: rr((Math.max(...us) - Math.min(...us)) / 2 + S / 2 + 1), hd: rr((Math.max(...vv) - Math.min(...vv)) / 2 + Lp / 2 + 1), yaw: rr(r.hdg, 4), radius: 2 };
        const stand = [sp[0].x, sp[0].z];
        const taxiOut = [toXZ(spots[0][0], sg * (r.wid / 2 + 2)), toXZ(spots[0][0], 0)].map(q => [rr(q[0]), rr(q[1])]);
        if (spots.length < MAIN_SPOTS) base.note.push('only ' + spots.length + ' of ' + MAIN_SPOTS + ' spots fit on ' + M.id);
        out.push(Object.assign(base, { kind: 'main', main: M.id, mainArea: rr(M.area, 0), spots: sp, zoneRect, stand, moved: rr(Math.hypot(stand[0] - st0[0], stand[1] - st0[1]), 1), taxiOut }));
        continue;
      }
      sg = sg0;
      base.note.push('main apron ' + M.id + ' has no room for a DC-3-class spot: an apron under the park instead');
    }
    // UNDER TODAY'S PARK: one apron round the stand, to the runway's edge when that is within JOIN m
    const va0 = Math.abs(v0);
    let vIn = va0 - Lp / 2 - MARGIN, vOut = va0 + Lp / 2 + MARGIN;
    const gap0 = vIn - r.wid / 2, joined = gap0 <= JOIN;
    if (joined) vIn = r.wid / 2;
    if (va0 < vClear - 0.01) base.note.push('the stand is ' + rr(va0, 1) + ' m from the centreline: a ' + K.name + ' plane there reaches within ' + rr(va0 - Lp / 2 - r.wid / 2, 1) + ' m of the edge (wants ' + CLEAR_TIP + ' m and a centreline wingtip clear: ' + rr(vClear, 1) + ' m) - left as it is, the user\'s park');
    let hw = S / 2 + MARGIN, uc = u0;
    if (2 * hw > r.len) hw = r.len / 2;
    if (uc - hw < -half) uc = -half + hw; if (uc + hw > half) uc = half - hw;
    const vc = (vIn + vOut) / 2, hd = (vOut - vIn) / 2;
    // THE LEVEL: joined to the strip, the centreline's height and slope at the stand's station (the apron meets the strip's edge
    // level); farther off, the ground's own mean over the apron, the strip's slope along it (the joining way's grade takes the step)
    const lvC = levelAt(u0);
    let level = lvC.level, slope = lvC.slope;
    if (!joined) { let s = 0, k = 0; for (let u = uc - hw; u <= uc + hw + 1e-6; u += 3) for (let v = vIn; v <= vOut + 1e-6; v += 3) { const g = toXZ(u, sg * v); s += H(g[0], g[1]) - slope * (u - u0); k++; } level = s / k; }
    let cut = 0;
    for (let u = uc - hw; u <= uc + hw + 1e-6; u += 3) for (let v = vIn; v <= vOut + 1e-6; v += 3) { const g = toXZ(u, sg * v); cut = Math.max(cut, Math.abs(H(g[0], g[1]) - (level + slope * (u - u0)))); }
    const fall = Math.max(FEATHER, Math.ceil(cut / BANK));
    const ramp = { kind: 'ramp', level: rr(level + slope * (uc - u0), 3), slope: rr(slope, 5), hdg: rr(hdgDeg, 3), falloff: fall, abs: true };
    const ac = toXZ(uc, sg * vc);
    const apron = { c: [rr(ac[0]), rr(ac[1])], hw: rr(hw), hd: rr(hd), yaw: rr(r.hdg, 4), radius: rr(Math.min(CORNER, hd - 0.01, hw - 0.01), 2), ramp };
    const blocked = blockers(uc - hw, uc + hw, vIn, vOut, 0, 0);
    if (blocked.length) base.note.push('in the apron: ' + blocked.join(', ') + ' - left as they are');
    let road = null;
    if (!joined) {
      const a = toXZ(u0, sg * (vIn + 2)), b = toXZ(u0, sg * (r.wid / 2 - 1));
      road = { id: 'pk_way_' + r.id, pts: [[rr(a[0]), rr(a[1])], [rr(b[0]), rr(b[1])]], w: K.way, cls: ROAD_CLS[LK.cls] || 'gravel', look, band: 1.5, graded: true, falloff: 10, grade: 0.03, clear: 2 };
    }
    out.push(Object.assign(base, { kind: 'apron', joined, gap: rr(gap0, 1), apron, road, cut: rr(cut, 2), group: 'park_' + r.id, blocked }));
  }
  return out;
}

// THE RECORD WRITTEN (the input untouched): an apron strip gains its apron `pk_apron_<id>` after its zone, both of the group
// `park_<id>`, and its joining way where it has one (`pk_way_<id>`, its runway's taxiOutVia); a main-apron strip's zone becomes a
// rectangle on the apron round its spots, its stand the first spot, its way out straight onto the centreline. A park, apron or way
// of an earlier run is put back first (zone props but the zone dropped, pk_ entries removed), so a run is the same on any record
function apply(rec, P) {
  const R = JSON.parse(JSON.stringify(rec)), L = R.layers;
  L.areas = L.areas || []; L.roads = L.roads || [];
  for (const p of P) {
    if (p.skip) continue;
    const r = L.runways.find(q => q.id === p.id), zone = L.areas.find(a => a.id === 'zp_' + p.id);
    L.areas = L.areas.filter(a => a.id !== 'pk_apron_' + p.id); L.roads = L.roads.filter(q => q.id !== 'pk_way_' + p.id);
    delete zone.group; zone.props = { zone: zone.props.zone };
    if (r.taxiOutVia && /^pk_way_/.test(r.taxiOutVia)) delete r.taxiOutVia;
    if (p.kind === 'main') {
      delete zone.round; delete zone.poly;
      zone.rect = p.zoneRect;
      zone.props.zone = Object.assign({}, zone.props.zone, { spots: p.spots });
      if (r.stand) { r.stand = Object.assign({}, r.stand, { x: p.stand[0], z: p.stand[1] }); r.taxiOut = p.taxiOut; }
      continue;
    }
    zone.group = p.group;
    const A = { id: 'pk_apron_' + p.id, group: p.group, rect: { c: p.apron.c, hw: p.apron.hw, hd: p.apron.hd, yaw: p.apron.yaw, radius: p.apron.radius },
      props: { terraform: p.apron.ramp, wheels: { surface: p.surface }, draw: { look: p.look, band: 2, yaw: p.apron.yaw, z: 1 }, exclude: { what: ['trees', 'rocks'] } } };
    L.areas.splice(L.areas.indexOf(zone) + 1, 0, A);
    if (p.road) {
      L.roads.push(p.road);
      if (r.stand) r.taxiOutVia = p.road.id;
    }
  }
  return R;
}

module.exports = { plan, apply, mainApronOf, CLASSES, SKIP, MAIN_SPOTS, MARGIN, CLEAR_TIP, JOIN, FEATHER, isWater, classOf };

if (require.main === module) {
  const arg = k => { const a = process.argv.find(s => s.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
  const FIX = arg('fixture') || path.join(T, 'fixtures', 'island_jolene.json');
  const C = require(path.join(T, 'flight_core.js'));
  for (const k of Object.keys(C)) if (!(k in global)) global[k] = C[k];
  const IN = require(path.join(T, 'island_node.js'));
  const PG = C.PREMISES_GEN || global.PREMISES_GEN;
  const txt = fs.readFileSync(FIX, 'utf8'), rec = JSON.parse(txt);
  const W = IN.islandWorld('jolene', { premises: txt });
  const only = arg('only') ? arg('only').split(',') : null;
  const P = plan(PG, rec, W, { only });
  for (const p of P) {
    const head = p.id.padEnd(10) + ' ' + String(Math.round(p.len)).padStart(5) + ' m  ' + p.cls.padEnd(10) + ' ';
    if (p.skip) { console.log(head + 'skipped: ' + p.skip); continue; }
    if (p.kind === 'main') console.log(head + 'ON ITS MAIN APRON ' + p.main + ' (' + p.mainArea + ' m2): ' + p.spots.length + ' spots, the stand moved ' + p.moved + ' m' + (p.note.length ? '  [' + p.note.join('; ') + ']' : ''));
    else console.log(head + 'apron ' + rr(2 * p.apron.hw, 0) + ' x ' + rr(2 * p.apron.hd, 0) + ' m, ' + p.look + ', ' + (p.joined ? 'to the runway edge (gap ' + p.gap + ' m)' : 'a way of ' + rr(Math.hypot(p.road.pts[1][0] - p.road.pts[0][0], p.road.pts[1][1] - p.road.pts[0][1]), 1) + ' m (gap ' + p.gap + ' m)') +
      ', cut/fill ' + p.cut + ' m' + (p.note.length ? '  [' + p.note.join('; ') + ']' : ''));
  }
  // the strips over 1200 m and their main aprons (A0 28 Dec: "check every strip over 1200 m for such an apron and list which have one")
  console.log('over 1200 m: ' + P.filter(p => p.len >= 1200).map(p => p.id + ' ' + (p.kind === 'main' ? 'main apron ' + p.main : p.skip ? '(' + p.skip.split(' ').slice(0, 4).join(' ') + '...)' : 'none')).join('; '));
  if (arg('json')) fs.writeFileSync(arg('json'), JSON.stringify({ plan: P }, null, 1) + '\n');
  if (process.argv.includes('--write')) {
    const R = apply(rec, P);
    const iss = PG.issues ? PG.issues(R) : [];
    const mine = (Array.isArray(iss) ? iss : []).filter(s => /zp_|pk_|group/.test(String(s)));
    if (mine.length) { console.log('NOT WRITTEN, the record has issues:\n  ' + mine.join('\n  ')); process.exit(1); }
    fs.writeFileSync(FIX, JSON.stringify(R, null, 1) + '\n');
    console.log('written: ' + FIX);
  }
}
