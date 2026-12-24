// SCRATCH (never to land) - WS-575 MIRROR CUT census (FRAMECOST_PROBE hook of tools/_framecost_check.js --census=cub).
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
  const frame = async () => { rec = {}; tR = 0; nR = 0; const c0 = M.captures; await P.frames(1); const r = { rec, ms: tR, captured: M.captures - c0, culled: M.culled.slice(), cullMs: M.cullMs }; rec = null; return r; };
  for (let i = 0; i < 8; i++) await frame();
  if (!R) { say('NO MIRROR RENDER'); fs.appendFileSync(OUT, JSON.stringify({ error: 'no mirrorRender' }) + '\n'); process.exit(2); }
  const med = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
  // 1. the census: 12 frames at today's threshold, each class's medians
  const base = []; for (let i = 0; i < 12; i++) base.push(await frame());
  const keys = new Set(); base.forEach(f => Object.keys(f.rec).forEach(k => keys.add(k)));
  const classes = [...keys].map(k => { const g = base.map(f => f.rec[k] || { d: 0, t: 0, i: 0, inst: 0 }); return { k, d: med(g.map(x => x.d)), t: Math.round(med(g.map(x => x.t))), i: med(g.map(x => x.i)), inst: med(g.map(x => x.inst)), ex: (g.find(x => x.ex) || {}).ex }; })
    .sort((a, b) => b.d - a.d || b.t - a.t);
  const sum = f => Object.values(f.rec).reduce((q, r) => (q.d += r.d, q.t += r.t, q), { d: 0, t: 0 });
  const tot = { d: med(base.map(f => sum(f).d)), t: Math.round(med(base.map(f => sum(f).t))), ms: +med(base.map(f => f.ms)).toFixed(2), cullMs: +med(base.map(f => f.cullMs)).toFixed(2), captured: base.reduce((q, f) => q + f.captured, 0), culled: base[0].culled };
  // by top-level group alone
  const tops = {}; for (const c of classes) { const t = c.k.split(' / ')[0], q = tops[t] || (tops[t] = { d: 0, t: 0 }); q.d += c.d; q.t += c.t; }
  // 2. the SMALL threshold raised: what a cut by size keeps (ABBA-ish: each level twice, interleaved)
  const s0 = M.smallPx, sizes = {};
  for (let rep = 0; rep < 3; rep++) for (const px of [1.5, 3, 6, 10, 20]) { M.smallPx = px; await frame(); const g = []; for (let i = 0; i < 4; i++) g.push(await frame()); const z = sizes[px] || (sizes[px] = { d: [], t: [], ms: [], small: [] }); g.forEach(f => { const s = sum(f); z.d.push(s.d); z.t.push(s.t); z.ms.push(f.ms); z.small.push(f.culled[3]); }); }
  M.smallPx = s0;
  const bySize = Object.fromEntries(Object.entries(sizes).map(([px, z]) => [px, { d: med(z.d), t: Math.round(med(z.t)), ms: +med(z.ms).toFixed(2), small: med(z.small) }]));
  const res = { craft: FP && FP.craft, tot, tops: Object.entries(tops).sort((a, b) => b[1].d - a[1].d), classes: classes.slice(0, 90), nClasses: classes.length, bySize };
  say(JSON.stringify({ tot, bySize, tops: res.tops.slice(0, 12) }));
  fs.appendFileSync(OUT, JSON.stringify(res) + '\n');
  process.exit(0);
};
