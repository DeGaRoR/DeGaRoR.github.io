// ============================================================
// GATE CLOUD — the cloud field (CLOUDS C1, 2026-09-15)
//   src/core/08_cloud_field.js  (the weather map, the profiles, the layer, the column)
//   src/viewer/clouds.js        (the march: static rules - the GPU half is the CDP proof)
//
// What is held:
//   1. THE COVER IS THE COVER: the map's covered fraction equals the day's cloudCover
//      within 5 % for every type over 0.1..0.9 (the threshold is a quantile, so this is
//      exact up to the texel count); 0 gives no cloud, 1 gives all cloud.
//   2. THE PROFILE: zero at the base and at the column's top, in [0, 1] everywhere, reaches
//      0.9 somewhere for every type at hs = 1, and a lower column (hs 0.5) is nowhere
//      taller than a full one.
//   3. THE LAYER: the day's base (clamped 120..5000 m) and the type's thickness; an
//      unknown type is cumulus; overrides are honoured.
//   4. THE COLUMN: monotone in coverage, zero where clear, tiling over the span.
//   5. DETERMINISM: the same (seed, cover, type) is the same map to the bit; a different
//      seed is a different map.
//   6. THE SPLICE RULES (static): clouds.js has no hook of its own and exactly two chunk
//      writes (C2: the shadow in the two lights chunks), GLSL3 for the sampler3D, tone-mapped
//      by three's chunks in the composite (over the resolved frame, premultiplied), takes
//      ATMO's GLSL for the aerial perspective and the mist, reads the shadow tile from the AP
//      atlas (no new sampler), never reads Date; render_world no longer draws the billboard
//      puffs; the GRAPHICS menu has the `clouds` row in every preset; the resolve pass carries
//      a depth texture, an overlay and a post hook; the trees take the shadow.
// Run: node tools/_cloud_check.js   (contract: one final `GATE CLOUD: ...`)
// ============================================================
const fs = require('fs'), path = require('path');
const F = require('../src/core/08_cloud_field.js');

let fails = 0, checks = 0;
const fail = m => { console.log('  FAIL ' + m); fails++; checks++; };
const ok = m => { console.log('  ok   ' + m); checks++; };
const yes = (c, m) => (c ? ok : fail)(m);
const src = f => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8');

console.log('1. the cover is the cover');
for (const type of F.TYPE_ORDER) {
  for (const cover of [0.1, 0.3, 0.5, 0.7, 0.9]) {
    const m = F.weatherMap({ seed: 11, cover, type });
    const cf = F.coverFraction(m);
    yes(Math.abs(cf - cover) < 0.05, `${type} cover ${cover}: covered fraction ${cf.toFixed(3)}`);
    let lo = 0, hi = 0; for (let k = 0; k < m.N * m.N; k++) { const c = m.data[k * 4]; if (c < 0 || c > 1) lo++; if (m.data[k * 4 + 1] < F.TYPES[type].hsMin - 1e-6 || m.data[k * 4 + 1] > 1 + 1e-6) hi++; }
    yes(lo === 0 && hi === 0, `${type} cover ${cover}: coverage in [0,1], height in [${F.TYPES[type].hsMin},1]`);
  }
}
yes(F.coverFraction(F.weatherMap({ seed: 11, cover: 0, type: 'cu' })) === 0, 'cover 0: no cloud anywhere');
yes(F.coverFraction(F.weatherMap({ seed: 11, cover: 1, type: 'cu' })) === 1, 'cover 1: cloud everywhere');
{ // the mean coverage rises with the cover
  let last = -1, mono = true;
  for (const cover of [0.1, 0.3, 0.5, 0.7, 0.9]) { const m = F.weatherMap({ seed: 5, cover, type: 'sc' }); let s = 0; for (let k = 0; k < m.N * m.N; k++) s += m.data[k * 4]; s /= m.N * m.N; if (s <= last) mono = false; last = s; }
  yes(mono, 'the mean coverage rises with the cover');
}

console.log('2. the profile');
for (const type of F.TYPE_ORDER) {
  let bad = 0, peak = 0, taller = 0;
  for (let i = 0; i <= 200; i++) {
    const h = i / 200, p = F.profile(type, h, 1), q = F.profile(type, h, 0.5);
    if (p < 0 || p > 1 || q < 0 || q > 1) bad++;
    if (p > peak) peak = p;
    if (q > p + 1e-9) taller++;
  }
  yes(bad === 0 && F.profile(type, 0, 1) === 0 && F.profile(type, 1, 1) === 0 && F.profile(type, 0.5, 0.5) === 0, `${type}: the profile is 0 at the base and the top, in [0,1] between`);
  yes(peak >= 0.9, `${type}: the profile fills the column somewhere (peak ${peak.toFixed(2)})`);
  yes(taller === 0, `${type}: a half-height column is nowhere fuller than a full one`);
  yes(F.FILL[type] > 0.4 && F.FILL[type] < 0.95, `${type}: the mean fill is a sane constant (${F.FILL[type].toFixed(3)})`);
}
yes(F.TYPES.st.thick < F.TYPES.sc.thick && F.TYPES.sc.thick < F.TYPES.cu.thick && F.TYPES.cu.thick < F.TYPES.cb.thick, 'the types thicken st < sc < cu < cb');

console.log('3. the layer');
{
  const L = F.layer({ cloudType: 'cu', cloudBase: 1250 });
  yes(L.base === 1250 && L.thick === F.TYPES.cu.thick && L.top === 1250 + F.TYPES.cu.thick && L.type === 'cu', 'the day\'s base, the type\'s thickness');
  yes(F.layer({ cloudType: 'st', cloudBase: 10 }).base === 120 && F.layer({ cloudType: 'st', cloudBase: 9000 }).base === 5000, 'the base is clamped to 120..5000 m');
  yes(F.layer({ cloudType: 'zz', cloudBase: 800 }).type === 'cu' && F.layer(null).type === 'cu', 'an unknown type (or no day) is cumulus');
  const O = F.layer({ cloudType: 'cu', cloudBase: 800 }, { base: 300, thick: 500 });
  yes(O.base === 300 && O.thick === 500 && O.top === 800, 'the overrides are honoured');
}

console.log('4. the column');
{
  const lay = F.layer({ cloudType: 'cu', cloudBase: 800 });
  let last = -1, mono = true;
  for (const cover of [0.2, 0.4, 0.6, 0.8, 1]) {
    const m = F.weatherMap({ seed: 3, cover, type: 'cu' });
    let s = 0; for (let i = 0; i < 64; i++) for (let j = 0; j < 64; j++) s += F.columnOD(m, i * 625, j * 625, lay);
    if (s <= last) mono = false; last = s;
  }
  yes(mono, 'the summed column optical depth rises with the cover');
  const m0 = F.weatherMap({ seed: 3, cover: 0, type: 'cu' });
  yes(F.columnOD(m0, 1234, 5678, lay) === 0, 'a clear map has no column');
  const m = F.weatherMap({ seed: 3, cover: 0.5, type: 'cu' });
  const a = F.sample(m, 1234.5, 5678.5), b = F.sample(m, 1234.5 + F.SPAN, 5678.5 - 2 * F.SPAN);
  yes(Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6, 'the map tiles over the span');
  const c = F.sample(m, 1234.5, 5678.5, [F.SPAN, 0]);
  yes(Math.abs(a[0] - c[0]) < 1e-6, 'a drift of one span is the same map');
  const full = F.weatherMap({ seed: 3, cover: 1, type: 'cu' });
  const od = F.columnOD(full, 0, 0, lay);
  yes(od > 0.5 * F.FILL.cu * lay.thick * F.SIGMA && od <= F.FILL.cu * lay.thick * F.SIGMA + 1e-9, `a full column's optical depth is the profile's fill x the height x sigma (${od.toFixed(1)})`);
}

console.log('5. determinism');
{
  const a = F.weatherMap({ seed: 21, cover: 0.4, type: 'sc' }), b = F.weatherMap({ seed: 21, cover: 0.4, type: 'sc' }), c = F.weatherMap({ seed: 22, cover: 0.4, type: 'sc' });
  let same = true, diff = 0;
  for (let k = 0; k < a.data.length; k++) { if (a.data[k] !== b.data[k]) same = false; if (a.data[k] !== c.data[k]) diff++; }
  yes(same, 'the same seed, cover and type is the same map to the bit');
  yes(diff > a.data.length / 4, 'a different seed is a different map');
}

console.log('6. the splice rules');
{
  const cj = src('viewer/clouds.js'), rw = src('viewer/render_world.js'), gfx = src('viewer/gfx_settings.js'), aa = src('viewer/aa_resolve.js'), core = src('core/08_cloud_field.js');
  yes(!/onBeforeCompile/.test(cj), 'clouds.js has no hook of its own (the shadow rides ATMO.inject)');
  // C2: THE SHADOW SPLICE - exactly two chunk writes, both in install(): the declaration in lights_pars_begin,
  // the multiply in lights_fragment_begin; the tile is read from the aerial-perspective atlas (no new sampler:
  // the island's ground program stands at the 16-unit limit) through the scalars every fogged program carries
  const ccode = cj.replace(/\/\/[^\n]*/g, '');
  const cw = (ccode.match(/SC\.\w+\s*=/g) || []).map(x => x.replace(/\s*=.*/, ''));
  yes(cw.length === 2 && cw.includes('SC.lights_pars_begin') && cw.includes('SC.lights_fragment_begin'), 'the shadow is spliced into exactly the two lights chunks, in install(): ' + cw.join(' '));
  yes(/directLight\.color \*= cloudShadow\(\);/.test(cj) && /#ifdef CLOUD_SHADOW/.test(cj), 'the sun\'s colour is multiplied by the cloud transmittance under the CLOUD_SHADOW define');
  yes(/texture2D\(uApAtlas, \$\{TILE_UV\(\)\}\)/.test(cj) && !/uniform sampler2D uCloudT/.test(cj), 'the shadow tile is read from the aerial-perspective atlas - no sampler added to the world\'s programs');
  const at = src('viewer/atmo.js');
  yes(/AP_TILE = 512, AP_TILE_Y = AP_H \+ 2, AP_ATLAS_H = AP_TILE_Y \+ AP_TILE/.test(at) && /TILE: AP_TILE, TILE_Y: AP_TILE_Y, ATLAS_H: AP_ATLAS_H/.test(at), 'the atlas carries the tile above the AP rows and publishes its geometry');
  yes(/CLOUDS\.inject\(sh\)/.test(at) && /renderer\.setScissor\(0, 0, AP_N \* AP_W, AP_H\)/.test(at), 'ATMO.inject hands the shadow its scalars; the AP pass writes only its own rows');
  yes(/_C \*= cloudShadow\(\);/.test(src('viewer/trees.js')), 'the trees\' own leaf terms take the cloud shadow');
  yes(/setPre: f => \{ S\.pre = f \|\| null; \}/.test(aa) && /if \(S\.pre\) \{ if \(camera\.updateWorldMatrix\) camera\.updateWorldMatrix\(true, false\); S\.pre\(renderer, camera, S\.rt(?:, scene)?\); \}/.test(aa), 'the resolve pass has the PRE hook (G436.7): the march runs before the scene, off the previous frame\'s depth, with THIS frame\'s camera (G650)');
  yes((/aa\.setPre\(\(r, cam, rt\) => \{ if \(!inGarage\) CLOUDS\.draw\(r, cam, rt\); \}\)/.test(src('viewer/app.js')) || (/aa\.setPre\(\(r, cam, rt, drawnScene\) => \{ if \(drawnScene === scene\) CLOUDS\.draw\(r, cam, rt, true\); \}\)/.test(src('viewer/app.js')) && /S\.pre\(renderer, camera, S\.rt, scene\)/.test(aa))) && /CLOUDS\.sunT\(camera\.position\.x/.test(src('viewer/app.js')), 'app.js marches before the scene and dims the flare by the column');
  yes(/gl_FragDepth = wDz\(w\);/.test(cj) && /log2\(1\.0 \+ w\) \/ uLogFar/.test(cj) && /uDZ\.y \* \(uDZ\.z - w\)/.test(cj) && /depthTest: true, depthWrite: false, transparent: true, toneMapped: true/.test(cj) && /compMesh\.renderOrder = 1e6/.test(cj) && /scene\.add\(CLOUDS\.compositeMesh\(\)\)/.test(rw), 'the composite is a quad IN the world scene at the cloud\'s depth (reversed float or log, as the renderer runs - PERF 2026-09-23), last, tested per MSAA sample (the 1-px line round the aeroplane)');
  yes(/s\.rgb \*= s\.a;/.test(cj) && /c\.rgb \/= max\(c\.a, 1e-4\);/.test(cj), 'the composite filters premultiplied (an empty texel must not darken its neighbour)');
  yes(/EXT_disjoint_timer_query_webgl2/.test(cj), 'the pass carries its own GPU timer');
  // C3: the probe and the shed see the layer (the dome march), the hemisphere rises under a cloud, the shed's key takes the column
  yes(/vec4 march\(vec3 o, vec3 d, float tScene, float jitterK\)/.test(cj) && /vec4 mc = march\(o, dr, thru \? 1e9 : tScene, uDials2\.x\);/.test(cj) && /vec4 m = march\(uEye, d, 1e9, 0\.0\);/.test(cj), 'one march text serves the fullscreen pass and the dome (the probe, the shed)');
  const rw3 = src('viewer/render_world.js');
  yes(/decorate: typeof CLOUDS !== 'undefined' && CLOUDS\.domeMesh \? es => \{ const m = CLOUDS\.domeMesh\(0, 20, 24\);/.test(rw3) && /dirty: typeof CLOUDS !== 'undefined' && CLOUDS\.probeDirty/.test(rw3), 'the world\'s probe bakes the layer and re-bakes as it drifts (the water reflects the clouds)');
  yes(/if \(o\.decorate\) o\.decorate\(es\);/.test(at) && /\(\(o\.dirty && o\.dirty\(\)\) \|\| \(o\.cap && capMoved\(\)\)\)\) return probe\.bake\(day\);/.test(at),
      'ATMO.makeProbe takes the decorator and the dirty test (with the live cap beside it - the ground under the craft, 2026-09-22)');
  yes(/hemiBoost: RIG\.hemi \/ 0\.274 \* \(typeof CLOUDS !== 'undefined' && CLOUDS\.hemiUnder \? CLOUDS\.hemiUnder\(cT\) : 1\)/.test(rw3) && /cloudT: cT/.test(rw3), 'the hemisphere rises under the cloud at the eye and whitens (sky_light cloudT)');
  // RE-PINNED 10 Nov (HANGAR-VIEW C, L36d's CLOUD red): the shed's cloud dome turns with the room's real yaw (frameYaw, the world's
  // at the shed) instead of the one fixed SHED_FRAME_YAW - still depth-tested behind the walls, the row's claim
  yes(/if \(o\.keyGain != null && !isMoon\) I \*= o\.keyGain;/.test(src('viewer/sky_light.js')) && /keyGain: cloudT/.test(src('viewer/hangar.js')) && /CLOUDS\.domeMesh\((?:SHED_FRAME_YAW|frameYaw), 598, 24, \{ depthTest: true \}\)/.test(src('viewer/hangar.js')) && /depthTest: !!\(opts && opts\.depthTest\)/.test(cj), 'the shed sees the layer on its backdrop, depth-tested behind its walls (G436.2), and its key takes the column (the dome keeps its scale)');
  const idx = rw3.indexOf('CLOUDS.update(day, camera, world)'), gate = rw3.indexOf('if (day.version === dayVer && Math.abs(el - dayEl) < 0.02');
  yes(idx > 0 && gate > 0 && idx < gate, 'the clouds update every frame, before the sun-move gate (the drift, the eye, the shadow\'s scalars)');
  // C4: the veil, the in-cloud slab, the weather on the rails
  yes(/uniform vec4 uVeil; uniform vec3 uVeilSun, uVeilSky;/.test(at) && /L \+= veil\(d, uSun\);/.test(at), 'the dome carries the cirrus veil');
  // ONE copy since F2 (the dome interpolates MIST_GLSL instead of carrying a duplicate, so the
  // march and the in-cloud slab cannot disagree between the ground and the horizon). The lane
  // count grew to 7 with F2's field; what this gate cares about is that the slab is still applied.
  yes((at.match(/uniform vec4 uMist\[7\];/g) || []).length === 1 && /slabLen\(y0, d\.y, D, uMist\[3\]\.y, uMist\[3\]\.z\)/.test(at), 'the mist takes the in-cloud slab (the ONE copy of the mist GLSL)');
  yes(/c\.rho = rho; c\.base = inL\.base; c\.top = inL\.top;/.test(cj) && /A\.U\.veil\.value/.test(cj), 'clouds.js writes the veil and the slab from the day (the slab: the deck the eye is in)');
  yes(/\[\?&\]cloud=\(\[0-9\.\]\+\)\(\?:,\(\[a-z\]\{2\}\)\)\?/.test(src('viewer/day_clock.js')) && /o\.cloudUpper = c\[3\]/.test(src('viewer/day_clock.js')), '?cloud=<cover>[,<type>][;<cover>,<type>[,<base>]]* on the URL');
  // 2026-09-20: the low deck's cover and type moved from the brief's day slot to the clouds panel (one keeper); the day panel keeps a door to it
  // WX-MENU (23 Dec): ...and on to the WEATHER menu's clouds group (one keeper still: the cover a row, the type a select over
  // the field's own type order); the day panel's door went with it (the decks sit in the same menu as the time)
  { const WUs = src('viewer/weather_ui.js'), CF = src('core/08_cloud_field.js');
    const ord = (/TYPE_ORDER = (\[[^\]]*\])/.exec(CF) || [])[1], mine = (/const TYPES = (\[[^\]]*\])/.exec(WUs) || [])[1];
    yes(/k: 'low', +g: 'clouds', label: 'low cloud', +lo: 0, hi: 1/.test(WUs) && /k: 'lowType', +g: 'clouds', label: 'low type', +kind: 'select', opts: TYPES/.test(WUs)
        && !!ord && !!mine && JSON.stringify(Function('return ' + ord)()) === JSON.stringify(Function('return ' + mine)()) && /cloudCover: V\.low, cloudType: V\.lowType/.test(WUs),
        'the weather menu carries the low deck\'s cover and type (the field\'s own type order) and writes them as the day\'s'); }
  yes(!/flRange\(body, 'cloud cover'/.test(src('viewer/app.js')) && !/ctx\.open\('clouds'\)/.test(src('viewer/day_ui.js')) && !/H\.range\(host, 'cover'/.test(src('viewer/clouds_ui.js')), 'the day slot draws no cover, the cloud look has none either: the weather menu is the one keeper');
  // G2760: the inspector's host argument is the editor's own name (`insp`, `P` since the scenery editor's
  // rework) - the gate holds the ROW and its label, not the variable it is built into
  yes(/rows\.slider\(\w+, 'cloud cover'/.test(src('viewer/premises_ui.js')) && /rows\.select\(\w+, 'cloud type'/.test(src('viewer/premises_ui.js')), 'the WORLD editor carries the cover and the type');
  // (C4 held "the OVERCAST mood is a stratus deck" here - the mood select wrote the cover; G436.12 retired
  // that coupling: the OVERCAST row is what hangar.moodFor PICKS under nine tenths of cloud, held below)
  yes(/if \(day\.cloudCover > 0\.8 && MOODS\.length > 5\) return 5;/.test(src('viewer/hangar.js')), 'the OVERCAST mood follows the day\'s cover (moodFor), it does not set it');
  yes(/glslVersion: THREE\.GLSL3/.test(cj) && /sampler3D/.test(cj), 'the march is GLSL3 (a sampler3D needs it)');
  yes(/#include <tonemapping_fragment>/.test(cj) && /#include <colorspace_fragment>/.test(cj), 'the composite is tone-mapped and encoded by three\'s own chunks (the target is display-space)');
  yes(/ATMO\.GLSL\.AP/.test(cj) && /ATMO\.GLSL\.MIST/.test(cj) && /ATMO\.apUniforms/.test(cj), 'the march takes the aerial perspective and the mist from ATMO (one splice, shared)');
  yes(/apSample\(d, tm \* 0\.001\)/.test(cj) && /mistApply\(/.test(cj), 'and applies them at the cloud\'s own mean distance');
  yes(!/new Date|Date\.now/.test(cj) && !/new Date|Date\.now/.test(core), 'no wall clock: the drift is the day\'s seconds');
  yes(/CLOUD_FIELD\.weatherMap\(/.test(cj) && /CLOUD_FIELD\.layers\(/.test(cj), 'the pass samples the core\'s maps and layers (one field)');
  yes(/smoothstep\(0\.0, uProfA\[li\]\.x, h\) \* \(1\.0 - smoothstep\(uProfA\[li\]\.y \* hs, hs, h\)\)/.test(cj), 'the GLSL profile is the core\'s profile, verbatim (per deck)');
  yes(!/PointsMaterial\(\{ map: tex, size: 340/.test(rw) && /CLOUDS\.update\(day, camera, world\)/.test(rw), 'render_world retired the billboard puffs and hands the day to the clouds');
  { const PRESETS = (() => { const w = { localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, requestAnimationFrame: () => 1 }; w.window = w;
  require('vm').runInNewContext(gfx, Object.assign({ window: w, setInterval: () => 0, clearInterval() {} }, w)); return w.GFX ? w.GFX.PRESETS : {}; })();   // the evaluated presets (the five tiers, PERF 2026-09-23)
    yes(/k: 'clouds'/.test(gfx) && Object.keys(PRESETS).length === 6 && Object.values(PRESETS).every(p => ['off', 'half', 'full'].includes(p.clouds)), 'the GRAPHICS menu has the clouds row in every preset'); }
  yes(/depthTexture: \(S\.needRT \|\| S\.rz\)/.test(aa) && /S\.overlay\(renderer, camera, S\.rt\)/.test(aa) && /needRT, setOverlay/.test(aa), 'the resolve pass carries the depth texture and the overlay hook');
  const build = fs.readFileSync(path.join(__dirname, 'build.js'), 'utf8');
  yes(/'08_cloud_field\.js'/.test(build) && /'clouds\.js'/.test(build), 'both files are in the build');
}

// ---- 7. SEVERAL DECKS + THE LOOK (A6, 2026-09-20) --------------------------------------------
console.log('7. several decks (A6): the field');
{
  const day = { cloudCover: 0.4, cloudType: 'cu', cloudBase: 1300, cloudUpper: [{ cover: 0.3, type: 'ac' }, { cover: 0.5, type: 'as', base: 100 }] };
  const L = F.layers(day);
  yes(L.length === 3 && L[0].type === 'cu' && L[1].type === 'ac' && L[2].type === 'as', 'layers(): the low deck first, the upper decks after, in order');
  yes(L[0].base === 1300 && L[0].cover === 0.4 && L[0].index === 0, 'the first deck is layer(day): the dewpoint base, the day\'s cover');
  yes(L[1].base === F.TYPES.ac.alt, 'an upper deck without a base takes its type\'s alt');
  yes(L[2].base >= L[1].top + F.LAYER_GAP && L[1].base >= L[0].top + F.LAYER_GAP, 'the decks never overlap: each base above the deck below plus the gap (a base of 100 m is lifted)');
  yes(F.layers({ cloudCover: 0.2, cloudType: 'cu', cloudUpper: [{}, {}, {}, {}] }).length === F.MAX_LAYERS, 'at most MAX_LAYERS decks');
  yes(F.layers({ cloudCover: 0.2, cloudType: 'cu' }).length === 1 && F.layers({ cloudCover: 0.2, cloudType: 'cu' })[0].base === F.layer({ cloudCover: 0.2, cloudType: 'cu' }).base, 'no cloudUpper: one deck, layer() itself');
  const cb = F.layers({ cloudCover: 0.3, cloudType: 'cb', cloudBase: 1000, cloudUpper: [{ cover: 0.3, type: 'ac' }] });
  yes(cb[1].base >= cb[0].top + F.LAYER_GAP && cb[1].base <= 12000, 'a deck over a cumulonimbus rides above its 4 km top, under 12 km');
  for (const t of F.TYPE_ORDER) yes(F.TYPES[t].erode >= 0 && F.TYPES[t].erode <= 1 && F.TYPES[t].period >= 1000 && F.TYPES[t].alt > 0, `type ${t} carries erode, period and alt`);
  yes(F.TYPES.st.erode < F.TYPES.sc.erode && F.TYPES.sc.erode < F.TYPES.cu.erode, 'the sheets erode less than the heaps (stratus < stratocumulus < cumulus)');
  yes(F.TYPE_ORDER.includes('ac') && F.TYPE_ORDER.includes('as'), 'altocumulus and altostratus are types (the upper decks\' own)');
  const u = F.upperWith([{ cover: 0.3, type: 'ac' }], 1, { cover: 0.5 });
  yes(u.length === 2 && u[0].cover === 0.3 && u[1].cover === 0.5 && u[1].type === 'ac', 'upperWith() births a missing deck and patches the named one');
  yes(F.upperWith(null, 0, { type: 'as' })[0].type === 'as', 'upperWith() on no decks');
  const D = fs.readFileSync(path.join(__dirname, '..', 'src', 'core', '07_day.js'), 'utf8');
  yes(/get cloudUpper\(\)/.test(D) && /get cloudLayers\(\)/.test(D) && /slice\(0, 2\)/.test(D), 'the day publishes cloudUpper (sanitised, two at most) and cloudLayers');
}
console.log('7a. the sky you see is the effective one (WEATHER-FIXES F1, 2026-11-03)');
{
  // a plain day (no effective fields) and a 07_day day with no front: the declared deck, to the bit
  const plain = { cloudCover: 0.37, cloudType: 'cuh', cloudBase: 1200 };
  yes(F.layers(plain)[0].cover === 0.37 && F.layers(plain)[0].type === 'cuh', 'no effective fields: the declared cover and type, exactly');
  yes(F.layers(Object.assign({ cloudCoverEff: 0.37, cloudTypeEff: 'cuh' }, plain))[0].cover === 0.37, 'an effective cover equal to the declared: the declared, exactly');
  // a front: its overcast and its cumulonimbus reach the drawn deck
  const front = Object.assign({}, plain, { cloudCoverEff: 0.95, cloudTypeEff: 'cb' }), L = F.layers(front);
  yes(L[0].type === 'cb' && Math.abs(L[0].cover - 0.97) < 1e-9 && F.layer(front).thick === F.TYPES.cb.thick,
      `a front's overcast and its cumulonimbus are the drawn low deck (0.37 cuh -> ${L[0].cover.toFixed(2)} ${L[0].type})`);
  // ...in steps above the declared, so a front's ramp re-fits the map a handful of times, not every few seconds
  const seen = new Set();
  for (let e = 0.37; e <= 0.95 + 1e-9; e += 0.001) seen.add(F.layers(Object.assign({}, plain, { cloudCoverEff: e }))[0].cover.toFixed(6));
  const steps = [...seen].map(Number).sort((a, b) => a - b);
  yes(steps.length <= 14 && steps.every((v, i) => i === 0 || Math.abs(v - steps[i - 1] - F.LOW_EFF_STEP) < 1e-9),
      `a 0.37 -> 0.95 ramp in 0.001s draws ${steps.length} covers, ${F.LOW_EFF_STEP} apart (the map re-fits on each)`);
  yes(F.layers(Object.assign({}, plain, { cloudCoverEff: 0.38 }))[0].cover === 0.37, 'a front barely begun leaves the declared deck alone');
  yes(F.layers(Object.assign({}, plain, { cloudCoverEff: 1.4 }))[0].cover === 1, 'clamped to 1');
  const cj = src('viewer/clouds.js');
  yes(/CLOUD_FIELD\.layers\(day,/.test(cj), 'clouds.js draws CLOUD_FIELD.layers(day) - the effective sky');
}
console.log('7b. several decks + the look: the march (static)');
{
  const cj = src('viewer/clouds.js');
  yes(/uniform sampler2DArray uWeather;/.test(cj) && /new THREE\.DataArrayTexture\(u8, N_MAP, N_MAP, MAXL\)/.test(cj), 'the weather maps are one 2D array texture, a slice a deck');
  yes(/uniform vec4 uLayerA\[MAXL\];/.test(cj) && /uniform vec4 uProfA\[MAXL\];/.test(cj) && /uniform vec4 uDriftA\[MAXL\];/.test(cj), 'the per-deck numbers are arrays of MAXL');
  yes(/float density\(int li, vec3 p, vec4 w, bool cheap\)/.test(cj) && /vec4 weather\(int li, vec3 p\)/.test(cj), 'density and weather take the deck');
  yes(/float s0\[MAXL\], s1\[MAXL\]; int ord\[MAXL\]; int n = 0;/.test(cj) && /for \(; k > 0; k--\) \{ if \(s0\[k - 1\] <= t0\) break;/.test(cj), 'the march walks the decks\' segments in the order of their entry');
  yes(/float upperOD\(int li, vec3 p, vec3 L\)/.test(cj) && /upOD = upperOD\(li, p, L\) \* uDials2\.y/.test(cj), 'a deck stands in the softened shadow of the decks above it');
  yes(/vec2 xzj = xz \+ \(uSun\.y > 0\.05 \? uSun\.xz \* \(\(midj - mid0\) \/ uSun\.y\) : vec2\(0\.0\)\);/.test(cj), 'the shadow tile bakes every deck, an upper deck shifted along the sun to the first deck\'s middle');
  yes(/precision highp sampler2DArray;/.test(cj), 'the array sampler declares its precision (ESSL 3.00 has no default for it)');
  yes(/remap\(perlinFbm\(p, 4\.0\), 0\.366, 0\.579, 0\.0, 1\.0\)/.test(cj) && /remap\(remap\(pf, 0\.0, 1\.0, w4, 1\.0\), 0\.274, 1\.0, 0\.0, 1\.0\)/.test(cj), 'the noise bake is stretched to the byte by its measured percentiles (the slab\'s cause)');
  yes(/remap\(n\.r, lf \* uProfA\[li\]\.z, 1\.0, 0\.0, 1\.0\) \* prof/.test(cj), 'the worley fbm erodes by subtraction (the type\'s erode), never from lf - 1');
  yes(/function skyFraction\(r\)/.test(cj) && /readRenderTargetPixelsAsync\(skyRT/.test(cj) && /ask\(got => \{ me\.got = got; me\.it\+\+; \}\)/.test(cj) && /inflate\[fit\.i\] = 0\.5 \* \(fit\.lo \+ fit\.hi\); remapDeck\(fit\.i\)/.test(cj) && /calibrateCover\(r\); if \(needCal\) return;/.test(cj), 'the cover fit: the map inflated until the sky\'s share (four hemispheres from the ground) is the deck\'s cover - one step a frame, the read asynchronous');
  yes(/calDueAt = now\(\) \+ 300/.test(cj) && /if \(needCal && now\(\) >= calDueAt\) shadowDirty = true;/.test(cj), 'the fit waits 300 ms for a slider and runs even with the clock paused');
  yes(/PA\[o \+ 2\] = T\.erode \* S\.erodeK/.test(cj) && /LA\[o \+ 3\] = per\(S\.period > 0 \? S\.period : T\.period\)/.test(cj), 'erode and period are the type\'s, scaled / overridden by the dials (G460.4: rounded to divide the span, so the shadow tile wraps without a seam)');
  yes(/const per = q => map\.span \/ Math\.max\(1, Math\.round\(map\.span \/ q\)\)/.test(cj) && /map\.span \/ Math\.max\(1, Math\.round\(map\.span \/ S\.detailPeriod\)\)/.test(cj), 'the deck noise and the detail noise tile over the span (no seam at the shadow tile\'s wrap)');
  yes(/0\.35 \+ 0\.65 \* exp\(-odS \* uDials2\.z\)/.test(cj), 'the ambient falls with the depth toward the sun (a core darker than a fringe)');
  yes(/od \+= CLOUD_FIELD\.columnOD\(maps\[i\]/.test(cj), 'sunT sums the column over the decks above the point');
  yes(/out\[k \+ 'P'\] = \[0\.05, 0\.25, 0\.5, 0\.75, 0\.95\]/.test(cj), 'the probe reports the noise\'s percentiles (the instrument that found the slab)');
  const A = src('viewer/app.js'), P = src('viewer/premises_ui.js'), DP = src('viewer/dev_panel.js');
  { const CU = src('viewer/clouds_ui.js');
    // WX-MENU (23 Dec): the decks are the WEATHER menu's rows (high cloud, its type, its base: fields of the day, one patch)
    { const WUs = src('viewer/weather_ui.js');
      yes(/k: 'high', +g: 'clouds'/.test(WUs) && /k: 'highType', g: 'clouds'/.test(WUs) && /k: 'highBase', g: 'clouds', label: 'high base', +lo: 500, hi: 9000/.test(WUs)
          && /cloudUpper: up \? \[up\] : null/.test(WUs), 'the weather menu carries the upper deck (cover, type, base) and writes it as the day\'s cloudUpper'); }
    yes(/k: 'clouds', label: 'cloud look'/.test(A) && /window\.CLOUDS_UI\.mount\(body/.test(A) && /day: \(typeof DAY_CLOCK !== 'undefined'\) \? DAY_CLOCK : null/.test(A), 'the flight rail has the cloud look (DEV) and mounts the panel with the day clock');
    yes(/head\('low deck base'\)/.test(CU) && /head\('cirrus veil'\)/.test(CU) && /head\('look'\)/.test(CU) && /head\('motion'\)/.test(CU) && /head\('render'\)/.test(CU) && !/PRESETS = \[/.test(CU), 'the cloud look: the base override, the veil, the look, the motion, the render - and no presets of its own (the weather menu\'s are the only ones)');
    yes(/PREF = 'flydiy\.clouds'/.test(CU) && /API\.apply\(\);/.test(CU) && /cloudUpper: Array\.isArray\(sp\.cloudUpper\) && sp\.cloudUpper\.length \? sp\.cloudUpper : null/.test(src('viewer/day_clock.js')), 'the look is saved as flydiy.clouds and applied at load; the weather is saved with the day (WEATHER-SEASON: its DECLARED decks, never a plan\'s)');
    yes(/'clouds_ui\.js'/.test(fs.readFileSync(path.join(__dirname, 'build.js'), 'utf8')), 'clouds_ui.js is in the build'); }
  // 2026-09-20: ONE DAY PANEL on both rails (day_ui.js) - the flight's `day` slot and the shed's `night` flyout mount the same
  // module in their own rows; #selCond stays the keeper (pressed through its own change), DAY_CLOCK the one state (no #selTime)
  { const DU = src('viewer/day_ui.js'), E = src('viewer/editor.js'), B = src('viewer/body.html');
    // WX-MENU (23 Dec): the sandbox's clock is the WEATHER menu's (its presets set the hour; its time group the hour, the date,
    // the rate); the day panel keeps the career's clock, and the time card's free clock (hour, date, rate)
    { const WUs = src('viewer/weather_ui.js');
      yes(/careerClock\(host, H, CK, head, refresh\)/.test(DU) && /head\('set the clock'\)/.test(DU) && /CK\.set\(\{ date: CK\.day\(\)\.localDate \|\| CK\.day\(\)\.date, localHours: v \}\)/.test(DU) && /CK\.set\(\{ date: i\.value, localHours: CK\.localHours\(\) \}\)/.test(DU) && /CK\.rate\(o\.value\)/.test(DU)
          && /head\('time'\)/.test(WUs) && /CK\.set\(atLocal\(CK\.day\(\), v\)\)/.test(WUs) && /CK\.set\(\{ date: i\.value, localHours: CK\.localHours\(\) \}\)/.test(WUs) && /CK\.rate\(o\.value\)/.test(WUs)
          && /\$\('selCond'\)\.onchange/.test(A), 'the clock through DAY_CLOCK: the weather menu\'s time group, the career\'s clock and the time card; #selCond the scripts\' keeper'); }
    yes(/window\.DAY_UI\.mount\(body, \{ row: flRow, range: flRange, pills: flPills, note: flNote, select: flSelect, field: flField \}/.test(A) && /refresh: flRefreshDay, open: flyOpenSet/.test(A), 'the flight rail\'s day slot mounts it, the plate refreshed, the clouds a flyout away');
    // G760: the shed's night item holds the clouds too, each a fold: the day (+ weather) fold, the clouds fold, the light rows borrowed into their own
    yes(/const d = edSection\(body, 'night', [^\n]*\n\s*if \(d\) buildDay\(d\);/.test(E) && /if \(c\) buildClouds\(c\);/.test(E) && /rowsHost = edSection\(body, 'shed\.light'/.test(E) && /window\.DAY_UI\.mount\(body, H, dayCtx\(\)\)/.test(E) && /rows: \['lights', 'world lights', 'ground bounce'\]/.test(E), 'the shed\'s night flyout mounts it, the clouds in a fold beside it, the borrowed light rows in their own (the tree\'s mood select not borrowed)');
    yes(/window\.CLOUDS_UI\.mount\(body, railRows\(\), dayCtx\(\)\)/.test(E), 'the clouds and the day share the rail\'s row vocabulary (railRows)');
    yes(!/id="selTime"/.test(B) && !/flS\('Time'\)/.test(A), '#selTime is gone: the presets are pills, DAY_CLOCK the one state');
    // TIME-CONTROLS (L30a, rule b): the quick bar's time button opens the time menu (DAY_UI.menu on DAY_CLOCK) in its own
    // pop card, no longer a preset cycle - the clock stays the one state, never the mood
    yes(/k: 'time', state: 'DAY_CLOCK \(the time menu\)'/.test(E) && /window\.EDITOR_QUICK_POP\(window\.EDITOR_QUICK_POPPED === 'time' \? null : 'time'\)/.test(E)
      && /time: \{ head: 'Time', build\(body\) \{/.test(E) && /window\.DAY_UI\.menu\(body, railRows\(\), Object\.assign\(dayCtx\(\)/.test(E), 'the quick bar\'s time button opens the time menu on the clock, not the mood');
    yes(/'day_ui\.js'/.test(fs.readFileSync(path.join(__dirname, 'build.js'), 'utf8')), 'day_ui.js is in the build'); }
  // G436.12: the mood select's cloud coupling retired, the NIGHT on the flight rail, the lights rule in the cockpit
  { const E = src('viewer/editor.js'), CKS = src('viewer/cockpit.js'), PI = src('core/43_pilot.js'), CU = fs.readFileSync(path.join(__dirname, '_cage_ui.js'), 'utf8');
    yes(!/cloudCover: 0\.9, cloudType: 'st'/.test(A) && /MOOD_PRESET = \{ AFTERNOON: 'afternoon', GOLDEN: 'golden', SUNSET: 'sunset', DUSK: 'dusk', NIGHT: 'night' \}/.test(A), 'a mood picked by hand moves the hour only - the weather stays the day\'s (no OVERCAST preset)');
    yes(/\/\^OVERCAST\$\/i\.test\(String\(n\)\)\) \{ o\.disabled = true;/.test(CU), 'the tree\'s OVERCAST mood is offered greyed - it follows the clouds (hangar.moodFor)');
    yes(/k: 'night', label: 'night', title: 'The night: the moon, the stars, the lights'/.test(A) && /    night\(body\) \{/.test(A) && /window\.DAY_UI\.mount\(body, H,/.test(A) && /K\.handSw\[o\.value\] = true; K\.glow\(0\);/.test(A) && /GE\.setWorldLight\(o\.value, !GE\.worldLightOn\(o\.value\)\)/.test(A), 'the flight rail has NIGHT: the day panel, the aeroplane\'s switches, the world\'s sources');
    yes(/CK\.lightsFor = \(day, ias, hAboveField\)/.test(CKS) && /land: night && low && !slow \? 1 : 0, taxi: night && low && slow \? 1 : 0/.test(CKS) && /instr: night \? 1 : 0/.test(CKS), 'the lights rule: nav, beacon and the panel at night, the landing light low and moving, the taxi light low and slow');
    yes(/if \(ctx\.day\) CK\.lightsRule\(ctx\.day, sim, cg\);/.test(CKS) && !/!ctx\.byHand/.test(CKS) && /if \(CK\.lightsNight !== null && CK\.lightsNight !== night\) CK\.handSw = \{\};/.test(CKS) && /CK\.handSw\[drv\] = true; did = true;/.test(CKS), 'the rule runs by hand too; a switch the hand set is the hand\'s until the next sunset or sunrise');
    yes(!/ap\.lights = \{/.test(PI) && !/ap\.lights\b/.test(CKS), 'the pilot no longer carries its own lights (one rule, the cockpit\'s)'); }
  // G440: the standing aeroplane's lights follow the hour in the shed - the light layer's drive over the design's levels
  { const CL = fs.readFileSync(path.join(__dirname, '_cage_light.js'), 'utf8');
    yes(/drive: levels => \{ driveLevels = levels \|\| null; applyDrive\(\); return driveLevels; \}/.test(CL) && /if \(driveLevels\) applyDrive\(\);/.test(CL), 'the light layer publishes drive(levels) and re-applies it after a rebuild');
    yes(/lampMats\.push\(\{ key, kind: 'lens', mat: lensM, lv \}\)/.test(CL) && /base: lv \* LENS_K, lv,/.test(CL) && /fm\.userData\.liBase == null\) fm\.userData\.liBase = fm\.emissiveIntensity/.test(CL), 'the drive restores the DESIGN\'s level (recorded from the rows, not from a cached material the night may have driven); the dial faces keep their base');
    yes(/shedCraftLights\(world\.day\);/.test(A) && /CK\.lightsFor\(day, 0, 1e4\)/.test(A) && /CL\.drive\(\{ nav: r\.nav, beacon: r\.beacon, instr: r\.instr \}\)/.test(A) && /if \(!night\) \{ CL\.drive\(null\); return; \}/.test(A), 'the shed applies the pilot\'s rule (nav, beacon, the panel - no beam from a stand) at night and takes it off at sunrise'); }
  // G443: the runway lights - geometry on every land strip, lit by the day, declared on the world's switchboard
  { const RW = src('viewer/render_world.js');
    yes(/function standRunwayLights\(a, keep\)/.test(RW) && /standRunwayLights\(a, keep\);/.test(RW) && /standRunwayLights\(HOME, o => o\);/.test(RW), 'every land strip stands its lights (standStrip) and the analytic HOME too');
    // G1066: the places moved into the core (25_airfield.js runwayLightPoints), the ones on another strip or a pavement cut
    { const AF = src('core/25_airfield.js');
      yes(/const RWY_LIGHTS = \{ edgeOff: 1\.5, every: 60, thrOff: 2, thrN: 6, clear: 3 \};/.test(AF) && /for \(let i = 0; i <= nE; i\+\+\) \{ const s = -half \+ \(a\.len \* i\) \/ nE; for \(const w of \[-\(hw \+ L\.edgeOff\), hw \+ L\.edgeOff\]\)/.test(AF) && /for \(const s of \[-half - L\.thrOff, half \+ L\.thrOff\]\) for \(let k = 0; k < L\.thrN; k\+\+\)/.test(AF)
        && /const L = runwayLightPoints\(a, world\.aerodromes, PO && PO\.pavedNear \? PO\.pavedNear : null\);/.test(RW) && /const all = L\.edge\.map\(p => \[p, RWY_KIND\.edge\]\)\.concat\(L\.thr\.map\(p => \[p, RWY_KIND\.thr\]\)\);/.test(RW), 'white lenses down both edges every 60 m, six green ones across each threshold (the core\'s places, none on another strip or a pavement)'); }
    yes(/\.declare\('runway', 'runway lights', 'emissive'/.test(RW) && /worldSwitch\.on\('runway'\)/.test(RW), 'the lights are declared on the world switchboard and honour its mute');
    yes(/const on = Math\.max\(0, Math\.min\(1, \(2 - day\.sunEl\) \/ 4\)\);/.test(RW) && /Math\.pow\(0\.92 \/ Math\.max\(0\.92, ex\), 0\.9\)/.test(RW) && /runwayLightsApply\(day, camera\.position\);/.test(RW), 'on from two degrees of sun down through the horizon, the level divided back through the exposure schedule, every frame before the sun-moved guard');
    // G1415 (RUNWAY-LIGHTS): the light is a point the glow layer's shader sizes and dims with the distance - no lens grows,
    // so the fixtures are culled again and nothing is done per light per frame
    yes(/float rwB = uRwyL \* 1000\.0 \/ max\(rwD, 1\.0\)( \* sqrt\(rwF\))?;/.test(RW) && !/frustumCulled = false/.test(RW.slice(RW.indexOf('function standRunwayLights'), RW.indexOf('let fillUpdate'))) && /RWY\.U\.lvl\.value = lit \? on \* 1\.2 \* k : 0;/.test(RW), 'a light is a sharp core of the lens\'s angular size (1.5 px at least) whose brightness falls with the distance; the fixtures keep their true size and are frustum-culled');
    yes(/new THREE\.InstancedMesh\(rwyFixtureGeo\(\), rwyFixtureMat\(\), all\.length\)/.test(RW) && /const glow = new THREE\.Points\(gg, rwyGlowMat\(\)\);/.test(RW) && /if \(o\.userData && o\.userData\.rwyLight\) \{ const L = o\.userData\.rwyGlow \? RWY\.glows : RWY\.meshes, k = L\.indexOf\(o\); if \(k >= 0\) L\.splice\(k, 1\); \}/.test(RW), 'one instanced fixture mesh and one glow layer a strip; a repainted strip takes both out of the drive'); }
  // G449: the premises LAMP POOL (G417's account, landed at last), the lit panes and the smoke by the day, the old emitters
  { const RP = src('viewer/render_premises.js'), RW = src('viewer/render_world.js'), PV = src('viewer/pattern_vis.js'), HGs = fs.readFileSync(path.join(__dirname, '_house_gen.js'), 'utf8');
    yes(/const LAMPS = \{ pool: \[\], pub: \[\], glass: new Map\(\), lens: new Set\(\), smoke: new Set\(\), glowKeys: new Set\(\), gain: 2/.test(RP) && /for \(let i = 0; i < LAMPS\.N; i\+\+\) \{ const l = new THREE\.PointLight/.test(RP) && /N: 8, reach: 500/.test(RP), 'a CONSTANT pool of eight point lights on the premises root, assigned within 500 m');
    // (G2955, 11 Oct, the long road's power line: a culled lamp chunk - POWERLINE.cull hides the street lamps' chunks - takes no
    // pool light; the row reads the filter with that clause since. HWCOV 2 Nov, rule (b): the behaviour changed on purpose)
    yes(/\(LAMPS\.frame\+\+ % 30\) === 0/.test(RP) && /\.filter\(q => q\[0\] < r2 && !\(q\[1\]\.chunk && !q\[1\]\.grp\.visible\)\)\.sort\(\(a, b\) => a\[0\] - b\[0\]\)\.slice\(0, LAMPS\.N\)/.test(RP) && /kLamp = 2\.2 \* 1\.1 \* LAMPS\.gain \/ Math\.max\(1, ex\)/.test(RP), 'the pool is re-assigned every 30 frames to the nearest published lamps; the level is the bench\'s night divided by the live exposure base');
    yes(/LAMPS\.pub\.push\(\{ grp, p: \[L\.x, L\.y, L\.z\], col: L\.col/.test(RP) && /LAMPS\.glass\.set\(F\.GLASS_U\.uLitK, F\.GLASS_U\.uLitK\.value\)/.test(RP) && /LAMPS\.smoke\.add\(F\.SMOKE_U\.uSmokeLit\)/.test(RP), 'every built thing publishes its lamps, its finish\'s lit panes and its smoke to the pool');
    yes(/\.declare\('lamps', 'the premises lamps', 'light'/.test(RW) && (/premisesR\.lamps\.update\(camera\.position, Math\.max\(0, Math\.min\(1, \(2 - day\.sunEl\) \/ 4\)\), ex2\)/.test(RW) || (/premisesR\.lamps\.update\(camera\.position, lampsOn\(day\), ex2\)/.test(RW) && /const lampsOn = day => Math\.max\(0, Math\.min\(1, \(2 - day\.sunEl\) \/ 4\)\);/.test(RW))) && /get premises\(\) \{ return premisesR; \}/.test(RW), 'declared on the world switchboard as lamps, driven each frame by the day (the runway lights\' fade), reachable for the F8 dial');
    yes(/uSmokeLit: \{ value: 1 \}/.test(HGs) && /\(0\.85 \+ 0\.25 \* n\) \* uSmokeLit/.test(HGs) && /kSmoke = Math\.pow\(0\.92 \/ Math\.max\(0\.92, ex\), 1\.35\)/.test(RP), 'the chimney smoke is a haze lit by the sky (an unlit column no more)');
    // (WS-138 step 3: the PAPI / VASI left pattern_vis for the runway kit - their lenses the runway lights' glow program, the
    //  colour the eye's angle, the level the night's law and never under a day level of their own, muted with the runway lights)
    yes(/toneMapped: false \}\);/.test(PV) && !/papiUpdate/.test(PV), 'the overlays keep their own colour through the exposure, and the PAPI is no overlay any more');
    yes(/KSTAT\.U\.lvl\.value = lit \? Math\.max\(on \* 1\.2 \* k, RWY_AID\.dayScreen \/ \(Math\.sqrt\(RWY_AID\.cd\) \/ 3 \* Math\.max\(ex, 1e-6\)\)\) : 0;/.test(RW) && /if \(rwyAid\.y > 0\.5\)/.test(RW) && /const lit = worldSwitch \? worldSwitch\.on\('runway'\) : true;/.test(RW), 'the PAPI\'s lenses take the runway lights\' level (and a day level), their colour the eye\'s angle, muted with the runway lights'); }
  // G456: the fixtures' own glow - the lit props' emissive by the day, every placement of a key together
  { const PJ = src('viewer/props.js'), RP = src('viewer/render_premises.js');
    yes(/function propSetGlowOf\(key, k\)/.test(PJ) && /if \(m\.userData\.emis0 == null\) m\.userData\.emis0 = m\.emissiveIntensity;/.test(PJ) && /for \(const l of propLevels\(key\)\) \{ PROP_GLOW\.set\(l\.key, k\);/.test(PJ) && /const glow = PROP_GLOW\.get\(key\);\r?\n  if \(glow != null\) glowMaterials\(mats, glow\);/.test(PJ) && /propLevels, propSetGlowOf(, propInstFull, propInstTouch)? \};/.test(PJ), 'props.js publishes propSetGlowOf: the author\'s intensity kept, the levels of detail with it, a prop built later takes the last k');
    yes(/if \(L\.prop\) LAMPS\.glowKeys\.add\(L\.prop\);/.test(RP) && /for \(const key of LAMPS\.glowKeys\) propSetGlowOf\(key, kFix\);/.test(RP) && /on \* Math\.pow\(0\.92 \/ Math\.max\(0\.92, ex\), 0\.9\)/.test(RP) && /for \(const key of LAMPS\.glowKeys\) propSetGlowOf\(key, 0\);/.test(RP), 'the pool drives the published fixtures\' glow by the day (the lenses\' law) and the mute takes it to nothing'); }
  yes(/rows\.slider\(\w+, 'upper deck ' \+ \(di \+ 1\)/.test(P) && /rows\.slider\(\w+, 'deck ' \+ \(di \+ 1\) \+ ' base'/.test(P), 'the WORLD editor carries the upper decks');  // G2760: any host argument
  yes(/slider\('upper deck ' \+ \(di \+ 1\)/.test(DP) && /slider\('erode'/.test(DP) && /select\('cover fit'/.test(DP), 'F8 carries the upper decks, erode and the cover fit');
  yes(fs.existsSync(path.join(__dirname, 'cloud_shot.js')), 'the rig that judges the sky (tools/cloud_shot.js) is there');
}

console.log('8. the drift is wrapped to the span before it is uploaded (G1050: the rims re-dealt every clock step)');
{ const cj = src('viewer/clouds.js');
  const m = /const wrapSpan = \(d, span\) => \(span > 0 && S\.driftWrap \? d - Math\.floor\(d \/ span\) \* span : d\);/.exec(cj);
  yes(!!m, 'clouds.js defines wrapSpan (drift mod span)');
  if (m) {
    const wrapSpan = new Function('S', 'return ' + m[0].replace('const wrapSpan = ', '').replace(/;$/, ''))({ driftWrap: 1 });
    const span = F.SPAN, f32 = new Float32Array(1);
    let worst = 0, inRange = true, whole = true;
    // a long day: secs to 3e7 (the clock carries (jdn % 97) days), winds -25..40 m/s x 1.5 (clouds.js: wind x 1.5)
    for (const secs of [0, 3.2e6 + 0.37, 8.4e6 + 0.61, 1e7 + 0.123, 3e7 + 0.9]) for (const w of [-25, -3, 0.5, 15, 40]) {
      const d = w * 1.5 * secs, u = wrapSpan(d, span);
      if (!(u >= 0 && u < span)) inRange = false;
      const k = (d - u) / span; if (Math.abs(k - Math.round(k)) > 1e-9) whole = false;
      f32[0] = u; worst = Math.max(worst, Math.abs(f32[0] - u));
    }
    yes(inRange, 'the uploaded drift is in [0, span) after a long day (secs 1e7, 3e7)');
    yes(whole, 'the wrap moves the drift by whole spans only (the field the GPU draws is unchanged)');
    yes(worst < 0.01, `the uploaded drift keeps under 1 cm of float32 (worst ${(worst * 1000).toFixed(2)} mm; unwrapped it was 1-16 m)`);
  }
  yes(/driftWrap: 1,/.test(cj), 'the wrap is ON by default (S.driftWrap 1; 0 = the old upload, an A/B dial)');
  yes(/DA\[o\] = wrapSpan\(drifts\[i\]\[0\], map\.span\); DA\[o \+ 1\] = wrapSpan\(drifts\[i\]\[1\], map\.span\);/.test(cj), 'the decks\' drift uniforms (uDriftA) are wrapped');
  yes(/cloudScalars\[0\] = wrapSpan\(drift\[0\], map\.span\); cloudScalars\[1\] = wrapSpan\(drift\[1\], map\.span\);/.test(cj), 'the shadow tile\'s drift (uCloudP) is wrapped');
  yes(/const per = q => map\.span \/ Math\.max\(1, Math\.round\(map\.span \/ q\)\);/.test(cj) && /map\.span \/ Math\.max\(1, Math\.round\(map\.span \/ S\.detailPeriod\)\)/.test(cj) && /fract\(tuv\.x\)/.test(cj),
    'the wrap\'s premise: the noise periods divide the span, the shadow tile wraps (fract)');
}

console.log('9. the composite never samples the depth it draws into (G1532: \'current\' drew no cloud from train 25 to 38)');
// The composite quad draws INSIDE the scene pass into the resolve target and reads the scene's depth. At zero samples (the AA
// row 'off', the laptop budget's MSAA cap 0, a software renderer) that depth texture IS the bound attachment: a feedback loop,
// GL_INVALID_OPERATION on every composite draw (the box: 1282 on 15/15), no cloud on screen while the pass reports itself live.
{ const cj = src('viewer/clouds.js');
  // 9a. the rule in the source: the march and the composite take depthFor(), which hands the attachment only when multisampled
  // (WS-224, 6 Dec: depthFor's answer is checked first - null when the copy could not run, and the clouds skip that frame)
  yes(/const dep = depthFor\(r, target\);[^\n]*\n\s*if \(!dep\) \{ if \(main\) \{ rpN = 0; hN = 0; \} return; \}[^\n]*\n\s*U\.uDepth\.value = dep;/.test(cj) && !/U\.uDepth\.value = target\.depthTexture/.test(cj), 'clouds.js: the clouds\' depth is depthFor(r, target) (a null one skips the frame), never the target\'s depth texture directly');
  yes(/function depthFor\(r, target\) \{\s*if \(target\.samples > 0 \|\| !S\.depthCopy\) return target\.depthTexture;/.test(cj) && /r\.copyTextureToTexture\(D, dcp\.depthTexture\)/.test(cj) && /driftWrap: 1, depthCopy: 1,/.test(cj),
    'depthFor: the attachment only when multisampled (the resolve is what is read - the MSAA path unchanged); at zero samples a blitted copy (S.depthCopy 1 by default; 0 = the old read, an A/B dial)');
  // 9b. the guard's own proof: the fake GL's feedback tracker on real three - a samples-0 target sampled by the quad drawn into it counts,
  // a multisampled one and a copy do not (FRAMECOST holds the same count at 0 over every census)
  { const vm = require('vm'), FG = require('./_fake_gl.js'), rec = FG.makeRecorder(), { gl, WebGL2RenderingContext, canvas } = FG.makeGL({ rec });
    const ctx = { console, performance, setTimeout, clearTimeout, WebGL2RenderingContext, navigator: { userAgent: 'node' } }; ctx.globalThis = ctx; ctx.window = ctx; ctx.self = ctx;
    vm.createContext(ctx); vm.runInContext(FG.THREE_SRC, ctx); const T = ctx.THREE; canvas.getContext = () => gl;
    const r = new T.WebGLRenderer({ context: gl, canvas, reversedDepthBuffer: true });
    const dtex = () => { const d = new T.DepthTexture(64, 64, T.FloatType); d.format = T.DepthStencilFormat; return d; };
    const mk = samples => { const rt = new T.WebGLRenderTarget(64, 64, { type: T.HalfFloatType, depthBuffer: true, stencilBuffer: true, depthTexture: dtex(), samples }); rt.resolveDepthBuffer = true; return rt; };
    const scene = new T.Scene(), cam = new T.PerspectiveCamera();
    const mat = new T.ShaderMaterial({ uniforms: { uDepth: { value: null } }, vertexShader: 'void main(){gl_Position=vec4(position,1.);}', fragmentShader: 'uniform sampler2D uDepth; void main(){gl_FragColor=texture2D(uDepth,vec2(.5));}' });
    const q = new T.Mesh(new T.PlaneGeometry(2, 2), mat); q.frustumCulled = false; scene.add(q);
    const n = {};
    for (const [tag, samples, copy] of [['own0', 0, false], ['own4', 4, false], ['copy0', 0, true]]) {
      const rt = mk(samples); let tex = rt.depthTexture;
      if (copy) { const c = new T.WebGLRenderTarget(64, 64, { format: T.RedFormat, depthBuffer: true, stencilBuffer: true, depthTexture: dtex() }); r.initRenderTarget(c);
        r.setRenderTarget(rt); r.render(scene, cam); r.copyTextureToTexture(rt.depthTexture, c.depthTexture); tex = c.depthTexture; }
      mat.uniforms.uDepth.value = tex; const f0 = rec.feedbacks;
      for (let i = 0; i < 3; i++) { r.setRenderTarget(rt); r.render(scene, cam); }
      n[tag] = rec.feedbacks - f0; }
    r.setRenderTarget(null);
    yes(n.own0 === 3 && n.own4 === 0 && n.copy0 === 0, 'the feedback tracker: own depth at 0 samples 3/3 draws, at 4 samples 0, a blitted copy 0 (' + JSON.stringify(n) + ')');
    // 9d. WS-224 (World, 6 Dec; * World · night sea on SwiftShader at ?gfx=gamer: "Invalid value used as weak map key" EVERY frame): three's
    // depth copy looks up the depth texture's link back to its target, set only when three attaches it. A target whose depth texture
    // was SWAPPED or DISPOSED after its framebuffer was made has no link, and initRenderTarget is then a no-op: the copy throws. Bound
    // once (setRenderTarget), three re-attaches it and the copy runs - the re-bind clouds.js's depthFor does when the link is missing.
    { const c = new T.WebGLRenderTarget(64, 64, { format: T.RedFormat, depthBuffer: true, stencilBuffer: true, depthTexture: dtex() }); r.initRenderTarget(c);
      const tryCopy = rt => { try { r.copyTextureToTexture(rt.depthTexture, c.depthTexture); return 'ok'; } catch (e) { return 'THROW ' + e.message; } };
      const rebind = rt => { if (r.properties.get(rt.depthTexture).__renderTarget !== rt) { const pr = r.getRenderTarget(); r.setRenderTarget(rt); r.setRenderTarget(pr); } };
      const res = {};
      for (const [tag, spoil] of [['swapped', rt => { rt.depthTexture = dtex(); }], ['disposed', rt => { rt.depthTexture.dispose(); }]]) {
        const rt = mk(0); r.setRenderTarget(rt); r.render(scene, cam); r.setRenderTarget(null); spoil(rt); r.initRenderTarget(rt);
        res[tag] = tryCopy(rt); rebind(rt); res[tag + '+bind'] = tryCopy(rt); }
      { const rt = mk(0); r.setRenderTarget(rt); r.render(scene, cam); r.setRenderTarget(null); res.healthy = tryCopy(rt);
        // the DESTINATION is looked up the same way: the copy's own depth texture disposed, the copy throws until the copy target is bound
        c.depthTexture.dispose(); r.initRenderTarget(c); res.destDisposed = tryCopy(rt); rebind(c); res['destDisposed+bind'] = tryCopy(rt); }
      yes(/^THROW .*weak map key/.test(res.swapped) && /^THROW .*weak map key/.test(res.disposed) && res['swapped+bind'] === 'ok' && res['disposed+bind'] === 'ok' && res.healthy === 'ok'
        && /^THROW .*weak map key/.test(res.destDisposed) && res['destDisposed+bind'] === 'ok',
        '9d WS-224: a swapped / disposed depth texture (the source\'s or the copy\'s) makes three\'s copy throw the weak-map key error; bound once it copies; a healthy target copies (' + JSON.stringify(res) + ')');
      r.setRenderTarget(null); } }
  // 9c. EVERY SHIPPED PRESET WITH CLOUDS DRAWS ITS CLOUDS: the page's census (FRAMECOST's, the probe tools/perf/probe_cloud_feedback.js) at
  // each preset whose clouds row is not 'off' - the layer live, the composite drawn, no feedback draw anywhere in the frames
  const gs = src('viewer/gfx_settings.js'), presets = [];
  { const block = /const PRESETS = \{([\s\S]*?)\n  \};/.exec(gs); const body = block ? block[1] : '';
    const re = /^\s{4}(\w+):\s+Object\.assign\(\{([^\n]*)/gm; let m;
    while ((m = re.exec(body))) { const c = /clouds: '(\w+)'/.exec(m[2]); if (c && c[1] !== 'off') presets.push(m[1]); } }
  yes(presets.length >= 2 && presets.includes('gamer'), 'the shipped presets with clouds on, read from gfx_settings.js: ' + presets.join(', '));
  if (process.env.CLOUD_CENSUS === '0') console.log('  skip the per-preset census (CLOUD_CENSUS=0)');
  else for (const pr of presets) {
    const t0 = Date.now(), cp = require('child_process').spawnSync(process.execPath, ['--max-old-space-size=4096', path.join(__dirname, '_framecost_check.js'), '--census', 'cub'],
      { cwd: path.join(__dirname, '..'), encoding: 'utf8', timeout: 600000, env: Object.assign({}, process.env, { PROBE_EXIT: '1', FRAMECOST_PROBE: path.join(__dirname, 'perf', 'probe_cloud_feedback.js'), FRAMECOST_GFX: JSON.stringify({ preset: pr }) }) });
    const line = ((cp.stderr || '') + (cp.stdout || '')).split('\n').find(l => l.startsWith('PROBE {'));
    let R = null; try { R = line && JSON.parse(line.slice(6)); } catch (e) {}
    const good = !!R && R.preset === pr && R.active === true && R.compositeDraws > 0 && R.feedbackAll === 0;
    yes(good, pr + ': the clouds live, the composite drawn, no feedback draw (samples ' + (R && R.samples) + ', composite ' + (R && R.compositeDraws) + ' draws, feedbacks ' + (R && R.feedbackAll) + ', ' + Math.round((Date.now() - t0) / 1000) + ' s)'
      + (good ? '' : ' - ' + (R ? JSON.stringify(R) : 'no PROBE line (exit ' + cp.status + ') ' + String(cp.stderr || '').slice(-300))));
  }
}

// 10. THE TEMPORAL PASS (LOOK-1 2a): static rules; the GPU half is tools/look1_temporal.js
{ const cs = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'clouds.js'), 'utf8'), ap = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'app.js'), 'utf8');
  const fn = (name) => { const i = cs.indexOf('function ' + name + '('); return i < 0 ? '' : cs.slice(i, cs.indexOf('\n  }\n', i)); };
  const res = fn('histResolve'), hf = cs.slice(cs.indexOf('const HIST_FRAG'), cs.indexOf('// THE DOME MARCH'));
  // (WS-224, 6 Dec: a third drop, the same rule - a zero-sample depth copy that could not run draws no clouds that frame: `if (!dep)`)
  yes((cs.match(/\bhN = 0;/g) || []).length === 3 && /hW = w; hH = h; hN = 0;/.test(cs) && /if \(main\) hN = 0; return;/.test(cs) && /if \(!dep\) \{ if \(main\) \{ rpN = 0; hN = 0; \} return; \}/.test(cs),
    'the history is dropped only on a new size and when the clouds were not drawn (no target, or WS-224\'s failed depth copy): never on a camera move');
  yes(/float w = k1 \/ max\(k0, 1e-3\) > 1\.15 \? max\(uTK\.y, 0\.5\) : uTK\.y;/.test(hf), 'the current frame\'s weight reads the depth step only, not the camera\'s motion');
  yes(/U\.uFrame\.value = \(S\.shimmer \|\| hist\)/.test(cs) && /const hist = !!main && !!S\.temporal;/.test(cs), 'the jitter moves per frame only when the history is on');
  yes(res.indexOf('r.render(fsScene, fsCam)') > 0 && res.indexOf('r.render(fsScene, fsCam)') < res.indexOf('uPrevVP.value.multiplyMatrices'), 'the reprojection reads the previous frame\'s matrix: it is written after the draw');
  yes(/CLOUDS\.draw\(r, cam, rt, true\)/.test(ap) && /opts\.clouds\(renderer, mc, MIR\.rt\)/.test(fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'water.js'), 'utf8')), 'only the main view takes the history: the mirror keeps its own march');
  const dg = cs.slice(cs.indexOf('const DENSITY_GLSL'), cs.indexOf('// ---- the march'));
  yes(!/\btexture\(uNoise|\btexture\(uDetail/.test(dg) && /textureLod\(uNoise/.test(dg) && /textureLod\(uDetail/.test(dg), 'the mipped noise is read at a named level (a ray has no derivatives)');
  yes(/noiseMips: 0,/.test(cs) && /bakeAt >= NB \+ 1 && S\.noiseMips\)/.test(cs) && /generateMipmaps: false/.test(cs), 'no level chain on the noise by default: generateMipmap on the 3D target froze the taxi 1-9 s (L32f)');
  yes(/histMat\]\.filter/.test(cs), 'the resolve is in the warm list');
  // WS-637 (A0 25 Dec): the march's async first link skips clouds only for the garage boot's FIRST link - never a later variant
  // (a flicker in flight), never for good (a way out), and ?cloudwarm=sync keeps the old synchronous warm
  const wa = fn('warmAsync'), dr = fn('draw');
  yes(/let marchReady = true, marchAsync = null, warmStarted = false, warmT0 = 0;/.test(cs) && (cs.match(/marchReady = false/g) || []).length === 1 && /if \(warmStarted\) return marchAsync;\s*warmStarted = true;/.test(wa)
    && /if \(marched \|\| !marchMat/.test(wa) && wa.indexOf('if (marched') < wa.indexOf('marchReady = false'),
    'WS-637: the march is skipped only while the garage boot\'s first link runs (marchReady starts true, is cleared once, never after a march was drawn)');
  yes(/if \(!marchReady\) \{ if \(perfNow0\(\) - warmT0 > WARM_MAX\) marchReady = true; else return; \}/.test(dr) && /return v > 0 \? v : 8000;/.test(cs)
    && /catch \(e\) \{ marchReady = true; marchAsync = null; return null; \}/.test(wa) && /\.then\(\(\) => \{ marchReady = true; \}, \(\) => \{ marchReady = true; \}\)/.test(wa),
    'WS-637: a way out - linked, failed or past WARM_MAX (8 s), the clouds draw (the old link at once): never a garage without clouds for good');
  yes(/get\('cloudwarm'\) !== 'sync'/.test(cs) && /if \(WARM_ASYNC\) \{ warmAsync\(r\); return 'async'; \}/.test(cs) && /window\.FLYDIY_CLOUD_WARM !== 'async'\) try \{ renderer\.getContext\(\)\.finish\(\); \}/.test(ap),
    'WS-637: ?cloudwarm=sync keeps the old synchronous warm draw and its finish');
}

console.log(`${checks} checks, ${fails} failed`);
console.log(`GATE CLOUD: ${fails ? 'FAIL (' + fails + ' of ' + checks + ')' : 'PASS'}`);
process.exit(fails ? 1 : 0);
