#!/usr/bin/env node
// tools/perf/eye_wing.js - a READING (World, 28 Dec, WS-792; A0: the low-wing C172's cockpit eye against its seat, before and after the
// garage change, with a picture; and the Chinook STOL's view for the record). Not a gate.
// Per case, the real page in node (tools/_page_node.js), flydiy.wip seeded, the garage change through GARAGE_SPEC.update (the editor's
// door) before Go, the roll-out, the cockpit view:
//   the eye in the AEROPLANE's frame (model.grp.worldToLocal), the camera's forward in that frame, the airframe's box in that frame, the
//   spec's cabin seat (cabin.seatX / seatY, noseGap, len), the meshes nearest the eye (name, distance) and whether the eye is INSIDE the box.
// --pics: the same cases in a browser (tools/page_rig.js; --soft = software GL, for a cloud worker), a cockpit picture each, straight ahead.
//   node tools/perf/eye_wing.js [--pics [--soft]] [--out dir]
'use strict';
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..', '..'), argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const C172 = 'builds/cessna172r_2026-11-08.json';
const CASES = [
  { key: 'c172', file: C172, mod: null },
  { key: 'c172-lowwing', file: C172, mod: 'lowwing' },
  { key: 'chinook-stol', file: 'builds/player/chinook_stol_2026-12-04.json', mod: null },
];
const MODJS = { lowwing: '(() => { const s = GARAGE_SPEC.get(); GARAGE_SPEC.update({ wings: s.wings.map((w, i) => (i ? w : Object.assign({}, w, { position: "low" }))) }); return GARAGE_SPEC.get().wings[0].position; })()' };
const r3 = v => Math.round(v * 1000) / 1000;
// the reading, as page code (the same text in node and in the browser)
const READ = `(() => { const FP = FLIGHT_PROBE, m = FP.model(), cam = FP.camera(), T = THREE; m.grp.updateMatrixWorld(true);
  const r3 = v => Math.round(v * 1000) / 1000, inv = new T.Matrix4().copy(m.grp.matrixWorld).invert();
  const eye = cam.position.clone().applyMatrix4(inv), fw = cam.getWorldDirection(new T.Vector3()).transformDirection(inv);
  const box = new T.Box3(); const near = [];
  m.grp.traverse(o => { if (!o.isMesh || !o.geometry) return; const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); if (!g.boundingBox || g.boundingBox.isEmpty()) return;
    const b = g.boundingBox.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld)); box.union(b);
    near.push([o.name || o.type, r3(b.distanceToPoint(eye))]); });
  near.sort((a, b) => a[1] - b[1]); const S = GARAGE_SPEC.get(), c = S.cabin || {};
  return JSON.stringify({ mode: FP.camModeNow(), eye: [r3(eye.x), r3(eye.y), r3(eye.z)], fw: [r3(fw.x), r3(fw.y), r3(fw.z)],
    box: [[r3(box.min.x), r3(box.min.y), r3(box.min.z)], [r3(box.max.x), r3(box.max.y), r3(box.max.z)]], inside: box.containsPoint(eye),
    nearest: near.slice(0, 6), wing: S.wings && S.wings[0] && S.wings[0].position, seat: { seatX: c.seatX, seatY: c.seatY, noseGap: c.noseGap, len: c.len, h: c.h, seating: c.seating } }); })()`;
async function page(key) {
  const K = CASES.find(c => c.key === key); const { openPage } = require(path.join(ROOT, 'tools', '_page_node.js'));
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, K.file), 'utf8') }, query: 'simw=0' });
  const W = P.win, rec = { key };
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  if (K.mod) { rec.mod = W.eval(MODJS[K.mod]); await P.frames(30); }
  W.document.getElementById('bGo').click(); await P.frames(10);
  const tripDone = () => { const t = W.FLYDIY_TRIPS && W.FLYDIY_TRIPS[W.FLYDIY_TRIPS.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
  await P.until(() => W.FLYDIY_TRIPS ? tripDone() : (W.BOOT.state === 'gone' && W.BOOT.set === 'rollout'), 900000);
  await P.frames(40); W.FLIGHT_PROBE.camMode('cockpit'); await P.frames(30);
  rec.read = JSON.parse(W.eval(READ)); rec.errors = (P.errors || []).filter(e => !/impostor bake/.test(String(e))).slice(0, 3).map(e => String(e).slice(0, 240));
  return rec;
}
async function pics() {
  const OUT = path.resolve(opt('out', path.join(ROOT, '..', 'ci', 'eyewing'))); fs.mkdirSync(OUT, { recursive: true }); const soft = argv.includes('--soft');
  for (const K of CASES) {
    const rig = await require(path.join(ROOT, 'tools', 'page_rig.js')).start({ cap: 1200, boot: 700, size: '1280x720', page: 'index.html', headed: !soft, soft, needGpu: !soft, name: 'eyewing-' + K.key,
      seed: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, K.file), 'utf8') } });
    try {
      if (K.mod) { console.log('EYEPIC ' + K.key + ' mod ' + await rig.J(MODJS[K.mod])); await rig.J('new Promise(r => setTimeout(r, 1500))'); }
      await rig.fly(); await rig.J('new Promise(r => setTimeout(r, 4000))');
      await rig.J("(() => { const b = document.getElementById('bPause'); if (b && /pause/i.test(b.textContent)) b.click(); return 1; })()");
      await rig.J("(FLIGHT_PROBE.camMode('cockpit'), 1)"); await rig.J('new Promise(r => setTimeout(r, 2500))');
      const rd = await rig.J(READ); console.log('EYEPIC ' + K.key + ' ' + rd);
      const png = await rig.grab(); fs.writeFileSync(path.join(OUT, 'eye_' + K.key + '.png'), png); console.log('EYEPIC ' + K.key + ' picture eye_' + K.key + '.png');
    } catch (e) { console.log('EYEPIC ' + K.key + ' FAIL ' + (e && e.message || e)); } finally { await rig.close(); }
  }
}
(async () => {
  if (argv[0] === '--page') { try { console.log('EYE ' + JSON.stringify(await page(argv[1]))); process.exit(0); } catch (e) { console.error(e && e.stack || e); process.exit(1); } }
  if (argv.includes('--pics')) { await pics(); return; }
  for (const K of CASES) await new Promise(res => { const c = spawn(process.execPath, ['--max-old-space-size=6144', __filename, '--page', K.key], { stdio: ['ignore', 'inherit', 'inherit'] }); c.on('exit', res); });
})();
