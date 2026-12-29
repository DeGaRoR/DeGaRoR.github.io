// WS-784 FLOATBITS DIAG v2 (read-only, SCRATCH; v2 prints the text round each first differing character): list:27 and list:58 fail "as loaded: the third and fourth builds are the same
// bits" on master AND on the fix (300 / 407 objects), the float station identical to the bit in both builds. What moves, and
// does the loaded scene ever settle? Seven plain builds as loaded: the station, the cgHow and the objects that differ build to
// build (count, which field: matrix / geometry / material / other, and the first 8 names with their two lines, cut); then
// list:58's TWICE (fltZ +5 cm, built, built again): its differing objects the same way.
// Usage: node fbdiag.js <flyDiy dir> [--only 27,58]
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(process.argv[2] || '.'), argv = process.argv.slice(3), oi = argv.indexOf('--only');
const ONLY = new Set((oi >= 0 ? argv[oi + 1] : '27,58').split(',').map(Number));
const SETTLE = 3000, ROW = 'fltZ', STEP = 0.05, NB = 7;
const FP = fs.readFileSync(path.join(ROOT, 'tools', 'perf', 'garage_lag_same.js'), 'utf8').match(/const FP = `([\s\S]*?)`;\n/)[1];
const ROTOR = '(() => { const S = window.CAGE_SCENE; if (S) S.traverse(o => { if (/^liRotor/.test(o.name || "")) { o.rotation.set(0, 0, 0); o.updateMatrix(); o.updateMatrixWorld(true); } }); return 1; })()';
const CARDS = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/plane_lists.json'), 'utf8')).planes.filter(p => ONLY.has(p.n));
const field = (a, b) => { const A = a.split(' # '), B = b.split(' # '), F = ['type', 'name', 'visible', 'order', 'matrix', 'geo', 'mat'], o = [];
  for (let i = 0; i < Math.max(A.length, B.length); i++) if (A[i] !== B[i]) o.push(F[i] || 'f' + i); return o.join('+') || 'same'; };
function report(tag, X, Y) {
  const N = Math.max(X.fp.length, Y.fp.length), byF = {}, ex = [];
  let n = 0; for (let i = 0; i < N; i++) { const a = X.fp[i] || '', b = Y.fp[i] || ''; if (a === b) continue; n++;
    const f = field(a, b); byF[f] = (byF[f] || 0) + 1;
    if (ex.length < 8) { let k = 0; while (k < a.length && a[k] === b[k]) k++; const s = Math.max(0, k - 160);   // (v2: the text round the first differing character)
      ex.push('      #' + i + ' ' + f + ' (first difference at char ' + k + ' of ' + a.length + '/' + b.length + ')\n        A ...' + a.slice(s, k + 220) + '\n        B ...' + b.slice(s, k + 220)); } }
  console.log('    ' + tag + ': ' + n + ' objects differ (of ' + X.fp.length + '/' + Y.fp.length + ') ' + JSON.stringify(byF) + '  station ' + X.st.x + '/' + X.st.y + ' (' + X.st.how + ') -> ' + Y.st.x + '/' + Y.st.y + ' (' + Y.st.how + ')');
  for (const e of ex) console.log(e);
}
(async () => {
  const { openPage } = require(path.join(ROOT, 'tools', '_page_node.js'));
  for (const card of CARDS) {
    let P = null;
    try {
      console.log('list:' + card.n + ' ' + card.name + '  (' + card.file + ')');
      P = await openPage({ quiet: true, storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, card.file), 'utf8') }, query: 'fleet=0' });
      const W = P.win, run = c => vm.runInContext(c, P.ctx);
      await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
      await P.until(() => !!W.CAGE_UI, 60000);
      await P.until(() => false, 6000);
      W.requestAnimationFrame = () => 0;
      const U = W.CAGE_UI;
      const look = () => { run(ROTOR);
        const st = JSON.parse(run('JSON.stringify((() => { const s = window.CAGE_JOIN.export(), f = s && s.gear && s.gear.floats, F = window.CAGE_FLOAT; ' +
          'return { x: f ? f.x : null, y: f ? f.y : null, how: F ? F.cgHow : null }; })())'));
        return { st, fp: JSON.parse(run(FP)).out }; };
      const build = async v => { if (v != null) { U.P[ROW] = v; if (U.syncSliders) U.syncSliders(); } U.build(); await P.until(() => false, SETTLE); };
      const L = [];
      for (let i = 0; i < NB; i++) { await build(null); L.push(look()); }
      for (let i = 1; i < NB; i++) report('loaded build ' + i + ' -> ' + (i + 1), L[i - 1], L[i]);
      if (card.n === 58) {
        const v0 = +U.P[ROW] || 0, v1 = Math.round((v0 + STEP) * 1e6) / 1e6;
        await build(v1); await build(null); const A = look(); await build(null); const A2 = look(); await build(null); const A3 = look();
        report('edited TWICE A -> A2', A, A2); report('edited A2 -> A3', A2, A3);
      }
    } catch (e) { console.log('  THREW ' + String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')); }
    try { if (P) P.close(); } catch (e) {}
  }
  console.log('DIAG DONE');
  process.exit(0);
})();
