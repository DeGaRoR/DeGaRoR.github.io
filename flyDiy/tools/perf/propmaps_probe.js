// propmaps_probe.js - how many map signatures / program keys the prop library's baked records cost, without and with
// ?propmaps=1 (src/viewer/props.js ONE MAP SET). Real three r186 over the recording GL (tools/_fake_gl.js), every prop
// and animal drawn on the records path (?matarr=0, the worst case: the page draws the KTX2-able opaque records as
// arrays), one light setup; and every part's factor uniforms (colour, roughness, metalness, emissive, opacity, ao, env)
// compared both ways. Node only, no GPU.
//   node tools/perf/propmaps_probe.js            (from flyDiy/; ~3 min, through the box's CPU token)
'use strict';
const path = require('path');
const ROOTARG = process.argv[2] || path.join(__dirname, '..', '..');
const fs = require('fs'), vm = require('vm');
const { makeGL, makeRecorder, THREE_SRC, ROOT } = require(path.join(ROOTARG, 'tools', '_fake_gl.js'));
const { readGeo } = require(path.join(ROOTARG, 'tools', '_media_lib.js'));

function env(query) {
  const rec = makeRecorder();
  const { gl, WebGL2RenderingContext, canvas } = makeGL({ rec, extraExts: [] });
  const T = { obj: null, mat: null, draws: [], on: false, prog: null, vals: new Map() };
  const gl2 = new Proxy(gl, { get(t, p) {
    const f = t[p]; if (typeof f !== 'function') return f;
    if (p === 'useProgram') return pr => { T.prog = pr; return f(pr); };
    if (/^uniform/.test(p)) return (loc, ...a) => { if (loc && loc.p !== undefined) { let m = T.vals.get(loc.p); if (!m) T.vals.set(loc.p, m = new Map()); m.set(loc.name, JSON.stringify(Array.from(a[a.length - 1] && a[a.length - 1].length !== undefined ? a[a.length - 1] : a).map(x => typeof x === 'number' ? +x.toFixed(6) : x))); } return f(loc, ...a); };
    if (/^draw/.test(p)) return (...a) => { if (T.on && T.obj) { const pp = R.properties.get(T.mat); T.draws.push({ obj: T.obj, mat: T.mat, key: pp && pp.currentProgram ? pp.currentProgram.cacheKey : '?', u: new Map(T.vals.get(T.prog && T.prog.id) || []) }); } return f(...a); };
    return f.bind(t);
  } });
  const ctx = { console, performance: { now: () => 0 }, setTimeout: () => 0, clearTimeout() {}, requestAnimationFrame: () => 0, cancelAnimationFrame() {},
    WebGL2RenderingContext, navigator: { userAgent: 'node' }, location: { search: query }, FLYDIY_ASSET_BASE: '',
    Image: function () { return { addEventListener() {}, set src(v) { this._src = v; }, get src() { return this._src; }, complete: false }; } };
  ctx.globalThis = ctx; ctx.window = ctx; ctx.self = ctx;
  vm.createContext(ctx); vm.runInContext(THREE_SRC, ctx);
  const THREE = ctx.THREE;
  canvas.getContext = () => gl2;
  const R = new THREE.WebGLRenderer({ context: gl2, canvas, reversedDepthBuffer: true });
  R.shadowMap.enabled = false;
  ctx.ASSET_FETCH = rel => Promise.resolve(readGeo(rel));
  const load = rel => vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), ctx, { filename: rel });
  for (const f of ['51_prop_codec.js', '53_tree_codec.js', '55_animal_codec.js']) load('src/core/' + f);
  load('src/viewer/matlib.js'); ctx.MATLIB = vm.runInContext('MATLIB', ctx);
  const rbd = R.renderBufferDirect.bind(R);
  R.renderBufferDirect = function (c, s, g, m, o, gr) { T.obj = o; T.mat = m; return rbd(c, s, g, m, o, gr); };
  const fetchDisk = ctx.ASSET_FETCH;
  load('src/viewer/assets.js'); ctx.ASSET_FETCH = fetchDisk;
  load('src/viewer/props.js');
  const reg = (dir, idx) => { for (const f of JSON.parse(fs.readFileSync(path.join(ROOT, dir, idx), 'utf8'))) load(dir + '/' + f); };
  reg('src/props', 'props_packs.json'); reg('src/pier', 'pier_packs.json'); reg('src/totems', 'totems_packs.json');
  load('src/viewer/plume.js'); load('src/viewer/animals.js');
  for (const f of JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'animals', 'animals_index.json'), 'utf8'))) load('src/animals/' + f);
  const AP = path.join(ROOT, 'src', 'animals', 'animals_packs.json');
  if (fs.existsSync(AP)) for (const f of JSON.parse(fs.readFileSync(AP, 'utf8'))) load('src/animals/' + f);
  return { ctx, THREE, R, T };
}
const isBaked = m => { const o = m && m.userData && m.userData.progOwner; return (Array.isArray(o) ? o : [o]).some(x => x && /baked record/.test(x)); };

async function side(query) {
  const { ctx, THREE, R, T } = env(query);
  const PR = vm.runInContext('PROP_REG', ctx), keys = PR.order.slice();
  await Promise.all(keys.map(k => ctx.propWarm(k).catch(() => null)));
  const AN = ctx.ANIMALS, akeys = vm.runInContext('typeof ANIMAL_REG !== "undefined" ? ANIMAL_REG.order.slice() : []', ctx);
  await Promise.all(akeys.map(k => AN.warm(k).catch(() => null)));
  const scene = new THREE.Scene();
  const d = new THREE.DirectionalLight(0xffffff, 2); d.position.set(3, 10, 4); scene.add(d); scene.add(new THREE.AmbientLight(0xffffff, 0.3));
  const lab = new Map();
  keys.forEach((k, i) => { const g = ctx.propMesh(THREE, k); g.position.set((i % 20) * 7, 0, Math.floor(i / 20) * 7); scene.add(g); g.children.forEach((m, j) => lab.set(m, k + '#' + j)); });
  akeys.forEach((k, i) => { let I = null; try { I = AN.instance(THREE, k); } catch (e) { return; } I.root.position.set(i * 9, 0, -30); scene.add(I.root); I.meshes.forEach((m, j) => lab.set(m, k + '~' + j)); });
  scene.traverse(o => { o.frustumCulled = false; }); scene.updateMatrixWorld(true);
  const c = new THREE.PerspectiveCamera(60, 1, 0.1, 1e6); c.position.set(0, 50, 200); c.lookAt(0, 0, 0); c.updateMatrixWorld();
  T.on = true; R.render(scene, c); T.on = false;
  // map signatures of every record the registries hold (props + animals)
  const recs = [];
  for (const k of keys) for (const r of Object.values(PR.props[k].mats || {})) recs.push(r);
  for (const k of akeys) { const a = vm.runInContext('ANIMAL_REG', ctx).animals ? vm.runInContext('ANIMAL_REG', ctx).animals[k] : null; if (a) for (const r of Object.values(a.mats || {})) recs.push(r); }
  const mats = new Set(); scene.traverse(o => { if (o.material && isBaked(o.material)) mats.add(o.material); });
  const sigM = m => ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap'].map(s => m[s] ? s : '-').join(',');
  const baked = T.draws.filter(x => isBaked(x.mat));
  const byLab = new Map(); for (const x of baked) byLab.set(lab.get(x.obj), x);
  return { recs: recs.length, mats: mats.size, matSigs: new Set([...mats].map(sigM)).size, keys: new Set(baked.map(x => x.key)), draws: baked.length, byLab,
    full: new Set([...mats].map(m => sigM(m) + '|flat' + !!m.flatShading + '|side' + m.side + '|tr' + !!m.transparent + '|hook' + !!Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile'))).size };
}
(async () => {
  const A = await side('?matarr=0'), B = await side('?matarr=0&propmaps=1');
  console.log('records in registries:', A.recs);
  console.log('baked-record materials drawn:', A.mats, '->', B.mats);
  console.log('map signatures (materials drawn):', A.matSigs, '->', B.matSigs);
  console.log('map+state signatures (flat, side, glass, hook):', A.full, '->', B.full);
  console.log('distinct program keys (baked-record draws, one light setup):', A.keys.size, '->', B.keys.size, ' draws', A.draws, '->', B.draws);
  // the look: the factor uniforms of every part, both ways
  const NAMES = ['diffuse', 'opacity', 'roughness', 'metalness', 'emissive', 'aoMapIntensity', 'envMapIntensity'];
  let n = 0, bad = [];
  for (const [l, a] of A.byLab) { const b = B.byLab.get(l); if (!b) { bad.push(l + ' missing'); continue; } n++;
    for (const k of NAMES) if (a.u.has(k) && a.u.get(k) !== b.u.get(k)) { bad.push(l + ' ' + k + ' ' + a.u.get(k) + ' vs ' + b.u.get(k)); break; } }
  console.log('parts compared:', n, 'factor uniform diffs:', bad.length, bad.slice(0, 5).join(' ; '));
  const show = S => { const L = [...S].map(k => k.split(',')); const n = Math.max(...L.map(x => x.length)); const pos = []; for (let i = 0; i < n; i++) if (new Set(L.map(x => x[i])).size > 1) pos.push(i); return L.map(x => pos.map(i => i + ':' + x[i]).join(' ')); };
  console.log('keys after, differing fields:'); for (const l of show(B.keys)) console.log('   ', l);
  console.log('keys before, differing fields (first 40):'); for (const l of show(A.keys).slice(0, 40)) console.log('   ', l);
})().catch(e => { console.error(e); process.exit(1); });
