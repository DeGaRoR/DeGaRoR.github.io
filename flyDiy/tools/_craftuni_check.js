'use strict';
// GATE CRAFTUNI (PERF-LEAD lab, 23 Dec 2026): THE TWO A/B SWITCHES OF THE AEROPLANE'S DRAW COST, run on stubs from app.js's own
// text (no browser, no GPU):
//   1. DEFAULT OFF: without ?craftuni=1 nothing is wrapped (no program's getUniforms, no setter), frame() returns at once;
//      without ?progsort=1 the opaque order is the one before (the old comparator, kept here as the reference) and the
//      renderer's properties are never read;
//   2. ?craftuni=1: a two-program stub drawn the way three r186's setProgram uploads (a material switch re-sends every
//      uniform; array setters flatten and send, no cache): over three frames each program receives the shared arrays
//      exactly once per frame; a mirror pass (a second render() call) once more per call; a parked aeroplane drawing the
//      SAME program from a CLONED block forces the next craft draw to send again; the garage (not live) sends as before;
//      the GL state every draw sees equals that material's own values, always; stats() counts the skips; the program's
//      getUniforms is put back after its first use;
//   3. ?progsort=1: the opaque order groups programs inside a group / order key, materials stay together inside a program,
//      the nearest first inside a material; group and order keys still lead; a material not yet compiled sorts first; the
//      comparator is antisymmetric; the transparent list is never given this sort.
// usage: node tools/_craftuni_check.js
const fs = require('fs'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '../src/viewer/app.js'), 'utf8');
const fail = [];
let checks = 0;
const ok = (c, what) => { checks++; if (!c) fail.push(what); };

// ---- the slices ----
const sA = app.indexOf('  const solidSort = (() => {'), sB = app.indexOf('\n  })();', sA);
const cA = app.indexOf('  const CRAFTUNI = (() => {'), cB = app.indexOf('\n  })();', cA);
ok(sA > 0 && sB > sA, '0 solidSort is in app.js');
ok(cA > 0 && cB > cA, '0 CRAFTUNI is in app.js');
const SORT_SRC = app.slice(sA, sB + 8), CU_SRC = app.slice(cA, cB + 8);
const mkSort = (renderer, search) => new Function('renderer', 'location', SORT_SRC + '\nreturn solidSort;')(renderer, { search });
const mkCU = (renderer, search, W, tsl) => new Function('renderer', 'location', 'TSL_ON', 'window', 'THREE', CU_SRC + '\nreturn CRAFTUNI;')(renderer, { search }, !!tsl, W, {});

// ---- shared stubs ----
const V = (x, y, z) => ({ x, y, z, clone() { return V(this.x, this.y, this.z); }, copy(q) { this.x = q.x; this.y = q.y; this.z = q.z; return this; }, applyMatrix4() { return this; },
  setFromMatrixPosition() { this.x = this.y = this.z = 0; return this; }, distanceTo(q) { return Math.hypot(this.x - q.x, this.y - q.y, this.z - q.z); } });
// the comparator as it stood before PROGSORT (20 Dec SOLID-FIRST), the reference for "off = as before"
const refSort = (R, eye) => {
  let v = null;
  const prep = s => { const m = s.material, o = s.object, b = o.boundingSphere || (s.geometry && s.geometry.boundingSphere); v = v || eye.clone();
    s.rfF = R.info.render.frame; s.rfO = o;
    s.rfK = s.renderOrder === 0 && m.depthWrite && m.depthTest && !m.polygonOffset && !m.stencilWrite && m.colorWrite !== false ? -1 : s.renderOrder;
    if (b && b.radius > 0) s.rfD = Math.max(0, v.copy(b.center).applyMatrix4(o.matrixWorld).distanceTo(eye) - b.radius); else s.rfD = v.setFromMatrixPosition(o.matrixWorld).distanceTo(eye); };
  return (s, t) => { const f = R.info.render.frame; if (s.rfF !== f || s.rfO !== s.object) prep(s); if (t.rfF !== f || t.rfO !== t.object) prep(t);
    return s.groupOrder - t.groupOrder || s.rfK - t.rfK || s.material.id - t.material.id || (s.materialVariant || 0) - (t.materialVariant || 0) || s.rfD - t.rfD || s.id - t.id; };
};
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const items = n => { const mats = [], out = []; for (let i = 0; i < 12; i++) mats.push({ id: 100 + i, depthWrite: rnd() > 0.15, depthTest: true, polygonOffset: rnd() > 0.9, stencilWrite: false, prog: rnd() > 0.1 ? 1 + Math.floor(rnd() * 4) : 0 });
  for (let i = 0; i < n; i++) { const m = mats[Math.floor(rnd() * mats.length)]; out.push({ id: i, groupOrder: rnd() > 0.85 ? 1 : 0, renderOrder: [0, 0, 0, -1, 2][Math.floor(rnd() * 5)], material: m,
    object: { matrixWorld: {} }, geometry: { boundingSphere: { radius: 1, center: V(Math.round(rnd() * 400), 0, 0) } } }); }
  return out; };
const progsOf = () => { const P = new Map(); return { get: m => { if (!P.has(m)) P.set(m, m.prog ? { currentProgram: { id: m.prog * 10 } } : {}); return P.get(m); } }; };

// ---- 1. default off ----
{
  // no properties on the renderer: a read would throw
  const R = { info: { render: { frame: 1 } } }, sort = mkSort(R, ''), eye = V(0, 0, 0); sort.eye(eye);
  const L = items(300), ref = refSort(R, eye), a = L.slice().sort(sort).map(q => q.id).join(), b = L.slice().sort(ref).map(q => q.id).join();
  ok(sort.progsort === false, '1a progsort off without ?progsort=1');
  ok(a === b, '1b off: the opaque order is the one before (the reference comparator)');
  R.info.render.frame = 2; L[3].geometry.boundingSphere.center.x = 999;
  ok(L.slice().sort(sort).map(q => q.id).join() === L.slice().sort(ref).map(q => q.id).join(), '1c off: the next frame (one item moved) still the one before');
  const p = { getUniforms() { return { seq: [] }; } }, g0 = p.getUniforms;
  const R2 = { info: { render: { frame: 1 }, programs: [p] } };
  const W = { AEROSKIN: { aeroSharedU: () => { throw new Error('read while off'); } } };
  const cu = mkCU(R2, '', W); let threw = false; try { cu.frame(true); cu.frame(false); } catch (e) { threw = true; }
  ok(cu.on === false && !threw && p.getUniforms === g0 && cu.stats().frames === 0, '1d craftuni off: frame() returns at once, no program touched, no block read');
  const cuT = mkCU(R2, '?craftuni=1', W, true); ok(cuT.on === false, '1e craftuni stays off under the node renderer (TSL)');
  ok(/\n    CRAFTUNI\.frame\(!inGarage\);/.test(app) && (app.match(/CRAFTUNI\.frame\(/g) || []).length === 1, '1f app.js calls CRAFTUNI.frame once a loop frame, live out of the garage');
  ok(/window\.FLYDIY_CRAFTUNI = \{ on: CRAFTUNI\.on, progsort: solidSort\.progsort, stats: CRAFTUNI\.stats \}/.test(app), '1g window.FLYDIY_CRAFTUNI exposes on, progsort, stats()');
  ok(/uniformsIf: \(\) => UNI/.test(fs.readFileSync(path.join(__dirname, '../src/viewer/skin_scuff.js'), 'utf8')), '1h skin_scuff.js hands its block without making it (uniformsIf)');
}

// ---- 2. craftuni on: a two-program stub, three r186's upload ----
{
  const F4 = 0x8B52, F1 = 0x1406;
  // the fake GL: one state per program, what the draw would read
  const gl = { cur: null, sent: [], useProgram(p) { this.cur = p; }, uniform4fv(addr, a) { this.cur.state[addr] = Array.from(a); this.sent.push([this.cur.name, addr]); },
               uniform1f(addr, x) { this.cur.state[addr] = [x]; this.sent.push([this.cur.name, addr]); } };
  const flat = v => Array.isArray(v) ? v.flatMap(q => typeof q === 'number' ? [q] : [q.x, q.y, q.z, q.w]) : [v];
  // three's PureArrayUniform (flatten + send, no cache) and SingleUniform float (cache-compared)
  const arrU = (id, n) => ({ id, addr: id, size: n, type: F4, cache: [], setValue(g, v) { g.uniform4fv(this.addr, new Float32Array(flat(v))); } });
  const fU = id => ({ id, addr: id, type: F1, cache: [], setValue(g, v) { if (this.cache[0] === v) return; g.uniform1f(this.addr, v); this.cache[0] = v; } });
  const mkProg = (name, id) => { let U; const p = { name, id, state: {}, first: 0 };
    p.getUniforms = function () { if (!U) { this.first++; U = { seq: [arrU('uDecA', 3), arrU('uWxL', 2), fU('uDecN'), arrU('uOwn', 1)] }; } return U; }; return p; };
  const p1 = mkProg('p1', 1), p2 = mkProg('p2', 2), g1 = p1.getUniforms;
  const v4 = (x) => ({ x, y: 0, z: 0, w: 1 });
  const block = { uDecA: { value: [v4(1), v4(2), v4(3)] }, uWxL: { value: [v4(5), v4(6)] }, uDecN: { value: 3 } };
  const clone = { uDecA: { value: [v4(-1), v4(-2), v4(-3)] }, uWxL: { value: [v4(-5), v4(-6)] }, uDecN: { value: 9 } };
  const mat = (id, prog, B) => ({ id, prog, uni: Object.assign({}, B, { uOwn: { value: [v4(id)] } }) });
  const M = [mat(1, p1, block), mat(2, p2, block), mat(3, p1, block), mat(4, p2, block), mat(5, p1, block), mat(6, p2, block)], parked = mat(7, p1, clone);
  const R = { info: { render: { frame: 0 }, programs: [p1, p2] } };
  const cu = mkCU(R, '?craftuni=1', { AEROSKIN: { aeroSharedU: () => block } });
  // three r186 setProgram, as the vendor has it: a new program or a new material uploads the material's uniform list
  let curP = null, curM = null, wrong = 0;
  const draw = m => { const U = m.prog.getUniforms(); let refresh = false;
    if (curP !== m.prog) { gl.useProgram(m.prog); curP = m.prog; refresh = true; }
    if (curM !== m.id) { curM = m.id; refresh = true; }
    if (refresh) for (const u of U.seq) { const l = m.uni[u.id]; if (l && l.needsUpdate !== false) u.setValue(gl, l.value); }
    for (const k in m.uni) if (JSON.stringify(m.prog.state[k]) !== JSON.stringify(flat(m.uni[k].value))) wrong++; };
  const render = list => { R.info.render.frame++; curP = null; curM = null; for (const m of list) draw(m); };
  const sharedSends = () => { const c = {}; for (const [p, a] of gl.sent) if (a === 'uDecA' || a === 'uWxL') c[p + '.' + a] = (c[p + '.' + a] || 0) + 1; return c; };
  const order = [M[0], M[1], M[2], M[3], M[4], M[5], M[0], M[3]];
  let once = true;
  for (let f = 1; f <= 3; f++) {
    block.uDecA.value[0].x = 10 * f; block.uWxL.value[1].y = f;   // written in place before the frame (poseModel, the weathering)
    cu.frame(true); gl.sent.length = 0; render(order);
    const c = sharedSends(); if (!(c['p1.uDecA'] === 1 && c['p2.uDecA'] === 1 && c['p1.uWxL'] === 1 && c['p2.uWxL'] === 1)) once = false;
  }
  ok(once, '2a three frames: each program receives each shared array exactly once per frame');
  ok(wrong === 0, '2b every draw sees its own values (' + wrong + ' wrong)');
  cu.frame(true); const st = cu.stats();
  // per frame: 8 draws, each a switch: 8 x 2 arrays offered, 4 sent (2 programs x 2), 12 skipped
  ok(st.done === 4 && st.skipped === 12 && st.programs === 2 && st.wrapped === 4, '2c stats(): ' + JSON.stringify(st));
  ok(p1.getUniforms === g1 && p1.first === 1, '2d the program\'s getUniforms is put back after its first use');
  // a mirror pass: two render() calls in one loop frame
  block.uDecA.value[1].x = 77; gl.sent.length = 0; render(order); render(order);
  let c = sharedSends(); ok(c['p1.uDecA'] === 2 && c['p2.uWxL'] === 2 && wrong === 0, '2e two render() calls in a frame: once per call ' + JSON.stringify(c));
  // a parked aeroplane on the same program, its own cloned block, between two craft draws
  cu.frame(true); gl.sent.length = 0; render([M[0], parked, M[2], M[1], parked, M[3]]);
  // p1: the craft's (1), the parked clone's (2), the craft's again after it (3), the clone's again (4)
  c = sharedSends(); ok(wrong === 0 && c['p1.uDecA'] === 4 && c['p2.uDecA'] === 1,'2f a parked draw on the same program (cloned block): the next craft draw sends again, right values ' + JSON.stringify(c));
  // the garage: not live, every switch sends as before
  cu.frame(false); gl.sent.length = 0; render(order);
  c = sharedSends(); ok(wrong === 0 && c['p1.uDecA'] === 4 && c['p2.uDecA'] === 4, '2g the garage (not live): every material switch sends, as before ' + JSON.stringify(c));
  // a value changed in place between frames reaches the GL
  cu.frame(true); block.uWxL.value[0].x = 1234; render(order);
  ok(wrong === 0 && p2.state.uWxL[0] === 1234, '2h an in-place change before the next render() reaches every program');
  // a program met after the first scan (pushed), samplers / scalars never wrapped
  const p3 = mkProg('p3', 3); R.info.programs.push(p3); cu.frame(true); M.push(mat(8, p3, block)); render([M[6], M[0], M[6]]);
  ok(wrong === 0 && cu.stats().programs === 3 && !p3.getUniforms().seq.find(u => u.id === 'uDecN').cuSet && !!p3.getUniforms().seq.find(u => u.id === 'uDecA').cuSet,
     '2i a new program is met at the next frame; scalars are left to three, the shared arrays wrapped');
  ok(!p1.getUniforms().seq.find(u => u.id === 'uOwn').cuSet, '2j a material\'s own array is never wrapped');
}

// ---- 3. progsort on ----
{
  const R = { info: { render: { frame: 1 } }, properties: progsOf() }, sort = mkSort(R, '?progsort=1'), eye = V(0, 0, 0); sort.eye(eye);
  const L = items(400), got = L.slice().sort(sort);
  ok(sort.progsort === true, '3a progsort on with ?progsort=1');
  const key = q => [q.groupOrder, q.sfK];
  let lead = true, grouped = true, within = true, near = true;
  const pid = q => q.material.prog ? q.material.prog * 10 : -1;
  for (let i = 1; i < got.length; i++) { const a = got[i - 1], b = got[i], ka = key(a), kb = key(b);
    if (ka[0] > kb[0] || (ka[0] === kb[0] && ka[1] > kb[1])) lead = false;
    if (ka[0] === kb[0] && ka[1] === kb[1]) {
      if (pid(a) > pid(b)) grouped = false;
      if (pid(a) === pid(b) && a.material.id > b.material.id) within = false;
      if (a.material === b.material && a.sfD > b.sfD) near = false; } }
  ok(lead, '3b the group and the order key still lead');
  ok(grouped, '3c inside a group / order key the programs are grouped (uncompiled first)');
  ok(within, '3d inside a program the materials stay together');
  ok(near, '3e inside a material the nearest first');
  // one program run per key: never a program met again after another
  let runs = true; { const seen = new Map(); let prev = null; for (const q of got) { const k = key(q).join() + '|' + pid(q); if (k !== prev) { if (seen.has(k)) runs = false; seen.set(k, 1); prev = k; } } }
  ok(runs, '3f each program is one run per group / order key');
  let anti = true; for (let i = 0; i < 60; i++) for (let j = 0; j < 60; j++) if (Math.sign(sort(L[i], L[j])) !== -Math.sign(sort(L[j], L[i]))) anti = false;
  ok(anti, '3g the comparator is antisymmetric');
  // a program rebuilt between frames is met at the next frame
  const m0 = got.find(q => q.material.prog).material; R.properties.get(m0).currentProgram = { id: 999 }; R.info.render.frame = 2;
  const again = L.slice().sort(sort), last = again.filter(q => key(q).join() === key(again.find(x => x.material === m0)).join());
  ok(last[last.length - 1].material === m0 || last.slice(last.findIndex(q => q.material === m0)).every(q => q.material === m0), '3h a rebuilt program is read again at the next frame');
  ok(!/setTransparentSort\([^)]*solidSort/.test(app) && /renderer\.setOpaqueSort\(solidSort\)/.test(app), '3i the transparent list is never given this sort');
}

if (fail.length) { for (const f of fail) console.log('  ! ' + f); console.log('GATE CRAFTUNI: FAIL (' + fail.length + ': ' + fail[0] + ')'); process.exit(1); }
console.log('GATE CRAFTUNI: PASS');
