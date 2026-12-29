#!/usr/bin/env node
// _idlelayout_check.js - GATE IDLELAYOUT (WS-823, A0 29 Dec: a weak phone's garage, 100-ms blocks back to back even while nothing
// was drawn): THE IDLE GARAGE READS NO LAYOUT WITHOUT A CHANGE.
// A layout read (offsetWidth / offsetParent / getBoundingClientRect / getClientRects ...) after any write on the page is a whole-page
// style + layout pass: 16 000 elements, and against a blocking browser's cosmetic sheet ~100 ms each on that phone. The idle timers
// now read only when what they depend on changed: app.js's menu row (gmLayout: a key read without layout, plus once every 5 s),
// editor.js's warning bar (its words first), card_drag.js's scan (a placed card re-measured only when its place no longer holds);
// and they write only on a change. Held in the page in node (tools/_page_node.js), the phone's garage (?profile=phone, the Lab's
// start page) with one card placed by the player (the bug pill, flydiy.cardPos), left 30 s with no input:
//   - every layout read counted, grouped into PASSES (one virtual-clock instant = one task's pass) and named by the calling line
//   - every real DOM write counted (an attribute or a class that changes, a text set, a node in or out, an inline style that changes)
//   - a FORCED pass = a pass with a write before it since the last pass (what costs the whole-page recalc)
//   1  at most 10 layout passes in the 30 s (was ~90: the menu row 60, the bar 30, a placed card 75)
//   2  at most 2 forced passes in the 30 s
// --selftest: 3 mutants (the menu row's key gone, the bar's order back, the card's hold gone), each red on row 1.
//
//   node --max-old-space-size=8192 tools/_idlelayout_check.js [--selftest]   -> "GATE IDLELAYOUT: PASS|FAIL"
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), V = f => path.join(ROOT, 'src', 'viewer', f);
const SELFTEST = process.argv.includes('--selftest');
const WIP = fs.readFileSync(path.join(ROOT, require('./_load_build.js').VALIDATED.cub.build), 'utf8');
const IDLE_MS = 30000, MAX_PASSES = 10, MAX_FORCED = 2;
let fails = 0, checks = 0;
const t00 = Date.now();
const ok = (c, m, why) => { checks++; if (!c) fails++; console.log((c ? '  ok     ' : '  FAIL   ') + m + (why ? '\n           ' + why : '')); return c; };

// a served source swapped for a mutant's: the node page reads its scripts with fs.readFileSync
let SWAP = null, SERVED = 0;
const realRead = fs.readFileSync;
fs.readFileSync = function (p, ...a) {
  if (SWAP && typeof p === 'string' && path.resolve(p) === path.resolve(SWAP.file)) { SERVED++; return a.length && a[0] ? SWAP.text : Buffer.from(SWAP.text, 'utf8'); }
  return realRead.call(this, p, ...a);
};

// the counters, put on the page's own prototypes (and every element's style) once the garage is up
function instrument(P) {
  const W = P.win, C = { reads: 0, passes: 0, forced: 0, writes: 0, by: {}, wby: {}, lastT: -1, dirty: false, on: false };
  const where = () => { const L = String(new Error().stack || '').split('\n').slice(3, 9);
    const f = L.find(l => /src[\\/]viewer[\\/]/.test(l) && !/_page_/.test(l)) || L[0] || ''; const m = /([\w.]+\.js):(\d+)/.exec(f); return m ? m[1] + ':' + m[2] : f.trim().slice(0, 60); };
  const read = () => { if (!C.on) return; C.reads++; const t = P.clock.t; if (t !== C.lastT) { C.lastT = t; C.passes++; const k = where(); C.by[k] = (C.by[k] || 0) + 1; if (C.dirty) { C.forced++; C.dirty = false; } } };
  const write = () => { if (!C.on) return; C.writes++; C.dirty = true; const k = where(); C.wby[k] = (C.wby[k] || 0) + 1; };
  const own = (k) => { for (let p = Object.getPrototypeOf(W.document.body); p; p = Object.getPrototypeOf(p)) if (Object.getOwnPropertyDescriptor(p, k)) return p; return null; };
  for (const k of ['getBoundingClientRect', 'getClientRects']) { const p = own(k); if (!p) continue; const f = p[k]; p[k] = function (...a) { read(); return f.apply(this, a); }; }
  for (const k of ['offsetWidth', 'offsetHeight', 'offsetTop', 'offsetLeft', 'offsetParent', 'clientWidth', 'clientHeight', 'scrollWidth', 'scrollHeight']) {
    const p = own(k); if (!p) continue; const d = Object.getOwnPropertyDescriptor(p, k); if (!d.get) continue;
    Object.defineProperty(p, k, { configurable: true, get() { read(); return d.get.call(this); }, set: d.set });
  }
  { const gcs = W.getComputedStyle; if (typeof gcs === 'function') W.getComputedStyle = function (...a) { read(); return gcs.apply(this, a); }; }
  { const p = own('setAttribute'); const sa = p.setAttribute, ra = p.removeAttribute;
    p.setAttribute = function (k, v) { if (this.isConnected !== false && this.getAttribute(k) !== String(v)) write(); return sa.call(this, k, v); };
    p.removeAttribute = function (k) { if (this.hasAttribute && this.hasAttribute(k)) write(); return ra.call(this, k); }; }
  { const p = own('insertBefore'); const ib = p.insertBefore, rc = p.removeChild;
    p.insertBefore = function (...a) { write(); return ib.apply(this, a); }; p.removeChild = function (...a) { write(); return rc.apply(this, a); }; }
  // inline styles: every element's style object wrapped - a set that changes the value is a write
  const all = [W.document.body]; for (let i = 0; i < all.length; i++) for (const c of (all[i].children || [])) all.push(c);
  for (const e of all) { const s = e.style; if (!s) continue;
    try { Object.defineProperty(e, 'style', { configurable: true, value: new Proxy(s, { set: (t, k, v) => { if (t[k] !== (v == null ? '' : String(v))) write(); t[k] = v; return true; }, get: (t, k) => t[k] }) }); } catch (e2) {} }
  C.elements = all.length;
  return C;
}
async function run() {
  const r = {};
  const { openPage } = require('./_page_node.js');
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': WIP, 'flydiy.cardPos': JSON.stringify({ bugPill: { x: 120, y: 60 } }) }, query: 'profile=phone&fleet=0' });
  const W = P.win;
  try { W.location.reload = () => {}; W.location.replace = () => {}; W.location.assign = () => {}; } catch (e) {}
  try {
    await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
    await P.until(() => false, 8000);   // (the boot's own last placements settle)
    const C = instrument(P);
    const pill = W.document.getElementById('bugPill');
    C.on = true; await P.until(() => false, IDLE_MS); C.on = false;
    r[1] = { passes: C.passes, reads: C.reads, writes: C.writes, forced: C.forced, elements: C.elements, pill: !!(pill && !pill.hidden),
      by: Object.entries(C.by).sort((a, b) => b[1] - a[1]).slice(0, 8), wby: Object.entries(C.wby).sort((a, b) => b[1] - a[1]).slice(0, 8) };
  } catch (e) { r.err = String(e && e.stack || e).slice(0, 400); }
  try { P.close(); } catch (e) {}
  return r;
}
const judge = r => ({ 1: !!(r[1] && r[1].passes <= MAX_PASSES), 2: !!(r[1] && r[1].forced <= MAX_FORCED) });
const ROWS = { 1: '30 idle seconds of the phone\'s garage: at most ' + MAX_PASSES + ' layout passes', 2: '...and at most ' + MAX_FORCED + ' of them forced (a write before the read)' };
const MUTANTS = [
  ['a', 'the menu row\'s key gone', 'app.js', s => s.replace('if (k === gmKeyWas && t - gmFullAt < 5000) return; ', ''), 1],
  ['b', 'the bar\'s order back', 'editor.js', s => s.replace('      if (now === lightWarnWas) return;\n      if (!bar.offsetParent) return;\n', '      if (!bar.offsetParent) return;\n      if (now === lightWarnWas) return;\n'), 1],
  ['c', 'the card\'s hold gone', 'card_drag.js', s => s.replace('!el.hidden && !holds(el, P[key])', '!el.hidden'), 1],
];
(async () => {
  console.log('THE IDLE GARAGE READS NO LAYOUT WITHOUT A CHANGE (WS-823)');
  const r = await run();
  if (r.err) console.log('  ERROR ' + r.err);
  const j = judge(r);
  for (const n of [1, 2]) ok(j[n], n + ' ' + ROWS[n], JSON.stringify(r[1] || null).slice(0, 900));
  if (SELFTEST) {
    console.log('SELFTEST: one mutant per timer, each red on row 1, none inert');
    for (const [k, name, file, fn, n] of MUTANTS) {
      const src = realRead(V(file), 'utf8'), m = fn(src), lab = 'selftest ' + k + ': ' + name + ' is red (row ' + n + ')';
      if (m === src) { ok(false, lab, 'INERT: the mutant changed nothing in ' + file); continue; }
      SWAP = { file: V(file), text: m }; SERVED = 0;
      const mr = await run();
      SWAP = null;
      if (!SERVED) { ok(false, lab, 'INERT: ' + file + ' was never read through the swap'); continue; }
      ok(judge(mr)[n] === false, lab, 'read ' + JSON.stringify(mr[1] || mr.err || null).slice(0, 400));
    }
  }
  console.log(checks + ' checks, ' + fails + ' failed (' + Math.round((Date.now() - t00) / 1000) + ' s)');
  console.log('GATE IDLELAYOUT: ' + (fails ? 'FAIL' : 'PASS'));
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error('_idlelayout_check: ' + (e && e.stack || e)); console.log('GATE IDLELAYOUT: FAIL (threw)'); process.exit(1); });
