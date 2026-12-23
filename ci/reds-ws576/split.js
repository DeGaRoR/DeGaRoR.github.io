#!/usr/bin/env node
// REDS WS-582 split (never to land): which of the fields the game birth rewrites makes a card fail GATE ARCHETYPES' circuit.
// Per card: dump designBake (the gate's spec) and the game birth of it (ARCH_GAMETAIL), list every differing leaf path, then
// ddmin over the paths put back from designBake (ARCH_RESTORE_FILE) - the smallest set that makes the card fly (circuit completes
// AND full stop inside the bound). Then the union of the first cards' sets is tried on every other card.
//   node ci/reds-ws576/split.js <outDir> <card,card,...> [--cross card,card]     (run from the repo root; flyDiy/ as cwd for the gate)
'use strict';
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const [outDir, cardsArg] = process.argv.slice(2);
const crossArg = (process.argv.find(a => a.startsWith('--cross=')) || '').slice(8);
const R = process.cwd(), FLY = path.join(R, 'flyDiy'), O = path.resolve(outDir);
fs.mkdirSync(O, { recursive: true });
const LOG = path.join(O, 'split.txt');
const log = s => { fs.appendFileSync(LOG, s + '\n'); console.log(s); };
let runs = 0;
function fly(card, env, tag) {
  runs++;
  const r = spawnSync(process.execPath, ['tools/_arch_check.js', '--only=' + card], { cwd: FLY, encoding: 'utf8', timeout: 900000, maxBuffer: 64 << 20,
    env: Object.assign({}, process.env, { ARCH_ALLGAME: '1', ARCH_GAMETAIL: '1' }, env) });
  const out = (r.stdout || '') + (r.stderr || '');
  fs.writeFileSync(path.join(O, 'runs', card + '_' + tag + '.log'), out);
  const row = re => { const m = out.split('\n').find(l => re.test(l)); return m ? m.trim() : '(no row)'; };
  const a = row(/(ok|FAIL) +.*the circuit completes/), b = row(/(ok|FAIL) +.*full stop inside/);
  return { pass: /^ok /.test(a) && /^ok /.test(b), a: a.replace(/ +/g, ' '), b: b.replace(/ +/g, ' '), timedOut: !!r.error };
}
fs.mkdirSync(path.join(O, 'runs'), { recursive: true });
function diffPaths(a, b) {
  const out = [];
  const walk = (x, y, p) => {
    if (x && y && typeof x === 'object' && typeof y === 'object' && Array.isArray(x) === Array.isArray(y)) {
      for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) walk(x[k], y[k], p ? p + '.' + k : k); return; }
    if (JSON.stringify(x) !== JSON.stringify(y)) out.push(p);
  };
  walk(a, b, ''); return out.sort();
}
function splitCard(card) {
  const dd = path.join(O, 'dump_' + card);
  const base = fly(card, { ARCH_DUMP: dd }, 'base');
  log('\n######## ' + card + '  base (the game birth): ' + (base.pass ? 'PASS' : 'FAIL') + ' | ' + base.a + ' | ' + base.b);
  const dz = JSON.parse(fs.readFileSync(path.join(dd, card + '_design.json'), 'utf8'));
  const gz = JSON.parse(fs.readFileSync(path.join(dd, card + '_gameT.json'), 'utf8'));
  const all = diffPaths(dz, gz);
  log('  ' + all.length + ' differing leaf paths; top-level blocks: ' + [...new Set(all.map(p => p.split('.')[0]))].join(' '));
  if (base.pass) { log('  (passes on the game birth: nothing to split)'); return null; }
  const cache = new Map(); let t = 0;
  const test = S => {
    const k = S.join('|'); if (cache.has(k)) return cache.get(k);
    const f = path.join(O, 'runs', card + '_set' + (++t) + '.json'); fs.writeFileSync(f, JSON.stringify(S));
    const r = fly(card, { ARCH_RESTORE_FILE: f }, 'set' + t);
    log('  test ' + String(t).padStart(3) + ': ' + String(S.length).padStart(4) + ' path(s) put back -> ' + (r.pass ? 'PASS' : 'fail') + '  [' + r.a.slice(0, 90) + ']' + (S.length <= 6 ? '  ' + S.join(', ') : ''));
    cache.set(k, r.pass); return r.pass;
  };
  // the top-level blocks one by one first (what A0 asked to see), then ddmin over the leaf paths
  const blocks = [...new Set(all.map(p => p.split('.')[0]))];
  log('  -- one top-level block put back at a time:');
  for (const bk of blocks) test(all.filter(p => p.split('.')[0] === bk));
  if (!test(all)) { log('  ALL paths put back still fails - the split cannot name a set (designBake itself, flown here, should pass)'); return null; }
  let C = all.slice(), n = 2;
  while (C.length >= 2) {
    const size = Math.ceil(C.length / n), parts = [];
    for (let i = 0; i < C.length; i += size) parts.push(C.slice(i, i + size));
    let red = false;
    for (const p of parts) if (test(p)) { C = p; n = 2; red = true; break; }
    if (!red) for (const p of parts) { const cmp = C.filter(x => !p.includes(x)); if (cmp.length && test(cmp)) { C = cmp; n = Math.max(n - 1, 2); red = true; break; } }
    if (!red) { if (n >= C.length) break; n = Math.min(C.length, 2 * n); }
  }
  log('  MINIMAL SET for ' + card + ' (' + C.length + '): ' + C.join(', '));
  for (const p of C) {
    const get = (o, q) => q.split('.').reduce((v, k) => v == null ? undefined : v[k], o);
    log('    ' + p + ': designBake ' + JSON.stringify(get(dz, p)) + '  vs  game birth ' + JSON.stringify(get(gz, p)));
  }
  return C;
}
const cards = cardsArg.split(',').filter(Boolean), sets = {};
for (const c of cards) sets[c] = splitCard(c);
const union = [...new Set(Object.values(sets).filter(Boolean).flat())].sort();
if (crossArg && union.length) {
  log('\n######## the union of the sets (' + union.join(', ') + ') put back on the other cards');
  for (const c of crossArg.split(',').filter(Boolean)) {
    const f = path.join(O, 'runs', c + '_union.json'); fs.writeFileSync(f, JSON.stringify(union));
    const r = fly(c, { ARCH_RESTORE_FILE: f }, 'union');
    log('  ' + c.padEnd(11) + (r.pass ? 'PASS' : 'fail') + ' | ' + r.a + ' | ' + r.b);
  }
}
log('\n' + runs + ' runs');
