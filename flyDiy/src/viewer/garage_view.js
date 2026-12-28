// ============================================================================
// garage_view.js — THE WORLD OUT OF THE HANGAR'S DOOR, COOKED (GARAGE-VIEW, 22 Nov 2026)
//
// The user, 22 Nov: "the world outside keeps being really, really ugly ... recreate as accurately as possible the real
// world, including with its nice ground shading ... and the accurate distances for everything. It will measure in the
// world what are the distances ... something which looks as close as possible to the game, but without costing much on
// the garage."
//
// What stood outside the club hangar and the large hangar was drawn by hand in hangar.js (a flat field, the strip and
// the aprons through the analytic field's quarter turn - 41 degrees off Jolene's real sheds - box cars, a ring of tree
// cards). This is the MEASURED world instead, cooked once by tools/garage_view/ (measure.js, census.js, capture.js,
// ground_merge.js, cook.js) into one scene both sheds share:
//   ground   the game's own terrain heights, wearing the game's own ground seen from above (two resolutions: about a
//            centimetre a texel in front of each door, the whole pavement under it), then the land out to the skyline
//   trees    every tree the game draws within 700 m, at its place, height and sink, as a card of its species' own
//            impostor sheet (the game draws impostors past 30 m: the nearest tree is 62 m from a door), lit by the sun
//            through the sheet's own normals
//   props    the buildings and the vehicles near, the game's own shapes
//   far      everything past 700 m (the far forest, the ridges, the summits) as one band of the game's own pixels
// The SKY, the clouds, the sun and the hour stay the room's (hangar.js applyDay: the game's atmosphere in the shed's
// frame). The scene is static geometry: 6-8 draws, 4 small programs, no per-frame work but one haze colour.
//
//   GARAGE_VIEW.find(world, field, shed) -> Promise<row | null>  the cooked scene for a room: src/core/garage_view_packs.json
//                                          (tools/garage_view/install.js writes it: one row an airfield, the sheds it serves)
//   GARAGE_VIEW.load(base)              -> Promise<pack>  scene.json + scene.bin + its pictures, off the main path (the room
//                                          stands without it: it arrives behind the first garage view)
//   GARAGE_VIEW.build(THREE, pack, o)   -> { group, mats, stats, update(day), dispose() }
//                                          o.shed { x, y, z, ry } the room's shed in the world (its TRUE yaw); the group is
//                                          the scene in the room's frame (the door at local -x, the floor at y 0)
//                                          o.outdoor(mat) the room's own list of outdoor materials (lit off the sky's probe)
//   GARAGE_VIEW.S                       the dials (the sky's gain, the haze, the cards' gain, the apron's step under the sill)
// ============================================================================
'use strict';
var GARAGE_VIEW = (() => {
  const S = {
    sill: -0.02,        // the scene under the room's floor by this much (hangar.js Y_APRON: the sill is a step, nothing coplanar)
    hemi: 2.0,          // the sky's light over the alps anchor (render_world's island row: hemi 0.55 over 0.274), as the WORLD lights its ground
    hemiUnder: 0.0,     // a gain of its own under a cloud, over the game's law (clouds.js hemiUnder, taken in update), 0 until judged
    gnd: [0.10, 0.11, 0.07],   // the land's mean albedo (linear): what the ground throws back up under a card or an eave (sky_light groundHalf)
    haze: 1.6,          // the haze's colour: the sky's mean radiance x this (the horizon is brighter than the mean)
    env: 0.7,           // the sky's light by the world's environment map, over its hemisphere light (measured 22 Nov against the game's shots: the apron
                        // 18 % short in blue, 4 % in red by day - what a second, sky-coloured ambient of 0.7 x the hemisphere's gives). BY DAY ONLY: it
                        // fades with the sun (whole from 14 deg up, none under -2: at golden hour 0.45 measured best, at night it doubled the ground)
    hazeK: 1.3e-4,      // its density (1 / m): the far ridges fade into the sky as the game's aerial perspective fades them
    unit: Math.PI,      // THE WORLD'S UNIT (render_world LIGHT_UNIT): the scene is lit as the world lights its ground. At the room's own unit (1) the
                        // shade fell into the tone curve's toe (22 Nov: the apron black under a cloud, where the game shows it blue-grey)
    cloudFar: 0.6,      // far from the shed the sun is the SKY's mean (1 - this x the cover), not the one cloud over the door: the game's cloud shadow is a patch
    cloudR: [60, 420],  // ...from the door's cloud to the mean, over these metres
    expose: 1,          // THE GAME'S EXPOSURE THROUGH THE DOOR (the user, 22 Nov: "the sky is absolutely not the same thing ... why are we not just
                        // using the same method?"): 1 = what stands outdoors (this scene, the sky, the clouds) is shown as the game shows it - the world's
                        // light x the world's exposure over the room's (the room's renderer keeps its lamps' exposure for the room itself); 0 = at the
                        // room's own level (a sky at a quarter of the game's by day, near black at night)
    cloudPass: 1,       // the clouds through the door by the GAME's pass (clouds.js draw: the half-size march, its history, the composite) - the same
                        // programs the flight draws with; 0 = the room's own cloud sphere (one march a pixel, no history: grainy)
    lamps: 2.5,         // the room's lamps on what stands outside the door (the light that spills out at night): a gain on their own candela
    treeCut: 0.40, treeAlpha: 6, treeSoft: 4,   // the cards' coverage by the game's own curve (render_world impostorMat: (a - cut) x gain + 0.5, softer far)
    treeGain: 1.65,      // the cards' gain: the game lights a leaf by its environment too (measured 22 Nov at noon: the cards a third of the game's against the sky)
    shadow: 0.92,       // the shed's own shadow on the apron: this much of the SUN's share of the light goes (the sky's stays)
  };
  const NL = String.fromCharCode(10);
  // THE SCENE'S LIGHT IS THE WORLD'S, NOT THE ROOM'S (the first garage pictures, 22 Nov: the apron came out warm and four times too
  // bright against the sky - the room's lamps and its probe were lighting the outdoors, as they light hangar.js's own slab). The
  // scene's materials are UNLIT for three and carry the day themselves: the sun (the room's key: its colour and strength, the cloud's
  // transmittance in it) on N.L, and the sky's hemisphere (sky_light.js's own law: K_HEMI x the sky's irradiance x the island's gain,
  // the ground's half below) - the two lights the world's ground is lit by, in the units the room's sky dome is drawn in. No lamp,
  // no probe, no shadow map: one small program (two with the cards' normal map).
  const U = { sun: { value: null }, sky: { value: null }, gnd: { value: null }, dir: { value: null }, haze: { value: null }, cloud: { value: null }, ex: { value: 1 }, tree: { value: null },
    lamp: { value: null }, lampC: { value: null }, lampK: { value: null }, door: { value: null }, room: { value: null } };
  // THE ROOM'S LAMPS ON WHAT STANDS OUTSIDE (the user, 22 Nov: "I'm not too sure why you have disabled the lights in the garage ... you're
  // gonna have to have them on at night"): the light that spills out of the door, by the room's own fittings
  const LAMP_GLSL = [
    "// THE ROOM'S LAMPS THROUGH THE DOOR: three's own spot law for each fitting (candela over d2, the cone, the cut-off), on what stands",
    "// outside - a ray from the ground to the lamp must cross the door's opening (its frame is the only shadow). At the ROOM's level:",
    "// the lamps are the room's light, the outdoor exposure does not touch them.",
    "uniform vec4 uGvLamp[5]; uniform vec3 uGvLampC; uniform vec4 uGvLampK; uniform vec4 uGvDoor; varying vec3 vGvP;",
    "vec3 gvLamps(vec3 n) {",
    "  vec3 e = vec3(0.0);",
    "  for (int i = 0; i < 5; i++) { vec4 Lp = uGvLamp[i]; if (Lp.w <= 0.0) continue;",
    "    vec3 d = Lp.xyz - vGvP; float r2 = dot(d, d), r = sqrt(r2); if (r > uGvLampK.z || d.x < 0.01) continue;",
    "    float t = (uGvDoor.x - vGvP.x) / d.x; vec3 c = vGvP + d * t;",
    "    if (t < 0.0 || t > 1.0 || abs(c.z - uGvDoor.w) > uGvDoor.y || c.y > uGvDoor.z) continue;",
    "    float q = r / uGvLampK.z, win = clamp(1.0 - q * q * q * q, 0.0, 1.0);",
    "    e += Lp.w * smoothstep(uGvLampK.x, uGvLampK.y, d.y / r) * win * win * max(dot(n, d / r), 0.0) / max(r2, 0.01); }",
    "  return uGvLampC * e * RECIPROCAL_PI * uGvLampK.w; }"].join(NL);
  const lit = (THREE, mat, nrm) => {
    mat.onBeforeCompile = sh => {
      sh.uniforms.uGvSun = U.sun; sh.uniforms.uGvSky = U.sky; sh.uniforms.uGvGnd = U.gnd; sh.uniforms.uGvDir = U.dir; sh.uniforms.uGvHaze = U.haze; sh.uniforms.uGvCloud = U.cloud; sh.uniforms.uGvEx = U.ex; if (nrm) sh.uniforms.uGvTree = U.tree;
      if (!nrm) { sh.uniforms.uGvLamp = U.lamp; sh.uniforms.uGvLampC = U.lampC; sh.uniforms.uGvLampK = U.lampK; sh.uniforms.uGvDoor = U.door; sh.uniforms.uGvRoom = U.room; }
      if (nrm) sh.uniforms.uGvNrm = { value: nrm };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + NL + 'varying float vGvDist;' + NL + 'varying vec3 vGvN;' + (nrm ? '' : NL + 'uniform mat4 uGvRoom;' + NL + 'varying vec3 vGvP;'))
        .replace('#include <project_vertex>', '#include <project_vertex>' + NL + '  vGvDist = length(mvPosition.xyz);' + NL + '  vGvN = normalize(mat3(modelMatrix) * normal);' + (nrm ? '' : NL + '  vGvP = (uGvRoom * vec4(transformed, 1.0)).xyz;'));
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + NL + 'varying float vGvDist;' + NL + 'varying vec3 vGvN;' + NL +
          'uniform vec3 uGvSun, uGvSky, uGvGnd, uGvDir;' + NL + 'uniform vec4 uGvHaze, uGvCloud;' + NL + 'uniform float uGvEx;' + (nrm ? NL + 'uniform sampler2D uGvNrm;' + NL + 'uniform vec4 uGvTree;' : NL + LAMP_GLSL))
        // (a card's coverage by the game's own curve, before the cut: the sheet's raw coverage cut at a half drew the trees skinny)
        .replace('#include <alphatest_fragment>', (nrm ? '  diffuseColor.a = clamp((diffuseColor.a - uGvTree.x) * uGvTree.y / mix(1.0, uGvTree.z, smoothstep(150.0, 600.0, vGvDist)) + 0.5, 0.0, 1.0);' + NL : '') + '#include <alphatest_fragment>')
        .replace('#include <opaque_fragment>', [
          '  vec3 gvN = normalize(vGvN);',
          // a card: its sheet's normal (right, up, toward the eye) stood in the card's own frame (the card is upright: its right = up x its face)
          nrm ? '  { vec3 t = texture2D(uGvNrm, vMapUv).xyz * 2.0 - 1.0; vec3 f = normalize(vec3(gvN.x, 0.0, gvN.z)); vec3 r = normalize(cross(vec3(0.0, 1.0, 0.0), f)); gvN = normalize(t.x * r + t.y * vec3(0.0, 1.0, 0.0) + t.z * f); }' : '',
          // (a card is leaves: the game's own WRAP past the terminator, trees.js LEAF_TERMS - a leaf is thin and its normal a fiction)
          nrm ? '  float gvL = dot(gvN, uGvDir); gvL = max(gvL, 0.0) + (max(0.0, (gvL + 0.8) / 1.8) - max(0.0, gvL));' : '  float gvL = max(dot(gvN, uGvDir), 0.0);',
          // (the sun through the cloud over the DOOR near, through the sky's mean far: uGvCloud = here, far, r0, r1)
          '  gvL *= mix(uGvCloud.x, uGvCloud.y, smoothstep(uGvCloud.z, uGvCloud.w, vGvDist));',
          nrm ? '  outgoingLight = diffuseColor.rgb * (uGvSun * gvL + mix(uGvGnd, uGvSky, gvN.y * 0.5 + 0.5)) * uGvEx;'
              : '  outgoingLight = diffuseColor.rgb * ((uGvSun * gvL + mix(uGvGnd, uGvSky, gvN.y * 0.5 + 0.5)) * uGvEx + gvLamps(gvN));',
          '#include <opaque_fragment>',
          '  gl_FragColor.rgb = mix(uGvHaze.rgb * uGvEx, gl_FragColor.rgb, exp(-vGvDist * uGvHaze.w));'].join(NL));
    };
    mat.customProgramCacheKey = () => 'gview-lit' + (nrm ? '-n' : '');
    return mat;
  };

  // ---- the pack list: fetched once; a room without a row keeps its own outdoors --------------------------------------------
  let LIST = null;
  const BASE = () => (typeof window !== 'undefined' && window.FLYDIY_ASSET_BASE) || '';
  function find(world, field, shed) {
    if (!LIST) LIST = fetch(BASE() + 'src/core/garage_view_packs.json').then(r => (r.ok ? r.json() : { packs: [] })).catch(() => ({ packs: [] }));
    return LIST.then(P => (P.packs || []).find(p => p.world === world && p.field === field && (p.sheds || []).some(s => s.id === shed)) || null);
  }
  // ---- the pack ------------------------------------------------------------------------------------------------------
  async function load(base, THREE) {
    const A = u => (window.FLYDIY_ADDR ? window.FLYDIY_ADDR(u) : u);   // (PICADDR: the one address - the cooked files are rewritten in place)
    const J = await (await fetch(A(base + 'scene.json'))).json();
    const buf = await (await fetch(A(base + 'scene.bin'))).arrayBuffer();
    const tex = {};
    const dress = (t, T) => { t.flipY = false; t.colorSpace = T.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = T.mirror ? THREE.MirroredRepeatWrapping : THREE.ClampToEdgeWrapping;   // (mirror: the wide ground past its own picture, cook.js) t.magFilter = THREE.LinearFilter;
      t.anisotropy = (typeof window !== 'undefined' && window.FLYDIY_ANISO) || 8; return t; };
    const st = { ktx2: 0, plain: 0 };
    await Promise.all(Object.keys(J.textures || {}).map(async k => {
      const T = J.textures[k];
      // THE KTX2 TWIN (tools/garage_view/ktx2.js): transcoded in a worker to the GPU's own blocks, its mips inside - a quarter of
      // the plain picture's memory and no decode or mip on the frame. KTX2.off says when the page cannot (?ktx2=0, no format)
      if (T.ktx2 && typeof KTX2 !== 'undefined' && !KTX2.off('gview')) {
        try { const r = await KTX2.load(A(base + T.ktx2), 'gview'), t = dress(new THREE.CompressedTexture(r.mipmaps, r.width, r.height, r.format, r.type), T);
          t.generateMipmaps = false; t.minFilter = r.mipmaps.length > 1 ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.needsUpdate = true; tex[k] = t; st.ktx2++; return; } catch (e) { /* the plain picture */ }
      }
      const blob = await (await fetch(A(base + T.file))).blob();
      // decoded off the main thread; the rows as the file has them (flipY is the texture's own, set below)
      const bmp = await createImageBitmap(blob, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
      const t = dress(new THREE.Texture(bmp), T); t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; tex[k] = t; st.plain++;
    }));
    return { J, buf, tex, base, pictures: st };
  }

  // ---- WS-055: THE ROOM'S FLOOR, AND THE GROUND HELD UNDER IT -----------------------------------------------------------
  // roomFloor(dims) -> { x0, x1, z0, z1 } the room's slab in its own frame (the door at -x): the hall's HD x HW, and a gallery
  // `lean` deep outside its +z wall (the large hangar's offices, DERELICT_GEN's lean-to) - null without dims
  function roomFloor(d) {
    if (!d || !(d.HD > 0) || !(d.HW > 0)) return null;
    return { x0: -d.HD, x1: d.HD, z0: -d.HW, z1: d.HW + (d.lean > 0 ? +d.lean : 0) };
  }
  // THE SHED'S SHADOW ON THE GROUND, as a shape (the room's frame): the block's hull thrown along the light d (toward the light),
  // LESS the room's own floor F { x0, x1, z0, z1 } - four convex pieces round it, SH_N points each, a piece's last point repeated.
  // (16 Dec 2026, the user: "the ground looks really dark here": the sheet lay 4 mm under the floor and trusted it to hide the sheet,
  // but the sheet's polygonOffset (it must win over the apron) beats 4 mm at a floor's angle: the whole floor INDOORS was multiplied
  // by what is left of the light without the sun, so the lamps went dark with it. Nothing of it stands indoors now.)
  const SH_N = 14;
  const shadowIndex = () => { const I = []; for (let p = 0; p < 4; p++) for (let i = 1; i < SH_N - 1; i++) I.push(p * SH_N, p * SH_N + i, p * SH_N + i + 1); return I; };
  function shadowShape(d, D, F, y) {
    // the block's top points thrown to the ground (a point at height h lands h / d.y along the light, capped at 400 m), and the
    // footprint's corners: their hull
    const P = [], add = (x, h, z) => { const t = Math.min(400, h / d[1]); P.push([x - d[0] * t, z - d[2] * t]); };
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { add(sx * D.HD, 0, sz * D.HW); add(sx * D.HD, D.EAVE, sz * D.HW); }
    add(-D.HD, D.RIDGE || D.EAVE + 2.6, 0); add(D.HD, D.RIDGE || D.EAVE + 2.6, 0);
    P.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o2, a, b) => (a[0] - o2[0]) * (b[1] - o2[1]) - (a[1] - o2[1]) * (b[0] - o2[0]), lo = [], up = [];
    for (const p of P) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
    const H = lo.slice(0, -1).concat(up.slice(0, -1)), out = new Float32Array(4 * SH_N * 3);
    // the part of a convex polygon where s * (axis k) <= s * v
    const cut = (Q, k, v, s) => { const R = []; for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length], da = s * (a[k] - v), db = s * (b[k] - v);
      if (da <= 0) R.push(a); if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const t = da / (da - db); R.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]); } } return R; };
    const mid = F ? cut(cut(H, 0, F.x0, -1), 0, F.x1, 1) : [];
    const pieces = F ? [cut(H, 0, F.x0, 1), cut(H, 0, F.x1, -1), cut(mid, 1, F.z0, 1), cut(mid, 1, F.z1, -1)] : [H];
    for (let p = 0; p < 4; p++) { const Q = pieces[p] && pieces[p].length > 2 ? pieces[p] : [[0, 0]];
      for (let i = 0; i < SH_N; i++) { const q = Q[Math.min(i, Q.length - 1)], j = 3 * (p * SH_N + i); out[j] = q[0]; out[j + 1] = y; out[j + 2] = q[1]; } }
    return out;
  }
  // underFloor(P, I, R, F, top) -> { pos, n }: every vertex of a triangle whose plan (its box, in the room's frame) reaches over
  // the floor F is held no higher than `top` (the room's y; R = the scene's place in the room: its yaw's cos / sin and position).
  // A copy of P when a vertex moves (n of them), P itself when none does. The triangles outside the floor that share a held
  // vertex lean down to it: the ground round a hall is levelled toward its sill, as a builder levels a pad.
  function underFloor(P, I, R, F, top) {
    const N = P.length / 3, rx = new Float32Array(N), rz = new Float32Array(N), mark = new Uint8Array(N);
    for (let v = 0; v < N; v++) { const x = P[3 * v], z = P[3 * v + 2]; rx[v] = x * R.c - z * R.s + R.x; rz[v] = x * R.s + z * R.c + R.z; }
    for (let t = 0; t + 2 < I.length; t += 3) { const a = I[t], b = I[t + 1], c = I[t + 2];
      if (Math.max(rx[a], rx[b], rx[c]) < F.x0 || Math.min(rx[a], rx[b], rx[c]) > F.x1 || Math.max(rz[a], rz[b], rz[c]) < F.z0 || Math.min(rz[a], rz[b], rz[c]) > F.z1) continue;
      mark[a] = mark[b] = mark[c] = 1; }
    let out = P, n = 0; const yTop = top - R.y;
    for (let v = 0; v < N; v++) if (mark[v] && P[3 * v + 1] > yTop) { if (out === P) out = new Float32Array(P); out[3 * v + 1] = yTop; n++; }
    return { pos: out, n };
  }
  // cutFloor(A, I, R, F) -> { A, I }: a decal LESS the room's floor F: its triangles over the floor dropped, the ones that cross
  // its edge cut along it (A = { name: [array, item size] }, position first; the new corners take every attribute's own mix).
  // (16 Dec 2026: the apron's near picture reaches ~5 m in at the door, 1 cm under the floor, and its polygonOffset beats 1 cm at a
  // floor's angle: the apron was painted over the floor inside the door, as the shed's own shadow was)
  function cutFloor(A, I, R, F) {
    const P = A.position[0], names = Object.keys(A), add = names.map(() => []), idx = []; let N = P.length / 3;
    const X = v => P[3 * v] * R.c - P[3 * v + 2] * R.s + R.x, Z = v => P[3 * v] * R.s + P[3 * v + 2] * R.c + R.z;
    const clip = (Q, k, v, s) => { const O = []; for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length], da = s * (a[k] - v), db = s * (b[k] - v);
      if (da <= 0) O.push(a); if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const t = da / (da - db); O.push(a.map((q, j) => q + t * (b[j] - q))); } } return O; };
    for (let t = 0; t + 2 < I.length; t += 3) { const T = [I[t], I[t + 1], I[t + 2]], Q = T.map((v, j) => [X(v), Z(v), j === 0 ? 1 : 0, j === 1 ? 1 : 0, j === 2 ? 1 : 0]);
      if (Math.max(Q[0][0], Q[1][0], Q[2][0]) <= F.x0 || Math.min(Q[0][0], Q[1][0], Q[2][0]) >= F.x1 || Math.max(Q[0][1], Q[1][1], Q[2][1]) <= F.z0 || Math.min(Q[0][1], Q[1][1], Q[2][1]) >= F.z1) { idx.push(T[0], T[1], T[2]); continue; }
      const mid = clip(clip(Q, 0, F.x0, -1), 0, F.x1, 1);
      for (const p of [clip(Q, 0, F.x0, 1), clip(Q, 0, F.x1, -1), clip(mid, 1, F.z0, 1), clip(mid, 1, F.z1, -1)]) { if (p.length < 3) continue;
        const at = N; for (const q of p) { names.forEach((n, k) => { const a = A[n][0], w = A[n][1]; for (let c = 0; c < w; c++) add[k].push(q[2] * a[w * T[0] + c] + q[3] * a[w * T[1] + c] + q[4] * a[w * T[2] + c]); }); N++; }
        for (let i = 1; i < p.length - 1; i++) idx.push(at, at + i, at + i + 1); } }
    const out = {}; names.forEach((n, k) => { const a = A[n][0], b = new a.constructor(a.length + add[k].length), r = a.constructor === Float32Array ? add[k] : add[k].map(Math.round); b.set(a); b.set(r, a.length); out[n] = [b, A[n][1]]; });
    return { A: out, I: N > 65535 ? new Uint32Array(idx) : new Uint16Array(idx) };
  }

  // ---- the scene, in a shed's room frame ---------------------------------------------------------------------------------
  function build(THREE, pack, o) {
    const J = pack.J, sh = o.shed, group = new THREE.Group(), mats = [], out = o.outdoor || (m => m);
    group.name = 'room:gview'; group.userData.outdoor = true;
    // world -> room: the shed stands at (x, y, z) turned by ry; the scene's own frame is the world about J.origin
    const c = Math.cos(sh.ry), s = Math.sin(sh.ry), dx = J.origin[0] - sh.x, dz = J.origin[2] - sh.z;
    group.rotation.y = -sh.ry; group.position.set(dx * c - dz * s, J.origin[1] - sh.y + S.sill, dx * s + dz * c);
    group.updateMatrix(); group.matrixAutoUpdate = false;
    if (!U.sun.value) { U.sun.value = new THREE.Vector3(0.8, 0.8, 0.8); U.sky.value = new THREE.Vector3(0.15, 0.17, 0.2); U.gnd.value = new THREE.Vector3(0.03, 0.03, 0.02); U.dir.value = new THREE.Vector3(0.3, 0.8, 0.5).normalize(); U.haze.value = new THREE.Vector4(0.2, 0.25, 0.3, S.hazeK); }
    if (!U.cloud.value) U.cloud.value = new THREE.Vector4(1, 1, S.cloudR[0], S.cloudR[1]);
    if (!U.tree.value) U.tree.value = new THREE.Vector4(S.treeCut, S.treeAlpha, S.treeSoft, 0);
    if (!U.lamp.value) { U.lamp.value = [0, 1, 2, 3, 4].map(() => new THREE.Vector4(0, 0, 0, 0)); U.lampC.value = new THREE.Vector3(1, 0.85, 0.63); U.lampK.value = new THREE.Vector4(0.38, 0.7, 26, 0); U.door.value = new THREE.Vector4(-12.5, 12.5, 5.6, 0); U.room.value = new THREE.Matrix4(); }
    // the door's opening (the plane the lamps' light leaves by) and the scene's place in the room's frame (the group's own matrix)
    { const dm = o.dims || {}, dr = o.door || {}; U.door.value.set(-(dm.HD || 12.5), (dr.w || 12) / 2, dr.h || 5, dr.z || 0); U.room.value.copy(group.matrix); }
    const arr = a => a.t === 'f32' ? new Float32Array(pack.buf, a.at, a.n) : a.t === 'u32' ? new Uint32Array(pack.buf, a.at, a.n) : a.t === 'i8' ? new Int8Array(pack.buf, a.at, a.n) : new Uint16Array(pack.buf, a.at, a.n);
    // WS-055 (the user's register: "a sand texture shows through the large hangar"): the scene's ground is the game's terrain, and
    // under a 60 x 50 m hall the terrain is not level - at HOME.2 it rose 0.20 m over the room's slab (77 vertices of ground:mid),
    // the field's sandy ground through the floor. Every ground and decal triangle over the room's floor is held under it
    // (underFloor: a copy of the pack's array, the pack is shared by the airfield's rooms)
    const FL = roomFloor(o.dims), toRoom = { c: Math.cos(sh.ry), s: Math.sin(sh.ry), x: group.position.x, y: group.position.y, z: group.position.z };
    let held = 0;
    const std = (p, nrm) => { const m = lit(THREE, MATLIB.make(THREE, 'basic', Object.assign({ fog: false }, p), 'garage / door view / scene'), nrm || null); mats.push(m); return m; };   // pre-ok: the garage's scene - the shed has no pre-exposure (hangar.js applyDay: LIGHT_RIG.setPre(1)); its light and exposure arrive by uGvSun / uGvSky / uGvEx
    let tris = 0;
    for (const M of J.meshes) {
      if (M.at && Math.hypot(M.at[0] - sh.x, M.at[1] - sh.z) < 12) continue;   // this room's own shed, as the world shows it from outside: not round the room itself
      const g = new THREE.BufferGeometry();
      let pos = arr(M.pos);
      if (FL && (M.kind === 'ground' || M.kind === 'decal')) { const U2 = underFloor(pos, arr(M.idx), toRoom, FL, M.kind === 'decal' ? S.sill / 2 : S.sill); pos = U2.pos; held += U2.n; }
      let nrm = M.nrm && arr(M.nrm), uv = M.uv && arr(M.uv), col = M.col && arr(M.col), idx = arr(M.idx);
      if (FL && M.kind === 'decal') { const A = { position: [pos, 3] }; if (nrm) A.normal = [nrm, 3]; if (uv) A.uv = [uv, 2]; if (col) A.color = [col, 4];
        const K = cutFloor(A, idx, toRoom, FL); pos = K.A.position[0]; idx = K.I; if (nrm) nrm = K.A.normal[0]; if (uv) uv = K.A.uv[0]; if (col) col = K.A.color[0]; }
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      if (nrm) g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3, M.nrm.t === 'i8'));   // (signed bytes, normalised: the bin's diet)
      if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      if (col) g.setAttribute('color', new THREE.BufferAttribute(col, M.kind === 'decal' ? 4 : 3));
      g.setIndex(new THREE.BufferAttribute(idx, 1));
      if (!M.nrm) g.computeVertexNormals();
      g.computeBoundingSphere();
      const map = M.tex ? pack.tex[M.tex] : null;
      let mat;
      if (M.kind === 'decal') mat = std({ map, transparent: true, depthWrite: false, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      else if (M.kind === 'cards') { mat = std({ map, alphaTest: map && M.nrmTex ? 0.01 : (M.alphaTest || 0.5), vertexColors: true, color: new THREE.Color(S.treeGain, S.treeGain, S.treeGain) }, map && M.nrmTex ? pack.tex[M.nrmTex] : null); mat.alphaToCoverage = true; if (!map) { mat.alphaTest = 0; mat.color.setRGB(0.05, 0.09, 0.05); } }
      else if (M.kind === 'ring') mat = std({ vertexColors: true });
      else if (M.kind === 'props') mat = std({ map, side: M.doubleSide ? THREE.DoubleSide : THREE.FrontSide });
      else if (M.kind === 'far') { mat = std({ map, alphaTest: M.alphaTest || 0.5, side: THREE.DoubleSide }); mat.alphaToCoverage = true; }   // the far band: the game's own pixels past 700 m, lit as ground is
      else mat = std(map ? { map } : { color: new THREE.Color(0.12, 0.13, 0.11) });
      const m = new THREE.Mesh(g, mat); m.name = 'gview:' + M.name; m.castShadow = false; m.receiveShadow = false; m.renderOrder = M.kind === 'decal' ? 3 : (M.order || 0);
      m.matrixAutoUpdate = false; m.userData.gview = M.kind; m.userData.progOwner = 'garage / door view / scene'; group.add(m); tris += M.tris;
    }
    // THE SHED'S OWN SHADOW ON THE APRON (the game's door view shows it; the room's key light only shadows the shed's box): the
    // shed's block (its eave box and its ridge) thrown along the light onto the apron - one dark fan, in the ROOM's frame, moved
    // when the light has moved; the room's own footprint is cut out of it (shadowShape), so only the apron wears it
    let shadow = null, shDir = null; const D = o.dims;
    if (D) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(4 * SH_N * 3), 3)); g.setIndex(shadowIndex());
      shadow = new THREE.Mesh(g, MATLIB.make(THREE, 'basic', {   /* pre-ok: a multiply by what is left of the light (a ratio, no radiance of its own) */ color: 0xffffff, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, toneMapped: false, depthWrite: false, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }, 'garage / door view / shadow'));
      shadow.name = 'gview:shadow'; shadow.renderOrder = 4; shadow.frustumCulled = false; shadow.userData.outdoor = true; shadow.visible = false; mats.push(shadow.material); }
    // (f: what is LEFT of the light in the shadow, channel by channel - the sky's share; without it, 1 - k on all three)
    const throwShadow = (d, k, f) => { if (!shadow) return; if (!(d[1] > 0.035) || !(k > 0.01)) { shadow.material.color.setRGB(1, 1, 1); return; }
      if (f) shadow.material.color.setRGB(f[0], f[1], f[2]); else shadow.material.color.setRGB(1 - k, 1 - k, 1 - k);
      if (shDir && d[0] * shDir[0] + d[1] * shDir[1] + d[2] * shDir[2] > 0.99999) return; shDir = d.slice();
      const A = shadow.geometry.attributes.position; A.array.set(shadowShape(d, D, FL, S.sill + 0.016));
      A.needsUpdate = true; };
    const E = [0, 0, 0], lum = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], LAST = { ex: 1, kRoom: 1, exG: 1, world: false, bake: false };
    return { group, shadow, mats,
      // the scene's exposure state ({ ex, exG: the world's exposure over the room's, kRoom: the room's own level, world: the world's lights are in })
      light: () => ({ ex: U.ex.value, exDay: LAST.ex, exG: LAST.exG, kRoom: LAST.kRoom, world: LAST.world, sun: U.sun.value.toArray(), sky: U.sky.value.toArray(), cloud: U.cloud.value.toArray() }),
      // bake(on): the room's own probe is being shot - the scene at the ROOM's level while it is (the room's walls are lit as before)
      bake(on) { LAST.bake = !!on; U.ex.value = on ? LAST.kRoom : LAST.ex; }, stats: { meshes: J.meshes.length, tris, underFloor: held, textures: Object.keys(pack.tex).length, pictures: pack.pictures || null, bytes: pack.buf.byteLength },
      // THE DAY: L = { dir (the light's direction in the room's frame), keyI + keyC (the room's key as sky_light.js set it: the sun
      // or the moon, the cloud's transmittance in it), cloudT, isMoon }. The scene's four colours, in radiance per unit albedo
      update(day, L) {
        if (!day || !L || !L.dir || typeof ATMO === 'undefined' || !ATMO.skyIrradiance || typeof SKY_LIGHT === 'undefined') return;
        const K = SKY_LIGHT.K(); if (K.K_HEMI == null) return;
        const kc = L.keyC ? [L.keyC.r, L.keyC.g, L.keyC.b] : [1, 1, 1], kI = L.keyI || 0, cT = L.cloudT == null ? 1 : L.cloudT, PI = Math.PI;
        ATMO.skyIrradiance(0, day.sun, E);
        const mE = Math.max(E[0], E[1], E[2], 1e-9), hI = K.K_HEMI * lum(E) * S.hemi * (typeof CLOUDS !== 'undefined' && CLOUDS.hemiUnder ? CLOUDS.hemiUnder(cT) : 1) * (1 + S.hemiUnder * (1 - cT)), sc = [E[0] / mE, E[1] / mE, E[2] / mE], dy = Math.max(0, L.dir[1]);
        U.dir.value.set(L.dir[0], L.dir[1], L.dir[2]); U.tree.value.set(S.treeCut, S.treeAlpha, S.treeSoft, 0);
        // the room's lamps as they burn now (hangar.js: each fitting's place in the room, its candela; the cone, the cut-off, the colour)
        { const LL = L.lamps || [], A = U.lamp.value; for (let i = 0; i < 5; i++) { const q = LL[i]; if (q) A[i].set(q[0], q[1], q[2], q[3]); else A[i].set(0, 0, 0, 0); }
          if (L.lampC) U.lampC.value.set(L.lampC[0], L.lampC[1], L.lampC[2]);
          const ang = L.lampAngle || 1.178, pen = L.lampPen == null ? 0.45 : L.lampPen; U.lampK.value.set(Math.cos(ang), Math.cos(ang * (1 - pen)), L.lampDist || 26, S.lamps); }
        // THE WORLD'S OWN LIGHTS for this day, when the room hands them (L.world: render_world WORLD_RIG.lightFor - sky_light's call as the
        // world's dayApply makes it: the key with no cloud in it, the hemisphere with its night floor and its cloud colour, the ground's
        // half, the world's exposure). A Lambert surface's share of a light is its intensity over pi.
        const W = L.world || null;
        if (W && W.sunC && W.hemiC) {
          const elS = Math.asin(Math.max(-1, Math.min(1, day.sun[1]))) * 180 / PI, eT = Math.max(0, Math.min(1, (elS + 2) / 16)), envK = L.isMoon ? 0 : S.env * eT * eT * (3 - 2 * eT);
          const a = W.sunI / PI, h = W.hemiI / PI * (1 + envK), cH = L.isMoon ? 1 : cT, cF = L.isMoon ? 1 : Math.max(cH, 1 - S.cloudFar * Math.max(0, Math.min(1, +day.cloudCover || 0)));
          U.cloud.value.set(cH, cF, S.cloudR[0], S.cloudR[1]);
          U.sun.value.set(W.sunC[0] * a, W.sunC[1] * a, W.sunC[2] * a); U.sky.value.set(W.hemiC[0] * h, W.hemiC[1] * h, W.hemiC[2] * h); U.gnd.value.set(W.gndC[0] * h, W.gndC[1] * h, W.gndC[2] * h);
          const kw = (W.scale || 0) / PI * S.haze; U.haze.value.set(E[0] * kw, E[1] * kw, E[2] * kw, S.hazeK);
          // the exposure: the game's (the world's exposure over the room's) at expose 1, the room's own level (the room's dome scale over the world's) at 0
          const exG = (L.exRoom > 0 && W.exposure > 0) ? W.exposure / L.exRoom : 1, kRoom = (W.scale > 0 && K.K_SUN > 0) ? K.K_SUN / W.scale : 1 / PI, e = Math.max(0, Math.min(1, S.expose));
          LAST.exG = exG; LAST.kRoom = kRoom; LAST.ex = Math.pow(exG, e) * Math.pow(kRoom, 1 - e); LAST.world = true; if (!LAST.bake) U.ex.value = LAST.ex;
          const sp = lum(W.sunC) * W.sunI * Math.max(0, L.dir[1]) * cH, kp = lum(W.hemiC) * W.hemiI, sI = W.sunI * Math.max(0, L.dir[1]) * cH;
          throwShadow(L.dir, sp + kp > 0 ? S.shadow * sp / (sp + kp) : 0, [0, 1, 2].map(c => { const su = W.sunC[c] * sI, sk = W.hemiC[c] * W.hemiI; return su + sk > 0 ? 1 - S.shadow * su / (su + sk) : 1; }));
          return;
        }
        LAST.world = false; LAST.ex = 1; LAST.kRoom = 1; LAST.exG = 1; U.ex.value = 1;
        // the sun with NO cloud in it (the room's key carries the door's cloud: sky_light keyGain): the shader puts the cloud back, by distance
        let I0 = kI; if (!L.isMoon) { if (cT > 0.05) I0 = kI / cT; else if (ATMO.sunTransmittance) { const T3 = [0, 0, 0]; ATMO.sunTransmittance(0, day.sun[1], T3);
          const el = Math.asin(Math.max(-1, Math.min(1, day.sun[1]))) * 180 / PI; I0 = (K.K_SUN || 0) * Math.max(T3[0], T3[1], T3[2]) * Math.min(1, Math.max(0, (el + 1.5) / 2)); } }
        const un = S.unit / PI, cHere = L.isMoon ? 1 : cT, cFar = L.isMoon ? 1 : Math.max(cHere, 1 - S.cloudFar * Math.max(0, Math.min(1, +day.cloudCover || 0)));
        U.cloud.value.set(cHere, cFar, S.cloudR[0], S.cloudR[1]);
        U.sun.value.set(kc[0] * I0 * un, kc[1] * I0 * un, kc[2] * I0 * un);
        U.sky.value.set(sc[0] * hI * un, sc[1] * hI * un, sc[2] * hI * un);
        // the ground's half (sky_light groundHalf): the land's albedo x what falls on it
        U.gnd.value.set(S.gnd[0] * (kc[0] * kI * dy + sc[0] * hI) * un, S.gnd[1] * (kc[1] * kI * dy + sc[1] * hI) * un, S.gnd[2] * (kc[2] * kI * dy + sc[2] * hI) * un);
        // the haze: the sky's mean radiance (its irradiance over pi, on the dome's scale), the horizon's share over it
        const kh = (K.K_SUN || 0) / PI * S.haze; U.haze.value.set(E[0] * kh, E[1] * kh, E[2] * kh, S.hazeK);
        // the shed's shadow: the sun's share of what falls on level ground goes
        const sunP = lum(kc) * kI * dy, skyP = lum(sc) * hI; throwShadow(L.dir, sunP + skyP > 0 ? S.shadow * sunP / (sunP + skyP) : 0);
      },
      dispose() { group.traverse(m => { if (m.geometry) m.geometry.dispose(); }); for (const m of mats) m.dispose(); for (const k of Object.keys(pack.tex)) pack.tex[k].dispose(); } };
  }
  return { S, find, load, build, roomFloor, underFloor, cutFloor, shadowShape, shadowIndex, light: U };
})();
if (typeof window !== 'undefined') window.GARAGE_VIEW = GARAGE_VIEW;
if (typeof module !== 'undefined' && module.exports) module.exports = GARAGE_VIEW;
