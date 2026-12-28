#!/usr/bin/env node
// tools/perf/seat_sweep.js - a READING over EVERY aeroplane (World, 28 Dec; A0 for the user: "are the parts found procedurally, for all
// planes and the generator?"). Not a gate. Per aeroplane, the real page in node (tools/_page_node.js), flydiy.wip seeded as every rig does,
// the roll-out (a float or hull build answers the launch dialog 'water', as a player), the cockpit view:
//   SEAT-CULL: the parts listed (rigid, unwritten), per view - straight, the head turned left / right / up / down (the frame's camera turned
//     right before the cull and the picture, as the head does) - the parts tested and left out (and their triangles), and every part left out
//     re-tested UNGROWN against the picture's own frustum (its 4 sides): IN VIEW must be 0; the masks all back between pictures;
//     THE SWING (the door case: no door opens in flight in the game - the editor's swing check only - so a part left out behind the head is
//     moved by its matrix to 1.5 m in front of the eye): the next picture must draw it;
//   CABIN-FIRST: the cabin's parts first (-2), and no world item before the last of them (an item with an order of its own below -2, the
//     sky, is named, not counted);
//   what the aeroplane is: wings (count, positions), engines (count, mounts), the gear's type, retractable, the glazing (open cockpits);
//   what falls onto today's path, and why (the legacy skin model.gen, nothing listed).
// The planes: builds/lists/plane_lists.json's player classes (reproduction, story, original, wip, boatlab - with a file, not riding a
// branch), plus three changed in the garage on the spot through GARAGE_SPEC.update (the join's door, as the editor's sections): the C172
// with the cabin 0.6 m longer, the C172's wing set low, the C172 with the Baron's two wing engines.
//   node tools/perf/seat_sweep.js [--only n,n|mod:cabin,...] [--shard i/n] [--jobs 2] [--out file.json]
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..', '..'), argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const CLASSES = ['reproduction', 'story', 'original', 'wip', 'boatlab'];
const C172 = 'builds/cessna172r_2026-11-08.json';
const MODS = [
  { key: 'mod:cabin', file: C172, name: 'C172, the cabin 0.6 m longer (garage: cage.paxLen)', mod: s => ({ cage: Object.assign({}, s.cage, { paxLen: (+s.cage.paxLen || 0) + 0.6 }) }) },
  { key: 'mod:lowwing', file: C172, name: 'C172, the wing set low (garage: wings[0].position)', mod: s => ({ wings: s.wings.map((w, i) => (i ? w : Object.assign({}, w, { position: 'low' }))) }) },
  { key: 'mod:twin', file: C172, name: 'C172 with two wing engines (garage: engines, the Baron\'s)', mod: (s, R) => ({ engines: JSON.parse(R('builds/player/baron_2026-12-20.json')).spec.engines }) },
];
function planes() {
  const L = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds', 'lists', 'plane_lists.json'), 'utf8')).planes;
  const rows = L.filter(p => p && CLASSES.includes(p.list) && p.file && !p.rides && !p.deleted && fs.existsSync(path.join(ROOT, p.file)))
    .map(p => ({ key: String(p.n), file: p.file, name: p.name || p.label || p.file, cls: p.list, over: p.over || null }));
  return rows.concat(MODS.map(m => ({ key: m.key, file: m.file, name: m.name, cls: 'garage-changed' })));
}
const r3 = v => Math.round(v * 1000) / 1000;
async function page(key, out) {
  const P0 = planes().find(p => p.key === key); if (!P0) throw new Error('no plane ' + key);
  const R = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
  const { openPage } = require(path.join(ROOT, 'tools', '_page_node.js'));
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': R(P0.file) }, query: 'simw=0' });
  const W = P.win, rec = { key, name: P0.name, cls: P0.cls, file: P0.file };
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  if (P0.over) rec.note = 'the list row lays an "over" on the file (' + Object.keys(P0.over).join(',') + '): the file is read as it is';
  const M = MODS.find(m => m.key === key);
  if (M) { const s0 = W.GARAGE_SPEC.get(); W.GARAGE_SPEC.update(M.mod(s0, R)); await P.frames(30); const s1 = W.GARAGE_SPEC.get(); rec.mod = { asked: Object.keys(M.mod(s0, R)), took: JSON.stringify(s1.cage.paxLen) + ' / ' + s1.wings[0].position + ' / ' + s1.engines.length + ' engines' }; }
  const S = W.GARAGE_SPEC.get();
  rec.is = { wings: (S.wings || []).length + ' ' + (S.wings || []).map(w => w.position).join('/'), engines: (S.engines || []).length + ' ' + (S.engines || []).map(e => e.mount).join('/'),
    gear: (S.gear && S.gear.type) || '?', retract: !!(S.gear && (S.gear.retract || S.gear.retractable)), glazing: (S.cabin && S.cabin.glazing) || 'none' };
  W.document.getElementById('bGo').click(); await P.frames(10);
  const ld = W.document.getElementById('edLaunch'); if (ld && !ld.hidden) { const b = ld.querySelector('button[data-k=water]') || ld.querySelector('button[data-k]'); if (b) { rec.launch = b.getAttribute('data-k'); b.click(); } }
  const tripDone = () => { const t = W.FLYDIY_TRIPS && W.FLYDIY_TRIPS[W.FLYDIY_TRIPS.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
  await P.until(() => W.FLYDIY_TRIPS ? tripDone() : (W.BOOT.state === 'gone' && W.BOOT.set === 'rollout'), 900000);
  await P.frames(40);
  const FP = W.FLIGHT_PROBE, THREE = W.THREE, cam = FP.camera(), model = FP.model(), SC = W.SEAT_CULL, SF = W.FLYDIY_SOLIDFIRST, Rr = W.FLYDIY_RENDERER;
  if (!SC || !SF) { rec.fail = 'this build lacks SEAT_CULL or FLYDIY_SOLIDFIRST'; fs.writeFileSync(out, JSON.stringify(rec)); return; }
  rec.gen = !!(model && model.gen);
  const pb = W.document.getElementById('bPause'); if (pb && /pause/i.test(pb.textContent)) pb.click();
  // the head: the frame's camera turned right before the cull and the picture (SOLID-FIRST's cabin(...) is called first, then the cull)
  let head = null, dirs = [];
  const sort = SF.sort, c0 = sort.cabin; sort.cabin = function (g) { if (g && head) { cam.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), head.yaw); cam.rotateX(head.pitch); cam.updateMatrixWorld(true); }
    if (g) dirs.push(cam.getWorldDirection(new THREE.Vector3()).toArray().map(r3).join(',')); return c0.apply(this, arguments); };
  // one picture read: in the main render, the cull's list and the opaque list
  let want = null; const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), bx = new THREE.Box3();
  const r0 = Rr.render; Rr.render = function (scene, camera) {
    if (want && camera === cam && scene && scene.isScene) {
      const H = SC.hid.slice(); pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); fr.setFromProjectionMatrix(pm);
      let inView = 0, tris = 0; const named = [];
      for (const E of H) { const o = E.o;
        // ungrown: the box is out only if all 8 corners are behind one side plane
        let out = false; for (let i = 0; i < 4 && !out; i++) { let all = true; for (let c = 0; c < 8 && all; c++) { const p = new THREE.Vector3(c & 1 ? E.box.max.x : E.box.min.x, c & 2 ? E.box.max.y : E.box.min.y, c & 4 ? E.box.max.z : E.box.min.z).applyMatrix4(o.matrixWorld); if (fr.planes[i].distanceToPoint(p) >= 0) all = false; } if (all) out = true; }
        if (!out) { inView++; if (named.length < 4) named.push(o.name || o.type); }
        const g = o.geometry; tris += g.index ? g.index.count / 3 : (g.attributes.position.count / 3); }
      const ret = r0.apply(this, arguments);
      const L = Rr.renderLists.get(scene, 0), ol = L && L.opaque ? L.opaque : [];
      const craftOf = o => { for (let p = o; p; p = p.parent) if (p === model.grp) return true; return false; };
      let last = -1; for (let i = 0; i < ol.length; i++) if (ol[i] && ol[i].sfK === -2) last = i;
      let cab = 0, before = 0; const own = {}, worldNamed = [];
      for (let i = 0; i <= last; i++) { const it = ol[i]; if (!it) continue; if (it.sfK === -2) { cab++; continue; } if (craftOf(it.object)) continue;
        if (it.sfK < -2) { const k = (it.object.name || it.object.type) + ' ' + it.sfK; own[k] = (own[k] || 0) + 1; } else { before++; if (worldNamed.length < 4) worldNamed.push((it.object.name || it.object.type) + ' k ' + it.sfK); } }
      const d = want; want = null; d({ tested: SC.last.tested, hidden: H.length, inView, inViewNamed: named, tris: Math.round(tris), cab, worldBefore: before, worldNamed, ownFirst: Object.keys(own).join(', ') });
      return ret;
    }
    return r0.apply(this, arguments);
  };
  const read = async () => { let got = null; want = r => { got = r; }; for (let k = 0; k < 6 && !got; k++) await P.frames(1); want = null; return got; };
  const masksOff = () => SC.list.filter(E => !E.gone && E.o.layers && E.o.layers.mask === 0).length;
  FP.camMode('cockpit'); await P.frames(30);
  rec.mode = FP.camModeNow(); rec.listed = SC.list.length; rec.gone = SC.list.filter(E => E.gone).length;
  if (rec.mode !== 'cockpit') { rec.fail = 'the cockpit view did not hold (' + rec.mode + ')'; }
  const VIEWS = [['straight', 0, 0], ['left', 1.2, 0], ['right', -1.2, 0], ['up', 0, 0.7], ['down', 0, -0.6]];
  rec.views = {};
  for (const [v, yaw, pitch] of VIEWS) {
    head = yaw || pitch ? { yaw, pitch } : null; dirs = []; await P.frames(4); const q = await read(); await P.frames(1); q && (q.masksOff = masksOff());
    q && (q.headSteady = dirs.length >= 3 && dirs[dirs.length - 1] === dirs[dirs.length - 2]); rec.views[v] = q;
  }
  // the swing: a part left out (straight ahead) moved by its matrix to 1.5 m in front of the eye: the next picture draws it
  head = null; await P.frames(3);
  let cand = null;
  for (const En of SC.list) { if (En.gone || !En.o.visible) continue; const o = En.o; bx.copy(En.box).applyMatrix4(o.matrixWorld); const c = bx.getCenter(new THREE.Vector3());
    const f = cam.getWorldDirection(new THREE.Vector3()); if (c.clone().sub(cam.position).dot(f) < -0.3) { cand = En; break; } }
  if (cand) {
    const o = cand.o, p0 = o.position.clone(); bx.copy(cand.box).applyMatrix4(o.matrixWorld); const c = bx.getCenter(new THREE.Vector3());
    const target = cam.position.clone().add(cam.getWorldDirection(new THREE.Vector3()).multiplyScalar(1.5)), wp = o.getWorldPosition(new THREE.Vector3());
    o.position.copy(o.parent.worldToLocal(wp.add(target.sub(c)))); if (!o.matrixAutoUpdate) o.updateMatrix();
    let drawn = null, hitHid = null; const r1 = Rr.render; Rr.render = function (scene, camera) { if (camera === cam && scene && scene.isScene && drawn === null) { hitHid = SC.hid.some(H => H === cand); drawn = !hitHid; } return r1.apply(this, arguments); };
    await P.frames(3); Rr.render = r1;
    rec.swing = { part: o.name || o.type, wasBehind: true, drawn, leftOut: hitHid };
    o.position.copy(p0); if (!o.matrixAutoUpdate) o.updateMatrix(); await P.frames(2);
  } else rec.swing = { part: null, note: 'no listed part behind the eye' };
  rec.masksOffEnd = masksOff();
  FP.camMode('chase'); await P.frames(20); rec.chase = await read();
  rec.why = rec.gen ? 'today\'s path: the legacy skin (model.gen)' : !rec.listed ? 'nothing listed (no rigid unwritten part)' : rec.views.straight && rec.views.straight.hidden === 0 && Object.values(rec.views).every(q => q && q.hidden === 0) ? 'listed, none left out in any view' : '';
  rec.errors = (P.errors || []).filter(e => !/impostor bake/.test(String(e))).slice(0, 3).map(e => String(e).slice(0, 240));
  fs.writeFileSync(out, JSON.stringify(rec));
}
const run = (key, out) => new Promise(res => { const c = spawn(process.execPath, ['--max-old-space-size=6144', __filename, '--page', key, out], { stdio: ['ignore', 'pipe', 'pipe'] }); let e = ''; c.stderr.on('data', d => e += d); c.stdout.on('data', d => e += d); c.on('exit', code => res({ code, e })); });
(async () => {
  if (argv[0] === '--page') { try { await page(argv[1], argv[2]); process.exit(0); } catch (e) { console.error(e && e.stack || e); process.exit(1); } }
  let L = planes(); const only = opt('only', null); if (only) { const k = only.split(','); L = L.filter(p => k.includes(p.key)); }
  const sh = opt('shard', null); if (sh) { const [i, n] = sh.split('/').map(Number); L = L.filter((p, j) => j % n === i - 1); }
  const jobs = +opt('jobs', 2), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'seatsweep-')), res = [];
  console.log('SEAT SWEEP - ' + L.length + ' aeroplanes' + (sh ? ' (shard ' + sh + ')' : '') + ': SEAT-CULL and CABIN-FIRST from the seat, five head directions, the swing, the chase');
  for (let i = 0; i < L.length; i += jobs) {
    const part = L.slice(i, i + jobs), rr = await Promise.all(part.map((p, j) => run(p.key, path.join(tmp, 'p' + (i + j) + '.json'))));
    part.forEach((p, j) => { const f = path.join(tmp, 'p' + (i + j) + '.json');
      if (rr[j].code !== 0 || !fs.existsSync(f)) { const r = { key: p.key, name: p.name, cls: p.cls, fail: 'the page did not run: ' + rr[j].e.split('\n').filter(Boolean).slice(-4).join(' | ').slice(0, 400) }; res.push(r); console.log('SWEEP ' + JSON.stringify(r)); return; }
      const r = JSON.parse(fs.readFileSync(f, 'utf8')); res.push(r);
      const V = r.views || {}, wrong = Object.values(V).reduce((a, q) => a + (q ? q.inView : 0), 0), masks = Object.values(V).reduce((a, q) => a + (q ? q.masksOff : 0), 0) + (r.masksOffEnd || 0), wb = Object.values(V).reduce((a, q) => a + (q ? q.worldBefore : 0), 0);
      const unread = ['straight', 'left', 'right', 'up', 'down'].filter(v => !V[v]).concat(r.chase ? [] : ['chase']);
      r.verdict = r.fail ? 'NO READING: ' + r.fail : unread.length ? 'NO READING: the picture not read (' + unread.join(', ') + ')' : wrong ? 'WRONG: ' + wrong + ' part(s) left out IN VIEW' : masks ? 'WRONG: ' + masks + ' mask(s) left off' : r.swing && r.swing.drawn === false ? 'WRONG: the swung part was left out' : wb ? 'WRONG: ' + wb + ' world item(s) before the cabin' : r.chase && r.chase.hidden ? 'WRONG: ' + r.chase.hidden + ' left out in the chase view' : 'RIGHT' + (r.why ? ' (' + r.why + ')' : '');
      console.log('SWEEP ' + JSON.stringify(r));
      console.log('ROW ' + [r.key, r.name, r.cls, r.is ? r.is.wings + ' | ' + r.is.engines + ' | ' + r.is.gear + (r.is.retract ? ' retract' : '') + ' | ' + r.is.glazing : '', 'listed ' + r.listed, ['straight', 'left', 'right', 'up', 'down'].map(v => V[v] ? v + ' ' + V[v].hidden + '/' + V[v].tested + (V[v].inView ? ' INVIEW ' + V[v].inView : '') : v + ' -').join(', '),
        'swing ' + (r.swing ? (r.swing.part ? (r.swing.drawn ? 'drawn' : 'LEFT OUT') : 'none') : '-'), 'cabin-first ' + (V.straight ? V.straight.cab + ' first, world before ' + V.straight.worldBefore : '-'), r.verdict].join(' | '));
    });
  }
  const sum = { n: res.length, right: res.filter(r => /^RIGHT/.test(r.verdict || '')).length, wrong: res.filter(r => /^WRONG/.test(r.verdict || '')).map(r => r.key + ' ' + r.verdict), noReading: res.filter(r => !r.verdict || /^NO READING/.test(r.verdict)).map(r => r.key + ' ' + (r.verdict || r.fail)), todaysPath: res.filter(r => r.why).map(r => r.key + ' ' + r.name + ': ' + r.why) };
  console.log('SWEEP SUMMARY ' + JSON.stringify(sum));
  const out = opt('out', null); if (out) fs.writeFileSync(out, JSON.stringify({ sum, rows: res }, null, 1));
})();
