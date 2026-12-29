#!/usr/bin/env node
// pose_roll_probe.js - WHAT THE AEROPLANE'S POSE REWRITES EACH PICTURE, AND WHAT MOVED IT, per plane and per site (A0 28 Dec 2026,
// from the big-planes test on the 3080: 'scene' +2.7 ms (PC-6) to +9.5 ms (the big twin) on the roll against 0.6-1.1 ms standing).
// A MEASURE, not a gate: no verdict, no row in run_gates.
//
// The page in node (tools/_page_node.js: the real three r186, the recording WebGL, a VIRTUAL clock - the same counts on every box),
// one child process per plane and site. Each: boot with its card as the autosave (at --at's strip: FLYDIY_ROUTE.spawn, as
// camjit_check), Roll out, then
//   PARK   every engine's KEY off (sim.setEngine: the engine stops), the throttle shut; --park pictures counted three
//          times: from --settle pictures after the cut (park0), from 30 s (park30) and from 60 s (park60) after it
//   STAND  the engines STARTED (key both, running - a strip spawn can stand cold) at idle, the controls still  (--stand, 40)
//   (each engine's running / key state is logged before and after the park, at the stand and after the roll)
//   ROLL   full throttle, brakes off, the controls still; SLOW (body origin under 1 m/s) and MOVING apart   (--roll, 300)
//   THE LEVERS GO THROUGH THE HAND (poseroll-6: at w7 nothing moved with the engines running, at home the "full throttle" rolls
//   crept at 2-8 m/s): under setManual(true) the page writes the player's hand into sim.ctl every step (input.js write:
//   thr, brake), and the cockpit's parking brake writes brake 1 (cockpit.js) - a probe's sim.ctl.thr = 1 never reached the
//   solver. The throttle is now set as the player's lever (FLIGHT_PROBE.input().setAxis('throttle', v)), the parking brake
//   let off as the player's P key (input fire('park')) when the stand still reads a brake with the hand off it, and every
//   picture logs what the solver SAW (sim.ctl.thr / brake after the step: 'thr/brake seen')
// and per picture it counts:
//   gl      bufferSubData / bufferData bytes and calls, texSubImage2D / texImage2D bytes, uniformMatrix* bytes, draws by pass
//   three   BufferAttribute.needsUpdate = true (count, bytes: the update ranges, else the whole array), twice in one picture,
//           computeVertexNormals, Object3D.updateMatrix / updateMatrixWorld, Skeleton.update, the renders (on the renderer
//           INSTANCE: r186 sets render in the constructor, so the old prototype wrap counted 0 and the census came out empty)
//   pose    window.POSE_TOL.S's counters moved (asked, kept, linkOnly), its tolerance this picture (mm), the rule's name (S.why
//           is the NAME OF THE TOLERANCE RULE - 'eye' on every ordinary frame - never the reason a pose ran)
//   motion  WHAT MOVED THE NODES (A0 29 Dec, WS-771 step 1). Against the previous picture ('step') and the phase's first ('drift'):
//             body  the largest node move in today's frame, per component - exactly what the pose tests (genNodeBody, the
//                   page's own function: sim.axes() + bodyOrigin())
//             flex  the largest node move left after the RIGID BEST FIT of all nodes (Horn's quaternion, least squares) -
//                   what really bent; body >> flex = the frame wobbles, not the structure
//             slip  how far today's frame and the best-fit frame put a node apart (the largest over the nodes, mm) and the angle
//                   between them (mrad) - what anything pinned to today's axes (cockpit eye, shadows, wheel contact, damage)
//                   would slip by if the picture's frame became the fit's
//             ref   the reference nodes' own residual after the fit (def.refs: noseFrame, tailMid, upLo, upHi) - the few
//                   nodes today's axes are built from
//   clock   NODE CPU TIME (process.hrtime, not the virtual clock): the whole picture, and applySkinDeform's calls (the rigs'
//           write, wrapped on the page's global). NOT the check (poseTolNow / rigMove are inside app.js: a read-out there is
//           game code) and NOT the upload (no GPU in node: its bytes are counted above; its ms need a browser on a GPU)
// and the owners: every flagged attribute named by its holder (model.<key>[i].posAttr and kin, else its mesh), PER SEGMENT
// (park, stand, roll slow, roll moving). Medians AND means (a few full rewrites hide under a median), sums; JSON per run in --out.
//
// Usage: node tools/perf/pose_roll_probe.js --n 1,50,128,12 [--at home,w7] [--by hand,ap] [--park 120] [--settle 60] [--stand 40]
//        [--roll 300] [--air 150] [--apcap 9000] [--out DIR] [--query q]
//        (--by ap: the autopilot flies the take-off instead of the probe's roll - segments apTaxi / apRoll / apAir, the tag
//        gets "-ap"; every roll logs its TRACK and the damage at its end)   (--n: plane list numbers, builds/lists/plane_lists.json; --file path for a card not on the list)
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const a = argv.find(x => x.startsWith('--' + k + '=')); if (a) return a.slice(k.length + 3); const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] !== undefined && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const OUT = arg('out', path.join(ROOT, '..', '..', '_tmp_pose_roll')), PARK = +arg('park', 120), SETTLE = +arg('settle', 60), STAND = +arg('stand', 40), ROLL = +arg('roll', 300), QUERY = arg('query', ''), APCAP = +arg('apcap', 9000), AIR = +arg('air', 150);
const qtl = (a, p) => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const med = a => qtl(a, 0.5);
const sum = a => a.reduce((x, y) => x + y, 0);
const mean = a => a.length ? sum(a) / a.length : 0;
const SEGS = ['park0', 'park30', 'park60', 'stand', 'slow', 'moving', 'apTaxi', 'apRoll', 'apAir'];

// ---- the parent: one child per plane and site ----------------------------------------------------------------------------
if (!process.env.POSEROLL_CHILD) {
  // THE FIT'S OWN CHECK, every run, before any plane (the functions are hoisted): a 30 x 4 x 12 m cloud turned 0.8 mrad and moved
  // 2 cm, one node bent 1.5 mm. The fit must find the bend alone (flex 1.5 mm, not the turn's ~12 mm at the tips); a frame that
  // follows the turn exactly slips 0; a frame left unturned slips the turn (~12 mm) and reads 0.8 mrad
  { let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5);
    const n = 400, A = new Float64Array(n * 3); for (let i = 0; i < n; i++) { A[i * 3] = 30 * rnd(); A[i * 3 + 1] = 4 * rnd(); A[i * 3 + 2] = 12 * rnd(); }
    const th = 8e-4, c = Math.cos(th), s = Math.sin(th), Rz = [[c, -s, 0], [s, c, 0], [0, 0, 1]], t = [0.02, -0.01, 0.005];
    const B = new Float64Array(n * 3); for (let i = 0; i < n; i++) for (let r = 0; r < 3; r++) B[i * 3 + r] = Rz[r][0] * A[i * 3] + Rz[r][1] * A[i * 3 + 1] + Rz[r][2] * A[i * 3 + 2] + t[r];
    B[5 * 3 + 1] += 1.5e-3;
    const I = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], o0 = [0, 0, 0];
    const snapOf = (P, M, o) => { const Mi = M, nb = new Float64Array(n * 3); for (let i = 0; i < n; i++) for (let r = 0; r < 3; r++) nb[i * 3 + r] = Mi[r][0] * (P[i * 3] - o[0]) + Mi[r][1] * (P[i * 3 + 1] - o[1]) + Mi[r][2] * (P[i * 3 + 2] - o[2]); return { n, p: P, nb, o, B: M }; };
    const a = snapOf(A, I, o0), follow = motion(a, snapOf(B, tr3(Rz), t), null), still = motion(a, snapOf(B, I, o0), null);
    const ok = Math.abs(follow.flex - 1.5) < 0.05 && follow.slip < 0.05 && follow.ang < 0.01 && still.slip > 10 && Math.abs(still.ang - 0.8) < 0.01 && still.body > 10;
    console.log('fit check: flex ' + follow.flex.toFixed(3) + ' mm (1.5), follow slip ' + follow.slip.toFixed(4) + ' mm (0), unturned slip ' + still.slip.toFixed(2) + ' mm / ' + still.ang.toFixed(3) + ' mrad (0.8) - ' + (ok ? 'OK' : 'WRONG'));
    if (!ok) process.exit(3); }
  fs.mkdirSync(OUT, { recursive: true });
  const lists = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds', 'lists', 'plane_lists.json'), 'utf8'));
  const rows = (lists.planes || lists).filter(Boolean);
  const want = [], ATS = String(arg('at', 'home')).split(',').filter(Boolean);
  const planes = [];
  for (const n of String(arg('n', '')).split(',').filter(Boolean)) { const r = rows.find(p => p && String(p.n) === n); if (!r || !r.file) { console.log('no list row ' + n + ' with a file'); continue; } planes.push({ tag: 'n' + n, name: r.name, file: r.file }); }
  if (arg('file', '')) planes.push({ tag: path.basename(arg('file')).replace(/\.json$/, ''), name: arg('file'), file: arg('file') });
  const BYS = String(arg('by', 'hand')).split(',').filter(Boolean);
  for (const p of planes) for (const at of ATS) for (const by of BYS) want.push(Object.assign({}, p, { at, by, tag: p.tag + (at === 'home' ? '' : '-' + at) + (by === 'hand' ? '' : '-' + by) }));
  if (!want.length) { console.log('usage: --n 1,50,... (plane list numbers) or --file <card> [--at home,w7]'); process.exit(2); }
  const results = [];
  for (const w of want) {
    const t0 = Date.now();
    console.log('== ' + w.tag + ' ' + w.name + ' at ' + w.at + ' (' + w.file + ')');
    const r = require('child_process').spawnSync(process.execPath, ['--max-old-space-size=8192', __filename].concat(argv), { stdio: 'inherit',
      env: Object.assign({}, process.env, { POSEROLL_CHILD: '1', POSEROLL_FILE: w.file, POSEROLL_TAG: w.tag, POSEROLL_NAME: w.name, POSEROLL_AT: w.at, POSEROLL_BY: w.by }) });
    const jf = path.join(OUT, w.tag + '.json');
    const J = fs.existsSync(jf) ? JSON.parse(fs.readFileSync(jf, 'utf8')) : null;
    console.log('   exit ' + r.status + ', ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s');
    results.push({ w, J });
  }
  const L = [], f1 = v => v == null ? '-' : (+v).toFixed(1), f2 = v => v == null ? '-' : (+v).toFixed(2), f3 = v => v == null ? '-' : (+v).toFixed(3);
  L.push('POSE-ROLL: per picture, by segment (park0 / park30 / park60 = engines off, from the settle / 30 s / 60 s after the cut; stand = idle; slow = roll under 1 m/s; moving = roll over it). KB, mm, mrad, ms (node CPU)');
  L.push('plane@site seg | pics | flag KB med/mean | upload KB med/mean (calls med) | pose asked/kept/link | tol mm med'
    + ' | STEP body mm med/p95/max | flex med/p95/max | slip med/p95/max | ang mrad med/max | ref mm med/max'
    + ' | DRIFT body/flex/slip max | picture ms med | deform ms med/mean (calls/pic) | thr/brake seen med');
  for (const { w, J } of results) {
    if (!J || J.error) { L.push(w.tag + ' ' + w.name + ' | NO RESULT ' + (J && J.error ? J.error.split('\n')[0] : '')); continue; }
    for (const k of SEGS) { const s = J.segs[k]; if (!s || !s.n) { L.push(w.tag + ' ' + k + ' | 0'); continue; }
      const m = s.motion;
      L.push(w.tag + ' ' + k + ' | ' + s.n + ' | ' + f1(s.med.flagKB) + '/' + f1(s.mean.flagKB) + ' | ' + f1(s.med.subKB) + '/' + f1(s.mean.subKB) + ' (' + s.med.subN + ')'
        + ' | ' + s.poseAsked + '/' + s.poseKept + '/' + s.poseLink + ' | ' + f2(s.med.tolMm)
        + ' | ' + f3(m.body.med) + '/' + f3(m.body.p95) + '/' + f3(m.body.max) + ' | ' + f3(m.flex.med) + '/' + f3(m.flex.p95) + '/' + f3(m.flex.max)
        + ' | ' + f3(m.slip.med) + '/' + f3(m.slip.p95) + '/' + f3(m.slip.max) + ' | ' + f3(m.ang.med) + '/' + f3(m.ang.max) + ' | ' + f3(m.ref.med) + '/' + f3(m.ref.max)
        + ' | ' + f2(m.dBody.max) + '/' + f2(m.dFlex.max) + '/' + f2(m.dSlip.max) + ' | ' + f1(s.med.ms) + ' | ' + f2(s.med.defMs) + '/' + f2(s.mean.defMs) + ' (' + f1(s.mean.defN) + ')'
        + ' | ' + f2(s.med.thrSeen) + '/' + f2(s.med.brkSeen)); }
    L.push(w.tag + ' notes: ' + J.verts + ' drawn verts, ' + J.nodes + ' nodes, ' + (J.refs || 0) + ' reference nodes, R ' + f1(J.reach) + ' m, why ' + JSON.stringify(J.why) + ', deform hooked ' + J.deformHooked + ', engines ' + J.engines + ' ' + JSON.stringify((J.engLog || []).map(e => e.at + ': ' + (e.eng ? e.eng.map(x => (x.running ? 'run' : 'stop') + '/' + x.key).join(',') : '?') + (e.v != null ? ' v ' + e.v.toFixed(1) + ' m/s' : '') + (e.thr != null ? ' thr ' + (+e.thr).toFixed(2) + ' brake ' + (+e.brk).toFixed(2) : '') + (e.note ? ' ' + e.note : ''))) + ', at ' + J.at + (J.spawn ? ' (' + JSON.stringify(J.spawn).slice(0, 80) + ')' : ''));
  }
  // THE TRACK (poseroll-8): where the roll went and where it first took damage; the members broken; the strip's own fields
  L.push('');
  for (const { w, J } of results) {
    const T = J && J.track; if (!T || !T.length) continue;
    const fd = T.find(r => r.br > 0 || r.yi > 0 || r.de > 0), e = T[T.length - 1], at = r => (r.ph ? r.ph + ' ' : '') + 't ' + r.t + ' s, v ' + r.v + ' m/s (vy ' + r.vy + '), along ' + r.along + ' m, across ' + r.across + ' m, heading ' + r.dh + ' deg, wheels ' + r.wg + ', breaks/yields/dents ' + r.br + '/' + r.yi + '/' + r.de;
    L.push('== TRACK ' + w.tag + ' (by ' + J.by + '): ' + T.length + ' pictures. First damage: ' + (fd ? at(fd) : 'none') + '. End: ' + at(e));
    L.push('   every 30th: ' + T.filter((r, i) => i % 30 === 0 || r === e).map(r => (r.ph ? r.ph + ' ' : '') + 't' + r.t + ' v' + r.v + ' a' + r.along + ' x' + r.across + ' h' + r.dh + ' w' + r.wg + ' d' + r.br + '/' + r.yi + '/' + r.de).join(' | '));
    if (J.dmg) L.push('   damage: ' + JSON.stringify(J.dmg).slice(0, 900));
    if (J.aero) L.push('   strip: ' + JSON.stringify(J.aero).slice(0, 400));
  }
  L.push('');
  for (const { w, J } of results) {
    if (!J || !J.owners) continue;
    for (const k of SEGS) { const O = J.owners[k]; if (!O || !O.length) continue;
      L.push('-- ' + w.tag + ' ' + k + ' (' + J.segs[k].n + ' pictures): the biggest owners: flags/picture, KB/picture, verts, twice-in-a-picture');
      for (const o of O.slice(0, 12)) L.push('   ' + o.owner + ' | ' + o.perPic.toFixed(2) + ' | ' + o.kbPerPic.toFixed(1) + ' KB | ' + o.verts + ' | ' + o.twice); }
  }
  for (const { w, J } of results) {
    const c = J && J.census; if (!c) continue;
    L.push('== DRAWS ' + w.tag + ' ' + w.name + ': ' + c.craftMain + ' craft draws in the colour renders, ' + c.craftShadow + ' in the shadow passes, ' + c.sceneMain + ' for the rest of the scene, ' + c.renders + ' renders' + (c.renders ? '' : ' - THE CENSUS DID NOT HOOK THE RENDERER'));
    L.push('   by top part: ' + c.tops.map(t => t.k + ' ' + t.n).join(', '));
    L.push('   render:camera | top part | object | type | progOwner (Perf\'s class) | material | group or whole | draws | indices | userData keys');
    for (const r of c.rows.slice(0, 60)) L.push('   ' + r.k + ' | ' + r.n + ' | ' + r.idx + ' | ' + r.ud);
  }
  const txt = L.join('\n');
  fs.writeFileSync(path.join(OUT, 'summary.txt'), txt + '\n');
  console.log('\n' + txt);
  process.exit(results.every(x => x.J && !x.J.error) ? 0 : 1);
}

// ---- the rigid best fit (Horn 1987, the unit quaternion of the largest eigenvalue; Jacobi on the 4x4) ---------------------
function eig4Top(N) {   // N: 4x4 symmetric (array of rows), returns the eigenvector of the largest eigenvalue
  const a = N.map(r => r.slice()), v = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];
  for (let sweep = 0; sweep < 50; sweep++) {
    let off = 0; for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) off += a[i][j] * a[i][j];
    if (off < 1e-30) break;
    for (let p = 0; p < 4; p++) for (let q = p + 1; q < 4; q++) {
      if (Math.abs(a[p][q]) < 1e-300) continue;
      const th = (a[q][q] - a[p][p]) / (2 * a[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < 4; k++) { const akp = a[k][p], akq = a[k][q]; a[k][p] = c * akp - s * akq; a[k][q] = s * akp + c * akq; }
      for (let k = 0; k < 4; k++) { const apk = a[p][k], aqk = a[q][k]; a[p][k] = c * apk - s * aqk; a[q][k] = s * apk + c * aqk; }
      for (let k = 0; k < 4; k++) { const vkp = v[k][p], vkq = v[k][q]; v[k][p] = c * vkp - s * vkq; v[k][q] = s * vkp + c * vkq; }
    }
  }
  let b = 0; for (let i = 1; i < 4; i++) if (a[i][i] > a[b][b]) b = i;
  return [v[0][b], v[1][b], v[2][b], v[3][b]];
}
// from A (n x 3) to B: R (3x3 rows), t, so that B ~ R A + t
function fitRigid(A, B, n) {
  let ax = 0, ay = 0, az = 0, bx = 0, by = 0, bz = 0;
  for (let i = 0; i < n; i++) { ax += A[i * 3]; ay += A[i * 3 + 1]; az += A[i * 3 + 2]; bx += B[i * 3]; by += B[i * 3 + 1]; bz += B[i * 3 + 2]; }
  ax /= n; ay /= n; az /= n; bx /= n; by /= n; bz /= n;
  let Sxx = 0, Sxy = 0, Sxz = 0, Syx = 0, Syy = 0, Syz = 0, Szx = 0, Szy = 0, Szz = 0;
  for (let i = 0; i < n; i++) { const x = A[i * 3] - ax, y = A[i * 3 + 1] - ay, z = A[i * 3 + 2] - az, X = B[i * 3] - bx, Y = B[i * 3 + 1] - by, Z = B[i * 3 + 2] - bz;
    Sxx += x * X; Sxy += x * Y; Sxz += x * Z; Syx += y * X; Syy += y * Y; Syz += y * Z; Szx += z * X; Szy += z * Y; Szz += z * Z; }
  const [w, x, y, z] = eig4Top([
    [Sxx + Syy + Szz, Syz - Szy, Szx - Sxz, Sxy - Syx],
    [Syz - Szy, Sxx - Syy - Szz, Sxy + Syx, Szx + Sxz],
    [Szx - Sxz, Sxy + Syx, -Sxx + Syy - Szz, Syz + Szy],
    [Sxy - Syx, Szx + Sxz, Syz + Szy, -Sxx - Syy + Szz]]);
  const R = [[w * w + x * x - y * y - z * z, 2 * (x * y - w * z), 2 * (x * z + w * y)],
             [2 * (x * y + w * z), w * w - x * x + y * y - z * z, 2 * (y * z - w * x)],
             [2 * (x * z - w * y), 2 * (y * z + w * x), w * w - x * x - y * y + z * z]];
  return { R, t: [bx - (R[0][0] * ax + R[0][1] * ay + R[0][2] * az), by - (R[1][0] * ax + R[1][1] * ay + R[1][2] * az), bz - (R[2][0] * ax + R[2][1] * ay + R[2][2] * az)] };
}
// (function declarations, not consts: the parent's fit check runs above them and needs them hoisted)
function inv3(M) { const [a, b, c] = M[0], [d, e, f] = M[1], [g, h, i] = M[2], A = e * i - f * h, B = -(d * i - f * g), Cc = d * h - e * g, det = a * A + b * B + c * Cc;
  return [[A / det, -(b * i - c * h) / det, (b * f - c * e) / det], [B / det, (a * i - c * g) / det, -(a * f - c * d) / det], [Cc / det, -(a * h - b * g) / det, (a * e - b * d) / det]]; }
function mul3(P, Q) { return P.map(r => [0, 1, 2].map(j => r[0] * Q[0][j] + r[1] * Q[1][j] + r[2] * Q[2][j])); }
function tr3(M) { return [[M[0][0], M[1][0], M[2][0]], [M[0][1], M[1][1], M[2][1]], [M[0][2], M[1][2], M[2][2]]]; }
// a picture's node state: world positions, today's body positions (genNodeBody, no offset), today's frame (rows) and origin
function nodeSnap(W, sim) {
  const n = sim.n, p = Float64Array.from(sim.p.subarray ? sim.p.subarray(0, n * 3) : Array.prototype.slice.call(sim.p, 0, n * 3)), nb = new Float64Array(n * 3);
  W.genNodeBody(sim, nb);
  const o = sim.bodyOrigin(), [xA, yU] = sim.axes(), zL = [xA[1] * yU[2] - xA[2] * yU[1], xA[2] * yU[0] - xA[0] * yU[2], xA[0] * yU[1] - xA[1] * yU[0]];
  return { n, p, nb, o: [o[0], o[1], o[2]], B: [xA.slice(0, 3), yU.slice(0, 3), zL] };
}
// what moved the nodes from snapshot a to b: body (today's frame, per component), flex (after the rigid fit), slip and angle
// (today's frame against the fit's), ref (the reference nodes' residual) - mm and mrad
function motion(a, b, refs) {
  const n = Math.min(a.n, b.n); if (!(n > 3)) return null;
  let body = 0; for (let i = 0; i < n * 3; i++) { const d = Math.abs(b.nb[i] - a.nb[i]); if (d > body) body = d; }
  const F = fitRigid(a.p, b.p, n), R = F.R, t = F.t, Bi = inv3(b.B);
  let flex = 0, slip = 0, ref = 0; const isRef = refs && refs.size ? refs : null;
  for (let i = 0; i < n; i++) {
    const x = a.p[i * 3], y = a.p[i * 3 + 1], z = a.p[i * 3 + 2];
    const fx = R[0][0] * x + R[0][1] * y + R[0][2] * z + t[0], fy = R[1][0] * x + R[1][1] * y + R[1][2] * z + t[1], fz = R[2][0] * x + R[2][1] * y + R[2][2] * z + t[2];
    const r = Math.hypot(b.p[i * 3] - fx, b.p[i * 3 + 1] - fy, b.p[i * 3 + 2] - fz); if (r > flex) flex = r; if (isRef && isRef.has(i) && r > ref) ref = r;
    // where today's frame carries the node if it were fixed in its body position at a: o_b + B_b^-1 nb_a
    const u = a.nb[i * 3], v = a.nb[i * 3 + 1], w = a.nb[i * 3 + 2];
    const ix = b.o[0] + Bi[0][0] * u + Bi[0][1] * v + Bi[0][2] * w, iy = b.o[1] + Bi[1][0] * u + Bi[1][1] * v + Bi[1][2] * w, iz = b.o[2] + Bi[2][0] * u + Bi[2][1] * v + Bi[2][2] * w;
    const s = Math.hypot(ix - fx, iy - fy, iz - fz); if (s > slip) slip = s;
  }
  const D = mul3(mul3(Bi, a.B), tr3(R)), c = Math.max(-1, Math.min(1, (D[0][0] + D[1][1] + D[2][2] - 1) / 2));
  return { body: body * 1e3, flex: flex * 1e3, slip: slip * 1e3, ang: Math.acos(c) * 1e3, ref: isRef ? ref * 1e3 : null };
}

// ---- the child: one plane at one site --------------------------------------------------------------------------------------
(async () => {
  const TAG = process.env.POSEROLL_TAG, FILE = process.env.POSEROLL_FILE, AT = process.env.POSEROLL_AT || 'home', BY = process.env.POSEROLL_BY || 'hand';
  const jf = path.join(OUT, TAG + '.json');
  const fail = e => { fs.writeFileSync(jf, JSON.stringify({ error: String(e && e.stack || e) }, null, 1)); console.log('   ERROR ' + (e && e.stack || e)); process.exit(1); };
  try {
    const C = { hooked: false, on: false, frame: 0, cur: new Map(), fr: null, def: { n: 0, ns: 0n } };
    const zero = () => ({ flags: 0, flagBytes: 0, twice: 0, norm: 0, normV: 0, upd: 0, updW: 0, skel: 0, renders: 0 });
    C.fr = zero();
    const hookThree = W => {
      const T = W.THREE; if (C.hooked || !T || !T.BufferAttribute || !T.Object3D) return; C.hooked = true;
      let p = T.BufferAttribute.prototype, d = null;
      while (p && !(d = Object.getOwnPropertyDescriptor(p, 'needsUpdate'))) p = Object.getPrototypeOf(p);
      if (d && d.set) Object.defineProperty(T.BufferAttribute.prototype, 'needsUpdate', { configurable: true, get: d.get, set(v) {
        if (v === true && C.on) {
          let s = C.cur.get(this); if (!s) C.cur.set(this, s = { n: 0, b: 0 });
          if (++s.n === 2) C.fr.twice++;
          const r = this.updateRanges, k = this.array && this.array.BYTES_PER_ELEMENT || 4; let b = 0;
          if (r && r.length) for (const q of r) b += q.count * k; else b = this.array ? this.array.byteLength : 0;
          s.b += b; C.fr.flags++; C.fr.flagBytes += b;
        }
        d.set.call(this, v); } });
      const wrap = (proto, name, f) => { const o = proto && proto[name]; if (typeof o !== 'function') return; proto[name] = function () { if (C.on) f(this, arguments); return o.apply(this, arguments); }; };
      wrap(T.BufferGeometry.prototype, 'computeVertexNormals', g => { C.fr.norm++; const a = g.attributes && g.attributes.position; C.fr.normV += a ? a.count : 0; });
      wrap(T.Object3D.prototype, 'updateMatrix', () => { C.fr.upd++; });
      wrap(T.Object3D.prototype, 'updateMatrixWorld', () => { C.fr.updW++; });
      if (T.Skeleton) wrap(T.Skeleton.prototype, 'update', () => { C.fr.skel++; });
    };
    // THE RENDERER INSTANCE (r186: render and renderBufferDirect are set in the constructor, on the instance - a prototype wrap
    // never runs): the renders and the draw census
    const hookRenderer = r => {
      if (!r || r.__poserollWrapped || typeof r.render !== 'function') return false; r.__poserollWrapped = true;
      const oR = r.render;
      r.render = function (scene, camera) { if (C.on) C.fr.renders++; if (scene && scene.isScene) C.scene = scene; C.rIdx = (C.rIdx || 0) + 1; C.rCam = camera && (camera.name || camera.type); return oR.apply(this, arguments); };
      if (typeof r.renderBufferDirect === 'function') { const o = r.renderBufferDirect;
        r.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
          if (C.census) C.draws.push({ object, material, group, geometry, r: C.rIdx, cam: C.rCam,
            shadow: !!(material && (material.isMeshDepthMaterial || material.isMeshDistanceMaterial || (object && (material === object.customDepthMaterial || material === object.customDistanceMaterial)))) });
          return o.apply(this, arguments); }; }
      return true;
    };
    const { openPage } = require('../_page_node.js');
    const hooks = { afterScript(name, P) { hookThree(P.win); } };
    const P = await openPage({ quiet: true, hooks, query: QUERY, storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, FILE), 'utf8') } });
    const W = P.win; hookThree(W);
    if (!C.hooked) throw new Error('THREE not hooked');
    await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
    await P.frames(30);
    let spawn = null;
    if (AT !== 'home') { if (!W.FLYDIY_ROUTE || typeof W.FLYDIY_ROUTE.spawn !== 'function') throw new Error('no FLYDIY_ROUTE.spawn for --at ' + AT); spawn = W.FLYDIY_ROUTE.spawn(AT); }
    const n0 = (W.FLYDIY_TRIPS || []).length; W.document.getElementById('bGo').click();
    const tripDone = () => { const T = W.FLYDIY_TRIPS || []; const t = T[T.length - 1]; return T.length > n0 && !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
    await P.until(tripDone, 900000);
    const FP = W.FLIGHT_PROBE; for (let i = 0; i < 600 && !(FP.sim() && !FP.over()); i++) await P.frames(1);
    await P.frames(20);
    const sim = FP.sim(), model = FP.model(), def = FP.def ? FP.def() : null;
    if (FP.setManual) FP.setManual(true);
    const rendHooked = hookRenderer(FP.renderer ? FP.renderer() : null);
    // the rigs' write, timed in node CPU (the page's global applySkinDeform: app.js calls it by name)
    let deformHooked = false;
    if (typeof W.applySkinDeform === 'function') { const o = W.applySkinDeform;
      W.applySkinDeform = function () { if (!C.on) return o.apply(this, arguments); const t0 = process.hrtime.bigint(); try { return o.apply(this, arguments); } finally { C.def.n++; C.def.ns += process.hrtime.bigint() - t0; } };
      deformHooked = W.applySkinDeform !== o; }
    if (typeof W.genNodeBody !== 'function') throw new Error('no genNodeBody on the page');
    const refs = new Set(); if (def && def.refs) for (const k of ['noseFrame', 'tailMid', 'upLo', 'upHi']) { const a = def.refs[k]; if (Array.isArray(a)) for (const i of a) if (Number.isInteger(i)) refs.add(i); }
    // THE DRAW CENSUS at the stand, one picture (as before, now on the instance)
    const G = model && model.grp;
    const inCraft = o => { for (let q = o; q; q = q.parent) if (q === G) return true; return false; };
    const topOf = (o, root) => { let q = o; while (q && q.parent && q.parent !== root) q = q.parent; return q; };
    C.draws = []; C.census = true; C.rIdx = 0; await P.frames(1); C.census = false;
    const census = { all: C.draws.length, renders: C.rIdx, hooked: rendHooked, craftMain: 0, craftShadow: 0, sceneMain: 0, rows: [], scene: [] };
    { const agg = new Map(), sc = new Map();
      for (const d of C.draws) {
        if (!d.object) continue;
        const m = d.material || {}, v = d.group ? d.group.count : (d.geometry && d.geometry.index ? d.geometry.index.count : d.geometry && d.geometry.attributes && d.geometry.attributes.position ? d.geometry.attributes.position.count : 0);
        if (!inCraft(d.object)) { if (d.shadow) continue; census.sceneMain++; const t = topOf(d.object, C.scene); const k = 'r' + d.r + ' | ' + ((t && (t.name || t.type)) || '?'); sc.set(k, (sc.get(k) || 0) + 1); continue; }
        if (d.shadow) { census.craftShadow++; continue; }
        census.craftMain++;
        const t = topOf(d.object, G);
        const k = ['r' + d.r + ':' + d.cam, (t && (t.name || t.type)) || '?', d.object.name || '(no name)', d.object.type, String((m.userData && m.userData.progOwner) || '-').split(' / ').slice(0, 2).join(' / '), (m.name || m.type) + (m.transparent ? ' transparent' : ''), d.group ? 'group ' + (d.group.materialIndex != null ? d.group.materialIndex : '?') : 'whole'].join(' | ');
        const a = agg.get(k) || { k, n: 0, idx: 0, ud: Object.keys(d.object.userData || {}).slice(0, 10).join(',') }; a.n++; a.idx += v; agg.set(k, a);
      }
      census.rows = Array.from(agg.values()).sort((x, y) => y.n - x.n);
      census.scene = Array.from(sc.entries()).map(([k, n]) => ({ k, n })).sort((x, y) => y.n - x.n).slice(0, 25);
      const tops = new Map(); for (const r of census.rows) { const t = r.k.split(' | ')[1]; tops.set(t, (tops.get(t) || 0) + r.n); }
      census.tops = Array.from(tops.entries()).map(([k, n]) => ({ k, n })).sort((x, y) => y.n - x.n); }
    console.log('   census: ' + census.craftMain + ' craft draws (main + mirror), ' + census.craftShadow + ' craft shadow draws, ' + census.sceneMain + ' others, ' + census.renders + ' renders' + (rendHooked ? '' : ' (renderer NOT hooked)'));
    // the owners' names: the model's rig lists (model.<key>[i] holding a BufferAttribute), else the mesh and its top ancestor
    const own = new Map();
    const isAttr = a => a && a.isBufferAttribute;
    if (model) for (const k of Object.keys(model)) {
      const v = model[k]; if (!Array.isArray(v)) continue;
      v.forEach((el, i) => { if (!el || typeof el !== 'object') return;
        for (const q of Object.keys(el)) { const a = el[q]; if (isAttr(a) && !own.has(a)) own.set(a, 'model.' + k + '.' + q); }
        const g = el.geometry || (el.obj && el.obj.geometry) || (el.mesh && el.mesh.geometry);
        if (g && g.attributes) for (const q of Object.keys(g.attributes)) if (!own.has(g.attributes[q])) own.set(g.attributes[q], 'model.' + k + ' (geometry.' + q + ')'); });
    }
    let verts = 0;
    if (model && model.grp) model.grp.traverse(o => { if (o.isMesh && o.geometry && o.geometry.attributes.position) verts += o.geometry.attributes.position.count; });
    const ctlZero = () => { for (const k of Object.keys(sim.ctl)) if (/brake/i.test(k) && typeof sim.ctl[k] === 'number') sim.ctl[k] = 0; };
    const nE = (def && def.params && def.params.nEngines) || 1;
    const nEng = () => (sim.eng && sim.eng.length) || nE;
    // THE HAND (poseroll-7): under setManual(true) the page writes the player's hand into sim.ctl every step (input.js write),
    // so the throttle is the hand's lever (setAxis, as a mouse on the lever) and sim.ctl.thr is only a fallback for a page
    // without it; brake and parking brake are read back after the step (what the solver saw)
    const IN = FP.input ? FP.input() : null, handOK = !!(IN && typeof IN.setAxis === 'function');
    if (!handOK) console.log('pose_roll_probe: ' + TAG + ' NO HAND (FLIGHT_PROBE.input().setAxis): the throttle goes to sim.ctl only, which the hand overwrites');
    const thrSet = v => { if (handOK) IN.setAxis('throttle', v); sim.ctl.thr = v; };
    const ctlSeen = () => ({ thr: sim.ctl.thr, brk: sim.ctl.brake });
    const engOff = () => { thrSet(0); sim.ctl.eng = null; if (typeof sim.setEngine === 'function') for (let i = 0; i < nEng(); i++) if (!sim.eng || sim.eng[i].key !== 'off') sim.setEngine(i, { key: 'off' }); };
    const engOn = () => { sim.ctl.eng = null; if (typeof sim.setEngine === 'function') for (let i = 0; i < nEng(); i++) sim.setEngine(i, { key: 'both', running: true }); };
    const engState = () => sim.eng ? sim.eng.map(e => ({ running: !!e.running, key: e.key, seized: !!e.seized, drown: !!e.drown })) : null;
    const engLog = [];
    const rec = P.rec;
    const snap = () => ({ calls: Object.assign({}, rec.calls), bytes: Object.assign({}, rec.bytes), draws: Object.assign({}, rec.draws) });
    const dl = (a, b, k, f) => ((b[f][k] || 0) - (a[f][k] || 0));
    const posS = () => { const S = W.POSE_TOL && W.POSE_TOL.S; return S ? { frames: S.frames, skipped: S.skipped, linkOnly: S.linkOnly, why: S.why, tol: S.tol } : null; };
    const ownSeg = {}; for (const k of SEGS) ownSeg[k] = new Map();
    const why = {};
    const phase = async (n, setup, segOf, trk) => {
      const rows = []; let first = null, prev = nodeSnap(W, sim);
      for (let i = 0; i < n; i++) {
        setup();
        C.frame++; C.fr = zero(); C.cur = new Map(); C.def.n = 0; C.def.ns = 0n; C.on = true;
        const a = snap(), pa = posS();
        const t0 = process.hrtime.bigint();
        await P.frames(1);
        const ms = Number(process.hrtime.bigint() - t0) / 1e6;
        C.on = false;
        const b = snap(), pb = posS(), F = C.fr, cur = nodeSnap(W, sim), seen = ctlSeen();
        if (!first) first = prev;
        const st = motion(prev, cur, refs) || {}, dr = motion(first, cur, null) || {};
        const move = Math.hypot(cur.o[0] - prev.o[0], cur.o[1] - prev.o[1], cur.o[2] - prev.o[2]);
        prev = cur;
        const tex = dl(a, b, 'texSubImage2D', 'bytes') + dl(a, b, 'texImage2D', 'bytes');
        const um = Object.keys(b.bytes).filter(k => /^uniformMatrix/.test(k)).reduce((s, k) => s + dl(a, b, k, 'bytes'), 0);
        const dMain = Object.keys(b.draws).filter(k => !/shadow/i.test(k)).reduce((s, k) => s + dl(a, b, k, 'draws'), 0);
        const dShadow = Object.keys(b.draws).filter(k => /shadow/i.test(k)).reduce((s, k) => s + dl(a, b, k, 'draws'), 0);
        const asked = pa && pb ? pb.frames - pa.frames : 0, kept = pa && pb ? pb.skipped - pa.skipped : 0, link = pa && pb ? pb.linkOnly - pa.linkOnly : 0;
        if (pb && asked) why[String(pb.why)] = (why[String(pb.why)] || 0) + 1;
        const seg = segOf(move);
        const O = ownSeg[seg]; for (const [attr, s] of C.cur) { const e = O.get(attr) || { n: 0, b: 0, twice: 0 }; e.n += s.n; e.b += s.b; if (s.n > 1) e.twice++; O.set(attr, e); }
        rows.push({ seg, flags: F.flags, flagKB: F.flagBytes / 1024, twice: F.twice, subKB: dl(a, b, 'bufferSubData', 'bytes') / 1024, subN: dl(a, b, 'bufferSubData', 'calls'), bdKB: dl(a, b, 'bufferData', 'bytes') / 1024,
          texKB: tex / 1024, umKB: um / 1024, norm: F.norm, normV: F.normV, upd: F.upd, updW: F.updW, skel: F.skel, renders: F.renders, dMain, dShadow, asked, kept, link, tolMm: pb ? pb.tol * 1e3 : null,
          move, ms, defMs: Number(C.def.ns) / 1e6, defN: C.def.n, thrSeen: seen.thr, brkSeen: seen.brk,
          body: st.body, flex: st.flex, slip: st.slip, ang: st.ang, ref: st.ref, dBody: dr.body, dFlex: dr.flex, dSlip: dr.slip });
        if (trk) trk(rows[rows.length - 1]);
      }
      return rows;
    };
    const STATS = ['flags', 'flagKB', 'twice', 'subKB', 'subN', 'bdKB', 'texKB', 'umKB', 'norm', 'normV', 'upd', 'updW', 'skel', 'renders', 'dMain', 'dShadow', 'move', 'tolMm', 'ms', 'defMs', 'defN', 'thrSeen', 'brkSeen'];
    const MOT = ['body', 'flex', 'slip', 'ang', 'ref', 'dBody', 'dFlex', 'dSlip'];
    const digest = rows => { const m = {}, a = {}, t = {}, mo = {};
      for (const k of STATS) { const v = rows.map(r => r[k]).filter(x => x != null); m[k] = med(v); a[k] = mean(v); t[k] = sum(v); }
      for (const k of MOT) { const v = rows.map(r => r[k]).filter(x => x != null && isFinite(x)); mo[k] = v.length ? { med: med(v), p95: qtl(v, 0.95), max: Math.max(...v) } : { med: null, p95: null, max: null }; }
      return { n: rows.length, med: m, mean: a, sum: t, motion: mo, poseAsked: sum(rows.map(r => r.asked)), poseKept: sum(rows.map(r => r.kept)), poseLink: sum(rows.map(r => r.link)) }; };
    const fps = 30;
    // PARK (A0 29 Dec): every engine's KEY off (the solver's setEngine: the engine stops, as the player's switch), the throttle
    // shut; counted from --settle pictures after the cut (park0), then again from 30 s and from 60 s after it (park30, park60):
    // the transient after a cut against a plane that never comes to rest (WS-826)
    engLog.push(Object.assign({ at: 'before park', eng: engState() }, ctlSeen()));
    let sinceCut = 0;
    const waitTo = async f => { while (sinceCut < f) { engOff(); await P.frames(1); sinceCut++; } };
    await waitTo(SETTLE);
    const pk0 = await phase(PARK, engOff, () => 'park0'); sinceCut += PARK;
    await waitTo(30 * fps); const pk30 = await phase(PARK, engOff, () => 'park30'); sinceCut += PARK;
    await waitTo(60 * fps); const pk60 = await phase(PARK, engOff, () => 'park60'); sinceCut += PARK;
    engLog.push(Object.assign({ at: 'end of park', eng: engState() }, ctlSeen()));
    // THE ENGINES STARTED (a strip spawn can stand cold: at w7 nothing rolled in poseroll-5): key both, running
    engOn(); for (let i = 0; i < SETTLE; i++) { thrSet(0); await P.frames(1); }
    // THE PARKING BRAKE LET OFF as the player does (the P key: input fire('park') toggles the cockpit's knob, which writes
    // brake 1 every frame): only when the solver still sees a brake with the hand off it - a toggle, so never blind
    let parkNote = '';
    if (sim.ctl.brake >= 0.99) {
      if (IN && typeof IN.fire === 'function') { IN.fire('park'); for (let i = 0; i < 10; i++) { thrSet(0); await P.frames(1); }
        parkNote = sim.ctl.brake >= 0.99 ? 'parking brake ON, the P key did not let it off' : 'parking brake was ON, let off (P key)'; }
      else parkNote = 'parking brake ON, no fire() to let it off';
    }
    engLog.push(Object.assign({ at: 'stand', eng: engState(), note: parkNote }, ctlSeen()));
    const st = await phase(STAND, () => { thrSet(0); }, () => 'stand');
    // THE TRACK (poseroll-8, A0 30 Dec: the DC-3-alike broke rolling at w7 - what, at what speed, where): every roll picture's
    // CG against the roll's start along and across its first heading (m), the heading's change (deg), the ground speed, the
    // wheels on the ground, the damage counters (sim.damage(): breaks, yields, dents) and, under the autopilot, its phase
    const track = []; let c0 = null, h0 = 0;
    const hdg = () => { const a = sim.axes(); return Math.atan2(-a[0][0], -a[0][2]); };   // (axes()[0] points aft: the nose is its opposite)
    const dmgNow = () => { const D = sim.damage ? sim.damage() : null; return D ? { br: D.breaks || 0, yi: D.yields || 0, de: D.dents || 0 } : { br: 0, yi: 0, de: 0 }; };
    const trk = row => { const c = sim.cgPos(), v = sim.cgVel(); if (!c0) { c0 = c.slice(); h0 = hdg(); }
      const dx = c[0] - c0[0], dz = c[2] - c0[2], sh = Math.sin(h0), ch = Math.cos(h0);
      let dh = (hdg() - h0) * 180 / Math.PI; dh = ((dh + 540) % 360) - 180;
      track.push(Object.assign({ seg: row.seg, ph: BY === 'ap' ? String(FP.ap().phase) : null, t: +(+sim.t).toFixed(2), v: +Math.hypot(v[0], v[2]).toFixed(2), vy: +v[1].toFixed(2),
        along: +(dx * sh + dz * ch).toFixed(2), across: +(dx * ch - dz * sh).toFixed(2), dh: +dh.toFixed(1), wg: sim.wheelsOnGround ? sim.wheelsOnGround() : null,
        body: row.body != null ? +row.body.toFixed(2) : null, kept: row.kept }, dmgNow())); };
    // THE ROLL: --by hand (the probe's own, the controls still: full throttle, no brake, nobody steers) or --by ap (A0 30 Dec: the
    // real take-off row for WS-771 - the game's autopilot flies its circuit from here, as the player's: taxi, line-up, the
    // take-off roll and the climb; counted in chunks of 30 pictures until --air pictures airborne or --apcap pictures in all)
    let rl, apNote = '';
    if (BY === 'ap') {
      FP.setManual(false); await P.frames(2);
      const segAp = () => { const ph = String(FP.ap().phase); return ph === 'ROLL' ? 'apRoll' : /^(LIFTOFF|CLIMB|DEPART|UPWIND|CROSSWIND|DOWNWIND|BASE|FINAL|INBOUND)$/.test(ph) ? 'apAir' : 'apTaxi'; };
      rl = []; let air = 0;
      while (rl.length < APCAP && air < AIR) { const chunk = await phase(30, () => {}, segAp, trk); rl = rl.concat(chunk); air += chunk.filter(r => r.seg === 'apAir').length;
        if (FP.over && FP.over()) { apNote = 'the flight ended (an ending card)'; break; } }
      apNote = apNote || (air >= AIR ? 'airborne ' + air + ' pictures' : 'cap ' + APCAP + ' pictures, airborne only ' + air);
    } else rl = await phase(ROLL, () => { thrSet(1); ctlZero(); }, mv => mv * fps > 1 ? 'moving' : 'slow', trk);
    engLog.push(Object.assign({ at: 'end of roll', eng: engState(), v: sim.cgVel ? Math.hypot(...sim.cgVel()) : null, note: apNote }, ctlSeen()));
    // the damage at the end: the counters, the first break and yield (member, class, time), the members broken, the strip
    let dmg = null, aero = null;
    try { const D = sim.damage ? sim.damage() : null;
      if (D) { const MB = (def && (def.beams || def.members)) || null;
        dmg = JSON.parse(JSON.stringify({ breaks: D.breaks, yields: D.yields, dents: D.dents, gPeak: D.gPeak, setMax: D.setMax, primary: D.primary, firstPrimary: D.firstPrimary,
          firstBreak: D.firstBreak, firstYield: D.firstYield, brokeUp: D.brokeUp, groups: (D.groups || []).slice(0, 20),
          broken: (D.broken || []).slice(0, 60).map(bi => ({ bi, m: MB && MB[bi] ? JSON.stringify(MB[bi]).slice(0, 160) : null })) })); } } catch (e) { dmg = { error: String(e).slice(0, 200) }; }
    try { const id = AT === 'home' ? (W.FLYDIY_ROUTE ? W.FLYDIY_ROUTE.get().from : null) : AT, A = id && (FP.world().aerodromes || []).find(a => a.id === id);
      if (A) { aero = {}; for (const k of Object.keys(A)) { const x = A[k]; if (x == null || typeof x !== 'object' || (Array.isArray(x) && x.length <= 4 && x.every(q => typeof q !== 'object'))) aero[k] = x; } } } catch (e) { aero = { error: String(e).slice(0, 200) }; }
    const pk = pk0.concat(pk30, pk60);
    const all = pk.concat(st, rl), segs = {}; for (const k of SEGS) segs[k] = digest(all.filter(r => r.seg === k));
    // the owners per segment (names for the rest: the mesh in the scene that holds it)
    const meshOf = new Map();
    const tr = (root) => root && root.traverse(o => { const g = o.geometry; if (!g || !g.attributes) return; let top = o; while (top.parent && top.parent.parent) top = top.parent;
      for (const q of Object.keys(g.attributes)) if (!meshOf.has(g.attributes[q])) meshOf.set(g.attributes[q], (o.name || o.type) + '.' + q + ' in ' + (top.name || top.type)); });
    if (model && model.grp) tr(model.grp); tr(C.scene);
    const owners = {};
    for (const k of SEGS) { const N = Math.max(1, segs[k].n), agg = new Map();
      for (const [a, s] of ownSeg[k]) { const key = own.get(a) || meshOf.get(a) || ('(unnamed ' + (a.itemSize || '?') + 'x' + (a.count || '?') + ')');
        const o = agg.get(key) || { owner: key, n: 0, b: 0, verts: 0, attrs: 0, twice: 0 }; o.n += s.n; o.b += s.b; o.verts += a.count || 0; o.attrs++; o.twice += s.twice; agg.set(key, o); }
      owners[k] = Array.from(agg.values()).map(o => Object.assign(o, { perPic: o.n / N, kbPerPic: o.b / 1024 / N })).sort((x, y) => y.b - x.b).slice(0, 40); }
    let reach = 0; { const s = nodeSnap(W, sim); for (let i = 0; i < s.n; i++) reach = Math.max(reach, Math.hypot(s.nb[i * 3], s.nb[i * 3 + 1], s.nb[i * 3 + 2])); }
    const out = { tag: TAG, file: FILE, name: process.env.POSEROLL_NAME, at: AT, spawn, verts, nodes: sim.n, refs: refs.size, reach, engines: nE, deformHooked,
      gfx: W.GFX && W.GFX.get ? W.GFX.get('preset') : null, cam: FP.camModeNow ? String(FP.camModeNow()) : null, why,
      segs, roll: segs.moving, stand: segs.stand, engLog, rows: { park: pk, stand: st, roll: rl }, census, owners, by: BY, track, dmg, aero };
    fs.writeFileSync(jf, JSON.stringify(out, null, 1));
    const line = k => k + ' ' + segs[k].n + ' pics, flag ' + segs[k].mean.flagKB.toFixed(0) + ' KB mean, body ' + (segs[k].motion.body.med == null ? '-' : segs[k].motion.body.med.toFixed(3)) + ' / flex ' + (segs[k].motion.flex.med == null ? '-' : segs[k].motion.flex.med.toFixed(3)) + ' mm';
    console.log('   ' + TAG + ': ' + SEGS.map(line).join('; '));
    if (P.errors && P.errors.length) console.log('   page errors: ' + P.errors.slice(0, 5).join(' | '));
    process.exit(0);
  } catch (e) { fail(e); }
})();
