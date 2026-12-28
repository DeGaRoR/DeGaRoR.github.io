// GATE SMALLSKIN - b04 (A0 26 Dec, the user's demo to a real pilot: "the co-pilot's face jitters, worse with flight time"). Three's
// attached bind sends the GPU each bone as bone.matrixWorld x its inverse bind and the mesh's inverse WORLD matrix, and the shader
// cancels the two in float32, so the skin's error grows with the distance from the world's origin. SMALL-SKIN (tools/_cage_char.js)
// sends the bones relative to the character's root and, around each GPU draw only, the mesh's place in that root.
//
// 1. THE SOURCE: every character instance (crew, passengers) goes through smallSkin; the picture's and the shadows' draws swap the bind
//    inverse in and back; the editor's highlight copy draws with the same; the module hands smallSkinMesh out.
// 2. THE FLIGHT (node, no GPU): the REAL smallSkin (sliced out of _cage_char.js) on three's own Skeleton and SkinnedMesh, a seated
//    figure's head bone 1.2 m up a three-bone chain, the root flown 2 m a frame (120 kt at 30 fps) at 10 km from the origin; the
//    shader's product (bindMatrixInverse x bone x bindMatrix x position) replayed in float32 as the GPU does it. The face vertex must stay
//    within 0.05 mm of its true place with SMALL-SKIN; three's attached bind on the same flight must miss by more than 0.5 mm (the
//    mutant: the gate sees the defect it guards). Between draws the bind inverse is three's own, and applyBoneTransform (the CPU's
//    read of the skin: soleAt, the bounding sphere) gives the true place.
//
// Run: node tools/_smallskin_check.js   (contract: one final `GATE SMALLSKIN: PASS|FAIL`)
'use strict';
const fs = require('fs'), path = require('path');
let fails = 0, checks = 0;
const yes = (c, m) => { checks++; if (c) console.log('  ok   ' + m); else { fails++; console.log('  FAIL ' + m); } };
const ROOT = path.join(__dirname, '..');
const cc = fs.readFileSync(path.join(ROOT, 'tools', '_cage_char.js'), 'utf8');
const ed = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'editor.js'), 'utf8');

console.log('1. the source');
yes(/sm\.bind\(skeleton, new THREE\.Matrix4\(\)\);\s*return sm;\s*\}\);\s*smallSkin\(skeleton, meshes, t\.root\);/.test(cc), 'every character instance is skinned small (crew, passengers: one build)');
yes(/sm\.onBeforeRender = function \(\) \{ on\(\);/.test(cc) && /sm\.onAfterRender = function \(\) \{ off\(\);/.test(cc), 'the picture\'s draw swaps the bind inverse in and back');
yes(/sm\.onBeforeShadow = function \(\) \{ on\(\);/.test(cc) && /sm\.onAfterShadow = function \(\) \{ off\(\);/.test(cc), 'so do the shadows\' draws');
yes(/CAGE_CHAR\.smallSkinMesh\(sm, o\.userData\.smallSkinRoot\)/.test(ed), 'the editor\'s highlight copy draws with the same');
yes(/dispose, smallSkinMesh,/.test(cc), 'the module hands smallSkinMesh out');

console.log('2. the flight (node: the real smallSkin, the GPU\'s float32)');
global.THREE = require(path.join(ROOT, 'vendor', 'three.min.js'));
const T = THREE;
const i0 = cc.indexOf('const _ssRi = new THREE.Matrix4()'), i1 = cc.indexOf('\n}\n', cc.indexOf('function smallSkin(skeleton, meshes, root) {'));
yes(i0 > 0 && i1 > i0, 'smallSkin found in _cage_char.js');
const { smallSkin } = new Function('THREE', cc.slice(i0, i1 + 2) + '\nreturn { smallSkin, smallSkinMesh };')(T);
const f = Math.fround;
const f32 = m => m.elements.map(f);                                        // a matrix as the GPU holds it
const mul = (A, v) => [0, 1, 2, 3].map(r => f(f(f(f(A[r] * v[0]) + f(A[4 + r] * v[1])) + f(A[8 + r] * v[2])) + f(A[12 + r] * v[3])));
function rig() {   // root -> hips -> spine -> head, the mesh under the root (the character's tree), one face vertex on the head
  const root = new T.Group(), b0 = new T.Bone(), b1 = new T.Bone(), b2 = new T.Bone();
  b0.position.set(0, 0.5, 0); b1.position.set(0, 0.4, 0.05); b2.position.set(0, 0.3, 0.02); b1.rotation.x = 0.2; b2.rotation.y = 0.3;
  root.add(b0); b0.add(b1); b1.add(b2);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([0.05, 1.32, 0.11]), 3));
  g.setAttribute('skinIndex', new T.BufferAttribute(new Uint16Array([2, 0, 0, 0]), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(new Float32Array([1, 0, 0, 0]), 4));
  const sm = new T.SkinnedMesh(g, new T.MeshBasicMaterial()); root.add(sm);
  root.updateMatrixWorld(true);
  const sk = new T.Skeleton([b0, b1, b2]); sk.calculateInverses(); sm.bind(sk, new T.Matrix4());
  return { root, sm, sk, bones: [b0, b1, b2] };
}
function fly(small, km) {   // km: the distance from the origin (the flight's x and z keep their 10:7 share)
  const R = rig(); if (small) smallSkin(R.sk, [R.sm], R.root);
  const p0 = new T.Vector3(0.05, 1.32, 0.11); let worst = 0, cpu = 0, restored = 0;
  for (let k = 0; k < 120; k++) {
    R.root.position.set(km * 819.2 + k * 2.03, 300 + k * 0.011, km * 573.4 - k * 1.37); R.root.rotation.set(0.05, 0.3 + k * 1e-3, 0.02);
    R.bones[2].rotation.y = 0.3 + 0.01 * Math.sin(k * 0.3);                        // the head turns a little
    R.root.updateMatrixWorld(true);
    R.sk.update();                                                                  // the renderer's per-frame skeleton update
    R.sm.onBeforeRender(null, null, null, null, null, null);                        // the draw: what the GPU is sent
    const BI = f32(R.sm.bindMatrixInverse), BD = f32(R.sm.bindMatrix), BM = Array.from(R.sk.boneMatrices.slice(32, 48)).map(f);
    const gpu = mul(BI, mul(BM, mul(BD, [f(p0.x), f(p0.y), f(p0.z), 1])));
    R.sm.onAfterRender(null, null, null, null, null, null);
    const truth = p0.clone();   // the vertex in the mesh's frame, posed exactly (double): bindMatrixInverse(three's) x bone x inverse bind x p
    const ex = new T.Matrix4().copy(R.sm.matrixWorld).invert().multiply(R.bones[2].matrixWorld).multiply(R.sk.boneInverses[2]);
    truth.applyMatrix4(ex);
    worst = Math.max(worst, Math.hypot(gpu[0] - truth.x, gpu[1] - truth.y, gpu[2] - truth.z));
    // between draws: three's own bind inverse, and the CPU's read of the skin gives the true place
    restored = Math.max(restored, R.sm.bindMatrixInverse.clone().multiply(R.sm.matrixWorld).elements.reduce((s, v, i) => s + Math.abs(v - (i % 5 === 0 ? 1 : 0)), 0));
    const v = new T.Vector3(); v.fromBufferAttribute(R.sm.geometry.attributes.position, 0); R.sm.applyBoneTransform(0, v);
    cpu = Math.max(cpu, v.distanceTo(truth));
  }
  return { worst, cpu, restored };
}
const N = fly(true, 10), O = fly(false, 10), N6 = fly(true, 6), O6 = fly(false, 6);   // (10 km: 8192, 5734 m; 6 km: 4915, 3440 m)
console.log('  at 10 km, 2 m a frame: SMALL-SKIN ' + (N.worst * 1000).toFixed(3) + ' mm; three\'s attached bind ' + (O.worst * 1000).toFixed(3) + ' mm (a face 0.8 m away at 5K: ' + (O.worst * 1000 * 5120 / (100 * Math.PI / 180) / 800).toFixed(1) + ' px)');
yes(N.worst < 5e-5, 'SMALL-SKIN: the face within 0.05 mm of its place (' + (N.worst * 1000).toFixed(3) + ' mm)');
yes(O.worst > 5e-4, 'the mutant: three\'s attached bind misses by more than 0.5 mm (' + (O.worst * 1000).toFixed(3) + ' mm) - the gate sees the defect it guards');
console.log('  at 6 km: SMALL-SKIN ' + (N6.worst * 1000).toFixed(3) + ' mm; three\'s attached bind ' + (O6.worst * 1000).toFixed(3) + ' mm');
yes(N6.worst < 5e-5 && O6.worst > 2.5e-4, 'at 6 km too: red to green - the old bind over 0.25 mm (' + (O6.worst * 1000).toFixed(3) + '), SMALL-SKIN under 0.05 mm (' + (N6.worst * 1000).toFixed(3) + ')');
yes(N.restored < 1e-9, 'between draws the bind inverse is three\'s own (inverse(matrixWorld))');
yes(N.cpu < 1e-6, 'the CPU\'s read of the skin (applyBoneTransform) gives the true place (' + N.cpu.toExponential(1) + ' m)');

console.log('  ' + (checks - fails) + '/' + checks + ' rows');
console.log('GATE SMALLSKIN: ' + (fails ? 'FAIL' : 'PASS'));
