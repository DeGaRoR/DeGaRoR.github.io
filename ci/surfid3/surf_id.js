// surfid-3 (28 Dec): the world from the core under test (C.makeWorld), a doctored core's marker, SYN's undrawn boxes (see below)
// surf_id.js <FD> <out.json>   (env FLYDIY_GROUND_RASTER=1 as the page; FLYDIY_CORE=<doctored core> for a mutant)
// SURF-COST proof (* Engines · heat, 27 Dec 2026): EVERY surface answer the wheels and the world's readers get, on a set of
// probes, written in full so two cores' files compare answer by answer. Readers: world.surface (islandSurface: the wheels),
// world.marginGrassAt (giveWay), premises.surfaceAt / shoulderAt (the premises' own). Probes:
//   AERO:<id>   every aerodrome: its running box + 80 m around, a 3 m lattice (apron, shoulders, the box edge, grass, water)
//   CUT:<id>    the early box cut: points at +-((len + wid) / 2 + 1) m +- 0.01 m on both axes, and on the diagonals
//   HOME        home's premises around the hangar and the stand: a 1 m lattice, 400 x 400 m
//   SHORE       2000 points where the ground crosses the water line (a 25 m scan of the island's extent, the edges refined)
//   RAND        40 000 seeded points over the premises' extent
//   WARM        AERO:HOME and HOME again, in reverse order (the caches warm): must equal the cold answers
//   REAIM       an aerodrome re-aimed IN PLACE (hdg + 0.3, as a Lab field / an editor move does) then its lattice; then back
//   RECORD      setPremises(a changed record: every surface polygon 15 m along x, the HOME runway's hdg + 0.2): AERO/HOME/CUT again
const path = require('path'), fs = require('fs'), crypto = require('crypto');
const [FDa, OUT] = process.argv.slice(2), FD = path.resolve(FDa), T = path.join(FD, 'tools');
const C = require(path.join(T, '_treecrash_lib.js')).core(), IN = require(path.join(T, 'island_node.js'));
let fxText = fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8');
// SURF_SYN=1: SYNTHETIC SHOULDERS (REDS: the island has none, so the shared-shoulders NEG needs a record WITH some): a GRAVEL
// band 6 m wide beside each side of the HOME, w2 and w3 runways, 0.5 m off the edge, along 80 % of the length (27_premises
// shoulderOf: GRAVEL inside the strip's reach and along >= half its length). Both cores read the same record.
const SYN = process.env.SURF_SYN === '1';
if (SYN) { const rec = JSON.parse(fxText); for (const id of ['HOME', 'w2', 'w3']) { const r = rec.layers.runways.find(q => q.id === id); if (!r) continue;
  const d = [Math.cos(r.hdg), Math.sin(r.hdg)], n = [-d[1], d[0]], P = (u, v) => [+(r.c[0] + d[0] * u + n[0] * v).toFixed(3), +(r.c[1] + d[1] * u + n[1] * v).toFixed(3)];
  for (const sg of [-1, 1]) { const v0 = sg * (r.wid / 2 + 0.5), v1 = sg * (r.wid / 2 + 6.5), u = 0.4 * r.len;
    rec.layers.surface.push({ id: 'syn_sh_' + id + (sg > 0 ? '_l' : '_r'), surface: 6, poly: [P(-u, v0), P(u, v0), P(u, v1), P(-u, v1)] }); } }
  fxText = JSON.stringify(rec); }

// surfid-3: THE WORLD IS BUILT FROM C, the core under test. surfid-2 called IN.islandWorld, which requires the tree's own
// tools/flight_core.js whatever FLYDIY_CORE says: its three mutants' worlds were the clean core's, so no NEG ever ran.
// A doctored core carries a marker (globalThis.__SURF_MUT, appended by run.sh): res.info.mut, checked by run.sh.
const W = C.makeWorld(0, { island: C.ISLAND_GEN.makeIsland(IN.islandBoot('jolene')), premises: fxText });
const res = { core: process.env.FLYDIY_CORE || 'tools/flight_core.js', raster: process.env.FLYDIY_GROUND_RASTER === '1', syn: process.env.SURF_SYN === '1', probes: {}, info: {}, errors: [] };
const guard = (name, fn) => { try { fn(); } catch (e) { res.errors.push(name + ': ' + String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')); } };
const PM = () => W.premises && W.premises.overlay;   // (W.premises is the handle { overlay, rec, set, setSteps }; the overlay answers)
const ans = (x, z) => {
  const s = W.surface(x, z), g = W.marginGrassAt ? (W.marginGrassAt(x, z) ? 1 : 0) : -9;
  const P = PM(), ps = P && P.surfaceAt ? P.surfaceAt(x, z) : -9, sh = P && P.shoulderAt ? (P.shoulderAt(x, z) || '-') : '-';
  return s + ',' + g + ',' + ps + ',' + sh;
};
function probe(name, pts) {
  const v = new Array(pts.length); for (let i = 0; i < pts.length; i++) v[i] = ans(pts[i][0], pts[i][1]);
  const h = crypto.createHash('sha1'); for (const a of v) h.update(a + ';');
  res.probes[name] = { n: pts.length, hash: h.digest('hex'), pts: pts.map(p => p[0].toFixed(3) + ' ' + p[1].toFixed(3)), v };
  return v;
}
function aeroPts(a, step, pad) {
  const c = Math.cos(a.hdg), s = Math.sin(a.hdg), out = [];
  const hl = (a.len || 0) / 2 + pad, hw = (a.wid || 0) / 2 + pad;
  for (let u = -hl; u <= hl + 1e-9; u += step) for (let w = -hw; w <= hw + 1e-9; w += step) out.push([a.x + u * c - w * s, a.z + u * s + w * c]);
  return out;
}
function cutPts(a) {
  const R = ((a.len || 0) + (a.wid || 0)) / 2 + 1, out = [];
  for (const d of [-0.01, 0, 0.01]) for (const sg of [-1, 1]) for (let t = -R; t <= R; t += Math.max(1, R / 40)) {
    out.push([a.x + sg * (R + d), a.z + t]); out.push([a.x + t, a.z + sg * (R + d)]); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const d of [-0.01, 0, 0.01]) out.push([a.x + sx * (R + d), a.z + sz * (R + d)]);
  return out;
}
const home = W.aerodromes.find(a => a.id === 'HOME'), site = C.siteOf('HOME');
const homePts = () => { const out = []; const P = PM(), F = P && P.frame; const hx = home.x, hz = home.z;
  // around the hangar and the stand: in world coords from the site's local spots, else round HOME's own centre
  // the hangar and the stand: node's replay starts at x -148 z 588 off HOME's stand (the aerodrome's centre is -301, 221)
  let cx = -160, cz = 560;
  res.info.homeCentre = [cx, cz];
  for (let x = -200; x <= 200; x += 1) for (let z = -200; z <= 200; z += 1) out.push([cx + x, cz + z]);
  return out; };
// bench positions (the 1060's slow stretch, node's taxi): a 0.5 m lattice round the line -148,588 -> -135,374
const benchPts = () => { const out = []; for (let t = 0; t <= 1; t += 1 / 400) { const x = -148 + 13 * t, z = 588 - 214 * t; for (let w = -6; w <= 6; w += 0.5) out.push([x + w, z]); } return out; };
const run = (tag0) => { const tag = (SYN ? 'SYN:' : '') + tag0;
  const A = W.aerodromes.filter(a => a.len > 0 || a.wid > 0);
  for (const a of A) { probe(tag + 'AERO:' + a.id, aeroPts(a, 3, 80)); probe(tag + 'CUT:' + a.id, cutPts(a)); }
  probe(tag + 'HOME', homePts()); probe(tag + 'BENCH', benchPts());
};
const t0 = Date.now();
res.info.aerodromes = W.aerodromes.map(a => [a.id, a.kind, a.surface, +(a.len || 0).toFixed(1), +(a.wid || 0).toFixed(1)]);
res.info.shoulders = PM() && PM().rwyClearances ? PM().rwyClearances().filter(r => r.kind === 'shoulder').length : null;
res.info.mut = globalThis.__SURF_MUT || null;   // (a doctored core's marker: run.sh requires it to be the mutant's id)
// SYN: DECLARED, UNDRAWN STRIP BOXES over the synthetic shoulders (surfid-3). giveWay's inRunBox guard decides an answer only
// where a give-way candidate (a shoulder, a margin) lies in a strip's running box that is NOT drawn - a drawn strip's cover kill
// already says no (drawnAt); 20_world.js: "a declared, undrawn B has no kill to save it". The cooked island has none, so
// SURF-COST's box cut and cached trig decide nothing there (surfid-2's tight_cut / stale_trig equivalent on it). These boxes make
// the guard decisive (info.boxDecisive = points where the box turns a give-way off; must be > 0), so the cut and the trig can
// be seen. A box: kind strip, surface 6, no premises, 4 m wide inside the 6 m band, 60 % of the strip's length, both sides.
const synBoxes = [];
if (SYN) guard('synbox', () => {
  for (const id of ['w3', 'w2']) { const r = W.aerodromes.find(a => a.id === id); if (!r) continue;
    const c = Math.cos(r.hdg), s = Math.sin(r.hdg);
    for (const sg of [-1, 1]) { const v = sg * (r.wid / 2 + 3.5);
      synBoxes.push({ id: 'synbox_' + id + (sg > 0 ? '_l' : '_r'), name: 'synthetic undrawn box', kind: 'strip', surface: 6, x: r.x - s * v, z: r.z + c * v, hdg: r.hdg, len: 0.6 * r.len, wid: 4 }); } }
  const lat = b => aeroPts(b, 1, 3);
  const off = synBoxes.map(b => probe('SYN:BOXOFF:' + b.id, lat(b)));
  for (const b of synBoxes) W.aerodromes.push(b);
  const on = synBoxes.map(b => probe('SYN:BOXON:' + b.id, lat(b)));
  let dec = 0; off.forEach((v, i) => v.forEach((a, j) => { if (a.split(',')[1] === '1' && on[i][j].split(',')[1] === '0') dec++; }));
  res.info.synBoxes = synBoxes.length; res.info.boxDecisive = dec;
  if (!dec) res.errors.push('synbox: no point where the undrawn box turns a give-way off - the guard is still not decisive');
});
guard('run', () => run(''));
// SYN: the undrawn boxes re-aimed IN PLACE (hdg + 0.3) - the stale-trig case on a box that decides answers - then back
if (SYN) guard('synreaim', () => { for (const b of synBoxes) { const h0 = b.hdg; b.hdg = h0 + 0.3;
  probe('SYN:REAIM:' + b.id, aeroPts(Object.assign({}, b, { hdg: h0 }), 1, 3)); b.hdg = h0; probe('SYN:REAIMBACK:' + b.id, aeroPts(b, 1, 3)); } });
res.info.premisesProbed = !!(PM() && PM().surfaceAt && PM().shoulderAt);
if (!res.info.premisesProbed) res.errors.push('the premises overlay has no surfaceAt / shoulderAt: its answers would not be probed');
if (!SYN) guard('extra', () => {   // (the synthetic run: the lattices, the CUTs and the RECORD only)
// SHORE: a 25 m scan; where the sign of (h - 0.05) flips between neighbours, 8 points across the crossing
{ const ex = JSON.parse(fxText).frame.extent;
  const pts = []; const H = (x, z) => W.terrainH(x, z) > 0.05;
  for (let x = ex.x0; x < ex.x1 && pts.length < 2000; x += 25) for (let z = ex.z0; z < ex.z1 && pts.length < 2000; z += 25)
    if (H(x, z) !== H(x + 25, z)) for (let k = 0; k < 8; k++) pts.push([x + 25 * k / 7, z]);
  probe('SHORE', pts); }
{ let s = 12345; const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648; const ex = JSON.parse(fxText).frame.extent, pts = [];
  for (let i = 0; i < 40000; i++) pts.push([ex.x0 + (ex.x1 - ex.x0) * rnd(), ex.z0 + (ex.z1 - ex.z0) * rnd()]); probe('RAND', pts); }
// WARM: again, reversed, must equal the cold answers (within this core)
{ const cold = res.probes['AERO:HOME'], pts = cold.pts.map(q => q.split(' ').map(Number)).reverse(), v = pts.map(p => ans(p[0], p[1])).reverse();
  res.info.warmEqualsCold = v.every((a, i) => a === cold.v[i]); probe('WARM:AERO:HOME', pts.slice().reverse()); }
// REAIM in place: every non-water aerodrome with a box, hdg + 0.3, its lattice, then back (the answers must come back too)
{ for (const a of W.aerodromes.filter(q => q.len > 0 && q.kind !== 'water').slice(0, 12)) { const h0 = a.hdg; a.hdg = h0 + 0.3;
    probe('REAIM:' + a.id, aeroPts(Object.assign({}, a, { hdg: h0 }), 4, 40)); a.hdg = h0; probe('REAIMBACK:' + a.id, aeroPts(a, 4, 40)); } }
});
// RECORD: a changed record through setPremises (the editor's / the Lab's path): surfaces 15 m along x, HOME's runway + 0.2 rad
guard('record', () => { const rec = JSON.parse(fxText); for (const s of rec.layers.surface || []) if (Array.isArray(s.poly)) s.poly = s.poly.map(p => Array.isArray(p) ? [p[0] + 15, p[1]] : Object.assign({}, p, { x: p.x + 15 }));
  const rw = (rec.layers.runways || []).find(r => r.id === 'HOME'); if (rw) rw.hdg = (+rw.hdg || 0) + 0.2;
  res.info.recordRunway = rw ? rw.id : null;
  const r = W.premises.set(JSON.stringify(rec)); res.info.setPremises = typeof r;
  res.info.shouldersAfter = PM() && PM().rwyClearances ? PM().rwyClearances().filter(q => q.kind === 'shoulder').length : null;
  run('REC:'); });
res.info.wallS = (Date.now() - t0) / 1000;
fs.writeFileSync(OUT, JSON.stringify(res));
if (res.errors.length) console.log('ERRORS ' + JSON.stringify(res.errors));
console.log('surf_id', res.core, 'raster', res.raster, 'probes', Object.keys(res.probes).length, 'answers', Object.values(res.probes).reduce((t, p) => t + p.n, 0),
  'shoulders', res.info.shoulders, '->', res.info.shouldersAfter, 'warm=cold', res.info.warmEqualsCold, 'record rwy', res.info.recordRunway, 'mut', res.info.mut, 'synBoxes', res.info.synBoxes, 'boxDecisive', res.info.boxDecisive, 'wall', res.info.wallS + ' s');
