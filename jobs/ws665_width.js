// ws665_width.js (* Livery, 27 Dec, WS-665): the cowl's half width (the widest |x| of the skin cut) at a few stations,
// for one card + over-JSON - so a cw_taperW / cw_aftW step is told in cm where the cylinders are and at the nose ring.
//   node ws665_width.js <flyDiy dir> <build.json> [overJSON]   -> one JSON line
'use strict';
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(process.argv[2]), SH = require(path.join(ROOT, 'tools', '_scene_headless.js'));
const raw = JSON.parse(fs.readFileSync(path.resolve(ROOT, process.argv[3]), 'utf8')), spec = raw.spec || raw;
const over = JSON.parse(process.argv[4] || '{}');
const S = SH.sceneBuild(spec, { garage: spec, over }); const THREE = SH.context().THREE; S.scene.updateMatrixWorld(true);
const v = new THREE.Vector3(), P = [];
S.scene.traverse(o => {
  if (!o.isMesh || !o.geometry.attributes.position || o.visible === false) return;
  let lay = ''; for (let q = o; q; q = q.parent) if (/^cageLayer:/.test(q.name || '')) { lay = q.name.slice(10); break; }
  if (lay !== 'cowl') return;
  const pos = o.geometry.attributes.position; for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); P.push([v.x, v.y, v.z]); }
});
let z0 = 1e9, z1 = -1e9; for (const p of P) { z0 = Math.min(z0, p[2]); z1 = Math.max(z1, p[2]); }
const hw = z => { let m = 0; for (const p of P) if (Math.abs(p[2] - z) < 0.01) m = Math.max(m, Math.abs(p[0])); return +m.toFixed(4); };
const out = { over, z: [+z0.toFixed(3), +z1.toFixed(3)] };
for (const z of [z0 + 0.03, 3.3, 3.45, 3.55, 3.59, 3.63, 3.7, z1 - 0.05, z1 - 0.02]) out['hw@' + z.toFixed(2)] = hw(z);
console.log(JSON.stringify(out));
