#!/usr/bin/env node
// GATE PARKCLEAR (WS-739; the user 28 Dec via A0: "place an area with vegetation exclusion and an appropriate surface type below
// these things ... that screws up our ability to test from parking", then "on the apron, simpler is better. Leave them as they are,
// only place an apron below, and make that a group. If they're close to the runway, no need for an apron. 3 categories ... For
// larger airports, parking spots will be placed on the main apron"). Every LAND strip's plane park, by tools/park_clear.js's rule
// (its zone `zp_<id>`; the water bases and park_clear's SKIP left out), read from the shipped record and its composed world:
//   PARK      an APRON strip: its apron `pk_apron_<id>` draws the strip's own look, its wheels feel the strip's surface, it keeps
//             the trees out and levels its ground; it holds the stand, and the zone holds it too (GATE ZONES row 2's own rule).
//             A MAIN-APRON strip (park_clear mainApronOf): its zone's spots stand on the main apron, the stand on the first
//   GROUP     an apron strip's zone and apron are ONE GROUP: PG.groupMembers of the zone names the apron and the strip (its stand),
//             and PG.shiftEntry moves all three by the same offset (the editor's drag, 27_premises groupMembers / shiftEntry)
//   CLEAR     inside the apron (a main apron: each spot's footprint), on a 3 m grid: the trees excluded (the overlay's excludeAt,
//             what the viewer's tree fill and bushes read - render_world premTreeEx / vegOut) and the cover killed (coverAt's kill:
//             the grass, the bushes, the sticks and the rocks go where a paint is)
//   LEVEL     the same ground no steeper than 2 % anywhere (the apron's edge's 3 m left to the feather)
//   CLEARANCE the apron lies off its runway (never past the edge), between the thresholds and in no other strip's box; a main
//             apron's spots keep a DC-3's nose CLEAR_TIP clear of the edge and of a centreline plane's wingtip. (A stand the user
//             placed nearer is LEFT AS IT IS, the rule's own words: printed, never moved)
//   WAY       the composed way out (the site's taxiOut: the road's when `taxiOutVia` names one) starts at the stand and ends on
//             the centreline, and its ground climbs or falls 4 % at most between 2 m steps (stand -> runway)
//   COST      each apron's paint (pavement.js polyGeometry: its finest 2 m grid over the shape and 13 m round it), 6 000
//             triangles at most a strip; the island's sum printed; 0 new textures (every draw is a strip look already drawn)
//   and printed: the strips over 1200 m and which have a main apron (A0 28 Dec)
//   node tools/_parkclear_check.js [--verbose] [--selftest]   -> "GATE PARKCLEAR: PASS|FAIL"
//   --selftest: the record put back to bare zones (no apron, no group, no way) must go red on PARK, GROUP, CLEAR and LEVEL; an
//   apron pushed onto its runway must go red on CLEARANCE
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname;
const VERBOSE = process.argv.includes('--verbose'), SELFTEST = process.argv.includes('--selftest');
const C = require(path.join(T, 'flight_core.js'));
for (const k of Object.keys(C)) if (!(k in global)) global[k] = C[k];
const IN = require(path.join(T, 'island_node.js'));
const PC = require(path.join(T, 'park_clear.js'));
const PG = C.PREMISES_GEN || global.PREMISES_GEN;
const FX = path.join(T, 'fixtures', 'island_jolene.json');
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
const TRI_PARK = 6000, GRADE_MAX = 0.02, WAY_GRADE = 0.04, GRID = 3, EDGE = 3;
let nOk = 0, fails = 0;
const ok = (c, name, note) => { if (c) nOk++; else fails++; if (!c || VERBOSE) console.log('  ' + (c ? 'ok  ' : 'FAIL') + ' ' + name + (note ? '  (' + note + ')' : '')); return c; };

// the paint's triangles as polyGeometry builds them: its 2 m grid over the shape's box and the shoulder, the quads within the
// shoulder + POLY_REACH of the shape kept (13 m: a 7 m shoulder and pavement.js's 6 m reach)
function tris(poly) {
  const b = PG.polyBBox(poly), R = 13, res = 2;
  let n = 0;
  for (let x = b.x0 - R; x < b.x1 + R; x += res) for (let z = b.z0 - R; z < b.z1 + R; z += res) {
    const cx = x + res / 2, cz = z + res / 2;
    if (PG.inPoly(poly, cx, cz)) { n++; continue; }
    let d = Infinity; for (let i = 0; i < poly.length; i++) d = Math.min(d, PG.distPtSeg(cx, cz, poly[i], poly[(i + 1) % poly.length]));
    if (d <= R + res * 0.71) n++;
  }
  return 2 * n;
}

// the rows on one record text; returns { rows, n, triSum } (each row true when green)
function check(txt, tag, quiet) {
  const say = quiet ? (c) => c : ok;
  const rec = JSON.parse(txt), N = PG.normalise(JSON.parse(txt)), L = N.layers;
  const W = IN.islandWorld('jolene', { premises: txt }), F = PG.frameOf(rec, W), O = W.premises.overlay;
  const H = (x, z) => { const w = F.toWorld(x, z); return W.terrainH(w[0], w[1]); };
  const rows = { park: true, group: true, clear: true, level: true, clearance: true, way: true, cost: true };
  let triSum = 0, n = 0;
  const longs = [];
  for (const r of L.runways) {
    if (!r || PC.isWater(r)) continue;
    const K = PC.classOf(r), M = K.upTo === Infinity ? PC.mainApronOf(PG, L, r) : null;
    if (+r.len >= 1200) longs.push(r.id + ' ' + (PC.SKIP[r.id] ? '(skipped: ' + PC.SKIP[r.id].split(' ').slice(0, 5).join(' ') + '...)' : M ? 'main apron ' + M.id : 'none'));
    if (PC.SKIP[r.id]) continue;
    const zone = (L.areas || []).find(a => a && a.id === 'zp_' + r.id);
    if (!say(!!zone, tag + r.id + ': its plane park zp_' + r.id + ' is in the record')) { rows.park = false; continue; }
    n++;
    const ap = (L.areas || []).find(a => a && a.id === 'pk_apron_' + r.id);
    const E = PG.runwayEnds(r), toUV = (x, z) => [(x - r.c[0]) * E.d[0] + (z - r.c[1]) * E.d[1], (x - r.c[0]) * E.n[0] + (z - r.c[1]) * E.n[1]];
    const toXZ = (u, v) => [r.c[0] + E.d[0] * u + E.n[0] * v, r.c[1] + E.d[1] * u + E.n[1] * v];
    const st = r.stand && isFinite(+r.stand.x) ? [+r.stand.x, +r.stand.z] : null;
    const spots = (zone.props && zone.props.zone && Array.isArray(zone.props.zone.spots) ? zone.props.zone.spots : []).filter(s => s && isFinite(+s.x)).map(s => [+s.x, +s.z]);
    const main = !ap && M && spots.length && spots.every(s => PG.inPoly(M.poly, s[0], s[1]));
    // the ground the rows read: the apron's inner grid, or each main spot's footprint (span x length)
    const inner = [];
    const dEdge = (poly, x, z) => { let d = Infinity; for (let i = 0; i < poly.length; i++) d = Math.min(d, PG.distPtSeg(x, z, poly[i], poly[(i + 1) % poly.length])); return d; };
    let pv = false, pnote = '';
    if (ap) {
      const P = ap.props || {}, poly = ap.poly;
      pv = !!(P.draw && P.draw.look === r.look) && !!(P.wheels && +P.wheels.surface === +r.surface) && !!(P.exclude && Array.isArray(P.exclude.what) && P.exclude.what.indexOf('trees') >= 0)
        && !!(P.terraform && PG.AREA_TERRAFORM.indexOf(P.terraform.kind) >= 0) && Array.isArray(poly) && poly.length >= 3 && (!st || (PG.inPoly(poly, st[0], st[1]) && PG.inPoly(zone.poly, st[0], st[1])));
      pnote = 'apron: draw ' + (P.draw ? P.draw.look : 'none') + ', wheels ' + (P.wheels ? P.wheels.surface : 'none') + ', exclude ' + (P.exclude ? (P.exclude.what || []).join('+') : 'none') + ', terraform ' + (P.terraform ? P.terraform.kind : 'none') + (st ? ', stand ' + (PG.inPoly(poly || [[0, 0]], st[0], st[1]) ? 'in' : 'OUT') : ', no stand');
      if (Array.isArray(poly) && poly.length >= 3) { const b = PG.polyBBox(poly); for (let x = b.x0; x <= b.x1; x += GRID) for (let z = b.z0; z <= b.z1; z += GRID) if (PG.inPoly(poly, x, z) && dEdge(poly, x, z) >= EDGE) inner.push([x, z]); }
    } else if (main) {
      pv = !st || Math.hypot(st[0] - spots[0][0], st[1] - spots[0][1]) < 0.5;
      pnote = 'on main apron ' + M.id + ', ' + spots.length + ' spots, the stand ' + (pv ? 'on the first' : 'elsewhere');
      for (const s of spots) { const [u, v] = toUV(s[0], s[1]); for (let a = -K.span / 2 + 1; a <= K.span / 2 - 1 + 1e-6; a += GRID) for (let b = -K.length / 2 + 1; b <= K.length / 2 - 1 + 1e-6; b += GRID) inner.push(toXZ(u + a, v + b)); }
    } else pnote = 'neither an apron pk_apron_' + r.id + ' nor spots on a main apron' + (M ? ' (' + M.id + ')' : '');
    rows.park = say(pv, tag + r.id + ': PARK - ' + K.name + ', its park cleared, paved (' + r.look + ', surface ' + r.surface + ') and levelled, holding its stand', pnote) && rows.park;
    // GROUP (an apron strip)
    if (ap) {
      const mem = PG.groupMembers(N, zone.id), has = (l, id) => mem.some(m => m.layer === l && m.id === id);
      let moved = false;
      if (has('areas', ap.id) && (!st || has('runways', r.id))) {
        const dx = 5, dz = -3, zc = JSON.parse(JSON.stringify(zone)), ac = JSON.parse(JSON.stringify(ap)), rc = JSON.parse(JSON.stringify(r));
        PG.shiftEntry(zc, 'areas', dx, dz); PG.shiftEntry(ac, 'areas', dx, dz); PG.shiftEntry(rc, 'runways', dx, dz);
        const cOf = a => a.round ? a.round.c : a.rect.c, cz0 = cOf(zone), cz1 = cOf(zc), ca0 = cOf(ap), ca1 = cOf(ac);
        moved = Math.abs(cz1[0] - cz0[0] - dx) < 0.02 && Math.abs(cz1[1] - cz0[1] - dz) < 0.02 && Math.abs(ca1[0] - ca0[0] - dx) < 0.02 && Math.abs(ca1[1] - ca0[1] - dz) < 0.02
          && (!st || (Math.abs(rc.stand.x - st[0] - dx) < 0.02 && Math.abs(rc.stand.z - st[1] - dz) < 0.02 && PG.inPoly(ac.poly, rc.stand.x, rc.stand.z)));
      }
      rows.group = say(!!zone.group && zone.group === ap.group && moved, tag + r.id + ': GROUP - the zone, its apron' + (st ? ' and the stand' : '') + ' move as one in the editor',
        'group ' + (zone.group || 'none') + ' / ' + (ap.group || 'none') + ', members ' + mem.map(m => m.id).join(' ') + (moved ? ', moved together' : '')) && rows.group;
    }
    if (!inner.length) { rows.clear = rows.level = false; if (!quiet) { ok(false, tag + r.id + ': CLEAR / LEVEL - no ground to read (no apron, no spots)'); } continue; }
    // CLEAR
    let noEx = 0, noKill = 0;
    for (const q of inner) { const w = F.toWorld(q[0], q[1]); if (!O.excludeAt(w[0], w[1], 'trees')) noEx++; const c = O.coverAt ? O.coverAt(w[0], w[1], 1) : null; if (!(c && c.kill >= 0.5)) noKill++; }
    rows.clear = say(!noEx && !noKill, tag + r.id + ': CLEAR - no tree, bush, tall grass, stick or rock may grow in the park', inner.length + ' points, ' + noEx + ' with trees allowed, ' + noKill + ' with the cover alive') && rows.clear;
    // LEVEL
    let gMax = 0, gAt = null;
    for (const q of inner) { const gx = (H(q[0] + 1.5, q[1]) - H(q[0] - 1.5, q[1])) / 3, gz = (H(q[0], q[1] + 1.5) - H(q[0], q[1] - 1.5)) / 3, g = Math.hypot(gx, gz); if (g > gMax) { gMax = g; gAt = q; } }
    rows.level = say(gMax <= GRADE_MAX, tag + r.id + ': LEVEL - the park\'s ground no steeper than ' + GRADE_MAX * 100 + ' %', 'steepest ' + r1(gMax * 100) + ' %' + (gAt ? ' at (' + r1(gAt[0]) + ', ' + r1(gAt[1]) + ')' : '')) && rows.level;
    // CLEARANCE
    if (ap) {
      let vIn = Infinity, uOut = 0; for (const q of ap.poly) { const [u, v] = toUV(q[0], q[1]); vIn = Math.min(vIn, Math.abs(v)); uOut = Math.max(uOut, Math.abs(u) - r.len / 2); }
      const side = ap.poly.every(q => Math.sign(toUV(q[0], q[1])[1]) === Math.sign(toUV(ap.poly[0][0], ap.poly[0][1])[1]));
      const inOther = L.runways.filter(q => q && q !== r && !PC.isWater(q)).filter(q => { const B = PG.runwayBox(q, 0); return ap.poly.some(p => PG.inPoly(B, p[0], p[1])) || B.some(p => PG.inPoly(ap.poly, p[0], p[1])); }).map(q => q.id);
      rows.clearance = say(side && vIn >= r.wid / 2 - 0.05 && uOut <= 0.01 && !inOther.length, tag + r.id + ': CLEARANCE - the apron off its runway, between the thresholds, in no other strip',
        'nearest ' + r1(vIn - r.wid / 2) + ' m off the edge' + (side ? '' : ', ACROSS the runway') + (uOut > 0.01 ? ', ' + r1(uOut) + ' m past a threshold' : '') + (inOther.length ? ', in ' + inOther.join(' ') : '')) && rows.clearance;
      if (st && !quiet) { const va = Math.abs(toUV(st[0], st[1])[1]), need = Math.max(r.wid / 2, K.span / 2) + PC.CLEAR_TIP + K.length / 2; if (va < need - 0.01) console.log('  (' + tag + r.id + ': the stand, left as the user placed it, is ' + r1(va) + ' m from the centreline: a ' + K.name + ' plane wants ' + r1(need) + ')'); }
    } else {
      const need = Math.max(r.wid / 2, K.span / 2) + PC.CLEAR_TIP + K.length / 2;
      let vMin = Infinity, uOut = 0; for (const s of spots) { const [u, v] = toUV(s[0], s[1]); vMin = Math.min(vMin, Math.abs(v)); uOut = Math.max(uOut, Math.abs(u) + K.span / 2 - r.len / 2); }
      rows.clearance = say(vMin >= need - 0.01 && uOut <= 0.01, tag + r.id + ': CLEARANCE - every main-apron spot clear of the runway and a passing wingtip, between the thresholds',
        K.name + ': nearest spot ' + r1(vMin) + ' m from the centreline (wants ' + r1(need) + ')' + (uOut > 0.01 ? ', ' + r1(uOut) + ' m past a threshold' : '')) && rows.clearance;
    }
    // WAY (a strip with a stand: the composed site's way out)
    if (st) {
      const site = C.siteOf(r.id);   // (the composed site, in the world: what the pilot and the placer read - TAXICLEAR's way)
      const sw = site && site.stand ? [site.stand.x, site.stand.z] : null, tx = site && Array.isArray(site.taxiOut) ? site.taxiOut : [];
      let good = !!(sw && tx.length), why = !sw ? 'no composed stand' : !tx.length ? 'no way out' : '';
      if (good) {
        const endL = F.toLocal(tx[tx.length - 1][0], tx[tx.length - 1][1]), off = Math.abs(toUV(endL[0], endL[1])[1]);
        const path0 = [sw].concat(tx);
        let wg = 0, wAt = null;
        for (let i = 0; i + 1 < path0.length; i++) {
          const a = path0[i], c = path0[i + 1], dl = Math.hypot(c[0] - a[0], c[1] - a[1]), k = Math.max(1, Math.ceil(dl / 2));
          let prev = W.terrainH(a[0], a[1]);
          for (let j = 1; j <= k; j++) { const x = a[0] + (c[0] - a[0]) * j / k, z = a[1] + (c[1] - a[1]) * j / k, h = W.terrainH(x, z), g = Math.abs(h - prev) / (dl / k); if (g > wg) { wg = g; wAt = i; } prev = h; }
        }
        good = off <= 1 && wg <= WAY_GRADE; why = 'ends ' + r2(off) + ' m off the centreline, steepest ' + r1(wg * 100) + ' %' + (wAt !== null ? ' (leg ' + wAt + ')' : '') + (r.taxiOutVia ? ', along ' + r.taxiOutVia : ', straight');
      }
      rows.way = say(good, tag + r.id + ': WAY - the way out runs from the stand onto the centreline, ' + WAY_GRADE * 100 + ' % at most', why) && rows.way;
    }
    // COST: the apron's paint (a main apron's spots paint nothing new)
    const tr = ap && ap.poly && ap.props && ap.props.draw ? tris(ap.poly) : 0;
    triSum += tr;
    rows.cost = say(tr <= TRI_PARK, tag + r.id + ': COST - its apron paints ' + TRI_PARK + ' triangles at most at the finest grid', tr + ' triangles') && rows.cost;
  }
  if (!quiet) {
    console.log('  ' + tag + 'the aprons\' paint: ' + triSum + ' triangles at the finest grid over ' + n + ' strips, 0 new textures');
    console.log('  ' + tag + 'over 1200 m: ' + longs.join('; '));
  }
  return { rows, n, triSum };
}

if (SELFTEST) {
  // THE BEFORE: bare zones (their round shape at their centre, r 10; no props but the zone, no group), no apron, no way
  const rec = JSON.parse(fs.readFileSync(FX, 'utf8')), L = rec.layers;
  L.areas = L.areas.filter(a => !/^pk_apron_/.test(a.id)); L.roads = L.roads.filter(q => !/^pk_way_/.test(q.id));
  for (const a of L.areas) if (/^zp_/.test(a.id) && a.props && a.props.zone && a.props.zone.type === 'plane_park') {
    const c = a.rect ? a.rect.c : a.round ? a.round.c : null; if (!c) continue;
    delete a.rect; delete a.group; a.round = { c, r: 10 }; a.props = { zone: { type: 'plane_park', cat: a.props.zone.cat || 'airfield' } };
  }
  for (const r of L.runways) if (r.taxiOutVia && /^pk_way_/.test(r.taxiOutVia)) delete r.taxiOutVia;
  const f0 = fails, n0 = nOk;
  const S = check(JSON.stringify(rec), 'BEFORE ', true);
  fails = f0; nOk = n0;
  ok(!S.rows.park && !S.rows.clear && !S.rows.level, 'SELFTEST the bare zones (no apron, no clearing, surface or level) go red on PARK, CLEAR and LEVEL', 'park ' + (S.rows.park ? 'green' : 'red') + ', clear ' + (S.rows.clear ? 'green' : 'red') + ', level ' + (S.rows.level ? 'green' : 'red'));
  // an apron whose group was lost: GROUP red
  const R1 = JSON.parse(fs.readFileSync(FX, 'utf8')), a1 = R1.layers.areas.find(a => /^pk_apron_/.test(a.id));
  if (a1) { delete a1.group; const f1 = fails, n1 = nOk; const S1 = check(JSON.stringify(R1), 'NOGROUP ', true); fails = f1; nOk = n1; ok(!S1.rows.group, 'SELFTEST an apron out of its group (' + a1.id + ') goes red on GROUP', 'group ' + (S1.rows.group ? 'green' : 'red')); }
  else ok(false, 'SELFTEST an apron to take out of its group: none in the record');
  // an apron (and its zone and stand) pushed onto its runway's centreline: CLEARANCE red
  const R2 = JSON.parse(fs.readFileSync(FX, 'utf8')), a2 = R2.layers.areas.find(a => /^pk_apron_/.test(a.id) && a.rect);
  if (a2) {
    const id = a2.id.slice('pk_apron_'.length), r = R2.layers.runways.find(q => q.id === id), E = PG.runwayEnds(r), v = (a2.rect.c[0] - r.c[0]) * E.n[0] + (a2.rect.c[1] - r.c[1]) * E.n[1];
    const dx = -E.n[0] * v, dz = -E.n[1] * v, z = R2.layers.areas.find(a => a.id === 'zp_' + id);
    PG.shiftEntry(a2, 'areas', dx, dz); if (z) PG.shiftEntry(z, 'areas', dx, dz); if (r.stand) PG.shiftEntry(r, 'runways', dx, dz);
    const f2 = fails, n2 = nOk; const S2 = check(JSON.stringify(R2), 'ONTO ', true); fails = f2; nOk = n2;
    ok(!S2.rows.clearance, 'SELFTEST an apron pushed onto its runway (' + a2.id + ') goes red on CLEARANCE', 'clearance ' + (S2.rows.clearance ? 'green' : 'red'));
  } else ok(false, 'SELFTEST an apron to push onto its runway: none in the record');
}

const S = check(fs.readFileSync(FX, 'utf8'), '', false);
console.log('  ' + S.n + ' land strips, ' + nOk + ' ok, ' + fails + ' failed');
console.log('GATE PARKCLEAR: ' + (fails ? 'FAIL (' + fails + ' of ' + (nOk + fails) + ')' : 'PASS'));
process.exit(fails ? 1 : 0);
