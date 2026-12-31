// ============================================================
// ---------------------------------------------------------------------------
// THE VORTEX KERNEL (G185.5) — the mutual interference between the planes of
// a biplane, and the wing's downwash on the tail, as the induced velocity of
// discrete HORSESHOE VORTICES. Each wing strip is one horseshoe: its bound
// vortex along the quarter-chord line of the strip's own sub-span, two
// semi-infinite trailing legs downstream. Biot-Savart, closed form, with a
// Rankine core so a control point that lands in a wake is finite.
//
// WHAT IS AND IS NOT IN IT (Munk's decomposition, Di = Di1 + Di2 + 2 Di12): a
// strip's OWN plane's induced velocity is already inside its polar (the
// lifting-line eAR and the ground-effect factor) and is never evaluated
// here — the pair list in makeSim excludes same-plane pairs. What the kernel
// adds is the OTHER plane's field at this plane, and both planes' field at
// the tail: the terms a single polar cannot hold.
//   segment(A, B, P)  the finite bound vortex A -> B, unit circulation
//   semi(A, d, P)     the semi-infinite leg from A to infinity along unit d
//   horseshoe(A, B, d, rc, P)  bound A->B, leg out of B, leg into A
// The circulation's SIGN rides on the strip (Gam[]): + means A -> B, and the
// solver picks the sign each pass so that ev x Gam is the strip's lift
// direction (Kutta-Joukowski, F' = rho V x Gamma).
const VK_INV4PI = 1 / (4 * Math.PI);
function vkSegment(A, B, rc, P, out) {
  const r1x = P[0]-A[0], r1y = P[1]-A[1], r1z = P[2]-A[2];
  const r2x = P[0]-B[0], r2y = P[1]-B[1], r2z = P[2]-B[2];
  const r0x = B[0]-A[0], r0y = B[1]-A[1], r0z = B[2]-A[2];
  const xx = r1y*r2z - r1z*r2y, xy = r1z*r2x - r1x*r2z, xz = r1x*r2y - r1y*r2x;
  let x2 = xx*xx + xy*xy + xz*xz;
  const L0 = Math.sqrt(r0x*r0x + r0y*r0y + r0z*r0z);
  const c2 = (rc * L0) * (rc * L0);
  if (x2 < c2) x2 = c2;
  if (!(x2 > 0)) return out;
  const m1 = Math.sqrt(r1x*r1x + r1y*r1y + r1z*r1z) || 1e-12;
  const m2 = Math.sqrt(r2x*r2x + r2y*r2y + r2z*r2z) || 1e-12;
  const k = VK_INV4PI / x2 * (r0x*(r1x/m1 - r2x/m2) + r0y*(r1y/m1 - r2y/m2) + r0z*(r1z/m1 - r2z/m2));
  out[0] += k * xx; out[1] += k * xy; out[2] += k * xz;
  return out;
}
// the leg from A to infinity along unit d, unit circulation flowing A -> inf
function vkSemi(A, d, rc, P, sign, out) {
  const r1x = P[0]-A[0], r1y = P[1]-A[1], r1z = P[2]-A[2];
  const xx = d[1]*r1z - d[2]*r1y, xy = d[2]*r1x - d[0]*r1z, xz = d[0]*r1y - d[1]*r1x;
  let x2 = xx*xx + xy*xy + xz*xz;
  if (x2 < rc * rc) x2 = rc * rc;
  if (!(x2 > 0)) return out;
  const m1 = Math.sqrt(r1x*r1x + r1y*r1y + r1z*r1z) || 1e-12;
  const k = sign * VK_INV4PI / x2 * (1 + (d[0]*r1x + d[1]*r1y + d[2]*r1z) / m1);
  out[0] += k * xx; out[1] += k * xy; out[2] += k * xz;
  return out;
}
// one horseshoe of unit circulation A -> B, legs along d; the leg at A flows
// INTO A (minus), the leg at B flows OUT (plus)
function vkHorseshoe(A, B, d, rc, P, out) {
  vkSegment(A, B, rc, P, out);
  vkSemi(B, d, rc, P, 1, out);
  vkSemi(A, d, rc, P, -1, out);
  return out;
}
const vortexKernel = { segment: vkSegment, semi: vkSemi, horseshoe: vkHorseshoe };

// G1891 (DMG-CERTCOST): the snapshot's deep copy and its write-back (makeSim's snap / unsnap): typed arrays, arrays and
// plain objects copied, functions left (a closure is the sim's own), shared references kept shared; snapPut writes a
// copy back INTO the live objects (the closures hold them), a missing or differently-shaped one replaced by a copy
function snapCopy(x, seen) {
  if (x === null || typeof x !== 'object') return x;
  seen = seen || new Map();
  if (seen.has(x)) return seen.get(x);
  if (ArrayBuffer.isView(x)) { const y = x.slice(); seen.set(x, y); return y; }
  if (Array.isArray(x)) { const y = []; seen.set(x, y); for (let i = 0; i < x.length; i++) y.push(typeof x[i] === 'function' ? undefined : snapCopy(x[i], seen)); return y; }
  const y = {}; seen.set(x, y);
  for (const k of Object.keys(x)) if (typeof x[k] !== 'function') y[k] = snapCopy(x[k], seen);
  return y;
}
function snapPut(t, s, seen) {
  seen = seen || new Set();
  if (seen.has(t)) return; seen.add(t);
  if (ArrayBuffer.isView(t)) { t.set(s); return; }
  const kind = o => o === null || typeof o !== 'object' ? 0 : ArrayBuffer.isView(o) ? 1 : Array.isArray(o) ? 2 : 3;
  const put = (o, k, sv) => {
    const tv = o[k];
    if (typeof tv === 'function' || tv === sv) return;   // (equal: not written - see unsnap's members)
    if (kind(sv) && kind(sv) === kind(tv) && (kind(sv) !== 1 || tv.length === sv.length)) snapPut(tv, sv, seen);
    else o[k] = snapCopy(sv);
  };
  if (Array.isArray(t)) { t.length = s.length; for (let i = 0; i < s.length; i++) if (s[i] !== undefined) put(t, i, s[i]); return; }
  for (const k of Object.keys(t)) if (!(k in s) && typeof t[k] !== 'function') delete t[k];
  for (const k of Object.keys(s)) put(t, k, s[k]);
}
// GEAR-LEVER (the user's ruling, 8 Nov: "red with horn"): THE GEAR WARNING, one law for the horn (audio_params gearWarn)
// and the dash's red lamp (cockpit.js): a retractable gear (out.gear a number) NOT down and locked with the throttle
// back or the flap past the approach, in the air; on the ground (the squat switch) the SELECTOR UP. An amphibian
// (out.gearAmph) has no horn: its gear may rightly be up on the approach - it has the advisory (gearAdvisoryOf) instead.
// 1 / 0; 0 on every fixed build (no out.gear)
function gearWarnOf(o, ctl) {
  const g = o ? o.gear : undefined;
  if (typeof g !== 'number' || (o.gearAmph > 0)) return 0;
  const c = ctl || {};
  if (o.gearWow > 0) return c.gear === 0 ? 1 : 0;
  const thr = +c.thr || 0, fl = +c.flap || 0;
  return g <= 0.98 && (thr < 0.25 || fl > 0.35) ? 1 : 0;
}
// GEAR-LEVER (the user, 13 Nov: "the real amphibian advisory ... as Wipline's advisory does"): AN AMPHIBIAN'S GEAR
// ADVISORY. Wipaire's announces the gear's state as the aeroplane slows for a landing - "gear is UP for water landing",
// "gear is DOWN for runway landing" - whatever the surface: the pilot checks it against the one ahead. Here: armed
// in the air under ARM m/s (equivalent) and descending, once per approach (re-armed over REARM m/s or on the surface);
// returns 'up' / 'down' / 'transit' at the moment it speaks, else null. `st` is the caller's state ({ armed, said }).
// No out.gearAmph: null always.
const GEAR_ADV = { ARM: 1.30, REARM: 1.55 };      // x the build's Vs (out.vs1g / the caller's vs) [inferred: a pattern]
// (armed only in the air past REARM x Vs - a take-off run, on the water or the runway, never speaks; the surface -
// the squat switch, a wet hull - disarms it)
function gearAdvisoryOf(o, st, vs) {
  if (!o || !(o.gearAmph > 0) || typeof o.gear !== 'number' || !st) return null;
  const V = o.Veas != null ? o.Veas : (o.V || 0), Vs = vs > 0 ? vs : 20;
  if (o.gearWow > 0 || o.hydroWet > 0) { st.armed = false; st.said = false; return null; }
  if (V > GEAR_ADV.REARM * Vs) { st.armed = true; st.said = false; return null; }
  if (!st.armed || st.said || V > GEAR_ADV.ARM * Vs || !((o.vs || 0) < 0.3)) return null;
  st.said = true;
  return o.gear > 0.98 ? 'down' : o.gear < 0.02 ? 'up' : 'transit';
}
// WS-068 (the user 29 Nov, the Chinook "the wings and tail move left-right continuously"): THE ATTITUDE OFF RIGID
// STRUCTURE. bodyAxes' aft reference is refs.tailMid, the tail post; on a ROD boom it hangs at the end of a thin tube and
// wags (the stock Chinook: 1.2 deg sd against the cabin's own heading at 2.9 Hz, the sensed yaw rate 16 deg/s sd against
// the cabin's 4): the AP's rudder and ailerons chased it at 3 Hz and fed the wag (the stick held still, it died in 4 s).
// A frame with refs.attAft (61_gen_frame: a rod boom's last box ring) turns with the box instead: xAft is the noseFrame ->
// attAft direction carried to the rest direction of noseFrame -> tailMid by the rest coefficients on the box's own
// orthonormal basis (xc, yc, zc), so at rest every reading is tailMid's to the rounding, and in flight only the box's
// turn moves it. genAttFrame(def) -> null (no attAft: the old frame, every byte) or the coefficients; genAttXAft(K, p, o)
// writes xAft from the flat positions p (the solver's, and the page's view, sim_view.js).
function genAttFrame(def) {
  const R = def && def.refs;
  if (!R || !R.attAft || !R.attAft.length || !R.tailMid || !R.tailMid.length || !R.noseFrame || !R.upLo || !R.upHi) return null;
  const N = def.nodes, p = new Float64Array(N.length * 3);
  for (let i = 0; i < N.length; i++) { p[i*3] = N[i].p[0]; p[i*3+1] = N[i].p[1]; p[i*3+2] = N[i].p[2]; }
  const K = { aft: R.attAft, nose: R.noseFrame, lo: R.upLo, hi: R.upHi, a: 1, b: 0, c: 0 };
  const B = genAttBasis(K, p), av = ids => { let x = 0, y = 0, z = 0; for (const i of ids) { x += p[i*3]; y += p[i*3+1]; z += p[i*3+2]; } return [x / ids.length, y / ids.length, z / ids.length]; };
  const n0 = av(R.noseFrame), t0 = av(R.tailMid);
  let x = t0[0] - n0[0], y = t0[1] - n0[1], z = t0[2] - n0[2]; const L = Math.hypot(x, y, z) || 1e-9; x /= L; y /= L; z /= L;
  K.a = x * B[0] + y * B[1] + z * B[2]; K.b = x * B[3] + y * B[4] + z * B[5]; K.c = x * B[6] + y * B[7] + z * B[8];
  return K;
}
// the box's orthonormal basis off the positions: xc noseFrame -> attAft, yc the up pair made square to it, zc = yc x xc
function genAttBasis(K, p, o) {
  o = o || new Array(9);
  let nx = 0, ny = 0, nz = 0, ax = 0, ay = 0, az = 0, lx = 0, ly = 0, lz = 0, hx = 0, hy = 0, hz = 0;
  for (const i of K.nose) { nx += p[i*3]; ny += p[i*3+1]; nz += p[i*3+2]; } nx /= K.nose.length; ny /= K.nose.length; nz /= K.nose.length;
  for (const i of K.aft) { ax += p[i*3]; ay += p[i*3+1]; az += p[i*3+2]; } ax /= K.aft.length; ay /= K.aft.length; az /= K.aft.length;
  for (const i of K.lo) { lx += p[i*3]; ly += p[i*3+1]; lz += p[i*3+2]; } lx /= K.lo.length; ly /= K.lo.length; lz /= K.lo.length;
  for (const i of K.hi) { hx += p[i*3]; hy += p[i*3+1]; hz += p[i*3+2]; } hx /= K.hi.length; hy /= K.hi.length; hz /= K.hi.length;
  let xx = ax - nx, xy = ay - ny, xz = az - nz, L = Math.hypot(xx, xy, xz) || 1e-9; xx /= L; xy /= L; xz /= L;
  let yx = hx - lx, yy = hy - ly, yz = hz - lz; const d = yx * xx + yy * xy + yz * xz;
  yx -= d * xx; yy -= d * xy; yz -= d * xz; L = Math.hypot(yx, yy, yz) || 1e-9; yx /= L; yy /= L; yz /= L;
  o[0] = xx; o[1] = xy; o[2] = xz; o[3] = yx; o[4] = yy; o[5] = yz;
  o[6] = yy * xz - yz * xy; o[7] = yz * xx - yx * xz; o[8] = yx * xy - yy * xx;
  return o;
}
function genAttXAft(K, p, o, B) {
  B = genAttBasis(K, p, B);
  let x = K.a * B[0] + K.b * B[3] + K.c * B[6], y = K.a * B[1] + K.b * B[4] + K.c * B[7], z = K.a * B[2] + K.b * B[5] + K.c * B[8];
  const L = Math.hypot(x, y, z) || 1e-9; o[0] = x / L; o[1] = y / L; o[2] = z / L;
  return o;
}
// BEAM-SIMD (WS-391, 19 Dec 2026): THE MEMBERS' LOOP TWO AT A TIME. beamPassFlat (30_solver) is three-fifths divisions and a square root,
// and a processor does two of them in one instruction (WebAssembly's 128-bit numbers - the phone's, the PC's). The same IEEE operations
// in the same order on each member, and the forces put on the nodes one member after the other: every bit is the plain loop's (GATE
// BEAMSIMD). The module is written here, byte by byte (under 1 KB, no tool): one per realm, its memory shared by the sims (a step is
// never interrupted by another). null where the browser has none: the plain loop. run() answers 0 when a length was zero or not a finite
// number - nothing has been written to the sim then, and the plain loop does that substep by its own rules
const BEAM_SIMD_N = 680, BEAM_SIMD_B = 4094;
let beamSimd_;
function beamSimd() {
  if (beamSimd_ !== undefined) return beamSimd_;
  beamSimd_ = null;
  if (typeof WebAssembly !== 'object') return null;
  const P = 0, V = 16384, F = 32768, A = 49152, B = 65536, L0 = 81920, K = 114688, C = 147456, T = 180224, S = 212992;
  const u = n => { const o = []; do { let b = n & 127; n >>>= 7; if (n) b |= 128; o.push(b); } while (n); return o; };
  const sl = n => { const o = []; for (;;) { const b = n & 127; n >>= 7; if ((n === 0 && !(b & 64)) || (n === -1 && (b & 64))) { o.push(b); return o; } o.push(b | 128); } };
  const q = (op, ...r) => [0xFD, ...u(op), ...r], g = i => [0x20, i], t = i => [0x21, i], ic = n => [0x41, ...sl(n)];
  // locals: 0 nb (a parameter); 1 i, 2 a0, 3 b0, 4 a1, 5 b1 (i32); then the pairs of numbers
  const dx = 6, dy = 7, dz = 8, ax = 9, ay = 10, az = 11, M = 12, q0 = 13, q1 = 14, s1 = 15, Ln = 16, vr = 17, l0 = 18, Fb = 19, ok = 20;
  const ADD = q(0xf0), SUB = q(0xf1), MUL = q(0xf2), DIV = q(0xf3), AND = q(0x4e);
  const two = (base, a, b) => [...g(a), ...q(0x5d, 3, ...u(base)), ...t(21), ...g(b), ...g(21), ...q(0x57, 3, ...u(base), 1)];   // [a], then [b] beside it
  const ld = base => [...g(1), ...ic(3), 0x74, ...q(0, 3, ...u(base))];
  const i4 = (base, to) => [...g(1), ...ic(2), 0x74, 0x28, 2, ...u(base), ...t(to)];
  const diff = (base, k) => [...two(base + k * 8, 3, 5), ...two(base + k * 8, 2, 4), ...SUB];
  const put = (n, k, f, lane, op) => [...g(n), ...g(n), 0x2b, 3, ...u(F + k * 8), ...g(f), ...q(0x21, lane), op, 0x39, 3, ...u(F + k * 8)];
  const cst = x => { const b = new Uint8Array(new Float64Array([x, x]).buffer); return q(12, ...b); };
  const body = [
    ...cst(1), ...cst(1), ...q(0x47), ...t(ok),
    0x03, 0x40,
      ...i4(A, 2), ...i4(B, 3), ...i4(A + 4, 4), ...i4(B + 4, 5),
      ...diff(P, 0), ...t(dx), ...diff(P, 1), ...t(dy), ...diff(P, 2), ...t(dz),
      ...g(dx), ...q(0xec), ...t(ax), ...g(dy), ...q(0xec), ...t(ay), ...g(dz), ...q(0xec), ...t(az),
      ...g(ax), ...g(ay), ...q(0xf5), ...g(az), ...q(0xf5), ...t(M),
      ...g(ok), ...g(M), ...cst(0), ...q(0x4a), ...AND, ...g(M), ...cst(Infinity), ...q(0x49), ...AND, ...t(ok),
      ...g(ax), ...g(M), ...DIV, 0x22, ax, ...g(ax), ...MUL, ...t(q0),
      ...g(ay), ...g(M), ...DIV, 0x22, ay, ...g(ay), ...MUL, ...t(q1),
      ...g(q0), ...g(q1), ...ADD, ...t(s1),
      ...g(az), ...g(M), ...DIV, ...t(az),
      ...g(s1), ...g(az), ...g(az), ...MUL, ...g(s1), ...g(q0), ...SUB, ...g(q1), ...SUB, ...SUB, ...ADD, ...q(0xef), ...g(M), ...MUL, ...t(Ln),
      ...g(dx), ...g(Ln), ...DIV, ...t(dx), ...g(dy), ...g(Ln), ...DIV, ...t(dy), ...g(dz), ...g(Ln), ...DIV, ...t(dz),
      ...diff(V, 0), ...g(dx), ...MUL, ...diff(V, 1), ...g(dy), ...MUL, ...ADD, ...diff(V, 2), ...g(dz), ...MUL, ...ADD, ...t(vr),
      ...g(1), ...ic(3), 0x74, ...g(Ln), ...q(11, 3, ...u(S)),
      ...ld(L0), ...t(l0),
      ...ld(K), ...g(Ln), ...g(l0), ...SUB, ...MUL, ...ld(C), ...g(vr), ...MUL, ...ADD,
      ...ld(T), ...g(Ln), ...g(l0), ...q(0x4b), ...AND, ...q(0x4f), ...t(Fb),
      ...g(Fb), ...g(dx), ...MUL, ...t(dx), ...g(Fb), ...g(dy), ...MUL, ...t(dy), ...g(Fb), ...g(dz), ...MUL, ...t(dz),
      ...[0, 1].flatMap(l => [[l ? 4 : 2, 0xa0], [l ? 5 : 3, 0xa1]].flatMap(([n, op]) => [dx, dy, dz].flatMap((f, k) => put(n, k, f, l, op)))),
      ...g(1), ...ic(2), 0x6a, 0x22, 1, ...g(0), 0x48, 0x0d, 0,
    0x0b,
    ...g(ok), ...q(0xc3), 0x0b];
  const fn = [2, 5, 0x7f, 16, 0x7b, ...body], sec = (id, c) => [id, ...u(c.length), ...c];
  const bytes = new Uint8Array([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0, ...sec(1, [1, 0x60, 1, 0x7f, 1, 0x7f]), ...sec(3, [1, 0]), ...sec(5, [1, 1, 4, 4]),
    ...sec(7, [2, 1, 0x72, 0, 0, 1, 0x6d, 2, 0]), ...sec(10, [1, ...u(fn.length), ...fn])]);
  try {
    const x = new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports, b = x.m.buffer;
    beamSimd_ = { run: x.r, P: new Float64Array(b, P, 2048), V: new Float64Array(b, V, 2048), F: new Float64Array(b, F, 2048), A: new Int32Array(b, A, 4096), B: new Int32Array(b, B, 4096),
                  L0: new Float64Array(b, L0, 4096), K: new Float64Array(b, K, 4096), C: new Float64Array(b, C, 4096), T: new BigInt64Array(b, T, 4096), S: new Float64Array(b, S, 4096) };
  } catch (e) { if (typeof process !== 'undefined' && process.env && process.env.BEAMSIMD_DEBUG) console.log('BEAM-SIMD:', e.message); }
  return beamSimd_;
}
function makeSim(def, world) {
  // WS-068: a rod boom's frame turns with its box (genAttFrame); null - every other build - is the old frame, every byte
  const ATT = genAttFrame(def), ATTB = new Array(9);
  const P_ = def.params;
  // STEER-2: under ?steer=new (FLYDIY_STEER at the sim's making: the page's URL, the worker's init, a gate's env) the third
  // wheel turns by steerMax(def, ground speed) x the pedal (39_ground_path), the angle read once a frame (step); live, every
  // line reads P_.twSteer exactly as before (the ternaries below take that branch, bit for bit)
  const STEER_NEW = typeof steerNewOn === 'function' && steerNewOn();
  // WS-899 SWIRL-NEW: under ?swirl=new (FLYDIY_SWIRL 'new' at the sim's making: the page's URL, the worker's init, a gate's env)
  // the slipstream stays inside its wake - its swirl stops at the wake radius, and a fin strip flies the share of its height
  // inside the wake in the wash and the rest in the free stream (two forces summed). Live, no line below changes (bit for bit)
  const SWIRL_NEW = typeof FLYDIY_SWIRL === 'string' ? FLYDIY_SWIRL === 'new'
    : typeof process !== 'undefined' && !!process.env && process.env.FLYDIY_SWIRL === 'new';
  let twEff = P_.twSteer;
  const PP = POWERPLANTS[P_.powerplant];
  // The PROP may be the aeroplane's own rather than the powerplant's: a GARAGE
  // build chooses its disc, and every prop number below is then synthesised from
  // it (60_gen_spec.js). A fiche sets no `prop`, so it reads the registry exactly
  // as before and no fleet number moves.
  const PR = P_.prop || PP.prop;
  const PROPA = Math.PI * (PR.D / 2) ** 2;
  // NO PROPELLER, NO STRIKE (15 Dec): a sailplane keeps engines[0] flagged `none` and its powerplant resolved to a propeller
  // of nothing (60_gen_spec GEN_NO_POWERPLANT), but the entry's old diameter stays in PR.D - the LS4's phantom 1.91 m disc
  // 'struck the ground' on its first step: damaged for the whole flight, its engine 'seized', no arrival ever counted
  const NO_PROP = !!(def.spec && def.spec.prop && def.spec.prop.none === true);
  // THE AIR THIS SIM IS IN. A sim built with no world flies the STANDARD day:
  // genShakedown makes one that way on purpose, and a wind-tunnel probe must
  // never be in weather — which now includes the weather's air, not just its
  // wind. Read per pass rather than captured, because the viewer sets a new day
  // live exactly the way it already sets a new wind.
  // setAtmos(air, h) — the air AND the altitude a wind-tunnel probe is run at.
  // A TUNNEL IS AT A DECLARED AIR STATE, never at the incidental height the
  // aeroplane's nodes happen to be sitting at: every design-time number in
  // 64_gen_build is measured through probes, and if those read the model's own
  // ride height then a taller undercarriage would quietly change the stall
  // speed on the sheet. Default: ISA sea level, which is the datum.
  let atmOver = null, hProbe = 0;
  const setAtmos = (a, h) => { atmOver = a || null; hProbe = h || 0; };
  // WHERE THE GROUND IS, FOR GROUND EFFECT ONLY, when there is no world (G159).
  // A world-free sim has no place and therefore no terrain, which is the
  // shakedown's own ruling and the right one for the STANCE and for the AIR:
  // a number on the sheet must not depend on which patch of grass the
  // aeroplane is parked on. Ground EFFECT is not that kind of question. During
  // a take-off roll the wheels are on the ground, so h/b is set by the
  // aeroplane's own geometry and by nothing else, and leaving it out makes the
  // roll longer than the aeroplane's own wing says it is. So it is declared
  // rather than inferred: null (the default) is exactly the old behaviour, and
  // genTORunAt sets it to 0 for the length of the roll and clears it after.
  let gRef = null;
  const setGroundRef = h => { gRef = (h == null ? null : h); };
  const airOf = () => atmOver || (world && world.atmos) || ATMOS_ISA;
  // THE ENGINE'S OWN RELATION TO IT, declared on the registry row: 'na'
  // breathes the air and lapses with it, an electric motor's power comes out of
  // the pack and does not. Absent = 'na', because everything that flew before
  // this line existed was a piston.
  // G134: a GARAGE build may fly its OWN engine facts (def.params.engine, the
  // editor's dials resolved) — the registry row is then only the preset the
  // dials started from, exactly as params.prop already outranks PP.prop above.
  const EN = P_.engine || PP.engine;
  const ASP = (EN && EN.aspiration) || 'na';
  // a turbine's flat-rating margin (2026-09-05, TURBOPROP §2) — 1 for every
  // other family, which 05_atmos ignores; the three readers below pass it
  const FLAT = (EN && EN.flatK) || 1;
  // a blown piston's critical altitude (the blower model, 2026-09-05), as
  // the ISA density ratio 05_atmos reads — 1 for every other family, and 1
  // for a ground-boosted blower, which is the NA law
  const CRIT = (EN && (ASP === 'turbo' || ASP === 'super') && EN.critAlt > 0)
    ? ATMOS_ISA.sigma(EN.critAlt) : 1;
  const n = def.nodes.length;
  const p = new Float64Array(n * 3), v = new Float64Array(n * 3),
        f = new Float64Array(n * 3), m = new Float64Array(n),
        r = new Float64Array(n), rC = new Float64Array(n);   // rC: the contact radius (G661, reset below)
  // THE FLIGHT BOX (G610, 62_gen_aero genFlightBox): a softened wing spring (kTrue on the beam) reports
  // its strain against the TRUE k - the force it carries over the actual wing's stiffness, which is the
  // real wing's strain under the same load (sK = k / kTrue; 1, exactly, on every other beam)
  const beams = def.beams.map(b => ({ ...b, L0: 0, strain: 0, sK: b.kTrue != null ? b.k / b.kTrue : 1, kF: b.k, cF: b.c }));
  let subN = P_.substeps ?? 24;
  // WILGA-GEAR: THE OLEO STRUTS of a trailing-link leg (61_gen_frame parts.lever: per side the strut's eyes - U on the
  // leg, H on the arm - and its law, 62c GEAR_LEVER). Not members: the oleo pass below pushes the eyes apart by the gas
  // and the orifice. null on every other build - one compare a substep, nothing else (no beam changes shape)
  const OLEO = (def.parts && def.parts.lever && def.parts.lever.sides)
    ? def.parts.lever.sides.map(q => ({ a: q.u, b: q.h, O: q.O, s: 0, sd: 0, F: 0, sMax: 0, fMax: 0 })) : null;
  // PC6-OLEO: THE TELESCOPIC TAIL STRUT (61_gen_frame parts.twOleo): the wheel TW rides the line of the cylinder's two
  // anchors (TOA top, TOB foot) - along it the oleo's law (62c gearOleoF on the designed O; s = Lx less the wheel's
  // drop below the foot, + compressed), across it HELD ON THE LINE (WS-076, teleHold: the wheel only strokes along the
  // cylinder - "none of the assembly moves any right left or fore aft", the user 29 Nov; it was a lateral bearing spring
  // kLat / cLat), the reaction on the two anchors by the lever rule (momentum kept). A strut drawn with no stroke (the
  // Chinook STOL's: 61_gen_frame's twOleo.rigid, no O) is held on its line and its length by a steel member: the hold
  // alone. null on every other build
  const TELE = (def.parts && def.parts.twOleo && (def.parts.twOleo.O || def.parts.twOleo.rigid))
    ? Object.assign({ s: 0, sd: 0, F: 0, sMax: 0, fMax: 0, bottomed: 0, off: 0, offMax: 0 }, def.parts.twOleo) : null;
  // THE TUBE (G294): RIGID CLUSTERS, shape-matched every substep. A group of
  // nodes (a twin boom's) is pulled onto the best-fit rigid transform of
  // its rest shape — Müller's shape matching: the mass-weighted centre,
  // the rotation extracted from the covariance of the current offsets
  // against the rest offsets (the 2016 iterative extraction, warm-started
  // on the last step's rotation), the goal positions R q + c, and the
  // nodes moved onto them with their velocities corrected by the same
  // displacement. Mass-weighted, so linear momentum is conserved exactly
  // and angular momentum to the iteration's tolerance; and it is a
  // PROJECTION, not a spring — no frequency, no substep cost, whatever the
  // stiffness the members would have needed. The members inside the cluster
  // still run (the drawing, the mass and the strain readouts want them);
  // their forces are tiny once the shape is held.
  let clusterFresh = false;                    // G348: rest re-taken at the first step after a reset
  const clusters = (def.clusters || []).map(C => {
    const idx = Int32Array.from(C.nodes);
    // `omega` (rad/s) is the cluster's STIFFNESS: the projection is applied
    // as the fraction (omega dt)^2 of the way to the goal each substep,
    // which is a spring of that frequency toward the rigid fit — a
    // cantilever with a real tip deflection — capped at 1 (rigid; 0 or
    // absent = rigid too)
    // G350: `rings` (the stations along the tube, each a list of node ids in
    // the same order) and `gj` (N·m², the tube's torsional rigidity) give the
    // cluster a TWIST constraint per bay — see twistHold below
    const rings = (C.rings || []).map(r => Int32Array.from(r));
    return { cls: C.cls, tag: C.tag, idx, q: new Float64Array(idx.length * 3),
             R: [1, 0, 0, 0, 1, 0, 0, 0, 1], omega: C.omega > 0 ? C.omega : 0,
             rings, gj: C.gj > 0 ? C.gj : 0, twist: null };
  });
  // THE TWIST (G350). Shape matching holds a cluster's SHAPE with one
  // stiffness for every mode, and measured on the twin boom its hold on
  // torsion is an order below its hold on bending (the fin's side load
  // twisted the boom 4.3 deg where the tube's GJ says 0.3). So torsion is
  // its own constraint: for each bay between two rings, the angle of ring
  // k's phase vector (its first node off its centroid, square to the axis)
  // against ring k+1's, about the bay's axis, is held at its rest value —
  // the rings turn back toward each other by the fraction (omega_T dt)² of
  // the excess each substep, omega_T² = (GJ / L) / I_red with I_red the
  // reduced moment of the two rings about the axis: the tube's own
  // torsional spring, derived, not calibrated. Momentum: equal and opposite
  // rotations weighted by the rings' own inertias.
  function twistRest(C) {
    if (C.rings.length < 2 || !(C.gj > 0)) { C.twist = null; return; }
    const T = [];
    for (let k = 0; k + 1 < C.rings.length; k++) {
      const g = twistGeom(C.rings[k], C.rings[k + 1]);
      if (!g) { T.push(null); continue; }
      const kth = C.gj / Math.max(0.05, g.L);
      const Ired = (g.I0 * g.I1) / Math.max(1e-9, g.I0 + g.I1);
      T.push({ rest: g.theta, w: Math.sqrt(kth / Math.max(1e-6, Ired)), I0: g.I0, I1: g.I1 });
    }
    C.twist = T;
  }
  // the bay's geometry now: centroids, axis, both rings' phase, the twist,
  // the length and the two moments of inertia about the axis
  function twistGeom(r0, r1) {
    const cen = (r, o) => { let x = 0, y = 0, z = 0, M = 0;
      for (let k = 0; k < r.length; k++) { const i = r[k], i3 = i*3, mi = m[i]; x += p[i3] * mi; y += p[i3+1] * mi; z += p[i3+2] * mi; M += mi; }
      o[0] = x / M; o[1] = y / M; o[2] = z / M; return o; };
    const c0 = cen(r0, [0, 0, 0]), c1 = cen(r1, [0, 0, 0]);
    let ax = c1[0] - c0[0], ay = c1[1] - c0[1], az = c1[2] - c0[2];
    const L = hyp3(ax, ay, az);
    if (L < 1e-6) return null;
    ax /= L; ay /= L; az /= L;
    const perp = (i, c) => { let x = p[i*3] - c[0], y = p[i*3+1] - c[1], z = p[i*3+2] - c[2];
      const d = x * ax + y * ay + z * az; return [x - d * ax, y - d * ay, z - d * az]; };
    const inertia = (r, c) => { let I = 0; for (let k = 0; k < r.length; k++) { const i = r[k], i3 = i*3, x = p[i3] - c[0], y = p[i3+1] - c[1], z = p[i3+2] - c[2],
      d = x * ax + y * ay + z * az, q0 = x - d * ax, q1 = y - d * ay, q2 = z - d * az; I += m[i] * (q0*q0 + q1*q1 + q2*q2); } return I; };
    const u = perp(r0[0], c0), v = perp(r1[0], c1);
    const lu = hyp3(u[0], u[1], u[2]), lv = hyp3(v[0], v[1], v[2]);
    if (lu < 1e-6 || lv < 1e-6) return null;
    const cx = u[1]*v[2] - u[2]*v[1], cy = u[2]*v[0] - u[0]*v[2], cz = u[0]*v[1] - u[1]*v[0];
    const s = (cx * ax + cy * ay + cz * az) / (lu * lv), c = (u[0]*v[0] + u[1]*v[1] + u[2]*v[2]) / (lu * lv);
    return { c0, c1, ax: [ax, ay, az], theta: Math.atan2(s, c), L, I0: inertia(r0, c0), I1: inertia(r1, c1) };
  }
  // (Cm: G1840's measured substep - the turn's force on a node of a cut's part, m e / dt^2, reported to the cut)
  function rotateRing(r, c, a, phi, dt, Cm) {
    const cw = CORE_MATH.cos(phi), sw = CORE_MATH.sin(phi), t = 1 - cw;
    const [kx, ky, kz] = a;
    const nm = Cm ? Cm.nm : null;
    for (const i of r) {
      const i3 = i*3, x = p[i3] - c[0], y = p[i3+1] - c[1], z = p[i3+2] - c[2];
      const nx = x*(cw + kx*kx*t) + y*(kx*ky*t - kz*sw) + z*(kx*kz*t + ky*sw);
      const ny = x*(ky*kx*t + kz*sw) + y*(cw + ky*ky*t) + z*(ky*kz*t - kx*sw);
      const nz = x*(kz*kx*t - ky*sw) + y*(kz*ky*t + kx*sw) + z*(cw + kz*kz*t);
      const ex = nx - x, ey = ny - y, ez = nz - z;
      p[i3] += ex; p[i3+1] += ey; p[i3+2] += ez;
      v[i3] += ex / dt; v[i3+1] += ey / dt; v[i3+2] += ez / dt;
      if (nm !== null && nm[i]) { const s = m[i] / (dt * dt); clAcc(Cm, nm[i], i3, s * ex, s * ey, s * ez); }
    }
  }
  function twistHold(C, dt) {
    if (!C.twist) return;
    // G1841 (DMG-D3): on a measured substep, each bay's torque (I_red phi / dt^2: the ring's angular impulse over the
    // substep) against the tube's torque limit; past it the tube tears at that bay
    const Cm = C.ms ? C : null, tw = Cm ? C.twL0 : null;
    if (Cm) C.twR = 0;
    for (let k = 0; k + 1 < C.rings.length; k++) {
      const T = C.twist[k];
      if (!T) continue;
      const g = twistGeom(C.rings[k], C.rings[k + 1]);
      if (!g) continue;
      let d = g.theta - T.rest;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      const al = Math.min(1, (T.w * dt) * (T.w * dt));
      const phi = al * d;
      if (Math.abs(phi) < 1e-9) continue;
      // split by inertia: the lighter ring turns more
      const s0 = g.I1 / Math.max(1e-9, g.I0 + g.I1), s1 = 1 - s0;
      rotateRing(C.rings[k], g.c0, g.ax, phi * s0, dt, Cm);
      rotateRing(C.rings[k + 1], g.c1, g.ax, -phi * s1, dt, Cm);
      if (tw) {
        const k0 = C.rk[k];
        if (C.rk[k + 1] === k0 + 1 && tw[k0] > 0) {
          const r = g.I0 * Math.abs(phi * s0) / (dt * dt) / tw[k0];
          if (r > C.twR) C.twR = r;
          if (r > C.twPk) C.twPk = r;
          if (r >= 1 && !PEAK) { bayPart(clusters.indexOf(C), k0, r); return; }
        }
      }
    }
  }
  function clusterRest(C) {
    let cx = 0, cy = 0, cz = 0, M = 0;
    for (let k = 0; k < C.idx.length; k++) {
      const i = C.idx[k], mi = m[i];
      cx += p[i*3] * mi; cy += p[i*3+1] * mi; cz += p[i*3+2] * mi; M += mi;
    }
    cx /= M; cy /= M; cz /= M;
    for (let k = 0; k < C.idx.length; k++) {
      const i = C.idx[k];
      C.q[k*3] = p[i*3] - cx; C.q[k*3+1] = p[i*3+1] - cy; C.q[k*3+2] = p[i*3+2] - cz;
    }
    C.R = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  }
  // the rotation of a linear map A (row-major 3x3), warm-started from R.
  // G396.3 (found by the strut task session, unlanded at the crash): A
  // NEWTON STEP, NOT MÜLLER'S GRADIENT STEP. Müller, Bender,
  // Chentanez, Macklin 2016 ("A robust method to extract the rotational
  // part of deformations") turns R toward A by omega = sum(r_c x a_c) /
  // |sum(r_c . a_c)| — the exact correction for a round body, but that
  // scalar is the whole trace of A, and on a LONG THIN cluster (a float: a
  // hull 100:1 in its second moments, a boom tube likewise) a rotation
  // about the long axis is under-relaxed by the ratio of the short moments
  // to the trace: four iterations recovered a tenth of one substep's roll
  // (measured, scratch: 2.7e-4 of 3e-4 rad left). The projection then
  // pulled the float back toward a STALE roll every substep — an angular
  // damper that lived in the solver, not in the aeroplane: on the fixture's
  // floats the aileron doublet rolled 3 deg/s where the plant says 27, with
  // the angular momentum bleeding 75 % in 0.3 s and the pilot's approach in
  // a limit cycle on the stops; with the float struts soft the floats hung
  // loose and hid it (20 deg/s, decaying), stiff, they carried it into the
  // airframe. G350's own words on the boom — its hold on torsion "an order
  // below its hold on bending" — were this same lag about the tube's axis.
  // The Newton step: B = R^T A, S = sym(B), k = axial(skew(B)), the
  // linearised optimality (R^T A symmetric) reads (tr S . I - S) d = 2 k,
  // R <- R exp([d]x). Per axis the right divisor is the OTHER two moments,
  // which is why it converges in one step for a small rotation and in
  // three for half a radian, on any aspect ratio (scratch rot_test.js:
  // 2e-8 rad on the 100:1 body against Müller's 2.7e-4 at four
  // iterations, 7e-8 at four hundred). Degenerate S (a line of nodes) has
  // no rotation about the line to find; the ridge on the diagonal keeps
  // the solve finite there and returns the warm start about that axis.
  function extractRotation(A, R, iters) {
    for (let it = 0; it < iters; it++) {
      // B = R^T A  (row j of B = column j of R dotted with the columns of A)
      const B = new Array(9);
      for (let j = 0; j < 3; j++) {
        const rx = R[j], ry = R[3 + j], rz = R[6 + j];
        for (let c = 0; c < 3; c++) B[j*3 + c] = rx * A[c] + ry * A[3 + c] + rz * A[6 + c];
      }
      const s01 = 0.5 * (B[1] + B[3]), s02 = 0.5 * (B[2] + B[6]), s12 = 0.5 * (B[5] + B[7]);
      const kx = 0.5 * (B[7] - B[5]), ky = 0.5 * (B[2] - B[6]), kz = 0.5 * (B[3] - B[1]);
      const t = B[0] + B[4] + B[8], eps = 1e-9 * (Math.abs(t) + 1e-12);
      // M = tr(S) I - S, ridged
      const M0 = t - B[0] + eps, M4 = t - B[4] + eps, M8 = t - B[8] + eps;
      const M1 = -s01, M2 = -s02, M5 = -s12;
      const det = M0 * (M4 * M8 - M5 * M5) - M1 * (M1 * M8 - M5 * M2) + M2 * (M1 * M5 - M4 * M2);
      if (!(Math.abs(det) > 1e-300)) break;
      const bx = 2 * kx, by = 2 * ky, bz = 2 * kz;
      const dx = (bx * (M4 * M8 - M5 * M5) - M1 * (by * M8 - M5 * bz) + M2 * (by * M5 - M4 * bz)) / det;
      const dy = (M0 * (by * M8 - M5 * bz) - bx * (M1 * M8 - M5 * M2) + M2 * (M1 * bz - by * M2)) / det;
      const dz = (M0 * (M4 * bz - by * M5) - M1 * (M1 * bz - by * M2) + bx * (M1 * M5 - M4 * M2)) / det;
      const w = hyp3(dx, dy, dz);
      if (w < 1e-9) break;
      // R <- R * Rot(axis, w)  (Rodrigues, the axis in the cluster's rest frame)
      const ax = dx / w, ay = dy / w, az = dz / w;
      const cw = CORE_MATH.cos(w), sw = CORE_MATH.sin(w), tt = 1 - cw;
      const Q = [cw + ax*ax*tt,    ax*ay*tt - az*sw, ax*az*tt + ay*sw,
                 ay*ax*tt + az*sw, cw + ay*ay*tt,    ay*az*tt - ax*sw,
                 az*ax*tt - ay*sw, az*ay*tt + ax*sw, cw + az*az*tt];
      const N2 = new Array(9);
      for (let r2 = 0; r2 < 3; r2++) for (let c = 0; c < 3; c++)
        N2[r2*3 + c] = R[r2*3] * Q[c] + R[r2*3 + 1] * Q[3 + c] + R[r2*3 + 2] * Q[6 + c];
      R = N2;
    }
    return R;
  }
  function shapeMatch(C, dt) {
    const n2 = C.idx.length;
    let cx = 0, cy = 0, cz = 0, M = 0;
    for (let k = 0; k < n2; k++) {
      const i = C.idx[k], mi = m[i];
      cx += p[i*3] * mi; cy += p[i*3+1] * mi; cz += p[i*3+2] * mi; M += mi;
    }
    cx /= M; cy /= M; cz /= M;
    // G435: THE REST OFFSETS RE-CENTRED BY THE MASSES OF THIS SUBSTEP.
    // "Mass-weighted, so linear momentum is conserved exactly" (above) holds
    // only while sum m_k q_k = 0 with the m the goal is built from. The rest
    // is taken once (clusterRest) and the masses move after it: a tank
    // billed on a ring pair inside the cluster drains, the occupants shift.
    // A rod boom carrying the user's pusher lost 2.8 g a side to idle burn,
    // the offsets drifted 15 um off centre, and the projection - applied at
    // 1440 Hz with gain al/dt - pushed 730 kg.m/s into the parked aeroplane
    // in ten seconds: it crept 0.8 m aft at rest and, with 985 N on the
    // boom-mounted engine, was thrown onto its nose ("thrust is going
    // nowhere"). Recentred here the injection is 0.0000 to the bit,
    // whatever the masses do. One more pass over the cluster's ~20 nodes.
    let qbx = 0, qby = 0, qbz = 0;
    for (let k = 0; k < n2; k++) {
      const mi = m[C.idx[k]];
      qbx += mi * C.q[k*3]; qby += mi * C.q[k*3+1]; qbz += mi * C.q[k*3+2];
    }
    qbx /= M; qby /= M; qbz /= M;
    // A = sum m (x - c) q^T
    const A = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (let k = 0; k < n2; k++) {
      const i = C.idx[k], mi = m[i];
      const dx = p[i*3] - cx, dy = p[i*3+1] - cy, dz = p[i*3+2] - cz;
      const qx = C.q[k*3] - qbx, qy = C.q[k*3+1] - qby, qz = C.q[k*3+2] - qbz;
      A[0] += mi*dx*qx; A[1] += mi*dx*qy; A[2] += mi*dx*qz;
      A[3] += mi*dy*qx; A[4] += mi*dy*qy; A[5] += mi*dy*qz;
      A[6] += mi*dz*qx; A[7] += mi*dz*qy; A[8] += mi*dz*qz;
    }
    const R = C.R = extractRotation(A, C.R, 4);
    const al = C.omega > 0 ? Math.min(1, (C.omega * dt) * (C.omega * dt)) : 1, inv = al / dt;
    // G1840 (DMG-D3): on a measured substep, the projection's force on a node of a cut's part (m al e / dt^2) is that
    // cut's reaction - reported to it (clAcc) by the same loop's twin below; the quiet loop is the base's, untouched
    if (C.ms && C.nm) { shapeGoalReport(C, R, al, inv, dt, cx, cy, cz, qbx, qby, qbz); return; }
    for (let k = 0; k < n2; k++) {
      const i = C.idx[k], i3 = i*3;
      const qx = C.q[k*3] - qbx, qy = C.q[k*3+1] - qby, qz = C.q[k*3+2] - qbz;
      const gx = R[0]*qx + R[1]*qy + R[2]*qz + cx;
      const gy = R[3]*qx + R[4]*qy + R[5]*qz + cy;
      const gz = R[6]*qx + R[7]*qy + R[8]*qz + cz;
      const ex = gx - p[i3], ey = gy - p[i3+1], ez = gz - p[i3+2];
      p[i3] += al * ex; p[i3+1] += al * ey; p[i3+2] += al * ez;
      v[i3] += inv * ex; v[i3+1] += inv * ey; v[i3+2] += inv * ez;
    }
  }
  // (G1840: shapeMatch's goal loop, the same arithmetic, reporting each part node's correction to its cuts)
  function shapeGoalReport(C, R, al, inv, dt, cx, cy, cz, qbx, qby, qbz) {
    const nm = C.nm, n2 = C.idx.length;
    for (let k = 0; k < n2; k++) {
      const i = C.idx[k], i3 = i*3;
      const qx = C.q[k*3] - qbx, qy = C.q[k*3+1] - qby, qz = C.q[k*3+2] - qbz;
      const gx = R[0]*qx + R[1]*qy + R[2]*qz + cx;
      const gy = R[3]*qx + R[4]*qy + R[5]*qz + cy;
      const gz = R[6]*qx + R[7]*qy + R[8]*qz + cz;
      const ex = gx - p[i3], ey = gy - p[i3+1], ez = gz - p[i3+2];
      p[i3] += al * ex; p[i3+1] += al * ey; p[i3+2] += al * ez;
      v[i3] += inv * ex; v[i3+1] += inv * ey; v[i3+2] += inv * ez;
      if (nm[i]) { const s = m[i] * inv / dt; clAcc(C, nm[i], i3, s * ex, s * ey, s * ez); }
    }
  }
  // ---- THE MEMBERS YIELD AND BREAK (G1470, TREE-CRASH) ----
  // The user (2026-10-04): "The crash should be as realistic as possible ... I hope the nodes and beam mesh from the
  // plane can deform." Every beam was a pure spring: a trunk stopped the aeroplane and the airframe sprang it back
  // 5-10 m. Now a member whose FORCE passes its yield (sigY x A: GEN_CRASH's row for what it is made of, A its billed
  // section, 61_gen_frame bm.A - the load test's own allowable, per member) takes a SET: its rest length moves by
  // the return mapping of an elastic / linearly hardening member, so the bend stays and the work that moved it is
  // gone from the rebound. Tension hardens from ty to tu over the material's uniform elongation and breaks there;
  // compression is perfectly plastic at cy until the member has kinked (ecu) and breaks there. A brittle member
  // (spruce in tension, carbon) breaks at its yield. A broken member's k and c go to 0 (restored by reset()).
  // THE COST: in a frame ARMED (armFrame below: a trunk or an obstacle in reach, a scrape, a member past half its
  // yield) one product and two compares per beam per substep in the beam loop that already has the length; unarmed,
  // one pass over the beams a frame. A member under its yield (every member of every validated build in flight, on a
  // hard landing at the gear's limit and in the 5.7 g load test - GATE TREECRASH) never yields, and its bits are the old ones.
  // `params.damage === false` turns it off (every limit Infinity); G1898: so does leaving it unset while the default is off. A hand fiche (no bm.A) has no limits.
  // G1898: on only when asked (params.damage, else the page's ?damage, else GEN_DAMAGE_DEFAULT - 60_gen_spec.js)
  const DMG_ON = (P_.damage ?? (typeof FLYDIY_DAMAGE === 'boolean' ? FLYDIY_DAMAGE
                  : typeof GEN_DAMAGE_DEFAULT !== 'undefined' && GEN_DAMAGE_DEFAULT)) === true && typeof GEN_CRASH !== 'undefined';
  // G1883 (DMG-WINDBREAK): the instruments' hooks (sim.onSubstep, sim.damagePush) - null unless a reader asks
  let subHook = null, tkPush = null;
  // (and the trunk contact's crush state, G1883 below: each member's deepest intrusion and the substep it was last in contact)
  const TK_RU = 10, tkIm = new Float64Array(beams.length), tkIt = new Int32Array(beams.length).fill(-2);
  let tkSub = 0;
  const nb = beams.length, BEAM_FLAT = !(P_.beamFlat === false);   // (BEAM-FLAT: params.beamFlat false = the old loop, a gate's control)
  // WS-681 (Perf Lead 26 Dec, A0's assignment; Deform reviews): THE FLAT PASS AFTER A BREAK. The flat members' loop (BEAM-FLAT, below) was
  // kept off for the rest of a flight once anything broke (postLive: a kinked member's floor, a tether, a tie), though none of the post
  // passes reads a member's spring numbers: the 4-hour log's worker step went ~10 -> ~25 ms on the ground after every damaging
  // landing. It now runs there too; the one write to a member's k / c in an unarmed frame (beamBreak, from a tether torn in the floor
  // pass) hands the rest of that frame back to the old loop - the same numbers, so every bit as before. params.flatPost false = the
  // old rule (a gate's control). bmFlat lives here so beamBreak can reach it from the first frame
  const FLAT_POST = !(P_.flatPost === false);
  let bmFlat = false;
  const DMG = { yields: 0, breaks: 0, work: 0, broken: [], firstBreak: null, firstYield: null,
                crashed: false, reason: null, at: null, dented: false, propStrike: false, propAt: null, rest: null, restFrom: null, fall: false,
                sinking: false, sunk: null, wreckAt: null, deep: null, deepCg: null, deepAt: null,   // WS-174 (dmgOver)
                gPeak: 0, setMax: 0, orphans: [], members: 0, dents: 0, primary: 0, firstPrimary: null, holed: 0, wires: 0,
                // DMG-D1a: the groups broken (in order, G1815), the kink floors (G1813), the spruce cracks and their log
                // [member, stage, t] (G1814), the frames armed (the census GATE DMGMEMBERS reads parked)
                groups: [], floors: 0, tether: 0, tetherT: 0, cracks: 0, rag: [], armedN: 0, guardN: 0,
                // DMG-D1b: the body frame's refs parted (G1821: when, which node), the strips split / dropped (G1820)
                brokeUp: null, stripsSplit: 0, stripsDropped: 0 };
  // G2357 (DMG-SCAR, 34_scar.js): THE GROUND'S SCAR - the contacts of a crash recorded (read, never pushed: the bits are the
  // base's), sealed per event into DMG.scar = { v, prims } (craters, gouges, the sweep) for the page's grass and decal. Null
  // with the layer off: one compare a frame and one in the scrape branch
  // (params.scar === false: no record - GATE DMGSCAR's selftest, the A/B of its cost)
  const SCR = DMG_ON && P_.scar !== false && typeof scarMake === 'function' ? scarMake(def, P_.nEngines || 1) : null;
  if (SCR !== null) DMG.scar = SCR.out;
  // G3463 (BELLY-POD-2): THE BELLY POD'S FLOOR ON THE GROUND - with the damage layer on and a pod fitted (61_gen_frame's
  // parts.podFrame: its four nodes), each pod node's scrape is summed as the solver's own contact computes it: the
  // distance it slid while pressed (m), the friction's work (J) and its peak normal force (N). Read by 60d_gen_pod
  // genPodDamage (the shell ground through, the freight at risk); never pushed: the bits are the base's. Null without
  // a pod or with the layer off: one compare in the scrape branch, nothing allocated per frame.
  const PODS = DMG_ON && def.parts && def.parts.podFrame && def.parts.podFrame.nodes ? new Int8Array(n).fill(-1) : null;
  if (PODS !== null) { def.parts.podFrame.nodes.forEach((i, k) => { PODS[i] = k; });
    DMG.pod = { slide: new Float64Array(4), work: new Float64Array(4), fnPeak: new Float64Array(4), tFirst: -1, n: 0 }; }
  // G1802 (DMG-D0): THE PLASTIC WORK PER BEAM (J), beside the total: what the repair bill sums by the ledger's section
  // (bm.sec, G1803; DEFORM §10). Written only where the total is (beamYield, beamKink: the armed path), zeroed by reset()
  DMG.wB = new Float64Array(nb);
  const dmgW = (bi, w) => { DMG.work += w; DMG.wB[bi] += w; };
  // G3770 (DMG-LOOKS): WHY EACH MEMBER BROKE, per member (the first break's `how` is kept for every member, not only the
  // flight's first): the page draws a broken member by it (skin_break.js's parting rule, dmg_members.js). Written only at a
  // break, zeroed by reset(); read by sim_host.js simDmgHop. 0 = whole; HOW_CODE below
  DMG.how = new Uint8Array(nb);
  // G2373 (DMG-OCCUPANT, 34_occupant.js): THE OCCUPANTS' RECORD - each filled seat's pulse and space, kept on an event,
  // judged at its close into one of five bands (DMG.occ). With the layer off (or no cabin) null: nothing of it exists
  const OCC = DMG_ON && typeof genOccSpec === 'function' && GEN_OCC.on !== false ? genOccSpec(def) : null;
  const OCS = OCC ? genOccState() : null;
  if (OCC) DMG.occ = null;
  // G2001 (DMG-SCUFF): THE SLIDE WORK PER NODE (J) - what the drawing paints as scrapes (skin_scuff.js), recorded only
  // with the layer on and never read back by the physics (no force, no state the step uses): the ground's friction work
  // on a node that is not a wheel (Fn's own Coulomb term, kf |v|^2 dt), and a node's rub along a trunk (the trunk's push
  // has no friction in the solver: rubbed at a nominal mu 0.5 of its push, bark on a skin, for the picture only). Beside
  // each node's work, in the BODY frame at that substep (aft, up, right: xAft / yUp / zRt): the slide's direction and the
  // side it was pushed from (into the surface) weighted by the work, and the work done on SOFT ground (grass, forest
  // floor, sand: the stain). `scN` counts the substeps that slid (the hop's signature). Zeroed by reset()
  DMG.sW = new Float64Array(DMG_ON ? n : 0); DMG.sD = new Float64Array(DMG_ON ? n * 3 : 0);
  DMG.sN = new Float64Array(DMG_ON ? n * 3 : 0); DMG.sG = new Float64Array(DMG_ON ? n : 0); DMG.scN = 0; DMG.scW = 0;
  const SCUFF_SOFT = [1, 0, 0, 1, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1];   // (LADDER: 13 wet grass, 14 wet sand - soft)   // GROUND_SURF's classes: 0 grass, 3 forest floor, 7 sand; SNOW-MUD: 8-12 snow and mud
  function scuffAdd(i, w, dx, dy, dz, ix, iy, iz, soft) {
    const i3 = i * 3;
    DMG.sW[i] += w; DMG.scW += w; DMG.scN++;
    DMG.sD[i3] += w * (dx * xAft[0] + dy * xAft[1] + dz * xAft[2]);
    DMG.sD[i3+1] += w * (dx * yUp[0] + dy * yUp[1] + dz * yUp[2]);
    DMG.sD[i3+2] += w * (dx * zRt[0] + dy * zRt[1] + dz * zRt[2]);
    DMG.sN[i3] += w * (ix * xAft[0] + iy * xAft[1] + iz * xAft[2]);
    DMG.sN[i3+1] += w * (ix * yUp[0] + iy * yUp[1] + iz * yUp[2]);
    DMG.sN[i3+2] += w * (ix * zRt[0] + iy * zRt[1] + iz * zRt[2]);
    if (soft) DMG.sG[i] += w;
  }
  // a node pushed off a trunk (normal nx, nz, horizontal) by F: its velocity ALONG the bark (the normal part taken off)
  function scuffTrunk(i, F, nx, nz, dt) {
    if (!(F > 0)) return;
    const i3 = i * 3, vn = v[i3] * nx + v[i3+2] * nz, tx = v[i3] - vn * nx, ty = v[i3+1], tz = v[i3+2] - vn * nz;
    const st = Math.sqrt(tx * tx + ty * ty + tz * tz);
    if (st > 0.05) scuffAdd(i, 0.5 * F * st * dt, tx / st, ty / st, tz / st, -nx, 0, -nz, false);
    // G4101 (CRASH-LOOK, the user 13 Nov: "if it touches anything, the scuff goes on"): the PRESS - the work of the
    // approach into the bark (F x the speed into it), no direction (a mark, not a streak: it lowers the record's coherence)
    if (vn < -0.05) scuffAdd(i, F * -vn * dt, 0, 0, 0, -nx, 0, -nz, false);
  }
  // G4101: THE NOSE'S MARK - the crushable nose (nosePass) pushes on its thrust nodes and never touched the record: a
  // nose into a trunk or ploughing the ground left no scuff on the cowl (a 3 m/s taxi into a trunk: nothing drawn). Its
  // work - the approach (F x the speed into the obstacle) and the slide (F x mu x the slip) - on each thrust node by its
  // share, the slide's direction where it slid, pushed from the obstacle's side
  function scuffNose(i, w, F, vin, sx, sy, sz, sp, nx, ny, nz, soft, dt) {
    const wk = w * F * ((vin > 0 ? vin : 0) + GEN_NOSE.mu * sp) * dt;
    if (wk > 0) scuffAdd(i, wk, sp > 0.05 ? sx / sp : 0, sp > 0.05 ? sy / sp : 0, sp > 0.05 ? sz / sp : 0, -nx, -ny, -nz, soft);
  }
  // per node: the members still holding it (an ORPHAN, every member broken, is debris: gravity and the ground
  // only, its aero dropped - a lone node carries a strip's lift on its own few kilos and would be flung)
  const nodeDeg = new Int32Array(n), nodeDeg0 = new Int32Array(n), orphan = new Uint8Array(n);
  // per beam: the cluster both its ends belong to (-1 none) - a set inside a shape-matched cluster re-takes the
  // cluster's rest (else the projection would pull the bend straight), a break releases the cluster
  const beamCl = new Int16Array(nb).fill(-1);
  // the CAPS the beam loop compares against every substep (the yield in tension, in compression - a bend's when lower):
  // contiguous typed arrays, not fields on the beam objects - fields added after the beam was made sit out of line, a
  // pointer and a cache line more per beam per substep (measured: +5-8 % on the step with nothing touching)
  const FY = new Float64Array(nb), FC = new Float64Array(nb);
  // DMG-D2a (G1831): the members' physics limits (yield, break, crush, sigY A) beside the caps, the certificate's floor
  const PHY = DMG_ON ? new Float64Array(nb * 4).fill(Infinity) : null;
  // THE NOSE: a fuselage member with both ends ahead of the firewall (x < 0 in the def's frame) - the engine and its
  // bearer's front, the cowl's stand-ins. It crushes round a trunk at a taxi's pace (the prop strikes, the engine
  // stops) and that is a dent, not a crash; any other member broken is (dmgFrame)
  // G1820 (DMG-D1b, §4.5): THE STRIP COMPONENT TEST, in place of TREE-CRASH's "a strip dies with any member between two
  // of its nodes" (one broken diagonal silenced a bay still whole). On a break EVENT (the outermost beamBreak, its
  // group included; never per substep) a union-find over the live members (and the clusters still holding) gives the
  // pieces. A strip whose weight set now spans two of them is SPLIT - its weights renormalised onto the piece holding
  // most of them - or, if no piece holds 70 %, DROPPED. A strip that reads its chord and normal off its own spar nodes
  // (fIn..rOut: every wing, stab and fin bay of a generated build) is dropped if those part (its frame would be read
  // across the gap); one that reads them off the body axes is dropped off the core's piece. A part that came off whole
  // keeps its strips (a wing that came off tumbles under its own aero). `SW` is what the aero pass spreads with: the
  // build's own st.w arrays until a split
  const stripDead = new Uint8Array(def.strips.length), SW = def.strips.map(st => st.w);
  const STRIP_KEEP = 0.7;
  // G1821 (§4.5): THE REFS-CORE. bodyAxes() averages noseFrame / tailMid / upLo / upHi: every out.* the pilot, the
  // HUD, the camera and the autopilot read comes from them. If a break puts them on two pieces the body frame would
  // average a wreck: the flight ends there, BROKE UP (DMG.brokeUp, the reason 'broke up: ...'). (Not refs.origin, the
  // drawing's datum: it is the wing roots', which a wing coming off takes along - DMG-D4's to re-pin)
  const REFS = [...new Set([].concat(def.refs.noseFrame || [], def.refs.tailMid || [], def.refs.upLo || [], def.refs.upHi || []))].filter(i => i >= 0 && i < n);
  const ufP = new Int32Array(n);
  const ufFind = i => { while (ufP[i] !== i) { ufP[i] = ufP[ufP[i]]; i = ufP[i]; } return i; };
  // the pieces now: live members (a kink floor pushes only, a SUPPORT limiter only touches: neither holds), clusters still on
  function pieces() {
    for (let i = 0; i < n; i++) ufP[i] = i;
    for (let bi = 0; bi < nb; bi++) { const b = beams[bi]; if (b.broken && b.tt !== 1) continue; const x = ufFind(b.a), y = ufFind(b.b); if (x !== y) ufP[x] = y; }   // (G4103: a live tether joins)
    for (const C of clusters) if (!C.off) { const r0 = ufFind(C.idx[0]); for (const i of C.idx) { const x = ufFind(i); if (x !== r0) ufP[x] = r0; } }
    return ufFind;
  }
  const _cr = new Int32Array(8), _cs = new Float64Array(8);
  let brkDepth = 0;
  function compEvent() {
    const fd = pieces();
    const core = REFS.length ? fd(REFS[0]) : -1;
    if (REFS.length && !DMG.brokeUp) for (const i of REFS) if (fd(i) !== core) {
      DMG.brokeUp = { t: simT, node: i, tag: def.nodes[i].tag || null };
      if (!DMG.crashed) { DMG.crashed = true; DMG.at = simT; }
      DMG.reason = 'broke up: the fuselage parted (' + (def.nodes[i].tag || 'node ' + i) + ' off the core)';
      DMG.over = true;                               // the body frame does not average a wreck: the flight ends now
      break;
    }
    for (let si = 0; si < def.strips.length; si++) {
      if (stripDead[si]) continue;
      const st = def.strips[si], W = st.w;
      // the weight on each piece the strip's nodes sit on (a strip has a handful of nodes)
      let nr = 0, tot = 0;
      for (let q = 0; q < W.length; q++) {
        const r = fd(W[q][0]), w = W[q][1]; tot += w; let h = 0;
        while (h < nr && _cr[h] !== r) h++;
        if (h === nr) { if (nr === 8) { h = 7; } else { _cr[nr] = r; _cs[nr++] = 0; } }
        _cs[h] += w;
      }
      let keep = _cr[0], best = _cs[0];
      for (let h = 1; h < nr; h++) if (_cs[h] > best) { best = _cs[h]; keep = _cr[h]; }
      const whole = nr === 1;
      const frameOff = st.fIn != null ? (fd(st.fIn) !== keep || fd(st.fOut) !== keep || fd(st.rIn) !== keep || fd(st.rOut) !== keep) : (core >= 0 && keep !== core);
      if ((!whole && !(best >= STRIP_KEEP * tot)) || frameOff) { stripDead[si] = 1; SW[si] = W; DMG.stripsDropped++; continue; }
      if (whole) continue;
      if (SW[si] !== W && SW[si].every(x => fd(x[0]) === keep)) continue;   // split before, nothing new
      SW[si] = W.filter(x => fd(x[0]) === keep).map(x => [x[0], x[1] / best]);
      DMG.stripsSplit++;
    }
    aicHash = NaN;                                   // the induction's control points move with the weights
    if (COV) tieEvent(fd);                           // G2040 (DMG-FABRIC): the covering across a parting
    if (typeof WB !== 'undefined' && WB && HYDRO.wetCut) HYDRO.wetCut(WB, fd, orphan);   // G1898.5: the wet body over the break
  }
  // ---- G2040-G2043 (DMG-FABRIC): THE COVERING HOLDS THE WRECK ----
  // The covering (61_gen_frame parts.dmg.cover: every covered panel as built - its area, its corners, its covering) is
  // no member: it weighed and dragged, and once the frame under it parted the pieces flew apart with nothing joining
  // them, where a fabric aeroplane's wreck stays inside its cloth for a while before the cloth tears (the user's
  // reference pictures). So at the moment two PIECES separate across a covered panel (a break event: compEvent, and a
  // cluster's part re-formed: clApply) each of the panel's corners on one piece gets a COVER TIE to its nearest corner
  // on another (a pair made once, ever: a torn tie is never re-made). A tie is a MEMBRANE - tension only, no
  // compression, no bending: slack below the covering's own length between its two nodes (their rest distance + the
  // drape's slack), then the covering's law (60_gen_spec GEN_COVER): fabric linear to its strength at its strain at
  // break, unloading ru x stiffer (the doped cloth keeps the energy); sheet elastic to its tear-out force, flat (the
  // sheet tearing) to its elongation. Its width is its share of the panel's area over its length (a fuselage bay's
  // longeron pair half the side's height, the top's half width the other side - two panels add); fabric's strength is
  // tuN x that width, sheet's one tear-out ligament per panel. IT TEARS BY STRAIN: the peak stretch over the slack
  // length past eu - a geometric test on the substep's own positions, so no frame rate (the batching of fixed 1/60 s
  // steps, GATE DMGFPS) and no damper can fake one; the next tie of the seam takes the load and goes next, bay by
  // bay. The ties do not join pieces (pieces(): the strips, the refs-core) - a wing held by its cloth does not fly.
  // THE COST: nothing at all until a covered panel parts (the ties are made at an event; the per-substep pass runs
  // inside the postLive branch, only while a tie is live; postLive's own test reads one counter, nPost, the floors' and
  // the live ties' - one compare a frame as before)
  const COV = DMG_ON && def.parts && def.parts.dmg && def.parts.dmg.cover && typeof GEN_COVER !== 'undefined' && GEN_COVER.on !== false ? def.parts.dmg.cover : null;
  let nTie = 0, nTieL = 0, nPost = 0;
  const TIE_MAX = COV ? 4 * COV.reduce((a, P) => a + P.ids.length, 0) : 0;
  const TA = COV ? new Int32Array(TIE_MAX) : null, TB = COV ? new Int32Array(TIE_MAX) : null;
  const TLs = COV ? new Float64Array(TIE_MAX) : null, TK = COV ? new Float64Array(TIE_MAX) : null, TFy = COV ? new Float64Array(TIE_MAX) : null;
  const TKu = COV ? new Float64Array(TIE_MAX) : null, TC = COV ? new Float64Array(TIE_MAX) : null, TEu = COV ? new Float64Array(TIE_MAX) : null;
  const TLp = COV ? new Float64Array(TIE_MAX) : null, TW = COV ? new Float64Array(TIE_MAX) : null, TFp = COV ? new Float64Array(TIE_MAX) : null;
  const TT = COV ? new Float64Array(TIE_MAX) : null, TT0 = COV ? new Float64Array(TIE_MAX) : null, TSh = COV ? new Uint8Array(TIE_MAX) : null, TG = COV ? new Float64Array(TIE_MAX) : null;
  const TF = COV ? new Float64Array(TIE_MAX) : null;                    // each tie's force on the last substep (N; 0 slack or torn)
  const TLIVE = COV ? new Int32Array(TIE_MAX) : null;                  // the live ties' indices (the pass walks only these)
  const tieOf = new Map(), covDone = COV ? COV.map(() => new Set()) : null;
  // the covering of a panel: fabric (cloth rows; a wood aeroplane's ply under its doped fabric), sheet (alloy), none (carbon)
  const covKind = P => P.mat === 'carbon' ? null : P.mat === 'alloy' && !P.cloth ? 'sheet' : 'fabric';
  // a tie's stiffness is held to its ends' stiffest member as built (the explicit step's own bound: SUPPORT's rule)
  const kNode = COV ? new Float64Array(n) : null;
  if (COV) for (const b of beams) for (const i of [b.a, b.b]) if (b.k > kNode[i]) kNode[i] = b.k;
  if (COV) { DMG.tieN = 0; DMG.tieT = 0; DMG.tieBorn = 0; DMG.tieFirstT = null; }
  const restD = (i, j) => { const A = def.nodes[i].p, B = def.nodes[j].p; return Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]); };
  // a tie's law from what it carries: fabric's width w, or sheet's ligaments (TW counts them); its stiffness capped
  function tieLaw(q) {
    const a = TA[q], b = TB[q], Ls = TLs[q], kc = Math.min(kNode[a], kNode[b]) || Infinity, mu = m[a] * m[b] / (m[a] + m[b]);
    if (TSh[q]) {
      const S = GEN_COVER.sheet, E = GEN_MATERIALS.alloy.phys.E, t = TG[q];        // (TG: the sheet's gauge, by the panel's section)
      TFy[q] = S.ftu * t * S.wTear * TW[q]; TK[q] = Math.min(E * t * S.wTear * TW[q] / Ls, kc); TEu[q] = S.eu; TKu[q] = TK[q];
      TC[q] = 2 * S.zeta * Math.sqrt(TK[q] * mu);
    } else {
      const F = GEN_COVER.fabric, Fu = F.tuN * TW[q];
      TFy[q] = Fu; TK[q] = Math.min(Fu / (F.eu * Ls), kc); TEu[q] = F.eu; TKu[q] = F.ru * TK[q];
      TC[q] = 2 * F.zeta * Math.sqrt(TK[q] * mu);
    }
  }
  // THE EVENT: the panels whose corners now sit on two pieces; fd the pieces' find (compEvent's) or none (clApply)
  function tieEvent(fd) {
    if (!fd) fd = pieces();
    let made = 0;
    for (let pi = 0; pi < COV.length; pi++) {
      const P = COV[pi], ids = P.ids, kind = covKind(P);
      if (!kind) continue;
      const r0 = fd(ids[0]); let split = false;
      for (let q = 1; q < ids.length; q++) if (fd(ids[q]) !== r0) { split = true; break; }
      if (!split) continue;
      // each corner to its nearest corner on another piece (at rest): the pairs the covering spans across the parting
      const Q = [];
      for (const i of ids) {
        let jb = -1, db = Infinity; const ri = fd(i);
        for (const j of ids) if (j !== i && fd(j) !== ri) { const d = restD(i, j); if (d < db) { db = d; jb = j; } }
        if (jb < 0) continue;
        const key = Math.min(i, jb) * n + Math.max(i, jb);
        if (Q.indexOf(key) < 0) Q.push(key);
      }
      const D = covDone[pi], fresh = Q.filter(k => !D.has(k));
      if (!fresh.length) continue;
      for (const key of fresh) {
        D.add(key);
        const a = Math.floor(key / n), b = key - a * n, L0 = restD(a, b);
        if (!(L0 > 1e-6)) continue;
        let q = tieOf.get(key);
        if (q === undefined) {
          if (nTie >= TIE_MAX) continue;
          q = nTie++; tieOf.set(key, q);
          TA[q] = a; TB[q] = b; TSh[q] = kind === 'sheet' ? 1 : 0;
          const sl = kind === 'sheet' ? GEN_COVER.sheet.slack : GEN_COVER.fabric.slack;
          TLs[q] = L0 * (1 + sl); TW[q] = 0; TT[q] = -1; TT0[q] = simT; TFp[q] = 0;
          const a3 = a * 3, b3 = b * 3;
          TLp[q] = Math.hypot(p[b3] - p[a3], p[b3+1] - p[a3+1], p[b3+2] - p[a3+2]);
          DMG.tieN++; made++;
          if (DMG.tieFirstT === null) DMG.tieFirstT = simT;
          TG[q] = kind === 'sheet' ? (GEN_COVER.sheet.t[P.sec] || GEN_COVER.sheet.t.fuselage) : 0;
          // born torn: the pieces already further apart than the covering stretches (it tore as they parted)
          TW[q] += kind === 'sheet' ? 1 : P.A / Q.length / L0;
          tieLaw(q);
          if (TLp[q] > TLs[q] * (1 + TEu[q])) { TT[q] = simT; DMG.tieT++; DMG.tieBorn++; continue; }
          TLIVE[nTieL++] = q;
        } else if (TT[q] < 0) {                     // a pair two panels span: the second panel's share adds
          TW[q] += TSh[q] ? 1 : P.A / Q.length / L0;
          tieLaw(q);
        }
      }
    }
    nPost = nFlr + nTieL; if (nTieL) postLive = 1;
    return made;
  }
  // THE PASS (per substep, inside postLive, only while a tie is live): tension only, the envelope by the peak stretch,
  // unloading along TKu, the damper only while it pulls; past eu over the slack length it TEARS (by strain)
  function tiePass() {
    let w = 0;
    for (let s = 0; s < nTieL; s++) {
      const q = TLIVE[s], a3 = TA[q] * 3, b3 = TB[q] * 3;
      let dx = p[b3]-p[a3], dy = p[b3+1]-p[a3+1], dz = p[b3+2]-p[a3+2];
      const L = hyp3(dx, dy, dz) || 1e-9, Ls = TLs[q];
      let Lp = TLp[q];
      if (L > Lp) { Lp = L; TLp[q] = L; }
      if (Lp > Ls * (1 + TEu[q])) { TT[q] = simT; TF[q] = 0; DMG.tieT++; continue; }   // torn: dropped from the live list
      TLIVE[w++] = q; TF[q] = 0;
      if (L <= Ls) continue;                                                 // slack: the covering bulges
      const ep = Lp - Ls, ey = TFy[q] / TK[q];
      const Fe = ep <= ey ? TK[q] * ep : TFy[q];                             // the envelope at the peak stretch
      let Fb = Fe - TKu[q] * (Lp - L);
      if (Fb <= 0) continue;
      dx /= L; dy /= L; dz /= L;
      Fb += TC[q] * ((v[b3]-v[a3])*dx + (v[b3+1]-v[a3+1])*dy + (v[b3+2]-v[a3+2])*dz);
      if (Fb <= 0) continue;
      if (Fb > TFp[q]) TFp[q] = Fb;
      TF[q] = Fb;
      f[a3]+=Fb*dx; f[a3+1]+=Fb*dy; f[a3+2]+=Fb*dz;
      f[b3]-=Fb*dx; f[b3+1]-=Fb*dy; f[b3+2]-=Fb*dz;
    }
    if (w !== nTieL) { nTieL = w; nPost = nFlr + nTieL; }
  }
  const noseB = new Uint8Array(nb);
  // ---- DMG-D1a MEMBERS (G1810-G1815): the members' own limits, stamped once here (nothing new per substep) ----
  // THE BUILD'S SEED (G1811, G1814): the scatter of a glue line and of a spruce member is the build's own and never
  // changes between runs: an FNV hash of the nodes as built and the member count, then one per member and purpose
  let dmgSeed = 0x811c9dc5 ^ nb;
  if (DMG_ON) for (const nd of def.nodes) for (let k = 0; k < 3; k++) { dmgSeed = Math.imul(dmgSeed ^ (Math.round(nd.p[k] * 1e6) | 0), 16777619) >>> 0; }
  const dmgRnd = (bi, salt) => { let h = Math.imul(dmgSeed ^ Math.imul(bi + 1, 0x9e3779b1), 0x85ebca6b) ^ Math.imul(salt, 0xc2b2ae35);
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d); h = Math.imul(h ^ (h >>> 15), 0x846ca68b); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  // G1812 (§4.1): A MEMBER IN COMPRESSION BUCKLES BEFORE IT CRUSHES once it is slender: Fc = min(cy A, pi^2 E I / L^2),
  // pinned (K = 1), E the material's own (GEN_MATERIALS phys), I a thin tube's of the member's own A at D / wall =
  // GEN_CRASH_TUBE_DT (the bend's section, G1471): A = pi D t, so I = pi D^3 t / 8 = A D^2 / 8 with D^2 = DT A / pi. A
  // 0.7 m 1" x 0.035" 4130 tube buckles at ~0.75 of its crush force; the long ones far lower. ONLY WHERE THE MEMBER IS A
  // TUBE: the welded / bolted truss of a tube row (4130, 6061: the lattice's fuselage members are its longerons,
  // posts and diagonals), the engine bearer (4130 on every aeroplane), the cabane and interplane struts. Measured
  // otherwise: the tail truss's root members (1.3-1.6 m stand-ins for the stab's attach), the strut fan's hidden
  // members (to 5.8 m: the lumped stand-in for a spar box) and the monocoque's members (a skin-stringer panel, not a
  // tube - §6.4) read 2-7x a thin tube's Euler load in a FAR 23.473 drop and at 5.7 g on the bench. NOT THE DRAWN
  // LIFT STRUTS EITHER: in the lattice they work in COMPRESSION at positive g (the metal Cessna's 21-28 kN at 5.7 g on
  // the bench, 15-21 kN in a flown 5.25 g pull; the Cub's front strut 1.2 kN at 4 g) - the boxed outer panel's upper
  // caps push the crank's upper nodes inboard and the hidden lower chord is the tension member (G140: "the strut is
  // the lower chord") - and a thin tube of their A (79-204 mm2, 2.6-4 m) buckles at 0.9-5 kN: the Cessna's struts
  // kinked at 2.7 g in flight. A real strut's compression case (negative g, a jury strut, a streamline section) is the
  // certificate's, DMG-D2. Not a wire (no compression), not the gear (its limits are the gear bracket's, DMG-D2b: a
  // leg is a spring standing for a whole leg)
  // G1811 (§7.2): THE SEAMS. A FITTING (a bolt or a lug in shear) is brittle: it breaks at its strength with no set,
  // Fu = 1.15 x its member's physics Fu (FAR 23.625's fitting factor; DMG-D2 replaces it with the certificate's); in
  // compression the member it ends is what buckles. A RIVET line's joint efficiency ~0.7 of the sheet's Fu, a short
  // plastic travel (2 %); a BOND (a glue line, a composite skin joint) brittle at 0.6-0.8 of its member's Fu, the
  // glue's quality a seeded scatter; an OPENING's frame takes a stress concentration Kt 1.5-2 on Fu (seeded), a short
  // travel if its metal has any. (Summaries' ranges, not certified numbers: §1, §11.2 #7.)
  // G1814 (§7.1 #6): SPRUCE IN TENSION does not snap clean: +-15 % seeded strength (grain, knots), then it breaks in
  // 2 or 3 stages (seeded): it cracks to 60 % of its strength, pulls out at that over RAG_SLIP of its length, (to 30 %
  // and pulls out again,) then lets go
  const RAG_SLIP = 0.005;
  // G2361 (DMG-MOUNTRIG): the nose mount's isolators (61_gen_frame parts.dmg.iso)
  const ISO = new Uint8Array(nb);
  if (def.parts && def.parts.dmg && def.parts.dmg.iso) for (const bi of def.parts.dmg.iso) if (bi >= 0 && bi < nb) ISO[bi] = 1;
  // G2367 (DMG-BUNDLE-GREEN): a wing nacelle's fans over its bay (61_gen_frame parts.dmg.lump): lumped stand-ins, no Euler
  const LUMP = new Uint8Array(nb);
  if (def.parts && def.parts.dmg && def.parts.dmg.lump) for (const bi of def.parts.dmg.lump) if (bi >= 0 && bi < nb) LUMP[bi] = 1;
  // G2047 (DMG-COMPOSITE, GEN_CRASH carbon / glass): A LAMINATE BREAKS BRITTLE. Stamped here, nothing new per substep:
  //   - its plain members at a seeded scatter (R.scat, +-: a laminate's strength CoV - CMH-17's B-basis spread), both
  //     ways (CMP marks them: the certificate keeps the scatter upward only, as spruce's);
  //   - its fittings in the laminate round the bolt, at R.fitE of it (Hart-Smith's bolted composite joint);
  //   - bent sideways it cracks at its FRACTURE moment (the thin tube's elastic section, A D / 4: no plastic hinge), or
  //     where its sandwich lets go first - the core in shear, PCORE[bi] = 2 tauC b cC (b = A / 2 tS, the strip of two
  //     skins the member stands for): the transverse load the trunk contact holds it to (beamKink: broken 'core');
  //   - no set: crushed past cy it is broken at once (ecu 0: noteSet still counts the crush's step, on a member already
  //     broken - no laminate member is ever SET and whole), bent past its moment it is cracked (thf 0: beamKink returns
  //     before noteSet). beamYield's own code is left as it was: an untaken branch added there (a return after the kink)
  //     moved the Jodel's 30 m/s trunk 154 -> 204 broken under V8's optimiser (--no-opt: 154 either way) - HANDOVER G2048.
  // Null on a build with no laminate member: every other build's bits are the old ones.
  const CMP = DMG_ON && beams.some(b => b.A > 0 && b.mat && GEN_CRASH[b.mat] && GEN_CRASH[b.mat].scat > 0) ? new Uint8Array(nb) : null;
  const PCORE = CMP ? new Float64Array(nb).fill(Infinity) : null;
  function dmgMember(bi, b, R) {
    const Lb = b.L > 0 ? b.L : 0, ph = typeof GEN_MATERIALS !== 'undefined' && GEN_MATERIALS[b.mat] ? GEN_MATERIALS[b.mat].phys : null;
    const tube = b.cls === 'cabane' || b.cls === 'interplane' || (b.cls === 'fus' && (b.mat === 'tubeFabric' || b.mat === 'aluTube')) || (b.mat === 'softShell' && b.cls !== 'gear');   // (L4: a pole buckles wherever it stands)
    if (tube && !b.tens && !ISO[bi] && !LUMP[bi] && ph && ph.E > 0 && Lb > 0) {   // (G2361: an isolator does not buckle; G2367: nor a lumped fan)
      const fe = Math.PI * Math.PI * ph.E * (b.A * (GEN_CRASH_TUBE_DT * b.A / Math.PI) / 8) / (Lb * Lb);
      if (fe < b.fc0) b.fc0 = fe;
    }
    const fu = R.tu * b.A;
    if (ISO[bi]) { b.fy0 = b.fu; b.etu = 0; }       // G2361: an isolator takes no set - it holds, then tears (its own break)
    if (b.seam === 'fitting') { b.fy0 = b.fu = 1.15 * fu * (R.fitE > 0 ? R.fitE : 1); b.etu = 0; }   // (G2047: a laminate's joint efficiency)
    else if (b.seam === 'rivet') { b.fu = 0.7 * fu; b.fy0 = Math.min(b.fy0, 0.9 * b.fu); b.etu = R.etu > 0 ? Math.min(R.etu, 0.02) : 0; if (!(b.etu > 0)) b.fy0 = b.fu; }
    else if (b.seam === 'bond') { b.fy0 = b.fu = (0.6 + 0.2 * dmgRnd(bi, 1)) * fu; b.etu = 0; }
    else if (b.seam === 'opening') { b.fu = fu / (1.5 + 0.5 * dmgRnd(bi, 2)); b.fy0 = Math.min(b.fy0, 0.9 * b.fu); b.etu = R.etu > 0 ? Math.min(R.etu, 0.02) : 0; if (!(b.etu > 0)) b.fy0 = b.fu; }
    if (b.mat === 'wood' && b.seam !== 'fitting' && b.seam !== 'bond' && !(b.etu > 0)) {
      b.fy0 *= 1 + 0.15 * (2 * dmgRnd(bi, 3) - 1); b.fu = b.fy0;
      b.rgN = dmgRnd(bi, 4) < 0.5 ? 2 : 3;
    }
    if (CMP && R.scat > 0 && b.cls !== 'gear') {
      const Dt = Math.sqrt(GEN_CRASH_TUBE_DT * b.A / Math.PI);
      if (!b.seam) { const sc = 1 + R.scat * (2 * dmgRnd(bi, 5) - 1); b.fy0 *= sc; b.fu = b.fy0; b.fc0 *= sc; CMP[bi] = 1; }
      b.mp = b.fu * Dt / 4;                          // the fracture moment: the elastic section, no hinge
      if (R.tauC > 0 && R.tS > 0) PCORE[bi] = R.tauC * R.cC * b.A / R.tS;
    }
  }
  // G1815 (§4.4): THE BREAK GROUPS (61_gen_frame's table): a member that breaks its group (type 0: bm.grp) takes every
  // member of the group with it, the pair's own links (type 1) included, which break no group themselves
  const DGR = DMG_ON && def.parts && def.parts.dmg ? def.parts.dmg.groups : [];
  const grpOf = new Int32Array(nb).fill(-1), grpAll = DGR.map(G => G.t0.concat(G.t1)), grpDone = new Uint8Array(DGR.length), grpLost = new Float64Array(DGR.length);
  if (DGR.length) for (let bi = 0; bi < nb; bi++) { const g = beams[bi].grp; if (g >= 0 && g < DGR.length) grpOf[bi] = g; }
  // GEAR-FALLS (the user, 4 Nov: "the plane has to behave like it loses a connection, a wheel, a leg"): a wheel's gear joint
  // (<part>:gear - a float's struts are :strut and keep G1894's third): its LOAD members go with the joint, one is enough -
  // gearGrp; its WIRES (vis 'wire': the cross wires, a tailwheel's steering wires) only snap - gearWire; the axle bar
  // (no group of its own, a member of both legs') takes the lower leg - barLegs [the a end's group, the b end's]
  const gearGrp = new Uint8Array(DGR.length), gearWire = new Uint8Array(nb), barLegs = new Map();
  if (DGR.length) {
    const legOf = new Map();
    DGR.forEach((G, g) => { if (!/:gear$/.test(G.key)) return; gearGrp[g] = 1; for (const j of G.t0) if (beams[j].vis !== 'wire') for (const i of [beams[j].a, beams[j].b]) if (!legOf.has(i)) legOf.set(i, g); });
    for (let bi = 0; bi < nb; bi++) { const b = beams[bi]; if (b.cls !== 'gear') continue;
      if (b.vis === 'wire' && grpOf[bi] >= 0 && gearGrp[grpOf[bi]] && /^gear[LR]:/.test(DGR[grpOf[bi]].key)) gearWire[bi] = 1;   // (a main's X wires: a nose gear's 'wire' members carry its load, and kink)
      if (grpOf[bi] < 0 && legOf.has(b.a) && legOf.has(b.b) && legOf.get(b.a) !== legOf.get(b.b)) barLegs.set(bi, [legOf.get(b.a), legOf.get(b.b)]); }
  }
  // G1813 (§4.0): THE KINK FLOOR: a member that KINKED in compression (past ecu) is broken but keeps a compression-only
  // floor at its crushed length (its old k and c, pushing only): the nodes it held apart cannot pass through each
  // other (RoR never lets a crushed member go slack). In tension: nothing. The list is walked after the beam loop only
  // while it is not empty
  const FLR = new Int32Array(nb);
  let nFlr = 0;
  const TETH = DMG_ON && typeof GEN_DMG_TETHER !== 'undefined' && GEN_DMG_TETHER.on !== false;   // G4103 (JOINT-TETHER)
  let tetherTorn = 0; const TTQ = [];   // (G4103: the members whose tethers tore this pass, their groups judged after it)
  // G1898.4 (coordinator, perf): ONE hook in substep() for the floors (D1a) and the limiters (D1b) - set at the frame's
  // start (after armFrame) and on a break, read once a substep; two checks there cost the metal Cessna ~1 %
  let postLive = 0;
  // G1822 (DMG-D1b, §4.6 / §8.1): THE SUPPORT LIMITERS (61_gen_frame's parts.dmg.supp: the nose engine held off the
  // firewall, on the cabin's first ring), with the damage layer on. The mirror of a slack wire (G185): compression only,
  // carrying nothing until its gap closes (L0 the gap short of the length as built, `pre` as a wire's rigging), then
  // the stiffest member's k (and c) at either end - the cabin ring's, as a rule (the engine bearer's held only part of
  // it: the metal Cessna's engine CG node, pinned by a trunk at 30 m/s with the whole cabin behind it, ended 0.28 m
  // past the firewall on the bearer's k, 0.11 m on the ring's); pushing only, its damper never pulls. NOT MEMBERS:
  // first written as members in the beam loop (`(b.supp && L >= b.L0) ? 0`, the doc's one line), they cost the stock
  // step 5-7 % with nothing touching (12 more objects of another shape in the hottest loop; the compare itself nothing
  // measurable). So they are walked in their own pass, as the kink floors, and only in a frame ARMED or after a break:
  // a gap closes only once the engine's mount has yielded or broken (slack at 1.07-1.51 of their closing length in
  // the load test to 5.7 g, a flown pull and FAR 23.473's drop - GATE DMGINTEGRITY). They hold nothing (the orphan count,
  // the component test) and no trunk bends them
  const SUP = [];
  if (DMG_ON && def.parts && def.parts.dmg && def.parts.dmg.supp && def.parts.dmg.supp.length) {
    const kN = new Float64Array(n), cN = new Float64Array(n);
    for (const b of beams) for (const i of [b.a, b.b]) { if (b.k > kN[i]) kN[i] = b.k; if (b.c > cN[i]) cN[i] = b.c; }
    for (const S of def.parts.dmg.supp) {
      const A = def.nodes[S.a].p, B = def.nodes[S.b].p;
      SUP.push({ a: S.a, b: S.b, k: Math.max(kN[S.a], kN[S.b]), c: Math.max(cN[S.a], cN[S.b]), L0: Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]) * (1 - S.pre), path: S.path });
    }
  }
  const nSup = SUP.length;
  for (let bi = 0; bi < nb; bi++) { const b = beams[bi]; if (b.cls === 'fus' && def.nodes[b.a].p[0] < -0.05 && def.nodes[b.b].p[0] < -0.05) noseB[bi] = 1; }
  {
    const nodeCl = new Int16Array(n).fill(-1);
    clusters.forEach((C, ci) => { for (const i of C.idx) nodeCl[i] = ci; });
    for (let bi = 0; bi < nb; bi++) {
      const b = beams[bi]; nodeDeg0[b.a]++; nodeDeg0[b.b]++;
      if (nodeCl[b.a] >= 0 && nodeCl[b.a] === nodeCl[b.b]) beamCl[bi] = nodeCl[b.a];
      const R = DMG_ON && b.A > 0 && b.mat ? GEN_CRASH[b.mat] : null;
      b.fy0 = R && R.ty ? R.ty * b.A : Infinity;     // tension yield, N
      b.fu = R && R.tu ? R.tu * b.A : Infinity;      // tension ultimate, N
      b.etu = R ? R.etu : 0;                         // plastic strain at the tensile break
      b.fc0 = R && R.cy ? R.cy * b.A : Infinity;     // compression yield (crush / kink), N
      b.ecu = R ? R.ecu : 0;                         // plastic shortening at the kink
      // BENT SIDEWAYS (a trunk pushes a member at a point along it, which an axial spring cannot feel): the member's
      // plastic moment M_p = sigma x Z_p, Z_p a thin tube's (A D / pi) of D / wall = GEN_CRASH_TUBE_DT and the member's
      // own A; its hinge tears through at GEN_CRASH's fold angle (thf)
      const Dt = R ? Math.sqrt(GEN_CRASH_TUBE_DT * b.A / Math.PI) : 0;
      b.mp = R && R.ty ? R.ty * b.A * Dt / Math.PI : Infinity;
      b.thf = R ? R.thf : 0;
      b.rgN = 0; b.rgS = 0; b.rgD = 0; b.kink = false; b.Lf = 0; b.Ff = 0; b.tt = 0;
      if (R) dmgMember(bi, b, R);                    // G1811-G1814 (DMG-D1a): Euler, the seams, wood's ragged break
      if (PHY && R) { PHY[bi * 4] = b.fy0; PHY[bi * 4 + 1] = b.fu; PHY[bi * 4 + 2] = b.fc0; PHY[bi * 4 + 3] = R.ty * b.A; }
      b.fyM = b.fy0; FY[bi] = b.fy0; FC[bi] = b.fc0; b.ep = 0; b.ec = 0; b.Lr = 0; b.broken = false; b.kB = 0; b.cB = 0; b.yielded = false;
      b.dOn = false; b.dTx = 0; b.dTz = 0; b.dNx = 0; b.dNz = 0; b.dk = 0; b.ks = 0; b.kt = 0.25; b.kt1 = 0.5;
    }
  }
  // ---- DMG-D2a THE CERTIFICATE (G1831; DEFORM §4.3 (c), 66_gen_cert.js): each member anchored to the loads the
  // aeroplane is certified for, the physics (TREE-CRASH's material x section, D1a's seams and Euler) its floor and its
  // ceiling. Stamped here when the def carries a certificate (genCertAttach) or later on a sim that has not yet bent
  // (sim.certStamp: the page's certificate arrives from its worker after the flight has started). Per member (not the
  // gear's: its limits are the gear bracket's, DMG-D2b), F_l its tension / compression envelope at the limit, m the
  // card's margin, kappa the floor (GEN_CERT):
  //   tension, ductile: yield at max(F_l x yTol, kappa x its physics yield), break at max(1.5 F_l m x uMember, kappa x
  //     its physics break), hardening between over a short travel (GEN_CERT.etu: a built-up member, not a coupon);
  //   tension, brittle (spruce, carbon): the break alone, no set (spruce's +-15 % scatter upward only: a certified spar
  //     is at least its certificate), its ragged stages as before;
  //   a JOINT (a seam: a fitting, a rivet line, a glue line, an opening's frame): brittle at max(1.5 F_l m x uFit, kappa
  //     x its physics) - the part comes off as a part at the card's broke-at (GEN_CERT: the fitting factor's reading);
  //   compression: crushes (perfectly plastic, to the kink) at max(1.5 F_l,c m x uMember, kappa x its physics), never
  //     past its physics (Euler and the crush stay the hard ceiling: a slender tube still buckles);
  //   and nothing past its physics either way (a member the certificate asks more of than its section can give is
  //     the bad design the bench finds).
  // Kept apart from the beam objects (no new fields on them: the beam loop's hidden class): the physics in PHY.
  function certStamp(Cc) {
    if (!PHY || !Cc || !Cc.Ft || Cc.Ft.length !== nb || DMG.yields || DMG.breaks || DMG.dents || peakOn) return false;
    const K = typeof GEN_CERT !== 'undefined' ? GEN_CERT : null; if (!K) return false;
    // G1895 (DMG-TUNE): the floor per role - the wing at kappa (the card's), the rest at GEN_CERT_FLOOR.body (66_gen_cert)
    const m = K.m, kapW = K.kappa, kapB = typeof GEN_CERT_FLOOR !== 'undefined' ? GEN_CERT_FLOOR.body : K.kappa;
    let kap = kapW;
    const cap = (x, ph) => Math.min(Math.max(x, kap * ph), ph);
    for (let bi = 0; bi < nb; bi++) {
      const b = beams[bi], fyP = PHY[bi * 4], fuP = PHY[bi * 4 + 1], fcP = PHY[bi * 4 + 2];
      if (!(fyP < Infinity) || CERT_ENG[bi]) continue;
      if (b.cls === 'gear') { if (CERT_GEAR[bi] && K.leg) gearStamp(bi, b, Cc.Ft[bi], Cc.Fc[bi], m, K); continue; }
      const Ft = Cc.Ft[bi], Fc = Cc.Fc[bi], fit = !!b.seam;   // a joint: a fitting, a rivet line, a glue line, an opening (§7.2)
      kap = CERT_WING[bi] ? kapW : kapB;
      KAP[bi] = kap;
      const brittle = fit || !(b.etu > 0);
      const scat = (b.rgN || (CMP && CMP[bi])) && PHY[bi * 4 + 3] > 0 ? Math.max(1, fyP / PHY[bi * 4 + 3]) : 1;
      b.fu = cap(1.5 * m * Ft * (fit ? K.uFit : K.uMember) * scat, fuP);
      b.fy0 = brittle ? b.fu : Math.min(cap(Ft * K.yTol, fyP), b.fu);
      if (!brittle && !(b.fu > b.fy0)) b.fu = b.fy0 * (1 + 1e-6);
      if (!brittle && K.etu > 0 && b.etu > K.etu) b.etu = K.etu;
      if (!b.tens) b.fc0 = cap(1.5 * m * Fc * K.uMember, fcP);
      b.fyM = b.fy0; FY[bi] = b.fy0; FC[bi] = b.fc0;
    }
    CERT = Cc;
    return true;
  }
  // G1835 (DMG-D2b): THE GEAR BRACKET (DEFORM §7.3). The gear is calibrated by the gear's own cases (66_gen_cert: the
  // drop at the limit sink in the attitudes 23.479-23.483 ask for, the side, braked, tailwheel and nosewheel loads,
  // the taxi over the roughest ground, the water loads), not by the flight's. Every gear member that is a JOINT (D1a's
  // fittings: the members from the axle, the tailwheel, the nosewheel or a float to the body - in the lattice ALL of
  // them carry the gear's load together: the near-vertical snap-blocker and the braces take a landing's push, the
  // cross wires a side load; the member drawn as the spring carries no more than they do) and every pair's own link
  // (the axle bar, the floats' spreaders) is stamped from its envelope F_l, both ways:
  //   IN COMPRESSION the gear GIVES (a wheel's leg, its braces, the nose fork): no set to the limit - it yields where a
  //     section sized for the ultimate yields, 1.5 F_l,c x the steel's ty / tu (GEN_CERT.leg.yUlt: 1.18 for 4130), the
  //     gear on every aeroplane being steel, an oleo or a bungee's steel vee - then it crushes at that load over its
  //     archetype's TRAVEL (GEN_CERT.leg: a spring-steel leg spreads a long way, an oleo bottoms and bends, a bungee's
  //     lug hardly gives) and past it kinks - its group lets go, the gear is off;
  //     a float's struts and spreaders are a truss with no spring: they crush at the ultimate (D2a's rule);
  //   IN TENSION it is the LUG: brittle at the joint's ultimate, 1.5 F_l,t m (dm13) - a side load past 23.485's (the
  //     ground loop), a float's bow digging in, pull a fitting apart;
  //   the floor is a share of the aeroplane's weight (GEN_CERT.leg.floorW: every gear joint holds at least that at its
  //     limit), NOT D1a's kappa x its physics: a gear member's billed tube (137-214 kN on the metal Cessna) is the
  //     gear class's stand-in, ten times what its gear carries, and its floor kept the gear from ever giving.
  // A float's own hull truss (inside its rigid cluster: the shell, D3's part) keeps D1a's physics.
  // THE ENGINE'S OWN BODY (G1836, dm14): a member with both ends on one engine's nodes (ENG / CGE: the propeller's
  // flange pair, the CG locators between the flange and the engine's centre of mass) is the crankcase, not the mount:
  // no certified case loads it (the static cases never; the dynamic ones only as the engine rings on its mount), so
  // its certified yield sat on that ringing - the Cessna on floats' circuit read 0.98 of it after its water
  // touchdown. It keeps its physics; the MOUNT (the bearer and its bolts to the firewall, D1a's fittings) is what the
  // certificate stamps and what lets go.
  const CERT_GEAR = new Uint8Array(nb), CERT_ENG = new Uint8Array(nb), CERT_FLT = new Uint8Array(nb), CERT_WING = new Uint8Array(nb);
  const KAP = PHY ? new Float64Array(nb) : null;   // G1895: the floor each member was stamped with (sim.damageCaps().KAP)
  // G1895 (DMG-TUNE): THE WING'S LOAD PATH (GEN_CERT_FLOOR): a member with both ends on a wing, a wing's joint (its
  // root, strut and interplane groups) and their links (the carry-through) - the card's; the rest is the body's floor
  if (PHY && def.parts && def.parts.dmg) {
    const PT = def.parts.dmg.part || [], wg = p => typeof p === 'string' && p.slice(0, 4) === 'wing';
    for (let bi = 0; bi < nb; bi++) { const b = beams[bi]; if (wg(PT[b.a]) && wg(PT[b.b])) CERT_WING[bi] = 1; }
    for (const G of DGR) if (wg(G.part)) { for (const j of G.t0) CERT_WING[j] = 1; for (const j of G.t1) CERT_WING[j] = 1; }
  }
  let CERT_NOSE = -1, CERT_ARCH = 'bungee', CERT_W = 0;
  if (PHY) {
    for (const G of DGR) for (const j of G.t1) CERT_GEAR[j] = 1;
    const isEng = i => /^(ENG|CGE)/.test(def.nodes[i].tag || ''), isFlt = i => /^FL[KD]/.test(def.nodes[i].tag || '');
    for (let bi = 0; bi < nb; bi++) { const b = beams[bi];
      if (b.cls === 'gear' && b.seam) CERT_GEAR[bi] = 1;
      if (b.cls !== 'gear') CERT_GEAR[bi] = 0;
      if (CERT_GEAR[bi] && (isFlt(b.a) || isFlt(b.b))) CERT_FLT[bi] = 1;
      if (isEng(b.a) && isEng(b.b)) CERT_ENG[bi] = 1; }
    const R = def.refs || {}, tw = R.tw != null && R.tw >= 0 ? R.tw : -1, Mn = R.mains || [];
    const xm = Mn.length ? Mn.reduce((a, i) => a + def.nodes[i].p[0], 0) / Mn.length : 0;
    if (tw >= 0 && def.nodes[tw].p[0] < xm) CERT_NOSE = tw;
    CERT_ARCH = (def.spec && def.spec.gear && def.spec.gear.suspension) || 'bungee';
    for (const nd of def.nodes) CERT_W += nd.m * 9.81;
  }
  function gearStamp(bi, b, Ft, Fc, m, K) {
    const G = K.leg, Fw = G.floorW * CERT_W, ft = Math.max(Ft, Fw), fc = Math.max(Fc, Fw);
    // (WILGA-GEAR: a trailing-link leg's members are a steel leg and a forged arm behind an oleo - the oleo's travel)
    const A = CERT_NOSE >= 0 && (b.a === CERT_NOSE || b.b === CERT_NOSE) ? G.nose : (G[CERT_ARCH] || (CERT_ARCH === 'lever' ? G.oleo : G.bungee));
    b.fu = 1.5 * m * ft * K.uFit; b.fy0 = b.fu; b.etu = 0;
    if (!b.tens) {
      if (CERT_FLT[bi]) b.fc0 = 1.5 * m * fc * K.uMember;
      else { b.fc0 = fc * Math.max(G.yTol, G.yUlt); b.ecu = A.travel; }
    }
    b.fyM = b.fy0; FY[bi] = b.fy0; FC[bi] = b.fc0;
  }
  let CERT = null, peakOn = false;
  if (PHY && def.cert) certStamp(def.cert);
  // THE PROBE (params.damageProbe, GATE TREECRASH and its evidence only): nothing yields; every member's peak force
  // over its yield, per substep, tension and compression (the limits read 0 so every beam takes the branch)
  const PEAK = P_.damageProbe ? { t: new Float64Array(nb), c: new Float64Array(nb) } : null;
  if (PEAK) beams.forEach((b, bi) => { b.fyP = b.fy0; b.fcP = b.fc0; b.fy0 = 0; b.fyM = 0; FY[bi] = 0; b.fc0 = 0; FC[bi] = 0; b.mp = Infinity; });
  peakOn = !!PEAK;   // (G1831: a probed sim's limits are its readout; no later stamp)
  let clDirty = false;
  DMG.cl = []; DMG.firstCl = null;   // G1840 (DMG-D3): the cluster cuts parted, in order
  // DMG-D4b (train 41; the user: "it hilariously certifies a crashed plane... that rule really has to account for aircraft
  // integrity"): THE AEROPLANE'S INTEGRITY, ONE FIELD the flight certificate and the career read. damaged: a primary member
  // broken (the nose crushed round a trunk is a dent - G1470's noseB - not a break) or a part parted (a cluster cut, G1840);
  // a set within the envelope, a dent: not damaged; NOSE-STRIKE (9 Nov, the user): a prop strike alone IS damaged (the prop
  // repaired or inspected, a teardown owed: Lycoming SB 533). broken: the primary members broken; separated: the
  // parts parted (their tags); why: the first, in plain words (the card's). Non-enumerable: the damage object's copies and
  // hashes see nothing new. Under the physics worker the worker publishes it (sim_host meta.struct) and the page's mirror
  // reads it there (sim_link) - the page's own core is never stepped (its damage() holds no break at all)
  const STRUCT_WORDS = { gear: 'the landing gear', wing: 'a wing', tail: 'the tail', fin: 'the tail', fus: 'the fuselage', boom: 'the tail boom',
                         cabane: 'a wing strut', interplane: 'a wing strut', wire: 'a bracing wire', float: 'a float', rod: 'a strut', bridge: 'a float' };
  // G3463 (BELLY-POD-2): with a pod, its verdict rides here too (60d genPodDamage: scuffed / ground / holed / crushed /
  // torn off, and its freight safe / at risk / lost) once the pod has touched or let go - a holed, crushed or torn pod
  // is damage, its words the card's when its members are the first that broke (they are gear-class: "the landing gear
  // broke" would be a lie). No pod: the record as it was, to the field.
  const PODM = PODS !== null ? new Set(def.parts.podFrame.hangers.concat(def.parts.podFrame.braces)) : null;
  // (the verdict kept until the scrape, the breaks or the sets move: the host reads this record every frame, and a pod
  // at rest after its slide must cost nothing there)
  let podC = null, podCn = -1, podCb = -1, podCy = -1;
  Object.defineProperty(DMG, 'structural', { configurable: true, enumerable: false, get: () => {
    const separated = DMG.cl.map(c => c.tag), broken = DMG.primary;
    const fp = DMG.firstPrimary;
    if (PODS !== null && typeof genPodDamage === 'function' && (DMG.pod.tFirst >= 0 || DMG.breaks > 0)) {
      if (podC === null || podCn !== DMG.pod.n || podCb !== DMG.breaks || podCy !== DMG.yields) { podC = genPodDamage(def, DMG); podCn = DMG.pod.n; podCb = DMG.breaks; podCy = DMG.yields; }
      const pod = podC, podBad = pod.state === 'holed' || pod.state === 'crushed' || pod.state === 'torn off';
      const damaged = broken > 0 || separated.length > 0 || DMG.wires > 0 || DMG.propStrike || podBad;
      return { damaged, broken, separated, pod,
               why: !damaged ? null : (podBad && (!fp || PODM.has(fp.beam))) ? pod.say : fp ? (STRUCT_WORDS[fp.cls] || 'the structure') + ' broke' : separated.length ? 'a part came off' : DMG.wires > 0 ? 'a bracing wire snapped' : 'the propeller struck: a teardown before the next flight' };
    }
    const damaged = broken > 0 || separated.length > 0 || DMG.wires > 0 || DMG.propStrike;
    return { damaged, broken, separated, why: !damaged ? null : fp ? (STRUCT_WORDS[fp.cls] || 'the structure') + ' broke' : separated.length ? 'a part came off' : DMG.wires > 0 ? 'a bracing wire snapped' : 'the propeller struck: a teardown before the next flight' };
  } });
  // ---- DMG-D3 CLUSTERS (G1840-G1842): A CLUSTER IS ONE BREAKABLE PART (DEFORM-AND-BREAK §4.7 (i)) ----
  // A shape-matched cluster (the fin, the rod, a twin boom, a float) holds its shape by projection, so the members
  // inside it carry almost nothing and no member limit can see what it carries. It is judged as what it stands for: a
  // part with a ROOT SECTION, the same section whose EI / GJ set its omega and its twist (61_gen_frame `dmg`), and that
  // part's root attachment is a FITTING GROUP (DMG-D1a's): it breaks as D1a breaks a fitting, at CL_FIT (1.15, FAR
  // 23.625) x the section's ULTIMATE capacity at the material's own stresses (GEN_CRASH tu; shear tu / sqrt 3) - the
  // section fully plastic where the material is ductile (a thin tube's Z_p = 4/pi x its I / c), its extreme fibre where
  // it is brittle (spruce, carbon: tu = ty). Its first-yield moment (ty I / c) is reported beside it (clusterCuts' yb,
  // yt) - the census's 'yield' (G1843: why not the break limit, HANDOVER):
  //   'caps'  the fin: two caps of Acap, d apart (its EI) on its front and rear root posts, s apart. Bending about the
  //           chord (a side load) f Acap d; in its own plane f Acap s; torque (the posts' shear couple) f/sqrt3 Acap s
  //   'tube'  the rod: f EI / (E r) both ways (x 4/pi ductile), f/sqrt3 GJ / (G r), G = E / 2.6 (the twist's own G)
  //   'oval'  a twin boom: its oval's EI each way over its semi-axis; f/sqrt3 GJ / (G r_mean)
  //   'bolts' a rigid float (G790's: BeamNG's 'prop'): its attachment - the struts and spreader bars ending on it - read
  //           as a bolt group of the members' own break forces (D1a's b.fu: a fitting's 1.15 tu A): about each axis the
  //           group's polar sum(F rho^2) over the farthest member's rho
  // THE ROOT LOAD is the reaction the rest of the aeroplane puts on the part across the cut, from the forces ACROSS it:
  // the members joining the part to its root (their force this substep), plus - where the cluster spans the cut (the
  // fin's cluster holds its post, the rod's its bulkhead ring) - the projection's own correction on the part's nodes
  // (m al e / dt^2: the force that held it to the rest) and the twist constraint's turn of a ring across the cut. The
  // moment about the root's centroid, split into the torque about the part's axis and the two bending components.
  // Past either limit the part's ROOT ATTACHMENT GROUP breaks (DMG-D1a's group: the fin comes off, the float's struts
  // let go, the boom off its wing bay; the rod has no group - its root bay's members break) and the part comes off as
  // a RIGID BODY: its cluster is re-formed on the part's own nodes (the root's dropped), rest re-taken.
  // G1842: a rod / boom tube also has its MID-SPAN STATION (61_gen_frame dmgStation): the same cut one bay aft of ring
  // k, at the splice's efficiency (eta 0.7) - past it the tube splits into two rigid halves (the bay's members break).
  // G1841: the TWIST CONSTRAINT's own torque per bay (G350: I_red phi / dt^2, which is GJ / L x the excess twist below
  // the cap) against the tube's torque limit (the station's bay at eta): past it the tube tears there (BeamNG's
  // torsionbar strength, N.m) - the cluster splits at that bay (the root bay of the rod is its root).
  // THE COST: measured on the LAST substep of every frame (one pass over the cut members and the cluster's nodes: the
  // quiet path's one per frame, as armFrame's beam pass) and every substep of a frame ARMED (armFrame; a cut past half
  // its limit arms the next frame). Read-only: nothing it computes moves a node. Off (params.damage) it does not exist.
  const CUTS = [], clQ = [], nCl0 = clusters.length, beamCl0 = beamCl.slice();
  const cutOf = new Int32Array(nb);            // an in-cluster member of a root / station cut: the cut + 1
  const CL_FIT = 1.15, SQ3 = Math.sqrt(3);
  let clMs = false, clArm = false, clGuard = -1;
  const nodeSet = a => { const S = new Uint8Array(n); for (const i of a) S[i] = 1; return S; };
  // the members across a cut: one end in P, the other in R (R null: anywhere outside P); xs +1 when P holds end a
  function cutMembers(inP, inR) {
    const X = [], xs = [];
    for (let bi = 0; bi < nb; bi++) {
      const b = beams[bi], pa = inP[b.a], pb = inP[b.b];
      if (pa === pb) continue;
      const o = pa ? b.b : b.a;
      if (inR && !inR[o]) continue;
      X.push(bi); xs.push(pa ? 1 : -1);
    }
    return { X: Int32Array.from(X), xs: Int8Array.from(xs) };
  }
  // the nodes of a tube cluster aft of its bay k (ring k to k + 1): the rings after it and the cluster's other nodes
  // past the bay's middle along the tube (the rod's tail post; a boom's wing-bay nodes stay forward)
  function aftOf(C, S, k) {
    const R0 = C.rings0, ax = def.nodes[S.ax[1]].p, a0 = def.nodes[S.ax[0]].p;
    let ux = ax[0] - a0[0], uy = ax[1] - a0[1], uz = ax[2] - a0[2]; const ul = hyp3(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
    const cen = r => { let s = 0; for (const i of r) { const q = def.nodes[i].p; s += q[0] * ux + q[1] * uy + q[2] * uz; } return s / r.length; };
    const sMid = 0.5 * (cen(R0[k]) + cen(R0[k + 1])), inRing = new Uint8Array(n), A = [];
    for (const r of R0) for (const i of r) inRing[i] = 1;
    for (let j = k + 1; j < R0.length; j++) for (const i of R0[j]) A.push(i);
    for (const i of C.idx0) if (!inRing[i]) { const q = def.nodes[i].p; if (q[0] * ux + q[1] * uy + q[2] * uz > sMid) A.push(i); }
    return A;
  }
  function addCut(ci, kind, P, inR, lim, ref, S, bay) {
    const inP = nodeSet(P), { X, xs } = cutMembers(inP, inR), C = clusters[ci];
    // the group the root attachment is (the most common among its members): its break takes the part off whole
    let grp = -1;
    if (kind === 'root') { const cnt = {}; for (const x of X) { const g = grpOf[x]; if (g >= 0) cnt[g] = (cnt[g] || 0) + 1; }
      for (const g in cnt) if (grp < 0 || cnt[g] > cnt[grp]) grp = +g; }
    let span = false; for (const i of C.idx0) if (!inP[i]) { span = true; break; }
    const cut = { cl: ci, kind, P, inP, X, xs, grp, span, bay, ref: ref.nodes, refW: ref.w, ax: S.ax, lat: S.lat,
                  Mu: lim.Mu, Mv: lim.Mv, T: lim.T, yb: lim.yb || 1, yt: lim.yt || 1, aF: new Float64Array(3), aM: new Float64Array(3),
                  done: false, rb: 0, rt: 0, Mb: 0, Tq: 0, pk: 0, pkB: 0, pkT: 0 };
    CUTS.push(cut);
    const k = CUTS.length - 1;
    if (kind !== 'bay') for (const x of X) if (beamCl[x] >= 0) cutOf[x] = k + 1;
    C.cuts.push(k);
    return k;
  }
  if (DMG_ON) clusters.forEach((C, ci) => {
    const S = def.clusters[ci] && def.clusters[ci].dmg;
    C.idx0 = C.idx; C.q0 = C.q; C.rings0 = C.rings; C.rk0 = C.rings.map((r, j) => j); C.rk = C.rk0;
    C.cuts = []; C.nm = null; C.ms = false; C.twL0 = null; C.twPk = 0; C.twR = 0;
    if (!S || !S.ax || !S.lat) return;
    const Rw = S.mat ? GEN_CRASH[S.mat] : null, ty = Rw && Rw.ty, G = S.E / 2.6;
    // the break stress (the fitting's factor on the ultimate) and the section's shape factor (plastic where ductile);
    // yb / yt: the first-yield moment and torque over the break limits (reported)
    const fu = Rw && Rw.tu ? CL_FIT * Rw.tu : 0, sh = Rw && Rw.etu > 0 ? 4 / Math.PI : 1;
    let lim = null;
    if (S.kind === 'caps' && fu) {
      const s = hyp3(def.nodes[S.lat[1]].p[0] - def.nodes[S.lat[0]].p[0], def.nodes[S.lat[1]].p[1] - def.nodes[S.lat[0]].p[1], def.nodes[S.lat[1]].p[2] - def.nodes[S.lat[0]].p[2]);
      lim = { Mu: fu * S.Acap * S.d, Mv: fu * S.Acap * s, T: fu / SQ3 * S.Acap * s, yb: ty / fu, yt: ty / fu };
    } else if (S.kind === 'tube' && fu) {
      const Mb = fu * sh * S.EI / (S.E * S.r);
      lim = { Mu: Mb, Mv: Mb, T: fu / SQ3 * S.GJ / (G * S.r), yb: ty / (fu * sh), yt: ty / fu };
    } else if (S.kind === 'oval' && fu) {
      // G2640: a thin SKIN fails by local buckling long before its material's ultimate (S.sigB, 61_gen_frame's SHELL:
      // ~0.3 E t / R); absent (the twin boom's tube) the material's, as ever
      const fb = S.sigB > 0 ? Math.min(fu, S.sigB) : fu, sb = S.sigB > 0 && S.sigB < fu ? 1 : sh;
      lim = { Mu: fb * sb * S.EIv / (S.E * S.cv), Mv: fb * sb * S.EIl / (S.E * S.cl), T: fb / SQ3 * S.GJ / (G * S.rT), yb: Math.min(1, ty / (fb * sb)), yt: Math.min(1, ty / fb) };
    }
    const inR = S.root ? nodeSet(S.root) : null;
    if (S.kind === 'bolts') {
      // the attachment as a bolt group: the members ending on the part, at their own A and yield, about the keel (a),
      // the deck's beam (u) and the normal (v), round the group's centroid - the rest pose as built
      const inP = nodeSet(S.part), { X, xs } = cutMembers(inP, null), pts = [];
      X.forEach((x, j) => { const b = beams[x]; if (!(b.A > 0) || !(b.fu > 0) || !Number.isFinite(b.fu)) return;
        pts.push({ i: xs[j] > 0 ? b.a : b.b, A: b.A, ty: b.fu / b.A, y: (PEAK ? b.fyP : b.fy0) / b.fu }); });
      if (pts.length < 3) return;
      const pn = i => def.nodes[i].p, A0 = pn(S.ax[0]), A1 = pn(S.ax[1]), L0 = pn(S.lat[0]), L1 = pn(S.lat[1]);
      let a = [A1[0] - A0[0], A1[1] - A0[1], A1[2] - A0[2]], la = hyp3(a[0], a[1], a[2]); a = a.map(x => x / la);
      let u = [L1[0] - L0[0], L1[1] - L0[1], L1[2] - L0[2]]; const du = u[0] * a[0] + u[1] * a[1] + u[2] * a[2];
      u = [u[0] - du * a[0], u[1] - du * a[1], u[2] - du * a[2]]; const lu = hyp3(u[0], u[1], u[2]); u = u.map(x => x / lu);
      const v = [a[1] * u[2] - a[2] * u[1], a[2] * u[0] - a[0] * u[2], a[0] * u[1] - a[1] * u[0]];
      let W = 0; const c = [0, 0, 0];
      for (const q of pts) { const P = pn(q.i); W += q.A; for (let j = 0; j < 3; j++) c[j] += q.A * P[j]; }
      for (let j = 0; j < 3; j++) c[j] /= W;
      const polar = (e, sh) => { let I = 0; const rho = pts.map(q => { const P = pn(q.i), d = [P[0] - c[0], P[1] - c[1], P[2] - c[2]], de = d[0] * e[0] + d[1] * e[1] + d[2] * e[2];
          return hyp3(d[0] - de * e[0], d[1] - de * e[1], d[2] - de * e[2]); });
        pts.forEach((q, j) => { I += q.A * rho[j] * rho[j]; });
        let L = Infinity; pts.forEach((q, j) => { if (rho[j] > 1e-6) L = Math.min(L, q.ty * sh * I / rho[j]); }); return L; };
      const yr = Math.min(...pts.map(q => q.y));
      // G2369 (DMG-BUNDLE-GREEN): the twist about the keel at the members' AXIAL strength, as the bending - a float hangs on
      // struts and spreaders whose ends are lugs (the gear bracket stamps them so: brittle at 1.5 F_l,t m), and a turn
      // about its keel loads them along their own axes at their lever arms, not as bolts in a shear plane (the von Mises
      // tu / sqrt 3 G1840 took). On the certificate's struts that shear factor left the root sqrt 3 under what they hold
      // together: the twin's floats twisted off at 0.94 of it in the certificate's OWN float drop (3.05 m/s; a member there
      // sits at most 1 / 1.5 m = 0.63), and in 23.727's 1.2 x reserve drop at 1.15 - both at once, the aeroplane on its hull
      lim = { Mu: polar(u, 1), Mv: polar(v, 1), T: polar(a, 1), yb: yr, yt: yr };
      addCut(ci, 'root', S.part, null, lim, { nodes: Int32Array.from(pts.map(q => q.i)), w: Float64Array.from(pts.map(q => q.A)) }, S, -1);
      return;
    }
    if (!lim) return;
    const refN = S.ref || S.root, ones = n0 => Float64Array.from(n0.map(() => 1));
    // the root: the rod's root ring is its first ring (its bay 0 is the root's), a boom's root its wing bay
    const r0 = C.rings0.length && S.root ? C.rings0[0].every(i => inR[i]) : false;
    addCut(ci, 'root', S.part, inR, lim, { nodes: Int32Array.from(refN), w: ones(refN) }, S, r0 ? 0 : -1);
    if (S.station >= 0 && S.station + 1 < C.rings0.length) {
      const k = S.station, P = aftOf(C, S, k), inA = nodeSet(P), R2 = [];
      for (const i of C.idx0) if (!inA[i]) R2.push(i);
      addCut(ci, 'station', P, nodeSet(R2), { Mu: S.eta * lim.Mu, Mv: S.eta * lim.Mv, T: S.eta * lim.T, yb: lim.yb, yt: lim.yt },
             { nodes: Int32Array.from(C.rings0[k]), w: ones(Array.from(C.rings0[k])) }, S, k);
    }
    // G1841: the twist constraint's torque limit per bay (the station's bay at the splice's eta)
    if (C.rings0.length >= 2 && C.gj > 0) C.twL0 = C.rings0.slice(1).map((r, k) => (k === S.station ? S.eta : 1) * lim.T);
    C.dmgS = S;
  });
  // the per-node mask of the cuts a cluster's projection reports to (bit j: its cut j's part, where the cluster spans it)
  function clMask(C) {
    C.nm = null;
    for (let j = 0; j < C.cuts.length; j++) { const ct = CUTS[C.cuts[j]]; if (ct.done || !ct.span || ct.kind === 'bay') continue;
      if (!C.nm) C.nm = new Uint8Array(n);
      for (const i of C.idx) if (ct.inP[i]) C.nm[i] |= 1 << j; }
  }
  for (const C of clusters) if (C.cuts && C.cuts.length) clMask(C);
  const nCut0 = CUTS.length;
  // a root cut's group (a float's struts are outside its cluster: the group breaking member by member parts the cut too)
  const grpCut = new Int32Array(DGR.length).fill(-1);
  for (let k = 0; k < nCut0; k++) if (CUTS[k].kind === 'root' && CUTS[k].grp >= 0) grpCut[CUTS[k].grp] = k;
  if (PEAK) { PEAK.cl = new Float64Array(nCut0 * 2); PEAK.tw = new Float64Array(nCl0); }
  // a force on a node of a cut's part (the projection's, the twist's): to every cut of the cluster whose part holds it
  function clAcc(C, bm, i3, fx, fy, fz) {
    const x = p[i3], y = p[i3+1], z = p[i3+2];
    for (let j = 0; bm; j++, bm >>= 1) if (bm & 1) {
      const ct = CUTS[C.cuts[j]], F = ct.aF, M = ct.aM;
      F[0] += fx; F[1] += fy; F[2] += fz;
      M[0] += y * fz - z * fy; M[1] += z * fx - x * fz; M[2] += x * fy - y * fx;
    }
  }
  // (before a measured substep: the state its beam loop reads) the members across each live cut: their force on the part
  function cutX() {
    for (const C of clusters) if (C.cuts) C.ms = !C.off && (C.nm !== null || C.twL0 !== null);
    for (let k = 0; k < CUTS.length; k++) {
      const ct = CUTS[k];
      if (ct.done || ct.kind === 'bay' || clusters[ct.cl].off) continue;
      const F = ct.aF, M = ct.aM;
      F[0] = F[1] = F[2] = 0; M[0] = M[1] = M[2] = 0;
      for (let j = 0; j < ct.X.length; j++) {
        const b = beams[ct.X[j]], a3 = b.a*3, b3 = b.b*3;
        let dx = p[b3]-p[a3], dy = p[b3+1]-p[a3+1], dz = p[b3+2]-p[a3+2];
        const L = hyp3(dx, dy, dz) || 1e-9; dx /= L; dy /= L; dz /= L;
        const vrel = (v[b3]-v[a3])*dx + (v[b3+1]-v[a3+1])*dy + (v[b3+2]-v[a3+2])*dz;
        const Fb = (b.tens && L <= b.L0) ? 0 : b.k * (L - b.L0) + b.c * vrel;
        const s = ct.xs[j] > 0 ? Fb : -Fb, i3 = ct.xs[j] > 0 ? a3 : b3;
        const fx = s * dx, fy = s * dy, fz = s * dz, x = p[i3], y = p[i3+1], z = p[i3+2];
        F[0] += fx; F[1] += fy; F[2] += fz;
        M[0] += y * fz - z * fy; M[1] += z * fx - x * fz; M[2] += x * fy - y * fx;
      }
    }
  }
  // (after a measured substep: its projection has reported) every live cut's moment and torque against its limits
  const _ca = [0, 0, 0], _cu = [0, 0, 0];
  function clCuts() {
    let arm = false;
    for (let k = 0; k < CUTS.length; k++) {
      const ct = CUTS[k];
      if (ct.done || ct.kind === 'bay' || clusters[ct.cl].off) continue;
      let W = 0, cx = 0, cy = 0, cz = 0;
      for (let j = 0; j < ct.ref.length; j++) { const i3 = ct.ref[j] * 3, w = ct.refW[j]; cx += w * p[i3]; cy += w * p[i3+1]; cz += w * p[i3+2]; W += w; }
      cx /= W; cy /= W; cz /= W;
      const F = ct.aF, M = ct.aM;
      const mx = M[0] - (cy * F[2] - cz * F[1]), my = M[1] - (cz * F[0] - cx * F[2]), mz = M[2] - (cx * F[1] - cy * F[0]);
      const a0 = ct.ax[0] * 3, a1 = ct.ax[1] * 3, l0 = ct.lat[0] * 3, l1 = ct.lat[1] * 3;
      let ax = p[a1] - p[a0], ay = p[a1+1] - p[a0+1], az = p[a1+2] - p[a0+2]; const al = hyp3(ax, ay, az) || 1; ax /= al; ay /= al; az /= al;
      let ux = p[l1] - p[l0], uy = p[l1+1] - p[l0+1], uz = p[l1+2] - p[l0+2]; const du = ux * ax + uy * ay + uz * az;
      ux -= du * ax; uy -= du * ay; uz -= du * az; const ul = hyp3(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
      const vx = ay * uz - az * uy, vy = az * ux - ax * uz, vz = ax * uy - ay * ux;
      const Tq = mx * ax + my * ay + mz * az, Mu = mx * ux + my * uy + mz * uz, Mv = mx * vx + my * vy + mz * vz;
      const rb = Math.hypot(Mu / ct.Mu, Mv / ct.Mv), rt = Math.abs(Tq) / ct.T;
      ct.rb = rb; ct.rt = rt; ct.Mb = Math.hypot(Mu, Mv); ct.Tq = Tq;
      if (rb > ct.pkB) ct.pkB = rb; if (rt > ct.pkT) ct.pkT = rt;
      const r = rb > rt ? rb : rt;
      if (r > ct.pk) ct.pk = r;
      if (r > ARM_FRAC) arm = true;
      if (PEAK) { if (k < nCut0) { if (rb > PEAK.cl[k*2]) PEAK.cl[k*2] = rb; if (rt > PEAK.cl[k*2+1]) PEAK.cl[k*2+1] = rt; } }
      else if (r >= 1) cutPart(k, rb >= rt ? 'bend' : 'twist', r);
    }
    for (let ci = 0; ci < clusters.length; ci++) { const C = clusters[ci];
      if (C.ms && C.twR > ARM_FRAC) arm = true;
      if (PEAK && ci < nCl0 && C.twR > PEAK.tw[ci]) PEAK.tw[ci] = C.twR;
      C.ms = false; }
    clArm = arm;
  }
  // A CUT PARTS (its limit passed, a twist bay torn, or one of its members broken as a member): its group / its members
  // break, and at the substep's end its cluster is re-formed (clApply)
  function cutPart(k, why, r) {
    const ct = CUTS[k];
    if (ct.done) return;
    ct.done = true;
    const C = clusters[ct.cl];
    if (HY && ct.kind === 'root' && C.cls === 'float' && HYDRO.hydroFree) HYDRO.hydroFree(HY, ct.inP, ct.P, m);   // G2368: the float rides the water on its own mass
    DMG.cl.push({ tag: C.tag, cl: ct.cl, cut: ct.kind, why, ratio: r, Mb: ct.Mb, T: ct.Tq, t: simT, grp: ct.grp >= 0 ? DGR[ct.grp].key : null });
    if (!DMG.firstCl) DMG.firstCl = DMG.cl[DMG.cl.length - 1];
    clQ.push(k);
    const how = ct.kind + '-' + why;
    clGuard = ct.cl;
    if (ct.grp >= 0) { if (!grpDone[ct.grp]) beamBreak(DGR[ct.grp].t0[0], how); }
    for (let j = 0; j < ct.X.length; j++) if (ct.kind !== 'root' || ct.grp < 0) beamBreak(ct.X[j], how);
    clGuard = -1;
  }
  // G1841: a twist bay of cluster ci past its torque: the bay's own cut (the rod's root, the station) or a new one
  function bayPart(ci, k0, r) {
    const C = clusters[ci];
    if (C.cuts) for (const j of C.cuts) if (CUTS[j].bay === k0) { if (!CUTS[j].done) cutPart(j, 'twist', r); return; }
    const S = C.dmgS; if (!S) return;
    const inC = nodeSet(C.idx), P = aftOf(C, S, k0).filter(i => inC[i]), inP = nodeSet(P), R2 = [];
    for (const i of C.idx) if (!inP[i]) R2.push(i);
    if (!P.length || !R2.length) return;
    const k = addCut(ci, 'bay', P, nodeSet(R2), { Mu: Infinity, Mv: Infinity, T: Infinity }, { nodes: new Int32Array(0), w: new Float64Array(0) }, S, k0);
    cutPart(k, 'twist', r);
  }
  function setIdx(C, list) {
    const S = nodeSet(list);
    C.idx = Int32Array.from(list); C.q = new Float64Array(list.length * 3);
    const rings = [], rk = [];
    C.rings.forEach((r, j) => { if (Array.prototype.every.call(r, i => S[i])) { rings.push(r); rk.push(C.rk[j]); } });
    C.rings = rings; C.rk = rk;
  }
  // the parts that came off this substep: a ROOT cut's part keeps its cluster on its own nodes (the root's dropped) - a
  // rigid body that detaches; a STATION's (a bay's) splits the tube into two rigid clusters. A cluster still holding
  // nodes on both sides (a twin boom's fin stands on the station's ring and the ring before) lets go of the fewer
  // G2640: the omega of a piece of a split tube cluster - its length along the tube's axis (the first ring to the last,
  // at rest) and its mass against the whole's: om0 sqrt((L / Lp)^3 (M / Mp)), CAPPED AT 3 x om0. Uncapped, a third of
  // the metal Cessna's shell read 9x: omega dt ~1 at its substep, and the hold - a projection, (omega dt)^2 of the way
  // a substep - snapped the piece to its rest shape in one substep and broke 32 of the members hanging on it in the
  // clean part-off (GATE DMGCLUSTERS). 3x holds the piece to under its 10 mm and snaps nothing. A cluster without
  // rings (a fin, a float) keeps its omega
  function clOmegaPiece(C, om0, piece) {
    const R0 = C.rings0;
    if (!(om0 > 0) || !R0 || R0.length < 2 || !C.idx0) return om0;
    const cen = r => { const c = [0, 0, 0]; for (const i of r) for (let j = 0; j < 3; j++) c[j] += def.nodes[i].p[j] / r.length; return c; };
    const a0 = cen(R0[0]), a1 = cen(R0[R0.length - 1]);
    const ax = [a1[0] - a0[0], a1[1] - a0[1], a1[2] - a0[2]], la = hyp3(ax[0], ax[1], ax[2]);
    if (!(la > 1e-6)) return om0;
    const ext = ids => { let lo = Infinity, hi = -Infinity, M = 0;
      for (const i of ids) { const P = def.nodes[i].p, d = ((P[0] - a0[0]) * ax[0] + (P[1] - a0[1]) * ax[1] + (P[2] - a0[2]) * ax[2]) / la;
        if (d < lo) lo = d; if (d > hi) hi = d; M += m[i]; }
      return { L: hi - lo, M }; };
    const W = ext(C.idx0), Pp = ext(piece);
    if (!(Pp.L > 0.05) || !(Pp.M > 0) || !(W.L > Pp.L)) return om0;
    return om0 * Math.sqrt(Math.min(9, CORE_MATH.pow(W.L / Pp.L, 3) * (W.M / Pp.M)));
  }
  function clApply() {
    for (const k of clQ) {
      const ct = CUTS[k], C = clusters[ct.cl];
      if (C.off) continue;
      const keep = [], other = [];
      for (const i of C.idx) (ct.inP[i] ? keep : other).push(i);
      if (ct.kind === 'root') {
        for (const j of C.cuts) CUTS[j].done = true;
        if (other.length) setIdx(C, keep);
      } else {
        // G2640 (DESIGN-TRUST): A PIECE OF A TUBE IS A SHORTER TUBE. The cluster's omega is its whole length's
        // cantilever (61_gen_frame: 3 EI / L^3 against the cluster's mass); split at a mid-span station, each piece is
        // a cantilever of its own length and mass - (L / Lp)^3 stiffer on (M / Mp) less mass. Handed the whole tube's
        // omega, the metal Cessna's shell's aft piece flexed 12.4 mm in the clean part-off (GATE DMGCLUSTERS' 10 mm)
        const om0 = C.omega0 || (C.omega0 = C.omega);
        const oFwd = clOmegaPiece(C, om0, other), oAft = clOmegaPiece(C, om0, keep);
        setIdx(C, other);
        C.omega = oFwd;
        if (keep.length >= 3) {
          const C2 = { cls: C.cls, tag: C.tag + '/aft', idx: null, q: null, R: [1, 0, 0, 0, 1, 0, 0, 0, 1], omega: oAft,
                       rings: C.rings0, rk: C.rk0, gj: C.gj, twist: null, off: false, dirty: false, cuts: [], nm: null, ms: false,
                       twL0: C.twL0, twPk: 0, twR: 0, dmgS: null };
          setIdx(C2, keep);
          clusters.push(C2); clusterRest(C2); twistRest(C2);
        }
      }
      if (C.idx.length < 3) C.off = true;
      const sideA = ct.inP, sideB = nodeSet(other);
      for (const D of clusters) {
        if (D === C || D.off || D.tag === C.tag + '/aft') continue;
        let nA = 0, nB = 0; for (const i of D.idx) { if (sideA[i]) nA++; else if (sideB[i]) nB++; }
        if (nA && nB) { const drop = nA < nB ? sideA : sideB; setIdx(D, Array.from(D.idx).filter(i => !drop[i])); if (D.idx.length < 3) D.off = true; else { clusterRest(D); twistRest(D); } }
      }
      if (!C.off) { clusterRest(C); twistRest(C); }
    }
    clQ.length = 0;
    // which cluster each member is inside now (the rule makeSim's own)
    const nodeCl = new Int16Array(n).fill(-1);
    clusters.forEach((C, ci) => { for (const i of C.idx) nodeCl[i] = ci; });
    for (let bi = 0; bi < nb; bi++) { const b = beams[bi]; beamCl[bi] = nodeCl[b.a] >= 0 && nodeCl[b.a] === nodeCl[b.b] ? nodeCl[b.a] : -1; }
    for (const C of clusters) if (C.cuts && C.cuts.length) clMask(C);
    if (COV) tieEvent(null);                         // G2040 (DMG-FABRIC): a part re-formed may have parted a covered panel
  }
  // reset(): every cluster as built, every cut whole
  function clReset() {
    clusters.length = nCl0;
    CUTS.length = nCut0;
    for (const C of clusters) if (C.idx0) { C.idx = C.idx0; C.q = C.q0; C.rings = C.rings0; C.rk = C.rk0; C.cuts = C.cuts.filter(k => k < nCut0); C.twPk = 0; C.twR = 0; C.ms = false;
      if (C.omega0 != null) C.omega = C.omega0; }   // G2640 (Deform's review): a split stub's omega back to the whole tube's
    for (const ct of CUTS) { ct.done = false; ct.rb = ct.rt = ct.Mb = ct.Tq = ct.pk = ct.pkB = ct.pkT = 0; }
    beamCl.set(beamCl0);
    for (const C of clusters) if (C.cuts && C.cuts.length) clMask(C);
    clQ.length = 0; clArm = false; clGuard = -1; DMG.cl.length = 0; DMG.firstCl = null;
  }
  function dmgReset() {
    for (let bi = 0; bi < nb; bi++) {
      const b = beams[bi];
      if (b.broken) { b.k = b.kB; b.c = b.cB; b.broken = false; }
      b.fyM = b.fy0; FY[bi] = b.fy0; FC[bi] = b.fc0; b.ep = 0; b.ec = 0; b.dOn = false; b.dk = 0; b.ks = 0;
      b.rgS = 0; b.rgD = 0; b.kink = false; b.Lf = 0; b.Ff = 0; b.tt = 0;
    }
    nFlr = 0; postLive = 0; nPost = 0; nTie = 0; nTieL = 0; tieOf.clear(); if (COV) { for (const D of covDone) D.clear(); DMG.tieN = 0; DMG.tieT = 0; DMG.tieBorn = 0; DMG.tieFirstT = null; }
    grpDone.fill(0); grpLost.fill(0); DMG.groups.length = 0; DMG.floors = 0; DMG.tether = 0; DMG.tetherT = 0; DMG.cracks = 0; DMG.rag.length = 0; DMG.armedN = 0; DMG.guardN = 0;
    for (let i = 0; i < n; i++) { nodeDeg[i] = nodeDeg0[i]; orphan[i] = 0; }
    if (DMG_ON) clReset();          // G1840 (DMG-D3): every cluster as built, every cut whole
    for (const C of clusters) { C.off = false; C.dirty = false; }
    clDirty = false; stripDead.fill(0); for (let si = 0; si < SW.length; si++) SW[si] = def.strips[si].w;
    DMG.brokeUp = null; DMG.stripsSplit = 0; DMG.stripsDropped = 0;
    DMG.yields = 0; DMG.breaks = 0; DMG.work = 0; DMG.broken.length = 0; DMG.firstBreak = null; DMG.firstYield = null;
    DMG.crashed = false; DMG.over = false; DMG.reason = null; DMG.at = null; DMG.dented = false; DMG.propStrike = false; DMG.propAt = null; DMG.noseAt = null;
    DMG.rest = null; DMG.restFrom = null; DMG.fall = false;
    DMG.sinking = false; DMG.sunk = null; DMG.wreckAt = null; DMG.deep = null; DMG.deepCg = null; DMG.deepAt = null;   // WS-174
    DMG.gPeak = 0; DMG.setMax = 0; DMG.orphans.length = 0; DMG.members = 0; DMG.dents = 0; DMG.primary = 0; DMG.firstPrimary = null; DMG.holed = 0; DMG.wires = 0; gF = 0; cIx = cIy = cIz = 0;
    for (const b of beams) b.yielded = false;
    DMG.wB.fill(0);   // G1802
    DMG.how.fill(0);  // G3770
    if (OCC) { genOccReset(OCS); DMG.occ = null; }   // G2373
    if (DMG_ON) { DMG.sW.fill(0); DMG.sD.fill(0); DMG.sN.fill(0); DMG.sG.fill(0); DMG.scN = 0; DMG.scW = 0; }   // G2001
    tkSub += 2;       // G1883: every member's contact starts again
    if (SCR !== null) scarReset(SCR);   // G2357: no scar (a new version, empty, if there was one: the page lets it go)
    if (PODS !== null) { DMG.pod.slide.fill(0); DMG.pod.work.fill(0); DMG.pod.fnPeak.fill(0); DMG.pod.tFirst = -1; DMG.pod.n = 0; podC = null; }   // G3463
  }
  // (G1816) why a member broke, for the break-order gate: 'fold' (bent round a trunk past its fold angle), 'kink'
  // (crushed past ecu), 'ragged' (spruce's last stage), 'tension' (brittle at its strength, or ductile at etu), 'group'
  // G3770: `how` as a code - 1 tension (or brittle), 2 kink, 3 fold, 4 ragged, 5 group, 6 a cluster's cut ('root-...',
  // 'station-...'), 7 core, 8 gate
  function howCode(how) {
    if (!how || how === 'tension') return 1;
    switch (how) { case 'kink': return 2; case 'fold': return 3; case 'ragged': return 4; case 'group': return 5; case 'core': return 7; case 'gate': return 8; }
    return 6;
  }
  function beamBreak(bi, how) {
    const b = beams[bi];
    if (b.broken) return;
    b.kB = b.k; b.cB = b.c; b.k = 0; b.c = 0; b.broken = true;
    bmFlat = false;                                  // WS-681: the flat copy no longer holds - the old loop for the rest of the frame
    if (armG) { armG = false; armed = true; DMG.armedN++; }   // WS-681 GUARD: a cut broke it on a frame the old rule armed - careful, as there
    DMG.breaks++; DMG.broken.push(bi);
    DMG.how[bi] = howCode(how);                       // G3770
    if (!DMG.firstBreak) DMG.firstBreak = { beam: bi, cls: b.cls, t: simT, seam: b.seam || null, grp: grpOf[bi], how: how || 'tension' };
    const inGear = grpOf[bi] >= 0 && gearGrp[grpOf[bi]] === 1;
    if (b.kink && !inGear) { FLR[nFlr++] = bi; DMG.floors++; nPost = nFlr + nTieL; }  // G1813: the crushed member stays a floor (G2040: nPost; GEAR-FALLS: a gear joint's leaves with its leg, it props nothing)
    // (G4103: and holds no tether - its tether lives in the floor pass, which never walks it: a gear member's tether
    // stayed live past any length, joining a fallen leg to the wreck it lay 40 m from - the 17 Nov nose-down stills)
    else if (b.tt === 1) { b.tt = 0; DMG.tether--; }
    // G4104: A CRACKED LAMINATE HOLDS BY ITS FIBRES - its own crack (in tension, or a bend's core / fold), not a joint letting
    // go, a part cut away or the gear: a tether from its length at the crack, walked by the floor pass (no floor: Lf 0)
    if (TETH && !b.kink && !inGear && !b.seam && (!how || how === 'core' || how === 'fold') && tetherKind(b) === 3) {   // (not a joint: a bonded fitting that lets go is no laminate - nothing bridges it)
      const L = hyp3(p[b.b*3]-p[b.a*3], p[b.b*3+1]-p[b.a*3+1], p[b.b*3+2]-p[b.a*3+2]);
      b.Lt = L; b.Lb = L; b.Lf = 0; b.tt = 1; DMG.tether++; FLR[nFlr++] = bi; nPost = nFlr + nTieL;
    }
    postLive = 1;                                     // G1898.4: a break may need the floors or the limiters
    // (GEAR-FALLS: a wire snapping is damage, not a crash - structural's 'a bracing wire snapped'; the leg stands)
    if (gearWire[bi]) { if (how !== 'group') DMG.wires++; }
    else if (!noseB[bi]) { DMG.primary++; if (!DMG.firstPrimary) DMG.firstPrimary = { beam: bi, cls: b.cls, t: simT }; }
    // G1840 (DMG-D3): a member of a cluster's root or station cut parts that cut (the part comes off, the tube splits);
    // any other member inside a cluster lets the cluster go (G1470)
    // (a cut's member another cluster also holds - a twin boom's fin stands across its station - parts the cut too: the
    // re-form makes that cluster let go of the fewer side)
    if (beamCl[bi] >= 0) { const ck = cutOf[bi] - 1; if (ck >= 0) cutPart(ck, 'member', 0); else if (beamCl[bi] !== clGuard) clusters[beamCl[bi]].off = true; }
    for (const i of [b.a, b.b]) if (--nodeDeg[i] <= 0 && !orphan[i]) { orphan[i] = 1; DMG.orphans.push(i); }
    // G1815: the member's group breaks whole (once)
    let g = grpOf[bi];
    if (g < 0 && how !== 'group' && barLegs.has(bi)) { const L2 = barLegs.get(bi); g = p[b.a*3+1] <= p[b.b*3+1] ? L2[0] : L2[1]; }   // GEAR-FALLS: the axle bar broken, the lower leg goes
    brkDepth++;
    // G1894 (DMG-TUNE, GEN_DMG_GROUP): the group lets go once its broken members (severed, or kinked: a kinked member's
    // floor pushes only, its pull is gone) carry `rel` of its tension capacity - one member never takes a group of many;
    // a cluster's root cut ('root-moment' ...) or a gate's hook whole, at once
    let rel = false;
    if (g >= 0 && !grpDone[g] && how !== 'group') {
      if (how === 'gate' || (how && how.indexOf('-') > 0)) rel = true;
      else if (gearGrp[g]) rel = !gearWire[bi];
      else {
        const G0 = DGR[g].t0; let cap = 0;
        for (let q = 0; q < G0.length; q++) { const f = beams[G0[q]].fu; cap += f < Infinity ? f : 0; }
        grpLost[g] += Math.max(0, (b.fu < Infinity ? b.fu : 0) - tetherKeep(b));   // (G4103: a tethered kink still pulls - the joint lost only the rest; its tether's tear the rest, tetherGroups)
        rel = !(cap > 0) || grpLost[g] >= GEN_DMG_GROUP.rel * cap * (1 - 1e-9);
      }
    }
    if (rel) {
      grpDone[g] = 1; DMG.groups.push({ grp: g, key: DGR[g].key, seam: b.seam || null, by: bi, cls: b.cls, t: simT, how: how || 'tension' });
      if (grpCut[g] >= 0) cutPart(grpCut[g], 'member', 0);   // G1840: a cluster's root group broken as members: its part is off
      for (const j of grpAll[g]) beamBreak(j, 'group');
    }
    if (--brkDepth === 0) compEvent();               // G1820 / G1821: once per event, its group whole
  }
  // the return mapping: the member's force k (L - L0) is held at the yield surface by moving L0; returns nothing,
  // the caller re-reads b.L0 / b.k
  // the caps a bent member's chord carries: the material's, and a bend of depth dk straightens (tension) or folds
  // further (compression) at its plastic moment over that depth
  function kinkCaps(bi) { const b = beams[bi], fk = b.dk > 1e-6 ? b.mp / b.dk : Infinity; FY[bi] = b.fyM < fk ? b.fyM : fk; FC[bi] = b.fc0 < fk ? b.fc0 : fk; }
  function hingeCheck(bi) {
    const b = beams[bi], L = b.Lr;
    if (Math.atan(b.dk / (b.kt1 * L)) + Math.atan(b.dk / ((1 - b.kt1) * L)) > b.thf) beamBreak(bi, 'fold');
  }
  function noteSet(bi) {
    const b = beams[bi], set = Math.abs(b.L0 - b.Lr) / b.Lr;
    if (set > DMG.setMax) DMG.setMax = set;
    DMG.yields++;
    if (!b.yielded) { b.yielded = true; DMG.members++; }
    if (!DMG.firstYield) DMG.firstYield = { beam: bi, cls: b.cls, t: simT };
    if (beamCl[bi] >= 0 && !b.broken) { clusters[beamCl[bi]].dirty = true; clDirty = true; }
  }
  // the return mapping: the member's force k (L - L0) is held at the yield surface by moving L0 (the caller re-reads
  // b.L0 / b.k). A bent member flows at its bend's cap first: pulled straight, or folded further (to its tear)
  function beamYield(bi, L, Fs) {
    const b = beams[bi];
    if (PEAK) { if (Fs > 0) { const r = Fs / b.fyP; if (r > PEAK.t[bi]) PEAK.t[bi] = r; } else if (!b.tens) { const r = -Fs / b.fcP; if (r > PEAK.c[bi]) PEAK.c[bi] = r; } return; }
    if (b.tens && Fs < 0) return;                    // a slack wire carries nothing to yield
    let dL;
    if (Fs > 0) {
      const fy = FY[bi];
      if (b.dk > 0 && fy < b.fyM) {                  // the bend pulls straight (no further than straight)
        dL = Math.min((Fs - fy) / b.k, b.ks);
        dmgW(bi, fy * dL); b.L0 += dL; b.ks -= dL;
        if (b.ks <= 1e-12) { b.ks = 0; b.dk = 0; } else b.dk = Math.sqrt(2 * b.Lr * b.kt * b.ks);
        kinkCaps(bi);
      } else if (b.rgN) {                            // G1814: spruce cracks, pulls out, lets go
        const crack = b.rgS === 0;
        if (crack) { b.rgS = 1; b.rgD = 0; b.fyM = 0.6 * b.fy0; kinkCaps(bi); DMG.cracks++; if (DMG.rag.length < 4096) DMG.rag.push(bi, 1, simT); }
        const cap = FY[bi];
        if (Fs > cap) {
          dL = (Fs - cap) / b.k; dmgW(bi, cap * dL); b.L0 += dL;   // G1898.1 (integration): the pull-out's work per beam too (D0 x D1a)
          if (!crack) b.rgD += dL;                   // (the crack's own release is not pull-out)
          if (b.rgD >= RAG_SLIP * b.Lr) {
            b.rgS++; b.rgD = 0;
            if (DMG.rag.length < 4096) DMG.rag.push(bi, b.rgS, simT);
            if (b.rgS >= b.rgN) { beamBreak(bi, 'ragged'); return; }
            b.fyM = 0.3 * b.fy0; kinkCaps(bi); DMG.cracks++;
          }
        }
      } else {
        if (!(b.etu > 0)) { beamBreak(bi); return; } // brittle: the yield IS the break
        const H = (b.fu - b.fy0) / (b.etu * b.Lr);   // N per metre of plastic travel (bilinear hardening)
        dL = (Fs - fy) / (b.k + H);
        dmgW(bi, (fy + 0.5 * H * dL) * dL);
        b.L0 += dL; b.ep += dL / b.Lr; b.fyM = b.fy0 + H * b.ep * b.Lr; kinkCaps(bi);
        if (b.ep >= b.etu) beamBreak(bi);
      }
    } else {
      const fc = FC[bi];
      dL = (-Fs - fc) / b.k;
      dmgW(bi, fc * dL); b.L0 -= dL;
      if (b.dk > 0 && fc < b.fc0) {                // the bend folds further
        b.ks += dL; b.dk = Math.sqrt(2 * b.Lr * b.kt * b.ks); kinkCaps(bi); hingeCheck(bi);
      } else {
        b.ec += dL / b.Lr;
        if (b.ec >= b.ecu) { b.kink = true; b.Lf = L; b.Ff = fc; if (TETH && tetherKind(b) && !(b.seam && tetherKind(b) === 3)) { b.Lt = L; b.Lb = L; b.tt = 1; DMG.tether++; } beamBreak(bi, 'kink'); }   // (G4103: and its tether)   // G1813: kinked - a floor at its crushed length (G1898.6: its crush force kept)
      }
    }
    noteSet(bi);
  }
  // A TRUNK BENDS A MEMBER (from the contact pass): the member is pushed at t along it past its collapse load
  // P_c = M_p / (L t (1 - t)): the bend's depth grows to `dk` (the trunk's way into the member's line, less what the
  // spring carries at P_c), the work P_c x the new depth is gone, and past the material's fold angle it has torn. The
  // bend's chord deficit (ks = dk^2 / (2 L t (1 - t))) is its STATE, not a move of L0: the nodes held apart by the
  // rest of the airframe stretch the bent member, whose chord then carries no more than M_p / dk - it pulls straight
  // or folds on (beamYield) at that force, and the frame round it moves as far as that lets it
  function beamKink(bi, dk, Pc) {
    const b = beams[bi];
    // G2047: a laminate does not fold and hang on - past its moment (or its core's shear) it has cracked, no set
    // (no work booked: a laminate's fracture energy is its crack's area x G_c, 0.2-2 kJ/m2 (CMH-17's mode I / II, as
    // recalled) - joules on a member, where Pc x the trunk's way in would book the whole intrusion as absorbed)
    if (!(b.thf > 0)) { DMG.dents++; beamBreak(bi, PCORE && Pc >= PCORE[bi] ? 'core' : 'fold'); return; }
    dmgW(bi, Pc * (dk - b.dk)); b.dk = dk;
    b.ks = Math.max(b.ks, dk * dk / (2 * b.Lr * b.kt));
    kinkCaps(bi);
    DMG.dents++;
    noteSet(bi);
    hingeCheck(bi);
  }
  // THE IMPACT'S g: what the ground, the trunks and the obstacles pushed on the aeroplane this frame (their impulse over
  // the frame, over its weight), filtered over ~50 ms - 1 parked, 0 in the air. From the contact forces themselves,
  // not the CG's change of speed: a velocity set from outside (a placement, an air start) is no impact
  let gF = 0, cIx = 0, cIy = 0, cIz = 0;
  // THE YIELD IS ARMED A FRAME AT A TIME (the hard gate: the step no slower with nothing touching). The beam loop's compare
  // runs every substep of a frame in which something could yield: a trunk in reach (trunkFrame's pairs), an obstacle in
  // reach, anything but a wheel on the ground in the last frame, a member already over HALF its yield at the frame's start
  // (one pass over the beams a frame, not one a substep), an airframe already damaged, or the probe. Everything the
  // validated builds fly and land on sits under 0.82 of yield (GATE TREECRASH), so a frame unarmed is a frame that could
  // not have yielded - but for a load that jumps from under half its yield past all of it inside one frame with only
  // the wheels down (a drop far past the gear's limit): it yields from the next frame. Measured: the compare a substep
  // cost 4-8 % of the step on the Cub and the metal Cessna; armed by the frame it costs nothing measurable.
  let armed = false, scrape = false;
  // WS-681 GUARD (A0 + REDS 28 Dec: W alone left cub/trunk25 softer - the right wing root on, the pilot a band lower - and list:85's
  // first break a frame late): A FRAME THE OLD RULE WOULD HAVE ARMED (a yield or a dent before it: armB) AND THE NEW ONE DOES NOT
  // (armG) RUNS THE FLAT LOOP GUARDED - each substep's members are judged against their own caps (FY / FC, the predicate of
  // beamYield, the gear waiting in the grace) before its forces are published; one past its cap and nothing is published: the
  // frame turns careful from that substep (the scalar loop, armed), as the old rule had it. Every other thing the old rule's
  // arming did on such a frame is done on armB: the supports' limiters, the post-break pass's switch, the cuts measured every
  // substep, the occupants recorded - so a quiet frame is the old rule's to the bit, and only the members' loop is cheap.
  // params.armGuard false = W unguarded (a gate's control)
  const ARM_GUARD = !(P_.armGuard === false), ARM_LEAN = ARM_GUARD && !(P_.armLean === false);
  let armB = false, armG = false;
  const ARM_FRAC = typeof P_.armFrac === 'number' ? P_.armFrac : 0.5;   // (params.armFrac: a gate's mutant only)
  // SPAWN-GRACE (26 Dec, the live standing yields: GATE STANDYIELD, the user's demo - "landings are the most likely to
  // deform something", the DC-3's tail wheel sunk): A PARKED SPAWN IS NOT A LANDING. reset() stands the airframe on its
  // DRAWN, undeflected gear (the wheels' contact radii carry their static share, G661; the legs, the bungees and the
  // tail-wheel fittings do not), so the first second is the airframe falling into its own springs from rest - an undamped
  // step that overshoots towards twice the static load - and the certificate's gear joints (DMG-D2b: they give just past
  // their limit, by design) yielded under that artefact on every stamped taildragger, the yield then holding the slow
  // damage mode on for good. A real parked aeroplane sits at rest on deflected gear; a normal landing from that rest
  // yields nothing (STANDYIELD's own landing row). So after a reset with no drop, the LOAD ALONE does not arm the yield
  // until the airframe has settled (every node under 0.05 m/s, from the 6th frame), or the aeroplane (its centre of
  // mass) moves past 1.5 m/s (a take-off roll, a hit, a start in the air: the grace ends at once), or anything pushes it
  // from outside (sim.impulse: the tow, the winch - at once), or the pilot asks for power (the throttle past 5 %: brakes
  // and thrust on a slope, a run-up - at once), or 3 s have passed. A load that stays (a plane that cannot stand) arms
  // the moment it has settled: the grace hides the fall into the springs, never a real one. Every other arm (an
  // obstacle, a scrape, the probe, a yield already, the water) arms as ever; the clusters' cuts past half their limit
  // are a load too and wait with the members (a cut AT its limit parts on any frame, armed or not). An aeroplane that
  // does not yield at its spawn flies exactly as before
  const SPAWN_GRACE_F = 180;
  let spawnGrace = 0, spawnGraceF = 0;
  // GEAR-ONLY (27 Dec, FLEX on Brutus-4: the soft shell's 13 m cantilever 39.4 % -> 5.8 %, 'built to fold' no longer folding):
  // THE GRACE HOLDS THE GEAR ONLY - the aeroplane's weight coming onto its own undeflected gear, the artefact it is for. Every
  // other member arms and yields from frame 0 as ever: a soft shell that cannot carry itself crumbles at its spawn (the user
  // 12 Nov: 'it should crumble'), and a load in the first 3 s that is not the settling (Astra, 26 Dec) bends what it bends.
  // The airframe's own yield or dent no longer ends the grace (they are the plane, not an outside load); the outside arms -
  // the probe, a trunk, an obstacle, a scrape, the water, sim.impulse, the throttle, the centre of mass moving - end it
  // as before. graceG: this frame the grace holds the gear (armFrame's load pass skips it, beamYield is not called on it)
  let graceG = false;
  // WS-681 part 2 (Perf Lead 27 Dec; A0, the user asking twice why it is needed; Deform reviews): AN AIRFRAME ALREADY DAMAGED NO
  // LONGER ARMS EVERY FRAME. A yield or a dent armed every frame after it for the rest of the flight (DMG.yields || DMG.dents), and a
  // wreck resting on its belly armed by its scrape every frame: the 4-hour log's step went ~10 -> ~25 ms on the ground after every
  // damaging landing, and the flat members' loop never ran again (worker ws681-1: armed 100 % after every impact). A bent or set
  // member's own caps are already lowered (kinkCaps: FY / FC at its bend's M_p / dk, its hardened fyM), so the load pass below arms
  // the frame by them as for a whole member; a scrape arms while the node SLIDES (over SCR_SLIDE) or CLOSES on the ground (over
  // SCR_CLOSE), not while a wreck rests or creeps. params.armOld true = the old rule (a gate's control)
  const ARM_OLD = P_.armOld === true, SCR_SLIDE = 0.5, SCR_CLOSE = 0.1;
  // THE WATER (G1470 x GEAR-WATER 2, A0): the water reaches the frame as the ground does - forces on the nodes (the floats'
  // panels; the wet body's slam, buoyancy and drag where 32_hydro.js has wetBuild) - so the beams yield and break on
  // the same path. Its push counts in the impact's g (the sum of f across the hydro pass: O(n) a substep, on a frame
  // the water's own arm says can reach the water only), and it ARMS the yield while it is dynamic: in the water and
  // descending over 0.5 m/s, or last frame's contact g over 1.3 - afloat or taxiing on the water it does not.
  // `WB` / `wetArm` are the wet body's (GEAR-WATER 2); without it the guards read false.
  const wetOn = () => typeof wetArm !== 'undefined' && wetArm;
  let _w0x = 0, _w0y = 0, _w0z = 0;
  function waterSum0() { let x = 0, y = 0, z = 0; for (let i = 0; i < n; i++) { x += f[i*3]; y += f[i*3+1]; z += f[i*3+2]; } _w0x = x; _w0y = y; _w0z = z; return true; }
  function waterSum1(dt) { let x = 0, y = 0, z = 0; for (let i = 0; i < n; i++) { x += f[i*3]; y += f[i*3+1]; z += f[i*3+2]; } cIx += (x - _w0x) * dt; cIy += (y - _w0y) * dt; cIz += (z - _w0z) * dt; }
  function waterDynamic() {
    if (!((HY && HY.wet > 0) || wetOn())) return false;
    if (gF > 1.3) return true;
    let vy = 0; for (let i = 0; i < n; i++) vy += v[i*3+1] * m[i];
    return vy / totalM < -0.5;
  }
  function armFrame() {
    armed = false; graceG = false;
    if (!DMG_ON) return;
    const armO = PEAK || _prN || _obNear || waterDynamic(), armX = armO || scrape;   // WS-768: _obNear, an obstacle IN REACH (obstFrame), not any in the list; from outside: ends the grace (armO: not the scrape)
    if (spawnGrace > 0) {                        // SPAWN-GRACE: settling onto the drawn gear - the gear's load alone arms nothing
      // (the plane MOVING is its centre of mass: the drop rings single nodes past 1.5 m/s - the DC-3's wing node 1.51 at
      // frame 7, the Carbon Cub's tail wheel 1.55, the Cessna STOL's fin 1.73 - the very fall the grace is for; settled is
      // every node)
      if (armX) spawnGrace = 0;
      else {
        let v2 = 0, mx = 0, my = 0, mz = 0, mt = 0;
        for (let i = 0; i < n; i++) { const s2 = v[i*3] * v[i*3] + v[i*3+1] * v[i*3+1] + v[i*3+2] * v[i*3+2]; if (s2 > v2) v2 = s2; mx += m[i] * v[i*3]; my += m[i] * v[i*3+1]; mz += m[i] * v[i*3+2]; mt += m[i]; }
        const vc2 = mt > 0 ? (mx * mx + my * my + mz * mz) / (mt * mt) : 0;
        spawnGraceF++;
        if (ctl.thr > 0.05 || vc2 > 2.25 || (spawnGraceF >= 6 && v2 < 0.0025)) spawnGrace = 0; else { spawnGrace--; graceG = true; }
      }
    }
    if (ARM_OLD && (DMG.yields || DMG.dents)) { armed = true; scrape = false; DMG.armedN++; return; }
    // WS-681 LEAN (the probe, 28 Dec: a wreck lying still was armed by a STRAIGHT member resting at 0.51-0.73 of its cap - the DC-3's
    // WR-WB, the Cub's WR-S1TR, the C172's axle - and a rolling one by its scrape): once the airframe has yielded the GUARD judges
    // every member on every substep and the old rule's other arming runs on armB, so arming is the cost's alone, never the
    // result's - only what comes from outside (an obstacle, a probe, the water, the certificate's peaks) arms it; the scrape,
    // the cuts and the members' load are the guard's. params.armLean false = the guard with W's arming (a gate's control)
    if (ARM_LEAN && (DMG.yields > 0 || DMG.dents > 0)) { scrape = false; if (armO) { armed = true; DMG.armedN++; } return; }
    if (armX || clArm) { armed = true; scrape = false; DMG.armedN++; return; }   // (WS-681: a yield or a dent arms every frame only under params.armOld)
    for (let bi = 0; bi < nb; bi++) {
      if (graceG && gearB[bi]) continue;         // GEAR-ONLY: the gear waits for the settling
      const b = beams[bi], a3 = b.a * 3, b3 = b.b * 3;
      const Fs = b.k * (hyp3(p[b3] - p[a3], p[b3+1] - p[a3+1], p[b3+2] - p[a3+2]) - b.L0);
      if (Fs > ARM_FRAC * FY[bi] || -Fs > ARM_FRAC * FC[bi]) { armed = true; DMG.armedN++; break; }
    }
  }
  // the nose ring and the engine's nodes: on the ground, the prop has been through it (a nose-over)
  // LAZAIR-TWIN (24 Nov): ...THE NOSE RING STRIKES THE NOSE'S PROPELLER, AN ENGINE'S NODE ITS OWN. The rule was written for
  // the nose tractor (every engine struck when the nose ring touched); the user's Lazair (two pushers on the wing, the
  // pod's keel 3 cm over the grass) read 'the propeller struck' when its pod nose brushed the grass at full power, its
  // discs 0.7 m up. NOSE_G: bit 0 the nose ring (the engines mounted at the nose, or with no mount: the old reading),
  // bit k+1 engine k's own nodes (refs.engineOf). A single nose engine reads exactly as before
  const NOSE_G = new Uint32Array(n), NOSE_ENG = [];
  if (DMG_ON) {
    const SE = (def.spec && Array.isArray(def.spec.engines)) ? def.spec.engines : [];
    for (let k = 0; k < Math.max(SE.length, def.params.nEngines || 1); k++) { const m = SE[k] && SE[k].mount; if (!m || m === 'nose') NOSE_ENG.push(k); }
    for (const i of (def.refs.noseFrame || [])) if (i >= 0 && i < n) NOSE_G[i] |= 1;
    const EO = def.refs.engineOf, EN = def.refs.engine || [];
    for (let j = 0; j < EN.length; j++) { const i = EN[j]; if (i >= 0 && i < n) NOSE_G[i] |= (EO && EO[j] != null && EO[j] < 30) ? (2 << EO[j]) : 1; }
  }
  let noseGnd = 0;
  // RETRACT-1 (2026-11-03, futureDesigns/RETRACT-STUDY-2026-11.md §3.1): THE RETRACTABLE GEAR - params.retract, a
  // tricycle's only (null on every other build: nothing below runs and the flight is master's to the bit). THE NODE DOES
  // NOT MOVE (the study's option A): the axle stays where the frame built it, and what the gear's position changes is
  // what the wheel does on the ground and in the air -
  //   pos    0 up .. 1 down, moving at 1/time while the power is there (`act` electric / hydraulic: GR.power, which the
  //          page's bus writes; manual: always), at the emergency method's rate once gearEmergency() is pulled
  //   the CONTACT PLANE rises with the wheel: a wheel node meets the ground at rC - (1 - pos) GH, GH its lift to the
  //          highest of its own members' anchors plus its radius (stowed, its contact is the belly's own level); it ROLLS
  //          only down and locked (pos > 0.98) - in transit it scrapes like any node (a gear folding under the load),
  //          up it never touches before the belly, the flaps and the propeller do: a GEAR-UP LANDING is the belly
  //          landing the ground pass already has (the scrape, the scar, the prop strike)
  //   the DRAG: the gear's own CdA (params.retract.cdA, inside fusCdA[0] as on any build) comes off as (1 - pos), plus
  //          a transit bump (the legs across the flow, the wells open) - the same blob, so a retract build gear-down
  //          flies exactly as the same build fixed
  //   the WATER: the wheels' plough plates (32_hydro) see the same lift
  //   the SQUAT SWITCH: no retraction while a wheel carries the aeroplane (the handle up on the ground holds)
  //   ctl.gear the handle: 1 down (a reset, every aeroplane on the ground stands on its wheels), 0 up
  const RET = P_.retract || null;
  const GR = RET ? { pos: 1, power: true, emerg: false, lift: 0, cda: P_.fusCdA.slice(), wow: true, moving: 0 } : null;
  const GW = new Uint8Array(n), GH = new Float64Array(n);
  // the emergency extensions, seconds to down-and-locked: a crank's fifty turns, a free fall, a hand pump, a gas bottle
  const GEAR_EMERG_T = { crank: 25, freefall: 4, pump: 20, blow: 2 };
  // the transit's extra drag, x the gear's own at mid-travel (the legs broadside, the wells open) [TUNE]
  const GEAR_TRANSIT_K = 0.15;
  // G1: the frac of the fold it retracts (a partial gear's stowed wheel rolls on its exposed tyre), and the lift: the
  // drawn fold's MEASURED rise of the wheel's lowest point (params.retract.lift, the join's) - else the frame's rule,
  // the lift to the highest of the wheel's members' anchors plus its radius, times the fraction
  const RFRAC = RET ? (RET.frac > 0 && RET.frac < 1 ? RET.frac : 1) : 1, RSEMI = RFRAC < 1;
  const GAMPH = !!(RET && def.parts && def.parts.amph);
  if (RET) {
    const isMainN = new Set(def.refs.mains || []);
    // (TAIL-RETRACT: a taildragger's tailwheel stays down - only its mains swing; the ultralight monowheel's too)
    // (AMPH-FLOATS: a quadricycle's second nose wheel, refs.tw2, retracts with the first - no land retract has a tw2)
    for (const i of [...(def.refs.mains || []), ...(RET.fixedTw || RET.tail ? [] : [def.refs.tw])]
                    .concat(!(RET.fixedTw || RET.tail) && def.refs.tw2 != null && def.refs.tw2 >= 0 ? [def.refs.tw2] : [])) {
      if (!(i >= 0 && i < n)) continue;
      GW[i] = 1;
      const meas = RET.lift ? (isMainN.has(i) ? RET.lift.mains : RET.lift.nose) : null;
      if (typeof meas === 'number' && isFinite(meas)) { GH[i] = meas; continue; }
      let up = 0;
      for (const b of beams) if (b.a === i || b.b === i) up = Math.max(up, def.nodes[b.a === i ? b.b : b.a].p[1] - def.nodes[i].p[1]);
      GH[i] = (up + def.nodes[i].r) * RFRAC;
    }
  }
  // the effective contact radius: a wheel node's plane rises with the wheel (rC itself is the reset's, untouched)
  const rCe = i => (GR !== null && GW[i] ? rC[i] - GR.lift * GH[i] : rC[i]);
  // SKIS (13 Nov, 29c_ski.js): THE SKI CONTACTS - null without skis (the ground pass never asks: every build without
  // gear.ski flies its old lines, to the bit). Each main's and the third unit's node carries up to two ELEMENTS below
  // it: the ski's bottom (hS) and, on a wheel-ski or a penetration ski, the tyre's (hT). Each element meets the ground
  // by its own law: on hard ground the node's own spring (KGn); on SNOW-MUD's soft layer (the SURFACE code's GROUND_SOFT
  // row) its RUT deepens to SNOW-MUD's sinkage of the load over the element's own area (29c SKI_SOFT: the moving datum) -
  // so a small ski on a heavy aeroplane sinks, its rut's compaction and bulldozing hold it back, and past the hump it planes. A ski slides (its bottom's mu, no brake: the
  // brake reaches the tyre element only), grips sideways with its edges, and the tail / nose ski steers with its wheel.
  // ctl.ski: the wheel-ski's selector (1 down, 0 up; a reset picks the surface's - down on a soft layer).
  const SKI = typeof skiSimMake === 'function' ? skiSimMake(def, n) : null;
  function skiSetHeights() {
    for (const c of SKI.C) { c.hS = skiHeight(SKI, c); rC[c.node] = c.kind === 'plain' ? c.hS : Math.max(c.hS, c.hT); }
  }
  function skiStep(dtF) {
    if (SKI.time > 0) {
      // the selector: the pilot's (ctl.ski 1 / 0), or with none the surface's - down over a soft layer under the mains,
      // up over a hard one (the pilot looking where he will land); a reset snaps to it (the aeroplane parked as set)
      let want = ctl.ski;
      if (want !== 0 && want !== 1) {
        const i3 = SKI.C[0].node * 3, sc0 = world && world.surface ? world.surface(p[i3], p[i3+2]) : -1;
        want = sc0 >= SOFT_MIN && GROUND_SOFT[sc0] && GROUND_SOFT[sc0].skis ? 1 : 0;   // (the snow under the mains: the rows a ski belongs on)
      }
      if (SKI.snap) {   // (the airframe lowered with it: the reset stood it on the skis-down contact)
        SKI.pos = want; SKI.snap = false; skiSetHeights();
        // THE MAINS ONTO THEIR NEW CONTACT, THE THIRD CONTACT STAYS (15 Nov): dy is the mains' gap over the ground at the new
        // contact radius, MEASURED (the game's placement stands the aeroplane on its tyres, a gate's reset on the skis
        // down: neither is assumed), and the airframe turns rigidly about the tail / nose contact (the horizontal axis
        // square to the line from it to the mains) until the mains have come down by it. A uniform drop of the ski's
        // travel pushed the PC-6's mains 6 cm into the ground at its stand and the tail skid with them (38 yields)
        const M = def.refs.mains, tw = def.refs && def.refs.tw != null && def.refs.tw >= 0 ? def.refs.tw : -1;
        let dy = 0;
        if (world && M && M.length === 2) {
          for (const i of M) dy += 0.5 * (p[i*3+1] - world.terrainH(p[i*3], p[i*3+2]) - rC[i]);
          if (dy > -1e-4 && dy < 1e-4) dy = 0;
        }
        if (dy !== 0 && tw >= 0 && M && M.length === 2) {
          const px = p[tw*3], py = p[tw*3+1], pz = p[tw*3+2];
          const dx = 0.5 * (p[M[0]*3] + p[M[1]*3]) - px, dz = 0.5 * (p[M[0]*3+2] + p[M[1]*3+2]) - pz, L = hyp2(dx, dz) || 1e-9;
          const ax = -dz / L, az = dx / L, th = -dy / L, cs = CORE_MATH.cos(th), sn = CORE_MATH.sin(th);
          for (let i = 0; i < n; i++) {   // Rodrigues, the axis (ax, 0, az) through the third contact
            const rx = p[i*3] - px, ry = p[i*3+1] - py, rz = p[i*3+2] - pz, dot = ax * rx + az * rz;
            const cx = -az * ry, cy = az * rx - ax * rz, cz = ax * ry;   // axis x r
            p[i*3]   = px + rx * cs + cx * sn + ax * dot * (1 - cs);
            p[i*3+1] = py + ry * cs + cy * sn;
            p[i*3+2] = pz + rz * cs + cz * sn + az * dot * (1 - cs);
          }
        } else if (dy !== 0) for (let i = 0; i < n; i++) p[i*3+1] -= dy;
      }
      const d = Math.max(-dtF / SKI.time, Math.min(dtF / SKI.time, want - SKI.pos));
      if (d !== 0) { SKI.pos += d; if (SKI.pos > 1) SKI.pos = 1; else if (SKI.pos < 0) SKI.pos = 0; skiSetHeights(); }
    }
    // THE SKI'S PITCH ABOUT ITS AXLE (what the drawing shows; the contact acts through the pivot): on the ground it lies on
    // the surface along its heading; in the air the bungee holds the toe up against the check cable (+inc to the body),
    // the swing a 0.3 s lag; never past the safety cable (droop) nor the check cable
    bodyAxes();
    const thB = Math.asin(Math.max(-1, Math.min(1, -xAft[1])));          // the body's pitch, nose up +
    const hx = -xAft[0], hz = -xAft[2], hL = hyp2(hx, hz) || 1e-9;
    const a = Math.min(1, dtF / 0.3);
    for (const c of SKI.C) {
      const i3 = c.node * 3;
      let tgt = SKI.inc;
      if (c.on) {
        const gh = world ? world.terrainH : null;
        const s = gh ? (gh(p[i3] + 0.5 * hx / hL, p[i3+2] + 0.5 * hz / hL) - gh(p[i3] - 0.5 * hx / hL, p[i3+2] - 0.5 * hz / hL)) : 0;
        tgt = Math.atan(s) - thB;
      }
      if (tgt > SKI.inc) tgt = SKI.inc; else if (tgt < SKI.droop) tgt = SKI.droop;
      c.pitch += (tgt - c.pitch) * a;
    }
    out.ski = SKI.pos; out.skiPitch = SKI.C.map(c => c.pitch); out.skiSink = SKI.C.map(c => c.z);
    out.skiLoad = SKI.C.map(c => c.load); out.skiDy = SKI.C.map(c => c.hS - c.hS0);
  }
  // the ground pass for a ski node (i, its contact c): both elements' normal force, the SKI's share applied here with its
  // own laws (the sole's sliding - no brake -, its edges' side grip, the plough of everything sunk); returns the TYRE's
  // share (0: none), which the wheel pass below rolls, brakes and steers as any wheel (twLine for a tail ski's wheel)
  let skiSoft = false;                                // this node's tyre on a soft layer is the ski's (the wheel pass adds no sink)
  // A0-SKIS (22 Dec): A SKI NODE THE GROUND PASS SKIPS (the cone's and the height box's skips: clear of the ground) touches
  // nothing - skiGround is not called there, and its last contact stayed: out.skiLoad held the ground's load all the flight,
  // and c.on kept the drawn ski lying along the slope instead of on its check cable. Readouts and the drawing only
  function skiAir(c) { c.fnS = c.fnT = 0; c.load = 0; c.on = 0; c.z = 0; }
  function skiGround(c, i, i3, gy, dt) {
    const sc = world && world.surface ? world.surface(p[i3], p[i3+2]) : -1;
    const SO = sc >= SOFT_MIN ? GROUND_SOFT[sc] : undefined, SX = SO !== undefined && SO.skis ? SO : undefined;   // (SX: the row's ski fields)
    skiSoft = SO !== undefined;
    const dS = gy + c.hS - p[i3+1], dT = c.kind === 'plain' ? -1 : gy + c.hT - p[i3+1];   // (the wheel pass's own arithmetic: a tyre element is its wheel, bit for bit)
    let hx = -xAft[0], hz = -xAft[2];
    if (c.third) { const s = (STEER_NEW ? twEff : P_.twSteer) * ctl.dr, cs = CORE_MATH.cos(s), sn_ = CORE_MATH.sin(s);
                   const nx = hx*cs - hz*sn_, nz = hx*sn_ + hz*cs; hx = nx; hz = nz; }
    const hL = hyp2(hx, hz) || 1e-9; hx /= hL; hz /= hL;
    const lx = -hz, lz = hx, vr_ = v[i3]*hx + v[i3+2]*hz, vl = v[i3]*lx + v[i3+2]*lz;
    let FS = 0, FT = 0, Rp = 0, zMax = 0;
    if (SO !== undefined) {
      // SNOW-MUD'S LAYER: each element on the node's spring from its rut's floor; the rut deepens to the layer's sinkage
      // of that load (groundSinkPlate over the sole's area, groundSinkWheel for the tyre), plastic, never past zMax
      const S = SKI_SOFT.at(SO, SX, vr_);
      SKI_SOFT.relax(c.eS, vr_, dt); SKI_SOFT.relax(c.eT, vr_, dt);
      if (dS > c.eS.zc) {
        FS = KGn[i] * (dS - c.eS.zc);
        SKI_SOFT.sink(c.eS, SKI_SOFT.plate(SO, SX, FS, c.A, c.W, vr_), dt);
      }
      if (FS > 0 || dS > 0) { Rp += SKI_SOFT.resist(S, SX, c.W, c.eS.zc, true); zMax = c.eS.zc; }
      if (dT > c.eT.zc) {
        FT = KGn[i] * (dT - c.eT.zc);
        if (SKW[i] === 0) softWheel(i, !c.third);
        groundSinkWheel(S, FT, SKW[i], SKDIA[i], SKA[i]); SKI_SOFT.sink(c.eT, GROUND_SINK.z, dt);
      }
      if (FT > 0 || dT > 0) {
        Rp += SKI_SOFT.resist(S, SX, SKW[i], c.eT.zc, false); if (c.eT.zc > zMax) zMax = c.eT.zc;
        // (DEEP SNOW: the tyre through the ski shoves the snow ahead as SNOW-MUD's wheel does - groundBullWheel on a row
        //  with `bull`, at the tyre's own rut; the sole has its plough and planing instead)
        if (SO.bull && c.eT.zc > 0) Rp += groundBullWheel(SO, c.eT.zc, SKW[i], SKDIA[i], vr_);
      }
      if (!softLive) { out.softZ = 0; out.softF = 0; SOFTW[0] = SOFTW[1] = SOFTW[2] = SOFTW[3] = 0; out.softW = SOFTW; softLive = true; }   // (SNOW-MUD's readouts, opened as their wheel branch opens them; a posed ski writes no softW slot - their rule)
      if (zMax > out.softZ) out.softZ = zMax;
      out.softF += Rp;
    } else {
      if (dS > 0) FS = KGn[i] * dS;
      if (dT > 0) FT = KGn[i] * dT;
    }
    c.z = zMax;
    const Fs = FS + FT;
    if (!(Fs > 0)) { c.fnS = c.fnT = 0; c.load = 0; c.on = 0; return 0; }
    let Fn = Fs - CGn[i] * v[i3+1];
    if (Fn < 0) Fn = 0;
    // (an element that does not touch carries exactly nothing: Fn - Fn FS / FS can be an ulp over zero, and a straight
    // ski's tyre share must be none - else the wheel pass brakes it)
    const fS = FT > 0 ? (FS > 0 ? Fn * FS / Fs : 0) : Fn, fT = FT > 0 ? Fn - fS : 0;
    c.fnS = fS; c.fnT = fT; c.load = Fn; c.on = 1;
    if (!(fS > 0) && !(Rp > 0)) return fT;
    if (out.gndDump) out.gndPitch -= (p[i3] - out.gndCgx) * fS;
    f[i3+1] += fS;
    cIy += fS * dt;
    // along: the sole sliding (GROUND_SKI_MU: its breakout under 0.3 m/s; no brake reaches it) and the plough of every
    // sunk element
    const avr = Math.abs(vr_), MU = (sc >= 0 && GROUND_SKI_MU[sc]) || (sc === 4 ? SKI_WATER_MU : GROUND_SKI_MU[0]);
    let mS = MU[0];
    if (SKI.alu && SX !== undefined && mS < SKI_ALU_MU[0]) mS = SKI_ALU_MU[0];
    if (avr < 0.3) { const m0 = SKI.alu && SX !== undefined ? SKI_ALU_MU[1] : MU[1]; if (m0 > mS) mS = m0; }
    let kR = mS * fS / Math.max(avr, 0.2) + Rp / Math.max(avr, 0.3);
    if (kR > m[i] / dt) kR = m[i] / dt;
    // across: the ski's edges and runners (Coulomb, a 0.15 m/s drift - "sideways drift in turns is normal")
    const lS = SX !== undefined ? SX.lat : (SKI_LAT[sc] != null ? SKI_LAT[sc] : SKI_LAT[0]);
    // (its side force builds with the slip angle - the runners and edges as a keel, SKI_RULES.cn per radian - up to the
    // Coulomb limit: the tyre's own law, G1844, with a ski's slope; a bang-bang edge gave no yaw damping on a take-off)
    let kL = lS * fS / Math.max(Math.abs(vl), 0.15, avr * lS / SKI_RULES.cn) + 0.5 * Rp / Math.max(avr, 0.3);
    if (kL > m[i] / dt) kL = m[i] / dt;
    f[i3]   -= kR*vr_*hx + kL*vl*lx;
    f[i3+2] -= kR*vr_*hz + kL*vl*lz;
    return fT;
  }

  // GEAR-LEVER (the user, 13 Nov: "a wheels-down water landing is a real hazard in the physics (it noses over)"): AN
  // AMPHIBIAN'S WHEELS IN THE WATER. Its hull (a boat's, the floats') is the water's (32_hydro hydroSolverPass); its
  // wheels were not - a wheels-down alighting ran on the hull as if they were up. Each tyre under the surface is the
  // wet body's bluff plate (32_hydro WB_*: Cd 1.0 on the immersed chord x half the radius across the flow in the wheel's
  // plane, Cd 1.2 on the immersed disc across it, its displaced volume), at the contact plane the retraction leaves
  // it (rCe: stowed it rides up into the hull). Low under the CG, its drag is the nose-over moment every gear-down
  // amphibian landing shows. Explicit as the wet body's is: a node's force against its own velocity stops it at most
  // over the step (the slamCap). Only an amphibian (parts.amph with a retraction and a hull or floats): every other
  // build runs nothing here
  // (only the tyre's EXPOSED part ploughs: the drop below its stowed place, GH x pos - stowed flush in the float, none;
  // AMPH-FLOATS only for now: the hull amphibian's (the Super Petrel's, validated) water runs keep their numbers until
  // its baselines are re-blessed with it)
  const AW_CD = 1.0, AW_CDS = 1.2, AW_W = 0.5, AW_RHO = 1000;
  const AW_ON = GAMPH && !!(def.spec && def.spec.gear && def.spec.gear.type === 'floats');
  let AWI = null;
  function amphWheelWater(dtS) {
    if (AWI === null) { AWI = []; for (let i = 0; i < n; i++) if (GW[i] && def.nodes[i].r > 0) AWI.push(i); }
    const Mn = def.refs.mains || [];
    let ax = 0, ay = 0, az = 1;
    if (Mn.length === 2) { const a = Mn[0] * 3, b = Mn[1] * 3; ax = p[b] - p[a]; ay = p[b+1] - p[a+1]; az = p[b+2] - p[a+2];
      const L = Math.sqrt(ax * ax + ay * ay + az * az) || 1; ax /= L; ay /= L; az /= L; }
    let drag = 0;
    for (const i of AWI) {
      const i3 = i * 3, R = def.nodes[i].r, wy = world.waterH(p[i3], p[i3+2], simT);
      if (!(wy > -1e8)) continue;
      const d = Math.min(2 * R, wy - (p[i3+1] - R) - (GR ? GR.lift * GH[i] : 0), GR ? GH[i] * GR.pos : 2 * R);
      if (!(d > 0)) continue;
      const wT = AW_W * R, th = 2 * Math.acos(Math.max(-1, Math.min(1, 1 - d / R))), seg = 0.5 * R * R * (th - CORE_MATH.sin(th));
      const vx = v[i3], vy = v[i3+1], vz = v[i3+2], va = vx * ax + vy * ay + vz * az;
      const px = vx - va * ax, py = vy - va * ay, pz = vz - va * az, Vm = Math.sqrt(vx * vx + vy * vy + vz * vz);
      const kP = 0.5 * AW_RHO * AW_CD * wT * d * Vm, kS = 0.5 * AW_RHO * AW_CDS * seg * Vm;
      let Fx = -kP * px - kS * va * ax, Fy = -kP * py - kS * va * ay, Fz = -kP * pz - kS * va * az;
      if (Vm > 1e-6) {
        const fa = (Fx * vx + Fy * vy + Fz * vz) / Vm, cap = m[i] * Vm / dtS;
        if (fa < -cap) { const k = (-fa - cap) / Vm; Fx += k * vx; Fy += k * vy; Fz += k * vz; }
      }
      f[i3] += Fx; f[i3+1] += Fy + AW_RHO * 9.81 * seg * wT; f[i3+2] += Fz;
      drag += Math.hypot(Fx, Fz);
    }
    out.amphWheelDrag = drag;
  }
  function gearStep(dtF) {
    // the squat switch: any wheel within 3 cm of its (effective) ground
    let wow = false;
    for (let i = 0; i < n; i++) if (GW[i]) { const gh = world ? world.terrainH(p[i*3], p[i*3+2]) : 0; if (p[i*3+1] - rCe(i) - gh < 0.03) { wow = true; break; } }
    GR.wow = wow;
    // WS-496: THE EMERGENCY EXTENSION'S HANDLE (the cockpit's red knob, the gearEmg key): ctl.gearEmg set by the hand blows
    // the gear down as gearEmergency() does (the autopilot's door); a reset clears it with the rest
    if (ctl.gearEmg && !GR.emerg) { GR.emerg = true; ctl.gear = 1; }
    const want = GR.emerg || ctl.gear !== 0 ? 1 : 0;
    const target = want < GR.pos && wow ? GR.pos : want;
    const rate = GR.emerg ? 1 / (GEAR_EMERG_T[RET.emerg] || 10)
               : (RET.act === 'manual' || GR.power) ? 1 / RET.time : 0;
    const d = Math.max(-rate * dtF, Math.min(rate * dtF, target - GR.pos));
    GR.moving = d > 0 ? 1 : d < 0 ? -1 : 0;
    GR.pos += d;
    if (GR.pos > 1) GR.pos = 1; else if (GR.pos < 0) GR.pos = 0;
    GR.lift = 1 - GR.pos;
    GR.cda[0] = P_.fusCdA[0] - RET.cdA * RFRAC * GR.lift + GEAR_TRANSIT_K * RET.cdA * CORE_MATH.sin(Math.PI * GR.pos);   // G1: a partial gear keeps (1 - frac) of its drag up
    if (WB) WB.lift = GH.map((h, i) => GW[i] ? GR.lift * h : 0);
    // published on `out` (the physics worker's snapshot carries out whole: the page's lamps, horn and swing read these)
    out.gear = GR.pos; out.gearMov = GR.moving; out.gearWow = wow ? 1 : 0; out.gearEmerg = GR.emerg ? 1 : 0;
    if (GAMPH) out.gearAmph = 1;   // GEAR-LEVER: an amphibian (the dash's blue lamps, the advisory; no horn) - the key only then
  }
  // THE CRASH (G1470): when a member other than the nose's BREAKS (noseB: the nose crushing round a trunk is a dent), when
  // the contacts' push passes CRASH_G (the impact's g above, over 50 ms; FAR 23.561's 9 g forward ultimate is what the
  // cabin is built to survive, so past it the occupants are in an accident whatever the airframe did), or when the
  // airframe has soaked up CRASH_J of plastic work (a 3 m/s taxi into a trunk spends 0.7-1.1 kJ, a 5 m/s one 1.5-2).
  // Under all three a set is a DENT (DMG.dented): the aeroplane taxies on, bent. A prop strike stops its engine and is
  // not a crash on its own (a nose-over on the ground is a crash only if it breaks something).
  const CRASH_G = 9, CRASH_J = 1500;
  const DMG_SUNK = 0.5;   // m: WS-174, the wreck's highest node this far under the surface is out of sight (wreck_debris.js SUNK)
  // G3505 (DC3-BUILD, 2026-10-23): ...AND ON A HEAVY AEROPLANE THE WORK IS IN PROPORTION. 1.5 kJ is a light aeroplane's
  // crushed nose (11 t at 0.5 m/s carries 1.4 kJ): above CRASH_J_KG of mass the threshold grows with it. Every aeroplane
  // at or under 3 t (the whole fleet): 1500, the same comparison. Set once the mass is summed (below)
  const CRASH_J_KG = 3000;
  let crashJ = CRASH_J;
  // G1835 (DMG-D2b): the AIRFRAME's plastic work - the gear's is its energy absorber doing its job (§7.3: a spring-steel
  // leg spreads, an oleo bottoms; a gear joint's crush past its limit is its bracket), not the airframe crushing. Summed
  // only once the total has passed CRASH_J (one pass over the beams, then the answer)
  const gearB = new Uint8Array(nb);
  for (let bi = 0; bi < nb; bi++) if (beams[bi].cls === 'gear') gearB[bi] = 1;
  function airWork() { let w = 0; for (let bi = 0; bi < nb; bi++) if (!gearB[bi]) w += DMG.wB[bi]; return w; }
  function dmgFrame(dtFrame) {
    const gC = dtFrame > 0 ? Math.hypot(cIx, cIy, cIz) / (totalM * 9.81 * dtFrame) : 0;
    cIx = cIy = cIz = 0;
    gF += (gC - gF) * Math.min(1, dtFrame / 0.05);
    if (noseGnd) {
      const g = noseGnd; noseGnd = 0;
      for (let k = 0; k < eng.length; k++) if (((g & 1) && NOSE_ENG.includes(k)) || (g & (2 << k))) propStrike(k, 'ground', propRK(k), 'soft');
    }
    if (gF > DMG.gPeak) DMG.gPeak = gF;
    // a holed hull slice (GEAR-WATER 2's S8.br: the slam past its skin's breach pressure) is skin damage - a dent
    if (typeof WB !== 'undefined' && WB && WB.slices) { let h = 0; for (const S8 of WB.slices) if (S8.br) h++; DMG.holed = h; }
    if (DMG.yields || DMG.dents || DMG.holed) DMG.dented = true;
    // G1898: with the layer off there is no crash ending either (a 9 g impact flew on in master: off = master's game)
    if (DMG.crashed || !DMG_ON) return;
    const why = DMG.primary ? 'a ' + (DMG.firstPrimary.cls || 'member') + ' member broke'
      : gF > CRASH_G ? 'an impact of ' + gF.toFixed(0) + ' g'
      : DMG.work > crashJ && airWork() > crashJ ? 'the airframe crushed (' + (airWork() / 1000).toFixed(1) + ' kJ of plastic work)' : null;
    if (why) { DMG.crashed = true; DMG.reason = why; DMG.at = simT; }
  }
  // ...and the flight is OVER once the wreck has come to rest (the CG under 1 m/s) or 4 s after the crash: the game
  // ends it there (app.js endFlight('crashed')), so the card shows the aeroplane bent as it lies, not the first
  // millisecond of the impact
  // DMG-FALL (the user, 25 Oct: "detached parts hang metres high"): ...and the PIECES' rest, for the game's watch
  // (app.js): DMG.rest = the time every node has been under 0.3 m/s for 0.5 s (null while one moves), DMG.fall = a node
  // still coming down faster than 3 m/s (a piece in the air: the watch's cap waits for it). The CG's rest
  // above ends the flight's physics verdict, not the picture: a part flung off, or the halves of a break-up in the air
  // (over at the parting, 30_solver.js compEvent), still fall when the CG has stopped. Read only after a crash (n nodes)
  function dmgOver() {
    if (!DMG.crashed) return;
    if (!DMG.over) {
      let x = 0, y = 0, z = 0;
      for (let i = 0; i < n; i++) { x += v[i*3] * m[i]; y += v[i*3+1] * m[i]; z += v[i*3+2] * m[i]; }
      if (simT - DMG.at > 4 || (simT - DMG.at > 0.5 && Math.hypot(x, y, z) / totalM < 1)) DMG.over = true;
    }
    let v2 = 0, vd = 0;
    for (let i = 0; i < n * 3; i += 3) { const s = v[i] * v[i] + v[i+1] * v[i+1] + v[i+2] * v[i+2]; if (s > v2) v2 = s; if (-v[i+1] > vd) vd = -v[i+1]; }
    DMG.fall = vd > 3;
    if (v2 > 0.09) { DMG.restFrom = null; DMG.rest = null; }
    else { if (DMG.restFrom === null) DMG.restFrom = simT; if (DMG.rest === null && simT - DMG.restFrom >= 0.5) DMG.rest = simT; }
    // WS-174 THE WRECK SINKS (the user, 6 Dec: a crashed aeroplane in the water sinks until it is out of sight): the crash
    // over, the wet body lets its air go (32_hydro.js WB_WRECK_TAU). DMG.sinking while it goes down; DMG.sunk the time its
    // highest node is DMG_SUNK under the surface - out of sight, the debris' own rule (wreck_debris.js SUNK): the page
    // hides it there and its watch ends the flight. It is SINKING while it still goes down: its depth (the highest node
    // under the surface) has made a new mark, 2 cm past the last, within four flooding times - a slow wreck sinking at a few
    // cm/s is still sinking; one on the bed short of out of sight (a shallow lake), or held at the surface, no longer is
    // four flooding times after its last mark: it lies there. A wreck on land, or a flight with no crash,
    // never reaches this: the base's bits.
    if (DMG.over && WB && world && typeof world.waterH === 'function') {
      if (!WB.wreck) { WB.wreck = true; DMG.wreckAt = simT; DMG.deepAt = simT; }
      if (DMG.sunk === null) {
        let top = -Infinity, cx = 0, cy = 0, cz = 0;
        for (let i = 0; i < n; i++) { if (p[i*3+1] > top) top = p[i*3+1]; cx += p[i*3] * m[i]; cy += p[i*3+1] * m[i]; cz += p[i*3+2] * m[i]; }
        const hw = world.waterH(cx / totalM, cz / totalM, simT);
        if (hw > -1e8) {
          const d = hw - top;
          if (DMG.deep === null) DMG.deep = d;
          else if (d > DMG.deep + 0.02) { DMG.deep = d; DMG.deepAt = simT; }
          // ...AND ITS MASS'S: a wreck goes down one end first - the user's Cub held its tail up at 2.9 m for 22 s while its
          // CG went down a metre (8 Dec, the WATERDAMP trace) - so a new mark of the CG's depth is going down too
          const dc = hw - cy / totalM;
          if (DMG.deepCg === null) DMG.deepCg = dc;
          else if (dc > DMG.deepCg + 0.02) { DMG.deepCg = dc; DMG.deepAt = simT; }
          if (d > DMG_SUNK) DMG.sunk = simT;
        }
      }
      DMG.sinking = DMG.sunk === null && !!WB.wet && simT - DMG.deepAt <= 4 * HYDRO.WB_WRECK_TAU;
    }
  }
  const _treeScratch = [], _obstScratch = [], _obstRecs = [], _pen = [0, 0, 0, 0];
  // WS-193: the way each node was last pushed out of an obstacle (0 free, 1 up, 2 down, 3 sideways)
  let _obWay = new Uint8Array(0), _obLive = false;
  // the obstacles this frame can touch (G433): the registry's bins round the CG, kept to the shapes
  // whose reach covers the aeroplane's own (a node is never 15 m from the CG) - read once a FRAME,
  // not a substep, and only when low enough for the tallest of them
  // WS-768 FRAME-BOX: the nodes' box this frame, grown by what the fastest node moves in two frames and 1 m (G1330's law,
  // TREE-HITBOX) - worked once a frame on first use, shared by the obstacles' reach (obstFrame) and the trunks (trunkFrame)
  const _fb = new Float64Array(6), _fbRaw = new Float64Array(6);   // x0 x1 y0 y1 z0 z1, padded and (the mutant's) unpadded
  let _fbOk = false, _fbMg = 0, _fbV = 0;   // _fbV: the fastest node's speed (propTrunk's travel)
  function frameBox(dtFrame) {
    if (_fbOk) return _fb;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity, v2 = 0;
    for (let i = 0; i < n; i++) {
      const x = p[i*3], y = p[i*3+1], z = p[i*3+2];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
      const s2 = v[i*3]*v[i*3] + v[i*3+1]*v[i*3+1] + v[i*3+2]*v[i*3+2]; if (s2 > v2) v2 = s2;
    }
    const mg = 1 + 2 * Math.sqrt(v2) * dtFrame;
    _fb[0] = x0 - mg; _fb[1] = x1 + mg; _fb[2] = y0 - mg; _fb[3] = y1 + mg; _fb[4] = z0 - mg; _fb[5] = z1 + mg;
    _fbRaw[0] = x0; _fbRaw[1] = x1; _fbRaw[2] = y0; _fbRaw[3] = y1; _fbRaw[4] = z0; _fbRaw[5] = z1;
    _fbMg = mg; _fbV = Math.sqrt(v2); _fbOk = true;
    return _fb;
  }
  // WS-768 OBST-NEAR: an obstacle ARMS the frame only when it is IN REACH - its footprint (the grid's rectangle or its pieces'
  // boxes, turned by its yaw: where 29_obstacles penetration can push at all) meets the frame box in plan, and its top
  // (y0 + top, penetration's own cull) is not under the box's floor. (Its xr circle would arm a C172 with a car 8 m abeam:
  // the car's 2.4 m circle against its 0.9 m half-width.) The list (the 15 m round the CG) is kept as it was, for the contact, the nose and their bits; only
  // armFrame's armO reads _obNear. A frame with nothing in reach has no obstacle contact by construction; before, any record
  // in the list armed every frame (a car 8 m abeam a standing C172: +3 ms a step, the same bits - Engines' standobst-1).
  // params.obstArmOld true = the old rule (any record arms); params.obstArmMg0 true = the mutant (no margin, no travel)
  const OBN_OLD = P_.obstArmOld === true, OBN_MG0 = P_.obstArmMg0 === true;
  let _obNear = false, _obNearN = 0;
  function obstFrame(dtFrame) {
    _obstRecs.length = 0; _obNear = false; _obNearN = 0;
    if (!world || !world.obstacles || !world.obstacles.count || p[1] >= world.obstacles.maxTop + 3) return;
    const OB = world.obstacles, near = OB.near(p[0], p[2], _obstScratch);
    for (const id of near) {
      const r = OB.get(id); if (!r) continue;
      const dx = r.x - p[0], dz = r.z - p[2], reach = r.shape.xr + 15;
      if (dx * dx + dz * dz > reach * reach) continue;
      if (p[1] > r.y0 + r.shape.top + 15) continue;
      _obstRecs.push(r);
    }
    if (!_obstRecs.length) return;
    if (OBN_OLD) { _obNear = true; _obNearN = _obstRecs.length; return; }
    let B = frameBox(dtFrame);
    if (OBN_MG0) B = _fbRaw;
    for (const r of _obstRecs) {
      if (B[2] > r.y0 + r.shape.top) continue;
      if (obMeets(r, B)) _obNearN++;
    }
    _obNear = _obNearN > 0;
  }
  // can any node in the box B (x0 x1 y0 y1 z0 z1) be pushed by record r this frame? Asked as penetration asks it, a little wider:
  // the xr circle first (its cull), then the box turned into the shape's own frame (lx = dx c - dz s, lz = dx s + dz c: its four
  // corners' extent, never narrower than the box) and its heights over the foot - and a grid shape answers from its OCCUPIED
  // cells, a column whose lo..hi meets those heights (a hangar is hollow: a plane standing inside it is in reach of its walls
  // only), a pieces shape from each piece's own box
  function obMeets(r, B) {
    const S = r.shape;
    const qx = r.x < B[0] ? B[0] : r.x > B[1] ? B[1] : r.x, qz = r.z < B[4] ? B[4] : r.z > B[5] ? B[5] : r.z;
    if ((r.x - qx) * (r.x - qx) + (r.z - qz) * (r.z - qz) > S.xr * S.xr) return false;
    const c = r.c, s = r.s, ya = B[2] - r.y0, yb = B[3] - r.y0;
    let lx0 = Infinity, lx1 = -Infinity, lz0 = Infinity, lz1 = -Infinity;
    for (let k = 0; k < 4; k++) {
      const dx = (k & 1 ? B[1] : B[0]) - r.x, dz = (k & 2 ? B[5] : B[4]) - r.z;
      const ux = dx * c - dz * s, uz = dx * s + dz * c;
      if (ux < lx0) lx0 = ux; if (ux > lx1) lx1 = ux; if (uz < lz0) lz0 = uz; if (uz > lz1) lz1 = uz;
    }
    if (S.pieces) {
      for (const pc of S.pieces) { const b = pc.bb; if (b[3] < lx0 || b[0] > lx1 || b[5] < lz0 || b[2] > lz1 || b[4] < ya || b[1] > yb) continue; return true; }
      return false;
    }
    const i0 = Math.max(0, Math.floor((lx0 - S.ox) / S.cell)), i1 = Math.min(S.nx - 1, Math.floor((lx1 - S.ox) / S.cell));
    const j0 = Math.max(0, Math.floor((lz0 - S.oz) / S.cell)), j1 = Math.min(S.nz - 1, Math.floor((lz1 - S.oz) / S.cell));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * S.nx + i;
      if (S.hi[k] < S.lo[k] || S.hi[k] < ya || S.lo[k] > yb) continue;
      return true;
    }
    return false;
  }
  // THE TRUNKS THIS FRAME CAN TOUCH (G1330, TREE-HITBOX): world.treeHits' trunks whose circle comes within the
  // aeroplane's box (its nodes' extent + what it moves in a frame + 1 m) and whose foot..top spans its nodes' heights,
  // read once a FRAME into a fixed buffer (no allocation); each trunk from its centre's cell, so once. Over the woods
  // at height the buffer is empty and the substep's beam walk is skipped whole
  const TK_CAP = 512, _tk = new Float64Array(TK_CAP * 5), PR_CAP = 8192, _pr = new Int32Array(PR_CAP * 2);
  let _tkN = 0, _prN = 0, _tkHits = 0;
  function trunkFrame(dtFrame) {
    _tkN = 0; _prN = 0;
    const TH = world && world.treeHits, TL = TH && TH.list;
    if (!TL || !TL.length) return;
    const FB = frameBox(dtFrame);   // WS-768: the box obstFrame shares (the same numbers this loop worked out itself)
    const x0 = FB[0], x1 = FB[1], y0 = FB[2], y1 = FB[3], z0 = FB[4], z1 = FB[5], mg = _fbMg;
    for (let s = 0; s < TL.length && _tkN < TK_CAP; s++) {
      const S = TL[s];
      if (y0 > S.top || x1 < S.x0 || x0 > S.x1 || z1 < S.z0 || z0 > S.z1) continue;
      const A = S.arr, c = S.cell, a0 = Math.max(0, Math.floor((x0 - 0.6) / c) - S.cx0), a1 = Math.min(S.nx - 1, Math.floor((x1 + 0.6) / c) - S.cx0);
      const b0 = Math.max(0, Math.floor((z0 - 0.6) / c) - S.cz0), b1 = Math.min(S.nz - 1, Math.floor((z1 + 0.6) / c) - S.cz0);
      for (let bz = b0; bz <= b1; bz++) for (let ax = a0; ax <= a1; ax++) {
        const cell = bz * S.nx + ax;
        for (let j = S.start[cell], j1 = S.start[cell + 1]; j < j1 && _tkN < TK_CAP; j++) {
          const o = S.idx[j] * 5, tx = A[o], tz = A[o+1], R = A[o+3];
          if ((Math.floor(tz / c) - S.cz0) * S.nx + (Math.floor(tx / c) - S.cx0) !== cell) continue;   // its centre's cell: once
          if (tx + R < x0 || tx - R > x1 || tz + R < z0 || tz - R > z1 || A[o+4] < y0 || A[o+2] - 1 > y1) continue;
          const q = _tkN++ * 5; _tk[q] = tx; _tk[q+1] = tz; _tk[q+2] = A[o+2]; _tk[q+3] = R; _tk[q+4] = A[o+4];
        }
      }
    }
    // ...and paired once with the beams whose box (this frame's, padded by the frame's motion) its circle meets: the
    // substeps walk the pairs alone (a trunk under the wingtip is a few beams, not all 389)
    if (_tkN) for (let bi = 0; bi < beams.length && _prN < PR_CAP; bi++) {
      const b = beams[bi], ia = b.a * 3, ib = b.b * 3;
      if (b.broken) continue;                        // G1470: a broken member is two loose ends, not a bar
      const bx0 = Math.min(p[ia], p[ib]) - mg, bx1 = Math.max(p[ia], p[ib]) + mg, bz0 = Math.min(p[ia+2], p[ib+2]) - mg, bz1 = Math.max(p[ia+2], p[ib+2]) + mg;
      const by0 = Math.min(p[ia+1], p[ib+1]) - mg, by1 = Math.max(p[ia+1], p[ib+1]) + mg;
      for (let k = 0; k < _tkN && _prN < PR_CAP; k++) {
        const o = k * 5, R = _tk[o+3];
        if (_tk[o] + R < bx0 || _tk[o] - R > bx1 || _tk[o+1] + R < bz0 || _tk[o+1] - R > bz1 || _tk[o+4] < by0 || _tk[o+2] - 1 > by1) continue;
        _pr[_prN * 2] = bi; _pr[_prN * 2 + 1] = k; _prN++;
      }
    }
    if (_tkN && DMG_ON) propTrunk(_fbV * dtFrame);   // (WS-768: the speed frameBox worked out, as this loop's own v2 was)
  }
  // G1470: A PROP STRIKE - a trunk in an engine's disc stops it (graded by DMG-DRIVE, driveStrike). G2035 (DMG-DRIVE2):
  // THE DISC IS WHERE THE BLADES ARE. The disc (diameter PR.D) stands at the engine's thrust nodes (the flange) across the
  // hub's depth (GEN_NOSE.hub, the spec's material: a tractor's hub ahead of its flange, an engine without a nose either
  // side of it); a trunk strikes once its circle reaches that band (or passed it within the frame's travel), and the
  // BITE is the blade's span it meets: the disc's radius less the distance from the hub's axis to the trunk's nearest point
  // in the band (its chord there across, its foot or top up or down) - at most R, the whole blade. Before, the band ran
  // from 0.2 m behind the thrust nodes to 1 m ahead and the bite was the circle's lateral overlap R + r - lat: the user's
  // Cub's 3 m/s trunk taxi was graded 0.87-0.95 m BEFORE the trunk reached the flange (0.2-0.3 s before the spinner
  // touched; the engine seized there) at a bite of 1.31 R. Only when trunkFrame found trunks in reach, never in the air
  const ENG_N = def.refs.engine || [], ENG_K = def.refs.engineOf || ENG_N.map(() => 0);
  function propTrunk(trav) {
    bodyAxes();
    let hx = -xAft[0], hz = -xAft[2]; const hl = Math.hypot(hx, hz) || 1; hx /= hl; hz /= hl;
    const Rp = PR.D / 2, th = DRV.sp.hub;
    for (let k = 0; k < eng.length; k++) {
      if (eng[k].seized && DRV.st[k].strike === 'separation') continue;   // G1826: an engine stopped by an overspeed still strikes (a stopped prop in a trunk is a strike: the bill's teardown)
      let cx = 0, cy = 0, cz = 0, c = 0;
      for (let j = 0; j < ENG_N.length; j++) if ((ENG_K[j] | 0) === k) { const e = ENG_N[j] * 3; cx += p[e]; cy += p[e+1]; cz += p[e+2]; c++; }
      if (!c) continue;
      cx /= c; cy /= c; cz /= c;
      const a0 = NOSE && NOSE[k] ? 0 : -th, a1 = th;  // the hub's band along the heading, from the thrust nodes
      for (let t = 0; t < _tkN; t++) {
        const o = t * 5, rT = _tk[o+3], dx = _tk[o] - cx, dz = _tk[o+1] - cz, ax = dx * hx + dz * hz;
        if (ax - rT > a1 || ax + rT < a0 - trav) continue;
        const e = ax > a1 ? ax - a1 : ax < a0 ? a0 - ax : 0, h = e < rT ? Math.sqrt(rT * rT - e * e) : 0;
        const lat = Math.hypot(dx - ax * hx, dz - ax * hz), ly = Math.max(0, lat - h);
        const vy = _tk[o+2] > cy ? _tk[o+2] - cy : _tk[o+4] < cy ? cy - _tk[o+4] : 0, dmin = Math.hypot(ly, vy);
        if (dmin >= (PRX ? propRK(k) : Rp)) continue;
        propStrike(k, 'trunk', (PRX ? propRK(k) : Rp) - dmin, 'rigid');   // the blade's span the trunk meets (G1826's grade on it)
        break;
      }
    }
  }
  function propStrike(k, what, bite, surf) {
    if (NO_PROP) return;
    if (DRV) { driveStrike(k, what, bite, surf); return; }   // G1826 (DMG-DRIVE): graded on the bite and the tip speed
    const e = eng[k]; if (!e || e.seized) return;
    e.seized = true; e.running = false; e.crank = 0;
    DMG.propStrike = true; if (!DMG.propAt) DMG.propAt = { eng: k, what, t: simT };
    if (!DMG.noseAt) noseAt('prop', surf || 'soft', bite || 0, 3);   // NOSE-STRIKE (no drivetrain: a strike stops it)
  }
  // NOSE-STRIKE (9 Nov): the first nose contact - { t, what: 'prop' | the nose's layer ('spinner', 'cowl', ...), surf,
  // bite (m), tier (GEN_DRIVE_STRIKE's index, 0 inside the allowance) }. NOT ENUMERABLE (as DMG.structural): the damage
  // object's copies, digests and the worker's publish see nothing new; node's rigs (tools/_accept_detect.js) read it
  let noseAtV = null;
  Object.defineProperty(DMG, 'noseAt', { configurable: true, enumerable: false, get: () => noseAtV, set: v => { noseAtV = v; } });
  function noseAt(what, surf, bite, tier) { noseAtV = { t: simT, what, surf, bite: +bite || 0, tier: tier | 0 }; }
  // G2105 (WATER-DAMP): THE PROP IN THE WATER. The prop strike existed only on the ground (noseGnd, the trunk): a ditched
  // aeroplane whose disc went under kept its full thrust if the power was left on (729 N at 0.6 throttle on the user's
  // Cub, measured by WATER-LOOK) - the "engine still running" the user saw rock the wreck. Water is 800 times the air: a
  // blade that meets it at any power is a sudden stoppage (Lycoming SB 533: a strike includes water, engine running or
  // not), so once a frame, on a frame the water can reach (the wet body armed, or the floats wet), each engine's DISC'S
  // LOWEST POINT - its thrust nodes' centre, R down in the disc's plane (DMG-DRIVE's own geometry, G1826) - is asked
  // against the water there: under it, the engine STOPS (running off, the starter's crank cut) and stays stopped while
  // the disc is in the water (`drown`: a key, a swing or the pilot's checklist cannot start it - setEngine's canRun);
  // WITH THE DAMAGE LAYER ON it is a prop strike as the ground's (seized for good, DMG.propAt 'water'); OFF, a stall:
  // nothing breaks and the key can start it again once the disc is clear. out.propWet: the engines' mask, written only
  // on an armed frame (a dry flight's `out` never carries it). One waterH sample per engine per armed frame.
  // T41b: params.drownOff - an INSTRUMENT's switch, never a build's (no generator or save sets it; like defDampMean): GATE
  // DMGPLOUGH's instrument moves the twin's thrust onto the nose frame (refs.engine), where the disc this asks for is a
  // point 0.17 m over the CG less a prop's radius - in the water at rest - and the instrument never left the slipway
  function propWater() {
    if (def.params.drownOff || !world || typeof world.waterH !== 'function' || !(wetArm || (HY && HY.wet > 0))) {
      for (let k = 0; k < eng.length; k++) if (eng[k].drown) eng[k].drown = false;
      return;
    }
    bodyAxes();
    const ay = -xAft[1], dl = Math.max(0.2, Math.sqrt(Math.max(0, 1 - ay * ay)));
    const dx = (-xAft[0]) * ay / dl, dy = (-1 + ay * ay) / dl, dz = (-xAft[2]) * ay / dl, Rp = PR.D / 2;
    let mask = 0;
    for (let k = 0; k < eng.length; k++) {
      const e = eng[k];
      let cx = 0, cy = 0, cz = 0, c = 0;
      for (let j = 0; j < ENG_N.length; j++) if ((ENG_K[j] | 0) === k) { const q = ENG_N[j] * 3; cx += p[q]; cy += p[q+1]; cz += p[q+2]; c++; }
      if (!c) { e.drown = false; continue; }
      const Rk = PRX ? propRK(k) : Rp, lx = cx / c + Rk * dx, ly = cy / c + Rk * dy, lz = cz / c + Rk * dz, w = world.waterH(lx, lz, simT);
      e.drown = w > -1e8 && w > ly;
      if (!e.drown) continue;
      mask |= 1 << k;
      if (DMG_ON) propStrike(k, 'water');
      e.running = false; e.crank = 0;
    }
    out.propWet = mask;
  }
  // G194: `eng` is null (every engine running, full lever — bit-identical to
  // before) or [{ on, thr }] per engine, a MULTIPLIER on the pilot's `thr`
  // that the pilots never read or write: the player's levers over the
  // pilot's one throttle.
  // G1938 (PILOT-ONE, the user's ruling 2026-10-05): `brakeD` is the DIFFERENTIAL brake, -1..1 - the toe brakes
  // split: > 0 brakes the main on +z of the built pose harder and the other less, and yaws the aeroplane the way
  // a positive rudder (dr > 0) does - measured, scratch pivot. A main's brake is clamp(brake + side x brakeD, 0, 1); brakeD 0 (every caller before
  // this) is the symmetric brake to the bit. The pivot turn at the end of a one-way strip needs it: on the
  // tailwheel's steering alone the user's Cub turns on a 9.4 m radius, and East Point is 12 m wide
  // G2480 (HAND-CONTROLS): `wr` the floats' water-rudder handle - null THE RULE (32_hydro waterRudder), 0 up, 1 down;
  // only the hand writes it (input.js), and a reset gives it back to the rule
  // G3800 (TAILWHEELS): `twLock` the lockable tailwheel's lock - 1 in (straight, the reset's), 0 out (it castors); read
  // only by a build whose tailwheel is the lockable kind (params.twMode 2)
  const ctl = { thr: 0, de: 0, da: 0, dr: 0, brake: 0, flap: 0, eng: null, brakeD: 0, wr: null, twLock: 1 };
  if (RET) ctl.gear = 1;                             // RETRACT-1: the gear handle (a fixed build's ctl carries no such key)
  const FP = P_.flaps;   // per-aircraft high-lift deltas; undefined = no flaps
  let simT = 0;          // sim time for the deterministic wind field
  const out = { V: 0, alpha: 0, thrust: 0, wash: 0, alt: 0, vs: 0, thrustPer: [] };
  // THE CLEARANCE CONE (2026-09-14, the gate rationalization). The ground pass
  // below asked the world for the terrain under EVERY node EVERY substep —
  // 73 to 156 times a frame, at 300 m as on the runway — and the noise stack
  // behind terrainH was a third of a flown circuit's CPU. So the ground is
  // sampled once per node per FRAME (gc*: where it was sampled and what it
  // read), and inside the frame a node skips the sample while it is provably
  // clear: the world publishes a slope bound S (world.slopeMax, a Lipschitz
  // constant on terrainH), and a node c metres above its cached sample that
  // has moved d metres sideways since cannot have met the ground while
  // c > S·d. The skipped branch is EXACTLY the `pen <= 0 -> continue` the
  // full sample would have taken (terrainH is pure and nothing else reads
  // gy), so the trajectory is bit-identical — GATE GE flies it both ways and
  // compares every p and v. A world without a bound (the island's raster, a
  // premises layer) gets the old path; so does FLYDIY_EXACT_GROUND=1.
  const GROUND_CONE_EPS = 0.01;
  // THE GROUND PUSHES ALONG ITS NORMAL (TOW-LAUNCH, 2026-11-12). The contact pushed every node STRAIGHT UP and every
  // friction lived in the horizontal plane, so a slope never pulled an aeroplane downhill: the motorglider set down on
  // Skyline Altiport (tw_ski, ~10 % grass) never moved, and pushed to 4.4 m/s it slowed at 0.47 m/s2 where a free wheel
  // runs on at g (grade - Crr). Now a contact on a slope reads the terrain's normal off a forward difference (two more
  // terrainH, GROUND_SLOPE_D: about a tyre's half-width), its spring and damper push along that normal (the penetration
  // stays the vertical one - the error is O(grade^2), 0.5 % of the spring at 10 %, and a flat contact keeps its old
  // depth), and its friction lives in the tangent plane. A contact whose difference is exactly zero (every flat pad: the
  // analytic HOME, a graded apron or stand) takes the old lines, so flat ground is master's to the bit.
  // THE HOLD: the old ground had no slope to hold against, and its rolling resistance under 0.2 m/s is a damper (G121.3)
  // - on a slope that is a creep, a parked aeroplane walking off downhill. So on a slope a wheel under 0.2 m/s is static
  // friction: it takes the tangential force the node carries (gravity's share, the airframe's members, the push) up to
  // its Coulomb limit (the creep mu N: Crr unbraked, Crr + brake mu on a braked main; the side's mu across), the damper
  // on top. Parked on a grade under Crr it stays where it stands, on one over it it rolls at g (sin - Crr cos); a braked
  // main also holds what the unbraked tailwheel passes on (the tilt's pull alone let a braked motorglider creep 2 mm/s
  // down 9 %). Above 0.2 m/s the friction is the old law in the new plane. GATE SLOPE holds all of it.
  // THE NORMAL IS READ ONCE A FRAME a contact node, and again only when the node has run GROUND_SLOPE_D / 2 from where
  // it was read (the normal is the ground's at the tyre's patch, not the substep's: 24 substeps a frame read it 24
  // times). The cache is the frame's own (snFrame, bumped by step()), so a frame's forces depend on its start state
  // only - determinism and a reset() need no bookkeeping. Typed arrays: the contact pass allocates nothing.
  // SLOPE-FIX (24 Nov; GATE SLOPE 1 red since L40H: the free roll on tw_ski's ~9.4 % ran 7.3 % fast, Crr 0.046 down and
  // 0.057 pushed up - a downhill push of 0.5 % g on top of the grade): THE DIFFERENCE IS TAKEN ALONG THE AEROPLANE, CENTRED.
  // The forward difference stepped 0.25 m along world +x and +z; on the halved altiport the strip's ruts (1-2 cm, a metre
  // either side of the centreline) put each main on a rut wall, and an x step and a z step from there read two different
  // walls - the mains read 7.8 % and 11.7 % downhill where the ground falls 9.4 % (along the track, 0.25 m: 9.41 / 9.35 %;
  // the CG's own path 9.36 %). Now the two steps are the aeroplane's horizontal forward and its right (xAft's, the rolling
  // direction the wheel pass below uses), each centred over +-GROUND_SLOPE_D (four terrainH, still once a frame a
  // contact): the rolling direction reads the grade it rolls on, a rut's cross slope stays across. Flat ground still
  // differences to exactly zero: the old lines, master's to the bit
  const GROUND_SLOPE_D = 0.25, GROUND_SLOPE_RE2 = (GROUND_SLOPE_D / 2) * (GROUND_SLOPE_D / 2);
  const snCx = new Float64Array(n), snCz = new Float64Array(n), snCn = new Float64Array(n * 3), snCf = new Int32Array(n).fill(-1);
  let snFrame = 0;
  let coneOn = !(typeof process !== 'undefined' && process.env && process.env.FLYDIY_EXACT_GROUND === '1');
  let coneLive = false, coneS2 = 0;
  const gcx = new Float64Array(n), gcz = new Float64Array(n), gcy = new Float64Array(n);
  // THE GROUND'S CEILING (PHYSICS PERF 2026-09-24) - the cone's sibling for a world that declares no
  // slope bound: the island's raster steps by up to 2 m where a coarse leaf meets a fine one, so no
  // slope bound is true there, but a CEILING is (world.groundMaxRect: the mesh's highest vertex, every
  // premises target over the rectangle). Once a frame, over the nodes' footprint grown by twice the
  // fastest node's travel and half a metre: a node still inside that box whose bottom is above the
  // ceiling cannot touch the ground this substep - EXACTLY the `pen <= 0 -> continue` its sample would
  // take, so the trajectory is the same bits. A node that leaves the box samples as before. Measured on
  // the Jolene roll-out: ~45 % of the solver was this pass.
  let hbLive = false, hbH = 0, hbX0 = 0, hbX1 = 0, hbZ0 = 0, hbZ1 = 0;
  // (GROUND-CEIL: the skip starts GC_MARGIN over the ceiling - the ground pass's 3 cm touch; params.gcMargin is GATE GROUNDCEIL's mutant only)
  const GC_MARGIN = typeof P_.gcMargin === 'number' ? P_.gcMargin : 0.03;
  // CEIL-GRID (WS-791, * Engines · heat 28 Dec; A0's go): ONE ceiling over the whole box stood 2.3 m over the ground under a C172
  // standing on w17's slope and several metres over a floatplane on the sea (the mesh's coarse cells under the water take in the
  // shore), so 84-117 of its 117 nodes read the ground every substep (stand-2b). When the box's ceiling leaves more nodes under
  // it than a gear (CG_MIN), the box is cut into cells of about CG_CELL metres (at most CG_KMAX a side) and each cell takes its
  // own ceiling (the same groundMaxRect, over the cell grown by CG_EPS: the floor's rounding at a cell edge), never above the
  // box's. A node in the box skips over the ceiling of the cell it stands in NOW (looked up every substep from its position), a
  // true bound there as the box's was - the same `pen <= 0 -> continue`, the bits of FLYDIY_EXACT_GROUND=1; a node outside the
  // box samples as before. In flight and on a plain strip (the gear alone under the box's ceiling) nothing is cut: one ceiling,
  // as before. FLYDIY_CEILGRID=0 is the off switch (GATE GROUNDCEIL's A/B); params.cgCellMut lowers every cell 1 cm (its mutant)
  const CG_ON = !(typeof process !== 'undefined' && process.env && process.env.FLYDIY_CEILGRID === '0');
  const CG_MIN = 8, CG_CELL = 2, CG_KMAX = 8, CG_EPS = 1e-3, CG_MUT = typeof P_.cgCellMut === 'number' ? P_.cgCellMut : 0;
  const hbG = new Float64Array(CG_KMAX * CG_KMAX);
  let hbGrid = false, hbKx = 1, hbKz = 1, hbCw = 0, hbCd = 0;
  // the ceiling of the cell (x, z) stands in - (x, z) inside the box (the caller's test); the floor's rounding at a cell edge lands
  // within 1e-12 m of it, which the cell's CG_EPS covers
  function hbCell(x, z) {
    let k = Math.floor((x - hbX0) / hbCw), j = Math.floor((z - hbZ0) / hbCd);
    if (k < 0) k = 0; else if (k >= hbKx) k = hbKx - 1;
    if (j < 0) j = 0; else if (j >= hbKz) j = hbKz - 1;
    return hbG[j * hbKx + k];
  }
  out.gndSampled = 0; out.gndSkipped = 0; out.gcCells = 0;
  function setGroundCone(on) { coneOn = !!on; }
  // THE FLOATS (H1, G382): a build on floats carries parts.floats — two
  // rigid node bodies — and the hydro law (32_hydro.js) runs on the hull
  // each float declares, its forces landing on the float's four frame
  // nodes. No floats, no pass, no cost.
  const HY = (typeof HYDRO !== 'undefined' && HYDRO) ? HYDRO.hydroBuild(def, p, v) : null;
  out.hydro = HY;
  // G1381 (GEAR-WATER): a build WITHOUT floats meets the water on its belly, its flying surfaces and its tyres
  // (32_hydro.js wetBuild); a float build keeps the float pass alone. G1384 (SOAR): NOTHING IN DRY AIR - the body is
  // built at the first frame the aeroplane can reach the water (step's arm, below) and the pass runs only on armed
  // frames, so a dry flight builds nothing, samples nothing per substep, writes nothing to `out` and adds no force:
  // its trajectory is master's to the bit. (On the sim, never on `out`: the physics worker posts `out` every
  // snapshot; out.wetDrag / out.wetBuoy carry the numbers once wet.)
  const WB_CAN = !HY && typeof HYDRO !== 'undefined' && !!HYDRO && typeof HYDRO.wetBuild === 'function';
  let WB = null, wetArm = false, WB_REACH = 0;
  if (WB_CAN) {   // the farthest any node (plus its radius) stands from the mass centre as built, +25 % for the flex
    let cx = 0, cy = 0, cz = 0, mm = 0;
    for (const nd of def.nodes) { cx += nd.p[0] * nd.m; cy += nd.p[1] * nd.m; cz += nd.p[2] * nd.m; mm += nd.m; }
    cx /= mm || 1; cy /= mm || 1; cz /= mm || 1;
    for (const nd of def.nodes) WB_REACH = Math.max(WB_REACH, Math.hypot(nd.p[0] - cx, nd.p[1] - cy, nd.p[2] - cz) + (nd.r || 0));
    WB_REACH = 1.25 * WB_REACH + 0.5;
  }
  // once a frame: can any node reach the water this frame? The lowest node and the mass centre each ask the water
  // under them (two waterH samples a frame, never a substep's); armed when the lowest node, less a frame of its
  // fastest descent, a metre and three times the sea's amplitude, is under that level
  function wetArmFrame(dtFrame) {
    wetArm = false;
    if (!WB_CAN || !world || typeof world.waterH !== 'function') return;
    let iLo = 0, yLo = Infinity, vDn = 0, cx = 0, cy = 0, cz = 0, mm = 0;
    for (let i = 0; i < n; i++) {
      const y = p[i*3+1]; if (y < yLo) { yLo = y; iLo = i; }
      if (-v[i*3+1] > vDn) vDn = -v[i*3+1];
      cx += p[i*3] * m[i]; cy += y * m[i]; cz += p[i*3+2] * m[i]; mm += m[i];
    }
    cx /= mm; cy /= mm; cz /= mm;
    const amp = world.sea && world.sea.A > 0 ? 3 * world.sea.A : 0;
    const reach = yLo - 2 * vDn * dtFrame - 1.0 - amp;
    const w1 = world.waterH(p[iLo*3], p[iLo*3+2]);
    let near = w1 > -1e8 && reach < w1;
    if (!near) { const w2 = world.waterH(cx, cz); near = w2 > -1e8 && Math.min(reach, cy - WB_REACH) < w2; }
    if (!near) { if (WB) { WB.tick = 0; WB.wet = 0; } return; }
    if (!WB) { WB = HYDRO.wetBuild(def, p, v, m, fuel); if (WB && DMG.breaks && HYDRO.wetCut) HYDRO.wetCut(WB, pieces(), orphan); }   // G1385: the tanks read the fuel the burn leaves; G1898.5: a wet body built on a broken airframe
    wetArm = !!WB;
  }
  let totalM = 0;
  for (const nd of def.nodes) totalM += nd.m;
  if (totalM > CRASH_J_KG) crashJ = CRASH_J * totalM / CRASH_J_KG;   // G3505

  // ---- THE PANEL ARC, session 1 (2026-09-11): WHAT THE INSTRUMENTS READ ----
  // Three sources that did not exist — a shaft speed, a burn, a load factor
  // — and an engine that can be OFF. Everything here defaults to the
  // aeroplane that flew before it existed (every engine running, tanks as
  // built, nz 1) so a gate that never touches it flies the same numbers,
  // except for the burn, which the user ruled runs EVERYWHERE (the P4
  // remainder; the mass gates were re-anchored once, --bless).
  const nE0 = P_.nEngines || 1;
  // per engine: running, the key position (off | l | r | both | start), the
  // cranking timer. `setEngine` below is the ONE writer; the pilots write the
  // same thing the cockpit key writes.
  const eng = [];
  for (let i = 0; i < nE0; i++) eng.push({ running: !NO_PROP, key: NO_PROP ? 'off' : 'both', crank: 0, seized: false, drown: false });   // seized: a prop strike (G1470); drown: the disc in the water (G2105)
  // ---- G1826 (DMG-DRIVE, 33_drive.js): THE DRIVETRAIN'S STATE per engine, with the damage layer on (null off: nothing
  // of it runs - the thrust's factor below stays 1, and x 1 is exact). sim.damage().drive[k] (the fields: 33_drive.js
  // genDriveState; HANDOVER G1826 names them for D4b, D5 and the sound)
  const DRV = DMG_ON && typeof genDriveSpec === 'function' ? { sp: genDriveSpec(def), st: [], imb: false, tI: 0, ph: new Float64Array(nE0) } : null;
  const DK = new Float64Array(nE0).fill(1);         // each engine's thrust factor (a bent prop, a rough engine, a sheared drive)
  if (DRV) { for (let i = 0; i < nE0; i++) DRV.st.push(genDriveState()); DMG.drive = DRV.st; }
  function driveReset() {
    for (let k = 0; k < nE0; k++) Object.assign(DRV.st[k], genDriveState());
    DK.fill(1); DRV.imb = false; DRV.ph.fill(0); DRV.tI = 0;
    if (NOSE) { NZ.c.fill(0); NZ.im.fill(0); NZ.it.fill(-2); NZ.gs.fill(0); NZ.arm.fill(0); noseArm = false; }   // G2013
  }
  // ---- G2013-G2015 (DMG-NOSE, 33_drive.js genNoseSpec): THE CRUSHABLE NOSE - the spinner, the propeller at its hub and the
  // cowl's nose bowl, one crush element per tractor engine ahead of its nodes, against the trunks and the ground. Null with
  // the layer off (DRV null): nothing below runs, the trunk pass is the base's. Per engine: NZ.c the crush (m from the
  // spinner's tip, permanent, at most the stack's depth), NZ.im / NZ.it the core's deepest intrusion and the substep it was
  // last in contact (the crush unloading, as the trunk contact's), NZ.g the nose's centre and radius this substep (x, y, z,
  // Rn), NZ.gy / NZ.gs the ground under the disc (DMG-DRIVE's sample, once a frame) and whether there is one, NZ.arm the
  // frame's arming (1 a trunk in reach, 2 the ground, 3 both); per node the engine whose body it is (+1), per member 2 when
  // both its ends are in one engine's body (the crankcase stand-in: the nose is its contact), 1 when one is
  const NOSE = DRV && typeof genNoseSpec === 'function' ? genNoseSpec(def) : null;
  const NZ = NOSE ? { c: new Float64Array(NOSE.length), im: new Float64Array(NOSE.length), it: new Int32Array(NOSE.length).fill(-2),
                      g: new Float64Array(NOSE.length * 4), gy: new Float64Array(NOSE.length), gs: new Uint8Array(NOSE.length),
                      arm: new Uint8Array(NOSE.length), ob: new Uint8Array(NOSE.length), node: new Int8Array(n), beam: new Uint8Array(nb), K: new Float64Array(NOSE.length),
                      C: new Float64Array(NOSE.length), wt: new Float64Array(8), sub: 0 } : null;
  let noseArm = false;
  if (NOSE) {
    NOSE.forEach((N, k) => { if (!N) return; for (const i of N.body) { NZ.node[i] = k + 1; NZ.K[k] += KGn0(i); } NZ.C[k] = 1.6 * Math.sqrt(NZ.K[k] * N.m); });
    for (let bi = 0; bi < nb; bi++) { const a = NZ.node[beams[bi].a], b = NZ.node[beams[bi].b]; NZ.beam[bi] = a && a === b ? 2 : (a || b) ? 1 : 0; }
  }
  // ENGINE-LUMP (33_drive GEN_NOSE.lumpZ): per member inside one engine's body (NZ.beam 2), its extra damping along its
  // length - lumpZ x 2 sqrt(k mu), mu the pair's reduced mass - held under 0.5 mu / dt (the substep's, set on first use)
  const ENGLUMP = NOSE && GEN_NOSE.lumpZ > 0 ? { bi: [], c: [], mu: [], dt: 0 } : null;
  if (ENGLUMP) for (let bi = 0; bi < nb; bi++) if (NZ.beam[bi] === 2) { const b = beams[bi], ma = def.nodes[b.a].m || 1, mb = def.nodes[b.b].m || 1; ENGLUMP.bi.push(bi); ENGLUMP.mu.push(ma * mb / (ma + mb)); ENGLUMP.c.push(0); }
  function lumpPass(dt) {
    const E = ENGLUMP;
    if (E.dt !== dt) { E.dt = dt; for (let j = 0; j < E.bi.length; j++) { const b = beams[E.bi[j]], mu = E.mu[j];
      E.c[j] = Math.min(GEN_NOSE.lumpZ * 2 * Math.sqrt(Math.max(0, b.k) * mu), 0.5 * mu / dt); } }
    for (let j = 0; j < E.bi.length; j++) {
      const b = beams[E.bi[j]]; if (b.broken) continue;
      const ia = b.a * 3, ib = b.b * 3, ex = p[ib] - p[ia], ey = p[ib+1] - p[ia+1], ez = p[ib+2] - p[ia+2], L = Math.sqrt(ex*ex + ey*ey + ez*ez);
      if (!(L > 1e-6)) continue;
      const ux = ex / L, uy = ey / L, uz = ez / L, dv = (v[ib] - v[ia]) * ux + (v[ib+1] - v[ia+1]) * uy + (v[ib+2] - v[ia+2]) * uz, F = E.c[j] * dv;
      f[ia] += F * ux; f[ia+1] += F * uy; f[ia+2] += F * uz; f[ib] -= F * ux; f[ib+1] -= F * uy; f[ib+2] -= F * uz;
    }
  }
  // the node contact's spring as rigGround sets it (the core's: the engine's nodes against the obstacle)
  function KGn0(i) { const mi = def.nodes[i].m; return mi <= 6 ? Math.min(9e4, 2.5e5 * mi) : 1.5e4 * mi; }
  // engine k's nose now: its centre (the spinner's tip less Rn along the engine's own axis - its mass centre to its thrust
  // nodes, which a bent mount tilts) into NZ.g, its body's velocity into _nzV; false for no nose
  const _nzV = new Float64Array(3), _nzA = new Float64Array(2), _nzO = new Float64Array(3);   // (WS-189: its axis across the ground; noseOb's answer)
  function noseGeo(k) {
    const N = NOSE[k]; if (!N) return false;
    let hx = 0, hy = 0, hz = 0, cx = 0, cy = 0, cz = 0, vx = 0, vy = 0, vz = 0;
    for (const i of N.thrust) { hx += p[i*3]; hy += p[i*3+1]; hz += p[i*3+2]; }
    hx /= N.thrust.length; hy /= N.thrust.length; hz /= N.thrust.length;
    for (let j = 0; j < N.body.length; j++) { const i3 = N.body[j] * 3, w = N.w[j]; cx += w * p[i3]; cy += w * p[i3+1]; cz += w * p[i3+2]; vx += w * v[i3]; vy += w * v[i3+1]; vz += w * v[i3+2]; }
    let ax = hx - cx, ay = hy - cy, az = hz - cz; const al = Math.sqrt(ax*ax + ay*ay + az*az);
    if (al > 1e-6) { ax /= al; ay /= al; az /= al; } else { ax = -xAft[0]; ay = -xAft[1]; az = -xAft[2]; }
    const s = N.Ls - N.Rn, o = k * 4;
    NZ.g[o] = hx + ax * s; NZ.g[o+1] = hy + ay * s; NZ.g[o+2] = hz + az * s; NZ.g[o+3] = N.Rn;
    _nzV[0] = vx; _nzV[1] = vy; _nzV[2] = vz;
    const ah = Math.sqrt(ax*ax + az*az); _nzA[0] = ah > 1e-6 ? ax / ah : 0; _nzA[1] = ah > 1e-6 ? az / ah : 0;
    return true;
  }
  // WS-189: engine k's nose against THE OBSTACLES (walls, houses, parked aeroplanes: _obstRecs) - five points of its circle's
  // front half at the hub's height, `grow` m further out (the arming's reach), the deepest one that goes out SIDEWAYS: its
  // depth, the way out in _nzO. A thing the nose would go over or under is the nodes' own
  function noseOb(k, grow, dt) {
    const o = k * 4, gx = NZ.g[o], gy = NZ.g[o+1], gz = NZ.g[o+2], R = NZ.g[o+3] + grow, ax = _nzA[0], az = _nzA[1], y0 = gy - _nzV[1] * dt;
    let best = 0;
    if (ax === 0 && az === 0) return 0;
    for (let q = 0; q < 5; q++) {
      const c = q === 0 ? 1 : q < 3 ? Math.SQRT1_2 : 0, s = q === 0 ? 0 : (q & 1 ? 1 : -1) * (q < 3 ? Math.SQRT1_2 : 1);
      const x = gx + R * (c * ax - s * az), z = gz + R * (s * ax + c * az);
      for (const r of _obstRecs) {
        if (!OBSTACLES.penetration(r, x, gy, z, _pen, y0)) continue;
        const L = hyp3(_pen[0], _pen[1], _pen[2]) || 1e-6, h = hyp2(_pen[0], _pen[2]) || 1e-6;
        if (Math.abs(_pen[1]) > 0.5 * L || _pen[3] <= best) continue;
        best = _pen[3]; _nzO[0] = _pen[0] / h; _nzO[2] = _pen[2] / h;
      }
    }
    return best;
  }
  // ONCE A FRAME: is anything in the nose's reach - a trunk trunkFrame gathered (its circle within the nose's and a frame's
  // travel, its height spanning it), the ground under the disc (DMG-DRIVE's own sample) within half a metre? Then the
  // nose's ground is sampled under its centre, once, and the substeps run nosePass. Nothing in reach: one loop over the
  // engines, no sample
  function noseFrame(dtFrame) {
    noseArm = false;
    for (let k = 0; k < NOSE.length; k++) {
      NZ.arm[k] = 0;
      if (!noseGeo(k)) continue;
      const o = k * 4, gx = NZ.g[o], gyc = NZ.g[o+1], gz = NZ.g[o+2], Rn = NZ.g[o+3];
      // (a frame's travel: across, to a trunk; down, to the ground - a landing's roll at 30 m/s is no nearer the ground)
      const mg = 0.1 + 2 * Math.sqrt(_nzV[0]*_nzV[0] + _nzV[2]*_nzV[2]) * dtFrame, mgY = 0.1 + 2 * Math.max(0, -_nzV[1]) * dtFrame;
      for (let t = 0; t < _tkN; t++) {
        const q = t * 5, dx = gx - _tk[q], dz = gz - _tk[q+1], R = _tk[q+3] + Rn + mg;
        if (dx*dx + dz*dz > R*R || gyc - Rn > _tk[q+4] || gyc + Rn < _tk[q+2] - 1) continue;
        NZ.arm[k] |= 1; break;
      }
      if (world && typeof world.terrainH === 'function') {
        const yb = gyc - Rn;
        if (!NZ.gs[k] || yb - NZ.gy[k] < 0.5 + mgY) { const g = world.terrainH(gx, gz); if (yb - g < mgY) { NZ.arm[k] |= 2; NZ.gy[k] = g; } }
      }
      if (_obstRecs.length && (noseOb(k, mg, 0) > 0 || noseOb(k, 0, 0) > 0)) NZ.arm[k] |= 4;   // WS-189
      if (NZ.arm[k]) { noseArm = true; DRV.st[k].crushArm++; }   // (the frames it was armed: GATE DMGNOSE's normal operations)
    }
  }
  // EVERY SUBSTEP OF AN ARMED FRAME: each armed nose against its deepest obstacle (a trunk's circle in the horizontal plane,
  // or the ground under it), crushed through its stack (genNoseF), the push on the engine's thrust nodes
  function nosePass(dt) {
    NZ.sub++;
    for (let k = 0; k < NOSE.length; k++) {
      NZ.ob[k] = 0;
      const N = NOSE[k]; if (!N || !NZ.arm[k] || !noseGeo(k)) continue;
      const o = k * 4, gx = NZ.g[o], gyc = NZ.g[o+1], gz = NZ.g[o+2], Rn = NZ.g[o+3];
      let best = 0, nx = 0, ny = 0, nz = 0, onT = false, onO = false;
      if (NZ.arm[k] & 1) for (let t = 0; t < _tkN; t++) {
        const q = t * 5, dx = gx - _tk[q], dz = gz - _tk[q+1], d = Math.sqrt(dx*dx + dz*dz) || 1e-6, pen = _tk[q+3] + Rn - d;
        if (pen <= best || gyc - Rn > _tk[q+4] || gyc + Rn < _tk[q+2] - 1) continue;
        best = pen; nx = dx / d; ny = 0; nz = dz / d; onT = true;
      }
      if (NZ.arm[k] & 2) { const pen = NZ.gy[k] - (gyc - Rn); if (pen > best) { best = pen; nx = 0; ny = 1; nz = 0; onT = false; } }
      // WS-189: an obstacle's side is as hard as a trunk: the same stack, the same core behind it (no bark to dig into)
      if (NZ.arm[k] & 4) { const pen = noseOb(k, 0, dt); if (pen > best) { best = pen; nx = _nzO[0]; ny = 0; nz = _nzO[2]; onT = true; onO = true; NZ.ob[k] = 1; } }
      if (best <= 0) continue;
      const st = DRV.st[k], keep = st.bladeLost > 0 ? Math.max(0, N.blades - st.bladeLost) / N.blades : 1;
      const vin = -(_nzV[0] * nx + _nzV[1] * ny + _nzV[2] * nz);   // the nose's speed INTO the obstacle
      const c0 = NZ.c[k];
      let F;
      if (best >= c0) {                              // crushing: the plateau at the depth it has reached
        const c1 = best < N.Dc ? best : N.Dc;
        if (c1 > c0) { st.crushJ += 0.5 * (genNoseF(N, c0, keep) + genNoseF(N, c1, keep)) * (c1 - c0); NZ.c[k] = c1; }
        F = genNoseF(N, c1, keep);
        if (best > N.Dc && onT) {                    // used up: the engine block against the trunk (the core)
          const e = best - N.Dc; let ret = 0;
          if (NZ.it[k] < NZ.sub - 1 || e > NZ.im[k]) NZ.im[k] = e; else ret = (TK_RU - 1) * (NZ.im[k] - e);
          NZ.it[k] = NZ.sub;
          F += Math.max(0, NZ.K[k] * (e - ret) + NZ.C[k] * vin);
          st.crushLayer = 'core';
        } else if (st.crushLayer !== 'core') st.crushLayer = genNoseLayer(N, c1);
      } else F = Math.max(0, genNoseF(N, c0, keep) - TK_RU * NZ.K[k] * (c0 - best));   // unloaded: a tenth comes back
      if (!(F > 0)) continue;
      if (F > st.crushF) st.crushF = F;
      st.crush = NZ.c[k]; st.crushOf = N.Dc; st.crushOn = onO ? 'obstacle' : onT ? 'trunk' : 'ground';
      if (!DMG.noseAt) noseAt(genNoseLayer(N, NZ.c[k]) || 'spinner', onT ? 'rigid' : 'soft', NZ.c[k], 0);   // NOSE-STRIKE
      // the crush past the spinner reaches the propeller: a prop still turning stops on it (DMG-DRIVE grades the strike:
      // a stoppage, or a separation at a tip faster than its blade takes)
      // (TAXI-STRIKE: a prop that only lost a tip and runs on is stopped by its hub in the ground all the same)
      if (NZ.c[k] > N.layers[0].d1 - 1e-9 && N.layers[0].cone && !eng[k].seized && st.strike !== 'stoppage' && (st.strike !== 'separation' || !onT))
        propStrike(k, onO ? 'obstacle' : onT ? 'trunk' : 'ground', DRV.sp.R, onT ? 'rigid' : 'soft');
      let fx = F * nx, fy = F * ny, fz = F * nz;
      if (!onT) {                                    // the nose scraping the ground
        const sp = Math.sqrt(_nzV[0]*_nzV[0] + _nzV[2]*_nzV[2]);
        if (sp > 1e-6) { const kf = Math.min(GEN_NOSE.mu * F / sp, N.mT / dt); fx -= kf * _nzV[0]; fz -= kf * _nzV[2];
          if (SCR !== null) scarHit(SCR, n + k, gx, gz, F, _nzV[1], kf * sp * sp, dt); }   // G2357: the nose's furrow
        else if (SCR !== null) scarHit(SCR, n + k, gx, gz, F, _nzV[1], 0, dt);
      } else if (!onO) {                             // ...and sliding on the trunk's bark: the crushed cowl and the stopped
        // prop dig in (GEN_NOSE.muBark). Without it a corner hit slid off the trunk with its energy kept and swung the cabin's
        // corner into it (the Cub, 7.5 m/s across: a 7 kN blow on VSNR tore a mount fitting the corner push had not)
        const vt = -_nzV[0] * nz + _nzV[2] * nx;     // the slip along the trunk (the horizontal tangent (-nz, nx))
        if (vt > 1e-6 || vt < -1e-6) { const Ft = Math.min(GEN_NOSE.muBark * F, N.mT * Math.abs(vt) / dt) * (vt > 0 ? 1 : -1); fx += Ft * nz; fz -= Ft * nx; }
      }
      // THE PUSH LANDS ON THE THRUST NODES - the hub, where the certificate's nose cases react it (impactNose on the
      // centreline, impactNoseL / R at a corner: G2014) - shared between them by where the obstacle meets the nose
      // across the engine (the contact point's station on the line between them, clamped: a corner hit is the corner
      // case). (By mass share it went 81 % to the Cub's 90 kg crankcase node, whose tubes no case loads that way: they
      // crushed at their floor and the mount's bottom fittings tore, 10 of 49 winds)
      const TN = GEN_NOSE.pushCg && N.body.length <= 8 ? N.body : N.thrust;   // (ENGINE-LUMP's A/B: on the body's CG by its mass shares)
      if (TN === N.body) for (let j = 0; j < TN.length; j++) NZ.wt[j] = N.w[j];
      else if (TN.length === 2) {
        const a3 = TN[0] * 3, b3 = TN[1] * 3, ex = p[b3] - p[a3], ez = p[b3+2] - p[a3+2], e2 = ex * ex + ez * ez;
        const px = gx - nx * Rn, pz = gz - nz * Rn;
        let t = e2 > 1e-9 ? ((px - p[a3]) * ex + (pz - p[a3+2]) * ez) / e2 : 0.5; t = t < 0 ? 0 : t > 1 ? 1 : t;
        NZ.wt[0] = 1 - t; NZ.wt[1] = t;
      } else for (let j = 0; j < TN.length; j++) NZ.wt[j] = 1 / TN.length;
      for (let j = 0; j < TN.length; j++) {
        const i = TN[j], i3 = i * 3, w = NZ.wt[j];
        f[i3] += fx * w; f[i3+1] += fy * w; f[i3+2] += fz * w;
        if (tkPush !== null && onT && !onO) tkPush[i] += F * w;
        if (DMG_ON) {                                // G4101: the nose's mark (the record only: no force, no state the step reads)
          let sx = _nzV[0], sy = _nzV[1], sz = _nzV[2];
          if (onT) { const vt = -sx * nz + sz * nx; sx = -vt * nz; sy = 0; sz = vt * nx; } else sy = 0;
          scuffNose(i, w, F, vin, sx, sy, sz, Math.sqrt(sx * sx + sy * sy + sz * sz), nx, ny, nz,
            !onT && SCUFF_SOFT[world && world.surface ? world.surface(gx, gz) : 0] === 1, dt);
        }
      }
      cIx += fx * dt; cIy += fy * dt; cIz += fz * dt;
      if (onT && !onO) _tkHits++;
    }
  }
  // THE TRUNK PAIR q IS THE NOSE'S (G2013): its member inside an engine's nose - both ends in the engine's body (the crankcase
  // stand-in), or one end there and the contact point within the nose's circle (a mount tube's engine end, behind the bowl):
  // the nose is the engine's contact there; past the circle (the cowl's side, towards the firewall) the member meets the
  // trunk as before
  function noseIn(q) {
    const bi = _pr[q * 2], nb_ = NZ.beam[bi]; if (!nb_) return false;
    if (nb_ === 2) return true;
    const b = beams[bi], k = (NZ.node[b.a] || NZ.node[b.b]) - 1, o = k * 4, ia = b.a * 3, ib = b.b * 3, t = _tc[0];
    const dx = p[ia] + t * (p[ib] - p[ia]) - NZ.g[o], dz = p[ia+2] + t * (p[ib+2] - p[ia+2]) - NZ.g[o+2];
    return dx * dx + dz * dz < NZ.g[o+3] * NZ.g[o+3];
  }
  const GEN_DRIVE_SEP_RIGID = 0.01;   // ENGINE-LUMP: a separated prop's rigid allowance past the bite it lost (m: the hard 1 cm)
  // A STRIKE on engine k: `bite` m into the disc, on a surface 'soft' (the ground), 'water' or 'rigid' (a trunk); the tier
  // only ever rises (genDriveStrikeTier: the bite over R, the tip speed now against the blade's)
  function driveStrike(k, what, bite, surf) {
    const e = eng[k], st = DRV.st[k], S = DRV.sp; if (!e || !st) return;
    const tip = Math.PI * S.D * (out.rpm[k] || 0) / 60, w = 2 * Math.PI * (out.rpm[k] || 0) / 60;
    const tier = genDriveStrikeTier(bite, S.R, surf, tip, S.sepTip, S.Ub > 0 && surf === 'rigid' ? 0.5 * S.I * w * w / S.Ub : null);   // G2036
    const cur = GEN_DRIVE_STRIKE.indexOf(st.strike), stopR0 = GEN_DRIVE.strike.stop[surf] != null ? GEN_DRIVE.strike.stop[surf] : GEN_DRIVE.strike.stop.soft;
    // (TAXI-STRIKE: the tier only rises - but a separated prop still running is STOPPED by a later bite past its surface's
    // stop: the 172's lost tip at 2370 rpm dug on into the runway, full power, until its mount tore off)
    if (tier <= cur) {
      // (GATE DMGDRIVE, G2036: a TRUNK's graze at power breaks a blade and the prop turns on short of it - the imbalance
      // takes the mount. Only a prop that lost its blade TO THE GROUND is stopped by the ground it digs on into (the 172's
      // tip on the turf, full power): a trunk's separation keeps turning when the shake then drops the nose on the turf -
      // run 2's metal Cessna graze; run 3's 'hard ground only' let the 172 on the turf run on again)
      // ENGINE-LUMP (13 Nov, the user: "if the prop is going through anything, I do mind"): the lump holds the engine on its
      // mount, so a separated prop keeps turning where before its engine tore off first - it turns on SHORT of what it
      // struck, by the bite it lost there (strikeAt.bite), never through: anything rigid reaching past that bite by more than
      // the hard surface's 1 cm (NOSE-STRIKE's allowance) stops it, and so does the ground past its stop whatever took the
      // blade (before: only after a separation ON the ground - a trunk's separated prop dug on into the turf unseen)
      const sepBite = st.strikeAt && st.strikeAt.bite > 0 ? st.strikeAt.bite : 0;
      const past = surf === 'rigid' ? bite > sepBite + GEN_DRIVE_SEP_RIGID : (tier === 4 && bite / S.R > stopR0);
      if (!(cur === 4 && past && !e.seized)) return;
      st.strikeAt = { t: simT, what, surf, bite, biteR: bite / S.R, tip, rpm: out.rpm[k] || 0, stopAfterSep: true };
      st.imbN = 0;
      if (S.gear > 1 && e.running && thrEffOf(k) > GEN_DRIVE.gear.stopPow) { st.gearbox = 'failed'; DK[k] = 0; }
      else { e.seized = true; e.running = false; e.crank = 0; st.failed = true; st.why = st.strike; DK[k] = 0; }
      return;
    }
    const first = !st.strike;
    st.strike = GEN_DRIVE_STRIKE[tier]; st.teardown = true;
    st.strikeAt = { t: simT, what, surf, bite, biteR: bite / S.R, tip, rpm: out.rpm[k] || 0 };
    if (first) st.internal = dmgRnd(nb + k, 17) < GEN_DRIVE.internalP;   // the teardown's finding (seeded: the build's own)
    DMG.propStrike = true; if (!DMG.propAt) DMG.propAt = { eng: k, what, t: simT };
    if (!DMG.noseAt) noseAt('prop', surf, bite, tier); else if (tier > DMG.noseAt.tier) DMG.noseAt.tier = tier;   // NOSE-STRIKE
    const stopR = GEN_DRIVE.strike.stop[surf] != null ? GEN_DRIVE.strike.stop[surf] : GEN_DRIVE.strike.stop.soft;
    const stops = tier === 3 || (tier === 4 && bite / S.R > stopR) || e.seized;
    if (S.gear > 1 && tier >= 2 && st.gearbox !== 'failed') st.gearbox = 'damaged';
    st.vib = Math.max(st.vib, GEN_DRIVE.strike.vib[st.strike]);
    if (tier === 2) DK[k] = Math.min(DK[k], GEN_DRIVE.strike.bentK);
    if (stops) {
      st.imbN = 0;
      if (S.gear > 1 && e.running && thrEffOf(k) > GEN_DRIVE.gear.stopPow) { st.gearbox = 'failed'; DK[k] = 0; }   // the drive shears: the engine runs on unloaded
      else if (!e.seized) { e.seized = true; e.running = false; e.crank = 0; st.failed = true; st.why = st.strike; DK[k] = 0; }
    } else if (tier === 4) { DK[k] = Math.min(DK[k], GEN_DRIVE.strike.bentK); DRV.imb = true; }
    if (tier === 4) st.bladeLost = GEN_DRIVE.imb.frac;   // (a stopped prop's lost blade is debris: no imbalance - driveImb skips it)
  }
  // the shaft speeds the tacho reads once the drive is hurt: a seized engine turns nothing; a sheared drive lets the prop
  // freewheel (it windmills) and the engine run unloaded (its rpm over the max: the runaway, on the root of its torque demand)
  function driveRpm(i, V, sig, pk) {
    const e = eng[i]; if (!e) return;
    if (e.seized) { out.rpm[i] = 0; out.rpmEng[i] = 0; return; }
    if (DRV.st[i].gearbox === 'failed') {
      out.rpm[i] = genShaftRpm(EN, PRX && PRX[i] ? PRX[i].PR : PR, 0, V, sig, pk, false);
      out.rpmEng[i] = e.running ? DRV.sp.rpmMax * GEN_DRIVE.gear.runaway * Math.sqrt(thrEffOf(i)) : 0;
    }
  }
  // A LOST BLADE'S IMBALANCE (every substep, in the aero pass): m e w^2 turning with the prop, on its engine's thrust nodes,
  // in the disc's plane (the body's right and the right x aft)
  function driveImb() {
    const dtI = simT - DRV.tI; DRV.tI = simT;
    const ax = xAft, r = zRt, ux = r[1]*ax[2] - r[2]*ax[1], uy = r[2]*ax[0] - r[0]*ax[2], uz = r[0]*ax[1] - r[1]*ax[0];
    const S = DRV.sp, mL = GEN_DRIVE.imb.frac * S.mass / S.blades, eL = GEN_DRIVE.imb.at * S.R;
    for (let k = 0; k < nE0; k++) {
      const st = DRV.st[k];
      if (!(st.bladeLost > 0) || eng[k].seized) { st.imbN = 0; continue; }
      const w = 2 * Math.PI * (out.rpm[k] || 0) / 60;
      DRV.ph[k] += w * dtI;
      const F = mL * eL * w * w, c = CORE_MATH.cos(DRV.ph[k]) * F, sn = CORE_MATH.sin(DRV.ph[k]) * F;
      st.imbN = F;
      const fx = c * r[0] + sn * ux, fy = c * r[1] + sn * uy, fz = c * r[2] + sn * uz;
      let cnt = 0; for (let j = 0; j < ENG_N.length; j++) if ((ENG_K[j] | 0) === k) cnt++;
      if (!cnt) continue;
      for (let j = 0; j < ENG_N.length; j++) if ((ENG_K[j] | 0) === k) { const q = ENG_N[j] * 3; f[q] += fx / cnt; f[q+1] += fy / cnt; f[q+2] += fz / cnt; }
    }
  }
  // ONCE A FRAME: the disc against the ground and the water (a strike graded on its bite), the overspeed bands, the tip's
  // Mach, the overhaul band's rough running and the gearbox it hurts
  function driveFrame(dtFrame) {
    const S = DRV.sp, Rp = S.R;
    if (world && typeof world.terrainH === 'function') {
      bodyAxes();
      const ay = -xAft[1], dl = Math.max(0.2, Math.sqrt(Math.max(0, 1 - ay * ay)));
      // the disc's lowest point: down, in the disc's plane
      const dx = (-xAft[0]) * ay / dl, dy = (-1 + ay * ay) / dl, dz = (-xAft[2]) * ay / dl;
      for (let k = 0; k < nE0; k++) {
        // (TAXI-STRIKE: a disc that lost a tip still turns and still digs - only a stopped one is done with)
        const st = DRV.st[k]; if (st.strike === 'separation' && eng[k].seized) continue;
        let cx = 0, cy = 0, cz = 0, c = 0;
        for (let j = 0; j < ENG_N.length; j++) if ((ENG_K[j] | 0) === k) { const q = ENG_N[j] * 3; cx += p[q]; cy += p[q+1]; cz += p[q+2]; c++; }
        if (!c) continue;
        cx /= c; cy /= c; cz /= c;
        const lx = cx + Rp * dx, ly = cy + Rp * dy, lz = cz + Rp * dz, g = world.terrainH(lx, lz);
        if (NOSE) { NZ.gy[k] = g; NZ.gs[k] = 1; }  // G2013: the nose's ground reference (its arming)
        // NOSE-STRIKE (9 Nov): the allowance is the surface's under the disc's lowest point (genDriveTurf: 10 cm soft,
        // 5 cm loose, 1 cm hard); before, 5 cm everywhere - a paved strip's tip touch was no strike
        const sc = typeof world.surface === 'function' ? world.surface(lx, lz) : -1, turf = genDriveTurf(sc);
        let pen = g - ly - turf, surf = genDriveGround(sc), gap = ly - g;   // (TAXI-STRIKE: 'hard' on rock and paving)
        if (ly - g < 30 && typeof world.waterH === 'function') { const w = world.waterH(lx, lz); if (w > -1e8 && w > g) { gap = ly - w; if (w - ly > 0) { pen = w - ly; surf = 'water'; } } }
        if (gap < st.gapMin) st.gapMin = gap;        // the disc's least clearance over the surface (the turf's top not counted)
        // NOSE-STRIKE: the FIRST NOSE CONTACT (DMG.noseAt), recorded even inside the allowance (a tip in the grass's top):
        // Pilot's NODE-ACCEPT noseOver reads it, so the detector and the damage see the one event
        if (gap < 0 && !NO_PROP && !DMG.noseAt) noseAt('prop', surf, -gap / dl, 0);
        if (pen > 0) propStrike(k, surf === 'water' ? 'water' : 'ground', pen / dl, surf);   // (what it struck: the water is no ground - GATE WATERDAMP 4 reads it)
        // G2357 (DMG-SCAR): the slot a turning prop chops in the ground when the strike stops it or tears a blade off (the
        // grade DMG-DRIVE just gave it; a brush or a bent blade on an airframe that is otherwise whole leaves the turf to hide it)
        if (SCR !== null && pen > 0 && surf === 'soft' && (st.strike === 'stoppage' || st.strike === 'separation') && (out.rpm[k] || 0) > 30) {
          const hl = Math.hypot(xAft[0], xAft[2]) || 1;
          scarStrike(SCR, k, lx, lz, xAft[2] / hl, -xAft[0] / hl, (pen + turf) / dl, Rp, simT);
        }
      }
    }
    const a = Math.sqrt(1.4 * 287.05 * ((out.oatC != null ? out.oatC : 15) + 273.15));
    for (let k = 0; k < nE0; k++) {
      const st = DRV.st[k], e = eng[k];
      st.rpmMax = S.rpmMax;
      st.tipMach = Math.hypot(Math.PI * S.D * (out.rpm[k] || 0) / 60, out.V || 0) / a;
      if (e.seized) continue;
      if (genDriveOverspeed(st, (out.rpmEng[k] || 0) / S.rpmMax, dtFrame)) {
        e.seized = true; e.running = false; e.crank = 0; st.failed = true; st.why = 'overspeed'; DK[k] = 0; st.imbN = 0;
      }
      if (st.os === 'overhaul' && !st.failed) { DK[k] = Math.min(DK[k], GEN_DRIVE.os.ovhK); st.vib = Math.max(st.vib, GEN_DRIVE.os.ovhVib); }
      if (S.gear > 1 && (st.os === 'overhaul' || st.os === 'failed') && !st.gearbox) st.gearbox = 'damaged';
      st.thrustK = DK[k];
    }
  }
  // the burn: the thermo sheet's rated figure (kg/h of fuel, or kW of pack
  // draw), scaled by the effective throttle and the altitude power ratio
  const THERMO = (typeof genEngineThermo === 'function') ? genEngineThermo(EN) : null;
  const ENERGY = P_.energy || { kind: 'fuel', kgL: 0.72 };
  // which kilos are fuel (G121's records on the def's own nodes) — drained
  // in proportion across every tank, the way the reserve sheet drains them
  const FUEL_IDX = [], FUEL0 = [], DRY0 = [];
  for (let i = 0; i < n; i++) if (def.nodes[i].mFuel > 0) {
    FUEL_IDX.push(i); FUEL0.push(def.nodes[i].mFuel);
    DRY0.push(Math.max(0.5, def.nodes[i].m - def.nodes[i].mFuel));
  }
  // G2400 (FREIGHT-STRAP): THE LOAD ABOARD - the kilos the game straps in after the build (the accepted items as point
  // masses, a job's passengers in their seats, the frame's baggage allowance off while items ride: 78_freight_strap.js
  // freightStrapAdds), per node, ON TOP of the def's own masses. Null = nothing aboard, and then not one line below
  // reads it differently: reset, the burn and the snapshot run the arithmetic they always ran (GATE FREIGHT's
  // byte-identity row). Set through setFreight only (the sanctioned door's sibling, beside setNodeMass).
  let FRX = null, FRL = null;
  const FUEL_K = new Int32Array(n).fill(-1);
  for (let k = 0; k < FUEL_IDX.length; k++) FUEL_K[FUEL_IDX[k]] = k;
  const fuelKg0 = FUEL0.reduce((a, b) => a + b, 0);
  const kgL = ENERGY.kgL > 0 ? ENERGY.kgL : 0.72;
  const fuel = { kind: ENERGY.kind || 'fuel', kg0: fuelKg0, kg: fuelKg0,
                 litres0: fuelKg0 / kgL, litres: fuelKg0 / kgL, frac: 1,
                 kWh: ENERGY.kWh || 0, soc: 1, burnKgH: 0, drawKW: 0,
                 // G435: THE ENERGY STATE, SAID. `starved` the moment the tanks or
                 // the pack stop every engine (with the sim second it happened), and
                 // the ENDURANCE at the draw of this substep (seconds; Infinity at
                 // idle) - the user's 2 kWh trainer spiralled into the sea on the
                 // downwind leg with the throttle at 1.00 and nothing that said why
                 starved: false, starvedAt: null, enduranceS: Infinity,
                 // per vessel, in the order the spec lists them: litres now
                 vessels: (ENERGY.vessels || []).map(v => ({ bay: v.bay,
                   litres0: v.litres || 0, litres: v.litres || 0 })) };
  // WATER TANKS (GEN_RULES.water, the user 15 Nov: a release, a water shower): THE DUMP VALVE. The frame records the
  // water's kilos on its nodes (`mWater`, as `mFuel`); with the valve open (ctl.dump - the cockpit's, carried to the
  // worker as every ctl field is) they drain, every tank by the same fraction, at the outlets' Torricelli rate
  // (params.water.rateLs: every tank's own hole, summed). WDEF[i] is what has left node i: every door that rewrites a
  // node's mass from its base - the burn, the load (setFreight) - takes it off, so a burn after a dump does not put
  // the water back; reset fills the tanks again. No water: WDEF null and not one line below reads differently.
  const WAT = P_.water || null;
  const WAT_IDX = [], WAT0 = [];
  if (WAT) for (let i = 0; i < n; i++) if (def.nodes[i].mWater > 0) { WAT_IDX.push(i); WAT0.push(def.nodes[i].mWater); }
  const WDEF = WAT_IDX.length ? new Float64Array(n) : null;
  const water = { kg0: WDEF !== null ? WAT.kg0 : 0, kg: WDEF !== null ? WAT.kg0 : 0, frac: 1, open: false, flowKgS: 0,
                  rateLs: WAT ? WAT.rateLs : 0, kgL: (WAT && WAT.kgL) || 1,
                  tanks: WAT ? WAT.tanks.length : 0, outlets: WAT ? WAT.outlets : [] };
  if (WDEF !== null) ctl.dump = 0;          // (the valve's key: only a build with water carries it - input.js writes it then)
  // AIRBRAKES (GEN_RULES.airbrake): the blue handle, 0 in .. 1 full out - a key only a build with brakes carries
  const ABK = P_.airbrake || null;
  if (ABK) ctl.airbrake = 0;
  // a node's mass from its base (the def's, or the burn's while the tanks are drawn down), its load on top, its water off
  const massBase = i => {
    const k = FUEL_K[i];
    const base = (k >= 0 && fuel.frac !== 1) ? DRY0[k] + FUEL0[k] * fuel.frac : def.nodes[i].m;
    return FRX && FRX[i] !== 0 ? Math.max(0.5, base + FRX[i]) : base;
  };
  function waterFrame(dt) {
    water.open = !!ctl.dump;
    water.flowKgS = 0;
    if (!water.open || !(water.kg > 0) || !(water.kg0 > 0)) { out.waterKg = water.kg; out.waterFlow = 0; return; }
    const dkg = Math.min(water.kg, water.rateLs * water.kgL * dt);   // (rateLs: the tanks' summed outlets, 61_gen_frame)
    const f2 = Math.max(0, water.frac - dkg / water.kg0);
    water.frac = f2; water.kg = water.kg0 * f2; water.flowKgS = dkg / Math.max(1e-9, dt);
    for (let k = 0; k < WAT_IDX.length; k++) {
      const i = WAT_IDX[k];
      WDEF[i] = WAT0[k] * (1 - f2);
      setNodeMass(i, Math.max(0.5, massBase(i) - WDEF[i]));
    }
    out.waterKg = water.kg; out.waterFlow = water.flowKgS;
  }
  // the load factor and the rates: finite differences over one frame,
  // filtered (a node-beam sim's raw acceleration is the truss ringing)
  let vPrev = null, hdgPrev = null;
  // G1801 (DMG-D0): THE VELOCITY GUARD (DEFORM §5.4): a node faster than VGUARD m/s relative to the CG is a SIM FAULT, not a
  // flight - caught here before it becomes NaN, and the flight ends 'sim-diverged' (app.js, sim_host.js through
  // H.diverged, the rigs through stats().bad). Once a frame (readPanel, beside its CG pass), never a substep: n
  // subtractions and a compare. A NaN velocity trips it too. Read-only: the physics' bits are untouched. The validated
  // builds' worst in their gates is far under it (GATE DMGINST's census: a torn piece whips at ~70 m/s)
  const VGUARD = 150, VGUARD2 = VGUARD * VGUARD;
  const VG = { vMax: 0, node: -1, peak: 0, fault: null };   // this frame's fastest node (m/s rel. the CG), the peak since reset, the fault
  function guardFrame(cv) {
    let mx = 0, im = -1, nan = false;
    for (let i = 0; i < n; i++) {
      const i3 = i * 3, dx = v[i3] - cv[0], dy = v[i3+1] - cv[1], dz = v[i3+2] - cv[2], s2 = dx*dx + dy*dy + dz*dz;
      if (s2 > mx) { mx = s2; im = i; } else if (s2 !== s2) { nan = true; im = i; }
    }
    VG.vMax = Math.sqrt(mx); VG.node = im;
    if (VG.vMax > VG.peak) VG.peak = VG.vMax;
    // G1898.2 (coordinator): the SPEED fault ends a flight only with the damage layer on - with it off an elastic wreck whips
    // its nodes to ~1.8 x the impact speed off the CG (a 45 m/s trunk: 82 m/s), so an ~80 m/s impact would read 'sim-diverged'
    // where master flies on; off = master's game (as G1898's crash verdict). A NaN is a fault either way. The peak is kept.
    if (!VG.fault && (nan || (DMG_ON && mx > VGUARD2))) VG.fault = { why: nan ? 'nan' : 'speed', node: im, v: nan ? NaN : VG.vMax, t: simT };
  }
  out.nz = 1; out.nzMax = 1; out.nzMin = 1; out.r = 0; out.beta = 0; out.ny = 0; out.slipBall = 0;
  out.pitch = 0; out.roll = 0; out.hdg = 0; out.rpm = []; out.rpmEng = [];
  function resetPanel() {
    for (const e of eng) { e.running = !NO_PROP; e.key = NO_PROP ? 'off' : 'both'; e.crank = 0; e.seized = false; e.drown = false; }   // (a sailplane's entry is no engine: off)
    if (DRV) driveReset();          // G1826
    fuel.frac = 1; fuel.kg = fuel.kg0; fuel.litres = fuel.litres0; fuel.soc = 1;
    fuel.burnKgH = 0; fuel.drawKW = 0;
    fuel.starved = false; fuel.starvedAt = null; fuel.enduranceS = Infinity;
    out.starved = false; out.energyFrac = 1; out.submerged = false;
    for (const vs of fuel.vessels) vs.litres = vs.litres0;
    if (WDEF !== null) { WDEF.fill(0); water.kg = water.kg0; water.frac = 1; water.flowKgS = 0; water.open = false; ctl.dump = 0; out.waterKg = water.kg; out.waterFlow = 0; }   // (WATER: the tanks as filled, the valve shut)
    vPrev = null; hdgPrev = null;
    out.nz = 1; out.nzMax = 1; out.nzMin = 1; out.r = 0; out.ny = 0; out.slipBall = 0;
    VG.vMax = 0; VG.node = -1; VG.peak = 0; VG.fault = null;   // G1801
  }
  // the key, the starter and the hand on the prop. `start: true` cranks
  // (1.5 s, the viewer's `starterOk` deciding whether the bus can), `swing:
  // true` is a hand-prop; both need a live magneto position and fuel. A key
  // turned to 'off' stops the engine. Nothing here touches the throttle.
  function setEngine(i, patch) {
    const e = eng[i]; if (!e || !patch || NO_PROP) return;
    if (patch.key !== undefined) {
      e.key = ['off', 'l', 'r', 'both', 'start'].includes(patch.key) ? patch.key : 'both';
      if (e.key === 'off') { e.running = false; e.crank = 0; }
    }
    const canRun = e.key !== 'off' && !e.seized && !e.drown && (fuel.kind === 'battery' ? fuel.soc > 0 : fuel.frac > 0);
    if (patch.running !== undefined) e.running = !!patch.running && canRun;
    if (patch.swing && canRun) e.running = true;
    if (patch.start && canRun && !e.running) {
      const ok = typeof sim.starterOk === 'function' ? sim.starterOk(i) : true;
      if (ok) e.crank = 1.5;
    }
  }
  // per engine, the effective torque demand the burn and the shaft speed
  // share: idle floor + throttle, zero when the engine is not running
  const IDLE_T = (() => {
    const sh = (typeof GEN_SHAFT !== 'undefined') ? GEN_SHAFT : { staticK: 0.92, idleK: 0.28 };
    return Math.pow(sh.idleK / sh.staticK, 2);
  })();
  // THE REDLINE (PHYSICS-AUDIT step 3, 2026-11-21; 60_gen_spec genPropFit, 00_registry genShaftRpm). A fitted fixed-
  // pitch propeller (params.prop.V1) unloads with airspeed and the full-throttle rpm reaches the rated speed at its
  // redline speed; past it the throttle is held to what keeps the shaft AT the rated speed - the shaft law solved for
  // the torque: t = ((rpmK nR)^2 - (nR V / V1)^2) sigma / (powerK nS^2), less the idle's share. 1 below the redline
  // speed, and on every def without V1 (a governed propeller, an old def): the thrust they always had, to the bit.
  // `rpmK` a lower limit than the rated speed (a book's "at 2300 rpm" on a 2500 rpm motor: sim.thrustAt's fourth).
  // (GOVERNED, 21 Dec: the propeller's own choice over the engine's cs - genPropGov; a def without it reads as before)
  const govK = pr => typeof genPropGov === 'function' ? genPropGov(EN, pr) : !!(EN && EN.cs);
  const PR_V1 = (PR && PR.V1 > 0 && !govK(PR)) ? PR.V1 : 0;
  // A GOVERNED PROPELLER FLIES THE ACTUATOR DISC (PHYSICS-AUDIT step 6, 2026-11-22; 60_gen_spec genPropGovern): the
  // thrust at full throttle is the disc's at the blade's efficiency, capped standing (params.prop.cs { T0, etaB }) - in
  // this air: the power by the engine's own lapse, the cap by the static scaling (kT). No cs record: the quadratic.
  const PR_CS = (PR && PR.cs && PR.cs.T0 > 0 && EN && EN.powerW > 0 && typeof genPropDiscT === 'function') ? PR.cs : null;
  function csThrust(V, rhoA, kT, pk) {
    return Math.min(PR_CS.T0 * kT, genPropDiscT(EN.powerW * pk, PROPA, V, PR_CS.etaB, rhoA));
  }
  const SHAFT_K2 = (() => { const sh = (typeof GEN_SHAFT !== 'undefined') ? GEN_SHAFT : { staticK: 0.92 }; return sh.staticK * sh.staticK; })();
  function thrLimit(V, sg, pk, rpmK) {
    if (PR_V1 === 0) return 1;
    const x = V / PR_V1, r = rpmK > 0 ? rpmK : 1;
    const t = ((r * r - x * x) * sg / (Math.max(1e-6, pk) * SHAFT_K2) - IDLE_T) / (1 - IDLE_T);
    return t >= 1 ? 1 : t > 0 ? t : 0;
  }
  let THR_LIM = 1;                                   // this frame's (the aero pass sets it; the burn reads it)
  // THE PROPELLER AT IDLE (PHYSICS-AUDIT step 4, 2026-11-21; 60_gen_spec GEN_PROP_IDLE): each propeller's drag as a
  // share of its disc - by its engine's state: turning (x what is left of the throttle), dead and windmilling, seized.
  // Nothing at full throttle and nothing standing: the thrust those always had, to the bit. No propeller: nothing.
  const KW_RUN = typeof genPropIdleK === 'function' ? genPropIdleK(EN, PR, 'run') : 0;
  const KW_DEAD = typeof genPropIdleK === 'function' ? genPropIdleK(EN, PR, 'dead') : 0;
  const KW_STOP = typeof genPropIdleK === 'function' ? genPropIdleK(EN, PR, 'stopped') : 0;
  const KW_ON = KW_RUN > 0 || KW_DEAD > 0;
  // PROPELLER n (the user, 21 Dec: "propeller 2 still can't get updated on its own"): an engine with its own propeller
  // (def.params.props[k], 64_gen_build) flies ITS disc - its thrust law, its redline, its idle drag, its shaft speed, its
  // inertia, its P-factor, its wash and its swirl. props absent (every aeroplane whose propellers are one): PRX null and
  // every line below is the one propeller's, to the bit
  const PRX = (Array.isArray(P_.props) && P_.props.some(q => q)) ? Array.from({ length: Math.max(1, P_.nEngines || 1) }, (_, k) => {
    const pr = P_.props[k] || PR, A = Math.PI * (pr.D / 2) ** 2;
    return { PR: pr, A, V1: (pr.V1 > 0 && !govK(pr)) ? pr.V1 : 0,
             CS: (pr.cs && pr.cs.T0 > 0 && EN && EN.powerW > 0 && typeof genPropDiscT === 'function') ? pr.cs : null,
             kr: typeof genPropIdleK === 'function' ? genPropIdleK(EN, pr, 'run') : 0,
             kd: typeof genPropIdleK === 'function' ? genPropIdleK(EN, pr, 'dead') : 0,
             ks: typeof genPropIdleK === 'function' ? genPropIdleK(EN, pr, 'stopped') : 0 };
  }) : null;
  const tcapK = (c, V, rhoA, kT, kV, pk) => c.CS ? Math.min(c.CS.T0 * kT, genPropDiscT(EN.powerW * pk, c.A, V, c.CS.etaB, rhoA))
                                                 : Math.max(0, c.PR.Tstatic * kT - c.PR.kV2 * kV * V * V);
  const tlimK = (c, V, sg, pk, rpmK) => {
    if (c.V1 === 0) return 1;
    const x = V / c.V1, r = rpmK > 0 ? rpmK : 1;
    const t = ((r * r - x * x) * sg / (Math.max(1e-6, pk) * SHAFT_K2) - IDLE_T) / (1 - IDLE_T);
    return t >= 1 ? 1 : t > 0 ? t : 0;
  };
  const propRK = k => (PRX && PRX[k] ? PRX[k].PR.D : PR.D) / 2;      // (a disc's radius: the strikes, the trunks, the water)
  // the idling propellers' drag (N, every engine turning, throttles closed) at V in the probe's air: the trim's reading
  function idleDragAt(V, hAlt) {
    if (!KW_ON) return 0;
    const A = airOf();
    if (PRX) { let q = 0; for (const c of PRX) q += c.kr * c.A; return q * 0.5 * A.rho(hAlt == null ? hProbe : hAlt) * V * V; }
    return (def.params.nEngines || 1) * KW_RUN * 0.5 * A.rho(hAlt == null ? hProbe : hAlt) * V * V * PROPA;
  }
  function thrEffOf(i) {
    const e = eng[i]; if (!e || !e.running) return 0;
    const le = ctl.eng && ctl.eng[i];
    const t = Math.max(0, Math.min(THR_LIM, ctl.thr * (le ? (le.on ? +le.thr : 0) : 1)));
    return IDLE_T + (1 - IDLE_T) * t;
  }
  // the burn, once per substep: the sheet's rated figure times the mean
  // effective throttle across the engines, times the altitude power ratio
  function burn(dt) {
    if (!THERMO) return;
    let tSum = 0;
    for (let i = 0; i < nE0; i++) {
      const e = eng[i];
      if (e.crank > 0) { e.crank -= dt; if (e.crank <= 0) { e.crank = 0; e.running = true; } }
      tSum += thrEffOf(i);
    }
    const pk = out.powerK >= 0 ? out.powerK : 1;
    if (fuel.kind === 'battery') {
      fuel.drawKW = THERMO.drawKW * tSum * pk;
      if (fuel.kWh > 0 && fuel.drawKW > 0) {
        fuel.soc = Math.max(0, fuel.soc - fuel.drawKW * dt / 3600 / fuel.kWh);
        fuel.enduranceS = fuel.soc * fuel.kWh * 3600 / fuel.drawKW;
        if (fuel.soc <= 0) { for (const e of eng) e.running = false; starve(); }
      } else fuel.enduranceS = Infinity;
      out.energyFrac = fuel.soc;
      return;
    }
    fuel.burnKgH = THERMO.burnKgH * tSum * pk;
    out.energyFrac = fuel.frac;
    fuel.enduranceS = (fuel.kg0 > 0 && fuel.burnKgH > 0) ? fuel.frac * fuel.kg0 * 3600 / fuel.burnKgH : Infinity;
    if (!(fuel.kg0 > 0) || !(fuel.burnKgH > 0)) return;
    const f2 = Math.max(0, fuel.frac - fuel.burnKgH * dt / 3600 / fuel.kg0);
    if (f2 === fuel.frac) return;
    fuel.frac = f2;
    fuel.kg = fuel.kg0 * f2; fuel.litres = fuel.litres0 * f2;
    for (const vs of fuel.vessels) vs.litres = vs.litres0 * f2;
    for (let k = 0; k < FUEL_IDX.length; k++)
      setNodeMass(FUEL_IDX[k], WDEF === null
        ? (FRX ? DRY0[k] + FUEL0[k] * f2 + FRX[FUEL_IDX[k]] : DRY0[k] + FUEL0[k] * f2)   // (G2400: a load on a tank's node stays aboard)
        : Math.max(0.5, (FRX ? DRY0[k] + FUEL0[k] * f2 + FRX[FUEL_IDX[k]] : DRY0[k] + FUEL0[k] * f2) - WDEF[FUEL_IDX[k]]));   // (WATER: what the valve let go stays gone)
    if (f2 <= 0) { for (const e of eng) e.running = false; starve(); }   // tanks dry
  }
  function starve() {
    if (fuel.starved) return;
    fuel.starved = true; fuel.starvedAt = simT; out.starved = true;
  }
  // the readings that need a frame, not a substep: nz off the CG's own
  // acceleration against the body up, the yaw rate off the heading, the
  // attitude the viewer used to derive itself (43_pilot's formulas)
  function readPanel(dtFrame) {
    bodyAxes();
    const cv = cgVel();
    if (DMG_ON) guardFrame(cv);   // G1801; G1898.10: the layer off runs master's path (the page's NaN watchdog as before)
    if (vPrev && dtFrame > 0) {
      const ax = (cv[0] - vPrev[0]) / dtFrame, ay = (cv[1] - vPrev[1]) / dtFrame,
            az = (cv[2] - vPrev[2]) / dtFrame;
      const nzRaw = (ax * yUp[0] + ay * yUp[1] + az * yUp[2] + 9.81 * yUp[1]) / 9.81;
      const kf = Math.min(1, dtFrame / 0.15);
      out.nz += (nzRaw - out.nz) * kf;
      if (out.nz > out.nzMax) out.nzMax = out.nz;
      if (out.nz < out.nzMin) out.nzMin = out.nz;
      // B17 (the user's demo, 26 Dec: "the level indicator swings wildly against the attitude indicator"): THE BALL IS AN
      // ACCELEROMETER. A real inclinometer's ball rests where the APPARENT gravity points - the specific force across the
      // body (g plus what the CG feels sideways) against the one along body up - never the aerodynamic sideslip, which
      // the dials read before: on the ground at taxi speed any wind made beta tens of degrees (the ball pinned), and a
      // gust swung it with the air, not with the force on the aeroplane. ny: the lateral specific force (g, + right,
      // the same 0.15 s as nz); slipBall: the ball's angle in its tube (rad, + = the ball to the right - the low wing
      // on the ground, the outside of a skidding turn, the inside of a slipping one; centred when coordinated)
      const nyRaw = (ax * zRt[0] + ay * zRt[1] + az * zRt[2] + 9.81 * zRt[1]) / 9.81;
      out.ny += (nyRaw - out.ny) * kf;
      out.slipBall = Math.atan2(-out.ny, Math.max(0.2, out.nz));   // (nz floored: under ~0 g the ball floats to an end, it does not flip)
    }
    vPrev = cv;
    out.pitch = Math.asin(Math.max(-1, Math.min(1, -xAft[1])));
    out.roll = Math.atan2(-zRt[1], yUp[1]);
    // the heading in the NAV's own convention (38_nav.js: 0 = +x, toward +z)
    const hdg = Math.atan2(-xAft[2], -xAft[0]);
    if (hdgPrev != null && dtFrame > 0) {
      let dh = hdg - hdgPrev;
      while (dh > Math.PI) dh -= 2 * Math.PI;
      while (dh < -Math.PI) dh += 2 * Math.PI;
      out.r += (dh / dtFrame - out.r) * Math.min(1, dtFrame / 0.2);
    }
    hdgPrev = hdg; out.hdg = hdg;
    // sideslip: the air-relative velocity against the right axis
    const ax = cv[0] - (out.windX || 0), ay = cv[1] - (out.windY || 0), az = cv[2] - (out.windZ || 0);
    const Vt = hyp3(ax, ay, az);
    out.beta = Vt > 1 ? Math.asin(Math.max(-1, Math.min(1, (ax * zRt[0] + ay * zRt[1] + az * zRt[2]) / Vt))) : 0;
    // G435: UNDER THE WATER THE FLIGHT IS OVER. A wheeled build in the sea
    // stands on the seabed as on any ground (the floats' hydro is the only
    // water the solver pushes on) and the user "followed the plane to the
    // bottom of the sea, and it was like it continued flying". A metre of
    // water over the mass centre is the fact; the pilot and the game end it.
    if (!HY && world && typeof world.waterH === 'function') {
      const c = cgPos();
      const wh = world.waterH(c[0], c[2]);
      out.submerged = Number.isFinite(wh) && c[1] < wh - 1.0;
    } else out.submerged = false;
  }

  // wingspan datum for ground effect: outermost wing-strip node |z| in def
  // coordinates. Derived, not a fiche param — works for every aircraft.
  // G185: PER PLANE — a sesquiplane's lower wing reads its own span, not the
  // upper's. A monoplane has one entry and the same number as before.
  const bOf = [];
  for (const st of def.strips) if (st.kind === 'wing') {
    const k = st.plane | 0;
    let b = bOf[k] || 0;
    for (const i of [st.fIn, st.fOut, st.rIn, st.rOut])
      b = Math.max(b, Math.abs(def.nodes[i].p[2]));
    bOf[k] = b;
  }
  for (let k = 0; k < bOf.length; k++) bOf[k] = Math.max(0.1, (bOf[k] || 0) * 2);
  const bSpan = bOf[0] || 0.1;

  // G185.5: THE INDUCTION PAIRS. Targets: every wing strip, from the wing
  // strips of the OTHER planes (never its own — the polar has those); every
  // stab / V-tail strip, from every wing strip (the downwash). The tail pairs
  // are built for every aeroplane so the downwash can be MEASURED
  // (out.tailEps, the sheet's dEpsDa); they are APPLIED only when the def
  // asks for the vortex model (params.downwashModel 'vortex' — biplanes;
  // a monoplane keeps its calibrated constant and its numbers, to the bit).
  // A fin sees sidewash, which this does not model — no fin pairs.
  const NST = def.strips.length;
  const IND = P_.induction || { core: 0.30, kProbe: 3 };
  const DWM = P_.downwashModel || 'const';
  const WS = [];
  def.strips.forEach((st, i) => { if (st.kind === 'wing') WS.push(i); });
  const pairs = [];                 // [target strip, source strip, applied]
  for (let ti = 0; ti < NST; ti++) {
    const t = def.strips[ti];
    if (t.kind === 'wing') {
      for (const sj of WS) if ((def.strips[sj].plane | 0) !== (t.plane | 0)) pairs.push([ti, sj, 1]);
    } else if (t.kind === 'stab' || t.kind === 'vtail') {
      for (const sj of WS) pairs.push([ti, sj, DWM === 'vortex' ? 1 : 0]);
    }
  }
  const NP = pairs.length;
  const crossPlane = pairs.some(pr => def.strips[pr[0]].kind === 'wing');
  // passes a probe needs to converge the circulation: the wing<->wing loop is
  // a contraction (round-trip gain ~0.02, see HANDOVER G185.5) and three
  // passes leave a residual under 0.2 %; a monoplane's tail-only pairs are
  // open-loop and two passes measure them exactly
  const K_PROBE = NP ? (crossPlane ? (IND.kProbe || 3) : 2) : 1;
  const Gam = new Float64Array(NST), GamPrev = new Float64Array(NST);
  const vi = new Float64Array(NST * 3);
  const AIC = new Float64Array(NP * 3);
  const sA = new Float64Array(NST * 3), sB = new Float64Array(NST * 3), sD = [0, 0, 0];
  const sZA = new Float64Array(NST), sZB = new Float64Array(NST), sC = [0, 0, 0];   // G970: the bound's span coordinates (body lateral)
  const cpt = new Float64Array(NST * 3);
  // G197: THE WAKE THE POLAR ALREADY ASSUMES. Every strip carries the same
  // 2D lift coefficient, so the circulation is spanwise-uniform and the
  // trailing vorticity is all shed at the tips — and a uniformly loaded
  // wing's far-field centreline downwash is HALF the elliptic one (the
  // stock's tail read 0.22 for a classical 0.41; Prandtl's sigma read 0.87
  // of the fit). The polar's own 3D terms (a3d, eAR) assume near-elliptic
  // loading, so the kernel's SOURCES shed that loading: each source strip's
  // circulation is weighed by the elliptic template over its own plane's
  // live projected span, renormalised per plane every pass so the plane's
  // total circulation-length is conserved (strip forces are untouched —
  // this is the mutual term only). 'uniform' is the negative control.
  const LOADING = IND.loading || 'elliptic';
  const Ez = new Float64Array(NST), Dz = new Float64Array(NST), Wg = new Float64Array(NST);
  const PLANE = new Int8Array(NST); let NPL = 1;
  for (const j of WS) { PLANE[j] = def.strips[j].plane | 0; NPL = Math.max(NPL, PLANE[j] + 1); }
  const bHalf = new Float64Array(NPL);
  const ellF = u => { u = Math.max(-1, Math.min(1, u)); return 0.5 * (u * Math.sqrt(1 - u * u) + Math.asin(u)); };
  let aicHash = NaN, aicFresh = true;
  const cpOf = (ti, o) => {                 // a strip's control point: its attach-weighted c/4 (G1820: a split strip's)
    o[0] = o[1] = o[2] = 0;
    for (const [i, w] of (DMG.stripsSplit ? SW[ti] : def.strips[ti].w)) { o[0] += p[i*3]*w; o[1] += p[i*3+1]*w; o[2] += p[i*3+2]*w; }
    return o;
  };
  // the bound vortex of a wing strip: the quarter-chord line over the
  // strip's own sub-span (a half bay at t 0.28 / 0.78; the centre strip's
  // whole width at t 0.5), from its spar nodes and its c/4 weight
  const boundOf = (st, A, B) => {
    const cf = st.cf != null ? st.cf : 0.8, cr = 1 - cf;
    const tA = st.t === 0.5 ? 0 : st.t < 0.5 ? 0 : 0.5;
    const tB = st.t === 0.5 ? 1 : st.t < 0.5 ? 0.5 : 1;
    for (let k = 0; k < 3; k++) {
      const fi = p[st.fIn*3+k], fo = p[st.fOut*3+k], ri = p[st.rIn*3+k], ro = p[st.rOut*3+k];
      A[k] = cf * (fi + (fo - fi) * tA) + cr * (ri + (ro - ri) * tA);
      B[k] = cf * (fi + (fo - fi) * tB) + cr * (ri + (ro - ri) * tB);
    }
  };
  const _A = [0, 0, 0], _B = [0, 0, 0], _P = [0, 0, 0], _o = [0, 0, 0];
  const _Ai = [0, 0, 0], _Bi = [0, 0, 0], _Di = [0, 0, 0];
  // the influence coefficients: geometry only, per unit circulation, with
  // the GROUND IMAGE (mirrored in y about gH, circulation reversed) when the
  // pass has a ground — the cross-plane and tail terms then see ground
  // effect too, where the polar's McCormick factor only ever held a plane's
  // own image. Called once per frame in flight and on a geometry change in a
  // probe; never per substep (it is ~25 strip loops' worth of arithmetic).
  function buildAIC(gH, dx, dy, dz) {
    sD[0] = dx; sD[1] = dy; sD[2] = dz;
    for (const j of WS) { boundOf(def.strips[j], _A, _B); for (let k = 0; k < 3; k++) { sA[j*3+k] = _A[k]; sB[j*3+k] = _B[k]; } }
    // the template: the mean of sqrt(1 - (2z/b)^2) over each strip's bound
    // sub-span, b = the plane's live projected span (its outermost endpoint)
    // G970: z is the SPAN coordinate - the endpoint's offset from the nose
    // frame (the symmetry plane) along the body's own lateral axis (zRt,
    // fresh from bodyAxes() at the top of this pass). It read the WORLD z:
    // the span only while the aeroplane sat on z = 0 flying along x (HOME's
    // final, the tunnel's rest pose, where the two are the same number). At
    // A3, 11.6 km down z, every strip read u = -1, the sources came out
    // lopsided and the tail's downwash flipped 0.35 -> 0.18 on a flapped
    // final - a 0.35 elevator trim jump, and the cub flared into the ground
    avgP(def.refs.noseFrame, sC);
    for (const j of WS) {
      sZA[j] = (sA[j*3] - sC[0]) * zRt[0] + (sA[j*3+1] - sC[1]) * zRt[1] + (sA[j*3+2] - sC[2]) * zRt[2];
      sZB[j] = (sB[j*3] - sC[0]) * zRt[0] + (sB[j*3+1] - sC[1]) * zRt[1] + (sB[j*3+2] - sC[2]) * zRt[2];
    }
    bHalf.fill(0);
    for (const j of WS) bHalf[PLANE[j]] = Math.max(bHalf[PLANE[j]], Math.abs(sZA[j]), Math.abs(sZB[j]));
    for (const j of WS) {
      const b2 = bHalf[PLANE[j]] || 1, zA = sZA[j], zB = sZB[j];
      Dz[j] = Math.abs(zB - zA);
      const u0 = Math.min(zA, zB) / b2, u1 = Math.max(zA, zB) / b2;
      Ez[j] = LOADING === 'uniform' ? 1
            : (u1 - u0 > 1e-9 ? (ellF(u1) - ellF(u0)) / (u1 - u0) : Math.sqrt(Math.max(0, 1 - u0 * u0)));
    }
    for (let ti = 0; ti < NST; ti++) { cpOf(ti, _P); cpt[ti*3] = _P[0]; cpt[ti*3+1] = _P[1]; cpt[ti*3+2] = _P[2]; }
    for (let q = 0; q < NP; q++) {
      const ti = pairs[q][0], sj = pairs[q][1];
      const rc = IND.core * def.strips[sj].chord;
      _P[0] = cpt[ti*3]; _P[1] = cpt[ti*3+1]; _P[2] = cpt[ti*3+2];
      _A[0] = sA[sj*3]; _A[1] = sA[sj*3+1]; _A[2] = sA[sj*3+2];
      _B[0] = sB[sj*3]; _B[1] = sB[sj*3+1]; _B[2] = sB[sj*3+2];
      _o[0] = _o[1] = _o[2] = 0;
      vkHorseshoe(_A, _B, sD, rc, _P, _o);
      if (gH !== null && gH !== undefined) {
        _Ai[0] = _A[0]; _Ai[1] = 2*gH - _A[1]; _Ai[2] = _A[2];
        _Bi[0] = _B[0]; _Bi[1] = 2*gH - _B[1]; _Bi[2] = _B[2];
        _Di[0] = dx; _Di[1] = -dy; _Di[2] = dz;
        const im = [0, 0, 0];
        vkHorseshoe(_Ai, _Bi, _Di, rc, _P, im);
        _o[0] -= im[0]; _o[1] -= im[1]; _o[2] -= im[2];
      }
      AIC[q*3] = _o[0]; AIC[q*3+1] = _o[1]; AIC[q*3+2] = _o[2];
    }
  }
  // a cheap signature of what the coefficients depend on
  function aicSig(gH, dx, dy, dz) {
    let h = (gH === null || gH === undefined) ? -1e9 : gH;
    for (const j of WS) { const st = def.strips[j];
      for (const i of [st.fIn, st.fOut, st.rIn, st.rOut]) h += p[i*3] + 2*p[i*3+1] + 3*p[i*3+2]; }
    return h * 1.000001 + dx * 7 + dy * 11 + dz * 13;
  }
  // the weighed sources. The bound vortex runs root to tip on BOTH sides,
  // so the two sides' circulations carry opposite signs; folding the side's
  // sign in (sg) makes a lifting plane's circulation one-signed and the
  // template can run plane-wide, centre strip included (excluded, the centre
  // kept its uniform value beside a root raised to 1.25x — a dip shedding a
  // counter-rotating pair right under the tail, 30 % of the effect). The
  // plane's MEAN circulation is spread on the elliptic template, scaled so
  // the template integrates to the same total, and each strip's own
  // deviation from the mean (washout, flaps, ailerons, wash) is shed where
  // it is — a washed-out tip is not rolled off twice, an aileron's
  // antisymmetric part cancels in the mean and rides the deviations.
  const pG = new Float64Array(NPL), pS = new Float64Array(NPL), pDz = new Float64Array(NPL), pEDz = new Float64Array(NPL);
  const sgOf = new Float64Array(NST);
  for (const j of WS) sgOf[j] = def.strips[j].side < 0 ? -1 : 1;
  // BEAM-FLAT: the pairs and the strips' weights flat (the target's place, the source, what the pair is for; a strip's nodes x 3)
  const PQt = new Int32Array(NP), PQj = new Int32Array(NP), PQv = new Uint8Array(NP), PQs = new Uint8Array(NP);
  for (let q = 0; q < NP; q++) { const k = def.strips[pairs[q][0]].kind; PQt[q] = pairs[q][0]; PQj[q] = pairs[q][1]; PQv[q] = pairs[q][2] ? 1 : 0; PQs[q] = k === 'stab' || k === 'vtail' ? 1 : 0; }
  const SWO = new Int32Array(def.strips.length + 1), SWI = [], SWW = [];
  def.strips.forEach((st, j) => { for (const [i, w] of st.w) { SWI.push(i * 3); SWW.push(w); } SWO[j+1] = SWI.length; });
  function weighSources() {
    if (LOADING === 'uniform') { for (const j of WS) Wg[j] = Gam[j]; return; }
    pG.fill(0); pDz.fill(0); pEDz.fill(0);
    for (const j of WS) { const k = PLANE[j];
      pG[k] += sgOf[j] * Gam[j] * Dz[j]; pDz[k] += Dz[j]; pEDz[k] += Ez[j] * Dz[j]; }
    for (let k = 0; k < NPL; k++) { pS[k] = pEDz[k] > 1e-9 ? pDz[k] / pEDz[k] : 1; pG[k] = pDz[k] > 1e-9 ? pG[k] / pDz[k] : 0; }
    for (const j of WS) {
      const k = PLANE[j], gt = sgOf[j] * Gam[j];
      Wg[j] = sgOf[j] * (pG[k] * pS[k] * Ez[j] + (gt - pG[k]));
    }
  }
  function applyInduction() {
    vi.fill(0); weighSources();
    for (let q = 0; q < NP; q++) {
      if (PQv[q] === 0) continue;
      const g = Wg[PQj[q]];
      if (!g) continue;
      const ti = PQt[q];
      vi[ti*3] += AIC[q*3] * g; vi[ti*3+1] += AIC[q*3+1] * g; vi[ti*3+2] += AIC[q*3+2] * g;
    }
  }
  // the tail's downwash, MEASURED whether or not it is applied: the induced
  // angle at the stab strips from every wing strip's circulation
  function measureTailEps() {
    // the MEAN induced velocity over the tail strips (each strip sums its
    // wing sources; the strips are then averaged, not summed)
    let eps = 0, nT = 0, last = -1; weighSources();
    for (let q = 0; q < NP; q++) {
      if (PQs[q] === 0) continue;
      const ti = PQt[q];
      if (ti !== last) { nT++; last = ti; }
      const g = Wg[PQj[q]];
      if (!g) continue;
      // downwash = induced velocity against the tail's normal (yUp for a stab)
      eps += -(AIC[q*3]*yUp[0] + AIC[q*3+1]*yUp[1] + AIC[q*3+2]*yUp[2]) * g;
    }
    return nT ? eps / nT : 0;
  }

  function reset(drop = 0) {
    spawnGrace = drop ? 0 : SPAWN_GRACE_F; spawnGraceF = 0;   // SPAWN-GRACE: a parked spawn settles first (a drop test is a drop)
    PFO.netF = 0; PFO.mErr = 0;
    if (TWL) twReset();                              // G3800: the tail contact steered (or pinned) again, centred
    if (WB) HYDRO.wetReset(WB);                     // G1384.3: a fresh aeroplane is dry and whole
    if (_obLive) { _obWay.fill(0); _obLive = false; }   // WS-193: a fresh aeroplane touches nothing
    dmgReset();                    // G1470: every member whole, every set undone (before G610's k restore below)
    // (G610) a reset is the aeroplane as it FLIES: a rig's trueBox() (the load test on the garage's own sim)
    // lasts until the next one, so the roll-out after a sandbag test flies the flight box again
    if (subN !== (P_.substeps ?? 24)) {
      for (const b of beams) if (b.kTrue != null) { b.k = b.kF; b.c = b.cF; b.sK = b.kF / b.kTrue; }
      subN = P_.substeps ?? 24;
    }
    if (NP) { Gam.fill(0); GamPrev.fill(0); aicHash = NaN; }   // G185.5
    totalM = 0;                    // G121: masses may have changed (setNodeMass)
    resetPanel();                  // the panel arc: tanks as built, engines running
    for (let i = 0; i < n; i++) {
      const nd = def.nodes[i];
      p[i*3] = nd.p[0]; p[i*3+1] = nd.p[1]; p[i*3+2] = nd.p[2];
      v[i*3] = v[i*3+1] = v[i*3+2] = 0;
      m[i] = FRX && FRX[i] !== 0 ? Math.max(0.5, nd.m + FRX[i]) : nd.m; r[i] = nd.r;   // G2400: a reset keeps the load aboard (setFreight)
      totalM += m[i];
      rigGround(i, m[i]);          // hoisted; reset only ever runs post-build
    }
    // G661 (A2-RUNWAYS, a small local edit in A1-PHYS's solver): THE WHEEL STANDS ON THE GROUND, NOT IN
    // IT. The ground spring holds a wheel's share of the weight by penetrating: 2.0 cm under each main of
    // the stock build, 2.8 under the aluminium Cessna's nosewheel (measured) - a rigid drawn tyre sunk
    // that far into the runway, the playtest's 142532 ("that's not acceptable anymore"). The drawn tyre IS
    // the loaded tyre, so each wheel's contact radius carries its own static deflection: the share of
    // the weight the level stance gives it (the lever of the CG between the mains and the third wheel)
    // over its own ground stiffness. K, C and every force law are unchanged - the spring meets the
    // ground that much earlier, so at rest the wheel's rim is on the surface. Every other node: rC = r.
    // G2044 (DMG-SETTLE): ...less its standoff outside the drawn surface (61_gen_frame's `so`: the boxes' third chords, a
    // modelling depth under the wing's and the stab's drawn section, beside the fin's) - the ground meets the surface.
    // A Jodel's wing that came off rested on its lower caps, its drawn covering 12 cm over the ground; flight never
    // reaches the ground with these nodes, and the law (K, C, friction) is unchanged
    for (let i = 0; i < n; i++) rC[i] = r[i] - (def.nodes[i].so || 0);
    // PC6-OLEO: the telescopic tail strut starts at its STATIC stroke (the charge's: the wheel up its axis by sSt from the
    // drawn, fully extended place) - the rest pose is the parked one; airborne, the gas extends it to the drawing
    if (TELE !== null) {
      const T = TELE, w3 = T.tw * 3, a3 = T.oa * 3, b3 = T.ob * 3;
      let ux = p[a3] - p[b3], uy = p[a3 + 1] - p[b3 + 1], uz = p[a3 + 2] - p[b3 + 2];
      const Lu = hyp3(ux, uy, uz) || 1e-9, sS = T.O ? T.O.sSt || 0 : 0;
      T.off = 0; T.offMax = 0;
      p[w3] += ux / Lu * sS; p[w3 + 1] += uy / Lu * sS; p[w3 + 2] += uz / Lu * sS;
      T.s = sS; T.sd = 0; T.F = 0; T.sMax = sS; T.fMax = 0; T.bottomed = 0;
    }
    {
      const M = (def.refs && def.refs.mains) || [], tw = def.refs ? def.refs.tw : null, W = totalM * 9.81;
      if (M.length) {
        let cx = 0; for (let i = 0; i < n; i++) cx += def.nodes[i].p[0] * def.nodes[i].m; cx /= totalM;
        let xm = 0; for (const i of M) xm += def.nodes[i].p[0]; xm /= M.length;
        const hasTw = tw != null && tw >= 0, xt = hasTw ? def.nodes[tw].p[0] : xm;
        const sT = hasTw && Math.abs(xt - xm) > 1e-3 ? Math.max(0, Math.min(1, (cx - xm) / (xt - xm))) : 0;
        const def0 = (i, share) => Math.max(0, Math.min(0.05, share * W / KGn[i]));
        const nT = hasTw && TW2 >= 0 ? 2 : 1;                   // G3800: a twin boom's two tail contacts share it
        for (const i of M) rC[i] = r[i] + def0(i, (1 - sT) / M.length);
        if (hasTw) { rC[tw] = r[tw] + def0(tw, sT / nT); if (nT === 2) rC[TW2] = r[TW2] + def0(TW2, sT / nT); }
        if (TWL) twSize(sT * W / nT);                          // G3800: the tail contact's law sized off its static load
      }
    }
    // SKIS: each contact's elements off the node's own contact radius (the tyre's, G661's share in it; a plain ski's
    // pedestal), the drawn ski's height (skis down), and the selector back to the surface's at the first step
    if (SKI !== null) {
      ctl.ski = null; SKI.snap = SKI.time > 0;
      for (const c of SKI.C) { c.hT = rC[c.node]; c.R = r[c.node]; c.eS.zc = c.eT.zc = 0; c.pitch = 0; c.on = 0; c.z = 0; c.load = 0; }
      SKI.pos = 1; for (const c of SKI.C) c.hS0 = skiHeight(SKI, c);
      skiSetHeights();
    }
    for (const b of beams) {
      b.L0 = hyp3(p[b.b*3]-p[b.a*3], p[b.b*3+1]-p[b.a*3+1], p[b.b*3+2]-p[b.a*3+2]);
      // G185: RIGGING. A wire's rest length is a hair short of the drawn
      // distance, so it stands in tension at rest — the turnbuckle's job.
      if (b.pre) b.L0 *= (1 - b.pre);
      b.strain = 0;
      b.Lr = b.L0;                 // G1470: the rest length as built, what a set is measured from
    }
    for (const C of clusters) { clusterRest(C); twistRest(C); }   // G294 / G350: the rest shape, as built
    // THE THREE-POINT STANCE (2026-09-04, the user: "quite a few of my builds
    // break their tailwheel simply on spawning, it just flips"). def.nodes are
    // the LEVEL attitude: on a taildragger the tail hangs ~1 m in the air and
    // FALLS onto the tailwheel in the first half second of every spawn
    // (measured on the default build: TW from y 1.08 to 0.09 in 0.67 s), the
    // one slam a 6 cm leg cannot take — it drove the node through the plane of
    // its anchors. So the airframe is pitched about the mains' axle until the
    // third wheel's contact shares the mains' ground line, BEFORE the first
    // step: the static stance the settle would have found, without the drop.
    // A tricycle gets the same treatment onto its nosewheel. Nothing changes
    // for a build without a third wheel, and a stance out of reach (the small
    // root of A sin t + B cos t = C does not exist) leaves the pose alone.
    // NOT CALLED HERE: it is a PLACEMENT step the GAME takes (app.js
    // applyRoute, right after reset and before placeAtStand), like the stand
    // itself. Measured: taken inside reset it moved every flying gate's
    // spawn, and three marginal cases (PILOT hover/card, FLEX alloy, GEN
    // sink) landed on the other side of their thresholds — the battery's
    // datum is the level drop + 600-frame settle, and it stays so.
    let minC = Infinity;
    for (let i = 0; i < n; i++) minC = Math.min(minC, p[i*3+1] - rC[i]);
    for (let i = 0; i < n; i++) p[i*3+1] += -minC + 0.01 + drop;
    ctl.thr = ctl.de = ctl.da = ctl.dr = ctl.brake = ctl.flap = ctl.brakeD = 0;
    if ('airbrake' in ctl) ctl.airbrake = 0;   // (AIRBRAKES: the handle in)
    ctl.twLock = 1;                                  // G3800: the tailwheel lock in (a lockable wheel: straight)
    ctl.wr = null;                                   // G2480: the water rudders back to the rule
    if (GR) { ctl.gear = 1; if ('gearEmg' in ctl) ctl.gearEmg = 0; GR.pos = 1; GR.lift = 0; GR.emerg = false; GR.moving = 0; GR.cda = P_.fusCdA.slice(); if (WB) WB.lift = null;
              out.gear = 1; out.gearMov = 0; out.gearWow = 1; out.gearEmerg = 0; }   // RETRACT-1: on the ground, on its wheels
    ctl.eng = null;                                  // G194: every lever back to full
    // G348: ...AND AGAIN AT THE FIRST STEP. placeAtAerodrome rotates the
    // airframe AFTER reset — a strip at heading 0 is the built pose turned
    // 180° about y, and a rotation extraction warm-started from identity
    // has no gradient at exactly 180° (Müller 2016's one blind spot): the
    // fin cluster's goal was the fin as built, mirrored, 2 m of pull on the
    // tail — every conventional aeroplane placed at heading 0 stood on its
    // nose (GATE HONEST's paved strip rolled 0.7 m in 8 s from G327 on). The
    // rest shape is re-taken from the pose the first step finds, R identity
    // there by construction; every later turn is incremental.
    clusterFresh = true;
    simT = 0;
  }
  function stance() {
    const M = def.refs && def.refs.mains;
    let tw = def.refs && def.refs.tw;
    if (!M || !M.length || tw == null || tw < 0) return 0;
    let ax = 0, ay = 0;
    for (const i of M) { ax += p[i*3]; ay += p[i*3+1]; }
    ax /= M.length; ay /= M.length;
    // LAZAIR-TWIN (24 Nov, the user: "The Lazair actually sits on its tail at rest, the front wheel is there for braking"):
    // a nose wheel ahead of the mains, the CG behind them and the V tips' extra wheels aft (refs.xw): it rests on the
    // mains and the tips - the pose is pitched onto the TIPS, the nose wheel a bumper over the ground. No refs.xw: as before
    const XW = def.refs && def.refs.xw;
    if (XW && XW.length && p[tw*3] < ax && p[XW[0]*3] > ax) {
      let mx = 0, mt = 0;
      for (let i = 0; i < n; i++) { const mi = def.nodes[i].m || 0; mx += p[i*3] * mi; mt += mi; }
      if (mt > 0 && mx / mt > ax) tw = XW[0];
    }
    const A = p[tw*3] - ax, B = p[tw*3+1] - ay, C = rC[tw] - rC[M[0]];
    const R = hyp2(A, B);
    if (R < 1e-6 || Math.abs(C) > R) return 0;
    // TRICYCLE-STANCE (23 Nov, the refit 172's tail post on the ground at every spawn): A sin t + B cos t = C has two
    // roots, asin(C/R) - phi and pi - asin(C/R) - phi (phi = atan2(B, A)). The first is the small one only when the
    // third wheel is AFT of the mains (A > 0, a tailwheel); a nosewheel lies forward (-x), phi is near +-pi, the first
    // root came out ~3 rad, the 34 deg guard refused it, and no tricycle was ever stood on its three wheels - it fell
    // level onto its nosewheel, rocked back and (the refit 172) struck its tail post. The root nearest zero now.
    const wrap = t => t - 2 * Math.PI * Math.round(t / (2 * Math.PI));
    const r1 = wrap(Math.asin(C / R) - Math.atan2(B, A)), r2 = wrap(Math.PI - Math.asin(C / R) - Math.atan2(B, A));
    const th = Math.abs(r1) <= Math.abs(r2) ? r1 : r2;
    if (!(Math.abs(th) < 0.6)) return 0;          // 34 deg: past that it is not a stance
    const cs = CORE_MATH.cos(th), sn = CORE_MATH.sin(th);
    // (TRICYCLE-STANCE: reset left the LOWEST contact 1 cm clear (+ its drop) - a nosewheel's, on a nose-low build - and
    // the turn about the mains lifts it to the mains' line, 16 cm up on the refit 172: the lowest contact goes back to
    // the height reset gave it. A tailwheel's turn ends with the mains still lowest, where they were: a no-op there.)
    let min0 = Infinity, min1 = Infinity;
    for (let i = 0; i < n; i++) min0 = Math.min(min0, p[i*3+1] - rC[i]);
    for (let i = 0; i < n; i++) {
      const dx = p[i*3] - ax, dy = p[i*3+1] - ay;
      p[i*3] = ax + dx * cs - dy * sn;
      p[i*3+1] = ay + dx * sn + dy * cs;
    }
    for (let i = 0; i < n; i++) min1 = Math.min(min1, p[i*3+1] - rC[i]);
    if (min1 > min0) for (let i = 0; i < n; i++) p[i*3+1] -= min1 - min0;
    return th;
  }

  // ---- small vec helpers on flat arrays ----
  const norm3 = a => { const L = hyp3(a[0], a[1], a[2]) || 1e-9;
    a[0] /= L; a[1] /= L; a[2] /= L; return a; };
  const xAft = [0,0,0], yUp = [0,0,0], zRt = [0,0,0], t1 = [0,0,0], t2 = [0,0,0], WAXV = [0,0,0];
  const avgP = (ids, o) => { o[0]=o[1]=o[2]=0;
    for (const i of ids) { o[0]+=p[i*3]; o[1]+=p[i*3+1]; o[2]+=p[i*3+2]; }
    const k = 1 / ids.length; o[0]*=k; o[1]*=k; o[2]*=k; };
  function bodyAxes() {
    if (ATT) genAttXAft(ATT, p, xAft, ATTB);
    else { avgP(def.refs.noseFrame, t1); avgP(def.refs.tailMid, t2);
      xAft[0]=t2[0]-t1[0]; xAft[1]=t2[1]-t1[1]; xAft[2]=t2[2]-t1[2]; norm3(xAft); }
    avgP(def.refs.upLo, t1); avgP(def.refs.upHi, t2);
    yUp[0]=t2[0]-t1[0]; yUp[1]=t2[1]-t1[1]; yUp[2]=t2[2]-t1[2]; norm3(yUp);
    zRt[0]=yUp[1]*xAft[2]-yUp[2]*xAft[1];   // right = up x aft (nose -x)
    zRt[1]=yUp[2]*xAft[0]-yUp[0]*xAft[2];
    zRt[2]=yUp[0]*xAft[1]-yUp[1]*xAft[0]; norm3(zRt);
  }

  // sig = ground-effect downwash factor (1 = free air). It scales the induced
  // drag term AND raises the lift slope via the lifting-line identity
  // 1/a3d = 1/a0 + 1/eAR (a0 reconstructed from the registry constants).
  // dCl0/dCd0/dAStall = high-lift deltas (already scaled by flap fraction):
  // flaps are camber + drag + reduced stall margin, never a bare alpha shift.
  function polar(al, P, sig = 1, dCl0 = 0, dCd0 = 0, dAStall = 0) {
    const s = Math.min(1, Math.max(0, (Math.abs(al) - (P.aStall - dAStall)) / 0.10));
    let a3 = P.a3d;
    if (sig < 1) a3 = 1 / (1 / P.a3d - (1 - sig) / P.eAR);
    // (G2355: the stalled terms only past the stall's start. With s = 0 each adds a signed zero, which leaves its sum the
    // same number unless that sum is itself zero - then the whole formula runs, so the bits are the old ones; the attached
    // flow then needs no sine at all, where it took three a strip a substep)
    const Ca = (P.Cl0 + dCl0 + a3 * al) * (1 - s);
    const Cl = s > 0 || Ca === 0 ? Ca + 1.1 * CORE_MATH.sin(2 * al) * s : Ca;
    const CdAtt = P.Cd0 + dCd0 + sig * Cl * Cl / P.eAR;
    let Cd = CdAtt * (1 - s);
    if (s > 0 || Cd === 0) { const sa = CORE_MATH.sin(al); Cd += (P.Cd0 + dCd0 + 1.9 * sa * sa) * s; }
    return [Cl, Cd];
  }

  // strip force pass. probe=true: no prop/wash, aero only.
  const sc=[0,0,0], sw_=[0,0,0], sn=[0,0,0];
  // the engines' constant bookkeeping, once per sim rather than once per substep (PHYSICS PERF
  // 2026-09-24: the pass allocated these every call - GC is 4 % of a frame)
  const LEV = i => { const e = ctl.eng && ctl.eng[i]; return e ? (e.on ? +e.thr : 0) : 1; };
  const ENG_OF = def.refs.engineOf || def.refs.engine.map(() => 0);
  const ENG_CNT = (() => { const nE = def.params.nEngines || 1, c = new Array(nE).fill(0); for (const k of ENG_OF) if (k < nE) c[k]++; return c; })();
  const CW_I = [0, 0, 0, 0], CW_W = [0, 0, 0, 0];
  // G2080 ENGINE-TORQUE: THE PROPELLER'S OWN MOMENTS. Until here a propeller was a force along the body axis at its
  // mount nodes and a scalar wash; nothing knew which way it turned (futureDesigns/PROP-EFFECTS-2026-09-05.md). Four
  // effects, each from the build's own numbers - the shaft law (00_registry genShaftRpm), the disc, the blades' mass,
  // the hand (`engines[i].sense`, +1 clockwise from behind):
  //   REACTION TORQUE  the engine's torque on the crankcase, Q = thrEff . powerK . P_rated / omega_rated (at the prop
  //                    shaft, through the reduction): the airframe rolls against the prop, sense . Q about +xAft
  //   GYROSCOPIC       the prop's angular momentum H = I_p . Omega . sense . forward, and the airframe pays H x omega_body
  //                    whenever it turns (the tail-up's yaw, a pitch in a turn)
  //   P-FACTOR         blade-element theory, a constant-pitch, constant-chord blade (beta . Omega r = p n along the span):
  //                    an in-plane air velocity u_p at the disc loads the blade advancing into it, and the moment is
  //                    M = sense . (K p n / 2 + T / (2 Omega)) . u_p  (a VECTOR along u_p: air from below, a right
  //                    yaw-left for the Lycoming hand). K = N rho c a R^2 / 4 is calibrated on the model's own static
  //                    point (K = T0 / (Omega0 (p n0 - v_i0)), p = V0 / n_rated the zero-thrust pitch of the synthesis), so
  //                    no blade constant is invented; K p is weakly p-dependent (the static thrust carries it)
  //   SWIRL            the slipstream carries the torque's angular momentum: a solid-body rotation omega_s = 2 Q_s /
  //                    (rho V_w pi R_w^4) inside the contracted wake (R_w from momentum theory), added to the local air
  //                    of every TAIL strip the wash reaches (st.wash), about the nearest engine's axis - the fin and the
  //                    stab answer it through their own polars. NOT the wing: in a nacelle's wake the grid has three
  //                    strips (wash 0.07 / 0.99 / 0.39 on the twin) that are not centred on the axis, so the swirl made
  //                    a net LIFT there - a false roll couple at the nacelle's 1.65 m arm that leaned the same-hand twin
  //                    RIGHT under its own left torque (GATE ENGTORQUE, measured). The wing's real de-swirl (it takes
  //                    back part of the torque's roll) is the named cut that buys
  // The three moments are PURE COUPLES (no net force) spread over the engine's mount nodes and their beam neighbours -
  // f_i = (J^-1 M) x r_i, J = sum(|r|^2 I - r r^T), the least-norm set of forces that makes exactly M.
  // PAR.propFx gates each (1 = on) for the A/B the gates and the evidence read; read once per sim.
  const PFX = (typeof PAR !== 'undefined' && PAR.propFx) || {};
  const FX_TQ = PFX.torque !== 0, FX_GY = PFX.gyro !== 0, FX_PF = PFX.pfactor !== 0, FX_SW = PFX.swirl !== 0;
  const FX_ON = FX_TQ || FX_GY || FX_PF || FX_SW;
  const ENG_DEF = P_.engines || [];
  const SENSE = new Float64Array(Math.max(1, ENG_CNT.length));
  for (let k = 0; k < SENSE.length; k++) SENSE[k] = (ENG_DEF[k] && ENG_DEF[k].sense === -1) ? -1 : 1;
  // the prop's polar moment (62_gen_aero: k . m . R^2 from the blades' mass) - a def that states none spins nothing
  const I_PROP = (PR && PR.I > 0) ? PR.I : 0;
  // the rated torque at the prop shaft
  const GEAR = (EN && EN.gear > 0) ? EN.gear : 1;
  const OMEGA_R = 2 * Math.PI * ((EN && EN.rpm > 0 ? EN.rpm : 2300) / GEAR) / 60;
  const Q_R = ((EN && EN.powerW > 0) ? EN.powerW : 0) / OMEGA_R;
  // the P-factor's blade constant K . p at the datum air, off the static full-throttle point
  const pfKp = (pr, A) => {
    if (!(pr && pr.Tstatic > 0 && pr.kV2 > 0) || typeof genShaftRpm !== 'function') return 0;
    const n0 = genShaftRpm(EN, pr, 1, 0, 1, 1, true) / 60, nR = OMEGA_R / (2 * Math.PI);
    const pitch = Math.sqrt(pr.Tstatic / pr.kV2) / nR;
    const vi0 = 0.5 * Math.sqrt(2 * pr.Tstatic / (RHO * A));
    const den = 2 * Math.PI * n0 * Math.max(0.2 * pitch * n0, pitch * n0 - vi0);
    return den > 0 ? pr.Tstatic * pitch / den : 0;
  };
  const PF_KP = pfKp(PR, PROPA);
  // (PROPELLER n: each engine's own inertia and blade constant; one propeller's for all without PRX)
  const I_PK = PRX ? PRX.map(c => (c.PR && c.PR.I > 0) ? c.PR.I : 0) : null;
  const PF_K = PRX ? PRX.map(c => pfKp(c.PR, c.A)) : null;
  // each engine's node set: its mount nodes and every node one beam away
  const ENG_SET = (() => {
    const sets = [], adj = new Map();
    for (const b of def.beams) {
      const a = b.a != null ? b.a : b[0], c = b.b != null ? b.b : b[1];
      if (!adj.has(a)) adj.set(a, []); if (!adj.has(c)) adj.set(c, []);
      adj.get(a).push(c); adj.get(c).push(a);
    }
    for (let k = 0; k < SENSE.length; k++) {
      const s = new Set();
      for (let j = 0; j < ENG_N.length; j++) if (((ENG_OF[j] | 0) < SENSE.length ? ENG_OF[j] | 0 : 0) === k) {
        s.add(ENG_N[j]); for (const q of (adj.get(ENG_N[j]) || [])) s.add(q);
      }
      sets.push(Int32Array.from(s));
    }
    return sets;
  })();
  // per engine, refreshed by the thrust pass: the hub (mount centroid), the swirl rate, the wake radius, the sense
  const SW_HUB = new Float64Array(SENSE.length * 3), SW_W = new Float64Array(SENSE.length), SW_R = new Float64Array(SENSE.length);
  let swirlOn = false;
  // WS-899 SWIRL-NEW: each disc's wake radius whenever it thrusts (the swirl switch or not: the wash has an edge too), the
  // fin strips' share inside it (SH_F, published: GATE ENGTORQUE's rows read it) and the share's mean point (_shP)
  const SW_RW = SWIRL_NEW ? new Float64Array(SENSE.length) : null;
  const SH_F = SWIRL_NEW ? new Float64Array(def.strips.length).fill(1) : null;
  const _shP = [0, 0, 0];
  // (-9, A0 31 Dec on Pilot cubcheck-2 / ref334-16): THE WAKE DRIFTS WITH THE AIR IT IS MADE OF. The in-plane air at the
  // disc (the free stream's part across the axis: a side wind, and the air from below with the nose up) carries the
  // slipstream across at that speed while it travels aft at its own mean speed Vf + w/2, so a point a metres behind the
  // hub has its wake's axis a x u_perp / (Vf + w/2) across. SW_DR holds that slope per disc; the swirl's distance off the
  // axis (swirlAt), a fin strip's share (finShare) and the cap's tube distance measure from the drifted axis. The swirl
  // still turns about xAft; the wash's own share (st.wash) does not move. Off: PAR.propFx.drift 0 (-3's reading). Named
  // cuts: the wing's downwash on the wake's path (it bends the wake back down behind a lifting wing) and the wake's own
  // curvature (a straight line from the hub) are not taken, and the cap's spin taken back is still summed about the hub's
  // axis; disc theory's, no constant of ours. Read: out.swDr, disc 0's slope (GATE ENGTORQUE's tube follows it).
  const SW_DR = SWIRL_NEW && PFX.drift !== 0 ? new Float64Array(SENSE.length * 3) : null;
  if (SWIRL_NEW) { out.finShare = SH_F; out.wakeRW = SW_RW; }
  // ...and THE FIN'S OWN READING (GATE ENGTORQUE's referee: under the switch, or a gate's PAR.propFx.finDiag = 1 on a live
  // sim - a sum the forces never read, so the live flight stays itself): each pass, the fin strips' yaw moment about the CG
  // (out.finYaw, N.m along yUp, + = nose LEFT), their roll moment about disc 0's axis (out.finRoll, along xAft: what the
  // fin takes back out of the wake's spin), the swirl's torque Qs (out.finQs) and the smallest offset off that axis of a
  // fin strip's part inside the wake (out.finDmin, m; Infinity: none inside)
  const FIN_DIAG = SWIRL_NEW || PFX.finDiag === 1;
  const SW_QS = FIN_DIAG ? new Float64Array(SENSE.length) : null;
  if (FIN_DIAG) { out.finYaw = 0; out.finRoll = 0; out.finSide = 0; out.finQs = 0; out.finDmin = Infinity; }
  const _fcg = [0, 0, 0];
  // SWIRL-NEW (c) THE MOMENTUM BOUND (WS-899 -3, A0 30 Dec: "the fin cannot take more of the wake's spin than the air it
  // turns carries"). A lifting surface of span b turns the air of a stream tube of diameter b (lifting-line's capture
  // tube, pi b^2 / 4); a fin's tube sits about its span's middle, and only its overlap with the wake carries spin. In a
  // solid-body wake the spin flux of an area goes as r^2 dA, so the overlap carries capFrac of the shaft's Qs. A fin (a
  // chain of trussed fin strips, root to tip) has the swirl's own increment of its strips' forces (the force less the same
  // strip's force with no swirl, rudder and wash kept) scaled by one factor K so that the roll it takes back about the
  // disc's axis stays within that share - the force is applied as it was in the loop, and the scale lands after it, on the
  // same nodes: no lag. Only the swirl's part moves (the push); the wash's, the rudder's and the free stream's stay.
  // Off: PAR.propFx.finCap 0 (-1's reading). Named cuts: a fin without fin end nodes is not capped; the tube is the fin's
  // whole span as drawn (a fin leaning in the wake projects shorter - not taken).
  const CAP_ON = SWIRL_NEW && PFX.finCap !== 0;
  const FG_OF = CAP_ON ? new Int16Array(def.strips.length).fill(-1) : null;
  const FIN_G = [];
  if (CAP_ON) {
    const S = def.strips, fins = [];
    S.forEach((st, i) => { if (st.kind === 'fin' && st.fIn != null && st.wash > 0) fins.push(i); });
    const nextOf = i => fins.find(j => S[j].fIn === S[i].fOut && S[j].rIn === S[i].rOut);
    for (const i of fins) {
      if (fins.some(j => S[j].fOut === S[i].fIn && S[j].rOut === S[i].rIn)) continue;   // (not a chain's root)
      const g = { strips: [], disc: 0 };
      for (let c = i, guard = 0; c != null && guard < 64; c = nextOf(c), guard++) { if (FG_OF[c] >= 0) break; FG_OF[c] = FIN_G.length; g.strips.push(c); }
      FIN_G.push(g);
    }
  }
  const CAP_R = new Float64Array(FIN_G.length), CAP_B = new Float64Array(FIN_G.length);
  const CAP_D = new Float64Array(Math.max(1, def.strips.length) * 6);   // each capped strip's applied swirl increment and its point
  const CAP_L = [];                                                      // the strips recorded this pass
  if (CAP_ON) { out.finCapK = 1; out.finCapB = 0; out.finCapTake = 0; out.finCapPhi = 0; }
  // the share of a solid-body wake's spin (radius R) inside a circle of radius a whose centre is c off the axis:
  // int r^2 dA over the overlap / (pi R^4 / 2), the overlap's angle at each radius by the cosine rule (48 rings)
  function capFrac(c, a, R) {
    if (!(R > 0) || !(a > 0)) return 0;
    const N = 48, h = R / N; let s = 0;
    for (let i = 1; i <= N; i++) {
      const r = i * h; let th;
      if (r + c <= a) th = 2 * Math.PI;
      else if (r <= c - a || r >= c + a) th = 0;
      else th = 2 * Math.acos(Math.max(-1, Math.min(1, (r * r + c * c - a * a) / (2 * r * c))));
      s += (i === N ? 0.5 : 1) * r * r * r * th;
    }
    return Math.min(1, s * h / (0.5 * Math.PI * R * R * R * R));
  }
  // ENGINE-CONFIGS-2 (G3490): A LAYOUT'S STRIPS NAME THEIR DISC (62_gen_aero genStripsLayout, `washE`: an engine, -2
  // the push-pull's centreline in series, -1 none). Their wash is that disc's own (its own thrust through momentum
  // theory, the mean disc's law), so a dead engine takes the wake off what flies behind IT; the swirl at a tail strip
  // sums every running disc's (the push-pull's counter-rotating pair: the rear prop takes back the front one's). Every
  // other def has no `washE`: WE is null and the pass is the one it was, to the bit.
  const WE = def.strips.some(st => st.washE != null) ? Int8Array.from(def.strips, st => st.washE == null ? -1 : st.washE) : null;
  const WASH_E = WE ? new Float64Array(SENSE.length + 1) : null;   // per engine, then [SENSE.length] the series
  const WE_C = WE ? Uint8Array.from(SENSE, (_, k) => (ENG_DEF[k] && ENG_DEF[k].side) ? 0 : 1) : null;   // on the centreline (side 0)
  if (WE) out.washE = WASH_E;   // (published for a layout only: GATE ENGCONFIG reads each disc's wake)
  // the published moments, body components [along xAft, along yUp, along zRt] per engine (+yUp = nose LEFT,
  // +xAft = left wing down, +zRt = nose up): `out.propFx`
  const PFO = { Q: new Float64Array(SENSE.length), rpm: new Float64Array(SENSE.length), H: new Float64Array(SENSE.length),
                tq: new Float64Array(SENSE.length * 3), gyro: new Float64Array(SENSE.length * 3), pf: new Float64Array(SENSE.length * 3),
                swirl: SW_W, wakeR: SW_R, rate: [0, 0, 0], netF: 0, mErr: 0 };
  out.propFx = PFO;
  const _cm = [0, 0, 0], _wb = [0, 0, 0];
  // the airframe's angular velocity off the axes' own reference nodes: w = x . xdot + (ydot . (x X y)) x
  function bodyRate(o) {
    if (ATT) return bodyRateAtt(o);
    const ax = def.refs.noseFrame, bx = def.refs.tailMid, ay = def.refs.upLo, by = def.refs.upHi;
    let lx = 0, ly = 0, lz = 0, dx = 0, dy = 0, dz = 0;
    for (const i of bx) { lx += p[i*3] / bx.length; ly += p[i*3+1] / bx.length; lz += p[i*3+2] / bx.length; dx += v[i*3] / bx.length; dy += v[i*3+1] / bx.length; dz += v[i*3+2] / bx.length; }
    for (const i of ax) { lx -= p[i*3] / ax.length; ly -= p[i*3+1] / ax.length; lz -= p[i*3+2] / ax.length; dx -= v[i*3] / ax.length; dy -= v[i*3+1] / ax.length; dz -= v[i*3+2] / ax.length; }
    let L = hyp3(lx, ly, lz) || 1, xd = dx*xAft[0]+dy*xAft[1]+dz*xAft[2];
    const xdx = (dx - xd*xAft[0]) / L, xdy = (dy - xd*xAft[1]) / L, xdz = (dz - xd*xAft[2]) / L;
    lx = ly = lz = dx = dy = dz = 0;
    for (const i of by) { lx += p[i*3] / by.length; ly += p[i*3+1] / by.length; lz += p[i*3+2] / by.length; dx += v[i*3] / by.length; dy += v[i*3+1] / by.length; dz += v[i*3+2] / by.length; }
    for (const i of ay) { lx -= p[i*3] / ay.length; ly -= p[i*3+1] / ay.length; lz -= p[i*3+2] / ay.length; dx -= v[i*3] / ay.length; dy -= v[i*3+1] / ay.length; dz -= v[i*3+2] / ay.length; }
    L = hyp3(lx, ly, lz) || 1;
    // x X y = -zRt (zRt = up x aft)
    const wx = -(dx*zRt[0] + dy*zRt[1] + dz*zRt[2]) / L;
    o[0] = xAft[1]*xdz - xAft[2]*xdy + wx * xAft[0];
    o[1] = xAft[2]*xdx - xAft[0]*xdz + wx * xAft[1];
    o[2] = xAft[0]*xdy - xAft[1]*xdx + wx * xAft[2];
    return o;
  }
  // WS-068: the rate off the box (ATT): the turn of noseFrame -> attAft gives w across it; w along it from the up pair's
  // turn as bodyRate reads it (-(ydot . zRt) / |y| = w . x', x' the aft axis made square to yUp), solved exactly for
  // the component along the box line (xc . x' is ~0.99, not 1: the box line is not the tail line)
  function bodyRateAtt(o) {
    const ax = ATT.nose, bx = ATT.aft, ay = def.refs.upLo, by = def.refs.upHi;
    let lx = 0, ly = 0, lz = 0, dx = 0, dy = 0, dz = 0;
    for (const i of bx) { lx += p[i*3] / bx.length; ly += p[i*3+1] / bx.length; lz += p[i*3+2] / bx.length; dx += v[i*3] / bx.length; dy += v[i*3+1] / bx.length; dz += v[i*3+2] / bx.length; }
    for (const i of ax) { lx -= p[i*3] / ax.length; ly -= p[i*3+1] / ax.length; lz -= p[i*3+2] / ax.length; dx -= v[i*3] / ax.length; dy -= v[i*3+1] / ax.length; dz -= v[i*3+2] / ax.length; }
    let L = hyp3(lx, ly, lz) || 1;
    const cx = lx / L, cy = ly / L, cz = lz / L, cd = dx*cx + dy*cy + dz*cz;
    const xdx = (dx - cd*cx) / L, xdy = (dy - cd*cy) / L, xdz = (dz - cd*cz) / L;
    // w across the box line
    const px = cy*xdz - cz*xdy, py = cz*xdx - cx*xdz, pz = cx*xdy - cy*xdx;
    lx = ly = lz = dx = dy = dz = 0;
    for (const i of by) { lx += p[i*3] / by.length; ly += p[i*3+1] / by.length; lz += p[i*3+2] / by.length; dx += v[i*3] / by.length; dy += v[i*3+1] / by.length; dz += v[i*3+2] / by.length; }
    for (const i of ay) { lx -= p[i*3] / ay.length; ly -= p[i*3+1] / ay.length; lz -= p[i*3+2] / ay.length; dx -= v[i*3] / ay.length; dy -= v[i*3+1] / ay.length; dz -= v[i*3+2] / ay.length; }
    L = hyp3(lx, ly, lz) || 1;
    const wq = -(dx*zRt[0] + dy*zRt[1] + dz*zRt[2]) / L;          // w . x'
    // x' = xAft square to yUp, unit
    const yd = xAft[0]*yUp[0] + xAft[1]*yUp[1] + xAft[2]*yUp[2];
    let qx = xAft[0] - yd*yUp[0], qy = xAft[1] - yd*yUp[1], qz = xAft[2] - yd*yUp[2]; const Lq = hyp3(qx, qy, qz) || 1; qx /= Lq; qy /= Lq; qz /= Lq;
    const cq = cx*qx + cy*qy + cz*qz, s = Math.abs(cq) > 0.2 ? (wq - (px*qx + py*qy + pz*qz)) / cq : wq;
    o[0] = px + s * cx; o[1] = py + s * cy; o[2] = pz + s * cz;
    return o;
  }
  // a pure couple M over the node set S: f_i = (J^-1 M) x r_i about the set's centroid
  function applyCouple(S, Mx, My, Mz) {
    const ns = S.length; if (ns < 3) return;
    let cx = 0, cy = 0, cz = 0;
    for (let j = 0; j < ns; j++) { const e = S[j] * 3; cx += p[e]; cy += p[e+1]; cz += p[e+2]; }
    cx /= ns; cy /= ns; cz /= ns;
    let a = 0, b = 0, c = 0, d = 0, e_ = 0, g = 0;   // J = [[a d e],[d b g],[e g c]]
    for (let j = 0; j < ns; j++) {
      const q = S[j] * 3, rx = p[q] - cx, ry = p[q+1] - cy, rz = p[q+2] - cz;
      a += ry*ry + rz*rz; b += rx*rx + rz*rz; c += rx*rx + ry*ry; d -= rx*ry; e_ -= rx*rz; g -= ry*rz;
    }
    const A = b*c - g*g, B = e_*g - d*c, Cc = d*g - b*e_, det = a*A + d*B + e_*Cc;
    if (!(Math.abs(det) > 1e-12)) return;
    const D2 = a*c - e_*e_, E2 = d*e_ - a*g, F2 = a*b - d*d;
    const wx = (A*Mx + B*My + Cc*Mz) / det, wy = (B*Mx + D2*My + E2*Mz) / det, wz = (Cc*Mx + E2*My + F2*Mz) / det;
    let Fx = 0, Fy = 0, Fz = 0, mx = 0, my = 0, mz = 0;
    for (let j = 0; j < ns; j++) {
      const q = S[j] * 3, rx = p[q] - cx, ry = p[q+1] - cy, rz = p[q+2] - cz;
      const fx = wy*rz - wz*ry, fy = wz*rx - wx*rz, fz = wx*ry - wy*rx;
      f[q] += fx; f[q+1] += fy; f[q+2] += fz;
      Fx += fx; Fy += fy; Fz += fz; mx += ry*fz - rz*fy; my += rz*fx - rx*fz; mz += rx*fy - ry*fx;
    }
    // what the set really received (GATE ENGTORQUE's COUPLES): its net force and its moment's miss, worst since reset
    const Mm = hyp3(Mx, My, Mz) || 1;
    PFO.netF = Math.max(PFO.netF, hyp3(Fx, Fy, Fz) / Mm); PFO.mErr = Math.max(PFO.mErr, hyp3(mx - Mx, my - My, mz - Mz) / Mm);
  }
  // the four effects, once per pass after the thrust: the couples onto each engine's nodes, the swirl's state for the
  // strip loop below. Ti = each engine's thrust (N), Vf the axial airspeed, (wx,wy,wz) the air at the CG.
  function propMoments(nE, Ti, Vf, rho, sig, wx, wy, wz, powerK) {
    const nk = Math.min(nE, SENSE.length);
    let wb = null;
    if (FX_GY && (I_PK ? I_PK.some(q => q > 0) : I_PROP > 0)) { wb = bodyRate(_wb); PFO.rate[0] = wb[0]; PFO.rate[1] = wb[1]; PFO.rate[2] = wb[2]; }
    swirlOn = false;
    for (let k = 0; k < nk; k++) {
      const sn = SENSE[k], rp = PFO.rpm[k], Om = 2 * Math.PI * rp / 60, Q = PFO.Q[k], T = Ti[k];
      const S = ENG_SET[k];
      let Mx = 0, My = 0, Mz = 0;
      // the hub and the disc's own velocity (the mount nodes of engine k)
      let hx = 0, hy = 0, hz = 0, vx = 0, vy = 0, vz = 0, c = 0;
      for (let j = 0; j < ENG_N.length; j++) if (((ENG_OF[j] | 0) < SENSE.length ? ENG_OF[j] | 0 : 0) === k) {
        const e = ENG_N[j] * 3; hx += p[e]; hy += p[e+1]; hz += p[e+2]; vx += v[e]; vy += v[e+1]; vz += v[e+2]; c++;
      }
      if (c) { hx /= c; hy /= c; hz /= c; vx /= c; vy /= c; vz /= c; }
      SW_HUB[k*3] = hx; SW_HUB[k*3+1] = hy; SW_HUB[k*3+2] = hz;
      // REACTION TORQUE: sense . Q about +xAft
      if (FX_TQ && Q) { Mx += sn * Q * xAft[0]; My += sn * Q * xAft[1]; Mz += sn * Q * xAft[2]; }
      PFO.tq[k*3] = FX_TQ ? sn * Q : 0; PFO.tq[k*3+1] = 0; PFO.tq[k*3+2] = 0;
      // GYROSCOPIC: H = I Om sense (-xAft); M = H x w
      const H = (I_PK ? I_PK[k] || 0 : I_PROP) * Om; PFO.H[k] = H;
      if (wb && H) {
        const hX = -sn * H * xAft[0], hY = -sn * H * xAft[1], hZ = -sn * H * xAft[2];
        const gx = hY * wb[2] - hZ * wb[1], gy = hZ * wb[0] - hX * wb[2], gz = hX * wb[1] - hY * wb[0];
        Mx += gx; My += gy; Mz += gz;
        PFO.gyro[k*3] = gx*xAft[0]+gy*xAft[1]+gz*xAft[2]; PFO.gyro[k*3+1] = gx*yUp[0]+gy*yUp[1]+gz*yUp[2]; PFO.gyro[k*3+2] = gx*zRt[0]+gy*zRt[1]+gz*zRt[2];
      } else { PFO.gyro[k*3] = PFO.gyro[k*3+1] = PFO.gyro[k*3+2] = 0; }
      // P-FACTOR: the in-plane air at the disc, M = sense (K p n / 2 + T / (2 Om)) u_p - a running engine only
      if (FX_PF && Q > 0 && Om > 1) {
        let ux = wx - vx, uy = wy - vy, uz = wz - vz;
        const ua = ux*xAft[0] + uy*xAft[1] + uz*xAft[2];
        ux -= ua * xAft[0]; uy -= ua * xAft[1]; uz -= ua * xAft[2];
        const kf = sn * ((PF_K ? PF_K[k] || 0 : PF_KP) * sig * (rp / 60) * 0.5 + T / (2 * Om));
        Mx += kf * ux; My += kf * uy; Mz += kf * uz;
        PFO.pf[k*3] = kf*(ux*xAft[0]+uy*xAft[1]+uz*xAft[2]); PFO.pf[k*3+1] = kf*(ux*yUp[0]+uy*yUp[1]+uz*yUp[2]); PFO.pf[k*3+2] = kf*(ux*zRt[0]+uy*zRt[1]+uz*zRt[2]);
      } else { PFO.pf[k*3] = PFO.pf[k*3+1] = PFO.pf[k*3+2] = 0; }
      if (Mx || My || Mz) applyCouple(S, Mx, My, Mz);
      // SWIRL: the torque that goes with the model's thrust (thrust is linear in the lever, the idle's torque makes
      // none), its angular momentum carried by the contracted wake as a solid-body rotation
      SW_W[k] = 0; SW_R[k] = 0;
      if (SW_QS) SW_QS[k] = 0;
      if (SW_RW) {   // SWIRL-NEW: the wake's radius (the line below's law), whether or not it swirls
        SW_RW[k] = 0;
        if (SW_DR) SW_DR[k*3] = SW_DR[k*3+1] = SW_DR[k*3+2] = 0;
        if (T > 0) { const Ak = PRX && PRX[k] ? PRX[k].A : PROPA, wsh = Math.sqrt(Vf * Vf + 2 * T / (rho * Ak)) - Vf;
          SW_RW[k] = propRK(k) * Math.sqrt((Vf + 0.5 * wsh) / Math.max(1e-6, Vf + wsh));
          if (SW_DR) {   // (-9: the air across the disc over the wake's mean speed)
            let ux = wx - vx, uy = wy - vy, uz = wz - vz;
            const ua = ux*xAft[0] + uy*xAft[1] + uz*xAft[2], im = 1 / Math.max(1, Vf + 0.5 * wsh);
            ux -= ua * xAft[0]; uy -= ua * xAft[1]; uz -= ua * xAft[2];
            SW_DR[k*3] = ux * im; SW_DR[k*3+1] = uy * im; SW_DR[k*3+2] = uz * im;
            if (k === 0) { out.swDr = out.swDr || [0, 0, 0]; out.swDr[0] = SW_DR[0]; out.swDr[1] = SW_DR[1]; out.swDr[2] = SW_DR[2]; }
          } }
      }
      if (FX_SW && T > 0 && Q_R > 0) {
        const lev = Math.max(0, Math.min(1, ctl.thr * LEV(k)));
        const Qs = lev * powerK * Q_R;
        const Ak = PRX && PRX[k] ? PRX[k].A : PROPA;
        const wsh = Math.sqrt(Vf * Vf + 2 * T / (rho * Ak)) - Vf;
        const Vw = Math.max(1, Vf + wsh), Rw = propRK(k) * Math.sqrt((Vf + 0.5 * wsh) / Math.max(1e-6, Vf + wsh));
        if (Qs > 0 && Rw > 0.05) {
          SW_W[k] = sn * 2 * Qs / (rho * Vw * Math.PI * Rw * Rw * Rw * Rw); SW_R[k] = Rw; swirlOn = true;
          if (SW_QS) SW_QS[k] = sn * Qs;
        }
      }
    }
  }
  // the swirl's air at a strip in the wash (sx,sy,sz), into o: about the nearest engine's axis, solid-body inside the
  // wake radius, faded to nothing over its last quarter beyond it
  function swirlAt(sx, sy, sz, o) {
    o[0] = o[1] = o[2] = 0;
    if (WE) {   // ENGINE-CONFIGS-2: a layout sums every running disc's, each faded by its own wake radius
      for (let k = 0; k < SW_W.length; k++) {
        if (!SW_W[k]) continue;
        let dx = sx - SW_HUB[k*3], dy = sy - SW_HUB[k*3+1], dz = sz - SW_HUB[k*3+2];
        const a = dx*xAft[0] + dy*xAft[1] + dz*xAft[2];
        dx -= a * xAft[0]; dy -= a * xAft[1]; dz -= a * xAft[2];
        if (SW_DR && a > 0) { dx -= a * SW_DR[k*3]; dy -= a * SW_DR[k*3+1]; dz -= a * SW_DR[k*3+2]; }   // (-9: the drifted axis)
        const d = hyp3(dx, dy, dz), Rw = SW_R[k], g = d <= Rw ? 1 : SWIRL_NEW ? 0 : Math.max(0, 1 - (d - Rw) / (0.25 * Rw));
        if (!g) continue;
        const w = SW_W[k] * g;
        o[0] += w * (dy*xAft[2] - dz*xAft[1]); o[1] += w * (dz*xAft[0] - dx*xAft[2]); o[2] += w * (dx*xAft[1] - dy*xAft[0]);
      }
      return o;
    }
    let best = -1, bd = Infinity, bdx = 0, bdy = 0, bdz = 0;
    for (let k = 0; k < SW_W.length; k++) {
      if (!SW_W[k]) continue;
      let dx = sx - SW_HUB[k*3], dy = sy - SW_HUB[k*3+1], dz = sz - SW_HUB[k*3+2];
      const a = dx*xAft[0] + dy*xAft[1] + dz*xAft[2];
      dx -= a * xAft[0]; dy -= a * xAft[1]; dz -= a * xAft[2];
      if (SW_DR && a > 0) { dx -= a * SW_DR[k*3]; dy -= a * SW_DR[k*3+1]; dz -= a * SW_DR[k*3+2]; }   // (-9: the drifted axis)
      const d = hyp3(dx, dy, dz);
      if (d < bd) { bd = d; best = k; bdx = dx; bdy = dy; bdz = dz; }
    }
    if (best < 0) return o;
    const Rw = SW_R[best], g = bd <= Rw ? 1 : SWIRL_NEW ? 0 : Math.max(0, 1 - (bd - Rw) / (0.25 * Rw));
    if (!g) return o;
    // v = sense . w_s . (forward x d) = w_s . (d x xAft) (the sense is in SW_W)
    const w = SW_W[best] * g;
    o[0] = w * (bdy*xAft[2] - bdz*xAft[1]); o[1] = w * (bdz*xAft[0] - bdx*xAft[2]); o[2] = w * (bdx*xAft[1] - bdy*xAft[0]);
    return o;
  }
  // WS-899 SWIRL-NEW: A FIN STRIP'S SHARE INSIDE ITS WAKE. The strip's span line runs from its root's chord middle (fIn, rIn)
  // to its tip's (fOut, rOut); its offset off the disc's axis is linear along it, so the part inside the wake radius is one
  // interval of the quadratic |d(s)| <= Rw, s in [0, 1]. Returns that length share f and leaves the interval's middle in
  // _shP: the swirl there is the mean over the part inside (solid-body: linear in the offset). The disc is the strip's own
  // (a layout's washE), else the running disc nearest its middle; no wake radius known: 1, the strip as it flew before.
  // (The share is of the span, not the area: a fin's taper over one strip is small - the honest cut.)
  function finShare(st, si) {
    const fi = st.fIn * 3, fo = st.fOut * 3, ri = st.rIn * 3, ro = st.rOut * 3;
    const bx = 0.5 * (p[fi] + p[ri]), by = 0.5 * (p[fi+1] + p[ri+1]), bz = 0.5 * (p[fi+2] + p[ri+2]);
    const tx = 0.5 * (p[fo] + p[ro]), ty = 0.5 * (p[fo+1] + p[ro+1]), tz = 0.5 * (p[fo+2] + p[ro+2]);
    let k = WE && WE[si] >= 0 ? WE[si] : -1;
    if (k < 0) {
      let bd = Infinity; const mx = 0.5 * (bx + tx), my = 0.5 * (by + ty), mz = 0.5 * (bz + tz);
      for (let j = 0; j < SW_RW.length; j++) {
        if (!(SW_RW[j] > 0)) continue;
        let dx = mx - SW_HUB[j*3], dy = my - SW_HUB[j*3+1], dz = mz - SW_HUB[j*3+2];
        const a = dx*xAft[0] + dy*xAft[1] + dz*xAft[2];
        dx -= a * xAft[0]; dy -= a * xAft[1]; dz -= a * xAft[2];
        if (SW_DR && a > 0) { dx -= a * SW_DR[j*3]; dy -= a * SW_DR[j*3+1]; dz -= a * SW_DR[j*3+2]; }   // (-9: the drifted axis)
        const d = hyp3(dx, dy, dz);
        if (d < bd) { bd = d; k = j; }
      }
    }
    _shP[0] = 0.5 * (bx + tx); _shP[1] = 0.5 * (by + ty); _shP[2] = 0.5 * (bz + tz);
    const Rw = k >= 0 ? SW_RW[k] : 0;
    if (!(Rw > 0)) return 1;
    // the root's and the tip's offsets off disc k's axis, and the span line between them
    let dx = bx - SW_HUB[k*3], dy = by - SW_HUB[k*3+1], dz = bz - SW_HUB[k*3+2];
    let a = dx*xAft[0] + dy*xAft[1] + dz*xAft[2];
    dx -= a * xAft[0]; dy -= a * xAft[1]; dz -= a * xAft[2];
    if (SW_DR && a > 0) { dx -= a * SW_DR[k*3]; dy -= a * SW_DR[k*3+1]; dz -= a * SW_DR[k*3+2]; }   // (-9: the root off the drifted axis)
    let ex = tx - SW_HUB[k*3], ey = ty - SW_HUB[k*3+1], ez = tz - SW_HUB[k*3+2];
    a = ex*xAft[0] + ey*xAft[1] + ez*xAft[2];
    if (SW_DR && a > 0) { ex -= a * SW_DR[k*3]; ey -= a * SW_DR[k*3+1]; ez -= a * SW_DR[k*3+2]; }   // (-9: the tip off the drifted axis)
    ex -= a * xAft[0] + dx; ey -= a * xAft[1] + dy; ez -= a * xAft[2] + dz;
    const A = ex*ex + ey*ey + ez*ez, B = 2 * (dx*ex + dy*ey + dz*ez), C = dx*dx + dy*dy + dz*dz - Rw * Rw;
    let lo = 0, hi = 1;
    if (A < 1e-12) { if (C > 0) return 0; }
    else {
      const D = B * B - 4 * A * C;
      if (D <= 0) return 0;
      const q = Math.sqrt(D);
      lo = Math.max(0, (-B - q) / (2 * A)); hi = Math.min(1, (-B + q) / (2 * A));
      if (hi <= lo) return 0;
    }
    const sm = 0.5 * (lo + hi);
    _shP[0] = bx + (tx - bx) * sm; _shP[1] = by + (ty - by) * sm; _shP[2] = bz + (tz - bz) * sm;
    // (the referee's: the inside part's smallest offset off the axis - the line's closest point, kept within the part)
    const s0 = A < 1e-12 ? lo : Math.min(hi, Math.max(lo, -B / (2 * A))), dm = Math.sqrt(Math.max(0, A * s0 * s0 + B * s0 + C + Rw * Rw));
    if (dm < out.finDmin) out.finDmin = dm;
    return hi - lo;
  }
  // the free stream's part of a fin strip (SWIRL-NEW): its air with no wash and no swirl, its own angle and q; its force
  // into _fs (the rudder's deflection as the fin's own, the fin's polar)
  const _fs = [0, 0, 0];
  function finFree(rx, ry, rz, area, P, rho) {
    _fs[0] = _fs[1] = _fs[2] = 0;
    const u = rx*sc[0]+ry*sc[1]+rz*sc[2], w_ = rx*sn[0]+ry*sn[1]+rz*sn[2], V2 = u*u + w_*w_;
    if (V2 < 0.01 || !(area > 0)) return _fs;
    const al = Math.atan2(w_, u) + P_.rudTau * ctl.dr * PAR.rudderSign;
    const PO = polar(al, P, 1), Cl = PO[0], Cd = PO[1];
    const q = 0.5 * rho * V2 * area, iv = 1 / Math.sqrt(V2);
    const dx=(u*sc[0]+w_*sn[0])*iv, dy=(u*sc[1]+w_*sn[1])*iv, dz=(u*sc[2]+w_*sn[2])*iv;
    const lx=(u*sn[0]-w_*sc[0])*iv, ly=(u*sn[1]-w_*sc[1])*iv, lz=(u*sn[2]-w_*sc[2])*iv;
    _fs[0] = q*(Cl*lx + Cd*dx); _fs[1] = q*(Cl*ly + Cd*dy); _fs[2] = q*(Cl*lz + Cd*dz);
    return _fs;
  }
  const _sw = [0, 0, 0];
  function aeroPass(probe) {
    bodyAxes();
    // mean velocity (mass-weighted), and the mean altitude in the same sweep
    let vmx=0, vmy=0, vmz=0, pmy=0;
    for (let i = 0; i < n; i++) { vmx+=v[i*3]*m[i]; vmy+=v[i*3+1]*m[i]; vmz+=v[i*3+2]*m[i];
                                 pmy+=p[i*3+1]*m[i]; }
    vmx/=totalM; vmy/=totalM; vmz/=totalM; pmy/=totalM;

    // THE AIR, SAMPLED ONCE FOR THE WHOLE PASS at the aeroplane's own altitude.
    // Node y is metres above MEAN SEA LEVEL already (placeAtAerodrome offsets
    // every node by the strip's own elev), so there is no new datum here.
    // Once, not per strip, and that is a declared cut rather than laziness: the
    // density gradient across a 13 m span is 1e-4 of the density, and this pass
    // runs up to 200 times a frame.
    const AIR = airOf();
    // A TUNNEL PROBE reads the DECLARED air (hProbe, ISA sea level unless the
    // bench says otherwise); a FLYING aeroplane reads the air at its own mean
    // altitude. The two must not be the same line: if a probe read the model's
    // own ride height, a taller undercarriage would change the stall speed on
    // the sheet, and the sheet is what two builds are compared by.
    //
    // AND A SIM WITH NO WORLD HAS NO PLACE, so it has no altitude either — it
    // flies in the declared air too. That is genShakedown's own existing ruling
    // about the ground ("settled on a flat plane, so the answer does not depend
    // on which patch of grass it is parked on") extended to the air, and it is
    // needed for the same reason: the STANCE is measured by settling rather
    // than probing, so without this clause a 1.2e-4 density difference from the
    // aeroplane's own ride height reached the design sheet — enough to flip
    // which main wheel a deliberately-broken variant came to rest on.
    // genDensityAlt is unaffected by construction: it sets its height itself.
    const hAir = (probe || !world) ? hProbe : pmy;
    const rho = AIR.rho(hAir), sig = AIR.sigma(hAir);
    // EQUIVALENT AIRSPEED is the speed this aeroplane's WING thinks it is
    // doing: the speed at sea level that would make the same dynamic pressure.
    // Every V-number in this project (Vs, VCruise, VAppr, the plant gains) was
    // derived at rho0 and is therefore already an EAS, so this factor is what
    // lets the autopilot keep flying the numbers it was tuned with when the air
    // thins. At sea level it is EXACTLY 1 and nothing moves.
    const easK = Math.sqrt(sig);
    // and what the powerplant makes of it — see 05_atmos.js, where both
    // scalings are re-derived from 60_gen_spec's own prop synthesis rather than
    // asserted.
    const PS = atmosPropScale(sig, ASP, FLAT, CRIT);
    out.rho = rho; out.sigma = sig; out.easK = easK;
    if (subOut || roPass) { out.densityAlt = AIR.densityAlt(hAir); out.oatC = AIR.T(hAir) - 273.15; }   // (subOut: readouts, the last substep's; roPass: the frame's last pass, AEROSTEP)
    out.powerK = PS.power; out.thrustK = PS.kT;

    // world samples: ONE terrain height (ground effect) and ONE wind vector
    // under the wing per pass; strips re-sample wind at their own position
    // so spatial gust structure produces roll/twist forcing. All wind terms
    // are exact zeros when no wind is set — the zero-wind battery is
    // byte-identical to the pre-wind one.
    let gH = gRef, wcx = 0, wcy = 0, wcz = 0;
    if (world) {
      let sx = 0, sy = 0, sz = 0, sN = 0;
      for (const st of def.strips) if (st.kind === 'wing') {
        sx += p[st.fIn*3] + p[st.fOut*3];
        sy += p[st.fIn*3+1] + p[st.fOut*3+1];
        sz += p[st.fIn*3+2] + p[st.fOut*3+2];
        sN += 2;
      }
      const mx = sx / sN, my = sy / sN, mz = sz / sN;
      gH = world.terrainH(mx, mz);
      // the CG sample used to pass a literal 0 for y. It was silent while the
      // wind field ignored y and wrong the moment it stopped (G72): the wing
      // would have been told the wind at sea level while its own strips, which
      // sample at their real positions two lines down, felt the wind at
      // altitude — the two disagreeing about the same air.
      if (world.wind) { const wv = world.wind(mx, my, mz, simT); wcx = wv[0]; wcy = wv[1]; wcz = wv[2]; }
    }
    // prop advance ratio uses AIRSPEED (thrust decays with air, not ground)
    const Vfwd = Math.max(0, -((vmx-wcx)*xAft[0]+(vmy-wcy)*xAft[1]+(vmz-wcz)*xAft[2]));

    // prop thrust + far-wake propwash
    let T = 0, wash = 0;
    if (!probe) {
      // TWO DIFFERENT COUNTS, and conflating them was a real defect (fixed
      // 2026-08-11). `refs.engine` is the list of NODES the thrust is applied
      // AT — the two mount points of ONE engine on the Cub, one node per
      // nacelle on the DC-3 — so it can say where the force goes but not how
      // many engines make it. `params.nEngines` says that, and every def
      // states it. The registry's Tstatic/kV2 are PER PROPELLER.
      const nE = def.params.nEngines || 1;
      const Tcap = PR_CS !== null ? csThrust(Vfwd, rho, PS.kT, PS.power) : Math.max(0, PR.Tstatic * PS.kT - PR.kV2 * PS.kV * Vfwd * Vfwd);
      const TLIM = THR_LIM = PR_V1 > 0 ? thrLimit(Vfwd, sig, PS.power, 1) : 1;   // (PHYSICS-AUDIT step 3: the redline)
      // G194: PER ENGINE. Each engine's thrust is the pilot's throttle times
      // its own lever (ctl.eng, null = every lever full and on), and each
      // mount node takes its OWN engine's share (refs.engineOf) — so a cut
      // or trimmed engine on a wing pair is a real yaw couple through the two
      // nodes at +-z, with no new physics. With ctl.eng null this is
      // Tper * nE spread evenly, to the bit.
      const lev = LEV;
      const EO = ENG_OF, cnt = ENG_CNT;   // (constant per def: hoisted, PHYSICS PERF 2026-09-24)
      const Ti = out.thrustPer; if (Ti.length !== nE) Ti.length = nE;   // (PHYS-FAST: a length write every substep is not free)
      T = 0;
      for (let i = 0; i < nE; i++) {
        // the panel arc: a stopped engine pulls nothing (every engine runs
        // unless the key or the tanks say otherwise — bit-identical before)
        const run = !eng[i] || eng[i].running;
        const C_ = PRX ? PRX[i] || PRX[0] : null;
        const TLi = C_ ? tlimK(C_, Vfwd, sig, PS.power, 1) : TLIM, Tci = C_ ? tcapK(C_, Vfwd, rho, PS.kT, PS.kV, PS.power) : Tcap;
        Ti[i] = run ? (TLi < 1 ? Math.min(TLi, ctl.thr * lev(i)) : ctl.thr * lev(i)) * Tci * DK[i] : 0;
        if (C_ ? (C_.kr > 0 || C_.kd > 0) : KW_ON) {    // (PHYSICS-AUDIT step 4: the propeller that is not driven is a brake)
          const kw = run ? (C_ ? C_.kr : KW_RUN) * (1 - Math.max(0, Math.min(TLi, ctl.thr * lev(i))))
                         : (eng[i] && eng[i].seized ? (C_ ? C_.ks : KW_STOP) : (C_ ? C_.kd : KW_DEAD));
          if (kw > 0) Ti[i] -= kw * 0.5 * rho * Vfwd * Vfwd * (C_ ? C_.A : PROPA);
        }
        T += Ti[i];   // (DK: G1826's factor, 1 unless the drive is hurt)
        // and the shaft speed the tacho reads: prop rpm, then through the
        // reduction unit (00_registry.js genShaftRpm, the one law)
        if (typeof genShaftRpm === 'function') {
          const thrE = run ? Math.max(0, Math.min(TLi, ctl.thr * lev(i))) : 0;
          const rp = genShaftRpm(EN, C_ ? C_.PR : PR, thrE, Vfwd, sig, PS.power, run);
          out.rpm[i] = rp; out.rpmEng[i] = genEngineRpm(EN, rp);
          // G2080: the shaft's torque (the law's own Qe) and speed, per engine
          if (i < PFO.Q.length) { PFO.rpm[i] = rp; PFO.Q[i] = run ? (IDLE_T + (1 - IDLE_T) * thrE) * PS.power * Q_R : 0; }
          if (DRV) driveRpm(i, Vfwd, sig, PS.power);   // G1826: a seized engine, a sheared drive
        }
      }
      // propwash is ONE disc's — the tail flies in the wake of the prop ahead
      // of it, not in the sum of the aeroplane's engines (the mean disc now)
      wash = Math.sqrt(Vfwd * Vfwd + 2 * (T / nE) / (rho * PROPA)) - Vfwd;
      if (WE) {   // ENGINE-CONFIGS-2: each disc's own wash, and the centreline's in series (nose + pusher)
        let Tc = 0;
        for (let k = 0; k < WASH_E.length - 1; k++) {
          const Tk = k < nE ? Ti[k] : 0;
          WASH_E[k] = Math.sqrt(Vfwd * Vfwd + 2 * Tk / (rho * (PRX && PRX[k] ? PRX[k].A : PROPA))) - Vfwd;
          if (WE_C[k]) Tc += Tk;
        }
        WASH_E[WASH_E.length - 1] = Math.sqrt(Vfwd * Vfwd + 2 * Tc / (rho * PROPA)) - Vfwd;
      }
      // G477: THE THRUST LINE'S TILT (engTilt, downthrust positive): the
      // force is turned about the lateral axis, forward-and-down at the
      // front of the engine, so a high pusher's line of action passes
      // nearer the CG. Zero on every def that says nothing — to the bit.
      const TL = P_.engTilt, TAX = P_.thrAxis;   // (WS-027: thrAxis, a rod's shaft on the body axes - absent: the lines below)
      for (let j = 0; j < def.refs.engine.length; j++) {
        const e = def.refs.engine[j], k = EO[j] < nE ? EO[j] : 0;
        const per = Ti[k] / Math.max(1, cnt[k]);
        const tl = TL ? (TL[k] || 0) : 0;
        if (TAX && TAX[k]) {
          const A = TAX[k][0], B = TAX[k][1];
          f[e*3]   -= per * (A * xAft[0] + B * yUp[0]);
          f[e*3+1] -= per * (A * xAft[1] + B * yUp[1]);
          f[e*3+2] -= per * (A * xAft[2] + B * yUp[2]);
        } else if (tl) {
          const cs = CORE_MATH.cos(tl), sn = CORE_MATH.sin(tl);
          f[e*3]   -= per * (cs * xAft[0] + sn * yUp[0]);
          f[e*3+1] -= per * (cs * xAft[1] + sn * yUp[1]);
          f[e*3+2] -= per * (cs * xAft[2] + sn * yUp[2]);
        } else {
          f[e*3]   -= per * xAft[0];
          f[e*3+1] -= per * xAft[1];
          f[e*3+2] -= per * xAft[2];
        }
      }
      if (FX_ON || SW_RW) propMoments(nE, Ti, Vfwd, rho, sig, wcx, wcy, wcz, PS.power);   // (SW_RW: SWIRL-NEW's wake edge, every effect off or not)
      if (DRV && DRV.imb) driveImb();               // G1826: a lost blade's imbalance
    }
    out.aeroFy = 0; out.wingFy = 0; out.stabFy = 0; out.dbgAl = 0; out.dbgN = 0;
    const planeFy = out.planeFy = [];                // G185: each plane's lift
    out.thrust = T; out.wash = wash;
    // THREE SPEEDS, and the distinction is load-bearing now that the air can be
    // thin: out.V is TRUE airspeed (air-relative — what alpha is built on and
    // what a propeller advances into), out.Veas is what the wing and the
    // instrument feel, out.Vg is over the ground (wheels, brakes, stop
    // detection). At sea level the first two are the same number exactly.
    const avx = vmx - wcx, avy = vmy - wcy, avz = vmz - wcz;
    out.V = hyp3(avx, avy, avz);
    out.Veas = out.V * easK;
    out.Vg = hyp3(vmx, vmy, vmz);
    out.windX = wcx; out.windY = wcy; out.windZ = wcz;
    out.alpha = Math.atan2(-(avx*yUp[0]+avy*yUp[1]+avz*yUp[2]),
                           -(avx*xAft[0]+avy*xAft[1]+avz*xAft[2]));
    out.vs = vmy;

    // G185.5: the induced field, from the LAST pass's circulations (one
    // substep of lag; the loop is a contraction, see the kernel's note). The
    // wake trails the way the air goes past: opposite the air-relative
    // velocity. Coefficients are rebuilt when the geometry signature moves
    // (a probe with new positions, a frame in flight), never per substep.
    let tailEpsSum = 0, tailEpsN = 0;
    if (NP) {
      const va = hyp3(avx, avy, avz) || 1;
      const dx = -avx / va, dy = -avy / va, dz = -avz / va;
      // ONCE A FRAME IN FLIGHT (G578, PHYSICS PERF): the signature hashes the node positions, which
      // move every substep, so this rebuilt every substep - 10-16 % of the solver - where the note on
      // buildAIC says "once per frame in flight". In a step it is rebuilt on the frame's first substep
      // (the geometry a frame moves is millimetres; the circulations still update every substep); a
      // probe rebuilds whenever its geometry moves, as before
      if (probe || aicFresh) {
        const sg = aicSig(gH, dx, dy, dz);
        if (sg !== aicHash) { buildAIC(gH, dx, dy, dz); aicHash = sg; }
        if (!probe) aicFresh = false;
      }
      applyInduction();
      if (subOut || roPass) out.tailEps = out.V > 0.5 ? measureTailEps() / out.V : 0;
    } else out.tailEps = 0;
    GamPrev.set(Gam);

    let stripIdx = -1;
    // WS-027: a rod's wash blows along the first disc's shaft (params.thrAxis), not the body line; absent: xAft itself
    const WAX = P_.thrAxis && P_.thrAxis[0] ? WAXV : xAft;
    if (WAX !== xAft) { const A = P_.thrAxis[0][0], B = P_.thrAxis[0][1]; for (let q = 0; q < 3; q++) WAXV[q] = A * xAft[q] + B * yUp[q]; }
    const SWL = DMG.stripsSplit ? SW : null;   // G1898.4: a split strip's weights only once one exists (the lookup cost ~0.5 %)
    // (FIN_DIAG: the fin's reading starts again each pass, about the CG of this pass's nodes)
    if (FIN_DIAG && !probe) {
      out.finYaw = 0; out.finRoll = 0; out.finSide = 0; out.finQs = SW_QS[0] || 0; out.finDmin = Infinity;
      let ms = 0; _fcg[0] = _fcg[1] = _fcg[2] = 0;
      for (let i = 0; i < n; i++) { _fcg[0] += p[i*3] * m[i]; _fcg[1] += p[i*3+1] * m[i]; _fcg[2] += p[i*3+2] * m[i]; ms += m[i]; }
      if (ms > 0) { _fcg[0] /= ms; _fcg[1] /= ms; _fcg[2] /= ms; }
    }
    // (c): each fin's bound this pass - its tube (root's chord middle to tip's) against its disc's wake
    if (CAP_ON && !probe) {
      CAP_L.length = 0;
      for (let g = 0; g < FIN_G.length; g++) {
        const G = FIN_G[g], s0 = def.strips[G.strips[0]], s1 = def.strips[G.strips[G.strips.length - 1]];
        const bx = 0.5 * (p[s0.fIn*3] + p[s0.rIn*3]), by = 0.5 * (p[s0.fIn*3+1] + p[s0.rIn*3+1]), bz = 0.5 * (p[s0.fIn*3+2] + p[s0.rIn*3+2]);
        const tx = 0.5 * (p[s1.fOut*3] + p[s1.rOut*3]), ty = 0.5 * (p[s1.fOut*3+1] + p[s1.rOut*3+1]), tz = 0.5 * (p[s1.fOut*3+2] + p[s1.rOut*3+2]);
        const mx = 0.5 * (bx + tx), my = 0.5 * (by + ty), mz = 0.5 * (bz + tz), span = hyp3(tx - bx, ty - by, tz - bz);
        let k = WE && WE[G.strips[0]] >= 0 ? WE[G.strips[0]] : -1, bd = Infinity;
        for (let j = 0; j < SW_RW.length; j++) {
          if (!(SW_RW[j] > 0) || (k >= 0 && j !== k)) continue;
          let dx = mx - SW_HUB[j*3], dy = my - SW_HUB[j*3+1], dz = mz - SW_HUB[j*3+2];
          const a = dx*xAft[0] + dy*xAft[1] + dz*xAft[2];
          dx -= a * xAft[0]; dy -= a * xAft[1]; dz -= a * xAft[2];
          if (SW_DR && a > 0) { dx -= a * SW_DR[j*3]; dy -= a * SW_DR[j*3+1]; dz -= a * SW_DR[j*3+2]; }   // (-9: the tube off the drifted axis)
          const d = hyp3(dx, dy, dz);
          if (d < bd) { bd = d; G.disc = j; }
        }
        const phi = bd < Infinity ? capFrac(bd, 0.5 * span, SW_RW[G.disc]) : 0;
        CAP_B[g] = Math.abs(SW_QS[G.disc] || 0) * phi; CAP_R[g] = 0;
        if (g === 0) out.finCapPhi = phi;
      }
      // (-7, Pilot spittrace-1: the readouts are THIS pass's - a pass where no swirl reaches a fin strip reads K 1, no take,
      //  no raw, the bound as it stands; before, K / B / Raw / Take kept the last swirled pass's values, so a stopped engine
      //  read a steady cap)
      out.finCapK = 1; out.finCapB = FIN_G.length ? CAP_B[0] : 0; out.finCapTake = 0; out.finCapRaw = 0;
    }
    for (const st of def.strips) {
      stripIdx++;
      // G1470 / G1820: a strip whose nodes a break has parted is no longer a wing: no lift, no drag (the component test)
      if (stripDead[stripIdx]) { if (NP) Gam[stripIdx] = 0; continue; }
      // --- strip frame ---
      // a strip that names its four spar nodes (the wing's, and since TAIL
      // CHANTIER 2 P4 the stab's and fin's bays) takes its chord and normal
      // from the DEFORMED nodes; the tail read the body axes before — its
      // incidence welded to the fuselage whatever its truss did
      if (st.kind === 'wing' || st.fIn != null) {
        const fi=st.fIn*3, fo=st.fOut*3, ri=st.rIn*3, ro=st.rOut*3, t=st.t;
        sc[0]=(p[ri]+(p[ro]-p[ri])*t)-(p[fi]+(p[fo]-p[fi])*t);
        sc[1]=(p[ri+1]+(p[ro+1]-p[ri+1])*t)-(p[fi+1]+(p[fo+1]-p[fi+1])*t);
        sc[2]=(p[ri+2]+(p[ro+2]-p[ri+2])*t)-(p[fi+2]+(p[fo+2]-p[fi+2])*t);
        norm3(sc);
        sw_[0]=(p[fo]-p[fi])*st.side; sw_[1]=(p[fo+1]-p[fi+1])*st.side; sw_[2]=(p[fo+2]-p[fi+2])*st.side;
        norm3(sw_);
        sn[0]=sw_[1]*sc[2]-sw_[2]*sc[1];
        sn[1]=sw_[2]*sc[0]-sw_[0]*sc[2];
        sn[2]=sw_[0]*sc[1]-sw_[1]*sc[0]; norm3(sn);
      } else if (st.kind === 'stab') {
        sc[0]=xAft[0]; sc[1]=xAft[1]; sc[2]=xAft[2];
        sn[0]=yUp[0]; sn[1]=yUp[1]; sn[2]=yUp[2];
      } else if (st.kind === 'vtail') {
        // V-TAIL panel: chord still aft, but the normal is canted out of the
        // vertical by the panel's own dihedral, INWARD on each side:
        //   n = cos G * up  +  side * sin G * right
        // (side +1 is the +z panel — the PORT one, "+z is the LEFT side" in
        // probe() below — and inward for it is -z, which is `right`.)
        // Both panels then lift upward together (their lateral parts cancel in
        // symmetric flight) and oppositely in yaw, which is the whole trick —
        // the mixing falls out of the geometry instead of being asserted.
        // G209: this read `- side` — the normals leaned OUTWARD, and the
        // rudder mix below was negated to yaw the right way regardless. The
        // yaw came out right and two things came out backwards: the tail's
        // sideslip roll couple (a V-tail rolls away from the wind, as a
        // dihedralled wing does) and the drawn ruddervators, whose sense the
        // join had matched to the leaning-out model.
        const cV = st.cosV, sV = st.sinV * st.side;
        sc[0]=xAft[0]; sc[1]=xAft[1]; sc[2]=xAft[2];
        sn[0]=cV*yUp[0]+sV*zRt[0]; sn[1]=cV*yUp[1]+sV*zRt[1]; sn[2]=cV*yUp[2]+sV*zRt[2];
        norm3(sn);
      } else { // fin
        sc[0]=xAft[0]; sc[1]=xAft[1]; sc[2]=xAft[2];
        sn[0]=zRt[0]; sn[1]=zRt[1]; sn[2]=zRt[2];
      }
      // --- local velocity + position via attach weights ---
      let vx=0, vy=0, vz=0, spx=0, spy=0, spz=0;
      if (SWL === null) {   // BEAM-FLAT: the same weights in the same order, off the flat arrays
        for (let q = SWO[stripIdx], e = SWO[stripIdx+1]; q < e; q++) {
          const i = SWI[q], w = SWW[q];
          vx+=v[i]*w; vy+=v[i+1]*w; vz+=v[i+2]*w;
          spx+=p[i]*w; spy+=p[i+1]*w; spz+=p[i+2]*w;
        }
      } else for (const [i, w] of SWL[stripIdx]) {   // G1820: a split strip's weights
        vx+=v[i*3]*w; vy+=v[i*3+1]*w; vz+=v[i*3+2]*w;
        spx+=p[i*3]*w; spy+=p[i*3+1]*w; spz+=p[i*3+2]*w;
      }
      // wind at the strip's own position (spatial gust structure -> roll/twist)
      let wx_ = wcx, wy_ = wcy, wz_ = wcz;
      if (world && world.wind) { const wv = world.wind(spx, spy, spz, simT); wx_ = wv[0]; wy_ = wv[1]; wz_ = wv[2]; }
      // relative air velocity = air motion (wash + wind) - node motion
      // (SWIRL-NEW: a trussed fin strip's share inside its wake, shF; 0 = all in the free stream, 1 = all in the wake)
      const shF = SH_F && st.kind === 'fin' && st.fIn != null && st.wash > 0 && !probe ? (SH_F[stripIdx] = finShare(st, stripIdx)) : 1;
      const wsh = shF > 0 ? (WE && !probe ? (WE[stripIdx] >= 0 ? WASH_E[WE[stripIdx]] : WE[stripIdx] === -2 ? WASH_E[WASH_E.length - 1] : wash) : wash) * st.wash : 0;
      let rx = wsh*WAX[0]+wx_-vx, ry = wsh*WAX[1]+wy_-vy, rz = wsh*WAX[2]+wz_-vz;
      // the free stream's air at a straddling strip (SWIRL-NEW), before the swirl and the induced velocity join the wake's
      let fx0 = 0, fy0 = 0, fz0 = 0;
      if (shF > 0 && shF < 1) { fx0 = wx_ - vx; fy0 = wy_ - vy; fz0 = wz_ - vz; }
      // G2080: the slipstream's swirl, where the wash reaches (SWIRL-NEW: at the middle of a fin strip's part inside it)
      let cgI = -1;   // ((c): this strip's fin, when the swirl reached it)
      if (swirlOn && st.wash > 0 && !probe && st.kind !== 'wing' && shF > 0) {
        if (shF !== 1 || (SH_F && st.kind === 'fin' && st.fIn != null)) swirlAt(_shP[0], _shP[1], _shP[2], _sw); else swirlAt(spx, spy, spz, _sw);
        rx += _sw[0] * st.wash; ry += _sw[1] * st.wash; rz += _sw[2] * st.wash;
        if (FG_OF && FG_OF[stripIdx] >= 0) cgI = FG_OF[stripIdx];
      }
      // G185.5: ...plus the induced velocity of the other plane and, on a
      // tail flying the vortex model, of the wing. The lift vector is built
      // on the LOCAL wind below, so a downwash tilts it aft and the mutual
      // induced drag falls out of the geometry — no separate term.
      if (NP) { const si = stripIdx * 3; rx += vi[si]; ry += vi[si+1]; rz += vi[si+2];
        if (shF > 0 && shF < 1) { fx0 += vi[si]; fy0 += vi[si+1]; fz0 += vi[si+2]; } }
      const u = rx*sc[0]+ry*sc[1]+rz*sc[2];
      const w_ = rx*sn[0]+ry*sn[1]+rz*sn[2];
      const V2 = u*u + w_*w_;
      if (V2 < 0.01) continue;
      let al = Math.atan2(w_, u);
      // G185: a wing strip flies ITS PLANE's polar (plane 0's is polarWing)
      let P = P_.polarWings ? (P_.polarWings[st.plane | 0] || P_.polarWing) : P_.polarWing;
      let fl = 0;                                  // flap fraction on this strip
      if (st.kind === 'wing') {
        al += P_.ailTau * ctl.da * st.side * st.ail;
        if (FP && st.flap && ctl.flap > 0) {
          fl = ctl.flap * st.flap;
          al += (FP.tau || 0) * fl;                // flaperon droop (surface rotates)
        }
      } else if (st.kind === 'stab') {
        // G185.5: the vortex model's downwash is already in the local wind
        // (vi above), so the calibrated constant stands aside on a def that
        // asks for it; every other def keeps the constant, to the bit
        // (STABILATOR, 1 Dec: an all-moving tail's down travel is its own - elevTauDn, there only on a stabilator)
        al = (DWM === 'vortex' ? al : (1 - P_.downwash) * al) + P_.stabTrim - (ctl.de < 0 && P_.elevTauDn != null ? P_.elevTauDn : P_.elevTau) * ctl.de;
        P = P_.polarTail;
      } else if (st.kind === 'vtail') {
        // ruddervator: elevator SYMMETRIC (both panels the same way, vertical
        // forces add and lateral cancel), rudder ANTISYMMETRIC (the reverse).
        // PLUS side, with the normals leaning inward: dr > 0 (nose LEFT) asks
        // the port panel for MORE lift, which pulls its tail end up and toward
        // the centreline — starboard — and the starboard panel for less,
        // which pushes it down and starboard too. The verticals cancel, the
        // laterals add. (2026-09-04 wrote MINUS here against an outward-
        // leaning normal; the same yaw, measured again at G209: d(yawLeft)/
        // d(dr) unchanged on the V-tail archetype.)
        // LAZAIR (24 Nov): A V HUNG DOWN (sinV < 0: 62_gen_aero's strips off a negative tail.vG) leans its normals
        // OUTWARD, so the same lift asked of the port panel pushes the tail to PORT: the rudder's share is the other
        // panel's - the mix's sign is the lean's (the join's drawn ruddervators read it off the hinge axis, G3801).
        // sinV >= 0 on every V before it: the old line, to the bit
        al = (DWM === 'vortex' ? al : (1 - P_.downwash) * al) + P_.stabTrim - (ctl.de < 0 && P_.elevTauDn != null ? P_.elevTauDn : P_.elevTau) * ctl.de
             + P_.rudTau * ctl.dr * PAR.rudderSign * (st.sinV < 0 ? -st.side : st.side);
        P = P_.polarTail;
      } else {
        al += P_.rudTau * ctl.dr * PAR.rudderSign;
        // G115: the fin flies its OWN polar when the def declares one (the
        // generator does, from the real fin aspect ratio); the fleet's
        // fiches never set polarFin, so the fallback keeps them bit-exact.
        P = P_.polarFin || P_.polarTail;
      }
      // ground effect (wing strips only; tail excluded — honest cut):
      // McCormick sigma = (16h/b)^2 / (1 + (16h/b)^2)
      let sig = 1;
      if (gH !== null && st.kind === 'wing') {
        const hb = Math.max(0.02,
          ((p[st.fIn*3+1] + p[st.fOut*3+1]) * 0.5 - gH) / (bOf[st.plane | 0] || bSpan));
        const g16 = 16 * hb;
        sig = g16 * g16 / (1 + g16 * g16);
      }
      let Cl, Cd;
      if (st.stol === undefined && st.dr === undefined) {
        const PO = fl > 0
          ? polar(al, P, sig, (FP.dCl0 || 0) * fl, (FP.dCd0 || 0) * fl, (FP.dAStall || 0) * fl)
          : polar(al, P, sig);
        Cl = PO[0]; Cd = PO[1];
      } else {
        // G2820: THE STOL WING. A slat, a slot, VGs or a cuff move the
        // STALL ANGLE (dAStall goes negative: the lift curve runs on past
        // the clean stall) and pay their drag; a cuff adds a little nose
        // camber. The fixed devices act at positive alpha only (a slot does
        // nothing for an inverted stall); an automatic slat runs out over
        // the last `so` rad before the clean stall (`sb` wide) and is only
        // worth its gain - and its gap drag - once out. Drooped ailerons are
        // a plain flap on the lever. A strip without these keys never
        // reaches this branch.
        let dCl = 0, dCd = 0, dAS = 0;
        if (fl > 0) { dCl = (FP.dCl0 || 0) * fl; dCd = (FP.dCd0 || 0) * fl; dAS = (FP.dAStall || 0) * fl; }
        const SR = st.stol;
        if (SR) {
          let g = al > 0 ? SR.dAs : 0;
          dCl += SR.dCl; dCd += SR.cd;
          if (SR.sa) {
            const dp = Math.min(1, Math.max(0, (al - (P.aStall - SR.so)) / SR.sb));
            g += dp * SR.sa; dCd += dp * SR.scd;
          }
          dAS -= Math.min(SR.mx, g);
        }
        if (st.dr && ctl.flap > 0) { dCl += st.dr.dCl * ctl.flap; dCd += st.dr.dCd * ctl.flap; dAS += (st.dr.dAs || 0) * ctl.flap; }
        const PO = polar(al, P, sig, dCl, dCd, dAS); Cl = PO[0]; Cd = PO[1];
      }
      // AIRBRAKES: on the strips a brake spans, the lift it spoils and the plate's drag, at the handle (GEN_RULES.airbrake)
      if (st.ab !== undefined && ctl.airbrake > 0 && ABK) { const e = ctl.airbrake * st.ab; Cl *= 1 - ABK.spoil * e; Cd += ABK.cd * e; }
      // G461: the stab flies at the body's wake q (P_.tailEta, 1 on a fiche)
      let q = 0.5 * rho * V2 * st.area * ((st.kind === 'stab' || st.kind === 'vtail') ? (P_.tailEta || 1) : 1);
      const iv = 1 / Math.sqrt(V2);
      // G2820: Fowler area growth - the strip's area (and below its chord)
      // grows with the run-out; `fg` exists only on a grown Fowler's strips
      const cg = (fl > 0 && st.fg) ? 1 + st.fg * fl : 1;
      if (cg !== 1) q *= cg;
      // G185.5: this strip's circulation for the NEXT pass — Kutta-Joukowski,
      // Gamma = Cl c V / 2 per unit span, signed so that (wind x bound) is
      // the lift direction: the bound runs A -> B (inboard -> outboard) and
      // the sign is what makes ev x sAB agree with the strip normal
      if (NP && st.kind === 'wing') {
        const si = stripIdx * 3;
        const bx = sB[si] - sA[si], by = sB[si+1] - sA[si+1], bz = sB[si+2] - sA[si+2];
        // ev x b, dotted with the normal: the lift of a + circulation A -> B
        const cx = (ry*bz - rz*by), cy = (rz*bx - rx*bz), cz = (rx*by - ry*bx);
        const sgn = (cx*sn[0] + cy*sn[1] + cz*sn[2]) >= 0 ? 1 : -1;
        Gam[stripIdx] = cg !== 1 ? 0.5 * Cl * st.chord * cg / iv * sgn : 0.5 * Cl * st.chord / iv * sgn;
      }
      // drag along relative wind (in strip plane), lift perpendicular
      const dx=(u*sc[0]+w_*sn[0])*iv, dy=(u*sc[1]+w_*sn[1])*iv, dz=(u*sc[2]+w_*sn[2])*iv;
      const lx=(u*sn[0]-w_*sc[0])*iv, ly=(u*sn[1]-w_*sc[1])*iv, lz=(u*sn[2]-w_*sc[2])*iv;
      let Fx = q*(Cl*lx + Cd*dx), Fy = q*(Cl*ly + Cd*dy), Fz = q*(Cl*lz + Cd*dz);
      // (c): the swirl's own increment - this strip's force less its force in the same air without the swirl (the fin's
      // polar, the rudder, the wash and the induced velocity kept: finFree is this branch's formula for a fin), as the part
      // inside the wake applies it (x shF); its roll about the disc's axis summed for the fin's K after the loop
      if (cgI >= 0) {
        const F1 = finFree(rx - _sw[0] * st.wash, ry - _sw[1] * st.wash, rz - _sw[2] * st.wash, st.area, P, rho);
        const ix = (Fx - F1[0]) * shF, iy = (Fy - F1[1]) * shF, iz = (Fz - F1[2]) * shF, j = FIN_G[cgI].disc * 3;
        const hx = spx - SW_HUB[j], hy = spy - SW_HUB[j+1], hz = spz - SW_HUB[j+2];
        CAP_R[cgI] += (hy*iz - hz*iy) * xAft[0] + (hz*ix - hx*iz) * xAft[1] + (hx*iy - hy*ix) * xAft[2];
        const o6 = CAP_L.length * 6;
        CAP_D[o6] = ix; CAP_D[o6+1] = iy; CAP_D[o6+2] = iz; CAP_D[o6+3] = spx; CAP_D[o6+4] = spy; CAP_D[o6+5] = spz;
        CAP_L.push(stripIdx);
      }
      // SWIRL-NEW: A STRIP ACROSS THE WAKE'S EDGE sums two forces, not two speeds (q goes as the square, and the angles differ):
      // the part inside, shF of the area, flown above in the wash and the swirl; the rest in the free stream, its own q and angle
      if (shF > 0 && shF < 1) {
        Fx *= shF; Fy *= shF; Fz *= shF;
        const F0 = finFree(fx0, fy0, fz0, st.area * (1 - shF), P, rho);
        Fx += F0[0]; Fy += F0[1]; Fz += F0[2];
      }
      if (FIN_DIAG && !probe && st.kind === 'fin') {   // the referee's sums (no force reads them)
        const ax = spx - _fcg[0], ay = spy - _fcg[1], az = spz - _fcg[2];
        out.finYaw += (ay*Fz - az*Fy) * yUp[0] + (az*Fx - ax*Fz) * yUp[1] + (ax*Fy - ay*Fx) * yUp[2];
        const hx = spx - (SW_HUB[0] || 0), hy = spy - (SW_HUB[1] || 0), hz = spz - (SW_HUB[2] || 0);   // (a glider: no disc)
        out.finRoll += (hy*Fz - hz*Fy) * xAft[0] + (hz*Fx - hx*Fz) * xAft[1] + (hx*Fy - hy*Fx) * xAft[2];
        out.finSide += Fx * zRt[0] + Fy * zRt[1] + Fz * zRt[2];   // (the fin's side force, N, along zRt: what its root carries)
      }
      out.aeroFy += Fy;
      if (st.kind === 'wing') { out.wingFy += Fy; out.dbgAl += al; out.dbgN++;
        planeFy[st.plane | 0] = (planeFy[st.plane | 0] || 0) + Fy;   // G185: per plane
        if (out.dump) out.dump.push({ side: st.side, t: st.t, wash: st.wash,
          al: al*57.3, Fy, ch: st.chord }); }
      else if (st.kind === 'stab' || st.kind === 'vtail') out.stabFy += Fy;
      if (SWL === null) for (let q = SWO[stripIdx], e = SWO[stripIdx+1]; q < e; q++) {
        const i = SWI[q], w = SWW[q]; f[i] += Fx*w; f[i+1] += Fy*w; f[i+2] += Fz*w;
      } else for (const [i, w] of SWL[stripIdx]) {
        f[i*3] += Fx*w; f[i*3+1] += Fy*w; f[i*3+2] += Fz*w;
      }
      // wing pitching moment as front/rear spar couple (d = spar spacing 0.78 m)
      // flap dCm0 feeds in here — the couple reading polarWing.Cm0 alone would
      // silently ignore the flap pitching moment (HANDOVER "watch Cm0")
      if (st.kind === 'wing') {
        // G185: the strip's own plane's Cm0 and spar spacing
        let Fc = q * (P.Cm0 + (fl > 0 ? (FP.dCm0 || 0) * fl : 0))
                     * st.chord / (st.sparSpacing || P_.sparSpacing);
        const t = st.t;
        // G2820: the drooped aileron's own moment, and a grown chord's arm
        if (st.dr && ctl.flap > 0) Fc += q * st.dr.dCm * ctl.flap * st.chord / (st.sparSpacing || P_.sparSpacing);
        if (cg !== 1) Fc *= cg;
        CW_I[0] = st.fIn; CW_W[0] = (1-t); CW_I[1] = st.fOut; CW_W[1] = t;
        CW_I[2] = st.rIn; CW_W[2] = -(1-t); CW_I[3] = st.rOut; CW_W[3] = -t;
        for (let q = 0; q < 4; q++) {
          const i = CW_I[q], w = CW_W[q];
          f[i*3] += Fc*w*sn[0]; f[i*3+1] += Fc*w*sn[1]; f[i*3+2] += Fc*w*sn[2];
        }
      }
    }
    // (c) THE MOMENTUM BOUND, landed: each fin's K = bound / the roll its swirl increments took (1 within it); a capped
    // strip's increment scaled by K on the same nodes, by the same weights - the loop's force plus (K - 1) x the increment;
    // the referee's sums and aeroFy with it. With every fin within its bound nothing is added: the loop's numbers stand
    if (CAP_ON && !probe && CAP_L.length) {
      let take0 = 0, k0 = 1;
      for (let li = 0; li < CAP_L.length; li++) {
        const si = CAP_L[li], g = FG_OF[si], R = Math.abs(CAP_R[g]), K = R > CAP_B[g] ? CAP_B[g] / R : 1;
        if (g === 0) k0 = K;
        if (K === 1) continue;
        const o6 = li * 6, c = K - 1, cx = CAP_D[o6] * c, cy = CAP_D[o6+1] * c, cz = CAP_D[o6+2] * c;
        if (SWL === null) for (let q = SWO[si], e = SWO[si+1]; q < e; q++) {
          const i = SWI[q], w = SWW[q]; f[i] += cx*w; f[i+1] += cy*w; f[i+2] += cz*w;
        } else for (const [i, w] of SWL[si]) { f[i*3] += cx*w; f[i*3+1] += cy*w; f[i*3+2] += cz*w; }
        out.aeroFy += cy;
        if (FIN_DIAG) {
          const sx = CAP_D[o6+3], sy = CAP_D[o6+4], sz = CAP_D[o6+5];
          const ax = sx - _fcg[0], ay = sy - _fcg[1], az = sz - _fcg[2];
          out.finYaw += (ay*cz - az*cy) * yUp[0] + (az*cx - ax*cz) * yUp[1] + (ax*cy - ay*cx) * yUp[2];
          const hx = sx - (SW_HUB[0] || 0), hy = sy - (SW_HUB[1] || 0), hz = sz - (SW_HUB[2] || 0);
          out.finRoll += (hy*cz - hz*cy) * xAft[0] + (hz*cx - hx*cz) * xAft[1] + (hx*cy - hy*cx) * xAft[2];
          out.finSide += cx * zRt[0] + cy * zRt[1] + cz * zRt[2];
        }
      }
      if (FIN_G.length) { const R = Math.abs(CAP_R[0]); take0 = Math.min(R, CAP_B[0]); }
      out.finCapK = k0; out.finCapB = FIN_G.length ? CAP_B[0] : 0; out.finCapTake = take0; out.finCapRaw = FIN_G.length ? Math.abs(CAP_R[0]) : 0;
    }
    // fuselage blobs: anisotropic CdA in body axes; side/vertical area split
    // between cabin and aft fuselage so yaw and pitch damping are physical
    const blob = (ids, CdA) => {
      let vx=0, vy=0, vz=0, bx=0, by=0, bz=0;
      for (const i of ids) {
        vx+=v[i*3]; vy+=v[i*3+1]; vz+=v[i*3+2];
        bx+=p[i*3]; by+=p[i*3+1]; bz+=p[i*3+2];
      }
      vx/=4; vy/=4; vz/=4; bx/=4; by/=4; bz/=4;
      // wind on the fuselage: without this there is no weathercocking
      let wx_ = 0, wy_ = 0, wz_ = 0;
      if (world && world.wind) { const wv = world.wind(bx, by, bz, simT); wx_ = wv[0]; wy_ = wv[1]; wz_ = wv[2]; }
      const rx=wx_-vx, ry=wy_-vy, rz=wz_-vz, Vr = hyp3(rx, ry, rz);
      if (Vr < 0.1) return;
      const cb = [rx*xAft[0]+ry*xAft[1]+rz*xAft[2],
                  rx*yUp[0]+ry*yUp[1]+rz*yUp[2],
                  rx*zRt[0]+ry*zRt[1]+rz*zRt[2]];
      const k = 0.5 * rho * Vr * 0.25;
      for (const i of ids) {
        f[i*3]   += k*(CdA[0]*cb[0]*xAft[0] + CdA[1]*cb[1]*yUp[0] + CdA[2]*cb[2]*zRt[0]);
        f[i*3+1] += k*(CdA[0]*cb[0]*xAft[1] + CdA[1]*cb[1]*yUp[1] + CdA[2]*cb[2]*zRt[1]);
        f[i*3+2] += k*(CdA[0]*cb[0]*xAft[2] + CdA[1]*cb[1]*yUp[2] + CdA[2]*cb[2]*zRt[2]);
      }
    };
    blob(def.refs.fusDrag,    GR === null ? P_.fusCdA : GR.cda);   // RETRACT-1: the gear's drag by its position
    blob(def.refs.fusDragAft, P_.fusCdAAft);
    // STRUT-OPTIONS (2026-11-10): the lift struts' optional drag (a round tube, a jury), one blob a side on the
    // struts' own nodes (61_gen_frame refs.strutDrag) - absent on every build without the wing's strut rows
    if (P_.strutCdA && def.refs.strutDrag) for (const ids of def.refs.strutDrag) blob(ids, P_.strutCdA);
    // G461: THE BODY'S OWN PITCHING MOMENT (Munk). A closed body in potential
    // flow feels no lift and a pure couple, 2 q (k2 - k1) Vol per radian of
    // incidence, NOSE-UP with the nose up — destabilising, the term every
    // hand calculation carries and the blobs (a crossflow force) cannot
    // make. The incidence is the fore blob's own relative wind against the
    // body axes; the couple is a force pair on the two blob rings, up on
    // the fore ring and down on the aft, over the distance between them.
    // (k2 - k1) and Multhopp's wing correction are one factor, P_.bodyMunk.K
    // (GEN_RULES.bodyMunkK); a fiche without the record flies as before.
    if (P_.bodyMunk && P_.bodyMunk.vol > 0 && def.refs.fusDrag && def.refs.fusDragAft) {
      const A = def.refs.fusDrag, Bq = def.refs.fusDragAft;
      let vx=0, vy=0, vz=0, ax=0, ay=0, az=0, bx=0, by=0, bz=0;
      for (const i of A) { vx+=v[i*3]; vy+=v[i*3+1]; vz+=v[i*3+2]; ax+=p[i*3]; ay+=p[i*3+1]; az+=p[i*3+2]; }
      for (const i of Bq) { bx+=p[i*3]; by+=p[i*3+1]; bz+=p[i*3+2]; }
      vx/=A.length; vy/=A.length; vz/=A.length; ax/=A.length; ay/=A.length; az/=A.length; bx/=Bq.length; by/=Bq.length; bz/=Bq.length;
      let wx_ = 0, wy_ = 0, wz_ = 0;
      // G2470: the fore ring's own air (it read the wind at z = 0 - the world's x axis, not the ring)
      if (world && world.wind) { const wv = world.wind(ax, ay, az, simT); wx_ = wv[0]; wy_ = wv[1]; wz_ = wv[2]; }
      const rx=wx_-vx, ry=wy_-vy, rz=wz_-vz;
      const u = rx*xAft[0]+ry*xAft[1]+rz*xAft[2], wn = rx*yUp[0]+ry*yUp[1]+rz*yUp[2];
      const Vr2 = u*u + wn*wn;
      if (Vr2 > 1) {
        // the body's incidence: the relative wind runs aft (u > 0 flying
        // forward) and from below (wn > 0 along up) with the nose up
        const alB = Math.atan2(wn, u);
        const M = 2 * P_.bodyMunk.K * P_.bodyMunk.vol * 0.5 * rho * Vr2 * CORE_MATH.sin(2 * alB) * 0.5;
        // G2470 (JODEL-PITCH): THE COUPLE'S ARM IS THE RINGS' SPACING ALONG THE BODY. Two forces +-F yUp on the rings make
        // F . (the spacing along xAft) of pitch - so that is the arm M is divided by, and the pair is M on any heading.
        // It read hyp2(bx - ax, by - ay): the spacing in the WORLD x-y plane, the body's length only while the aeroplane
        // flies along x (G461 was measured there, HOME's runway). On any other heading the arm shrank by the cosine and
        // the couple GREW by its inverse (x 1.41 at 45 deg), and within 9 deg of world +-z (the Jodel's rings 1.89 m
        // apart; L < 0.3) it switched OFF: GATE ROUTE's Jodel on WP4's leg (heading ~ +z) flew 1890 N.m of nose-up couple
        // for a true 300, the pilot held 0.12 of nose-down elevator against it, then it vanished in one step and the
        // nose dropped at 9.6 deg/s - the porpoise (the same at 380 s, the couple coming back on). G970's world-z span
        // was the same mistake in the induction's template
        const L = Math.abs((bx - ax) * xAft[0] + (by - ay) * xAft[1] + (bz - az) * xAft[2]);
        if (L > 0.3) {
          const F = M / L;      // nose-up couple: up on the fore ring, down on the aft
          for (const i of A)  { f[i*3] += F/A.length*yUp[0];  f[i*3+1] += F/A.length*yUp[1];  f[i*3+2] += F/A.length*yUp[2]; }
          for (const i of Bq) { f[i*3] -= F/Bq.length*yUp[0]; f[i*3+1] -= F/Bq.length*yUp[1]; f[i*3+2] -= F/Bq.length*yUp[2]; }
        }
      }
    }
  }

  // G115: DEFDAMP is overridable per def — for the MEASUREMENT instrument
  // (the G115 yaw probe ran free-yaw decay at two settings; the probe
  // retired with the fleet, 2026-09-05), not for play.
  // No fiche and no generated build sets it, so everything flies 0.5 as ever.
  // G1885: it damps the DEFORMATION only (the velocity off the rigid-body field, substep below); defDampMean
  // brings back the pre-G1885 damper (off the mean velocity, which damped rigid rotation too) for GATE DMGDAMP's
  // control - an instrument, like defDamp; no build sets it.
  const G = -9.81, DEFDAMP = def.params.defDamp ?? 0.5, DEFDAMP_MEAN = !!def.params.defDampMean;
  // G1885: the rigid fit's second moments about the CG (xx yy zz xy xz yz) and its last w, carried through a frame
  const rigS = new Float64Array(6), rigW = new Float64Array(3);
  let rigFresh = true;
  // G1844 (DMG-TYRE): the tyres' cornering stiffness per unit load (/rad; 62_gen_aero `tyre`, TYRE_CN), held as
  // its inverse (the side force below). A def without `tyre` (a hand-written fiche) reads a standard main and a
  // tailwheel. `tyreCoulomb` brings back the pre-G1844 side force (Coulomb at 0.02 m/s at every speed) for GATE
  // DMGTYRE's control - an instrument, like defDampMean; no build sets it.
  const TYRE_ = P_.tyre || {}, TYRE_OLD = !!P_.tyreCoulomb;
  const iCnM = TYRE_OLD ? 0 : 1 / (TYRE_.main || TYRE_CN.standard),
        iCnT = TYRE_OLD ? 0 : 1 / (TYRE_.tw || (P_.twSteer < 0 ? TYRE_CN.nosewheel : TYRE_CN.tailwheel));
  // SNOW-MUD: each wheel's tread width, diameter and footprint on a soft layer (tyreFootprint: the carcass's proportions on the
  // wheel's own radius), made the first time the wheel meets one. The mains' carcass is the build's (62_gen_aero `tyre`:
  // its cornering class, read back - tundra 4.5, slim 10, else standard), the third wheel's what it is. out.softZ (the
  // deepest sinkage, m) and out.softF (the compaction drag summed, N) exist only on a frame that met a soft layer
  const SOFT_MIN = 8;
  const SKW = new Float64Array(n), SKDIA = new Float64Array(n), SKA = new Float64Array(n);
  const softMainCls = TYRE_.cls || (TYRE_.main === TYRE_CN.tundra ? 'tundra' : TYRE_.main === TYRE_CN.slim ? 'slim' : 'standard');
  let softLive = false;
  // SNOW-MUD FINISH: PER WHEEL - out.softW [main 0, main 1, tail 1, tail 2]: each wheel's sinkage this frame (m), the drawn
  // aeroplane's (the viewer sinks the mesh, never the contact: groundSinkPose); written, like softZ, only on a soft frame
  const SKSLOT = new Int8Array(n).fill(-1), SOFTW = [0, 0, 0, 0];
  if (def.refs) { (def.refs.mains || []).forEach((m, k) => { if (k < 2 && m >= 0 && m < n) SKSLOT[m] = k; });
    if (def.refs.tw != null && def.refs.tw >= 0) SKSLOT[def.refs.tw] = 2; if (def.refs.tw2 != null && def.refs.tw2 >= 0) SKSLOT[def.refs.tw2] = 3; }
  function softWheel(i, isMain) {
    const D = Math.max(0.1, 2 * r[i]);
    const fp = tyreFootprint(isMain ? softMainCls : (P_.twSteer < 0 ? 'nosewheel' : 'tailwheel'), D);
    SKW[i] = fp[0]; SKDIA[i] = D; SKA[i] = fp[1];
  }
  // G3800 (TAILWHEELS, the user 29 Oct / 3 Nov): THE TAIL CONTACT'S FOUR LAWS (params.twMode, a taildragger's only; a
  // tricycle's nose wheel is the rudder's, linked, as ever - TWL null, not one line below runs). The gear page's
  // tailwheel row (s2Steer) chooses:
  //  1 STEERABLE (the default, the Cub's: the Scott 3200 class). The rudder drives the steering arm through the two
  //    steering springs (twSteer x dr, +-28.6 deg at full pedal); the fork is held to the arm by the spring-loaded pawl
  //    and the springs give a little under the tyre's moment about the kingpin (its trail) - the drawn fork's angle; the
  //    link flies rigid (below, the side force). BREAKOUT is the pawl's: when the tail is dragged along a
  //    track past the pawl's arc (TW_SCOTT.arc, the contact sliding, held TW_SCOTT.tau) the tyre turns the fork with it,
  //    the pawl rides out and it SWIVELS free - a braked pivot, full rudder and power in the prop wash; no speed or
  //    brake rule of ours (a rolling wheel's track is its own line, inside the arc by construction). Free, it castors with the
  //    kingpin's friction (Mf: the fork lags its track by Mf / (C trail), the side force Mf / trail); it RE-ENGAGES
  //    when the fork swings back within TW_SCOTT.E of the arm (the pawl drops in near centre).
  //  2 LOCKABLE (the DC-3's, the warbirds'): ctl.twLock 1 (the reset's) pins it straight, rigid; 0 lets it castor
  //    free (the kingpin's friction only) - steered by brake and power; locking again engages when the castoring fork
  //    passes within E of centre (the pin drops in). The autopilot sets it (43_pilot), the hand has its key (input.js)
  //  3 FIXED: straight, rigid, always
  //  4 SKID: no wheel - a steel shoe sliding on the ground, Coulomb in every direction at TW_SKID_MU of its surface
  //    (and the brake: its drag is the only one the tail has); steered by the rudder in the wash alone
  // Sizes off the wheel's own (trail = TW_SCOTT.trailK x its radius) and its STATIC LOAD (the three-point share, the
  // reset's sT below): the springs' rate so the fork gives TW_SCOTT.defl at the tyre's full grip on grass, the pawl's
  // hold TW_SCOTT.hold of that grip, the kingpin's friction by the Scott figure at a Cessna 170's tail load.
  // Two tail contacts (a twin boom's, refs.tw2) fly the same law with their own state each.
  const TW1 = def.refs ? def.refs.tw : -1, TW2 = def.refs && def.refs.tw2 != null ? def.refs.tw2 : -1;
  // TIP-SKID (61_gen_frame refs.skids): THE WINGTIP SKIDS' SHOES slide on the tail skid's law below (TW_SKID_MU, Coulomb
  // in every direction, held parked at 0.02 m/s) - a wing down on its skid slides, it does not scrape (no `scrape`, no
  // scar, no scuff). Absent on every aeroplane without them: the array is all zeros, the branch the bytes it was
  const SKD = new Uint8Array(n);
  if (def.refs && Array.isArray(def.refs.skids)) for (const i of def.refs.skids) if (i >= 0 && i < n) SKD[i] = 1;
  // LAZAIR (61_gen_frame refs.xw): THE V TIPS' EXTRA WHEELS roll as a main does without its brakes (1, fixed: the body's
  // heading, the tyre's side force) or castor freely (2, refs.xwFree: the rolling drag alone, no side force). Absent on
  // every aeroplane without them: the array is all zeros, the branch the bytes it was
  const XWK = new Uint8Array(n);
  if (def.refs && Array.isArray(def.refs.xw)) for (const i of def.refs.xw) if (i >= 0 && i < n) XWK[i] = def.refs.xwFree ? 2 : 1;
  const TW_ARC = TW_SCOTT.arc;
  // (MONOWHEEL: a NOSE skid flies the skid's law too - twMode 4 on a nose unit; a nose wheel stays the rudder's, 0)
  const TWM = (TW1 >= 0 && (P_.twSteer > 0 || P_.twMode === 4)) ? (P_.twMode || 1) : 0;
  // ROUGH GROUND (SNOW-MUD, 15 Nov - the user: "does a large tundra wheel help on a bumpy road with stones?"): THE TYRE'S
  // ENVELOPE. The ground was read at one point under each node, so a wheel met a stone when its AXLE was over it - a 0.15 m
  // wheel and a 0.36 m tundra wheel took the same step, and no stone cost any wheel speed. On a bumpy strip (world.roughAt:
  // a micro strip's box) a rolling wheel now reads the EFFECTIVE ROAD of the TANDEM CAM (Schmeitz & Pacejka, Vehicle System
  // Dynamics 2004; Zegelaar 1998): two cams of the tyre's radius R, one footprint length l apart (tyreFootprint's, 4A / pi b:
  // the carcass's - 0.51 D standard, 0.64 D tundra), each riding the profile (the highest of h(x + s u) less the rim's rise
  // R - sqrt(R^2 - s^2), |s| < 0.95 R, along the heading u). The axle's ground is their MEAN and the road's effective slope
  // their DIFFERENCE over l, by which the stone pushes back along u (capped at ENV_TC). A stone shorter than the footprint
  // lifts the axle by about half its height and over the footprint's length - the soft long tundra print swallows what a
  // small hard wheel climbs whole; a hole narrower than it is bridged. THE COST: the ground is read ONCE A FRAME per wheel
  // on the strip, a profile along u every ENV_DS over the cams and the frame's travel (envFrame); the substeps take the cams
  // off it, arithmetic only. Off a bumpy strip one roughAt compare a wheel a frame; on a world without roughAt nothing at
  // all: the bytes as before
  const WHL = [];
  // (SKIS: a ski node is not a wheel here - its sole and its tyre element read the point probe under the node, as
  //  agreed with SNOW-MUD: def.refs.skis' nodes stay out of the tandem cam)
  const SKN = new Set(((def.refs && def.refs.skis) || []).map(u => u && u.nodes && u.nodes[0]));
  for (const i of (def.refs && def.refs.mains) || []) if (i >= 0 && i < n && !SKN.has(i)) WHL.push(i);
  if (TWM !== 4) { if (TW1 >= 0 && !SKN.has(TW1)) WHL.push(TW1); if (TW2 >= 0 && !SKN.has(TW2)) WHL.push(TW2); }
  const ENV_TC = 3, ENV_NEAR = 0.6, ENV_DS = 0.05, ENV_M = 160, ENV_Q2 = 0.95 * 0.95;
  const ENVK = new Int8Array(n).fill(-1); WHL.forEach((i, k) => { ENVK[i] = k; });
  const ENVL = new Uint8Array(WHL.length), ENVO = new Float64Array(WHL.length * 7), ENVH = new Float64Array(WHL.length * ENV_M);
  const nMainW = ((def.refs && def.refs.mains) || []).filter(i => i >= 0 && i < n && !SKN.has(i)).length;   // (the mains in WHL: they lead it)
  let envLive = false;
  out.envW = 0; out.envN = 0;                         // (the wheel-substeps the cams rode, and the ground reads, a frame)
  // once a frame: each wheel near a bumpy strip's ground samples its profile (origin, heading, first offset, spacing, count)
  function envFrame(RGH, dtFrame) {
    envLive = false;
    const gH = world.terrainH;
    let axesOk = false, ux = 0, uz = 0;
    for (let k = 0; k < WHL.length; k++) {
      ENVL[k] = 0;
      const i = WHL[k], i3 = i * 3, x0 = p[i3], z0 = p[i3+2], R = rC[i];
      if ((GR !== null && !(GR.pos > 0.98)) || !RGH(x0, z0)) continue;
      if (p[i3+1] - R - gH(x0, z0) > ENV_NEAR + 2 * Math.max(0, -v[i3+1]) * dtFrame) continue;
      if (!axesOk) { bodyAxes(); const hl = hyp2(xAft[0], xAft[2]) || 1; ux = -xAft[0] / hl; uz = -xAft[2] / hl; axesOk = true; }
      if (SKW[i] === 0) softWheel(i, k < nMainW);     // (the carcass's footprint: the soft layer's own, sized once)
      const lf = Math.max(ENV_DS, 4 * SKA[i] / (Math.PI * SKW[i]));
      // the window: the cams' reach about the axle, stretched the way the wheel rolls by the frame's travel (and a margin)
      const reach = R + 0.5 * lf + ENV_DS, tr = 1.25 * (v[i3] * ux + v[i3+2] * uz) * dtFrame;
      const s0 = -reach + (tr < 0 ? tr : 0), span = 2 * reach + Math.abs(tr) + 0.25 * Math.abs(hyp2(v[i3], v[i3+2]) * dtFrame);
      let ds = ENV_DS, N = Math.ceil(span / ds) + 1;
      if (N > ENV_M) { N = ENV_M; ds = span / (N - 1); }
      const o = k * 7, b = k * ENV_M;
      ENVO[o] = x0; ENVO[o+1] = z0; ENVO[o+2] = ux; ENVO[o+3] = uz; ENVO[o+4] = s0; ENVO[o+5] = ds; ENVO[o+6] = lf;
      for (let j = 0; j < N; j++) { const s = s0 + j * ds; ENVH[b + j] = gH(x0 + s * ux, z0 + s * uz); }
      out.envN += N;
      for (let j = N; j < ENV_M; j++) ENVH[b + j] = ENVH[b + N - 1];   // (past the window: its last reading)
      ENVL[k] = 1; envLive = true;
    }
  }
  // one cam of radius R centred at c along wheel k's profile: the highest of the profile less the rim's rise
  function envCam(k, c, R) {
    const o = k * 7, b = k * ENV_M, ds = ENVO[o+5], R2 = R * R;
    let j = Math.ceil((c - 0.95 * R) / ds), j1 = Math.floor((c + 0.95 * R) / ds), best = -Infinity;
    // (the profile under the cam's own centre, interpolated, no rise: a flat road reads exactly flat)
    const jc = Math.floor(c / ds);
    if (jc >= 0 && jc + 1 < ENV_M) { const f = c / ds - jc, h0 = ENVH[b + jc], h1 = ENVH[b + jc + 1]; best = f === 0 ? h0 : h0 + f * (h1 - h0); }
    if (j < 0) j = 0; if (j1 > ENV_M - 1) j1 = ENV_M - 1;
    for (; j <= j1; j++) {
      const sq = j * ds - c, s2 = sq * sq; if (s2 > ENV_Q2 * R2) continue;
      const h = ENVH[b + j] - (R - Math.sqrt(R2 - s2));
      if (h > best) best = h;
    }
    return best;
  }
  const TWL = TWM ? { m: TWM, k: 0, trail: 0, Mf: 0, N: 0, E: TW_SCOTT.E,
    st: [0, 0], ang: [0, 0], df: [0, 0], F: [0, 0], ff: [0, 0], fMax: [0, 0], rl: [0, 0], on: [0, 0], ox: [0, 0] } : null;
  if (TWL) out.twState = [0, 0], out.twAng = [0, 0], out.twF = [0, 0], out.twFmax = TWL.fMax;
  // the law's sizes, from the static load (called by reset, once the masses are known)
  function twSize(Nst) {
    const R0 = (def.nodes[TW1] && def.nodes[TW1].r) || 0.1, N = Math.max(20, Nst);
    TWL.trail = TW_SCOTT.trailK * R0;
    TWL.k = TWL.trail * GROUND_DEF[2] * N / TW_SCOTT.defl;
    TWL.Mf = TW_SCOTT.Mf0 * N / TW_SCOTT.Nref;
    TWL.N = N;                                                   // (WS-076: the castor's band at the static load)
    out.twGrip = GROUND_DEF[2] * N;                              // (read by tools/tw_probe.js)
  }
  function twReset() {
    for (let q = 0; q < 2; q++) { TWL.st[q] = TWL.m === 2 ? 2 : TWL.m === 3 ? 3 : TWL.m === 4 ? 4 : 0; TWL.ang[q] = 0; TWL.df[q] = 0; TWL.F[q] = 0; TWL.ff[q] = 0; TWL.fMax[q] = 0; TWL.rl[q] = 0; TWL.ox[q] = 0; }
  }
  // the wheel's line this substep, as the angle off the body's line (the solver's steer convention: s = twSteer dr)
  function twLine(q, i3, hx, hz, s, Fn, cN, dt) {
    const S = TWL, vx = v[i3], vz = v[i3+2], V = hyp2(vx, vz);
    S.on[q] = 1;
    let a = null, fwd = false;
    if (V > 0.03) {
      a = Math.atan2(hx * vz - hz * vx, hx * vx + hz * vz);           // the track off the body's line
      fwd = hx * vx + hz * vz > 0;
      if (a > Math.PI / 2) a -= Math.PI; else if (a < -Math.PI / 2) a += Math.PI;   // rolling back: the same line
    }
    // WS-076 (the user, 29 Nov: "only allowed rotating on its axis ... The wheel rotates around this cylinder"): THE SWIVEL
    // IS A STATE. The castoring fork turns about the swivel's axis toward its track at a rolling castor's own rate,
    // V sin(e) / trail (the contact trails the axis by `trail` and rolls without slipping sideways), outside the kingpin's
    // friction band b = Mf / (C_alpha trail); at rest (no track) it stays where it is. It was an instant clamp onto the
    // track +- b, and b grew as 1 / Fn LIVE: a light or bouncing tail froze the fork at any angle. Rolling forward faster
    // than vSlide the band is the static load's (the swivel bearing's friction is the load through it): it trails.
    const castor = () => {
      if (a !== null) {
        let b = S.Mf / Math.max(1e-6, cN * Fn * S.trail);
        if (fwd && V > TW_SCOTT.vSlide) b = Math.min(b, S.Mf / Math.max(1e-6, cN * S.N * S.trail));
        const g = S.ang[q], e = g < a - b ? a - b - g : g > a + b ? a + b - g : 0;
        if (e !== 0) {
          const r = V * dt / S.trail * CORE_MATH.sin(Math.min(Math.abs(e), Math.PI / 2));
          S.ang[q] = Math.abs(e) <= r ? g + e : g + (e > 0 ? r : -r);
        }
      }
      return S.ang[q];
    };
    // WS-076: the pawl (the lock pin) in, the springs bring the fork from where the castor left it (within E) onto its
    // arm at TW_SCOTT.wRl - the line and the drawn fork without a step; S.rl[q] 0 again once it is there
    const relax = (to) => {
      const e = to - S.ang[q], r = TW_SCOTT.wRl * dt;
      if (Math.abs(e) <= r) { S.ang[q] = to; S.rl[q] = 0; } else S.ang[q] += e > 0 ? r : -r;
      return S.ang[q];
    };
    let st = S.st[q], line;
    if (S.m === 1) {
      if (st === 0) {
        // the fork on its springs: the arm's angle plus trail F / k, toward the track and never past it (the drawing's)
        let d = s;
        if (a !== null) { const sl = a - s, g = S.trail * Math.abs(S.F[q]) / S.k; d = s + (Math.abs(sl) > g ? Math.sign(sl) * g : sl); }
        const rl = S.rl[q] !== 0;
        if (rl) d = relax(d);                                           // (WS-076: a caught fork still settling)
        S.df[q] = d;
        // THE BREAKOUT: the tail DRAGGED past the pawl's arc - the contact sliding (faster than TW_SCOTT.vSlide) along a
        // track more than TW_SCOTT.arc off the body's line, held TW_SCOTT.tau (the lattice's jitter out): the tyre turns
        // the fork with it and the pawl rides out. (The side force alone cannot tell it: the autopilot's own full-power
        // start loads the creeping tail to 1.05-1.3 of its static grip, a braked pivot 1.2-1.5 - tools/tw_probe.js)
        const sl = (a !== null && V > TW_SCOTT.vSlide) ? Math.abs(a) : Math.abs(s);
        S.ff[q] += (sl - S.ff[q]) * Math.min(1, dt / TW_SCOTT.tau);
        if (S.ff[q] > S.fMax[q]) S.fMax[q] = S.ff[q];
        // (WS-076: the fork breaks out WHERE IT WAS, d - it was the track a, past the arc by construction: a 30+ deg step)
        if (Fn > 0 && S.ff[q] > TW_ARC) { st = 1; S.ang[q] = d; S.ff[q] = 0; S.rl[q] = 0; S.ox[q] = 0; }
        line = st === 0 ? (rl ? d : s) : S.ang[q];
      } else {
        line = castor();
        // (WS-076: the fork broke out at the arm, so the pawl catches it only once it has been out of E and comes back)
        if (S.ox[q] === 0 && Math.abs(S.ang[q] - s) >= S.E) S.ox[q] = 1;
        if (S.ox[q] !== 0 && Math.abs(S.ang[q] - s) < S.E) { st = 0; S.df[q] = S.ang[q]; line = S.ang[q]; S.rl[q] = 1; }
      }
    } else if (S.m === 2) {
      const lock = ctl.twLock == null ? 1 : ctl.twLock;
      if (st === 2 && !lock) { st = 1; S.rl[q] = 0; }                   // (WS-076: from where it is - 0 unless still settling)
      if (st === 1) { line = castor(); if (lock && Math.abs(S.ang[q]) < S.E) { st = 2; S.rl[q] = 1; line = S.ang[q]; } }
      else line = S.rl[q] !== 0 ? relax(0) : 0;
    } else line = 0;                                                    // 3 fixed (4, the skid, never rolls)
    S.st[q] = st;
    out.twState[q] = st; out.twAng[q] = st === 0 ? S.df[q] : line; out.twF[q] = S.ff[q] / TW_ARC;
    return line;
  }
  // ground stiffness scales with node mass so light aircraft stay stable at the same dt
  const KGn = new Float64Array(n), CGn = new Float64Array(n),
        KTn = new Float64Array(n), CTn = new Float64Array(n);
  // G121: the per-node rig is a FUNCTION now, because a node's mass can
  // change (fuel burns; the sanctioned door is setNodeMass below) and the
  // ground spring plus its critical-damping companion must follow the mass
  // they carry, or the landing rollout at reserves rides constants rigged
  // for full tanks. Identical arithmetic to the old loop.
  function rigGround(i, mi) {
    // light nodes: Cub/drone-calibrated regime (unchanged); heavy nodes keep scaling
    KGn[i] = mi <= 6 ? Math.min(9e4, 2.5e5 * mi) : 1.5e4 * mi;
    CGn[i] = 1.6 * Math.sqrt(KGn[i] * mi);
    KTn[i] = Math.min(2.2e4, 2e5 * mi);
    CTn[i] = Math.min(40, 300 * mi);
  }
  for (let i = 0; i < n; i++) rigGround(i, def.nodes[i].m);

  // G121 — THE SANCTIONED MASS DOOR (the review's B1/B3, built BEFORE the
  // energy arc's burn so it cannot be built wrong). `m[]` was always exposed
  // and mutating it directly was always possible — and always wrong: totalM
  // was summed once at construction, and it is the divisor under the
  // mass-weighted mean velocity that alpha, vs, DEFDAMP's rigid mean, the
  // probe CG and cgPos/cgVel are all built on. Drain fuel behind its back
  // and ALPHA ITSELF corrupts — an invisible drag and rate damper that grow
  // as the tanks empty, and nothing NaNs. This door keeps every consumer
  // honest: the sum, the ground rig, nothing else touched. Burn calls this;
  // nothing else writes m[].
  function setNodeMass(i, kg) {
    if (!(i >= 0 && i < n) || !(kg > 0.01)) return;
    totalM += kg - m[i];
    m[i] = kg;
    rigGround(i, kg);
  }
  // G2400 (FREIGHT-STRAP): THE LOAD'S DOOR. `list` = [[node, kg], ...] (78_ freightStrapAdds: the items, the passengers,
  // the baggage allowance off), applied ON TOP of the def's masses - a tank's node on its fuel as it stands now - and
  // kept by reset, the burn and the snapshot until the next call; null / [] = nothing aboard. Every node whose load
  // changes is rewritten from its base (never m += dm: a load put on and taken off leaves the def's own number to the
  // bit), the ground rig follows its mass (setNodeMass's rule) and totalM is summed afresh in node order (reset's sum).
  // Nothing then and nothing now writes nothing at all. Deterministic: the page's sim and the worker's apply the same
  // list in the same order (sim_link / sim_host 'freight') and stay bit-equal (GATE SIMWORKER's load row).
  // G3026 (with DAMAGE ON): A LOAD CHANGED MID-FLIGHT LEFT THE RIGID CLUSTERS' REST AT THE OLD MASSES. clusterRest keeps a
  // cluster's rest shape as offsets from its MASS-weighted centroid, and twistRest each bay's rest twist as the phase between
  // its rings' mass-weighted centroids - both taken at the reset, with the load aboard. A delivery (setFreight) changed the
  // masses and not those: the shape projection then pulled the cluster to its rest shape about the wrong point, and the bay's
  // twist read the mass change as a twist - the metal Cessna's cabin bay broke at a stop (GATE SIMWORKER 2c, 19 Oct: 10
  // members in the step the mail came off; a 60-step ramp broke 20). Here both are moved by what the mass change alone makes
  // of them ON THE AS-BUILT GEOMETRY (the def's positions, as the reset took them): the offsets by the centroid's shift, the
  // rest twist by the phase's - so a plastic set the cluster carries is kept - and the bay's inertias are the new masses'
  function freightRest(mOld, chg) {
    if (!clusters.length) return;
    const hit = clusters.filter(C => C.q && C.idx.some(i => chg[i]));
    if (!hit.length) return;
    const P0 = Float64Array.from(p), mNew = Float64Array.from(m);
    for (let i = 0; i < n; i++) { const q = def.nodes[i].p; p[i*3] = q[0]; p[i*3+1] = q[1]; p[i*3+2] = q[2]; }
    const cen = (C, M) => { let x = 0, y = 0, z = 0, W = 0; for (const i of C.idx) { x += p[i*3] * M[i]; y += p[i*3+1] * M[i]; z += p[i*3+2] * M[i]; W += M[i]; } return [x / W, y / W, z / W]; };
    for (const C of hit) {
      const c0 = cen(C, mOld), c1 = cen(C, mNew), dx = c0[0] - c1[0], dy = c0[1] - c1[1], dz = c0[2] - c1[2];
      for (let k = 0; k < C.idx.length; k++) { C.q[k*3] += dx; C.q[k*3+1] += dy; C.q[k*3+2] += dz; }
      if (C.twist) for (let k = 0; k + 1 < C.rings.length; k++) {
        const T = C.twist[k]; if (!T) continue;
        m.set(mOld); const g0 = twistGeom(C.rings[k], C.rings[k + 1]);
        m.set(mNew); const g1 = twistGeom(C.rings[k], C.rings[k + 1]);
        if (!g0 || !g1) continue;
        let d = g1.theta - g0.theta; if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI;
        T.rest += d; T.I0 = g1.I0; T.I1 = g1.I1;
        const kth = C.gj / Math.max(0.05, g1.L), Ired = (g1.I0 * g1.I1) / Math.max(1e-9, g1.I0 + g1.I1);
        T.w = Math.sqrt(kth / Math.max(1e-6, Ired));
      }
    }
    m.set(mNew); p.set(P0);
  }
  function setFreight(list) {
    const want = Array.isArray(list) && list.length ? list : null;
    if (!want && !FRX) return 0;
    const old = FRX;
    let nx = null;
    if (want) {
      nx = new Float64Array(n);
      for (const a of want) { const i = a[0] | 0, kg = +a[1]; if (i >= 0 && i < n && isFinite(kg)) nx[i] += kg; }
    }
    FRX = nx;
    FRL = want ? want.map(a => [a[0] | 0, +a[1]]) : null;
    const mOld = Float64Array.from(m), chg = new Uint8Array(n);   // (G3026: the masses as they stood, the nodes changed)
    for (let i = 0; i < n; i++) {
      const a = old ? old[i] : 0, b = nx ? nx[i] : 0;
      if (a === b) continue;
      const k = FUEL_K[i];
      // (a tank's node: what the burn last wrote, or the def's own number while the tanks are as built - reset's)
      const base = (k >= 0 && fuel.frac !== 1) ? DRY0[k] + FUEL0[k] * fuel.frac : def.nodes[i].m;
      m[i] = b !== 0 ? Math.max(0.5, base + b) : base;
      if (WDEF !== null && WDEF[i] > 0) m[i] = Math.max(0.5, m[i] - WDEF[i]);   // (WATER: the dumped kilos stay gone)
      rigGround(i, m[i]);
      if (m[i] !== mOld[i]) chg[i] = 1;
    }
    freightRest(mOld, chg);
    totalM = 0;
    for (let i = 0; i < n; i++) totalM += m[i];
    return FRL ? FRL.length : 0;
  }

  function trqOf() {
    let cgx=0, cgy=0;
    for (let i = 0; i < n; i++) { cgx+=p[i*3]*m[i]; cgy+=p[i*3+1]*m[i]; }
    cgx/=totalM; cgy/=totalM;
    let Mz = 0;
    for (let i = 0; i < n; i++)
      Mz += (p[i*3]-cgx)*(f[i*3+1]-G*m[i]) - (p[i*3+1]-cgy)*f[i*3];
    return -Mz;   // nose-up positive, gravity excluded
  }
  // G1885: the integration and the deformation damper, its own function (the substep stays the size it was: the
  // JIT's budget for it is not spent on the damper's sums)
  function integrate(dt) {
    const dp = Math.max(0, 1 - DEFDAMP * dt);
    if (DEFDAMP_MEAN) {
      // the pre-G1885 damper, kept for GATE DMGDAMP's control only (params.defDampMean; no build sets it)
      let vmx=0, vmy=0, vmz=0;
      for (let i = 0; i < n; i++) { vmx+=v[i*3]*m[i]; vmy+=v[i*3+1]*m[i]; vmz+=v[i*3+2]*m[i]; }
      vmx/=totalM; vmy/=totalM; vmz/=totalM;
      for (let i = 0; i < n; i++) {
        const i3 = i*3, im = dt/m[i];
        v[i3]   = vmx + (v[i3]   + f[i3]*im   - vmx) * dp;
        v[i3+1] = vmy + (v[i3+1] + f[i3+1]*im - vmy) * dp;
        v[i3+2] = vmz + (v[i3+2] + f[i3+2]*im - vmz) * dp;
        p[i3] += v[i3]*dt; p[i3+1] += v[i3+1]*dt; p[i3+2] += v[i3+2]*dt;
      }
    } else {
      // G1885: THE DAMPER TAKES DEFORMATION, NOT ROTATION. It damped v - v_mean, and a rigid rotation is not in
      // the mean: in vacuum the stock build's roll, pitch and yaw all decayed as exp(-0.5 t) (the independent
      // review's D1, measured) - a 2 s angular damper on every aeroplane, independent of the air. Now the forces
      // go in first (v* = v + f dt/m), then the rigid-body field of v* is taken out, v_r(x) = v_cm + w x (x - x_cm)
      // with w = I^-1 L about the CG (I the nodes' inertia tensor, L their angular momentum, this substep's), and
      // only v* - v_r is damped. v_r is the mass-weighted least-squares rigid fit, so the damped remainder carries
      // no momentum and no angular momentum: the damper takes energy out of the deformation and never P or L, and
      // the forces' impulse goes in whole (the mean's damper scaled the net force by dp as well). The sums ride the
      // loop that adds the forces; positions relative to node 0 (an aeroplane kilometres from the origin keeps
      // its digits in the second moments). DEFDAMP's value is the deformation's, unchanged.
      const ox = p[0], oy = p[1], oz = p[2];
      let Px=0, Py=0, Pz=0, Rx=0, Ry=0, Rz=0, Lx=0, Ly=0, Lz=0, Sxx=0, Syy=0, Szz=0, Sxy=0, Sxz=0, Syz=0;
      // the second moments are summed on a frame's first substep (and after any reset); the frame's others carry
      // them on rigidly with the last w (dS/dt = W S + S W^T): the frame turns the aeroplane by w/60 rad and the
      // deformation moves them by ~1e-4, against a quarter of the loop's sums every substep (G1885's perf, HANDOVER)
      const fresh = rigFresh || dp >= 1;
      if (fresh) for (let i = 0; i < n; i++) {
        const i3 = i*3, mi = m[i], im = dt/mi;
        const vx = v[i3] += f[i3]*im, vy = v[i3+1] += f[i3+1]*im, vz = v[i3+2] += f[i3+2]*im;
        const rx = p[i3] - ox, ry = p[i3+1] - oy, rz = p[i3+2] - oz;
        const mx = mi*rx, my = mi*ry, mz = mi*rz;
        Px += mi*vx; Py += mi*vy; Pz += mi*vz; Rx += mx; Ry += my; Rz += mz;
        Lx += my*vz - mz*vy; Ly += mz*vx - mx*vz; Lz += mx*vy - my*vx;
        Sxx += mx*rx; Syy += my*ry; Szz += mz*rz; Sxy += mx*ry; Sxz += mx*rz; Syz += my*rz;
      } else for (let i = 0; i < n; i++) {
        const i3 = i*3, mi = m[i], im = dt/mi;
        const vx = v[i3] += f[i3]*im, vy = v[i3+1] += f[i3+1]*im, vz = v[i3+2] += f[i3+2]*im;
        const mx = mi*(p[i3] - ox), my = mi*(p[i3+1] - oy), mz = mi*(p[i3+2] - oz);
        Px += mi*vx; Py += mi*vy; Pz += mi*vz; Rx += mx; Ry += my; Rz += mz;
        Lx += my*vz - mz*vy; Ly += mz*vx - mx*vz; Lz += mx*vy - my*vx;
      }
      if (dp < 1) {
        const iM = 1 / totalM, ux = Px*iM, uy = Py*iM, uz = Pz*iM, cx = Rx*iM, cy = Ry*iM, cz = Rz*iM;
        // about the CG: L - M c x v_cm, and (fresh) the second moments by the parallel axis
        Lx -= Ry*uz - Rz*uy; Ly -= Rz*ux - Rx*uz; Lz -= Rx*uy - Ry*ux;
        if (fresh) {
          rigS[0] = Sxx - Rx*cx; rigS[1] = Syy - Ry*cy; rigS[2] = Szz - Rz*cz; rigS[3] = Sxy - Rx*cy; rigS[4] = Sxz - Rx*cz; rigS[5] = Syz - Ry*cz;
          rigFresh = false;
        } else {
          const wx = rigW[0] * dt, wy = rigW[1] * dt, wz = rigW[2] * dt;
          const s0 = rigS[0], s1 = rigS[1], s2 = rigS[2], s3 = rigS[3], s4 = rigS[4], s5 = rigS[5];   // xx yy zz xy xz yz
          rigS[0] = s0 + 2 * (wy*s4 - wz*s3);
          rigS[1] = s1 + 2 * (wz*s3 - wx*s5);
          rigS[2] = s2 + 2 * (wx*s5 - wy*s4);
          rigS[3] = s3 + (wy*s5 - wz*s1) + (wz*s0 - wx*s4);
          rigS[4] = s4 + (wy*s2 - wz*s5) + (wx*s3 - wy*s0);
          rigS[5] = s5 + (wz*s4 - wx*s2) + (wx*s1 - wy*s3);
        }
        Sxx = rigS[0]; Syy = rigS[1]; Szz = rigS[2]; Sxy = rigS[3]; Sxz = rigS[4]; Syz = rigS[5];
        const a = Syy + Szz, b = Sxx + Szz, c = Sxx + Syy;           // I = [[a,-Sxy,-Sxz],[-Sxy,b,-Syz],[-Sxz,-Syz,c]]
        const k0 = b*c - Syz*Syz, k1 = Sxy*c + Syz*Sxz, k2 = Sxy*Syz + b*Sxz;
        const det = a*k0 - Sxy*k1 - Sxz*k2;
        let wx = 0, wy = 0, wz = 0;
        if (det > 1e-12 * a * b * c) {
          const id = 1 / det, k4 = a*c - Sxz*Sxz, k5 = a*Syz + Sxy*Sxz, k8 = a*b - Sxy*Sxy;
          wx = (k0*Lx + k1*Ly + k2*Lz) * id;
          wy = (k1*Lx + k4*Ly + k5*Lz) * id;
          wz = (k2*Lx + k5*Ly + k8*Lz) * id;
        }
        rigW[0] = wx; rigW[1] = wy; rigW[2] = wz;
        // v_r = v_cm + w x (x - x_cm) = (v_cm - w x x_cm) + w x x, x_cm and x off node 0 (their digits kept)
        const qx = ox + cx, qy = oy + cy, qz = oz + cz;
        const gx = ux - (wy*qz - wz*qy), gy = uy - (wz*qx - wx*qz), gz = uz - (wx*qy - wy*qx);
        for (let i = 0; i < n; i++) {
          const i3 = i*3, px = p[i3], py = p[i3+1], pz = p[i3+2];
          const rgx = gx + wy*pz - wz*py, rgy = gy + wz*px - wx*pz, rgz = gz + wx*py - wy*px;
          const nx = rgx + (v[i3] - rgx) * dp, ny = rgy + (v[i3+1] - rgy) * dp, nz = rgz + (v[i3+2] - rgz) * dp;
          v[i3] = nx; v[i3+1] = ny; v[i3+2] = nz;
          p[i3] = px + nx*dt; p[i3+1] = py + ny*dt; p[i3+2] = pz + nz*dt;
        }
      } else for (let i = 0; i < n; i++) { const i3 = i*3; p[i3] += v[i3]*dt; p[i3+1] += v[i3+1]*dt; p[i3+2] += v[i3+2]*dt; }
    }
  }
  // G1813: the kinked members' floors - push only, below the crushed length (out of substep's own body: measured, the
  // loop inline cost the metal Cessna's step ~2 % in the air with no floor at all)
  function floorPass() {
    for (let q = 0; q < nFlr; q++) {
      const b = beams[FLR[q]], a3 = b.a*3, b3 = b.b*3;
      let dx = p[b3]-p[a3], dy = p[b3+1]-p[a3+1], dz = p[b3+2]-p[a3+2];
      const L = hyp3(dx, dy, dz) || 1e-9;
      if (b.tt === 1 && L > b.Lt) { tetherPull(b, a3, b3, dx / L, dy / L, dz / L, L); if (b.tt !== 1) TTQ.push(FLR[q]); continue; }   // G4103: the tether
      if (L >= b.Lf) continue;
      dx /= L; dy /= L; dz /= L;
      let Fb = b.kB * (L - b.Lf) + b.cB * ((v[b3]-v[a3])*dx + (v[b3+1]-v[a3+1])*dy + (v[b3+2]-v[a3+2])*dz);
      if (Fb >= 0) continue;
      // G1898.6 (coordinator): THE FLOOR IS PLASTIC - a crushed tube pushes back at most its crush force and crushes further
      // past it (its floor follows), never an elastic stop: the Cub's severe water nose-in drove its stab's 0.3 kg nodes
      // half a metre into 474 kN/m floors and the stored ~60 kJ came back as 3 km/s. Stored energy now <= Ff^2 / 2k
      if (b.Ff > 0 && -Fb > b.Ff) { Fb = -b.Ff; const Le = L + b.Ff / b.kB; if (Le < b.Lf) b.Lf = Le; }
      f[a3]+=Fb*dx; f[a3+1]+=Fb*dy; f[a3+2]+=Fb*dz;
      f[b3]-=Fb*dx; f[b3+1]-=Fb*dy; f[b3+2]-=Fb*dz;
    }
  }
  // G4103 (JOINT-TETHER): a kinked member's tether (60_gen_spec GEN_DMG_TETHER): 1 a ductile tube or sheet, 2 wood, 0 none
  function tetherKind(b) {
    const R = b.mat ? GEN_CRASH[b.mat] : null;
    if (!R || !(b.Lr > 0)) return 0;
    return R.etu > 0 ? 1 : b.mat === 'wood' ? 2 : (b.mat === 'carbon' || b.mat === 'glass') ? 3 : 0;   // (G4104: 3 a laminate's fibres)
  }
  // its pull: kB (L - Lt) to its cap - a fold opening (L under its rest length) at rFold x its crush force, then the
  // creased wall's share of its strength - plastic past the cap (Lt follows: the stored energy at most F^2 / 2 kB); torn
  // once past its rest length by what its material has left: the piece event again
  // the share of its strength a live tether still carries (the group's count: a joint whose kinked members still pull
  // has not lost them - the user 13 Nov: "more bending, less disintegrating", within the physics: joints tear late)
  function tetherKeep(b) {
    if (b.tt !== 1) return 0;
    // (a DUCTILE member only: a folded tube's wall still carries its tension, but crushed spruce has lost its joint - its
    // tether holds the splinters together, it is no strength: the Jodel's certificate read BROKE AT 9.54 g with 104 of
    // its wing's members broken from 6.01 g while the crushed caps were counted kept, GATE DMGCERT 17 Nov)
    const k = tetherKind(b), fu = b.fu < Infinity ? b.fu : 0;
    return k === 1 ? GEN_DMG_TETHER.rDuct * fu : 0;   // (G4104: a laminate's fibres hold its pieces but, as crushed wood, keep no joint's strength - DMGCOMPOSITE's certificate read BROKE AT 6.14 g past its 6.13 band with them kept)
  }
  // after a pass: a torn tether's joint has now lost the rest of that member - its group judged again (G1894's third)
  function tetherGroups() {
    brkDepth++;
    for (const bi of TTQ) {
      const b = beams[bi], g = grpOf[bi];
      if (g < 0 || grpDone[g] || gearGrp[g]) continue;
      const fu = b.fu < Infinity ? b.fu : 0, k = tetherKind(b);
      grpLost[g] += k === 1 ? GEN_DMG_TETHER.rDuct * fu : 0;   // (wood and laminate counted lost whole at their crack: tetherKeep)   // (wood was counted lost whole at its kink: tetherKeep)
      const G0 = DGR[g].t0; let cap = 0;
      for (let q = 0; q < G0.length; q++) { const f2 = beams[G0[q]].fu; cap += f2 < Infinity ? f2 : 0; }
      if (cap > 0 && grpLost[g] < GEN_DMG_GROUP.rel * cap * (1 - 1e-9)) continue;
      grpDone[g] = 1; DMG.groups.push({ grp: g, key: DGR[g].key, seam: b.seam || null, by: bi, cls: b.cls, t: simT, how: 'tether' });
      if (grpCut[g] >= 0) cutPart(grpCut[g], 'member', 0);
      for (const j of grpAll[g]) beamBreak(j, 'group');
    }
    TTQ.length = 0;
    --brkDepth;
  }
  function tetherPull(b, a3, b3, dx, dy, dz, L) {
    const T = GEN_DMG_TETHER, k = tetherKind(b), R = GEN_CRASH[b.mat];
    if (k === 3 ? L > b.Lb * (1 + T.eComp) : L > b.Lr * (1 + (k === 1 ? T.eDuct * R.etu : 0))) { b.tt = 0; DMG.tetherT++; tetherTorn = 1; return; }
    const fu = b.fu < Infinity ? b.fu : 0;
    const Fm = k === 3 ? T.rComp * fu : k === 2 ? T.rWood * fu : L < b.Lr && b.Ff > 0 ? T.rFold * b.Ff : T.rDuct * fu;
    let F = b.kB * (L - b.Lt);
    if (F > Fm) { F = Fm; b.Lt = L - Fm / b.kB; }
    // (and the member's own damper, as its floor's: a folded tube's wall rubs - a piece hung on its tether comes to rest)
    F += b.cB * ((v[b3]-v[a3])*dx + (v[b3+1]-v[a3+1])*dy + (v[b3+2]-v[a3+2])*dz);
    if (F > Fm) F = Fm;
    if (!(F > 0)) return;
    f[a3]+=F*dx; f[a3+1]+=F*dy; f[a3+2]+=F*dz;
    f[b3]-=F*dx; f[b3+1]-=F*dy; f[b3+2]-=F*dz;
  }
  // G1822: the SUPPORT limiters - push only, below their closing length (walked in a frame armed or after a break)
  function suppPass() {
    for (let q = 0; q < nSup; q++) {
      const S = SUP[q], a3 = S.a*3, b3 = S.b*3;
      let dx = p[b3]-p[a3], dy = p[b3+1]-p[a3+1], dz = p[b3+2]-p[a3+2];
      const L = hyp3(dx, dy, dz) || 1e-9;
      if (L >= S.L0) continue;
      dx /= L; dy /= L; dz /= L;
      const Fb = S.k * (L - S.L0) + S.c * ((v[b3]-v[a3])*dx + (v[b3+1]-v[a3+1])*dy + (v[b3+2]-v[a3+2])*dz);
      if (Fb >= 0) continue;
      f[a3]+=Fb*dx; f[a3+1]+=Fb*dy; f[a3+2]+=Fb*dz;
      f[b3]-=Fb*dx; f[b3+1]-=Fb*dy; f[b3+2]-=Fb*dz;
    }
  }
  // THE TRUNK PAIR q's CONTACT (G1330 / G1470), read by the contact pass and by tkShares: false when apart, else
  // _tc = [t, nx, nz, pen, intrusion] - the beam's closest point to the trunk's axis (horizontal; t along a -> b), inside the
  // radius and between the foot and the top, its normal out of the trunk and how deep it is in.
  // G1470: a member already BENT ROUND THIS TRUNK keeps the side it was hit from (its line may now cross the trunk's
  // axis: the bend wraps the trunk, it is not pushed out the far side), and stands clear of it by the bend's depth
  const _tc = new Float64Array(5);
  function tkHit(q) {
    const b = beams[_pr[q * 2]], ia = b.a * 3, ib = b.b * 3;
    const ax = p[ia], ay = p[ia+1], az = p[ia+2], ex = p[ib] - ax, ey = p[ib+1] - ay, ez = p[ib+2] - az;
    const e2 = ex*ex + ez*ez;
    const o = _pr[q * 2 + 1] * 5, tx = _tk[o], tz = _tk[o+1], R = _tk[o+3];
    let t = e2 > 1e-12 ? ((tx - ax) * ex + (tz - az) * ez) / e2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const dx = ax + t * ex - tx, dz = az + t * ez - tz, d2 = dx*dx + dz*dz;
    const bent = b.dOn && b.dTx === tx && b.dTz === tz;
    let nx, nz, pen;
    if (bent) {
      nx = b.dNx; nz = b.dNz;
      const sN = dx * nx + dz * nz, lat = dx * nz - dz * nx;
      if (sN > R || lat * lat > R * R) return false;
      pen = R - sN - b.dk;
      if (pen <= 0) return false;
    } else {
      if (d2 > R*R) return false;
      const d = Math.sqrt(d2) || 1e-6; nx = dx / d; nz = dz / d; pen = R - d;
    }
    const y = ay + t * ey;
    if (y > _tk[o+4] || y < _tk[o+2] - 1) return false;
    _tc[0] = t; _tc[1] = nx; _tc[2] = nz; _tc[3] = pen; _tc[4] = bent ? pen + b.dk : pen;
    return true;
  }
  // G1883 (DMG-WINDBREAK): A NODE TAKES ONE CONTACT'S PUSH FROM A TRUNK. Each pair pushes its member's two ends by
  // their share (1 - t, t), so a trunk met ON a node (t = 0 or 1 on every member meeting there: they all find their
  // closest point at that node) pushed it once PER MEMBER - the Cub's thrust node ENGR, five members, took five times
  // the ground's spring and damper on one node (KGn, CGn: what the same node gets on the ground, once). Its mount
  // members went from nothing to their crush in 5 ms of a 3 m/s taxi, one kinked and the engine mount's group let go;
  // the same taxi 14 cm to the side (the 2 deg a 5.5 m/s crosswind weathercocks the parked Cub, the drift on the
  // roll) met the flange bar mid-span, which bends at its collapse load, and broke nothing. Now the shares a trunk
  // puts on a node are a partition of one: where a node's shares sum past 1 they are scaled to 1 (one contact, the
  // node's own spring and damper), split between its members as before; a node no trunk meets more than once is
  // untouched (bit for bit). A node two trunks meet in one substep keeps the old sum (rare: two trunks within a
  // member's reach). Only with the damage layer on (off = master's bits): the members' collapse loads, which judge
  // each share, are the layer's.
  const TKW = new Float64Array(PR_CAP * 2), tkWn = new Float64Array(n), tkWk = new Int32Array(n).fill(-1);
  let tkNorm = false;
  // G1883 (DMG-WINDBREAK): THE CONTACT CRUSHES; IT DOES NOT SPRING BACK. The contact's spring (the node's ground spring, KGn)
  // stands for what the lattice does not carry as members where the trunk meets it - the skin, the cowl, the spinner -
  // and that crushes: it loads on KGn and unloads along TK_RU x KGn from the deepest it went (the member's whole
  // intrusion: its spring's depth plus any bend), so a tenth of what it stored comes back. Elastic both ways, a 3 m/s
  // taxi stopped on one node (the per-node damper is critical for the node, 0.12 of critical for the 462 kg Cub it
  // stops) rolled back 2.1-2.5 m: the over-count above had damped it by accident (five dampers on one node). Per
  // member, the deepest intrusion of its current contact (a member out of contact for a substep starts again).
  function tkAdd(i, k, w) {
    if (tkWk[i] === -1) { tkWk[i] = k; tkWn[i] = w; }
    else if (tkWk[i] === k) tkWn[i] += w;
    else tkWk[i] = -2;                                 // two trunks on one node: left as it was
  }
  function tkShares() {
    tkNorm = false;
    for (let q = 0; q < _prN; q++) {
      if (!tkHit(q) || (NOSE && noseIn(q))) continue;   // G2013: the nose's pairs are the nose's
      const b = beams[_pr[q * 2]], k = _pr[q * 2 + 1], t = _tc[0];
      tkAdd(b.a, k, 1 - t); tkAdd(b.b, k, t);
    }
    for (let q = 0; q < _prN; q++) {
      const b = beams[_pr[q * 2]];
      const sa = tkWk[b.a] >= 0 && tkWn[b.a] > 1 ? 1 / tkWn[b.a] : 1, sb = tkWk[b.b] >= 0 && tkWn[b.b] > 1 ? 1 / tkWn[b.b] : 1;
      TKW[q * 2] = sa; TKW[q * 2 + 1] = sb;
      if (sa < 1 || sb < 1) tkNorm = true;
    }
    for (let q = 0; q < _prN; q++) { const b = beams[_pr[q * 2]]; tkWk[b.a] = -1; tkWk[b.b] = -1; tkWn[b.a] = 0; tkWn[b.b] = 0; }
  }
  // THE TRUNK CONTACT PASS (G1330 / G1470; G1883 moved out of substep(), unchanged in its arithmetic): only when a trunk is in
  // reach (trunkFrame's pairs) - the per-substep beam loop's function stays as small as it was
  function trunkPass(dt) {
    if (DMG_ON && _prN) { tkSub++; tkShares(); }     // G1883: a node takes one contact's push from a trunk
    for (let q = 0; q < _prN; q++) {
      if (!tkHit(q) || (NOSE && noseIn(q))) continue;   // G2013: the nose's pairs are the nose's
      const b = beams[_pr[q * 2]], ia = b.a * 3, ib = b.b * 3;
      {
        const o = _pr[q * 2 + 1] * 5, tx = _tk[o], tz = _tk[o+1];
        const t = _tc[0], nx = _tc[1], nz = _tc[2], pen = _tc[3];
        const bent = b.dOn && b.dTx === tx && b.dTz === tz;
        let wa = 1 - t, wb = t;
        if (tkNorm) { wa *= TKW[q * 2]; wb *= TKW[q * 2 + 1]; }
        const vna = v[ia] * nx + v[ia+2] * nz, vnb = v[ib] * nx + v[ib+2] * nz;
        // G1883: the crush's give-back (DMG_ON): how far it has come back out of its deepest intrusion, unloaded at TK_RU x
        let ret = 0;
        if (DMG_ON) { const bi = _pr[q * 2], im = _tc[4];
          if (tkIt[bi] < tkSub - 1 || im > tkIm[bi]) tkIm[bi] = im; else ret = (TK_RU - 1) * (tkIm[bi] - im);
          tkIt[bi] = tkSub; }
        // damped both ways and never pulling (a clamp at 0): with the damper on the way IN only, the spring handed the
        // impact back and a 30 m/s aeroplane bounced 15 m off a trunk (G1333's pictures showed it)
        let fa = wa * Math.max(0, KGn[b.a] * (pen - ret) - CGn[b.a] * vna), fb = wb * Math.max(0, KGn[b.b] * (pen - ret) - CGn[b.b] * vnb);
        // G1470: no more than the member's own collapse load at that point (its ends' clusters take a node-on hit:
        // t held to 0.1..0.9) - past it the member bends round the trunk (beamKink) and the work is gone, where the
        // spring alone handed the whole impact back (an 8 m/s taxi into a trunk rolled back 16 m)
        // G1883 (DMG-WINDBREAK): it BENDS under the share of the push ACROSS it (sA). Met along its length (0 < t < 1)
        // the push is across it by construction (the closest point's normal is square to the member: sA = 1, as
        // before, bit for bit); met at an END (t = 0 or 1: a trunk on a node) the push may run ALONG the member - a
        // trunk on the Cub's thrust node pushes its three mount tubes from their engine ends, aft along them - and a push
        // along a tube is its axial load (the beam's own law: its crush, its kink), not a bend: judged as a bend, the
        // tubes "bent" at their ends, lost their chord (M_p / dk), the engine pivoted on the far side's fittings and pulled
        // them out. Now only the across share bends it (sA = the sine between the push and the member)
        if (b.mp < Infinity && !(b.dOn && !bent)) {
          const t1 = t < 0.1 ? 0.1 : t > 0.9 ? 0.9 : t, tau = t1 * (1 - t1), F = fa + fb;
          let Pc = b.mp / (b.Lr * tau);
          if (PCORE !== null && PCORE[_pr[q * 2]] < Pc) Pc = PCORE[_pr[q * 2]];   // G2047: the sandwich's core in shear
          let sA = 1;
          if (!bent && (t === 0 || t === 1)) {
            const ex = p[ib] - p[ia], ey = p[ib+1] - p[ia+1], ez = p[ib+2] - p[ia+2], e3 = Math.sqrt(ex*ex + ey*ey + ez*ez) || 1e-9;
            const ca = (nx * ex + nz * ez) / e3; sA = Math.sqrt(Math.max(0, 1 - ca * ca));
          }
          if (F * sA > Pc) {
            if (!bent) { b.dOn = true; b.dTx = tx; b.dTz = tz; b.dNx = nx; b.dNz = nz; b.dk = 0; b.kt = tau; b.kt1 = t1; }
            const Ke = wa * KGn[b.a] + wb * KGn[b.b], dk = b.dk + pen * sA - Pc / Ke;
            if (dk > b.dk) beamKink(_pr[q * 2], dk, Pc);
            const sc = Pc / (F * sA); fa *= sc; fb *= sc;
          }
        }
        f[ia] += fa * nx; f[ia+2] += fa * nz; f[ib] += fb * nx; f[ib+2] += fb * nz;
        cIx += (fa + fb) * nx * dt; cIz += (fa + fb) * nz * dt;
        if (tkPush !== null) { tkPush[b.a] += fa; tkPush[b.b] += fb; }   // G1883: the instrument (sim.damagePush)
        _tkHits++;
        if (DMG_ON) scuffTrunk(b.a, fa, nx, nz, dt), scuffTrunk(b.b, fb, nx, nz, dt);   // G2001: the rub along the bark
      }
    }
  }
  // WILGA-GEAR: each strut's stroke s (its length as built less its length now, + compressed), closing speed sd and
  // force F (+ pushes the eyes apart) by GEAR_LEVER's law, its damper semi-implicit on the eyes' reduced mass
  function oleoPass(dt) {
    for (let k = 0; k < OLEO.length; k++) {
      const Q = OLEO[k], a3 = Q.a * 3, b3 = Q.b * 3;
      let dx = p[b3] - p[a3], dy = p[b3 + 1] - p[a3 + 1], dz = p[b3 + 2] - p[a3 + 2];
      const L = hyp3(dx, dy, dz) || 1e-9;
      dx /= L; dy /= L; dz /= L;
      const sd = -((v[b3] - v[a3]) * dx + (v[b3 + 1] - v[a3 + 1]) * dy + (v[b3 + 2] - v[a3 + 2]) * dz);
      const s = Q.O.Lx - L, ma = m[Q.a], mb = m[Q.b];
      const F = gearOleoF(Q.O, s, sd, dt, ma * mb / (ma + mb));
      f[a3] -= F * dx; f[a3 + 1] -= F * dy; f[a3 + 2] -= F * dz;
      f[b3] += F * dx; f[b3 + 1] += F * dy; f[b3 + 2] += F * dz;
      Q.s = s; Q.sd = sd; Q.F = F;
      if (s > Q.sMax) Q.sMax = s;
      if (F > Q.fMax) Q.fMax = F;
    }
  }
  // PC6-OLEO: the telescope's pass - the strut's axis u up from the foot to the top anchor, the wheel's offset r from the
  // foot: its drop along -u (the stroke) and its offset across (the bearing)
  function telePass(dt) {
    if (!TELE.O) return;                             // (a rigid strut: its member and the hold)
    const T = TELE, w3 = T.tw * 3, a3 = T.oa * 3, b3 = T.ob * 3;
    let ux = p[a3] - p[b3], uy = p[a3 + 1] - p[b3 + 1], uz = p[a3 + 2] - p[b3 + 2];
    const Lu = hyp3(ux, uy, uz) || 1e-9; ux /= Lu; uy /= Lu; uz /= Lu;
    const rx = p[w3] - p[b3], ry = p[w3 + 1] - p[b3 + 1], rz = p[w3 + 2] - p[b3 + 2], ru = rx * ux + ry * uy + rz * uz;
    const vx = v[w3] - v[b3], vy = v[w3 + 1] - v[b3 + 1], vz = v[w3 + 2] - v[b3 + 2], vu = vx * ux + vy * uy + vz * uz;
    const s = T.O.Lx + ru, sd = vu, mw = m[T.tw], mb = m[T.ob];
    const F = gearOleoF(T.O, s, sd, dt, mw * mb / (mw + mb));          // + pushes the wheel down the axis
    // (WS-076: across the axis nothing here - teleHold puts the wheel back on the line after the integration)
    f[w3] -= F * ux; f[w3 + 1] -= F * uy; f[w3 + 2] -= F * uz;
    f[b3] += F * ux; f[b3 + 1] += F * uy; f[b3 + 2] += F * uz;
    T.s = s; T.sd = sd; T.F = F;
    if (s > T.sMax) T.sMax = s;
    if (F > T.fMax) T.fMax = F;
  }
  // ...and its bottom stop, as the Wilga's: past S the wheel put back to S along the axis against the foot (mass-
  // weighted), its closing speed taken out - the load then goes into the cylinder's clamps
  // WS-076: THE HOLD - the wheel on the cylinder's line, as a constraint after the integration (the bottom stop's way):
  // its offset across the line, q, closed between the wheel and the line's point at the wheel's station (tau along
  // TOB -> TOA, negative below the foot: a cantilever, the top anchor moved the other way) by their inverse masses -
  // 1 / m_w against (1 - tau)^2 / m_b + tau^2 / m_a - so momentum is kept; the speed across likewise. Run twice: the
  // anchors' move turns the line a little
  function teleHold() {
    const T = TELE, w3 = T.tw * 3, a3 = T.oa * 3, b3 = T.ob * 3, mw = m[T.tw], ma = m[T.oa], mb = m[T.ob];
    for (let it = 0; it < 2; it++) {
      let ux = p[a3] - p[b3], uy = p[a3 + 1] - p[b3 + 1], uz = p[a3 + 2] - p[b3 + 2];
      const Lu = hyp3(ux, uy, uz) || 1e-9; ux /= Lu; uy /= Lu; uz /= Lu;
      const rx = p[w3] - p[b3], ry = p[w3 + 1] - p[b3 + 1], rz = p[w3 + 2] - p[b3 + 2], ru = rx * ux + ry * uy + rz * uz;
      const tau = ru / Lu, kb = 1 - tau, ka = tau, iw = 1 / mw, ic = kb * kb / mb + ka * ka / ma, sw = iw / (iw + ic), sc = 1 / (iw + ic);
      const qx = rx - ru * ux, qy = ry - ru * uy, qz = rz - ru * uz;
      if (it === 0) { const q = hyp3(qx, qy, qz); T.off = q; if (q > T.offMax) T.offMax = q; }
      p[w3] -= qx * sw; p[w3 + 1] -= qy * sw; p[w3 + 2] -= qz * sw;
      p[b3] += qx * sc * kb / mb; p[b3 + 1] += qy * sc * kb / mb; p[b3 + 2] += qz * sc * kb / mb;
      p[a3] += qx * sc * ka / ma; p[a3 + 1] += qy * sc * ka / ma; p[a3 + 2] += qz * sc * ka / ma;
      // the speed across the line: the wheel's against the line's point there ((1 - tau) v_b + tau v_a)
      const cx = kb * v[b3] + ka * v[a3], cy = kb * v[b3 + 1] + ka * v[a3 + 1], cz = kb * v[b3 + 2] + ka * v[a3 + 2];
      let wx = v[w3] - cx, wy = v[w3 + 1] - cy, wz = v[w3 + 2] - cz;
      const wu = wx * ux + wy * uy + wz * uz; wx -= wu * ux; wy -= wu * uy; wz -= wu * uz;
      v[w3] -= wx * sw; v[w3 + 1] -= wy * sw; v[w3 + 2] -= wz * sw;
      v[b3] += wx * sc * kb / mb; v[b3 + 1] += wy * sc * kb / mb; v[b3 + 2] += wz * sc * kb / mb;
      v[a3] += wx * sc * ka / ma; v[a3 + 1] += wy * sc * ka / ma; v[a3 + 2] += wz * sc * ka / ma;
    }
  }
  function teleStop() {
    teleHold();                                      // (WS-076)
    if (!TELE.O) return;
    const T = TELE, w3 = T.tw * 3, a3 = T.oa * 3, b3 = T.ob * 3;
    let ux = p[a3] - p[b3], uy = p[a3 + 1] - p[b3 + 1], uz = p[a3 + 2] - p[b3 + 2];
    const Lu = hyp3(ux, uy, uz) || 1e-9; ux /= Lu; uy /= Lu; uz /= Lu;
    const ru = (p[w3] - p[b3]) * ux + (p[w3 + 1] - p[b3 + 1]) * uy + (p[w3 + 2] - p[b3 + 2]) * uz;
    const ex = T.O.Lx + ru - T.O.S;
    if (!(ex > 0)) return;
    const mw = m[T.tw], mb = m[T.ob], ww = mb / (mw + mb), wb = mw / (mw + mb);
    p[w3] -= ux * ex * ww; p[w3 + 1] -= uy * ex * ww; p[w3 + 2] -= uz * ex * ww;
    p[b3] += ux * ex * wb; p[b3 + 1] += uy * ex * wb; p[b3 + 2] += uz * ex * wb;
    const vc = (v[w3] - v[b3]) * ux + (v[w3 + 1] - v[b3 + 1]) * uy + (v[w3 + 2] - v[b3 + 2]) * uz;
    if (vc > 0) {
      v[w3] -= ux * vc * ww; v[w3 + 1] -= uy * vc * ww; v[w3 + 2] -= uz * vc * ww;
      v[b3] += ux * vc * wb; v[b3 + 1] += uy * vc * wb; v[b3 + 2] += uz * vc * wb;
    }
    T.bottomed++;
  }
  // WILGA-GEAR: THE BOTTOM STOP, AS A CONSTRAINT (after the step's integration, as the clusters' projection is): a strut
  // past its stroke S has its eyes put back to S along their line, mass-weighted (the pair's centre unmoved), and their
  // closing speed taken out (inelastic, momentum kept) - the load then goes into the steel leg and arm, as on the real
  // gear. A spring stop the integrator could carry let a reserve-energy drop push the strut 47 mm past S and the arm
  // over its toggle (the arm flipped, the aeroplane on its pivots)
  function oleoStop() {
    for (let k = 0; k < OLEO.length; k++) {
      const Q = OLEO[k], a3 = Q.a * 3, b3 = Q.b * 3;
      let dx = p[b3] - p[a3], dy = p[b3 + 1] - p[a3 + 1], dz = p[b3 + 2] - p[a3 + 2];
      const L = hyp3(dx, dy, dz) || 1e-9, ex = (Q.O.Lx - Q.O.S) - L;
      if (!(ex > 0)) continue;
      dx /= L; dy /= L; dz /= L;
      const ma = m[Q.a], mb = m[Q.b], wa = mb / (ma + mb), wb = ma / (ma + mb);
      p[a3] -= dx * ex * wa; p[a3 + 1] -= dy * ex * wa; p[a3 + 2] -= dz * ex * wa;
      p[b3] += dx * ex * wb; p[b3 + 1] += dy * ex * wb; p[b3 + 2] += dz * ex * wb;
      const vc = (v[b3] - v[a3]) * dx + (v[b3 + 1] - v[a3 + 1]) * dy + (v[b3 + 2] - v[a3 + 2]) * dz;
      if (vc < 0) {
        v[a3] += dx * vc * wa; v[a3 + 1] += dy * vc * wa; v[a3 + 2] += dz * vc * wa;
        v[b3] -= dx * vc * wb; v[b3 + 1] -= dy * vc * wb; v[b3 + 2] -= dz * vc * wb;
      }
      Q.bottomed = (Q.bottomed || 0) + 1;
    }
  }
  // BEAM-FLAT (WS-391, 19 Dec 2026: the phone's processor asks 23.5 ms a step of the user's Cherokee, 149 substeps of 502 members,
  // against 16.7): THE MEMBERS' LOOP ON FLAT ARRAYS. On a frame nothing can yield or break in (not armed, no post-break pass, no
  // instrument: step()), the members' numbers cannot change under the substeps: they are copied once a frame and the loop reads
  // six flat arrays instead of 502 objects. The same operations in the same order - hyp3 (01_) written out for finite numbers,
  // its first term's zero carry dropped (0 + q, then (q - 0) - q, are exact), so every bit is the old loop's; a number that is not
  // finite goes to hyp3 itself. The strain is the frame's last substep's, as it always read between frames.
  const bmA = new Int32Array(nb), bmB = new Int32Array(nb), bmT = new Uint8Array(nb), bmN = new Float64Array(nb * 3), bmS = new Float64Array(nb);
  let subOut = true;   // (bmFlat: with the damage record, WS-681; subOut: this substep writes the readouts nothing in a substep reads - false on a plain frame's but the last)
  function beamFlatten() {
    for (let i = 0, j = 0; i < nb; i++, j += 3) { const b = beams[i]; bmA[i] = b.a * 3; bmB[i] = b.b * 3; bmT[i] = b.tens ? 1 : 0; bmN[j] = b.L0; bmN[j+1] = b.k; bmN[j+2] = b.c; }
    // BEAM-SIMD: the same numbers in the module's memory (a node's place in bytes); an odd count gets a partner of no stiffness
    // between two spare nodes
    bmW = BEAM_SIMD_ON && n + 2 <= BEAM_SIMD_N && nb <= BEAM_SIMD_B ? beamSimd() : null;
    if (bmW === null) return;
    const W = bmW; bmWF = W.F.subarray(0, N3B);   // (PHYS-FAST: the module's forces as one view, made once a frame, for the block copy back)
    for (let i = 0; i < nb; i++) { const j = i * 3; W.A[i] = bmA[i] * 8; W.B[i] = bmB[i] * 8; W.L0[i] = bmN[j]; W.K[i] = bmN[j+1]; W.C[i] = bmN[j+2]; W.T[i] = bmT[i] === 1 ? -1n : 0n; }
    if (nb & 1) { W.A[nb] = N3B * 8; W.B[nb] = (N3B + 3) * 8; W.L0[nb] = 1; W.K[nb] = 0; W.C[nb] = 0; W.T[nb] = 0n;
      for (let k = 0; k < 6; k++) W.P[N3B + k] = W.V[N3B + k] = W.F[N3B + k] = 0; W.P[N3B + 3] = 1; }
  }
  const N3B = n * 3, BEAM_SIMD_ON = !(P_.beamSimd === false);   // (params.beamSimd false: the plain loop, a gate's control)
  let bmW = null, bmWF = null; const bmG = new Float64Array(n * 3);   // (bmG: the guard's copy of f, the plain loop's)
  function guardFail() { bmFlat = false; armG = false; armed = true; DMG.armedN++; DMG.guardN++; return false; }   // WS-681 GUARD: careful from this substep
  function guardOk(S) {
    for (let i = 0, j = 0; i < nb; i++, j += 3) {
      if (graceG && gearB[i]) continue;
      const Fs = bmN[j+1] * (S[i] - bmN[j]);
      if (Fs < 0 && bmT[i] === 1) continue;   // a slack wire: beamYield takes nothing from it (its first return), so nor does the guard (the Cub's tail wires, 28 Dec)
      if (Fs > FY[i] || -Fs > FC[i]) return false;
    }
    return true;
  }
  function beamPassFlat() {
    if (bmW !== null) {
      bmW.P.set(p); bmW.V.set(v); bmW.F.set(f);
      if (bmW.run(nb) === 1) {
        if (armG && !guardOk(bmW.S)) return guardFail();   // (nothing published: f is the substep's own)
        f.set(bmWF);   // (PHYS-FAST: the forces back in one block copy - the same numbers - not a loop of N3B)
        if (subOut) { const S = bmW.S; for (let i = 0; i < nb; i++) bmS[i] = S[i]; }
        return true;
      }
    }
    if (armG) bmG.set(f);
    for (let i = 0, j = 0; i < nb; i++, j += 3) {
      const a = bmA[i], b = bmB[i];
      let dx = p[b] - p[a], dy = p[b+1] - p[a+1], dz = p[b+2] - p[a+2];
      const ax = Math.abs(dx), ay = Math.abs(dy), az = Math.abs(dz);
      let M = ax > ay ? ax : ay; if (az > M) M = az;
      let L;
      if (M > 0 && M < Infinity && ax === ax && ay === ay && az === az) {
        const x = ax / M, y = ay / M, z = az / M, q0 = x * x, q1 = y * y, s1 = q0 + q1;
        L = Math.sqrt(s1 + (z * z - ((s1 - q0) - q1))) * M || 1e-9;
      } else L = hyp3(dx, dy, dz) || 1e-9;
      dx /= L; dy /= L; dz /= L;
      const va = v[a], va1 = v[a+1], va2 = v[a+2];
      const vrel = (v[b] - va) * dx + (v[b+1] - va1) * dy + (v[b+2] - va2) * dz, L0 = bmN[j];
      bmS[i] = L;
      const Fb = (bmT[i] === 1 && L <= L0) ? 0 : bmN[j+1] * (L - L0) + bmN[j+2] * vrel;
      const fx = Fb * dx, fy = Fb * dy, fz = Fb * dz;
      f[a] += fx; f[a+1] += fy; f[a+2] += fz;
      f[b] -= fx; f[b+1] -= fy; f[b+2] -= fz;
    }
    if (armG && !guardOk(bmS)) { f.set(bmG); return guardFail(); }   // (the plain loop's lengths: bmS, every substep)
    return true;
  }
  function beamStrains() { for (let i = 0; i < nb; i++) { const b = beams[i]; b.strain = (bmS[i] - b.L0) / b.L0 * b.sK; } }
  // AEROSTEP (the user, 22 Dec, on the EliteBook's physics: "sounds tempting. The only thing I wanna avoid is a significantly
  // different flight behaviour between workshop and world... If you think differences are minor over the small circuit, then OK"):
  // THE AIR'S FORCES ARE WORKED OUT EVERY AERO_K-TH SUBSTEP, and held for the substeps between. The substeps are as many as the
  // STRUCTURE asks (its stiffest member's stability bound, 4500 a second on the Cub); the air changes on the aeroplane's own time -
  // a gust, a pitch, a roll - tens of milliseconds, so 1500 evaluations a second still sample it twenty times over its quickest
  // motion. The aero pass was a third of the step. ONE MODEL FOR EVERYONE: the Lab and the full game, on every machine (never a
  // weak-PC mode - the difference the user forbids). What is held is the pass's force on each node (the weight is not: it is
  // written fresh every substep, the fuel burning); the pass keeps no clock of its own (no dt inside), so nothing integrates
  // wrongly between. AERO_K 1 is the old stepping, every bit (the build's params.aeroStep, else the page's dev ?aerostep=1|3,
  // FLYDIY_AEROSTEP - the worker's from its init -, else AEROSTEP_DEFAULT)
  const AEROSTEP_DEFAULT = 3;
  const AERO_K = Math.max(1, Math.min(6, (P_.aeroStep ?? (typeof FLYDIY_AEROSTEP === 'number' ? FLYDIY_AEROSTEP : AEROSTEP_DEFAULT)) | 0));
  const fAero = AERO_K > 1 ? new Float64Array(n * 3) : null;
  let aeroPh = 0;   // the substep's place in its group of AERO_K (0: the pass runs), back to 0 at every frame's start (step)
  // AEROSTEP-RO (GATE AUDIO, REDS 22 Dec): the readouts aeroPass writes only on the frame's last substep (subOut) were never
  // written when that substep held the air (out.oatC undefined). The frame's LAST PASS writes them instead: subLeft (the
  // substeps left in the frame, this one counted, set by step's loops) <= AERO_K at a pass means no pass follows in the frame.
  // Readouts only (nothing in a substep reads them): the forces and every hash unchanged.
  let roPass = false, subLeft = 1;
  // AEROSTEP-GROUND (A0 22 Dec, GATE SKISARDENT: the PC-6 could not taxi out in powder on K 3 - the propwash on the tail at a
  // crawl is what a held pass under-samples): ON THE GROUND OR THE WATER THE AIR IS WORKED OUT EVERY SUBSTEP, as before
  // AEROSTEP. A frame after one where any node was within 3 cm of the ground (gTouch, the ground pass; wheelsOnGround's margin) or a float was wet: K 1;
  // in the air at AERO_K, where the saving is. And under AERO_VLOW of airspeed, wherever: a sim is set down from a few cm
  // (its first frames fall, nothing pressing), a crawl hops, a roll's first metres bounce - all K 1 (measured: the Cub's
  // reset fell for 2 frames at K 3, and every take-off hash after it moved). The first frame counts as touching. A run that
  // stays on the ground is K 1 to the bit (a taxi, a take-off roll up to the lift-off, a landing from its touchdown frame on).
  const AERO_VLOW = 15;   // m/s, the out.V the last pass wrote (under any of our aeroplanes' stall)
  let gTouch = true, kF = AERO_K;
  // PHYS2 (Perf Lead 23 Dec): the step's sweeps that change no number (substep below); FLYDIY_PHYS2 false (the page's ?phys2=0,
  // the worker's through its init) flies the old sweeps - the HP's A/B on one page
  const PHYS2_ON = !(typeof FLYDIY_PHYS2 === 'boolean' && FLYDIY_PHYS2 === false);
  function substep(dt) {
    // PHYS2 (Perf Lead 23 Dec, the Cub's real time on the HP): A HELD SUBSTEP SETS ITS FORCES IN ONE SWEEP - the weight and the
    // held air, the same two operations on each number as the zeroing sweep and the add sweep did ((0 + a), (G m + a), (0 + a);
    // `0 + a` written out: it is +0 for a = -0, as the old add made it), so every bit is the old two sweeps'
    if (kF !== 1 && aeroPh !== 0 && PHYS2_ON) {
      for (let i = 0, i3 = 0; i < n; i++, i3 += 3) { f[i3] = 0 + fAero[i3]; f[i3+1] = G*m[i] + fAero[i3+1]; f[i3+2] = 0 + fAero[i3+2]; }
      if (++aeroPh === AERO_K) aeroPh = 0;
    } else {
    for (let i = 0; i < n; i++) { f[i*3]=0; f[i*3+1]=G*m[i]; f[i*3+2]=0; }
    if (kF === 1) aeroPass(false);
    else {
      if (aeroPh === 0) { roPass = subLeft <= AERO_K; aeroPass(false); roPass = false; for (let i = 0, i3 = 0; i < n; i++, i3 += 3) { fAero[i3] = f[i3]; fAero[i3+1] = f[i3+1] - G*m[i]; fAero[i3+2] = f[i3+2]; } }
      else for (let i = 0, i3 = 0; i < n; i++, i3 += 3) { f[i3] += fAero[i3]; f[i3+1] += fAero[i3+1]; f[i3+2] += fAero[i3+2]; }   // (PHYS2 off: the old add sweep)
      if (++aeroPh === AERO_K) aeroPh = 0;
    }
    }
    // G1470: debris (every member broken) keeps its weight and nothing of the air's
    if (DMG.orphans.length) for (const i of DMG.orphans) { f[i*3] = 0; f[i*3+1] = G*m[i]; f[i*3+2] = 0; }
    if (out.trq) out.trqAero = trqOf();
    if (!(bmFlat && beamPassFlat()))
    for (let bi = 0; bi < nb; bi++) {
      const b = beams[bi];
      const a3=b.a*3, b3=b.b*3;
      let dx=p[b3]-p[a3], dy=p[b3+1]-p[a3+1], dz=p[b3+2]-p[a3+2];
      const L = hyp3(dx, dy, dz) || 1e-9;
      dx/=L; dy/=L; dz/=L;
      // G1470: past its yield the member takes a set (beamYield moves L0), past its ultimate it breaks (k, c -> 0)
      if (armed && !(graceG && gearB[bi])) { const Fs = b.k * (L - b.L0); if (Fs > FY[bi] || -Fs > FC[bi]) beamYield(bi, L, Fs); }
      const vrel = (v[b3]-v[a3])*dx + (v[b3+1]-v[a3+1])*dy + (v[b3+2]-v[a3+2])*dz;
      b.strain = (L - b.L0) / b.L0 * b.sK;
      // G185: a WIRE carries tension only — slack, it is not there (no
      // spring, and no damper either: a slack cable damps nothing)
      const Fb = (b.tens && L <= b.L0) ? 0 : b.k * (L - b.L0) + b.c * vrel;
      f[a3]+=Fb*dx; f[a3+1]+=Fb*dy; f[a3+2]+=Fb*dz;
      f[b3]-=Fb*dx; f[b3+1]-=Fb*dy; f[b3+2]-=Fb*dz;
    }
    if (OLEO !== null) oleoPass(dt);                 // WILGA-GEAR: the trailing-link legs' struts
    if (TELE !== null) telePass(dt);                 // PC6-OLEO: the telescopic tail strut
    if (postLive) {                                  // G1898.4: one compare a substep for both (none: nothing to do)
      if (nFlr) { floorPass(); if (tetherTorn) { tetherTorn = 0; if (TTQ.length) tetherGroups(); compEvent(); } }   // G1813: the kinked members' floors (G4103: a tether torn - the pieces again)
      if (nTieL) tiePass();                          // G2040 (DMG-FABRIC): the covering's ties
      if (nSup && (armB || DMG.breaks)) suppPass(); // G1822: the SUPPORT limiters (WS-681 GUARD: on the old rule's frames)
    }
    // ground: wheels roll, everything else scrapes. Terrain-aware.
    const gH = world ? world.terrainH : null;
    // WS-076: the drawn fork of a tail wheel OFF the ground (twLine runs only on a contact) is its arm's, the springs'
    // (a readout: out.twAng only - the drawing reads it in every state, app.js twDrawnAng)
    if (TWL !== null) for (let q = 0; q < (TW2 >= 0 ? 2 : 1); q++) {
      if (TWL.on[q] === 0 && TWL.st[q] === 0 && TWL.rl[q] === 0) out.twAng[q] = (STEER_NEW ? twEff : P_.twSteer) * ctl.dr;
      TWL.on[q] = 0;
    }
    for (let i = 0; i < n; i++) {
      const i3 = i*3;
      let gy, tcE = 0, kE = -1, cam = false;
      if (coneLive) {
        const dx = p[i3] - gcx[i], dz = p[i3+2] - gcz[i];
        const c = p[i3+1] - rC[i] - gcy[i] - GROUND_CONE_EPS;
        if (c > 0 && c * c > coneS2 * (dx * dx + dz * dz)) { out.gndSkipped++; if (SKI !== null && SKI.of[i] >= 0) skiAir(SKI.C[SKI.of[i]]); continue; }
        gy = gH(p[i3], p[i3+2]); gcx[i] = p[i3]; gcz[i] = p[i3+2]; gcy[i] = gy; out.gndSampled++;
      } else if (hbLive && (SKI === null || SKI.of[i] < 0) && (!envLive || ENVK[i] < 0 || ENVL[ENVK[i]] === 0) && p[i3] >= hbX0 && p[i3] <= hbX1 && p[i3+2] >= hbZ0 && p[i3+2] <= hbZ1 && p[i3+1] - rC[i] > (hbGrid ? hbCell(p[i3], p[i3+2]) : hbH)) {
        out.gndSkipped++; if (SKI !== null && SKI.of[i] >= 0) skiAir(SKI.C[SKI.of[i]]); continue;
      } else { gy = gH ? gH(p[i3], p[i3+2]) : 0; if (hbLive) out.gndSampled++; }
      if (envLive && (kE = ENVK[i]) >= 0 && ENVL[kE]) {   // ROUGH GROUND: the tandem cam off the frame's profile
        const o = kE * 7, lf = ENVO[o+6];
        const a = (p[i3] - ENVO[o]) * ENVO[o+2] + (p[i3+2] - ENVO[o+1]) * ENVO[o+3] - ENVO[o+4];   // the axle along the profile
        const hF = envCam(kE, a + 0.5 * lf, rC[i]), hR = envCam(kE, a - 0.5 * lf, rC[i]);
        gy = 0.5 * (hF + hR); out.envW++; cam = true;
        tcE = (hF - hR) / lf; if (tcE > ENV_TC) tcE = ENV_TC; else if (tcE < -ENV_TC) tcE = -ENV_TC;
      }
      // SKIS: a ski node's elements meet the ground by their own law; what comes back is the tyre's share for the wheel pass
      let FnT = null;
      if (SKI !== null && SKI.of[i] >= 0) { FnT = skiGround(SKI.C[SKI.of[i]], i, i3, gy, dt); if (!(FnT > 0)) continue; }
      else skiSoft = false;
      const pen = FnT !== null ? 1 : gy + (GR !== null && GW[i] ? rC[i] - GR.lift * GH[i] : rC[i]) - p[i3+1];   // RETRACT-1: the plane rises with the wheel
      if (pen > -0.03) gTouch = true;                // AEROSTEP-GROUND: on the ground this frame (wheelsOnGround's 3 cm)
      if (pen <= 0) continue;
      if (NOSE_G[i]) noseGnd |= NOSE_G[i];           // G1470: the nose on the ground - the prop has struck it (LAZAIR-TWIN: whose)
      // TOW-LAUNCH: the terrain's normal (n = (-gx, 1, -gz)/|.|); exactly flat -> the old lines, bit for bit
      let snx = 0, sny = 1, snz = 0;
      if (gH && FnT === null) {   // (a ski node: its own law, master's - SKIS)
        const cdx = p[i3] - snCx[i], cdz = p[i3+2] - snCz[i];
        if (snCf[i] !== snFrame || cdx * cdx + cdz * cdz > GROUND_SLOPE_RE2) {   // the frame's first contact, or the node ran on
          let sgx, sgz;
          if (cam) {
            // (MASTER-GREEN 23 Nov, GATE ROUGHWHEEL; GREEN-5 28 Nov) ON THE ROUGH GROUND'S TANDEM CAM gy is the cams' mean over
            // the footprint, not the ground under the node, so the difference reads terrainH there; the stone's push on a
            // slope (the tangent branch below) is measured against this read. SLOPE-FIX's centred read on the cam made the
            // two count the stone twice - the 0.15 m wheel STOPPED at the 20 cm stone it must cross (ROUGHWHEEL B); with
            // this read ROUGHWHEEL, SLOPE (row 1 -1.3 %) and MICRO pass. Off the cam: SLOPE-FIX's read, unchanged
            const g0 = gH(p[i3], p[i3+2]);
            sgx = (gH(p[i3] + GROUND_SLOPE_D, p[i3+2]) - g0) / GROUND_SLOPE_D; sgz = (gH(p[i3], p[i3+2] + GROUND_SLOPE_D) - g0) / GROUND_SLOPE_D;
          } else {
            let fx = -xAft[0], fz = -xAft[2]; const fl = Math.hypot(fx, fz);   // SLOPE-FIX: the aeroplane's horizontal forward (a vertical nose: world x)
            if (fl > 1e-6) { fx /= fl; fz /= fl; } else { fx = 1; fz = 0; }
            const px = p[i3], pz = p[i3+2], D2 = 2 * GROUND_SLOPE_D;
            const gF = (gH(px + fx * GROUND_SLOPE_D, pz + fz * GROUND_SLOPE_D) - gH(px - fx * GROUND_SLOPE_D, pz - fz * GROUND_SLOPE_D)) / D2;
            const gR = (gH(px - fz * GROUND_SLOPE_D, pz + fx * GROUND_SLOPE_D) - gH(px + fz * GROUND_SLOPE_D, pz - fx * GROUND_SLOPE_D)) / D2;   // right = (-fz, fx)
            sgx = gF * fx - gR * fz; sgz = gF * fz + gR * fx;
          }
          if (sgx !== 0 || sgz !== 0) { sny = 1 / Math.sqrt(sgx * sgx + sgz * sgz + 1); snx = -sgx * sny; snz = -sgz * sny; }
          snCf[i] = snFrame; snCx[i] = p[i3]; snCz[i] = p[i3+2]; snCn[i3] = snx; snCn[i3+1] = sny; snCn[i3+2] = snz;
        } else { snx = snCn[i3]; sny = snCn[i3+1]; snz = snCn[i3+2]; }
      }
      const flat = sny === 1;
      let Fn = FnT !== null ? FnT : KGn[i] * pen - CGn[i] * v[i3+1];
      if (!flat) Fn = KGn[i] * pen - CGn[i] * (v[i3] * snx + v[i3+1] * sny + v[i3+2] * snz);   // the damper on the normal velocity
      if (out.gndDump) out.gndPitch -= (p[i3] - out.gndCgx) * Fn;

      if (Fn < 0) Fn = 0;
      if (flat) {
      f[i3+1] += Fn;
      if (tcE !== 0) { f[i3] -= Fn * tcE * ENVO[kE*7+2]; f[i3+2] -= Fn * tcE * ENVO[kE*7+3]; }   // ROUGH GROUND: the stone pushes back by its angle
      cIy += Fn * dt;                                // G1470: the contact impulse (the impact's g, below)
      } else {
        f[i3] += Fn * snx; f[i3+1] += Fn * sny; f[i3+2] += Fn * snz;
        cIx += Fn * snx * dt; cIy += Fn * sny * dt; cIz += Fn * snz * dt;
        // (MASTER-GREEN 23 Nov, GATE ROUGHWHEEL) ROUGH GROUND on a slope: the stone still pushes back - by the part of the cams'
        // slope along u that the ground's own grade there (read off the normal) does not already give
        if (tcE !== 0) { const ux = ENVO[kE*7+2], uz = ENVO[kE*7+3], gU = -(snx * ux + snz * uz) / sny, d = tcE - gU;
          f[i3] -= Fn * d * ux; f[i3+2] -= Fn * d * uz; }
      }
      const isMain = def.refs.mains.includes(i), isTW = i === TW1 || (TW2 >= 0 && i === TW2);
      const twQ = isTW && i === TW2 ? 1 : 0;   // G3800: which tail contact (a twin boom's two)
      if (XWK[i] !== 0 || ((isMain || (isTW && TWM !== 4)) && (GR === null || (isTW && RET.fixedTw) || GR.pos > 0.98 || (RSEMI && GR.pos < 0.02)))) {   // (LAZAIR: the V tips' extra wheels roll whatever the gear's travel)   // RETRACT-1: a wheel rolls down and locked (G1: or up on a partial gear); else it scrapes
        // rolling dir = horizontal forward, tailwheel steered by rudder
        let hx = -xAft[0], hz = -xAft[2];
        if (isTW) {
          // measured: matches nose-left convention (G3800: a taildragger's tail contact flies its law, twLine)
          const s = TWL ? twLine(twQ, i3, hx, hz, (STEER_NEW ? twEff : P_.twSteer) * ctl.dr, Fn, iCnT > 0 ? 1 / iCnT : TYRE_CN.tailwheel, dt) : (STEER_NEW ? twEff : P_.twSteer) * ctl.dr;
          const cs = CORE_MATH.cos(s), sn_ = CORE_MATH.sin(s);
          const nx = hx*cs - hz*sn_, nz = hx*sn_ + hz*cs;
          hx = nx; hz = nz;
        }
        const hL = hyp2(hx, hz) || 1e-9; hx/=hL; hz/=hL;
        let lx = -hz, lz = hx, hy = 0, ly = 0;
        if (!flat) {                                 // TOW-LAUNCH: the heading laid into the tangent plane, the lateral t x n
          const hn = hx * snx + hz * snz; let tx = hx - hn * snx, ty = -hn * sny, tz = hz - hn * snz;
          const tL = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1e-9; tx /= tL; ty /= tL; tz /= tL;
          hx = tx; hy = ty; hz = tz;
          lx = ty * snz - tz * sny; ly = tz * snx - tx * snz; lz = tx * sny - ty * snx;
        }
        const vr_ = flat ? v[i3]*hx + v[i3+2]*hz : v[i3]*hx + v[i3+1]*hy + v[i3+2]*hz;
        const vl = flat ? v[i3]*lx + v[i3+2]*lz : v[i3]*lx + v[i3+1]*ly + v[i3+2]*lz;
        // G115: the wheel asks WHAT IT IS ROLLING ON. `world.surface` is the
        // biome classifier with the aerodrome strips folded in (measured: 5
        // at Morford's pavement, 0 at HOME); classes without a row read the
        // grass row, which equals the classic constants — so HOME, the
        // calibration datum, is unchanged to the last bit.
        const sc = world && world.surface ? world.surface(p[i3], p[i3+2]) : -1;
        const su = sc !== -1 ? (GROUND_SURF[sc] || GROUND_DEF) : GROUND_DEF;
        // G1938: the differential brake, per main (its side of the built pose); brakeD 0 is the old line exactly
        const bkI = !isMain ? 0 : ctl.brakeD ? Math.max(0, Math.min(1, ctl.brake + (def.nodes[i].p[2] > 1e-6 ? 1 : def.nodes[i].p[2] < -1e-6 ? -1 : 0) * ctl.brakeD)) : ctl.brake;   // (MONOWHEEL: a centreline wheel has no side)
        // THE BRAKES' HOLD (GEN_BRAKES): a main's braking friction is the surface's or what its brake can hold at this load,
        // the lesser; no `brakeN` (every build without brakes chosen) is the surface's, the old line exactly
        let muR = su[0] + (isMain ? bkI * (P_.brakeN ? Math.min(su[1], P_.brakeN / Math.max(Fn, 1)) : su[1]) : 0);
        // SNOW-MUD: A SOFT LAYER (GROUND_SOFT, the codes past the hard ones) - the tyre sinks by its load over its footprint
        // and pays the trench it compacts (groundSinkWheel: Bekker's rigid wheel, the tyre flattening at its own pressure,
        // never deeper than the layer), added to the rolling coefficient as F / N. On every hard surface: this compare only
        if (sc >= SOFT_MIN && Fn > 0 && !skiSoft) {      // (SKIS: a ski node's tyre sank in its own rut, its plough paid there)
          const SO = GROUND_SOFT[sc];
          if (SO !== undefined) {
            if (SKW[i] === 0) softWheel(i, isMain);
            let Fs = groundSinkWheel(SO, Fn, SKW[i], SKDIA[i], SKA[i]);
            if (SO.bull) Fs += groundBullWheel(SO, GROUND_SINK.z, SKW[i], SKDIA[i], vr_);   // DEEP SNOW: the snow shoved ahead
            muR += Fs / Fn;
            if (!softLive) { out.softZ = 0; out.softF = 0; SOFTW[0] = SOFTW[1] = SOFTW[2] = SOFTW[3] = 0; out.softW = SOFTW; softLive = true; }
            if (GROUND_SINK.z > out.softZ) out.softZ = GROUND_SINK.z;
            out.softF += Fs;
            const sl = SKSLOT[i]; if (sl >= 0 && GROUND_SINK.z > SOFTW[sl]) SOFTW[sl] = GROUND_SINK.z;
          }
        }
        // G121.3: BELOW WALKING PACE THE COEFFICIENT IS A DAMPER, NOT A
        // RESISTANCE. The 0.2 m/s regularization means the sub-0.2 regime
        // was never physical rolling — and it turned out to be load-bearing
        // as the PLACEMENT-BOUNCE damper: at Morford the fleet's Cub, given
        // pavement's 0.02 in that regime, kept 2.5x less rock damping than
        // the grass the settle was calibrated on and flipped onto its back
        // in 1.7 s, parked, on flat ground (measured; XCTY3 caught it). So
        // the creep regime damps at least at the grass datum on EVERY
        // surface — bit-identical at HOME, where muR == CRR — and the true
        // surface coefficient applies from 0.2 m/s up, which is where the
        // takeoff run, the brakes and the surface honesty actually live.
        // 0.5 m/s, not the 0.2 regularization floor: the placement-bounce
        // ROCKING measured 0.1-0.3 m/s fore-aft at the wheels, just above
        // 0.2 — the band must cover the whole settle/rock regime. Costs a
        // paved takeoff under a metre (it passes 0.5 m/s in the first
        // second); HOME remains bit-identical (muR == CRR there).
        const muRe = Math.abs(vr_) < 0.5 ? Math.max(muR, CRR) : muR;
        const kR = Math.min(muRe * Fn / Math.max(Math.abs(vr_), 0.2), m[i]/dt);
        // G1844 (DMG-TYRE): THE SIDE FORCE OF A ROLLING TYRE IS ITS SLIP ANGLE'S. It was Coulomb regularised at
        // 0.02 m/s at every speed: at 14 m/s a slip of 0.08 deg already took the full mu N, so every tyre was a
        // bang-bang switch - no cornering stiffness, no yaw damping proportional to the yaw rate, and the steered
        // third wheel all-or-nothing - and the hidden 2 s angular damper (G1885 took it out) was the ground's
        // only rate-proportional yaw resistance. Now F = C_alpha tan(alpha) = cN N |vl| / |vr|, linear, until it
        // reaches the same Coulomb limit mu N; C_alpha = cN N (TYRE_CN, per unit load). As a coefficient on vl
        // that is mu N / max(|vl|, |vr| mu / cN): the regularising speed grows with the rolling speed. Below
        // 0.02 cN / mu (0.2 m/s on a standard tyre on grass) the old 0.02 m/s floor wins and the wheel holds as
        // it always held, bit for bit (no jitter parked: the at-rest law is the old one).
        // (G3800: the steerable wheel's link flies RIGID, as the linked wheel always did - its springs' give is the drawn
        // fork's only, TWL.k: flown in series with the tyre (1/C_eff = 1/C_alpha + trail/k), a give of 0.06 rad at full grip
        // tightened the Jodel's taxi turn at 0.2 of rudder from 31.8 to 25.1 m (GATE DMGTYRE: x0.62 of the old law) and the
        // arc's breakout does not need it)
        const kL = XWK[i] === 2 ? 0 : Math.min(su[2] * Fn / Math.max(Math.abs(vl), 0.02, Math.abs(vr_) * su[2] * (isTW ? iCnT : iCnM)), m[i]/dt);   // (LAZAIR: a castoring extra wheel takes no side force)
        if (flat) {
        if (isTW && TWL) TWL.F[twQ] = kL * vl;                          // the side force (the fork's springs read it next substep)
        f[i3]   -= kR*vr_*hx + kL*vl*lx;
        f[i3+2] -= kR*vr_*hz + kL*vl*lz;
        } else {
          // TOW-LAUNCH: the friction in the tangent plane; under 0.2 m/s the wheel holds the tilt's pull (-Fn t.y, -Fn l.y)
          // up to its Coulomb limit (THE HOLD, above): the creep regime's damper alone would walk a parked aeroplane downhill
          let Fr = -kR * vr_, Fl = -kL * vl;
          if (Math.abs(vr_) < 0.2) {
            const lr = muRe * Fn, ll = su[2] * Fn;
            const ft = f[i3] * hx + f[i3+1] * hy + f[i3+2] * hz, fl = f[i3] * lx + f[i3+1] * ly + f[i3+2] * lz;
            Fr = Math.max(-lr, Math.min(lr, Fr - ft)); Fl = Math.max(-ll, Math.min(ll, Fl - fl));
          }
          if (isTW && TWL) TWL.F[twQ] = -Fl;
          f[i3] += Fr * hx + Fl * lx; f[i3+1] += Fr * hy + Fl * ly; f[i3+2] += Fr * hz + Fl * lz;
        }
      } else if (isTW || SKD[i]) {
        // G3800: THE TAIL SKID (twMode 4) - and TIP-SKID's wingtip shoes, the same law - a steel shoe sliding, Coulomb in every direction at its surface's mu
        // (TW_SKID_MU), regularised at 0.02 m/s so it holds parked as a wheel's creep does; no rolling, no steering
        const sk = TW_SKID_MU[world && world.surface ? world.surface(p[i3], p[i3+2]) : 0];
        if (flat) {
        const vx = v[i3], vz = v[i3+2], sp = hyp2(vx, vz);
        const kf = Math.min((sk == null ? TW_SKID_MU[0] : sk) * Fn / Math.max(sp, 0.02), m[i]/dt);
        f[i3] -= kf * vx; f[i3+2] -= kf * vz;
        } else {                                     // TOW-LAUNCH: the shoe slides in the tangent plane
          const vn = v[i3] * snx + v[i3+1] * sny + v[i3+2] * snz, vx = v[i3] - vn * snx, vy = v[i3+1] - vn * sny, vz = v[i3+2] - vn * snz;
          const kf = Math.min((sk == null ? TW_SKID_MU[0] : sk) * Fn / Math.max(Math.sqrt(vx * vx + vy * vy + vz * vz), 0.02), m[i]/dt);
          f[i3] -= kf * vx; f[i3+1] -= kf * vy; f[i3+2] -= kf * vz;
        }
      } else {
        let vx=v[i3], vz=v[i3+2], vy = 0, vc = v[i3+1];
        if (!flat) { const vn = vx * snx + v[i3+1] * sny + vz * snz; vc = vn; vx -= vn * snx; vy = v[i3+1] - vn * sny; vz -= vn * snz; }   // TOW-LAUNCH: the slide in the tangent plane
        const sp = flat ? hyp2(vx, vz) : Math.sqrt(vx * vx + vy * vy + vz * vz);
        if (ARM_OLD || sp > SCR_SLIDE || vc < -SCR_CLOSE) scrape = true;   // G1470: something other than a wheel on the ground arms the yield (WS-681: while it slides or closes)
        if (sp > 1e-6) {
          const kf = Math.min(0.8 * Fn / sp, m[i]/dt);
          f[i3] -= kf*vx; f[i3+2] -= kf*vz;
          if (!flat) { f[i3+1] -= kf * vy; cIy -= kf * vy * dt; }
          cIx -= kf * vx * dt; cIz -= kf * vz * dt;
          if (SCR !== null) scarHit(SCR, i, p[i3], p[i3+2], Fn, v[i3+1], kf * sp * sp, dt);   // G2357: the contact, read (DMG-SCAR)
          if (PODS !== null && PODS[i] >= 0) { const P4 = DMG.pod, k = PODS[i]; P4.slide[k] += sp * dt; P4.work[k] += kf * sp * sp * dt; P4.n++;
            if (Fn > P4.fnPeak[k]) P4.fnPeak[k] = Fn; if (P4.tFirst < 0) P4.tFirst = simT; }   // G3463: the pod's scrape, read
          if (DMG_ON && sp > 0.05) scuffAdd(i, kf * sp * sp * dt, vx / sp, 0, vz / sp, 0, -1, 0,   // G2001: the slide's work
            SCUFF_SOFT[world && world.surface ? world.surface(p[i3], p[i3+2]) : 0] === 1);
        } else if (SCR !== null) scarHit(SCR, i, p[i3], p[i3+2], Fn, v[i3+1], 0, dt);
      }
    }
    // THE WATER (H1): every wet panel of every float, onto the frame
    const wIn = DMG_ON && (HY || wetOn()) ? waterSum0() : false;   // G1470: the water's push, for the impact's g
    if (HY && world) out.hydroWet = HYDRO.hydroSolverPass(HY, world, f, simT, dt, ctl);
    if (HY && AW_ON && world && typeof world.waterH === 'function') amphWheelWater(dt);   // GEAR-LEVER: the amphibian's tyres
    else if (wetArm) { out.hydroWet = HYDRO.wetSolverPass(WB, world, f, simT, dt); out.wetDrag = WB.drag; out.wetBuoy = WB.buoy; out.wetFlood = WB.flood; }
    if (wIn) waterSum1(dt);
    // tree collisions: cheap cylinder push-out, only when low and near trees
    if (world) {
      const cgx = p[0], cgz = p[2];   // any chassis node as coarse anchor
      // HEIGHT OVER THE GROUND, NOT ALTITUDE (G1112, TREES-NEAR): `p[1] < 24` was the analytic world's, whose field
      // is at y = 0. Jolene's HOME stands at 31.7 m, so no tree was ever tested there - and of the island's collidable
      // woodland only the 23 % rooted under 24 m could be reached at all, and only from under 24 m of altitude
      // (G1481: not where the viewer drew the forest fill in the woodland's place - world.woodSolid false)
      if (world.woodSolid !== false && p[1] - world.terrainH(cgx, cgz) < 24) {
        const near = world.treesNear(cgx, cgz, _treeScratch);
        if (near.length) for (let i = 0; i < n; i++) {
          const i3 = i*3;
          for (const ti of near) {
            const T = world.trees[ti];
            const dx = p[i3] - T.x, dz = p[i3+2] - T.z;
            const R = 0.7 * T.s + 0.12;
            const d2 = dx*dx + dz*dz;
            if (d2 > R*R) continue;
            if (p[i3+1] > T.h + 4.6 * T.s) continue;
            const d = Math.sqrt(d2) || 1e-6;
            const push = KTn[i] * (R - d) / d;
            f[i3] += push * dx - CTn[i] * v[i3];
            f[i3+2] += push * dz - CTn[i] * v[i3+2];
          }
        }
      }
      // THE TREES YOU SEE (G1330, TREE-HITBOX): every trunk the viewer draws - the forest fill, the woodland's clump
      // neighbours and its own trees above the cylinder above, the hand-placed and the premises' trees - registered on
      // the world (29_obstacles.js TREE_HITS) and gathered once a frame round the aeroplane (trunkFrame). Tested
      // against every BEAM, not the nodes: a 0.3-0.6 m trunk slips between two nodes of a wing (they stand up to
      // 0.8 m apart, a beam up to 4.9 m long), and the node test let a taxiing aeroplane through a trunk on its own
      // centreline. The beam's closest point to the trunk's axis (horizontal), inside the radius and between the foot
      // and the top, pushes both its ends out along the axis' normal by their share (1 - t, t), with the GROUND's spring
      // per node (KGn) and its damper on the velocity along the normal, the force never pulling (CGn): the woodland's softer KTn could not
      // hold a taxiing aeroplane inside a 0.3 m radius - the axis crossed the beam and pushed it on through
    }
    if (noseArm) nosePass(dt);                       // G2013 (DMG-NOSE): the crushable nose (an armed frame only)
    if (ENGLUMP !== null && (noseArm || DMG.crashed)) lumpPass(dt);   // ENGINE-LUMP: the crankcase a lump (armed / a crash only)
    if (_prN) trunkPass(dt);                         // G1883: its own function (the hot substep stays the base's size)
    // G1470: DEBRIS (a node every member of which broke - an engine torn off its mount) meets the trunks as a point:
    // with no beam left to test it would fly through the tree it was torn off on
    if (_tkN && DMG.orphans.length) for (const i of DMG.orphans) {
      const i3 = i * 3;
      for (let k = 0; k < _tkN; k++) {
        const o = k * 5, dx = p[i3] - _tk[o], dz = p[i3+2] - _tk[o+1], R = _tk[o+3] + r[i], d2 = dx*dx + dz*dz;
        if (d2 > R*R || p[i3+1] > _tk[o+4] || p[i3+1] < _tk[o+2] - 1) continue;
        const d = Math.sqrt(d2) || 1e-6, nx = dx / d, nz = dz / d, vn = v[i3] * nx + v[i3+2] * nz;
        const F = Math.max(0, KGn[i] * (R - d) - CGn[i] * vn);
        f[i3] += F * nx; f[i3+2] += F * nz; cIx += F * nx * dt; cIz += F * nz * dt;
      }
    }
    // THE OBSTACLES (G433): every solid thing the world registered (29_obstacles.js - houses, props,
    // cars, the parked aeroplanes, the settlements' boxes, the traffic), a column grid each; a node
    // inside one is pushed out along the shortest way (up, or sideways along the footprint's distance
    // field) by the trees' own spring and damper. Only when low enough to reach the tallest of them.
    // WS-193 (the Petrel climbed a seaplane float's flank and capsized): THE WAY OUT IS THE WAY IN. Each node keeps the
    // way it was last pushed (_obWay: 0 free, 1 up - riding a top, 2 down, 3 sideways); a node riding a top asks as one
    // from above (+Infinity), one pushed down as one from below, any other with its height on the previous substep
    // (p - v dt, the integrator's own step back): it goes up only if it came from above (29_obstacles penetration).
    // (No contact friction: a Coulomb 0.3 here was tried and cut, 8 Dec - the float rows pass without it, and GATE
    // OBSTACLE's wall row rebounded harder with it, 6.8 against master's 5.5 m/s: the way out alone is the fix)
    out.obst = 0;
    if (noseArm) for (let k = 0; k < NOSE.length; k++) out.obst += NZ.ob[k];   // WS-189: a nose on an obstacle (its engine's nodes are skipped below)
    if (_obstRecs.length) {
      if (_obWay.length < n) _obWay = new Uint8Array(n);
      for (let i = 0; i < n; i++) {
        const i3 = i*3, w = _obWay[i];
        const y0 = w === 1 ? Infinity : w === 2 ? -Infinity : p[i3+1] - v[i3+1] * dt;
        let way = 0;
        for (const r of _obstRecs) {
          if (!OBSTACLES.penetration(r, p[i3], p[i3+1], p[i3+2], _pen, y0)) continue;
          const px = _pen[0], py = _pen[1], pz = _pen[2], L = hyp3(px, py, pz) || 1e-6;
          const nx = px / L, ny = py / L, nz = pz / L;
          const vn = v[i3]*nx + v[i3+1]*ny + v[i3+2]*nz;               // the velocity into the thing, damped; the rest kept
          // WS-189: out through the SIDE as out of a trunk - the ground's spring on the depth behind the drawn face and its damper
          // both ways, never pulling (the woodland's KTn on the whole cell's way out, hardly damped, threw the aeroplane back at
          // three quarters of its speed). An engine's own nodes behind a nose on an obstacle are the nose's (noseIn's rule);
          // up and down, a top ridden, as they were - and all of it with the damage off (params.damage === false keeps its bits: with
          // no crush and no set the harder contact gave back 4.84 of 8 m/s, the old one 1.80)
          const side = ny < 0.5 && ny > -0.5;
          if (side && NOSE && NZ.node[i] && NZ.ob[NZ.node[i] - 1] && noseArm) { if (!way) way = 3; out.obst++; continue; }
          // (No crush give-back per node here, the trunk's TK_RU: tried 10 Dec - the wall row as it was, 2.93 against 2.91 m/s, and the
          // Petrel drifting beam-on into the float put a hull node 4 cm over its deck, GATE OBSTACLE 6)
          // (REDS 22-23 Dec, on the hp-test-3 cut, Deform's law: the side spring is PROGRESSIVE on the node's true depth d
          // (29_obstacles penPieces, rule 1): min(KGn, 2.5 KTn (1 + d / 0.10 m)). With KGn the Super Petrel drifting beam-on into
          // the float (GATE OBSTACLE 6) sat on a knife-edge: it rolls ~5 deg away from the float and its near chine passes over
          // the deck's edge - 0.06 m over at 1.5 m/s once engrows-1 (WS-425) lightened its Rotax 58 -> 52.7 kg, ok at 1.25 and
          // 1.75; no side push ever had an upward part (a traced probe). Soft at the first touch (what lets the hull settle off
          // the edge), KGn again a few cm in (what holds the nose out of the wall at a high throttle). Swept on the cut, drift
          // 1.0-2.0 m/s and the wall held at throttle 0.30-0.45 (claude/reds-ws189-probe, JOBs reds-ws189-v-1 .. -pd12):
          // the damper inward only, half CGn, a damper x1.5-2 and KTn x1.5-2 each failed a row at some drift; a FIXED cap
          // 2.25-3 KTn held every drift but let the nose too deep into the wall at 0.40-0.45 (2.5: 12.4 cm against KGn's 8.4).
          // The band, every row at every drift and throttle: d0 <= 5 cm = the chine over the deck at 1.5 m/s (KGn's knife-edge
          // again); 6.5, 8, 10 and 12 cm all hold; no upper edge found by 12 cm (its limit, a large d0, is the fixed 2.5 KTn
          // that fails the wall). 10 cm, the middle: the wall 2.51/5.87/7.33/8.53 cm at 0.30-0.45 (KGn 2.36/5.60/7.16/8.38),
          // the keel 7.0-11.2 cm into the float (KGn 6.6-10.9), the throw-back 2.22-3.54 m/s = KGn's, the lower-wing row 0.24 at
          // 1.0 m/s = KGn's. A light node whose 2.5 KTn (1 + d/d0) passes KGn keeps KGn itself)
          const fk = side && DMG_ON ? Math.max(0, Math.min(KGn[i], 2.5 * KTn[i] * (1 + _pen[3] / 0.10)) * _pen[3] - CGn[i] * vn) : KTn[i] * L - (vn < 0 ? CTn[i] * vn : 0);
          f[i3] += fk*nx; f[i3+1] += fk*ny; f[i3+2] += fk*nz;
          cIx += fk * nx * dt; cIy += fk * ny * dt; cIz += fk * nz * dt;
          if (ny > 0.5) way = 1; else if (ny < -0.5) { if (way !== 1) way = 2; } else if (!way) way = 3;
          out.obst++;
        }
        _obWay[i] = way;
      }
      _obLive = true;
    } else if (_obLive) { _obWay.fill(0); _obLive = false; }
    if (out.trq) out.trqTotal = trqOf();
    // integrate; damp only deformation (G1885: the velocity relative to the RIGID-BODY field, not to the mean)
    // G348: a fresh reset's clusters take their rest from THIS pose (placed)
    if (clusterFresh) { for (const C of clusters) clusterRest(C); clusterFresh = false; }
    integrate(dt);
    if (OLEO !== null) oleoStop();                   // WILGA-GEAR: a bottomed strut stops on steel
    if (TELE !== null) teleStop();                   // PC6-OLEO: ...and the tail's
    // G294 / G350: the tube holds its shape, and its twist; G1470: a cluster a member broke inside lets go, one a
    // member took a set inside holds its NEW shape (its rest re-taken here, after the substep that bent it)
    for (const C of clusters) { if (C.off) continue; shapeMatch(C, dt); twistHold(C, dt); }
    if (clDirty) { for (const C of clusters) if (C.dirty) { C.dirty = false; clusterRest(C); twistRest(C); } clDirty = false; }
    // altitude of CG (wheel-corrected later by caller if needed)
    // PHYS2: a readout nothing in a substep reads (the solver only writes it; a per-substep hook's frame has subOut on every
    // substep) - written on the substeps that write the readouts (subOut: every one but on a BEAM-FLAT frame, its last)
    if (subOut || !PHYS2_ON) {
    let cy = 0;
    for (let i = 0; i < n; i++) cy += p[i*3+1]*m[i];
    out.alt = cy/totalM;
    }
  }

  // THE ACTUAL WING (G610): this sim flies the true box until its next reset() - every softened beam back
  // to its true k and c, the step the true box needs as the default. The load test and GATE FLEX call it
  // (after their reset): "let the test test the actual wing". Returns the step.
  function trueBox() {
    for (const b of beams) if (b.kTrue != null && !b.broken) { b.k = b.kTrue; b.c = b.cTrue; b.sK = 1; }
    if (P_.substepsTrue) subN = P_.substepsTrue;
    return subN;
  }
  function step(dtFrame, sub = subN) {
    // WS-092: A STEP THAT CANNOT STEP SAYS SO. A substep count that is not a positive number (a NaN spring in the rule:
    // the Chinook STOL's strokeless tail oleo) ran zero substeps - nothing moved and nothing told: the same fault as a NaN
    // velocity now (stats().bad, the flight's 'sim-diverged'), the frame still returning as before
    if (!(sub > 0) && !VG.fault) VG.fault = { why: 'substeps', node: -1, v: NaN, t: simT };
    const dt = dtFrame / sub;
    if (STEER_NEW) { const cv = cgVel(); twEff = Math.sign(P_.twSteer || 0.5) * steerMax(def, Math.hypot(cv[0], cv[2])); }   // STEER-2 (new only)
    if (softLive) { out.softZ = 0; out.softF = 0; SOFTW[0] = SOFTW[1] = SOFTW[2] = SOFTW[3] = 0; softLive = false; }   // SNOW-MUD: the soft layer's readouts (out.softZ / softF) are the frame's
    if (GR !== null) gearStep(dtFrame);              // RETRACT-1: the gear moves once a frame
    if (SKI !== null) skiStep(dtFrame);              // SKIS: the wheel-ski's selector and the skis' pitch
    aicFresh = true;
    rigFresh = true;               // G1885: the frame's first substep sums the second moments
    snFrame = (snFrame + 1) & 0x3fffffff;   // TOW-LAUNCH: the contact normals are read afresh this frame
    // the cone's frame-start samples (a bound the world declares, else off)
    const S = coneOn && world ? world.slopeMax : undefined;
    coneLive = typeof S === 'number' && Number.isFinite(S) && S >= 0;
    out.gndSampled = 0; out.gndSkipped = 0; out.envW = 0; out.envN = 0;
    if (world && typeof world.roughAt === 'function') envFrame(world.roughAt, dtFrame);   // ROUGH GROUND: the wheels' profiles
    if (coneLive) {
      coneS2 = S * S;
      const gH = world.terrainH;
      for (let i = 0; i < n; i++) { gcx[i] = p[i*3]; gcz[i] = p[i*3+2]; gcy[i] = gH(p[i*3], p[i*3+2]); }
    }
    // the ceiling (above): only where the world's ground is the one it bounds
    const GM = coneOn && !coneLive && world ? world.groundMaxRect : null;
    hbLive = false;
    if (GM && GM.of === world.terrainH) {
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, v2 = 0;
      for (let i = 0; i < n; i++) {
        const x = p[i*3], z = p[i*3+2];
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z;
        const s2 = v[i*3]*v[i*3] + v[i*3+2]*v[i*3+2]; if (s2 > v2) v2 = s2;
      }
      const mg = 0.5 + 2 * Math.sqrt(v2) * dtFrame;
      hbX0 = x0 - mg; hbX1 = x1 + mg; hbZ0 = z0 - mg; hbZ1 = z1 + mg;
      const H = GM(hbX0, hbZ0, hbX1, hbZ1);
      // GROUND-CEIL (Astra's review, 26 Dec): a node within 3 cm OVER the ground still sets gTouch (the ground pass: pen > -0.03, the
      // next frame's aero cadence) - so the skip starts 3 cm over the ceiling: a skipped node is one the ground pass would have let go
      // without touching anything, the flight the no-skip flight's (FLYDIY_EXACT_GROUND=1) to the bit
      // (and never a ski node - a skipped ski was skiAir'd, its sink let go at once - nor a tyre riding the rough strip's cams: the
      //  cams read the profile up to 0.7 m round the axle, past the box's margin)
      if (Number.isFinite(H)) { hbH = H + GC_MARGIN + 1e-6; hbLive = true; }
    }
    // CEIL-GRID (above): the box cut into cells only where its one ceiling leaves more than a gear under it
    hbGrid = false;
    if (hbLive && CG_ON) {
      let under = 0;
      for (let i = 0; i < n; i++) if (!(p[i*3+1] - rC[i] > hbH)) under++;
      if (under > CG_MIN) {
        const w = hbX1 - hbX0, d = hbZ1 - hbZ0;
        hbKx = Math.min(CG_KMAX, Math.max(1, Math.ceil(w / CG_CELL))); hbKz = Math.min(CG_KMAX, Math.max(1, Math.ceil(d / CG_CELL)));
        if (hbKx * hbKz > 1) {
          hbCw = w / hbKx; hbCd = d / hbKz;
          for (let j = 0; j < hbKz; j++) for (let k = 0; k < hbKx; k++) {
            const ax = hbX0 + k * hbCw, bx = k === hbKx - 1 ? hbX1 : hbX0 + (k + 1) * hbCw;
            const az = hbZ0 + j * hbCd, bz = j === hbKz - 1 ? hbZ1 : hbZ0 + (j + 1) * hbCd;
            const Hc = GM(ax - CG_EPS, az - CG_EPS, bx + CG_EPS, bz + CG_EPS), hc = Hc + GC_MARGIN + 1e-6 - CG_MUT;
            hbG[j * hbKx + k] = Number.isFinite(Hc) && hc < hbH ? hc : hbH;
          }
          hbGrid = true;
        }
      }
    }
    out.gcCells = hbGrid ? hbKx * hbKz : 0;          // (CEIL-GRID: the frame's cells, 0 = the box's one ceiling - GATE GROUNDCEIL 10's reading)
    _fbOk = false; obstFrame(dtFrame);              // WS-768: the frame box is worked out afresh, on first use
    out.obstNear = _obNearN;                        // (WS-768: the obstacles in reach this frame, armFrame's _obNear; GATE OBSTARM counts it)
    trunkFrame(dtFrame);
    out.obstN = _obstRecs.length; out.tkPairs = _prN;   // (STAND-PROBE, WS-768: the frame's obstacles in reach and trunk pairs - either arms the damage layer; read by sim_host's probe)
    if (NOSE) noseFrame(dtFrame);                   // G2013 (DMG-NOSE)
    wetArmFrame(dtFrame);                           // G1384: the water's pass only on a frame that can reach it
    propWater();                                    // G2105: the disc in the water stops its engine
    armFrame();
    armB = armed || (ARM_GUARD && DMG_ON && (DMG.yields > 0 || DMG.dents > 0)); armG = false;   // WS-681 GUARD: the old rule's arming
    const occRec = OCC !== null && genOccArm(OCC, OCS, armB);   // G2373 (DMG-OCCUPANT): an armed frame's substeps are recorded
    postLive = (nPost > 0 || (nSup > 0 && (armB || DMG.breaks > 0))) ? 1 : 0;   // G1898.4 (G2040: nPost - the floors and the live cover ties)
    // G1840 (DMG-D3): the clusters' cuts are measured on every substep of an armed frame, and on the last of any other:
    // the members across them read from the substep's own starting state (the beam loop's), the cuts judged once its
    // projection has run, the parts that came off re-formed rigid - all out here, so substep() is the base's
    // G1898.10: no cut (always so with the layer off) - master's own loop, no per-substep flag
    // G1883 (DMG-WINDBREAK): an instrument's per-substep reader (sim.onSubstep) takes the second loop; unset, one compare a frame
    if (BEAM_FLAT && !armed && (FLAT_POST || !postLive) && subHook === null && (!occRec || armB) && sub > 0) { beamFlatten(); bmFlat = true; }   // BEAM-FLAT (WS-681 GUARD: the occupants' record reads p and v only)
    if (!armed && armB) { if (bmFlat) armG = true; else { armed = true; DMG.armedN++; } }   // WS-681 GUARD: no flat loop to guard - armed, as the old rule
    aeroPh = 0; subLeft = 1;   // AEROSTEP: every frame's first substep works the air out
    kF = (AERO_K === 1 || gTouch || !(out.V >= AERO_VLOW) || (HY && HY.wet > 0)) ? 1 : AERO_K; gTouch = false;   // AEROSTEP-GROUND
    if (nCut0 === 0 && subHook === null && !occRec) for (let s = 0; s < sub; s++) { subOut = !bmFlat || s === sub - 1; subLeft = sub - s; substep(dt); simT += dt; burn(dt); }
    else for (let s = 0; s < sub; s++) {
      clMs = nCut0 > 0 && (armB || s === sub - 1);
      subOut = !bmFlat || s === sub - 1; subLeft = sub - s;
      if (clMs) cutX();
      substep(dt);
      if (clMs) clCuts();
      if (clQ.length) clApply();
      simT += dt; burn(dt);
      if (occRec) genOccSub(OCC, OCS, p, v, dt, simT);
      if (subHook !== null) subHook(s, dt);
    }
    if (bmFlat) { bmFlat = false; beamStrains(); }
    if (softLive) out.softF /= sub;                  // SNOW-MUD FINISH: softF summed over the substeps -> the frame's mean drag (N)
    if (WDEF !== null) waterFrame(dtFrame);         // WATER TANKS: the dump valve, once a frame
    readPanel(dtFrame);
    dmgFrame(dtFrame);
    if (DRV) driveFrame(dtFrame);                   // G1826 (DMG-DRIVE)
    dmgOver();
    if (SCR !== null && (SCR.nt > 0 || SCR.ev.open || SCR.rest !== null)) scarFrame(SCR, p, m, world, simT, DMG, v);   // G2357 (DMG-SCAR); G2380: the wreck's rest
    if (occRec && genOccFrame(OCC, OCS, DMG, gF, simT, p, pieces)) DMG.occ = OCS.res;   // G2373: an event closed
  }

  // ONE THRUST MODEL, TWO READERS. 64_gen_build's design-time numbers — the
  // cruise speed off the power curve, thrCruise, the climb gradient, the
  // take-off roll integration — used to re-type `Tstatic - kV2 V^2` straight
  // off the registry. That was harmless while the air was a constant and became
  // a SECOND, quieter engine the moment it stopped being one: the sheet would
  // have gone on quoting sea-level thrust while the aeroplane flew on less.
  // `floor` is the caller's own — genTrim floors the bracket at 1 N so a ratio
  // cannot divide by zero, the take-off roll floors it at 0 — and it is passed
  // rather than chosen here so the two readers keep their own numbers exactly.
  // What air a PROBE is in, for the readers that have to convert between the
  // equivalent airspeeds the sheet is written in and the true ones the tunnel
  // prescribes. Cheap, and it keeps the conversion in one place.
  function probeAir() {
    const A = airOf(), sg = A.sigma(hProbe);
    return { air: A, h: hProbe, rho: A.rho(hProbe), sigma: sg,
             easK: Math.sqrt(sg), densityAlt: A.densityAlt(hProbe),
             oatC: A.T(hProbe) - 273.15, power: atmosPowerRatio(sg, ASP, FLAT, CRIT),
             aspiration: ASP };
  }

  function thrustAt(V, floor = 0, hAlt, rpmK) {
    const A = airOf(), sg = A.sigma(hAlt == null ? hProbe : hAlt);
    const PS = atmosPropScale(sg, ASP, FLAT, CRIT);
    // (PROPELLER n: each disc's, summed)
    if (PRX) { const rhoA = A.rho(hAlt == null ? hProbe : hAlt); let q = 0;
      for (const c of PRX) q += Math.max(floor, tcapK(c, V, rhoA, PS.kT, PS.kV, PS.power) * (c.CS ? 1 : tlimK(c, V, sg, PS.power, rpmK)));
      return q; }
    // (step 6: a governed propeller's is the disc's)
    if (PR_CS !== null) return Math.max(floor, csThrust(V, A.rho(hAlt == null ? hProbe : hAlt), PS.kT, PS.power)) * (def.params.nEngines || 1);
    // (step 3: at full throttle the redline holds the thrust past the propeller's redline speed; rpmK a lower limit)
    if (PR_V1 > 0) return Math.max(floor, (PR.Tstatic * PS.kT - PR.kV2 * PS.kV * V * V) * thrLimit(V, sg, PS.power, rpmK))
                          * (def.params.nEngines || 1);
    return Math.max(floor, PR.Tstatic * PS.kT - PR.kV2 * PS.kV * V * V)
           * (def.params.nEngines || 1);
  }

  // ---- wind tunnel: prescribe uniform velocity, measure aero force+moment ----
  // (G1830, DMG-D2a: `live` - the pass as the step makes it, the propeller's thrust and its wash over the tail and the
  // inner wing included; the certificate's flight cases read the node forces it leaves in f. Absent: as ever)
  // G2640 (DESIGN-TRUST): `omega` - a body RATE as well [wx, wy, wz] rad/s in
  // the sim's axes (x aft, y up, z left), about the mass centre: every node
  // flies vel + omega x (p - cg), so the bench's design check measures the
  // damping derivatives (roll Lp, yaw Nr, pitch Mq) and the cross terms (Lr,
  // Np) off the built aeroplane. Absent: the uniform probe, to the bit.
  function probe(vel, live, omega) {
    let ocx = 0, ocy = 0, ocz = 0;
    if (omega) {
      for (let i = 0; i < n; i++) { ocx += p[i*3]*m[i]; ocy += p[i*3+1]*m[i]; ocz += p[i*3+2]*m[i]; }
      ocx /= totalM; ocy /= totalM; ocz /= totalM;
    }
    for (let i = 0; i < n; i++) {
      f[i*3]=f[i*3+1]=f[i*3+2]=0;
      v[i*3]=vel[0]; v[i*3+1]=vel[1]; v[i*3+2]=vel[2];
      if (omega) {
        const rx = p[i*3] - ocx, ry = p[i*3+1] - ocy, rz = p[i*3+2] - ocz;
        v[i*3]   += omega[1] * rz - omega[2] * ry;
        v[i*3+1] += omega[2] * rx - omega[0] * rz;
        v[i*3+2] += omega[0] * ry - omega[1] * rx;
      }
    }
    // G185.5: a probe has no history, so the circulation is iterated to a
    // fixed point — a FIXED number of passes (never a tolerance loop: the
    // trim search needs a smooth function of speed), the residual posted
    Gam.fill(0);
    for (let k = 0; k < K_PROBE; k++) {
      if (k) for (let i = 0; i < n; i++) f[i*3]=f[i*3+1]=f[i*3+2]=0;
      aeroPass(live ? (k === 0) : true);   // (live: the first pass builds the geometry as a probe does, the rest fly)
    }
    if (NP) { let d = 0, s = 0; for (const j of WS) { d += Math.abs(Gam[j] - GamPrev[j]); s += Math.abs(Gam[j]); }
              out.gamResid = s > 0 ? d / s : 0; } else out.gamResid = 0;
    let cgx=0, cgy=0, cgz=0;
    for (let i = 0; i < n; i++) { cgx+=p[i*3]*m[i]; cgy+=p[i*3+1]*m[i]; cgz+=p[i*3+2]*m[i]; }
    cgx/=totalM; cgy/=totalM; cgz/=totalM;
    let Fx=0, Fy=0, Fz=0, Mz=0, My=0, Mx=0;
    for (let i = 0; i < n; i++) {
      Fx+=f[i*3]; Fy+=f[i*3+1]; Fz+=f[i*3+2];
      Mz += (p[i*3]-cgx)*f[i*3+1] - (p[i*3+1]-cgy)*f[i*3];
      My += (p[i*3+2]-cgz)*f[i*3] - (p[i*3]-cgx)*f[i*3+2];
      Mx += (p[i*3+1]-cgy)*f[i*3+2] - (p[i*3+2]-cgz)*f[i*3+1];
    }
    // nose-up pitch = -Mz ; nose-LEFT yaw = +My  (nose -x, +z is the LEFT side)
    // G2640: +Mx about the aft axis lifts the right (-z) wing: LEFT roll
    return { Fx, Fy, Fz, pitchUp: -Mz, yawLeft: My, rollLeft: Mx, cg: [cgx, cgy, cgz],
             planeFy: out.planeFy ? out.planeFy.slice() : [] };   // G185
  }

  function stats() {
    let smax = 0, bad = false;
    for (const b of beams) smax = Math.max(smax, Math.abs(b.strain));
    for (let i = 0; i < n; i++) if (!isFinite(p[i*3+1])) bad = true;
    return { smax, bad: bad || !!VG.fault };   // G1801: a node past the velocity guard is a sim fault too
  }
  function impulse(i, ix, iy, iz) { spawnGrace = 0; v[i*3]+=ix/m[i]; v[i*3+1]+=iy/m[i]; v[i*3+2]+=iz/m[i]; }
  function wheelsOnGround() {
    let c = 0;
    // H4 (G393): ON THE WATER the floats are the contacts — each wet float
    // counts one, and the pair in the displacement regime (the afterbody
    // wet: not yet on the step) counts a third, so a seaplane at rest reads
    // three like a taildragger on three points and two once on the step,
    // which is exactly the tail-down / tail-up split the pilot steers by
    // (HULL-B55: an AMPHIBIAN - its hull's count while the hull is wet, its wheels' on land)
    const AMPHs = !!(def.parts && def.parts.amph);
    if (HY && (!AMPHs || HY.floats.some(fx => fx.wet > 0.05))) {
      let wet = 0, aft = 0;
      for (const fx of HY.floats) { if (fx.wet > 0.05) wet++; if (fx.out.wetA > 0.2) aft++; }
      return wet + (wet === 2 && aft === 2 ? 1 : 0);
    }
    // (G3800: a twin boom's second tail contact counts with the first - the pair is the tail's contact, either down)
    let t2 = TW2 >= 0 && TW2 !== def.refs.tw ? TW2 : -1;
    for (const i of [...def.refs.mains, def.refs.tw]) {
      if (!(i >= 0)) continue;   // REVIEW 2026-10-04: no third wheel (tw null) read p[NaN]
      if (i === def.refs.tw && t2 >= 0) { const gh2 = world ? world.terrainH(p[t2*3], p[t2*3+2]) : 0;
        if (p[t2*3+1] - rCe(t2) - gh2 < 0.03) { c++; continue; } }   // (GEAR-LEVER: rCe - a quadricycle's second nose; rC on every other)
      const gh = world ? world.terrainH(p[i*3], p[i*3+2]) : 0;
      if (p[i*3+1] - rCe(i) - gh < 0.03) c++;
    }
    return c;
  }
  // P1.D: WHICH wheels — the mains in order and the tail / nose wheel, so a
  // ground law can tell one main down (a wing-low touchdown) from the tail
  // still flying; on the water the floats, as above
  function wheelContacts() {
    const on = i => { const gh = world ? world.terrainH(p[i*3], p[i*3+2]) : 0; return p[i*3+1] - rCe(i) - gh < 0.03; };
    if (HY && (!(def.parts && def.parts.amph) || HY.floats.some(fx => fx.wet > 0.05))) return { mains: HY.floats.map(fx => fx.wet > 0.05), tw: HY.floats.length === 2 && HY.floats.every(fx => fx.out.wetA > 0.2), water: true };
    return { mains: def.refs.mains.map(on), tw: def.refs.tw != null && def.refs.tw >= 0 ? (on(def.refs.tw) || (TW2 >= 0 && on(TW2))) : false, water: false };
  }
  function cgPos() {
    let x=0, y=0, z=0;
    for (let i = 0; i < n; i++) { x+=p[i*3]*m[i]; y+=p[i*3+1]*m[i]; z+=p[i*3+2]*m[i]; }
    return [x/totalM, y/totalM, z/totalM];
  }
  function cgVel() {
    let x=0, y=0, z=0;
    for (let i = 0; i < n; i++) { x+=v[i*3]*m[i]; y+=v[i*3+1]*m[i]; z+=v[i*3+2]*m[i]; }
    return [x/totalM, y/totalM, z/totalM];
  }
  function axes() { bodyAxes(); return [xAft.slice(), yUp.slice(), zRt.slice()]; }
  // THE STRUCTURAL ORIGIN (G179): where the body frame is PINNED. bodyAxes
  // takes its directions off the firewall ring and the tail post; the origin
  // of every rest-vs-live comparison used to be the MASS CENTRE, which moves
  // relative to the structure whenever a heavy node sags or a tank drains. A
  // wing-mounted pair hanging 0.3 m low dropped the CG 59 mm, and every bound
  // wing vertex rode UP by that much against an unbound centre section — the
  // hump at the root, on the stand, that no flight gate could see. The
  // firewall ring is the reference the axes already use: one datum, not two.
  // Rest side: defOrigin() in 50_model_codec.js, the same average.
  // G179.3: the wing carry-through where the frame declares one (refs.origin,
  // every generated build), the firewall ring otherwise (the imported fiches)
  function bodyOrigin() { avgP(def.refs.origin || def.refs.noseFrame, t1); return t1.slice(); }

  // G1891 (DMG-CERTCOST): THE STATE OF A WHOLE AEROPLANE, SAVED AND PUT BACK. The certificate's landings (66_gen_cert.js
  // genCertDrop) each settled a fresh sim on its wheels for 4 s from the same reset - the same 240 frames four to six
  // times a build, most of a floatplane's certificate. snap() takes everything a step reads and writes - the nodes, the
  // members' mechanical state (rest length, stiffness: never their limits), the clusters, the air's lag (the
  // circulations, the kernel's cache), the ground's and the water's state, the engines, the tanks, the panel's filters,
  // the clock - and unsnap(S) writes it into ANOTHER sim of the same def (its nodes and beams the same arrays), made
  // the same way: the second runs on exactly as the first would have (GATE DMGCERTCOST: the certificate with the
  // settle shared is the unshared one to the bit).
  // Only for a WHOLE aeroplane: nothing bent, broken or parted, no wet body - snap() returns null otherwise (a damaged
  // lattice's structure is not its def's). Never in the step: what a step costs is untouched.
  const whole = () => !(DMG.breaks || DMG.yields || DMG.dents || DMG.cl.length || WB || clQ.length || (NOSE && NZ.c.some(x => x > 0)));
  function snap() {
    if (!whole()) return null;
    return { n, nb, nodes: def.nodes, beams: def.beams,
      A: [p, v, f, m, r, rC, KGn, CGn, KTn, CTn, gcx, gcy, gcz, Gam, GamPrev, vi, AIC, sA, sB, sZA, sZB, cpt, Ez, Dz, Wg, pG, pS, pDz, pEDz, bHalf, _tk, _pr]
        .map(a => a.slice()),
      O: snapCopy([xAft, yUp, zRt, t1, t2, sD, sC, beams.map(b => [b.L0, b.Lr, b.strain, b.k, b.c, b.sK]), clusters, CUTS, eng, fuel, VG, ctl,
                   Object.assign({}, out, { hydro: null })]),
      // the floats' water (32_hydro.js hydroBuild): its sub-rate's count and held forces and the floats' last answers -
      // the rest of it (the hull, the scratch) is rebuilt from the nodes at every compute
      H: HY ? { tick: HY.tick, wet: HY.wet, fh: HY.fh.slice(), fl: HY.floats.map(fx => [fx.h, fx.wet, fx.wrDown]) } : null,
      S: [subN, clusterFresh, simT, gF, cIx, cIy, cIz, armed, scrape, noseGnd, aicHash, aicFresh, atmOver, hProbe, gRef,
          vPrev && vPrev.slice(), hdgPrev, totalM, coneOn, coneLive, coneS2, hbLive, hbH, hbX0, hbX1, hbZ0, hbZ1, wetArm,
          _tkN, _prN, _tkHits, postLive, clMs, clArm, clDirty, _w0x, _w0y, _w0z, hbGrid, hbKx, hbKz, hbCw, hbCd],
      G: hbGrid ? hbG.slice(0, hbKx * hbKz) : null,   // CEIL-GRID: the frame's cells
      // G2400: the load aboard rides the snapshot (its masses are in `m` above; the list says what they are on top of)
      X: FRX ? FRX.slice() : null, L: FRL ? FRL.map(a => a.slice()) : null,
      // WATER TANKS: what has left each node, and the tanks' state (the masses themselves are in `m` above)
      W: WDEF !== null ? [WDEF.slice(), water.kg, water.frac, water.open] : null };
  }
  function unsnap(Sn) {
    if (!Sn || Sn.nodes !== def.nodes || Sn.beams !== def.beams || Sn.n !== n || Sn.nb !== nb || !whole()) return false;
    if (SCR !== null) scarReset(SCR);               // G2357: the snapshot is a whole aeroplane on unscarred ground
    [p, v, f, m, r, rC, KGn, CGn, KTn, CTn, gcx, gcy, gcz, Gam, GamPrev, vi, AIC, sA, sB, sZA, sZB, cpt, Ez, Dz, Wg, pG, pS, pDz, pEDz, bHalf, _tk, _pr]
      .forEach((a, k) => a.set(Sn.A[k]));
    FRX = Sn.X ? Float64Array.from(Sn.X) : null; FRL = Sn.L ? Sn.L.map(a => a.slice()) : null;   // G2400
    if (WDEF !== null && Sn.W) { WDEF.set(Sn.W[0]); water.kg = Sn.W[1]; water.frac = Sn.W[2]; water.open = Sn.W[3]; }   // WATER TANKS
    const O = Sn.O, B = O[7];
    [xAft, yUp, zRt, t1, t2, sD, sC].forEach((a, k) => snapPut(a, O[k]));
    // (a field written only where it differs: a whole aeroplane's members hold their reset's values but the strain, and
    // a number read back out of a double array is a heap number - written into a member's small-integer field (a wire's
    // c 0, sK 1) it generalises the field and every later sim's beam loop ran 40 % slower, measured)
    beams.forEach((b, bi) => { const x = B[bi];
      if (b.L0 !== x[0]) b.L0 = x[0]; if (b.Lr !== x[1]) b.Lr = x[1]; if (b.strain !== x[2]) b.strain = x[2];
      if (b.k !== x[3]) b.k = x[3]; if (b.c !== x[4]) b.c = x[4]; if (b.sK !== x[5]) b.sK = x[5]; });
    snapPut(clusters, O[8]); snapPut(CUTS, O[9]); snapPut(eng, O[10]); snapPut(fuel, O[11]); snapPut(VG, O[12]);
    snapPut(ctl, O[13]); snapPut(out, Object.assign({}, O[14], { hydro: HY }));
    if (HY && Sn.H) {
      if (HY.tick !== Sn.H.tick) HY.tick = Sn.H.tick; if (HY.wet !== Sn.H.wet) HY.wet = Sn.H.wet; HY.fh.set(Sn.H.fh);
      HY.floats.forEach((fx, k) => { const x = Sn.H.fl[k]; if (fx.h !== x[0]) fx.h = x[0]; if (fx.wet !== x[1]) fx.wet = x[1]; if (fx.wrDown !== x[2]) fx.wrDown = x[2]; });
    }
    [subN, clusterFresh, simT, gF, cIx, cIy, cIz, armed, scrape, noseGnd, aicHash, aicFresh, atmOver, hProbe, gRef,
     vPrev, hdgPrev, totalM, coneOn, coneLive, coneS2, hbLive, hbH, hbX0, hbX1, hbZ0, hbZ1, wetArm,
     _tkN, _prN, _tkHits, postLive, clMs, clArm, clDirty, _w0x, _w0y, _w0z, hbGrid, hbKx, hbKz, hbCw, hbCd] = Sn.S;
    if (hbGrid === undefined) { hbGrid = false; hbKx = 1; hbKz = 1; hbCw = 0; hbCd = 0; }   // (a snapshot from before CEIL-GRID)
    if (hbGrid && Sn.G) hbG.set(Sn.G); else hbGrid = false;
    if (vPrev) vPrev = vPrev.slice();
    if (OCC) { genOccReset(OCS); DMG.occ = null; }   // G2373: a snapshot is a whole aeroplane - no record carried over
    return true;
  }
  // G121: totalM is a GETTER — it was a copied value, so a mass change via
  // setNodeMass would have been invisible to every external reader (the
  // autopilot's taxi feedforward, the shakedown's weights). Same number as
  // ever for anything that never changes mass; nothing writes it.
  const sim = { p, v, m, r, f, beams, n, ctl, out, get totalM() { return totalM; },   // f: the node forces of the last pass, readable (G461's NP decomposition)
           // THE CLOCK, READABLE (G460, ruling ap): the wave the floats are pushed by is
           // waterH(x, z, simT) - the renderer draws the same wave at the same t
           get t() { return simT; },
           setNodeMass,
           // G2400 (FREIGHT-STRAP): the load aboard - setFreight([[node, kg], ...] | null), freight() the list or null
           setFreight, freight: () => (FRL ? FRL.map(a => a.slice()) : null),
           // the panel arc: the tanks, the engines and their one writer
           fuel, eng, setEngine, thrEffOf, hydro: HY, get wetBody() { return WB; },
           // WATER TANKS: the dump's state (kg, frac, open, flowKgS) and its outlets (node weights + the drop), null with none
           water: WDEF !== null ? water : null,
           // G2090 (WATER-LOOK): the wet body's contacts for the page's spray / wake / bubbles (32_hydro.js wetFx; reading
           // clears the slam peaks it hands over); null while no wet body was ever built
           wetFx: dst => (WB && HYDRO.wetFx ? HYDRO.wetFx(WB, dst) : null),
           trunkHits: () => _tkHits,   // G1330: beam-trunk contacts (one per beam per trunk per substep) since the sim was made
           // G1470: the damage - yields, breaks (beam indices), plastic work (J), the largest set (strain), the peak
           // filtered g, the prop strike, and the verdict: crashed (with why and when) / dented / neither
           damage: () => DMG, damagePeak: () => PEAK,
           // DMG-FALL: each node's piece (the root of its part: the unbroken beams and the clusters, as compEvent reads it) - GATE DMGFALL's
           pieceOf: () => { const fd = pieces(), r = new Int32Array(n); for (let i = 0; i < n; i++) r[i] = fd(i); return r; },
           damageScar: () => SCR,   // G2357 (DMG-SCAR): the ground's record (34_scar.js scarMake), null with the layer off
           // G2373 (DMG-OCCUPANT): the seats and the recorder (null with the layer off) - the gates' reader
           occupants: () => (OCC ? { spec: OCC, state: OCS } : null),
           // G1883 (DMG-WINDBREAK): the instruments - the live caps each member is judged against (FY tension, FC
           // compression; PHY its physics, 4 a member: yield, break, crush, sigY A) and a per-substep reader
           // (fn(s, dt), after the substep; null clears it) - nothing of either runs unless asked
           damageCaps: () => ({ FY, FC, PHY, KAP }), set onSubstep(fn) { subHook = typeof fn === 'function' ? fn : null; },
           // (and the trunks' push on each node, N, summed since the reader last zeroed it: damagePush(true) arms it)
           damagePush: on => { if (on && !tkPush) tkPush = new Float64Array(n); else if (!on) tkPush = null; return tkPush; },
           // G1831 (DMG-D2a): stamp the certificate on a sim that has not bent yet (the page's arrives from its
           // worker); true if stamped. cert(): the certificate stamped, or null
           certStamp: Cc => certStamp(Cc), cert: () => CERT,
           snap, unsnap,   // G1891: a whole aeroplane's state, saved and put back into a sim of the same def
           // G1815: break one member as a crash would (GATE DMGMEMBERS' closed-set check: its group, and nothing more)
           // (G1894: `how` - 'tension' / 'kink' break it as that, under the group rule; default 'gate': the joint let go)
           damageBreak: (bi, how) => { if (DMG_ON && bi >= 0 && bi < nb) beamBreak(bi, how || 'gate'); },
           // G1840 (DMG-D3): the clusters' cuts - limits (N.m), the last measured ratios and loads, the peaks, parted -
           // and each tube cluster's twist bays (the worst bay's torque over its limit); `clusters` live (their nodes)
           clusterCuts: () => ({ cuts: CUTS.map((c, k) => ({ k, cl: c.cl, tag: clusters[c.cl] ? clusters[c.cl].tag : null, cls: clusters[c.cl] ? clusters[c.cl].cls : null, kind: c.kind,
                                   Mu: c.Mu, Mv: c.Mv, T: c.T, yb: c.yb, yt: c.yt, rb: c.rb, rt: c.rt, Mb: c.Mb, Tq: c.Tq, pk: c.pk, pkB: c.pkB, pkT: c.pkT, done: c.done,
                                   grp: c.grp >= 0 ? DGR[c.grp].key : null, P: Array.from(c.P), X: Array.from(c.X), bay: c.bay })),
                                 twist: clusters.map((C, ci) => C.twL0 ? { cl: ci, tag: C.tag, lim: C.twL0.slice(), r: C.twR, pk: C.twPk } : null).filter(x => x),
                                 clusters: clusters.map(C => ({ tag: C.tag, cls: C.cls, off: !!C.off, nodes: Array.from(C.idx), omega: C.omega })) }),   // (G2640: omega read out)
           // G1801: the velocity guard - { vMax, node, peak, fault: null | { why: 'speed' | 'nan', node, v, t } }
           guard: () => VG, fault: () => VG.fault,
           // G1820: the strips as the aero pass flies them (dead, and each one's weights: the build's or a split's)
           damageStrips: () => ({ dead: stripDead, w: SW }),
           // G1822: the SUPPORT limiters ({ a, b, k, c, L0, path }; closed while their nodes are nearer than L0)
           damageSupp: () => SUP,
           // G2040 (DMG-FABRIC): the cover ties - a, b (the nodes), Ls (the slack length), k, Fy (strength / tear-out), eu (the
           // strain at break), Lp (the peak length), Fp (the peak force), w (fabric's width, m; sheet: its ligaments), sheet,
           // t0 (made), torn (when; -1 live); n of them, nLive. Views on the solver's own arrays (read-only by contract)
           coverTies: () => COV ? { n: nTie, nLive: nTieL, a: TA, b: TB, Ls: TLs, k: TK, ku: TKu, Fy: TFy, eu: TEu, c: TC, Lp: TLp, Fp: TFp, F: TF, w: TW, sheet: TSh, t0: TT0, torn: TT, live: TLIVE } : null,
           reset, stance, step, trueBox, probe, stats, impulse, wheelsOnGround, wheelContacts, cgPos, cgVel, axes,
           // TOW-LAUNCH (15 Nov): the build's named nodes (def.refs - the mains, the tow hook, the skids), read-only by contract:
           // the tow line finds its release on the sim it pulls (src/vehicle/tow.js towHookNodes)
           refs: () => def.refs,
           // G197: the kernel's sources, readable (the gate asserts the weights' normalisation)
           induction: () => ({ WS: WS.slice(), plane: Array.from(PLANE), bHalf: Array.from(bHalf), Ez: Array.from(Ez), Dz: Array.from(Dz), Gam: Array.from(Gam), Wg: Array.from(Wg), zA: WS.map(j => sZA[j]), zB: WS.map(j => sZB[j]), A: WS.map(j => [sA[j*3], sA[j*3+1], sA[j*3+2]]), B: WS.map(j => [sB[j*3], sB[j*3+1], sB[j*3+2]]), d: sD.slice(), cpt: Array.from(cpt), pairs: pairs.length, loading: LOADING }),
           bodyOrigin,
           setAtmos, setGroundRef, setGroundCone, atmos: airOf, thrustAt, idleDragAt, probeAir,
           // RETRACT-1: the retractable gear - null on a fixed build. gear(): { pos 0 up..1 down, locked (down and
           // locked), up (stowed), moving -1/0/1, wow (a wheel on the ground: the squat switch), power, emerg, handle
           // (ctl.gear) }; gearPower(on) the page's bus; gearEmergency() the emergency extension (down, at its rate,
           // whatever the power)
           gear: () => (GR === null ? null : { pos: GR.pos, locked: GR.pos > 0.98, up: GR.pos < 0.02, moving: GR.moving,
                                              wow: GR.wow, power: GR.power, emerg: GR.emerg, handle: ctl.gear === 0 ? 0 : 1,
                                              time: RET.time, act: RET.act, emergKind: RET.emerg }),
           // WILGA-GEAR: the trailing-link legs' struts - null on every other build; per side { s (m, + compressed), sd
           // (m/s), F (N), S (the stroke), sMax / fMax since the last oleoPeak(true) }
           oleo: () => (OLEO === null ? null : OLEO.map(Q => ({ s: Q.s, sd: Q.sd, F: Q.F, S: Q.O.S, sMax: Q.sMax, fMax: Q.fMax, bottomed: Q.bottomed || 0 }))),
           // PC6-OLEO: the telescopic tail strut's state (null without one): s, sd, F, S, sMax / fMax, bottomed
           twOleo: () => (TELE === null ? null : { s: TELE.s, sd: TELE.sd, F: TELE.F, S: TELE.O ? TELE.O.S : 0, sSt: TELE.O ? TELE.O.sSt : 0, sMax: TELE.sMax, fMax: TELE.fMax, bottomed: TELE.bottomed, rigid: !TELE.O, off: TELE.off, offMax: TELE.offMax }),
           oleoPeak: clear => { if (OLEO !== null && clear) for (const Q of OLEO) { Q.sMax = Q.s; Q.fMax = Q.F; Q.bottomed = 0; } },
           gearPower: on => { if (GR !== null) GR.power = !!on; },
           gearEmergency: () => { if (GR !== null) { GR.emerg = true; ctl.gear = 1; } } };
  return sim;
}


