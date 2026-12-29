#!/usr/bin/env node
// _seatcull_check.js - GATE SEATCULL (A0 28 Dec, part A of the seat job). FROM THE SEAT THE AEROPLANE'S RIGID PARTS WHOLLY OUTSIDE THE
// VIEW ARE NOT DRAWN; nothing that can be seen is ever left out, in the very picture it comes into view. app.js SEAT-CULL: for the main
// picture from the seat, a listed part (a plain childless Mesh, its positions written by no rig and unchanged since the list, casting no
// shadow of its own) whose box grown 5 cm lies wholly outside one side plane of this picture's view gets layers mask 0 for the render.
//   M1 THE RULE (app.js's own SEAT-CULL text, vendor three, in a vm; a cabin of boxes round an eye): a part ahead, one round the eye, one
//      cut by the edge of the view and one just outside the grown margin's reach are drawn; one behind and one wholly left are not; a part
//      a rig writes, a skinned part, a part casting its own shadow, a part with children are never listed; a part whose vertices moved
//      leaves the list for good; a FAST TURN (the camera turned on this very picture, its matrix not yet updated) draws what is now ahead;
//      the outside views, the shed and ?seatcull=0 leave everything; after the render every mask is back and no visible was touched.
//   M2 THE GATE CAN SEE: six broken copies (the vertex check gone; the camera's matrix not brought up to date; the aeroplane's matrices not (a door swung on this picture); left out by visible; the
//      rig-written parts listed; the margin turned inward) each fail M1.
//   S  THE SOURCE: seatCullApply(inShed) right before the main picture, seatCullRestore() in a finally right after it.
//   P  THE PAGE (tools/_page_node.js, the fixed sample of seven below, flydiy.wip): from the seat parts are left out of the main picture and every
//      one of them is truly outside the view (its box tested again, ungrown, in the picture's own camera); no listed part is ever hidden by
//      visible; every mask is back between pictures; in the chase view none is left out. (information) the parts and triangles left out.
//   node tools/_seatcull_check.js [--build a.json,b.json] [--nopage]
'use strict';
process.on('uncaughtException', e => { console.log('  ' + String(e && e.stack || e).split('\n').slice(0, 4).join(' | ')); console.log('GATE SEATCULL: FAIL'); process.exit(1); });
const fs = require('fs'), path = require('path'), vm = require('vm'), os = require('os'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..'), argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
// THE FIXED SAMPLE (A0 28 Dec, for the user: "are the parts found procedurally, for all planes?"): the C172 and the Cub, the Twin Otter
// (twin, long cabin), the Camel (biplane, open cockpit), the PA-18 on floats (the launch dialog answered 'water', as a player), the LS4
// (glider) and the DC-3 (retracting gear, long cabin); two pages at a time. Every plane in the player's list: tools/perf/seat_sweep.js, by hand
const BUILDS = opt('build', 'builds/cessna172r_2026-11-08.json,builds/cub_2026-09-20_corrected.json,builds/player/twin_otter_v2_2026-12-24.json,builds/candidates/camel_2026-10.json,builds/pa18_floats_2026-10-23.json,builds/candidates/ls4_2026-11.json,builds/candidates/dc3_2026-10.json').split(',');
const APP = path.join(ROOT, 'src', 'viewer', 'app.js');
const START = '  const SEAT_CULL = (() => {', END_RX = /  function seatCullRestore\(\) \{[^\n]*\n/;

function module1(src, search) {
  const a = src.indexOf(START), mE = a >= 0 ? END_RX.exec(src.slice(a)) : null;
  if (a < 0 || !mE) throw new Error('SEAT_CULL not found in app.js');
  const text = src.slice(a, a + mE.index + mE[0].length);
  const ctx = { console, Math, location: { search }, window: {} }; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'vendor', 'three.min.js'), 'utf8'), ctx);
  vm.runInContext('var model = null, __shed = false, inGarage = false, cam = { mode: "cockpit" }, camera = null;\n' + text +
    '\nthis.SC = SEAT_CULL; this.apply = () => seatCullApply(__shed); this.restore = seatCullRestore; this.set = (k, v) => { if (k === "model") model = v; else if (k === "camera") camera = v; else if (k === "mode") cam.mode = v; else if (k === "shed") __shed = v; };', ctx);
  const T = ctx.THREE, grp = new T.Group(), camera = new T.PerspectiveCamera(60, 16 / 9, 0.1, 5000);
  camera.position.set(0, 1, 0); camera.lookAt(0, 1, -10); camera.updateMatrixWorld();   // the eye at (0, 1, 0) looking down -z
  const box = (name, x, y, z, s = 0.2, o = {}) => { const g = new T.BoxGeometry(s, s, s), m = new T.Mesh(g, new T.MeshBasicMaterial()); m.name = name; m.position.set(x, y, z); Object.assign(m, o.mesh || {}); grp.add(m); return m; };
  const P = {
    ahead: box('ahead', 0, 1, -2), around: box('around', 0, 1, 0, 1), edge: box('edge', -2.05, 1, -2, 0.4),   // (60 deg vfov, 16:9: the left edge at x = -1.026 x the depth, -2.05 at z -2: the box across it)
    near: box('near', -2.30, 1, -2, 0.2),            // (its nearest corner 3 cm outside the left plane: drawn only by the 5 cm margin)
    behind: box('behind', 0, 1, 3), left: box('left', -9, 1, -2, 0.5), right: box('right', 6, 1, 0.5, 0.5),
    rig: box('rig', 0, 1, 4), skin: null, caster: box('caster', 0, 1, 5, 0.2, { mesh: { castShadow: true } }), parent: box('parent', 0, 1, 6), moved: box('moved', 0, 1, 7),
    turn: box('turn', 8, 1, 1, 0.5) };
  P.parent.add(new T.Mesh(new T.BoxGeometry(0.1, 0.1, 0.1), new T.MeshBasicMaterial()));
  const sg = new T.BoxGeometry(0.2, 0.2, 0.2); P.skin = new T.SkinnedMesh(sg, new T.MeshBasicMaterial()); P.skin.position.set(0, 1, 8); grp.add(P.skin);
  // a DOOR on its hinge (a group the game turns: doors, flaps, the user's own rigs): behind the eye at first, swung into view on this very
  // picture with nobody bringing its matrix up to date before the test
  const hinge = new T.Group(); hinge.position.set(0, 1, 0); grp.add(hinge); const door = new T.Mesh(new T.BoxGeometry(0.6, 0.6, 0.05), new T.MeshBasicMaterial()); door.name = 'door'; door.position.set(0, 0, 3); hinge.add(door);
  grp.updateMatrixWorld(true);
  const model = { grp, rigs: [{ posAttr: P.rig.geometry.attributes.position }], gen: false };
  ctx.set('model', model); ctx.set('camera', camera);
  const masks = () => Object.fromEntries(Object.entries(P).map(([k, o]) => [k, o.layers.mask]));
  const out = r => Object.entries(r).filter(([, v]) => v === 0).map(([k]) => k).sort().join(',');
  const vis0 = Object.values(P).map(o => o.visible).join();
  ctx.apply(); const seat = out(masks()), listed = ctx.SC.list.map(e => e.o.name).sort().join(','), visSame = Object.values(P).map(o => o.visible).join() === vis0; ctx.restore();
  const back = out(masks());
  // the vertices of 'moved' move (a wreck's riding): off the list for good, even if its box would say out
  P.moved.geometry.attributes.position.needsUpdate = true; ctx.apply(); const afterMove = out(masks()); ctx.restore();
  const dropped = ctx.SC.list.filter(e => e.gone).map(e => e.o.name).join(',');
  // the FAST TURN: the eye turned to face +x on this very picture, its matrix not brought up to date by anyone before the test
  camera.lookAt(10, 1, 0); ctx.apply(); const turned = out(masks()); ctx.restore(); camera.lookAt(0, 1, -10); camera.updateMatrixWorld();
  const doorShut = door.layers.mask; ctx.apply(); const doorBehind = door.layers.mask === 0; ctx.restore();
  hinge.rotation.y = Math.PI; ctx.apply(); const doorOpen = door.layers.mask !== 0; ctx.restore(); hinge.rotation.y = 0; grp.updateMatrixWorld(true);
  ctx.set('mode', 'chase'); ctx.apply(); const chase = out(masks()); ctx.restore(); ctx.set('mode', 'cockpit');
  ctx.set('shed', true); ctx.apply(); const shed = out(masks()); ctx.restore(); ctx.set('shed', false);
  return { seat, listed, visSame, back, afterMove, dropped, turned, chase, shed, doorBehind, doorOpen, doorMask: door.layers.mask === doorShut, on: ctx.SC.on };
}
const m1ok = r => {
  const S = new Set(r.seat.split(',').filter(Boolean)), L = new Set(r.listed.split(','));
  return ['behind', 'left', 'moved'].every(k => S.has(k)) && ['ahead', 'around', 'edge', 'near', 'turn', 'right'].every(k => !S.has(k) || k === 'turn' || k === 'right') &&
    !['rig', 'skin', 'caster', 'parent'].some(k => L.has(k) || S.has(k)) && r.visSame && r.back === '' &&
    !r.afterMove.split(',').includes('moved') && r.dropped === 'moved' &&
    !r.turned.split(',').includes('turn') && r.turned.split(',').includes('ahead') && r.chase === '' && r.shed === '' && r.doorBehind && r.doorOpen && r.doorMask;
};
const show = r => 'seat out [' + r.seat + '] listed [' + r.listed + '] | after the move [' + r.afterMove + '] dropped [' + r.dropped + '] | fast turn out [' + r.turned + '] | chase [' + r.chase + '] shed [' + r.shed + '] | the door behind ' + (r.doorBehind ? 'left out' : 'DRAWN') + ', swung into view ' + (r.doorOpen ? 'drawn' : 'LEFT OUT') + (r.visSame ? '' : ' | a visible was touched') + (r.back ? ' | masks not back [' + r.back + ']' : '');

async function page(build, outF) {
  const { openPage } = require('./_page_node.js');
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, build), 'utf8') }, query: 'simw=0' });
  const W = P.win, rec = { build };
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  W.document.getElementById('bGo').click(); await P.frames(10);
  { const ld = W.document.getElementById('edLaunch'), b = ld && !ld.hidden && ld.querySelector('button[data-k=water]'); if (b) b.click(); }   // (a float or hull build asks where to start)
  const tripDone = () => { const t = W.FLYDIY_TRIPS && W.FLYDIY_TRIPS[W.FLYDIY_TRIPS.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
  await P.until(() => W.FLYDIY_TRIPS ? tripDone() : (W.BOOT.state === 'gone' && W.BOOT.set === 'rollout'), 900000);
  await P.frames(40);
  const FP = W.FLIGHT_PROBE, R = W.FLYDIY_RENDERER, SC = W.SEAT_CULL, THREE = W.THREE, cam = FP.camera();
  let snap = null; const r0 = R.render;
  R.render = function (scene, camera) {
    if (snap && camera === cam && scene && scene.isScene && !snap.done) {
      snap.done = true; const L = SC.list, hid = L.filter(e => e.o.layers.mask === 0);
      camera.updateMatrixWorld(); const F = new THREE.Frustum(), M = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, new THREE.Matrix4().copy(camera.matrixWorld).invert());
      F.setFromProjectionMatrix(M); const pl = F.planes.slice(0, 4), bx = new THREE.Box3();
      // every part left out truly outside one side plane, ungrown (three's planes: inside when distance >= 0)
      let wrong = 0, tris = 0; for (const e of hid) { bx.copy(e.box).applyMatrix4(e.o.matrixWorld); if (!pl.some(p => { const c = [bx.min, bx.max]; for (let i = 0; i < 8; i++) { const v = new THREE.Vector3(c[i & 1].x, c[(i >> 1) & 1].y, c[(i >> 2) & 1].z); if (p.distanceToPoint(v) >= 0) return false; } return true; })) wrong++;
        const g = e.o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; }
      Object.assign(snap, { listed: L.length, hidden: hid.length, wrong, tris: Math.round(tris), hidVis: L.filter(e => !e.o.visible && e.o.userData.__scVis0 !== false).length, stats: SC.stats() });
    }
    return r0.apply(this, arguments);
  };
  const look = async (mode, yaw) => { FP.camMode(mode); await P.frames(20);
    for (const e of SC.list) e.o.userData.__scVis0 = e.o.visible;
    snap = {}; await P.frames(3); const s = snap; snap = null; s.between = SC.list.filter(e => e.o.layers.mask === 0).length; return s; };
  rec.cockpit = await look('cockpit');
  rec.chase = await look('chase');
  rec.errors = (P.errors || []).slice(0, 4).map(e => String(e).slice(0, 300));
  fs.writeFileSync(outF, JSON.stringify(rec));
}

const CHECKS = []; let FAIL = 0;
const check = (id, ok, what, detail) => { CHECKS.push([id, ok]); if (!ok) FAIL++; console.log((ok ? 'ok   ' : 'FAIL ') + id + ' ' + what + (detail ? ' | ' + detail : '')); };
const run = (build, out) => new Promise(res => { const c = spawn(process.execPath, ['--max-old-space-size=6144', __filename, '--page', build, out], { stdio: ['ignore', 'pipe', 'pipe'] }); let e = ''; c.stderr.on('data', d => e += d); c.stdout.on('data', d => e += d); c.on('exit', code => res({ code, e })); });

(async () => {
  if (argv[0] === '--page') { try { await page(argv[1], argv[2]); process.exit(0); } catch (e) { console.error(e && e.stack || e); process.exit(1); } }
  console.log('GATE SEATCULL - from the seat the aeroplane\'s rigid parts wholly outside the view are not drawn; nothing that can be seen is left out');
  const src = fs.readFileSync(APP, 'utf8');
  let r = null; try { r = module1(src, ''); } catch (e) { check('M1', false, 'the rule runs', String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')); }
  if (r) check('M1', m1ok(r), 'the rule: ahead / round the eye / at the edge / in the margin drawn, behind and left out, never a written, skinned, casting or parent part, a moved part dropped, the fast turn drawn, outside and the shed untouched, every mask back', show(r));
  let q = null; try { q = module1(src, '?seatcull=0'); } catch (e) { q = null; }
  check('M1', !!q && q.on === false && q.seat === '', '?seatcull=0: nothing is left out', q ? 'on ' + q.on + ', out [' + q.seat + ']' : 'did not run');
  const MUT = [
    ['the vertex check gone', s => s.replace("if (E.pa.version !== E.v || o.geometry.attributes.position !== E.pa) { E.gone = true; continue; }", '')],
    ['the camera\'s matrix not brought up to date', s => s.replace('camera.updateMatrixWorld(); m.grp.updateMatrixWorld(true);', 'm.grp.updateMatrixWorld(true);')],
    ['the aeroplane\'s matrices not brought up to date (a door swung on this picture)', s => s.replace('camera.updateMatrixWorld(); m.grp.updateMatrixWorld(true);', 'camera.updateMatrixWorld();')],
    ['left out by visible', s => s.replace('E.mask = o.layers.mask; o.layers.mask = 0; S.hid.push(E);', 'o.visible = false; E.mask = o.layers.mask; S.hid.push(E);').replace('H[i].o.layers.mask = H[i].mask;', 'H[i].o.visible = true;')],
    ['the rig-written parts listed', s => s.replace('written.has(pa) || ', '')],
    ['the margin turned inward', s => s.replace('const G = 0.05;', 'const G = -0.05;')]];
  for (const [what, f] of MUT) { const mut = f(src); let m = null; if (mut !== src) try { m = module1(mut, ''); } catch (e) { m = null; }
    check('M2', mut !== src && (!m || !m1ok(m)), 'the broken copy "' + what + '" fails M1', mut === src ? 'the mutant did not apply' : m ? 'caught' : 'caught (did not run)'); }
  const at = src.indexOf('    seatCullApply(inShed);'), seg = at >= 0 ? src.slice(at, at + 600) : '';
  check('S', at >= 0 && /seatCullApply\(inShed\);[^\n]*\n    try \{\n      if \(relHold\) framePresented = false;\n      else if \(aa\) framePresented = aa\.render\(/.test(seg) && /renderer\.render\(inGarage && !introAt \? garageScene\(\) : scene, camera\);\n    \} finally \{ seatCullRestore\(\); \}/.test(seg),
    'app.js applies the seat cull right before the main picture and takes it back in a finally right after');
  if (argv.includes('--nopage')) { console.log('GATE SEATCULL: ' + (FAIL ? 'FAIL' : 'PASS') + ' (no page)'); process.exit(FAIL ? 1 : 0); }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'seatcull-')), jobs = BUILDS.map((b, i) => ({ b, out: path.join(tmp, 'p' + i + '.json') }));
  const res = []; for (let i = 0; i < jobs.length; i += 2) res.push(...await Promise.all(jobs.slice(i, i + 2).map(j => run(j.b, j.out))));
  jobs.forEach((j, i) => {
    const tag = path.basename(j.b, '.json');
    if (res[i].code !== 0 || !fs.existsSync(j.out)) { check('P ' + tag, false, 'the page ran', res[i].e.split('\n').filter(Boolean).slice(-6).join(' | ')); return; }
    const p = JSON.parse(fs.readFileSync(j.out, 'utf8')), C = p.cockpit, H = p.chase;
    if (!C.done || !H.done) { check('P ' + tag, false, 'the main picture was read', JSON.stringify(p).slice(0, 300)); return; }
    check('P ' + tag, C.listed > 0 && C.hidden > 0 && C.wrong === 0 && C.hidVis === 0 && C.between === 0, 'the seat: parts left out, every one truly outside the view, none by visible, every mask back between pictures',
      C.hidden + ' of ' + C.listed + ' listed parts left out (' + C.tris + ' triangles), ' + C.wrong + ' of them in view, ' + C.hidVis + ' hidden by visible, ' + C.between + ' masks not back');
    check('P ' + tag, H.hidden === 0 && H.between === 0, 'the chase view: none left out', H.hidden + ' left out');
    if (p.errors && p.errors.length) console.log('     (page errors: ' + p.errors.slice(0, 2).join(' | ').slice(0, 300) + ')');
  });
  console.log('GATE SEATCULL: ' + (FAIL ? 'FAIL' : 'PASS'));
  process.exit(FAIL ? 1 : 0);
})();
