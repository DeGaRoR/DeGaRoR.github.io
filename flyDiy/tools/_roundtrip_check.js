#!/usr/bin/env node
// _roundtrip_check.js - GATE ROUNDTRIP (G1022, B9) and GATE SETUP (G1026, B8): the one loading, the instant round trips,
// the loading screen as a setup screen - PROVED IN NODE, on the page itself (tools/_page_node.js, FRAMECOST's harness:
// dev.html's own scripts, the real three.js on the recording GL, the virtual clock).
//
// THE USER (2026-09-28): "ONE LOADING FOR THE WHOLE GAME, THEN INSTANT ROUND TRIPS ... no impact on performance below
// 30 fps. Maybe a slightly longer loading upfront is the way to go." and "THE LOADING SCREEN IS A SETUP SCREEN".
//
// CHILD `trips`, TWICE - the default Cub (a first boot) and the metal Cessna (builds/cessna172r_2026-11-08.json in the
// working slot: a saved build, the player's usual case), the loading untouched:
//   boot -> roll out -> back to the shed -> change the build (a slider of the editor) -> roll out -> back -> roll out
//   with no change -> back -> roll out at a CHOSEN STRIP (w6: only its flight is held, not its costs). For every trip: which steps RAN and which were SKIPPED (the page's own log, window.FLYDIY_TRIPS,
//   each step with its key), and what the trip cost (program links, GL calls, draws, buffer / texture bytes, the
//   world's terrainH), in all and step by step (the steps' rows, FRAMECOST's marks). THE VERDICT:
//   - the boot ran the world's steps (world .. frames) and the aeroplane's programs in the world's light ('craft');
//   - the FIRST roll-out after the boot, and the THIRD (no change), run NO step and link NO program;
//   - the SECOND (a slider moved) runs only the aircraft's steps (snapshot, [bake], spec, craft, [shedWarm]) - no world step;
//   - NOTHING TICKS THE WORLD IN THE SHED: over every stretch spent in the shed (after each roll-in, the slider's
//     rebuild included) the world's update door (WF.worldUpdate), the premises' tick and the world scene's
//     updateMatrixWorld are counted and must be 0 (and are > 0 in flight: the counters can see) - BUT the hangar view's
//     own capture (G3630, L29f: hviewCapture's first face runs the world's update once, from the room's centre, by design),
//     counted apart by its stack and allowed one world update a stretch;
//   - ALLOW (rule c, below): costs measured, named in flydiy-notes/PERF-WEEK-KNOWN-ISSUES.md, for the user's veto;
//   - every way back to the shed is logged, and runs no world step.
// CHILD `setup` (a second first boot, the loading screen TOUCHED) - on the OLD layout, ?flui=old (G3649: the flight layout fl2,
// the default since L28a, has no rail and so no setup panel; the `trips` children assert the default boot is fl2):
//   - ONE REGISTRY: every section the setup screen mounts is the rail's (FLYDIY_RAIL), every row and pill of it is
//     reached through the rail's own census of that item. Since WS-297 (hotfix 165) GRAPHICS is the door to the one
//     graphics screen on both: every option sits on a page of that screen, none on the panel, and opened from the setup
//     it locks every choice that reloads the page (towns, colour management, ...); the map and the storage's refresh
//     are not on the setup either;
//   - LIVE BOTH WAYS: a switch flipped on the setup screen shows in the rail's flyout, one flipped in the flyout shows on
//     the screen; a graphics pick made through the door waits for Apply, then holds;
//   - THE AUTO-START: untouched (the `trips` child) the screen lifts by itself; touched, the load finishes and the screen
//     WAITS (BOOT 'waiting', Fly lit) for frames on end; a graphics row picked while it waits is compiled BEFORE the
//     lift (the settle chain: the world's, the aeroplane's and the shed's programs), and after the lift nothing links.
//
//   node tools/_roundtrip_check.js                  the gate (three children, one after the other: ~3.6-4.4 GB each, ~13 min)
//   node tools/_roundtrip_check.js --only trips|trips:cub|trips:cessna|setup   a part of it
//   node tools/_roundtrip_check.js --child trips|setup   one child, its JSON on stdout's last line (ROUNDTRIP_BUILD=<file>)
//   ROUNDTRIP_WHO=1   (trips) every GARAGE_SPEC.update - a rebuild of the flying aeroplane - with its caller and what it changed
//   node tools/_roundtrip_check.js --json out.json  also write both children's reports
// The counts are this harness's (exact, repeatable), not a browser's; the TIMING of the same trips (the first load, a
// round trip, the garage's fps fresh and after a round trip, a slider's latency, no frame under 30 fps while loading)
// is the coordinator's, on the GPU box - HANDOVER G1020-G1029 says how.
'use strict';
const fs = require('fs'), path = require('path');
const { spawn } = require('child_process');
const FC = require('./_framecost_check.js');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };

const newC = () => ({ who: null, obr: 0, oar: 0, obs: 0, mobr: 0, umw: 0, um: 0, frustum: 0, terrainH: 0, grHeight: 0, renders: 0, pick: null });
// (W6b, 2 Nov: shedWarm - the roll-out shot's shadow pass warmed under the craft phase's screen; keyed on the aeroplane, part 'craft')
const AIRCRAFT = ['snapshot', 'bake', 'spec', 'craft', 'shedWarm'];
const WORLD = ['world', 'town', 'parking', 'trees', 'ring', 'settle', 'images', 'upload', 'worldCompile', 'frames'];
// ALLOW - A0's rule (c), 2 Nov: a real cost not fixed today passes ONLY up to the amount measured, named here, in
// flydiy-notes/PERF-WEEK-KNOWN-ISSUES.md and in the row's detail (ALLOWED ...), for the user to veto. Not a slack: the
// bar is the old one the moment the cause is gone (links1: the programs warmed; terrainH2: the view off or fixed)
const ALLOW = {
  // PERF-WEEK W8 (since L29c, also with ?hview=0): three programs - a basic and two physical/STANDARD with the cube
  // envMap (CUBEUV 1024), no material name - compiled for the output colour space 'srgb' (the screen's; every other
  // flight program is the AA target's 'srgb-linear'): something drawn straight to the canvas on the first take-off, unwarmed
  links1: { max: 3, why: 'PERF-WEEK W8: 3 programs for the screen colour space (srgb) first linked on the first take-off, since L29c, owner open' },
  // PERF-WEEK W7 (G3630, L29f): hviewCapture stands the MAIN camera at the room's centre for its world update, so the
  // cover ring builds its cells round the room (cover_ring buildField / subGrid, render_world okField); the flight builds
  // them back at the stand: ~+18 000 terrainH a roll-out (Cub 27 223, Cessna 27 276 on d1a754b94; ?hview=0 ~9 000)
  terrainH2: { max: 30000, why: 'PERF-WEEK W7: G3630 hangar view (L29f) - its capture moves the cover ring to the room, the flight builds it back' },
};
// the hangar view's own work (G3630): a call made from inside app.js's hviewCapture, by its stack (deep: the world's walk)
const inView = () => { const l = Error.stackTraceLimit; Error.stackTraceLimit = 200; const s = new Error().stack || ''; Error.stackTraceLimit = l; return /\bhviewCapture\b/.test(s); };
const COST = ['links', 'gl.calls', 'draws.total', 'bytes.bufferData', 'bytes.bufferSubData', 'bytes.texImage2D', 'bytes.texImage3D', 'world.terrainH', 'three.updateMatrixWorld'];
const pick = r => { const o = {}; for (const k of COST) if (r && r[k]) o[k] = r[k]; return o; };

// ---- the page, with FRAMECOST's counters and the world's tick counters --------------------------------------------
async function openCounted(extraHooks, query) {
  const { openPage } = require('./_page_node.js');
  const C = FC.bootMark.C = newC();
  const T = { watch: false, attr: false, wu: 0, prem: 0, worldUmw: 0, wuView: 0, premView: 0, umwView: 0, scene: null };
  const base = FC.pageHooks(C, () => null);
  const hooks = {
    beforeScript(name, P) { base.beforeScript(name, P); if (extraHooks && extraHooks.beforeScript) extraHooks.beforeScript(name, P); },
    afterScript(name, P) {
      base.afterScript(name, P);
      if (name === 'vendor/three.min.js') {
        // the world scene's matrices, counted while watched (a walk to the root per call: the shed's stretches only)
        const O = P.win.THREE.Object3D.prototype, umw = O.updateMatrixWorld;
        O.updateMatrixWorld = function (f) { if (T.watch && T.scene) { let r = this; while (r.parent) r = r.parent; if (r === T.scene) { T.worldUmw++; if (T.attr && inView()) T.umwView++; } } return umw.call(this, f); };
      }
      if (extraHooks && extraHooks.afterScript) extraHooks.afterScript(name, P);
    },
  };
  // ROUNDTRIP_BUILD=<file.json>: a saved build in the working slot (the page's WIP), as FRAMECOST's metal Cessna
  const storage = {}; if (process.env.ROUNDTRIP_BUILD) storage['flydiy.wip'] = fs.readFileSync(path.resolve(process.env.ROUNDTRIP_BUILD), 'utf8');
  // G820 (C1c): THE PHYSICS WORKER IS THE PAGE'S OWN DEFAULT (app.js SIMW_DEFAULT): the harness gives the page its Worker
  // (the G815 shim, a real thread) so the round trips run what ships; ROUNDTRIP_QUERY=simw=0 flies them inline
  const P = await openPage({ quiet: true, storage, hooks, query: [process.env.ROUNDTRIP_QUERY || '', query || ''].filter(Boolean).join('&'), workers: /sim_host\.js/ });
  const W = P.win;
  // the world's doors, wrapped as the world comes to exist (the boot builds it now): its update, the premises' tick
  const wrapWorld = () => {
    const WF = W.WORLD; if (!WF) return;
    if (!WF.__rt) { WF.__rt = true; T.scene = WF.scene;
      const wu = WF.worldUpdate; WF.worldUpdate = function () { T.wu++; if (T.attr && inView()) T.wuView++; return wu.apply(this, arguments); }; }
    const PR = WF.premises;   // the premises' renderer (its trams, traffic, animals and the scenery's life: tick)
    if (PR && !PR.__rt && typeof PR.tick === 'function') { PR.__rt = true; const tk = PR.tick; PR.tick = function () { T.prem++; if (T.attr && inView()) T.premView++; return tk.apply(this, arguments); }; }
  };
  P.onFrame(ph => { if (ph === 'start') wrapWorld(); });
  const snap = () => ({ rec: P.rec.snapshot(), c: Object.assign({}, C, { pick: null, drawn: null, lastDrawn: null }) });
  return { P, W, C, T, snap, wrapWorld };
}
const inShed = W => !!(W.document.body && W.document.body.classList && W.document.body.classList.contains('mode-ws'));
const lastTrip = W => { const L = W.FLYDIY_TRIPS || []; return L[L.length - 1]; };

// who asks for a new program over a stretch: the stack at its creation (the page's own files), program by program
// WHY A DRAW HAD TO LINK (for Perf Lead): the key of the program it made, field by field, against the closest program of its
// own kind. The fields' names and the masks' bits are read off vendor/three.min.js (its getProgramCacheKey), so they follow
// three's version. The page's keys are remembered from its opening: a key linked before and RELEASED since is said so (three
// drops a program with its last material, and the next draw links the same one again)
const KEY_LAYOUT = (() => { try {
  const t = fs.readFileSync(path.join(__dirname, '..', 'vendor', 'three.min.js'), 'utf8'), a = t.search(/\w+\.push\(\w+\.precision\)/), b = t.indexOf('.mask)', t.indexOf('.mask)', a) + 1), src = t.slice(a, b);
  const at = src.indexOf('.disableAll()'), fields = [...src.slice(0, at).matchAll(/\.push\(\w+\.(\w+)\)/g)].map(m => m[1]);
  const bits = part => { const o = {}; for (const m of part.matchAll(/\w+\.(\w+)(?:>0)?&&\w+\.enable\((\d+)\)/g)) o[m[2]] = m[1]; return o; };
  const two = src.slice(at).split('.mask)'); return fields.length > 20 && two.length === 2 ? { fields, masks: [bits(two[0]), bits(two[1])] } : null; } catch (e) { console.error('ROUNDTRIP: three\'s key layout was not read: ' + e.message); return null; } })();
function readKey(key) {
  const a = String(key).split(','), off = a.findIndex(x => /^(high|medium|low)p$/.test(x)); if (off < 0 || !KEY_LAYOUT) return null;
  const n = KEY_LAYOUT.fields.length, o = { kind: a.slice(0, off).join(','), f: {} };
  KEY_LAYOUT.fields.forEach((k, i) => { o.f[k] = a[off + i]; });
  KEY_LAYOUT.masks.forEach((B, j) => { const m = +a[off + n + j]; for (const b of Object.keys(B)) o.f['is ' + B[b]] = (m >> b) & 1 ? 'yes' : 'no'; });
  o.f['output of the page'] = a[off + n + 2]; o.f['custom key'] = a.slice(off + n + 3).join(',');
  return o;
}
function keyGap(a, b) { const A = readKey(a), B = readKey(b); if (!A || !B || A.kind !== B.kind) return null;
  return Object.keys(A.f).filter(k => A.f[k] !== B.f[k]).map(k => { const x = String(B.f[k]), y = String(A.f[k]); let i = 0; while (i < x.length && x[i] === y[i]) i++;
    const cut = v => (i > 40 ? '...' : '') + v.slice(i > 40 ? i - 20 : 0, i + 80); return k + ': ' + cut(x) + ' -> ' + cut(y); }); }
function linkLedger(W) {
  if (W.__linkLedger || !W.FLYDIY_RENDERER) return W.__linkLedger || null;
  const PA = W.FLYDIY_RENDERER.info.programs, push0 = PA.push, seen = new Map();
  const say = p => seen.set(p.cacheKey, (seen.get(p.cacheKey) || 0) + 1);
  for (const p of PA) say(p);
  PA.push = function (p) { say(p); return push0.apply(this, arguments); };
  return (W.__linkLedger = { seen });
}
function whyLinked(W, p) {
  const L = linkLedger(W), key = String(p.cacheKey), n = L && L.seen.get(p.cacheKey) || 0, out = [];
  if (n) out.push('THE SAME KEY WAS LINKED ' + n + ' TIME(S) BEFORE AND RELEASED: no variant is missing, the program was let go');
  let best = null; for (const q of W.FLYDIY_RENDERER.info.programs) { const g = keyGap(key, q.cacheKey); if (g && (!best || g.length < best.g.length)) best = { g, q }; }
  if (!best) out.push(KEY_LAYOUT ? 'no other program of its kind is alive' : 'NOT COMPARED: the key layout was not read off three.min.js');
  else { out.push('the closest of its kind alive (' + (best.q.name || 'no name') + ') differs in ' + best.g.length + ': ' + best.g.join(' | ')); out.push('that one whole: ' + String(best.q.cacheKey).slice(0, 1200)); }
  out.push('its key whole: ' + key.slice(0, 1200));
  return out.map(l => '\n          ' + l).join('');
}
const CHOSEN = 'w6';
function watchLinks(W) {
  linkLedger(W);
  const R = W.FLYDIY_RENDERER, PA = R.info.programs, push0 = PA.push, made = [];
  // ...AND WHAT WAS BEING DRAWN (for Perf Lead): renderBufferDirect's own arguments - the object, its kind, its nearest named
  // parent, its own material and the one the pass draws it with (a shadow pass's depth material), their sides. Read only
  let cur = null;
  const rbd0 = R.renderBufferDirect, mat = m => m ? (m.name || 'no name') + ' ' + m.type + ' side ' + m.side : 'none';
  const drawn = () => { if (!cur) return ''; const [material, o] = cur; let n = o.parent, up = 0; while (n && !n.name) { n = n.parent; up++; }
    const own = Array.isArray(o.material) ? o.material[0] : o.material;
    return ' [drawing ' + (o.name || 'no name') + ' ' + o.type + (o.isSkinnedMesh ? ' skinned' : o.isInstancedMesh ? ' instanced' : o.isBatchedMesh ? ' batched' : ' plain') +
      ', under ' + (n ? n.name + ' (' + (up + 1) + ' up)' : 'no named parent') + ', material ' + mat(own) + (own !== material ? ', drawn with ' + mat(material) : '') + ']'; };
  const rbd = function (camera, scene, geometry, material, object) { const p = cur; cur = [material, object]; try { return rbd0.apply(this, arguments); } finally { cur = p; } };
  R.renderBufferDirect = rbd;
  try { W.Error.stackTraceLimit = 80; Error.stackTraceLimit = 80; } catch (e) {}
  PA.push = function (p) { made.push((p && p.name ? p.name : 'no name, key ' + String(p && p.cacheKey).slice(0, 160)) + ': ' + (new Error().stack || '').split('\n').slice(2, 30).map(l => l.trim().replace(/^at /, '').replace(/\(.*[\/\\]/, '(')).filter(l => !/three\.min|_fake_gl|_page_node|_framecost|_roundtrip/.test(l) && !/^R\.renderBufferDirect|^rbd /.test(l)).slice(0, 4).join(' < ') + drawn() + (cur && p ? whyLinked(W, p) : '')); return push0.apply(this, arguments); };
  return { made, stop: () => { PA.push = push0; if (R.renderBufferDirect === rbd) R.renderBufferDirect = rbd0; } };
}
// one trip: the press, until the page's log says the trip is done and no screen is up; its steps and its costs
async function trip(ctx, kind, press) {
  const { P, W, snap } = ctx;
  FC.bootMark.close(); FC.bootMark.rows = {};
  // (a diagnosis, printed when a build step runs: where the export differs from the build last committed)
  let exportDiff = null;
  if (kind === 'rollout' && W.CAGE_JOIN && W.FLYDIY_TRIP_KEYS) { try { exportDiff = firstDiff(W.FLYDIY_TRIP_KEYS.snapshot, canon(W.CAGE_JOIN.export())); } catch (e) { exportDiff = 'export threw: ' + e.message; } }
  const n0 = (W.FLYDIY_TRIPS || []).length, a = snap(), f0 = P.frameNo;
  const LW = watchLinks(W);
  press();
  const ok = await P.until(() => { const L = W.FLYDIY_TRIPS || []; const t = L[L.length - 1]; return L.length > n0 && t.kind === kind && t.done && W.BOOT.state === 'gone'; }, 900000);
  LW.stop(); FC.bootMark.close();
  const t = lastTrip(W), total = FC.diff(a, snap());
  const rows = {}; for (const [k, v] of Object.entries(FC.bootMark.rows)) rows[k] = pick(v);
  return { kind, ok, frames: P.frameNo - f0, ms: t && t.ms, anim: t && t.anim, total: pick(total), exportDiff, made: LW.made.slice(0, 12),
    ran: t ? t.steps.filter(s => s.ran).map(s => s.id) : [], skipped: t ? t.steps.filter(s => !s.ran).map(s => s.id) : [],
    why: t ? t.steps.filter(s => s.ran).map(s => s.id + ':' + s.why) : [], rows,
    keys: t ? t.steps.filter(s => s.ran && s.why === 'key').map(s => ({ id: s.id, diff: firstDiff(s.was, s.key) })) : [] };
}
// app.js's specKey, restated: the design as canonical JSON
const canon = spec => JSON.stringify(spec, function (k, v) {
  if (typeof v === 'number') return Number.isFinite(v) ? +v.toPrecision(10) : String(v);
  if (v && typeof v === 'object' && !Array.isArray(v)) { const o = {}; for (const kk of Object.keys(v).sort()) o[kk] = v[kk]; return o; }
  return v;
});
const firstDiff = (a, b) => { if (a === b) return null; if (typeof a !== 'string') return 'no key recorded (' + a + ')'; let i = 0; while (i < a.length && a[i] === b[i]) i++; return '@' + i + ': ' + a.slice(Math.max(0, i - 80), i + 60) + '  VS  ' + b.slice(Math.max(0, i - 80), i + 60); };
// a stretch of frames in the shed, the world's ticks counted
async function shedStretch(ctx, n, during) {
  const { P, T } = ctx;
  T.watch = true; T.attr = true; T.wu = 0; T.prem = 0; T.worldUmw = 0; T.wuView = 0; T.premView = 0; T.umwView = 0;
  try { if (during) await during(); await P.frames(n); } finally { T.watch = false; T.attr = false; }
  return { frames: n, worldUpdate: T.wu, premTick: T.prem, worldUmw: T.worldUmw, view: { worldUpdate: T.wuView, premTick: T.premView, worldUmw: T.umwView } };
}
// a slider of the editor moved by a step, as a drag does (its oninput: the parameter, the rebuild, CAGE_ON_BUILD)
function moveSlider(W) {
  const U = W.CAGE_UI, doc = W.document;
  const keys = ['span', 'wingSpan', 'chord', 'rootChord', 'fuseLen', 'len', 'noseLen', 'tailArm'].concat(U && U.P ? Object.keys(U.P) : []);
  for (const k of keys) {
    const r = doc.getElementById('p_' + k);
    if (!r || r.type !== 'range' || r.disabled || typeof r.oninput !== 'function') continue;
    const lo = +r.min, hi = +r.max, st = +r.step || (hi - lo) / 100, v = +r.value;
    if (!(hi > lo)) continue;
    const nv = v + st <= hi ? v + st : v - st;
    r.value = String(nv); r.oninput({ target: r });
    return { key: k, from: v, to: nv };
  }
  return null;
}

async function childTrips() {
  // who re-commits the aeroplane (GARAGE_SPEC.update: a model rebuild) and when - stderr, ROUNDTRIP_WHO=1
  const WHO = process.env.ROUNDTRIP_WHO ? [] : null;
  const ctx = await openCounted(WHO ? { afterScript(name, P) { const G = P.win.GARAGE_SPEC; if (G && G.update && !G.__who) { G.__who = 1; const u = G.update;
    G.update = function (j) { const B = P.win.BOOT; try { const had = G.get(); for (const k of Object.keys(j || {})) { const d = firstDiff(canon(had[k]), canon(j[k])); if (d) WHO.push('   ' + k + ' ' + d.slice(0, 400)); } } catch (e) {} WHO.push((B ? B.state + ':' + (B.current ? B.current.id : '-') : '?') + ' f' + P.frameNo + ' ' + (new Error().stack || '').split('\n').slice(2, 7).map(l => l.trim().replace(/^at /, '').replace(/\(.*[\/\\]/, '(')).join(' < ')); return u.apply(this, arguments); }; } } } : null);
  const { P, W } = ctx;
  const out = { errors: [], trips: [], shed: [], flight: null, simwBy: [] };
  // which flight flew inline, and why, caught at the call that decides it (the link clears its reason at the next flight)
  const LK = W.FLYDIY_SIMW; let saidAt = 'the boot';
  // (a flight the worker's own answer refuses is dropped between two calls: read at the next one, before it clears the reason)
  let inl = LK ? LK.state().inline : 0;
  const caught = at => { const w = LK.state(); if (w.inline > inl) out.simwBy.push(saidAt + ': flight ' + w.flights + ' inline, ' + at + ', screen ' + W.BOOT.state + ' - ' + w.reason); inl = w.inline; };
  if (LK) for (const door of ['frame', 'warm', 'leg', 'shed', 'idle']) { const f0 = LK[door]; LK[door] = function () { caught('seen before ' + door + '()'); const r = f0.apply(LK, arguments); caught('from ' + door + '()'); return r; }; }
  else out.simwBy.push('no link when the child opened');
  linkLedger(W);
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
  linkLedger(W);
  FC.bootMark.close();
  ctx.wrapWorld();
  const boot = lastTrip(W) && W.FLYDIY_TRIPS.find(t => t.kind === 'boot');
  const bootRows = {}; for (const [k, v] of Object.entries(FC.bootMark.rows)) bootRows[k] = pick(v);
  out.settle = W.FLYDIY_WORLD_SETTLE || null;
  out.boot = { ran: boot ? boot.steps.filter(s => s.ran).map(s => s.id) : [], skipped: boot ? boot.steps.filter(s => !s.ran).map(s => s.id) : [],
    log: W.BOOT.log.filter(e => /^(hold|waiting|go|ready|fail)$/.test(e.k)).map(e => e.k), rows: bootRows, programs: W.FLYDIY_RENDERER.info.programs.length };
  out.shed.push(Object.assign({ at: 'after the boot' }, await shedStretch(ctx, 30)));
  const bGo = () => W.document.getElementById('bGo').click();
  const back = () => W.document.getElementById('bHangar2').click();
  // the first 40 frames of each flight: the world ticks (the counters can see), and what they link (the reveal)
  out.reveal = [];
  const fly = async label => { const T = ctx.T, a = ctx.snap(), p0 = new Set(W.FLYDIY_RENDERER.info.programs);
    const LW = watchLinks(W);   // who asks for a new program in these frames (the pass outside the world scene)
    T.watch = true; T.wu = 0; T.worldUmw = 0; try { await P.frames(40); } finally { LW.stop(); } T.watch = false;
    out.flight = out.flight || { frames: 40, worldUpdate: T.wu, worldUmw: T.worldUmw, at: label };
    const fresh = new Set(W.FLYDIY_RENDERER.info.programs.filter(p => !p0.has(p))), who = {}, keyDiffs = [];
    // who wears them: the objects of the world scene (and the craft) whose material holds a new program
    const scenes = [['', W.WORLD.scene]].concat([['far:', W.WORLD.far && W.WORLD.far.scene], ['cover:', W.WORLD.cover && W.WORLD.cover.scene], ['shed:', W.FLIGHT_PROBE && W.FLIGHT_PROBE.hangarScene && W.FLIGHT_PROBE.hangarScene()]].filter(x => x[1] && x[1].traverse));
    if (fresh.size) for (const [tag, sc] of scenes) { const R = W.FLYDIY_RENDERER; sc.traverse(o => { for (const m of (o.material ? [].concat(o.material) : [])) { if (!m) continue; const pr = R.properties.get(m); const ps = [pr.currentProgram].concat(pr.programs ? [...pr.programs.values()] : []);
      if (ps.some(x => fresh.has(x)) && keyDiffs.length < 4 && pr.programs && pr.programs.size > 1) { const ks = [...pr.programs.keys()], ov = [...pr.programs.values()];
        const iN = ov.findIndex(x => fresh.has(x)), iO = ov.findIndex(x => !fresh.has(x)); if (iN >= 0 && iO >= 0) keyDiffs.push((m.name || m.type) + ': ' + firstDiff(ks[iO], ks[iN]).slice(0, 360)); }
      if (ps.some(x => fresh.has(x))) { let n = o, path = []; while (n && path.length < 3) { if (n.name) path.push(n.name); n = n.parent; } const k = tag + (path.reverse().join('/') || o.type) + ' | ' + (m.name || m.type) + (o.userData && o.userData.craft ? ' [craft]' : ''); who[k] = (who[k] || 0) + 1; } } }); }
    out.reveal.push({ at: label, cost: pick(FC.diff(a, ctx.snap())), keyDiffs, made: LW.made.slice(0, 12), who: Object.entries(who).sort((x, y) => y[1] - x[1]).slice(0, 25).map(([k, v]) => v + ' ' + k),
      progs: [...fresh].map(p => p.name + ' ' + String(p.cacheKey).slice(0, 50)).slice(0, 20) }); };
  const said = at => { const w = W.FLYDIY_SIMW && W.FLYDIY_SIMW.state(); saidAt = 'after ' + at; if (w) out.simwBy.push(at + ': flights ' + w.flights + ', inline ' + w.inline); };
  said('the boot');
  out.trips.push(await trip(ctx, 'rollout', bGo)); await fly('after roll-out 1'); said('roll-out 1');
  out.trips.push(await trip(ctx, 'rollin', back));
  let slid = null;
  out.shed.push(Object.assign({ at: 'the shed, the slider moved in it' }, await shedStretch(ctx, 40, async () => { slid = moveSlider(W); await P.frames(20); })));
  out.slider = slid;
  out.trips.push(await trip(ctx, 'rollout', bGo)); await fly('after roll-out 2'); said('roll-out 2');
  out.trips.push(await trip(ctx, 'rollin', back));
  out.shed.push(Object.assign({ at: 'the shed, untouched' }, await shedStretch(ctx, 40)));
  out.trips.push(await trip(ctx, 'rollout', bGo)); await fly('after roll-out 3'); said('roll-out 3');
  out.programs = W.FLYDIY_RENDERER.info.programs.length;
  // WS-365 (A0, 16 Dec): A GROUND PICKED IN FLIGHT. The ground's programs are the heaviest links of the world (7 - 15 s each on
  // the 3080's box): picked with GFX.set alone they link on the next drawn frame, a frozen picture. The menu's way
  // (gfx_settings applyNow: the rows, then FLYDIY_SETTLE, in one task) holds the flight and links them under the settings
  // screen. Held here: the screen is up before a frame can be drawn, the new ground links under it, and nothing links once it
  // is gone. The last pick is the bare set, so the counter is known to see a link. The player's ground is put back after
  if (!process.env.ROUNDTRIP_BUILD && W.GFX && W.GFX.get && typeof W.FLYDIY_SETTLE === 'function') {
    const G = W.GFX, was = G.get().ground, PG = out.pickGround = { was, picks: [], bare: null };
    const links = async n => { const a = ctx.snap(); await P.frames(n); return pick(FC.diff(a, ctx.snap())).links || 0; };
    for (const to of ['lean', 'v2c', 'lean', was].filter((g, i, L) => g !== (i ? L[i - 1] : was))) {
      const a = ctx.snap(); G.set('ground', to); W.FLYDIY_SETTLE('ground');
      const up = W.BOOT.state !== 'gone', done = await P.until(() => W.BOOT.state === 'gone', 900000);
      PG.picks.push({ to, up, done, under: pick(FC.diff(a, ctx.snap())).links || 0, after: await links(30) });
    }
    // (a ground whose program is its own and not seen yet: 'full' and 'far1' share one, they differ in uniforms only)
    G.set('ground', was === 'v2b' ? 'full' : 'v2b'); PG.bare = await links(30);
    G.set('ground', was); PG.back = await links(30); PG.now = G.get().ground;
  }
  // G820 (C1c): the physics worker's word on the three flights (null: the page flew inline - ?simw=0 or no worker)
  const SWs = W.FLYDIY_SIMW && !W.FLYDIY_SIMW.dead() ? W.FLYDIY_SIMW.state() : null;
  out.simw = SWs ? { flights: SWs.flights, inline: SWs.inline, reason: SWs.reason, phase: SWs.phase, placeOk: SWs.placeOk, wvBad: SWs.wvBad, strays: SWs.strays,
                     errors: SWs.errors, prewarmed: SWs.prewarmed, worldMs: SWs.worldMs, readyWaitFrames: SWs.readyWaitFrames, said: out.simwBy.length } : null;
  // A START AT A CHOSEN STRIP (A0, 15 Dec: hotfix 181 seated the page's aeroplane across the slope and not the worker's, so a flight
  // started away from the base ran on the page's thread, and the three trips above, all from HOME, saw nothing). At w6, the Old
  // Community Runway, the two stood 1.57 m apart. Chosen as the start chooser does (the roll-out's spawn). Its own costs are not held
  if (out.simw && W.FLYDIY_ROUTE) {
    out.trips.push(await trip(ctx, 'rollin', back));
    const id = CHOSEN, was = W.FLYDIY_SIMW.state().flights, got = W.FLYDIY_ROUTE.spawn(id);
    const t = await trip(ctx, 'rollout', bGo); await P.frames(60); said('roll-out 4 from ' + id);
    const w = W.FLYDIY_SIMW.state(), A = (W.FLIGHT_PROBE.world().aerodromes || []).find(a => a.id === id), c = W.FLIGHT_PROBE.sim().cgPos();
    out.chosen = { id, spawn: got, from: W.FLYDIY_ROUTE.get().from, done: t.ok, off: A ? +Math.hypot(c[0] - A.spawn[0], c[2] - A.spawn[1]).toFixed(0) : null,
      flights: w.flights - was, inline: w.inline - out.simw.inline, phase: w.phase, placeOk: w.placeOk, wvBad: w.wvBad, strays: w.strays, errors: w.errors, by: out.simwBy.slice(out.simw.said) };
    W.FLYDIY_ROUTE.spawn(null);
  }
  out.fl2 = !!(W.FLYDIY_FL2 && W.FLYDIY_FL2.on);   // G3649: the flight layout (the default) - its loading screen has no setup panel
  out.hview = !!(W.FLYDIY_HVIEW && W.FLYDIY_HVIEW.stats && W.FLYDIY_HVIEW.stats());   // G3630: the hangar view made (ALLOW.terrainH2)
  if (WHO) process.stderr.write('GARAGE_SPEC.update calls:\n' + WHO.map(x => '  ' + x).join('\n') + '\n');
  out.errors = P.errors.filter(e => /^(script |timer: |frame: |FLYDIY_BOOT)/.test(e)).slice(0, 8);
  return out;
}

// ---- the setup child ---------------------------------------------------------------------------------------------
// the pills that follow the row labelled `label` in a host (the rail's vocabulary: div.fr > span.k, then div.fpills)
function pillsOf(host, label) {
  const rows = host.querySelectorAll('.fr');
  for (const r of rows) {
    const k = r.querySelector('span.k'); if (!k || k.textContent !== label) continue;
    let n = r.nextSibling; while (n && !(n.classList && n.classList.contains('fpills'))) n = n.nextSibling;
    return n ? [...n.querySelectorAll('button')] : [];
  }
  return [];
}
const onOf = ps => (ps.find(b => b.classList.contains('on')) || {}).textContent;
async function childSetup() {
  // G3649 (GAME-MENUS UI, live since L28a): the flight layout fl2 - the default - drops the setup panel (setupOpen returns:
  // its rows were the rail's, and fl2 has no rail). The setup screen is the OLD layout's (?flui=old): this child runs there
  const ctx = await openCounted(null, 'flui=old');
  const { P, W, snap } = ctx;
  const doc = W.document, out = { errors: [] };
  const box = () => doc.getElementById('bootSetup');
  await P.until(() => box() && !box().hidden, 600000);
  out.openedAt = (W.BOOT.current && W.BOOT.current.id) || W.BOOT.state;
  const S = W.FLYDIY_SETUP, R = W.FLYDIY_RAIL, G = W.GFX;
  // THE REGISTRY: the setup's census against the rail's, item by item
  const sc = S.census();
  out.setup = { sections: sc.sections, rows: sc.rows.length, pills: sc.pills.length, errors: sc.errors };
  const railRows = new Set(), railPills = new Set(), railSecs = new Set();
  for (const it of R.items()) { if (it.dev) continue; const c = R.census(it.k); for (const x of c.rows) railRows.add(x); for (const x of c.pills) railPills.add(x); for (const x of c.sections) railSecs.add(x); }
  out.missingInRail = { sections: sc.sections.filter(x => !railSecs.has(x)), rows: [...new Set(sc.rows)].filter(x => !railRows.has(x)), pills: [...new Set(sc.pills)].filter(x => !railPills.has(x)) };
  const noReload = G.OPTIONS.filter(o => !o.reload).map(o => o.label), reload = G.OPTIONS.filter(o => o.reload).map(o => o.label);
  // ONE GRAPHICS SCREEN (WS-297, c99a4d442, the user's ruling, hotfix 165; rows rewritten by REDS 15 Dec, A0's ask): the rail's
  // and the setup's GRAPHICS mount no option rows any more, only the door ('graphics screen' > 'Open graphics settings').
  // So: the door is on the setup screen; every option, a reloading one too, sits on a page of GFX.screen.pages()
  // ('water' stands for the water and its mirror, as GATE GFX reads it); no option row and no reloading row (world,
  // storage) is on the setup panel itself; opened from the setup, no choice that reloads the page can be picked (below)
  const DOOR = 'graphics screen', DOORP = 'Open graphics settings';
  out.door = { row: sc.rows.indexOf(DOOR) >= 0, pill: sc.pills.indexOf(DOORP) >= 0 };
  const onPage = new Set([].concat(...G.screen.pages().map(c => c.rows)).map(k => k === 'waterDetail' ? 'water' : k));
  out.gfxMissing = G.OPTIONS.filter(o => !onPage.has(o.k)).map(o => o.label);
  // Two names on the panel are an option's name and not its row: SCREEN's live 'frame rate' figure (flLive) and the
  // clock's 'clouds' heading over the door to the CLOUDS section. Those two may stand, outside the GRAPHICS item only.
  // WX-MENU (the user's weather revamp, 23 Dec; merged in brutus-1): the weather's own 'rain' slider (weather_ui.js FIELDS, the day's rain
  // 0-100 %, group 'visibility') is a third: it sets the weather, not the drawing of rain (the graphics option 'rain' stays on its page)
  const gfxItem = R.census('graphics').rows, NAMESAKES = ['frame rate', 'clouds', 'rain'];
  out.door.item = gfxItem.indexOf(DOOR) >= 0;
  out.optOnPanel = noReload.concat(reload).filter(l => gfxItem.indexOf(l) >= 0 || (sc.rows.indexOf(l) >= 0 && NAMESAKES.indexOf(l) < 0));
  out.reloadPresent = ['world', 'storage'].filter(l => sc.rows.indexOf(l) >= 0);
  out.items = S.items();
  // THE TOUCH is the door's own click; then the pick, on the screen it opens: the first anti-aliasing choice that is not
  // on, and Apply (nothing changes before it). Opened from the setup (noReload) no choice that reloads is live
  const host = doc.getElementById('bootSetupBody');
  out.touchBefore = S.state();
  const logN = W.BOOT.log.length;
  const door = pillsOf(host, DOOR).find(b => b.textContent === DOORP);
  if (door) door.click();
  out.touched = S.touched(); out.holdLogged = W.BOOT.log.slice(logN).some(e => e.k === 'hold');
  out.touchAfter = S.state();   // G1065: Fly pulses once touched
  const gs = () => doc.getElementById('gfxScreen');
  const gsButtons = k => { const o = G.OPTIONS.find(x => x.k === k), c = G.screen.pages().find(p => p.rows.indexOf(k) >= 0); if (!o || !c || !gs()) return null;
    const nav = [...gs().querySelectorAll('.gsNav button')].find(b => b.textContent.indexOf(c.label) === 0); if (nav) nav.click();
    const r = [...gs().querySelectorAll('.gsRow')][c.rows.filter(x => x === 'water' || x === 'waterDetail' || G.OPTIONS.some(y => y.k === x)).indexOf(k)];
    const bs = r ? [...r.querySelectorAll('.gsSeg button')] : []; return bs.length === o.steps.length ? bs.map((b, i) => ({ b, v: o.steps[i].v, label: o.steps[i].label })) : null; };
  out.screenOpen = !!(gs() && G.screen.isOpen());
  // what reloads, as gfx_settings' needsRestart says it: fog in the woods only turned on, the towns only to or from 'all', the rest any change
  out.reloadLive = []; out.reloadSeen = 0;
  for (const o of G.OPTIONS.filter(x => x.reload || G.screen.restartOf(x.k))) { const bs = gsButtons(o.k), cur = G.get()[o.k];
    if (!bs) { out.reloadLive.push(o.label + ': no row on the screen'); continue; }
    for (const x of bs) { const reloads = x.v !== cur && (o.k === 'fmist' ? x.v === 'on' : o.k === 'town' ? (x.v === 'all') !== (cur === 'all') : true);
      if (reloads) { out.reloadSeen++; if (!x.b.disabled) out.reloadLive.push(o.label + ' > ' + x.label); } } }
  const was = G.get().aa, aaB = gsButtons('aa'), tgt = aaB && aaB.find(x => x.v !== was && !x.b.disabled);
  if (tgt) tgt.b.click();
  out.pick = { row: 'anti-aliasing', was, picked: tgt && tgt.v, pending: G.get().aa };
  const ap = gs() && gs().querySelector('.gsBtn.pri'); if (ap && !ap.disabled) ap.click();
  out.pick.gfx = G.get().aa; out.pick.closed = !gs();
  // LIVE BOTH WAYS, on the level-horizon switch of VIEW > camera: (a) flipped on the setup screen -> the rail, (b) flipped
  // in the rail -> the setup screen (which also puts it back)
  R.open('view');
  const fly = doc.getElementById('flFlyBody');
  const lvIn = h => { for (const r of h.querySelectorAll('.fr')) { const k = r.querySelector('span.k'); if (k && k.textContent === 'level horizon') return r.querySelector('input'); } return null; };
  const flip = h => { const i = lvIn(h); if (i) { i.checked = !i.checked; i.onchange({ target: i }); } };
  const both = () => ({ setup: lvIn(host) && lvIn(host).checked, rail: lvIn(fly) && lvIn(fly).checked });
  const l0 = both(); flip(host); const l1 = both(); flip(fly); const l2 = both();
  out.aToRail = { before: l0, after: l1 };
  out.bToSetup = { before: l1, after: l2 };
  R.open(null);
  // THE HOLD: the load finishes, the screen waits for Fly
  await P.until(() => W.BOOT.state === 'waiting' || W.BOOT.state === 'gone', 900000);
  out.stateAtEnd = W.BOOT.state;
  await P.frames(60);
  out.after60 = { state: W.BOOT.state, fly: S.state().fly, pulse: S.state().pulse, flyText: doc.getElementById('bootFly').textContent };
  // a graphics row picked WHILE IT WAITS (shadows: re-keys the lit programs) - compiled before the lift
  const shadowsWas = G.get().shadows;
  G.set('shadows', shadowsWas === 'full' ? 'off' : 'full');
  if (typeof W.FLYDIY_SETTLE === 'function') W.FLYDIY_SETTLE('shadows');   // (the menu's own path: under a screen it stands down)
  out.shadows = { was: shadowsWas, now: G.get().shadows };
  const a = snap(), nT = W.FLYDIY_TRIPS.length;
  FC.bootMark.close(); FC.bootMark.rows = {};
  doc.getElementById('bootFly').click();
  await P.until(() => W.BOOT.state === 'gone', 900000);
  FC.bootMark.close();
  const settle = W.FLYDIY_TRIPS.slice(nT).find(t => t.kind === 'settle');
  out.settle = { ran: settle ? settle.steps.filter(s => s.ran).map(s => s.id) : [], cost: pick(FC.diff(a, snap())), rows: Object.fromEntries(Object.entries(FC.bootMark.rows).map(([k, v]) => [k, pick(v)])) };
  const b = snap(), progs0 = new Set(W.FLYDIY_RENDERER.info.programs); await P.frames(30);
  out.afterLift = pick(FC.diff(b, snap()));
  out.afterLiftProgs = W.FLYDIY_RENDERER.info.programs.filter(p => !progs0.has(p)).map(p => p.name + ' ' + String(p.cacheKey).slice(0, 60)).slice(0, 30);
  out.setupHidden = box().hidden;
  out.fl2 = !!(W.FLYDIY_FL2 && W.FLYDIY_FL2.on);
  out.errors = P.errors.filter(e => /^(script |timer: |frame: |FLYDIY_BOOT)/.test(e)).slice(0, 8);
  return out;
}

// ---- the parent -----------------------------------------------------------------------------------------------------
const BUILDS = { cub: null, cessna: 'builds/cessna172r_2026-11-08.json' };   // FRAMECOST's two: the first boot, a saved metal build
function child(kind, build) {
  return new Promise(res => {
    const env = Object.assign({}, process.env); if (build && BUILDS[build]) env.ROUNDTRIP_BUILD = path.join(__dirname, '..', BUILDS[build]); else delete env.ROUNDTRIP_BUILD;
    const p = spawn(process.execPath, ['--max-old-space-size=6144', __filename, '--child', kind], { stdio: ['ignore', 'pipe', 'pipe'], env });
    let o = '', e = '';
    p.stdout.on('data', d => o += d); p.stderr.on('data', d => e += d);
    p.on('close', code => { const line = o.trim().split('\n').pop(); try { res(JSON.parse(line)); } catch (x) { res({ failed: 'exit ' + code + ': ' + (e || o).slice(-1200) }); } });
  });
}
async function main() {
  if (argv.includes('--child')) {
    const k = opt('child', 'trips');
    const r = k === 'setup' ? await childSetup() : await childTrips();
    process.stdout.write('\n' + JSON.stringify(r) + '\n'); process.exit(0);
  }
  console.log('GATE ROUNDTRIP');
  const t0 = Date.now();
  let fails = 0;
  const ok = (c, msg, extra) => { console.log((c ? '  ok   ' : '  FAIL ') + msg + (extra !== undefined ? '  (' + extra + ')' : '')); if (!c) fails++; };
  const only = opt('only', '');
  const fmt = o => Object.entries(o || {}).map(([k, v]) => k + ' ' + v).join(', ') || 'nothing';
  const RS = {};
  for (const b of Object.keys(BUILDS)) if (!only || only === 'trips' || only === 'trips:' + b) RS[b] = await child('trips', b);
  const S = !only || only === 'setup' ? await child('setup') : null;
  for (const [bn, R] of Object.entries(RS)) {
    console.log('  ---- the trips, ' + bn + (BUILDS[bn] ? ' (' + BUILDS[bn] + ')' : ' (the first boot)'));
    ok(!R.failed, bn + ': the page booted and made its five trips', R.failed);
    if (!R.failed) {
      ok(WORLD.every(id => R.boot.ran.includes(id)) && R.boot.ran.includes('craft'), 'the ONE LOADING ran the world\'s steps and the aeroplane\'s programs in its light', 'ran ' + R.boot.ran.join(' '));
      ok(!R.boot.log.includes('hold') && !R.boot.log.includes('waiting'), 'untouched, the loading screen lifted by itself (no hold, no wait)', R.boot.log.join(' '));
      ok(R.fl2 === true, 'G3649: the default boot runs the flight layout fl2 - no setup panel on its loading screen (the setup screen is the old layout, ?flui=old)', 'FLYDIY_FL2.on ' + R.fl2);
      console.log('  the world settled at the stand: ' + JSON.stringify(R.settle));
      console.log('  boot rows (the world\'s, now in the one loading):');
      for (const id of WORLD.concat(['craft', 'compile', 'firstFrame'])) { const r = R.boot.rows['garage:' + id]; if (r) console.log('    ' + id.padEnd(14) + fmt(r)); }
      const [t1, i1, t2, i2, t3] = R.trips;
      for (const [n, t] of [['roll-out 1 (after the boot)', t1], ['back 1', i1], ['roll-out 2 (a slider moved)', t2], ['back 2', i2], ['roll-out 3 (no change)', t3]]) {
        console.log('  ' + n + ': ran [' + t.ran.join(' ') + '] skipped [' + t.skipped.join(' ') + '] anim ' + t.anim + ', ' + t.frames + ' frames; cost ' + fmt(t.total));
        if (t.exportDiff && t.ran.includes('snapshot')) console.log('      the export against the build last committed: ' + t.exportDiff);
        for (const k of (t.keys || [])) if (k.id !== 'snapshot' && k.id !== 'spec') console.log('      ' + k.id + ' re-keyed: ' + k.diff);
        for (const [k, v] of Object.entries(t.rows)) console.log('      ' + k.padEnd(22) + fmt(v));
        for (const d of (t.made || [])) console.log('      linked by: ' + d);
        ok(t.ok, n + ': done');
      }
      ok(t1.ran.length === 0 && !((t1.total.links || 0) > ALLOW.links1.max), 'roll-out 1 after the boot runs NO step and links nothing', 'ran ' + (t1.ran.join(' ') || 'none') + ', links ' + (t1.total.links || 0) +
         (t1.total.links > 0 ? ' - ALLOWED up to ' + ALLOW.links1.max + ' (rule c): ' + ALLOW.links1.why : ''));
      ok(t3.ran.length === 0 && !(t3.total.links > 0), 'roll-out 3 with no change runs NO step and links nothing', 'ran ' + (t3.ran.join(' ') || 'none') + ', links ' + (t3.total.links || 0));
      ok(!!R.slider, 'a slider of the editor was moved in the shed', R.slider ? R.slider.key + ' ' + R.slider.from + ' -> ' + R.slider.to : 'no slider found');
      ok(t2.ran.includes('snapshot') && t2.ran.includes('spec') && t2.ran.includes('craft') && t2.ran.every(id => AIRCRAFT.includes(id)),
         'roll-out 2 (a slider moved) runs ONLY the aircraft\'s steps', 'ran ' + t2.why.join(' '));
      ok(!t2.ran.some(id => WORLD.includes(id)), 'roll-out 2 runs no world step', t2.ran.filter(id => WORLD.includes(id)).join(' ') || 'none');
      // (the aeroplane's own placement reads the ground under its wheels: ~3 100 terrainH a placement; the ring alone is ~700 000)
      const th2 = R.hview ? ALLOW.terrainH2.max : 20000;
      ok(!(t2.total['bytes.texImage2D'] > 0) && !(t2.total['world.terrainH'] > th2), 'roll-out 2 uploads no world texture and samples no ground en masse', fmt(t2.total) +
         (t2.total['world.terrainH'] > 20000 && R.hview ? ' - terrainH ALLOWED up to ' + th2 + ' (rule c): ' + ALLOW.terrainH2.why : ''));
      for (const t of [i1, i2]) ok(t.ran.every(id => ['shed', 'board', 'frames'].includes(id)), 'the way back runs the shed\'s three steps only', t.ran.join(' '));
      // (rule b, G3630 L29f: the hangar view's capture runs the world's update once from the room's centre, by design - its
      // own share apart, at most one world update a stretch; every other tick of the world in the shed is still a red)
      for (const s of R.shed) { const v = s.view || { worldUpdate: 0, premTick: 0, worldUmw: 0 };
        ok(s.worldUpdate - v.worldUpdate === 0 && s.premTick - v.premTick === 0 && s.worldUmw - v.worldUmw === 0 && v.worldUpdate <= 1,
          'NOTHING TICKS THE WORLD IN THE SHED - ' + s.at, 'worldUpdate ' + s.worldUpdate + ', premises tick ' + s.premTick + ', world updateMatrixWorld ' + s.worldUmw + ' over ' + s.frames + ' frames' +
          (v.worldUpdate || v.premTick || v.worldUmw ? ' - of them the hangar view\'s own capture (G3630): ' + v.worldUpdate + ' / ' + v.premTick + ' / ' + v.worldUmw : '')); }
      for (const r of R.reveal || []) { console.log('  the first 40 frames ' + r.at + ': ' + fmt(r.cost) + (r.progs.length ? '; new programs: ' + r.progs.join(' | ') : ''));
        if (r.who && r.who.length) console.log('      worn by: ' + r.who.join(' ; '));
        for (const d of (r.keyDiffs || [])) console.log('      old key -> new key: ' + d);
        for (const d of (r.made || [])) console.log('      made by: ' + d); }
      const rv = (R.reveal || []).map(r => r.cost.links || 0);
      ok(rv.length === 3 && rv.every(n => n === 0), 'the first 40 frames of each flight link nothing (the one loading drew the world once, the craft compiled in its light)', 'links ' + rv.join(' / '));
      // NO BACKGROUND LOADING IN FLIGHT: the world resident and at rest, the first frames of a flight upload no world
      // (roll-out 2's are its new aeroplane's own buffers, first drawn outside: the aircraft's cost)
      const up = (R.reveal || []).map(r => Math.round((r.cost['bytes.bufferData'] || 0) / 1e6));
      ok(up.length === 3 && up[0] < 16 && up[2] < 16, 'no background loading in flight: the first 40 frames after roll-outs 1 and 3 upload under 16 MB of buffers', 'MB ' + up.join(' / ') + ' (roll-out 2: the new aeroplane\'s own)');
      if (R.pickGround) { const g = R.pickGround, say = JSON.stringify(g);
        ok(g.picks.length >= 2 && g.picks.every(p => p.up && p.done), 'WS-365: a ground picked in flight the menu\'s way puts up the settings screen at once, and it lifts', say);
        ok(g.picks.some(p => p.under > 0) && g.picks.every(p => p.after === 0), '...its programs link under that screen: none in the 30 frames after it', g.picks.map(p => p.to + ' ' + p.under + ' under, ' + p.after + ' after').join('; '));
        ok(g.bare > 0 && g.now === g.was, '...and the counter can see one: a bare GFX.set links in the open (the freeze), the player\'s ground put back', 'bare ' + g.bare + ', ground ' + g.now); }
      else if (bn === 'cub') ok(false, 'WS-365: the ground was picked in flight', 'no pick made');
      ok(R.settle && R.settle.rest, 'the one loading let the world come to rest at the stand (the stream\'s near queue empty, the fill idle)', JSON.stringify(R.settle));
      ok(R.flight && R.flight.worldUpdate > 0, 'the counters can see: in flight the world ticks', R.flight && ('worldUpdate ' + R.flight.worldUpdate + ', world updateMatrixWorld ' + R.flight.worldUmw + ' over ' + R.flight.frames + ' frames'));
      ok(!R.errors.length, 'trips: no script, timer or frame of the page threw', R.errors.join(' | ') || undefined);
      if (R.simw) ok(R.simw.inline === 0 && R.simw.phase === 'live' && R.simw.placeOk === true && !R.simw.wvBad && !R.simw.strays && !(R.simw.errors || []).length,
        'the physics worker (the default candidate) flew every flight: placed, live, the world version held', JSON.stringify(R.simw) + ' - ' + (R.simwBy || []).slice(0, R.simw.said).join('; '));
      else console.log('  (the flights flew inline: ?simw=0, or no worker for the page)');
      if (R.simw) { const c = R.chosen || {}; ok(c.done && c.spawn === CHOSEN && c.from === CHOSEN && c.off !== null && c.off < 400 && c.flights > 0 && c.inline === 0 && c.phase === 'live' && c.placeOk === true &&
        !c.wvBad && !c.strays && !(c.errors || []).length, 'a flight started at a chosen strip (' + CHOSEN + ') stands there, and the physics worker flies it', JSON.stringify(c)); }
    }
  }
  if (S) {
    ok(!S.failed, 'setup: the page booted touched and lifted on Fly', S.failed);
    ok(S.fl2 === false, 'G3649: the setup child runs the old layout (?flui=old), where the setup screen lives', 'FLYDIY_FL2.on ' + S.fl2);
    if (!S.failed) {
      ok(S.setup.sections.length > 0 && !S.setup.errors.length, 'the setup screen mounts the rail\'s sections', S.setup.sections.join(' ') + '; ' + S.setup.rows + ' rows, ' + S.setup.pills + ' pills' + (S.setup.errors.length ? '; errors ' + S.setup.errors.join(' | ') : ''));
      ok(!S.missingInRail.sections.length && !S.missingInRail.rows.length && !S.missingInRail.pills.length, 'ONE REGISTRY: every section, row and pill of the setup screen is the rail\'s', JSON.stringify(S.missingInRail));
      ok(S.door.row && S.door.pill && S.door.item && !S.gfxMissing.length && !S.optOnPanel.length, 'GRAPHICS is the door to the one graphics screen, and every option is on a page of that screen (WS-297)', 'door ' + JSON.stringify(S.door) + '; on no page ' + (S.gfxMissing.join(', ') || 'none') + '; still on the panel ' + (S.optOnPanel.join(', ') || 'none'));
      ok(!S.reloadPresent.length && S.screenOpen && S.reloadSeen > 0 && !S.reloadLive.length, 'nothing that reloads the page can be picked from the setup screen (its graphics screen locks those choices)', 'on the panel ' + (S.reloadPresent.join(', ') || 'none') + '; the screen open ' + S.screenOpen + '; ' + S.reloadSeen + ' reloading choices, live ' + (S.reloadLive.join(', ') || 'none'));
      const want = { fly: ['route', 'drawn', 'start', 'engines', 'controls'], view: ['camera', 'instruments', 'map', 'trace', 'screen'], sky: ['weather', 'night'], graphics: ['graphics'], audio: ['sound'] };   // train 30: SOUND's rail section; WX-MENU (23 Dec, the user's revamp): SKY & WORLD opens on the weather (presets, time, wind, air, clouds, visibility), the night after
      ok(JSON.stringify(S.items) === JSON.stringify(Object.entries(want).map(([k, secs]) => ({ k, secs }))), 'the setup screen\'s sections: FLY route/start/engines/controls, VIEW, SKY & WORLD time/weather, GRAPHICS', JSON.stringify(S.items));
      ok(!S.touchBefore.touched && S.touched && S.holdLogged, 'a touch on the setup screen holds the auto-start', 'before ' + JSON.stringify(S.touchBefore) + ', hold logged ' + S.holdLogged);
      ok(!S.touchBefore.pulse && S.touchAfter && S.touchAfter.pulse && S.after60.pulse, 'G1065 Fly pulses once the setup is touched (not before; still when the load is done and it waits)', 'before ' + JSON.stringify(S.touchBefore) + ', after ' + JSON.stringify(S.touchAfter) + ', 60 frames on ' + JSON.stringify(S.after60));
      ok(S.pick.picked != null && S.pick.pending === S.pick.was && S.pick.gfx === S.pick.picked && S.pick.closed, 'a graphics pick made from the setup screen waits for Apply, then holds (the screen closed)', JSON.stringify(S.pick));
      ok(typeof S.aToRail.before.rail === 'boolean' && S.aToRail.after.setup !== S.aToRail.before.setup && S.aToRail.after.rail === S.aToRail.after.setup, 'LIVE: a switch flipped on the setup screen shows in the rail', JSON.stringify(S.aToRail));
      ok(typeof S.bToSetup.before.setup === 'boolean' && S.bToSetup.after.rail !== S.bToSetup.before.rail && S.bToSetup.after.setup === S.bToSetup.after.rail, 'LIVE: a switch flipped in the rail shows on the setup screen', JSON.stringify(S.bToSetup));
      ok(S.stateAtEnd === 'waiting' && S.after60.state === 'waiting' && S.after60.fly, 'touched: the load finishes and the screen WAITS, Fly lit (60 frames on)', JSON.stringify(S.after60));
      ok(S.settle.ran.includes('worldCompile') && S.settle.ran.includes('craft'), 'a graphics row picked while it waited is compiled BEFORE the lift', 'shadows ' + S.shadows.was + ' -> ' + S.shadows.now + '; the settle ran ' + S.settle.ran.join(' ') + '; ' + fmt(S.settle.cost));
      ok(!(S.afterLift.links > 0), 'after the lift, nothing links (30 frames)', fmt(S.afterLift) + (S.afterLiftProgs && S.afterLiftProgs.length ? '; new programs: ' + S.afterLiftProgs.join(' | ') : ''));
      ok(S.setupHidden, 'the setup screen goes with the loading screen');
      ok(!S.errors.length, 'setup: no script, timer or frame of the page threw', S.errors.join(' | ') || undefined);
    }
  }
  if (opt('json')) { fs.writeFileSync(opt('json'), JSON.stringify({ trips: RS, setup: S }, null, 1)); console.log('  report -> ' + opt('json')); }
  console.log('  wall ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  console.log('GATE ROUNDTRIP: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
  process.exit(fails ? 1 : 0);
}
main().catch(e => { console.log('  FAIL ' + (e && e.stack || e)); console.log('GATE ROUNDTRIP: FAIL'); process.exit(1); });
