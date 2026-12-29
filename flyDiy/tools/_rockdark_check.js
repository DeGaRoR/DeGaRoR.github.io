#!/usr/bin/env node
// _rockdark_check.js - GATE ROCKDARK (R1, WS-341, 19 Dec 2026). The user, 19 Dec, on two pictures of the hill by Jolene AFB: "the dark patches
// we need to fix for the rocks ... a blended color, a much lighter color, and much less regular borders of the shape. Note that this same issue
// happens around the strips, on the border, where very dark patches are drawn below stones, and the size is not matching well."
// THE BOUND (A0's plan, R1): a stone's drawn mark is never darker than 15 % under the ground round it. In node, no page:
//   1 THE FAR STONES: the marks rock_map.js draws are one grey the ground's read knows from a bush, and that read (render_world.js, its own
//     numbers read from its source) at the strength rock_map.js sets, on any ground from near black to snow, at any cover of the mark
//   2 ...and a bush's sprite (a saturated colour) is mixed as before, to the bit
//   3 THE STRIP'S STONES, stood by render_world's own standRocks: the shade at every point of every stone's quad, all shades over it counted
//   4 ...and each shade is its stone's: centred on the stone's outline at the ground, and as long and as wide as it (x 1.35 for the soft edge)
//   SELF-TEST the same measures on planted faults: the far tone at 0.5, the old 0.5 disc, shades that do not share, a round shade
// Usage: node tools/_rockdark_check.js -> "GATE ROCKDARK: PASS|FAIL", exit 1 on FAIL
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), BOUND = 0.15, EPS = 2e-3;
let fails = 0; const ok = (c, msg, extra) => { if (!c) fails++; console.log((c ? '  ok   ' : '  FAIL ') + msg + (extra !== undefined ? '  (' + extra + ')' : '')); return c; };
const { boot } = require('./_fake_gl.js'), { readGeo } = require('./_media_lib.js');
const RW = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'render_world.js'), 'utf8').replace(/\r\n/g, '\n');

// ---- the ground's read, in JS from its own lines -------------------------------------------------------------------
const num = '([0-9.]+)', esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/#/g, num);
const A = new RegExp(esc('gS = 1.0 - smoothstep(#, #, (rkM - min(rkc.r, min(rkc.g, rkc.b))) / max(rkM, 0.004));')).exec(RW);
const B = new RegExp(esc('vec3 rkt = mix(t, dot(t, vec3(0.2126, 0.7152, 0.0722)) * vec3(#, #, #), #) * uRockTone.x;')).exec(RW);
const C = RW.includes('t = mix(t, mix(rkc, rkt, gS), rk.a * mix(1.0, uRockTone.y, gS) * (1.0 - meshK) * redge); } }');
const lum = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const read = (t, rkc, a, tone) => { const M = Math.max(...rkc), s = (M - Math.min(...rkc)) / Math.max(M, 0.004), u = Math.max(0, Math.min(1, (s - A[1]) / (A[2] - A[1]))), gS = 1 - u * u * (3 - 2 * u);
  const L = lum(t), rkt = mix(t, [1, 2, 3].map(i => L * B[i]), +B[4]).map(v => v * tone.keep); return { c: mix(t, mix(rkc, rkt, gS), a * (1 + (tone.mix - 1) * gS)), gS }; };
const GROUNDS = { 'pale rock': [0.34, 0.32, 0.27], moss: [0.07, 0.1, 0.03], 'dark forest': [0.02, 0.028, 0.012], peat: [0.05, 0.04, 0.03], 'red heath': [0.16, 0.06, 0.03], snow: [0.85, 0.88, 0.95] };
const darkest = (grey, tone) => { let w = 0, at = ''; for (const [n, t] of Object.entries(GROUNDS)) for (let a = 0; a <= 1.0001; a += 0.05) { const d = 1 - lum(read(t, grey, a, tone).c) / lum(t); if (d > w) { w = d; at = n; } } return { w, at }; };

function farSide() {
  const E = boot(), { THREE, renderer, ctx } = E; E.load(path.join('src', 'viewer', 'rock_map.js'));
  const gU = { uRockRect: { value: new THREE.Vector4() }, uRockMap: { value: null }, uRockFade: { value: new THREE.Vector4() }, uRockTone: { value: new THREE.Vector2() } };
  const RM = ctx.ROCK_MAP.make(THREE, { renderer, world: {}, cover: { rockProtos: () => [] }, camera: { position: new THREE.Vector3() }, gU });
  const W = RM.api.warm(), m = W.scene.children[0].material, c = m.color, src = { uniforms: {}, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader };
  (m._atmoHook || m.onBeforeCompile).call(m, src);
  return { grey: [c.r, c.g, c.b], map: !!m.map, tone: RM.api.tone(), u: gU.uRockTone.value, frag: src.fragmentShader };
}

// ---- the strip's stones ---------------------------------------------------------------------------------------------
async function stripSide(fault) {
  const E = boot(), { THREE, ctx } = E; ctx.ATMO = undefined;
  if (!ctx.Image) ctx.Image = function () { return { addEventListener() {}, complete: false }; };
  ctx.location = { search: '' }; ctx.FLYDIY_ASSET_BASE = '';
  ctx.ASSET_FETCH = rel => Promise.resolve(readGeo(rel));
  for (const f of ['51_prop_codec.js', '53_tree_codec.js', '55_animal_codec.js']) E.load(path.join('src', 'core', f));
  for (const f of ['trees_pack.js', 'trees.js']) E.load(path.join('src', 'viewer', f));
  if (ctx.treeWarm) await ctx.treeWarm();
  const lift = (a, b) => { const i = RW.indexOf(a), j = RW.indexOf(b, i); if (i < 0 || j < 0) throw new Error('not found: ' + a); return RW.slice(i, j + b.length); };
  let parts = lift('  const rockPartsOf = () => {', '\n    return (rockParts = out);\n  };'), stand = lift('  const standRocks = (field, o, keep) => {', '\n      scene.add(keep(obj));\n    }\n  };');
  const plant = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('the fault has no place: ' + a); return s.replace(a, b); };
  if (fault === 'dark') parts = plant(parts, 'out.shade = 0.12;', 'out.shade = 0.5;');
  if (fault === 'share') stand = plant(stand, 'a = 1 / Math.max(1, shadeN.get(r) || 1)', 'a = 1');
  if (fault === 'round') stand = plant(stand, 'hz: (f[3] - f[1]) / 2 * s.z * parts.shadeWide', 'hz: (f[2] - f[0]) / 2 * s.x * parts.shadeWide * 1.6');
  const scene = new THREE.Scene(), world = { terrainH: () => 2, premises: null };
  const L = new Function('THREE', 'world', 'scene', 'treeList', 'treeBuild', 'MATLIB', 'waterDrawY', 'location', 'let rockParts = null;\n' + parts + '\n' + stand + '\nreturn { rockPartsOf, standRocks };')(THREE, world, scene, ctx.treeList, ctx.treeBuild, ctx.MATLIB, () => null, { search: '' });
  L.standRocks({ at: (x, z) => ({ dEdge: 15 - Math.abs(z) }) }, { id: 'T', seed: 12345, len: 1300, wid: 30, band: 4, toWorld: (u, v) => [u, v] }, o => o);
  scene.updateMatrixWorld(true);
  const P = L.rockPartsOf(), img = P.ring.alphaMap.image, quads = [], st = new Map(), M4 = new THREE.Matrix4(), V = new THREE.Vector3();
  // (WS-577: a stone cell's LOD draws ONE level at a time - the near batches, or past their distance the far copies with the same shades:
  //  the measures read the near level, and the far level must hold the same shades)
  const farLvl = o => { for (let p = o; p && p.parent; p = p.parent) if (p.parent.isLOD) return p.parent.levels.findIndex(l => l.object === p) > 0; return false; };
  let farQuads = 0;
  scene.traverse(o => {
    if (farLvl(o)) { if (o.isMesh && /^rocks:ring/.test(o.name)) farQuads += o.geometry.attributes.position.count / 9; return; }
    if (o.isBatchedMesh) for (let i = 0; i < o.instanceCount; i++) { o.getMatrixAt(i, M4); M4.premultiply(o.matrixWorld); const k = M4.elements.map(v => v.toFixed(4)).join(); let s = st.get(k); if (!s) st.set(k, s = { m: M4.clone(), geos: [] }); s.geos.push(o.userData.geos[o.getGeometryIdAt(i)]); }
    else if (o.isMesh && /^rocks:ring/.test(o.name)) { const p = o.geometry.attributes.position, c = o.geometry.attributes.color, w = i => V.set(p.getX(i), p.getY(i), p.getZ(i)).applyMatrix4(o.matrixWorld).clone();
      for (let b = 0; b < p.count; b += 9) { const c0 = w(b + 4), u = w(b + 5).sub(c0), v = w(b + 7).sub(c0); quads.push({ x: c0.x, z: c0.z, ux: u.x / u.length(), uz: u.z / u.length(), hx: u.length(), hz: v.length(), a: c.getW(b) * o.material.opacity }); } } });
  const aAt = (q, x, z) => { const dx = x - q.x, dz = z - q.z, u = (dx * q.ux + dz * q.uz) / q.hx, v = (dz * q.ux - dx * q.uz) / q.hz; if (Math.abs(u) >= 1 || Math.abs(v) >= 1) return 0;
    return q.a * img.data[4 * (Math.min(63, Math.floor((v + 1) * 32)) * 64 + Math.min(63, Math.floor((u + 1) * 32)))] / 255; };
  quads.sort((a, b) => a.x - b.x); let worst = 0, big = 0, over = 0; for (const q of quads) big = Math.max(big, Math.hypot(q.hx, q.hz));
  quads.forEach((q, i) => { const near = [], R = Math.hypot(q.hx, q.hz) + big; for (let j = i - 1; j >= 0 && q.x - quads[j].x < R; j--) near.push(quads[j]); for (let j = i; j < quads.length && quads[j].x - q.x < R; j++) near.push(quads[j]);
    for (let a = -0.9; a <= 0.91; a += 0.15) for (let b = -0.9; b <= 0.91; b += 0.15) { const x = q.x + a * q.hx * q.ux - b * q.hz * q.uz, z = q.z + a * q.hx * q.uz + b * q.hz * q.ux; let T = 1, n = 0; for (const o of near) { const s = aAt(o, x, z); if (s > 0) { T *= 1 - s; n++; } } if (n > 1) over++; if (1 - T > worst) worst = 1 - T; } });
  // the stone under each shade: its vertices over the ground line, in the shade's own axes
  const S = [...st.values()].map(s => { const pts = []; for (const g of s.geos) { const p = g.attributes.position, I = g.index, n = I ? I.count : p.count, w = i => V.set(p.getX(i), p.getY(i), p.getZ(i)).applyMatrix4(s.m).clone();
      for (let t = 0; t + 2 < n; t += 3) { const T = [0, 1, 2].map(e => w(I ? I.getX(t + e) : t + e)); for (let e = 0; e < 3; e++) { const a = T[e], b = T[(e + 1) % 3], ya = a.y - 2, yb = b.y - 2; if (ya >= -1e-6) pts.push([a.x, a.z]); if (ya * yb < 0) { const k = ya / (ya - yb); pts.push([a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k]); } } } }
    let x = 0, z = 0; for (const q of pts) { x += q[0] / pts.length; z += q[1] / pts.length; } return { pts, x, z }; }).sort((a, b) => a.x - b.x);
  // which stone is a shade's: the one near it that it fits best, and no stone may have two (stones lie against one another: the nearest is not it)
  let offC = 0, rLo = 99, rHi = 0; const taken = new Set();
  for (const q of quads) { let best = null;
    for (const s of S) { if (s.x < q.x - 2) continue; if (s.x > q.x + 2) break; if (Math.abs(s.z - q.z) > 2) continue;
      let u0 = 99, u1 = -99, v0 = 99, v1 = -99; for (const [x, z] of s.pts) { const dx = x - q.x, dz = z - q.z, u = dx * q.ux + dz * q.uz, v = dz * q.ux - dx * q.uz; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
      const off = Math.max(Math.abs(u0 + u1) / 2 / q.hx, Math.abs(v0 + v1) / 2 / q.hz), r = [q.hx / ((u1 - u0) / 2), q.hz / ((v1 - v0) / 2)], e = off + Math.abs(Math.log(r[0] / P.shadeWide)) + Math.abs(Math.log(r[1] / P.shadeWide));
      if (!best || e < best.e) best = { e, off, r, s }; }
    if (!best) { offC = 9; continue; } taken.add(best.s); offC = Math.max(offC, best.off); rLo = Math.min(rLo, ...best.r); rHi = Math.max(rHi, ...best.r); }
  return { farQuads, n: quads.length, stones: S.length, worst, over, offC, rLo, rHi, pairs: taken.size, wide: P.shadeWide };
}

(async () => {
  const pc = v => (v * 100).toFixed(1) + ' %', F = farSide();
  if (!ok(!!(A && B && C), '1 the ground\'s read of the far stones is the one this gate computes') && !(A && B)) { console.log('GATE ROCKDARK: FAIL'); process.exit(1); }
  const g = read([0.2, 0.2, 0.2], F.grey, 1, F.tone).gS, d = darkest(F.grey, F.tone);
  ok(!F.map && g > 0.999, '1 a far stone is drawn as the grey mark, not as its picture, and the read knows it', 'grey ' + F.grey.map(v => v.toFixed(3)) + ', known ' + g.toFixed(3));
  ok(/rkN\(vRkW/.test(F.frag), '1 its outline is broken by a noise fixed to the ground');
  ok(F.u.x === F.tone.keep && F.u.y === F.tone.mix, '1 the ground gets the strength rock_map.js sets', 'brightness x' + F.tone.keep + ', ' + F.tone.mix + ' of the way');
  ok(d.w > 0.02 && d.w <= BOUND + EPS, '1 a far stone\'s mark is at most 15 % darker than the ground round it, on any ground', 'the most ' + pc(d.w) + ' on ' + d.at);
  { let same = true; for (const b of [[0.3, 0.12, 0.04], [0.1, 0.11, 0.03], [0.5, 0.2, 0.3]]) for (const t of Object.values(GROUNDS)) for (const a of [0.2, 0.45, 1]) { const r = read(t, b, a, F.tone); if (r.gS !== 0 || r.c.some((v, i) => v !== mix(t, b, a)[i])) same = false; } ok(same, '2 a bush\'s sprite is mixed as before'); }
  const s = await stripSide();
  ok(s.n > 500 && s.n === s.stones, '3 every strip stone has its shade', s.n + ' shades, ' + s.stones + ' stones');
  ok(s.farQuads === 0 || s.farQuads === s.n, '3 WS-577: a stone cell draws one set of shades - no far level (per stone, the far copy is in the same batch), or one holding the same shades as its near level', s.farQuads + ' far shades, ' + s.n + ' near');
  ok(s.worst > 0.02 && s.worst <= BOUND + EPS, '3 the ground under a strip\'s stones is at most 15 % darker, shades over one another counted', 'the most ' + pc(s.worst) + ', ' + s.over + ' points under two or more');
  ok(s.pairs === s.n && s.offC < 0.03 && s.rLo > s.wide - 0.05 && s.rHi < s.wide + 0.05, '4 each shade lies on its stone\'s outline at the ground, as long and as wide', 'off centre ' + pc(s.offC) + ', size x' + s.rLo.toFixed(2) + ' - ' + s.rHi.toFixed(2) + ' of the outline, ' + s.pairs + ' stones paired');
  { const w = darkest(F.grey, { keep: 0.5, mix: F.tone.mix }); ok(w.w > BOUND + EPS, 'SELF-TEST the far tone at half the ground\'s brightness is seen', pc(w.w)); }
  for (const [k, lab, bad] of [['dark', 'the old 0.5 shade is seen', q => q.worst > BOUND + EPS], ['share', 'shades that do not share are seen', q => q.worst > BOUND + EPS], ['round', 'a shade of another shape than its stone is seen', q => q.rHi > q.wide + 0.05]]) { const q = await stripSide(k); ok(bad(q), 'SELF-TEST ' + lab, 'the most ' + pc(q.worst) + ', size to x' + q.rHi.toFixed(2)); }
  console.log('GATE ROCKDARK: ' + (fails ? 'FAIL' : 'PASS')); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAILED ' + (e && e.stack || e)); console.log('GATE ROCKDARK: FAIL'); process.exit(1); });
