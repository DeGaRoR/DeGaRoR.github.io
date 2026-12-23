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
//   6 A LAYER MADE AGAIN WITH THE SAME TRIANGLES KEEPS ITS SOUP (surfAll, three.js's own objects): new objects over the
//     same bytes keep the soup and its obstacle grid, and the kept soup IS a fresh walk's, byte for byte; a vertex, a
//     matrix, the layer frame, the scale or the attribute's layout changed - walked again; TANK_SOUP_KEEP_OFF walks always
//   7 THE CAVITY BAKE: A PASS NEVER LETS GO OF ITS OWN BAKES (aeroweather.js, three.js's own objects): an aeroplane bigger
//     than the room, built again, is taken whole - its aCav the bake of those arrays byte for byte, each a copy -, also with
//     another group baked between; the room is bounded; a moved vertex bakes that part again; the old rule re-bakes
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

// ---- 6 a layer made again with the same triangles keeps its soup, and only then
guard('6', () => {
  const THREE = require(path.join(ROOT, 'vendor', 'three.min.js'));
  const A = page(SPEC, {});
  A.ctx.THREE = THREE;
  const { surfAll, obstIndex } = A.E.soup;
  // a sheet (two quads of skin and a dash face), the engine (an indexed box, turned) and the cowl (a plain cylinder and
  // an interleaved strip), in a layer frame that is turned and moved
  const sheet = { V: [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1]], F: [{ v: [0, 1, 2, 3], m: 'skin' }, { v: [0, 1, 5, 4], m: 'dash' }] };
  const ctx = { mesh: sheet, P: { planeScale: 1 } };
  const inv = new THREE.Matrix4().makeRotationY(0.3).setPosition(0.2, -0.1, 0.4);
  const scene = new THREE.Scene();
  const strip = () => {
    const ib = new THREE.InterleavedBuffer(new Float32Array([0, 0, 0, 9, 1, 0, 0, 9, 0, 1, 0, 9, 1, 1, 0.5, 9, 0, 1, 0.25, 9, 1, 0, 0.125, 9]), 4);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0)); return g;
  };
  const geos0 = { box: new THREE.BoxGeometry(0.4, 0.3, 0.5, 2, 2, 2), cyl: new THREE.CylinderGeometry(0.2, 0.25, 0.6, 12).toNonIndexed(), strip: strip() };
  let layers = [];
  const make = (geos, o) => {
    o = o || {};
    for (const L of layers) scene.remove(L);
    const eng = new THREE.Group(); eng.name = 'cageLayer:eng';
    const box = new THREE.Mesh(geos.box); box.position.set(0.5 + (o.dx || 0), 0.4, -0.6); box.rotation.set(0.1, 0.2, 0.05); eng.add(box);
    const cowl = new THREE.Group(); cowl.name = 'cageLayer:cowl';
    const sub = new THREE.Group(); sub.position.set(0, 0.1, -0.9); cowl.add(sub);
    sub.add(new THREE.Mesh(geos.cyl)); const st = new THREE.Mesh(geos.strip); st.position.set(-0.3, 0, 0); sub.add(st);
    layers = [eng, cowl]; scene.add(eng); scene.add(cowl); scene.updateMatrixWorld(true);
  };
  // the same numbers in new objects: every array copied (geometry.clone), so nothing is shared but the bytes
  const fresh = () => ({ box: geos0.box.clone(), cyl: geos0.cyl.clone(), strip: strip() });
  const stat = () => A.E.index().soup || {};
  make(geos0);
  const S0 = surfAll(ctx, scene, inv), O0 = obstIndex(S0);
  const nExp = 4 + geos0.box.index.count / 3 + geos0.cyl.attributes.position.count / 3 + 2;
  ok(stat().built === 1 && S0.n === nExp, '6a the first walk builds the soup (' + S0.n + ' of ' + nExp + ' triangles, built ' + stat().built + ')');
  ok(surfAll(ctx, scene, inv) === S0 && stat().built === 1 && stat().kept === 0, '6b the same objects: the key holds, as before');
  make(fresh());
  const S1 = surfAll(ctx, scene, inv);
  ok(S1 === S0 && stat().built === 1 && stat().kept === 1, '6c the layers made again with the same triangles (new objects, new arrays): the soup stands (built ' + stat().built + ', kept ' + stat().kept + ')');
  ok(obstIndex(S1) === O0, '6d ...and the obstacle grid on it stands');
  const sigNew = S1.sig;
  ok(surfAll(ctx, scene, inv) === S0 && stat().kept === 1, '6e it stands under the new objects\' key: the next ask is the key\'s own hit');
  // the proof: a walk from nothing over the very same scene writes the same soup, byte for byte, under the same key
  A.E.soup.take();
  const F = surfAll(ctx, scene, inv);
  const bytes = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
  ok(F !== S1 && F.n === S1.n && F.nSheet === S1.nSheet && F.sig === sigNew && bytes(F.buf).equals(bytes(S1.buf)) && bytes(F.tag).equals(bytes(S1.tag)),
     '6f the kept soup IS a fresh walk\'s: n, sheet, key, every double and every tag, byte for byte');
  A.E.soup.put(S1);
  // anything else is walked again (each a walk more than the one before: B counts from here)
  let B = stat().built;
  const walked = () => { const b = stat().built, w = b === B + 1; B = b; return w; };
  const moved = fresh(); moved.box.attributes.position.array[7] += 1e-6;
  make(moved);
  const S2 = surfAll(ctx, scene, inv);
  ok(S2 !== S0 && !bytes(S2.buf).equals(bytes(S0.buf)) && walked(), '6g one vertex moved by a micrometre: walked again (built ' + stat().built + ')');
  make(fresh(), { dx: 1e-9 });
  const S3 = surfAll(ctx, scene, inv);
  ok(S3 !== S2 && walked(), '6h a mesh moved by a nanometre (its matrixWorld): walked again');
  make(fresh(), { dx: 1e-9 });                       // (new objects: the frame below is read by the soup's own confirm -
                                                     //  under the same objects the key's rounded frame holds, as before)
  const S4 = surfAll(ctx, scene, inv.clone().setPosition(0.2, -0.1, 0.4 + 1e-9));
  ok(S4 !== S3 && walked(), '6i the layer frame moved by a nanometre: walked again');
  make(fresh(), { dx: 1e-9 });
  const S5 = surfAll({ mesh: sheet, P: { planeScale: 1.0000001 } }, scene, S4.inv);
  ok(S5 !== S4 && walked(), '6j the plane\'s scale changed: walked again');
  layers[1].children[0].children[1].geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(strip().attributes.position.data.array), 3));
  scene.updateMatrixWorld(true);
  const S6 = surfAll({ mesh: sheet, P: { planeScale: 1.0000001 } }, scene, S4.inv);
  ok(S6 !== S5 && walked(), '6k the same floats read another way (interleaved -> plain, the stride gone): walked again');
  A.ctx.TANK_SOUP_KEEP_OFF = true;
  make(fresh(), { dx: 1e-9 });
  const k0 = stat().kept, b0 = stat().built;
  surfAll({ mesh: sheet, P: { planeScale: 1.0000001 } }, scene, S4.inv);
  make(fresh(), { dx: 1e-9 });
  surfAll({ mesh: sheet, P: { planeScale: 1.0000001 } }, scene, S4.inv);
  ok(stat().kept === k0 && stat().built === b0 + 2, '6l TANK_SOUP_KEEP_OFF: every new set of objects walked, as before (the A/B)');
});

// ---- 7 the cavity bake: a pass never lets go of its own bakes (the flown model's, every tank commit)
guard('7', () => {
  const THREE = require(path.join(ROOT, 'vendor', 'three.min.js'));
  const WX = require(path.join(ROOT, 'src', 'viewer', 'aeroweather.js'));
  const g0 = { window: global.window };
  global.window = {};                                            // (the switch below is read off window)
  const base0 = WX.AERO_WX_CAV_CAP.base;
  const mat = new THREE.MeshBasicMaterial(); mat.userData.aeroskin = true; mat.userData.aeroFieldM = 1;
  // an aeroplane of 12 parts (a torus each, a different shape a part), the room for about a third of them
  const shapes = Array.from({ length: 12 }, (_, i) => new THREE.TorusGeometry(0.5 + 0.05 * i, 0.12, 10, 24 + i));
  const partBytes = shapes.map(g => g.attributes.position.array.byteLength * 2 + g.index.array.byteLength + g.attributes.position.count * 4);
  const passBytes = partBytes.reduce((a, b) => a + b, 0);
  const plane = (set) => {                                        // the flown model built again: new objects, new arrays, the same bytes
    const grp = new THREE.Group();
    for (const g of (set || shapes)) grp.add(new THREE.Mesh(g.clone(), mat));
    return grp;
  };
  const cavs = grp => grp.children.map(m => m.geometry.attributes.aCav.array);
  try {
    WX.AERO_WX_CAV_CAP.base = Math.round(passBytes / 3);
    const st = () => ({ hit: WX.AERO_WX_CAV_STAT.hit, miss: WX.AERO_WX_CAV_STAT.miss });
    const d = (a, b) => ({ hit: b.hit - a.hit, miss: b.miss - a.miss });
    let s0 = st(); const P1 = plane(); WX.aeroWxBakeCavity(THREE, P1);
    const first = d(s0, st());
    ok(first.miss === 12, '7a the first pass bakes its 12 parts (' + first.miss + ' baked, room ' + (WX.AERO_WX_CAV_CAP.base / 1e3).toFixed(0) + ' kB for a pass of ' + (passBytes / 1e3).toFixed(0) + ' kB)');
    s0 = st(); const P2 = plane(); WX.aeroWxBakeCavity(THREE, P2);
    const second = d(s0, st());
    ok(second.hit === 12 && second.miss === 0, '7b the same aeroplane built again: every part taken from the first pass (' + second.hit + ' taken, ' + second.miss + ' baked)');
    const direct = shapes.map(g => WX.aeroWxCavity(g.attributes.position.array, g.index.array, g.attributes.normal.array, g.attributes.position.count, 1));
    const bytes = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
    ok(cavs(P2).every((c, i) => bytes(c).equals(bytes(direct[i]))) && cavs(P1).every((c, i) => bytes(c).equals(bytes(direct[i]))),
       '7c the taken aCav IS the bake of those arrays, byte for byte (both passes against aeroWxCavity run here)');
    ok(cavs(P2).every((c, i) => c !== cavs(P1)[i]), '7d ...each a copy of its own (no two geometries share an aCav)');
    // another pass between (the editor's mount: other parts), then the flown model again
    const other = new THREE.Group(); other.add(new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), mat));
    WX.aeroWxBakeCavity(THREE, other);
    s0 = st(); WX.aeroWxBakeCavity(THREE, plane());
    const third = d(s0, st());
    ok(third.hit === 12 && third.miss === 0, '7e another group baked between (the editor\'s): the aeroplane still taken whole (' + third.hit + ' taken)');
    ok(WX.aeroWxCavBytes() <= WX.aeroWxCavCap() && WX.aeroWxCavCap() <= WX.AERO_WX_CAV_CAP.base + passBytes + 1,
       '7f the room is bounded: the shared room plus the biggest recent pass (' + (WX.aeroWxCavBytes() / 1e3).toFixed(0) + ' kB kept, cap ' + (WX.aeroWxCavCap() / 1e3).toFixed(0) + ' kB)');
    // a part changed by one float: baked again, and its bake is the changed arrays'
    const P4 = plane(); const pa = P4.children[5].geometry.attributes.position.array; pa[3] += 1e-4;
    s0 = st(); WX.aeroWxBakeCavity(THREE, P4);
    const fourth = d(s0, st()), g5 = P4.children[5].geometry;
    ok(fourth.miss === 1 && fourth.hit === 11 && bytes(g5.attributes.aCav.array).equals(bytes(WX.aeroWxCavity(pa, g5.index.array, g5.attributes.normal.array, g5.attributes.position.count, 1))),
       '7g one vertex moved: that part baked again, from its own arrays; the other 11 taken');
    // the old room, for the A/B: the pass lets go of its own and the next one bakes again (the HP's DC-3, 68 MB over 40)
    // (another aeroplane of the same size, never baked: under the old rule its first pass lets go of its own first parts)
    global.window.AERO_WX_CAV_PASS_OFF = true;
    const shapesB = Array.from({ length: 12 }, (_, i) => new THREE.TorusGeometry(0.52 + 0.05 * i, 0.11, 10, 24 + i));
    WX.aeroWxBakeCavity(THREE, plane(shapesB));
    s0 = st(); WX.aeroWxBakeCavity(THREE, plane(shapesB));
    const off = d(s0, st());
    ok(off.miss > 0, '7h AERO_WX_CAV_PASS_OFF (the old 40 MB rule, here a third of a pass): the aeroplane built again bakes again (' + off.miss + ' of 12 baked) - what every tank commit paid');
  } finally {
    WX.AERO_WX_CAV_CAP.base = base0;
    if (g0.window === undefined) delete global.window; else global.window = g0.window;
  }
});

console.log('GATE TANKTAIL: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
