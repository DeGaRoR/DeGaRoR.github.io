#!/usr/bin/env node
// park_clear.js - WS-739 (the user 28 Dec via A0: "You've added the parking areas to every strip as I've asked. That's okay. But
// you haven't cleared anything. I would really need that you place an area with vegetation exclusion and an appropriate surface
// type below these things, and then you also have a little way towards the runway with a little apron so it can reach it").
// ONE RULE FOR EVERY LAND STRIP, nothing written per strip: each strip's plane park (its WS-541 / WS-660 zone, `zp_<runway id>`)
// becomes ONE area - the zone itself, so the editor moves the clearing, the surface and the level as one - that
//   - is a rounded rectangle along the strip, sized for its spots and the biggest usual plane of the strip (CLASSES);
//   - keeps the trees and rocks out (`exclude`) and draws the strip's own pavement look (`draw`: a paint kills the grass,
//     the bushes and the sticks under it - coverAt, G1003), the wheels feeling the strip's surface (`wheels`);
//   - levels its ground (`terraform` ramp: level across the strip, the strip's own slope along it, feathered FEATHER m), the
//     height of the centreline at the stand's station - the strip's grade keeps the last word on the strip itself;
// plus, where the park meets the runway, an APRON (an area: the same ramp, surface and look), and where the gap is longer than
// the apron, a graded WAY (a road of the strip's surface) from the park to it, named by the runway's `taxiOutVia` - so the
// way out the autopilot and the player follow is read from the road (G3092 wayFrom), and moves with it in the editor.
//
//   node tools/park_clear.js [--setback=stand|M] [--only=w1,w12] [--write] [--json=FILE] [--fixture=FILE]
//     --setback=stand  (default) every park grows round today's stand; a stand moves out only as far as the clearance asks
//     --setback=M      the park's near edge M metres from the runway's edge WHERE THE GROUND ALLOWS (cut/fill, water, a
//                      building, a road, another runway): tried at M, then 2.5 m nearer, down to the stand's own place
//     --write          writes the fixture (JSON 1-space, as the ship writes it); without it, a dry run that prints the plan
//     --json=FILE      the plan, strip by strip (the drawing and GATE PARKCLEAR read the same rule through plan())
// Needs a fresh flight_core.js (node tools/build.js first): it composes the island to read the strips' heights.
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname;

// THE BIGGEST USUAL PLANE, by the strip's length (one table, the only place these figures live): its span, its length and the
// way's width (ICAO Annex 14's taxiway widths: code B, span 15-24 m, 10.5 m; code C, span 24-36 m, 15 m)
const CLASSES = [
  { upTo: 1200, name: 'PC-6 class', span: 16, length: 11, way: 10.5 },
  { upTo: Infinity, name: 'DC-3 class', span: 29, length: 20, way: 15 },
];
const SPOTS = 2;            // spots a park is sized for (the stand + one), where its zone holds none
const SPOT_GAP = 3;         // m between two parked planes' wingtips
const MARGIN = 6;           // m from a parked plane to the clearing's edge (its crowns stay off the wings)
const CORNER = 4;           // m, the park's rounded corners
const CLEAR_TIP = 3;        // m: a parked plane's nearest point clears the runway's edge and a centreline plane's wingtip by this
const FEATHER = 12;         // m: the levelled ground blends into the slope around it over this
const APRON_K = 2.5;        // the apron's length along the runway edge, in way widths
const CUT_MAX = 2.5;        // m: the deepest cut or fill a SET-BACK park may ask (the stand's own place is never refused for it)
const SETBACK_STEP = 2.5;   // m
const SLIDE_STEP = 5, SLIDE_MAX = 60;   // m: how far a blocked park may slide along its strip
const BANK = 0.25;          // the feather's steepest bank: a park cut or filled d m feathers over max(FEATHER, d / BANK) m
// the strips the rule leaves alone, each with its reason (no other strip is written by name)
const SKIP = {
  HOME: 'its parks stand on its own apron (af_m_park) and taxiways already',
  tw_ski: "Skyline Altiport has its own parking area (SKYLINE-RESORT's apron)",
};
const isWater = r => +r.surface === 4 || r.look === 'none';
const ROAD_CLS = { grass: 'track', gravel: 'gravel', dirt: 'gravel', sand: 'gravel', asphalt: 'paved', concrete: 'paved', snow: 'track', mud: 'track' };

const classOf = r => CLASSES.find(c => +r.len < c.upTo);
const rr = (v, k) => +(+v).toFixed(k === undefined ? 2 : k);

// THE PLAN for one record: the runways' parks, ways and aprons, and what blocks them (rec: the bare record; W: its world)
function plan(PG, rec, W, opts) {
  const O = Object.assign({ setback: 'stand', only: null }, opts || {});
  const L = rec.layers, F = PG.frameOf(rec, W), out = [];
  const H = (x, z) => { const w = F.toWorld(x, z); return W.terrainH(w[0], w[1]); };
  const wet = (x, z) => { if (typeof W.waterH !== 'function') return false; const w = F.toWorld(x, z), y = W.waterH(w[0], w[1]); return isFinite(y) && y > W.terrainH(w[0], w[1]) + 0.05; };
  const areas = L.areas || [];
  const zoneOf = id => areas.find(a => a && a.id === 'zp_' + id && a.props && a.props.zone && a.props.zone.type === 'plane_park');
  const others = (L.runways || []).filter(q => q && !isWater(q));
  for (const r of L.runways || []) {
    if (!r || isWater(r)) continue;
    if (O.only && O.only.indexOf(r.id) < 0) continue;
    if (SKIP[r.id]) { out.push({ id: r.id, skip: SKIP[r.id] }); continue; }
    const zone = zoneOf(r.id);
    if (!zone) { out.push({ id: r.id, skip: 'no plane_park zone zp_' + r.id }); continue; }
    const K = classOf(r), E = PG.runwayEnds(r), d = E.d, n = E.n;
    const toUV = (x, z) => [(x - r.c[0]) * d[0] + (z - r.c[1]) * d[1], (x - r.c[0]) * n[0] + (z - r.c[1]) * n[1]];
    const toXZ = (u, v) => [r.c[0] + d[0] * u + n[0] * v, r.c[1] + d[1] * u + n[1] * v];
    const zb = !zone.round && !zone.rect && Array.isArray(zone.poly) ? PG.polyBBox(zone.poly) : null;
    const zc = zone.round ? zone.round.c : zone.rect ? zone.rect.c : [(zb.x0 + zb.x1) / 2, (zb.z0 + zb.z1) / 2];
    const st0 = r.stand && isFinite(+r.stand.x) ? [+r.stand.x, +r.stand.z] : [+zc[0], +zc[1]];
    const [u0, v0] = toUV(st0[0], st0[1]), sg = v0 >= 0 ? 1 : -1;
    const half = r.len / 2, S = K.span, Lp = K.length;
    // the nearest a parked plane's centre may stand across (its nearest point CLEAR_TIP clear of the edge and of a centreline plane's tip)
    const vMin = Math.max(r.wid / 2, S / 2) + CLEAR_TIP + Lp / 2;
    // the spots along the strip: the stand, and the next one toward the strip's middle (or the zone's own spots)
    const zs = Array.isArray(zone.props.zone.spots) ? zone.props.zone.spots.filter(s => s && (s.kind === undefined || s.kind === 'plane')) : [];
    const towardMid = u0 > 0 ? -1 : 1;
    // the park's spread along: the plane span either side of its spots, the margin, clamped between the thresholds
    const along = (us) => [Math.min(...us) - S / 2 - MARGIN, Math.max(...us) + S / 2 + MARGIN];
    const fit = (us) => { const [a, b] = along(us); let sh = 0; if (a < -half) sh = -half - a; if (b + sh > half) sh = half - b; return us.map(u => u + sh); };
    const build = (vStand, spotSide, shift) => {
      let us = zs.length ? zs.map(s => toUV(+s.x, +s.z)[0] + shift) : [u0 + shift];
      if (!zs.length) for (let k = 1; k < SPOTS; k++) us.push(u0 + shift + spotSide * k * (S + SPOT_GAP));
      us = fit(us);   // (the stand is the first spot: today's stand, shifted only if the park would reach past a threshold)
      const [ua, ub] = along(us), uc = (ua + ub) / 2, hw = (ub - ua) / 2, hd = Lp / 2 + MARGIN;
      const vNear = vStand - hd, gap = vNear - r.wid / 2;
      return { us, uS: us[0], ua, ub, uc, hw, hd, vStand, vNear, gap };
    };
    // THE LEVEL: the centreline's height and slope at the stand's station (the composed strip, as the wheels roll on it)
    // (a bumpy strip's micro-relief averaged out: the mean over 6 m for the level, the chord over 20 m for the slope)
    const hC = u => { const q = toXZ(Math.max(-half, Math.min(half, u)), 0); return H(q[0], q[1]); };
    const levelAt = (u) => { const uq = Math.max(-half + 10, Math.min(half - 10, u)); let s = 0; for (let k = -3; k <= 3; k++) s += hC(uq + k);
      return { level: s / 7, slope: (hC(uq + 10) - hC(uq - 10)) / 20 }; };
    // the roads that come within reach of this strip's parks (its box + 250 m), read once
    const reach = PG.runwayBox(r, 250), rb = PG.polyBBox(reach);
    const nearRoads = (L.roads || []).filter(ro => ro && Array.isArray(ro.pts) && ro.pts.length >= 2 && !/^pk_/.test(ro.id || ''))
      .map(ro => ({ ro, ln: PG.roadLine(ro) })).filter(q => q.ln.some(p => p[0] >= rb.x0 && p[0] <= rb.x1 && p[1] >= rb.z0 && p[1] <= rb.z1) || q.ln.length > 1 && (() => { const b = PG.polyBBox(q.ln); return !(b.x1 < rb.x0 || b.x0 > rb.x1 || b.z1 < rb.z0 || b.z0 > rb.z1); })());
    // the ground the park and its apron ask to cut or fill, the water, the buildings, the roads, the other strips in them
    const blocks = (P) => {
      const why = [], lv = levelAt(P.uS); let cut = 0;
      for (let u = P.ua; u <= P.ub + 1e-6; u += 3) for (let v = P.vNear; v <= P.vStand + P.hd + 1e-6; v += 3) {
        const q = toXZ(u, sg * v); cut = Math.max(cut, Math.abs(H(q[0], q[1]) - (lv.level + lv.slope * (u - P.uS))));
        if (wet(q[0], q[1]) && why.indexOf('water') < 0) why.push('water');
      }
      const inPark = (x, z, m) => { const [u, v] = toUV(x, z), va = sg * v; return u >= P.ua - m && u <= P.ub + m && va >= P.vNear - m && va <= P.vStand + P.hd + m; };
      for (const ob of L.objects || []) if (ob && isFinite(+ob.x) && inPark(+ob.x, +ob.z, 2)) why.push('object ' + ob.id);
      for (const s of L.sites || []) if (s && s.at && inPark(+s.at.x, +s.at.z, 10)) why.push('site ' + s.id);
      for (const q of others) for (const p of PG.runwayPlots(q)) if (!p.slip && inPark(+p.x, +p.z, 10)) why.push('hangar plot ' + p.id);
      for (const q of others) if (q !== r) { const B = PG.runwayBox(q, 0); for (let u = P.ua; u <= P.ub; u += 3) for (let v = P.vNear; v <= P.vStand + P.hd; v += 3) { const g = toXZ(u, sg * v); if (PG.inPoly(B, g[0], g[1])) { if (why.indexOf('runway ' + q.id) < 0) why.push('runway ' + q.id); u = Infinity; break; } } }
      for (const { ro, ln } of nearRoads) {
        const w2 = (+ro.w || 6) / 2;
        let hit = false;
        for (let u = P.ua; u <= P.ub && !hit; u += 3) for (let v = P.vNear; v <= P.vStand + P.hd && !hit; v += 3) { const g = toXZ(u, sg * v); for (let i = 0; i + 1 < ln.length; i++) if (PG.distPtSeg(g[0], g[1], ln[i], ln[i + 1]) < w2) { hit = true; break; } }
        if (hit) why.push('road ' + ro.id);
      }
      return { why, cut, lv };
    };
    // THE PLACE: today's stand (moved out only as far as the clearance asks), or the set-back where the ground allows
    const vStand0 = Math.max(Math.abs(v0), vMin);
    const tries = [];
    if (O.setback !== 'stand' && isFinite(+O.setback)) {
      const want = r.wid / 2 + (+O.setback) + MARGIN + Lp / 2;
      for (let v = want; v > vStand0 + 1e-6; v -= SETBACK_STEP) tries.push({ v, setback: true });
    }
    tries.push({ v: vStand0, setback: false });
    // (a park something stands in - a road, a building, a fuel drum - SLIDES along the strip, SLIDE_STEP m at a time up to SLIDE_MAX,
    //  the second spot on either side; still blocked at today's place, it is written there and named: the user moves it by hand)
    let P = null, B = null, note = [], first = null;
    const shifts = [0]; for (let s = SLIDE_STEP; s <= SLIDE_MAX + 1e-6; s += SLIDE_STEP) shifts.push(s, -s);
    for (const t of tries) {
      for (const sh of shifts) {
        for (const side of [towardMid, -towardMid]) {
          const Q = build(t.v, side, sh), BQ = blocks(Q);
          if (!first && !t.setback && sh === 0 && side === towardMid) first = [Q, BQ];
          if (!BQ.why.length && (!t.setback || BQ.cut <= CUT_MAX)) { P = Q; B = BQ; if (t.setback) note.push('set back to ' + rr(Q.vNear - r.wid / 2, 1) + ' m from the edge'); if (sh) note.push('slid ' + rr(sh, 1) + ' m along'); break; }
        }
        if (P) break;
      }
      if (P) break;
    }
    if (!P) { if (!first) first = (() => { const Q = build(vStand0, towardMid, 0); return [Q, blocks(Q)]; })(); [P, B] = first; note.push('blocked: ' + B.why.join(', ')); }
    const lv = B.lv, hdgDeg = Math.atan2(d[0], d[1]) * 180 / Math.PI;
    const look = r.look && r.look !== 'none' ? r.look : 'grass';
    const LK = PG.RUNWAY_LOOKS[look] || {};
    const fall = Math.max(FEATHER, Math.ceil(B.cut / BANK));
    const ramp = (u) => ({ kind: 'ramp', level: rr(lv.level + lv.slope * (u - P.uS), 3), slope: rr(lv.slope, 5), hdg: rr(hdgDeg, 3), falloff: fall, abs: true });
    // the park: the zone's own area, now a rect (hw along the strip, hd across: rectPoly's x along yaw = the strip's d)
    const pc = toXZ(P.uc, sg * P.vStand);
    const stand = toXZ(P.uS, sg * P.vStand);
    const park = { c: [rr(pc[0]), rr(pc[1])], hw: rr(P.hw), hd: rr(P.hd), yaw: rr(r.hdg, 4), radius: CORNER, ramp: ramp(P.uc) };
    // the spots: nose toward the runway (yaw = the nose's direction, atan2(dz, dx), placeAtAerodrome's hdg)
    const nose = Math.atan2(-sg * n[1], -sg * n[0]);
    const spots = P.us.map(u => { const q = toXZ(u, sg * P.vStand); return { x: rr(q[0]), z: rr(q[1]), yaw: rr(nose, 4) }; });
    // the apron at the runway's edge, and the way when the gap is longer than the apron
    const W2 = K.way, depth = Math.max(1.5, Math.min(W2, P.gap + 1));
    const ap = toXZ(P.uS, sg * (r.wid / 2 + depth / 2 - 0.5));
    const apron = { c: [rr(ap[0]), rr(ap[1])], hw: rr(APRON_K * W2 / 2), hd: rr(depth / 2 + 0.5), yaw: rr(r.hdg, 4), radius: rr(Math.min(W2 / 2, depth / 2 + 0.49), 2), ramp: ramp(P.uS) };
    let road = null;
    if (P.gap > W2) {
      const a = toXZ(P.uS, sg * (P.vNear + 2)), b = toXZ(P.uS, sg * (r.wid / 2 + depth - 1));
      road = { id: 'pk_way_' + r.id, pts: [[rr(a[0]), rr(a[1])], [rr(b[0]), rr(b[1])]], w: W2, cls: ROAD_CLS[LK.cls] || 'gravel', look, band: 1.5, graded: true, falloff: 10, grade: 0.03, clear: 2 };
    }
    const taxiOut = [toXZ(P.uS, sg * (r.wid / 2 + depth / 2)), toXZ(P.uS, 0)].map(q => [rr(q[0]), rr(q[1])]);
    out.push({ id: r.id, name: r.name || null, cls: K.name, span: S, way: W2, look, surface: +r.surface,
      stand0: st0.map(v => rr(v)), stand: stand.map(v => rr(v)), moved: rr(Math.hypot(stand[0] - st0[0], stand[1] - st0[1]), 1),
      park, apron, road, taxiOut, spots, gap: rr(P.gap, 1), cut: rr(B.cut, 2), blocked: B.why, note,
      carParks: (areas.filter(a => a && a.props && a.props.zone && a.props.zone.type === 'car_park' && a.round).map(a => { const [u, v] = toUV(+a.round.c[0], +a.round.c[1]), va = sg * v;
        return (u >= P.ua - a.round.r && u <= P.ub + a.round.r && va >= P.vNear - a.round.r && va <= P.vStand + P.hd + a.round.r) ? { id: a.id, to: toXZ(P.uS, sg * (P.vStand + P.hd + a.round.r + 3)).map(v => rr(v)) } : null; }).filter(Boolean)) });
  }
  return out;
}

// THE RECORD WRITTEN: every planned strip's zone made the park, its apron and way added (ids pk_apron_<id>, pk_way_<id>), the
// runway's stand / way out set, a car park the park covered moved behind it. Returns the new record (the input untouched)
function apply(rec, P) {
  const R = JSON.parse(JSON.stringify(rec)), L = R.layers;
  L.areas = L.areas || []; L.roads = L.roads || [];
  for (const p of P) {
    if (p.skip) continue;
    const r = L.runways.find(q => q.id === p.id), zone = L.areas.find(a => a.id === 'zp_' + p.id);
    delete zone.round; delete zone.poly;
    zone.rect = { c: p.park.c, hw: p.park.hw, hd: p.park.hd, yaw: p.park.yaw, radius: p.park.radius };
    const draw = { look: p.look, band: 2, yaw: p.park.yaw, z: 1 };
    zone.props = Object.assign({}, zone.props, { terraform: p.park.ramp, wheels: { surface: p.surface }, draw, exclude: { what: ['trees', 'rocks'] } });
    zone.props.zone = Object.assign({}, zone.props.zone, { spots: p.spots });
    const apId = 'pk_apron_' + p.id, old = L.areas.findIndex(a => a.id === apId);
    const A = { id: apId, rect: { c: p.apron.c, hw: p.apron.hw, hd: p.apron.hd, yaw: p.apron.yaw, radius: p.apron.radius },
      props: { terraform: p.apron.ramp, wheels: { surface: p.surface }, draw: Object.assign({}, draw), exclude: { what: ['trees', 'rocks'] } } };
    if (old >= 0) L.areas[old] = A; else L.areas.splice(L.areas.indexOf(zone) + 1, 0, A);
    const ri = L.roads.findIndex(q => q.id === 'pk_way_' + p.id);
    if (p.road) { if (ri >= 0) L.roads[ri] = p.road; else L.roads.push(p.road); } else if (ri >= 0) L.roads.splice(ri, 1);
    // (a strip with no stand - 02/20 and its lane, ZONES' STANDLESS - gets its park and apron, and still no stand)
    if (r.stand) {
      r.stand = Object.assign({}, r.stand, { x: p.stand[0], z: p.stand[1] });
      // (the raw taxiOut stays written - GATE ZONES row 2 reads it - and the composition replaces it by the road's own, waysVia)
      if (p.road) r.taxiOutVia = p.road.id; else delete r.taxiOutVia;
      r.taxiOut = p.taxiOut;
    }
    for (const cp of p.carParks) { const a = L.areas.find(q => q.id === cp.id); if (a) a.round = Object.assign({}, a.round, { c: cp.to }); }
  }
  return R;
}

module.exports = { plan, apply, CLASSES, SKIP, SPOTS, MARGIN, CLEAR_TIP, FEATHER, APRON_K, CUT_MAX, isWater, classOf };

if (require.main === module) {
  const arg = k => { const a = process.argv.find(s => s.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
  const FIX = arg('fixture') || path.join(T, 'fixtures', 'island_jolene.json');
  const C = require(path.join(T, 'flight_core.js'));
  for (const k of Object.keys(C)) if (!(k in global)) global[k] = C[k];
  const IN = require(path.join(T, 'island_node.js'));
  const PG = C.PREMISES_GEN || global.PREMISES_GEN;
  const txt = fs.readFileSync(FIX, 'utf8'), rec = JSON.parse(txt);
  const W = IN.islandWorld('jolene', { premises: txt });
  const sb = arg('setback') || 'stand', only = arg('only') ? arg('only').split(',') : null;
  const P = plan(PG, rec, W, { setback: sb, only });
  for (const p of P) {
    if (p.skip) { console.log(p.id.padEnd(10) + ' skipped: ' + p.skip); continue; }
    console.log(p.id.padEnd(10) + ' ' + p.cls.padEnd(10) + ' park ' + rr(2 * p.park.hw, 0) + ' x ' + rr(2 * p.park.hd, 0) + ' m, ' + p.look +
      ', gap to the edge ' + p.gap + ' m' + (p.road ? ', way ' + rr(Math.hypot(p.road.pts[1][0] - p.road.pts[0][0], p.road.pts[1][1] - p.road.pts[0][1]), 1) + ' m' : ', apron only') +
      ', cut/fill ' + p.cut + ' m' + (p.moved > 0.01 ? ', stand moved ' + p.moved + ' m' : '') + (p.carParks.length ? ', car park ' + p.carParks.map(c => c.id).join(' ') + ' moved behind' : '') +
      (p.note.length ? '  [' + p.note.join('; ') + ']' : ''));
  }
  if (arg('json')) fs.writeFileSync(arg('json'), JSON.stringify({ setback: sb, plan: P }, null, 1) + '\n');
  if (process.argv.includes('--write')) {
    const R = apply(rec, P);
    const iss = PG.issues ? PG.issues(R) : [];
    const mine = (Array.isArray(iss) ? iss : []).filter(s => /zp_|pk_/.test(String(s)));
    if (mine.length) { console.log('NOT WRITTEN, the record has issues:\n  ' + mine.join('\n  ')); process.exit(1); }
    fs.writeFileSync(FIX, JSON.stringify(R, null, 1) + '\n');
    console.log('written: ' + FIX);
  }
}
