// dust.js — THE DUST (DIRT-DUST, 2026-11-09): what flies off a dry strip - the clouds a take-off, a landing, a taxi and
// a run-up raise, which hang, drift with the wind, grow and thin slowly, lit by the sun.
//
// The user (9 Nov): "when it's really dry, there are huge puffs of dirt clouds which are coming out at every take-off and
// landing ... they tend to stay a long time as well and to diffuse slowly." Design and research:
// D:/Dev/flydiy-notes/DIRT-DUST-DESIGN-2026-11-09.md.
//
// THREE PARTS, one file (the water's spray split the draw from app.js's emitters; here the emitters and the integration
// are pure JS with no THREE, so a node check runs them, and app.js only gathers the aeroplane's state once a frame):
//
//   THE SYSTEM   DUST.makeSystem(tier) -> sys: two pools - PUFFS (the cloud: a mass of fine dust whose sprite radius
//                grows by turbulent diffusion, r^2 = r0^2 + 8 (K_air t + K_jet tau_j (1 - e^-t/tau_j)), so a puff is a
//                Gaussian puff of sigma = r/2 and its optical depth at the centre is its mass over pi r^2: it GROWS AND
//                THINS on its own, as the user asked; its mass settles out - the coarse share in seconds, the fine share
//                in minutes; it drifts toward the wind at its height (a log profile from the 10 m wind) and sinks toward
//                a dome on the ground) and GRIT (the thrown clods and stones: ballistic, short, dark, motion-stretched)
//                and MUD (kind 2: wet clods and brown water off a puddle - grit's law, heavier, brown).
//                Old puffs MERGE (a grid by their size: two that overlap become one with their mass and their area) so a
//                300 m take-off roll is tens of puffs, not thousands; a full pool replaces its faintest.
//   THE SOURCES  DUST.sources(sys, st, env): the physics' own numbers, never authored triggers -
//                  WHEELS   a rolling tyre on a loose surface: the mass a second goes as V^1.5 (AP-42 13.2.2's unpaved-road
//                           factor is ~linear in speed per vehicle-km, i.e. ~V^2 a second at the wheel; 1.5 holds the low
//                           end visible), x the class's fines, x the dryness; braking doubles it; grit on gravel / sand;
//                  TOUCHDOWN the spin-up skid and the sink: a burst sized by the sink speed and the ground speed;
//                  PROP     the slipstream (out.wash, the solver's own far-wake increment) as a round jet down the thrust
//                           axis, its radius growing at 8 deg and its speed falling as 1/r, meeting the ground where its
//                           lower edge does: a wall jet that lifts dust where it is over the threshold (Bagnold's u*t,
//                           raised by the soil's water - Fecan 1999); the run-up blast is this at V = 0;
//                  VORTICES under 0.7 span: the tip vortices' image-doubled ground wind, Gamma = W / (rho V pi/4 b),
//                           u = 2 Gamma / (2 pi h), lifting a low sheet out under each tip;
//                  MUD      wet ground: no dust, clods off the tyres; a puddle (DIRT-STRIP's puddleAt): brown water.
//   THE DRAW     DUST.make(THREE, sys, opts) -> { mesh, sync(camera, light), dispose() }: ONE instanced quad batch (one
//                draw), every live particle written back-to-front each frame; the puff's sprite is a sphere's column torn
//                by a baked billow noise (one 128^2 texture made here, no file); lit as dust: an albedo per class, the
//                sun through Henyey-Greenstein (g 0.6: the backlit glow), self-shadowed by its own depth, the sky's
//                hemisphere and the sunlit ground's bounce; SOFT ON THE GROUND (each corner's height over the ground at
//                its centre, interpolated: the dome meets the strip with no seam, no depth texture read) and SOFT NEAR
//                THE EYE (a puff the camera is inside fades and its quad collapses: no fragments, no full-screen layers).
//                THE OVERDRAW BUDGET: the puffs' summed screen cover (in screens) is held under the tier's - the nearest
//                fade first (the far-to-near walk sets the near-fade distance, smoothed) - the phone's cost bounded by
//                construction.
//
// Loads in node (module.exports) for GATE DUST; window.DUST in the page.
'use strict';
(function () {
  // ---- THE CLASSES: the pavement's loose looks (the runway record's `look`); index into every per-class row ----------
  // fines: the share of the class's surface that is dust-sized (the AP-42 silt content's role, normalised to dirt);
  // loose: how much grit a tyre throws; ut: the dry threshold wall-wind speed near the surface (m/s, ~10x Bagnold's u*t);
  // col: the dust's albedo (linear) - INFERRED from soil reflectance tables (dry silt ~0.3-0.45, sand ~0.4-0.55)
  // SNOW-MUD (13 Nov; FX: futureDesigns/SNOW-MUD-FX-2026-11-13.md): the soft ground's classes - 'mud' (SURFACE 11, 12),
  // 'snow' packed (8), 'powder' (9), 'slush' (10). Their water is THEIRS, not the season's soil (`wet`, read in place of
  // env.wet). Their own laws, each absent on the dust's five (whose behaviour is the 9-12 Nov one, unchanged):
  //   lum   [min, max] the albedo's range (snow is 0.5-0.9, not a soil's 0.05-0.32)
  //   fall  [coarse share, its e-fold s, the fines' linger s]: snow FALLS OUT - grains of 40-400 um settle at 0.07-0.7 m/s
  //         (Stokes + drag), so the cloud hangs seconds to tens of seconds, not the dust's minutes (the scout, 1.2)
  //   g     the phase's asymmetry: ice crystals scatter forward hard (a backlit snow cloud glows) - 0.8 vs the dust's 0.6
  //   drift the SALTATION SKIN's rate (kind 3: white streaks along the wall jet, under 15 cm)
  //   rise  how much faster than dust the cloud grows UP (and how much taller it may stand, and rounder): a jet-lifted snow
  //         cloud billows 2-5 m (the brownout / whiteout analogy, the scout's 2.3); the dust's is a low layer
  //   plough the bow wave of a sinking tyre (kind 4 clumps; the sinkage is the solver's, st.wheels[k].sink)
  //   proj  a WET class's projection: mud and slush throw, they do not cloud (the four sources: projWheel / propJet)
  // ut: the wall-wind threshold (~10 x u*t): powder's u*t 0.07-0.25 m/s (Pomeroy & Gray 1990) -> 2; packed / wind-hardened
  // 0.25-1 -> 8 (it drifts, it hardly clouds); wet snow bonds (Li & Pomeroy: wet's threshold the higher; erosion 9 % wet)
  const CLASSES = ['dirt', 'sand', 'gravel', 'grass', 'paved', 'mud', 'snow', 'powder', 'slush'];
  const CLS = {
    dirt:   { fines: 1.0,  loose: 0.35, ut: 4.0, col: [0.42, 0.33, 0.24] },
    sand:   { fines: 0.45, loose: 1.0,  ut: 4.5, col: [0.56, 0.47, 0.34] },
    gravel: { fines: 0.35, loose: 0.8,  ut: 5.0, col: [0.40, 0.38, 0.35] },
    grass:  { fines: 0.18, loose: 0.1,  ut: 6.0, col: [0.44, 0.39, 0.29] },
    paved:  { fines: 0.03, loose: 0.0,  ut: 9.0, col: [0.40, 0.39, 0.37] },
    mud:    { fines: 0.0,  loose: 0.0,  ut: 9.0, col: [0.16, 0.12, 0.085], wet: 1,
              proj: { adh: 4, tread: 9, bow: 120, wash: 14, washK: 6, clod: 0.35, col: [0.105, 0.078, 0.052], splat: 1 } },
    snow:   { fines: 0.10, loose: 0.0,  ut: 8.0, col: [0.80, 0.82, 0.86], wet: 0, lum: [0.5, 0.9], fall: [0.6, 2.5, 8], g: 0.8, drift: 2.0, rise: 1.6 },
    powder: { fines: 0.45, loose: 0.0,  ut: 2.0, col: [0.86, 0.88, 0.92], wet: 0, lum: [0.5, 0.92], fall: [0.55, 3.0, 12], g: 0.8, drift: 3.0, plough: 1, rise: 2.4 },
    slush:  { fines: 0.0,  loose: 0.0,  ut: 9.0, col: [0.50, 0.53, 0.57], wet: 1, lum: [0.3, 0.7],
              proj: { adh: 2.5, tread: 10, bow: 160, wash: 12, washK: 9, clod: 0.25, col: [0.50, 0.53, 0.57], splat: 0.6 } },
  };
  const MUD_COL = [0.16, 0.12, 0.085];
  // THE GROUND'S OWN COLOUR (the user, 10 Nov, on the Cub at low sun on a dark dirt strip: "the color of the dirt cloud is not
  // well matched to the ground at all ... and maybe a lower cloud density as well"). The `col` rows above were a fixed tan
  // off reflectance tables, near twice the drawn strip's albedo: the page now hands the drawn surface's colour (PAVEMENT
  // .surfaceColor - the base set's graded mean, the look's tint) and the dust is that ground, a shade lighter (dry fines
  // scatter a little more than the bulk soil - LIFT, INFERRED), its brightness held to a soil's range. The rows stay the
  // fallback (node, a class with no drawn surface).
  const LOOK = {
    lift: 1.25,          // dust over its ground's albedo (INFERRED: a shade lighter, the same hue)
    lumMin: 0.05, lumMax: 0.32,   // the dust's luminance kept to a soil's (dark peat .. pale sand)
    dens: 0.45,          // the puff's drawn optical depth over the 9 Nov bench's (the user, 10 Nov: "a lower cloud density"; 11 Nov on V2:
                         // "a little too dense / not transparent enough": 0.6 -> 0.45)
    fwdMax: 1.8,         // the forward lobe's cap (was 4): a backlit puff glows, it no longer blows out to white at low sun
    ground: true,        // the ground's colour handed in (false: the class rows)
    splashRate: 160,     // (DIRT-STRIP 13 Nov) drops a second a wheel throws from a puddle at 6 m/s in 2 cm (x speed, x depth, by rate)
    // V2 (the user, 10 Nov: "more interesting patterns in this cloud ... vortices ... zones where they are more and less
    // dense ... here it's mostly a big blur ... the sprites ... really old school"). The industry's three answers, none
    // invented here (research: flydiy-notes/DIRT-DUST-V2-RESEARCH-2026-11-10.md):
    //   SIX-WAY LIT VOLUME SPRITES  (Unity's VFX Graph six-way smoke lighting; EmberGen / Houdini flipbooks): each puff
    //       draws a baked volume of billowing lobes, lit from six directions at bake time and blended by the sun's
    //       direction at run time - internal shadow, cauliflower edges, a silver rim when backlit; a flipbook of its life
    //       (young: dense lobes, old: torn wisps)
    //   CLOUD-SCALE SHADOW  (Frostbite / opacity-map practice, done per puff): each puff's sun and sky are dimmed by the
    //       optical depth of the other puffs between it and the light - dark cores, lit tops and edges
    //   EDDIES  (Ghost of Tsushima's curl noise on particles; Chen et al. 1999's turbulent wake stage): the puffs ride a
    //       divergence-free swirl field of the surface layer, so a trail breaks into lobes and gaps instead of a smooth tube
    v2: true,
    // THE DRAWN SIZES (GROUND-FX, the world editor's Ground FX section, the user 16 Nov via A0: "every new world setting
    // editable"): the grit and drift, and the clods, drops and clumps, drawn this many times their thrown size - the look
    // only (the throw, its flight and the deposit on the aeroplane keep the thrown size)
    gritSize: 1, clodSize: 1,
    // WS-246 THE THROWN MUD AND DIRT (the user, 7 Dec: "The dirt and mud particles keep looking like sparks, pretty bad ...
    // professional looking mud/dirt projections"; their golden-hour still: thin bright orange lines, some AHEAD of the
    // wheels). The cause: the grit wore the DUST's colour (the ground x 1.25, a light tan), lit orange by a low sun and
    // stretched up to 0.5 m, the streak CENTRED on the particle (half of it forward along its speed, so a young one poked
    // ahead of the tyre); the mud one colour with a sun glint on half the clods at any size. Done the way the trade does it
    // (notes: side-session-notes .../mudfx-ws246-research.md): LIT SPRITES OF CLOD AND SPATTER SHAPES FROM A NORMAL-MAPPED
    // ATLAS (debrisAtlas below, baked here: no file), no light baked in, each lump its own earth, a trailing blur.
    // The look only: the throw, its flight and the deposit on the aeroplane are untouched. Every value an F9 row (groundfx_look.js).
    mudWet: [0.062, 0.045, 0.031],   // wet mud (linear albedo): dark chocolate
    mudDry: [0.20, 0.152, 0.104],    // dry earth: the drier lumps and the dry strip's grit
    mudVar: 0.22,                    // brightness, lump to lump (+- half of it) - subtle (the user, 7 Dec eve: "subtle color variation")
    mudHue: 0.3,                     // hue spread: red-brown (clay) to grey-brown - a hint, not a palette
    mudGround: 0.3,                  // pulled toward the drawn ground's own colour
    glintPx: 7,                      // a wet sheen only on a wet clod wider than this many pixels (at 1080 rows); never a speck
    streakV: 7,                      // m/s: a lump streaks only past this speed (twice it: the full blur)
    streakMax: 3,                    // the streak at most this many times the lump's size
    shutter: 0.018,                  // s: the blur's exposure (a 60 Hz frame); the streak TRAILS the lump, never leads it
    fan: true,                       // the rooster tail: a spray sheet off each throwing tyre (one quad a wheel, the same draw)
    fanLen: 1, fanOpacity: 0.5, fanRise: 0.36,   // its length (x), its densest alpha, its rise (rad above the run)
    // WS-246 CHEAPER THAN BEFORE (the user, 8 Dec: "the new mud projections look good", ideally cheaper than the old ones):
    cullPx: 0.5,                     // a speck (grit, clod, drop, drift, clump) under this many pixels ACROSS (1080 rows) is not drawn: the
                                     // pixel floor held it at ~2 px with 6 % of a speck's ink or less (0: the floor draws them all, as before)
    fanPx: 12,                       // a rooster tail shorter than this many pixels on screen (1080 rows) fades out, and under half of it is not drawn
    splatDirt: 0.5,                  // a wet DIRT strip's clods leave splats too (x the mud's share); 0: only mud and slush
    dustSat: 1,                      // the dry dust's colour saturation about its own luminance (F9 only: 1 keeps it its ground's own hue, the user's 10 Nov ruling, GATE DUST 5b)
  };
  // ?dustlook=0: the 9 Nov look (the class rows, the full density, the 4x lobe) - the before/after's lever
  try { if (typeof location !== 'undefined' && /[?&]dustlook=0/.test(location.search || '')) { LOOK.dens = 1; LOOK.fwdMax = 4; LOOK.ground = false; LOOK.v2 = false; } } catch (e) {}
  // ?dustv2=0: the 10 Nov colour tune without V2 (the lit volume sprites, the cloud's shadow, the eddies)
  try { if (typeof location !== 'undefined' && /[?&]dustv2=0/.test(location.search || '')) LOOK.v2 = false; } catch (e) {}
  function albedoFrom(g, ci) {
    if (!g || g.length < 3) return null;
    const c = [g[0] * LOOK.lift, g[1] * LOOK.lift, g[2] * LOOK.lift], l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    if (!(l > 0)) return null;
    // WS-246: the dust a shade browner (its saturation about its own luminance: the brightness kept; snow's classes as they were)
    const sat = LOOK.dustSat != null && !(ci != null && CLS[CLASSES[ci]] && CLS[CLASSES[ci]].lum) ? LOOK.dustSat : 1;
    if (sat !== 1) for (let k = 0; k < 3; k++) c[k] = Math.max(0.15 * c[k], l + (c[k] - l) * sat);
    const R = ci != null && CLS[CLASSES[ci]] && CLS[CLASSES[ci]].lum, lo = R ? R[0] : LOOK.lumMin, hi = R ? R[1] : LOOK.lumMax;   // (SNOW-MUD: a class's own range)
    const k = l < lo ? lo / l : l > hi ? hi / l : 1;
    return [c[0] * k, c[1] * k, c[2] * k];
  }
  // ---- THE TIERS: the pools and the overdraw budget (screens of puff cover), the longest life -------------------------
  // phone = the laptop preset's (the S20 loads it), potato beside it; the cover numbers are the frame's fill budget for
  // the dust, from the research's mobile overdraw figures (design doc section 4) - to be measured, the doc names it
  const TIERS = {
    // mergeMax (m): no merge makes a puff wider than this - a take-off's trail stays a trail (a chain of puffs), not a
    // few discs 180 m across; the phone's smaller pool takes wider ones
    // fan (WS-246): the rooster tails drawn, one a wheel (the phone's few: none)
    // splat (SNOW-MUD): the landed mud's ring - the aftermath (a full ring re-uses its oldest, already fading)
    // few (WS-091, MOBILE-LOOP 2): the phone PROFILE's (profile.js fx 'few' - the user: "Remove or substantially reduce
    // unnecessary particle effects on phones"): a few puffs that merge wider, shorter lives, the grit and the mud ring cut
    few:    { puffs: 24,  grit: 48,  cover: 0.6, life: 45,  merge: 1.0, mergeMax: 40, splat: 16, fan: 0 },
    phone:  { puffs: 64,  grit: 160, cover: 1.5, life: 75,  merge: 1.0, mergeMax: 30, splat: 40, fan: 4 },
    potato: { puffs: 80,  grit: 240, cover: 2.0, life: 80,  merge: 1.0, mergeMax: 28, splat: 60, fan: 4 },
    retro:  { puffs: 160, grit: 400, cover: 3.5, life: 90,  merge: 0.9, mergeMax: 24, splat: 120, fan: 6 },
    gamer:  { puffs: 256, grit: 700, cover: 6.0, life: 120, merge: 0.8, mergeMax: 20, splat: 200, fan: 6 },
  };
  const TIER_OF = { laptop: 'phone', potato: 'potato', retro: 'retro', current: 'retro', gamer: 'gamer', ultra: 'gamer' };
  // ---- THE LAWS (named constants; the design doc's section 3 carries their sources) -----------------------------------
  const L = {
    kAir: 0.28, kAirWind: 0.08,      // m^2/s: the near-surface eddy diffusivity, + per m/s of the 10 m wind (a puff r = 2 sigma ~5 m at 10 s, ~14 m at 60 s: Taylor 1921 with sigma_v ~0.5 m/s near the ground)
    // FLAT, NOT ROUND (the user, 9 Nov: "clouds should persist longer ... they instantly disappear"): a dust cloud is a
    // low layer - it spreads sideways with the surface wind's eddies and hardly grows upward (the near-ground eddies are
    // small, the air above is stable at dawn and dusk): the puff is an ellipsoid, its height rv growing by kz and capped at
    // rvMax (+ rvWind a m/s of wind, the mixing's depth), its width r by kAir. Its optical depth seen from the side is
    // m / (pi r rv), so a cloud that spreads only sideways thins as 1/r, not 1/r^2 - it HANGS, as the footage does
    kz: 0.05, kzWind: 0.02, rvMax: 4.5, rvWind: 0.5, rvCap: 9,   // (rvMax: the bench's height slider)
    jetTau: 2.0,                     // s: a source's own turbulence decays over this
    coarse: 0.35, tauCoarse: 6.0,    // the mass's coarse share: 35 % settles in ~6 s (the bench, 9 Nov: 55 % / 4 s read as gone)
    linger: 30,                      // s: the fine share's e-fold - how long a cloud hangs (the user, 9 Nov: 240 s "too long"; the bench's slider);
                                     // no puff outlives 2.5 x linger (nor the tier's life)
    aspect: 2.0,                     // a puff at most this many times wider than tall (the user, 9 Nov: 5:1 "stretched ... looks odd"; the bench's slider)
    domeK: 0.32,                     // the puff's centre settles at ground + domeK r (a dome: the lower part under the ground, faded)
    puffDrag: 0.55,                  // /s: a puff relaxes to the air's velocity
    gritDrag: 0.15, mudDrag: 0.05,
    // SNOW-MUD: the new kinds' laws. DRIFT (3) a saltating streak: 0.3-0.7 s, drag-held near the ground; CLUMP (4) a snow
    // lump off a plough (ballistic); DROP (5) a mud / slush drop, 1-5 mm (its terminal speed 6-8 m/s: a little drag); SPLAT
    // the landed mud: splatLife s, its wet gloss gone by splatDry of it, eroded away over the last half
    driftDrag: 2.5, dropDrag: 0.35, clumpDrag: 0.12, splatLife: 22, splatDry: 0.4, splatMax: 0.18, projMax: 220, projUp: 5, treadCone: 0.58, projHeavy: 0.7,   // (GROUND-FX: a heavy throw's rise cap x (1 + 0.7): 8.5 m/s, ~3.7 m - the stab and the fin)
    slipK: 1.0,                      // GROUND-FX: the prop's slipstream as the air the thrown kinds and the puffs ride (the user: "also of the engine")
    // THE SPLASH BUDGET (GROUND-FX 16 Nov, A0's review of DIRT-STRIP's 160 drops/s): the grit ring overwrites its next slot, live
    // or not - every puddle splash of every wheel shares splashShare x the ring a second (phone 64, potato 96, retro 160, gamer
    // 280 /s), so the splashes alone never wrap it in under 1 / splashShare = 2.5 s: no flying grit or clod (life <= 1.8 s) evicted
    splashShare: 0.4,
    fanRate: 140,                    // WS-246: a tread throwing this many a second draws its fan full (a take-off's roll on soft mud ~160)
    z0: 0.03,                        // m: the strip's roughness length for the log wind
    // the wheels
    wheelK: 0.075, wheelV0: 2.0,     // optical m^2 a second per (m/s over V0)^2 at fines 1, dry (AP-42: per metre ~linear in speed, so ~V^2 a second;
                                     // the user, 9 Nov: "taxi should emit less dirt" - 6 m/s is a twelfth of the 20 m/s roll's)
    brakeK: 1.0,                     // + this x brake x the rolling rate
    spacing: 0.8, spacingV: 0.06, topUpAge: 0.3,   // (the user, 11 Nov on V2: "too few emitted puffs": half the 9 Nov spacing)   // a source tops its current puff up until it moved max(spacing, spacingV x its speed) or it is this old
    gritRate: 9,                     // grit a second per m/s at loose 1, dry (gravel and sand's rooster tail)
    // touchdown
    tdMin: 0.25, tdK: 0.6,           // m/s of sink to count; optical m^2 per (m/s sink x m/s ground speed) (the user, 9 Nov: the first touch "a tad too much": 3 -> 0.6)
    // the prop
    jetHalf: 8 * Math.PI / 180, propK: 1.2,   // (the bench, 9 Nov: x6, then the user's "better at 50 %": x3 the first cut)
    jetUt: 1.5,                      // the wall jet's threshold over the class's: the jet's centreline speed overstates the wind at the grains
                                     // (u* ~0.06 u); at taxi power (~9 m/s at the ground) next to nothing, a run-up (~22) a cloud
    // vortices
    vortK: 0.5,
    // fade
    tauMin: 0.003,
    // V2 EDDIES: the surface layer's large eddies as a curl-noise swirl (divergence-free: the cloud does not collapse or
    // explode, it folds) - u_e near sigma_v (~0.5 m/s in light wind, + a share of the wind), scale ~ the puffs' (15-25 m),
    // turning over in ~eddyT s; a little vertical (lumps that lift and sink). INFERRED from Taylor's sigma_v and the
    // footage's lobes; the bench's slider
    eddyU: 0.6, eddyUWind: 0.12, eddyL: 18, eddyT: 9, eddyW: 0.25,
  };
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  let rnd = Math.random;
  // GROUND-FX: the weight the next emitted grit carries (a source whose throw the pool budget clips sets it to wanted / drawn,
  // so the deposit on the aeroplane is the real throw's, however few are drawn); 1 otherwise
  let wEmit = 1;   // (GROUND-FX: DUST.random(fn) seeds it for a node run - GATE MUDDEPOSIT's determinism; the page never sets it)

  // ================================================================================================================
  // THE SYSTEM
  // ================================================================================================================
  function makeSystem(tierName) {
    const T = TIERS[tierName] || TIERS[TIER_OF[tierName]] || TIERS.gamer;
    const NP = T.puffs, NG = T.grit;
    const sys = {
      tier: T, tierName: TIERS[tierName] ? tierName : (TIER_OF[tierName] || 'gamer'), t: 0,
      // puffs: position, velocity, birth radius, mass at birth (optical m^2), age, jet turbulence, class, seed, gen
      P: { p: new Float32Array(NP * 3), v: new Float32Array(NP * 3), r0: new Float32Array(NP), m0: new Float32Array(NP),
           age: new Float32Array(NP).fill(-1), kj: new Float32Array(NP), cls: new Uint8Array(NP), seed: new Float32Array(NP),
           gen: new Uint32Array(NP), gy: new Float32Array(NP), r: new Float32Array(NP), tau: new Float32Array(NP), rv0: new Float32Array(NP), rv: new Float32Array(NP),
           into: new Int32Array(NP).fill(-1), intoGen: new Uint32Array(NP), mt: new Float32Array(NP), mI: new Float32Array(NP), aI: new Float32Array(NP), vI: new Float32Array(NP), n: NP, live: 0 },
      // grit + mud: position, velocity, size, age, life, kind (0 grit, 2 mud), class
      G: { p: new Float32Array(NG * 3), v: new Float32Array(NG * 3), s: new Float32Array(NG), age: new Float32Array(NG).fill(9), life: new Float32Array(NG).fill(1),
           kind: new Uint8Array(NG), cls: new Uint8Array(NG), seed: new Float32Array(NG), w: new Float32Array(NG).fill(1), next: 0, n: NG, live: 0 },   // (GROUND-FX: w, the real throw a drawn one stands for - the deposit's weight)
      // SNOW-MUD: the splats - a landed clod or drop lying on the ground (position, size, age, class, seed, the landing's
      // speed for its fingers), a ring of T.splat
      S: { p: new Float32Array((T.splat || 0) * 3), s: new Float32Array(T.splat || 0), age: new Float32Array(T.splat || 0).fill(1e9), cls: new Uint8Array(T.splat || 0),
           seed: new Float32Array(T.splat || 0), sp: new Float32Array(T.splat || 0), next: 0, n: T.splat || 0, live: 0 },
      // WS-246: THE FANS - each wheel's rooster tail as drawn (the draw's state only: what the wheel throws stays in G): the
      // contact, the run's unit direction, the speed, the tyre's radius, the class, the throw's strength aimed at (tgt) and drawn (I)
      FN: { p: new Float32Array((T.fan || 0) * 3), u: new Float32Array((T.fan || 0) * 3), V: new Float32Array(T.fan || 0), R: new Float32Array(T.fan || 0),
            cls: new Uint8Array(T.fan || 0), tgt: new Float32Array(T.fan || 0), I: new Float32Array(T.fan || 0), n: T.fan || 0 },
      src: new Map(),      // a source's current puff: key -> { i, gen }
      genN: 1,
      wasOn: [], stats: { emitted: 0, merged: 0, absorbed: 0, refused: 0 }, splashK: 1, splashDem: 0, splashRoom: 0, kAir: L.kAir, kz: L.kz, rvTop: L.rvMax,
    };
    return sys;
  }
  // a free puff slot (a dead one), or -1: the pool is full
  function puffSlot(sys) {
    const P = sys.P;
    for (let i = 0; i < P.n; i++) if (P.age[i] < 0) return i;
    return -1;
  }
  // A FULL POOL TOPS UP, IT NEVER DELETES (the user, 9 Nov: "some [plumes] are coming and vanishing ... especially for the
  // heavy phases"): the new mass goes into the nearest live puff (widened by the newcomer's area) - no puff is taken away
  function absorb(sys, x, y, z, r0, m) {
    const P = sys.P;
    let best = -1, bd = Infinity;
    for (let i = 0; i < P.n; i++) { if (P.age[i] < 0 || P.into[i] >= 0) continue; const dx = P.p[i * 3] - x, dz = P.p[i * 3 + 2] - z, d = dx * dx + dz * dz; if (d < bd) { bd = d; best = i; } }
    if (best < 0) return -1;
    P.m0[best] += m / decay(P.age[best], P.cls[best]); P.r0[best] = Math.sqrt(P.r0[best] * P.r0[best] + 0.5 * r0 * r0);
    sys.stats.absorbed++;
    return best;
  }
  // emitPuff(sys, x, y, z, vx, vy, vz, r0, m, kj, cls) -> slot
  function emitPuff(sys, x, y, z, vx, vy, vz, r0, m, kj, cls) {
    const P = sys.P, i = puffSlot(sys);
    if (i < 0) return absorb(sys, x, y, z, r0, m);
    P.p[i * 3] = x; P.p[i * 3 + 1] = y; P.p[i * 3 + 2] = z; P.v[i * 3] = vx; P.v[i * 3 + 1] = vy; P.v[i * 3 + 2] = vz;
    P.r0[i] = r0; P.m0[i] = m; P.age[i] = 0; P.kj[i] = kj; P.cls[i] = cls; P.seed[i] = rnd(); P.gen[i] = sys.genN++;
    P.r[i] = r0; P.rv0[i] = r0; P.rv[i] = r0; P.tau[i] = m / (Math.PI * r0 * r0); P.gy[i] = y; P.into[i] = -1;
    sys.stats.emitted++;
    return i;
  }
  // a source's puff, topped up while it is young and near, else a new one (the source's handle follows it)
  function sourcePuff(sys, key, x, y, z, vx, vy, vz, r0, dm, kj, cls) {
    const P = sys.P, h = sys.src.get(key);
    if (h && P.gen[h.i] === h.gen && P.age[h.i] >= 0 && P.age[h.i] < L.topUpAge && P.cls[h.i] === cls && P.into[h.i] < 0) {
      const i = h.i, dx = P.p[i * 3] - x, dz = P.p[i * 3 + 2] - z;
      const sp = Math.max(L.spacing, L.spacingV * Math.hypot(vx, vz) / 0.3);   // (vx, vz: the puff's launch, 0.3 of the source's speed)
      if (dx * dx + dz * dz < sp * sp) {
        // mass in at the source's point: the centre moves toward it by the mass share, the velocity mixes
        const m = curMass(P, i), w = dm / Math.max(1e-6, m + dm);
        P.p[i * 3] += (x - P.p[i * 3]) * w; P.p[i * 3 + 2] += (z - P.p[i * 3 + 2]) * w; P.p[i * 3 + 1] += (y - P.p[i * 3 + 1]) * w;
        P.v[i * 3] += (vx - P.v[i * 3]) * w; P.v[i * 3 + 1] += (vy - P.v[i * 3 + 1]) * w; P.v[i * 3 + 2] += (vz - P.v[i * 3 + 2]) * w;
        P.m0[i] += dm / decay(P.age[i], P.cls[i]); P.kj[i] = Math.max(P.kj[i], kj);
        return i;
      }
    }
    const i = emitPuff(sys, x, y, z, vx, vy, vz, r0, dm, kj, cls);
    if (i < 0) return i;
    if (h) { h.i = i; h.gen = P.gen[i]; } else sys.src.set(key, { i, gen: P.gen[i] });
    return i;
  }
  // the mass left at age t (a class with its own `fall` - snow - settles by it; the dust's by L's, the bench's sliders)
  const decay = (t, c) => { const F = c !== undefined && CLS[CLASSES[c]] ? CLS[CLASSES[c]].fall : null;   // (read live: the bench's and the gate's)
    return F ? F[0] * Math.exp(-t / F[1]) + (1 - F[0]) * Math.exp(-t / F[2]) : L.coarse * Math.exp(-t / L.tauCoarse) + (1 - L.coarse) * Math.exp(-t / L.linger); };
  const lingerOf = c => (CLS[CLASSES[c]] && CLS[CLASSES[c]].fall ? CLS[CLASSES[c]].fall[2] : L.linger);
  const curMass = (P, i) => P.m0[i] * decay(P.age[i], P.cls[i]);
  const EVICT_LOOK = 8;
  function emitGrit(sys, kind, x, y, z, vx, vy, vz, s, cls) {
    // (GROUND-FX 16 Nov) a live one is never overwritten: the next dead slot within EVICT_LOOK of the ring's head takes it,
    // none - the new one is refused (a full ring takes no more, as the splats': nothing in flight pops); GATE DUST 4b
    const G = sys.G; let q = G.next, k = 0;
    while (G.age[q] < G.life[q] && ++k < EVICT_LOOK) q = (q + 1) % G.n;
    if (G.age[q] < G.life[q]) { sys.stats.refused++; return; }
    G.next = (q + 1) % G.n;
    G.p[q * 3] = x; G.p[q * 3 + 1] = y; G.p[q * 3 + 2] = z; G.v[q * 3] = vx; G.v[q * 3 + 1] = vy; G.v[q * 3 + 2] = vz;
    G.w[q] = wEmit; G.s[q] = s; G.age[q] = 0; G.life[q] = kind === 2 ? 1.6 : kind < 2 ? 1.2 : kind === 3 ? 0.35 + 0.35 * rnd() : kind === 4 ? 1.8 : 1.5; G.kind[q] = kind; G.cls[q] = cls; G.seed[q] = rnd();   // (SNOW-MUD: 3 drift, 4 clump, 5 drop)
  }
  // SNOW-MUD: a landed clod or drop becomes a SPLAT, flat on the ground: its size the drop's spread by its landing speed
  // (a faster hit spreads wider - capped), the ring's oldest re-used
  function splatAt(sys, x, y, z, s, sp, cls) {
    const S = sys.S, q = S.next;
    if (S.age[q] < 0.6 * L.splatLife) return;                     // a full ring of fresh splats takes no more (an old one never pops)
    S.next = (S.next + 1) % S.n;
    S.p[q * 3] = x; S.p[q * 3 + 1] = y; S.p[q * 3 + 2] = z;
    S.s[q] = Math.min(L.splatMax, 0.035 + s * 2.5 + 0.006 * sp); S.age[q] = 0;   // (5-18 cm: a clod's blot, wider for a faster hit)
    // (WS-246: these three sat inside the comment above since 13 Nov - every splat had seed 0, one shape and one turn, and no
    // fingers. The seed is a hash of where it landed, not rnd(): the throw's random sequence, and so the deposit, unchanged)
    S.cls[q] = cls; S.sp[q] = sp; S.seed[q] = hsh3(Math.floor(x * 97), Math.floor(z * 97), q);
  }
  // the wind at height y over the ground: the 10 m wind on a log profile
  const LOG10 = Math.log(10 / L.z0);
  function windAt(env, hAgl, out) {
    const w = env.wind ? env.wind() : null;
    const k = Math.log(Math.max(L.z0 * 1.5, hAgl) / L.z0) / LOG10;
    out[0] = w ? w[0] * k : 0; out[1] = w ? w[1] * k : 0; out[2] = w ? (w[2] != null ? w[2] : Math.hypot(w[0], w[1])) : 0;
    return out;
  }
  // ---- V2: the eddies - curl of a smooth scalar field psi(x, z, t) (3-D value noise: x, z in eddyL, t in eddyT) -------
  const hsh3 = (x, y, z) => { let h = (x * 374761393 + y * 668265263 + z * 1440662683) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function vn3(x, y, z) {
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), sz = fz * fz * (3 - 2 * fz);
    const l = (a, b, t) => a + (b - a) * t;
    return l(l(l(hsh3(ix, iy, iz), hsh3(ix + 1, iy, iz), sx), l(hsh3(ix, iy + 1, iz), hsh3(ix + 1, iy + 1, iz), sx), sy),
             l(l(hsh3(ix, iy, iz + 1), hsh3(ix + 1, iy, iz + 1), sx), l(hsh3(ix, iy + 1, iz + 1), hsh3(ix + 1, iy + 1, iz + 1), sx), sy), sz);
  }
  const psi = (x, z, t) => vn3(x, z, t) + 0.5 * vn3(x * 2.03 + 17.1, z * 2.03 - 5.3, t * 1.7 + 3.1);
  const EDDY = [0, 0, 0];
  function eddyAt(x, z, t, U, out) {
    const k = 1 / L.eddyL, e = 0.35, X = x * k, Z = z * k, T = t / L.eddyT;
    const dpx = (psi(X + e, Z, T) - psi(X - e, Z, T)) / (2 * e), dpz = (psi(X, Z + e, T) - psi(X, Z - e, T)) / (2 * e);
    // u = (d psi / dz, -d psi / dx): divergence-free in the plane; the vertical a separate slow field
    out[0] = dpz * U; out[1] = -dpx * U; out[2] = (vn3(X * 1.3 + 41, Z * 1.3, T * 0.8) - 0.5) * 2 * L.eddyW * U;
    return out;
  }
  // ---- step(sys, dt, env): integrate both pools, merge the old puffs ---------------------------------------------
  const WV = [0, 0, 0];
  const MERGE = new Map();
  // GROUND-FX: THE SLIPSTREAM as air (the user, 15 Nov: the dirt goes back "also of the engine, because the engine itself is
  // making a lot of this dirt"): the round jet propJet already draws - aft of the disc, radius R + s tan(8 deg), speed wash R / r
  // (its momentum held) - as the AIR's velocity in the ground's frame, so a clod, a drop, a puff in it is carried aft over the
  // belly to the tail; out to 40 m, soft-edged. Out: SL [x, y, z]; returns 0 outside every jet
  const SL = [0, 0, 0];
  function slipAt(props, x, y, z) {
    SL[0] = SL[1] = SL[2] = 0;
    if (!props || !props.length || !(L.slipK > 0)) return 0;
    let any = 0;
    const tn = Math.tan(L.jetHalf);
    for (let k = 0; k < props.length; k++) {
      const pr = props[k], wash = pr.wash || 0;
      if (wash < 1) continue;
      const ax = -pr.ax, ay = -pr.ay, az = -pr.az, dx = x - pr.x, dy = y - pr.y, dz = z - pr.z;
      const s = dx * ax + dy * ay + dz * az;
      if (s < 0 || s > 40) continue;
      const rx = dx - ax * s, ry = dy - ay * s, rz = dz - az * s, r2 = rx * rx + ry * ry + rz * rz, R = pr.R || 0.9, rS = R + s * tn;
      if (r2 > rS * rS) continue;
      const u = wash * R / rS * 0.85 * L.slipK * (1 - smooth(0.7 * rS, rS, Math.sqrt(r2)));
      SL[0] += ax * u; SL[1] += ay * u; SL[2] += az * u; any = 1;
    }
    return any;
  }
  function step(sys, dt, env) {
    if (!(dt > 0)) return;
    sys.t += dt;
    const P = sys.P, T = sys.tier, gH = env.groundH;
    const w10 = env.wind ? env.wind() : null, spd10 = w10 ? (w10[2] != null ? w10[2] : Math.hypot(w10[0], w10[1])) : 0;
    const kAir = sys.kAir = L.kAir + L.kAirWind * spd10, kz = sys.kz = L.kz + L.kzWind * spd10;
    const rvTop = sys.rvTop = Math.min(L.rvCap, L.rvMax + L.rvWind * spd10);
    let live = 0;
    for (let i = 0; i < P.n; i++) {
      if (P.age[i] < 0) continue;
      const a = P.age[i] += dt;
      if (P.into[i] >= 0) handOver(sys, i, dt);
      if (P.age[i] < 0) continue;
      const jt = P.kj[i] * L.jetTau * (1 - Math.exp(-a / L.jetTau));
      const rR = Math.sqrt(P.r0[i] * P.r0[i] + 8 * (kAir * a + jt));
      const ris = CLS[CLASSES[P.cls[i]]].rise || 1;                 // (SNOW-MUD: snow billows up; the dust's 1 is its line exactly)
      const rv = P.rv[i] = Math.min(rR, ris === 1 ? rvTop : Math.min(L.rvCap * 1.3, rvTop * Math.sqrt(ris)), Math.sqrt(P.rv0[i] * P.rv0[i] + 8 * (kz * ris * a + 0.35 * jt * ris)));
      const r = P.r[i] = Math.min(rR, (ris === 1 ? L.aspect : L.aspect / Math.sqrt(ris)) * rv);
      const tau = P.tau[i] = curMass(P, i) / (Math.PI * r * rv) * lifeFade(a, Math.min(T.life, 2.5 * lingerOf(P.cls[i])));
      if (tau < L.tauMin && a > 1) { if (P.into[i] >= 0) { P.into[i] = -1; sys.stats.merged++; } P.age[i] = -1; continue; }
      live++;
      const x = P.p[i * 3], z = P.p[i * 3 + 2];
      const g = gH ? gH(x, z) : 0;
      P.gy[i] = g;
      const hc = Math.max(0.2, P.p[i * 3 + 1] - g);
      windAt(env, hc, WV);
      const dr = Math.min(1, L.puffDrag * dt);
      // V2: the eddies (a young puff still rides its source's jet: the swirl comes in over the jet's decay)
      let ex = 0, ez = 0, ey = 0;
      if (LOOK.v2 && L.eddyU > 0) { eddyAt(x, z, sys.t, (L.eddyU + L.eddyUWind * spd10) * (1 - Math.exp(-a / L.jetTau)), EDDY); ex = EDDY[0]; ez = EDDY[1]; ey = EDDY[2]; }
      const sl = sys.props ? slipAt(sys.props, x, P.p[i * 3 + 1], z) : 0;   // (GROUND-FX: the prop's blast blows the cloud aft)
      P.v[i * 3] += (WV[0] + ex + (sl ? SL[0] : 0) - P.v[i * 3]) * dr;
      P.v[i * 3 + 2] += (WV[1] + ez + (sl ? SL[2] : 0) - P.v[i * 3 + 2]) * dr;
      // the vertical: its own momentum dies, and the centre settles toward the dome's (ground + domeK rv)
      const yT = g + L.domeK * rv;
      P.v[i * 3 + 1] += (-(P.p[i * 3 + 1] - yT) * 0.4 + ey - P.v[i * 3 + 1]) * dr;
      P.p[i * 3] += P.v[i * 3] * dt; P.p[i * 3 + 1] += P.v[i * 3 + 1] * dt; P.p[i * 3 + 2] += P.v[i * 3 + 2] * dt;
      if (P.p[i * 3 + 1] < g) P.p[i * 3 + 1] = g;
    }
    P.live = live;
    mergeOld(sys);
    // grit and mud: ballistic with a little drag, dead on the ground
    const G = sys.G;
    let gl = 0;
    for (let q = 0; q < G.n; q++) {
      if (G.age[q] >= G.life[q]) continue;
      G.age[q] += dt;
      const kd = G.kind[q];
      const dr = 1 - (kd === 2 ? L.mudDrag : kd === 0 ? L.gritDrag : kd === 5 ? L.dropDrag : kd === 3 ? L.driftDrag : L.clumpDrag) * dt;
      // GROUND-FX: the drag relaxes toward the AIR - still, or the prop's slipstream (a drop over the belly is blown aft)
      if (sys.props && slipAt(sys.props, G.p[q * 3], G.p[q * 3 + 1], G.p[q * 3 + 2])) {
        G.v[q * 3] = SL[0] + (G.v[q * 3] - SL[0]) * dr; G.v[q * 3 + 2] = SL[2] + (G.v[q * 3 + 2] - SL[2]) * dr; G.v[q * 3 + 1] = SL[1] + (G.v[q * 3 + 1] - SL[1]) * dr - 9.81 * dt;
      } else { G.v[q * 3] *= dr; G.v[q * 3 + 2] *= dr; G.v[q * 3 + 1] = G.v[q * 3 + 1] * dr - 9.81 * dt; }
      G.p[q * 3] += G.v[q * 3] * dt; G.p[q * 3 + 1] += G.v[q * 3 + 1] * dt; G.p[q * 3 + 2] += G.v[q * 3 + 2] * dt;
      if (G.age[q] > 0.05 && G.v[q * 3 + 1] < 0) {
        const gy = gH ? gH(G.p[q * 3], G.p[q * 3 + 2]) : 0;
        if (G.p[q * 3 + 1] < gy) {
          // SNOW-MUD: a wet class's clod or drop LANDS AND STAYS (the scout's pitfall 9: mud with no aftermath)
          const PJ = (kd === 2 || kd === 5) ? CLS[CLASSES[G.cls[q]]].proj : null;
          if (PJ && sys.S.n && rnd() < PJ.splat * (kd === 2 ? 0.5 : 0.15)) splatAt(sys, G.p[q * 3], gy, G.p[q * 3 + 2], G.s[q], Math.hypot(G.v[q * 3], G.v[q * 3 + 1], G.v[q * 3 + 2]), G.cls[q]);
          // WS-246: a wet DIRT strip's clod (kind 2 off a dry class) lands too ("clods that land leave a splat"): its chance read off
          // its own seed, not rnd() - the sequence the throw and the deposit draw from is the same with or without it
          else if (!PJ && kd === 2 && sys.S.n && LOOK.splatDirt > 0 && (G.seed[q] * 7.31) % 1 < 0.5 * LOOK.splatDirt) splatAt(sys, G.p[q * 3], gy, G.p[q * 3 + 2], G.s[q], Math.hypot(G.v[q * 3], G.v[q * 3 + 1], G.v[q * 3 + 2]), G.cls[q]);
          G.age[q] = G.life[q]; continue;
        }
      }
      gl++;
    }
    G.live = gl;
    // the splats: they lie, dry and erode (the draw reads their age)
    const SP = sys.S;
    let sl = 0;
    for (let q = 0; q < SP.n; q++) { if (SP.age[q] > L.splatLife) continue; SP.age[q] += dt; if (SP.age[q] <= L.splatLife) sl++; }
    SP.live = sl;
  }
  // the last fifth of the tier's life fades the puff out (a hard cap on what a pool holds; the mass law fades it first)
  const lifeFade = (a, life) => 1 - smooth(0.8 * life, life, a);
  // MERGE: puffs past 1.5 s, hashed on a grid sized by their radius band; a puff whose cell holds an older one it overlaps
  // by more than `merge` of their radii's sum joins it - the mass summed, the area summed (r^2 = r1^2 + r2^2 keeps the
  // optical depth of the pair's mean), the height the taller's. NOT AT ONCE (the user, 9 Nov: the puffs "coming and
  // vanishing"): a HAND-OVER over MERGE_T - the joining puff gives its mass and its area to the other a little each frame,
  // drifting toward it, fading as it empties; the other grows as it fills. Nothing pops.
  const MERGE_T = 1.5;
  function handOver(sys, i, dt) {
    const P = sys.P, j = P.into[i];
    if (P.age[j] < 0 || P.gen[j] !== P.intoGen[i] || P.into[j] >= 0) { P.into[i] = -1; return; }   // the other is gone or busy: carry on alone
    const df = Math.min(dt / MERGE_T, 1 - P.mt[i]);
    P.mt[i] += df;
    const dm = df * P.mI[i];
    P.m0[i] = Math.max(0, P.m0[i] - dm / decay(P.age[i], P.cls[i]));
    P.m0[j] += dm / decay(P.age[j], P.cls[j]);
    P.r0[j] = Math.sqrt(P.r0[j] * P.r0[j] + df * P.aI[i]);
    const rvj = P.rv[j]; if (P.vI[i] > rvj) P.rv0[j] = Math.sqrt(P.rv0[j] * P.rv0[j] + df * (P.vI[i] * P.vI[i] - rvj * rvj));
    const k = Math.min(1, dt * 0.8);
    for (let c = 0; c < 3; c += 2) P.p[i * 3 + c] += (P.p[j * 3 + c] - P.p[i * 3 + c]) * k;
    if (P.mt[i] >= 0.999) { P.age[i] = -1; P.into[i] = -1; sys.stats.merged++; }
  }
  function mergeOld(sys) {
    const P = sys.P, k = sys.tier.merge;
    MERGE.clear();
    for (let i = 0; i < P.n; i++) {
      const a = P.age[i];
      if (a < 1.5 || P.into[i] >= 0) continue;
      const r = P.r[i], band = r < 3 ? 0 : r < 8 ? 1 : 2, cs = band === 0 ? 3 : band === 1 ? 8 : 20;
      const key = band * 1e8 + Math.floor(P.p[i * 3] / cs) * 1e4 + Math.floor(P.p[i * 3 + 2] / cs);
      const j = MERGE.get(key);
      if (j == null) { MERGE.set(key, i); continue; }
      const dx = P.p[i * 3] - P.p[j * 3], dz = P.p[i * 3 + 2] - P.p[j * 3 + 2], d = Math.hypot(dx, dz);
      const cap = Math.min(sys.tier.mergeMax, L.aspect * Math.max(P.rv[i], P.rv[j], sys.rvTop * 0.8));   // (a merge never makes a puff wider than the aspect lets it be: no shrink, no pop)
      if (d > k * 0.5 * (r + P.r[j]) || r * r + P.r[j] * P.r[j] > cap * cap || P.into[j] >= 0) continue;
      if ((P.cls[i] >= 5 || P.cls[j] >= 5) && P.cls[i] !== P.cls[j]) continue;   // (SNOW-MUD: snow settles by its own law - it merges with its own)
      // i hands over to j (the elder or the first in the cell): its mass, its area, its height, over MERGE_T
      P.into[i] = j; P.intoGen[i] = P.gen[j]; P.mt[i] = 0; P.mI[i] = curMass(P, i); P.aI[i] = P.r[i] * P.r[i]; P.vI[i] = P.rv[i];
      MERGE.delete(key);
    }
  }

  // ================================================================================================================
  // THE SOURCES - st: the aeroplane this frame (app.js gathers it), env: the world's queries
  //   st.wheels [{ x, y, z (the contact, on the ground), vx, vy, vz (the axle's), on, R (tyre radius m), brake 0..1, key }]
  //   st.props  [{ x, y, z (the disc's centre), ax, ay, az (the thrust's unit vector, forward), R (disc radius), wash }]
  //   st.wing   { span, W (weight N), V (true airspeed), rho, tips: [[x, y, z], [x, y, z]], fwd: [fx, fz] }
  //   env       groundH(x, z), wind() -> [wx, wz, spd], cls(x, z) -> class index or -1, wet(clsIdx) -> S 0..1,
  //             puddle(x, z) -> m of standing water, k (a global dust dial, 1)
  // ================================================================================================================
  // the dryness: the soil's water against the dust (Fecan 1999: the threshold rises steeply past the residual water);
  // 1 dry, 0 none. And the threshold's factor for a wall wind.
  const dryK = S => 1 - smooth(0.08, 0.38, S);
  const utK = S => Math.sqrt(1 + 1.21 * Math.pow(Math.max(0, S - 0.05) * 30, 0.68));
  function sources(sys, st, env, dt) {
    if (!(dt > 0)) return;
    sys.props = st.props || null;   // (GROUND-FX: the slipstream step's particles ride)
    const K = env.k != null ? env.k : 1;
    // THE SPLASH BUDGET: last frame's asked splash rate (all wheels) over the budget scales every wheel alike this frame (a
    // fair share, both sides spray); the room (this frame's budget, its fraction carried) is the hard cap behind it
    { const B = L.splashShare * sys.G.n; sys.splashK = sys.splashDem > B ? B / sys.splashDem : 1; sys.splashDem = 0;
      sys.splashRoom = B * dt + Math.max(0, Math.min(1, sys.splashRoom)); }
    // WS-246: the fans aim at nothing until a wheel throws this frame
    const FN = sys.FN; if (FN && FN.n) FN.tgt.fill(0);
    // ---- the wheels ----
    const W = st.wheels || [];
    for (let k = 0; k < W.length; k++) {
      const w = W[k], key = 'w' + (w.key != null ? w.key : k);
      const was = sys.wasOn[k]; sys.wasOn[k] = !!w.on;
      if (!w.on) continue;
      const ci = env.cls ? env.cls(w.x, w.z) : 0;
      if (ci < 0) continue;
      const C = CLS[CLASSES[ci]], S = C.wet != null ? C.wet : env.wet ? env.wet(ci) : 0, dry = dryK(S), V = Math.hypot(w.vx, w.vz);
      const pud = env.puddle ? env.puddle(w.x, w.z) : 0, mud = smooth(0.45, 0.8, S);
      const g = w.y;
      if (C.proj) { sys.fanRate = 0; projWheel(sys, w, C.proj, ci, was, V, pud, dt, K); fanSet(sys, k, w, V, sys.fanRate, ci); continue; }   // SNOW-MUD: mud and slush throw, they do not cloud
      if (C.plough && w.sink > 0.005 && V > 1) plough(sys, w, ci, V, dt, K);         // SNOW-MUD: powder's bow wave
      // TOUCHDOWN: the contact begins with a sink - the spin-up skid scrubs, the tyre slaps the ground
      if (!was && -w.vy > L.tdMin && V > 3) {
        const vs = -w.vy, m = L.tdK * vs * V * C.fines * dry * K;
        if (m > 0.002) for (let j = 0; j < 4; j++) {
          const a = rnd() * 6.2832, out = (0.6 + 0.8 * rnd()) * Math.min(3, vs);
          emitPuff(sys, w.x + Math.cos(a) * 0.3, g + 0.2, w.z + Math.sin(a) * 0.3, w.vx * 0.35 + Math.cos(a) * out, 0.4 + 0.5 * vs, w.vz * 0.35 + Math.sin(a) * out,
            0.35 + 0.1 * vs, m / 4, 0.3 + 0.2 * vs, ci);
        }
        const ng = Math.round(Math.min(24, 4 * vs * (C.loose * dry + mud)));
        for (let j = 0; j < ng; j++) { const a = rnd() * 6.2832, sp = (0.5 + 1.5 * rnd()) * Math.min(2.5, vs);
          emitGrit(sys, dry < 0.5 ? 2 : 0, w.x, g + 0.05, w.z, w.vx * 0.4 + Math.cos(a) * sp, 0.8 + 1.6 * rnd() * Math.min(2, vs), w.vz * 0.4 + Math.sin(a) * sp, 0.012 + 0.02 * rnd(), ci); }
        if (pud > 0.01) splash(sys, w, pud, Math.max(vs, 1), V, ci);
      }
      if (V < 0.8) continue;
      // ROLLING: the dust behind the tyre, up off the tread - a puff topped up along the track
      const vv = Math.max(0, V - L.wheelV0), rate = (L.wheelK * vv * vv * (1 + L.brakeK * (w.brake || 0)) * C.fines * dry * K) * (pud > 0.01 ? 0 : 1);
      if (rate > 1e-4) {
        const ux = w.vx / V, uz = w.vz / V;
        sourcePuff(sys, key, w.x - ux * (w.R || 0.2), g + (w.R || 0.2) * 0.8, w.z - uz * (w.R || 0.2), w.vx * 0.3 + (rnd() - 0.5) * 0.6, 0.5 + 0.5 * rnd() + 0.03 * V,
          w.vz * 0.3 + (rnd() - 0.5) * 0.6, 0.25 + 0.012 * V, rate * dt, 0.25 + 0.03 * V, ci);
      }
      // GRIT (dry, loose) and MUD (wet): thrown off the tread, back and up
      const gr = L.gritRate * V * (C.loose * dry * 0.6 + mud * 0.8) * K * dt;
      let ng = Math.floor(gr); if (rnd() < gr - ng) ng++;
      for (let j = 0; j < ng; j++) {
        const kind = dry < 0.5 ? 2 : 0, sp = rnd();   // past the dust's threshold of water, what flies off is mud
        emitGrit(sys, kind, w.x, g + 0.05 + 0.2 * rnd() * (w.R || 0.2), w.z, w.vx * (0.25 + 0.35 * sp) + (rnd() - 0.5) * 1.2, (0.4 + 0.8 * rnd()) * Math.min(4, 0.25 * V + 0.5),
          w.vz * (0.25 + 0.35 * sp) + (rnd() - 0.5) * 1.2, kind === 2 ? 0.015 + 0.02 * rnd() : 0.006 + 0.012 * rnd(), ci);
      }
      if (dry < 0.5) fanSet(sys, k, w, V, 0.7 * gr / dt, ci);   // (WS-246: a wet dirt strip's tyre throws its fan too; a dry one clouds)
      // a PUDDLE: the tyre parts the water - brown water thrown out both sides and up
      splashRun(sys, w, V, pud, dt, K, ci);
    }
    // WS-246: the fans ease to their aim (in over ~0.17 s, out over ~0.1 s: no pop when a wheel lifts or the mud ends)
    if (FN && FN.n) for (let j = 0; j < FN.n; j++) { const up = FN.tgt[j] > FN.I[j]; FN.I[j] += (FN.tgt[j] - FN.I[j]) * Math.min(1, dt * (up ? 6 : 10)); if (FN.I[j] < 2e-3) FN.I[j] = 0; }
    // ---- the props: the slipstream's wall jet ----
    const PR = st.props || [];
    for (let k = 0; k < PR.length; k++) propJet(sys, PR[k], 'p' + k, env, dt, K);
    // ---- the vortices: low over the ground, the tip vortices' ground wind ----
    if (st.wing && st.wing.tips && st.wing.V > 8) vortices(sys, st.wing, env, dt, K);
  }
  // ---- SNOW-MUD: THE WET CLASSES' PROJECTION (mud, slush; the scout's 2.4 - an aeroplane's wheels are not driven: no
  // wheelspin rooster tail, four sources instead). The kinds: 2 CLOD (5-25 mm, near ballistic: its terminal speed ~20 m/s),
  // 5 DROP (1-5 mm, streaked as the water's spray, a little drag); both SPLAT where they land (step -> splatAt)
  //   TOUCHDOWN  the spin-up skid: the tyre's bottom slides forward over the mud and shoves it up and forward in the
  //              ground's frame - a burst the aeroplane leaves behind, sized by the sink and the speed
  //   TREAD      the tread sheds what it picked up once the centripetal acceleration V^2/R passes the mud's adhesion
  //              (adh, in g: 3-10 g, the scout's estimate; slush less sticky): a point phi round from the contact moves at
  //              (V (1 - cos phi), V sin phi) in the ground's frame - mostly UP at the release angles; the faster, the
  //              earlier it lets go; a lump keeps 40-70 % of the tread's speed (it slips, it breaks)
  //   BOW WAVE   a sinking tyre ploughs: the mud ahead parts to the sides and up, x the sinkage (the solver's) x the speed
  //   PROP WASH  (propJet) a fast wall jet strips wet mud into drops thrown aft
  // A wheel throws at most L.projMax a second (the pool's and the eye's budget)
  const UP3 = [0, 1, 0];
  // (SNOW-MUD FINISH: a SKI - w.ski { W, L }, SKIS' unit - has no tread to shed: its bow wave runs from its toe across its
  // width, x W / 0.25 m of a tyre's)
  function projWheel(sys, w, PJ, ci, was, V, pud, dt, K) {
    const R = w.R || 0.2, sk = Math.min(1, Math.max(0, w.sink || 0) / 0.05), SKI = w.ski || null;
    const wf = SKI ? Math.max(1, SKI.W / 0.25) : 1, toe = SKI ? (SKI.fwd > 0 ? SKI.fwd : 0.45 * SKI.L) : R * 0.6, half = SKI ? 0.5 * SKI.W : 0.08;
    const ux = V > 0.3 ? w.vx / V : 1, uz = V > 0.3 ? w.vz / V : 0, lx = -uz, lz = ux;
    let room = Math.ceil(L.projMax * dt * K * Math.min(1, sys.G.n / 400));   // (a smaller tier's pool: fewer, not a ring that eats its own)
    // GROUND-FX: what the tyre would throw this frame (the tread's and the bow wave's expected counts) over what the budget
    // draws: each drawn one carries the rest as its weight. HEAVY (fast, deep, the user 15 Nov: "if there's really a lot, it
    // can splatter even further"): the release's rise cap grows with the speed and the sinkage
    const gT0 = V * V / R / 9.81, expT = SKI ? 0 : PJ.tread * smooth(PJ.adh, PJ.adh * 3, gT0) * V * (0.4 + sk) * K * dt;
    const expB = sk > 0.05 ? PJ.bow * sk * wf * Math.min(V, 15) / 15 * K * dt : 0;
    const wPrev = wEmit; wEmit = Math.max(1, (expT + expB) / Math.max(1, room));
    sys.fanRate = expT / dt;   // (WS-246: the tread's throw a second, the fan's strength: drawn only, nothing thrown by it)
    const heavy = smooth(10, 25, V) * sk, upCap = L.projUp * (1 + L.projHeavy * heavy);
    // (the stills, 13 Nov: drops of their true 1-5 mm drew under a pixel and vanished - a DROP is a CLUSTER of them as the eye
    // reads a spray, 1.2-3.5 cm, the way every game draws spray; a clod its 6-24 mm lump)
    const sizeOf = kind => kind === 2 ? 0.006 * Math.exp(1.4 * rnd()) : 0.012 * Math.exp(1.05 * rnd());
    const one = (kind, x, y, z, vx, vy, vz) => { if (room-- > 0) emitGrit(sys, kind, x, y, z, vx, vy, vz, sizeOf(kind), ci); };
    const pick = () => (rnd() < PJ.clod ? 2 : 5);
    const n = r => { let k = Math.floor(r); if (rnd() < r - k) k++; return k; };
    // TOUCHDOWN
    if (!was && -w.vy > L.tdMin && V > 3) {
      const vs = -w.vy, N = Math.round(Math.min(40, (6 + 8 * sk) * vs * (0.5 + V / 20) * K));
      for (let j = 0; j < N; j++) { const f = (0.3 + 0.5 * rnd()) * V, up = (0.6 + 1.8 * rnd()) * Math.min(2.5, vs + 0.5), la = (rnd() - 0.5) * 0.4 * V;
        one(pick(), w.x, w.y + 0.03, w.z, ux * f + lx * la, up, uz * f + lz * la); }
      if (pud > 0.01) splash(sys, w, pud, Math.max(vs, 1), V, ci);
    }
    if (V < 1) return;
    // TREAD RELEASE (a wheel's: a ski has none)
    if (!SKI) {
    const gT = V * V / R / 9.81, shed = smooth(PJ.adh, PJ.adh * 3, gT), early = smooth(PJ.adh * 3, PJ.adh * 30, gT);
    for (let j = n(PJ.tread * shed * V * (0.4 + sk) * K * dt); j > 0; j--) {
      const phi = 0.25 + rnd() * (0.4 + 1.2 * (1 - early)), keep = 0.4 + 0.3 * rnd(), cs = Math.cos(phi), sn = Math.sin(phi), la = (rnd() + rnd() - 1) * L.treadCone * V * keep;   // (GROUND-FX, 15 Nov: a tyre's spray is a CONE, not a sheet - +-30 deg about the release, peaked at its middle; the old +-4 deg missed the belly between a wide track)
      const hx = -sn * R, hy = R - cs * R;                         // the point round the tyre: behind the hub, above the contact
      one(pick(), w.x + ux * hx + lx * (rnd() - 0.5) * 0.1, w.y + hy, w.z + uz * hx + lz * (rnd() - 0.5) * 0.1,
        ux * V * (1 - cs) * keep + lx * la, Math.min(upCap, V * sn * keep), uz * V * (1 - cs) * keep + lz * la);   // (a lump's rise held: the mud reaches the legs and the wing's underside, ~1.3 m)
    }
    }
    // THE BOW WAVE
    if (sk > 0.05) for (let j = n(PJ.bow * sk * wf * Math.min(V, 15) / 15 * K * dt); j > 0; j--) {
      const side = rnd() < 0.5 ? -1 : 1, f = (0.1 + 0.3 * rnd()) * V, o = (0.15 + 0.3 * rnd()) * V * side, up = (0.5 + 1.5 * rnd()) * Math.min(1, V / 6) * (1 + sk);
      const at = SKI ? (rnd() - 0.3) * SKI.L * 0.6 : 0;          // (a ski parts the mud along its fore half)
      one(rnd() < 0.25 ? 2 : 5, w.x + ux * (toe + at) + lx * side * half, w.y + 0.02, w.z + uz * (toe + at) + lz * side * half, ux * f + lx * o, up, uz * f + lz * o);
    }
    splashRun(sys, w, V, pud, dt, K, ci);   // (GROUND-FX 16 Nov: the mud's and the slush's puddles spray at the same rate as the dirt's)
    wEmit = wPrev;
  }
  // ---- SNOW-MUD: POWDER'S PLOUGH - a sinking tyre (or a ski's toe) pushes the snow ahead aside: CLUMPS (kind 4, 1-4 cm,
  // white, ballistic) thrown to the sides and forward, and the fines it breaks up a cloud (a puff topped up, x the sinkage)
  // (SNOW-MUD FINISH: a SKI ploughs from its toe across its width - x W / 0.25 m of a tyre's - and throws its spray wider to
  // the sides, a bow wave's; its cloud the wider puff)
  // WS-246: a wheel's fan this frame - where it is, which way it runs, how hard it throws (rate a second over L.fanRate: full);
  // the draw's state only (no particle, no rnd())
  function fanSet(sys, k, w, V, rate, ci) {
    const FN = sys.FN; if (!FN || k >= FN.n || !(V > 1.5)) return;
    FN.tgt[k] = Math.min(1, Math.max(0, rate || 0) / L.fanRate);
    FN.p[k * 3] = w.x; FN.p[k * 3 + 1] = w.y; FN.p[k * 3 + 2] = w.z;
    FN.u[k * 3] = w.vx / V; FN.u[k * 3 + 1] = 0; FN.u[k * 3 + 2] = w.vz / V; FN.V[k] = V; FN.R[k] = w.R || 0.2; FN.cls[k] = ci;
  }
  function plough(sys, w, ci, V, dt, K) {
    const sk = Math.min(1, w.sink / 0.08), R = w.R || 0.2, ux = w.vx / V, uz = w.vz / V, lx = -uz, lz = ux, SKI = w.ski || null;
    const wf = SKI ? Math.max(1, SKI.W / 0.25) : 1, toe = SKI ? (SKI.fwd > 0 ? SKI.fwd : 0.45 * SKI.L) : R * 0.5, half = SKI ? 0.5 * SKI.W : 0;
    let r = 40 * sk * wf * Math.min(V, 15) / 15 * K * dt, N = Math.floor(r); if (rnd() < r - N) N++;
    for (let j = 0; j < Math.min(N, Math.ceil(L.projMax * dt)); j++) {
      const side = rnd() < 0.5 ? -1 : 1, f = (0.2 + 0.3 * rnd()) * V, o = (SKI ? 0.2 : 0.1) * (1 + 1.5 * rnd()) * V * side, up = 0.8 + 1.7 * rnd();
      emitGrit(sys, 4, w.x + ux * toe + lx * side * half, w.y + 0.05, w.z + uz * toe + lz * side * half, ux * f + lx * o, up * Math.min(1, V / 5), uz * f + lz * o, 0.006 + 0.012 * rnd(), ci);
    }
    const vv = Math.max(0, V - L.wheelV0), rate = L.wheelK * 3 * sk * wf * (1 + vv) * K;
    if (rate > 1e-4) sourcePuff(sys, 'pl' + (w.key != null ? w.key : 0), w.x + ux * toe, w.y + 0.25, w.z + uz * toe, w.vx * 0.25, 0.4 + 0.4 * rnd(), w.vz * 0.25, (0.3 + 0.4 * sk) * (SKI ? 1.5 : 1), rate * dt, 0.3, ci);
  }
  function splash(sys, w, depth, vs, V, ci) {
    const n = Math.round(Math.min(50, 10 * vs * Math.min(1, depth / 0.03)));
    for (let j = 0; j < n; j++) { const a = rnd() * 6.2832, sp = (0.8 + 2 * rnd()) * Math.min(2.5, vs);
      emitGrit(sys, 2, w.x, w.y + 0.05, w.z, w.vx * 0.4 + Math.cos(a) * sp, 1 + 2.2 * rnd() * Math.min(2, vs), w.vz * 0.4 + Math.sin(a) * sp, 0.01 + 0.02 * rnd(), ci); }
  }
  // THE PUDDLE SPRAY (DIRT-STRIP 13 Nov: ~1 drop a frame read as no spray at all): ~LOOK.splashRate drops a second a wheel
  // at 6 m/s in 2 cm (x speed to 1.5, x depth), every class's puddle; within the splash budget (sources' head: the fair
  // scale, then the room)
  function splashRun(sys, w, V, pud, dt, K, ci) {
    if (!(pud > 0.01 && V > 2)) return;
    const want = LOOK.splashRate * Math.min(1.5, V / 6) * Math.min(1, pud / 0.02) * K;
    sys.splashDem += want;
    const r = want * sys.splashK * dt; let n = Math.floor(r); if (rnd() < r - n) n++;
    n = Math.min(n, Math.floor(sys.splashRoom)); sys.splashRoom -= n;
    for (let j = 0; j < n; j++) splashDrop(sys, w, V, ci);
  }
  function splashDrop(sys, w, V, ci) {
    const ux = w.vx / V, uz = w.vz / V, side = rnd() < 0.5 ? -1 : 1, so = (0.15 + 0.25 * rnd()) * V;
    emitGrit(sys, 2, w.x, w.y + 0.05, w.z, w.vx * 0.3 - uz * side * so, (0.15 + 0.2 * rnd()) * V, w.vz * 0.3 + ux * side * so, rnd() < 0.15 ? 0.02 + 0.015 * rnd() : 0.006 + 0.012 * rnd(), ci);
  }
  // THE PROP'S JET: a round jet from the disc down the thrust axis (aft), radius R + s tan(8 deg), speed wash R / r(s)
  // (a round jet's momentum held); where its lower edge meets the ground (s_hit) the wall jet scours if it is over the
  // threshold: the flux goes as u (u^2 - u_t^2) (Owen's saltation flux's form), its dust a puff thrown aft and spread
  function propJet(sys, pr, key, env, dt, K) {
    const wash = pr.wash || 0;
    if (wash < 2) return;
    const gH = env.groundH, g0 = gH ? gH(pr.x, pr.z) : 0, h = pr.y - g0, R = pr.R || 0.9;
    const ax = -pr.ax, ay = -pr.ay, az = -pr.az;             // the jet runs aft
    const tn = Math.tan(L.jetHalf), down = -ay + tn;
    if (down <= 0.01) return;
    const sHit = Math.max(0, (h - R) / down);
    if (sHit > 40) return;
    const rS = R + sHit * tn, u = wash * R / rS * 0.85;
    const hx = pr.x + ax * sHit, hz = pr.z + az * sHit;
    const ci = env.cls ? env.cls(hx, hz) : 0;
    if (ci < 0) return;
    const C = CLS[CLASSES[ci]], S = C.wet != null ? C.wet : env.wet ? env.wet(ci) : 0, ut = C.ut * L.jetUt * utK(S);
    // SNOW-MUD: the jet over wet mud / slush strips DROPS from it and throws them aft along the ground - no dust
    if (C.proj) {
      const PJ = C.proj;
      if (u > PJ.wash) { const hl = Math.hypot(ax, az) || 1, fx = ax / hl, fz = az / hl, gy = gH ? gH(hx, hz) : g0;
        let r = PJ.washK * (u - PJ.wash) * K * dt, N = Math.min(Math.ceil(L.projMax * dt), Math.floor(r) + (rnd() < r % 1 ? 1 : 0));
        const wPrev = wEmit; wEmit = N > 0 ? Math.max(1, r / N) : 1;
        for (let j = 0; j < N; j++) { const la = (rnd() - 0.5) * 2 * rS, k = 0.25 + 0.25 * rnd();
          emitGrit(sys, 5, hx - fz * la, gy + 0.03, hz + fx * la, fx * u * k, 0.6 + 1.6 * rnd(), fz * u * k, 0.01 + 0.015 * rnd(), ci); }
        wEmit = wPrev; }
      return;
    }
    if (u <= ut || (env.puddle && env.puddle(hx, hz) > 0.01)) return;
    const flux = u * (u * u - ut * ut) / (ut * ut * ut);      // dimensionless, 0 at the threshold
    const rate = L.propK * flux * C.fines * dryK(S) * K;
    if (rate < 1e-4) return;
    const hl = Math.hypot(ax, az) || 1, fx = ax / hl, fz = az / hl;
    const lat = (rnd() - 0.5) * 2 * rS;
    const gy = gH ? gH(hx, hz) : g0;
    sourcePuff(sys, key + (lat < 0 ? 'l' : 'r'), hx - fz * lat * 0.5, gy + 0.3, hz + fx * lat * 0.5, fx * u * 0.55 - fz * lat * 0.3, 0.6 + 0.6 * rnd(), fz * u * 0.55 + fx * lat * 0.3,
      0.45 + 0.25 * rS, rate * dt, 0.6 + 0.05 * u, ci);
    // SNOW-MUD: SNOW'S SALTATION SKIN - the grains the jet bounces along the surface, under ~15 cm (the scout's 1.2): short
    // white streaks running aft along the footprint, the drift that is all a packed strip shows and the cloud's foot on powder
    if (C.drift) {
      let r = C.drift * 6 * flux * K * dt, N = Math.min(Math.ceil(L.projMax * dt), Math.floor(r) + (rnd() < r % 1 ? 1 : 0));
      for (let j = 0; j < N; j++) { const la = (rnd() - 0.5) * 2.4 * rS, along = (rnd() - 0.2) * 2 * rS, k = 0.45 + 0.4 * rnd();
        emitGrit(sys, 3, hx - fz * la + fx * along, gy + 0.02 + 0.06 * rnd(), hz + fx * la + fz * along, fx * u * k + (rnd() - 0.5), 0.4 + 0.9 * rnd(), fz * u * k + (rnd() - 0.5), 0.004 + 0.006 * rnd(), ci); }
    }
    // the blast's grit: stones and clods thrown aft along the ground
    const gr = 2.5 * flux * C.loose * dryK(S) * K * dt;
    let ng = Math.floor(gr); if (rnd() < gr - ng) ng++;
    for (let j = 0; j < ng; j++) emitGrit(sys, 0, hx + (rnd() - 0.5) * rS, gy + 0.05, hz + (rnd() - 0.5) * rS, fx * u * (0.3 + 0.4 * rnd()), 0.5 + 1.5 * rnd(), fz * u * (0.3 + 0.4 * rnd()), 0.005 + 0.01 * rnd(), ci);
  }
  // THE TIP VORTICES near the ground: each tip's vortex at height h, its image under the ground doubling the wind along it:
  // u = Gamma / (pi h); Gamma = W / (rho V (pi/4) b). Over the threshold a low sheet of dust goes out sideways under the tip
  function vortices(sys, wg, env, dt, K) {
    const b = wg.span || 10, gam = wg.W / ((wg.rho || 1.225) * wg.V * 0.785 * b);
    for (let s = 0; s < 2; s++) {
      const tp = wg.tips[s], gH = env.groundH, g = gH ? gH(tp[0], tp[2]) : 0, h = tp[1] - g;
      if (h > 0.7 * b || h < 0.1) continue;
      const u = gam / (Math.PI * Math.max(0.5, h));
      const ci = env.cls ? env.cls(tp[0], tp[2]) : 0;
      if (ci < 0) continue;
      const C = CLS[CLASSES[ci]], S = C.wet != null ? C.wet : env.wet ? env.wet(ci) : 0, ut = C.ut * utK(S);
      if (u <= ut) continue;
      const flux = u * (u * u - ut * ut) / (ut * ut * ut);
      const rate = L.vortK * flux * C.fines * dryK(S) * K;
      if (rate < 1e-4) continue;
      // outward: away from the other tip
      const o = wg.tips[1 - s], ox = tp[0] - o[0], oz = tp[2] - o[2], on = Math.hypot(ox, oz) || 1;
      sourcePuff(sys, 'v' + s, tp[0], g + 0.3, tp[2], ox / on * u * 0.4, 0.3, oz / on * u * 0.4, 0.6, rate * dt, 0.4, ci);
    }
  }

  // ================================================================================================================
  // THE DRAW
  // ================================================================================================================
  const VERT = `
    precision highp float;
    #include <common>
    #include <logdepthbuf_pars_vertex>
    attribute vec3 iPos; attribute vec3 iVel; attribute vec4 iA;   // iA: age01, size (m), seed, kind (1 puff, 0 grit, 2 mud / clod; SNOW-MUD: 3 drift, 4 clump, 5 drop, 6 splat)
    attribute vec4 iB;                                              // iB: optical depth at the centre, ground y, class, a puff's half-height (a splat: its landing speed)
    attribute vec2 iC;                                              // iC (V2): the puff's sun and sky through the other puffs (0..1)
    uniform float uStretch, uMinNdc, uNear;
    // B16 (the user's demo, 26 Dec: "particles inside the cabin"): THE CABIN OF THE AEROPLANE YOU SIT IN IS DRY AND CLEAN - a
    // dust puff, a clod or a splash whose centre is inside its volume is not drawn (CAB_VOL, app.js: the frame's own rings in
    // craft space - the firewall to the cabin's rear, floor to roof, wall to wall; B16-2: its top the drawn glass, CAB_VOL's 32
    // stations along x in two bands across, uCabG packed four to a vec4 - rain.js the same test, app.js cabHolds its mirror)
    uniform mat4 uCabInv; uniform vec4 uCabA, uCabB; uniform vec4 uCabG[16];
    float cabG(int k) { return uCabG[k / 4][k - (k / 4) * 4]; }
    bool inCab(vec3 w) {
      if (uCabB.x <= 0.0) return false;
      vec3 c = (uCabInv * vec4(w, 1.0)).xyz;
      if (c.x < uCabA.x || c.x > uCabA.y || c.y < uCabA.z || c.y > uCabA.w || abs(c.z) > uCabB.x) return false;
      if (c.x > uCabB.z) return true;
      float t = clamp((c.x - uCabB.y) / max(uCabB.z - uCabB.y, 1e-3), 0.0, 1.0) * 31.0; int i = int(min(floor(t), 30.0)); float f = t - float(i);
      float m = mix(cabG(i), cabG(i + 1), f), o = mix(cabG(32 + i), cabG(33 + i), f);
      return c.y < mix(m, o, clamp(abs(c.z) / uCabB.x * 2.0 - 0.5, 0.0, 1.0));
    }
    uniform vec3 uCol[9]; uniform vec3 uMud, uSlush; uniform vec3 uSunV;
    uniform vec3 uMudDry; uniform vec4 uMudVar; uniform vec4 uStreak; uniform vec4 uFan; uniform float uLift;   // WS-246 (LOOK's: see make; uStreak.w cullPx, uFan.w fanPx)
    varying vec2 vUv; varying vec4 vA; varying vec3 vCol; varying float vTau, vGd, vK, vSv;
    varying vec3 vLq, vUq; varying vec2 vSh;                         // V2: the sun and the sky's up in the sprite's frame; iC
    varying float vCi, vSnow; varying vec3 vUpV;                    // SNOW-MUD: the class, snow's (6, 7: the cloud's own phase and shade), the view's up
    varying float vDry, vPx;                                        // WS-246: the lump's dryness (0 wet mud .. 1 dry earth), its own radius in pixels (1080 rows)
    // WS-246 EACH LUMP ITS OWN EARTH: wet mud through to dry earth about the class's centre, a clay-red or a grey-brown, lighter
    // or darker, pulled toward the drawn ground's colour (cc: the class's dust colour, the ground lifted by uLift)
    vec3 earth(float seed, float dryC, vec3 cc, float pull, out float dry) {
      float h1 = fract(seed * 91.7), h2 = fract(seed * 47.3 + 0.31), h3 = fract(seed * 13.1 + 0.77);
      dry = clamp(dryC + (h1 - 0.5) * 0.36, 0.0, 1.0);             // (wet to dry about the class's own: a near spread)
      vec3 e = mix(uMud, uMudDry, dry);
      float l = dot(e, vec3(0.2126, 0.7152, 0.0722));
      vec3 alt = h2 < 0.5 ? e * vec3(1.16, 0.93, 0.78) : mix(vec3(l), e, 0.45);
      e = mix(e, alt, abs(h2 - 0.5) * 2.0 * uMudVar.y);
      e *= 1.0 + (h3 - 0.5) * uMudVar.x;
      return mix(e, cc / max(0.5, uLift) * mix(0.6, 1.0, dry), pull);
    }
    void main() {
      vUv = uv; vA = iA;
      int ci = int(iB.z + 0.5);
      vCi = iB.z; vSnow = (ci == 6 || ci == 7) ? 1.0 : 0.0;
      vUpV = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
      vec3 cc = ci == 0 ? uCol[0] : ci == 1 ? uCol[1] : ci == 2 ? uCol[2] : ci == 3 ? uCol[3] : ci == 4 ? uCol[4] : ci == 5 ? uCol[5] : ci == 6 ? uCol[6] : ci == 7 ? uCol[7] : uCol[8];
      float dryC = ci == 5 ? 0.12 : 0.42, dry = 0.5;                 // (the mud class wet; a wet dirt strip's lumps between)
      vDry = 0.5; vPx = 0.0;
      // WS-246 THE FAN: a tyre's rooster tail - a sheet leaving the tread aft and up (the tread release's mean line in the
      // aeroplane's frame: ~20 deg above the run), widening to the throw's cone, turned about its own axis toward the eye
      // (an axial billboard: the spray quad of the off-road games). iVel: the run (unit), iB.w the speed, iA.y the tyre's radius
      if (iA.w > 6.5) {
        vec3 u = iVel; float V = iB.w;
        vec3 dir = normalize(-u * cos(uFan.z) + vec3(0.0, sin(uFan.z), 0.0));
        float Lf = uFan.x * clamp(0.13 * V, 0.35, 3.0);
        vec3 root = iPos - u * (0.35 * iA.y) + vec3(0.0, 0.25 * iA.y, 0.0);
        vec3 rv = (modelViewMatrix * vec4(root, 1.0)).xyz, dv = normalize((modelViewMatrix * vec4(dir, 0.0)).xyz);
        vec3 sd = cross(dv, normalize(rv)); float sl = length(sd); sd = sl > 1e-3 ? sd / sl : vec3(1.0, 0.0, 0.0);
        float hw = mix(0.05 + 0.4 * iA.y, 0.1 + 0.42 * Lf, uv.y);
        vec4 vps = vec4(rv + dv * Lf * uv.y + sd * (uv.x - 0.5) * 2.0 * hw, 1.0);
        float fpx = Lf * projectionMatrix[1][1] / max(0.05, -rv.z) * 540.0;   // (WS-246 cheaper: its length in pixels, 1080 rows)
        vTau = iA.x * smoothstep(0.5 * uFan.w, uFan.w, fpx); vSv = Lf; vK = 1.0; vLq = uSunV; vUq = vUpV; vSh = vec2(1.0);
        vGd = (root.y + dir.y * Lf * uv.y) - iB.y + 0.1;
        vCol = ci >= 6 ? (ci == 8 ? uSlush : cc) : earth(iA.z, dryC, cc, uMudVar.z, dry); vDry = dry;
        gl_Position = vps.z < -0.05 && vTau > 0.004 ? projectionMatrix * vps : vec4(2.0, 2.0, 2.0, 1.0);   // (faded out: no fragments)
        #include <logdepthbuf_vertex>
        return;
      }
      // SNOW-MUD: A SPLAT LIES ON THE GROUND - its quad in the ground's plane (turned by its seed, 3.5 cm over the contact's
      // height: the drawn pavement stands within a few cm of it), lit in the fragment as a wet, then drying, blot
      if (iA.w > 5.5) {
        float rot = iA.z * 6.2832, cr = cos(rot), sr = sin(rot);
        vec2 c = (uv - 0.5) * 2.0 * iA.y;
        vec4 vps = modelViewMatrix * vec4(iPos + vec3(cr * c.x - sr * c.y, 0.035, sr * c.x + cr * c.y), 1.0);
        vTau = 1.0; vGd = 1.0; vK = 1.0; vSv = iB.w; vLq = vec3(0.0); vUq = vec3(0.0); vSh = vec2(1.0);
        vCol = ci == 8 ? uSlush : earth(iA.z, ci == 5 ? 0.2 : 0.45, cc, uMudVar.z, dry); vDry = dry;   // (WS-246: its own earth, as the lumps)
        float px = iA.y * projectionMatrix[1][1] / max(0.05, -vps.z);
        vPx = px * 540.0;
        gl_Position = px < 0.0006 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * vps;   // (under a pixel: no fragments)
        #include <logdepthbuf_vertex>
        return;
      }
      if (inCab(iPos)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }   // (B16: inside the cabin - no fragments)
      vec4 vp = modelViewMatrix * vec4(iPos, 1.0);
      float s = iA.y, kind = iA.w, dist = -vp.z;
      bool puff = kind > 0.5 && kind < 1.5;
      float sv = puff ? iB.w : s;                                   // the puff's half-height (an ellipsoid: wide and low)
      vSv = sv;
      // SOFT NEAR THE EYE: a puff the camera is INSIDE (or the budget's near fade) - faded, then its quad collapsed (no fragments)
      float nlo = max(uNear, 0.35 * s);
      float nf = puff ? smoothstep(nlo, nlo + 0.6 * s + 1.0, dist) : 1.0;
      vTau = iB.x * nf;
      if (vTau < 0.002 || dist < 0.05) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
      vec3 vv = (modelViewMatrix * vec4(iVel, 0.0)).xyz;
      float sp = length(vv.xy);
      vec2 ax = sp > 0.05 ? vv.xy / sp : vec2(1.0, 0.0), ay = vec2(-ax.y, ax.x);
      // a grit speck is held at ~1 px and its alpha carries its area (spray.js's law)
      float ndc = s * projectionMatrix[1][1] / max(0.05, dist);
      vK = 1.0;
      float s0 = s;                                                 // (WS-246: the lump's own size, before the pixel floor)
      vPx = ndc * 540.0;
      if (kind < 0.5 || kind > 1.5) {
        if (ndc * 1080.0 < uStreak.w) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }   // (WS-246 cheaper: under cullPx across, not drawn)
        if (ndc < uMinNdc && ndc > 0.0) { vK = max(0.1, (ndc / uMinNdc) * (ndc / uMinNdc)); s *= uMinNdc / ndc; } }
      // WS-246: THE THROWN LUMPS (grit 0, clod 2, drop 5): their own earth; a streak only when fast, at most streakMax x the lump
      // (its own size, not the pixel floor's: a speck never becomes a line; a dry class's grit mostly its own ground's colour - grey
      // stones off gravel, pale off sand), and it TRAILS - the quad's head at the lump, the
      // blur behind it (a centred streak led its lump by half: the user's 7 Dec still, the sparks ahead of the wheels); the
      // ink spread over the longer quad (a blurred lump is fainter, never a bright line)
      bool thrown = kind < 0.5 || (kind > 1.5 && kind < 2.5) || (kind > 4.5 && kind < 5.5);
      float trail = 0.0;
      if (thrown) {
        trail = 0.5 * min(uStreak.y * s0, sp * uStreak.z) * smoothstep(uStreak.x, 2.0 * uStreak.x, length(iVel));   // (half the blur: the quad's half-length grows by it)
        vK *= mix(1.0, s / (s + trail), 0.7);
        vCol = ci >= 6 ? (ci == 8 ? uSlush : cc) : earth(iA.z, kind < 0.5 ? 0.82 : dryC, cc, kind < 0.5 ? max(uMudVar.z, 0.65) : uMudVar.z, dry); vDry = ci >= 6 ? 0.0 : dry;
      }
      float len = s + (puff ? 0.0 : thrown ? trail
        : kind > 2.5 && kind < 3.5 ? min(0.9, sp * uStretch * 2.5)   // drift: a streak along the ground
        : min(0.12, sp * uStretch * 0.4)), hy = s;                    // clump: a lump, a little blurred
      if (puff) {
        // the ellipsoid's outline: its height along the world's up as the eye sees it, its width across (seen from above: round)
        vec2 up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xy;
        float ku = length(up);
        ay = ku > 0.01 ? up / ku : vec2(0.0, 1.0); ax = vec2(ay.y, -ay.x);
        hy = mix(s, sv, clamp(ku, 0.0, 1.0));
      }
      // V2: the sprite's frame is (ax, ay, the view's +z): the sun and the world's up turned into it (one quad, one frame)
      vec3 upV = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
      vLq = vec3(dot(uSunV.xy, ax), dot(uSunV.xy, ay), uSunV.z);
      vUq = vec3(dot(upV.xy, ax), dot(upV.xy, ay), upV.z);
      vSh = iC;
      vec2 c = uv - 0.5;
      vec2 off = ax * (c.x * len * 2.0 - trail) + ay * c.y * hy * 2.0;   // (WS-246: a thrown lump's quad one trail back)
      vp.xy += off;
      // SOFT ON THE GROUND: this corner's height over the ground (the view offset turned back to the world: the view
      // matrix's rotation transposed); linear over the quad, so the fragment's is exact for a flat ground under the puff
      vec3 wOff = vec3(off, 0.0) * mat3(viewMatrix);
      vGd = iPos.y + wOff.y - iB.y;
      if (!thrown) vCol = cc;
      gl_Position = projectionMatrix * vp;
      #include <logdepthbuf_vertex>
    }`;
  const FRAG = `
    precision highp float;
    #include <common>
    #include <logdepthbuf_pars_fragment>
    varying vec2 vUv; varying vec4 vA; varying vec3 vCol; varying float vTau, vGd, vK, vSv;
    varying vec3 vLq, vUq; varying vec2 vSh;
    varying float vCi, vSnow; varying vec3 vUpV;
    varying float vDry, vPx;
    uniform sampler2D uNoise, uSixA, uSixB, uDebris;
    uniform float uSplatDry, uTime; uniform vec4 uMudVar, uFan;
    // WS-246 THE DEBRIS ATLAS (debrisAtlas: 4 x 4 frames of 32 px; 0-7 clods, 8-15 spatter clusters, head to +x): rg the
    // normal's x, y in the sprite's frame, b the cavity (1 open, low in the cracks), a the cover; a texel's margin, no bleed
    vec2 tileD(vec2 u01, float f) {
      vec2 inner = (clamp(u01, 0.0, 1.0) * 30.0 + 1.0) / 32.0;
      return (vec2(mod(f, 4.0), floor(f / 4.0)) + inner) / 4.0;
    }
    float hsh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    uniform vec3 uSunV, uSunCol, uSkyCol, uGndCol; uniform float uOpacity, uG, uDens, uFwdMax;
    uniform float uV2, uLife, uTauRef, uZoom; uniform vec4 uAtlas; uniform float uGain[16];          // uAtlas: columns, rows, frames, pixels a frame
    // SIX-WAY: the baked light from +x, +y, +z (the eye's side) and -x, -y, -z, weighted by the light's direction squared
    float six(vec3 l, vec4 A, vec4 B) {
      vec3 p = max(l, 0.0), n = max(-l, 0.0); p *= p; n *= n;
      return dot(p, vec3(A.r, A.g, B.b)) + dot(n, vec3(B.r, B.g, A.b));
    }
    vec2 tileUv(vec2 u01, float f) {
      float c = mod(f, uAtlas.x), r = floor(f / uAtlas.x);
      vec2 inner = (u01 * (uAtlas.w - 2.0) + 1.0) / uAtlas.w;    // a texel's margin: no bleed from the next frame
      return (vec2(c, r) + inner) / uAtlas.xy;
    }
    void main() {
      #include <logdepthbuf_fragment>
      vec2 q = vUv * 2.0 - 1.0;
      float d2 = dot(q, q);
      float age = vA.x, s = vA.y, seed = vA.z, kind = vA.w;
      if (d2 > 1.0 && kind < 6.5) discard;                         // (WS-246: the fan fills its quad)
      vec3 col; float a;
      if (kind > 6.5) {
        // WS-246 THE FAN, the rooster tail: lines of drops leaving the tread (scrolling out at the throw's pace), long wet
        // streaks at the tyre breaking into fewer, shorter drops toward the tip, over a thin wet sheet at the root; soft at
        // its sides and its end; matte (the lumps in it carry the light)
        float al = vUv.y, ac = vUv.x * 2.0 - 1.0;
        float env = smoothstep(0.0, 0.07, al) * (1.0 - smoothstep(0.55, 1.0, al)) * (1.0 - smoothstep(0.5, 1.0, abs(ac))) * vTau * uFan.y * smoothstep(-0.05, 0.1, vGd);
        if (env < 0.004) discard;                                  // (WS-246 cost: the fringe is most of the quad)
        float lc = (ac * 0.5 + 0.5) * 22.0, id = floor(lc), r1 = hsh(vec2(id, seed * 17.0 + 1.3));
        float fl = fract(lc) - 0.5 + (r1 - 0.5) * 0.5;
        if (al >= 0.4 && abs(fl) >= 0.32) discard;                 // (WS-246 cheaper: between two lanes of drops, past the sheet: nothing)
        float r2 = hsh(vec2(id + 3.1, seed * 5.0 + 0.7));
        float k = 4.0 + 5.0 * r1, ph = al * k - uTime * k * (5.0 + 2.5 * r2);
        float cl = floor(ph), fp = fract(ph);
        float on = step(0.3 + 0.45 * al, hsh(vec2(id * 1.7 + 0.3, cl)));
        float dl = 0.15 + 0.5 * (1.0 - al) * (0.5 + 0.5 * r2);
        float drop = smoothstep(0.0, 0.06, fp) * (1.0 - smoothstep(dl * 0.6, dl, fp)) * on * (1.0 - smoothstep(0.08, 0.32, abs(fl)));
        float sheet = 0.0;
        if (al < 0.4) sheet = 0.3 * (1.0 - smoothstep(0.05, 0.4, al)) * (1.0 - smoothstep(0.3, 0.9, abs(ac))) * (0.6 + 0.4 * texture2D(uNoise, vec2(vUv.x * 1.3 + seed, al * 0.4 - uTime * 2.0)).r);   // (the sheet only at the root: its fetch only there)
        a = max(drop, sheet) * env;
        if (a < 0.004) discard;                                    // (WS-246 cheaper: a gap between drops, never blended)
        col = vCol * (uSunCol * (0.3 + 0.35 * max(0.0, uSunV.y + 0.3)) + uSkyCol * 0.85 + uGndCol * 0.3) / 3.14159265;
      } else if (kind > 0.5 && kind < 1.5 && uV2 > 0.5) {
        // V2 THE PUFF: a six-way lit volume, a frame of its life. The frame: the puff's seconds on a log clock (the
        // turbulence is fastest young), offset by its seed; mirrored and turned a little by the seed (the light with it)
        float secs = age * uLife;
        float fr = clamp(log2(1.0 + secs / 1.5) / log2(41.0), 0.0, 1.0) * (uAtlas.z - 1.0);
        fr = min(uAtlas.z - 1.0, fr + floor(seed * 4.0));
        float f0 = floor(fr), f1 = min(f0 + 1.0, uAtlas.z - 1.0), fk = fr - f0;
        float th = (fract(seed * 13.7) - 0.5) * 0.9, cth = cos(th), sth = sin(th);
        float mir = fract(seed * 7.3) > 0.5 ? -1.0 : 1.0;
        vec2 qr = vec2(cth * q.x - sth * q.y, sth * q.x + cth * q.y); qr.x *= mir;
        vec2 u01 = clamp(qr * 0.5 * uZoom + 0.5, 0.0, 1.0);   // (the baked body fills ~70 % of its frame)
        vec4 A = mix(texture2D(uSixA, tileUv(u01, f0)), texture2D(uSixA, tileUv(u01, f1)), fk);
        vec4 B = mix(texture2D(uSixB, tileUv(u01, f0)), texture2D(uSixB, tileUv(u01, f1)), fk);
        // the column's optical depth from the baked coverage, scaled to this puff's (its centre's, the frame's reference)
        float ts = -log(1.0 - min(A.a, 0.995));
        // THE QUAD'S EDGE IS NO EDGE (A0, 12 Nov: the Petrel crash's dust "a HARD CIRCULAR EDGE, like a disc cut off"): the
        // zoom crops the baked body, so up to 0.9 of its coverage met the quad's circle (the discard above) - a dense puff
        // drew the circle. The user, 12 Nov, on the same frames ("the clean, sharp rounded shape"): a crash puff is so dense
        // that it SATURATES - flat inside, and its outline is then the window's circle whatever the window. So: ONE PUFF
        // NEVER DRAWS OPAQUE (its centre's depth soft-capped at 1.6: ~0.8 alpha at most, the lobes and holes still read; a
        // dense cloud is several puffs over each other), and the depth and the alpha both fade from half the radius out,
        // whatever the depth (measured, a depth-6 puff: alpha 0.81 at the centre, 0.16 at 0.7 r, 0.03 at 0.8 r, 0 at 0.9 r)
        float rr = sqrt(d2);
        float vT = 1.6 * (1.0 - exp(-vTau / 1.6));
        ts *= 1.0 - smoothstep(0.45, 1.0, rr);
        float tau = 2.0 * vT * uDens * ts / uTauRef * mix(uGain[int(f0)], uGain[int(f1)], fk);
        a = 1.0 - exp(-tau);
        a *= smoothstep(1.0, 0.45, rr);
        a *= smoothstep(-0.05 * vSv, 0.3 * vSv + 0.15, vGd);
        a *= smoothstep(0.0, 0.04, age);
        vec3 lq = vLq, uq = vUq;
        lq.xy = vec2(cth * lq.x - sth * lq.y, sth * lq.x + cth * lq.y); lq.x *= mir;
        uq.xy = vec2(cth * uq.x - sth * uq.y, sth * uq.x + cth * uq.y); uq.x *= mir;
        // the sun: six-way, its backlit share (light from -z, through the puff to the eye) lifted by the forward lobe
        float cs = -uSunV.z, g = mix(uG, 0.8, vSnow);                 // (SNOW-MUD: ice scatters forward harder - the backlit snow cloud glows)
        float hg = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * cs, 1.5);
        float ph = min(mix(uFwdMax, 2.6, vSnow), mix(hg, 1.0, clamp(vTau * 0.35, 0.0, 0.8)));
        float back = max(-lq.z, 0.0); back *= back;
        float sun = six(lq, A, B) + back * A.b * max(0.0, ph - 1.0);
        float mean = (A.r + A.g + A.b + B.r + B.g + B.b) / 6.0;
        float sky = 0.5 * six(uq, A, B) + 0.5 * mean, gnd = six(-uq, A, B);
        col = vCol * (uSunCol * sun * vSh.x * 1.6 + uSkyCol * sky * vSh.y * 1.3 + uGndCol * gnd * 0.5) / 3.14159265;
        // SNOW-MUD: SNOW IS A NEAR-LOSSLESS SCATTERER (single-scattering albedo ~1): the light that enters a snow cloud leaves it
        // everywhere - a multiple-scattering FILL (the sun's share the six-way bake's single scattering misses), then a faint
        // blue in what the sun does not reach (the sky's light in the shade). The stills of 13 Nov drew a dark slate cloud backlit
        col += vSnow * vCol * uSunCol * (0.35 + 0.4 * mean) * (0.6 + 0.4 * vSh.x) / 3.14159265;
        col *= mix(vec3(1.0), mix(vec3(0.92, 0.96, 1.05), vec3(1.0), clamp(sun * vSh.x * 1.4, 0.0, 1.0)), vSnow);
      } else if (kind > 0.5 && kind < 1.5) {
        // THE PUFF: a sphere's column, torn by the billow (two taps of the baked noise: density r, its normal gb)
        vec2 o = vec2(seed * 7.13, seed * 3.71) + vec2(age * 0.06, -age * 0.09);
        vec4 n1 = texture2D(uNoise, vUv * 0.6 + o);
        vec4 n2 = texture2D(uNoise, vUv * 1.45 + o.yx * 1.7 + 0.37);
        float n = n1.r * 0.62 + n2.r * 0.38;
        float th = sqrt(1.0 - d2);
        float dens = th * smoothstep(0.18, 0.8, n * (0.45 + 0.55 * th) + 0.3 * th);
        float tau = vTau * dens * 2.0 * uDens;
        a = 1.0 - exp(-tau);
        a *= smoothstep(-0.05 * vSv, 0.3 * vSv + 0.15, vGd);      // soft on the ground
        a *= smoothstep(0.0, 0.04, age);                           // born over a moment
        // lit as dust: the sphere's normal bent by the billow's
        vec3 N = normalize(vec3(q + (n1.gb * 2.0 - 1.0) * 0.7, th * 0.9 + 0.1));
        float ndl = dot(N, uSunV);
        // self-shadow: the dark side of a thick puff loses some sun (the depth the light crosses), a thin one is lit through;
        // dust is a bright scatterer (albedo ~0.95), so the light that crosses it forward still reaches the eye - the backlit
        // glow is the forward lobe below, only softened by the thickness (the bench, 9 Nov: a full shadow made backlit dust dark)
        float thick = clamp(vTau * 0.5, 0.0, 0.6);
        float sh = mix(1.0, smoothstep(-0.8, 0.6, ndl), thick);
        // Henyey-Greenstein toward the eye (V = +z in view): forward scatter when the sun is behind the dust; multiple
        // scattering in a thick puff flattens the lobe
        float cs = -uSunV.z, g = uG;
        float hg = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * cs, 1.5);
        float ph = min(uFwdMax, mix(hg, 1.0, clamp(vTau * 0.35, 0.0, 0.8)));
        float sky = 0.75 + 0.25 * N.y;
        float fwd = max(0.0, ph - 1.0);                            // the forward excess: through the puff, not off its lit side
        col = vCol * (uSunCol * (sh * (0.55 + 0.45 * max(0.0, ndl * 0.5 + 0.5)) + fwd * (1.0 - 0.4 * thick)) + uSkyCol * sky + uGndCol * 0.35 * (1.0 - N.y * 0.5)) / 3.14159265;
      } else if (kind > 5.5) {
        // SNOW-MUD: THE SPLAT - a blot of mud lying on the ground: an irregular outline (the edge torn by the angle's noise,
        // FINGERS when it landed fast), wet and glossy as it lands, drying duller and a shade lighter, then ERODED away
        // (alpha erosion: the thin parts go first - the scout's pitfall 4, no fade-out of a whole disc)
        float rr = sqrt(d2), ang = atan(q.y, q.x);
        float en = texture2D(uNoise, vec2(ang * 0.32 + seed * 5.1, seed * 3.3)).r;
        float fing = clamp((vSv - 3.0) / 8.0, 0.0, 1.0) * pow(max(0.0, sin(ang * (5.0 + floor(seed * 4.0)) + seed * 31.0)), 8.0);
        float edge = 0.5 + 0.35 * en + 0.35 * fing;
        float body = edge - rr * (1.0 + 0.5 * fing);
        float inn = texture2D(uNoise, q * 0.3 + vec2(seed * 7.7, seed * 2.9)).r;
        float E = smoothstep(0.45, 1.0, age) * 1.1;
        a = smoothstep(0.0, 0.06, body) * smoothstep(E, E + 0.12, inn * 0.8 + body * 1.2) * 0.9 * smoothstep(0.0, 0.01, age);
        float wet = 1.0 - smoothstep(0.0, uSplatDry, age);
        vec3 N = normalize(vUpV + vec3(texture2D(uNoise, q * 0.6 + seed).gb * 2.0 - 1.0, 0.0) * 0.25);
        float ndl = max(0.0, dot(N, uSunV));
        vec3 sc = vCol;                                            // (WS-246: its own earth, the vertex's)
        col = sc * mix(1.12, 0.78, wet) * (uSunCol * (0.2 + 0.8 * ndl) + uSkyCol) / 3.14159265;
        col += uSunCol * pow(max(0.0, dot(N, normalize(uSunV + vec3(0.0, 0.0, 1.0)))), 48.0) * 0.12 * wet * smoothstep(uMudVar.w, 2.0 * uMudVar.w, vPx);   // the wet gloss (WS-246: a splat big on screen only)
      } else if (kind > 2.5 && kind < 4.5) {
        // SNOW-MUD: SNOW'S OWN THROWN KINDS (drift 3, clump 4)
        float n1 = texture2D(uNoise, vUv * 0.5 + vec2(seed * 9.1, seed * 4.7) + age * 0.15).r;
        float life = 1.0 - smoothstep(0.75, 1.0, age);
        vec3 Ns = normalize(vec3(q, sqrt(max(0.0, 1.0 - d2))));
        if (kind < 3.5) {
          // DRIFT: a saltating streak - soft, thin, white, a SPARKLE now and then (an ice grain catching the sun)
          a = smoothstep(1.0, 0.0, d2) * 0.38 * vK * smoothstep(0.0, 0.12, age) * life;
          col = vCol * (uSunCol * 0.85 + uSkyCol) / 3.14159265;
          col += uSunCol * step(0.92, hsh(vec2(seed, floor(age * 24.0)))) * 0.8 * max(0.0, -uSunV.z * 0.5 + 0.5);
        } else {
          // CLUMP: a lump of snow off the plough - irregular, white, its shade blue
          float lump = 1.0 - 0.45 * n1;
          a = smoothstep(lump, lump - 0.25, d2) * 0.92 * vK * life;
          float ndl = dot(normalize(Ns + vec3(n1 - 0.5) * 0.6), uSunV) * 0.5 + 0.5;
          col = vCol * (uSunCol * (0.15 + 0.85 * ndl) + uSkyCol * vec3(0.9, 0.97, 1.1)) / 3.14159265;
        }
      } else {
        // WS-246 THE THROWN LUMP (grit 0, clod 2, drop 5, every class): a LIT SPRITE of a clod or a spatter cluster from the
        // debris atlas - its silhouette, its baked normal and cavity, no light baked in - turned with its tumble (a clod) or
        // laid head-first along its run (a drop: its tail is the blur's side), lit by the world's sun and sky as a matte
        // earth. Under a few pixels the shape would only alias: a soft round speck, its alpha its cover (the pixel floor's).
        // The wet sheen only on a wet lump big on screen (never a far speck: the sparks); no glint at all on dry earth.
        // (vLq, vUq: the sun and the up turned into the quad's orthonormal frame - unit already, constant over the quad)
        float life = 0.96 * vK * (1.0 - smoothstep(0.75, 1.0, age));
        vec3 N; float cav = 1.0, tx = smoothstep(1.8, 4.5, vPx);
        if (tx <= 0.0) {
          // A SPECK (under ~2 px): a soft round dot, lit as a little sphere - no atlas, no tumble, no sheen
          a = smoothstep(1.0, 0.25, d2) * life;
          N = normalize(vec3(q * 0.45, 0.75));
        } else {
          bool spat = kind > 4.5;
          float fr = floor(fract(seed * 7.77) * 8.0) + (spat ? 8.0 : 0.0);
          float spin = spat ? 0.0 : (fract(seed * 3.9) - 0.5) * 18.0 * age, cs = cos(spin), sn = sin(spin);
          vec2 qs = vec2(cs * q.x - sn * q.y, sn * q.x + cs * q.y);
          float mir = fract(seed * 5.3) > 0.5 ? -1.0 : 1.0; qs.y *= mir;
          vec4 D = texture2D(uDebris, tileD(qs * 0.5 + 0.5, fr));   // (mipless: a fetch in a branch is well defined)
          a = mix(smoothstep(1.0, 0.25, d2), D.a, tx) * life;
          if (a < 0.004) discard;
          vec2 nt = (D.rg * 2.0 - 1.0) * vec2(1.0, mir);
          vec2 nq = vec2(cs * nt.x + sn * nt.y, -sn * nt.x + cs * nt.y);   // (the tumble undone: the normal in the quad's frame)
          N = normalize(vec3(mix(q * 0.45, nq, tx), 0.75));
          cav = mix(1.0, D.b, tx);
        }
        float ndl = dot(N, vLq);
        float sky = clamp(0.62 + 0.38 * dot(N, vUq), 0.0, 1.0);
        // the earth's own subtle shading inside a lump: its cracks a little darker and warmer (damper soil), its crumbs as lit
        vec3 ec = vCol * mix(vec3(0.84, 0.8, 0.74), vec3(1.0), cav);
        col = ec * (uSunCol * clamp(ndl * 0.85 + 0.15, 0.0, 1.0) * cav + uSkyCol * sky * (0.55 + 0.45 * cav) + uGndCol * 0.25) / 3.14159265;
        float wet = 1.0 - vDry, sheen = smoothstep(uMudVar.w, 1.8 * uMudVar.w, vPx) * wet * wet;
        if (sheen > 0.0) col += uSunCol * pow(max(0.0, dot(N, normalize(vLq + vec3(0.0, 0.0, 1.0)))), 36.0) * 0.07 * sheen * cav;   // (the sheen's pow only where it shows)
      }
      a *= uOpacity;
      if (a < 0.004) discard;
      gl_FragColor = vec4(col, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  // ---- V2 THE SIX-WAY BAKE: a dust puff's volume over its life, lit from six directions, packed in two atlases ---------
  // (Unity's six-way smoke lighting: each direction's light in a channel - A: +x, +y, -z (from behind), coverage; B: -x,
  // -y, +z (from the eye's side). Made here once from code - lobes of billowing dust eroded by turbulence, young dense
  // and round, old torn and thin - no file, nothing to credit.) A volume N^3 a frame; the light's transmittance by running
  // sums along each axis; the eye's march along -z; per pixel, the light a scattering event sees, averaged over the
  // column (so a map is 0..1: lit fraction), and the column's coverage.
  let SIX = null;
  function sixWay(o) {
    o = o || {};
    const N = o.N || 52, PX = o.px || 64, F = o.frames || 16, C = o.cols || 4, R = Math.ceil(F / C), K = o.k || 18.0;
    let sd = (o.seed || 7) >>> 0;
    const rnd1 = () => { sd = (sd + 0x6D2B79F5) >>> 0; let t = sd; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const lobes = [];
    // a core and a ring of lobes in an oblate body (a dust puff is wider than tall, its lobes rolling outward)
    lobes.push({ c: [0, -0.08, 0], r: 0.62, out: [0, 0.2, 0] });
    for (let k = 0; k < 14; k++) {
      let x, y, z; do { x = rnd1() * 2 - 1; y = rnd1() * 2 - 1; z = rnd1() * 2 - 1; } while (x * x + y * y + z * z > 1);
      const d = Math.hypot(x, y, z) || 1;
      lobes.push({ c: [x * 0.62, y * 0.36, z * 0.62], r: 0.24 + 0.22 * rnd1(), out: [x / d, y / d * 0.5, z / d] });
    }
    const fbm = (x, y, z) => { let f = 0, a = 0.5, s = 1; for (let i = 0; i < 4; i++) { f += a * vn3(x * s + i * 19.1, y * s - i * 7.7, z * s + i * 3.3); a *= 0.5; s *= 2.03; } return f / 0.9375; };
    const W = C * PX, H = R * PX, outA = new Uint8Array(W * H * 4), outB = new Uint8Array(W * H * 4);
    const sig = new Float32Array(N * N * N), Lt = [0, 1, 2, 3, 4, 5].map(() => new Float32Array(N * N * N));
    const at = (x, y, z) => (z * N + y) * N + x, dl = 2 / N;
    const cols = new Float32Array(N * N * 7);      // per column: 6 maps + coverage
    const tauC = [];
    for (let f = 0; f < F; f++) {
      const t = F > 1 ? f / (F - 1) : 0;
      const ero = 0.2 + 0.75 * t, thin = 1 - 0.55 * t, rot = t * 1.1, cr = Math.cos(rot), sr = Math.sin(rot);
      for (let iz = 0; iz < N; iz++) for (let iy = 0; iy < N; iy++) for (let ix = 0; ix < N; ix++) {
        const px = (ix + 0.5) * dl - 1, py = (iy + 0.5) * dl - 1, pz = (iz + 0.5) * dl - 1;
        let sh = 0;
        for (const L0 of lobes) {
          const sp = 0.18 * t, cx = L0.c[0] + L0.out[0] * sp, cy = L0.c[1] + L0.out[1] * sp, cz = L0.c[2] + L0.out[2] * sp, rr = L0.r * (1 + 0.15 * t);
          const q = 1 - Math.hypot(px - cx, py - cy, pz - cz) / rr;
          if (q > sh) sh = q;
        }
        const rad = Math.hypot(px, py, pz);
        sh *= 1 - smooth(0.82, 0.99, rad);
        if (sh <= 0) { sig[at(ix, iy, iz)] = 0; continue; }
        // the churn: the noise's frame turns about the vertical and rolls outward with the frame
        const wx = cr * px + sr * pz, wz = -sr * px + cr * pz;
        const n = fbm(wx * 3.4 + t * 0.9, py * 3.4 - t * 0.6, wz * 3.4 + t * 0.5);
        const n2 = vn3(px * 11 + t * 3.1, py * 11 - t * 1.3, pz * 11);
        const d = sh - ero * (1 - n) * (1.25 - 0.6 * Math.min(1, sh * 2)) - 0.1 * (1 - n2);
        sig[at(ix, iy, iz)] = d > 0 ? d * K * thin : 0;
      }
      // the light's transmittance from each side: a running sum along the axis, half the voxel's own
      const run = (Li, axis, sign) => {
        for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) {
          let acc = 0;
          for (let s0 = 0; s0 < N; s0++) {
            const s1 = sign > 0 ? N - 1 - s0 : s0;
            const id = axis === 0 ? at(s1, a, b) : axis === 1 ? at(a, s1, b) : at(a, b, s1);
            const sv = sig[id] * dl;
            Li[id] = Math.exp(-(acc + 0.5 * sv)); acc += sv;
          }
        }
      };
      // Lt: 0 +x, 1 +y, 2 -z (behind), 3 -x, 4 -y, 5 +z (the eye's side)
      run(Lt[0], 0, 1); run(Lt[1], 1, 1); run(Lt[2], 2, -1); run(Lt[3], 0, -1); run(Lt[4], 1, -1); run(Lt[5], 2, 1);
      let tMax = 0;
      for (let iy = 0; iy < N; iy++) for (let ix = 0; ix < N; ix++) {
        let T = 1; const acc = [0, 0, 0, 0, 0, 0];
        for (let iz = N - 1; iz >= 0; iz--) {
          const id = at(ix, iy, iz), dt = sig[id] * dl;
          if (dt <= 0) continue;
          const w = T * (1 - Math.exp(-dt));
          for (let k = 0; k < 6; k++) acc[k] += w * Lt[k][id];
          T *= Math.exp(-dt);
        }
        const cov = 1 - T, o7 = (iy * N + ix) * 7;
        for (let k = 0; k < 6; k++) cols[o7 + k] = cov > 1e-4 ? acc[k] / cov : 0.5;
        cols[o7 + 6] = cov;
        const tc = -Math.log(Math.max(1e-6, T)); if (tc > tMax) tMax = tc;
      }
      tauC.push(tMax);
      // up-sample the N^2 columns to the frame's PX^2 (bilinear), into the atlases
      const tc0 = f % C, tr0 = Math.floor(f / C);
      for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) {
        const gx = clamp((x + 0.5) / PX * N - 0.5, 0, N - 1), gy = clamp((y + 0.5) / PX * N - 0.5, 0, N - 1);
        const x0 = Math.floor(gx), y0 = Math.floor(gy), x1 = Math.min(N - 1, x0 + 1), y1 = Math.min(N - 1, y0 + 1), fx = gx - x0, fy = gy - y0;
        const v = k => { const g00 = cols[(y0 * N + x0) * 7 + k], g10 = cols[(y0 * N + x1) * 7 + k], g01 = cols[(y1 * N + x0) * 7 + k], g11 = cols[(y1 * N + x1) * 7 + k];
          return (g00 * (1 - fx) + g10 * fx) * (1 - fy) + (g01 * (1 - fx) + g11 * fx) * fy; };
        const o4 = ((tr0 * PX + y) * W + tc0 * PX + x) * 4, edge = x === 0 || y === 0 || x === PX - 1 || y === PX - 1;
        const b = q => Math.round(clamp(q, 0, 1) * 255);
        outA[o4] = b(v(0)); outA[o4 + 1] = b(v(1)); outA[o4 + 2] = b(v(2)); outA[o4 + 3] = edge ? 0 : b(v(6));
        outB[o4] = b(v(3)); outB[o4 + 1] = b(v(4)); outB[o4 + 2] = b(v(5)); outB[o4 + 3] = 255;
      }
    }
    const sorted = tauC.slice().sort((a, b) => a - b), tauRef = Math.max(0.5, sorted[sorted.length >> 1]);
    // THE MASS, KEPT: a frame's mean drawn depth over the puff's disc (at the shader's zoom) against the 9 Nov disc's (a
    // sphere's column, 0.43 of its centre's over the quad) - the shader scales each frame by it, so the sprite redraws
    // where the dust is, never how much there is (the puff's own optical depth already thins with its age and size;
    // measured 10 Nov: unscaled, the sprite carried 0.6 of the mass young and 0.2 old - a faint cloud)
    const Z = o.zoom || 0.72, gain = [];
    for (let f = 0; f < F; f++) {
      const tc0 = f % C, tr0 = Math.floor(f / C); let sm = 0, nn = 0;
      for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) {
        const qx = (x + 0.5) / PX * 2 - 1, qy = (y + 0.5) / PX * 2 - 1; nn++;
        if (qx * qx + qy * qy > 1) continue;
        const ux = clamp(Math.floor((qx * 0.5 * Z + 0.5) * PX), 0, PX - 1), uy = clamp(Math.floor((qy * 0.5 * Z + 0.5) * PX), 0, PX - 1);
        const a = outA[((tr0 * PX + uy) * W + tc0 * PX + ux) * 4 + 3] / 255;
        sm += -Math.log(1 - Math.min(a, 0.995)) / tauRef;
      }
      gain.push(sm > 0 ? 0.43 / (sm / nn) : 1);
    }
    return { A: outA, B: outB, W, H, F, C, R, PX, tauRef, tauC, gain, zoom: Z };
  }
  // THE BILLOW TEXTURE: 128^2, tileable - fbm of value noise (four octaves) lifted by an inverted cellular term (the
  // rounded lobes of a dust cloud's edge), and the gradient's normal in g, b. Made once, here (no file, nothing to credit).
  function billow(N) {
    N = N || 128;
    const hsh = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 1013904223) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    const vn = (x, y, P, s) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const h = (a, b) => hsh(((a % P) + P) % P, ((b % P) + P) % P, s);
      return (h(ix, iy) * (1 - sx) + h(ix + 1, iy) * sx) * (1 - sy) + (h(ix, iy + 1) * (1 - sx) + h(ix + 1, iy + 1) * sx) * sy; };
    const cell = (x, y, P, s) => { const ix = Math.floor(x), iy = Math.floor(y); let d = 9;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cx = ix + i, cy = iy + j, wx = ((cx % P) + P) % P, wy = ((cy % P) + P) % P;
        const px = cx + hsh(wx, wy, s), py = cy + hsh(wx, wy, s + 7); d = Math.min(d, (px - x) * (px - x) + (py - y) * (py - y)); }
      return Math.sqrt(d); };
    const D = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N, v = y / N;
      let f = 0, amp = 0.5, fr = 4;
      for (let o = 0; o < 4; o++) { f += amp * vn(u * fr, v * fr, fr, 11 + o); amp *= 0.5; fr *= 2; }
      const c = 1 - Math.min(1, cell(u * 6, v * 6, 6, 3) * 1.1);
      D[y * N + x] = clamp(0.55 * f / 0.9375 + 0.45 * c, 0, 1);
    }
    const out = new Uint8Array(N * N * 4);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const d = D[y * N + x], gx = D[y * N + ((x + 1) % N)] - D[y * N + ((x + N - 1) % N)], gy = D[((y + 1) % N) * N + x] - D[((y + N - 1) % N) * N + x];
      const k = (y * N + x) * 4;
      out[k] = Math.round(d * 255); out[k + 1] = Math.round(clamp(0.5 - gx * 4, 0, 1) * 255); out[k + 2] = Math.round(clamp(0.5 - gy * 4, 0, 1) * 255); out[k + 3] = 255;
    }
    return { data: out, N };
  }
  // WS-246 THE DEBRIS ATLAS: the thrown lumps' shapes, made here once a page (no file, nothing to credit; ~5 ms warm). 4 x 4 frames of
  // 32 px: frames 0-7 CLODS - a crumbly lump of 2-4 fused, flattened, turned blobs, its surface broken by fine noise and
  // cracks; frames 8-15 SPATTER - a fat head drop toward +x and a tail of smaller drops behind it (the way a flung gob of
  // mud tears), joined by a thin neck. Per texel: r, g the surface normal's x, y (the sprite's frame, the eye along +z),
  // b the cavity (the cracks and the necks darker: self-occlusion, the one light a sprite may bake), a the cover - soft by
  // ~1 texel at the silhouette (mipless: LinearFilter, the shader draws a soft speck below ~2 px). Row 0 is v 0.
  let DEB = null;                                                   // (baked once a page: every batch shares it)
  function debrisAtlas(o) {
    o = o || {};
    const PX = o.px || 32, C = 4, F = 16, W = C * PX, out = new Uint8Array(W * W * 4);
    let sd = (o.seed || 11) >>> 0;
    const r1 = () => { sd = (sd + 0x6D2B79F5) >>> 0; let t = sd; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const H = new Float32Array(PX * PX), cover = new Float32Array(PX * PX), blur = new Float32Array(PX * PX);
    const shapes = [];
    for (let f = 0; f < F; f++) {
      const spat = f >= 8, blobs = [];
      if (!spat) {
        const nb = 2 + Math.floor(r1() * 3);
        for (let b = 0; b < nb; b++) {
          const a = r1() * 6.2832, d = b ? 0.26 + 0.18 * r1() : 0;   // (the lump fills ~0.85 of its quad's radius: the drawn size is the thrown one)
          blobs.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, rx: (b ? 0.4 : 0.66) * (0.85 + 0.3 * r1()), ry: (b ? 0.34 : 0.56) * (0.85 + 0.3 * r1()), th: r1() * 3.1416, h: 0.9 + 0.3 * r1() });
        }
      } else {
        const hr = 0.38 + 0.08 * r1(), hx = 0.5 - hr * 0.5;
        blobs.push({ x: hx, y: (r1() - 0.5) * 0.08, rx: hr * 1.08, ry: hr, th: 0, h: 1 });
        let x = hx - hr * 0.9, y = 0, r = hr * 0.62;
        const nt = 3 + Math.floor(r1() * 3);
        for (let k = 0; k < nt && x > -0.85; k++) {
          blobs.push({ x: x, y: y, rx: r * 1.5, ry: r * 0.42, th: 0, h: 0.45, neck: 1 });   // the neck toward the next drop
          x -= r * (1.1 + 0.9 * r1()); y += (r1() - 0.5) * 0.18; r *= 0.62 + 0.2 * r1();
          blobs.push({ x: x, y: y, rx: r, ry: r * (0.85 + 0.2 * r1()), th: 0, h: 0.85 });
        }
        for (let k = 0; k < 2; k++) { const a = 1.2 + r1() * 3.9, d = hr + 0.12 + 0.2 * r1(); blobs.push({ x: hx + Math.cos(a) * d, y: Math.sin(a) * d * 0.9, rx: 0.05 + 0.04 * r1(), ry: 0.05 + 0.04 * r1(), th: 0, h: 0.8 }); }   // a fleck or two flung beside it
      }
      shapes.push(blobs);
      const tear = spat ? 0.06 : 0.26;
      for (const B of blobs) { B.c = Math.cos(B.th); B.s = Math.sin(B.th); B.R = Math.max(B.rx, B.ry) * (1 + tear * 2) + 0.02; }   // (the box a blob's torn edge can reach)
      const zs = 1 + f * 3.7;
      for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) {
        const px = ((x + 0.5) / PX) * 2 - 1, py = ((y + 0.5) / PX) * 2 - 1;
        let h = 0, cv = 0, tn = NaN;
        for (const B of blobs) {
          const dx = px - B.x, dy = py - B.y;
          if (dx > B.R || dx < -B.R || dy > B.R || dy < -B.R) continue;
          const u = (B.c * dx + B.s * dy) / B.rx, v = (-B.s * dx + B.c * dy) / B.ry, q = 1 - u * u - v * v;
          if (q > 0) { const hh = Math.sqrt(q) * B.h * Math.min(B.rx, B.ry); if (hh > h) h = hh; }
          // the cover: the blob's edge torn by noise (a crumbly clod) or clean (a drop of wet mud); the noise once a pixel
          if (tn !== tn) tn = tear * (vn3(px * 6 + zs, py * 6, zs) - 0.5) * 2;
          const e = 1 - Math.sqrt(u * u + v * v) + tn;
          if (e > cv) cv = e;
        }
        const rad = Math.hypot(px, py);
        cv *= 1 - smooth(0.86, 0.97, rad);
        const i = y * PX + x;
        cover[i] = smooth(0, 0.11, cv);
        // the surface: fine crumbs and cracks on a clod, a smooth wet skin on a drop
        if (cover[i] <= 0 && h <= 0) { H[i] = 0; continue; }   // (bare: no surface to draw)
        H[i] = h + (spat ? 0.006 : 0.05) * (vn3(px * 9 + zs, py * 9 - zs, zs) - 0.5) + (spat ? 0 : 0.035 * (vn3(px * 19 - zs, py * 19, zs * 2) - 0.5));
        if (!spat) { const cr = Math.abs(vn3(px * 5.5 + zs * 2, py * 5.5, zs + 9) - 0.5); if (cr < 0.05) H[i] -= (0.05 - cr) * 0.6 * cover[i]; }   // the cracks
      }
      // the cavity: below its neighbourhood's mean (a 5 x 5 box) = occluded
      for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) {
        let m = 0, n = 0;
        for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const xx = x + i, yy = y + j; if (xx < 0 || yy < 0 || xx >= PX || yy >= PX) continue; m += H[yy * PX + xx]; n++; }
        blur[y * PX + x] = m / n;
      }
      const tc = f % C, tr = Math.floor(f / C), k = 1 / (2 / PX) * 0.9;   // (the slope's scale: height per texel, a little softened)
      for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) {
        const i = y * PX + x, xm = x > 0 ? x - 1 : 0, xp = x < PX - 1 ? x + 1 : x, ym = y > 0 ? y - 1 : 0, yp = y < PX - 1 ? y + 1 : y;
        let nx = -(H[y * PX + xp] - H[y * PX + xm]) * 0.5 * k, ny = -(H[yp * PX + x] - H[ym * PX + x]) * 0.5 * k, nz = 1;
        const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l;
        const cav = clamp(1 + (H[i] - blur[i]) * 9, 0.35, 1);
        const edge = x === 0 || y === 0 || x === PX - 1 || y === PX - 1;
        const o4 = ((tr * PX + y) * W + tc * PX + x) * 4;
        out[o4] = Math.round(clamp(nx * 0.5 + 0.5, 0, 1) * 255); out[o4 + 1] = Math.round(clamp(ny * 0.5 + 0.5, 0, 1) * 255);
        out[o4 + 2] = Math.round(cav * 255); out[o4 + 3] = edge ? 0 : Math.round(cover[i] * 255);
      }
    }
    return { data: out, W, PX, C, F, shapes };
  }
  // make(THREE, sys) -> { mesh, sync(camera, light), dispose() } - light: { sun: [x, y, z] (world, toward the sun), sunCol, skyCol, gndCol } (THREE.Colors)
  function make(THREE, sys, opts) {
    opts = opts || {};
    const n = sys.P.n + sys.G.n + (sys.S ? sys.S.n : 0) + (sys.FN ? sys.FN.n : 0);   // (SNOW-MUD: + the splats; WS-246: + a fan a wheel)
    const g = new THREE.InstancedBufferGeometry();
    const base = new THREE.PlaneGeometry(1, 1);
    g.setIndex(base.getIndex()); g.setAttribute('position', base.getAttribute('position')); g.setAttribute('uv', base.getAttribute('uv'));
    const pos = new Float32Array(n * 3), vel = new Float32Array(n * 3), A = new Float32Array(n * 4), B = new Float32Array(n * 4);
    const aP = new THREE.InstancedBufferAttribute(pos, 3), aV = new THREE.InstancedBufferAttribute(vel, 3), aA = new THREE.InstancedBufferAttribute(A, 4), aB = new THREE.InstancedBufferAttribute(B, 4);
    for (const at of [aP, aV, aA, aB]) at.setUsage(THREE.DynamicDrawUsage);
    const Cs = new Float32Array(n * 2), aC = new THREE.InstancedBufferAttribute(Cs, 2); aC.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iPos', aP); g.setAttribute('iVel', aV); g.setAttribute('iA', aA); g.setAttribute('iB', aB); g.setAttribute('iC', aC);
    g.instanceCount = 0;
    const bt = billow(128), tex = new THREE.DataTexture(bt.data, bt.N, bt.N, THREE.RGBAFormat);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.needsUpdate = true;
    // WS-246: the debris atlas (one 128^2 texture, made here; a 4th sampler on the same program)
    const da = DEB || (DEB = debrisAtlas()), dTex = new THREE.DataTexture(da.data, da.W, da.W, THREE.RGBAFormat);
    dTex.magFilter = THREE.LinearFilter; dTex.minFilter = THREE.LinearFilter; dTex.generateMipmaps = false; dTex.needsUpdate = true;
    const colV = CLASSES.map(k => new THREE.Vector3(CLS[k].col[0], CLS[k].col[1], CLS[k].col[2])), gotGround = new Uint8Array(CLASSES.length);
    // V2: the six-way atlases, shared by every batch. THE PAGE LOADS THEM SHIPPED (tools/dust_atlas_bake.js: two images
    // under media/tex/dust, decoded off the main thread - the bake is ~1 s, never paid at load); node, or a page without
    // the table (the bench), bakes here. Until both images are in, the puffs draw the 9 Nov way (uV2 0).
    const ATL = typeof DUST_ATLAS !== 'undefined' && DUST_ATLAS && typeof Image !== 'undefined' ? DUST_ATLAS : null;
    if (!SIX) {
      if (ATL) {
        const base = typeof FLYDIY_ASSET_BASE !== 'undefined' ? FLYDIY_ASSET_BASE : '';
        SIX = Object.assign({ shipped: true, imgs: [ATL.A, ATL.B].map(src => { const im = new Image(); im.decoding = 'async'; im.src = base + src; return im; }) }, ATL);
      } else { const t0 = Date.now(); SIX = sixWay(); SIX.ms = Date.now() - t0; }
    }
    const filt = t => { t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t; };
    const sixTex = k => {
      if (!SIX.shipped) { const t = filt(new THREE.DataTexture(SIX[k], SIX.W, SIX.H, THREE.RGBAFormat)); t.needsUpdate = true; return t; }
      const im = SIX.imgs[k === 'A' ? 0 : 1], t = filt(new THREE.Texture());   // (flipY: the baker wrote row H-1 first)
      const go = () => { t.image = im; t.needsUpdate = true; };
      if (im.complete && im.naturalWidth) go(); else im.addEventListener('load', go, { once: true });
      return t;
    };
    const texA = sixTex('A'), texB = sixTex('B');
    const sixReady = () => !SIX.shipped || (SIX.imgs[0].complete && SIX.imgs[0].naturalWidth > 0 && SIX.imgs[1].complete && SIX.imgs[1].naturalWidth > 0);
    const mat = MATLIB.make(THREE, 'shader', { vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
      uniforms: { uStretch: { value: 0.03 }, uMinNdc: { value: 0.0019 }, uNear: { value: 0 }, uCol: { value: colV }, uMud: { value: new THREE.Vector3(MUD_COL[0], MUD_COL[1], MUD_COL[2]) }, uSlush: { value: new THREE.Vector3(CLS.slush.col[0], CLS.slush.col[1], CLS.slush.col[2]) }, uSplatDry: { value: L.splatDry },
        uNoise: { value: tex }, uSunV: { value: new THREE.Vector3(0, 0, 1) }, uSunCol: { value: new THREE.Color(1, 1, 1) }, uSkyCol: { value: new THREE.Color(0.5, 0.6, 0.7) },
        uGndCol: { value: new THREE.Color(0.2, 0.18, 0.14) }, uOpacity: { value: 1 }, uG: { value: 0.6 }, uDens: { value: LOOK.dens }, uFwdMax: { value: LOOK.fwdMax },
        uSixA: { value: texA }, uSixB: { value: texB }, uV2: { value: LOOK.v2 && sixReady() ? 1 : 0 }, uLife: { value: sys.tier.life }, uTauRef: { value: SIX.tauRef }, uZoom: { value: SIX.zoom }, uGain: { value: SIX.gain.slice(0, 16).concat(Array(Math.max(0, 16 - SIX.gain.length)).fill(1)) },
        uAtlas: { value: new THREE.Vector4(SIX.C, SIX.R, SIX.F, SIX.PX) },
        // WS-246 (LOOK's, read every frame: the F9 rows move them live)
        uDebris: { value: dTex }, uMudDry: { value: new THREE.Vector3() }, uMudVar: { value: new THREE.Vector4() }, uStreak: { value: new THREE.Vector4() },
        uFan: { value: new THREE.Vector4() }, uLift: { value: LOOK.lift }, uTime: { value: 0 },
        uCabInv: { value: new THREE.Matrix4() }, uCabA: { value: new THREE.Vector4() }, uCabB: { value: new THREE.Vector4() },
        uCabG: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) } } }, 'fx / dust / six-way puffs');
    mat.toneMapped = true; mat.name = 'dust';
    const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.name = 'dust';
    const sunW = new THREE.Vector3();
    // the sort: live puffs and grit by their view depth, far first
    const keyD = new Float32Array(n), idx = new Uint32Array(n), order = [], SH = new Float32Array(sys.P.n * 2).fill(1);
    let nearS = 0;
    const api = {
      // B16: the cabin volume of the aeroplane flown (inv: world -> craft, a/b: CAB_VOL's two vec4, g: its 64 stations; null = none)
      cabin(v) { const U = mat.uniforms; if (v && v.inv) { U.uCabInv.value.copy(v.inv); U.uCabA.value.copy(v.a); U.uCabB.value.copy(v.b);
        if (v.g) U.uCabG.value.forEach((q, k) => q.fromArray(v.g, k * 4)); } else U.uCabB.value.set(0, 0, 0, 0); },
      mesh, material: mat, sys, cover: 0, drawn: 0,
      sync(camera, light) {
        const P = sys.P, G = sys.G, e = camera.matrixWorldInverse.elements, pm = camera.projectionMatrix.elements, p00 = pm[0], p11 = pm[5];
        // the look's knobs read every frame (the world editor's Ground FX section moves them live): the density, the backlit
        // cap, and a class's own colour where no drawn ground handed one in (or the look's "colour from the ground" is off)
        mat.uniforms.uDens.value = LOOK.dens; mat.uniforms.uFwdMax.value = LOOK.fwdMax;
        { const U = mat.uniforms, w = LOOK.mudWet, d = LOOK.mudDry;   // WS-246: the thrown lumps' look
          U.uMud.value.set(w[0], w[1], w[2]); U.uMudDry.value.set(d[0], d[1], d[2]); U.uMudVar.value.set(LOOK.mudVar, LOOK.mudHue, LOOK.mudGround, LOOK.glintPx);
          U.uStreak.value.set(LOOK.streakV, LOOK.streakMax, LOOK.shutter, LOOK.cullPx); U.uFan.value.set(LOOK.fanLen, LOOK.fanOpacity, LOOK.fanRise, LOOK.fanPx); U.uLift.value = LOOK.lift; U.uTime.value = sys.t; }
        for (let ci = 0; ci < colV.length; ci++) if (!LOOK.ground || !gotGround[ci]) { const c = CLS[CLASSES[ci]].col; colV[ci].set(c[0], c[1], c[2]); }
        let m = 0;
        for (let i = 0; i < P.n; i++) if (P.age[i] >= 0 && P.tau[i] >= L.tauMin) {
          const x = P.p[i * 3], y = P.p[i * 3 + 1], z = P.p[i * 3 + 2];
          keyD[m] = -(e[2] * x + e[6] * y + e[10] * z + e[14]); idx[m++] = i;
        }
        const nP = m;
        for (let q = 0; q < G.n; q++) if (G.age[q] < G.life[q]) {
          const x = G.p[q * 3], y = G.p[q * 3 + 1], z = G.p[q * 3 + 2];
          keyD[m] = -(e[2] * x + e[6] * y + e[10] * z + e[14]); idx[m++] = P.n + q;
        }
        const SP = sys.S, gN = P.n + G.n;                    // SNOW-MUD: the splats, sorted with the rest
        if (SP) for (let q = 0; q < SP.n; q++) if (SP.age[q] <= L.splatLife) {
          const x = SP.p[q * 3], y = SP.p[q * 3 + 1], z = SP.p[q * 3 + 2];
          keyD[m] = -(e[2] * x + e[6] * y + e[10] * z + e[14]); idx[m++] = gN + q;
        }
        const FN = sys.FN, sN = gN + (SP ? SP.n : 0);         // WS-246: the fans, sorted with the rest (at the tyre)
        if (FN && LOOK.fan) for (let q = 0; q < FN.n; q++) if (FN.I[q] > 0.01) {
          const x = FN.p[q * 3], y = FN.p[q * 3 + 1], z = FN.p[q * 3 + 2];
          keyD[m] = -(e[2] * x + e[6] * y + e[10] * z + e[14]); idx[m++] = sN + q;
        }
        order.length = m;
        for (let k = 0; k < m; k++) order[k] = k;
        order.sort((a, b) => keyD[b] - keyD[a]);
        // THE OVERDRAW BUDGET: far to near, the puffs' screen cover summed (screens); past the tier's, the near fade
        // moves out to there - smoothed, so a moving eye does not pop the near puffs
        let cov = 0, nearT = 0;
        const covMax = sys.tier.cover;
        for (let k = 0; k < m; k++) {
          const j = idx[order[k]];
          if (j >= P.n) continue;
          const d = keyD[order[k]];
          if (d <= 0.1) continue;
          const r = P.r[j], dd = Math.max(d, r), c = Math.PI * r * P.rv[j] * p00 * p11 / (dd * dd) / 4 * Math.min(1, P.tau[j] * 3 + 0.2);   // (an eye inside a puff: at most its screen)
          if (cov + c > covMax && !nearT) nearT = d + r;
          cov += c;
        }
        nearS += (nearT - nearS) * (nearT > nearS ? 0.25 : 0.05);
        mat.uniforms.uNear.value = nearS;
        api.cover = cov;
        // V2 THE CLOUD'S OWN SHADOW: each puff's sun and sky through the other puffs (a Gaussian puff's optical depth at
        // the ray's closest pass, summed over the puffs ahead along the light) - n^2 over the live puffs, a few 10k steps
        mat.uniforms.uV2.value = LOOK.v2 && sixReady() ? 1 : 0;
        if (LOOK.v2 && light && light.sun) {
          const sl = Math.hypot(light.sun[0], light.sun[1], light.sun[2]) || 1, sx = light.sun[0] / sl, sy = light.sun[1] / sl, sz = light.sun[2] / sl;
          for (let a = 0; a < nP; a++) {
            const i = idx[a], xi = P.p[i * 3], yi = P.p[i * 3 + 1], zi = P.p[i * 3 + 2];
            let ts = 0, tu = 0;
            for (let b = 0; b < nP; b++) {
              if (a === b) continue;
              const j = idx[b], dx = P.p[j * 3] - xi, dy = P.p[j * 3 + 1] - yi, dz = P.p[j * 3 + 2] - zi;
              const rho2 = P.r[j] * P.rv[j] * 1.2, d2 = dx * dx + dy * dy + dz * dz;
              const t1 = dx * sx + dy * sy + dz * sz;
              if (t1 > 0) { const q = (d2 - t1 * t1) / rho2; if (q < 6) ts += P.tau[j] * Math.exp(-q); }
              if (dy > 0) { const q = (d2 - dy * dy) / rho2; if (q < 6) tu += P.tau[j] * Math.exp(-q); }
            }
            const ks = P.cls[i] === 6 || P.cls[i] === 7 ? 0.3 : 1;   // (SNOW-MUD: ice scatters, it hardly absorbs - the light the cloud takes from one puff it gives to the next)
            SH[i * 2] = Math.exp(-0.9 * ts * ks); SH[i * 2 + 1] = Math.exp(-0.5 * tu * ks);
          }
        }
        // write the instances, far first
        let w = 0;
        for (let k = 0; k < m; k++) {
          const j = idx[order[k]];
          if (j < P.n) {
            pos[w * 3] = P.p[j * 3]; pos[w * 3 + 1] = P.p[j * 3 + 1]; pos[w * 3 + 2] = P.p[j * 3 + 2];
            vel[w * 3] = P.v[j * 3]; vel[w * 3 + 1] = P.v[j * 3 + 1]; vel[w * 3 + 2] = P.v[j * 3 + 2];
            A[w * 4] = Math.min(1, P.age[j] / Math.max(1, sys.tier.life)); A[w * 4 + 1] = P.r[j]; A[w * 4 + 2] = P.seed[j]; A[w * 4 + 3] = 1;
            B[w * 4] = P.tau[j]; B[w * 4 + 1] = P.gy[j]; B[w * 4 + 2] = P.cls[j]; B[w * 4 + 3] = P.rv[j];
            Cs[w * 2] = LOOK.v2 ? SH[j * 2] : 1; Cs[w * 2 + 1] = LOOK.v2 ? SH[j * 2 + 1] : 1;
            // (the age the shader reads for its fade-in is the puff's seconds / life: a puff is born over its first moment)
            A[w * 4] = P.age[j] < 0.5 ? P.age[j] * 0.08 : Math.min(1, 0.04 + P.age[j] / Math.max(1, sys.tier.life));
          } else if (j >= sN) {
            const q = j - sN;                                // WS-246: a fan (iVel the run's unit, iB.w its speed, iA.x its strength, iA.y the tyre)
            pos[w * 3] = FN.p[q * 3]; pos[w * 3 + 1] = FN.p[q * 3 + 1]; pos[w * 3 + 2] = FN.p[q * 3 + 2];
            vel[w * 3] = FN.u[q * 3]; vel[w * 3 + 1] = 0; vel[w * 3 + 2] = FN.u[q * 3 + 2];
            A[w * 4] = FN.I[q]; A[w * 4 + 1] = FN.R[q]; A[w * 4 + 2] = 0.13 + 0.217 * q; A[w * 4 + 3] = 7;
            B[w * 4] = 1; B[w * 4 + 1] = FN.p[q * 3 + 1]; B[w * 4 + 2] = FN.cls[q]; B[w * 4 + 3] = FN.V[q];
            Cs[w * 2] = 1; Cs[w * 2 + 1] = 1;
          } else if (j >= gN) {
            const q = j - gN;
            pos[w * 3] = SP.p[q * 3]; pos[w * 3 + 1] = SP.p[q * 3 + 1]; pos[w * 3 + 2] = SP.p[q * 3 + 2];
            vel[w * 3] = 0; vel[w * 3 + 1] = 0; vel[w * 3 + 2] = 0;
            A[w * 4] = SP.age[q] / L.splatLife; A[w * 4 + 1] = SP.s[q]; A[w * 4 + 2] = SP.seed[q]; A[w * 4 + 3] = 6;
            B[w * 4] = 1; B[w * 4 + 1] = -1e4; B[w * 4 + 2] = SP.cls[q]; B[w * 4 + 3] = SP.sp[q];
            Cs[w * 2] = 1; Cs[w * 2 + 1] = 1;
          } else {
            const q = j - P.n;
            pos[w * 3] = G.p[q * 3]; pos[w * 3 + 1] = G.p[q * 3 + 1]; pos[w * 3 + 2] = G.p[q * 3 + 2];
            vel[w * 3] = G.v[q * 3]; vel[w * 3 + 1] = G.v[q * 3 + 1]; vel[w * 3 + 2] = G.v[q * 3 + 2];
            A[w * 4] = G.age[q] / G.life[q]; A[w * 4 + 1] = G.s[q] * (G.kind[q] === 0 || G.kind[q] === 3 ? LOOK.gritSize : LOOK.clodSize); A[w * 4 + 2] = G.seed[q]; A[w * 4 + 3] = G.kind[q];
            B[w * 4] = 1; B[w * 4 + 1] = -1e4; B[w * 4 + 2] = G.cls[q]; B[w * 4 + 3] = 0;
            Cs[w * 2] = 1; Cs[w * 2 + 1] = 1;
          }
          w++;
        }
        g.instanceCount = w; api.drawn = w;
        mesh.visible = w > 0;
        if (w) { aP.needsUpdate = true; aV.needsUpdate = true; aA.needsUpdate = true; aB.needsUpdate = true; aC.needsUpdate = true;
          aP.addUpdateRange && (aP.clearUpdateRanges(), aP.addUpdateRange(0, w * 3)); aV.addUpdateRange && (aV.clearUpdateRanges(), aV.addUpdateRange(0, w * 3));
          aA.addUpdateRange && (aA.clearUpdateRanges(), aA.addUpdateRange(0, w * 4)); aB.addUpdateRange && (aB.clearUpdateRanges(), aB.addUpdateRange(0, w * 4)); }
        if (light) {
          sunW.set(light.sun[0], light.sun[1], light.sun[2]).normalize().transformDirection(camera.matrixWorldInverse);
          mat.uniforms.uSunV.value.copy(sunW);
          if (light.sunCol) mat.uniforms.uSunCol.value.copy(light.sunCol);
          if (light.skyCol) mat.uniforms.uSkyCol.value.copy(light.skyCol);
          if (light.gndCol) mat.uniforms.uGndCol.value.copy(light.gndCol);
        }
        return w;
      },
      // the dust of class ci takes this ground's colour (linear rgb of the drawn surface; albedoFrom's lift and range)
      setGround(ci, rgb) { const c = albedoFrom(rgb, ci), v = colV[ci]; if (!c || !v) return false; v.set(c[0], c[1], c[2]); gotGround[ci] = 1; return true; },
      dispose() { g.dispose(); mat.dispose(); tex.dispose(); texA.dispose(); texB.dispose(); dTex.dispose(); },
    };
    return api;
  }

  const random = fn => { rnd = typeof fn === 'function' ? fn : Math.random; };
  const DUST = { makeSystem, step, sources, make, random, slipAt, SL, emitPuff, emitGrit, billow, sixWay, debrisAtlas, eddyAt, albedoFrom, LOOK, CLASSES, CLS, TIERS, TIER_OF, L, dryK, utK, GLSL: { vert: VERT, frag: FRAG } };
  if (typeof window !== 'undefined') window.DUST = DUST;
  if (typeof module !== 'undefined' && module.exports) module.exports = DUST;
})();
