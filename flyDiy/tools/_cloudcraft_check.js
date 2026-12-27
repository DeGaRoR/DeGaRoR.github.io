// GATE CLOUDCRAFT - CRAFT-RP (A0 26 Dec: the user's demo to a real pilot - cloud laid over the DC-3 on a fast camera move, a pale
// copy of the plane in fog, "I really thought this had been fixed"). The clouds' march runs BEFORE the scene and reads the LAST
// frame's depth. WS-149 moved that read as if everything stood still in the world; WS-405 kept the aeroplane's pixels where they
// were, as if it rode with the eye. Each is right in one case only: swung round the aeroplane (the free eye, a look about) or with
// it banking under a lagging chase, its old pose stayed in the march (the fog's hole: the pale copy) and its new pose got the cloud
// behind it (laid over it by FOG-UNDER). CRAFT-RP reads the aeroplane with ITS OWN move (clouds.js RP_GLSL, craftRP).
//
// 1. THE SOURCE: the uniforms, the GLSL's two branches (the craft by its move, the world's read refused where the craft stood),
//    the game's pose every frame, the switch ?cldcraft=0, a paused pass forgets the craft.
// 2. THE CAMERA MOVES (node, no GPU): the REAL craftRP (sliced out of clouds.js and run on three's own matrices) and the shader's
//    read (a line-for-line copy of rpDepth, held to the GLSL by section 1's rows) over a scene drawn twice - last frame's depth
//    buffer, this frame's truth - an aeroplane (a DC-3-sized body of balls: a 28 m wing, a 19 m fuselage) 30 m from the eye
//    and a hillside 2 km behind. Three moves, each two frames apart: ORBIT (the eye swung 7 deg round the parked craft), CHASE (eye
//    and craft flown 2 m together and the craft yawed with the eye) and BANK (the craft rolled 6 deg under a still eye). On every ray
//    the read must be this frame's: the craft's distance where the craft is now (within 5 m: a miss beyond is the cloud behind it laid on it), never the craft where it is gone (the fog's hole). The
//    old read (WS-405, ?cldcraft=0) is run on the same rays: it MUST fail ORBIT and BANK (the mutant the gate is for).
// 3. CRAFT-MASK (A0 26 Dec night; Astra): a static thing inside the craft's sphere must not ride with the craft. The craft stamps a stencil
//    bit in its own pass; last frame's stamps are its texels (the port: a texel is the craft's when the craft is its nearest surface).
//    TAXI (the craft rolls, the eye follows and pans; a hangar-door post 4 m off the wing) and PARKED (a parked plane's wing beside
//    ours, inside the sphere): the static thing read no worse than the old read; the craft's rays as above. The mutant: CRAFT-RP
//    WITHOUT the mask (the sphere test of 26 Dec eve) must fail TAXI - it read the post as the hill behind it, 2330 m for 31 m.
//    The real shader's compile and the stencil -> mask draw on the GPU (MSAA 0 and 4) are a browser page, not this gate (tools note).
//
// Run: node tools/_cloudcraft_check.js   (contract: one final `GATE CLOUDCRAFT: PASS|FAIL`)
'use strict';
const fs = require('fs'), path = require('path');
let fails = 0, checks = 0;
const yes = (c, m) => { checks++; if (c) console.log('  ok   ' + m); else { fails++; console.log('  FAIL ' + m); } };
const ROOT = path.join(__dirname, '..');
const cj = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'clouds.js'), 'utf8');
const aj = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'app.js'), 'utf8');

console.log('1. the source');
yes(/if \(uRPP\.x > 0\.5 && !dzSky\(z0\) && dzW1\(z0\) - 1\.0 < uRPNear && texture\(uCraftM, uv\)\.r < 0\.5\) return z0;/.test(cj), 'CRAFT-MASK (2): the craft not on the ray, a near texel that was not the craft keeps WS-405\'s plain read (W2 26 Dec 22:44: without it TAXI 72/88 post rays on the hill)');
yes(/uniform mat4 uPrevDP; uniform vec4 uRPP, uPS, uPSp; uniform sampler2D uCraftM;/.test(cj), 'RP_GLSL declares the craft\'s move, its spheres and its mask');
yes(/if \(uRP\.x < 0\.5 \|\| \(uRPP\.x < 0\.5 && !dzSky\(z0\) && dzW1\(z0\) - 1\.0 < uRPNear\)\) return z0;/.test(cj), 'WS-405\'s plain read only when there is no craft move (a mirror, the garage, ?cldcraft=0)');
yes(/float bc = dot\(uPS\.xyz, d\), cc = dot\(uPS\.xyz, uPS\.xyz\) - uPS\.w \* uPS\.w, hd = bc \* bc - cc;/.test(cj), 'a ray through the craft\'s sphere');
yes(/float tS = max\(t0, 0\.3\), st = max\(\(t1 - tS\) \/ 6\.0, 0\.5\);/.test(cj) && /for \(int k = -1; k < 6; k\+\+\) \{ float tk = k < 0 \? ts : tS \+ \(float\(k\) \+ 0\.5\) \* st;/.test(cj) && /\(k >= 0 && abs\(t - tk\) > st\)\) \{ t = -1\.0; continue; \}/.test(cj) && /if \(t > 0\.0\) \{ t = max\(t, tp\); break; \} \}/.test(cj) && /float ts = dzSky\(z0\) \? -1\.0 : \(dzW1\(z0\) - 1\.0\) \/ max\(1e-4, -dv\.z\);/.test(cj), 'the craft read by its own move: a short march (this pixel\'s own depth, then six starts along its sphere), each start read twice more, kept while every read stays on it (the farther of two that hid one another)');
yes(/return wDz\(max\(1e-3, a \* t \+ b\)\);/.test(cj), 'returned in the world read\'s terms (rpW1 gives back t)');
yes(/if \(uRPP\.x > 0\.5 && !dzSky\(zw\) && texture\(uCraftM, u2\.x < 0\.0 \? u : u2\)\.r > 0\.5\) return zSky;/.test(cj) && !/dot\(pw, pw\) < uPSp\.w \* uPSp\.w/.test(cj), 'the world\'s read that lands on a texel that WAS the craft is SKY (the mask, not the sphere: a post inside it is read where it stands)');
yes(/float zc = texture\(uDepth, uc\)\.r; if \(dzSky\(zc\) \|\| texture\(uCraftM, uc\)\.r < 0\.5\) continue;/.test(cj) && /zc = texture\(uDepth, uc\)\.r; if \(dzSky\(zc\) \|\| texture\(uCraftM, uc\)\.r < 0\.5\) \{ t = -1\.0; break; \}/.test(cj), 'the craft\'s march takes only texels that were the craft (both reads)');
yes(/if \(rpOk && S\.craftRP && C && C\.m && crPrev && _cA && uCraftM\.value\) \{/.test(cj), 'no mask: no CRAFT-RP (WS-405 as before)');
yes(/const CRAFT_BIT = 0x80;/.test(cj) && /m\.stencilFunc = THREE\.AlwaysStencilFunc; m\.stencilRef = CRAFT_BIT; m\.stencilWriteMask = CRAFT_BIT;/.test(cj) && /m\.stencilZPass = THREE\.ReplaceStencilOp; \};/.test(cj), 'the craft stamps bit 0x80 (the editor\'s highlight keeps 1 and 2)');
yes(/x\.onBeforeRender = function \(rr, sc, cm, g, mat\) \{/.test(cj) && /stampOff\(m\); this\.userData\.craftSt = null;/.test(cj) && /return b0\.apply\(this, arguments\);/.test(cj) && /return a0\.apply\(this, arguments\);/.test(cj), 'PER DRAW: the flown mesh stamps in its own onBeforeRender, unstamps in onAfterRender, and chains the hooks it found (SMALL-SKIN\'s)');
yes(/mat && !mat\.stencilWrite && mat\.depthWrite !== false && !mat\.transparent && mat\.colorWrite !== false/.test(cj), 'glazing and a prop disc do not stamp (the world through the windscreen stays world); a material with its own stencil is left alone');
yes(/gl\.stencilFunc\(gl\.EQUAL, CRAFT_BIT, CRAFT_BIT\); gl\.stencilMask\(0\);/.test(cj) && /gl\.DEPTH_STENCIL_ATTACHMENT, gl\.TEXTURE_2D, td, 0\)/.test(cj) && /r\.resetState\(\); tEnd\(q\);/.test(cj), 'the mask: the scene target\'s own depth-stencil texture, one triangle with the stencil test EQUAL the bit, three\'s state reset after');
yes(/uCraftM\.value = S\.craftRP && stOn && rpOk \? craftMask\(r, target\) : null;\s*\/\/[^\n]*\n\s*stOn = craftStamp\(S\.craft\);/.test(cj), 'draw(): the mask from LAST frame\'s stamps first, then this frame\'s stamps for the scene pass after it');
yes(/if \(main\) stOn = craftStamp\(null\); if \(main\) crPrev = null;/.test(cj), 'a paused pass takes the stamps off');
yes(/cr\.o = model\.grp; \} else CLOUDS\.S\.craft = null;/.test(aj), 'the game hands its root (the flight only)');
yes(/uni\.uPrevDP = uPrevDP; uni\.uRPP = uRPP; uni\.uPS = uPS; uni\.uPSp = uPSp; uni\.uCraftM = uCraftM;/.test(cj) && /for \(const m of \[compMat, underMat, overMat\]\) Object\.assign\(m\.uniforms, \{ uPrevDP, uRPP, uPS, uPSp, uCraftM(, uStripSky)? \}\)/.test(cj), 'the march and the three composites get them');   // (re-pinned 26 Dec night: STRIP-SKY's dial joined the same assign)
yes(/craftRP\(rpOk, e\);/.test(cj) && /if \(main\) crPrev = null; if \(main\) rpN = 0;/.test(cj), 'draw() sets them for the main eye; a paused pass forgets the craft');
yes(/get\('cldcraft'\) === '0'\) S\.craftRP = 0/.test(cj), '?cldcraft=0: WS-405 as it was');
yes(/const me = model\.grp\.matrix\.elements;/.test(aj) && /cr\.r = 0\.5 \* Math\.max\(12, spN\) \+ 6;/.test(aj), 'the game hands its pose (poseModel\'s, this frame), centre and sphere every frame');

console.log('1b. the stamp per draw (node: the real stampHook and craftStamp on three objects)');
{ global.THREE = global.THREE || require(path.join(ROOT, 'vendor', 'three.min.js')); const T3 = global.THREE;
  const a = cj.indexOf('  const CRAFT_BIT = 0x80;'), b = cj.indexOf('  let mkRT = null', a);
  yes(a > 0 && b > a, 'the stamp\'s code found in clouds.js');
  const mkS = new Function('S', 'stats', 'THREE', cj.slice(a, b) + '\nreturn { craftStamp, stMeshes };');
  const stats = {}, Sx = { craftRP: 1 }, K = mkS(Sx, stats, T3);
  const shared = new T3.MeshStandardMaterial(), glass = new T3.MeshBasicMaterial({ transparent: true, depthWrite: false });
  const flown = new T3.Group(), body = new T3.Mesh(new T3.BoxGeometry(), shared), pane = new T3.Mesh(new T3.BoxGeometry(), glass); flown.add(body, pane);
  const twin = new T3.Mesh(new T3.BoxGeometry(), shared);   // the parked Cessna of the same paint: aeroskin's AERO_POOL hands it the same material
  let seen = [], skinOn = 0; body.onBeforeRender = function () { skinOn++; };   // a hook already there (SMALL-SKIN's): it must still run
  const draw = (o, m) => { o.onBeforeRender(null, null, null, o.geometry, m, null); seen.push(m.stencilWrite ? m.stencilRef : 0); o.onAfterRender(null, null, null, o.geometry, m, null); };
  const on = K.craftStamp({ o: flown }); draw(body, shared); draw(twin, shared); draw(pane, glass);
  yes(on && seen[0] === 0x80, 'the flown body\'s draw stamps 0x80 (' + seen[0] + ')');
  yes(seen[1] === 0 && !shared.stencilWrite, 'its parked twin, drawn with the SAME material, does not stamp, and the material carries no stamp between draws');
  yes(seen[2] === 0, 'the glazing (transparent, no depth write) does not stamp: the world through the windscreen stays world');
  yes(skinOn === 1, 'the hook that was there before still runs (SMALL-SKIN\'s bind swap)');
  seen = []; K.craftStamp(null); draw(body, shared);
  yes(seen[0] === 0, 'no craft (the garage, a paused pass): nothing stamps');
}
console.log('2. the camera moves (node: the real craftRP, the shader\'s read)');
global.THREE = require(path.join(ROOT, 'vendor', 'three.min.js'));
const T = THREE;
// the real craftRP, sliced out of clouds.js, its closure given as the module has it
const i0 = cj.indexOf('  function craftRP(rpOk, e) {'), i1 = cj.indexOf('\n  }\n', i0);
yes(i0 > 0 && i1 > i0, 'craftRP found in clouds.js');
const mk = new Function('S', 'uRPP', 'uPS', 'uPSp', 'uPrevDP', 'uPrevD', 'rpEye', 'THREE',
  'const uCraftM = { value: 1 }; let crPrev = null; const crPrevC = [0, 0, 0]; const _cA = new THREE.Matrix4(), _cB = new THREE.Matrix4(), _cV = new THREE.Vector3();\n' + cj.slice(i0, i1 + 4) + '\nreturn craftRP;');
const FAR = 30000, LF = Math.log2(FAR + 1);
const dzW1 = z => Math.pow(2, z * LF), wDz = w => Math.log2(1 + w) / LF, dzSky = z => z >= 0.99999;
// the craft: a DC-3-sized body of balls in its pose's frame - a 28 m wing (r 1.2) and a 19 m fuselage (r 1.4), its origin 2 m off the middle
const BALLS = []; for (let x = -14; x <= 14.01; x += 1.4) BALLS.push([new T.Vector3(x + 2, 0, 0), 1.2]); for (let z = -12; z <= 7.01; z += 1.4) BALLS.push([new T.Vector3(2, 0.6, z), 1.4]);
const SPAN = 28, CR = 0.5 * SPAN + 6, MID = new T.Vector3(2, 0, 0);
// a frame: the eye (a camera) and the craft's pose; the scene: the ball and a hillside (a plane 2 km down the first view's axis)
const hill = { n: new T.Vector3(0, 0, 1), d: 2000 };
let STATIC = null;   // TAXI: a static post (balls in the WORLD's frame), or none
const staticHit = (eye, dir) => { let t = Infinity; if (STATIC) for (const [p, rb] of STATIC) { const oc = p.clone().sub(eye), b = oc.dot(dir), h = b * b - (oc.lengthSq() - rb * rb); if (h > 0) { const s = b - Math.sqrt(h); if (s > 0 && s < t) t = s; } } return t; };
const craftHit = (eye, dir, pose) => { let t = Infinity; for (const [p, rb] of BALLS) { const oc = p.clone().applyMatrix4(pose).sub(eye), b = oc.dot(dir), h = b * b - (oc.lengthSq() - rb * rb); if (h > 0) { const s = b - Math.sqrt(h); if (s > 0 && s < t) t = s; } } return t; };
function hit(eye, dir, pose) {   // the ray's distance to the nearest surface (Infinity: sky)
  let t = staticHit(eye, dir); for (const [p, rb] of BALLS) { const oc = p.clone().applyMatrix4(pose).sub(eye), b = oc.dot(dir), h = b * b - (oc.lengthSq() - rb * rb); if (h > 0) { const s = b - Math.sqrt(h); if (s > 0 && s < t) t = s; } }
  const dn = dir.dot(hill.n); if (dn < -1e-6) { const s = -(eye.dot(hill.n) + hill.d) / dn; if (s > 0 && s < t) t = s; }
  return t;
}
const cam = (eye, look) => { const c = new T.PerspectiveCamera(60, 16 / 9, 0.1, FAR); c.position.copy(eye); c.lookAt(look); c.updateMatrixWorld(true); c.updateProjectionMatrix(); return c; };
const rotVP = c => { const m = c.matrixWorld.clone(); m.setPosition(0, 0, 0); m.invert(); m.premultiply(c.projectionMatrix); return m; };
// last frame's depth buffer, read at uv (nearest: the analytic surface at that pixel's centre on a 320x180 grid)
const W = 640, H = 360;
function depthOf(c, pose) { const inv = c.projectionMatrixInverse, mw = c.matrixWorld;
  return u => { const px = (Math.floor(u.x * W) + 0.5) / W, py = (Math.floor(u.y * H) + 0.5) / H;
    const v = new T.Vector3(px * 2 - 1, py * 2 - 1, 1).applyMatrix4(inv), dirW = v.clone().normalize().transformDirection(mw), t = hit(c.position, dirW, pose);
    if (!isFinite(t)) return 1; const axis = t * (-v.clone().normalize().z); return wDz(axis); }; }
function maskOf(c, pose) { const inv = c.projectionMatrixInverse, mw = c.matrixWorld;
  return u => { const px = (Math.floor(u.x * W) + 0.5) / W, py = (Math.floor(u.y * H) + 0.5) / H;
    const v = new T.Vector3(px * 2 - 1, py * 2 - 1, 1).applyMatrix4(inv), dirW = v.clone().normalize().transformDirection(mw), tc = craftHit(c.position, dirW, pose);
    return isFinite(tc) && tc <= hit(c.position, dirW, pose) + 1e-6; }; }
const m4v = (M, v4) => v4.clone().applyMatrix4(M);
const uvOf = (M, p, w) => { const c = m4v(M, new T.Vector4(p.x, p.y, p.z, w)); if (c.w <= 1e-6) return null; const u = { x: c.x / c.w * 0.5 + 0.5, y: c.y / c.w * 0.5 + 0.5 }; return u.x >= 0 && u.x <= 1 && u.y >= 0 && u.y <= 1 ? u : null; };
const rpTof = (z, d, M, o) => { const a = m4v(M, new T.Vector4(d.x, d.y, d.z, 0)).w, b = m4v(M, new T.Vector4(o.x, o.y, o.z, 1)).w; return a < 1e-3 ? -1 : (dzW1(z) - 1 - b) / a; };
// the shader's rpDepth, line for line (uDZ.x 0: the log depth), returning the distance t along d this frame (Infinity: sky)
function rpDepth(U, depth, mask, d, dv, uv0, mode) {
  const craft = mode !== 'old', useM = mode === 'new' || mode === 'noplain';
  const z0 = depth(uv0), near = !dzSky(z0) && dzW1(z0) - 1 < U.rpNear, toT = z => { if (dzSky(z)) return Infinity; const a = m4v(U.prevD, new T.Vector4(d.x, d.y, d.z, 0)).w, b = m4v(U.prevD, new T.Vector4(U.rp.x, U.rp.y, U.rp.z, 1)).w; return Math.max(0, (dzW1(z) - 1 - b) / a); };
  if (!craft || U.rpp.x < 0.5) { if (near) return dzSky(z0) ? Infinity : (dzW1(z0) - 1) / Math.max(1e-4, -dv.z); }   // the plain read: last frame's axis distance at this pixel
  else {
    const S = U.ps, bc = S.x * d.x + S.y * d.y + S.z * d.z, cc = S.x * S.x + S.y * S.y + S.z * S.z - S.w * S.w, hd = bc * bc - cc;
    if (hd > 0 && bc + Math.sqrt(hd) > 0) { const t0 = bc - Math.sqrt(hd), t1 = bc + Math.sqrt(hd); let t = -1, tp = -1;
      const o = new T.Vector3(U.rpp.y, U.rpp.z, U.rpp.w), ts = dzSky(z0) ? -1 : (dzW1(z0) - 1) / Math.max(1e-4, -dv.z);
      const tS = Math.max(t0, 0.3), st = Math.max((t1 - tS) / 6, 0.5);
      for (let k = -1; k < 6; k++) { const tk = k < 0 ? ts : tS + (k + 0.5) * st; if (tk < t0 - 0.5 || tk > t1 + 0.5) continue;
        let uc = uvOf(U.prevDP, d.clone().multiplyScalar(tk).add(o), 1); if (!uc) continue;
        let zc = depth(uc); if (dzSky(zc) || (useM && !mask(uc))) continue;
        t = rpTof(zc, d, U.prevDP, o); if (t < t0 - 0.5 || t > t1 + 0.5 || (k >= 0 && Math.abs(t - tk) > st)) { t = -1; continue; }
        for (let i = 0; i < 2; i++) { tp = t; uc = uvOf(U.prevDP, d.clone().multiplyScalar(t).add(o), 1); if (!uc) { t = -1; break; }
          zc = depth(uc); if (dzSky(zc) || (useM && !mask(uc))) { t = -1; break; }
          t = rpTof(zc, d, U.prevDP, o); if (t < t0 - 0.5 || t > t1 + 0.5) { t = -1; break; } }
        if (t > 0) { t = Math.max(t, tp); break; } }
      if (t > 0) return t; } }
  if (mode === 'new' && U.rpp.x > 0.5 && near && !mask(uv0)) return (dzW1(z0) - 1) / Math.max(1e-4, -dv.z);   // CRAFT-MASK (2): WS-405's plain read, a near texel that was not the craft
  const u = uvOf(U.prevD, d, 0); if (!u) return Infinity;
  const z = depth(u); const s = dzSky(z) ? 1e5 : toT(z);
  const u2 = uvOf(U.prevD, d.clone().multiplyScalar(s).add(U.rp), 1); const zw = u2 ? depth(u2) : z;
  if (useM && U.rpp.x > 0.5 && !dzSky(zw) && mask(u2 || u)) return Infinity;
  if (craft && !useM && U.rpp.x > 0.5 && !dzSky(zw)) { const tw = rpTof(zw, d, U.prevD, U.rp), pw = d.clone().multiplyScalar(tw).add(U.rp).sub(new T.Vector3(U.psp.x, U.psp.y, U.psp.z)); if (tw > 0 && pw.lengthSq() < U.psp.w * U.psp.w) return Infinity; }
  return toT(zw);
}
// one move: frame A (last) -> frame B (this); every 4th pixel of B's 320x180
function move(name, eA, lA, pA, eB, lB, pB, step) {
  const cA = cam(eA, lA), cB = cam(eB, lB), depth = depthOf(cA, pA), mask = maskOf(cA, pA), ST = step || 8;
  const S = { craftRP: 1, craft: null }, U = { prevD: rotVP(cA), rp: eB.clone().sub(eA), rpNear: eA.distanceTo(MID.clone().applyMatrix4(pA)) + 0.5 * SPAN + 10 };
  const uRPP = { value: new T.Vector4() }, uPS = { value: new T.Vector4() }, uPSp = { value: new T.Vector4() }, uPrevDP = { value: new T.Matrix4() }, uPrevD = { value: U.prevD.clone() };
  const rpEye = [eA.x, eA.y, eA.z], craftRP = mk(S, uRPP, uPS, uPSp, uPrevDP, uPrevD, rpEye, T);
  const cen = p => MID.clone().applyMatrix4(p).toArray();
  S.craft = { m: pA.elements.slice(), c: cen(pA), r: CR }; craftRP(false, { x: eA.x, y: eA.y, z: eA.z });   // frame A: kept as last
  S.craft = { m: pB.elements.slice(), c: cen(pB), r: CR }; craftRP(true, { x: eB.x, y: eB.y, z: eB.z });     // frame B
  Object.assign(U, { prevDP: uPrevDP.value, rpp: uRPP.value, ps: uPS.value, psp: uPSp.value });
  const R0 = () => ({ bad: 0, n: 0, nowCraft: 0, fine: 0, post: 0, postEdge: 0, postBad: 0 }), res = { new: R0(), nomask: R0(), noplain: R0(), old: R0() };
  for (let y = ST >> 1; y < H; y += ST) for (let x = ST >> 1; x < W; x += ST) {
    const uv = { x: (x + 0.5) / W, y: (y + 0.5) / H }, v = new T.Vector3(uv.x * 2 - 1, uv.y * 2 - 1, 1).applyMatrix4(cB.projectionMatrixInverse), dv = v.clone().normalize(), d = dv.clone().transformDirection(cB.matrixWorld);
    const truth = hit(eB, d, pB), onPost = STATIC && staticHit(eB, d) <= truth + 1e-6 && isFinite(truth), craftNow = !onPost && isFinite(truth) && truth < 200;
    // (the craft's silhouette: a post ray beside the craft's edge on the depth grid now, or whose point the craft hid from the last frame's eye - no
    //  frame before knows it, for any read (the craft rows tolerate theirs); set aside for every read alike, counted on the line)
    let edge = false;
    if (onPost) { for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const v2 = new T.Vector3((uv.x + ox / W) * 2 - 1, (uv.y + oy / H) * 2 - 1, 1).applyMatrix4(cB.projectionMatrixInverse).normalize().transformDirection(cB.matrixWorld); if (isFinite(craftHit(eB, v2, pB))) edge = true; }
      const pP = d.clone().multiplyScalar(truth).add(eB), dA = pP.clone().sub(eA), LA = dA.length(); dA.divideScalar(LA); if (craftHit(eA, dA, pA) < LA - 0.05) edge = true; }
    for (const k of ['new', 'nomask', 'noplain', 'old']) {
      const t = rpDepth(U, depth, mask, d, dv, uv, k), r = res[k]; r.n++;
      if (onPost && edge) { r.postEdge++; continue; }
      if (onPost) { r.post++; if (!(Math.abs(t - truth) <= Math.max(2, 0.1 * truth))) r.postBad++; if (process.env.DIAG) console.log('    post ' + k + ' x' + x + ' y' + y + ' truth ' + truth.toFixed(1) + ' got ' + (t > 1e4 ? 'SKY' : t.toFixed(1))); continue; }   // the post: read where IT is (2 m or 10 %: the fog's mist before it)
      if (craftNow) { r.nowCraft++; const e = Math.abs(t - truth); if (!(e <= 5)) { r.bad++; if (process.env.DIAG && k === 'new') console.log('    ' + name + ' ' + k + ' x' + x + ' y' + y + ' truth ' + truth.toFixed(1) + ' got ' + t.toFixed(1)); } else if (e > 0.6) r.fine++; }   // the craft now: its distance (a miss > 5 m is a cloud on it; 0.6-5 m the 640x360 grid's texel on a curved skin, counted apart)
      else if (t < 200) { r.bad++; if (process.env.DIAG && k === 'new') console.log('    ' + name + ' ' + k + ' x' + x + ' y' + y + ' truth ' + truth.toFixed(1) + ' got craft ' + t.toFixed(1)); }                                                                        // no craft now: never a craft's depth
    }
  }
  console.log('  ' + name.padEnd(6) + ' new: ' + res.new.bad + ' wrong of ' + res.new.n + ' rays (' + res.new.nowCraft + ' on the craft now, ' + res.new.fine + ' off 0.6-5 m); old (WS-405): ' + res.old.bad + ' wrong' + (STATIC ? '; the static thing (' + res.new.post + ' rays, ' + res.new.postEdge + ' on the craft\'s silhouette set aside): new ' + res.new.postBad + ' off, without the mask ' + res.nomask.postBad + ', old ' + res.old.postBad + ' off' : ''));
  return res;
}
const P = (x, y, z, yaw, roll) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, yaw || 0, roll || 0, 'YXZ')), new T.Vector3(1, 1, 1));
const C0 = new T.Vector3(0, 0, -30), pose0 = P(0, 0, -30, 0.3, 0);
const orb = a => new T.Vector3(30 * Math.sin(a), 4, -30 + 30 * Math.cos(a)).add(new T.Vector3(0, 0, 0));
const rO = move('ORBIT', orb(0.0), C0, pose0, orb(0.12), C0, pose0);   // 7 deg a frame: a fast swing of the look-about
const rC = move('CHASE', new T.Vector3(0, 3, 0), new T.Vector3(0, 0, -60), P(0, 0, -30, 0.3, 0), new T.Vector3(-0.4, 3, -2), new T.Vector3(-1.2, 0, -62), P(-0.4, 0, -32, 0.3 + 0.0133, 0));
// TAXI: the craft rolls 1.5 m a frame along -z, the eye follows 20 m behind and pans 3 deg; a post 4 m off the wing, inside the sphere
STATIC = []; for (let y = -2; y <= 6.01; y += 0.5) STATIC.push([new T.Vector3(16, y, -36), 0.75]);   // a hangar door's post
const tE = (k, a) => new T.Vector3(-8 * Math.sin(a), 3, -30 + 22 - k * 1.5), tL = (k, a) => new T.Vector3(40 * Math.sin(a), 0, -30 - k * 1.5 - 40 * Math.cos(a));
const rT = move('TAXI', tE(0, 0), tL(0, 0), P(0, 0, -30, 0, 0), tE(1, 0.05), tL(1, 0.05), P(0, 0, -31.5, 0, 0), 4);
// PARKED: the same roll and pan past a parked plane's wing (balls r 1, 12 m long, its tip 4 m off ours, 2 m higher), inside the sphere
STATIC = []; for (let x = 18; x <= 30.01; x += 1.0) STATIC.push([new T.Vector3(x, 2, -33), 1.0]);
const rP = move('PARKED', tE(0, 0), tL(0, 0), P(0, 0, -30, 0, 0), tE(1, 0.05), tL(1, 0.05), P(0, 0, -31.5, 0, 0), 4);
STATIC = null;
const rB = move('BANK', new T.Vector3(0, 3, 0), new T.Vector3(0, 0, -60), P(0, 0, -30, 0.3, 0), new T.Vector3(0, 3, 0), new T.Vector3(0, 0, -60), P(0, 0, -30, 0.3, 0.105));
for (const [n, r] of [['ORBIT', rO], ['CHASE', rC], ['BANK', rB], ['TAXI', rT], ['PARKED', rP]]) yes(r.new.nowCraft > 20 && r.new.bad <= Math.ceil(0.05 * r.new.nowCraft), n + ': the clouds read this frame\'s craft (' + r.new.bad + ' wrong by > 5 m or craft for sky, <= 5 % of ' + r.new.nowCraft + ': texels on its silhouette, and points it hid from itself last frame - no frame before knows them)');
for (const [n, r, what] of [['TAXI', rT, 'a hangar door\'s post'], ['PARKED', rP, 'a parked plane\'s wing']]) yes(r.new.post > 20 && r.new.postBad <= Math.max(r.old.postBad, Math.ceil(0.05 * r.new.post)), n + ' (Astra): ' + what + ' inside the craft\'s sphere is read where it stands (' + r.new.postBad + ' of ' + r.new.post + ' rays off by > 2 m / 10 %; the old read ' + r.old.postBad + ') - it does not ride with the craft');
yes(rT.noplain.postBad > Math.max(rT.old.postBad, Math.ceil(0.05 * rT.new.post)), 'the mutant: the mask without WS-405\'s near read (picfix-mask-1, W2 26 Dec 22:44) fails TAXI (' + rT.noplain.postBad + ' of ' + rT.new.post + ' post rays off)');
yes(rT.nomask.postBad > Math.max(rT.old.postBad, Math.ceil(0.05 * rT.new.post)), 'the mutant: CRAFT-RP without the mask (26 Dec eve\'s sphere test) fails TAXI (' + rT.nomask.postBad + ' of ' + rT.new.post + ' post rays off) - the gate sees what the mask is for');
yes(rO.old.bad > 0.1 * rO.new.nowCraft && rB.old.bad > 0.1 * rB.new.nowCraft, 'the mutant: WS-405\'s plain read fails ORBIT (' + rO.old.bad + ') and BANK (' + rB.old.bad + '), > 10 % of the craft\'s rays - the gate sees the defect it guards');

console.log('  ' + (checks - fails) + '/' + checks + ' rows');
console.log('GATE CLOUDCRAFT: ' + (fails ? 'FAIL' : 'PASS'));
