#!/usr/bin/env node
// _glareseat_check.js - GATE GLARESEAT (A0 27 Dec - the user's first subject, performance; the user 22:43: "simply removing the sun
// glare and prove with pics that it changes something we wouldn't wanna loose"). FROM THE SEAT, AND WITH THE GLARE OFF, THE GLARE
// CASTS NO RAY. sky_glare.js GLARE-SEAT: the occlusion ray and its return walked the whole cabin every frame the light was on screen
// (the page in node, the C172's seat, the ray ahead through the windscreen: 8.2 ms median a frame, 7.8 mean - the 3080's cockpit
// frame +7 ms of unnamed work), and from a closed cabin every ray came back blocked. Now o.seat (app.js: the cockpit view) or the
// GRAPHICS glare off: no ray, the glow at 0 at once. ?glareray=old: master's rays in both cases.
// GLARESEAT-2 (A0 28 Dec, the user likes the sun rays): THE SUN RAYS STAY. post_fx's shafts faded by the glare's visible, which GLARE-SEAT
// zeroes - the shafts were gone from the cockpit and with the glare off. Now they read raysVis: the ground's horizon alone where the
// mesh rays are skipped (no mesh walk), visible elsewhere. S1 asks raysVis alive from the seat and with the glare off (and equal to the
// glow outside); S2 a second mutant (the horizon step taken out); S5 post_fx reads raysVis; S4 the page asks it on every aeroplane.
// GLARESEAT-3 (REDS 28 Dec: the mutant slipped through - the seat started with the rays already up from outside): the module runs over a
// ground (a terrain stub the horizon walk reads) and S1's rays row asks BOTH directions from the seat: from a fresh start (raysVis 0) with
// the sun clear the rays RISE; then a ridge rises between the eye and the sun and the rays FALL, in the seat and with the glare off.
//   S1 THE MODULE (vendor three + sky_glare.js in a vm, an occluder that counts every raycast, the light on screen): from the seat
//      no raycast and no glow; with the glare off no raycast; from outside the rays are cast and the glow comes; ?glareray=old
//      casts from the seat as master did.
//   S2 THE GATE CAN SEE: the module with the GLARE-SEAT line taken out fails S1.
//   S3 THE SOURCE: app.js hands the glare seat: !inShed && cam.mode === 'cockpit'.
//   S4 THE PAGE (tools/_page_node.js, per aeroplane): in the cockpit view every glare update says seat and the glare casts no ray;
//      in the chase view none says seat.
//   (information, not judged) from each seat, the share of 300 directions over the view where master's ray found the light
//      clear (rayClear, the old walk): where the glare could have shown through the glass before. An open cockpit may show it.
//   node tools/_glareseat_check.js [--build a.json,b.json] [--nopage]
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..'), argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const BUILDS = opt('build', 'builds/cub_2026-09-20_corrected.json,builds/cessna172r_2026-11-08.json,builds/player/twin_otter_v2_2026-12-24.json,builds/candidates/dc3_2026-10.json,builds/candidates/camel_2026-10.json').split(',');
const SRC = path.join(ROOT, 'src', 'viewer', 'sky_glare.js');
const LINE = '    if (skip) { vis = 0; GS.skipped++; raysOnly(camera, dir); }';

// ---- S1: the module alone
function module1(src, search) {
  const ctx = { console, Math, Date, performance: { now: () => 0 }, location: { search: search || '' }, URLSearchParams };
  ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'vendor', 'three.min.js'), 'utf8'), ctx);
  vm.runInContext(src, ctx);
  const THREE = ctx.THREE, G = ctx.SKY_GLARE;
  let casts = 0; const ic = THREE.Raycaster.prototype.intersectObjects;
  THREE.Raycaster.prototype.intersectObjects = function () { casts++; return ic.apply(this, arguments); };
  const root = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial()); m.position.set(5, 0, 0); root.add(m); root.updateMatrixWorld(true);
  G.setOccluders(() => [root]);
  let ridge = false, ver = 0; const TH = (x, z) => (ridge && z < -200 ? 300 : 0), W = { terrainH: TH, groundVer: () => ver, bounds: { x0: -50000, z0: -50000, x1: 50000, z1: 50000 } };
  G.setTerrain(TH); G.setWorld(W);
  const cam = new THREE.PerspectiveCamera(60, 1.5, 0.1, 10000); cam.position.set(0, 2, 0); cam.lookAt(0, 2, -1); cam.updateMatrixWorld(true);
  const dir = new THREE.Vector3(0.1, 0.15, -1).normalize();
  const run = (o, n) => { const c0 = casts; for (let i = 0; i < n; i++) G.update(cam, dir, Object.assign({ lum: 1, aspect: 1.5 }, o)); return { casts: casts - c0, vis: G.visible, rays: G.raysVis }; };
  const r = {};
  r.seat0 = run({ seat: true }, 30);   // a fresh start in the seat, the sun clear: the rays must rise from 0
  r.out1 = run({}, 30);                 // outside, the glare on: rays, the glow rises
  r.seat = run({ seat: true }, 30);     // the seat: none, and the glow is 0
  r.out2 = run({}, 30);
  G.S.on = false; r.off = run({}, 30); G.S.on = true;
  ridge = true; ver++;                   // a ridge between the eye and the sun: the rays must fall, in the seat and with the glare off
  r.seatHill = run({ seat: true }, 30);
  G.S.on = false; r.offHill = run({}, 30); G.S.on = true;
  ridge = false; ver++;
  return r;
}
const s1ok = r => r.out1.casts >= 30 && r.out1.vis > 0.3 && r.seat.casts === 0 && r.seat.vis === 0 && r.out2.casts >= 30 && r.off.casts === 0;
// GLARESEAT-2: the sun rays' fade alive from the seat and with the glare off; outside it is the glow's own
const raysOk = r => r.seat0.rays > 0.3 && r.seat.rays > 0.3 && r.off.rays > 0.3 && r.out1.rays === r.out1.vis && r.out2.rays === r.out2.vis && r.seatHill.rays < 0.1 && r.offHill.rays < 0.1;
const show = r => 'outside ' + r.out1.casts + ' casts glow ' + r.out1.vis.toFixed(2) + '; seat ' + r.seat.casts + ' casts glow ' + r.seat.vis.toFixed(2) + '; outside again ' + r.out2.casts + '; glare off ' + r.off.casts + ' casts' + (r.seat.rays !== undefined ? '; sun rays: fresh seat ' + (+r.seat0.rays).toFixed(2) + ', seat ' + (+r.seat.rays).toFixed(2) + ', glare off ' + (+r.off.rays).toFixed(2) + ', outside ' + (+r.out1.rays).toFixed(2) + ', behind a ridge: seat ' + (+r.seatHill.rays).toFixed(2) + ', glare off ' + (+r.offHill.rays).toFixed(2) : '; no raysVis');

async function page(build, out) {
  const { openPage } = require('./_page_node.js');
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, build), 'utf8') }, query: 'simw=0' });
  const W = P.win, rec = { build };
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  W.document.getElementById('bGo').click();
  const tripDone = () => { const t = W.FLYDIY_TRIPS && W.FLYDIY_TRIPS[W.FLYDIY_TRIPS.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
  await P.until(() => W.FLYDIY_TRIPS ? tripDone() : (W.BOOT.state === 'gone' && W.BOOT.set === 'rollout'), 900000);
  await P.frames(40);
  const FP = W.FLIGHT_PROBE, THREE = W.THREE, G = W.SKY_GLARE, cam = FP.camera();
  let occF = null; const so = G.setOccluders; G.setOccluders = f => { occF = f; return so(f); };
  const up = G.update; let log = null; G.update = function (c, d, o) { if (log) { log.n++; if (o && o.seat) log.seat++; } return up.apply(this, arguments); };
  let casts = 0, glare = false; const ic = THREE.Raycaster.prototype.intersectObjects;
  THREE.Raycaster.prototype.intersectObjects = function () { if (glare) casts++; return ic.apply(this, arguments); };
  const rc0 = G.rayClear; G.rayClear = function () { glare = true; try { return rc0.apply(this, arguments); } finally { glare = false; } };
  const view = async (mode, n) => { FP.camMode(mode); await P.frames(20); log = { n: 0, seat: 0 }; const c0 = casts; await P.frames(n); const L = log; log = null; return { updates: L.n, seat: L.seat, casts: casts - c0 }; };
  rec.cockpit = await view('cockpit', 30);
  rec.chase = await view('chase', 30);
  // GLARESEAT-2: the sun rays' fade from the seat and with the glare off - the light 14 deg over the view's centre, 40 updates in one go
  // (the app's own update does not interleave), every raycast counted
  const rays = async (mode, o, off) => { FP.camMode(mode); await P.frames(20); const f = cam.getWorldDirection(new THREE.Vector3()), d = f.clone().add(new THREE.Vector3(0, 0.25, 0)).normalize();
    const on0 = G.S.on; if (off) G.S.on = false; glare = true; const c0 = casts; try { for (let i = 0; i < 40; i++) G.update(cam, d, Object.assign({ lum: 1, aspect: 1.5 }, o)); } finally { glare = false; G.S.on = on0; }
    return { rays: +(+G.raysVis).toFixed(3), vis: +G.visible.toFixed(3), casts: casts - c0, ndc: !!G.ndc.ok }; };
  rec.raysSeat = await rays('cockpit', { seat: true }, false);
  rec.raysOff = await rays('chase', {}, true);
  // (information) from the seat: where master's ray finds the light clear, over the view (300 directions, the eye leaning a little)
  FP.camMode('cockpit'); await P.frames(20); G.rayClear = rc0;
  const occ = occF; rec.occ = !!occ;
  if (occ) {
    let seed = 31337; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    const f = cam.getWorldDirection(new THREE.Vector3()), rt = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize(), u = new THREE.Vector3().crossVectors(rt, f);
    G.update(cam, f, { lum: 1 });   // (the module's ray and its camera, once)
    let clear = 0, n = 0;
    for (let k = 0; k < 300; k++) { const d = f.clone().addScaledVector(rt, (rnd() * 2 - 1) * 1.2).addScaledVector(u, (rnd() * 2 - 0.5) * 0.8).normalize(); const e = cam.position.clone().add(new THREE.Vector3((rnd() - 0.5) * 0.2, (rnd() - 0.5) * 0.1, (rnd() - 0.5) * 0.2)); n++; if (rc0(e, d, true)) clear++; }
    rec.seatClear = clear; rec.seatRays = n;
  }
  rec.errors = (P.errors || []).slice(0, 4);
  fs.writeFileSync(out, JSON.stringify(rec));
}

const CHECKS = []; let FAIL = 0;
const check = (id, ok, what, detail) => { CHECKS.push([id, ok]); if (!ok) FAIL++; console.log((ok ? 'ok   ' : 'FAIL ') + id + ' ' + what + (detail ? ' | ' + detail : '')); };
const run = (build, out) => new Promise(res => { const c = spawn(process.execPath, ['--max-old-space-size=6144', __filename, '--page', build, out], { stdio: ['ignore', 'pipe', 'pipe'] }); let e = ''; c.stderr.on('data', d => e += d); c.stdout.on('data', d => e += d); c.on('exit', code => res({ code, e })); });

(async () => {
  if (argv[0] === '--page') { try { await page(argv[1], argv[2]); process.exit(0); } catch (e) { console.error(e && e.stack || e); process.exit(1); } }
  console.log('GATE GLARESEAT - from the seat, and with the glare off, the glare casts no ray');
  const src = fs.readFileSync(SRC, 'utf8');
  let r = null; try { r = module1(src, ''); } catch (e) { r = null; check('S1', false, 'the module runs', String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')); }
  if (r) check('S1', s1ok(r), 'the module: from the seat no raycast and no glow, none with the glare off, the rays from outside', show(r));
  if (r) check('S1', raysOk(r), 'the module: the sun rays\' fade (raysVis) rises from the seat (from 0) and lives with the glare off, falls there behind a ridge, the glow\'s own outside', show(r));
  let o = null; try { o = module1(src, '?glareray=old'); } catch (e) { o = null; }
  check('S1', !!o && o.seat.casts >= 30 && o.off.casts >= 30, '?glareray=old: master\'s rays from the seat and with the glare off', o ? show(o) : 'did not run');
  // S2 the mutant
  const mut = src.includes(LINE) ? src.replace(LINE, '    if (false) { vis = 0; GS.skipped++; }') : null;
  let m = null; try { m = mut ? module1(mut, '') : null; } catch (e) { m = null; }
  check('S2', !!mut && !!m && !s1ok(m), 'the module without the GLARE-SEAT line fails S1', mut ? (m ? show(m) : 'did not run') : 'the line is not in sky_glare.js');
  const mut2 = src.includes(LINE) ? src.replace(LINE, '    if (skip) { vis = 0; GS.skipped++; }') : null;
  let m2 = null; try { m2 = mut2 ? module1(mut2, '') : null; } catch (e) { m2 = null; }
  check('S2', !!mut2 && !!m2 && s1ok(m2) && !raysOk(m2), 'the module without the rays\' horizon step fails the sun rays\' row (and only it)', mut2 ? (m2 ? show(m2) : 'did not run') : 'the line is not in sky_glare.js');
  // S5 post_fx's shafts read raysVis
  const pfx = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'post_fx.js'), 'utf8'), ra = pfx.indexOf('function rays('), rb = ra >= 0 ? pfx.slice(ra, pfx.indexOf('tBegin(', ra)) : '';
  check('S5', /G\.raysVis !== undefined \? G\.raysVis :/.test(rb), 'post_fx.js: the sun rays fade by SKY_GLARE.raysVis');
  // S3 the source
  const app = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'app.js'), 'utf8'), at = app.indexOf('SKY_GLARE.update(camera, glareDir, {'), call = at >= 0 ? app.slice(at, app.indexOf('});', at)) : '';
  check('S3', /seat: !inShed && cam\.mode === 'cockpit',/.test(call), 'app.js hands the glare seat: !inShed && cam.mode === \'cockpit\'');
  if (argv.includes('--nopage')) { console.log('GATE GLARESEAT: ' + (FAIL ? 'FAIL' : 'PASS') + ' (no page)'); process.exit(FAIL ? 1 : 0); }
  // S4 the pages
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'glareseat-'));
  const jobs = BUILDS.map((b, i) => ({ b, out: path.join(tmp, 'p' + i + '.json') })), res = [];
  for (let i = 0; i < jobs.length; i += 2) res.push(...await Promise.all(jobs.slice(i, i + 2).map(j => run(j.b, j.out))));
  jobs.forEach((j, i) => {
    const tag = path.basename(j.b, '.json');
    if (res[i].code !== 0 || !fs.existsSync(j.out)) { check('S4 ' + tag, false, 'the page ran', res[i].e.split('\n').filter(Boolean).slice(-6).join(' | ')); return; }
    const p = JSON.parse(fs.readFileSync(j.out, 'utf8')), C = p.cockpit, H = p.chase;
    check('S4 ' + tag, C.updates > 0 && C.seat === C.updates && C.casts === 0 && H.updates > 0 && H.seat === 0, 'in the cockpit every glare update says seat and no ray is cast; in the chase none says seat',
      'cockpit ' + C.seat + '/' + C.updates + ' seat, ' + C.casts + ' casts; chase ' + H.seat + '/' + H.updates + ' seat, ' + H.casts + ' casts');
    const RS = p.raysSeat, RO = p.raysOff;
    check('S4 ' + tag, !!RS && !!RO && RS.ndc && RO.ndc && RS.rays > 0.3 && RO.rays > 0.3 && RS.casts === 0 && RO.casts === 0 && RS.vis === 0 && RO.vis === 0, 'the sun rays alive from the seat and with the glare off, no ray cast, no glow',
      RS && RO ? 'seat rays ' + RS.rays + ' glow ' + RS.vis + ' ' + RS.casts + ' casts; glare off rays ' + RO.rays + ' glow ' + RO.vis + ' ' + RO.casts + ' casts' : 'not read');
    console.log('     ' + tag + ': from the seat master\'s ray found the light clear in ' + (p.seatRays ? p.seatClear + ' of ' + p.seatRays + ' directions over the view (' + Math.round(100 * p.seatClear / p.seatRays) + ' %)' : '(no occluders read)') + ' - where the glare could have shown before');
    if (p.errors && p.errors.length) console.log('     (page errors: ' + p.errors.slice(0, 2).join(' | ').slice(0, 300) + ')');
  });
  console.log('GATE GLARESEAT: ' + (FAIL ? 'FAIL' : 'PASS'));
  process.exit(FAIL ? 1 : 0);
})();
