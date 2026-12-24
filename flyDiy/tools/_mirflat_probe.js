// WS-575 MIRROR FLAT LIST - node proof (FRAMECOST_PROBE hook of tools/_framecost_check.js --census=cub).
// After the roll-out (paused, HOME stand, gamer pin: the live mirror captures every frame), ABBA blocks of frames
// with MIR.flat off / on: the capture's draw sequence (object id : material id : group : instance count) recorded
// per frame and compared, plus the capture's scene render timed on the real clock (process.hrtime) and the walk's
// node counts. Writes OUT (env FLAT_OUT) and exits.
'use strict';
const fs = require('fs');
module.exports = async (W, P, FP) => {
  const OUT = process.env.FLAT_OUT || 'flat_probe.json';
  const say = s => process.stderr.write('FLAT ' + s + '\n');
  const WT = W.WATER, M = WT.mirror;
  let R = null, SC = null, rec = null, tR = 0, nR = 0;
  const orig = WT.mirrorRender;
  WT.mirrorRender = function (THREE, renderer, scene) {
    if (!R) {
      R = renderer; SC = scene;
      const rbd = renderer.renderBufferDirect;
      renderer.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
        if (rec && M.capturing) rec.push(object.id + ':' + material.id + ':' + (group ? group.start + '/' + group.count : '-') + ':' + (object.isInstancedMesh ? object.count : '-'));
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
  // (mirflat-1 came back empty: the HOME stand is inland, AUTO's sea ring weighs 0 there and nothing is captured. The menu's ON ('live'): the full
  // mirror everywhere, every frame, the sea's plane - the capture this compares, with the same scene)
  M.mode = 'live'; M.split = false; M.everyN = 1; M.pace = false;
  const frame = async flat => {
    M.flat = flat; rec = []; tR = 0; nR = 0; const c0 = M.captures;
    await P.frames(1);
    const r = { flat, n: rec.length, seq: rec.join('|'), ms: tR, renders: nR, captured: M.captures - c0, calls: M.calls, flatE: M.flatE, culled: M.culled.slice() };
    rec = null; return r;
  };
  // warm: both arms (programs, lists)
  for (let i = 0; i < 6; i++) await frame(i % 2 === 1);
  { let c = 0; for (let i = 0; i < 4; i++) { const r = await frame(false); c += r.captured; } if (!c) { say('NO CAPTURE: ' + JSON.stringify({ mode: M.mode, w: M.w, on: M.on, skipped: M.skipped, ringW: M.ringW, plane: M.plane, cull: M.cull, matOnce: M.matOnce, R: !!R })); fs.appendFileSync(OUT, JSON.stringify({ error: 'no capture', w: M.w, mode: M.mode }) + '\n'); process.exit(3); } }
  if (!R) { say('NO MIRROR RENDER CALLED'); fs.writeFileSync(OUT, JSON.stringify({ error: 'no mirrorRender' })); process.exit(2); }
  // the scene's own counts: every visible node (what three's walk visits today) and the flat walk's (entries + what is under them)
  const nodes = { visible: 0, drawables: 0 };
  SC.traverseVisible(o => { nodes.visible++; if (o.isMesh || o.isPoints || o.isLine || o.isSprite) nodes.drawables++; });
  const rows = [];
  for (let b = 0; b < 12; b++) for (const f of [false, true, true, false]) rows.push(await frame(f));
  // the proof: each ON frame's sequence against the OFF frame next to it (the ABBA pairs: 0-1, 2-3 of each block)
  let same = 0, diff = 0, offSame = 0, offDiff = 0; const firstDiff = [];
  for (let i = 0; i < rows.length; i += 4) {
    const [a, b, c, d] = rows.slice(i, i + 4);
    for (const [x, y] of [[a, b], [c, d]]) { if (x.seq === y.seq) same++; else { diff++; if (firstDiff.length < 3) { const A = x.seq.split('|'), B = y.seq.split('|'); let k = 0; while (k < A.length && A[k] === B[k]) k++; firstDiff.push({ at: k, off: A.slice(k, k + 3), on: B.slice(k, k + 3), nOff: A.length, nOn: B.length }); } } }
    if (a.seq === d.seq) offSame++; else offDiff++;
  }
  const med = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
  const off = rows.filter(r => !r.flat), on = rows.filter(r => r.flat);
  const res = {
    nodes, flatE: med(on.map(r => r.flatE)),
    captured: { off: off.reduce((q, r) => q + r.captured, 0), on: on.reduce((q, r) => q + r.captured, 0), frames: rows.length / 2 },
    draws: { off: med(off.map(r => r.n)), on: med(on.map(r => r.n)) }, calls: { off: med(off.map(r => r.calls)), on: med(on.map(r => r.calls)) },
    ms: { off: +med(off.map(r => r.ms)).toFixed(3), on: +med(on.map(r => r.ms)).toFixed(3) },
    pairs: { same, diff, offSame, offDiff }, firstDiff,
    culled: { off: off[0].culled, on: on[0].culled }
  };
  say(JSON.stringify(res));
  fs.appendFileSync(OUT, JSON.stringify(res) + '\n');
  process.exit(0);
};
