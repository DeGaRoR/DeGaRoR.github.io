// linkframe_probe.js <flyDiy dir> - GATE LINKFRAME's step A, naming the render (scene stack, depth, camera) of every in-frame link
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(process.argv[2]); process.chdir(ROOT);
(async () => {
  const { openPage } = require(path.join(ROOT, 'tools/_page_node.js'));
  const CUB = JSON.parse(fs.readFileSync('builds/lists/plane_lists.json', 'utf8')).planes.find(p => p.n === 1);
  const storage = { 'flydiy.wip': fs.readFileSync('builds/cessna172r_2026-11-08.json', 'utf8') };
  const hooks = { afterScript(n, P) { if (/gfx_settings\.js$/.test(n) && P.win.GFX) P.win.GFX.set('preset', 'gamer'); } };
  const P = await openPage({ quiet: true, storage, hooks, query: 'gfx=gamer&town=0&fleet=0' }), W = P.win, rec = P.rec;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
  await P.until(() => !!W.GARAGE_SPEC && !!W.EDITOR_VIEWS, 60000); await P.until(() => false, 12000);
  const FP = W.FLIGHT_PROBE, R = FP.renderer(), SC = FP.hangarScene(), WS = FP.worldScene && FP.worldScene();
  const lab = s => s === SC ? 'shed' : s === WS ? 'world' : s ? (s.name || s.type) + '#' + s.id : 'none';
  const nl = s => { let n = 0, sh = 0; s && s.traverseVisible(o => { if (o.isLight) { n++; if (o.castShadow) sh++; } }); return n + 'L/' + sh + 'S'; };
  const stack = [], seen = new Map(), first = {}; let on = false, n = 0, t0 = 0;
  const r0 = R.render; R.render = function (sc, cam) {
    const d = stack.length, key = lab(sc) + ' @' + d; stack.push({ sc, cam, d }); seen.set(key, (seen.get(key) || 0) + 1);
    if (on && seen.get(key) === 1) first[key] = { t: Math.round(P.win.performance.now() - t0), lights: nl(sc), cam: cam && (cam.name || cam.type), layers: cam && cam.layers.mask, by: (new Error().stack || '').split('\n').slice(2, 7).map(x => x.trim().replace(/\(.*[\\/]/, '(')) };
    try { return r0.apply(this, arguments); } finally { stack.pop(); } };
  const rbd = R.renderBufferDirect; R.renderBufferDirect = function (camera, scene, geometry, material, object) {
    const pm = R.properties.get(material), k0 = new Set(pm && pm.programs ? pm.programs.keys() : []), l0 = rec.links, r = rbd.apply(this, arguments);
    if (on && rec.links > l0 && n++ < 10) { const top = stack[stack.length - 1] || {}, GG = W.FLYDIY_LINKFRAME.guard, t = R.getRenderTarget();
      const nk = [...R.properties.get(material).programs.keys()].filter(k => !k0.has(k));
      console.log('LINK', JSON.stringify({ t: Math.round(P.win.performance.now() - t0), stack: stack.map(x => lab(x.sc) + ' x' + seen.get(lab(x.sc) + ' @' + x.d) + ' ' + nl(x.sc)), cam: top.cam && (top.cam.name || top.cam.type), mask: top.cam && top.cam.layers.mask, shadow: !scene,
        rt: t ? (t.texture.name || 'rt') + t.width : 'canvas', obj: object.name || object.type, mat: material.name || material.type, side: material.side, map: !!material.map, at: material.alphaTest, pend: GG.pend.size, lights: nk.map(k => k.split(',').slice(30, 55).join(',')),
        by: (new Error().stack || '').split('\n').filter(x => /viewer|tools|app\.js|garage/.test(x)).slice(1, 8).map(x => x.trim().replace(/\(.*[\\/]/, '(')) })); }
    return r; };
  const c0 = R.compileAsync; R.compileAsync = function (o, cam, tgt) { const l0 = rec.links, r = c0.apply(this, arguments); if (on && rec.links > l0) console.log('COMPILE', rec.links - l0, o && (o.name || o.type), 'cam', cam && (cam.name || cam.type), cam && cam.layers.mask, 'target', lab(tgt), 't', Math.round(P.win.performance.now() - t0)); return r; };
  t0 = P.win.performance.now(); on = true; W.GARAGE_SPEC.openListed(CUB); await P.until(() => false, 30000); on = false;
  console.log('in-frame links', n); console.log('FIRST RENDERS in A', JSON.stringify(first, null, 1)); console.log('RENDERS', JSON.stringify([...seen], null, 0));
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
