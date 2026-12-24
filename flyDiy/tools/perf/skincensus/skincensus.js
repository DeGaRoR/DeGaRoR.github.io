#!/usr/bin/env node
// skincensus.js (FORK-COCKPIT, 24 Dec; STEP 0 of the in-flight skin merge, Perf Lead's go): WHAT GARAGE-BATCH WOULD MERGE
// ON THE FLOWN AIRCRAFT - a dry run, in node (tools/_page_node.js), no GPU, nothing merged, nothing drawn.
//   GARAGE-BATCH's own rules: gb_rules_body.js = gsort-1 82cb92bbe7 app.js lines 22938-23001 VERBATIM (STOCK, eligible,
//   changed, attrSig, matKey, msig, keyOf) - evaluated in the page; this file only walks and counts.
//   FLIGHT STILL (the design note): a mesh is still if its matrix chain up to the craft group, its geometry versions, its
//   material and colour, and its visibility did not change over the stir (the controls swept, the flaps out and back,
//   the throttle moved) - "moved once" = out for the flight (Garage-phone's trap 4).
//   mergeStill's own skip counts (app.js G576): its return line carried out to window.__stillSkip (a vm.runInContext patch
//   in THIS process; the tree is not touched).
// Usage: node --max-old-space-size=6144 tools/perf/skincensus/skincensus.js --build=<card.json> [--gfx=<flydiy.gfx json>]
//          --out=<file.json> [--tree=<flyDiy dir>] [--stir=360] [--cam=chase|cockpit]
// A throwaway job tool (claude/job-skincensus-1): never a gate, never in a ready.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const argv = process.argv.slice(2);
const arg = (k, d) => { const a = argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const TREE = arg('tree', path.join(__dirname, '..', '..', '..'));
const BUILD = arg('build'), GFX = arg('gfx', ''), OUT = arg('out'), STIR = +arg('stir', 360), CAM = arg('cam', '');
if (!BUILD || !OUT) { console.error('usage: --build=<card> --out=<file> [--gfx=] [--tree=] [--stir=] [--cam=]'); process.exit(2); }
const RULES = fs.readFileSync(path.join(__dirname, 'gb_rules_body.js'), 'utf8');

let patched = 0; const ORIG = vm.runInContext;
vm.runInContext = function (code, ctx, o) {
  if (typeof code === 'string' && o && /src\/viewer\/app\.js$/.test(String(o.filename || '').replace(/\\/g, '/'))) {
    const s = 'return { names, from, to, skip };';
    if (code.split(s).length === 2) { code = code.replace(s, 'try { (window.__stillSkip || (window.__stillSkip = [])).push({ from: from, to: to, skip: Object.assign({}, skip) }); } catch (e) {} ' + s); patched++; }
  }
  return ORIG.call(vm, code, ctx, o);
};

// ---- IN THE PAGE (sent as source) -------------------------------------------------------------------------------------
function pageLib(RULES_SRC) {
  const THREE = window.THREE;   // (the rules read THREE)
  window.__GBR = (0, eval)('(function(){ const THREE = window.THREE; const B = { COLLAPSE: false, editAt: -1e9, SETTLE: 700 };\n' + RULES_SRC +
    '\n return { eligible: eligible, changed: changed, keyOf: keyOf, attrSig: attrSig, STOCK: STOCK }; })()');
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  // why eligible() said false - the same tests in the same order, for the report only (the decision is eligible's)
  const why = (o, rl) => {
    const m = o.material, g = o.geometry, R = window.__GBR;
    if (o.isSkinnedMesh || o.isInstancedMesh || o.isBatchedMesh) return 'skinned/instanced';
    if (!m || Array.isArray(m)) return 'multi-material';
    if (!R.STOCK(m)) return 'custom shader';
    if (m.visible === false) return 'material hidden';
    if (m.transparent || m.opacity < 1 || m.alphaHash) return 'see-through';
    if (m.depthTest === false || m.depthWrite === false) return 'depth off';
    if (m.displacementMap || (m.normalMap && m.normalMapType === 1)) return 'displacement/object normals';
    if (own(o, 'onBeforeRender') || own(o, 'onAfterRender')) return 'own onBeforeRender';
    if (o.morphTargetInfluences) return 'morph';
    if (o.layers.mask !== rl) return 'other layer';
    if (o.customDepthMaterial || o.customDistanceMaterial) return 'custom depth';
    if (!g || !g.isBufferGeometry || !g.attributes.position) return 'no geometry';
    if (g.groups && g.groups.length) return 'grouped geometry';
    if (g.morphAttributes && g.morphAttributes.position) return 'morph';
    const n = g.index ? g.index.count : g.attributes.position.count;
    if (g.drawRange.start !== 0 || (g.drawRange.count !== Infinity && g.drawRange.count < n)) return 'partial draw range';
    for (const k in g.attributes) { const a = g.attributes[k]; if (a.isInterleavedBufferAttribute) return 'interleaved'; if (a.isInstancedBufferAttribute) return 'instanced attr'; if (!a.array) return 'GL buffer (skin_gpu drawer)'; }
    return 'other';
  };
  const fam = o => { const mt = Array.isArray(o.material) ? o.material[0] : o.material; const ow = mt && mt.userData && mt.userData.progOwner;
    const s = (Array.isArray(ow) ? ow[0] : ow) || '(unowned)'; return s.split(' / ').slice(0, 2).join(' / '); };
  const S = window.__SC = { rec: new Map(), moved: new Map(), frames: 0 };
  const sig = (o, root) => { let s = ''; let vis = true; for (let p = o; p && p !== root; p = p.parent) { s += p.matrix.elements.join(',') + ';'; vis = vis && p.visible; }
    const g = o.geometry; let v = 0; if (g) { v = g.index ? g.index.version : 0; for (const k in g.attributes) v += (g.attributes[k].version | 0) * 7 + 1; }
    const c = o.material && !Array.isArray(o.material) && o.material.color;
    return s + '|g' + (g ? g.id : 0) + ':' + v + '|m' + (o.material ? (o.material.id || 0) : 0) + (c ? ':' + c.r + ',' + c.g + ',' + c.b : '') + '|v' + (vis ? 1 : 0); };
  const what = (a, b) => { const A = a.split('|'), B = b.split('|'); const d = []; const n = ['matrix', 'geometry', 'material', 'visible'];
    for (let i = 0; i < 4; i++) if (A[i] !== B[i]) d.push(n[i]); return d.join('+'); };
  S.root = () => window.FLIGHT_PROBE.model().grp;
  S.look = () => { const root = S.root(); S.frames++;
    root.traverse(o => { if (!o.isMesh) return; const s = sig(o, root), p = S.rec.get(o);
      if (p === undefined) S.rec.set(o, s); else if (p !== s) { if (!S.moved.has(o)) S.moved.set(o, what(p, s)); S.rec.set(o, s); } }); };
  S.count = () => {
    const root = S.root(), rl = root.layers.mask, R = window.__GBR, f = 1;
    const out = { meshes: 0, visible: 0, famSkin: 0, reasons: {}, reasonsSkin: {}, moved: {}, keys: 0, mergeKeys: 0, members: 0, saved: 0, savedSkin: 0, F: 0, W: 0,
      top: [], famOfMerged: {}, famVisible: {}, layers: {}, rootLayers: rl, hiNames: [] };
    const groups = new Map();
    root.traverseVisible(o => {
      if (!o.isMesh) return; out.visible++; const fm = fam(o), sk = fm === 'aircraft / skin'; if (sk) out.famSkin++;
      out.famVisible[fm] = (out.famVisible[fm] || 0) + 1;
      const bump = (r) => { out.reasons[r] = (out.reasons[r] || 0) + 1; if (sk) out.reasonsSkin[r] = (out.reasonsSkin[r] || 0) + 1; };
      if (o.userData && o.userData.edHi) { bump('highlight'); if (out.hiNames.length < 6) out.hiNames.push(o.name || o.type); return; }
      // FLIGHT (skincensus-3): the craft group and its meshes stand on different render layers (skincensus-2: 131 of 147 'other layer');
      // a chunk needs ONE layer mask, so the mask joins the key instead of having to equal the root's
      out.layers[o.layers.mask] = (out.layers[o.layers.mask] || 0) + 1;
      const kind = R.eligible(o, o.layers.mask);
      if (!kind) { bump(why(o, o.layers.mask)); return; }
      if (S.moved.has(o)) { const w = S.moved.get(o); bump('moves (' + w + ')'); out.moved[w] = (out.moved[w] || 0) + 1; return; }
      const k = R.keyOf(o, f, kind) + '|L' + o.layers.mask; let g = groups.get(k); if (!g) groups.set(k, g = { kind, list: [] }); g.list.push(o);
    });
    root.traverse(o => { if (o.isMesh) out.meshes++; });
    for (const g of groups.values()) {
      out.keys++;
      if (g.list.length < 2) { for (const o of g.list) { const r = 'alone in its key'; out.reasons[r] = (out.reasons[r] || 0) + 1;
        if (fam(o) === 'aircraft / skin') out.reasonsSkin[r] = (out.reasonsSkin[r] || 0) + 1; } continue; }
      out.mergeKeys++; out.members += g.list.length; out.saved += g.list.length - 1; out[g.kind]++;
      const nSk = g.list.filter(o => fam(o) === 'aircraft / skin').length; if (nSk) out.savedSkin += nSk - (nSk === g.list.length ? 1 : 0);
      for (const o of g.list) { const fm = fam(o); out.famOfMerged[fm] = (out.famOfMerged[fm] || 0) + 1; }
      const pa = g.list[0].parent;
      out.top.push({ n: g.list.length, kind: g.kind, fam: fam(g.list[0]), names: g.list.slice(0, 4).map(o => o.name || '(' + o.type + ')'),
        parent: pa === root ? 'grp' : (pa.name || pa.type) });
    }
    out.top.sort((a, b) => b.n - a.n); out.top = out.top.slice(0, 15);
    out.stillSkip = window.__stillSkip || null;
    out.craftChildren = root.children.length;
    return out;
  };
  return 'ok';
}

(async () => {
  const { openPage } = require(path.join(TREE, 'tools', '_page_node.js'));
  const R = { build: path.basename(BUILD), gfx: GFX ? path.basename(GFX) : null, cam: CAM || 'default', t: {}, errors: [] };
  const t0 = Date.now();
  const DAY = { cloudCover: 0.25, cloudType: 'cu', cloudUpper: null, wind: { kts: 1, dirDeg: 131, gust: 0, refH: 10 }, oatC: 22, qnhPa: 101800, dewC: 8,
    diurnalC: 8, lapse: 'mixed', mixH: 1900, inversion: { dT: 3, thick: 200 }, turbidity: 2.8 };
  const storage = { 'flydiy.wip': fs.readFileSync(BUILD, 'utf8'), 'flydiy.day.v3': JSON.stringify(DAY) };
  if (GFX) storage['flydiy.gfx'] = fs.readFileSync(GFX, 'utf8').trim();
  let P = null;
  try {
    P = await openPage({ quiet: true, storage, query: 'day=2026-06-21T17:00', workers: /sim_host\.js/ });
    const W = P.win;
    await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
    R.t.garage = Date.now() - t0;
    W.document.getElementById('bGo').click();
    const tripDone = () => { const T = W.FLYDIY_TRIPS; const t = T && T[T.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
    await P.until(() => (W.FLYDIY_TRIPS ? tripDone() : (W.BOOT.state === 'gone' && W.BOOT.set === 'rollout')), 900000);
    R.t.rollout = Date.now() - t0 - R.t.garage;
    const FP = W.FLIGHT_PROBE, SW = W.FLYDIY_SIMW || null;
    const RD = (FP.renderer && FP.renderer()) || W.FLYDIY_RENDERER;
    // the draws stubbed (not the subject); the world matrices still updated as three's render would
    if (RD) { RD.render = function (sc) { if (sc && sc.isScene && sc.matrixWorldAutoUpdate !== false) sc.updateMatrixWorld(); }; if (RD.shadowMap) RD.shadowMap.render = function () {}; }
    const live = () => { const s = SW && SW.state(); return SW ? !!(s && s.phase === 'live' && s.flight && s.flight.live) : true; };
    for (let i = 0; i < 600 && !live(); i++) await P.frames(1);
    R.live = live(); R.patched = patched;
    if (CAM && FP.camMode) { FP.camMode(CAM); await P.frames(30); }
    R.lib = W.eval('(' + pageLib.toString() + ')(' + JSON.stringify(RULES) + ')');
    if (FP.setManual) FP.setManual(true);
    const sim = FP.sim();
    await P.frames(60);
    W.__SC.look();
    const t1 = Date.now(); let flapSet = false;
    for (let f = 0; f < STIR; f++) {
      const ph = f / 60 * 2 * Math.PI * 0.5;
      try { sim.ctl.brake = 1; sim.ctl.da = Math.sin(ph); sim.ctl.de = Math.sin(ph * 0.7); sim.ctl.dr = Math.sin(ph * 1.3); sim.ctl.thr = 0.3 + 0.3 * Math.sin(ph * 0.4);
        if (f === Math.floor(STIR * 0.3)) { R.flap0 = sim.ctl.flap; sim.ctl.flap = 1; flapSet = true; }
        if (f === Math.floor(STIR * 0.7) && flapSet) sim.ctl.flap = R.flap0 || 0; } catch (e) { if (!R.ctlErr) R.ctlErr = String(e.message || e); }
      await P.frames(1); W.__SC.look();
    }
    try { sim.ctl.da = 0; sim.ctl.de = 0; sim.ctl.dr = 0; } catch (e) {}
    for (let f = 0; f < 90; f++) { await P.frames(1); W.__SC.look(); }
    R.t.stir = Date.now() - t1; R.frames = W.__SC.frames;
    R.census = W.__SC.count();
  } catch (e) { R.error = String(e && e.stack || e); }
  R.errors = ((P && P.errors) || []).filter(e => !/impostor bake/.test(e)).slice(0, 12);
  R.t.total = Date.now() - t0; R.mem = Math.round(process.memoryUsage().rss / 1048576);
  fs.mkdirSync(path.dirname(path.resolve(OUT)), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(R, null, 1));
  const c = R.census;
  console.log('SKINCENSUS ' + R.build + ' ' + (R.gfx || '-') + ' ' + R.cam + (c ? ': visible ' + c.visible + ' (aircraft/skin ' + c.famSkin + ') | merge keys ' + c.mergeKeys +
    ' members ' + c.members + ' | draws saved ' + c.saved + ' (skin ' + c.savedSkin + ') | F ' + c.F + ' W ' + c.W + ' | patched ' + R.patched + ' | stillSkip ' + JSON.stringify(c.stillSkip)
    : ' ERROR ' + (R.error || '').slice(0, 300)));
  try { P && P.close(); } catch (e) {}
  process.exit(0);
})();
