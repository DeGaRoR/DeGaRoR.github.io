#!/usr/bin/env node
// patchf_measure.js - WS-629 STEP 0 (A0 25 Dec: "the measure, no code in the game before the numbers"): WHAT THE PATCH'S
// THREE FIELDS COST AND WEIGH, for the shipped home record, before anyone cooks them.
//
//   node tools/perf/patchf_measure.js [--out f.json] [--reps 2]
//
// The page itself (tools/_page_node.js: dev.html's scripts, the real three on a recording GL), the default plane rolled out
// with the default graphics, paused. Then, over the patch's active chunks as the page holds them (premises.patchCovers on
// every 64 m chunk of premises.patchBounds), every 2 m vertex ((32 + 1)^2 a chunk, the order the house worker answers
// render_premises' patchFieldsAsk in), each field ALONE in its own pass, timed with node's own clock (the page's
// performance.now() is virtual):
//   g  - world.terrainHBuild(x, z)                      (dense, Float64 a vertex)
//   q1 - premises.pavedAt(x, z, tuck.sideR1)            (sparse: the hits only)
//   q2 - premises.pavedAt(x, z)                         (sparse; the page asks it only where it sinks the patch)
// The bytes as house_worker.js packs them (idx Uint32, d / dPre / halfW Float64, cls / kind / id as JSON), raw and gzipped
// (zlib level 9), plus g as Float32 and as cm Int32 deltas along the rows, gzipped (what a cook could ship instead). The
// times are this machine's (node, one thread): compare the three with each other, not with a browser.
'use strict';
const zlib = require('zlib');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const OUT = opt('out', null), REPS = +opt('reps', 2);

(async () => {
  const { openPage } = require('../_page_node.js');
  const P = await openPage({ quiet: true });
  const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  W.document.getElementById('bGo').click();
  await P.until(() => W.BOOT.state === 'gone' && W.BOOT.set === 'rollout', 900000);
  const bP = W.document.getElementById('bPause'); if (bP) bP.click();
  const PR = W.WORLD && W.WORLD.premises, world = W.FLIGHT_PROBE.world();
  if (!PR || !PR.patchActive || !PR.patchActive()) throw new Error('no premises patch on the page');
  const b = PR.patchBounds(), PCH = 64, RES = 2, n = PCH / RES, per = (n + 1) * (n + 1), sideR1 = PR.tuck.sideR1;
  const chunks = [];
  for (let i = Math.floor(b.x0 / PCH) - 1; i <= Math.floor(b.x1 / PCH) + 1; i++)
    for (let j = Math.floor(b.z0 / PCH) - 1; j <= Math.floor(b.z1 / PCH) + 1; j++)
      if (PR.patchCovers((i + 0.5) * PCH, (j + 0.5) * PCH)) chunks.push([i, j]);
  const V = chunks.length * per;
  const each = f => { for (let c = 0; c < chunks.length; c++) { const cx0 = chunks[c][0] * PCH, cz0 = chunks[c][1] * PCH;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) f(c * per + j * (n + 1) + i, cx0 + i * RES, cz0 + j * RES); } };
  const timed = f => { let best = Infinity; for (let r = 0; r < REPS; r++) { const t0 = process.hrtime.bigint(); f(); best = Math.min(best, Number(process.hrtime.bigint() - t0) / 1e6); } return +best.toFixed(1); };
  const hB = world.terrainHBuild ? (x, z) => world.terrainHBuild(x, z) : (x, z) => world.terrainH(x, z);
  const g = new Float64Array(V);
  const mk = () => ({ idx: [], d: [], dPre: [], halfW: [], cls: [], kind: [], id: [] });
  let q1 = mk(), q2 = mk();
  const put = (Q, k, a) => { Q.idx.push(k); Q.d.push(a.d); Q.dPre.push(a.dPre); Q.halfW.push(a.halfW); Q.cls.push(a.cls); Q.kind.push(a.kind); Q.id.push(a.id); };
  const ms = {
    g: timed(() => each((k, x, z) => { g[k] = hB(x, z); })),
    q1: timed(() => { q1 = mk(); each((k, x, z) => { const a = PR.pavedAt(x, z, sideR1); if (a) put(q1, k, a); }); }),
    q2: timed(() => { q2 = mk(); each((k, x, z) => { const a = PR.pavedAt(x, z); if (a) put(q2, k, a); }); }),
  };
  const gz = buf => zlib.gzipSync(Buffer.from(buf.buffer || buf, buf.byteOffset || 0, buf.byteLength !== undefined ? buf.byteLength : buf.length), { level: 9 }).length;
  const sparse = Q => { const parts = { idx: Uint32Array.from(Q.idx), d: Float64Array.from(Q.d), dPre: Float64Array.from(Q.dPre.map(v => v === undefined ? NaN : v)), halfW: Float64Array.from(Q.halfW),
      strs: Buffer.from(JSON.stringify([Q.cls, Q.kind, Q.id])) };
    let raw = 0, z = 0; for (const k in parts) { raw += parts[k].byteLength; z += gz(parts[k]); }
    return { hits: Q.idx.length, share: +(Q.idx.length / V).toFixed(4), raw, gz: z }; };
  const g32 = Float32Array.from(g), cm = new Int32Array(V);
  for (let k = 0; k < V; k++) { const v = Math.round(g[k] * 100); cm[k] = (k % (n + 1)) ? v - Math.round(g[k - 1] * 100) : v; }
  const sizes = { g: { raw: g.byteLength, gz: gz(g) }, g32: { raw: g32.byteLength, gz: gz(g32) }, gCmDelta: { raw: cm.byteLength, gz: gz(cm) }, q1: sparse(q1), q2: sparse(q2) };
  const out = { world: world.name || (W.FLYDIY_WORLD && W.FLYDIY_WORLD.id) || null, chunks: chunks.length, vertices: V, sideR1, reps: REPS, ms,
                msPerVertexUs: Object.fromEntries(Object.entries(ms).map(([k, v]) => [k, +(v * 1000 / V).toFixed(2)])), sizes };
  console.log('PATCHF ' + JSON.stringify(out));
  const mb = x => (x / 1048576).toFixed(2) + ' MB';
  console.log('patch fields over ' + chunks.length + ' chunks, ' + V + ' vertices (best of ' + REPS + '):');
  for (const k of ['g', 'q1', 'q2']) console.log('  ' + k + ': ' + ms[k] + ' ms (' + out.msPerVertexUs[k] + ' us a vertex)');
  console.log('  sizes: g ' + mb(sizes.g.raw) + ' -> gz ' + mb(sizes.g.gz) + ' | g as Float32 gz ' + mb(sizes.g32.gz) + ' | g cm deltas gz ' + mb(sizes.gCmDelta.gz));
  console.log('         q1 ' + sizes.q1.hits + ' hits (' + (sizes.q1.share * 100).toFixed(1) + ' %) ' + mb(sizes.q1.raw) + ' -> gz ' + mb(sizes.q1.gz) + ' | q2 ' + sizes.q2.hits + ' hits ' + mb(sizes.q2.raw) + ' -> gz ' + mb(sizes.q2.gz));
  if (OUT) require('fs').writeFileSync(OUT, JSON.stringify(out, null, 1));
  P.close(); process.exit(0);
})().catch(e => { console.log('PATCHF ' + JSON.stringify({ error: String(e && e.stack || e) })); process.exit(1); });
