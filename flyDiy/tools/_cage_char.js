// CAGE CHAR — rigged characters for the crew layer (G204).
//
// A Mixamo character is a skinned mesh over a 65-joint rig. The crew layer
// (_cage_crew.js) seats it and lays its hands and feet on the controls with
// an analytic two-bone IK that runs on a SOLVER CHAIN: nineteen of the
// character's OWN joints (CHAIN below, by their Mixamo names - Hips to the
// feet), at the positions its own reference pose puts them (G3700: nothing
// else - no stand-in body, no borrowed proportions). `dress` copies each
// solved joint's world orientation onto the same-named Mixamo joint; every
// joint off the chain (Spine2, fingers, toes, the head top) rides rigidly
// with its nearest chain ancestor. The mesh follows through GPU skinning.
//
// Conventions that meet here:
//   CHAIN  rest = identity everywhere, standing, arms hanging, +x the pilot's
//          left, +y up, +z forward; a limb bone's local -y runs down the
//          segment; a HAND's +x is the grip axis (thumb side), -y the fingers,
//          +-z the palm (gripQuat in _cage_crew.js).
//   Mixamo rest = T-pose (or A-pose) facing +z, left = +x, in centimetres
//          under an armature root that scales to metres and turns y up. A
//          hand's bone axis runs to the fingers, palm faces the body, thumb
//          forward (+z world) when the arm is brought down to hang.
// The REFERENCE POSE is the rig's rest with each upper arm rotated by the
// shortest arc onto straight down — that pose IS the chain's identity, so
// the transfer is: joint.worldQ = chainJoint.worldQ * C * joint.refWorldQ, with C
// the identity except on hands, where a fixed 90 deg about the hand's own
// length turns "palm to the body" into "palm across the grip".
//
// Loads AFTER 52_char_codec.js (CHAR_REG, decodeChar) and the character
// manifests, BEFORE _cage_crew.js. Node-free: THREE scenery only.
'use strict';
(() => {
const D2R = Math.PI / 180;
const REG = () => (typeof CHAR_REG !== 'undefined' ? CHAR_REG
                   : (window.CHAR_REG || { chars: {}, order: [] }));

// THE SOLVER CHAIN: Mixamo joint (base name; the "mixamorig:" prefix is
// stripped) -> its chain parent. Spine2 is not on it (the shoulders hang off
// Spine1 and Spine2 rides along), so the parent is the chain's, not always
// the rig's. The order is the build order: every parent before its child.
const CHAIN_PARENT = {
  Hips: null, Spine: 'Hips', Spine1: 'Spine', Neck: 'Spine1', Head: 'Neck',
  LeftShoulder: 'Spine1', LeftArm: 'LeftShoulder', LeftForeArm: 'LeftArm',
  LeftHand: 'LeftForeArm', RightShoulder: 'Spine1', RightArm: 'RightShoulder',
  RightForeArm: 'RightArm', RightHand: 'RightForeArm',
  LeftUpLeg: 'Hips', LeftLeg: 'LeftUpLeg', LeftFoot: 'LeftLeg',
  RightUpLeg: 'Hips', RightLeg: 'RightUpLeg', RightFoot: 'RightLeg',
};
const CHAIN = Object.keys(CHAIN_PARENT);
const HAND_C = new THREE.Quaternion().setFromAxisAngle(
  new THREE.Vector3(0, 1, 0), Math.PI / 2);
const base = n => n.replace(/^.*:/, '');

// ---- the node tree, verbatim from the manifest ---------------------------
// joints become THREE.Bone (a Skeleton wants them), everything else Object3D.
// LOOKS-ROUND2 (the user, 4 Nov: "a figure that tends to be much bigger than the other, and I think it is this remy guy"):
// Remy.fbx is modelled at 3.69 m where the five others stand 1.73-1.78 m. Brought to 1.75 m at the armature, so the rig, the
// solver chain and the skin (bone world x inverse bind) all follow; GATE CHARS holds every crew body's stature.
const BODY_K = { remy: 1.75 / 3.687 };
function buildTree(c) {
  const isJoint = new Set(c.joints);
  const objs = c.nodes.map((n, i) => {
    const o = isJoint.has(i) ? new THREE.Bone() : new THREE.Object3D();
    o.name = n.n;
    o.position.fromArray(n.t);
    o.quaternion.fromArray(n.r);
    o.scale.fromArray(n.s);
    return o;
  });
  if (BODY_K[c.key]) for (const i of c.scene) objs[i].scale.multiplyScalar(BODY_K[c.key]);
  c.nodes.forEach((n, i) => { if (n.p >= 0) objs[n.p].add(objs[i]); });
  const root = new THREE.Group();
  root.name = 'char:' + c.key;
  for (const i of c.scene) root.add(objs[i]);
  const byBase = {};
  objs.forEach(o => { byBase[base(o.name)] = o; });
  root.updateMatrixWorld(true);
  return { root, objs, byBase };
}

// bring an upper arm from its rest (T/A-pose) onto straight down: the
// shortest arc, applied in the tree's own frame; children inherit
function hangArm(t, side) {
  const arm = t.byBase[side + 'Arm'], fore = t.byBase[side + 'ForeArm'];
  if (!arm || !fore) return;
  const a = arm.getWorldPosition(new THREE.Vector3());
  const f = fore.getWorldPosition(new THREE.Vector3());
  const dir = f.sub(a).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(dir, new THREE.Vector3(0, -1, 0));
  const w = arm.getWorldQuaternion(new THREE.Quaternion());
  const pw = arm.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
  arm.quaternion.copy(pw.multiply(q.multiply(w)));
  t.root.updateMatrixWorld(true);
}

// ---- THE RIG: what the crew layer needs to build the solver chain ---------
// Computed from the manifest alone (no bin, no textures), so the chain's
// proportions are right from the first build even while the mesh is still on
// the wire. Cached per key.
const RIGS = {};
function rig(key) {
  if (RIGS[key]) return RIGS[key];
  const c = REG().chars[key];
  if (!c) return null;
  const t = buildTree(c);
  // the T-POSE world quaternions, before the arms come down: the frame the
  // finger curl axes are known in (fingers along +-x, palms down, so a
  // finger flexes about world z and a thumb about world x)
  const restQ = t.objs.map(o => o.getWorldQuaternion(new THREE.Quaternion()));
  const restLocal = t.objs.map(o => o.quaternion.clone());
  const curl = [];
  t.objs.forEach((o, i) => {
    const m = /^(Left|Right)Hand(Thumb|Index|Middle|Ring|Pinky)([123])$/.exec(base(o.name));
    if (!m) return;
    const k = +m[3] - 1, thumb = m[2] === 'Thumb';
    // degrees of flexion at a CLOSED fist, per phalanx
    const ang = (thumb ? [10, 35, 40] : [70, 90, 60])[k] * D2R;
    const sign = thumb ? 1 : (m[1] === 'Left' ? -1 : 1);
    const axisW = thumb ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
    const axis = axisW.applyQuaternion(restQ[i].clone().invert()).normalize();
    curl.push({ i, axis, ang: ang * sign, left: m[1] === 'Left' });   // G2797: which hand
  });
  hangArm(t, 'Left'); hangArm(t, 'Right');
  const wp = {};
  for (const k of CHAIN) {
    const o = t.byBase[k];
    if (!o) throw new Error('char ' + key + ': no joint ' + k);
    wp[k] = o.getWorldPosition(new THREE.Vector3());
  }
  const bones = CHAIN.map(k => {
    const p = CHAIN_PARENT[k];
    const d = p ? wp[k].clone().sub(wp[p]) : new THREE.Vector3();
    return [k, p, [+d.x.toFixed(4), +d.y.toFixed(4), +d.z.toFixed(4)]];
  });
  // standing height: the highest joint (HeadTop_End) over the lowest (a toe)
  let yMin = Infinity, yMax = -Infinity;
  t.objs.forEach(o => { const y = o.getWorldPosition(new THREE.Vector3()).y;
    if (y < yMin) yMin = y; if (y > yMax) yMax = y; });
  // the reference world quaternion of EVERY node, in the tree's frame
  const refQ = t.objs.map(o => o.getWorldQuaternion(new THREE.Quaternion()));
  // THE EYES, off the character's own head (G3700): the rig carries no eye
  // joints, so the eye point is read off the Head -> HeadTop_End span, `hl`:
  // half of it up from the Head joint and a third of it forward - the eyes'
  // place in a head, in the Head joint's frame (the chain's rest, +z ahead)
  const top = t.byBase.HeadTop_End;
  const hl = top ? top.getWorldPosition(new THREE.Vector3()).y - wp.Head.y : 0;
  return (RIGS[key] = { key, bones, height: yMax - yMin,
    hipsOff: wp.Hips.clone(),                 // Hips in the tree's frame
    hipDrop: wp.Hips.y - wp.LeftUpLeg.y,      // pelvis centre above hip joints
    eye: hl > 0.05 ? [0, 0.5 * hl, hl / 3] : null,
    crown: hl > 0.05 ? hl : null,             // the head top over the Head joint
    refQ, restLocal, curl,
    byBase: (() => { const m = {}; t.objs.forEach((o, i) => { m[base(o.name)] = i; }); return m; })() });
}

// ---- LOAD: the bin through the page's one fetch ---------------------------
const DEC = {}, LOADING = {}, FAILED = {};
function ready(key) { return DEC[key] || null; }
// A FAILED FETCH IS NOT REMEMBERED (G210.1: the user picked a Mixamo figure
// and got the old stand-in back). The first cut cached the
// failed promise for the page's life, and ASSET_FETCH caches a rejection by
// URL on purpose — so one dropped connection while a mixed crew pulled
// 300 MB of textures (the dev servers drop connections under load) left
// that seat without its character until a reload. Now a failure is forgotten,
// the next build tries again, and the retry goes round ASSET_FETCH's cached
// rejection with a fresh fetch. Both go through assets.js, which gunzips the
// `.gz.bin` transport (G930): a plain fetch() here would hand the codec gzip.
function fetchBytes(url, plain) {
  if (!plain && typeof window.ASSET_FETCH === 'function') return window.ASSET_FETCH(url);
  if (typeof window.ASSET_FETCH_FRESH === 'function') return window.ASSET_FETCH_FRESH(url);
  return Promise.reject(new Error(url + ': no ASSET_FETCH here'));
}
function load(key) {
  if (DEC[key]) return Promise.resolve(DEC[key]);
  const c = REG().chars[key];
  if (!c) return Promise.resolve(null);
  if (LOADING[key]) return LOADING[key];
  return (LOADING[key] = fetchBytes(c.bin, !!FAILED[key])
    .then(buf => { FAILED[key] = 0; return (DEC[key] = decodeChar(c, buf)); })
    .catch(e => {
      console.warn('char ' + key + ' failed to load (will retry on the next build):',
                   e && e.message);
      FAILED[key] = (FAILED[key] | 0) + 1;
      return null;
    })
    .finally(() => { if (!DEC[key]) delete LOADING[key]; }));
}

// ---- textures + materials -------------------------------------------------
const TEX = {};
function texture(c, id, srgb) {
  const k = c.key + '/' + id + (srgb ? '/s' : '/l');
  if (TEX[k]) return TEX[k];
  const uri = c.texs[id];
  if (!uri) return null;
  // G903: a FLAT map ships as its constant [r, g, b] - the shared 1x1 (src/viewer/assets.js TEX_FLAT)
  if (Array.isArray(uri)) return (TEX[k] = TEX_FLAT(uri, srgb ? THREE.SRGBColorSpace : ''));
  const img = new Image();
  const t = new THREE.Texture(img);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.flipY = false;                            // glTF uv origin is top-left
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  const ok = () => { t.needsUpdate = true; if (window.CHAR_TEX_LANDED) window.CHAR_TEX_LANDED(c.key); };
  img.onload = ok;
  if (window.BOOT) window.BOOT.img(img, 'crewTex');   // the loading screen waits for the maps
  img.src = uri;
  return (TEX[k] = t);
}
// THE TEXTURE BUDGET (AS6, G936; tools/char_tex_budget.js, src/chars/chars_ktx2.js). Where the table has a row for this
// material cut from the very maps this manifest names (a character re-baked from its GLB has other names: the old path)
// and the page can take KTX2 (KTX2.off('chars') is null - ?ktx2=0 and the rest of ktx2.js's reasons), the material reads
// the BUDGET SET: a 1024^2 diffuse and a 1024^2 normal, each transcoded in the workers (src/viewer/ktx2.js) into the
// GPU's own compressed format - BC7 on a desktop, a sixteenth of the 2048 RGBA8 map with its mips - and the texture
// handed out now upgraded IN PLACE when it lands (props.js's twins' way). The Glossiness map rides in the normal's
// alpha (gloss: 1), the flat specular is a constant (spec), a flat normal is no map at all (nrmConst). A file that fails
// loads its 2048 map into the same texture: the old path, late. Otherwise - and always with ?ktx2=0 - texture() below
// runs as it did before, byte for byte.
function budget(c, mi) {
  if (typeof CHAR_KTX2 !== 'function' || typeof KTX2 === 'undefined' || typeof ASSET_FETCH !== 'function') return null;
  const r = CHAR_KTX2(c.key), m = c.mats[mi], b = r && r.mats[mi];
  if (!b || !m) return null;
  // G939.1: by VALUE - since AS0b (G903) an entry may be a flat map's constant [r, g, b], a new array on each side
  for (const k of ['map', 'nrm', 'mr', 'spec']) if (JSON.stringify(m[k] ? c.texs[m[k]] : undefined) !== JSON.stringify(b.src[k])) return null;   // stale
  if (KTX2.off('chars')) return null;
  return b;
}
function budgetTexture(c, url, srgb, fallbackId, onLand) {
  const k = url + (srgb ? '/s' : '/l');
  // a second material on a file already asked for: its onLand now if the file has landed, else with the first's
  if (TEX[k]) { const u = TEX[k].userData; if (onLand) { if (u.landed !== undefined) onLand(u.landed); else u.onLand.push(onLand); } return TEX[k]; }
  const t = new THREE.Texture();
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.flipY = false;                            // the planes' rows are the maps' rows, top first (glTF uv)
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.userData.onLand = onLand ? [onLand] : [];
  const B = window.BOOT;
  if (B && B.expect) B.expect('crewTex', 1);       // the loading screen waits for it, as for an image
  const land = ktx => { t.userData.landed = ktx; for (const f of t.userData.onLand) f(ktx); if (window.CHAR_TEX_LANDED) window.CHAR_TEX_LANDED(c.key); };
  KTX2.load(url, 'chars').then(r => {
    t.isCompressedTexture = true;
    t.mipmaps = r.mipmaps; t.image = { width: r.width, height: r.height };
    t.format = r.format; t.type = r.type;
    t.generateMipmaps = false;
    t.minFilter = r.mipmaps.length > 1 ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
    t.userData.ktx2 = url;
    t.needsUpdate = true;
    if (B && B.landed) B.landed('crewTex', true);
    land(true);
  }, () => {
    if (KTX2._stats) KTX2._stats.fallbacks++;
    const img = new Image();
    t.image = img;
    img.onload = () => { t.needsUpdate = true; land(false); };
    if (B) B.img(img, 'crewTex');
    img.src = c.texs[fallbackId];
    if (B && B.landed) B.landed('crewTex', true);
  });
  return (TEX[k] = t);
}
// THE GLOSS IN N.a, READ (the user's A/B, off by default - HANDOVER G936): the page has never read the Glossiness map
// (G204: roughness is the scalar 0.62), so reading it is a LOOK CHANGE, not a re-encode. ?chargloss=1 (or localStorage
// flydiy.chargloss = '1') makes a material whose normal carries its gloss take roughness = 1 - N.a, once that plane has
// landed (a fallback 2048 normal has an opaque alpha: uGloss stays 0 there).
const CHAR_GLOSS = (() => {
  try {
    if (/[?&]chargloss=1(?:&|$)/.test((typeof location !== 'undefined' && location.search) || '')) return true;
    return localStorage.getItem('flydiy.chargloss') === '1';
  } catch (e) { return false; }
})();
function glossHook(mat, u) {
  const prev = mat.onBeforeCompile;
  mat.userData.charGloss = u;
  mat.onBeforeCompile = function (sh, r) {
    if (prev) prev.call(this, sh, r);
    sh.uniforms.uGloss = this.userData.charGloss;
    sh.fragmentShader = 'uniform float uGloss;\n' + sh.fragmentShader.replace('#include <roughnessmap_fragment>',
      '#include <roughnessmap_fragment>\n#ifdef USE_NORMALMAP_TANGENTSPACE\n  roughnessFactor = mix(roughnessFactor, 1.0 - texture2D(normalMap, vNormalMapUv).a, uGloss);\n#endif');
  };
  mat.needsUpdate = true;
}
const MATS = {};
function material(c, mi) {
  const k = c.key + '/' + mi;
  if (MATS[k]) return MATS[k];
  const m = c.mats[mi] || {};
  const bud = budget(c, mi);
  // Mixamo's "nonPBR" set is diffuse + normal + spec/gloss; the gloss map is
  // NOT a roughness map (it is its inverse), so roughness stays a scalar.
  const o = {
    color: new THREE.Color(m.col ? m.col[0] : 1, m.col ? m.col[1] : 1, m.col ? m.col[2] : 1),
    roughness: 0.62, metalness: 0,
    side: m.ds ? THREE.DoubleSide : THREE.FrontSide,
  };
  const gu = { value: 0 };                    // uGloss: 1 once the normal carrying this material's gloss has landed
  // TWIN-OTTER PERF (24 Dec 2026; the user: "do we still pay anything for [the passengers] in the lab?"): THE PHONE'S TEST
  // FLIGHT NEVER DRAWS A FIGURE (app.js phoneOutsideOnly, WS-391: the people and their materials leave the flown model,
  // ?phonecrew=1 keeps them), yet its design build still dressed every seat and asked for each figure's maps: on the user's
  // Twin Otter 7.4 MB of KTX2 for three figures, transcoded in the workers while the loading screen waited for them
  // ('crewTex'). There the material takes no maps: the colour alone, never seen. The MESH still loads and dresses as before
  // - the dressed feet and hands shape a body tank (G1985) and the seat masses are the rows' - so the aeroplane that flies
  // is the same one. ?phonecrew=1 (the figures drawn) or ?crewtex=1 (the A/B arm) keep the maps.
  const bare = !!(window.PROFILE && window.PROFILE.flight) && !/[?&](phonecrew|crewtex)=1(&|$)/.test((window.location && window.location.search) || '');
  if (bare) { /* (no maps: see above) */ }
  else if (bud) {
    if (bud.map) o.map = budgetTexture(c, bud.map, true, m.map);
    if (bud.nrm) o.normalMap = budgetTexture(c, bud.nrm, false, m.nrm, ktx => { if (bud.gloss) gu.value = ktx ? 1 : 0; });
  } else {
    if (m.map) o.map = texture(c, m.map, true);
    if (m.nrm) o.normalMap = texture(c, m.nrm, false);
  }
  // BLEND IS A CUTOUT, NOT A TRANSPARENT (G205.1, the user: 'sometimes it is
  // drawn behind the glass, sometimes in front depending on the angle').
  // three sorts transparents by OBJECT position, and a skinned mesh's
  // position is its armature origin — a metre under the floor — so hair
  // (and Ch01's whole BLEND-flagged body) sorted against the canopy glass
  // by a point that is nowhere near the head, and won or lost with the
  // camera. Drawn opaque with an alpha test they depth-test like the rest of
  // the body, and the glass, drawn after, composes over them correctly.
  // (G204.2's depthWrite fix — back faces through the face — is subsumed.)
  if (m.blend === 'BLEND' || m.blend === 'MASK') o.alphaTest = 0.5;
  const mat = new THREE.MeshStandardMaterial(o);
  mat.userData.progOwner = 'aircraft / characters / body and clothes';
  mat.name = 'char:' + c.key + ':' + (m.name || mi);
  mat.userData.charSkin = 1;                 // the editor's passes leave it be
  // WHICH PERSON AND WHICH OF THEIR MATERIALS (G210.2): the join carries
  // these two across so the flown aeroplane rebuilds the person from this
  // same factory — the contract AEROSKIN's `fin` and the vessels' `ves`
  // already have. Without it a character flew as a bare colour.
  mat.userData.charKey = c.key;
  mat.userData.charMat = mi;
  // A PERSON SITS IN THE CABIN (G206.1): the same darkness the liners and
  // the seats take, through AEROSKIN's small hook for materials that are not
  // its own. aeroskin.js loads after tools/* in the bundle, and this runs at
  // build time, so it is there; a page without it keeps a lit crew.
  if (typeof window !== 'undefined' && window.AEROSKIN &&
      window.AEROSKIN.aeroCabinHook)
    window.AEROSKIN.aeroCabinHook(THREE, mat, 1);
  if (bud) {
    mat.userData.charBudget = 1;               // the census's and the gate's mark (tools/_framecost_check.js crew line)
    if (bud.gloss && CHAR_GLOSS) glossHook(mat, gu);
  }
  return (MATS[k] = mat);
}

// ---- INSTANCE: a posable copy of the character ---------------------------
// Geometry buffers are shared across instances (two pilots = one upload);
// the tree, skeleton and skinned meshes are per instance.
const GEOS = {};
function geometries(c, dec) {
  if (GEOS[c.key]) return GEOS[c.key];
  return (GEOS[c.key] = dec.meshes.map(m => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(m.nrm, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(m.uv, 2));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(Array.from(m.jt), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(m.wt, 4));
    g.setIndex(new THREE.BufferAttribute(m.idx, 1));
    g.computeBoundingSphere();
    return g;
  }));
}
function instance(key) {
  const c = REG().chars[key], dec = DEC[key];
  if (!c || !dec) return null;
  const t = buildTree(c);
  const bones = c.joints.map(i => t.objs[i]);
  const inv = [];
  for (let i = 0; i < bones.length; i++)
    inv.push(new THREE.Matrix4().fromArray(dec.ibm, 16 * i));
  const skeleton = new THREE.Skeleton(bones, inv);
  const geos = geometries(c, dec);
  const meshes = dec.meshes.map((m, i) => {
    const sm = new THREE.SkinnedMesh(geos[i], material(c, m.mat));
    sm.name = 'char:' + c.key + ':' + m.name;
    sm.frustumCulled = false;                 // the sphere is the rest pose's
    // NOT PICKED ITSELF (G204.2; G3700): its attributes are the BIND pose
    // (a T-pose under the floor, 'the 4 little dots at the bottom'), and a
    // skinned raycast would skin every vertex on every hover. The posed body
    // (pickBody below) takes the clicks and the crew clearance; the
    // highlight draws this mesh's own skinned copy (editor.js).
    sm.raycast = () => {};
    const node = t.objs[m.node];
    node.add(sm);
    // BIND WITH THE IDENTITY, NOT THE NODE'S WORLD MATRIX. glTF: 'the
    // transform of the skinned mesh node MUST be ignored' — the vertices
    // are in scene space (Blender writes them so; radius ~1 m, not 100 cm)
    // and the inverse bind matrices already carry the armature's 0.01 x90deg.
    // Binding with matrixWorld (= the armature) applied that transform
    // twice: the body shrank to a centimetre and its faces streaked to the
    // armature origin under the floor (the user's 'distorted polygons').
    sm.bind(skeleton, new THREE.Matrix4());
    return sm;
  });
  smallSkin(skeleton, meshes, t.root);   // SMALL-SKIN (b04): below
  return { key, c, tree: t, skeleton, meshes, rig: rig(key) };
}

// ---- SMALL-SKIN (b04, A0 26 Dec - the user's demo to a real pilot: "the co-pilot's face jitters, worse with flight time") ----
// Three's attached bind sends the GPU each bone as bone.matrixWorld x its inverse bind and the mesh's inverse WORLD matrix, and the
// shader cancels the two in float32: the error grows with the distance from the world's origin - a face 0.8 m from the eye at 5K moves
// about 1 px a frame near home, 5 px at 6 km, 8 px at 10 km (flying away from home: worse with flight time). The bones go up composed
// on the CPU in double relative to the character's ROOT (small numbers), and around each GPU draw of a mesh (the picture's and the
// shadows') its bind inverse is its place in that root (inverse(matrixWorld) x root.matrixWorld, double): the same product, no big
// number on the GPU. Between the draws the bind inverse is three's own (inverse(matrixWorld)), so every CPU reader of the skin -
// applyBoneTransform (soleAt, the bounding sphere), pickBody, _cage_join - reads bone.matrixWorld with it as before.
const _ssRi = new THREE.Matrix4(), _ssM = new THREE.Matrix4();
function smallSkinMesh(sm, root) {
  if (sm.userData.smallSkinRoot) return;
  sm.userData.smallSkinRoot = root;
  const keep = new THREE.Matrix4();
  const on = () => { keep.copy(sm.bindMatrixInverse); sm.bindMatrixInverse.copy(sm.matrixWorld).invert().multiply(root.matrixWorld); };
  const off = () => { sm.bindMatrixInverse.copy(keep); };
  const b0 = sm.onBeforeRender, a0 = sm.onAfterRender, b1 = sm.onBeforeShadow, a1 = sm.onAfterShadow;
  sm.onBeforeRender = function () { on(); return b0.apply(this, arguments); };
  sm.onAfterRender = function () { off(); return a0.apply(this, arguments); };
  sm.onBeforeShadow = function () { on(); return b1.apply(this, arguments); };
  sm.onAfterShadow = function () { off(); return a1.apply(this, arguments); };
}
function smallSkin(skeleton, meshes, root) {
  skeleton.update = function () {   // three's Skeleton.update, relative to the root (a missing bone: the root itself)
    const B = this.bones, I = this.boneInverses, M = this.boneMatrices;
    _ssRi.copy(root.matrixWorld).invert();
    for (let i = 0; i < B.length; i++) { _ssM.multiplyMatrices(_ssRi, B[i] ? B[i].matrixWorld : root.matrixWorld).multiply(I[i]); _ssM.toArray(M, i * 16); }
    if (this.boneTexture) this.boneTexture.needsUpdate = true;
  };
  for (const sm of meshes) smallSkinMesh(sm, root);
}

// ---- DRESS: the solved crew skeleton -> the character's joints ------------
// `dum` is _cage_crew.js's { fig, bones }; the instance root is parented under
// fig (which carries the stature scale and no rotation) with the Hips on the
// fig origin. Orientations are transferred in the FIG's frame, so a rotated
// mount (the game's sit transform) is a no-op here as it is for the IK.
const _fq = new THREE.Quaternion(), _q = new THREE.Quaternion(),
      _p = new THREE.Quaternion();
function dress(inst, dum, opts) {
  const { tree: t, rig: R } = inst;
  opts = opts || {};
  if (t.root.parent !== dum.fig) {
    dum.fig.add(t.root);
    t.root.position.copy(R.hipsOff).negate();
  }
  // WHOSE ORIENTATIONS (live crew): `opts.from` is a skeleton with the same
  // bones in the same fig frame to READ from — the flown pilot's solver twin,
  // which lives in an orthonormal frame where the aeroplane's drawn group is
  // sheared (app.js buildPeople), so the world quaternions decomposed here
  // are exact. The tree stays under `dum.fig`, where it is drawn.
  const src = opts.from || dum;
  src.fig.updateWorldMatrix(true, false);
  src.fig.getWorldQuaternion(_fq).invert();
  // chain joint world -> fig frame, once per chain joint
  const rigQ = {};
  for (const k of CHAIN) {
    const b = src.bones[k];
    if (!b) continue;
    rigQ[k] = _fq.clone().multiply(b.getWorldQuaternion(new THREE.Quaternion()));
  }
  // depth-first from the tree root: each node takes its nearest mapped
  // ancestor's delta; parent world quaternions accumulate in the fig frame
  const visit = (o, parentQ, delta) => {
    const i = t.objs.indexOf(o);
    let d = delta;
    if (i >= 0) {
      const nm = base(o.name);
      if (rigQ[nm]) {
        d = rigQ[nm].clone();
        if (nm === 'LeftHand' || nm === 'RightHand') d.multiply(HAND_C);
      }
      if (d) {
        // target world (fig frame) = delta * refQ; local = parent^-1 * target
        _q.copy(d).multiply(R.refQ[i]);
        o.quaternion.copy(_p.copy(parentQ).invert().multiply(_q));
      }
    }
    _q.copy(parentQ).multiply(o.quaternion);
    const myQ = _q.clone();
    for (const ch of o.children) if (!ch.isSkinnedMesh) visit(ch, myQ, d);
  };
  visit(t.root, new THREE.Quaternion(), null);
  // THE FIST (G205, the user: 'close the fist halfway'): every phalanx flexes
  // about its own curl axis by its share of a closed fist times `fist`; the
  // next phalanx is a child, so the chain closes on itself for free.
  const fist = opts.fist == null ? 0.5 : opts.fist;
  // G2797: a hand of its own when asked (`fistL` / `fistR`), else the one fist
  const fL = opts.fistL == null ? fist : opts.fistL, fR = opts.fistR == null ? fist : opts.fistR;
  for (const cu of R.curl) {
    const o = t.objs[cu.i];
    o.quaternion.copy(R.restLocal[cu.i])
      .multiply(_q.setFromAxisAngle(cu.axis, cu.ang * (cu.left ? fL : fR)));
  }
  t.root.updateMatrixWorld(true);
  // the POSED locals: what the animator moves around (G205)
  inst.baseQ = t.objs.map(o => o.quaternion.clone());
  // THE HANDS ARE PINNED (G282, the user: "constrain the wrist position,
  // not have it move at all"): where each fist closed and how each upper
  // arm stood, in world, for animStep's 'head' mode to hold the hands
  // there while the spine breathes under them
  inst.pin = {};
  for (const S of ['Left', 'Right']) {
    const arm = t.byBase[S + 'Arm'];
    const fp = arm ? fistAt(inst, S[0]) : null;
    if (fp) inst.pin[S] = { p: fp.clone(), q: arm.getWorldQuaternion(new THREE.Quaternion()) };
  }
}

// WHERE THE FIST CLOSES (G279): the world centroid of the four fingers'
// middle phalanges — the hollow a grip sits in once the fingers curl. The
// crew layer aims its grips at THIS, not at the wrist: the rig's hand is
// its own length, offset from the skeleton's wrist by its own arm's proportions,
// and the two differed by 5 cm along the stick on one hand and by nothing
// on the other. Read after dress().
const _fp = new THREE.Vector3();
function fistAt(inst, side, out) {
  const t = inst.tree, S = side === 'L' ? 'Left' : 'Right';
  out = out || new THREE.Vector3();
  out.set(0, 0, 0);
  let n = 0;
  for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) {
    const o = t.byBase[S + 'Hand' + f + '2'];
    if (!o) continue;
    out.add(o.getWorldPosition(_fp)); n++;
  }
  return n ? out.multiplyScalar(1 / n) : null;
}

// THE HOLLOW OF THE HAND (G3700 HANDS, the user: "a better grip on the yoke
// and throttle, something real clean"): fistAt is where the middle phalanges
// gather, which on a hand closed ROUND a grip lies on the far side of it - so
// aiming that point at the grip's axis drove the fingers through the grip.
// The axis a curled hand wraps is the centre of the circle each finger's
// bone line draws: knuckle (1), middle joint (2), tip (4, else 3). Returns
// that centre (mean over the fingers that are curled, in world) and the
// circle's mean radius (bone line, m), or null when fewer than two fingers
// are curled enough to tell (radius over 8 cm).
const _ha = new THREE.Vector3(), _hb = new THREE.Vector3(), _hc = new THREE.Vector3(),
      _hn = new THREE.Vector3(), _hx = new THREE.Vector3(), _hy = new THREE.Vector3();
function hollowAt(inst, side, out) {
  const t = inst.tree, S = side === 'L' ? 'Left' : 'Right';
  out = out || new THREE.Vector3();
  out.set(0, 0, 0);
  let n = 0, rs = 0;
  for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) {
    const o1 = t.byBase[S + 'Hand' + f + '1'], o2 = t.byBase[S + 'Hand' + f + '2'];
    const oT = t.byBase[S + 'Hand' + f + '4'] || t.byBase[S + 'Hand' + f + '3'];
    if (!o1 || !o2 || !oT) continue;
    const a = o1.getWorldPosition(_ha);
    _hb.copy(o2.getWorldPosition(_hx)).sub(a);           // ab
    _hc.copy(oT.getWorldPosition(_hy)).sub(a);           // ac
    _hn.crossVectors(_hb, _hc);
    const nn = _hn.lengthSq();
    if (nn < 1e-12) continue;
    // circumcentre: a + (|ac|^2 (n x ab) + |ab|^2 (ac x n)) / (2 |n|^2)
    _hx.crossVectors(_hn, _hb).multiplyScalar(_hc.lengthSq());
    _hy.crossVectors(_hc, _hn).multiplyScalar(_hb.lengthSq());
    _hx.add(_hy).multiplyScalar(1 / (2 * nn));
    const r = _hx.length();
    if (!(r < 0.08)) continue;
    out.add(_hx.add(a)); rs += r; n++;
  }
  if (n < 2) return null;
  out.multiplyScalar(1 / n);
  return { p: out, r: rs / n };
}

// WHERE THE SOLE IS (G468, playtest item 25, the user: "the feet of the
// pilot are not well calibrated to the pedals"): the rig's shoe is its own
// depth and length under the ankle - on the build (4) pilot the sole ran
// 11 cm under the Foot bone against the reference foot's 7 cm, and the toes
// 25 cm forward against 21 - so a target solved for that foot box sank the
// shoe 4 cm through the pedal plate and pushed the toes out past its top.
// This reads the DRESSED foot: every skinned vertex weighted to the side's
// Foot / ToeBase bones, expressed in `frameInv` (the pedal anchor's frame,
// whose -y is into the plate), the lowest tenth along that -y averaged -
// the sole's contact patch, in the anchor's own axes. fitSoles() in the
// crew layer moves the target by the difference to the reference mid-sole.
const _sv = new THREE.Vector3();
// G1455 (RELEASE-FAST): WHICH VERTICES ARE THE SOLE is a fact of the shared geometry (its skin indices and weights) and
// the skeleton's bone names - kept per geometry, by the side and the names and the attributes' versions; the pose
// (the bone transforms, the mesh's place) is applied on every call as before
const SOLE_SEL = new WeakMap();
function soleSel(g, bones, S, re) {
  const p = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
  const key = S + '|' + p.count + '|' + si.version + '|' + sw.version + '|' + bones.map(b => b.name).join(',');
  let m = SOLE_SEL.get(g);
  if (!m) SOLE_SEL.set(g, m = new Map());
  let sel = (typeof window !== 'undefined' && window.RELEASE_FAST_OFF) ? null : m.get(key);
  if (sel) return sel;
  const on = bones.map(b => re.test(b.name));
  const out = [];
  for (let i = 0; i < p.count; i++) {
    let w = 0;
    for (let k = 0; k < 4; k++) if (on[si.getComponent(i, k)]) w += sw.getComponent(i, k);
    if (w < 0.5) continue;
    out.push(i);
  }
  m.set(key, sel = out);
  return sel;
}
function soleAt(inst, side, frameInv, out) {
  const S = side === 'L' ? 'Left' : 'Right';
  const re = new RegExp(S + '(Foot|ToeBase)$');
  const pts = [];
  for (const m of inst.meshes) {
    if (!m.isSkinnedMesh) continue;
    const g = m.geometry, p = g.attributes.position,
          si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    if (!p || !si || !sw) continue;
    const bones = m.skeleton.bones;
    for (const i of soleSel(g, bones, S, re)) {
      _sv.fromBufferAttribute(p, i);
      m.applyBoneTransform(i, _sv);
      m.localToWorld(_sv).applyMatrix4(frameInv);
      pts.push([_sv.x, _sv.y, _sv.z]);
    }
  }
  if (pts.length < 8) return null;
  pts.sort((a, b) => a[1] - b[1]);
  const n = Math.max(4, Math.floor(pts.length * 0.10));
  out = out || new THREE.Vector3();
  out.set(0, 0, 0);
  for (let i = 0; i < n; i++) out.x += pts[i][0], out.y += pts[i][1], out.z += pts[i][2];
  return out.multiplyScalar(1 / n);
}

// THE POSED BODY (G3700; the user, 25 Oct: "the outline should
// be theirs"). A skinned mesh's attributes are its bind pose, so whatever asks
// WHERE THE BODY IS - the click, the tank's crew clearance (_cage_energy.js
// crewPoints) - reads this instead: each skinned mesh's vertices put through
// its bones once, as built (after dress and the fist and sole fits), into a
// plain mesh under it, drawn by an invisible material (nothing shows, nothing
// shadows, the join's walk skips it). It shares the index; a rebuild re-poses
// it in place. The bone matrices are formed once per mesh, so this is four
// weighted transforms per vertex, not applyBoneTransform's matrix products.
const PICK_MAT = new THREE.MeshBasicMaterial({ userData: { progOwner: 'editor / character pick body / invisible' }, visible: false });
// guarded: the node gates load this file under a THREE stub whose materials
// carry no userData
if (PICK_MAT.userData) PICK_MAT.userData.cageUni = 1;   // the editor's passes leave it be
const PICKS = new WeakMap();
const _bm = new THREE.Matrix4();
function pickBody(inst) {
  const out = [];
  if (!inst) return out;
  inst.tree.root.updateMatrixWorld(true);
  for (const m of inst.meshes) {
    if (!m.isSkinnedMesh) continue;
    const g = m.geometry, p = g.attributes.position,
          si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    if (!p || !si || !sw) continue;
    let pk = PICKS.get(m);
    if (!pk) {
      const pg = new THREE.BufferGeometry();
      pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p.count * 3), 3));
      if (g.index) pg.setIndex(g.index);
      pk = new THREE.Mesh(pg, PICK_MAT);
      pk.name = 'edCrewPick';
      pk.userData.pick = 1;
      pk.userData.charPick = 1;
      m.add(pk);
      PICKS.set(m, pk);
    }
    // bindMatrixInverse * bone.matrixWorld * boneInverse * bindMatrix, per bone
    const sk = m.skeleton, nb = sk.bones.length, M = new Float32Array(nb * 16);
    for (let b = 0; b < nb; b++) {
      _bm.multiplyMatrices(sk.bones[b].matrixWorld, sk.boneInverses[b])
         .premultiply(m.bindMatrixInverse).multiply(m.bindMatrix);
      M.set(_bm.elements, b * 16);
    }
    const P3 = p.array, ps = p.itemSize, I4 = si.array, W4 = sw.array,
          A = pk.geometry.attributes.position, O = A.array;
    for (let i = 0; i < p.count; i++) {
      const x = P3[i * ps], y = P3[i * ps + 1], z = P3[i * ps + 2];
      let ox = 0, oy = 0, oz = 0;
      for (let k = 0; k < 4; k++) {
        const w = W4[i * 4 + k];
        if (!w) continue;
        const e = I4[i * 4 + k] * 16;
        ox += w * (M[e] * x + M[e + 4] * y + M[e + 8] * z + M[e + 12]);
        oy += w * (M[e + 1] * x + M[e + 5] * y + M[e + 9] * z + M[e + 13]);
        oz += w * (M[e + 2] * x + M[e + 6] * y + M[e + 10] * z + M[e + 14]);
      }
      O[i * 3] = ox; O[i * 3 + 1] = oy; O[i * 3 + 2] = oz;
    }
    A.needsUpdate = true;
    pk.geometry.computeBoundingSphere();
    pk.geometry.computeBoundingBox();
    out.push(pk);
  }
  return out;
}

// dispose the per-instance objects (geometries and materials are shared and
// stay for the page's life)
function dispose(inst) {
  if (inst && inst.tree.root.parent) inst.tree.root.parent.remove(inst.tree.root);
}

// ---- THE CLIPS (G205) -----------------------------------------------------
// A Mixamo clip retargets by JOINT NAME: same rig, same joint frames, so a
// sampled local rotation is the same rotation on every character. Two ways
// to wear one, both layered OVER the solved pose (the skeleton keeps the root,
// the legs, and for a pilot the arms — the user: 'we need to keep being
// able to edit the position ourselves'):
//   'body'  the clip's DEVIATION from its own MEAN pose, scaled by `amp`,
//           on the whole upper body (spine, neck, head, shoulders, arms,
//           hands, fingers) — the passenger's idle as MOTION over the
//           solved pose, so the hands the IK rested on the knees stay
//           there and the recline slider still rules (G205.2; the first
//           cut took the clip's arms absolutely, and they went through the
//           thighs the moment the feet sliders lifted the knees);
//   'head'  the clip's DEVIATION from its own MEAN pose, scaled by `amp`,
//           on neck and head (full), Spine2 (0.6) and Spine1 (0.3) — a
//           pilot who breathes and looks about while the hands stay on the
//           controls the IK put them on.
const ANIMS = () => (typeof CHAR_ANIMS !== 'undefined' ? CHAR_ANIMS
                     : (window.CHAR_ANIMS || { anims: {}, order: [] }));
const ADEC = {}, ALOAD = {}, AFAILED = {};
function animLoad(key) {
  if (ADEC[key]) return Promise.resolve(ADEC[key]);
  const a = ANIMS().anims[key];
  if (!a) return Promise.resolve(null);
  if (ALOAD[key]) return ALOAD[key];
  const fetchBin = fetchBytes(a.bin, !!AFAILED[key]);   // same forgetting rule as load()
  return (ALOAD[key] = fetchBin.then(buf => {
    a._ji = {}; a.joints.forEach((n, i) => { a._ji[n] = i; });
    const dec = decodeCharAnim(a, buf);
    // THE REFERENCE IS THE MEAN, NOT FRAME 0 (G205.2): a clip's first frame
    // is whatever the animator started from, and a deviation measured from
    // it can be an arm's whole travel — the passengers' hands left their
    // knees for their cheeks. The per-joint mean orientation over the clip
    // is the pose the motion happens AROUND, so the deviation is the motion.
    const nj = a.joints.length, mean = new Float32Array(nj * 4);
    for (let ji = 0; ji < nj; ji++) {
      let sx = 0, sy = 0, sz = 0, sw = 0;
      const r = ji * 4;
      for (let f = 0; f < a.frames; f++) {
        const o = (f * nj + ji) * 4;
        // hemisphere-align to the first sample before summing
        const d = dec[o] * dec[r] + dec[o + 1] * dec[r + 1] + dec[o + 2] * dec[r + 2] + dec[o + 3] * dec[r + 3];
        const sg = d < 0 ? -1 : 1;
        sx += sg * dec[o]; sy += sg * dec[o + 1]; sz += sg * dec[o + 2]; sw += sg * dec[o + 3];
      }
      const n = Math.hypot(sx, sy, sz, sw) || 1;
      mean[r] = sx / n; mean[r + 1] = sy / n; mean[r + 2] = sz / n; mean[r + 3] = sw / n;
    }
    a._mean = mean;
    return (ADEC[key] = dec);
  }).catch(e => { console.warn('clip ' + key + ' failed to load (will retry):', e && e.message);
                  AFAILED[key] = (AFAILED[key] | 0) + 1;
                  return null; })
    .finally(() => { if (!ADEC[key]) delete ALOAD[key]; }));
}
const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(),
      _qd = new THREE.Quaternion(), _qm = new THREE.Quaternion();
// _qa/_qb are animSample's own scratch — the caller must not hold anything
// in them across the call (the first cut did, and the 'deviation' became
// the frame's rotation applied twice: hands 0.66 m off their knees)
// the clip's local rotation of joint `ji` at time t (seconds, wrapped)
function animSample(a, dec, ji, t, out) {
  const nj = a.joints.length;
  let f = (t % a.dur) * a.fps;
  if (f < 0) f += (a.frames - 1);
  const f0 = Math.floor(f), f1 = Math.min(f0 + 1, a.frames - 1), u = f - f0;
  _qa.fromArray(dec, (f0 * nj + ji) * 4);
  _qb.fromArray(dec, (f1 * nj + ji) * 4);
  return out.copy(_qa).slerp(_qb, u);
}
const BODY_SET = ['Spine', 'Spine1', 'Spine2', 'Neck', 'Head',
  'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand',
  'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand'];
const HEAD_SET = { Neck: 1, Head: 1, Spine2: 0.6, Spine1: 0.3 };
const LIVE = new Set();
let ticking = false;
// spec = { key, mode: 'body'|'head', amp, phase }
function animate(inst, spec) {
  if (!spec || !spec.key || !(spec.amp > 0)) return;
  inst.anim = spec;
  LIVE.add(inst);
  animLoad(spec.key);
  if (!ticking) { ticking = true; requestAnimationFrame(tick); }
}
function clearAnims() { LIVE.clear(); }
// G2715 (CREW-SEATS): one instance off the ticker (an occupant the job left out: posed for the tank fit, never drawn)
function unanimate(inst) { if (inst) LIVE.delete(inst); }
// ONE INSTANCE, ONE MOMENT (live crew): the clip's deviation from its mean,
// layered over `baseQ` — what `tick` does for the editor's LIVE set on rAF,
// and what the flown pilot's loop calls synchronously AFTER its IK and
// dress, so the order (solve, transfer, breathe) is the loop's and not the
// scheduler's. `spec` overrides inst.anim; returns whether anything moved.
function animStep(inst, now, spec) {
  const sp = spec || inst.anim;
  if (!sp) return false;
  const a = ANIMS().anims[sp.key], dec = ADEC[sp.key];
  if (!a || !dec || !inst.baseQ) { if (a && !dec) animLoad(sp.key); return false; }
  const t = now + (sp.phase || 0);
  const R = inst.rig, objs = inst.tree.objs;
  if (sp.mode === 'body') {
    const names = BODY_SET.concat(a.joints.filter(n => /Hand(Thumb|Index|Middle|Ring|Pinky)/.test(n)));
    for (const n of names) {
      const i = R.byBase[n], ji = a._ji[n];
      if (i == null || ji == null) continue;
      _qm.fromArray(a._mean, ji * 4).invert();
      animSample(a, dec, ji, t, _qd).premultiply(_qm);
      _qb.identity().slerp(_qd, sp.amp);
      objs[i].quaternion.copy(inst.baseQ[i]).multiply(_qb);
    }
  } else {
    for (const n in HEAD_SET) {
      const i = R.byBase[n], ji = a._ji[n];
      if (i == null || ji == null) continue;
      // deviation from the clip's mean pose, in the joint's own frame
      _qm.fromArray(a._mean, ji * 4).invert();
      animSample(a, dec, ji, t, _qd).premultiply(_qm);
      _qb.identity().slerp(_qd, sp.amp * HEAD_SET[n]);
      objs[i].quaternion.copy(inst.baseQ[i]).multiply(_qb);
    }
    // THE HANDS STAY ON THE CONTROLS (G282): Spine1/Spine2 breathe above,
    // and the shoulders ride on them, so the whole arm swung with the chest
    // and the wrist slid on the grip. Each upper arm is put back to the
    // world orientation dress() left it in, then aimed so the fist lands
    // back on the point it closed on — a one-step correction on the
    // shoulder joint, exact in direction (the residual is the pin's own
    // distance changing by the shoulder's travel, well under a millimetre).
    if (inst.pin) {
      inst.tree.root.updateMatrixWorld(true);
      for (const S of ['Left', 'Right']) {
        const pin = inst.pin[S], i = R.byBase[S + 'Arm'];
        if (!pin || i == null) continue;
        const arm = objs[i];
        arm.parent.getWorldQuaternion(_pq).invert();
        arm.quaternion.copy(_pq).multiply(pin.q);
        arm.updateMatrixWorld(true);
        const armP = arm.getWorldPosition(_pv1);
        const fp = fistAt(inst, S[0], _pv2);
        if (!fp) continue;
        const a = _pv3.copy(fp).sub(armP), b = _pv4.copy(pin.p).sub(armP);
        if (a.lengthSq() < 1e-8 || b.lengthSq() < 1e-8) continue;
        _pr.setFromUnitVectors(a.normalize(), b.normalize());
        arm.getWorldQuaternion(_pw).premultiply(_pr);
        arm.quaternion.copy(_pq).multiply(_pw);
        arm.updateMatrixWorld(true);
      }
    }
  }
  return true;
}
const _pq = new THREE.Quaternion(), _pr = new THREE.Quaternion(), _pw = new THREE.Quaternion(),
      _pv1 = new THREE.Vector3(), _pv2 = new THREE.Vector3(), _pv3 = new THREE.Vector3(), _pv4 = new THREE.Vector3();
// FLY-POSE (PERF-FLYLOAD, 23 Dec 2026): THE CAPTURE TAKES THE DRESSED POSE, NEVER A MOMENT OF THE IDLE CLIP. The ticker
// poses the editor's crew at the wall clock (the clip's deviation at now + the seat's phase), and the flight's capture
// (_cage_join.js snapshotAt) took whatever moment it met: two pages capturing the same build at two moments - or one
// before the clip had loaded and one after - captured two crews (the HP's first Fly: the phone garage's capture and the
// test field's differed in the pilot's spine, neck, head and arms, and the hand-over missed). restPose() puts every
// instance the ticker moves back on its dressed locals (baseQ: the pose dress() left, the clip's zero deviation), the
// same on every page whatever the clock or the clip's load; the ticker's next frame poses it again. Returns how many.
// What it changes in flight: a BAKED passenger flies its dressed seated pose instead of the clip's moment at the
// capture; the live pilot is not baked (its flown pose is the loop's IK and clip, every frame) - unchanged
function restPose() {
  let n = 0;
  for (const inst of LIVE) { if (!inst.baseQ) continue; const objs = inst.tree.objs; for (let i = 0; i < objs.length; i++) if (inst.baseQ[i]) objs[i].quaternion.copy(inst.baseQ[i]); n++; }
  return n;
}
// ...and the ticker's pose at the clip's moment t (seconds), for a still or a rig (quickshot --idle t: the before of
// FLY-POSE's still pair). Returns how many it posed (none before the clip has loaded)
function idleAt(t) { let n = 0; for (const inst of LIVE) if (animStep(inst, t)) n++; return n; }
function tick() {
  if (!LIVE.size) { ticking = false; return; }
  requestAnimationFrame(tick);
  const now = performance.now() / 1000;
  let moved = false;
  for (const inst of LIVE) if (animStep(inst, now)) moved = true;
  // the game's loop renders every frame; the standalone bench draws on demand
  if (moved && !window.CAGE_IN_GAME && window.CAGE_UI && window.CAGE_UI.draw)
    window.CAGE_UI.draw();
}

// THE SAME MATERIAL, FOR A MESH THAT IS NO LONGER SKINNED (G210.2). The
// flight snapshot bakes the character POSED, into a plain BufferGeometry, so
// what dresses it there is this material with `skinning` off — same maps,
// same cutout, same cabin darkness. Cached per (character, material).
const FLAT = {};
function flatMaterial(key, mi) {
  const k = key + '/' + mi;
  if (FLAT[k]) return FLAT[k];
  const c = REG().chars[key];
  if (!c || !c.mats || !c.mats[mi]) return null;
  const m = material(c, mi).clone();
  m.userData = Object.assign({}, m.userData);
  // clone() leaves onBeforeCompile behind and deep-copies userData: the gloss hook again, on the ORIGINAL's live uniform
  const g0 = material(c, mi).userData.charGloss;
  if (CHAR_GLOSS && g0) glossHook(m, g0);
  m.needsUpdate = true;
  return (FLAT[k] = m);
}

// THE RACER (G3700; the user, 25 Oct: "Our test guy is the racer mixamo
// character, it's approved, it will always be them by default"): the car
// driver in the red suit and the helmet, Stig in the story's cast
// (72_people.js). Every pilot seat wears them unless the career hires another.
const RACER = 'ch20';
window.CAGE_CHAR = { CHAIN, RACER, list: () => REG().order.map(k => REG().chars[k]),
  rig, load, ready, instance, dress, dispose, smallSkinMesh, flatMaterial, fistAt, hollowAt, soleAt, pickBody,
  animLoad, animate, animStep, clearAnims, unanimate, restPose, idleAt, anims: () => ANIMS().order.slice() };
})();
