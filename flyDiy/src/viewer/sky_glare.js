// ============================================================
// THE SUN'S GLARE — the flare over the frame (SKY S7, 2026-09-15).
//
// Not a bloom pass: the resolve pass owns no colour (GATE AA), and a
// frame-wide blur on a 1.25x target buys one thing this does directly.
// What reads as the sun's glare is the SUN: (1) the corona in the dome
// shader (atmo.js, the eye's own 1/theta^2 scatter round a disc ten
// thousand times the sky) and (2) THIS - a soft glow that bleeds over the
// wing's edge, a few ghosts down the line to the frame's centre and a thin
// streak, drawn as additive quads on the canvas after the resolve, in
// display space, and GATED ON OCCLUSION: five rays from the eye toward the
// sun (the centre and four at a third of a degree) against the aeroplane's
// skin, the shed when in it, and the terrain's profile along the sun's
// azimuth - the fraction that gets through is the flare's strength, eased
// so a strut crossing the disc does not blink it. The moon gets a faint one.
//
// Dials: GRAPHICS `sun glare` (off / on, user-facing), F8 atmosphere fold
// `glare` (the corona) / `flare` (the glow) / `ghosts`.
// ============================================================
var SKY_GLARE = (function () {
  'use strict';
  const S = { on: true, glow: 1, ghosts: 1, streak: 1 };
  // GLARE-SEAT (A0 27 Dec, the user's first subject - performance; the user 22:43: remove the glare unless pictures show what it
  // brings): from the SEAT the occlusion ray and its return walked the whole cabin every frame the light was on screen (the 3080's
  // cockpit frame +7 ms of unnamed work), and from a closed cabin every ray came back blocked (the C172: 400 of 400) - so from the
  // seat (o.seat, app.js: the cockpit view) and with the GRAPHICS glare OFF no ray is cast and the glow is gone at once; nothing
  // else reads the glare's answer but the sun rays (post_fx), which read raysVis (RAYS-VIS, below) - the water's glint and the halo walk their own. ?glareray=old: master's rays in both cases.
  const GS = { on: 1, skipped: 0 };
  try { if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('glareray') === 'old') GS.on = 0; } catch (e) {}
  let scene = null, cam = null, ready = false, occluders = () => [], terrainH = null, worldW = null;
  let vis = 0, frame = 0, ndc = { x: 0, y: 0, ok: false };
  // RAYS-VIS (GLARESEAT-2, A0 28 Dec: the user likes the sun rays): post_fx's shafts fade by raysVis, not by the glare's visible. Where the
  // GLARE-SEAT skips the mesh rays (the seat, the glare off) raysVis follows the ground's horizon alone (sunClear, no mesh walk - the shafts'
  // own depth mask hides the cabin and the wing); elsewhere it is visible, as before. Leaving a skip, the glow starts from raysVis.
  let rvis = 0, wasSkip = false;
  // the five rays round the light (a third of a degree apart) and each one's last answer (G1161: one a frame, in turn)
  const SAMPLES = [[0, 0], [0.006, 0], [-0.006, 0], [0, 0.006], [0, -0.006]], seen = [0, 0, 0, 0, 0];
  const quads = [];
  const VERT = `varying vec2 vQ; uniform vec2 uPos, uSize; void main(){ vQ = position.xy; gl_Position = vec4(uPos + position.xy * uSize, 0.0, 1.0); }`;
  const FRAG = `varying vec2 vQ; uniform vec3 uCol; uniform float uI, uKind;
    void main(){
      float r = length(vQ);
      float a;
      if (uKind < 0.5) a = pow(max(0.0, 1.0 - r), 2.5) + 0.35 * pow(max(0.0, 1.0 - r * 0.6), 6.0);        // the glow: a soft core with a wide skirt
      else if (uKind < 1.5) a = smoothstep(1.0, 0.7, r) * (0.55 + 0.45 * smoothstep(0.55, 0.85, r));         // a ghost: a soft disc with a brighter rim
      else a = max(0.0, 1.0 - abs(vQ.y) * 9.0) * pow(max(0.0, 1.0 - abs(vQ.x)), 1.6);                       // the streak
      gl_FragColor = vec4(uCol * uI * a, 1.0);
    }`;
  const _ray = { o: null };
  function init() {
    if (ready || typeof THREE === 'undefined') return ready;
    scene = new THREE.Scene(); cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const geo = new THREE.PlaneGeometry(2, 2);
    const mk = (kind, col, size, t, gain) => {
      const m = new THREE.ShaderMaterial({ userData: { progOwner: 'sky / glare / disc' }, uniforms: { uPos: { value: new THREE.Vector2() }, uSize: { value: new THREE.Vector2(size, size) }, uCol: { value: new THREE.Color(col) }, uI: { value: 0 }, uKind: { value: kind } },
        vertexShader: VERT, fragmentShader: FRAG, transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false, fog: false });
      const q = new THREE.Mesh(geo, m); q.frustumCulled = false; scene.add(q);
      quads.push({ q, m, kind, size, t, gain });
    };
    // the glow at the sun, the ghosts along the line to the centre (t = 0 the sun, 1 the centre), the streak
    mk(0, 0xffe9c8, 0.42, 0, 1.0);
    mk(2, 0xffe2c0, 0.75, 0, 0.35);
    mk(1, 0xffc07a, 0.05, 0.35, 0.10); mk(1, 0x9ad0ff, 0.09, 0.55, 0.07); mk(1, 0xffe08a, 0.03, 0.72, 0.12);
    mk(1, 0x8fffc8, 0.14, 1.15, 0.05); mk(1, 0xff9c9c, 0.06, 1.45, 0.08);
    _ray.o = new THREE.Raycaster(); _ray.o.far = 8000;
    ready = true;
    return true;
  }
  const V3 = () => ((typeof THREE !== 'undefined' && THREE.Vector3) ? new THREE.Vector3() : null);
  const _v = V3(), _d = V3(), _d2 = V3();
  // one ray: the aeroplane / the shed by raycast, the terrain by its profile along the ray
  // A6 (2026-09-20, the playtest: "the sun shows through every material, including non transparent" -
  // the cockpit view): a Raycaster honours material.side, and the skin is FrontSide - from INSIDE the
  // cabin every hit was a back face and the ray came back clear, so the flare shone through the roof.
  // A second ray is cast BACK from 60 m out along the sun toward the eye: it meets the skin's outside
  // face first; a hit short of the eye is an occluder. Glass lets the light through (the windscreen:
  // a transparent material under 0.8 opacity is not an occluder on either ray).
  const _o2 = V3();

  // SUN-HORIZON (b23, the user 26 Dec 22:31 on the Plateau, a low sun, the eye on the ground: "the sun is not entirely hidden behind
  // the hill, which is really odd. It also slightly flickers."): the terrain walks stepped x1.7 (here: ... 965, 1641, 2790 m) and x1.35
  // (app.js's halo) - a hilltop between two points was never seen, some of the five rays hit and some missed (a half glow in front of
  // the hill), and which ones moved with the eye (the flicker). NOW one walk a frame, shared by the glare and the halo: the ground's
  // HORIZON along the light's azimuth, exact - the world's 256 m and 32 m cells by their true ceiling (20_world groundMaxRect: the
  // mesh's highest vertex, the premises' modifiers), a cell whose ceiling cannot rise over what is already found (or over the band
  // under the light the answer needs) skipped, the rest read at the ray's crossings of a world lattice (~0.2 % of the distance, a
  // power of two: where the reads fall moves with the eye continuously, never in jumps), to the world's edge or where nothing higher
  // than the island's summit could still show. The light's disc share over that horizon is continuous in the eye: half a sun over a
  // ridge gives half, and a still eye a still answer. Trees on the ridge do not count (the terrain only, steadily). ?sunhz=0: as before.
  const HZ = { on: 1, W: null, ver: -1, cap: NaN, cells: new Map(), ox: NaN, oy: NaN, oz: NaN, ux: NaN, uz: NaN, fl: NaN, s: -Infinity, n: 0, reads: 0, cellsRead: 0, ms: 0 };
  try { if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('sunhz') === '0') HZ.on = 0; } catch (e) {}
  const HZ_C0 = 256, HZ_C1 = 32, HZ_T0 = 12, HZ_TMAX = 40000, HZ_BAND = 0.0125;   // (the band: under the light, the widest half of a ray fan - the halo's 0.0087 - and some)
  function hzCell(W, lv, ix, iz) {
    const S = lv ? HZ_C1 : HZ_C0, k = lv * 1e12 + (ix + 5e5) * 1e6 + (iz + 5e5);
    let m = HZ.cells.get(k); if (m !== undefined) return m;
    m = W.groundMaxRect(ix * S, iz * S, ix * S + S, iz * S + S); HZ.cellsRead++;
    if (!(m < Infinity)) m = Infinity;
    if (HZ.cells.size > 250000) HZ.cells.clear();
    HZ.cells.set(k, m); return m;
  }
  // the highest the ground can stand anywhere: its ceiling over the whole world (the island header carries hMin, not hMax: island.hMax
  // reads 0 on Jolene), else a declared summit + 80, else 2580 m (the analytic world)
  function hzCap(W) {
    const B = W.bounds;
    if (B && typeof W.groundMaxRect === 'function') { const m = W.groundMaxRect(B.x0, B.z0, B.x1, B.z1); if (m < Infinity) return m; }
    return (W.island && W.island.hMax > 0 ? W.island.hMax : 2500) + 80;
  }
  // the S-cells along the ray from ta to tb, near to far: fn(ix, iz, t0, t1); false from fn stops the walk
  function hzCells(o, ux, uz, S, ta, tb, fn) {
    let t = ta, g = 0;
    while (t < tb && g++ < 100000) {
      const te = t + 1e-6 * (1 + t), ix = Math.floor((o.x + ux * te) / S), iz = Math.floor((o.z + uz * te) / S);
      const nx = ux > 1e-12 ? ((ix + 1) * S - o.x) / ux : ux < -1e-12 ? (ix * S - o.x) / ux : Infinity;
      const nz = uz > 1e-12 ? ((iz + 1) * S - o.z) / uz : uz < -1e-12 ? (iz * S - o.z) / uz : Infinity;
      const t1 = Math.min(tb, Math.max(nx, te), Math.max(nz, te));
      if (fn(ix, iz, t, t1) === false) return false;
      t = t1;
    }
    return true;
  }
  // horizon(o, dir, W): the tangent of the ground's horizon along dir's azimuth from o - exact where it is within HZ_BAND under dir
  // (or over it); under that band it answers the band's floor (all that the light's share needs)
  function horizon(o, dir, W) {
    const hl = Math.hypot(dir.x, dir.z); if (hl < 1e-6) return -Infinity;
    const ux = dir.x / hl, uz = dir.z / hl, fl = dir.y / hl - HZ_BAND;
    const ver = typeof W.groundVer === 'function' ? W.groundVer() : 0;
    if (W !== HZ.W || ver !== HZ.ver) { HZ.W = W; HZ.ver = ver; HZ.cells.clear(); HZ.ox = NaN; HZ.cap = hzCap(W); }
    if (Math.abs(o.x - HZ.ox) < 0.05 && Math.abs(o.y - HZ.oy) < 0.05 && Math.abs(o.z - HZ.oz) < 0.05 && Math.abs(ux - HZ.ux) < 2e-5 && Math.abs(uz - HZ.uz) < 2e-5 && Math.abs(fl - HZ.fl) < 2e-5) return HZ.s;
    const T0 = typeof performance !== 'undefined' ? performance.now() : 0;
    const TH = W.terrainH, oy = o.y, B = W.bounds;
    let best = fl, reads = 0;
    const CAP = HZ.cap;
    let tEnd = HZ_TMAX;
    if (B) {
      if (ux > 1e-9) tEnd = Math.min(tEnd, (B.x1 - o.x) / ux); else if (ux < -1e-9) tEnd = Math.min(tEnd, (B.x0 - o.x) / ux);
      if (uz > 1e-9) tEnd = Math.min(tEnd, (B.z1 - o.z) / uz); else if (uz < -1e-9) tEnd = Math.min(tEnd, (B.z0 - o.z) / uz);
    }
    const at = t => { reads++; const s = (TH(o.x + ux * t, o.z + uz * t) - oy) / t; if (s > best) best = s; };
    const read = (ta, tb) => {   // the ray's crossings of the lattice x = k g, z = k g within [ta, tb], and the two ends
      const g = Math.pow(2, Math.max(0, Math.round(Math.log2(Math.max(1, 0.002 * ta)))));
      at(ta); at(tb);
      if (Math.abs(ux) > 1e-9) { const xa = o.x + ux * ta, xb = o.x + ux * tb; for (let k = Math.ceil(Math.min(xa, xb) / g), k1 = Math.floor(Math.max(xa, xb) / g); k <= k1; k++) { const t = (k * g - o.x) / ux; if (t > ta && t < tb) at(t); } }
      if (Math.abs(uz) > 1e-9) { const za = o.z + uz * ta, zb = o.z + uz * tb; for (let k = Math.ceil(Math.min(za, zb) / g), k1 = Math.floor(Math.max(za, zb) / g); k <= k1; k++) { const t = (k * g - o.z) / uz; if (t > ta && t < tb) at(t); } }
    };
    if (tEnd > HZ_T0) {
      if (typeof W.groundMaxRect === 'function' && W.island) {
        hzCells(o, ux, uz, HZ_C0, HZ_T0, tEnd, (ix, iz, a, b) => {
          if ((CAP - oy) / a <= best) return false;           // nothing further can rise over it
          if ((hzCell(W, 0, ix, iz) - oy) / a <= best) return; // this cell's highest ground cannot
          hzCells(o, ux, uz, HZ_C1, a, b, (jx, jz, c, d) => { if ((hzCell(W, 1, jx, jz) - oy) / c > best) read(c, d); });
        });
      } else {   // (no ceiling - the analytic world: a dense walk, 0.4 % of the distance, 1 m at least)
        for (let t = HZ_T0; t < tEnd && (CAP - oy) / t > best; t += Math.max(1, 0.004 * t)) at(t);
      }
    }
    HZ.ox = o.x; HZ.oy = o.y; HZ.oz = o.z; HZ.ux = ux; HZ.uz = uz; HZ.fl = fl; HZ.s = best;
    HZ.n++; HZ.reads = reads; HZ.ms = typeof performance !== 'undefined' ? performance.now() - T0 : 0;
    return best;
  }
  // sunClear(o, dir, W, half): the share of a light's disc (a fan +-half, in tangent) over the ground's horizon, 0..1, continuous
  // RAYS-VIS (above): the shafts' fade where no mesh ray is cast - the ground's horizon only, eased as the glow is
  function raysOnly(camera, dir) {
    if (!ndc.ok) { rvis *= 0.8; return; }
    const hzW = HZ.on && worldW && terrainH ? worldW : null, t = hzW ? sunClear(camera.position, dir, hzW, 0.006) : 1;
    rvis += (t - rvis) * 0.134;
  }
  function sunClear(o, dir, W, half) {
    const hl = Math.hypot(dir.x, dir.z); if (hl < 1e-6) return dir.y > 0 ? 1 : 0;
    const h = horizon(o, dir, W), s = dir.y / hl;
    return Math.max(0, Math.min(1, (s - h) / (2 * half) + 0.5));
  }
  const solidHit = h => { const m = h.object.material; const mm = Array.isArray(m) ? m[0] : m; return !(mm && mm.transparent && mm.opacity < 0.8); };
  function rayClear(origin, dir, noTerrain) {
    const occ = occluders() || [];
    if (occ.length && _ray.o) {
      // G439 (A5): A RAY THAT CANNOT BE JUDGED IS A BLOCKED ONE. The raycast over
      // the whole shed threw "Cannot read properties of null (reading 'matrixWorld')"
      // ~25 times on every mood change - every SPRITE in the scene (the CG/NP post
      // labels: Sprite.raycast reads raycaster.camera, which this ray never had; it
      // has it now, see update). One bad object must not cost the frame, and a
      // throw must not open the ray: called open, the moon's glow washed the whole
      // field shed white at night (measured, then unmeasured).
      _ray.o.set(origin, dir); _ray.o.far = 8000;
      let hits = null;
      try { hits = _ray.o.intersectObjects(occ, true); } catch (e) { return false; }
      for (const h of hits) if (h.object.visible && h.distance > 0.3 && solidHit(h)) return false;
      _o2.copy(dir).multiplyScalar(60).add(origin); _d2.copy(dir).negate();
      _ray.o.set(_o2, _d2); _ray.o.far = 60 - 0.3;
      try { hits = _ray.o.intersectObjects(occ, true); } catch (e) { return false; }
      for (const h of hits) if (h.object.visible && solidHit(h)) return false;
    }
    if (terrainH && dir.y < 0.35 && !noTerrain) {   // (SUN-HORIZON off: the old walk)
      let t = 40;
      for (let i = 0; i < 14; i++) { const x = origin.x + dir.x * t, y = origin.y + dir.y * t, z = origin.z + dir.z * t; if (terrainH(x, z) > y) return false; t *= 1.7; }
    }
    return true;
  }
  // update(camera, dir (THREE.Vector3 world unit vector), o: { lum (the light's transmittance, 0..1), isMoon, phase, aspect,
  //   seen (NIGHT-SUN: the share of the disc over the eye's horizon, atmo.js discOver - 1 when left out) })
  function update(camera, dir, o) {
    if (!init() || !camera) return;
    if (_ray.o) _ray.o.camera = camera;   // G439: sprites (the CG/NP posts) raycast against the camera; without it they threw
    frame++;
    const lum = o.lum != null ? o.lum : 1;
    // the light's place on screen
    _v.copy(dir).multiplyScalar(5000).add(camera.position).project(camera);
    const behind = _v.z > 1 || dir.dot(camera.getWorldDirection(_d)) < 0;
    ndc.x = _v.x; ndc.y = _v.y; ndc.ok = !behind && Math.abs(_v.x) < 1.6 && Math.abs(_v.y) < 1.6;
    // the occlusion fraction over five rays, eased. G1161 (the cockpit's judder): ONE ray a frame, in turn, the fraction
    // over the last five. All five every third frame cost ~3 ms in that frame from the cockpit - the eye is inside the
    // aeroplane's sphere, so each ray (and its return) walks the baked cabin member by member - a refresh missed every
    // few frames on a 12-15 ms frame. The same light, the same time constant (0.35 per three frames, eased per frame).
    const skip = !!(GS.on && (o.seat || !S.on)); if (!skip && wasSkip) vis = rvis; wasSkip = skip;
    if (skip) { vis = 0; GS.skipped++; raysOnly(camera, dir); }   // GLARE-SEAT: no ray from the seat, none when the glare is off
    else if (ndc.ok) {
      const k = frame % SAMPLES.length, [ax, ay] = SAMPLES[k];
      _d.copy(dir); _d.x += ax; _d.y += ay; _d.normalize();
      const hzW = HZ.on && worldW && terrainH ? worldW : null;   // SUN-HORIZON: the rays judge the meshes, the horizon the ground (the fan's half, 0.006)
      seen[k] = rayClear(camera.position, _d, !!hzW) ? 1 : 0;
      const target = (seen[0] + seen[1] + seen[2] + seen[3] + seen[4]) / SAMPLES.length * (hzW ? sunClear(camera.position, dir, hzW, 0.006) : 1);
      vis += (target - vis) * 0.134;   // 1 - (1 - 0.35)^(1/3)
    } else vis *= 0.8;
    if (!skip) rvis = vis;   // (RAYS-VIS, above)
    const aspect = o.aspect || 1;
    const I = (S.on ? 1 : 0) * vis * (o.seen != null ? Math.max(0, Math.min(1, o.seen)) : 1) * (o.isMoon ? 0.18 * (o.phase || 0) : 1) * Math.pow(Math.max(0.03, Math.min(1, lum)), 0.6);
    // the tint: the light's transmitted colour
    for (const g of quads) {
      const gain = g.kind === 1 ? S.ghosts : g.kind === 2 ? S.streak : S.glow;
      g.m.uniforms.uI.value = I * g.gain * gain * (g.kind === 2 && aspect < 1 ? 0.6 : 1);
      const px = ndc.x * (1 - g.t), py = ndc.y * (1 - g.t);
      g.m.uniforms.uPos.value.set(px, py);
      g.m.uniforms.uSize.value.set(g.size / aspect * (g.kind === 2 ? 2.2 * aspect : 1), g.size);
      if (o.tint && g.kind !== 1) g.m.uniforms.uCol.value.setRGB(0.6 + 0.4 * o.tint[0], 0.6 + 0.4 * o.tint[1], 0.6 + 0.4 * o.tint[2]);
    }
  }
  function render(renderer) {
    if (!ready || !S.on || vis < 0.01 || !ndc.ok) return;
    const ac = renderer.autoClear, rt = renderer.getRenderTarget();
    renderer.autoClear = false; renderer.setRenderTarget(null);
    renderer.render(scene, cam);
    renderer.setRenderTarget(rt); renderer.autoClear = ac;
  }
  // warmList() (WX-WARM, brutus-1 ROUNDTRIP, 24 Dec): the glare's quads draw to the canvas (render: setRenderTarget(null)) in their
  // own scene, which the world's compile never meets; they first drew when the sun came into the roll-out's frame (WS-549: the
  // showcase evening, the sun 6 deg up) and linked in flight - the third of ROUNDTRIP's first-40-frames links. One program for all
  // the quads (one shader pair); warmed whether or not the glare is on now, so turning it on later links nothing either
  function warmList() { return ready ? quads.map(g => ({ m: g.m, to: null })) : []; }
  const API = { S, init, update, render, warmList, setOccluders: f => { occluders = f; }, setTerrain: f => { terrainH = f; }, setWorld: w => { worldW = w; }, horizon, sunClear, HZ, GS, rayClear, get visible() { return vis; }, get raysVis() { return rvis; }, get ndc() { return ndc; } };
  if (typeof window !== 'undefined') window.SKY_GLARE = API;
  return API;
})();
