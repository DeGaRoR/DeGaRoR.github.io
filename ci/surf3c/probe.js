// probe.js <FD> <out.json>   (env FLYDIY_GROUND_RASTER=1) - surf3-1 (* Engines · heat, 28 Dec 2026): SURF-COST 3's answers.
// The wheels' surface (world.surface), the margin's give-way (world.marginGrassAt) and the weather rung (world.wxAt, whole)
// read on a dense set of points round EVERY aerodrome of Jolene + the premises fixture: a 1.5 m jittered lattice over each
// record's box grown by 40 m / 30 m (its frame), every box edge (the running box, the 20 m / 6 m margin) crossed at
// +-1e-6 / 1e-3 / 0.05 m, each meadow's rim, and 4 000 seeded points anywhere on the island. Then THE EDITOR'S CASES (A0 28
// Dec: "the trig cache must follow a strip that's moved or added while the game runs"), each on the live registry, each read
// again over the old and the new box: E1 a strip moved (x, z), E2 re-aimed (hdg + 0.3), E3 lengthened and widened, E4 a
// strip ADDED (a new record pushed), E5 the re-aimed strip's hdg put back to its first value (the cache's compare both ways),
// E6 a record REPLACED by a copy of itself with a new hdg (a new object, the old one dropped). Every phase's answers go to
// out.ph[name] = [surface, marginGrass, wx code] per point (the points are a pure function of the seed and the registry:
// the same on every core); out.ms = the reads' time per phase (INFO); out.mut = the core's marker. An error = exit 2.
const path = require('path'), fs = require('fs'), { performance } = require('perf_hooks');
const [FDa, OUT] = process.argv.slice(2), FD = path.resolve(FDa), T = path.join(FD, 'tools');
const C = require(path.join(T, '_treecrash_lib.js')).core();
const IN = require(path.join(T, 'island_node.js'));
const out = { mut: null, n: {}, ph: {}, ms: {}, edits: [], err: null, wx: [] };   // (surf3c: wx = the distinct weather answers; a point keeps its index - the file stays small)
const WXI = new Map(), wxIdx = s => { let i = WXI.get(s); if (i === undefined) { i = out.wx.length; out.wx.push(s); WXI.set(s, i); } return i; };
try {
  const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
  out.mut = globalThis.__SURF_MUT || null;
  if (!W.surface || !W.marginGrassAt || !W.aerodromes) throw new Error('no world.surface / marginGrassAt / aerodromes');
  let seed = 20261228; const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const ptsOf = a => {   // a record's points, in the world frame
    const P = [];
    if (a.kind === 'meadow') { for (let k = 0; k < 720; k++) { const t = k / 720 * 2 * Math.PI;
      for (const d of [-0.05, -1e-3, -1e-6, 1e-6, 1e-3, 0.05]) P.push([a.x + (a.r + d) * Math.cos(t), a.z + (a.r + d) * Math.sin(t)]); }
      for (let k = 0; k < 600; k++) { const t = rnd() * 2 * Math.PI, r = Math.sqrt(rnd()) * (a.r + 30); P.push([a.x + r * Math.cos(t), a.z + r * Math.sin(t)]); }
      return P; }
    if (typeof a.hdg !== 'number' || !(a.len > 0)) return P;
    const c = Math.cos(a.hdg), s = Math.sin(a.hdg), L = a.len / 2, Wd = (a.wid || 0) / 2;
    const at = (u, v) => P.push([a.x + u * c - v * s, a.z + u * s + v * c]);   // (u along hdg, v across: u = dx c + dz s, v = -dx s + dz c)
    for (let u = -L - 40; u <= L + 40; u += 1.5) for (let v = -Wd - 30; v <= Wd + 30; v += 1.5) at(u + (rnd() - 0.5) * 1.5, v + (rnd() - 0.5) * 1.5);
    const D = [-0.05, -1e-3, -1e-6, 1e-6, 1e-3, 0.05];
    for (const eu of [L, L + 20]) for (const sg of [-1, 1]) for (const d of D) for (let v = -Wd - 10; v <= Wd + 10; v += 0.75) at(sg * (eu + d), v);
    for (const ev of [Wd, Wd + 6]) for (const sg of [-1, 1]) for (const d of D) for (let u = -L - 25; u <= L + 25; u += 2) at(u, sg * (ev + d));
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
  const base = []; for (const a of recs()) for (const q of ptsOf(a)) base.push(q); for (const q of isl) base.push(q);   // (surf3c: no push(...big) - a strip's lattice of 10^5 points spread as arguments overflowed the stack, surf3-1 / -2 on both cores)
  readAll('base', base);
  // the editor's cases, on strips that stand off the premises' own records where possible (the registry's)
  const strips = recs().filter(a => a.kind !== 'meadow' && typeof a.hdg === 'number' && a.len > 0 && a.wid > 0);
  if (strips.length < 3) throw new Error('fewer than 3 strips with a surface: ' + strips.length);
  const S1 = strips[0], S2 = strips[1], S3 = strips[2], H2 = S2.hdg;
  const edit = (name, fn, recsToRead) => { const before = recsToRead.map(a => ptsOf(a)).flat(); fn();
    const after = recsToRead.map(a => ptsOf(a)).flat(); out.edits.push(name + ': ' + recsToRead.map(a => a.id).join(',')); readAll(name, before.concat(after, isl.slice(0, 500))); };
  edit('E1_moved', () => { S1.x += 37.5; S1.z -= 12.25; }, [S1]);
  edit('E2_reaimed', () => { S2.hdg = H2 + 0.3; }, [S2]);
  edit('E3_resized', () => { S3.len += 50; S3.wid += 8; }, [S3]);
  const N = { id: 'SURF3_NEW', name: 'surf3 probe strip', kind: 'strip', x: S1.x + 400, z: S1.z - 300, hdg: 1.1, len: 600, wid: 30, surface: S1.surface };
  edit('E4_added', () => { W.aerodromes.push(N); }, [N]);
  edit('E5_hdg_back', () => { S2.hdg = H2; }, [S2]);
  const i3 = W.aerodromes.indexOf(S3); const S3b = Object.assign({}, S3, { hdg: S3.hdg - 0.45 });
  edit('E6_replaced', () => { W.aerodromes[i3] = S3b; }, [S3b]);
} catch (e) { out.err = String(e && e.stack || e); }
fs.writeFileSync(OUT, JSON.stringify(out));
if (out.err) console.log('probe STACK ' + out.err.split('\n').slice(0, 8).join(' <- '));   // (surf3c: where it failed, not only the message)
console.log('probe ' + (out.err ? 'ERROR ' + out.err.split('\n')[0] : 'ok') + ' mut ' + out.mut + ' | ' + Object.keys(out.n).map(k => k + ' ' + out.n[k] + ' pts ' + out.ms[k] + ' ms').join(', ') + ' | edits ' + out.edits.join('; '));
process.exit(out.err ? 2 : 0);
