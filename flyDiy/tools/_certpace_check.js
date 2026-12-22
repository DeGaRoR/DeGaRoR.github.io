'use strict';
// GATE CERTPACE (WS-453, Perf Lead, 22 Dec 2026): THE CERTIFICATE WAITS WHILE THE FLIGHT IS BEHIND REAL TIME.
// The user's EliteBook log (i5-7xxxU, 2 cores / 4 threads; ?profile=phone, the Cub): the certificate asked at the roll-out
// (G1831) ran 270 s on the bench's thread and the first flight's physics step was 95 ms (27 % of real time) until it
// finished - then 25 ms within the same 15 s ("suddenly got smoother physics"). app.js certPace holds the job BETWEEN TWO OF
// ITS CASES (bench_worker.js 'pace') while the physics worker reports a dilation under 0.95, and lets it go in the garage
// or after 5 s at real time. This gate holds, without a browser:
//   1. the worker's side: the real benchWorkerBody, run on fake timers with a five-case certificate - held, no case moves
//      however long; let go, it finishes and posts its answer once; a 'pace' never replaces the job in flight;
//   2. the page's side: the real certPace (extracted from app.js), run on stubs - a flight at real time never holds; behind,
//      one hold; 4 s back at real time still held, past 5 s let go; the garage lets go at once; a replaced job starts unheld;
//   3. the wiring: the frame calls it while a certificate is on its way.
// usage: node tools/_certpace_check.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const app = fs.readFileSync(path.join(ROOT, 'src/viewer/app.js'), 'utf8');
const BWsrc = fs.readFileSync(path.join(ROOT, 'src/viewer/bench_worker.js'), 'utf8');
let bad = 0;
const ok = (c, what, more) => { console.log((c ? '  ok   ' : '  FAIL ') + what + (more ? '  (' + more + ')' : '')); if (!c) bad++; };

// ---- 1. the worker's side ----
{
  const BW = require(path.join(ROOT, 'src/viewer/bench_worker.js'));
  const timers = [], posted = [];
  let steps = 0;
  const fakeBW = { benchCertSteps: function* () { for (let i = 0; i < 5; i++) { steps++; yield 'case' + i; } return { kind: 'cert', seq: 1, Ft: new Float64Array(1), Fc: new Float64Array(1) }; } };
  const self = {};
  const ctx = { self, postMessage: m => posted.push(m), setTimeout: (f) => { timers.push(f); return timers.length; }, performance: { now: () => 0 }, Date };
  vm.createContext(ctx);
  vm.runInContext('(' + BW.benchWorkerBody.toString() + ')(CORE, BW);', Object.assign(ctx, { CORE: {}, BW: fakeBW }));
  const tick = n => { for (let i = 0; i < n && timers.length; i++) timers.shift()(); };
  self.onmessage({ data: { kind: 'cert', spec: {}, seq: 1 } });
  tick(1);
  const s0 = steps;
  self.onmessage({ data: { kind: 'pace', hold: true } });
  tick(200);
  const s1 = steps, pend = timers.length;
  ok(s0 === 2 && s1 === s0 && pend === 1 && posted.length === 0, '1a held between two cases: no case moves over 200 turns, the job kept on a timer, nothing posted', 'cases ' + s0 + ' -> ' + s1 + ', timers ' + pend + ', posted ' + posted.length);
  self.onmessage({ data: { kind: 'pace', hold: false } });
  tick(50);
  ok(steps === 5 && posted.length === 1 && posted[0].kind === 'cert' && timers.length === 0, '1b let go: it finishes and posts its answer once', 'cases ' + steps + ', posted ' + posted.length);
  ok(/if \(job\.kind === 'pace'\) \{ held = !!job\.hold; return; \}/.test(BWsrc), '1c a \'pace\' only paces: it returns before any job is replaced');
}

// ---- 2. the page's side ----
{
  const m = /\n  let certHeld = [\s\S]*?\n  function certPace\(\) \{\n[\s\S]*?\n  \}\n/.exec(app);
  ok(!!m, '2. certPace found in app.js');
  if (m) {
    const env = { t: 0, garage: false, perf: { live: true, dil: 1 }, job: null, posts: [], events: [] };
    const fn = new Function('E', `
      let certJob = null, inGarage = false;
      const perfNow = () => E.t;
      const SIMW = { perf: () => E.perf };
      const window = { FLIGHT_REC: { event: (k, ms, d) => E.events.push([k, ms, d]) } };
      ${m[0]}
      return { run: () => { certJob = E.job; inGarage = E.garage; certPace(); }, held: () => certHeld, holds: () => certHolds, heldMs: () => certHeldMs };`);
    const P = fn(env);
    const mk = () => ({ w: { post: j => env.posts.push(j) } });
    const frames = (sec, set) => { const n = Math.round(sec * 30); for (let i = 0; i < n; i++) { env.t += 1000 / 30; if (set) set(); P.run(); } };
    env.job = mk();
    frames(10);
    ok(env.posts.length === 0 && !P.held(), '2a a flight at real time (dilation 1) never holds it', env.posts.length + ' posts');
    env.perf = { live: true, dil: 0.5 }; frames(20);
    ok(env.posts.length === 1 && env.posts[0].kind === 'pace' && env.posts[0].hold === true && P.held() && P.holds() === 1, '2b behind real time (dilation 0.5): one hold, posted once over 20 s', JSON.stringify(env.posts));
    env.perf = { live: true, dil: 1 }; frames(4);
    ok(env.posts.length === 1 && P.held(), '2c back at real time for 4 s: still held');
    frames(1.5);
    ok(env.posts.length === 2 && env.posts[1].hold === false && !P.held(), '2d past 5 s at real time: let go (a quick machine runs it as before)', JSON.stringify(env.posts[1]));
    env.perf = { live: true, dil: 0.4 }; frames(2);
    env.garage = true; frames(0.1);
    ok(env.posts.length === 4 && env.posts[2].hold === true && env.posts[3].hold === false && !P.held(), '2e held again, then the garage lets it go at once', env.posts.length + ' posts');
    env.garage = false; env.perf = { live: true, dil: 0.4 }; frames(1);
    const n0 = env.posts.length;
    env.job = mk(); frames(0.1);
    ok(n0 === 5 && P.held() && env.posts.length === 6 && env.posts[5].hold === true, '2f a replaced job (a new thread, unheld) is held afresh, not believed held', n0 + ' -> ' + env.posts.length);
    env.job = null; frames(0.1);
    ok(!P.held() && P.heldMs() > 0 && env.events.some(e => e[0] === 'cert' && /held/.test(e[2])) && env.events.some(e => e[0] === 'cert' && /let go/.test(e[2])), '2g a finished job clears the hold; the holds are in the flight log (\'cert\' events) and counted', 'held ' + Math.round(P.heldMs()) + ' ms over ' + P.holds() + ' holds');
  }
}

// ---- 3. the wiring ----
ok(/simwRan = -1;[^\n]*\n    if \(certJob\) certPace\(\);/.test(app), '3a the frame paces the certificate while one is on its way');
ok(/window\.CERT_STATE = \(\) => \(\{[^\n]*held: certHeld, holds: certHolds, heldMs:/.test(app), '3b CERT_STATE says whether it is held, how often and for how long');

console.log('GATE CERTPACE: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS'));
process.exit(bad ? 1 : 0);
