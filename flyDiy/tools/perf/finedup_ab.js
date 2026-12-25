#!/usr/bin/env node
// finedup_ab.js - WS-641's PROOF: THE FINE RING'S TILES ASK EACH HEIGHT ONCE AND ARE THE SAME TILES
//
//   node tools/perf/finedup_ab.js [--out f.json] [--tiles 24]   (A and B at once, each in its own process)
//   node tools/perf/finedup_ab.js --side A|B
//
// The page itself (tools/_page_node.js), the default boot, rolled out and paused, frames until the fine disc stops growing.
//   A = the default (WS-641: a normal's +-2.5 m heights shared with the next vertex)   B = ?finedup=0 (five a vertex)
// Rows: the same tiles (keys), every tile's positions and normals hashed (bit for bit, Float32) equal; then `tiles` tiles
// round the eye built again with WORLD.fine().build and timed with node's own clock (the page's is virtual): A vs B.
'use strict';
const { spawn } = require('child_process');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const SIDE = opt('side', null), OUT = opt('out', null), NT = +opt('tiles', 24);

async function side(name) {
  const { openPage } = require('../_page_node.js');
  const P = await openPage({ quiet: true, query: name === 'B' ? '?finedup=0' : '' });
  const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  W.document.getElementById('bGo').click();
  await P.until(() => W.BOOT.state === 'gone' && W.BOOT.set === 'rollout', 900000);
  const bP = W.document.getElementById('bPause'); if (bP) bP.click();
  const F = W.WORLD.fine && W.WORLD.fine();
  if (!F || !F.tiles) throw new Error('no fine ring on the page');
  let last = -1, still = 0;
  for (let f = 0; f < 3000 && still < 30; f++) { await P.frames(1); if (F.tiles.size === last) still++; else { still = 0; last = F.tiles.size; } }
  const hashArr = a => { const u = new Uint32Array(a.buffer, a.byteOffset, a.length); let h = 2166136261; for (let i = 0; i < u.length; i++) h = Math.imul(h ^ u[i], 16777619); return (h >>> 0).toString(16); };
  const tiles = {};
  for (const [k, m] of F.tiles) tiles[k] = hashArr(m.geometry.attributes.position.array) + '/' + hashArr(m.geometry.attributes.normal.array);
  const keys = Object.keys(tiles).sort().slice(0, NT).map(k => k.split(',').map(Number));
  const ms = [];
  for (const [tx, tz] of keys) { if (!isFinite(tx) || !isFinite(tz)) continue; const t0 = process.hrtime.bigint(); const m = F.build(tx, tz); ms.push(Number(process.hrtime.bigint() - t0) / 1e6); if (m) { if (m.parent) m.parent.remove(m); if (m.geometry) m.geometry.dispose(); } }   // (build adds its mesh: this one goes again)
  ms.sort((p, q) => p - q);
  console.log('FINEDUP ' + JSON.stringify({ side: name, n: Object.keys(tiles).length, tiles, built: ms.length, medMs: ms.length ? +ms[Math.floor(ms.length / 2)].toFixed(2) : null, sumMs: +ms.reduce((s, v) => s + v, 0).toFixed(1) }));
  P.close(); process.exit(0);
}

const run = sd => new Promise(done => {
  const c = spawn(process.execPath, ['--max-old-space-size=6144', __filename, '--side', sd, '--tiles', String(NT)], { stdio: ['ignore', 'pipe', 'pipe'] });
  let so = '', se = ''; c.stdout.on('data', d => so += d); c.stderr.on('data', d => { se += d; if (se.length > 200000) se = se.slice(-100000); });
  c.on('close', code => { const l = so.split('\n').find(x => x.startsWith('FINEDUP ')); done(l ? JSON.parse(l.slice(8)) : { side: sd, error: 'no line (exit ' + code + ')', tail: se.slice(-2000) }); });
});

if (SIDE) side(SIDE).catch(e => { console.log('FINEDUP ' + JSON.stringify({ side: SIDE, error: String(e && e.stack || e) })); process.exit(1); });
else (async () => {
  const [A, B] = await Promise.all([run('A'), run('B')]);
  const brief = r => Object.assign({}, r, { tiles: r.tiles ? Object.keys(r.tiles).length + ' tiles' : undefined });
  console.log('A: ' + JSON.stringify(brief(A))); console.log('B: ' + JSON.stringify(brief(B)));
  const rows = [], row = (ok, t) => { rows.push((ok ? '  ok   ' : '  FAIL ') + t); return !!ok; };
  let pass = !A.error && !B.error;
  // A0's GUARDS: the disc really grew on both pages and tiles were built again on both - else the rows compare nothing: NO VERDICT
  const guards = [], guard = (ok, t) => { guards.push((ok ? '  ok   ' : '  OFF  ') + t); return !!ok; };
  let valid = pass;
  if (pass) for (const r of [A, B]) valid = guard(r.n >= 10 && r.built >= 5 && r.medMs > 0, r.side + ': ' + r.n + ' fine tiles round the eye, ' + r.built + ' built again (median ' + r.medMs + ' ms)') && valid;
  console.log('guards:\n' + guards.join('\n'));
  if (pass) {
    const ka = Object.keys(A.tiles).sort(), kb = Object.keys(B.tiles).sort();
    const diff = ka.filter(k => A.tiles[k] !== B.tiles[k]);
    pass = row(ka.length > 0 && ka.join('|') === kb.join('|'), 'the same fine tiles: ' + ka.length + ' / ' + kb.length) && pass;
    pass = row(diff.length === 0, 'every tile\'s positions and normals bit for bit: ' + (ka.length - diff.length) + ' of ' + ka.length + ' equal' + (diff.length ? ' (first different: ' + diff[0] + ')' : '')) && pass;
    row(true, 'a tile built again (node, wall), median of ' + A.built + ': A ' + A.medMs + ' ms / B ' + B.medMs + ' ms (sum A ' + A.sumMs + ' / B ' + B.sumMs + ')');
  } else rows.push('  FAIL a run did not finish: ' + (A.error || B.error) + ' ' + (A.tail || B.tail || ''));
  console.log(rows.join('\n'));
  const verdict = !valid ? 'NO VERDICT (a guard is off)' : pass ? 'PASS' : 'FAIL';
  console.log('FINEDUP AB: ' + verdict);
  if (OUT) require('fs').writeFileSync(OUT, JSON.stringify({ A, B, guards, rows, pass: valid && pass, verdict }, null, 1));
  process.exit(!valid ? 2 : pass ? 0 : 1);
})();
