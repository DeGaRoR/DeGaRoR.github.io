#!/usr/bin/env node
// _walkcount_probe.js - THE MATRIX WALK COUNTED AT AN AIRFIELD (* World . water, 28 Dec; A0's ask after WS-776: "nodes total /
// matrixAutoUpdate true / by owner's top group, on land at w20 and on the taxiway, plus the time of the walk", master vs mwfix-2).
// A TEMP PROBE on a scratch branch (claude/scratch-water-walkcount), never for master. Built on tools/perf/render_js.js (Perf Lead):
// the whole page in node (tools/_page_node.js), no GPU, no driver.
// THE AEROPLANE IS NEVER PLACED (the user, 28 Dec: fly a circuit, never launch): the roll-out starts at the field with the rigs' own
// spawn (FLYDIY_ROUTE.spawn), view 'stand' is taken where it stands, paused; then the page's own autopilot taxis it, and view 'taxi'
// is taken on the ground at 2-14 m/s, paused again. Crashed / broken is read before anything counts.
// ONE PAGE, ?mwfix=1: WALK_SKIP.set(false) is master's walk exactly (mwfix-2 e52ecf2f7a only turns the default on), set(true) is
// mwfix-2's. Per view and arm: the walk's visits by top group (premises split by its own groups) - visited, composed (matrixAutoUpdate),
// world-multiplied (matrixWorldAutoUpdate), both off, meshes, hidden, stops - and the times: the scene's updateMatrixWorld() alone,
// --calls calls an arm, arms off on on off; each top group's own walk, 60 calls.
//   node tools/perf/_walkcount_probe.js [--spawn w20] [--preset gamer] [--build builds/cessna172r_2026-11-08.json] [--taxi 300] [--calls 300]
// Prints a table and one line WALKCOUNT_JSON {...}; ends WALKCOUNT_OK.
'use strict';
const fs = require('fs'), path = require('path');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; };
const SPAWN = opt('spawn', 'w20'), PRESET = opt('preset', 'gamer'), TAXI_S = +opt('taxi', 300), CALLS = +opt('calls', 300);
const ROOT = path.join(__dirname, '..', '..'), BUILD = opt('build', 'builds/cessna172r_2026-11-08.json');
const { openPage } = require('../_page_node.js');
const ms = () => Number(process.hrtime.bigint()) / 1e6;
const med = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
const r3 = v => Math.round(v * 1000) / 1000;
const log = s => console.log(new Date().toTimeString().slice(0, 8) + ' ' + s);
const OUT = { spawn: SPAWN, preset: PRESET, build: BUILD, calls: CALLS, views: {}, notes: [] };
const has = Object.prototype.hasOwnProperty;
// a stop of the walk: walk_skip.js's stopWalk / heldWalk, or an empty own updateMatrixWorld (render_premises SKIP_UMW) - as render_js reads it
const stopper = o => has.call(o, 'updateMatrixWorld') && (/^(stopWalk|heldWalk)$/.test(o.updateMatrixWorld.name || '') || /^\s*(function\s*\w*\s*)?\(?[^)]*\)?\s*(=>)?\s*\{\s*\}\s*$/.test(String(o.updateMatrixWorld)));

(async () => {
  const t0 = ms(); let R = null, scene = null;
  const storage = { 'flydiy.wip': fs.readFileSync(path.join(ROOT, BUILD), 'utf8') };
  const q = 'mwfix=1' + (opt('query', '') ? '&' + opt('query', '') : '');
  const P = await openPage({ quiet: true, storage, query: q, width: 1920, height: 1080, hooks: {
    afterScript(name, P) { const W = P.win; if (name === 'src/viewer/gfx_settings.js' && W.GFX) W.GFX.set('preset', PRESET); },
    beforeScript(name, P) { if (name !== 'src/viewer/app.js') return;
      Object.defineProperty(P.win, 'FLYDIY_RENDERER', { configurable: true, get: () => R, set: v => { R = v; if (!v || v.__wc) return; v.__wc = true; const r0 = v.render;
        v.render = function (a, b) { if (a && a.isScene && a.children && (!scene || a.children.length > scene.children.length)) scene = a; return r0.call(this, a, b); }; } }); } } });
  const W = P.win, doc = W.document;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000); log('garage after ' + Math.round((ms() - t0) / 1000) + ' s');
  OUT.spawnAnswer = W.FLYDIY_ROUTE && W.FLYDIY_ROUTE.spawn ? W.FLYDIY_ROUTE.spawn(SPAWN) : null; log('spawn ' + SPAWN + ' -> ' + OUT.spawnAnswer);
  doc.getElementById('bGo').click();
  const done = () => { const T = W.FLYDIY_TRIPS, t = T && T[T.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
  await P.until(done, 900000); log('rolled out after ' + Math.round((ms() - t0) / 1000) + ' s, preset ' + (W.GFX.get ? W.GFX.get('preset') : '?'));
  const FP = W.FLIGHT_PROBE, K = W.WALK_SKIP;
  if (!K || !K.on) { OUT.notes.push('WALK_SKIP missing or off under ?mwfix=1'); }
  const hold = async on => { if (!!W.FLYDIY_HELD !== on) doc.getElementById('bPause').click(); await P.frames(6); return !!W.FLYDIY_HELD === on; };
  const where = () => { try { const c = FP.sim().cgPos(); const A = (FP.world().aerodromes || []).find(a => a.id === SPAWN); return { cg: Array.from(c).map(v => +(+v).toFixed(1)), offSpawn: A && A.spawn ? +Math.hypot(c[0] - A.spawn[0], c[2] - A.spawn[1]).toFixed(0) : null, agl: +(c[1] - FP.world().terrainH(c[0], c[2])).toFixed(2) }; } catch (e) { return { err: String(e && e.message || e) }; } };
  const whole = () => { const o = {}; try { const s = FP.sim(), so = s && s.out; o.crashed = !!(so && so.crashed); o.broken = so && so.broken !== undefined ? so.broken : null; } catch (e) { o.err = String(e && e.message || e); }
    try { const sw = W.FLYDIY_SIMW && W.FLYDIY_SIMW.state ? W.FLYDIY_SIMW.state() : null; if (sw) { o.wCrashed = !!sw.crashed; o.wBroken = sw.broken !== undefined ? sw.broken : null; } } catch (e) {} return o; };
  const sceneNow = async () => { scene = null; await P.frames(3); return scene; };
  // the top groups: the scene's children, the premises split by its own groups (render_js's census does the same)
  const roots = S => { const r = []; for (const c of S.children) { if (c.name === 'premises') for (const g of c.children) r.push(['premises/' + (g.name || g.type), g]); else r.push([(c.userData && c.userData.censusOwner) || c.name || c.type, c]); } return r; };
  // what this frame's walk visits under a group: down to (and counting) a stop
  const visitsOf = g => { const e = { visited: 0, composed: 0, worldMul: 0, bothOff: 0, mesh: 0, hidden: 0, stops: 0, under: 0 };
    const go = (o, vis) => { e.visited++; vis = vis && o.visible; if (!vis) e.hidden++; if (o.isMesh) e.mesh++;
      if (stopper(o)) { e.stops++; let n = 0; o.traverse(() => n++); e.under += n - 1; return; }
      if (o.matrixAutoUpdate) e.composed++; if (o.matrixWorldAutoUpdate) e.worldMul++; if (!o.matrixAutoUpdate && !o.matrixWorldAutoUpdate) e.bothOff++;
      for (const c of o.children) go(c, vis); };
    go(g, true); return e; };
  const census = S => { const by = {}, tot = { visited: 0, composed: 0, worldMul: 0, bothOff: 0, mesh: 0, hidden: 0, stops: 0, under: 0 };
    for (const [k, g] of roots(S)) { const e = visitsOf(g), b = by[k] || (by[k] = { visited: 0, composed: 0, worldMul: 0, bothOff: 0, mesh: 0, hidden: 0, stops: 0, under: 0 }); for (const f in e) { b[f] += e[f]; tot[f] += e[f]; } }
    return { tot, by }; };
  const walkMs = (S, n) => { const a = []; for (let i = 0; i < n; i++) { const t = ms(); S.updateMatrixWorld(); a.push(ms() - t); } return r3(med(a)); };
  const groupMs = S => { const o = {}; for (const [k, g] of roots(S)) { const a = []; for (let i = 0; i < 60; i++) { const t = ms(); g.updateMatrixWorld(false); a.push(ms() - t); } o[k] = r3((o[k] || 0) + med(a)); } return o; };
  const view = async name => {
    const V = { where: where(), whole: whole(), arms: {}, walk: [] };
    const S = await sceneNow(); if (!S) { V.err = 'no scene rendered'; OUT.views[name] = V; log('VIEW ' + name + ': no scene'); return; }
    for (const on of [false, true]) { if (K) K.set(on); await P.frames(on ? 200 : 30); const c = census(S); V.arms[on ? 'mwfix2' : 'master'] = { tot: c.tot, by: c.by, groupMs: groupMs(S), stats: K && K.stats ? JSON.parse(JSON.stringify(K.stats)) : null }; }
    for (const on of [false, true, true, false]) { if (K) K.set(on); await P.frames(on ? 200 : 5); V.walk.push([on ? 'mwfix2' : 'master', walkMs(S, CALLS)]); }
    if (K) { K.set(true); await P.frames(200); }
    V.walkMed = { master: r3(med(V.walk.filter(x => x[0] === 'master').map(x => x[1]))), mwfix2: r3(med(V.walk.filter(x => x[0] === 'mwfix2').map(x => x[1]))) };
    V.whole2 = whole(); OUT.views[name] = V;
    const A = V.arms.master, B = V.arms.mwfix2;
    log('VIEW ' + name + ' at ' + JSON.stringify(V.where) + ' whole ' + JSON.stringify(V.whole2));
    console.log('  THE WALK ALONE (ms, ' + CALLS + ' calls an arm): ' + V.walk.map(x => x[0] + ' ' + x[1]).join(' | ') + '  -> master ' + V.walkMed.master + ', mwfix-2 ' + V.walkMed.mwfix2);
    console.log('  TOTAL master: ' + JSON.stringify(A.tot) + '\n  TOTAL mwfix-2: ' + JSON.stringify(B.tot) + '\n  mwfix-2 stats ' + JSON.stringify(B.stats));
    console.log('  BY TOP GROUP: visited m / v2 | composed m / v2 | worldMul m | bothOff m | mesh | hidden | stops v2 (under) | walk ms m / v2');
    const keys = Object.keys(A.by).sort((x, y) => A.by[y].visited - A.by[x].visited).slice(0, 30);
    for (const k of keys) { const a = A.by[k], b = B.by[k] || {};
      console.log('    ' + String(a.visited).padStart(6) + ' / ' + String(b.visited).padStart(6) + ' | ' + String(a.composed).padStart(6) + ' / ' + String(b.composed).padStart(6) + ' | ' + String(a.worldMul).padStart(6) + ' | ' + String(a.bothOff).padStart(6) + ' | ' + String(a.mesh).padStart(5) + ' | ' + String(a.hidden).padStart(5) + ' | ' + String(b.stops).padStart(4) + ' (' + b.under + ') | ' + (A.groupMs[k] || 0).toFixed(3) + ' / ' + (B.groupMs[k] || 0).toFixed(3) + '  ' + k); }
  };
  if (!(await hold(true))) OUT.notes.push('could not pause after the roll-out');
  await P.frames(+opt('settle', 900)); log('settled after ' + Math.round((ms() - t0) / 1000) + ' s');
  await view('stand');
  // THE TAXI: the flight run as a player starts it (the Go, the unpause), the page's own autopilot taxiing; taken on the ground at 2-14 m/s
  { const g = doc.getElementById('bGo'); try { if (g && !/roll out|test flight/i.test(g.textContent || '')) { g.click(); OUT.notes.push('pressed ' + String(g.textContent || '').trim().slice(0, 20)); } } catch (e) {} }
  await hold(false);
  let c0 = null, t0v = P.clock ? P.clock.t : 0, last = null, got = false, moved = 0;
  try { c0 = Array.from(FP.sim().cgPos()); } catch (e) {}
  const tEnd = (P.clock ? P.clock.t : 0) + TAXI_S * 1000;
  while ((P.clock ? P.clock.t : 0) < tEnd) {
    await P.frames(15);
    const w = whole(); if (w.crashed || w.wCrashed) { OUT.notes.push('CRASHED in the taxi: ' + JSON.stringify(w)); break; }
    let c = null; try { c = Array.from(FP.sim().cgPos()); } catch (e) { break; }
    const tv = P.clock ? P.clock.t : 0;
    if (last) { const v = Math.hypot(c[0] - last.c[0], c[2] - last.c[2]) / Math.max(1e-3, (tv - last.t) / 1000), agl = c[1] - FP.world().terrainH(c[0], c[2]); moved = c0 ? Math.hypot(c[0] - c0[0], c[2] - c0[2]) : 0;
      if (agl < 3 && v > 2 && v < 14 && moved > 40) { got = true; OUT.taxiAt = { v: +v.toFixed(1), agl: +agl.toFixed(2), moved: +moved.toFixed(0), s: +((tv - t0v) / 1000).toFixed(0) }; break; } }
    last = { c, t: tv };
  }
  if (!(await hold(true))) OUT.notes.push('could not pause in the taxi');
  if (got) await view('taxi'); else OUT.notes.push('no taxi reached in ' + TAXI_S + ' s (moved ' + moved.toFixed(0) + ' m)');
  OUT.errors = P.errors.slice(0, 6).map(e => String(e).slice(0, 300));
  OUT.notes.forEach(n => log('note: ' + n));
  console.log('WALKCOUNT_JSON ' + JSON.stringify(OUT));
  log('WALKCOUNT_OK'); process.exit(0);
})().catch(e => { console.log('FAILED ' + (e && e.stack || e)); console.log('WALKCOUNT_JSON ' + JSON.stringify(OUT)); process.exit(1); });
