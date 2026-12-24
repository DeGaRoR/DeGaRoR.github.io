// the brutus-1 full count on its BUILT tip: the six c6ff lists folded into FIVE (list 6's lines dealt to 1-5), no build
const fs = require('fs');
const REF = '88761dc5ad66' + require('child_process').execSync('git -C D:/Dev/DeGaRoR.github.io rev-parse 88761dc5a').toString().trim().slice(12);
const L = [1, 2, 3, 4, 5, 6].map(i => fs.readFileSync('reds-fullbr-' + i + '.txt', 'utf8').split('\n').filter(l => l.trim() && !l.startsWith('# JOB')));
const isBuild = l => l.startsWith('node tools/build.js');
const derOf = l => (l.match(/for n in ([0-9 ]+);/) || [])[1];
const six = L[5].filter(l => !isBuild(l) && !l.startsWith('node -e'));
const der6 = derOf(six.find(derOf)).trim().split(' ');
const rest6 = six.filter(l => !derOf(l));
const out = [];
for (let i = 0; i < 5; i++) {
  let lines = L[i].filter(l => !isBuild(l)).map(l => l.includes('--only=BUILT,COMMITHYGIENE') ? l.replace(/#.*$/, '# the tip as committed (88761dc5a is the train\'s BUILT commit: BUILT should pass)') : l);
  const add = der6.filter((n, j) => j % 5 === i);
  lines = lines.map(l => derOf(l) ? l.replace(/for n in ([0-9 ]+);/, (m, s) => 'for n in ' + (s.trim() + ' ' + add.join(' ')).trim() + ';').replace(/\d+ of 46/, (derOf(l).trim().split(' ').length + add.length) + ' of 46') : l);
  lines.push(...rest6.filter((l, j) => j % 5 === i));
  out.push(lines);
}
let tg = 0, td = 0;
out.forEach((lines, i) => { const g = lines.reduce((k, l) => { const m = l.match(/--only=([A-Z0-9_,-]+)/); return k + (m ? m[1].split(',').length : 0); }, 0);
  const d = lines.filter(derOf).reduce((k, l) => k + derOf(l).trim().split(' ').length, 0); tg += g; td += d;
  fs.writeFileSync('reds-fulltip-' + (i + 1) + '.txt', ['# JOB reds-fulltip-' + (i + 1) + ': ref=' + REF + ' cmd= (' + g + ' gates + DERIVED ' + d + ' of 46; each line is one command, run from flyDiy/, in this order; NO build: the ref is the train\'s built commit)', ...lines].join('\n') + '\n');
  console.log(i + 1, 'gates', g, 'derived', d, 'lines', lines.length); });
console.log('total gates', tg, '+ DERIVED planes', td, 'REF', REF);
