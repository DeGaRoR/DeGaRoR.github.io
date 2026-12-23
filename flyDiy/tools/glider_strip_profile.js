// GLIDERS (WS-524) strip profile: the ground a wheel rolls over along an aerodrome's centre line, from the game's own
// jolene world (island_node's terrainH, the same ground glider_probe flies on). For * Deform's certificate case (the
// roll-out on rough ground at the landing speed): the bumps' amplitude and wavelength as the wheel sees them.
// node tools/glider_strip_profile.js [id,id,..] [--step=0.25] [--hdg=<deg>] [--off=<m across>]
//   default ids HOME,xw_rough; the heading from the aerodrome's own hdg / dir field, else --hdg, else the name's runway digits
//   prints the aerodrome's fields, then per strip: the raw rise end to end, the detrended rms, the peak-to-peak in 10 m and
//   50 m windows (median and max), the bump wavelength (autocorrelation's first peak past 0.5 m) and a csv of the samples
//   (--csv=<file>)
'use strict';
const path = require('path'), fs = require('fs');
const T = __dirname;
const IN = require(path.join(T, 'island_node.js'));
const arg = k => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.split('=')[1] : null; };
const ids = (process.argv.slice(2).find(a => !a.startsWith('--')) || 'HOME,xw_rough').split(',');
const STEP = +(arg('step') || 0.25), OFF = +(arg('off') || 0);
const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
const med = a => { const b = a.slice().sort((p, q) => p - q); return b.length ? b[b.length >> 1] : NaN; };
const csv = [];
for (const id of ids) {
  const A = W.aerodromes.find(a => a.id === id || (a.name && a.name.includes(id)));
  if (!A) { console.log('NO ' + id + ' (ids: ' + W.aerodromes.map(a => a.id).join(' ') + ')'); continue; }
  const sc = {}; for (const [k, v] of Object.entries(A)) if (v == null || typeof v !== 'object' || (Array.isArray(v) && v.length <= 4)) sc[k] = v;
  console.log('AERODROME ' + id + ' ' + JSON.stringify(sc).slice(0, 600));
  // the heading: the aerodrome's own field, else --hdg, else the runway digits of its name (02/20 -> 20 deg)
  // (the world's hdg is in RADIANS from +x toward +z - the runway's axis is (cos, sin): w2's tdz lies on it from its centre;
  //  gliders-strip1 read it as compass degrees and sampled a north-south line across the field: void)
  let hdg = null, dx, dz, src;
  if (A.hdg != null && isFinite(+A.hdg)) { dx = Math.cos(+A.hdg); dz = Math.sin(+A.hdg); src = 'field hdg (rad)'; }
  if (src) {}
  else if (Array.isArray(A.dir) && A.dir.length >= 2) { const L = Math.hypot(A.dir[0], A.dir[A.dir.length - 1]) || 1; dx = A.dir[0] / L; dz = A.dir[A.dir.length - 1] / L; src = 'dir'; }
  else {
    if (hdg == null && arg('hdg')) hdg = +arg('hdg'), src = '--hdg';
    else if (hdg == null) { const m = /(\d\d)[LRC]?\/(\d\d)/.exec(A.name || '') || /(\d\d)[LRC]?\/(\d\d)/.exec(id); if (m) { hdg = +m[1] * 10; src = 'name ' + m[0]; } }
    if (hdg == null) { console.log('  no heading for ' + id + ': give --hdg='); continue; }
    // the world's frame: x east, z south (north is -z): a heading's unit vector (sin h, -cos h)
    const h = hdg * Math.PI / 180; dx = Math.sin(h); dz = -Math.cos(h);
  }
  const len = +(A.len || A.length || 1000), x0 = +A.x, z0 = +A.z, n = Math.floor(len / STEP);
  console.log('  centre ' + x0 + ',' + z0 + ' len ' + len + ' m, axis (' + dx.toFixed(3) + ', ' + dz.toFixed(3) + ') from ' + src + (OFF ? ', ' + OFF + ' m across' : ''));
  const ys = [], ss = [];
  for (let i = 0; i <= n; i++) { const s = -len / 2 + i * STEP, x = x0 + dx * s - dz * OFF, z = z0 + dz * s + dx * OFF; ys.push(W.terrainH(x, z)); ss.push(s); }
  // detrend: a running mean over 20 m (the slope and the long swell out; what is left is what a wheel bumps over)
  const wN = Math.max(1, Math.round(10 / STEP)), d = ys.map((y, i) => { let a = 0, c = 0; for (let j = Math.max(0, i - wN); j <= Math.min(ys.length - 1, i + wN); j++) { a += ys[j]; c++; } return y - a / c; });
  const rms = Math.sqrt(d.reduce((a, v) => a + v * v, 0) / d.length);
  const pp = win => { const k = Math.max(2, Math.round(win / STEP)), out = []; for (let i = 0; i + k < d.length; i += Math.max(1, k >> 1)) { let lo = 1e9, hi = -1e9; for (let j = i; j < i + k; j++) { lo = Math.min(lo, d[j]); hi = Math.max(hi, d[j]); } out.push(hi - lo); } return out; };
  const p10 = pp(10), p50 = pp(50);
  // the wavelength: the detrended autocorrelation's first local peak past 0.5 m
  const ac = lag => { let a = 0; for (let i = 0; i + lag < d.length; i++) a += d[i] * d[i + lag]; return a / (d.length - lag); }, a0 = ac(0) || 1e-12;
  let lam = null, best = 0; const lags = []; for (let L = Math.round(0.5 / STEP); L <= Math.round(30 / STEP); L++) lags.push([L * STEP, ac(L) / a0]);
  for (let i = 1; i + 1 < lags.length; i++) if (lags[i][1] > lags[i - 1][1] && lags[i][1] >= lags[i + 1][1] && lags[i][1] > 0.1) { lam = lags[i][0]; best = lags[i][1]; break; }
  // the steepest slope a wheel meets (the detrended ground's d/ds over one step), and the biggest single rise over 1 m
  let sl = 0; for (let i = 1; i < d.length; i++) sl = Math.max(sl, Math.abs(d[i] - d[i - 1]) / STEP);
  const k1 = Math.round(1 / STEP); let r1 = 0; for (let i = 0; i + k1 < ys.length; i++) r1 = Math.max(r1, Math.abs(ys[i + k1] - ys[i]));
  console.log('  ground ' + ys[0].toFixed(2) + ' -> ' + ys[ys.length - 1].toFixed(2) + ' m (min ' + Math.min(...ys).toFixed(2) + ' max ' + Math.max(...ys).toFixed(2) + ')');
  console.log('  BUMPS ' + id + ': rms ' + (rms * 100).toFixed(1) + ' cm; peak-to-peak in 10 m median ' + (med(p10) * 100).toFixed(1) + ' max ' + (Math.max(...p10) * 100).toFixed(1) + ' cm; in 50 m median ' + (med(p50) * 100).toFixed(1) + ' max ' + (Math.max(...p50) * 100).toFixed(1) + ' cm; wavelength ' + (lam == null ? 'none past 0.5 m (r>0.1)' : lam.toFixed(2) + ' m (r ' + best.toFixed(2) + ')') + '; steepest slope ' + sl.toFixed(3) + '; biggest rise in 1 m ' + (r1 * 100).toFixed(1) + ' cm');
  console.log('  AUTOCORR ' + lags.filter((_, i) => i % Math.max(1, Math.round(1 / STEP)) === 0).map(([L, r]) => L.toFixed(1) + ':' + r.toFixed(2)).join(' '));
  for (let i = 0; i < ys.length; i++) csv.push(id + ',' + ss[i].toFixed(2) + ',' + ys[i].toFixed(4) + ',' + d[i].toFixed(4));
}
if (arg('csv')) { fs.writeFileSync(arg('csv'), 'id,s,y,detrended\n' + csv.join('\n') + '\n'); console.log('CSV ' + arg('csv') + ' ' + csv.length + ' rows'); }
