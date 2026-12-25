// SCRATCH (never to land) - WS-575 MIRROR CUT A/B (off / ?mircut=2 / ?mircut=1) on the census's classes. Was: census (FRAMECOST_PROBE hook of tools/_framecost_check.js --census=cub).
// After the roll-out (paused, HOME stand, the menu's live mirror: the sea's plane, every frame), it records each capture's draws:
// by CLASS (the scene's top-level group the object sits under + the object's own name stem), with draws, triangles and instances,
// plus the cull's counts; then the same frames with the SMALL test's threshold raised (smallPx 1.5 / 3 / 6 / 10 / 20) to see what a
// cut by size keeps, each timed on the real clock. Writes OUT (env CUT_OUT, jsonl) and exits.
'use strict';
const fs = require('fs');
module.exports = async (W, P, FP) => {
  const OUT = process.env.CUT_OUT || 'mircut_census.jsonl';
  const say = s => process.stderr.write('CUT ' + s + '\n');
  const WT = W.WATER, M = WT.mirror;
  let R = null, SC = null, rec = null, tR = 0, nR = 0;
  const top = o => { let p = o, t = null; while (p && p.parent) { t = p; p = p.parent; } return t && t !== o ? (t.name || t.type) : '(top)'; };
  const lab = o => { const m = Array.isArray(o.material) ? o.material[0] : o.material, g = o.geometry; return '{' + (m ? (m.type + ':' + (m.name || '') + (m.userData && Object.keys(m.userData).length ? ':ud=' + Object.keys(m.userData).slice(0, 3).join(',') : '')) : '-') + ' g=' + (g ? (g.name || Object.keys(g.attributes).filter(k => !/^(position|normal|uv)$/.test(k)).slice(0, 4).join(',')) : '-') + (Object.keys(o.userData).length ? ' ud=' + Object.keys(o.userData).slice(0, 4).join(',') : '') + (o.renderOrder ? ' ro=' + o.renderOrder : '') + '}'; };
  const stem = o => String(o.name || o.type).replace(/[:#].*$/, '').replace(/[-_ ]?\d+$/, '').slice(0, 40) || o.type;
  const orig = WT.mirrorRender;
  WT.mirrorRender = function (THREE, renderer, scene) {
    if (!R) {
      R = renderer; SC = scene;
      const rbd = renderer.renderBufferDirect;
      renderer.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
        if (rec && M.capturing) {
          const idx = geometry.index, n = group ? group.count : Math.min(geometry.drawRange.count, idx ? idx.count : (geometry.attributes.position ? geometry.attributes.position.count : 0));
          const inst = object.isInstancedMesh ? object.count : (geometry.isInstancedBufferGeometry ? geometry.instanceCount : 1);
          const tp = top(object), k = tp + ' / ' + stem(object) + (tp === '(top)' && !object.name ? ' ' + lab(object) : ''), r = rec[k] || (rec[k] = { d: 0, t: 0, i: 0, inst: 0, ex: object.name || object.type });
          r.d++; r.t += (object.isMesh ? n / 3 : n) * inst; r.i += inst; if (inst > 1) r.inst++;
        }
        return rbd.apply(this, arguments);
      };
      const rr = renderer.render;
      renderer.render = function (scene, cam) {
        if (!M.capturing) return rr.apply(this, arguments);
        const t = process.hrtime.bigint(); try { return rr.apply(this, arguments); } finally { tR += Number(process.hrtime.bigint() - t) / 1e6; nR++; }
      };
    }
    return orig.apply(this, arguments);
  };
  M.mode = 'live'; M.split = false; M.everyN = 1; M.pace = false;
  const frame = async () => { rec = {}; tR = 0; nR = 0; const c0 = M.captures; await P.frames(1); const r = { rec, ms: tR, captured: M.captures - c0, culled: M.culled.slice(), cullMs: M.cullMs, maskN: M.maskN }; rec = null; return r; };
  for (let i = 0; i < 8; i++) await frame();
  if (!R) { say('NO MIRROR RENDER'); fs.appendFileSync(OUT, JSON.stringify({ error: 'no mirrorRender' }) + '\n'); process.exit(2); }
  const med = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
  // THE CUT A/B: arms off / ?mircut=2 (the cover kept) / ?mircut=1, interleaved (ABC CBA x 4), 3 frames each after one to settle
  const ARMS = { cut: [true, true, false], mask: [true, true, true] }, A = {};   // (MIR-MASK A/B: today's cut, then the cut + the mask)
  const arm = k => { M.cut = ARMS[k][0]; M.cutCover = ARMS[k][1]; M.mask = ARMS[k][2]; };
  for (let rep = 0; rep < 4; rep++) for (const k of (rep % 2 ? ['mask', 'cut'] : ['cut', 'mask'])) { arm(k); await frame(); for (let i = 0; i < 3; i++) { const f = await frame(); (A[k] || (A[k] = [])).push(f); } }
  M.mask = false;
  const sum = f => Object.values(f.rec).reduce((q, r) => (q.d += r.d, q.t += r.t, q), { d: 0, t: 0 });
  const out = {};
  for (const [k, fs_] of Object.entries(A)) {
    const tops = {}; for (const f of fs_) for (const [c, r] of Object.entries(f.rec)) { const tp = c.split(' / ')[0], q = tops[tp] || (tops[tp] = { d: [], t: [] }); q.d.push(r.d); q.t.push(r.t); }
    out[k] = { d: med(fs_.map(f => sum(f).d)), t: Math.round(med(fs_.map(f => sum(f).t))), ms: +med(fs_.map(f => f.ms)).toFixed(2), msAll: fs_.map(f => +f.ms.toFixed(1)), culled: fs_[fs_.length - 1].culled, maskN: M.maskN, captured: fs_.reduce((q, f) => q + f.captured, 0),
      tops: Object.fromEntries(Object.entries(tops).map(([tp, q]) => [tp, [med(q.d), Math.round(med(q.t) / 1000) + 'k']])) };
  }
  const res = { arms: out };
  say(JSON.stringify(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, { d: v.d, t: v.t, ms: v.ms, culled: v.culled, cullMs: +(v.cullMs || 0).toFixed(2) }]))));
  fs.appendFileSync(OUT, JSON.stringify(res) + String.fromCharCode(10));
  process.exit(0);
};
