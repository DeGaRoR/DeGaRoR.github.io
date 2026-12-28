#!/usr/bin/env node
// tools/perf/hull_eye.js - a READING (World, 28 Dec, A0: why does the cockpit view not hold on boat lab 117, the twin on the hull?). Not a gate.
// The sweep's path (flydiy.wip, Go, the launch dialog 'water', the roll-out), then the cockpit asked: the view mode after 1, 5, 30, 120
// frames, the damage, the sim's height above the water and speed, and the same for a control plane (boat lab 121, which held).
//   node tools/perf/hull_eye.js [--build a.json,b.json]
'use strict';
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..', '..'), argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const BUILDS = opt('build', 'builds/boatlab/be103.json,builds/boatlab/fourBare.json').split(',');
const r2 = v => Math.round(v * 100) / 100;
async function page(build) {
  const { openPage } = require(path.join(ROOT, 'tools', '_page_node.js'));
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, build), 'utf8') }, query: 'simw=0' });
  const W = P.win, rec = { build };
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  W.document.getElementById('bGo').click(); await P.frames(10);
  const ld = W.document.getElementById('edLaunch'); if (ld && !ld.hidden) { const b = ld.querySelector('button[data-k=water]'); rec.launch = b ? 'water' : 'no water button'; if (b) b.click(); }
  const tripDone = () => { const t = W.FLYDIY_TRIPS && W.FLYDIY_TRIPS[W.FLYDIY_TRIPS.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
  await P.until(() => W.FLYDIY_TRIPS ? tripDone() : (W.BOOT.state === 'gone' && W.BOOT.set === 'rollout'), 900000);
  const FP = W.FLIGHT_PROBE, s = FP.sim();
  const st = tag => { const cg = s.cgPos(), v = s.v || s.vel || [0, 0, 0], d = FP.damage ? FP.damage() : null, w = W.world || null;
    let gh = null; try { gh = FP.groundH ? FP.groundH(cg[0], cg[2]) : null; } catch (e) {}
    return { tag, mode: FP.camModeNow(), cgY: r2(cg[1]), gh: gh == null ? null : r2(gh), speed: r2(Math.hypot(v[0] || 0, v[1] || 0, v[2] || 0)),
      dmg: d ? JSON.stringify(d).slice(0, 300) : null, body: (W.document.body.className || '').slice(0, 120) }; };
  rec.at0 = st('roll-out done');
  await P.frames(40); rec.at40 = st('40 frames on');
  FP.camMode('cockpit'); rec.c0 = st('cockpit asked');
  await P.frames(1); rec.c1 = st('+1'); await P.frames(4); rec.c5 = st('+5'); await P.frames(25); rec.c30 = st('+30'); await P.frames(90); rec.c120 = st('+120');
  const pb = W.document.getElementById('bPause'); if (pb && /pause/i.test(pb.textContent)) pb.click();
  FP.camMode('cockpit'); await P.frames(30); rec.paused = st('paused, cockpit asked again');
  rec.errors = (P.errors || []).filter(e => !/impostor bake/.test(String(e))).slice(0, 4).map(e => String(e).slice(0, 300));
  return rec;
}
(async () => {
  if (argv[0] === '--page') { try { console.log('HULL ' + JSON.stringify(await page(argv[1]))); process.exit(0); } catch (e) { console.error(e && e.stack || e); process.exit(1); } }
  for (const b of BUILDS) await new Promise(res => { const c = spawn(process.execPath, ['--max-old-space-size=6144', __filename, '--page', b], { stdio: ['ignore', 'inherit', 'inherit'] }); c.on('exit', res); });
})();
