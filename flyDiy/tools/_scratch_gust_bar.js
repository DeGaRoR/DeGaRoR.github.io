// SCRATCH, never for master: A0's bar for the Rod boat under limits 1a, read off two _scratch_gust_leg.js results.
//   node _scratch_gust_bar.js <1a.json> <master.json> <calm|gust>
// How it is read, fixed on 16 Dec before any number was in: the phases both sides flew, in the air, before the touch on the water;
// nose = the whole range in a phase and the swing about the 3 s mean, elevator = the same two, each one's largest over those
// phases at most 1.25 x master's; growing = 1a's second half of the cruise leg over 1.25 x its first half; a stall = under 1.00 x
// the stall speed at the flap set; water contact = getting wet again before the last descent (CLIMB to BASE), and skips after it.
'use strict';
const fs = require('fs'), [fa, fb, tag] = process.argv.slice(2), A = JSON.parse(fs.readFileSync(fa)), B = JSON.parse(fs.readFileSync(fb)), K = 1.25, f = x => x == null ? '-' : x;
const L = [], res = {}, say = (k, ok, s) => { res[k] = ok; L.push((ok === null ? 'READ ' : ok ? 'HOLDS ' : 'FAILS ') + k + ': ' + s); };
const same = JSON.stringify(A.wind) === JSON.stringify(B.wind); say('0 the same wind', same, same ? 'identical' : JSON.stringify(A.wind) + ' / ' + JSON.stringify(B.wind));
say('1 the same outcome', A.end === B.end && A.outcome === B.outcome, '1a ' + A.end + ' ' + A.outcome + ', master ' + B.end + ' ' + B.outcome);
const ph = Object.keys(A.byPhase).filter(k => B.byPhase[k]), only = [...Object.keys(A.byPhase), ...Object.keys(B.byPhase)].filter(k => !ph.includes(k));
L.push('phases on both sides: ' + ph.join(' ') + (only.length ? '   ON ONE SIDE ONLY: ' + only.join(' ') : ''));
for (const k of ['noseRange', 'noseSwing', 'elevRange', 'elevSwing']) {
  const a = Math.max(...ph.map(p => A.byPhase[p][k])), b = Math.max(...ph.map(p => B.byPhase[p][k]));
  say('2 ' + k, a <= K * b, '1a ' + a + ', master ' + b + ', ratio ' + (b ? (a / b).toFixed(2) : '-') + '   per phase (1a/master): ' + ph.map(p => p + ' ' + A.byPhase[p][k] + '/' + B.byPhase[p][k]).join('  ')); }
for (const k of ['noseSwing', 'elevSwing']) { const g = X => X.cruise && !X.cruise.short ? [X.cruise.first[k], X.cruise.second[k]] : null, a = g(A), b = g(B);
  say('2 not growing, ' + k, a ? a[1] <= K * a[0] : null, '1a first/second half ' + (a ? a.join(' / ') : 'leg too short') + ', master ' + (b ? b.join(' / ') : 'leg too short')); }
L.push('per 10 s of the cruise leg [nose, elevator]: 1a ' + JSON.stringify((A.cruise || {}).per10s) + '  master ' + JSON.stringify((B.cruise || {}).per10s));
const st = X => Math.min(...Object.values(X.byPhase).map(p => p.overStall)), sa = st(A), sb = st(B); say('3 no new stall', !(sa < 1 && sb >= 1), 'slowest over the stall: 1a ' + sa + ', master ' + sb);
const E = X => X.wetAfterLift.filter(e => e[2] === 'wet'), mid = X => E(X).filter(e => /CLIMB|CROSSWIND|DOWNWIND|BASE|ENROUTE|ROUTE|INBOUND/.test(e[1])).length, n = X => E(X).length;
say('3 no new water contact', mid(A) <= mid(B) && n(A) <= n(B), 'wet again in the air phases 1a ' + mid(A) + ', master ' + mid(B) + '; all touches from lift-off to the stop 1a ' + n(A) + ', master ' + n(B));
L.push('take-off s: 1a ' + f(A.lift && A.lift.t) + ', master ' + f(B.lift && B.lift.t));
const v = Object.values(res); console.log('BAR ' + tag + ': ' + (v.includes(false) ? 'FAILS' : v.includes(null) ? 'NOT COMPLETE' : 'ALL HOLD') + '\n  ' + L.join('\n  '));
