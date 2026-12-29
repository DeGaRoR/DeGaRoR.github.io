#!/usr/bin/env node
// _floatbits_check.js - GATE FLOATBITS (WS-784, A0 + * Planes 28 Dec): A FLOATPLANE BUILT TWICE IS THE SAME BITS.
//
// GATE DERIVED went red on list:27 (the Ultralight twin on floats): two walks to the same rows stood the floats 0.19 mm
// apart (ci-results-planes-derprobe-1: 617 of 683 objects differed, the crew's stick among them), because the float step
// stood on the CG some EARLIER build published (the 2 cm handshake, FLOATCG-FIX's pairs). After an edit the step now
// stands on the spec's own converged CG (_cage_float.js floatCgSolve on _cage_energy.js floatCanon). This holds it, for
// EVERY floatplane of the plane list (builds/lists/plane_lists.json, a card whose rows carry gearFloats > 0), on the
// editor page as the player has it, one page each:
//   LOADED  as loaded, four plain builds: the third and the fourth are the same scene to the fingerprint (GATE DERIVED's,
//           tools/perf/garage_lag_same.js FP) and the station (the join's gear.floats x / y) to the bit - the load's
//           rules, kept (the hold, FLOATCG-FIX's pairs).
//   TWICE   the float row fltZ moved +5 cm, built, and the same rows built once more: 0 objects differ (the derprobe's
//           PLAIN against PLAIN2: 617 of 683 on master, list:27).
//   EDITED  that move reached three ways - straight there (A), by way of +15 cm (B), straight there again after B (C):
//           A, B and C are the same scene to the fingerprint and the same station to the bit, stood on the canon
//           (CAGE_FLOAT.cgHow 'canon').
//   node --max-old-space-size=6144 tools/_floatbits_check.js [--only <n,n>] [--shard=i/N]     -> "GATE FLOATBITS: PASS|FAIL"
//   (~800 s a card on the cloud, 11 cards: run_gates runs it as 4 shards, shardAlone, each its own cap - REDS 28 Dec, the
//   master column cut at 4000 s after 5 cards; a card a heavy job, round-robin, tools/_shard.js)
// (fleet's WS-752, "saved twice = the same bits", is the same family: its rows may live here)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const GATE = 'FLOATBITS', SETTLE = 3000, ROW = 'fltZ', STEP = 0.05;
const argv = process.argv.slice(2), oi = argv.indexOf('--only');
const ONLY = oi >= 0 && argv[oi + 1] ? new Set(argv[oi + 1].split(',').map(Number)) : null;
const FP = fs.readFileSync(path.join(__dirname, 'perf', 'garage_lag_same.js'), 'utf8').match(/const FP = `([\s\S]*?)`;\n/)[1];
const ROTOR = '(() => { const S = window.CAGE_SCENE; if (S) S.traverse(o => { if (/^liRotor/.test(o.name || "")) { o.rotation.set(0, 0, 0); o.updateMatrix(); o.updateMatrixWorld(true); } }); return 1; })()';
const CARDS = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/plane_lists.json'), 'utf8')).planes.filter(p => {
  if (ONLY && !ONLY.has(p.n)) return false;
  let t = ''; try { t = fs.readFileSync(path.join(ROOT, p.file), 'utf8'); } catch (e) { return false; }
  const m = t.match(/"gearFloats":\s*([0-9.]+)/); return !!(m && +m[1] > 0);
});
let fails = 0;
const SHD = require('./_shard.js');
const ok = (c, label) => { if (!c) fails++; console.log((c ? '  ok    ' : '  FAIL  ') + label); };
// THE HEAP (WS-784, ws784-5): run_gates spawns a gate on node's default heap, ~2 GB on a cloud worker, and every shard died
// there of "heap out of memory" at ~700 s with no verdict. So a run without --max-old-space-size relaunches itself at the
// heap the usage line names, as GATE DERIVED's fan-out does; the child ends with its parent (the channel: the runner's cut
// kills the parent only) and its exit code is the gate's
const HEAP = process.execArgv.some(a => /max-old-space-size/.test(a));
if (HEAP && process.send) process.on('disconnect', () => process.exit(1));
if (!HEAP) {
  const c = require('child_process').spawn(process.execPath, [...process.execArgv, '--max-old-space-size=6144', __filename, ...argv],
    { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
  c.on('error', e => { console.log('GATE ' + GATE + ': FAIL (the relaunch at 6144 MB did not start: ' + e.message + ')'); process.exit(1); });
  c.on('exit', (code, signal) => process.exit(code == null ? 1 : code));
} else (async () => {
  const { openPage } = require('./_page_node.js');
  if (!CARDS.length && SHD.first) ok(false, 'no floatplane on the plane list');
  for (const card of CARDS) {
    if (!SHD.take()) continue;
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
      const look = () => {
        run(ROTOR);
        const st = JSON.parse(run('JSON.stringify((() => { const s = window.CAGE_JOIN.export(), f = s && s.gear && s.gear.floats, F = window.CAGE_FLOAT; ' +
          'return { x: f ? f.x : null, y: f ? f.y : null, how: F ? F.cgHow : null }; })())'));
        return { st, fp: JSON.parse(run(FP)).out };
      };
      const build = async v => { if (v != null) { U.P[ROW] = v; if (U.syncSliders) U.syncSliders(); } U.build(); await P.until(() => false, SETTLE); };
      const diff = (A, B) => { let n = 0; const N = Math.max(A.fp.length, B.fp.length); for (let i = 0; i < N; i++) if (A.fp[i] !== B.fp[i]) n++; return n; };
      const same = (A, B) => typeof A.st.x === 'number' && A.st.x === B.st.x && A.st.y === B.st.y && diff(A, B) === 0;
      const fmt = L => L.map(s => s.st.x + ' / ' + s.st.y + ' (' + s.st.how + ')').join(' | ');
      // (the before / after comparison reads these lines on two trees: the scene's fingerprint hashed, and what Fly takes -
      // the spec after the doors' own settle, GARAGE_SPEC.settleFloats, its station and the whole spec hashed)
      const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(16); };
      const flown = async () => { run('window.GARAGE_SPEC.settleFloats && window.GARAGE_SPEC.settleFloats()'); await P.until(() => false, SETTLE);
        const s = JSON.parse(run('JSON.stringify(window.GARAGE_SPEC.get())')), f = s && s.gear && s.gear.floats;
        return 'fly x ' + (f ? f.x : null) + ' y ' + (f ? f.y : null) + ' spec #' + hash(JSON.stringify(s)); };
      // LOADED
      const L = [];
      for (let i = 0; i < 4; i++) { await build(null); L.push(look()); }
      console.log('    loaded: ' + fmt(L) + '  scene #' + hash(L[3].fp.join('\n')));
      console.log('    loaded ' + await flown());
      ok(same(L[2], L[3]), 'list:' + card.n + ' as loaded: the third and fourth builds are the same bits (' + diff(L[2], L[3]) + ' objects differ)');
      // EDITED
      const v0 = +U.P[ROW] || 0, v1 = Math.round((v0 + STEP) * 1e6) / 1e6;
      await build(v1); await build(null); const A = look();
      // TWICE (REDS 28 Dec, the derprobe's PLAIN against PLAIN2 - list:27 on master: 617 of 683 objects): the same P built once more
      await build(null); const A2 = look();
      ok(same(A, A2), 'list:' + card.n + ' edited: the same rows built twice are the same bits (' + diff(A, A2) + ' objects differ)');
      await build(Math.round((v1 + 2 * STEP) * 1e6) / 1e6); await build(v1); await build(null); const B = look();
      await build(null); const C = look();
      console.log('    edited ' + ROW + ' ' + v0 + ' -> ' + v1 + ': ' + fmt([A, B, C]) + '  scene #' + hash(C.fp.join('\n')));
      console.log('    edited ' + await flown());
      ok(A.st.how === 'canon' && B.st.how === 'canon' && C.st.how === 'canon', 'list:' + card.n + ' edited: the step stands on the canon');
      ok(same(A, B) && same(A, C), 'list:' + card.n + ' edited: three walks to the same rows are the same bits (A/B ' + diff(A, B) + ', A/C ' + diff(A, C) + ' objects differ)');
    } catch (e) { fails++; console.log('  FAIL  list:' + card.n + ' threw: ' + String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')); }
    try { if (P) P.close(); } catch (e) {}
  }
  console.log('GATE ' + GATE + ': ' + (fails ? 'FAIL' : 'PASS'));
  process.exit(fails ? 1 : 0);
})();
