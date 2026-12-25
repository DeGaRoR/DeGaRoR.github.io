#!/usr/bin/env node
// _phoneland_check.js - GATE PHONELAND (WS-097, MOBILE-LOOP 4, 29 Nov 2026): LANDSCAPE IS THE PHONE'S WAY.
// The user (29 Nov 20:35, on the loading pictures' phone cut): "orient them landscape for the phone, will be better. The app
// works well like that too, and we should probably encourage it, it's actually better ergonomy". Encouraged, never forced
// (profile.js PROFILE.land):
//   1. the installed app asks for landscape (manifest.webmanifest "orientation": "landscape");
//   2. the phone held in portrait: the hint is on screen, lets every tap through but its own x (pointer-events none on the
//      hint, auto on the x), goes when the phone turns, comes back when it turns again, and its x keeps it away (the session);
//   3. landscape: no hint; the desktop profile: no hint, no lock, no listener; ?phland=0: none of it;
//   4. the lock: a tap in a plain browser tab never locks (it would need fullscreen, which the page never asks for); installed
//      (display-mode standalone) the first tap locks landscape; a refused or throwing lock is silent and the page goes on.
// profile.js is run in a vm on a small window/document (matchMedia, screen.orientation and the storage are the test's).
// NEGATIVE-VERIFIED: --selftest runs the checks on a profile.js whose hint takes every tap (pointer-events auto) and whose lock
// runs in a plain tab - both rows must FAIL.
// Usage: node tools/_phoneland_check.js [--selftest]
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const SELF = process.argv.includes('--selftest');
let bad = 0;
const ok = (c, s) => { console.log((c ? 'PASS ' : 'FAIL ') + s); if (!c) bad++; };
let SRC = fs.readFileSync(path.join(ROOT, 'src/viewer/profile.js'), 'utf8');
if (SELF) SRC = SRC.replace("border-radius:18px;pointer-events:none;", 'border-radius:18px;pointer-events:auto;').replace("if (L.lock === 'ok' || !app()) return;", "if (L.lock === 'ok') return;");
function el(tag) {
  const e = { tag, id: '', style: { cssText: '', display: '' }, children: [], attrs: {}, ev: {}, textContent: '',
    setAttribute(k, v) { this.attrs[k] = v; }, appendChild(c) { this.children.push(c); c.parent = this; return c; },
    addEventListener(k, f) { (this.ev[k] = this.ev[k] || []).push(f); },
    click() { for (const f of this.ev.click || []) f({ stopPropagation() {} }); } };
  Object.defineProperty(e.style, 'cssText', { get() { return this._css || ''; }, set(v) { this._css = v; const m = /display:([a-z]+)/.exec(v); if (m) this.display = m[1]; } });
  return e;
}
function boot(query, o) {
  o = o || {};
  const st = { portrait: o.portrait !== false, standalone: !!o.standalone }, mqs = [], winEv = {}, sess = {};
  const body = el('body'), de = { classList: { s: new Set(), toggle(c, on) { on ? this.s.add(c) : this.s.delete(c); }, contains(c) { return this.s.has(c); } } };
  const find = id => { const walk = n => { if (n.id === id) return n; for (const c of n.children) { const r = walk(c); if (r) return r; } return null; }; return walk(body); };
  const D = { body, documentElement: de, fullscreenElement: null, createElement: el, getElementById: find, addEventListener() {} };
  const locks = [];
  const W = { document: D, location: { search: query, pathname: '/', hash: '' }, sessionStorage: { getItem: k => sess[k] == null ? null : sess[k], setItem: (k, v) => { sess[k] = String(v); }, removeItem: k => { delete sess[k]; } },
    matchMedia: q => { const m = { q, get matches() { return /portrait/.test(q) ? st.portrait : /standalone/.test(q) ? st.standalone : false; }, ls: [], addEventListener(k, f) { this.ls.push(f); } }; mqs.push(m); return m; },
    addEventListener: (k, f) => { (winEv[k] = winEv[k] || []).push(f); },
    screen: { orientation: { lock: o.lock || (t => { locks.push(t); return Promise.resolve(); }) } } };
  W.window = W;
  vm.runInNewContext(SRC, { window: W, Promise, console });
  const turn = portrait => { st.portrait = portrait; for (const m of mqs) for (const f of m.ls) f(); for (const f of winEv.resize || []) f(); };
  const tap = () => { for (const f of winEv.pointerdown || []) f({}); };
  return { W, P: W.PROFILE, hint: () => find('phLandHint'), x: () => find('phLandX'), turn, tap, locks, winEv, st };
}
const shown = h => !!h && h.style.display !== 'none';
const tick = () => new Promise(r => setImmediate(r));
(async () => {
  // 1. the manifest
  const man = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
  ok(man.orientation === 'landscape', 'the installed app asks for landscape (manifest orientation "' + man.orientation + '")');
  // 2. portrait: the hint, taps through, turns, the x
  let B = boot('?profile=phone');
  ok(B.P.name === 'phone' && shown(B.hint()) && B.P.landState().hint === true, 'the phone held in portrait: the hint is on screen ("' + (B.hint() && B.hint().children[0].textContent) + '")');
  const hs = B.hint() ? B.hint().style.cssText : '', xs = B.x() ? B.x().style.cssText : '';
  ok(/pointer-events:none/.test(hs) && /pointer-events:auto/.test(xs) && /width:32px;height:32px/.test(xs), 'the hint lets every tap through (pointer-events none) but its own x (auto, 32 px)');
  B.turn(false);
  ok(!shown(B.hint()) && B.P.landState().hint === false, 'the phone turned to landscape: the hint goes');
  B.turn(true);
  ok(shown(B.hint()), 'turned back to portrait: the hint comes back');
  B.x().click();
  ok(!shown(B.hint()) && B.P.landState().dismissed && B.W.sessionStorage.getItem('flydiy.phLandHint') === '1', 'its x hides it and keeps it away for the session');
  B.turn(false); B.turn(true);
  ok(!shown(B.hint()), 'after the x, a turn back to portrait does not bring it back');
  // (a page of the same session: the x read back - the key set before the phone profile runs)
  const B3 = (() => { const b = boot('?profile=desktop'); b.W.sessionStorage.setItem('flydiy.phLandHint', '1'); b.P.landOn = false; b.P.set('phone', 'test'); return b; })();
  ok(!shown(B3.hint()) && B3.P.landState().dismissed, 'a later page of the same session keeps it away');
  // 3. landscape, the desktop, ?phland=0
  B = boot('?profile=phone', { portrait: false });
  ok(!shown(B.hint()) && B.P.landState().hint === false, 'the phone already in landscape: no hint');
  B = boot('?profile=desktop');
  ok(!B.hint() && !B.P.landS && !(B.winEv.pointerdown || []).length, 'the desktop profile: no hint, no lock, no listener');
  B = boot('?profile=phone&phland=0');
  ok(B.P.name === 'phone' && !B.hint() && !B.P.landS, '?phland=0: none of it (the old phone page)');
  // 4. the lock
  B = boot('?profile=phone');
  B.tap(); await tick();
  ok(B.locks.length === 0 && B.P.landState().locks === 0, 'a tap in a plain browser tab never locks (no fullscreen asked for)');
  B = boot('?profile=phone', { standalone: true });
  B.tap(); await tick(); await tick();
  ok(B.locks.length === 1 && B.locks[0] === 'landscape' && B.P.landState().lock === 'ok', 'installed (standalone): the first tap locks landscape (' + B.P.landState().lock + ')');
  B.tap(); await tick();
  ok(B.locks.length === 1, 'once locked, later taps do not lock again');
  B = boot('?profile=phone', { standalone: true, lock: () => Promise.reject(Object.assign(new Error('not allowed'), { name: 'NotSupportedError' })) });
  B.tap(); await tick(); await tick();
  ok(B.P.landState().lock === 'NotSupportedError', 'a refused lock is silent, its reason kept (' + B.P.landState().lock + ')');
  B = boot('?profile=phone', { standalone: true, lock: () => { throw new Error('boom'); } });
  let threw = false; try { B.tap(); } catch (e) { threw = true; }
  ok(!threw && B.P.landState().lock === 'boom', 'a throwing lock is caught (' + B.P.landState().lock + ')');
  const n = bad;
  if (SELF) { console.log(n >= 2 ? 'SELFTEST PASS: the broken profile failed ' + n + ' row(s)' : 'SELFTEST FAIL: only ' + n + ' row(s) failed'); process.exit(n >= 2 ? 0 : 1); }
  console.log('GATE PHONELAND: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS'));
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error('_phoneland_check: ' + (e && e.stack || e)); console.log('GATE PHONELAND: FAIL (threw)'); process.exit(1); });
