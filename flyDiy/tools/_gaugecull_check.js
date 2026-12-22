#!/usr/bin/env node
// _gaugecull_check.js - GATE GAUGECULL (WS-299, the Dylan release): THE PANEL'S MOVING PARTS UNDER 4 PX ARE NOT DRAWN OUTSIDE
// THE COCKPIT, AND THE COCKPIT DRAWS EXACTLY WHAT IT DID. src/viewer/app.js gaugeCull (window.GAUGE_CULL; ?gaugecull=0 off).
//
// HOW: the page in node (tools/_page_node.js: dev.html's scripts, the recording GL, the virtual clock), per build TWO pages run
// the same script side by side - ON (the default, T = 4 px) and OFF (?gaugecull=0, the code path master had: every gauge shown) -
// and their records are compared. Every draw three makes is caught at WebGLRenderer.renderBufferDirect. The script: the build
// rolled out, the chase settled; 4 frames counted; 90 frames on (the clock's hand, the engine's readings move) with an impact
// mark put on the glazing (FLYDIY_GLASS_TEST) while the gauges are hidden; the COCKPIT entered (FLIGHT_PROBE.camMode) and its
// FIRST frame caught draw by draw; 5 frames on; back to the chase and its first frame.
//   C1 THE CULL WORKS: at the chase ON hides gauges (GAUGE_CULL.stats().hidden > 0) and draws fewer main draws than OFF, by
//      exactly the meshes of the hidden groups; the shadow pass is the same count (no gauge casts).
//   C2 IT IS CONSERVATIVE: every hidden gauge, judged from its OWN centre (its pivot in the world) and the camera, covers under
//      T px of the drawing buffer's height; no hidden group carries a lamp.
//   C3 THE COCKPIT IS MASTER'S: its FIRST frame after the switch draws, draw for draw (owner, material, geometry sizes, group,
//      in order), what OFF draws on that frame; no gauge is hidden on it; and 5 frames on the counts still agree.
//   C4 THE HANDS NEVER STOPPED: every gauge's pose (position and quaternion, to the bit) is ON's as OFF's after the hidden
//      frames and in the cockpit: a hidden hand is posed every frame and comes back where its reading is.
//   C5 THE GLASS MARK: the aeroplane-wide crack block (uCrackN / uCrackP / uCrackQ) holds the same values ON and OFF after a
//      mark put on while the gauges were hidden (the marks are uniforms of the block, never of a mesh).
//   C6 BACK TO THE CHASE: the first chase frame after the cockpit hides gauges again, by exactly their meshes against OFF.
//   C7 THE SOURCE: gaugeCull runs after placeCamera and its two overrides, before the render; no material and no program are
//      made by it (no `new THREE.*Material` nor onBeforeCompile in its text).
// Both pages draw the WHOLE cabin outside (?cabinfar=0): the simple one (cabin_far.js, GATE CABINFAR) draws no gauge, and
// the cull works where it is not drawn - the option off, a hurt cabin, a generated model. C16 of GATE CABINFAR holds that.
// Usage: node tools/_gaugecull_check.js [--build builds/x.json[,...]]   (one final `GATE GAUGECULL: PASS|FAIL`)
'use strict';
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..'), argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const BUILDS = opt('build', 'builds/cub_2026-09-20_corrected.json,builds/cessna172r_2026-11-08.json').split(',');
const T = 4;

// ---- one page (a child process): --page <build> <on|off> <out.json>
async function page(build, mode, out) {
  const { openPage } = require('./_page_node.js');
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, build), 'utf8') }, query: 'simw=0&cabinfar=0' + (mode === 'off' ? '&gaugecull=0' : '') });
  const W = P.win, rec = {};
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  W.document.getElementById('bGo').click();
  const tripDone = () => { const t = W.FLYDIY_TRIPS && W.FLYDIY_TRIPS[W.FLYDIY_TRIPS.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
  await P.until(() => W.FLYDIY_TRIPS ? tripDone() : (W.BOOT.state === 'gone' && W.BOOT.set === 'rollout'), 900000);
  await P.frames(40);
  const FP = W.FLIGHT_PROBE, R = W.FLYDIY_RENDERER, m = FP.model(), THREE = W.THREE;
  FP.camSettle(); await P.frames(2);
  let log = null, cam = null; const camN = new Map();
  const orig = R.renderBufferDirect;
  R.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
    if (log) { const sh = !!(material && (material.isMeshDepthMaterial || material.isMeshDistanceMaterial)); if (sh) log.shadow++; else { log.main++; if (camera && camera.isPerspectiveCamera) camN.set(camera, (camN.get(camera) || 0) + 1);
      if (log.keys) { const own = W.PROGRAMS && W.PROGRAMS.ownersOf ? (W.PROGRAMS.ownersOf(material) || [])[0] : ''; const g = geometry || {}, a = g.attributes && g.attributes.position;
        log.keys.push([own || material.type, material.name || '', a ? a.count : 0, g.index ? g.index.count : 0, group ? group.start + ':' + group.count : '-'].join('|')); } } }
    return orig.apply(this, arguments);
  };
  const count = async (n, keys) => { log = { main: 0, shadow: 0, keys: keys ? [] : null }; await P.frames(n); const L = log; log = null; return { main: L.main / n, shadow: L.shadow / n, keys: L.keys }; };
  const pose = () => m.gauges.map(g => { const o = g.obj; return [o.position.x, o.position.y, o.position.z, o.quaternion.x, o.quaternion.y, o.quaternion.z, o.quaternion.w].join(','); }).join(';');
  const meshesOf = g => { let n = 0; g.obj.traverse(o => { if ((o.isMesh || o.isLine) && o.visible !== false && !(o.userData && o.userData.pickPad)) n++; }); return n; };
  const lampMesh = new Set((m.lamps || []).map(l => l.mesh));
  // the chase
  rec.chase = await count(4); cam = [...camN.entries()].sort((x, y) => y[1] - x[1]).map(x => x[0])[0] || null;
  const S = W.GAUGE_CULL; rec.stats = S ? S.stats() : null;
  rec.hidden = m.gauges.map((g, i) => g.gcHid ? i : -1).filter(i => i >= 0);
  rec.hiddenMeshes = m.gauges.filter(g => g.gcHid).reduce((a, g) => { g.obj.visible = true; const n = meshesOf(g); g.obj.visible = false; return a + n; }, 0);
  rec.hiddenLamp = m.gauges.filter(g => g.gcHid && g.obj.children.some(c => lampMesh.has(c))).length;
  // C2: each hidden gauge from its own centre
  { const B = new THREE.Vector2(); R.getDrawingBufferSize(B); const c = cam || W.FLYDIY_CAMERA; const cp = new THREE.Vector3(), gp = new THREE.Vector3(); rec.worst = 0;
    if (c) { c.getWorldPosition(cp); const k = B.y * (c.zoom || 1) / (2 * Math.tan(c.fov * Math.PI / 360)), s = m.grp.matrixWorld.getMaxScaleOnAxis();
      for (const g of m.gauges) if (g.gcHid) { g.obj.getWorldPosition(gp); const px = 2 * g.gcR * s * k / Math.max(1e-3, gp.distanceTo(cp)); rec.worst = Math.max(rec.worst, px); } rec.bufH = B.y; rec.fov = c.fov; } else rec.worst = null; }
  // 90 frames on, a glass mark put on with the gauges hidden
  await P.frames(30); rec.mark = W.FLYDIY_GLASS_TEST ? W.FLYDIY_GLASS_TEST(1) : 'no hook'; await P.frames(60);
  rec.hiddenBeforeCockpit = m.gauges.filter(g => g.gcHid).length;
  rec.poseChase = pose();
  // the cockpit: its first frame, draw by draw
  FP.camMode('cockpit');
  rec.cockpit1 = await count(1, true);
  rec.cockpitHidden = m.gauges.filter(g => g.gcHid || g.obj.visible === false).length;
  rec.cockpit5 = await count(5);
  rec.poseCockpit = pose();
  const U = W.AEROSKIN && W.AEROSKIN.aeroSharedU ? W.AEROSKIN.aeroSharedU(THREE) : null;
  rec.crack = U ? ['uCrackN', 'uCrackP', 'uCrackQ'].map(k => { const v = U[k] && U[k].value; return k + '=' + (v == null ? '-' : Array.isArray(v) ? v.map(x => x && x.toArray ? x.toArray().join(',') : x).join(';') : v.toArray ? v.toArray().join(',') : String(v)); }).join(' ') : 'no block';
  // back to the chase
  FP.camMode('chase');
  rec.back1 = await count(1);
  rec.backHidden = m.gauges.map((g, i) => g.gcHid ? i : -1).filter(i => i >= 0);
  rec.backMeshes = m.gauges.filter(g => g.gcHid).reduce((a, g) => { g.obj.visible = true; const n = meshesOf(g); g.obj.visible = false; return a + n; }, 0);
  rec.gauges = m.gauges.length; rec.errors = (P.errors || []).slice(0, 5).map(String);
  R.renderBufferDirect = orig;
  fs.writeFileSync(out, JSON.stringify(rec)); process.exit(0);
}

const CHECKS = []; let FAIL = 0;
const check = (id, ok, what, detail) => { CHECKS.push([id, ok]); if (!ok) FAIL++; console.log((ok ? 'ok   ' : 'FAIL ') + id + ' ' + what + (detail ? ' | ' + detail : '')); };
const run = (build, mode, out) => new Promise(res => { const c = spawn(process.execPath, ['--max-old-space-size=6144', __filename, '--page', build, mode, out], { stdio: ['ignore', 'pipe', 'pipe'] }); let e = ''; c.stderr.on('data', d => e += d); c.stdout.on('data', d => e += d); c.on('exit', code => res({ code, e })); });

(async () => {
  if (argv[0] === '--page') return page(argv[1], argv[2], argv[3]);
  // C7: the source
  const app = fs.readFileSync(path.join(ROOT, 'src/viewer/app.js'), 'utf8'), i0 = app.indexOf('function gaugeCullPrep('), i1 = app.indexOf('function flCamera()');
  const body = i0 > 0 && i1 > i0 ? app.slice(i0, i1) : '';
  const call = app.indexOf('    gaugeCull();'), place = app.indexOf('storyIntroPlace();             // G3380'), rend = app.indexOf('THE ONLY RENDER TO THE DEFAULT FRAMEBUFFER');
  check('C7', !!body && call > place && place > 0 && call < rend && !/new THREE\.\w*Material|onBeforeCompile|ShaderMaterial/.test(body), 'gaugeCull after the eye is placed, before the render; it makes no material and no program');
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'gaugecull-'));
  for (const b of BUILDS) {
    const tag = path.basename(b, '.json'), A = path.join(tmp, tag + '_on.json'), B = path.join(tmp, tag + '_off.json');
    const [ra, rb] = await Promise.all([run(b, 'on', A), run(b, 'off', B)]);
    if (ra.code || rb.code || !fs.existsSync(A) || !fs.existsSync(B)) { check('RUN ' + tag, false, 'the two pages ran', 'on exit ' + ra.code + ' ' + ra.e.slice(-300) + ' | off exit ' + rb.code + ' ' + rb.e.slice(-300)); continue; }
    const a = JSON.parse(fs.readFileSync(A, 'utf8')), o = JSON.parse(fs.readFileSync(B, 'utf8'));
    console.log('-- ' + tag + ': ' + a.gauges + ' gauges; chase main ON ' + a.chase.main + ' / OFF ' + o.chase.main + ', shadow ' + a.chase.shadow + ' / ' + o.chase.shadow + '; hidden ' + a.hidden.length + ' groups (' + a.hiddenMeshes + ' meshes); worst hidden ' + (a.worst == null ? '-' : a.worst.toFixed(2)) + ' px on a ' + a.bufH + '-line buffer, fov ' + a.fov);
    check('C1 ' + tag, a.hidden.length > 0 && o.hidden.length === 0 && Math.abs((o.chase.main - a.chase.main) - a.hiddenMeshes) < 1e-9 && a.chase.shadow === o.chase.shadow,
      'the chase hides gauges, by exactly their meshes in the main pass, the shadow pass unchanged', 'main OFF - ON = ' + (o.chase.main - a.chase.main) + ', hidden meshes ' + a.hiddenMeshes + ', shadow ' + a.chase.shadow + ' / ' + o.chase.shadow);
    check('C2 ' + tag, a.worst != null && a.worst < T && a.hiddenLamp === 0, 'every hidden gauge covers under ' + T + ' px from its own centre; no lamp hidden', 'worst ' + (a.worst == null ? '-' : a.worst.toFixed(3)) + ' px, lamps hidden ' + a.hiddenLamp);
    const same = a.cockpit1.keys.length === o.cockpit1.keys.length && a.cockpit1.keys.every((k, i) => k === o.cockpit1.keys[i]);
    let firstDiff = ''; if (!same) { const n = Math.max(a.cockpit1.keys.length, o.cockpit1.keys.length); for (let i = 0; i < n; i++) if (a.cockpit1.keys[i] !== o.cockpit1.keys[i]) { firstDiff = 'draw ' + i + ': ON ' + a.cockpit1.keys[i] + ' / OFF ' + o.cockpit1.keys[i]; break; } }
    check('C3 ' + tag, same && a.cockpitHidden === 0 && a.cockpit5.main === o.cockpit5.main && a.cockpit5.shadow === o.cockpit5.shadow && a.hiddenBeforeCockpit > 0,
      'the cockpit\'s FIRST frame draws what OFF draws, draw for draw; no gauge hidden on it; 5 frames on the same counts', 'first frame ' + a.cockpit1.keys.length + ' / ' + o.cockpit1.keys.length + ' draws' + (firstDiff ? ', ' + firstDiff : '') + '; hidden on it ' + a.cockpitHidden + ' (were ' + a.hiddenBeforeCockpit + '); 5 frames main ' + a.cockpit5.main + ' / ' + o.cockpit5.main);
    check('C4 ' + tag, a.poseChase === o.poseChase && a.poseCockpit === o.poseCockpit && a.poseChase.length > 0, 'every gauge\'s pose is OFF\'s to the bit after the hidden frames and in the cockpit');
    const placed = r => !!(r.mark && Number.isInteger(r.mark.at)) && /uCrackN=1 /.test(r.crack);   // (the hook returns the mark it placed, null with no glazing)
    check('C5 ' + tag, placed(a) && placed(o) && a.mark.at === o.mark.at && a.crack === o.crack, 'the glass mark put on while hidden: the crack block the same ON and OFF', 'ON point ' + (a.mark && a.mark.at) + ' ' + String(a.crack).slice(0, 110) + ' | OFF point ' + (o.mark && o.mark.at) + ' ' + (o.crack === a.crack ? 'the same block' : String(o.crack).slice(0, 400)));
    check('C6 ' + tag, a.backHidden.length > 0 && o.backHidden.length === 0 && Math.abs((o.back1.main - a.back1.main) - a.backMeshes) < 1e-9, 'the first chase frame after the cockpit hides gauges again, by exactly their meshes', 'hidden ' + a.backHidden.length + ' (were ' + a.hidden.length + '), main OFF - ON ' + (o.back1.main - a.back1.main) + ', meshes ' + a.backMeshes);
    if (a.errors.length || o.errors.length) console.log('   page errors: ON ' + JSON.stringify(a.errors).slice(0, 300) + ' | OFF ' + JSON.stringify(o.errors).slice(0, 300));
  }
  console.log('GATE GAUGECULL: ' + (FAIL ? 'FAIL (' + FAIL + ')' : 'PASS'));
  process.exit(FAIL ? 1 : 0);
})().catch(e => { console.log('FAIL thrown: ' + (e && e.stack || e)); console.log('GATE GAUGECULL: FAIL (thrown)'); process.exit(1); });
