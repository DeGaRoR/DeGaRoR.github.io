#!/usr/bin/env node
// GATE REGGRID - the registry's grid (REG-GRID, * Engines · heat, 29 Dec 2026; A0: "a gate row that walks the world's own code
// paths ... and compares the grid with a full scan afterwards, so that a future in-place move without registryChanged() turns
// red instead of giving a wrong surface quietly"). 20_world's regSurf / regMargin / inRunBox walk only the aerodrome records
// filed in the query's 256 m cell (the w8 profile: every record, every wheel query); the premises' surfaceAt / excludeAt ask
// "within half a road's width?" through roadDistNear. Both must answer as their full scans, to the bit, everywhere.
//   node tools/_reggrid_check.js
// Rows: 0 the sources (the contract line, the version bumps, the road calls); 1 the island and its queries; 2 the shipped
// registry: grid = scan at every point round every record (its box crossed at +-1e-6 / 1e-3 / 0.05 m, a 4 m lattice over it
// and 40 m round, meadow rims) and 20 000 island points; 3 THE WORLD'S OWN PATHS, each followed by the same comparison: the
// editor's move (a runway moved, re-aimed, lengthened, one added; then a move with the length unchanged: setPremises), the stepped composition
// (setSteps), a career's stage view (stageView: a staged runway's len / c vary) and back to the shipped record; 4 an in-place
// edit WITH world.registryChanged() (moved, re-aimed, resized, pushed, replaced): grid = scan; 5 THE CONTROL: an in-place
// move WITHOUT the call must make the grid differ from the scan (the gate sees it), and the call then mends it; 6 the
// roads: surfaceAt = surfaceAtScan and excludeAt = excludeAtScan across every road's edge (w / 2 +- 1e-6 / 1e-3 / 0.5 m), on
// it and 30 / 200 m off it.
'use strict';
const fs = require('fs'), path = require('path');
const TOOLS = __dirname, ROOT = path.join(TOOLS, '..');
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) fails++; return c; };
const end = () => { console.log('GATE REGGRID: ' + (fails ? 'FAIL' : 'PASS')); process.exit(fails ? 1 : 0); };

// ---- 0 the sources
const WS = fs.readFileSync(path.join(ROOT, 'src', 'core', '20_world.js'), 'utf8'), PS = fs.readFileSync(path.join(ROOT, 'src', 'core', '27_premises.js'), 'utf8');
ok(/CONTRACT, READ BEFORE CHANGING AN AERODROME RECORD/.test(WS) && /MUST call world\.registryChanged\(\) after/.test(WS), '0 the contract line stands at the top of the registry\'s code');
ok((WS.match(/REG_VER\+\+;\s+\/\/ \(REG-GRID/g) || []).length === 2 && /const registryChanged = \(\) => \{ REG_VER\+\+; \};/.test(WS), '0 premisesDrop and premisesTake bump the registry\'s version; registryChanged() too');
ok((PS.match(/roadDistNear\(roadObjs\[i\], L\[0\], L\[1\], roadObjs\[i\]\.w \/ 2\) <= roadObjs\[i\]\.w \/ 2/g) || []).length === 2 && /roadDistNear\(e\.bandRoad, L\[0\], L\[1\], e\.half\) <= e\.half/.test(PS), '0 surfaceAt and excludeAt ask roadDistNear; their scans keep roadDist');

// ---- 1 the island
let C, IN, W;
try { C = require(path.join(TOOLS, 'flight_core.js')); IN = require(path.join(TOOLS, 'island_node.js')); } catch (e) { ok(false, '1 the core loads (' + String(e.message).slice(0, 160) + ')'); end(); }
const TXT = fs.readFileSync(path.join(TOOLS, 'fixtures', 'island_jolene.json'), 'utf8'), REC0 = JSON.parse(TXT);
try { W = IN.islandWorld('jolene', { premises: TXT }); } catch (e) { ok(false, '1 the island builds (' + e.message + ')'); end(); }
const Q = W && W.registryQueries;
if (!ok(W && Q && typeof W.registryChanged === 'function' && Array.isArray(W.aerodromes) && W.premises && typeof W.premises.set === 'function', '1 the island, world.registryQueries, world.registryChanged, the premises\' set')) end();

let seed = 20261229; const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const D = [-0.05, -1e-3, -1e-6, 1e-6, 1e-3, 0.05];
const ptsOf = a => {   // a record's points, in the world frame
  const P = [];
  if (a.surface == null) return P;
  if (a.kind === 'meadow') { if (!(a.r > 0)) return P;
    for (let k = 0; k < 360; k++) { const t = k / 360 * 2 * Math.PI; for (const d of D) P.push([a.x + (a.r + d) * Math.cos(t), a.z + (a.r + d) * Math.sin(t)]); }
    for (let k = 0; k < 400; k++) { const t = rnd() * 2 * Math.PI, r = Math.sqrt(rnd()) * (a.r + 40); P.push([a.x + r * Math.cos(t), a.z + r * Math.sin(t)]); }
    return P; }
  if (typeof a.hdg !== 'number' || !(a.len > 0)) return P;
  const c = Math.cos(a.hdg), s = Math.sin(a.hdg), L = a.len / 2, Wd = (a.wid || 0) / 2;
  const at = (u, v) => P.push([a.x + u * c - v * s, a.z + u * s + v * c]);
  for (let u = -L - 60; u <= L + 60; u += 4) for (let v = -Wd - 46; v <= Wd + 46; v += 4) at(u + (rnd() - 0.5) * 4, v + (rnd() - 0.5) * 4);
  for (const eu of [L, L + 20]) for (const sg of [-1, 1]) for (const d of D) for (let v = -Wd - 10; v <= Wd + 10; v += 1) at(sg * (eu + d), v);
  for (const ev of [Wd, Wd + 6]) for (const sg of [-1, 1]) for (const d of D) for (let u = -L - 25; u <= L + 25; u += 3) at(u, sg * (ev + d));
  // the corner circle the grid files by (its reach), crossed
  const R = Math.hypot(L + 20, Wd + 6); for (let k = 0; k < 90; k++) { const t = k / 90 * 2 * Math.PI; for (const d of [-1, 0, 1, 1.5]) P.push([a.x + (R + d) * Math.cos(t), a.z + (R + d) * Math.sin(t)]); }
  return P;
};
const B = W.bounds || { x0: -24000, z0: -24000, x1: 24000, z1: 24000 };
const isl = []; for (let k = 0; k < 20000; k++) isl.push([B.x0 + rnd() * (B.x1 - B.x0), B.z0 + rnd() * (B.z1 - B.z0)]);
// grid vs scan at every point, the three queries -> [points, differing, first]
const cmp = (P) => { let n = 0, bad = 0, first = null;
  for (const [x, z] of P) { n++;
    const g = [Q.regSurf(x, z), Q.regMargin(x, z), Q.inRunBox(x, z)], s = [Q.regSurfScan(x, z), Q.regMarginScan(x, z), Q.inRunBoxScan(x, z)];
    if (!Object.is(g[0], s[0]) || g[1] !== s[1] || g[2] !== s[2]) { bad++; if (!first) first = [x.toFixed(3), z.toFixed(3), JSON.stringify(g), JSON.stringify(s)].join(' '); } }
  return { n, bad, first }; };
const allPts = () => { const P = []; for (const a of W.aerodromes) for (const q of ptsOf(a)) P.push(q); for (const q of isl) P.push(q); return P; };
const row = (tag, P) => { const r = cmp(P); ok(r.bad === 0 && r.n > 1000, `${tag}: grid = scan at ${r.n} points (${r.bad} differ${r.first ? ', first ' + r.first : ''})`); return r; };

// ---- 2 the shipped registry
const nRec = W.aerodromes.filter(a => a.surface != null).length;
ok(nRec >= 3, `2 the registry holds ${W.aerodromes.length} records, ${nRec} with a surface`);
const r2 = row('2 the shipped registry', allPts());
// (the grid answers somewhere the scan does: the strips' own surface is found through it)
ok(W.aerodromes.some(a => a.surface != null && a.kind !== 'meadow' && Q.regSurf(a.x, a.z) === Q.regSurfScan(a.x, a.z) && Q.regSurf(a.x, a.z) >= 0), '2 a strip\'s own centre answers its declared surface through the grid');

// ---- 3 the world's own paths
const clone = o => JSON.parse(JSON.stringify(o));
const rws = r => (r.layers && r.layers.runways) || [];
const recE = clone(REC0), RW = rws(recE).filter(r => Array.isArray(r.c) && r.len > 0);
if (!ok(RW.length >= 3, '3 the fixture has at least 3 runways to edit')) end();
const old = W.aerodromes.filter(a => a.premises).map(a => ({ ...a }));
RW[0].c = [RW[0].c[0] + 37.5, RW[0].c[1] - 12.25]; RW[1].hdg = (RW[1].hdg || 0) + 0.3; RW[2].len += 50; RW[2].wid = (RW[2].wid || 10) + 8;
const added = Object.assign(clone(RW[0]), { id: 'REGGRID_NEW', c: [RW[0].c[0] + 400, RW[0].c[1] - 300], hdg: 1.1 });
recE.layers.runways.push(added);
let okSet = true; try { W.premises.set(recE); } catch (e) { okSet = false; ok(false, '3 the editor\'s move composes (' + e.message + ')'); }
if (okSet) row('3 the editor\'s move (setPremises: moved, re-aimed, resized, one added) - the new and the old places', allPts().concat(...old.map(ptsOf)));
// the same count of records through the world: only the version tells the grid (a strip moved back, none added)
const recE2 = clone(REC0); rws(recE2)[0].c = [rws(recE2)[0].c[0] - 52, rws(recE2)[0].c[1] + 31];
const n0 = W.aerodromes.length; let okSet2 = true;
try { W.premises.set(REC0); W.premises.set(recE2); } catch (e) { okSet2 = false; ok(false, '3 the editor\'s second move composes (' + e.message + ')'); }
if (okSet2) row(`3 the editor's move with the registry's length unchanged (${n0} -> ${W.aerodromes.length} records)`, allPts().concat(...old.map(ptsOf)));
// the stepped composition
const recS = clone(REC0); rws(recS)[0].hdg = (rws(recS)[0].hdg || 0) - 0.2;
let okSteps = true; try { const g = W.premises.setSteps(recS); if (g && typeof g.next === 'function') { let s; do { s = g.next(); } while (!s.done); } } catch (e) { okSteps = false; ok(false, '3 the stepped composition runs (' + e.message + ')'); }
if (okSteps) row('3 the stepped composition (setSteps)', allPts());
// a career's stage view: a staged runway whose len and c vary with the track
const PG = C.PREMISES_GEN, recC = clone(REC0), st = rws(recC)[1];
st.stage = { track: 'reggrid', show: [0, null], vary: [{ show: [0, 0], len: Math.max(200, st.len - 300), c: [st.c[0] + 60, st.c[1] + 25] }] };
let okStage = !!(PG && typeof PG.stageView === 'function');
if (ok(okStage, '3 PREMISES_GEN.stageView answers')) {
  // stageView answers { rec, varied, ... } (27_premises); the world composes its .rec (world_boot.js) - and the track at 0
  // must really vary the staged runway (else the row would compare an unchanged registry)
  for (const v of [0, 1]) {
    try {
      const V = PG.stageView(recC, { reggrid: v }), hit = !!(V.varied && V.varied['runways:' + st.id]);
      ok(hit === (v === 0), `3 the stage view at ${v} ${hit ? 'varies' : 'leaves'} the staged runway ${st.id} (want ${v === 0 ? 'varied' : 'whole'})`);
      W.premises.set(V.rec); row(`3 a career's stage view (track at ${v})`, allPts());
    } catch (e) { ok(false, '3 the stage view composes (' + e.message + ')'); }
  }
}
try { W.premises.set(REC0); row('3 back to the shipped record', allPts()); } catch (e) { ok(false, '3 the shipped record composes again (' + e.message + ')'); }

// ---- 4 in-place edits WITH world.registryChanged()
const S = W.aerodromes.filter(a => a.surface != null && a.kind !== 'meadow' && a.len > 0);
const S1 = S[0], S2 = S[1], S3 = S[2];
const edit = (tag, fn, recs) => { const before = [].concat(...recs().map(ptsOf)); fn(); W.registryChanged(); row('4 ' + tag + ' + registryChanged()', before.concat(...recs().map(ptsOf), isl.slice(0, 2000))); };
edit('a record moved in place', () => { S1.x += 37.5; S1.z -= 12.25; }, () => [S1]);
edit('a record re-aimed in place', () => { S2.hdg += 0.3; }, () => [S2]);
edit('a record resized in place', () => { S3.len += 50; S3.wid += 8; }, () => [S3]);
const NEW = { id: 'REGGRID_PUSH', name: 'reggrid strip', kind: 'strip', x: S1.x + 500, z: S1.z - 350, hdg: 0.7, len: 600, wid: 30, surface: S1.surface };
edit('a record pushed', () => { W.aerodromes.push(NEW); }, () => [NEW]);
const i3 = W.aerodromes.indexOf(S3), S3b = Object.assign({}, S3, { hdg: S3.hdg - 0.45, x: S3.x + 20 });
edit('a record replaced by a new object', () => { W.aerodromes[i3] = S3b; }, () => [S3, S3b]);
// (a push alone - the length moved - is followed without the call)
const NEW2 = Object.assign({}, NEW, { id: 'REGGRID_PUSH2', x: NEW.x + 900 }); W.aerodromes.push(NEW2);
row('4 a record pushed WITHOUT the call (the length moved: followed)', ptsOf(NEW2).concat(isl.slice(0, 2000)));

// ---- 5 THE CONTROL: an in-place move without the call is seen
const M = S2, mx = M.x;
const ctlPts = () => [].concat(ptsOf(M));
const before5 = ctlPts(); M.x += 300;
const r5 = cmp(before5.concat(ctlPts()));
ok(r5.bad > 0, `5 THE CONTROL: a record moved 300 m in place WITHOUT registryChanged() - the grid differs from the scan at ${r5.bad} of ${r5.n} points (the gate sees it)`);
W.registryChanged(); row('5 ... and registryChanged() mends it', before5.concat(ctlPts()));
M.x = mx; W.registryChanged();

// ---- 6 the roads
const O = W.premises.overlay, F = O && O.frame;
if (ok(O && typeof O.surfaceAt === 'function' && typeof O.surfaceAtScan === 'function' && typeof O.excludeAt === 'function' && typeof O.excludeAtScan === 'function' && F && typeof F.toWorld === 'function', '6 the overlay\'s surfaceAt / excludeAt and their scans')) {
  const roads = ((REC0.layers && REC0.layers.roads) || []).filter(r => Array.isArray(r.pts) && r.pts.length >= 2 && r.w > 0);
  let n = 0, bad = 0, first = null, nOn = 0;
  for (const r of roads) {
    const P = r.pts; let used = 0;
    for (let i = 1; i < P.length && used < 3000; i++) {
      const a = P[i - 1], b = P[i], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); if (!(L > 0)) continue;
      const nx = -dz / L, nz = dx / L;
      for (let t = 0; t < L && used < 3000; t += 6, used++) {
        const px = a[0] + dx * t / L, pz = a[1] + dz * t / L;
        for (const off of [0, r.w / 2 - 0.5, r.w / 2 - 1e-3, r.w / 2 - 1e-6, r.w / 2 + 1e-6, r.w / 2 + 1e-3, r.w / 2 + 0.5, 30, 200]) for (const sg of [-1, 1]) {
          const w = F.toWorld(px + sg * off * nx, pz + sg * off * nz), x = w[0], z = w[1]; n++;
          const g = O.surfaceAt(x, z), s = O.surfaceAtScan(x, z); if (g >= 0) nOn++;
          const ge = O.excludeAt(x, z), se = O.excludeAtScan(x, z), gt = O.excludeAt(x, z, 'trees'), stt = O.excludeAtScan(x, z, 'trees');
          if (g !== s || ge !== se || gt !== stt) { bad++; if (!first) first = `${r.id} ${x.toFixed(3)} ${z.toFixed(3)} surface ${g}/${s} exclude ${ge}/${se} trees ${gt}/${stt}`; }
        }
      }
    }
  }
  ok(roads.length > 0 && n > 10000 && nOn > 0 && bad === 0, `6 the roads (${roads.length}): surfaceAt = surfaceAtScan and excludeAt = excludeAtScan at ${n} points across their edges (${nOn} on a surface; ${bad} differ${first ? ', first ' + first : ''})`);
}
end();
