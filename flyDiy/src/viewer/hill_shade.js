// ============================================================
// HILL SHADE — the relief's own shadow (LAB, WS-394, 19 Dec 2026)
//
// The user, 19 Dec: "Hills casting shadows is also a big deal if we want to wrap up lighting and shadows once and for
// all. Can we do a lab about that?" OFF BY DEFAULT: without ?hillshade= nothing is created and no shader text changes.
//   ?hillshade=1      on, 1024^2 over the island (38 m a texel on Jolene)
//   ?hillshade=2048   the same at 19 m
//   HILL.S.on = false / true in the page: the live switch (a uniform; nothing compiles)
//
// WHAT IS STORED. Not a shadow seen from the sun: a SHADOW-HEIGHT picture of the whole island. For the present sun each
// texel holds S, the altitude under which its column of air stands in the hills' shade, and D, how far away the hill that
// throws it is. A pixel is shaded when its OWN height is under S. So the ground, the trees near and far, the houses, the
// water and the aeroplane agree by construction, an aeroplane above S is in the sun, and nothing follows the camera: there
// is no square round the eye and no line that moves.
//
// HOW IT IS SWEPT. S(p) = max over d >= d0 of h(p + d toward the sun) - d tan(el). The max over a whole line comes out of
// log2 passes by doubling: S_2n(p) = max(S_n(p), S_n(p + n) - n tan(el)). 8 to 11 passes of two reads a texel, on the card.
// d0 = 1.5 texels, so a column is never shaded by its own rough height (the lit side of a hill cannot speckle); a slope
// turned from the sun is dark by its own normal there. Against a fine march over the real island (6000 points, sun 6 to 35
// deg): at most 0.08 % wrongly shaded, 1 to 5 % missed, all but 0.4 % of them by less than 5 m of height.
//
// THE SOFT EDGE. The sun is half a degree wide: the edge's half height is 0.0047 D / cos^2(el), x S.soft, over S.edge metres.
//
// WHEN. Swept again when the sun has moved S.stepDeg (a 35th of its own width), one pass a frame, the old picture
// standing until the new one is whole; all at once when it jumped (a clock cut, the time slider). Under the moon: off.
//
// WHERE. In rows added on top of ATMO's atlas (atmo.js AP_TILE: the one texture every fogged material already binds - the
// ground stands at 15 of 16 samplers), read by clouds.js's cloudShadow(), which every lit material already multiplies into
// the sun. The sky's light is not touched: a shaded valley is dim, not black.
// ============================================================
var HILL = (function () {
  'use strict';
  let N = 0;
  try { const v = new URLSearchParams(location.search).get('hillshade'); if (v && v !== '0') N = v === '2048' ? 2048 : v === '512' ? 512 : 1024; } catch (e) {}
  const ON = N > 0, GAP = 2, ROWS = ON ? N + GAP : 0;
  const S = { on: true, k: 0.92, soft: 1.5, edge: 2.5, stepDeg: 0.015, jumpDeg: 0.5, minEl: 0.6 };
  const st = { N, sweeps: 0, passes: 0, readMs: 0, uploadMs: 0, sweepMs: 0, err: null, el: null };
  let R = null, b = null, size = 0, hMax = 0, hTex = null, rt = [null, null], mats = null, scene = null, cam = null, quad = null, ready = false;
  let job = null, cur = null;   // the sweep in work, the sun the atlas stands at
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const hostDue = () => { const B = typeof window !== 'undefined' ? window.FLYDIY_WORLD_BUDGET : null; return !!(B && typeof B.left === 'function' && B.left() <= 0); };
  // the land's height, the sea and the lakes at their surface: N x N metres, in steps under the world build's budget
  function* heightSteps(world, n, due) {
    const B = world.bounds, sz = Math.max(B.x1 - B.x0, B.z1 - B.z0), step = sz / n, a = new Float32Array(n * n);
    const I = world.island, tH = (I && I.rawH) || world.terrainHBuild || world.terrainH; let mx = 0;
    for (let j = 0; j < n; j++) { if (j && due && due()) yield 'sky: the hills'; const z = B.z0 + (j + 0.5) * step;
      for (let i = 0; i < n; i++) { const h = tH(B.x0 + (i + 0.5) * step, z), v = h > 0 ? h : 0; a[j * n + i] = v; if (v > mx) mx = v; } }
    return { a, n, x0: B.x0, z0: B.z0, size: sz, max: mx };
  }
  // the plan of a sweep: the direction, the tangent, the first reach and the doubling steps (metres)
  function plan(sun, texel, sz, mx) {
    const el = Math.max(S.minEl * Math.PI / 180, Math.asin(Math.max(-1, Math.min(1, sun[1])))), hz = Math.hypot(sun[0], sun[2]) || 1;
    const tan = Math.tan(el), reach = Math.min(sz * 1.415, (mx + 50) / tan), steps = [];
    for (let s = texel; s < reach; s *= 2) steps.push(s);
    return { ux: sun[0] / hz, uz: sun[2] / hz, tan, el, d0: 1.5 * texel, steps, pen: 0.0047 / (Math.cos(el) * Math.cos(el)) };
  }
  const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  // uD: the shift toward the sun in uv, the drop over it (m), its length (km: the half float keeps D to a metre under 2 km)
  const FIRST = 'precision highp float; uniform sampler2D uT; uniform vec4 uD; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(uT, vUv + uD.xy).r - uD.z, uD.w, 0.0, 1.0); }';
  const STEP = 'precision highp float; uniform sampler2D uT; uniform vec4 uD; varying vec2 vUv; void main() { vec2 a = texture2D(uT, vUv).rg, q = vUv + uD.xy;' +
    ' if (q.x > 0.0 && q.y > 0.0 && q.x < 1.0 && q.y < 1.0) { vec2 c = texture2D(uT, q).rg; c.x -= uD.z; c.y += uD.w; if (c.x > a.x) a = c; } gl_FragColor = vec4(a, 0.0, 1.0); }';
  const COPY = 'precision highp float; uniform sampler2D uT; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(uT, vUv).rg, 0.0, 1.0); }';
  function* bakeSteps(renderer, world, due) {
    if (!ON || !renderer || !world || !world.bounds || typeof ATMO === 'undefined' || !ATMO.apUniforms || !ATMO.apUniforms.uApAtlas.value) return null;
    const t0 = now(), H = yield* heightSteps(world, N, due || hostDue);
    st.readMs = Math.round(now() - t0);
    R = renderer; b = { x0: H.x0, z0: H.z0 }; size = H.size; hMax = H.max;
    const t1 = now(), half = new Uint16Array(N * N); for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat(H.a[i]);
    hTex = new THREE.DataTexture(half, N, N, THREE.RedFormat, THREE.HalfFloatType);
    hTex.minFilter = hTex.magFilter = THREE.LinearFilter; hTex.needsUpdate = true;
    const mk = () => new THREE.WebGLRenderTarget(N, N, { type: THREE.HalfFloatType, format: THREE.RGFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false });
    rt = [mk(), mk()];
    const mat = f => new THREE.ShaderMaterial({ userData: { progOwner: 'sky / hill shade / sweep' }, uniforms: { uT: { value: null }, uD: { value: new THREE.Vector4() } }, vertexShader: VERT, fragmentShader: f, depthTest: false, depthWrite: false, fog: false, toneMapped: false });
    mats = { first: mat(FIRST), step: mat(STEP), copy: mat(COPY) };
    scene = new THREE.Scene(); cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mats.copy); quad.frustumCulled = false; scene.add(quad);
    st.uploadMs = Math.round(now() - t1); st.hMax = Math.round(hMax); st.texel = size / N; ready = true; job = null; cur = null;
    return st;
  }
  const _vp = () => new THREE.Vector4(); let vp = null, sc = null;
  function pass(m, src, dst, x, y, dx, dz, drop, km) {
    m.uniforms.uT.value = src; m.uniforms.uD.value.set(dx / size, dz / size, drop, km); quad.material = m;
    R.setRenderTarget(dst); R.setViewport(x, y, N, N); R.setScissor(x, y, N, N); R.setScissorTest(true); R.render(scene, cam); st.passes++;
  }
  // one pass of the sweep in work; true when the atlas holds it
  function stepJob() {
    const P = job.P, i = job.i++;
    if (i === 0) { pass(mats.first, hTex, rt[0], 0, 0, P.ux * P.d0, P.uz * P.d0, P.tan * P.d0, P.d0 / 1000); job.s = 0; return false; }
    if (i <= P.steps.length) { const d = P.steps[i - 1]; pass(mats.step, rt[job.s].texture, rt[1 - job.s], 0, 0, P.ux * d, P.uz * d, P.tan * d, d / 1000); job.s = 1 - job.s; return false; }
    pass(mats.copy, rt[job.s].texture, ATMO.atlasRT(), 0, ATMO.AP.HILL_Y, 0, 0, 0, 0);
    cur = { sun: job.sun, P }; st.sweeps++; st.el = +(P.el * 180 / Math.PI).toFixed(2); st.nPasses = P.steps.length + 2; job = null; return true;
  }
  const ang = (p, q) => Math.acos(Math.max(-1, Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2]))) * 180 / Math.PI;
  // update(day, out): once a frame, before the frame is drawn. out = the cloud shade's scalars (clouds.js uCloudP), lanes 12..19
  function update(day, out) {
    const moon = typeof SKY_LIGHT !== 'undefined' && SKY_LIGHT.isMoon;
    const live = ON && ready && S.on && day && day.sun && !moon;
    if (live) {
      const s = day.sun, away = cur ? ang(s, cur.sun) : 1e9;
      if (!job && away > S.stepDeg) job = { sun: [s[0], s[1], s[2]], P: plan(s, size / N, size, hMax), i: 0, s: 0 };
      if (job) {
        const t0 = now(), all = away > S.jumpDeg, prev = R.getRenderTarget(), ac = R.autoClear, sct = R.getScissorTest();
        if (all && ang(s, job.sun) > S.stepDeg) job = { sun: [s[0], s[1], s[2]], P: plan(s, size / N, size, hMax), i: 0, s: 0 };
        R.getViewport(vp || (vp = _vp())); R.getScissor(sc || (sc = _vp())); R.autoClear = false;
        try { do { if (stepJob()) break; } while (all); } catch (e) { st.err = String(e && e.message || e); ready = false; job = null; console.warn('hill shade: ' + st.err); }
        R.setScissorTest(sct); R.setViewport(vp); R.setScissor(sc); R.autoClear = ac; R.setRenderTarget(prev);
        st.sweepMs = +(now() - t0).toFixed(2);
      }
    }
    if (!out || out.length < 20) return;
    const on = live && ready && cur;
    out[12] = b ? b.x0 : 0; out[13] = b ? b.z0 : 0; out[14] = size ? 1 / size : 0; out[15] = on ? 1 : 0;
    out[16] = S.k; out[17] = S.edge; out[18] = cur ? cur.P.pen * 1000 * S.soft : 0; out[19] = 0;
  }
  // hillShade(wp): 1 in the sun, 1 - k in the hills' shade. Outside the island: 1
  const GLSL = () => { const A = ATMO.AP, W = A.N * A.W; return `
    float hillShade(vec3 wp) {
      if (uCloudP[3].w < 0.5) return 1.0;
      vec2 q = (wp.xz - uCloudP[3].xy) * uCloudP[3].z;
      if (q.x < 0.001 || q.y < 0.001 || q.x > 0.999 || q.y > 0.999) return 1.0;
      vec2 h = texture2D(uApAtlas, vec2(q.x * ${N}.0 / ${W}.0, (${A.HILL_Y}.0 + q.y * ${N}.0) / ${A.ATLAS_H}.0)).rg;
      float p = uCloudP[4].y + uCloudP[4].z * h.g;
      return 1.0 - uCloudP[4].x * smoothstep(-p, p, h.r - wp.y);
    }`; };
  // the same law on the CPU, for the checks: the sweep over a height grid, and the shade of a point
  function sweepCPU(H, sun) {
    const n = H.n, tx = H.size / n, P = plan(sun, tx, H.size, H.max);
    const at = (a, u, v) => { u = Math.max(0, Math.min(n - 1, u - 0.5)); v = Math.max(0, Math.min(n - 1, v - 0.5)); const i = Math.min(n - 2, u | 0), j = Math.min(n - 2, v | 0), f = u - i, g = v - j, k = j * n + i;
      return (a[k] * (1 - f) + a[k + 1] * f) * (1 - g) + (a[k + n] * (1 - f) + a[k + n + 1] * f) * g; };
    let A = new Float32Array(n * n), D = new Float32Array(n * n); const q0 = P.d0 / tx;
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) { A[k] = at(H.a, i + 0.5 + P.ux * q0, j + 0.5 + P.uz * q0) - P.tan * P.d0; D[k] = P.d0 / 1000; }
    for (const d of P.steps) { const A2 = new Float32Array(A), D2 = new Float32Array(D), q = d / tx;
      for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) { const u = i + 0.5 + P.ux * q, v = j + 0.5 + P.uz * q; if (u <= 0 || v <= 0 || u >= n || v >= n) continue;
        const c = at(A, u, v) - P.tan * d; if (c > A[k]) { A2[k] = c; D2[k] = at(D, u, v) + d / 1000; } }
      A = A2; D = D2; }
    return { P, A, D, shade: (x, y, z) => { const u = (x - H.x0) / tx, v = (z - H.z0) / tx; if (u < 0.001 * n || v < 0.001 * n || u > 0.999 * n || v > 0.999 * n) return 1;
      const p = S.edge + P.pen * 1000 * S.soft * at(D, u, v), t = Math.max(0, Math.min(1, (at(A, u, v) - y + p) / (2 * p))); return 1 - S.k * t * t * (3 - 2 * t); } };
  }
  return { ON, N, GAP, ROWS, S, st, GLSL, heightSteps, plan, bakeSteps, update, sweepCPU, warm: () => (mats ? [mats.first, mats.step, mats.copy] : []), get ready() { return ready; }, get cur() { return cur; }, rts: () => rt, force: () => { cur = null; job = null; } };
})();
if (typeof window !== 'undefined') window.HILL = HILL;
if (typeof module !== 'undefined' && module.exports) module.exports = HILL;
