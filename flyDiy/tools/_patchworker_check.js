#!/usr/bin/env node
// _patchworker_check.js - GATE PATCHWORKER (PERF-WORLDBUILD, 22 Nov 2026): THE PATCH SAMPLED FROM THE HOUSE WORKER'S ANSWERS IS
// THE PATCH THE PAGE SAMPLED ITSELF, BYTE FOR BYTE.
//
// With ?patchw=1 render_premises.js asks the house worker, for every 2 m vertex of the premises' patch, the three things it
// asked the core itself (the ground's build read, the pavement at the point with and without the side's reach) and applies
// its own laws to the answers (patchFieldsAsk / PATCHF). Two page processes in node (tools/_page_node.js, the house worker
// on a thread), each booted through the ONE LOADING to the garage with the geometry's arrays kept:
//   inline   the default: the page asks the core
//   worker   ?patchw=1 (&patchearly=0: the house worker asked as the patch begins)
//   early    ?patchw=1&patchearly=1&patchwn=2 (WS-629 PATCH-EARLY, 25 Dec: the same questions asked at Go of two patch hands -
//            house_worker.js PATCH_HANDS - and taken by the patch only when they answer its very question)
// CHECKS: the worker child read EVERY chunk of the patch from the worker (none sampled on the page, no miss); for each
// family the world step builds - the patch (every level of every block), the strips, the roads, the paved polygons, the
// guardrails, the poles, the far terrain - the same meshes, vertices, triangles and DIGEST (every attribute's and index's
// bytes). The early child: every chunk read from the hands (none from the house worker, none on the page), both hands
// answering, gone once read; the same digests. NEG (render_premises earlyWhy, the very test earlyTake applies): the early
// answers refused for a moved wear, another record object, another chunk list, another grid, another sink, another reach.
// REPORT: the hands' memory, MB a hand (the thread's heap and its array buffers, node's worker threads), their init,
// composition and patch ms. REPORT (never ratcheted): the world step's main-thread seconds by family on both sides, the worker's own ms.
//   node tools/_patchworker_check.js                      the two children, the verdict (~4 min)
//   node tools/_patchworker_check.js --child inline|worker|early <out.json>
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const { spawnSync } = require('child_process');
const argv = process.argv.slice(2);
const now = () => Number(process.hrtime.bigint()) / 1e6;
const FAMILY = { 'patch ground': 'patch', 'patch ground: its fields': 'patch', 'patch block': 'patch', 'ground under the premises': 'patch', materials: 'patch', strips: 'strips', roads: 'roads', paved: 'paved' };
const famOf = label => FAMILY[label] || (/^strip /.test(label) ? 'strips' : /^pavement:/.test(label) ? 'roads' : 'other');

async function child(side, out) {
  const { openPage } = require('./_page_node.js');
  const T = {}, MEM = { heap: 0, buffers: 0, strips: 0 };
  const sample = strips => { const m = process.memoryUsage(); if (m.heapUsed > MEM.heap) MEM.heap = m.heapUsed; if (m.arrayBuffers > MEM.buffers) MEM.buffers = m.arrayBuffers; if (strips && m.heapUsed > MEM.strips) MEM.strips = m.heapUsed; };
  const hooks = { afterScript(n, P) { const W = P.win;
    if (typeof W.GPU_ONLY_GEO === 'function' && !W.GPU_ONLY_GEO.__keep) { W.GPU_ONLY_GEO = function () {}; W.GPU_ONLY_GEO.__keep = true; }   // the arrays kept for the digest
    const orig = W.buildWorldSceneSteps; if (typeof orig !== 'function' || orig.__px) return;
    const wrapped = function () { const g = orig.apply(this, arguments); let label = 'setup', k = 0;
      return { next(v) { const t = now(), r = g.next(v), f = famOf(String(label)); T[f] = (T[f] || 0) + now() - t;
          if (!(k++ & 7) || f === 'strips') sample(f === 'strips');
          if (!r.done && r.value !== undefined) label = r.value; return r; },
        return(v) { return g.return ? g.return(v) : { done: true, value: v }; }, throw(e) { return g.throw(e); }, [Symbol.iterator]() { return this; } }; };
    wrapped.__px = true; W.buildWorldSceneSteps = wrapped; } };
  const P = await openPage({ quiet: true, hooks, query: side === 'worker' ? 'patchw=1&roadw=1&patchearly=0' : side === 'early' ? 'patchw=1&roadw=1&patchearly=1&patchwn=2' : '', workers: /house_worker\.js/, idb: fs.mkdtempSync(path.join(os.tmpdir(), 'pw-idb-')), workerWaitMs: 900000 });
  const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 3600000);
  const census = {}, seen = new Set();
  const fam = o => { const n = o.name || ''; if (o.userData && o.userData.farTerrain) return 'far terrain'; const m = /^(premises:patch|pavement|road|pave|rail|poles)/.exec(n); return m ? m[1] : null; };
  W.WORLD.scene.traverse(o => { if (!(o.isMesh || o.isLine || o.isPoints) || !o.geometry || seen.has(o.geometry)) return; const f = fam(o); if (!f) return; seen.add(o.geometry);
    const g = o.geometry, e = census[f] || (census[f] = { meshes: 0, verts: 0, tris: 0, bytes: 0, parts: [] }); e.meshes++;
    const h = crypto.createHash('sha256'); h.update(o.name || '');
    for (const k of Object.keys(g.attributes).sort()) { const a = g.attributes[k].array; if (!a || !a.buffer) { h.update(k + ':freed'); continue; } e.bytes += a.byteLength; h.update(k); h.update(Buffer.from(a.buffer, a.byteOffset, a.byteLength)); }
    const pa = g.attributes.position; if (pa) { e.verts += pa.count; e.tris += g.index ? g.index.count / 3 : pa.count / 3; }
    if (g.index && g.index.array) { const a = g.index.array; e.bytes += a.byteLength; h.update(Buffer.from(a.buffer, a.byteOffset, a.byteLength)); }
    e.parts.push(h.digest('hex').slice(0, 16)); });
  for (const k of Object.keys(census)) { const e = census[k]; e.digest = crypto.createHash('sha256').update(e.parts.sort().join(',')).digest('hex').slice(0, 16); delete e.parts; e.tris = Math.round(e.tris); }
  let stats = null; try { const w = W.FLIGHT_PROBE.world(), O = w.premises && w.premises.overlay; stats = O && O.pavePolyStats ? O.pavePolyStats() : null; } catch (e) { stats = null; }
  const MB = v => Math.round(v / 1048576);
  const MM = (() => { try { const m = W.WORLD.premises.materialMap(); return { sum: m.sum(), on: m.on, n: m.n, slots: m.slots, bounds: m.bounds }; } catch (e) { return { err: String(e && e.message) }; } })();
  // (WS-629) the early ask's own record, the hands', and the NEG: earlyWhy - the test the patch applies - on moved questions
  const RPm = W.RENDER_PREMISES, early = RPm && RPm.earlyState ? RPm.earlyState() : null, hands = W.PATCH_HANDS ? W.PATCH_HANDS.stats() : null;
  let neg = null;
  if (RPm && RPm.earlyWhy) { const r0 = {}, E = { rec0: r0, list: ['0,0', '1,0'], RES: 2, n: 32, sink: true, sideR1: 3, wearKey: '{"a":1}' }, Q = o => Object.assign({}, E, o);
    neg = { same: RPm.earlyWhy(E, Q({})), wear: RPm.earlyWhy(E, Q({ wearKey: '{"a":2}' })), record: RPm.earlyWhy(E, Q({ rec0: {} })), chunks: RPm.earlyWhy(E, Q({ list: ['0,0', '2,0'] })),
      fewer: RPm.earlyWhy(E, Q({ list: ['0,0'] })), grid: RPm.earlyWhy(E, Q({ RES: 4, n: 16 })), sink: RPm.earlyWhy(E, Q({ sink: false })), reach: RPm.earlyWhy(E, Q({ sideR1: 2 })), none: RPm.earlyWhy(null, E) }; }
  fs.writeFileSync(out, JSON.stringify({ side, early, hands, neg, build: W.FLYDIY_BUILD, matmap: MM, patchw: W.FLYDIY_PATCHW ? Object.assign({}, W.FLYDIY_PATCHW) : null, roadw: W.FLYDIY_ROADW ? Object.assign({}, W.FLYDIY_ROADW, { jobs: undefined }) : null, hw: W.HOUSE_WORKER && W.HOUSE_WORKER.stats ? W.HOUSE_WORKER.stats() : null, warns: (P.logs || []).filter(l => /house worker|patch/i.test(String(l)) && /^warn/.test(String(l))).slice(0, 6), reuse: !!(W.PAVEMENT && W.PAVEMENT.REFINE && W.PAVEMENT.REFINE.reuseHeight), poly: stats, census,
    ms: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, Math.round(v)])), mem: { heapPeakMB: MB(MEM.heap), heapPeakStripsMB: MB(MEM.strips), buffersPeakMB: MB(MEM.buffers) } }));
  process.exit(0);
}

(async () => {
  if (argv.includes('--child')) return child(argv[argv.indexOf('--child') + 1], argv[argv.indexOf('--child') + 2]);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'patchworker-')), R = {}, bad = [];
  // ---- 0. THE WORKER'S QUEUE (fix A): units by what the page reads first. The worker's own body on a bare port, four asks
  // of an epoch it does not hold posted in one turn (every unit answers 'stale' at once: the ORDER of the answers is the
  // order the queue ran them). The unit already picked when the others arrive runs first; then the patch's batches, the
  // map, the road, the strip, and the strip marked late last.
  {
    const { houseWorkerBody } = require('../src/viewer/house_worker.js');
    const out = []; let h = null;
    houseWorkerBody({}, { on: f => { h = f; }, post: m => { if (m && m.miss) out.push(m.cmd + (m.b0 !== undefined ? ':' + m.b0 : m.seq !== undefined ? ':' + m.seq : '')); } });
    const all = [
      h({ cmd: 'strips', epoch: 7, jobs: [{ seq: 1, id: 'a' }, { seq: 2, id: 'b', late: true }, { seq: 3, id: 'c' }] }),
      h({ cmd: 'pave', epoch: 7, jobs: [{ seq: 4, kind: 'road', id: 'r' }] }),
      h({ cmd: 'matmap', epoch: 7, seq: 5 }),
      h({ cmd: 'patch', epoch: 7, seq: 6, n: 1, batch: 2, chunks: [[0, 0], [1, 0], [2, 0]] }) ];
    await Promise.all(all);
    const want = 'strip:1,patchf:0,patchf:2,matmapf:5,pavef:4,strip:3,strip:2';
    console.log('0. the worker\'s queue, four asks posted at once: ' + out.join(', '));
    if (out.join(',') !== want) bad.push('the worker\'s queue ran its units in another order than the page reads them (' + out.join(',') + ' for ' + want + ')');
  }
  for (const side of ['inline', 'worker', 'early']) {
    const f = path.join(dir, side + '.json');
    const r = spawnSync(process.execPath, ['--max-old-space-size=6144', __filename, '--child', side, f], { stdio: ['ignore', 'inherit', 'pipe'], maxBuffer: 1 << 28 });
    if (r.status || !fs.existsSync(f)) { console.log('  FAIL the ' + side + ' child: exit ' + r.status + ' ' + String(r.stderr).slice(-1200)); console.log('GATE PATCHWORKER: FAIL'); process.exit(1); }
    R[side] = JSON.parse(fs.readFileSync(f, 'utf8'));
  }
  const A = R.inline, B = R.worker;
  const PWs = B.patchw || {};
  console.log('GATE PATCHWORKER - build ' + B.build + '; the worker child: ' + JSON.stringify(PWs) + ' | the house worker ' + JSON.stringify({ patchChunks: B.hw && B.hw.patchChunks, patchMs: B.hw && B.hw.patchMs, kept: B.hw && B.hw.kept }));
  if (!(A.patchw && A.patchw.on === false)) bad.push('the inline child ran with the worker\'s fields');
  if (!(PWs.on === true && PWs.why === 'asked')) bad.push('the worker child did not ask the worker (' + PWs.why + ')');
  if (!(PWs.asked > 0 && PWs.used === PWs.asked && PWs.here === 0)) bad.push('not every chunk was read from the worker (' + PWs.used + ' of ' + PWs.asked + ', ' + PWs.here + ' sampled on the page)');
  if (!(B.hw && B.hw.kept === 0)) bad.push('the worker copied arrays instead of transferring them');
  const RWs = B.roadw || {};
  console.log('  the roads and the aprons (?roadw=1): ' + JSON.stringify(RWs) + ' | the worker ' + JSON.stringify({ paves: B.hw && B.hw.paves, paveMs: B.hw && B.hw.paveMs }));
  if (!(RWs.on === true && RWs.why === 'asked' && RWs.asked > 0)) bad.push('the roads and the aprons were not asked of the worker (' + RWs.why + ')');
  if (!(RWs.used === RWs.asked && RWs.here === 0 && RWs.missed === 0)) bad.push('not every road and apron stood from the worker (' + RWs.used + ' of ' + RWs.asked + ', ' + RWs.here + ' built on the page, ' + RWs.missed + ' missed)');
  if (A.roadw && A.roadw.used) bad.push('the inline child stood roads from the worker');
  console.log('  the material map (bytes hashed, slots, bounds): inline ' + JSON.stringify(A.matmap) + ' | worker ' + JSON.stringify(B.matmap) + ' (made ' + PWs.matmap + ', ' + PWs.matMs + ' ms in the worker)');
  if (!(A.matmap && B.matmap && A.matmap.sum !== undefined && JSON.stringify(A.matmap) === JSON.stringify(B.matmap))) bad.push('the material map differs between the two builds');
  if (PWs.matmap !== 'worker') bad.push('the material map was not rastered in the worker (' + PWs.matmap + ')');
  if (A.patchw && A.patchw.matmap !== 'here') bad.push('the inline child did not raster its map on the page (' + (A.patchw && A.patchw.matmap) + ')');
  if (B.warns && B.warns.length) bad.push('the page warned: ' + B.warns.join(' | '));
  // ---- WS-629 PATCH-EARLY: the early child
  const C = R.early, PWe = C.patchw || {}, EH = C.hands || {}, EE = PWe.early || {};
  console.log('  the early child (?patchearly=1&patchwn=2): ' + JSON.stringify(PWe) + ' | the ask ' + JSON.stringify(C.early ? { why: C.early.why, polls: C.early.polls, at: C.early.at, ms: C.early.ms } : null));
  console.log('  the hands: ' + JSON.stringify({ k: EH.k, ready: EH.ready, composed: EH.composed, fails: EH.fails, ended: EH.ended }));
  (EH.hands || []).forEach((h, i) => console.log('    hand ' + (i + 1) + ': init ' + h.initMs + ' ms, compose ' + h.composeMs + ' ms, patch ' + h.patchMs + ' ms over ' + h.chunks + ' chunks, memory ' + (h.mem ? h.mem.heapMB + ' MB heap (' + h.mem.heapTotalMB + ' MB held) + ' + h.mem.buffersMB + ' MB array buffers, ' + h.mem.externalMB + ' MB external' : 'not told') + (h.why ? ' - ' + h.why : '')));
  if (B.hw && B.hw.mem) console.log('    (the house worker beside them, the worker child: ' + JSON.stringify(B.hw.mem) + ')');
  if (!(PWe.on === true && PWe.why === 'early' && EE.why === 'taken')) bad.push('the early child\'s patch did not take the early answers (' + PWe.why + ', the ask: ' + EE.why + ')');
  if (!(PWe.asked > 0 && PWe.used === PWe.asked && PWe.here === 0)) bad.push('not every chunk was read from the hands (' + PWe.used + ' of ' + PWe.asked + ', ' + PWe.here + ' sampled on the page)');
  if (PWe.asked !== PWs.asked) bad.push('the early list is not the patch\'s own (' + PWe.asked + ' chunks early, ' + PWs.asked + ' asked of the house worker)');
  const hs = EH.hands || [], sum = hs.reduce((a, h) => a + (h.chunks || 0), 0);
  if (!(EH.k === 2 && hs.length === 2 && hs.every(h => h.chunks > 0) && sum === PWe.asked)) bad.push('the two hands did not share the patch (' + hs.map(h => h.chunks).join(' + ') + ' of ' + PWe.asked + ' chunks)');
  if (!(EH.on === false && EH.ended && EH.ended.why === 'read')) bad.push('the hands were not stopped once the patch had read them (' + JSON.stringify(EH.ended) + ')');
  if (C.hw && C.hw.patchChunks) bad.push('the early child asked the house worker for ' + C.hw.patchChunks + ' patch chunks too');
  const RWe = C.roadw || {};
  if (!(RWe.used === RWe.asked && RWe.asked > 0 && RWe.here === 0 && RWe.missed === 0)) bad.push('the early child\'s roads did not all stand from the house worker (' + RWe.used + ' of ' + RWe.asked + ')');
  if (C.warns && C.warns.length) bad.push('the early page warned: ' + C.warns.join(' | '));
  const N = C.neg || {};
  console.log('  NEG (earlyWhy, the patch\'s own test): ' + JSON.stringify(N));
  if (N.same !== null) bad.push('NEG: the early answers refused for the very question (' + N.same + ')');
  for (const [k, want] of [['wear', 'the wear'], ['record', 'the record'], ['chunks', 'the chunks'], ['fewer', 'the chunks'], ['grid', 'the grid'], ['sink', 'the sink'], ['reach', 'the side reach'], ['none', 'none asked']])
    if (N[k] !== want) bad.push('NEG: a moved ' + k + ' was not refused as ' + want + ' (' + N[k] + ')');
  console.log('  family           meshes    vertices   triangles   digest inline      digest worker      digest early');
  for (const k of [...new Set([...Object.keys(A.census), ...Object.keys(B.census)])].sort()) {
    const a = A.census[k] || {}, b = B.census[k] || {}, c = C.census[k] || {}, same = a.digest === b.digest && a.meshes === b.meshes && a.verts === b.verts && a.tris === b.tris;
    const sameE = a.digest === c.digest && a.meshes === c.meshes && a.verts === c.verts && a.tris === c.tris;
    console.log('  ' + k.padEnd(16) + String(b.meshes).padStart(7) + String(b.verts).padStart(12) + String(b.tris).padStart(12) + '   ' + a.digest + '   ' + b.digest + '   ' + c.digest + (same && sameE ? '' : '   DIFFER'));
    if (!same) bad.push(k + ': the two builds differ (' + a.meshes + ' / ' + b.meshes + ' meshes, ' + a.verts + ' / ' + b.verts + ' vertices, ' + a.digest + ' / ' + b.digest + ')');
    if (!sameE) bad.push(k + ': the early build differs from the inline one (' + a.meshes + ' / ' + c.meshes + ' meshes, ' + a.verts + ' / ' + c.verts + ' vertices, ' + a.digest + ' / ' + c.digest + ')');
  }
  for (const k of ['premises:patch', 'pavement', 'road', 'pave']) if (!B.census[k] || !(B.census[k].verts > 0)) bad.push('no ' + k + ' geometry was built: the gate compared nothing');
  console.log('  the world step by family, the page\'s thread, node ms (inline -> worker -> early): ' + ['patch', 'strips', 'roads', 'paved', 'other'].map(k => k + ' ' + (A.ms[k] || 0) + ' -> ' + (B.ms[k] || 0) + ' -> ' + (C.ms[k] || 0)).join(', '));
  console.log('  the patch\'s wait on its answers (waitMs): worker ' + Math.round(PWs.waitMs || 0) + ' ms, early ' + Math.round(PWe.waitMs || 0) + ' ms; the workers\' compute: house ' + Math.round(PWs.workerMs || 0) + ' ms, hands ' + Math.round(PWe.workerMs || 0) + ' ms');
  for (const b of bad) console.log('  FAIL ' + b);
  console.log('GATE PATCHWORKER: ' + (bad.length ? 'FAIL' : 'PASS'));
  process.exit(bad.length ? 1 : 0);
})().catch(e => { console.log('  FAIL ' + (e && e.stack || e)); console.log('GATE PATCHWORKER: FAIL'); process.exit(1); });
