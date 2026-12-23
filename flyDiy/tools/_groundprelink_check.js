#!/usr/bin/env node
// _groundprelink_check.js - GATE GROUNDPRELINK (GROUND-PRELINK, FORK-PRELINK for PERF-LEAD, 23 Dec 2026): UNDER GARAGE FIRST, BY
// DAY, EVERY GROUND PROGRAM THE WORLD DRAWS IS HANDED TO THE DRIVER INSIDE THE 'world' STEP, AND IT IS THE PROGRAM THE FLIGHT DRAWS.
// The 3080's cold load (gamer 'far1'): the ground's long programs (coarse ring, outer ring, premises patch) and the runways' were
// first keyed at the town step's prelink (131.6 s, after the 58 s world step), the fine ring at the upload step (195 s), 50-67 s
// each in the driver - the fine ring the last wait of worldCompile. app.js groundPrelinkAuto() now hands them at the world
// build's own yields ('pavement program', 'ring lod', 'far terrain', 'ground programs', 'water', 'premises made') - the drawn
// material on a stand-in (render_world groundWarm, render_premises patchWarm, PAVEMENT.warmMesh). Held here on the page in node
// (tools/_page_node.js: the real three on the recording WebGL2), ?boot=garagefirst&day=noon, the Cub, Go pressed after the
// world is built behind the garage, a few flight frames:
//   1. far1 (gfx=gamer) and v2c (gfx=current), the prelink ON (the default):
//      1a the setup: the ground step is the preset's; LAB.ground.auto true (garage first, day); the runways' and the warm
//         lists' stand-ins handed (island-ring, island-outer, premises-patch at least);
//      1b EVERY ground-family / pavement program the flight draws was ACQUIRED (three's program made = linkProgram called =
//         handed to the driver) while the garage-first run stood in its 'world' step - none new at town, upload, worldCompile;
//      1c no wasted ground link: every program any ground material holds is one the flight draws;
//      1d the light set at the hand-over = the one worldCompile keys with (LAB.ground.sig / sigCompile, LAB.pave.*), and the
//         family's keys at the hand-over are among worldCompile's (LAB.ground.same);
//   2. THE PICTURE UNCHANGED: the same page with ?groundprelink=0 (today's order) draws the SAME ground programs - the same
//      cache keys, and for each the same vertex + fragment text, byte for byte (sha256 of what three handed the driver);
//   3. SELFTEST (the mutant): row 1b run on the ?groundprelink=0 page must FAIL (a drawn ground program first made after the
//      'world' step) - the row can see the fault it guards;
//   4. NIGHT (?day=night): no hand-over at all (the lamp pool keys the frame; it does not exist at these yields) - auto false,
//      the runways not handed, no ground stand-in by the 'water' yield.
//   node --max-old-space-size=8192 tools/_groundprelink_check.js            the verdict (five page processes, one after another)
//   node tools/_groundprelink_check.js --only far1-on|far1-off|v2c-on|v2c-off|night    one child, its RESULT line
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const argv = process.argv.slice(2);
const MODE = argv.includes('--child') ? argv[argv.indexOf('--child') + 1] : null;
const ONLY = argv.includes('--only') ? argv[argv.indexOf('--only') + 1] : null;
const RUNS = {
  'far1-on':  { gfx: 'gamer',   ground: 'far1', q: '' },
  'far1-off': { gfx: 'gamer',   ground: 'far1', q: '&groundprelink=0' },
  'v2c-on':   { gfx: 'current', ground: 'v2c',  q: '' },
  'v2c-off':  { gfx: 'current', ground: 'v2c',  q: '&groundprelink=0' },
  'night':    { gfx: 'gamer',   ground: 'far1', q: '', night: true },
};
const sha = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);

// ---- ONE PAGE ------------------------------------------------------------------------------------------------------------
async function child(mode) {
  const R = RUNS[mode]; if (!R) throw new Error('no run ' + mode);
  const { openPage } = require('./_page_node.js');
  const FILE = require('./_load_build.js').VALIDATED.cub.build;
  const out = { mode, err: [] };
  let W = null, nightSeen = null;
  const hooks = { beforeScript(n, P) { if (n !== 'src/viewer/app.js') return; W = P.win;
    // the world build's labels as the page meets them (night: what was handed by the 'water' yield, then the child ends)
    const orig = W.buildWorldSceneSteps;
    if (typeof orig === 'function') W.buildWorldSceneSteps = function* () {
      const g = orig.apply(this, arguments); out.labels = 0;
      for (;;) { const r = g.next(); if (r.done) return r.value;
        out.labels++;
        if (r.value === 'water' && !nightSeen) { const L = W.FLYDIY_LAB; nightSeen = { auto: L.ground.auto, why: L.ground.why, pave: !!L.pave.handed, n: L.ground.n, at: Object.keys(L.ground.at) }; }
        yield r.value; }
    }; } };
  const P = await openPage({ quiet: true, hooks, storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, FILE), 'utf8') },
    query: 'boot=garagefirst&fleet=0&gfx=' + R.gfx + '&day=' + (R.night ? 'night' : 'noon') + R.q });
  W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
  const LAB = W.FLYDIY_LAB, G = LAB && LAB.gfS, RD = W.FLYDIY_RENDERER;
  if (!G || !RD || !RD.info || !Array.isArray(RD.info.programs)) { out.err.push('no FLYDIY_LAB.gfS or renderer.info.programs'); return out; }
  out.gfx = W.GFX && W.GFX.get ? W.GFX.get().ground : null;
  if (G.running || G.done) out.err.push('the garage-first run began before the census was armed (running ' + G.running + ', done ' + G.done + ')');
  // THE CENSUS: three pushes every program it makes onto renderer.info.programs (WebGLPrograms.acquireProgram) right after its
  // constructor called linkProgram - the program handed to the driver. Each is stamped with the garage-first step standing then
  // and the text three handed over (the last link the recording GL saw)
  const progs = RD.info.programs, push0 = progs.push, stamp = new Map();
  progs.push = function (...a) {
    for (const p of a) if (p && p.cacheKey != null && !stamp.has(p.cacheKey)) { const L = P.glLinks[P.glLinks.length - 1] || { vs: '', fs: '' };
      stamp.set(p.cacheKey, { step: G.running ? G.step : (G.done ? 'after' : 'before'), t: Math.round(W.performance.now()), text: sha(L.vs + '|FRAGMENT|' + L.fs), len: L.vs.length + L.fs.length }); }
    return push0.apply(this, a); };
  if (R.night) {
    await P.until(() => !!nightSeen || G.done, 3600000);
    out.night = nightSeen; out.ground = { auto: LAB.ground.auto, why: LAB.ground.why };
    return out;
  }
  await P.until(() => G.done, 3600000);
  if (!G.done) { out.err.push('the world never finished behind the garage (step ' + G.step + ')'); return out; }
  out.gfLog = G.log.map(r => r[0] + ' ' + r[1] + ' ms +' + r[4]);
  // Go: the roll-out, then a few flight frames
  const trips = () => W.FLYDIY_TRIPS || [], n0 = trips().length;
  W.document.getElementById('bGo').click();
  const went = await P.until(() => { const L = trips(), t = L[L.length - 1]; return L.length > n0 && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'; }, 900000);
  if (!went) out.err.push('Go did not roll out');
  await P.until(() => false, 3000);
  // THE GROUND'S MATERIALS: the family (groundFamily: rings, fine tiles, far terrain, the patch's clones), the warm lists', the runways' table
  const THREE = W.THREE, scene = W.WORLD && W.WORLD.scene, mats = new Set();
  let pave = null; try { pave = W.PAVEMENT && W.PAVEMENT.warmMesh ? W.PAVEMENT.warmMesh(THREE).material : null; } catch (e) {}
  if (pave) mats.add(pave);
  const warmNames = [];
  for (const f of [W.WORLD && W.WORLD.ground && W.WORLD.ground.warm, W.WORLD && W.WORLD.premises && W.WORLD.premises.patchWarm]) {
    if (typeof f !== 'function') continue; try { for (const e of f() || []) { mats.add(e.material); warmNames.push(e.name); } } catch (e) { out.err.push('warm list: ' + (e && e.message)); } }
  const isGround = m => !!m && (!!m.groundFamily || mats.has(m));
  const drawn = new Map(), held = new Map(); let unkeyed = 0;
  const visibleUp = o => { for (let p = o; p; p = p.parent) if (p.visible === false) return false; return true; };
  if (scene) scene.traverse(o => { if (!o.isMesh || !o.material) return;
    for (const m of (Array.isArray(o.material) ? o.material : [o.material])) { if (!isGround(m)) continue; mats.add(m);
      if (!visibleUp(o)) continue;
      const pp = RD.properties.get(m), cp = pp && pp.currentProgram;
      if (!cp) { unkeyed++; continue; }
      const name = m.customProgramCacheKey ? String(m.customProgramCacheKey()).slice(0, 48) : m.type;
      drawn.set(cp.cacheKey, name); } });
  for (const m of mats) { const pp = RD.properties.get(m); if (pp && pp.programs) for (const k of pp.programs.keys()) held.set(k, m.customProgramCacheKey ? String(m.customProgramCacheKey()).slice(0, 48) : m.type); }
  const row = k => Object.assign({ key: sha(k), name: drawn.get(k) || held.get(k) }, stamp.get(k) || { step: '(not in the census)' });
  out.drawn = [...drawn.keys()].map(row);
  out.held = [...held.keys()].map(row);
  out.unkeyed = unkeyed;
  out.ground = { auto: LAB.ground.auto, why: LAB.ground.why, n: LAB.ground.n, at: LAB.ground.at, same: LAB.ground.same, sig: LAB.ground.sig, sigCompile: LAB.ground.sigCompile,
    warm: (LAB.ground.warm || []).map(w => w[0]), err: LAB.ground.err };
  out.pave = { handed: LAB.pave.handed, sig: LAB.pave.sig, sigCompile: LAB.pave.sigCompile, err: LAB.pave.err };
  out.warmNames = warmNames;
  out.programs = stamp.size;
  out.pageErrors = (P.errors || []).slice(0, 5).map(String);
  return out;
}

// ---- THE VERDICT ---------------------------------------------------------------------------------------------------------
function runChild(mode) {
  const r = spawnSync(process.execPath, ['--max-old-space-size=8192', __filename, '--child', mode], { encoding: 'utf8', maxBuffer: 1 << 28 });
  const lines = String(r.stdout || '').split('\n'), line = lines.find(l => l.startsWith('RESULT '));
  if (!line) { console.log('  (' + mode + ' ended with exit ' + r.status + ', signal ' + r.signal + ')\n' + String(r.stdout || '').slice(-2000) + String(r.stderr || '').slice(-2000)); return null; }
  return JSON.parse(line.slice(7));
}
function main() {
  let bad = 0;
  const ok = (c, s) => { console.log((c ? '  ok   ' : '  FAIL ') + s); if (!c) bad++; return !!c; };
  console.log('GATE GROUNDPRELINK');
  const res = {};
  for (const m of Object.keys(RUNS)) { if (ONLY && ONLY !== m) continue; const t0 = Date.now(); res[m] = runChild(m); console.log('-- ' + m + ' (' + Math.round((Date.now() - t0) / 1000) + ' s)'); }
  // 1 + 3: one page's rows (on: must pass; off: the mutant, 1b must fail)
  const early = R => R.drawn.filter(d => d.step !== 'world');
  for (const g of ['far1', 'v2c']) {
    const on = res[g + '-on'], off = res[g + '-off'];
    if (on !== undefined) {
      if (!ok(!!on && !on.err.length, g + ': the page ran (prelink on)' + (on && on.err.length ? ': ' + on.err.join('; ') : ''))) continue;
      console.log('     garage first: ' + on.gfLog.join(' | '));
      for (const d of on.drawn) console.log('     drawn ' + d.name + ' [' + d.key + '] made in ' + d.step + ' at ' + d.t + ' ms, ' + d.len + ' chars');
      ok(on.gfx === g, '1a ' + g + ': the ground step is the preset\'s (' + on.gfx + ')');
      ok(on.ground.auto === true, '1a ' + g + ': the prelink is on by default under garage first by day (' + on.ground.why + ')');
      ok(on.pave.handed && on.ground.n >= 4 && on.ground.warm.includes('premises-patch'), '1a ' + g + ': the runways\' stand-in and the ground\'s handed (runways ' + on.pave.handed + '; ' + on.ground.n + ' ground materials at ' + Object.keys(on.ground.at).join(', ') + '; the warm lists\' ' + on.ground.warm.join(', ') + ')');
      ok(on.drawn.length >= 3, '1b ' + g + ': the flight draws ground programs (' + on.drawn.length + ', ' + on.unkeyed + ' ground meshes never keyed)');
      ok(early(on).length === 0, '1b ' + g + ': every ground program the flight draws was handed to the driver in the \'world\' step' + (early(on).length ? ' - NOT: ' + early(on).map(d => d.name + ' in ' + d.step).join(', ') : ''));
      ok(on.ground.same === true && on.ground.sig && on.ground.sig === on.ground.sigCompile && on.pave.sig === on.pave.sigCompile,
        '1d ' + g + ': the hand-over\'s keys and light set are worldCompile\'s (same ' + on.ground.same + '; ground ' + on.ground.sig + ' / ' + on.ground.sigCompile + '; runways ' + on.pave.sig + ' / ' + on.pave.sigCompile + ')');
    }
    if (off !== undefined) {
      if (!ok(!!off && !off.err.length, g + ': the page ran (?groundprelink=0)' + (off && off.err.length ? ': ' + off.err.join('; ') : ''))) continue;
      ok(off.ground.auto === false && !off.pave.handed && off.ground.n === 0, '3 ' + g + ' ?groundprelink=0: nothing handed early (' + off.ground.why + ')');
      ok(early(off).length > 0, '3 ' + g + ' SELFTEST: the same row on today\'s order goes red (' + early(off).map(d => d.name + ' in ' + d.step).join(', ') + ')');
    }
    if (on && off && !on.err.length && !off.err.length) {
      const A = new Map(on.drawn.map(d => [d.key, d])), B = new Map(off.drawn.map(d => [d.key, d]));
      const onlyA = [...A.keys()].filter(k => !B.has(k)), onlyB = [...B.keys()].filter(k => !A.has(k)), text = [...A.keys()].filter(k => B.has(k) && A.get(k).text !== B.get(k).text);
      ok(!onlyA.length && !onlyB.length && !text.length, '2 ' + g + ': the same ground programs drawn as today, keys and texts (' + A.size + ' / ' + B.size
        + (onlyA.length ? '; only with the prelink: ' + onlyA.map(k => A.get(k).name).join(', ') : '') + (onlyB.length ? '; only today: ' + onlyB.map(k => B.get(k).name).join(', ') : '')
        + (text.length ? '; TEXT DIFFERS: ' + text.map(k => A.get(k).name).join(', ') : '') + ')');
      // 1c: nothing else linked - every program the ground's materials hold with the prelink, they hold on today's order too
      const HB = new Set(off.held.map(h => h.key)), waste = on.held.filter(h => !HB.has(h.key));
      ok(waste.length === 0, '1c ' + g + ': no wasted ground link (' + on.held.length + ' programs held by the ground\'s materials, ' + off.held.length + ' today' + (waste.length ? '; ONLY WITH THE PRELINK: ' + waste.map(h => h.name + ' made in ' + h.step).join(', ') : '') + ')');
    }
  }
  if (res.night !== undefined) {
    const N = res.night;
    if (ok(!!N && !N.err.length && !!N.night, '4 night: the page ran to the \'water\' yield' + (N && N.err.length ? ': ' + N.err.join('; ') : '')))
      ok(N.night.auto === false && /night/.test(N.night.why || '') && !N.night.pave && N.night.n === 0, '4 night: no hand-over (' + N.night.why + '; runways ' + N.night.pave + ', ground stand-ins ' + N.night.n + ')');
  }
  console.log('GATE GROUNDPRELINK: ' + (bad ? 'FAIL' : 'PASS'));
  process.exit(bad ? 1 : 0);
}

if (MODE) child(MODE).then(o => { console.log('RESULT ' + JSON.stringify(o)); process.exit(0); }, e => { console.log('RESULT ' + JSON.stringify({ mode: MODE, err: ['threw: ' + String(e && e.stack || e).slice(0, 800)] })); process.exit(1); });
else main();
