#!/usr/bin/env node
// cabin_draws.js - WHAT THE CABIN COSTS FROM OUTSIDE: DRAWS AND MATERIAL CHANGES, IN THE RENDERER'S OWN ORDER (WS-299)
//
// The page in node (tools/_page_node.js) at the stills' size, the build rolled out, the world held, the chase settled; then
// the SAME held frame with the feature off and on (cabin_far.js, or planes-gaugecull's GAUGE_CULL, whichever the tree has).
// Every draw three makes is caught at WebGLRenderer.renderBufferDirect, so the order is the one the GPU gets. A MATERIAL
// CHANGE is a draw whose material is not the one drawn before it, counted over the frame's colour passes; a PROGRAM CHANGE
// the same with the program. Shadow draws are counted apart, over 24 frames. Then the meshes that went, and those that came.
// The recording GL draws nothing: these are counts, not milliseconds.
// Usage: node tools/cabin_draws.js [--build builds/x.json] [--size 1600x900] [--out x.json] [--root <another tree's flyDiy>]
'use strict';
const fs = require('fs'), path = require('path');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const ROOT = path.resolve(opt('root', path.join(__dirname, '..'))), BUILD = opt('build', 'builds/cub_2026-09-20_corrected.json'), [VW, VH] = opt('size', '1600x900').split('x').map(Number);
(async () => {
  const { openPage } = require(path.join(ROOT, 'tools/_page_node.js'));
  const P = await openPage({ quiet: true, width: VW, height: VH, storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, BUILD), 'utf8') }, query: 'simw=0' }), W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  W.document.getElementById('bGo').click();
  await P.until(() => { const t = (W.FLYDIY_TRIPS || []).slice(-1)[0]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); }, 900000);
  // the canvas at the stills' size: the page's own element reports 300 x 150 in node, and the gauge cull goes by the buffer's lines
  { const cv = W.FLYDIY_RENDERER.domElement; for (const [k, v] of [['clientWidth', VW], ['clientHeight', VH]]) Object.defineProperty(cv, k, { value: v, configurable: true }); W.dispatchEvent(new W.Event('resize')); }
  await P.frames(60);
  const FP = W.FLIGHT_PROBE, R = W.FLYDIY_RENDERER, m = FP.model();
  if (!W.FLYDIY_HELD) W.document.getElementById('bPause').click();
  await P.frames(4);
  // THE CHASE, asked for and checked: the flight can start in another framing, farther out, and the gauge cull goes by the distance
  const V = opt('view', 'chase'); FP.camMode(V === 'chase' ? 'orbit' : 'chase'); FP.camMode(V); await P.frames(30); FP.camSettle(); await P.frames(20);
  const eyeAt = () => { const c = FP.camera(), e = c.matrixWorld.elements, g = FP.sim().cgPos(), b = R.getDrawingBufferSize(new W.THREE.Vector2()); return { view: FP.camModeNow(), dist: +Math.hypot(e[12] - g[0], e[13] - g[1], e[14] - g[2]).toFixed(2), fov: c.fov, zoom: c.zoom, lines: b.y }; };
  const set = W.CABIN_FAR ? on => { W.CABIN_FAR.S.force = on ? 'simple' : 'full'; } : W.GAUGE_CULL ? on => { W.GAUGE_CULL.on = on; } : null;
  if (!set) throw new Error('this tree has neither CABIN_FAR nor GAUGE_CULL');
  const inCraft = new Set(); m.grp.traverse(o => inCraft.add(o));
  const ownerOf = mat => (W.PROGRAMS && W.PROGRAMS.ownersOf ? (W.PROGRAMS.ownersOf(mat) || [])[0] : '') || mat.name || mat.type;
  const partOf = o => { for (const g of m.gauges || []) if (g.obj === o || g.obj === o.parent) return 'gauge'; for (const c of m.ctlMoves || []) if (c.obj === o || c.obj === o.parent) return 'control ' + ((c.c && c.c.name) || '').replace('edCtl_', ''); return 'still'; };
  const keyOf = new Map(Object.entries(m.meshes || {}).map(([k, o]) => [o, k]));
  let log = null; const orig = R.renderBufferDirect;
  R.renderBufferDirect = function (camera, scene, g, mat, o, group) { if (log) log.push([mat && (mat.isMeshDepthMaterial || mat.isMeshDistanceMaterial) ? 1 : 0, mat, o, g, group, camera]); return orig.apply(this, arguments); };
  const frame = async on => { set(on); await P.frames(6); log = []; await P.frames(1); const L = log; log = null; log = []; await P.frames(24); const S = log; log = null; sh.set(L, S); return L; };   // (the shadow maps are redrawn in turn: their draws over 24 frames)
  const sh = new Map();
  const read = L => {
    const c = L.filter(d => !d[0]), out = { draws: c.length, shadowIn24: sh.get(L).filter(d => d[0]).length, shadowCabin: L.concat(sh.get(L)).filter(d => d[0] && d[2].userData && d[2].userData.cabinFar).length, materialChanges: 0, programChanges: 0, craftDraws: 0, craftMaterials: 0, tris: 0, craftTris: 0 };
    let pm = null, pp = null; const mats = new Set();
    for (const [, mat, o, g, group] of c) { const pr = R.properties.get(mat).currentProgram || null, n = group ? group.count : g.index ? g.index.count : g.attributes.position ? g.attributes.position.count : 0;
      if (mat !== pm) out.materialChanges++; if (pr !== pp) out.programChanges++; pm = mat; pp = pr; out.tris += n / 3;
      if (inCraft.has(o)) { out.craftDraws++; out.craftTris += n / 3; mats.add(mat); } }
    out.craftMaterials = mats.size; out.tris = Math.round(out.tris); out.craftTris = Math.round(out.craftTris); return out;
  };
  m.grp.traverse(o => inCraft.add(o));
  const A = await frame(false), B = await frame(true), A2 = await frame(false), a = read(A), b = read(B), a2 = read(A2);
  const ids = L => new Map(L.filter(d => !d[0] && inCraft.has(d[2])).map(d => [d[2].uuid + (d[4] ? ':' + d[4].start : ''), d])), IA = ids(A), IB = ids(B);
  const list = (X, Y) => { const t = {}; for (const [k, d] of X) if (!Y.has(k)) { const n = partOf(d[2]) + ' | ' + (keyOf.get(d[2]) ? 'bucket ' + keyOf.get(d[2]) + ' | ' : '') + ownerOf(d[1]); t[n] = (t[n] || 0) + 1; } return t; };
  if (!R.domElement || R.domElement.width !== VW || R.domElement.height !== VH) throw new Error('the drawing buffer is ' + (R.domElement && R.domElement.width + 'x' + R.domElement.height) + ', not the size asked');
  const buf = R.domElement ? [R.domElement.width, R.domElement.height] : null;
  const out = { build: path.basename(BUILD, '.json'), what: W.CABIN_FAR ? 'cabin' : 'gauge cull', size: [VW, VH], buffer: buf, off: a, on: b, offAgain: a2, saved: {}, went: list(IA, IB), came: list(IB, IA), eye: eyeAt(), stats: W.CABIN_FAR ? W.CABIN_FAR.stats(m) : W.GAUGE_CULL.stats() };
  for (const k in a) out.saved[k] = a[k] - b[k];
  console.log('== ' + out.build + ', ' + out.what + ', ' + VW + 'x' + VH + ', drawing buffer ' + (buf || []).join('x') + ' (off again: ' + a2.draws + ' draws, ' + a2.materialChanges + ' material changes)');
  console.log('eye ' + JSON.stringify(out.eye));
  for (const k in a) console.log(k.padEnd(18) + String(a[k]).padStart(9) + ' -> ' + String(b[k]).padStart(9) + '   ' + (a[k] - b[k] >= 0 ? '-' : '+') + Math.abs(a[k] - b[k]));
  for (const [t, L] of [['WENT', out.went], ['CAME', out.came]]) { console.log(t); for (const k of Object.keys(L).sort((x, y) => L[y] - L[x] || (x < y ? -1 : 1))) console.log('  ' + String(L[k]).padStart(3) + '  ' + k); }
  console.log('stats ' + JSON.stringify(out.stats));
  if (opt('out')) fs.writeFileSync(opt('out'), JSON.stringify(out, null, 1));
  process.exit(0);
})().catch(e => { console.log('THREW ' + (e && e.stack || e)); process.exit(1); });
