#!/usr/bin/env node
// _phonebench_check.js - GATE PHONEBENCH: THE ONE-TAP PHONE BENCH (* Garage · phone UI, 8 Dec 2026; the user via A0:
// "On the phone, we have to check the performance for the resolution. On PC, never by default.")
// src/viewer/phone_bench.js in a vm (a fake page: the DOM it touches, FLYDIY_AA, FLYDIY_PACE, FLIGHT_PROBE, rAF):
//   1 no ?phonebench: PHONE_BENCH.state 'off', no element made, no scale or cap touched
//   2 stats(): median / p90 / p99 / fps / the shares over 33 and 50 ms on known intervals; empty -> n 0
//   3 ?phonebench=quick&pbms=120: it waits for the flight (no phase before mode-fly and a rising sim clock), then holds
//     the scale at 1, 0.75, 0.5, 1 with the cap off and the auto scale off, every phase has frames; the player's own
//     scale, auto scale and cap are put back; the result carries the device and the phases; the card offers Share + Save
//   4 a thrown phase still puts the player's own back (the finally)
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'phone_bench.js'), 'utf8');
let fails = 0;
const row = (ok, what, more) => { console.log((ok ? 'PASS ' : 'FAIL ') + what + (more ? ' - ' + more : '')); if (!ok) fails++; };

function el(tag) {
  const e = { tag, children: [], style: {}, attrs: {}, className: '', id: '', textContent: '', onclick: null, removed: false,
    appendChild(c) { this.children.push(c); c.parent = this; return c; }, setAttribute(k, v) { this.attrs[k] = v; },
    remove() { this.removed = true; }, click() { if (this.onclick) this.onclick(); } };
  return e;
}
function page(search, o) {
  o = o || {};
  const made = [];
  const body = el('body'); body.classList = { s: new Set(o.cls || []), contains(c) { return this.s.has(c); }, add(c) { this.s.add(c); }, remove(c) { this.s.delete(c); } };
  const D = { readyState: 'complete', body, head: el('head'), createElement: t => { const e = el(t); made.push(e); return e; }, addEventListener() {} };
  const AA = { s: 0.85, auto: true, log: [], setScale(k) { this.s = k; this.log.push(['scale', k]); if (o.throwAt != null && k === o.throwAt) throw new Error('boom'); return k; },
    scale() { return this.s; }, autoScale(on) { this.auto = !!on; this.log.push(['auto', !!on]); return this.auto; }, autoState() { return { on: this.auto }; },
    report() { return { buf: Math.round(800 * AA.s) + 'x' + Math.round(360 * AA.s), drawScale: AA.s }; } };
  // the pace as app.js has it: state().workMs kept only in 'auto' (0 with the cap off); the loop calls end(workMs, ..., held)
  // every frame - a drawn frame's work 9 ms, a held frame's 99 (it must not count)
  const PACE = { mode: 'auto', log: [], set(m) { this.mode = m; this.log.push(m); return m; }, state() { return { mode: PACE.mode, workMs: PACE.mode === 'auto' ? 7 : 0 }; },
    end(w, ph, st, now, ran, held) { return held; } };
  PACE.endOrig = PACE.end;
  let fr = 0;
  let t = 0;
  const W = { location: { search }, document: D, screen: { width: 412, height: 915 }, devicePixelRatio: 2.6, innerWidth: 915, innerHeight: 412,
    navigator: { userAgent: 'vm' }, FLYDIY_AA: AA, FLYDIY_PACE: PACE, FLIGHT_PROBE: { sim: () => ({ t }) }, BOOT: { state: 'gone' },
    PROFILE: { name: 'phone', get: k => (k === 'preset' ? 'laptop' : null) }, FLYDIY_BUILD: 'vmbuild',
    requestAnimationFrame: f => setTimeout(() => { fr++; W.FLYDIY_PACE.end(fr % 4 ? 9 : 99, 1, 1, performance.now(), 1, !(fr % 4)); f(performance.now()); }, 16) };
  const sim = setInterval(() => { t += 0.05; }, 20);
  const ctx = { window: W, performance, setTimeout, clearTimeout, Promise, Date, JSON, Math, URL: { createObjectURL: () => 'blob:x', revokeObjectURL() {} }, Blob: function () {}, console };
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx, { filename: 'phone_bench.js' });
  return { W, D, AA, PACE, made, body, stop: () => clearInterval(sim) };
}
const wait = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  // 1 off
  { const p = page('?profile=phone'); p.stop();
    row(p.W.PHONE_BENCH && p.W.PHONE_BENCH.state === 'off', '1 no ?phonebench: state off');
    row(p.made.length === 0 && p.AA.log.length === 0 && p.PACE.log.length === 0, '1 no ?phonebench: nothing made, no scale or cap touched', p.made.length + ' made, ' + p.AA.log.length + ' AA calls'); }
  // 2 stats
  { const p = page(''); p.stop(); const S = p.W.PHONE_BENCH.stats;
    const a = []; for (let i = 0; i < 90; i++) a.push(16); for (let i = 0; i < 10; i++) a.push(40);
    const s = S(a);
    row(s.n === 100 && s.medMs === 16 && s.p90Ms === 40 && s.over33 === 10 && s.over50 === 0, '2 stats: median 16, p90 40, 10 % over 33 ms', JSON.stringify(s));
    row(Math.abs(s.fps - 1000 * 100 / (90 * 16 + 400)) < 0.1, '2 stats: fps = frames / time', String(s.fps));
    row(S([]).n === 0 && S([0, -1, 5000]).n === 0, '2 stats: no usable interval -> n 0'); }
  // 3 a run: waits for the flight, four phases, the player's own put back
  { const p = page('?profile=phone&testflight=1&phonebench=quick&pbms=120');
    await wait(300);
    row(p.W.PHONE_BENCH.state === 'waiting' && !p.AA.log.some(x => x[0] === 'scale'), '3 before the flight: waiting, no scale touched', p.W.PHONE_BENCH.state);
    p.body.classList.add('mode-fly');
    for (let i = 0; i < 100 && p.W.PHONE_BENCH.state !== 'done' && p.W.PHONE_BENCH.state !== 'failed'; i++) await wait(100);
    p.stop();
    const R = p.W.PHONE_BENCH.result;
    row(p.W.PHONE_BENCH.state === 'done' && !!R, '3 the run ends: done', p.W.PHONE_BENCH.state);
    const ks = R ? R.phases.map(x => x.scale) : [];
    row(JSON.stringify(ks) === '[1,0.75,0.5,1]', '3 the phases: scale 1, 0.75, 0.5, 1', JSON.stringify(ks));
    row(R && R.phases.every(x => x.n > 2 && x.medMs > 0 && x.workMedMs === 9 && /x/.test(x.buf)), '3 every phase has frames, its buffer and its work read off PACE.end (9 ms: the drawn frames, not the held 99, not the off cap\'s 0)', R && JSON.stringify(R.phases.map(x => x.workMedMs)));
    row(p.PACE.end === p.PACE.endOrig, '3 the pace\'s own end is back after the run');
    row(p.PACE.log[0] === 'off' && p.PACE.mode === 'auto', '3 the cap off during the run, the player\'s own (auto) after', JSON.stringify(p.PACE.log));
    row(p.AA.s === 0.85 && p.AA.auto === true && p.AA.log.some(x => x[0] === 'auto' && x[1] === false), '3 the auto scale off during, the player\'s scale (0.85) and auto back after', p.AA.s + ' auto ' + p.AA.auto);
    row(R && R.what === 'flydiy-phonebench' && R.profile === 'phone' && R.preset === 'laptop' && R.dpr === 2.6 && R.build === 'vmbuild' && R.was && R.was.scale === 0.85, '3 the log carries the device, the profile, the build and what was');
    const btns = p.made.filter(e => e.tag === 'button').map(b => b.textContent);
    row(['Share', 'Save', 'Close'].every(b => btns.includes(b)), '3 the card offers Share, Save and Close', JSON.stringify(btns)); }
  // 4 a phase that throws still puts the player's own back
  { const p = page('?phonebench=quick&pbms=60', { cls: ['mode-fly'], throwAt: 0.5 });
    for (let i = 0; i < 60 && !['done', 'failed'].includes(p.W.PHONE_BENCH.state); i++) await wait(100);
    p.stop();
    row(p.W.PHONE_BENCH.state === 'failed' && p.AA.s === 0.85 && p.AA.auto === true && p.PACE.mode === 'auto', '4 a thrown phase: failed, and the scale, auto scale and cap put back', p.W.PHONE_BENCH.state + ' ' + p.AA.s); }
  console.log('GATE PHONEBENCH: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL ' + (e && e.stack || e)); console.log('GATE PHONEBENCH: FAIL'); process.exit(1); });
