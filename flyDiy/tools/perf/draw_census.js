#!/usr/bin/env node
// draw_census.js - EVERY DRAW OF A PICTURE, BY WHO ASKED FOR IT (PERF-LEAD 28 Dec 2026, WS-777; A0: "the census of the ~1,000 draws
// by group needs no graphics card: a counting page on REDS' Chromium worker, DC-3 at home on its stand and 100 m down the runway").
// The whole page in node (tools/_page_node.js), no GPU, no driver: three's own culling and sorting decide the draws exactly as in
// Chrome; only their cost is not measured here (a count, not a timing - any machine, any load).
// THE AEROPLANE IS NEVER PLACED (the user, 28 Dec: prefer a circuit, never launch): the rigs' own spawn (FLYDIY_ROUTE.spawn), the
// roll-out, the game's own skip to the line-up; view 'stand' is taken there, paused. Then the game's own pilot rolls it ("Fly the
// circuit"); view 'roll100' is taken on the ground once the aeroplane is 100 m (--roll) down the runway from the line-up, paused.
// Crashed / broken is read before each view counts.
// A VIEW = --frames pictures (default 3), every renderer.renderBufferDirect call caught (one per draw; three's shadow maps call it
// with a null scene), each draw filed under:
//   pass   - 'shadow' (three's shadow map), else the render target (its texture's name, or 'rt WxH') + the scene's name: the screen,
//            the lake's mirror, the near maps ... as the page names them;
//   group  - the drawn object's top-level group under the scene ('premises' split by its own groups, as render_js.js /
//            _walkcount_probe.js do; userData.censusOwner wins where set), and its second level (group / child) for the detail;
//   owner  - the material's userData.progOwner (the program registry's name), else the material's type.
// With the draws: instances (an InstancedMesh's count / an instanced geometry's instanceCount) and triangles (index or position
// count / 3, the draw group's count where three passes one, x instances). Per picture = the view's totals / frames.
//   node tools/perf/draw_census.js [--build builds/candidates/dc3_2026-10.json] [--spawn HOME] [--preset gamer] [--size 5120x1384]
//        [--frames 3] [--roll 100] [--rollmax 240] [--query mwfix=0] [--top 40]
// Prints the tables (pass, group, pass x group, group / child for the biggest groups, owner) and one line DRAWCENSUS_JSON {...};
// ends DRAWCENSUS_OK (exit 0), or FAILED (exit 1) with the JSON as far as it got.
'use strict';
const fs = require('fs'), path = require('path');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; };
const SPAWN = opt('spawn', 'HOME'), PRESET = opt('preset', 'gamer'), FR = Math.max(1, +opt('frames', 3)), ROLL = +opt('roll', 100), ROLLMAX = +opt('rollmax', 240);
const SIZE = opt('size', '5120x1384').split('x').map(Number), TOP = +opt('top', 40), QUERY = opt('query', '');
const ROOT = path.join(__dirname, '..', '..'), BUILD = opt('build', 'builds/candidates/dc3_2026-10.json');
const { openPage } = require('../_page_node.js');
const ms = () => Number(process.hrtime.bigint()) / 1e6;
const r1 = v => Math.round(v * 10) / 10;
const log = s => console.log(new Date().toTimeString().slice(0, 8) + ' ' + s);
const OUT = { tool: 'draw_census', spawn: SPAWN, preset: PRESET, build: BUILD, size: SIZE, frames: FR, query: QUERY, views: {}, notes: [] };

(async () => {
  const t0 = ms(); let R = null, MAIN = null;
  const storage = { 'flydiy.wip': fs.readFileSync(path.join(ROOT, BUILD), 'utf8') };
  const P = await openPage({ quiet: true, storage, query: QUERY, width: SIZE[0], height: SIZE[1], hooks: {
    afterScript(name, P) { const W = P.win; if (name === 'src/viewer/gfx_settings.js' && W.GFX) W.GFX.set('preset', PRESET); },
    beforeScript(name, P) { if (name !== 'src/viewer/app.js') return;
      Object.defineProperty(P.win, 'FLYDIY_RENDERER', { configurable: true, get: () => R, set: v => { R = v; if (!v || v.__dc) return; v.__dc = true; const r0 = v.render;
        // the main scene = the renderer's biggest scene (the one with the most children)
        v.render = function (a, b) { if (a && a.isScene && a.children && (!MAIN || a.children.length > MAIN.children.length)) MAIN = a; return r0.call(this, a, b); }; } }); } } });
  const W = P.win, doc = W.document;
  try { OUT.buildId = (JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8')) || {}).build || null; } catch (e) { OUT.buildId = null; }
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000); log('garage after ' + Math.round((ms() - t0) / 1000) + ' s, build ' + OUT.buildId);
  OUT.spawnAnswer = W.FLYDIY_ROUTE && W.FLYDIY_ROUTE.spawn ? W.FLYDIY_ROUTE.spawn(SPAWN) : null; log('spawn ' + SPAWN + ' -> ' + OUT.spawnAnswer);
  doc.getElementById('bGo').click();
  const rolled = () => { const T = W.FLYDIY_TRIPS, t = T && T[T.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
  await P.until(rolled, 900000); log('rolled out after ' + Math.round((ms() - t0) / 1000) + ' s, preset ' + (W.GFX && W.GFX.get ? W.GFX.get('preset') : '?'));
  const FP = W.FLIGHT_PROBE;
  const hold = async on => { if (!!W.FLYDIY_HELD !== on) { const b = doc.getElementById('bPause'); if (b) b.click(); } await P.frames(6); return !!W.FLYDIY_HELD === on; };
  const cg = () => { try { return Array.from(FP.sim().cgPos()); } catch (e) { return null; } };
  const whole = () => { const o = {}; try { const so = FP.sim().out; o.crashed = !!(so && so.crashed); o.broken = so && so.broken !== undefined ? so.broken : null; } catch (e) { o.err = String(e && e.message || e); }
    try { const sw = W.FLYDIY_SIMW && W.FLYDIY_SIMW.state ? W.FLYDIY_SIMW.state() : null; if (sw) { o.wCrashed = !!sw.crashed; o.wBroken = sw.broken !== undefined ? sw.broken : null; } } catch (e) {}
    try { const D = W.FLYDIY_DMG_STATE ? W.FLYDIY_DMG_STATE() : null; if (D) o.dmg = { br: D.br, members: D.members, groups: D.groups }; } catch (e) {} return o; };
  // THE GAME'S OWN SKIP to the line-up (the rigs' camp_w.js wSkip): the button when it shows
  const skip = async () => { for (let k = 0; k < 120; k++) { const b = doc.getElementById('bSkip'); if (b && !b.disabled && b.offsetParent !== null) { b.click(); return 'clicked (try ' + k + ')'; } await P.frames(15); } return null; };
  // ---- the census of one view ----
  const topOf = o => { let a = o, b = null; while (a && a.parent && !a.parent.isScene) { b = a; a = a.parent; }   // a = the scene's child, b = its child on the way
    if (!a) return ['?', '?'];
    const own = (a.userData && a.userData.censusOwner) || a.name || a.type;
    if (own === 'premises' && b) { let c = o; while (c && c.parent && c.parent !== b) c = c.parent;
      return ['premises/' + (b.name || b.type), 'premises/' + (b.name || b.type) + ' / ' + ((c && c !== o && c.parent === b ? c.name || c.type : o.name || o.type))]; }
    return [own, own + ' / ' + (b ? (b.name || b.type) : (o.name || o.type))]; };
  const passOf = scene => { if (!scene) return 'shadow'; const rt = R.getRenderTarget ? R.getRenderTarget() : null;
    const tn = rt ? ((rt.texture && rt.texture.name) || rt.name || ('rt ' + rt.width + 'x' + rt.height)) : 'screen';
    return tn + ' | ' + (scene === MAIN ? 'world' : (scene.name || scene.type)); };
  const view = async name => {
    const V = { cg: cg(), whole: whole(), info: [], tables: null };
    if (V.whole.crashed || V.whole.wCrashed || (V.whole.dmg && V.whole.dmg.br && V.whole.dmg.br.length)) OUT.notes.push(name + ': NOT WHOLE ' + JSON.stringify(V.whole));
    if (!R || !R.renderBufferDirect) { V.err = 'no renderer'; OUT.views[name] = V; return; }
    const T = { pass: {}, group: {}, passGroup: {}, child: {}, owner: {} }, add = (tab, k, inst, tri) => { const e = tab[k] || (tab[k] = { draws: 0, inst: 0, tris: 0 }); e.draws++; e.inst += inst; e.tris += tri; };
    const rb = R.renderBufferDirect;
    R.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
      try { const inst = object && object.isInstancedMesh ? object.count : (geometry && geometry.isInstancedBufferGeometry ? (geometry.instanceCount === Infinity ? 1 : geometry.instanceCount) : 1);
        const n = group && group.count < Infinity ? group.count : geometry ? (geometry.index ? geometry.index.count : (geometry.attributes.position ? geometry.attributes.position.count : 0)) : 0;
        const tri = Math.round(n / 3) * Math.max(1, inst || 0), [g, c] = topOf(object), p = passOf(scene);
        const ow = [].concat((material && material.userData && material.userData.progOwner) || (material && material.type) || '?')[0].split(' / ').slice(0, 2).join(' / ');
        add(T.pass, p, inst, tri); add(T.group, g, inst, tri); add(T.passGroup, p + '  ::  ' + g, inst, tri); add(T.child, c, inst, tri); add(T.owner, ow, inst, tri);
      } catch (e) { if (OUT.notes.length < 20) OUT.notes.push('census: ' + (e && e.message || e)); }
      return rb.apply(this, arguments); };
    const oldOff = R.info.autoReset; R.info.autoReset = true;
    for (let i = 0; i < FR; i++) { await P.frames(1); V.info.push({ calls: R.info.render.calls, tris: R.info.render.triangles }); }
    R.renderBufferDirect = rb; R.info.autoReset = oldOff;
    const per = tab => { const o = {}; for (const [k, e] of Object.entries(tab)) o[k] = { draws: r1(e.draws / FR), inst: r1(e.inst / FR), tris: Math.round(e.tris / FR) }; return o; };
    V.tables = { pass: per(T.pass), group: per(T.group), passGroup: per(T.passGroup), child: per(T.child), owner: per(T.owner) };
    V.drawsPerPicture = r1(Object.values(T.pass).reduce((s, e) => s + e.draws, 0) / FR);
    OUT.views[name] = V;
    const show = (title, tab, n) => { const ks = Object.keys(tab).sort((a, b) => tab[b].draws - tab[a].draws).slice(0, n);
      console.log('  ' + title + ' (draws / instances / k triangles a picture):');
      for (const k of ks) console.log('    ' + String(tab[k].draws).padStart(7) + ' ' + String(tab[k].inst).padStart(8) + ' ' + String(Math.round(tab[k].tris / 1000)).padStart(7) + '  ' + k); };
    log('VIEW ' + name + ' at ' + JSON.stringify(V.cg && V.cg.map(v => +(+v).toFixed(1))) + ' whole ' + JSON.stringify(V.whole) + ': ' + V.drawsPerPicture + ' draws a picture (three counts ' + V.info.map(x => x.calls).join(' / ') + ')');
    show('BY PASS', V.tables.pass, TOP); show('BY GROUP', V.tables.group, TOP); show('PASS x GROUP', V.tables.passGroup, TOP);
    show('GROUP / CHILD', V.tables.child, TOP); show('BY PROGRAM OWNER', V.tables.owner, TOP);
  };
  // ---- the line-up (stand) ----
  OUT.skip = await skip(); log('skip to the line-up: ' + OUT.skip); await P.frames(90);
  if (!(await hold(true))) OUT.notes.push('could not pause at the line-up');
  await P.frames(+opt('settle', 600)); const c0 = cg(); OUT.lineup = c0;
  await view('stand');
  // ---- the roll: the game's own pilot from the line-up ("Fly the circuit"), taken 100 m down the runway, on the ground ----
  { const g = doc.getElementById('bGo'); try { if (g && /fly the circuit|take.?off|go/i.test(g.textContent || '')) { g.click(); OUT.notes.push('pressed ' + String(g.textContent || '').trim().slice(0, 24)); } } catch (e) {} }
  await hold(false);
  let got = false, moved = 0; const tEnd = (P.clock ? P.clock.t : 0) + ROLLMAX * 1000;
  while ((P.clock ? P.clock.t : 0) < tEnd) {
    await P.frames(5);
    const w = whole(); if (w.crashed || w.wCrashed) { OUT.notes.push('CRASHED in the roll: ' + JSON.stringify(w)); break; }
    const c = cg(); if (!c || !c0) break; moved = Math.hypot(c[0] - c0[0], c[2] - c0[2]);
    let agl = NaN; try { agl = c[1] - FP.world().terrainH(c[0], c[2]); } catch (e) {}
    if (moved >= ROLL) { got = agl < 4; OUT.rollAt = { moved: Math.round(moved), agl: r1(agl), s: P.clock ? r1(P.clock.t / 1000) : null }; break; }
  }
  if (!(await hold(true))) OUT.notes.push('could not pause in the roll');
  if (got) await view('roll' + ROLL); else OUT.notes.push('no ground roll view: moved ' + Math.round(moved) + ' m, ' + JSON.stringify(OUT.rollAt || null));
  OUT.errors = (P.errors || []).slice(0, 6).map(e => String(e).slice(0, 300));
  OUT.notes.forEach(n => log('note: ' + n));
  console.log('DRAWCENSUS_JSON ' + JSON.stringify(OUT));
  log('DRAWCENSUS_OK'); process.exit(0);
})().catch(e => { console.log('FAILED ' + (e && e.stack || e)); console.log('DRAWCENSUS_JSON ' + JSON.stringify(OUT)); process.exit(1); });
