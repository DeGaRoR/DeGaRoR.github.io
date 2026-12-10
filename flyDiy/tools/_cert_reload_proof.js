// today's UNFIXED game: the listed Cub signed on the bench (the bench check), saved, the page loaded again: what does the bench say?
//   node sign.js <flyDiy> sign first|held   (first: a new player's start, the Cub the game opens by itself; held: after the LS4 = 1.70, the control)      node sign.js <flyDiy> reload first|held
const [, , R, STEP, KIND] = process.argv, fs = require('fs'); const { openPage } = require(R + '/tools/_page_node.js');
const rows = JSON.parse(fs.readFileSync(R + '/builds/lists/plane_lists.json', 'utf8')).planes, row = n => rows.find(p => p.n === n), F = __dirname + '/sign_' + KIND + '.json';
const say = (W, at) => { const s = W.BENCH_STATE(), r = (s.results || {}).shake || {}, g = W.GARAGE_SPEC.get(); console.log(KIND, at, '| engine place', JSON.stringify((W.CAGE_JOIN.export().engines || []).map(e => [e.none, e.x, e.y])), '| passed', s.passed, '| row', W.CAGE_JOIN.export().cage.wgChordTip, '| fp now', W.BENCH_FP(), '| signed', r.fp, '| ok', r.ok, 'stale', !!r.stale, '| why', r.why || '-', '| verdict', String(r.verdict || r.was || r.running || '').slice(0, 120), '| plane', g.meta && g.meta.name);
  const h = W.document.getElementById('edBench'); if (h) console.log('   bench text:', String(h.textContent || '').replace(/\s+/g, ' ').slice(0, 260)); };
(async () => {
  const P = await openPage({ quiet: true, storage: STEP === 'reload' ? JSON.parse(fs.readFileSync(F, 'utf8')) : {}, query: 'gfx=laptop&town=0&fleet=0&firstcub=1' }), W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000); await P.until(() => !!W.CAGE_UI && !!W.BENCH_STATE, 60000); await P.until(() => false, 12000);
  if (STEP === 'reload') { say(W, 'after the reload'); process.exit(0); }
  fs.writeFileSync(__dirname + '/cub_boot.json', JSON.stringify(W.CAGE_JOIN.export()));
  await P.until(() => !!W.GARAGE_FIRST_CUB, 60000); await P.until(() => false, 20000); console.log('the first load stood', JSON.stringify(W.GARAGE_FIRST_CUB));
  for (const n of KIND === 'first' ? [] : KIND === 'ls4' ? [97] : [97, 1]) {   // ls4: after the Cub, with its leftover engine
    W.GARAGE_SPEC.openListed(row(n)); await P.until(() => false, 20000); }
  fs.writeFileSync(__dirname + '/cub_' + KIND + '.json', JSON.stringify(W.CAGE_JOIN.export())); say(W, 'before');
  // (the LS4 cannot be signed - its tail chord, seaplanes 10 Dec - so only its key is compared)
  if (KIND !== 'ls4') console.log('asked', W.BENCH_RUN('shake')); const done = KIND === 'ls4' || await P.until(() => { const r = (W.BENCH_STATE().results || {}).shake; return r && !r.running && r.fp; }, 900000);
  await P.until(() => false, 6000); console.log('done', done); say(W, 'signed'); W.GARAGE_SPEC.commit(); await P.until(() => false, 5000);
  const T = {}, L = W.localStorage; for (let i = 0; i < L.length; i++) { const k = L.key(i); T[k] = L.getItem(k); } fs.writeFileSync(F, JSON.stringify(T)); process.exit(done ? 0 : 1);
})().catch(e => { console.log(e.stack); process.exit(1); });
