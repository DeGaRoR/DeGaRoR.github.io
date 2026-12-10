// SCRATCH, never for master: a FUNCTION BODY for tools/_load_build.js (FLYDIY_JOIN_PROBE). The DRAWN fin and rudder: side area by height, measured down from the drawn top, metres.
const F = window.CAGE_FIN, m = F && F.measure; let grp = null; window.__scene.traverse(o => { if (!grp && o.name === 'cageLayer:fin') grp = o; });
if (!grp) return JSON.stringify({ err: 'no fin layer' });
const V = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), tri = [], mats = {};
grp.updateMatrixWorld(true);
grp.traverse(o => { if (!o.isMesh || !o.visible || !o.geometry || (o.userData && (o.userData.edHi || o.userData.edHw))) return; const g = o.geometry, p = g.attributes.position, ix = g.index ? g.index.array : null; if (!p) return;
  const n = ix ? ix.length : p.count, nm = (Array.isArray(o.material) ? o.material.map(q => q.name).join('+') : o.material && o.material.name) || o.name || '?';
  for (let i = 0; i + 2 < n; i += 3) { const q = [0, 1, 2].map(k => { const j = ix ? ix[i + k] : i + k; return V.set(p.getX(j), p.getY(j), p.getZ(j)).applyMatrix4(o.matrixWorld).clone(); }); A.subVectors(q[1], q[0]); B.subVectors(q[2], q[0]);
    const s = 0.25 * Math.abs(A.y * B.z - A.z * B.y); const ys = q.map(x => x.y); tri.push([Math.min(...ys), Math.max(...ys), s]); mats[nm] = mats[nm] || [1e9, -1e9, 0]; mats[nm][0] = Math.min(mats[nm][0], ...ys); mats[nm][1] = Math.max(mats[nm][1], ...ys); mats[nm][2] += s; } });
if (!tri.length) return JSON.stringify({ err: 'no triangles' });
const top = Math.max(...tri.map(t => t[1])), low = Math.min(...tri.map(t => t[0])), h = 0.02, N = Math.ceil((top - low) / h) + 1, H = new Array(N).fill(0);
// a triangle's area spread evenly over its own height (both faces of the sheet are drawn, hence the quarter above: half a triangle, half a pair)
for (const [a, b, s] of tri) { const i0 = Math.floor((top - b) / h), i1 = Math.floor((top - a) / h), L = Math.max(1e-9, b - a); for (let i = i0; i <= i1; i++) { const lo = Math.max(top - b, i * h), hi = Math.min(top - a, (i + 1) * h); H[i] += b - a < 1e-6 ? s : s * Math.max(0, hi - lo) / L; } }
return JSON.stringify({ height: +(top - low).toFixed(3), area: +H.reduce((a, b) => a + b, 0).toFixed(3), h, hist: H.map(x => +x.toFixed(4)), mats: Object.entries(mats).map(([k, v]) => [k, +(top - v[1]).toFixed(2), +(top - v[0]).toFixed(2), +v[2].toFixed(3)]),
  measure: m ? { span: m.span, areaTail: m.areaTail, areaKeel: m.areaKeel, areaDorsal: m.areaDorsal } : null });
