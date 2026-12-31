// Gate: the world renderer's tree field is chunked so that it can be culled,
// and every instance actually lies inside the sphere it will be culled by.
//
// render_world.js had no coverage at all — UISMOKE stubs buildWorldScene out —
// so the chunking rework was landing on syntax checks alone. The invariant this
// gate exists for: three culls an InstancedMesh on its GEOMETRY's bounding
// sphere transformed by the mesh matrix. Because the geometry is SHARED across
// chunks, the sphere is inflated once to a chunk half-diagonal and instances
// are stored chunk-LOCAL. If any instance escapes that sphere, the chunk gets
// culled while that tree is still on screen — and against the sun's shadow
// camera the symptom is trees silently popping out of shadow, which is exactly
// the kind of thing an eyeball test misses.
//
// HARNESS CHANGE (A0 14 Dec, approved): the stub Col keeps r/g/b as plain fields. THREE.Color has plain r/g/b fields; the getter-only
// stub threw on rwy_kit buoyDull since hotfix 173 (the piers' buoys write c.r), so the world build never ran here. No check changed.
const path = require('path');
const CORE = require('./flight_core.js');
const { makeWorld } = CORE;

let ok = true, why = [];
const chk = (c, m) => { if (!c) { ok = false; why.push(m); } };

// ---- minimal THREE stub: records what the world builder creates ------------
const V3 = class {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  copy(v) { return this.set(v.x, v.y, v.z); }
  clone() { return new V3(this.x, this.y, this.z); }
  add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
  addScaledVector(v, s) { this.x += v.x*s; this.y += v.y*s; this.z += v.z*s; return this; }
  sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
  subVectors(a, b) { return this.set(a.x-b.x, a.y-b.y, a.z-b.z); }
  multiplyScalar(s) { this.x *= s; this.y *= s; this.z *= s; return this; }
  crossVectors(a, b) { return this.set(a.y*b.z-a.z*b.y, a.z*b.x-a.x*b.z, a.x*b.y-a.y*b.x); }
  normalize() { const l = Math.hypot(this.x, this.y, this.z) || 1; return this.multiplyScalar(1/l); }
  length() { return Math.hypot(this.x, this.y, this.z); }
  applyAxisAngle() { return this; }
  setScalar(s) { return this.set(s, s, s); }
  addVectors(a, b) { return this.set(a.x+b.x, a.y+b.y, a.z+b.z); }
  distanceTo(v) { return Math.hypot(this.x-v.x, this.y-v.y, this.z-v.z); }
  lerp() { return this; } applyQuaternion() { return this; } applyMatrix4() { return this; }
  dot(v) { return this.x*v.x + this.y*v.y + this.z*v.z; } negate() { return this.multiplyScalar(-1); }
  setFromMatrixPosition(m) { return this.set(m.elements[12], m.elements[13], m.elements[14]); }
};
const noop = function () { return this; };
class Geo {
  constructor(tag) { this.tag = tag; this.boundingSphere = null; this.attributes = {}; }
  computeBoundingSphere() { this.boundingSphere = this.boundingSphere ||
    { center: new V3(), radius: 1 }; return this; }
  translate() { return this; } scale() { return this; }
  rotateX() { return this; } rotateY() { return this; } rotateZ() { return this; }
  clone() { const g = new Geo(this.tag); g.attributes = this.attributes; return g; }
  applyMatrix4() { return this; } center() { return this; }
  computeBoundingBox() { this.boundingBox = { min: new V3(), max: new V3() }; return this; }
  setAttribute(n, a) { this.attributes[n] = a; return this; }
  setIndex() { return this; } dispose() {} computeVertexNormals() { return this; }
}
// a real position attribute: the terrain bake walks the plane grid and writes
// heights into it, so this one cannot be faked away
class Attr {
  constructor(n, is = 3) { this.count = n; this.itemSize = is;
    this.array = new Float32Array(n * is); this.needsUpdate = false; }
  setXY(i, x, y) { this.array[i*this.itemSize] = x; this.array[i*this.itemSize+1] = y; }
  getX(i) { return this.array[i*3]; } getY(i) { return this.array[i*3+1]; }
  getZ(i) { return this.array[i*3+2]; }
  setX(i, v) { this.array[i*3] = v; } setY(i, v) { this.array[i*3+1] = v; }
  setZ(i, v) { this.array[i*3+2] = v; }
  setXYZ(i, x, y, z) { this.setX(i,x); this.setY(i,y); this.setZ(i,z); }
}
class Obj3 {
  constructor() { this.position = new V3(); this.rotation = new V3(); this.scale = new V3(1,1,1);
    this.children = []; this.visible = true; this.frustumCulled = true;
    this.quaternion = { setFromUnitVectors() { return this; }, setFromAxisAngle() { return this; },
                        copy() { return this; }, identity() { return this; } };
    this.matrix = new Mat4(); this.matrixWorld = new Mat4(); this.matrixAutoUpdate = true;
    this.renderOrder = 0; this.userData = {};
    this.castShadow = false; this.receiveShadow = false; }
  add(o) { this.children.push(o); return this; }
  remove(o) { const i = this.children.indexOf(o); if (i >= 0) this.children.splice(i, 1); return this; }
  traverse(f) { f(this); this.children.forEach(c => c.traverse && c.traverse(f)); }
  lookAt() {} updateMatrixWorld() {} updateProjectionMatrix() {}
  clone() { const o = Object.create(Object.getPrototypeOf(this));
    Object.assign(o, this); o.position = this.position.clone();
    o.rotation = this.rotation.clone(); o.scale = this.scale.clone();
    o.children = []; if (o.isMesh || o.isInstancedMesh) CREATED.push(o); return o; }
}
const CREATED = [];
const PMREM = { n: 0, args: null, disposed: false };
class InstancedMesh extends Obj3 {
  constructor(geometry, material, count) {
    super(); this.isInstancedMesh = true; this.geometry = geometry; this.material = material;
    // `count` is the LIVE count and the CPU partition moves it every few
    // frames (W0c.4/5); `capacity` is what was planted, and it is capacity the
    // two-tier invariants below are about
    this.count = count; this.capacity = count; this.mats = new Array(count).fill(null);
    this.instanceMatrix = { needsUpdate: false, array: new Float32Array(count * 16), clearUpdateRanges() {}, addUpdateRange() {} };
    this.instanceColor = { needsUpdate: false };
    CREATED.push(this);
  }
  setMatrixAt(i, m) { this.mats[i] = [m.elements[12], m.elements[13], m.elements[14]]; }
  setColorAt() {}
  dispose() {}
}
class Mat4 {
  constructor() { this.elements = new Array(16).fill(0); }
  compose(p) { this.elements[12] = p.x; this.elements[13] = p.y; this.elements[14] = p.z; return this; }
  // the CPU partition keeps every instance's matrix in a flat record
  toArray(a, o) { for (let i = 0; i < 16; i++) a[(o || 0) + i] = this.elements[i]; return a; }
  makeRotationY() { return this; } identity() { return this; }
}
class Col {
  // r/g/b are plain fields, like THREE.Color: buoyDull (rwy_kit.js, hotfix 173) writes them
  constructor(h = 0) { this.h = h; this.r = 0.5; this.g = 0.5; this.b = 0.5; }
  convertSRGBToLinear() { return this; } copy(c) { this.h = c.h; this.r = c.r; this.g = c.g; this.b = c.b; return this; }
  lerp() { return this; } clone() { return new Col(this.h).copy(this); } getHex() { return this.h; }
  setHSL() { return this; } multiplyScalar() { return this; } setHex(h) { this.h = h; return this; }
  setRGB() { return this; } set(h) { this.h = h; return this; } add() { return this; }
  offsetHSL() { return this; } getHexString() { return '000000'; }
}
// A 2D context whose unknown methods are no-ops: the world bakes several
// terrain/minimap textures through canvas and the exact call list is not what
// this gate is about. Values that callers actually read are real.
const REAL = {
  createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
  getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
  createLinearGradient: () => ({ addColorStop() {} }),
  createRadialGradient: () => ({ addColorStop() {} }),
  createPattern: () => ({}),
  measureText: () => ({ width: 10 }),
};
const ctx2d = () => new Proxy({}, {
  get: (t, k) => (k in REAL ? REAL[k] : (k in t ? t[k] : () => {})),
  set: (t, k, v) => { t[k] = v; return true; },
});
global.document = { createElement: () => ({ width: 0, height: 0, getContext: ctx2d }) };
const THREE = {
  Vector3: V3, Matrix4: Mat4, Color: Col, Quaternion: class { setFromAxisAngle() { return this; } },
  // (20 Dec: render_world makes a Vector2 for the impostors' foot since VEG-FINAL, a2b66ea82; the stub had none and the world build threw)
  Vector2: class { constructor(x, y) { this.x = x || 0; this.y = y || 0; } set(x, y) { this.x = x; this.y = y; return this; } copy(v) { return this.set(v.x, v.y); } },
  // the impostor bake saves and restores the renderer's viewport and scissor
  // through these (a tile viewport left behind is what drew the whole game in
  // a 128 px square), so the stub carries them
  Vector4: class { constructor(x, y, z, w) { this.x = x || 0; this.y = y || 0; this.z = z || 0; this.w = w || 0; }
                   set(x, y, z, w) { this.x = x; this.y = y; this.z = z; this.w = w; return this; }
                   copy(v) { return this.set(v.x, v.y, v.z, v.w); } },
  Group: Obj3, Mesh: class extends Obj3 { constructor(g, m) { super(); this.isMesh = true;
    this.geometry = g; this.material = m; CREATED.push(this); } },
  InstancedMesh, Points: class extends Obj3 {}, Fog: class {},
  // the partitioned meshes allocate their colour buffer at capacity themselves
  InstancedBufferAttribute: class { constructor(a, n) { this.array = a; this.itemSize = n; this.count = a.length / n; this.needsUpdate = false; } },
  BufferGeometry: class extends Geo {},
  PlaneGeometry: class extends Geo {
    constructor(w = 1, h = 1, ws = 1, hs = 1) {
      super('plane');
      const a = new Attr((ws + 1) * (hs + 1));
      for (let j = 0, i = 0; j <= hs; j++) for (let k = 0; k <= ws; k++, i++)
        a.setXYZ(i, -w/2 + w * k / ws, 0, -h/2 + h * j / hs);
      this.attributes.position = a;
      this.attributes.uv = new Attr((ws + 1) * (hs + 1), 2);
      this.attributes.normal = new Attr((ws + 1) * (hs + 1));
    }
  },
  Scene: class extends Obj3 {},
  OrthographicCamera: class extends Obj3 { constructor() { super(); this.up = new V3(0,1,0); } },
  // W17 impostor bake: the stub renderer below has no setRenderTarget, so
  // render_world falls back to a texture-less atlas. The BAKE itself is GL and
  // cannot be gated headless; what this gate is for is the chunk/instance
  // bookkeeping around it, which is where the cull bugs live.
  WebGLRenderTarget: class { constructor(w, h) { this.texture = { w, h }; } },
  // W18 reflection map. fromScene is GL, but everything AROUND it is ordinary
  // JS that can silently stop happening — a guard that goes false, a bake that
  // never assigns scene.environment — and then the world just quietly has no
  // reflections again. Count the calls and check the assignment.
  PMREMGenerator: class {
    constructor(r) { PMREM.n++; this.r = r; }
    fromScene(sc, sigma, near, far) {
      PMREM.args = { objs: sc.children.length, sigma, near, far };
      return { texture: { isPMREM: true } };
    }
    dispose() { PMREM.disposed = true; }
  },
  MeshBasicMaterial: class { constructor(o) { Object.assign(this, o); } dispose() {} },
  MeshDepthMaterial: class { constructor(o) { Object.assign(this, o); } dispose() {} },
  BoxGeometry: class extends Geo {}, SphereGeometry: class extends Geo {},
  ConeGeometry: class extends Geo { constructor() { super('cone'); } },
  CylinderGeometry: class extends Geo { constructor() { super('trunk'); } },
  IcosahedronGeometry: class extends Geo { constructor() { super('blob'); } },
  TorusGeometry: class extends Geo {},
  Float32BufferAttribute: class { constructor(a, n) { this.array = a; this.itemSize = n;
    this.count = (a.length || a) / n; } },
  MeshLambertMaterial: class { constructor(o) { Object.assign(this, o); } dispose() {} },
  MeshStandardMaterial: class { constructor(o) { Object.assign(this, o); } dispose() {} },
  PointsMaterial: class { constructor(o) { Object.assign(this, o); } dispose() {} },
  ShaderMaterial: class { constructor(o) { Object.assign(this, o); } dispose() {} },
  CanvasTexture: class { constructor() { this.wrapS = this.wrapT = 0; } dispose() {} },
  Texture: class { constructor() { this.mapping = 0; } dispose() {} },
  // the impostor sheets (2026-09-21): a plain texture the bake blits into
  DataTexture: class { constructor(d, w, h) { this.image = { data: d, width: w, height: h }; } dispose() {} },
  DirectionalLight: class extends Obj3 { constructor() { super();
    this.shadow = { mapSize: { set() {} }, camera: { left:0, right:0, top:0, bottom:0, near:0, far:0,
      updateProjectionMatrix() {} }, bias: 0, normalBias: 0 }; this.target = new Obj3(); } },
  // a HemisphereLight IS its two colours — a stub without `groundColor` is not
  // standing in for the real thing, it is hiding the half of it that this
  // chantier had to occlude (the ground bounce). It threw here first, which is
  // the stub doing its job late rather than the world doing something wrong.
  HemisphereLight: class extends Obj3 {
    constructor(sky, gnd, i) { super(); this.color = sky; this.groundColor = gnd;
      this.intensity = i; } },
  RepeatWrapping: 1000, DoubleSide: 2, BackSide: 1,
  SRGBColorSpace: 'srgb', LinearSRGBColorSpace: 'srgb-linear', NoColorSpace: '',
  EquirectangularReflectionMapping: 303,
  LinearFilter: 1006, LinearMipmapLinearFilter: 1008, RGBAFormat: 1023,
  RGBADepthPacking: 3201,
};
global.THREE = THREE;

// ---- run the real world builder -------------------------------------------
const fs = require('fs');
// THE SAME VIEWER PREFIX THE ARTIFACT GIVES IT (G123). render_world.js is not
// standalone: site_ground.js is the one factory for the aerodrome's ground
// materials, blade atlas and tufts, and the build concatenates it ahead of both
// scenes. Evaluating them together here is what keeps this sandbox honest —
// injecting each symbol by name would drift the moment the factory grew one.
const vsrc = f => fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', f), 'utf8');
global.MATLIB = require(path.join(__dirname, '..', 'src', 'viewer', 'matlib.js'));   // the runway lights' materials are made through it (train 28)
global.RWY_KIT = require(path.join(__dirname, '..', 'src', 'viewer', 'rwy_kit.js'));   // WS-138: the runway kit the world stands its socks and buoys through (the page loads it ahead)
global.IMP_HOLD = require(path.join(__dirname, '..', 'src', 'viewer', 'imp_hold.js'));   // WS-171: the impostor layers' hold (the page loads it ahead)
const src = [vsrc('site_ground.js'), vsrc('render_world.js')].join(String.fromCharCode(10));
const scene = new Obj3(); scene.fog = null;
const camera = new Obj3(); camera.far = 6000;
// A renderer stub with the whole draw-state surface the two boot-time bakes
// touch. It renders nothing — but with it present, the impostor atlas loop and
// the environment bake both RUN, so their plain-JS half (tile indexing, state
// save/restore, the guards) is covered instead of being skipped wholesale.
const GLCALLS = { render: 0, viewport: 0, clearDepth: 0 };
const renderer = {
  capabilities: { getMaxAnisotropy: () => 4 },
  autoClear: true,
  getRenderTarget: () => null, setRenderTarget() {}, copyTextureToTexture() {},
  getClearAlpha: () => 1, getClearColor: () => null, setClearColor() {},
  clear() {}, clearDepth() { GLCALLS.clearDepth++; },
  // a TILE viewport is four numbers; the restore at the end of a bake hands
  // back the saved Vector4 and is not a tile
  setScissorTest() {}, setScissor() {}, setViewport(a) { if (typeof a === 'number') GLCALLS.viewport++; },
  getViewport: v => v.set(0, 0, 1920, 1080), getScissor: v => v.set(0, 0, 1920, 1080),
  getPixelRatio: () => 1,   // (WS-894 bakes in the target's own pixels: the real renderer's ratio, 1 here; the world build crashed without it)
  render() { GLCALLS.render++; },
};
let WF;
let GW;   // HARNESS (TREE-FLAT, Perf Lead 24 Dec): the world handed to the build, held for S6's cost model (no check reads it otherwise)
// THE PREMISES DOOR (G570). The game's premises block runs INLINE in buildWorldScene and swallows its own
// throw into a console.warn ("premises: the record did not render") - so G562 read PREM_NEAR in its TDZ (the
// const stood 300 lines further down, by worldUpdate) and the game drew no house, road, site or parked
// aeroplane while every gate stayed green: nothing here handed the builder a premises. Now the world carries
// a record and a stub RENDER_PREMISES that logs what the boot asks of it. `window` is handed to the builder
// as a view that answers ONLY the premises' two names and drops every write, so every other
// `typeof window !== 'undefined' && window.X` path reads exactly as it did with no window at all.
const PREM = { calls: [], warns: [] };
const premStub = {
  stats: { queued: 0 },
  rebuild() { PREM.calls.push(['rebuild']); },
  drainNear(x, z, r) { PREM.calls.push(['drainNear', x, z, r]); },
  // (CABIN-PAD, 21 Oct) the 'premises ground' step: the patch's box, so the boot runs refreshGroundSteps under it - the
  // step G3100's GBOX killed in its TDZ on every boot from 13 Oct, unseen: this stub had no patchBounds and the step never ran
  patchBounds() { PREM.calls.push(['patchBounds']); return { x0: -200, z0: -200, x1: 200, z1: 200 }; },
  ringSink: () => 0, patchCovers: () => false,
};
// ...and TREE_PLACE (G1481, WOODLAND): the woodland planter's handle is kept, so the gate can plant by hand below
const PLACE = {};
const PREM_WINDOW = new Proxy({}, {
  get: (o, k) => k === 'RENDER_PREMISES' ? { make(T, sc, w, rec, opts) { PREM.calls.push(['make', !!(opts && opts.game)]); return premStub; } }
               : k === 'PREMISES_HOST_OPEN' ? false : k === 'TREE_PLACE' ? PLACE.h : k === 'TREE_FILL' ? PLACE.fill : undefined,
  set: (o, k, v) => { if (k === 'TREE_PLACE') PLACE.h = v; if (k === 'TREE_FILL') PLACE.fill = v; return true; },   // TREE_FILL: the stream rows (G2934)
});
const warn0 = console.warn;
console.warn = (...a) => { if (/^premises:/.test(String(a[0]))) PREM.warns.push(a.map(x => String(x && x.message || x)).join(' ')); return warn0.apply(console, a); };
try {
  // THE SITE IS INJECTED, the hangar and the texture payload are NOT (G123).
  // render_world.js reads the base aerodrome out of src/core/25_airfield.js —
  // a hard dependency in the artifact, where core is concatenated ahead of every
  // viewer script — so this sandbox has to hand it the same symbols rather than
  // let the airfield block throw on a bare AIRFIELD_SITE.
  //
  // genHangarBuild, genHangarSupported and SITE_TEX_SETS are deliberately left
  // UNDECLARED: each is behind a `typeof ... !== 'undefined'` guard, so leaving
  // them out is what EXERCISES the degrade paths — no exterior shell, and the
  // flat-colour paving fallback — which is exactly the half of that code a
  // headless gate can cover.
  const SITE_ARGS = ['AIRFIELD_SITE', 'AIRFIELD_SITES', 'siteOf',
                   'siteRunway', 'siteMarkers', 'sitePaintStrip',
                   'sitePattern', 'sitePatternIssues', 'patternPath',
                   'runwayLightPoints', 'runwayKitOf', 'approachAidPlaces', 'runwayDesignators', 'siteRunwayModel'];   // the premises' site (G570); the runway lights' places (G1066); the runway kit's (WS-138)
  const factory = new Function('THREE', 'document', 'window', ...SITE_ARGS,
                               src + '\nreturn buildWorldScene;');
  const world = makeWorld();
  world.premises = { rec: {} };   // a record: the block's guard opens (G570)
  GW = world;
  WF = factory(THREE, global.document, PREM_WINDOW, ...SITE_ARGS.map(k => CORE[k]))
       (scene, world, renderer, camera);
} catch (e) {
  console.log('world build threw:\n' + (e.stack || e).toString().split('\n').slice(0, 5).join('\n'));
  console.log('GATE WORLDRENDER: FAIL');
  process.exit(1);
}
console.warn = warn0;
// the boot made the premises, rebuilt it, drained the near ring at PREM_NEAR (3 km; G562) and sank the ground under its
// patch ('premises ground': refreshGroundSteps to its end - a throw there is a warning, and a warning fails), and said nothing
{
  const seq = PREM.calls.map(c => c[0]).join(' > '), dn = PREM.calls.find(c => c[0] === 'drainNear');
  console.log(`premises door: ${seq || 'never opened'}${dn ? ' (' + dn.slice(1).join(', ') + ')' : ''} | warnings ${PREM.warns.length}`);
  const bad = [];
  if (PREM.warns.length) bad.push('the premises block warned: ' + PREM.warns.join(' / '));
  if (seq !== 'make > rebuild > drainNear > patchBounds') bad.push('the boot did not run make > rebuild > drainNear > patchBounds - the premises ground step (got: ' + (seq || 'nothing') + ')');
  if (PREM.calls[0] && PREM.calls[0][1] !== true) bad.push('the premises was not made for the game (opts.game)');
  if (dn && !(dn[1] === 0 && dn[2] === 0 && dn[3] > 0)) bad.push('drainNear was not asked for a ring round the field: ' + dn.slice(1).join(', '));
  if (WF.premises !== premStub) bad.push('the rig does not hand back the premises it made (WF.premises)');
  if (bad.length) { console.log(bad.join('\n')); console.log('GATE WORLDRENDER: FAIL'); process.exit(1); }
}
// THE HANDLE ITSELF (G498.2). The rig's return object is the one place a typo costs
// nothing visible: the scene is already in the graph by then, so a throw HERE leaves a
// world that draws perfectly and a WF of undefined - no map, no premises tick, no animals
// moving, and no error anyone sees. (That is exactly what a reference to a block-scoped
// name in the return did.) The build above already fails the gate on a throw; these name
// the handles the page cannot work without, so a QUIET loss is loud.
for (const k of ['worldUpdate', 'minimap', 'minimapBox', 'scene', 'camera', 'ground', 'probe'])
  if (WF[k] === undefined) { console.log('the rig has no ' + k); console.log('GATE WORLDRENDER: FAIL'); process.exit(1); }
// the minimap's box IS the picture's own: the map draws the underlay at it, and every
// marker on top in world coordinates, so the two must be one frame
{
  const W0 = makeWorld(), b = W0.bounds, B = WF.minimapBox;
  const ok = B && Math.abs(B.x0 - b.x0) < 1 && Math.abs(B.z0 - b.z0) < 1 && Math.abs(B.size - (b.x1 - b.x0)) < 1;
  console.log(`minimap box: ${B ? B.x0 + ',' + B.z0 + ' size ' + B.size : 'none'} | world bounds ${b.x0},${b.z0} size ${b.x1 - b.x0}`);
  if (!ok) { console.log('GATE WORLDRENDER: FAIL'); process.exit(1); }
}

// THE WOODLAND PLANTER DRAWS THE HAND-PLACED TREES (G1481, WOODLAND): the woodland's seeds (world.trees and their clump
// neighbours) were retired from the draw - the forest fill plants their ground - so this world's planter holds only what
// TREE_PLACE gives it. A placed stand (a 300 m grid over 12 km, the cone fallback here: no tree payload in node) keeps
// its chunking, trunks, shadow-pass cull, impostor tier and LOD switch under the checks below, as the seeds did
{
  const TP = PLACE.h, stand = [];
  chk(!!TP && typeof TP.replant === 'function', 'render_world published no TREE_PLACE (the hand-placed trees\' handle)');
  if (TP) {
    for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) stand.push({ x: -6000 + i * 300 + (j % 7) * 11, z: -6000 + j * 300 + (i % 5) * 13 });
    TP.set(stand); TP.replant();
  }
}
// stream a few chunks in, as flying over the world would
// ...AND TO THE PLANTING'S END (REDS, 16 Dec; A0: "it must wait for the planting's end, no tolerance"). A chunk is built in slices of
// a few ms (render_world buildGen, G1297): its one impostor mesh is made first, at the whole chunk's size, its canopies subject by
// subject after it, and NOTHING joins the scene before the last slice. This gate counts the meshes as they are MADE, so a stop at 60
// frames sat, when the clock fell so, inside a chunk: "impostor instances 49697 != canopy instances 48690", red in about 2 runs of
// 5. So the ring is streamed until nothing is under way, and the half the player would see is held on every frame of it: a chunk's
// impostor mesh enters the scene with every one of its trees
{
  const seen = new Set(); let part = 0, came = 0, f = 0;
  const look = () => { for (const o of scene.children) if (o.isInstancedMesh && o.userData && o.userData.fill && o.geometry && o.geometry.tag === 'plane' && !seen.has(o)) {
    seen.add(o); came++; if (o.count !== o.capacity || o.mats.some(m => !m)) part++; } };
  const busy = () => { const r = WF.ringStat && WF.ringStat(); return !r || r.busy; };
  for (; f < 60 || (busy() && f < 6000); f++) { WF.worldUpdate([0, 120, 0]); look(); }
  console.log(`the ring planted: ${f} frames, ${came} fill chunks entered the scene, ${part} of them not whole`);
  chk(!busy(), 'the forest was still being planted after ' + f + ' frames - the tier counts below would read a half-built chunk');
  chk(came > 20 && part === 0, part ? part + ' fill chunks entered the scene with trees missing from their impostor mesh' : 'only ' + came + ' fill chunks entered the scene');
}
// THE API ANSWERS (G460.11.5): every function the frame loop calls on WF is CALLED here - a name that lives in a
// build block and is read from the returned object throws once a frame and kills the rest of the loop (waterDrawY
// read WSH: the world rendered without its ground for two landings before a console caught it)
{ let called = 0, threw = null;
  for (const [name, args] of [['waterDrawY', [0, 0]], ['waterDrawY', [1e6, 1e6]]]) {
    if (typeof WF[name] !== 'function') continue;
    try { WF[name].apply(WF, args); called++; } catch (e) { threw = name + ': ' + e.message; }
  }
  chk(called > 0 && !threw, 'the world API threw when called - ' + (threw || 'waterDrawY missing'));
}

// ---- assertions -----------------------------------------------------------
// only the chunked tree field: render_world marks those geometries, so an
// unrelated cylinder InstancedMesh elsewhere in the world cannot false-positive
const trees = CREATED.filter(o => o.isInstancedMesh &&
                                  o.geometry.userData && o.geometry.userData.chunkTree);
const byTag = t => trees.filter(o => o.geometry.tag === t);
const inst = list => list.reduce((a, m) => a + m.capacity, 0);
console.log(`tree meshes: ${trees.length} chunks | trunks ${inst(byTag('trunk'))} ` +
            `cones ${inst(byTag('cone'))} blobs ${inst(byTag('blob'))}`);
chk(trees.length > 20, `only ${trees.length} tree chunks — is the field still one world-sized mesh?`);
chk(inst(byTag('trunk')) > 1000, 'no trunk instances');
// trunks exist for every woodland tree; canopies split by species and must match
// every woodland tree gets a trunk and a canopy; the streamed fill layer adds
// canopies only, so canopies must outnumber trunks and neither may collapse
chk(inst(byTag('cone')) + inst(byTag('blob')) > inst(byTag('trunk')),
    'canopies do not outnumber trunks — is the streamed fill layer building?');

// THE invariant: every instance inside the sphere its chunk is culled by.
let escaped = 0, worst = 0, checked = 0, noSphere = 0;
for (const m of trees) {
  const bs = m.geometry.boundingSphere;
  if (!bs) { noSphere++; console.log(`  NO SPHERE: tag=${m.geometry.tag} count=${m.count} ` +
    `pos=${m.position.x.toFixed(0)},${m.position.z.toFixed(0)}`); continue; }
  for (let i = 0; i < m.capacity; i++) {
    const t = m.mats[i];
    if (!t) continue;
    checked++;
    // instance is chunk-local; the cull sphere is centred on the mesh position
    const dx = t[0] - bs.center.x, dy = t[1] - bs.center.y, dz = t[2] - bs.center.z;
    const d = Math.hypot(dx, dy, dz);
    worst = Math.max(worst, d);
    if (d > bs.radius) { escaped++;
      if (escaped <= 3) console.log(`  ESCAPED: tag=${m.geometry.tag} r=${bs.radius.toFixed(0)} ` +
        `d=${d.toFixed(0)} local=(${t[0].toFixed(0)}, ${t[1].toFixed(0)}, ${t[2].toFixed(0)})`); }
  }
}
console.log(`cull check: ${checked} instances, worst offset ${worst.toFixed(0)} m, ` +
            `sphere radius ${trees[0].geometry.boundingSphere.radius.toFixed(0)} m, escaped ${escaped}`);
chk(noSphere === 0, `${noSphere} tree chunks have no bounding sphere — they cannot be culled correctly`);
chk(escaped === 0, `${escaped} instances fall outside their chunk's cull sphere ` +
                   '(they would vanish, or drop out of shadow, while still on screen)');
chk(worst > 100, `worst offset only ${worst.toFixed(0)} m — instances look world-relative, not chunk-local`);

// ---- W18 reflection map ----------------------------------------------------
console.log(`env: pmrem x${PMREM.n} ${JSON.stringify(PMREM.args)} disposed=${PMREM.disposed} ` +
            `| bake render() x${GLCALLS.render}, viewports x${GLCALLS.viewport}`);
chk(PMREM.n === 1, `PMREMGenerator built ${PMREM.n} times — the reflection map is baked ONCE, at boot`);
chk(!!scene.environment && scene.environment.isPMREM,
    'scene.environment is not the baked cube — every Standard material (water, ' +
    'aircraft skin) silently loses its reflections');
chk(PMREM.args && PMREM.args.objs === 2,
    `env scene has ${PMREM.args && PMREM.args.objs} objects — want sky dome + ground hemisphere`);
chk(PMREM.args && PMREM.args.near > 0 && PMREM.args.far > PMREM.args.near,
    'env cube camera near/far do not bracket the dome');
chk(PMREM.disposed, 'PMREMGenerator not disposed — it holds render targets for the life of the page');
// the impostor atlas bake, whose GL half cannot be gated but whose loop can be
chk(GLCALLS.viewport === GLCALLS.render && GLCALLS.render > 0,
    `impostor bake did ${GLCALLS.render} renders for ${GLCALLS.viewport} viewports — ` +
    'every tile must get its own viewport or views land on top of each other');
chk(GLCALLS.render % 16 === 0,
    `${GLCALLS.render} bake renders is not a whole number of 4x4 view grids`);

// ---- W17 LOD ladder --------------------------------------------------------
// Every canopy tree must exist in BOTH tiers: the 3D mesh the near band draws
// and the impostor quad the mid band draws. Miss one and a whole species
// vanishes at 450 m (or, worse, gets drawn twice everywhere).
const imp = byTag('plane'), solid3D = inst(byTag('cone')) + inst(byTag('blob'));
chk(inst(imp) === solid3D,
    `impostor instances ${inst(imp)} != canopy instances ${solid3D} — a tier is missing trees`);
chk(imp.length > 20, `only ${imp.length} impostor chunks`);
chk(imp.every(m => !m.castShadow || m.customDepthMaterial),
    'impostors cast through the stock depth pass — camera-facing quads, the shadow would be a flat slab ' +
    '(W0c.18: they may cast only through their own sun-facing depth material)');
// the near tier's shadow-pass cull: the depth material is the ONLY way to reach
// the shadow pass, and without it the whole near chunk is submitted twice
const shad = trees.filter(m => m.castShadow);
chk(shad.length > 0 && shad.every(m => m.customDepthMaterial),
    `${shad.filter(m => !m.customDepthMaterial).length} shadow-casting tree chunks have no ` +
    'depth-material cull — the forest is still drawn twice');
// the trap this cost real time: chunkBounds inflates boundingSphere to a chunk,
// so the impostor bake must read the SHAPE's sphere off the stash. If it ever
// recomputes instead, the inflation is silently undone and culling breaks.
for (const m of [byTag('cone')[0], byTag('blob')[0]]) {
  const sh2 = m.geometry.userData.shape;
  chk(sh2 && sh2.r < 20, `tree shape sphere ${sh2 && sh2.r} m — that is the CHUNK sphere, ` +
      'the impostor bake and the cull sphere are fighting over one field');
}
// the ladder actually switches: after 60 updates at the origin the 3D tier is
// mostly off and the impostor tier reaches much further out
const at = m => Math.hypot(m.position.x, m.position.z);
const solid = trees.filter(m => m.geometry.tag !== 'plane');
const onSolid = solid.filter(m => m.visible), onImp = imp.filter(m => m.visible);
console.log(`LOD @origin: 3D ${onSolid.length}/${solid.length} chunks on ` +
            `(furthest ${Math.max(0, ...onSolid.map(at)).toFixed(0)} m) | ` +
            `impostor ${onImp.length}/${imp.length} on ` +
            `(furthest ${Math.max(0, ...onImp.map(at)).toFixed(0)} m)`);
chk(onSolid.length > 0, 'no 3D tree chunk is visible at the origin');
chk(onSolid.length < solid.length * 0.5,
    'the 3D tier is still submitting most of the world — is lodUpdate wired into worldUpdate?');
chk(Math.max(0, ...onSolid.map(at)) < 2600, 'a 3D tree chunk is on beyond the near band');
chk(Math.max(0, ...onImp.map(at)) > Math.max(0, ...onSolid.map(at)),
    'impostors do not reach further than the 3D tier — the ladder is upside down');

// culling must actually be left on for the tree field
const off = trees.filter(m => m.frustumCulled === false).length;
chk(off === 0, `${off} tree chunks still have frustumCulled = false`);

// the sphere must be big enough to contain a whole chunk, or chunks pop
for (const m of trees.slice(0, 5))
  chk(m.geometry.boundingSphere.radius > 700,
      `cull sphere ${m.geometry.boundingSphere.radius} m is smaller than a chunk`);

// ---- G2934 THE TREE STREAM (TREE-STREAM G2930-G2934) ----------------------
// The user (2026-10-11): a bare band between the far trees and the near ones, and near tiles "sometimes after a really
// long time". The page's half (a stand card in every unbuilt cell, no frame with neither layer) needs the island and a
// GPU (tools/perf/treestream_probe.js); what a headless world can hold is the streamer's own law:
//  S1 an edit of the whole ring (TREE_FILL.set: the density) leaves every built part DRAWN until its replacement lands -
//     the fill's impostor meshes in the scene never drop in a frame (the ring was evicted: zero, then minutes to regrow)
//  S2 every stale part is replaced (swaps = the parts the edit made stale) and the readiness grid reads 1 where it stands
//  S3 the ring follows the EYE: the camera parked 6 km from the aircraft gets its own chunks, ready, within N frames
//  S4 a flight at 60 m/s for 4 km at 30 frames a second keeps the dense band built: no chunk inside uThin.x unready,
//     no new part the eye could see waiting more than STREAM_MAX_FR frames
//  S5 (TREE-PACE-2, A0 15 Dec) the long steps of a slow frame rate are a STANDING aircraft's: at 13-24 fps the step may take more than
//     FILL.budgetMs while it stands (the camera orbiting included), never while it moves or within a second of its last move - on the page's
//     clock, faked here (the user's 1660 log: the taxi's step went 4.7 / 12 -> 10.8 / 19 ms when every slow frame had them)
//     (TREE-FLAT, 24 Dec: TREE-PACE is ?treepace=pace now, no longer the default - S5 runs under TREE_FILL.paceMode('pace'))
//  S6 (TREE-FLAT, Perf Lead 24 Dec) THE DEFAULT STEP IS FLAT AND A STEP KEEPS ITS GRANT:
//     a the default is 'flat', 'pace' or 'room' (the user's call; 'room' since TV3, 30 Dec: "deliver a smooth brutus 5"), on ONE line (TREE_PACE_DEFAULT); ?treepace=0 / =flat flat, =pace / =1 TREE-PACE, anything else the default
//     b flat: the allowance is FILL.budgetMs at every frame rate, standing or moving; 'pace': TREE-PACE's formula exactly
//       (min(max(budgetMs, paceMaxMs), budgetMs x max(1, min(250, frame ms) x 0.06)), standing); TREE_FILL.stat()'s books are there
//     c on a fake clock that walks, makes meshes and writes trees at a cost, no step runs past its grant by more than the unit it ended
//       on, and no unit is bigger than the cap (FILL.walkSeg points of a row; one mesh + 256 trees of a build), flat and 'pace'
//     d the woods the ring holds after a whole-ring replant are the same to the byte - every fill impostor's trees, in their order -
//       unsliced (a grant nothing reaches), flat on the fake clock and 'pace' on the fake clock
//     e FOREST-EDGE in slices (28c edgeField hold / warm): a cold tile thrown out of a read, built a row of cells a call, gives the
//       same distances to the bit, from the same ground reads in the same order, as the tile built at once; a half-warmed tile is
//       finished, not read again, by a reader without a hold
{
  const TF = PLACE.fill, cam = camera, out = [];
  // the stub's add() sets no parent, so dropPart's `m.parent.remove(m)` never ran here: S1 would hold by construction
  for (const c of scene.children) c.parent = scene;
  scene.add = function (o) { this.children.push(o); o.parent = this; return this; };
  scene.remove = function (o) { const i = this.children.indexOf(o); if (i >= 0) this.children.splice(i, 1); o.parent = null; return this; };
  const fillImps = () => scene.children.filter(o => o.isInstancedMesh && o.userData && o.userData.fill && o.geometry && o.geometry.tag === 'plane').length;
  const frame = (cg, eye) => { cam.position.set(eye[0], eye[1], eye[2]); WF.worldUpdate(cg); };
  chk(!!TF && typeof TF.stream === 'function' && typeof TF.rdyWant === 'function', 'TREE_FILL has no stream() / rdyWant() (G2933)');
  // S0 THE CATALOGUE'S RE-READ RUNS (G2935): reachRefresh read the ground block's SPL out of its scope since G906 - a
  // ReferenceError out of every vegetation polygon edit (vegChanged), the editor's rebuild with it
  if (TF && TF.reach) { let threw = null; try { TF.reach(); } catch (e) { threw = e.message; } chk(!threw, 'S0 TREE_FILL.reach() threw: ' + threw); }
  if (TF && TF.stream) {
    const home = [0, 120, 0];
    // settle the ring at home by frames (prewarm waits for a tree payload node never has)
    for (let i = 0; i < 3000; i++) { frame(home, [0, 120, 30]); if (i > 24 && !TF.stream().queued) break; }
    const st0 = TF.stream(true), n0 = fillImps();
    out.push(`settled: ${n0} fill impostor meshes, stand-ins ${st0.standIn}, stale ${st0.stale}, rdy@home ${TF.rdyWant(0, 0)}`);
    chk(n0 > 20, `S0 the ring did not settle (${n0} fill impostor meshes)`);
    chk(TF.rdyWant(0, 0) === 1, 'S2 the readiness grid does not read 1 under the settled ring at home');
    // S1/S2: the whole ring stale (the density dial at its own value), stepped frame by frame
    const parts = (() => { const r = WF.ringStat(); return r.base + r.fill; })();   // every built part goes stale
    TF.set(TF.get());
    let minN = Infinity, frames = 0, st;
    for (; frames < 20000; frames++) { frame(home, [0, 120, 30]); minN = Math.min(minN, fillImps()); st = TF.stream(); if (!st.stale && !st.queued) break; }
    out.push(`S1 the whole ring stale: fewest fill impostor meshes in a frame ${minN} (was ${n0}), ${frames} frames to rebuild, swaps ${st.swaps} of ${parts} parts`);
    chk(minN >= n0, `S1 an edit of the whole ring dropped trees before their replacement was built (${minN} < ${n0} meshes in a frame)`);
    chk(!st.stale && st.swaps >= parts && parts > 0, `S2 not every stale part was replaced (stale ${st.stale}, swaps ${st.swaps} of ${parts})`);
    chk(TF.rdyWant(0, 0) === 1, 'S2 the readiness grid does not read 1 at home after the rebuild');
    // S3: the eye 6 km away, the aircraft at home (the editor's free camera)
    const far = [6000, 300, 0];
    chk(TF.rdyWant(6000, 0) !== 1, 'S3 the cell under the far eye reads ready before any walk there');
    let f3 = 0; for (; f3 < 3000 && TF.rdyWant(6000, 0) !== 1; f3++) frame(home, far);
    out.push(`S3 the eye 6 km from the aircraft: its cell ready after ${f3} frames`);
    chk(f3 < 3000, 'S3 the ring did not follow the eye (the cell under a free camera 6 km away never became ready)');
    // ...and the AIRCRAFT keeps its chunks (the solver's trunks, G1330) while the eye is away past the ring's drop edge
    for (let i = 0; i < 300; i++) frame(home, far);
    out.push(`S3 the aircraft's own cell with the eye 6 km away: ${TF.rdyWant(0, 0)}`);
    chk(TF.rdyWant(0, 0) === 1, 'S3 the chunk under the aircraft was evicted while the eye was away (its trunks with it)');
    // S4: settle at the start line, then fly east at 60 m/s (2 m a frame at 30 fps)
    const y = 150; let x = -2000;
    // (prewarm is a no-op here - the payload never settles in node: 'trees' pending - so the ring settles by frames)
    const THIN = TF.thin ? TF.thin()[0] : 2500;
    let f4 = 0;
    for (; f4 < 3000; f4++) { frame([x, y, 0], [x - 30, y + 8, 0]); const q = TF.stream(); if (f4 > 24 && !q.queued && q.minUnreadyM > THIN) break; }
    chk(f4 < 3000, 'S4 the ring never settled at the start line');
    TF.stream(true);
    let lowM = 1e9;
    for (let i = 0; i < 2000; i++) { x += 2; frame([x, y, 0], [x - 30, y + 8, 0]); lowM = Math.min(lowM, TF.stream().minUnreadyM); }
    const s4 = TF.stream();
    const MAXFR = +(process.env.STREAM_MAX_FR || 450);   // 15 s at 30 fps
    out.push(`S4 60 m/s for 4 km: nearest unready chunk ${lowM >= 1e9 ? 'none' : Math.round(lowM) + ' m'} (dense band ${THIN} m), near parts' worst wait ${s4.nearMaxFr || 0} frames / ${s4.nearMaxMs.toFixed(0)} ms, parts ${s4.n}, urgent ${s4.urgent}`);
    chk(lowM > THIN, `S4 a chunk inside the dense band (${THIN} m) was unready in flight (nearest ${Math.round(lowM)} m)`);
    chk((s4.nearMaxFr || 0) <= MAXFR, `S4 a part the eye could see waited ${s4.nearMaxFr} frames (> ${MAXFR})`);
    // S5: 24, 17 and 13 fps on a faked clock - the step's allowance (ringStat().paceMs) standing, taxiing at 6 m/s, flying at 27 m/s, stopped again
    { const real = performance.now, B = WF.ringStat().budgetMs; let vt = real.call(performance) + 1000, ax = x, DT = 42;
      performance.now = () => vt; const m0 = TF.paceMode(); TF.paceMode('pace');   // (TV3 30 Dec: the default put back after, whatever it is)
      const run = (sec, v, orbit) => { const a = []; for (let i = 0; i < Math.floor(sec * 1000 / DT); i++) { vt += DT; ax += v * DT / 1000; const w = orbit ? i * 0.1 : 0; frame([ax, y, 0], [ax - 30 * Math.cos(w), y + 8, 30 * Math.sin(w)]); a.push(WF.ringStat().paceMs); } return a; };
      const lo = a => Math.min(...a), hi = a => Math.max(...a), span = a => lo(a) + '-' + hi(a);
      try {
        for (DT of [42, 60, 77]) {
          run(1.6, 0); const still = run(0.8, 0), orbit = run(0.8, 0, true), taxi = run(4, 6), fly = run(4, 27), stopped = run(0.8, 0); run(0.6, 0); const after = run(0.8, 0);
          out.push(`S5 ${(1000 / DT).toFixed(0)} fps, the step's allowance in ms (budget ${B}): standing ${span(still)}, the camera orbiting ${span(orbit)}, taxi 6 m/s ${span(taxi)}, flight 27 m/s ${span(fly)}, the first 0.8 s stopped ${span(stopped)}, after 1.4 s ${span(after)}`);
          chk(lo(still) > 2 * B && lo(orbit) > 2 * B && lo(after) > 2 * B, `S5 a standing aircraft lost the long steps at ${DT} ms a frame (the ring fills slower after a reveal)`);
          chk(hi(taxi) <= B && hi(fly) <= B && hi(stopped) <= B, `S5 a moving aircraft's step may take ${Math.max(hi(taxi), hi(fly), hi(stopped))} ms at ${DT} ms a frame, over the ${B} ms budget`); }
      } finally { delete performance.now; if (performance.now !== real) performance.now = real; TF.paceMode(m0); } }
    // S6 (TREE-FLAT)
    { const RW = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'render_world.js'), 'utf8');
      // a: the one line, and the URL's word
      const defs = RW.match(/^\s*const TREE_PACE_DEFAULT = '(\w+)';/mg) || [], def = /'(\w+)'/.exec(defs[0] || '');
      const blk = /\{ const q = typeof location !== 'undefined' && \/\[\?&\]treepace=[^\n]*\n[^\n]*TREE_PACE_DEFAULT; \}/.exec(RW);
      chk(defs.length === 1 && def && (def[1] === 'flat' || def[1] === 'pace' || def[1] === 'room'), 'S6a the default is not ONE line TREE_PACE_DEFAULT = \'flat\', \'pace\' or \'room\' (' + defs.length + ' lines)');
      chk(!!def && TF.paceMode() === def[1] && TF.stat().mode === def[1], 'S6a the fill does not start in the default \'' + (def && def[1]) + '\' (' + TF.paceMode() + ')');
      if (blk) {
        const parse = (search, d) => { const F = {}; new Function('location', 'FILL', 'TREE_PACE_DEFAULT', blk[0])(search === null ? undefined : { search }, F, d); return F.paceMode; };
        const want = [[null, 'flat'], ['', 'flat'], ['?treepace=0', 'flat'], ['?a=1&treepace=0&b=2', 'flat'], ['?treepace=flat', 'flat'], ['?treepace=pace', 'pace'],
                      ['?x=2&treepace=1', 'pace'], ['?treepace=spare', 'flat'], ['?treepace=00', 'flat'], ['?mytreepace=pace', 'flat'], ['?treepace=room', 'room'], ['?a=1&treepace=room', 'room']];   // (TV3 30 Dec: 'room' the default, read by its word too)
        const bad = want.filter(([q, m]) => parse(q, 'flat') !== m).map(([q]) => q);
        const flip = parse('', 'pace') === 'pace' && parse('?treepace=0', 'pace') === 'flat' && parse('?treepace=spare', 'pace') === 'pace';
        out.push('S6a the default ' + (def && def[1]) + ' (one line); ?treepace= words: ' + want.map(([q, m]) => (q === null ? 'no location' : q || '(none)') + '->' + parse(q, 'flat')).join(', ') + '; the line flipped to pace: ' + flip);
        chk(!bad.length, 'S6a ?treepace= read wrong for ' + bad.join(' '));
        chk(flip, 'S6a the one line flipped to \'pace\' does not make pace the default (with ?treepace=0 still flat)');
      } else chk(false, 'S6a the ?treepace= block is not in render_world.js');
      // b: the allowance by mode on the fake clock (standing, then taxiing at 6 m/s), and the books
      const real = performance.now, RS = WF.ringStat(), B = RS.budgetMs, PM = RS.paceMaxMs; let vt = real.call(performance) + 1000, ax = x;
      performance.now = () => vt;
      const run = (n, DT, v) => { const a = []; for (let i = 0; i < n; i++) { vt += DT; ax += v * DT / 1000; frame([ax, y, 0], [ax - 30, y + 8, 0]); a.push(WF.ringStat().paceMs); } return a; };
      const oldK = DT => +Math.min(Math.max(B, PM), B * Math.max(1, Math.min(250, DT) * 0.06)).toFixed(2);
      try {
        const rows = [], badB = [];
        for (const m of ['flat', 'pace']) {
          TF.paceMode(m);
          for (const DT of [16, 20, 25, 33, 42, 60, 77, 300]) {
            run(Math.ceil(1600 / DT), DT, 0); const st = run(6, DT, 0), mv = run(Math.ceil(1500 / DT), DT, 6);
            const wS = m === 'flat' ? B : oldK(DT);
            if (st.some(p => p !== wS) || mv.some(p => p !== B)) badB.push(m + ' ' + DT + ' ms: standing ' + st.join('/') + ' (want ' + wS + '), taxi ' + Math.min(...mv) + '-' + Math.max(...mv));
            rows.push(m + ' ' + DT + ' ms ' + st[0] + '/' + mv[mv.length - 1]);
          }
        }
        out.push('S6b the allowance standing / taxiing (budget ' + B + ', paceMaxMs ' + PM + '): ' + rows.join(', '));
        chk(!badB.length, 'S6b ' + badB.join('; '));
        const so = TF.stat(); const keys = ['mode', 'budgetMs', 'fillMs', 'overMs', 'maxOverMs'];
        chk(keys.every(k => k in so) && so.mode === 'pace' && so.budgetMs > 0, 'S6b TREE_FILL.stat() lacks ' + keys.filter(k => !(k in so)).join(' ') + ' (mode ' + so.mode + ')');
        TF.paceMode('flat');
      } finally { delete performance.now; if (performance.now !== real) performance.now = real; TF.paceMode('flat'); }
      // c + d: the cost model, three whole-ring replants at home
      const fill = () => scene.children.filter(o => o.isInstancedMesh && o.userData && o.userData.fill && o.geometry && o.geometry.tag === 'plane');
      const print = () => fill().map(o => o.position.x + ',' + o.position.z + ':' + o.count + ':' + JSON.stringify(o.mats.slice(0, o.count))).sort().join('\n');
      const IM0 = THREE.InstancedMesh, SM0 = IM0.prototype.setMatrixAt, TH0 = GW.terrainH, PD = Object.getOwnPropertyDescriptor(GW.premises, 'overlay');
      const K = { walk: 0.012, tree: 0.012, inst: 0.002, mesh: 0.0003 }; let vc = real.call(performance) + 1e6, ctorMax = 0, cost = false;
      const settle = (DT, lim) => { let f = 0, st; const P = { steps: 0, full: 0, maxOver: 0, maxUnit: 0, badOver: 0 };
        for (; f < lim; f++) { if (cost) vc += DT; frame([0, 120, 0], [0, 120, 30]); const s = TF.stat(); if (cost) { P.steps++; if (s.fillMs >= s.budgetMs) P.full++; P.maxOver = Math.max(P.maxOver, s.overMs); P.maxUnit = Math.max(P.maxUnit, s.unitMs); if (s.overMs > s.unitMs + 0.002) P.badOver++; }
          st = TF.stream(); if (f > 24 && !st.queued && !TF.stat().busy) break; }   // (nothing queued, nothing under way: every part the ring wants is built)
        P.frames = f; P.done = f < lim; return P; };
      try {
        TF.paceMode('flat'); const B0 = TF.budget();
        settle(33, 3000);                                  // the ring at home first
        const W0 = TF.walkSeg(); TF.walkSeg(1e6); TF.budget(1e9); TF.set(TF.get()); const R0 = settle(33, 20000), F0 = print();   // the old run: whole rows, every unit in one step
        TF.budget(B0); TF.walkSeg(W0);
        THREE.InstancedMesh = class extends IM0 { constructor(g, m, n) { super(g, m, n); if (cost) { vc += (n || 0) * K.mesh; ctorMax = Math.max(ctorMax, n || 0); } } };
        IM0.prototype.setMatrixAt = function (i, m) { if (cost) vc += K.inst; return SM0.call(this, i, m); };
        GW.terrainH = function (x, z) { if (cost) vc += K.tree; return TH0.call(this, x, z); };
        Object.defineProperty(GW.premises, 'overlay', { configurable: true, get() { if (cost) vc += K.walk; return PD ? (PD.get ? PD.get.call(this) : PD.value) : undefined; } });
        performance.now = () => vc; cost = true;
        const seg = TF.stat().walkSeg, cap = seg * 2 * (K.walk + K.tree);
        TF.stat(true); TF.set(TF.get()); const R1 = settle(33, 40000), F1 = print();
        TF.paceMode('pace'); TF.stat(true); TF.set(TF.get()); const R2 = settle(42, 40000), F2 = print();
        const capB = ctorMax * K.mesh + 256 * 3 * K.inst, CAP = Math.max(cap, capB);
        out.push('S6c the fake clock (walk ' + K.walk + ' + tree ' + K.tree + ' ms a point, ' + K.inst + ' ms a tree written, ' + K.mesh + ' ms a mesh slot): flat ' + R1.steps + ' steps (' + R1.full + ' at the grant), most past the grant ' + R1.maxOver.toFixed(3) +
                 ' ms, largest unit ' + R1.maxUnit.toFixed(3) + '; pace ' + R2.steps + ' steps (' + R2.full + ' at the grant), most past ' + R2.maxOver.toFixed(3) + ', largest unit ' + R2.maxUnit.toFixed(3) + ' | the cap ' + CAP.toFixed(3) + ' ms (a ' + seg + '-point segment ' + cap.toFixed(3) + ', a mesh of ' + ctorMax + ' + 256 trees ' + capB.toFixed(3) + ')');
        chk(R0.done && R1.done && R2.done, 'S6c a replant never settled (unsliced ' + R0.frames + ', flat ' + R1.frames + ', pace ' + R2.frames + ' frames)');
        chk(R1.full > 20 && R2.full > 20, 'S6c the fake clock never held a step at its grant (flat ' + R1.full + ', pace ' + R2.full + ') - the bound was not exercised');
        chk(!R1.badOver && !R2.badOver, 'S6c a step ran past its grant by more than the unit it ended on (flat ' + R1.badOver + ', pace ' + R2.badOver + ' steps)');
        chk(R1.maxUnit <= CAP + 1e-6 && R2.maxUnit <= CAP + 1e-6 && R1.maxOver <= CAP + 1e-6 && R2.maxOver <= CAP + 1e-6, 'S6c a unit or an overshoot past the cap ' + CAP.toFixed(3) + ' ms (units ' + R1.maxUnit.toFixed(3) + ' / ' + R2.maxUnit.toFixed(3) + ', over ' + R1.maxOver.toFixed(3) + ' / ' + R2.maxOver.toFixed(3) + ')');
        const n0 = F0.split('\n').length;
        out.push('S6d the woods after a whole-ring replant: ' + n0 + ' fill impostors, ' + F0.length + ' bytes; flat on the fake clock ' + (F1 === F0 ? 'the same' : 'DIFFERENT') + ', pace ' + (F2 === F0 ? 'the same' : 'DIFFERENT'));
        chk(n0 > 20 && F1 === F0 && F2 === F0, 'S6d the replanted woods differ from the unsliced run (flat ' + (F1 === F0) + ', pace ' + (F2 === F0) + ')');
      } finally {
        cost = false; THREE.InstancedMesh = IM0; IM0.prototype.setMatrixAt = SM0; GW.terrainH = TH0;
        if (PD) Object.defineProperty(GW.premises, 'overlay', PD); else delete GW.premises.overlay;
        delete performance.now; if (performance.now !== real) performance.now = real; TF.paceMode('flat'); }
    }
  }
  console.log(out.join('\n'));
}
// S6e: FOREST-EDGE in slices (the source's own 28c, not the built core)
{
  const out = [];
  const BIOMES = require(path.join(__dirname, '..', 'src', 'core', '28c_biomes.js'));
  const B = BIOMES.make({ biomes: { map: { 2: 'heath' }, mixes: { heath: { species: {} } } } });
  const isF = log => (x, z) => { log.push(x, z); return ((Math.floor(x / 37) + Math.floor(z / 23)) & 1) === 0 || Math.hypot(x - 100, z - 50) < 80; };
  const L1 = [], L2 = [], A = B.edgeField(isF(L1)), C = B.edgeField(isF(L2));
  if (typeof C.warm !== 'function') chk(false, 'S6e 28c edgeField has no warm() (the tile in slices)');
  else {
    const K0 = B.knobs(), M = Math.ceil(K0.edgeMargin / K0.edgeCell), n = Math.round(K0.edgeTile / K0.edgeCell) + 2 * M;
    const pts = []; for (let z = -260; z < 470; z += 13.7) for (let x = -330; x < 520; x += 11.3) pts.push([x, z]);
    const va = pts.map(p => A(p[0], p[1]));
    C.hold = { ti: 0, tj: 0 }; let throws = 0, calls = 0, rowMax = 0, rowMin = 1e9;
    const vb = pts.map(([px, pz]) => { for (;;) { try { return C(px, pz); } catch (e) { if (e !== C.hold) throw e; throws++;
      for (let done = false; !done;) { const a = L2.length; done = C.warm(e.ti, e.tj, -Infinity); calls++; const r = (L2.length - a) / 2; rowMax = Math.max(rowMax, r); rowMin = Math.min(rowMin, r); } } } });
    C.hold = null;
    const same = va.length === vb.length && va.every((v, i) => Object.is(v, vb[i]));
    const order = L1.length === L2.length && L1.every((v, i) => v === L2[i]);
    // a half-warmed tile, read without a hold: finished, its cells read once
    const L3 = [], D = B.edgeField(isF(L3)), L4 = [], E = B.edgeField(isF(L4));
    const half = !D.warm(9, 9, -Infinity) && !D.warm(9, 9, -Infinity); const dv = D(9 * K0.edgeTile + 50, 9 * K0.edgeTile + 70), ev = E(9 * K0.edgeTile + 50, 9 * K0.edgeTile + 70);
    out.push('S6e FOREST-EDGE in slices: ' + pts.length + ' reads, ' + throws + ' cold tiles thrown, ' + calls + ' warm calls of ' + rowMin + '-' + rowMax + ' cells (a row: ' + n + '); the same distances ' + same + ', the same ' + (L1.length / 2) + ' ground reads in order ' + order +
             '; a half-warmed tile finished by a plain read: ' + (L3.length / 2) + ' reads (a tile ' + n * n + '), the same distance ' + Object.is(dv, ev));
    chk(throws > 2 && rowMax === n && rowMin === n && calls === throws * n, 'S6e a warm call is not ONE row of cells (' + rowMin + '-' + rowMax + ' of ' + n + ', ' + calls + ' calls for ' + throws + ' tiles)');
    chk(same && order, 'S6e the tile in slices differs from the tile at once (distances ' + same + ', ground reads ' + order + ')');
    chk(half && L3.length / 2 === n * n && Object.is(dv, ev), 'S6e a half-warmed tile read without a hold was not finished as one tile (' + (L3.length / 2) + ' reads)');
  }
  console.log(out.join('\n'));
}

console.log(why.join('\n'));
console.log(ok ? 'GATE WORLDRENDER: PASS' : 'GATE WORLDRENDER: FAIL');
process.exit(ok ? 0 : 1);
