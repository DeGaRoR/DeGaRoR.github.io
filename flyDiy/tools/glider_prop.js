// GLIDERS (WS-524) the pusher propeller's clearances (the user 23 Dec via A0: "You may fix the archaeopteryx propeller, as
// long as it keeps enough clearance"): the DRAWN disc (tools/_scene_headless.js, the garage's own build) against the rest
// of the drawn aeroplane and against the ground lines, for the card's cw_propD or --D=<m>.
//   the disc: the blade meshes' hub (their box centre across the span) and radius (the farthest blade vertex from the
//   fore-aft axis through the hub); the scene's z is fore, y up
//   STRUCTURE: every other visible mesh's vertices within --band (0.25 m) of the disc's plane: the least radial margin
//   (r - R) of those, and the least fore-aft gap of those inside the disc's radius - what a blade would strike
//   GROUND: the disc's lowest point over the line through the main tyre's bottom and the lowest point ahead of it (the
//   nose skid: the rest on the skid, the run's attitude) and over the line through the main tyre's bottom and the
//   lowest point aft (the tail down: the most the glider can rotate)
// node tools/glider_prop.js <archae|ls4> [--D=1.17] [--band=0.25] [--list]
'use strict';
const path = require('path'), fs = require('fs');
const T = __dirname + '/';
const FILES = { ls4: 'builds/candidates/ls4_2026-11.json', archae: 'builds/archaeopteryx_2026-11-10.json' };
const plane = process.argv[2];
const arg = k => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.split('=')[1] : null; };
const f = (x, n = 3) => (x == null || !isFinite(x)) ? '-' : (+x).toFixed(n);
const SH = require(T + '_scene_headless.js');
const raw = JSON.parse(fs.readFileSync(path.join(T, '..', FILES[plane]), 'utf8')), rs = raw.spec || raw;
if (arg('D') != null) rs.cage = Object.assign({}, rs.cage, { cw_propD: +arg('D') });
// (--cage=key:value[,..]: other rows for the trial - the hub's height engY)
if (arg('cage')) { rs.cage = Object.assign({}, rs.cage); for (const kv of arg('cage').split(',')) { const [k, v] = kv.split(':'); rs.cage[k] = +v; } }
const BAND = +(arg('band') || 0.25);
const S = SH.sceneBuild(rs, { garage: rs });
const THREE = SH.context().THREE; S.scene.updateMatrixWorld(true);
const vis = o => { for (let q = o; q; q = q.parent) if (q.visible === false) return false; return true; };
const meshes = [];
S.scene.traverse(o => {
  if (!o.isMesh || !o.geometry.attributes.position || !vis(o)) return;
  let lay = '', names = []; for (let q = o; q; q = q.parent) { if (q.name) names.push(q.name); if (!lay && /^cageLayer:/.test(q.name || '')) lay = q.name.slice(10); }
  const p = o.geometry.attributes.position, v = new THREE.Vector3(), pts = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); pts[i * 3] = v.x; pts[i * 3 + 1] = v.y; pts[i * 3 + 2] = v.z; }
  const ix = o.geometry.index ? Array.from(o.geometry.index.array) : null;
  meshes.push({ key: (lay || '?') + '/' + (o.name || (o.parent && o.parent.name) || '?'), path: names.join('<'), pts, ix });
});
// (--span: every object whose box spans the disc's station fore-aft, whatever it is - mesh or not, visible or not, its z / y range, triangles; gliders-prop7: no boom in any row while the still draws it)
if (process.argv.includes('--span')) { const bx = new THREE.Box3(); S.scene.traverse(o => { if (!o.geometry && !o.isInstancedMesh) return; try { bx.setFromObject(o); } catch (e) { return; } if (!isFinite(bx.min.z)) return; const pa = o.geometry && o.geometry.attributes && o.geometry.attributes.position; if (bx.max.z - bx.min.z < 0.6) return; let nm = []; for (let q = o; q; q = q.parent) if (q.name) nm.push(q.name); console.log('  SPAN ' + (o.type || '?').padEnd(14) + ' vis ' + (vis(o) ? 1 : 0) + ' z ' + bx.min.z.toFixed(3) + '..' + bx.max.z.toFixed(3) + ' y ' + bx.min.y.toFixed(3) + '..' + bx.max.y.toFixed(3) + ' x ' + bx.min.x.toFixed(3) + '..' + bx.max.x.toFixed(3) + ' verts ' + (pa ? pa.count : '-') + ' idx ' + (o.geometry && o.geometry.index ? o.geometry.index.count : '-') + ' mat ' + (o.material && o.material.type) + ' <' + nm.join('<').slice(0, 110)); }); }
// THE SHEET (gliders-prop8: the airframe's own skin - the pod AND THE BOOM - is not in S.scene: quickshot draws it from
// S.built.sheet, V / F, the same frame as the layers). Each section (f.m) a mesh of its own, fan-triangulated
if (S.built && S.built.sheet && S.built.sheet.V && S.built.sheet.F) { const SV = S.built.sheet.V, pts = new Float32Array(SV.length * 3); const FSc = S.FS || 1, SW = S.scene.matrixWorld, q3 = new THREE.Vector3();   // (gliders-prop9: quickshot draws the sheet x S.FS in the scene's frame and the layers by inv(scene) x matrixWorld - so the sheet goes x FS, then through the scene's own matrix, into the layers' frame here)
  SV.forEach((v, i) => { q3.set(v[0] * FSc, v[1] * FSc, v[2] * FSc).applyMatrix4(SW); pts[i * 3] = q3.x; pts[i * 3 + 1] = q3.y; pts[i * 3 + 2] = q3.z; });
  console.log('(the sheet: x FS ' + FSc + ', the scene matrix ' + (SW.equals(new THREE.Matrix4()) ? 'identity' : SW.elements.map(e => +e.toFixed(3)).join(',')) + ')');
  const byM = {}; for (const fc of S.built.sheet.F) { if (!fc.v || fc.v.length < 3) continue; const L = byM[fc.m] = byM[fc.m] || []; for (let t = 1; t + 1 < fc.v.length; t++) L.push(fc.v[0], fc.v[t], fc.v[t + 1]); }
  for (const m in byM) meshes.push({ key: 'sheet/' + m, path: 'sheet<' + m, pts, ix: byM[m] }); }
else console.log('(no S.built.sheet: the airframe skin is not measured)');
const isBlade = m => /(^|<)edProp(<|$)/.test(m.path) || /blade/i.test(m.path);   // (the blades: the unnamed meshes of edProp, gliders-prop1)
const isDrive = m => /(^|<)(edEng|edProp|edSpinner)(<|$)/.test(m.path);   // (the drive's own groups only: the rod's hub socket is structure - gliders-prop2 dropped it)
if (process.argv.includes('--list')) for (const m of meshes) if (isDrive(m)) console.log('  drive mesh ' + m.key + '  <' + m.path.slice(0, 160));
const blades = meshes.filter(isBlade);
if (!blades.length) { console.log('NO BLADE MESH (run with --list for the drive meshes)'); process.exit(1); }
// the hub: the blades' box centre; the axis: fore-aft (z)
const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
for (const m of blades) for (let i = 0; i < m.pts.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], m.pts[i + k]); hi[k] = Math.max(hi[k], m.pts[i + k]); }
const hub = [0.5 * (lo[0] + hi[0]), 0.5 * (lo[1] + hi[1]), 0.5 * (lo[2] + hi[2])];
let R = 0; for (const m of blades) for (let i = 0; i < m.pts.length; i += 3) R = Math.max(R, Math.hypot(m.pts[i] - hub[0], m.pts[i + 1] - hub[1]));
console.log('DISC ' + plane + ' cw_propD ' + f(rs.cage && rs.cage.cw_propD, 2) + ' engY ' + f(rs.cage && rs.cage.engY, 3) + ': drawn radius ' + f(R) + ' m (D ' + f(2 * R) + '), hub x ' + f(hub[0]) + ' y ' + f(hub[1]) + ' z ' + f(hub[2]) + ', blades fore-aft ' + f(lo[2]) + '..' + f(hi[2]));
// STRUCTURE
const rows = [];
for (const m of meshes) {
  if (isBlade(m)) continue;   // (gliders-prop6: the drive's other meshes are measured too, tagged - the boom vanished from every row)
  let rad = Infinity, ax = Infinity, radAt = null, axAt = null;
  for (let i = 0; i < m.pts.length; i += 3) {
    const dz = m.pts[i + 2] - hub[2]; if (Math.abs(dz) > BAND) continue;
    const r = Math.hypot(m.pts[i] - hub[0], m.pts[i + 1] - hub[1]);
    if (r - R < rad) { rad = r - R; radAt = [m.pts[i], m.pts[i + 1], m.pts[i + 2]]; }
    if (r < R) { const g = dz > 0 ? dz - (hi[2] - hub[2]) : -dz - (hub[2] - lo[2]); if (g < ax) { ax = g; axAt = [m.pts[i], m.pts[i + 1], m.pts[i + 2]]; } }
  }
  // (gliders-prop5: THE FACES TOO, not only the vertices - a long tube (the boom) has its vertices only at its ends, so a
  //  vertex scan saw nothing over the disc while the raised disc cut 8 cm into it. Each triangle across the slab is cut by
  //  planes every 2 cm of z; the cut segment's nearest point to the axis gives the radial margin)
  const nT = m.ix ? m.ix.length / 3 : m.pts.length / 9, P = m.pts, vi = (t, c) => m.ix ? m.ix[t * 3 + c] : t * 3 + c;
  for (let t = 0; t < nT; t++) {
    const a = vi(t, 0) * 3, b = vi(t, 1) * 3, c = vi(t, 2) * 3, zs = [P[a + 2], P[b + 2], P[c + 2]];
    const zl = Math.max(Math.min(...zs), hub[2] - BAND), zh = Math.min(Math.max(...zs), hub[2] + BAND); if (zl > zh) continue;
    for (let z0 = Math.ceil(zl / 0.02) * 0.02; z0 <= zh + 1e-9; z0 += 0.02) {
      const cut = []; for (const [u, w] of [[a, b], [b, c], [c, a]]) { const zu = P[u + 2], zw = P[w + 2]; if ((zu - z0) * (zw - z0) > 0 || zu === zw) continue; const k = (z0 - zu) / (zw - zu); cut.push([P[u] + k * (P[w] - P[u]), P[u + 1] + k * (P[w + 1] - P[u + 1])]); }
      if (cut.length < 2) continue;
      const [p, q] = cut, dx = q[0] - p[0], dy = q[1] - p[1], L2 = dx * dx + dy * dy, k = L2 > 0 ? Math.max(0, Math.min(1, ((hub[0] - p[0]) * dx + (hub[1] - p[1]) * dy) / L2)) : 0;
      const x = p[0] + k * dx, y = p[1] + k * dy, r = Math.hypot(x - hub[0], y - hub[1]);
      if (r - R < rad) { rad = r - R; radAt = [x, y, z0]; }
      if (r < R) { const dz = z0 - hub[2], g = dz > 0 ? dz - (hi[2] - hub[2]) : -dz - (hub[2] - lo[2]); if (g < ax) { ax = g; axAt = [x, y, z0]; } }
    }
  }
  if (isFinite(rad) || isFinite(ax)) rows.push({ key: (isDrive(m) ? '(drive) ' : '') + m.key, rad, ax, radAt, axAt });
}
rows.sort((a, b) => Math.min(a.rad, a.ax) - Math.min(b.rad, b.ax));
console.log('STRUCTURE within ' + BAND + ' m of the disc (radial margin r - R; fore-aft gap of what lies inside the disc, from the blades\' own depth):');
if (!rows.length) { let n = 0, zl = Infinity, zh = -Infinity; for (const m of meshes) { if (isBlade(m)) continue; n++; for (let i = 2; i < m.pts.length; i += 3) { zl = Math.min(zl, m.pts[i]); zh = Math.max(zh, m.pts[i]); } } console.log('  (none: ' + n + ' meshes, z ' + f(zl) + '..' + f(zh) + ')'); }
if (process.argv.includes('--near')) for (const m of meshes) { if (isBlade(m)) continue; let best = Infinity, at = null; for (let i = 0; i < m.pts.length; i += 3) { const d = Math.hypot(m.pts[i] - hub[0], m.pts[i + 1] - hub[1], m.pts[i + 2] - hub[2]); if (d < best) { best = d; at = [m.pts[i], m.pts[i + 1], m.pts[i + 2]]; } } if (best < 1.2) console.log('  NEAR ' + m.key.padEnd(40) + f(best) + ' m at ' + at.map(v => f(v)).join(' ') + '  ' + (m.ix ? m.ix.length / 3 : m.pts.length / 9) + ' tris  <' + m.path.slice(0, 90)); }
for (const r of rows.slice(0, 10)) console.log('  ' + r.key.padEnd(44) + ' radial ' + f(r.rad) + (r.radAt ? ' at y ' + f(r.radAt[1]) + ' z ' + f(r.radAt[2]) : '') + (isFinite(r.ax) ? '   INSIDE THE DISC: gap ' + f(r.ax) + ' at x ' + f(r.axAt[0]) + ' y ' + f(r.axAt[1]) + ' z ' + f(r.axAt[2]) : ''));
// GROUND
const wheel = meshes.find(m => /edWheelR$/.test(m.key)) || meshes.find(m => /wheel/i.test(m.key) && !isDrive(m));
if (!wheel) { console.log('GROUND: no main wheel mesh'); process.exit(0); }
let wy = Infinity, wz = 0; for (let i = 0; i < wheel.pts.length; i += 3) if (wheel.pts[i + 1] < wy) { wy = wheel.pts[i + 1]; wz = wheel.pts[i + 2]; }
// the lowest point AHEAD (the skid) and AFT (the tail) of the main tyre, by the steepest line from the tyre's bottom (what
// the aeroplane rests on when it pivots there)
let fore = null, aft = null;
for (const m of meshes) { if (m === wheel || isDrive(m)) continue;
  for (let i = 0; i < m.pts.length; i += 3) { const dz = m.pts[i + 2] - wz, dy = m.pts[i + 1] - wy; if (Math.abs(dz) < 0.3) continue;
    const s = dy / Math.abs(dz);   // (the line's rise per metre from the tyre's bottom: the least is the one it rests on)
    if (dz > 0 && (!fore || s < fore.s)) fore = { s, y: m.pts[i + 1], z: m.pts[i + 2], key: m.key };
    if (dz < 0 && (!aft || s < aft.s)) aft = { s, y: m.pts[i + 1], z: m.pts[i + 2], key: m.key }; } }
const dLow = [hub[1] - R, hub[2]];   // (the disc's lowest point, the disc near-vertical)
const over = L => { const yl = wy + L.s * Math.abs(dLow[1] - wz); return (dLow[0] - yl) * Math.cos(Math.atan(L.s)); };
console.log('GROUND (the main tyre\'s bottom y ' + f(wy) + ' z ' + f(wz) + '; the disc\'s lowest point y ' + f(dLow[0]) + ' z ' + f(dLow[1]) + '):');
if (fore) console.log('  on the skid (the run):  ' + f(over(fore)) + ' m over the line to ' + fore.key + ' (y ' + f(fore.y) + ' z ' + f(fore.z) + ', ' + f(Math.atan(fore.s) * 57.3, 1) + ' deg)');
// the nose-up pitch (pivot on the main tyre's bottom, from the level drawn pose) at which the disc's lowest point touches
console.log('  the disc touches at ' + f(Math.atan2(dLow[0] - wy, Math.abs(dLow[1] - wz)) * 57.3, 1) + ' deg nose-up from the drawn pose (pivot on the main tyre; the disc ' + f(Math.abs(dLow[1] - wz), 2) + ' m aft of it, ' + f(dLow[0] - wy) + ' m over its bottom)');
if (aft) console.log('  tail down (rotation):   ' + f(over(aft)) + ' m over the line to ' + aft.key + ' (y ' + f(aft.y) + ' z ' + f(aft.z) + ', ' + f(Math.atan(aft.s) * 57.3, 1) + ' deg)');
