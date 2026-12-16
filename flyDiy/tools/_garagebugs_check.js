#!/usr/bin/env node
// GATE GARAGEBUGS - THE GARAGE'S BUG ROWS (EDITOR-WINS hotfix, 1 Dec: the user's WS-147 and WS-148, relayed by A0).
// One named row per WS number, each red on the master before its fix.
//
//   WS-148  (the user: "yoke position cannot be adjusted in height, the stick height setting lets the base in its
//           original position, move only the handle") the YOKE's height row, `yokeH` ('yoke height', ABSENT = 0):
//           the collar on the panel, the column and the wheel move up TOGETHER (on the master `stick up` moved the
//           wheel only and the collar stayed - G446.2 - and there was no row for the whole yoke); the row unset is the
//           yoke where it always was; and the guard: a centre stick's `stick up` moves its floor fitting (the pivot)
//           with the grip. Node: the game's own load chain (tools/_load_build.js) on the metal Cessna and the Cub.
//   WS-129  (the user, the Mini-Max: "I don't succeed getting the minimax to show its struts to the wheels. And this should
//           be another pillar anchor option, not a separate option") the strut pillar's 'on the main gear': the Mini-Max
//           (its test copy) draws its four lift struts and each foot stands on its side's DRAWN main axle, outboard of the
//           wheel; the old 'strut foot' row (now hidden) draws the same; without either nothing moves. On the master the
//           wing layer's preview frame never had the axle foot: no strut was drawn.
//   WS-147  (the user: "when editing the controls, the interior view disables automatically, very annoying. These
//           views should not enable or disable auto, always manual and stay there") A VIEW CHANGES ONLY BY ITS OWN
//           CONTROL: in the real garage (tools/plane_shot.js's page, SwiftShader - no GPU), with every view toggle ON
//           (the camera's interior, see inside, cutaway, ghost cowl) and again with every one OFF, the paths a
//           builder takes - the Controls selected in the tree and a row edited, the Engine selected, the livery
//           (finish) tab and back, a rebuild - leave every toggle as it was set. On the master the engine's livery
//           view ghosted the cowl by itself (G113.4; now the builder's `ghost cowl` box).
//   TANK-LOOP (the user 1 Dec on the phone, the DC-3 with water tanks: "at some point, after manipulating something ... the
//           plane recomputes CONSTANTLY ... the cutaway view re-triggers a full plane calculation that re-initialises the
//           skin view without re-initialising the button") NO REBUILD WITHOUT A HAND, AND THE SKIN AS ITS BOX SAYS: in the
//           real garage (SwiftShader) on the metal Cessna WITH A WATER TANK, the bench run, `see inside` ticked, one body
//           row dragged (bottom roundness, the user's): the quiet re-check that follows syncs the build ONCE (on the master
//           every check synced it again - 4 whole-spec updates, 5 commits, 6 bench passes after one drag), the window after
//           it is still (no build, update or commit), and `see inside` stays what its box says, drawn (on the master the
//           sliced snapshot's view restore was lost: the box ticked, VIEW.xray 0, the skin back)
//   GARAGE-CAM (the user 15 Dec, via A0: the garage opened with the eye against a corrugated wall) THE OPENING EYE IS IN THE
//           ROOM: app.js garageEyeFit, taken from the file, over every shed size the shells allow, the room moved under the
//           stand up to 6 m and the spans to the DC-3's 29 m - the eye placed as placeCamera places it is inside the walls,
//           the club's own framing (14 m, -2.5) is untouched. The window's size is no input of it. The old test (sin for
//           cos, a moved room only) is run beside it as the control and must leave the room. And THE ROLL-OUT SHOT's own
//           fixed eye (rollanim.js plan, the aeroplane a box) in the player's sheds: inside the door plane, with the garage's
//           framing, with the bare 14 m one, and in the club with its kit in the way. On the master: 1.7 m OUT of the club, right
//           behind its parked door leaves (the picture: a corrugated leaf up close, the room past its edge), and 1.2-2.2 m out
//           of a 9 or 10 m deep timber shed, beside its door
//
//   node tools/_garagebugs_check.js [--only=node|page] [--verbose]
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { spawnSync } = require('child_process');
const T = __dirname, ROOT = path.join(T, '..');
const args = process.argv.slice(2), VERB = args.includes('--verbose');
const ONLY = (args.find(a => a.startsWith('--only=')) || '').slice(7) || null;
let fails = 0;
const ok = (c, msg, extra) => { console.log((c ? '  ok   ' : '  FAIL ') + msg + (extra !== undefined ? '  (' + extra + ')' : '')); if (!c) fails++; return !!c; };
const f3 = v => (v == null || !isFinite(v)) ? '-' : (+v).toFixed(3);

// ---- GARAGE-CAM: the opening eye inside the room (node, no build) -----------------------------------------------------
if (process.argv.includes('--child=shot')) {   // (its own process: rollanim.js reads a global THREE)
  global.window = global; const THREE = global.THREE = require(path.join(ROOT, 'vendor/three.min.js')), RA = require(path.join(ROOT, 'src/viewer/rollanim.js'));
  const m = /\n  function garageEyeFit\([\s\S]*?\n  \}\n/.exec(fs.readFileSync(path.join(ROOT, 'src/viewer/app.js'), 'utf8').replace(/\r/g, ''));
  const fit = new Function(m[0] + 'return garageEyeFit;')(), rows = [];
  // the sheds a player holds: HW, HD, EAVE, the door's width and height
  const rooms = { 'club 15 x 12.5': [15, 12.5, 7, 25, 5.6], 'timber 9 x 11': [9, 11, 4, 13, 3.5], 'timber 9 x 10': [9, 10, 4, 13, 3.5], 'timber 8.5 x 9': [8.5, 9, 3.6, 12, 3.1], 'large 22 x 30': [22, 30, 9.5, 33, 7.6] };
  const planes = { Cub: [10.7, 6.8, 2], Cessna: [11, 8.3, 2.7], 'DC-3': [29, 19.7, 6] };   // span, length, height
  // (bare 2: the club with its kit across the picture - the clutter sent the old shot to 1.3 x 14 m, behind the parked leaves)
  const kit = () => { const g = new THREE.Group(); for (let i = 0; i < 8; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.6, 3, 0.6), new THREE.MeshBasicMaterial()); b.position.set(-10 + i * 0.9, 1.5, -8 + i * 0.3); g.add(b); } return g; };
  for (const [rn, [HW, HD, EAVE, dw, dh]] of Object.entries(rooms)) for (const [pn, [sp, len, h]] of Object.entries(planes)) for (const bare of rn.startsWith('club') ? [0, 1, 2] : [0, 1]) {
    if (sp > dw) continue;
    const craft = new THREE.Group(), me = new THREE.Mesh(new THREE.BoxGeometry(len, h, sp), new THREE.MeshBasicMaterial()), cg = [0, 1.1, 0];
    me.position.set(1.2, h / 2, 0); craft.add(me);
    const F = { az: -2.5, el: 0.22, dist: sp > 18 ? 14 * sp / 18 : 14 };
    if (EAVE < 5) F.el = Math.max(0.03, Math.min(0.22, Math.asin((EAVE - 1.4 - cg[1]) / F.dist)));
    if (bare !== 1) fit(F, cg[0], cg[2], { HW, HD }, 0, 0);
    const cam = new THREE.PerspectiveCamera(46, 16 / 9, 0.5, 500);
    cam.position.set(F.dist * Math.cos(F.el) * Math.cos(F.az), cg[1] + F.dist * Math.sin(F.el), F.dist * Math.cos(F.el) * Math.sin(F.az)); cam.lookAt(cg[0], cg[1], cg[2]); cam.updateMatrixWorld(true);
    const P = RA.plan({ craft, camera: cam, hangar: { dims: { HW, HD, EAVE }, group: new THREE.Group(), doorAxis: -1, floorY: 0, door: { w: dw, h: dh, z: 0 } }, scene: bare === 2 ? kit() : new THREE.Group(), cg,
      wheels: [{ x: 0, y: 0, z: 1.2, R: 0.3 }, { x: 0, y: 0, z: -1.2, R: 0.3 }, { x: 4, y: 0, z: 0, R: 0.1 }], front: F, follow: false });
    const e = P.fixed && P.fixed.eye;
    rows.push({ room: rn, plane: pn, bare, into: e ? +(e[0] + HD).toFixed(2) : null, side: e ? +(HW - Math.abs(e[2])).toFixed(2) : null, out: P.fixed && P.fixed.out, tip: e ? +(Math.abs(e[2]) - sp / 2).toFixed(2) : null, over: e ? +(e[1] - h).toFixed(2) : null });
  }
  console.log('SHOT ' + JSON.stringify(rows)); process.exit(0);
}
if (!ONLY || ONLY === 'node') {
  console.log('GARAGE-CAM the garage opens with the eye in the room');
  const src = fs.readFileSync(path.join(ROOT, 'src/viewer/app.js'), 'utf8').replace(/\r/g, '');
  const m = /\n  function garageEyeFit\([\s\S]*?\n  \}\n/.exec(src);
  const fit = m ? new Function(m[0] + 'return garageEyeFit;')() : null;
  ok(fit && /\n    if \(hangar && hangar\.dims && hangar\.group\) \{\n[^\n]*\n      garageEyeFit\(F, /.test(src), 'app.js has garageEyeFit, and garageFraming calls it in every room', m ? 'found' : 'missing');
  ok(/x = target\.x \+ dist \* Math\.cos\(el\) \* Math\.cos\(az\)/.test(src) && /z = target\.z \+ dist \* Math\.cos\(el\) \* Math\.sin\(az\)/.test(src), 'placeCamera still orbits x on cos(az) and z on sin(az) (the axes this row uses)');
  const old = (F, tx, tz, d, gx, gz) => { if (gx || gz) { const I = ds => { const r = ds * Math.cos(F.el); return Math.abs(tx + r * Math.sin(F.az) - gx) <= d.HD - 2.5 && Math.abs(tz + r * Math.cos(F.az) - gz) <= d.HW - 2.5; }; while (F.dist > 8 && !I(F.dist)) F.dist -= 0.5; } return F; };
  const sweep = f => { let n = 0, out = 0, worst = null, near = Infinity;
    for (const HW of [4, 7, 9, 12, 15, 18, 22, 24]) for (const HD of [5, 6, 9, 11, 12.5, 16, 20, 30]) for (const gx of [0, 2.2, 4.3, -3]) for (const gz of [0, -2.5, 3, -6]) for (const span of [8, 11, 18, 24, 29]) for (const tx of [0, 2.2]) {
      if (Math.abs(tx - gx) > HD - 1.5 || Math.abs(gz) > HW - 1.5) continue;        // (no stand outside its room)
      const F = f({ az: -2.5, el: 0.22, dist: span > 18 ? 14 * span / 18 : 14 }, tx, 0, { HW, HD }, gx, gz), r = F.dist * Math.cos(F.el);
      const x = tx + r * Math.cos(F.az) - gx, z = r * Math.sin(F.az) - gz, clear = Math.min(HD - Math.abs(x), HW - Math.abs(z)); n++; near = Math.min(near, F.dist);
      if (!(clear >= 1.2 - 1e-6)) { out++; if (!worst || clear < worst.clear) worst = { clear: +clear.toFixed(2), HW, HD, gx, gz, span }; } }
    return { n, out, worst, near }; };
  if (fit) { const S = sweep(fit), C = sweep(old), F0 = fit({ az: -2.5, el: 0.22, dist: 14 }, 2.2, 0, { HW: 15, HD: 12.5 }, 0, 0);
    ok(S.n > 1000 && S.out === 0, 'the eye is 1.2 m or more inside every wall, in every shed', S.n + ' rooms, ' + S.out + ' outside' + (S.worst ? ' ' + JSON.stringify(S.worst) : '') + ', nearest eye ' + f3(S.near) + ' m');
    ok(F0.az === -2.5 && F0.dist === 14, 'the club\'s own framing is as it was', JSON.stringify(F0));
    ok(C.out > 0, 'CONTROL the old test leaves the room (the row sees the fault)', C.out + ' of ' + C.n + ', worst ' + JSON.stringify(C.worst)); }
  const r = spawnSync(process.execPath, [__filename, '--child=shot'], { encoding: 'utf8' }), L = /^SHOT (.*)$/m.exec(r.stdout || ''), rows = L ? JSON.parse(L[1]) : [];
  // (the wing sweeping past on the roll: the eye 0.6 m beyond its tip, or 0.6 m over the whole aeroplane)
  const cut = rows.filter(x => x.bare !== 1 && x.tip < 0.6 && x.over < 0.6 && /timber|club/.test(x.room));
  const bad = rows.filter(x => !(x.into >= 0.6 && x.side >= 0.6)), near = rows.reduce((a, x) => Math.min(a, x.into), Infinity);
  ok(rows.length >= 20 && !bad.length, 'the roll-out shot\'s eye is inside the shed, not out beside its door', rows.length + ' shots' + (bad.length ? ', bad ' + JSON.stringify(bad) : '') + ', the nearest to the door plane ' + f3(near) + ' m' + (L ? '' : ' ' + String(r.stderr).slice(0, 300)));
  ok(rows.length >= 20 && !cut.length, 'the wing goes past that eye at 0.6 m or more (A0: it may pass close, never through the camera)', cut.length ? JSON.stringify(cut) : 'the nearest tip ' + f3(Math.min(...rows.filter(x => !x.bare && /timber|club/.test(x.room)).map(x => Math.max(x.tip, x.over)))) + ' m');
}

// ---- WS-148: the yoke's height (node) --------------------------------------------------------------------------------
if (!ONLY || ONLY === 'node') {
  console.log('WS-148 the yoke\'s height, the stick\'s base');
  const LB = require(path.join(T, '_load_build.js'));
  const PROBE = String.raw`
var out = { collar: null, yoke: null, stick: null };
var THREE = window.THREE, v = new THREE.Vector3();
__scene.updateMatrixWorld(true);
__scene.traverse(function (o) {
  if (o.isMesh && o.userData && o.userData.yokeCollar && !out.collar) { var b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()); out.collar = [c.x, c.y, c.z]; }
  if (o.name === 'edCtl_yoke' && !out.yoke) { o.getWorldPosition(v); out.yoke = [v.x, v.y, v.z]; }
  if (o.name === 'edCtl_stick' && !out.stick) { o.getWorldPosition(v); out.stick = [v.x, v.y, v.z]; }
});
return JSON.stringify(out);
`;
  const PF = path.join(T, '.joincache', 'garagebugs_ws148_probe.js');
  fs.mkdirSync(path.dirname(PF), { recursive: true }); fs.writeFileSync(PF, PROBE);
  process.env.FLYDIY_JOIN_PROBE = PF;
  const at = (file, rows) => {
    const r = LB.loadBuild(file, { patch: j => { const s = j.spec || j; s.cage = Object.assign({}, s.cage, rows || {}); return j; } });
    try { return JSON.parse(r.probe); } catch (e) { console.log('  (probe: ' + String(r.probe).slice(0, 300) + ')'); return {}; }
  };
  const CES = 'builds/cessna172r_2026-11-08.json', CUB = 'builds/cub_2026-09-20_corrected.json';
  const a = at(CES, null), b = at(CES, { yokeH: 0.10 }), z = at(CES, { yokeH: 0 });
  if (ok(a.collar && a.yoke && b.collar && b.yoke, 'WS-148: the Cessna\'s yoke found (its collar on the panel, its wheel)')) {
    const dC = b.collar[1] - a.collar[1], dW = b.yoke[1] - a.yoke[1];
    ok(Math.abs(dC - 0.10) <= 0.005 && Math.abs(dW - 0.10) <= 0.005,
      'WS-148: yoke height +0.10 m moves the collar and the wheel up together',
      'collar ' + f3(dC) + ' m, wheel ' + f3(dW) + ' m (the master: the collar stayed, and no such row)');
    ok(Math.abs(b.collar[0] - a.collar[0]) <= 0.002 && Math.abs(b.yoke[0] - a.yoke[0]) <= 0.002 && Math.abs((b.yoke[2] - b.collar[2]) - (a.yoke[2] - a.collar[2])) <= 0.005,
      'WS-148: ...and nothing else: the same side, the wheel as far off the collar',
      'collar to wheel ' + f3(a.yoke[2] - a.collar[2]) + ' -> ' + f3(b.yoke[2] - b.collar[2]) + ' m');
    ok(z.collar && z.yoke && Math.hypot(...z.collar.map((q, i) => q - a.collar[i])) < 1e-6 && Math.hypot(...z.yoke.map((q, i) => q - a.yoke[i])) < 1e-6,
      'WS-148: the row unset (the saved card) is the row at 0 - the yoke where it always was');
  }
  const s0 = at(CUB, null), s1 = at(CUB, { stickY: 0.05 });
  if (ok(s0.stick && s1.stick, 'WS-148 guard: the Cub\'s centre stick found'))
    ok(Math.abs((s1.stick[1] - s0.stick[1]) - 0.05) <= 0.002,
      'WS-148 guard: a centre stick\'s `stick up` moves its floor fitting with the grip (the whole stick)',
      'pivot ' + f3(s1.stick[1] - s0.stick[1]) + ' m for 0.05');
  delete process.env.FLYDIY_JOIN_PROBE;
}

// ---- WS-129: the lift struts' feet on the main gear (node) ------------------------------------------------------------
if (!ONLY || ONLY === 'node') {
  console.log('WS-129 the Mini-Max\'s struts to the wheels');
  const LB = require(path.join(T, '_load_build.js'));
  const PROBE = String.raw`
var W = window.CAGE_WING || {}, GR = window.CAGE_GEAR || {}, d = W.def || {};
var axles = (GR.contacts || []).filter(function (q) { return q && q.p && Math.abs(q.p[0]) > 0.05; }).map(function (q) { return [q.p[0], q.p[1], q.p[2], q.R]; });
var G = window.GARAGE_SPEC && window.GARAGE_SPEC.get ? window.GARAGE_SPEC.get() : null;
return JSON.stringify({ struts: (W.struts || []).map(function (s) { return [s.pin, s.tip]; }), axles: axles,
  bracing: d.parts ? d.parts.bracing : null, strutAxle: !!(G && G.bracing && G.bracing.strutAxle) });
`;
  const PF = path.join(T, '.joincache', 'garagebugs_ws129_probe.js');
  fs.mkdirSync(path.dirname(PF), { recursive: true }); fs.writeFileSync(PF, PROBE);
  process.env.FLYDIY_JOIN_PROBE = PF;
  const MM = 'tools/fixtures/test_copies/minimax_derived_2026-11-24.json';
  const at = rows => {
    const r = LB.loadBuild(MM, { patch: j => { const s = j.spec || j; s.cage = Object.assign({}, s.cage, rows || {}); return j; } });
    try { return JSON.parse(r.probe); } catch (e) { console.log('  (probe: ' + String(r.probe).slice(0, 300) + ')'); return {}; }
  };
  // the foot of a drawn strut: its end nearer the ground
  const foot = s => s && s[0] && s[1] ? (s[0][1] < s[1][1] ? s[0] : s[1]) : null;
  const feetOnAxles = R => {
    const ax = R.axles || [], st = R.struts || [];
    if (!st.length || !ax.length) return { ok: false, worst: null };
    // OUTBOARD of the wheel's centre by the extended axle's reach (0.45 R + 0.06 m, _cage_wing axleMount) within 3 cm, and
    // on the axle within 10 cm up and fore / aft (the strut's pin stands its lug's length up the strut from the axle:
    // measured 5.5 cm up, 5.8 aft on the Mini-Max)
    let worst = 0, good = true, axes = '';
    for (const s of st) {
      const f = foot(s); if (!f) return { ok: false, worst: null };
      const a = ax.filter(q => Math.sign(q[0]) === Math.sign(f[0])).sort((p, q) => Math.abs(q[0]) - Math.abs(p[0]))[0];
      if (!a) return { ok: false, worst: null };
      const out = (Math.abs(f[0]) - Math.abs(a[0])) - (0.45 * (a[3] || 0.16) + 0.06);
      const e = Math.max(Math.abs(out) / 0.03, Math.abs(f[1] - a[1]) / 0.10, Math.abs(f[2] - a[2]) / 0.10);   // (1 = at a limit)
      if (e >= worst) axes = 'out ' + f3(out) + ', up ' + f3(f[1] - a[1]) + ', fore ' + f3(f[2] - a[2]);
      worst = Math.max(worst, e);
      if (e > 1) good = false;
    }
    return { ok: good, worst, axes };
  };
  const plain = at({ wgBrace: 0 });
  const pick = at({ wgBrace: 0, pilSnap: 1, wgStrutPil: 4 });
  const legacy = at({ wgBrace: 0, wgStrutAxle: 1 });
  const nAx = (pick.axles || []).length;
  ok((pick.struts || []).length === 4 && pick.bracing === 'strut' && pick.strutAxle,
    'WS-129: the strut pillar\'s \'on the main gear\' draws the Mini-Max\'s struts (2 a side) and the frame is braced by them',
    (pick.struts || []).length + ' drawn, frame ' + pick.bracing + ', spec strutAxle ' + !!pick.strutAxle + ' (the master: none drawn - the wing\'s preview frame never had the axle foot)');
  const fp = feetOnAxles(pick);
  ok(fp.ok, 'WS-129: ...each foot on its side\'s drawn main axle (outboard of the wheel)', 'the worst foot at ' + f3(fp.worst) + ' of a limit (' + fp.axes + ' m), ' + nAx + ' axles drawn');
  const fl = feetOnAxles(legacy);
  ok((legacy.struts || []).length === 4 && fl.ok, 'WS-129: a build saved with the old \'strut foot\' row draws the same',
    (legacy.struts || []).length + ' drawn, the worst foot at ' + f3(fl.worst) + ' of a limit');
  ok((plain.struts || []).length === 0 && plain.bracing === 'cantilever box' && !plain.strutAxle,
    'WS-129: without the pick, nothing moves (a mid wing\'s fuselage struts stay under GEN_RULES.strutMinOffset - WS-128, parked)',
    (plain.struts || []).length + ' drawn, frame ' + plain.bracing);
  delete process.env.FLYDIY_JOIN_PROBE;
}

// ---- WS-147: a view changes only by its own control (page) -----------------------------------------------------------
if (!ONLY || ONLY === 'page') {
  console.log('WS-147 a view changes only by its own control (the real garage, SwiftShader)');
  const PROBE = String.raw`(async () => {
  const W = ms => new Promise(r => setTimeout(r, ms));
  const F = n => new Promise(r => { let k = 0; const t = () => (++k >= n ? r() : requestAnimationFrame(t)); requestAnimationFrame(t); });
  const P = window.FLIGHT_PROBE, out = { passes: [] };
  const box = id => { const e = document.getElementById(id); return e ? !!e.checked : null; };
  const state = () => {
    const E = window.CAGE_CREW_EYE, c = P && P.camera && P.camera();
    const d = E && E.p && c ? Math.hypot(c.position.x - E.p[0], c.position.y - E.p[1], c.position.z - E.p[2]) : null;
    const V = window.CAGE_VIEW || {};
    return { interior: d != null && d < 0.5, xray: +V.xray || 0, xrayBox: box('xray'), cutaway: box('cutaway'),
             ghostBox: box('cowlGhost'), cowlA: V.cowlA };
  };
  const settle = async () => { await F(2); await W(400); };
  const click = sel => { const e = document.querySelector(sel); if (e) e.click(); return !!e; };
  const tree = key => { const t = [...document.querySelectorAll('[data-p]')].find(e => e.dataset.p === key); if (t) t.click(); return !!t; };
  const rowOf = lab => [...document.querySelectorAll('.r')].filter(r => r.offsetParent).find(r => { const k = r.querySelector('.k'); return k && k.textContent.trim() === lab; });
  const nudge = lab => { const r = rowOf(lab), i = r && r.querySelector('input[type=range]'); if (!i) return false;
    i.value = String(+i.value + 4 * (+i.step || 0.01)); i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); return true; };
  const views = async on => {
    const V = window.EDITOR_VIEWS;   // (EDITOR-WINS 1c: the views left the top bar for the display flyout; this is their door)
    const want = on ? 'interior' : '3/4 front';
    if (V) V.set(want);
    for (const id of ['xray', 'cutaway', 'cowlGhost']) { const e = document.getElementById(id); if (e && !!e.checked !== on) { e.checked = on; e.dispatchEvent(new Event('change')); } }
    await settle();
  };
  for (const on of [true, false]) {
    await views(on);
    const set = state(), steps = [];
    const step = async (what, fn) => { const did = fn(); await settle(); const s = state();
      const moved = Object.keys(set).filter(k => k !== 'cowlA' ? s[k] !== set[k] : Math.abs((s[k] || 0) - (set[k] || 0)) > 1e-9);
      steps.push({ what, did, moved, s }); };
    await step('the Controls selected in the tree', () => tree('controls'));
    await step('a controls row edited (stick fwd)', () => nudge('stick fwd'));
    await step('the Engine selected in the tree', () => tree('engine'));
    await step('the livery (finish) tab', () => click('#edTabFinish'));
    await step('the Engine selected again, in the livery tab', () => tree('engine'));
    await step('the shape tab again', () => click('#edTabShape'));
    await step('a rebuild', () => { if (window.CAGE_UI && window.CAGE_UI.build) { window.CAGE_UI.build(); return true; } return false; });
    out.passes.push({ on, set, steps });
  }
  await views(false);
  // WS-253 (the user, 7 Dec: "the stickers are on 2 lines, but have space only for one, overflowing on the rest"): no
  // garage row's widget leaves its row - the shape tab as it stands, then the finish tab with sticker 1 on and open
  { const spill = where => { const bad = [];
      for (const r of document.querySelectorAll('#edRows .r')) {
        if (!r.offsetParent || !r.clientHeight) continue;
        const rb = r.getBoundingClientRect();
        for (const c of r.querySelectorAll('*')) {
          if (c.matches('.phStep, .phKnob') || getComputedStyle(c).position === 'absolute') continue;
          const b = c.getBoundingClientRect();
          if (b.height && b.bottom > rb.bottom + 1) { bad.push(where + ': ' + ((r.querySelector('.k') || {}).textContent || r.dataset.k || '?').trim() +
            ' (' + Math.round(b.height) + ' px in a ' + Math.round(rb.height) + ' px row)'); break; }
        }
      }
      return bad; };
    const sp = { rows: 0, bad: [] };
    sp.bad.push(...spill('shape'));
    click('#edTabFinish'); await settle();
    const det = document.querySelector('details[data-g="sticker/1"]');
    if (det) { det.open = true; const cb = det.querySelector('input[type=checkbox]'); if (cb && !cb.checked) cb.click(); await settle(); await W(600);
      const d2 = document.querySelector('details[data-g="sticker/1"]'); if (d2) d2.open = true; await settle();
      sp.mark = !!(d2 && [...d2.querySelectorAll('.r .k')].some(k => k.textContent.trim() === 'mark'));
      // WS-253b ("I wanna see the icons"): every mark button carries its picture, none its number
      for (let i = 0; i < 20; i++) { const bs = d2 ? [...d2.querySelectorAll('button[data-mk]')] : []; sp.marks = bs.length; sp.icons = bs.filter(b => b.querySelector('svg path')).length; if (sp.marks && sp.icons === sp.marks) break; await W(250); } }
    sp.bad.push(...spill('finish'));
    sp.rows = [...document.querySelectorAll('#edRows .r')].filter(r => r.offsetParent).length;
    click('#edTabShape'); await settle();
    out.spill = sp; }
  // LOAD-WAIT (2 Dec, the user: "we need a wait feedback when loading a plane"): a plane picked through the garage's own
  // file door - the card is up at the pick, still up (a frame painted since) when the build starts, gone once it stands
  { const lw = { clicked: false };
    let frames = 0, counting = true;
    const tick = () => { if (!counting) return; frames++; requestAnimationFrame(tick); };
    const U = window.CAGE_UI, orig = U && U.applySpec;
    try {
      const txt = await (await fetch('/flyDiy/builds/cessna172r_2026-11-08.json', { cache: 'no-store' })).text();
      const inp = document.getElementById('gFile');
      if (inp && orig) {
        // (WS-248: the card's look as the build starts - the name, the three dots, their animation on opacity alone)
        const look = () => { const e = document.getElementById('gLoadWait'); if (!e) return null;
          const dots = [...e.querySelectorAll('i')], cs = getComputedStyle(e);
          const an = dots.map(d => (d.getAnimations ? d.getAnimations() : []).map(a => a.playState + ':' + Object.keys((a.effect && a.effect.getKeyframes && a.effect.getKeyframes()[0]) || {}).filter(k => !['offset', 'easing', 'composite', 'computedOffset'].includes(k)).join('+')).join(','));
          const r = e.getBoundingClientRect();
          return { name: (e.querySelector('b') || {}).textContent || '', dots: dots.length, an, px: parseFloat(cs.fontSize), edge: cs.borderLeftWidth,
                   box: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)], vw: innerWidth, vh: innerHeight,
                   view: (c => c ? [Math.round(c.left), Math.round(c.top), Math.round(c.right), Math.round(c.bottom)] : null)(document.getElementById('c') && document.getElementById('c').getBoundingClientRect()) }; };
        U.applySpec = function () { if (!lw.atBuild) lw.atBuild = { shown: !!document.getElementById('gLoadWait'), frames, look: look() }; return orig.apply(this, arguments); };
        const dt = new DataTransfer(); dt.items.add(new File([txt], 'load_wait_probe.json', { type: 'application/json' }));
        inp.files = dt.files; frames = 0; requestAnimationFrame(tick);
        inp.dispatchEvent(new Event('change', { bubbles: true }));
        lw.atPick = !!document.getElementById('gLoadWait'); lw.clicked = true;
        for (let i = 0; i < 60 && !lw.atBuild; i++) await W(250);
        await settle(); await W(800);
        lw.after = !!document.getElementById('gLoadWait');
        lw.anLeft = document.getAnimations ? document.getAnimations().filter(a => a.animationName === 'gLwDot').length : 0;
      }
    } catch (e) { lw.err = String(e && e.message || e); }
    finally { counting = false; if (U && orig) U.applySpec = orig; }
    out.loadWait = lw; }
  return out;
})()`;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'garagebugs_'));
  const pf = path.join(tmp, 'probe.js'); fs.writeFileSync(pf, PROBE);
  const r = spawnSync(process.execPath, [path.join(T, 'plane_shot.js'), '--build', 'builds/cessna172r_2026-11-08.json', '--out', tmp, '--views', 's',
    '--probe', pf, '--probe-secs', '400'], { cwd: ROOT, encoding: 'utf8', timeout: 900000, maxBuffer: 64 << 20 });
  const lines = String(r.stdout || '') + String(r.stderr || '');
  const m = lines.match(/PROBE \S+ (\{.*\})\s*$/m);
  let P = null; try { P = m ? JSON.parse(m[1]) : null; } catch (e) { P = null; }
  if (!ok(P && P.passes && P.passes.length === 2, 'WS-147: the garage booted and the probe ran',
    P ? '' : (lines.split('\n').filter(l => /FAIL|PROBE|rror/.test(l)).slice(-4).join(' | ') || 'exit ' + r.status))) {
    if (VERB) console.log(lines.slice(-3000));
  } else {
    for (const ps of P.passes) {
      const tag = ps.on ? 'every view ON' : 'every view OFF';
      const setOk = ps.on ? (ps.set.interior && ps.set.xray === 1 && ps.set.xrayBox && ps.set.cutaway && ps.set.ghostBox && ps.set.cowlA < 1)
                          : (!ps.set.interior && ps.set.xray === 0 && !ps.set.xrayBox && !ps.set.cutaway && !ps.set.ghostBox && ps.set.cowlA === 1);
      ok(setOk, 'WS-147 (' + tag + '): the views are set by their own controls', JSON.stringify(ps.set));
      for (const st of ps.steps) {
        ok(st.did && !st.moved.length, 'WS-147 (' + tag + '): ' + st.what + ' - no view moved',
          st.did ? (st.moved.length ? 'moved: ' + st.moved.map(k => k + ' ' + JSON.stringify(ps.set[k]) + ' -> ' + JSON.stringify(st.s[k])).join(', ') : '') : 'the step could not be taken');
      }
    }
    // WS-253 (7 Dec): the sticker's mark picker (two lines of six) spilled over the rows under it (the master: 'mark' 75 px in a 30 px row)
    const sp = P.spill || {};
    ok(sp.mark && sp.rows > 20 && sp.bad && !sp.bad.length, 'WS-253: no garage row\'s widget leaves its row (the shape tab, the finish tab with a sticker open)',
      sp.mark ? (sp.bad || []).slice(0, 4).join('; ') + ' (rows ' + sp.rows + ')' : 'the sticker\'s mark row was not reached');
    ok(sp.marks === 12 && sp.icons === 12, 'WS-253b: the sticker\'s twelve mark buttons show their pictures, not numbers',
      'buttons ' + sp.marks + ', with a picture ' + sp.icons + ' (-27 on the desktop: numbers - the fill ran before the buttons were made)');
    // LOAD-WAIT (2 Dec): the wait card on a plane's load (the master: no card at all)
    const lw = P.loadWait || {};
    ok(lw.clicked && lw.atPick, 'LOAD-WAIT: the wait card is up the moment a plane is picked (a file)', lw.err || '');
    ok(lw.atBuild && lw.atBuild.shown && lw.atBuild.frames >= 1, 'LOAD-WAIT: ...still up when the build starts, a frame painted before it',
      JSON.stringify(lw.atBuild || null));
    ok(lw.clicked && lw.after === false, 'LOAD-WAIT: ...and gone once the plane stands', 'after: ' + lw.after);
    // WS-248 (the user, 7 Dec: "more visible and feature a small animation (the 3 dots is enough)")
    const lk = (lw.atBuild && lw.atBuild.look) || {};
    ok(lk.px >= 17 && lk.edge === '5px' && lk.name === 'load_wait_probe', 'WS-248: the card is 17 px, amber-edged, with the plane’s name', JSON.stringify(lk).slice(0, 220));
    ok(lk.dots === 3 && (lk.an || []).length === 3 && lk.an.every(a => a === 'running:opacity'), 'WS-248: ...three dots, each pulsing on opacity alone (a compositor animation)', JSON.stringify(lk.an || null));
    { const V = lk.view || [0, 0, lk.vw, lk.vh], b = lk.box, cx = b ? (b[0] + b[2]) / 2 : NaN, cy = b ? (b[1] + b[3]) / 2 : NaN;
      ok(!!b && Math.abs(cx - (V[0] + V[2]) / 2) <= 4 && Math.abs(cy - (V[1] + V[3]) / 2) <= 4, 'the user 14 Dec (via A0): ...centred on the 3D view (was the bottom-left corner)', JSON.stringify({ box: b || null, view: V })); }
    ok(lw.anLeft === 0, 'WS-248: ...and no dot animation left once the card is gone', 'left ' + lw.anLeft);
  }
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) {}
}

// ---- TANK-LOOP: no rebuild without a hand, the skin as its box says, water tanks present (page) ----------------------
if (!ONLY || ONLY === 'page') {
  console.log('TANK-LOOP no rebuild without a hand, the skin as its box says (the real garage, SwiftShader, a water tank)');
  const PROBE = String.raw`(async () => {
  const W = ms => new Promise(r => setTimeout(r, ms));
  const G = window.GARAGE_SPEC, FR = window.FLIGHT_REC, U = window.CAGE_UI, out = {};
  if (!G || !U) return out;
  const C = { builds: 0, updates: 0, commits: 0, bench: 0 };
  const ob = window.CAGE_ON_BUILD; window.CAGE_ON_BUILD = function () { C.builds++; return ob && ob.apply(this, arguments); };
  const ou = G.update; G.update = function () { C.updates++; return ou.apply(this, arguments); };
  if (FR && FR.time) { const ot = FR.time; FR.time = function (name) { if (name === 'garage commit') C.commits++; if (name === 'bench dirty') C.bench++; return ot.apply(this, arguments); }; }
  const zero = () => { C.builds = 0; C.updates = 0; C.commits = 0; C.bench = 0; return Object.assign({}, C); };
  const drawn = () => { let f = 0; const R = window.CAGE_UI_SCENE; if (R) R.traverse(o => { if (o.isMesh && o.visible && o.material && !Array.isArray(o.material) && o.material.transparent && o.material.opacity < 0.99) f++; }); return f; };
  const view = () => { const x = document.getElementById('xray'); return { box: x ? x.checked : null, xray: +((window.CAGE_VIEW || {}).xray) || 0, faded: drawn() }; };
  await W(12000);
  out.water = (G.get().water || {}).vessels ? G.get().water.vessels.length : 0;
  const btn = [...document.querySelectorAll('button')].find(e => /run the tests/i.test(e.textContent || ''));
  if (btn) btn.click(); out.bench = !!btn;
  await W(60000);
  const x = document.getElementById('xray'); if (x && !x.checked) { x.checked = true; x.dispatchEvent(new Event('change')); }
  await W(8000);
  out.before = view();
  zero();
  U.P.botRound = Math.min(1, (+U.P.botRound || 0) + 0.1); U.build();
  await W(40000);
  out.cascade = Object.assign({}, C); out.after = view();
  zero(); await W(20000); out.still = Object.assign({}, C);
  return out;
})()`;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'garagebugs_tank_'));
  const pf = path.join(tmp, 'probe.js'); fs.writeFileSync(pf, PROBE);
  // the metal Cessna with a 200 L water tank in the cabin (the fixture, a copy: the repo's card is not touched)
  const card = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/cessna172r_2026-11-08.json'), 'utf8')), spec = card.spec || card;
  spec.water = { vessels: [{ bay: 'cabin', capacity: 200, fill: 1, along: null, lv: null, rot: 0, form: 'box', dims: null, finish: null, hue: null, tint: null }] };
  const bf = path.join(tmp, 'cessna_water.json'); fs.writeFileSync(bf, JSON.stringify(card));
  const r = spawnSync(process.execPath, [path.join(T, 'plane_shot.js'), '--build', bf, '--out', tmp, '--views', 's',
    '--probe', pf, '--probe-secs', '400'], { cwd: ROOT, encoding: 'utf8', timeout: 900000, maxBuffer: 64 << 20 });
  const lines = String(r.stdout || '') + String(r.stderr || '');
  const m = lines.match(/PROBE \S+ (\{.*\})\s*$/m);
  let P = null; try { P = m ? JSON.parse(m[1]) : null; } catch (e) { P = null; }
  if (ok(P && P.cascade && P.still && P.water >= 1 && P.bench, 'TANK-LOOP: the garage booted with a water tank, the bench ran, the probe ran',
    P ? 'water tanks ' + P.water : (lines.split('\n').filter(l => /FAIL|PROBE|rror/.test(l)).slice(-4).join(' | ') || 'exit ' + r.status))) {
    const c = P.cascade, s = P.still;
    ok(c.updates <= 1 && c.commits <= 1, 'TANK-LOOP: after one drag the build is synced once and saved once',
      'whole-spec updates ' + c.updates + ', commits ' + c.commits + ', bench passes ' + c.bench + ', builds ' + c.builds + ' (the master: 4, 5, 6, 8 on the user\'s DC-3)');
    ok(!s.builds && !s.updates && !s.commits, 'TANK-LOOP: then nothing rebuilds without a hand (20 s)', 'builds ' + s.builds + ', updates ' + s.updates + ', commits ' + s.commits);
    ok(P.before.box && P.before.xray === 1 && P.before.faded > 0, 'TANK-LOOP: see inside ticked, the skin faded', JSON.stringify(P.before));
    ok(P.after.box === true && P.after.xray === 1 && P.after.faded >= P.before.faded, 'TANK-LOOP: ...and after the drag and its re-check the skin is still as the box says',
      JSON.stringify(P.after) + ' (the master: the box ticked, xray 0, the faded meshes 40 -> 8)');
  } else if (VERB) console.log(lines.slice(-3000));
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) {}
}

console.log('GATE GARAGEBUGS' + (ONLY === 'page' ? '-PAGE' : '') + ': ' + (fails ? 'FAIL' : 'PASS'));   // run_gates reads its own row's id
process.exitCode = fails ? 1 : 0;
