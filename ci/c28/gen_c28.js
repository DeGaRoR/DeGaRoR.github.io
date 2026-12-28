// gen_c28.js REF [FULL] [HALF]  (* A0 REDS, 28 Dec): the 28 Dec small update's full count. Every gate registered in REF's
// run_gates.js, once: the BOX set (GPU + timing + browser gates) to box_c28.txt for Assist, the rest dealt over FULL lists
// for the workers free at the start and HALF lists for the two that free later (W2, W5: half the load each), longest
// first by measured gate seconds (rr/b4/times.txt, Brutus-4's count); DERIVED's aeroplanes dealt the same way.
// Writes c28-N.txt (one command a line, from flyDiy/) and checks the set against REF's ids: none missing, none twice.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const REF = process.argv[2], FULL = +(process.argv[3] || 7), HALF = +(process.argv[4] || 2);
if (!/^[0-9a-f]{40}$/.test(REF || '')) { console.error('usage: node gen_c28.js <full SHA> [FULL] [HALF]'); process.exit(2); }
const D = __dirname, R = 'D:/Dev/DeGaRoR.github.io';
const git = (...a) => execFileSync('git', ['-C', R, ...a], { encoding: 'utf8', maxBuffer: 64 << 20 });
const has = p => { try { execFileSync('git', ['-C', R, 'cat-file', '-e', REF + ':flyDiy/' + p], { stdio: 'ignore' }); return true; } catch (e) { return false; } };
const RG = git('show', REF + ':flyDiy/tools/run_gates.js');
const ROWS = []; const IDS = new Set();
for (const l of RG.split('\n')) { const m = l.match(/^\s*\{ *id: *'([A-Z0-9_-]+)', *file: *'([^']+)'/); if (!m || IDS.has(m[1])) continue; IDS.add(m[1]);
  const n = k => +((new RegExp(k + ': *([\\d_]+)').exec(l) || [])[1] || '0').replace(/_/g, '');
  ROWS.push({ id: m[1], file: m[2], shards: n('shards') || 1, weight: n('weight') || 1, wall: n('wall'), alone: /shardAlone: *true/.test(l) }); }
const T = {}; for (const l of fs.readFileSync(path.join(D, '../rr/b4/times.txt'), 'utf8').split(/\r?\n/)) { const [g, s] = l.trim().split(/\s+/); if (g && s) T[g] = +s; }
const GPU = 'ASSETS BETA CARDS CREWLOAD DMGCERTCOST DMGFPS DMGPAGEW DMGSKINGPU DRAGROWS EDBUGS FLIGHTREC FLOATDUP FLYTANK FRAMECOST GARAGEBUGS-PAGE GARAGERES GEAR GFXLOOK HANDBOOK HBPHONE HONESTY HOUSEWORKER INSTANT INSTANTREL JOINPARITY LAZY MATONCE MEDIA MICRO NACLAG PAVEMENT PAVEXACT PHONETAP PRECISE RETRACT ROUNDTRIP TANKTAIL UISMOKE UISMOKE-PHONE UISMOKE-PHONEFLY WEARTAB'.split(' ');
const TIMING = 'BENCHTIME BIOME DUST PREMISES LOOKS ROCKMAP SHEETWORKER PILOTPAGE CLIMATE DEPOSITCOST DRIVE-TRIP HYDRODYN SNOWMUDFX TESTFIELD TOW DMGCERT DMGSCUFF'.split(' ');
// the gates a node-only cloud worker SKIPPED-BROWSER in the reds-rr / rrf counts (26 Dec) and tonight's jobs (GARAGEBUGS, NOCONES, COOKWAIT), + DMGDETERMINISM (its Chromium side)
const BROWSER = 'CLOUDSOFT DMGGLASS GARAGETAPS IMPSHARE TUTORFLY GARAGEBUGS NOCONES COOKWAIT DMGDETERMINISM PILOT SINKVIS CRASHCAM REALBAND CANDIDATES UPDATE PLANETHUMB'.split(' ');   // + Assist's Brutus-4 box set (28 Dec)
const BR_RE = /playwright|chromium|puppeteer|launchChrome|_page_node|page_host|newPage\(/i;
const code = f => { try { return git('show', REF + ':flyDiy/tools/' + f).replace(/^\s*\/\/.*$/mg, ''); } catch (e) { return ''; } };
const SEP = new Set(['BUILT', 'COMMITHYGIENE', 'DERIVED']);
const BOX = [], CLOUD = [];
for (const r of ROWS) { if (SEP.has(r.id)) continue;
  const br = GPU.includes(r.id) || TIMING.includes(r.id) || BROWSER.includes(r.id);
  r.s = T[r.id] != null ? T[r.id] : (r.wall ? r.wall * 2 : 60); r.src = T[r.id] != null ? 'b4' : (r.wall ? 'wall' : 'guess');
  (br ? BOX : CLOUD).push(r); }
// a line: heavy (>= 600 s), weight >= 3, sharded or alone-flagged gates run alone at --jobs=1; the rest in groups of <= 12 at --jobs=2
const solo = r => r.s >= 600 || r.weight >= 3 || r.shards > 1 || r.alone || ['OPENORDER', 'PILOTMATRIX', 'TOW', 'IMPSHARE', 'CLOUDSOFT'].includes(r.id);
const PLAYER = ['reproduction', 'story', 'original', 'wip'];
const DT = {}; for (const l of fs.readFileSync(path.join(D, '../derived_times.txt'), 'utf8').trim().split(/\r?\n/)) { const [n, b, s] = l.split(' '); DT[n] = Math.max(DT[n] || 0, +s + (b === 'load' ? 90 : 0)); }
const DER = JSON.parse(git('show', REF + ':flyDiy/builds/lists/plane_lists.json')).planes.filter(p => p.file && has(p.file) && !p.rides && PLAYER.includes(p.list)).map(p => ({ n: p.n, s: DT[p.n] || 400 }));
const L = [...Array(FULL).fill(1), ...Array(HALF).fill(0.5)].map((cap, k) => ({ k: k + 1, cap, w: 0, solo: [], grp: [], der: [] }));
const pick = () => L.reduce((a, b) => (b.w / b.cap < a.w / a.cap ? b : a));
const items = [...CLOUD.map(r => ({ r, c: solo(r) ? r.s : r.s / 2 })), ...DER.map(d => ({ d, c: d.s }))].sort((a, b) => b.c - a.c);
for (const it of items) { const t = pick(); t.w += it.c; if (it.d) t.der.push(it.d.n); else (solo(it.r) ? t.solo : t.grp).push(it.r); }
const BUILTL = 'node tools/run_gates.js --no-build --jobs=1 --verbose --only=BUILT,COMMITHYGIENE   # the tree as published (built): BUILT and COMMITHYGIENE on the exact tree';
const LONG = "node -e \"const f=require('fs');const a=f.readFileSync('tools/run_gates.js','utf8');const b=a.replace('job.gate.timeout || 1800_000','10800_000');if(a===b)process.exit(9);f.writeFileSync('tools/run_gates_long.js',b)\"   # an uncommitted 3 h-timer copy, made the same way on every worker; never committed";
const gl = (j, gs) => 'node tools/run_gates_long.js --no-build --jobs=' + j + ' --verbose --only=' + gs.join(',');
let tot = 0; const all = [];
for (const x of L) {
  const lines = ['# JOB c28-' + x.k + ': ref=' + REF + ' (' + (x.solo.length + x.grp.length) + ' gates + DERIVED ' + x.der.length + ' of ' + DER.length + '; ~' + (x.w / 3600).toFixed(1) + ' h; one command a line from flyDiy/, in order)'];
  if (x.k === 1) lines.push(BUILTL);
  lines.push(LONG);
  for (const r of x.solo.sort((a, b) => b.s - a.s)) lines.push(gl(1, [r.id]));
  const g = x.grp.sort((a, b) => b.s - a.s); for (let i = 0; i < g.length; i += 12) lines.push(gl(2, g.slice(i, i + 12).map(r => r.id)));
  if (x.der.length) lines.push('for n in ' + x.der.join(' ') + '; do echo "## DERIVED list:$n"; node --max-old-space-size=6144 tools/_derived_check.js --planes list:$n; echo "## exit $?"; done   # part of GATE DERIVED: an aeroplane red = DERIVED red');
  fs.writeFileSync(path.join(D, 'c28-' + x.k + '.txt'), lines.join('\n') + '\n');
  tot += x.solo.length + x.grp.length; all.push(...x.solo.map(r => r.id), ...x.grp.map(r => r.id));
  console.log('c28-' + x.k, 'cap', x.cap, 'gates', x.solo.length + x.grp.length, 'derived', x.der.length, '~h', (x.w / 3600).toFixed(2), 'longest', x.solo.slice(0, 3).map(r => r.id + ' ' + Math.round(r.s)).join(', '));
}
fs.writeFileSync(path.join(D, 'box_c28.txt'), '# BOX set on ' + REF + ' (browser / GPU / timing gates; Assist\'s box + 1060)\n' + BOX.map(r => r.id).sort().join(',') + '\n');
const dup = all.length - new Set(all).size, miss = [...IDS].filter(g => !SEP.has(g) && !all.includes(g) && !BOX.some(r => r.id === g));
const by = {}; for (const r of CLOUD) by[r.src] = (by[r.src] || 0) + 1;
console.log('ids', IDS.size, '| cloud', tot, '| box', BOX.length, '| + BUILT,COMMITHYGIENE,DERIVED (' + DER.length + ' planes) | total', tot + BOX.length + 3, '| dup', dup, '| missing', miss.join(',') || '-', '| times', JSON.stringify(by));
console.log('guessed > 120 s:', CLOUD.filter(r => r.src !== 'b4' && r.s > 120).map(r => r.id + ':' + r.src + ':' + r.s).join(' ') || '-');
