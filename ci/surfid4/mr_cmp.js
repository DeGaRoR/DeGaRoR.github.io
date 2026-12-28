// mr_cmp.js <new.json> <old.json> <tag> [--want-mut=<id>] - the ceiling's verdict. exit 0: no rectangle where the ground
// stands over the NEW ceiling, the old one's excess no more than OLD_ROUND, and new <= old + NEW_EPS on every rectangle both
// bound; 1: any of those broken (RED); 2: ERROR (an error on either side, an empty set, the rectangles not the same, a wrong marker)
// (surfid-4b, A0 28 Dec - the two tolerances, each with its reason, the counts printed either way:
//  NEW_EPS = 1e-6 m + 1e-9: the new ceiling is the clipped corners' highest + MR_EPS (1e-6 m, 19_terrain_codec.js) - where the
//   highest reading IS a vertex the old one counts, new = old + 1e-6 by design (surfid-4: 1 164 + 259 rectangles, worst 1.000e-6);
//   anything past 1e-6 + 1e-9 (the float rounding of heights of ~1e3 m: 1e-13) is a real finding.
//  OLD_ROUND = 1e-9 m: the old ceiling (the highest vertex) is under the sampler's own bilinear rounding by up to 5.7e-14 m
//   (surfid-4: 97 of 24 000); the solver's skip stands 1e-6 m over the ceiling (30_solver hbH = H + GC_MARGIN + 1e-6), so
//   such an excess skips no contact. Past 1e-9 it would be a finding about the LIVE ceiling - RED.)
const NEW_EPS = 1e-6 + 1e-9, OLD_ROUND = 1e-9;
const fs = require('fs'), [fn, fo, tag] = process.argv.slice(2), wm = (process.argv.find(s => s.startsWith('--want-mut=')) || '').slice(11) || null;
const N = JSON.parse(fs.readFileSync(fn)), O = JSON.parse(fs.readFileSync(fo));
const err = m => { console.log(tag + ' ERROR ' + m); process.exit(2); };
if (N.err || O.err) err('new ' + (N.err || '-').split('\n')[0] + ' | old ' + (O.err || '-').split('\n')[0]);
if (wm && N.mut !== wm) err('the new side ran core marker ' + N.mut + ', not ' + wm);
if (!wm && N.mut) err('the new side ran a doctored core (' + N.mut + ')');
if (O.maxrect !== 'old') err('the old side ran maxrect=' + O.maxrect);
let red = 0;
for (const k of ['ISL', 'WORLD']) {
  const a = N.sets[k], b = O.sets[k];
  if (!a || !b || !a.n || !b.n) err(k + ': an empty set');
  if (a.mx.length !== b.mx.length) err(k + ': not the same rectangles');
  let le = 0, lt = 0, gt = 0, gtEps = 0, worstGt = 0; const sn = [], so = [];
  for (let i = 0; i < a.B.length; i++) {
    if (a.B[i] === null || b.B[i] === null) continue;
    if (a.mx[i] !== b.mx[i]) err(k + ': rectangle ' + i + ' read another ground (' + a.mx[i] + ' / ' + b.mx[i] + ')');
    le++; if (a.B[i] < b.B[i]) lt++; if (a.B[i] > b.B[i]) { worstGt = Math.max(worstGt, a.B[i] - b.B[i]); if (a.B[i] > b.B[i] + NEW_EPS) gt++; else gtEps++; }
    sn.push(a.B[i] - a.mx[i]); so.push(b.B[i] - b.mx[i]);
  }
  const q = (v, p) => { const s = v.slice().sort((x, y) => x - y); return s.length ? +s[Math.min(s.length - 1, Math.floor(s.length * p))].toFixed(4) : null; };
  const oldBad = b.bad > 0 && b.worst > OLD_ROUND;
  const bad = a.bad > 0 || oldBad || gt > 0; if (bad) red++;
  console.log(tag + ' ' + k + ': ' + (bad ? 'RED' : 'OK') + ' - ' + a.n + ' rectangles (' + a.inf + ' no ceiling), ' + a.reads + ' reads; ground over the NEW ceiling: ' + a.bad +
    (a.bad ? ' (worst ' + a.worst.toExponential(3) + ' m, e.g. ' + JSON.stringify(a.ex[0]) + ')' : '') + '; over the OLD: ' + b.bad + (b.bad ? ' (worst ' + b.worst.toExponential(3) + ' m: ' + (oldBad ? 'PAST the rounding ' + OLD_ROUND : 'rounding, under ' + OLD_ROUND + ' - the skip\'s own +1e-6 covers it') + '; where, [ax, az, bx, bz, ceiling, highest]: ' + JSON.stringify(b.ex.slice(0, 3)) + ')' : '') +
    '; new > old: ' + (gt + gtEps) + ' (' + gtEps + ' within the design\'s +1e-6, ' + gt + ' past it; worst ' + worstGt.toExponential(4) + ' m)' +
    '; new < old on ' + lt + ' of ' + le + ' | slack (ceiling - highest reading) median new ' + q(sn, 0.5) + ' / old ' + q(so, 0.5) + ' m, p90 ' + q(sn, 0.9) + ' / ' + q(so, 0.9) + ', max ' + q(sn, 1) + ' / ' + q(so, 1));
}
console.log(tag + ' SUMMARY ' + (red ? 'RED ' + red + ' of 2 sets' : 'OK 2 of 2 sets: the ceiling bounds the ground, never above the old'));
process.exit(red ? 1 : 0);
