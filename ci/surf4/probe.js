// probe.js <FD> <out.json>   (env FLYDIY_GROUND_RASTER=1) - surf4 (* Engines · heat, 29 Dec 2026): REG-GRID's answers.
// surf3c's probe (world.surface / marginGrassAt / wxAt round EVERY aerodrome: a 1.5 m jittered lattice over each record's box
// grown 40 m / 30 m, every box edge crossed at +-1e-6 / 1e-3 / 0.05 m, the meadows' rims, 4 000 seeded island points), plus
// THE ROADS (every premises road's edge crossed at w / 2 +- 1e-6 / 1e-3 / 0.5 m, on it, 30 m and 200 m off: the road cut),
// then THE EDITOR'S CASES on the live registry, each read over the old and the new place: E1 a strip moved (x, z), E2 re-aimed,
// E3 lengthened and widened, E4 a strip ADDED, E5 the re-aimed hdg put back, E6 a record REPLACED by a new object - each
// in-place edit followed by world.registryChanged() where the core has it (the contract; B has no grid and no call) - and
// E7 THE EDITOR'S MOVE THROUGH THE WORLD (premises.set of the fixture with a runway moved and one re-aimed: premisesDrop +
// premisesTake), read over every record and road again. out.ph[name] = [surface, marginGrass, wx index] per point.
const path = require('path'), fs = require('fs'), { performance } = require('perf_hooks');
const [FDa, OUT] = process.argv.slice(2), FD = path.resolve(FDa), T = path.join(FD, 'tools');
const C = require(path.join(T, '_treecrash_lib.js')).core();
const IN = require(path.join(T, 'island_node.js'));
const out = { mut: null, n: {}, ph: {}, ms: {}, edits: [], err: null, wx: [], rc: false };
const WXI = new Map(), wxIdx = s => { let i = WXI.get(s); if (i === undefined) { i = out.wx.length; out.wx.push(s); WXI.set(s, i); } return i; };
try {
  const TXT = fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8'), REC = JSON.parse(TXT);
  const W = IN.islandWorld('jolene', { premises: TXT });
  out.mut = globalThis.__SURF_MUT || null;
  if (!W.surface || !W.marginGrassAt || !W.aerodromes) throw new Error('no world.surface / marginGrassAt / aerodromes');
  out.rc = typeof W.registryChanged === 'function';
  const RC = () => { if (out.rc) W.registryChanged(); };
  let seed = 20261229; const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const ptsOf = a => {
    const P = [];
    if (a.kind === 'meadow') { for (let k = 0; k < 720; k++) { const t = k / 720 * 2 * Math.PI;
      for (const d of [-0.05, -1e-3, -1e-6, 1e-6, 1e-3, 0.05]) P.push([a.x + (a.r + d) * Math.cos(t), a.z + (a.r + d) * Math.sin(t)]); }
      for (let k = 0; k < 600; k++) { const t = rnd() * 2 * Math.PI, r = Math.sqrt(rnd()) * (a.r + 30); P.push([a.x + r * Math.cos(t), a.z + r * Math.sin(t)]); }
      return P; }
    if (typeof a.hdg !== 'number' || !(a.len > 0)) return P;
    const c = Math.cos(a.hdg), s = Math.sin(a.hdg), L = a.len / 2, Wd = (a.wid || 0) / 2;
    const at = (u, v) => P.push([a.x + u * c - v * s, a.z + u * s + v * c]);
    for (let u = -L - 40; u <= L + 40; u += 1.5) for (let v = -Wd - 30; v <= Wd + 30; v += 1.5) at(u + (rnd() - 0.5) * 1.5, v + (rnd() - 0.5) * 1.5);
    const D = [-0.05, -1e-3, -1e-6, 1e-6, 1e-3, 0.05];
    for (const eu of [L, L + 20]) for (const sg of [-1, 1]) for (const d of D) for (let v = -Wd - 10; v <= Wd + 10; v += 0.75) at(sg * (eu + d), v);
    for (const ev of [Wd, Wd + 6]) for (const sg of [-1, 1]) for (const d of D) for (let u = -L - 25; u <= L + 25; u += 2) at(u, sg * (ev + d));
    // (surf4: the grid's reach - the circle round the margin box's corners - crossed)
    const R = Math.hypot(L + 20, Wd + 6); for (let k = 0; k < 360; k++) { const t = k / 360 * 2 * Math.PI; for (const d of [-1, -1e-3, 0, 1e-3, 1, 1.5]) P.push([a.x + (R + d) * Math.cos(t), a.z + (R + d) * Math.sin(t)]); }
    return P;
  };
  const roadPts = () => {   // every premises road's edges, in the world frame (the fixture's own roads; the frame from the live overlay)
    const O = W.premises && W.premises.overlay, F = O && O.frame, P = [];
    if (!F || typeof F.toWorld !== 'function') throw new Error('no premises frame');
    const roads = ((REC.layers && REC.layers.roads) || []).filter(r => Array.isArray(r.pts) && r.pts.length >= 2 && r.w > 0);
    for (const r of roads) { let used = 0;
      for (let i = 1; i < r.pts.length && used < 400; i++) {
        const a = r.pts[i - 1], b = r.pts[i], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); if (!(L > 0)) continue;
        const nx = -dz / L, nz = dx / L;
        for (let t = 0; t < L && used < 400; t += 5, used++) { const px = a[0] + dx * t / L, pz = a[1] + dz * t / L;
          for (const off of [0, r.w / 4, r.w / 2 - 0.5, r.w / 2 - 1e-3, r.w / 2 - 1e-6, r.w / 2 + 1e-6, r.w / 2 + 1e-3, r.w / 2 + 0.5, 30, 200]) for (const sg of [-1, 1]) {
            const w = F.toWorld(px + sg * off * nx, pz + sg * off * nz); P.push([w[0], w[1]]); } } } }
    out.nRoads = roads.length;
    return P;
  };
  const isl = []; { for (let k = 0; k < 4000; k++) isl.push([-24000 + rnd() * 48000, -24000 + rnd() * 48000]); }
  const recs = () => W.aerodromes.filter(a => a && a.surface != null);
  const readAll = (name, P) => { const t = performance.now(), A = new Array(P.length);
    for (let i = 0; i < P.length; i++) { const [x, z] = P[i]; let s, g, w;
      try { s = W.surface(x, z); } catch (e) { s = 'E:' + e.message; }
      try { g = W.marginGrassAt(x, z) ? 1 : 0; } catch (e) { g = 'E'; }
      try { const r = W.wxAt ? W.wxAt(x, z) : null; w = r == null ? -1 : wxIdx(JSON.stringify(r)); } catch (e) { w = 'E'; }
      A[i] = [s, g, w]; }
    out.ph[name] = A; out.n[name] = P.length; out.ms[name] = +(performance.now() - t).toFixed(1); };
  const allPts = () => { const P = []; for (const a of recs()) for (const q of ptsOf(a)) P.push(q); for (const q of isl) P.push(q); return P; };
  const RP = roadPts();
  readAll('base', allPts());
  readAll('roads', RP);
  const strips = recs().filter(a => a.kind !== 'meadow' && typeof a.hdg === 'number' && a.len > 0 && a.wid > 0);
  if (strips.length < 3) throw new Error('fewer than 3 strips with a surface: ' + strips.length);
  const S1 = strips[0], S2 = strips[1], S3 = strips[2], H2 = S2.hdg;
  const edit = (name, fn, recsToRead) => { const before = recsToRead.map(a => ptsOf(a)).flat(); fn(); RC();
    const after = recsToRead.map(a => ptsOf(a)).flat(); out.edits.push(name + ': ' + recsToRead.map(a => a.id).join(',')); readAll(name, before.concat(after, isl.slice(0, 500))); };
  edit('E1_moved', () => { S1.x += 37.5; S1.z -= 12.25; }, [S1]);
  edit('E2_reaimed', () => { S2.hdg = H2 + 0.3; }, [S2]);
  edit('E3_resized', () => { S3.len += 50; S3.wid += 8; }, [S3]);
  const N = { id: 'SURF4_NEW', name: 'surf4 probe strip', kind: 'strip', x: S1.x + 400, z: S1.z - 300, hdg: 1.1, len: 600, wid: 30, surface: S1.surface };
  edit('E4_added', () => { W.aerodromes.push(N); }, [N]);
  edit('E5_hdg_back', () => { S2.hdg = H2; }, [S2]);
  const i3 = W.aerodromes.indexOf(S3); const S3b = Object.assign({}, S3, { hdg: S3.hdg - 0.45 });
  edit('E6_replaced', () => { W.aerodromes[i3] = S3b; }, [S3, S3b]);
  // E7: the editor's move through the world (premisesDrop + premisesTake; the same count of records: only the version tells)
  const R2 = JSON.parse(TXT), rw = ((R2.layers && R2.layers.runways) || []).filter(r => Array.isArray(r.c) && r.len > 0);
  if (rw.length < 2) throw new Error('fewer than 2 premises runways');
  const prem0 = W.aerodromes.filter(a => a.premises).map(a => Object.assign({}, a));
  rw[0].c = [rw[0].c[0] + 45, rw[0].c[1] + 20]; rw[1].hdg = (rw[1].hdg || 0) + 0.25;
  W.premises.set(R2);
  out.edits.push('E7_setPremises: ' + rw[0].id + ' moved, ' + rw[1].id + ' re-aimed; ' + W.aerodromes.length + ' records');
  readAll('E7_setPremises', allPts().concat(prem0.map(a => ptsOf(a)).flat(), roadPts()));
} catch (e) { out.err = String(e && e.stack || e); }
fs.writeFileSync(OUT, JSON.stringify(out));
if (out.err) console.log('probe STACK ' + out.err.split('\n').slice(0, 8).join(' <- '));
console.log('probe ' + (out.err ? 'ERROR ' + out.err.split('\n')[0] : 'ok') + ' mut ' + out.mut + ' rc ' + out.rc + ' roads ' + out.nRoads + ' | ' + Object.keys(out.n).map(k => k + ' ' + out.n[k] + ' pts ' + out.ms[k] + ' ms').join(', ') + ' | edits ' + out.edits.join('; '));
process.exit(out.err ? 2 : 0);
