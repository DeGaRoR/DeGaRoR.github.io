#!/usr/bin/env node
// GATE AA (G144) — the resolve pass.
//
// WHAT A NODE GATE CAN AND CANNOT SAY ABOUT ANTI-ALIASING. It cannot say the
// edges got smoother: there is no GL context here, and the numbers that settled
// that (tread 7px -> 1px, jump 64 -> 3, 8 samples where the default framebuffer
// gave 4) came off the live page and are recorded in src/viewer/aa_resolve.js.
// A gate that pretended to re-measure them would be lying.
//
// What it CAN hold, and what has actually broken during this arc, is:
//
//   THE PASS MUST NOT KILL A VIEWER THAT CANNOT RUN IT. The headless smoke
//   harness stubs THREE with no `capabilities` and no `getContext`, and half
//   the ways of writing this file throw at make() on such a stub. That is a
//   dead viewer, which is a far worse bug than a rough edge, so it is asserted
//   here against a deliberately hostile stub rather than hoped for.
//
//   THE PASS MUST OWN NO COLOUR. This is the one the user caught, minutes after
//   the first build, and it is worth stating as a rule rather than as a bug.
//   The first draft rendered into a LINEAR target and did ACES and the sRGB
//   transfer itself. Its tone curve was CORRECT — measured exact on opaque
//   pixels, zero codes of difference. It was still wrong, because a linear
//   target moves the hardware blend unit into linear light, and every
//   transparent material in the game re-composited: the editor's selection
//   highlight, a bright cyan at partial alpha, stopped being a soft wash and
//   became an almost opaque slab.
//
//   So the target carries sRGBEncoding, the materials tone-map and encode on
//   the way in exactly as they do onto the canvas, and this pass filters
//   display-space values and adds grain. The assertions below are all one
//   invariant seen from different sides: no ACES here, no transfer curve here,
//   no exposure read here, no tone-mapping override here. A correct second
//   implementation of the tone curve is still a second implementation, and the
//   way it failed was not by being wrong.
//
//   THE TIER TABLE MUST STAY HONEST. `off` must really be off (a tier that
//   quietly resolved would make the escape hatch a lie), and 2.0x must stay
//   out: it measured WORSE than 1.25x through every downsample filter tried,
//   for 44% more fill, and the temptation to "just add a higher setting" is
//   exactly what this row exists to refuse.
const fs = require('fs');
const path = require('path');
const R = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

const src = R('src/viewer/aa_resolve.js');
const build = R('tools/build.js');
const app = R('src/viewer/app.js');

// ---- load the module against a HOSTILE stub -------------------------------
// deliberately missing: capabilities, getContext, getRenderTarget, toneMapping,
// getDrawingBufferSize — i.e. every door the pass might reach through.
// `exports` starts as an object because that is what CommonJS hands a module,
// and the file only publishes when it finds one — an empty `{}` here would
// silently load nothing and every assertion below would fail for the wrong
// reason (it did, once).
const mod = { exports: {} };
new Function('module', 'window', src)(mod, undefined);
const API = mod.exports;

let stubRendered = 0;
const stubRenderer = { render() { stubRendered++; }, setPixelRatio() {}, setSize() {} };
const stubTHREE = { /* nothing the pass needs */ };
let made = null, threw = null;
try { made = API.make(stubTHREE, stubRenderer); } catch (e) { threw = e.message; }
if (made) {
  try { made.setSize(800, 600); made.setTier('full'); made.render({}, {}); } catch (e) { threw = threw || e.message; }
}

// ---- the auto scale (G528), driven with simulated frames ---------------------
// frame(scale) -> [median frame ms, scene GPU ms]; the controller is read every 0.5 s of simulated time for 3 minutes
function simAuto(frame) {
  const A = { T: 1000 / 60, steps: [1, 0.85, 0.75, 0.67, 0.5], i: 0, since: -1e9, probe: null, up: null, holdDown: 0, holdUp: 0, reverts: 0, stats: { down: 0, up: 0, reverts: 0 } };
  const seen = [];
  for (let t = 0; t < 180000; t += 500) {
    const [f, g] = frame(A.steps[A.i]);
    const ni = API.autoDecide(A, f, g, t);
    if (ni !== A.i) { A.i = ni; A.since = t; }
    seen.push(A.steps[A.i]);
  }
  return { A, end: A.steps[A.i], min: Math.min(...seen), changes: seen.filter((v, k) => k && v !== seen[k - 1]).length };
}
// CPU-bound (1080p on the reference box): 22 ms whatever the pixels - the scale must end at 100 %, trying seldom
const simCpu = API && API.autoDecide ? simAuto(() => [22, 21.5]) : null;
// GPU-bound (5120 x 1440): the frame is 8 ms + 32 ms of pixels at full scale - it must come down and hold 60
const simGpu = API && API.autoDecide ? simAuto(k => { const ms = 8 + 32 * k * k; return [Math.max(1000 / 60, ms), ms - 2]; }) : null;
// a fast machine: 10 ms at full scale - it must never leave 100 %
const simFast = API && API.autoDecide ? simAuto(() => [1000 / 60, 9]) : null;

// ---- MSAA-PLANE (prototype, Perf Lead 23 Dec): the smoothing on the aeroplane alone, OFF by default -------------------
// A stub renderer that CAN carry the target (WebGL2, reversed depth, 8 samples) and a stub three that walks a scene the way
// three's render does for what this pass leans on: an object is drawn when it is visible and its layers meet the camera's,
// a light is counted the same way, and the shadow pass (inside render, shadowMap.render) tests the MAIN camera's layers.
// What a node gate can say: which renders run, into which target, with which camera layers, what each one draws, and that
// everything is put back. Whether the picture is right is the stills' (Perf Lead, on the card).
function planeRig(search) {
  class Layers { constructor() { this.mask = 1; } }
  const rts = [];
  // v5: a vertex attribute (what the sphere is measured from) - octa(): the six points of a 1 m octahedron round the origin
  const attr = (a, k) => ({ array: Float32Array.from(a), itemSize: k, count: a.length / k, getX(i) { return this.array[i * k]; }, getY(i) { return this.array[i * k + 1]; },
    getZ(i) { return this.array[i * k + 2]; }, getW(i) { return this.array[i * k + 3]; } });
  const octa = () => attr([1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1], 3);   // (v3: every target made, its CONTENT the draws that last reached it - the copy's source found by its texture)
  class Obj {
    constructor(name) { this.name = name || ''; this.layers = new Layers(); this.children = []; this.parent = null; this.visible = true; this.renderOrder = 0;
      this.frustumCulled = true; this.matrixWorld = { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] }; }
    add(o) { if (o.parent) o.parent.remove(o); o.parent = this; this.children.push(o); return this; }
    remove(o) { const i = this.children.indexOf(o); if (i >= 0) { this.children.splice(i, 1); o.parent = null; } return this; }
    traverse(f) { f(this); for (const c of this.children.slice()) c.traverse(f); }
    traverseVisible(f) { if (!this.visible) return; f(this); for (const c of this.children.slice()) c.traverseVisible(f); }
    updateMatrixWorld() {}
  }
  class Mesh extends Obj { constructor(g, m, name) { super(name); this.isMesh = true; this.geometry = g; this.material = m; } }
  class Group extends Obj { constructor(name) { super(name); this.isGroup = true; } }
  class Scene extends Obj { constructor(name) { super(name); this.isScene = true; this.background = null; this.matrixWorldAutoUpdate = true; this.onBeforeRender = function () {}; this.onAfterRender = function () {}; } }
  class Light extends Obj { constructor(name) { super(name); this.isLight = true; } }
  class RT { constructor(w, h, o) { this.width = w; this.height = h; this.texture = {}; this.depthTexture = (o && o.depthTexture) || null; this.samples = 0; this.opts = o; this.content = []; rts.push(this);
    this.scissor = { set(x, y, z, w) { this.v = [x, y, z, w]; return this; }, v: [0, 0, w, h] }; this.scissorTest = false; } dispose() { this.disposed = true; } }
  const THREE = { WebGLRenderTarget: RT, HalfFloatType: 'half', FloatType: 'float', UnsignedInt248Type: 'u248', RGBAFormat: 'rgba', LinearFilter: 'lin', NearestFilter: 'near',
    DepthStencilFormat: 'ds', SRGBColorSpace: 'srgb', LinearSRGBColorSpace: 'linear-srgb', AlwaysDepth: 'always', NeverDepth: 'never', NoBlending: 'none',
    DepthTexture: class { constructor(w, h, t) { this.type = t; } dispose() {} },
    ShaderMaterial: class { constructor(p) { Object.assign(this, p); } dispose() {} },
    Scene, Group, Mesh, OrthographicCamera: class extends Obj {}, PlaneGeometry: class {}, DataTexture: class {},
    Vector2: class { constructor(x, y) { this.x = x; this.y = y; } set(x, y) { this.x = x; this.y = y; return this; } } };
  const log = [];
  let target = null;
  const drawn = (scene, cam, casters) => { const d = [], lights = []; const walk = o => { if (o.visible === false) return;
      if (o.layers.mask & cam.layers.mask) { if (o.isMesh && (!casters || o.castShadow)) d.push(o.name); if (o.isLight) lights.push(o.name); } o.children.forEach(walk); };
    walk(scene); return { d, lights }; };
  const blits = [], props = new Map();
  const gl = { MAX_SAMPLES: 1, getParameter: () => 8, READ_FRAMEBUFFER: 'read', DRAW_FRAMEBUFFER: 'draw', COLOR_BUFFER_BIT: 1, DEPTH_BUFFER_BIT: 2, NEAREST: 'nearest',
    blitFramebuffer(a, b, c, d, e2, f2, g2, h2, mask) { blits.push({ r: [a, b, c, d], same: a === e2 && b === f2 && c === g2 && d === h2, mask, read: renderer.fbs.read, draw: renderer.fbs.draw, scissor: renderer.scissorOn }); } };
  const renderer = { capabilities: { isWebGL2: true, reversedDepthBuffer: true }, getContext: () => gl, autoClear: true, fbs: {}, scissorOn: false,
    properties: { get: t => { let p = props.get(t); if (!p) props.set(t, p = { __webglFramebuffer: { of: t } }); return p; } }, extensions: { has: () => false },
    state: { setScissorTest(b) { renderer.scissorOn = !!b; }, bindFramebuffer(k, fb) { renderer.fbs[k] = fb ? fb.of : null; },
      buffers: { depth: { rev: true, getReversed() { return this.rev; } } } },   // (v3: three's reversed-depth flag, on as in the game)
    // v3: a clear empties the target; compileAsync gives a material its program (slowLink: not ready until flush()); guardOn: a
    // draw in the world scene of a material with no program is HELD (skipped, linked at flush) - shader_warm.js's guard
    clear() { if (target) target.content = []; }, guardOn: false, slowLink: false, heldQ: [], linkQ: [],
    compileAsync(o) { o.traverse(m => { if (!m.isMesh || !m.material) return; const p = renderer.properties.get(m.material); p.programs = new Map();
      p.currentProgram = { ready: !renderer.slowLink, isReady() { return this.ready; } }; if (!p.currentProgram.ready) renderer.linkQ.push(p.currentProgram); }); return Promise.resolve(o); },
    setRenderTarget(t) { target = t; renderer.scissorOn = !!(t && t.scissorTest); }, getRenderTarget() { return target; },
    shadowMap: { enabled: true, render(l, scene, cam) { renderer.shadowSaw = drawn(scene, cam, true).d; } },
    render(scene, cam) {
      renderer.shadowSaw = null;
      const w = drawn(scene, cam);
      if (target) {   // v3: what reaches the target, in three's order (renderOrder: the copy's group first, the clouds' quad last)
        if (this.autoClear) target.content = [];
        const list = []; const walk = (o, ord) => { if (o.visible === false) return; const k = o.renderOrder || ord;
          if (o.isMesh && (o.layers.mask & cam.layers.mask)) list.push([k, list.length, o]); o.children.forEach(c => walk(c, k)); };
        walk(scene, 0); list.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        const AW = { always: 'never', never: 'always' };
        for (const [, , o] of list) {
          const p = o.material && typeof o.material === 'object' ? this.properties.get(o.material) : null;
          if (this.guardOn && scene.name === 'world' && p && p.programs === undefined) { if (this.heldQ.indexOf(o) < 0) this.heldQ.push(o); continue; }
          if (o.name === 'msaaPlaneCopy') { let fn = o.material.depthFunc; if (this.state.buffers.depth.rev) fn = AW[fn] || fn;
            if (fn === 'never') continue; const src = rts.find(t => t.texture === o.material.uniforms.tCol.value); target.content = src ? src.content.slice() : ['?']; continue; }
          target.content.push(o.name + (o.label ? o.label() : ''));
        }
      }
      if (this.shadowMap.enabled) this.shadowMap.render([], scene, cam);
      log.push({ scene: scene.name || (scene.isScene ? 'scene' : '?'), target, camMask: cam.layers.mask, drew: w.d, lights: w.lights, shadow: renderer.shadowSaw,
        autoClear: this.autoClear, bg: scene.background, mwa: scene.matrixWorldAutoUpdate, scissor: renderer.scissorOn && target ? target.scissor.v.slice() : null });
    } };
  renderer.shadowMap.render0 = renderer.shadowMap.render;
  const prevLoc = globalThis.location, prevML = globalThis.MATLIB;
  globalThis.MATLIB = { make: (T3, shape, p, owner) => Object.assign(new T3.ShaderMaterial(p), { owner }) };
  if (search != null) globalThis.location = { search };
  let aa = null, err = null;
  try { aa = API.make(THREE, renderer); } catch (e) { err = e.message; }
  if (search != null) { if (prevLoc === undefined) delete globalThis.location; else globalThis.location = prevLoc; }
  // the world: the ground, the sun, the craft (a wing that casts, its lamp, a UI post on the UI layer), the clouds' quad
  const world = new Scene('world'), garage = new Scene('garage');
  world.background = { colour: 1 };
  const ground = new Mesh({}, {}, 'ground'), sun = new Light('sun'), craft = new Group('craft'), wing = new Mesh({}, {}, 'wing'), lamp = new Light('lamp');
  const post = new Mesh({}, {}, 'uiPost'); post.layers.mask = 1 << 30;
  const clouds = new Mesh({}, new THREE.ShaderMaterial({ isShaderMaterial: true }), 'cloudComposite'); clouds.renderOrder = 1e6; clouds.frustumCulled = false;
  const dust = new Mesh({}, new THREE.ShaderMaterial({ isShaderMaterial: true }), 'dust'); dust.frustumCulled = false;
  world.add(ground); world.add(sun); world.add(craft); craft.add(wing); craft.add(lamp); craft.add(post); world.add(clouds); world.add(dust);
  // the wing 10 m ahead of the eye, a 1 m sphere: its box ~17 % x 22 % of an 800 x 600 frame
  wing.geometry = { boundingSphere: { center: { x: 0, y: 0, z: 0 }, radius: 1 }, attributes: { position: octa() } }; wing.material = {}; wing.matrixWorld.elements[14] = -10;
  wing.castShadow = ground.castShadow = true;   // (the shadow walk takes the casters only, as three's)
  garage.add(new Mesh({}, {}, 'shed'));
  wing.layers.mask = 1 | (1 << 5);   // shadow_near's CRAFT_LAYER rides along, as in the game
  // a perspective eye at the origin looking down -z (column-major, w = -z)
  const camera = { layers: { mask: 1 | (1 << 3) | (1 << 5) }, matrixWorldInverse: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] },
    projectionMatrix: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, -1, 0, 0, -0.2, 0] } };
  wing.label = () => '@' + wing.matrixWorld.elements[12]; ground.label = () => '@' + (world.frame || 0);
  // flush(): the frame's end - the held draws linked (the guard's compiles), the slow links ready
  const flush = () => { renderer.heldQ.splice(0).forEach(o => renderer.compileAsync(o)); renderer.linkQ.splice(0).forEach(p => { p.ready = true; }); };
  return { aa, err, renderer, log, blits, flush, attr, octa, world, garage, craft, wing, lamp, post, clouds, dust, ground, sun, camera, THREE,
    done() { if (prevML === undefined) delete globalThis.MATLIB; else globalThis.MATLIB = prevML; } };
}
const PR = {};
try {
  const r = planeRig(null), aa = r.aa;
  PR.made = !!aa && !r.err;
  aa.setSize(800, 600); aa.setTier('msaa4');
  PR.defOff = aa.planeOnly() === false && aa.report().planeOnly === false;
  // v2's options default on (dust with the world, the crop); A-F below are v1's frame - both off - then G-J take them on
  PR.optsDef = JSON.stringify(aa.planeOpts()) === '{"dustInWorld":true,"crop":true}';
  PR.optsSet = JSON.stringify(aa.setPlaneOpts({ dustInWorld: false, crop: false, junk: 1 })) === '{"dustInWorld":false,"crop":false}';
  const masks0 = [r.wing, r.post, r.clouds, r.dust, r.ground, r.sun, r.lamp, r.craft].map(o => o.layers.mask);
  const flight = () => { if (aa.planeOnly()) aa.setPlaneCraft(r.craft, r.world, [r.clouds], [r.dust]); return aa.render(r.world, r.camera); };
  const putBack = () => [r.wing, r.post, r.clouds, r.dust, r.ground, r.sun, r.lamp, r.craft].every((o, i) => o.layers.mask === masks0[i])
    && r.camera.layers.mask === (1 | (1 << 3) | (1 << 5)) && r.renderer.shadowMap.render === r.renderer.shadowMap.render0
    && r.renderer.autoClear === true && !!r.world.background && r.world.matrixWorldAutoUpdate === true && aa.target().scissorTest === false
    && !r.world.children.some(o => o.name === 'msaaPlaneCopy') && r.clouds.parent === r.world && r.dust.parent === r.world && r.renderer.getRenderTarget() === null;
  // A. switch off, a flight frame: the scene once into the target, then the blit - today's frame
  r.log.length = 0; flight(); PR.off = r.log.map(e => e.scene); PR.offTarget = r.log[0] && r.log[0].target === aa.target();
  PR.offDrew = r.log[0] ? r.log[0].drew.join(',') : '';
  // B. switch on, a flight frame
  PR.setOn = aa.setPlaneOnly(true) === true && aa.planeOnly() === true;
  r.log.length = 0; flight(); PR.on = r.log.map(e => e.scene);
  const W = r.log[0] || {}, C = r.log[1] || {};
  PR.wTarget = W.target && W.target !== aa.target() && W.target.samples === 0 && W.target.width === aa.target().width && W.target.height === aa.target().height
    && W.target.isXRRenderTarget === aa.target().isXRRenderTarget && W.target.texture.colorSpace === aa.target().texture.colorSpace
    && !!W.target.depthTexture && W.target.depthTexture.type === 'float';
  PR.wDrew = (W.drew || []).join(','); PR.wShadow = (W.shadow || []).join(','); PR.wLights = (W.lights || []).join(',');
  PR.wCam = W.camMask === r.camera.layers.mask;   // (the camera's own layers: the plane's layer is not one of them)
  PR.cTarget = C.target === aa.target() && aa.target().samples === 4;
  PR.cCam = C.camMask === (1 << API.PLANE_LAYER);
  PR.cDrew = (C.drew || []).join(','); PR.cLights = (C.lights || []).join(','); PR.cShadow = C.shadow;
  PR.cFlags = C.autoClear === false && C.bg === null && C.mwa === false;
  PR.restored = putBack() && C.scissor === null && r.blits.length === 0;
  PR.state = aa.planeState();
  // C. switch on, the garage (app.js hands nothing over): today's frame
  r.log.length = 0; aa.render(r.garage, r.camera); PR.garage = r.log.map(e => e.scene);
  // D. switch on, the world drawn with no handover this frame (the shed's intro, a story frame): today's frame - the
  //    handover is for one render only
  aa.setPlaneCraft(r.craft, r.world, [r.clouds], [r.dust]); aa.render(r.world, r.camera);
  r.log.length = 0; aa.render(r.world, r.camera); PR.noHand = r.log.map(e => e.scene);
  // E. switch on, the samples capped to 0 (a tier or a budget at zero): today's frame
  aa.setMsaaCap(0); r.log.length = 0; flight(); PR.cap0 = r.log.map(e => e.scene); aa.setMsaaCap(null);
  // G. v2, both options on: dust with the world; the plane's pass scissored to the wing's box; outside it the clouds' quad over
  //    the world's target and that target into the resolved buffers in four strips
  aa.setPlaneOpts({ dustInWorld: true, crop: true }); r.blits.length = 0;
  r.log.length = 0; flight(); PR.g = r.log.map(e => e.scene + '>' + (e.target === aa.target() ? 'rt' : e.target ? 'world-rt' : 'canvas'));
  const GW = r.log[0] || {}, GC = r.log[1] || {}, GA = r.log[2] || {}, Wd = aa.target().width, Hd = aa.target().height;
  PR.gW = (GW.drew || []).join(','); PR.gC = (GC.drew || []).join(','); PR.gA = (GA.drew || []).join(','); PR.gAscissor = GA.scissor;
  const bx = GC.scissor;   // [x, y, w, h] the plane pass ran under
  PR.gBox = !!bx && bx[2] > 0 && bx[3] > 0 && bx[2] * bx[3] < 0.1 * Wd * Hd && bx[0] + bx[2] / 2 > Wd * 0.45 && bx[0] + bx[2] / 2 < Wd * 0.55 && bx[1] + bx[3] / 2 > Hd * 0.45 && bx[1] + bx[3] / 2 < Hd * 0.55;
  const area = r.blits.reduce((a, b) => a + (b.r[2] - b.r[0]) * (b.r[3] - b.r[1]), 0);
  const inBox = b => !!bx && b.r[0] < bx[0] + bx[2] && b.r[2] > bx[0] && b.r[1] < bx[1] + bx[3] && b.r[3] > bx[1];
  PR.gStrips = r.blits.length === 4 && !!bx && area + bx[2] * bx[3] === Wd * Hd && r.blits.every(b => b.same && !inBox(b) && b.scissor === false && b.mask === 1
    && b.read && b.read !== aa.target() && b.read.samples === 0 && b.draw === aa.target());
  PR.gState = aa.planeState(); PR.gBack = putBack();
  // H. the cockpit view: the eye inside the plane's sphere - no crop, v1's two renders, no strips (v4: the sphere rides the
  //    model's matrix - the model, here the craft, brought 10 m back onto the eye)
  r.craft.matrixWorld.elements[14] = 10; r.blits.length = 0;
  r.log.length = 0; flight(); PR.h = r.log.map(e => e.scene); PR.hWhy = aa.planeState().cropWhy; PR.hNoCut = (r.log[1] || {}).scissor === null && r.blits.length === 0;
  r.craft.matrixWorld.elements[14] = 0;
  // I. a drawn part with no bound of its own (frustumCulled off): no crop
  r.wing.frustumCulled = false; r.log.length = 0; flight(); PR.iWhy = aa.planeState().cropWhy; PR.iN = r.log.length; PR.iBox = Array.isArray(aa.planeState().box); r.wing.frustumCulled = true;
  // J. crop on, dust after the plane: the dust drawn in the box AND outside it again with the clouds' quad
  aa.setPlaneOpts({ dustInWorld: false }); r.log.length = 0; flight();
  PR.jW = ((r.log[0] || {}).drew || []).join(','); PR.jC = ((r.log[1] || {}).drew || []).join(','); PR.jA = ((r.log[2] || {}).drew || []).join(','); PR.jBack = putBack();
  aa.setPlaneOpts({ dustInWorld: true });
  // F. off again: the world's target let go, today's frame
  aa.setPlaneOnly(false); r.log.length = 0; flight(); PR.offAgain = r.log.map(e => e.scene); PR.freed = aa.planeState().world === null;
  r.done();
  const u = planeRig('?msaaplane=1'); PR.url = !!u.aa && u.aa.planeOnly() === true; u.done();
  const v = planeRig('?msaaplane=0'); PR.url0 = !!v.aa && v.aa.planeOnly() === false; v.done();
  // K. v3, WHAT REACHES THE FOUR-SAMPLE TARGET over frames, the craft moving (the 1060 stills of v1/v2: black below the horizon,
  //    the plane stacked frame over frame - the copy's AlwaysDepth was NEVER under the reversed buffer, nothing cleared). The
  //    stub keeps each target's content and holds a world-scene draw with no program (the guard): after the third frame the
  //    target must hold THIS frame's world and the plane once, where it is now. rev: three's reversed-depth flag; crop: v2's box
  const moving = (rev, crop) => {
    const k = planeRig(null), A = k.aa; k.renderer.guardOn = true; k.renderer.state.buffers.depth.rev = rev;
    A.setSize(800, 600); A.setTier('msaa4'); A.setPlaneOnly(true); A.setPlaneOpts({ dustInWorld: true, crop });
    const xs = [0, 0.3, 0.6]; let ok = true;
    xs.forEach((x, i) => { k.world.frame = i + 1; k.wing.matrixWorld.elements[12] = x; A.setPlaneCraft(k.craft, k.world, [k.clouds], [k.dust]); A.render(k.world, k.camera); k.flush(); });
    const c = A.target().content, st = A.planeState();
    ok = c.join(',') === 'ground@3,dust,wing@0.6,cloudComposite' && st.skipped === '' && st.copyFunc === (rev ? 'never' : 'always') && (!crop || !!st.box);
    k.done(); return ok ? 'ok' : c.join(',') + ' | ' + JSON.stringify({ skipped: st.skipped, copyFunc: st.copyFunc, box: st.box });
  };
  PR.k = [moving(true, true), moving(true, false), moving(false, true)];
  // N. v5, the flown bake's fold: a SKINNED mesh, its vertices about its bone's pivot, its preset spheres in WORLD space
  //    5.8 km away (flown_bake.js sets them from the bones' world matrices at bake time; three never reads them: frustum
  //    culling off). v4 took that sphere and moved it by the model again: 'box 100 %', 'eye inside', 'corner behind the eye'.
  //    The sphere measured through the bone: 1 m octahedron at the bone 10 m ahead -> ~1.15 m, the box cropped
  { const k = planeRig(null), A = k.aa, T3 = k.THREE; A.setSize(800, 600); A.setTier('msaa4'); A.setPlaneOnly(true);
    const model = new T3.Group('model'); k.craft.add(model); k.craft.remove(k.wing);
    const I4 = () => ({ elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] });
    const bone = { matrixWorld: I4() }; bone.matrixWorld.elements[14] = -10;
    const geo = { boundingSphere: { center: { x: 5000, y: 0, z: 3000 }, radius: 6 }, attributes: { position: k.octa(), skinIndex: k.attr(new Array(24).fill(0), 4),
      skinWeight: k.attr([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4) } };
    const fold = new T3.Mesh(geo, {}, 'flownFold'); fold.isSkinnedMesh = true; fold.frustumCulled = false; fold.boundingSphere = { center: { x: 5000, y: 0, z: 3000 }, radius: 8 };
    fold.skeleton = { bones: [bone], boneInverses: [I4()] }; fold.bindMatrix = I4(); fold.bindMatrixInverse = I4(); model.add(fold);
    A.setPlaneCraft(k.craft, k.world, [k.clouds], [k.dust], model); A.render(k.world, k.camera);
    const st = A.planeState();
    PR.n = (Array.isArray(st.box) && st.cropWhy === '' && st.sphere > 1 && st.sphere < 1.3 && st.sphereTop[0] && st.sphereTop[0][0] === 'flownFold' && st.crop < 0.1)
      ? 'ok' : JSON.stringify({ box: st.box, why: st.cropWhy, sphere: st.sphere, top: st.sphereTop });
    k.done(); }
  // M. v4, the model group handed over (app.js's model.grp): the craft = { model { wing (frustumCulled off) }, spray sheet,
  //    lamp, ui post }. The box from the model's sphere; the spray (outside the model) drawn by the world pass, not the plane's
  { const k = planeRig(null), A = k.aa, T3 = k.THREE; A.setSize(800, 600); A.setTier('msaa4'); A.setPlaneOnly(true);
    const model = new T3.Group('model'); k.craft.add(model); model.add(k.wing); k.wing.frustumCulled = false;
    const spray = new T3.Mesh({ boundingSphere: { center: { x: 0, y: -1e4, z: 0 }, radius: 0 } }, {}, 'spraySheet'); spray.frustumCulled = false; k.craft.add(spray);
    const fr = () => { k.log.length = 0; k.blits.length = 0; A.setPlaneCraft(k.craft, k.world, [k.clouds], [k.dust], model); A.render(k.world, k.camera); return A.planeState(); };
    const st = fr(), W0 = k.log[0] || {}, C0 = k.log[1] || {};
    const bx = st.box;
    PR.m = (Array.isArray(bx) && st.cropWhy === '' && st.outside === 2 && st.sphere > 1 && st.sphere < 1.5 && st.sphereTop.length === 1 && st.sphereTop[0][0] === 'wing' && st.strips === 4
      && (W0.drew || []).indexOf('spraySheet') >= 0 && (C0.drew || []).indexOf('spraySheet') < 0 && (C0.drew || []).indexOf('wing') >= 0
      && spray.layers.mask === 1 && k.wing.layers.mask === (1 | (1 << 5))) ? 'ok' : JSON.stringify({ st, w: W0.drew, c: C0.drew });
    // the model moved 3 m right: the box follows; a part added to the model re-measures the sphere (bigger)
    model.matrixWorld.elements[12] = 3; const st2 = fr(); model.matrixWorld.elements[12] = 0;
    const tail = new T3.Mesh({ boundingSphere: { center: { x: 0, y: 0, z: 0 }, radius: 1 }, attributes: { position: k.octa() } }, {}, 'tail'); tail.geometry.id = 77; tail.matrixWorld.elements[14] = -12; model.add(tail);
    const st3 = fr();
    PR.mMove = (Array.isArray(st2.box) && Array.isArray(bx) && st2.box[0] > bx[0] + 50 && st2.box[2] > bx[2] + 50 && st3.sphere > st.sphere + 0.5) ? 'ok'
      : JSON.stringify({ b: bx, b2: st2.box, s: st.sphere, s3: st3.sphere });
    k.done(); }
  // L. v3, the copy's program not linked yet (parallel compile): that frame draws as today, the next ones take the plane path
  { const k = planeRig(null), A = k.aa; k.renderer.slowLink = true; A.setSize(800, 600); A.setTier('msaa4'); A.setPlaneOnly(true);
    const fr = () => { k.log.length = 0; A.setPlaneCraft(k.craft, k.world, [k.clouds], [k.dust]); A.render(k.world, k.camera); return k.log.map(e => e.scene + '>' + (e.target === A.target() ? 'rt' : e.target ? 'world-rt' : 'canvas')).join(' '); };
    const f1 = fr(), s1 = A.planeState().skipped; k.flush(); const f2 = fr(), s2 = A.planeState().skipped;
    PR.l = [f1, s1, f2, s2].join(' | '); k.done(); }
} catch (e) { PR.threw = e.stack || e.message; }

const T = API && API.TIERS;
const tierList = T ? Object.keys(T) : [];

const checks = {
  // --- MSAA-PLANE v3: the four-sample target over moving frames (would have caught v1/v2's black ground and stacked plane) ---
  'msaa plane v3: after three frames of a moving craft the 4-sample target holds this frame\'s world and the plane once (reversed depth, cropped)': PR.k && PR.k[0] === 'ok',
  'msaa plane v3: the same uncropped (v1\'s frame)': PR.k && PR.k[1] === 'ok',
  'msaa plane v3: the same with a forward depth buffer (the copy at AlwaysDepth there)': PR.k && PR.k[2] === 'ok',
  'msaa plane v3: the copy\'s program still linking - that frame drawn as today, the next on the plane path':
    PR.l === 'world>rt scene>canvas | copy linking | world>world-rt world>rt msaaPlaneAfter>world-rt scene>canvas | ',
  'msaa plane v3: the pass clears its target and picks the copy\'s test from three\'s reversed flag (source)':
    /renderer\.autoClear = false;\s*\n\s*renderer\.clear\(true, true, true\);/.test(src) && /getReversed\(\)[^;]*\? THREE\.NeverDepth : THREE\.AlwaysDepth/.test(src),
  // --- headless safety -----------------------------------------------------
  'module loads with no window': !!API && typeof API.make === 'function',
  'make() survives a stub with no capabilities': threw === null,
  'degrades to off on a stub': !!made && made.tier() === 'off' && made.able() === false,
  'setTier cannot force a tier the card cannot carry':
    !!made && made.setTier('full') === 'off',
  'render() falls through to renderer.render when not able': stubRendered > 0,

  // --- the auto scale (G528) -----------------------------------------------
  'auto scale: a CPU-bound frame ends at 100 % (fewer pixels do not pay: the step is taken back)':
    !!simCpu && simCpu.end === 1 && simCpu.A.stats.reverts >= 1,
  'auto scale: a CPU-bound frame is probed seldom (the hold doubles: at most 6 changes in 3 minutes)':
    !!simCpu && simCpu.changes <= 6,
  'auto scale: a GPU-bound frame comes down to where it holds 60 and stays':
    !!simGpu && simGpu.end <= 0.75 && simGpu.end >= 0.5 && simGpu.changes <= 8,
  'auto scale: a machine with room never leaves 100 %': !!simFast && simFast.min === 1,

  // --- the tier table ------------------------------------------------------
  'four tiers declared (G1250: the explicit 4x)': tierList.length === 4 && !!T.msaa4 && T.msaa4.samples === 4 && T.msaa4.ss === 1,
  'off is really off (no supersample, no samples)':
    !!T && T.off.ss === 1 && T.off.samples === 0,
  // THE DEFAULT IS THE USER'S RULING, in three acts (2026-09-01). First:
  // `full` broke the silhouette (no stencil on the target) and was parked at
  // `off`. Second, with the stencil fixed and the outline verified perfect:
  // `msaa`. Third, with the tent kernel replaced by Catmull-Rom: "update
  // defaults to smoothest" — `full`. Moving it again — any direction — is
  // the user's decision, not a session's.
  'the default tier is full (smoothest), the user\'s third ruling':
    API && API.DEF === 'full',
  'the target carries a stencil buffer (the G131 silhouette dies without it)':
    /stencilBuffer:\s*true/.test(src),
  'the pref key is aa2 (the first build persisted full under aa)':
    API && API.PREF === 'flydiy.aa2',
  'no 2.0x tier (measured worse than 1.25x)':
    !!T && !tierList.some(k => T[k].ss >= 2),
  'every tier states why it exists':
    !!T && tierList.every(k => typeof T[k].why === 'string' && T[k].why.length > 12),
  'supersample ratios are non-integer above 1 (degenerate resample)':
    !!T && tierList.every(k => T[k].ss === 1 || Math.abs(T[k].ss - Math.round(T[k].ss)) > 0.1),
  'the top tier asks for 8 samples': !!T && T.full.samples === 8,

  // --- the pass must own NO colour ----------------------------------------
  // These are the checks that would have caught the regression the user found
  // within a minute of the first build: a linear target moved every transparent
  // material in the game into linear compositing, and the editor's selection
  // highlight went from a soft wash to an opaque slab. The invariant is not
  // "the tone curve is correct" — the first draft's tone curve WAS correct,
  // measured exact on opaque pixels. The invariant is that this pass does not
  // participate in colour at all, so that blending stays where it has always
  // been and there is one ACES in the project rather than two.
  // W0.5a (r186): an ordinary render target is written linear and
  // un-tone-mapped whatever its texture says; the XR-target rule is the one
  // flag that makes r186 treat a target like the canvas (materials tone-map
  // and encode on the way in, per their own toneMapped). Both lines, or the
  // sky is tone-mapped twice and every transparent blends in linear light.
  'the target is display-space: sRGB texture AND the XR-target rule that makes r186 honour it':
    /texture\.colorSpace\s*=\s*THREE\.SRGBColorSpace/.test(src) &&
    /isXRRenderTarget\s*=\s*true/.test(src),
  // G448.3, THE LINEAR SPLIT: the pass has a second mode (the GRAPHICS row
  // `compositing`, linear by default) in which the target is an ordinary
  // linear target and the blit runs the renderer's OWN two chunks once -
  // tonemapping_fragment and colorspace_fragment, nothing of this file's.
  // The rule "one implementation of each, in the renderer" still holds: the
  // chunks are the renderer's; what stays forbidden is a curve, a transfer or
  // an exposure read written here. The includes may appear ONLY inside the
  // AA_LINEAR guard, and the display mode keeps both XR lines.
  'the resolve shader includes the renderer two chunks only under the AA_LINEAR guard':
    (() => { const code = src.replace(/^\s*\/\/.*$/gm, '');
             const m = /#ifdef AA_LINEAR([\s\S]*?)#endif/.exec(code);
             const inside = m ? m[1] : '';
             const outside = code.replace(/#ifdef AA_LINEAR[\s\S]*?#endif/g, '');
             return /tonemapping_fragment/.test(inside) && /colorspace_fragment/.test(inside) &&
                    !/tonemapping_fragment|colorspace_fragment/.test(outside); })(),
  'the linear mode drops the XR rule and names a linear texture':
    /isXRRenderTarget\s*=\s*false/.test(src) && /LinearSRGBColorSpace/.test(src) && /setLinear/.test(src),
  'and the vendor still carries the rule this leans on (WebGLPrograms: isXRRenderTarget)':
    /isXRRenderTarget/.test(R('vendor/three.min.js')),
  'the pass carries no ACES of its own': !/ACESInput|RRTAndODTFit|aaACES/.test(src.replace(/^\/\/.*$/gm, '')),
  'the pass carries no transfer curve of its own':
    !/0\.41666|0\.0031308/.test(src.replace(/^\s*\/\/.*$/gm, '')),
  'the pass never overrides tone mapping':
    !/NoToneMapping/.test(src.replace(/^\s*\/\/.*$/gm, '')),
  'the pass never reads exposure':
    !/toneMappingExposure/.test(src.replace(/^\s*\/\/.*$/gm, '')),
  // EYE-GPU (A0 24 Oct): THE ONE EXPOSURE READ ALLOWED - the auto exposure's 1x1 factor (tEyeK, post_fx's GPU loop), sampled once,
  // inside the AA_LINEAR guard, right before the renderer's chunks. Any other exposure read - another texture or uniform scaling
  // the colour there, the eye's anywhere else, toneMappingExposure (above) - fails
  'EYE-GPU: the only exposure read is the eye texture, once, inside AA_LINEAR, right before the chunks':
    (() => { const code = src.replace(/^\s*\/\/.*$/gm, '');
             const m = /#ifdef AA_LINEAR([\s\S]*?)#endif/.exec(code); const inside = m ? m[1] : '';
             const outside = code.replace(/#ifdef AA_LINEAR[\s\S]*?#endif/g, '');
             const scales = inside.match(/gl_FragColor\.rgb\s*\*=[^;]*;/g) || [];
             return (code.match(/texture2D\(tEyeK/g) || []).length === 1 && !/texture2D\(tEyeK/.test(outside)
               && scales.length === 1 && /^gl_FragColor\.rgb \*= texture2D\(tEyeK, vec2\(0\.5\)\)\.r;$/.test(scales[0])
               && inside.indexOf(scales[0]) < inside.indexOf('#include <tonemapping_fragment>')
               && !/\*=\s*u[A-Z]\w*(Exposure|Gain|Eye|Expo)\b/.test(code); })(),
  'the target is still HALF FLOAT (precision, so dither has room to work)':
    /HalfFloatType/.test(src),

  // --- wiring --------------------------------------------------------------
  'aa_resolve.js is built before app.js':
    build.indexOf("'aa_resolve.js'") > 0 &&
    build.indexOf("'aa_resolve.js'") < build.indexOf("'app.js'"),
  'app.js routes the one default-framebuffer render through the pass':
    /aa\.render\(inGarage (?:&& !introAt )?\? garageScene\(\) : scene, camera\)/.test(app),
  'app.js keeps the un-passed render as the fallback':
    /else renderer\.render\(inGarage (?:&& !introAt )?\? garageScene\(\) : scene, camera\)/.test(app),
  'the pass sizes off the drawing buffer, not CSS pixels':
    /getDrawingBufferSize/.test(app),
  'the flight camera flyout offers the tier (one fact, two readers)':
    /flRow\(body, 'smoothing'\)/.test(app),

  // --- MSAA-PLANE (prototype, Perf Lead 23 Dec): the smoothing on the aeroplane alone, OFF by default ------------------
  'MSAA-PLANE: the rig ran (a stub renderer that carries the target)': !PR.threw && PR.made === true,
  'MSAA-PLANE: the switch is OFF by default (no ?msaaplane=1, no live call)': PR.defOff === true,
  'MSAA-PLANE: ?msaaplane=1 turns it on at make(), ?msaaplane=0 does not':
    PR.url === true && PR.url0 === true && API.PLANE_PARAM === 'msaaplane',
  'MSAA-PLANE off: a flight frame draws the scene ONCE into the target, then the blit - today\'s frame':
    JSON.stringify(PR.off) === '["world","scene"]' && PR.offTarget === true && PR.offDrew === 'ground,wing,cloudComposite,dust',
  'MSAA-PLANE on, flight: the world into its zero-sample target, then the plane\'s pass into the target, then the blit':
    PR.setOn === true && JSON.stringify(PR.on) === '["world","world","scene"]',
  'MSAA-PLANE on: the world\'s target is the target\'s twin at zero samples (size, colour-space flags, float depth)': PR.wTarget === true,
  'MSAA-PLANE on: the world pass draws neither the plane nor what stands before it (the clouds\' quad), the camera\'s own layers':
    PR.wDrew === 'ground' && PR.wCam === true,
  'MSAA-PLANE on: the world pass\'s shadow walk still sees the plane, and both lights are lit':
    PR.wShadow === 'ground,wing' && PR.wLights === 'sun,lamp',
  'MSAA-PLANE on: the plane\'s pass draws into the multisampled target with the plane\'s layer alone':
    PR.cTarget === true && PR.cCam === true,
  'MSAA-PLANE on (v1: dust after the plane, no crop): the plane\'s pass draws the plane, the clouds\' quad, the dust and the copy quad - not the ground, not a post the camera did not see':
    PR.cDrew === 'wing,cloudComposite,dust,msaaPlaneCopy',
  'MSAA-PLANE on: the plane\'s pass sees the SAME lights as the world (no program re-keys) and draws no shadow map':
    PR.cLights === 'sun,lamp' && PR.cShadow === null,
  'MSAA-PLANE on: the plane\'s pass clears nothing, draws no background, walks no matrices': PR.cFlags === true,
  'MSAA-PLANE on: every mask, the shadow pass, autoClear, the background and the scene\'s children are put back': PR.restored === true,
  'MSAA-PLANE on: planeState counts the frame (1 plane frame, the clouds\' quad and the dust walked, 2 lights)':
    !!PR.state && PR.state.frames === 1 && PR.state.after === 2 && PR.state.lights === 2 && PR.state.layer === API.PLANE_LAYER && PR.state.world === '800x600',
  'MSAA-PLANE on: the garage draws as today (nothing handed over)': JSON.stringify(PR.garage) === '["garage","scene"]',
  'MSAA-PLANE on: the handover is for ONE render (the next world frame without one draws as today)': JSON.stringify(PR.noHand) === '["world","scene"]',
  'MSAA-PLANE on: a target at zero samples (a tier or a cap) draws as today': JSON.stringify(PR.cap0) === '["world","scene"]',
  'MSAA-PLANE off again: today\'s frame, the world\'s target let go': JSON.stringify(PR.offAgain) === '["world","scene"]' && PR.freed === true,
  'MSAA-PLANE: the layer is its own (not shadow_near\'s 2/3/5, the hangar\'s 3/4, the warm draw\'s 29, UI_LAYER\'s 30, 31)':
    [2, 3, 4, 5, 29, 30, 31].indexOf(API.PLANE_LAYER) < 0 && API.PLANE_LAYER >= 0 && API.PLANE_LAYER < 32
    && !new RegExp('LAYER\\s*=\\s*' + API.PLANE_LAYER + '\\b').test(app),
  'MSAA-PLANE: app.js hands the craft over only with the switch on and out of the garage, before the one render line':
    /if \(aa && aa\.planeOnly && aa\.planeOnly\(\) && !inGarage\) aa\.setPlaneCraft\(craft, scene, msaaPlaneAfter\(\), msaaPlaneFx\(\), model \? model\.grp : null\);\s*\n\s*if \(aa\) framePresented = aa\.render\(/.test(app),
  'MSAA-PLANE: the copy writes the depth as stored (gl_FragDepth, the test at ALWAYS, no blending) and the copy material is MATLIB\'s':
    /gl_FragDepth = texelFetch\(tDep, p, 0\)\.r;/.test(src) && /depthFunc: THREE\.AlwaysDepth, blending: THREE\.NoBlending/.test(src)
    && /MATLIB\.make\(THREE, 'shader'/.test(src),

  // --- MSAA-PLANE v2 (Perf Lead 23 Dec eve): dust with the world, the crop -----------------------------------------------
  'MSAA-PLANE v2: both options default ON, and setPlaneOpts sets only them (live, for the A/B)': PR.optsDef === true && PR.optsSet === true,
  'MSAA-PLANE v2: app.js hands the clouds\' quad and the effects over apart (dust, rain, wet and dump spray in msaaPlaneFx)':
    /function msaaPlaneFx\(\)[\s\S]{0,400}rainFx && rainFx\.mesh[\s\S]{0,120}dustFx[\s\S]{0,120}wetPool[\s\S]{0,80}dumpFx/.test(app)
    && /function msaaPlaneAfter\(\)[\s\S]{0,250}CLOUDS\.compositeMesh\(\)[\s\S]{0,120}return MSAA_AFTER;/.test(app),
  'MSAA-PLANE v2 crop: world (zero samples), the plane pass (multisampled), the after-effects over the world target, the blit':
    JSON.stringify(PR.g) === '["world>world-rt","world>rt","msaaPlaneAfter>world-rt","scene>canvas"]',
  'MSAA-PLANE v2 dustInWorld: the dust drawn by the world pass, not by the plane\'s': PR.gW === 'ground,dust' && PR.gC === 'wing,cloudComposite,msaaPlaneCopy',
  'MSAA-PLANE v2 crop: the plane\'s pass (copy, draws and resolve) runs under a scissor on the wing\'s box (centred, under 10 % of the frame)': PR.gBox === true,
  'MSAA-PLANE v2 crop: outside the box the clouds\' quad is drawn over the world target, unscissored': PR.gA === 'cloudComposite' && PR.gAscissor === null,
  'MSAA-PLANE v2 crop: four strips from the world target to the resolved one cover exactly the frame minus the box (colour, unscissored, in place)': PR.gStrips === true,
  'MSAA-PLANE v2 crop: planeState tells the box and the strips; everything put back (the scissor, the lent clouds\' quad home)':
    !!PR.gState && Array.isArray(PR.gState.box) && PR.gState.strips === 4 && PR.gState.crop > 0 && PR.gState.crop < 0.1 && PR.gState.cropWhy === '' && PR.gBack === true,
  'MSAA-PLANE v2 crop: the cockpit view (the eye inside the box) is not cropped - v1\'s two renders, no scissor, no strips':
    JSON.stringify(PR.h) === '["world","world","scene"]' && /eye inside the plane's sphere|a corner behind the eye/.test(PR.hWhy || '') && PR.hNoCut === true,
  // v4 (the 3080: every craft mesh of app.js is frustumCulled off, and v2/v3 never cropped): the box is the model's rest sphere
  'MSAA-PLANE v4 crop: a model whose meshes are all frustumCulled off still crops (the rest sphere, not the cull flag)': PR.iWhy === '' && PR.iN === 4 && PR.iBox === true,
  'MSAA-PLANE v4 crop: the model group handed over boxes the crop; a craft part outside it (spray, the UI post) is drawn with the world, not cut by the box': PR.m === 'ok',
  'MSAA-PLANE v5 crop: a skinned part whose preset spheres stand in world space (the flown bake\'s fold) is measured through its bones, not its spheres': PR.n === 'ok',
  'MSAA-PLANE v4 crop: the model sphere follows the model (moved 3 m right: the box moves right) and a changed part set re-measures it': PR.mMove === 'ok',
  'MSAA-PLANE v2: dust after the plane with the crop - drawn in the box and again outside it, never by the world pass':
    PR.jW === 'ground' && PR.jC.split(',').sort().join(',') === 'cloudComposite,dust,msaaPlaneCopy,wing' && PR.jA === 'cloudComposite,dust' && PR.jBack === true,
  'MSAA-PLANE v2 crop: the resolve is held by the scissor and the outside comes back by blit (the source says so)':
    /S\.rt\.scissorTest = true/.test(src) && /gl\.blitFramebuffer\(a, b, c, d, a, b, c, d, mask, gl\.NEAREST\)/.test(src) && /setPlaneOpts:/.test(src),

  // --- the finding that is not anti-aliasing -------------------------------
  'the blending trap is written down where it will be looked for, with numbers':
    /ALPHA BLENDING HAPPENS IN WHATEVER SPACE THE TARGET IS IN/.test(src) &&
    /delta, OPAQUE/.test(src),
};

const failed = Object.keys(checks).filter(k => !checks[k]);
if (failed.length) console.log(`FAILED CHECKS: ${failed.join(', ')}`);
console.log(`${Object.keys(checks).length - failed.length}/${Object.keys(checks).length} checks`);
if (threw) console.log(`stub make() threw: ${threw}`);
const pass = failed.length === 0;
console.log(pass ? 'GATE AA: PASS' : 'GATE AA: FAIL');
process.exitCode = pass ? 0 : 1;
