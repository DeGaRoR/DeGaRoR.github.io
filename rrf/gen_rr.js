// gen_rr.js REF N  (* A0 REDS, 26 Dec): the reds-release full count. Every gate registered in REF's run_gates.js, once.
// The lines come from the brutus-3 lists (b3_1..9.txt, their --jobs grouping kept); the BOX set (Assist's GPU set + the
// timing gates + PILOTPAGE) is taken out to box_rr.txt; gates registered since are added; DERIVED's aeroplanes are dealt
// over all N lists; the set is checked against REF's ids (the lesson of 25 Dec: lists from the REGISTERED set).
const fs = require('fs'), { execFileSync } = require('child_process');
const REF = process.argv[2], N = +(process.argv[3] || 9);
if (!/^[0-9a-f]{40}$/.test(REF || '')) { console.error('usage: node gen_rr.js <full SHA> [N]'); process.exit(2); }
const git = (...a) => execFileSync('git', ['-C', 'D:/Dev/DeGaRoR.github.io', ...a], { encoding: 'utf8', maxBuffer: 64 << 20 });
const exists = p => { try { execFileSync('git', ['-C', 'D:/Dev/DeGaRoR.github.io', 'cat-file', '-e', REF + ':flyDiy/' + p], { stdio: 'ignore' }); return true; } catch (e) { return false; } };
const IDS = new Set(git('show', REF + ':flyDiy/tools/run_gates.js').split('\n').map(l => (l.match(/^\s*\{ *id: *'([A-Z0-9_-]+)'/) || [])[1]).filter(Boolean));
const GPU = 'ASSETS BETA CARDS CREWLOAD DMGCERTCOST DMGFPS DMGPAGEW DMGSKINGPU DRAGROWS EDBUGS FLIGHTREC FLOATDUP FLYTANK FRAMECOST GARAGEBUGS-PAGE GARAGERES GEAR GFXLOOK HANDBOOK HBPHONE HONESTY HOUSEWORKER INSTANT INSTANTREL JOINPARITY LAZY MATONCE MEDIA MICRO NACLAG PAVEMENT PAVEXACT PHONETAP PRECISE RETRACT ROUNDTRIP TANKTAIL UISMOKE UISMOKE-PHONE UISMOKE-PHONEFLY WEARTAB'.split(' ');
const TIMING = 'BENCHTIME BIOME DUST PREMISES LOOKS ROCKMAP SHEETWORKER PILOTPAGE'.split(' ');
const BOX = new Set([...GPU, ...TIMING]);
const SEP = new Set(['BUILT', 'COMMITHYGIENE', 'DERIVED']);
const BUILD = 'node tools/build.js   # the release tree is SOURCES ONLY: build here, testing only, NEVER commit the build';
const LONG = "node -e \"const f=require('fs');const a=f.readFileSync('tools/run_gates.js','utf8');const b=a.replace('job.gate.timeout || 1800_000','10800_000');if(a===b)process.exit(9);f.writeFileSync('tools/run_gates_long.js',b)\"";
const BUILTL = 'node tools/run_gates.js --no-build --jobs=1 --verbose --only=BUILT,COMMITHYGIENE   # BEFORE the build: the tree as committed (sources only: BUILT is expected red until Assist builds)';
const gl = (jobs, gs, why) => 'node tools/run_gates_long.js --no-build --jobs=' + jobs + ' --verbose --only=' + gs.join(',') + (why ? '   # ' + why : '');
const lines = [], seen = new Set();
for (let i = 1; i <= 9; i++) for (const l of fs.readFileSync('b3_' + i + '.txt', 'utf8').split('\n')) {
  const m = l.match(/^node tools\/run_gates(?:_long)?\.js --no-build --jobs=([12]) --verbose --only=([A-Z0-9_,-]+)/); if (!m) continue;
  const keep = m[2].split(',').filter(g => IDS.has(g) && !BOX.has(g) && !SEP.has(g) && !seen.has(g)); keep.forEach(g => seen.add(g));
  if (keep.length) lines.push({ jobs: +m[1], gs: keep });
}
const fresh = [...IDS].filter(g => !seen.has(g) && !BOX.has(g) && !SEP.has(g)).sort();
if (fresh.length) lines.push({ jobs: 1, gs: fresh, why: 'registered since brutus-3' });
const PLAYER = ['reproduction', 'story', 'original', 'wip'];
const DER = JSON.parse(git('show', REF + ':flyDiy/builds/lists/plane_lists.json')).planes.filter(p => p.file && exists(p.file) && !p.rides && PLAYER.includes(p.list)).map(p => p.n);
const L = Array.from({ length: N }, () => ({ body: [], w: 0, g: 0, d: [] }));
L.forEach((x, k) => { x.d = DER.filter((n, j) => j % N === k); x.w += x.d.length * 2; });
const W = l => l.gs.length * (l.jobs === 1 ? 2 : 1);
for (const l of lines.slice().sort((a, b) => W(b) - W(a))) { const t = L.reduce((a, b) => (b.w < a.w ? b : a)); t.body.push(l); t.w += W(l); t.g += l.gs.length; }
const order = new Map(lines.map((l, i) => [l, i])); let tot = 0;
L.forEach((x, k) => {
  const n = k + 1; x.body.sort((a, b) => order.get(a) - order.get(b));
  const der = x.d.length ? ['for n in ' + x.d.join(' ') + '; do echo "## DERIVED list:$n"; node --max-old-space-size=6144 tools/_derived_check.js --planes list:$n; echo "## exit $?"; done   # part of GATE DERIVED: an aeroplane red = DERIVED red'] : [];
  tot += x.g;
  const out = ['# JOB reds-rr-' + n + ': ref=' + REF + ' cmd= (' + x.g + ' gates + DERIVED ' + x.d.length + ' of ' + DER.length + '; each line one command from flyDiy/, in order; BUILD first)',
    ...(n === 1 ? [BUILTL] : []), BUILD, LONG, ...der, ...x.body.map(l => gl(l.jobs, l.gs, l.why))];
  fs.writeFileSync('reds-rr-' + n + '.txt', out.join('\n') + '\n');
  console.log(n, 'gates', x.g, 'derived', x.d.length, 'weight', x.w, 'lines', out.length - 1);
});
const box = [...BOX].filter(g => IDS.has(g)).sort();
fs.writeFileSync('box_rr.txt', '# BOX set for Assist on ' + REF + ' (after its build): the GPU set + the timing gates, box alone, unpinned\n' + box.join(',') + '\n');
const missing = [...IDS].filter(g => !seen.has(g) && !BOX.has(g) && !SEP.has(g) && !fresh.includes(g));
console.log('ids', IDS.size, '| cloud', tot, '+ BUILT,COMMITHYGIENE + DERIVED (' + DER.length + ' aeroplanes) | box', box.length, '| fresh', fresh.join(',') || '-', '| missing', missing.join(',') || '-', '| total', tot + 3 + box.length);
