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
//   10 THE SECOND ROLL-OUT (A0 + Perf Lead 15 Dec, the user's 1660 log 3o7w: 165 programs, 128 of them of things already drawn,
//      99 s for the pavement's alone, whose key had moved by ONE number, the spot lights 1 -> 0): the Cub rolled out, back to
//      the shed, the Cessna opened with its flood lamp alone (li_*Fit 0), rolled out - no material the first flight drew in the world
//      is linked again for its light numbers or under the key it had, and the pavement gets no new program at all
//   11 NOTHING IS MISSING WHEN THE GARAGE'S SCREEN LIFTS (A0 + Assist 16 Dec: the landing row's draws fell to 28 %): with a
//      driver that takes 400 ms a link (tools/_lift_probe.js), no draw is held in the three frames before the boot's lift nor in
//      the 30 after it, and the lift came before its limit; CONTROL ?liftwait=0: draws are held at the lift
//  14  A SHADOW PROGRAM THAT NEVER FINISHES (a driver that fails, planted in _lift_probe.js; on retro, whose garage still links its shadow programs when the screen waits): the screen lifts all the same, by its own
//      limit (15 s with no program finished); 14b CONTROL, that limit taken away: it waits longer, and no limit is reported
//   9  CONTROL ?linkguard=0&lightslots=0 (the old garage): A links inside frames, and the second roll-out links the world's
//      materials again - the gate sees both faults it guards
//
//   node tools/_linkframe_check.js            -> "GATE LINKFRAME: PASS|FAIL", exit 1 on FAIL
//   node tools/_linkframe_check.js --one      -> the fixed page only (no control: a quick look)
//   EACH PAGE IN A PROCESS OF ITS OWN (PARTS below; 16 Dec: five whole pages in one process were killed for memory, exit 137, before the
//   controls): the plain run starts them one after the other, and a part that dies or leaves out its last line FAILS the gate.
//  15  A PICTURE TAKEN BETWEEN TWO FRAMES (the room's reflection cube, the floor's contact print) goes without no draw; 15b CONTROL, the
//      guard on between the frames too: the same count sees them
//   node tools/_linkframe_check.js --part=main|night|lift|liftctl|stuck|oldctl  -> that part alone
//   node tools/_linkframe_check.js --night    -> row 8's page alone;  --query=lightslots=0  -> the fixed page with one more switch
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const ONE = process.argv.includes('--one');
const XQ = (process.argv.find(a => a.startsWith('--query=')) || '').slice(8);   // (a look at one more switch, e.g. --query=lightslots=0)
const SH = require('./_shard.js');   // (A0 ASSIST 19 Dec: the whole gate passes run_gates' 1800 s cut - six shards, a part each; no --shard = every part, as before)
const PARTS = ['main', 'night', 'lift', 'liftctl', 'stuck', 'oldctl'], PART = (process.argv.find(a => a.startsWith('--part=')) || '').slice(7);
const on = n => PART ? PART === n : !(ONE && /ctl$|^stuck$/.test(n));
let fails = 0;
let rows = 0;
const ok = (c, msg, extra) => { rows++; console.log((c ? '  ok   ' : '  FAIL ') + msg + (extra !== undefined ? '  (' + extra + ')' : '')); if (!c) fails++; };
const LIST = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/plane_lists.json'), 'utf8')).planes;
const CUB = LIST.find(p => p.n === 1);
// row 10's aeroplane: the Cessna with no landing, taxi, flood or pedal lamp (the list row's own `over`)
const DARK = Object.assign({}, LIST.find(p => p.n === 50), { over: { cage: { li_landFit: 0, li_taxiFit: 0, li_pedalFit: 0 } } });   // FEWER lamps, not none: the flood stays. A plane with no light at all wears the last one's remembered stand-ins in the old garage (craftLightsWant), so its counts never moved and the control saw nothing (W1 15 Dec)
// a program's key without its light numbers: three r186 writes 47 parameters from the precision on, the lights' counts (sun,
// directional, point, spot, maps, hemi, area, their shadows, probes) at 32-44 of them (getProgramCacheKeyParameters)
const unlit = key => { const a = String(key).split(','), p = a.findIndex(x => x === 'highp' || x === 'mediump' || x === 'lowp'); if (p < 0) return null; a.splice(p + 32, 13); return a.join(','); };
const spotsOf = key => { const a = String(key).split(','), p = a.findIndex(x => x === 'highp' || x === 'mediump' || x === 'lowp'); return p < 0 ? '-' : a.slice(p + 33, p + 36).join('.'); };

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
  let FL = null;   // row 10: the flight being recorded, its world draws' programs by material
  const rbd = R.renderBufferDirect;
  R.renderBufferDirect = function (camera, scene, geometry, material, object) {
    const GG = W.FLYDIY_LINKFRAME && W.FLYDIY_LINKFRAME.guard, pe = GG && GG.pend ? GG.pend.get(material) : null, gs = !GG ? '' : pe ? (pe.done ? ' {guard: done}' : ' {guard: pending}') : ' {guard: not held}';
    const pm = R.properties.get(material), k0 = pm && pm.programs ? [...pm.programs.keys()] : [];
    const l0 = rec.links; const r = rbd.apply(this, arguments);
    if (FL && inR && scl !== 'shed') { const q = R.properties.get(material), cp = q && q.currentProgram; if (cp) { let m = FL.mats.get(material); if (!m) FL.mats.set(material, m = new Map()); if (!m.has(cp)) m.set(cp, cp.cacheKey); } }   // (row 10: the world's draws)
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
  // row 10: the Cub's flight, back, the Cessna with no lamps, its flight
  let second = null;
  try {
    const gone = kind => { const T = W.FLYDIY_TRIPS || [], t = T[T.length - 1]; return !!(t && t.kind === kind && t.done && W.BOOT.state === 'gone'); };
    const fly = async () => { const n = (W.FLYDIY_TRIPS || []).length, l0 = rec.links; let inF = 0, l1 = 0;
      FL = { mats: new Map() }; const r1 = R.render; R.render = function () { const a = rec.links, top = !inR; try { return r1.apply(this, arguments); } finally { if (top) inF += rec.links - a; } };
      W.document.getElementById('bGo').click();
      const okT = await P.until(() => (W.FLYDIY_TRIPS || []).length > n && gone('rollout'), 900000); await P.frames(90); R.render = r1;
      const f = FL; FL = null; let op = 0, os = 0; const M = FP.model && FP.model(); if (M && M.grp) M.grp.traverse(o => { if (o.isPointLight) op++; else if (o.isSpotLight) os++; });
      return { own: op + ',' + os, ok: okT, links: rec.links - l0, inF, mats: f.mats, lights: lights(WS) }; };
    const f1 = await fly(), had = new Set(R.info.programs);
    { const n = (W.FLYDIY_TRIPS || []).length; W.document.getElementById('bHangar2').click(); await P.until(() => (W.FLYDIY_TRIPS || []).length > n && gone('rollin'), 900000); }
    W.GARAGE_SPEC.openListed(DARK); await P.until(() => false, 30000);
    const M2 = W.GARAGE_SPEC.get() || {}, f2 = await fly();
    const own = m => { const o = m.userData && m.userData.progOwner; return (Array.isArray(o) ? o[0] : o) || m.name || m.type; };
    const again = [], other = []; let pav1 = 0, pav2 = 0, drawn2 = 0;
    for (const m of f1.mats.keys()) if (/^pavement \//.test(own(m))) pav1++;
    for (const [m, ps] of f2.mats) for (const [p, key] of ps) { if (had.has(p)) continue; drawn2++;
      if (/^pavement \//.test(own(m))) pav2++;
      const was = f1.mats.get(m); if (!was) continue;
      const tw = [...was.values()].find(k => k === key || (unlit(k) !== null && unlit(k) === unlit(key)));
      (tw ? again : other).push(own(m) + (tw ? ' ' + spotsOf(tw) + ' > ' + spotsOf(key) : '')); }
    second = { ok: !!(f1.ok && f2.ok), plane: (M2.meta || {}).name, own1: f1.own, own2: f2.own, world1: f1.lights, world2: f2.lights, mats1: f1.mats.size, mats2: f2.mats.size, links1: f1.links, links2: f2.links, inF1: f1.inF, inF2: f2.inF,
      newDrawn: drawn2, again: again.length, other: other.length, pav1, pav2, who: again.slice(0, 40), whoOther: other.slice(0, 12) };
  } catch (e) { second = { ok: false, why: String(e && e.stack || e).slice(0, 600) }; FL = null; }
  const out = { extra: extra || '(fixed)', second, plane: name, rendersA: rA, rendersB: renders, A: L.A, B: L.B, outA: L.outA, outB: L.outB, lights: before + ' -> ' + after, lightsB: afterB, views, night, share: [sh0, sh1, sh2].map(x => x.join(' / ')).join(' | '), interior: view, st,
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
  if (PART && !PARTS.includes(PART)) throw new Error('no part ' + PART);
  if (!PART && !XQ) { const { spawnSync } = require('child_process'); console.log('GATE LINKFRAME');   // the driver: one process a page
    for (const n of PARTS.filter(on)) { if (!SH.take()) continue; const r = spawnSync(process.execPath, [...process.execArgv, __filename, '--part=' + n], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'inherit'] });
      const out = String(r.stdout || ''), end = out.match(/^PART (\w+) DONE (\d+) rows, (\d+) failed$/m); process.stdout.write(out);
      if (!end || end[1] !== n || !+end[2] || +end[3] || r.status !== 0) ok(false, 'part ' + n + ' ran to its end without a failed row', 'exit ' + r.status + (r.signal ? ' ' + r.signal : '') + (r.error ? ' ' + r.error.message : '') + (end ? ', ' + end[3] + ' failed' : ', it died before its end')); }
    console.log('GATE LINKFRAME: ' + (fails ? 'FAIL' : 'PASS')); process.exit(fails ? 1 : 0); }
  if (!PART) console.log('GATE LINKFRAME');
  const brief = S => S.ok ? 'again ' + S.again + ', pavement ' + S.pav2 + ' new (' + S.pav1 + ' drawn in the first), other variants ' + S.other + '; links ' + S.links1 + ' then ' + S.links2 + ' (' + S.inF2 + ' in frames); the aeroplane has ' + S.own1 + ' then ' + S.own2 + '; world lights ' + S.world1 + ' then ' + S.world2 : 'no second flight: ' + (S.why || '');
  if (on('main')) {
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
  const S2 = F.second || {};
  ok(S2.ok && S2.mats1 > 20 && S2.pav1 > 0 && S2.own2 !== '2,1' && S2.own2 !== '0,0', '10a both flights flew, the first drew the world and its pavement, the second aeroplane has fewer lights than the share but not none (the row can see)', S2.ok ? S2.mats1 + ' and ' + S2.mats2 + ' materials, pavement ' + S2.pav1 + ', point,spot ' + S2.own1 + ' then ' + S2.own2 : S2.why);
  ok(S2.ok && S2.again === 0 && S2.pav2 === 0, '10b the second roll-out, with an aeroplane of fewer lamps, links nothing of the world the first flight had', brief(S2) + (S2.again ? '; ' + S2.who.slice(0, 8).join('; ') : ''));
  }
  if (!XQ && on('night')) { const N = await nightRun(); const two = N && N.pool ? N.day.split(' share ')[1] === '2,1' && N.night.split(' share ')[1] === '2,1' && (+N.night.split(',')[0] - +N.day.split(',')[0]) === N.pool : null;
    ok(two === true, '8 the world at night: the lamp pool armed or not, the craft\'s share stays 2,1 and the counts are two-valued (day / day + the pool)', N ? JSON.stringify(N) : 'no world scene'); }
  if (on('lift') || on('liftctl')) { const { lift } = require('./_lift_probe.js'), T = async (q, only) => { try { return await lift({ query: q, liftOnly: !!only }); } catch (e) { return { boot: { ok: false, why: String(e && e.stack || e).slice(0, 400) } }; } };
    const sum = a => (a || []).reduce((x, y) => x + y, 0);
    let LA = null; if (on('lift')) { const A = LA = await T(XQ), b = A.boot;
    ok(b.ok && b.last3.length === 3 && b.first30.length === 30 && sum(b.last3) + sum(b.first30) === 0 && !(A.lift && A.lift.over), '11 nothing is missing when the garage\'s screen lifts: no draw held in the 3 frames before it nor the 30 after, the limit not met', JSON.stringify(b) + ', the wait ' + JSON.stringify(A.lift));
    // 12: what may still appear late after a lift, by name and with its count of draws (A0, 16 Dec: the list is in the HANDOVER; anything
    //     else fails). None is the aeroplane, the floor or the door. Counted 26, 3, 34 and 2 in the model (400 ms a link, 4 threads)
    const KNOWN = [[/^boot shed \| garage \/ door view \/ shadow \//, 40], [/^open shed \| editor \/ design aids \/ indicator lines \//, 8], [/^open shed \| ui \/ garage labels \//, 50],
      [/^rollout world \| aircraft \/ shadow fold \/ depth \/(?!.*its shadow)/, 4]];   // (the fold's one draw in the picture: it writes no colour and no depth; its shadow is never held)
    const step = n => (A.steps || []).find(x => x.name === n) || {}, off = (A.left || []).filter(q => !KNOWN.some(([re, n]) => re.test(q.k) && q.draws <= n));
    ok(step('another aeroplane opened').frames > 30 && step('the roll-out').ok && step('the way back').ok && A.left && !off.length, '12 after the lifts, another aeroplane opened, the roll-out and the way back, only the known parts come late', off.length ? off.map(q => q.k + ' x' + q.draws).join('; ') : (A.left || []).map(q => q.k + ' x' + q.draws).join('; ') || 'nothing late');
    const fm = step('the roll-out').film || [], lost = fm.reduce((a, q) => a + q.held, 0);
    ok(step('the roll-out').anim === 'played' && fm.length > 100 && lost === 0, '13 the roll-out\'s film leaves no draw out (the real card, 16 Dec: 1 590 and 666 in its first two frames)', step('the roll-out').anim + ', frames ' + fm.length + ', left out ' + lost);
    }
    // 15: A BAKE IS DRAWN ONCE AND KEPT (16 Dec): the room's reflection cube, the floor's contact print, the warm-ups between two frames go
    //     without nothing - the guard is for the frame on the screen. Before: 903 casters out of each face of the boot's cube, all 234 of the print
    const bk = X => (X.baked || []).map(q => q.n + ' x' + q.renders + ': ' + q.held).join('; ');
    if (on('lift')) ok(LA.boot.ok && Array.isArray(LA.baked) && !LA.baked.length, '15 no draw is left out of a picture taken between two frames (the reflection cube, the floor\'s print)', bk(LA) || 'none');
    if (on('liftctl')) { let D; try { D = await lift({ query: XQ, liftOnly: true, always: true }); } catch (e) { D = { boot: { ok: false, why: String(e && e.stack || e).slice(0, 400) } }; }
      ok(D.boot.ok && (D.baked || []).some(q => q.held > 500), '15b CONTROL, the guard on between the frames too: the same count sees the draws left out', bk(D) || JSON.stringify(D.boot)); }
    if (on('liftctl')) { const C = await T('liftwait=0', true), c = C.boot; ok(c.ok && sum(c.last3) + sum(c.first30) > 0, '11b CONTROL ?liftwait=0: draws are held at the lift (row 11 sees the fault)', JSON.stringify(c)); } }
  if (on('stuck')) { const { lift } = require('./_lift_probe.js'), T = async more => { try { return await lift(Object.assign({ liftOnly: true, stuck: true, preset: 'retro' }, more)); } catch (e) { return { boot: { ok: false, why: String(e && e.stack || e).slice(0, 400) } }; } };
    const A = await T({}), a = A.lift || {}, C = await T({ nolimit: true }), c = C.lift || {}, say = X => JSON.stringify({ lift: X.lift, stuck: X.stuck, up: X.boot && { ok: X.boot.ok, why: X.boot.why, screenMs: X.boot.screenMs } });
    ok(A.boot.ok && A.stuck && A.stuck.planted && a.over === 1 && a.ms < 40000, '14 a shadow program that never finishes: the garage\'s screen lifts all the same, by its own limit', say(A));
    ok(C.stuck && C.stuck.planted && c.over !== 1 && !(c.ms < a.ms), '14b CONTROL, that limit taken away: no limit is reported and the wait is longer', say(C)); }
  if (on('oldctl')) {
    const C = await run('linkguard=0&lightslots=0');
    ok(C.A > 0, '9 CONTROL ?linkguard=0&lightslots=0: the old garage links inside frames (the gate sees the fault)', C.A + ' in frames; lights ' + C.lights);
    const C2 = C.second || {};
    ok(C2.ok && C2.again > 0 && C2.pav2 > 0, '9b CONTROL, the same switches: the second roll-out links the world again, the pavement with it (row 10 sees the fault)', brief(C2));
  }
  console.log(PART ? 'PART ' + PART + ' DONE ' + rows + ' rows, ' + fails + ' failed' : 'GATE LINKFRAME: ' + (fails ? 'FAIL' : 'PASS'));
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('  FAIL thrown: ' + (e && e.stack || e)); console.log('GATE LINKFRAME: FAIL'); process.exit(1); });
