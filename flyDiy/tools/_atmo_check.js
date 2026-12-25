// GATE ATMO — the atmosphere's model, headless (SKY S3, 2026-09-14).
//
//   src/viewer/atmo.js (the JS half of Hillaire 2020)  vs  tools/atmo_ref.json (numpy, atmo_lut.py)
//   src/viewer/sky_light.js  the calibration: the alps row comes out of the model unchanged
//   src/viewer/light_rig.js  the exposure schedule: monotone, through its anchors
//
// 1. the transmittance table against numpy at 13 cells and 8 sun elevations (2 %)
// 2. single scatter along 16 rays against numpy with the multi-scatter term off (3 %)
// 3. physical sanity: zenith bluer than red, a 2 deg sun path red/blue > 3,
//    the horizon brighter than the zenith at noon, the sky irradiance a tenth
//    of the sun's and falling 9 stops by civil dusk, everything finite
// 4. the calibration products (sun x exposure) at 33.4 and 10.6 deg
// 5. the sources: the dome is tone-mapped with the scene; the passes are
//    standalone programs; no chunk splice yet (that is S4's, one, in atmo.js)
//
// Run: node tools/_atmo_check.js   (contract: one final `GATE ATMO: ...`)
const fs = require('fs'), path = require('path');
global.LIGHT_RIG = require('../src/viewer/light_rig.js');
const ATMO = global.ATMO = require('../src/viewer/atmo.js');       // the bundle's globals, as the page has them
const SKY_LIGHT = require('../src/viewer/sky_light.js');
const REF = JSON.parse(fs.readFileSync(path.join(__dirname, 'atmo_ref.json'), 'utf8'));

let fails = 0, checks = 0;
const fail = m => { console.log('  FAIL ' + m); fails++; checks++; };
const ok = m => { console.log('  ok   ' + m); checks++; };
const yes = (c, m) => (c ? ok : fail)(m);
const rel = (a, b) => Math.abs(a - b) / Math.max(1e-12, Math.abs(b));
const lum = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const D2R = Math.PI / 180;
const f3 = a => a.map(x => (x < 0.01 ? x.toExponential(2) : x.toFixed(4))).join(' ');

console.log('1. transmittance against numpy');
ATMO.bakeT();
for (const c of REF.T_uv) {
  const [r, mu] = ATMO.tFromUV((c.i + 0.5) / 256, (c.j + 0.5) / 64);
  const T = ATMO.transmittance(r, mu, 40);
  const e = Math.max(rel(T[0], c.T[0]), rel(T[1], c.T[1]), rel(T[2], c.T[2]));
  yes(e < 0.02 && Math.abs(r - c.r) < 1e-6 && Math.abs(mu - c.mu) < 1e-9, `cell (${c.i},${c.j}) r ${r.toFixed(3)} mu ${mu.toFixed(4)}: ${f3(T)} vs ${f3(c.T)} (${(e * 100).toFixed(3)} %)`);
}
for (const c of REF.T_el) {
  const T = ATMO.sunTransmittance(0.01, Math.sin(c.el * D2R), [0, 0, 0]);
  const e = Math.max(rel(T[0], c.T[0]), rel(T[1], c.T[1]), rel(T[2], c.T[2]));
  yes(e < (c.el <= 0.5 ? 0.05 : 0.02), `sun at ${c.el} deg: ${f3(T)} vs numpy ${f3(c.T)} (${(e * 100).toFixed(2)} %, through the LUT${c.el <= 0.5 ? ', 5 % on the horizon row' : ''})`);
}

console.log('2. single scatter along rays (multi-scatter off)');
ATMO.P.msK = 0; ATMO.bakeMS();
{
  let worst = 0;
  for (const c of REF.S1) {
    const sun = [0, Math.sin(c.sunEl * D2R), Math.cos(c.sunEl * D2R)];
    const L = ATMO.skyRadiance(6360.01, c.d, sun, 1, 32, [0, 0, 0]);
    const e = Math.max(rel(L[0], c.L[0]), rel(L[1], c.L[1]), rel(L[2], c.L[2]));
    worst = Math.max(worst, e);
    if (e >= 0.03) fail(`sun ${c.sunEl} d ${c.d}: ${f3(L)} vs ${f3(c.L)} (${(e * 100).toFixed(2)} %)`);
  }
  yes(worst < 0.03, `${REF.S1.length} rays within 3 % of numpy (worst ${(worst * 100).toFixed(3)} %)`);
}
ATMO.P.msK = 1; ATMO.bakeMS();

console.log('3. physical sanity');
{
  const noon = [0, Math.sin(58.4 * D2R), Math.cos(58.4 * D2R)];
  const Tz = ATMO.sunTransmittance(0.01, 1, [0, 0, 0]);
  yes(Tz[0] > Tz[1] && Tz[1] > Tz[2] && Tz[0] > 0.9 && Tz[2] > 0.7, 'zenith transmittance is red > green > blue and high: ' + f3(Tz));
  const T2 = ATMO.sunTransmittance(0.01, Math.sin(2 * D2R), [0, 0, 0]);
  yes(T2[0] / T2[2] > 3 && T2[0] < 0.5, 'a 2 deg sun path is red (R/B ' + (T2[0] / T2[2]).toFixed(1) + ')');
  const Lz = ATMO.skyRadiance(6360.01, [0, 1, 0], noon, 1, 32, [0, 0, 0]);
  const Lh = ATMO.skyRadiance(6360.01, [1, 0.035, 0], noon, 1, 32, [0, 0, 0]);
  yes(Lz[2] > 2 * Lz[0], 'the noon zenith is blue: ' + f3(Lz));
  yes(lum(Lh) > lum(Lz) && Lh[0] / Lh[2] > Lz[0] / Lz[2], 'the noon horizon is brighter and whiter than the zenith: ' + f3(Lh));
  const E = ATMO.skyIrradiance(0.01, noon);
  const Tn = ATMO.sunTransmittance(0.01, noon[1], [0, 0, 0]);
  const ratio = lum(E) / (lum(Tn) * noon[1]);
  yes(ratio > 0.04 && ratio < 0.25, 'the sky irradiance at noon is a tenth-ish of the sun on the ground: ' + (ratio * 100).toFixed(1) + ' %');
  const Ed = ATMO.skyIrradiance(0.01, [0, Math.sin(-6 * D2R), Math.cos(-6 * D2R)]);
  const stops = Math.log2(lum(E) / lum(Ed));
  yes(stops > 7 && stops < 12, 'civil dusk is ' + stops.toFixed(1) + ' stops under noon (7..12)');
  const En = ATMO.skyIrradiance(0.01, [0, Math.sin(-18 * D2R), Math.cos(-18 * D2R)]);
  yes(lum(En) < 1e-6, 'astronomical night is dark: ' + lum(En).toExponential(2));
  const ms = ATMO.MS(6360.01, 0.5, [0, 0, 0]);
  yes(ms[2] > ms[0] && ms[0] > 0 && ms[2] < 0.2, 'multi-scatter is blue and bounded: ' + f3(ms));
  const lut = ATMO.lut();
  let finite = true; for (let i = 0; i < lut.T.length; i++) if (!isFinite(lut.T[i])) { finite = false; break; }
  for (let i = 0; i < lut.MS.length; i++) if (!isFinite(lut.MS[i])) { finite = false; break; }
  yes(finite, 'every LUT texel is finite');
  // the day's dials reach the model
  ATMO.setDay({ turbidity: 10, ozone: 300, groundAlbedo: 0.15, version: 1 }); ATMO.bakeT();
  const Thaze = ATMO.sunTransmittance(0.01, Math.sin(10.6 * D2R), [0, 0, 0]);
  ATMO.setDay({ turbidity: 2.5, ozone: 300, groundAlbedo: 0.15, version: 2 }); ATMO.bakeT();
  const Tclear = ATMO.sunTransmittance(0.01, Math.sin(10.6 * D2R), [0, 0, 0]);
  yes(lum(Thaze) < 0.6 * lum(Tclear), 'turbidity 10 dims a low sun against 2.5: ' + lum(Thaze).toFixed(3) + ' vs ' + lum(Tclear).toFixed(3));
}

console.log('4. the calibration');
{
  ATMO.bakeMS();
  yes(SKY_LIGHT.calibrate(), 'sky_light calibrates');
  const K = SKY_LIGHT.K();
  const maxc = c => Math.max(c[0], c[1], c[2]);
  const T33 = ATMO.sunTransmittance(0, Math.sin(33.4 * D2R), [0, 0, 0]);
  const p33 = K.K_SUN * maxc(T33) * LIGHT_RIG.exposureFor(33.4);
  yes(rel(p33, 2.8 * 0.92) < 0.01, `alps 33.4 deg: sun x exposure = ${p33.toFixed(3)} vs the row's 2.8 x 0.92 = ${(2.8 * 0.92).toFixed(3)}`);
  const T106 = ATMO.sunTransmittance(0, Math.sin(10.6 * D2R), [0, 0, 0]);
  const p106 = K.K_SUN * maxc(T106) * LIGHT_RIG.exposureFor(10.6);
  yes(rel(p106, 2.75 * 1.12) < 0.12, `sunset 10.6 deg: sun x exposure = ${p106.toFixed(3)} vs the row's 2.75 x 1.12 = ${(2.75 * 1.12).toFixed(3)} (12 %)`);
  const n = T106.map(x => x / maxc(T106));
  yes(n[1] > 0.55 && n[1] < 0.8 && n[2] > 0.2 && n[2] < 0.5, 'the 10.6 deg key is the sunset row\'s orange: ' + f3(n) + ' (ffa652 = 1 0.65 0.32)');
  const E33 = ATMO.skyIrradiance(0, [0, Math.sin(33.4 * D2R), Math.cos(33.4 * D2R)]);
  yes(rel(K.K_HEMI * lum(E33), 0.274) < 0.01, 'the alps hemisphere 0.274 is reproduced');
  let mono = true, prev = Infinity;
  for (let el = -90; el <= 90; el += 0.5) { const s = LIGHT_RIG.exposureStops(el); if (s > prev + 1e-9) mono = false; prev = s; }
  yes(mono && LIGHT_RIG.exposureStops(33) === 0 && LIGHT_RIG.exposureStops(90) === 0, 'the exposure schedule is monotone in elevation and 0 stops at 33 deg and above');
  yes(LIGHT_RIG.exposureStops(-18) >= 12 && LIGHT_RIG.exposureStops(-18) <= 18, 'astronomical night opens 12..18 stops (NIGHT-BRIGHT, the user 4 Nov; was 12..16): ' + LIGHT_RIG.exposureStops(-18));
}

console.log('5. the sources');
{
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'atmo.js'), 'utf8');
  yes(/#include <tonemapping_fragment>/.test(src) && /#include <colorspace_fragment>/.test(src), 'the dome is tone-mapped and encoded by three\'s own chunks');
  // G464 (landed as G461): THE GROUND AT NIGHT. The GLSL ground term read the multiple-scattering table at max(0, muS): a sun
  // under the horizon lit the ground half of the sky-view table as if it stood on the horizon (0.52 against
  // 2.2e-3 one row up) - the white bar on every night horizon where the sea plane ended. MS takes the
  // sun's true cosine, as the path loop does; only the direct term keeps the clamp.
  yes(/float muS0 = dot\(g, sun\) \/ gr, muG = max\(0\.0, muS0\);/.test(src) && /0\.5 \* MS\(gr, muS0\) \* 4\.0 \* PI \* 0\.1/.test(src) && !/MS\(gr, muG\)/.test(src), 'the ground under the sky takes the multiple scattering at the sun\'s true cosine (a night ground is dark)');
  // S4: THE ONE SPLICE. The aerial perspective is applied at the head of tonemapping_fragment (linear
  // radiance; three's own fog runs AFTER the tone map) and fog_fragment is replaced by the flag-gated
  // legacy - both inside install(), nowhere else; and every material that defines its own
  // onBeforeCompile (and so loses the prototype's) calls ATMO.inject first.
  const code = src.replace(/\/\/[^\n]*/g, '');
  const chunkWrites = (code.match(/SC\.\w+\s*=/g) || []).map(s => s.replace(/\s*=.*/, ''));
  yes(chunkWrites.length === 5 && ['SC.fog_pars_vertex', 'SC.fog_vertex', 'SC.fog_pars_fragment', 'SC.fog_fragment', 'SC.tonemapping_fragment'].every(k => chunkWrites.includes(k)),
      'the atmosphere overrides exactly the five fog/tonemapping chunks, in install(): ' + chunkWrites.join(' '));
  yes(/SC\.tonemapping_fragment = AP_APPLY \+/.test(code), 'the aerial perspective is spliced at the HEAD of tonemapping_fragment (before the tone map, in linear radiance)');
  // F3: ONE PATH. The aerial perspective is still gated on the flag (it needs a sky), but the mist
  // is a MEDIUM and runs wherever there is a fog object - which is what lets the shed have an
  // honest room haze and what retired three's own smoothstep, the last legacy fog in the tree.
  yes(/if \(uAtmoAP\.z > 0\.5\) \{[\s\S]{0,240}?atmoAP\(\)/.test(src), 'the aerial perspective is gated on the flag (it needs a sky to be under)');
  yes(!/if \(uAtmoAP\.z < 0\.5\)/.test(src), 'the legacy display-space fog is GONE - no second path through the fog chunks');
  yes(/const AP_FOG_FRAG = '';/.test(src), 'fog_fragment is emptied rather than replaced');
  { const ap = /const AP_APPLY = `([\s\S]*?)`;/.exec(src);
    const body = ap ? ap[1] : '';
    const gate = body.indexOf('uAtmoAP.z > 0.5'), close = body.indexOf('}', body.indexOf('atmoAP()')), mist = body.indexOf('mistApply(');
    yes(gate >= 0 && close > gate && mist > close, 'mistApply runs OUTSIDE the flag (a room is a medium with no sky): the AP block closes before it');
    // WS-311 (the user's dawn valley fog, a hard dark line at the horizon): a far pool gets the air in front of it - the two orders
    // blended by where the field's mist lies (mistFarW), after mistApply, guarded so the closed form and a room are untouched
    const blend = body.indexOf('if (mistFarW > 0.0) gl_FragColor.rgb += mistFarW * (atmoLa * (1.0 - mistT) - mistLs * (1.0 - atmoTa));');
    yes(blend > mist && /atmoTa = ap\.a; atmoLa = ap\.rgb \* uAtmoAP\.x \* gl_FragColor\.a;/.test(body) && /float atmoTa = 1\.0; vec3 atmoLa = vec3\(0\.0\);/.test(body),
      'WS-311: the far pool\'s mist goes under the air in front of it - the blend after mistApply, Ta 1 / La 0 without the aerial perspective, nothing unless mistFarW > 0');
    yes(/od \+= a; mistFieldTd \+= a \* ts;/.test(src) && /mistFarW = mistFieldTd > 0\.0 \?/.test(src),
      'WS-311: mistFarW is the march\'s own od-weighted distance (no tap, no sample added); 0 on the closed form'); }
  yes(/Object\.defineProperty\(proto, 'onBeforeCompile'/.test(src) && /inject\(sh\); return f\.call\(this, sh, r\);/.test(src), 'the prototype hook is an accessor: every material\'s own hook comes back wrapped in inject (G432.2)');
  // ...and it WORKS, on a stand-in THREE: a material with a hook of its own gets the atlas sampler and a
  // cache key that still tells its hooks apart; a hook copied from one material to another stays one hook
  { const T = { ShaderChunk: {}, ShaderLib: { standard: { uniforms: {} } }, Material: class { customProgramCacheKey() { return this.onBeforeCompile.toString(); } } };
    const g = typeof globalThis !== 'undefined' ? globalThis : global; const had = 'THREE' in g; const old = g.THREE; g.THREE = T;
    let okI = false;
    try {
      okI = ATMO.install();
      const m = new T.Material(), m2 = new T.Material();
      let ran = 0; m.onBeforeCompile = sh => { ran++; sh.fragmentShader += 'X'; };
      const sh = { uniforms: {}, fragmentShader: '#include <fog_pars_fragment>', vertexShader: '' };
      m.onBeforeCompile(sh, null);
      yes(ran === 1 && sh.uniforms.uApAtlas && sh.fragmentShader.endsWith('X'), 'a material\'s own hook runs after inject and the shader carries the atlas sampler');
      const sh2 = { uniforms: {}, fragmentShader: '#include <fog_pars_fragment>', vertexShader: '' };
      m2.onBeforeCompile(sh2, null);
      yes(!!sh2.uniforms.uApAtlas, 'a material with no hook of its own still takes the sampler');
      yes(m.customProgramCacheKey() !== m2.customProgramCacheKey() && /ran\+\+/.test(m.customProgramCacheKey()), 'the program cache key still tells one hook from another');
      const m3 = new T.Material(); m3.onBeforeCompile = m.onBeforeCompile; const sh3 = { uniforms: {}, fragmentShader: '#include <fog_pars_fragment>', vertexShader: '' }; m3.onBeforeCompile(sh3, null);
      yes(ran === 2 && !!sh3.uniforms.uApAtlas, 'a hook copied from another material runs once and injects once');
      const m4 = new T.Material(); m4.onBeforeCompile = m2.onBeforeCompile;
      yes(m4.customProgramCacheKey() === m2.customProgramCacheKey(), 'the bare inject-only hook copied to another material stays one key (no atmo.inject+atmo.inject, one source linked twice)');
    } catch (e) { fail('the accessor on a stand-in THREE threw: ' + e.message); }
    if (had) g.THREE = old; else delete g.THREE;
    yes(okI, 'install() took the stand-in THREE'); }
  yes(!/\.onBeforeCompile\s*=\s*sh\s*=>/.test(src), 'the atmosphere\'s own programs are standalone (no hook of their own)');

  // ---- F2: THE MIST ON THE LAND --------------------------------------------------------------
  // The layer's top and density come from a 2-D field baked once per world into the SAME atlas the
  // aerial perspective already binds. Three things must hold or the feature is a regression: the
  // field must not overlap the clouds' tile, the march must live inside MIST_GLSL (no sixth chunk),
  // and relief OFF must be the closed form it always was.
  {
    const flat = src.replace(/\s+/g, ' ');
    const nMist = (src.match(/THE MIST \(SKY S7\): an exponential height layer/g) || []).length;
    yes(nMist === 1, "the mist GLSL exists ONCE (the dome interpolates it, it does not carry a copy): " + nMist);
    yes(src.indexOf('${MIST_GLSL}') > 0, "the dome shader interpolates MIST_GLSL");
    const mMap = /MIST_MAP = (\d+)/.exec(src), mX = /MIST_X = ([A-Z_]+)/.exec(src), mY = /MIST_Y = ([A-Z_]+)/.exec(src);
    yes(!!mMap && +mMap[1] > 0, "the field has a declared side: " + (mMap ? mMap[1] : '?'));
    yes(!!mX && mX[1] === 'AP_TILE', "the field starts at x = AP_TILE: the columns BESIDE the clouds' tile, never over it");
    yes(!!mY && mY[1] === 'AP_TILE_Y', "the field sits in the tile's rows (y = AP_TILE_Y)");
    yes(!!mMap && 512 + (+mMap[1]) <= 2048, "the field fits the atlas's width");
    yes(!!mMap && (+mMap[1]) <= 512, "the field fits the atlas's height");
    yes(/float mistODField\(vec3 o, vec3 d, float D\)/.test(src), "the march is a function, not a sixth chunk");
    yes(/const MIST_GLSL = `[\s\S]*?float mistODField/.test(src), "mistODField lives INSIDE MIST_GLSL, so the dome and the cloud march inherit it");
    yes(/uMist\[4\]\.w > 1\.5 \? mistODField\(.*?\) : mistOD\(y0, d\.y, D\)/.test(flat),
        "mistApply takes the CLOSED FORM unless the march is asked for");
    yes(/relief = \(F && MIST\.relief > 0\) \? 1 : 0/.test(src) && /mistScalars\[19\] = relief \?/.test(src),
        "the step count is ZERO unless a field is baked AND relief is on - a missing field never takes the march");
    yes(/uniform vec4 uMist\[7\];/.test(src), "uMist carries F2's three extra lanes");
    const nS = (src.match(/uniform sampler2D uApAtlas;/g) || []).length, nG = (src.match(/#ifndef ATMO_AP_SAMPLER/g) || []).length;
    yes(nS === 2 && nG === 2, "every uApAtlas declaration is guarded, so a shader carrying both blocks declares it once (" + nS + " declarations, " + nG + " guards)");
    yes(/uApAtlas: apUniforms\.uApAtlas/.test(src), "the dome binds the atlas it now samples");
    yes(/Math\.exp\(-Math\.max\(0, base\) \/ BL_H\)/.test(src),
        "the field dies with height (the boundary layer): the mist POOLS instead of draping over every shoulder");
  }

  const hooked = { 'render_world.js': 8, 'render_premises.js': 2, 'props.js': 1, 'lot_tex.js': 1, 'site_ground.js': 1, 'trees.js': 1, 'cabin.js': 1, 'aeroskin.js': 2 };
  for (const f in hooked) {
    const t = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', f), 'utf8');
    const n = (t.match(/ATMO\.inject\(/g) || []).length;
    yes(n >= hooked[f], f + ' injects the aerial-perspective sampler in its own hooks (' + n + ' of ' + hooked[f] + ')');
  }
  const ask = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'aeroskin.js'), 'utf8');
  yes(/m\.onBeforeCompile = AEROGLASS_HOOK;\s*\n\s*m\.fog = false;/.test(ask), 'the glass pane (an additive pass) takes no aerial perspective');
  const rw2 = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'render_world.js'), 'utf8');
  yes(/scene\.fog = ATMO_ON && ATMO\.installed \? new THREE\.Fog\(C\(HAZE\), 1e9, 2e9\)/.test(rw2), 'the world\'s fog is a sentinel under the atmosphere (USE_FOG on, the walls gone)');
  yes(/ATMO\.setAP\(true\)/.test(rw2) && /ATMO\.setAP\(false\)/.test(fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'app.js'), 'utf8')), 'the world sets the flag, the shed clears it');
  const rw = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'render_world.js'), 'utf8');
  yes(/ATMO\.init\(renderer\)/.test(rw) && /SKY_LIGHT\.applyDay\(/.test(rw), 'render_world takes the atmosphere and applies the day through sky_light');
  const sl = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'sky_light.js'), 'utf8');
  yes(/LIGHT_RIG\.exposureFor/.test(sl) && /GFX\.setExposure/.test(sl), 'the exposure goes through light_rig\'s schedule and GFX.setExposure (a base, never read back)');
  yes(!/toneMappingExposure\s*=\s*.*\*/.test(sl), 'sky_light never compounds an exposure');
}

// ---- LOOK-1 (8 Nov 2026): THE HAZE FROM THE WEATHER ----------------------------------------------
// The aerial perspective's optical-depth scale k = gain x (3.912 / the weather's visibility) / the atlas's own sea-level
// extinction. The user's pick against the A/B sheets: the physical value (gain 1), k 3.3 on the T2.8 day; 1.5 = ~5x.
{
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'atmo.js'), 'utf8');
  const cl = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'clouds.js'), 'utf8');
  const rwH = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'render_world.js'), 'utf8');
  const DAYH = require('./flight_core.js').DAY;
  if (!DAYH || typeof ATMO.hazeK !== 'function') fail('ATMO.hazeK / flight_core DAY missing');
  else {
    const g0 = ATMO.HAZE.gain, f0 = ATMO.HAZE.force; ATMO.HAZE.gain = 1; ATMO.HAZE.force = null;
    const kOf = (t, rh) => { const d = DAYH.makeDay({ turbidity: t, rh }); ATMO.setDay(d); return { k: ATMO.hazeK(d), vis: d.visibilityKm }; };
    const a = kOf(2.8, 0.5), b = kOf(4, 0.5), c = kOf(2.8, 0.95), e = kOf(10, 0.5);
    yes(Math.abs(a.k - 3.33) < 0.05, 'the T2.8 day draws its own 48 km: k ' + a.k.toFixed(2) + ' (3.33 = the pick of the user)');
    yes(b.k > a.k && e.k > b.k, 'a hazier day draws hazier: T4 ' + b.k.toFixed(2) + ', T10 ' + e.k.toFixed(2));
    yes(c.k > 2 * a.k, 'humid air draws hazier (the column visibility of the day falls with rh): rh 0.95 ' + c.k.toFixed(2));
    ATMO.HAZE.gain = 1.5; const h = kOf(2.8, 0.5); yes(Math.abs(h.k - 5.0) < 0.1, 'the dial: gain 1.5 is the ~5x summer (' + h.k.toFixed(2) + ')');
    ATMO.HAZE.gain = 1; ATMO.apK(1); yes(ATMO.hazeK({ visibilityKm: 48 }) === 1, 'apK(1) on a rig forces the old picture');
    ATMO.apK('auto'); yes(ATMO.HAZE.force === null, "apK('auto') gives it back to the weather");
    ATMO.HAZE.gain = g0; ATMO.HAZE.force = f0; ATMO.setDay(null);
  }
  const has = (t, x) => t.indexOf(x) >= 0;
  yes(has(src, 'od += (e / 4) * (D / 1000) * apK_[0];'), 'seeT (the far plane, the quadrant cull, the visibility on the panel) sees the air the shader draws');
  yes(has(src, 'vec4 ap = apScaled(atmoAP());'), 'the splice takes the scaled haze');
  yes(has(cl, 'vec4 ap = apScaled(apSample(d, tm * 0.001));'), 'the clouds take the same scale');
  yes(cl.split('uni.uApK = ATMO.apUniforms.uApK').length - 1 === 3, 'all three cloud passes wire uApK (an unwired uniform reads 0: no haze at all)');
  yes(has(rwH, 'gl_FragColor.rgb *= apScaled(atmoAP()).a;'), 'the runway lights dim through the same air');
  yes(!has(src + cl + rwH, 'atmoAP().a') && !/apSample\([^)]*\); c = c \* ap\.a/.test(cl), 'no reader left on the unscaled atlas');
}

// ---- 9. NIGHT-SUN (21 Nov 2026): THE LIGHT SEEN ------------------------------------------------------------------
// The user: "In the midst of an aurora night (preset), I can still see crazy red reflections in the sea of a sun which is not
// there, and the horizon keeps showing a huge red halo." One answer for both of the sky's lights at every hour (atmo.js THE
// LIGHT SEEN): the disc's share over the horizon, the terrain's share for the key light, the sun's light through the
// astronomical twilight - and every reader takes it.
console.log('9. NIGHT-SUN: the light seen');
{
  const V = p => fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', p), 'utf8');
  const src = V('atmo.js'), sl = V('sky_light.js'), wa = V('water.js'), ap = V('app.js'), cl = V('clouds.js'), gl = V('sky_glare.js');
  const has = (t, x) => t.indexOf(x) >= 0;
  ATMO.setDay({ turbidity: 1.8, ozone: 300, groundAlbedo: 0.15, version: 91 }); ATMO.bakeT(); ATMO.bakeMS();
  // the twilight's weight: whole to -12 deg, none from -18 (the end of the astronomical twilight), monotone between
  let mono = true, prev = -1;
  for (let el = -30; el <= 10; el += 0.25) { const t = ATMO.twilight(el); if (t < prev - 1e-12 || t < 0 || t > 1) mono = false; prev = t; }
  yes(mono && ATMO.twilight(-12) === 1 && ATMO.twilight(-5) === 1 && ATMO.twilight(60) === 1 && ATMO.twilight(-18) === 0 && ATMO.twilight(-19.7) === 0 && ATMO.twilight(-90) === 0,
      'the sun\'s light is whole down to -12 deg and none from -18 (the astronomical twilight), monotone: -15 deg ' + ATMO.twilight(-15).toFixed(3));
  // the night the user reported: 22 Aug 23:00 at 55 N - the sun at -19.7 deg. Toward its azimuth, a degree over the horizon, the model's own
  // single-scatter tail is a pure red residual the night's exposure draws; x the twilight's weight it is nothing
  const K = SKY_LIGHT.K().K_SUN, dir = (el, az) => [Math.cos(el * D2R) * Math.sin(az * D2R), Math.sin(el * D2R), -Math.cos(el * D2R) * Math.cos(az * D2R)];
  const band = el => { const L = ATMO.skyRadiance(6360.03, dir(1, 0), dir(el, 0), 1, 32, [0, 0, 0]); return { raw: lum(L) * K * LIGHT_RIG.exposureFor(el), rb: L[0] / Math.max(1e-30, L[2]), L }; };
  const b197 = band(-19.7), b15 = band(-15), b9 = band(-9);
  yes(b197.raw > 1e-3 && b197.rb > 30, 'the model\'s tail at -19.7 deg IS a red residual on the horizon (exposed ' + b197.raw.toFixed(4) + ', red / blue ' + b197.rb.toFixed(0) + '): what the weight is for');
  yes(b197.raw * ATMO.twilight(-19.7) === 0, 'x the twilight\'s weight the sun adds nothing to the night sky at -19.7 deg');
  yes(b15.raw * ATMO.twilight(-15) < 0.6 * b15.raw && b9.raw * ATMO.twilight(-9) === b9.raw, 'the weight halves it at -15 deg and leaves the dusk alone (-9 deg: ' + b9.raw.toFixed(3) + ' as it was)');
  // every CPU reader of the sun's sky irradiance takes the weight (E), and E left out is the old number to the bit
  const sN = dir(-19.7, 0), sD = dir(30, 0);
  const E0 = ATMO.skyIrradiance(0.03, sD), E1 = ATMO.skyIrradiance(0.03, sD, [0, 0, 0], 1), Ez = ATMO.skyIrradiance(0.03, sN, [9, 9, 9], ATMO.twilight(-19.7));
  yes(E0.every((v, i) => v === E1[i]) && Ez.every(v => v === 0), 'skyIrradiance(.., E): 1 is the old number to the bit, the night\'s weight gives 0');
  yes(has(sl, 'ATMO.skyIrradiance(altKm, sun, _E, ATMO.twilight ? ATMO.twilight(el) : 1)'), 'the hemisphere takes the sun\'s sky light through the twilight');
  yes(has(sl, 'if (!(L > 1e-9) && !ATMO.NIGHTSUN_OFF) hemi.color.setRGB(NIGHT_TINT.col[0], NIGHT_TINT.col[1], NIGHT_TINT.col[2]);'), 'with no sun and no moon in the sky the floor keeps the night\'s own colour (a black hemisphere lit nothing)');
  yes(has(src, 'skyIrradiance(km, day.sun, E, SEEN.tw)') && has(src, 'Eg(day ? day.sun : [0, 1, 0], day ? twilight(day.sunEl) : 1)'), 'the mist\'s colour and the probe\'s cap take it');
  yes(has(cl, 'A.skyIrradiance(topKm, sun, _E, tw)') && has(cl, 'A.skyIrradiance(km, sun, vE, A.twilight ? A.twilight(day.sunEl) : 1)'), 'the clouds\' ambient and the veil take it');
  yes(has(src, 'vec3 L = skyRadiance(uR, d, uSun, uESun, 32, Tp);') && has(src, 'vec3 S = uESun * ((sR * pRs + vec3(sM * pMs)) * T(rr, muS) * shadow + (sR + vec3(sM)) * MS(rr, muS));')
      && src.split('uESun: U.eSun').length - 1 === 2 && has(src, 'SEEN.tw = U.eSun.value = day ? twilight(day.sunEl) : 1;'),
      'the sky-view and the aerial-perspective tables take the sun\'s illuminance from the same weight (uESun, both passes wired)');
  // the disc over the horizon: the circular segment, the dip of the horizon with the eye's height
  const dO = (el, alt) => ATMO.discOver(Math.sin(el * D2R), alt, ATMO.P.sunRad);
  let monoD = true, pd = -1; for (let el = -3; el <= 3; el += 0.01) { const v = dO(el, 0.3); if (v < pd - 1e-12) monoD = false; pd = v; }
  const dip = Math.acos(6360 / 6362) / D2R;
  yes(dO(1, 0) === 1 && Math.abs(dO(0, 0) - 0.5) < 1e-9 && dO(-0.27, 0) === 0 && dO(-19.7, 0) === 0 && monoD && Math.abs(dO(-dip, 2) - 0.5) < 1e-6 && dO(-0.5, 2) === 1,
      'a disc is whole a radius over the horizon, half on it, gone a radius under; from 2 km the horizon dips ' + dip.toFixed(2) + ' deg and the disc with it');
  // the dome: the discs and the coronas through uSeen; the probe's dome takes the eye's answer and re-bakes when it moves
  yes(has(src, 'L += Tsun * limb * edge * above * uSeen.x / (3.14159265 * sr * sr);') && has(src, 'lit * edge * above * uSeen.y;') && has(src, '0.02 / (1.0 + pow(a / 0.02, 2.0)) * uSeen.z;')
      && has(src, '0.4 / (1.0 + pow(max(angm, mr) / 0.02, 2.0)) * uSeen.w;') && !/smoothstep\(-0\.05, 0\.02, u(Sun|Moon)\.y\)/.test(src.replace(/\/\/[^\n]*/g, '')),
      'the dome draws each disc and its corona x the light seen (no ramp of its own through the horizon)');
  yes(has(src, 'domeMat({ toneMapped: false, depthTest: true }, o.frameYaw || 0, U.seenProbe)') && has(src, 'uSeen: seen || U.seenEye') && has(src, 'if (now - lastBake > (o.minGapMs || 4000) && seenMoved()) return probe.bake(day);') && has(src, 'ter = 1 - terRaw;') && has(src, 'nowT() - terRawAt > PROBE_TER_MS'),
      'the probe\'s dome holds the discs the EYE sees (its scene has no terrain) and re-bakes when the answer moves');
  yes(has(src, 'se[0] = 1; se[1] = 1; se[2] = SEEN.sun.hor; se[3] = SEEN.moon.hor;') && has(src, 'sp[0] = SEEN.sun.ter; sp[1] = SEEN.moon.ter; sp[2] = SEEN.sun.eye; sp[3] = SEEN.moon.eye;'),
      'the screen\'s dome leaves its discs to the terrain drawn over them; the probe\'s takes the terrain\'s share');
  // the key light: the moon through the horizon on the sun's ramp; the terrain's share and the glitter path are the KEY's, at every hour
  yes(has(sl, 'Math.min(1, Math.max(0, (elK + 1.5) / 2))') && has(sl, 'const NS_OFF = !!ATMO.NIGHTSUN_OFF, elK = isMoon ?'), 'the moon\'s key goes through the horizon on the sun\'s ramp (no moonlight from under it, no cut)');
  { SKY_LIGHT.calibrate();
    const mk = () => ({ intensity: 0, color: { setRGB() {} } }), keyAt = me => { const key = mk(); SKY_LIGHT.applyDay({ sunEl: -19.7, sun: dir(-19.7, 0), moon: dir(me, 180), moonPhase: 0.784 }, { key, hemi: mk(), unit: 1 }); return key.intensity; };
    const k3 = keyAt(3), k0 = keyAt(0), kM = keyAt(-1), kU = keyAt(-1.6);
    yes(k3 > k0 && k0 > kM && kM > 0 && kU === 0, 'the moon\'s key falls through the horizon and is 0 under -1.5 deg: ' + [k3, k0, kM, kU].map(v => v.toExponential(2)).join(' > ')); }
  yes(has(ap, "(inShed || (L.isMoon && !NS) || typeof world.terrainH !== 'function') ? (eyeHideRaw = 0) : sunHiddenEye(camera.position, glareDir, eyeHide); ATMO.sunHidden(eyeHide, eyeHideRaw);") && has(ap, 'glintVis(camera.position, glareDir, WATER.glint.vis, horW)'),
      'the eye\'s terrain share and the glitter path\'s are walked for the moon too, the path x the disc over the water\'s horizon');
  yes(has(ap, 'if (hor != null && hor <= 0) return v - v * 0.15;'), 'a key light under the water\'s horizon draws no glitter path (it answered 1: "nothing to hide")');
  yes(has(wa, 'wGR = uWGlint.w; wGV = uWGlint.x;') && has(wa, '(wGV * mix(1.0, uWGlint.y, wGR))') && has(wa, 'float wGR = 0.0, wGV = 1.0,'),
      'the water\'s direct highlight takes the key\'s visibility at every hour (the directional loop only: a lamp keeps 1)');
  yes(has(gl, '(o.seen != null ? Math.max(0, Math.min(1, o.seen)) : 1)') && has(ap, 'seen: hE, isMoon: L.isMoon'), 'the flare takes the disc\'s share over the eye\'s horizon');
  // a disc is reflected once: at night the water's probe lookup is held to the sky's round the key moon (the direct highlight carries the disc)
  yes(has(wa, 'if (uWDisc.w > 0.0) {') && has(wa, 'iblRadiance = mix(iblRadiance, min(iblRadiance, wSk), wDm);') && has(wa, 'U.uWDisc.value.set(mv.x, mv.y, mv.z, NIGHT_SEA.disc * tS); else U.uWDisc.value.w = 0;')
      && has(wa, 'uniform vec4 uWGlint; uniform vec4 uWDisc; '),
      'at night the sea reflects the moon\'s disc once, by its direct highlight: the probe\'s lookup round the moon is held to the sky\'s, never raised (0 by day: the branch is not taken)');
  // the user's picks of 22 Nov (the stills page): the night sea's sheen at 70 % and half of that on far water, the probe's moon at the moonlight's own
  // level and colour, the aurora in the water's planar mirror - and ?nightsun=0 keeps the sea, the moon and the mirror as they were
  // RE-PIN k 0.266 -> 0.02: the user's pick 6 Dec, WS-191, stills ws191_side_by_side.jpg ("that blue light layer on top ... much more subtle, and the
  // reflections should do the rest"; pick D of A 0.266 / B 0.133 / C 0.066 / D 0.02)
  yes(has(wa, 'const NIGHT_SEA = { k: 0.02, ') && has(wa, 'farK: 0.5, far: [150, 1500]') && has(wa, 'const NIGHT_SEA_MASTER = { k: 0.38, farK: 1 };')
      && has(wa, 'kN = (nsOffN ? NIGHT_SEA_MASTER.k : NIGHT_SEA.k) * tN') && has(wa, 'mix(1.0, uWNight2.x, smoothstep(uWNight2.y, uWNight2.z, distance(vWP0, cameraPosition)))'),
      'the night sea\'s sheen is at the user\'s pick (k 0.02 since 6 Dec, WS-191, far water at half), fading over 150 m to 1.5 km from the eye');
  yes(has(src, "const MOON_PROBE = { k: 'own', white: 1 }") && has(src, "MOON_PROBE.k === 'own' ? moonProbeOwn(day)") && has(src, 'U.moonP.value[3] = 0;'),
      'the probe\'s moon is at the moonlight\'s own level and colour (the user\'s pick); ?nightsun=0 keeps the dome\'s own disc');
  { const au = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'aurora.js'), 'utf8');
    yes(has(au, 'mirror() { return meshes.length && mirMesh && MIR.k > 0 && !(W.ATMO && W.ATMO.NIGHTSUN_OFF) ? mirMesh : null; }') && has(au, 'uniforms: U, vertexShader: VS, fragmentShader: FS,')
        && has(wa, 'if (aurM) { MIR.skyScene.add(aurM); aurM.position.copy(mc.position);') && has(wa, 'if (aurM) MIR.skyScene.remove(aurM);'),
        'the aurora is in the water\'s planar mirror: a second sphere of the SAME program (no added shader), in the mirror\'s sky pass for the one draw'); }
  // the mist's forward peak: the key light's, none for a set light
  yes(has(src, 'mistScalars[7] = MIST.fwd * kf;') && has(src, 'const kd = NIGHTSUN_OFF ? day.sun : kl;') && has(src, 'SEEN.keyMoon ? SEEN.moon.hor * (lumA > 0 ? Math.max(0, 1 - lumS / lumA) : 0) : SEEN.sun.hor'),
      'the mist\'s forward peak is the key light\'s and goes with its disc (by day: the sun\'s, x 1)');
}

console.log(`${checks} checks, ${fails} failed`);
console.log(`GATE ATMO: ${fails ? 'FAIL (' + fails + ' of ' + checks + ')' : 'PASS'}`);
process.exit(fails ? 1 : 0);
