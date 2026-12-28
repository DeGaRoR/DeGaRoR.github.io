#!/usr/bin/env node
// GATE PARKCLEAR (WS-739, the user 28 Dec via A0: "You've added the parking areas to every strip as I've asked. That's okay. But you
// haven't cleared anything. I would really need that you place an area with vegetation exclusion and an appropriate surface type
// below these things, and then you also have a little way towards the runway with a little apron so it can reach it ... that
// screws up our ability to test from parking"). Every LAND strip's plane park (tools/park_clear.js's rule: its zone `zp_<id>`,
// the water bases and park_clear's SKIP left out), read from the shipped record and its composed world:
//   PARK      the zone is an area that clears and paves: it draws the strip's own look, its wheels feel the strip's surface,
//             it keeps the trees out and it levels its ground (a terraform); the strip's stand (if it has one) stands in it
//   CLEAR     inside the park, on a 3 m grid: the trees are excluded there (the overlay's excludeAt - what the viewer's tree
//             fill and its bushes read, render_world premTreeEx / vegOut) and the pavement's paint kills the cover there
//             (coverAt's kill: the grass, the bushes, the sticks and the rocks go where a paint is)
//   LEVEL     the ground inside the park (3 m grid, the edge's 3 m left to the feather) no steeper than 2 % anywhere
//   CLEARANCE every spot (the zone's spots, else the stand) keeps a parked plane's nearest point (the strip's class: park_clear
//             CLASSES) CLEAR_TIP clear of the runway's edge and of a centreline plane's wingtip; the park lies between the
//             thresholds (never in an approach) and in no other strip's box
//   WAY       the composed way out (the site's taxiOut: the road's when `taxiOutVia` names one) starts at the stand and ends on
//             the centreline, and its ground climbs or falls 4 % at most between 2 m steps (stand -> runway)
//   COST      each park's and apron's paint (pavement.js polyGeometry: its finest 2 m grid over the shape and 13 m round it),
//             6 000 triangles at most a strip; the island's sum printed; 0 new textures (every draw is a strip look already drawn)
//   node tools/_parkclear_check.js [--verbose] [--selftest]   -> "GATE PARKCLEAR: PASS|FAIL"
//   --selftest: the record with its parks put back to master's bare zones (no clearing, no surface, no level, no apron, no
//   way) must go red on PARK, CLEAR and LEVEL; a park pushed onto its runway must go red on CLEARANCE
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
  const dSeg = (x, z, a, c) => PG.distPtSeg(x, z, a, c);
  let n = 0;
  for (let x = b.x0 - R; x < b.x1 + R; x += res) for (let z = b.z0 - R; z < b.z1 + R; z += res) {
    const cx = x + res / 2, cz = z + res / 2;
    if (PG.inPoly(poly, cx, cz)) { n++; continue; }
    let d = Infinity; for (let i = 0; i < poly.length; i++) d = Math.min(d, dSeg(cx, cz, poly[i], poly[(i + 1) % poly.length]));
    if (d <= R + res * 0.71) n++;
  }
  return 2 * n;
}

// the rows on one record text; returns { rows: { park, clear, level, clearance, way, cost }, n } (each row true when green)
function check(txt, tag, quiet) {
  const say = quiet ? (c) => c : ok;
  const rec = JSON.parse(txt), N = PG.normalise(JSON.parse(txt)), L = N.layers;
  const W = IN.islandWorld('jolene', { premises: txt }), F = PG.frameOf(rec, W), O = W.premises.overlay, CR = W.premises.rec;
  const H = (x, z) => { const w = F.toWorld(x, z); return W.terrainH(w[0], w[1]); };
  const rows = { park: true, clear: true, level: true, clearance: true, way: true, cost: true };
  let triSum = 0, n = 0;
  for (const r of L.runways) {
    if (!r || PC.isWater(r) || PC.SKIP[r.id]) continue;
    const zone = (L.areas || []).find(a => a && a.id === 'zp_' + r.id);
    if (!say(!!zone, tag + r.id + ': its plane park zp_' + r.id + ' is in the record')) { rows.park = false; continue; }
    n++;
    const P = zone.props || {}, poly = zone.poly, K = PC.classOf(r), E = PG.runwayEnds(r);
    const toUV = (x, z) => [(x - r.c[0]) * E.d[0] + (z - r.c[1]) * E.d[1], (x - r.c[0]) * E.n[0] + (z - r.c[1]) * E.n[1]];
    // PARK
    const pv = !!(P.draw && P.draw.look === r.look) && !!(P.wheels && +P.wheels.surface === +r.surface) && !!(P.exclude && Array.isArray(P.exclude.what) && P.exclude.what.indexOf('trees') >= 0)
      && !!(P.terraform && PG.AREA_TERRAFORM.indexOf(P.terraform.kind) >= 0) && Array.isArray(poly) && poly.length >= 3;
    const st = r.stand && isFinite(+r.stand.x) ? [+r.stand.x, +r.stand.z] : null;
    rows.park = say(pv && (!st || PG.inPoly(poly, st[0], st[1])), tag + r.id + ': PARK - its zone clears, paves (' + r.look + ', surface ' + r.surface + '), levels, and holds its stand',
      'draw ' + (P.draw ? P.draw.look : 'none') + ', wheels ' + (P.wheels ? P.wheels.surface : 'none') + ', exclude ' + (P.exclude ? (P.exclude.what || []).join('+') : 'none') + ', terraform ' + (P.terraform ? P.terraform.kind : 'none') + (st ? ', stand ' + (PG.inPoly(poly || [[0, 0]], st[0], st[1]) ? 'in' : 'OUT') : ', no stand')) && rows.park;
    if (!Array.isArray(poly) || poly.length < 3) { rows.clear = rows.level = rows.clearance = false; continue; }
    // the park's inner grid (its edge's EDGE m left to the feather and the paint's own fade)
    const b = PG.polyBBox(poly), inner = [];
    const dEdge = (x, z) => { let d = Infinity; for (let i = 0; i < poly.length; i++) d = Math.min(d, PG.distPtSeg(x, z, poly[i], poly[(i + 1) % poly.length])); return d; };
    for (let x = b.x0; x <= b.x1; x += GRID) for (let z = b.z0; z <= b.z1; z += GRID) if (PG.inPoly(poly, x, z) && dEdge(x, z) >= EDGE) inner.push([x, z]);
    // CLEAR
    let noEx = 0, noKill = 0;
    for (const q of inner) { const w = F.toWorld(q[0], q[1]); if (!O.excludeAt(w[0], w[1], 'trees')) noEx++; const c = O.coverAt ? O.coverAt(w[0], w[1], 1) : null; if (!(c && c.kill >= 0.5)) noKill++; }
    rows.clear = say(inner.length > 0 && !noEx && !noKill, tag + r.id + ': CLEAR - no tree, bush, tall grass, stick or rock may grow in the park', inner.length + ' points, ' + noEx + ' with trees allowed, ' + noKill + ' with the cover alive') && rows.clear;
    // LEVEL
    let gMax = 0, gAt = null;
    for (const q of inner) { const gx = (H(q[0] + 1.5, q[1]) - H(q[0] - 1.5, q[1])) / 3, gz = (H(q[0], q[1] + 1.5) - H(q[0], q[1] - 1.5)) / 3, g = Math.hypot(gx, gz); if (g > gMax) { gMax = g; gAt = q; } }
    rows.level = say(inner.length > 0 && gMax <= GRADE_MAX, tag + r.id + ': LEVEL - the park\'s ground no steeper than ' + GRADE_MAX * 100 + ' %', 'steepest ' + r1(gMax * 100) + ' %' + (gAt ? ' at (' + r1(gAt[0]) + ', ' + r1(gAt[1]) + ')' : '')) && rows.level;
    // CLEARANCE
    const spots = (P.zone && Array.isArray(P.zone.spots) && P.zone.spots.length ? P.zone.spots.map(s => [+s.x, +s.z]) : []).concat(st ? [st] : []);
    const need = Math.max(r.wid / 2, K.span / 2) + PC.CLEAR_TIP + K.length / 2;
    let vMin = Infinity; for (const s of spots) vMin = Math.min(vMin, Math.abs(toUV(s[0], s[1])[1]));
    let uOut = 0; for (const q of poly) uOut = Math.max(uOut, Math.abs(toUV(q[0], q[1])[0]) - r.len / 2);
    const inOther = L.runways.filter(q => q && q !== r && !PC.isWater(q)).filter(q => { const B = PG.runwayBox(q, 0); return poly.some(p => PG.inPoly(B, p[0], p[1])) || B.some(p => PG.inPoly(poly, p[0], p[1])); }).map(q => q.id);
    rows.clearance = say(spots.length > 0 && vMin >= need - 0.01 && uOut <= 0.01 && !inOther.length, tag + r.id + ': CLEARANCE - every parked plane ' + PC.CLEAR_TIP + ' m clear of the runway and a passing wingtip, the park between the thresholds',
      K.name + ': nearest spot ' + r1(vMin) + ' m from the centreline (wants ' + r1(need) + '), ' + (uOut > 0.01 ? r1(uOut) + ' m past a threshold' : 'between the thresholds') + (inOther.length ? ', in ' + inOther.join(' ') : '')) && rows.clearance;
    // WAY (a strip with a stand: the composed site's way out)
    if (st) {
      const site = C.siteOf(r.id);   // (the composed site, in the world: what the pilot and the placer read - TAXICLEAR's way)
      const sw = site && site.stand ? [site.stand.x, site.stand.z] : null, tx = site && Array.isArray(site.taxiOut) ? site.taxiOut : [];
      let good = !!(sw && tx.length), why = !sw ? 'no composed stand' : !tx.length ? 'no way out' : '';
      if (good) {
        const ln = PG.runwayEnds(r), endL = F.toLocal(tx[tx.length - 1][0], tx[tx.length - 1][1]), off = Math.abs(toUV(endL[0], endL[1])[1]);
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
    // COST: the park's paint and its apron's
    const ap = (L.areas || []).find(a => a && a.id === 'pk_apron_' + r.id);
    const tr = (P.draw ? tris(poly) : 0) + (ap && ap.poly && ap.props && ap.props.draw ? tris(ap.poly) : 0);
    triSum += tr;
    rows.cost = say(tr <= TRI_PARK, tag + r.id + ': COST - its park and apron paint ' + TRI_PARK + ' triangles at most at the finest grid', tr + ' triangles') && rows.cost;
  }
  // (the island's sum, printed: the pavement draws its polygons by distance - PL.res 2 / 4 / 8 / 16 m - so a view pays the finest
  //  grid for the parks near it only; what a cell pays is the bench's, after Brutus-5)
  console.log('  ' + tag + 'the parks\' and aprons\' paint: ' + triSum + ' triangles at the finest grid over ' + n + ' strips, 0 new textures');
  return { rows, n, triSum };
}

if (SELFTEST) {
  // THE BEFORE: master's bare zones (their round shape at the stand, r 10; no props but the zone), no apron, no way
  const rec = JSON.parse(fs.readFileSync(FX, 'utf8')), L = rec.layers;
  L.areas = L.areas.filter(a => !/^pk_apron_/.test(a.id)); L.roads = L.roads.filter(q => !/^pk_way_/.test(q.id));
  for (const a of L.areas) if (/^zp_/.test(a.id) && a.props && a.props.zone && a.props.zone.type === 'plane_park') {
    const c = a.rect ? a.rect.c : a.round ? a.round.c : null; if (!c) continue;
    delete a.rect; a.round = { c, r: 10 }; a.props = { zone: { type: 'plane_park', cat: a.props.zone.cat || 'airfield' } };
  }
  for (const r of L.runways) delete r.taxiOutVia;
  const f0 = fails, n0 = nOk;
  const S = check(JSON.stringify(rec), 'BEFORE ', true);
  fails = f0; nOk = n0;
  ok(!S.rows.park && !S.rows.clear && !S.rows.level, 'SELFTEST the bare zones (no clearing, surface or level) go red on PARK, CLEAR and LEVEL', 'park ' + (S.rows.park ? 'green' : 'red') + ', clear ' + (S.rows.clear ? 'green' : 'red') + ', level ' + (S.rows.level ? 'green' : 'red'));
  // a park pushed onto its runway (the first planned strip's zone and spots moved to the centreline)
  const R2 = JSON.parse(fs.readFileSync(FX, 'utf8')), z = R2.layers.areas.find(a => /^zp_/.test(a.id) && a.rect && a.props && a.props.draw);
  if (z) {
    const r = R2.layers.runways.find(q => 'zp_' + q.id === z.id), E = PG.runwayEnds(r), v = (z.rect.c[0] - r.c[0]) * E.n[0] + (z.rect.c[1] - r.c[1]) * E.n[1];
    const sh = [-E.n[0] * v, -E.n[1] * v]; z.rect.c = [z.rect.c[0] + sh[0], z.rect.c[1] + sh[1]];
    for (const s of z.props.zone.spots || []) { s.x += sh[0]; s.z += sh[1]; }
    if (r.stand) { r.stand.x += sh[0]; r.stand.z += sh[1]; }
    const f1 = fails, n1 = nOk; const S2 = check(JSON.stringify(R2), 'ONTO ', true); fails = f1; nOk = n1;
    ok(!S2.rows.clearance, 'SELFTEST a park pushed onto its runway (' + z.id + ') goes red on CLEARANCE', 'clearance ' + (S2.rows.clearance ? 'green' : 'red'));
  } else ok(false, 'SELFTEST a park to push onto its runway: none in the record');
}

const S = check(fs.readFileSync(FX, 'utf8'), '', false);
console.log('  ' + S.n + ' land strips, ' + nOk + ' ok, ' + fails + ' failed');
console.log('GATE PARKCLEAR: ' + (fails ? 'FAIL (' + fails + ' of ' + (nOk + fails) + ')' : 'PASS'));
process.exit(fails ? 1 : 0);
