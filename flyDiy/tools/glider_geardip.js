// GLIDERS (WS-524) gear-dip probe (the user 22 Dec: the Archaeopteryx's "wheels and skid dip below the ground"): the DRAWN
// aeroplane's low parts against the FLOWN contacts, at the design pose. The scene (tools/_scene_headless.js, the garage's
// own build) gives each low layer's box; the physics (buildGen) gives each ground contact (node, tag, radius). The two
// frames are compared by DIFFERENCES only (heights over the lowest drawn point / over the main contact's bottom).
// node tools/glider_geardip.js <ls4|archae>
'use strict';
const path = require('path');
const T = __dirname + '/';
const FILES = { ls4: 'builds/candidates/ls4_2026-11.json', archae: 'builds/archaeopteryx_2026-11-10.json' };
const plane = process.argv[2];
const f = (x, n = 3) => (x == null || !isFinite(x)) ? '-' : (+x).toFixed(n);
const LB = require(T + '_load_build.js'), SH = require(T + '_scene_headless.js');
const lb = LB.loadBuild(FILES[plane]);
// THE DRAWING
const raw = JSON.parse(require('fs').readFileSync(path.join(T, '..', FILES[plane]), 'utf8')), rs = raw.spec || raw;   // (as dump_build.js: the file's spec, the scene joins it)
const S = SH.sceneBuild(rs, { garage: rs });
const THREE = SH.context().THREE; S.scene.updateMatrixWorld(true);
const v = new THREE.Vector3(), box = {};
const vis = o => { for (let q = o; q; q = q.parent) if (q.visible === false) return false; return true; };
S.scene.traverse(o => {
  if (!o.isMesh || !o.geometry.attributes.position || !vis(o)) return;
  let lay = ''; for (let q = o; q; q = q.parent) if (/^cageLayer:/.test(q.name || '')) { lay = q.name.slice(10); break; }
  const key = (lay || '?') + '/' + (o.name || o.parent && o.parent.name || '?');
  const p = o.geometry.attributes.position, B = box[key] || (box[key] = { lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity], n: 0 });
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
    for (let k = 0; k < 3; k++) { B.lo[k] = Math.min(B.lo[k], v.getComponent(k)); B.hi[k] = Math.max(B.hi[k], v.getComponent(k)); } B.n++; }
});
const yMin = Math.min(...Object.values(box).map(B => B.lo[1]));
console.log('DRAWN ' + plane + ': ' + Object.keys(box).length + ' meshes, the lowest drawn point y ' + f(yMin) + ' (scene units: the up axis is the 2nd)');
for (const [k, B] of Object.entries(box).sort((a, b) => a[1].lo[1] - b[1].lo[1]))
  if (B.lo[1] - yMin < 0.4) console.log('  ' + k.padEnd(48) + ' bottom +' + f(B.lo[1] - yMin) + '  box x ' + f(B.lo[0], 2) + '..' + f(B.hi[0], 2) + ' y ' + f(B.lo[1], 2) + '..' + f(B.hi[1], 2) + ' z ' + f(B.lo[2], 2) + '..' + f(B.hi[2], 2) + ' (' + B.n + ' verts)');
// THE PHYSICS
const C = require(T + 'flight_core.js');
const def = C.buildGen(C.genMigrateSpec(lb.spec));
const g = def.spec.gear || {};
console.log('FLOWN gear: type ' + g.type + ' mono ' + !!g.mono + ' wheelR ' + f(g.wheelR) + ' contactR ' + f(g.contactR) + ' twR ' + f(g.twR) + ' twMode ' + (g.twMode || '-'));
const cont = []; for (let i = 0; i < def.nodes.length; i++) { const N = def.nodes[i]; if ((N.r || 0) > 0 || /^(AXLE|AXLEC|TW|SK|TS|SKID)/.test(N.tag || '')) cont.push({ i, tag: N.tag, p: N.p, r: N.r || 0, bot: N.p[1] - (N.r || 0) }); }
const ref = (cont.find(c => c.tag === 'AXLEC') || cont.find(c => c.tag === 'AXLE') || cont[0]);
for (const c of cont) console.log('  ' + (c.i + ':' + c.tag).padEnd(12) + ' x ' + f(c.p[0], 2) + ' y ' + f(c.p[1]) + ' z ' + f(c.p[2], 2) + ' r ' + f(c.r) + '  bottom ' + f(c.bot) + '  over the main contact\'s bottom ' + f(c.bot - ref.bot));
// THE TOW RELEASE (the user: the Archaeopteryx's hook point): the drawn housing against the flown hook node, both measured
// AHEAD of the main axle (the scene's z fore, the physics' x aft) and ABOVE the main contact's bottom
const wb = Object.entries(box).find(([k]) => /edWheelR$/.test(k)), tr = Object.entries(box).find(([k]) => /edTowRelease$/.test(k));
const hk = def.refs && def.refs.towHook ? def.refs.towHook[0] : null;
console.log('TOW HOOK ' + (g.towHook || 'none') + ' node ' + hk);
if (wb) {
  const zAx = 0.5 * (wb[1].lo[2] + wb[1].hi[2]), yB = wb[1].lo[1];
  if (tr) console.log('  drawn release: ahead of the main axle ' + f(tr[1].lo[2] - zAx, 3) + '..' + f(tr[1].hi[2] - zAx, 3) + ' m, bottom above the main tyre\'s bottom ' + f(tr[1].lo[1] - yB, 3) + ' m');
  else console.log('  drawn release: NONE');
  if (hk != null && ref) { const N = def.nodes[hk]; console.log('  flown hook node: ahead of the main axle ' + f(ref.p[0] - N.p[0], 3) + ' m, above the main contact\'s bottom ' + f(N.p[1] - ref.bot, 3) + ' m (tag ' + N.tag + ')'); }
}
