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
    const b = document.querySelector('.edQuickBtn[data-q=views]');
    const want = on ? 'interior' : '3/4 front';
    if (b) for (let i = 0; i < 7 && !(b.title || '').startsWith('View: ' + want + ' '); i++) { b.click(); await W(80); }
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
  }
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) {}
}

console.log('GATE GARAGEBUGS' + (ONLY === 'page' ? '-PAGE' : '') + ': ' + (fails ? 'FAIL' : 'PASS'));   // run_gates reads its own row's id
process.exitCode = fails ? 1 : 0;
