const path = require('path'), T = path.join(process.cwd(), 'tools');
const SH = require(path.join(T, '_scene_headless.js')), LB = require(path.join(T, '_load_build.js')), PH = require(path.join(T, '_pose_headless.js'));
const spec = LB.loadBuild(process.argv[2]).spec;
const S = SH.sceneBuild(spec, { garage: spec }); const THREE = SH.context().THREE; S.scene.updateMatrixWorld(true);
const layers = new Map(); const hits = [];
S.scene.traverse(o => { let a = o, lay = null, chain = []; while (a) { if (a.name) chain.push(a.name); if (a.name && a.name.startsWith('cageLayer:')) { lay = a.name.slice(10); break; } a = a.parent; }
  if (o.isMesh) { const e = layers.get(lay) || { n: 0, v: 0 }; e.n++; e.v += o.geometry && o.geometry.attributes.position ? o.geometry.attributes.position.count : 0; layers.set(lay, e); }
  if (/tank|vessel|energy|fuel|batt/i.test(chain.join(' '))) hits.push(o); });
console.log('meshes in the scene by cageLayer: ' + [...layers].map(([k, e]) => (k || '(none)') + ' ' + e.n + '/' + e.v).join(', '));
const seen = new Set();
for (const o of hits) { let a = o, chain = []; while (a) { chain.push(a.name || (a.isMesh ? '(mesh)' : '(group)')); a = a.parent; } const key = chain.slice(0, 4).join(' < '); if (seen.has(key)) continue; seen.add(key);
  let bb = ''; if (o.isMesh && o.geometry) { o.geometry.computeBoundingBox(); const b = new THREE.Box3().copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); bb = ' bbox min ' + ['x','y','z'].map(k => b.min[k].toFixed(2)).join(',') + ' max ' + ['x','y','z'].map(k => b.max[k].toFixed(2)).join(','); }
  console.log('  ' + (o.isMesh ? 'MESH ' : 'node ') + key + ' visible ' + o.visible + bb); }
const W = S.W; console.log('CAGE_ENERGY present: ' + !!W.CAGE_ENERGY + (W.CAGE_ENERGY ? ' keys ' + Object.keys(W.CAGE_ENERGY).slice(0, 25).join(',') : ''));
const objs = PH.collect(S, THREE); console.log('collect() objects in a tank/energy chain: ' + objs.filter(o => /tank|vessel|energy|fuel/i.test([o.name, o.layer, ...(o.chain || [])].join(' '))).length);
