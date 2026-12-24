// _crewskin_probe.js - A FUNCTION BODY for tools/_load_build.js (FLYDIY_JOIN_PROBE=<this file>), run by _crewskin_check.js.
// The crew layer's visible meshes, triangles in the layer frame, mm (skinned meshes - the pilot - posed); crew_cut's
// probe_scene.js, kept to the crew layer.
const sc = __scene; sc.updateMatrixWorld(true);
const out = [], v = new THREE.Vector3();
sc.traverse(o => {
  if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
  for (let q = o; q; q = q.parent) if (q.visible === false) return;
  let layer = '', path = [];
  for (let q = o; q && q !== sc; q = q.parent) { if (q.name) path.push(q.name); if (/^cageLayer:/.test(q.name || '')) { layer = q.name.slice(10); break; } }
  if (layer !== 'crew') return;
  const pos = o.geometry.attributes.position, idx = o.geometry.index, n = idx ? idx.count : pos.count;
  const P = [];
  const get = i => { const j = idx ? idx.getX(i) : i; v.fromBufferAttribute(pos, j);
    if (o.isSkinnedMesh) { if (o.applyBoneTransform) o.applyBoneTransform(j, v); else if (o.boneTransform) o.boneTransform(j, v); }
    v.applyMatrix4(o.matrixWorld); return [Math.round(v.x * 1000), Math.round(v.y * 1000), Math.round(v.z * 1000)]; };
  for (let i = 0; i + 2 < n; i += 3) P.push(...get(i), ...get(i + 1), ...get(i + 2));
  out.push({ layer, name: path.slice(0, 4).join('<'), skinned: !!o.isSkinnedMesh, P });
});
return { meshes: out };
