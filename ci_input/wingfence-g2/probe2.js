'use strict';
// probe2.js <flyDiy dir> <outdir> <label> <build.json>... : def + shakedown digests (the def written out for a diff) and,
// per STOL range of the skin, its last nf*per vertices (the fences: emitted last in the range; per = 114 now, 54 before)
const path = require('path'), crypto = require('crypto'), fs = require('fs');
const D = path.resolve(process.argv[2]), OUT = process.argv[3], LBL = process.argv[4];
const C = require(path.join(D, 'tools', 'flight_core.js')), LB = require(path.join(D, 'tools', '_load_build.js'));
const dig = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 12);
const safe = o => { const seen = new WeakSet(); return JSON.stringify(o, (k, x) => {
  if (x && typeof x === 'object') { if (seen.has(x)) return '~'; seen.add(x); if (ArrayBuffer.isView(x)) return Array.from(x); }
  return typeof x === 'function' ? undefined : x; }, 1); };
for (const f of process.argv.slice(5)) {
  const spec = LB.loadBuild(path.resolve(f)).spec;
  const def = C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(spec))));
  const sh = C.genShakedown(def, { corners: false, slim: true });
  const sd = safe(def); fs.writeFileSync(path.join(OUT, 'def_' + LBL + '_' + path.basename(f)), sd);
  const w = C.genWing(def), g = w.groups.skin, nf = Math.round(+((spec.wings && spec.wings[0] && spec.wings[0].stol && spec.wings[0].stol.fences) || 0));
  const R = (w.stolV && w.stolV.skin) || [];
  const P = i => [g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const fences = [];
  for (const [a, b] of R) for (const per of [114, 54]) {
    if (b - a < nf * per) continue;
    // which layout: the 114 one has its twin 27 on at a thickness, the rim after - try 114 first, keep it if the faces pair
    const out = [];
    for (let k = 0; k < nf; k++) {
      const i0 = b - (nf - k) * per; let th = [1e9, 0];
      for (let j = 0; j < 27; j++) { const d = Math.hypot(...sub(P(i0 + j), P(i0 + 27 + j))); th = [Math.min(th[0], d), Math.max(th[1], d)]; }
      const set = new Set(); for (let i = i0; i < i0 + per; i++) set.add(i);
      const cen = [0, 0, 0]; for (const i of set) { const p = P(i); for (let q = 0; q < 3; q++) cen[q] += p[q] / per; }
      let aw = 0, tw = 0;
      for (let t = 0; t < g.nt; t++) { const x = g.idx[t * 3], y = g.idx[t * 3 + 1], z = g.idx[t * 3 + 2];
        if (!set.has(x) || !set.has(y) || !set.has(z)) continue;
        const n = cr(sub(P(y), P(x)), sub(P(z), P(x))), m = [0, 1, 2].map(q => (P(x)[q] + P(y)[q] + P(z)[q]) / 3);
        if (dot(n, sub(m, cen)) > 0) aw++; else tw++; }
      out.push({ per, at: P(i0).map(v => +v.toFixed(3)), thick_mm: th.map(v => +(v * 1000).toFixed(2)), tris_away: aw, tris_toward: tw });
    }
    if (out.every(o => o.thick_mm[1] < 20 && o.thick_mm[1] - o.thick_mm[0] < 0.01)) { fences.push(...out); break; }
  }
  console.log(JSON.stringify({ card: path.basename(f), label: LBL, def: dig(sd), sh: dig(safe(sh)), mass: sh.mass, cgX: sh.cgX, Vs: sh.Vs, skin: [g.nv, g.nt], stolV: R, nf, fences }));
}
