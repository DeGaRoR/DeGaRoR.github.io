#!/usr/bin/env node
// GATE TANKTAIL (PERF-LEAD 23 Dec, FORK-TANK; the user: "The slow fuel tank recalculation is also a priority"):
// after a tank edit the garage's numbers are computed OFF the page, once per aeroplane, and they are the page's own.
//   1 THE READOUTS WORKER LIVES. Its source is _cage_energy.js's own (the blob readoutWorker() makes), run here in a vm
//     with the real files it imports (src/viewer/balance.js, tools/flight_core.js). Since CORE-MATH-GREEN (8 Nov) the
//     serialised readoutCompute said MathL and the worker had none: every readouts job threw, the worker was declared
//     dead, and the page ran every readout and every balance job itself, on the main thread, after each commit.
//     1a-1b a readouts job answers, no error; 1c-1e its shakedown, fill litres and fill shakedown are the core's own,
//     byte for byte (buildGen / genShakedown / genSpecAtFuel run here directly); 1f the page keeps its worker
//   2 THE BALANCE ANSWER IS THE SAME EITHER WAY: the worker's answer to the slim balance job equals the page's own run of
//     it (the same layer with no Worker: balanceCompute on the page), every field but the job's clock (ms) and seq
//   3 NO SERIALISED WORKER FUNCTION READS A RENAMED GLOBAL: every function a file stringifies into a worker (fn.toString()
//     into a Blob, src/ and tools/_cage_*.js) is read for the file's aliases of a global under a new name (MathL = Math):
//     the page has them, a worker only what its own source declares. Red on readoutCompute without the worker's MathL
//   4 ONE JOB PER AEROPLANE: a request while the same spec is out (a commit that wrote nothing new: commitLater, the
//     garage's own commit) is not posted again when the answer lands - one post, one answer, the listeners told once; 4d-4f a spec
//     that changed while the job was out is still asked (the newest aeroplane, as before)
//   5 A FLOATPLANE KEEPS ITS SECOND ANSWER (its CG handshake reads each answer, G396): the same-spec request is posted
//   node tools/_tanktail_check.js        -> "GATE TANKTAIL: PASS|FAIL"
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const T = __dirname, ROOT = path.join(T, '..');
let fails = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) fails++; return c; };
const CORE = require(path.join(T, 'flight_core.js'));
const ENERGY_SRC = fs.readFileSync(path.join(T, '_cage_energy.js'), 'utf8');
const BASE = 'http://gate.test/flyDiy/';
const clone = o => JSON.parse(JSON.stringify(o));

// a worker that runs the page's own blob source: importScripts reads the repo's files, messages go through JSON
function makeWorkerClass(blobs) {
  const all = [];
  class GateWorker {
    constructor(url) {
      this.src = blobs.get(url); this.inbox = []; this.dead = false; all.push(this);
      const outs = this.outs = [];
      const ctx = vm.createContext({ console, setTimeout, clearTimeout, performance, TextEncoder, TextDecoder });
      ctx.self = ctx;
      ctx.postMessage = m => outs.push(clone(m));
      ctx.importScripts = (...urls) => { for (const u of urls) {
        if (u.indexOf(BASE) !== 0) throw new Error('importScripts outside the page: ' + u);
        const f = path.join(ROOT, u.slice(BASE.length));
        vm.runInContext(fs.readFileSync(f, 'utf8'), ctx, { filename: f }); } };
      vm.runInContext(this.src, ctx, { filename: '[readouts worker]' });
      this.ctx = ctx;
    }
    postMessage(m) { this.inbox.push(clone(m)); }
    terminate() { this.dead = true; }
    // the worker's turn: a job computed, its answers returned
    run(job) { this.outs.length = 0; this.ctx.onmessage({ data: clone(job) }); return this.outs.slice(); }
    // ...or every queued job, each answer handed to the page's onmessage
    flush() {
      let n = 0;
      while (this.inbox.length && !this.dead) {
        const job = this.inbox.shift();
        for (const r of this.run(job)) { n++; if (this.onmessage) this.onmessage({ data: r }); }
      }
      return n;
    }
  }
  GateWorker.all = all;
  return GateWorker;
}

// the energy layer alone, in the game's window: the spec door, the posts' listener, a worker or none
function page(spec0, o) {
  o = o || {};
  const blobs = new Map();
  let spec = clone(spec0), nBlob = 0;
  const heard = [];
  const ctx = vm.createContext({ console, setTimeout, clearTimeout, performance });
  ctx.window = ctx;
  ctx.CAGE_IN_GAME = true;
  ctx.location = { protocol: 'http:', href: BASE + 'index.html' };
  ctx.Blob = class { constructor(parts) { this.text = parts.join(''); } };
  ctx.URL = Object.assign(function (a, b) { return new URL(a, b); },
    { createObjectURL: b => { const u = 'blob:gate/' + (++nBlob); blobs.set(u, b.text); return u; } });
  if (o.worker) ctx.Worker = makeWorkerClass(blobs);
  if (o.pageCore) { ctx.buildGen = CORE.buildGen; ctx.genShakedown = CORE.genShakedown; ctx.genSpecAtFuel = CORE.genSpecAtFuel; }
  if (o.floats) ctx.CAGE_UI = { P: { gearFloats: 1 } };
  ctx.GARAGE_SPEC = { get: () => clone(spec), update: () => {}, onCommit: () => {} };
  ctx.BALANCE_LISTENERS = [r => heard.push(clone(r))];
  vm.runInContext(ENERGY_SRC, ctx, { filename: '_cage_energy.js' });
  return { ctx, E: ctx.CAGE_ENERGY, heard, setSpec: s => { spec = clone(s); },
           worker: () => (ctx.Worker && ctx.Worker.all[ctx.Worker.all.length - 1]) || null };
}

const SPEC = clone(CORE.GEN_DEFAULT);
const SPEC2 = clone(SPEC); SPEC2.fuel = Object.assign({}, SPEC2.fuel, { litres: SPEC2.fuel.litres + 10 });
const SPEC3 = clone(SPEC); SPEC3.fuel = Object.assign({}, SPEC3.fuel, { litres: SPEC3.fuel.litres + 20 });
const guard = (label, fn) => { try { fn(); } catch (e) { ok(false, label + ' threw: ' + String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')); } };

// ---- 1 the readouts worker lives, and answers with the core's own numbers
guard('1', () => {
  const A = page(SPEC, { worker: true });
  A.E.balanceRequest();                               // (the first request makes the worker, as the page's boot does)
  const w = A.worker();
  ok(!!w && typeof w.ctx.onmessage === 'function', '1a the page made its readouts worker from its own source, and the source runs');
  const job = { spec: clone(SPEC), occupants: null, baggage: null, fill: 1, chart: false, seq: 0 };   // (seq 0: the page's readSeq before any request)
  let out = null;
  try { out = (w ? w.run(job) : [])[0] || null; } catch (e) { out = { error: 'threw: ' + e.message }; }
  ok(!!(out && !out.error && out.shake), '1b a readouts job answers, no error' + (out && out.error ? ' (' + String(out.error).split('\n')[0] + ')' : ''));
  const def = CORE.buildGen(clone(SPEC)), shake = CORE.genShakedown(def, {}), S0 = def.spec;
  const L = S0.fuel.litres * 1, fillSh = CORE.genShakedown(CORE.buildGen(CORE.genSpecAtFuel(S0, L)), { slim: true });
  ok(!!out && JSON.stringify(out.shake) === JSON.stringify(clone(shake)), '1c its shakedown is the core\'s own (genShakedown on buildGen), byte for byte' +
     (out && out.shake ? ' (cgX ' + out.shake.cgX + ', mass ' + out.shake.mass + ')' : ''));
  ok(!!out && out.litres === L, '1d its fill litres are the resolved spec\'s (' + L + ')');
  ok(!!out && JSON.stringify(out.fillSh) === JSON.stringify(clone(fillSh)), '1e its fill shakedown is the core\'s own, byte for byte');
  // the page's side: the answer handed to the page's own onmessage - an error answer kills the worker there
  // (readWorkerDead, every readout and balance job on the page from then on); then the balance job out answers
  if (w && out) w.onmessage({ data: out });
  if (w) w.flush();
  ok(!A.E.balance().workerDead && A.E.balance().worker, '1f the page keeps its worker after the readouts answer (workerDead ' + A.E.balance().workerDead + ')');
});

// ---- 2 the balance answer, worker and page
guard('2', () => {
  const A = page(SPEC, { worker: true });
  A.E.balanceRequest(); A.worker().flush();
  const B = page(SPEC, { pageCore: true });
  B.E.balanceRequest();
  const strip = r => { const c = Object.assign({}, r); delete c.ms; delete c.seq; return JSON.stringify(c); };
  ok(A.heard.length === 1 && B.heard.length === 1, '2a one answer each way (worker ' + A.heard.length + ', page ' + B.heard.length + ')');
  ok(!!(A.heard[0] && B.heard[0]) && strip(A.heard[0]) === strip(B.heard[0]), '2b the worker\'s balance answer is the page\'s own, every field but the clock' +
     (A.heard[0] ? ' (cgX ' + A.heard[0].cgX + ', npX ' + A.heard[0].npX + ')' : ''));
});

// ---- 3 no serialised worker function reads a renamed global
// A function stringified into a worker carries its text, not its scope. The trap is a file-local alias of a global
// under a NEW name (MathL = window.Math): the page has it, the worker does not. Every file that stringifies a function
// into a Blob is read for such aliases (a name bound to Math, JSON, Date, Number, Object, Array or a typed array, the
// name not itself a global a worker has); each serialised function using one fails, unless the worker's own source (a
// string in the same file) declares it.
guard('3', () => {
  const files = [];
  const walk = d => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f), s = fs.statSync(p);
    if (s.isDirectory()) walk(p); else if (/\.js$/.test(f)) files.push(p); } };
  walk(path.join(ROOT, 'src')); for (const f of fs.readdirSync(T)) if (/^_cage_.*\.js$/.test(f)) files.push(path.join(T, f));
  const workerGlobals = new Set(Object.getOwnPropertyNames(vm.runInNewContext('this')));
  const BUILTIN = 'Math|JSON|Date|Number|Object|Array|Float64Array|Float32Array|Int32Array|Int16Array|Int8Array|Uint32Array|Uint16Array|Uint8Array';
  let seen = 0, energy = 0;
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8');
    if (!/new Blob\(/.test(src)) continue;
    const names = [...new Set([...src.matchAll(/([A-Za-z_$][\w$]*)\.toString\(\)/g)].map(m => m[1]))];
    const aliases = [...new Set([...src.matchAll(new RegExp('(?:^|[\\s,(])([A-Za-z_$][\\w$]*)\\s*=\\s*(?:(?:window|globalThis|self|GL_)\\.)?(?:' + BUILTIN + ')\\b(?![.\\w$])', 'gm'))].map(m => m[1]))]
      .filter(k => !workerGlobals.has(k));
    const declared = new Set([...src.matchAll(/'(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/g)].map(m => m[1]));
    for (const nm of names) {
      const fm = new RegExp('(?:^|\\n)\\s*(?:async\\s+)?function\\s*\\*?\\s*' + nm.replace(/\$/g, '\\$') + '\\s*\\(').exec(src);
      if (!fm) continue;
      let i = src.indexOf('{', fm.index + fm[0].length), d = 0, j = i;
      for (; j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}') { d--; if (!d) break; } }
      const body = src.slice(i, j + 1).replace(/\/\/[^\n]*/g, '');
      const used = aliases.filter(k => !declared.has(k) && new RegExp('(^|[^\\w$.])' + k.replace(/\$/g, '\\$') + '\\b').test(body));
      seen++; if (/_cage_energy\.js$/.test(f)) energy++;
      ok(!used.length, '3 ' + path.relative(ROOT, f).replace(/\\/g, '/') + ' ' + nm + '(): serialised into a worker, reads no renamed global the worker lacks' +
         (used.length ? ' - reads ' + used.join(', ') : '') + (aliases.length ? ' (the file\'s aliases: ' + aliases.join(', ') + ')' : ''));
    }
  }
  ok(energy === 2, '3z the energy layer\'s two serialised functions were read (readoutCompute, balanceCompute: ' + energy + '; ' + seen + ' in all)');
});

// ---- 4 one job per aeroplane
guard('4', () => {
  const A = page(SPEC, { worker: true });
  A.E.balanceRequest();                              // a tank's commit
  A.E.balanceRequest();                              // ...and a second commit of the same spec
  const b0 = A.E.balance();
  ok(b0.posted === 1 && b0.busy && b0.pending, '4a the same spec asked twice while out: one post, the second waiting (posted ' + b0.posted + ')');
  A.worker().flush();
  const b1 = A.E.balance();
  ok(b1.posted === 1 && b1.deduped === 1 && !b1.busy && !b1.pending && A.worker().inbox.length === 0,
     '4b the answer lands: the waiting request is the spec just answered - not posted again (posted ' + b1.posted + ', deduped ' + b1.deduped + ')');
  ok(A.heard.length === 1, '4c the posts are told once (' + A.heard.length + ')');
  A.setSpec(SPEC2); A.E.balanceRequest();
  A.setSpec(SPEC3); A.E.balanceRequest();
  A.worker().flush();
  const b2 = A.E.balance();
  ok(b2.posted === 3, '4d a newer spec while one is out: asked when the answer lands (posted ' + b2.posted + ')');
  A.worker().flush();
  ok(A.heard.length === 3 && A.heard[2].seq === 3, '4e the newest aeroplane\'s answer lands last (answers ' + A.heard.map(r => '#' + r.seq).join(' ') + ')');
  ok(!A.E.balance().busy && !A.E.balance().pending, '4f nothing left out or waiting');
});

// ---- 5 a floatplane keeps its second answer
guard('5', () => {
  const A = page(SPEC, { worker: true, floats: true });
  A.E.balanceRequest(); A.E.balanceRequest();
  A.worker().flush();
  const b = A.E.balance();
  ok(b.posted === 2 && b.deduped === 0, '5a floats on: the same-spec request is posted again, as before (posted ' + b.posted + ', deduped ' + b.deduped + ')');
});

console.log('GATE TANKTAIL: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
