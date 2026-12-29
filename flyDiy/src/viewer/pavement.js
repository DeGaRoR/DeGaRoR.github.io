// ===========================================================================
// THE PAVEMENT (roads & runways, 2026-09-21) — ONE material for every strip,
// taxiway and road: concrete, asphalt, gravel, dirt, sand, grass, with its
// shoulders. Bench-first (tools/_pavement.html); the game's port follows.
// ===========================================================================
// WHAT THIS FILE OWNS
//   PAVEMENT.CLASSES           the six classes and what each reaches for
//   PAVEMENT.RECIPE            the knobs (one table; the bench edits it, the game ships it)
//   PAVEMENT.stripGeometry     a runway with its shoulders, draped, with the attributes
//   PAVEMENT.roadGeometry      a road ribbon along a polyRoad, the same attributes
//   PAVEMENT.field             the CPU twin of the attributes (the scatter, the gate)
//   PAVEMENT.marksOf           the strip's paint as a RECT LIST, recorded off sitePaintStrip
//   PAVEMENT.roadMarks         a road's edge / centre lines by class
//   PAVEMENT.library           the sets a recipe names -> two texture arrays
//   PAVEMENT.make              the material (MeshStandardMaterial + the hook); { lib, cls, marks, road }
//   PAVEMENT.GLSL / hook       the shader text and the hook, for the gate
//
// THE IDEA. A road or a runway is a RIBBON: every vertex knows how far along
// it is (u, metres), how far across (v, metres, 0 on the centreline) and how
// far from the pavement's edge (dEdge, negative on the shoulder). Everything
// the surface wears - the paving lanes and their joints, the cracks, the
// patches, the moss at the edges, the markings, the rubber in the touchdown
// zone, the ruts, the gravel band, the grass creeping in - is a function of
// (u, v, dEdge) and a seed, evaluated per pixel, so it is crisp at 2 m and
// correct at 2 km and never repeats. The scanned sets under it are hex-tiled
// (Mikkelsen 2022, the splat's own sTile) so the texture never repeats
// either. The last metres of the shoulder fade to alpha 0, and the island's
// own ground shows through: the mesh blends into whatever it is laid on.
//
// THE MARKINGS are not a picture. src/core/25_airfield.js's sitePaintStrip
// draws the strip's paint into a 2D context; handed a RECORDING context (a
// metric canvas, len x wid) it yields the rectangles in metres, and the
// shader draws each as an anti-aliased box - the same source of truth the
// analytic field has always had, at any distance. Progressions (the centre
// dashes every 29 m, the hold-short dashes every 3 m) collapse to RULES.
//
// RULES (the splat's, learned on ANGLE/D3D): the texture arrays are read
// with implicit texture() only (textureGrad on an array is an fxc internal
// error); loop bounds that hold a texture read are UNIFORMS; one struct
// through the chain, no `out` parameters; sRGB is decoded in GLSL (an sRGB
// array upload is refused). Nothing per strip is interpolated into the GLSL:
// the hook's source is the program's cache key, so every pavement on an
// island is one program.
'use strict';
const PAVEMENT = (() => {
  // Opt-in cost/visual diagnostic only: preserve geometry, contact and material
  // recipes; omit the procedural shader cues for the new strip micro relief.
  const MICRO_SHADER_ON = !(typeof location !== 'undefined' && /[?&]pavmicro=0(?:&|$)/.test(location.search || ''));
  const MICRO_KEY = MICRO_SHADER_ON ? '' : ':micro-off';
  const NOISE_ON = MICRO_SHADER_ON && typeof location !== 'undefined' && /[?&]pavnoise=1(?:&|$)/.test(location.search || '') && !/[?&]pave=old(?:&|$)/.test(location.search || '');
  const NOISE_U = { value: null }; let noiseCache = null, noiseReference = false;
  const noiseActive = () => !!(NOISE_ON && !noiseReference && noiseCache && noiseCache.valid);
  const noiseKey = () => NOISE_ON ? (noiseActive() ? ':noise-lattice-v1' : ':noise-fallback-v1') : '';
  const FIELD_BYTE = typeof location !== 'undefined' && /[?&]pavfields=byte(?:&|$)/.test(location.search || '');
  const FIELD_ON = MICRO_SHADER_ON && typeof location !== 'undefined' && /[?&]pavfields=(?:1|byte)(?:&|$)/.test(location.search || '') && !/[?&]pave=old(?:&|$)/.test(location.search || '');
  const FIELD_U = { value: null }; let fieldCache = null, fieldReference = false;
  const WAY_ON = MICRO_SHADER_ON && typeof location !== 'undefined' && /[?&]pavways=1(?:&|$)/.test(location.search || '') && !/[?&]pave=old(?:&|$)/.test(location.search || '');
  const WAY_U = { value: null }; let wayCache = null, wayReference = false;
  const STATIC_ON = MICRO_SHADER_ON && typeof location !== 'undefined' && /[?&]pavstatic=1(?:&|$)/.test(location.search || '') && !/[?&]pave=old(?:&|$)/.test(location.search || '');
  const STATIC_U = { value: null }; let staticCache = null, staticReference = false;
  if (FIELD_ON && NOISE_ON) throw Error('Use one runway cache experiment at a time');
  // PAV-PASS (WS-579, 23 Dec; the 1060 at Plateau, w15 15 ms; ON BY DEFAULT, USER 23 Dec: "yes reshuffle the grass tracks"; ?pavpass=0 the A/B; the 1060
  // retro MSAA4: the strip 19.0 -> 15.7 ms): a soft strip's 16 passes' hashes (8 a pass) made ONCE per strip on
  // the CPU (pack) and read from its row in the table, where the shader made them per pixel (up to ~128 sin() a pixel in the passes' loop).
  // The CPU's sin is not the GPU's (nor one GPU's another's), so the passes' layout reshuffles once - the same rules, the tracks elsewhere -
  // and is then the same on every card; with it the passes are known on the CPU (the mesh trim). ?pavpass=0: the program text as it was,
  // byte for byte. The table only (?pave=old keeps its per-pixel hashes)
  // PAV-ZERO (WS-579, 23 Dec): ?pavzero=1 - a pixel whose final alpha is exactly 0 leaves (discard) where its alpha is set, before the
  // lights (the sun's shadow taps, the environment) and the blend into every MSAA sample. Exact: the material blends normally, not
  // premultiplied, so a 0 alpha changed neither the colour nor the alpha under it. At w15 72 % of the strip's pixels end at 0 (Perf Lead, 23 Dec), and
  // MSAA doubled the strip's cost there (9.6 ms AA off, 19.3 ms MSAA4). Not under a debug view (it draws alpha 1). Off (the default): the text as it was
  const ZERO_ON = typeof location !== 'undefined' && /[?&]pavzero=1(?:&|$)/.test(location.search || '');
  // PAV-CEIL (WS-579, 23 Dec; a measurement, never a look): ?pavceil=1 - every grass pixel leaves where the early exit leaves. What is left of a
  // grass strip's cost is its rasterising and the work before the exit: the most an exact mesh trim could ever save. Set at load (its own
  // program key): the pavtest modes recompile live, and that stalled the 1060's page out of the world (Perf Lead's z7, 23 Dec)
  const CEIL_ON = typeof location !== 'undefined' && /[?&]pavceil=1(?:&|$)/.test(location.search || '');
  const PASS_ON = !(typeof location !== 'undefined' && (/[?&]pavpass=0(?:&|$)/.test(location.search || '') || /[?&]pave=old(?:&|$)/.test(location.search || '')));
  // PAV-MASK (WS-579, 23 Dec; ON BY DEFAULT since the 1060 A/B (A0 24 Dec: exact, cheap) - w15 taxi ~0.9 ms, low ~1.4 ms, the strip's
  // pixels as two control loads differ; ?pavmask=0 is the A/B, the shipped text byte for byte). The 1060 split the passes' loop at w15 (gc1060, GPU ms): ~2 ms, all of it the
  // VISIT (every pass read and reach-tested), ~0 the drawing of the few that reach the pixel. With the hashes on the CPU (PAV-PASS) the reach is
  // known per strip: across the strip's v (32 bins over halfW + 6 m each side) a 16-bit mask of the passes whose LEAN reach can touch the bin -
  // the shader's own test (centre clamped +-0.66, +- half-track + 1.01), widened 1 cm, a turning pass in every bin. A pixel skips a pass whose
  // bit is clear before reading it; the passes left still run the LEAN test, so the pixels are the same by construction (GATE MICRO 9h). At load
  const MASK_ON = PASS_ON && !(typeof location !== 'undefined' && /[?&]pavmask=0(?:&|$)/.test(location.search || ''));
  // PAVE-MIN (A0 for the user, 15 Dec: "min looks almost as good as full"): the graphics row 'road and runway detail'. A rung CUTS whole
  // functions of the loose surfaces' relief out of the shader text - each body becomes its own "nothing here" return - so the one pavement
  // program links faster (offline D3DCompile on the 3080's text: full ~48 s, low 25.8, min 16.6). An #ifdef or a uniform would leave them
  // to the linker: the TEXT is the win. 'full' is the text as it was, byte for byte. Paved classes never reach these five. VISUAL ONLY: the
  // wheels, the pilot and the dust read STRIP_MICRO and world.terrainH, so on low / min they still feel the ruts and holes no longer drawn.
  // The rung is this load's (GFX.pavdetail(), a change reloads); ?pavdetail=full|low|min the rig; 'full' where there is no GFX (node, benches)
  const DETAIL_CUT = { full: [], low: ['pvTread', 'pvBand', 'pvRuts2', 'pvHoles'], min: ['pvTread', 'pvBand', 'pvRuts2', 'pvHoles', 'pvWays'] };
  const DETAIL_NONE = { pvTread: 'return 0.0;', pvBand: 'return 0.0;', pvRuts2: 'return vec4(0.0, 0.0, 9.0, w);', pvHoles: 'return vec4(0.0);', pvWays: 'return vec4(0.0, 0.0, -1.0, 9.0);' };
  const DETAIL_Q = (/[?&]pavdetail=(full|low|min)(?:&|$)/.exec((typeof location !== 'undefined' && location && location.search) || '') || [])[1] || null;
  const detail = () => { if (DETAIL_Q) return DETAIL_Q;
    const g = typeof window !== 'undefined' && window.GFX && window.GFX.pavdetail ? window.GFX.pavdetail().rung : null; return DETAIL_CUT[g] ? g : 'full'; };
  const detailKey = () => { const d = detail(); return d === 'full' ? '' : ':detail-' + d; };
  function detailText(src, rung) {
    let s = src; const miss = [];
    for (const fn of DETAIL_CUT[rung || detail()]) {
      const m = new RegExp('\\n(?:float|vec4) ' + fn + '\\([^)]*\\) *\\{').exec(s); if (!m) { miss.push(fn); continue; }
      const a = m.index + m[0].length; let d = 1, b = a;
      for (; b < s.length; b++) { const c = s[b]; if (c === '{') d++; else if (c === '}' && !--d) break; }
      s = s.slice(0, a) + ' ' + DETAIL_NONE[fn] + ' ' + s.slice(b);
    }
    if (miss.length) console.error('pavement: the detail rung lost ' + miss.join(', '));
    return s;
  }

  // PAV-FAST (WS-579; THE USER via A0, 24 Dec, after the Plateau ground stills today / X2 / B on the 1060: "they all look equivalent to me,
  // choose the fastest. Ensure all strips get these speed ups, not just plateau of course"): the 1060's X2 arm as ONE switch, the DEFAULT on
  // Retro (gfx_settings PAVFAST_OF: this load's preset, read when the program is built - like the detail rung; a preset's change takes the
  // next load). ?pavfast=1|0 a rig over it; 0 is today's text byte for byte. It is the one shared program, so every strip, apron and road of
  // a loose class takes it at once, and a paved one the parts that reach it (the one-tap sets, the fbm table, the near pieces). Four cuts:
  //   1. the LOOSE surfaces' layers dropped from the text (section 4b): the second ground and the coarse patches (mx, cx: two fbm, two noise
  //      and up to two hex sets a pixel), the grass tufts' set over the worn ground, the drawn stones; the edge zone's band and creeping
  //      grass on one octave (fbm -> noise). Paved classes never run these branches.
  //   2. every set ONE TAP (pvTile's plain path: no hex blend of three rotated reads) - every class.
  //   3. pvFbm ONE READ of a baked table: the same three octaves (0.5 / 0.3 / 0.2) of value noise baked once into a 2048 x 2048 R8 tile,
  //      128 noise units across, octaves x2 / x4 so it wraps (same mean 0.500, sd 0.132 as the live fbm) - every class.
  //   4. the strip's near pieces at 4 px of height error (STRIP-NEAR-LOD; 0.35 otherwise): a coarser lattice where its relief cannot be told.
  // 1060 Retro, Cub, w15, GPU p50 (24 Dec): the strip view 38.4 -> 31.5 ms (steady30 96.8 %), the low pass 29.0 -> 25.8. VISUAL ONLY: the
  // wheels, the pilot and the dust read STRIP_MICRO and world.terrainH
  const FAST_Q = (/[?&]pavfast=([01])(?:&|$)/.exec((typeof location !== 'undefined' && location && location.search) || '') || [])[1] || null;
  const fast = () => { if (FAST_Q) return FAST_Q === '1';
    return !!(typeof window !== 'undefined' && window.GFX && window.GFX.pavfast && window.GFX.pavfast().on); };
  const fastKey = () => (fast() ? 'fast:' + ((/[?&]pavtile=([13])(?:&|$)/.exec((typeof location !== 'undefined' && location && location.search) || '') || [])[1] || '') : '');   // (PAV-TILE: ?pavtile=1|3 a key of its own)
  const FAST_SUB = [
    ['float mx = pvFbm(uvS / vec2(22.0, 9.0) + 41.0) * 0.75 + pvNoise(uvS / vec2(3.0, 1.6) + 8.0) * 0.25;', 'float mx = 0.0;   // PAV-FAST 1'],
    ['float cx = pvFbm(uvS / vec2(11.0, 4.5) + 17.0) * 0.7 + pvNoise(uvS / vec2(1.4, 0.8) + 3.0) * 0.3 + aE * 0.1;', 'float cx = 0.0;   // PAV-FAST 1'],
    ['grassK *= smoothstep(0.25, 0.85, pvNoise(uvS / 1.4 + 23.0) * 0.6 + pvNoise(uvS / 5.0 + 3.0) * 0.4) * cueK;', 'grassK = 0.0;   // PAV-FAST 1'],
    ['if (rkK > 0.01) for (int bI = 1; bI < 2; bI++) {', 'if (false) for (int bI = 1; bI < 2; bI++) {   // PAV-FAST 1'],
    ['float bn = pvFbm(uvS / 2.5 + 31.0);', 'float bn = pvNoise(uvS / 2.5 + 31.0);   // PAV-FAST 1'],
    ['pvFbm(uvS / 1.7 + 77.0)', 'pvNoise(uvS / 1.7 + 77.0)'],
    ['0.7 * (pvFbm(uvS / 4.0 + 23.0) - 0.5)', '0.7 * (pvNoise(uvS / 4.0 + 23.0) - 0.5)'],
    ['  if (uHex.y < 0.5 || gPlain > 0.999) return pvFetch(layer, st, vec2(1.0, 0.0), slot);\n', '  if (uHex.y > -1e9) return pvFetch(layer, st, vec2(1.0, 0.0), slot);   // PAV-FAST 2\n'],
    ['float pvFbm(vec2 p) { return pvNoise(p) * 0.5 + pvNoise(p * 2.03 + 17.1) * 0.3 + pvNoise(p * 4.11 + 41.7) * 0.2; }\n',
     'uniform highp sampler2D uPvFbmT;\nfloat pvFbm(vec2 p) { return textureLod(uPvFbmT, p * 0.0078125, 0.0).r; }   // PAV-FAST 3 (128 units a tile)\n']];
  // PAV-TILE (THE USER 26 Dec, on the live Retro: "The main runway tiling appears very clearly"; then "try 2 rotated copies instead of 3, and try to
  // optimize this so it barely costs more than the single repeat"): PAV-FAST's one read (cut 2) tiled plainly at a runway's low, long perspective. R2,
  // the one pvTile of the fast program: today's lattice (uHex.z cells a tile) skewed 0.29 rad off the runway's axis, every cell turned (gRot, as
  // the hex) and shifted at every distance, near and far (no plain read anywhere: the far tier's plain fade is not taken); the weights sharpened
  // (w^4), the smallest corner taken out and the band thinned by 0.1 of the spread, so the largest always stays and the blend stays continuous:
  // one read inside a cell, two in the band where two cells meet (1.40 reads a pixel over the surface, against 2.2 for the hex of three). The
  // colouring block is today's (each read keeps its vertex across a triangle edge: the derivatives stay the surface's). 1060 Retro, 26 Dec, the
  // three in one program: HOME taxi 21.25 / 22.2 / 22.65 ms, the w15 strip 29.05 / 30.05 / 30.55 (one read / R2 / three).
  // ?pavtile=1 the old one read, ?pavtile=3 the hex of three (load-time: the program's text and key)
  const TILE = (/[?&]pavtile=([123])(?:&|$)/.exec((typeof location !== 'undefined' && location && location.search) || '') || [])[1] || '2';
  const R2_HEAD = '  // PAV-TILE R2\n'
    + '  vec2 sk = mat2(1.0, 0.0, -0.57735027, 1.15470054) * (mat2(0.95824347, 0.28595223, -0.28595223, 0.95824347) * st * uHex.z);\n'
    + '  vec2 base = floor(sk); vec3 t = vec3(fract(sk), 0.0); t.z = 1.0 - t.x - t.y;\n'
    + '  float s = step(0.0, -t.z), s2 = 2.0 * s - 1.0;\n'
    + '  vec3 w = vec3(-t.z * s2, s - t.y * s2, s - t.x * s2);\n'
    + '  vec2 v1 = base + vec2(s, s), v2 = base + vec2(s, 1.0 - s), v3 = base + vec2(1.0 - s, s);\n';
  const R2_RD = (k, v) => '  if (hw.' + k + ' > 0.0) { vec2 r = pvHash2(' + v + '); float a = (r.x - 0.5) * 2.0 * gRot; vec2 cs = vec2(cos(a), sin(a)); Smp q = pvFetch(layer, mat2(cs.x, cs.y, -cs.y, cs.x) * st + r * 7.3, cs, slot); o.c += q.c * hw.' + k + '; o.n += q.n * hw.' + k + '; }\n';
  const R2_TAIL = '  vec3 hw = w * w; hw *= hw; hw /= max(hw.x + hw.y + hw.z, 1e-5);\n'
    + '  float hmn = min(hw.x, min(hw.y, hw.z)), hmx = max(hw.x, max(hw.y, hw.z)); hw = max(hw - hmn - 0.1 * (hmx - hmn), vec3(0.0)); hw /= max(hw.x + hw.y + hw.z, 1e-5);\n'
    + '  Smp o; o.c = vec4(0.0); o.n = vec4(0.0);\n' + R2_RD('x', 'v1') + R2_RD('y', 'v2') + R2_RD('z', 'v3') + '  return o;\n';
  const R2_SIG = 'Smp pvTile(float layer, vec2 st, int slot) {\n', R2_C0 = '  {\n    float cb = base.x - base.y;', R2_C1 = '    v1 = q0; v2 = q1; v3 = q2;\n  }\n';
  const pavTile = s => { if (TILE !== '2') return s; const a = s.indexOf(R2_SIG), b = a < 0 ? -1 : s.indexOf('\n}\n', a), c0 = s.indexOf(R2_C0, a), c1 = c0 < 0 ? -1 : s.indexOf(R2_C1, c0);
    if (a < 0 || b < 0 || c0 < 0 || c1 < 0 || c1 > b) { console.error('pavement PAV-TILE: pvTile not found, the one read stays'); return s; }
    return s.slice(0, a) + R2_SIG + R2_HEAD + s.slice(c0, c1 + R2_C1.length) + R2_TAIL + s.slice(b + 1); };
  const pavFast = s => { if (!fast()) return s; const miss = [];
    for (const [x, y] of FAST_SUB) { if (TILE === '3' && y.indexOf('PAV-FAST 2') >= 0) continue; if (s.indexOf(x) < 0) { miss.push(x.slice(0, 48)); continue; } s = s.split(x).join(y); }
    if (miss.length) console.error('pavement PAV-FAST: not in this program: ' + miss.join(' | '));
    return pavTile(s); };
  const stripPx = () => (fast() ? 4 : STRIPNEAR.px);
  let FBMT_U = null;
  const fbmTex = THREE => {   // (PAV-FAST 3) one bake a page, separable per octave: 4 M texels x 3 octaves
    if (FBMT_U) return FBMT_U;
    const N = 2048, B = 128, acc = new Float32Array(N * N), d = new Uint8Array(N * N), t0 = Date.now();
    const lat = (P, seed) => { const a = new Float32Array(P * P); let s = (0x9e3779b9 ^ seed) | 0; for (let i = 0; i < a.length; i++) { s = (s + 0x6d2b79f5) | 0; let z = Math.imul(s ^ (s >>> 15), 1 | s); z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z; a[i] = (((z ^ (z >>> 14)) >>> 0) & 65535) / 65535; } return a; };
    for (const [P, w, seed] of [[B, 0.5, 11], [B * 2, 0.3, 23], [B * 4, 0.2, 37]]) {
      const a = lat(P, seed), I0 = new Int32Array(N), I1 = new Int32Array(N), F = new Float32Array(N);
      for (let x = 0; x < N; x++) { const p = (x + 0.5) * P / N, i = Math.floor(p); let f = p - i; f = f * f * (3 - 2 * f); I0[x] = i; I1[x] = (i + 1) % P; F[x] = f; }
      for (let y = 0; y < N; y++) { const r0 = I0[y] * P, r1 = I1[y] * P, fy = F[y], o = y * N;
        for (let x = 0; x < N; x++) { const i0 = I0[x], i1 = I1[x], fx = F[x], h0 = a[r0 + i0] + (a[r0 + i1] - a[r0 + i0]) * fx, h1 = a[r1 + i0] + (a[r1 + i1] - a[r1 + i0]) * fx;
          acc[o + x] += w * (h0 + (h1 - h0) * fy); } } }
    for (let i = 0; i < d.length; i++) { const v = Math.round(acc[i] * 255); d[i] = v < 0 ? 0 : v > 255 ? 255 : v; }
    const tx = new THREE.DataTexture(d, N, N, THREE.RedFormat, THREE.UnsignedByteType);
    tx.minFilter = tx.magFilter = THREE.LinearFilter; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.generateMipmaps = false; tx.flipY = false; tx.name = 'pavement:fbm'; tx.needsUpdate = true;
    try { if (typeof window !== 'undefined') window.FLYDIY_PAVFAST = { bakeMs: Date.now() - t0, N, B }; } catch (e) {}
    return (FBMT_U = { value: tx });
  };
  // PAVE-EXIT (A0 15 Dec; Perf Lead 16 Dec: at w15, a 42 m grass strip, the pavement costs 10-11 ms of a Gamer frame for 7 % of the screen):
  // TWO CUTS OF WORK THAT SHOWS NOWHERE, both ON (CUTS_DEF; 16 Dec, RTX 3080, 5120 x 1440, w15, full detail, the pair -2.9 ms of 47). exit: a grass strip's see-through pixels leave before
  // the whole chain. lean: work whose result is thrown away is not done. Each is a CONSTANT of the program text (PV_EXIT, PV_LEAN): off, the
  // compiler folds it away and the program is the one it was; on, no test is left in it. ?pavexit=1|0 ?pavlean=1|0 choose them for a load;
  // ?pavcuts=live makes both a uniform instead (PAVEMENT.cuts(), window.PAV_CUTS), for a sweep that flips them in flight - a rig, dearer to
  // compile. GATE MICRO 9c pins the text by mode, the keys, and that off leaves no cut in it
  const CUTS_DEF = { exit: true, lean: true };
  const CUTQ = (typeof location !== 'undefined' && location && location.search) || '', cutOf = k => { const m = new RegExp('[?&]pav' + k + '=([01])(?:&|$)').exec(CUTQ); return m ? m[1] === '1' : CUTS_DEF[k]; };
  const CUT_LIVE = /[?&]pavcuts=live(?:&|$)/.test(CUTQ), CUT = { value: [cutOf('exit') ? 1 : 0, cutOf('lean') ? 1 : 0] };   // (the uniform's value; read by the program under ?pavcuts=live alone)
  const CUTS_GLSL = CUT_LIVE ? 'uniform vec2 uPavCut;\n#define PV_EXIT_IN 1\n#define PV_EXIT (uPavCut.x > 0.5)\n#define PV_LEAN (uPavCut.y > 0.5)'
    : '#define PV_EXIT_IN ' + CUT.value[0] + '\n#define PV_EXIT ' + !!CUT.value[0] + '\n#define PV_LEAN ' + !!CUT.value[1];
  const HEXC = { value: /[?&]pavhexcut=0(?:&|$)/.test(CUTQ) ? 0 : 0.01 };   // HEX-CUT (pvTile): the share under which a tile corner is not read; live: PAVEMENT.hexCut(v)
  const cutsKey = () => CUT_LIVE ? ':cuts-live' : (CUT.value[0] ? ':exit' : '') + (CUT.value[1] ? ':lean' : '');
  const CLASSES = ['concrete', 'asphalt', 'gravel', 'dirt', 'sand', 'grass', 'snow', 'mud'];   // (SNOW-MUD: snow 6, mud 7 - the shader reads the index)
  // what each class reaches for in the library (keys of PAVEMENT_TEX_SETS), and its own numbers.
  // lanes: the concrete's paving lanes; hexRot: degrees a hex tile may turn (a brushed finish is
  // directional, loose material is not); rut: whether the pavement itself carries ruts.
  const CLASS_DEF = {
    // paved: base + damage (cracked), the shoulder band, the grass beyond, the tracks on the band, the moss, the far macro
    concrete: { base: 'concreteA', damage: 'concreteB', shoulder: 'dry',     grass: 'grassG', tracks: 'mudAir',  moss: 'concreteM', macro: 'concreteD',     lanes: 1, hexRot: 8,   rut: 0, marks: 1, rubber: 1, band: 4, roadShoulder: 'gravelB' },
    asphalt:  { base: 'asphaltW',  damage: 'asphaltC',  shoulder: 'gravelB', grass: 'grassG', tracks: 'mudAir',  moss: 'concreteM', macro: 'asphaltaerial', lanes: 0, hexRot: 8,   rut: 0, marks: 1, rubber: 1, band: 1.5 },
    // soft (2026-09-22): base + damage = the COARSE stony patches, tracks = the COMPACTED wheel band, moss = the
    // SECOND GROUND in patches (and the tyres' tread, oriented along the road), shoulder = the border's stuff
    gravel:   { base: 'gravelG',   damage: 'rockG',     shoulder: 'gravelB', grass: 'grassG', tracks: 'gravelF', moss: 'gravelB',   macro: 'dirtAir',       lanes: 0, hexRot: 90, rut: 1, marks: 0, rubber: 0, band: 2.5, soft: [0.6, 0.6, 0.55, 0.8] },
    dirt:     { base: 'dirtS',     damage: 'trailR',    shoulder: 'dry',     grass: 'grassG', tracks: 'dirtG',   moss: 'tracksM',   macro: 'dirtAir',       lanes: 0, hexRot: 90, rut: 1, marks: 0, rubber: 0, band: 1.5, soft: [0.6, 0.7, 0.8, 1.0] },
    sand:     { base: 'sandC',     damage: 'gravelS',   shoulder: 'sandC',   grass: 'grassG', tracks: 'dirtG',   moss: 'mudAir',    macro: 'dirtAir',       lanes: 0, hexRot: 90, rut: 1, marks: 0, rubber: 0, band: 1.0, soft: [0.5, 0.5, 0.6, 1.0] },
    grass:    { base: 'fieldgrass', damage: 'gravelF',  shoulder: 'grassG',  grass: 'lush',   tracks: 'grassP', moss: 'grassG',     macro: 'fieldgrass',   lanes: 0, hexRot: 90, rut: 1, marks: 1, rubber: 0, band: 1.5, soft: [0.6, 0.3, 0.85, 0.7] },
    // SNOW-MUD (13 Nov 2026; the observatory's altiport, the community field): THE SOFT LOOKS, the soft classes' machinery
    // (the compacted wheel band, the ruts, the tread pressed in, the coarse patches) on sets the library already ships. SNOW
    // has no set of its own in the pavement library: it RECOLOURS fine grain to snow - `recolor`, per slot, the linear
    // albedo the set is graded to (its gain to that luminance, its saturation to `sat`, its tint to that hue), so the
    // texture's relief stays and its colour is snow's: fresh ~0.75, the packed wheel tracks greyer and bluer (~0.55),
    // the banks brighter, the far tier and the dust the same (gradedMean reads it). MUD wears the library's mud sets as
    // they are (aerial mud, the muddy tracks), and `wetMin` keeps a wet film on it whatever the day's soil says
    snow:     { base: 'gravelF',   damage: 'gravelS',   shoulder: 'gravelF', grass: 'gravelG', tracks: 'concreteD', moss: 'gravelG', macro: 'dirtAir',     lanes: 0, hexRot: 90, rut: 1, marks: 0, rubber: 0, band: 2, soft: [0.5, 0.4, 0.9, 0.9],
                recolor: { sat: 0.06, base: [0.70, 0.72, 0.76], damage: [0.78, 0.80, 0.84], shoulder: [0.80, 0.82, 0.86], grass: [0.74, 0.76, 0.80], tracks: [0.50, 0.54, 0.62], moss: [0.66, 0.68, 0.73], macro: [0.72, 0.74, 0.78] } },
    // (the bench, 13 Nov: on aerial mud the hex tiling spread its tyre fans everywhere and the 0.45 film mirrored the sky pink -
    // the base is plain dirt recoloured to wet clay, the muddy ruts only where the wheels go and in patches, a lighter film)
    mud:      { base: 'dirtG',     damage: 'tracksM',   shoulder: 'dirtS',   grass: 'grassG', tracks: 'tracksM', moss: 'mudAir',    macro: 'dirtAir',       lanes: 0, hexRot: 90, rut: 1, marks: 0, rubber: 0, band: 1.5, soft: [0.7, 0.6, 0.9, 1.0], wetMin: 0.3,
                recolor: { sat: 0.5, base: [0.078, 0.060, 0.043], macro: [0.085, 0.066, 0.048], shoulder: [0.072, 0.058, 0.044], tracks: [0.052, 0.040, 0.030] } },
  };
  // SNOW-MUD: a set's grade under a class that recolours it -> [gain, sat, tr, tg, tb] (null: the set's own). The set's
  // graded mean taken to the slot's target luminance, its saturation `sat`, its tint the target's hue
  function recolorGrade(cls, slot, key, lib) {
    const rc = cls && cls.recolor, tgt = rc && rc[slot];
    if (!tgt) return null;
    const mean = (lib && lib.mean && lib.mean[key]) || ((typeof PAVEMENT_TEX_SETS !== 'undefined' && PAVEMENT_TEX_SETS[key] && PAVEMENT_TEX_SETS[key].mean) || [0.2, 0.2, 0.2]);
    const L = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], lt = L(tgt), lm = Math.max(1e-3, L(mean));
    return [lt / lm, rc.sat, tgt[0] / lt, tgt[1] / lt, tgt[2] / lt];
  }

  const SLOTS = ['base', 'damage', 'shoulder', 'grass', 'tracks', 'moss', 'macro'];
  // THE RECIPE: every knob the bench edits, with the defaults the first shot was judged at.
  // Distances in metres, strengths 0..1 unless said. `grade` per set key: [gain, saturation].
  const RECIPE = {
    hexOn: 1, hexDepth: 0.25, hexCells: 2, hexRotK: 1,
    macroLuma: 0.35, macroHue: 0.06, macroRough: 0.15,
    laneW: 6.0, slabL: 18.0, jointW: 0.03, jointDepth: 1.0, laneTone: 0.13, jointChip: 0.6, jointDirt: 0.55, spall: 0.3,
    crackK: 0.5, crackW: 0.02, crackCell: 2.6, damageK: 0.5,
    patchK: 0.06, patchTone: 0.45, patchRough: 0.85, patchLen: 14,
    mossK: 0.55, mossEdge: 7.0, mossJoint: 0.5, mossScale: 4.0,
    stainK: 0.45, stainScale: 14, stainRough: 0.25,
    // THE PUDDLES ARE GONE (2026-09-23, the user: "just fully remove the puddles on the runways and
    // the roads, they just look bad ... let's just remove them overall"). Two passes tried to make
    // standing water read on pavement - a darker bed, then half the sky off its mirror - and neither
    // earned its place. The reason is structural, not a setting: the pavement is a DRAPED mesh with
    // no low spot for water to lie in, so a puddle is a shape painted on a slope, and the eye reads
    // the shape before it reads the shine. `wet` stays - a damp coast is a film, and a film follows
    // the surface it wets. puddleCover / puddleScale / puddleEdge are retired with their uniform.
    wet: 0.35,
    // paintAge/chalk are the MIDDLE of the road now (2026-09-23): 0.85 was the WWII runway's, and with
    // it a road's lines were gone before they were drawn. The extremes live in PRESETS - `fresh` 0.3,
    // `worn` 0.9 - which is where Jolene's strips take theirs.
    paintAge: 0.5, paintRough: 0.7, chalk: 0.55, paintOnGrass: 0.35,
    rubberK: 0.7, rubberStart: 120, rubberPeak: 420, rubberEnd: 900, rubberTrack: 2.4, rubberSpread: 1.4, rubberStreak: 0.6,
    rutTrack: 0.85, rutW: 0.3, rutDepth: 0.7, rutAmp: 1.0, rutLambda: 80, rutGrass: 0.6, shoulderPaths: 2,
    // A SOFT STRIP'S TYRE MARKS (DIRT-STRIP, 2026-11-09): the passes of the validated fleet (the shader's PV_FLEET), how many
    // are fresh, the lanes they compacted, the ends' run-up scour. tyrePasses 0 = the old strip (G925's pairs)
    tyrePasses: 12, tyreFresh: 3, tyreLanes: 0.85, tyreEnds: 0.7,
    // THE RUT BAND AND THE BARE SIDES (WS-113; the user 29 Nov: "strips look odd - usually 2-3 m of ruts, then a wide empty
    // surround", and 6 Dec "OK to all three"): a soft or grass STRIP's own two rows (its `pav`, the runway panel). rutBand the full
    // width (m) the traffic wears - the passes' lines, the compacted lanes and (a bumpy strip) the felt ruts all follow it
    // (rutLaw); 0 = today's law (~2 m + a twentieth of the width). bareSide the strip's own surface past the band, each side (m),
    // before it tears off into the island's ground - DRAWING ONLY: the strip keeps its declared width for the wheels, the
    // autopilot, the trees and the grass; -1 = out to the declared edge (today's). Absent: every strip draws as it did
    rutBand: 0, bareSide: -1,
    // stoneW, stoneThin (WS-389, the user 20 Dec of 02/20: its border at 25 m "so the rocks disperse more naturally around the runway"): a
    // STRIP's border stones (render_world standRocks). stoneW how far out they lie (m), apart from the band - the band is also the mown
    // grass and the shoulder's mesh, and those stay; 0 / absent: the band's width. stoneThin 0 / absent: more of them outward, to the end;
    // above 0 fewer outward, a stone kept by (1 - d / reach) ^ stoneThin - all at the edge, none at the end. A strip's own rows (`pav`)
    stoneW: 0, stoneThin: 0,
    roadLane: 3.5, wheelPolish: 0.5,
    // THE BAND MEETS THE ISLAND (2026-09-23, the user on an aerial of Jolene: "there is a huge
    // difference in light and color between the runway sides and the surrounding terrain ... the
    // colours should blend better with their environment ... the current settings are too harsh").
    // Measured at 620 m over 13/31: the band read luma 136 against 84-96 for the graded grass beside
    // it and 41-59 for the muskeg beyond - 2.3x to 3.3x, and neutral grey against a green island.
    // Two levers, both here: the grass reaches FURTHER in over the band and its edge is raggeder
    // (below), and the `dry` set's own grade is pulled down and turned toward the ground (in `grade`).
    edgeChip: 0.6, band: -1, grassReach: 13, fadeW: 6, bandNoise: 0.85,
    // THE SIDES FADE TO THE GROUND (G660, the user after the 2026-09-26 playtest: "do not touch the runways
    // (their surface looks good), just their sides ... maybe transparent for now"). A strip's and a paved
    // polygon's band - the gravel, the grass creeping in, the shoulder's vehicle paths - is no longer drawn:
    // past the edge the surface's own colour goes to alpha over sideW metres (from sideA), and the island's
    // ground shows. The band still EXCLUDES the vegetation (coverAt's PAVE_BAND is untouched). 0 = the band.
    sideFade: 1, sideW: 1.2, sideA: 0.35,
    // THE ROADS' SIDES (G1391, RUNWAY-LOOK: "the dirt runway / path, which is very large" - a 6 m road drew 15.7 m, its
    // band + the fade past it at alpha >= 0.5): a road fades its side out like a strip (1), its declared width the drawn
    // one; 0 = every road draws its band again. A road whose entry declares its own `band` draws it either way.
    roadSide: 1,
    detailFrom: 250, detailTo: 900, normalFrom: 120, normalTo: 500,
    specK: 1.0, nrmK: 1.0, specAA: 0.35, jointAniso: 1,
    softMix: 0.8, coarseK: 0.7, wheelBand: 0.85, treadK: 0.8, paintRelief: 1.0, mow: 0.6, edgeSoft: 2.6, grassRough: 0.82,
    grade: { gravelR: [1.0, 0.55], gravelK: [0.95, 0.55], gravelS: [1.0, 0.5], dry: [0.40, 0.58, 0.96, 1.0, 0.91], concreteA: [1.7, 0.45, 0.94, 0.98, 1.06], concreteB: [1.25, 0.6, 0.95, 0.98, 1.05], concreteD: [1.1, 0.7], mudAir: [1.1, 0.6], dirtP: [1.0, 0.7], grass: [0.9, 1.0], gravelG: [0.85, 0.7, 1.06, 1.0, 0.9], gravelF: [0.6, 0.6, 1.12, 1.0, 0.84], gravelB: [1.25, 0.55, 1.0, 1.0, 0.92], rockG: [0.75, 0.7, 1.02, 1.0, 0.94], dirtS: [2.9, 0.7], trailR: [0.55, 0.7], dirtG: [1.0, 0.8], tracksM: [2.6, 0.35], grassG: [0.9, 1.0, 0.9, 1.0, 0.8], grassP: [0.55, 0.9, 0.95, 1.0, 0.9], grassS: [1.6, 0.9], leafygrass: [0.8, 0.9, 0.85, 1.0, 0.75], fieldgrass: [0.85, 0.85], lush: [0.85, 1.0], sandC: [1.3, 0.8], gravelS: [0.6, 0.5] },
  };
  // THE RUNWAY LOOK (G1390, RUNWAY-LOOK; the user, 3 Oct: "I would want to color the runway and its sides further, more
  // control over those"). Per SURFACE TYPE - `pv` the paved (concrete, asphalt), `sf` the soft (gravel, dirt, sand), `gr`
  // the grass - nine knobs: the surface's brightness, its tint (a hue and how much of it: a multiplier whose mean stays 1)
  // and its WEAR (a factor on the class's wear knobs, below), and the side's own brightness and tint, its width (m past
  // the edge zone; -1 = the edge zone's sideW) and the alpha it starts from (-1 = sideA). Saved with the premises
  // (rec.pavement: the editor's PAVEMENT section lists them); the world look's RUNWAY section lays a live overlay over
  // every pavement (look()) and exports it. The defaults draw what G1391 draws: brightness 1, no tint, wear 1, the paved
  // side at the edge zone's sideA, the soft and grass sides their ragged edge alone (alpha 0) over edgeSoft (G1395).
  // (SNOW-MUD: mud is soft. WS-141, the user 30 Nov on Ardent Altiport: "the snow material for the runway is rubbish, it absolutely
  // does not blend" - snow sat in the soft group, so the island's dirt look (sfBright 0.34, a yellow-green sfTint) turned its 0.70
  // white into a linear 0.25 olive: snow is its own surface type now, its look neutral by default)
  const LOOK_GROUPS = { pv: ['concrete', 'asphalt'], sf: ['gravel', 'dirt', 'sand', 'mud'], gr: ['grass'], sn: ['snow'] };
  const LOOK_NAMES = { pv: 'paved (concrete, asphalt)', sf: 'soft (gravel, dirt, sand, mud)', gr: 'grass', sn: 'snow' };
  // G1395: a soft / grass side's spread at -1 is the edge zone's edgeSoft (2.6 m: the old torn edge, reaching ~3 x it out);
  // the paved one's the edge zone's sideW
  // (G3018, the user 12 Oct: 'the saturation control is missing from the pavement edition') a tenth knob, SAT: the surface's
  // saturation, a factor on every surface set's own grade saturation (grade[1]) - 1 = the sets as graded (today, byte for
  // byte), 0 grey; the side keeps its own look
  const LOOK_K = ['Bright', 'Hue', 'Tint', 'Wear', 'SideBright', 'SideHue', 'SideTint', 'SideW', 'SideA', 'Sat'];
  const LOOK_KEYS = [];
  for (const g in LOOK_GROUPS) for (const k of LOOK_K) {
    LOOK_KEYS.push(g + k);
    RECIPE[g + k] = { Bright: 1, Hue: 0.12, Tint: 0, Wear: 1, SideBright: 1, SideHue: 0.12, SideTint: 0, SideW: -1, SideA: g === 'pv' ? -1 : 0, Sat: 1 }[k];
  }
  // THE GRASS STRIP WEARS THE GROUND (GRASS-DENSE G2570; the user, 12 Oct, on the Cub at Skyline Altiport from above: "We really
  // need to adjust the color of the grassy runway, to something similar to the surrounding colors"). The strip drew its own lawn
  // (fieldgrass, a flat saturated lime with a soft blurred border: paint laid on the terrain). With `grMatch` (1, the default) a
  // grass STRIP's lawn gives way to the island's ground under it - its colour, its speckle, its edge at the ground's own scale -
  // and the mesh keeps only its worn wheel tracks and a faint mown tint (`grMowA`: a lighter, yellower, never more saturated wash);
  // the short cut grass standing on it is the grass field's (27_premises GRASS_SIDES 'sides', surf). 0 = the strip's own lawn as
  // before (G1391), with the runway look's grBright / grHue / grTint. Two of the surface type's look keys: live over every grass
  // strip (the world look's RUNWAY section) and saved with the premises (PAVEMENT section). No new program: two free row slots.
  LOOK_KEYS.push('grMatch', 'grMowA');
  RECIPE.grMatch = 1; RECIPE.grMowA = 0.12;
  // DIRT-STRIP LOOK 3 IN THE WORLD EDITOR (A0 for the user, 16 Nov: "every new world setting editable in the world editor" - F9's
  // RUNWAYS section builds itself from these rows, the PAVEMENT section saves them with the premises). The soft ground's micro
  // relief (the bumpy strips): sfMound a hazard's mound drier (0.3), sfCrownLift a crown's lift (0.06 = x 1.06), sfGrassK the
  // painted grass on the untrafficked ridge (0.25), sfPudMirror the depth (m) the puddles' mirror is full at (0.02; it starts at a
  // tenth of it). The grass strip's trail: grTrackW the tundra's reach past the worn lanes (0.3 m), grTrackFade its fade into the
  // island's ground (1 m; 16 Nov 10:53 stills: at 0.7 + 2 m the fade read as a pale blurred band either side). Otherwise look 3; a row texel of their own (uLookS, uLookG)
  LOOK_KEYS.push('sfMound', 'sfCrownLift', 'sfGrassK', 'sfPudMirror', 'grTrackW', 'grTrackFade');
  Object.assign(RECIPE, { sfMound: 0.3, sfCrownLift: 0.06, sfGrassK: 0.25, sfPudMirror: 0.02, grTrackW: 0.3, grTrackFade: 1 });
  // MUD (DIRT-STRIP, L40f; the user's mud asks via GROUND-FX: "the bumps on mud" and "denser, natural tyre marks"): on a strip
  // with mud (a weather rung's pavWxSt.mud - SNOW-MUD's ladder - or a fixed mud class, 1) its tyre marks are denser (up to 4 more
  // passes, 4 more of them fresh), deeper, darker and wet (a fresh one glistens), older passes hold their shape, the lugs pressed
  // harder; the micro relief is drawn sharper. sfMudMarks / sfMudBump scale the two (F9 RUNWAYS). The FELT relief is the same on
  // every device (world.terrainH; SNOW-MUD's wear deepens it with the mud) - the settings tier scales only what is drawn: full on
  // current / gamer / ultra, 0.65 on retro (ground 'lean'), 0.35 on potato and laptop (ground 'plain': the phones' tier).
  // uLookG.z (the marks' strength on this strip) is GROUND-FX's hook for the aeroplane's own marks (after 4b, before 10b)
  LOOK_KEYS.push('sfMudMarks', 'sfMudBump');
  Object.assign(RECIPE, { sfMudMarks: 1, sfMudBump: 1 });
  // A SNOW STRIP IS THE GROUND'S OWN SNOW, GROOMED (WS-141; the user 30 Nov: "it absolutely does not blend"). With `snMatch` (1, the
  // default) a snow strip shows the island's ground under it - the ground's own snow (render_world's snow layer and the splat's
  // snow set: the same material, not a copy of it), the ground not sunk under it - and the mesh draws only what the traffic and
  // the wind made of it: a groomed WASH over the running surface (the class's packed snow, a shade greyer and smoother than the
  // ground's, at `snPackA` alpha), faded over a ragged `snEdge` metres (no rectangle), the wheel and ski passes pressed into it,
  // and wind DRIFTS (`snDrift`, reaching `snDriftW` m in from the sides, more on the windward side) where the ground's fresh snow
  // lies back over the groomed surface. Painted marks are faint on it. THE COVER IS THE GROUND'S: the snow layer's own law (the
  // world look's snowline +- 60 m, shed off slopes over 25-40 deg: setSnowline), per pixel - under the snowline (or with the snow
  // layer off) the strip is the bare ground with its tracks pressed in earth. Only the drawing: the strip's felt surface is its
  // record's. 0 = the strip's own recoloured surface, as before
  LOOK_KEYS.push('snMatch', 'snPackA', 'snEdge', 'snDrift', 'snDriftW');
  Object.assign(RECIPE, { snMatch: 1, snPackA: 0.45, snEdge: 3, snDrift: 1, snDriftW: 2.5 });
  // THE SOFT CLASSES' OWN LIFT (SOFT-LIFT; the user 1 Dec ~23:35: "Gravel was great as it was, as well as grass, but dirt and sand
  // needed a colour lift ... The gravel looks wrong now, for example the Old Community Runway"). The soft surface type's sfBright is
  // one number for gravel, dirt, sand and mud; the user's scenery 30 export moved it 0.34 -> 0.76 for the dirt and the sand, and the
  // gravel went with it. Each soft class now carries a FACTOR on it (sfGravelK, sfDirtK, sfSandK, sfMudK; 1 = the soft type's own,
  // as before - every record without them draws byte for byte as it did): the surface's brightness is sfBright x the class's.
  // Saved with the premises (rec.pavement), live in the world look's RUNWAY section, the editor's PAVEMENT section (the 'sf' rows)
  const SOFT_K = { gravel: 'sfGravelK', dirt: 'sfDirtK', sand: 'sfSandK', mud: 'sfMudK' };
  LOOK_KEYS.push('sfGravelK', 'sfDirtK', 'sfSandK', 'sfMudK');
  Object.assign(RECIPE, { sfGravelK: 1, sfDirtK: 1, sfSandK: 1, sfMudK: 1 });
  // what WEAR scales, per surface type: the paved class's ageing, the soft ground's traffic
  const LOOK_WEAR = { pv: ['crackK', 'damageK', 'patchK', 'mossK', 'stainK', 'rubberK'], sf: ['wheelBand', 'coarseK', 'rutDepth', 'treadK'], gr: ['wheelBand', 'coarseK', 'rutDepth', 'treadK'],
    sn: ['wheelBand', 'coarseK', 'rutDepth', 'treadK'] };
  const groupOf = cls => (cls === 'concrete' || cls === 'asphalt') ? 'pv' : (cls === 'grass' ? 'gr' : (cls === 'snow' ? 'sn' : 'sf'));
  let R = JSON.parse(JSON.stringify(RECIPE));
  // THE KNOBS (the port, 2026-09-22): one table for the bench's aside and the editor's PAVEMENT
  // section - [key, label, min, max, step]; a row of one string is a section heading
  const KNOBS = [
    ['— tiling & macro —'],
    ['hexOn', 'hex tiling (0/1)', 0, 1, 1], ['hexDepth', 'hex blend depth', 0.02, 1, 0.02], ['hexCells', 'hex cells per tile', 0.5, 6, 0.5], ['hexRotK', 'hex rotation (x class)', 0, 1, 0.05],
    ['macroLuma', 'macro luminance', 0, 1, 0.02], ['macroHue', 'macro hue turn', 0, 0.3, 0.01], ['macroRough', 'macro roughness', 0, 0.5, 0.01],
    ['— lanes & joints (concrete) —'],
    ['laneW', 'lane width (m)', 2, 12, 0.25], ['slabL', 'slab length (m)', 3, 60, 1], ['jointW', 'joint half-width (m)', 0.005, 0.12, 0.005], ['jointDepth', 'joint relief', 0, 3, 0.05],
    ['laneTone', 'lane tone ±', 0, 0.3, 0.01], ['jointChip', 'joint chipping', 0, 2, 0.05], ['jointDirt', 'joint dirt + spall', 0, 1, 0.02],
    ['— cracks & patches —'],
    ['crackK', 'crack amount', 0, 1, 0.02], ['crackW', 'crack width (m)', 0.005, 0.08, 0.005], ['crackCell', 'crack cell (m)', 0.5, 12, 0.25], ['damageK', 'damage set where cracked', 0, 1, 0.02],
    ['patchK', 'patch probability', 0, 0.6, 0.01], ['patchTone', 'patch tone', 0.1, 1, 0.02], ['patchRough', 'patch roughness', 0.2, 1, 0.02], ['patchLen', 'patch cell (m)', 4, 40, 1],
    ['— moss & stains —'],
    ['mossK', 'moss amount', 0, 1, 0.02], ['mossEdge', 'moss reach from edge (m)', 0, 20, 0.5], ['mossJoint', 'moss in joints', 0, 1, 0.02], ['mossScale', 'moss scale (m)', 1, 20, 0.5],
    ['stainK', 'damp stains', 0, 1, 0.02], ['stainScale', 'stain scale (m)', 3, 60, 1], ['stainRough', 'stain roughness drop', 0, 0.6, 0.02],
    ['— wet —'],
    ['wet', 'wet film', 0, 1, 0.02],
    ['— markings —'],
    ['paintAge', 'paint age', 0, 1.2, 0.02], ['paintRough', 'paint roughness', 0.2, 1, 0.02], ['chalk', 'chalking', 0, 1, 0.02], ['paintOnGrass', 'mown line on grass', 0, 1, 0.02], ['paintRelief', 'paint edge relief', 0, 3, 0.1],
    ['— rubber (touchdown) —'],
    ['rubberK', 'rubber amount', 0, 1, 0.02], ['rubberStart', 'rubber from (m)', 0, 400, 10], ['rubberPeak', 'rubber peak (m)', 50, 800, 10], ['rubberEnd', 'rubber to (m)', 100, 1500, 10],
    ['rubberTrack', 'gear track half (m)', 0, 6, 0.1], ['rubberSpread', 'rubber spread (m)', 0.2, 5, 0.1], ['rubberStreak', 'streak density', 0, 1, 0.02],
    ['— ruts & tracks —'],
    ['rutTrack', 'half-track (m: 0.85 = a 1.7 m pickup)', 0.35, 1.6, 0.05], ['rutW', 'rut width (m)', 0.1, 0.8, 0.02], ['rutDepth', 'rut relief', 0, 2, 0.05], ['rutAmp', 'rut meander (m)', 0, 3, 0.1], ['rutLambda', 'meander length (m)', 10, 200, 5],
    ['rutGrass', 'grass stripe between', 0, 1, 0.02], ['shoulderPaths', 'shoulder paths (n)', 0, 4, 1],
    ['— tyre marks (soft strips) —'],
    ['tyrePasses', 'aeroplane passes (n, 0 = the old pairs)', 0, 16, 1], ['tyreFresh', 'fresh passes (n, sharp, tread)', 0, 16, 1], ['tyreLanes', 'worn lanes (compacted)', 0, 1, 0.02], ['tyreEnds', 'run-up scour at the ends', 0, 1, 0.02],
    ['roadLane', 'lane width (m, paved)', 2.6, 5, 0.1], ['wheelPolish', 'traffic polish in the wheel paths', 0, 1, 0.02],
    ['— soft ground —'],
    ['softMix', 'second ground in patches', 0, 1, 0.02], ['coarseK', 'coarse stony patches', 0, 1, 0.02], ['wheelBand', 'compacted wheel band', 0, 1, 0.02], ['treadK', 'tyre tread in the tracks', 0, 1, 0.02],
    ['edgeSoft', 'soft edge spread (m)', 0.3, 5, 0.1], ['mow', 'mowing stripes (grass)', 0, 1, 0.05], ['grassRough', 'soft roughness floor', 0.5, 1, 0.02],
    ['— edge zone —'],
    ['sideFade', 'strip sides fade to the ground (0/1)', 0, 1, 1], ['sideW', 'side fade width (m)', 0.5, 10, 0.5], ['sideA', 'side fade from alpha', 0, 1, 0.05], ['roadSide', "roads' sides fade like the strips' (1) / draw their band (0)", 0, 1, 1],
    ['edgeChip', 'edge chipping (m)', 0, 2, 0.05], ['band', 'gravel band (m, -1 = class)', -1, 40, 0.5], ['bandNoise', 'band raggedness', 0, 1, 0.02], ['grassReach', 'grass creeps in over (m)', 0.5, 30, 0.5], ['fadeW', 'fade to terrain over (m)', 0.5, 30, 0.5],
    ...Object.keys(LOOK_GROUPS).flatMap(g => [['— runway look: ' + LOOK_NAMES[g] + ' —'],
      ...(g === 'gr' ? [['grMatch', 'a grass strip shows the ground under it (1) / its own lawn (0)', 0, 1, 0.05], ['grMowA', 'the mown tint over it (lighter, yellower)', 0, 0.5, 0.01]] : []),
      ...(g === 'sf' ? [['sfMound', 'bumpy strip: a hazard mound drier (0 = none)', 0, 1, 0.02], ['sfCrownLift', 'bumpy strip: crowns lighter by', 0, 0.3, 0.01],
        ['sfGrassK', 'bumpy strip: grass on the middle ridge', 0, 1, 0.02], ['sfPudMirror', 'puddles: full mirror at depth (m)', 0.002, 0.1, 0.001],
        ['sfGravelK', 'gravel: brightness x (on the surface brightness)', 0.2, 3, 0.01], ['sfDirtK', 'dirt: brightness x (on the surface brightness)', 0.2, 3, 0.01],
        ['sfSandK', 'sand: brightness x (on the surface brightness)', 0.2, 3, 0.01], ['sfMudK', 'mud: brightness x (on the surface brightness)', 0.2, 3, 0.01],
        ['sfMudMarks', 'mud: tyre marks (denser, deeper, wet; 0 = as dry)', 0, 2, 0.05], ['sfMudBump', 'mud: the relief drawn sharper (0 = as dry)', 0, 2, 0.05]] : []),
      ...(g === 'gr' ? [['grTrackW', 'grass strip trail: tundra past the lanes (m)', 0, 10, 0.1], ['grTrackFade', 'grass strip trail: fade into the ground over (m)', 0.1, 10, 0.1]] : []),
      ...(g === 'sn' ? [['snMatch', "a snow strip is the ground's own snow, groomed (1) / its own surface (0)", 0, 1, 0.05], ['snPackA', 'the groomed wash over the running surface (alpha)', 0, 1, 0.01],
        ['snEdge', 'the wash fades into the ground over (m, ragged)', 0.5, 12, 0.1], ['snDrift', 'wind drifts at the sides (0 = none)', 0, 2, 0.05], ['snDriftW', 'the drifts reach in (m)', 0, 8, 0.1]] : []),
      [g + 'Bright', 'surface brightness', 0.3, 2, 0.02], [g + 'Hue', 'surface tint hue (0 red, .17 yellow, .33 green, .67 blue)', 0, 1, 0.01], [g + 'Tint', 'surface tint amount', 0, 1, 0.02],
      [g + 'Sat', 'surface saturation (1 = the sets as graded, 0 = grey)', 0, 2, 0.02],
      [g + 'Wear', "wear (x the class's cracks, patches, ruts...)", 0, 2, 0.05],
      [g + 'SideBright', 'side brightness', 0.3, 2, 0.02], [g + 'SideHue', 'side tint hue', 0, 1, 0.01], [g + 'SideTint', 'side tint amount', 0, 1, 0.02],
      [g + 'SideW', g === 'pv' ? "side width (m past the edge zone, -1 = the edge zone's)" : "side spread (m: the torn edge reaches ~3 x it; -1 = edgeSoft)", -1, 12, 0.1], [g + 'SideA', "side starts at alpha (blend into the ground; -1 = the edge zone's)", -1, 1, 0.05]]),
    ['— distance —'],
    ['detailFrom', 'detail fades from (m)', 20, 1500, 10], ['detailTo', 'detail gone by (m)', 50, 3000, 10], ['normalFrom', 'normal fades from (m)', 10, 1000, 10], ['normalTo', 'normal gone by (m)', 30, 2000, 10],
    ['specK', 'specular (haze fade x)', 0, 2, 0.05], ['nrmK', 'normal strength', 0, 3, 0.05], ['specAA', 'specular anti-alias (as the ground)', 0, 1, 0.05], ['jointAniso', 'joints AA per axis (1) / isotropic (0)', 0, 1, 1],
  ];
  // THE PER-ENTRY KNOBS: the handful a strip or a road may own (contract v1.16 `pav`); the rest is the
  // material's character, the premises' (rec.pavement) or the module's
  const ENTRY_KNOBS = ['paintAge', 'crackK', 'rubberK', 'laneW', 'wet', 'mossK', 'patchK', 'rutBand', 'bareSide', 'stoneW', 'stoneThin'];   // (WS-113: rutBand, bareSide a soft strip's; WS-389: stoneW, stoneThin a strip's)
  // rutLaw(halfW, rutBand): WS-113's band law, the shader's pvRutLaw and 26b's laneLaw line for line - k the squeeze across (a band
  // narrower than today's), a the dilation (each side: the lanes' peaks spread into a plateau that wide), half the band's half-width
  // drawn (the bare sides start there). rutBand 0 / absent: k 1, a 0, half today's (the fleet's mean half-track + the lanes' spread)
  const PV_FLEET_MEAN_JS = 1.098;
  function rutLaw(halfW, rutBand) {
    const sig = 0.35 + 0.05 * halfW, base = PV_FLEET_MEAN_JS + sig;
    if (!(+rutBand > 0)) return { k: 1, a: 0, half: base, sig };
    const half = Math.min(+rutBand * 0.5, halfW);
    return { k: half < base ? base / Math.max(half, 0.05) : 1, a: Math.max(half - base, 0), half, sig };
  }
  // THE PRESETS: a runway look is a class + one of these (the bench's judged exports)
  const PRESETS = {
    fresh: { crackK: 0.12, damageK: 0.3, paintAge: 0.3, chalk: 0.3, mossK: 0.15, patchK: 0.02, laneW: 7.5, stainK: 0.25 },
    worn:  { crackK: 0.6, damageK: 0.6, paintAge: 0.9, chalk: 0.8, mossK: 0.7, patchK: 0.08, laneW: 6.1, stainK: 0.5, rubberK: 0 },   // the WWII field: no jet ever landed
  };
  // resolve(entry, rec): the three levels laid one over the other - the module's defaults, the premises'
  // `pavement`, the entry's `pav` - plus the look's preset between the first two; returns { recipe,
  // cls, band, marks, preset }. One function, read by both renderers and by GATE PREMISES.
  function resolve(entry, rec, look) {
    const L = look || null, cls = L && L.cls ? L.cls : (entry && entry.cls && CLASSES.indexOf(entry.cls) >= 0 ? entry.cls : 'gravel');
    const r = JSON.parse(JSON.stringify(RECIPE));
    const lay = o => { if (!o) return; for (const k in o) { if (k === 'grade') Object.assign(r.grade, o.grade); else if (k in RECIPE && Number.isFinite(+o[k])) r[k] = +o[k]; } };
    if (L && L.preset && PRESETS[L.preset]) lay(PRESETS[L.preset]);
    lay(rec && rec.pavement);
    const pav = entry && entry.pav; if (pav) { const own = {}; for (const k of ENTRY_KNOBS) if (pav[k] !== undefined && pav[k] !== null) own[k] = pav[k]; lay(own); }
    const band = entry && entry.band !== undefined && entry.band !== null ? +entry.band : (CLASS_DEF[cls] ? CLASS_DEF[cls].band : 2);
    return { recipe: r, cls, band, marks: (pav && pav.marks) || 'auto', preset: L && L.preset || null, wx: L && L.wx ? +L.surface : 0 };   // (SNOW-MUD LADDER: a weather look's code)
  }

  // ---- the attributes: strip -------------------------------------------------
  // A runway with its shoulders. u along (0 at end 0, +len at end 1), v across (+ on the right-hand
  // side looking along +u, the polyRoad's `n`), dEdge = the box SDF of the pavement (+ inside, - on
  // the shoulder). Row lines are PINNED at the edge, the band and the fade so the laws land on a
  // vertex; the rest is a grid at resU x resV. Draped: y = heightAt(x, z) + lift.
  // G1001: `inPin` pins a row that far INSIDE the edge too - where the lift ends (SINK.liftIn), so the edge's lift is
  // not interpolated across the whole next row (a 24 m taxiway's rows are 4 m apart: 45 mm at 1.7 m in, measured)
  function rowsAcross(halfW, shW, band, fadeW, resV, inPin) {
    const pins = [0, halfW, halfW + Math.max(0.3, band), halfW + Math.max(band + 0.6, shW - fadeW), halfW + shW];
    if (inPin > 0 && inPin < halfW) pins.push(halfW - inPin);
    const out = new Set();
    for (const p of pins) out.add(+Math.min(p, halfW + shW).toFixed(3));
    const n = Math.max(2, Math.ceil(halfW / resV));
    for (let i = 1; i < n; i++) out.add(+(halfW * i / n).toFixed(3));
    const m = Math.max(1, Math.ceil(shW / resV));
    for (let i = 1; i < m; i++) out.add(+(halfW + shW * i / m).toFixed(3));
    const pos = Array.from(out).sort((a, b) => a - b);
    return pos.slice(1).reverse().map(p => -p).concat(pos);   // symmetric, -.. 0 ..+
  }
  function stripFrame(o) {
    const hdg = o.hdg || 0, c = Math.cos(hdg), s = Math.sin(hdg);
    const T = [c, s], N = [s, -c];                            // the right-hand side (polyRoad's n = [tg.z, -tg.x])
    const cx = o.cx || 0, cz = o.cz || 0, halfL = o.len / 2, halfW = o.wid / 2;
    return { T, N, cx, cz, halfL, halfW,
      toWorld: (u, v) => [cx + T[0] * (u - halfL) + N[0] * v, cz + T[1] * (u - halfL) + N[1] * v],
      toLocal: (x, z) => { const dx = x - cx, dz = z - cz; return [dx * T[0] + dz * T[1] + halfL, dx * N[0] + dz * N[1]]; } };
  }
  const sdBox = (u, v, halfL, halfW, len) => { const du = Math.max(-u, u - len), dv = Math.abs(v) - halfW; return -(Math.hypot(Math.max(du, 0), Math.max(dv, 0)) + Math.min(Math.max(du, dv), 0)); };
  // ---- THE GROUND UNDER THE PAVEMENT (G660) ------------------------------------
  // The pavement is transparent (its sides fade), writes no depth, and was lifted 5-8 cm over a ground
  // patch whose LOD levels stray up to ~40 cm from the fine grid: at a distance, and at a grazing angle
  // anywhere, the ground's triangles pierced it and which ones did moved with the camera (the playtest's
  // 141608 / 144959 / 145145) - and the wheels, which roll on terrainH, sat those 5-8 cm into it (142532).
  // Now the ground is SUNK under the pavement's opaque interior (render_premises' patch, by sinkAt) and
  // the pavement comes DOWN to terrainH there (liftK), so no camera distance can pierce it and the drawn
  // surface is the solver's. Near the edge, where the pavement is not yet opaque, both keep the old lift.
  //   opaqueDepth(cls, halfW, recipe, kind): how far inside the edge the shader's alpha is 1 for sure - the paved
  //     edge's chipping (edgeChip), a soft edge's and a grass strip's tear the same (G1391); a grass road
  //     or polygon is translucent over its whole width and never sinks (Infinity)
  //   sinkAt(dE, d0): the ground's drop, S over `ramp` metres from d0 inward
  //   liftK(dE, d0): the pavement's lift factor, 1 at the edge -> 0 at `liftIn` inside it (G1001, below; it
  //     was 1 -> 0 only `pad` metres past the full sink)
  // G1001 (A6-GROUND, the playtest's "floaty" taxi): THE LIFT STAYS AT THE EDGE, NOT ACROSS THE PAVEMENT. The lift
  // went to 0 only pad + fall (4.5 m) past the full sink: 8 m inside a concrete edge, never on a 10 m taxiway, a
  // gravel strip (d0 6.6 m) or a grass one (d0 Infinity) - the wheels, which stand on terrainH, sat 7-8 cm into
  // every one of them (tools/ground_surface.js: roads +67 mm on average, aprons +38, gravel and grass strips +70).
  // Now the lift is the SIDE's (dE <= 0, where the ground shows through and the roads' band is drawn) and falls to 0
  // over `liftIn` inside the edge, on every class: past it the pavement is drawn at terrainH, the wheels' surface.
  // THE LIFT MOVES TO THE GROUND: over the same `liftIn`, by the same law, the patch drops `pre` (the builders' 7 cm)
  // before the deep sink takes over from d0 - so the pavement stands over the ground by what it always did at every
  // depth (the patch's own 2 cm + 7), and nothing is seen to sink through a torn soft edge but those 7 cm.
  // Measured on Jolene (tools/ground_surface.js --sep, the 0.5 m grid, points of pavement within 5 mm of the drawn
  // ground, master -> now): runways and strips 0 -> 0; road edge 257 -> 220, side 2862 -> 2625, band 19 -> 75; apron
  // edge 6 -> 18 (terrain curvature on the roads' grade blends). --grid, past liftIn: the drawn surface over terrainH
  // on the roads 67 -> 0 mm mean, p5..p95 -4..4 (HANDOVER G1001; GATE CONTACT holds both).
  // G2115 (TERRAIN-MATCH): `tl` - A GRASS ROAD's margin. Its mesh is drawn only where the wheels wore it (the tracks: the
  // shader's gPavA *= worn) and the world's grass - the patch - is seen between them; the patch was 7 cm (the pre-sink) + 2 cm
  // (the drop) under there, so a tyre on a grass track read 9 cm afloat over the grass beside it. Under one (translucent:
  // translucent(cls, kind)) the patch drops `tl` and the road stands `tl` over the ground past its lift: the two 2 cm apart
  // (G1541's margin for a layer drawn over the ground) and each within 1 cm of the wheels
  const SINK = { S: 0.8, ramp: 3, pad: 3, fall: 1.5, liftIn: 1.5, pre: 0.07, tl: 0.01 };   // pad, fall: G660's, unused since G1001
  const translucent = (cls, kind) => cls === 'grass' && kind === 'road';
  const ss01 = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // G1391 (RUNWAY-LOOK): a soft edge tears as deep as a paved edge chips (edgeChip) and no deeper, a grass STRIP's too (a
  // grass road, an apron of grass: still the world's grass with tracks in it - translucent, never sunk). `kind` is pavedAt's ('strip' | 'road' | 'poly'); without it a grass pavement keeps the safe Infinity.
  function opaqueDepth(cls, halfW, recipe, kind) {
    const r = recipe || R;
    if (cls === 'grass' && kind !== 'strip') return Infinity;
    // G2570: a MATCHED grass strip shows the ground under it, so the ground is not sunk under it (as a grass road: its pre-sink alone).
    // The patch is built with the world: a live grMatch change re-sinks at the next build (a reload), the look itself is live
    if (cls === 'grass' && lookOf('grass', r).match > 0) return Infinity;
    // WS-141: a MATCHED snow STRIP (or platform, a material polygon) is the ground's own snow, groomed - the ground is drawn under it, not
    // sunk (a snow road keeps its own surface)
    if (cls === 'snow' && (kind === 'strip' || kind === 'poly') && lookOf('snow', r).match > 0) return Infinity;
    return Math.max(r.edgeChip || 0, cls === 'concrete' || cls === 'asphalt' ? 0 : 0.1) + 0.2;
  }
  // (G1542: `dPre`, when given, is the depth the pre-sink reads - a road's dead end holds its deep sink a cell back, not its 7 cm)
  // (G2115: `tl` > 0 - a translucent pavement's - the patch drops tl from the edge in, by the same law: no pre-sink, no deep one)
  const sinkAt = (dE, d0, dPre, tl) => tl > 0 ? tl * ss01(0, SINK.liftIn, dPre !== undefined ? dPre : dE)
    : Math.max(SINK.pre * ss01(0, SINK.liftIn, dPre !== undefined ? dPre : dE), isFinite(d0) ? SINK.S * ss01(d0, d0 + SINK.ramp, dE) : 0);   // G1001: pre first
  // (POTHOLE-GROUND, WS-389, 20 Dec 2026) UNDER A BUMPY STRIP (26b) the near level sits lower: its vertices stand 2 m apart, 9 cm under the
  // ground at their own points, and a pothole or a lump's foot between two of them lies deeper than that - the ground showed through the
  // strip's own bumps (231 points of Jolene's opaque bumpy strips, to 9.5 cm; 02/20's 68). From PIT.in m inside the edge the patch drops PIT.more
  // further over 1.5 m, and the deep sink starts PIT.margin m past the opaque line, not a whole cell's diagonal. Measured on every strip
  // (tools/ground_drawn.js's meshes): 20 points left, none on 02/20, and beside the edge no point lower than the edge's own law allows (GATE TERRAINMATCH 3).
  // A matched grass or snow strip shows the ground on purpose (opaqueDepth Infinity): not lowered
  const PIT = { more: 0.06, in: 0.5, margin: 0.6 };
  const sinkBumpy = (dE, d0, dPre) => !isFinite(d0) ? 0 : Math.max(SINK.pre * ss01(0, SINK.liftIn, dPre !== undefined ? dPre : dE) + PIT.more * ss01(PIT.in, PIT.in + 1.5, dE),
    SINK.S * ss01(d0 + PIT.margin, d0 + PIT.margin + SINK.ramp, dE));
  const liftK = (dE, d0) => 1 - ss01(0, SINK.liftIn, dE);   // G1001: d0 no longer delays it (kept in the signature)
  // a builder's lift at a vertex: o.sinkD0 (the caller's opaqueDepth) says the ground under it is sunk
  // G2115 (TERRAIN-MATCH): and o.liftAt(x, z) (liftOver below), when given, takes the lift off where the vertex lies on ANOTHER
  // pavement's interior - an apron's, a taxiway's, a road's edge drawn over a runway (or the runway's over them) stood 5-7 cm
  // over the surface the wheels roll on (tools/terrain_match.js: HOME's strip, 859 points to +62 mm); there the ground under
  // both is sunk by the deeper one and the pavements write no depth: nothing for the lift to stand over
  // (`tl`: a translucent pavement's lift falls to tl, not 0 - sinkAt's tl above)
  const liftOf = (o, lift, dE, x, z, tl) => (o.sinkD0 !== undefined && o.sinkD0 !== null ? (tl > 0 ? tl + (lift - tl) * liftK(dE, o.sinkD0) : lift * liftK(dE, o.sinkD0)) * (o.liftAt ? o.liftAt(x, z) : 1) : lift);
  // liftOver(pavedAt, id): the builder's liftAt off the premises' pavedAt (27_premises: its `skip`) - 1 off every other
  // pavement, falling to 0 over SINK.liftIn inside one (the other's own lift law: past liftIn it is drawn at terrainH)
  const liftOver = (pavedAt, id) => (x, z) => { const q = pavedAt(x, z, 0, id); return q ? 1 - ss01(0, SINK.liftIn, q.d) : 1; };
  // G2115 (TERRAIN-MATCH): THE ROWS EARN THEIR SPACING. Past its lift (G1001) a pavement on the premises' patch is drawn at
  // the ground the wheels stand on - at its VERTICES; between them it is the straight chord, and where the ground curves
  // the chord stood off it: tw_ski's ski strip 51 mm between its 6 m rows on the profile's crest, the aprons 36-44 mm, a
  // taxiway 26 mm (tools/terrain_match.js). A builder's stations along an axis (a strip's u and v, a road's s, a polygon's x
  // and z) are bisected where heightAt strays more than REFINE.tol from the drawn surface between two of them - at the
  // span's midpoint on any row across, or at a quad's centre against the drawn diagonal (every builder's quad splits
  // (i + 1, j) - (i, j + 1)) - and only INSIDE the pavement (its side's fade lies over the patch's own ground); never
  // closer than REFINE.min. A grid stays a grid (an inserted row runs the pavement's whole length or width): the
  // triangles' order, winding and diagonal are the builder's own. Only where the ground is sunk under it (o.sinkD0: the
  // game's premises) - the analytic world's strips keep their constant lift and their rows - and on a strip, or a road or a
  // polygon the caller marks (o.refine: render_premises, the aerodromes' own - within REFINE_NEAR of a runway); every
  // pavement refined cost 355 k triangles over Jolene's village roads and harbour aprons, for no wheel
  // LIFT-CUT (WS-541's parks, 24 Dec): a polygon's lift (G1001: `lift` at the edge -> 0 at SINK.liftIn inside it) lives on its 2 m lattice's
  // vertices, so a cell reaching across the liftIn line carried the lift of its inner corners past it, where the law draws the pavement at
  // terrainH: a 10 m disc on flat ground read p95 9.2 mm, worst 24.6 mm at 1.7 m inside its edge (GATE TERRAINMATCH's stands at the zones
  // parks: p95 6-10, worst 25-40). Each triangle the liftIn line crosses is cut along it (a vertex on each crossed side, at the polygon's
  // own distance liftIn, found by bisection; shared by the two triangles of that side): past the line every vertex is at terrainH + 0.
  // Off with ?pavliftcut=0 (an A/B). Strips and roads pin their rows at liftIn already (inPin).
  // ONLY A PLANE PARK (World + A0, 24 Dec): o.liftCut - render_premises' polySpec, from the record (a plane_park zone's draw: 27_premises
  // pavePolys' park). Over the whole island the cut moved 79 polygons and added 74 k triangles (+6.8 %), and re-triangulating a cell over
  // steep or curved ground moves some samples away from terrainH as well as onto it; an area rule (<= 400 m2) still moved 9 polygons that
  // are not parks (disc-e): every other polygon keeps its lattice to the byte
  const LIFTCUT = { on: !(typeof location !== 'undefined' && location && /[?&]pavliftcut=0(?:&|$)/.test(location.search || '')) };
  const REFINE = { tol: 0.005, min: 0.75, roadV: false, poly: true, reuseHeight: !(typeof location !== 'undefined' && /[?&]pavereuse=0(?:&|$)/.test(location.search || '')) };   // roadV stays off; (PERF-WORLDBUILD, 22 Nov) the height reuse is the DEFAULT - the heights the refinement read are the ones the vertices are written with; ?pavereuse=0 reads them again, as before (GATE PAVEXACT: the island byte for byte either way)
  // refineAxis(A, B, H, inside): A, B the two axes' stations (sorted); H(a, b) the ground at a on A's axis, b on B's;
  // inside(a, b) the point is paved. -> A with stations inserted
  // (DIRT-STRIP: `min` > 0 - a bush strip's bumps (26b_strip_micro) - the finest spacing, REFINE.min otherwise)
  function refineAxis(A, B, H, inside, tol, min) {
    const T = tol > 0 ? tol : REFINE.tol, MIN = min > 0 ? Math.min(min, REFINE.min) : REFINE.min;   // (WS-298: a bumpy strip's rows never wider than a plain strip's - the light bump rung caps at REFINE.min)
    const out = [A[0]];
    const span = (a0, a1) => {
      if (a1 - a0 >= 2 * MIN) {
        const m = (a0 + a1) / 2; let e = 0;
        for (let j = 0; j < B.length && e <= T; j++) {
          const b = B[j];
          if (inside(m, b)) e = Math.max(e, Math.abs(H(m, b) - (H(a0, b) + H(a1, b)) / 2));
          // the quad's centre on its diagonal ((a1, b) - (a0, b'), whichever axis A indexes first)
          if (j + 1 < B.length) { const b1 = B[j + 1], bm = (b + b1) / 2; if (inside(m, bm)) e = Math.max(e, Math.abs(H(m, bm) - (H(a1, b) + H(a0, b1)) / 2)); }
        }
        if (e > T) { span(a0, m); span(m, a1); return; }
      }
      out.push(a1);
    };
    for (let i = 1; i < A.length; i++) span(A[i - 1], A[i]);
    return out;
  }
  const memo2 = f => { const M = new Map(); return (a, b) => { const k = a + ',' + b; let y = M.get(k); if (y === undefined) { y = f(a, b); M.set(k, y); } return y; }; };
  // a strip's own stations along (U) and across (V), before any is inserted: stripGeometry starts from them, stripCoarse returns to them
  function stripStations(o) {
    const cls = CLASSES.indexOf(o.cls || 'concrete'), shW = o.shoulderW !== undefined ? o.shoulderW : 12, resU = o.resU || 6, resV = o.resV || 3;
    const band = o.band !== undefined ? o.band : CLASS_DEF[CLASSES[cls]].band, fadeW = o.fadeW !== undefined ? o.fadeW : R.fadeW, halfW = stripFrame(o).halfW, len = o.len;
    const V = rowsAcross(halfW, shW, band, fadeW, resV, o.sinkD0 !== undefined && o.sinkD0 !== null ? SINK.liftIn : 0);
    const nu = Math.max(2, Math.ceil((len + 2 * shW) / resU));
    const U = []; for (let i = 0; i <= nu; i++) U.push(-shW + (len + 2 * shW) * i / nu);
    // the pavement's own ends pinned too (u = 0 and u = len rows) - and (G2115) where the lift ends inside each, as rowsAcross
    // pins it inside the sides (G1001's inPin): the ends' 7 cm fell to 0 over the first 6 m row, not SINK.liftIn (tw_ski: +52 mm
    // 1.5 m inside its start, +14 at 4 m)
    const pinU = [0, len].concat(o.sinkD0 !== undefined && o.sinkD0 !== null && SINK.liftIn < len / 2 ? [SINK.liftIn, len - SINK.liftIn] : []);
    for (const p of pinU) if (!U.some(x => Math.abs(x - p) < 1e-6)) U.push(p);
    U.sort((a, b) => a - b);
    return { U, V };
  }
  // (AFB39, 10 Dec 2026) THE COARSE FORM OUT OF THE REFINED ONE: refineAxis only inserts stations, so a refined strip holds every
  // vertex of its unrefined form. Picked out of its arrays (g as stripGeometry or stripUnpack made it), the result is what
  // stripGeometry gives with the refinement off, byte for byte, and no ground is read: built from the ground on the page, one
  // far strip cost up to seconds where its rasters were cold. null when a station is not there (the caller builds it)
  function stripCoarse(THREE, o, g) {
    const S = stripStations(o), nV = g.userData.pav.rows, nU = g.userData.pav.cols, pv = g.attributes.aPav.array;
    const pick = (A, n, at) => { const r = []; let i = 0; for (const a of A) { const f = Math.fround(a); while (i < n && at(i) !== f) i++; if (i === n) return null; r.push(i++); } return r; };
    const I = pick(S.U, nU, i => pv[i * nV * 4]), J = pick(S.V, nV, j => pv[j * 4 + 1]); if (!I || !J) return null;
    const mU = I.length, mV = J.length, n = mU * mV, c = new THREE.BufferGeometry();
    for (const [k, s] of STRIP_ATTR) {
      const a = g.attributes[k].array, b = new Float32Array(n * s); let q = 0;
      for (const i of I) for (const j of J) { const e = (i * nV + j) * s; for (let t = 0; t < s; t++) b[q++] = a[e + t]; }
      c.setAttribute(k, new THREE.BufferAttribute(b, s));
    }
    const idx = new (n > 65535 ? Uint32Array : Uint16Array)((mU - 1) * (mV - 1) * 6); let q = 0;
    for (let i = 0; i < mU - 1; i++) for (let j = 0; j < mV - 1; j++) { const a = i * mV + j, b = a + mV; idx[q++] = a; idx[q++] = b; idx[q++] = a + 1; idx[q++] = a + 1; idx[q++] = b; idx[q++] = b + 1; }
    c.setIndex(new THREE.BufferAttribute(idx, 1)); c.computeVertexNormals(); c.computeBoundingSphere();
    c.userData.pav = Object.assign({}, g.userData.pav, { rows: mV, cols: mU });
    return c;
  }
  // WS-794 (the user's shimmer at a standstill, Game's camjit: 0.25 px p95 5 m ahead at Pacific, 21 km out): A PIECE'S OWN ORIGIN. A mesh
  // whose vertices are WORLD numbers at the origin is drawn through a modelView whose translation is the same ~20 km: the GPU cancels
  // the two in f32, each carrying a 2 mm step, and a micro-radian turn of the eye re-rounds every vertex. o.origin [x, z] - whole metres,
  // so world = origin + local exactly (each vertex is its f32 world number less a whole number: no bit is lost) - writes the vertices
  // about it; the mesh stands at it (mesh.position, built in f64 by three.js). Absent: world vertices, to the bit as before (the node
  // tools and gates that read a builder's vertices as the world's)
  const originOf = o => o && o.origin && isFinite(o.origin[0]) && isFinite(o.origin[1]) ? [Math.round(o.origin[0]), Math.round(o.origin[1])] : null;
  function stripGeometry(THREE, o) {
    const cls = CLASSES.indexOf(o.cls || 'concrete'), seed = o.seed || 0, shW = o.shoulderW !== undefined ? o.shoulderW : 12;
    const lift = o.lift !== undefined ? o.lift : 0.07;
    const F = stripFrame(o), halfL = F.halfL, halfW = F.halfW, len = o.len;
    let { U, V } = stripStations(o);
    let refinedHeight = null;
    if (o.heightAt && o.sinkD0 !== undefined && o.sinkD0 !== null && o.refine !== false) {   // G2115: the rows where the ground curves
      const H = memo2((u, v) => { const w = F.toWorld(u, v); return o.heightAt(w[0], w[1]); }), Hv = (v, u) => H(u, v);
      // (DIRT-STRIP) a bumpy strip (o.refineMin, render_world: STRIP_MICRO.has) earns rows down to its bumps' scale
      U = refineAxis(U, V, H, (u, v) => sdBox(u, v, halfL, halfW, len) >= 0, 0, o.refineMin);
      V = refineAxis(V, U, Hv, (v, u) => sdBox(u, v, halfL, halfW, len) >= 0, 0, o.refineMinV || o.refineMin);   // (DIRT-STRIP: finer across - a rut's wall)
      if (o.reuseRefine !== undefined ? o.reuseRefine : REFINE.reuseHeight) refinedHeight = H;
    }
    const nV = V.length, nU = U.length, n = nU * nV;
    const pos = new Float32Array(n * 3), pav = new Float32Array(n * 4), pk = new Float32Array(n * 4), pt = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    const org = originOf(o), ox = org ? org[0] : 0, oz = org ? org[1] : 0;   // WS-794: the vertices about the mesh's own origin (absent: world, as before)
    let k = 0;
    for (let i = 0; i < nU; i++) for (let j = 0; j < nV; j++, k++) {
      const u = U[i], v = V[j], w = F.toWorld(u, v);
      const y = (refinedHeight ? refinedHeight(u, v) : o.heightAt ? o.heightAt(w[0], w[1]) : 0) + liftOf(o, lift, sdBox(u, v, halfL, halfW, len), w[0], w[1]);
      pos[k * 3] = org ? Math.fround(w[0]) - ox : w[0]; pos[k * 3 + 1] = y; pos[k * 3 + 2] = org ? Math.fround(w[1]) - oz : w[1];
      pav[k * 4] = u; pav[k * 4 + 1] = v; pav[k * 4 + 2] = sdBox(u, v, halfL, halfW, len); pav[k * 4 + 3] = shW;
      pk[k * 4] = cls; pk[k * 4 + 1] = seed; pk[k * 4 + 2] = halfW; pk[k * 4 + 3] = halfL;
      pt[k * 3] = F.T[0]; pt[k * 3 + 1] = o.shoulderK ? o.shoulderK(w[0], w[1]) : 1; pt[k * 3 + 2] = F.T[1];
      uv[k * 2] = u; uv[k * 2 + 1] = v;
    }
    const idx = new (n > 65535 ? Uint32Array : Uint16Array)((nU - 1) * (nV - 1) * 6);
    let q = 0;
    for (let i = 0; i < nU - 1; i++) for (let j = 0; j < nV - 1; j++) {
      const a = i * nV + j, b = a + nV;
      idx[q++] = a; idx[q++] = b; idx[q++] = a + 1; idx[q++] = a + 1; idx[q++] = b; idx[q++] = b + 1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aPav', new THREE.BufferAttribute(pav, 4));
    g.setAttribute('aPavK', new THREE.BufferAttribute(pk, 4));
    g.setAttribute('aPavT', new THREE.BufferAttribute(pt, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeVertexNormals(); g.computeBoundingSphere();   // world-space vertices: an honest sphere, frustum-culled (G663) (WS-794: about the origin when it has one)
    // a winding check: the first triangle must face +y once draped (the drape never flips it)
    g.userData.pav = { kind: 'strip', len, wid: o.wid, shoulderW: shW, cls: CLASSES[cls], seed, frame: F, rows: V.length, cols: U.length, origin: org };
    return g;
  }

  // ---- STRIP-NEAR-LOD (A0, the user 20 Dec 2026: "apply the same method to plateau strip"): A STRIP'S TRIANGLES WHERE THEY CAN BE SEEN -----
  // A refined strip is a grid of stations (u) by rows (v), down to 5 cm across for its ruts and drawn whole at any distance under
  // STRIPLOD.auto: Plateau's is 1.36 M triangles, most smaller than a pixel - 7 to 9 ms of a 41 ms frame at its take-off (3080,
  // 5120x1440). The vertices stay; only the INDEX is composed. Pieces of CH stations, each on the coarsest of LV grids (every 2nd,
  // 4th, 8th, 16th station and row, the unrefined form's own always kept) whose HEIGHT ERROR - measured off the vertices as the strip is
  // stood - is under `px` pixels at the piece's distance from the eye. Two pieces on different grids share the finer one's
  // vertices along their edge (a fan), so no seam opens. The wheels read terrainH, never a mesh. ?stripnear=0 = before.
  const STRIPNEAR = { on: !(typeof location !== 'undefined' && /[?&]stripnear=0(?:&|$)/.test(location.search || '')), trim: !(typeof location !== 'undefined' && /[?&]stripreach=0(?:&|$)/.test(location.search || '')), px: 0.35, CH: 64, LV: 5, hyst: 0.2, room: 900000, min: 60000, tris: 0, composed: 0, ms: 0 };
  if (typeof window !== 'undefined') window.FLYDIY_STRIPNEAR = STRIPNEAR;
  // g: a refined strip (stripGeometry's grid, its arrays still here); o: its options. null when it is small or a station is not there
  function stripNear(THREE, g, o) {
    const P = g.userData.pav, nV = P.rows, nU = P.cols, p = g.attributes.position.array, pv = g.attributes.aPav.array;
    if (!g.index || (nV - 1) * (nU - 1) * 2 < STRIPNEAR.min || p.length < nV * nU * 3) return null;
    const S = stripStations(o), pick = (A, n, at) => { const r = []; let i = 0; for (const a of A) { const f = Math.fround(a); while (i < n && at(i) !== f) i++; if (i === n) return null; r.push(i++); } return r; };
    const I = pick(S.U, nU, i => pv[i * nV * 4]), J = pick(S.V, nV, j => pv[j * 4 + 1]); if (!I || !J) return null;
    const sets = (pin, n) => { const r = []; for (let l = 0; l < STRIPNEAR.LV; l++) { const k = new Uint8Array(n), s = 1 << l, a = []; for (const q of pin) k[q] = 1; for (let i = 0; i < n; i += s) k[i] = 1; k[n - 1] = 1; for (let i = 0; i < n; i++) if (k[i]) a.push(i); r.push(Uint32Array.from(a)); } return r; };
    const R = sets(J, nV), C = sets(I, nU), ch = [];
    for (let i0 = 0; i0 < nU - 1; i0 += STRIPNEAR.CH) { const i1 = Math.min(nU - 1, i0 + STRIPNEAR.CH), c = { i0, i1, u0: pv[i0 * nV * 4], u1: pv[i1 * nV * 4], y0: Infinity, y1: -Infinity, e: new Float32Array(STRIPNEAR.LV), a: [], l: 0 };
      for (let l = 0; l < STRIPNEAR.LV; l++) { const L = C[l]; let a = 0; while (L[a] < i0) a++; let b = a; while (L[b] < i1) b++; c.a.push([a, b]); }
      for (const j of J) for (const i of [i0, i1]) { const y = p[(i * nV + j) * 3 + 1]; c.y0 = Math.min(c.y0, y); c.y1 = Math.max(c.y1, y); }
      // the height error of grid l: what grid l - 1's vertices stand off grid l's two triangles a cell, over what l - 1 already missed
      for (let l = 1; l < STRIPNEAR.LV; l++) { const U = C[l], V = R[l], u = C[l - 1], v = R[l - 1]; let m = 0, s = c.a[l - 1][0];
        for (let a = c.a[l][0]; a < c.a[l][1]; a++) { const i = U[a], e = U[a + 1]; while (u[s] < i) s++; let t = 0;
          for (let b = 0; b < V.length - 1; b++) { const j = V[b], f = V[b + 1], A = p[(i * nV + j) * 3 + 1], B = p[(e * nV + j) * 3 + 1], A1 = p[(i * nV + f) * 3 + 1], B1 = p[(e * nV + f) * 3 + 1];
            const v0 = pv[j * 4 + 1], dv = pv[f * 4 + 1] - v0, x0 = pv[i * nV * 4], dx = pv[e * nV * 4] - x0; while (v[t] < j) t++;
            for (let q = s; u[q] <= e; q++) { const x = (pv[u[q] * nV * 4] - x0) / dx; for (let r = t; r < v.length && v[r] <= f; r++) { const z = (pv[v[r] * 4 + 1] - v0) / dv;
              const h = x + z <= 1 ? A + (B - A) * x + (A1 - A) * z : B1 + (A1 - B1) * (1 - x) + (B - B1) * (1 - z), d = Math.abs(p[(u[q] * nV + v[r]) * 3 + 1] - h); if (d > m) m = d; } if (q + 1 >= u.length) break; } } }
        c.e[l] = c.e[l - 1] + m; }
      ch.push(c); }
    const F = P.frame, full = (nV - 1) * (nU - 1) * 6, L = { THREE, g, R, C, ch, nV, F, full, reach: Infinity, cap: Math.min(full, STRIPNEAR.room), attr: null, key: '', count: full, was: g.index };
    L.v = Float32Array.from({ length: nV }, (_, j) => pv[j * 4 + 1]); L.u = Float32Array.from({ length: nU }, (_, i) => pv[i * nV * 4]);   // (the rows and stations in metres: the attribute's own array is given back after its upload)
    return L;
  }
  // the pieces' grids for an eye at (x, y, z), ppr pixels a radian; true when one changed
  function stripNearPick(L, x, y, z, ppr, px) {
    const F = L.F, dx = x - F.cx, dz = z - F.cz, u = dx * F.T[0] + dz * F.T[1] + F.halfL, w = Math.max(0, Math.abs(dx * F.N[0] + dz * F.N[1]) - F.halfW); let ch = false;
    for (const c of L.ch) { const a = Math.max(c.u0 - u, u - c.u1, 0), h = Math.max(c.y0 - y, y - c.y1, 0), k = px * Math.sqrt(a * a + h * h + w * w) / ppr; let l = 0;
      while (l < STRIPNEAR.LV - 1 && c.e[l + 1] < k * (l + 1 > c.l ? 1 - STRIPNEAR.hyst : 1)) l++;
      if (l !== c.l) { c.l = l; ch = true; } }
    return ch;
  }
  // STRIP-REACH (A0, 20 Dec 2026, Plateau again): A STRIP IS DRAWN NO FURTHER OUT THAN ITS SURFACE CAN SHOW. The grid runs to the end of the
  // shoulder (Plateau's: 67 m each side of a 42 m strip), and past the torn side every pixel is see-through - but each one was shaded to find
  // that out, half of a 5120 x 1440 screen at the take-off. How far out the surface can show, in metres past the box's edge, is the chain's
  // own law at the end of its noises' ranges: wPav 0 where dEb <= -tc and dEb + 1.95 soft <= -1.1 soft (1.95 = 0.9 + 0.7 + 0.35, its three
  // octaves), the side's colour 0 where it has none (uSide.z 0) or past uSide.y and the chips (uEdge.x). Every later step multiplies that
  // alpha. Infinity (nothing left out): a paved strip (its edge is as wide as the pixel), a strip with its bands, a snow strip that draws its wash over the shoulder
  function stripReach(u, cls, halfW) {
    if (!u || !u.uSide || !u.uEdge || !u.uMacro || !(u.uSide.value.x > 0.5) || !(cls > 1.5) || (cls > 5.5 && cls < 6.5 && u.uMacro.value.w > 0)) return Infinity;
    const S = u.uSide.value, e = u.uEdge.value.x, soft = Math.min(Math.max(Math.min(S.y, halfW * 0.6), 0.3), 6);
    return Math.max(e, 0.1, 3.05 * soft, S.z > 0 ? S.y + e : 0) + 0.05;
  }
  // the cells of a level's rows (or stations) that reach into [lo, hi]: [first, past the last)
  const cellsIn = (A, at, lo, hi) => { let a = 0, b = A.length - 1; while (a < b && !(at(A[a + 1]) > lo)) a++; while (b > a && !(at(A[b - 1]) < hi)) b--; return [a, b]; };
  // the index of the pieces as they stand, into O (null: counted only); returns its length
  function stripNearIndex(L, O) {
    const nV = L.nV, R = L.reach, cut = R < Infinity, v = j => L.v[j], u = i => L.u[i]; let n = 0;
    const row = L.R.map(V => cut ? cellsIn(V, v, -L.F.halfW - R, L.F.halfW + R) : [0, V.length - 1]), end = L.C.map(U => cut ? cellsIn(U, u, -R, 2 * L.F.halfL + R) : [0, U.length - 1]);
    for (let k = 0; k < L.ch.length; k++) { const c = L.ch[k], l = c.l, U = L.C[l], V = L.R[l], lp = k ? L.ch[k - 1].l : l, ln = k + 1 < L.ch.length ? L.ch[k + 1].l : l, p0 = c.a[l][0], p1 = c.a[l][1], a0 = Math.max(p0, end[l][0]), a1 = Math.min(p1, end[l][1]), b0 = row[l][0], b1 = row[l][1];
      const fp = lp < l ? L.R[lp] : null, fn = ln < l ? L.R[ln] : null; let s = 0, t = 0; if (a1 <= a0) continue;
      if (!O) { const more = F => { let x = 0, y = 0; while (F[x] < V[b0]) x++; y = x; while (F[y] < V[b1]) y++; return (y - x - (b1 - b0)) * 3; }; n += (a1 - a0) * (b1 - b0) * 6 + (fp && a0 === p0 ? more(fp) : 0) + (fn && a1 === p1 ? more(fn) : 0); continue; }
      for (let a = a0; a < a1; a++) { const i = U[a] * nV, e = U[a + 1] * nV, P = fp && a === p0 ? fp : null, N = fn && a === p1 - 1 ? fn : null;
        for (let b = b0; b < b1; b++) { const j = V[b], f = V[b + 1];
          // (i, j) (e, j) (i, f) then (i, f) (e, j) (e, f); an edge that meets a finer piece is a fan over its rows
          if (N) { while (N[t] < j) t++; for (; N[t] < f; t++) { O[n++] = i + j; O[n++] = e + N[t]; O[n++] = e + N[t + 1]; } }
          if (P) { while (P[s] < j) s++; const x = N ? e + f : e + j; for (; P[s] < f; s++) { O[n++] = x; O[n++] = i + P[s + 1]; O[n++] = i + P[s]; } if (!N) { O[n++] = e + j; O[n++] = e + f; O[n++] = i + f; } }
          else if (N) { O[n++] = i + j; O[n++] = e + f; O[n++] = i + f; }
          else { O[n++] = i + j; O[n++] = e + j; O[n++] = i + f; O[n++] = i + f; O[n++] = e + j; O[n++] = e + f; } } } }
    return n;
  }
  // asked every few frames for the strip near the eye: the index composed again when a piece's grid changed (or `all`: the whole grid back)
  // (reach: STRIP-REACH's metres past the box's edge, stripReach; none: the whole width)
  function stripNearTick(L, x, y, z, ppr, whole, reach) {
    const all = !STRIPNEAR.on || !!whole; let px = stripPx(), ch = !L.attr && !all;
    if (all) { if (L.whole) return false; if (!L.was) { const O = new Uint32Array(L.full); for (const c of L.ch) c.l = 0; L.reach = Infinity; stripNearIndex(L, O); L.was = new L.THREE.BufferAttribute(O, 1); } L.g.setIndex(L.was); L.g.setDrawRange(0, Infinity); L.whole = true; STRIPNEAR.tris = L.full / 3; return true; }
    const to = STRIPNEAR.trim && reach > 0 ? reach : Infinity; if (to !== L.reach) { L.reach = to; ch = true; }
    ch = stripNearPick(L, x, y, z, ppr, px) || ch || L.whole; if (!ch) return false;
    const t0 = performance.now(); let n = stripNearIndex(L, null);
    while (n > L.cap) { px *= 1.5; stripNearPick(L, x, y, z, ppr, px); n = stripNearIndex(L, null); }
    if (!L.attr) { L.attr = new L.THREE.BufferAttribute(new Uint32Array(L.cap), 1); if (L.THREE.DynamicDrawUsage) L.attr.setUsage(L.THREE.DynamicDrawUsage); }
    else if (L.attr.addUpdateRange) L.attr.addUpdateRange(0, n);
    stripNearIndex(L, L.attr.array); L.attr.needsUpdate = true; if (L.g.index !== L.attr) L.g.setIndex(L.attr); L.g.setDrawRange(0, n); L.whole = false; L.count = n; L.was = null;   // (the whole grid is made again when asked)
    STRIPNEAR.tris = n / 3; STRIPNEAR.composed++; STRIPNEAR.ms = Math.max(STRIPNEAR.ms, performance.now() - t0); return true;
  }
  // PERF-WORLDBUILD (22 Nov 2026): A STRIP'S GEOMETRY ACROSS A THREAD. The strips were 11.9 s of the world step on the main
  // thread (node), one task a strip, the dearest 4.7 s. stripGeometry is a pure function of its options and of the composed
  // ground (heightAt, liftAt), and the house worker holds that ground bit for bit (GATE HOUSEWORKER): it builds the strip
  // there (house_worker.js 'strips') and posts stripPack's arrays - every attribute, the normals, the index, the sphere,
  // the rows and columns - TRANSFERRED; stripUnpack stands the same BufferGeometry from them on the page (o: the builder's
  // own options, for the frame). GATE STRIPWORKER holds the two equal, byte for byte, on every strip and at two soil rungs.
  const STRIP_ATTR = [['position', 3], ['aPav', 4], ['aPavK', 4], ['aPavT', 3], ['uv', 2]];
  function stripPack(g) {
    const s = g.boundingSphere, P = { a: {}, idx: g.index.array, nrm: g.attributes.normal.array, rows: g.userData.pav.rows, cols: g.userData.pav.cols,
      sphere: new Float64Array([s.center.x, s.center.y, s.center.z, s.radius]) };
    const tr = [P.idx.buffer, P.nrm.buffer, P.sphere.buffer];
    for (const [k] of STRIP_ATTR) { P.a[k] = g.attributes[k].array; tr.push(P.a[k].buffer); }
    return { r: P, tr };
  }
  function stripUnpack(THREE, o, P) {
    const cls = CLASSES.indexOf(o.cls || 'concrete'), seed = o.seed || 0, shW = o.shoulderW !== undefined ? o.shoulderW : 12;
    const g = new THREE.BufferGeometry();
    for (const [k, n] of STRIP_ATTR) g.setAttribute(k, new THREE.BufferAttribute(P.a[k], n));
    g.setIndex(new THREE.BufferAttribute(P.idx, 1));
    g.setAttribute('normal', new THREE.BufferAttribute(P.nrm, 3));   // (after the index, where computeVertexNormals made it)
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(P.sphere[0], P.sphere[1], P.sphere[2]), P.sphere[3]);
    g.userData.pav = { kind: 'strip', len: o.len, wid: o.wid, shoulderW: shW, cls: CLASSES[cls], seed, frame: stripFrame(o), rows: P.rows, cols: P.cols, origin: originOf(o) };
    return g;
  }

  // (PERF-WORLDBUILD, 22 Nov) ANY pavement geometry across a thread - a road's, a paved polygon's: every attribute in its
  // own order (the normal last, as computeVertexNormals made it), the index, the sphere, userData.pav's plain fields.
  // pavUnpack stands the same BufferGeometry (GATE PATCHWORKER: the roads and the aprons byte for byte)
  function pavPack(g) {
    const s = g.boundingSphere, a = [], tr = [], pav = {};
    for (const k of Object.keys(g.attributes)) { const A = g.attributes[k]; a.push([k, A.itemSize, A.array]); tr.push(A.array.buffer); }
    for (const k of Object.keys(g.userData.pav || {})) { const v = g.userData.pav[k]; if (v === null || typeof v !== 'object') pav[k] = v; }
    const P = { a, idx: g.index.array, sphere: new Float64Array([s.center.x, s.center.y, s.center.z, s.radius]), pav };
    tr.push(P.idx.buffer, P.sphere.buffer);
    return { r: P, tr };
  }
  function pavUnpack(THREE, P) {
    const g = new THREE.BufferGeometry();
    for (const [k, n, arr] of P.a) g.setAttribute(k, new THREE.BufferAttribute(arr, n));
    g.setIndex(new THREE.BufferAttribute(P.idx, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(P.sphere[0], P.sphere[1], P.sphere[2]), P.sphere[3]);
    g.userData.pav = Object.assign({}, P.pav);
    return g;
  }

  // ---- A ROAD'S BORDER OVER THE DRAWN GROUND (WS-336, 16 Dec 2026) ----------------
  // The border (the shoulder and the fade, outside the edge) followed the TRUE ground at its vertices, but the ground that
  // is SEEN is the premises' patch: flat triangles on a 2 m lattice (render_premises PL.res[0], the diagonal (i + 1, j) -
  // (i, j + 1)). Where a flat verge meets a steep bank, a triangle spans the hollow corner and stands over the border: on
  // Jolene's hill roads the ground cut through the road's uphill side in steps, to 26 cm. So the border is raised onto
  // that lattice: never under it at a vertex, then at the samples between (the chord over a crest), the second by SIDE.cap at
  // most. The edge and the paved width do not move, and neither do the wheels' ground and the triangles' count. The lattice is
  // read at the true ground, over the patch's own (it is tucked and dropped from it): on the safe side, and no patch is
  // needed here, so the page and the house worker build the same bytes. Only over a premises' patch (o.sinkD0), and not
  // where the border crosses another pavement (o.liftAt < 1: the ground there is sunk). Where the border's own vertices show an
  // even slope (SIDE.flat: no bend over 3 cm, along or across, here or a station either way) the lattice cannot pass the lift: no
  // ground is read there, which is most of a road
  const SIDE = { grid: 2, over: 0.01, cap: 0.5, capAll: 1.0, flat: 0.03 };   // (capAll: the two passes together - a 45 deg bank on the 2 m lattice needs more than cap 0.5 (GATE PAVEMENT 1b, sidecap-2), the sea's 5-9 m climbs none of it)
  function sideOver(pos, U, V, nU, halfW, o) {
    const nV = V.length, R = SIDE.grid, M = new Map(), out = V.map(v => Math.abs(v) > halfW + 1e-6);
    const h = (i, j) => { const k = i > -16384 && i < 16384 && j > -16384 && j < 16384 ? (i + 16384) * 32768 + j + 16384 : -1 - (i * 1048576 + j);   // (a small integer key: 30 bits for 32 km either way at 2 m)
      let y = M.get(k); if (y === undefined) { if (o.latticeAt) y = o.latticeAt(i, j); if (y === undefined) y = o.heightAt(i * R, j * R); M.set(k, y); } return y; };   // (latticeAt: the same heights, where the house worker has just read them for the patch)
    // the last cell asked (a triangle's ten samples and its neighbour's fall in one or two cells): its corners kept, the far one only once asked
    let ci = NaN, cj = NaN, c00 = 0, c10 = 0, c01 = 0, c11 = NaN;
    const at = (x, z) => { const i = Math.floor(x / R), j = Math.floor(z / R), u = x / R - i, w = z / R - j;
      if (i !== ci || j !== cj) { ci = i; cj = j; c10 = h(i + 1, j); c01 = h(i, j + 1); c00 = NaN; c11 = NaN; }
      if (u + w <= 1) { if (c00 !== c00) c00 = h(i, j); return c00 * (1 - u - w) + c10 * u + c01 * w; }
      if (c11 !== c11) c11 = h(i + 1, j + 1); return c11 * (u + w - 1) + c10 * (1 - w) + c01 * (1 - u); };
    const Y = (i, j) => pos[(i * nV + j) * 3 + 1], S = i => i * nV * 4, e0 = out.indexOf(false), e1 = nV - 1 - e0;   // the edge rows: 0..e0 and e1..nV-1 are the border's
    const bent = new Uint8Array(nU * 2), bend = new Uint8Array(nU * 2);
    for (let i = 0; i < nU; i++) for (let side = 0; side < 2; side++) {
      const j0 = side ? e1 : 0, j1 = side ? nV - 1 : e0; let m = 0;   // (not the paved side's rows: the lift falls there)
      for (let j = j0; j <= j1 && m <= SIDE.flat; j++) {
        if (j > j0 && j < j1) { const t = (V[j] - V[j - 1]) / (V[j + 1] - V[j - 1]); m = Math.max(m, Math.abs(Y(i, j) - Y(i, j - 1) * (1 - t) - Y(i, j + 1) * t)); }
        if (i > 0 && i < nU - 1) { const a = U[S(i - 1)], b = U[S(i + 1)], t = (U[S(i)] - a) / (b - a || 1); m = Math.max(m, Math.abs(Y(i, j) - Y(i - 1, j) * (1 - t) - Y(i + 1, j) * t)); }
      }
      if (m > SIDE.flat) bend[i * 2 + side] = 1;
    }
    for (let i = 0; i < nU; i++) for (let side = 0; side < 2; side++) bent[i * 2 + side] = bend[i * 2 + side] || (i > 0 && bend[i * 2 - 2 + side]) || (i < nU - 1 && bend[i * 2 + 2 + side]) ? 1 : 0;
    const FREE = new Int8Array(nU * nV), free = k => { if (!FREE[k]) FREE[k] = out[k % nV] && !(o.liftAt && o.liftAt(pos[k * 3], pos[k * 3 + 2]) < 1) ? 1 : -1; return FREE[k] > 0 ? 1 : 0; };   // (asked only where something would rise)
    const got = new Float32Array(nU * nV);   // (the vertex pass's own lift: the two passes together stay within SIDE.capAll)
    for (let i = 0, k = 0; i < nU; i++) for (let j = 0; j < nV; j++, k++) {
      if (!out[j] || !bent[i * 2 + (j > e0 ? 1 : 0)]) continue;
      // (WS-369, A0 22 Dec: capped as the pass between the vertices is - SIDE.cap. Uncapped, the coast roads' outer rows over the sea
      // (the true ground the seabed, -5 m) climbed 5-9 m to the drawn shore: mk_r_graveyard 8.9 m, r5 6.6 m - 1,723 vertices over 0.5 m of 3.1 M)
      const y = Math.min(at(pos[k * 3], pos[k * 3 + 2]) + SIDE.over, pos[k * 3 + 1] + SIDE.cap);
      if (y > pos[k * 3 + 1] && free(k)) { got[k] = y - pos[k * 3 + 1]; pos[k * 3 + 1] = y; }
    }
    // between the vertices: each border triangle at its edges' quarters and its inside
    const up = new Float32Array(nU * nV), tri = (a, b, c) => {
      const ja = out[a % nV], jb = out[b % nV], jc = out[c % nV]; let fa = ja ? 1 : 0, fb = jb ? 1 : 0, fc = jc ? 1 : 0, asked = false;
      const xa = pos[a * 3], ya = pos[a * 3 + 1], za = pos[a * 3 + 2], xb = pos[b * 3], yb = pos[b * 3 + 1], zb = pos[b * 3 + 2], xc = pos[c * 3], yc = pos[c * 3 + 1], zc = pos[c * 3 + 2];   // (read once: the same values, ten samples)
      for (const W of SIDE_AT) {
        const w0 = W[0], w1 = W[1], w2 = W[2];
        let f = w0 * fa + w1 * fb + w2 * fc; if (f < 0.2) continue;   // (hard by the edge, which stays)
        const x = w0 * xa + w1 * xb + w2 * xc, z = w0 * za + w1 * zb + w2 * zc;
        const d = at(x, z) + SIDE.over - (w0 * ya + w1 * yb + w2 * yc); if (d <= 0) continue;
        if (!asked) { asked = true; fa = fa && free(a); fb = fb && free(b); fc = fc && free(c); f = w0 * fa + w1 * fb + w2 * fc; if (f < 0.2) continue; }
        const r = Math.min(SIDE.cap, d / f);
        if (fa && r > up[a]) up[a] = r; if (fb && r > up[b]) up[b] = r; if (fc && r > up[c]) up[c] = r;
      }
    };
    for (let i = 0; i < nU - 1; i++) for (let j = 0; j < nV - 1; j++) {
      if (!out[j] && !out[j + 1]) continue;
      { const sd = j >= e1 ? 1 : 0; if (!bent[i * 2 + sd] && !bent[i * 2 + 2 + sd]) continue; }
      const a = i * nV + j, b = a + nV; tri(a, b, a + 1); tri(a + 1, b, b + 1);
    }
    for (let k = 0; k < up.length; k++) if (up[k] > 0) pos[k * 3 + 1] += Math.min(up[k], SIDE.capAll - got[k]);
  }
  const SIDE_AT = [[0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [0.75, 0.25, 0], [0.25, 0.75, 0], [0, 0.75, 0.25], [0, 0.25, 0.75], [0.75, 0, 0.25], [0.25, 0, 0.75], [0.34, 0.33, 0.33]];

  // ---- the attributes: road --------------------------------------------------
  // A ribbon along a polyRoad (27_premises.js: arclength s, at(t) -> { p, tg, n }), u = arclength,
  // v across on n (the right-hand side), dEdge = w/2 - |v| (exact on the straights; a mitred corner
  // is what polyRoad's own normal gives). `toWorld` maps the premises frame to the world when the
  // road is authored in one; the tangent turns with it.
  function roadGeometry(THREE, o) {
    const road = o.road, w = o.w !== undefined ? o.w : road.w, cls = CLASSES.indexOf(o.cls || 'gravel'), seed = o.seed || 0;
    const shW = o.shoulderW !== undefined ? o.shoulderW : 3, lift = o.lift !== undefined ? o.lift : 0.06, step = o.step || 3, resV = o.resV || 1.5;
    const band = o.band !== undefined ? o.band : CLASS_DEF[CLASSES[cls]].band, fadeW = o.fadeW !== undefined ? o.fadeW : Math.min(R.fadeW, shW * 0.6);
    const halfW = w / 2, tlM = translucent(CLASSES[cls], 'road') && o.sinkD0 !== undefined && o.sinkD0 !== null ? SINK.tl : 0;   // (G2115: a grass road's margin)
    let V = rowsAcross(halfW, shW, band, fadeW, resV, o.sinkD0 !== undefined && o.sinkD0 !== null ? SINK.liftIn : 0);
    const L = road.length, nu = Math.max(1, Math.ceil(L / step));
    let S = []; for (let i = 0; i <= nu; i++) S.push(L * i / nu);
    for (const s of road.s) if (!S.some(x => Math.abs(x - s) < 1e-6)) S.push(s);   // the polyline's own nodes
    S.sort((a, b) => a - b);
    const tw = o.toWorld || ((x, z) => [x, z]);
    let refinedHeight = null;
    if (o.heightAt && o.sinkD0 !== undefined && o.sinkD0 !== null && o.refine) {   // G2115: the stations and the rows where the ground curves
      const H = memo2((s, v) => { const A = road.at(s), wp = tw(A.p[0] + A.n[0] * v, A.p[1] + A.n[1] * v); return o.heightAt(wp[0], wp[1]); }), Hv = (v, s) => H(s, v);
      S = refineAxis(S, V, H, (s, v) => Math.abs(v) <= halfW);
      if (REFINE.roadV) V = refineAxis(V, S, Hv, (v, s) => Math.abs(v) <= halfW);   // (a taxiway's grade meeting a runway's crosses it: 4 m rows on a 24 m road)
      if (o.reuseRefine !== undefined ? o.reuseRefine : REFINE.reuseHeight) refinedHeight = H;
    }
    const nV = V.length, nU = S.length, n = nU * nV;
    const pos = new Float32Array(n * 3), pav = new Float32Array(n * 4), pk = new Float32Array(n * 4), pt = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    let k = 0;
    for (let i = 0; i < nU; i++) {
      const A = road.at(S[i]);
      // the tangent in the world: through the frame's rotation (toWorld of two points)
      const p0 = tw(A.p[0], A.p[1]), p1 = tw(A.p[0] + A.tg[0], A.p[1] + A.tg[1]);
      const tx = p1[0] - p0[0], tz = p1[1] - p0[1], tl = Math.hypot(tx, tz) || 1;
      for (let j = 0; j < nV; j++, k++) {
        const v = V[j], lp = [A.p[0] + A.n[0] * v, A.p[1] + A.n[1] * v], wp = tw(lp[0], lp[1]);
        const y = (refinedHeight ? refinedHeight(S[i], v) : o.heightAt ? o.heightAt(wp[0], wp[1]) : 0) + liftOf(o, lift, halfW - Math.abs(v), wp[0], wp[1], tlM);
        pos[k * 3] = wp[0]; pos[k * 3 + 1] = y; pos[k * 3 + 2] = wp[1];
        pav[k * 4] = S[i]; pav[k * 4 + 1] = v; pav[k * 4 + 2] = halfW - Math.abs(v); pav[k * 4 + 3] = shW;
        pk[k * 4] = cls; pk[k * 4 + 1] = seed; pk[k * 4 + 2] = halfW; pk[k * 4 + 3] = L / 2;
        pt[k * 3] = tx / tl; pt[k * 3 + 1] = o.shoulderK ? o.shoulderK(wp[0], wp[1]) : 1; pt[k * 3 + 2] = tz / tl;
        uv[k * 2] = S[i]; uv[k * 2 + 1] = v;
      }
    }
    if (o.side !== false && o.heightAt && o.sinkD0 !== undefined && o.sinkD0 !== null) sideOver(pos, pav, V, nU, halfW, o);   // WS-336: the border over the drawn ground
    const idx = new (n > 65535 ? Uint32Array : Uint16Array)((nU - 1) * (nV - 1) * 6);
    let q = 0;
    for (let i = 0; i < nU - 1; i++) for (let j = 0; j < nV - 1; j++) {
      const a = i * nV + j, b = a + nV;
      idx[q++] = a; idx[q++] = b; idx[q++] = a + 1; idx[q++] = a + 1; idx[q++] = b; idx[q++] = b + 1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aPav', new THREE.BufferAttribute(pav, 4));
    g.setAttribute('aPavK', new THREE.BufferAttribute(pk, 4));
    g.setAttribute('aPavT', new THREE.BufferAttribute(pt, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeVertexNormals(); g.computeBoundingSphere();
    g.userData.pav = { kind: 'road', len: L, wid: w, shoulderW: shW, cls: CLASSES[cls], seed, rows: V.length, cols: S.length };
    return g;
  }

  // ---- the attributes: polygon --------------------------------------------------
  // A PAVED POLYGON (the port): an apron, a turnaround, a pad. A grid over the polygon's box plus the
  // band, every vertex carrying u/v in a frame turned by `yaw` (the lanes of a concrete apron run
  // with its long side), dEdge = the polygon's own signed distance (+ inside), the shoulder keep
  // 1; the alpha past the band is the mesh's own fade, so the grid's waste beyond it draws nothing.
  // `poly` is in the WORLD (the caller transforms a premises polygon first).
  const POLY_REACH = 6;   // m past the shoulder a polygon's grid is still built (AFB39, below)
  // (EASTPOINT, 15 Dec 2026) THE CELLS ROUND A STRIP, SPLIT ONE BY ONE. A grass polygon's 2 m grid is not refined (refineAxis puts a
  // row across the whole polygon: +33 k triangles for nv_meadow), and at East Point's over-run its drawn ground stood 51 mm off the
  // wheels': the side's 7-8 cm lift (G1001) fell to 0 over a whole 2 m cell, and the ground curves there (25-31 mm of chord alone).
  // o.local: boxes in the world [cx, cz, ax, az, halfL, halfW] (the axis a unit vector: plain numbers, the worker's message and key
  // carry them). A cell that touches one, and whose surface strays more than LOCAL.tol from its own law (the ground + the lift)
  // between its corners, is cut in four. A middle on a side whose other cell is whole stays ON that side's chord: no gap opens.
  // No box, or no cell over the bound: the arrays are the ones built before, byte for byte
  const LOCAL = { tol: 0.01 };
  function localSplit(o, X, Z, D, quad, sd, law, n) {
    const nx = X.length - 1, nz = Z.length - 1, tol = o.localTol > 0 ? o.localTol : LOCAL.tol, split = new Map(), verts = [], mid = new Map();
    const touches = (x, z, r) => o.local.some(b => { const dx = x - b[0], dz = z - b[1]; return Math.abs(dx * b[2] + dz * b[3]) <= b[4] + r && Math.abs(-dx * b[3] + dz * b[2]) <= b[5] + r; });
    const Y = new Map(), yAt = (i, j) => { const k = i * (nz + 1) + j; let y = Y.get(k); if (y === undefined) Y.set(k, y = law(X[i], Z[j], D[k])); return y; };
    const free = (x, z) => { const dE = sd(x, z); return { x, z, dE, y: law(x, z, dE) }; };
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const x0 = X[i], x1 = X[i + 1], z0 = Z[j], z1 = Z[j + 1], xm = (x0 + x1) / 2, zm = (z0 + z1) / 2;
      if (!quad(i, j) || !touches(xm, zm, Math.hypot(x1 - x0, z1 - z0) / 2)) continue;
      const a = yAt(i, j), b = yAt(i, j + 1), c = yAt(i + 1, j), d = yAt(i + 1, j + 1);   // the cell's triangles: (a, b, c), (b, d, c)
      const at = (fu, fv) => (fu + fv <= 1 ? a + fu * (c - a) + fv * (b - a) : d + (1 - fu) * (b - d) + (1 - fv) * (c - d));
      let e = 0;
      for (let p = 0; p <= 4 && e <= tol; p++) for (let r = 0; r <= 4; r++) { const x = x0 + (x1 - x0) * p / 4, z = z0 + (z1 - z0) * r / 4; e = Math.max(e, Math.abs(law(x, z, sd(x, z)) - at(p / 4, r / 4))); }
      if (e > tol) split.set(i * nz + j, null);
    }
    const whole = (i, j) => i >= 0 && j >= 0 && i < nx && j < nz && quad(i, j) && !split.has(i * nz + j);
    // a side's middle, one vertex for its two cells: side 0 runs along x from (i, j), side 1 along z
    const side = (i, j, s) => {
      const key = (i * (nz + 1) + j) * 2 + s; let p = mid.get(key); if (p) return p.k;
      const i1 = s ? i : i + 1, j1 = s ? j + 1 : j; p = free((X[i] + X[i1]) / 2, (Z[j] + Z[j1]) / 2);
      if (s ? whole(i - 1, j) || whole(i, j) : whole(i, j - 1) || whole(i, j)) { p.y = (yAt(i, j) + yAt(i1, j1)) / 2; p.dE = (D[i * (nz + 1) + j] + D[i1 * (nz + 1) + j1]) / 2; }
      p.k = n++; verts.push(p); mid.set(key, p); return p.k;
    };
    for (const key of split.keys()) { const i = Math.floor(key / nz), j = key % nz, m = free((X[i] + X[i + 1]) / 2, (Z[j] + Z[j + 1]) / 2);
      m.k = n++; verts.push(m); split.set(key, [side(i, j, 0), side(i, j + 1, 0), side(i, j, 1), side(i + 1, j, 1), m.k]); }
    return split.size ? { split, verts, n } : null;
  }
  function polyGeometry(THREE, o) {
    const cls = CLASSES.indexOf(o.cls || 'concrete'), seed = o.seed || 0, shW = o.shoulderW !== undefined ? o.shoulderW : 6;
    const lift = o.lift !== undefined ? o.lift : 0.08, res = o.res || 2;
    const poly = o.poly, yaw = o.yaw || 0, c = Math.cos(yaw), sn = Math.sin(yaw);
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const p of poly) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    x0 -= shW; z0 -= shW; x1 += shW; z1 += shW;
    let nx = Math.max(2, Math.ceil((x1 - x0) / res)), nz = Math.max(2, Math.ceil((z1 - z0) / res));
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, halfW = Math.max(x1 - x0, z1 - z0) / 2;
    const inP = (x, z) => { let inside = false; for (let i = 0, m = poly.length, j = m - 1; i < m; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside; } return inside; };
    const dSeg = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1e-9; const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)); return Math.hypot(x - (a[0] + dx * t), z - (a[1] + dz * t)); };
    const sd = (x, z) => { let d = Infinity; for (let i = 0; i < poly.length; i++) d = Math.min(d, dSeg(x, z, poly[i], poly[(i + 1) % poly.length])); return inP(x, z) ? d : -d; };
    let X = [], Z = []; for (let i = 0; i <= nx; i++) X.push(x0 + (x1 - x0) * i / nx); for (let j = 0; j <= nz; j++) Z.push(z0 + (z1 - z0) * j / nz);
    if (REFINE.poly && o.heightAt && o.sinkD0 !== undefined && o.sinkD0 !== null && o.refine) {   // G2115: the columns and rows where the ground curves
      const H = memo2((x, z) => o.heightAt(x, z)), Hz = (z, x) => H(x, z), inq = memo2((x, z) => inP(x, z));
      const tol = o.refine > 0 && o.refine !== true ? o.refine : REFINE.tol;   // (a caller's own tolerance: render_premises' grass polygons)
      X = refineAxis(X, Z, H, (x, z) => inq(x, z), tol); Z = refineAxis(Z, X, Hz, (z, x) => inq(x, z), tol);
      nx = X.length - 1; nz = Z.length - 1;
    }
    // (AFB39, 10 Dec 2026) THE GRID'S WASTE IS NOT BUILT. The grid lies over the polygon's whole box, refined: a long polygon
    // across the axes (Pacific's a54: 0.10 km2 of sand in a box of 1.08) paid 2.0 M triangles for the 0.2 M that can show, from
    // anywhere on the island (the aprons are merged), and 100 MB. A quad whose four corners all lie further out than POLY_REACH
    // past the shoulder is left out, with the vertices no quad keeps. Its every fragment has dE < -(shW + POLY_REACH), past the
    // fade's end (alpha 0 from dE = -shW) and past the widest side fade a slider can ask (10 m, chipped; shW is 7 m or more):
    // nothing that shows moves. A vertex that shows keeps its four quads, so its normal too; the order of what stays is the grid's
    const ng = (nx + 1) * (nz + 1), D = new Float64Array(ng), id = new Int32Array(ng).fill(-1), out = -(shW + POLY_REACH);
    for (let i = 0, g = 0; i <= nx; i++) for (let j = 0; j <= nz; j++, g++) D[g] = sd(X[i], Z[j]);
    const quad = (i, j) => { const a = i * (nz + 1) + j, b = a + nz + 1; return D[a] >= out || D[a + 1] >= out || D[b] >= out || D[b + 1] >= out; };
    let nq = 0;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) if (quad(i, j)) { const a = i * (nz + 1) + j, b = a + nz + 1; id[a] = id[a + 1] = id[b] = id[b + 1] = 0; nq++; }
    let n = 0; for (let g = 0; g < ng; g++) if (id[g] === 0) id[g] = n++;
    const LQ = o.local && o.local.length ? localSplit(o, X, Z, D, quad, sd, (x, z, dE) => (o.heightAt ? o.heightAt(x, z) : 0) + liftOf(o, lift, dE, x, z), n) : null;   // (EASTPOINT: the cells split round a strip)
    if (LQ) { n = LQ.n; nq += LQ.split.size * 3; }
    // LIFT-CUT: the vertices where the liftIn line crosses a kept cell's triangle sides (cells LQ split keep their own)
    const CUT = LIFTCUT.on && o.liftCut && lift > 0 && o.sinkD0 !== undefined && o.sinkD0 !== null ? { L: SINK.liftIn, at: new Map(), verts: [] } : null;
    if (CUT) {
      const L = CUT.L, xOf = g => X[Math.floor(g / (nz + 1))], zOf = g => Z[g % (nz + 1)];
      const side = (g0, g1) => { if ((D[g0] >= L) === (D[g1] >= L)) return; const key = g0 < g1 ? g0 * ng + g1 : g1 * ng + g0; if (CUT.at.has(key)) return;
        const ax = xOf(g0), az = zOf(g0), bx = xOf(g1), bz = zOf(g1); let lo = 0, hi = 1; const fa = D[g0] - L;
        for (let it = 0; it < 24; it++) { const m = (lo + hi) / 2, f = sd(ax + (bx - ax) * m, az + (bz - az) * m) - L; if ((f >= 0) === (fa >= 0)) lo = m; else hi = m; }
        const s = (lo + hi) / 2; if (s < 1e-4 || s > 1 - 1e-4) { CUT.at.set(key, -1 - (s < 0.5 ? g0 : g1)); return; }   // (on a corner: that corner)
        const p = { k: n++, x: ax + (bx - ax) * s, z: az + (bz - az) * s, dE: L }; CUT.at.set(key, p.k); CUT.verts.push(p); };
      const tri = (g0, g1, g2) => { const s0 = D[g0] >= L, s1 = D[g1] >= L, s2 = D[g2] >= L; if (s0 === s1 && s1 === s2) return 0; side(g0, g1); side(g1, g2); side(g2, g0); return 2; };
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { if (!quad(i, j) || (LQ && LQ.split.has(i * nz + j))) continue; const a = i * (nz + 1) + j, b = a + nz + 1;
        nq += (tri(a, a + 1, b) + tri(a + 1, b + 1, b)) / 2; }
    }
    const pos = new Float32Array(n * 3), pav = new Float32Array(n * 4), pk = new Float32Array(n * 4), pt = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    for (let i = 0, g = 0; i <= nx; i++) for (let j = 0; j <= nz; j++, g++) {
      const k = id[g]; if (k < 0) continue;
      const x = X[i], z = Z[j], dE = D[g];
      const y = (o.heightAt ? o.heightAt(x, z) : 0) + liftOf(o, lift, dE, x, z);
      const dx = x - cx, dz = z - cz, u = dx * c + dz * sn, v = -dx * sn + dz * c;
      pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
      pav[k * 4] = u + halfW; pav[k * 4 + 1] = v; pav[k * 4 + 2] = dE; pav[k * 4 + 3] = shW;
      pk[k * 4] = cls; pk[k * 4 + 1] = seed; pk[k * 4 + 2] = halfW; pk[k * 4 + 3] = halfW;
      pt[k * 3] = c; pt[k * 3 + 1] = 1; pt[k * 3 + 2] = sn;
      uv[k * 2] = u; uv[k * 2 + 1] = v;
    }
    if (LQ) for (const p of LQ.verts) {   // (the split cells' own vertices, the same attributes)
      const k = p.k, dx = p.x - cx, dz = p.z - cz, u = dx * c + dz * sn, v = -dx * sn + dz * c;
      pos[k * 3] = p.x; pos[k * 3 + 1] = p.y; pos[k * 3 + 2] = p.z;
      pav[k * 4] = u + halfW; pav[k * 4 + 1] = v; pav[k * 4 + 2] = p.dE; pav[k * 4 + 3] = shW;
      pk[k * 4] = cls; pk[k * 4 + 1] = seed; pk[k * 4 + 2] = halfW; pk[k * 4 + 3] = halfW;
      pt[k * 3] = c; pt[k * 3 + 1] = 1; pt[k * 3 + 2] = sn;
      uv[k * 2] = u; uv[k * 2 + 1] = v;
    }
    if (CUT) for (const p of CUT.verts) {   // (LIFT-CUT's vertices: on the liftIn line, the law's lift there - 0 - over heightAt)
      const k = p.k, dx = p.x - cx, dz = p.z - cz, u = dx * c + dz * sn, v = -dx * sn + dz * c;
      pos[k * 3] = p.x; pos[k * 3 + 1] = (o.heightAt ? o.heightAt(p.x, p.z) : 0) + liftOf(o, lift, p.dE, p.x, p.z); pos[k * 3 + 2] = p.z;
      pav[k * 4] = u + halfW; pav[k * 4 + 1] = v; pav[k * 4 + 2] = p.dE; pav[k * 4 + 3] = shW;
      pk[k * 4] = cls; pk[k * 4 + 1] = seed; pk[k * 4 + 2] = halfW; pk[k * 4 + 3] = halfW;
      pt[k * 3] = c; pt[k * 3 + 1] = 1; pt[k * 3 + 2] = sn;
      uv[k * 2] = u; uv[k * 2 + 1] = v;
    }
    const idx = new (n > 65535 ? Uint32Array : Uint16Array)(nq * 6);
    let q = 0;
    // LIFT-CUT: a triangle (grid ids g, vertex ids k, in its winding) cut along the liftIn line: the lone corner's triangle, then the other side's quad
    const ek = (g0, g1) => { const v = CUT.at.get(g0 < g1 ? g0 * ng + g1 : g1 * ng + g0); return v >= 0 ? v : id[-1 - v]; };
    const tri3 = (a, b, c3) => { idx[q++] = a; idx[q++] = b; idx[q++] = c3; };
    const triCut = (g0, g1, g2) => { const L = CUT.L, s0 = D[g0] >= L, s1 = D[g1] >= L, s2 = D[g2] >= L;
      if (s0 === s1 && s1 === s2) { tri3(id[g0], id[g1], id[g2]); return; }
      const [p, r, w] = s1 === s2 ? [g0, g1, g2] : s0 === s2 ? [g1, g2, g0] : [g2, g0, g1];   // p: the lone corner, the winding kept
      const e1 = ek(p, r), e2 = ek(w, p); tri3(id[p], e1, e2); tri3(e1, id[r], id[w]); tri3(e1, id[w], e2); };
    const cell = (A, A1, B, B1) => { idx[q++] = A; idx[q++] = A1; idx[q++] = B; idx[q++] = A1; idx[q++] = B1; idx[q++] = B; };
    // x then z is the left-handed order of the strip's u then v: wound the other way so the faces look up
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { if (!quad(i, j)) continue; const a = i * (nz + 1) + j, b = a + nz + 1, A = id[a], A1 = id[a + 1], B = id[b], B1 = id[b + 1];
      const S = LQ && LQ.split.get(i * nz + j);   // S: [the x side's middle at z0, at z1, the z side's at x0, at x1, the centre]
      if (S) { cell(A, S[2], S[0], S[4]); cell(S[2], A1, S[4], S[1]); cell(S[0], S[4], B, S[3]); cell(S[4], S[1], S[3], B1); } else if (CUT) { triCut(a, a + 1, b); triCut(a + 1, b + 1, b); } else cell(A, A1, B, B1); }
    if (q !== idx.length) throw new Error('polyGeometry: ' + q + ' indices for ' + idx.length);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aPav', new THREE.BufferAttribute(pav, 4));
    g.setAttribute('aPavK', new THREE.BufferAttribute(pk, 4));
    g.setAttribute('aPavT', new THREE.BufferAttribute(pt, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeVertexNormals(); g.computeBoundingSphere();
    g.userData.pav = { kind: 'poly', shoulderW: shW, cls: CLASSES[cls], seed, rows: nz + 1, cols: nx + 1, halfW, cx, cz };
    return g;
  }

  // ---- the field: the CPU twin -------------------------------------------------
  // field(strip).at(x, z) -> { u, v, dEdge } for a strip { len, wid, hdg, cx, cz } or a road
  // { road: polyRoad, w, toLocal? }. What the scatter reads (a tuft in the grass band, a stone in the
  // gravel band) and what the gate holds against the attributes.
  function field(o) {
    if (o.road) {
      const road = o.road, halfW = (o.w !== undefined ? o.w : road.w) / 2, tl = o.toLocal || ((x, z) => [x, z]);
      return { at: (x, z) => {
        const L = tl(x, z); let best = null;
        for (let i = 1; i < road.pts.length; i++) {
          const a = road.pts[i - 1], b = road.pts[i], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
          const t = Math.max(0, Math.min(1, ((L[0] - a[0]) * dx + (L[1] - a[1]) * dz) / l2));
          const px = a[0] + dx * t, pz = a[1] + dz * t, d = Math.hypot(L[0] - px, L[1] - pz);
          if (!best || d < best.d) { const ll = Math.sqrt(l2), n = [dz / ll, -dx / ll]; best = { d, u: road.s[i - 1] + t * ll, v: (L[0] - px) * n[0] + (L[1] - pz) * n[1] }; }
        }
        return { u: best.u, v: best.v, dEdge: halfW - Math.abs(best.v) };
      } };
    }
    const F = stripFrame(o);
    return { at: (x, z) => { const l = F.toLocal(x, z); return { u: l[0], v: l[1], dEdge: sdBox(l[0], l[1], F.halfL, F.halfW, o.len) }; }, frame: F };
  }

  // ---- the markings: recorded off sitePaintStrip -----------------------------
  // marksOf(R, paint) hands paint (sitePaintStrip) a METRIC recording context - RW = len, RH =
  // wid, so every fillRect lands in metres - and turns what it drew into rects [u0, u1, v0, v1,
  // kind] and segments [u0, v0, u1, v1, w, kind]. The paint's frame runs t from END 1 (u_paint = 0)
  // to end 0; the strip's u runs from end 0, so u = len - t. kind: 0 white, 1 yellow, 2 the mown
  // edge line (a grass strip's), skipped fills: globalAlpha < 1 (the mowing stripes).
  // Progressions - same size, same row, equal steps - collapse to a RULE [u0, uEnd, v0, v1, kind,
  // period, axis, span]: the box repeats every `period` along `axis` (0 = u, 1 = v), `span` long.
  const KIND = { '#e9e4d6': 0, '#d9d3c0': 0, '#efe9da': 0, '#e6c35c': 1, '#8e9a55': 2 };
  function recorder(len, wid) {
    const rects = [], segs = [], q = { globalAlpha: 1, fillStyle: '#fff', strokeStyle: '#fff', lineWidth: 1, _path: [] };
    const kindOf = c => (KIND[String(c).toLowerCase()] !== undefined ? KIND[String(c).toLowerCase()] : 0);
    q.clearRect = () => {}; q.fillRect = (x, y, w, h) => {
      if (q.globalAlpha < 0.999) return;
      // x: paint-t of the left edge; the strip's u = len - t; y: v + wid/2
      rects.push([len - (x + w), len - x, y - wid / 2, y + h - wid / 2, kindOf(q.fillStyle)]);
    };
    q.beginPath = () => { q._path = []; }; q.moveTo = (x, y) => { q._path.push([x, y]); }; q.lineTo = (x, y) => { q._path.push([x, y]); };
    q.stroke = () => { for (let i = 1; i < q._path.length; i++) { const a = q._path[i - 1], b = q._path[i]; segs.push([len - a[0], a[1] - wid / 2, len - b[0], b[1] - wid / 2, q.lineWidth, kindOf(q.strokeStyle)]); } };
    q.closePath = () => {}; q.fill = () => {}; q.save = () => {}; q.restore = () => {};
    return { q, rects, segs };
  }
  function collapse(rects) {
    // group by (du, dv, v0, v1, kind) -> a progression along u; by (du, dv, u0, u1, kind) -> along v
    const key = (r, axis) => axis === 0 ? [r[1] - r[0], r[3] - r[2], r[2], r[3], r[4]].map(x => +x.toFixed(3)).join('|') : [r[1] - r[0], r[3] - r[2], r[0], r[1], r[4]].map(x => +x.toFixed(3)).join('|');
    const out = [], used = new Set();
    for (const axis of [0, 1]) {
      const groups = new Map();
      rects.forEach((r, i) => { if (used.has(i)) return; const k = key(r, axis); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(i); });
      for (const ids of groups.values()) {
        if (ids.length < 3) continue;
        const at = i => rects[i][axis === 0 ? 0 : 2];
        ids.sort((a, b) => at(a) - at(b));
        const step = at(ids[1]) - at(ids[0]);
        if (step < 0.05 || ids.some((id, j) => j > 0 && Math.abs(at(id) - at(ids[j - 1]) - step) > 0.02)) continue;
        const r0 = rects[ids[0]], rN = rects[ids[ids.length - 1]];
        const span = axis === 0 ? r0[1] - r0[0] : r0[3] - r0[2];
        out.push(axis === 0 ? [r0[0], rN[1], r0[2], r0[3], r0[4], step, 0, span] : [r0[0], r0[1], r0[2], rN[3], r0[4], step, 1, span]);
        ids.forEach(i => used.add(i));
      }
    }
    rects.forEach((r, i) => { if (!used.has(i)) out.push([r[0], r[1], r[2], r[3], r[4], 0, 0, 0]); });
    return out;
  }
  function marksOf(Rw, paint) {
    const { q, rects, segs } = recorder(Rw.len, Rw.wid);
    paint(q, Rw, Rw.len, Rw.wid, true);
    return { rects: collapse(rects), segs, raw: rects.length, len: Rw.len, wid: Rw.wid };
  }
  // a road's paint by class: asphalt wears an edge line each side and, from 5.5 m wide, a centre
  // dash (3 m on, 9 m period); concrete the edge lines; the loose classes nothing
  // HOW MANY LANES A ROAD HAS (2026-09-23, the user: "have a dynamic number of lanes function of road
  // width"): a lane is `roadLane` metres - 3.5 by default (a rural highway's; 3.0 a town street, 3.7
  // an interstate). Under 5.2 m there is ONE lane whatever the class: a single track everyone shares,
  // which is why such a road wears one set of ruts and carries no centre line.
  function lanesOf(w, cls, laneW) {
    if (!(w > 0)) return 0;
    if (w < 5.2) return 1;
    if (cls !== 'asphalt' && cls !== 'concrete') return 2;                       // soft: two tracks, never painted
    return Math.max(2, Math.min(6, Math.round(w / Math.max(2.6, laneW || R.roadLane || 3.5))));
  }
  // A ROAD'S PAINT, BY ITS LANES (the American convention, which is Alaska's): the EDGE lines white
  // and solid; the line between the two DIRECTIONS yellow - dashed where you may overtake, a DOUBLE
  // solid once the carriageway is four lanes or more; the dividers between lanes going the SAME way
  // white and dashed. 3 m of line, 9 m of gap (the US standard). A soft road carries no paint at all,
  // and a single-lane road carries nothing but its edges.
  function roadMarks(len, w, cls, recipe) {
    const rects = [], paved = cls === 'asphalt' || cls === 'concrete';
    const n = lanesOf(w, cls, recipe && recipe.roadLane);
    if (!paved) return { rects, segs: [], raw: 0, len, wid: w, lanes: n };
    const EW = 0.06;
    for (const sg of [1, -1]) rects.push([2, len - 2, sg * (w / 2 - 0.35) - EW, sg * (w / 2 - 0.35) + EW, 0, 0, 0, 0]);
    if (n >= 2) {
      const left = Math.floor(n / 2), lw = w / n, vC = -w / 2 + left * lw;
      if (n >= 4) for (const o of [-0.1, 0.1]) rects.push([3, len - 3, vC + o - 0.05, vC + o + 0.05, 1, 0, 0, 0]);
      else rects.push([4, len - 4, vC - EW, vC + EW, 1, 12, 0, 3]);
      for (let i = 1; i < n; i++) { if (i === left) continue;
        const v = -w / 2 + i * lw; rects.push([4, len - 4, v - EW, v + EW, 0, 12, 0, 3]); }
    }
    return { rects, segs: [], raw: rects.length, len, wid: w, lanes: n };
  }

  // THE STANDS (2026-09-23, the user: "you may also further design a parking area for planes, with
  // clear ground markings"): a light-aircraft stand is a LEAD-IN LINE with a nose-stop bar across it -
  // the pilot tracks the line and stops with the nose wheel on the bar - painted yellow, `n` of them
  // `pitch` metres apart. Drawn in a paved POLYGON's own frame, whose u/v are centred on the polygon
  // and turned by its yaw, so the row runs along the apron's own axis.
  // `uMid` is the polygon's own centre in ITS u: polyGeometry writes aPav.x = u + halfW, so a mark
  // written about the middle of an apron must carry that offset or it lands off the mesh entirely
  // (the first six stands did, 2026-09-23). The strip's u starts at 0, so uMid is 0 there.
  function standMarks(o, uMid) {
    o = o || {};
    const n = Math.max(1, Math.min(24, (o.n | 0) || 6)), pitch = +o.pitch > 0 ? +o.pitch : 11;
    const lead = +o.lead > 0 ? +o.lead : 9, bar = +o.bar > 0 ? +o.bar : 2.6, w = 0.075;
    const mid = +uMid || 0;
    const v0 = -(n - 1) * pitch / 2 + (+o.vOff || 0), u0 = mid + (o.u0 === undefined ? -lead / 2 : +o.u0);
    const rects = [];
    for (let i = 0; i < n; i++) {
      const v = v0 + i * pitch;
      rects.push([u0, u0 + lead, v - w, v + w, 1, 0, 0, 0]);                                        // the lead-in line
      rects.push([u0 + lead - w * 2, u0 + lead + w * 2, v - bar / 2, v + bar / 2, 1, 0, 0, 0]);      // the nose stop
    }
    return { rects, segs: [], raw: rects.length, len: lead, wid: n * pitch, lanes: 0, stands: n };
  }

  // ---- the library: the sets a recipe names -> two arrays ---------------------
  // library(THREE, keys, done) builds uPavA (colour rgb + height a) and uPavN (normal xyz + rough a)
  // from PAVEMENT_TEX_SETS for exactly `keys`, in that order; returns { layerOf, metres, mean, ready }.
  // THE LAYERS ARE COOKED (G911, AS2): each set's two planes were packed OFFLINE by tools/ground_tex_prep.js, byte for
  // byte what this function's canvas loop packed in the page (GATE GROUNDLIB holds every key to it); GROUND_LIB
  // fetches and copies them. No Image, no canvas, no getImageData here any more. A set whose file FAILS takes its
  // mean colour (sRGB-encoded, the array is sRGB-typed) over a flat normal, and never stalls the library (G751).
  // `prev` (sharedLib's grow): the arrays being replaced lend the layers they already hold.
  function library(THREE, keys, done, prev) {
    const SETS = (typeof PAVEMENT_TEX_SETS !== 'undefined') ? PAVEMENT_TEX_SETS : null;
    const lib = { keys: keys.slice(), layerOf: {}, metres: {}, mean: {}, texA: null, texN: null, ready: false };
    keys.forEach((k, i) => { lib.layerOf[k] = i; const s = SETS && SETS[k]; lib.metres[k] = s ? s.metres : 2; lib.mean[k] = s && s.mean ? s.mean : [0.2, 0.2, 0.2]; });
    if (!SETS || typeof document === 'undefined' || typeof GROUND_LIB === 'undefined') { if (done) done(lib); return lib; }
    const px = (typeof GROUND_TEX !== 'undefined' && GROUND_TEX) ? GROUND_TEX.px : 512, N = keys.length;
    for (const k of keys) if (!SETS[k]) console.warn('pavement: no set ' + k);
    const lend = prev && prev.texA && prev.texN && prev.texA.image && prev.texN.image
      ? { urls: prev.keys.map(k => SETS[k] && SETS[k].layers), A: GROUND_LIB.planeOf(prev.texA), N: GROUND_LIB.planeOf(prev.texN) } : null;
    GROUND_LIB.pack(keys.map(k => SETS[k] ? { layers: SETS[k].layers, ktx: SETS[k].ktx, mean: lib.mean[k], label: k } : null), (data, dataN, failed) => {
      if (!data) { if (done) done(lib); return; }
      for (const k of failed) console.warn('pavement: ' + k + ' layers failed - its mean colour stands in');
      // THE COLOUR ARRAY IS sRGB-TYPED (2026-09-22): the GPU decodes before it filters, so a mip is the
      // mean of linear texels. Decoding in the shader after the fetch filtered in sRGB space, and a far
      // texel came out 17-29 % darker than the near ones on the dark, contrasty sets (Jensen). The
      // height in alpha rides along untouched (alpha is never transferred). AS3 (G917): the planes may arrive
      // as KTX2 (a compressed array, the file's mips averaged in linear light as this sRGB texture's own were);
      // GROUND_LIB.arrayTexture makes either kind with these same settings.
      // G662: anisotropy 16 - three clamps to the GPU's maximum; 8 blurred the grain at grazing angles (142931)
      const mk = (dd, srgb) => GROUND_LIB.arrayTexture(THREE, dd, N, { srgb, aniso: 16 });
      lib.texA = mk(data, true); lib.texN = mk(dataN, false); lib.ready = true;
      for (const m of MATS) if (m.userData.pavLib === lib) { m.uniforms.uPavA.value = lib.texA; m.uniforms.uPavN.value = lib.texN; m.uniforms.uPavOn.value = 1; applyOne(THREE, m); }
      if (done) done(lib);
    }, lend);
    return lib;
  }
  // THE SHARED LIBRARY (the game): one pair of arrays per page, built for the keys asked so far and
  // GROWN when a later caller (a road of a new class, a live edit) names a set it lacks - the new
  // arrays replace the old in every material standing (their layer indices re-resolved), the old
  // are disposed once the new have decoded. `sharedLib(THREE, keys)` returns the library at once
  // (ready or not: uPavOn gates the draw); `onReady` fires when the arrays are up.
  let SHARED = null;
  function sharedLib(THREE, keys, onReady) {
    const want = keys.filter(k => k);
    if (SHARED && want.every(k => SHARED.layerOf[k] !== undefined)) { if (onReady) { if (SHARED.ready) onReady(SHARED); else SHARED.waiters.push(onReady); } return SHARED; }
    const all = SHARED ? SHARED.keys.slice() : [];
    for (const k of want) if (all.indexOf(k) < 0) all.push(k);
    const old = SHARED;
    const lib = library(THREE, all, L => {
      for (const m of MATS) if (m.userData.pavLib === old || m.userData.pavLib === L) { m.userData.pavLib = L; m.uniforms.uPavA.value = L.texA; m.uniforms.uPavN.value = L.texN; m.uniforms.uPavOn.value = 1; applyOne(THREE, m); }
      if (TAB.mat && SHARED === L) { const U = TAB.mat.uniforms; U.uPavA.value = L.texA; U.uPavN.value = L.texN; U.uPavOn.value = 1; }   // G925: the one material
      if (old && old.texA && old !== L) { old.texA.dispose(); old.texN.dispose(); }
      for (const w of L.waiters || []) w(L); if (L.waiters) L.waiters.length = 0;   // (headless the library calls back at once, before `waiters`)
      GC_V++; if (onReady) onReady(L);
    }, old && old.ready ? old : null);   // G911: the old arrays lend the layers they hold (a grow fetches only the new sets)
    lib.waiters = lib.waiters || [];
    // until the new arrays decode, the materials keep the old ones (their layers still valid there)
    if (old && old.ready) { lib.texA = old.texA; lib.texN = old.texN; lib.readyOld = true; }
    SHARED = lib; GC_V++;
    if (lib.ready && TAB.mat) { const U = TAB.mat.uniforms; U.uPavA.value = lib.texA; U.uPavN.value = lib.texN; U.uPavOn.value = 1; }   // (headless: ready at once)
    return lib;
  }
  // the keys a class needs, in slot order (base, damage, shoulder, grass, tracks, moss, macro), deduplicated
  function keysFor(classes) {
    const out = [];
    for (const c of classes) for (const s of SLOTS.concat(['roadShoulder'])) { const k = CLASS_DEF[c][s]; if (k && out.indexOf(k) < 0) out.push(k); }
    return out;
  }

  // ---- the shader ------------------------------------------------------------
  const NMARK = 40, NSEG = 8, NKEEP = 4;
  // WS-812 part 1 (A0 28 Dec, the user's shimmer; Game's WS-794 list): THE EYE ORIGIN of an island-wide pavement mesh. Jolene's roads,
  // taxiways and aprons are ONE merged mesh each (G926), their vertices WORLD numbers that a dozen CPU passes read as such (the late
  // sides, ROAD-FAR-LOD, ROAD-CULL, the depth copy, the merges): a strip's own origin (WS-794) cannot serve it - one origin for 25 km
  // is no origin. Instead the mesh STANDS AT THE EYE: its position is the eye snapped to EYE.cell (512 m) plus a TAG of a quarter metre
  // (EYE.tag) on x and z, and the vertex chunk takes the mesh's own translation off `transformed` when it carries that tag. An f32 world
  // number less a quarter-metre-grid one is exact (its bits are finer than 2^-2 at 21 km: 2^-9), and the sum modelMatrix x transformed
  // gives the world number back to the bit (vPavW, the noise's, the keep boxes', unchanged); three builds modelView in f64, so near the
  // eye the projection is a small number's. ONE program (the table's: the tag is read, not keyed), no uniform (the mesh's own matrix, in
  // every pass - main, depth copy, mirror, shadow receive - the same in a picture by construction), no new geometry, the same draws. A
  // strip (WS-794: local vertices, a WHOLE-metre origin) and every untagged mesh never matches the tag: as before
  const EYE = { on: !(typeof location !== 'undefined' && /[?&]paveye=0(?:&|$)/.test(location.search || '')), cell: 512, tag: 0.25, set: new Set(), O: [NaN, NaN], snaps: 0, placed: 0, written: 0 };
  const EYE_GLSL = `
  { vec2 pvMt = modelMatrix[3].xz; if (abs(fract(pvMt.x) - 0.25) < 0.001 && abs(fract(pvMt.y) - 0.25) < 0.001) transformed.xz -= pvMt; }   // WS-812: an eye-origin mesh's own translation off`;
  const GLSL = {};
  GLSL.vertex = `
attribute vec4 aPav; attribute vec4 aPavK; attribute vec3 aPavT;
varying vec4 vPav; varying vec4 vPavK; varying vec3 vPavW; varying vec3 vPavV; varying vec3 vPavT; varying vec3 vPavNg; varying float vPavSh;`;
  GLSL.vertexBody = EYE_GLSL + `
  vPav = aPav; vPavK = aPavK; vPavSh = aPavT.y;
  vPavW = (modelMatrix * vec4(transformed, 1.0)).xyz;
  vPavV = (modelViewMatrix * vec4(transformed, 1.0)).xyz;   // WS-794: the eye's offset, off the f64-built modelView (a local mesh: exact)
  vPavT = normalize((modelMatrix * vec4(aPavT.x, 0.0, aPavT.z, 0.0)).xyz);
  vPavNg = normalize((modelMatrix * vec4(objectNormal, 0.0)).xyz);`;
  GLSL.common = `
precision highp sampler2DArray;
uniform highp sampler2DArray uPavA, uPavN;
uniform float uPavOn, uPavDbg, uPavWet, uPavHexC;
${CUTS_GLSL}
uniform vec4 uMicro, uMicro2, uMicro3, uLookS, uLookG, uSnow;
uniform vec4 uLayer, uLayer2, uTile, uTile2, uHex, uMacro, uLane, uLane2, uCrack, uPatch, uMoss, uStain, uWet, uMark, uPaint0, uPaint1, uRubber, uRubber2, uRut, uRut2, uRoad, uEdge, uEdge2, uDist, uSpec, uClass, uSoft, uSoft2;
uniform vec4 uGrade[8], uTint[8];
uniform vec4 uMean;
uniform int uMarkN, uSegN;
uniform vec4 uMarkR[${NMARK}], uMarkK[${NMARK}], uSeg[${NSEG}], uSegK[${NSEG}];
uniform vec4 uSide, uRoadEnd; uniform int uKeepN; uniform vec4 uKeepA[${NKEEP}], uKeepB[${NKEEP}];
varying vec4 vPav; varying vec4 vPavK; varying vec3 vPavW; varying vec3 vPavV; varying vec3 vPavT; varying vec3 vPavNg; varying float vPavSh;
vec4 gMicH; vec3 gMicDbg; float gPavR; vec3 gPavN; float gPavA; vec3 gPavDbg; float gPlain; float gRot; float gHexSoft;
struct Smp { vec4 c; vec4 n; };
float pvHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec2 pvHash2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
float pvNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(pvHash(i), pvHash(i + vec2(1.0, 0.0)), f.x), mix(pvHash(i + vec2(0.0, 1.0)), pvHash(i + vec2(1.0, 1.0)), f.x), f.y); }
float pvFbm(vec2 p) { return pvNoise(p) * 0.5 + pvNoise(p * 2.03 + 17.1) * 0.3 + pvNoise(p * 4.11 + 41.7) * 0.2; }
vec3 pvHueTurn(vec3 c, float k) { vec3 w = vec3(0.2126, 0.7152, 0.0722); float l = dot(c, w); vec3 warm = vec3(1.08, 0.98, 0.86), cool = vec3(0.9, 0.98, 1.12);
  return c * mix(vec3(1.0), k > 0.0 ? warm : cool, abs(k)); }
vec3 pvHw3(float ha, float wa, float hb, float wb, float hc, float wc, float depth) {
  float ma = max(max(ha + wa, hb + wb), hc + wc) - depth;
  vec3 b = max(vec3(ha + wa, hb + wb, hc + wc) - ma, 0.0); return b / (b.x + b.y + b.z); }
vec2 pvHw2(float ha, float wa, float hb, float wb, float depth) {
  float ma = max(ha + wa, hb + wb) - depth; vec2 b = max(vec2(ha + wa, hb + wb) - ma, 0.0); return b / (b.x + b.y); }
float pvLayerOf(int slot) { return slot == 0 ? uLayer.x : slot == 1 ? uLayer.y : slot == 2 ? uLayer.z : slot == 3 ? uLayer.w : slot == 4 ? uLayer2.x : slot == 5 ? uLayer2.y : uLayer2.z; }
float pvTileOf(int slot) { return slot == 0 ? uTile.x : slot == 1 ? uTile.y : slot == 2 ? uTile.z : slot == 3 ? uTile.w : slot == 4 ? uTile2.x : slot == 5 ? uTile2.y : uTile2.z; }
Smp pvFetch(float layer, vec2 uv, vec2 cs, int slot) {
  Smp o;
  vec4 c = texture(uPavA, vec3(uv, layer));
  o.c = c;                                                            // linear already: the array is sRGB-typed
  vec4 nr = texture(uPavN, vec3(uv, layer));
  // GL green points UP the image (toward row 0); v runs DOWN it: flip, then turn back by the tile's rotation
  vec2 t = vec2(nr.x * 2.0 - 1.0, -(nr.y * 2.0 - 1.0));
  t = vec2(cs.x * t.x + cs.y * t.y, -cs.y * t.x + cs.x * t.y);
  o.n = vec4(t, nr.z * 2.0 - 1.0, nr.a);
  vec4 g = uGrade[slot];
  o.c.rgb *= g.x * uTint[slot].rgb; float l = dot(o.c.rgb, vec3(0.2126, 0.7152, 0.0722)); o.c.rgb = mix(vec3(l), o.c.rgb, g.y);
  return o;
}
Smp pvTile(float layer, vec2 st, int slot) {
  if (uHex.y < 0.5 || gPlain > 0.999) return pvFetch(layer, st, vec2(1.0, 0.0), slot);
  vec2 sk = mat2(1.0, 0.0, -0.57735027, 1.15470054) * (st * uHex.z);
  vec2 base = floor(sk); vec3 t = vec3(fract(sk), 0.0); t.z = 1.0 - t.x - t.y;
  float s = step(0.0, -t.z), s2 = 2.0 * s - 1.0;
  vec3 w = vec3(-t.z * s2, s - t.y * s2, s - t.x * s2);
  vec2 v1 = base + vec2(s, s), v2 = base + vec2(s, 1.0 - s), v3 = base + vec2(1.0 - s, s);
  // EACH FETCH KEEPS ITS VERTEX ACROSS A TRIANGLE EDGE (B11-PAVEGRAIN G1030, landed here 2026-10-01 - the user: "1-pixel
  // lines ... colours feel scrambled ... they follow 3 directions and intersect forming triangles"). The three reads
  // were handed out by the triangle (v1 = the corner at base or base + 1): crossing the diagonal SWAPS v2 and v3,
  // crossing a cell edge moves all three, so a 2 x 2 quad astride an edge fed one texture() two different vertices'
  // coordinates - offsets 7.3 tiles apart - and its implicit derivative asked for the smallest mip (16x anisotropy
  // along a random axis): every triangle edge of the lattice drew a 1-2 px line of wrong-mip texels that crawled with
  // the camera. The lattice (edges (1,0), (0,1), (1,-1)) is three-coloured by (i - j) mod 3 - every triangle holds one
  // corner of each colour - so fetch k reads THE CORNER OF COLOUR k: across an edge the two shared corners stay in
  // their fetch and the third comes in at weight 0. Derivatives are the surface's again; a few selects. (Mikkelsen's
  // own answer passes the unrotated derivatives explicitly - explicit gradients on an array: an fxc internal error.) The rest
  // of B11's branch (claude/upbeat-hertz-3fa42a: the noises' and the relief's footprint fades) is not taken here.
  {
    float cb = base.x - base.y; cb -= 3.0 * floor((cb + 0.5) / 3.0);   // v1's colour, 0..2 (v2 is cb + s2, v3 cb - s2)
    float c2 = cb + s2; c2 -= 3.0 * floor((c2 + 0.5) / 3.0);
    vec3 cc = vec3(cb, c2, 3.0 - cb - c2);
    vec2 q0 = cc.x < 0.5 ? v1 : (cc.y < 0.5 ? v2 : v3), q1 = abs(cc.x - 1.0) < 0.5 ? v1 : (abs(cc.y - 1.0) < 0.5 ? v2 : v3), q2 = cc.x > 1.5 ? v1 : (cc.y > 1.5 ? v2 : v3);
    w = vec3(cc.x < 0.5 ? w.x : (cc.y < 0.5 ? w.y : w.z), abs(cc.x - 1.0) < 0.5 ? w.x : (abs(cc.y - 1.0) < 0.5 ? w.y : w.z), cc.x > 1.5 ? w.x : (cc.y > 1.5 ? w.y : w.z));
    v1 = q0; v2 = q1; v3 = q2;
  }
  vec2 r1 = pvHash2(v1), r2 = pvHash2(v2), r3 = pvHash2(v3);
  float a1 = (r1.x - 0.5) * 2.0 * gRot, a2 = (r2.x - 0.5) * 2.0 * gRot, a3 = (r3.x - 0.5) * 2.0 * gRot;
  mat2 R1 = mat2(cos(a1), sin(a1), -sin(a1), cos(a1)), R2 = mat2(cos(a2), sin(a2), -sin(a2), cos(a2)), R3 = mat2(cos(a3), sin(a3), -sin(a3), cos(a3));
  Smp s1, s2v, s3; s1.c = vec4(0.0); s1.n = vec4(0.0); s2v = s1; s3 = s1;
  // Mikkelsen's contrast ramp for every set - the weights sharpened and renormalised, no height
  // selection: a height blend picks the highest of the three samples and that favours the intact,
  // lighter aggregate over the pits, so the near composite ran 17-29 % brighter than the texture's
  // own mean (what the far tier is); the ramp has no such bias, and no cell border becomes a seam
  vec3 hw = pow(w, vec3(3.0)) / max(dot(pow(w, vec3(3.0)), vec3(1.0)), 1e-5);
  // HEX-CUT (the user, 20 Dec: '30 FPS comfortable at home'): a corner worth under uPavHexC of the mix (1 %) is not read - half the surface has
  // one. Taken off all three and the rest made whole again, so it leaves at 0 and no line is drawn where it does. 0 = the three, always
  hw = max(hw - uPavHexC, vec3(0.0)); hw /= max(hw.x + hw.y + hw.z, 1e-5);
  if (hw.x > 0.0) s1 = pvFetch(layer, R1 * st + r1 * 7.3, vec2(cos(a1), sin(a1)), slot);
  if (hw.y > 0.0) s2v = pvFetch(layer, R2 * st + r2 * 7.3, vec2(cos(a2), sin(a2)), slot);
  if (hw.z > 0.0) s3 = pvFetch(layer, R3 * st + r3 * 7.3, vec2(cos(a3), sin(a3)), slot);
  Smp o; o.c = s1.c * hw.x + s2v.c * hw.y + s3.c * hw.z; o.n = s1.n * hw.x + s2v.n * hw.y + s3.n * hw.z;
  // the far tier's plain fetch comes in over a band, not at one distance (G662: a hard step at 900 m swept
  // down the runway as the camera moved)
  if (gPlain > 0.001) { Smp pl = pvFetch(layer, st, vec2(1.0, 0.0), slot); o.c = mix(o.c, pl.c, gPlain); o.n = mix(o.n, pl.n, gPlain); }
  return o;
}
// THE OTHER PAVEMENTS' BOXES (G664): a strip's side does not lie over another strip's surface - exact per
// pixel (the per-vertex shoulder keep was 3 x 6 m coarse, and the game's strips never had it). A box is
// (centre x, z, the axis cos, sin) + (half length, half width); 0 inside, 1 two metres out
float pvKeep(vec2 p) {
  float k = 1.0;
  for (int i = 0; i < ${NKEEP}; i++) {
    if (i >= uKeepN) break;
    vec4 A = uKeepA[i], B = uKeepB[i]; vec2 d = p - A.xy;
    vec2 q = vec2(abs(d.x * A.z + d.y * A.w) - B.x, abs(-d.x * A.w + d.y * A.z) - B.y);
    float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
    k = min(k, smoothstep(0.3, 2.0, sd));
  }
  return k;
}
// how deep p lies inside the deepest keep box (metres, <= 0 outside): a road's or an apron's own surface fades out
// just inside a strip's box (G981), so the strip's surface is the one seen at a junction
float pvInside(vec2 p) {
  float din = -1e3;
  for (int i = 0; i < ${NKEEP}; i++) {
    if (i >= uKeepN) break;
    vec4 A = uKeepA[i], B = uKeepB[i]; vec2 d = p - A.xy;
    vec2 q = vec2(abs(d.x * A.z + d.y * A.w) - B.x, abs(-d.x * A.w + d.y * A.z) - B.y);
    din = max(din, -(length(max(q, 0.0)) + min(max(q.x, q.y), 0.0)));
  }
  return din;
}
// a slot's set at the pavement's (u, v): the paved slots turn a little (a brushed finish has a grain), the loose ones any way
Smp pvSet(int slot, vec2 uv) {
  float tile = max(pvTileOf(slot), 0.05);
  gRot = (slot == 0 || slot == 1 || slot == 5) ? uHex.w : (slot == 4 ? 0.0 : 1.5708);
  gHexSoft = uClass.x < 1.5 ? 1.0 : 3.0;                             // loose ground: a wide, soft cell blend
  return pvTile(pvLayerOf(slot), uv / tile, slot);
}
// a box's anti-aliased coverage at p, footprint fw
float pvBox(vec2 p, vec2 a, vec2 b, vec2 fw) {
  vec2 lo = smoothstep(a - fw, a + fw, p), hi = 1.0 - smoothstep(b - fw, b + fw, p);
  return lo.x * hi.x * lo.y * hi.y;
}
// the marks: the rects and rules -> (white, yellow, mown) coverage
vec3 pvMarks(vec2 p, vec2 fw) {
  vec3 m = vec3(0.0);
  for (int i = 0; i < uMarkN; i++) {
    vec4 Rr = uMarkR[i]; vec4 K = uMarkK[i];
    vec2 a = vec2(Rr.x, Rr.z), b = vec2(Rr.y, Rr.w), q = p;
    if (K.y > 0.0) {
      if (K.z < 0.5) { if (p.x < Rr.x - fw.x || p.x > Rr.y + fw.x) continue; q.x = Rr.x + mod(p.x - Rr.x, K.y); b.x = Rr.x + K.w; }
      else { if (p.y < Rr.z - fw.y || p.y > Rr.w + fw.y) continue; q.y = Rr.z + mod(p.y - Rr.z, K.y); b.y = Rr.z + K.w; }
    }
    float c = pvBox(q, a, b, fw);
    if (K.x < 0.5) m.x = max(m.x, c); else if (K.x < 1.5) m.y = max(m.y, c); else m.z = max(m.z, c);
  }
  for (int i = 0; i < uSegN; i++) {
    vec4 S = uSeg[i]; vec4 K = uSegK[i];
    vec2 a = S.xy, b = S.zw, ab = b - a; float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
    float d = distance(p, a + ab * t), hw = K.x * 0.5, f = max(fw.x, fw.y);
    float c = 1.0 - smoothstep(hw - f, hw + f, d);
    if (K.y < 0.5) m.x = max(m.x, c); else if (K.y < 1.5) m.y = max(m.y, c); else m.z = max(m.z, c);
  }
  return m;
}
// Voronoi edge distance (F2 - F1) at p, for the cracks
float pvVoro(vec2 p) {
  vec2 i = floor(p), f = fract(p); float f1 = 8.0, f2 = 8.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y)); vec2 o = pvHash2(i + g); vec2 r = g + o - f; float d = dot(r, r);
    if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
  }
  return sqrt(f2) - sqrt(f1);
}
// a rut pair across v at centre c: coverage (compaction) and the slope (d height / d v)
vec2 pvRuts(float v, float c, float halfTrack, float w, float depth) {
  float cov = 0.0, slope = 0.0;
  for (int k = 0; k < 2; k++) {
    float x = v - (c + (k == 0 ? -halfTrack : halfTrack));
    float g = exp(-x * x / (w * w));
    cov = max(cov, g); slope += depth * g * (2.0 * x / (w * w));
  }
  return vec2(cov, slope);
}
// THE RUTS WITH THEIR VARIATION (2026-09-22): each of the pair has its own width and depth along the
// track (a 3 m and a 5 m noise), a ragged edge (a half-metre noise on x), and the trough is flat-
// bottomed (a tyre, not a knife): returns (coverage, slope across, x from the nearer rut, its width)
vec4 pvRuts2(float u, float v, float c, float halfTrack, float w, float depth, float seed) {
  float cov = 0.0, slope = 0.0, xn = 9.0, wn = w;
  for (int k = 0; k < 2; k++) {
    float fk = float(k);
    float wk = w * (0.75 + 0.6 * pvNoise(vec2(u / 3.1 + fk * 7.0, seed + fk)));
    float dk = depth * (0.6 + 0.8 * pvNoise(vec2(u / 5.3 + fk * 3.0, seed + 2.0 + fk)));
    float x = v - (c + (k == 0 ? -halfTrack : halfTrack)) + 0.12 * wk * (pvNoise(vec2(u / 0.45 + fk * 11.0, seed + 5.0)) - 0.5);
    float q = x / wk;
    float g = exp(-pow(q * q, 1.6));                                  // flat-bottomed, steep-sided
    float ridge = exp(-pow((abs(q) - 1.5) / 0.45, 2.0)) * 0.35;         // the displaced ground beside it
    cov = max(cov, g); slope += dk * (g * 3.2 * q * q * q / wk * sign(q) - ridge * 2.0 * (abs(q) - 1.5) / (0.45 * wk) * sign(q) * 0.3);
    if (abs(x) < abs(xn)) { xn = x; wn = wk; }
  }
  return vec4(cov, slope, xn, wn);
}
// A TYRE'S IMPRINT: lugs along the track in three staggered columns across it, a lug missing now and
// then, pressed into the surface. x is the across offset from the rut's centre, w the rut's half
// width; the footprint rule keeps it from shimmering at a distance (the lug pitch is 16 cm)
float pvTread(float u, float x, float w, float seed) {
  float period = 0.16;
  float xs = (x / max(w, 0.05) + 1.0) * 1.5;                          // 0..3 across the rut
  float col = floor(xs), xc = fract(xs);
  float su = u / period + col * 0.5;
  float lug = floor(su), f = fract(su);
  float on = step(0.22, pvHash(vec2(lug, col + seed)));
  float blockU = smoothstep(0.12, 0.28, f) * (1.0 - smoothstep(0.66, 0.84, f));
  float blockX = smoothstep(0.1, 0.3, xc) * (1.0 - smoothstep(0.7, 0.9, xc));
  float inside = 1.0 - smoothstep(0.75, 1.05, abs(x) / max(w, 0.05));
  return blockU * blockX * on * inside;
}
// THE FLEET THAT WEARS A SOFT STRIP (DIRT-STRIP, 2026-11-09): per aeroplane (half-track m, tyre half-width m, 1 = a nose
// wheel / 0 = a tail wheel) - the validated builds' own axle nodes (the Cub 0.89, the Jodel 0.98, the Cessna 1.27); the
// mean half-track the lanes are worn at is the passes' mix of them (0.3 / 0.2 / 0.5)
const vec3 PV_FLEET0 = vec3(0.89, 0.10, 0.0);
const vec3 PV_FLEET1 = vec3(0.98, 0.09, 0.0);
const vec3 PV_FLEET2 = vec3(1.27, 0.085, 1.0);
const float PV_FLEET_MEAN = 1.098;
// WS-113 THE RUT BAND (rutLaw's twin): x the squeeze across, y the dilation each side, z the band's half-width drawn
vec3 pvRutLaw(float halfW) {
  float sig = 0.35 + 0.05 * halfW, base = PV_FLEET_MEAN + sig;
  if (uTile2.w <= 0.0) return vec3(1.0, 0.0, base);
  float hb = min(uTile2.w * 0.5, halfW);
  return vec3(hb < base ? base / max(hb, 0.05) : 1.0, max(hb - base, 0.0), hb);
}
const float PV_MICRO_NRM = 1.5;   // (DIRT-STRIP) a bumpy strip's slope drawn per pixel, x this, on top of the rows' own
// ONE TYRE'S TRACK across x (from its centre), half-width w: the rut's own law at a tyre's size - a flat-bottomed trough
// and the ground it pushed up beside it; returns (coverage, slope across) as pvRuts2 does for each of its pair
vec2 pvTyre(float x, float w) {
  float q = x / w;
  float g = exp(-pow(q * q, 1.6));
  float rq = (abs(q) - 1.5) / 0.45, ridge = exp(-rq * rq) * 0.35;   // (a square, not pow(): pow of a negative base is undefined)
  return vec2(g, g * 3.2 * q * q * q / w * sign(q) - ridge * 2.0 * (abs(q) - 1.5) / (0.45 * w) * sign(q) * 0.3);
}
// THE PUDDLES' POTHOLES (DIRT-STRIP, 2026-11-09): 26b_strip_micro.js hole() and puddleAt, line for line - the same integer
// hash (uint arithmetic wraps as Math.imul does, the top 24 bits / 2^24 are exact in float32), the same cells (6 m along,
// two candidates a cell), the same placement (two in three in a wheel lane), the same cosine bowl and flat water.
// uMicro: x the field's seed, y the hole probability (float32, as the field's), z the hole depth (m), w puddles x the
// grade's own (0 on a strip steeper than 3 %). (u, v) the FIELD's frame: v = -the ribbon's (pavement N = -the field's n).
// -> (water depth m, the damp ring 0..1)
float pmH(int x, int y, int s) {
  uint h = (uint(x) * 0x27d4eb2du) ^ (uint(y) * 0x165667b1u) ^ (uint(s) * 0x2f6b4c13u);
  h = (h ^ (h >> 15u)) * 0x2c1b3c6du;
  h = (h ^ (h >> 12u)) * 0x297a2d39u;
  h = h ^ (h >> 15u);
  return float(h >> 8u) / 16777216.0;
}
// a value noise in [-1, 1] on the hash (26b vnoise)
float pmNoise(vec2 p, int s) {
  vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f);
  int ix = int(i.x), iy = int(i.y);
  float a = pmH(ix, iy, s), b = pmH(ix + 1, iy, s), c = pmH(ix, iy + 1, s), d = pmH(ix + 1, iy + 1, s);
  return 2.0 * ((a + (b - a) * f.x) + ((c + (d - c) * f.x) - (a + (b - a) * f.x)) * f.y) - 1.0;
}
// a hazard j (26b HZ): (u, v, R, h signed), R 0 when it does not fit. uMicro2: x the 1 m octave's amplitude, y the
// hazards, z their size (m), w 1 + the swell (m) on a bumpy strip (0 on a flat one)
vec4 pvHazard(int j, float halfW, float len, int sd) {
  float R = 1.5 + 1.5 * pmH(j, 0, sd + 32);
  float room = halfW - 0.5 - 0.3 - 2.0 * R;
  if (room < 0.0) R = (halfW - 0.8) / 2.0;
  if (R < 0.6) return vec4(0.0);
  float aH = 1.0 + 0.6 * pmH(j, 0, sd + 37);
  float hu = max(4.0 + aH * R, min(len - 4.0 - aH * R, len * (0.05 + 0.9 * (float(j) + 0.2 + 0.6 * pmH(j, 0, sd + 31)) / uMicro2.y)));
  float hv = (pmH(j, 0, sd + 35) < 0.5 ? -1.0 : 1.0) * (0.3 + R + max(0.0, room) * pmH(j, 0, sd + 36));
  float hh = uMicro2.z * (0.7 + 0.3 * pmH(j, 0, sd + 34)) * (pmH(j, 0, sd + 33) < 0.6 ? 1.0 : -1.0);
  return vec4(hu, hv, R, hh);
}
// the holes and the hazards at (u, v), the field's frame: (the holes' deepest bowl m, the water m, the damp ring 0..1,
// the hazards' height m signed)
vec4 pvHoles(float u, float v, float halfW, float len, float fill) {
  int sd = int(uMicro.x + 0.5);
  float sig = 0.35 + 0.05 * halfW, bowl = 0.0, d = 0.0, ring = 0.0, hz = 0.0;
  if (uMicro.y > 0.0) {
    int ic = int(floor(u / 6.0));
    for (int a = 0; a < 4; a++) {
      if (a == 3) break;
      int i = ic - 1 + a;
      for (int m = 0; m < 2; m++) {
        if (pmH(i, m, sd + 11) >= uMicro.y) continue;
        float R = 0.5 + 0.6 * pmH(i, m, sd + 12), hu = (float(i) + 0.15 + 0.7 * pmH(i, m, sd + 13)) * 6.0;
        // THE SHAPE (26b hole, holeRho): stretched along a turned axis, the outline pushed in by a noise
        float ea = 1.0 + 1.2 * pmH(i, m, sd + 18), th = (pmH(i, m, sd + 19) - 0.5) * 1.05, cth = cos(th), sth = sin(th);
        float eV = R * sqrt(ea * ea * sth * sth + cth * cth), eU = R * sqrt(ea * ea * cth * cth + sth * sth);
        float lim = halfW - 2.5 - eV;
        if (lim <= 0.0 || hu < 4.0 + eU || hu > len - 4.0 - eU) continue;
        float hv = pmH(i, m, sd + 14) < 0.667 ? (pmH(i, m, sd + 15) < 0.5 ? -1.0 : 1.0) * 1.098 + (pmH(i, m, sd + 16) - 0.5) * 2.0 * sig : (pmH(i, m, sd + 16) - 0.5) * 2.0 * lim;
        hv = clamp(hv, -lim, lim);
        float D = uMicro.z * (0.5 + 0.5 * pmH(i, m, sd + 17));
        vec2 dd = vec2(u - hu, v - hv);
        if (abs(dd.x) > eU + 1.1 || abs(dd.y) > eV + 1.1) continue;
        vec2 xy = vec2(dd.x * cth + dd.y * sth, -dd.x * sth + dd.y * cth);
        float r = length(vec2(xy.x / ea, xy.y)) * (1.0 + 0.32 * (0.5 + 0.5 * pmNoise(dd / R * 1.7 + vec2(float(i) * 7.3, float(m) * 3.1), sd + 21)));   // (rho x R)
        if (r < R) { float b = D * 0.5 * (1.0 + cos(3.14159265 * r / R)); bowl = max(bowl, b); d = max(d, b - (1.0 - fill) * D); }
        // the damp ring: the shore's wet soil, a hand's width to a stride past the water's edge (the water's radius off the bowl)
        float rw = R / 3.14159265 * acos(clamp(1.0 - 2.0 * fill, -1.0, 1.0));
        if (fill > 0.0) ring = max(ring, 1.0 - smoothstep(rw, rw + 0.12 + 0.3 * R * fill, r));
      }
    }
  }
  for (int j = 0; j < 4; j++) {
    if (float(j) >= uMicro2.y) break;
    vec4 H = pvHazard(j, halfW, len, sd);
    if (H.z <= 0.0) continue;
    vec2 dh = vec2(u - H.x, v - H.y);
    float r = length(vec2(dh.x / (1.0 + 0.6 * pmH(j, 0, sd + 37)), dh.y)) * (1.0 + 0.25 * (0.5 + 0.5 * pmNoise(dh / H.z * 1.4 + vec2(float(j) * 5.7, 11.0), sd + 38)));   // (THE SHAPE)
    if (r < H.z) { float b = H.w * 0.5 * (1.0 + cos(3.14159265 * r / H.z)); hz += b; if (H.w < 0.0) d = max(d, -b - (1.0 - fill) * -H.w); }
    if (H.w < 0.0 && fill > 0.0) { float rw = H.z / 3.14159265 * acos(clamp(1.0 - 2.0 * fill, -1.0, 1.0)); ring = max(ring, 1.0 - smoothstep(rw, rw + 0.15 + 0.3 * H.z * fill, r)); }
  }
  return vec4(bowl, d, ring, hz);
}
// THE RELIEF the eye reads (26b reliefUV): the roughness's octaves, minus the holes, plus the hazards, with their tapers
float pvRelief(float u, float v, float halfW, float len, vec4 holes) {
  if (u <= 0.0 || u >= len || abs(v) >= halfW) return 0.0;
  int sd = int(uMicro.x + 0.5);
  float eT = smoothstep(0.0, 4.0, u) * smoothstep(0.0, 4.0, len - u), dT = smoothstep(0.5, 2.5, halfW - abs(v)), r = 0.0;
  if (dT > 0.0) {
    for (int a = 0; a < 2; a++) for (int b = 0; b < 4; b++) {
      if (b == 3) break;
      int k = a * 3 + b; float lam = 32.0 / exp2(float(k));
      r += uMicro2.x * sqrt(lam) * pmNoise(vec2(u, v) / lam, sd + 101 + k);
    }
    float swA = uMicro2.w - 1.0;                                          // the swell (26b): 25 m and 12 m rolls
    if (swA > 0.0) r += swA * (0.7 * pmNoise(vec2(u, v) / 25.0, sd + 201) + 0.3 * pmNoise(vec2(u, v) / 12.0, sd + 202));
    if (uMicro3.y > 0.0) r += uMicro3.y * (0.65 * pmNoise(vec2(u, v) / 3.5, sd + 301) + 0.35 * pmNoise(vec2(u, v) / 1.8, sd + 302));   // the lumps (26b lumpsAt)
    r = dT * (r - holes.x);
  }
  return (r + smoothstep(0.0, 0.5, halfW - abs(v)) * holes.w) * eT;
}
// two neighbouring octaves of pvRelief's roughness (k0: 32 / 2^k0 m and its half), untapered - the shape's curvature
// and slope off its four neighbours (the map's THE SHAPE, READ)
float pvBand(vec2 q, int k0, int sd) {
  float r = 0.0;
  for (int b = 0; b < 2; b++) { int k = k0 + b; float lam = 32.0 / exp2(float(k)); r += uMicro2.x * sqrt(lam) * pmNoise(q / lam, sd + 101 + k); }
  if (uMicro3.y > 0.0) r += k0 == 4 ? uMicro3.y * 0.35 * pmNoise(q / 1.8, sd + 302) : uMicro3.y * 0.65 * pmNoise(q / 3.5, sd + 301);   // the lumps
  return r;
}
// THE WAYS (26b WAYS / waysAt, line for line; uMicro3 x the ruts m, z cart + 2 path): (dh m - the troughs down, the berms
// up; the deepest trough's share 0..1; its way: 0 the vehicles, 1 a cart's wheel, 1.5 its horse, 2 the path, -1 none; the
// point's place across that trough / its half-width). (u, v) the field's frame
vec4 pvWays(float u, float v, float halfW, int sd) {
  float rutsD = uMicro3.x;
  if (rutsD <= 0.0) return vec4(0.0, 0.0, -1.0, 9.0);
  float room = max(0.0, halfW - 2.5 - 0.9 - 0.4);
  float vc = (pmH(0, 0, sd + 401) - 0.5) * 2.0 * room * 0.35;
  int fl = int(uMicro3.z + 0.5);
  float cc = vc + (pmH(1, 1, sd + 401) - 0.5) * 0.4;
  float side = pmH(2, 1, sd + 401) < 0.5 ? -1.0 : 1.0, pv = max(0.0, halfW - 2.5 - 0.3 - 0.8 * pmH(2, 2, sd + 401));
  float dMax = 0.0, tMax = 0.0, bm = 0.0, kind = -1.0, xq = 9.0;
  for (int i = 0; i < 4; i++) {
    vec4 W = vec4(0.0); float c0 = 0.0, a1 = 0.0, a2 = 0.0; int key = 0;
    if (i == 0) { W = vec4(0.78 + 0.10 * pmH(0, 1, sd + 401), 0.15, rutsD, 0.35); c0 = vc; a1 = 0.30; a2 = 0.08; key = 0; }
    else if (i == 1) { if ((fl & 1) == 0) continue; W = vec4(0.68, 0.10, 0.35 * rutsD, 0.25); c0 = cc; a1 = 0.25; a2 = 0.06; key = 1; }
    else if (i == 2) { if ((fl & 1) == 0) continue; W = vec4(0.0, 0.18, 0.22 * rutsD, 0.0); c0 = cc; a1 = 0.25; a2 = 0.06; key = 1; }
    else { if ((fl & 2) == 0) continue; W = vec4(0.0, 0.17, 0.35 * rutsD, 0.2); c0 = side * pv; a1 = 0.30; a2 = 0.10; key = 2; }
    float c = c0 + a1 * pmNoise(vec2(u / 60.0, float(key)), sd + 411) + a2 * pmNoise(vec2(u / 15.0, float(key)), sd + 421);
    float dep = W.z * (0.75 + 0.25 * pmNoise(vec2(u / 9.0, float(key + 3)), sd + 431));
    for (int s = -1; s <= 1; s += 2) {
      if (W.x <= 0.0 && s < 0) continue;
      float x = v - c - float(s) * W.x + 0.03 * pmNoise(vec2(u / 0.7, float(key * 2 + s)), sd + 441), q = x / W.y, t = exp(-q * q * q * q);
      float bq = (abs(x) - 1.7 * W.y - 0.06) / (0.6 * W.y + 0.05);
      if (dep * t > dMax) { dMax = dep * t; kind = float(key) + (i == 2 ? 0.5 : 0.0); xq = q; }
      tMax = max(tMax, t);
      bm += W.w * dep * exp(-bq * bq);
    }
  }
  return vec4(-dMax + bm * (1.0 - tMax), tMax, kind, xq);
}
// THE ROCKS (26b rockIn, line for line; uMicro3.w the stones' chance): a stone in the point's own cell - (its offset from
// the stone / R, the field's frame; R m (0: none); the stone's hash)
vec4 pvRockIn(float u, float v, float halfW, bool big, int sd) {
  float M = big ? 1.2 : 0.3; int sk = sd + (big ? 501 : 511);
  int i = int(floor(u / M)), j = int(floor(v / M));
  float vC = (float(j) + 0.5) * M, edge = smoothstep(0.3, 0.9, abs(vC) / halfW);
  float p = big ? uMicro3.w * edge * edge : min(0.6, 0.1 + 0.9 * uMicro3.w) * (0.6 + 0.4 * edge);
  if (pmH(i, j, sk) >= p) return vec4(9.0, 9.0, 0.0, 0.0);
  float a = pmH(i, j, sk + 1), b = pmH(i, j, sk + 2), e = pmH(i, j, sk + 3);
  float R = big ? 0.07 + 0.2 * e * e : 0.015 + 0.05 * e * e;   // (pebbles 3-13 cm across: the user 12 Nov, the 9 Nov picture)
  vec2 C = vec2((float(i) + 0.25 + 0.5 * a) * M, (float(j) + 0.25 + 0.5 * b) * M);
  return vec4((vec2(u, v) - C) / R, R, pmH(i, j, sk + 4));
}`;
  // THE CHAIN, spliced after map_fragment. Inputs: vPav (u, v, dEdge, shoulderW), vPavK (class, seed, halfW, halfL).
  GLSL.map = `
  {
    float u = vPav.x, v = vPav.y, dE = vPav.z, shW = vPav.w;
    // THE SEED IS SNAPPED (G1046, the user's TEST 11): vPavK is constant per mesh, but a perspective-correct
    // varying is NOT returned bit-exact (a / w interpolated, then times w: an ulp or two off, varying with the view).
    // The slab hashes (pvHash = fract(sin(dot(p, (127.1, 311.7))) * 43758.5)) turn that ulp into a new random
    // number PER PIXEL: slab lengths, joints and slab tones flipped from pixel to pixel and crawled as the camera
    // moved - the runway's flicker. pavSeed is k / 37 (render_world, render_premises), so the snap is exact.
    float cls = floor(vPavK.x + 0.5), seed = floor(vPavK.y * 37.0 + 0.5) / 37.0, halfW = vPavK.z, halfL = vPavK.w;
    vec2 P = vec2(u, v);
    gMicH = vec4(0.0);                                                  // (DIRT-STRIP) a flat strip has no holes
    gMicDbg = vec3(0.0);
    vec2 uvS = P + vec2(seed * 37.0, seed * 91.0);
    vec2 pdx = dFdx(P), pdy = dFdy(P);                              // one pair of derivatives for both footprints (G1047)
    vec2 fw = abs(pdx) + abs(pdy) + 1e-5;                              // = fwidth(P)
    float fwm = max(fw.x, fw.y);
    // THE FOOTPRINT PER AXIS (G1047): a line of constant v (a longitudinal joint) is crossed by v alone, so its
    // anti-alias width is v's footprint - the length of v's screen gradient - not the larger of the two: looking
    // down a runway u's footprint is metres, v's centimetres, and max() smeared every longitudinal joint by u's
    vec2 fwA = sqrt(pdx * pdx + pdy * pdy) + 1e-5;
    float dist = length(vPavV);   // WS-794 (was distance(vPavW, cameraPosition): two ~20 km f32 numbers at a far strip)
    float detail = 1.0 - smoothstep(uDist.x, uDist.y, dist);
    float nrmK = uSpec.y * (1.0 - smoothstep(uDist.z, uDist.w, dist));
    gPlain = smoothstep(uDist.y * 0.8, uDist.y * 1.1, dist);
    bool sideFade = uSide.x > 0.5;
    bool paved = cls < 1.5, concrete = cls < 0.5, grassy = cls > 4.5 && cls < 5.5, road = uClass.w > 0.5, isPoly = uClass.w > 1.5;
    // WS-113 THE BARE SIDES: a soft or grass strip's drawn edge pulled in to the rut band + uLayer2.w - 1 each side (drawing only;
    // dEb is the edge the torn side, the grass trail's side and the snow wash read). uLayer2.w 0: dEb is dE, as before
    float dEb = dE;
    if (uLayer2.w > 0.0 && !road && !paved) dEb = min(dE, pvRutLaw(halfW).z + uLayer2.w - 1.0 - abs(v));
    // PAVE-EXIT's two cuts (CUTS_DEF above): no change of the picture by construction, each place says why its answer is known.
    // PV_LEAN: work whose result is thrown away is not done.
    // PV_EXIT: a grass strip draws only its worn trail (the end of this chain); the rest of its width - three pixels in four on a 42 m
    // strip - left at alpha 0 after the whole chain, the lighting and the blend. Here the trail's own rule is BOUNDED from what is
    // cheap: rut 1 (its most), the lanes' density at its highest for this |v| (+-0.2 m of ragged edge, x 1.15 of grain), the run-
    // together lanes at their most, the noises that are left out at the end of their range that draws MOST. If even so soil and track are
    // 0, the alpha is 0 and the pixel is dropped. The strip writes no depth, so nothing behind it is uncovered
    bool out0 = false;
#if PV_EXIT_IN
    // FOUR PIXELS LEAVE TOGETHER: the card shades in quads of 2 x 2, and a pixel that stays takes its texture level and its fwidth from its
    // neighbours - beside one that left early they are garbage (16 Dec: 6-7 pixels of 3.7 M off by up to 0.05 at w15, at the trail's edge and
    // the triangles' edges). So the bound must hold with room for its own change across the quad: most + 1.5 fwidth(most), taken outside every
    // branch - then a quad with one pixel gone holds only pixels whose alpha is 0. That needs a bound SMOOTH across a quad: a noise finer than
    // the pixel stands at the end of its range that draws most
    float most = 9.0;
    if (PV_EXIT && uPavDbg < 0.5 && grassy && !road && uMacro.w >= 1.0 && uRoad.x > 0.5) {
      vec3 RL0 = pvRutLaw(halfW); float a0 = abs(v), mg0 = exp(-v * v / 3.2);
      if (a0 * RL0.x - RL0.y - (PV_FLEET_MEAN + uLookG.x) - 1.15 - 0.8 * mg0 > uLookG.y + 0.001) {   // the drawn tundra ends before here
        float sg0 = 0.35 + 0.05 * halfW, la = max((a0 - 0.2) * RL0.x - PV_FLEET_MEAN - RL0.y, 0.0) / sg0, lb = max(a0 * RL0.x - RL0.y, 0.0) / (sg0 * 0.8);
        most = 1.2 * 1.15 * uSoft.z * uRoad.w * max(exp(-la * la), 0.55 * exp(-lb * lb)) + 0.3 + 0.6 * mg0;
        most += 0.35 * ((fwm < 0.35 ? pvNoise(uvS / 0.35 + 31.0) : 1.0) * 0.6 + (fwm < 2.2 ? pvNoise(uvS / 2.2 + 17.0) : 1.0) * 0.4 - 0.5);      // edgeN
        most += 0.45 * (pvNoise(vec2(u / 45.0, seed + 21.0)) * 0.65 + pvNoise(vec2(u / 140.0, seed + 23.0)) * 0.35 - 0.5);   // wv
        if (fwm < 9.0) most -= 0.35 * smoothstep(0.62, 0.8, pvNoise(vec2(u / 9.0, seed + 29.0)));     // gap
      }
    }
    out0 = most + 1.5 * fwidth(most) < 0.299;                                                         // (soil starts at 0.3)
    // EDGE-EXIT (A0, 20 Dec 2026): PAST ITS EDGE A FADING SURFACE LEAVES TOO - every road, apron and strip, not the grass strip alone. Over
    // half of an asphalt road's ribbon lies more than 2 m past its edge, where its colour is 0 by the edge zone's own two lines (wPav, sideA
    // below): stripReach's distance, per pixel. Everything after them multiplies, but the snow strip's own wash, which is left out
    float past = -dEb - (paved ? uEdge.x + fwm + 0.05 : max(max(uEdge.x, 0.1), 3.05 * clamp(min(uSide.y, halfW * 0.6), 0.3, 6.0)));
    if (uSide.z > 0.0) past = min(past, -dEb - uSide.y - uEdge.x);
    bool edge0 = past - 1.5 * fwidth(past) > 0.0;
    if (PV_EXIT && uPavDbg < 0.5 && sideFade && !(cls > 5.5 && cls < 6.5 && uMacro.w > 0.0)) out0 = out0 || edge0;
    if (out0) { diffuseColor = vec4(0.0); gPavR = 1.0; gPavN = vec3(0.0, 1.0, 0.0); gPavA = 0.0; gPavDbg = vec3(0.0); discard; }
#endif
    if (!out0) {
    // THE FOOTPRINT RULE: a thin feature (a joint, a crack, a paint edge) is anti-aliased by fwidth,
    // and once the pixel's footprint exceeds the feature's width its coverage must SHRINK to the
    // width's share of the footprint - or a 6 cm joint paints a half-dark band as wide as the pixel
    // down the whole far runway (the user's circled blur, 2026-09-22)
    #define PV_THIN(width) min(1.0, (width) / max(fwm, 1e-5))
    // ---- 1-2 the base, hex-tiled, and its macro variation
    Smp base = pvSet(0, uvS);
    vec3 col = base.c.rgb; float hgt = base.c.a; vec3 nT = base.n.xyz; float rough = base.n.a;
    float m1 = pvNoise(uvS / 8.0), m2 = pvNoise(uvS / 40.0 + 3.7), m3 = pvNoise(uvS / 200.0 + 9.1);
    float macroL = (m1 - 0.5) * 0.3 + (m2 - 0.5) * 0.5 + (m3 - 0.5) * 0.6;
    float macroK = paved ? 1.0 : 1.6;                                  // a soft surface varies more: the wet, the dry, the mown
    col *= 1.0 + macroL * uMacro.x * 2.0 * macroK; col = pvHueTurn(col, macroL * uMacro.y * 3.0 * macroK); rough += macroL * uMacro.z;
    // THE FAR TIER IS THE SAME SURFACE (the user, 2026-09-22: "their values are radically different"):
    // no second set at a distance, no pull toward a mean either - a mip-averaged hex sample IS the
    // set's mean, and the layers on it (the damage, the moss, the wear) stay what they are; only the
    // relief goes flat. The near and the far are one luminance by construction; the rig's gate
    // measures it (--gate: the unlit albedo from 200 m against 3000 m, per class, within 12 %)
    if (detail < 0.999) { nT = mix(vec3(0.0, 0.0, 1.0), nT, detail); }
    float damp = smoothstep(0.55, 0.85, m3 * 0.6 + m2 * 0.4) * uStain.x;
    float dampN = pvFbm(uvS / uStain.y);
    damp = max(damp, smoothstep(0.6, 0.8, dampN) * uStain.x * 0.8);
    // the rubber's band, read by the moss (nothing grows in the touchdown zone) and painted below;
    // on a soft strip the same band is where the tyres MARK the surface
    float rubberPre = 0.0;
    if (!road) {
      float s0 = u, s1 = 2.0 * halfL - u;
      float band = max(smoothstep(uRubber.x, uRubber.y, s0) * (1.0 - smoothstep(uRubber.y, uRubber.z, s0)), smoothstep(uRubber.x, uRubber.y, s1) * (1.0 - smoothstep(uRubber.y, uRubber.z, s1)));
      float x = (abs(v) - uRubber2.y) / max(uRubber.w, 0.1);
      rubberPre = band * exp(-x * x);
    }
    // ---- 3 the paving lanes and their joints (concrete)
    float joint = 0.0, laneTone = 0.0, spall = 0.0;
    if (uLane.x > 0.5 && concrete) {
      // a concrete ROAD is poured in two lanes: one joint down the middle, its dirt and spall a
      // fraction of a runway's (the same band that reads as a joint on 45 m reads as a split on 6)
      float laneW = (road && !isPoly) ? max(halfW, 1.5) : max(uLane.y, 0.5), lvv = v + halfW + laneW * 0.5;
      float roadK = (road && !isPoly) ? 0.45 : 1.0;
      float lane = floor(lvv / laneW), lv = lvv - lane * laneW;
      float slabL = max(uLane2.y, 1.0) * (0.8 + 0.5 * pvHash(vec2(lane, seed + 7.0))), su = u + pvHash(vec2(lane, seed)) * slabL, slab = floor(su / slabL), lu = su - slab * slabL;
      laneTone = (pvHash(vec2(lane, seed + 1.0)) - 0.5) * 2.0 * uLane2.x + (pvHash(vec2(lane * 3.0, slab + seed)) - 0.5) * uLane2.x;
      float chip = pvNoise(uvS * 2.7) * uLane2.z;
      float jw = uLane.z * (0.6 + chip);
      float sv = lv < laneW - lv ? lv : lv - laneW, su2 = lu < slabL - lu ? lu : lu - slabL;
      float dv = abs(sv), du = abs(su2);
      vec2 fj = mix(vec2(fwm), fwA, uEdge2.y);                         // G1047: each joint by the footprint across it
      float jv = (1.0 - smoothstep(jw - fj.y, jw + fj.y, dv)) * min(1.0, 2.0 * jw / fj.y), ju = (1.0 - smoothstep(jw * 0.6 - fj.x, jw * 0.6 + fj.x, du)) * 0.35 * min(1.0, 1.2 * jw / fj.x);
      joint = max(jv, ju);
      float kd = uLane.w * 0.8;
      nT.y += -jv * kd * (sv / max(jw, 1e-3)) * nrmK; nT.x += -ju * kd * (su2 / max(jw, 1e-3)) * nrmK;
      spall = (1.0 - smoothstep(0.02, 0.45 * roadK, min(dv, du))) * smoothstep(0.35, 0.7, pvNoise(uvS * 1.7 + 5.0)) * uLane2.w * roadK;
      col *= 1.0 - joint * uLane2.w * 0.9 * roadK - spall * 0.35; rough = mix(rough, 0.95, joint * 0.7);
      hgt -= joint * 0.3;
    }
    col *= 1.0 + laneTone;
    // ---- 4 the cracks, and the damage set where the cracks are (paved)
    float crack = 0.0, dmg = 0.0;
    if (uCrack.x > 0.001 && paved) {
      float dens = pvFbm(uvS / 40.0 + 11.0) * 0.75 + pvFbm(uvS / 9.0 + 4.0) * 0.25;
      float near = (1.0 - smoothstep(0.0, 2.5, dE)) * 0.18 + joint * 0.12;
      float thr = 0.72 - uCrack.x * 0.35;
      float field = smoothstep(thr, thr + 0.22, dens + near);
      dmg = smoothstep(thr + 0.06, thr + 0.3, dens + near) * uCrack.w;
      if (field > 0.01) {
        float cw = uCrack.y + fwm;
        vec2 wp = uvS + (vec2(pvNoise(uvS / 3.7), pvNoise(uvS / 3.1 + 9.0)) - 0.5) * uCrack.z * 0.9;
        float gate = smoothstep(0.35, 0.6, pvNoise(wp / (uCrack.z * 1.7) + 21.0) * 0.6 + field * 0.5);
        if (!PV_LEAN || gate * detail > 0.0) {                              // (LEAN: crack is a product with both)
        float e = pvVoro(wp / uCrack.z + 3.0);
        float wob = pvNoise(uvS * 5.0) * 0.6 + 0.4;
        crack = (1.0 - smoothstep(cw * wob * 0.5, cw * wob * 1.5 + fwm, e * uCrack.z)) * field * gate * detail * PV_THIN(2.0 * uCrack.y);
        if (!PV_LEAN || crack > 0.0) {                                      // (LEAN: the edge's slope is worth crack)
        float e2 = pvVoro((wp + vec2(0.02, 0.0)) / uCrack.z + 3.0), e3 = pvVoro((wp + vec2(0.0, 0.02)) / uCrack.z + 3.0);
        vec2 ge = vec2(e2 - e, e3 - e) / 0.02;
        nT.xy += ge * crack * 0.35 * nrmK;
        } }
      }
      if (dmg > 0.004) { Smp d = pvSet(1, uvS); vec2 w2 = pvHw2(hgt, 1.0 - dmg, d.c.a, dmg, uHex.x); col = col * w2.x + d.c.rgb * w2.y * (1.0 + laneTone); nT = nT * w2.x + d.n.xyz * w2.y; rough = rough * w2.x + d.n.a * w2.y; hgt = hgt * w2.x + d.c.a * w2.y; }
      col *= 1.0 - crack * 0.7; rough = mix(rough, 0.97, crack);
    }
    // ---- 4b THE SOFT SURFACE (gravel, dirt, sand, grass): a second ground in patches, coarse
    // stony patches toward the edges, the compacted wheel band, and - on a road - the two ruts
    // with the tyres' tread and the grass between; on a strip the aircraft's own tracks
    float mixW = 0.0, coarse = 0.0, wheel = 0.0, tread = 0.0;
    float rut = 0.0, grassStripe = 0.0; vec2 rr = vec2(0.0);
    float aE = abs(v) / max(halfW, 0.5);                                // 0 on the centreline, 1 at the edge
    if (!paved) {
      // the second ground, in 10-25 m patches (the drier / the wetter / the mown), torn by a 2 m noise
      float mx = pvFbm(uvS / vec2(22.0, 9.0) + 41.0) * 0.75 + pvNoise(uvS / vec2(3.0, 1.6) + 8.0) * 0.25;
      mixW = smoothstep(0.48, 0.7, mx) * uSoft.x * 0.6;
      if (mixW > 0.004) { Smp m = pvSet(5, uvS); vec2 w2 = pvHw2(hgt, 1.0 - mixW, m.c.a, mixW, uHex.x * 4.0); col = col * w2.x + m.c.rgb * w2.y; nT = nT * w2.x + m.n.xyz * w2.y; rough = rough * w2.x + m.n.a * w2.y; hgt = hgt * w2.x + m.c.a * w2.y; }
      // the coarse, stony patches: more toward the edges (the loose stuff the wheels push out), less in the wheel band
      float cx = pvFbm(uvS / vec2(11.0, 4.5) + 17.0) * 0.7 + pvNoise(uvS / vec2(1.4, 0.8) + 3.0) * 0.3 + aE * 0.1;
      coarse = smoothstep(0.6, 0.82, cx) * uSoft.y * 0.7;
      if (coarse > 0.004) { Smp d = pvSet(1, uvS); vec2 w2 = pvHw2(hgt, 1.0 - coarse, d.c.a, coarse, uHex.x * 2.5); col = col * w2.x + d.c.rgb * w2.y; nT = nT * w2.x + d.n.xyz * w2.y; rough = rough * w2.x + d.n.a * w2.y; hgt = hgt * w2.x + d.c.a * w2.y; }
      if (road && !isPoly && uRut2.z > 0.5) {
        // THE ROAD: the wheel pair about a wandering centre; a second, fainter pair where the
        // traffic went round (a 200 m noise says where); the tread set ORIENTED along the road.
        // IN PROPORTION: the track never wider than the road holds, the wander inside it
        // THE TRACK IS A VEHICLE'S, NOT THE ROAD'S (2026-09-23, the user: "do they represent a real
        // interaxle distance? They seem big"). uRut.x is the HALF-TRACK in metres: 0.85 is a 1.7 m
        // pickup, and a pair of ruts sits at its centre +- that. It used to be 1.55 and was clamped to
        // halfW * 0.5, so a 6 m road wore its ruts 3 m apart - a vehicle nobody builds.
        // A road wide enough for two to PASS carries a track per direction on the lane centres; a
        // narrower one carries the single shared track, with the fainter second pass where the
        // traffic went round (a 200 m noise says where).
        float ht = min(uRut.x, halfW * 0.5), rw = min(uRut.y, halfW * 0.22);
        float twin = step(ht * 2.0 + rw * 2.0 + 0.35, halfW);     // 1 when two tracks fit side by side (a road over ~5.3 m)
        float lane = halfW * 0.5;
        float wander = min(uRut.w, max(mix(halfW, lane, twin) - ht - rw * 1.5, 0.0));
        float wa = wander * (pvNoise(vec2(u / uRut2.x, seed)) - 0.5) * 2.0;
        float wb = wander * (pvNoise(vec2(u / uRut2.x + 31.0, seed + 3.0)) - 0.5) * 2.0;
        float c = mix(wa, -lane + wa, twin);
        float c2 = mix(c + (pvHash(vec2(seed, 5.0)) > 0.5 ? 1.0 : -1.0) * (0.6 + 0.8 * pvNoise(vec2(u / 37.0, seed + 2.0))), lane + wb, twin);
        float on2 = mix(smoothstep(0.5, 0.65, pvNoise(vec2(u / 200.0 + 9.0, seed))), 1.0, twin);
        float k2 = mix(0.6, 1.0, twin);                            // the second track is as worn as the first when it is the other direction
        vec4 r1 = pvRuts2(u, v, c, ht, rw, uRut.z, seed);
        rr = r1.xy; rut = r1.x;
        vec4 r2 = pvRuts2(u, v, c2, ht, rw * mix(1.2, 1.0, twin), uRut.z * mix(0.5, 0.9, twin), seed + 9.0);
        rr += r2.xy * on2 * k2; rut = max(rut, r2.x * on2 * mix(0.7, 1.0, twin));
        // THE IMPRINT: the tyres' lugs pressed into the trough - a mask with its own relief (the
        // mask's gradient), where the ground is soft enough to take it (dirt and sand fully, gravel
        // and grass faintly), fading with the footprint (a 16 cm lug) and the distance
        float imp = uSoft.w * detail * PV_THIN(0.16) * ((cls > 2.5 && cls < 4.5) || cls > 5.5 ? 1.0 : 0.35);
        if (imp > 0.01 && r1.x > 0.05) {
          float tx = r1.z, tw = r1.w;
          float t0 = pvTread(u, tx, tw, seed), tu = pvTread(u + 0.012, tx, tw, seed), tv = pvTread(u, tx + 0.012, tw, seed);
          float lugK = imp * r1.x;
          nT.xy += vec2(tu - t0, tv - t0) / 0.012 * 0.075 * lugK * nrmK;       // the lug's walls
          col *= 1.0 - t0 * lugK * 0.1; rough += t0 * lugK * 0.06;              // its floor: pressed, damper
          tread = max(tread, t0 * lugK);
        }
        // the compacted band is wider than the trough (the wheels wander a little every pass)
        float gx1 = (v - c) / max(ht, 0.3);
        float bw = grassy ? 0.6 : 0.32;                                   // worn grass spreads wider than a rut in dirt
        wheel = max(exp(-pow((abs(gx1) - 1.0) / bw, 2.0)), on2 * mix(0.7, 1.0, twin) * exp(-pow((abs((v - c2) / max(ht, 0.3)) - 1.0) / bw, 2.0)));
        wheel = min(wheel, 1.0) * uSoft.z;
        tread = max(tread, rut * uSoft.w * 0.5);
        // the grass down the middle: between the wheels of a single track, between the two TRACKS on a
        // road that carries one each way (which is where it really grows - nobody drives the crown)
        float gc = mix(c, 0.0, twin), gw = mix(ht * 0.55, max(lane - ht, 0.35), twin);
        float gx = (v - gc) / max(gw, 0.1);
        grassStripe = uRut2.y * exp(-gx * gx) * smoothstep(0.3, 0.6, pvNoise(uvS / 1.3 + 7.0) * 0.7 + pvNoise(uvS / 9.0 + 2.0) * 0.3) * (grassy ? 0.0 : 1.0);
      } else if (!road && !isPoly && uRoad.x > 0.5) {
        // THE STRIP'S TYRE MARKS (DIRT-STRIP, 2026-11-09; the user: "they look like these are huge tanks having done them,
        // so the half track is really wrong"). They were two wandering pairs at the PAVED runway's rubber half-track
        // (uRubber2.y = rubberTrack, 2.4 m: wheels 4.8 m apart, each rut 0.85 m wide) under a compacted band a third of the
        // width. Now the strip is worn by the aeroplanes that use it - the validated fleet's own axles (PV_FLEET) - in
        // uRoad.x PASSES (a strip is no road: its uRoad row is free), each hashed off the seed. EVERY TRACK GOES SOMEWHERE
        // (the user on the first plan view: "the rounds are bad, the dashed lines too, and all tyre marks have to go
        // somewhere, probably out of the picture frame"): a pass runs the whole strip and on past its ends, or turns off it
        // and curves out over a side (to a taxiway, a stand, the grass) - no track starts or stops on the strip, no circles,
        // no skips. Most passes hold near the centreline, some well off it, all wandering a little (a 60 m, a 17 m and a 4 m
        // noise); each draws its two mains and its nose or tail wheel as tyre-wide tracks with the rut's relief (the normal
        // the user likes), heavier and lighter along its length; the first uRoad.y are FRESH (sharp, the tread pressed in),
        // the rest older (fainter, softer, wider). Summed they wear two LANES at the fleet's mean track: uRoad.w draws them as
        // the compacted ground (the expected density), which is also what the far view reads - a track thinner than its
        // pixel's footprint hands over to them (PV_THIN). uRubber2.w: the run-up's prop-blast scour at each end.
        float L = 2.0 * halfL, sd = seed * 37.0;
        float imp = uSoft.w * detail * PV_THIN(0.16) * (grassy ? 0.0 : ((cls > 2.5 && cls < 4.5) || cls > 5.5 ? 1.0 : 0.35));   // (no lugs pressed in turf: DIRT-STRIP 10 Nov)
        vec3 RL = pvRutLaw(halfW);   // (WS-113: (1, 0, today's) unless the strip sets its rut band)
        // (16 passes at most, as 4 x 4: the loop rule's small constants - no texture read inside, uRoad.x the count)
        for (int ka = 0; ka < 4; ka++) for (int kb = 0; kb < 4; kb++) {
          float fk = float(ka * 4 + kb);
          if (fk >= uRoad.x) continue;
          vec4 h = vec4(pvHash(vec2(fk, sd + 1.0)), pvHash(vec2(fk + 0.37, sd + 2.0)), pvHash(vec2(fk + 0.61, sd + 3.0)), 0.0);
          vec4 h2 = vec4(0.0, 0.0, pvHash(vec2(fk + 0.71, sd + 7.0)), 0.0);
          if (!PV_LEAN) h2.w = pvHash(vec2(fk + 0.47, sd + 8.0));
          if (!PV_LEAN || h.z < 0.3) { h.w = pvHash(vec2(fk + 0.13, sd + 4.0)); h2.x = pvHash(vec2(fk + 0.83, sd + 5.0)); h2.y = pvHash(vec2(fk + 0.29, sd + 6.0)); }   // (LEAN: a turning pass's alone)
          vec3 F = h2.z < 0.3 ? PV_FLEET0 : (h2.z < 0.5 ? PV_FLEET1 : PV_FLEET2);   // half taildraggers, half the Cessna
          float ht = F.x, lim = max(halfW - ht - F.y - 0.5, 0.0);
          if (uTile2.w > 0.0) lim = min(lim, max(RL.z - ht - F.y, 0.0));   // (WS-113: every pass inside the band till it turns off)
          // the line: where the pilot held it (most near the centreline), and its wander; WS-113: squeezed / spread with the band
          float cb = (h.x - 0.5) * (halfW * (h.y < 0.7 ? 0.35 : 0.8) / RL.x + 2.0 * RL.y), turn = 0.0;
          // a pass that turned off: from ux on it curves out over a side (a 14-26 m radius), off the strip and out of sight
          if (h.z < 0.3) { float ux = L * (0.25 + 0.6 * h.w), du = (h2.x < 0.5 ? 1.0 : -1.0) * (u - ux);
            if (du > 0.0) turn = (h2.y < 0.5 ? -1.0 : 1.0) * du * du / (2.0 * (14.0 + 12.0 * h2.y)); }
          // LEAN: the wander below moves the line by 0.655 m at most - a pixel past that and the pass's reach is not in this pass
          if (PV_LEAN && (v - turn < clamp(cb - 0.66, -lim, lim) - ht - 1.01 || v - turn > clamp(cb + 0.66, -lim, lim) + ht + 1.01)) continue;
          if (PV_LEAN) h2.w = pvHash(vec2(fk + 0.47, sd + 8.0));
          float c = cb
                  + 0.9 * (pvNoise(vec2(u / 61.0 + fk * 7.3, sd + fk)) - 0.5) + 0.35 * (pvNoise(vec2(u / 17.0 + fk * 3.1, sd + fk + 0.5)) - 0.5)
                  + 0.06 * (pvNoise(vec2(u / 4.0 + fk * 1.7, sd + fk + 0.25)) - 0.5);
          c = clamp(c, -lim, lim);
          c += turn;
          if (abs(v - c) > ht + 1.0) continue;
          float fresh = fk < uRoad.y ? 1.0 : 0.0, age = fresh > 0.5 ? 1.0 : mix(0.18 + 0.32 * h2.w, 0.45 + 0.35 * h2.w, min(uLookG.z, 1.0));   // (MUD: an old pass holds in mud)
          float on = 0.55 + 0.45 * pvNoise(vec2(u / 45.0 + fk * 5.0, sd + fk + 2.0));          // heavier and lighter along it, never gone
          float w = F.y * (1.0 + (1.0 - age) * 1.6);                                           // an old track is wider and softer
          float k0 = on * age * PV_THIN(2.0 * w), dk = uRut.z * w / 0.42 * (1.0 + 0.8 * uLookG.z);   // (MUD: deeper)                      // a track's relief in proportion to its width
          for (int j = 0; j < 4; j++) {
            if (j == 3) break;
            // the mains (j 0, 1), and the third wheel: a nose wheel as a main on the centre, a tail wheel faint, narrow, swivelling
            float third = j == 2 ? 1.0 : 0.0, nose = F.z;
            float x = v - c + (j == 0 ? ht : (j == 1 ? -ht : 0.0)) + 0.05 * (pvNoise(vec2(u / 0.6 + fk, sd + float(j))) - 0.5)
                    + third * (1.0 - nose) * 0.12 * (pvNoise(vec2(u / 3.0 + fk, sd + 9.0)) - 0.5);
            float wj = third > 0.5 ? mix(0.045, w * 0.9, nose) : w, kj = k0 * (third > 0.5 ? mix(0.4, 0.9, nose) : 1.0);
            if (abs(x) > wj * 2.5) continue;
            vec2 t = pvTyre(x, wj);
            rr.y += t.y * dk * kj * 0.5; rut = max(rut, t.x * kj);
            col *= 1.0 - 0.14 * uLookG.z * t.x * kj; rough -= 0.22 * uLookG.z * t.x * kj * fresh;   // (MUD: a track in mud dark and wet, a fresh one glistens)
            // the imprint: a fresh pass's lugs
            if (imp > 0.01 && fresh > 0.5 && third < 0.5 && t.x * on > 0.05) {
              float sj = sd + fk + float(j) * 3.0;
              float t0 = pvTread(u, x, wj, sj), tu = pvTread(u + 0.012, x, wj, sj), tv = pvTread(u, x + 0.012, wj, sj);
              float lugK = imp * t.x * on * (1.0 + uLookG.z);   // (MUD: the lugs pressed harder)
              nT.xy += vec2(tu - t0, tv - t0) / 0.012 * 0.075 * lugK * nrmK;
              col *= 1.0 - t0 * lugK * 0.1; rough += t0 * lugK * 0.06;
              tread = max(tread, t0 * lugK);
            }
          }
        }
        // THE LANES: the ground the passes compacted - their expected density across (the fleet's mean half-track,
        // spread by the wander, and the centre wheel's lane), ragged
        float sig = 0.35 + 0.05 * halfW, mh = PV_FLEET_MEAN;
        float vv = abs(v) + (pvNoise(vec2(u / 11.0, seed + 4.0)) - 0.5) * 0.4;
        float l1 = (vv - mh) / sig, l2 = v / (sig * 0.8);
        // (WS-113) the band: squeezed across by RL.x, each lane's peak dilated RL.y m into a plateau (rutLaw, 26b laneLaw)
        if (uTile2.w > 0.0) { float vk = vv * RL.x; l1 = max(abs(vk - mh) - RL.y, 0.0) / sig; l2 = max(abs(v) * RL.x - RL.y, 0.0) / (sig * 0.8); }
        float ln = max(exp(-l1 * l1), 0.55 * exp(-l2 * l2));
        wheel = ln * uSoft.z * uRoad.w * (0.75 + 0.25 * pvNoise(uvS / 3.0)) * (0.85 + 0.3 * pvNoise(uvS / vec2(4.0, 0.7) + 5.0));
        // THE RUN-UP'S SCOUR at each end: behind where the aeroplane ran up, facing down the strip, the blast blew the
        // loose stuff off the packed ground, in streaks along the strip
        if (uRubber2.w > 0.001) for (int e = 0; e < 2; e++) {
          float fe = float(e), se = e == 0 ? u : L - u;
          if (se > 26.0) continue;
          vec2 o = vec2(7.0 + 9.0 * pvHash(vec2(fe, sd + 21.0)), (pvHash(vec2(fe, sd + 22.0)) - 0.5) * max(halfW - 2.0, 0.0) * 0.3);
          float sq = (v - o.y) / (1.2 + 0.18 * max(o.x - se, 0.0));
          float sc = (1.0 - smoothstep(o.x - 9.0, o.x + 1.0, se)) * smoothstep(-0.5, 2.0, se) * exp(-sq * sq);
          float stk = smoothstep(0.35, 0.75, pvNoise(vec2(se / 2.5, (v - o.y) / 0.22) + fe * 9.0 + sd));
          col *= 1.0 - sc * uRubber2.w * (0.04 + 0.08 * stk); rough -= sc * uRubber2.w * 0.05;
        }
      } else if (!road || isPoly) {
        // THE STRIP: the aircraft roll down the middle - a compacted band a third of the width,
        // its edge ragged; in the touchdown zones the tyres mark it in streaks; and one or two
        // wandering wheel pairs (the aeroplanes do not all track the centreline)
        float wb = 1.0 - smoothstep(0.12, 0.52, aE + (pvNoise(vec2(u / 9.0, seed + 4.0)) - 0.5) * 0.2 + (pvNoise(uvS / 1.7) - 0.5) * 0.1);
        wheel = wb * uSoft.z * (0.75 + 0.25 * pvNoise(uvS / 3.0));
        float streak = pvFbm(vec2(u / 6.0, v / 0.35) + seed * 3.0);
        tread = rubberPre * smoothstep(0.42, 0.7, streak) * uSoft.w * 0.5;
        float imp = uSoft.w * detail * PV_THIN(0.16) * (grassy ? 0.0 : ((cls > 2.5 && cls < 4.5) || cls > 5.5 ? 1.0 : 0.35));   // (no lugs pressed in turf: DIRT-STRIP 10 Nov)
        for (int k = 0; k < 2; k++) {
          float fk = float(k);
          float c = (pvNoise(vec2(u / (uRut2.x * 2.5) + fk * 13.0, seed + fk)) - 0.5) * halfW * 0.5;
          float on = smoothstep(0.45, 0.6, pvNoise(vec2(u / 260.0 + fk * 7.0, seed + 3.0 + fk)));
          vec4 r2 = pvRuts2(u, v, c, uRubber2.y, uRut.y * 1.4, uRut.z * 0.35, seed + fk * 4.0);
          rr += r2.xy * on * 0.5; rut = max(rut, r2.x * on * 0.6);
          // the imprint along the pair (the same lugs a road's ruts carry)
          if (imp > 0.01 && r2.x * on > 0.05) {
            float t0 = pvTread(u, r2.z, r2.w, seed + fk), tu = pvTread(u + 0.012, r2.z, r2.w, seed + fk), tv = pvTread(u, r2.z + 0.012, r2.w, seed + fk);
            float lugK = imp * r2.x * on;
            nT.xy += vec2(tu - t0, tv - t0) / 0.012 * 0.075 * lugK * nrmK;
            col *= 1.0 - t0 * lugK * 0.1; rough += t0 * lugK * 0.06;
            tread = max(tread, t0 * lugK);
          }
        }
      }
      // the compacted band: the tracks set (finer, packed, a shade darker), its normal calmer
      if (wheel > 0.004) { Smp t = pvSet(4, uvS); vec2 w2 = pvHw2(hgt, 1.0 - wheel, t.c.a, wheel, uHex.x); col = col * w2.x + t.c.rgb * w2.y * 0.92; nT = nT * w2.x + t.n.xyz * w2.y * 0.7; rough = rough * w2.x + (t.n.a - 0.06) * w2.y; hgt = hgt * w2.x + t.c.a * w2.y; }
      // the tread is the lugs' own relief (above) and a compaction of the ground they pressed: a shade
      // darker, a little smoother - never a texture of its own (an oriented, stretched set drew the hex
      // lattice as triangles and moired into a flicker, 2026-09-22)
      if (tread > 0.004) { col *= 1.0 - tread * 0.08; rough -= tread * 0.05; }
      // the rut's relief: the trough's slope, in proportion to its width (a 30 cm rut is not a ditch)
      nT.y += -rr.y * uRut.y * 0.9 * nrmK;
      col *= 1.0 - rut * 0.06;
      // THE RELIEF, READ (DIRT-STRIP; the user, 9 Nov via A0: "the new bumpy dirt strips should also have some influence
      // on the texture and normal that allows to read that thing ... the main thing is that we have to be able to read the
      // relief"). The bumps are geometry, lit by their own normals (the ribbon's 0.25 m rows); on top, what a real strip's
      // relief does to its surface, read from the SAME field (pvRelief = 26b reliefUV): the crowns dry and lighter, the
      // hollows damp and darker with the loose gravel collected in them, grass on the untrafficked middle ridge, at the
      // edges and on the hazards' mounds - so a bump reads by its colour from the approach, before its shading does
      if (uMicro2.w > 0.5 && !grassy) {
        float fillM = uMicro.w > 0.0 ? clamp((uPavWet - 0.25) / 0.6, 0.0, 1.0) * uMicro.w : 0.0;
        gMicH = pvHoles(u, -v, halfW, 2.0 * halfL, fillM);
        float rel = pvRelief(u, -v, halfW, 2.0 * halfL, gMicH);
        float rs = uMicro2.x * 3.4 + 0.3 * (uMicro2.w - 1.0) + 0.4 * uMicro3.y + 0.02, rn = clamp(rel / rs, -1.5, 1.5), cueK = 1.0 - smoothstep(uDist.x, uDist.y * 0.7, dist);
        // THE SHAPE, READ (the user, 9 Nov 16:40: "I can't see any difference ... lightening the dry zones and the tops, and
        // darkening the bottoms, the micro valleys ... there is little pairing between topology and texture"). The height
        // alone (rn) shades the long rolls; the bumps themselves are read by their CURVATURE - the field minus the mean of
        // its four neighbours, the same octaves the wheels stand on (pvBand = pvRelief's): a convex crown is dry, its fines
        // blown and rolled off, the stones left (the coarse set, lighter, paler); a concave micro valley is where the fines
        // and the water collect (the compacted fine set, darker, browner, smoother, darker still when the soil is wet).
        // Two bands, each fading as the pixel's footprint outgrows it (no sparkle): the 1-2 m bumps (+-0.25 m) up close,
        // the 4-8 m ones (+-1 m) to short final; the rolls and the hazards past that. The same four neighbours give the
        // bumps' slope, drawn x uMicroNrm between the rows (PV_MICRO_NRM). The worn lanes' trough (26b ruts, the field's
        // own law) is read the same way: dark in its concave bottom, light on its convex shoulders.
        int sdM = int(uMicro.x + 0.5);
        float LM = 2.0 * halfL, tM = smoothstep(0.0, 4.0, u) * smoothstep(0.0, 4.0, LM - u) * smoothstep(0.5, 2.5, halfW - abs(v));
        float a1 = max(uMicro2.x, 1e-5), sK = clamp(a1 / 0.009, 0.3, 1.0);           // a little chaos reads a little
        float kF = (1.0 - smoothstep(0.10, 0.40, fwm)) * cueK * tM, kM = (1.0 - smoothstep(0.6, 2.5, fwm)) * cueK * tM;
        vec2 qM = vec2(u, -v); float cF = 0.0, cM = 0.0; vec2 gR = vec2(0.0);       // (qM: the field's frame, v = -the ribbon's)
        if (kF > 0.01) {
          float c0 = pvBand(qM, 4, sdM), xp = pvBand(qM + vec2(0.25, 0.0), 4, sdM), xm = pvBand(qM - vec2(0.25, 0.0), 4, sdM);
          float yp = pvBand(qM + vec2(0.0, 0.25), 4, sdM), ym = pvBand(qM - vec2(0.0, 0.25), 4, sdM);
          cF = (c0 - 0.25 * (xp + xm + yp + ym)) / (0.55 * a1 + 0.03 * uMicro3.y);
          gR += kF * vec2(xp - xm, -(yp - ym)) / 0.5;                                  // dh/du, dh/dv (the ribbon's v)
        }
        if (kM > 0.01) {
          float c0 = pvBand(qM, 2, sdM), xp = pvBand(qM + vec2(1.0, 0.0), 2, sdM), xm = pvBand(qM - vec2(1.0, 0.0), 2, sdM);
          float yp = pvBand(qM + vec2(0.0, 1.0), 2, sdM), ym = pvBand(qM - vec2(0.0, 1.0), 2, sdM);
          cM = (c0 - 0.25 * (xp + xm + yp + ym)) / (0.9 * a1 + 0.17 * uMicro3.y);
          gR += 0.5 * kM * vec2(xp - xm, -(yp - ym)) / 2.0;
        }
        // the aeroplanes' lanes: h = -rut x L(v), L the lanes' Gaussian (26b lanes; rut 4 chaos cm, chaos off a1: 26b's ISO law)
        float sigM = 0.35 + 0.05 * halfW, l1 = (abs(v) - PV_FLEET_MEAN) / sigM, l2 = v / (sigM * 0.8);
        float chM = clamp(log2(max(pow(a1 * 0.428, 2.0) / 0.00707 / 16e-6, 1.0)) / 10.0, 0.0, 1.0), rutM = 0.04 * chM;
        float e1 = exp(-l1 * l1), e2 = 0.55 * exp(-l2 * l2);
        float lc = e1 > e2 ? (2.0 - 4.0 * l1 * l1) * e1 / (sigM * sigM) : (2.0 - 4.0 * l2 * l2) * e2 / (sigM * sigM * 0.64);   // -L''
        float ld = e1 > e2 ? -2.0 * l1 / sigM * e1 * sign(v) : -2.0 * l2 / (sigM * 0.8) * e2;                                   // L'
        float kR = kM * clamp(rutM / 0.03, 0.0, 1.0);
        gR.y += kR * -rutM * ld;
        float cR = -kR * lc * sigM * sigM * 0.6;                                        // concave bottom < 0, convex shoulders > 0
        float sM = clamp(0.5 * kF * cF + 0.45 * kM * cM + 0.8 * cueK * rn + cR, -1.6, 1.6);
        float crown = smoothstep(0.05, 1.0, sM) * sK, hollow = smoothstep(0.05, 1.0, -sM) * sK;
        // (the user 15 Nov, a golden-hour shot: "things looking like rocks, but actually rendering in a glitchy way. Or maybe these
        //  are puddles? ... they look bad and need to go") a hazard's mound was painted dry and stony from a 3-10 cm contour: a 2-4 m
        //  pale flat sheet with a hard outline, the bump's own normals crumpling it. Now a faint dryness over its whole rise
        crown = max(crown, uLookS.x * smoothstep(0.02, 0.3, gMicH.w) * cueK);          // a hazard's mound: a little drier (sfMound)
        hollow = max(hollow, smoothstep(0.01, 0.05, gMicH.x) * cueK);                  // a pothole, a hazard's hole: mud
        hollow = max(hollow, smoothstep(0.03, 0.10, -gMicH.w) * cueK);
        // THE WAYS, READ (RUTS FIRST - the user, 9 Nov 17:00: "the main relief should come from the ruts themselves ... used by
        // the planes, but also by other vehicles, pedestrians, animals, carriages ... too clean"): pvWays = 26b waysAt. Its
        // berms are loose and dry (the crown's look); its troughs are their own look below; the slope across them per pixel
        // (two more reads, 2 cm apart, only near a way)
        vec4 wy = pvWays(u, -v, halfW, sdM); float tW = wy.y * tM, bermW = 0.0, gW = 0.0;
        if (uMicro3.x > 0.0 && (wy.y > 0.002 || wy.x > 0.0005)) {
          float wp = pvWays(u, -v + 0.02, halfW, sdM).x, wm = pvWays(u, -v - 0.02, halfW, sdM).x;
          gW = (wp - wm) / 0.04 * tM;                                                     // dh / dv, the field's v
          bermW = clamp(wy.x / (0.35 * uMicro3.x + 1e-4), 0.0, 1.0) * (1.0 - wy.y) * tM;
        }
        crown = max(crown, 0.9 * bermW * cueK); hollow *= 1.0 - tW;
        // THE RUTS' WATER (26b rutWater): the vehicles' rut deeper than (1 - 0.35 fill) of its depth, into the puddles' own
        // water and damp ring (11b draws it - the same muddy water)
        if (fillM > 0.0 && wy.z > -0.5 && wy.z < 0.25 && wy.y > 0.3) {
          gMicH.y = max(gMicH.y, tM * max(0.0, max(-wy.x, 0.0) - uMicro3.x * (1.0 - 0.35 * fillM)));
          gMicH.z = max(gMicH.z, smoothstep(0.3, 0.8, wy.y) * tM);
        }
        if (crown > 0.02) { Smp g = pvSet(1, uvS); float gk = 0.45 * crown; vec2 w2 = pvHw2(hgt, 1.0 - gk, g.c.a, gk, uHex.x * 2.5); col = col * w2.x + g.c.rgb * w2.y; nT = nT * w2.x + g.n.xyz * w2.y; rough = rough * w2.x + g.n.a * w2.y; hgt = hgt * w2.x + g.c.a * w2.y; }
        if (hollow > 0.02) { Smp g = pvSet(4, uvS); float gk = 0.55 * hollow; vec2 w2 = pvHw2(hgt, 1.0 - gk, g.c.a, gk, uHex.x * 2.5); col = col * w2.x + g.c.rgb * w2.y; nT = nT * w2.x + g.n.xyz * w2.y * 0.7; rough = rough * w2.x + g.n.a * w2.y; hgt = hgt * w2.x + g.c.a * w2.y; }
        float lumM = dot(col, vec3(0.299, 0.587, 0.114));
        // (15 Nov, the same shot) the crowns' lift was x 1.24 + 0.02: a low sun behind turned every convex patch into a pale sheet;
        // a crown now reads by its coarse set (above) and a faint lift, no paler than the ground round it by more than ~6 %
        col = mix(col, mix(col, vec3(lumM), 0.15) * (1.0 + uLookS.y) + vec3(0.067, 0.058, 0.05) * uLookS.y, crown); rough += 0.08 * crown;   // (sfCrownLift)
        col = mix(col, col * vec3(0.66, 0.58, 0.48) * (1.0 - 0.18 * clamp(uPavWet, 0.0, 1.0)), hollow); rough -= (0.10 + 0.15 * clamp(uPavWet, 0.0, 1.0)) * hollow;
        nT.xy -= gR * PV_MICRO_NRM * (1.0 + 0.8 * uLookG.w);                                                     // the bumps' slope between the rows (after the blends)
        nT.y += gW;                                                                     // the ways' walls (the ribbon's v = -the field's)
        gMicDbg = mix(mix(vec3(0.5), vec3(0.95, 0.72, 0.2), crown), vec3(0.2, 0.35, 0.95), hollow);
        // the troughs: packed fines, darker, smoother (wet: darker, glossy); a cart's grooves sharp and dark, the path pale
        // trodden; and the marks in them up close - a vehicle's tread on the rut's floor, the horse's hooves between the
        // cart's grooves, the walkers' and the animals' prints along the path
        if (tW > 0.01) {
          float wetW = clamp(uPavWet, 0.0, 1.0);
          bool cartW = wy.z > 0.75 && wy.z < 1.25, horse = wy.z > 1.25 && wy.z < 1.75, pathW = wy.z > 1.75;
          Smp tf = pvSet(4, uvS); float tk = tW * (cartW ? 0.4 : 0.75);
          vec2 w2 = pvHw2(hgt, 1.0 - tk, tf.c.a, tk, uHex.x); col = col * w2.x + tf.c.rgb * w2.y; nT = nT * w2.x + tf.n.xyz * w2.y * 0.5; rough = rough * w2.x + (tf.n.a - 0.08) * w2.y; hgt = hgt * w2.x + tf.c.a * w2.y;
          col *= 1.0 - tW * (cartW ? 0.42 : (pathW ? 0.12 : 0.26)) * (1.0 + 0.5 * wetW);
          rough -= tW * (0.06 + 0.3 * wetW);
          float pk = (1.0 - smoothstep(0.006, 0.025, fwm)) * cueK * tW;
          if (pk > 0.01) {
            if (wy.z < 0.25) { float tr = pvTread(u, wy.w * 0.15, 0.15, float(sdM) + 3.0) * pk; col *= 1.0 - 0.18 * tr; rough += 0.05 * tr; }
            else if (horse || pathW) {
              float per = horse ? 0.38 : 0.33, cu = floor(u / per), fu = fract(u / per), hs = pmH(int(cu), horse ? 7 : 8, sdM + 451);
              vec2 sz = horse ? vec2(0.065, 0.055) : (hs < 0.55 ? vec2(0.13, 0.05) : vec2(0.04, 0.035));   // a hoof; a boot; a paw
              vec2 hp = vec2((fu - 0.5) * per, wy.w * (horse ? 0.18 : 0.17) - (mod(cu, 2.0) - 0.5) * (horse ? 0.14 : 0.18) - (hs - 0.5) * 0.06);
              float pr = length(hp / sz), mk = (1.0 - smoothstep(0.7, 1.0, pr)) * step(horse ? 0.15 : 0.3, hs) * pk;
              col *= 1.0 - 0.32 * mk; rough += 0.04 * mk; nT.xy += vec2(hp.x, -hp.y) / sz * mk * 0.25;
            }
          }
          if (tW > 0.4) gMicDbg = wy.z < 0.25 ? vec3(0.85, 0.15, 0.15) : (cartW ? vec3(0.8, 0.15, 0.8) : (horse ? vec3(0.55, 0.3, 0.1) : vec3(0.15, 0.75, 0.25)));
        }
        // THE ROCKS (26b rockIn; the user, 9 Nov 17:05: "don't forget the little and medium rocks in there, they will also change
        // the looks. Not for the grass strip"): a stone, 7-27 cm, in a 1.2 m cell or a pebble, 1.5-6.5 cm, in a 0.3 m one, more
        // toward the edges, none in a trough; drawn per pixel - a dome's light, its own grey, the soil darkened round its foot -
        // and gone once smaller than the pixel. Drawn only: the rocks the wheels hit are their own work
        float rkK = uMicro3.w > 0.0 ? (1.0 - clamp(wy.y * 1.5, 0.0, 1.0)) * cueK * smoothstep(0.3, 0.6, halfW - abs(v)) : 0.0;
        if (rkK > 0.01) for (int bI = 1; bI < 2; bI++) {   // (bI 0, the 7-27 cm stones: the rock pack's meshes now, render_world standRocks)
          vec4 RK = pvRockIn(u, -v, halfW, bI == 0, sdM);
          if (RK.z <= 0.0) continue;
          float vis = rkK * smoothstep(0.5, 1.5, RK.z / max(fwm, 1e-4));
          if (vis < 0.01) continue;
          // not a disc (9 Nov 20:50 stills: pale coins): turned, flattened up to 1.7:1, a knobbly outline off the noise round it
          float ca = cos(RK.w * 6.283), sa = sin(RK.w * 6.283);
          vec2 q = vec2(ca * RK.x + sa * RK.y, -sa * RK.x + ca * RK.y) * vec2(1.0, 1.0 + 0.7 * fract(RK.w * 7.13));
          float r0 = length(q), r = r0 * (1.0 + 0.32 * (pvNoise(q / max(r0, 1e-3) * 1.4 + RK.w * 53.0) - 0.5));
          if (r < 1.0) {
            float top = sqrt(max(1.0 - r * r, 0.0));
            // the island's own rock, grey-brown, darker than the dry soil's crowns - and dusted with the soil it lies in, most at its foot
            // (the user 12 Nov, with the 9 Nov picture: "the small ones really gave dirt a more believable look") - the 9 Nov pale
            // grey and size back, a light dusting at the foot only; the turned, knobbly outline and the wet darkening kept
            vec3 sc = mix(vec3(0.44, 0.42, 0.39), vec3(0.63, 0.59, 0.53), RK.w) * (0.8 + 0.4 * pvNoise(uvS / 0.07 + RK.w * 37.0));
            sc = mix(sc, col, 0.04 + 0.16 * (1.0 - top));
            // WET (the user, 9 Nov 21:20: "they do not look wet"): a wet stone is darker and glossy - its own 0.6 gave it the dry
            // soil's matt where the wet soil around it shone
            float wetS = clamp(uPavWet, 0.0, 1.0);
            col = mix(col, sc * (0.78 + 0.3 * top) * (1.0 - 0.35 * wetS), vis); rough = mix(rough, mix(0.6, 0.15, wetS), vis);
            nT.xy += vec2(RK.x, -RK.y) / max(length(RK.xy), 1e-3) * (0.6 * r / max(top, 0.25)) * vis;
            gMicDbg = vec3(1.0);
          } else if (r < 1.35) col *= 1.0 - 0.3 * vis * (1.0 - smoothstep(1.0, 1.35, r));   // its foot: the soil it sits in
        }
        float worn = max(exp(-l1 * l1), 0.55 * exp(-l2 * l2));
        float wild = clamp(uMicro2.z / 0.26, 0.0, 1.0);                                // a rough strip is a less tended one
        // (the user 15 Nov, the same shot: "they look bad and need to go") the painted grass - a flat texture, its own normals
        // crumpling it - lay in hard-edged sheets on a hazard's mound (from a 3-10 cm contour) and along the edges, beige under a low
        // sun. Gone from the mounds and the edges (the grass field's blades grow beside the strip - LOOK-1's GRASS-ON-GREEN); a
        // faint, soft-edged share stays on the untrafficked middle ridge
        float grassK = (1.0 - clamp(worn * 1.4, 0.0, 1.0)) * uLookS.z * wild;   // (sfGrassK)
        grassK *= smoothstep(0.25, 0.85, pvNoise(uvS / 1.4 + 23.0) * 0.6 + pvNoise(uvS / 5.0 + 3.0) * 0.4) * cueK;
        if (grassK > 0.02) { Smp g = pvSet(3, uvS); vec2 w2 = pvHw2(hgt, 1.0 - grassK, g.c.a, grassK, uHex.x); col = col * w2.x + g.c.rgb * w2.y; nT = nT * w2.x + g.n.xyz * w2.y; rough = rough * w2.x + g.n.a * w2.y; hgt = hgt * w2.x + g.c.a * w2.y; }
      }
      // a grass strip is mown: stripes across, 3.5 m, a few per cent - the cut, not a colour
      if (grassy) { float mw = uSoft2.y * 0.05 * (mod(floor((v + halfW) / 3.5), 2.0) * 2.0 - 1.0) * smoothstep(0.0, 1.0, dE); col *= 1.0 + mw; }
    }
    // ---- 5 the patches (a repair over the old surface, paved), with a rim
    float pch = 0.0;
    if (uPatch.x > 0.001 && paved) {
      vec2 cell = vec2(uPatch.w, 6.0), ci = floor(uvS / cell); vec2 h = pvHash2(ci + seed);
      if (h.x < uPatch.x) {
        vec2 h2 = pvHash2(ci * 3.1 + 7.0), lo = ci * cell + h2 * cell * 0.4, hi = lo + cell * (0.35 + 0.5 * pvHash2(ci + 2.0));
        pch = pvBox(uvS, lo, hi, fw + 0.12);
        float pl = dot(col, vec3(0.2126, 0.7152, 0.0722));
        vec3 pc = mix(vec3(pl), col, 0.35) * (0.28 + 0.5 * uPatch.y) * (0.9 + 0.2 * pvNoise(uvS * 3.0));
        // the rim: the patch stands a little proud - its edge's gradient tilts the normal
        vec2 gp = vec2(pvBox(uvS + vec2(0.03, 0.0), lo, hi, fw + 0.12) - pch, pvBox(uvS + vec2(0.0, 0.03), lo, hi, fw + 0.12) - pch) / 0.03;
        nT.xy += gp * 0.06 * nrmK * detail;
        col = mix(col, pc, pch); rough = mix(rough, uPatch.z, pch); crack *= 1.0 - pch; joint *= 1.0 - pch; nT.xy *= 1.0 - pch * 0.7;
      }
    }
    // ---- 6 the moss and the stains (paved)
    float moss = 0.0;
    if (uMoss.x > 0.001 && paved) {
      float mn = pvFbm(uvS / uMoss.w + 23.0) * 0.7 + pvNoise(uvS / 0.45 + 3.0) * 0.3;
      float er = min(uMoss.y, halfW * 0.35);
      float reach = (1.0 - smoothstep(0.0, max(er, 0.3), dE)) * 0.45 + joint * uMoss.z * 0.6 + crack * 0.35 + spall * 0.3;
      moss = smoothstep(0.66, 0.84, mn + reach * 0.35) * uMoss.x * (1.0 - rubberPre);
      if (moss > 0.004) { Smp m = pvSet(5, uvS); vec2 w2 = pvHw2(hgt, 1.0 - moss, m.c.a, moss, uHex.x); col = col * w2.x + m.c.rgb * w2.y; nT = nT * w2.x + m.n.xyz * w2.y; rough = rough * w2.x + m.n.a * w2.y; }
    }
    col *= 1.0 - damp * 0.35; rough -= damp * uStain.z;
    // ---- 6b THE TRAFFIC'S POLISH (2026-09-23): a paved road wears in the WHEEL PATHS - two to a
    // lane, at the vehicle's own half-track from the lane's centre. The aggregate there is polished
    // smoother and a shade darker, and the paint that crosses them is scrubbed away. It needs no
    // special case for the centre line: that line lies between the wheels of both directions, which
    // is exactly why it outlives the edge lines on a real road.
    float polish = 0.0;
    if (paved && road && !isPoly && uRoad.x > 0.5 && uRoad.z > 0.001) {
      float lw = max(uRoad.y, 1.5);
      float lane = clamp(floor((v + halfW) / lw), 0.0, uRoad.x - 1.0);
      float lc = (lane + 0.5) * lw - halfW;
      float dmin = min(abs(v - (lc - uRut.x)), abs(v - (lc + uRut.x)));
      polish = exp(-pow(dmin / 0.42, 2.0)) * uRoad.z * (0.65 + 0.35 * pvNoise(vec2(u / 29.0, seed + 6.0)));
      col *= 1.0 - polish * 0.06;
      rough = mix(rough, rough * 0.70, polish);
    }
    // ---- 7 the markings (rects, rules, segments), weathered; the paint is a LAYER: it fills the
    // surface's grain, it has its own roughness, and its edge is a step the light catches
    vec3 mk = vec3(0.0); float paint = 0.0;
    if (uMarkN > 0 || uSegN > 0) {
      mk = pvMarks(P, fw);
      if (!PV_LEAN || mk.x + mk.y + mk.z > 0.0) {                          // (LEAN: no paint here, nothing to weather)
      float wear = clamp((pvFbm(uvS / 0.45 + 51.0) * 0.7 + pvFbm(uvS / 3.0 + 8.0) * 0.3 - 0.15) / 0.7, 0.0, 1.0);
      float age = uMark.x;
      // ...and the traffic: paint under a wheel path is scrubbed, paint between them keeps
      float keep = smoothstep(age - 0.35, age + 0.15, wear) * (1.0 - crack * 0.8) * (1.0 - joint * 0.7) * (1.0 - spall * 0.6) * (1.0 - pch)
                 * (1.0 - polish * 0.8) * (1.0 - wheel * 0.5);
      float w = mk.x * keep, y = mk.y * keep;
      float mown = grassy ? mk.z * uMark.w : 0.0;
      vec3 pw = uPaint0.rgb, py = uPaint1.rgb;
      float chalk = uMark.z * age;
      col = mix(col, mix(pw, col, chalk * 0.7), w); col = mix(col, mix(py, col, chalk * 0.6), y);
      col = mix(col, col * 0.86, mown);
      paint = max(w, y);
      rough = mix(rough, uMark.y + chalk * 0.25, paint);
      nT.xy *= 1.0 - paint * 0.6;                                        // the paint fills the grain
      if (uSoft2.x > 0.001 && detail > 0.01 && paint > 0.002 && paint < 0.998) {
        // the edge: the coverage's gradient, two more reads of the rect list, only on the edge itself
        vec3 m1x = pvMarks(P + vec2(0.01, 0.0), fw), m1y = pvMarks(P + vec2(0.0, 0.01), fw);
        vec2 gm = vec2(max(m1x.x, m1x.y) - max(mk.x, mk.y), max(m1y.x, m1y.y) - max(mk.x, mk.y)) / 0.01;
        nT.xy -= gm * uSoft2.x * 0.004 * keep * nrmK;
      }
      }
    }
    // ---- 8 the rubber in the touchdown zones (paved)
    float rubber = 0.0;
    if (rubberPre > 0.001 && uRubber2.x > 0.001) {
      float streak = pvFbm(vec2(u / 8.0, v / 0.3) + seed);
      rubber = uRubber2.x * rubberPre * smoothstep(0.35, 0.75, streak + uRubber2.z * 0.3 - 0.15);
      col *= 1.0 - rubber * 0.8; rough = mix(rough, 0.45, rubber); nT.xy *= 1.0 - rubber * 0.5;
    }
    // ---- 9 the shoulder's vehicle paths (any class with a band wide enough to drive on)
    if (dE < -0.5 && uRut2.w > 0.5 && uEdge.y > 4.0 && !sideFade) {
      float room = smoothstep(4.0, 9.0, uEdge.y);
      for (int k = 0; k < 4; k++) {
        if (float(k) >= uRut2.w) break;
        float fk = float(k) + (v < 0.0 ? 4.0 : 0.0);
        float mean = 2.5 + max(uEdge.y - 5.0, 0.5) * pvHash(vec2(fk, seed + 3.0));
        float wander = uRut.w * 6.0 * (pvNoise(vec2(u / uRut2.x + fk * 17.0, seed)) - 0.5) + uRut.w * 1.5 * (pvNoise(vec2(u / (uRut2.x * 0.23) + fk * 3.0, seed + 1.0)) - 0.5);
        float off = mean + wander;
        float on = room * smoothstep(0.42, 0.58, pvNoise(vec2(u / 140.0 + fk * 5.0, seed + fk))) * smoothstep(1.0, 2.5, off) * (1.0 - smoothstep(uEdge.y - 2.5, uEdge.y - 1.0, off));
        vec2 r2 = pvRuts(-dE, off, uRut.x, uRut.y, uRut.z);
        rr += r2 * on; rut = max(rut, r2.x * on);
      }
    }
    // ---- 10 the edge zone: the chipped edge, the gravel band, the grass creeping in, the fade.
    // A paved edge is a line chipped by a small noise; a SOFT edge is not a line at all - the
    // loose stuff spreads out over a couple of metres and the grass comes in through it
    float eEdge = dE;
    if (!(PV_LEAN && sideFade && dEb > uEdge.x + fwm + 0.11)) eEdge = dE + uEdge.x * (pvNoise(vec2(u / 1.5, seed + 9.0)) - 0.5) * 2.0;   // (LEAN: inside the chips' reach the surface is whole)
    float wPav;
    if (paved) wPav = smoothstep(-fwm - 0.05, fwm + 0.05, eEdge);
    else {
      // a soft road has no edge: the loose stuff thins out through three octaves of noise (15 m, 4 m, 1 m) - islands of
      // dirt in the grass, tongues of grass in the dirt. G1391 (RUNWAY-LOOK, the user: "the grass runway is very thin at
      // the same dimensions as the dirt runway / path, which is very large"): the declared width is all surface (never
      // eaten deeper than edgeChip, a paved edge's chipping) and the blend is OUTSIDE it, over the side's reach tw. It
      // was centred 0.3 x edgeSoft outside the edge with +-2 x edgeSoft of noise either way: a dirt strip drew islands
      // ~8 m past its edge and was opaque only ~6 m inside it. G1395 (the user on the evidence: "the new side patch blend
      // a lot worse with the environment than before"): the first cut tore over 1.8 m with a hard 0.42-0.58 threshold -
      // a ruled line, and a second cut whose reach wandered too little read the same from the air. So the side IS the
      // old edge again, line for line - the loose stuff thinning out through three octaves (15 m bays, 4 m tongues, 1 m
      // crumbs) over the side's spread s (sfSideW / grSideW; -1 = edgeSoft, 2.6 m, at most 0.6 x halfW as before) - and
      // the declared width is FILLED under it: opaque from edgeChip in (a paved edge's chipping), never eaten deeper.
      float tc = max(uEdge.x, 0.1), soft = clamp(min(uSide.y, halfW * 0.6), 0.3, 6.0);
      float e2 = 1e3;
      if (!(PV_LEAN && dEb >= tc)) e2 = dEb + soft * (0.9 * (pvNoise(vec2(u / 15.0, seed + 19.0)) - 0.5) * 2.0 + 0.7 * (pvFbm(uvS / 4.0 + 23.0) - 0.5) * 2.0 + 0.35 * (pvNoise(uvS / 1.0) - 0.5) * 2.0);
      wPav = max(smoothstep(-soft * 1.1, soft * 0.5, e2), smoothstep(-tc, tc, dEb));   // (WS-113: dEb - the bare sides' edge, dE without them)
    }
    float bandW = uEdge.y;
    float wBand = 0.0, wGrass = 0.0;
    if (PV_LEAN && sideFade) coarse = 0.0;                                 // (LEAN: no band sets on a fading side - the line at the end of this)
    else {
    float bn = pvFbm(uvS / 2.5 + 31.0);
    wBand = bandW > 0.01 ? (1.0 - smoothstep(bandW * (0.6 + uEdge2.x * bn), bandW * (1.4 + uEdge2.x * bn), -eEdge)) : 0.0;
    float gr = smoothstep(0.0, max(min(uEdge.z, shW), 0.5), -eEdge - bandW * 0.5);
    wGrass = (1.0 - wPav) * smoothstep(0.35, 0.65, gr * 0.7 + pvFbm(uvS / 1.7 + 77.0) * 0.6 - 0.15);
    // a soft strip's border: the loose stuff and the grass mingle over the band, the coarse set among them
    if (!paved) { wBand *= 0.6; coarse = max(coarse, (1.0 - wPav) * wBand * 0.5); }
    wGrass = max(wGrass, grassStripe);
    if (sideFade) { wBand = 0.0; wGrass = 0.0; coarse = 0.0; }        // no band sets: the side is the surface fading out
    }
    vec3 nS = nT; float rS = rough; vec3 cS = col; float hS = hgt;
    float outside = 1.0 - wPav;
    float wb = outside * wBand * (1.0 - wGrass), wg = wGrass, wp = 1.0 - wb - wg;
    if (wb > 0.004) { Smp s = pvSet(2, uvS); cS = s.c.rgb; nS = s.n.xyz; rS = s.n.a; hS = s.c.a; }
    Smp g; g.c = vec4(0.0); g.n = vec4(0.0, 0.0, 1.0, 0.9);
    if (wg > 0.004) g = pvSet(3, uvS);
    if (wb > 0.004 || wg > 0.004) {
      vec3 w3 = pvHw3(hgt, wp, hS, wb, g.c.a, wg, uHex.x * 2.0);
      col = col * w3.x + cS * w3.y + g.c.rgb * w3.z; nT = nT * w3.x + nS * w3.y + g.n.xyz * w3.z; rough = rough * w3.x + rS * w3.y + g.n.a * w3.z;
    }
    // the shoulder's paths press the ground: the tracks set, a shade darker, the trough's slope
    if (dE < -0.5 && rut > 0.004) { Smp t = pvSet(4, uvS); float rw = rut * 0.4; col = mix(col, t.c.rgb, rw); rough = mix(rough, t.n.a - 0.1, rw); nT = mix(nT, t.n.xyz, rw * 0.5); col *= 1.0 - rut * 0.14; nT.y += -rr.y * uRut.y * 0.9 * nrmK; }
    // ---- 10b THE RUNWAY LOOK (G1392): the surface's and the side's own colour multipliers (brightness x a tint whose
    // mean is 1; applyOne computes them per surface type), the side's where the surface has gone; the paint keeps its own
    col *= mix(mix(vec3(uEdge2.z, uEdge2.w, uSpec.w), uWet.yzw, wPav), vec3(1.0), paint);
    // ---- 11 the wet: a FILM, and nothing else. Grass does not shine; loose ground shines little
    float wetC = paved ? 1.0 : (grassy ? 0.12 : 0.25);
    float wet = uWet.x * mix(0.3, 1.0, wPav) * wetC;
    if (uLane.x > 0.5 && concrete && !road && wPav > 0.5) { float lvv2 = v + halfW + uLane.y * 0.5; float ln2 = floor(lvv2 / max(uLane.y, 0.5)); wet *= 0.55 + 0.9 * pvHash(vec2(ln2 * 2.0, seed + 11.0)) * smoothstep(0.3, 0.7, pvNoise(vec2(u / 60.0, ln2 + seed))); }
    float wetK = wet;
    col *= 1.0 - 0.38 * wetK; rough = mix(rough, 0.12, wet);
    if (!paved) rough = max(rough, uSoft2.w);                          // loose ground does not shine
    // ---- 11b THE PUDDLES (DIRT-STRIP, 2026-11-09; the user: "puddles, yes, if they look good. Ensure you use robust and
    // great looking techniques"). The puddles of 23 Sep were a shape painted on a slope ("they just look bad") - there was
    // no low spot for water to lie in. Now there is: a bumpy strip's potholes are real bowls in the ground the wheels and
    // this mesh stand on (26b_strip_micro.js), and the water in them is THAT field's water (pvPuddle = puddleAt, line for
    // line), filled by the soil's wetness (uPavWet: DIRT-DUST's SOIL_WET, shared by every pavement). What makes it read:
    // a LEVEL surface (the normal is the world's up, not the bowl's - the sky reflects flat, below), the bed darkened under
    // silty water and darker with depth, near-mirror roughness (the env map's sky and the sun's glint), a shoreline
    // anti-aliased by the depth's own footprint (no stair-step at any distance), and a damp ring of dark, smoother soil
    // round it. Soft strips only (gravel, dirt, sand); grass with the grass step.
    float pudA = 0.0;
    if (!road && !paved && !grassy && (cls < 5.5 || cls > 6.5) && uMicro2.w > 0.5 && uMicro.w > 0.0 && uPavWet > 0.25) {   // (WS-141: no water lies in a snow strip's bowls)
      float fill = clamp((uPavWet - 0.25) / 0.6, 0.0, 1.0) * uMicro.w;
      vec2 pw = gMicH.yz;                                                 // (the relief's pvHoles: the same water, the same ring)
      float ringK = pw.y * wPav * fill;
      col *= 1.0 - 0.3 * ringK; rough = mix(rough, 0.6, ringK);   // (the user 10 Nov: damp earth darkens, it does not shine - 0.4 mirrored the low sun)
      // THE SHORE, SOFT (the user, 9 Nov 17:20: "make sure the border is not too harsh. That should be muddy water"): the
      // water comes in over its first 8 mm of depth, the line broken by a 6 cm noise, after a band of wet, glossy mud
      float shore = pw.x + 0.003 * (pvNoise(P / 0.06 + seed * 5.0) - 0.5);
      float mudK = smoothstep(-0.004, 0.004, shore) * (1.0 - smoothstep(0.004, 0.012, shore)) * wPav;
      col *= 1.0 - 0.32 * mudK; rough = mix(rough, 0.5, mudK);    // (10 Nov: 0.18 made the wall above the water a bright wavy band - "water with bumps")
      // THE WATERLINE (10 Nov): a thin dark wet line on the earth side of the shore, 2 mm of depth wide - the edge reads as water meeting earth
      float wl = (1.0 - smoothstep(0.0, 0.002 + fwidth(shore), -shore)) * step(shore, 0.0) * wPav;
      col *= 1.0 - 0.35 * wl;
      pudA = smoothstep(0.0, max(fwidth(pw.x) * 1.5, 0.003), shore) * wPav;   // (10 Nov: a crisper edge, 8 -> 3 mm of depth)
      if (pudA > 0.0) {
        float dz = clamp(pw.x / 0.05, 0.0, 1.0);
        // WATER, NOT MUD (the user, 9 Nov 21:40: the puddles "do not look wet ... make them a little bit more reflective"): the
        // wet strip around already shines, so a puddle reads only by being what water is - dark under (the light goes in, the
        // silt swallows it: 0.16 read as wet earth) and a near-mirror, the sky's reflection its whole look
        vec3 murk = vec3(0.065, 0.05, 0.035);                                 // muddy water, deep: brown-black, the bed gone within 5 cm
        col = mix(col, mix(col * 0.35, murk, 0.55 + 0.45 * dz), pudA);
        // (11 Nov stills: a film under ~3 mm took the mirror with the ground's grain still in its normal - a glitter, neither wet earth
        //  nor flat water) the mirror and the level normal come in only as the water deepens: pudA cubed
        // (13 Nov stills: pale, hard-edged ribbons - the mirror began at 3 mm, a bright sky line at every film's edge) the mirror
        // comes in over 2-20 mm of depth, the shallow edge dark muddy water, and it is murky water's 0.05, not glass
        float pdk = pudA * pudA * pudA * smoothstep(0.1 * uLookS.w, uLookS.w, pw.x);   // (sfPudMirror)
        rough = mix(rough, 0.05, pdk);
      }
    }
    // ---- the normal into the world, the roughness, the alpha
    vec3 T = normalize(vPavT), Ng = normalize(vPavNg), Bv = normalize(cross(Ng, T));
    vec3 nTn = normalize(vec3(nT.xy * nrmK, max(nT.z, 0.2)));
    gPavN = normalize(T * nTn.x + Bv * nTn.y + Ng * nTn.z);
    // (11b) the water is LEVEL: its normal the world's up, a breath of ripple (a 25 cm and an 8 cm noise, 1-2 %) so the sky
    // it mirrors is not glass
    if (pudA > 0.0) {
      // (10 Nov, the user: "water is flat by definition, and yours is wavy": 3 % from a 25 and an 8 cm noise broke a low sun's
      //  mirror into streaks - now 0.4 % over 40 cm: still water, a breath of air)
      vec2 rp = vec2(pvNoise(P / 0.4 + seed * 13.0), pvNoise(P / 0.4 + seed * 13.0 + 7.3)) - 0.5;
      gPavN = normalize(mix(gPavN, normalize(vec3(rp.x * 0.004, 1.0, rp.y * 0.004)), pudA * pudA * pudA));
    }
    gPavR = clamp(rough, mix(0.03, 0.015, pudA * pudA * pudA), 1.0);   // (11b: the water smoother than any ground)
    // THE SPECULAR ANTI-ALIAS (G1047, the ground's: splat_ground uSFilt.y): the roughness floor grows with the
    // pixel's footprint (sqrt of metres a pixel), so a relief finer than the pixel cannot throw the sun's lobe about
    if (uSpec.z > 0.0) gPavR = max(gPavR, min(1.0, uSpec.z * sqrt(length(fw))));
    // THE FADE TO ALPHA (the user, three times): the mesh is the pavement and its band; past the band
    // it goes to nothing over fadeW metres - the ground under it is the world's, never this mesh's
    // grass - and the fade always fits inside the shoulder (a 3 m road shoulder fades over 2 m)
    float fade1 = shW, fade0 = clamp(min(bandW + 0.3, shW - max(uEdge.w, 0.6)), 0.0, shW - 0.3);
    gPavA = 1.0 - smoothstep(fade0, fade1, -dE);
    gPavA = mix(wPav, gPavA, clamp(vPavSh, 0.0, 1.0));
    if (sideFade) {
      // THE SIDE (G660): the surface's own colour going to alpha past the (chipped) edge; a soft edge is
      // already a torn fade and keeps it
      // G1392: every class's side starts at its surface type's alpha (the soft and grass default 0: the torn edge alone)
      float sideA = uSide.z * (1.0 - smoothstep(0.0, uSide.y, -(eEdge + dEb - dE)));   // (WS-113: from the bare sides' edge; dEb - dE 0 without them)
      gPavA = max(wPav, sideA * clamp(vPavSh, 0.0, 1.0));
    }
    if (dE < 0.0 && uKeepN > 0) gPavA *= pvKeep(vPavW.xz);
    // THE JUNCTIONS (G981): a road or an apron over a strip hands over to it 0.8-2.5 m inside the strip's box (the
    // strip's chipped edge stays covered); a road END carried onto an apron fades over its last metres
    if (uSide.w > 0.5 && uKeepN > 0) gPavA *= 1.0 - smoothstep(0.8, 2.5, pvInside(vPavW.xz));
    if (road && !isPoly) {
      if (uRoadEnd.x > 0.0) gPavA *= smoothstep(0.0, uRoadEnd.x, u);
      if (uRoadEnd.y > 0.0) gPavA *= smoothstep(0.0, uRoadEnd.y, 2.0 * halfL - u);
    }
    // A GRASS ROAD IS THE WORLD'S GRASS WITH TRACKS IN IT: the mesh shows only where the wheels wore
    // it (the ruts, the compacted band, the tread). A grass STRIP is its own mown lawn over its whole declared width
    // (G1391: it kept 45 % of its lawn, over a ground of grass, so only the worn band a third of its width read - the
    // "very thin" grass runway); its colour against the island's grass is the runway look's (grBright / grTint)
    if (grassy && road) { float worn = clamp(rut * 1.3 + wheel + tread * 0.6, 0.0, 1.0); gPavA *= worn; }
    // G2570: A GRASS STRIP WEARS THE GROUND (pavement.js grMatch): its lawn gives way to the island's ground under it, the mesh keeping
    // its worn tracks (their own grass-with-soil colour) and a faint mown wash over its width - the strip's luminance, warmed
    // (lighter, yellower, less saturated) at uStain.w alpha. uMacro.w 0: the strip's own lawn, as before
    // A GRASS STRIP IS A TRAIL THROUGH THE TUNDRA (DIRT-STRIP; the user 10 Nov on Skyline Altiport: "green in the ruts, it makes no
    // sense ... wouldn't be plowed fully with tyre marks ... more like bare, with some rocks, and a little greenery", then with two
    // tundra photos: "a lot of little grassy plants ... the bicycle image is interesting because you see a dirt trail"): where the
    // wheels go the plants are worn away to the gravel - two bare tracks at the fleet's wheels (the compacted lanes), their edges
    // ragged where the plants creep back (a 35 cm and a 2.2 m noise); between and beside them the island's own ground. No lawn,
    // no mown wash; the coarse slot (gravelF) is the trail's grit
    if (grassy && !road && uMacro.w > 0.0) {
      float edgeN = pvNoise(uvS / 0.35 + 31.0) * 0.6 + pvNoise(uvS / 2.2 + 17.0) * 0.4;
      // (10 Nov 03:50 stills: the first trail read as a white road of many streaks with a dashed tail-wheel line) - only the
      // MAIN lanes (the fainter passes and the tail wheel stay under the threshold), and the gravel at the ground's own
      // brightness, grey-brown: the set's detail scaled to the luminance under it
      // (10 Nov, the user: "the ruts don't blend in nicely and they lack detail, readability and individuality") ALONG the strip the
      // worn lanes widen and narrow (a 45 m and a 140 m noise), run together into one bare patch where both are high (a turning
      // spot), go grassed-over for short stretches (a 9 m noise); ACROSS, a band of dark bare soil (the plants worn off) round the
      // packed gravel, so a track fades into the tundra instead of ending on a cut line; IN it small stones (2-5 cm, 0.22 m cells)
      float wv = pvNoise(vec2(u / 45.0, seed + 21.0)) * 0.65 + pvNoise(vec2(u / 140.0, seed + 23.0)) * 0.35;
      float gap = smoothstep(0.62, 0.8, pvNoise(vec2(u / 9.0, seed + 29.0)));
      float merge = smoothstep(0.62, 0.82, wv) * exp(-v * v / 3.2);
      // (13 Nov, Skyline up close: "too many even stripes" - each single pass's line crossed the thresholds) the trail is the worn
      // LANES (wheel: the passes' density across), the single passes a faint share
      float trS = clamp(wheel * 1.2 + rut * 0.3 + tread * 0.15, 0.0, 1.0) + 0.45 * (wv - 0.5) + 0.6 * merge - 0.35 * gap + 0.35 * (edgeN - 0.5);
      float soil = smoothstep(0.3, 0.58, trS), trail = smoothstep(0.55, 0.85, trS);
      // THE TUNDRA ROUND IT (the user 12 Nov, Skyline: "the transparent surrounding don't work. Nothing blends, it's really just
      // slapped there ... convincing surrounding in the greenery setting, but well done, not lawn grass, then integrate with the
      // ruts ... less bright, more earth color"): the strip no longer shows the island's lawn through a hole round a pale band -
      // it DRAWS its tundra over its whole width and fades it out over the torn side (a ragged, wide margin): a mosaic of the
      // ground's own green split into dark moss / crowberry, dry ochre sedge, rust bearberry, pale lichen specks and bare earth
      // scuffs (3-8 m patches, 0.4-1.2 m breakup), stronger toward the trail, so the tracks sit IN the tundra
      const vec3 LW = vec3(0.2126, 0.7152, 0.0722); float lum = dot(col, LW);
      // (06:10 stills: multiples of the lawn stayed lawn, and one octave through sharp steps drew squares) - an ABSOLUTE tundra
      // palette near the island's own grey-green, rotated fbm, soft steps
      const mat2 RT = mat2(0.8, -0.6, 0.6, 0.8); vec2 q = RT * uvS, q2 = RT * q;
      float m1 = pvFbm(q / 3.1 + seed * 1.7 + 41.0), m2 = pvFbm(q2 / 1.2 + 43.0), m3 = pvFbm(q / 0.45 + 47.0), m4 = pvFbm(q2 / 7.5 + seed + 53.0);
      float near = 1.0 - smoothstep(0.0, max(halfW, 4.0) + 0.6 * shW, abs(v) + 2.5 * (m4 - 0.5));   // the mosaic strongest at the trail
      vec3 tun = mix(vec3(0.072, 0.086, 0.046), vec3(0.165, 0.15, 0.085), smoothstep(0.4, 0.62, m1));   // moss / crowberry -> dry sedge
      tun = mix(tun, vec3(0.13, 0.075, 0.048), smoothstep(0.52, 0.66, m4) * 0.7);                         // rust bearberry
      tun = mix(tun, vec3(0.24, 0.245, 0.2), smoothstep(0.62, 0.74, m3) * 0.2);                           // lichen
      vec3 earthT = vec3(0.115, 0.09, 0.064) * (0.8 + 0.4 * m3);
      tun = mix(tun, earthT, smoothstep(0.56, 0.7, m2 * 0.6 + m3 * 0.4) * (0.2 + 0.5 * near));
      tun = mix(tun, col * 0.55, 0.12) * (0.8 + 0.4 * m3);
      float tunK = 0.85 + 0.15 * near;
      col = mix(col, tun, tunK); rough = max(rough, 0.85);
      if (soil > 0.004) {
        // the ruts IN EARTH, not paint: an absolute dark earth albedo, half the set's own contrast kept (the old per-pixel match to
        // the lawn's brightness made them pale and flat), the bare soil feathering into the plants through the 0.45 m breakup
        Smp f = pvSet(4, uvS); float sk = soil * (1.0 - trail) * smoothstep(0.15, 0.55, soil + 0.5 * (m3 - 0.5));
        vec3 dirt = f.c.rgb * sqrt(0.06 / max(dot(f.c.rgb, LW), 0.02)) * vec3(1.1, 0.93, 0.7);   // its lum = sqrt(0.105 x its own)
        col = mix(col, dirt, sk); nT = mix(nT, f.n.xyz, sk * 0.7); rough = mix(rough, f.n.a, sk);
        Smp g = pvSet(1, uvS);
        vec3 grit = g.c.rgb * sqrt(0.07 / max(dot(g.c.rgb, LW), 0.02)) * vec3(1.08, 0.94, 0.74) * (0.88 + 0.24 * edgeN);
        grit = mix(grit, dirt, 0.5);   // packed earth with grit in it, not a gravel road
        col = mix(col, grit, trail); nT = mix(nT, g.n.xyz, trail); rough = mix(rough, g.n.a, trail);
        vec2 pc = floor(uvS / 0.22), ph = pvHash2(pc + seed * 3.1);
        if (ph.x < 0.4 * trail) { vec2 pq = (pc + 0.25 + 0.5 * pvHash2(pc + seed * 5.7 + 11.0)) * 0.22 - uvS; float pr = 0.01 + 0.015 * ph.y;
          float pbV = (1.0 - smoothstep(0.7 * pr, pr, length(pq * vec2(1.0, 1.0 + 0.6 * ph.y)))) * smoothstep(0.5, 1.5, pr / max(fwidth(uvS.x), 1e-4));
          col = mix(col, vec3(0.3, 0.285, 0.26) * (0.7 + 0.6 * ph.x / 0.4) * min(lum / 0.18, 1.6), pbV * 0.9); }
      }
      // THE TRACK, NOT THE STRIP (the user 15 Nov, Skyline: "the track is too wide, and the sides have to do too heavy lifting ...
      // some blending of the sides with the texture around (and below), so the surrounding texture keep penetrating the sides until
      // the ruts? Or simply reducing the width of the track to only include a couple of meters of side track"): the drawn tundra
      // stands opaque only round the worn lanes (their half-track + 0.7 m) and fades over ~2 m into the island's ground under it,
      // its edge ragged (a 7.5 m and a 1.2 m noise) and wider where the lanes run together; past that the island's own ground (its
      // grass field) up to the trail. The strip's torn side still caps it (a short strip's ends). Was: opaque over the whole width
      vec3 RLg = pvRutLaw(halfW);   // (WS-113: the trail is the band's)
      float tReach = (uTile2.w > 0.0 ? abs(v) * RLg.x - RLg.y : abs(v)) - (PV_FLEET_MEAN + uLookG.x) + 1.6 * (m4 - 0.5) + 0.7 * (m2 - 0.5) - 0.8 * merge;   // (grTrackW)
      float trackA = 1.0 - smoothstep(0.0, uLookG.y, tReach);   // (grTrackFade)
      float sideA = smoothstep(-0.9 * shW, 0.2 * shW, dEb + 1.6 * shW * (m4 - 0.5) + 0.8 * (m2 - 0.5));   // (WS-113: dEb, the bare sides' edge)
      gPavA = mix(gPavA, max(soil, min(trackA, sideA)) * gPavA, uMacro.w);
    }
    // WS-141 A SNOW STRIP IS THE GROUND'S OWN SNOW, GROOMED (pavement.js snMatch; the user 30 Nov on Ardent Altiport: "the snow
    // material for the runway is rubbish, it absolutely does not blend" - an olive rectangle, paint laid on the snow). The ground
    // under a matched snow strip is not sunk and draws its own snow (the snow layer, the splat's snow set): the mesh lets it through
    // and draws only what the traffic and the wind made of it - the groomed WASH over the running surface (the class's packed snow,
    // a shade greyer than the ground's, smoother) faded over a ragged snEdge, the passes pressed in, the DRIFTS where the ground's
    // fresh snow lies back over the sides (more on the windward one, lobed along the strip, a soft lip catching the light toward the
    // middle), the paint faint. THE COVER is the ground's snow layer's own law (render_world snowA: the snowline +- 60 m, shed off
    // 25-40 deg slopes) - under it the strip is the bare ground with its passes pressed in earth
    if (cls > 5.5 && cls < 6.5 && (!road || isPoly) && uMacro.w > 0.0) {   // (a strip, or a snow platform: a material polygon)
      const vec3 LWs = vec3(0.2126, 0.7152, 0.0722);
      float slS = acos(clamp(abs(Ng.y), 0.0, 1.0));
      float cover = smoothstep(uSnow.w - 60.0, uSnow.w + 60.0, vPavW.y) * (1.0 - smoothstep(0.436, 0.698, slS));
      // the wash's torn edge: a 13 m wander along, a 2.4 m and a 0.6 m breakup; dE is the box's, so the ends tear the same
      float eN = pvNoise(uvS / 0.6 + 31.0) * 0.55 + pvNoise(uvS / 2.4 + 17.0) * 0.45;
      float eL = pvNoise(vec2(u / 13.0, seed + 71.0));
      float eS = dEb + uSnow.y * (1.1 * (eL - 0.5) + 0.6 * (eN - 0.5));   // (WS-113: dEb)
      float washA = smoothstep(-0.25 * uSnow.y, uSnow.y, eS) * uSnow.x;
      // the passes (the soft path's lanes, ruts and tread: their colour already the packed tracks')
      float trkA = clamp(wheel * 1.1 + rut * 0.6 + tread * 0.3, 0.0, 1.0) * smoothstep(-0.5, 1.0, eS);
      // the drifts: lobes off the sides (an 11 m and a 3.7 m noise along), the windward side's reach x1, the lee's x0.45
      float wSide = step(0.0, v * (pvHash(vec2(seed, 7.0)) > 0.5 ? 1.0 : -1.0));
      float lobe = pvNoise(vec2(u / 11.0, seed + 61.0 + 5.0 * wSide)) * 0.65 + pvNoise(vec2(u / 3.7, seed + 67.0 + 3.0 * wSide)) * 0.35;
      float reach = uSnow.z * mix(0.45, 1.0, wSide) * smoothstep(0.3, 0.75, lobe);
      float dIn = (isPoly ? dE : halfW - abs(v)) + 0.6 * (eN - 0.5);   // (a strip's sides; a polygon's every edge)
      float drift = reach > 0.05 ? 1.0 - smoothstep(0.5 * reach, reach + 0.05, dIn) : 0.0;
      float lip = drift * (1.0 - drift) * 4.0 * smoothstep(0.0, 1.0, uSnow.z);
      float aSnow = max(max(washA, trkA * 0.85) * (1.0 - 0.9 * drift), lip * 0.5);
      col = mix(col, col * 1.12, lip);                                         // the lip: fresh snow, the light on it
      // under the snowline: the bare ground, its passes pressed in earth (the luminance of a dark soil, the set's grain kept)
      vec3 earth = col * sqrt(0.05 / max(dot(col, LWs), 0.02)) * vec3(1.1, 0.93, 0.72);
      col = mix(earth, col, cover);
      float a = mix(trkA * 0.8, aSnow, cover);
      a = mix(a, min(a, 0.15), paint);                                         // the paint faint on snow
      if (dE < 0.0 && uKeepN > 0) a *= pvKeep(vPavW.xz);
      gPavA = a * (1.0 - smoothstep(0.7 * shW, shW, -dE));
      // groomed snow: smoother than the set's grain, a soft sheen; the lip leaning toward the middle (Bv is +v)
      gPavN = normalize(mix(Ng, gPavN, mix(1.0, 0.45, cover)) - Bv * sign(v) * lip * 0.35 * cover);
      gPavR = mix(gPavR, clamp(gPavR, 0.55, 0.9), cover);
    }
    diffuseColor.rgb = col; diffuseColor.a = gPavA;
    gPavDbg = uPavDbg < 1.5 ? gPavN * 0.5 + 0.5 : uPavDbg < 2.5 ? vec3(gPavR) : uPavDbg < 3.5 ? vec3(wetK, 0.0, 0.0) : uPavDbg < 4.5 ? mk
      : uPavDbg < 5.5 ? vec3(wp, wb, wg) : uPavDbg < 6.5 ? vec3(clamp(dE / 10.0, 0.0, 1.0), clamp(-dE / shW, 0.0, 1.0), gPavA) : uPavDbg < 7.5 ? vec3(fract(laneTone * 4.0), joint, spall)
      : uPavDbg < 8.5 ? vec3(crack, dmg, pch) : uPavDbg < 9.5 ? vec3(rut, grassStripe, moss) : uPavDbg < 10.5 ? vec3(rubber, paint, damp) : uPavDbg < 11.5 ? vec3(wheel, tread, coarse + mixW * 0.5)
      : uPavDbg < 12.5 ? (dot(gMicDbg, vec3(1.0)) > 0.0 ? gMicDbg : col * 0.35) : col;   // (12: DIRT-STRIP's false colour - crowns orange, hollows blue, the ways' troughs red / magenta / brown / green, the stones white)
    }
  }`;
  GLSL.rough = `  float roughnessFactor = gPavR;`;
  GLSL.normal = `
  normal = normalize((viewMatrix * vec4(gPavN, 0.0)).xyz);`;
  GLSL.lights = `
  { float pvS = uSpec.x * smoothstep(0.85, 0.45, roughnessFactor); reflectedLight.directSpecular *= pvS; reflectedLight.indirectSpecular *= pvS; }`;
  GLSL.debug = `
  if (uPavDbg > 0.5) gl_FragColor = vec4(gPavDbg, 1.0);`;
  if (CEIL_ON) {
    const k = '    if (out0) { diffuseColor = vec4(0.0);';
    if (GLSL.map.split(k).length !== 2) throw new Error('PAV-CEIL: the exit line moved');
    GLSL.map = GLSL.map.replace(k, '    if (out0 || grassy) { diffuseColor = vec4(0.0);');   // PAV-CEIL: every grass pixel leaves here
  }
  if (ZERO_ON) {
    const k = '    diffuseColor.rgb = col; diffuseColor.a = gPavA;\n';
    if (GLSL.map.split(k).length !== 2) throw new Error('PAV-ZERO: the alpha line moved');
    GLSL.map = GLSL.map.replace(k, k + '    if (gPavA <= 0.0 && uPavDbg < 0.5) discard;   // PAV-ZERO: nothing to blend - no lights, no samples\n');
  }
  if (!MICRO_SHADER_ON) {
    const block = 'if (uMicro2.w > 0.5 && !grassy)';
    if (GLSL.map.split(block).length !== 2) throw new Error('Pavement micro diagnostic: source boundary changed');
    GLSL.map = GLSL.map.replace(block, 'if (false)');
  }

  // ---- THE TABLE (AS4b M4, G925): ONE MATERIAL FOR EVERY PAVEMENT, EACH STRIP'S VALUES A ROW OF DATA -------------
  // Until G925 every strip, road and apron carried a material of its own: the same program, but ~30 vec4 uniforms, the
  // grade/tint rows and 112 vec4 of marks and keep boxes (uMarkR/uMarkK[40], uSeg/uSegK[8], uKeepA/uKeepB[4]) uploaded
  // at every one of its draws, and three cannot merge two meshes that wear different materials. Now the values a
  // material held are a ROW of one RGBA32F texture (uPavT, PV.W texels a row) and every pavement wears ONE material:
  //   texels 0..30  the recipe/class vec4s, in PV_VEC's order (what applyOne writes - the rows are packed from the very
  //                 uniform objects the old material held, so the numbers are the same float32 either way)
  //   PV.K          cls, seed, halfW, halfL - what the geometry's aPavK carried (now exact: a texel is not interpolated)
  //   PV.N          uMarkN, uSegN, uKeepN
  //   PV.G / PV.T   the 8 grade and 8 tint rows;  PV.KA / PV.KB the keep boxes;  PV.S / PV.SK the segments
  //   PV.MR / PV.MK the markings' rects and rules - THE MARKINGS ATLAS: a strip's paint is its row's last 80 texels
  // The row is picked by `aPavId`, a vertex attribute constant over a part, read through a FLAT varying (the provoking
  // vertex's value, never interpolated: G1046's lesson - a hash must never see an interpolated input) and rounded.
  // Because the material is one, the pavements MERGE (merge() below: whole parts, the overlapping ones together, grouped
  // within 1.5 km; the draw order kept inside each mesh).
  // The shader text is the shipped one: tableGLSL() derives it by anchored replacements (the uniform declarations
  // become globals, pvLoad() fills them from the row at the top of the chain, the array reads become texel reads), so
  // `?pave=old` draws exactly the pre-G925 program and the two cannot drift apart silently (GATE PAVEMENT 12).
  const PV_VEC = ['uLayer', 'uLayer2', 'uTile', 'uTile2', 'uHex', 'uMacro', 'uLane', 'uLane2', 'uCrack', 'uPatch', 'uMoss', 'uStain', 'uWet', 'uMark',
    'uPaint0', 'uPaint1', 'uRubber', 'uRubber2', 'uRut', 'uRut2', 'uRoad', 'uEdge', 'uEdge2', 'uDist', 'uSpec', 'uClass', 'uSoft', 'uSoft2', 'uMean', 'uSide', 'uRoadEnd', 'uMicro', 'uMicro2', 'uMicro3', 'uLookS', 'uLookG', 'uSnow'];   // (uMicro: DIRT-STRIP's puddles, a row's last)
  if (NOISE_ON) PV_VEC.push('uMicroCache');
  if (FIELD_ON) PV_VEC.push('uMicroField');
  if (WAY_ON) PV_VEC.push('uMicroWay');
  if (STATIC_ON) PV_VEC.push('uMicroStatic');
  const PV = { K: PV_VEC.length, N: PV_VEC.length + 1, G: PV_VEC.length + 2 };
  PV.T = PV.G + 8; PV.KA = PV.T + 8; PV.KB = PV.KA + NKEEP; PV.S = PV.KB + NKEEP; PV.SK = PV.S + NSEG; PV.MR = PV.SK + NSEG; PV.MK = PV.MR + NMARK; PV.E = PV.MK + NMARK; PV.W = PV.E + 1; PV.P = PV.W; if (PASS_ON) PV.W += 32;   // (PV.E .x: the part's shoulder width, POINTS36)   // (+ PAV-PASS: 16 passes x 2 texels, after the shoulder row)
  PV.M = PV.W; if (MASK_ON) PV.W += 8;   // (PAV-MASK: 32 bins x a 16-bit mask, 4 a texel; after the pass rows)
  // ?pave=old: every pavement its own material and mesh, as shipped before G925 (the A/B); default: the table
  const MODE = { table: true, ab: false };
  try { const q = typeof location !== 'undefined' && /[?&]pave=([^&]*)/.exec(location.search); if (q) { MODE.ab = true; MODE.table = !/^old$/i.test(decodeURIComponent(q[1])); } } catch (e) {}
  // ---- POINTS36 (World, 16 Dec 2026; the plan: flydiy-notes PAVEMENT-MEMORY-RETRO.md, step 1) -----------------------
  // ON BY DEFAULT since 21 Dec (A0, on Perf Lead's w3 probe: no GPU cost at 'low' or 'final', no picture moved, -102 MB of GL buffers);
  // ?pav36=0 turns it off (the 56-byte points as they were: the way back if a card misbehaves). It was off by default from 16 to 21 Dec.
  // A table pavement's point is 56 bytes: position 12, aPav 16 (u, v, dEdge, the shoulder's width), aPavT 12 (the tangent and the
  // shoulder's keep), normal 12, aPavId 4. By default it is 36, and the shader reads the same values:
  //   position  3 x float     as it was: the drawn surface is the wheels', to the bit
  //   aPav      2 x float     u, v as they were
  //   aPavT     4 x int16     [the tangent's angle / PI, the shoulder's keep, dEdge / P36.D, the row's number / 32767]
  //   normal    4 x int16     x, y, z, 0 (four: a 3 x int16 attribute has no native form on D3D11, ANGLE would widen it)
  // dEdge steps by 2 mm and stops at +-65.5 m (the shader's widest look inside an edge is 10 m, the shoulder's reach 20); the
  // shoulder's width is one number a part: the row's (PV.E). With ?pav36=0: the 56-byte points, as they were.
  // point36() makes them where a part takes its row (make, and the far form of a strip); point() reads either kind.
  const P36 = { on: !(typeof location !== 'undefined' && /[?&]pav36=0(?:&|$)/.test(location.search || '')), D: 65.534, N: 32767,
    // the shoulder's width out of the row's table ONCE A POINT, in the vertex shader (the table's own value, the same on every point of a
    // part): fetched a pixel it cost 0.9 ms of the GPU at Perf Lead's 'low' view (Gamer 5K, 3080, 21 Dec: near pavement filling the frame).
    // ?pav36vs=0 = the fetch a pixel, the A/B
    vs: !(typeof location !== 'undefined' && /[?&]pav36vs=0(?:&|$)/.test(location.search || '')) };
  const i16 = v => Math.round(Math.max(-1, Math.min(1, v)) * P36.N);
  const norm16 = N => { const n = N.length / 3, a = new Int16Array(n * 4); for (let i = 0; i < n; i++) { a[i * 4] = i16(N[i * 3]); a[i * 4 + 1] = i16(N[i * 3 + 1]); a[i * 4 + 2] = i16(N[i * 3 + 2]); } return a; };
  // the row's number on every point of a part, and the attributes the table does not carry dropped
  function tagRow(THREE, g, row) {
    const A = g.attributes, n = A.position.count;
    if (A.aPavK) g.deleteAttribute('aPavK'); if (A.uv) g.deleteAttribute('uv');
    if (!P36.on) { g.setAttribute('aPavId', new THREE.BufferAttribute(new Float32Array(n).fill(row), 1)); return g; }
    const pv = A.aPav.array, pt = A.aPavT.array, uv = new Float32Array(n * 2), t = new Int16Array(n * 4);
    let tx = NaN, tz = NaN, an = 0;   // (a part's neighbours share a tangent: one atan2 a station)
    for (let i = 0; i < n; i++) {
      uv[i * 2] = pv[i * 4]; uv[i * 2 + 1] = pv[i * 4 + 1];
      if (pt[i * 3] !== tx || pt[i * 3 + 2] !== tz) { tx = pt[i * 3]; tz = pt[i * 3 + 2]; an = i16(Math.atan2(tz, tx) / Math.PI); }
      t[i * 4] = an; t[i * 4 + 1] = i16(pt[i * 3 + 1]); t[i * 4 + 2] = i16(pv[i * 4 + 2] / P36.D); t[i * 4 + 3] = row;
    }
    g.setAttribute('aPav', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('aPavT', new THREE.BufferAttribute(t, 4, true));
    g.setAttribute('normal', new THREE.BufferAttribute(norm16(A.normal.array), 4, true));
    return g;
  }
  // the same point read back, whichever kind the geometry holds (the roads' far index, the probes, the gates)
  function point(g) {
    const A = g.attributes, p = A.aPav.array, t = A.aPavT.array, id = A.aPavId, N = A.normal ? A.normal.array : null;
    if (A.aPav.itemSize === 4) return { wide: true, u: i => p[i * 4], v: i => p[i * 4 + 1], d: i => p[i * 4 + 2], keep: i => t[i * 3 + 1], tx: i => t[i * 3], tz: i => t[i * 3 + 2], row: i => id ? id.getX(i) : -1, n: i => [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]] };
    return { wide: false, u: i => p[i * 2], v: i => p[i * 2 + 1], d: i => t[i * 4 + 2] / P36.N * P36.D, keep: i => t[i * 4 + 1] / P36.N, tx: i => Math.cos(t[i * 4] / P36.N * Math.PI), tz: i => Math.sin(t[i * 4] / P36.N * Math.PI), row: i => t[i * 4 + 3], n: i => [N[i * 4] / P36.N, N[i * 4 + 1] / P36.N, N[i * 4 + 2] / P36.N] };
  }
  // does it wear the table's row? (either kind)
  const hasRow = g => !!(g.attributes.aPavId || (g.attributes.aPav && g.attributes.aPav.itemSize === 2 && g.attributes.aPavT));
  // a strip moved (the soil's rung re-drapes a bumpy one): its normals again. Never computeVertexNormals on 16-bit normals - three
  // sums the faces' areas in the attribute itself, where they would be cut at 1
  function renormal(THREE, g) {
    const N = g.attributes.normal;
    if (!N || N.itemSize === 3) { g.computeVertexNormals(); return; }
    const w = new THREE.BufferGeometry(); w.setAttribute('position', g.attributes.position); w.setIndex(g.index); w.computeVertexNormals();
    N.array.set(norm16(w.attributes.normal.array)); N.needsUpdate = true;
  }
  let GLSLT = null;
  function tableGLSL() {
    const cachedNoise = noiseActive();
    const cachedFields = FIELD_ON && !fieldReference;
    const cachedWays = WAY_ON && !wayReference;
    const cachedStatic = STATIC_ON && !staticReference;
    if (GLSLT && GLSLT.cachedNoise === cachedNoise && GLSLT.cachedFields === cachedFields && GLSLT.cachedWays === cachedWays && GLSLT.cachedStatic === cachedStatic) return GLSLT;
    const T = {}, miss = [];
    T.cachedNoise = cachedNoise;
    T.cachedFields = cachedFields;
    T.cachedWays = cachedWays;
    T.cachedStatic = cachedStatic;
    const rep = (s, a, b) => { if (s.indexOf(a) < 0) { miss.push(a.slice(0, 80)); return s; } return s.split(a).join(b); };
    T.vertex = rep(rep(GLSL.vertex, 'attribute vec4 aPavK;', 'attribute float aPavId;'), 'varying vec4 vPavK;', 'flat varying float vPavId;');
    T.vertexBody = rep(GLSL.vertexBody, 'vPavK = aPavK;', 'vPavId = aPavId;');
    if (P36.on) {   // POINTS36: the same varyings, out of the 36-byte point
      T.vertex = rep(T.vertex, 'attribute vec4 aPav; attribute float aPavId; attribute vec3 aPavT;', 'attribute vec2 aPav; attribute vec4 aPavT;' + (P36.vs ? ' uniform highp sampler2D uPavT;' : ''));
      T.vertexBody = rep(T.vertexBody, 'vPav = aPav;', P36.vs ? `vPav = vec4(aPav, aPavT.z * ${P36.D}, texelFetch(uPavT, ivec2(${PV.E}, int(floor(aPavT.w * ${P36.N}.0 + 0.5))), 0).x);` : `vPav = vec4(aPav, aPavT.z * ${P36.D}, 0.0);`);
      T.vertexBody = rep(T.vertexBody, 'vPavId = aPavId;', `vPavId = floor(aPavT.w * ${P36.N}.0 + 0.5);`);
      T.vertexBody = rep(T.vertexBody, 'vec4(aPavT.x, 0.0, aPavT.z, 0.0)', 'vec4(cos(aPavT.x * 3.14159265359), 0.0, sin(aPavT.x * 3.14159265359), 0.0)');
    }
    let c = cachedNoise ? PAVEMENT_NOISE_CACHE.patch(GLSL.common) : GLSL.common;
    if (cachedNoise) c = c.replace('\nuniform vec4 uMicroCache;', '');
    if (cachedFields) c = PAVEMENT_FIELD_CACHE.common(c,{bytes:FIELD_BYTE}).replace('\nuniform vec4 uMicroField;', '');
    if (cachedWays) c = PAVEMENT_WAY_CACHE.patch(c).replace('\nuniform vec4 uMicroWay;', '');
    if (cachedStatic) c = PAVEMENT_STATIC_CACHE.patch(c).replace('\nuniform vec4 uMicroStatic;', '');
    // THE ROW'S VALUES ARE READ WHERE THEY ARE USED: each former uniform vec4 is a macro for its texel (#define uLane
    // PVT(6)), the grade/tint rows are read inside pvFetch - nothing held in a register across the chain. (Loaded once
    // into globals at the top, ~30 vec4 stayed live through the whole shader: measured +0.3 ms of pavement GPU at the
    // stand, +0.5 ms once packed tighter - register pressure, not texel reads; tools/pave_ab.js, G928.) A texel read
    // twice in a block is one cached read; the uniforms' own cost was a constant buffer, this is the texture cache.
    c = rep(c, '\nuniform vec4 ' + PV_VEC.slice(0, 28).join(', ') + ';', '');
    c = rep(c, '\nuniform vec4 uGrade[8], uTint[8];', '');
    c = rep(c, '\nuniform vec4 uMean;', '');
    c = rep(c, '\nuniform vec4 uMicro, uMicro2, uMicro3, uLookS, uLookG, uSnow;', '');   // (DIRT-STRIP) a row's texel like the rest
    c = rep(c, '\nuniform int uMarkN, uSegN;', '\nint uMarkN, uSegN;');
    c = rep(c, `\nuniform vec4 uMarkR[${NMARK}], uMarkK[${NMARK}], uSeg[${NSEG}], uSegK[${NSEG}];`,
      '\nuniform highp sampler2D uPavT;\nint gPavRow; float gSegHW;\n#define PVT(i) texelFetch(uPavT, ivec2(i, gPavRow), 0)\n' + PV_VEC.map((n, i) => '#define ' + n + ' PVT(' + i + ')').join('\n'));
    c = rep(c, `\nuniform vec4 uSide, uRoadEnd; uniform int uKeepN; uniform vec4 uKeepA[${NKEEP}], uKeepB[${NKEEP}];`, '\nint uKeepN;');
    // the slot's grade and tint: read ONCE per set in pvSet (pvFetch is reached only through pvSet -> pvTile, 3-4 samples a set)
    c = rep(c, '\n#define PVT(i)', '\nvec4 gGr, gTn;\n#define PVT(i)');
    c = rep(c, '  vec4 g = uGrade[slot];', '  vec4 g = gGr;');
    c = rep(c, 'uTint[slot].rgb', 'gTn.rgb');
    c = rep(c, '  gRot = (slot == 0 || slot == 1 || slot == 5) ? uHex.w : (slot == 4 ? 0.0 : 1.5708);',
      `  gRot = (slot == 0 || slot == 1 || slot == 5) ? uHex.w : (slot == 4 ? 0.0 : 1.5708);\n  gGr = PVT(${PV.G} + slot); gTn = PVT(${PV.T} + slot);`);
    c = rep(c, 'varying vec4 vPav; varying vec4 vPavK;', 'varying vec4 vPav; flat varying float vPavId;');
    c = rep(c, 'vec4 A = uKeepA[i], B = uKeepB[i];', `vec4 A = PVT(${PV.KA} + i), B = PVT(${PV.KB} + i);`);
    // THE MARKS' EARLY OUT (the same coverage, bit for bit): a mark is bounded by its rect (a rule's too: [u0, uEnd] x
    // [v0, v1]) and pvBox is exactly 0 a footprint outside it, so a pixel outside skips the mark's second texel and its
    // box (the max() that gathers the marks does not care which are skipped); a segment is exactly 0 once its distance
    // passes the row's widest half-width (PV.N .w) plus the footprint. Without it the table's texel reads in the paint
    // loops cost the pavement +0.6 ms of GPU at the stand (tools/pave_ab.js, G928)
    c = rep(c, 'vec4 Rr = uMarkR[i]; vec4 K = uMarkK[i];', `vec4 Rr = PVT(${PV.MR} + i);\n    if (p.x < Rr.x - fw.x || p.x > Rr.y + fw.x || p.y < Rr.z - fw.y || p.y > Rr.w + fw.y) continue;\n    vec4 K = PVT(${PV.MK} + i);`);
    c = rep(c, 'vec4 S = uSeg[i]; vec4 K = uSegK[i];', `vec4 S = PVT(${PV.S} + i);`);
    c = rep(c, '    float d = distance(p, a + ab * t), hw = K.x * 0.5, f = max(fw.x, fw.y);',
      `    float d = distance(p, a + ab * t), f = max(fw.x, fw.y);\n    if (d >= gSegHW + f) continue;\n    vec4 K = PVT(${PV.SK} + i); float hw = K.x * 0.5;`);
    // the row picked, and its counts (the loops' bounds) read once, at the top of the chain
    c += '\nvoid pvLoad() {\n  gPavRow = int(vPavId + 0.5);' +
      `\n  vec4 pvN = PVT(${PV.N}); uMarkN = int(pvN.x + 0.5); uSegN = int(pvN.y + 0.5); uKeepN = int(pvN.z + 0.5); gSegHW = pvN.w;\n}`;
    T.common = c;
    T.map = rep(GLSL.map, 'float cls = floor(vPavK.x + 0.5), seed = floor(vPavK.y * 37.0 + 0.5) / 37.0, halfW = vPavK.z, halfL = vPavK.w;',
      `pvLoad(); vec4 pvK = PVT(${PV.K});   // G925: the row (the table), cls/seed/halfW/halfL exact per part\n    float cls = floor(pvK.x + 0.5), seed = floor(pvK.y * 37.0 + 0.5) / 37.0, halfW = pvK.z, halfL = pvK.w;`);
    if (P36.on && !P36.vs) { T.map = rep(T.map, 'dE = vPav.z, shW = vPav.w;', 'dE = vPav.z, shW;   // POINTS36: the width is the row\'s'); T.map = rep(T.map, 'halfW = pvK.z, halfL = pvK.w;', `halfW = pvK.z, halfL = pvK.w; shW = PVT(${PV.E}).x;`); }
    if (cachedNoise) T.map = T.map.replace('if (uMicro2.w > 0.5 && !grassy) {', 'if (uMicro2.w > 0.5 && !grassy) {\n        gMicroHeader = int(uMicroCache.x + 0.5);');
    if (cachedFields) T.map = PAVEMENT_FIELD_CACHE.map(T.map);
    if (MASK_ON) {   // PAV-MASK: the pixel's bin's mask, once, before the loop; a clear bit skips the pass before its read (LEAN only)
      T.map = rep(T.map, '        vec3 RL = pvRutLaw(halfW);   // (WS-113: (1, 0, today\'s) unless the strip sets its rut band)\n', `        vec3 RL = pvRutLaw(halfW);   // (WS-113: (1, 0, today's) unless the strip sets its rut band)\n        int pvMask = 65535; { float vb = halfW + 6.0; if (abs(v) < vb) { int b = int(clamp(floor((v + vb) / (2.0 * vb) * 32.0), 0.0, 31.0)); vec4 mt = PVT(${PV.M} + b / 4); int j = b - (b / 4) * 4; pvMask = int((j == 0 ? mt.x : (j == 1 ? mt.y : (j == 2 ? mt.z : mt.w))) + 0.5); } }   // PAV-MASK\n`);
      T.map = rep(T.map, '          if (fk >= uRoad.x) continue;\n', '          if (fk >= uRoad.x) continue;\n          if (PV_LEAN && ((pvMask >> int(fk)) & 1) == 0) continue;   // PAV-MASK: this pass cannot reach the bin\n');
    }
    if (PASS_ON) {   // PAV-PASS: the pass's eight hashes from the row (pack, passHashes) - the same values in the same places, made once
      T.map = rep(T.map, '          vec4 h = vec4(pvHash(vec2(fk, sd + 1.0)), pvHash(vec2(fk + 0.37, sd + 2.0)), pvHash(vec2(fk + 0.61, sd + 3.0)), 0.0);\n'
        + '          vec4 h2 = vec4(0.0, 0.0, pvHash(vec2(fk + 0.71, sd + 7.0)), 0.0);\n'
        + '          if (!PV_LEAN) h2.w = pvHash(vec2(fk + 0.47, sd + 8.0));\n'
        + '          if (!PV_LEAN || h.z < 0.3) { h.w = pvHash(vec2(fk + 0.13, sd + 4.0)); h2.x = pvHash(vec2(fk + 0.83, sd + 5.0)); h2.y = pvHash(vec2(fk + 0.29, sd + 6.0)); }   // (LEAN: a turning pass\'s alone)\n',
        `          vec4 h = PVT(${PV.P} + 2 * int(fk)), h2 = PVT(${PV.P} + 2 * int(fk) + 1);   // PAV-PASS: the row's\n`);
      T.map = rep(T.map, '          if (PV_LEAN) h2.w = pvHash(vec2(fk + 0.47, sd + 8.0));\n', '');
    }
    for (const k of ['rough', 'normal', 'lights', 'debug']) T[k] = GLSL[k];
    T.miss = miss;
    if (miss.length) console.error('pavement: the table shader lost ' + miss.length + ' anchor(s) - ' + miss.join(' | '));
    return (GLSLT = T);
  }
  // the table's hook: the same order as `hook`, the table text
  const hookT = sh => {
    if (typeof ATMO !== 'undefined') ATMO.inject(sh);
    Object.assign(sh.uniforms, sh._pavU);
    const G = tableGLSL();
    sh.vertexShader = G.vertex + '\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + G.vertexBody);
    sh.fragmentShader = detailText(G.common) + '\n' + sh.fragmentShader
      .replace('#include <map_fragment>', '#include <map_fragment>' + G.map)
      .replace('#include <roughnessmap_fragment>', G.rough)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + G.normal)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>' + G.lights)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>' + G.debug);
  };

  // ---- the material ------------------------------------------------------------
  // Every material carries its own uniform rows (a strip's marks, a class's layers) and every knob
  // of the recipe; set() writes the recipe into all of them. A handful of materials a scene, so a
  // loop over them is nothing, and no per-draw trick is needed to keep one program.
  const MATS = [];
  function applyAll(THREE) { for (const m of MATS) applyOne(THREE, m); }
  // a set's mean colour graded as the shader grades it (gain, tint, saturation): linear rgb, what the
  // eye sees of that set on average - the far tier's uMean and the cover ring's `col` (v1.17)
  function gradedMean(key, r, lib, satK, rg) {
    const g0 = rg || (r.grade && r.grade[key]) || [1, 1], g = satK === undefined || satK === 1 ? g0 : [g0[0], g0[1] * satK].concat(g0.slice(2)), t = g.length >= 5 ? g.slice(2, 5) : [1, 1, 1];
    const mean = (lib && lib.mean[key]) || ((typeof PAVEMENT_TEX_SETS !== 'undefined' && PAVEMENT_TEX_SETS[key] && PAVEMENT_TEX_SETS[key].mean) || [0.2, 0.2, 0.2]);
    const c = [mean[0] * g[0] * t[0], mean[1] * g[0] * t[1], mean[2] * g[0] * t[2]], l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    return [l + (c[0] - l) * g[1], l + (c[1] - l) * g[1], l + (c[2] - l) * g[1]];
  }
  // groundColor(cls, recipe): the drawn ground's linear colour beside a pavement of this class - its
  // BAND set (the cleared earth, the crushed stone) graded by the recipe (the premises' over the
  // module's); a tuft standing there takes it (the cover ring, v1.17)
  // REVEAL-HITCH (19 Oct): MEMOISED. The cover ring asks it for every tuft of a cell beside a pavement (render_world coverAt),
  // and each call deep-copied the whole module recipe (JSON parse + stringify): the first world frame after the roll-out
  // planted the stand's grass cells at ~100 ms of it, and ~50 ms of the garbage it left. The answer depends on the class, the
  // recipe given (a premises' pavement: the editor replaces it, never edits it in place - one answer per object), the
  // module's R, the look overlay LIVE and the shared library's means: GC_V moves whenever one of the last three does.
  let GC_V = 0;
  const GC_MEMO = new WeakMap(), GC_NONE = { v: -1, m: new Map() };
  function groundColor(cls, recipe) {
    let e = recipe && typeof recipe === 'object' ? GC_MEMO.get(recipe) : GC_NONE;
    if (!e) { e = { v: GC_V, m: new Map() }; GC_MEMO.set(recipe, e); }
    if (e.v !== GC_V) { e.v = GC_V; e.m.clear(); }
    if (e.m.has(cls)) return e.m.get(cls);
    const c = groundColor0(cls, recipe); e.m.set(cls, c); return c;
  }
  function groundColor0(cls, recipe) {
    const row = CLASS_DEF[cls]; if (!row) return null;
    const r = recipe ? Object.assign(JSON.parse(JSON.stringify(RECIPE)), recipe, { grade: Object.assign({}, RECIPE.grade, recipe.grade || {}) }) : R;
    const c = gradedMean(row.shoulder, r, SHARED, undefined, recolorGrade(row, 'shoulder', row.shoulder, SHARED)), lk = lookOf(cls, r);
    if (lk.match > 0.5) return null;   // G2570: a matched grass strip draws the ground itself - a tuft there takes the ground's (the cover ring's meanAt)
    return [c[0] * lk.side[0], c[1] * lk.side[1], c[2] * lk.side[2]];   // G1392: the side's look
  }
  // surfaceColor(cls): the drawn SURFACE's linear colour - its base set graded as the shader grades it (the look's
  // saturation), times the look's surface tint - what a wheel there raises as dust (DIRT-DUST, 10 Nov: the dust takes its
  // ground's colour). The module's recipe; memoised on GC_V as groundColor.
  const SC_MEMO = { v: -1, m: new Map() };
  function surfaceColor(cls) {
    if (SC_MEMO.v !== GC_V) { SC_MEMO.v = GC_V; SC_MEMO.m.clear(); }
    if (SC_MEMO.m.has(cls)) return SC_MEMO.m.get(cls);
    const row = CLASS_DEF[cls]; let c = null;
    if (row && row.base) { const lk = lookOf(cls, R), m = gradedMean(row.base, R, SHARED, lk.sat, recolorGrade(row, 'base', row.base, SHARED)); c = [m[0] * lk.surf[0], m[1] * lk.surf[1], m[2] * lk.surf[2]]; }
    SC_MEMO.m.set(cls, c); return c;
  }
  // SNOW-MUD LADDER (15 Nov): THE RUNG'S COLOUR, ONE LAW FOR THE DRAWN GROUND AND WHAT A WHEEL THROWS OF IT.
  // groundWxMult(cls, st) -> an rgb multiplier on the class's surface: 1 - dark (its water: dirt 30 %, grass 12 %, sand 10 % at
  // saturation - the sand a shade, the island around it does not darken), and a dirt toward the mud's own drawn colour by
  // its mud (the 'mud' class over the 'dirt' one, channel by channel); groundWxColor(cls, st): the class's surfaceColor times
  // it - the dust's and the mud's colour on that strip (app.js), so the projections are the ground they come off
  function groundWxMult(cls, st) {
    const b = 1 - Math.max(0, Math.min(0.9, (st && st.dark) || 0)), m = Math.max(0, Math.min(1, (st && st.mud) || 0));
    if (cls !== 'dirt' || m <= 0) return [b, b, b];
    const D = surfaceColor('dirt'), M = surfaceColor('mud');
    if (!D || !M) return [b, b, b];
    return [0, 1, 2].map(i => b + (M[i] / Math.max(1e-4, D[i]) - b) * m);
  }
  function groundWxColor(cls, st) { const c = surfaceColor(cls); if (!c) return null; const k = groundWxMult(cls, st); return [c[0] * k[0], c[1] * k[1], c[2] * k[2]]; }
  // groundWxTick(THREE, stateOf): EVERY weather pavement (a strip, an apron, a pad, a road whose look is a weather one: its make's
  // `wx`) on its rung - re-applied when the rung or its water (2 %) moves; a part another owner drives (render_world's strips,
  // which also re-drape) is skipped. The user, 15 Nov: "the aprons around should probably follow the same trend"
  function groundWxTick(THREE, stateOf) {
    for (const m of MATS) {
      const c = m.userData && m.userData.pavWx; if (!c || m.userData.pavWxOwned) continue;
      const st = stateOf(c); if (!st) continue;
      const key = st.rung + ':' + Math.round(st.S * 50) + ':' + (typeof GROUND_WX !== 'undefined' ? GROUND_WX.version : 0); if (m.userData.pavWxKey === key) continue;
      m.userData.pavWxKey = key; setGroundWx(THREE, m, st);
    }
  }
  // setGroundWx(THREE, part, st | null): a pavement part's rung (st: GROUND_WX.state's dark, mud, film, wear - copied); re-applied
  // (its row re-packed). The caller (render_world) calls it when the rung's numbers move, not every frame
  function setGroundWx(THREE, m, st) {
    if (!m || !m.uniforms) return false;
    m.userData.pavWxSt = st ? { dark: +st.dark || 0, mud: +st.mud || 0, film: +st.film || 0, wear: st.wear > 0 ? +st.wear : 1 } : null;
    applyOne(THREE, m);
    return true;
  }
  // ---- THE RUNWAY LOOK (G1392) -------------------------------------------------------------------------------
  // LIVE: the world look's overlay (look()), laid over every pavement's own recipe for the look's keys only
  let LIVE = null;
  // a hue (0..1) and how much of it -> an rgb multiplier whose mean is 1 (red at 0, green at 1/3, blue at 2/3)
  const tintRGB = (h, k) => [0, 1, 2].map(c => 1 + (k || 0) * Math.cos(2 * Math.PI * ((h || 0) - c / 3)));
  // lookOf(cls, r): the surface type's look in r (+ LIVE) - { g, surf: rgb, side: rgb, wear, sideW, sideA }
  function lookOf(cls, recipe) {
    const r = recipe || R, g = groupOf(cls), q = k => (LIVE && LIVE[g + k] !== undefined ? +LIVE[g + k] : (r[g + k] !== undefined ? +r[g + k] : RECIPE[g + k]));
    const mul = (b, h, k) => tintRGB(h, k).map(c => Math.max(0, c * b));
    const sw = q('SideW'), sa = q('SideA');
    const qa = k => (LIVE && LIVE[k] !== undefined ? +LIVE[k] : (r[k] !== undefined ? +r[k] : RECIPE[k]));   // (DIRT-STRIP look 3's keys)
    // (WS-141: no painted grass on a snow strip's ridge)
    const dirt = [Math.max(0, qa('sfMound')), Math.max(0, qa('sfCrownLift')), g === 'sn' ? 0 : Math.max(0, qa('sfGrassK')), Math.max(0.002, qa('sfPudMirror'))], trail = [Math.max(0, qa('grTrackW')), Math.max(0.1, qa('grTrackFade'))];
    const clsK = g === 'sf' && SOFT_K[cls] ? Math.max(0, qa(SOFT_K[cls])) : 1;   // (SOFT-LIFT: the soft class's own factor on the type's brightness)
    return { g, surf: mul(q('Bright') * clsK, q('Hue'), q('Tint')), side: mul(q('SideBright'), q('SideHue'), q('SideTint')), wear: Math.max(0, q('Wear')), sat: isFinite(q('Sat')) ? Math.max(0, q('Sat')) : 1,
      match: (g === 'gr' || g === 'sn') ? Math.max(0, Math.min(1, q('Match'))) : 0, mowA: g === 'gr' ? Math.max(0, Math.min(1, q('MowA'))) : 0,   // G2570 (WS-141: snow's too)
      snow: g === 'sn' ? [Math.max(0, Math.min(1, q('PackA'))), Math.max(0.5, q('Edge')), Math.max(0, q('Drift')), Math.max(0, q('DriftW'))] : [0, 0, 0, 0],   // WS-141
      dirt, trail, mudK: [Math.max(0, qa('sfMudMarks')), Math.max(0, qa('sfMudBump'))],   // (MUD, L40f)
      sideW: sw >= 0 ? sw : (g === 'pv' ? (r.sideW || 1.2) : (r.edgeSoft || 2.6)), sideA: sa >= 0 ? sa : (r.sideA === undefined ? 0.35 : r.sideA) };
  }
  const KNOB_MAX = {};
  for (const row of KNOBS) if (row.length > 1) KNOB_MAX[row[0]] = row[3];
  // the recipe a part is drawn with: its own (or the module's), its surface type's WEAR applied to the wear knobs
  function wornRecipe(r, lk) {
    if (Math.abs(lk.wear - 1) < 1e-9) return r;
    const o = Object.assign({}, r);
    for (const k of LOOK_WEAR[lk.g]) o[k] = Math.min(KNOB_MAX[k] !== undefined ? KNOB_MAX[k] : Infinity, (+r[k] || 0) * lk.wear);
    return o;
  }
  // look(THREE, o): the live overlay - an object of LOOK_KEYS (a key at undefined/null leaves it), null clears it;
  // returns the overlay. Every pavement in the page is re-applied (a row repack each: no rebuild)
  function look(THREE, o) {
    GC_V++;
    if (o === null) LIVE = null;
    else if (o && typeof o === 'object') {
      const n = Object.assign({}, LIVE);
      for (const k in o) if (LOOK_KEYS.indexOf(k) >= 0) { if (o[k] === undefined || o[k] === null || !Number.isFinite(+o[k])) delete n[k]; else n[k] = +o[k]; }
      LIVE = Object.keys(n).length ? n : null;
    } else return LIVE ? Object.assign({}, LIVE) : {};
    applyAll(THREE);
    return LIVE ? Object.assign({}, LIVE) : {};
  }
  // ---- THE ALPHA'S CPU TWIN (G1393): the shader's edge law, line for line, at a point of a strip or a road
  // (u along, v across, the noise ported from pvHash / pvNoise / pvFbm) - what tools/pavement_widths.js and GATE
  // PAVEMENT 16 measure the drawn width with. The ends and the keep boxes are left out (the census is across the middle).
  // Returns { a: the alpha, surf: the surface's own share (wPav) } - a grass ROAD's alpha is its tracks' (worn): `worn` true.
  const fr = x => x - Math.floor(x);
  const tHash = (x, y) => fr(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
  const tNoise = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const a = tHash(ix, iy), b = tHash(ix + 1, iy), c = tHash(ix, iy + 1), d = tHash(ix + 1, iy + 1); return (a + (b - a) * fx) + ((c + (d - c) * fx) - (a + (b - a) * fx)) * fy; };
  const tFbm = (x, y) => tNoise(x, y) * 0.5 + tNoise(x * 2.03 + 17.1, y * 2.03 + 17.1) * 0.3 + tNoise(x * 4.11 + 41.7, y * 4.11 + 41.7) * 0.2;
  function alphaTwin(o) {
    const r = o.recipe || R, cls = o.cls, paved = cls === 'concrete' || cls === 'asphalt', lk = lookOf(cls, r), u = o.u, v = o.v, halfW = o.halfW;
    const seed = Math.round((o.seed || 0) * 37) / 37, us = u + seed * 37, vs = v + seed * 91, dE = halfW - Math.abs(v);
    const eEdge = dE + r.edgeChip * (tNoise(u / 1.5, seed + 9) - 0.5) * 2;
    // (WS-113) the bare sides: a soft / grass strip's drawn edge at the rut band + bareSide (the shader's dEb)
    const dEb = !paved && !o.road && +r.bareSide >= 0 ? Math.min(dE, rutLaw(halfW, r.rutBand).half + +r.bareSide - Math.abs(v)) : dE;
    let wPav;
    if (paved) wPav = ss01(-0.05, 0.05, eEdge);
    else {
      const tc = Math.max(r.edgeChip, 0.1), soft = Math.max(0.3, Math.min(6, Math.min(lk.sideW, halfW * 0.6)));
      const e2 = dEb + soft * (0.9 * (tNoise(u / 15, seed + 19) - 0.5) * 2 + 0.7 * (tFbm(us / 4 + 23, vs / 4 + 23) - 0.5) * 2 + 0.35 * (tNoise(us, vs) - 0.5) * 2);
      wPav = Math.max(ss01(-soft * 1.1, soft * 0.5, e2), ss01(-tc, tc, dEb));
    }
    let a;
    if (o.side && (r.sideFade === undefined ? 1 : r.sideFade) > 0.5) a = Math.max(wPav, lk.sideA * (1 - ss01(0, lk.sideW, -(eEdge + dEb - dE))));
    else {
      const shW = o.shW !== undefined ? o.shW : shoulderFor(o.band, r), bandW = o.band;
      const f1 = shW, f0 = Math.max(0, Math.min(Math.min(bandW + 0.3, shW - Math.max(r.fadeW, 0.6)), shW - 0.3));
      a = 1 - ss01(f0, f1, -dE);
    }
    // (a grass road's alpha is its tracks', and so is a MATCHED grass strip's (G2570): the twin keeps the width law, the flag says so)
    return { a, surf: wPav, worn: (cls === 'grass' && (!!o.road || lk.match > 0)) || (cls === 'snow' && !o.road && lk.match > 0) };   // (WS-141: a matched snow strip's too - snowWashTwin)
  }
  // WS-141: THE SNOW WASH'S CPU TWIN - a matched snow strip's groomed wash alpha at (u, v) across its middle (the shader's eS / washA, line
  // for line; the drifts, the passes and the cover left out): what GATE PAVEMENT measures its edge's blend with. null on any other surface
  function snowWashTwin(o) {
    const r = o.recipe || R, lk = lookOf(o.cls, r);
    if (o.cls !== 'snow' || o.road || !(lk.match > 0)) return null;
    const u = o.u, v = o.v, halfW = o.halfW, seed = Math.round((o.seed || 0) * 37) / 37, us = u + seed * 37, vs = v + seed * 91, dE = halfW - Math.abs(v);
    const eN = tNoise(us / 0.6 + 31, vs / 0.6 + 31) * 0.55 + tNoise(us / 2.4 + 17, vs / 2.4 + 17) * 0.45, eL = tNoise(u / 13, seed + 71);
    const dEb = +r.bareSide >= 0 ? Math.min(dE, rutLaw(halfW, r.rutBand).half + +r.bareSide - Math.abs(v)) : dE;   // (WS-113: the bare sides)
    const eS = dEb + lk.snow[1] * (1.1 * (eL - 0.5) + 0.6 * (eN - 0.5));
    return ss01(-0.25 * lk.snow[1], lk.snow[1], eS) * lk.snow[0];
  }
  // (MUD, L40f) the settings tier's share of the mud's DRAWN detail: GFX's ground row - 'plain' (potato, laptop: the phones) 0.35,
  // 'lean' (current, its textured ground too: GFX.groundTier) 0.65, else 1. Read as a part is applied (a build, a look change); the felt relief never reads it
  function mudTier() { try { const G = typeof window !== 'undefined' && window.GFX && window.GFX.get ? window.GFX.get() : null, g = window.GFX && window.GFX.groundTier ? window.GFX.groundTier() : G && G.ground; return g === 'plain' ? 0.35 : (g === 'lean' ? 0.65 : 1); } catch (e) { return 1; } }
  function applyOne(THREE, m) {
    const U = m.uniforms, d = m.userData.pav, lib = m.userData.pavLib, cls = CLASS_DEF[d.cls];
    const lk = lookOf(d.cls, m.userData.pavRecipe || R), r = wornRecipe(m.userData.pavRecipe || R, lk);
    // a road's band is crushed stone where a runway's is the cleared bare ground (the pale band beside a road read as a halo)
    const keyOf = s => (s === 'shoulder' && d.road && cls.roadShoulder) ? cls.roadShoulder : cls[s];
    const lay = s => (lib.layerOf[keyOf(s)] !== undefined ? lib.layerOf[keyOf(s)] : 0), met = s => lib.metres[keyOf(s)] || 2;
    U.uLayer.value.set(lay('base'), lay('damage'), lay('shoulder'), lay('grass'));
    // .w of uLayer2 / uTile2 (WS-113, free until now): a soft or grass strip's bare sides (+ 1: 0 = out to the edge) and rut band
    // (m, 0 = today's law); 0 on every other pavement, so its row is as it was
    const bandStrip = !d.road && !d.poly && d.cls !== 'concrete' && d.cls !== 'asphalt';
    U.uLayer2.value.set(lay('tracks'), lay('moss'), lay('macro'), bandStrip && +r.bareSide >= 0 ? +r.bareSide + 1 : 0);
    U.uTile.value.set(met('base'), met('damage'), met('shoulder'), met('grass'));
    U.uTile2.value.set(met('tracks'), met('moss'), met('macro'), bandStrip && +r.rutBand > 0 ? +r.rutBand : 0);
    const SURF = { base: 1, damage: 1, tracks: 1, moss: 1, macro: 1 };   // (G3018: the surface's sets - the side and the grass keep their own)
    SLOTS.forEach((s, i) => { const g = recolorGrade(cls, s, keyOf(s), lib) || (r.grade && r.grade[keyOf(s)]) || [1, 1]; U.uGrade.value[i].set(g[0], SURF[s] && lk.sat !== 1 ? g[1] * lk.sat : g[1], 0, 0); const t = g.length >= 5 ? g.slice(2, 5) : [1, 1, 1]; U.uTint.value[i].set(t[0], t[1], t[2], 0); });
    U.uClass.value.set(CLASSES.indexOf(d.cls), cls.lanes, cls.rut, d.poly ? 2 : (d.road ? 1 : 0));
    // the base's mean colour, graded exactly as the shader grades the base (gain, tint, saturation)
    { const c = gradedMean(cls.base, r, lib, lk.sat, recolorGrade(cls, 'base', cls.base, lib)); U.uMean.value.set(c[0], c[1], c[2], 0.85); }
    U.uHex.value.set(r.hexDepth, r.hexOn, r.hexCells, cls.hexRot * Math.PI / 180 * r.hexRotK);
    U.uMacro.value.set(r.macroLuma, r.macroHue, r.macroRough, d.road && !(d.poly && d.cls === 'snow') ? 0 : lk.match);   // (WS-141: a snow platform matches too)   // .w (G2570): a grass STRIP shows the ground (its match)
    U.uLane.value.set(cls.lanes, r.laneW, r.jointW, r.jointDepth);
    U.uLane2.value.set(r.laneTone, r.slabL, r.jointChip, r.jointDirt);
    U.uCrack.value.set(r.crackK, r.crackW, r.crackCell, r.damageK);
    U.uPatch.value.set(r.patchK, r.patchTone, r.patchRough, r.patchLen);
    U.uMoss.value.set(r.mossK, r.mossEdge, r.mossJoint, r.mossScale);
    U.uStain.value.set(r.stainK, r.stainScale, r.stainRough, lk.mowA);   // .w (G2570): the mown tint over a matched grass strip
    U.uWet.value.set(cls.wetMin !== undefined ? Math.max(r.wet, cls.wetMin) : r.wet, lk.surf[0], lk.surf[1], lk.surf[2]);   // (SNOW-MUD: mud is wet)          // .yzw (the puddles' until 2026-09-23): the runway look's surface multiplier (G1392)
    U.uMark.value.set(r.paintAge, r.paintRough, r.chalk, r.paintOnGrass);
    U.uRubber.value.set(r.rubberStart, r.rubberPeak, r.rubberEnd, r.rubberSpread);
    U.uRubber2.value.set(cls.rubber && !d.road ? r.rubberK : 0, r.rubberTrack, r.rubberStreak, !cls.rubber && !d.road && !d.poly ? (r.tyreEnds || 0) : 0);   // the rubber is a paved runway's (the touchdown zones); a soft strip's tyres MARK the same band
    U.uRut.value.set(r.rutTrack, r.rutW, r.rutDepth, r.rutAmp);
    U.uRut2.value.set(r.rutLambda, r.rutGrass, cls.rut, r.shoulderPaths);
    // the lanes: how many, how wide, how hard the traffic polishes their wheel paths. The same
    // lanesOf the PAINT used, so the wear and the markings cannot disagree about where a lane is.
    { const wRoad = d.wid || 0, nL = (wRoad > 0 && d.road && !d.poly) ? lanesOf(wRoad, d.cls, r.roadLane) : 0;
      // (DIRT-STRIP) a soft STRIP is no road: its row carries the tyre marks' passes, the fresh ones, the lanes (.x .y .w)
      const tyreStrip = cls.rut && !d.road && !d.poly;
      U.uRoad.value.set(tyreStrip ? Math.max(0, Math.min(16, Math.round(r.tyrePasses || 0))) : nL, tyreStrip ? Math.round(r.tyreFresh || 0) : (nL > 0 ? wRoad / nL : 0), r.wheelPolish, tyreStrip ? (r.tyreLanes || 0) : 0); }
    const band = m.userData.pavBand !== undefined ? m.userData.pavBand : (r.band >= 0 ? r.band : (d.road ? Math.min(cls.band, 1.2) : cls.band));
    U.uEdge.value.set(r.edgeChip, band, r.grassReach, r.fadeW);
    U.uEdge2.value.set(r.bandNoise, r.jointAniso === undefined ? 1 : r.jointAniso, lk.side[0], lk.side[1]);   // .y: the joints' footprint per axis (G1047); .zw + uSpec.w: the side's multiplier (G1392)
    U.uDist.value.set(r.detailFrom, r.detailTo, r.normalFrom, r.normalTo);
    U.uSpec.value.set(r.specK, r.nrmK, r.specAA || 0, lk.side[2]);   // .z: the specular anti-alias (G1047)
    const sk = cls.soft || [1, 1, 1, 1];                                       // the class's own share of each soft layer
    U.uSoft.value.set(r.softMix * sk[0], r.coarseK * sk[1], r.wheelBand * sk[2], r.treadK * sk[3]);
    U.uSoft2.value.set(r.paintRelief, r.mow, r.edgeSoft, r.grassRough);
    { const q = m.userData.pavMicro; if (U.uMicro) U.uMicro.value.set(q ? q[0] : 0, q ? q[1] : 0, q ? q[2] : 0, q ? q[3] : 0);   // DIRT-STRIP: 0 = a flat strip
      if (U.uMicro2) U.uMicro2.value.set(q ? q[4] : 0, q ? q[5] : 0, q ? q[6] : 0, q ? q[7] : 0);
      if (U.uMicro3) U.uMicro3.value.set(q && q.length > 8 ? q[8] : 0, q && q.length > 9 ? q[9] : 0, q && q.length > 10 ? q[10] : 0, q && q.length > 11 ? q[11] : 0); }
    if (U.uLookS) U.uLookS.value.set(lk.dirt[0], lk.dirt[1], lk.dirt[2], lk.dirt[3]);   // DIRT-STRIP look 3's keys (the world editor's)
    if (U.uLookG) U.uLookG.value.set(lk.trail[0], lk.trail[1], 0, 0);
    // WS-141: the groomed snow strip's wash alpha, its edge (m), its drifts' reach (m: snDrift x snDriftW) and the world's snowline (m) -
    // 0 on every other surface (its row as before)
    if (U.uSnow) U.uSnow.value.set(lk.snow[0], lk.snow[1], lk.snow[2] * lk.snow[3], lk.g === 'sn' ? SNOWLINE.value : 0);
    // SNOW-MUD LADDER (15 Nov; 07f GROUND_WX): a WEATHER strip's rung, set by setGroundWx - its colour darker with its water
    // and (dirt) toward the mud's own, a little film, and its worn relief's knobs (the hole depth, the ways' ruts, the lumps)
    // scaled as the world scales the ground the wheels stand on. Absent on every other pavement (as it was)
    { const W = m.userData.pavWxSt;
      if (W) {
        const k = groundWxMult(d.cls, W);
        U.uWet.value.set(Math.max(U.uWet.value.x, W.film), U.uWet.value.y * k[0], U.uWet.value.z * k[1], U.uWet.value.w * k[2]);
        if (W.wear !== 1 && U.uMicro && U.uMicro3) { U.uMicro.value.z *= W.wear; U.uMicro3.value.x *= W.wear; U.uMicro3.value.y *= W.wear; }
      } }
    // MUD (DIRT-STRIP, L40f): the strip's mud x the F9 keys x the tier -> uLookG.z (the marks) and .w (the drawn relief); a soft
    // STRIP's passes up by 4 x the marks (16 at most), as many more fresh. No mud: 0 and the passes as they were
    { const W = m.userData.pavWxSt, mud = W ? Math.max(0, Math.min(1, +W.mud || 0)) : (d.cls === 'mud' ? 1 : 0), tk = mud > 0 ? mudTier() : 1;
      const mm = mud * lk.mudK[0] * tk, mb = mud * lk.mudK[1] * tk;
      if (U.uLookG) { U.uLookG.value.z = mm; U.uLookG.value.w = mb; }
      if (mm > 0 && cls.rut && !d.road && !d.poly && U.uRoad.value.x > 0.5) { const add = Math.round(4 * Math.min(1, mm));
        U.uRoad.value.y = Math.min(16, U.uRoad.value.y + add); U.uRoad.value.x = Math.min(16, U.uRoad.value.x + add); } }
    U.uSide.value.set(d.side && (r.sideFade === undefined ? 1 : r.sideFade) > 0.5 ? 1 : 0, lk.sideW, lk.sideA, d.road ? 1 : 0);   // .w: the surface hands over inside a strip's box (roads, aprons); .yz the surface type's side (G1392)
    if (m.isPavPart) pack(m);
  }
  // setKeep(m, boxes): the pavements this one's side must not lie over (G664) - [{ cx, cz, hdg, halfL, halfW }],
  // the strip frame's own convention (T = [cos hdg, sin hdg]); at most NKEEP, the nearest first
  function setKeep(m, boxes) {
    const U = m.uniforms, B = (boxes || []).slice(0, NKEEP);
    B.forEach((b, i) => { U.uKeepA.value[i].set(b.cx, b.cz, Math.cos(b.hdg || 0), Math.sin(b.hdg || 0)); U.uKeepB.value[i].set(b.halfL, b.halfW, 0, 0); });
    U.uKeepN.value = B.length;
    if (m.isPavPart) pack(m);
  }
  // ---- the table's state: one RGBA32F texture, a row a part; the parts are PROXIES (isPavPart) holding the very
  // uniform objects an old material held, so applyOne / setKeep / the library's re-point write them unchanged and
  // pack() copies them into the row
  const TAB = { data: null, tex: null, cap: 0, used: 0, free: [], mat: null, parts: new Set(), uploads: 0 };
  // PAV-PASS: the passes' loop's hashes for a strip's seed, in its order: per pass h = (fk, fk .37, fk .61, fk .13) on sd + 1..4 and
  // h2 = (fk .83, fk .29, fk .71, fk .47) on sd + 5..8 - the shader's pvHash formula on the CPU (sd = the shader's seed x 37, an integer)
  const passH = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  // PAV-MASK: the bins' masks for a strip (seed, halfW, its rut band uTile2.w, its pass count) - the loop's LEAN reach line for line, on the
  // row's own float32 hashes; a bin gets a pass whose [lo, hi] meets it widened by 1 cm; a turning pass (h.z < 0.3) gets every bin
  const PV_FLEET_JS = [[0.89, 0.10], [0.98, 0.09], [1.27, 0.085]];
  function passMask(seed, halfW, rutBand, n) {
    const H = passHashes(seed), RL = rutLaw(halfW, rutBand), vb = halfW + 6, bw = 2 * vb / 32, out = new Float32Array(32), E = 0.01;
    const clamp = (x, a, b) => Math.min(Math.max(x, a), b);
    for (let fk = 0; fk < 16 && fk < n; fk++) {
      const k = fk * 8, hx = H[k], hy = H[k + 1], hz = H[k + 2], h2z = H[k + 6];
      const Fl = PV_FLEET_JS[h2z < 0.3 ? 0 : (h2z < 0.5 ? 1 : 2)], ht = Fl[0];
      let lim = Math.max(halfW - ht - Fl[1] - 0.5, 0); if (rutBand > 0) lim = Math.min(lim, Math.max(RL.half - ht - Fl[1], 0));
      const cb = (hx - 0.5) * (halfW * (hy < 0.7 ? 0.35 : 0.8) / RL.k + 2 * RL.a);
      const lo = clamp(cb - 0.66, -lim, lim) - ht - 1.01 - E, hi = clamp(cb + 0.66, -lim, lim) + ht + 1.01 + E;
      for (let b = 0; b < 32; b++) { const b0 = -vb + b * bw, b1 = b0 + bw;
        if (hz < 0.3 || (hi >= b0 && lo <= b1)) out[b] += 1 << fk; }
    }
    return out;
  }
  function passHashes(seed) {
    const sd = Math.floor((seed || 0) * 37 + 0.5), out = new Float32Array(128);
    for (let fk = 0; fk < 16; fk++) { const k = fk * 8;
      out[k] = passH(fk, sd + 1); out[k + 1] = passH(fk + 0.37, sd + 2); out[k + 2] = passH(fk + 0.61, sd + 3); out[k + 3] = passH(fk + 0.13, sd + 4);
      out[k + 4] = passH(fk + 0.83, sd + 5); out[k + 5] = passH(fk + 0.29, sd + 6); out[k + 6] = passH(fk + 0.71, sd + 7); out[k + 7] = passH(fk + 0.47, sd + 8); }
    return out;
  }
  function tabGrow(THREE, cap) {
    const data = new Float32Array(PV.W * cap * 4);
    if (TAB.data) data.set(TAB.data);
    const t = new THREE.DataTexture(data, PV.W, cap, THREE.RGBAFormat, THREE.FloatType);
    t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.flipY = false; t.name = 'pavement:rows'; t.needsUpdate = true;
    const old = TAB.tex;
    TAB.data = data; TAB.tex = t; TAB.cap = cap;
    if (TAB.mat) TAB.mat.uniforms.uPavT.value = t;
    if (old) old.dispose();
  }
  function rowAlloc(THREE) {
    if (TAB.free.length) return TAB.free.pop();
    if (TAB.used >= TAB.cap) tabGrow(THREE, Math.max(64, TAB.cap * 2));
    return TAB.used++;
  }
  function rowFree(P) {
    if (!P || P.row < 0) return;
    const i = MATS.indexOf(P); if (i >= 0) MATS.splice(i, 1);
    TAB.parts.delete(P);
    if (TAB.data) { TAB.data.fill(0, P.row * PV.W * 4, (P.row + 1) * PV.W * 4); TAB.tex.needsUpdate = true; }
    TAB.free.push(P.row); P.row = -1;
  }
  function pack(P) {
    if (!TAB.data || !(P.row >= 0)) return;
    const d = TAB.data, o = P.row * PV.W * 4, U = P.uniforms;
    const put = (i, v) => { const k = o + i * 4; d[k] = v.x; d[k + 1] = v.y; d[k + 2] = v.z; d[k + 3] = v.w; };
    for (let i = 0; i < PV_VEC.length; i++) put(i, U[PV_VEC[i]].value);
    d.set(P.pk, o + PV.K * 4); d[o + PV.E * 4] = P.shW;
    const n = o + PV.N * 4; d[n] = U.uMarkN.value; d[n + 1] = U.uSegN.value; d[n + 2] = U.uKeepN.value;
    { let hw = 0; for (let i = 0; i < U.uSegN.value; i++) hw = Math.max(hw, Math.fround(U.uSegK.value[i].x) * 0.5); d[n + 3] = hw; }   // the widest segment's half-width (the segments' early out)
    for (let i = 0; i < 8; i++) { put(PV.G + i, U.uGrade.value[i]); put(PV.T + i, U.uTint.value[i]); }
    if (PASS_ON) d.set(passHashes(P.pk[1]), o + PV.P * 4);   // PAV-PASS: the 16 passes' hashes
    if (MASK_ON) d.set(passMask(P.pk[1], P.pk[2], U.uTile2.value.w, U.uRoad.value.x), o + PV.M * 4);   // PAV-MASK
    for (let i = 0; i < NKEEP; i++) { put(PV.KA + i, U.uKeepA.value[i]); put(PV.KB + i, U.uKeepB.value[i]); }
    for (let i = 0; i < NSEG; i++) { put(PV.S + i, U.uSeg.value[i]); put(PV.SK + i, U.uSegK.value[i]); }
    for (let i = 0; i < NMARK; i++) { put(PV.MR + i, U.uMarkR.value[i]); put(PV.MK + i, U.uMarkK.value[i]); }
    TAB.tex.needsUpdate = true; TAB.uploads++;
  }
  // the pavement's material object, the one site that makes it (the old path's per-part ones and the table's one)
  const pavMat = THREE => new THREE.MeshStandardMaterial({ userData: { progOwner: 'pavement / runways and aprons / surface' }, color: 0xffffff, roughness: 1, metalness: 0, transparent: true, depthWrite: false, side: THREE.FrontSide });
  // THE ONE MATERIAL: the shared library's arrays, the rows, the debug switch - nothing per strip
  function tableMat(THREE) {
    if (TAB.mat) return TAB.mat;
    const L = SHARED;
    const m = pavMat(THREE);
    m.name = 'pavement';
    m.uniforms = { uPavA: { value: L ? L.texA : null }, uPavN: { value: L ? L.texN : null }, uPavOn: { value: L && (L.ready || L.readyOld) ? 1 : 0 }, uPavDbg: DBG, uPavWet: WET, uPavCut: CUT, uPavHexC: HEXC, uPavT: { value: TAB.tex }, uPavNoise: NOISE_U, uPavField: FIELD_U, uPavWays: WAY_U, uPavStatic: STATIC_U };
    m.userData.pavTable = true;
    if (fast()) m.uniforms.uPvFbmT = fbmTex(THREE);   // (PAV-FAST 3)
    m.onBeforeCompile = sh => { sh._pavU = m.uniforms; hookT(sh); sh.fragmentShader = pavFast(sh.fragmentShader); if (PT.frag) sh.fragmentShader = PT.frag(sh.fragmentShader); };
    m.customProgramCacheKey = () => fastKey() + 'pavement:T' + (P36.on ? (P36.vs ? ':p36v:' : ':p36:') : '') + hookT.toString().length + PT.key + MICRO_KEY + (PASS_ON ? ':pass' : '') + (MASK_ON ? ':mask' : '') + (ZERO_ON ? ':zero' : '') + (CEIL_ON ? ':ceil' : '') + noiseKey() + (FIELD_ON ? (fieldReference ? ':shape-reference' : FIELD_BYTE ? ':shape-byte-v1' : ':shape-fields-v1') : '') + (WAY_ON ? (wayReference ? ':way-reference' : ':way-curves-v1') : '') + (STATIC_ON ? (staticReference ? ':static-reference' : ':static-descriptors-v1') : '') + detailKey() + cutsKey();
    m.heavyLink = true;   // BOOT-PROGRAMS: the boot's heaviest link (34 s cold, 10 Nov naming run) - paced links key it first
    if (PT.want && !PT.scene) m.onBeforeRender = PT.catch;
    return (TAB.mat = m);
  }
  const isTable = m => !!(m && m.userData && m.userData.pavTable);
  // PERF-WORLDBUILD (22 Nov 2026, with PERF-LEAD's ?pavefirst=1): THE TABLE PROGRAM'S STAND-IN. The load ended ~12 s after
  // the pavement's program was ready, and that program (the boot's heaviest link) was first keyed at the town step, ~42 s
  // in - yet its key holds NOTHING of the strips: this module's flags and hook, and three's part off the scene (the fog,
  // the environment, the lights), the mesh (receiveShadow) and the geometry's attribute NAMES as make() leaves them
  // (position, normal, aPav, aPavT, aPavId: aPavK and uv are deleted there). warmMesh is the one material on one
  // degenerate triangle with exactly those attributes, flagged as a strip's mesh is (render_world.js: receiveShadow,
  // renderOrder 3, not culled): what a host hands to the compiler as soon as the world's lights stand (the generator's
  // 'pavement program' yield). Never added to a scene here; the same object on every call; null on the old per-strip path
  // (?pave=old: a material per strip, no one program to key).
  let WARM = null;
  function warmMesh(THREE) {
    if (!MODE.table || !THREE.DataTexture || THREE.FloatType === undefined) return null;
    if (WARM) return WARM;
    const g = new THREE.BufferGeometry();
    for (const [k, n] of [['position', 3], ['normal', 3], ['aPav', 4], ['aPavT', 3]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(3 * n), n));
    tagRow(THREE, g, 0);   // (the attributes as make() leaves them)
    const m = new THREE.Mesh(g, tableMat(THREE));
    m.name = 'pavement:warm'; m.receiveShadow = true; m.renderOrder = 3; m.frustumCulled = false;
    return (WARM = m);
  }
  // the hook: ONE function, its source the program's key; the uniforms ride in on sh._pavU
  const hook = sh => {
    if (typeof ATMO !== 'undefined') ATMO.inject(sh);
    Object.assign(sh.uniforms, sh._pavU);
    sh.vertexShader = GLSL.vertex + '\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + GLSL.vertexBody);
    sh.fragmentShader = detailText(GLSL.common) + '\n' + sh.fragmentShader
      .replace('#include <map_fragment>', '#include <map_fragment>' + GLSL.map)
      .replace('#include <roughnessmap_fragment>', GLSL.rough)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + GLSL.normal)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>' + GLSL.lights)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>' + GLSL.debug);
  };
  const DBG = { value: 0 };   // one debug switch for every pavement
  // THE SOIL'S WETNESS (DIRT-STRIP): one value every pavement reads (the puddles' fill) - setSoilWet(w), DIRT-DUST's SOIL_WET
  // .wet each frame (the same value its spray passes to STRIP_MICRO.puddleAt: the water drawn is the water splashed in); 0 = dry
  const WET = { value: 0 };
  // PAVE-EXIT's live form (?pavcuts=live): every pavement at once, no reload, no new program. Otherwise the cuts are in the program's text: cuts() reads
  // them and says what this load has, it changes nothing
  function cuts(o) { if (o && CUT_LIVE) { if (o.exit !== undefined) CUT.value[0] = o.exit ? 1 : 0; if (o.lean !== undefined) CUT.value[1] = o.lean ? 1 : 0; } return { exit: CUT.value[0] > 0.5, lean: CUT.value[1] > 0.5, live: CUT_LIVE }; }
  // window.PAV_CUTS: the perf sweep's handle - one cut a name, set(bool); stats: the value in the uniform the drawn material holds
  if (CUT_LIVE && typeof window !== 'undefined') { const one = (k, i) => ({ set(on) { cuts({ [k]: !!on }); }, get stats() { const u = TAB.mat && TAB.mat.uniforms.uPavCut; return { on: CUT.value[i] > 0.5, uniform: u ? u.value[i] : null }; } });
    window.PAV_CUTS = { exit: one('exit', 0), lean: one('lean', 1) }; }
  function setSoilWet(w) { WET.value = Number.isFinite(+w) ? Math.max(0, Math.min(1, +w)) : 0; }
  // WS-141: THE SNOW COVER IS THE GROUND'S - the world look's snowline (render_world GROUND.snow, the snow layer's uGSnow), shared by
  // every pavement like the soil's water: a matched snow strip draws snow where the ground does (its law, per pixel). 1e6 = no snow
  // anywhere (the snow layer off); the default is the ground's own default, 890 m
  // (in each snow pavement's row, uSnow.w: a new snowline re-applies the snow rows - the world look's slider, not a frame's work)
  const SNOWLINE = { value: 890 };
  function setSnowline(THREE, h) {
    const v = Number.isFinite(+h) ? +h : 1e6; if (v === SNOWLINE.value) return 0;
    SNOWLINE.value = v; let n = 0;
    for (const m of MATS) if (m.userData && m.userData.pav && m.userData.pav.cls === 'snow' && m.uniforms) { applyOne(THREE, m); n++; }
    return n;
  }
  // ---- THE EYES TEST (B11-EYES, G1045): the user's four material swaps, one at a time, the user LOOKING ----------
  // ?pavetest=t1|t2|t2b|t3|t3u|t4 at load, or PAVTEST('t3') live (PAVTEST('t0') = as shipped). ONLY the material of
  // every pavement mesh changes (strips, taxiways, roads, aprons): geometry, position and renderOrder are untouched,
  // and a swapped-in material draws in the pavement's own pass and blend (transparent, no depth write).
  //   t1   the markings MECHANISM off: section 7 (the paint layer, pvMarks' rects/segs) cut out of the shader, the
  //        rect/seg counts zeroed
  //   t2   the side band's recipe on the interior: the pavement shader at the side's alpha (uSide.z, 0.35) all over,
  //        over the ground - what the calm band IS on a strip (sideFade: the same colour chain at <= 0.35)
  //   t2b  the island ground's own material on the pavement: the premises patch's (the band's ground), cloned
  //   t3   plain white MeshStandardMaterial, no maps;  t3u  plain white MeshBasicMaterial (unlit)
  //   t5   the per-pixel NORMAL off: the pavement shader as shipped, gPavN = the mesh's normal (the user's extra test)
  //   t6   TARMAC: the concrete pavements switched to the asphalt class (its sets, no slabs)
  //   t8   the band's PATH at full alpha: every pixel shaded as a band pixel 0.3 m outside the edge, opaque
  //   t4   the island's GRASS round the field: the patch material with the splat's terrain type forced to the most
  //        common open-ground code 40-120 m round the camera (PAVTEST('t4', code) to name one), no polygons over it
  // An on-screen box (top centre) names what is on. Default off: with no query and no call nothing here runs.
  const PT = { mode: 't0', key: '', frag: null, want: null, scene: null, camera: null, swapped: new Map(), timer: 0, code: -1, box: null };
  const PT_TEXT = {
    t0: 'TEST 0 - baseline: the pavement as shipped',
    t1: 'TEST 1 - markings MECHANISM off (paint layer + marks rects/segs + their shader code removed)',
    t2: 'TEST 2 - border recipe: the pavement shader drawn like the side band (alpha 0.35 over the island ground)',
    t2b: 'TEST 2b - border material: the island ground\'s own material (premises patch) on the pavement mesh',
    t3: 'TEST 3 - plain white MeshStandardMaterial, no maps',
    t3u: 'TEST 3u - plain white unlit (MeshBasicMaterial)',
    t4: 'TEST 4 - grass: the island ground\'s grass (splat type forced to the field\'s grass code) on the pavement mesh',
    t5: 'TEST 5 - NORMALS OFF: the pavement shader as shipped, its per-pixel normal replaced by the mesh\'s own normal',
    t6: 'TEST 6 - TARMAC: every concrete pavement switched to the asphalt class (its sets: worn asphalt + cracked asphalt)',
    t8: 'TEST 8 - THE BAND PATH at full alpha: every pixel shaded as a band pixel 0.3 m outside the edge, drawn opaque',
  };
  // t6: the concrete pavements re-pointed at the asphalt class, the shared library grown to hold its sets
  function ptSets(mode) {
    const T3 = (typeof THREE !== 'undefined' && THREE) || null;
    for (const m of MATS) if (m.userData.pavClsOrig) { m.userData.pav.cls = m.userData.pavClsOrig; delete m.userData.pavClsOrig; }
    if (mode === 't6') {
      for (const m of MATS) if (m.userData.pav.cls === 'concrete') { m.userData.pavClsOrig = 'concrete'; m.userData.pav.cls = 'asphalt'; }
      if (T3) sharedLib(T3, keysFor(['asphalt']));
    }
    for (const m of MATS) applyOne(T3, m);
  }
  PT.cut = src => {
    let s = src;
    if (PT.mode === 't1') {
      const a = s.indexOf('    // ---- 7 the markings'), b = s.indexOf('    // ---- 8 the rubber');
      if (a < 0 || b < a) { console.error('PAVTEST t1: the markings section was not found - NOT cut'); return src; }
      s = s.slice(0, a) + '    vec3 mk = vec3(0.0); float paint = 0.0;   // PAVTEST t1: the markings mechanism cut\n' + s.slice(b);
    }
    if (PT.mode === 't2') {
      const k = 'diffuseColor.rgb = col; diffuseColor.a = gPavA;';
      if (s.indexOf(k) < 0) { console.error('PAVTEST t2: the alpha line was not found - NOT applied'); return src; }
      s = s.replace(k, 'gPavA = min(gPavA, uSide.z);   // PAVTEST t2: the interior at the side band\'s alpha\n    ' + k);
    }
    if (PT.mode === 't8') {
      const a = 'dE = vPav.z, shW', k = 'diffuseColor.rgb = col; diffuseColor.a = gPavA;';
      if (s.indexOf(a) < 0 || s.indexOf(k) < 0) { console.error('PAVTEST t8: the dE / alpha lines were not found - NOT applied'); return src; }
      s = s.replace(a, 'dE = min(vPav.z, -0.3), shW')   // (every pixel a band pixel)
           .replace(k, 'gPavA = 1.0;   // PAVTEST t8: full alpha\n    ' + k);
    }
    if (PT.mode === 't5') {
      const k = '    gPavN = normalize(T * nTn.x + Bv * nTn.y + Ng * nTn.z);';
      if (s.indexOf(k) < 0) { console.error('PAVTEST t5: the normal line was not found - NOT applied'); return src; }
      s = s.replace(k, '    gPavN = Ng;   // PAVTEST t5: the per-pixel normal off, the mesh normal');
    }
    return s;
  };
  PT.catch = function (renderer, scene, camera) { if (!PT.scene) { PT.scene = scene; PT.camera = camera; for (const m of MATS.concat(TAB.mat ? [TAB.mat] : [])) if (m.onBeforeRender === PT.catch) delete m.onBeforeRender; if (PT.want) { const w = PT.want; PT.want = null; pavtest(w[0], w[1]); } } };
  function ptBox() {
    if (typeof document === 'undefined') return;
    if (!PT.box) {
      const d = document.createElement('div');
      d.style.cssText = 'position:fixed;top:118px;left:50%;transform:translateX(-50%);z-index:99999;pointer-events:none;max-width:70vw;text-align:center;' +
        'background:rgba(0,0,0,0.78);color:#fff;font:600 15px/1.35 system-ui,sans-serif;padding:7px 14px;border-radius:6px;border:1px solid #ffd54a';
      document.body.appendChild(d); PT.box = d;
    }
    PT.box.textContent = (PT_TEXT[PT.mode] || PT.mode) + (PT.mode === 't4' && PT.code >= 0 ? ' [code ' + PT.code + ']' : '');
  }
  // the band's ground: a premises patch mesh on the INNER ring's material (the '-2' key is the far terrain's)
  function ptGround() {
    let best = null;
    PT.scene.traverse(o => { if (best || !o.isMesh || o.name !== 'premises:patch') return; const k = o.material.customProgramCacheKey ? o.material.customProgramCacheKey() : ''; if (k.indexOf('-2') < 0) best = o.material; });
    return best;
  }
  // the open ground's commonest terrain code 40-120 m round the camera (the codes the band stamp never copies skipped)
  function ptGrassCode() {
    const W = typeof window !== 'undefined' && window.WORLD, isl = W && W.island, g = isl && isl.grid, T = isl && isl.ttype, c = PT.camera;
    if (!g || !T || !c) return 15;
    const skip = [0, 1, 8, 10, 12, 13, 16], n = {};
    for (let r = 40; r <= 120; r += 10) for (let q = 0; q < 16; q++) {
      const x = c.position.x + Math.cos(q * Math.PI / 8) * r, z = c.position.z + Math.sin(q * Math.PI / 8) * r;
      const i = Math.floor((x - g.x0) / g.cell), j = Math.floor((z - g.z0) / g.cell); if (i < 0 || j < 0 || i >= g.w || j >= g.h) continue;
      const v = T[j * g.w + i]; if (skip.indexOf(v) < 0) n[v] = (n[v] || 0) + 1;
    }
    let best = 15, bn = 0; for (const k in n) if (n[k] > bn) { bn = n[k]; best = +k; }
    return best;
  }
  function ptMaterial(THREE) {
    const mode = PT.mode;
    if (mode === 't3') return new THREE.MeshStandardMaterial({ userData: { progOwner: 'pavement / runways and aprons / surface (tier 3, lit)' }, color: 0xffffff, roughness: 1, metalness: 0, transparent: true, depthWrite: false });
    if (mode === 't3u') return new THREE.MeshBasicMaterial({ userData: { progOwner: 'pavement / runways and aprons / surface (tier 3, unlit)' }, color: 0xffffff, transparent: true, depthWrite: false });
    const G = ptGround(); if (!G) return null;
    const M = G.clone(), inner = G.onBeforeCompile, key = G.customProgramCacheKey;
    M.transparent = true; M.depthWrite = false;
    if (mode === 't2b') { M.onBeforeCompile = inner; M.customProgramCacheKey = () => key.call(G) + '-pavtest'; }
    else {   // t4: the splat's type read pinned to one code, the material polygons' mix off
      const code = PT.code;
      M.onBeforeCompile = sh => {
        inner(sh);
        // (G2075: the vote reads sCodeAt by texelFetch, and a one-code cell skips it - that path pinned off too)
        sh.fragmentShader = sh.fragmentShader.replace('if (cc >= 128) {', 'if (false) {');
        const a = sh.fragmentShader.indexOf('return min(int(texelFetch(uGPackB');
        if (a < 0) console.error('PAVTEST t4: the splat type read was not found - NOT forced');
        else { const b = sh.fragmentShader.indexOf(';', a); sh.fragmentShader = sh.fragmentShader.slice(0, a) + 'return ' + code + ';   /* PAVTEST t4 */' + sh.fragmentShader.slice(b + 1); }
        sh.fragmentShader = sh.fragmentShader.replace('if (uMatOn > 0.5) {', 'if (false) {');
      };
      M.customProgramCacheKey = () => key.call(G) + '-pavtest-grass' + code;
    }
    return M;
  }
  function ptSwap() {
    if (!PT.scene) return;
    const T3 = (typeof THREE !== 'undefined' && THREE) || (typeof window !== 'undefined' && window.THREE) || null;
    const swapping = PT.mode === 't2b' || PT.mode === 't3' || PT.mode === 't3u' || PT.mode === 't4';
    if (!swapping) { for (const [o, m] of PT.swapped) { if (o.material !== m) { const t = o.material; o.material = m; t.dispose(); } } PT.swapped.clear(); return; }
    if (!T3) { console.error('PAVTEST: no THREE'); return; }
    let mat = null; const miss = [];
    PT.scene.traverse(o => { if (o.isMesh && (MATS.indexOf(o.material) >= 0 || isTable(o.material))) miss.push(o); });
    for (const o of miss) { if (!mat) mat = ptMaterial(T3); if (!mat) break; PT.swapped.set(o, o.material); o.material = mat; }
    return miss.length;
  }
  function pavtest(mode, code) {
    mode = String(mode || 't0').toLowerCase();
    if (!PT_TEXT[mode]) return 'modes: ' + Object.keys(PT_TEXT).join(' ');
    if (!PT.scene) { PT.want = [mode, code]; for (const m of MATS) m.onBeforeRender = PT.catch; if (TAB.mat) TAB.mat.onBeforeRender = PT.catch; return 'armed: ' + mode + ' (on the next pavement draw)'; }
    // back to the pavement's own materials first, then the new mode
    if (PT.swapped.size) { const was = PT.mode; PT.mode = 't0'; ptSwap(); PT.mode = was; }
    clearInterval(PT.timer); PT.timer = 0;
    PT.mode = mode;
    const shaderMode = mode === 't1' || mode === 't2' || mode === 't5' || mode === 't8';
    PT.key = shaderMode ? ':pavtest-' + mode : ''; PT.frag = shaderMode ? PT.cut : null;
    for (const m of MATS) {
      const U = m.uniforms, nm = m.userData.pavNM || (m.userData.pavNM = [U.uMarkN.value, U.uSegN.value]);
      U.uMarkN.value = mode === 't1' ? 0 : nm[0]; U.uSegN.value = mode === 't1' ? 0 : nm[1];
      if (m.isPavPart) pack(m); else m.needsUpdate = true;
    }
    if (TAB.mat) TAB.mat.needsUpdate = true;
    if (mode === 't4') PT.code = code !== undefined ? +code : ptGrassCode();
    ptSets(mode);
    let n = 0;
    if (!shaderMode && mode !== 't0') {
      n = ptSwap();
      // a mesh streamed in later (or a patch not built yet) is taken up on the next sweep
      PT.timer = setInterval(ptSwap, 1500);
    }
    ptBox();
    return PT_TEXT[mode] + (n ? ' (' + n + ' meshes)' : '');
  }
  try { const q = typeof location !== 'undefined' && /[?&]pavetest=([^&]*)/.exec(location.search); if (q) { PT.want = [decodeURIComponent(q[1])]; } } catch (e) {}
  if (typeof window !== 'undefined') window.PAVTEST = pavtest;
  // make(THREE, o): the material for one pavement. With `o.geo` (the part's geometry) and the page's shared library,
  // the TABLE (G925): the part becomes a row, its geometry is tagged with the row (aPavId; aPavK and the unused uv
  // dropped) and the ONE material is returned. Without either (the bench, a private library, ?pave=old) a material of
  // its own, as before.
  function make(THREE, o) {
    const lib = o.lib, cls = o.cls || 'concrete';
    const table = MODE.table && o.geo && lib && lib === SHARED && o.geo.attributes && o.geo.attributes.aPavK && THREE.DataTexture && THREE.FloatType !== undefined;
    const m = table ? { isPavPart: true, uniforms: null, userData: {}, row: -1, pk: null, shW: 0 } : pavMat(THREE);
    const v4 = () => ({ value: new THREE.Vector4() });
    const marks = (CLASS_DEF[cls].marks ? o.marks : null) || { rects: [], segs: [] };
    const mR = [], mK = [];
    for (let i = 0; i < NMARK; i++) { const r = marks.rects[i]; mR.push(new THREE.Vector4(r ? r[0] : 0, r ? r[1] : 0, r ? r[2] : 0, r ? r[3] : 0)); mK.push(new THREE.Vector4(r ? r[4] : 0, r ? r[5] : 0, r ? r[6] : 0, r ? r[7] : 0)); }
    const sg = [], sk = [];
    for (let i = 0; i < NSEG; i++) { const s = marks.segs[i]; sg.push(new THREE.Vector4(s ? s[0] : 0, s ? s[1] : 0, s ? s[2] : 0, s ? s[3] : 0)); sk.push(new THREE.Vector4(s ? s[4] : 0, s ? s[5] : 0, 0, 0)); }
    m.uniforms = { uPavA: { value: lib.texA }, uPavN: { value: lib.texN }, uPavOn: { value: (lib.ready || lib.readyOld) ? 1 : 0 }, uPavDbg: DBG, uPavWet: WET, uPavCut: CUT, uPavHexC: HEXC, uMicro: v4(), uMicro2: v4(), uMicro3: v4(), uLookS: v4(), uLookG: v4(), uSnow: v4(),
      uLayer: v4(), uLayer2: v4(), uTile: v4(), uTile2: v4(), uClass: v4(), uHex: v4(), uMacro: v4(), uLane: v4(), uLane2: v4(), uCrack: v4(), uPatch: v4(),
      uMoss: v4(), uStain: v4(), uWet: v4(), uMark: v4(), uPaint0: { value: new THREE.Vector4(0.62, 0.60, 0.55, 1) }, uPaint1: { value: new THREE.Vector4(0.70, 0.54, 0.14, 1) },
      uRubber: v4(), uRubber2: v4(), uRut: v4(), uRut2: v4(), uRoad: v4(), uEdge: v4(), uEdge2: v4(), uDist: v4(), uSpec: v4(), uSoft: v4(), uSoft2: v4(),
      uMean: { value: new THREE.Vector4(0.2, 0.2, 0.2, 0.9) }, uGrade: { value: Array.from({ length: 8 }, () => new THREE.Vector4(1, 1, 0, 0)) }, uTint: { value: Array.from({ length: 8 }, () => new THREE.Vector4(1, 1, 1, 0)) },
      uMarkN: { value: Math.min(NMARK, marks.rects.length) }, uSegN: { value: Math.min(NSEG, marks.segs.length) },
      uMarkR: { value: mR }, uMarkK: { value: mK }, uSeg: { value: sg }, uSegK: { value: sk },
      uSide: v4(), uRoadEnd: { value: new THREE.Vector4(+o.fadeA || 0, +o.fadeB || 0, 0, 0) }, uKeepN: { value: 0 }, uKeepA: { value: Array.from({ length: NKEEP }, () => new THREE.Vector4()) }, uKeepB: { value: Array.from({ length: NKEEP }, () => new THREE.Vector4()) } };
    // side: the band fades to the ground (G660) - a strip's and a paved polygon's by default, a road's only when the caller says (a taxiway, G980)
    m.userData.pav = { cls, road: !!o.road || !!o.poly, poly: !!o.poly, wid: (o.marks && o.marks.wid) || 0, side: o.side !== undefined ? !!o.side : !o.road }; m.userData.pavLib = lib; m.userData.pavRecipe = o.recipe || null; m.userData.pavWx = +o.wx || 0; m.userData.pavMicro = Array.isArray(o.micro) ? o.micro.slice(0, 12) : null;   // (DIRT-STRIP) STRIP_MICRO.glslRow: a bumpy strip's puddles   // a resolved recipe of its own (the game), or the module's (the bench)
    if (NOISE_ON) m.uniforms.uMicroCache = { value: new THREE.Vector4(-1, 0, 0, 0) };
    if (FIELD_ON) m.uniforms.uMicroField = { value: new THREE.Vector4() };
    if (WAY_ON) m.uniforms.uMicroWay = { value: new THREE.Vector4() };
    if (STATIC_ON) m.uniforms.uMicroStatic = { value: new THREE.Vector4() };
    if (o.band !== undefined && o.band !== null) m.userData.pavBand = +o.band;
    if (table) {
      // THE ROW: cls, seed, halfW, halfL off the geometry's aPavK (constant over a part), the row id on every vertex
      const g = o.geo, K = g.attributes.aPavK;
      m.pk = new Float32Array([K.getX(0), K.getY(0), K.getZ(0), K.getW(0)]); m.shW = g.attributes.aPav.array[3];
      if (NOISE_ON && typeof PAVEMENT_NOISE_CACHE !== 'undefined') {
        if (!noiseCache) noiseCache = PAVEMENT_NOISE_CACHE.create(THREE, NOISE_U);
        const q = m.userData.pavMicro;
        if (q && q[7] > .5 && cls !== 'grass') m.uniforms.uMicroCache.value.x = noiseCache.register(q[0], m.pk[3] * 2, m.pk[2]);
      }
      if (FIELD_ON) {
        if (!fieldCache) fieldCache = PAVEMENT_FIELD_CACHE.create(THREE, FIELD_U,{bytes:FIELD_BYTE});
        const q = m.userData.pavMicro;
        if (q && q[7] > .5 && cls !== 'grass' && (!FIELD_BYTE || (cls !== 'concrete' && cls !== 'asphalt'))) m.uniforms.uMicroField.value.fromArray(fieldCache.register(q[0], m.pk[3] * 2, m.pk[2]));
      }
      if (WAY_ON) {
        if (!wayCache) wayCache = PAVEMENT_WAY_CACHE.create(THREE, WAY_U);
        const q = m.userData.pavMicro;
        if (q && q[7] > .5 && q[8] > 0 && cls !== 'grass' && cls !== 'concrete' && cls !== 'asphalt') m.uniforms.uMicroWay.value.fromArray(wayCache.register(q[0], m.pk[3] * 2));
      }
      if (STATIC_ON) {
        if (!staticCache) staticCache = PAVEMENT_STATIC_CACHE.create(THREE, STATIC_U);
        const q = m.userData.pavMicro;
        if (q && q[7] > .5 && cls !== 'grass' && cls !== 'concrete' && cls !== 'asphalt') m.uniforms.uMicroStatic.value.fromArray(staticCache.register(q[0], m.pk[3] * 2, m.pk[2], q[5]));
      }
      m.row = rowAlloc(THREE);
      tagRow(THREE, g, m.row);   // (the row on every point, POINTS36)
      g.userData.pavRow = m;
      if (o.under !== undefined && o.under !== null && isFinite(o.under)) m.under = { d0: o.under, from: Math.max(SINK.liftIn, o.under + 0.3), a: +o.fadeA > 0 ? +o.fadeA : -Infinity, b: +o.fadeB || 0, len: 2 * m.pk[3] };   // PAVE-UNDER
      if (PT.mode === 't1') { m.userData.pavNM = [m.uniforms.uMarkN.value, m.uniforms.uSegN.value]; m.uniforms.uMarkN.value = 0; m.uniforms.uSegN.value = 0; }
      MATS.push(m); TAB.parts.add(m);
      applyOne(THREE, m);
      if (o.keep) setKeep(m, o.keep);
      return tableMat(THREE);
    }
    if (fast()) m.uniforms.uPvFbmT = fbmTex(THREE);   // (PAV-FAST 3)
    m.onBeforeCompile = sh => { sh._pavU = m.uniforms; hook(sh); sh.fragmentShader = pavFast(sh.fragmentShader); if (PT.frag) sh.fragmentShader = PT.frag(sh.fragmentShader); };
    m.customProgramCacheKey = () => fastKey() + 'pavement:' + hook.toString().length + PT.key + MICRO_KEY + (ZERO_ON ? ':zero' : '') + (CEIL_ON ? ':ceil' : '') + detailKey() + cutsKey();
    m.heavyLink = true;   // BOOT-PROGRAMS: the boot's heaviest link (34 s cold, 10 Nov naming run) - paced links key it first
    if (PT.want && !PT.scene) m.onBeforeRender = PT.catch;
    if (PT.mode === 't1') { m.userData.pavNM = [m.uniforms.uMarkN.value, m.uniforms.uSegN.value]; m.uniforms.uMarkN.value = 0; m.uniforms.uSegN.value = 0; }
    MATS.push(m);
    applyOne(THREE, m);
    if (o.keep) setKeep(m, o.keep);
    return m;
  }
  // the mesh's shoulder for a band: the band, the fade past it, a metre of grass creep
  const shoulderFor = (band, recipe) => Math.max(1, band + (recipe || R).fadeW + 1);
  function set(THREE, o) { for (const k in o) { if (k === 'grade') Object.assign(R.grade, o.grade); else R[k] = o[k]; } GC_V++; applyAll(THREE); }
  function reset(THREE) { R = JSON.parse(JSON.stringify(RECIPE)); GC_V++; applyAll(THREE); }
  function debug(v) { DBG.value = v; }
  // ---- THE A/B (G928): `?pave=old` or `?pave=new` at load, PAVE_AB('old' | 'new') live, or a click on the box -----
  // The box (top centre, under PAVTEST's) names what is drawn. Live, each builder that registered a rebuild
  // (onRebuild: render_world's strips, render_premises' roads and aprons) stands every pavement again the other way -
  // the same builders, the same recipe, a second or so of main thread - so the two can be compared taxiing, by eye.
  const AB = { hooks: [], box: null, timer: 0 };
  function onRebuild(fn) { if (typeof fn === 'function') AB.hooks.push(fn); }
  const sceneOf = () => (typeof window !== 'undefined' && window.WORLD && window.WORLD.scene) || PT.scene || null;
  function census(scene) {
    const c = { mode: MODE.table ? 'new' : 'old', meshes: 0, visible: 0, merged: 0, materials: new Set(), verts: 0, rows: TAB.used - TAB.free.length, tableKB: TAB.data ? Math.round(TAB.data.byteLength / 1024) : 0 };
    if (scene) scene.traverse(o => { if (!o.isMesh || !(isTable(o.material) || MATS.indexOf(o.material) >= 0)) return;
      c.meshes++; if (o.visible) { c.visible++; c.verts += o.geometry.attributes.position.count; } if (o.geometry.userData.pavRows) c.merged++; c.materials.add(o.material.uuid); });
    c.materials = c.materials.size;
    return c;
  }
  function abBox() {
    if (typeof document === 'undefined' || !document.body) return false;
    if (!AB.box) {
      const d = document.createElement('div');
      d.style.cssText = 'position:fixed;top:160px;left:50%;transform:translateX(-50%);z-index:99999;cursor:pointer;user-select:none;max-width:70vw;text-align:center;' +
        'background:rgba(0,0,0,0.78);color:#fff;font:600 15px/1.35 system-ui,sans-serif;padding:7px 14px;border-radius:6px;border:1px solid #7fd4ff';
      d.title = 'click: switch the pavement between OLD and NEW';
      d.addEventListener('click', e => { e.stopPropagation(); e.preventDefault(); ab(MODE.table ? 'old' : 'new'); });
      d.addEventListener('pointerdown', e => e.stopPropagation());
      document.body.appendChild(d); AB.box = d;
    }
    const c = census(sceneOf());
    AB.box.textContent = 'PAVEMENT ' + (MODE.table ? 'NEW (G925: one material, a row each, merged)' : 'OLD (a material and a mesh per strip, as shipped)') +
      (c.meshes ? ' - ' + c.visible + ' meshes, ' + c.materials + ' material' + (c.materials === 1 ? '' : 's') : '') + '   [click to switch]';
    return true;
  }
  function ab(mode) {
    const want = String(mode || (MODE.table ? 'old' : 'new')).toLowerCase() !== 'old';
    MODE.ab = true;
    if (want !== MODE.table) { MODE.table = want; for (const f of AB.hooks) { try { f(); } catch (e) { console.error('pavement A/B rebuild', e); } } }
    abBox();
    if (typeof setTimeout === 'function') setTimeout(abBox, 1500);   // the counts once the rebuilt meshes stand
    return 'pavement: ' + (MODE.table ? 'new' : 'old');
  }
  if (typeof window !== 'undefined') {
    window.PAVE_AB = ab;
    // the box stays up while the page runs with ?pave= (refreshed every 5 s: the counts follow the stream)
    if (MODE.ab && typeof setInterval === 'function') AB.timer = setInterval(abBox, 5000);
  }
  function exportRecipe() { return JSON.parse(JSON.stringify(R)); }
  // dispose(material, geometry): an own material is freed; the ONE material never is - the geometry's row (a part) or
  // rows (a merged cell that owns them, merge()) are given back
  function dispose(m, geo) {
    if (isTable(m)) {
      const U = geo && geo.userData;
      if (U && U.pavRows) for (const P of U.pavRows) rowFree(P);
      if (U && U.pavRow) rowFree(U.pavRow);
      if (U) { delete U.pavRows; delete U.pavRow; }
      return;
    }
    const i = MATS.indexOf(m); if (i >= 0) MATS.splice(i, 1); m.dispose();
  }
  // ---- THE MERGE (G926): the table's parts as a few meshes -----------------------------------------------------
  // mergeSteps(THREE, parts, o, out) - parts [{ geo, order }] (world-space geometries tagged by make(), their draw
  // order = the renderOrder each would have had), a generator yielding after each merged mesh; `out` receives
  // [{ geo, order, parts }], the parts' triangles in DRAW ORDER inside each (order, then the order given): inside one
  // draw the GPU blends in primitive order, so the per-runway order of G664 (the longest strip last) holds exactly
  // where two strips cross. Across meshes three sorts by renderOrder (the mesh's lowest - the caller keeps a bucket
  // per order CLASS: strips, aprons, roads) and then by distance - so two triangles of different parts that overlap
  // must never end in two meshes. Two ways to cut:
  //   WHOLE PARTS (default): parts whose boxes meet are one component, and components are GROUPED while the group
  //     stays within BATCH.reach (below) - a part is never cut;
  //   o.split: per cell (o.cell) by triangle centroid, with CONTESTED ZONES - where two parts' boxes intersect, grown by
  //     the largest triangle's extent, every triangle whose centroid is inside goes to the zone's cell (zones that touch
  //     are one zone): two triangles that overlap both reach into that intersection, so both centroids lie in the zone.
  // Rows move to the merged geometries (each part's row owned by exactly one: dispose() frees it with that one); the
  // sources are the caller's to drop. A2-RUNWAYS' culling holds per merged mesh (each has its own sphere).
  const BATCH = { cell: 1024, zoneGrid: 64, split: false, reach: 1500 };
  function* mergeSteps(THREE, parts, o, out) {
    o = o || {};
    const C = o.cell || BATCH.cell, ZG = BATCH.zoneGrid;
    const list = parts.map((p, i) => ({ g: p.geo, order: +p.order || 0, i, key: p.key || null })).filter(p => p.g && p.g.index && p.g.attributes.position)
      .sort((a, b) => a.order - b.order || a.i - b.i);
    if (!list.length) return out;
    const names = Object.keys(list[0].g.attributes).sort(), sig = g => Object.keys(g.attributes).sort().map(k => k + g.attributes[k].itemSize).join();
    const sig0 = sig(list[0].g);
    for (const p of list) if (sig(p.g) !== sig0) throw new Error('pavement merge: parts with different attributes (' + sig(p.g) + ' vs ' + sig0 + ')');
    // the parts' boxes and the largest triangle
    let margin = 0;
    for (const p of list) {
      const P = p.g.attributes.position.array, I = p.g.index.array;
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (let v = 0; v < P.length; v += 3) { const x = P[v], z = P[v + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
      for (let t = 0; t < I.length; t += 3) {
        const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
        const ex = Math.max(P[a], P[b], P[c]) - Math.min(P[a], P[b], P[c]), ez = Math.max(P[a + 2], P[b + 2], P[c + 2]) - Math.min(P[a + 2], P[b + 2], P[c + 2]);
        if (ex > margin) margin = ex; if (ez > margin) margin = ez;
      }
      p.box = [x0, z0, x1, z1];
      yield 'pavement:boxes';   // (G2065: a part a step - the town's roads, merged in flight, were one ~90 ms step)
    }
    margin += 0.5;
    const cellKey = (x, z) => (Math.floor(x / C) + 32768) * 65536 + (Math.floor(z / C) + 32768);
    const cells = new Map();
    if (!(o.split !== undefined ? o.split : BATCH.split)) {
      // WHOLE PARTS (the default, G926): a part is never cut. Parts whose boxes (grown by the largest triangle) meet are
      // one COMPONENT - the only parts that can overlap on screen - and a component goes whole to the cell of its box's
      // centre; the components of a cell share its mesh. (Cutting parts per cell made more meshes, not fewer: Jolene's
      // strips are 1.2-2.4 km long - 6 strips became 13 cell pieces at 1 km.)
      const par = list.map((_, i) => i), find = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const A = list[i].box, B = list[j].box;
        if (A[0] - margin <= B[2] && B[0] - margin <= A[2] && A[1] - margin <= B[3] && B[1] - margin <= A[3]) par[find(i)] = find(j);
      }
      const uni = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
      const rad = b => Math.hypot(b[2] - b[0], b[3] - b[1]) / 2;
      const comps = new Map();
      list.forEach((p, i) => { const r = find(i), c = comps.get(r); if (!c) comps.set(r, { box: p.box.slice(), idx: [i] }); else { c.box = uni(c.box, p.box); c.idx.push(i); } });
      // THE GROUPS: a component joins the group it grows least, while the group's box stays within `reach` of a sphere
      // (BATCH.reach, 1.5 km half-diagonal) or within 5 % of its own when it is already bigger (a turnaround at the end
      // of a 2.4 km runway joins the runway's group); what lies further off keeps a mesh of its own - A2-RUNWAYS'
      // culling, per group. (Grid cells did not do it: the airfield straddles the cell lines.)
      const groups = [], REACH = o.reach || BATCH.reach, gOf = new Int32Array(list.length);
      for (const c of Array.from(comps.values()).sort((a, b) => rad(b.box) - rad(a.box))) {
        let best = -1, br = Infinity;
        groups.forEach((g, gi) => { const r = rad(uni(g.box, c.box)); if (r <= Math.max(REACH, rad(g.box) * 1.05) && r < br) { best = gi; br = r; } });
        if (best < 0) { groups.push({ box: c.box.slice() }); best = groups.length - 1; } else groups[best].box = uni(groups[best].box, c.box);
        for (const i of c.idx) gOf[i] = best;
      }
      list.forEach((p, i) => { const k = gOf[i], tris = [];
        for (let t = 0; t < p.g.index.count; t += 3) tris.push(t);
        let cl = cells.get(k); if (!cl) cells.set(k, cl = []); cl.push({ p, tris }); });
    } else {
    // THE SPLIT (o.split): per cell by triangle; the contested zones, and the zones that touch joined
    const zones = [];
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const A = list[i].box, B = list[j].box, x0 = Math.max(A[0], B[0]), z0 = Math.max(A[1], B[1]), x1 = Math.min(A[2], B[2]), z1 = Math.min(A[3], B[3]);
      if (x0 <= x1 && z0 <= z1) zones.push([x0 - margin, z0 - margin, x1 + margin, z1 + margin]);
    }
    const par = zones.map((_, i) => i), find = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
    for (let i = 0; i < zones.length; i++) for (let j = i + 1; j < zones.length; j++) {
      const A = zones[i], B = zones[j];
      if (A[0] <= B[2] && B[0] <= A[2] && A[1] <= B[3] && B[1] <= A[3]) par[find(i)] = find(j);
    }
    const gbox = new Map();
    zones.forEach((z, i) => { const r = find(i), b = gbox.get(r); if (!b) gbox.set(r, z.slice()); else { b[0] = Math.min(b[0], z[0]); b[1] = Math.min(b[1], z[1]); b[2] = Math.max(b[2], z[2]); b[3] = Math.max(b[3], z[3]); } });
    const zoneCell = zones.map((z, i) => { const b = gbox.get(find(i)); return cellKey((b[0] + b[2]) / 2, (b[1] + b[3]) / 2); });
    const zgrid = new Map(), gk = (i, j) => (i + 32768) * 65536 + (j + 32768);
    zones.forEach((z, i) => { for (let a = Math.floor(z[0] / ZG); a <= Math.floor(z[2] / ZG); a++) for (let b = Math.floor(z[1] / ZG); b <= Math.floor(z[3] / ZG); b++) { const k = gk(a, b); let l = zgrid.get(k); if (!l) zgrid.set(k, l = []); l.push(i); } });
    const keyAt = (x, z) => {
      const l = zgrid.get(gk(Math.floor(x / ZG), Math.floor(z / ZG)));
      if (l) for (const i of l) { const q = zones[i]; if (x >= q[0] && x <= q[2] && z >= q[1] && z <= q[3]) return zoneCell[i]; }
      return cellKey(x, z);
    };
    // every triangle to its cell, per part (the part's triangles keep their own order)
    for (const p of list) {
      const P = p.g.attributes.position.array, I = p.g.index.array, by = new Map();
      for (let t = 0; t < I.length; t += 3) {
        const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
        const k = keyAt((P[a] + P[b] + P[c]) / 3, (P[a + 2] + P[b + 2] + P[c + 2]) / 3);
        let l = by.get(k); if (!l) by.set(k, l = []); l.push(t);
      }
      for (const [k, tris] of by) { let cl = cells.get(k); if (!cl) cells.set(k, cl = []); cl.push({ p, tris }); }
    }
    }
    yield 'pavement:cells';
    // each cell: the vertices its triangles use, compacted, part after part in draw order
    const owned = new Set();
    for (const [, cl] of cells) {
      let nV = 0, nI = 0;
      for (const e of cl) {
        const I = e.p.g.index.array, nv = e.p.g.attributes.position.count, map = new Int32Array(nv).fill(-1), verts = [], idx = new Uint32Array(e.tris.length * 3);
        let q = 0;
        for (const t of e.tris) for (let s = 0; s < 3; s++) { const v = I[t + s]; if (map[v] < 0) { map[v] = verts.length; verts.push(v); } idx[q++] = map[v]; }
        e.verts = verts; e.idx = idx; nV += verts.length; nI += idx.length;
      }
      const g = new THREE.BufferGeometry(), arrays = {};
      for (const k of names) { const A = list[0].g.attributes[k]; arrays[k] = new A.array.constructor(nV * A.itemSize); }
      const index = new (nV > 65535 ? Uint32Array : Uint16Array)(nI);
      let vo = 0, io = 0, order = Infinity;
      const rows = [], grids = [], where = [];
      for (const e of cl) {
        const G = e.p.g;
        // (WS-369) where each part's vertices start, for the border laid later (sideApply): a whole road grid's slots are known from its rows
        { const q = G.userData.pav, whole = !!(q && q.kind === 'road' && e.idx.length === (q.rows - 1) * (q.cols - 1) * 6 && e.verts.length === q.rows * q.cols);
          where.push({ key: e.p.key, vo, n: e.verts.length, rows: whole ? q.rows : 0 }); }
        // ROAD-FAR-LOD: a whole road part is a grid (rows across, cols along) - where its triangles start, for roadLod below
        { const q = G.userData.pav; if (q && q.kind === 'road' && e.idx.length === (q.rows - 1) * (q.cols - 1) * 6) grids.push({ at: io, rows: q.rows, cols: q.cols }); }
        for (const k of names) { const A = G.attributes[k], s = A.itemSize, src = A.array, dst = arrays[k]; let w = vo * s;
          for (const v of e.verts) { const r = v * s; for (let c = 0; c < s; c++) dst[w++] = src[r + c]; } }
        for (let i = 0; i < e.idx.length; i++) index[io + i] = e.idx[i] + vo;
        vo += e.verts.length; io += e.idx.length;
        order = Math.min(order, e.p.order);
        const P = G.userData.pavRow; if (P && !owned.has(P)) { owned.add(P); rows.push(P); }
        yield 'pavement:copy';   // (G2065: a part a step)
      }
      for (const k of names) { const A = list[0].g.attributes[k]; g.setAttribute(k, new THREE.BufferAttribute(arrays[k], A.itemSize, A.normalized)); }
      g.setIndex(new THREE.BufferAttribute(index, 1));
      // G2065: THE BOUNDING SPHERE IN SLICES, THREE'S OWN (BufferGeometry.computeBoundingSphere): the box of every position
      // (Box3.expandByPoint: Math.min / Math.max per axis), its centre ((min + max) * 0.5), the largest squared distance
      // to it (Vector3.distanceToSquared), its root - the same operations in the same order, so the same sphere to the
      // bit (the merged groups' culling unchanged); 65 536 vertices a step
      { const Pa = arrays.position, nv = Pa ? Pa.length / 3 : 0, STEP = 65536;
        if (!Pa || !nv) g.computeBoundingSphere();
        else {
          let mnx = Infinity, mny = Infinity, mnz = Infinity, mxx = -Infinity, mxy = -Infinity, mxz = -Infinity;
          for (let v0 = 0; v0 < nv; v0 += STEP) { for (let v = v0, ve = Math.min(nv, v0 + STEP); v < ve; v++) { const x = Pa[v * 3], y = Pa[v * 3 + 1], z = Pa[v * 3 + 2];
              mnx = Math.min(mnx, x); mny = Math.min(mny, y); mnz = Math.min(mnz, z); mxx = Math.max(mxx, x); mxy = Math.max(mxy, y); mxz = Math.max(mxz, z); }
            yield 'pavement:sphere'; }
          const cx = (mnx + mxx) * 0.5, cy = (mny + mxy) * 0.5, cz = (mnz + mxz) * 0.5;
          let r2 = 0;
          for (let v0 = 0; v0 < nv; v0 += STEP) { for (let v = v0, ve = Math.min(nv, v0 + STEP); v < ve; v++) { const dx = cx - Pa[v * 3], dy = cy - Pa[v * 3 + 1], dz = cz - Pa[v * 3 + 2];
              r2 = Math.max(r2, dx * dx + dy * dy + dz * dz); }
            yield 'pavement:sphere'; }
          g.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, cy, cz), Math.sqrt(r2));
        } }
      g.userData.pavRows = rows; g.userData.pavParts = where; if (grids.length && grids.length === cl.length) g.userData.pavGrids = grids;
      g.userData.pav = { kind: 'merged', parts: new Set(cl.map(e => e.p.i)).size, verts: nV, tris: nI / 3 };
      out.push({ geo: g, order, parts: g.userData.pav.parts });
      yield 'pavement:merge';
    }
    for (const p of list) delete p.g.userData.pavRow;   // the rows are the merged geometries' now
    return out;
  }
  // ---- WS-369 (A0 22 Dec 2026): THE BORDER LAID LATER ----------------------------------------------------------
  // The border rule (sideOver) costs the page 3-4.5 s of waiting for the roads (the card, 22 Dec: 10.8 s without, 13.9-15.3 s with).
  // So the roads are built WITHOUT it for the first frame, and the house worker builds each again WITH it once the player flies,
  // at its lowest priority; only the heights and the normals come back (the rule moves heights alone: the same vertices, the same
  // triangles), copied into the drawn geometry a few thousand vertices a frame. sideSlot: the slot of a whole road grid's vertex v
  // in a merged geometry - mergeSteps copies a part's vertices in their first use (a, b, a+1, a+1, b, b+1 a quad): the first two
  // stations interleaved, then in order; slotOf its inverse. sideApply: slots [q0, q1) of the part at vo (mapped: merged; else the
  // road's own geometry, slot = vertex). The bytes are a side-on build's (GATE PAVEMENT 1c)
  const SIDELATE = { budget: 24576 };   // vertices a frame (24 bytes each: 3 heights' floats and 3 normals' uploaded)
  const sideSlot = (q, nV) => q < 2 * nV ? (q & 1 ? nV + (q >> 1) : q >> 1) : q;
  const sideSlotOf = (v, nV) => v < nV ? 2 * v : v < 2 * nV ? 2 * (v - nV) + 1 : v;
  // st (optional): the lift seen, { max (m), n1 (vertices raised over 1 cm), n5 (over 5 cm) } - what the player may see move
  // WS-846 (A0 29 Dec, the user's black roads on the 3080: every road pitch black a minute or two into a flight, runways fine): under
  // POINTS36 (on by default since candidate 1) the drawn geometry's normal is 4 x int16, normalized (tagRow / norm16), and the worker's
  // answer is the side-on build's FLOAT normal, 3 a vertex. The floats were written 3 apart into the Int16Array: -1..1 truncated to 0 or
  // +-1, on the wrong slots - a normal of ~0, NaN in the light, black, a few vertices spared (the dashes). The destination's form is read
  // off N: an Int16Array takes i16() of the float at 4 a vertex (w left at its 0), the bytes tagRow gives a side-on build; an int16 answer
  // (a tagged side-on build) is copied 4 a vertex, or read back to floats for a float mesh. Positions are 3 x float in both forms
  function sideApply(P, N, vo, nV, y, nrm, q0, q1, mapped, st) {
    const n4 = N instanceof Int16Array, s4 = nrm instanceof Int16Array;
    for (let q = q0; q < q1; q++) { const v = mapped ? sideSlot(q, nV) : q, d = (vo + q) * 3, e = v * (s4 ? 4 : 3);
      if (st) { const L = y[v] - P[d + 1]; if (L > st.max) st.max = L; if (L > 0.01) { st.n1++; if (L > 0.05) st.n5++; } }
      P[d + 1] = y[v];
      if (n4) { const f = (vo + q) * 4; if (s4) { N[f] = nrm[e]; N[f + 1] = nrm[e + 1]; N[f + 2] = nrm[e + 2]; } else { N[f] = i16(nrm[e]); N[f + 1] = i16(nrm[e + 1]); N[f + 2] = i16(nrm[e + 2]); } }
      else if (s4) { N[d] = nrm[e] / P36.N; N[d + 1] = nrm[e + 1] / P36.N; N[d + 2] = nrm[e + 2] / P36.N; }
      else { N[d] = nrm[e]; N[d + 1] = nrm[e + 1]; N[d + 2] = nrm[e + 2]; } }
  }
  // the part's x, z at three vertices against the worker's (xz: v 0, the middle, the last): a part that is not where it is thought stays as it is
  function sideCheck(P, vo, nV, n, xz, mapped) {
    const vs = [0, n >> 1, n - 1];
    for (let k = 0; k < 3; k++) { const q = mapped ? sideSlotOf(vs[k], nV) : vs[k], d = (vo + q) * 3; if (P[d] !== xz[k * 2] || P[d + 2] !== xz[k * 2 + 1]) return false; }
    return true;
  }
  // the worker's answer from a side-on build: heights, normals, the three x, z (house_worker.js pave, m.side)
  function sidePack(g) {
    const P = g.attributes.position.array, n = P.length / 3, y = new Float32Array(n), xz = new Float32Array(6);
    for (let v = 0; v < n; v++) y[v] = P[v * 3 + 1];
    [0, n >> 1, n - 1].forEach((v, k) => { xz[k * 2] = P[v * 3]; xz[k * 2 + 1] = P[v * 3 + 2]; });
    const nrm = g.attributes.normal.array;
    return { r: { n, y, nrm, xz }, tr: [y.buffer, nrm.buffer] };
  }

  // ---- PAVE-UNDER (A0, the user 20 Dec 2026: "clear next priority, the 30 FPS comfortable at home"): THE GROUND UNDER A SOLID
  // PAVEMENT IS NOT SHADED -----------------------------------------------------------------------------------------
  // The pavement is transparent (its sides fade) and writes no depth, so the ground - the dearest pixels of the frame - was shaded
  // whole under every runway and apron and then painted over. Where the pavement is solid for sure (opaqueDepth, the law the ground is
  // SUNK by) a depth-only copy of its inside is drawn before the ground, half-way down between the two (sinkAt / 2): the ground there
  // fails the depth test and the pavement passes it. Nothing is drawn that was not drawn; where the ground should stray over the copy
  // it is shaded, as before. The 3080 at 5120x1440, HOME: along 02/20 37.3 -> 28.5 ms, the stand 31.8 -> 23.0 (the trial).
  // A strip's copy comes off its COARSE form (02/20 refined is 1.5 M triangles), past the depth where the ground is ~60 cm down; an
  // apron's or a taxiway's off its own vertices. A road far from any runway has none (o.under, the builders'). ?paveunder=0 = before.
  const UNDER = { on: !(typeof location !== 'undefined' && /[?&]paveunder=0(?:&|$)/.test(location.search || '')), mat: null, meshes: new Set(), tris: 0, share: 0.5, stripIn: 2, slice: 200000 };
  if (typeof window !== 'undefined') window.FLYDIY_PAVEUNDER = UNDER;
  UNDER.set = b => { UNDER.on = !!b; for (const m of UNDER.meshes) { if (!m.parent) UNDER.meshes.delete(m); else m.visible = UNDER.on; } return UNDER.on; };
  // the copy of g's solid inside: of(v) -> { d0, from, a, b } of a vertex's pavement (d0 the depth it is solid from, `from` the least
  // depth copied, a / b the road's faded ends in metres, len its length) or null for none
  function* underSteps(THREE, g, of, src) {
    const A = g.attributes.aPav, P = g.attributes.position, I = g.index && g.index.array; if (!A || !P || !I || !P.array || !A.array) return null;
    // WS-846 (A0 29 Dec, the packed form's readers): a point is either kind - 56 bytes (aPav u, v, dEdge, shoulder: 4 a vertex) or
    // POINTS36 (aPav u, v: 2 a vertex; dEdge in aPavT .z, int16 / P36.N x P36.D - point()'s d, the shader's). Read 4 apart from a
    // 2-wide aPav, a coarse strip's copy (built after make() packed it) took another vertex's u for its depth and dropped every
    // vertex past the first half
    const w4 = A.itemSize === 4, T = g.attributes.aPavT, ta = !w4 && T && T.itemSize === 4 ? T.array : null; if (!w4 && !ta) return null;
    const pa = A.array, pp = P.array, map = new Int32Array(P.count).fill(-1), pos = [], idx = [];
    const take = v => { if (map[v] !== -1) return map[v]; const Q = of(v), dE = w4 ? pa[v * 4 + 2] : ta[v * 4 + 2] / P36.N * P36.D, u = w4 ? pa[v * 4] : pa[v * 2];
      if (!Q || !(dE >= Q.from) || u < Q.a || (Q.b > 0 && u > Q.len - Q.b)) return (map[v] = -2);
      map[v] = pos.length / 3; pos.push(pp[v * 3], pp[v * 3 + 1] - UNDER.share * sinkAt(dE, Q.d0), pp[v * 3 + 2]); return map[v]; };
    for (let t = 0; t < I.length; t += 3) {
      const a = take(I[t]), b = take(I[t + 1]), c = take(I[t + 2]); if (a >= 0 && b >= 0 && c >= 0) { idx.push(a, b, c); if (src) src.push(t / 3); }
      if (t && t % (UNDER.slice * 3) === 0) yield 'pavement:under';
    }
    if (!idx.length) return null;
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    G.setIndex(new THREE.BufferAttribute(new (pos.length / 3 > 65535 ? Uint32Array : Uint16Array)(idx), 1)); G.computeBoundingSphere();
    return G;
  }
  // stood as the pavement mesh's own child: taken away with it, freed with its geometry. renderOrder -0.9: after what stands
  // in front of the ground (-1), before the ground (-0.4 .. -0.1, render_world ORDER_NOTE)
  // WS-812: a mesh to stand at the eye - world vertices, at the world's identity (its parent too); its ray and its sphere follow
  function eyeAdd(m) {
    if (!EYE.on || !m || !m.isMesh || EYE.set.has(m)) return false;
    if (m.position.x || m.position.y || m.position.z || m.rotation.x || m.rotation.y || m.rotation.z || m.scale.x !== 1 || m.scale.y !== 1 || m.scale.z !== 1) return false;
    if (m.parent) { m.parent.updateWorldMatrix(true, false); const e = m.parent.matrixWorld.elements; for (let i = 0; i < 16; i++) if (e[i] !== (i % 5 ? 0 : 1)) return false; }
    const rc = m.raycast;   // (a ray is the world's: the translation off, the sphere back in the world, for the call)
    m.raycast = function (r, hits) { const E = this.matrixWorld.elements, sx = E[12], sz = E[14], S = this.geometry && this.geometry.boundingSphere, cx = S ? S.center.x : 0, cz = S ? S.center.z : 0;
      E[12] = 0; E[14] = 0; if (S) { S.center.x = cx + sx; S.center.z = cz + sz; }
      try { return rc.call(this, r, hits); } finally { E[12] = sx; E[14] = sz; if (S) { S.center.x = cx; S.center.z = cz; } } };
    m.userData.pavEye = true; EYE.set.add(m);
    if (EYE.O[0] === EYE.O[0]) eyePlace(m);
    return true;
  }
  // the mesh at the origin, its sphere's centre in its own space (the world's, kept on the geometry, less the origin)
  function eyePlace(m) {
    const ox = EYE.O[0], oz = EYE.O[1];
    if (m.position.x !== ox || m.position.z !== oz) { m.position.set(ox, 0, oz); EYE.placed++; }
    // THE WORLD MATRIX, WRITTEN HERE (Game 28 Dec, ws812eye-1: the first cut was INERT): render_premises freezeStatic turns
    // matrixWorldAutoUpdate off on every child of the roads group, and three r186 never recomputes a matrixWorld then - not even
    // with updateMatrixWorld(true). The position moved, the sphere moved, modelMatrix stayed the identity: no tag in the program,
    // and the culling sphere 24 km off its mesh at the far strips. So the mesh's world matrix and its children's (the depth copy:
    // an identity child) are set from the position here, frozen or not (eyeAdd held its parent to the identity)
    const E = m.matrixWorld.elements;
    if (E[12] !== ox || E[14] !== oz || E[13] !== 0) {
      m.updateMatrix();
      if (m.parent) m.matrixWorld.multiplyMatrices(m.parent.matrixWorld, m.matrix); else m.matrixWorld.copy(m.matrix);
      EYE.written++;
    }
    for (const c of m.children) { const C = c.matrixWorld.elements; if (C[12] !== E[12] || C[14] !== E[14]) { if (c.matrixAutoUpdate) c.updateMatrix(); c.matrixWorld.multiplyMatrices(m.matrixWorld, c.matrix); } }
    const g = m.geometry, S = g && g.boundingSphere; if (!S) return;
    const u = g.userData;   // (a new sphere, or one recomputed in place since: its centre is the world's again)
    if (u.pavEyeS !== S || !u.pavEyeSet || S.center.x !== u.pavEyeSet[0] || S.center.z !== u.pavEyeSet[1]) { u.pavEyeC0 = [S.center.x, S.center.z]; u.pavEyeS = S; }
    S.center.x = u.pavEyeC0[0] - ox; S.center.z = u.pavEyeC0[1] - oz; u.pavEyeSet = [S.center.x, S.center.z];
  }
  // THE TAG IS A CONVENTION (A0 28 Dec): every mesh drawn with the table program (or the depth copy's) stands at WHOLE METRES, or is
  // an eye mesh (eyeAdd's, or the identity child of one: its depth copy) at the tag, or at the world's 0 before the first tick, its
  // basis the identity. Anything else is red: a stray mesh at a quarter-metre fraction would be shifted by the chunk; one off whole
  // metres is outside the law. Every pass of the scene (the generator's roads, the editor's strips and aprons, the player's edits).
  // GATE PAVEMENT 18 asks it of a built scene, GATE STRIPINC of the island at load and after every edit
  function eyeAudit(scene) {
    const out = { n: 0, eye: 0, whole: 0, bad: [] };
    if (!scene || !scene.traverse) return out;
    scene.updateMatrixWorld(true);
    const fr = v => v - Math.floor(v), isTag = v => Math.abs(fr(v) - EYE.tag) < 0.002;
    scene.traverse(o => {
      if (!o.isMesh || !o.material) return;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      if (!ms.some(m => isTable(m) || (UNDER.mat && m === UNDER.mat))) return;
      out.n++;
      const E = o.matrixWorld.elements, x = E[12], z = E[14], name = (o.name || o.type) + ' at ' + x.toFixed(3) + ',' + z.toFixed(3);
      const P = o.parent, eye = !!(o.userData.pavEye || (P && P.userData && P.userData.pavEye && o.matrix.equals(new o.matrix.constructor())));
      const whole = fr(x) === 0 && fr(z) === 0, tagged = isTag(x) && isTag(z);
      if (eye) { out.eye++;
        let id = true; for (let i = 0; i < 12; i++) if (i % 4 !== 3 && E[i] !== (i % 5 ? 0 : 1)) id = false;
        if (!id || E[13] !== 0) out.bad.push(name + ': an eye mesh turned, scaled or lifted (the chunk takes only x and z off)');
        else if (!tagged && !(x === 0 && z === 0)) out.bad.push(name + ': an eye mesh off the tag');
        else {   // (Game 28 Dec: the drawn matrix IS the origin, and the culling sphere sits on the world's vertices - a frozen matrix kept both apart)
          const M = o.userData.pavEye ? o : P, S = M.geometry && M.geometry.boundingSphere, u = M.geometry && M.geometry.userData;
          if (EYE.set.has(M) && EYE.O[0] === EYE.O[0] && (x !== EYE.O[0] || z !== EYE.O[1])) out.bad.push(name + ': its drawn matrix is not the eye origin (' + EYE.O.join(', ') + ') - the program sees no tag');
          if (o === M && S && u && u.pavEyeC0 && (Math.abs(S.center.x + x - u.pavEyeC0[0]) > 1e-6 || Math.abs(S.center.z + z - u.pavEyeC0[1]) > 1e-6)) out.bad.push(name + ': its culling sphere is off its vertices (' + (S.center.x + x - u.pavEyeC0[0]).toFixed(1) + ' m)');
        }
      } else if (!whole) out.bad.push(name + (tagged ? ': at the eye tag without being an eye mesh (the chunk would shift it)' : ': off whole metres'));
      else out.whole++;
    });
    return out;
  }
  // every frame, before the first pass: the eye's cell, every eye mesh at it (one value for every pass of the picture). (The eye is
  // the camera as worldUpdate finds it - the loop places the camera after: the origin lags a picture, harmless, any origin is exact)
  function eyeTick(eye) {
    if (!EYE.on || !EYE.set.size || !eye) return;
    const C = EYE.cell, ox = Math.floor(eye.x / C + 0.5) * C + EYE.tag, oz = Math.floor(eye.z / C + 0.5) * C + EYE.tag;
    if (ox !== EYE.O[0] || oz !== EYE.O[1]) { EYE.O = [ox, oz]; EYE.snaps++; }
    for (const m of EYE.set) { if (!m.parent) { EYE.set.delete(m); continue; } eyePlace(m); }   // (a mesh taken away keeps its last origin: its picture is still right)
  }
  function underStand(THREE, mesh, G) {
    if (!G || typeof MATLIB === 'undefined') return null;   // (a bench without the material library: no depth copy, the picture is the same)
    if (!UNDER.mat) { UNDER.mat = MATLIB.make(THREE, 'basic', { colorWrite: false }, 'pavement / runways and aprons / depth under them');   // pre-ok: colorWrite false, depth only
      // (WS-812: a child of an eye-origin mesh stands where it stands - its translation off, as the pavement's own chunk does)
      UNDER.mat.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + EYE_GLSL); };
      UNDER.mat.customProgramCacheKey = () => 'pavement:under:eye1'; }
    const m = new THREE.Mesh(G, UNDER.mat); m.name = 'pavement:under'; m.renderOrder = -0.9; m.castShadow = m.receiveShadow = false; m.matrixAutoUpdate = false; m.visible = UNDER.on; m.raycast = () => {};
    m.userData.paveUnder = true; mesh.add(m); UNDER.meshes.add(m); UNDER.tris += G.index.count / 3;
    mesh.geometry.addEventListener('dispose', () => { if (UNDER.meshes.delete(m)) { UNDER.tris -= G.index.count / 3; G.dispose(); } if (m.parent) m.parent.remove(m); });
    return m;
  }
  // a strip: g its geometry with the coarse rows (stripCoarse, or the strip itself while it stands coarse), d0 its opaqueDepth
  function underStrip(THREE, mesh, g, d0) {
    if (!UNDER.on || !g || d0 === null || d0 === undefined || !isFinite(d0)) return null;
    const Q = { d0, from: d0 + UNDER.stripIn, a: -Infinity, b: 0, len: 0 }, it = underSteps(THREE, g, () => Q); let r; do r = it.next(); while (!r.done);
    return underStand(THREE, mesh, r.value);
  }
  // a merged mesh (mergeSteps): each vertex by its row - the part's own under depth (make's o.under)
  function* underMerged(THREE, mesh) {
    // (WS-846: under POINTS36 the row is aPavT .w, there is no aPavId - the merged aprons and taxiways had no copy at all)
    const g = mesh.geometry, rows = g.userData.pavRows, id = g.attributes.aPavId, T = g.attributes.aPavT, t4 = !id && T && T.itemSize === 4 ? T.array : null;
    if (!UNDER.on || !rows || !(id || t4)) return null;
    const by = new Map(); for (const R of rows) if (R.under) by.set(R.row, R.under); if (!by.size) return null;
    const ia = id ? id.array : null, rowOf = ia ? v => ia[v] : v => t4[v * 4 + 3];
    const src = ROADLOD_BY_G.has(g) ? [] : null, m = underStand(THREE, mesh, yield* underSteps(THREE, g, v => by.get(rowOf(v)) || null, src));
    if (m && src) roadCullUnderLink(g, m, m.geometry, src);   // ROAD-CULL: the road's under copy is cut with it
    return m;
  }
  // ---- ROAD-FAR-LOD (A0, the user 10 Dec: "our runways are super laggy"): THE FAR ROADS' COARSE ROWS -----------
  // Jolene's roads are ONE merged mesh (the 25 km island road's box meets every other's): 4.2 M triangles, ~40 rows across
  // every 3 m, never culled - 3.1 ms of a 23 ms frame at the home stand (3080, 2560x1440). The mesh, its vertices, its one draw
  // and the parts' draw order stay; only the INDEX is composed: chunks of CH stations, the full triangles within `near`
  // metres of the eye, past it every second station on the rows that carry the shape (the sides, the edge, where the edge's
  // lift ends, the centre, and none further apart than GAP). Colours, marks and edges are per pixel off aPav (linear across),
  // so they do not change. Looked at again when the eye has moved `move` metres. The wheels read terrainH, never a mesh.
  // Graphics > terrain > 'far strips and roads' (pavlod): 'full' puts the full index back.
  // UNDER THE FAR-STRIP LAW (A0 12 Dec, after Pacific's hotfix 168): the roads ride the strips' row - 'full' none, 'coarse' past
  // `near` (450 m), 'auto' (the default) past `auto` x the view's factor (render_world STRIPLOD.k: further in a narrower view or
  // a taller canvas, never nearer). `auto` is Infinity - the roads FULL under the default - until the pixel test (old against new
  // from the ground, 300 m and 1 km up, HOME and a town, clean twice) passes at 450 m x k (A0 13 Dec: run 2 read the right LOD
  // state but 1 of its 24 views ran before an edge artifact stopped it; nothing visible may change under 'auto' unproven).
  // `dist`: the distance the last compose used
  const ROADLOD = { near: 450, auto: 450, dist: 450, move: 40, every: 15, timing: false, CH: 32, GAP: 1.6, room: 600000, set: new Set(), tris: 0, full: 0, composed: 0, sent: 0, ms: 0,
    cull: { on: roadCullOn(),   // ?roadcull=0 or sessionStorage 'flydiy.roadcull' = '0': off (the old layout, every far chunk). Mode 'zero' by default (k14, the 1060's interleaved pans, 22 Dec: compose p50 0.5 / p90 1.0 / max 2.2 ms against compact's 1.7 / 2.5 / 3.2, pan p95 49 against 55 (off 60), uploads 1/6)
    margin: 35 * Math.PI / 180, turn: 10 * Math.PI / 180, mode: 'zero', pitchPad: 10 * Math.PI / 180, keepR: 150, yaw: 0, half: 0, h: -1, dn: 0, ex: 0, ez: 0,
    cut: 0, kept: 0, live: 0, ucut: 0, fb: 0, fbU: 0, laySent: 0, uSent: 0, draws: {} } };   // ROAD-CULL (roadLodTick). The rigs' counters: cut / kept far triangles of the last compose, live = the triangles drawn (kept far + near), ucut = the under copy's triangles cut, fb / fbU = draws a camera the cut was not composed for took on the fallback (the uncut layout; the under copy's own index), laySent = indices sent to the uncut layout since the load, uSent = to the under copy's cut (ROAD-CULL-6), draws = per camera kind ('road:main', 'road:main:fb', 'road:<camera name or type>:fb', 'under:...'): { n draws, tris triangles drawn } - a rig reads its deltas   // room: indices kept free for the near part; sent: indices sent since the load
  function roadCullOn() {
    try { if (typeof location !== 'undefined' && /[?&]roadcull=0(?:&|$)/.test(location.search || '')) return false; } catch (e) {}
    try { if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('flydiy.roadcull') === '0') return false; } catch (e) {}
    return true;
  }
  const ROADLOD_BY_G = new WeakMap();   // the merged geometry -> its L (underMerged links the under copy to it)
  // roadLod: the mesh REGISTERED at the merge (cheap); its far index is built only the first time the LOD turns on (roadLodBuild),
  // so nothing is held while the roads are FULL (Assist 13 Dec: +15.7 MB arrayBuffers under 'auto' = FULL, the 1060's memory)
  // mesh (ROAD-CULL): the mesh that draws g - its draws are guarded (roadCullHook): a camera the cut was not composed for draws the uncut layout
  function roadLod(THREE, g, mesh) {
    if (!g.userData.pavGrids || !g.index) return null;
    const L = { THREE, g, fullAttr: g.index, full: null, far: null, ch: null, attr: null, lb: 0, on: false, x: 0, y: 0, z: 0, cam: null, cut: 0, W: Math.PI, yaw: 0, ex: 0, ez: 0, under: null, lay: null, layW: 0, layLive: 0, layBase: 0, prU: roadLodPrimeOn(), live: 0 };
    ROADLOD.set.add(L); ROADLOD_BY_G.set(g, L); g.addEventListener('dispose', () => ROADLOD.set.delete(L));
    if (mesh) roadCullHook(mesh, L.g, { L, tag: 'road', ctr: 'fb', active: () => !!L.attr && L.g.index === L.attr, live: () => L.live,
      fall: () => L.lay ? [L.lay, L.layBase, L.layW, L.layLive] : [L.fullAttr, 0, Infinity, L.fullAttr.count / 3] });   // (no lay: never while a cut stands - roadLaySync runs on every cut compose)
    return L;
  }
  // ROAD-CULL-6 (Perf Lead 23 Dec: GATE ROUNDTRIP's "the first 40 frames after roll-out 1 upload under 16 MB of buffers" - bufferData only,
  // i.e. a GL buffer MADE in flight - read Cub 37 / Cessna 44 on roadcull-5 against master's 14 / 22). roadcull-3 made the uncut layout
  // (L.lay) and the under copy's cut index as new attributes at the first cut compose; roadcull-4 primed the road's own index as [full |
  // the layout's room] (2N) - but a layout bigger than that room (F + n > N: any road group mostly near, the merge's small meshes round
  // HOME) still took a buffer of its own, F + max(room, 1.5 n) = 2.4 MB or more each, and the layout is drawn ONLY by a camera the cut was
  // not composed for: its first draw, the one that makes it on the card, was rollanim's fallback on the roll-out's first frame. THE
  // LAYOUT NOW SHARES THE CUT'S BUFFER: L.attr = [the cut (0 .. lb) | the uncut layout (lb ..)], made at the compose where master made its
  // one layout buffer, and drawn by the main camera from that frame on (the cut half) - so whatever camera draws it first sends both halves
  // in the same bufferData master's layout was sent in, and a fallback only moves the draw range (never a new buffer, never a whole send).
  // The road's own index is the mesh's as on master (no 2N copy: -4 bytes x N held). The under copy is still primed: [its own index | its
  // cut copy] in its mesh's own index, which every draw of the copy (any camera, the load's) sends. ROADLOD.prime: true / false forces the
  // copy's priming (the gate's stubs), null = the cut on and the gfx row's LOD on (pavlod coarse, or auto with ROADLOD.auto finite)
  function roadLodPrimeOn() {
    if (ROADLOD.prime === true || ROADLOD.prime === false) return ROADLOD.prime;
    if (!ROADLOD.cull.on) return false;
    try { const G = typeof window !== 'undefined' && window.GFX && window.GFX.get ? window.GFX.get() : null, pm = G ? G.pavlod : null;
      return pm === 'coarse' || (pm === 'auto' && isFinite(ROADLOD.auto)); } catch (e) { return false; }
  }
  // THE RANGES (ROAD-CULL-6): a compose ADDS its ranges, it never clears them. three r186 sends an attribute's ranges on its next draw and
  // clears them then (and onUploadCallback below clears them after a first draw, which sends the whole buffer and keeps the ranges); a
  // compose that cleared them (-5's L.attr / lay / copy) dropped what an earlier compose had written and no draw had sent yet - a mesh out
  // of the frustum, the layout drawn only by a fallback: a stale index on the card (a hole or a ghost), or, the version moved with no range
  // left, the whole buffer sent again. Past 64 ranges they fold into one span (a mesh hidden for long)
  function roadRange(A, s, n) {
    if (!(n > 0) || !A.addUpdateRange) return;
    const R = A.updateRanges; if (R && R.length >= 64) { let a = s, b = s + n; for (const r of R) { if (r.start < a) a = r.start; if (r.start + r.count > b) b = r.start + r.count; } A.clearUpdateRanges(); A.addUpdateRange(a, b - a); return; }
    A.addUpdateRange(s, n);
  }
  function roadIdx(L, n) {   // n: a length, or the array itself
    const A = new L.THREE.BufferAttribute(typeof n === 'number' ? new Uint32Array(n) : n, 1); if (L.THREE.DynamicDrawUsage) A.setUsage(L.THREE.DynamicDrawUsage);
    const cb = A.onUploadCallback; A.onUploadCallback = function () { if (this.clearUpdateRanges) this.clearUpdateRanges(); if (cb) cb.apply(this, arguments); };
    return A;
  }
  // ---- ROAD-CULL's GUARD (airfields' review, 23 Dec): the culled index is SHARED by every render of the frame, and a far chunk out of
  // the wedge has no triangle in it. So each draw of the road mesh (and of its under copy) asks: is this camera the one the cut was
  // composed for (identity), and can it, from its own matrices (matrixWorld + projectionMatrix, a jitter or a view offset included), see
  // nothing the cut took out? If not - another camera (the garage view's capCam, worldWarmDraw's clone, rollanim's, a paused photo
  // mode's moved main camera, an orthographic one, a borrowed main camera aimed elsewhere) - that ONE draw takes the UNCUT LAYOUT
  // (roadLaySync: master's own 450 m layout, a third index on the card, sent only when a chunk comes or leaves near, as master sent it)
  // with its own draw range: exactly what master gave every camera, so a foreign camera costs what it did on master and only the cut is
  // new. The culled one is back after the draw (onAfterRender). three r186 reads geometry.index and drawRange between onBeforeRender and
  // onAfterRender (renderObject). Nothing is uploaded on a fallback; C.fb / C.fbU count them, C.draws by camera kind. The under copy (no
  // LOD on master) falls back to its own index. The full-resolution index stays where master used it: the LOD off ('full').
  // M: { L, tag, ctr, active() - the LOD's index in place, live() - its triangles, fall() -> [attr, start, count, triangles] }. Every draw
  // while active is counted in ROADLOD.cull.draws by camera kind ('main' = the camera the cut was composed for; else its name or type)
  function roadCullHook(mesh, g, M) {
    const pb = mesh.onBeforeRender, pa = mesh.onAfterRender, keys = new WeakMap(); let sw = null;
    // the counter's keys made once per camera (no string built a draw): main / main:fb, and the camera's own name or type / :fb
    const keysOf = cam => { let K = cam && keys.get(cam); if (K) return K; const nm = (cam && (cam.name || cam.type)) || 'none';
      K = { m: M.tag + ':main', mf: M.tag + ':main:fb', o: M.tag + ':' + nm, of: M.tag + ':' + nm + ':fb' }; if (cam) keys.set(cam, K); return K; };
    mesh.onBeforeRender = function (r, s, cam) {
      pb.apply(this, arguments); sw = null; if (!M.active()) return;
      const ok = roadCullSafe(M.L, cam), C = ROADLOD.cull, K = keysOf(cam), mine = !!cam && cam === M.L.cam;
      const k = mine ? (ok ? K.m : K.mf) : (ok ? K.o : K.of), e = C.draws[k] || (C.draws[k] = { n: 0, tris: 0 });
      if (ok) { e.n++; e.tris += M.live(); return; }
      const f = M.fall(); sw = [g.index, g.drawRange.start, g.drawRange.count]; g.index = f[0]; g.drawRange.start = f[1]; g.drawRange.count = f[2]; e.n++; e.tris += f[3]; C[M.ctr]++;
    };
    mesh.onAfterRender = function () { if (sw) { g.index = sw[0]; g.drawRange.start = sw[1]; g.drawRange.count = sw[2]; sw = null; } pa.apply(this, arguments); };
  }
  // the camera's view for the cut: its heading (yaw, the bearing atan2(x, z) of its view direction), its pitch down (dn) and the half-span
  // of the horizontal bearings its frustum covers, read off the corners of its OWN projection (zoom, aspect, a view offset, a roll, a jitter
  // all in it), tilted by `tilt` about the horizontal axis across the heading (the compose's nod margin). half = PI when the frustum holds
  // the nadir or the zenith (then every bearing is in view). A great-circle edge between two corners that passes no pole spans the
  // bearings between theirs, so the corners bound the span
  const RCV = { yaw: 0, dn: 0, half: 0 }, RC_NDC = [-1, -1, 1, -1, 1, 1, -1, 1], RC_C = new Float64Array(12);
  function roadCullView(cam, tilt, out) {
    const m = cam.matrixWorld.elements, pi = cam.projectionMatrixInverse && cam.projectionMatrixInverse.elements;
    let fx = -m[8], fy = -m[9], fz = -m[10]; const fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl;
    const yaw = Math.atan2(fx, fz); out.yaw = yaw; out.dn = Math.asin(Math.max(-1, Math.min(1, -fy)));
    const ax = Math.cos(yaw), az = -Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt);
    let sx = 0, sy = 0, sz = 0;
    for (let i = 0; i < 4; i++) {
      const nx = RC_NDC[2 * i], ny = RC_NDC[2 * i + 1]; let px, py, pz;
      if (pi) { const w = pi[3] * nx + pi[7] * ny + pi[15]; px = (pi[0] * nx + pi[4] * ny + pi[12]) / w; py = (pi[1] * nx + pi[5] * ny + pi[13]) / w; pz = (pi[2] * nx + pi[6] * ny + pi[14]) / w; }   // (NDC z = 0: finite under any far plane)
      else { const ty = Math.tan(cam.fov * Math.PI / 360) / (cam.zoom || 1); px = nx * ty * cam.aspect; py = ny * ty; pz = -1; }
      let x = m[0] * px + m[4] * py + m[8] * pz, y = m[1] * px + m[5] * py + m[9] * pz, z = m[2] * px + m[6] * py + m[10] * pz;
      if (tilt) { const d = ax * x + az * z, cx = -az * y, cy = az * x - ax * z, cz = ax * y;   // Rodrigues about a = (ax, 0, az)
        x = x * ct + cx * st + ax * d * (1 - ct); y = y * ct + cy * st; z = z * ct + cz * st + az * d * (1 - ct); }
      const l = Math.hypot(x, y, z) || 1; RC_C[3 * i] = x / l; RC_C[3 * i + 1] = y / l; RC_C[3 * i + 2] = z / l; sx += x / l; sy += y / l; sz += z / l;
    }
    // a pole inside the frustum: on the inner side of each of the four planes (corner i, corner i+1, the eye) as the frustum's centre is
    for (const py of [-1, 1]) {
      let inside = true;
      for (let i = 0; i < 4 && inside; i++) { const a = 3 * i, b = 3 * ((i + 1) % 4);
        const nx = RC_C[a + 1] * RC_C[b + 2] - RC_C[a + 2] * RC_C[b + 1], ny = RC_C[a + 2] * RC_C[b] - RC_C[a] * RC_C[b + 2], nz = RC_C[a] * RC_C[b + 1] - RC_C[a + 1] * RC_C[b];
        const sc = nx * sx + ny * sy + nz * sz; if (ny * py * Math.sign(sc) < -1e-9) inside = false; }
      if (inside) { out.half = Math.PI; return out; }
    }
    let half = 0;
    for (let i = 0; i < 4; i++) { const x = RC_C[3 * i], z = RC_C[3 * i + 2]; if (Math.hypot(x, z) < 1e-9) { out.half = Math.PI; return out; }
      let a = Math.abs(Math.atan2(x, z) - yaw); if (a > Math.PI) a = 2 * Math.PI - a; if (a > half) half = a; }
    out.half = Math.min(Math.PI, half); return out;
  }
  // may `cam` draw L's culled index? Yes when nothing was cut; else only the camera the cut was composed for (identity), perspective,
  // within 0.95 keepR of the compose's eye (d), and every bearing its frustum spans (v.half round its heading), moved by up to asin(d / keepR)
  // for the eye's offset (a cut chunk lies keepR or more from that eye), inside the wedge the cut kept (L.W round L.yaw). Exact: a jitter
  // or a small turn passes, a 180-deg snap that no compose followed does not
  const RCS = { yaw: 0, dn: 0, half: 0 };
  function roadCullSafe(L, cam) {
    if (!(L.cut > 0)) return true;
    if (!cam || cam !== L.cam || !cam.isPerspectiveCamera || !cam.matrixWorld) return false;
    const v = roadCullView(cam, 0, RCS); if (!(v.half < Math.PI)) return false;
    const m = cam.matrixWorld.elements, kR = ROADLOD.cull.keepR, d = Math.hypot(m[12] - L.ex, m[14] - L.ez); if (!(d < 0.95 * kR)) return false;
    let dy = Math.abs(v.yaw - L.yaw); if (dy > Math.PI) dy = 2 * Math.PI - dy;
    return v.half + dy + Math.asin(d / kR) <= L.W;
  }
  // WS-635 (Perf Lead's HP profile, 25 Dec: the island's far index was 5.3 s of the HP's ONE worldAtRest frame - the first tick built
  // every merged road at once). The build RESUMES: maxChunks > 0 adds that many more chunks (ROADLOD.CH stations of one grid) and
  // returns null until the last grid's last chunk is in (the state on L.bld: the grid, the chunk's first station); no maxChunks (the
  // tick, as before) finishes it in one go. The grid's preface and the chunk's body are the same text, run in the same order on the
  // same arrays (the merged index and positions are never written after the merge; a grid's preface is run again, the same, on a
  // resume), so the far index and the chunks are the same to the bit however it was sliced. roadLodPrep (the loading screen's step
  // 'roads') drives the slices
  function roadLodBuild(L, maxChunks) {
    const g = L.g, G = g.userData.pavGrids;
    const B = L.bld || (L.bld = { k: 0, i0: 0, I: L.fullAttr.array, P: g.attributes.position.array, A: point(g), ch: [], far: [] });
    const I = B.I, P = B.P, A = B.A, ch = B.ch, far = B.far; let left = maxChunks > 0 ? maxChunks : Infinity;
    for (; B.k < G.length; B.k++, B.i0 = 0) {
      const q = G[B.k];
      const m = q.rows - 1, n = q.cols - 1;
      // the vertex at station i, row j, read off the quads (a, b, a+1, a+1, b, b+1: i the station, b the next one)
      const at = (i, j) => { const ii = Math.min(i, n - 1), jj = Math.min(j, m - 1), k = q.at + (ii * m + jj) * 6; return I[k + (i > ii ? (j > jj ? 5 : 1) : (j > jj ? 2 : 0))]; };
      const keep = [0], d = []; for (let j = 0; j <= m; j++) d.push(A.d(at(0, j)));   // dEdge per row
      const v = j => A.v(at(0, j));
      const pin = new Set([m]); for (const s of [-1, 1]) for (const t of [0, SINK.liftIn]) { let b = -1, e = 0.05; for (let j = 0; j <= m; j++) if (Math.sign(v(j)) === s && Math.abs(d[j] - t) < e) { b = j; e = Math.abs(d[j] - t); } if (b >= 0) pin.add(b); }
      for (let j = 0; j <= m; j++) if (Math.abs(v(j)) < 1e-4) pin.add(j);
      for (let j = 1; j <= m; j++) if (pin.has(j) || v(j + 1 > m ? m : j + 1) - v(keep[keep.length - 1]) > ROADLOD.GAP) keep.push(j);
      for (let i0 = B.i0; i0 < n; i0 += ROADLOD.CH) {
        if (!(left-- > 0)) { B.i0 = i0; return null; }
        const i1 = Math.min(n, i0 + ROADLOD.CH), f0 = far.length; let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
        for (let i = i0; i <= i1; i++) for (const j of [0, m]) { const p = at(i, j) * 3; x0 = Math.min(x0, P[p]); x1 = Math.max(x1, P[p]); y0 = Math.min(y0, P[p + 1]); y1 = Math.max(y1, P[p + 1]); z0 = Math.min(z0, P[p + 2]); z1 = Math.max(z1, P[p + 2]); }
        for (let i = i0; i < i1; i += 2) { const e = Math.min(i1, i + 2);
          for (let r = 1; r < keep.length; r++) { const a = at(i, keep[r - 1]), b = at(e, keep[r - 1]), a1 = at(i, keep[r]), b1 = at(e, keep[r]); far.push(a, b, a1, a1, b, b1); } }
        ch.push({ s: q.at + i0 * m * 6, e: q.at + i1 * m * 6, f0, f1: far.length, x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, r: Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 });
      }
    }
    L.bld = null;
    L.full = I; L.far = Uint32Array.from(far); L.ch = ch; ROADLOD.built = (ROADLOD.built || 0) + 1;
    return L;
  }
  // roadLodPrep(maxChunks) -> true once every registered road has its far index: the next chunks of the first road still without one
  // (roadLodBuild, sliced). Called only while the LOD will be on (app.js's step, render_world's rule: 'coarse', or 'auto' with a finite
  // reach) - a road held FULL keeps no far index (Assist 13 Dec: +15.7 MB under 'full')
  function roadLodPrep(maxChunks) {
    for (const L of ROADLOD.set) if (!L.far) { roadLodBuild(L, Math.max(1, maxChunks | 0)); return false; }
    return true;
  }
  // THE UNDER COPY (airfields' review point 2): the depth-only copy under the solid parts of a road (underMerged) is its own mesh with
  // its own index, its triangles in the source's order (underSteps records each one's source triangle, src). A chunk's under triangles
  // are one run of it (c.u0..c.u1); a chunk out of the wedge has its run zeroed in the under copy's culled index, a chunk back in has
  // it back from the copy's own index (U.full, never rewritten: the guard's fallback) - only the runs that changed are sent. on = false
  // (no cut): the copy's own index again
  function roadCullUnder(L, on) {
    const U = L.under; if (!U) return;
    // (ROAD-CULL-4, primed: U.base > 0, ONE buffer [its own index | the cut copy]; no cut = the first half drawn, the copy kept as it is - its
    // flags still say which runs it holds zeroed - so a cut again sends only what changed, never a new buffer)
    if (!on || !(L.cut > 0)) { if (U.base) { U.cutOn = false; U.g.setDrawRange(0, U.fullN); } else { if (U.g.index !== U.full) U.g.setIndex(U.full); U.attr = null; } C_ucut(0); U.live = (U.fullN || U.full.count) / 3; return; }
    if (!U.mapped && L.ch) { const S = U.src, lb = t => { let a = 0, b = S.length; while (a < b) { const h = (a + b) >> 1; if (S[h] < t) a = h + 1; else b = h; } return a; };
      for (const c of L.ch) { c.u0 = lb(c.s / 3) * 3; c.u1 = lb(c.e / 3) * 3; if (U.base) c.uo = false; } U.mapped = true; }
    const all = !U.attr, B0 = U.base || 0, F = B0 ? U.full.array.subarray(0, U.fullN) : U.full.array;
    if (all) { U.attr = roadIdx(L, F.slice()); for (const c of L.ch) c.uo = false; }   // (not primed: ?roadcull=0 at the load, or the LOD turned on later from the menu)
    const O = B0 ? U.attr.array.subarray(B0) : U.attr.array;   // (ROAD-CULL-6: ranges added, never cleared here - roadRange)
    let a0 = -1, a1 = -1, sent = 0, cut = 0;
    const run = () => { if (a1 > a0) { if (!all) roadRange(U.attr, B0 + a0, a1 - a0); sent += a1 - a0; } };
    for (const c of L.ch) { const o = !!c.o && c.u1 > c.u0; if (o) cut += c.u1 - c.u0; if (o === c.uo) continue; c.uo = o;
      if (o) O.fill(0, c.u0, c.u1); else O.set(F.subarray(c.u0, c.u1), c.u0);
      if (c.u0 === a1) a1 = c.u1; else { run(); a0 = c.u0; a1 = c.u1; } }
    run(); if (sent || all) U.attr.needsUpdate = true; ROADLOD.cull.uSent += sent;
    if (B0) { U.cutOn = true; U.g.setDrawRange(B0, U.fullN); } else if (U.g.index !== U.attr) U.g.setIndex(U.attr);
    C_ucut(cut / 3); U.live = (F.length - cut) / 3;
  }
  function C_ucut(n) { const C = ROADLOD.cull; if (C) C.ucut = n; }
  // underMerged's copy of a ROADLOD road: linked, and its draws guarded as the road's
  function roadCullUnderLink(g, m, G, src) {
    const L = ROADLOD_BY_G.get(g); if (!L || !m || !G || !src || g.index !== L.fullAttr) return null;
    const U = { m, g: G, full: G.index, attr: null, src: Uint32Array.from(src), mapped: false, live: G.index.count / 3, base: 0, fullN: 0, cutOn: false }; L.under = U;
    if (L.prU) {   // ROAD-CULL-4/6: primed -> [its own index | the cut copy, equal to it] as the copy's own index, drawn on the first half, so its first draw (the load's) sends both
      const s = G.index.array, N = s.length, B = roadIdx(L, 2 * N); B.array.set(s, 0); B.array.set(s, N); G.setIndex(B); G.setDrawRange(0, N); U.full = U.attr = B; U.base = U.fullN = N; }
    roadCullHook(m, G, { L, tag: 'under', ctr: 'fbU', active: () => U.base ? U.cutOn : !!U.attr && U.g.index === U.attr, live: () => U.live, fall: () => [U.full, 0, U.fullN || Infinity, (U.fullN || U.full.count) / 3] });
    return U;
  }
  // THE UNCUT LAYOUT (airfields' review, 23 Dec: the fallback is what master gave every camera, never the full-resolution index): master's
  // 450 m layout - every chunk's far triangles in their own place, a near chunk's place zeroed, the near chunks' full triangles after F -
  // kept in the SECOND half of the cut's own buffer (ROAD-CULL-6: L.attr = [the cut | the layout], L.lb where the layout starts; the
  // zero cut and the layout are both F + n long, so both halves are sized as master sized its one). Composed with the cut, by master's
  // own rule: only the chunks that came or left near are sent (merged runs) and the near part after them; a pure turn changes no near
  // state and sends NOTHING here (GATE ROADLOD 8l). A camera the cut was not composed for draws it, the same buffer with its own draw
  // range (L.layBase, L.layW); L.layLive its triangles. all: L.attr was just made - written whole, sent whole with it on its first draw
  function roadLaySync(L, all) {
    const F = L.far.length, C = ROADLOD.cull, A = L.attr, base = L.lb, Y = A.array.subarray(base); let live = 0;
    for (const c of L.ch) live += c.n ? c.e - c.s : c.f1 - c.f0;
    if (all) { Y.set(L.far); for (const c of L.ch) c.ly = false; }
    let a0 = -1, a1 = -1, sent = 0, flip = !!all;
    const run = () => { if (a1 > a0) { if (!all) roadRange(A, base + a0, a1 - a0); sent += a1 - a0; } };
    for (const c of L.ch) { const v = !!c.n; if (v === c.ly) continue; c.ly = v; flip = true;
      if (v) Y.fill(0, c.f0, c.f1); else Y.set(L.far.subarray(c.f0, c.f1), c.f0);
      if (c.f0 === a1) a1 = c.f1; else { run(); a0 = c.f0; a1 = c.f1; } }
    run();
    if (flip) { let w = F; for (const c of L.ch) if (c.n) { Y.set(L.full.subarray(c.s, c.e), w); w += c.e - c.s; } if (!all) roadRange(A, base + F, w - F); sent += w - F; L.layW = w; }
    if (all) sent = L.layW;
    if (sent && !all) A.needsUpdate = true;
    L.lay = A; L.layBase = base; L.layLive = live / 3; L.layLast = sent; C.laySent += sent;
  }
  let roadLodT = -1e9, roadLodF = 0;
  function roadLodTick(eye, on, dist, cam) {
    if (!ROADLOD.set.size) return;
    // (THE USER 13 Dec, via A0: "seem to look ok, do it" - run 3c's picture, the far dirt tracks thinner past 450 m, against run 3d's
    // 2.2-2.5 ms of GPU on the 3080 at 5K: ROADLOD.auto = 450, the roads coarse past 450 m x the view's factor under 'auto' on every
    // preset; 'full' stays in the menu.) THE THROTTLE COUNTS FRAMES (every: 15, ~250 ms at 60 fps), never the clock: on by default now,
    // a performance.now() a frame would slide FRAMECOST's virtual-clock boot as the off path did (c4f35fb2e); ROADLOD.ms only when timing
    // OFF ('full', or 'auto' while ROADLOD.auto is Infinity): the full index back where it was composed, and nothing else - no clock
    // read, no throttle (FRAMECOST, Assist 13 Dec: a performance.now() a frame moved the node census's virtual clock and slid a
    // warm render from 'frames' into 'worldCompile', settle 22 renders shorter, the stand +23 draws - master's counts with this)
    if (!on) { for (const L of ROADLOD.set) { if (L.on) { L.g.setIndex(L.fullAttr); L.g.setDrawRange(0, Infinity); L.on = false; } L.cut = 0; roadCullUnder(L, false); } return; }
    const D = dist > 0 ? dist : ROADLOD.near, moved = Math.abs(D - ROADLOD.dist) > 1;
    // ROAD-CULL (Perf Lead 22 Dec, WS-298): the far index held EVERY road of the island - on the 1060 at Plateau w15 (Retro, 1920x1080,
    // eye ~375 m) 1.85 M of the frame's 7.3 M triangles were roads, and 1.76 M of them (95 %) outside the view, mostly 4-16 km off: one
    // merged mesh, so three.js can cull none of it. With `cam`, a far chunk stays only inside a WEDGE of bearings round the camera's
    // heading - the bearings the view's corners span + ROADLOD.cull.margin, by the chunk's own angular radius (below) - or within keepR;
    // the near chunks (< D) always. A pitch never cuts more: looking down only widens the wedge, to all of it at the nadir. The other cameras: the lakes' mirror
    // leaves road:merged out (water.js MIR_FLAT), the roads cast no shadow, the one CubeCamera (app.js) sees 100 m - inside the near ring.
    // The heading and the pitch are read EVERY frame: a turn (or a pitch) past cull.turn composes at once (a snap to the view behind included), before the frame draws.
    // The index is then COMPACT (the kept far chunks, then the near ones), sent whole up to its end. cull.on = false: the old layout.
    const C = ROADLOD.cull, useC = !!(C && C.on && cam && cam.isPerspectiveCamera);
    // THE WEDGE BY THE FRUSTUM'S OWN CORNERS (k14, the 1060's ground views: the first cut kept a 'nadir disc' of depth x tan(pitch + field +
    // margin) - from a strip on high ground over valley roads that kept half the island). The bearings the view spans are those of its
    // corners (roadCullView, off the camera's own projection: a roll, a portrait phone, a zoom, a look UP as well as down - airfields'
    // review 23 Dec: the first form clamped the pitch at level, a look up 45 deg had its top corners past the wedge). The wedge = the widest
    // span of the view as it is and nodded cull.pitchPad up and down, + margin; PI (nothing cut) once the view holds the nadir or the zenith.
    // A compose is due at once, whatever the throttle, on a turn or a pitch past cull.turn, a change of the view's span (a zoom), or the eye
    // 'move' metres (horizontal) off the compose's - so the guard's distance term (asin(d / keepR)) stays inside the margin at any speed.
    let yaw = 0, half = Math.PI, h0 = Math.PI, dn = 0, turned = false, ex = 0, ez = 0;
    if (useC) {
      cam.updateMatrixWorld(); const m = cam.matrixWorld.elements; ex = m[12]; ez = m[14];
      const v = roadCullView(cam, 0, RCV); yaw = v.yaw; dn = v.dn; h0 = v.half;
      let dy = Math.abs(yaw - C.yaw); if (dy > Math.PI) dy = 2 * Math.PI - dy;
      turned = !(dy <= C.turn) || !(Math.abs(dn - C.dn) <= C.turn) || Math.abs(h0 - C.h) > 0.02 || !(Math.hypot(ex - C.ex, ez - C.ez) < ROADLOD.move);
      if (turned) { let w = h0; if (w < Math.PI) w = Math.max(w, roadCullView(cam, C.pitchPad, RCV).half); if (w < Math.PI) w = Math.max(w, roadCullView(cam, -C.pitchPad, RCV).half);
        half = w < Math.PI ? Math.min(Math.PI, w + C.margin) : Math.PI; }
    }
    roadLodF++; if (!turned && roadLodF - roadLodT < ROADLOD.every) return; roadLodT = roadLodF; const now = ROADLOD.timing ? performance.now() : 0;
    if (useC) { if (turned) { C.yaw = yaw; C.half = half; C.dn = dn; C.h = h0; C.ex = ex; C.ez = ez; } else { yaw = C.yaw; half = C.half; ex = C.ex; ez = C.ez; } }
    for (const L of ROADLOD.set) {
      if (!L.far) roadLodBuild(L);
      const mode = useC ? 'cull-' + (C.mode === 'zero' ? 'zero' : 'compact') : 'layout';
      const swap = L.mode !== mode; if (swap) { L.mode = mode; L.attr = null; for (const c of L.ch) c.n = undefined; }   // a switch of mode composes at once
      if (L.on && !swap && !moved && !turned && Math.hypot(eye.x - L.x, eye.y - L.y, eye.z - L.z) < ROADLOD.move) continue;
      if (useC) {
        L.x = eye.x; L.y = eye.y; L.z = eye.z;
        let n = 0, k = 0, cut = 0;
        // near: by the eye as before; the wedge: bearings from the camera's own place (ex, ez: the guard reads the same)
        for (const c of L.ch) {
          c.n = Math.hypot(c.x - eye.x, c.y - eye.y, c.z - eye.z) - c.r < D;
          if (c.n) { n += c.e - c.s; c.o = false; continue; }
          const dx = c.x - ex, dz = c.z - ez, h = Math.hypot(dx, dz); let keep = half >= Math.PI || h <= c.r + C.keepR;
          if (!keep) { let a = Math.abs(Math.atan2(dx, dz) - yaw); if (a > Math.PI) a = 2 * Math.PI - a; keep = a <= half + Math.asin(Math.min(1, c.r / h)); }
          c.o = !keep; if (keep) k += c.f1 - c.f0; else cut += c.f1 - c.f0;
        }
        C.cut = cut / 3; C.kept = k / 3; C.live = (k + n) / 3; ROADLOD.culled = C.cut;
        L.cam = cam; L.cut = cut / 3; L.W = half; L.yaw = yaw; L.ex = ex; L.ez = ez;
        roadCullUnder(L, true); L.live = (k + n) / 3;   // (the uncut layout: roadLaySync, once L.attr stands - it lives in its second half)
        if (C.mode === 'zero') {
          // ZERO: the old layout kept (every chunk's far triangles in their own place, on the card), a chunk near OR out of the wedge has its
          // place zeroed; a turn sends only the chunks that changed state (the wedge's two edges), in merged runs, and the near part only
          // when a chunk came or left near. Cheap to compose; the zeroed places still cost an index fetch each on the card
          // (ROAD-CULL-6: [the cut | the uncut layout], each half F + max(room, 1.5 n) as master's one layout buffer, but never past F + N - the
          // near part is never more than the whole road (n <= N), so a small mesh holds no 2.4 MB room it can never use and never grows)
          const F = L.far.length, all = !L.attr || L.lb < F + n || L.attr.array.length - L.lb < F + n, sent0 = ROADLOD.sent;
          if (all) { const H = F + Math.min(L.full.length, Math.max(ROADLOD.room, Math.ceil(n * 1.5))); L.attr = roadIdx(L, 2 * H); L.lb = H; L.attr.array.set(L.far); }
          roadLaySync(L, all);
          const O = L.attr.array;
          let a0 = -1, a1 = -1, nearCh = all;
          const run = () => { if (a1 > a0 && !all) roadRange(L.attr, a0, a1 - a0); if (a1 > a0) ROADLOD.sent += a1 - a0; };
          for (const c of L.ch) {
            const st = c.n ? 1 : c.o ? 2 : 0; if (!all && st === c.st) continue;
            if ((c.st === 1) !== (st === 1)) nearCh = true; c.st = st;
            if (st) O.fill(0, c.f0, c.f1); else if (!all) O.set(L.far.subarray(c.f0, c.f1), c.f0);
            if (c.f0 === a1) a1 = c.f1; else { run(); a0 = c.f0; a1 = c.f1; }
          }
          run();
          if (nearCh) { let w = F; for (const c of L.ch) if (c.n) { O.set(L.full.subarray(c.s, c.e), w); w += c.e - c.s; } if (!all) roadRange(L.attr, F, w - F); ROADLOD.sent += w - F; L.w = w; }
          if (all) ROADLOD.sent += L.w;
          if (ROADLOD.sent > sent0 || all) { L.attr.needsUpdate = true; ROADLOD.composed++; }
          if (L.g.index !== L.attr) L.g.setIndex(L.attr); L.g.setDrawRange(0, L.w); L.on = true;
          ROADLOD.tris = L.w / 3; ROADLOD.full = L.full.length / 3;
          if (ROADLOD.timing) { const t = performance.now() - now; ROADLOD.ms = Math.max(ROADLOD.ms, t); (ROADLOD.hist || (ROADLOD.hist = [])).push([+t.toFixed(2), ROADLOD.sent - sent0]); }
          continue;
        }
        const allC = !L.attr || L.lb < k + n || L.attr.array.length - L.lb < L.far.length + n;   // (ROAD-CULL-6: [the compact cut | the uncut layout])
        if (allC) { const F = L.far.length, N = L.full.length, H = Math.min(F + N, Math.max(ROADLOD.room, Math.ceil((k + n) * 2))); L.attr = roadIdx(L, H + F + Math.min(N, Math.max(ROADLOD.room, Math.ceil(n * 1.5)))); L.lb = H; }
        roadLaySync(L, allC);
        const O = L.attr.array; let w = 0;
        for (const c of L.ch) if (!c.n && !c.o) { O.set(L.far.subarray(c.f0, c.f1), w); w += c.f1 - c.f0; }
        for (const c of L.ch) if (c.n) { O.set(L.full.subarray(c.s, c.e), w); w += c.e - c.s; }
        roadRange(L.attr, 0, w); ROADLOD.sent += w;
        L.w = w; L.attr.needsUpdate = true; ROADLOD.composed++;
        if (L.g.index !== L.attr) L.g.setIndex(L.attr); L.g.setDrawRange(0, L.w); L.on = true;
        ROADLOD.tris = L.w / 3; ROADLOD.full = L.full.length / 3;
        if (ROADLOD.timing) { const t = performance.now() - now; ROADLOD.ms = Math.max(ROADLOD.ms, t); (ROADLOD.hist || (ROADLOD.hist = [])).push([+t.toFixed(2), w]); }
        continue;
      }
      // THE LAYOUT: every chunk's far triangles in their own place, the near chunks' full triangles after them. A chunk that comes near
      // has its far place zeroed (no triangle), one that leaves has it back - so a move sends those places and the near part alone
      // (the far roads, ~10 MB, stay on the card), and nothing at all when no chunk changed side
      L.x = eye.x; L.y = eye.y; L.z = eye.z; L.cut = 0; roadCullUnder(L, false);
      const flip = []; let n = 0;
      let lv = 0; for (const c of L.ch) { const v = Math.hypot(eye.x - c.x, eye.y - c.y, eye.z - c.z) - c.r < D; if (v !== c.n) { c.n = v; flip.push(c); } if (v) n += c.e - c.s; lv += v ? c.e - c.s : c.f1 - c.f0; } L.live = lv / 3;
      const F = L.far.length, all = !L.attr || L.attr.array.length < F + n;
      if (all) { L.attr = roadIdx(L, F + Math.max(ROADLOD.room, Math.ceil(n * 1.5))); L.lb = 0; L.lay = null; L.attr.array.set(L.far); }
      const O = L.attr.array, send = (at, k) => { if (!all && k) roadRange(L.attr, at, k); ROADLOD.sent += k; };
      for (const c of all ? L.ch : flip) { if (c.n) O.fill(0, c.f0, c.f1); else if (!all) O.set(L.far.subarray(c.f0, c.f1), c.f0); if (!all) send(c.f0, c.f1 - c.f0); }
      if (all || flip.length) { let w = F; for (const c of L.ch) if (c.n) { O.set(L.full.subarray(c.s, c.e), w); w += c.e - c.s; } L.w = w; send(F, w - F); L.attr.needsUpdate = true; ROADLOD.composed++; }
      if (L.g.index !== L.attr) L.g.setIndex(L.attr); L.g.setDrawRange(0, L.w); L.on = true;
      ROADLOD.tris = L.w / 3; ROADLOD.full = L.full.length / 3; if (ROADLOD.timing) ROADLOD.ms = Math.max(ROADLOD.ms, performance.now() - now);
    }
    if (on) ROADLOD.dist = D;
  }
  function merge(THREE, parts, o) { const out = [], it = mergeSteps(THREE, parts, o, out); while (!it.next().done); return out; }
  const api = { hexCut: v => { if (v !== undefined) HEXC.value = +v; return HEXC.value; }, CLASSES, CLASS_DEF, SLOTS, RECIPE, KNOBS, ENTRY_KNOBS, PRESETS, resolve, NMARK, NSEG, get recipe() { return R; },
    PAVFAST: { fast, pavFast, FAST_SUB, stripPx, fbmTex, pavTile }, UNDER, underStrip, underMerged, underSteps, EYE, eyeAdd, eyeTick, eyeAudit, SIDELATE, sideSlot, sideSlotOf, sideApply, sideCheck, sidePack, ROADLOD, roadLod, roadLodPrep, roadLodBuild, roadLodTick, roadCullView, roadCullSafe, roadCullUnderLink, stripGeometry, stripCoarse, STRIPNEAR, stripNear, stripNearPick, stripReach, stripNearIndex, stripNearTick, stripPack, stripUnpack, pavPack, pavUnpack, warmMesh, roadGeometry, SIDE, polyGeometry, field, opaqueDepth, setGroundWx, groundWxTick, groundWxMult, groundWxColor, sinkAt, liftK, liftOver, translucent, SINK, REFINE, setKeep, NKEEP, shoulderFor, sharedLib, groundColor, surfaceColor, gradedMean, lanesOf, standMarks, marksOf, roadMarks, collapse, recorder, library, keysFor, make, set, reset, debug, pavtest, exportRecipe, dispose, GLSL, hook, mats: MATS, sinkBumpy, PIT, passHashes, passMask, MASK: () => MASK_ON, PASS: () => PASS_ON, ZERO: () => ZERO_ON,
    // G925-G928: the table, the one material, the merge, the A/B
    // G1390-G1393: the runway look (per surface type), its live overlay, the alpha's CPU twin
    LOOK_GROUPS, LOOK_KEYS, LOOK_WEAR, groupOf, lookOf, look, tintRGB, alphaTwin, snowWashTwin, rutLaw, twinNoise: { hash: tHash, noise: tNoise, fbm: tFbm },
    microNoiseReference: on => { noiseReference = !!on; if (TAB.mat) TAB.mat.needsUpdate = true; return noiseReference; },
    microNoiseStats: () => ({ reference: noiseReference, enabled: noiseActive(), requested: !!NOISE_ON, ...(noiseCache ? noiseCache.stats : {}) }),
    microFieldStats: () => ({ enabled: FIELD_ON && !fieldReference, reference: fieldReference, ...(fieldCache ? fieldCache.stats : {}) }),
    microFieldReference: on => { fieldReference = !!on; GLSLT = null; if (TAB.mat) TAB.mat.needsUpdate = true; },
    microWayStats: () => ({ enabled: WAY_ON && !wayReference, reference: wayReference, ...(wayCache ? wayCache.stats : {}) }),
    microWayReference: on => { wayReference = !!on; GLSLT = null; if (TAB.mat) TAB.mat.needsUpdate = true; },
    microStaticStats: () => ({ enabled: STATIC_ON && !staticReference, reference: staticReference, ...(staticCache ? staticCache.stats : {}) }),
    microStaticReference: on => { staticReference = !!on; GLSLT = null; if (TAB.mat) TAB.mat.needsUpdate = true; },
    P36, tagRow, point, hasRow, renormal,   // POINTS36
    setSoilWet, WET, cuts, CUT, CUTS_DEF, CUTS_GLSL, setSnowline, SNOWLINE, PV, PV_VEC, MODE, TAB, BATCH, tableGLSL, hookT, tableMat, isTable, DETAIL_CUT, detail, detailText, pack, merge, mergeSteps, onRebuild, ab, census, get table() { return MODE.table; } };
  return api;
})();
if (typeof module !== 'undefined' && module.exports) module.exports = PAVEMENT;
if (typeof window !== 'undefined') window.PAVEMENT = PAVEMENT;   // (a top-level const is no window property: the rigs read it here)
