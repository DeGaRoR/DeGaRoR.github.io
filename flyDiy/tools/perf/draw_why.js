#!/usr/bin/env node
// draw_why.js - WHY A DRAW COSTS WHAT IT COSTS, AND WHICH DRAWS COULD BE ONE (* World piers 15 Dec 2026, A0's ask: a house draw
// is 26 us of three's own JavaScript, a ground draw 7). Beside render_js.js (PERF-LEAD): the same page in node, the same views, every
// GL call an empty function - so three's JS alone, no driver. It only reads: the arms below are put back, nothing of the game changes.
//   node tools/perf/draw_why.js --preset retro [--frames 160] [--agl 120] [--query ...] [--views air,taxi]
//   ... --who 1   no timing: names every building still drawn bag by bag, and why the town's merge (render_premises hlodScan,
//                 house_tarr classifyMat) leaves it out. Counts only, so it may run beside other work.
// Prints, a view: (1) each family's draws by what changed since the draw before it (nothing / the material / the program); (2) by
// full owner and object name; (3) V8's self time inside each family's draws; (4) its materials: programs, programs whose sources are
// equal, materials whose every uniform and state is equal (one could stand for all, no pixel changed), and for each program the
// uniforms its materials differ in; (5) ARMS, each against a base measured round it: opaque draws sorted by program, the equal
// materials shared, one draw kept per mergeable group, one material per program (a WRONG picture: the ceiling of packing what differs
// into a texture array or an attribute), the family not drawn at all.
// ALONE in its token: it is a timing.
'use strict';
const fs = require('fs'), path = require('path'), { Session } = require('inspector');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; };
const PRESET = opt('preset', 'retro'), N = +opt('frames', 160), AGL = +opt('agl', 120), SIZE = opt('size', '1920x1080').split('x').map(Number), VIEWS = opt('views', 'air,taxi').split(',');
const ROOT = path.join(__dirname, '..', '..'), BUILD = opt('build', 'builds/cessna172r_2026-11-08.json');
const FAMS = { house: 'town / houses', prop: 'props / prop library', patch: 'terrain / premises patch', stone: 'terrain / strip stones' };
const { openPage } = require('../_page_node.js');
const log = s => console.log(new Date().toTimeString().slice(0, 8) + ' ' + s), ms = () => Number(process.hrtime.bigint()) / 1e6, hr = process.hrtime.bigint;
const med = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; }, r2 = v => Math.round(v * 100) / 100;
const SRC = fs.readFileSync(path.join(ROOT, 'vendor', 'three.min.js'), 'utf8');

// the GL, as render_js.js has it (empty functions while 'off'), and each program's sources kept for the equality test
const glSets = [], shSrc = new Map(), prSh = new Map();
const HOT = /^(uniform|bind|draw|enable|disable|vertexAttrib|bufferSubData|bufferData|tex|compressedTex|useProgram|active|blend|depth|stencil|color|cull|front|polygonOffset|viewport|scissor|clear|pixelStore|sample|generateMipmap|invalidate|blit|framebuffer|multiDraw)/;
function glWrap(gl) {
  const o = Object.create(gl), names = new Set((SRC.match(/\.[A-Z][A-Z0-9_]{2,}\b/g) || []).map(s => s.slice(1)));
  for (const n of names) { const v = gl[n]; if (typeof v === 'number') o[n] = v; }
  const hot = new Set((SRC.match(/\.[a-z][A-Za-z0-9]+(?=\()/g) || []).map(s => s.slice(1)).filter(n => HOT.test(n) && !/^(bind|clear|clearDepth|colorSpace)$/.test(n) || n === 'clear'));
  o.shaderSource = function (s, t) { shSrc.set(s, String(t)); return gl.shaderSource.apply(this, arguments); };
  o.attachShader = function (p, s) { (prSh.get(p) || prSh.set(p, []).get(p)).push(s); return gl.attachShader.apply(this, arguments); };
  const G = { o, gl, hot: [...hot].filter(n => typeof gl[n] === 'function'), calls: 0, by: {} }; glSets.push(G); return o;
}
function glMode(mode) { for (const G of glSets) for (const n of G.hot) {
  if (mode === 'rec') delete G.o[n];
  else if (mode === 'count') G.o[n] = function () { G.calls++; G.by[n] = (G.by[n] || 0) + 1; };
  else G.o[n] = function () {}; } }

const owner = m => String([].concat((m.userData && m.userData.progOwner) || m.type)[0]);
const famOf = m => { const k = owner(m); for (const f in FAMS) if (k.startsWith(FAMS[f])) return f; return 'other'; };
const nameOf = o => { let s = o.name || ''; for (let p = o.parent; !s && p; p = p.parent) s = p.name ? p.name + ' >' : ''; return (s || o.type).replace(/[0-9]+/g, '#').slice(0, 60); };
const SKIP = new Set(['receiveShadow']);   // set per object by three, not the material's
function val(v, d) {
  if (v === null || v === undefined) return 'n'; const t = typeof v; if (t === 'number' || t === 'boolean' || t === 'string') return String(v); if (t !== 'object') return t;
  if (v.isTexture) return 'T' + v.id; if (v.isWebGLRenderTarget) return 'R' + v.texture.id; if (d > 4) return '~';
  if (v.elements) return 'M' + Array.prototype.join.call(v.elements, ','); if (ArrayBuffer.isView(v)) return 'A' + Array.prototype.join.call(v, ',');
  if (Array.isArray(v)) return '[' + v.map(x => val(x, d + 1)).join(';') + ']'; if (v.isColor) return 'C' + v.r + ',' + v.g + ',' + v.b;
  if (v.toArray) { try { return 'V' + v.toArray().join(','); } catch (e) {} }
  return '{' + Object.keys(v).filter(k => k[0] !== '_').map(k => k + ':' + val(v[k], d + 1)).join(';') + '}'; }
const STATE = ['side', 'transparent', 'depthWrite', 'depthTest', 'depthFunc', 'blending', 'blendSrc', 'blendDst', 'blendEquation', 'polygonOffset', 'polygonOffsetFactor', 'polygonOffsetUnits', 'alphaTest', 'alphaToCoverage', 'colorWrite', 'stencilWrite', 'premultipliedAlpha', 'forceSinglePass', 'wireframe', 'dithering', 'toneMapped', 'visible', 'shadowSide'];

(async () => {
  const t0 = ms(), rec = { on: false, depth: 0, t: 0 }; let R = null;
  const storage = { 'flydiy.wip': fs.readFileSync(path.join(ROOT, BUILD), 'utf8') };
  const P = await openPage({ quiet: true, storage, query: opt('query', ''), width: SIZE[0], height: SIZE[1], glWrap, hooks: {
    afterScript(name, P) { const W = P.win; if (name === 'src/viewer/gfx_settings.js' && W.GFX) W.GFX.set('preset', PRESET); },
    beforeScript(name, P) { if (name !== 'src/viewer/app.js') return;
      Object.defineProperty(P.win, 'FLYDIY_RENDERER', { configurable: true, get: () => R, set: v => { R = v; if (!v || v.__rj) return; v.__rj = true; const r0 = v.render;
        v.render = function __timedRender(a, b) { if (!rec.on || rec.depth) return r0.call(this, a, b); rec.depth = 1; const t = ms(); try { return r0.call(this, a, b); } finally { rec.t += ms() - t; if (a && a.children && a.children.length > 20) rec.scene = a; rec.depth = 0; } }; } }); } } });
  const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000); log('garage after ' + Math.round((ms() - t0) / 1000) + ' s');
  W.document.getElementById('bGo').click();
  await P.until(() => { const T = W.FLYDIY_TRIPS, t = T && T[T.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); }, 900000);
  log('rolled out after ' + Math.round((ms() - t0) / 1000) + ' s, preset ' + (W.GFX.get ? W.GFX.get('preset') : '?'));
  const FP = W.FLIGHT_PROBE, pause = W.document.getElementById('bPause'); if (pause) pause.click();
  await P.frames(+opt('settle', 900)); log('settled after ' + Math.round((ms() - t0) / 1000) + ' s');
  const sess = new Session(); sess.connect(); const post = (m, p) => new Promise((ok, no) => sess.post(m, p, (e, r) => e ? no(e) : ok(r)));
  await post('Profiler.enable'); await post('Profiler.setSamplingInterval', { interval: 100 });
  const frames = async n => { const tot = []; rec.on = true; for (let i = 0; i < n; i++) { rec.t = 0; await P.frames(1); tot.push(rec.t); } rec.on = false; return med(tot); };
  const progOf = m => R.properties.get(m).currentProgram, calls = () => glSets.reduce((q, G) => q + G.calls, 0);

  // WHO: the house family's draws outside the merged cells, by building
  const imgOk = t => { const i = t && t.image; return !!i && (Array.isArray(i) || (i.complete && i.naturalWidth > 0) || (!('complete' in i) && i.width > 0)); };
  const whyMat = m => { const u = m.userData || {}, w = []; const own = k => Object.prototype.hasOwnProperty.call(m, k);
    if (!m.isMeshStandardMaterial) w.push('type ' + m.type); if (m.isMeshPhysicalMaterial) w.push('physical'); if (u.hangarShell) w.push('hangarShell'); if (u.glassShaded) w.push('glass');
    for (const k of ['transparent', 'vertexColors', 'flatShading', 'wireframe', 'polygonOffset', 'envMap', 'aoMap', 'lightMap', 'metalnessMap', 'alphaMap', 'bumpMap', 'displacementMap', 'emissiveMap']) if (m[k]) w.push(k);
    if (m.alphaTest > 0) w.push('alphaTest'); if (m.emissive && (m.emissive.r || m.emissive.g || m.emissive.b)) w.push('emissive'); if (own('customProgramCacheKey')) w.push('own program key');
    if (!u.glassShaded && !u.houseShaded) w.push('not houseShaded'); if (u.houseShaded && !(u.houseU && u.paint && u.dirt)) w.push('no paint/dirt handles'); if (u.houseU && u.houseU.uSnowK && u.houseU.uSnowK.value > 0) w.push('SNOW ' + r2(u.houseU.uSnowK.value));
    const ts = [m.map, m.normalMap, m.roughnessMap].filter(Boolean); if (ts.some(t => t.isCompressedTexture)) w.push('compressed map'); if (ts.some(t => !t.isCompressedTexture && !imgOk(t))) w.push('map not ready');
    for (const k of ['lampKey', 'lampCol', 'emis0', 'smokeShaded', 'parked', 'aeroskin']) if (u[k]) w.push(k); return w.join(', ') || 'mergeable'; };
  // the case (* World's four, 15 Dec, and a fifth): why a mesh under premises:houses is not in its cell's merge (hlodScan, hlodBake)
  const prem = () => { const w = FP.world && FP.world(); for (const x of [w && w.premises, W.WORLD && W.WORLD.premises, W.PREMISES]) if (x && x.hlod) return x; return null; };
  const caseOf = (o, g, cells) => { const u = g.userData || {}, m = o.material;
    if (u.batch) return '0 a merged mesh (' + (g.name || 'batch') + ')';
    const cl = cells.get(g);
    if (!cl) { const w = []; if (!u.thrift) w.push('not thrift'); if (!u.frozen) w.push('not frozen'); if (u.kitAB) w.push('kitAB'); if (u.cityBound) w.push('cityBound'); if (u.detail && !u.detail.keep.length) w.push('keep empty'); return '1 in no cell: ' + (w.join(' + ') || 'none of the reasons (cell owed?)'); }
    if (!cl.bake) return '4 its cell has no bake';
    if (o.parent !== g) return '5 nested below the building (the merge reads its direct children only)';
    if (Array.isArray(m)) return '2 a material array'; const ga = o.geometry.attributes; if (!o.geometry.index) return '2 no index'; if (Object.keys(ga).some(k => ga[k].isInterleavedBufferAttribute)) return '2 interleaved';
    const q = m.userData || {}, f = ['lampKey', 'lampCol', 'emis0', 'smokeShaded', 'parked', 'aeroskin'].filter(k => q[k]); if (m.transparent) f.unshift('transparent');
    if (q.glassShaded) return (f.length ? '2 ' + f.join(' + ') + ' + ' : '3 ') + 'glass (the stack short: ' + !!cl.tarrShort + ')'; if (f.length) return '2 ' + f.join(' + ');
    return '? in a baked cell, no reason found' + (o.userData.merged ? ' (marked merged, yet drawn)' : ''); };
  const who = async name => { FP.camSettle && FP.camSettle(); const PR = prem(), owed = () => { try { return PR.owed(); } catch (e) { return null; } };
    if (PR) { const a = JSON.stringify(owed()), q = PR.stats && PR.stats.queued; let ok = true; try { await P.until(() => { const o = owed(); return (!o || !o.hlod) && !(PR.stats && PR.stats.queued); }, 240000); } catch (e) { ok = false; }
      console.log('  THE RIG AT REST? before: owed ' + a + ', queued ' + q + ' | now: owed ' + JSON.stringify(owed()) + ', queued ' + (PR.stats && PR.stats.queued) + (ok ? '' : ' (NOT at rest)') + ' | stats ' + JSON.stringify(Object.fromEntries(Object.entries(PR.stats || {}).filter(e => /hlod|bake|tarr|houses/i.test(e[0]))))); }
    else console.log('  no premises handle: the cells are not read, the cases are guesses');
    await P.frames(240); const rb = R.renderBufferDirect, B = new Map(); let eye = null;
    const cells = new Map(); if (PR) { let nb = 0, sh = 0; for (const cl of PR.hlod.cellMap.values()) { if (cl.bake) nb++; if (cl.tarrShort) sh++; for (const g of cl.houses) cells.set(g, cl); } console.log('  CELLS ' + PR.hlod.cellMap.size + ', baked ' + nb + ', short of the stack ' + sh + ', buildings in cells ' + cells.size); }
    R.renderBufferDirect = function (cam, sc, geo, m, o) { if (famOf(m) === 'house') { let t = o; for (let p = o; p.parent; p = p.parent) if (p.parent.name === 'premises:houses' || p.parent.name === 'premises:roads' || p.parent.name === 'premises') { t = p; break; } if (!eye) eye = cam.matrixWorld.elements.slice(12, 15); (B.get(t) || B.set(t, []).get(t)).push([o, m]); } return rb.apply(this, arguments); };
    await P.frames(1); R.renderBufferDirect = rb; const C = new Map(), caseAt = new Map(); for (const [g, L] of B) for (const [o, m] of L) { const k = caseOf(Array.isArray(o.material) ? o : { parent: o.parent, geometry: o.geometry, userData: o.userData, material: m }, g, cells) + (g.parent && g.parent.name !== 'premises:houses' ? ' [' + g.parent.name + ']' : ''); caseAt.set(o, k); if (!C.has(k)) C.set(k, { d: 0, g: new Set(), ms: 0 }); const e = C.get(k); e.d++; e.g.add(g); }
    glMode('off'); R.renderBufferDirect = function (a, b, c, m, o) { const k = caseAt.get(o); if (!k || famOf(m) !== 'house') return rb.apply(this, arguments); const t = hr(), r = rb.apply(this, arguments); C.get(k).ms += Number(hr() - t) / 1e6; return r; };
    await P.frames(20); for (const e of C.values()) e.ms = 0; await P.frames(80); R.renderBufferDirect = rb; glMode('rec');
    console.log('\n  BY CASE - ' + PRESET + ' ' + name + ' (draws exact; ms a frame only as good as the machine was free)'); for (const [k, e] of [...C].sort((a, b) => b[1].d - a[1].d)) console.log('    ' + String(e.d).padStart(4) + ' draws ' + r2(e.ms / 80).toFixed(2).padStart(6) + ' ms ' + String(e.g.size).padStart(4) + ' groups  ' + k);
    console.log('\n  WHO - ' + PRESET + ' ' + name + ': ' + [...B.values()].reduce((n, l) => n + l.length, 0) + ' house draws in ' + B.size + ' top groups');
    for (const [g, L] of [...B].sort((a, b) => b[1].length - a[1].length)) { const u = g.userData || {}, D = u.detail, c = D ? D.c : g.position, prim = Object.keys(u).filter(k => /^(string|number|boolean)$/.test(typeof u[k])).map(k => k + '=' + String(u[k]).slice(0, 40)).join(' ');
      console.log('    ' + String(L.length).padStart(3) + ' draws  "' + (g.name || '') + '" under ' + (g.parent && g.parent.name) + ' at ' + Math.round(c.x) + ',' + Math.round(c.z) + ' ' + Math.round(Math.hypot(c.x - eye[0], c.y - eye[1], c.z - eye[2])) + ' m' + (D ? ' R ' + r2(D.R) + ' keep ' + D.keep.length : '') + ' lod1 ' + (u.lod1 ? u.lod1.length : 0) + ' meshes ' + g.children.filter(x => x.isMesh).length + ' | ' + prim);
      const M = new Map(); for (const [o, m] of L) { const k = '[' + caseAt.get(o) + '] ' + owner(m).split(' / ').pop() + ' mat "' + (m.name || '') + '" mesh "' + (o.name || '') + '" parent "' + (o.parent && o.parent.name || '') + '"' + (o.userData.merged ? ' MERGED' : '') + ': ' + whyMat(m); const e = M.get(k) || M.set(k, [0, 0]).get(k); e[0]++; e[1] += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; }
      for (const [k, e] of M) console.log('          x' + e[0] + ' (' + Math.round(e[1]) + ' tris) ' + k); }
    // THE OUTBUILDINGS (* World 16 Dec): why only some stand loose, whose they are, and what a thrift mark would take from their shadow
    if (PR && PR.houses) { const K = PR.kitTownStats ? PR.kitTownStats() : null, eyeV = eye || [0, 0, 0], T = { plots: 0, withOut: 0, builtPlots: 0, builtOut: 0, kitDraws: 0, marked: 0 }, loseAll = [], rows = [];
      const plots = [...(PR.plots() || [])]; T.plots = plots.length; T.withOut = plots.filter(p => p.out).length;
      for (const [id, h] of PR.houses) { const p = h.plot; if (!p || !p.out) continue; T.builtPlots++; const og = (h.extra || []).find(g => g.parent && g.parent.name === 'premises:houses'); if (!og) { T.kitDraws++; continue; } T.builtOut++; if (og.userData.thrift) T.marked++;
        og.updateWorldMatrix(true, false); const c = og.matrixWorld.elements, ms = og.children.filter(m => m.isMesh && m.geometry).map(m => { if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); const r = m.geometry.boundingSphere.radius * Math.max(m.scale.x, m.scale.y, m.scale.z); return { n: owner(m.material).split(' / ').pop() + (m.name ? ' "' + m.name + '"' : ''), r, cast: m.castShadow, lose: m.castShadow && r < 2, tris: (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3 }; });
        loseAll.push(ms.filter(m => m.lose).length); rows.push([Math.hypot(c[12] - eyeV[0], c[14] - eyeV[2]), '    ' + id + ' ' + p.out.kind + (PR.kitOf && PR.kitOf(p) >= 0 ? ' (kit lot, its own out)' : ' (no kit)') + ' at ' + Math.round(c[12]) + ',' + Math.round(c[14]) + ' ' + (B.has(og) ? 'DRAWN LOOSE' : 'not drawn in this view') + ': ' + ms.map(m => m.n + ' r ' + r2(m.r) + ' ' + Math.round(m.tris) + ' t ' + (m.lose ? 'LOSES ITS SHADOW' : m.cast ? 'casts' : 'no shadow now')).join('; ')]); }
      console.log('\n  THE OUTBUILDINGS - ' + PRESET + ' ' + name + ': ' + JSON.stringify(T) + ' | kit ' + (K ? JSON.stringify({ lots: K.lots, outKit: K.outKit, outBuilt: K.outBuilt, outHidden: K.outHidden }) : 'none') + ' | meshes a mark would stop casting, by outbuilding: ' + loseAll.join(' '));
      for (const r of rows.sort((x, y) => x[0] - y[0]).slice(0, 40)) console.log(Math.round(r[0]).toString().padStart(6) + ' m' + r[1]); }
    else console.log('\n  THE OUTBUILDINGS: no premises handle');
    // THE SWITCH for the GPU arm (tools/perf/house_loose.js), proved here: on, the loose house draws go and not one other does
    new Function('window', 'module', fs.readFileSync(path.join(__dirname, 'house_loose.js'), 'utf8'))(W, undefined); const HL = W.HOUSE_LOOSE;
    const tally = async () => { const base = R.renderBufferDirect, own = Object.prototype.hasOwnProperty.call(R, 'renderBufferDirect'), t = { loose: 0, shadow: 0, rest: 0, tris: 0 };
      const was = HL.on; if (was) HL.set(false); const raw = R.renderBufferDirect; R.renderBufferDirect = function (a, sc, g, m, o) { if (sc === null) t.shadow++; else if (HL.loose(o, m)) { t.loose++; t.tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } else t.rest++; return raw.apply(this, arguments); }; if (was) HL.set(true);
      await P.frames(4); if (was) HL.set(false); R.renderBufferDirect = raw; if (was) HL.set(true); void base; void own; return t; };
    const a = await tally(); HL.set(true); const b = await tally(); HL.set(false); const c = await tally(), say = t => 'loose ' + t.loose / 4 + ', others ' + t.rest / 4 + ', shadow ' + t.shadow / 4;
    // the shadow passes frame by frame (Perf Lead 16 Dec: 23.5 a frame once, in the air, hidden): a whole redraw now and then, or every frame?
    const each = async (on, n) => { HL.set(false); const raw = R.renderBufferDirect; let s = 0; R.renderBufferDirect = function (x, sc) { if (sc === null) s++; return raw.apply(this, arguments); }; if (on) HL.set(true);
      const hit = []; for (let i = 0; i < n; i++) { s = 0; await P.frames(1); if (s) hit.push(i + ':' + s); } HL.set(false); R.renderBufferDirect = raw; return hit.length + ' of ' + n + ' frames' + (hit.length ? ' (frame:draws ' + hit.slice(0, 24).join(' ') + (hit.length > 24 ? ' ..' : '') + ')' : ''); };
    const sh = [await each(false, 120), await each(true, 120), await each(false, 120), await each(true, 120)];
    console.log('\n  SHADOW DRAWS BY FRAME - ' + PRESET + ' ' + name + ', from the switch on: off ' + sh[0] + ' | on ' + sh[1] + ' | off ' + sh[2] + ' | on ' + sh[3]);
    console.log('\n  THE SWITCH - ' + PRESET + ' ' + name + ', draws a frame: off ' + say(a) + ' (' + Math.round(a.tris / 4) + ' tris) | on ' + say(b) + ' | off again ' + say(c) + ' | ' + (a.loose > 0 && b.loose === 0 && c.loose === a.loose ? 'the loose draws go and come back' : 'NOT AS MEANT')); };
  const view = async name => {
    if (+opt('who', 0)) return who(name);
    FP.camSettle && FP.camSettle(); glMode('rec'); await P.frames(240); glMode('off'); await frames(60);
    const rb = R.renderBufferDirect;
    // ---- (1) (2): a clock round every draw, by what changed since the one before
    const T = {}, O = {}; let lm = null, lp = null, lg = null; const add = (M, k, d, gl) => { const e = M[k] || (M[k] = { ms: 0, n: 0, gl: 0 }); if (d >= 0) { e.ms += d; e.n++; } else { e.gl += gl; e.gn = (e.gn || 0) + 1; } };
    let timing = true;
    R.renderBufferDirect = function (a, b, c, m, o) { const g0 = calls(), t = hr(), r = rb.apply(this, arguments), d = Number(hr() - t) / 1e6, pr = progOf(m), f = famOf(m);
      const cls = pr !== lp ? 'program' : m !== lm ? 'material' : c !== lg ? 'same material, new geometry' : 'same'; lm = m; lp = pr; lg = c;
      const gl = calls() - g0; add(T, f + ' | ' + cls, timing ? d : -1, gl); if (f !== 'other') add(O, f + ' | ' + owner(m) + ' | ' + nameOf(o) + (o.isInstancedMesh ? ' [inst]' : o.isBatchedMesh ? ' [batch]' : ''), timing ? d : -1, gl); return r; };
    await frames(20); for (const k in T) delete T[k]; for (const k in O) delete O[k]; await frames(N); timing = false; glMode('count'); await frames(6); glMode('off'); R.renderBufferDirect = rb;
    const tab = (M, n) => Object.entries(M).filter(e => e[1].n).sort((x, y) => y[1].ms - x[1].ms).slice(0, n).forEach(([k, e]) => console.log('    ' + r2(e.ms / N).toFixed(2).padStart(6) + ' ms ' + r2(e.n / N).toFixed(1).padStart(7) + ' draws ' + r2(e.ms * 1000 / e.n).toFixed(1).padStart(6) + ' us ' + r2(e.gl / (e.gn || 1)).toFixed(1).padStart(6) + ' gl  ' + k));
    console.log('\n  (1) BY WHAT CHANGED - ' + PRESET + ' ' + name); tab(T, 30); console.log('  (2) BY OWNER AND OBJECT'); tab(O, 46);
    // ---- what is drawn, once: object, material, geometry, the pass
    const D = []; R.renderBufferDirect = function (cam, sc, geo, m, o, grp) { D.push({ cam, geo, m, o, grp, f: famOf(m), p: progOf(m), rt: R.getRenderTarget() }); return rb.apply(this, arguments); };
    await P.frames(1); R.renderBufferDirect = rb;
    const sigM = new Map(), sigOf = m => { let s = sigM.get(m); if (s) return s; const u = R.properties.get(m).uniforms || {}, U = {}; for (const k in u) if (!SKIP.has(k)) U[k] = val(u[k] && u[k].value, 0); const st = STATE.map(k => m[k]).join(','); const p = progOf(m);
      s = { U, st, key: (p ? p.id : '-') + '|' + st + '|' + Object.keys(U).sort().map(k => k + '=' + U[k]).join('&') }; sigM.set(m, s); return s; };
    for (const d of D) if (d.f !== 'other') sigOf(d.m);   // (read now: the next frame may move a shared clock)
    // ---- (3) self time by function inside each family's draws
    const named = { house: function __house(t, a) { return rb.apply(t, a); }, prop: function __prop(t, a) { return rb.apply(t, a); }, patch: function __patch(t, a) { return rb.apply(t, a); }, stone: function __stone(t, a) { return rb.apply(t, a); } };
    R.renderBufferDirect = function (a, b, c, m) { const f = named[famOf(m)]; return f ? f(this, arguments) : rb.apply(this, arguments); };
    await frames(20); await post('Profiler.start'); await frames(N * 2); const prof = (await post('Profiler.stop')).profile; R.renderBufferDirect = rb;
    { const by = new Map(prof.nodes.map(n => [n.id, n])), par = new Map(); for (const n of prof.nodes) for (const c of n.children || []) par.set(c, n.id); const S = {}, LN = SRC.split('\n');
      prof.samples.forEach((id, i) => { const dt = (prof.timeDeltas[i + 1] || prof.timeDeltas[i]) / 1000; let f = null; for (let p = id; p != null; p = par.get(p)) { const q = /^__(house|prop|patch|stone)$/.exec(by.get(p).callFrame.functionName); if (q) { f = q[1]; break; } } if (!f) return;
        const cf = by.get(id).callFrame, file = (cf.url || '(v8)').split(/[\\/]/).pop(), k = (cf.functionName || '(anon)') + ' ' + file + ':' + (cf.lineNumber + 1) + ':' + (cf.columnNumber + 1) + '  ' + (file === 'three.min.js' ? (LN[cf.lineNumber] || '').slice(cf.columnNumber, cf.columnNumber + 70) : ''); (S[f] = S[f] || {})[k] = (S[f][k] || 0) + dt; });
      for (const f in S) { const tot = Object.values(S[f]).reduce((a, b) => a + b, 0); console.log('  (3) SELF TIME INSIDE ' + f + ' draws: ' + r2(tot / N / 2) + ' ms a frame'); Object.entries(S[f]).sort((a, b) => b[1] - a[1]).slice(0, 12).forEach(([k, v]) => console.log('    ' + (100 * v / tot).toFixed(0).padStart(3) + '%  ' + k)); } }
    // ---- (4) the materials
    const srcKey = new Map(), srcOf = p => { if (!p) return '-'; let s = srcKey.get(p); if (s === undefined) srcKey.set(p, s = (prSh.get(p.program) || []).map(x => shSrc.get(x) || '?').join('\n@@\n')); return s; };
    const passes = new Map(); for (const d of D) { const k = (d.rt ? d.rt.width + 'x' + d.rt.height : 'screen') + ' cam' + (d.cam.id || 0); passes.set(k, (passes.get(k) || 0) + 1); }
    console.log('  passes (draws): ' + [...passes].map(([k, v]) => k + ' ' + v).join(', '));
    const groupKey = d => [d.cam.id, d.rt ? d.rt.texture.id : 0, sigOf(d.m).key, d.o.renderOrder, d.o.castShadow, d.o.receiveShadow, d.o.isInstancedMesh ? 'i' + d.geo.id : d.o.isBatchedMesh ? 'b' : 'm', Object.keys(d.geo.attributes).sort().map(k => k + d.geo.attributes[k].itemSize).join()].join('#');
    const plan = {};
    for (const f in FAMS) { const L = D.filter(d => d.f === f); if (!L.length) { console.log('  (4) ' + f + ': nothing drawn'); continue; }
      const mats = new Set(L.map(d => d.m)), sigs = new Map(); for (const m of mats) { const k = sigOf(m).key; (sigs.get(k) || sigs.set(k, []).get(k)).push(m); }
      const progs = new Set(L.map(d => d.p)), srcs = new Map(); for (const p of progs) { const k = srcOf(p); (srcs.get(k) || srcs.set(k, []).get(k)).push(p); }
      const groups = new Map(); for (const d of L) { const k = groupKey(d); (groups.get(k) || groups.set(k, []).get(k)).push(d); }
      plan[f] = { L, mats, sigs, groups };
      console.log('  (4) ' + f + ': ' + L.length + ' draws, ' + mats.size + ' materials (' + sigs.size + ' distinct by every uniform and state), ' + progs.size + ' programs (' + srcs.size + ' distinct by source), ' + groups.size + ' mergeable groups (' + (L.length - groups.size) + ' draws fewer at most)');
      for (const [, v] of srcs) if (v.length > 1) console.log('      same source, ' + v.length + ' programs: ' + [...new Set(L.filter(d => v.includes(d.p)).map(d => owner(d.m)))].join(' + '));
      for (const [, v] of sigs) if (v.length > 1) console.log('      equal materials x' + v.length + ': ' + owner(v[0]) + ' "' + (v[0].name || '') + '" on ' + [...new Set(L.filter(d => v.includes(d.m)).map(d => nameOf(d.o)))].slice(0, 5).join(', '));
      for (const p of progs) { const M = [...mats].filter(m => progOf(m) === p); const vary = {}; for (const m of M) for (const [k, v] of Object.entries(sigOf(m).U)) (vary[k] = vary[k] || new Set()).add(v); const sts = new Set(M.map(m => sigOf(m).st));
        console.log('      program ' + (p ? p.id : '-') + ': ' + L.filter(d => d.p === p).length + ' draws, ' + M.length + ' materials, ' + (p && p.getUniforms ? p.getUniforms().seq.length : '?') + ' uniforms, ' + [...new Set(M.map(owner))].slice(0, 3).join(' + ') + (M.length > 1 ? ' | states ' + sts.size + ' | differ in ' + Object.entries(vary).filter(e => e[1].size > 1).map(([k, v]) => k + ' x' + v.size).join(', ') : '')); } }
    // ---- (5) the arms: base, arm, arm, base
    const arm = async (label, on, off) => { const b1 = await frames(N); await on(); await frames(20); const a1 = await frames(N), a2 = await frames(N); await off(); await frames(20); const b2 = await frames(N);
      console.log('    ' + r2((b1 + b2) / 2 - (a1 + a2) / 2).toFixed(2).padStart(6) + ' ms saved  (base ' + r2(b1) + ' / ' + r2(b2) + ', arm ' + r2(a1) + ' / ' + r2(a2) + ')  ' + label); };
    const swap = map => { let was = []; return [() => { was = []; rec.scene.traverse(o => { if (!o.material) return; const a = Array.isArray(o.material), n = a ? o.material.map(m => map.get(m) || m) : map.get(o.material); if (n && (!a || n.some((m, i) => m !== o.material[i]))) { was.push([o, o.material]); o.material = n; } }); }, () => { for (const [o, m] of was) o.material = m; }]; };
    const hide = objs => { let was = []; return [() => { was = objs.map(o => [o, o.layers.mask]); for (const o of objs) o.layers.mask = 0; }, () => { for (const [o, m] of was) o.layers.mask = m; }]; };
    console.log('  (5) ARMS, ms of the whole render call');
    await arm('nothing changed (the noise)', () => {}, () => {});
    { const pid = m => { const p = progOf(m); return p ? p.id : 0; }; let n0 = 0, n1 = 0; const cnt = async () => { let l = null, n = 0; R.renderBufferDirect = function (a, b, c, m) { const p = progOf(m); if (p !== l) { n++; l = p; } return rb.apply(this, arguments); }; await P.frames(1); R.renderBufferDirect = rb; return n; };
      const by = (s, t) => s.groupOrder - t.groupOrder || s.renderOrder - t.renderOrder || pid(s.material) - pid(t.material) || s.material.id - t.material.id || (s.materialVariant || 0) - (t.materialVariant || 0) || s.z - t.z || s.id - t.id;
      n0 = await cnt(); await arm('every opaque draw sorted by program, then material', () => R.setOpaqueSort(by), () => R.setOpaqueSort(null)); R.setOpaqueSort(by); await P.frames(2); n1 = await cnt(); R.setOpaqueSort(null); console.log('           program changes a frame ' + n0 + ' -> ' + n1); }
    for (const f in plan) { const { L, mats, sigs, groups } = plan[f], eq = new Map(), one = new Map(), first = new Map();
      for (const [, v] of sigs) for (const m of v.slice(1)) eq.set(m, v[0]); for (const m of mats) { const k = (progOf(m) ? progOf(m).id : 0) + '|' + sigOf(m).st; if (first.has(k)) one.set(m, first.get(k)); else first.set(k, m); }
      if (eq.size) await arm(f + ': the ' + eq.size + ' equal materials shared', ...swap(eq)); else console.log('           ' + f + ': no two materials are equal');
      const keep = new Set([...groups.values()].map(v => v[0].o)), extra = [...new Set(L.map(d => d.o))].filter(o => !keep.has(o));
      if (extra.length) await arm(f + ': one draw kept per mergeable group (' + extra.length + ' objects out: the CEILING of merging)', ...hide(extra));
      if (one.size) await arm(f + ': one material per program and state (' + one.size + ' fewer; WRONG picture, the CEILING of packing)', ...swap(one));
      await arm(f + ': not drawn at all', ...hide([...new Set(L.map(d => d.o))])); }
  };
  const at = { x: 263.5, z: 727.6 }, g = FP.world().terrainH(at.x, at.z);
  if (VIEWS.includes('taxi')) { await FP.place({ pose: { x: at.x, z: at.z, y: g, hdg: 0.716 } }); log('taxi pin'); await view('taxi'); }
  if (VIEWS.includes('air')) { await FP.place({ at: [at.x, g + AGL, at.z], zeroV: true }); log('air'); await P.frames(300); await view('air'); }
  if (P.errors.length) log('page errors: ' + P.errors.slice(0, 3).join(' | ').slice(0, 400));
  log('DRAW_WHY_OK'); process.exit(0);
})().catch(e => { console.log('FAILED ' + (e && e.stack || e)); process.exit(1); });
