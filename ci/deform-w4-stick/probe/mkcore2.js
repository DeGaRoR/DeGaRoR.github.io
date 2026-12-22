// writes a probe copy of a ref's built tools/flight_core.js with read-only hooks into globalThis.__CH (when set):
//  fn/on: each ground contact's Fn (after 'if (Fn < 0) Fn = 0;' in the per-node ground pass); sp: its slide speed at the friction;
//  st/cl/fm/lim/nsub/ncl/flip: the scrape hold (e633's SCRAPE_HOLD branch): in the hold this substep, clamped (|F| > 0.8 Fn),
//  (on 3275ea77's stick law the same fields: st = under SCRAPE_HOLD, cl = Fm > 0.8 Fn i.e. it slides, 0 = it sticks)
//  |F|, 0.8 Fn, substeps in the hold this frame, of them clamped, and clamp<->unclamped flips between consecutive hold substeps
const fs = require('fs'); let s = fs.readFileSync(process.argv[2], 'utf8'); const out = process.argv[3];
const rep = (a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error('anchor x' + n + ': ' + a.slice(0, 60)); s = s.replace(a, b); };
rep("      if (Fn < 0) Fn = 0;\n      if (flat) {\n      f[i3+1] += Fn;", "      if (Fn < 0) Fn = 0;\n      if (globalThis.__CH) { globalThis.__CH.fn[i] = Fn; globalThis.__CH.on[i] = 1; }\n      if (flat) {\n      f[i3+1] += Fn;");
let hold = false;
if (s.includes("const kf = sp > 1e-6 ? Math.min(0.8 * Fn / sp, m[i]/dt) : 0;")) { hold = true;
  rep("const kf = sp > 1e-6 ? Math.min(0.8 * Fn / sp, m[i]/dt) : 0;", "const kf = sp > 1e-6 ? Math.min(0.8 * Fn / sp, m[i]/dt) : 0; if (globalThis.__CH) { globalThis.__CH.sp[i] = sp; if (!(sp < SCRAPE_HOLD)) globalThis.__CH.lc[i] = 255; }");
  rep("const Fm = Math.sqrt(Fx * Fx + Fy * Fy + Fz * Fz), lim = 0.8 * Fn;", "const Fm = Math.sqrt(Fx * Fx + Fy * Fy + Fz * Fz), lim = 0.8 * Fn; { const C = globalThis.__CH; if (C) { const c = Fm > lim ? 1 : 0; C.st[i] = 1; C.fm[i] = Fm; C.lim[i] = lim; if (C.lc[i] !== 255 && C.lc[i] !== c) C.flip[i]++; C.lc[i] = c; C.cl[i] = c; C.nsub[i]++; C.ncl[i] += c; } }");
} else if (s.includes("const Fm = Math.sqrt(Fx * Fx + Fy * Fy + Fz * Fz);")) { hold = 'stick';   // 3275ea77: the stick law (cl = 1: Fm > lim, it slides; 0: it sticks)
  rep("const sp = flat ? hyp2(vx, vz) : Math.sqrt(vx * vx + vy * vy + vz * vz);", "const sp = flat ? hyp2(vx, vz) : Math.sqrt(vx * vx + vy * vy + vz * vz); if (globalThis.__CH) { globalThis.__CH.sp[i] = sp; if (!(sp < SCRAPE_HOLD)) globalThis.__CH.lc[i] = 255; }");
  rep("const Fm = Math.sqrt(Fx * Fx + Fy * Fy + Fz * Fz);", "const Fm = Math.sqrt(Fx * Fx + Fy * Fy + Fz * Fz); { const C = globalThis.__CH; if (C) { const c = Fm > lim ? 1 : 0; C.st[i] = 1; C.fm[i] = Fm; C.lim[i] = lim; if (C.lc[i] !== 255 && C.lc[i] !== c) C.flip[i]++; C.lc[i] = c; C.cl[i] = c; C.nsub[i]++; C.ncl[i] += c; } }");
} else rep("const kf = Math.min(0.8 * Fn / sp, m[i]/dt);", "const kf = Math.min(0.8 * Fn / sp, m[i]/dt); if (globalThis.__CH) globalThis.__CH.sp[i] = sp;");
fs.writeFileSync(out, s); console.log('core probe written, hold hooks: ' + hold);
