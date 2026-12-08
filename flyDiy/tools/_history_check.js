#!/usr/bin/env node
// GATE HISTORY - THE GARAGE'S EDIT HISTORY (EDITOR-WINS 1a, the user 6 Dec via A0: "Photoshop style"; "the garage must not
// lag"). src/viewer/edit_history.js's core run in a vm over a plain parameter object, a fake clock and a build counter:
//   THE CAP        60 edits keep 50 steps; the oldest fold into the base (undo all 50 = the state after edit 10)
//   A GROUP        a press that moved five rows is ONE step, named by the press; one undo puts all five back, ONE build
//   THE MERGE      the same single row again inside MERGE_MS is one step (an arrow key held); later, two
//   REMOVE-MIDDLE  removing step 2 of 3 puts only its rows back and keeps the later step (still undoable), ONE build
//   A CONFLICT     a row a later step moved again is asked (confirm), never guessed: refused = nothing moves; accepted =
//                  that row keeps the later value
//   THE JUMP       to the loaded design from 3 steps: ONE build; redo goes forward; a new edit drops the redo
//   VIEW KEYS      never a step; NO TIMER: the core arms no setTimeout / setInterval / requestAnimationFrame
//   THE WIRING     build.js loads it after editor.js; the top bar's undo / redo (QUICK, the long press = the sheet);
//                  garage.js's load starts a fresh history and its commit is the catch-all; Ctrl+Z never in a text field
//   node tools/_history_check.js [--selftest]   (--selftest: each break below must turn the gate red)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const SRC = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'edit_history.js'), 'utf8');
const WIRE = {
  build: fs.readFileSync(path.join(ROOT, 'tools', 'build.js'), 'utf8'),
  editor: fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'editor.js'), 'utf8'),
  garage: fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'garage.js'), 'utf8'),
};

function run(src, wire) {
  const fails = [], oks = [];
  const ok = (c, msg, extra) => { (c ? oks : fails).push(msg + (extra !== undefined && extra !== '' ? '  (' + extra + ')' : '')); return !!c; };
  const timers = { n: 0 };
  const ctx = { window: {}, console, JSON, Math, Date, Map, Set, Object, Array, String, Number, isNaN,
    setTimeout: () => { timers.n++; return 1; }, setInterval: () => { timers.n++; return 1; }, requestAnimationFrame: () => { timers.n++; return 1; } };
  try { vm.runInNewContext(src, ctx, { filename: 'edit_history.js' }); } catch (e) { ok(false, 'the file runs', e.message); return { fails, oks }; }
  const CORE = ctx.window.EDIT_HISTORY_CORE;
  if (!ok(CORE && typeof CORE.makeHistory === 'function', 'the core is published (window.EDIT_HISTORY_CORE.makeHistory)')) return { fails, oks };
  let clock = 1000, asked = null, answer = false;
  const mk = P => { const box = { P, builds: 0 };
    box.H = CORE.makeHistory({ P: () => box.P, view: k => k === 'explodeD', label: k => 'row ' + k, now: () => clock,
      apply: () => { box.builds++; }, confirm: t => { asked = t; return answer; } });
    box.H.base(); return box; };

  // THE CAP
  { const P = {}; for (let i = 0; i < 60; i++) P['k' + i] = 0;
    const b = mk(P);
    for (let i = 0; i < 60; i++) { clock += 5000; P['k' + i] = i + 1; b.H.record(); }
    ok(b.H.size() === 50, 'THE CAP: 60 edits keep 50 steps', 'steps ' + b.H.size());
    const n0 = b.builds;
    while (b.H.canUndo()) b.H.undo();
    const firstTen = [0, 5, 9].every(i => P['k' + i] === i + 1), rest = [10, 30, 59].every(i => P['k' + i] === 0);
    ok(firstTen && rest, 'THE CAP: undoing all 50 is the state after edit 10 (the oldest folded into the base)', JSON.stringify({ k0: P.k0, k9: P.k9, k10: P.k10, k59: P.k59 }));
    ok(b.builds - n0 === 50, 'THE CAP: one build per undo', (b.builds - n0) + ' builds for 50 undos'); }

  // A GROUP = ONE STEP
  { const P = { a: 1, b: 2, c: 3, d: 4, e: 5, f: 6 }; const b = mk(P);
    clock += 5000; Object.assign(P, { a: 10, b: 20, c: 30, d: 40, e: 50 }); b.H.record('Preset Cub');
    ok(b.H.size() === 1 && /Preset Cub/.test(b.H.list()[0].name), 'A GROUP: five rows moved by one press are ONE step, named by the press', b.H.size() + ' steps, "' + (b.H.list()[0] || {}).name + '"');
    const n0 = b.builds; b.H.undo();
    ok(P.a === 1 && P.b === 2 && P.c === 3 && P.d === 4 && P.e === 5 && P.f === 6, 'A GROUP: one undo puts all five back', JSON.stringify(P));
    ok(b.builds - n0 === 1, 'A GROUP: ...in ONE build', (b.builds - n0) + ' builds'); }

  // THE MERGE
  { const P = { x: 0, y: 0 }; const b = mk(P);
    clock += 5000; P.x = 1; b.H.record(); clock += 200; P.x = 2; b.H.record(); clock += 200; P.x = 3; b.H.record();
    ok(b.H.size() === 1 && /0\b.*3/.test(b.H.list()[0].name), 'THE MERGE: the same row three times inside MERGE_MS is one step (0 -> 3)', b.H.size() + ' steps, "' + (b.H.list()[0] || {}).name + '"');
    clock += 5000; P.x = 4; b.H.record();
    ok(b.H.size() === 2, 'THE MERGE: ...and again later is a second step', b.H.size() + ' steps');
    clock += 5000; P.y = 1; b.H.record(); clock += 100; P.x = 9; b.H.record();
    ok(b.H.size() === 4, 'THE MERGE: another row between them is never merged', b.H.size() + ' steps'); }

  // REMOVE-MIDDLE
  { const P = { k1: 0, k2: 0, k3: 0 }; const b = mk(P);
    clock += 5000; P.k1 = 1; b.H.record(); clock += 5000; P.k2 = 2; b.H.record(); clock += 5000; P.k3 = 3; b.H.record();
    const mid = b.H.list().find(s => /k2/.test(s.name));
    const n0 = b.builds; b.H.remove(mid.i);
    ok(P.k1 === 1 && P.k2 === 0 && P.k3 === 3 && b.H.size() === 2, 'REMOVE-MIDDLE: only its row goes back, the later step is kept', JSON.stringify(P) + ', ' + b.H.size() + ' steps');
    ok(b.builds - n0 === 1, 'REMOVE-MIDDLE: ONE build', (b.builds - n0) + ' builds');
    b.H.undo();
    ok(P.k3 === 0 && P.k1 === 1, 'REMOVE-MIDDLE: the later step still undoes', JSON.stringify(P)); }

  // A CONFLICT
  { const P = { k: 1 }; const b = mk(P);
    clock += 5000; P.k = 2; b.H.record(); clock += 5000; P.k = 3; b.H.record();
    const first = b.H.list().find(s => / 1 .*2$/.test(s.name)) || b.H.list()[1];
    asked = null; answer = false; const n0 = b.builds;
    const r = b.H.remove(first.i);
    ok(asked && /row k/.test(asked) && !r && P.k === 3 && b.H.size() === 2 && b.builds === n0, 'A CONFLICT: asked (naming the row), refused = nothing moves, no build', 'asked ' + JSON.stringify(asked) + ', P.k ' + P.k);
    answer = true; asked = null; b.H.remove(first.i);
    ok(asked && P.k === 3 && b.H.size() === 1, 'A CONFLICT: accepted = the step goes, the row keeps the later value', 'P.k ' + P.k + ', ' + b.H.size() + ' steps'); }

  // THE JUMP, REDO, THE REDO DROPPED
  { const P = { a: 0, b: 0, c: 0 }; const b = mk(P);
    for (const k of ['a', 'b', 'c']) { clock += 5000; P[k] = 1; b.H.record(); }
    const n0 = b.builds; b.H.jump(0);
    ok(P.a === 0 && P.b === 0 && P.c === 0 && b.builds - n0 === 1, 'THE JUMP: to the loaded design from 3 steps in ONE build', JSON.stringify(P) + ', ' + (b.builds - n0) + ' builds');
    b.H.redo(); ok(P.a === 1 && P.b === 0 && b.H.canRedo(), 'REDO: forward one step, the rest still to redo', JSON.stringify(P));
    clock += 5000; P.c = 7; b.H.record();
    ok(!b.H.canRedo() && b.H.size() === 2, 'A NEW EDIT drops the redo', b.H.size() + ' steps, redo ' + b.H.canRedo()); }

  // VIEW KEYS, NO TIMER
  { const P = { explodeD: 0, a: 0 }; const b = mk(P);
    clock += 5000; P.explodeD = 0.5; b.H.record();
    ok(b.H.size() === 0, 'VIEW KEYS: the explode is never a step', b.H.size() + ' steps'); }
  ok(timers.n === 0 && !/setInterval|requestAnimationFrame/.test(src), 'NO TIMER: the history arms nothing (no interval, no frame callback; one timeout per press only in the page)', timers.n + ' timers');

  // THE WIRING
  ok(/'editor\.js',\s*\n\s*'edit_history\.js'/.test(wire.build), 'THE WIRING: build.js loads edit_history.js right after editor.js');
  ok(/\{ k: 'undo',[\s\S]{0,1400}?EDIT_HISTORY\.undo\(\)[\s\S]{0,200}?alt: \(\) => \{[^}]*EDIT_HISTORY\.sheet/.test(wire.editor) && /\{ k: 'redo',[\s\S]{0,1200}?EDIT_HISTORY\.redo\(\)/.test(wire.editor),
    'THE WIRING: the top bar\'s undo / redo (QUICK), the long press on undo opens the sheet');
  ok(/window\.EDITOR_QUICK_SYNC = syncQuick/.test(wire.editor), 'THE WIRING: the bar repaints when the steps change (EDITOR_QUICK_SYNC)');
  ok(/EDIT_HISTORY\.loaded\(\)/.test(wire.garage) && /EDIT_HISTORY_COMMIT\(\)/.test(wire.garage), 'THE WIRING: garage.js - a load starts a fresh history, its commit is the catch-all');
  ok(/tag === 'TEXTAREA'/.test(src) && /tag === 'INPUT' && !\/\^\(range\|checkbox\|radio\|button\)\$\/i/.test(src), 'THE WIRING: Ctrl+Z is never taken from a text field');
  // ONE NAME, ONE DECLARATION (WS-239, the user 6 Dec: Finish / Wear did nothing - 1c's camera setView(label) shared the name
  // of the tabs' setView(v) in editorInit, and the later declaration wins the hoisting)
  { const seen = {}, dup = []; for (const m of wire.editor.matchAll(/^  function ([A-Za-z0-9_$]+)\(/gm)) { if (seen[m[1]]) dup.push(m[1]); seen[m[1]] = 1; }
    ok(!dup.length && /\$\('edTabFinish'\); if \(t2\) t2\.onclick = \(\) => setView\('finish'\)/.test(wire.editor),
      'ONE NAME, ONE DECLARATION: no function declared twice in editorInit (the later one wins the hoisting) - the Finish tab reaches the tabs\' setView', dup.join(', ')); }
  return { fails, oks };
}

const SELF = process.argv.includes('--selftest');
const base = run(SRC, WIRE);
for (const m of base.oks) console.log('  ok   ' + m);
for (const m of base.fails) console.log('  FAIL ' + m);
let bad = 0;
if (SELF) {
  const BREAKS = [
    ['the cap', s => s.replace('const CAP = 50,', 'const CAP = 500,')],
    ['a group split per row', s => s.replace("const s = { id: ++seq, t, group: group || null, diffs, name: nameOf(diffs, group) };\n      steps.push(s);",
      "let s; for (const d of diffs) { s = { id: ++seq, t, group: null, diffs: [d], name: nameOf([d], null) }; steps.push(s); }")],
    ['no merge', s => s.replace('t - last.t < MERGE_MS', 't - last.t < 0')],
    ['remove undoes the later steps too', s => s.replace('steps.splice(i, 1); at--;\n      put(back);', 'const tail = steps.splice(i); at = i; for (const t of tail.slice(1)) for (const d of t.diffs) back.push([d.k, d.b]);\n      put(back);')],
    ['a conflict guessed', s => s.replace("const c = H.conflicts(i);", "const c = [];")],
    ['a build per row', s => s.replace("try { o.apply(pairs.map(p => p[0])); } catch (e) {}", "for (const p of pairs) { H.builds++; try { o.apply([p[0]]); } catch (e) {} }")],
    ['view keys recorded', s => s.replace("if (o.view && o.view(k)) continue; const b", "const b")],
    ['the redo kept', s => s.replace('if (at < steps.length) steps.length = at;', '')],
    ['a polling timer', s => s + '\nsetInterval(() => {}, 1000);'],
  ];
  for (const [nm, f] of BREAKS) {
    const s2 = f(SRC);
    if (s2 === SRC) { console.log('  selftest ' + nm + ': the break did not apply'); bad++; continue; }
    const r = run(s2, WIRE);
    if (!r.fails.length) { console.log('  selftest ' + nm + ': NOT CAUGHT'); bad++; }
  }
  const WB = [
    ['the build list without it', w => Object.assign({}, w, { build: w.build.replace("'edit_history.js',", "'edit_hist0ry.js',") })],
    ['the camera door named setView again', w => Object.assign({}, w, { editor: w.editor.replace('function setCamView(', 'function setView(') })],
    ['no load reset', w => Object.assign({}, w, { garage: w.garage.replace('window.EDIT_HISTORY.loaded()', 'window.EDIT_HISTORY.size()') })],
  ];
  for (const [nm, f] of WB) { const w2 = f(WIRE); if (JSON.stringify(w2) === JSON.stringify(WIRE)) { console.log('  selftest ' + nm + ': the break did not apply'); bad++; continue; }
    if (!run(SRC, w2).fails.length) { console.log('  selftest ' + nm + ': NOT CAUGHT'); bad++; } }
  console.log('  selftest: ' + (BREAKS.length + WB.length - bad) + ' of ' + (BREAKS.length + WB.length) + ' caught');
}
console.log('GATE HISTORY: ' + (bad || base.fails.length ? 'FAIL' : 'PASS'));
process.exitCode = bad || base.fails.length ? 1 : 0;
