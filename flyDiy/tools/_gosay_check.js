#!/usr/bin/env node
// _gosay_check.js - GATE GOSAY (WS-804, A0 28 Dec: "In the Lab, Roll out always either starts or says why not"):
// THE ROLL-OUT THAT DOES NOT GO SAYS WHY, ON EVERY PATH.
//
// The HP's Lab, 28 Dec: Go pressed, nothing for 190 s, not a word. The early returns on the way out (the Go handler's and
// rollOut's) were silent. app.js goSay now says each one in the game's words: on a phone page in the test flight's own
// hand-off box (phoneFlyNote 'bad'), elsewhere on a plate over the garage's foot (#goSay); window.FLYDIY_GO_SAID keeps the
// last ({ why, text }). Held here in the page in node (tools/_page_node.js), each refusal REACHED ON PURPOSE:
//   DESKTOP, the Phone preset's garage (?gfx=laptop&boot=garagefirst, WS-451: the world held for Go - the Lab's own world path):
//     1  the empty stand (FLYDIY_GOSAY.standEmpty - the arrivals' own switch) and Go: the plate says there is no aeroplane on
//        the stand; the garage stays
//     2  a throw on the way out (GARAGE_SPEC.settleFloats, the first thing rollOut calls on a sync Go, made to throw): the plate
//        says it could not roll out, with the error's words; the garage stays
//     3  Go pressed again under the roll-out's own screen: 'loading' said (the loading screen's guard); and the first Go
//        rolls out (the shed left)
//   THE LAB'S PAGE (?profile=phone&phtrip=1&boot=garagefirst&phbehind=0 - the phone layout, the trip page, the world held):
//     4  the Go handler pressed by script (its button is HIDDEN in the phone layout - the hp_live16 case): it starts a roll-out
//        or says why, never nothing
//     5  a second Test while the first is still joining the world: the hand-off box says the field is still being made
//     6  the Test flight a player can see (#phFly, the tab bar's) leaves the garage and the aeroplane flies
//   THE PHONE'S GARAGE PAGE (?profile=phone: no world, GARAGE_ONLY):
//     7  the Go handler there hands off to the test flight (the page reloads on the test field) - not nothing
//   (roll-hold - a press with no screen up and the roll-out still holding - is said too; no player reaches it: the loading
//    screen's guard answers first, row 3)
// --selftest: one mutant of the served app.js per said refusal, each red on its own row, none inert.
//
//   node --max-old-space-size=8192 tools/_gosay_check.js [--selftest]   -> "GATE GOSAY: PASS|FAIL"
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), APPJS = path.join(ROOT, 'src', 'viewer', 'app.js');
const SELFTEST = process.argv.includes('--selftest');
const WIP = fs.readFileSync(path.join(ROOT, require('./_load_build.js').VALIDATED.cub.build), 'utf8');
let fails = 0, checks = 0;
const t00 = Date.now();
const ok = (c, m, why) => { checks++; if (!c) fails++; console.log((c ? '  ok     ' : '  FAIL   ') + m + (why ? '\n           ' + why : '')); return c; };
const log = s => console.log('  [+' + Math.round((Date.now() - t00) / 1000) + 's] ' + s);

// the served app.js (a mutant's): the node page reads its scripts with fs.readFileSync
let APP_TEXT = null;
const realRead = fs.readFileSync;
fs.readFileSync = function (p, ...a) {
  if (APP_TEXT != null && typeof p === 'string' && path.resolve(p) === path.resolve(APPJS)) { SERVED++; return a.length && a[0] ? APP_TEXT : Buffer.from(APP_TEXT, 'utf8'); }
  return realRead.call(this, p, ...a);
};
let SERVED = 0;

async function load(query) {
  const { openPage } = require('./_page_node.js');
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': WIP }, query });
  const W = P.win, R = { reload: 0, replace: 0 };
  try { W.location.reload = () => { R.reload++; }; W.location.replace = () => { R.replace++; }; } catch (e) {}
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
  await P.until(() => !!W.CAGE_UI, 60000);
  await P.until(() => false, 3000);
  return { P, W, R };
}
const inShed = W => !!(W.document.body && W.document.body.classList.contains('mode-ws'));
const said = W => { try { return W.FLYDIY_GO_SAID ? { why: W.FLYDIY_GO_SAID.why, text: W.FLYDIY_GO_SAID.text } : null; } catch (e) { return null; } };
const plate = W => { const e = W.document.getElementById('goSay'); return e && !e.hidden ? e.textContent : null; };
const note = W => { try { return W.PHONE_FLY_UX ? W.PHONE_FLY_UX.note() : null; } catch (e) { return null; } };
const trips = W => W.FLYDIY_TRIPS || [];
const simT = W => { try { const s = W.FLIGHT_PROBE && W.FLIGHT_PROBE.sim && W.FLIGHT_PROBE.sim(); return s ? +s.t || 0 : NaN; } catch (e) { return NaN; } };
const clear = W => { try { W.FLYDIY_GO_SAID = null; const e = W.document.getElementById('goSay'); if (e) e.hidden = true; } catch (e) {} };
const close = P => { try { P.close(); } catch (e) {} };

async function run() {
  const r = {};
  // ---- DESKTOP, the Phone preset's garage --------------------------------------------------------------------------------
  let { P, W, R } = await load('gfx=laptop&fleet=0&boot=garagefirst');
  try {
    const go = () => W.document.getElementById('bGo').onclick();
    // 1 the empty stand
    clear(W); W.FLYDIY_GOSAY.standEmpty(true); go(); await P.until(() => false, 300);
    r[1] = { said: said(W), plate: plate(W), shed: inShed(W) };
    W.FLYDIY_GOSAY.standEmpty(false); await P.until(() => false, 500);
    // 2 a throw on the way out
    clear(W);
    const GS = W.GARAGE_SPEC, keep = GS && GS.settleFloats;
    if (GS) GS.settleFloats = () => { throw new Error('gosay test throw'); };
    let threw = null; try { go(); } catch (e) { threw = String(e && e.message || e); }
    await P.until(() => false, 300);
    r[2] = { said: said(W), plate: plate(W), shed: inShed(W), threw };
    if (GS) { if (keep) GS.settleFloats = keep; else delete GS.settleFloats; }
    // 3 Go, then Go again under the roll-out's screen; the first one rolls out
    clear(W);
    const n0 = trips(W).length; go();
    const up = await P.until(() => W.BOOT.state !== 'gone' || !inShed(W), 60000);
    const under = W.BOOT.state !== 'gone';
    if (under) go();
    const s3 = said(W);
    const done = await P.until(() => { const L = trips(W), t = L[L.length - 1]; return L.length > n0 && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'; }, 900000);
    r[3] = { up: !!up, under, said: s3, rolled: !!done && !inShed(W) };
  } catch (e) { r.err1 = String(e && e.stack || e).slice(0, 400); }
  close(P);
  // ---- THE LAB'S PAGE --------------------------------------------------------------------------------------------------------
  ({ P, W, R } = await load('profile=phone&phtrip=1&fleet=0&boot=garagefirst&phbehind=0'));
  try {
    // 4 the Go handler by script (hidden in the phone layout): a roll-out begins, or a reason is said
    clear(W);
    const n0 = trips(W).length, G = W.FLYDIY_LAB && W.FLYDIY_LAB.gfS;
    const g0 = G ? { done: G.done, running: G.running, joining: G.joining } : null;
    W.document.getElementById('bGo').onclick();
    await P.until(() => false, 300);
    const began = trips(W).length > n0 || W.BOOT.state !== 'gone' || !inShed(W) || !!(G && (G.running || G.joining || (G.done && g0 && !g0.done)));
    r[4] = { said: said(W), began, note: note(W), boot: W.BOOT.state, g0, g1: G ? { done: G.done, running: G.running, joining: G.joining } : null };
    // (whatever 4 began, back to a still garage for 5 and 6)
    await P.until(() => W.BOOT.state === 'gone', 900000);
    if (!inShed(W)) { const b = W.document.getElementById('bHangar2'); if (b) b.click(); await P.until(() => inShed(W) && W.BOOT.state === 'gone', 900000); await P.until(() => false, 2000); }
    // 5 + 6: the Test a player can see, and a second Test while the first joins the world
    clear(W); try { W.PHONE_FLY_UX.down(); } catch (e) {}
    const fly = W.document.getElementById('phFly');
    r[6] = { shown: !!(fly && !fly.hidden) };
    const m0 = trips(W).length;
    if (fly && !fly.hidden) fly.click();
    const joining = await P.until(() => !!(G && G.joining), 30000);
    if (joining) { W.PHONE_FLY_UX.ask(); await P.until(() => false, 200); }
    r[5] = { joining: !!joining, said: said(W), note: note(W) };
    const done = await P.until(() => { const L = trips(W), t = L[L.length - 1]; return L.length > m0 && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'; }, 900000);
    const s0 = simT(W); await P.until(() => false, 4000); const s1 = simT(W);
    Object.assign(r[6], { rolled: !!done && !inShed(W), s0, s1 });
  } catch (e) { r.err2 = String(e && e.stack || e).slice(0, 400); }
  close(P);
  // ---- THE PHONE'S GARAGE PAGE (no world) --------------------------------------------------------------------------------------
  ({ P, W, R } = await load('profile=phone&fleet=0'));
  try {
    clear(W);
    W.document.getElementById('bGo').onclick();
    await P.until(() => R.reload > 0, 20000);
    r[7] = { reload: R.reload, said: said(W), note: note(W) };
  } catch (e) { r.err3 = String(e && e.stack || e).slice(0, 400); }
  close(P);
  return r;
}
const judge = r => ({
  1: !!(r[1] && r[1].said && r[1].said.why === 'stand-empty' && /no aeroplane on the stand/.test(r[1].plate || '') && r[1].shed),
  2: !!(r[2] && r[2].said && r[2].said.why === 'error' && /could not roll out \(gosay test throw\)/.test(r[2].plate || '') && r[2].shed && !r[2].threw),
  3: !!(r[3] && r[3].under && r[3].said && r[3].said.why === 'loading' && r[3].rolled),
  4: !!(r[4] && (r[4].began || (r[4].said && r[4].said.text))),
  5: !!(r[5] && r[5].joining && r[5].said && r[5].said.why === 'joining' && r[5].note && r[5].note.kind === 'bad' && /field is still being made/.test(r[5].note.text || '')),
  6: !!(r[6] && r[6].shown && r[6].rolled && r[6].s1 > r[6].s0),
  7: !!(r[7] && r[7].reload === 1),
});
const ROWS = {
  1: 'desktop: the empty stand and Go - the plate says there is no aeroplane on the stand, the garage stays',
  2: 'desktop: a throw on the way out - the plate says it could not roll out, with the error\'s words; the garage stays',
  3: 'desktop: Go again under the roll-out\'s screen says \'loading\'; the first Go rolls out',
  4: 'the Lab: the (hidden) Go handler starts a roll-out or says why - never nothing',
  5: 'the Lab: a second Test while the first joins the world - the hand-off box says the field is still being made',
  6: 'the Lab: the Test flight a player can see (#phFly) leaves the garage and the aeroplane flies',
  7: 'the phone\'s garage page (no world): the Go handler hands off to the test flight (the page reloads), not nothing',
};
const MUTANTS = [
  ['a', 'the empty stand silent', s => s.replace("{ goSay('stand-empty', 'There is no aeroplane on the stand to roll out. Put one on it first.'); return; }", 'return;'), 1],
  ['b', 'a throw not caught', s => s.replace("catch (e) { console.error('roll out:', e); goSay('error',", "catch (e) { throw e; goSay('error',"), 2],
  ['c', 'the loading screen\'s guard silent', s => s.replace("{ goSay('loading', 'A moment: the aeroplane is still being got ready.'); return; }", 'return;'), 3],
  ['d', 'joining silent', s => s.replace("{ goSay('joining', 'The aeroplane is already on its way out: the field is still being made.'); return; }", 'return;'), 5],
  ['e', 'the garage-only page silent', s => s.replace("if (GARAGE_ONLY) { if (!(typeof phoneFlyAsk === 'function' && phoneFlyAsk())) goSay(", "if (GARAGE_ONLY) { return; if (!(typeof phoneFlyAsk === 'function' && phoneFlyAsk())) goSay("), 7],
];
(async () => {
  console.log('THE ROLL-OUT THAT DOES NOT GO SAYS WHY (WS-804)');
  const r = await run();
  for (const k of ['err1', 'err2', 'err3']) if (r[k]) log('ERROR ' + k + ': ' + r[k]);
  const j = judge(r);
  for (const n of [1, 2, 3, 4, 5, 6, 7]) ok(j[n], n + ' ' + ROWS[n], JSON.stringify(r[n] || null));
  if (SELFTEST) {
    console.log('SELFTEST: one mutant of the served app.js per said refusal, each red on its own row, none inert');
    const src = realRead(APPJS, 'utf8');
    for (const [k, name, fn, n] of MUTANTS) {
      const m = fn(src);
      if (m === src) { ok(false, 'selftest ' + k + ': ' + name + ' is red (row ' + n + ')', 'INERT: the mutant changed nothing in app.js'); continue; }
      // a fresh node process per mutant would be cleaner; one process, the page re-required: the node page re-reads every script per openPage
      APP_TEXT = m; SERVED = 0;
      const mr = await run();
      APP_TEXT = null;
      if (!SERVED) { ok(false, 'selftest ' + k + ': ' + name + ' is red (row ' + n + ')', 'INERT: app.js was never read through the swap'); continue; }
      const mj = judge(mr);
      ok(mj[n] === false, 'selftest ' + k + ': ' + name + ' is red (row ' + n + ')', 'row ' + n + ' read ' + (mj[n] ? 'GREEN' : 'red') + ' ' + JSON.stringify(mr[n] || null).slice(0, 300));
    }
  }
  console.log(checks + ' checks, ' + fails + ' failed (' + Math.round((Date.now() - t00) / 1000) + ' s)');
  console.log('GATE GOSAY: ' + (fails ? 'FAIL' : 'PASS'));
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error('_gosay_check: ' + (e && e.stack || e)); console.log('GATE GOSAY: FAIL (threw)'); process.exit(1); });
