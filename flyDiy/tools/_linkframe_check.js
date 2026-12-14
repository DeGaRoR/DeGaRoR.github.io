#!/usr/bin/env node
// _linkframe_check.js - GATE LINKFRAME (A0 14 Dec, the user's GTX 1660 Ti log, Perf Lead's read): NO SHADER LINK LANDS INSIDE
// A GARAGE FRAME.
//
// The log: right after loading the Cub in the editor ONE frame ran 32.3 s - 37 programs linked and waited for inside render()
// (the Cub's skin and cabin liners 3-4 s each, AND the shed's own walls, door, glass: the Cub's light set re-keyed every lit
// program in view); the interior view's first frame 17.2 s (the cabin's liner, tube, spruce and acrylic edge programs). On a
// real driver a program linked inside a render is drawn by that render: the frame waits for the whole link. app.js's
// LINK-FRAME (the garage's own draw guard - per material, and per caster kind for the shadow pass's shared depth materials - the
// editor's layers compiled as they land, and the craft's light share fixed at 2 point + 1 spot in every scene:
// flydiy-notes/plans/LIGHT-SLOTS-STUDY.md) moves every link out of the frames.
//
// The page in node (tools/_page_node.js: the real three r186 over the recording WebGL2, the virtual clock), gamer, the Cessna on
// the stand; then, recorded: (A) the Cub opened from the garage list (GARAGE_SPEC.openListed, the editor's own path), 30 s;
// (B) the editor's interior view (EDITOR_VIEWS.set('interior')), 10 s. A link is IN A FRAME when gl.linkProgram runs inside
// renderer.render (the draws' own compile); a compile between frames (the guard's flush, the layers' compileSliced) is not.
//   1  A: no program linked inside a frame while the Cub is built and shown
//   2  B: none while the interior view comes on
//   3  the editor's layers were compiled as they landed (LINK-FRAME's compile ran, between frames)
//   4  the shed's light counts (the lit keys' point / spot numbers) are the same before and after the plane change
//   5  the craft's share is 2,1 in the shed AND the world scene, before the Cub, after it, in the interior view
//   6  the shed's counts do not move with the interior, cockpit or outside view
//   7a no aeroplane light over the share was drawn (LSI.over); 7b only cockpit.js setupLights and _cage_light.js make aeroplane
//      lights, 2,1 each - a future card with a third light would re-key everything: it fails here first (A0's review)
//   8  the world at night (its own page, the town on): the premises' lamp pool armed or not, the share stays 2,1 and the
//      counts are two-valued (day / day + the pool) (A0's review)
//   9  CONTROL ?linkguard=0&lightslots=0 (the old garage): A links inside frames - the gate sees the fault it guards
//
//   node tools/_linkframe_check.js            -> "GATE LINKFRAME: PASS|FAIL", exit 1 on FAIL
//   node tools/_linkframe_check.js --one      -> the fixed page only (no control: a quick look)
//   node tools/_linkframe_check.js --night    -> row 8's page alone;  --query=lightslots=0  -> the fixed page with one more switch
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const ONE = process.argv.includes('--one');
const XQ = (process.argv.find(a => a.startsWith('--query=')) || '').slice(8);   // (a look at one more switch, e.g. --query=lightslots=0)
let fails = 0;
const ok = (c, msg, extra) => { console.log((c ? '  ok   ' : '  FAIL ') + msg + (extra !== undefined ? '  (' + extra + ')' : '')); if (!c) fails++; };
const LIST = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/plane_lists.json'), 'utf8')).planes;
const CUB = LIST.find(p => p.n === 1);

async function run(extra) {
  const { openPage } = require('./_page_node.js');
  const storage = { 'flydiy.wip': fs.readFileSync(path.join(ROOT, 'builds/cessna172r_2026-11-08.json'), 'utf8') };
  const hooks = { afterScript(name, P) { if (/gfx_settings\.js$/.test(name) && P.win.GFX) P.win.GFX.set('preset', 'gamer'); } };
  const P = await openPage({ quiet: true, storage, hooks, query: 'gfx=gamer&town=0&fleet=0' + (extra ? '&' + extra : '') }), W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
  await P.until(() => !!W.GARAGE_SPEC && !!W.EDITOR_VIEWS, 60000);
  await P.until(() => false, 12000);
  const FP = W.FLIGHT_PROBE, R = FP.renderer(), SC = FP.hangarScene(), rec = P.rec;
  let inR = 0, phase = null, renders = 0, scl = '';
  const L = { A: 0, B: 0, outA: 0, outB: 0, whoA: {}, whoB: {}, keys: [] };
  const sceneLabel = sc => sc === SC ? 'shed' : sc ? (sc.name || sc.type) + '#' + sc.id : 'none';
  const r0 = R.render;
  R.render = function (sc) {
    if (inR) return r0.apply(this, arguments);
    inR++; scl = sceneLabel(sc); const l0 = rec.links; if (phase) renders++;
    try { return r0.apply(this, arguments); }
    finally { inR--; const d = rec.links - l0; if (phase && d > 0) L[phase] += d; } };
  // who linked inside a frame: the draw (its scene, or the shadow pass's none; its target; its object and material)
  const rbd = R.renderBufferDirect;
  R.renderBufferDirect = function (camera, scene, geometry, material, object) {
    const GG = W.FLYDIY_LINKFRAME && W.FLYDIY_LINKFRAME.guard, pe = GG && GG.pend ? GG.pend.get(material) : null, gs = !GG ? '' : pe ? (pe.done ? ' {guard: done}' : ' {guard: pending}') : ' {guard: not held}';
    const pm = R.properties.get(material), k0 = pm && pm.programs ? [...pm.programs.keys()] : [];
    const l0 = rec.links; const r = rbd.apply(this, arguments);
    if (phase && inR && rec.links > l0 && pm && pm.programs && L.keys.length < 6) { const k1 = [...pm.programs.keys()].filter(k => k0.indexOf(k) < 0);
      for (const nk of k1) { const nb = String(nk).split(','); let best = null;
        for (const ok of k0) { const ob = String(ok).split(','); const d = []; for (let i = 0; i < Math.max(nb.length, ob.length); i++) if (nb[i] !== ob[i]) d.push(i + ':' + (ob[i] || '') + '>' + (nb[i] || '')); if (!best || d.length < best.length) best = d; }
        L.keys.push({ mat: material.name || material.type, obj: object && (object.name || object.type), olds: k0.length, diff: best ? best.slice(0, 12) : 'no old key', len: nb.length }); } }
    if (phase && inR && rec.links > l0) { const t = R.getRenderTarget(), W2 = L['who' + phase];
      const k = scl + (scene ? '' : ' [shadow]') + ' ' + (t ? (t.texture && t.texture.name || 'rt') + ' ' + t.width + 'x' + t.height : 'canvas') + ' | ' + ((object && (object.name || object.type)) + '/' + (material && (material.name || material.type))) + gs;
      W2[k] = (W2[k] || 0) + rec.links - l0; }
    return r; };
  let lb = 0; const between = () => { if (phase) L['out' + phase] = rec.links - lb - L[phase]; };
  const lights = (S = SC) => { let p = 0, s = 0; S.traverseVisible(o => { if (o.isPointLight) p++; else if (o.isSpotLight) s++; }); return p + ',' + s; };
  // the craft's share in a scene: its visible stand-ins plus the aeroplane lights drawn there (the flown model's, the cage's)
  const share = S => { if (!S) return 'no scene'; const M = FP.model && FP.model(), C = W.CAGE_LIGHT_SET, mine = new Set();
    if (M) for (const k of ['spot', 'floodLight', 'pedalLight']) if (M[k]) mine.add(M[k]); if (C) for (const l of C) mine.add(l);
    let p = 0, s = 0; S.traverseVisible(o => { if (!(o.isPointLight || o.isSpotLight)) return; let c = mine.has(o); for (let q = o.parent; !c && q; q = q.parent) if (q.name === 'craftLightStandIns') c = true;
      if (c) { if (o.isPointLight) p++; else s++; } }); return p + ',' + s; };
  const WS = FP.worldScene ? FP.worldScene() : null, sh0 = [share(SC), share(WS)];
  const before = lights();
  lb = rec.links; phase = 'A'; W.GARAGE_SPEC.openListed(CUB); await P.until(() => false, 30000);
  const after = lights(), sh1 = [share(SC), share(WS)], st = W.FLYDIY_LINKFRAME ? W.FLYDIY_LINKFRAME.state() : null, name = ((W.GARAGE_SPEC.get() || {}).meta || {}).name;
  between(); lb = rec.links; const rA = renders; renders = 0; phase = 'B'; const view = W.EDITOR_VIEWS.set('interior'); await P.until(() => false, 10000); between(); phase = null;
  const afterB = lights(), sh2 = [share(SC), share(WS)];
  // the world at night: the premises' lamp pool ARMED and not, through its own switch (WF.premises.lamps.arm, as lampsPrep dresses it)
  let night = null; { const Wd = FP.wf && FP.wf(), LP = Wd && Wd.premises && Wd.premises.lamps;
    if (WS && LP && typeof LP.arm === 'function') { const was = LP.armed, cnt = on => { LP.arm(on); return lights(WS) + ' share ' + share(WS); };
      try { night = { pool: LP.N, fixed: !!LP.fixedCount, day: cnt(false), night: cnt(true) }; } finally { LP.arm(was); } }
    else night = { pool: 0, why: !WS ? 'no world scene' : !LP ? 'no premises lamps in this page' : 'no arm()' }; }
  // the cockpit view and back, the interior off: the shed's counts again
  let views = []; for (const v of ['cockpit', 'exterior']) { try { W.EDITOR_VIEWS.set(v); } catch (e) {} await P.until(() => false, 3000); views.push(v + ' ' + lights()); }
  const out = { extra: extra || '(fixed)', plane: name, rendersA: rA, rendersB: renders, A: L.A, B: L.B, outA: L.outA, outB: L.outB, lights: before + ' -> ' + after, lightsB: afterB, views, night, share: [sh0, sh1, sh2].map(x => x.join(' / ')).join(' | '), interior: view, st,
    whoA: L.whoA, whoB: L.whoB, keys: L.keys };
  console.log('   ' + JSON.stringify(out));
  try { P.close && P.close(); } catch (e) {}
  return out;
}

// row 8's page: the town ON (the premises and their lamp pool are the town's; the Cub's page runs town=0), the world's counts
// with the pool armed and not through its own switch, and the craft's share in the world both times
async function nightRun() {
  const { openPage } = require('./_page_node.js');
  const storage = { 'flydiy.wip': fs.readFileSync(path.join(ROOT, 'builds/cessna172r_2026-11-08.json'), 'utf8') };
  const hooks = { afterScript(name, P) { if (/gfx_settings\.js$/.test(name) && P.win.GFX) P.win.GFX.set('preset', 'gamer'); } };
  const P = await openPage({ quiet: true, storage, hooks, query: 'gfx=gamer&fleet=0' }), W = P.win;
  let N = null;
  try {
    await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000); await P.until(() => false, 8000);
    const FP = W.FLIGHT_PROBE, WS = FP.worldScene ? FP.worldScene() : null, Wd = FP.wf && FP.wf(), LP = Wd && Wd.premises && Wd.premises.lamps;
    const lights = S => { let p = 0, s = 0; S.traverseVisible(o => { if (o.isPointLight) p++; else if (o.isSpotLight) s++; }); return p + ',' + s; };
    const share = S => { const M = FP.model && FP.model(), C = W.CAGE_LIGHT_SET, mine = new Set();
      if (M) for (const k of ['spot', 'floodLight', 'pedalLight']) if (M[k]) mine.add(M[k]); if (C) for (const l of C) mine.add(l);
      let p = 0, s = 0; S.traverseVisible(o => { if (!(o.isPointLight || o.isSpotLight)) return; let c = mine.has(o); for (let q = o.parent; !c && q; q = q.parent) if (q.name === 'craftLightStandIns') c = true;
        if (c) { if (o.isPointLight) p++; else s++; } }); return p + ',' + s; };
    if (WS && LP && typeof LP.arm === 'function') { const was = LP.armed, cnt = on => { LP.arm(on); return lights(WS) + ' share ' + share(WS); };
      try { N = { pool: LP.N, fixed: !!LP.fixedCount, day: cnt(false), night: cnt(true) }; } finally { LP.arm(was); } }
    else N = { pool: 0, why: !WS ? 'no world scene' : !LP ? 'no premises lamps (town on)' : 'no arm()' };
  } catch (e) { N = { pool: 0, why: 'night page: ' + e.message }; }
  console.log('   night ' + JSON.stringify(N));
  try { P.close && P.close(); } catch (e) {}
  return N;
}

(async () => {
  if (process.argv.includes('--night')) { const N = await nightRun(); process.exit(N && N.pool ? 0 : 1); }   // (row 8's page alone: a quick look)
  console.log('GATE LINKFRAME');
  const F = await run(XQ);
  ok(/cub/i.test(F.plane || ''), 'the Cub was opened from the garage list', F.plane);
  ok(F.A === 0, '1 A: no program linked inside a frame while the Cub is built and shown', F.A + ' in frames, ' + F.outA + ' between');
  ok(F.interior !== false && F.B === 0, '2 B: none while the interior view comes on', F.B + ' in frames, ' + F.outB + ' between, view ' + F.interior);
  ok(!!(F.st && F.st.on && F.st.compiles >= 1 && F.st.roots >= 1), '3 the Cub\'s layers were compiled as they landed on the editor\'s mount (between frames)', JSON.stringify(F.st));
  { const [a, b] = F.lights.split(' -> '); ok(a === b, '4 the shed\'s light counts are the same before and after the plane change', F.lights); }
  { const sh = String(F.share || '').split(/ \| | \/ /); const want = XQ ? null : '2,1';
    ok(!want || (sh.length === 6 && sh.every(x => x === want)), '5 the craft\'s share is 2 point + 1 spot in the shed AND the world, before the Cub, after it, in the interior view', F.share); }
  { const v = (F.views || []).map(x => x.split(' ').pop()); const a = F.lights.split(' -> ')[0];
    ok(XQ || (F.lightsB === a && v.length === 2 && v.every(x => x === a)), '6 the shed\'s counts do not move with the interior, cockpit or outside view', a + ' / interior ' + F.lightsB + ' / ' + (F.views || []).join(' / ')); }
  ok(XQ || (F.st && (F.st.over | 0) === 0), '7a no aeroplane light over the share was ever drawn (the Cessna, the Cub: LSI.over)', 'over ' + (F.st && F.st.over));
  { const src = n => fs.readFileSync(path.join(ROOT, n), 'utf8'), cnt = (t, k) => (t.match(new RegExp('new THREE\\.' + k + 'Light\\(', 'g')) || []).length;
    const ck = src('src/viewer/cockpit.js'), cl = src('tools/_cage_light.js'), bad = [];
    if (cnt(ck, 'Point') !== 2 || cnt(ck, 'Spot') !== 1) bad.push('cockpit.js ' + cnt(ck, 'Point') + ',' + cnt(ck, 'Spot'));
    if (cnt(cl, 'Point') !== 2 || cnt(cl, 'Spot') !== 1) bad.push('_cage_light.js ' + cnt(cl, 'Point') + ',' + cnt(cl, 'Spot'));
    for (const n of fs.readdirSync(path.join(ROOT, 'tools')).filter(n => /^_cage_.*\.js$/.test(n) && n !== '_cage_light.js')) { const t = src('tools/' + n); if (cnt(t, 'Point') + cnt(t, 'Spot')) bad.push(n + ' makes a light'); }
    for (const n of ['aeroskin.js', 'cockpit_panel.js', 'crew.js']) { try { const t = src('src/viewer/' + n); if (cnt(t, 'Point') + cnt(t, 'Spot')) bad.push(n + ' makes a light'); } catch (e) {} }
    ok(!bad.length, '7b no card can make more than 2 point + 1 spot: the aeroplane\'s lights are cockpit.js setupLights\' and the cage\'s (2,1 each), no other aeroplane builder makes one (a new light = a new share: plans/LIGHT-SLOTS-STUDY.md)', bad.join('; ') || 'cockpit.js 2,1, _cage_light.js 2,1'); }
  { const N = XQ ? F.night : await nightRun(); const two = N && N.pool ? N.day.split(' share ')[1] === '2,1' && N.night.split(' share ')[1] === '2,1' && (+N.night.split(',')[0] - +N.day.split(',')[0]) === N.pool : null;
    ok(XQ || two === true, '8 the world at night: the lamp pool armed or not, the craft\'s share stays 2,1 and the counts are two-valued (day / day + the pool)', N ? JSON.stringify(N) : 'no world scene'); }
  if (!ONE) {
    const C = await run('linkguard=0&lightslots=0');
    ok(C.A > 0, '9 CONTROL ?linkguard=0&lightslots=0: the old garage links inside frames (the gate sees the fault)', C.A + ' in frames; lights ' + C.lights);
  }
  console.log('GATE LINKFRAME: ' + (fails ? 'FAIL' : 'PASS'));
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('  FAIL thrown: ' + (e && e.stack || e)); console.log('GATE LINKFRAME: FAIL'); process.exit(1); });
