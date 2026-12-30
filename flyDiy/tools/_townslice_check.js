#!/usr/bin/env node
// _townslice_check.js - GATE TOWNSLICE (WS-857, SMOOTH-BRUTUS-5 row 6, A0 30 Dec: the far town): THE TOWN'S LATE PART CUT
// FINER IS THE TOWN'S LATE PART.
//
// With the town on, Metlakatla's patch blocks, roads and aprons wait (G2063) until the eye nears it; render_world's geoStep
// then drives render_premises' geoLaterSteps 3 ms a frame - but checked only between steps, and a step was a whole road
// (its ribbon, its rail, its line) or a block's level: 20-90 ms pictures on the climb out of HOME. WS-857 starts the slice's
// clock (premises.geoWait(true, ms)) and the long pieces ask it at their own guards (geoDue: between a ribbon's stations,
// round its border, between the rail's stations, between chunks of the normals and of a level) - the same calls in the same
// order, more yields between them. Two page processes in node (tools/_page_node.js, the house worker on a thread), each
// booted to the garage with ?town=1 and the geometry's arrays kept, the town still owed (the garage never drives it):
//   today   ?townslice=0: the late part stepped as render_world steps it (geoWait(true, 3) before every step)
//   sliced  the default: geoWait(true, 1e-6) before every step - the slice always spent, every guard yields: the MOST
//           steps a slice can ask for
// each run to its end (premises.geoPending() false), the ground sunk under it (WORLD.refreshGround), every step timed.
// CHECKS: both children had the town owed and built it, with no page error but the no-GL bake verdicts ("impostor bake: X
// sheet EMPTY" - the node page has no GL, every sheet reads back empty) and the SAME list of those in both; the sliced child's clock asked (townSlice().yields > 0) and its
// ribbons yielded ('roads: its ribbon'); every patch, road, apron, rail, pole and far-terrain mesh hashes the same in both
// (bytes, order-free); and THE LONGEST STEP: the sliced child's longest road step and longest patch step are at most half
// today's (node ms, the two children on one machine one after the other). The control is live: ?townslice=0 on the sliced
// side (TOWNSLICE_CONTROL=1) gives today's steps - the longest-step checks go red; a page error that is no bake verdict
// raised on the sliced side (TOWNSLICE_CONTROL=err) - row 1 goes red.
// 5. THE GUARD (WS-857, A0 30 Dec): render_world turns the slice's clock off when (d - 2500) / closing speed < 20 s (a fast
// plane flown straight in would meet the 2500 m edge with work left: the rest in one picture). Approaches at 37 / 75 / 123 /
// 250 m/s from 7 km, a sample a frame: the cut where 20 s are left (within half a second); parked or flying away, never.
// Control: ?townguard=0 on the sliced side (TOWNSLICE_CONTROL=guard) - row 5 goes red.
// REPORT (node ms, never ratcheted): each child's steps, sum, longest, the ten longest with their labels - what is left.
//   node tools/_townslice_check.js                       the two children, the verdict (~5 min)
//   node tools/_townslice_check.js --child today|sliced <out.json>
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const { spawnSync } = require('child_process');
const argv = process.argv.slice(2);
const now = () => Number(process.hrtime.bigint()) / 1e6;
const sha = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);

async function child(side, out) {
  const { openPage } = require('./_page_node.js');
  // THE BOOT UNDER A HOST, AS THE BROWSER'S: the game builds its world with the loading host's budget armed (app.js garage
  // first: window.FLYDIY_WORLD_BUDGET, deleted when the world is in) and under it the cones' sheets are never baked
  // (render_world noConeSheet, IMP-SHARE / WS-171) - the node page has no host, baked them with no GL, and read the sheets back
  // EMPTY (page errors). Here the same: a host whose budget never runs out (no build step yields more than without one),
  // armed before the scripts run, deleted once the garage is up - the town's late part then runs as in flight (no host)
  const hooks = { afterScript(n, P) { const W = P.win;
    if (!W.__tslHost && !W.FLYDIY_WORLD_BUDGET) { W.__tslHost = true; W.FLYDIY_WORLD_BUDGET = { left: () => 1e9 }; }
    if (typeof W.GPU_ONLY_GEO === 'function' && !W.GPU_ONLY_GEO.__keep) { W.GPU_ONLY_GEO = function () {}; W.GPU_ONLY_GEO.__keep = true; } } };   // the arrays kept for the digest
  // the controls (the sliced side only): TOWNSLICE_CONTROL=1 - ?townslice=0 (today's steps: the longest-step checks go red);
  // TOWNSLICE_CONTROL=err - a page error that is no bake verdict, raised after the boot (row 1 goes red)
  // TOWNSLICE_CONTROL=guard - ?townguard=0 on the sliced side (the WS-857 guard off: row 5 goes red)
  const CTL = side === 'sliced' ? (process.env.TOWNSLICE_CONTROL || '') : '', control = CTL === 'err' || CTL === 'guard' ? CTL : !!CTL;
  const query = 'town=1' + (side === 'today' || control === true ? '&townslice=0' : '') + (control === 'guard' ? '&townguard=0' : '');
  const P = await openPage({ quiet: true, hooks, query, workers: /house_worker\.js/, idb: fs.mkdtempSync(path.join(os.tmpdir(), 'tsl-idb-')), workerWaitMs: 900000 });
  const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 3600000);
  try { delete W.FLYDIY_WORLD_BUDGET; } catch (e) { W.FLYDIY_WORLD_BUDGET = null; }   // (the host gone, as app.js's end())
  await P.frames(2);
  if (control === 'err') P.errors.push('TOWNSLICE control: a page error that is not a bake verdict');
  const R = W.WORLD && W.WORLD.premises, res = { side, query, control };
  res.owed = !!(R && R.geoPending && R.geoPending());
  if (!res.owed) { res.why = !R ? 'no premises renderer' : !R.geoPending ? 'no geoPending' : 'the town was not owed at the garage (?town=1 did not defer it)';
    fs.writeFileSync(out, JSON.stringify(res)); process.exit(0); }
  // ---- the WS-857 guard (render_world geoGuard, a fresh one per approach): straight at the town from 7 km at 30 frames a
  // second (a sample a frame), the distance where the slice's clock first goes off (geoStep then geoWait(true, 0): geoDue
  // asks nothing - today's step sizes); 0 and -60 m/s: parked and flying away, never off
  res.guard = !W.WORLD.townGuard ? null : [37, 75, 123, 250, 0, -60].map(v => {
    const g = W.WORLD.townGuard(); let d = 7000, t = 1000, first = null;
    for (let i = 0; i < 30 * 300 && d > 2500; i++) { if (g(d, t) && first === null) first = +d.toFixed(1); d -= v / 30; t += 1000 / 30; if (v <= 0 && i > 30 * 60) break; }
    return { v, first, cuts: g.state.cuts };
  });
  // ---- the late part, stepped (as render_world's geoStep: geoWait before, geoWaiting after; here a slice a step)
  const MS = side === 'today' ? 3 : 1e-6, steps = [];
  const g = R.geoLaterSteps(); let label = 'start', bb = null, n = 0;
  for (;;) {
    R.geoWait(true, MS);
    const t = now(), r = g.next(), d = now() - t;
    if (R.geoWaiting) R.geoWaiting();
    steps.push([+d.toFixed(3), label]);
    if (r.done) { bb = r.value; break; }
    label = String(r.value);
    if (++n > 5e6) throw new Error('the late part did not end in 5e6 steps');
  }
  R.geoWait(false, 0);
  res.done = !R.geoPending(); res.townGeo = R.stats && R.stats.townGeo ? { blocks: R.stats.townGeo.blocks } : null;
  res.slice = R.townSlice ? R.townSlice() : null;
  if (bb && W.WORLD.refreshGround) W.WORLD.refreshGround(bb);
  res.bb = bb;
  // ---- the families' digests (as GATE COMPSTEPS: every mesh's name, attributes and index, order-free)
  const census = {}, seen = new Set();
  const fam = o => { const nm = o.name || ''; if (o.userData && o.userData.farTerrain) return 'far terrain'; const m = /^(premises:patch|pavement|road|pave|rail|poles|line|power|townkit|town:far)/.exec(nm); return m ? m[1] : null; };
  W.WORLD.scene.traverse(o => { if (!(o.isMesh || o.isLine || o.isPoints) || !o.geometry || seen.has(o.geometry)) return; const f = fam(o); if (!f) return; seen.add(o.geometry);
    const gg = o.geometry, e = census[f] || (census[f] = { meshes: 0, verts: 0, tris: 0, parts: [] }); e.meshes++;
    const h = crypto.createHash('sha256'); h.update(o.name || '');
    o.updateMatrixWorld(true); h.update(Buffer.from(new Float64Array(o.matrixWorld.elements).buffer));
    for (const k of Object.keys(gg.attributes).sort()) { const a = gg.attributes[k].array; if (!a || !a.buffer) { h.update(k + ':freed'); continue; } h.update(k); h.update(Buffer.from(a.buffer, a.byteOffset, a.byteLength)); }
    const pa = gg.attributes.position; if (pa) { e.verts += pa.count; e.tris += gg.index ? gg.index.count / 3 : pa.count / 3; }
    if (gg.index && gg.index.array) { const a = gg.index.array; h.update(Buffer.from(a.buffer, a.byteOffset, a.byteLength)); }
    e.parts.push(h.digest('hex').slice(0, 16)); });
  for (const k of Object.keys(census)) { const e = census[k]; e.digest = sha(e.parts.sort().join(',')); delete e.parts; e.tris = Math.round(e.tris); }
  res.census = census; res.steps = steps;
  res.errors = (P.errors || []).map(String);   // (all of them: row 1 compares the two children's bake verdicts, every other error red)
  res.warns = (P.logs || []).filter(l => /premises: the town|town geometry|Cannot read|TypeError/i.test(String(l))).slice(0, 6).map(String);
  fs.writeFileSync(out, JSON.stringify(res));
  process.exit(0);
}

// a step's family by the label that opened it ('x: the y' - a setup, a swap, the far merges: the rest, reported, never checked)
// THE NODE PAGE HAS NO GL: every impostor sheet it bakes reads back empty (render_world's verdict, console.error). Those are
// not ignored - both children must raise the SAME list (names, verdicts, count, printed) - and any other page error is red
const IMPV = /^impostor bake: (.+) sheet (EMPTY|BLACK) \(drawn [0-9.]+ %, mean byte [0-9.]+\)( - retry [0-9]+)?$/;
const fam = l => /: the /.test(l) ? 'other' : /^roads/.test(l) ? 'road' : /^patch/.test(l) ? 'patch' : /^(paved|pavement)/.test(l) ? 'pave' : 'other';
function summary(S) {
  const st = S.steps || [], sum = st.reduce((a, s) => a + s[0], 0), top = st.slice().sort((a, b) => b[0] - a[0]);
  const maxOf = f => st.reduce((m, s) => (fam(s[1]) === f && s[0] > m ? s[0] : m), 0);
  const by = {}; for (const [ms, l] of st) { const k = l.replace(/[0-9]+/g, '#'); const e = by[k] || (by[k] = { n: 0, ms: 0, max: 0 }); e.n++; e.ms += ms; if (ms > e.max) e.max = ms; }
  return { n: st.length, sum, max: top.length ? top[0][0] : 0, road: maxOf('road'), patch: maxOf('patch'), pave: maxOf('pave'), other: maxOf('other'), top: top.slice(0, 10), by,
    over: t => st.filter(s => s[0] > t).length };
}

(async () => {
  if (argv.includes('--child')) return child(argv[argv.indexOf('--child') + 1], argv[argv.indexOf('--child') + 2]);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'townslice-')), R = {}, bad = [];
  for (const side of ['today', 'sliced']) {
    const f = path.join(dir, side + '.json'), t0 = Date.now();
    const r = spawnSync(process.execPath, ['--max-old-space-size=6144', __filename, '--child', side, f], { stdio: ['ignore', 'inherit', 'pipe'], maxBuffer: 1 << 28 });
    if (r.status || !fs.existsSync(f)) { console.log('  FAIL the ' + side + ' child: exit ' + r.status + ' ' + String(r.stderr).slice(-1500)); console.log('GATE TOWNSLICE: FAIL'); process.exit(1); }
    R[side] = JSON.parse(fs.readFileSync(f, 'utf8')); R[side].wallS = Math.round((Date.now() - t0) / 1000);
  }
  const A = R.today, B = R.sliced;
  console.log('GATE TOWNSLICE - the town\'s late part (G2063) stepped as today (' + A.query + ') and in the most steps a slice can ask for (' + B.query + ')' + (B.control === 'err' ? ' - THE CONTROL: a page error raised on the sliced side (TOWNSLICE_CONTROL=err)' : B.control ? ' - THE CONTROL: the sliced side with ?townslice=0 (TOWNSLICE_CONTROL)' : '') + '; children ' + A.wallS + ' s / ' + B.wallS + ' s');
  // ---- 1. the town was owed and built, both sides
  for (const S of [A, B]) {
    if (!S.owed) { bad.push(S.side + ': ' + S.why); continue; }
    console.log('1. ' + S.side + ': the town owed at the garage, built in ' + S.steps.length + ' steps - ' + (S.done ? 'done' : 'NOT DONE') + ' (blocks ' + (S.townGeo ? S.townGeo.blocks : '-') + ', ground box ' + JSON.stringify(S.bb) + ')');
    if (!S.done) bad.push(S.side + ': the late part ended with the town still owed');
    const other = (S.errors || []).filter(e => !IMPV.test(e));
    if (other.length) bad.push(S.side + ': page errors (not a bake verdict): ' + other.slice(0, 3).join(' | ').slice(0, 400));
    if (S.warns && S.warns.length) bad.push(S.side + ': the page warned: ' + S.warns.slice(0, 3).join(' | ').slice(0, 400));
  }
  { const imp = S => (S.errors || []).filter(e => IMPV.test(e)).sort(), ia = imp(A), ib = imp(B);
    console.log('1. the no-GL bake verdicts: today ' + ia.length + ', sliced ' + ib.length + (ia.join('|') === ib.join('|') ? ' - the same list' : ' - DIFFER') + ' (' + [...new Set(ib.map(e => e.replace(/^impostor bake: /, '').replace(/ \(drawn.*$/, '')))].join(', ') + ')');
    if (ia.join('|') !== ib.join('|')) bad.push('the two children raised different bake verdicts: ' + ia.length + ' / ' + ib.length); }
  if (bad.length) { for (const b of bad) console.log('  FAIL ' + b); console.log('GATE TOWNSLICE: FAIL'); process.exit(1); }
  const SA = summary(A), SB = summary(B);
  // ---- 2. the sliced side's clock asked, its ribbons yielded
  { const y = B.slice ? B.slice.yields : 0, rib = B.steps.filter(s => s[1] === 'roads: its ribbon').length, lev = B.steps.filter(s => s[1] === 'patch level').length;
    console.log('2. the slice\'s clock: today ' + (A.slice ? A.slice.yields : '-') + ' yields asked, sliced ' + y + ' (switch ' + (B.slice ? (B.slice.on ? 'on' : 'off') : '-') + '); sliced steps after a ribbon\'s yield ' + rib + ', patch levels ' + lev);
    if (!(y > 0)) bad.push('the sliced side\'s clock never asked (townSlice().yields ' + y + '): nothing was cut');
    if (!(rib > 0)) bad.push('no ribbon yielded (\'roads: its ribbon\'): the roads were not cut');
    if (A.slice && A.slice.yields) bad.push('today\'s side (?townslice=0) yielded on the clock ' + A.slice.yields + ' times: the switch does not hold'); }
  // ---- 3. the same bytes
  { const fams = [...new Set([...Object.keys(A.census || {}), ...Object.keys(B.census || {})])].sort(), diff = [];
    for (const k of fams) { const a = A.census[k], b = B.census[k];
      const same = a && b && a.digest === b.digest && a.meshes === b.meshes && a.verts === b.verts && a.tris === b.tris;
      if (!same) diff.push(k + ' (' + (a ? a.meshes + ' meshes ' + a.verts + ' v ' + a.digest : 'none') + ' / ' + (b ? b.meshes + ' meshes ' + b.verts + ' v ' + b.digest : 'none') + ')'); }
    console.log('3. the families: ' + fams.map(k => k + ' ' + (B.census[k] ? B.census[k].meshes + ' meshes, ' + B.census[k].verts + ' v' : '-')).join(' | ') + (diff.length ? ' - DIFFER: ' + diff.join('; ') : ' - the same bytes'));
    for (const k of ['premises:patch', 'road', 'pave']) if (!(B.census[k] && B.census[k].verts > 0)) bad.push('no ' + k + ' geometry was built: the gate compared nothing');
    if (diff.length) bad.push('the meshes differ: ' + diff.join('; ').slice(0, 600)); }
  // ---- 4. the longest step
  { const f = x => x.toFixed(1);
    console.log('4. the longest step (node ms): road ' + f(SA.road) + ' -> ' + f(SB.road) + ', patch ' + f(SA.patch) + ' -> ' + f(SB.patch) + ', aprons ' + f(SA.pave) + ' -> ' + f(SB.pave) + ', the rest ' + f(SA.other) + ' -> ' + f(SB.other) + '; overall ' + f(SA.max) + ' -> ' + f(SB.max));
    if (!(SB.road <= 0.5 * SA.road)) bad.push('the longest road step was not halved: ' + f(SA.road) + ' -> ' + f(SB.road) + ' ms');
    if (!(SB.patch <= 0.5 * SA.patch)) bad.push('the longest patch step was not halved: ' + f(SA.patch) + ' -> ' + f(SB.patch) + ' ms'); }
  // ---- 5. the WS-857 guard: straight in at v m/s, the slice's clock off where 20 s are left to the 2500 m edge (7000 m and
  // above: from the first speed sample) - within half a second of flight; parked or flying away, never
  { const G = B.guard;
    if (!G) bad.push('no WORLD.townGuard: the WS-857 guard is not in the build');
    else {
      console.log('5. the guard (sliced side' + (B.control === 'guard' ? ', ?townguard=0' : '') + '): the slice off at ' + G.map(x => x.v + ' m/s ' + (x.first === null ? 'never' : x.first + ' m')).join(', '));
      for (const x of G) {
        const want = x.v > 0 ? Math.min(7000, 2500 + 20 * x.v) : null;
        if (want === null) { if (x.first !== null) bad.push('the guard cut at ' + x.v + ' m/s (parked or flying away) at ' + x.first + ' m'); continue; }
        if (x.first === null) bad.push('the guard never cut at ' + x.v + ' m/s straight in: the rest would come at 2500 m at once');
        else if (Math.abs(x.first - want) > 0.5 * x.v + 1) bad.push('the guard cut at ' + x.v + ' m/s at ' + x.first + ' m, not at ' + want + ' m (20 s from the edge)');
      }
    } }
  // ---- REPORT
  for (const [nm, S] of [['today', SA], ['sliced', SB]]) {
    console.log('REPORT ' + nm + ': ' + S.n + ' steps, ' + Math.round(S.sum) + ' ms in all, over 4 / 8 / 16 / 33 ms: ' + [4, 8, 16, 33].map(t => S.over(t)).join(' / ') + '; the ten longest: ' + S.top.map(s => s[0].toFixed(1) + ' ' + s[1]).join(' | '));
    console.log('   by label (n, sum, longest): ' + Object.keys(S.by).sort((p, q) => S.by[q].max - S.by[p].max).slice(0, 14).map(l => l + ' ' + S.by[l].n + ' / ' + Math.round(S.by[l].ms) + ' / ' + S.by[l].max.toFixed(1)).join(' | '));
  }
  for (const b of bad) console.log('  FAIL ' + b);
  console.log('GATE TOWNSLICE: ' + (bad.length ? 'FAIL' : 'PASS'));
  process.exit(bad.length ? 1 : 0);
})().catch(e => { console.log('  FAIL ' + (e && e.stack || e)); console.log('GATE TOWNSLICE: FAIL'); process.exit(1); });
