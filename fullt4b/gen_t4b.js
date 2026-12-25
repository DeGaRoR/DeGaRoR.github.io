// gen_t4b.js (* A0 REDS, 25 Dec): trial-4b's first batch - the 75 gates that fly the autopilot (void on trial-4: the climb
// law withdrawn), TOUR first on list 1; SIZECORE,SIZING,CERTGATES first on list 2; the water gates (HYDRODYN, WATER, LAKEBED:
// the live-water split) first on list 3. Greedy by wall over 4 lists. Usage: node gen_t4b.js <ref> <flown ids file> <walls file>
const fs = require('fs'), REF = process.argv[2];
const ids = fs.readFileSync(process.argv[3], 'utf8').split(/\s+/).filter(Boolean);
const W = {}; for (const l of fs.readFileSync(process.argv[4], 'utf8').split('\n')) { const [k, v] = l.split(' '); if (k) W[k] = +v; }
const w = k => W[k] || 120, fixed = { TOUR: 0 }, bins = [[], [], [], []], load = [1500 * 2, 900, 600, 0];
for (const k of ids.filter(k => !(k in fixed)).sort((a, b) => w(b) - w(a))) { let j = 0; for (let i = 1; i < 4; i++) if (load[i] < load[j]) j = i; bins[j].push(k); load[j] += w(k); }
const head = n => [
  'node tools/run_gates.js --no-build --jobs=1 --verbose --only=BUILT,COMMITHYGIENE   # BEFORE the build (sources only: BUILT expected red)',
  'node tools/build.js   # physics-trial-4b is SOURCES ONLY: build here, testing only, NEVER commit the build',
  "node -e \"const f=require('fs');const a=f.readFileSync('tools/run_gates.js','utf8');const b=a.replace('job.gate.timeout || 1800_000','10800_000');if(a===b)process.exit(9);f.writeFileSync('tools/run_gates_long.js',b)\"   # the 3 h timer copy"];
const first = [['TOUR'], ['SIZECORE', 'SIZING', 'CERTGATES'], ['HYDRODYN', 'WATER', 'LAKEBED'], []];
for (let i = 0; i < 4; i++) {
  const L = ['# JOB reds-full4b-' + (i + 1) + ': ref=' + REF + ' (physics-trial-4b) cmd= (each line is one command, run from flyDiy/, in this order)'].concat(i === 0 ? head(i) : head(i).slice(1));
  if (first[i].length) L.push('node tools/run_gates_long.js --no-build --jobs=' + (i === 0 ? 2 : 1) + ' --verbose --only=' + first[i].join(',') + '   # FIRST (A0 25 Dec)');
  const B = bins[i].slice(); while (B.length) { const c = B.splice(0, 6); L.push('node tools/run_gates_long.js --no-build --jobs=2 --verbose --only=' + c.join(',')); }
  fs.writeFileSync('reds-full4b-' + (i + 1) + '.txt', L.join('\n') + '\n');
  console.log('list ' + (i + 1) + ': ' + (first[i].length + bins[i].length) + ' gates, ~' + Math.round(load[i] / 60 / 2) + ' min at jobs=2');
}
