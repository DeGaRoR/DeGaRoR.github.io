// split.js N -> reds-fullb2-Na.txt / Nb.txt: build + node -e in both; list 1's pre-build BUILT,COMMITHYGIENE line first in half a only
const fs = require('fs'), N = process.argv[2];
const L = fs.readFileSync('reds-fullb2-' + N + '.txt', 'utf8').split('\n').filter(l => l.trim());
const head = L[0], body = L.slice(1);
const builtL = body.filter(l => l.includes('--only=BUILT,COMMITHYGIENE'));
const pre = body.filter(l => l.startsWith('node tools/build.js') || l.startsWith('node -e'));
const gates = body.filter(l => !pre.includes(l) && !builtL.includes(l));
const cnt = l => { const m = l.match(/--only=([A-Z0-9_,-]+)/); return m ? m[1].split(',').length : 0; };
const A = [], B = []; let ga = builtL.reduce((k, l) => k + cnt(l), 0), gb = 0, da = 0, db = 0;
for (const l of gates) { const d = l.match(/for n in ([0-9 ]+);/);
  if (d) { const ns = d[1].trim().split(' '), a = ns.filter((x, i) => i % 2 === 0), b = ns.filter((x, i) => i % 2 === 1); da = a.length; db = b.length;
    A.push(l.replace(d[1], a.join(' ')).replace(/\d+ of 46/, a.length + ' of 46')); B.push(l.replace(d[1], b.join(' ')).replace(/\d+ of 46/, b.length + ' of 46')); continue; }
  const c = cnt(l); if (ga <= gb) { A.push(l); ga += c; } else { B.push(l); gb += c; } }
const hd = (k, g, d) => head.replace('reds-fullb2-' + N + ':', 'reds-fullb2-' + N + k + ':').replace(/\(\d+ gates \+ DERIVED \d+ of 46/, '(' + g + ' gates (half of list ' + N + ') + DERIVED ' + d + ' of 46');
fs.writeFileSync('reds-fullb2-' + N + 'a.txt', [hd('a', ga, da), ...builtL, ...pre, ...A].join('\n') + '\n');
fs.writeFileSync('reds-fullb2-' + N + 'b.txt', [hd('b', gb, db), ...pre, ...B].join('\n') + '\n');
console.log(N, 'a', ga, da, 'b', gb, db);
