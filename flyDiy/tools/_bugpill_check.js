#!/usr/bin/env node
// GATE BUGPILL - THE BUG PILL (EDITOR-WINS 1d; the user 6 Dec via A0: "a small floating bug pill, in the garage and in
// flight. One click puts a MARK in the flight log at that moment and asks for an optional one-line note. Its small menu
// has: the FPS meter, and 'Export my log'. Cheap: nothing runs until it's clicked, except the FPS meter while it is
// shown"). src/viewer/bug_pill.js run in a vm on tools/_page_dom.js over a recording FLIGHT_REC stand-in:
//   ZERO COST     loaded: one #bugPill in the body, NO timer, interval or frame hook, no listener on the window or the
//                 document (the DOMContentLoaded wait aside), the recorder not called
//   THE MARK      a click on the bug = ONE FLIGHT_REC.mark at that moment; the note line opens; a typed line + Enter =
//                 the 'marknote' event naming the mark; an empty Enter or Esc = no event; a second click = a second mark
//   THE MENU      the caret opens it: the FPS meter's switch (FLIGHT_REC.hud both ways, its label the state) and
//                 "Export my log" (FLIGHT_REC.save, the saved file named back)
//   NO RECORDER   the recorder off (?rec=0): the pill hidden, a click marks nothing
//   THE WIRING    build.js loads it (after card_drag.js); card_drag.js registers #bugPill (draggable); style.css places it
//                 and hides it in SHOT_MODE (body.shot)
//   node tools/_bugpill_check.js [--selftest]   (--selftest: each break below must turn the gate red)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const { makeDocument } = require(path.join(__dirname, '_page_dom.js'));
const SRC0 = {
  pill: fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'bug_pill.js'), 'utf8'),
  build: fs.readFileSync(path.join(ROOT, 'tools', 'build.js'), 'utf8'),
  drag: fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'card_drag.js'), 'utf8'),
  css: fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'style.css'), 'utf8'),
};

function page(S, o) {
  o = o || {};
  const costs = { timers: 0, listeners: [] };
  const calls = [];
  const REC = { off: !!o.off,
    mark(n) { calls.push(['mark', n]); }, event(k, ms, d) { calls.push(['event', k, d]); },
    hudOn() { return !!REC._hud; }, hud(on) { REC._hud = !!on; calls.push(['hud', !!on]); return REC._hud; },
    save() { calls.push(['save']); return Promise.resolve({ name: 'flydiy-flightlog-x.json', bytes: 2 * 1048576 }); } };
  const ctx = { console, JSON, Math, Date, Map, Set, Object, Array, String, Number, Promise, isNaN, Proxy, Symbol, Error,
    setTimeout: () => { costs.timers++; return 1; }, setInterval: () => { costs.timers++; return 1; }, clearTimeout() {}, clearInterval() {},
    requestAnimationFrame: () => { costs.timers++; return 1; } };
  ctx.window = ctx;
  ctx.addEventListener = (t) => { costs.listeners.push('window:' + t); };
  ctx.removeEventListener = () => {};
  const D = makeDocument({ html: '<div id="c"></div>', win: ctx });
  const doc = D.document;
  const add = doc.addEventListener.bind(doc);
  doc.addEventListener = (t, f, x) => { if (t !== 'DOMContentLoaded') costs.listeners.push('document:' + t); return add(t, f, x); };
  ctx.document = doc; ctx.Event = D.Event; ctx.KeyboardEvent = D.Event;
  ctx.FLIGHT_REC = REC;
  vm.createContext(ctx);
  vm.runInContext(S.pill, ctx, { filename: 'bug_pill.js' });
  return { ctx, doc, D, REC, calls, costs };
}
const tick = () => new Promise(r => setImmediate(r));

async function check(S) {
  const F = [];
  const need = (c, m) => { if (!c) F.push(m); return !!c; };
  // ZERO COST
  {
    const { doc, calls, costs } = page(S);
    const p = doc.getElementById('bugPill');
    need(p && p.parentNode === doc.body, 'ZERO COST: no #bugPill in the body after load');
    need(costs.timers === 0, 'ZERO COST: ' + costs.timers + ' timer / interval / frame hook(s) armed at load');
    need(!costs.listeners.length, 'ZERO COST: listeners outside the pill at load (' + costs.listeners.join(', ') + ')');
    need(!calls.length, 'ZERO COST: the recorder called at load (' + JSON.stringify(calls) + ')');
    need(p && !p.hidden, 'the pill is hidden with a recorder on');
  }
  // THE MARK, THE NOTE
  {
    const { doc, D, calls, ctx } = page(S);
    const p = doc.getElementById('bugPill'), bug = p && p.querySelector('[data-bp=mark]');
    if (need(bug, 'THE MARK: no bug ([data-bp=mark]) on the pill')) {
      bug.click();
      need(calls.filter(c => c[0] === 'mark').length === 1, 'THE MARK: one click is not ONE FLIGHT_REC.mark (' + JSON.stringify(calls) + ')');
      const nb = p.querySelector('.bpNote'), inp = nb && nb.querySelector('input');
      if (need(nb && !nb.hidden && inp, 'THE MARK: the note line does not open after the mark')) {
        inp.value = 'the wing flickers';
        inp.dispatchEvent(Object.assign(new D.Event('keydown', { bubbles: true }), { key: 'Enter' }));
        const ev = calls.filter(c => c[0] === 'event' && c[1] === 'marknote');
        need(ev.length === 1 && ev[0][2] && ev[0][2].note === 'the wing flickers' && ev[0][2].mark === 1, 'THE NOTE: Enter does not keep the line as the mark\'s marknote (' + JSON.stringify(ev) + ')');
        need(nb.hidden, 'THE NOTE: the line stays open after Enter');
        bug.click();
        need(calls.filter(c => c[0] === 'mark').length === 2, 'THE MARK: a second click is not a second mark');
        inp.value = '   ';
        inp.dispatchEvent(Object.assign(new D.Event('keydown', { bubbles: true }), { key: 'Enter' }));
        bug.click(); inp.value = 'gone';
        inp.dispatchEvent(Object.assign(new D.Event('keydown', { bubbles: true }), { key: 'Escape' }));
        need(calls.filter(c => c[0] === 'event' && c[1] === 'marknote').length === 1, 'THE NOTE: an empty Enter or Esc wrote a note');
        need(nb.hidden, 'THE NOTE: Esc does not close the line');
      }
    }
  }
  // THE MENU
  {
    const { doc, calls } = page(S);
    const p = doc.getElementById('bugPill'), car = p && p.querySelector('[data-bp=menu]');
    if (need(car, 'THE MENU: no caret ([data-bp=menu]) on the pill')) {
      car.click();
      const m = p.querySelector('.bpMenu');
      if (need(m && !m.hidden, 'THE MENU: the caret does not open it')) {
        const fps = m.querySelector('[data-bp=fps]'), ex = m.querySelector('[data-bp=export]');
        if (need(fps, 'THE MENU: no FPS meter switch')) {
          need(/off/.test(fps.textContent), 'THE MENU: the meter\'s switch does not say off (' + fps.textContent + ')');
          fps.click();
          need(calls.some(c => c[0] === 'hud' && c[1] === true) && /on/.test(fps.textContent), 'THE MENU: the switch does not show the meter (FLIGHT_REC.hud(true)) or say on');
          fps.click();
          need(calls.some(c => c[0] === 'hud' && c[1] === false), 'THE MENU: the switch does not hide the meter again');
        }
        if (need(ex && /Export my log/.test(ex.textContent), 'THE MENU: no "Export my log"')) {
          ex.click(); await tick(); await tick();
          need(calls.some(c => c[0] === 'save'), 'THE MENU: Export my log does not save (FLIGHT_REC.save)');
          need(/flydiy-flightlog-x\.json/.test((m.querySelector('.bpSay') || {}).textContent || ''), 'THE MENU: the saved file is not named back');
        }
        car.click();
        need(m.hidden, 'THE MENU: a second press of the caret does not close it');
      }
    }
  }
  // NO RECORDER
  {
    const { doc, calls } = page(S, { off: true });
    const p = doc.getElementById('bugPill');
    need(p && p.hidden, 'NO RECORDER: the pill shows with the recorder off');
    const bug = p && p.querySelector('[data-bp=mark]'); if (bug) bug.click();
    need(!calls.some(c => c[0] === 'mark'), 'NO RECORDER: a click marked with the recorder off');
  }
  // THE WIRING
  need(/'card_drag\.js',\s*'bug_pill\.js'/.test(S.build), 'THE WIRING: build.js does not load bug_pill.js after card_drag.js');
  need(/\['#bugPill', 'bugPill', ''\]/.test(S.drag), 'THE WIRING: card_drag.js does not register #bugPill (draggable)');
  need(/#bugPill \{ position:fixed;/.test(S.css) && /body\.shot #bugPill \{ display:none; \}/.test(S.css), 'THE WIRING: style.css does not place #bugPill or hide it in SHOT_MODE');
  return F;
}

const BREAKS = [
  ['a timer at load', 'pill', "  if (D.readyState === 'loading')", "  setInterval(() => {}, 1000);\n  if (D.readyState === 'loading')"],
  ['no mark', 'pill', "    R.mark('the player (the bug pill)');\n", ''],
  ['two marks a click', 'pill', "    R.mark('the player (the bug pill)');\n", "    R.mark('the player (the bug pill)'); R.mark('x');\n"],
  ['no note line', 'pill', '    openNote(marks);\n', ''],
  ['the note not kept', 'pill', "if (t && R && R.event) R.event('marknote',", "if (0) R.event('marknote',"],
  ['an empty note kept', 'pill', "if (t && R && R.event) R.event('marknote',", "if (R && R.event) R.event('marknote',"],
  ['Esc keeps', 'pill', "else if (e.key === 'Escape') { closeNote(); }", "else if (e.key === 'Escape') { keepNote(); }"],
  ['the meter switch dead', 'pill', 'if (R && R.hud) R.hud(!R.hudOn());', ''],
  ['no export', 'pill', 'Promise.resolve(R.save())', 'Promise.resolve(null)'],
  ['shown with the recorder off', 'pill', 'function sync() { if (pill) pill.hidden = !REC(); }', 'function sync() {}'],
  ['a global listener', 'pill', "    D.body.appendChild(pill);\n", "    D.body.appendChild(pill);\n    D.addEventListener('keydown', () => {});\n"],
  ['not built', 'build', "'card_drag.js', 'bug_pill.js'", "'card_drag.js'"],
  ['not draggable', 'drag', "['#bugPill', 'bugPill', '']", "['#bugPillX', 'bugPill', '']"],
  ['in the stills', 'css', 'body.shot #bugPill { display:none; }', ''],
];

(async () => {
  const self = process.argv.includes('--selftest');
  let fails = 0;
  const F = await check(SRC0);
  for (const f of F) console.log('  FAIL ' + f);
  if (!F.length) console.log('  ok   the bug pill: zero cost at load, one mark a click + its note, the meter and the export, hidden without a recorder, wired');
  fails += F.length;
  if (self) {
    let caught = 0;
    for (const [name, file, find, repl] of BREAKS) {
      const n = SRC0[file].split(find).length - 1;
      if (n !== 1) { console.log('  FAIL SELF-TEST "' + name + '": its anchor is found ' + n + ' times (want 1)'); fails++; continue; }
      const S = Object.assign({}, SRC0, { [file]: SRC0[file].replace(find, () => repl) });
      let red;
      try { red = await check(S); } catch (e) { red = ['threw ' + (e && e.message)]; }
      if (red.length) caught++; else { console.log('  FAIL SELF-TEST "' + name + '" - MISSED'); fails++; }
    }
    console.log('  ' + (caught === BREAKS.length ? 'ok  ' : 'FAIL') + ' self-test: ' + caught + ' of ' + BREAKS.length + ' breaks caught');
  }
  console.log('GATE BUGPILL: ' + (fails ? 'FAIL' : 'PASS'));
  process.exitCode = fails ? 1 : 0;
})();
