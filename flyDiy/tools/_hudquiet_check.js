#!/usr/bin/env node
// _hudquiet_check.js - GATE HUDQUIET (WS-823, A0 29 Dec: a weak phone's garage at 3-4 pictures a second): THE GARAGE WRITES NO
// FLIGHT READOUT.
// The flight's HUD (#ui) is only visibility:hidden in the shed (editor.css: the minimap keeps its box), so hud()'s readouts
// written there at 10 Hz (~70 writes a second: airspeed / altitude / VS texts, the gear, the skip button, the hands) dirtied the
// whole page's layout for nobody. app.js hud() now returns in the garage after the open flyout's live rows (hudFly). Held in the
// page in node (tools/_page_node.js), every element under #ui spied (textContent, innerHTML, hidden, disabled, className, and
// style / classList calls), on the Phone preset's desktop garage (?gfx=laptop: no idle hold, so the loop draws all the time):
//   1  6 s of the garage DRAWING (the renderer's frame count moving): 0 writes under #ui
//   2  Go, the roll-out done, the aeroplane flying: 3 s of flight write the readouts again (more than 10 writes, the airspeed's own)
// --selftest: 2 mutants of the served app.js (the garage's return gone -> row 1 red; the return taken in flight too -> row 2 red).
//
//   node --max-old-space-size=8192 tools/_hudquiet_check.js [--selftest]   -> "GATE HUDQUIET: PASS|FAIL"
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), APPJS = path.join(ROOT, 'src', 'viewer', 'app.js');
const SELFTEST = process.argv.includes('--selftest');
const WIP = fs.readFileSync(path.join(ROOT, require('./_load_build.js').VALIDATED.cub.build), 'utf8');
let fails = 0, checks = 0;
const t00 = Date.now();
const ok = (c, m, why) => { checks++; if (!c) fails++; console.log((c ? '  ok     ' : '  FAIL   ') + m + (why ? '\n           ' + why : '')); return c; };
const log = s => console.log('  [+' + Math.round((Date.now() - t00) / 1000) + 's] ' + s);

let APP_TEXT = null, SERVED = 0;
const realRead = fs.readFileSync;
fs.readFileSync = function (p, ...a) {
  if (APP_TEXT != null && typeof p === 'string' && path.resolve(p) === path.resolve(APPJS)) { SERVED++; return a.length && a[0] ? APP_TEXT : Buffer.from(APP_TEXT, 'utf8'); }
  return realRead.call(this, p, ...a);
};

// every element under #ui: its writes counted (by element id), the page's own setters still run
function spy(W) {
  const C = { n: 0, by: {} }, hit = e => { C.n++; const k = e.id || e.className || e.tagName; C.by[k] = (C.by[k] || 0) + 1; };
  const ui = W.document.getElementById('ui'); if (!ui) return null;
  const all = [ui]; for (let i = 0; i < all.length; i++) for (const c of (all[i].children || [])) all.push(c);
  const find = (o, k) => { for (let p = Object.getPrototypeOf(o); p; p = Object.getPrototypeOf(p)) { const d = Object.getOwnPropertyDescriptor(p, k); if (d) return d; } return null; };
  for (const e of all) {
    for (const k of ['textContent', 'innerHTML', 'hidden', 'disabled', 'className']) {
      const d = find(e, k); if (!d || !d.set) continue;
      Object.defineProperty(e, k, { configurable: true, get() { return d.get ? d.get.call(this) : undefined; }, set(v) { hit(this); d.set.call(this, v); } });
    }
    if (e.classList) for (const m of ['add', 'remove', 'toggle']) { const f = e.classList[m]; if (typeof f === 'function') e.classList[m] = function (...a) { hit(e); return f.apply(this, a); }; }
    if (e.style && typeof e.style.setProperty === 'function') { const f = e.style.setProperty; e.style.setProperty = function (...a) { hit(e); return f.apply(this, a); }; }
  }
  C.elements = all.length;
  return C;
}
const frames = W => { try { return W.FLYDIY_RENDERER.info.render.frame; } catch (e) { return null; } };
const inShed = W => !!(W.document.body && W.document.body.classList.contains('mode-ws'));
const trips = W => W.FLYDIY_TRIPS || [];
const simT = W => { try { const s = W.FLIGHT_PROBE && W.FLIGHT_PROBE.sim && W.FLIGHT_PROBE.sim(); return s ? +s.t || 0 : NaN; } catch (e) { return NaN; } };

async function run() {
  const r = {};
  const { openPage } = require('./_page_node.js');
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': WIP }, query: 'gfx=laptop&fleet=0&boot=garagefirst' });
  const W = P.win;
  try { W.location.reload = () => {}; W.location.replace = () => {}; } catch (e) {}
  try {
    await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
    await P.until(() => !!W.CAGE_UI, 60000);
    await P.until(() => false, 3000);
    const C = spy(W);
    if (!C) { r.err = 'no #ui'; return r; }
    const f0 = frames(W), n0 = C.n; await P.until(() => false, 6000);
    r[1] = { shed: inShed(W), drawn: frames(W) - f0, writes: C.n - n0, by: Object.assign({}, C.by), elements: C.elements };
    // 2 the flight
    C.by = {}; const m0 = trips(W).length;
    W.document.getElementById('bGo').onclick();
    const done = await P.until(() => { const L = trips(W), t = L[L.length - 1]; return L.length > m0 && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'; }, 900000);
    await P.until(() => false, 1000);
    const s0 = simT(W), n1 = C.n; await P.until(() => false, 3000);
    r[2] = { rolled: !!done && !inShed(W), s0, s1: simT(W), writes: C.n - n1, ias: (C.by['r-ias'] || 0), top: Object.entries(C.by).sort((a, b) => b[1] - a[1]).slice(0, 6) };
  } catch (e) { r.err = String(e && e.stack || e).slice(0, 400); }
  try { P.close(); } catch (e) {}
  return r;
}
const judge = r => ({
  1: !!(r[1] && r[1].shed && r[1].drawn > 30 && r[1].writes === 0),
  2: !!(r[2] && r[2].rolled && r[2].s1 > r[2].s0 && r[2].writes > 10 && r[2].ias > 0),
});
const ROWS = {
  1: 'the garage drawing for 6 s: no write under the flight\'s HUD (#ui)',
  2: 'Go, flying for 3 s: the readouts written again (the airspeed\'s own among them)',
};
const MUTANTS = [
  ['a', 'the garage\'s return gone', s => s.replace('    if (inGarage) { if (instOn) hudFly(sim.out); return; }\n', ''), 1],
  ['b', 'the return in flight too', s => s.replace('    if (inGarage) { if (instOn) hudFly(sim.out); return; }\n', '    if (true) { if (instOn) hudFly(sim.out); return; }\n'), 2],
];
(async () => {
  console.log('THE GARAGE WRITES NO FLIGHT READOUT (WS-823)');
  const r = await run();
  if (r.err) log('ERROR ' + r.err);
  const j = judge(r);
  for (const n of [1, 2]) ok(j[n], n + ' ' + ROWS[n], JSON.stringify(r[n] || null).slice(0, 600));
  if (SELFTEST) {
    console.log('SELFTEST: one mutant of the served app.js per row, each red, none inert');
    const src = realRead(APPJS, 'utf8');
    for (const [k, name, fn, n] of MUTANTS) {
      const m = fn(src), lab = 'selftest ' + k + ': ' + name + ' is red (row ' + n + ')';
      if (m === src) { ok(false, lab, 'INERT: the mutant changed nothing in app.js'); continue; }
      APP_TEXT = m; SERVED = 0;
      const mr = await run();
      APP_TEXT = null;
      if (!SERVED) { ok(false, lab, 'INERT: app.js was never read through the swap'); continue; }
      ok(judge(mr)[n] === false, lab, 'row ' + n + ' read ' + JSON.stringify(mr[n] || null).slice(0, 300));
    }
  }
  console.log(checks + ' checks, ' + fails + ' failed (' + Math.round((Date.now() - t00) / 1000) + ' s)');
  console.log('GATE HUDQUIET: ' + (fails ? 'FAIL' : 'PASS'));
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error('_hudquiet_check: ' + (e && e.stack || e)); console.log('GATE HUDQUIET: FAIL (threw)'); process.exit(1); });
