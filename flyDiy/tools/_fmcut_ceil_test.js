// t_ceil.js: FM-CUT's ceilY never lies. A synthetic island (hills to ~1400 m, forest, a lake), the real bake; for random
// eyes, strengths and cloud bases, random points within the reach of the eye and ABOVE ceilY are put through the GLSL's own
// reject (fmDens's first lines, with the GPU's lookup: texel coord = uv (N-1), bilinear, on HALF-FLOAT texels) - every one
// must be rejected. Prints the violations (must be 0) and how high the ceiling sits over the eye on average.
const fs = require('fs'), vm = require('vm');
const ctx = { location: { search: '?fmist=a' }, URLSearchParams, Math, Float32Array, Uint8Array, Array, Object, JSON, console, performance: { now: () => Date.now() } };
ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'src', 'viewer', 'forest_mist.js'), 'utf8') + '\n;this.FMIST = FMIST;', ctx);
const F = ctx.FMIST; if (!F.A || !F.ceilY) throw new Error('no FM A / ceilY');
const S = F.S;
F.GLSL(4096, 1024, 0);   // records the compiled constants
const hill = (x, z) => 1400 * Math.exp(-((x - 3000) ** 2 + (z + 2000) ** 2) / 2.2e7) + 600 * Math.exp(-((x + 6000) ** 2 + (z - 4000) ** 2) / 8e6) + 40 * Math.sin(x / 700) * Math.cos(z / 900) + 60;
const world = { bounds: { x0: -12000, x1: 12000, z0: -12000, z1: 12000 }, terrainH: hill, waterH: (x, z) => ((x + 2000) ** 2 + (z - 6000) ** 2 < 1.5e6 ? 70 : -1e9), SURFACE: { FOREST_FLOOR: 7 }, surface: (x, z) => (Math.sin(x / 1300) + Math.cos(z / 1700) > 0.3 ? 7 : 1) };
const fakeAT = { AP: { TILE_Y: 0 }, blit: () => {} };
ctx.ATMO = fakeAT;
const g = F.bakeSteps(null, world, null, () => false); let r; do { r = g.next(); } while (!r.done);
const m = F.bakeMap(world, S.N);   // the same map, for the lookup
const N = m.N, size = m.size;
const half = v => { const f = new Float32Array([v]); const b = new Uint32Array(f.buffer)[0]; const e = ((b >> 23) & 255) - 127; if (e < -14) return Math.round(v * 2 ** 24) / 2 ** 24; const ulp = 2 ** (e - 10); return Math.round(v / ulp) * ulp; };
const tex = new Float32Array(m.px.length); for (let i = 0; i < tex.length; i++) tex[i] = half(m.px[i]);
const look = (x, z) => { const u = Math.min(1, Math.max(0, (x - m.x0) / size)), v = Math.min(1, Math.max(0, (z - m.z0) / size));
  const fx = u * (N - 1), fz = v * (N - 1), i = Math.min(N - 2, Math.floor(fx)), j = Math.min(N - 2, Math.floor(fz)), a = fx - i, b = fz - j, o = [];
  for (let c = 0; c < 4; c++) { const t = (j * N + i) * 4 + c, t1 = (j * N + i + 1) * 4 + c, t2 = ((j + 1) * N + i) * 4 + c, t3 = ((j + 1) * N + i + 1) * 4 + c;
    o.push((tex[t] * (1 - a) + tex[t1] * a) * (1 - b) + (tex[t2] * (1 - a) + tex[t3] * a) * b); } return o; };
const K = { lidM: +S.lidM.toFixed(1), lidK: +S.lidK.toFixed(1), wl: +(S.wispLo - 15).toFixed(1), wh: +(S.wispHi + 30).toFixed(1), ol: +(S.oroLo - 30).toFixed(1), oh: +(S.oroHi + 30).toFixed(1) };
const reject = (k, base, x, y, z) => { const M = look(x, z), hc = y - M[0], lid = M[3] + K.lidM + K.lidK * M[1], yb = y - base;
  const inPool = k[0] * M[1] > 0.002 && y < lid + 30 && hc > -30, inWisp = k[1] * M[2] > 0.002 && hc > K.wl && hc < K.wh, inOro = k[2] > 0.002 && yb > K.ol && yb < K.oh && hc > -20 && hc < 190;
  return !(inPool || inWisp || inOro); };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
let bad = 0, tests = 0, over = 0, nE = 0, nCut = 0, hitBand = 0; const R = S.marchKm * 1000;
for (let e = 0; e < 3000; e++) {
  const ex = -13000 + 26000 * rnd(), ez = -13000 + 26000 * rnd(), ey = hill(ex, ez) + 2 + 2500 * rnd() ** 2;
  const k = [rnd() < 0.6 ? rnd() : 0, rnd() < 0.6 ? rnd() : 0, rnd() < 0.5 ? rnd() : 0], base = 200 + 1500 * rnd();
  const h = F.ceilY(ex, ez, R + 50, k[0], k[1], k[2], base);
  if (h === Infinity) throw new Error('ceilY unknown');
  if (h !== -Infinity) { over += h - ey; nE++; } if (h < ey) nCut++;
  for (let s = 0; s < 400; s++) { const a = rnd() * 6.2832, d = R * Math.sqrt(rnd()), x = ex + Math.cos(a) * d, z = ez + Math.sin(a) * d;
    const y = (h === -Infinity ? -500 : h) + 0.001 + 800 * rnd() ** 3; tests++; if (!reject(k, base, x, y, z)) { bad++; if (bad < 5) console.log('VIOLATION', { ex, ez, ey, h, x, y, z, k, base }); } }
  // and a band is really there under it (the bound is not vacuous): a point just below
  for (let s = 0; s < 50; s++) { const a = rnd() * 6.2832, d = R * Math.sqrt(rnd()); if (!reject(k, base, ex + Math.cos(a) * d, h - 1 - 300 * rnd(), ez + Math.sin(a) * d)) { hitBand++; break; } }
}
console.log('tests ' + tests + ', violations ' + bad + ' | eyes with a band under the ceiling found ' + hitBand + '/3000 | ceiling over the eye, mean ' + (over / nE).toFixed(0) + ' m | eyes already above it ' + nCut + '/3000');
console.log(bad === 0 ? 'CEIL SAME' : 'CEIL BROKEN'); process.exit(bad ? 1 : 0);
