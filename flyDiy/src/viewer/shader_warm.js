// ============================================================================
// shader_warm.js — THE PROGRAMS A FRAME WILL ASK FOR, BUILT BEFORE IT ASKS (G584)
//
// The roll-out's compile step (app.js rollOutScreen 'compile') hands the world
// scene to renderer.compileAsync, which links every program on the driver's
// threads while the loading screen moves. What it cannot see links on the
// first frame instead, synchronously, one program at a time. The census of
// that residue (two headless boots, every linkProgram recorded with the boot
// step it ran in - futureDesigns/PERF-2026-09-23.md G584) found:
//
//   THE SHADOW PASS'S DEPTH PROGRAMS, ALL OF THEM. The old warm-up (app.js
//   compileDepthVariants, S3) built MeshDepthMaterial({ RGBADepthPacking })
//   one per side and compiled them against a helper scene with no lights. In
//   r186 the shadow map draws with three's OWN depth material - BasicDepthPacking
//   (3200) - in the LIT scene's light state (USE_SHADOWMAP, the shadow type),
//   with the caster's map / alphaMap / alphaTest / displacement / side copied
//   onto it (WebGLShadowMap getDepthMaterial). So the eight programs the
//   warm-up linked were never drawn with, and the ~12 the shadow pass does
//   draw with linked on the first frame.
//
//   THE PASSES OUTSIDE THE SCENE. The AA resolve's blit, the bloom chain and
//   the clouds' bake / march / shadow draw full-screen quads in scenes of their
//   own: compileAsync(scene) never meets them. Each module now lists its own
//   (aa_resolve / post_fx / clouds warmList()) and the step compiles them too.
//
// depthVariants() mirrors getDepthMaterial exactly (three r186; GATE PROGRAMS
// renders the real shadow pass in node on a fake GL context and holds every
// depth program it draws with to this warm-up, so a three upgrade that moves
// the rule turns the gate red rather than the first frame slow).
//
//   PROG_WARM.depthVariants(THREE, renderer, scenes, opt) -> { helper, n }
//     scenes: the lit scene(s) whose casters the shadow pass will draw
//     helper: a THREE.Scene of stand-ins (the caster's own geometry, instance /
//             skin / batch kind, never its data), one per distinct depth
//             program; compile it with the lit scene as targetScene, its fog
//             lifted (fogless: the pass draws with none), and a plain render
//             target bound (a shadow map is one: linear, no tone map)
//   PROG_WARM.passes(THREE, lists) -> [{ helper, target }]
//     lists: [{ m, to }] from the modules' warmList(); `to` null = the canvas,
//            'rt' = any plain render target; one helper scene per kind
// ============================================================================
'use strict';
var PROG_WARM = (() => {
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  // A STAND-IN, NOT A CLONE: an object whose prototype is the caster, so every
  // property the program key reads (isInstancedMesh, instanceColor, isSkinnedMesh,
  // isBatchedMesh, _colorsTexture, morphTargetInfluences, the geometry's attributes)
  // is the caster's own, while its material, parent and children are its own. A
  // clone(false) of an InstancedMesh copied its whole instance buffer to compile
  // one program (the cover ring's tufts: 60 000 matrices a block).
  function standIn(o, mat) {
    const s = Object.create(o);
    s.parent = null; s.children = []; s.material = mat; s.visible = true;
    s._listeners = undefined;   // the caster's own listeners must not hear the helper's 'added'
    return s;
  }
  // a copy of a material that keys the SAME program: its type, its defines, its
  // hook and its own cache key (the hook through ATMO's accessor: the material's own
  // hook is `_atmoHook`, and assigning the served wrapper would wrap it twice -
  // app.js compileXrayVariants learnt that first)
  function twin(m) {
    const t = new m.constructor();
    // G680: copy() deep-clones userData through JSON, and AEROSKIN's holds textures - every twin encoded canvases
    // to data URLs (1.4 s in one task after the shed's boot); the twin takes m.userData by reference below anyway
    { const ud = m.userData; m.userData = {}; try { t.copy(m); } finally { m.userData = ud; } }
    if (m.defines) t.defines = Object.assign({}, m.defines);
    t.userData = m.userData;
    const hook = own(m, '_atmoHook') ? m._atmoHook : own(m, 'onBeforeCompile') ? m.onBeforeCompile : undefined;
    if (hook !== undefined) t.onBeforeCompile = hook;
    if (own(m, 'customProgramCacheKey')) t.customProgramCacheKey = m.customProgramCacheKey;
    return t;
  }
  // three r186 WebGLShadowMap: which caster materials get a depth material of their own
  const needsOwn = (renderer, m) => (renderer.localClippingEnabled && m.clipShadows === true && Array.isArray(m.clippingPlanes) && m.clippingPlanes.length !== 0)
    || (m.displacementMap && m.displacementScale !== 0) || (m.alphaMap && m.alphaTest > 0) || (m.map && m.alphaTest > 0) || m.alphaToCoverage === true;

  function depthVariants(THREE, renderer, scenes, opt) {
    opt = opt || {};
    const helper = new THREE.Scene(), seen = new Set();
    // PERF-TRACE (program_id.js): A DEPTH PROGRAM IS ITS CASTERS'. Three's own depth materials live inside the shadow map
    // and no scene holds them; the stand-in's depth material is the one place their program meets a name. Every caster
    // of a signature adds its declared owner(s) ('shadow pass / depth <- town / houses / walls'): metadata on userData,
    // never in the key or the source. A custom depth material keeps its own declaration (the twin shares its userData).
    const made = new Map();
    const ownDepth = (d, R, dist) => {
      const ow = d && R.userData ? R.userData.progOwner : null;
      if (!ow) return;
      const cur = d.userData.progOwner || (d.userData.progOwner = []);
      for (const o of (Array.isArray(ow) ? ow : [ow])) { const w = 'shadow pass / ' + (dist ? 'distance' : 'depth') + ' <- ' + o; if (cur.indexOf(w) < 0) cur.push(w); }
    };
    const vsm = renderer.shadowMap && renderer.shadowMap.type === THREE.VSMShadowMap;
    const FLIP = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };
    // progOwner: templates only, never drawn - each stand-in's depth material is its casters' (ownDepth, above)
    const base = new THREE.MeshDepthMaterial(), baseDist = THREE.MeshDistanceMaterial ? new THREE.MeshDistanceMaterial() : null;
    // what the pass draws with, as a light kind asks: point lights draw distance, the rest depth
    let kinds = { depth: false, distance: false };
    for (const sc of scenes) if (sc) sc.traverse(o => { if (o.isLight && o.castShadow && o.shadow) { if (o.isPointLight) kinds.distance = true; else kinds.depth = true; } });
    if (opt.kinds) kinds = opt.kinds;
    const variant = (o, R, dist) => {
      const custom = dist ? o.customDistanceMaterial : o.customDepthMaterial;
      const src = custom || (dist ? baseDist : base);
      if (!src) return;
      const side = vsm ? (R.shadowSide !== null ? R.shadowSide : R.side) : (R.shadowSide !== null ? R.shadowSide : FLIP[R.side]);
      const alphaTest = R.alphaToCoverage === true ? 0.5 : R.alphaTest;
      // the key's reads, as a signature: one stand-in per distinct answer
      const sig = [src.uuid, custom ? 'c' : (needsOwn(renderer, R) ? 'own' : 'base'), side, !!R.map, !!R.alphaMap, alphaTest > 0 ? 1 : 0,
        !!(R.displacementMap && R.displacementScale !== 0), R.clipShadows && R.clippingPlanes ? R.clippingPlanes.length : 0, R.visible, R.wireframe,
        o.isInstancedMesh ? 'i' + (o.instanceColor ? 'c' : '') + (o.morphTexture ? 'm' : '') : '', o.isSkinnedMesh ? 's' : '',
        o.isBatchedMesh ? 'b' + (o._colorsTexture ? 'c' : '') : '', o.morphTargetInfluences ? 'mt' + o.morphTargetInfluences.length : '',
        Object.keys((o.geometry && o.geometry.attributes) || {}).sort().join('.'), Object.keys((o.geometry && o.geometry.morphAttributes) || {}).sort().join('.')].join('|');
      if (seen.has(sig)) { ownDepth(made.get(sig), R, dist); return; } seen.add(sig);
      const d = custom ? twin(custom) : new src.constructor();
      if (!custom) { made.set(sig, d); ownDepth(d, R, dist); }
      d.visible = true; d.wireframe = R.wireframe; d.side = side;
      d.alphaMap = R.alphaMap; d.alphaTest = alphaTest; d.map = R.map;
      d.clipShadows = R.clipShadows; d.clippingPlanes = R.clippingPlanes; d.clipIntersection = R.clipIntersection;
      d.displacementMap = R.displacementMap; d.displacementScale = R.displacementScale; d.displacementBias = R.displacementBias;
      helper.add(standIn(o, d));
    };
    for (const sc of scenes) if (sc) sc.traverse(o => {
      // (APPROACH, A0 22 Oct: a caster switched off by distance - the town kit past castFar, a far house - keys its depth
      // program all the same: userData.mayCast. It linked in the frame its shadow came on, 0.5-2 s on the approach downwind)
      if (!(o.isMesh || o.isLine || o.isPoints) || !(o.castShadow || (o.userData && o.userData.mayCast)) || !o.material) return;
      const mats = Array.isArray(o.material) ? (o.geometry && o.geometry.groups && o.geometry.groups.length ? o.geometry.groups.map(g => o.material[g.materialIndex]) : o.material) : [o.material];
      for (const R of mats) {
        if (!R || !R.visible) continue;
        if (kinds.depth) variant(o, R, false);
        if (kinds.distance) variant(o, R, true);
      }
    });
    return { helper, n: helper.children.length };
  }

  // fogless(scene, fn): fn() with the scene's fog lifted. The shadow pass draws with no scene (three's empty one: no
  // fog), and the fog is in the program key (fogExp2: '' under a THREE.Fog, false under none) though a depth
  // program never reads it - compiled with the world's fog on, every warmed depth program keyed apart from the one
  // the pass asks for and linked AGAIN on the first frame, same source (the second census). The lights stay: they
  // are the shadow map's key (USE_SHADOWMAP, the shadow type)
  function fogless(scene, fn) { const f = scene.fog; scene.fog = null; try { return fn(); } finally { scene.fog = f; } }

  // the full-screen passes: one quad per material, grouped by where it draws
  function passes(THREE, lists) {
    const by = new Map();
    for (const list of lists) for (const e of (list || [])) {
      if (!e || !e.m) continue;
      const k = e.to === null ? 'canvas' : 'rt';
      let g = by.get(k); if (!g) by.set(k, g = { helper: new THREE.Scene(), target: k === 'canvas' ? null : 'rt', mats: new Set() });
      if (g.mats.has(e.m)) continue; g.mats.add(e.m);
      const q = new THREE.Mesh(passes.quad || (passes.quad = new THREE.PlaneGeometry(2, 2)), e.m); q.frustumCulled = false;
      g.helper.add(q);
    }
    return [...by.values()];
  }
  // G1340 (SHADER-GUARD) NO DRAW WAITS ON A LINK: guard(THREE, renderer, opt) wraps renderer.renderBufferDirect (three's
  // renderObject calls it through the instance) so that a draw of a material three has NO program for yet - or one this
  // guard is still linking - is HELD: skipped this frame, its program compiled after the frame through compileAsync
  // (a stand-in of the object, the scene's lights and fog, the target it drew into: the frame's key), linked on the
  // driver's threads (KHR_parallel_shader_compile), drawn once ready. Without it such a draw compiled AND waited for its
  // link inside the frame (the ground's heavy programs ~12 s each). It guards `opt.scenes()` only (the world scene):
  // a full-screen pass held would blank the frame, and the shadow pass (scene null) draws the depth set the warm-ups
  // own. A material whose programs exist but whose KEY changes (a light count, a define) is not caught here - that is
  // the lamps' prep and the watchdog's (flight_recorder 'shaderslow') business.
  //   G = PROG_WARM.guard(THREE, renderer, { on: () => bool, scenes: () => [scene] })
  //   G.flush(camera) after the frame's render: the held materials' compiles start; G.stats: held draws, compiles
  //   opt.pace() (BOOT-PROGRAMS 9 Nov): how many more may start linking now (Infinity: all of them, as before); the rest
  //   wait in the queue for a later frame's flush, the ground's family first
  function guard(THREE, renderer, opt) {
    const props = renderer.properties, orig = renderer.renderBufferDirect;
    const pend = new Map(), queue = [];
    const newNow = [];   // PERF-TRACE 7: the materials first held in this frame (the 'guardhold' event)
    const G = { stats: { held: 0, compiles: 0, ready: 0, timedOut: 0, what: [] }, pend, heldNow: 0, heldGround: 0, heldShadow: 0, shadowLast: 0 };   // what: [object/material, frames held, ms] (the first 40)
    if (!props || typeof orig !== 'function' || typeof renderer.compileAsync !== 'function') { G.flush = () => 0; return G; }
    // LINK-FRAME (A0 14 Dec, app.js's garage guard): opt.shadow() - the shadow pass's draws (scene null) guarded too; opt.kinds -
    // a DEPTH material (MeshDepth / MeshDistance: three's own, shared by every caster) met with an object KIND it was never
    // drawn with (skinned, instanced, batched, morphed: each its own program of that material) is held as a new material is
    // (GATE LINKFRAME: the Cub's pilot's skinned depth, linked inside the shed's shadow pass). Kinds are recorded per material
    // from the guard's start (its first draws of each are held once: ready at once, a cache hit, drawn the next frame). Under
    // opt.kinds a held draw is compiled through ITS OWN camera (the shadow pass's light camera, a bake's: the key they draw with),
    // and a shadow pass's draw (scene null) against opt.shadowScene()'s lights: three keys a depth program on shadowMapEnabled -
    // the frame's light state, shadows on - and a compile with no lights linked the shadows-off twin (GATE LINKFRAME's key diff:
    // the layer mask's bit 10, 'shadowMapEnabled', false -> true; the guard had held and 'readied' the draw on the wrong key)
    const KINDS = new WeakMap();
    // (the kind: the object's type flags and its geometry's layout - its attributes, its morph sets and their counts: what three's
    //  depth key reads off the object; compileSliced keys its stand-ins the same way. GATE LINKFRAME: the Cub's pilot)
    const kindOf = o => { const g = o.geometry, ma = g && g.morphAttributes;
      let k = (o.isInstancedMesh ? 'I' + (o.instanceColor ? 'c' : '') + (o.morphTexture ? 'm' : '') : '') + (o.isSkinnedMesh ? 'S' : '') + (o.isBatchedMesh ? 'B' : '') +
        (o.isPoints ? 'P' : o.isLine ? 'L' : 'M') + '|' + (g && g.attributes ? Object.keys(g.attributes).join(',') : '');
      if (ma) for (const n in ma) k += '|' + n + ma[n].length;
      return k + (g && g.morphTargetsRelative ? 'r' : ''); };
    // (...and the depth material's own state AS DRAWN: three's shadow pass copies the caster's map, alpha map, alpha test, clipping,
    //  displacement, side and wireframe onto the shared depth material before the draw - each a key field. GATE LINKFRAME's key
    //  diff: the Cub's pilot and a fabric part, field 5 false > 'uv' (the map's uv) and the layer mask's alpha-test bits)
    const tex = t => t ? 'c' + (t.channel || 0) : '-';
    const depthState = m => tex(m.map) + tex(m.alphaMap) + tex(m.displacementMap) + (m.alphaTest > 0 ? 't' : '') + (m.alphaHash ? 'h' : '') + (m.alphaToCoverage ? 'v' : '') +
      (m.clippingPlanes ? m.clippingPlanes.length + (m.clipIntersection ? 'i' : '') : 0) + (m.side | 0) + (m.wireframe ? 'w' : '');
    // (...and WHICH render it is: the shadow pass (scene null - shadows on by definition: three's shadowMapEnabled key bit) or a
    //  scene's render with the depth material as an override (a bake: shadows as the renderer has them). GATE LINKFRAME: the
    //  shadow pass's draw of a state first met in a bake read 'seen', and linked its shadows-on program inside the frame)
    // (...and a held depth draw is held under ITS KIND (material + kind), not the material alone: every caster shares the one depth
    //  material, and a single entry per material let the next caster of another kind draw - unchecked - the moment the first
    //  caster's entry was ready: GATE LINKFRAME, the Cub's pilot and a cavity-baked part linked in the shadow pass)
    const kindKey = (m, o, sc) => m.uuid + '|' + kindOf(o) + '#' + depthState(m) + (sc ? 'r' + (renderer.shadowMap && renderer.shadowMap.enabled ? 1 : 0) : 's');
    // (...and that state SNAPSHOT at the hold, put back for its compile only: the pass rewrites the shared depth material per caster,
    //  so a compile after the frame read the LAST caster's side / maps - the probe's skinned double-sided twin no draw used)
    const DS = ['side', 'map', 'alphaMap', 'displacementMap', 'displacementScale', 'displacementBias', 'alphaTest', 'alphaHash', 'alphaToCoverage', 'clippingPlanes', 'clipIntersection', 'wireframe'];
    const dsSnap = m => { const o = {}; for (const k of DS) o[k] = m[k]; return o; };
    const dsWith = (m, st, fn) => { if (!st) return fn(); const was = dsSnap(m); Object.assign(m, st); try { return fn(); } finally { Object.assign(m, was); } };
    const newKind = (m, key) => { let k = KINDS.get(m); if (!k) KINDS.set(m, k = new Set()); if (k.has(key)) return false; k.add(key); return true; };
    // (the FRAME's scene: three runs the shadow pass inside render(scene), so a scene-null draw belongs to the scene being rendered -
    //  only a guarded scene's pass is held, and compiled against THAT scene's lights. The roll-out shot draws the world's sun cascades
    //  behind the open door: the guard held their casters (instanced, batched, impostor) against the shed's lights - 9 programs no
    //  draw used, the casters a frame unshadowed; GATE FRAMECOST rollout:click, light-slots' probe)
    let frameScene = null; const render0 = renderer.render;
    // THE SHADOW PASS IS KEYED ON THE RENDER BEFORE (LINK-FRAME, 15 Dec): three runs it before this render's setupLights, so its
    //  programs carry the light counts the scene's last render - or compile - left. The shed's two contact-shadow bakes (hangar.js
    //  GS / CS) draw the shed through a camera that sees their own layer only: no light; a compile through such a camera too. The
    //  next frame's casters were drawn, and linked, for a scene with no lights (GATE LINKFRAME: the Cub's pilot, inside the frame).
    //  So a render of a guarded scene whose lights were last gathered by ANOTHER layer mask gathers its own first: an empty compile,
    //  one walk for the lights, no material, no link. Not a bake's own render (an override material: it has no shadow pass to key).
    //  Outermost renders only (a nested one has its own light state, three's renderStates.get(scene, depth))
    const litBy = new WeakMap(), NOTHING = new THREE.Object3D(), compile0 = renderer.compile;
    const relight = (sc, cam) => {
      if (!sc || !cam || !cam.layers || frameScene || opt.scenes().indexOf(sc) < 0) return;
      if (!sc.overrideMaterial && litBy.get(sc) !== cam.layers.mask) { compile0.call(renderer, NOTHING, cam, sc); G.stats.relit = (G.stats.relit || 0) + 1; }
      litBy.set(sc, cam.layers.mask);
    };
    if (opt.shadow && typeof compile0 === 'function') renderer.compile = function (o, cam, target) { const r = compile0.apply(this, arguments); if (cam && cam.layers) litBy.set(target || o, cam.layers.mask); return r; };
    if (opt.shadow && typeof render0 === 'function') renderer.render = function (sc, cam) { if (typeof compile0 === 'function') relight(sc, cam); const was = frameScene; frameScene = sc; try { return render0.apply(this, arguments); } finally { frameScene = was; } };
    renderer.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
      if (material && opt.on() && (scene ? opt.scenes().indexOf(scene) >= 0 : !!(opt.shadow && opt.shadow() && frameScene && opt.scenes().indexOf(frameScene) >= 0))) {
        const dkey = opt.kinds && (material.isMeshDepthMaterial || material.isMeshDistanceMaterial) ? kindKey(material, object, scene) : null, key = dkey || material;
        const e = pend.get(key);
        if (e) {
          // (the driver may be done before compileAsync's poll, every 10 ms, says so: ask the program itself. The shadow store takes its casters
          //  out as soon as the copy's program is ready: the copy held one more frame was a frame with no stored shadow)
          if (!e.done && opt.kinds && !dkey) { const p = props.get(material).currentProgram; if (p && typeof p.isReady === 'function' && p.isReady()) { e.done = true; G.stats.ready++; } }
          if (!e.done) { G.stats.held++; G.heldNow++; if (!scene && !(object.userData && object.userData.shedShadowCopy)) G.heldShadow++; e.now++; if (e.g) G.heldGround++; if (e.w) e.w[1] = ++e.frames; return; }
          pend.delete(key);
        } else if (dkey ? newKind(material, dkey) : props.get(material).programs === undefined) {
          const n = { o: object, m: material, scene, fs: scene ? null : frameScene, ds: dkey ? dsSnap(material) : null, cam: camera, rt: renderer.getRenderTarget(), done: false, t: 0, frames: 0, w: null, now: 1, g: !!(material.groundFamily || material.heavyLink) };
          if (G.stats.what.length < 40) G.stats.what.push(n.w = [(object.name || object.type) + '/' + (material.name || material.type), 0, 0]);
          pend.set(key, n); queue.push(n); G.stats.held++; G.heldNow++; if (!scene && !(object.userData && object.userData.shedShadowCopy)) G.heldShadow++; if (n.g) G.heldGround++;
          if (newNow.length < 12) newNow.push((object.name || object.type) + '/' + (material.name || material.type) + ((material.userData && material.userData.progOwner) ? ' <' + [].concat(material.userData.progOwner)[0] + '>' : ''));
          return;
        }
      } else if (opt.kinds && material && !opt.on() && (material.isMeshDepthMaterial || material.isMeshDistanceMaterial) && opt.scenes().indexOf(scene || frameScene) >= 0) newKind(material, kindKey(material, object, scene));
      // (above: A KIND DRAWN WHILE THE GUARD IS OFF IS KNOWN - 16 Dec, the real card: the shed's still casters had only been drawn
      //  behind the loading screen, so the first full shadow pass after it held them all, 1 590 draws, with their programs there)
      return orig.apply(this, arguments);
    };
    // opt.firstUse (?firstuse=1, PERF-LEAD 22 Nov): the held material's linked programs pay three's FIRST USE here
    // (getUniforms: the info logs, the uniforms' locations), in the task that ends the wait, between two frames - and
    // not inside the frame that draws the material first. G.stats.firstUseMs sums what it paid.
    const firstUse = m => { let ms = 0;
      try { const P = props.get(m).programs; if (P) for (const p of P.values()) if (p && typeof p.getUniforms === 'function' && (!p.isReady || p.isReady())) {
        const t = performance.now(); p.getUniforms(); ms += performance.now() - t; } } catch (x) {}
      G.stats.firstUseMs = (G.stats.firstUseMs || 0) + ms; };
    // the held compiles, after the frame (never inside a render: compile() swaps three's render state)
    // PERF-TRACE (23 Nov, the user's "no blue screen, ever"): A MATERIAL WHOSE PROGRAM ALREADY EXISTS HOLDS NO FRAME.
    // The guard holds every material three has no program MAP for - any new material object, also one whose program is
    // linked and in three's cache (a streamer's fresh material for a new tile, a clone). Nothing links; the draw is held
    // one frame all the same (compileAsync's promise answers after the frame), and that frame was not presented: the 07:00
    // journey of 23 Nov, 8 stills of one to three frames in ordinary flight (68-229 ms each), SIX with no link submitted
    // or pending anywhere over them. So the frame's hold is decided AFTER the compiles have been asked for: settle(camera)
    // starts them (what flush did a moment later - flush then finds the queue empty), and a material whose program three
    // answers READY at once (isReady(): one COMPLETION_STATUS read, the poll three makes anyway) is done on the spot - it
    // draws next frame, and its held draws do not count towards holding this one. waitNow / waitGround: the held draws
    // whose program is really not ready (or not asked for yet: the pace's queue) - what the frame's hold reads.
    // Called between the scene pass and the resolve (aa.hold's callback): renderer.render has returned, as for flush.
    const start = (camera, now) => {
      if (!queue.length) return 0;
      const prev = renderer.getRenderTarget();
      let n = 0;
      try {
        let room = opt.pace ? opt.pace() : Infinity;
        if (room !== Infinity && queue.length > 1) queue.sort((a, b) => (a.g ? 0 : 1) - (b.g ? 0 : 1));
        while (queue.length && room-- > 0) {
          const e = queue.shift(); e.t = now;
          try {
            renderer.setRenderTarget(e.rt);
            // (a shadow pass's draw (scene null) is keyed with NO fog - three's empty scene - so its stand-in compiles fogless: under the
            //  lit scene's fog the guard linked the fogged twin, 'readied' the draw, and the pass linked its own key inside the frame -
            //  GATE FRAMECOST's rollout:click links 1 -> 17 on light-slots: the flown model's casters in the roll-out shot's shadow pass)
            //  ...and through the FRAME's camera, not the light's: three gathers the frame's lights (shadowMapEnabled's key bit) by the
            //  main camera's layers before the pass; compiled through the shadow camera the probe read the shadows-off twin (bit 10)
            const tgt = e.scene || e.fs || (opt.shadowScene ? opt.shadowScene() : null), go = () => renderer.compileAsync(standIn(e.o, e.m), opt.kinds && e.cam && e.scene ? e.cam : camera, tgt);
            dsWith(e.m, e.ds, () => !e.scene && tgt && tgt.fog ? fogless(tgt, go) : go()).then(() => { if (opt.firstUse) firstUse(e.m); if (!e.done) { e.done = true; G.stats.ready++; } if (e.w) e.w[2] = Math.round(performance.now() - e.t); }, () => { e.done = true; });
            G.stats.compiles++; n++;
            const p = props.get(e.m).currentProgram;   // (three's compile() has set it; a cached program answers at once)
            if (p && typeof p.isReady === 'function' && p.isReady()) { e.done = true; e.hit = true; G.stats.ready++; G.stats.hits = (G.stats.hits || 0) + 1; G.hitNow += e.now; }
          } catch (x) { e.done = true; }
        }
      } finally { renderer.setRenderTarget(prev); }
      return n;
    };
    G.hitNow = 0; G.waitNow = 0; G.waitGround = 0; G.heldLast = 0; G.flushes = 0;
    G.linking = () => { let n = 0; for (const e of pend.values()) if (!e.done) n++; return n; };   // (the held draws' programs the driver has not finished)
    G.linkingShadow = () => { let n = 0; for (const e of pend.values()) if (!e.done && !e.scene) n++; return n; };   // (...the shadow passes' own)
    G.settle = camera => {
      G.waitNow = 0; G.waitGround = 0;
      if (!G.heldNow) return G;
      start(camera, (typeof performance !== 'undefined' ? performance.now() : Date.now()));
      for (const e of pend.values()) if (!e.done && e.now) { G.waitNow += e.now; if (e.g) G.waitGround += e.now; }
      return G;
    };
    // THE FRAME, AND ONLY THE FRAME (16 Dec): begin() .. flush() is the picture on the screen - a draw left out of it is there in the next
    //  one. A BAKE between two frames (the room's reflection cube, the floor's contact print, a warm-up) is drawn once and kept: the
    //  guard left 903 casters out of every face of the boot's cube - a reflection with no shadows - and all 234 out of the floor's
    //  print. A caller that says begin() has its guard stand down outside it (opt.on reads G.inFrame); a bake links as it always did
    G.inFrame = false;
    G.begin = () => { G.inFrame = true; G.heldNow = 0; G.heldGround = 0; G.heldShadow = 0; G.hitNow = 0; };
    const late = now => { for (const e of pend.values()) if (!e.done && e.t && now - e.t > 20000) { e.done = true; G.stats.timedOut++; } };
    // between two drawn frames (a loading screen that waits for links and draws nothing meanwhile): the paced queue goes on, the counts stay
    G.pump = camera => { const now = (typeof performance !== 'undefined' ? performance.now() : Date.now()); late(now); return start(camera, now); };
    G.flush = camera => {
      const now = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      late(now); for (const e of pend.values()) e.now = 0;   // a link that never reports: drawn (and waited for) rather than gone
      // PERF-TRACE 7 (the user's row 14, the blue frame): a frame in which the guard kept draws OUT says so in the log -
      // how many, and which materials were held for the first time (many at once in the world's scene = a frame of sky)
      // (PERF-LEAD, the merge of 23 Nov: + ground, the ground family's share of them - what ?holdframe=ground still holds a frame for)
      if (G.heldNow > 0) { const FRg = (typeof window !== 'undefined' && window.FLIGHT_REC) || null; if (FRg && FRg.event) FRg.event('guardhold', null, { held: G.heldNow, ground: G.heldGround, hit: G.hitNow, new: newNow.slice() }); }   // (hit: the held draws whose program existed - settle())
      newNow.length = 0;
      G.heldLast = G.heldNow; G.shadowLast = G.heldShadow; G.heldShadow = 0; G.flushes = (G.flushes || 0) + 1;   // LIFT-WHOLE: how many draws the frame just drawn went without (the garage's screen lifts on 0)
      G.heldNow = 0; G.heldGround = 0; G.hitNow = 0; G.inFrame = false;   // (heldGround: the ground family's held draws - ?holdframe=ground)
      return start(camera, now);   // (what settle() did not start: no hold callback set, or the pace's queue)
    };
    return G;
  }
  const api = { depthVariants, fogless, passes, twin, standIn, guard };
  if (typeof window !== 'undefined') window.PROG_WARM = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  return api;
})();
