// ===========================================================================
// THE ROCK MAP — the rocks' far tier as their own image on the ground (2026-09-22,
// the user: "I'm not so sure from far away. Maybe we should have impostor for
// all rocks, or have them simply impact the texture by projecting their own
// image on it?").
// ===========================================================================
// The cover ring plants the shore's rocks (cobbles, the coast scans) as
// instanced meshes within 220 m of the eye and thins them to nothing by then;
// past it the shore was texture again. This draws the rocks' TOP VIEW into a
// map the ground shader reads where the meshes have faded: the same rocks, the
// same places (cover_ring.js placeRocks on the rock species' own stream, read
// again here through rockPlan), as albedo the ground lights like its own.
//
//   ROCK_SPRITES  every rock subject rendered ONCE from above into a slot of an
//                 atlas (an orthographic camera over its footprint, the plain
//                 albedo, the row's `cut` honoured: the sand skirt is the ground's)
//   THE MAP       a 2048 px render target over 2 km round the eye (1 m a texel):
//                 one instanced quad per subject wearing its slot, placed by the
//                 plan's x z yaw size (and the cobbles' tint as instanceColor),
//                 drawn top-down with alpha; re-centred when the eye has moved
//                 350 m; the cells re-planned as they come into range, a budget
//                 a frame, only the mixes that ask (`rockMap` on the mix)
//   THE READ      render_world's island ground hook: t = mix(t, map.rgb, map.a *
//                 (1 - meshK) * edge) after the splat, meshK the cover ring's own
//                 fade law at the fragment's distance (trees.js FADE_VS), so the
//                 meshes thin and the map fills in by the same curve
//
// SAMPLERS: one (uRockMap) on the near ring, the fine tiles and the outer ring
// - 13 / 15 of 16 (tools/sampler_census.js); the premises patch does not read it.
'use strict';
var ROCK_MAP = (() => {
  function make(THREE, ctx) {
    const { renderer, world, cover, camera, gU } = ctx;
    // WS-139 (30 Nov): woken again (dormant behind ?rocks=1 since PERF-CODEX 6963a7236, 21 Nov) and made cheap - the plan's budget 3 -> 1.5 ms
    // a frame and the cells beyond the meshes first (under them the map is hidden); the atlas 2048 -> 1024 px (128 px slots: a 1 m a
    // texel map never reads finer); ctx.px the map's own size (the GRAPHICS row's lean ground: 1024, 2 m a texel)
    const S = { on: true, half: 1000, px: ctx.px || 2048, atlasPx: 1024, recentre: 350, cell: 32, budgetMs: 1.5, slot: 128, bushOpacity: 0.45, off: (typeof location !== 'undefined' && /[?&]rockmap=0/.test(location.search)) };
    // ROCK-DARK (the user, 19 Dec: "the dark patches we need to fix for the rocks ... a blended color, a much lighter color, and much less
    // regular borders"): `keep` how bright a far stone is, a share of the ground's own brightness under it; `mix` how far the ground goes to it
    const TONE = { keep: 0.85, mix: 0.8 };
    if (gU.uRockTone) gU.uRockTone.value.set(TONE.keep, TONE.mix);
    const STAT = { planned: 0, rocks: 0, renders: 0, sprites: 0, lastPlanMs: 0 };
    const plans = new Map();          // 'cx,cz' -> records | null
    let cx0 = NaN, cz0 = NaN, dirty = false, ready = false, complete = false;
    let bakeAt = 0, bakeChecked = false;   // (BLACK ON A WARM RELOAD: the one re-bake's time, and whether the atlas was looked at)

    // ---- the sprites: each subject's top view in a slot ----------------------------------
    const ATLAS = new THREE.WebGLRenderTarget(S.atlasPx, S.atlasPx, { depthBuffer: true, stencilBuffer: false });
    ATLAS.texture.colorSpace = THREE.NoColorSpace; ATLAS.texture.minFilter = THREE.LinearMipmapLinearFilter; ATLAS.texture.generateMipmaps = true;
    const slots = new Map();          // proto key -> { u0, v0, du, dv, r0 }
    const perRow = S.atlasPx / S.slot;
    function bakeSprites() {
      const protos = cover.rockProtos();
      const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
      const sc = new THREE.Scene();
      const old = renderer.getRenderTarget(), oldVp = renderer.getViewport(new THREE.Vector4()), oldSc = renderer.getScissor(new THREE.Vector4()), oldSt = renderer.getScissorTest();
      const oldCol = renderer.getClearColor(new THREE.Color()), oldA = renderer.getClearAlpha();
      renderer.setRenderTarget(ATLAS); renderer.setClearColor(0x000000, 0); renderer.clear();
      let k = 0;
      // G584: THE MATERIALS ARE KEPT FOR THE WHOLE BAKE. One made and disposed per part released its program with
      // it, and the next part linked the same program again - the census: 30 links of 2 programs in one roll-out.
      // Now one material per (map, cut), all alive until the atlas is drawn: the two programs link once each
      const kinds = new Map();
      const spriteMat = (map, cut, card) => {
        const key = (map ? map.uuid : '-') + '|' + (cut > 0 ? cut : 0) + (card ? '|card' : '');
        let m = kinds.get(key);
        // a shrub card: a picture, its SOFT alpha kept (17 Nov, the user on the far bushes: "they should fade better, they should smooth
        // out rather than looking like blotches" - a cut made every sprite a hard-edged blot)
        if (card) { if (!m) { m = MATLIB.make(THREE, 'basic', { map: map || null, toneMapped: false, transparent: true, alphaTest: 0.02, side: THREE.DoubleSide }, 'terrain / rock map / sprite bake (shrub card)'); kinds.set(key, m); } return m; }
        if (!m) {
          m = new THREE.MeshBasicMaterial({ userData: { progOwner: 'terrain / rock map / sprite bake' }, map: map || null, toneMapped: false });
          if (cut > 0) { const uCut = { value: cut }; m.onBeforeCompile = sh => { sh.uniforms.uCut = uCut;
            sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + String.fromCharCode(10) + 'varying float vRockY;').replace('#include <begin_vertex>', '#include <begin_vertex>' + String.fromCharCode(10) + 'vRockY = position.y;');
            sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + String.fromCharCode(10) + 'varying float vRockY; uniform float uCut;').replace('#include <map_fragment>', 'if (vRockY < uCut) discard;' + String.fromCharCode(10) + '#include <map_fragment>'); };
            m.customProgramCacheKey = () => 'rockmap-cut'; }
          kinds.set(key, m);
        }
        return m;
      };
      for (const { c, P } of protos) for (const p of P) {
        if (k >= perRow * perRow) break;
        const card = p.kind === 'cover' ? ((c.tint && c.tint.alpha > 0) ? +c.tint.alpha : 0.3) : 0;
        // a card's footprint from its geometry (built at unit size: the instance scale carries place.size)
        const bbR = () => { let r = 0; for (const part of p.parts) { const g = part.geo; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox; r = Math.max(r, -b.min.x, b.max.x, -b.min.z, b.max.z); } return r || 1; };
        const place = c.place || {}, cut = place.cut || 0, r0 = Math.max(0.05, p.r0 || (card ? bbR() : 1));
        const meshes = p.parts.map(part => new THREE.Mesh(part.geo, spriteMat(part.mat.map, cut, card)));
        sc.clear(); meshes.forEach(m => sc.add(m));
        // from above: right = +x, up = -z (the world's north), the footprint [-r0, r0]
        cam.left = -r0; cam.right = r0; cam.top = r0; cam.bottom = -r0; cam.updateProjectionMatrix();
        cam.position.set(0, 100, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0);
        const i = k % perRow, j = Math.floor(k / perRow), x = i * S.slot, y = j * S.slot;
        { const kp = 1 / renderer.getPixelRatio();   // a render target's rectangle is in ITS OWN pixels, and setViewport / setScissor multiply by the canvas's pixel ratio whatever is bound
          renderer.setViewport(x * kp, y * kp, S.slot * kp, S.slot * kp); renderer.setScissor(x * kp, y * kp, S.slot * kp, S.slot * kp); } renderer.setScissorTest(true);
        renderer.render(sc, cam);
        slots.set(p.key, { u0: x / S.atlasPx, v0: y / S.atlasPx, du: S.slot / S.atlasPx, dv: S.slot / S.atlasPx, r0, proto: p, c });
        k++;
      }
      for (const m of kinds.values()) m.dispose();
      renderer.setRenderTarget(old); renderer.setViewport(oldVp); renderer.setScissor(oldSc); renderer.setScissorTest(oldSt); renderer.setClearColor(oldCol, oldA);
      STAT.sprites = k;
    }

    // ONE LOOK AT THE ATLAS after the first bake (BLACK ON A WARM RELOAD): a sprite is black when nine tenths of its opaque texels are under
    // 6/255 in every channel (the pack's darkest rock is ~11/255 lit flat); more than a quarter of them black -> one re-bake 2 s on
    function lookAtAtlas() {
      const n = STAT.sprites | 0, N = S.atlasPx; if (!n || typeof renderer.readRenderTargetPixelsAsync !== 'function') return;
      const buf = new Uint8Array(N * N * 4);
      let p; try { p = renderer.readRenderTargetPixelsAsync(ATLAS, 0, 0, N, N, buf); } catch (e) { return; }
      Promise.resolve(p).then(() => {
        let seen = 0, black = 0;
        for (let k = 0; k < n; k++) { const x0 = (k % perRow) * S.slot, y0 = Math.floor(k / perRow) * S.slot; let op = 0, dk = 0;
          for (let y = y0; y < y0 + S.slot; y += 2) for (let x = x0; x < x0 + S.slot; x += 2) { const i = (y * N + x) * 4; if (buf[i + 3] < 128) continue; op++; if (buf[i] < 6 && buf[i + 1] < 6 && buf[i + 2] < 6) dk++; }
          if (op > 20) { seen++; if (dk > 0.9 * op) black++; } }
        STAT.blackSprites = black; STAT.seenSprites = seen;
        if (seen && black > 0.25 * seen) { console.warn('rock map: ' + black + ' of ' + seen + ' sprites baked black - once more in 2 s');
          ready = false; bakeAt = (typeof performance !== 'undefined' ? performance.now() : Date.now()) + 2000; STAT.rebakes = (STAT.rebakes | 0) + 1; plans.clear(); dirty = true; complete = false; }
      }).catch(() => {});
    }

    // ---- the map ---------------------------------------------------------------------------
    const MAP = new THREE.WebGLRenderTarget(S.px, S.px, { depthBuffer: false, stencilBuffer: false });
    MAP.texture.colorSpace = THREE.NoColorSpace; MAP.texture.minFilter = THREE.LinearMipmapLinearFilter; MAP.texture.generateMipmaps = true;
    const mapScene = new THREE.Scene();
    const mapCam = new THREE.OrthographicCamera(-S.half, S.half, S.half, -S.half, 1, 4000);
    mapCam.up.set(0, 0, -1);
    const quad = new THREE.PlaneGeometry(1, 1); quad.rotateX(-Math.PI / 2);   // local +y (texture up) -> -z, as the bake
    let meshes = [];
    const T = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), SC = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
    // ONE MATERIAL FOR EVERY SPRITE OF THE MAP (G584): they were identical, made per species and disposed at every
    // rebuild - so a recentre let the program go and linked it again
    // ROCK-DARK: a stone is no longer its picture (near black at 1 m a dot, a round blot where they gather) but a GREY MARK, its own footprint
    // wide (rebuild), soft, its outline broken by a noise fixed to the ground. The grey is a sign, not the colour drawn: the ground's read
    // (render_world) knows it from the bushes by its missing saturation and takes the ground's own brightness there
    const MARK = { grey: [0.22, 0.2, 0.175], wide: 1.3 };   // wide: the quad over the footprint, room for the broken edge
    const mapMat = MATLIB.make(THREE, 'basic', { color: new THREE.Color().setRGB(MARK.grey[0], MARK.grey[1], MARK.grey[2], THREE.LinearSRGBColorSpace), transparent: true, depthTest: false, depthWrite: false, toneMapped: false }, 'terrain / rock map / map');
    mapMat.onBeforeCompile = sh => { const NL = String.fromCharCode(10);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + NL + 'varying vec2 vRkL, vRkW;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>' + NL + 'vRkL = position.xz * ' + (2 * MARK.wide).toFixed(2) + '; vRkW = (instanceMatrix * vec4(position, 1.0)).xz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', ['#include <common>', 'varying vec2 vRkL, vRkW;',
        'float rkH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }',
        'float rkN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(rkH(i), rkH(i + vec2(1.0, 0.0)), f.x), mix(rkH(i + vec2(0.0, 1.0)), rkH(i + vec2(1.0, 1.0)), f.x), f.y); }'].join(NL))
        .replace('#include <map_fragment>', 'float rkE = length(vRkL) + (rkN(vRkW * 0.45) - 0.5) * 0.7 + (rkN(vRkW * 1.3 + 19.0) - 0.5) * 0.5;' + NL +
          'diffuseColor.a *= (1.0 - smoothstep(0.35, 1.0, rkE)) * (1.0 - smoothstep(' + (MARK.wide - 0.25).toFixed(2) + ', ' + MARK.wide.toFixed(2) + ', length(vRkL)));'); };
    mapMat.customProgramCacheKey = () => 'rockmap-mark';
    // the bushes' sprites (17 Nov): at a partial opacity (S.bushOpacity), so a lone sprite is a faint tint and only where they gather
    // does the ground take the bushes' colour - the beds fade out as they thin, no hard patch
    const mapMatBush = MATLIB.make(THREE, 'basic', { map: ATLAS.texture, transparent: true, opacity: S.bushOpacity, depthTest: false, depthWrite: false, toneMapped: false, alphaTest: 0.01 }, 'terrain / rock map / map (bushes)');
    function rebuild() {
      for (const m of meshes) { mapScene.remove(m); m.geometry.dispose(); }
      meshes = [];
      const by = new Map();   // proto key -> records
      let total = 0;
      for (const [key, recs] of plans) { if (!recs) continue;
        for (const r of recs) { let a = by.get(r.p.key); if (!a) { a = []; by.set(r.p.key, a); } a.push(r); total++; } }
      for (const [pk, recs] of by) {
        const sl = slots.get(pk); if (!sl) continue;
        const bush = !!(sl.proto && sl.proto.kind === 'cover'), g = quad.clone();
        const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, sl.u0 + uv.getX(i) * sl.du, sl.v0 + uv.getY(i) * sl.dv);
        const m = new THREE.InstancedMesh(g, bush ? mapMatBush : mapMat, recs.length);
        // (ROCK-DARK: a stone's mark is as long and as wide as the stone, not a square of its longer side)
        const bb = !bush && sl.proto && sl.proto.bb, hx = bush ? sl.r0 : MARK.wide * (bb ? (bb[3] - bb[0]) / 2 : sl.r0), hz = bush ? sl.r0 : MARK.wide * (bb ? (bb[5] - bb[2]) / 2 : sl.r0);
        let anyCol = false;
        for (let i = 0; i < recs.length; i++) { const r = recs[i];
          Q.setFromAxisAngle(UP, r.yaw); V.set(r.x, 0, r.z); SC.set(2 * hx * r.s, 1, 2 * hz * r.s);
          T.compose(V, Q, SC); m.setMatrixAt(i, T);
          if (bush && r.col) anyCol = true; }   // (a stone's mark has one colour)
        if (anyCol) { const col = new Float32Array(recs.length * 3); for (let i = 0; i < recs.length; i++) { const c = recs[i].col || [1, 1, 1]; col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2]; }
          m.instanceColor = new THREE.InstancedBufferAttribute(col, 3); }
        m.frustumCulled = false; m.instanceMatrix.needsUpdate = true;
        mapScene.add(m); meshes.push(m);
      }
      STAT.rocks = total;
    }
    function render() {
      const old = renderer.getRenderTarget(), oldCol = renderer.getClearColor(new THREE.Color()), oldA = renderer.getClearAlpha();
      mapCam.position.set(cx0, 2000, cz0); mapCam.lookAt(cx0, 0, cz0); mapCam.updateMatrixWorld();
      renderer.setRenderTarget(MAP); renderer.setClearColor(0x000000, 0); renderer.clear();
      renderer.render(mapScene, mapCam);
      renderer.setRenderTarget(old); renderer.setClearColor(oldCol, oldA);
      STAT.renders++;
      // the rect the ground reads: x0 z0 size on
      gU.uRockRect.value.set(cx0 - S.half, cz0 - S.half, 2 * S.half, 1);
    }

    // ---- per frame -------------------------------------------------------------------------
    // NO MAP WITH THE GROUND COVER OFF (DEFAULTS-1, A0 16 Dec): with the menu's cover row on 'off' no rock ever stands near the eye, so a mark
    // far off would turn into nothing on the way there. The map sleeps: nothing planned, baked, drawn or read, and its two targets never
    // reach the card (three allocates a target at its first draw: ~31 MB at 2048). The row is live: cover on again wakes it next frame
    const asleep = () => { const c = cover && cover.get ? cover.get() : null; return !!c && c.on === false; };
    function update() {
      if (!S.on || S.off || asleep()) { gU.uRockRect.value.w = 0; if (asleep()) cx0 = cz0 = NaN; return; }
      // A BAKE BEFORE ITS MAPS IS BLACK (G437's trap, met again here: the first atlas was black blobs on the shore):
      // the sprites bake once every rock subject's texture has an image, not before
      // BLACK ON A WARM RELOAD (airfields' stills 23 Dec, w13's threshold: the far boulders flat black blobs on the second load, ~14 s after
      // the teleport - the first load was right): 'has an image' let a reload whose pictures come from the cache bake before they were USABLE
      // (a 1 px stand-in, or not yet on the GPU). Now: every map's image is a real picture (over 1 px; a compressed one has its mips), each is
      // put on the GPU first (renderer.initTexture), and the atlas is LOOKED AT once after the bake (an async read, no stall): if most of the
      // baked sprites are black, it is baked once more 2 s later and the map redrawn
      if (!ready) { if (bakeAt && (typeof performance !== 'undefined' ? performance.now() : Date.now()) < bakeAt) return;
        const protos = cover.rockProtos(); if (!protos.length) return;
        const maps = []; for (const { P } of protos) for (const p of P) for (const part of p.parts) { const m = part.mat.map; if (m && !maps.includes(m)) maps.push(m); }
        const usable = m => { const im = m.image; if (!im || !(m.version > 0)) return false;   // (version 0: needsUpdate never set - three would bind an empty texture)
          if (m.isCompressedTexture) return !!(m.mipmaps && m.mipmaps.length);
          const w = im.naturalWidth || im.videoWidth || im.width || 0; return w > 1 && im.complete !== false; };
        if (!maps.every(usable)) return;
        if (renderer.initTexture) for (const m of maps) { try { renderer.initTexture(m); } catch (e) {} }
        try { bakeSprites(); } catch (e) { console.warn('rock map: the sprites did not bake', e); S.on = false; return; } gU.uRockMap.value = MAP.texture; ready = true;
        if (!bakeChecked) { bakeChecked = true; lookAtAtlas(); } }
      const ex = camera.position.x, ez = camera.position.z;
      if (!(Math.hypot(ex - cx0, ez - cz0) <= S.recentre)) {
        cx0 = ex; cz0 = ez; dirty = true; complete = false;
        for (const key of [...plans.keys()]) { const [cx, cz] = key.split(',').map(Number); if (Math.hypot((cx + 0.5) * S.cell - cx0, (cz + 0.5) * S.cell - cz0) > S.half + 400) plans.delete(key); }
      }
      // the cells within the rect, nearest first, a budget a frame - and NOTHING once they are all
      // planned (PERF 2026-09-23: the rings were walked as full squares filtered to their edge, ~48 000
      // keys built and looked up every frame of the flight after the last cell was planned: 1.2 ms)
      const t0 = performance.now(), C = S.cell, n = Math.ceil(S.half / C) + 1;
      const cxc = Math.floor(cx0 / C), czc = Math.floor(cz0 / C);
      let planned = 0, cut = false;
      if (!complete) {
        const visit = (dx, dz) => {
          const key = (cxc + dx) + ',' + (czc + dz); if (plans.has(key)) return true;
          if (performance.now() - t0 > S.budgetMs) { cut = true; return false; }
          const recs = cover.rockPlan(cxc + dx, czc + dz);
          plans.set(key, recs && recs.length ? recs : null); planned++; STAT.planned++;
          if (recs && recs.length) dirty = true;
          return true;
        };
        // the rings beyond the meshes' half reach first, then the ones under them (WS-139: the map shows where the meshes thin)
        const cs0 = cover.get ? cover.get() : {}, rIn = Math.min(n, Math.floor((cs0.reach || 220) / 2 / C)), order = [];
        for (let r = rIn; r <= n; r++) order.push(r); for (let r = 0; r < rIn; r++) order.push(r);
        outer: for (const r of order) {
          if (!r) { if (!visit(0, 0)) break; continue; }
          // the ring's edge only, in the order the square walk met it (row by row)
          for (let dz = -r; dz <= r; dz++) {
            if (dz === -r || dz === r) { for (let dx = -r; dx <= r; dx++) if (!visit(dx, dz)) break outer; }
            else { if (!visit(-r, dz) || !visit(r, dz)) break outer; }
          }
        }
        if (!cut) complete = true;
      }
      STAT.lastPlanMs = performance.now() - t0;
      if (dirty && !planned) { rebuild(); render(); dirty = false; }   // once the frame has nothing left to plan
      else if (dirty && STAT.renders === 0) { rebuild(); render(); }   // and the first picture as soon as there is one
      // the mesh fade law (the cover ring's) for the read: near, reach, taper, aglK
      // the ring's own fade law, read from it: near, reach, taper, and the height term - times 0 when the ring
      // plants no rocks at all (F8's `rocks` at 0, the ablation: the map then stands alone instead of being
      // suppressed by meshes that are not there - 2026-09-22, the user: "I see nothing on the right side either")
      const cs = cover.get ? cover.get() : {}, st = cover.stat ? cover.stat() : {};
      const aglK = st.aglK === undefined ? 1 : st.aglK;
      gU.uRockFade.value.set(cs.near || 50, cs.reach || 220, cs.taper === undefined ? 0.5 : cs.taper, (cs.rocks === 0 ? 0 : aglK));
    }
    const api = { get: () => Object.assign({}, S), stat: () => Object.assign({ plans: plans.size, asleep: asleep() }, STAT),
      // (ROCK-DARK: the two strengths, live - the rig's and the editor's)
      tone: o => { if (o) Object.assign(TONE, o); if (gU.uRockTone) gU.uRockTone.value.set(TONE.keep, TONE.mix); return Object.assign({}, TONE); },
      set: o => { Object.assign(S, o || {}); complete = false; if (o && o.bushOpacity !== undefined) { mapMatBush.opacity = +S.bushOpacity; dirty = true; } return api.get(); },
      // B9 (G1020): the map's programs, to compile before its first render (the one loading): its sprites are
      // instanced, the stones' mark and the bushes' picture (with and without a colour) - programs that linked on the first flight frames
      warm: () => { if (asleep()) return null;   // (the cover off: they link when the row wakes the map)
        const g = new THREE.Scene(), a = new THREE.InstancedMesh(quad, mapMat, 1), b = new THREE.InstancedMesh(quad, mapMatBush, 1), c = new THREE.InstancedMesh(quad, mapMatBush, 1);
        c.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3), 3);   // (WS-139: the bushes' sprites too)
        a.frustumCulled = b.frustumCulled = c.frustumCulled = false; g.add(a); g.add(b); g.add(c); return { scene: g, target: MAP }; },
                  replan: () => { plans.clear(); dirty = true; complete = false; }, atlas: () => ATLAS.texture, map: () => MAP.texture, rt: () => MAP, atlasRT: () => ATLAS,
                  // the instrument: the map's coverage over a box in WORLD metres (the rigs read it; trace before hypothesis)
                  probe: (x0, z0, side) => { const n = Math.max(1, Math.round(side)); const buf = new Uint8Array(n * n * 4);
                    const u = Math.round((x0 - (cx0 - S.half)) / (2 * S.half) * S.px), v = Math.round((z0 - (cz0 - S.half)) / (2 * S.half) * S.px);
                    try { renderer.readRenderTargetPixels(MAP, u, S.px - v - n, n, n, buf); } catch (e) { return { err: e.message }; }
                    let a = 0, amax = 0, lit = 0, rgb = [0, 0, 0];
                    for (let i = 0; i < n * n; i++) { const A = buf[i * 4 + 3] / 255; a += A; if (A > amax) amax = A; if (A > 0.1) { lit++; rgb[0] += buf[i * 4]; rgb[1] += buf[i * 4 + 1]; rgb[2] += buf[i * 4 + 2]; } }
                    return { n: n * n, aMean: +(a / (n * n)).toFixed(3), aMax: +amax.toFixed(3), lit, rgbLit: lit ? rgb.map(c => Math.round(c / lit)) : null }; } };
    return { update, api };
  }
  return { make };
})();
if (typeof window !== 'undefined') window.ROCK_MAP = ROCK_MAP;
