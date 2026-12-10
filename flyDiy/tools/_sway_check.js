// ============================================================
// GATE SWAY - the trees' sway is ONE law, continuous in time, and the same on the mesh and its card (LOOK-1, 2 Dec 2026;
// THE USER: "the sway movement of the trees jumps. It is discontinuous at some point, and it should synchronize with the
// impostor swaying, so no jump when LOD changes. It's an important point")
//   src/viewer/trees.js         (SWAY_DECL: uWind, treeSwayPh, treeSway; swayVS: the mesh's splice)
//   src/viewer/render_world.js  (impostorMat: the card calls treeSway with the same foot and height)
//   src/viewer/climate_link.js  (the phase: integrated, wrapped at ONE period)
//
// What is held:
//   1. ONE LAW: the GLSL of SWAY_DECL is pinned to the text this gate's twin transcribes (change the law, change the twin);
//      every mesh hook splices the one swayVS and declares SWAY_DECL; no sway reads gl_InstanceID, the batch's indirect
//      index or aRand (a draw's order, not the tree's); the impostor calls treeSway(the instance's world foot, the card
//      point's metres above it) and no law of its own is left; the stand card alone divides by its size.
//   2. (a) CONTINUOUS IN TIME: the phase wraps at 2 pi exactly; a tree's displacement, stepped across the wrap at a 60 Hz
//      clock in a 25 m/s wind, never moves more than the law's own rate allows (the old 1e6 wrap fails this row - shown);
//      and A CELL REBUILD (its instances re-sorted, re-planted in another buffer) leaves every tree's displacement as it was
//      (the old instance-id phase fails it - shown).
//   3. (b) THE LOD EDGE: for trees of random yaw, non-uniform scale and chunk origin, the mesh's world displacement at
//      canopy height (its lean made in the world, taken into the model's frame and back by the instance matrix) and the
//      card's at the same height agree within 1 cm (float32 emulated where the GPU sums); the old pair did not (shown).
//   4. THE WINDSOCK FLAPS (the user, the same evening): the world's sock law reads (>= 12 cm across at the tail in 10 kt, 25 cm
//      in 25 kt), continuous, phased by its mast; the near socks written every frame; the garage's sock written each frame.
//   5. A RIGID THING DOES NOT SWAY (the user 10 Dec: the rocks moved in the wind too): every rock, debris and cliff collection of
//      the pack reads a wind that is always 0, through the loader's hook (the pieces a premises places) and through the cover
//      ring's fade; every plant reads the climate's; and it is a uniform, so the two share their text and their cache keys.
// The shader compiles on the page only: the clips at an LOD edge and of a sock, in wind, are the GPU half (headed, by slot).
// Run: node tools/_sway_check.js   (contract: one final `GATE SWAY: ...`)
'use strict';
const fs = require('fs'), path = require('path');
const SRC = path.join(__dirname, '..', 'src', 'viewer');
const T = fs.readFileSync(path.join(SRC, 'trees.js'), 'utf8');
const RW = fs.readFileSync(path.join(SRC, 'render_world.js'), 'utf8');
const CL = fs.readFileSync(path.join(SRC, 'climate_link.js'), 'utf8');
let fails = 0, checks = 0;
const ok = (c, msg, extra) => { checks++; if (!c) fails++; console.log((c ? '  ok    ' : '  FAIL  ') + msg + (extra !== undefined ? '  (' + extra + ')' : '')); };
const between = (s, a, b) => { const i = s.indexOf(a); if (i < 0) return ''; const j = s.indexOf(b, i + a.length); return j < 0 ? '' : s.slice(i, j); };

// ---- 1. ONE LAW ------------------------------------------------------------------------------------------------------
// the shader text, as the page's JS builds it (the array literal of SWAY_DECL, evaluated)
const declSrc = between(T, 'const SWAY_DECL = [', "].join('\\n');");
let DECL = null; try { DECL = Function('return [' + declSrc.slice('const SWAY_DECL = ['.length) + "].join('\\n');")(); } catch (e) { DECL = null; }
const PIN = [
  'uniform vec4 uWind;',
  'float treeSwayPh(vec2 footW) {',
  '  uvec2 q = uvec2(ivec2(floor(footW * 4.0)) + ivec2(1048576));',
  '  uint h = (q.x * 1664525u) ^ (q.y * 1013904223u);',
  '  h ^= h >> 16; h *= 0x7feb352du; h ^= h >> 15; h *= 0x846ca68bu; h ^= h >> 16;',
  '  return float(h >> 8) * (6.2831853 / 16777216.0);',
  '}',
  'vec2 treeSway(vec2 footW, float hW) {',
  '  return uWind.xy * (uWind.w * 0.012 * max(0.0, hW) * (0.6 + 0.4 * sin(uWind.z + treeSwayPh(footW))));',
  '}',
];
const lawLines = DECL ? DECL.split('\n').filter(l => !/^\s*\/\//.test(l)) : [];
ok(DECL && lawLines.join('\n') === PIN.join('\n'), '1a the one law (trees.js SWAY_DECL) is the text this gate transcribes: the phase a hash of the foot\'s 0.25 m cell, the lean 0.012 x gain x metres above the foot x (0.6 + 0.4 sin)',
   DECL ? undefined : 'SWAY_DECL not found');
const vsSrc = between(T, 'const swayVS = () => [', "].join('\\n');");
ok(/_swM = _swM \* instanceMatrix/.test(vsSrc) && /_swM = _swM \* batchingMatrix/.test(vsSrc) && /treeSway\(_swM\[3\]\.xz, _swH\)/.test(vsSrc) &&
   /_swH = _swM\[0\]\.y \* transformed\.x \+ _swM\[1\]\.y \* transformed\.y \+ _swM\[2\]\.y \* transformed\.z/.test(vsSrc) && /dot\(_sc0, _swW\) \/ max\(dot\(_sc0, _sc0\)/.test(vsSrc),
   '1b the mesh asks the law in the WORLD (its foot = the model x instance (or batch) origin, its height the metres above it) and takes the lean back through the placement\'s columns');
ok(!/objectNormal/.test(vsSrc), '1c and bends the POSITION only (G484: a cover tuft shades with the ground\'s normal)');
const calls = (T.match(/swayOnce\(vs\)/g) || []).length, decls = (T.match(/declOnce\(vs, SWAY_DECL\)/g) || []).length;
ok(calls === 2 && decls === 2 && /src\.indexOf\(SWAY_MARK\) >= 0 \? src/.test(T),
   '1d both mesh hooks (the leaf / bark and the fade) splice the ONE swayVS once and declare the ONE law once (G508)', calls + ' splices, ' + decls + ' declarations');
const swayRegion = vsSrc + declSrc;
ok(!/gl_InstanceID|getIndirectIndex|aRand|LEAF_SWAY_PH/.test(swayRegion) && !/LEAF_SWAY_PH/.test(T) && !/swayOnce\(vs, /.test(T),
   '1e no sway reads a DRAW\'S order (gl_InstanceID, the batch\'s indirect index, aRand): the cover ring re-sorts a rebuilt block (G2561)');
const impI = RW.indexOf('function impostorMat('), imp = impI < 0 ? '' : RW.slice(impI, RW.indexOf('\n    }\n', RW.indexOf('m.onBeforeCompile = sh => {', impI)));   // impostorMat to its hook's end
ok(/'\{ vec2 _swD = treeSway\(iPos\.xz \+ modelMatrix\[3\]\.xz, wp\.y - iPos\.y\) \* fade' \+ \(rdy \? ' \/ max\(1\.0, uDiam \* 0\.08\)' : ''\) \+ '; wp\.xz \+= _swD; \}'/.test(imp) &&
   /const SWAY_GLSL = \(LEAF && LEAF\.swayGlsl\)/.test(imp) && /' \+ SWAY_GLSL \+ '/.test(imp),
   '1f the impostor card calls the same law with the same foot (the instance\'s, in the world) and height (metres above it), times its fade; the stand card alone divides by its size');
ok(imp.length > 2000 && /treeSway\(/.test(imp) && !/swayPh|uWind\.w \* 0\.010|0\.8 \+ 0\.2 \* sin/.test(imp), '1g and no law of the card\'s own is left (0.010 x card height / size, 0.8 + 0.2 sin: the LOD jump)');
ok(/swayGlsl: SWAY_DECL/.test(T), '1h trees.js hands the law to the card (TREE_LEAF.swayGlsl)');

// ---- the twin: the law in JS, float32 where the GPU rounds -------------------------------------------------------------
const f32 = Math.fround, TAU = 2 * Math.PI;
function swayPh(fx, fz) {
  const qx = (Math.floor(f32(fx * 4)) + 1048576) >>> 0, qz = (Math.floor(f32(fz * 4)) + 1048576) >>> 0;
  let h = (Math.imul(qx, 1664525) ^ Math.imul(qz, 1013904223)) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0; h = Math.imul(h, 0x7feb352d) >>> 0; h = (h ^ (h >>> 15)) >>> 0; h = Math.imul(h, 0x846ca68b) >>> 0; h = (h ^ (h >>> 16)) >>> 0;
  return (h >>> 8) * (6.2831853 / 16777216);
}
const sway = (W, fx, fz, hW) => { const k = W[3] * 0.012 * Math.max(0, hW) * (0.6 + 0.4 * Math.sin(f32(W[2]) + swayPh(fx, fz))); return [W[0] * k, W[1] * k]; };

// ---- 2a. CONTINUOUS IN TIME: across the wrap -------------------------------------------------------------------------
const wrapM = /const SWAY_PERIOD = 2 \* Math\.PI;/.test(CL) && /pub\.cam\[2\] = \(pub\.cam\[2\] \+ Math\.hypot\(pub\.cam\[0\], pub\.cam\[1\]\) \* S\.swayK \* dt\) % SWAY_PERIOD;/.test(CL) && !/-= 1e6|> 1e6\)/.test(between(CL, 'THE PHASE IS INTEGRATED', 'const TW'));
ok(wrapM, '2a0 the phase (climate_link.js) is integrated and wrapped at ONE period, 2 pi (it wrapped at 1e6, not a multiple)');
const swayK = +((/swayK:\s*([\d.]+)/.exec(CL) || [])[1] || 0.6);
// a tree 22 m tall (canopy at 20 m), a 25 m/s wind, 60 Hz; the law's own rate bounds one step's move: |w| 0.012 h 0.4 dphi
// the phase as the GPU reads it (float32), stepped at 60 Hz: its step mod 2 pi must be the integrated step, and the
// canopy's move one frame no more than the law's steepest slope allows
function walk(wrapAt, start, frames) {
  const w = 25, dt = 1 / 60, inc = w * swayK * dt, W = [w, 0, start, 1];
  let prevX = sway(W, 123.4, -567.8, 20)[0], prevP = f32(W[2]), dMove = 0, dPh = 0;
  for (let i = 0; i < frames; i++) { W[2] = W[2] + inc; if (wrapAt === TAU) W[2] %= TAU; else if (W[2] > wrapAt) W[2] -= wrapAt;
    const x = sway(W, 123.4, -567.8, 20)[0], p = f32(W[2]);
    let st = (p - prevP) % TAU; if (st < -Math.PI) st += TAU; if (st > Math.PI) st -= TAU;
    dPh = Math.max(dPh, Math.abs(st - inc)); dMove = Math.max(dMove, Math.abs(x - prevX)); prevX = x; prevP = p; }
  return { dMove, dPh };
}
const bound = 25 * 0.012 * 20 * 0.4 * (25 * swayK / 60) * 1.05;   // m per frame: the law's steepest slope x one frame's phase
const nw = [walk(TAU, TAU - 0.3, 600), walk(TAU, 0, 36000)], ow = walk(1e6, 1e6 - 0.3, 60);
const nMove = Math.max(nw[0].dMove, nw[1].dMove), nPh = Math.max(nw[0].dPh, nw[1].dPh);
ok(nPh < 1e-5 && nMove <= bound, '2a across the wrap (and 10 minutes of it) the phase steps exactly its integral, and the canopy at 20 m in a 25 m/s wind never moves more in a frame than the law\'s own rate',
   'phase residual ' + nPh.toExponential(1) + ' rad, worst move ' + (nMove * 100).toFixed(2) + ' cm a frame, bound ' + (bound * 100).toFixed(2) + ' cm');
ok(ow.dPh > 0.1, '2a\' (the detector: at the old 1e6 wrap the phase jumps - a wrap that is not a multiple of 2 pi, on a float32 phase)', 'old residual ' + ow.dPh.toFixed(2) + ' rad in one frame');
// ---- 2b. A CELL REBUILD: the instances re-sorted ---------------------------------------------------------------------
{ let s = 7; const rnd = () => (s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296;
  const trees = Array.from({ length: 400 }, () => ({ x: (rnd() - 0.5) * 4000, z: (rnd() - 0.5) * 4000, aRand: rnd() }));
  const W = [9, -4, 2.2, 1];
  const now = order => order.map(t => sway(W, t.x, t.z, 15));
  const a = now(trees), sorted = trees.map((t, i) => [t, a[i]]).sort((p, q) => p[0].aRand - q[0].aRand);
  const b = now(sorted.map(p => p[0]));
  let worst = 0; sorted.forEach((p, i) => { worst = Math.max(worst, Math.hypot(p[1][0] - b[i][0], p[1][1] - b[i][1])); });
  ok(worst === 0, '2b a rebuilt block (its 400 instances re-sorted by aRand, as the ring does) leaves every tree where it was', 'worst ' + worst + ' m');
  const oldLaw = (i, h) => { const k = W[3] * 0.012 * h * (0.6 + 0.4 * Math.sin(W[2] + i * 1.7)); return [W[0] * k, W[1] * k]; };
  let oldWorst = 0; sorted.forEach((p, i) => { const o0 = oldLaw(trees.indexOf(p[0]), 15), o1 = oldLaw(i, 15); oldWorst = Math.max(oldWorst, Math.hypot(o0[0] - o1[0], o0[1] - o1[1])); });
  ok(oldWorst > 0.5, '2b\' (the detector: the old instance-id phase jumps the re-sorted trees)', 'old worst ' + oldWorst.toFixed(2) + ' m'); }

// ---- 3. THE LOD EDGE: the mesh and its card ---------------------------------------------------------------------------
{ let s = 11; const rnd = () => (s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296;
  // column-major 4x4 helpers (three's layout): M[c*4 + r]
  const mul = (A, B) => { const C = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let v = 0; for (let k = 0; k < 4; k++) v += A[k * 4 + r] * B[c * 4 + k]; C[c * 4 + r] = f32(v); } return C; };
  const trs = (tx, ty, tz, yaw, sx, sy, sz) => { const c = Math.cos(yaw), si = Math.sin(yaw); return [c * sx, 0, -si * sx, 0, 0, sy, 0, 0, si * sz, 0, c * sz, 0, tx, ty, tz, 1].map(f32); };
  let worst = 0, oldWorst = 0, n = 0;
  for (let i = 0; i < 300; i++) {
    const W = [(rnd() - 0.5) * 50, (rnd() - 0.5) * 50, rnd() * TAU, 1];
    const fx = (rnd() - 0.5) * 30000, fz = (rnd() - 0.5) * 30000, fy = 20 + rnd() * 400;
    const yaw = rnd() * TAU, sXZ = 0.6 + rnd() * 1.2, sY = 0.6 + rnd() * 1.2;
    // the mesh's chunk and the card's chunk have their own origins (64 m / 512 m grids): the same world foot, summed apart
    const oM = [Math.floor(fx / 64) * 64, 0, Math.floor(fz / 64) * 64], oI = [Math.floor(fx / 512) * 512, 0, Math.floor(fz / 512) * 512];
    const model = trs(oM[0], oM[1], oM[2], 0, 1, 1, 1), inst = trs(f32(fx - oM[0]), fy, f32(fz - oM[2]), yaw, sXZ, sY, sXZ), Wm = mul(model, inst);
    // a canopy point of the model (object space), the tree's own height ~ 20 m
    const p = [(rnd() - 0.5) * 3, 12 + rnd() * 6, (rnd() - 0.5) * 3];
    const hW = f32(Wm[1] * p[0] + Wm[5] * p[1] + Wm[9] * p[2]);
    const D = sway(W, Wm[12], Wm[14], hW), Dw = [D[0], 0, D[1]];
    const col = c => [Wm[c * 4], Wm[c * 4 + 1], Wm[c * 4 + 2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const obj = [0, 1, 2].map(c => dot(col(c), Dw) / Math.max(dot(col(c), col(c)), 1e-12));
    const meshW = [0, 1, 2].map(r => Wm[r] * obj[0] + Wm[4 + r] * obj[1] + Wm[8 + r] * obj[2]);   // what project_vertex makes of it
    // the card: iPos chunk-local, its point at the same world height above the foot, fade 1 at the near band
    const iPx = f32(fx - oI[0]), iPz = f32(fz - oI[2]);
    const C = sway(W, f32(iPx + oI[0]), f32(iPz + oI[2]), hW);
    const d = Math.hypot(meshW[0] - C[0], meshW[1], meshW[2] - C[1]); worst = Math.max(worst, d); n++;
    // the old pair: the mesh's lean in its own frame (turned by the yaw, stretched by the scale), the card's own law
    const oK = W[3] * 0.012 * p[1] * (0.6 + 0.4 * Math.sin(W[2] + i * 1.7)), oObj = [W[0] * oK, 0, W[1] * oK];
    const oMesh = [0, 1, 2].map(r => Wm[r] * oObj[0] + Wm[4 + r] * oObj[1] + Wm[8 + r] * oObj[2]);
    const diam = 20, oCk = W[3] * 0.010 * (hW / sY) / Math.max(1, diam * 0.08) * (0.8 + 0.2 * Math.sin(W[2] + rnd() * TAU)) * sXZ;
    oldWorst = Math.max(oldWorst, Math.hypot(oMesh[0] - W[0] * oCk, oMesh[2] - W[1] * oCk));
  }
  ok(worst <= 0.01, '3 at the LOD edge the mesh and its card move together: canopy 12-18 m, winds to 35 m/s, random yaw / scale / chunk origins, float32 sums', n + ' trees, worst ' + (worst * 1000).toFixed(3) + ' mm');
  ok(oldWorst > 0.5, '3\' (the detector: the old mesh law (its own frame) against the old card law)', 'old worst ' + oldWorst.toFixed(2) + ' m'); }

// ---- 4. THE WINDSOCK FLAPS (the user 2 Dec, same evening: "the windsock has no flapping movement with the wind, feels very
// artificial"): the world's sock law (rwy_kit sockShape) in a steady 10 kt and 25 kt, the tail's movement over 3 s at 60 Hz -
// big enough to read (the old law: ~5 cm in a steady wind), continuous (no frame's step past the law's rate), its phase the
// MAST's (a sock that swings its heading keeps its flap's phase); the near socks written every frame; the garage's sock
// written each drawn frame (it was written once at t 0)
{ const KIT = require(path.join(__dirname, '..', 'src', 'viewer', 'rwy_kit.js')), S2 = KIT.SOCK2, KT = KIT.KT;
  const N = S2.rings, M = S2.sides, nv = (N + 1) * (M + 1);
  const tailAt = (st, t) => { const pos = new Float64Array(nv * 3); KIT.sockShape(st, t, pos, null, 0); let x = 0, y = 0, z = 0; for (let j = 0; j < M; j++) { const k = (N * (M + 1) + j) * 3; x += pos[k]; y += pos[k + 1]; z += pos[k + 2]; } return [x / M, y / M, z / M]; };
  const run = (kt, head, yaw) => { const st = KIT.sockState(head, yaw); st.V = kt * KT; st.gust = 0; KIT.sockRing(st);
    let lo = 1e9, hi = -1e9, step = 0, prev = null; const ax = [-Math.sin(st.yaw), 0, Math.cos(st.yaw)];
    for (let i = 0; i <= 180; i++) { const p = tailAt(st, 100 + i / 60), a = p[0] * ax[0] + p[2] * ax[2]; lo = Math.min(lo, a); hi = Math.max(hi, a); if (prev) step = Math.max(step, Math.hypot(p[0] - prev[0], p[1] - prev[1], p[2] - prev[2])); prev = p; }
    return { swing: hi - lo, step, ph: st.ph }; };
  const r10 = run(10, [100, 30, 200], 0.4), r25 = run(25, [100, 30, 200], 0.4);
  ok(r10.swing >= 0.12 && r25.swing >= 0.25, '4a the tail flaps where it can be read: across the wind, peak to peak over 3 s in a steady wind',
     '10 kt ' + (r10.swing * 100).toFixed(0) + ' cm, 25 kt ' + (r25.swing * 100).toFixed(0) + ' cm (the old law: ~5 cm)');
  const vMax = (2 * Math.PI) * ((S2.flutter + S2.whip) * (S2.flutterHz + S2.flutterHzPerMs * 25 * KT) + S2.whip * 1.13 * (S2.whipHz + S2.whipHzPerMs * 25 * KT)) + 3.6 * S2.hunt * 1.6 * 2 * Math.PI * S2.huntHz[1];
  ok(r25.step <= vMax * 1.25 / 60 && r25.step > 0, '4b continuous: no 60 Hz step of the tail past the law\'s own rate', 'worst ' + (r25.step * 100).toFixed(1) + ' cm a frame, bound ' + (vMax * 1.25 / 60 * 100).toFixed(1));
  const rB = run(25, [100, 30, 200], 2.2);
  ok(rB.ph === r25.ph && run(25, [400, 30, -50], 0.4).ph !== r25.ph, '4c the flap\'s phase is the mast\'s place in the world (the same mast at another heading: the same phase; another mast: its own)');
  const RWs = fs.readFileSync(path.join(SRC, 'render_world.js'), 'utf8'), sf = between(RWs, 'function sockFrame()', 'kitSockFlush();\n  }');
  ok(/nearR: 400/.test(RWs) && /if \(d2 > nr2 && !third\) continue;/.test(sf) && !/\(sockN\+\+ % 3\)\) return;/.test(sf),
     '4d a sock within 400 m of the eye is written every frame (the flap runs at 1-3 Hz; every third frame stuttered it)');
  const H = fs.readFileSync(path.join(SRC, 'hangar.js'), 'utf8');
  ok(/sock\.onBeforeRender = \(\) => \{/.test(H) && /SKIT\.fabricWrite\(sockSt, now, sockG\.attributes\.position\.array/.test(H) && /sockG\.attributes\.position\.needsUpdate = true/.test(H),
     '4e the garage\'s sock flaps too (written each drawn frame at the wall clock; it was written once at t 0)'); }

// ---- 5. A RIGID THING DOES NOT SWAY (the user 10 Dec 2026, the sway seen live: "looks right now", but the rocks sway too) ------
// the real hooks (trees.js in the real three), on every collection the game ships
{ const vm = require('vm'), { boot } = require('./_fake_gl.js');
  const COLS = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'core', 'trees_pack.json'), 'utf8')).collections;
  const RIGID = ['rock', 'debris', 'cliff'], NAMED = /rock|stick|stump|cliff|trunk|branches|^log/i;
  const run = edit => { const B = boot(), THREE = B.THREE; vm.runInContext(edit(T).replace(/^'use strict';/m, ''), B.ctx);
    const L = B.ctx.TREE_LEAF, TW = B.ctx.TREE_WIND; TW.value.set(9, 4, 1, 1);
    const compile = m => { const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; m.onBeforeCompile(sh); return { w: sh.uniforms.uWind, vs: sh.vertexShader, key: m.customProgramCacheKey() }; };
    const std = () => new THREE.MeshStandardMaterial();
    const out = COLS.map(c => { const k = c.kind || 'tree', a = compile(L.hookLeaf(std(), false, c.tint || {}, 0, k)), m = L.hookLeaf(std(), false, c.tint || {}, 0, k); L.fadeHook(m);
      return { name: c.name, rigid: RIGID.includes(k), sways: [a, compile(m)].map(r => !r.w || r.w === TW || r.w.value.w !== 0), a }; });
    const s = std(); s.userData.still = true; L.fadeHook(s); const p = std(); L.fadeHook(p);   // the ring's plain copy of a rock, and a flower's card
    return { out, ring: compile(s), plant: compile(p), TW }; };
  const R = run(s => s), wrong = R.out.filter(r => r.sways.some(v => v === r.rigid)).map(r => r.name), nR = R.out.filter(r => r.rigid).length;
  ok(nR > 0 && nR < R.out.length && wrong.length === 0, '5a every rock, debris and cliff collection stands still and every plant sways, at the loader\'s hook (a placed piece) and under the fade', nR + ' rigid, ' + (R.out.length - nR) + ' plants' + (wrong.length ? '; wrong: ' + wrong.join(', ') : ''));
  const loose = COLS.filter(c => NAMED.test(c.name) && !RIGID.includes(c.kind)).map(c => c.name);
  ok(loose.length === 0, '5b nothing named a rock, stick, log, branch heap, trunk, stump or cliff is filed under a kind that sways', loose.join(', ') || undefined);
  ok(R.ring.w !== R.TW && R.ring.w.value.w === 0 && R.plant.w === R.TW, '5c the cover ring\'s plain copy of a rock (userData.still) stands still, a flower\'s card sways');
  const a = R.out.find(r => r.rigid).a, b = R.out.find(r => !r.rigid).a;
  ok(R.ring.vs === R.plant.vs && R.ring.key === R.plant.key && a.vs === b.vs && a.key === b.key, '5d still and swaying are ONE program (the same text, the same cache key): no compile more on a first visit');
  const X = run(s => s.replace('mat.userData.still = RIGID_KINDS.includes(kind);', '')), bad = X.out.filter(r => r.rigid && r.sways[0]).length;
  ok(bad === nR, '5a\' (the detector: a loader that does not mark the rigid kinds is caught)', bad + ' of ' + nR + ' sway'); }

console.log('GATE SWAY: ' + (fails ? 'FAIL (' + fails + ' of ' + checks + ')' : 'PASS'));
process.exit(fails ? 1 : 0);
