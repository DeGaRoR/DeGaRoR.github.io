// _grp_bounds.js (Perf Lead 24 Dec, for * Twin Otter perf's find: Box3.setFromObject(model.grp) ~700 m): THE AEROPLANE GROUP'S
// CHILDREN BY THEIR OWN WORLD BOUNDS, page in node. A probe, not a gate (run it on a cloud worker).
//   node tools/_grp_bounds.js [query] [--build <a build json, path from flyDiy/>] [--rollout]   (the build goes in as flydiy.wip, as _cabinfar_check does)
// Waits for the garage (or the roll-out with --rollout), then walks FLIGHT_PROBE.model().grp: every node holding a geometry,
// its world box size (m), its name / type / material name / parent chain, frustumCulled, visible, the vertex count; prints the
// 25 largest and every node over 50 m, then the group's whole box (Box3.setFromObject) and that box without the large ones.
const path = require('path'), fs = require('fs');
const args = process.argv.slice(2), opt = k => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : null; };
const Q = (args[0] && !args[0].startsWith('--')) ? args[0] : 'gfx=gamer';
(async () => {
  const { openPage } = require('./_page_node.js');
  const st = opt('build') ? { 'flydiy.wip': fs.readFileSync(path.join(__dirname, '..', opt('build')), 'utf8') } : {};
  const P = await openPage({ quiet: true, storage: st, query: Q }); const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
  if (args.includes('--rollout')) {
    W.document.getElementById('bGo').click();
    await P.until(() => { const T = W.FLYDIY_TRIPS; const t = T && T[T.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); }, 1800000);
  }
  const THREE = W.THREE, m = W.FLIGHT_PROBE && W.FLIGHT_PROBE.model(), g = m && m.grp;
  if (!g) { console.log('no model.grp'); process.exit(2); }
  g.updateMatrixWorld(true);
  const rows = [], v = new THREE.Vector3();
  // a node's OWN box (not its children's): an InstancedMesh its instances', else its geometry's, in world space
  const own = o => { let bb; if (o.isInstancedMesh) { o.computeBoundingBox(); bb = o.boundingBox; } else { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); bb = o.geometry.boundingBox; } return bb ? bb.clone().applyMatrix4(o.matrixWorld) : new THREE.Box3(); };
  const chain = o => { const a = []; for (let p = o; p && p !== g && a.length < 6; p = p.parent) a.push(p.name || p.type); return a.reverse().join(' > '); };
  g.traverse(o => {
    if (!o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
    const b = own(o); if (b.isEmpty()) return;
    b.getSize(v);
    const mat = Array.isArray(o.material) ? o.material.map(x => x && x.name).join('|') : (o.material && o.material.name);
    rows.push({ size: Math.max(v.x, v.y, v.z), dims: [v.x, v.y, v.z].map(x => +x.toFixed(1)), type: o.type, name: o.name || '', mat: mat || '',
      chain: chain(o), culled: o.frustumCulled, visible: o.visible, n: o.geometry.attributes.position.count, inst: o.isInstancedMesh ? o.count : null,
      owner: (o.material && o.material.userData && o.material.userData.progOwner) || null });
  });
  rows.sort((a, c) => c.size - a.size);
  console.log('nodes with geometry:', rows.length);
  for (const r of rows.filter((r, i) => i < 25 || r.size > 50)) console.log(JSON.stringify(r));
  const all = new THREE.Box3().setFromObject(g); all.getSize(v);
  console.log('group box (setFromObject):', [v.x, v.y, v.z].map(x => x.toFixed(1)).join(' x '));
  const big = new Set(rows.filter(r => r.size > 50).map(r => r.chain));
  const b2 = new THREE.Box3(); g.traverse(o => { if (o.geometry && o.geometry.attributes && o.geometry.attributes.position && !big.has(chain(o))) { const t = own(o); if (!t.isEmpty()) b2.union(t); } });
  b2.getSize(v); console.log('group box without the nodes over 50 m:', [v.x, v.y, v.z].map(x => x.toFixed(1)).join(' x '));
  process.exit(0);
})().catch(e => { console.error(e && e.stack || e); process.exit(1); });
