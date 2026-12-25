// gen_b3.js REF  (* A0 REDS, 25 Dec): the Brutus-3 full count, 9 lists (3 workers x 3), from the brutus-2 halves (fullb2/)
// re-dealt. The gates that never ran on the plane list (JOIN, JOINPARITY, UISMOKE, GARAGEIDS + DERIVED) open the FIRST list of
// each worker (1, 4, 7); the gates registered since brutus-2 are added; the set is checked against REF's run_gates.js ids.
// DERIVED's aeroplanes are read from REF's plane_lists.json the way _derived_check.js picks them (file present, not rides,
// a player list). Run from this folder with the b2_*.txt copies beside it and the repo at D:/Dev/DeGaRoR.github.io.
const fs = require('fs'), { execFileSync } = require('child_process');
const REF = process.argv[2]; if (!/^[0-9a-f]{40}$/.test(REF || '')) { console.error('usage: node gen_b3.js <full SHA>'); process.exit(2); }
const git = (...a) => execFileSync('git', ['-C', 'D:/Dev/DeGaRoR.github.io', ...a], { encoding: 'utf8', maxBuffer: 64 << 20 });
const exists = p => { try { execFileSync('git', ['-C', 'D:/Dev/DeGaRoR.github.io', 'cat-file', '-e', REF + ':flyDiy/' + p], { stdio: 'ignore' }); return true; } catch (e) { return false; } };
const IDS = new Set(git('show', REF + ':flyDiy/tools/run_gates.js').split('\n').map(l => (l.match(/^\s*\{ *id: *'([A-Z0-9_-]+)'/) || [])[1]).filter(Boolean));
const PRIO = [['TOUR'], ['SIZECORE', 'SIZING', 'CERTGATES'], ['FINKEEL', 'DMGMEMBERS']];   // the must-greens: lists 1 / 3 / 5 (A0 25 Dec)
const PRIOSET = new Set(PRIO.flat());
const BUILD = 'node tools/build.js   # physics-trial-4 is SOURCES ONLY: build here, testing only, NEVER commit the build';
const LONG = "node -e \"const f=require('fs');const a=f.readFileSync('tools/run_gates.js','utf8');const b=a.replace('job.gate.timeout || 1800_000','10800_000');if(a===b)process.exit(9);f.writeFileSync('tools/run_gates_long.js',b)\"";
const BUILTL = 'node tools/run_gates.js --no-build --jobs=1 --verbose --only=BUILT,COMMITHYGIENE   # BEFORE the build: the tree as committed (sources only: BUILT is expected red until Assist builds at merge)';
const gl = (jobs, gs, why) => 'node tools/run_gates_long.js --no-build --jobs=' + jobs + ' --verbose --only=' + gs.join(',') + (why ? '   # ' + why : '');
// 1. the brutus-2 gate lines, in order, the priority gates taken out
const lines = []; const seen = new Set(['BUILT', 'COMMITHYGIENE', 'DERIVED']);
const prioJobs = {};
for (const f of ['1a', '1b', '2a', '2b', '3a', '3b', '4a', '4b', '5a', '5b']) for (const l of fs.readFileSync('b2_' + f + '.txt', 'utf8').split('\n')) {
  const m = l.match(/^node tools\/run_gates_long\.js --no-build --jobs=([12]) --verbose --only=([A-Z0-9_,-]+) *(?:#\s*(.*))?$/); if (!m) continue;
  const gs = m[2].split(','); gs.filter(g => PRIOSET.has(g)).forEach(g => { prioJobs[g] = +m[1]; });
  const keep = gs.filter(g => !PRIOSET.has(g) && IDS.has(g)); keep.forEach(g => seen.add(g));
  if (keep.length) lines.push({ jobs: +m[1], gs: keep, why: m[3] || '' });
}
PRIO.flat().forEach(g => seen.add(g));
const fresh = [...IDS].filter(g => !seen.has(g)).sort();
if (fresh.length) lines.push({ jobs: 1, gs: fresh, why: 'registered since brutus-2' });
const gone = [...seen].filter(g => !IDS.has(g));
// 2. DERIVED's aeroplanes on REF
const PLAYER = ['reproduction', 'story', 'original', 'wip'];
const LISTS = JSON.parse(git('show', REF + ':flyDiy/builds/lists/plane_lists.json')).planes;
const DER = LISTS.filter(p => p.file && exists(p.file) && !p.rides && PLAYER.includes(p.list)).map(p => p.n);
// 3. the nine lists: 1/4/7 open with the priority line + a third of DERIVED; the rest dealt to the lightest list
const L = Array.from({ length: 9 }, () => ({ pre: [], body: [], w: 0, g: 0, d: [] }));
const W = l => l.gs.length * (l.jobs === 1 ? 2 : 1);
const PW = { TOUR: 40 };
[0, 2, 4].forEach((k, i) => {
  const gs = PRIO[i], jobs = Math.min(...gs.map(g => prioJobs[g] || 1));
  L[k].pre.push(gl(jobs, gs, 'FIRST: a must-green of the physics release (A0 25 Dec)')); L[k].g += gs.length; L[k].w += gs.reduce((a, g) => a + (PW[g] || 2), 0);
  const kd = [1, 3, 5][i]; L[kd].d = DER.filter((n, j) => j % 3 === i); L[kd].w += L[kd].d.length * 2;
});
for (const l of lines.slice().sort((a, b) => W(b) - W(a))) { const t = L.reduce((a, b) => (b.w < a.w ? b : a)); t.body.push(l); t.w += W(l); t.g += l.gs.length; }
const order = new Map(lines.map((l, i) => [l, i]));
let tot = 0;
L.forEach((x, k) => {
  const N = k + 1; x.body.sort((a, b) => order.get(a) - order.get(b));
  const der = x.d.length ? ['for n in ' + x.d.join(' ') + '; do echo "## DERIVED list:$n"; node --max-old-space-size=6144 tools/_derived_check.js --planes list:$n; echo "## exit $?"; done   # part of GATE DERIVED: an aeroplane a process, ' + x.d.length + ' of ' + DER.length + '; a row per aeroplane in summary.txt'] : [];
  const g = x.g + (N === 1 ? 2 : 0); tot += g;
  const out = ['# JOB reds-fullt4-' + N + ': ref=' + REF + ' cmd= (' + g + ' gates + DERIVED ' + x.d.length + ' of ' + DER.length + '; each line is one command, run from flyDiy/, in this order; BUILD first: the ref is sources only)',
    ...(N === 1 ? [BUILTL] : []), BUILD, LONG, ...x.pre, ...der, ...x.body.map(l => gl(l.jobs, l.gs, l.why))];
  fs.writeFileSync('reds-fullt4-' + N + '.txt', out.join('\n') + '\n');
  console.log(N, 'gates', g, 'derived', x.d.length, 'weight', x.w, 'lines', out.length - 1);
});
console.log('ids', IDS.size, 'listed', tot + 1, '(+ DERIVED as', DER.length, 'aeroplanes)', 'fresh', fresh.join(',') || '-', 'gone', gone.join(',') || '-');
