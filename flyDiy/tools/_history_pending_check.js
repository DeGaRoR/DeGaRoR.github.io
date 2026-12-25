'use strict';
// GATE HISTPENDING (run_gates reads the verdict line): PASS once every assert below has run; any throw, sync or async, is a FAIL line
let done = false;
process.on('exit', () => { if (!done) { console.log('GATE HISTPENDING: FAIL'); process.exitCode = 1; } });
const fs = require('fs'), vm = require('vm'), assert = require('node:assert/strict');
const read = f => fs.readFileSync(__dirname + '/../src/viewer/' + f + '.js', 'utf8');
const { makeHistory, CAP, MERGE_MS } = require('../src/viewer/edit_history.js');
let time = 0, builds = 0;
const P = { span: 10, seats: 2, view: 0 };
const h = makeHistory({ P: () => P, now: () => time, apply: () => builds++, view: k => k === 'view' });
h.base(); P.view++; assert(!h.canUndo());
P.span = 11; assert(h.canUndo()); assert.equal(h.size(), 0);
h.undo(); assert.equal(P.span, 10); h.redo(); assert.equal(P.span, 11);
P.span = 14; h.undo(); assert.equal(P.span, 10); assert.equal(h.size(), 1);
h.redo(); assert.equal(P.span, 14); time += MERGE_MS + 1;
P.seats = 4; h.undo(); assert.equal(P.span, 14); assert.equal(P.seats, 2);
assert(h.canRedo()); P.span = 17; assert(!h.canRedo()); assert.equal(h.redo(), false);
assert.equal(P.span, 17); assert.equal(builds, 5);
h.loaded(); h.base();
for (let i=1;i<=CAP;i++) { time+=2000; P.span=i; h.record(); }
time+=2000; P.span=999; h.undo(); assert.equal(P.span,CAP); assert.equal(h.size(),CAP);
h.redo(); assert.equal(P.span,999); h.loaded(); assert(!h.canUndo() && !h.canRedo());

// Drive the real QUICK item before the recording timer has run.
async function ui() {
  const handlers={}, timers=new Map(); let seq=0, state;
  const document={addEventListener(k,f){(handlers[k] ||= []).push(f)},
    getElementById:k=>k==='edView'?{getClientRects:()=>[1]}:null};
  const window={CAGE_UI:{P:{span:10},build(){},syncSliders(){}}};
  const ctx=vm.createContext({window,document,console,setTimeout:f=>{timers.set(++seq,f);return seq},clearTimeout:id=>timers.delete(id)});
  vm.runInContext(read('edit_history'),ctx);
  const editor=read('editor'), item=editor.slice(editor.indexOf("{ k: 'undo', state:"),editor.indexOf("{ k: 'redo', state:"));
  const button=vm.runInContext('['+item+'][0]',ctx);
  window.EDITOR_QUICK_SYNC=()=>{state=button.view()};
  const event=k=>handlers[k].forEach(f=>f({type:k,target:{dataset:{edit:'wing'},closest:()=>null}}));
  const H=window.EDIT_HISTORY;
  event('pointerdown'); event('input'); window.CAGE_UI.P.span=12;
  await Promise.resolve(); assert.equal(state.off,false); assert.match(state.title,/current edit/);
  assert.equal(H.size(),0); button.act(); assert.equal(window.CAGE_UI.P.span,10);
  H.redo(); assert.equal(window.CAGE_UI.P.span,12);
  event('change'); window.CAGE_UI.P.span=15; assert(timers.size);
  window.CAGE_UI.P={span:3}; H.loaded(); await Promise.resolve();
  assert.equal(timers.size,0); assert(button.view().off); assert(!H.canRedo());
  event('pointerdown'); window.CAGE_UI.P.span=5; button.act(); assert.equal(window.CAGE_UI.P.span,3);
  // ONE toolbar repaint an edit (the port onto Brutus-3, 25 Dec): a 60-tick drag after a load repaints once, not per tick;
  // a press that moved nothing repaints nothing; the next edit after an Undo repaints once again
  H.loaded(); let syncs=0; window.EDITOR_QUICK_SYNC=()=>{syncs++;state=button.view()};
  event('pointerdown'); event('click'); await Promise.resolve(); assert.equal(syncs,0);
  for (let i=1;i<=60;i++) { window.CAGE_UI.P.span=3+i/10; event('input'); await Promise.resolve(); }
  assert.equal(syncs,1); assert.equal(state.off,false);
  button.act(); assert.equal(window.CAGE_UI.P.span,3); const s1=syncs;
  event('pointerdown'); for (let i=1;i<=20;i++) { window.CAGE_UI.P.span=3-i/10; event('input'); await Promise.resolve(); }
  assert.equal(syncs,s1+1);
  console.log('PASS immediate Undo, QUICK state, merge, redo branch, cap, slot and delayed callback, one repaint an edit');
  done = true; console.log('GATE HISTPENDING: PASS');
}
ui().catch(e=>{ console.error(e); process.exitCode=1; });
