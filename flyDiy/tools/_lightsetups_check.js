#!/usr/bin/env node
// _lightsetups_check.js - GATE LIGHTSETUPS (A0 16 Dec, LIGHT-SLOTS-STUDY.md part 2; the user: "Did you do the proper light study as I
// asked? Because here we are again."): EVERY LIGHT SETUP A SESSION CAN REACH IS ON THE LIST BELOW, WITH ITS CAUSE.
//
// three r186 writes the scene's light numbers into the key of every program, lit or not. A setup = those numbers; a setup nobody
// planned links every material in view again (the user's 1660 log 3o7w: 22.6 M of 70.2 M shader characters were repeats). LINKFRAME
// proves the visit's own paths; this gate walks the others and fails BY NAME: the scene, the setup, the step, the lights standing.
//
// Three pages in node (tools/_page_node.js), one process each:
//   session  gamer: the garage, the Cub, the cockpit and cabin views, a Cessna with its flood lamp alone, roll-out, back, roll-out;
//            in flight dusk, night, noon, night, shadows off and on, a preset change; the shed at night and noon; the editor's lamps
//            lit and unlit; the other rooms (GARAGE_ROOMS.prepare); another roll-out; then THE CONTROL: one stray point light
//   potato   the same machine on the lowest preset (its shed is built without the lamps' shadow maps): the boot and a roll-out
//   story    a New career's first boot: its opening film draws the world from the shed
// Rows: 1 every setup made is on the list for its scene; 2 every listed setup was made (a setup gone comes OFF the list: it must not
// hide a later one); 3 the control: a stray light makes a setup the list does not hold, named with its light.
//
//   node tools/_lightsetups_check.js [--page=session|potato|story]   -> "GATE LIGHTSETUPS: PASS|FAIL", exit 1 on FAIL
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
// THE LIST. setup = sun.directional.point.spot.spot maps.hemi.area, then the shadows (directional, point, spot), then x4-5.probes
const UNLIT = '0.0.0.0.0.0.0.0.0.0.0.0.0';
const SETUPS = [
  { page: 'session', scene: 'shed', s: '0.1.3.6.0.0.0.0.1.0.5.0.0', why: 'the club hangar and the field shed: the stove, the key light, five lamps, the aeroplane share of 2 point + 1 spot' },
  { page: 'session', scene: 'shed', s: '0.1.1.5.0.0.0.0.1.0.5.0.0', why: 'their reflection picture: the same room without the aeroplane share' },
  { page: 'session', scene: 'shed', s: '0.1.2.12.0.0.0.0.1.0.5.0.0', why: 'the large hall: no stove, six more lamps without shadow maps' },
  { page: 'session', scene: 'shed', s: '0.1.0.11.0.0.0.0.1.0.5.0.0', why: 'its reflection picture' },
  { page: 'session', scene: 'shed', s: '0.1.3.7.0.0.0.0.1.0.5.0.0', why: 'a shed with the work lamp (the story cabin): one more spot' },
  { page: 'session', scene: 'shed', s: '0.1.1.6.0.0.0.0.1.0.5.0.0', why: 'its reflection picture' },
  { page: 'session', scene: 'world', s: '0.2.2.1.0.1.0.0.2.0.0.0.0', why: 'the world by day: the sky, the sun and its near shadow, the aeroplane share' },
  { page: 'session', scene: 'world', s: '0.2.10.1.0.1.0.0.2.0.0.0.0', why: 'the world with the eight night lamps standing (render_premises.js LAMPS)' },
];
const arg = k => (process.argv.find(a => a.startsWith('--' + k + '=')) || '').slice(k.length + 3);
const setupOf = key => { const a = String(key).split(','), p = a.findIndex(x => x === 'highp' || x === 'mediump' || x === 'lowp'); return p < 0 ? null : a.slice(p + 32, p + 45).join('.'); };

async function walk(page) {
  const { openPage } = require('./_page_node.js');
  const LIST = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/plane_lists.json'), 'utf8')).planes;
  const CUB = LIST.find(p => p.n === 1), FLOOD = Object.assign({}, LIST.find(p => p.n === 50), { over: { cage: { li_landFit: 0, li_taxiFit: 0, li_pedalFit: 0 } } });
  let W = null, R = null, stage = 'the boot', target = null; const seen = new Map(), known = new WeakSet(), notes = [];
  const label = s => { if (!s) return 'shadow pass'; const FP = W.FLIGHT_PROBE; if (FP && FP.hangarScene && s === FP.hangarScene()) return 'shed'; if (FP && FP.worldScene && s === FP.worldScene()) return 'world'; return 'other: ' + (s.name || s.type); };
  const lightsOf = sc => { const c = {}; if (sc && sc.traverseVisible) sc.traverseVisible(l => { if (!l.isLight) return; let n = l.name, q = l.parent; while (!n && q) { n = q.name; q = q.parent; } const k = l.type.replace('Light', '') + (l.castShadow ? '*' : '') + ' ' + (n || '(no name)'); c[k] = (c[k] || 0) + 1; }); return Object.keys(c).map(k => c[k] + ' x ' + k).join(', '); };
  const note = p => { if (known.has(p)) return; known.add(p); const s = setupOf(p.cacheKey); if (!s) return; const k = label(target) + '|' + s; let e = seen.get(k); if (!e) seen.set(k, e = { scene: target, label: label(target), s, stage, n: 0, chars: 0, lights: lightsOf(target), by: p.name || '' }); e.n++; };
  const arm = () => { if (R || !W.FLYDIY_RENDERER) return; R = W.FLYDIY_RENDERER; const PA = R.info.programs, push0 = PA.push; for (const p of PA) note(p);
    PA.push = function (p) { const n = push0.apply(this, arguments); note(p); return n; };
    for (const [name, at] of [['compile', 2], ['renderBufferDirect', 1]]) { const f = R[name]; R[name] = function () { const was = target; target = name === 'compile' ? (arguments[at] || arguments[0]) : (arguments[at] || null); try { return f.apply(this, arguments); } finally { target = was; } }; } };
  const gfx = page === 'potato' ? 'potato' : 'gamer';
  const storage = page === 'story' ? {} : { 'flydiy.wip': fs.readFileSync(path.join(ROOT, 'builds/cessna172r_2026-11-08.json'), 'utf8'),
    'flydiy.player': JSON.stringify({ what: 'flydiy-player', mode: 'sandbox', here: 'HOME', sheds: { HOME: { shell: 'club', base: 'HOME', tenure: 'own' }, XCABIN: { shell: 'field', base: 'w1', tenure: 'own', dims: { HW: 9, HD: 11, EAVE: 4 }, workLamp: { cd: 40 } } } }) };
  let career = page !== 'story';
  // what the welcome does for a New career, and the page's loader with it (the career's modules run in this page like the others)
  const hooks = { beforeScript(name, P) { if (career) return; career = true; W = P.win; W.FLYDIY_MODE = 'career'; W.FLYDIY_CAREER_ID = 'cgate'; W.FLYDIY_PACK_ID = 'story'; W.FLYDIY_PACK_TEXT = fs.readFileSync(path.join(ROOT, 'src/missions/story.json'), 'utf8'); },
    afterScript(name, P) { W = P.win; if (/gfx_settings\.js$/.test(name) && W.GFX) W.GFX.set('preset', gfx); arm(); } };
  const P = await openPage({ quiet: true, storage, hooks, query: 'gfx=' + gfx + '&town=0&fleet=0' }); W = P.win; arm();
  if (!await P.until(() => W.BOOT && W.BOOT.state === 'gone', 1800000)) notes.push('the boot did not finish');
  await P.until(() => false, 12000);
  const step = async (name, f) => { stage = name; try { const r = await f(); if (r) notes.push(name + ': ' + r); } catch (e) { notes.push(name + ': ' + String(e && e.message || e).slice(0, 200)); } };
  const wait = ms => P.until(() => false, ms), settle = async () => { await P.frames(120); await wait(8000); };
  const trip = async (id, kind) => { const T = () => W.FLYDIY_TRIPS || [], n = T().length; W.document.getElementById(id).click();
    const ok = await P.until(() => { const t = T()[T().length - 1]; return T().length > n && t.kind === kind && t.done && W.BOOT.state === 'gone'; }, 1200000); await P.frames(90); return ok ? '' : 'did not finish'; };
  const open = async p => { W.GARAGE_SPEC.openListed(p); await wait(25000); }, day = n => { const r = W.DAY_CLOCK.preset(n); return r && r.ok === false ? n + ' refused: ' + r.why : ''; };
  let control = null;
  if (page === 'story') {
    await step('the opening film', async () => { const L = W.FLYDIY_INTRO_PREP, st = W.FLYDIY_INTRO; if (!L || !st) return 'it was not prepared or not played: this page proves nothing'; console.log('   the opening prepared ' + (L.shots || []).length + ' shot(s); lights ' + [...new Set((L.shots || []).map(s => s.lights1))].join(' | ')); await wait(15000); st.skip(); await settle(); });
  } else if (page === 'potato') await step('roll-out', () => trip('bGo', 'rollout'));
  else {
    await step('the Cub opened', () => open(CUB));
    await step('the cabin and cockpit views', async () => { for (const v of ['interior', 'cockpit', 'exterior']) { W.EDITOR_VIEWS.set(v); await wait(5000); } });
    await step('a Cessna with its flood lamp alone', () => open(FLOOD));
    await step('roll-out 1', () => trip('bGo', 'rollout')); await step('back', () => trip('bHangar2', 'rollin'));
    await step('the Cub opened again', () => open(CUB)); await step('roll-out 2', () => trip('bGo', 'rollout'));
    const armed = () => { const w = W.FLIGHT_PROBE.wf && W.FLIGHT_PROBE.wf(), l = w && w.premises && w.premises.lamps; return !!(l && l.armed); };
    for (const [n, want] of [['dusk', null], ['night', true], ['noon', false], ['night', true]]) await step('in flight, ' + n, async () => { const r = day(n); await settle(); return r || (want !== null && armed() !== want ? 'the night lamps are ' + (armed() ? 'on' : 'off') : ''); });
    await step('in flight, shadows off', async () => { W.GFX.set('shadows', 'off'); await settle(); }); await step('in flight, shadows on again', async () => { W.GFX.set('shadows', 'full'); await settle(); });
    await step('back to the shed at night', () => trip('bHangar2', 'rollin')); await step('the shed at noon', async () => { const r = day('noon'); await settle(); return r; });
    const U = W.CAGE_UI; for (const [n, o] of [['landing lamp lit', { li_land: 1 }], ['landing and pedal lit', { li_pedal: 1 }], ['flood unlit', { li_flood: 0 }], ['all unlit', { li_land: 0, li_pedal: 0 }], ['all three lit', { li_land: 1, li_flood: 1, li_pedal: 1 }]]) await step('editor, ' + n, async () => { Object.assign(U.P, { lightOn: 1 }, o); U.build(); await settle(); });
    for (const id of ['HOME.2', 'w1', 'XCABIN']) await step('room ' + id, async () => { let d = null; W.GARAGE_ROOMS.prepare(id).then(x => { d = x || {}; }, e => { d = { failed: String(e) }; }); await P.until(() => !!d, 900000); return !d ? 'never ready' : d.failed || d.skipped ? 'not walked: ' + JSON.stringify(d).slice(0, 160) : ''; });
    await step('preset laptop, then gamer', async () => { W.GFX.set('preset', 'potato'); await settle(); W.GFX.set('preset', 'gamer'); await settle(); });
    await step('roll-out 3', () => trip('bGo', 'rollout')); await step('back again', () => trip('bHangar2', 'rollin'));
    const had = new Set(seen.keys()); await step('CONTROL: a stray light', async () => { const L = new W.THREE.PointLight(0xffffff, 0, 2, 2); L.name = 'gate:stray'; W.FLIGHT_PROBE.hangarScene().add(L); await settle(); });
    control = [...seen].filter(([k]) => !had.has(k)).map(([, e]) => e); for (const [k] of [...seen]) if (!had.has(k)) seen.delete(k);
  }
  // (a label taken before the scenes were known to the page's probe is read again)
  const out = { page, notes, errors: P.errors.filter(e => /^(script |timer: |frame: )/.test(e)).slice(0, 6), control: control && control.map(e => ({ s: e.s, lights: e.lights, label: label(e.scene) })), seen: [] }, M = new Map();
  for (const e of seen.values()) { const l = label(e.scene), k = l + '|' + e.s, x = M.get(k); if (x) x.n += e.n; else { const c = { scene: l, s: e.s, stage: e.stage, n: e.n, lights: e.lights, by: e.by }; M.set(k, c); out.seen.push(c); } }
  return out;
}

(async () => {
  const child = arg('child');
  if (child) { const r = await walk(child); fs.writeFileSync(arg('out'), JSON.stringify(r)); process.exit(0); }
  console.log('GATE LIGHTSETUPS'); let fails = 0; const ok = (c, m) => { console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) fails++; };
  const pages = arg('page') ? [arg('page')] : ['session', 'potato', 'story'], os = require('os');
  for (const pg of pages) {
    const f = path.join(os.tmpdir(), 'lightsetups_' + process.pid + '_' + pg + '.json'), t0 = Date.now();
    const c = require('child_process').spawnSync(process.execPath, ['--max-old-space-size=8192', __filename, '--child=' + pg, '--out=' + f], { cwd: ROOT, stdio: ['ignore', 'inherit', 'inherit'] });
    let r = null; try { r = JSON.parse(fs.readFileSync(f, 'utf8')); fs.unlinkSync(f); } catch (e) {}
    if (!r) { ok(false, pg + ': the page gave no answer (exit ' + c.status + ')'); continue; }
    console.log('   -- ' + pg + ': ' + r.seen.length + ' scene/setup pairs, ' + Math.round((Date.now() - t0) / 1000) + ' s');
    for (const n of r.notes) ok(false, pg + ': ' + n); for (const e of r.errors) ok(false, pg + ': page error: ' + e.slice(0, 220));
    const mine = SETUPS.filter(x => x.page === pg), any = new Set(SETUPS.map(x => x.s)); any.add(UNLIT);
    const bad = r.seen.filter(e => e.s !== UNLIT && !(e.scene === 'shed' || e.scene === 'world' ? mine.some(x => x.scene === e.scene && x.s === e.s) : any.has(e.s)));
    ok(!bad.length, '1 ' + pg + ': every light setup made is on the list (' + (r.seen.length - bad.length) + ' of ' + r.seen.length + ')');
    for (const e of bad) console.log('         NOT ON THE LIST: ' + e.scene + ' ' + e.s + ', first at "' + e.stage + '", ' + e.n + ' programs; the lights standing: ' + (e.lights || 'none named'));
    const gone = mine.filter(x => !r.seen.some(e => e.scene === x.scene && e.s === x.s));
    ok(!gone.length, '2 ' + pg + ': every listed setup was made' + (gone.length ? ': take off the list ' + gone.map(x => x.scene + ' ' + x.s + ' (' + x.why + ')').join('; ') : ''));
    if (r.control) { const c1 = r.control.filter(e => e.label === 'shed' && !any.has(e.s) && /gate:stray/.test(e.lights)); ok(c1.length > 0, '3 the control: a stray light in the shed is caught by name (' + (c1[0] ? c1[0].s : 'nothing new was made') + ')'); }
  }
  console.log('GATE LIGHTSETUPS: ' + (fails ? 'FAIL' : 'PASS')); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('  FAIL thrown: ' + (e && e.stack || e)); console.log('GATE LIGHTSETUPS: FAIL'); process.exit(1); });
