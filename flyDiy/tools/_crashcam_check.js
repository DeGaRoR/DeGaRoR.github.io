#!/usr/bin/env node
// GATE CRASHCAM - THE CAMERA AFTER A CRASH (B22, 26 Dec 2026).
//
// Part 1, the hand (the user, 26 Dec: "ensure that the auto rotation after crash can be stopped with manual controls
// override"). After the cabin round the eye is crushed the cockpit view cuts to the orbit and the orbit drifts round the
// wreck (G1868: WK.drift, WRECK_DRIFT). It stopped only when the VIEW changed - a drag stays in the orbit, so the player
// could not stop it by hand. Now ANY camera input stops it at once and for good (until the next crash arms it):
//   pointer  a press on the view (mouse button or touch)        pan    the middle / right drag (panD)
//   drag     a one-pointer orbit drag (mouse)                   wheel  the wheel
//   touch    a one-finger orbit drag                            view   the view key (viewNext), the eye button, the view pills
//   pinch    a two-finger pinch                                 stick  a stick's look hat / axes (headLook*, headYaw, headPitch)
// THE CHECKS (on src/viewer/app.js, the shipped source):
//   1. one row per kind: its handler calls camHand('<kind>') (where it is written, not merely somewhere);
//   2. camHand / camHandStick run here on a stub: every kind stops the drift and names itself; a second input changes
//      nothing; a centred stick (|v| <= 0.05) does not stop it, a look on the hat does;
//   3. the drift only turns while WK.drift, and the crash cut is still what arms it (flCamMode('orbit'); WK.drift = true);
//   4. only the turn stops: camHand writes WK alone (no az / azT / el / dist), so the picture cannot jump.
// Part 2, the calm crash camera and the chase past the vertical (b22, A0's design for the user, 26 Dec; the user's 'camera spins'):
//   5. the tumbles (the motions written here, each named; a recorded tumble from the game joins them when one is taken):
//      a cartwheel whose body yaw spins 3 rad/s, a break-up whose pieces fly 30 m and stop, a dive held at 88-92 degrees,
//      a loop at 0.8 rad/s, a level turn - the eye's turn rate under the limit (crashPose: <= azMax 0.5 rad/s; the chase:
//      <= CHASE_TURN 2.5 rad/s, the level turn unchanged) where the old chase (atan2 of the tail) jumped half turns;
//      the crash eye 1.5x back, level (camera.up the vertical), clear of the ground (the slide), the drift once still,
//      no turn of its own once the hand took it;
//   6. the wiring: crashCamFrame before the chase's writes, the trigger (the solver's crash verdict, or on its back by the
//      ground), the piece (WK.dm's largest), the trees (world.treeHits, crown cylinders, ~5 Hz), ?crashcam=0, camHand handing it over, the blend back over 1.5 s, the unwrap.
//   node tools/_crashcam_check.js [--selftest]   -> "GATE CRASHCAM: PASS|FAIL"
//   --selftest: each kind's call taken out of its handler, a camHand that leaves the drift on, one that moves the eye,
//   a stick that stops on noise, and the cut that no longer arms the drift must each go red.
'use strict';
const fs = require('fs'), path = require('path');
const APP = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'app.js'), 'utf8');
const SELF = process.argv.includes('--selftest');

// the body of the first block that opens at `head` (brace-matched; strings and comments are not parsed - the handlers
// here carry no unbalanced brace in either)
function bodyAt(src, head, from) {
  const i = src.indexOf(head, from || 0); if (i < 0) return null;
  const o = src.indexOf('{', i + head.length - 1); if (o < 0) return null;
  let d = 0;
  for (let k = o; k < src.length; k++) { const c = src[k]; if (c === '{') d++; else if (c === '}' && --d === 0) return src.slice(o, k + 1); }
  return null;
}
function fnSrc(src, name) {
  const i = src.indexOf('function ' + name + '('); if (i < 0) return null;
  const b = bodyAt(src, 'function ' + name + '(', i); return b ? src.slice(i, src.indexOf(b, i)) + b : null;
}
function constSrc(src, name) {   // `const name = (...) => { ... };`
  const i = src.indexOf('const ' + name + ' = '); if (i < 0) return null;
  const b = bodyAt(src, 'const ' + name + ' = ', i); return b ? src.slice(i, src.indexOf(b, i)) + b + ';' : null;
}

function check(app, say) {
  let fails = 0;
  const ok = (c, what, info) => { if (!c) fails++; if (say) console.log('  ' + (c ? 'ok  ' : 'FAIL') + ' ' + what + (info !== undefined ? '  (' + info + ')' : '')); };
  const kinds = (() => { const m = /const CAM_HAND_KINDS = \[([^\]]*)\]/.exec(app); return m ? m[1].split(',').map(x => x.trim().replace(/'/g, '')) : []; })();
  ok(kinds.join(',') === 'pointer,drag,touch,pinch,pan,wheel,view,stick', '0 the kinds of camera input, declared', kinds.join(','));
  // 1. each handler
  const down = bodyAt(app, "canvas.addEventListener('pointerdown', e =>");
  const move = bodyAt(app, "canvas.addEventListener('pointermove', e =>");
  const wheel = bodyAt(app, "canvas.addEventListener('wheel', e =>");
  const next = bodyAt(app, 'function flCamNext()');
  const pan = move && bodyAt(move, 'if (panD)');
  const one = move && bodyAt(move, 'if (touches.size === 1)');
  const two = move && bodyAt(move, 'else if (touches.size === 2)');
  ok(!!down && /camHand\('pointer'\)/.test(down), "1 pointer: a press on the view (mouse or touch) stops the drift");
  ok(!!one && /camHand\(e\.pointerType === 'touch' \? 'touch' : 'drag'\)/.test(one) && /azT \+=/.test(one), "1 drag: the one-pointer orbit drag stops it");
  ok(!!one && /'touch'/.test(one), "1 touch: ...and the one-finger drag, named as a touch");
  ok(!!two && /camHand\('pinch'\)/.test(two), "1 pinch: the two-finger pinch stops it");
  ok(!!pan && /camHand\('pan'\)/.test(pan), "1 pan: the middle / right drag stops it");
  ok(!!wheel && /camHand\('wheel'\)/.test(wheel), "1 wheel: the wheel stops it");
  ok(!!next && /camHand\('view'\)/.test(next) && /o => \{ camHand\('view'\); flCamMode\(o\.value\); \}/.test(app), "1 view: the view key / eye button (flCamNext) and the view pills stop it");
  ok(/if \(WK\.drift && camHandStick\(\)\) camHand\('stick'\);/.test(app), "1 stick: a stick's look (hat / axes) stops it, each frame the drift runs");
  // 2. the functions themselves, on a stub
  const src = [fnSrc(app, 'camHand'), constSrc(app, 'camHandStick')];
  ok(src.every(Boolean), '2 camHand and camHandStick found');
  if (src.every(Boolean)) {
    const run = (vals) => {
      const window = { FLYDIY_INPUT: { val: k => (vals && vals[k]) || 0 } }, WK = { drift: true, handBy: null }, eye = { az: 1, azT: 1.2, el: 0.2, dist: 9 }, CRASH_CAM = { S: {}, hand: null };
      const f = new Function('window', 'WK', 'eye', 'CRASH_CAM', src.join('\n') + '\nreturn { camHand, camHandStick };')(window, WK, eye, CRASH_CAM);
      return { f, WK, eye, CC: CRASH_CAM };
    };
    let allStop = true, named = true, still = true, eyeKept = true;
    for (const k of kinds) { const r = run(); r.f.camHand(k); allStop = allStop && r.WK.drift === false && r.CC.hand === k; named = named && r.WK.handBy === k;
      r.f.camHand('wheel'); still = still && r.WK.drift === false && r.WK.handBy === k;
      eyeKept = eyeKept && r.eye.az === 1 && r.eye.azT === 1.2 && r.eye.el === 0.2 && r.eye.dist === 9; }
    ok(allStop && named, '2 every kind stops the drift and the crash camera\'s own turn, and names itself', kinds.length + ' kinds');
    ok(still, '2 ...a second input changes nothing (it stays stopped, the first hand named)');
    const centred = run({ headYaw: 0.04, headLookL: 0.03 }).f.camHandStick(), looked = run({ headLookL: 0.6 }).f.camHandStick(), axis = run({ headPitch: -0.3 }).f.camHandStick();
    ok(!centred && looked && axis, '2 a centred stick does not stop it; the hat or a look axis does', [centred, looked, axis].join(' '));
    // 4. only the turn
    ok(eyeKept && !/\b(az|azT|el|elT|dist|distT)\s*[-+*]?=/.test(src[0]), '4 camHand touches WK alone - the eye eases to where it was going (no jump)');
  }
  // 3. the drift and its arming
  ok(/if \(WK\.drift\) \{ if \(cam\.mode === 'orbit'\) azT \+= WRECK_DRIFT \* frameDt\(\); else WK\.drift = false; \}/.test(app), '3 the drift turns only while WK.drift (and ends when the view leaves the orbit, as before)');
  ok(/flCamMode\('orbit'\); WK\.drift = true;/.test(app), '3 the crushed-cabin cut still arms it (the next crash starts it again)');
  // 5. the tumbles, on the pure functions
  const grabFn = h => { const i = app.indexOf(h); if (i < 0) return null; const b = bodyAt(app, h, i); return b ? app.slice(i, app.indexOf(b, i)) + b : null; };
  const cpS = grabFn('function crashPose('), chS = grabFn('function chaseHdg('), turnM = /const CHASE_TURN = ([\d.]+);/.exec(app), dialM = /k: ([\d.]+), azMax: ([\d.]+), elMax: ([\d.]+), distK: ([\d.]+), el0: ([\d.]+), elTop: ([\d.]+), clear: ([\d.]+), pk: ([\d.]+), drift: ([\d.]+), still: ([\d.]+), blend: ([\d.]+)/.exec(app);
  ok(!!(cpS && chS && turnM && dialM), '5 crashPose, chaseHdg, CHASE_TURN and the crash camera\'s dials found');
  if (cpS && chS && turnM && dialM) {
    const F = new Function('const wrapPi = a => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));\n' + cpS + '\n' + chS + '\nreturn { crashPose, chaseHdg, wrapPi };')();
    const treeM = /elTree: ([\d.]+), cutPad: ([\d.]+)/.exec(app);
    const P = { elTree: treeM ? +treeM[1] : NaN, cutPad: treeM ? +treeM[2] : NaN, k: +dialM[1], azMax: +dialM[2], elMax: +dialM[3], distK: +dialM[4], el0: +dialM[5], elTop: +dialM[6], clear: +dialM[7], pk: +dialM[8], drift: +dialM[9], still: +dialM[10] };
    const TURN = +turnM[1], dt = 1 / 60, W = F.wrapPi;
    // the chase: the old (atan2 of the tail, every frame) against the new (held past 70 deg, the turn limited as flCamera does)
    const chase = att => { let H = null, po = null, mo = 0, mn = 0, jumps = 0;
      for (let i = 0; i < 480; i++) { const xA = att(i * dt), o = Math.atan2(xA[2], xA[0]), h = F.chaseHdg(xA, H), pH = H;
        H = H == null ? h : H + Math.max(-TURN * dt, Math.min(TURN * dt, W(h - H)));
        if (po != null) { const so = Math.abs(W(o - po)); mo = Math.max(mo, so / dt); if (so > 1) jumps++; mn = Math.max(mn, Math.abs(W(H - pH)) / dt); } po = o; }
      return { old: +mo.toFixed(2), jumps, now: +mn.toFixed(2) }; };
    const dive = chase(t => { const p = (90 + 2 * Math.sin(2 * Math.PI * 1.5 * t)) * Math.PI / 180; return [-Math.cos(p), Math.sin(p), 0.002]; });
    const loop = chase(t => { const th = 0.8 * t; return [-Math.cos(th), -Math.sin(th), 0.001]; });
    const turn = chase(t => [-Math.cos(0.3 * t), 0, -Math.sin(0.3 * t)]);
    ok(dive.jumps > 5 && dive.now <= 0.01, '5 a dive held at 88-92 deg: the chase holds its heading (the old one jumped half turns)', 'old ' + dive.old + ' rad/s, ' + dive.jumps + ' jumps; now ' + dive.now);
    ok(loop.jumps >= 1 && TURN <= 3 && loop.now <= TURN + 1e-6, '5 a loop: the reversal at its top is a swing under ' + TURN + ' rad/s (the limit itself <= 3), never a jump', 'old ' + loop.old + ', ' + loop.jumps + ' jumps; now ' + loop.now);
    ok(Math.abs(turn.now - 0.3) < 0.01 && turn.jumps === 0, '5 a level turn: the chase follows it as before (0.3 rad/s)', 'now ' + turn.now);
    // the crash camera on a cartwheel / break-up: the body yaw spins 3 rad/s (the old chase turned with it); the piece flies 30 m and stops
    const D = 12 * 0.62, G = () => 0, S = { p: [0, 1, 0], az: 1, el: 0.15, dist: D, dir: 1 + W(Math.PI - 1), stillT: 0 };
    let maxAz = 0, maxEl = 0, low = 1e9, lastAz = S.az;
    for (let i = 0; i < 600; i++) { const t = i * dt, sp = t < 3 ? 20 * (1 - t / 3) : 0, x = -(t < 3 ? 20 * t - 10 * t * t / 3 : 30);
      const a0 = S.az, e0 = S.el; F.crashPose(S, { p: [x, 1 + (t < 3 ? 2 * Math.abs(Math.sin(3 * t)) : 0), 0], sp, r: 4, D, g: G, block: null, hand: false }, P, dt);
      maxAz = Math.max(maxAz, Math.abs(S.az - a0) / dt); maxEl = Math.max(maxEl, Math.abs(S.el - e0) / dt);
      if (i > 120) low = Math.min(low, S.p[1] + S.dist * Math.sin(S.el)); lastAz = S.az; }
    ok(maxAz <= P.azMax + 1e-6 && maxEl <= P.elMax + 1e-6, '5 a cartwheel (body yaw 3 rad/s) and break-up: the crash eye turns <= ' + P.azMax + ' rad/s, rises <= ' + P.elMax, 'az ' + maxAz.toFixed(3) + ', el ' + maxEl.toFixed(3) + ' (the old chase: 3 rad/s with the airframe)');
    const want = Math.max(P.distK * D, 3 * 4);   // (1.5x the chase's distance, or 3x the piece's half size when it is bigger)
    ok(Math.abs(S.dist - want) < 0.05 && low >= P.clear - 0.3, '5 ...1.5x back (or 3x the piece) and clear of the ground', 'dist ' + S.dist.toFixed(2) + ' of ' + want.toFixed(2) + ', the eye >= ' + low.toFixed(2) + ' m up');
    const az5 = S.az; for (let i = 0; i < 120; i++) F.crashPose(S, { p: [-30, 1, 0], sp: 0, r: 4, D, g: G, block: null, hand: false }, P, dt);
    ok(S.az > az5 + 0.05 && S.az - az5 < P.drift * 2 + 0.05, '5 the wreck still: the slow drift round it', ((S.az - az5) / 2).toFixed(3) + ' rad/s');
    const H = Object.assign({}, S, { p: S.p.slice() }), azH = H.az, elH = H.el; for (let i = 0; i < 120; i++) F.crashPose(H, { p: [-30, 1, 0], sp: 0, r: 4, D, g: G, block: null, hand: true }, P, dt);
    ok(H.az === azH && H.el === elH, '5 the hand took it: no turn and no rise of its own (the drift stopped)');
    const Hi = { p: [0, 1, 0], az: 0, el: 0.1, dist: D, dir: 0, stillT: 0 }; for (let i = 0; i < 240; i++) F.crashPose(Hi, { p: [0, 1, 0], sp: 0, r: 4, D, g: (x) => (x > 4 ? 6 : 0), block: null, hand: false }, P, dt);
    const eyeX = Hi.p[0] + Hi.dist * Math.cos(Hi.el), eyeY = Hi.p[1] + Hi.dist * Math.sin(Hi.el);
    ok(eyeY >= 6 + P.clear - 0.3, '5 a 6 m bank 4 m behind the wreck: the eye slides up over it, the speed limit kept', 'eye ' + eyeY.toFixed(2) + ' m, el ' + Hi.el.toFixed(2));
    // a tree 10 m from the wreck on the eye's side, 12 m tall (a crown of 4 m): the eye rises until it sees past it, on the tree frames' floor between
    const tree = (px, py, pz) => (x, y, z) => { const dx = x - px, dz = z - pz, L2 = dx * dx + dz * dz, u = Math.max(0, Math.min(1, ((10 - px) * dx + (0 - pz) * dz) / L2));
      const qx = px + dx * u - 10, qz = pz + dz * u, qy = py + (y - py) * u; return u > 0.08 && qx * qx + qz * qz < 4 * 4 && qy > 0 && qy < 12; };
    const Tr = { p: [0, 1, 0], az: 0, el: 0.32, dist: P.distK * D, dir: 0, stillT: 0 }; let blockedAt = 0, tm = 0;
    for (let i = 0; i < 300; i++) { tm += dt; const ask = tm >= 0.2; if (ask) tm = 0;
      F.crashPose(Tr, { p: [0, 1, 0], sp: 1, r: 4, D, g: G, block: ask ? tree(0, 1, 0) : null, hand: false }, P, dt);   // (sp 1: still settling - no drift carrying the eye off the tree's line)
      if (i > 260 && tree(0, 1, 0)(Tr.p[0] + Tr.dist * Math.cos(Tr.el) * Math.cos(Tr.az), Tr.p[1] + Tr.dist * Math.sin(Tr.el), Tr.p[2] + Tr.dist * Math.cos(Tr.el) * Math.sin(Tr.az))) blockedAt++; }
    ok(Number.isFinite(P.elTree) && P.elTree < P.elTop && Tr.el > P.el0 + 0.2 && Tr.el <= P.elTree + 1e-6 && Tr.cut === true,
      '5 a tree between the eye and the wreck: the eye rises to elTree at most (not over the canopy) and asks the cut (B22b: a wreck under the crowns is not seen from above them)',
      'el ' + Tr.el.toFixed(2) + ' (elTree ' + P.elTree + '), cut ' + Tr.cut + ', frames behind the crown ' + blockedAt);
    // the same tree 20 m off to the side: no rise, no cut
    const side = (px, py, pz) => (x, y, z) => { const dx = x - px, dz = z - pz, L2 = dx * dx + dz * dz, u = Math.max(0, Math.min(1, ((10 - px) * dx + (20 - pz) * dz) / L2));
      const qx = px + dx * u - 10, qz = pz + dz * u - 20, qy = py + (y - py) * u; return u > 0.08 && qx * qx + qz * qz < 4 * 4 && qy > 0 && qy < 12; };
    const Ts = { p: [0, 1, 0], az: 0, el: 0.32, dist: P.distK * D, dir: 0, stillT: 0 }; tm = 0;
    for (let i = 0; i < 300; i++) { tm += dt; const ask = tm >= 0.2; if (ask) tm = 0; F.crashPose(Ts, { p: [0, 1, 0], sp: 1, r: 4, D, g: G, block: ask ? side(0, 1, 0) : null, hand: false }, P, dt); }
    ok(Math.abs(Ts.el - P.el0) < 0.01 && !Ts.cut, '5 a tree off to the side: no rise, no cut', 'el ' + Ts.el.toFixed(2) + ', cut ' + Ts.cut);
    // a 6 m bank AND a tree: the ground still lifts the eye past elTree (the cut is for the crowns only)
    const Gb = { p: [0, 1, 0], az: 0, el: 0.1, dist: D, dir: 0, stillT: 0 }; tm = 0;
    for (let i = 0; i < 300; i++) { tm += dt; const ask = tm >= 0.2; if (ask) tm = 0; F.crashPose(Gb, { p: [0, 1, 0], sp: 0, r: 4, D, g: x => (x > 4 ? 8 : 0), block: ask ? side(0, 1, 0) : null, hand: false }, P, dt); }
    ok(Gb.p[1] + Gb.dist * Math.sin(Gb.el) >= 8 + P.clear - 0.3, '5 a bank behind the wreck still lifts the eye over it (to elTop if need be)', 'el ' + Gb.el.toFixed(2));
  }
  // 5b. the near plane: set by the crash camera only above CAM_NEAR, given back only if it set it
  const cnS = grabFn('function crashNear(');
  ok(!!cnS, '5b crashNear found');
  if (cnS) {
    const N = new Function('let near = 0.5; const CAM_NEAR = 0.5, CRASH_CAM = { near: 0 }; const setNear = n => { near = n; };\n' + cnS + '\nreturn { crashNear, get near() { return near; }, set near(v) { near = v; }, C: CRASH_CAM };')();
    N.crashNear(7.2); const a1 = N.near; N.crashNear(7.6); const a2 = N.near; N.crashNear(0); const a3 = N.near;
    N.near = 0.06; N.crashNear(0); const a4 = N.near; N.crashNear(0.3); const a5 = N.near;
    ok(a1 === 7.2 && a2 === 7.6 && a3 === 0.5 && a4 === 0.06 && a5 === 0.06, '5b the cut set and followed, CAM_NEAR given back; a near the wheel set (0.06) left alone, none under CAM_NEAR',
      [a1, a2, a3, a4, a5].join(' / '));
  }
  // 5c. B22e: the cut's depth - the main piece's front node along the view (the eye's depth axis), never another piece's
  const cfrS = grabFn('function crashFront(');
  ok(!!cfrS, '5c crashFront found');
  if (cfrS) {
    const mk = b => new Function('let ccBest = ' + b + '; const sim = { n: 5, p: [-2, 0, 0, 0, 0.5, 0, 1.5, 0, 0.3, 4, 0, 0, 0, 2.5, 0] }, WK = { dm: { pc: [1, 1, 1, 2, 1] } };\n' + cfrS + '\nreturn crashFront;')();
    const side = mk(1)({ p: [0, 0, 0], az: 0, el: 0, dist: 10 }), top = mk(1)({ p: [0, 0, 0], az: 0, el: Math.PI / 2, dist: 10 }), all = mk(-1)({ p: [0, 0, 0], az: 0, el: 0, dist: 10 });
    const ang = mk(1)({ p: [0, 0, 0], az: Math.PI, el: 0, dist: 10 });
    ok(Math.abs(side - 8.5) < 1e-9 && Math.abs(top - 7.5) < 1e-9 && Math.abs(all - 6) < 1e-9 && Math.abs(ang - 8) < 1e-9,
      '5c the cut\'s depth: the main piece\'s front node along the view (side 8.5, from above 7.5, from behind 8), every node with no pieces (6), never a piece that flew off',
      'side ' + side + ', top ' + top + ', behind ' + ang + ', all ' + all);
  }
  // 5d. B22f: the cut never reaches the ground the view's lower edge meets - against the ray itself (traced here, not the formula)
  const gcS = grabFn('function crashGroundCap('), gkM = /groundK: ([\d.]+)/.exec(app);
  ok(!!(gcS && gkM), '5d crashGroundCap and groundK found');
  if (gcS && gkM) {
    const GC = new Function('const CRASH_CAM = { groundK: ' + gkM[1] + ' };\n' + gcS + '\nreturn crashGroundCap;')();
    const edge = (S, fov, gy) => { const c = Math.cos(S.el), ex = S.dist * c * Math.cos(S.az), ey = S.p[1] + S.dist * Math.sin(S.el), ez = S.dist * c * Math.sin(S.az);
      const f = [-ex / S.dist, (S.p[1] - ey) / S.dist, -ez / S.dist], hf = fov * Math.PI / 360;   // the view axis; the lower edge: f tipped down by half the fov
      const hz = Math.hypot(f[0], f[2]), up = [-f[1] * f[0] / hz, hz, -f[1] * f[2] / hz], d = [f[0] * Math.cos(hf) - up[0] * Math.sin(hf), f[1] * Math.cos(hf) - up[1] * Math.sin(hf), f[2] * Math.cos(hf) - up[2] * Math.sin(hf)];
      if (d[1] >= 0) return Infinity; const tR = (gy - ey) / d[1]; return tR * (d[0] * f[0] + d[1] * f[1] + d[2] * f[2]); };   // the hit's depth along the axis
    const rows = [[0.75, 50, -1], [0.32, 50, 0], [1.1, 60, -3], [0.15, 40, -1.5]].map(([el, fov, gy]) => { const S = { p: [0, 0, 0], az: 0.7, el, dist: 14.3 };
      return { cap: GC(S, fov, () => gy), hit: edge(S, fov, gy) }; });
    const under = GC({ p: [0, 0, 0], az: 0, el: 0.3, dist: 10 }, 50, () => 9), skyward = GC({ p: [0, 10, 0], az: 0, el: -0.5, dist: 10 }, 50, () => -1);
    const wreckHigh = GC({ p: [0, 0, 0], az: 0, el: 0.75, dist: 14.3 }, 50, (x) => (Math.abs(x) < 1e-6 ? -0.2 : -3)), wreckLow = GC({ p: [0, 0, 0], az: 0, el: 0.75, dist: 14.3 }, 50, () => -3);
    ok(rows.every(r => r.cap <= r.hit + 1e-9 && r.cap >= 0.6 * r.hit) && under === 0 && skyward === Infinity && wreckHigh < wreckLow,
      '5d the cut short of the depth where the view\'s lower edge meets the ground (traced), none with the eye under it, unbounded looking up, the higher ground (the wreck\'s) ruling',
      rows.map(r => r.cap.toFixed(2) + '/' + r.hit.toFixed(2)).join(' ') + ', under ' + under + ', up ' + skyward + ', wreck ground ' + wreckHigh.toFixed(2) + ' < ' + wreckLow.toFixed(2));
  }
  // 6. the wiring
  const cf = bodyAt(app, 'function crashCamFrame(yU, D)'), fc = bodyAt(app, 'function flCamera()');
  ok(!!fc && fc.indexOf('crashCamFrame(yU, D)') > 0 && fc.indexOf('crashCamFrame(yU, D)') < fc.indexOf("if (cam.mode === 'chase') {"), '6 the crash camera runs before the chase writes its heading');
  ok(!!cf && /flDmg && flDmg\.crashed/.test(cf) && /yU\[1\] < 0\.2 && hudAgl\(\) < 6/.test(cf), '6 the trigger: the solver\'s crash verdict (a break, a break-up, past 9 g), or on its back / side by the ground');
  ok(!!cf && /crashPiece\(D\)/.test(cf) && /WK\.dm = D;/.test(app) && /Dm\.pc\[i\] === best/.test(app), '6 it looks at the largest piece still in one (the wreck\'s piece record)');
  ok(!!cf && /camera\.up\.set\(0, 1, 0\)/.test(cf) && /C\.travel = Math\.atan2\(-v\[2\], -v\[0\]\)/.test(cf), '6 a level horizon; the direction from the travel BEFORE the hit');
  ok(/crashcam=0/.test(app) && /if \(!C\.on \|\|/.test(cf || ''), '6 ?crashcam=0: the camera as before');
  ok(/if \(CRASH_CAM\.S && !CRASH_CAM\.hand\) CRASH_CAM\.hand = kind;/.test(app), '6 any camera input (camHand) hands the crash camera over too');
  ok(/S\.fly > 1\) \{ C\.from = /.test(cf || '') && /blend: 1\.5/.test(app) && /CB\.out > 0 && CB\.from/.test(app), '6 it flies on: the chase back over 1.5 s');
  ok(/if \(cam\.mode === 'chase' \|\| cam\.mode === 'wing'\) azT = az \+ wrapPi\(azT - az\);/.test(app) && /flChaseH = flChaseH == null \? h : flChaseH \+ Math\.max\(-CHASE_TURN/.test(app), '6 the chase: never more than half a turn from the eye, its turn under CHASE_TURN');
  const tb = bodyAt(app, 'function crashTreeBlock(px, py, pz)');
  ok(!!tb && /world\.treeHits/.test(tb) && /R = Math\.max\(1\.5, \(top - foot\) \/ 3\)/.test(tb) && /block: askTrees \? crashTreeBlock\(/.test(app) && /S\.treeT >= 0\.2/.test(app), '6 the trees: world.treeHits\' drawn trunks as crown cylinders, asked ~5 Hz');
  ok(!!cf && /crashNear\(S\.cut && !C\.hand \? Math\.min\(crashFront\(S\) - C\.cutPad,/.test(cf) && /crashGroundCap\(S, camera\.fov, \(x, z\) => world\.terrainH\(x, z\)\) : Infinity\) : 0\);/.test(cf),
    '6 B22b/e/f: the cut while S.cut and the eye its own, cutPad short of the wreck\'s front node and never past the ground the view meets');
  ok(!!cf && /'tower'\) \{ crashNear\(0\); return false; \}/.test(cf) && /C\.hand = null; crashNear\(0\); return false; \}/.test(cf) && /if \(!C\.S\) crashNear\(0\);/.test(cf), '6 B22b: CAM_NEAR given back on a view of its own, on flying on, with no crash camera');
  { const ex = cf ? cf.indexOf('if (!C.S) {') : -1, pre = ex > 0 ? cf.slice(0, ex) : '';
    ok(ex > 0 && !/agl = hudAgl\(\)/.test(cf) && (pre.match(/hudAgl\(\)/g) || []).length === 1 && /onBack = yU\[1\] < 0\.2 && hudAgl\(\) < 6;/.test(pre),
      '6 B22c (FRAMECOST): before its early exit the crash camera asks the ground only on the aeroplane\'s back or side (an upright aeroplane at the stand: no terrainH)'); }
  { const g = cf ? cf.indexOf('    if (running) {') : -1, pc = cf ? cf.indexOf('crashPose(S, ') : -1, end = g > 0 ? cf.indexOf('\n    }\n    target.set(', g) : -1;
    ok(g > 0 && pc > g && end > pc && cf.indexOf('crashPose(S, ', pc + 1) < 0 && cf.indexOf('S.fly = ', g) > g && cf.indexOf('S.fly = ') > g,
      '6 B22d: a pause holds the crash camera - its pose (the ease, the drift, the trees, the fly-on count) moves only while the flight runs (G441)'); }
  return fails;
}

console.log('GATE CRASHCAM');
let fails = check(APP, true);
if (SELF) {
  console.log('  -- selftest');
  let missed = 0;
  const trial = (what, mut) => { const m = mut(APP); if (m === APP) { console.log('  SELFTEST: the mutation did not apply: ' + what); missed++; return; }
    const f = check(m, false); console.log('  ' + (f ? 'red  ' : 'MISSED') + ' ' + what); if (!f) missed++; };
  trial('the press without its call', a => a.replace("    camHand('pointer');", '    /* */'));
  trial('the drag without its call', a => a.replace("camHand(e.pointerType === 'touch' ? 'touch' : 'drag');", '/* */'));
  trial('the pinch without its call', a => a.replace("      camHand('pinch');", '      /* */'));
  trial('the pan without its call', a => a.replace("      camHand('pan');", '      /* */'));
  trial('the wheel without its call', a => a.replace("    camHand('wheel');", '    /* */'));
  trial('the view key without its call', a => a.replace("    camHand('view');   // B22: the view key", '    /* */   // B22: the view key'));
  trial('the view pills without their call', a => a.replace("o => { camHand('view'); flCamMode(o.value); }", 'o => { flCamMode(o.value); }'));
  trial('the stick never asked', a => a.replace("if (WK.drift && camHandStick()) camHand('stick');", '/* */'));
  trial('a camHand that leaves the drift on', a => a.replace('function camHand(kind) { if (WK.drift) { WK.drift = false; WK.handBy = kind; }', 'function camHand(kind) { if (WK.drift) { WK.handBy = kind; }'));
  trial('a camHand that moves the eye', a => a.replace('function camHand(kind) { if (WK.drift) { WK.drift = false; WK.handBy = kind; }', 'function camHand(kind) { if (WK.drift) { WK.drift = false; WK.handBy = kind; eye.azT = eye.az; }'));
  trial('a stick that stops on noise', a => a.replace('Math.abs(+HI.val(k) || 0) > 0.05', 'Math.abs(+HI.val(k) || 0) >= 0'));
  trial('the cut that no longer arms the drift', a => a.replace("flCamMode('orbit'); WK.drift = true;", "flCamMode('orbit');"));
  trial('a chase that follows the tail through the vertical', a => a.replace('if (Math.abs(xA[1]) > 0.94 && prev != null && Number.isFinite(prev)) return prev;', ''));
  trial('a chase turn without its limit', a => a.replace('const CHASE_TURN = 2.5;', 'const CHASE_TURN = 250;'));
  trial('a crash eye without its speed limit', a => a.replace('const d = (x - x0) * (1 - Math.exp(-P.k * dt)), m = vmax * dt;', 'const d = (x - x0) * (1 - Math.exp(-P.k * dt)), m = 1e9;'));
  trial('a crash eye that ignores the ground', a => a.replace('const gnd = !!I.g && y < I.g(x, z) + P.clear,', 'const gnd = false,'));
  trial('a crash eye that turns under the hand', a => a.replace('if (!I.hand) { S.az = lim(', '{ S.az = lim('));
  trial('the crash camera after the chase', a => a.replace("    if (!DMc && crashCamFrame(yU, D)) return;   // B22: the calm crash camera\n", ''));
  trial('a crash eye that rolls', a => a.replace('dist = distT = S.dist; camera.up.set(0, 1, 0); }', 'dist = distT = S.dist; }'));
  trial('the hand that leaves the crash camera on', a => a.replace(' if (CRASH_CAM.S && !CRASH_CAM.hand) CRASH_CAM.hand = kind;', ''));
  trial('a crash eye that ignores the trees', a => a.replace('tree = !gnd && !!I.block && I.block(x, y, z);', 'tree = false;'));
  trial('a tree floor forgotten between the tree frames', a => a.replace('let elT = I.block ? P.el0 : Math.max(P.el0, S.elTree || 0);', 'let elT = P.el0;'));
  trial('a tree that never asks the cut', a => a.replace('if (tree && elT >= P.elTree) { cut = true; break; }', 'if (tree && elT >= P.elTree) { break; }'));
  trial('a tree that lifts the eye over the canopy again', a => a.replace('elT = Math.min(gnd ? P.elTop : Math.max(P.elTree, elT), elT + 0.12);', 'elT = Math.min(P.elTop, elT + 0.12);'));
  trial('the near kept on a view of its own', a => a.replace("'tower') { crashNear(0); return false; }", "'tower') { return false; }"));
  trial('the cut under the hand', a => a.replace('crashNear(S.cut && !C.hand ? Math.min(crashFront(S) - C.cutPad,', 'crashNear(S.cut ? Math.min(crashFront(S) - C.cutPad,'));
  trial('a cut that eats the wreck', a => a.replace('crashNear(S.cut && !C.hand ? Math.min(crashFront(S) - C.cutPad,', 'crashNear(S.cut && !C.hand ? Math.min(crashFront(S) + C.cutPad,'));
  trial('the cut to every piece\'s front', a => a.replace('if (pc && pc[i] !== ccBest) continue;', ''));
  trial('the cut to the back node', a => a.replace('; if (d > m) m = d; }', '; if (-d > m) m = -d; }'));
  trial('the cut past the ground', a => a.replace('groundK: 0.85,', 'groundK: 1.3,'));
  trial('the ground cap dropped', a => a.replace("world && typeof world.terrainH === 'function' ? crashGroundCap(S, camera.fov, (x, z) => world.terrainH(x, z)) : Infinity) : 0);", 'Infinity) : 0);'));
  trial('the ground under the eye only', a => a.replace('Math.max(gH(ex, ez), gH(S.p[0], S.p[2]))', 'gH(ex, ez)'));
  trial('a crashNear that gives back a near it never set', a => a.replace('if (want === C.near) return;\n    if (want) setNear(want); else if (C.near) setNear(CAM_NEAR);', 'if (want) setNear(want); else setNear(CAM_NEAR);'));
  trial('the ground asked every frame again', a => a.replace('const crashed = !!(flDmg && flDmg.crashed), onBack = yU[1] < 0.2 && hudAgl() < 6;', 'const crashed = !!(flDmg && flDmg.crashed), agl = hudAgl(), onBack = agl < 6 && yU[1] < 0.2;').replace('yU[1] > 0.5 && hudAgl() > 10)', 'yU[1] > 0.5 && agl > 10)'));
  trial('a pause turns the crash camera again', a => a.replace('    if (running) {   // B22d', '    if (true) {   // B22d'));
  trial('the ground asked first, the cheap test second', a => a.replace('onBack = yU[1] < 0.2 && hudAgl() < 6;', 'onBack = hudAgl() < 6 && yU[1] < 0.2;'));
  console.log(missed ? '  SELFTEST FAILED (' + missed + ' missed)' : '  selftest: every rule discriminates');
  if (missed) fails++;
}
console.log('GATE CRASHCAM: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
process.exit(fails ? 1 : 0);
