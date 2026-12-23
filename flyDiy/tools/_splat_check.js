#!/usr/bin/env node
// GATE SPLAT — the island's ground library and its recipe (TERRAIN FOLLOW-UP
// item 3, 2026-09-21). The alpha splatting chantier (G438, G438.1) landed
// with nothing gating it: a set dropped from RECIPE.library with a code still
// naming it, a re-bake that lost a file, a textureGrad that crept back into
// the arrays - each would have shown as a blank or a dead GPU process, in the
// game, in front of the user. This holds the recipe, the store and the
// shader's rules in node; with --gpu it boots the game and holds the sampler
// budget and the bench's compile on this machine's Chrome.
//
//   node tools/_splat_check.js              -> "GATE SPLAT: PASS|FAIL"
//   node tools/_splat_check.js --gpu        -> + the census on Jolene and the fxc probe (Chrome, ~5 min: fxc takes 160 s on the bench's shader; --wait ms for the census)
//   node tools/_splat_check.js --selftest   -> negative verification
//
// WHAT IT GUARDS
//   1. THE RECIPE'S SHAPE (src/core/28b_ground_fields.js RECIPE): every code
//      2..14 has a row; the sets it names exist in the library; scales positive
//      where a set is named; the far slots a set or null; the mask / vary
//      tuples numeric and in range; the knobs inside their ranges and the
//      split pairs ordered; the grades name library sets with a hex gain and a
//      saturation; the library's keys unique with positive metres; CODES
//      derived cleanly (period, sharp positive; bias finite; the sets the
//      row's); the code count and the library fit the shader's constants.
//   1b. THE FIELDS DO NOT REPEAT (2026-09-23, the user on four aerial shots of
//      the muskeg: "your algorithm for generating puddles ... produces results
//      which you can clearly see the repetition ... no grid pattern shows").
//      The primitive wrapped its lattice indices mod N, so every field built
//      on it was periodic: the puddles every 133 m OF GROUND, the set mask
//      every 150 m, the blotch every 1152 m - 100 % of points bit-identical
//      one tile away, in x AND in z. This holds the untiled primitive (no %
//      in either twin, and the tiled one gone rather than left beside it),
//      samples each field one old pitch away and refuses a match, and takes a
//      POND CENSUS over 2 km: coverage, ponds per km2, the median pond, and
//      that a fifth of the ground is still dry - the packs the user asked for
//      ("there should be less of them ... probably in packs").
//   1c. A ROCK SET IS ITS SHIPPED TONE, A MINERAL SET KEEPS ITS HUE (the user on a shot of the
//      Jumbo Mine: "the rock assets have been fully colored green and they
//      look real bad ... revert at least for this texture"). normGains pulls
//      each set's mean onto the imagery's PER CHANNEL, which is right for a
//      vegetation set and a hue shift for rock, dirt, sand or snow - the
//      imagery's rock cells are forested rock. The carve-out existed and `mud`
//      was not in its list: gain 0.29/0.55/0.29 on Jolene, a green pull of
//      1.92, on the first (0.6) set of both muskeg and scrub. This measures the
//      REAL gains (the real manifest, the real island) and refuses any mineral
//      set whose gain is not one number, while requiring the vegetation sets to
//      still take the imagery's colour - a carve-out, not a retreat.
//      THEN THE ROCK SETS LEFT THE NORMALISATION ALTOGETHER (2026-09-23, the
//      user: "fix for the rock color not working at all ... restore only the rock
//      texture to its original tone"): one luminance gain still moved them - rocksA,
//      rocksB and cliff halved, rockyB at the 2.50 clamp - and the photograph of a
//      rock IS its tone. rocks*/rocky*/cliff/pebble take 1/1/1 and this rule holds
//      that exactly; sand, shingle, dirt, peat and snow do vary with the place and
//      keep their single gain.
//   2. THE MANIFEST vs THE STORE (the ground library's splat rows, src/viewer/
//      ground_tex.js, media/tex/ground/ - G910): the rows' order IS RECIPE.library
//      (a set's index is its layer in the arrays), their metres the library's,
//      four maps per set on disk at 512 (colour, normal, height, rough) and its
//      cooked layer file, a mean in 0..1 - GATE MEDIA's reverse direction.
//   3. THE SHADER'S RULES, STATIC (the GLSL splat_ground.js actually splices,
//      obtained by running the module against a stub THREE): no textureLod on
//      the arrays, and textureGrad only the chain's own on its carried gradients
//      (Sept 2026 an fxc INTERNAL ERROR under ANGLE/D3D that took the pane's GPU
//      process down; it links since - WS-445, 22 Dec); the chain inlined once,
//      its two loops alone (WS-445: sets x projections, hex corners); the loops over the codes
//      and the candidates bound by UNIFORMS (a constant bound unrolls the
//      material chain fourteen times); the arrays declared highp; the colour
//      decoded in the shader (no sRGB array upload); no `out` parameter on the
//      sample chain (one struct through it); the roughness left for the
//      Standard ring; the fields' constants the JS's (the GLSL string embeds
//      GROUND_FIELDS.C; the JS self-check passes).
//   4. --gpu (opt-in; needs Chrome and serves this checkout itself):
//      (c) tools/sampler_census.js on Jolene - every program that carries
//      uSplat is LINKED and at or under THE RATCHET (near ring 12, outer ring
//      14, premises patch 15 - the Standard near ring's envMap + dfgLUT
//      counted, 2026-09-21); (d) the bench's fragment shader through
//      tools/_glsl_probe.html - linked, no fxc internal error.
//
// NEGATIVE-VERIFIED: --selftest breaks rules of 1, 1b, 2 and 3 in turn (1b hands
// the gate the puddle field as it was on master - tiled every 133 m, 13 % water).
'use strict';
require('./_core_math_global.js');   // (T41b: CORE_MATH before a core file required alone - 00_registry's)
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { spawn } = require('child_process');

const ROOT = path.join(__dirname, '..');
const VERB = process.argv.includes('--verbose');
let fails = 0;
const verdict = (ok, line) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + line); };
const num = v => typeof v === 'number' && Number.isFinite(v);

// THE RATCHET (tools/sampler_census.js, 2026-09-21): units per island ground program, of 16.
// Raising a number needs a census and a line here saying what joined.
const RATCHET = { near: 12, outer: 14, patch: 15, max: 16 };

// ---- the module under test, and the GLSL it splices --------------------------
function loadRecipe() { delete require.cache[require.resolve('../src/core/28b_ground_fields.js')]; return require('../src/core/28b_ground_fields.js'); }
// run splat_ground.js against a stub THREE / document / manifest and take the
// strings make() returns: the shader text the game compiles, not a regex over the file
function spliceOf(G, srcText, lib, search, opts) {
  const V4 = class { constructor(x = 0, y = 0, z = 0, w = 0) { this.x = x; this.y = y; this.z = z; this.w = w; } set(x, y, z, w) { this.x = x; this.y = y; this.z = z; this.w = w; return this; } };
  const THREE = {
    Vector4: V4, Vector2: class { constructor(x = 0, y = 0) { this.x = x; this.y = y; } set(x, y) { this.x = x; this.y = y; return this; } },
    Color: class { constructor() { this.r = this.g = this.b = 1; } },
    DataArrayTexture: class { constructor() {} }, RGBAFormat: 1, UnsignedByteType: 2, RepeatWrapping: 3, LinearMipmapLinearFilter: 4, LinearFilter: 5,
  };
  const img = () => ({ complete: true, naturalWidth: 0 });
  const SETS = lib.map(([key, metres]) => ({ key, metres, px: 512, mean: [0.2, 0.2, 0.2], get diff() { return img(); }, get nor() { return img(); }, get height() { return img(); } }));
  const ctx = { GROUND_FIELDS: G, SPLAT_TEX_SETS: SETS, THREE, console, Promise, Uint8Array, Math, JSON, Object, Array,
    document: { createElement: () => ({ getContext: () => ({ drawImage() {}, getImageData: () => ({ data: new Uint8Array(4) }) }) }) },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, location: { search: search || '' } };
  ctx.window = ctx;
  // WS-216: the ground v2 program's stages ride the splat's make() (build.js MANIFEST: ground_v2.js before splat_ground.js)
  { const v2p = path.join(ROOT, 'src', 'viewer', 'ground_v2.js'); if (fs.existsSync(v2p)) vm.runInNewContext(fs.readFileSync(v2p, 'utf8'), ctx, { filename: 'ground_v2.js' }); }
  vm.runInNewContext(srcText, ctx, { filename: 'splat_ground.js' });
  return ctx.SPLAT_GROUND.make({}, null, opts);
}

// ---- 1. THE RECIPE'S SHAPE ----------------------------------------------------
function checkRecipe(G, splatSrc, quiet) {
  const R = G.RECIPE, out = [];
  const say = (ok, line) => { out.push([ok, line]); return ok; };
  const LIB = new Map(R.library.map(([k, m]) => [k, m]));
  say(R.library.length === new Set(R.library.map(x => x[0])).size, `library: ${R.library.length} sets, keys unique`);
  say(R.library.every(([k, m]) => typeof k === 'string' && /^[a-zA-Z]\w*$/.test(k) && num(m) && m > 0), 'library: every row [key, metres > 0]');
  const codes = Object.keys(R.codes).map(Number).sort((a, b) => a - b);
  // A CONTIGUOUS RUN FROM 2, and the top is no longer fixed: 15 `lush` was added
  // for Metlakatla (contract v1.20 - a premises `cover` polygon stamps it into the
  // island's own ttype grid), and a code may be added again. What must hold is
  // that there is no HOLE - the shader indexes its uniform arrays by the code.
  const TOP = codes[codes.length - 1];
  say(codes[0] === 2 && TOP >= 14 && codes.every((c, i) => c === i + 2), `codes: a contiguous run 2..${TOP} (${codes.join(' ')})`);
  const named = []; for (let c = 0; c <= TOP; c++) named.push(c);
  say(named.every(c => typeof R.names[c] === 'string' && R.names[c]), `names: 0..${TOP} named`);
  const NC = splatSrc.match(/const NCODE = (\d+), NLIB = (\d+)/);
  // (SHORES-2 G1962: a code may ride a free shader slot - the bank, 17, in the lake's slot 1, always emptied by the vote - so
  // the per-code arrays need not grow: `const BANK = 17, BANK_SLOT = 1` in splat_ground.js; the slot must be one the vote empties)
  const AL = splatSrc.match(/const BANK = (\d+), BANK_SLOT = (\d+);/), aliased = AL ? [+AL[1]] : [];
  const top = Math.max(...codes.filter(c => !aliased.includes(c)));
  say(!!NC && +NC[1] > top && +NC[2] >= R.library.length && (!AL || (+AL[2] === 1 && /w\[3\] \+= w\[1\]; w\[1\] = 0\.0;/.test(splatSrc))),
      `the shader's constants hold them: NCODE ${NC && NC[1]} > ${top}${AL ? ' (code ' + AL[1] + ' rides slot ' + AL[2] + ' (the lake slot), emptied by the vote)' : ''}, NLIB ${NC && NC[2]} >= ${R.library.length}`);
  let bad = [];
  for (const c of codes) {
    const r = R.codes[c], w = m => bad.push(`${c} ${R.names[c]}: ${m}`);
    if (!Array.isArray(r.tex) || r.tex.length !== 3) { w('tex is not a triplet'); continue; }
    if (!r.tex[0]) w('near A is empty');
    r.tex.forEach((k, j) => { if (k !== null && !LIB.has(k)) w(`near ${'ABC'[j]} '${k}' not in the library`); });
    if (!Array.isArray(r.scale) || r.scale.length !== 3 || !r.scale.every(num)) w('scale is not three numbers');
    else r.tex.forEach((k, j) => { if (k && !(r.scale[j] > 0)) w(`near ${'ABC'[j]} scale ${r.scale[j]} not positive`); });
    const far = r.far || [null, null, null], fs = r.farScale || [0, 0, 0];
    if (!Array.isArray(far) || far.length !== 3) w('far is not a triplet');
    else far.forEach((k, j) => { if (k !== null && !LIB.has(k)) w(`far ${'ABC'[j]} '${k}' not in the library`); if (k && !(fs[j] > 0)) w(`far ${'ABC'[j]} scale ${fs[j]} not positive`); });
    if (!Array.isArray(r.mix) || r.mix.length !== 4 || !r.mix.every(num)) w('mix is not four numbers');
    else { if (!(r.mix[0] >= 1 && r.mix[0] <= 400)) w(`mask cell ${r.mix[0]} outside 1..400 m`); if (!(r.mix[1] > 0 && r.mix[1] <= 8)) w(`mask sharpness ${r.mix[1]} outside 0..8`);
      if (Math.abs(r.mix[2]) > 1 || Math.abs(r.mix[3]) > 1) w('a mask bias outside -1..1'); }
    if (!Array.isArray(r.vary) || r.vary.length !== 3 || !r.vary.every(num)) w('vary is not three numbers');
    else { if (r.vary[0] < 0 || r.vary[0] > 90) w(`hue swing ${r.vary[0]} outside 0..90 deg`); if (r.vary[1] < 0 || r.vary[1] > 1) w(`value swing ${r.vary[1]} outside 0..1`); if (!(r.vary[2] > 0)) w('vary cell not positive'); }
    if (r.orient !== undefined && r.orient !== 'sea') w(`orient '${r.orient}' is not 'sea'`);
    if (r.para !== undefined && !(num(r.para) && r.para >= 0 && r.para <= 2)) w(`para ${r.para} outside 0..2`);
    if (r.wet !== undefined && !(num(r.wet) && r.wet >= 0 && r.wet <= 1)) w(`wet ${r.wet} outside 0..1`);
    if (r.poolScale !== undefined && !(num(r.poolScale) && r.poolScale > 0)) w('poolScale not positive');
    if (r.trond !== undefined) { if (c !== 6) w('trond (R1\'s sets) belongs to the rock (6)'); else if (!Array.isArray(r.trond) || r.trond.length !== 4) w('trond is not four sets (slab, face, micro, green)'); else r.trond.forEach((k, j) => { if (!LIB.has(k)) w(`trond ${['slab', 'face', 'micro', 'green'][j]} '${k}' not in the library`); }); }
  }
  say(!bad.length, `every code's row well-formed and naming library sets${bad.length ? ' - ' + bad.join('; ') : ''}`);
  const K = R.knobs, kb = [];
  const rng = (k, lo, hi) => { if (!(num(K[k]) && K[k] >= lo && K[k] <= hi)) kb.push(`${k} ${K[k]} outside ${lo}..${hi}`); };
  rng('cliffLo', 0, 89); rng('cliffHi', 0, 90); rng('oldLo', 0, 60); rng('oldHi', 0, 60); rng('denseLo', 0, 20); rng('denseHi', 0, 20);
  rng('splatWobble', 0, 100); rng('splatBlend', 0.3, 5); rng('beachRot', -360, 360); rng('triK', 0, 32);
  rng('detailFrom', 0, 20000); rng('detailTo', 0, 20000); rng('macroFrom', 0, 50000); rng('macroTo', 0, 50000); rng('macroMix', 0, 1); rng('macroNear', 0, 1); rng('macroExp', 0.1, 10);
  rng('hDepth', 0.001, 2); rng('seamDepth', 0.001, 2); rng('hexOn', 0, 1); rng('hexN', 0.1, 16); rng('hexRot', 0, 360); rng('nrmK', 0, 5); rng('specK', 0, 5); rng('sheen', 0, 1);
  rng('pudCell', 0, 1e4); rng('pudCover', 0, 1); rng('pudEdge', 0.0005, 0.2); rng('pudSlope', 0.1, 20); rng('lakeEdge', 0, 50); rng('para', 0, 1); rng('paraSteps', 1, 64);
  if (!(K.cliffLo < K.cliffHi)) kb.push('cliffLo >= cliffHi'); if (!(K.oldLo < K.oldHi)) kb.push('oldLo >= oldHi'); if (!(K.denseLo < K.denseHi)) kb.push('denseLo >= denseHi');
  if (!(K.detailFrom < K.detailTo)) kb.push('detailFrom >= detailTo'); if (!(K.macroFrom < K.macroTo)) kb.push('macroFrom >= macroTo');
  if (K.para !== 0) kb.push(`para ${K.para}: the parallax stays OFF until real displacement maps (G438.1)`);
  // ROCK-STUDY R1: the island's own rock (sTrond / sTrExpo) - the dial, the exposure, the joints, the green, the roughness, the fades
  if (K.rocks !== undefined) {
    rng('rocks', 0, 1); rng('rockHLo', -100, 3000); rng('rockHHi', -100, 3000); rng('rockBias', 0, 1); rng('rockOff', -1, 1); rng('rockMicro', 0, 1); rng('rockK', 0.1, 3);
    rng('rockJoint', 0.1, 8); rng('rockJointSoil', 0, 1); rng('rockJointDirt', 0, 1); rng('rockHollow', 0, 1); rng('rockGreen', 0, 4); rng('rockGreenRough', 0, 1); rng('rockWet', 0, 1); rng('rockRough', 0.1, 3);
    rng('rockMicroK', 0, 1); rng('rockMicroN', 0, 3); rng('rockMicroFrom', 0, 5000); rng('rockMicroTo', 0, 5000); rng('rockFarFrom', 0, 20000); rng('rockFarScale', 0.5, 8); rng('rockFarTo', 0, 20000); rng('rockNdvi', 0, 3); rng('rockNdviMid', -1, 1); rng('rockSlabM', 1, 200); rng('rockFaceM', 1, 200); rng('rockFaceTile', 0, 1); rng('rockFaceLo', 0, 89); rng('rockFaceHi', 1, 90); rng('rockGreenSat', 0, 2); rng('rockJointFar', 0, 5000); rng('rockSlabTone', 0, 1); rng('rockSlabTilt', 0, 1); rng('rockRing', 0, 1); rng('rockRingReach', 50, 2000); rng('rockLift', 0, 5); rng('rockAmp', 0, 6); rng('rockProud', 0, 2); rng('rockBoulders', 0, 1); rng('rockScatter', 0, 10); rng('rockMacro', 0, 1); rng('rockBoulderTone', 0, 4); rng('rockBoulderCon', 0, 6); rng('rockGrassMatch', 0, 1.5); rng('rockWeather', 0, 1); rng('rockGreenTint', 0, 4); rng('rockGreenK', 0, 3);
    if (!(K.rockFaceLo < K.rockFaceHi)) kb.push('rockFaceLo >= rockFaceHi');
    if (!(K.rockHLo < K.rockHHi)) kb.push('rockHLo >= rockHHi'); if (!(K.rockMicroFrom < K.rockMicroTo)) kb.push('rockMicroFrom >= rockMicroTo'); if (!(K.rockFarFrom < K.rockFarTo)) kb.push('rockFarFrom >= rockFarTo');
  }
  say(!kb.length, `knobs in range, the split pairs ordered, the parallax off${kb.length ? ' - ' + kb.join('; ') : ''}`);
  const gb = [];
  for (const k in R.grade) { const g = R.grade[k];
    if (!LIB.has(k)) gb.push(`grade '${k}' names no library set`);
    if (!(typeof g.gain === 'string' && /^#[0-9a-fA-F]{6}$/.test(g.gain))) gb.push(`grade ${k}: gain '${g.gain}' is not #rrggbb`);
    if (!(num(g.sat) && g.sat >= 0 && g.sat <= 2)) gb.push(`grade ${k}: sat ${g.sat} outside 0..2`);
    if (g.gloss !== undefined && !(num(g.gloss) && g.gloss >= 0 && g.gloss <= 1)) gb.push(`grade ${k}: gloss ${g.gloss} outside 0..1`);
    if (g.grass !== undefined && !(num(g.grass) && g.grass >= 0 && g.grass <= 1)) gb.push(`grade ${k}: grass ${g.grass} outside 0..1`); }
  say(!gb.length, `grades: ${Object.keys(R.grade).length} sets, a hex gain and a saturation each, a gloss in 0..1 where given${gb.length ? ' - ' + gb.join('; ') : ''}`);
  const cb = [];
  for (const c of codes) { const d = G.CODES[c], r = R.codes[c];
    if (!d) { cb.push(`${c}: no CODES row`); continue; }
    if (!(d.period > 0 && d.sharp > 0 && num(d.bias))) cb.push(`${c}: period ${d.period} sharp ${d.sharp} bias ${d.bias}`);
    if (d.sets[0] !== r.tex[0] || d.sets[1] !== r.tex[1]) cb.push(`${c}: CODES.sets is not the row's near pair`);
    if (d.name !== R.names[c]) cb.push(`${c}: name mismatch`);
    if ((r.wet !== undefined) !== (d.wet !== undefined)) cb.push(`${c}: wet not carried`); }
  say(!cb.length, `CODES derived from RECIPE cleanly (period = 6 x cell, sharp = 2 x sharpness, the near pair)${cb.length ? ' - ' + cb.join('; ') : ''}`);
  say(G.selfCheck(), 'GROUND_FIELDS.selfCheck(): the fields finite and in 0..1');
  if (!quiet) for (const [ok, line] of out) verdict(ok, line);
  return out.every(x => x[0]);
}

// ---- 2. THE MANIFEST vs THE STORE ---------------------------------------------
// G910: the splat's sets are the ground library's (src/viewer/ground_tex.js): its libs.splat rows, each naming a set
function parseManifest(text) {
  const c = {}; try { vm.runInNewContext(text + String.fromCharCode(10) + 'this.T = GROUND_TEX;', c); } catch (e) { return []; }
  const T = c.T; if (!T || !T.libs || !T.libs.splat) return [];
  return T.libs.splat.map(a => { const s = T.sets[a.set] || {};
    return { key: a.key, metres: +a.metres, px: T.px, mean: a.mean || [], files: [s.diff, s.nor, s.height, s.rough].map(f => f || '(none)'), layers: s.layers || '(none)' }; });
}
function checkManifest(G, text, rootDir, quiet) {
  const out = []; const say = (ok, line) => { out.push([ok, line]); return ok; };
  const rows = parseManifest(text), lib = G.RECIPE.library;
  say(rows.length === lib.length && rows.every((r, i) => r.key === lib[i][0]), `the manifest's order is RECIPE.library (${rows.length} of ${lib.length} sets, in order)`);
  say(rows.every((r, i) => lib[i] && Math.abs(r.metres - lib[i][1]) < 1e-6), 'each set\'s metres are the library\'s');
  say(rows.every(r => r.px === 512), 'every set at 512');
  say(rows.every(r => r.mean.length === 3 && r.mean.every(v => num(v) && v >= 0 && v <= 1)), 'a mean colour per set, linear 0..1');
  const missing = [];
  for (const r of rows) for (const f of r.files) { if (!/^media\/tex\/ground\/\w+_((diff|nor_gl|height|rough)_512\.[0-9a-f]{8}\.jpg|nor_gl_512\.[0-9a-f]{8}\.webp)$/.test(f))   /* (a normal map may be WebP: GATE ASSETS AS2 - media_lib's normal role; ground_sets.json norWebp) */ missing.push(f + ' (not a store path)'); else if (!fs.existsSync(path.join(rootDir, f))) missing.push(f); }
  for (const r of rows) { const f = r.layers; if (!/^media\/tex\/ground\/\w+_layers_512\.[0-9a-f]{8}\.gz\.bin$/.test(f)) missing.push(f + ' (not a cooked layer file)'); else if (!fs.existsSync(path.join(rootDir, f))) missing.push(f); }
  say(!missing.length, `four maps + the cooked layers per set present under media/tex/ground/ (${rows.length * 5})${missing.length ? ' - missing ' + missing.slice(0, 4).join(', ') + (missing.length > 4 ? ' ...' : '') : ''}`);
  say(!/data:/.test(text), 'no data: URI in the manifest');
  if (!quiet) for (const [ok, line] of out) verdict(ok, line);
  return out.every(x => x[0]);
}

// ---- 3. THE SHADER'S RULES, STATIC ---------------------------------------------
// G2075: the splat's text for one program - the lean row's (SPLAT_ONE defined: one set a type, the vote in registers) or the full
// programs' (the arrays); every other directive (the GS_* measuring strips) kept as written
function oneVariant(text, on) {
  const st = []; const keep = () => st.every(e => e.k !== 'one' || e.live);
  return text.split('\n').filter(l => {
    const t = l.trim();
    if (/^#if(def|ndef)?\b/.test(t)) { const one = /^#ifdef\s+SPLAT_ONE\b/.test(t); st.push({ k: one ? 'one' : 'other', live: one ? on : true }); return !one && keep(); }
    if (/^#else\b/.test(t)) { const e = st[st.length - 1]; if (e && e.k === 'one') { e.live = !on; return false; } return keep(); }
    if (/^#endif\b/.test(t)) { const e = st.pop(); return !(e && e.k === 'one') && keep(); }
    return keep();
  }).join('\n');
}
function checkShader(G, splice, quiet) {
  const out = []; const say = (ok, line) => { out.push([ok, line]); return ok; };
  const glslAll = splice.glslCommon + splice.glslMap + splice.glslNormal + splice.glslRough;
  const glsl = oneVariant(glslAll, false);   // the full programs' text (the rules below hold for both; the lean one's own after)
  // WS-445 (23 Dec; G2610's Sept rule re-scoped, not dropped): textureGrad on the arrays LINKS on today's ANGLE/driver (box bench 22 Dec:
  // no internal error, 0.1-0.3 s a probe) and is what lets the chain run as one loop. It stays in its cage: textureLod never (it drops the
  // anisotropic filter); a textureGrad only in sTile / sFetch, on the chain's own gradients (e1..e3, gFx/gFy - the chain rule from gPdx/gPdy,
  // taken once at the hook's top level), and no derivative taken inside the chain (a dFdx in divergent flow is the real trap)
  { const grads = glsl.match(/textureGrad\s*\([^;]*;/g) || [];
    say(!/textureLod\s*\(/.test(glsl), 'no textureLod anywhere in the splat (it drops the anisotropic filter; fxc internal error in Sept 2026)');
    say(grads.length >= 2 && grads.length <= 4 && grads.every(g => /^textureGrad\((uSplat|uSplatN), vec3\((u[123]|uv), layer\), (e[123]x|gFx), (e[123]y|gFy)\)/.test(g)),
      'the textureGrads on the arrays (' + grads.length + ') are the chain\x27s own (sTile\x27s corners, sFetch\x27s normal) on its carried gradients');
    say(/vec3 gPdx = vec3\(0\.0\), gPdy = vec3\(0\.0\);/.test(glsl), 'the chain\x27s gradients declared once (gPdx / gPdy: render_world sets them at the hook\x27s top level)'); }
  say(/uniform highp sampler2DArray uSplat, uSplatN;/.test(glsl), 'the two arrays declared highp sampler2DArray');
  say((glsl.match(/texture(Grad)?\(uSplat,/g) || []).length >= 1 && (glsl.match(/texture(Grad)?\(uSplatN,/g) || []).length >= 1, 'the arrays read with texture() / the chain\x27s textureGrad()');
  // THE LEAN PROGRAM'S OWN TEXT (G2075: #ifdef SPLAT_ONE ... #else - the full programs keep the arrays, the lean one the registers)
  const lean = oneVariant(glslAll, true);
  say(/for \(int i = 0; i < uSNCode; i\+\+\)/.test(glsl) && /for \(int j = 0; j < uSNCand; j\+\+\)/.test(glsl), 'the full programs\' code and candidate loops bound by uniforms (uSNCode, uSNCand)');
  say(/for \(int j = 0; j < uSNSlot; j\+\+\) \{[\s\S]{0,1500}?sMatPass\(/.test(lean), 'the lean program\'s candidate loop bound by a uniform (uSNSlot) - unrolled it inlines the material chain per iteration');
  say(!/for \(int j = 0; j < \d+; j\+\+\) \{[^{}]*sMatPass\(/.test(glsl), 'no constant-bound loop over the candidates');
  // THE VOTE IN REGISTERS (GROUND-COST G2075): a local array written at a computed index (w[code] += k, C[n] = ...) is an
  // indexable temp under ANGLE/D3D - local memory: the slots measured 1.76 ms of the 6.57 the lean ground drew from 300 m (3080)
  say(lean.length > 2000 && !/\bfloat\s+w\s*\[|\bvec4\s+(C|NN)\s*\[|\bfloat\s+(Wt|Rl)\s*\[/.test(lean), 'no local arrays in the lean program\'s vote or candidates (the slots and six registers)');
  say(/if \(cc >= 128\) \{/.test(lean) && /int sCodeAt\(ivec2 cell, ivec2 gmax\)\{[\s\S]{0,160}& 127, 16\);/.test(glsl), 'the one-code cell votes with one tap (bit 7), every code read masks the bit');
  // FEW CALL SITES, NO NESTED LOOP (G568): HLSL inlines every call site - the old chain's 144 inlined fetches were
  // a 412 KB program and a 110-220 s COLD compile per ground program under ANGLE/D3D11; a loop holding the sets
  // inside the candidate loop compiled in 3 s but drew the ground 1.5-2x slower (even where it ran zero times)
  for (const [nm, tx] of [['full', glsl], ['lean', lean]]) { const n = fn => (tx.match(new RegExp('\\b' + fn + '\\(', 'g')) || []).length - 1;
    say(n('sMatPass') === 1 && n('sTriplet') === 1 && n('sSet') <= 0 && n('sTile') === 1 && n('sFetch') === 1,
      `the sample chain inlined ONCE (${nm}, WS-445): call sites sMatPass ${n('sMatPass')}, sTriplet ${n('sTriplet')}, sSet ${n('sSet')}, sTile ${n('sTile')}, sFetch ${n('sFetch')} (1, 1, 0, 1, 1)`); }
  { const n = fn => (glsl.match(new RegExp('\\b' + fn + '\\(', 'g')) || []).length - 1;
    const body = f => { const i = glsl.indexOf(f); if (i < 0) return ''; let d = 0, k = glsl.indexOf('{', i); const k0 = k;
      for (; k < glsl.length; k++) { if (glsl[k] === '{') d++; else if (glsl[k] === '}' && --d === 0) break; } return glsl.slice(k0, k); };
    // (WS-445: the chain's two loops, and only them - sTriplet's sets x projections, sTile's hex corners - bounds made of a uniform (a
    // constant bound is unrolled: the inlined copies come back); none in sMatPass or sFetch, no derivative inside the chain. G568's loop of
    // sets drew the ground 1.5-2x slower: the ready that brought these carries ground_cost's GPU ms, before / after)
    const loops = f => body(f).match(/\bfor\s*\([^)]*\)/g) || [];
    const lt = loops('Smp sTriplet('), lh = loops('Smp sTile(');
    say(!loops('bool sMatPass(').length && !loops('Smp sFetch(').length && lt.length === 1 && lh.length === 1
      && /for \(int k = 0; k < nT; k\+\+\)/.test(lt[0]) && /for \(int h = 0; h < nH; h\+\+\)/.test(lh[0])
      && /int nT = 9 \+ min\(uSNCode, 0\);/.test(body('Smp sTriplet(')) && /int nH = 3 \+ min\(uSNCode, 0\);/.test(body('Smp sTile(')),
      'the sample chain\x27s loops: sTriplet\x27s 9 taps and sTile\x27s 3 corners alone, bounds made of a uniform (WS-445)');
    say(!/\b(dFdx|dFdy|fwidth)\s*\(/.test(['bool sMatPass(', 'Smp sTriplet(', 'Smp sFetch('].map(body).join('')) && (body('Smp sTile(').match(/\b(dFdx|dFdy|fwidth)\s*\(/g) || []).length === 1,
      'no derivative taken inside the chain but WINNER-ONLY\x27s fwidth (the gradients are carried from the hook\x27s top level)'); }
  say(/o\.c\.rgb = sRGBTransferEOTF\(vec4\(o\.c\.rgb, 1\.0\)\)\.rgb;/.test(glsl), 'the colour array decoded in the shader (no sRGB array upload: GL 1281) - in the fetch itself (R1\'s green decodes its own too)');
  // ROCK-STUDY R1 RIDES THE CHAIN (A0's box, 16 Nov: its own sample chain, 7 more inlined sFetch, linked every ground program
  // ~15 s slower): the tiles are the rock codes' sets; R1's own functions call nothing of the chain, its post runs once a
  // program (in the candidate loop), its exposure once (in the vote), and reads at most three plain textures
  if (/Smp sTrPost\(/.test(glsl)) for (const [nm, tx] of [['full', glsl], ['lean', lean]]) {
    const bodyOf = sig => { const i = tx.indexOf(sig); if (i < 0) return ''; let d = 0, k = tx.indexOf('{', i); const k0 = k;
      for (; k < tx.length; k++) { if (tx[k] === '{') d++; else if (tx[k] === '}' && --d === 0) break; } return tx.slice(k0, k); };
    const own = ['Smp sTrPost(', 'float sTrExpo(', 'float sTrJoints(', 'float sTrLine('].map(bodyOf).join('\n');
    const sites = (t, fn) => (t.match(new RegExp('\\b' + fn + '\\(', 'g')) || []).length;
    const chain = ['sFetch', 'sTile', 'sSet', 'sTriplet', 'sMatPass'].filter(f => sites(own, f));
    const reads = sites(bodyOf('Smp sTrPost('), 'texture');
    say(!chain.length && sites(tx, 'sTrPost') === 2 && sites(tx, 'sTrExpo') === 2 && reads <= 3 && !/\bfor\s*\(/.test(own),
      `R1 (${nm}): the rock rides the material chain - its own functions call none of it${chain.length ? ' (CALLS ' + chain.join(', ') + ')' : ''}, sTrPost once, sTrExpo once, no loop, ${reads} plain texture reads in the post (<=3)`);
  }
  say(!/\bout\s+(Smp|vec4|vec3|float)\s+\w+\s*[,)]/.test(glsl), 'no `out` parameter on the sample chain (one struct through it)');
  say(/struct Smp \{ vec4 c; vec4 n; \};/.test(glsl), 'the one struct Smp { c, n }');
  say(/gSRough = mix\(clamp\(max\(nrm\.a, min\(1\.0, uSFilt\.y \* sqrt\(gSPixM\)\)\), 0\.05, 1\.0\), 1\.0, mw\);/.test(glsl) && /roughnessFactor = 1\.0 - \(1\.0 - gSRough\) \* uSNrm\.y;/.test(splice.glslRough), 'the sets\' roughness reaches roughnessFactor (the Standard ring), faded to matte at the macro range, the sheen knob its lever, widened by the pixel\'s footprint (the specular AA, 2026-09-24)');
  say(!/`/.test(glsl), 'no backtick in the spliced GLSL (a backtick in a GLSL comment closes the JS template)');
  // G2610 (GROUND-LOOK) THE HEX FETCHES KEEP THEIR CORNER (pavement.js's G1030 on every ground set): a CPU twin of sTile's hand-out
  // in the skewed lattice. Two points a hair apart astride an edge (a 2 x 2 quad on it) - every fetch worth a weight must read the
  // SAME corner on both sides, or the quad's implicit derivative spans two corners' offsets (a 1-2 px wrong-mip line). The twin
  // runs the old order too: it must fail there, or the row proves nothing.
  {
    const corners = (sx, sy, colour) => {
      const bx = Math.floor(sx), by = Math.floor(sy), tx = sx - bx, ty = sy - by, tz = 1 - tx - ty, s = tz < 0 ? 1 : 0, s2 = 2 * s - 1;
      let v = [[bx + s, by + s], [bx + s, by + 1 - s], [bx + 1 - s, by + s]], w = [-tz * s2, s - ty * s2, s - tx * s2];
      if (colour) {
        let cb = bx - by; cb -= 3 * Math.floor((cb + 0.5) / 3); let c2 = cb + s2; c2 -= 3 * Math.floor((c2 + 0.5) / 3);
        const cc = [cb, c2, 3 - cb - c2], pick = k => cc.findIndex(c => Math.abs(c - k) < 0.5);
        v = [0, 1, 2].map(k => v[pick(k)]); w = [0, 1, 2].map(k => w[pick(k)]);
      }
      const h = w.map(x => x * x * x), sum = h[0] + h[1] + h[2];   // (the height blend's sharpness, as PAVEMENT's twin)
      return { v, w: h.map(x => x / sum) };
    };
    const astride = colour => {
      let bad = 0, n = 0, rnd = 12345; const r = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 20000; i++) {
        const x = (r() - 0.5) * 400, y = (r() - 0.5) * 400, a = r() * Math.PI, e = 0.004;
        const A = corners(x, y, colour), B = corners(x + e * Math.cos(a), y + e * Math.sin(a), colour);
        if (A.v.every((c, k) => c[0] === B.v[k][0] && c[1] === B.v[k][1])) continue;
        n++;
        for (let k = 0; k < 3; k++) if ((A.v[k][0] !== B.v[k][0] || A.v[k][1] !== B.v[k][1]) && Math.max(A.w[k], B.w[k]) > 1e-3) { bad++; break; }
      }
      return { bad, n };
    };
    const now = astride(true), old = astride(false), cut = /float cb = base\.x - base\.y; cb -= 3\.0 \* floor\(\(cb \+ 0\.5\) \/ 3\.0\);[\s\S]{0,900}v1 = q0; v2 = q1; v3 = q2;\s*\}\s*vec2 r1 = sHash2\(v1\);/;
    say(now.n > 100 && now.bad === 0 && old.bad > old.n * 0.5 && cut.test(glsl) && cut.test(lean),
      `the hex fetches keep their corner across an edge, full and lean (G2610): ${now.bad} of ${now.n} straddling pairs change a weighted corner (the old order: ${old.bad} of ${old.n})`);
  }
  // THE STANDARD RING'S HOOK (render_world.js, 2026-09-21): the IBL's irradiance cut (the hemisphere is the
  // one ambient) and BOTH specular lobes faded out by roughness 0.9 (GGX at 1 on a dark ground measured
  // +40 % linear - a haze the world never had); the patch's twin a Lambert (15 units, not 17)
  const rw = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'render_world.js'), 'utf8');
  say(/islandGroundHook \? new THREE\.MeshStandardMaterial\(\{(?: userData: \{ progOwner: '[^']*' \},)? map: tex, roughness: 1, metalness: 0 \}\) : worldLambert/.test(rw), "the island's near ring is a MeshStandardMaterial (metalness 0), the analytic ring a Lambert");
  say(/const gMatTwin = islandGroundHook \? worldLambert\(\{(?: userData: \{ progOwner: '[^']*' \},)? map: tex \}\) : gMat;[\s\S]{0,200}innerPatchShared = \{ mat: gMatTwin/.test(rw), 'the premises patch clones a Lambert TWIN under the same hook (15 units; a Standard clone asks 17 and fails to link)');
  say(rw.includes(".replace('iblIrradiance += getIBLIrradiance( geometryNormal );', '/*"), "the hook cuts the IBL irradiance (the hemisphere stays the world's one ambient)");
  say(rw.includes("'vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness )' + GLOSS + ';'") && rw.includes("'reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation' + GLOSS + ';'") && /const SC = THREE\.ShaderChunk, GLOSS = ' \* smoothstep\( 0\.9, 0\.6, material\.roughness \)';/.test(rw), "the hook fades both specular lobes (the probe's and the sun's) out by roughness 0.9: dry ground is the Lambert it was");
  // (G1521, POTATO-DEEP: the hook's splat is SP - SPL unless the plain ground keys it out)
  say(rw.includes("'#include <roughnessmap_fragment>' + SP.glslRough"), "the sets' roughness spliced after roughnessmap_fragment");
  // G1521: THE PLAIN GROUND ('ground' row 'plain', potato) carries none of the splat: SP is null when SPL.api.plain(), every
  // splice of the splat's text goes through SP, the program keys ':plain', and the sets are fetched only when a step asks
  say(rw.includes('const SP = SPL && !SPL.api.plain() ? SPL : null;') && !/SPL\.glsl(Map|Normal|Rough|Common)/.test(rw)
      && rw.includes("(groundPlain() ? ':plain' : '')"), "the plain ground's programs carry no splat (SP null, every splice through SP, keyed ':plain')");
  // G1531: the hook hands every ground program the SAME uniforms whatever its state (the splat's even when plain) - three r186 reuses a
  // material's cached program without the hook and keeps the LAST compile's uniforms object: a plain compile's set left a reused
  // lean program's array samplers unset (GL_INVALID_OPERATION, no ground drawn - GROUND-COST, 6 Oct)
  say(rw.includes('Object.assign(sh.uniforms, gU, SPL ? SPL.uniforms : {});') && !rw.includes('Object.assign(sh.uniforms, gU, SP ? SP.uniforms'),
      "every ground program takes the splat's uniforms in every state (plain included): a cached program never meets a plain compile's uniforms");
  { const sg = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'splat_ground.js'), 'utf8');
    say(/if \(!plain\) ensure\(\);/.test(sg) && /if \(!asked\) \{ LIB = keys; return true; \}/.test(sg), "a plain ground fetches no set until a step asks (ensure on plain(false), a grow before it builds nothing)"); }
  // THE FOREST FLOOR'S GRASS IS PULLED BY VALUE, TOWARD A MEASURED TARGET (2026-09-23, the user:
  // "the brightest areas are rock, the darkest are grass ... if you can selectively edit only the
  // grass"). Two things must stay true or it stops being that: the mask is the texel's LUMINANCE
  // against the set's own mean (not hue - the floor's grass is a dark brown-green), and the target
  // is the open-ground sets' own colour rather than a constant typed into the shader.
  { const grassBlk = (glsl.match(/float gr = uSGrass\[[\s\S]{0,420}/) || [''])[0];
    say(/uSLum\[int\(layer \+ 0\.5\)\]/.test(grassBlk) && /1\.0 - smoothstep\(lm \* 0\.55, lm \* 1\.25, l\)/.test(grassBlk),
      "the forest floor's grass mask is the texel's value against the set's own mean");
    say(/hue \* l/.test(grassBlk), 'it recolours at CONSTANT VALUE - the photograph keeps its light and dark');
    const src2 = fs.readFileSync(path.join(ROOT, 'src/viewer/splat_ground.js'), 'utf8');
    say(/for \(const gk of \['grass', 'grassRock', 'dry'\]\)/.test(src2), 'and the target is MEASURED from the open-ground sets, not a constant'); }

  // THE POND'S SOFTENING IS A DISTANCE TERM AND DIES AT THE EYE (2026-09-23, the user
  // at 400 m: "they look like speckles on a surface, not like puddles"). The shore is
  // widened and the wet margin opened with distance; both must be scaled by `far`, or
  // the fix for altitude quietly softens the pond you are taxiing past.
  // (COLD-LINKS G1312: the mask is computed in sPools, once a pixel before the candidate loop; sMatPass only applies it)
  { const pool = (glsl.match(/void sPools\(vec3 P\)\{[\s\S]{0,2400}/) || [''])[0];
    say(/float far = clamp\(pd \/ 500\.0, 0\.0, 1\.0\);/.test(pool), 'the pond block measures its own distance (far, 0 at the eye and 1 by 500 m)');
    say(/uSPud\.z \* \(1\.0 \+ uSPud2\.x \* far\)/.test(pool), "the shore's width rides it (pudFar)");
    say(/float rim = uSPud2\.y \* far;/.test(pool), 'the wet margin rides it too (pudRim) - nothing softens up close'); }

  // the fields: the GLSL string carries GROUND_FIELDS.C's numbers (the JS is the reference)
  const C = G.C, want = [C.pool.period.toFixed(1), C.pool.thr0.toFixed(4), C.pool.thrWet.toFixed(4), C.mix.norm.toFixed(4), C.mix.scale2.toFixed(4), C.mix.w1.toFixed(4), C.mix.w2.toFixed(4), C.shade.scaleB.toFixed(4), String(C.blotch.cells)];
  const lost = want.filter(v => !G.glsl.includes(v));
  say(!lost.length, `GROUND_FIELDS.glsl embeds the JS table's constants${lost.length ? ' - missing ' + lost.join(', ') : ''}`);
  say(glsl.includes(G.glsl), 'the splat splices GROUND_FIELDS.glsl verbatim');
  // ---- 1b. THE FIELDS DO NOT REPEAT, and the puddles are a pond census --------
  // A wrap in the primitive is a period, and a period is the grid the user saw.
  const gfSrc = fs.readFileSync(path.join(ROOT, 'src/core/28b_ground_fields.js'), 'utf8');
  const jsVn = (gfSrc.match(/function vnoise\(px, pz\) \{[\s\S]*?\n  \}/) || [''])[0];
  const glVn = (G.glsl.match(/float gfVnoise\(float px, float pz\)\{[\s\S]*?\n  \}/) || [''])[0];
  say(!!jsVn && !/%/.test(jsVn), 'the JS primitive has no lattice wrap (a % here is a period, and a period is a grid)');
  say(!!glVn && !/%/.test(glVn), 'the GLSL primitive has no lattice wrap');
  say(!/(function|float)\s+g?f?[Vv]noiseT\s*\(/.test(gfSrc + G.glsl), 'the tiled primitive is gone, not left standing beside the new one (a comment may still name it)');
  // each field, sampled a pitch away: a periodic field answers the SAME number there
  const KN = G.RECIPE.knobs;
  const poolG = (x, z) => G.poolAt((x + KN.pudCell) * KN.pudSlope, (z + KN.pudCell) * KN.pudSlope, KN.pudCover, KN.pudEdge);
  // the repeat test reads the pool with a FAT edge: at the ground's own 0.01 the
  // field is 0 or 1 almost everywhere and a sample carries no information - the
  // periodicity, if there were any, belongs to the field under the threshold
  const poolSoft = (x, z) => G.poolAt((x + KN.pudCell) * KN.pudSlope, (z + KN.pudCell) * KN.pudSlope, KN.pudCover, 0.3);
  const FIELDS = [['the puddles ', poolSoft, [133.333, 400]],
                  ['the set mask', (x, z) => G.mixK(x, z, 150, 0.52, 4), [150, 300]],
                  ['the blotch  ', (x, z) => G.blotch(x, z, 5), [1152, 2304]]];
  for (const [nm, f, pitches] of FIELDS) for (const d of pitches) {
    let same = 0, n = 0;
    for (let i = 0; i < 1500; i++) {
      const x = (i * 613.7) % 9000 - 4500, z = (i * 271.3) % 9000 - 4500, a = f(x, z);
      if (a > 0.001 && a < 0.999) { n++; if (Math.abs(a - f(x + d, z)) < 1e-9 && Math.abs(a - f(x, z + d)) < 1e-9) same++; }
    }
    say(n > 50 && same / n < 0.02, nm + ': ' + (100 * same / Math.max(n, 1)).toFixed(1) + ' % of ' + n + ' sampled points repeat ' + d + ' m away');
  }
  // THE POND CENSUS: what the eye is actually given. On a box that has the island
  // it walks REAL muskeg with the SLOPE GATE the game applies (2026-09-23, the user:
  // "real puddles would be distributed along terrain depressions ... let's get rid of
  // 90% of them" - 42 % of them stood on ground over 10 degrees before that gate);
  // without the island it walks the bare field, which is the same law minus the terrain.
  {
    let WI = null; try { WI = require('./island_node.js').islandWorld('jolene'); } catch (e) { WI = null; }
    const onIsland = !!(WI && WI.island && WI.island.cellAt && WI.island.ttype);
    const typeAt = onIsland ? ((x, z) => { const k = WI.island.cellAt(x, z); return k < 0 ? -1 : WI.island.ttype[k]; }) : null;
    const slopeAt = onIsland ? ((x, z) => { const d = 5, gx = (WI.terrainH(x + d, z) - WI.terrainH(x - d, z)) / (2 * d), gz = (WI.terrainH(x, z + d) - WI.terrainH(x, z - d)) / (2 * d);
      return Math.atan(Math.hypot(gx, gz)) * 180 / Math.PI; }) : null;
    const X0 = onIsland ? -1200 : -1000, Z0 = onIsland ? -1200 : -1000;
    const S = 2000, ST = onIsland ? 4 : 2, NN = S / ST, g = new Uint8Array(NN * NN);
    let wetN = 0, landN = 0;
    for (let j = 0; j < NN; j++) for (let i = 0; i < NN; i++) {
      const x = X0 + i * ST, z = Z0 + j * ST;
      if (onIsland) { const t = typeAt(x, z); if (t !== 3 && t !== 7) continue; }
      landN++;
      let m = poolG(x, z);
      if (onIsland && KN.pudFlat > 0.01) m *= Math.max(0, Math.min(1, (KN.pudFlat - slopeAt(x, z)) / (KN.pudFlat * 0.5)));
      if (m > 0.5) { g[j * NN + i] = 1; wetN++; }
    }
    const km2 = landN * ST * ST / 1e6;
    const lab = new Int32Array(NN * NN).fill(-1), sizes = [], st = [];
    let ponds = 0;
    for (let q0 = 0; q0 < NN * NN; q0++) {
      if (!g[q0] || lab[q0] >= 0) continue;
      lab[q0] = ponds; st.length = 0; st.push(q0);
      let cnt = 0;
      while (st.length) {
        const p = st.pop(); cnt++;
        const px = p % NN, pz = (p - px) / NN;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const qx = px + dx, qz = pz + dz;
          if (qx < 0 || qz < 0 || qx >= NN || qz >= NN) continue;
          const q = qz * NN + qx;
          if (g[q] && lab[q] < 0) { lab[q] = ponds; st.push(q); }
        }
      }
      sizes.push(cnt * ST * ST); ponds++;
    }
    sizes.sort((a, b) => a - b);
    const cov = 100 * wetN / Math.max(landN, 1), per = ponds / Math.max(km2, 1e-6), med = sizes[ponds >> 1] || 0;
    const small = sizes.filter(v => v < 200).length / Math.max(km2, 1e-6);
    console.log('   ' + (onIsland ? 'real muskeg on Jolene with the slope gate' : 'the bare field (no island on this box)') +
      ': ' + km2.toFixed(2) + ' km2, ' + cov.toFixed(2) + ' % water, ' + per.toFixed(0) + ' ponds/km2, median ' + med + ' m2, largest ' + (sizes[ponds - 1] || 0) + ' m2');
    // THE BOUNDS ARE THE USER'S RULING (2026-09-23): 105 ponds a km2 on this same
    // ground read as noise, and 90 % of them had to go. Under 4 a km2 the muskeg has
    // no water at all, which is not Alaska either; over 20 the speckle is coming back.
    if (onIsland) {
      say(per >= 4 && per <= 20, per.toFixed(0) + ' ponds per km2 of muskeg (4-20: it was 105 when the user called it noise)');
      say(small <= 10, small.toFixed(0) + ' of them per km2 are under 200 m2 (bound 10: it was 67 - those are what read as speckles)');
      say(med >= 200, 'the median pond is ' + med + ' m2 = ' + (2 * Math.sqrt(med / Math.PI)).toFixed(0) + ' m across (>= 200 m2: it was 112)');
      say(cov >= 0.4 && cov <= 3, cov.toFixed(2) + ' % of the muskeg is water (0.4-3 %: it was 4.85)');
    } else {
      say(per >= 1 && per <= 10, per.toFixed(0) + ' ponds per km2 of the bare field (1-10; the terrain gate takes it further)');
      say(med >= 500, 'the median basin is ' + med + ' m2 (>= 500: the field is one basin plus a whisker now)');
    }
    // and the gate the game applies must exist in BOTH twins, or the ring plants
    // tufts in water the shader does not draw (and refuses them where it does)
    { const rw = fs.readFileSync(path.join(ROOT, 'src/viewer/render_world.js'), 'utf8');
      say(/uSPud2\.w > 0\.01\) m \*= clamp\(\(uSPud2\.w - gSSlope\)/.test(G.glsl + splice.glslCommon), 'the shader gates the pools by the ground slope (gSSlope)');
      say(/K\.pudFlat > 0\.01[\s\S]{0,400}?Math\.atan\(Math\.hypot\(gx, gz\)\)/.test(rw), 'render_world runs the SAME ramp on the CPU, so the tufts and the debris agree'); }
  }
  say(splice.uniforms.uSNCode.value > 14 && splice.uniforms.uSNCand.value >= 1 && splice.uniforms.uSNCand.value <= 8 && splice.uniforms.uSNSlot.value === 2 * splice.uniforms.uSNCode.value,
      `uSNCode ${splice.uniforms.uSNCode.value}, uSNCand ${splice.uniforms.uSNCand.value} (C[8]), uSNSlot ${splice.uniforms.uSNSlot.value} (the lean program's codes x 2 passes: by code - a quad's neighbours sample a type in the same iteration)`);
  if (!quiet) for (const [ok, line] of out) verdict(ok, line);
  return out.every(x => x[0]);
}

// ---- 3b. THE GROUND v2 PROGRAM (WS-216, ground_v2.js): the splat's shader rules on its text, its dormancy, its uniforms --
// S0 = a 2 x 2 code kernel, a per-code plain colour table, ONE set's hex grain (3 taps), no normal array. The rules are the
// splat's own (ANGLE / D3D): implicit texture() on the array, no local arrays (indexable temps), no loop, few fetch sites,
// no `out` parameter, the colour decoded in the shader; and the stage is DORMANT (no URL, no strip: the splat as it was).
function checkV2(splice, splice0, quiet, stage = 0) {
  const out = []; const say = (ok, line) => { out.push([ok, line]); return ok; };
  const tx = (splice.v2Common || '') + (splice.v2Map || '');
  say(tx.length > 2000 && /v2Ground\(/.test(splice.v2Map || ''), 'v2: the S0 text is spliced by the splat (v2Common + v2Map, the map calls v2Ground)');
  say(!/textureGrad\s*\(|textureLod\s*\(/.test(tx), 'v2: no textureGrad / textureLod (fxc internal error on a sampler2DArray)');
  say(/uniform highp sampler2DArray uSplat;/.test(tx), 'v2: the colour array declared highp sampler2DArray');
  say(!/uSplatN/.test(tx), 'v2 S0: no normal array (uSplatN neither declared nor read - one sampler fewer than lean)');
  const nT = (tx.match(/\btexture\(uSplat,/g) || []).length;
  say(nT >= 1 && nT <= 3, `v2: the array's fetch sites ${nT} (3 at most - the hex corners, the first the plain tile's too: fxc inlines every one)`);
  say((tx.match(/\btexelFetch\(/g) || []).length === 1, 'v2: the code grid read at ONE texelFetch site (v2CodeAt, 1-4 calls)');
  say(!/\b(for|while)\s*\(/.test(tx), 'v2 S0: no loop at all');
  { const body = tx.replace(/^\s*uniform [^;]*;/gm, '');
    say(!/\b(float|int|bool|vec[234]|ivec[234]|mat[234]|Smp)\s+\w+\s*\[/.test(body), 'v2: no local or global arrays outside the uniforms (indexable temps spill to memory on D3D)'); }
  say(!/\(\s*[^()]*\b(out|inout)\s+\w+/.test(tx), 'v2: no out / inout parameter');
  say(/sRGBTransferEOTF\(/.test(tx), 'v2: the colour decoded in the shader (no sRGB array upload, GL 1281)');
  { const decl = []; for (const m of tx.matchAll(/^\s*uniform\s+(?:highp\s+|mediump\s+)?\w+\s+([^;]+);/gm)) for (const nm of m[1].split(',')) decl.push(nm.trim().replace(/\[.*$/, ''));
    const miss = decl.filter(n => !(n in splice.uniforms));
    say(decl.length >= 10 && !miss.length, `v2: every uniform it declares is in the ground's one uniforms object (G1531) - ${decl.length} declared${miss.length ? ', missing ' + miss.join(' ') : ''}`); }
  { const U = splice.uniforms; const ok = U.uV2Col && U.uV2Col.value.length === 17 && U.uV2Set && U.uV2Set.value.length === 17 && U.uV2K;
    say(!!ok, 'v2: the colour table and set rows are 17 wide (the splat NCODE: the bank rides slot 1)'); }
  say(splice0.api.v2() === -1 && !/:v2s/.test(splice0.api.stripKey()), 'v2 DORMANT: no ?ground=, no strip - the splat as it was (stage -1, the key unchanged)');
  say(splice.api.v2() === stage && new RegExp(':v2s' + stage + '(?:$|:)').test(splice.api.stripKey()) && splice.api.plain() === false, `v2: ?ground=v2s${stage} draws stage ${stage} (keyed :v2s${stage}, never the plain ground under it)`);
  // S0.2 (TERRAIN STEP 2's first piece, the user 9 Dec): stage 1 = stage 0 + the splat's own breakup (the fields' mask, the
  // vary) in registers; stage 0 (TERRAIN STEP 1, the ladder's 'quick') keeps none of it
  if (stage === 0) say(!/#define V2_PATCH/.test(tx) && !/gfMixNoise|uSMatM|uSVary/.test(tx.replace(/#ifdef V2_PATCH[\s\S]*?#endif/g, '')), 'v2 stage 0: no breakup text (TERRAIN STEP 1 as measured: no mask noise, no uSMatM / uSVary)');
  else { const U = splice.uniforms;
    say(/#define V2_PATCH/.test(tx) && /float gfMixNoise\(/.test(tx) && /float v2MixN\(/.test(tx) && /gV2sh = gfShade\(/.test(tx), 'v2 stage 1: the fields\' mask noise and the vary spliced (V2_PATCH, gfMixNoise, v2MixN, gfShade)');
    say(['uV2NA', 'uV2NB', 'uV2NC', 'uV2FA', 'uV2FB', 'uV2FC'].every(k => U[k] && U[k].value.length === 17), 'v2 stage 1: the per-code set rows near and far, 17 wide'); }
  // S0.3 ('textured', the user 9 Dec: "we need to have a level doing that"): stage 2 = stage 1 + the texel in colour over its
  // set's mean rgb (V2_TEX; the same fetch sites, held above); stages 0 and 1 wear the luminance alone
  if (stage >= 2) { const S2 = splice.uniforms.uV2Set && splice.uniforms.uV2Set.value;
    say(/#define V2_TEX/.test(tx) && /relC = mix\(vec3\(1\.0\), pow\(max\(tx \/ mc/.test(tx) && /col \*= relC;/.test(tx), 'v2 stage 2: the texture worn in colour (V2_TEX: the texel over its set\'s mean rgb)');
    say(!!S2 && S2.some(v => v.x > 0 && v.w > 0) && S2.every(v => v.w >= 0 && v.w <= 65535 && v.w === Math.floor(v.w)), 'v2 stage 2: every drawn code\'s set mean chroma packed in uV2Set.w (r8 x 256 + b8)'); }
  else say(!/#define V2_TEX/.test(tx), `v2 stage ${stage}: the texture's luminance alone (no V2_TEX: TERRAIN STEP ${stage + 1} as measured)`);
  // WS-364 (16 Dec): THE BOG'S PONDS on 'textured' (stage 2) - the splat's own law, piece by piece, in the splat's text and in this one: the mask's call, the edge
  // and the margin with the distance, the level place, the still water's colour, the gloss. Stages 0 and 1 draw none, and say so (api.pools)
  { const sp = fs.readFileSync(path.join(ROOT, 'src/viewer/splat_ground.js'), 'utf8'), sq = t => t.replace(/\s+/g, ''), T = sq(tx), O = sq(sp);
    const law = [['mask', '(P.xz+vec2(uSPud.x))*uSPud.w,uSPud.y', '(xz+vec2(uSPud.x))*uSPud.w,uSPud.y'], ['edge', 'uSPud.z*(1.0+uSPud2.x*far)', 'uSPud.z*(1.0+uSPud2.x*pf)'], ['distance', 'clamp(pd/500.0,0.0,1.0)', '/500.0,0.0,1.0)'],
      ['level', 'clamp((uSPud2.w-gSSlope)/(uSPud2.w*0.5),0.0,1.0)', 'clamp((uSPud2.w-slope)/(uSPud2.w*0.5),0.0,1.0)'], ['margin', 'rim>0.001?smoothstep(rim,1.0,m):1.0', 'rim>0.001?smoothstep(rim,1.0,pm):1.0'],
      ['water', '*uSPud2.z,vec3(0.022,0.030,0.034)', '*uSPud2.z,vec3(0.022,0.030,0.034)'], ['gloss', 'vec4(0.0,0.0,0.0,0.03)', null],
      ['dulling with distance', 'mix(clamp(max(nrm.a,min(1.0,uSFilt.y*sqrt(gSPixM))),0.05,1.0),1.0,mw)', 'mix(clamp(max(0.03,min(1.0,uSFilt.y*sqrt(pixM))),0.05,1.0),1.0,uSDist2.x*smoothstep(uSDist.z,uSDist.w,d))']];
    const bad = law.filter(([, a, b]) => !O.includes(a) || (b && !T.includes(b))).map(q => q[0]), rough = splice.v2Rough || '';
    if (stage === 2) say(!bad.length && /#define V2_POOLS/.test(tx) && /roughnessFactor = mix\(roughnessFactor, 1\.0 - \(1\.0 - gV2poolR\) \* uSNrm\.y, gV2pool\);/.test(rough) && splice.api.pools() === true, 'v2 stage 2: the bog\'s ponds by the splat\'s own law (mask, edge, level place, margin, water, gloss and its dulling with distance)' + (bad.length ? ' - NOT THE SAME: ' + bad.join(', ') : ''));
    else say(!/#define V2_POOLS/.test(tx) && !/uSPud|gV2pool/.test(tx.replace(/#ifdef V2_POOLS[\s\S]*?#endif/g, '')) && rough === '' && splice.api.pools() === false, `v2 stage ${stage}: no pond drawn, and api.pools says so`); }
  { const rw = fs.readFileSync(path.join(ROOT, 'src/viewer/render_world.js'), 'utf8');
    say(/if \(V2T && SP\.v2Rough\) sh\.fragmentShader = sh\.fragmentShader\.replace\('#include <roughnessmap_fragment>'/.test(rw) && /if \(sp && sp\.pools && !sp\.pools\(\)\) return 0;/.test(rw), 'render_world: the ponds\' gloss spliced, and the plants ask the ground whether it paints them');
    say(/V2T \? SP\.v2Common/.test(rw) && /V2T \? SP\.v2Map : SP\.glslMap/.test(rw) && /if \(SP && !V2T\) sh\.fragmentShader/.test(rw), 'render_world splices v2\'s text in the splat\'s place (common, map under the apron skip; no normal / roughness splice)'); }
  if (!quiet) for (const [ok, line] of out) verdict(ok, line);
  return out.every(x => x[0]);
}

// ---- 1c. A MINERAL SET KEEPS ITS HUE ----------------------------------------
// (2026-09-23, the user on a shot of the Jumbo Mine: "the rock assets have been
// fully colored green and they look real bad ... revert at least for this
// texture".) normGains (splat_ground.js) pulls each set's mean onto the
// imagery's, per channel, so that the island's colour is the authority. For a
// VEGETATION set that is the point; for rock, dirt, sand or snow it is a hue
// shift, and the imagery's rock cells are forested rock. The rule existed and
// `mud` was left out of its list - measured on Jolene its gain was
// 0.29/0.55/0.29, a GREEN PULL OF 1.92, and mud is the first (0.6) set of both
// muskeg and scrub, so most of the ground between the trees was algae. This
// walks the REAL gains, with the real manifest and the real island, and refuses
// any mineral set whose gain is not neutral.
function checkMineral(quiet) {
  const out = [], say = (ok, line) => { out.push([ok, line]); return ok; };
  let W = null;
  try { W = require('./island_node.js').islandWorld('jolene'); } catch (e) { W = null; }
  if (!W) { say(true, 'the island is not on this box - the gains cannot be measured here (FLYDIY_BENCH=<path>, or media/world)');
    if (!quiet) for (const [ok, line] of out) verdict(ok, line); return true; }
  const V4c = class { constructor(x = 0, y = 0, z = 0, w = 0) { Object.assign(this, { x, y, z, w }); } set(x, y, z, w) { Object.assign(this, { x, y, z, w }); return this; } };
  const ctx = { GROUND_FIELDS: loadRecipe(), console: { log() {} }, Promise, Uint8Array, Float32Array, Math, JSON, Object, Array, Number, String, isFinite, parseFloat,
    THREE: { Vector4: V4c, Vector2: class { constructor(x = 0, y = 0) { this.x = x; this.y = y; } set(x, y) { this.x = x; this.y = y; return this; } },
      Color: class { constructor() { this.r = this.g = this.b = 1; } }, DataArrayTexture: class { constructor() {} },
      RGBAFormat: 1, UnsignedByteType: 2, RepeatWrapping: 3, LinearMipmapLinearFilter: 4, LinearFilter: 5 },
    document: { createElement: () => ({ getContext: () => ({ drawImage() {}, getImageData: () => ({ data: new Uint8Array(4) }) }) }) },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, location: { search: '' } };
  ctx.Image = class { constructor() { this.complete = true; this.naturalWidth = 0; } set src(v) {} get src() { return ''; } addEventListener() {} };
  ctx.window = ctx;
  const EOL = String.fromCharCode(10);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'src/viewer/ground_tex.js'), 'utf8') + EOL + 'this.SPLAT_TEX_SETS = SPLAT_TEX_SETS;', ctx, { filename: 'ground_tex.js' });
  if (!ctx.SPLAT_TEX_SETS) { say(false, 'the manifest did not build in the harness'); if (!quiet) for (const [ok, l] of out) verdict(ok, l); return false; }
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'src/viewer/splat_ground.js'), 'utf8'), ctx, { filename: 'splat_ground.js' });
  const gU = {};
  for (const k of ['uSMatA', 'uSMatS', 'uSMatM', 'uSMatF', 'uSMatFS', 'uSVary', 'uSLum', 'uSplat', 'uSplatN', 'uSDist', 'uSDist2',
                   'uSSeam', 'uSHex', 'uSPud', 'uSSplit', 'uSSplit2', 'uSNrm', 'uSNCode', 'uSNCand', 'uSNSlot', 'uSNearN', 'uSFarN', 'uSplatOn', 'uSGrade', 'uSLib']) gU[k] = { value: new V4c() };
  const SP = ctx.SPLAT_GROUND.make(gU, W.island);
  // THE ARRAYS HOLD WHAT THE MAP CAN REACH (AS1, G908): the codes on Jolene's grid (sea -> 4, lake -> 3, the three
  // derived) name their near and far sets; the rest of the library is not fetched, drawn or uploaded
  if (SP && SP.api && SP.api.layers) {
    const L = SP.api.layers(), lib = ctx.SPLAT_TEX_SETS.map(q => q.key), T = W.island.ttype, seen = new Set();
    for (let k = 0; k < T.length; k++) seen.add(T[k]);
    if (seen.has(0) || seen.has(1)) seen.add(17);   // (SHORES-2 G1955: a lake or the sea - the bank, derived from every type by the water)
    if (seen.has(0)) seen.add(4); if (seen.has(1)) seen.add(3); seen.delete(0); seen.delete(1);
    for (const [a, d] of [[6, 12], [8, 13], [7, 14]]) if (seen.has(a)) seen.add(d);
    const need = new Set(); for (const c of seen) { const r = SP.api.code(c); if (r) for (const k of (r.tex || []).concat(r.far || [])) if (k) need.add(k); }
    if (seen.has(6) && SP.api.knobs().rocks) for (const k of (SP.api.trond ? SP.api.trond() : ['trondSlab', 'trondFace', 'cliff', 'grassRock'])) need.add(k);   // (ROCK-STUDY R1: the island's rock, where the map has rock)
    const lost = [...need].filter(k => !L.includes(k)), extra = L.filter(k => !need.has(k));
    say(!lost.length && !extra.length && L.length < lib.length && L.every((k, i) => i === 0 || lib.indexOf(L[i - 1]) < lib.indexOf(k)),
        `the arrays hold the ${L.length} of ${lib.length} sets Jolene's codes name, in the library's order (not built: ${lib.filter(k => !L.includes(k)).join(', ')})` + (lost.length ? '; MISSING ' + lost.join(', ') : '') + (extra.length ? '; EXTRA ' + extra.join(', ') : ''));
  }
  // THE ONE-CODE FLAG IS EXACT (GROUND-COST G2075): oneCode's two run passes against the 5 x 5 brute force (clamped at the
  // edges, a lake as muskeg, over 16 as 16) on 200 000 random cells of Jolene's grid, and the share it flags
  { const T = W.island.ttype, Gd = W.island.grid, w = Gd.w, h = Gd.h, F = ctx.SPLAT_GROUND.oneCode(T, w, h);
    const mm = v => (v > 16 ? 16 : v === 1 ? 3 : v); let bad = 0, land = 0, landF = 0, seed = 12345;
    const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296;
    for (let q = 0; q < 200000; q++) { const x = Math.floor(rnd() * w), y = Math.floor(rnd() * h), c = mm(T[y * w + x]); let one = true;
      for (let j = -2; j <= 2 && one; j++) for (let i = -2; i <= 2; i++) { const xx = Math.min(w - 1, Math.max(0, x + i)), yy = Math.min(h - 1, Math.max(0, y + j)); if (mm(T[yy * w + xx]) !== c) { one = false; break; } }
      if (one !== F[y * w + x] >= 128 || (F[y * w + x] & 127) !== (T[y * w + x] & 127)) bad++;
      if (T[y * w + x] >= 2) { land++; if (F[y * w + x] >= 128) landF++; } }
    say(!bad && landF / land > 0.2, `the one-code flag matches the 5 x 5 brute force on 200000 of Jolene's cells (${bad} off), ${(100 * landF / land).toFixed(1)} % of land cells vote with one tap; the code under it untouched`);
    // (PERF-WORLDBUILD, 23 Nov 2026) the flags made in steps - a yield wherever a host could ask for one - are the one-task flags
    if (!ctx.SPLAT_GROUND.oneCodeSteps) say(false, 'SPLAT_GROUND.oneCodeSteps is missing (the flags in steps)');
    else { const g = ctx.SPLAT_GROUND.oneCodeSteps(T, w, h, () => true); let ny = 0, r; for (;;) { r = g.next(); if (r.done) break; ny++; }
      const F2 = r.value; let eq = F2.length === F.length; for (let k = 0; eq && k < F.length; k++) if (F[k] !== F2[k]) eq = false;
      say(eq && ny > 100, `the one-code flags in steps are the one-task flags byte for byte (${ny} yields)`); } }
  const norm = (SP && SP.api) ? SP.api.norm() : {};
  say(Object.keys(norm).length > 8, `${Object.keys(norm).length} sets carry a gain from the imagery`);
  // THE LIST IS THE RULE: every surface here is rock, dirt, sand or snow and may
  // only be brightened or darkened, never recoloured. A new mineral set joins it.
  // A ROCK SET TAKES NO GAIN AT ALL (2026-09-23, the user, after one luminance gain was not
  // enough: "restore only the rock texture to its original tone"). The photograph of a rock IS
  // its tone; the imagery cannot judge it, because at 10 m a pixel its rock cells are rock with
  // trees on them. The rest of the mineral list does vary with the place and keeps ONE gain.
  // forestAir joined them (2026-09-23): it is the GROUND UNDER the canopy, and the imagery's
  // forest colour is the canopy itself - normalising the floor to it paints the leaves on the
  // ground and then stands the drawn trees on top, counting the canopy twice. It ships brown
  // (0.126/0.083/0.026) and the gain made it green (0.019/0.030/0.009) and six times darker.
  const ROCK_AS_SHIPPED = ['rocksA', 'rocksB', 'rocksG', 'rockyA', 'rockyB', 'cliff', 'pebble', 'forestAir', 'darkRock'];
  const MUST_KEEP_HUE = ['beach', 'coastA', 'coastSand', 'dirt', 'mud', 'snowAir'];
  const moved = [];
  for (const k of ROCK_AS_SHIPPED) {
    const g = norm[k]; if (!g) continue;
    if (Math.abs(g[0] - 1) > 1e-6 || Math.abs(g[1] - 1) > 1e-6 || Math.abs(g[2] - 1) > 1e-6) moved.push(`${k} ${g.map(v => v.toFixed(2)).join('/')}`);
  }
  say(!moved.length, `every rock set AND the forest floor are their shipped tone, gain 1/1/1: ${moved.length ? moved.join(', ') : ROCK_AS_SHIPPED.filter(k => norm[k]).length + ' checked'}`);
  const bad = [];
  for (const k of MUST_KEEP_HUE) {
    const g = norm[k]; if (!g) continue;
    const pull = g[1] / Math.max((g[0] + g[2]) / 2, 1e-6);
    if (Math.abs(g[0] - g[1]) > 1e-6 || Math.abs(g[1] - g[2]) > 1e-6) bad.push(`${k} ${g.map(v => v.toFixed(2)).join('/')} (green pull ${pull.toFixed(2)})`);
  }
  say(!bad.length, `the other mineral sets take ONE luminance gain, not a colour: ${bad.length ? bad.join(', ') : MUST_KEEP_HUE.filter(k => norm[k]).length + ' checked, all neutral'}`);
  // and the vegetation sets still DO take the imagery's colour - the rule is a
  // carve-out, not a retreat from the normalisation the user asked for
  const veg = ['grass', 'grassRock', 'dry', 'lush', 'leaves'].filter(k => norm[k]);
  const coloured = veg.filter(k => { const g = norm[k]; return Math.abs(g[0] - g[1]) > 1e-6 || Math.abs(g[1] - g[2]) > 1e-6; });
  say(coloured.length >= 2, `the vegetation sets still take the imagery's colour (${coloured.length} of ${veg.length} have a per-channel gain)`);
  if (!quiet) for (const [ok, line] of out) verdict(ok, line);
  return out.every(x => x[0]);
}

// ---- 4. --gpu: the census and the fxc probe on this machine's Chrome ----------
const sleep = ms => new Promise(r => setTimeout(r, ms));
function run(cmd, args, opts) {
  return new Promise(res => { const p = spawn(cmd, args, Object.assign({ cwd: ROOT, shell: false }, opts || {})); let o = '', e = '';
    p.stdout.on('data', d => { o += d; if (VERB) process.stdout.write(d); }); p.stderr.on('data', d => { e += d; if (VERB) process.stderr.write(d); });
    p.on('close', code => res({ code, out: o, err: e })); });
}
async function checkGPU() {
  const repoRoot = path.join(ROOT, '..');
  const MAIN = 'D:/Dev/DeGaRoR.github.io';
  const isWorktree = path.resolve(repoRoot).toLowerCase() !== path.resolve(MAIN).toLowerCase();
  const port = 8600 + (process.pid % 300);
  // this checkout served over the main checkout's gitignored data (bench/, assets/) - never a junction
  const srv = spawn(process.execPath, [path.join(ROOT, 'tools', '_serve.js'), String(port), repoRoot].concat(isWorktree ? ['--fallback', MAIN] : []), { cwd: repoRoot, stdio: 'ignore' });
  await sleep(1200);
  try {
    // (c) THE CENSUS on Jolene: every program carrying uSplat linked and under the ratchet
    console.log(`4c. the census on Jolene (port ${port}, ~2 min)`);
    // the census's --wait is split before and after the roll-out: at its 40 s default the ground's
    // program was not always compiled when the scene was read (an empty census twice on a busy
    // machine, 2026-09-21) - 90 s here, and one retry on an empty census
    const WAIT = process.argv.includes('--wait') ? process.argv[process.argv.indexOf('--wait') + 1] : '90000';
    let r = null, rows = [];
    for (let attempt = 0; attempt < 2 && !rows.length; attempt++) {
      if (attempt) console.log('  (an empty census - the game had not drawn its ground yet; once more)');
      r = await run(process.execPath, [path.join(ROOT, 'tools', 'sampler_census.js'), '--port', String(port), '--all', '--wait', WAIT]);
      rows = r.out.split('\n').map(l => l.match(/^\s*(\d+)\s+(!LINK\s+)?(\S+)\s+(\S+)\s+(.*)$/)).filter(Boolean)
        .map(m => ({ n: +m[1], linked: !m[2], mesh: m[3], mat: m[4], list: m[5].trim().split(/\s+/) }));
    }
    const maxu = +((r.out.match(/MAX_TEXTURE_IMAGE_UNITS (\d+)/) || [])[1] || 0);
    const splat = rows.filter(x => x.list.includes('uSplat'));
    verdict(r.code === 0 && maxu >= 16, `the census ran (exit ${r.code}), MAX_TEXTURE_IMAGE_UNITS ${maxu}${r.code ? ' - ' + r.err.trim().split('\n').pop() : ''}`);
    verdict(splat.length >= 2, `${splat.length} island ground programs carry the splat (near ring, outer ring, the premises patch when one is in view)`);
    verdict(splat.every(x => x.linked), 'every one of them LINKED');
    // the near ring is the Standard one (dfgLUT), the patch the one with the premises' material maps, the outer ring the canopy hook's
    const kind = x => x.list.includes('dfgLUT') ? 'near' : x.list.some(u => /^uMat|^uPMat|uPrem/.test(u)) ? 'patch' : 'outer';
    for (const x of splat) { const k = kind(x); verdict(x.n <= RATCHET[k] && x.n <= maxu, `${k.padEnd(5)} ${x.n} of ${maxu} (ratchet ${RATCHET[k]}): ${x.list.join(' ')}`); }
    verdict(splat.some(x => kind(x) === 'near'), 'the near ring is the Standard one (dfgLUT bound) - the sets\' roughness has somewhere to go');
    // (d) THE FXC PROBE: the bench's fragment shader compiled and linked, no internal error
    console.log('4d. the bench\'s shader through _glsl_probe.html');
    const probe = await run(process.execPath, ['-e', `
      const { spawn } = require('child_process'); const http = require('http'); const fs = require('fs'); const path = require('path');
      const PORT = 9400 + (process.pid % 500);
      const CHROME = ['C:\\\\Program Files\\\\Google\\\\Chrome\\\\Application\\\\chrome.exe', 'C:\\\\Program Files (x86)\\\\Google\\\\Chrome\\\\Application\\\\chrome.exe', '/usr/bin/google-chrome'].find(p => fs.existsSync(p));
      if (!CHROME) { console.log('no chrome'); process.exit(3); }
      const udd = path.join(require('os').tmpdir(), 'cdp_splatgate_' + PORT + '_' + Date.now());
      const ch = spawn(CHROME, ['--headless=new', '--remote-debugging-port=' + PORT, '--no-first-run', '--user-data-dir=' + udd, '--disable-gpu-sandbox', 'about:blank'], { stdio: 'ignore' });
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const getJSON = url => new Promise((res, rej) => { http.get(url, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => res(JSON.parse(b))); }).on('error', rej); });
      (async () => {
        let tgt = null; for (let i = 0; i < 40 && !tgt; i++) { await sleep(400); try { tgt = (await getJSON('http://127.0.0.1:' + PORT + '/json')).find(t => t.type === 'page'); } catch (e) {} }
        const ws = new WebSocket(tgt.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
        let id = 0; const waits = new Map(); ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && waits.has(m.id)) { waits.get(m.id)(m); waits.delete(m.id); } };
        const cmd = (method, params) => new Promise(r => { const i = ++id; waits.set(i, r); ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
        const ev = async expr => (await cmd('Runtime.evaluate', { expression: expr, returnByValue: true })).result.result.value;
        await cmd('Page.enable'); await cmd('Runtime.enable');
        await cmd('Page.navigate', { url: 'http://localhost:${port}/flyDiy/tools/_glsl_probe.html?page=_island.html&variant=base' });
        let out = ''; for (let i = 0; i < 240; i++) { await sleep(500); if (await ev('document.title') === 'done') { out = await ev("document.getElementById('out').textContent"); break; } }
        console.log(out || 'TIMEOUT'); ws.close(); ch.kill(); try { fs.rmSync(udd, { recursive: true, force: true }); } catch (e) {} process.exit(0);
      })().catch(e => { console.log('ERR ' + e.message); ch.kill(); process.exit(1); });
    `]);
    const line = probe.out.trim().split('\n').pop() || '';
    verdict(/linked true/.test(line) && /fxcInternal false/.test(line), `the bench's shader: ${line.slice(0, 200) || 'no output (' + probe.err.trim().slice(-120) + ')'}`);
  } finally { srv.kill(); }
}

// ---- main -----------------------------------------------------------------------
(async () => {
  const G = loadRecipe();
  const splatSrc = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'splat_ground.js'), 'utf8');
  const manifest = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'ground_tex.js'), 'utf8');
  if (process.argv.includes('--selftest')) {
    console.log('  --selftest: breaking each rule in turn');
    const clone = () => { const g = loadRecipe(); g.RECIPE = JSON.parse(JSON.stringify(g.RECIPE)); return g; };
    let g = clone(); g.RECIPE.codes[5].tex[0] = 'granite';                   verdict(!checkRecipe(g, splatSrc, true), 'a code naming a set outside the library is caught');
    g = clone(); g.RECIPE.codes[7].scale[0] = 0;                              verdict(!checkRecipe(g, splatSrc, true), 'a zero scale under a named set is caught');
    g = clone(); g.RECIPE.codes[11].far[0] = 'nothing';                       verdict(!checkRecipe(g, splatSrc, true), 'a far slot naming no set is caught');
    g = clone(); g.RECIPE.knobs.cliffLo = 50;                                 verdict(!checkRecipe(g, splatSrc, true), 'a split pair out of order is caught');
    g = clone(); g.RECIPE.knobs.para = 0.5;                                   verdict(!checkRecipe(g, splatSrc, true), 'the parallax turned on is caught');
    g = clone(); g.RECIPE.knobs.rockFarTo = 100;                              verdict(!checkRecipe(g, splatSrc, true), 'the rock\'s far fade out of order is caught (R1)');
    g = clone(); g.RECIPE.grade.mud = { gain: 'brown', sat: 1 };              verdict(!checkRecipe(g, splatSrc, true), 'a grade gain that is not a hex is caught');
    g = clone(); g.RECIPE.library.push(['extra', 3]); for (let i = 0; i < 8; i++) g.RECIPE.library.push(['x' + i, 1]);
                                                                              verdict(!checkRecipe(g, splatSrc, true), 'a library past NLIB is caught');
    g = clone(); g.RECIPE.codes[6].trond = ['trondSlab', 'granite', 'cliff', 'grassRock']; verdict(!checkRecipe(g, splatSrc, true), 'R1\'s sets naming a set outside the library are caught');
    g = clone(); delete g.RECIPE.codes[9];                                    verdict(!checkRecipe(g, splatSrc, true), 'a missing code row is caught');
    verdict(!checkManifest(G, manifest.replace('{"key":"rocksA"', '{"key":"rocksZ"'), ROOT, true), 'a manifest out of the library\'s order is caught');
    verdict(!checkManifest(G, manifest.replace(/beach_diff_512\.[0-9a-f]{8}/, 'beach_diff_512.deadbeef'), ROOT, true), 'a manifest naming a file the store lacks is caught');
    verdict(!checkManifest(G, manifest.replace('"metres":1.25', '"metres":2.5'), ROOT, true), 'a manifest metres off the library is caught');
    const sp = spliceOf(G, splatSrc, G.RECIPE.library);
    const brk = (a, b) => { const s2 = Object.assign({}, sp); s2.glslCommon = sp.glslCommon.replace(a, b); return s2; };
    verdict(!checkShader(G, brk('vec4 c1 = textureGrad(uSplat, vec3(u1, layer), e1x, e1y)', 'vec4 c1 = textureGrad(uSplat, vec3(u1, layer), dFdx(u1), dFdy(u1))'), true), 'a textureGrad on its own derivatives (inside the chain) is caught');
    verdict(!checkShader(G, brk('vec4 c1 = textureGrad(uSplat, vec3(u1, layer), e1x, e1y)', 'vec4 c1 = textureLod(uSplat, vec3(u1, layer), 0.0)'), true), 'a textureLod on the array is caught');
    verdict(!checkShader(G, brk('    int nH = 3 + min(uSNCode, 0);', '    int nH = 3;'), true), 'a constant-bound loop in the chain (unrolled: the copies come back) is caught');
    verdict(!checkShader(G, brk('for (int j = 0; j < uSNSlot; j++) {', 'for (int j = 0; j < 34; j++) {'), true), 'a constant-bound candidate loop is caught');
    verdict(!checkShader(G, brk('#endif\n    return o;\n  }\n  // FEW FETCHES IN THE PROGRAM', '#endif\n    for (int q = 0; q < uSNSlot; q++) o.c *= 1.0;\n    return o;\n  }\n  // FEW FETCHES IN THE PROGRAM'), true), 'a loop in sFetch is caught');
    verdict(!checkShader(G, brk('        Smp t = sTile(layer, st / scale);', '        Smp t = sTile(layer, st / scale); Smp t9 = sTile(layer, st);'), true), 'a second sTile call site is caught');
    verdict(!checkShader(G, brk('    float ma = -10.0;\n    vec4 C0', '    float ma = -10.0; float w[17];\n    vec4 C0'), true), 'a local array back in the lean program\'s vote is caught (G2075)');
    verdict(!checkShader(G, brk('uniform highp sampler2DArray uSplat, uSplatN;', 'uniform sampler2DArray uSplat, uSplatN;'), true), 'an array without highp is caught');
    verdict(!checkShader(G, brk('Smp sFetch(float layer, vec2 uv, vec2 cs){', 'void sFetch2(float layer, out Smp o){ }\n  Smp sFetch(float layer, vec2 uv, vec2 cs){'), true), 'an `out` parameter on the chain is caught');
    verdict(!checkShader(G, brk('o.c.rgb = sRGBTransferEOTF(vec4(o.c.rgb, 1.0)).rgb;', ''), true), 'the colour left undecoded is caught');
    // 1b: THE FIELD AS IT WAS ON MASTER, handed back to the gate - tiled every 133 m
    // of ground and 13.3 % open water. It must be caught, or the rule is decoration.
    {
      const g2 = loadRecipe();
      const h2 = g2.hash2, OCT = [[5, 0.55, 0.0, 0.0], [11, 0.30, 0.37, 0.11], [23, 0.15, 0.71, 0.53]];
      const vT = (u, w, N) => {   // the wrapped primitive, verbatim from before 2026-09-23
        u -= Math.floor(u); w -= Math.floor(w);
        const fu = u * N, fw = w * N, iu = Math.floor(fu), iw = Math.floor(fw);
        let tu = fu - iu, tw = fw - iw; tu = tu * tu * (3 - 2 * tu); tw = tw * tw * (3 - 2 * tw);
        const i0 = iu % N, i1 = (iu + 1) % N, j0 = iw % N, j1 = (iw + 1) % N;
        const a = h2(i0, j0), b = h2(i1, j0), c = h2(i0, j1), d = h2(i1, j1);
        return (a + (b - a) * tu) + ((c + (d - c) * tu) - (a + (b - a) * tu)) * tw;
      };
      g2.poolAt = (x, z, wet, edge) => {
        const e = edge === undefined ? 0.01 : edge;
        let n = 0; for (const [N, k, du, dw] of OCT) n += k * vT(x / 400 + du, z / 400 + dw, N);
        const t = Math.max(0, Math.min(1, (n - (0.66 - 0.30 * wet - e)) / (2 * e)));
        return t * t * (3 - 2 * t);
      };
      verdict(!checkShader(g2, sp, true), 'the puddle field as it was - tiled every 133 m, 13 % open water - is caught');
    }
    { const v0 = spliceOf(G, splatSrc, G.RECIPE.library), v1 = spliceOf(G, splatSrc, G.RECIPE.library, '?ground=v2s0', { plain: true });
      const bv = (a, b) => { const s2 = Object.assign({}, v1); s2.v2Common = v1.v2Common.replace(a, b); return s2; };
      verdict(checkV2(v1, v0, true), 'v2: the tree as it stands passes 3b (stage 0 under ?ground=v2s0, plain asked)');
      verdict(!checkV2(bv('vec4 c1 = texture(uSplat,', 'vec4 c1 = textureLod(uSplat,'), v0, true), 'v2: a textureLod on the array is caught');
      verdict(!checkV2(bv('  int gV2k0 = -1,', '  float gV2w[4];\n  int gV2k0 = -1,'), v0, true), 'v2: a local array is caught');
      verdict(!checkV2(bv('  int v2CodeAt(', '  float v2Loop(){ float a = 0.0; for (int i = 0; i < 4; i++) a += 1.0; return a; }\n  int v2CodeAt('), v0, true), 'v2: a loop is caught');
      verdict(!checkV2(bv('uniform highp sampler2DArray uSplat;', 'uniform highp sampler2DArray uSplat, uSplatN;'), v0, true), 'v2: the normal array back in S0 is caught');
      verdict(!checkV2(bv('  uniform vec4 uV2K;', '  uniform vec4 uV2K, uV2Ghost;'), v0, true), 'v2: a uniform the ground\'s uniforms object lacks is caught');
      verdict(!checkV2(v1, v1, true), 'v2: a stage drawn with no ?ground= (not dormant) is caught');
      const v2 = spliceOf(G, splatSrc, G.RECIPE.library, '?ground=v2s1', { plain: true });
      verdict(checkV2(v2, v0, true, 1), 'v2: the tree as it stands passes 3b at stage 1 (?ground=v2s1)');
      verdict(!checkV2(v2, v0, true, 0), 'v2: stage 1\'s breakup in the stage 0 program (TERRAIN STEP 1 changed) is caught');
      const v3 = spliceOf(G, splatSrc, G.RECIPE.library, '?ground=v2s2', { plain: true });
      verdict(checkV2(v3, v0, true, 2), 'v2: the tree as it stands passes 3b at stage 2 (?ground=v2s2, textured)');
      verdict(!checkV2(v3, v0, true, 1), 'v2: stage 2\'s colour texture in the stage 1 program (quick+ changed) is caught');
      verdict(!checkV2(v2, v0, true, 2), 'v2: a stage 2 that wears the luminance alone is caught'); }
    verdict(checkRecipe(G, splatSrc, true) && checkManifest(G, manifest, ROOT, true) && checkShader(G, sp, true), 'the tree as it stands passes all three');
    console.log(`GATE SPLAT (selftest): ${fails ? 'FAIL' : 'PASS'}`); process.exit(fails ? 1 : 0);
  }
  console.log('1. THE RECIPE\'S SHAPE (28b_ground_fields.js RECIPE)');
  checkRecipe(G, splatSrc, false);
  console.log('1c. A MINERAL SET KEEPS ITS HUE (the gains normGains computes on the island)');
  checkMineral(false);
  console.log('2. THE MANIFEST vs THE STORE (ground_tex.js libs.splat, media/tex/ground/)');
  checkManifest(G, manifest, ROOT, false);
  console.log('3. THE SHADER\'S RULES (the GLSL splat_ground.js splices)');
  let sp = null; try { sp = spliceOf(G, splatSrc, G.RECIPE.library); } catch (e) { verdict(false, 'splat_ground.js runs against the stub: ' + e.message); }
  if (sp) checkShader(G, sp, false);
  console.log('3b. THE GROUND v2 PROGRAM (ground_v2.js, WS-216: the splat\'s rules on its text, dormant)');
  { let v0 = null, v1 = null; try { v0 = spliceOf(G, splatSrc, G.RECIPE.library); v1 = spliceOf(G, splatSrc, G.RECIPE.library, '?ground=v2s0', { plain: true }); }
    catch (e) { verdict(false, 'v2: splat_ground.js + ground_v2.js run against the stub: ' + e.message); }
    if (v0 && v1) checkV2(v1, v0, false);
    let v2 = null; try { v2 = spliceOf(G, splatSrc, G.RECIPE.library, '?ground=v2s1', { plain: true }); }
    catch (e) { verdict(false, 'v2 stage 1: splat_ground.js + ground_v2.js run against the stub: ' + e.message); }
    if (v0 && v2) checkV2(v2, v0, false, 1);
    let v3 = null; try { v3 = spliceOf(G, splatSrc, G.RECIPE.library, '?ground=v2s2', { plain: true }); }
    catch (e) { verdict(false, 'v2 stage 2: splat_ground.js + ground_v2.js run against the stub: ' + e.message); }
    if (v0 && v3) checkV2(v3, v0, false, 2); }
  // FAR-LIGHT + SET-SKIP (the user, 20 Dec: '30 FPS comfortable at home'): the 'high' step's far pixels by the v2 text inside the splat's own program
  console.log('3c. THE FAR GROUND IN THE LIGHT TEXT (splat_ground.js farCommon / farMap), AND THE SETS THAT CANNOT SHOW');
  try {
    const on = spliceOf(G, splatSrc, G.RECIPE.library, '', { farLight: true }), off = spliceOf(G, splatSrc, G.RECIPE.library, '?farlight=0', { farLight: true }), dry = spliceOf(G, splatSrc, G.RECIPE.library, '');
    verdict(on.api.farLight() && /^:farl/.test(on.api.stripKey()) && !off.api.farLight() && !/farl/.test(off.api.stripKey()) && !dry.api.farLight(), 'far light: on for the row that asks one far set inside its own fade, keyed :farl; ?farlight=0 and every other row: the splat as it was');
    on.api.blend(3, 1, 100, 400); const hi = [on.api.farLight(), on.api.farLightAt()]; on.api.blend(3, 3, 0, 0); const full = on.api.farLight(); on.api.blend(3, 3, 100, 400); const med = on.api.farLight(); on.api.blend(1, 1, 100, 400); const ln = on.api.farLight(); on.api.blend(3, 1, 100, 400);
    verdict(hi[0] && hi[1] === 400 && !full && !med && !ln && on.api.farLight(), 'far light: high (3 sets near, 1 far, 100-400 m) draws it from the fade\'s end (400 m); highest, medium\'s blend and lean never do');
    const text = on.glslCommon + on.farCommon, decl = [], fns = [];
    for (const m of text.matchAll(/^\s*uniform\s+(?:highp\s+|mediump\s+)?\w+\s+([^;]+);/gm)) for (const nm of m[1].split(',')) decl.push(nm.trim().replace(/\[.*$/, ''));
    for (const m of text.matchAll(/^\s*(?:void|int|float|bool|vec[234]|Smp)\s+(\w+)\(([^)]*)\)\s*\{/gm)) fns.push(m[1] + '(' + m[2].split(',').map(q => q.trim().split(/\s+/).slice(0, -1).join(' ')).join(',') + ')');
    const twice = L => L.filter((x, i) => L.indexOf(x) !== i), miss = decl.filter(n => !(n in on.uniforms));
    verdict(decl.length > 40 && !twice(decl).length && !twice(fns).length && !miss.length, 'far light: one program - no uniform and no function declared twice, every uniform in the ground\'s one object (' + decl.length + ' uniforms, ' + fns.length + ' functions' + (twice(decl).length ? ', twice: ' + twice(decl).join(' ') : '') + (twice(fns).length ? ', twice: ' + twice(fns).join(' ') : '') + (miss.length ? ', missing ' + miss.join(' ') : '') + ')');
    verdict(/if \(distance\(vWPi, cameraPosition\) >= uV2F\) \{[\s\S]*v2Ground\([\s\S]*gSN = vec3\(0\.0\); gSRough = [\s\S]*\} else \{[\s\S]*sSplat\(/.test(on.farMap) && !/v2Ground/.test(on.glslMap), 'far light: past the line v2Ground and no relief, inside it the splat whole');
    const rw = fs.readFileSync(path.join(ROOT, 'src/viewer/render_world.js'), 'utf8');
    verdict(/FARL = !!\(SP && !V2T && !full && /.test(rw) && /FARL \? SP\.farCommon : ''/.test(rw) && /FARL \? SP\.farMap : V2T \? SP\.v2Map : SP\.glslMap/.test(rw), 'render_world splices it, never in an inspection program');
    const K = on.uniforms.uSSkip.value, depth = on.uniforms.uSHex.value.x;
    verdict(K >= 0.8 && K <= 1 && depth <= 0.05 && /a\.c = vec4\(0\.0, 0\.0, 0\.0, -9\.0\)/.test(on.glslCommon) && (on.glslCommon.match(/\.(?:x|y|z) > top\)/g) || []).length === 3, 'set skip: a set is left out only past ' + K + ' of the mask\'s lead (>= 0.8: the sets\' heights would have to differ by more; blend depth ' + depth + ')');
  } catch (e) { verdict(false, 'far light: ' + e.message); }
  if (process.argv.includes('--gpu')) { console.log('4. --gpu: the census and the fxc probe (Chrome)'); await checkGPU(); }
  else console.log('4. (--gpu not asked: the sampler census on Jolene and the fxc probe need Chrome; node tools/_splat_check.js --gpu)');
  console.log(`GATE SPLAT: ${fails ? 'FAIL' : 'PASS'}`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL ' + e.stack); console.log('GATE SPLAT: FAIL'); process.exit(1); });
