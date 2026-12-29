#!/usr/bin/env node
// _rwykit_digest.js - WS-138 STEP 1's PROOF (the runway kit's pools: the socks, the buoys, the PAPI/VASI units; NO LOOK CHANGE).
// Node only, the real vendor three (r186), Jolene's shipped island (its premises fixture) and the analytic world. Master's
// text is READ from a directory holding master's render_world.js and pattern_vis.js (`git show <base>:flyDiy/src/viewer/<f>`),
// the branch's from src/viewer - the functions are lifted out of each and run side by side; nothing is restated here but the
// two strip-sock place lines master wrote inline (quoted below, verbatim).
//
//   1 THE SOCK'S PLACE: every land strip's pole foot and swivel (master's two lines vs rwy_kit sockPlace), the analytic HOME's,
//     the pole's and the cone's geometry parameters (master's literals vs rwy_kit's), the hangar's door view's.
//   2 THE SOCK'S WIND RESPONSE: master's aimSock vs the branch's - the near mesh's world vertices AND the far pool slot's
//     (rwy_kit pool) - over calm, 0.2 .. 15 m/s and 16 directions: positions and normals within float noise.
//   3 THE BUOYS: master's placement loop (lifted) vs rwy_kit buoyPlaces on every water aerodrome (x, z, colour, scale: exact);
//     a pooled buoy's vertices vs master's mesh at three heights.
//   4 THE PAPI / VASI: master's buildPatternVis vs the branch's on every Jolene field with a PAPI or a VASI, the eye swept
//     along both approaches (0.2-4 km, 1-6 deg, +-60 m abeam, and behind): every unit's box (world vertices), emissive colour
//     and level the same; the draws counted (master: a mesh a unit; branch: a pool a kind and a reading, shown or not).
//
//   node tools/_rwykit_digest.js --master <dir>   -> "RWYKIT DIGEST: SAME|DIFF"
// (STEP 1's proof: run it at 6b4da6cd3 - step 2 replaces the sock, and its sections would read the new one as a difference)
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname, ROOT = path.join(T, '..');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const MDIR = opt('master');
if (!MDIR) { console.log('usage: node tools/_rwykit_digest.js --master <dir with master render_world.js, pattern_vis.js>'); process.exit(2); }
const THREE = require(path.join(ROOT, 'vendor', 'three.min.js'));
global.THREE = THREE;
const C = require(path.join(T, 'flight_core.js'));
for (const k of Object.keys(C)) global[k] = C[k];
const KIT = require(path.join(ROOT, 'src', 'viewer', 'rwy_kit.js'));
const IN = require(path.join(T, 'island_node.js'));
const rd = f => fs.readFileSync(f, 'utf8');
const RWm = rd(path.join(MDIR, 'render_world.js')), RWb = rd(path.join(ROOT, 'src', 'viewer', 'render_world.js'));
let fails = 0;
const ok = (c, m, x) => { console.log((c ? '  ok    ' : '  DIFF  ') + m + (x !== undefined ? '  (' + x + ')' : '')); if (!c) fails++; };
// a function's text, lifted: from `function name(` to its closing brace (braces counted outside strings / comments loosely)
function lift(src, name) {
  const i = src.indexOf('function ' + name + '(');
  if (i < 0) throw new Error('no function ' + name);
  let j = src.indexOf('{', i), d = 0;
  for (let k = j; k < src.length; k++) { const c = src[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return src.slice(i, k + 1); } }
  throw new Error('unbalanced ' + name);
}
const NEPS = 2e-5;   // unit normals
// FLOAT NOISE, MEASURED IN ITS OWN UNIT: a pool stores WORLD positions in float32, whose step at 8-16 km is ~1 mm (master's
// GPU sums its float32 model matrix with the vertex in float32 too: the same grain). So a pooled vertex is held to master's
// exact world vertex within ONE float32 step (ulp) of that coordinate - the rounding of the store, and nothing more.
const ulp32 = x => { const a = Math.abs(x); return a < 1e-30 ? 1e-38 : Math.pow(2, Math.floor(Math.log2(a)) - 23); };
const ulpd = (a, b) => { if (!a || !b || a.length !== b.length) return Infinity; let m = 0; for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i]) / ulp32(b[i])); return m; };
const worldVerts = m => { m.updateMatrixWorld(true); const P = m.geometry.attributes.position, out = new Float64Array(P.count * 3), v = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); out[i * 3] = v.x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z; } return out; };
const worldNormals = m => { m.updateMatrixWorld(true); const N = m.geometry.attributes.normal, out = new Float64Array(N.count * 3), v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m.matrixWorld);
  for (let i = 0; i < N.count; i++) { v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); out[i * 3] = v.x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z; } return out; };
const maxd = (a, b) => { if (!a || !b || a.length !== b.length) return Infinity; let m = 0; for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i])); return m; };
const normd = (a, b) => { let m = 0; for (let i = 0; i < a.length; i += 3) { const l = Math.hypot(b[i], b[i + 1], b[i + 2]) || 1; m = Math.max(m, Math.abs(a[i] - b[i] / l), Math.abs(a[i + 1] - b[i + 1] / l), Math.abs(a[i + 2] - b[i + 2] / l)); } return m; };

const boot = IN.islandBoot('jolene');
const world = C.makeWorld(0, { island: C.ISLAND_GEN.makeIsland(boot), premises: rd(path.join(T, 'fixtures', 'island_jolene.json')) });
const analytic = C.makeWorld();
console.log('RWYKIT DIGEST - master ' + MDIR + ' vs the branch; Jolene: ' + world.aerodromes.length + ' aerodromes');

// ---- 1 THE SOCK'S PLACE ----------------------------------------------------------------------------------------------
{
  // master's standStrip, verbatim: `const px2 = a.x - Math.sin(a.hdg) * (a.wid / 2 + 9);` / `const pz2 = a.z + Math.cos(a.hdg) * (a.wid / 2 + 9);`,
  // the pole at (px2, a.elev + 3, pz2), the swivel at (px2, a.elev + 5.5, pz2)
  ok(/const px2 = a\.x - Math\.sin\(a\.hdg\) \* \(a\.wid \/ 2 \+ 9\);/.test(RWm) && /pole\.position\.set\(px2, a\.elev \+ 3, pz2\)/.test(RWm) && /pole: \[px2, a\.elev \+ 5\.5, pz2\]/.test(RWm), 'master\'s strip-sock lines are the ones quoted here');
  let n = 0, worst = 0;
  for (const W of [world, analytic]) for (const a of W.aerodromes) {
    if (a.kind === 'meadow' || a.kind === 'water' || !a.len) continue;
    const mx = a.x - Math.sin(a.hdg) * (a.wid / 2 + 9), mz = a.z + Math.cos(a.hdg) * (a.wid / 2 + 9);
    const [bx, bz] = KIT.sockPlace(a);
    worst = Math.max(worst, Math.abs(mx - bx), Math.abs(mz - bz), Math.abs((a.elev + 3) - (a.elev + KIT.SOCK.poleH / 2)), Math.abs((a.elev + 5.5) - (a.elev + (KIT.SOCK.poleH - KIT.SOCK.pivot))));
    n++;
  }
  ok(n > 10 && worst === 0, n + ' strips: the pole\'s foot, its height and the swivel exactly master\'s', 'worst ' + worst);
  const pm = new THREE.CylinderGeometry(0.09, 0.11, 6).parameters, pb = KIT.poleGeometry(THREE).parameters;
  const sm = new THREE.CylinderGeometry(0.75, 0.35, 2.6, 10, 1, true).parameters, sb = KIT.sockGeometry(THREE).parameters;
  ok(JSON.stringify(pm) === JSON.stringify(pb) && JSON.stringify(sm) === JSON.stringify(sb), 'the pole\'s and the cone\'s geometry: master\'s literals', JSON.stringify(sb));
  ok(/CylinderGeometry\(0\.75, 0\.35, 2\.6, 10, 1, true\)/.test(rd(path.join(MDIR, 'hangar.js'))) && /RWY_KIT\.sockGeometry\(THREE\)/.test(rd(path.join(ROOT, 'src', 'viewer', 'hangar.js'))) && /RWY_KIT\.poleGeometry\(THREE, SITE\.windsock\.h\)/.test(rd(path.join(ROOT, 'src', 'viewer', 'hangar.js'))),
    'the hangar\'s door view stands the kit\'s pole and cone (master: the same literals)');
  ok(KIT.SOCK.poleCol === 0xd8d2c4 && KIT.SOCK.sockCol === 0xe4622e && KIT.SOCK.hang === 1.3 && KIT.SOCK.pivot === 0.5, 'the colours and the hang: master\'s');
}

// ---- 2 THE SOCK'S WIND RESPONSE -----------------------------------------------------------------------------------------
{
  const aimM = new Function('THREE', '_sd', '_su', '_sm', lift(RWm, 'aimSock') + '\nreturn aimSock;')(THREE, new THREE.Vector3(), new THREE.Vector3(0, 1, 0), new THREE.Vector3());
  const v3a = v => [v.x, v.y, v.z], q4a = q => [q.x, q.y, q.z, q.w];
  const aimB = new Function('THREE', 'KIT', '_sdA', '_sd', '_su', '_sm', 'v3a', 'q4a', lift(RWb, 'aimSock') + '\nreturn aimSock;')(THREE, KIT, [0, 0, 0], new THREE.Vector3(), new THREE.Vector3(0, 1, 0), new THREE.Vector3(), v3a, q4a);
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  const geoM = new THREE.CylinderGeometry(0.75, 0.35, 2.6, 10, 1, true), geoB = KIT.sockGeometry(THREE);
  const pool = KIT.pool(THREE, geoB, mat, { name: 'digest' });
  const pole = [-6123.45, 212.5, 4875.25];   // a strip 8 km out, as the island's are
  pool.add('k', pole, [0, 0, 0, 1], 1, false); pool.flush();
  let n = 0, wN = 0, wF = 0, uF = 0, nN = 0, nF = 0, dirs = 0;
  for (const V of [0, 0.2, 0.29, 0.31, 1, 2, 3, 5, 7.5, 7.99, 8, 8.01, 10, 15]) for (let k = 0; k < 16; k++) {
    const th = k / 16 * Math.PI * 2, wx = V * Math.cos(th), wz = V * Math.sin(th);
    const rm = { pole, mesh: new THREE.Mesh(geoM, mat) }, rb = { pole, mesh: new THREE.Mesh(geoB, mat), far: true, key: 'k', pools: [null, pool] };
    aimM(rm, wx, wz); aimB(rb, wx, wz); pool.flush();
    const vm = worldVerts(rm.mesh), vb = worldVerts(rb.mesh), vp = pool.verts('k');
    wN = Math.max(wN, maxd(vm, vb)); wF = Math.max(wF, maxd(vm, vp)); uF = Math.max(uF, ulpd(vp, vm));
    const nm = worldNormals(rm.mesh), nb = worldNormals(rb.mesh), np = pool.mesh.geometry.attributes.normal.array;
    nN = Math.max(nN, maxd(nm, nb)); nF = Math.max(nF, normd(nm, np));
    // the mouth faces the wind: the cone's +y (its wide end, the mouth) points upwind (toward -wind... the sock streams downwind)
    if (V >= 0.3) { const q = rm.mesh.quaternion, up = new THREE.Vector3(0, 1, 0).applyQuaternion(q); if (up.x * wx + up.z * wz < 0) dirs++; }
    n++;
  }
  ok(wN === 0, n + ' winds: the near mesh posed by the branch = master\'s, bit for bit', 'max ' + wN);
  ok(uF <= 1, n + ' winds: the far pool slot\'s vertices = master\'s mesh in the world, within one float32 step', 'max ' + uF.toFixed(2) + ' ulp, ' + wF.toExponential(2) + ' m');
  ok(nF < NEPS && nN === 0, 'the normals too (near exact, far within float noise)', 'far ' + nF.toExponential(2));
  ok(dirs === n - 16 * 3, 'every sock in a wind streams downwind, its mouth upwind (' + dirs + ' of ' + (n - 16 * 3) + ')');
  // a hidden slot draws nothing (collapsed), and a slot that did not move writes nothing
  const w0 = pool.stats().writes; aimB({ pole, mesh: new THREE.Mesh(geoB, mat), far: true, key: 'k', pools: [null, pool] }, 15 * Math.cos(15 / 16 * Math.PI * 2), 15 * Math.sin(15 / 16 * Math.PI * 2)); pool.flush();
  ok(pool.stats().writes === w0, 'the same wind again writes nothing (a paused frame uploads nothing)', (pool.stats().writes - w0) + ' writes');
  pool.hide('k', true); pool.flush(); const vh = pool.verts('k'); let flat = true; for (let i = 3; i < vh.length; i++) if (vh[i] !== vh[i % 3]) flat = false;
  ok(flat && !pool.mesh.visible, 'a hidden slot collapses to its anchor and an empty pool is not drawn');
}

// ---- 3 THE BUOYS ----------------------------------------------------------------------------------------------------------
{
  const i0 = RWm.indexOf("      for (const a of (world.aerodromes || [])) {\n        if (a.kind !== 'water') continue;");
  const i1 = RWm.indexOf('\n      }\n', i0) + 8;
  const loop = RWm.slice(i0, i1);
  ok(i0 > 0 && /put\(x, z, 0xff6a00\)/.test(loop), 'master\'s buoy loop lifted', loop.split('\n').length + ' lines');
  const placesM = W => { const out = []; new Function('world', 'put', loop)(W, (x, z, hex, r) => out.push({ x, z, hex, r: r || 0 })); return out; };
  let lanes = 0, nb = 0, same = true;
  for (const W of [world, analytic]) {
    const m = placesM(W), b = [];
    for (const a of W.aerodromes) if (a.kind === 'water') { lanes++; for (const q of KIT.buoyPlaces(a)) b.push(q); }
    nb += m.length;
    if (JSON.stringify(m) !== JSON.stringify(b)) same = false;
  }
  ok(same && nb > 50, lanes + ' sea lanes, ' + nb + ' buoys: places, colours and sizes exactly master\'s');
  const geo = new THREE.SphereGeometry(0.9, 20, 14), mat = new THREE.MeshStandardMaterial();
  const pool = KIT.pool(THREE, geo, mat, { name: 'digest buoys' });
  let w = 0, u = 0;
  for (const [x, z, r] of [[-1234.5, 8765.25, 0], [9012.75, -4321.5, 1.6]]) {
    pool.add('b', [x, 0, z], null, r || 1); pool.flush();
    for (const y of [0, 0.15, 0.15 + 0.734]) {
      const m = new THREE.Mesh(geo, mat); if (r) m.scale.setScalar(r); m.position.set(x, y, z);
      pool.place('b', [x, y, z], null, r || 1); pool.flush();
      const vm = worldVerts(m), vp = pool.verts('b'); w = Math.max(w, maxd(vm, vp)); u = Math.max(u, ulpd(vp, vm));
    }
    pool.remove('b');
  }
  ok(u <= 1, 'a pooled buoy\'s vertices = master\'s mesh (two sizes, three heights), within one float32 step', u.toFixed(2) + ' ulp, ' + w.toExponential(2) + ' m');
}

// ---- 4 THE PAPI / VASI ----------------------------------------------------------------------------------------------------
{
  const PVm = require(path.resolve(MDIR, 'pattern_vis.js')).buildPatternVis, PVb = require(path.join(ROOT, 'src', 'viewer', 'pattern_vis.js')).buildPatternVis;
  // master: a mesh a unit; the branch: the shown slots of the pools (a slot is the template's 24 vertices; a hidden one collapsed)
  const unitsM = pv => { const out = []; pv.layers.papi.traverse(o => { if (!o.isMesh) return; const v = worldVerts(o); out.push({ c: [o.position.x, o.position.y, o.position.z], v, e: o.material.emissive.getHex(), i: o.material.emissiveIntensity }); }); return out; };
  const unitsB = pv => { const out = []; pv.layers.papi.traverse(o => { if (!o.isMesh || !o.visible || !o.geometry.attributes.position) return;
    const A = o.geometry.attributes.position.array, nv = 24;
    for (let s = 0; s < A.length / (nv * 3); s++) { const v = A.subarray(s * nv * 3, (s + 1) * nv * 3); let flat = true, cx = 0, cy = 0, cz = 0;
      for (let k = 0; k < nv; k++) { if (v[k * 3] !== v[0] || v[k * 3 + 1] !== v[1] || v[k * 3 + 2] !== v[2]) flat = false; cx += v[k * 3] / nv; cy += v[k * 3 + 1] / nv; cz += v[k * 3 + 2] / nv; }
      if (!flat) out.push({ c: [cx, cy, cz], v: Float64Array.from(v), e: o.material.emissive.getHex(), i: o.material.emissiveIntensity }); } }); return out; };
  const drawsB = pv => { let n = 0; pv.layers.papi.traverse(o => { if (o.isMesh && o.visible) n++; }); return n; };
  let fields = 0, evals = 0, worstV = 0, worstU = 0, colourDiff = 0, countDiff = 0, dM = 0, dB = 0, readings = new Set();
  for (const a of world.aerodromes) {
    if (!Array.isArray(a.papi) || !a.papi.some(v => v)) continue;
    let P = null; try { P = C.sitePattern(a, a.site || null, {}); } catch (e) { P = null; }
    if (!P || !P.approaches) continue;
    const gy = (x, z) => world.terrainH(x, z);
    const pm = PVm(THREE, P, gy, { aero: a }), pb = PVb(THREE, P, gy, { aero: a });
    fields++;
    const eyes = [];
    for (const ap of P.approaches) for (const d of [200, 600, 1500, 4000]) for (const deg of [1, 2.4, 2.9, 3.1, 3.6, 4, 6]) for (const off of [-60, 0, 60]) {
      const u = ap.u, aim = ap.aimAP, x = aim[0] - u[0] * d + u[1] * off, z = aim[1] - u[1] * d - u[0] * off;
      eyes.push([x, gy(aim[0], aim[1]) + d * Math.tan(deg * Math.PI / 180), z]);
    }
    eyes.push([a.x, a.elev + 2, a.z]);   // on the strip: behind both systems' far units
    for (const e of eyes) {
      for (const lv of [1.2, 0.37]) {
        pm.papiUpdate(e[0], e[1], e[2], lv); pb.papiUpdate(e[0], e[1], e[2], lv);
        const um = unitsM(pm), ub = unitsB(pb);
        if (um.length !== ub.length) { countDiff++; continue; }
        const key = q => q.c.map(v => Math.round(v * 100)).join(',');
        const mb = new Map(ub.map(q => [key(q), q]));
        for (const q of um) { const r = mb.get(key(q)); if (!r) { countDiff++; continue; }
          worstV = Math.max(worstV, maxd(q.v, r.v)); worstU = Math.max(worstU, ulpd(r.v, q.v)); if (q.e !== r.e || q.i !== r.i) colourDiff++; readings.add(q.e); }
        dM = Math.max(dM, um.length); dB = Math.max(dB, drawsB(pb));
        evals++;
      }
    }
    pm.dispose(); pb.dispose();
  }
  ok(fields >= 3 && evals > 500, fields + ' fields with a PAPI or a VASI, ' + evals + ' eyes x levels compared');
  ok(!countDiff, 'every unit stands where master\'s does (none missing, none extra)', countDiff + ' mismatches');
  ok(worstU <= 1, 'every unit\'s box: master\'s world vertices, within one float32 step', worstU.toFixed(2) + ' ulp, ' + worstV.toExponential(2) + ' m');
  ok(!colourDiff && readings.size === 3, 'every unit\'s emissive colour and level: master\'s (dark, white and red all seen)', colourDiff + ' differ; readings ' + [...readings].map(h => h.toString(16)).join(' '));
  console.log('  (draws: master ' + dM + ' a field (a unit each, never culled); the branch at most ' + dB + ' (a kind and a reading shown))');
}
console.log('RWYKIT DIGEST: ' + (fails ? 'DIFF (' + fails + ')' : 'SAME'));
process.exit(fails ? 1 : 0);
