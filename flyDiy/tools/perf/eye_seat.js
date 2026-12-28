#!/usr/bin/env node
// tools/perf/eye_seat.js - a READING (World, 28 Dec, A0: the glare stills' C172 eye sat in the panel; is GATE GLARESEAT's 300-direction
// count valid?). Not a gate. Per aeroplane, the real page in node (tools/_page_node.js), flydiy.wip seeded as every rig does:
//   A  a fresh boot, the cockpit view, nothing held or placed (Perf's way: the right seat): the game's eye in the AEROPLANE's frame
//      (model.grp.worldToLocal) and its distance to the CG;
//   B  the glare rig's path on the same page: paused, FLIGHT_PROBE.place (by + turn), the cockpit asked again: the eye in the
//      aeroplane's frame again - how far it left A's (the rig's fault, if any);
//   C  from A's eye, master's glare ray over the same 300 directions as the gate (seeded, the same jitter): how many found the light
//      clear, and for every blocked one WHAT stopped it (the first solid hit of the way out, or of the way back: object name, its
//      parent's, the material's transparent / opacity, the distance).
//   node tools/perf/eye_seat.js [--build a.json,b.json] [--out file.json]
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..', '..'), argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const BUILDS = opt('build', 'builds/cub_2026-09-20_corrected.json,builds/cessna172r_2026-11-08.json,builds/player/twin_otter_v2_2026-12-24.json,builds/candidates/dc3_2026-10.json,builds/candidates/camel_2026-10.json').split(',');
const r3 = v => Math.round(v * 1000) / 1000;
async function page(build, out) {
  const { openPage } = require(path.join(ROOT, 'tools', '_page_node.js'));
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, build), 'utf8') }, query: 'simw=0' });
  const W = P.win, rec = { build };
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  W.document.getElementById('bGo').click();
  const tripDone = () => { const t = W.FLYDIY_TRIPS && W.FLYDIY_TRIPS[W.FLYDIY_TRIPS.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
  await P.until(() => W.FLYDIY_TRIPS ? tripDone() : (W.BOOT.state === 'gone' && W.BOOT.set === 'rollout'), 900000);
  await P.frames(40);
  const FP = W.FLIGHT_PROBE, THREE = W.THREE, G = W.SKY_GLARE, cam = FP.camera(), model = FP.model(), s = FP.sim();
  let occF = null; const so = G.setOccluders; G.setOccluders = f => { occF = f; return so(f); };
  const eyeRead = () => { model.grp.updateMatrixWorld(true); const l = model.grp.worldToLocal(cam.position.clone()), cg = s.cgPos();
    return { mode: FP.camModeNow(), local: [r3(l.x), r3(l.y), r3(l.z)], cgDist: r3(Math.hypot(cam.position.x - cg[0], cam.position.y - cg[1], cam.position.z - cg[2])) }; };
  FP.camMode('cockpit'); await P.frames(30);
  rec.A = eyeRead();
  // C: the rays from A's eye (the gate's directions and jitter)
  const occ = occF ? occF() : null; rec.occ = !!occ;
  if (occ) {
    const rc = new THREE.Raycaster(), solid = h => { const m = Array.isArray(h.object.material) ? h.object.material[0] : h.object.material; return h.object.visible && !(m && m.transparent && (m.opacity == null || m.opacity < 0.8)); };
    const nm = o => (o.name || o.type) + (o.parent ? '<' + (o.parent.name || o.parent.type) : '');
    const mat = o => { const m = Array.isArray(o.material) ? o.material[0] : o.material; return m ? (m.transparent ? 't' : 'o') + (m.opacity != null ? (+m.opacity).toFixed(2) : '') : '-'; };
    let seed = 31337; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    const f = cam.getWorldDirection(new THREE.Vector3()), rt = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize(), u = new THREE.Vector3().crossVectors(rt, f);
    let clear = 0; const by = {};
    for (let k = 0; k < 300; k++) {
      const d = f.clone().addScaledVector(rt, (rnd() * 2 - 1) * 1.2).addScaledVector(u, (rnd() * 2 - 0.5) * 0.8).normalize();
      const e = cam.position.clone().add(new THREE.Vector3((rnd() - 0.5) * 0.2, (rnd() - 0.5) * 0.1, (rnd() - 0.5) * 0.2));
      rc.set(e, d); rc.near = 0; rc.far = 8000; const out = rc.intersectObjects(occ, true).find(h => h.distance > 0.3 && solid(h));
      let why = null;
      if (out) why = 'out:' + nm(out.object) + ':' + mat(out.object) + '@' + out.distance.toFixed(2);
      else { rc.set(e.clone().addScaledVector(d, 60), d.clone().negate()); rc.far = 59.7; const back = rc.intersectObjects(occ, true).find(h => h.object.visible && solid(h));
        if (back) why = 'back:' + nm(back.object) + ':' + mat(back.object) + '@' + (60 - back.distance).toFixed(2) + 'm from the eye'; }
      if (!why) clear++; else { const key = why.replace(/@[0-9.]+.*$/, ''); (by[key] = by[key] || { n: 0, ex: why }).n++; }
    }
    rec.C = { clear, of: 300, blockers: Object.entries(by).sort((a, b) => b[1].n - a[1].n).slice(0, 8).map(([k, v]) => k + ' x' + v.n + ' (e.g. ' + v.ex + ')') };
  }
  // B: the rig's path - paused, placed 3 m up and turned 1 rad, the cockpit asked again
  const pb = W.document.getElementById('bPause'); if (pb && /pause/i.test(pb.textContent)) pb.click();
  const cg = s.cgPos(); await FP.place({ by: [5, 3, 5], zeroV: true }); await P.frames(30); rec.B1 = eyeRead();
  await FP.place({ turn: 1 }); await P.frames(30); rec.B2 = eyeRead();
  FP.camMode('cockpit'); await P.frames(30); rec.B3 = eyeRead();
  const dl = (a, b) => r3(Math.hypot(a.local[0] - b.local[0], a.local[1] - b.local[1], a.local[2] - b.local[2]));
  rec.Bmoved = { placed: dl(rec.A, rec.B1), turned: dl(rec.A, rec.B2), askedAgain: dl(rec.A, rec.B3) };
  rec.errors = (P.errors || []).filter(e => !/impostor bake/.test(String(e))).slice(0, 4).map(e => String(e).slice(0, 300));
  fs.writeFileSync(out, JSON.stringify(rec));
}
(async () => {
  if (argv[0] === '--page') { try { await page(argv[1], argv[2]); process.exit(0); } catch (e) { console.error(e && e.stack || e); process.exit(1); } }
  const out = opt('out', path.join(os.tmpdir(), 'eye_seat.json')), res = [];
  for (let i = 0; i < BUILDS.length; i += 2) {
    const part = BUILDS.slice(i, i + 2).map(b => ({ b, f: out.replace(/\.json$/, '') + '_' + path.basename(b, '.json') + '.json' }));
    await Promise.all(part.map(p => new Promise(r => { const c = spawn(process.execPath, ['--max-old-space-size=6144', __filename, '--page', p.b, p.f], { stdio: 'inherit' }); c.on('exit', code => { p.code = code; r(); }); })));
    for (const p of part) { const r = p.code === 0 && fs.existsSync(p.f) ? JSON.parse(fs.readFileSync(p.f, 'utf8')) : { build: p.b, failed: p.code }; res.push(r); console.log('EYESEAT ' + JSON.stringify(r)); }
  }
  fs.writeFileSync(out, JSON.stringify(res, null, 1));
})();
