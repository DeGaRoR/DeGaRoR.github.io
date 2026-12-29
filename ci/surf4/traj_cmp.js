// traj_cmp.js <dirA> <dirB> -> per scenario: IDENTICAL (hash, frames) or the first 60-frame checkpoint that differs; ms med A / B (INFO)
const fs = require('fs'), path = require('path'), [dA, dB] = process.argv.slice(2); let bad = 0, n = 0;
for (const f of fs.readdirSync(dA).filter(x => x.endsWith('.json')).sort()) { n++;
  const A = JSON.parse(fs.readFileSync(path.join(dA, f))), Bp = path.join(dB, f);
  if (!fs.existsSync(Bp)) { bad++; console.log(A.scenario + ': MISSING on B'); continue; }
  const B = JSON.parse(fs.readFileSync(Bp));
  const msl = Object.keys(B.ms).map(w => w + ' ' + (A.ms[w] ? A.ms[w].med : '-') + '/' + B.ms[w].med + ' ms (' + B.ms[w].n + ')').join(', ');
  if (A.err || B.err) { bad++; console.log(A.scenario + ': ERROR A ' + (A.err || '-').split('\n')[0] + ' | B ' + (B.err || '-').split('\n')[0]); continue; }
  if (A.hash === B.hash && A.frames === B.frames) { console.log(A.scenario + ': IDENTICAL ' + A.frames + ' frames, hash ' + A.hash.slice(0, 16) + ' | phases ' + A.phases.map(p => p[0] + '@' + p[1]).join(' ') + ' | INFO ms after/before: ' + msl); continue; }
  let i = 0; while (i < A.ck.length && A.ck[i] === B.ck[i]) i++; bad++;
  console.log(A.scenario + ': DIFF frames ' + A.frames + '/' + B.frames + ', first differing checkpoint at frame ' + (i * 60) + '-' + (i * 60 + 59) + ' | end A ' + JSON.stringify(A.end) + ' B ' + JSON.stringify(B.end)); }
console.log('TRAJ SUMMARY ' + (bad ? 'DIFF/ERR ' + bad + ' of ' + n : 'IDENTICAL ' + n + ' of ' + n)); process.exit(bad ? 1 : 0);
