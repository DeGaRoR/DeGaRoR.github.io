#!/usr/bin/env node
// _cabinfar_check.js - GATE CABINFAR (WS-299, the user 15 Dec): THE CABIN IS SIMPLIFIED OUTSIDE THE COCKPIT VIEW, AND THE
// COCKPIT VIEW DRAWS EXACTLY WHAT IT DID. src/viewer/cabin_far.js, app.js cabinFar (?cabinfar=0 off).
//
// HOW: the page in node (tools/_page_node.js: dev.html's scripts, the recording GL, the virtual clock), per build TWO pages
// run the same script - ON (the default, simple) and OFF (?cabinfar=0: the full cabin everywhere, what master draws) - and
// their records are compared. Every draw three makes is caught at WebGLRenderer.renderBufferDirect. The script: roll out, the
// chase settled, 4 frames counted; an impact mark on the glazing while the cabin is simple; the COCKPIT entered and its FIRST
// frame caught draw by draw; 5 frames on; the chase again; the option to full and back; the damage rule.
//   C1 IT SAVES: at the chase ON draws at least 60 fewer main draws than OFF; the simple cabin is at most 14 draws; the
//      shadow pass is the same count.
//   C2 NO NEW PROGRAM: after the whole script the renderer holds no program key ON that OFF does not.
//   C3 THE COCKPIT IS MASTER'S: its first frame draws, draw for draw (owner, material, sizes, in order), what OFF draws; no
//      simple mesh on it; 5 frames on the counts agree.
//   C4 THE HANDS NEVER STOPPED: every gauge's pose is OFF's to the bit after the simple frames and in the cockpit.
//   C5 THE GLASS MARK: the aeroplane-wide crack block holds the same values ON and OFF.
//   C6 BACK TO THE CHASE: the first frame after the cockpit is simple again, the same draw count as before.
//   C7 THE SOURCE: cabinFar runs after the eye is placed and before the render; the module makes no material of its own kind.
//   C8 THE OPTION AND THE WRECK: the menu's 'full' draws OFF's count; the damage rule says full from the first broken member,
//      a loose piece or a lasting bend of 3 % (never for less), and simple again once healed.
//   C9 WHAT IT HOLDS: a dash picture, the low seats, and a control mesh for the pedals, throttle and stick or yoke.
// Usage: node tools/_cabinfar_check.js [--build builds/x.json[,...]]   (one final `GATE CABINFAR: PASS|FAIL`)
'use strict';
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..'), argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const BUILDS = opt('build', 'builds/cub_2026-09-20_corrected.json,builds/cessna172r_2026-11-08.json').split(',');

// ---- one page (a child process): --page <build> <on|off> <out.json>
async function page(build, mode, out) {
  const { openPage } = require('./_page_node.js');
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, build), 'utf8') }, query: 'simw=0' + (mode === 'off' ? '&cabinfar=0' : '') });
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
  const farShown = () => { let n = 0; m.grp.traverse(o => { if (o.userData && o.userData.cabinFar && o.visible) n++; }); return n; };
  // the chase
  rec.chase = await count(4); cam = [...camN.entries()].sort((x, y) => y[1] - x[1]).map(x => x[0])[0] || null;
  rec.info = W.CABIN_FAR ? W.CABIN_FAR.stats(m) : null; rec.farChase = farShown();
  // 90 frames on, a glass mark put on with the gauges hidden
  await P.frames(30); rec.mark = W.FLYDIY_GLASS_TEST ? W.FLYDIY_GLASS_TEST(1) : 'no hook'; await P.frames(60);
  rec.poseChase = pose();
  // the cockpit: its first frame, draw by draw
  FP.camMode('cockpit');
  rec.cockpit1 = await count(1, true);
  rec.farCockpit = farShown();
  rec.cockpit5 = await count(5);
  rec.poseCockpit = pose();
  const U = W.AEROSKIN && W.AEROSKIN.aeroSharedU ? W.AEROSKIN.aeroSharedU(THREE) : null;
  rec.crack = U ? ['uCrackN', 'uCrackP', 'uCrackQ'].map(k => { const v = U[k] && U[k].value; return k + '=' + (v == null ? '-' : Array.isArray(v) ? v.map(x => x && x.toArray ? x.toArray().join(',') : x).join(';') : v.toArray ? v.toArray().join(',') : String(v)); }).join(' ') : 'no block';
  // back to the chase
  FP.camMode('chase');
  rec.back1 = await count(1);
  // the option, then a part come loose
  if (W.CABIN_FAR) { const C = W.CABIN_FAR.S; C.mode = 'full'; rec.optFull = await count(1); C.mode = 'simple'; rec.optBack = await count(1);
    // the damage rule, on made-up states, then the full cabin it asks for
    const B = W.CABIN_FAR.broken, st = (br, nPc, set, sS) => ({ br, nPc, set: new Float32Array(set), sS });
    const D0 = st([], 1, [0, 0.004, -0.01], 'a'), D1 = st([], 1, [0, -0.04, 0], 'a');
    rec.rule = [B(null), B(D0), B(st([3], 1, [0], 'a')), B(st([], 2, [0], 'a')), B(D1)]; D1.set[1] = 0; D1.sS = 'b'; rec.rule.push(B(D1));
    W.CABIN_FAR.frame(THREE, m, true, false); rec.loose = farShown(); W.CABIN_FAR.frame(THREE, m, false, false); rec.healed = farShown(); }
  rec.programs = (R.info.programs || []).map(p => p.cacheKey).sort();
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
  const app = fs.readFileSync(path.join(ROOT, 'src/viewer/app.js'), 'utf8'), mod = fs.readFileSync(path.join(ROOT, 'src/viewer/cabin_far.js'), 'utf8');
  const call = app.indexOf('    cabinFar();'), place = app.indexOf('storyIntroPlace();             // G3380'), rend = app.indexOf('THE ONLY RENDER TO THE DEFAULT FRAMEBUFFER');
  check('C7', call > place && place > 0 && call < rend && !/new THREE\.\w*Material|ShaderMaterial/.test(mod) && /CABIN_FAR\.broken\(D\)/.test(app), 'cabinFar after the eye is placed, before the render; its material is the gauge faces\' clone');
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'cabinfar-'));
  for (const b of BUILDS) {
    const tag = path.basename(b, '.json'), A = path.join(tmp, tag + '_on.json'), B = path.join(tmp, tag + '_off.json');
    const [ra, rb] = await Promise.all([run(b, 'on', A), run(b, 'off', B)]);
    if (ra.code || rb.code || !fs.existsSync(A) || !fs.existsSync(B)) { check('RUN ' + tag, false, 'the two pages ran', 'on exit ' + ra.code + ' ' + ra.e.slice(-300) + ' | off exit ' + rb.code + ' ' + rb.e.slice(-300)); continue; }
    const a = JSON.parse(fs.readFileSync(A, 'utf8')), o = JSON.parse(fs.readFileSync(B, 'utf8'));
    const I = a.info || {};
    console.log('-- ' + tag + ': chase main ON ' + a.chase.main + ' / OFF ' + o.chase.main + ', shadow ' + a.chase.shadow + ' / ' + o.chase.shadow + '; ' + JSON.stringify(I));
    check('C1 ' + tag, o.chase.main - a.chase.main >= 60 && a.farChase > 0 && a.farChase <= 14 && o.farChase === 0 && a.chase.shadow === o.chase.shadow, 'the chase saves 60 draws or more, the simple cabin is 14 or fewer, the shadow pass unchanged', 'OFF - ON ' + (o.chase.main - a.chase.main) + ', simple cabin ' + a.farChase + ' draws, shadow ' + a.chase.shadow + ' / ' + o.chase.shadow);
    const offP = new Set(o.programs), extra = a.programs.filter(k => !offP.has(k));
    check('C2 ' + tag, a.programs.length > 0 && extra.length === 0, 'no program ON that OFF does not hold', a.programs.length + ' / ' + o.programs.length + (extra.length ? ', extra: ' + extra.map(k => k.slice(0, 90)).join(' || ') : ''));
    const same = a.cockpit1.keys.length === o.cockpit1.keys.length && a.cockpit1.keys.every((k, i) => k === o.cockpit1.keys[i]);
    let firstDiff = ''; if (!same) { const n = Math.max(a.cockpit1.keys.length, o.cockpit1.keys.length); for (let i = 0; i < n; i++) if (a.cockpit1.keys[i] !== o.cockpit1.keys[i]) { firstDiff = 'draw ' + i + ': ON ' + a.cockpit1.keys[i] + ' / OFF ' + o.cockpit1.keys[i]; break; } }
    check('C3 ' + tag, same && a.farCockpit === 0 && a.cockpit5.main === o.cockpit5.main && a.cockpit5.shadow === o.cockpit5.shadow, 'the cockpit\'s FIRST frame draws what OFF draws, draw for draw; nothing simple on it; 5 frames on the same counts', 'first frame ' + a.cockpit1.keys.length + ' / ' + o.cockpit1.keys.length + (firstDiff ? ', ' + firstDiff : '') + '; 5 frames main ' + a.cockpit5.main + ' / ' + o.cockpit5.main);
    check('C4 ' + tag, a.poseChase === o.poseChase && a.poseCockpit === o.poseCockpit && a.poseChase.length > 0, 'every gauge\'s pose is OFF\'s to the bit after the simple frames and in the cockpit');
    check('C5 ' + tag, a.crack === o.crack && typeof a.mark === 'number', 'the glass mark: the crack block the same ON and OFF', 'mark ' + a.mark + ' / ' + o.mark);
    check('C6 ' + tag, o.back1.main - a.back1.main === o.chase.main - a.chase.main, 'the first chase frame after the cockpit is simple again', 'OFF - ON ' + (o.back1.main - a.back1.main) + ' (was ' + (o.chase.main - a.chase.main) + ')');
    check('C8 ' + tag, !!a.optFull && a.optFull.main - a.optBack.main === o.chase.main - a.chase.main && a.optFull.main === o.chase.main && JSON.stringify(a.rule) === '[false,false,true,true,true,false]' && a.loose === 0 && a.healed === a.farChase, 'the option full draws the full cabin, simple again after; broken, loose or bent: the full cabin until healed', a.optFull ? 'full ' + a.optFull.main + ' / ' + o.chase.main + ', simple ' + a.optBack.main + '; rule ' + JSON.stringify(a.rule) + '; simple meshes broken ' + a.loose + ', healed ' + a.healed : '-');
    check('C9 ' + tag, !!I.dash && I.seatTris > 0 && a.farChase >= 4, 'a dash picture, the low seats, the moving controls', 'dash ' + I.dash + ', ' + I.onDash + ' objects on it, seats ' + I.seatTris + ' triangles, ' + a.farChase + ' draws, made in ' + I.ms + ' ms');
    if (a.errors.length || o.errors.length) console.log('   page errors: ON ' + JSON.stringify(a.errors).slice(0, 300) + ' | OFF ' + JSON.stringify(o.errors).slice(0, 300));
  }
  console.log('GATE CABINFAR: ' + (FAIL ? 'FAIL (' + FAIL + ')' : 'PASS'));
  process.exit(FAIL ? 1 : 0);
})().catch(e => { console.log('FAIL thrown: ' + (e && e.stack || e)); console.log('GATE CABINFAR: FAIL (thrown)'); process.exit(1); });
