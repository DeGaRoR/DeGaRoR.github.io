#!/usr/bin/env node
// render_js.js - THE RENDER CALL'S OWN JAVASCRIPT, WITH NO DRIVER AND NO GPU (PERF-LEAD 15 Dec 2026, A0's ask: the 1660's render
// call is 25 ms of its frame even when its GPU needs under 25 - is that three's JS, the driver, or waiting?)
// The whole page in node (tools/_page_node.js) on a graphics preset, the town on as it is flown, the flight paused at the taxi pin
// and in the air over it. At the measured frames every GL call the page makes is an EMPTY function (a plain own property, no
// recorder): what is left is pure JS. Read by V8's sampling profiler and by a clock round renderer.render.
//   node tools/perf/render_js.js --preset retro|potato|gamer [--frames 240] [--agl 120] [--query town=0] [--build builds/x.json]
//        [--out <dir>] [--size 1920x1080]
// Prints, a view: render ms a frame (median), the same with the scene's matrix walk off (the most a static-matrix fix can win), the
// walk / cull / draw split, the GL calls a frame, and the scene's objects by top-level group (all, walked, auto-updated, moved).
// ALONE in its token: it is a timing. Node's vm global is slower than a page's on a global lookup (Math.*), so read it as a ceiling.
'use strict';
const fs = require('fs'), path = require('path'), { Session } = require('inspector');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; };
const PRESET = opt('preset', 'retro'), N = +opt('frames', 240), AGL = +opt('agl', 120), OUT = opt('out', ''), SIZE = opt('size', '1920x1080').split('x').map(Number);
const ROOT = path.join(__dirname, '..', '..'), BUILD = opt('build', 'builds/cessna172r_2026-11-08.json');
const { openPage } = require('../_page_node.js');
const log = s => console.log(new Date().toTimeString().slice(0, 8) + ' ' + s);
const ms = () => Number(process.hrtime.bigint()) / 1e6;
const med = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
const r2 = v => Math.round(v * 100) / 100;
const SRC = fs.readFileSync(path.join(ROOT, 'vendor', 'three.min.js'), 'utf8'), LINES = SRC.split('\n');

// THE GL: an object over the recording GL whose own properties are its constants (read once) and, while `fast`, empty functions
const glSets = [];
const HOT = /^(uniform|bind|draw|enable|disable|vertexAttrib|bufferSubData|bufferData|tex|compressedTex|useProgram|active|blend|depth|stencil|color|cull|front|polygonOffset|viewport|scissor|clear|pixelStore|sample|generateMipmap|invalidate|blit|framebuffer|multiDraw|lineWidth|readBuffer|hint)/;
function glWrap(gl) {
  const o = Object.create(gl), names = new Set((SRC.match(/\.[A-Z][A-Z0-9_]{2,}\b/g) || []).map(s => s.slice(1)));
  for (const n of names) { const v = gl[n]; if (typeof v === 'number') o[n] = v; }
  const hot = new Set((SRC.match(/\.[a-z][A-Za-z0-9]+(?=\()/g) || []).map(s => s.slice(1)).filter(n => HOT.test(n) && !/^(bind|clear|clearDepth|colorSpace)$/.test(n) || n === 'clear'));
  const G = { o, gl, hot: [...hot].filter(n => typeof gl[n] === 'function'), calls: 0, by: {}, mode: 'rec' }; glSets.push(G); return o;
}
function glMode(mode) { for (const G of glSets) for (const n of G.hot) {
  if (mode === 'rec') delete G.o[n];
  else if (mode === 'uni' && /^uniform/.test(n)) G.o[n] = function (loc, a, b, c, d) { if (!loc) return; const mtx = /^uniformMatrix/.test(n), v = mtx ? b : a, arr = v !== null && typeof v === 'object', now = arr ? Array.from(v) : [a, b, c, d], U = G.uni || (G.uni = { last: new Map(), by: {} });
    const k = (loc.name || '?').replace(/\[0\]$/, '[]'), e = U.by[k] || (U.by[k] = { n: 0, same: 0, fl: 0, f: n }), was = U.last.get(loc); e.n++; e.fl += arr ? now.length : 1; let eq = !!was && was.length === now.length; for (let i = 0; eq && i < now.length; i++) if (was[i] !== now[i]) eq = false; if (eq) e.same++; U.last.set(loc, now); };
  else if (mode === 'count') G.o[n] = function () { G.calls++; G.by[n] = (G.by[n] || 0) + 1; };
  else G.o[n] = function () {}; } }

// THE ARRAYS CACHED (the ceiling of "send an array only when it changed"): three keeps the last value of a single uniform and compares;
// an ARRAY uniform (PureArrayUniform) goes out at every material change. Here each array of every program gets the same compare
function arrayCache(R, on) {
  let n = 0; const FL = { 5126: 1, 35664: 2, 35665: 3, 35666: 4, 35674: 4, 35675: 9, 35676: 16 };
  const walk = u => { if (u.seq) { u.seq.forEach(walk); return; } const w = FL[u.type]; if (!w || !(u.size > 1) || !u.setValue) return; n++;
    if (!on) { if (u.__sv) { u.setValue = u.__sv; u.__sv = null; } return; } if (u.__sv) return; const sv = u.__sv = u.setValue, c = new Float32Array(u.size * w).fill(NaN);
    u.setValue = function (gl, v, t) { let eq = true, k = 0; const m = Math.min(v.length, c.length);
      if (typeof v[0] === 'number') { for (let i = 0; i < m; i++) { const f = Math.fround(v[i]); if (c[i] !== f) { c[i] = f; eq = false; } } }
      else for (let i = 0; i < v.length && k < c.length; i++) { const q = v[i]; if (!q) continue; if (w >= 9 || q.elements) { const e = q.elements; for (let j = 0; j < w; j++, k++) { const f = Math.fround(e[j]); if (c[k] !== f) { c[k] = f; eq = false; } } }
        else { const a = q.isColor ? q.r : q.x, b = q.isColor ? q.g : q.y, d = q.isColor ? q.b : q.z; let f = Math.fround(a); if (c[k] !== f) { c[k] = f; eq = false; } k++; f = Math.fround(b); if (c[k] !== f) { c[k] = f; eq = false; } k++;
          if (w > 2) { f = Math.fround(d); if (c[k] !== f) { c[k] = f; eq = false; } k++; } if (w > 3) { f = Math.fround(q.w); if (c[k] !== f) { c[k] = f; eq = false; } k++; } } }
      if (!eq) sv.call(this, gl, v, t); }; };
  for (const P of R.info.programs) walk(P.getUniforms()); return n; }

function readProfile(prof, frames) {
  const by = new Map(prof.nodes.map(n => [n.id, n])), par = new Map(); for (const n of prof.nodes) for (const c of n.children || []) par.set(c, n.id);
  const key = cf => { const f = (cf.url || '').replace(/^.*flyDiy[\\/]/, '') || '(v8)'; return (cf.functionName || '(anon)') + '|' + f.split(/[\\/]/).pop() + ':' + (cf.lineNumber + 1) + ':' + (cf.columnNumber + 1); };
  const self = new Map(), incl = new Map(); let inRender = 0, busy = 0;
  const dts = prof.timeDeltas, S = prof.samples; const cache = new Map();
  const stack = id => { let s = cache.get(id); if (s) return s; s = []; for (let p = id; p != null; p = par.get(p)) s.push(key(by.get(p).callFrame)); cache.set(id, s); return s; };
  for (let i = 0; i < S.length; i++) { const dt = (dts[i + 1] || dts[i]) / 1000, st = stack(S[i]); if (/^\(idle\)/.test(st[0])) continue; busy += dt;
    const k = st.findIndex(x => /^__timedRender/.test(x)); if (k < 0) continue; inRender += dt;
    self.set(st[0], (self.get(st[0]) || 0) + dt); for (const x of new Set(st.slice(0, k))) incl.set(x, (incl.get(x) || 0) + dt); }
  const snip = k => { const m = /three\.min\.js:(\d+):(\d+)$/.exec(k); return m ? (LINES[+m[1] - 1] || '').slice(+m[2] - 1, +m[2] + 75) : ''; };
  const top = (M, n) => [...M].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => r2(v / frames) + '  ' + k + '  ' + snip(k));
  return { busy: r2(busy / frames), render: r2(inRender / frames), incl: top(incl, 34), self: top(self, 26) };
}

// what the matrix walk visits: an object whose own updateMatrixWorld is an empty function stops it there (render_premises SKIP_UMW).
// frozen = both flags off (the visit does nothing at all); top = the topmost objects whose WHOLE subtree is frozen and walks as three's
// own (what a static-walk switch can stop at with no change), and the visits under them; auto = still composed every frame, by name
function visits(S) { const V = {}, A = {}, has = Object.prototype.hasOwnProperty;
  const stopper = o => has.call(o, 'updateMatrixWorld') && (/^(stopWalk|heldWalk)$/.test(o.updateMatrixWorld.name) || /^\s*(function\s*\w*\s*)?\(?[^)]*\)?\s*(=>)?\s*\{\s*\}\s*$/.test(String(o.updateMatrixWorld)));
  const walk = (o, k, vis, path) => { const e = V[k] || (V[k] = { visited: 0, hidden: 0, stops: 0, tops: 0, frozen: 0, ft: 0, fv: 0, own: 0 }); vis = vis && o.visible; e.visited++; if (!vis) e.hidden++;
    const stop = stopper(o), own = has.call(o, 'updateMatrixWorld') && !stop, fz = !o.matrixAutoUpdate && !o.matrixWorldAutoUpdate; if (own) e.own++; if (stop) { e.stops++; return { n: 1, all: false, tops: 0, under: 0 }; } if (fz) e.frozen++;
    else { const key = k + ' > ' + (o.name || o.type).replace(/[0-9.]+/g, '#') + (o.matrixAutoUpdate ? '' : ' (world only)') + (vis ? '' : ' (hidden)'); A[key] = (A[key] || 0) + 1; }
    let all = fz && !own, n = 1; const kids = []; for (const c of o.children) { const r = walk(c, k, vis); n += r.n; kids.push(r); if (!r.all) all = false; }
    if (!all) for (const r of kids) if (r.all) { e.ft++; e.fv += r.n; } return { n, all }; };
  const root = (o, k, vis) => { const r = walk(o, k, vis); if (r.all) { V[k].ft++; V[k].fv += r.n; } };
  for (const c of S.children) { if (c.name === 'premises') { for (const g of c.children) { root(g, g.name, c.visible); V[g.name].tops = g.children.length; } } else root(c, c.name || c.type, true); }
  return { V, A }; }

(async () => {
  const t0 = ms(), rec = { on: false, depth: 0, t: 0, n: 0 }; let R = null;
  const storage = { 'flydiy.wip': fs.readFileSync(path.join(ROOT, BUILD), 'utf8') };
  const P = await openPage({ quiet: true, storage, query: opt('query', ''), width: SIZE[0], height: SIZE[1], glWrap, hooks: {
    afterScript(name, P) { const W = P.win; if (name === 'src/viewer/gfx_settings.js' && W.GFX) W.GFX.set('preset', PRESET); },
    beforeScript(name, P) { if (name !== 'src/viewer/app.js') return;
      Object.defineProperty(P.win, 'FLYDIY_RENDERER', { configurable: true, get: () => R, set: v => { R = v; if (!v || v.__rj) return; v.__rj = true; const r0 = v.render;
        v.render = function __timedRender(a, b) { if (!rec.on || rec.depth) return r0.call(this, a, b); rec.depth = 1; const t = ms(); try { return r0.call(this, a, b); } finally { const d = ms() - t; rec.t += d; rec.n++; if (d > rec.big) { rec.big = d; } if (a && a.children && a.children.length > 20) rec.scene = a, rec.main += d; rec.depth = 0; } }; } }); } } });
  const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000); log('garage after ' + Math.round((ms() - t0) / 1000) + ' s');
  W.document.getElementById('bGo').click();
  const done = () => { const T = W.FLYDIY_TRIPS, t = T && T[T.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
  await P.until(done, 900000); log('rolled out after ' + Math.round((ms() - t0) / 1000) + ' s, preset ' + (W.GFX.get ? W.GFX.get('preset') : '?'));
  const FP = W.FLIGHT_PROBE, pause = W.document.getElementById('bPause'); if (pause) pause.click();
  await P.frames(+opt('settle', 900)); log('settled after ' + Math.round((ms() - t0) / 1000) + ' s');
  const sess = new Session(); sess.connect(); const post = (m, p) => new Promise((ok, no) => sess.post(m, p, (e, r) => e ? no(e) : ok(r)));
  await post('Profiler.enable'); await post('Profiler.setSamplingInterval', { interval: 200 });
  const frames = async n => { const tot = [], main = []; rec.on = true; for (let i = 0; i < n; i++) { rec.t = 0; rec.n = 0; rec.big = 0; rec.main = 0; await P.frames(1); tot.push(rec.t); main.push(rec.main); } rec.on = false; return { total: r2(med(tot)), scene: r2(med(main)), renders: rec.n }; };
  const census = async () => { const S = rec.scene, at = new Map(); S.traverse(o => at.set(o, o.matrixWorld.elements.slice())); await P.frames(30);
    const G = {}; const walk = (o, g, vis) => { const r = G[g] || (G[g] = { all: 0, shown: 0, auto: 0, moved: 0, mesh: 0 }); r.all++; vis = vis && o.visible; if (vis) r.shown++; if (o.matrixAutoUpdate) r.auto++; if (o.isMesh) r.mesh++;
      const a = at.get(o); if (!a) r.moved++; else { const b = o.matrixWorld.elements; for (let i = 0; i < 16; i++) if (a[i] !== b[i]) { r.moved++; break; } } for (const c of o.children) walk(c, g, vis); };
    for (const c of S.children) { const k = (c.userData && c.userData.censusOwner) || c.name || c.type; walk(c, k, true); } return G; };
  const view = async name => {
    FP.camSettle && FP.camSettle(); glMode('rec'); await P.frames(240); glMode('count'); await frames(30); for (const G of glSets) G.calls = 0; await P.frames(20); const calls = Math.round(glSets.reduce((s, G) => s + G.calls, 0) / 20);
    const i0 = R.info.render.calls, G = await census();
    glMode('off'); await frames(60); const base = await frames(N), S = rec.scene;
    S.matrixWorldAutoUpdate = false; await frames(30); const off = await frames(N); S.matrixWorldAutoUpdate = true; await frames(30); const base2 = await frames(N);
    if (W.WALK_SKIP && W.WALK_SKIP.on) { const K = W.WALK_SKIP, a = []; for (const on of [0, 1, 1, 0, 0, 1]) { K.set(!!on); glMode('off'); await frames(on ? 200 : 30); const r = await frames(N); a.push((on ? 'on ' : 'off ') + r.total); } await frames(1);
      K.set(true); await frames(200); console.log('  MWFIX ' + PRESET + ' ' + name + ' (render ms, the switch in one page): ' + a.join(' | ') + ' | ' + JSON.stringify(K.stats));
      // the walk alone, the box's noise kept out: the scene's own updateMatrixWorld, 300 calls an arm
      const S1 = rec.scene, walk = () => { const a = []; for (let i = 0; i < 300; i++) { const t = ms(); S1.updateMatrixWorld(); a.push(ms() - t); } return r2(med(a)); }, w = [];
      for (const on of [0, 1, 1, 0]) { K.set(!!on); await frames(on ? 200 : 5); w.push((on ? 'on ' : 'off ') + walk()); } K.set(true); await frames(200);
      { const roots = []; for (const c of S1.children) { if (c.name === 'premises') roots.push(...c.children); else roots.push(c); } const by = {}; for (const c of roots) { let n = 0, au = 0; c.traverse(o => { n++; if (o.matrixAutoUpdate) au++; }); const b = []; for (let i = 0; i < 60; i++) { const t = ms(); c.updateMatrixWorld(true); b.push(ms() - t); } const k = c.name || c.type, e = by[k] || (by[k] = [0, 0, 0]); e[0] += med(b); e[1] += n; e[2] += au; }
        console.log('  THE WALK BY GROUP, the switch on (ms, objects, composed): ' + Object.entries(by).sort((x, y) => y[1][0] - x[1][0]).slice(0, 12).map(([k, e]) => k + ' ' + e[0].toFixed(3) + ' / ' + e[1] + ' / ' + e[2]).join(' | ')); }
      console.log('  MWFIX the walk alone (ms): ' + w.join(' | ') + ' | ' + JSON.stringify(K.stats)); }
    // THE CEILINGS (A0 15 Dec): children arrays cut for the arm, given back after it. hidden = every topmost hidden subtree out of the
    // graph (three's cull stops at a hidden object already: this one can only win the walk); undrawn = every subtree nothing of which
    // was drawn (a perfect cell cull: the most any detaching can win, walk and cull together); undrawnwalk = that, the walk off too
    const cut = keep => { const was = []; const go = o => { const k = o.children.filter(keep); if (k.length !== o.children.length) { was.push([o, o.children]); o.children = k; } for (const c of k) go(c); }; go(S); return () => { for (const [o, c] of was) { const add = o.children.filter(x => c.indexOf(x) < 0); o.children = add.length ? c.concat(add) : c; } }; };
    let back = cut(o => o.visible); await frames(30); const hid = await frames(N); back();
    const drawn = new Set(), rb = R.renderBufferDirect; R.renderBufferDirect = function (a, b, c, d, o) { for (let q = o; q && !drawn.has(q); q = q.parent) drawn.add(q); return rb.apply(this, arguments); };
    await frames(3); R.renderBufferDirect = rb; let left = 0; back = cut(o => drawn.has(o) || o.isLight || o.isCamera || (o.target && o.target.isObject3D)); S.traverse(() => left++);
    await frames(30); const und = await frames(N); S.matrixWorldAutoUpdate = false; await frames(30); const undw = await frames(N); S.matrixWorldAutoUpdate = true; back(); await frames(30); const base3 = await frames(N);
    console.log('  CEILINGS ' + PRESET + ' ' + name + ' (render ms): base ' + base.total + ' / ' + base2.total + ' / ' + base3.total + ' | walk off ' + off.total + ' | hidden detached ' + hid.total + ' | undrawn detached ' + und.total + ' (' + left + ' objects left) | + walk off ' + undw.total);
    // THE DRAWS BY MATERIAL FAMILY: ms, draws, material and program changes, GL calls (a clock round every draw: shares, not totals)
    { const F = {}; let on = true, lm = null, lp = null; const calls = () => glSets.reduce((q, G) => q + G.calls, 0), hr = process.hrtime.bigint;
      R.renderBufferDirect = function (a, b, c, m) { const k = [].concat((m.userData && m.userData.progOwner) || m.type)[0].split(' / ').slice(0, 2).join(' / '), e = F[k] || (F[k] = { ms: 0, n: 0, gl: 0, mat: 0, prog: 0 }), g0 = calls(), t = hr(), r = rb.apply(this, arguments); e.ms += Number(hr() - t) / 1e6; e.n++; e.gl += calls() - g0; if (m !== lm) e.mat++; lm = m; const P = R.properties.get(m).currentProgram; if (P !== lp) e.prog++; lp = P; return r; };
      await frames(60); for (const k in F) delete F[k]; await frames(120); const T = JSON.parse(JSON.stringify(F)); glMode('count'); await frames(5); for (const k in F) delete F[k]; for (const G of glSets) G.by = {}; await frames(40); R.renderBufferDirect = rb;
      console.log('  DRAWS BY FAMILY (a frame): ms | draws | us a draw | GL calls a draw | material changes | program changes');
      for (const [k, e] of Object.entries(T).sort((x, y) => y[1].ms - x[1].ms).slice(0, 22)) console.log('    ' + r2(e.ms / 120).toFixed(2).padStart(6) + ' ' + String(r2(e.n / 120)).padStart(7) + ' ' + r2(e.ms * 1000 / e.n).toFixed(1).padStart(6) + ' ' + r2(F[k] ? F[k].gl / F[k].n : 0).toFixed(1).padStart(6) + ' ' + String(r2(e.mat / 120)).padStart(7) + ' ' + String(r2(e.prog / 120)).padStart(7) + '  ' + k);
      const by = {}; for (const G of glSets) for (const k in G.by) by[k] = (by[k] || 0) + G.by[k]; console.log('  GL CALLS BY METHOD (a frame): ' + Object.entries(by).sort((x, y) => y[1] - x[1]).slice(0, 18).map(([k, v]) => k + ' ' + Math.round(v / 40)).join(', ')); glMode('off'); }
    { const a = []; let n = 0; const cnt = async () => { glMode('count'); await frames(3); for (const G of glSets) G.calls = 0; await frames(10); const c = Math.round(glSets.reduce((q, G) => q + G.calls, 0) / 10); glMode('off'); return c; };
      for (const on of [0, 1, 1, 0]) { n = arrayCache(R, on); await frames(20); const r = await frames(N); a.push((on ? 'cached ' : 'as three ') + r.total + ' ms, ' + await cnt() + ' GL calls'); } console.log('  THE ARRAY UNIFORMS (' + n + ' in ' + R.info.programs.length + ' programs) sent only when changed: ' + a.join(' | ')); }
    { for (const G of glSets) G.uni = null; glMode('uni'); await frames(10); for (const G of glSets) if (G.uni) G.uni.by = {}; await frames(20); const by = {}; for (const G of glSets) if (G.uni) for (const k in G.uni.by) { const e = G.uni.by[k], t = by[k] || (by[k] = { n: 0, same: 0, fl: 0, f: e.f }); t.n += e.n; t.same += e.same; t.fl += e.fl; }
      const L = Object.entries(by), S2 = q => Math.round(L.reduce((a, [, e]) => a + e[q], 0) / 20); console.log('  UNIFORMS SENT (a frame): ' + S2('n') + ', the same as that program already held ' + S2('same') + ' | by name: calls, same, floats a call, how');
      for (const [k, e] of L.sort((x, y) => y[1].same - x[1].same).slice(0, 40)) console.log('    ' + String(r2(e.n / 20)).padStart(8) + String(r2(e.same / 20)).padStart(8) + String(r2(e.fl / e.n)).padStart(7) + '  ' + e.f.padEnd(17) + k); glMode('off'); }
    await post('Profiler.start'); await frames(N); const pr = (await post('Profiler.stop')).profile, rd = readProfile(pr, N); glMode('rec');
    const sum = Object.values(G).reduce((a, g) => { for (const k in g) a[k] = (a[k] || 0) + g[k]; return a; }, {});
    log('VIEW ' + PRESET + ' ' + name + ': render ' + base.total + ' / ' + base2.total + ' ms a frame (the scene ' + base.scene + ' / ' + base2.scene + '; ' + base.renders + ' renders), matrix walk off ' + off.total + ' (scene ' + off.scene + '); GL calls ' + calls + '; objects ' + JSON.stringify(sum));
    for (const [k, g] of Object.entries(G).sort((a, b) => b[1].all - a[1].all).slice(0, 16)) console.log('    ' + String(g.all).padStart(6) + ' all ' + String(g.shown).padStart(6) + ' shown ' + String(g.auto).padStart(6) + ' auto ' + String(g.mesh).padStart(6) + ' mesh ' + String(g.moved).padStart(5) + ' moved  ' + k);
    console.log('  profile: busy ' + rd.busy + ' ms a frame, render ' + rd.render + '\n  INCLUSIVE'); for (const l of rd.incl) console.log('    ' + l); console.log('  SELF'); for (const l of rd.self) console.log('    ' + l);
    { const { V, A } = visits(S), sum = q => Object.values(V).reduce((n, v) => n + v[q], 0); console.log('  THE WALK VISITS ' + sum('visited') + ': frozen ' + sum('frozen') + ', under ' + sum('ft') + ' wholly frozen tops ' + sum('fv'));
      for (const [k, v] of Object.entries(V).sort((x, y) => y[1].visited - x[1].visited).slice(0, 22)) console.log('    ' + String(v.visited).padStart(6) + ' visited ' + String(v.hidden).padStart(6) + ' hidden ' + String(v.frozen).padStart(6) + ' frozen ' + String(v.fv).padStart(6) + ' under ' + String(v.ft).padStart(5) + ' tops ' + String(v.stops).padStart(5) + ' stops ' + String(v.own).padStart(3) + ' own walk ' + String(v.tops || '').padStart(5) + ' children  ' + k);
      console.log('  NOT FROZEN, by name'); for (const [k, n] of Object.entries(A).sort((x, y) => y[1] - x[1]).slice(0, 40)) console.log('    ' + String(n).padStart(6) + '  ' + k); }
    if (OUT) { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, PRESET + '_' + name + '.cpuprofile'), JSON.stringify(pr)); }
  };
  const at = { x: 263.5, z: 727.6 }, g = FP.world().terrainH(at.x, at.z);
  const pose = { x: at.x, z: at.z, y: g, hdg: 0.716 }; let c = await FP.place({ pose }); log('taxi pin, CG ' + (c ? Array.from(c).map(v => +(+v).toFixed(1)) : c)); await view('taxi');
  c = await FP.place({ at: [at.x, g + AGL, at.z], zeroV: true }); log('air, CG ' + (c ? Array.from(c).map(v => +(+v).toFixed(1)) : c)); await P.frames(300); await view('air');
  if (P.errors.length) log('page errors: ' + P.errors.slice(0, 3).join(' | ').slice(0, 400));
  log('RENDER_JS_OK'); process.exit(0);
})().catch(e => { console.log('FAILED ' + (e && e.stack || e)); process.exit(1); });
