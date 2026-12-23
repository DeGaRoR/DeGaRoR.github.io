// ---------------------------------------------------------------------------
// THE RESOLVE PASS (G144) — anti-aliasing, and the banding that came with it
// ---------------------------------------------------------------------------
// The user, on a hangar frame: "anti-aliasing? I think there's a lot of it".
// Seven places circled. Six were the same defect and the seventh was not, and
// only measuring told them apart.
//
// WHAT WAS ACTUALLY WRONG, MEASURED on the live page (2026-09-01):
//
//   `antialias: true` on this card gives FOUR MSAA samples. Four samples is
//   five coverage levels — 0, 25, 50, 75, 100% — and nothing between. On a
//   STEEP edge five levels is plenty. On a SHALLOW one it is a staircase: a
//   1:30 edge measured 7-pixel-long treads with a 64/255 jump between them.
//   Every circle but one was a shallow, high-contrast edge — the canopy sill,
//   the wing trailing edge, a gear brace white against its own shadow.
//
//   `devicePixelRatio` is 1 here, so the old `min(dpr, 1.75)` cap in app.js
//   was inert and the whole frame was rendered at one device pixel per CSS
//   pixel. There was no supersampling to lose; there was none.
//
// THE SEVENTH CIRCLE HAD NO EDGE IN IT. It was the brown fuselage flank, and
// it is BANDING, not aliasing: measured 97-, 81- and 67-pixel flat plateaus
// down the flank, 83% of the ramp sitting in runs of 4 px or more. A mid-tone
// saturated hue lands on a shallow stretch of the sRGB curve under the ACES
// shoulder, one channel carries nearly all the variation, and there is nothing
// left to break up the steps. Supersampling CANNOT fix that — it averages
// samples that have already been quantised to the same code. Dither can, and
// dither costs one line of the pass that was being written anyway. That is why
// anti-aliasing and dithering live in one file: they are one pass.
//
// WHAT THIS DOES, then, is take the main render off the default framebuffer:
//
//   scene -> multisampled HALF-FLOAT LINEAR target -> one fullscreen pass
//            (tent downsample, ACES, sRGB, dither) -> the canvas
//
// FOUR THINGS THIS BUYS that the default framebuffer cannot:
//
//   EIGHT SAMPLES INSTEAD OF FOUR. MAX_SAMPLES is 8 here but `antialias: true`
//   only ever handed out 4, and there is no way to ask the default framebuffer
//   for more. Measured: the jump per tread halves, 64 -> 32, and MSAA shades
//   ONCE PER FRAGMENT however many samples it takes — so this costs coverage
//   and bandwidth and NO extra shading. It is the cheapest thing here by a
//   wide margin, and the first draft of this work wrongly dismissed it.
//
//   A DOWNSAMPLE FILTER WE OWN. Raising `setPixelRatio` instead would have
//   left the filtering to the browser's compositor, and measured through two
//   different filters the SAME 1.25x buffer scored 53 levels or 172 depending
//   only on the filter. That is not a thing to leave to chance across machines.
//
//   FILTERING IN LINEAR LIGHT. The default framebuffer resolves MSAA over
//   values that have ALREADY been sRGB-encoded, which is wrong and darkens
//   edge pixels slightly. Here the filter runs before the transfer curve.
//
//   SOMEWHERE TO PUT THE DITHER. See the seventh circle, above.
//
// THE TARGET IS DISPLAY-SPACE, LIKE THE CANVAS — AND ON r186 THAT TAKES ONE
// FLAG (W0.5a, 2026-09-13). The arrangement this pass was written around:
//
//   r128 took the OUTPUT ENCODING from the target's texture and TONE MAPPING
//   from the renderer, so a target flagged sRGB received values that were
//   already tone-mapped and already encoded, this pass never touched colour,
//   and the blend unit composited in display space exactly as on the canvas.
//
//   Since r152/r155 an ordinary render target is written LINEAR and
//   UN-tone-mapped whatever its texture says (WebGLPrograms: toneMapping and
//   outputColorSpace come from the renderer only for the canvas). The first
//   r186 cut of this file followed that rule — linear target, three's
//   `tonemapping_fragment` + `colorspace_fragment` in the resolve shader — and
//   the very first frame showed why the old arrangement was not a taste: the
//   sky dome, a raw ShaderMaterial that writes DISPLAY values and relies on
//   never being tone-mapped, came out washed out under an ACES it was never
//   tuned for, and every `toneMapped: false` material in the game (the UI
//   colours, the impostor bake, the instrument faces) would have lost that
//   opt-out, because a post-process tone map cannot see it.
//
//   three itself has the same requirement for its WebXR layers, and the
//   renderer carries the rule for it: a target with `isXRRenderTarget` is
//   treated LIKE THE CANVAS — tone mapping per material.toneMapped, output
//   colour space from the target's own texture, unlit colours converted the
//   same way, and the storage kept linear-format so the SHADER does the
//   encoding (WebGLPrograms 181/213, UniformsUtils 140, WebGLTextures 2120,
//   WebGLRenderer 2378). That is r128's behaviour, to the line, and it is
//   the one flag set on the target below. It is a documented renderer rule,
//   not a private field; if a three bump ever drops it, GATE AA says so.
//
// ALPHA BLENDING HAPPENS IN WHATEVER SPACE THE TARGET IS IN. The blend unit is
// hardware; it mixes whatever the fragment shader wrote. Render into a LINEAR
// target and every transparent material in the game silently re-composites in
// linear light. MEASURED, a 50%-alpha white quad over five backgrounds, with an
// opaque control in the same frame:
//
//     background linear   0.02   0.05   0.12   0.25   0.50
//     delta, blended      +68    +56    +37    +18    +4     codes
//     delta, OPAQUE         0      0      0      0     0
//
// Opaque pixels were EXACT — zero, not "near zero" — which is what proved the
// tone curve was right and that this was blending and nothing else. But +68
// codes on a bright layer over a dark one is not a subtlety: the user caught it
// within a minute on the EDITOR'S SELECTION HIGHLIGHT, a bright cyan at partial
// alpha over the aeroplane, which stopped being a soft wash and became an
// almost opaque slab. The glazing, tuned by pixel bisection, was next in line.
//
// Linear blending is the physically correct one. It is NOT this file's to
// impose: the whole look of the game — 29 transparent materials, every editor
// overlay, the x-ray, the glazing — was judged by eye against gamma-space
// compositing, and a pass whose job is smoother EDGES has no business
// re-grading all of it as a side effect. So the target is display-space, the
// pass keeps tone mapping OFF ITS OWN HANDS entirely — no second copy of ACES,
// no transfer curve, nothing that could drift from the renderer on a three
// bump — and the one implementation of each stays in the renderer.
//
// THE TARGET IS STILL HALF FLOAT, though it holds display-space values.
// Encoding decides the SPACE, type decides the PRECISION, and they are
// independent: an 8-bit target would quantise to 256 levels BEFORE the filter
// and the dither could act, which would hand back the very banding the dither
// exists to remove.
//
// WHAT THIS COSTS, stated plainly: the downsample filter averages encoded
// values rather than linear ones, which is the mathematically worse of the two.
// It is also precisely what the default framebuffer's MSAA resolve has always
// done, so it is not a regression — it is the status quo, kept on purpose.
//
// The gate is GATE AA in tools/run_gates.js.
(function () {
  'use strict';

  // THE TIERS, declared. `ss` is the supersample ratio and `samples` the MSAA
  // count asked of the card; both are measured picks, not taste:
  //
  //   2.0x IS ABSENT ON PURPOSE. It measured WORSE than 1.25x through every
  //   filter tried (11 levels against 172), because an exact 2:1 ratio is a
  //   degenerate resample: each output pixel averages a 2x2 block drawn from
  //   only five possible values and lands straight back on a coarse set. It
  //   also costs 44% more fill than 1.25x. More is not better here.
  const AA_TIERS = {
    off:   { ss: 1,    samples: 0, label: 'Off (4x MSAA)',
             why: 'the default framebuffer, as it was before G144' },
    // G1250 THE 4x TIER (QUICK-BYTES): `off` is not four samples once a pass asks for the target - the clouds'
    // needRT draws it at ZERO samples (buildRT's min below), the reversed depth alone at four. Four asked for
    // explicitly, the same half-float target, dither and stencil: 80 B/px against 8x's 144 (DEPTH32F_STENCIL8
    // + RGBA16F per sample, the resolve and the readable depth once) - 138 MiB less than 8x at 2216x1023
    msaa4: { ss: 1,    samples: 4, label: 'Soft (4x MSAA)',
             why: 'four samples in the target whoever asks for it - half the 8x memory' },
    msaa:  { ss: 1,    samples: 8, label: 'Smooth (8x MSAA)',
             why: 'halves the staircase for no extra shading at all' },
    full:  { ss: 1.25, samples: 8, label: 'Smoothest (8x MSAA + 1.25x)',
             why: 'measured tread 7px -> 1px, jump 64 -> 3' },
  };
  // THE DEFAULT IS `msaa` — the user's second ruling (2026-09-01, "the best is
  // smooth... only setup the option by default if the outline works
  // perfectly"), and the condition was MET before the default moved:
  //
  //   The first build defaulted to `full` and broke the silhouette highlight
  //   inside a minute: the target had NO STENCIL BUFFER (r128 render targets
  //   default `stencilBuffer: false`), the G131 silhouette is drawn WITH the
  //   stencil, so its mask stamped nothing and the shell flooded the part
  //   solid. The user's first ruling parked the whole pass at `off`.
  //
  //   With `stencilBuffer: true` on the target, all four highlight modes AND
  //   hover were measured through the pass against `off` on the live page:
  //   flat-pixel mean under 0.07 codes, the silhouette rim pixel-equivalent
  //   (9400 vs 9422 rim px), the glazing region at 0.48 codes mean, and only
  //   24 px in a 1.8M-px frame past 20 codes — every one an isolated specular
  //   glint that 8 samples resolve and 4 miss, i.e. the AA doing its job.
  //   Sharpness is not traded: |Laplacian| 5.43 vs 5.48 on fine texture and
  //   1-px line amplitude IDENTICAL (193.5), because `msaa` resolves at 1:1
  //   and never resamples.
  //
  // ...AND THEN TO `full` (G144.2, the user: "update defaults to smoothest").
  // The blur numbers above were measured against the TENT kernel the user
  // originally judged; the shipped kernel is Catmull-Rom, which restores most
  // of the edge contrast the tent lost, and the user's third ruling picks it.
  // The measured cost that remains (~27% |Laplacian| on fine texture, line
  // amplitude 138 vs 193.5) is the 1.25x resample itself and stays written
  // here so the trade is a known one, not a forgotten one. `smooth` remains
  // one press away on either screen.
  //
  // The pref key is aa2, not aa: the first build persisted `full` under
  // `flydiy.aa`, and honouring that stored value would have re-broken the
  // very session that reported the bug.
  const AA_DEF = 'full';
  const AA_PREF = 'flydiy.aa2';

  // ---- MSAA-PLANE: THE SMOOTHING ON THE AEROPLANE ONLY (a PROTOTYPE, Perf Lead 23 Dec; OFF by default) ------------------
  // The user: "Couldn't we do MSAA only on the plane? The edgy lines hurt only on these straight surfaces." Measured on the
  // GTX 1060 (Retro, 1080p): the four samples cost 8.5-11.6 ms of the frame, the aeroplane alone 1.2-2 ms of that (the study:
  // _tmp/perf-lead/s17/msaa_plane). Behind ?msaaplane=1 or FLYDIY_AA.setPlaneOnly(true), in flight only (app.js hands the
  // craft and the world scene over each frame with setPlaneCraft; the garage never does), and only when the target has
  // samples (a tier or a cap at 0 keeps today's path). With the switch off render() is today's, line for line.
  //   1. THE WORLD into a ZERO-sample target of the same size, format and colour-space flags (every program keeps its key):
  //      the camera without the plane's layer. The plane's renderables (and the effects that may stand in FRONT of it - the
  //      clouds' composite, dust, rain, spray: app.js lists them) are put on PLANE_LAYER alone for the frame, their masks put
  //      back after. The shadow pass still sees the plane: three's shadow walk tests the MAIN camera's layers, so for the
  //      shadow pass inside this render the camera carries PLANE_LAYER too (shadowMap.render wrapped for the call).
  //   2. THE PLANE into the multisampled target, ONE render (one resolve, as today): a full-screen quad copies the world's
  //      colour AND depth first (gl_FragDepth from the zero-sample target's depth texture - WebGL2 cannot blit INTO a
  //      multisampled buffer; the depth is copied as stored, reversed or not, with the test at ALWAYS), then the camera sees
  //      PLANE_LAYER alone: the craft, then the listed effects, sorted as three sorts them today (the clouds' quad stays last:
  //      renderOrder 1e6). The lights the world pass saw carry the layer for this pass (the same light set: no program
  //      re-keys); the shadow maps are not drawn again (shadowMap.render a no-op for the pass); the scene's matrices, its
  //      background and its onBeforeRender hooks are not run twice.
  //   3. The resolve, the blit and the post passes as today.
  // v2 (Perf Lead 23 Dec eve: low flight 32.4 -> 25.0 ms on the 1060, but ROLLING 47.9-51.0 -> 45.2-45.9 against a 37.7 bound):
  //   - opts.dustInWorld (default on): dust, rain and spray are drawn WITH THE WORLD at zero samples; only the clouds' composite
  //     is drawn after the plane. The cost: where dust stands IN FRONT of the plane, the plane is drawn over it (dust writes
  //     no depth) - the stills must judge it (A0: clouds, dust and rain before the plane look identical or it doesn't ship).
  //   - opts.crop (default on): the plane's pass is held to the plane's box on the screen by the target's scissor - the copy,
  //     the plane, the clouds' composite AND the resolve (a blit is scissored). Outside the box the effects drawn after the
  //     plane are drawn again over the world's target at zero samples, and that target goes into the resolved buffers in four
  //     strips (colour; depth when a pass reads it). So the four-sample work - copy, composite, resolve - is the box's only.
  //   Both live: FLYDIY_AA.setPlaneOpts({ dustInWorld, crop }).
  // v3 (Perf Lead 23 Dec night, the 1060 stills: black below the horizon, the plane stacked frame over frame - v1 AND v2):
  //   THE COPY NEVER WROTE A PIXEL. Its test was THREE.AlwaysDepth, and with the reversed depth buffer (S.rz, every WebGL2
  //   card with clip control) three's state maps a material's depth function through its reversed table (WebGLState
  //   depth.setFunc: ReversedDepthFuncs) - where AlwaysDepth becomes NEVER. Nothing cleared the multisampled target either
  //   (autoClear off for the pass), so it kept every frame's plane, and only the clouds' quad (drawn where the stale depth
  //   let it) painted the sky. Now: the copy's function is picked per frame from the state's own flag (reversed: NeverDepth,
  //   which the table turns into ALWAYS); the pass clears its target first (in the box when cropped: a clear is scissored),
  //   so a copy that does not draw shows a black frame, never an old plane; and the copy's program is linked before the
  //   first plane frame (compileAsync; the frames before it draw as today) - the draw guard (G1340) holds a material with
  //   no program in the world scene, and a held copy is the same missing copy.
  // v4 (Perf Lead, the 3080: v3 draws right, 31.0 -> 27.1 ms, but the crop never fired - every craft mesh is frustumCulled
  //   off, and v2's rule refused such a part): the box is the MODEL GROUP's rest sphere (app.js hands model.grp over; see
  //   planeSphere), projected each frame. Cropping, what the craft holds outside its model group (spray, a physics float,
  //   the flex cage's debug view) is drawn with the world at zero samples. planeState(): sphere (m), outside (parts).
  const PLANE_LAYER = 27;   // free: 2/3/5 shadow_near, 3/4 hangar's captures, 29 the warm draw, 30 UI_LAYER, 31 the sun's empty
  const PLANE_PARAM = 'msaaplane';
  const PLANE_COPY_VS = `
    void main() { gl_Position = vec4(position.xy, 0.5, 1.0); }`;
  const PLANE_COPY_FS = `
    uniform highp sampler2D tCol;
    uniform highp sampler2D tDep;
    void main() {
      ivec2 p = ivec2(gl_FragCoord.xy);
      gl_FragColor = texelFetch(tCol, p, 0);
      gl_FragDepth = texelFetch(tDep, p, 0).r;
    }`;

  // ---- the resolve shader ------------------------------------------------
  // THERE IS NO COLOUR MATH HERE, and that is the point. The target is already
  // tone-mapped and already sRGB-encoded (see the header), so this pass filters
  // display-space values and writes them out. No ACES, no transfer curve, no
  // exposure: one implementation of each of those exists in the project, in the
  // renderer, and this file is not a second one.
  const NIGHT_EYE = () => ((typeof window !== 'undefined' && window.LIGHT_RIG && window.LIGHT_RIG.NIGHT_GLSL) || 'vec3 nightEye(vec3 c) { return c; }');
  const AA_COMMON = () => `
    ${NIGHT_EYE()}
    uniform sampler2D tSrc;
    uniform sampler2D tEyeK;   // EYE-GPU: the auto exposure's factor, a 1x1 texture the post chain keeps on the GPU (1 when off)
    uniform vec2  uTexel;
    uniform float uR;
    uniform float uDither;
    varying vec2 vUv;
    // A TRIANGULAR-PDF dither, +/-1 LSB, applied in DISPLAY space — after the
    // transfer curve, because the quantisation it hides is the 8-bit write and
    // not anything upstream of it. Two hashes, not one: a single uniform hash
    // is a rectangular PDF, which leaves the step edges correlated and reads
    // as a texture rather than as grain.
    vec3 aaDither(vec3 c) {
      float n1 = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
      float n2 = fract(sin(dot(gl_FragCoord.xy + vec2(7.3, 1.7), vec2(12.9898, 78.233))) * 43758.5453);
      return c + uDither * (n1 + n2 - 1.0) / 255.0;
    }`;

  const AA_VS = `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

  // ONE TAP, for the tiers that do not supersample. At ss = 1 the output grid
  // and the source grid are the same grid, so any kernel wider than a tap is
  // just a blur — and a 5x5 loop with 24 zero weights is 24 fetches wasted.
  // THE ONE TONE MAP (G448.3, the linear split): with the target LINEAR the
  // renderer's own two chunks run here, once, over background + reflection +
  // cloud summed in radiance - nothing of this file's own (GATE AA reads the
  // includes and no other colour math). In display mode the chunks are absent.
  // EYE-GPU (A0 24 Oct; HWCOV): THE ONE EXPOSURE READ HERE IS THE EYE'S. The auto exposure's factor lives on the GPU (the post chain
  // eyes its frame into a 1x1 target - no CPU read: its readback held the user's flights 1.3-1.9 s behind the GPU's links) and
  // scales the radiance once, here, before the renderer's own chunks - as the renderer's exposure would. Only under AA_LINEAR
  // (GATE AA: it is the only exposure read this file may make)
  // G2600 THE NIGHT EYE: the rods' grade on the radiance, after the eye's factor and just before the curve (light_rig.js
  // owns it - its GLSL, its uniforms, its dials; this file only calls it). Not a curve, not a transfer, no exposure: a mix
  // toward a scotopic grey where the pixel's own luminance is under the cones' threshold, skipped whole by day.
  const AA_OUT = `
    #ifdef AA_LINEAR
      gl_FragColor.rgb *= texture2D(tEyeK, vec2(0.5)).r;
      gl_FragColor.rgb = nightEye(gl_FragColor.rgb);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    #endif
      gl_FragColor.rgb = aaDither(gl_FragColor.rgb);`;
  const AA_FS_BLIT = () => AA_COMMON() + `
    void main() {
      gl_FragColor = vec4(texture2D(tSrc, vUv).rgb, 1.0);` + AA_OUT + `
    }`;

  // CATMULL-ROM, NOT A TENT. The first kernel here was a tent of radius `uR`,
  // and the user's verdict on it was immediate and right: "smoothest tends to
  // add too much blur to everything". A tent is all positive lobes — it can
  // only average, so every 1-px line (the CG/NP annotations, panel lines, the
  // silhouette rim) loses contrast it never gets back. Catmull-Rom carries
  // NEGATIVE side lobes: the same resample, but the overshoot on either side
  // of an edge restores the local contrast the averaging took. It is the
  // standard resampling answer to exactly this complaint.
  //
  // `d / uR` scales the kernel to the output pixel's footprint in source
  // texels, so support is 2*uR — at ss 1.25 that is 2.5 texels and the 5x5
  // loop covers it exactly. Weights are computed per-axis (separable) and the
  // sum normalised; the negative lobes can push a pixel outside [0,1], and the
  // clamp is the price of the sharpness.
  const AA_FS_TENT = () => AA_COMMON() + `
    float crw(float t) {
      t = abs(t);
      if (t <= 1.0) return 1.5*t*t*t - 2.5*t*t + 1.0;
      if (t <= 2.0) return -0.5*t*t*t + 2.5*t*t - 4.0*t + 2.0;
      return 0.0;
    }
    void main() {
      vec4 acc = vec4(0.0);
      float wsum = 0.0;
      for (int j = -2; j <= 2; j++) {
        for (int i = -2; i <= 2; i++) {
          vec2 o = vec2(float(i), float(j));
          float w = crw(o.x / uR) * crw(o.y / uR);
          acc += texture2D(tSrc, vUv + o * uTexel) * w;
          wsum += w;
        }
      }
      vec3 col = max(acc.rgb / wsum, 0.0);   // the negative lobes clamp at 0; the top is the tone map's in linear mode, 1.0 in display mode
      #ifndef AA_LINEAR
        col = min(col, 1.0);
      #endif
      gl_FragColor = vec4(col, 1.0);` + AA_OUT + `
    }`;

  // THE RENDER SCALE'S UPSAMPLE (PERF 2026-09-23): below 1x the scene is drawn into a smaller target and
  // this pass enlarges it - a bicubic Catmull-Rom over the 4x4 SOURCE texels round the output pixel (the
  // tent above is a downsample and would blur an enlargement). The frame is fill-bound at the resolutions
  // the game is played at (1080p 16-23 ms, 5120x1440 38-50 ms on the 3080 at the default preset), and this
  // is the lever that holds a frame rate on a big or a slow screen.
  const AA_FS_UP = () => AA_COMMON() + `
    float crw(float t) {
      t = abs(t);
      if (t <= 1.0) return 1.5*t*t*t - 2.5*t*t + 1.0;
      if (t <= 2.0) return -0.5*t*t*t + 2.5*t*t - 4.0*t + 2.0;
      return 0.0;
    }
    void main() {
      vec2 p = vUv / uTexel - 0.5, i = floor(p), f = p - i;
      vec4 acc = vec4(0.0); float wsum = 0.0;
      vec3 mn = vec3(1e30), mx = vec3(-1e30);
      for (int y = -1; y <= 2; y++) for (int x = -1; x <= 2; x++) {
        float w = crw(float(x) - f.x) * crw(float(y) - f.y);
        vec4 s = texture2D(tSrc, (i + vec2(float(x), float(y)) + 0.5) * uTexel);
        acc += s * w; wsum += w;
        if (x >= 0 && x <= 1 && y >= 0 && y <= 1) { mn = min(mn, s.rgb); mx = max(mx, s.rgb); }
      }
      vec3 col = max(acc.rgb / wsum, 0.0);
      #ifdef AA_LINEAR
        // ANTI-RINGING (the potato sun, 5 Oct): on untonemapped radiance the filter's negative lobes next to the sun
        // disc (1e4 x the sky) pulled the first pixels outside it below zero - a black ring. Held to the 2x2 round it.
        col = clamp(acc.rgb / wsum, mn, mx);
      #else
        col = min(col, 1.0);
      #endif
      gl_FragColor = vec4(col, 1.0);` + AA_OUT + `
    }`;

  // THE AUTO SCALE'S DECISION (G528), pure: the state A (i: the step, probe / up: a step on trial, the holds), the median
  // frame f and the scene's GPU time g (null without the timer), the clock t (ms) -> the step to take. tools/test_aa.js
  // drives it with simulated frames: a CPU-bound frame must end where it started, a GPU-bound one must come down.
  function aaAutoDecide(A, f, g, t) {
    const T = A.T, ST = A.steps;
    if (A.probe) {                         // a step down was taken: did the pixels pay?
      const p = A.probe; A.probe = null;
      if (f > T * 1.05 && f > p.f * 0.95) {
        A.reverts++; A.stats.reverts++;
        A.holdDown = t + Math.min(300000, 30000 * Math.pow(2, A.reverts - 1));
        return A.i - 1;
      }
      // THE PART OF THE CARD'S TIME THAT DOES NOT SCALE WITH THE PIXELS, LEARNT FROM THIS STEP (24 Nov 2026, PERF-TRACE's row
      // C: at half scale - a quarter of the pixels - the card still took 21 ms of its 30: about 13 ms are triangles and draw
      // calls). Two points - the time before the step at its scale, the time after at this one - give it: g = G0 + P x scale^2
      if (p.g != null && g != null && p.s > 0) { const r = Math.pow(ST[A.i] / p.s, 2);
        if (r < 0.95) { const G0 = p.g - (p.g - g) / (1 - r); if (isFinite(G0)) A.G0 = Math.max(0, Math.min(G0, g)); } }
      A.reverts = 0; return A.i;
    }
    if (A.up) { A.up = null; if (f > T * 1.08) { A.holdUp = t + 60000; return A.i + 1; } return A.i; }
    if (f > T * 1.08 && A.i < ST.length - 1 && t > A.holdDown && t - A.since > 2000) { A.probe = { f, g, s: ST[A.i] }; return A.i + 1; }
    if (f <= T * 1.05 && A.i > 0 && t > A.holdUp && t - A.since > 4000) {
      const k = ST[A.i - 1] / ST[A.i];
      // (the way back up asks whether the card would hold 0.8 T at the larger scale. It multiplied ALL of g by the pixels'
      //  ratio: with 13 of 21 ms fixed it predicted 37.7 ms for a step that measures 20.3, and a cruise that holds 0.85 sat
      //  at 0.5 for ever once a heavy stretch had pushed it down. Only the pixels' part is scaled now; G0 is 0 until learnt,
      //  i.e. the rule as it was)
      const G0 = A.G0 > 0 && g != null ? Math.min(A.G0, g) : 0;
      if (g == null || G0 + (g - G0) * k * k < T * 0.8) { A.up = { f }; return A.i - 1; }
    }
    return A.i;
  }

  // -------------------------------------------------------------------------
  function aaMake(THREE, renderer) {
    // EVERY CAPABILITY IS ASKED FOR, none assumed. The headless smoke harness
    // stubs THREE with what the viewer needed before this file existed, so a
    // missing constructor here must degrade to the old path and not throw at
    // module eval — a dead viewer is a worse bug than a rough edge.
    const S = {
      tier: 'off', w: 1, h: 1, rt: null, mat: null, mats: {}, u: null, dither: 1, scale: 1,   // scale: the render scale (0.5-1, PERF 2026-09-23), times the tier's ss
      floor: 0,   // the scale's floor (MOBILE-LOOP 5, 30 Nov: the phone's garage draws at 1 whatever the scale - app.js setFloor); drawn: max(scale, floor)
      fsScene: null, fsCam: null, ss: 1, samples: 0, able: false, maxSamples: 0,
      // CLOUDS C1: a pass that draws OVER the scene into this target before the resolve (the cloud
      // march composites there, reading the scene's depth) - it asks for the target even at tier
      // `off` (a 0-sample target, the blit resolve) and for a depth texture on it
      overlay: null, post: null, pre: null, tap: null, needRT: false,
      linear: false,       // G448.3: the linear split (radiance in the target, ONE tone map in the blit)
      eyeU: { value: null }, eyeWhite: null,   // EYE-GPU: the eye's factor (the post chain writes .value; white = 1 when off)
      // MSAA-PLANE (prototype): on = the switch (?msaaplane=1, setPlaneOnly); craft / scene / after = what app.js hands over
      // this frame (craft null: the garage, today's path); wrt = the world's zero-sample target; the rest is reused scratch
      po: { on: (() => { try { return typeof location !== 'undefined' && new RegExp('[?&]' + PLANE_PARAM + '=1(&|$)').test(location.search || ''); } catch (e) { return false; } })(),
            craft: null, model: null, scene: null, after: null, fx: null, wrt: null, copyGrp: null, copyU: null, afterScene: null,
            // v2 (Perf Lead 23 Dec eve, the 1060's rolling read): dustInWorld - dust, rain and spray drawn with the world at zero
            // samples (only the clouds' composite after the plane); crop - the plane's pass scissored to its box on screen
            opts: { dustInWorld: true, crop: true },
            objs: [], masks: [], lit: [], litM: [], lightsW: [], lightsC: [], lightScene: null, lightKids: -1, lightAge: 0, roots: [], pars: [],
            stats: { frames: 0, objs: 0, lights: 0, after: 0, skipped: '', box: null, crop: 0, cropWhy: '', strips: 0 } },
    };

    try {
      const gl = renderer.getContext && renderer.getContext();
      const caps = renderer.capabilities;
      // the node renderer (W0.5b) has no getContext, no MAX_SAMPLES to ask, and
      // its own MSAA on the canvas: the pass steps aside there, as it does on
      // any card that cannot carry it
      S.able = !renderer.isWebGPURenderer && !!(THREE.WebGLRenderTarget && THREE.HalfFloatType &&
                  THREE.ShaderMaterial && THREE.WebGLRenderTarget &&
                  renderer.setRenderTarget && gl && caps && caps.isWebGL2);
      if (S.able) S.maxSamples = gl.getParameter(gl.MAX_SAMPLES) || 4;
      // THE REVERSED DEPTH BUFFER (PERF 2026-09-23, app.js): its precision is a FLOAT depth's, and the
      // canvas's is 24-bit fixed - so under it every tier draws into this target, `off` included (at
      // the canvas's own four samples), and the target's depth is 32-bit float
      S.rz = !!(caps && caps.reversedDepthBuffer);
    } catch (e) { S.able = false; }

    function disposeRT() {
      if (S.rt) { S.rt.dispose(); S.rt = null; }
      disposeWRT();
    }
    // MSAA-PLANE: the world's zero-sample target - only while the switch is on and the target has samples, the target's
    // size, type, format, depth (the reversed buffer's float, else 24 + 8) and colour-space flags (no program re-keys)
    function disposeWRT() {
      const t = S.po.wrt; if (!t) return;
      if (t.depthTexture) t.depthTexture.dispose();
      t.dispose(); S.po.wrt = null;
    }
    function buildWRT() {
      disposeWRT();
      if (!S.po.on || !S.rt || !(S.rt.samples > 0) || !THREE.DepthTexture || !THREE.Group) return null;
      const W = S.rt.width, H = S.rt.height;
      const t = new THREE.WebGLRenderTarget(W, H, {
        minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, type: THREE.HalfFloatType,
        format: THREE.RGBAFormat, depthBuffer: true, stencilBuffer: true,
        depthTexture: new THREE.DepthTexture(W, H, S.rz ? THREE.FloatType : THREE.UnsignedInt248Type),
      });
      t.depthTexture.format = THREE.DepthStencilFormat; t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.NearestFilter;
      t.samples = 0;
      t.isXRRenderTarget = S.rt.isXRRenderTarget; t.texture.colorSpace = S.rt.texture.colorSpace;
      S.po.wrt = t;
      return t;
    }
    // the copy quad (made once): the world's colour and depth into the multisampled target, first in the plane's pass
    // (its group's renderOrder sorts it before anything else: three's groupOrder, app.js solidSort's first key too)
    function planeCopy() {
      const P = S.po;
      if (P.copyGrp) return P.copyGrp;
      if (typeof MATLIB === 'undefined' || !MATLIB.make || !S.quad) return null;
      P.copyU = { tCol: { value: null }, tDep: { value: null } };
      const mat = MATLIB.make(THREE, 'shader', { uniforms: P.copyU, vertexShader: PLANE_COPY_VS, fragmentShader: PLANE_COPY_FS,
        depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth, blending: THREE.NoBlending, transparent: false, toneMapped: false },
        'post / AA resolve / msaa plane copy');
      const m = new THREE.Mesh(S.quad.geometry, mat); m.frustumCulled = false; m.name = 'msaaPlaneCopy';
      const g = new THREE.Group(); g.name = 'msaaPlaneCopy'; g.renderOrder = -1e9; g.add(m);
      g.layers.mask = m.layers.mask = 1 << PLANE_LAYER;
      g.matrixAutoUpdate = m.matrixAutoUpdate = false;
      P.copyGrp = g;
      return g;
    }

    const drawScale = () => Math.max(S.scale, S.floor);   // the scale the frame is drawn at (the floor over the render scale)
    function buildRT() {
      disposeRT();
      if (!S.able || (S.tier === 'off' && !S.needRT && !S.rz && drawScale() >= 0.999)) return;
      const R = S.ss * drawScale();   // the target over the canvas: the tier's supersample times the drawn scale
      const SW = Math.max(1, Math.round(S.w * R));
      const SH = Math.max(1, Math.round(S.h * R));
      S.rt = new THREE.WebGLRenderTarget(SW, SH, {
        minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
        generateMipmaps: false, type: THREE.HalfFloatType,
        format: THREE.RGBAFormat, depthBuffer: true,
        // THE STENCIL RIDES ALONG OR THE SILHOUETTE DIES. r128 render targets
        // default `stencilBuffer: false`, and the G131 selection silhouette is
        // drawn WITH the stencil (mask stamps a bit, shell tests NotEqual).
        // On a target without one the mask stamps nothing, the test passes
        // everywhere and the shell floods the part solid — which is exactly
        // what the user saw in the first build. With it, r128 allocates a
        // multisampled DEPTH24_STENCIL8 renderbuffer, same as the canvas has.
        stencilBuffer: true,
        // THE SCENE'S DEPTH, READABLE (CLOUDS C1): r186 resolves the multisampled depth into this
        // texture when the target is left (resolveDepthBuffer), 24-bit depth + the 8-bit stencil
        // UNDER THE REVERSED BUFFER it is FLOAT depth + the stencil (DEPTH32F_STENCIL8, the multisampled
        // renderbuffer's format follows the texture's type), and resolved only when a pass reads it
        depthTexture: (S.needRT || S.rz) && THREE.DepthTexture ? new THREE.DepthTexture(SW, SH, S.rz ? THREE.FloatType : THREE.UnsignedInt248Type) : null,   // null, not undefined: r186's setter reads it
      });
      if (S.rt.depthTexture) { S.rt.depthTexture.format = THREE.DepthStencilFormat; S.rt.depthTexture.minFilter = S.rt.depthTexture.magFilter = THREE.NearestFilter; }
      S.rt.resolveDepthBuffer = !!S.needRT;
      // THE STENCIL IS NEVER RESOLVED (PERF 2026-09-23): nothing reads the resolved texture's stencil (the
      // silhouette's stencil lives and dies inside the multisampled pass), and r186 resolves it by default -
      // ANGLE on D3D11 has no native depth-stencil resolve, so every frame paid a shader pass over every
      // sample of the stencil: 11.6 ms at 8x MSAA, 1080p, 300 m over the Jolene field (the frame study)
      S.rt.resolveStencilBuffer = false;
      S.rt.samples = Math.min(S.tier === 'off' && !S.needRT && S.rz ? 4 : S.samples, S.maxSamples);
      // G1460 (SOFT-GPU): no MSAA in the target on a software renderer - SwiftShader runs the fragment work per sample, and
      // the scene pass is the whole frame there (the resolve's tent filter still smooths the edges a little)
      if (typeof window !== 'undefined' && window.GFX && window.GFX.soft && window.GFX.soft()) S.rt.samples = 0;
      // G1524 (POTATO-DEEP): the build budget's cap on the target's samples (laptop 0: an integrated part's memory bandwidth
      // is the frame - four samples are four times the target's bytes written and resolved); GFX.apply sets it (setMsaaCap)
      if (S.msaaCap != null) S.rt.samples = Math.min(S.rt.samples, S.msaaCap);
      // THE TWO LINES THAT KEEP THE GAME LOOKING LIKE THE GAME (see THE TARGET
      // IS DISPLAY-SPACE in the header): the XR-target rule makes r186 treat
      // this target like the canvas — materials tone-map and encode on the
      // way in, per their own toneMapped, into the space this texture names —
      // and therefore makes the blend unit composite in display space, exactly
      // as it does on the canvas. Without them every transparent material in
      // the scene re-composites in linear light and the sky is tone-mapped
      // twice.
      // THE LINEAR SPLIT (G448.3): with S.linear the target is an ordinary
      // linear target - materials write radiance, the blend unit composites in
      // linear light (a canopy's reflection SUMS with the cabin behind it
      // before the one tone map in the blit) - and the two lines below are not
      // taken. The display-space rule stays the default and the fallback.
      if (!S.linear) {
        S.rt.isXRRenderTarget = true;
        S.rt.texture.colorSpace = THREE.SRGBColorSpace;
      } else {
        S.rt.isXRRenderTarget = false;
        S.rt.texture.colorSpace = THREE.LinearSRGBColorSpace;
      }
      if (!S.fsScene) {
        S.fsScene = new THREE.Scene();
        S.fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        S.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
        S.quad.frustumCulled = false;
        S.fsScene.add(S.quad);
      }
      if (!S.eyeWhite) { S.eyeWhite = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); S.eyeWhite.needsUpdate = true; }
      if (!S.eyeU.value) S.eyeU.value = S.eyeWhite;
      const u = blitUniforms();
      u.tSrc.value = S.rt.texture; u.uTexel.value.set(1 / SW, 1 / SH); u.uR.value = R; u.uDither.value = S.dither;
      S.mat = blitMat(R > 1.001 ? AA_FS_TENT : R < 0.999 ? AA_FS_UP : AA_FS_BLIT);
      S.quad.material = S.mat;
      if (S.po.on) buildWRT();   // MSAA-PLANE: the world's target follows the multisampled one (switch off: never made)
    }

    // G1998c (HWCOV, AA-RESOLVE-CHURN): ONE BLIT MATERIAL PER FRAGMENT VARIANT, KEPT, ALL SHARING ONE UNIFORMS OBJECT.
    // buildRT runs on every size, scale or tier change, and it used to dispose the blit and build a new one - the last
    // user of its program gone, three deleted the program and the next frame linked it again, synchronously: 211 / 167 /
    // 672 ms on the world -> garage hand-over (the s7_prof profiles, program 66e30961). The target changes, the program
    // does not: a rebuild re-points the shared uniforms and picks the kept material for the ratio's variant.
    function blitUniforms() {
      if (!S.u) S.u = Object.assign({ tSrc: { value: null }, tEyeK: S.eyeU, uTexel: { value: new THREE.Vector2(1, 1) }, uR: { value: 1 }, uDither: { value: S.dither } },
        (typeof window !== 'undefined' && window.LIGHT_RIG && window.LIGHT_RIG.nightU) || {});   // G2600: the night eye's uniforms, shared by reference (light_rig)
      return S.u;
    }
    function blitMat(fs) {
      const k = (fs === AA_FS_TENT ? 'tent' : fs === AA_FS_UP ? 'up' : 'blit') + (S.linear ? ':lin' : '');
      return S.mats[k] || (S.mats[k] = new THREE.ShaderMaterial({ userData: { progOwner: 'post / AA resolve / blit' },
        uniforms: blitUniforms(),
        vertexShader: AA_VS,
        fragmentShader: fs(),   // G2600: the text built at the material, when light_rig's night eye is loaded
        defines: S.linear ? { AA_LINEAR: 1 } : {},
        depthTest: false, depthWrite: false,
        toneMapped: true,     // the blit carries the renderer's tone map in linear mode (a no-op define otherwise)
      }));
    }

    function setTier(k) {
      const t = AA_TIERS[k] || AA_TIERS[AA_DEF];
      const key = AA_TIERS[k] ? k : AA_DEF;
      if (!S.able) { S.tier = 'off'; S.ss = 1; S.samples = 0; disposeRT(); return S.tier; }
      S.tier = key; S.ss = t.ss; S.samples = t.samples;
      buildRT();
      try { localStorage.setItem(AA_PREF, key); } catch (e) {}
      return S.tier;
    }

    // setScale(k): the render scale, 0.5..1 - the scene drawn at k x the canvas and enlarged by the resolve
    // (the floor over it: a scale change under the floor keeps the drawn frame, its target not rebuilt)
    function setScale(k) { k = Math.max(0.5, Math.min(1, +k || 1)); if (Math.abs(k - S.scale) < 1e-3) return S.scale; const d0 = drawScale(); S.scale = k; if (Math.abs(drawScale() - d0) >= 1e-3) buildRT();
      // (PERF-TRACE 9: the render scale in the flight log when it CHANGES - the automatic scale's steps were never seen in a flight)
      try { if (typeof FLIGHT_REC !== 'undefined' && FLIGHT_REC.event) FLIGHT_REC.event('aascale', null, { scale: k, auto: AUTO.on ? 1 : 0, w: S.rt ? S.rt.width : null, h: S.rt ? S.rt.height : null, targetMs: Math.round(AUTO.T * 10) / 10 }); } catch (e) {}   // (targetMs: the frame time the automatic scale aims at - the frame cap's, app.js tellScale)
      return S.scale; }
    // setFloor(f): the drawn scale's floor (0 = none, 1 = the canvas's own resolution whatever the render scale) - MOBILE-LOOP 5
    // (the user, 30 Nov: "don't downgrade the garage resolution in any case"): app.js holds the phone's garage at 1, the flight at 0.
    // The target is rebuilt only when the drawn scale changes (a garage <-> flight crossing on a scale under 1)
    // (MOBILE-LOOP 6, the user via A0 30 Nov: every profile, every preset.) THE AUTO SCALE SITS OUT A FLOORED FRAME: its steps would
    // change nothing drawn there (an "unpaid" step taken back, its hold doubled for nothing) - at a crossing its readings start over
    // and the GPU timings still in flight from the other side are dropped
    function setFloor(f) { f = Math.max(0, Math.min(1, +f || 0)); if (Math.abs(f - S.floor) < 1e-3) return S.floor; const d0 = drawScale(); S.floor = f;
      AUTO.fr = []; AUTO.gpu = []; AUTO.last = 0; AUTO.probe = AUTO.up = null; AUTO.skipQ = AUTO.q.length;
      if (Math.abs(drawScale() - d0) >= 1e-3) buildRT(); return S.floor; }
    // THE AUTO SCALE (PERF 2026-09-23, G528): the render scale held to the frame budget - a new player's machine is not
    // known, and a big screen or a small GPU is exactly what the scale buys back. Every 30 frames the median frame is
    // read: over 1.08 x the budget (60 fps) the scale steps DOWN one of the menu's own steps (1 / .85 / .75 / .67 / .5,
    // a target rebuild each, at most every 2 s) - and the next reading must show it PAID: a frame the CPU binds (1080p
    // on the reference box: three's draws) does not get faster with fewer pixels, so an unpaid step is taken back and
    // the scale left alone for 30 s (doubling on each repeat, 5 min at most) - the picture is never blurred for nothing.
    // It steps UP when the frame holds the budget and the scene's own GPU time (the timer query round the scene pass)
    // says the next step's pixels fit in 80 % of it; an up step that then misses holds the ups for a minute.
    const AUTO = { on: false, T: 1000 / 60, steps: [1, 0.85, 0.75, 0.67, 0.5], i: 0, G0: 0, fr: [], gpu: [], q: [], last: 0, since: 0,
                   probe: null, up: null, holdDown: 0, holdUp: 0, reverts: 0, ext: null, stats: { down: 0, up: 0, reverts: 0 } };
    function autoScale(on) {
      on = !!on;
      AUTO.on = on; AUTO.fr = []; AUTO.gpu = []; AUTO.last = 0; AUTO.probe = AUTO.up = null;
      if (on) {
        let bi = 0, bd = 9;
        AUTO.steps.forEach((k, i) => { const d = Math.abs(k - S.scale); if (d < bd) { bd = d; bi = i; } });
        AUTO.i = bi;
        if (!AUTO.ext) { try { AUTO.ext = renderer.getContext().getExtension('EXT_disjoint_timer_query_webgl2'); } catch (e) {} }
      }
      return AUTO.on;
    }
    const aMed = a => { const b = a.slice().sort((x, y) => x - y); return b[b.length >> 1]; };
    function autoStep(i, t) { AUTO.stats[i > AUTO.i ? 'down' : 'up']++; AUTO.i = i; AUTO.since = t; setScale(AUTO.steps[i]); AUTO.fr = []; AUTO.gpu = []; }
    function autoTick() {
      const t = performance.now();
      if (AUTO.last) { const dt = t - AUTO.last; if (dt < 250) AUTO.fr.push(dt); }   // a stall (a tab away, a load) is not a frame
      AUTO.last = t;
      const gl = renderer.getContext(), ext = AUTO.ext;
      while (ext && AUTO.q.length && gl.getQueryParameter(AUTO.q[0], gl.QUERY_RESULT_AVAILABLE)) {
        const q = AUTO.q.shift();
        if (AUTO.skipQ > 0) AUTO.skipQ--;   // (a timing from before a floor crossing)
        else if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) AUTO.gpu.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
        gl.deleteQuery(q);
      }
      if (AUTO.fr.length < 30) return;
      const f = aMed(AUTO.fr), g = AUTO.gpu.length >= 5 ? aMed(AUTO.gpu) : null;
      AUTO.fr = []; AUTO.gpu = [];
      const ni = aaAutoDecide(AUTO, f, g, t);
      if (ni !== AUTO.i) autoStep(ni, t);
    }
    function setSize(w, h) {
      if (w === S.w && h === S.h) return;
      S.w = Math.max(1, w | 0); S.h = Math.max(1, h | 0);
      buildRT();
    }

    // MSAA-PLANE: the scene pass split in two (see the block at the top of the file). Called with S.rt bound; returns false
    // (having drawn nothing) when it cannot run - render() then draws the scene as today. Every mask, hook and flag it
    // touches is put back in the finally, a throw included.
    const planeNoop = function () {};
    function planeLights(scene) {   // the scene's lights, walked again every 30 frames or when its top level changes
      const P = S.po;
      if (P.lightScene !== scene || P.lightKids !== scene.children.length || ++P.lightAge >= 30) {
        P.lightScene = scene; P.lightKids = scene.children.length; P.lightAge = 0; P.lightsW.length = 0;
        scene.traverse(o => { if (o.isLight) P.lightsW.push(o); });
      }
      return P.lightsW;
    }
    // v2 THE CROP (Perf Lead, 23 Dec eve): the plane's box on the screen, in the target's pixels [x0, y0, x1, y1] (origin bottom
    // left, as the scissor and the blit count), or null with the reason in stats.cropWhy. The union of the world spheres of the
    // craft's DRAWN renderables (visible, on the plane's layer this frame, writing colour), each padded 5 % + 0.25 m (a flexed
    // wing, a skin posed off its bind sphere), its AABB's eight corners projected, 8 px of pad. No box (the whole pass as v1):
    // a renderable with no bound of its own (frustumCulled off and drawing - spray points, the floats' panels: their spheres
    // are not kept), a corner behind the eye (the cockpit view, the eye inside the box), or a box over 70 % of the screen.
    // v4 (Perf Lead 23 Dec night, the 3080: the crop never fired - every craft mesh is frustumCulled=false, app.js's model
    // build): THE BOX FROM THE MODEL'S REST SPHERE. Once per model (again when its parts change: the count and the
    // geometries' ids), the union of its meshes' bounding spheres in the MODEL'S OWN FRAME (the geometry's rest bound - a
    // skinned or flexed vertex moves in the shader, not in it; an instanced mesh its instances' bound), padded 10 % + 0.1 m
    // for the flex and the moving surfaces. Points and sprites take no part (spray, nodes: they move on their own). Each
    // frame: the centre through the model's world matrix and the camera, the sphere's square in VIEW space projected (it
    // holds the sphere's picture). The fallbacks stay: the eye inside the sphere (the cockpit) or a corner at or behind the
    // eye = no box; a box over 70 % of the screen = no box.
    // v5 (Perf Lead, the 1060: v4's sphere far too big - "box 100 %", "the eye inside", "a corner behind the eye"): v4 TRUSTED
    // THE GEOMETRIES' PRESET SPHERES, and the craft's skinned meshes carry spheres in other frames: the flown bake's folds
    // (flown_bake.js) set geometry.boundingSphere and mesh.boundingSphere from their bones' WORLD matrices at bake time
    // ("its sphere where the parts stand", never read by three: every craft mesh is frustumCulled off), so v4 moved a
    // world-space sphere by the model's world matrix again - the aeroplane's distance from the world's origin added to it.
    // Now the sphere is MEASURED from the vertices, through what draws them: a mesh's vertices by (model frame <- its world
    // matrix), a skinned mesh's by its bones as three's shader does (bindMatrixInverse x sum w (bone x boneInverse) x
    // bindMatrix, then its world matrix), an instanced mesh's local box corners per instance. Once per model and part set
    // (the visible parts the camera sees: count + geometry ids); the box's centre, the farthest vertex from it, padded 5 %
    // + 0.1 m. planeState().sphereTop: the three parts reaching farthest from the centre [name, m].
    const PLANE_SPHERES = new WeakMap();
    const colourOf = o => { const mats = Array.isArray(o.material) ? o.material : [o.material]; return mats.some(m => m && m.visible !== false && m.colorWrite !== false); };
    const planePart = (o, CB) => (o.isMesh || o.isLine) && !o.isPoints && o.geometry && o.geometry.attributes && o.geometry.attributes.position && o.matrixWorld
      && o.layers && (o.layers.mask & CB) && colourOf(o);
    function planeSig(model, CB) {
      let n = 0, ids = 0;
      const each = o => { if (planePart(o, CB)) { n++; ids += (o.geometry.id | 0) + 1 + (o.isSkinnedMesh ? 7 : 0); } };
      if (model.traverseVisible) model.traverseVisible(each); else model.traverse(each);
      return n + ':' + ids;
    }
    // column-major 4x4: a x b, and the inverse of an affine one
    function m4mul(a, b, o) {
      o = o || new Array(16);
      for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
      return o;
    }
    function m4invAffine(M) {
      const a0 = M[0], a1 = M[1], a2 = M[2], b0 = M[4], b1 = M[5], b2 = M[6], c0 = M[8], c1 = M[9], c2 = M[10];
      const det = a0 * (b1 * c2 - b2 * c1) - b0 * (a1 * c2 - a2 * c1) + c0 * (a1 * b2 - a2 * b1);
      if (!(Math.abs(det) > 1e-12)) return null;
      const d = 1 / det;
      const r00 = (b1 * c2 - b2 * c1) * d, r01 = (c1 * a2 - c2 * a1) * d, r02 = (a1 * b2 - a2 * b1) * d;
      const r10 = (c0 * b2 - b0 * c2) * d, r11 = (a0 * c2 - c0 * a2) * d, r12 = (b0 * a2 - a0 * b2) * d;
      const r20 = (b0 * c1 - c0 * b1) * d, r21 = (c0 * a1 - a0 * c1) * d, r22 = (a0 * b1 - b0 * a1) * d;
      // rows r0x, r1x, r2x of the inverse rotation-scale (row-major); into column-major with the translation
      const tx = M[12], ty = M[13], tz = M[14];
      return [r00, r10, r20, 0, r01, r11, r21, 0, r02, r12, r22, 0,
        -(r00 * tx + r01 * ty + r02 * tz), -(r10 * tx + r11 * ty + r12 * tz), -(r20 * tx + r21 * ty + r22 * tz), 1];
    }
    // the part's vertices into the model's frame, each handed to f(x, y, z); step: every n-th vertex (a huge part set)
    function planeVerts(o, inv, step, f) {
      const g = o.geometry, pa = g.attributes.position, n = pa.count;
      const fast = !pa.normalized && (pa.isInterleavedBufferAttribute ? pa.data && pa.data.array : pa.array);
      const arr = pa.isInterleavedBufferAttribute ? (pa.data && pa.data.array) : pa.array, st = pa.isInterleavedBufferAttribute ? pa.data.stride : (pa.itemSize || 3), of = pa.offset || 0;
      const X = i => fast ? arr[i * st + of] : pa.getX(i), Y = i => fast ? arr[i * st + of + 1] : pa.getY(i), Z = i => fast ? arr[i * st + of + 2] : pa.getZ(i);
      const W = m4mul(inv, o.matrixWorld.elements);
      if (o.isInstancedMesh && o.instanceMatrix) {
        // the local box's corners, through each instance
        let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
        for (let i = 0; i < n; i += step) { const x = X(i), y = Y(i), z = Z(i); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
        if (!(x1 >= x0)) return;
        const IM = o.instanceMatrix.array, cnt = Math.min(o.count != null ? o.count : 0, IM.length / 16), Mi = new Array(16), T = new Array(16);
        for (let k = 0; k < cnt; k++) {
          for (let j = 0; j < 16; j++) Mi[j] = IM[k * 16 + j];
          m4mul(W, Mi, T);
          for (let c = 0; c < 8; c++) { const x = c & 1 ? x1 : x0, y = c & 2 ? y1 : y0, z = c & 4 ? z1 : z0;
            f(T[0] * x + T[4] * y + T[8] * z + T[12], T[1] * x + T[5] * y + T[9] * z + T[13], T[2] * x + T[6] * y + T[10] * z + T[14]); }
        }
        return;
      }
      const sk = o.isSkinnedMesh && o.skeleton && o.skeleton.bones && g.attributes.skinIndex && g.attributes.skinWeight ? o.skeleton : null;
      if (!sk) {
        for (let i = 0; i < n; i += step) { const x = X(i), y = Y(i), z = Z(i);
          f(W[0] * x + W[4] * y + W[8] * z + W[12], W[1] * x + W[5] * y + W[9] * z + W[13], W[2] * x + W[6] * y + W[10] * z + W[14]); }
        return;
      }
      // three's skinning (SkinnedMesh.applyBoneTransform), then the world matrix: per bone (model <- world) x matrixWorld x
      // bindMatrixInverse x bone.matrixWorld x boneInverse x bindMatrix
      const pre = m4mul(W, o.bindMatrixInverse.elements), BM = o.bindMatrix.elements, mats = [];
      for (let k = 0; k < sk.bones.length; k++) {
        const bn = sk.bones[k], bi = sk.boneInverses && sk.boneInverses[k];
        mats.push(bn && bi ? m4mul(m4mul(pre, m4mul(bn.matrixWorld.elements, bi.elements)), BM) : null);
      }
      const SI = g.attributes.skinIndex, SW = g.attributes.skinWeight;
      for (let i = 0; i < n; i += step) {
        const x = X(i), y = Y(i), z = Z(i);
        let qx = 0, qy = 0, qz = 0, ws = 0;
        for (let j = 0; j < 4; j++) {
          const w = j === 0 ? SW.getX(i) : j === 1 ? SW.getY(i) : j === 2 ? SW.getZ(i) : SW.getW(i);
          if (!(w > 0)) continue;
          const T = mats[j === 0 ? SI.getX(i) : j === 1 ? SI.getY(i) : j === 2 ? SI.getZ(i) : SI.getW(i)];
          if (!T) continue;
          qx += w * (T[0] * x + T[4] * y + T[8] * z + T[12]); qy += w * (T[1] * x + T[5] * y + T[9] * z + T[13]); qz += w * (T[2] * x + T[6] * y + T[10] * z + T[14]); ws += w;
        }
        if (ws > 0) f(qx / ws, qy / ws, qz / ws);
      }
    }
    // the sphere in the model's frame: { c: [x, y, z], r, parts, top } (c null: nothing drawn)
    function planeSphere(model) {
      const CB = 1 << PLANE_LAYER, sig = planeSig(model, CB), had = PLANE_SPHERES.get(model);
      if (had && had.sig === sig) return had;
      const out = { sig, c: null, r: 0, parts: 0, top: [], verts: 0 };
      const inv = m4invAffine(model.matrixWorld.elements);
      if (!inv) { PLANE_SPHERES.set(model, out); return out; }
      const parts = [];
      const each = o => { if (planePart(o, CB)) parts.push(o); };
      if (model.traverseVisible) model.traverseVisible(each); else model.traverse(each);
      let total = 0; for (const o of parts) total += o.geometry.attributes.position.count;
      const step = Math.max(1, Math.ceil(total / 1.5e6));   // (a part set past 1.5 M vertices: every n-th one - the pad holds the rest)
      let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity, nv = 0;
      for (const o of parts) planeVerts(o, inv, step, (x, y, z) => { if (!(isFinite(x) && isFinite(y) && isFinite(z))) return; nv++;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; });
      if (nv) {
        const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2, reach = [];
        let r2 = 0;
        for (const o of parts) { let m2 = 0;
          planeVerts(o, inv, step, (x, y, z) => { const d = (x - cx) * (x - cx) + (y - cy) * (y - cy) + (z - cz) * (z - cz); if (d > m2 && isFinite(d)) m2 = d; });
          if (m2 > r2) r2 = m2; reach.push([o.name || o.type || '?', Math.round(Math.sqrt(m2) * 100) / 100]); }
        reach.sort((p, q) => q[1] - p[1]);
        out.c = [cx, cy, cz]; out.r = Math.sqrt(r2) * 1.05 + 0.1; out.parts = parts.length; out.top = reach.slice(0, 3); out.verts = nv;
      }
      PLANE_SPHERES.set(model, out);
      return out;
    }
    function planeBox(model, camera, W, H) {
      const P = S.po;
      let why = '';
      const sp = model && model.traverse && model.matrixWorld ? planeSphere(model) : null;
      if (!sp) why = 'no model';
      else if (!sp.c) why = 'nothing drawn';
      const V = camera.matrixWorldInverse && camera.matrixWorldInverse.elements, Pm = camera.projectionMatrix && camera.projectionMatrix.elements;
      if (!why && (!V || !Pm)) why = 'no camera matrices';
      let nx0 = Infinity, ny0 = Infinity, nx1 = -Infinity, ny1 = -Infinity;
      if (!why) {
        const M = model.matrixWorld.elements, c = sp.c;
        const sMax = Math.sqrt(Math.max(M[0] * M[0] + M[1] * M[1] + M[2] * M[2], M[4] * M[4] + M[5] * M[5] + M[6] * M[6], M[8] * M[8] + M[9] * M[9] + M[10] * M[10]));
        const x = M[0] * c[0] + M[4] * c[1] + M[8] * c[2] + M[12], y = M[1] * c[0] + M[5] * c[1] + M[9] * c[2] + M[13], z = M[2] * c[0] + M[6] * c[1] + M[10] * c[2] + M[14];
        const vx = V[0] * x + V[4] * y + V[8] * z + V[12], vy = V[1] * x + V[5] * y + V[9] * z + V[13], vz = V[2] * x + V[6] * y + V[10] * z + V[14];
        const sv = Math.sqrt(V[0] * V[0] + V[1] * V[1] + V[2] * V[2]) || 1;   // (a view matrix is rigid; a scaled one is honoured)
        const r = sp.r * sMax * sv;
        P.stats.sphere = Math.round(sp.r * sMax * 100) / 100; P.stats.sphereTop = sp.top;
        if (vx * vx + vy * vy + vz * vz <= r * r) why = 'the eye inside the plane\'s sphere';
        for (let i = 0; i < 8 && !why; i++) {
          const px = vx + (i & 1 ? r : -r), py = vy + (i & 2 ? r : -r), pz = vz + (i & 4 ? r : -r);
          const qx = Pm[0] * px + Pm[4] * py + Pm[8] * pz + Pm[12], qy = Pm[1] * px + Pm[5] * py + Pm[9] * pz + Pm[13], qw = Pm[3] * px + Pm[7] * py + Pm[11] * pz + Pm[15];
          if (!(qw > 1e-6)) { why = 'a corner behind the eye'; break; }
          const nx = qx / qw, ny = qy / qw;
          if (nx < nx0) nx0 = nx; if (nx > nx1) nx1 = nx; if (ny < ny0) ny0 = ny; if (ny > ny1) ny1 = ny;
        }
      }
      let box = null;
      if (!why) {
        const PAD = 8, cl = (v, m) => Math.max(0, Math.min(m, v));
        box = [cl(Math.floor((nx0 * 0.5 + 0.5) * W) - PAD, W), cl(Math.floor((ny0 * 0.5 + 0.5) * H) - PAD, H),
               cl(Math.ceil((nx1 * 0.5 + 0.5) * W) + PAD, W), cl(Math.ceil((ny1 * 0.5 + 0.5) * H) + PAD, H)];
        if (box[2] - box[0] < 1) box[2] = Math.min(W, box[0] + 1), box[0] = box[2] - 1;   // (the plane off the screen: a 1 px box, the world everywhere else)
        if (box[3] - box[1] < 1) box[3] = Math.min(H, box[1] + 1), box[1] = box[3] - 1;
        const frac = (box[2] - box[0]) * (box[3] - box[1]) / (W * H);
        if (frac > 0.7) { why = 'box ' + Math.round(frac * 100) + ' % of the screen'; box = null; }
      }
      P.stats.cropWhy = why;
      return box;
    }
    // the effects drawn after the plane must be unlit three ShaderMaterials to be drawn again in a scene of their own (no lights
    // there: a lit one would re-key) - the clouds' composite, rain, dust and spray all are
    function planeUnlit(roots) {
      let ok = true;
      for (let i = 0; i < roots.length && ok; i++) roots[i].traverse(o => { if (!ok || !(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return;
        for (const m of (Array.isArray(o.material) ? o.material : [o.material])) if (m && !(m.isShaderMaterial && m.lights !== true)) ok = false; });
      return ok;
    }
    // the world's picture OUTSIDE the box into the target's RESOLVED buffers (colour, and the depth when a pass reads it): four
    // strips, zero samples to zero samples (shed_shadow.js copyDepth's way). null when the framebuffers are not there yet
    function planeFbs() {
      const pr = renderer.properties, gl = renderer.getContext && renderer.getContext();
      if (!pr || !pr.get || !gl || !renderer.state || !renderer.state.bindFramebuffer) return null;
      const fs = pr.get(S.po.wrt).__webglFramebuffer, fd = pr.get(S.rt).__webglFramebuffer;
      return fs && fd && !Array.isArray(fs) && !Array.isArray(fd) ? { gl, fs, fd } : null;
    }
    function planeOutside(F, box) {
      const { gl, fs, fd } = F, st = renderer.state, W = S.rt.width, H = S.rt.height;
      const mask = gl.COLOR_BUFFER_BIT | (S.rt.depthTexture && S.rt.resolveDepthBuffer ? gl.DEPTH_BUFFER_BIT : 0);
      st.setScissorTest(false);
      st.bindFramebuffer(gl.READ_FRAMEBUFFER, fs); st.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fd);
      let k = 0;
      const strip = (a, b, c, d) => { if (c > a && d > b) { gl.blitFramebuffer(a, b, c, d, a, b, c, d, mask, gl.NEAREST); k++; } };
      strip(0, 0, W, box[1]); strip(0, box[3], W, H); strip(0, box[1], box[0], box[3]); strip(box[2], box[1], W, box[3]);
      st.bindFramebuffer(gl.READ_FRAMEBUFFER, null); st.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      return k;
    }
    function planeRender(scene, camera, GM) {
      const P = S.po, craft = P.craft, after = P.after || [], fx = P.fx || [];
      // v4: the model group (app.js's model.grp; none handed: the craft itself) - its rest sphere is the crop's box
      const model = P.model && P.model.parent ? P.model : craft;
      P.craft = null; P.after = null; P.fx = null; P.model = null;   // (handed over for ONE frame: a frame app.js did not hand over draws as today)
      if (!P.wrt || P.wrt.width !== S.rt.width || P.wrt.height !== S.rt.height) buildWRT();
      const grp = planeCopy();
      if (!P.wrt || !grp || !camera.layers) { P.stats.skipped = !P.wrt ? 'no world target' : !grp ? 'no copy quad (MATLIB)' : 'no camera layers'; return false; }
      // v3: the copy's test at ALWAYS as the GL sees it (three's reversed table turns AlwaysDepth into NEVER, NeverDepth into
      // ALWAYS - a depth function is no part of the program's key)
      const cq = grp.children[0], cm = cq.material, DB = renderer.state && renderer.state.buffers && renderer.state.buffers.depth;
      cm.depthFunc = (DB && typeof DB.getReversed === 'function' ? DB.getReversed() : S.rz) ? THREE.NeverDepth : THREE.AlwaysDepth;
      // v3: the copy's program linked before its first plane frame (the draw guard holds a draw with no program: a held copy
      // = a missing copy); the target is the multisampled one here (render() set it), so the program keys as it will draw
      P.copyU.tCol.value = P.wrt.texture; P.copyU.tDep.value = P.wrt.depthTexture;
      const cpr = renderer.properties && renderer.properties.get ? renderer.properties.get(cm) : null;
      if (cpr && typeof renderer.compileAsync === 'function') {
        if (cpr.programs === undefined && !P.linking) {
          P.linking = true;
          try { renderer.setRenderTarget(S.rt); renderer.compileAsync(cq, camera, scene).then(() => { P.linking = false; }, () => { P.linking = false; }); } catch (e) { P.linking = false; }
        }
        const cp = cpr.currentProgram;
        if (cpr.programs === undefined || !cp || (typeof cp.isReady === 'function' && !cp.isReady())) { P.stats.skipped = 'copy linking'; return false; }
      }
      const CB = 1 << PLANE_LAYER, camMask = camera.layers.mask, wMask = camMask & ~CB;
      const objs = P.objs, masks = P.masks, lit = P.lit, litM = P.litM, lightsC = P.lightsC, roots = P.roots, pars = P.pars;
      lightsC.length = 0; roots.length = 0;
      let n = 0, nl = 0, nAfter = 0, np = 0, box = null;
      const SM = renderer.shadowMap, smR = SM && typeof SM.render === 'function' ? SM.render : null;
      const ac = renderer.autoClear, bg = scene.background, mwa = scene.matrixWorldAutoUpdate, obr = scene.onBeforeRender, oar = scene.onAfterRender;
      let added = false;
      // what is drawn AFTER the plane, in its pass: the clouds' composite always; dust, rain and spray only with dustInWorld off
      // (on: they stay on their layers and the world pass draws them at zero samples, under the plane)
      for (let i = 0; i < after.length; i++) roots.push(after[i]);
      if (!P.opts.dustInWorld) for (let i = 0; i < fx.length; i++) roots.push(fx[i]);
      // the plane's renderables onto PLANE_LAYER alone (0 if the camera did not see them: drawn by neither pass), its groups
      // keep their own layers and gain it (their renderOrder still sorts their children); its lights stay as they are
      const walk = o => {
        const L = o.layers; if (!L) return;
        if (o.isLight) { lightsC.push(o); return; }   // (the craft's own lamps: this frame's, whatever the cached walk saw)
        if (o.isMesh || o.isPoints || o.isLine || o.isSprite) { objs[n] = o; masks[n++] = L.mask; L.mask = (L.mask & wMask) ? CB : 0; }
        else if ((o.isGroup || o.isLOD) && (L.mask & wMask)) { objs[n] = o; masks[n++] = L.mask; L.mask |= CB; }
      };
      try {
        // v4: cropping, what the craft holds OUTSIDE its model group (spray sheets and points, a physics float, the flex
        // cage's debug lines: they move on their own, out of the model's sphere) stays with the world pass at zero samples
        let outside = 0;
        if (P.opts.crop && model !== craft) {
          const out = o => { if (o === model) return; if (o.isLight) { lightsC.push(o); return; } if (o !== craft && (o.isMesh || o.isPoints || o.isLine || o.isSprite)) outside++; for (let i = 0; i < o.children.length; i++) out(o.children[i]); };
          walk(craft); out(craft); model.traverse(walk);
        } else craft.traverse(walk);
        P.stats.outside = outside;
        let k = 0;
        for (let i = 0; i < roots.length; i++) { const o = roots[i]; if (o && o.parent && o !== craft && o.traverse) { const n0 = n; o.traverse(walk); if (n > n0) { nAfter++; roots[k++] = o; } } }
        roots.length = k;
        // 1. THE WORLD, zero samples; the shadow pass in it sees the plane (three tests the MAIN camera's layers there)
        renderer.setRenderTarget(P.wrt);
        camera.layers.mask = wMask;
        if (smR) SM.render = function () { const m = camera.layers.mask; camera.layers.mask = m | CB; try { return smR.apply(this, arguments); } finally { camera.layers.mask = m; } };
        renderer.render(scene, camera);
        if (smR) SM.render = smR;
        // the crop: the plane's box, when the outside can be put back from the world's target (the framebuffers there, the
        // after-effects drawable in a scene of their own, no multisampled-render-to-texture - its implicit resolve is whole)
        P.stats.box = null; P.stats.crop = 0; P.stats.strips = 0;
        const F = P.opts.crop ? planeFbs() : null;
        if (P.opts.crop) {
          const msrtt = !!(renderer.extensions && renderer.extensions.has && renderer.extensions.has('WEBGL_multisampled_render_to_texture'));
          if (!F) P.stats.cropWhy = 'no framebuffers yet'; else if (msrtt) P.stats.cropWhy = 'multisampled render to texture';
          else if (!planeUnlit(roots)) P.stats.cropWhy = 'a lit effect after the plane';
          else box = planeBox(model, camera, S.rt.width, S.rt.height);
        } else P.stats.cropWhy = 'off';
        // 2. THE PLANE, multisampled: the copy quad first, then the plane and what stands before it - one render, one resolve
        //    (cropped: the copy, the draws AND the resolve are held to the box by the target's scissor - a blit is scissored too)
        if (GM) GM('msaa plane pass');
        const lights = planeLights(scene);
        // the lights the world pass saw carry the layer for this pass: the same light set, so no program re-keys
        // (a lamp of the craft is in both lists: carrying the layer already means it was taken this frame)
        const lightOn = L => { if (L.layers && (L.layers.mask & wMask) && !(L.layers.mask & CB)) { lit[nl] = L; litM[nl++] = L.layers.mask; L.layers.mask |= CB; } };
        for (let i = 0; i < lights.length; i++) lightOn(lights[i]);
        for (let i = 0; i < lightsC.length; i++) lightOn(lightsC[i]);
        P.copyU.tCol.value = P.wrt.texture; P.copyU.tDep.value = P.wrt.depthTexture;
        scene.add(grp); added = true;
        if (box) { S.rt.scissor.set(box[0], box[1], box[2] - box[0], box[3] - box[1]); S.rt.scissorTest = true; }
        renderer.setRenderTarget(S.rt);
        camera.layers.mask = CB;
        renderer.autoClear = false;
        renderer.clear(true, true, true);   // v3: never the last frame's plane (in the box when cropped: a clear is scissored)
        if (smR) SM.render = planeNoop;
        scene.background = null; scene.matrixWorldAutoUpdate = false; scene.onBeforeRender = planeNoop; scene.onAfterRender = planeNoop;
        grp.updateMatrixWorld(true);
        renderer.render(scene, camera);
        if (box) {
          S.rt.scissorTest = false; renderer.state.setScissorTest(false);
          // 3. OUTSIDE THE BOX: what was drawn after the plane, drawn again over the world at zero samples (its own scene: the
          //    roots lent and given back, water.js's way for the same quad), then the world's target into the resolved
          //    buffers there. Inside the box the resolve's picture stands; the two meet on equal pixels (a world pixel's four
          //    samples are one copied value)
          if (roots.length) {
            const AS = P.afterScene || (P.afterScene = new THREE.Scene());
            AS.name = 'msaaPlaneAfter'; AS.matrixWorldAutoUpdate = false; AS.fog = scene.fog;
            for (let i = 0; i < roots.length; i++) { pars[np++] = roots[i].parent; AS.add(roots[i]); }
            renderer.setRenderTarget(P.wrt);
            renderer.render(AS, camera);
          }
          P.stats.strips = planeOutside(F, box);
          P.stats.box = box.slice(); P.stats.crop = (box[2] - box[0]) * (box[3] - box[1]) / (S.rt.width * S.rt.height);
        }
        P.stats.frames++; P.stats.objs = n; P.stats.lights = nl; P.stats.after = nAfter; P.stats.skipped = '';
      } finally {
        for (let i = np - 1; i >= 0; i--) { if (pars[i]) pars[i].add(roots[i]); pars[i] = null; }   // (the lent roots home first)
        if (S.rt.scissorTest) S.rt.scissorTest = false;
        camera.layers.mask = camMask;
        if (smR) SM.render = smR;
        renderer.autoClear = ac;
        if (added) scene.remove(grp);
        scene.background = bg; scene.matrixWorldAutoUpdate = mwa; scene.onBeforeRender = obr; scene.onAfterRender = oar;
        for (let i = nl - 1; i >= 0; i--) { lit[i].layers.mask = litM[i]; lit[i] = null; }
        for (let i = n - 1; i >= 0; i--) { objs[i].layers.mask = masks[i]; objs[i] = null; }   // (backwards: a thing walked twice gets its first mask)
        renderer.setRenderTarget(S.rt);   // (rebinds: the strips' blit left the framebuffer bindings at null)
      }
      return true;
    }

    // THE ONE CALL app.js MAKES. It stands exactly where `renderer.render` did,
    // and when the tier is `off` it IS `renderer.render` — so the old path is
    // never emulated, only stepped around.
    function render(scene, camera) {
      if (!S.rt) { renderer.render(scene, camera); return false; }
      // TONE MAPPING AND EXPOSURE ARE NOT TOUCHED. The materials do both, into
      // an encoded target, exactly as they do onto the canvas — so the hangar's
      // moods reach the frame without this pass knowing they exist.
      const autoLive = AUTO.on && S.floor < 1e-3;   // (a floored frame - the garage: the auto scale sits out, setFloor)
      if (autoLive) autoTick();
      const prevTarget = renderer.getRenderTarget ? renderer.getRenderTarget() : null;
      // THE PRE HOOK (A6): the clouds march BEFORE the scene, off the previous frame's resolved depth
      // (their integration's end - a frame stale at a ridge, invisible), and composite INSIDE the pass
      // as a quad at their own depth (the silhouettes per MSAA sample) - see clouds.js COMP_FRAG
      // G650 THE CLOUDS KEEP UP WITH AN ORBIT (A2-SHADOW-SKY; the user: "Synchronizing the movement of the clouds and
      // the rest of the world on camera orbiting is really important"): the march reads camera.matrixWorld, and at this
      // point the frame's lookAt has only set the quaternion - Object3D.lookAt refreshes the world matrix BEFORE it
      // turns, not after, and renderer.render (which would) comes next. So the clouds were marched with this frame's
      // eye position and LAST frame's rotation: they slid against the world while orbiting, more as the fps fell, and
      // snapped back on a mirror-capture frame (the mirror refreshes the camera). The matrix is made current first.
      // PERF-TRACE 9 (?recgpu=pass): the passes of this function, each its own GPU timer segment (FLIGHT_REC.gpuMark returns at once without the switch)
      const GM = (typeof FLIGHT_REC !== 'undefined' && FLIGHT_REC.gpuMark) || null;
      if (GM && S.pre) GM('clouds march');
      if (S.pre) { if (camera.updateWorldMatrix) camera.updateWorldMatrix(true, false); S.pre(renderer, camera, S.rt, scene); }
      if (GM) GM('scene pass');
      renderer.setRenderTarget(S.rt);
      // the auto scale's GPU reading: the scene pass alone (the clouds' and the post passes' own timers are outside it)
      let aq = null;
      if (autoLive && AUTO.ext && AUTO.q.length < 6 && (typeof FLIGHT_REC === 'undefined' || !FLIGHT_REC.gpuMay || FLIGHT_REC.gpuMay())) {   // (PERF-1 P1: the recorder's arbitration)
        const gl = renderer.getContext(); aq = gl.createQuery(); gl.beginQuery(AUTO.ext.TIME_ELAPSED_EXT, aq); }
      // MSAA-PLANE (prototype, off by default): the samples on the plane alone - the switch on, a flight frame (app.js handed
      // this scene and its craft over), the target multisampled; anything else draws the scene as below, as it always did
      const PO = S.po, plane = !!(PO && PO.on && PO.craft && PO.craft.parent && scene === PO.scene && S.rt.samples > 0);
      if (PO && !plane) { PO.craft = null; PO.after = null; PO.model = null; }
      if (!plane || !planeRender(scene, camera, GM)) renderer.render(scene, camera);
      if (aq) { renderer.getContext().endQuery(AUTO.ext.TIME_ELAPSED_EXT); AUTO.q.push(aq); }
      if (GM && S.overlay) GM('clouds overlay');
      if (S.overlay) S.overlay(renderer, camera, S.rt);     // the clouds' march (reads the target's depth)
      renderer.setRenderTarget(prevTarget);
      // G1340 (SHADER-GUARD) A HELD FRAME IS NEVER PRESENTED: when the draw guard held a draw in this scene pass (its
      // program still linking), the resolve and the post hook are skipped - nothing reaches the canvas this frame, so the
      // page keeps showing the last whole frame (never a partial one: a ground missing for a frame is the sky's colour)
      if (S.hold && S.hold()) { S.held = (S.held || 0) + 1; return 'held'; }   // (23 Nov, PERF-TRACE: S has no `held` to start with - `S.held++` made it NaN and held() read 0 for ever)
      if (GM) GM('aa resolve');
      renderer.render(S.fsScene, S.fsCam);
      // THE POST HOOK (CLOUDS C2): the clouds composite onto the RESOLVED frame, not into the
      // multisampled target - three resolves the whole 8x target at the end of every render()
      // into it, and one more fullscreen draw there cost a second resolve (7 ms on a 3080 under
      // ANGLE, measured with the GPU timer; the march itself is 0.3 ms)
      if (GM && S.post) GM('post');
      if (S.post) S.post(renderer, camera, S.rt);
      // THE TAP (G1357): the flight recorder's frame catcher sees the frame's target once the post chain is done (a small
      // copy into its own target, read back asynchronously - nothing here waits on it)
      if (GM && S.tap) GM('frame tap');
      if (S.tap) S.tap(renderer, camera, S.rt);
      return true;
    }
    // needRT(on): a pass wants the target and its depth even at tier `off`
    function needRT(on) { on = !!on; if (on === S.needRT) return; S.needRT = on; buildRT(); }

    function dispose() {
      disposeRT();
      for (const k in S.mats) S.mats[k].dispose();
      S.mats = {}; S.mat = null;
    }

    // the saved choice wins over the default, as any menu choice should
    let want = AA_DEF;
    try { want = localStorage.getItem(AA_PREF) || AA_DEF; } catch (e) {}
    setTier(want);

    // THE DITHER IS A KNOB, not a constant, for two reasons that are not the
    // same reason. Tuning: +/-1 LSB clears the 97-pixel plateaus on the flank
    // but leaves the flattest stretches banded, and how much grain is worth
    // how much smoothness is the user's eye, not a number this file can pick.
    // And PROOF: a dither cannot be told apart from a colour error by staring
    // at a mean, so anything measuring this pass has to be able to turn it off.
    // That is how the +1.5 code mean shift in G144's own bring-up was shown to
    // be the grain and not a broken tone curve.
    // setLinear(on): the target linear and the tone map in the blit (rebuilds the target)
    function setLinear(on) { on = !!on; if (on === S.linear) return S.linear; S.linear = on; buildRT(); return S.linear; }
    function setDither(x) {
      S.dither = Math.max(0, Math.min(4, +x || 0));
      if (S.u) S.u.uDither.value = S.dither;
      return S.dither;
    }

    return {
      render, setSize, setTier, setScale, scale: () => S.scale, setFloor, floor: () => S.floor, drawScale, dispose,
      autoScale, autoState: () => ({ on: AUTO.on, scale: S.scale, step: AUTO.i, probing: !!(AUTO.probe || AUTO.up), holdDownS: Math.max(0, (AUTO.holdDown - performance.now()) / 1000) | 0, stats: Object.assign({}, AUTO.stats) }),
      // G586: THE BUDGET IS THE FRAME CAP'S (app.js FLYDIY_PACE): 1000/60 ms at 60, 1000/30 at 30 - held at 30 the
      // scale does not blur a picture trying for a 60 the cap will never show, and may raise it back
      autoTarget: ms => { if (ms > 0 && ms !== AUTO.T) { AUTO.T = ms; AUTO.fr = []; AUTO.gpu = []; AUTO.probe = AUTO.up = null; } return AUTO.T; }, setDither, setLinear, linear: () => S.linear,
      // EYE-GPU: the eye's factor, shared with the post chain (its .value the adapted 1x1 target, or white)
      eyeU: S.eyeU, eyeWhite: () => { if (!S.eyeWhite) { S.eyeWhite = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); S.eyeWhite.needsUpdate = true; } return S.eyeWhite; },
      needRT, setOverlay: f => { S.overlay = f || null; }, setPost: f => { S.post = f || null; }, setPre: f => { S.pre = f || null; }, setTap: f => { S.tap = f || null; },
      // the pass's own target (LOADING S2): a program compiled with it bound
      // carries the canvas's tone mapping and colour space, which is what the
      // first frame will ask for - null at tier 'off', where the canvas is the target
      target: () => S.rt || null,
      hold: fn => { S.hold = fn || null; }, held: () => S.held || 0,   // G1340: the draw guard's whole-frame hold
      // MSAA-PLANE (prototype, OFF by default: ?msaaplane=1 or setPlaneOnly(true) live). planeOnly(): the switch.
      // setPlaneCraft(craft, scene, after): app.js's handover for the NEXT render only - the craft's group (null: not a
      // flight frame), the world scene it stands in, and the effects drawn with it after the world (the clouds' composite,
      // dust, rain, spray). planeState(): what the last plane frame did (GATE AA reads the switch; Perf Lead the counts)
      planeOnly: () => !!S.po.on,
      setPlaneOnly: on => { on = !!on; if (on === S.po.on) return on; S.po.on = on; if (on) buildWRT(); else disposeWRT(); return S.po.on; },
      // (v2: fx = dust, rain and spray - with the world at zero samples while opts.dustInWorld, after the plane otherwise)
      setPlaneCraft: (craft, scene, after, fx, model) => { S.po.craft = craft || null; S.po.scene = scene || null; S.po.after = after || null; S.po.fx = fx || null; S.po.model = model || null; },
      // v2: setPlaneOpts({ dustInWorld, crop }) live, for the A/B on the page (both true by default); planeOpts() reads them
      setPlaneOpts: o => { if (o && typeof o === 'object') for (const k of ['dustInWorld', 'crop']) if (k in o) S.po.opts[k] = !!o[k]; return Object.assign({}, S.po.opts); },
      planeOpts: () => Object.assign({}, S.po.opts),
      planeState: () => ({ on: S.po.on, layer: PLANE_LAYER, world: S.po.wrt ? (S.po.wrt.width + 'x' + S.po.wrt.height) : null, samples: S.rt ? S.rt.samples : 0,
        frames: S.po.stats.frames, objs: S.po.stats.objs, lights: S.po.stats.lights, after: S.po.stats.after, skipped: S.po.stats.skipped,
        opts: Object.assign({}, S.po.opts), box: S.po.stats.box, crop: Math.round(S.po.stats.crop * 1000) / 1000, cropWhy: S.po.stats.cropWhy, strips: S.po.stats.strips, sphere: S.po.stats.sphere || 0, sphereTop: S.po.stats.sphereTop || [], outside: S.po.stats.outside || 0,
        copyFunc: S.po.copyGrp ? S.po.copyGrp.children[0].material.depthFunc : null }),   // (v3: NeverDepth under the reversed buffer = GL's ALWAYS)
      // G1524: the budget's sample cap (null = none); a change rebuilds the target
      setMsaaCap: n => { n = n == null ? null : Math.max(0, n | 0); if (n === (S.msaaCap == null ? null : S.msaaCap)) return n; S.msaaCap = n; if (S.rt) buildRT(); return S.msaaCap; },
      // G584: the blit's program, for the roll-out's compile step (shader_warm.js) - drawn onto the canvas
      // G1998c: all three variants (down, up, 1:1) under the loader - a later scale or tier change draws a linked program
      warmList: () => (S.rt && S.mat ? [AA_FS_TENT, AA_FS_UP, AA_FS_BLIT].map(fs => ({ m: blitMat(fs), to: null })) : []),
      dither: () => S.dither,
      tier: () => S.tier,
      canvasPx: () => S.w * S.h,   // AA-AUTO (gfx_settings aaTier): the drawing buffer's pixels app.js sized it to
      able: () => S.able,
      report: () => ({
        tier: S.tier, able: S.able, ss: S.ss, scale: S.scale, floor: S.floor, drawScale: drawScale(), auto: AUTO.on, dither: S.dither,
        samples: S.rt ? S.rt.samples : 0, maxSamples: S.maxSamples, depth: S.rz ? 'reversed float' : 'log 24',
        buf: S.rt ? (S.rt.width + 'x' + S.rt.height) : (S.w + 'x' + S.h),
        planeOnly: S.po.on,   // MSAA-PLANE (prototype): the switch
      }),
    };
  }

  const API = { make: aaMake, TIERS: AA_TIERS, DEF: AA_DEF, PREF: AA_PREF, autoDecide: aaAutoDecide, PLANE_LAYER, PLANE_PARAM };
  if (typeof window !== 'undefined') window.AA_RESOLVE = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})();
