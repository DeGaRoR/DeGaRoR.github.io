// reveal_probe.js (* Livery, 24 Dec; run from flyDiy/ of a built tree): WHAT THE GARAGE'S FIRST FRAMES USE THAT THE BOOT DID NOT.
// ?latelinks=bg froze the live garage 2.7 s at +0.8 s after the reveal (cold 3080), before its background run; plain did not.
// The node page (tools/_page_node.js), one variant per process: every program's FIRST useProgram is timed on the page's clock
// (the recording GL's useProgram wrapped as soon as the renderer exists) and every program's creation (renderer.info.programs
// grows); at the reveal (BOOT gone) the set is cut. Prints the programs CREATED after the reveal and those FIRST USED after it,
// split by window: [0, 1.4 s) = the garage's own first frames (before garage-first's world, 1.5 s, and the late links, 3 s),
// [1.4 s, 12 s) = the rest. One JSON per variant.
//   node reveal_probe.js <query> <out.json> [build.json]
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = process.cwd();
(async () => {
  const [query, out, build] = process.argv.slice(2);
  const { openPage } = require(path.join(ROOT, 'tools/_page_node.js'));
  const opts = { quiet: true, query: (query || '').replace(/^\?/, ''), gfx: process.env.GFX_FILE ? JSON.parse(fs.readFileSync(process.env.GFX_FILE, 'utf8')) : { preset: 'gamer' } };
  if (build) opts.storage = { 'flydiy.wip': fs.readFileSync(path.join(ROOT, build), 'utf8') };
  const P = await openPage(opts);
  const W = P.win, first = new Map(), born = new Map();
  let R = null, gl = null;
  await P.until(() => { const F = W.FLIGHT_PROBE; R = F && F.renderer && F.renderer(); return !!R; }, 600000);
  gl = R.getContext();
  const use = gl.useProgram.bind(gl);
  gl.useProgram = p => { if (p && !first.has(p)) first.set(p, W.performance.now()); return use(p); };
  const seenProg = new Set();
  const scan = () => { const L = (R.info && R.info.programs) || []; for (const q of L) if (!seenProg.has(q)) { seenProg.add(q); born.set(q, W.performance.now()); } };
  const name = q => ({ name: q.name, key: String(q.cacheKey || '').slice(0, 300), n: q.usedTimes });
  // the boot, scanning births as it goes
  let gone = false;
  await P.until(() => { scan(); gone = !!(W.BOOT && W.BOOT.state === 'gone'); return gone; }, 900000);
  scan();
  const t0 = W.performance.now();
  const used0 = new Set(first.keys()), born0 = new Set(seenProg);
  // 12 s of the live garage, scanning
  const tEnd = t0 + 12000;
  await P.until(() => { scan(); return W.performance.now() >= tEnd; }, 60000);
  scan();
  const byGl = new Map(); for (const q of seenProg) if (q.program) byGl.set(q.program, q);
  const res = { query, revealAt: Math.round(t0), progsAtReveal: born0.size, progsEnd: seenProg.size, bornAfter: [], firstUsedAfter: [], lab: null };
  for (const q of seenProg) if (!born0.has(q)) res.bornAfter.push(Object.assign({ at: Math.round(born.get(q) - t0) }, name(q)));
  for (const [p, t] of first) if (!used0.has(p)) { const q = byGl.get(p); res.firstUsedAfter.push(Object.assign({ at: Math.round(t - t0), bornBeforeReveal: q ? born0.has(q) : null }, q ? name(q) : { name: '?(raw gl)' })); }
  res.bornAfter.sort((a, b) => a.at - b.at); res.firstUsedAfter.sort((a, b) => a.at - b.at);
  try { const B = W.FLYDIY_LAB && W.FLYDIY_LAB.bg; res.lab = B ? { revealAt: Math.round(B.revealAt || 0), startedAt: Math.round(B.startedAt || 0), done: B.done, marks: B.marks || null } : null; } catch (e) {}
  fs.writeFileSync(out, JSON.stringify(res, null, 1));
  const win = (L, a, b) => L.filter(x => x.at >= a && x.at < b);
  console.log('[' + query + '] progs at reveal ' + res.progsAtReveal + ', after 12 s ' + res.progsEnd);
  for (const [a, b, lab] of [[0, 1400, 'first 1.4 s'], [1400, 12001, '1.4-12 s']]) {
    const B1 = win(res.bornAfter, a, b), U1 = win(res.firstUsedAfter, a, b);
    console.log('  ' + lab + ': created ' + B1.length + ', first used ' + U1.length + ' (of them created before the reveal: ' + U1.filter(x => x.bornBeforeReveal).length + ')');
    for (const x of U1.slice(0, 40)) console.log('    used  +' + x.at + ' ms ' + x.name + (x.bornBeforeReveal ? '' : ' [NEW]') + '  ' + x.key.slice(0, 120));
    for (const x of B1.slice(0, 40)) console.log('    born  +' + x.at + ' ms ' + x.name + '  ' + x.key.slice(0, 120));
  }
  process.exit(0);
})().catch(e => { console.error('reveal_probe FAILED', e && e.stack || e); process.exit(1); });
