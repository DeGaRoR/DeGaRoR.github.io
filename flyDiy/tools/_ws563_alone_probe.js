// WS-563 probe (NOT to land): does a card baked after other cards in one process read as the card baked alone?
// usage (from a flyDiy checkout, built): node <this> [--list] | node <this> --one <id> | node <this> --seq
//   prints one line per card: id <tab> fingerprint (sha1 of the baked spec, 12) <tab> empty kg <tab> cooling face
// node <this> (no args): alone (a fresh child per card) then the sequence in one process, and the table of differences.
const path = require('path'), fs = require('fs'), cp = require('child_process'), crypto = require('crypto');
const ROOT = process.cwd(), T = path.join(ROOT, 'tools');
const FILES = { cessna: 'builds/cessna172r_2026-11-08.json', floats: 'bugReports/cessnaFloatsWOrks.json',
  archaeopteryx_file: 'builds/archaeopteryx_2026-11-10.json', dc3: 'builds/candidates/dc3_2026-10.json' };
function ids() { const BJ = require(path.join(T, '_bake_joined.js')); const { D } = BJ.loadPanel();
  return D.ARCHETYPES.map(a => 'a:' + a.key).concat(Object.keys(FILES).map(k => 'f:' + k)); }
function specOf(id) { const BJ = require(path.join(T, '_bake_joined.js'));
  if (id.startsWith('a:')) { const { D } = BJ.loadPanel(); const a = D.ARCHETYPES.find(x => x.key === id.slice(2)); return D.designBake(a.sel, a.over); }
  const j = JSON.parse(fs.readFileSync(path.join(ROOT, FILES[id.slice(2)]), 'utf8')); return j.spec || j; }
function fp(id) { const BJ = require(path.join(T, '_bake_joined.js'));
  try { const r = BJ.bakeJoined(specOf(id)), s = r.spec;
    const h = crypto.createHash('sha1').update(JSON.stringify(s)).digest('hex').slice(0, 12);
    let kg = '-'; try { const C = require(path.join(T, 'flight_core.js')); const d = C.buildGen(JSON.parse(JSON.stringify(s)));
      let m = 0; for (const k in d.parts.ledger) if (!d.parts.ledger[k].payload) m += d.parts.ledger[k].mass; kg = m.toFixed(2); } catch (e) { kg = 'ERR'; }
    return id + '\t' + h + '\t' + kg + '\t' + ((s.cooling || {}).face == null ? '-' : s.cooling.face); }
  catch (e) { return id + '\tERR ' + String(e.message).slice(0, 80) + '\t-\t-'; } }
const a = process.argv.slice(2);
if (a[0] === '--list') { console.log(ids().join('\n')); }
else if (a[0] === '--one') { console.log(fp(a[1])); }
else if (a[0] === '--why') {
  // --why <id>: the baked spec alone (a fresh child) against the same card baked after every card before it in the list
  // (one process, the probe's own order), and the paths that differ (at most 40), with both values
  const id = a[1], self = __filename;
  const alone = JSON.parse(cp.execFileSync(process.execPath, ['--max-old-space-size=4096', self, '--dump', id], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 << 20 }).trim().split('\n').pop());
  const BJ = require(path.join(T, '_bake_joined.js')), L = ids();
  for (const k of L) { if (k === id) break; try { BJ.bakeJoined(specOf(k)); } catch (e) {} }
  const seq = JSON.parse(JSON.stringify(BJ.bakeJoined(specOf(id)).spec));
  const out = [];
  (function walk(x, y, at) { if (out.length >= 40) return;
    if (x && y && typeof x === 'object' && typeof y === 'object') { for (const k of new Set(Object.keys(x).concat(Object.keys(y)))) walk(x[k], y[k], at + '.' + k); return; }
    if (JSON.stringify(x) !== JSON.stringify(y)) out.push(at + '  alone ' + String(JSON.stringify(x)).slice(0, 90) + '  seq ' + String(JSON.stringify(y)).slice(0, 90)); })(alone, seq, id);
  console.log('WHY ' + id + ': ' + out.length + (out.length >= 40 ? '+' : '') + ' paths differ' + (out.length ? '\n  ' + out.join('\n  ') : ''));
}
else if (a[0] === '--keys') {
  // the per-build values: window keys whose value is a NEW object after a second card (a module keeps its reference)
  const SH = require(path.join(T, '_scene_headless.js')), W = SH.context().ctx, L = ids();
  fp(L[0]); const snap = {}; for (const k of Object.keys(W)) snap[k] = W[k];
  fp(L[1]);
  const SKIP = new Set(['CAGE_JOIN', 'CAGE_JOIN_PURE', 'CAGE_UI', 'CAGE_UI_LAZY', 'GARAGE_SPEC', 'QS_SEED_ENERGY', 'CAGE_IN_GAME']);
  console.log(Object.keys(W).filter(k => !SKIP.has(k) && typeof W[k] !== 'function' && W[k] !== snap[k] && (k in snap || true)).sort().join(','));
}
else if (a[0] === '--pre') {
  // --pre <id>: the cards before <id> (the last PROBE_N of them, default all), then <id>; PROBE_DEL's keys deleted before
  // each card; prints <id>'s line
  const SH = require(path.join(T, '_scene_headless.js')), W = SH.context().ctx, L = ids(), i = L.indexOf(a[1]);
  const N = +process.env.PROBE_N || i, DEL = (process.env.PROBE_DEL || '').split(',').filter(Boolean);
  for (const k of L.slice(Math.max(0, i - N), i).concat([a[1]])) { for (const d of DEL) { try { delete W[d]; } catch (e) {} }
    const line = fp(k); if (k === a[1]) console.log(line); }
}
else if (a[0] === '--bisect') (() => {
  // --bisect <id>: the smallest set of per-build keys whose deletion before each card gives <id> its ALONE reading
  const id = a[1], self = __filename;
  const run = (args, env) => cp.execFileSync(process.execPath, ['--max-old-space-size=4096', self].concat(args), { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], env: Object.assign({}, process.env, env || {}), maxBuffer: 64 << 20 }).trim().split('\n').pop();
  const hashOf = l => (l.split('\t')[1] || '');
  const alone = hashOf(run(['--one', id]));
  const keys = run(['--keys']).split(',').filter(Boolean);
  // the shortest prefix that still reads wrong (1, 2, 4 ... cards before it)
  const L = ids(), i = L.indexOf(id); let N = 1;
  while (N < i && hashOf(run(['--pre', id], { PROBE_N: N })) === alone) N *= 2;
  N = Math.min(N, i);
  const seq = hashOf(run(['--pre', id], { PROBE_N: N }));
  console.log('BISECT ' + id + ': alone ' + alone + ', after ' + N + ' card(s) ' + seq + ', ' + keys.length + ' candidate keys: ' + keys.join(' '));
  if (seq === alone) { console.log('  no carry-over within ' + N + ' cards'); return; }
  const test = S => hashOf(run(['--pre', id], { PROBE_N: N, PROBE_DEL: S.join(',') })) === alone;
  if (!test(keys)) { console.log('  deleting every candidate does NOT give the alone reading (the carry-over is elsewhere: module state)'); return; }
  let S = keys.slice();
  // halve while a half suffices, then drop one by one
  for (let more = true; more && S.length > 1;) { more = false; const h = S.length >> 1, A = S.slice(0, h), B = S.slice(h);
    if (test(A)) { S = A; more = true; } else if (test(B)) { S = B; more = true; } }
  for (const k of S.slice()) { if (S.length < 2) break; const R = S.filter(x => x !== k); if (test(R)) S = R; }
  console.log('  MINIMAL: deleting ' + S.join(' ') + ' gives the alone reading');
})();
else if (a[0] === '--twice') {
  // --twice <id> [prev]: (prev baked first, when given) then <id> baked THREE times in this process; prints the three hashes
  if (a[2]) fp(a[2]);
  const h = [fp(a[1]), fp(a[1]), fp(a[1])].map(l => l.split('\t')[1]);
  console.log(a[1] + '\t' + h.join('\t'));
}
else if (a[0] === '--settle') {
  // every card: alone (fresh) baked 3x, and after the card before it in the list baked 3x; does the 2nd/3rd bake agree?
  const L = ids(), self = __filename;
  const run = args => cp.execFileSync(process.execPath, ['--max-old-space-size=4096', self].concat(args), { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 << 20 }).trim().split('\n').pop().split('\t').slice(1);
  let conv = 0, settledSame = 0, firstSame = 0;
  for (let i = 0; i < L.length; i++) {
    const A = run(['--twice', L[i]]), B = i ? run(['--twice', L[i], L[i - 1]]) : A;
    const aStable = A[1] === A[2], bStable = B[1] === B[2], same2 = A[2] === B[2], same1 = A[0] === B[0];
    if (aStable && bStable) conv++; if (same2) settledSame++; if (same1) firstSame++;
    console.log(L[i].padEnd(22) + ' alone ' + A.join(' ') + ' | after ' + (L[i - 1] || '-') + ' ' + B.join(' ') + (same1 ? '' : '  FIRST-DIFF') + (same2 ? '' : '  SETTLED-DIFF') + (aStable && bStable ? '' : '  UNSTABLE'));
  }
  console.log('SETTLE ' + L.length + ' cards: first bake same ' + firstSame + ', third bake same ' + settledSame + ', stable by the 2nd bake ' + conv);
}
else if (a[0] === '--dump') { const BJ = require(path.join(T, '_bake_joined.js')); console.log(JSON.stringify(BJ.bakeJoined(specOf(a[1])).spec)); }
else if (a[0] === '--seq') {
  // PROBE_CLEAR (diagnostic only): before each card, 'datum' deletes the page's CAGE_DATUM and FLYDIY_CG_MODEL (the
  // previous build's measurements the layers read); 'all' deletes every window key a previous build added (the keys
  // the context had after loadPanel are kept)
  const CL = process.env.PROBE_CLEAR || '', L = ids();
  const SH = require(path.join(T, '_scene_headless.js')), W = SH.context().ctx, base = new Set(Object.keys(W));
  const added = new Set();
  for (const id of L) {
    if (CL === 'datum') { delete W.CAGE_DATUM; delete W.FLYDIY_CG_MODEL; }
    if (CL === 'all') for (const k of Object.keys(W)) if (!base.has(k)) { added.add(k); try { delete W[k]; } catch (e) {} }
    console.log(fp(id));
  }
  if (CL === 'all') console.error('ADDED ' + [...added].sort().join(' '));
}
else {
  const L = ids(), self = __filename, alone = {}, seq = {};
  for (const id of L) { const o = cp.execFileSync(process.execPath, ['--max-old-space-size=4096', self, '--one', id], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim().split('\n').pop(); alone[id] = o; }
  const so = cp.execFileSync(process.execPath, ['--max-old-space-size=4096', self, '--seq'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 << 20 }).trim().split('\n');
  for (const l of so) { const id = l.split('\t')[0]; if (alone[id] !== undefined) seq[id] = l; }
  let diff = 0;
  for (const id of L) { const same = alone[id] === seq[id]; if (!same) diff++;
    console.log((same ? 'SAME ' : 'DIFF ') + 'alone ' + alone[id] + (same ? '' : '\n     seq   ' + seq[id])); }
  console.log('PROBE ' + L.length + ' cards: ' + diff + ' read differently in the sequence than alone');
}
