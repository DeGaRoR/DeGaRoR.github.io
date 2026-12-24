// the brutus-2 full count: the fulltip lists (untrimmed) on claude/a0-brutus-2 3d854a84c2, SOURCES ONLY -> build on the worker
const fs = require('fs');
const REF = '3d854a84c27e3d19210c3d96f2d6763cb9284177';
const BUILD = 'node tools/build.js   # brutus-2 is SOURCES ONLY: build here, testing only, NEVER commit the build';
const NEWG = ['EDITFAST', 'EDITFASTEQ', 'SNAPSAME'];
let tg = 0;
for (let i = 1; i <= 5; i++) {
  const L = fs.readFileSync('reds-fulltip-' + i + '.txt', 'utf8').split('\n').filter(l => l.trim() && !l.startsWith('# JOB'));
  const out = [];
  for (const l of L) {
    if (l.includes('--only=BUILT,COMMITHYGIENE')) { out.push(l.replace(/#.*$/, '# BEFORE the build: the tree as committed (sources only: BUILT is expected red until Assist builds at merge)')); out.push(BUILD); continue; }
    out.push(l);
  }
  if (i !== 1) out.unshift(BUILD);
  if (i === 5) out.push('node tools/run_gates_long.js --no-build --jobs=1 --verbose --only=' + NEWG.join(',') + '   # registered on brutus-2 (editfast-3, flybench-1 / SNAPSAME)');
  const g = out.reduce((k, l) => { const m = l.match(/--only=([A-Z0-9_,-]+)/); return k + (m ? m[1].split(',').length : 0); }, 0); tg += g;
  const d = out.filter(l => /for n in/.test(l)).reduce((k, l) => k + l.match(/for n in ([0-9 ]+);/)[1].trim().split(' ').length, 0);
  fs.writeFileSync('reds-fullb2-' + i + '.txt', ['# JOB reds-fullb2-' + i + ': ref=' + REF + ' cmd= (' + g + ' gates + DERIVED ' + d + ' of 46; each line is one command, run from flyDiy/, in this order; BUILD first: the ref is sources only)', ...out].join('\n') + '\n');
  console.log(i, g, d, out.length);
}
console.log('total', tg, '+ DERIVED');
