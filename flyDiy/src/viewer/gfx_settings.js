// gfx_settings.js - GRAPHICS SETTINGS (G286)
//
// The menu a PC game has: a PRESET and, under it, the handful of options a
// player expects - not the F8 developer panel, which lists every dial the
// world publishes and owns nothing. This one owns a SAVED CHOICE
// (localStorage 'flydiy.gfx') and applies it the moment the world exists,
// before the first chunk of forest is planted, so a machine that cannot
// afford the forest never draws it dense. Spec:
// futureDesigns/GRAPHICS-SETTINGS-2026-09-12.md.
//
// Everything it drives is a live handle the world already publishes -
// FLYDIY_AA, TREE_FILL, TREE_LOD, WORLD_RIG, WORLD.sun - so applying a
// setting is the same act a console or the F8 panel performs. Every option
// is a NAMED STEP rather than a slider, because a step can be measured and
// written down (tools/tree_perf.js; the numbers are in the option labels).
//
// NOTHING NEEDS A RESTART. Each option takes effect live; three of them
// cost a moment when changed and the note under the menu says so: the AA
// tier reallocates its render target (one frame), a density change
// re-streams the forest around you (~10 s of chunks arriving), shadows
// on/off recompiles the lit materials (a short hitch).
//
// Hosted by both rails: app.js's flight rail and editor.js's shed rail each
// call GFX.mount(body, helpers) with their own row / pills / note builders,
// so the menu wears each screen's typography and neither screen holds any
// of its state.
(function () {
  'use strict';
  const W = (typeof window !== 'undefined') ? window : null;
  // the light experience's name, as the player reads it (profile.js EXP, the one place; the user 22 Dec: no "phone" for it)
  const LAB = (W && W.PROFILE && W.PROFILE.EXP && W.PROFILE.EXP.phone) || 'the light experience';
  if (!W) return;
  const KEY = 'flydiy.gfx';
  // (G3240 NAMES) the town's shown name is the names table's (src/core/01_names.js, in the BOOT block); a sandbox without it says 'the town'
  const TOWN_NAME = (typeof GAME_NAMES !== 'undefined' && GAME_NAMES.town) || 'the town';
  // THE RIGS (G528): a headless or driven browser - the gates, frame_perf, the scratch rigs - measures a FIXED frame; the
  // auto scale, when a player picked it, stands down there unless the URL asks (?autoscale=1)
  // (G1210: welcome.js, evaluated first, asks the same question of the same navigator - its answer when it is there)
  const RIG = W.WELCOME && typeof W.WELCOME.RIG === 'boolean' ? W.WELCOME.RIG
    : !!(W.navigator && (W.navigator.webdriver || /HeadlessChrome/.test(W.navigator.userAgent || '')));
  const FORCE = k => !!(W.location && new RegExp('[?&]' + k + '=1').test(W.location.search || ''));
  // THE SOFTWARE RUNG (G1460, SOFT-GPU): the card welcome.js probed is a software renderer (SwiftShader - every cloud
  // session's headless Chromium -, llvmpipe, the Basic Render Driver). It is a rung UNDER potato, not a sixth preset:
  // potato's options when nothing was chosen, plus the boot's longer watchdogs (boot.js) and the frame's software
  // fallbacks (app.js / hangar.js / render_world.js ask GFX.soft()). On a graphics card it is false and none of it runs:
  // the presets, their resolved options and every program key are the ones they were (GATE GFX holds it).
  // ?soft=1 turns it on over a real card (A0's A/B on the box), ?soft=0 off over a software one.
  const SOFT = !/[?&]soft=0(&|$)/.test((W.location && W.location.search) || '') && (FORCE('soft') || !!(W.WELCOME && W.WELCOME.SOFT === true));

  // ---- the options: named steps over the handles ---------------------------
  const OPTIONS = [
    // THE FRAME RATE (G586): the cap the frame clock (app.js FLYDIY_PACE) renders at - the game's time runs on
    // the wall clock at every one of them. `free`: not a picture's, so picking one does not make the preset 'custom'.
    // G1295 (EVEN-30, the user, 2026-10-03: "an even 30, evenness matters more than fps"): its DEFAULT follows the preset -
    // a hard 30 on every preset but ultra (FPS_OF), until the player picks a frame rate (fpsOwn: kept from then on)
    { k: 'fps', label: 'frame rate', free: true, steps: [
        { v: 'auto', label: 'auto', why: 'held at 60 fps while the frame can, 30 when it cannot (three readings over 18.5 ms; a hitch is not a reading), back to 60 when a trial holds (tried every 5-30 s while the work fits 60) - the default on ultra' },
        { v: 60, label: '60', why: 'capped at 60 fps' },
        { v: 30, label: '30', why: 'capped at 30 fps: every frame the same length, two physics steps each - the even frame, the default on every preset but ultra' },
        { v: 'off', label: 'uncapped', why: 'every refresh of the screen drawn (a 144 Hz screen draws up to 144)' } ] },
    // STEADY-20 (the user, 14 Dec): under the 30 cap, a machine that misses most refreshes (33 / 50 / 33 / 50 ms - a judder at
    // 22-24 fps) runs an even 20 instead, and tries 30 again (app.js FLYDIY_PACE, STEADY-20). `free`: not the picture's
    { k: 'steady', label: 'steady 20', free: true, steps: [
        { v: 'on',  label: 'on', why: 'at the 30 cap, when most frames miss 33 ms for 10 s, every frame is held to 50 ms (an even 20) instead of 33 / 50 by turns; 30 is tried again after 10 s, doubling to 5 min - the default' },
        { v: 'off', label: 'off', why: 'the 30 cap stays: frames that miss 33 ms show at 50, the others at 33' } ] },
    // EVEN-WAIT's row (the user, 16 Dec: "make it an option in the graphics, so I can test without the flag"): app.js PACE.waitMs. Off by
    // default until the user has judged it on their screen; ?evenwait=1 still turns it on (apply leaves the flag alone until the row is picked)
    { k: 'evenwait', label: 'smoother timing', free: true, def: 'off', steps: [
        { v: 'off', label: 'off', why: 'under the 30 cap a frame that just misses the screen\u2019s beat is shown one beat late - the default' },
        { v: 'on',  label: 'on', why: 'under the 30 cap the next frame is started on time instead of one screen beat late, so the frames are spaced more evenly; nothing changes at 60 or uncapped' } ] },
    { k: 'aa', label: 'anti-aliasing', steps: [
        { v: 'off',  label: 'off', why: 'the canvas’s 4x MSAA, none under the clouds - the cheapest frame' },
        { v: 'msaa2', label: 'light', why: '2x MSAA in the target - Retro\u2019s default (the user 25 Dec: about 1.8 ms less a frame than soft on a GTX 1060)' },
        { v: 'msaa4', label: 'soft', why: '4x MSAA in the target (G1250: half the 8x memory)' },
        { v: 'msaa', label: 'smooth', why: '8x MSAA' },
        { v: 'full', label: 'smoothest', why: '8x MSAA and a 1.25x supersample - the dearest frame' },
        // AA-AUTO (G4181; the user 15 Dec ~11:50: "yes, 4x auto on gamer at 5K, keep 8x selectable"): gamer's own step. 8x on a screen up to
        // 2560 x 1440 pixels, 4x above it (AA_AUTO_PX: 3440 x 1440, 4K, 5120 x 1440) - at 5120 x 1440 4x is 3.9 ms of GPU less in flight
        // (RTX 3080, tw_ski, 15 Dec ABBA: 47.6 -> 43.7 ms), in the shed 0.1. 'smooth' picked stays 8x on any screen (a custom mix)
        { v: 'auto', label: 'auto', why: '8x MSAA on a screen up to 2560 x 1440 pixels, 4x above it (ultrawide, 4K, 5K: about 4 ms less a frame at 5120 x 1440) - gamer\u2019s default; pick smooth for 8x on any screen' } ] },
    // THE RENDER SCALE (PERF 2026-09-23): the scene drawn at a fraction of the screen's pixels and enlarged
    // (aa_resolve.js, bicubic). The frame is fill-bound: on the 3080 the default preset is 16-23 ms at 1080p
    // and 38-50 ms at 5120x1440 - the pixels, not the content, decide the frame rate on a big screen.
    { k: 'scale', label: 'render scale', steps: [
        { v: 1,    label: '100 %', why: 'every pixel of the screen drawn' },
        { v: 0.85, label: '85 %', why: 'the scene at 85 % of the screen and enlarged - 72 % of the pixels' },
        { v: 0.75, label: '75 %', why: '56 % of the pixels: a big screen at a playable rate' },
        { v: 0.67, label: '67 %', why: '45 % of the pixels' },
        { v: 0.5,  label: '50 %', why: 'a quarter of the pixels - an old or integrated card on a big screen' },
        { v: 'auto', label: 'auto', why: 'adaptive: held at 60 fps, 100 % down to 50 % as the frame needs, and only where the pixels are the cost (a step that does not pay is taken back) - aa_resolve.js AUTO. Off by default: the player turns it on' } ] },
    { k: 'density', label: 'forest density', steps: [
        { v: 100, label: 'sparse', why: 'a tree every 10.2 m at most - 95 a hectare' },
        { v: 128, label: 'normal', why: 'a tree every 8 m at most - 156 a hectare' },
        { v: 160, label: 'dense', why: 'a tree every 6.4 m at most - 244 a hectare (a young spruce stand); the card holds ~4x the trees of sparse' },
        { v: 200, label: 'very dense', why: 'a tree every 5.1 m at most - 380 a hectare; the biome’s own count caps it below this, the card’s memory above it' } ] },
    // G1110 (TREES-NEAR, the user 2026-09-30: "almost all camera positions give the model plus a dotted transition
    // sprite ... we need to see the full mesh a little further"): each step is its edges AND its dither window (BANDS)
    { k: 'bands', label: 'forest detail', steps: [
        { v: 'near', label: 'impostors', why: 'the full tree to 10 m, its light rung to 30 m, pictures of trees beyond - in flight nearly every tree is a picture (2 triangles), which is what buys the density' },
        { v: 'minimum', label: 'close trees', why: 'the full tree to 30 m, its light rung to 60 m, pictures beyond: the trees by the aeroplane whole, the rest pictures - the cheaper step toward near trees' },
        { v: 'mid',  label: 'near trees', why: 'the full tree to 50 m, its light rung to 120 m, pictures beyond: the trees round the aeroplane and a close camera are whole trees, the stands you fly over pictures' },
        { v: 'mid80', label: 'near trees, light edge', why: 'the full tree to 50 m, its light rung to 80 m, its half-foliage rung to 120 m, pictures beyond: as near trees, for fewer triangles in a forest' },
        { v: 'far',  label: 'real trees', why: 'real trees to 270 m (the bands before 2026-09-21); the frame is 1.3-2x dearer in a dense stand' } ] },
    { k: 'shadows', label: 'shadows', steps: [
        { v: 'off',   label: 'off', why: 'no shadow at all' },
        { v: 'near',  label: 'near', why: 'the aeroplane and what stands near it (its own map); the world beyond casts none' },
        { v: 'full',  label: 'full', why: 'a 2048 map, and the far stands shade the ground' },
        { v: 'ultra', label: 'ultra', why: 'a 4096 map, and the far stands shade the ground' } ] },
    { k: 'canopy', label: 'forest floor', steps: [
        { v: 'off', label: 'off', why: 'the ground under a stand is lit like a field' },
        { v: 'on',  label: 'on', why: 'the ground under the crowns is in their shade' } ] },
    // THE SKY'S OWN (S7): the sun's glare (the corona in the sky and the flare over the frame) and
    // the mist (the day's humidity as a ground layer) - each off or on; the dials are F8's
    { k: 'glare', label: 'sun glare', steps: [
        { v: 'off', label: 'off', why: 'no corona, no flare' },
        { v: 'on',  label: 'on', why: 'the corona round the sun and a flare over the frame, hidden behind the wing and the hills' } ] },
    // THE WIND IN THE TREES (CLIMATE K4): a uniform-only bend on the leaves, the
    // cover's tufts and the impostor cards - no second program, no attribute, no
    // sampler; `off` is a zero gain in the same shader.
    { k: 'sway', label: 'wind sway', steps: [
        { v: 'off', label: 'off', why: 'the vegetation stands still whatever the wind' },
        { v: 'on',  label: 'on', why: 'leaves, tufts and far cards lean and flutter with the wind' } ] },
    // F1: the renderer stops drawing what the weather has already swallowed. `full` is the old
    // behaviour for anyone who would rather pay than ever risk a cut.
    { k: 'drawDist', label: 'draw distance', steps: [
        { v: 'vis',  label: 'by visibility', why: 'the far plane and the far terrain follow what the mist and the air actually let through (a foggy day is the CHEAP day: -45 % at the stand)' },
        { v: 'full', label: 'always full', why: 'draw to 100 km whatever the weather' } ] },
    // THE TERRAIN'S GEOMETRIC ERROR (PERF 2026-09-23): the ring and the far terrain drawn at the coarsest mesh whose
    // height error stays under this many pixels. At 8x MSAA the sub-pixel chords of rough ground cost by their COUNT,
    // not their pixels (each one that lands on a sample shades the ground's whole splat in a 2x2 quad): 2 px is
    // ~2-3 ms of the frame at 300 m on Jolene, 3 px ~4 ms; 'exact' is the picture as it was
    // THE GROUND'S BLEND (PERF 2026-09-23): a terrain type mixes 2-3 texture sets in blotches (grass giving way to
    // rock, mud to moss), each hex-tiled, colour + normal - the dearest pixels of the frame. Past the detail fade
    // (~900 m) a blotch is a few pixels: 'lean far' draws one set there (8 ms of 44 at 300 m on the wide screen)
    { k: 'ground', label: 'ground textures', steps: [
        // THE FIVE (the user, 19 Dec: "plain - quick + - texture new - lean far - full renamed as lowest - low - medium - high - highest"): the ids
        // stay; 'lean' and 'quick' left the menu (a saved pick moves once, pv 18). Card ms on a 3080 at 1440p, three places at home, 19 Dec:
        // 13.2 / 13.1 / 12.9 / 17.2 / 17.1 (lean 14.4, quick 12.6)
        // (the user's ladder, A0 9 Dec: TERRAIN STEP 0 = plain, 1 = quick, 2 = quick+, 3 = today's look - full / lean far / lean by preset)
        { v: 'full', label: 'highest', why: 'every ground type blends its 2-3 textures, with their relief, at every distance' },
        { v: 'far1', label: 'high', why: 'the same near you, one texture a ground type past ~400 m' },
        // ('lean': one set per terrain type everywhere; out of the menu since 19 Dec)
        // G1521 (POTATO-DEEP, the user on the GTX 660: "detailed ground textures were still present" - 'lean' is the same
        // splat program with one set a type: the 5 x 5 code vote, hex-tiled colour + normal fetches, the IBL'd roughness)
        // TERRAIN STEP 1 (the user 8 Dec, 20:35: S0.1 'ok for the performance and should be kept in the ladder'): the ground v2 program
        // (ground_v2.js, the strip 'v2s0') - each type's plain colour near and far, one texture's grain near; 1-2 ms where lean is 4-9
        // TERRAIN STEP 2, its first piece (the user 9 Dec: "the little patches breaking the full uniformity"): v2 stage 1 (the
        // strip 'v2s1') - S0.1 plus the splat's own breakup on the plain colours: each type's sets mixed by the fields' mask, its
        // hue / brightness vary; noise in registers, no fetch more (every set near and far: the blend's depth costs nothing here)
        // TERRAIN STEP 2, textured (the user 9 Dec: "what's the best we can do with textures? ... we need to have a level doing that"):
        // v2 stage 2 (the strip 'v2s2') - quick+ with the dominant type's texture in its own colours near (the same 3 fetches at
        // the 256 px level, no normal map, no 5 x 5 vote, no second set's texture): the textures back at quick+'s cost
        { v: 'v2c', label: 'medium', why: 'one texture a ground type in its own colours, near and far, no relief - about a quarter less work for the graphics card than high' },
        { v: 'v2b', label: 'low', why: 'each ground type in soft patches of colour with a light grain - fewer textures to load than medium' },
        // ('quick', v2: one colour a ground type with a light grain; out of the menu since 19 Dec)
        { v: 'plain', label: 'lowest', why: 'no ground textures: the satellite colour with a fine grain - the quickest to load' } ] },
    { k: 'terrain', label: 'terrain detail', steps: [
        { v: 1, label: 'exact', why: 'every ridge and bank to a pixel (the whole ring, the far terrain at 1 px)' },
        { v: 2, label: 'fine', why: 'the terrain within 2 px of its true shape - a far ridge may shift by a pixel as you fly' },
        { v: 3, label: 'coarse', why: 'within 3 px - the far ground visibly re-cuts as you fly; for cards that need the time' },
        { v: 6, label: 'rough', why: 'within 6 px - the far ridges re-cut as you fly, the near ground as it was: 9-14 % fewer triangles a frame than coarse on Jolene (potato, laptop - G1525)' } ] },    { k: 'mist', label: 'mist', steps: [
        { v: 'off',   label: 'off', why: 'no ground mist whatever the day' },
        { v: 'on',    label: 'flat', why: 'the day’s humidity as one level layer over the world (the closed form: no cost)' },
        { v: 'land',  label: 'on the land', why: 'the layer lies in the valleys and on the water instead of at one altitude (F2: a short march, a few tenths of a ms)' },
        { v: 'banks', label: 'patchy', why: 'and it thins and thickens in banks that drift downwind - a face you fly into' } ] },
    // FOREST-MIST (2026-11-10, futureDesigns/FOREST-MIST-STUDY-2026-11.md): pockets of mist caught in the forest and the
    // valleys, driven by the season's plan and the day (forest_mist.js). Its code is compiled in at the page's start, so
    // turning it ON reloads the page; OFF takes effect at once (the pockets' lane) and compiles it out from the next start.
    // A FREE row (like the towns): no preset names it - the desktop presets are frozen (GATE GFX, the user's rule) - and it
    // is OFF until the player turns it on, or until A0's box has timed it and a preset takes it (the study SS6-7).
    { k: 'fmist', label: 'forest mist', free: true, reload: true, def: 'on', steps: [   // ON by default (the user, 10 Nov ~20:55)
        { v: 'off', label: 'off', why: 'no pockets of mist in the forest and the valleys' },
        { v: 'on',  label: 'on', why: 'pockets of mist in the valleys and on the wet forest at dawn, after rain and under a low cloud base, as the weather brings them - RELOADS the page' } ] },
    // THE CLOUDS (C1): the volumetric layer, marched at half or full resolution
    { k: 'clouds', label: 'clouds', steps: [
        { v: 'off',  label: 'off', why: 'a clear sky whatever the day' },
        { v: 'half', label: 'half', why: 'the layer marched at half resolution (the cost of a few ms)' },
        { v: 'full', label: 'full', why: 'every pixel marched - for screenshots and the strongest cards' } ] },
    // THE RAIN (RAIN step 1, LOOK-1, 16 Nov): the streaks round the eye (src/viewer/rain.js) - nothing is made or drawn on a dry day.
    // FREE (the presets stay as shipped, GATE GFX 10): 'auto' is lean on laptop / potato / retro (a phone draws laptop), full above
    { k: 'rain', label: 'rain', free: true, def: 'auto', steps: [
        { v: 'off',  label: 'off', why: 'no falling rain drawn (the sky, the ground and the sound still know it rains)' },
        { v: 'auto', label: 'auto', why: 'lean on the light presets (laptop, potato, retro), full above' },
        { v: 'lean', label: 'lean', why: 'the streaks round you in two boxes (4 000 drops at full rain)' },
        { v: 'full', label: 'full', why: 'three boxes, near to 30 m (18 000 drops at full rain)' } ] },
    // THE POST PASSES (POST-FX study, 2026-09-21; src/viewer/post_fx.js): six switches, every
    // one OFF in every preset - the user's ruling: "ensure we can perfectly operate as of today
    // when turning the post fx off". Each is a pass over the resolved frame, in display space,
    // after the resolve; the cost of each is the F8 panel's readout and tools/frame_perf.js's.
    { k: 'bloom', label: 'bloom', steps: [
        { v: 'off',    label: 'off', why: 'no glow - the frame as resolved' },
        { v: 'soft',   label: 'soft', why: 'the brightest pixels (the sun, lamps, highlights) bleed a little - a five-level pyramid, about a millisecond' },
        { v: 'strong', label: 'strong', why: 'a wider, stronger glow from a lower threshold' } ] },
    { k: 'look', label: 'look', steps: [
        { v: 'off',    label: 'off', why: 'the tone curve alone' },
        { v: 'punchy', label: 'punchy', why: 'a little more contrast and saturation' },
        { v: 'soft',   label: 'soft', why: 'lifted blacks, a gentler contrast' },
        { v: 'faded',  label: 'faded', why: 'lifted blacks, muted colour, a warm cast - a print' } ] },
    { k: 'lens', label: 'lens', steps: [
        { v: 'off',                  label: 'off', why: 'no vignette, no colour fringe' },
        { v: 'vignette',             label: 'vignette', why: 'the corners darkened' },
        { v: 'vignette+aberration',  label: 'vignette + fringe', why: 'the corners darkened and a small chromatic fringe toward the edge' } ] },
    { k: 'rays', label: 'sun rays', steps: [
        { v: 'off', label: 'off', why: 'no shafts' },
        { v: 'on',  label: 'on', why: 'light shafts from the sun through the frame, hidden where the wing or the hills hide the sun - half resolution' } ] },
    // (the 'ao' row - a screen-space ambient occlusion - removed: WS-249 (the user 7 Dec: "remove the ambient occlusion option from the graphic options, it fails"); a saved 'ao' is no option any more and is dropped)
    { k: 'eye', label: 'auto exposure', steps: [
        { v: 'off', label: 'off', why: 'the day’s exposure schedule alone' },
        { v: 'on',  label: 'on', why: 'the exposure follows the frame’s brightness, within a stop and a half of the schedule' } ] },
    // THE ROAD FURNITURE (2026-09-22): the W-beam guardrails the roads raise where the ground falls
    // away past the shoulder and on the outside of a tight bend (src/viewer/guardrail.js). The switch
    // hides them - nothing is rebuilt, so it is free either way.
    // THE TWO ROWS THE LOW TIERS NEEDED (G570, 2026-09-24): what the frame costs since the town and the ground's cover -
    // the cover ring's rocks, debris and shrubs (~1 600 draws at the stand with their shadows) and the premises' houses
    // GRASS-CARDS (G4180; the user 17 Nov: "d is best looking. Maybe a ladder D -> B -> B phone?"): THE MOWN GRASS'S LADDER - the
    // bench's grass cards on every mown band, apron, verge and grass strip (cover_ring layer 'lawn'), its own row so the phone's
    // preset (laptop: ground cover off) can still have it. off = no cards: the mown ground keeps the field's short tufts where
    // the ground cover row has them (none on the laptop / potato presets)
    // A FREE ROW (the desktop presets stay as train 31 shipped them - GATE GFX 10, the user's rule): 'auto' picks the rung by the
    // preset (LAWN_OF), a player's own pick is kept
    { k: 'lawn', label: 'mown grass', free: true, def: 'auto', steps: [
        { v: 'auto',  label: 'auto', why: 'by the graphics preset: dense on ultra, off on every other and on a custom mix - pick dense, lawn or near here' },
        { v: 'D',     label: 'dense', why: 'cards 10 cm tall, 300 a square metre, to 20 m: the lawn at its best (ultra)' },
        { v: 'B',     label: 'lawn', why: 'cards 8 cm tall, 150 a square metre, to 40 m: a little lighter, farther' },
        { v: 'phone', label: 'near', why: 'the dense lawn to 12 m only: the lightest of the three' },
        { v: 'off',   label: 'off', why: 'no cards: the short grass tufts of the ground cover row, or bare ground where that row is off' } ] },
    // FAR STRIPS (PAV-FAR-LOD, A0 9 Dec, the w15 bench: the strips' ribbons 5.4 M triangles at the taxi). A FREE row, no preset
    // sets it; 'coarse' draws a strip past ~900 m on its unrefined rows (render_world STRIPLOD), live - nothing reloads. The strip
    // you stand on and the wheels never change. 'auto' by default (AFB39, A0 10 Dec): the same, only past the distance where it
    // cannot be seen (5 km, further when the view is zoomed in). The ROADS ride the same row (ROAD-FAR-LOD, A0 12 Dec: one law):
    // the merged road mesh on fewer rows past 450 m under 'coarse', past 450 m x the view's factor under 'auto' (pavement.js ROADLOD)
    { k: 'pavlod', label: 'far strips and roads', free: true, def: 'auto', steps: [
        { v: 'auto',   label: 'auto', why: 'full relief wherever you could see it; only strips kilometres away, and roads past a few hundred metres, are drawn simpler' },
        { v: 'full',   label: 'full', why: 'every strip’s and road’s surface at its full relief at any distance' },
        { v: 'coarse', label: 'coarse', why: 'a strip past ~900 m and a road past ~450 m drawn on coarse rows (bumps and ruts flattened, colours and marks the same): fewer triangles far off' } ] },
    // PAVE-MIN (15 Dec): how much of the loose surfaces' relief the road and runway
    // program draws - pavement.js DETAIL_CUT cuts whole functions out of the shader text, so the program links faster (offline on a 3080:
    // full ~48 s, low 25.8, min 16.6). VISUAL ONLY: the wheels feel every rut and hole on every rung. 'auto' picks by the preset (PAVD_OF):
    // min on every preset but ultra, full on ultra - THE USER via A0, 16 Dec, after the full / min pictures: min looks great from afar, full
    // adds good close detail, all three stay in the menu. World's cold loads on the 3080 at 5120x1440, full / min / min / full: Fly to
    // flying 161 / 138 / 127 / 154 s. A player's own pick stays. A preset's change: the next load, like the bumps
    // The program is compiled with it, so a change RELOADS the page; ?pavdetail=full|low|min a rig over the row
    { k: 'pavdetail', label: 'road and runway detail', free: true, reload: true, def: 'auto', steps: [
        { v: 'auto', label: 'auto', why: 'by the graphics preset: full on ultra, min on every other - RELOADS the page' },
        { v: 'full', label: 'full', why: 'gravel, dirt, sand, mud, snow and grass surfaces with their drawn ruts, potholes, wheel tracks and tyre tread: the longest first load - RELOADS the page' },
        { v: 'low', label: 'low', why: 'the worn wheel tracks stay; the drawn ruts, potholes and tyre tread go (the wheels still feel them): a faster first load - RELOADS the page' },
        { v: 'min', label: 'min', why: 'the worn wheel tracks go too (the wheels still feel the ruts and potholes that are not drawn); concrete and asphalt look the same: the fastest first load - RELOADS the page' } ] },
    // BUMP-DETAIL (WS-298; THE USER 14 Dec via A0: OK to the bump detail ladder): how fine a bumpy strip's ribbon is drawn - render_world
    // stripSpec's rows, STRIP_MICRO.REFINE_MIN x the rung along and REFINE_MIN_V x the rung across. VISUAL ONLY: the wheels, the pilot, the
    // dust and the puddles read world.terrainH, never the mesh; the plain unrefined form is never used for a near strip (every rung refines).
    // 'auto' picks by the preset (BUMPS_OF). The strips are built with it, so a change RELOADS the page (a preset's change: the next load);
    // ?bumps=x1|x2|x4 a rig over the row. The drawn-vs-felt gap per rung is pinned by GATE MICRO 7b
    { k: 'bumps', label: 'strip bump detail', free: true, reload: true, def: 'auto', steps: [
        { v: 'auto', label: 'auto', why: 'by the graphics preset: fine on gamer and ultra, medium on current, light on retro, laptop and the phone - RELOADS the page' },
        { v: 'x1', label: 'fine', why: 'a bumpy strip drawn on rows 0.3 m along and 5 cm across: the drawn ground within about a centimetre of what the wheels feel - RELOADS the page' },
        { v: 'x2', label: 'medium', why: 'rows 0.6 m x 10 cm: fewer triangles on a bumpy strip, the drawn ground within about 2 cm of the felt - RELOADS the page' },
        { v: 'x4', label: 'light', why: 'rows 0.75 m x 20 cm (along no wider than on a plain strip): fewer still, within about 5 cm of the felt (the smallest bumps soften to the eye; the wheels feel them all) - RELOADS the page' } ] },
    // TREE-CAP (A0 15 Dec): its own row, so a custom set's 'far' forest is never pulled in against the player's choice
    // unseen - 'auto' (every preset) keeps the bands row's budget (CAPS), 'off' draws the row's edges whatever the forest
    { k: 'treecap', label: 'tree budget', free: true, def: 'auto', steps: [
        { v: 'auto', label: 'auto', why: 'the forest detail edges come in only where the trees around you would go past the budget (a dense forest edge, a wide screen); everywhere else the forest detail row is drawn as set' },
        { v: 'off', label: 'off', why: 'the forest detail row is drawn as set everywhere, however many trees stand near you (a dense forest edge on the far row can cost the frame several times over)' } ] },
    { k: 'cover', label: 'ground cover', steps: [
        { v: 'full', label: 'full', why: 'rocks, debris and shrubs to 220 m, their shadows from 35 cm; the bigger rocks to 800 m, the grass to 100 m' },
        { v: 'lean', label: 'lean', why: 'to 120 m, half as dense, shadows only from 1 m: about a third of the draws' },
        { v: 'off',  label: 'off', why: 'no ground cover (the ground and the forest as they are)' } ] },
    // COVER-SLIDERS (the user 9 Dec, via A0: "give me ample options for finding the best settings, maybe even SLIDERS PER TYPE, so I can
    // adjust until it looks right and feels right"): one factor per kind over the 'ground cover' rung (x1 = the rung as it is; the
    // presets leave them at x1 - free rows, a move is the player's and stays). cover_ring.js KINDS applies them; a move replants live.
    // (x1 is density-1's planting: the 6 Dec planting was sticks x3, grass x1.5 (1.43), flowers x2)
    // (world-bench-3, 9 Dec, the browser check: NO ROW FOR THE RING'S GRASS CARDS - every mix's grass is the reed, the grass field holds it
    // (cover_ring ctx.owned), at 'off' too, so a move of the old 'grass' row planted the same to the plant. The field's row IS the grass)
    ...[['covTufts', 'grass', 'the grass round you (the meadow’s carpet of tufts)'],
        ['covBushes', 'bushes & ferns', 'the shrubs, the low bushes (blueberry, crowberry ...), the ferns and reeds'],
        ['covSticks', 'sticks & logs', 'the fallen wood: sticks, logs, stumps'],
        ['covRocks', 'rock amount', 'the rocks on the ground near and far (and their marks on the far ground)'],
        ['covFlowers', 'flowers', 'the flowers and the forest edge’s weeds']].map(([k, label, what]) => ({ k, label, free: true, def: 1, steps: [
        { v: 0, label: 'off', why: 'none of ' + what }, { v: 0.25, label: '×0.25', why: 'a quarter of ' + what },
        { v: 0.5, label: '×0.5', why: 'half of ' + what }, { v: 0.75, label: '×0.75', why: 'three quarters of ' + what },
        { v: 1, label: '×1', why: what + ' as the ground cover row plants them' }, { v: 1.5, label: '×1.5', why: 'half as many again of ' + what },
        { v: 2, label: '×2', why: 'twice ' + what }].concat(k === 'covSticks' ? [{ v: 3, label: '×3', why: 'three times ' + what + ' (the 6 Dec planting)' }] : []) })),
    // GRASS-TRIO (the user, 15 Dec: a tenth of the tufts, each card three times as wide, "not stretching the image, but having another clump
    // duplicated next to the original one"): how many tufts carry the field's grass, near and far alike (cover_ring.js `sparse`): fewer, each
    // card wearing several whole clumps side by side, as tall, over the same ground to the same distance. The default on every
    // preset that draws tufts (Current, Gamer, Ultra); 'fine' is the carpet as before, and the only one the far grass row below still thins
    { k: 'fieldSparse', label: 'grass tufts', free: true, def: 0.1, steps: [
        { v: 1, label: 'fine', why: 'the full carpet of fine tufts, as before' },
        { v: 0.25, label: 'wide', why: 'a quarter of the tufts, several clumps of grass on each card' },
        { v: 0.1, label: 'widest', why: 'a tenth of the tufts, several clumps of grass on each card' } ] },
    // (the user, 15 Dec, from the stills of today's grass, three clumps and seven: "3 clumps") - the same cards and triangles either way
    { k: 'fieldClumps', label: 'clumps per card', free: true, def: 3, steps: [
        { v: 3, label: 'three', why: 'three clumps side by side on each wide grass card: the single blades stand out (nothing moves with fine grass tufts)' },
        { v: 7, label: 'seven', why: 'four more clumps behind the three: fuller grass, closer to the full carpet (nothing moves with fine grass tufts)' } ] },
    // FIELD-WIDE (WS-341 F1, the user 14 Dec: "combine our grass ... make them wider to save some perf without looking more bare"): beyond
    // 20 m the grass field keeps fewer tufts, each wider, over the same ground (cover_ring.js wideK; ?fieldwide= a rig over the row)
    // THE DEFAULT IS x0.35 (the user, 15 Dec, from the S4 stills: "yes, 35% as default on all three ... don't reduce the distance") - every
    // preset that draws tufts (Current, Gamer, Ultra); the reach and the height cut are the cover row's, untouched; 'full' is as before
    // (GRASS-TRIO: with 'grass tufts' under 'fine' the whole field is already that wide, and this row moves nothing)
    { k: 'fieldWide', label: 'far grass', free: true, def: 0.35, steps: [
        { v: 1, label: 'full', why: 'every grass tuft out to the field’s reach, as before' },
        { v: 0.5, label: 'wider ×0.5', why: 'beyond 20 m half the tufts, each wider, over the same ground (full by 45 m)' },
        { v: 0.35, label: 'wider ×0.35', why: 'beyond 20 m about a third of the tufts, each wider, over the same ground (full by 45 m)' },
        { v: 0.2, label: 'wider ×0.2', why: 'beyond 20 m a fifth of the tufts, each wider still, over the same ground (full by 45 m)' } ] },
    // ROCKS-NEW (rocks-1; the user 9 Dec via A0: "the new rocks ... as graphics options (old / new), so the user can swap and measure")
    // NEW on every preset (the user via A0, 16 Dec: "rock style NEW default"); classic stays in the menu
    { k: 'rockLook', label: 'rock style', free: true, def: 'new', steps: [
        { v: 'classic', label: 'classic', why: 'the rocks as they were: thrown evenly at each ground’s rate, the scans’ own pale colour' },
        { v: 'new', label: 'new', why: 'about 0.4 as many, in clusters that fade out at their edges (big rocks in the middle, small at the rim), half as bright - near and on the far ground' } ] },
    // STRIP-STONES (WS-873, the user 1 Jan 2027): the loose stones along the runways' edges; how far they're seen is the grass's own distance
    { k: 'stripStones', label: 'stones beside runways', free: true, def: 'normal', steps: [
        { v: 'normal', label: 'normal', why: 'the loose stones along the runways’ edges, seen as far as the grass' },
        { v: 'few', label: 'few', why: 'about a third of them' },
        { v: 'none', label: 'none', why: 'no loose stones beside the runways (the bumps on a rough strip stay)' } ] },
    // ROCK-CLIFF (WS-218, the user 12 Dec: "have option in the graphics menu for those"): the scattered rocks' picture - the
    // cliffs' photo painted on each rock (trees.js ROCK_CLIFF) or the scans as they were. Chosen when the rocks' materials
    // are made, so a change RELOADS the page; ?rockcliff=0 / 1 a rig over the row
    { k: 'rockTex', label: 'rock texture', free: true, reload: true, def: 'cliff', steps: [
        { v: 'cliff', label: 'cliff', why: 'the cliffs’ rock photo and colour painted on each rock (the far marks follow) - RELOADS the page' },
        { v: 'scans', label: 'scans', why: 'the rocks’ own scanned pictures, as before 12 Dec - RELOADS the page' } ] },
    // PLANE-MAT (C18, the user 12 Dec: "have option in the graphics menu for those"): the aircraft skin's level, compiled
    // once a load (aeroskin.js aeroPlaneMat: the hooks' source is the program key), so a change RELOADS the page;
    // ?planemat= a rig over the row. auto = as before: the full skin on a PC, the phone's lite tier on the phone
    { k: 'planeMat', label: 'aircraft detail', free: true, reload: true, def: 'auto', steps: [
        { v: 'auto', label: 'auto', why: 'full in the full game, simple in ' + LAB + ' (as before) - RELOADS the page' },
        { v: 'full', label: 'full', why: 'the whole skin: paint, decals, weathering (dirt, scuffs, peel), the large-scale field and the ribs, tapes and rivets - RELOADS the page' },
        { v: 'balanced', label: 'balanced', why: 'the full skin without the weathering - its costliest part (' + LAB + ': 109 -> 60 ms) - RELOADS the page' },
        { v: 'simple', label: 'simple', why: LAB + '’s skin: paint, decals and registration, the detail maps, the lights, reflections and varnish; no weathering, field or ribs - RELOADS the page' } ] },
    // CABIN-FAR (WS-299, the user 15 Dec: "it gets a graphics option"): cabin_far.js, live, no reload; ?cabinfar= a rig over the row
    { k: 'cabinOut', label: 'cabin from outside', free: true, def: 'simple', steps: [
        { v: 'simple', label: 'simple', why: 'outside the cockpit view the instruments are one picture on the dash, the seats are simpler and only the stick or yoke, the pedals and the throttle move' },
        { v: 'full', label: 'full', why: 'the whole cabin, every instrument, switch and lever, from outside too' } ] },
    // VRAM-3b (the user, 14 Dec ~21:20: "the option for the 512 impostors ... it is visible. But if it helps much, why not having it,
    // at least as an option"): the far trees' cards - the impostor sheets the forest is drawn with past the near trees. 512 browns and
    // speckles the far stands (the 3080 pair, 14 Dec) and saves ~600 MB of graphics memory (2 x 395 -> 2 x 99 MB at Jolene's 74 layers,
    // 666 MB live). auto: 1024, but 512 (and the 2048 decal atlas) where the card is short of memory - its name says 3 GB or less - and
    // the preset's own on potato / laptop; the player's pick always wins
    // FAR-TREES-2K (the user, 20 Dec, sizes switched live in one page: "double looks best, add it to the menu, and make it default from current
    // onwards"): 1536 and 2048, auto = 2048 on current / gamer / ultra. Measured at 5120 x 1440 on the 3080: no GPU or CPU time (the mips are the
    // same), memory 2 arrays x 34 sheets on gamer: 1024 0.38 GB, 1536 0.86 GB, 2048 1.52 GB
    { k: 'farTrees', label: 'far trees', free: true, reload: true, def: 'auto', steps: [
        { v: 'auto', label: 'auto', why: '2048 px cards from current up, 1024 on retro; 512 on a graphics card with 3 GB or less, and on the potato / laptop presets - RELOADS the page' },
        { v: '1024', label: '1024', why: 'the far trees drawn from 1024 px cards: ~1.1 GB less graphics memory than 2048, the nearest pictures blockier - RELOADS the page' },
        { v: '1536', label: '1536', why: 'between the two: ~0.5 GB more graphics memory than 1024 - RELOADS the page' },
        { v: '2048', label: '2048', why: 'the sharpest far trees: ~1.1 GB more graphics memory than 1024, the same speed - RELOADS the page' },
        { v: '512', label: '512', why: 'the far trees from 512 px cards: the least graphics memory, the far forest a little browner and speckled - RELOADS the page' } ] },
    // MEM-PRESETS (the user via A0, 20 Dec: "get Retro and Laptop well under 3 GB of graphics memory", their yes the same evening, and
    // "options go in the menu"): the graphics-memory savings (assets.js MEM_TRIAL) - Retro on the 3080, after the tour, 3.5 -> 2.6 GB.
    // auto: on for laptop (potato) and retro (MEM_OF); the player's pick wins; ?mem= rigs over the row
    { k: 'litePics', label: 'lighter pictures', free: true, reload: true, def: 'auto', steps: [
        { v: 'auto', label: 'auto', why: 'on with the laptop and retro presets, off with the others (the savings that change no pixel are on with every preset) - RELOADS the page' },
        { v: 'on',   label: 'on', why: 'the pictures on buildings, trunks, rocks and sheds kept compressed, and the fine ground of an airfield only near you: close to 1 GB less graphics memory, made to look the same - RELOADS the page' },
        { v: 'off',  label: 'off', why: 'every picture as it was made, no saving at all: the most graphics memory - RELOADS the page' } ] },
    // DEBRIS-NEW (debris-1; the same call: old / new so the user can swap)
    { k: 'debrisLook', label: 'fallen wood', free: true, def: 'classic', steps: [
        { v: 'classic', label: 'classic', why: 'the sticks and logs as they were: thrown evenly at each ground’s rate (the muskeg’s the highest)' },
        { v: 'new', label: 'new', why: 'where the trees are: all of it in the forest, fading out 12 m past its edge, most of it among scattered trees, a few small pieces in the open and the muskeg' } ] },
    { k: 'covReach', label: 'cover distance', free: true, def: 1, steps: [
        { v: 0.5, label: '×0.5', why: 'the ground cover and the grass field to half their distance (a quarter of the cells)' },
        { v: 0.75, label: '×0.75', why: 'to three quarters of their distance (about half the cells)' },
        { v: 1, label: '×1', why: 'as far as the ground cover row says (220 m full, 120 m lean)' },
        { v: 1.25, label: '×1.25', why: 'a quarter farther (about 1.5 times the cells)' } ] },
    { k: 'scenery', label: 'town detail', steps: [
        { v: 'full', label: 'full', why: 'a house whole to 150 m (the far town past it), its trims to ~270 m; the town’s yard props to 600 m where you look' },
        { v: 'lean', label: 'lean', why: 'the far town from 60 m, the trims to ~110 m; the town’s yard props by their size (a bin to ~200 m, a car to 600)' },
        { v: 'low',  label: 'low', why: 'the far town from 25 m, only walls and roofs past ~55 m, no yard props; the town’s small props near only (a bin to ~70 m)' } ] },
    // THE TOWN SWITCH (G590, the 2026-09-26 playtest): which PLACES of the map's premises are built at all. Metlakatla
    // (375 houses) held the Jolene taxi at 12-15 fps on the reference 3080 (30 without it): off by default, its record
    // kept. `free`: no preset sets it. Decided when the world is composed, so a change RELOADS the page (app.js TOWN;
    // ?town=1 in the URL wins over the row)
    // METLA-ON (the user, 23 Oct: "Metlakatla ON."): ON BY DEFAULT with the new town host (render_premises CITY) - `def` is the
    // row's default (a free row's was its first step); this row stays the way to turn it off. The budget's cap still keeps
    // potato, laptop and the software rung on the field and the sites
    { k: 'town', label: 'towns', free: true, reload: true, def: 'all', steps: [
        { v: 'nearby', label: 'field + sites', why: 'the airfield, the village, the mine, the east village and the tramway - ' + TOWN_NAME + ' off - RELOADS the page' },
        { v: 'all', label: 'with ' + TOWN_NAME, why: TOWN_NAME + ' too (the default): its houses 9 km east of the field, built as you come near - RELOADS the page (never on the laptop and potato presets: their budget builds the field and the sites only)' } ] },
    { k: 'rails', label: 'guardrails', steps: [
        { v: 'on',  label: 'on', why: 'a galvanised W-beam where a road runs along a drop or round a tight bend - one draw call a road' },
        { v: 'off', label: 'off', why: 'no guardrails anywhere' } ] },
    // THE POWER LINE (2026-09-22): the poles along a road and the cable between them
    // (src/viewer/powerline.js). The poles are props with their own LOD ladder; the cable is a few
    // hundred metres of merged tube a mesh.
    { k: 'poles', label: 'power lines', steps: [
        { v: 'on',  label: 'on', why: 'utility poles every ~34 m along one verge, the cable strung between them, a street lamp on every second one' },
        { v: 'off', label: 'off', why: 'no poles and no cable' } ] },
    // THE CONTROLS STRIP (CONTROLS-STRIP, the user 16 Nov: variant A, "on by default, a switch in Graphics > Interface"):
    // the stick, the rudder, the brakes, the throttle, the flaps (and the gear) at the bottom of the flight screen
    // (app.js ctlStrip). `free`: not a picture's - no preset sets it, picking it never makes the preset 'custom'
    { k: 'ctlstrip', label: 'controls strip', free: true, def: 'on', steps: [
        { v: 'on',  label: 'on', why: 'the stick, the rudder, the toe brakes, the throttle, the flaps and the gear at the bottom of the screen - amber while the autopilot flies, white by hand (the default)' },
        { v: 'off', label: 'off', why: 'no strip: the controls are read on the panel alone' } ] },
    // HANDBOOK-4 (the user, 20 Dec): the lessons on the loading screens, kept in flydiy.hb.off (handbook/boot_hb.js reads it before this file runs)
    { k: 'lessons', label: 'lessons while loading', free: true, def: 'on', steps: [
        { v: 'on',  label: 'on', why: 'a short lesson on how an aeroplane works over the loading picture' },
        { v: 'off', label: 'off', why: 'the loading pictures alone, with the full progress' } ] },
    // THE WATER (H6, G460): the one material's two tiers
    { k: 'water', label: 'water', steps: [
        { v: 'simple', label: 'simple', why: 'the swell’s shading and the sun’s glitter; no ripple tile, no lifted surface, no foam' },
        { v: 'full',   label: 'full', why: 'the wind’s ripples, the near sea lifted by the swell, the foam (ultra only by default)' } ] },   // 2026-10-03, the user: simple water everywhere, ultra keeps the full shader "if it manages"
    // THE WATER'S MIRROR (G460.11): the decor - trees, mountains, the aeroplane - reflected in the water from a low
    // eye; 'periodic' recaptures when the eye moves 4 m / turns 3 deg / every 2 s, 'live' every frame (a second scene
    // draw at a quarter of the pixels: the rigs that can afford it); the sky and its clouds are the probe's either way
    { k: 'mirror', label: 'reflections', steps: [
        { v: 'off',      label: 'sky only', why: 'the water reflects the sky and its clouds, never the shore' },
        // (2026-10-03, the user: the periodic capture left the menu - it made the water swap between reflective and plain;
        // G1340 SHADER-GUARD took the LIVE one out too; the user, 2026-10-04: "keep the live water mirror option, just
        // disable it by default" - back in the row, OFF on every preset, ultra included)
        // WATER-STEADY (G2830): three ways (the user, 13 Oct): AUTO the default on gamer and ultra - master's behaviour, the
        // mirror over the water and off over land / high up; ON never switched (no shore, no altitude drops it); off below.
        // "If it ever gets good enough, it becomes default again"
        { v: 'auto',     label: 'auto', why: 'the reflection over the water, captured every frame; it switches off over land and fades out from 500 to 900 m up (the default on gamer and ultra)' },
        { v: 'live',     label: 'on', why: 'the reflection captured every frame wherever you are - never switched by the game (a second scene draw at 0.4 of the frame each way)' } ] },
    // LAKE-REACH (the user, 20 Dec, of the lake's mirror gone by 105 m from its shore instead of 150: "105 m ok for now. Have an option in the UI"):
    // how far from a lake's shore its mirror is still captured (water.js MIR.lakeIn); live, the sea's and the bays' own law untouched
    { k: 'lakeReach', label: 'lake reflections', free: true, def: 'near', steps: [
        { v: 'near', label: 'near', why: 'the shore and the trees reflected in a lake until 105 m from it, then the sky alone (the default: a pond far behind you costs nothing)' },
        { v: 'far',  label: 'far', why: 'until 150 m from the lake: a second, smaller picture of the world is drawn for longer as you fly away from it' } ] },
    // MIRROR CUT (WS-575; THE USER, 25 Dec 00:1x: 'get rid of the plant\'s reflections for now, behind an option in the UI, so we can change later, but priority to
    // smoothness. 20 fps on the water on the 3080 is unacceptable'): the cover and the grass in a lake's mirror (water.js MIR.cutCover), live; the sea's mirror never had them
    { k: 'mirPlants', label: 'plants in lake reflections', free: true, def: 'off', steps: [
        { v: 'off', label: 'off', why: 'the grass and the bushes along a lake\'s shore are left out of its reflection (the trees, the hills and the aeroplane stay): a lighter mirror (the default)' },
        { v: 'on',  label: 'on', why: 'the grass and the bushes reflected in a lake too: a fuller picture, ~4 ms more on a 3080 by a grassy shore' } ] },
    // (NO-SKY, the user 12 Dec: the 'lighting' row - sunset / afternoon, the alps bench's sky - RETIRED: "very old sandbox,
    //  to be properly retired"; an island boots in its own rig, anywhere else the world's golden hour)
    // THE COLOUR ROWS (W0.5a, the user: "can we play with that with sliders?").
    // The tone curve and the exposure are live on the renderer; colour
    // management is decided when a colour is MADE, so that row stores the
    // choice and reloads the page.
    // THE COMPOSITING (G448.3, the linear split): where the ONE tone map runs.
    // `linear` - the scene is drawn as radiance and the resolve pass curves the
    // sum once (a canopy's reflection adds to the cabin behind it before the
    // curve; a bulb behind its shade, a roof panel, likewise). `display` - the
    // frame as it was before G448.3: every material curves itself on the way
    // in and the blend unit works on the curved picture (the G144 rule).
    { k: 'compositing', label: 'compositing', steps: [
        { v: 'linear',  label: 'linear', why: 'radiance in the frame, one tone map at the end - glass, lamps and panels sum before the curve (the honest picture)' },
        { v: 'display', label: 'display', why: 'the frame before 2026-09-21: every surface curved on its own, then blended - the fallback' } ] },
    { k: 'tone', label: 'tone curve', steps: [
        { v: 'aces',     label: 'ACES', why: 'the filmic curve the game used until 2026-09-13' },
        { v: 'agx',      label: 'AgX', why: 'Blender 4’s default view transform - gentler highlights, less hue shift' },
        { v: 'neutral',  label: 'neutral', why: 'Khronos PBR neutral - keeps colours as they are, rolls off the top' },
        { v: 'reinhard', label: 'Reinhard', why: 'the classic soft roll-off' },
        { v: 'cineon',   label: 'Cineon', why: 'a film-stock curve, cooler shadows - the default since the colour ruling' },
        { v: 'linear',   label: 'linear', why: 'no curve, clipped at white' } ] },
    { k: 'exposure', label: 'exposure', steps: [
        { v: 0.7, label: '×0.7', why: 'darker' }, { v: 0.85, label: '×0.85', why: 'a little darker' },
        { v: 1,   label: '×1', why: 'the mood’s own exposure' },
        { v: 1.2, label: '×1.2', why: 'a little brighter' }, { v: 1.4, label: '×1.4', why: 'brighter' },
        { v: 1.7, label: '×1.7', why: 'much brighter' } ] },
    { k: 'colour', label: 'colour management', reload: true, steps: [
        { v: 'managed', label: 'managed', why: 'every hex decoded as sRGB (three’s default): the honest reading, the ruling - RELOADS the page' },
        { v: 'linear',  label: 'as authored', why: 'a hex colour is the value the shader sees (the r128 reading every colour was first tuned in) - RELOADS the page' } ] },
  ];
  const TONE = { aces: 'ACESFilmicToneMapping', agx: 'AgXToneMapping', neutral: 'NeutralToneMapping',
                 reinhard: 'ReinhardToneMapping', cineon: 'CineonToneMapping', linear: 'LinearToneMapping' };
  const BANDS = { near: [10, 30, 30], minimum: [30, 60, 60], mid: [50, 120, 120], mid80: [50, 80, 120], far: [60, 270, 270] };   // (mid80: the user 20 Dec, live on Gamer - the half-foliage rung back from 80 m; Gamer's, 'mid' stays Retro's and Current's)   // 2026-09-21 impostor-first: L0 to 10 m, L1 to 30 m, pictures beyond; 'far' is W0c.32's near (L1 to 270)
  // THE DITHER WINDOW PER STEP (G1110): the metres about each edge where both representations are drawn through
  // complementary screen-door stipples. 30 m about a 30 m edge (the impostor-first bands) stippled every tree from
  // 15 to 45 m - and the L0/L1 window (-5..25 m) overlapped it: the "dotted transition sprite" the user saw in almost
  // every view. 12 m keeps the seam (the partition refreshes every window/3 m, render_world lodMove) and shows it
  // only on the trees that really stand at an edge.
  const FADE = { near: 12, minimum: 15, mid: 12, mid80: 12, far: 30 };
  // TREE-CAP (A0 15 Dec, the user's 5K log): the most triangles each near rung may carry around the eye - L0, L1, and the
  // last rung before the impostors - past which render_world pulls that rung's edge in (TREE_LOD.cap; 0 = no cap). The
  // rows' edges stay the most a tree gets. 'far' at a forest-edge strip (-1614, -7910), density 128, node census: 18.3 M
  // dealt -> 8.2 M, the edges 60/270/270 -> 60/147/193 (never under the 'mid' row's 50/120/120 there); 'mid' only bites
  // past its own worst seen (HOME taxi at density 160: 1.82 / 2.66 M); near / minimum: none
  const CAPS = { near: [0, 0, 0], minimum: [0, 0, 0], mid: [2e6, 3e6, 2e6], mid80: [2e6, 3e6, 2e6], far: [1e6, 3e6, 2e6] };   // 'minimum' (the user's fallback, 2026-09-30): 30 / 60 m, 15 m window
  const SHADOWS = { off: { on: false, map: 1024, far: false }, near: { on: true, map: 2048, far: false, world: false },   // near: map 2048 = the craft's 1024 (G655)
                    full: { on: true, map: 2048, far: true }, ultra: { on: true, map: 4096, far: true } };

  // ---- the presets: FIVE TIERS (PERF 2026-09-23, the user: "5 levels in the end: potato computer, was good
  // 5 years ago, current, gamer and ultra. This computer is considered gamer, and it should hit consistently
  // the 60 fps with the visual settings more or less as they are now"). GAMER is the default and is the
  // medium of before, option for option (a saved choice that was 'medium' reads as 'gamer'); the reference
  // machine is the gamer box (RTX 3080, i7-13700KF). Each tier's cost is measured in tools/frame_perf.js on
  // Jolene (stand / forest / 300 m over the field) - futureDesigns/PERF-2026-09-23.md has the table.
  // What each tier gives up is ordered by what it buys per what it shows. At 1080p the frame is CPU-bound on the
  // DRAW COUNT (three's JavaScript per draw), so a lower tier sheds draws as well as pixels: the shadow pass
  // (~450-1 500 draws), the power poles (~260-400), then the render scale and the MSAA for the older GPU.
  // tone Cineon + colour managed: the user's ruling on the A/B (2026-09-13); every post pass OFF everywhere
  const POST_OFF = { bloom: 'off', look: 'off', lens: 'off', rays: 'off', eye: 'off', compositing: 'linear' };
  // the soft bloom from 'current' up (2026-09-23: measured 0.25 ms on 5120 x 1440 - the sun and the highlights glow a little;
  // the other five post rows stay off, the user's G448 ruling that the game runs whole without them)
  const POST_BLOOM = Object.assign({}, POST_OFF, { bloom: 'soft' });
  const POST_RAYS = Object.assign({}, POST_BLOOM, { rays: 'on' });   // THE LADDER 0-5 (the user 9 Dec): the sun's shafts from retro up
  const COLOUR = { lighting: 'sunset', tone: 'cineon', exposure: 1, colour: 'managed' };
  const PRESETS = {
    // USER 4 Dec: full render scale, plain terrain below current (16 Dec: below retro), and clouds on every preset except laptop.
    // USER 10 Dec: "keep 50% resolution on the phone setting, and only for this one please": laptop (0 Phone) flies at 0.5, 1 to 5 stay at 1;
    // the garage is drawn at 1 on every preset (app.js GARAGE_FULL)
    // THE LADDER 0-5 (the user 9 Dec, on PERF-LEAD's ladder page https://claude.ai/artifact/V4rZVUh6eHE8iRe8JETtmQ: "this should
    // be implemented right now", with the user's own changes): the rungs are numbered - laptop = 0 Phone, potato = 1 Laptop (the ids
    // stay: a saved choice keeps its rung), retro 2, current 3, gamer 4, ultra 5 ("on ultra we put everything to the max").
    //  - AA: off on 0 (the canvas's own 4x), soft (4x) on 1-2, smooth (8x) on 3-4, smoothest on 5 (the 1.25x supersample was +56 %
    //    pixels at 5K: Bernard 6 Dec, the approach at 30 fps 63 -> 28 %)
    //  - forest: dense on gamer, very dense + real trees on ultra; shadows near on current (the middle), full on gamer
    //  - ground cover lean on current (the CPU lever: -4.3 ms at the taxi vs full); more rungs come with World's cover plan
    //  - ground mist more generous (no cost measured): flat on 0-1, on the land on 2-3, patchy on 4-5
    //  - bloom soft from 1 up ("whoever can afford it"); sun rays on from 2 up ("they look really good"); vignette, the look and
    //    auto exposure stay off
    //  - water: simple on 0-2, auto (the reflection over the water, faded with height) on 3-4, full on 5 (the 'water' screen row)
    //  - ultra draws to full distance; the mown lawn is ultra's alone (LAWN_OF)
    laptop:  Object.assign({ ground: 'plain', scale: 0.5, cover: 'off',  scenery: 'low',  drawDist: 'vis',  terrain: 6, aa: 'off',   density: 100, bands: 'near', shadows: 'off',   canopy: 'off', rails: 'off', poles: 'off', glare: 'off', sway: 'off', mist: 'on',    clouds: 'off',  water: 'simple', mirror: 'off' },  COLOUR, POST_OFF),
    potato:  Object.assign({ ground: 'plain', scale: 1, cover: 'off',  scenery: 'low',  drawDist: 'vis',  terrain: 6, aa: 'msaa4', density: 100, bands: 'near', shadows: 'off',   canopy: 'off', rails: 'off', poles: 'off', glare: 'off', sway: 'off', mist: 'on',    clouds: 'half', water: 'simple', mirror: 'off' },  COLOUR, POST_BLOOM),
    // (retro's ground: quick+ - the user via A0, 16 Dec; plain since 4 Dec)
    // (retro's shadows: off, from near - the user 19 Dec: "We should aim to have them on for gamer and ultra, and if possible current too"; near costs
    // what full does on the card, ~4 ms on a 3080 at 1440p)
    retro:   Object.assign({ ground: 'v2b',   scale: 1, cover: 'off',  scenery: 'lean', drawDist: 'vis',  terrain: 2, aa: 'msaa2', density: 100, bands: 'mid',  shadows: 'off',   canopy: 'off', rails: 'on',  poles: 'off', glare: 'on',  sway: 'off', mist: 'land',  clouds: 'half', water: 'simple', mirror: 'off' },  COLOUR, POST_RAYS),
    // (current's ground: textured with the ponds too, from lean - proposal E2, A0 16 Dec on Perf Lead's figures: lean here would look richer than gamer above
    //  it. Standing at Plateau Wild Strip, 1440p 22.0 -> 19.6 ms a frame, 1080p 18.1 -> 16.6)
    current: Object.assign({ ground: 'v2c',   scale: 1, cover: 'lean', scenery: 'full', drawDist: 'vis',  terrain: 2, aa: 'msaa',  density: 128, bands: 'mid',  shadows: 'near',  canopy: 'on',  rails: 'on',  poles: 'on',  glare: 'on',  sway: 'on',  mist: 'land',  clouds: 'half', water: 'simple', mirror: 'auto' }, COLOUR, POST_RAYS),
    // (gamer's ground: textured, from lean far - DEFAULTS-2, proposal E, A0 16 Dec under the user's 'updated defaults for our preset configs': one texture a
    //  terrain type near you, the bog's ponds drawn since WS-364, the full shadows kept; the ground's relief is not drawn. 3080, 5K, Plateau Wild Strip's
    //  approach at 60 m: 25.2 ms a frame against lean's 31.1)
    // (high again - the user, 19 Dec: "gamer goes to high": +4.3 ms of card at 1440p on a 3080 over medium, three places at home)
    // (medium again - the user, 23 Dec: "yes switch gamer to medium": no difference seen in the high|medium stills at taxi, 300 m and low on the 3080
    //  and the 1060; the card's ground at 300 m on the 1060 89.5 -> 20.4 ms, frame 124 -> 56 ms. High stays in the menu)
    gamer:   Object.assign({ ground: 'v2c',      scale: 1, cover: 'full', scenery: 'full', drawDist: 'vis',  terrain: 1, aa: 'auto',  density: 160, bands: 'mid80',  shadows: 'full',  canopy: 'on',  rails: 'on',  poles: 'on',  glare: 'on',  sway: 'on',  mist: 'banks', clouds: 'half', water: 'simple', mirror: 'auto' }, COLOUR, POST_RAYS),
    ultra:   Object.assign({ ground: 'full',  scale: 1, cover: 'full', scenery: 'full', drawDist: 'full', terrain: 1, aa: 'full',  density: 200, bands: 'far',  shadows: 'ultra', canopy: 'on',  rails: 'on',  poles: 'on',  glare: 'on',  sway: 'on',  mist: 'banks', clouds: 'full', water: 'full',   mirror: 'auto' }, COLOUR, POST_RAYS),
  };
  // G1113 (TREES-NEAR, 2026-09-30): gamer draws 'minimum' (the full tree to 30 m, its light rung to 60 m) - the step that held
  // the rule "no regression" against master on the low flight over the forest (60 m AGL, the headline), the Cub's and the
  // metal Cessna's taxi (rollout_perf --secs 60, same session); 'mid' (50 / 120, the look the user chose) failed the
  // low flight (35.4 -> 30.8 fps delivered, loop JS 19.4 -> 22.0 ms) and is an option; ultra (the screenshots' tier)
  // takes 'mid'. The presets under gamer keep 'near'.
  // G1114.2 (TREES-NEAR, the user's call): gamer draws 'mid' (the full tree to 50 m, its light rung to 120 m - the look
  // the user chose). Affordable since G1114.1's partition lever: on the low flight over the forest 'mid' measured what
  // 'minimum' does (37.5 vs 37.6 fps, loop +0.4 ms) and better than master's 'minimum' on every line; the taxi inside
  // the ratchet's slack (one run: the Cub's unevenness 11.8 -> 13.6 %, render +0.4 ms) - the user's decision.
  // THE BUILD BUDGET (G1230, MEM-BUDGET; futureDesigns/FRIENDLY-WELCOME-BUDGETS.md §2). A preset above says what is
  // DRAWN; this says what is BUILT AND HELD - the S20 FE loaded potato along gamer's curve (heap ~1.9 GB, killed in
  // "building the field") because no preset built less. heapMB is the preset's target (the load's peak backing stores,
  // tools/perf/heap_steps.js ?gfx=<preset>); the rest are the levers the world reads AS IT BUILDS (GFX.budget()):
  //   mipSkip    the KTX2 transcodes' top mip dropped (ktx2.js): a quarter of the bytes per texture, held and uploaded
  //   townBoot   the premises built under the loading screen within this many metres of the stand (render_world PREM_BOOT)
  //   townReach  the premises' stream in flight and at the settle (render_premises STREAM.reach)
  //   parked     the parked aeroplanes captured and baked (app.js 'parking'; parked.js) - off: none built
  //   forestK    the forest's reaches (the base to 9 km, the fill's thinning ramp) scaled: its instances go as the square
  //   islandHalf the island's two colour textures (albedo, tint) derived at half the grid's side (render_world)
  //   islandColour  false: the island's albedo and tint grids dropped once the world is built (their textures are the GPU's)
  //   terrain    the far terrain's and the ring's first cut at the preset's own tolerance (S.terrain), not 1 px then re-cut
  //   shedGlass  false: the garage shed's window panes draw no transmission (G1522: three's transmission pass draws the room a
  //              second time into a mipmapped target every frame)
  // THE CARD'S MEMORY (G1523, POTATO-DEEP: the GTX 660 has 2 GB and potato held 2.23 GB of it - tools/perf/potato_census.js; past
  // the card the driver pages over PCIe every frame: the user's world frames were 450-580 ms of GPU at 6-17 M triangles while
  // the shed, whose working set fits, drew 6 M in 49 ms):
  //   impTile    the tree impostors' view tile in px (render_world IMP_TILE; 8 x 8 views a sheet): 64 = a 512 sheet, a quarter of
  //              the 1024 sheet's bytes (the two layer arrays 630 -> 158 MB on Jolene)
  //   aeroAtlas  the aeroplane's decal atlas in px (aeroskin.js AERO_ATLAS_PX): 2048 = a quarter of 4096's 85 MB
  //   flownBake  false: the flown bake is not made (flown_bake.js step): the live aeroplane flies - its six 2048 atlases and
  //              working targets never held (~230 MB), the roll-out's 'bake' step (27 s on the GTX 660 box) skipped
  //   town       'nearby': Metlakatla is never built, whatever the 'town' row says (A0, train 32: the row's default becomes 'all';
  //              potato, laptop and the software rung stay on the field and the sites - world_boot.js TOWN, the loader's
  //              raster variant in build.js; ?town=1 in the URL still asks for it)
  //   patchTolPx the premises' ground patch's level error in px (render_premises PL.tolPx; potato / laptop 6 - G1528: the sink follows the error, the pavement keeps 1 px): the
  //              patch was 780 k of the potato taxi's 4.1 M triangles at gamer's 1 px (G1527, the user's GTX 660 log of 5 Oct)
  //   cabinFar   the tram's two cabins drawn within this many metres of the eye (render_premises cabinCut; potato 600, laptop 400):
  //              136 k of the potato taxi's triangles; the line, the docks and the hit volumes stay (G1529)
  //   msaa       the scene target's MSAA samples at most (aa_resolve.js setMsaaCap) - absent: the tier's own
  //   shedLamps  false: the shed's lamps cast no shadow (hangar.js lamp: five 1024 spot maps, ~3 600 depth draws a frame -
  //              74 % of the shed's draws); the key light's map stays (the aeroplane's shadow on the floor)
  // Going DOWN is live (GFX.set: the stream's reach shrinks at once); going up applies to what builds next, and to
  // everything at the next load. Without the table (a gate's stub, no window.GFX) every lever reads full.
  const BUDGETS = {
    laptop:  { heapMB: 600,  mipSkip: 1, townBoot: 800,  townReach: 1200, parked: false, forestK: 0.5,  islandColour: false, islandHalf: true, shedGlass: false,
               impTile: 64, aeroAtlas: 2048, flownBake: false, shedLamps: false, town: 'nearby', patchTolPx: 6, cabinFar: 400 },
    potato:  { heapMB: 700,  mipSkip: 1, townBoot: 1200, townReach: 2000, parked: false, forestK: 0.65, islandColour: false, islandHalf: true, shedGlass: false,
               impTile: 64, aeroAtlas: 2048, flownBake: false, shedLamps: false, town: 'nearby', patchTolPx: 6, cabinFar: 600 },
    // G1529 (POTATO-DEEP, A0's call 2026-10-05): the user's gaming laptop (i5-9300H 4c/8t, GTX 1660 Ti) on retro loaded the
    // garage in 120.5 s - the flown bake 38.5 s (+31.3 s again at the roll-out for a second build): retro flies the live aeroplane
    // (no bake: the stand +2-3 ms of render CPU on the box, the taxi at the 30 cap - HANDOVER G1529). townBoot stays 4000: at 1500
    // the houses not built under the screen streamed in during the taxi (0.3 builds a frame, 217-250 ms hitches - measured)
    // THE GARAGE LADDER (the user 14 Dec, via A0: "new hangar windows look ok"): retro and current take the shed's plain
    // see-through panes too (shedGlass false: no transmission pass, the room is not drawn a second time a frame); gamer and
    // ultra keep the transmission glass. The garage's 4 samples stay on every preset ("4x seems OK": no 2-sample cap)
    retro:   { heapMB: 1500, mipSkip: 0, townBoot: 4000, townReach: 6000, parked: true, forestK: 1, flownBake: false, shedGlass: false },
    current: { heapMB: 1500, mipSkip: 0, townBoot: 4000, townReach: 6000, parked: true, forestK: 1, impTile: 256, shedGlass: false },   // (impTile 256: FAR-TREES-2K, the user 20 Dec)
    gamer:   { heapMB: 2000, mipSkip: 0, townBoot: 4000, townReach: 6000, parked: true, forestK: 1, impTile: 256 },
    ultra:   { heapMB: 2000, mipSkip: 0, townBoot: 4000, townReach: 6000, parked: true, forestK: 1, impTile: 256 },
  };
  const DEFAULT = 'gamer';
  const PRESET_LABEL = { laptop: '0 phone', potato: '1 laptop', retro: '2 retro', current: '3 current', gamer: '4 gamer', ultra: '5 ultra' };   // THE LADDER 0-5 (the user 9 Dec: "Phone is 0, Laptop is 1, Retro is 2, Current is 3, Gamer is 4, Ultra is 5"; the ids stay)
  // DEFAULTS-2: WHAT GOES WITH THE GROUND besides its program - the far rocks' map (render_world) and how deep the mud is drawn (pavement
  // mudTier) follow the ground row: 'plain', 'lean' or 'full'. Gamer and ultra keep full's on any ground but plain; on the
  // other presets lean and the quick grounds (v2, v2b, v2c) take lean's: current and gamer as they were; retro lean's (A0, 16 Dec: plain had neither, and quick+ had brought full's unseen); a
  // custom mix by the preset it was built on
  const groundTier = () => S.ground === 'plain' ? 'plain' : S.build === 'gamer' || S.build === 'ultra' ? 'full' : S.ground === 'lean' || /^v2/.test(S.ground) ? 'lean' : 'full';
  // the ground's and the shadows' words come from the preset's own rows, so a description can't say what the preset no longer does
  const GROUND_WORDS = { plain: 'plain ground', v2: 'simple ground, one colour a terrain type', v2b: 'simple ground in soft patches of colour', v2c: 'one ground texture a terrain type near you',
    lean: 'one ground texture a terrain type with its relief, near and far', far1: 'every ground texture near you, one a terrain type past 400 m', full: 'every ground texture at every distance' };
  const SHADOW_WORDS = { off: 'no shadows', near: 'near shadows', full: 'full shadows', ultra: '4096 shadows' };
  const gw = p => GROUND_WORDS[PRESETS[p].ground], sw = p => SHADOW_WORDS[PRESETS[p].shadows];
  const PRESET_WHY = {
    laptop:  '0 Phone - phones, Intel HD / UHD, AMD integrated: half resolution in flight, plain ground, no ground cover, sparse forest pictures, no shadows, no post effects',
    potato:  '1 Laptop - Iris Xe, GTX 600-900, GT / MX: plain ground, scattered clouds, soft AA and the bloom',
    retro:   '2 Retro - GTX 1060 / RX 580 class: ' + gw('retro') + ', near trees, ' + sw('retro') + ', the mist on the land, bloom and sun rays',
    current: '3 Current - RTX 3060 class: ' + gw('current') + ', a light ground cover, ' + sw('current') + ', smooth AA, water reflections',
    gamer:   '4 Gamer - RTX 3080 class: ' + gw('gamer') + ', the full ground cover, a dense forest, ' + sw('gamer') + ', smooth AA',
    ultra:   '5 Ultra - everything at its maximum: ' + gw('ultra') + ', real trees, the densest forest, ' + sw('ultra') + ', the mown lawn, full water, full draw distance, smoothest AA',
  };

  // ---- the state ----------------------------------------------------------
  // G1295 (EVEN-30): the frame rate a preset brings while the player has not picked one - a hard 30 everywhere but ultra
  // (auto's trials of 60 were the judder: the user's 1.5 h log, 130 drops from 60 and 127 failed trials). 'custom' takes 30
  const FPS_OF = p => (p === 'ultra' ? 'auto' : 30);
  const S = Object.assign({ preset: DEFAULT, build: DEFAULT, pv: 22, fps: FPS_OF(DEFAULT), fpsOwn: false, steady: 'on' }, PRESETS[DEFAULT]);   // steady: STEADY-20's row (free, on)   // pv: the pref's version (21: gamer's ground back to medium; 20: VEG-FAR, gamer's tree edges; 17: DEFAULTS-2, current's and gamer's textured ground; 16: DEFAULTS-1, the named presets' rows and the new rocks; 15 is AA-AUTO's, hotfix 185; 14: the far strips' old default to auto; 13: the mown grass pick back to auto, 0 Phone's 50 %; 9: G2830, gamer's and ultra's auto mirror; 4: G570, the cover and town rows; 5: G1113, gamer's and ultra's tree bands; 6: G1114.2, gamer's 'mid'; 7: G1295, the frame rate per preset); fps: G586's frame rate (a free option); fpsOwn: the player picked it; build (G1230): the preset whose BUDGETS row the world builds to (a custom mix keeps the last preset's)
  let expBase = null;                        // the exposure the writers last declared
  let eyeK = 1;                              // the eye's factor (post_fx.js's auto exposure); 1 with the row off
  // THE ONE WAY EXPOSURE IS WRITTEN: base in, base x step x eye on the renderer. A
  // writer that has no menu (the headless stubs) sets the property itself.
  // G2620 THE PRE-EXPOSURE: the frame holds radiance x P at night (light_rig), so the renderer takes base / P - the
  // BASE stays the true exposure (every dimmer that reads exposureBase() keeps its meaning); P = 1 by day: unchanged
  const preP = () => (W.LIGHT_RIG && W.LIGHT_RIG.P) ? W.LIGHT_RIG.P() : 1;
  const setExposure = (R, v) => { expBase = v; if (R) R.toneMappingExposure = v * (S.exposure || 1) * eyeK / preP(); return expBase; };
  // the eye writes its factor here and nowhere else: the schedule keeps declaring the base
  const setEye = k => { eyeK = Math.max(0.25, Math.min(4, +k || 1)); const R = W.FLYDIY_RENDERER; if (R && expBase != null) R.toneMappingExposure = expBase * (S.exposure || 1) * eyeK / preP(); return eyeK; };
  // the switch: the renderer's exposure moves in the same frame as every light (light_rig setPre's listeners)
  if (W.LIGHT_RIG && W.LIGHT_RIG.onPre) W.LIGHT_RIG.onPre(() => { const R = W.FLYDIY_RENDERER; if (R && expBase != null) R.toneMappingExposure = expBase * (S.exposure || 1) * eyeK / preP(); });
  const FPS_STEPS = OPTIONS.find(o => o.k === 'fps').steps.map(s => s.v);
  let saved = false;                         // G1460: a choice was read back (the software rung leaves it alone)
  const load = () => {
    let v0 = null;                           // the stored pref after its migrations (G1295: did it carry a frame rate?)
    try {
      const v = JSON.parse(W.localStorage.getItem(KEY) || 'null');
      saved = !!(v && typeof v === 'object');
      // A CHOICE SAVED BEFORE THE TIERS' LAST CHANGES (pv < 3: G516's soft bloom; G528 made the auto scale the default
      // and G551 made it an option again) - once: a player who was ON a preset gets that preset as it is now (the old
      // names mapped), or every returning player would read 'custom'; a player's own custom mix keeps its options, but
      // not the 'auto' G528 put there (it was the default for a day, not their pick)
      if (v && !(v.pv >= 6)) {   // (pv 4 -> 5, G1113: a player ON gamer or ultra takes its new tree bands; 5 -> 6, G1114.2: gamer's 'mid')
        const MAP = { low: 'retro', medium: 'gamer', high: 'gamer', ultra: 'ultra', potato: 'potato', retro: 'retro', current: 'current', gamer: 'gamer' };
        const np = MAP[v.preset];
        if (np && PRESETS[np]) { for (const o of OPTIONS) delete v[o.k]; Object.assign(v, PRESETS[np]); v.preset = np; }
        else if (v.scale === 'auto' && !(v.pv >= 3)) v.scale = 1;
        v.pv = 6;
      }
      // pv 6 -> 7 (G1295): a stored 'auto' was the old DEFAULT, not a pick - it takes the preset's (30, ultra auto); a stored
      // 60 / 30 / uncapped was the player's own choice and stays
      if (v && !(v.pv >= 7)) { if (v.fps === 60 || v.fps === 30 || v.fps === 'off') v.fpsOwn = true; else delete v.fps; v.pv = 7; }
      // pv 7 -> 8 (G1520-G1529, POTATO-DEEP): potato's rows moved (the plain ground, ...) - a player ON potato takes potato as it
      // is now (else the saved rows read 'custom'); every other preset's rows are the ones they were
      if (v && !(v.pv >= 8)) { if (v.preset === 'potato') { for (const o of OPTIONS) if (!o.free) delete v[o.k]; Object.assign(v, PRESETS.potato); } v.pv = 8; }
      // pv 8 -> 9 (G2830, WATER-STEADY): gamer and ultra default to the AUTO mirror - a player ON either takes it (else the saved
      // rows read 'custom'); a custom mix keeps its own row (a saved 'live' - the menu's ON - stays on, a saved 'off' stays off)
      if (v && !(v.pv >= 9)) { if (v.preset === 'gamer' || v.preset === 'ultra') v.mirror = 'auto'; v.pv = 9; }
      // pv 9 -> 10 (METLA-ON, the user 23 Oct): a stored 'nearby' was the old DEFAULT (every save wrote the free row), not a pick -
      // it takes the new default, Metlakatla on; a 'nearby' saved from now on (pv 10) is the player's own and stays
      if (v && !(v.pv >= 10)) { if (v.town === 'nearby') v.town = 'all'; v.pv = 10; }
      // USER 4 Dec: named presets adopt the ladder. Free options and custom mixes retain their saved values.
      if (v && !(v.pv >= 11)) {
        if (Object.hasOwn(PRESETS, v.preset)) Object.assign(v, PRESETS[v.preset]);
        v.pv = 11;
      }
      // pv 11 -> 12 (THE LADDER 0-5, the user 9 Dec): the six presets' rows moved - a player ON a named preset takes it as it is now;
      // free rows and custom mixes keep their saved values
      if (v && !(v.pv >= 12)) {
        if (Object.hasOwn(PRESETS, v.preset)) Object.assign(v, PRESETS[v.preset]);
        v.pv = 12;
      }
      // pv 12 -> 13 (the user 10 Dec: "get rid of the dense mown grass, we said none of it apart from ultra"): a saved mown grass pick
      // goes back to 'auto' once, on every preset and mix (the row is free, so the ladder's change never reached it); nothing else
      // moves. One picked from now on (pv 13) is the player's own and stays
      // and (the user 10 Dec: "keep 50% resolution on the phone setting, and only for this one please") a player ON 0 Phone takes its 50 %;
      // a custom mix keeps its own scale
      if (v && !(v.pv >= 13)) { if ('lawn' in v) v.lawn = 'auto'; if (v.preset === 'laptop') v.scale = PRESETS.laptop.scale; v.pv = 13; }
      // pv 13 -> 14 (AFB39, A0 10 Dec): a saved far strips 'full' was the old default (every save writes the free rows), not a pick -
      // it takes 'auto' once; a saved 'coarse' is the player's and stays, and so does a 'full' picked from now on
      if (v && !(v.pv >= 14)) { if (v.pavlod === 'full') v.pavlod = 'auto'; v.pv = 14; }
      // pv 14 -> 15 (AA-AUTO, the user 15 Dec): a player ON gamer had 'smooth' as gamer's default, not a pick - it takes 'auto' once;
      // a custom mix's 'smooth' is the player's and stays, and so does 'smooth' picked from now on (that makes the mix custom)
      if (v && !(v.pv >= 15)) { if (v.preset === 'gamer' && v.aa === 'msaa') v.aa = 'auto'; v.pv = 15; }
      // pv -> 16 (DEFAULTS-1, the user via A0, 16 Dec; 15 belongs to AA-AUTO, hotfix 185): a player ON a named preset takes its rows as
      // they are now (retro's quick+ ground), and a stored 'classic' rock style was the old default (every save writes the free rows), not
      // a pick - it takes 'new' once, on a preset or a custom mix. A custom mix keeps its ground; what is picked from now on stays
      if (v && !(v.pv >= 16)) {
        if (Object.hasOwn(PRESETS, v.preset)) Object.assign(v, PRESETS[v.preset]);
        if (v.rockLook === 'classic') v.rockLook = 'new';
        v.pv = 16;
      }
      // pv 16 -> 17 (DEFAULTS-2, the user via A0, 16 Dec): current's and gamer's ground moved. A player ON either takes the new one once
      // (picking another ground there had made the mix custom, so the saved one was the default; picking the same one by hand leaves no
      // trace and moves too). A custom mix keeps its ground: whether it was picked or came with the preset cannot be told
      if (v && !(v.pv >= 17)) {
        if (v.preset === 'current' || v.preset === 'gamer') Object.assign(v, PRESETS[v.preset]);
        v.pv = 17;
      }
      // pv 17 -> 18 (THE FIVE GROUNDS, the user 19 Dec): 'lean' and 'quick' left the menu - a saved one takes the step that looks and costs
      // nearest, on any mix; a player ON retro takes its shadows off once (near was its default, not a pick)
      if (v && !(v.pv >= 18)) {
        if (v.ground === 'lean') v.ground = 'v2c'; else if (v.ground === 'v2') v.ground = 'v2b';
        if (v.preset === 'retro') Object.assign(v, PRESETS.retro);
        v.pv = 18;
      }
      // pv 18 -> 19 (the user, 19 Dec: "gamer goes to high"): a player ON gamer had medium as the default, not a pick - takes high once
      if (v && !(v.pv >= 19)) { if (v.preset === 'gamer') v.ground = PRESETS.gamer.ground; v.pv = 19; }
      // pv 19 -> 20 (VEG-FAR, the user 20 Dec): a player ON gamer had 'near trees' as the default, not a pick - takes its lighter edge once
      if (v && !(v.pv >= 20)) { if (v.preset === 'gamer') v.bands = PRESETS.gamer.bands; v.pv = 20; }
      // pv 20 -> 21 (the user, 23 Dec: "yes switch gamer to medium"): a player ON gamer had high as the default, not a pick (picking another
      // ground there made the mix custom) - takes medium once; a custom mix keeps its ground
      if (v && !(v.pv >= 21)) { if (v.preset === 'gamer') v.ground = PRESETS.gamer.ground; v.pv = 21; }
      // pv 21 -> 22 (RETRO-2X, the user 25 Dec ~13:00, with the pictures: "Ok for cheaper clouds and 2 times smoothing"): a player ON retro had soft (4x)
      // as retro's default, not a pick (picking another smoothing there made the mix custom) - takes light (2x) once; a custom mix keeps its
      // smoothing, and so does a soft picked from now on (that makes the mix custom). Potato and the other presets don't move
      if (v && !(v.pv >= 22)) { if (v.preset === 'retro' && v.aa === 'msaa4') v.aa = 'msaa2'; v.pv = 22; }
      v0 = v && typeof v === 'object' ? v : null;
      try { W.localStorage.removeItem(KEY + '.auto'); } catch (e) {}   // G528's first-launch reading, retired with its probe
      for (const o of OPTIONS) if (o.free && !(o.k in S)) S[o.k] = o.def || o.steps[0].v;   // train 32 (POTATO-DEEP's find): a free row (town) has a key, so a saved choice reads back
      if (v && typeof v === 'object') for (const k in v) if (k in S) S[k] = v[k];
    } catch (e) {}
    for (const o of OPTIONS) if (!o.steps.some(s => s.v === S[o.k])) S[o.k] = o.free ? (o.def || o.steps[0].v) : PRESETS[DEFAULT][o.k];
    S.preset = presetOf();
    S.fpsOwn = S.fpsOwn === true;
    if (PRESETS[S.preset]) S.build = S.preset; else if (!BUDGETS[S.build]) S.build = DEFAULT;   // G1230: a custom mix builds to its last preset's budget
    if (!S.fpsOwn && !(v0 && FPS_STEPS.includes(v0.fps))) S.fps = FPS_OF(S.preset);   // G1295: none stored (or no step) - the preset's
    // Friendly Welcome (A0, 2026-10-02): ?gfx=<preset> picks a preset BEFORE the load and keeps it (a weak card or a phone
    // never reached the graphics menu: the GTX 660 loaded on gamer and drew nothing). The player's later choice still wins
    // G1460: the software rung starts on potato when nothing was chosen (no saved choice, no ?gfx=, no welcome pick)
    if (SOFT && !saved && !/[?&]gfx=/.test((W.location && W.location.search) || '') && !(W.WELCOME && W.WELCOME.pick)) { Object.assign(S, PRESETS.potato); S.preset = 'potato'; S.build = 'potato'; if (!S.fpsOwn) S.fps = FPS_OF('potato'); }
    // PRESET-PICK (Perf Lead 24 Dec, the user's rule of 9 Dec: "the preset auto-picked to match the card"): nothing saved, no ?gfx=,
    // no welcome pick, and a player's browser (not a rig, not localhost: their benches and gates start on DEFAULT as ever) -
    // the card's own suggestion (welcome.js decide), never DEFAULT's gamer. Not saved: the next pick or the menu decides. The
    // phone profile's preset (below) still wins; WS-455: the full game's lightest rung is 1 Laptop (potato)
    try { const WD = W.WELCOME && W.WELCOME.decision; let sg = WD && WD.suggest;
          if (!SOFT && !saved && sg && !W.WELCOME.RIG && !W.WELCOME.pick && !/^localhost/.test(WD.why || '') && !/[?&]gfx=/.test((W.location && W.location.search) || '')) {
            if (sg === 'laptop' && !(W.PROFILE && W.PROFILE.name === 'phone')) sg = 'potato';
            if (PRESETS[sg] && S.preset !== sg) { Object.assign(S, PRESETS[sg]); S.preset = sg; S.build = sg; if (!S.fpsOwn) S.fps = FPS_OF(sg); } } } catch (e) {}
    try { const q = /[?&]gfx=([a-z]+)/.exec((W.location && W.location.search) || ''); const want = q && q[1];
          if (want && PRESETS[want] && (S.preset !== want || S.build !== want)) { Object.assign(S, PRESETS[want]); S.preset = want; S.build = want; if (!S.fpsOwn) S.fps = FPS_OF(want); save(); } } catch (e) {}
    // G1210 (WELCOME): the welcome screen's pick (or the device gate's "try anyway": potato), taken the same way - it ran
    // before this script, only when nothing was chosen yet for this graphics card, and never beside ?gfx=
    try { const wp = W.WELCOME && W.WELCOME.pick;
          if (wp && PRESETS[wp] && !/[?&]gfx=/.test((W.location && W.location.search) || '')) { if (S.preset !== wp) Object.assign(S, PRESETS[wp]); S.preset = wp; S.build = wp; if (!S.fpsOwn) S.fps = FPS_OF(wp); save(); } } catch (e) {}
    // G2100 (MOBILE-GARAGE 1): THE PROFILE'S PRESET - the phone profile (profile.js) draws on the lightest one (laptop),
    // for THIS page only: not saved, so a desktop that looked at ?profile=phone keeps its own choice; ?gfx= still wins.
    // On the desktop profile the table says null and nothing here runs
    try { const pp = W.PROFILE && W.PROFILE.get && W.PROFILE.get('preset');
          if (pp && PRESETS[pp] && !/[?&]gfx=/.test((W.location && W.location.search) || '')) { Object.assign(S, PRESETS[pp]); S.preset = pp; S.build = pp; if (!S.fpsOwn) S.fps = FPS_OF(pp);
            // WS-091 (MOBILE-LOOP 2): the profile's render scale over its preset's (profile.js 'scale'; null = the preset's)
            const ps = W.PROFILE.get('scale'); if (ps != null && (OPTIONS.find(o => o.k === 'scale') || { steps: [] }).steps.some(t => t.v === ps)) S.scale = ps;
            // PHONE-GFX (the user 19 Dec: "can't change the options anymore, like the resolution scale"): the phone's own picks, kept under their
            // own key (save() below) and read back OVER its preset - the test flight is a reload, so a pick not read back was a pick lost.
            // A step the menu no longer has keeps the preset's
            S.phone = true;
            const own = JSON.parse(W.localStorage.getItem(KEY + '.phone') || 'null');
            if (own && typeof own === 'object') {
              for (const o of OPTIONS) if (o.k in own && o.steps.some(t => t.v === own[o.k])) S[o.k] = own[o.k];
              S.fpsOwn = own.fpsOwn === true; S.preset = presetOf(); if (PRESETS[S.preset]) S.build = S.preset;
            } } } catch (e) {}
    noBlurSync();   // WS-823: the buttons' blur, from the first picture on
    // HANDBOOK-4: the loading screen's own button may have changed it before this file ran, so its key is the one that counts
    try { S.lessons = W.localStorage.getItem('flydiy.hb.off') === '1' ? 'off' : 'on'; } catch (e) {}
  };
  // G1526: the town this page builds - the row, under the budget's cap (potato / laptop) and the software rung (always 'nearby')
  const townAll = () => S.town === 'all' && budget().town !== 'nearby' && !SOFT;
  // BUMP-DETAIL (WS-298): the rung by the preset (A0 14 Dec, the user's OK: today's on gamer and ultra, twice as wide on current, four times on
  // retro, laptop and the phone - potato); a custom mix takes its build's. BOOT_BUMPS: the rung this load's strips are built with
  const BUMPS_OF = { ultra: 'x1', gamer: 'x1', current: 'x2', retro: 'x4', potato: 'x4', laptop: 'x4' }, BUMPS_K = { x1: 1, x2: 2, x4: 4 };
  const bumpsRung = () => { const q = /[?&]bumps=(x1|x2|x4)(?:&|$)/.exec((W.location && W.location.search) || ''); if (q) return q[1];
    return S.bumps === 'auto' || !S.bumps ? (BUMPS_OF[S.preset] || BUMPS_OF[S.build] || 'x1') : S.bumps; };
  let BOOT_BUMPS = 'x1';   // set right after load() (the end of this file): read here, S would still be the default preset's
  // PAVE-MIN: the pavement program's rung, and the one this load compiles with (set after load(), like BOOT_BUMPS)
  // DEFAULTS-1 (the user via A0, 16 Dec): 'auto' is min on every preset but ultra; a custom mix takes its build's
  const PAVD_OF = { ultra: 'full', gamer: 'min', current: 'min', retro: 'min', potato: 'min', laptop: 'min' };
  const pavRung = () => { const q = /[?&]pavdetail=(full|low|min)(?:&|$)/.exec((W.location && W.location.search) || ''); if (q) return q[1];
    return S.pavdetail === 'auto' || !S.pavdetail ? (PAVD_OF[S.preset] || PAVD_OF[S.build] || 'min') : S.pavdetail; };
  let BOOT_PAVD = 'min';
  // MEM-PRESETS (the user via A0, 20 Dec: "get Retro and Laptop well under 3 GB of graphics memory"): the presets whose load takes the
  // graphics-memory savings (assets.js MEM_TRIAL: the unused albedo, shared indices, compressed pictures, the 2 m ground level only near
  // the eye). A preset's change waits for the next load, like the bumps and the roads; the row's
  // own change reloads. A custom mix follows its build
  const MEM_OF = { potato: true, retro: true };
  const memRung = () => S.litePics === 'on' || S.litePics !== 'off' && !!(MEM_OF[S.preset] || !PRESETS[S.preset] && MEM_OF[S.build]);
  let BOOT_MEM = false;   // set right after load(), like BOOT_PAVD
  // MEM-COPY (WS-695, A0 27 Dec): THE SAVINGS THAT CHANGE NO PIXEL ARE ON FOR EVERY PRESET - the unused albedo, the shared far-terrain
  // index, one copy a picture (assets.js MEM_COPY): the same picture in fewer bytes on the card. Only the player's 'lighter pictures:
  // off' ("every picture as it was made") or ?mem=0 keeps them off. The compressed pictures and the 2 m level near the eye change
  // what is drawn and stay by preset (MEM_OF above). Fixed for the load, like BOOT_MEM
  const copyRung = () => S.litePics !== 'off';
  let BOOT_COPY = true;
  // PAV-FAST (THE USER via A0, 24 Dec: "they all look equivalent to me, choose the fastest. Ensure all strips get these speed ups"): the
  // presets whose pavement program takes pavement.js PAV-FAST (the 1060's X2: the loose surfaces' second ground, tufts and stones out, one
  // tap a set, the fbm table, the strip's near pieces at 4 px). Retro alone; another preset's turn waits for the user. Fixed for this load
  // (the program is compiled with it); a custom mix follows its build; ?pavfast=1|0 a rig over it (pavement.js)
  const PAVFAST_OF = { retro: true };
  const fastRung = () => !!(PAVFAST_OF[S.preset] || !PRESETS[S.preset] && PAVFAST_OF[S.build]);
  let BOOT_PAVFAST = false;   // set right after load(), like BOOT_PAVD
  // VRAM-3 (Perf Lead 14 Dec, the user's GTX 1060 3GB log of 14 Dec): THE CARD'S OWN MEMORY caps the build levers whatever the
  // preset. Retro held 4.3 GB in the shed and 4.7 GB on the ground (the recorder's live count) on a 3 GB card - the driver paged
  // and the ground frames went to 77 ms of GPU and 70 ms of work. The two impostor arrays alone were 2 x 651 MB at a 1024 sheet.
  // A card whose name says 3 GB or less (welcome.js vramGB; ?vram=N for a test) takes the small card's levers - the 512 sheet and
  // the 2048 decal atlas, what laptop / potato already build - UNDER THE 'far trees' ROW'S auto only (VRAM-3b, the user 14 Dec: an
  // option, not forced): 1024 / 512 picked are the player's on any card and preset; resolution, AA, shadows and every row stay theirs
  const SMALL_CARD = { impTile: 64, aeroAtlas: 2048 };
  const cardGB = () => { try { const q = /[?&]vram=(\d{1,2})(?:&|$)/.exec((W.location && W.location.search) || ''); if (q) return +q[1];
    const E = W.WELCOME && W.WELCOME.env; return E && typeof W.WELCOME.vramGB === 'function' ? W.WELCOME.vramGB(E.gpu) : 0; } catch (e) { return 0; } };
  let BOOT_FT = null;   // VRAM-3b: the 'far trees' row this load's forest was built with (the first budget() - render_world's, at load)
  const budget = () => {
    const b = Object.assign({ preset: BUDGETS[S.build] ? S.build : DEFAULT, terrain: S.terrain }, BUDGETS[S.build] || BUDGETS[DEFAULT]);
    const gb = cardGB(), ft = S.farTrees || 'auto';
    if (gb > 0 && gb <= 3) b.card = gb;
    if (ft === 'auto' && gb > 0 && gb <= 3) { for (const k in SMALL_CARD) b[k] = b[k] == null ? SMALL_CARD[k] : Math.min(b[k], SMALL_CARD[k]); }
    else if (ft === '2048') b.impTile = 256;
    else if (ft === '1536') b.impTile = 192;
    else if (ft === '1024') b.impTile = 128;
    else if (ft === '512') b.impTile = 64;
    b.farTrees = ft; if (BOOT_FT == null) BOOT_FT = ft;
    return b;
  };
  const BOOT_MAT = { planeMat: S.planeMat, rockTex: S.rockTex };   // what this load's materials were built with (reloadCheck)
  // (PHONE-GFX: on the phone profile the phone's own key - a computer that looks at ?profile=phone keeps its choice, as before)
  const save = () => { try { W.localStorage.setItem(S.phone ? KEY + '.phone' : KEY, JSON.stringify(S)); } catch (e) {} };
  // AA-AUTO (the user 15 Dec): 'auto' is 8x up to 2560 x 1440 drawing-buffer pixels, 4x above (the scene target's samples at 5K
  // were 88 % of the frame at tw_ski); the drawing buffer from aa_resolve (app.js sizes it), else the window's x the pixel ratio
  const AA_AUTO_PX = 2560 * 1440;
  const aaPx = () => { const A = W.FLYDIY_AA; if (A && typeof A.canvasPx === 'function') { const n = +A.canvasPx(); if (n > 1) return n; }
    const r = +W.devicePixelRatio || 1; return (+W.innerWidth || 0) * (+W.innerHeight || 0) * r * r; };
  const aaTier = () => S.aa === 'auto' ? (aaPx() > AA_AUTO_PX ? 'msaa4' : 'msaa') : S.aa;
  // (a window moved to another screen, or resized across the line: 'auto' re-resolved once the canvas has its new size)
  { let rzT = 0; if (W.addEventListener && typeof setTimeout === 'function') W.addEventListener('resize', () => { if (S.aa !== 'auto') return; clearTimeout(rzT);
      rzT = setTimeout(() => { try { if (aaTier() !== applied.aa) apply(); } catch (e) {} }, 500); }); }
  // which preset the current options ARE, or 'custom'
  const presetOf = () => {
    for (const p in PRESETS) if (OPTIONS.every(o => o.free || PRESETS[p][o.k] === S[o.k])) return p;
    return 'custom';
  };

  // ---- applying: each option to its handle, only when the world has it -----
  let applied = {};                          // what the handles currently hold
  // the mown grass row's rungs (cover_ring layer 'lawn' dials; GRASS-CARDS G4180) - the 12:40 slot's phone pick replaces `phone`
  const LAWN_LADDER = {
    D:     { off: false, dens: 300, cutH: 0.10, reach: 20, near: 6, cell: 4, block: 8, lean: 1 },
    B:     { off: false, dens: 150, cutH: 0.08, reach: 40, near: 10, cell: 8, block: 4, lean: 1 },
    phone: { off: false, dens: 300, cutH: 0.10, reach: 12, near: 4, cell: 4, block: 8, lean: 1 },
    off:   { off: true } };
  // 'auto': the rung by the preset (the user 17 Nov: "D -> B -> phone"); a custom mix has none, one built on ultra too (the user 10 Dec: "none of it apart from ultra")
  // (potato / laptop - the phones - 'off': the 12:40 slot 17 Nov - on their PLAIN ground the cards take the textured ground's colour,
  //  pale and pixelated against the olive, with a hard line at 12 m; owed to perf week: the cards in the plain ground's colour)
  // LADDER-1 (the user 8 Dec: "mown grass = advanced option, not a default rung"; 9 Dec: "turn it on for the ultra"): 'auto' is
  // dense on ultra alone, off on every other preset; the dense / lawn /
  // near steps stay in the row for a player who picks them (the 7 Dec matrix, gamer: off -2.4 ms at the taxi, -6.0 on the 360)
  // WS-823 (A0 29 Dec, a weak phone's garage at 3-4 pictures a second, 90 % long tasks with no script named): THE BUTTONS' BLUR OFF
  // ON THE TWO LIGHTEST PRESETS. style.css gives every button and select backdrop-filter: blur(18px) - each its own composited
  // surface, blurred again over the canvas at every picture (the garage's slider rows alone carry two buttons each). On the
  // lightest presets (laptop, potato - a custom mix by the preset it was built on) and on the phone profile, html.noblur takes
  // it off (style.css); the buttons keep their own tinted background. ?pblur=0 takes it off on any preset, ?pblur=1 keeps it
  // (the one switch for a phone's A/B log). GATE PBLUR
  // (function declarations, hoisted: the preset's first read, above, calls noBlurSync before this line runs)
  function noBlurOn() {
    const BLURLESS = ['laptop', 'potato'], f = /[?&]pblur=([01])(&|$)/.exec((W.location && W.location.search) || '');
    if (f) return f[1] === '0';
    return BLURLESS.indexOf(S.build) >= 0 || BLURLESS.indexOf(S.preset) >= 0 || !!(W.PROFILE && W.PROFILE.name === 'phone');
  }
  function noBlurSync() {
    try { const de = W.document && W.document.documentElement, on = noBlurOn();
      if (de && de.classList && de.classList.contains('noblur') !== on) de.classList.toggle('noblur', on); } catch (e) {}
  }
  const LAWN_OF = { ultra: 'D', gamer: 'off', current: 'off', retro: 'off', potato: 'off', laptop: 'off' };
  const apply = () => {
    const AA = W.FLYDIY_AA, world = W.WORLD, rig = W.WORLD_RIG;
    noBlurSync();
    if (W.CABIN_FAR) W.CABIN_FAR.S.mode = S.cabinOut === 'full' ? 'full' : 'simple';   // CABIN-FAR: read each frame
    if (W.FLYDIY_PACE && applied.fps !== S.fps) { W.FLYDIY_PACE.set(S.fps); applied.fps = S.fps; }   // G586: the frame cap
    if (W.FLYDIY_PACE && typeof W.FLYDIY_PACE.steady === 'function' && applied.steady !== S.steady) { W.FLYDIY_PACE.steady(S.steady !== 'off'); applied.steady = S.steady; }   // STEADY-20
    if (W.FLYDIY_PACE && typeof W.FLYDIY_PACE.evenWait === 'function' && applied.evenwait !== S.evenwait) { if (S.evenwait === 'on' || applied.evenwait !== undefined) W.FLYDIY_PACE.evenWait(S.evenwait === 'on'); applied.evenwait = S.evenwait; }   // EVEN-WAIT: an untouched 'off' leaves ?evenwait=1 alone
    // G1522 (POTATO-DEEP): the shed's window glass to the budget (shedGlass false: no transmission pass) - built that way, switched
    // live when the preset changes in the shed (three re-keys the material when transmission crosses 0)
    { const H = typeof W.FLYDIY_SHED === 'function' ? W.FLYDIY_SHED() : null, g = H && H.mats && H.mats.glass;
      if (g && g.isMeshPhysicalMaterial && !SOFT) { const tr = budget().shedGlass === false ? 0 : 0.90; if (g.transmission !== tr) g.transmission = tr; } }
    // the cover ring and the premises (G570): both exist only in the flight world, so they apply when it has them
    const cov = W.TREE_FILL && W.TREE_FILL.cover ? W.TREE_FILL.cover() : null;
    // (DEBRIS-SHADOW 26 Oct: castMinDebris - the debris's own shadow floor, the user's "no shadows on small ones")
    // (density-1, 7 Dec: the rungs live in ONE table, cover_ring.js DENSITY - the ring's and the field's - with WS-220 / WS-221's cuts)
    // (COVER-SLIDERS, the user 9 Dec: one factor per kind over the rung - COVER_RING.KINDS(rung, factors) makes the rings' settings
    // from that one table; a factor's move replants the cells live, the rock map re-plans when the rocks' factor moves)
    W.STRIP_STONES_K = S.stripStones === 'none' ? 0 : S.stripStones === 'few' ? 0.33 : 1;   // (WS-873: render_world reads it live)
    const KF = { bushes: S.covBushes, sticks: S.covSticks, rocks: S.covRocks, flowers: S.covFlowers, tufts: S.covTufts, reach: S.covReach, wide: S.fieldWide, sparse: S.fieldSparse, clumps: S.fieldClumps, rockNew: S.rockLook === 'new', debrisNew: S.debrisLook === 'new' };
    const covKey = S.cover + '|' + Object.keys(KF).map(k => KF[k]).join(',');
    const KS = W.COVER_RING && W.COVER_RING.KINDS && W.COVER_RING.DENSITY && W.COVER_RING.DENSITY[S.cover] ? W.COVER_RING.KINDS(S.cover, KF) : null;   // (castMinShrub, FOREST-SHADOW 24 Nov: the undergrowth casts no shadow)
    if (cov && cov.set && KS && applied.cover !== covKey) {
      cov.set(KS.ring); applied.cover = covKey;
      const rk = JSON.stringify(KS.rocks);
      if (W.TREE_FILL.rockLayerSet && applied.rocksK !== rk) {
        W.TREE_FILL.rockLayerSet(KS.rocks);
        const rm = W.WORLD && W.WORLD.ground && W.WORLD.ground.rockMap ? W.WORLD.ground.rockMap() : null;
        if (rm && rm.replan && applied.rocksK !== undefined) rm.replan();   // (the first apply: the map plans with it from the start)
        applied.rocksK = rk; }
    }
    // THE GRASS FIELD's column (GRASS-DENSE G2563/G2564/G2567, GRASS-STUDY §4.7): full = the gamer row (near 15 m, gone at 90, the AGL
    // term 27 -> 90 m, 70 tufts a m2 at the meadow = ~8x today's cards), lean = retro's (8 / 50, 15 -> 50, 42 tufts), off = none.
    // (70 / 42: the timed cost on the box 11 Oct - every view under train 43's grass ms, cost3/)
    // The field keeps its own on/off (?grassfield=0, TREE_FILL.field) inside a row that has grass at all
    const fld = W.TREE_FILL && W.TREE_FILL.grass ? W.TREE_FILL.grass() : null;
    if (fld && fld.set && KS && applied.field !== covKey) { fld.set(KS.field); applied.field = covKey; }   // (density-1: cover_ring.js DENSITY, through KINDS)
    // THE LAWN (GRASS-CARDS, G4180): the mown grass row's ladder (the user 17 Nov: D -> B -> the phone's). D: 10 cm, 300 cards / m2 to
    // 20 m on 4 m cells (a cell's build stays small at that density); B: 8 cm, 150 / m2 to 40 m on 8 m cells; phone: D's look to 12 m;
    // off: none (the field then keeps the cut ground's tufts). The field replants with it (it leaves the cut ground to the lawn)
    const lwn = W.TREE_FILL && W.TREE_FILL.lawn ? W.TREE_FILL.lawn() : null;
    const rung = S.lawn === 'auto' || !S.lawn ? (LAWN_OF[S.preset] || 'off') : S.lawn;
    if (lwn && lwn.set && applied.lawn !== rung) {
      const L = LAWN_LADDER[rung], on = () => !!(lwn.get().on && !lwn.get().off), was = on();
      // (the field replants only when the lawn turns on or off - it leaves the cut ground to it; a replant at every apply was the
      //  roll-out's +40 frustum tests / +516 GL calls, FRAMECOST 17 Nov: the world's first apply re-planted the whole field)
      if (L) { lwn.set(L); applied.lawn = rung; if (on() !== was && fld && fld.replant) fld.replant(); }
    }
    const PR = world && world.premises;
    if (PR && PR.streamState && applied.build !== S.build) { PR.streamState.reach = budget().townReach; applied.build = S.build; }   // G1230: the town's stream to the budget's reach (down: at once)
    if (PR && PR.hlod && PR.detail && applied.scenery !== S.scenery) {
      const D = { full: { near: 150, px2: 60, props: true }, lean: { near: 60, px2: 150, props: true }, low: { near: 25, px2: 300, props: false } }[S.scenery];
      if (D) { PR.hlod.near = D.near; PR.detail.px2 = D.px2; PR.detail.props = D.props; applied.scenery = S.scenery; }
    }
    // PROP-VIEW (WS-301; A0 14 Dec: the kit must answer the scenery row): the town kit's yard props - a kind's reach is k x its size
    // (full: every row to the cook's propFar, where the camera looks; lean 150 x, low 50 x - a 1.4 m bin to ~210 / ~70 m)
    if (PR && PR.setPropK && applied.propK !== S.scenery) { PR.setPropK({ full: Infinity, lean: 150, low: 50 }[S.scenery] || Infinity); applied.propK = S.scenery; }
    { const t = aaTier(); if (AA && AA.setTier && applied.aa !== t) { AA.setTier(t); applied.aa = t; } }   // AA-AUTO: 'auto' resolved by the screen's pixels
    { const cap = budget().msaa; const want = cap == null ? null : cap;   // G1524: the budget's sample cap
      if (AA && AA.setMsaaCap && (applied.msaa === undefined ? want != null : applied.msaa !== want)) { AA.setMsaaCap(want); applied.msaa = want; } }   // (a budget without a cap never calls it)
    if (AA && AA.setScale && applied.scale !== S.scale) {
      // 'auto' (G528): the controller starts from 100 %; a rig (a headless or driven browser) keeps 100 % unless ?autoscale=1
      const auto = S.scale === 'auto' && (!RIG || FORCE('autoscale'));
      if (AA.autoScale) AA.autoScale(false);
      AA.setScale(S.scale === 'auto' ? 1 : S.scale);
      if (auto && AA.autoScale) AA.autoScale(true);
      applied.scale = S.scale;
    }
    if (W.TREE_FILL && applied.density !== S.density) {
      // re-grid only when the number really changes: a re-grid re-streams
      // every chunk around the aircraft
      if (W.TREE_FILL.get() !== S.density) W.TREE_FILL.set(S.density);
      applied.density = S.density;
    }
    if (W.TREE_LOD && applied.bands !== S.bands) { W.TREE_LOD.set(BANDS[S.bands]); if (W.TREE_LOD.fade) W.TREE_LOD.fade(FADE[S.bands]); applied.bands = S.bands; }
    { const ck = S.bands + '|' + (S.treecap || 'auto');   // TREE-CAP: the bands row's budget, or none when the player turned it off
      if (W.TREE_LOD && W.TREE_LOD.cap && applied.treecap !== ck) { W.TREE_LOD.cap(S.treecap === 'off' ? [0, 0, 0] : (CAPS[S.bands] || [0, 0, 0])); applied.treecap = ck; } }
    if (rig && world && world.sun && applied.shadows !== S.shadows) {
      const sh = SHADOWS[S.shadows];
      // castShadow off/on is what changes the light's shadow count and
      // makes three.js recompile the lit materials; shadowMap.enabled alone
      // leaves them sampling a stale map
      world.sun.castShadow = sh.on;
      // ...and the NEAR map (G570): the craft's own shadow light kept casting with the row 'off' - at the stand it drew
      // every caster within 90 m, ~5 ms of a potato frame
      if (W.SHADOW_NEAR && W.SHADOW_NEAR.S) W.SHADOW_NEAR.S.on = !!sh.on;   // shadow_near's own dial (follow() re-asserts castShadow from it)
      // G874: ...and the light itself NOW, not at the next world update: the settings screen compiles before that
      // frame, and keyed every lit program with the old light set (the first frame after it relinked them all)
      if (W.SHADOW_NEAR && W.SHADOW_NEAR.apply) W.SHADOW_NEAR.apply();
      rig.set({ shadowMap: sh.map, farShadow: sh.on && sh.far, worldShadow: sh.world !== false });
      // G1975: the trees under their own shadows - the impostors' match and the near trees' lift (render_world treeShadowed)
      if (world.treeShadowed) world.treeShadowed(!!sh.on && sh.world !== false);
      applied.shadows = S.shadows;
    }
    if (rig && applied.canopy !== S.canopy) { rig.set({ floor: S.canopy === 'on' ? 0.30 : 1.0 }); applied.canopy = S.canopy; }
    // the sky's own switches (S7): the glare's two halves and the mist
    if (W.SKY_GLARE && applied.glare !== S.glare) { W.SKY_GLARE.S.on = S.glare !== 'off'; if (W.ATMO && W.ATMO.U && W.ATMO.U.glare) W.ATMO.U.glare.value = S.glare !== 'off' ? (W.ATMO.glareDial != null ? W.ATMO.glareDial : 1) : 0; applied.glare = S.glare; }
    if (W.WORLD && W.WORLD.vis && applied.drawDist !== S.drawDist) { W.WORLD.vis.on = S.drawDist !== 'full'; applied.drawDist = S.drawDist; }
    { const sp = W.WORLD && W.WORLD.ground && W.WORLD.ground.splat && W.WORLD.ground.splat();
      if (sp && sp.blend && applied.ground !== S.ground) { sp.blend(S.ground === 'lean' || S.ground === 'plain' || S.ground === 'v2' ? 1 : 3, S.ground === 'full' || S.ground === 'v2b' || S.ground === 'v2c' ? 3 : 1, S.ground === 'full' ? 0 : 100, S.ground === 'full' ? 0 : 400);
        // G1521: the plain ground re-keys the ground's programs (and fetches the sets the first time a step wants them) - live
        // both ways (G1531: leaving plain once drew no ground - three's cached program met a plain compile's uniforms; the
        // ground hook now hands every state the same uniforms, render_world; GATE SPLAT holds it)
        const plain0 = !!(sp.plain && sp.plain()), pools0 = !sp.pools || sp.pools();
        if (sp.plain) sp.plain(S.ground === 'plain');
        // TERRAIN STEP 1: the v2 program is the splat's strip 'v2s0' - in on 'v2', out on every other step (the strips the rest set are kept)
        // (TERRAIN STEP 2: 'v2s1' on 'v2b', 'v2s2' on 'v2c' the same way - one v2 strip at most)
        if (sp.strip) { const was = sp.strip(), want = S.ground === 'v2' ? 'v2s0' : S.ground === 'v2b' ? 'v2s1' : S.ground === 'v2c' ? 'v2s2' : null;
          const next = was.filter(x => !/^v2s\d+$/.test(x)).concat(want ? [want] : []);
          if (next.slice().sort().join() !== was.slice().sort().join()) sp.strip(next); }
        // PLAIN-TUFTS: the grass wears the ground as drawn (render_world groundMeanAt) - planted again when the plain ground comes or goes
        // (and when the quick grounds come or go: the bog's pools are drawn or not, render_world poolAt)
        if ((sp.plain && !!sp.plain() !== plain0 || sp.pools && sp.pools() !== pools0) && W.TREE_FILL) for (const k of ['grass', 'lawn']) { const r = W.TREE_FILL[k] && W.TREE_FILL[k](); if (r && r.replant) r.replant(); }
        applied.ground = S.ground; } }
    if (W.WORLD && W.WORLD.ground && applied.terrain !== S.terrain) {
      const g = W.WORLD.ground, far = g.farLod && g.farLod(), ring = g.ringLod && g.ringLod();
      if (far || ring) { if (far) { far.tolPx = S.terrain; far.update(true); } if (ring) { ring.tolPx = S.terrain; ring.update(); } applied.terrain = S.terrain; }
    }
    if (W.ATMO && W.ATMO.MIST && applied.mist !== S.mist) {
      const M = W.ATMO.MIST;
      M.on = S.mist !== 'off';
      M.relief = (S.mist === 'land' || S.mist === 'banks') ? 1 : 0;    // 0 keeps the closed form, bit-identical
      M.patch = S.mist === 'banks' ? 0.85 : 0;
      applied.mist = S.mist;
    }
    // FOREST-MIST: the choice is stored for the next start (forest_mist.js reads it before the shaders are made); OFF also
    // takes effect now through the pockets' lane, ON needs the code compiled in (set() reloads, below)
    if (applied.fmist !== S.fmist) {
      try { if (!/[?&]fmist=/.test(W.location.search || '')) W.localStorage.setItem('flydiy.fmist', S.fmist === 'on' ? '1' : '0'); } catch (e) {}
      if (W.FMIST && W.FMIST.ON) { const enabled = S.fmist === 'on'; W.FMIST.use.a = enabled && W.FMIST.A; W.FMIST.use.b = enabled && W.FMIST.B; W.FMIST.use.c = enabled && W.FMIST.C; }
      applied.fmist = S.fmist;
    }
    // the sway's gain: 0 is a zero bend in the SAME program, so switching it
    // never recompiles and never makes a second variant of a cached key
    if (W.CLIMATE_LINK) W.CLIMATE_LINK.S.swayGain = S.sway === 'off' ? 0 : 1;
    if (W.WATER && applied.water !== S.water) { W.WATER.set({ tier: S.water }); applied.water = S.water; }
    if (W.GUARDRAIL && applied.rails !== S.rails) { W.GUARDRAIL.setOn(S.rails !== 'off'); applied.rails = S.rails; }
    if (W.POWERLINE && applied.poles !== S.poles) { W.POWERLINE.setOn(S.poles !== 'off'); applied.poles = S.poles; }
    if (W.WATER && applied.mirror !== S.mirror) { W.WATER.set({ mirror: S.mirror }); applied.mirror = S.mirror; }
    if (W.BOOT && W.BOOT.hb && W.BOOT.hb.setOff) W.BOOT.hb.setOff(S.lessons === 'off', true);   // HANDBOOK-4
    if (W.WATER && applied.lakeReach !== S.lakeReach) { W.WATER.set({ lakeReach: S.lakeReach }); applied.lakeReach = S.lakeReach; }   // LAKE-REACH
    if (W.WATER && applied.mirPlants !== S.mirPlants) { W.WATER.set({ mirPlants: S.mirPlants }); applied.mirPlants = S.mirPlants; }   // MIRROR CUT (WS-575)
    if (W.CLOUDS && applied.clouds !== S.clouds) { W.CLOUDS.S.mode = S.clouds; if (AA && AA.needRT) AA.needRT(S.clouds !== 'off'); applied.clouds = S.clouds; }
    // the compositing (G448.3): the resolve target's space, the panes' blend, the post passes' input
    if (AA && AA.setLinear && applied.compositing !== S.compositing) {
      const lin = S.compositing !== 'display';
      AA.setLinear(lin);
      if (W.AEROSKIN && W.AEROSKIN.aeroSetGlassBlend && W.THREE) W.AEROSKIN.aeroSetGlassBlend(W.THREE, lin);
      if (W.POST_FX && W.POST_FX.setLinear) W.POST_FX.setLinear(lin);
      applied.compositing = S.compositing;
    }
    // the tone curve, live: r186 re-keys the program on renderer.toneMapping
    const R = W.FLYDIY_RENDERER, T = W.THREE;
    if (R && T && applied.tone !== S.tone && T[TONE[S.tone]] !== undefined) { R.toneMapping = T[TONE[S.tone]]; applied.tone = S.tone; }
    // the exposure, as a MULTIPLIER over the BASE the writers declare through
    // setExposure (the moods, the world's rig rows, the shed). NOT an accessor
    // on the renderer: the first cut made the property return base x step, and
    // the world's rig snapshot read it back and wrote it again as the row's
    // exposure — every row change compounded the step (the field shed blew
    // out at x1.4^n, the user's "lighting went crazy")
    if (R && applied.exposure !== S.exposure) {
      if (expBase == null) expBase = R.toneMappingExposure * preP();
      R.toneMappingExposure = expBase * S.exposure * eyeK / preP(); applied.exposure = S.exposure;
    }
    // the post passes (post_fx.js): each row handed over; with every row off the module
    // installs nothing (its hook is null, no target asked for) - the frame of today
    if (W.POST_FX && W.POST_FX.set) for (const k of W.POST_FX.KEYS) if (applied[k] !== S[k]) { W.POST_FX.set(k, S[k]); applied[k] = S[k]; }
    // an island boots in the alps rig - the one the trees were judged in - whatever
    // the preset says (the user, 2026-09-14: "boot that on the alps HDR for now")
    // (the loader's ISLAND_BOOT, not FLIGHT_PROBE: onWorld() runs before the probe exists)
    const onIsland = !!W.ISLAND_BOOT;
    const lighting = onIsland ? 'island' : 'sunset';   // NO-SKY 12 Dec: the row retired, the stored value ignored
    if (rig && applied.lighting !== lighting) {
      rig.row(lighting);
      // the row carries its own shadow / floor numbers: re-assert ours
      applied.shadows = null; applied.canopy = null;
      applied.lighting = lighting;
      apply();
    }
  };
  // the rows decided when the page is built: reload when what is saved and what runs differ (set() for one row, the screen's Apply for several)
  const reloadCheck = ks => {
    // the aircraft skin (planeMat) and the rocks' picture (rockTex) are decided when their materials are made: reload when
    // the row and what this load built differ (BOOT_MAT), never under a ?planemat= / ?rockcliff= rig
    // VRAM-3b: the far trees' sheets are sized when the forest is built - reload when the row and what this load built differ
    if (ks.includes('farTrees') && W.location && BOOT_FT != null && BOOT_FT !== (S.farTrees || 'auto')) { W.location.reload(); return; }
    if (ks.some(k => k === 'planeMat' || k === 'rockTex') && W.location && (BOOT_MAT.planeMat !== S.planeMat && !/[?&]planemat=/.test(W.location.search || '') ||
        BOOT_MAT.rockTex !== S.rockTex && !/[?&]rockcliff=/.test(W.location.search || ''))) { W.location.reload(); return; }
    // BUMP-DETAIL: the strips were built with BOOT_BUMPS - the row's own change reloads when the rung differs (never under a ?bumps= rig)
    if (ks.includes('bumps') && bumpsRung() !== BOOT_BUMPS && W.location && !/[?&]bumps=/.test(W.location.search || '')) { W.location.reload(); return; }
    // MEM-PRESETS: the pictures were loaded with BOOT_MEM (never under a ?mem= rig)
    if (ks.includes('litePics') && (memRung() !== BOOT_MEM || copyRung() !== BOOT_COPY) && W.location && !/[?&]mem=/.test(W.location.search || '')) { W.location.reload(); return; }
    // PAVE-MIN: the pavement's program was compiled with BOOT_PAVD (never under a ?pavdetail= rig)
    if (ks.includes('pavdetail') && pavRung() !== BOOT_PAVD && W.location) { W.location.reload(); return; }
    // colour management is decided at construction: store the choice for the
    // page's loader (flydiy.cm) and reload when it differs from what runs
    if (W.THREE && W.THREE.ColorManagement) {
      const want = S.colour === 'managed', is = !!W.THREE.ColorManagement.enabled;
      if (want !== is) { try { W.localStorage.setItem('flydiy.cm', want ? '1' : '0'); } catch (e) {} W.location.reload(); }
    }
    // the forest mist's code is compiled at the start: turning it on reloads when it is not in (never under a ?fmist= rig)
    if (ks.includes('fmist') && S.fmist === 'on' && W.FMIST && !W.FMIST.ON && W.location && !/[?&]fmist=/.test(W.location.search || '')) W.location.reload();
    // Crossing cloudless/cloud-pass presets changes the compiled mist method.
    // Save happened above: reload into the matching method, retaining mist.
    if ((ks.includes('clouds') || ks.includes('preset')) && W.FMIST && W.FMIST.ON && W.FMIST.automatic && W.FMIST.methodForClouds(S.clouds) !== (W.FMIST.A ? 'a' : 'c')) W.location.reload();
    // the town switch (G590) is decided when the world is composed (app.js TOWN): reload when the row and the world differ
    if (ks.includes('town') && W.FLYDIY_TOWN && townAll() !== !!W.FLYDIY_TOWN.all && W.location && !/[?&]town=/.test(W.location.search || '')) W.location.reload();   // G1526: the budget's cap counted (potato never reloads into Metlakatla)
  };
  const set = (k, v) => {
    if (k === 'preset') { if (!PRESETS[v]) return S; Object.assign(S, PRESETS[v]); S.preset = v; S.build = v; if (!S.fpsOwn) S.fps = FPS_OF(v); }   // G1295: the preset's frame rate, unless the player picked one
    else { S[k] = v; S.preset = presetOf(); if (k === 'fps') S.fpsOwn = true; }
    if (W.FLIGHT_REC && W.FLIGHT_REC.event) W.FLIGHT_REC.event('gfx', null, k + ' = ' + v);   // G620: the flight log's settings events
    save(); apply();
    reloadCheck([k]);
    return Object.assign({}, S);
  };

  // ---- the frame, for the readout ---------------------------------------
  const frames = [];
  let rafId = 0, last = 0, hosts = 0;
  const tick = t => {
    if (last) { frames.push(t - last); if (frames.length > 120) frames.shift(); }
    last = t;
    if (hosts > 0) rafId = W.requestAnimationFrame(tick);
    else { rafId = 0; last = 0; }
  };
  const frameText = () => {
    // G586: the RENDERED frames when the frame clock caps them (the menu's own refresh count would read 60 at a 30 cap)
    const PC = W.FLYDIY_PACE, rec = PC && PC.recent ? PC.recent() : null;
    const src = rec && rec.length >= 10 ? rec : frames;
    if (src.length < 10) return 'measuring the frame…';
    const f = src.slice().sort((a, b) => a - b);
    const med = f[f.length >> 1], p90 = f[Math.floor(f.length * 0.9)];
    let pace = '';
    if (PC && PC.state) { const st = PC.state(); if (!st.legacy) pace = ' · ' + (st.mode === 'auto' ? 'auto, holding ' + st.cap : st.mode === 'off' ? 'uncapped' : 'capped at ' + st.cap) + (st.cap ? ' fps' : '')
      + (st.steady && st.steady.cap ? ' · held to a steady 20 (the 30 missed - a fallback; tries 30 again in ' + st.steady.holdUpS + ' s)' : '')   // STEADY-20: said, never hidden
      // G612: the step-debt guard - the game's time slower than the wall's (the solver cannot keep up)
      + (st.dilation != null && st.dilation < 0.97 ? ' · the game at ' + Math.round(100 * st.dilation) + ' % speed' : ''); }
    // G620: A FREEZE IS KEPT, and said: the history holds every interval (it dropped any of 250 ms or more, so a
    // real freeze never showed here), the worst of them is the max, and the stalls since the page loaded are counted
    const fz = PC && PC.freezes ? PC.freezes() : null;
    const frz = fz && fz.n ? ' · ' + fz.n + (fz.n === 1 ? ' freeze' : ' freezes') + ' of 250 ms or more since load (worst ' + fz.maxMs.toFixed(0) + ' ms, last ' + (fz.agoS || 0).toFixed(0) + ' s ago)' : '';
    return 'last ' + f.length + ' frames: ' + med.toFixed(0) + ' ms median (' + (1000 / med).toFixed(0) + ' fps) · ' + p90.toFixed(0) + ' ms p90 · ' + f[f.length - 1].toFixed(0) + ' ms max' + pace + frz;
  };

  // ---- G760: THE GROUPS (the Jolene playtest's §3, the user: "The graphics option is too long and lacks structure
  // ... we should have collapsable sections for the options sub-categories") ------------------------------------------
  // Every option in exactly ONE group (GATE GFX holds it: none twice, none left out; GATE UISMOKE counts the rows the
  // menu mounts before and after the grouping). The groups are the host's collapsible sections when it gives
  // H.section, and are ordered by what a player reaches for: the cost first, the picture's parts after it.
  const GROUPS = [
    { k: 'perf', label: 'performance', sub: 'the preset, the frame rate, the scale, the smoothing', rows: ['fps', 'scale', 'aa', 'steady', 'evenwait', 'drawDist', 'planeMat', 'cabinOut', 'farTrees', 'litePics'] },
    { k: 'light', label: 'light & shadows', sub: 'the shadows, the light rig, the exposure, the tone curve', rows: ['shadows', 'canopy', 'exposure', 'tone', 'compositing', 'colour'] },
    { k: 'terrain', label: 'terrain & vegetation', sub: 'the ground, the forest, the cover', rows: ['terrain', 'ground', 'density', 'bands', 'treecap', 'sway', 'cover', 'covTufts', 'covBushes', 'covSticks', 'covRocks', 'stripStones', 'covFlowers', 'covReach', 'fieldSparse', 'fieldClumps', 'fieldWide', 'rockLook', 'rockTex', 'debrisLook', 'lawn', 'pavlod', 'pavdetail', 'bumps'] },
    { k: 'water', label: 'water', sub: 'the sea and its reflections', rows: ['water', 'mirror', 'lakeReach', 'mirPlants'] },
    { k: 'sky', label: 'sky', sub: 'the clouds, the mist, the sun', rows: ['clouds', 'mist', 'fmist', 'rain', 'glare'] },
    { k: 'post', label: 'post-fx', sub: 'the passes over the finished frame', rows: ['bloom', 'look', 'lens', 'rays', 'eye'] },
    { k: 'town', label: 'town', sub: 'which towns, their detail, the road furniture', rows: ['town', 'scenery', 'rails', 'poles'] },
    // CONTROLS-STRIP (the user 16 Nov): the eighth fold - what the screen shows over the flight, not the picture's
    { k: 'ui', label: 'interface', sub: 'what the screen shows over the flight', rows: ['ctlstrip', 'lessons'] },
  ];
  const OPT = {}; for (const o of OPTIONS) OPT[o.k] = o;

  // THE WORLD (G434): the map the game boots on - the page's loader published the list and its
  // choice (build.js: ?world=, else this pref, else Jolene); picking another stores it and reloads
  const mountWorld = (body, H) => {
    if (!(Array.isArray(W.FLYDIY_WORLDS) && W.FLYDIY_WORLDS.length)) return false;
    const cur = W.FLYDIY_WORLD || 'none';
    H.row(body, 'world');
    H.pills(body, W.FLYDIY_WORLDS.map(w => ({ label: w.name, value: w.id, title: w.id === 'none' ? 'the procedural 24 km world the game was built on: Home Strip, Skarvik' : w.id === 'testfield' ? 'one runway, its hangar and endless flat ground: the field the test flight flies (G3790)' : 'the island from the data: its own field, dock and village' })),
      o => o.value === cur, o => { if (o.value === cur) return; try { W.localStorage.setItem('flydiy.world', o.value); } catch (e) {} W.location.reload(); });
    H.note(body, 'The map reloads the page. Each map keeps its own saved premises (the scenery editor’s record).');
    return true;
  };
  const mount = (body, H) => {
    // The editor, flight and loading rails launch the same settings panel.
    if (W.document) {
      H.row(body, 'graphics screen');
      H.pills(body, [{ label: 'Open graphics settings', value: 'screen' }],
        () => false, () => SCR.open({ noReload: !!H.noReload, after: H.refresh }));
    }
    if (typeof H.section !== 'function') mountWorld(body, H);
    const tail = body;
    const readout = H.note(tail, frameText());
    const L = HW.last();
    if (L && PRESETS[L.from] && L.to === S.preset) {
      H.row(tail, 'measured');
      H.note(tail, HW.words(L));
      if (L.reload && !H.noReload) H.pills(tail, [{ label: 'reload to build lighter', value: 'reload' }],
        () => false, () => W.location.reload());
    }
    if (typeof H.section !== 'function' && W.FLIGHT_REC && W.FLIGHT_REC.mount) W.FLIGHT_REC.mount(body, H);
    // THE STORAGE LINE (LOADING S4, the user: "a clear button from the interface
    // to refresh caches manually, and show the version numbers local and server
    // side"): the build this page runs, the server's (version.json, no-store),
    // the media cache's size, the worker's state - and the button
    if (W.STORAGE && tail && !H.noReload) {   // (B8: its button reloads the page)
      H.row(tail, 'storage');
      const st = H.note(tail, W.STORAGE.line());
      const upd = () => { if (st && tail.isConnected) st.textContent = W.STORAGE.line(); };
      W.STORAGE.checkServer().then(upd); W.STORAGE.measure().then(upd);
      H.pills(tail, [{ label: 'refresh caches', value: 'refresh', title: 'drop the media cache, update the worker and reload the page' }],
        () => false, () => { if (st) st.textContent = 'refreshing…'; W.STORAGE.refresh(); });
    }
    if (!readout) return;
    hosts++;
    if (!rafId) { last = 0; rafId = W.requestAnimationFrame(tick); }
    const iv = setInterval(() => {
      if (!body.isConnected) { clearInterval(iv); hosts = Math.max(0, hosts - 1); return; }
      if (readout && readout.textContent !== undefined) readout.textContent = frameText();
    }, 500);
  };

  // ---- G1995 (HW-COVERAGE): THE RUNTIME STEP-DOWN ------------------------------------------------------------------
  // The welcome picks a preset from the card's NAME (welcome.js gpuClass); nothing ever checked it against the frame. The
  // user's GTX 1660 Ti laptop took 'retro' by name and drew the stand and the taxi at 3-4 fps for 15 min: the frame clock's
  // auto only moves between 60 and 30 (and only on 'auto', ultra's - G1295), the render scale's auto only when the player
  // picked it (aa_resolve.js AUTO) - no rung below the preset existed. So: where the delivered frame rate stays far under
  // the frame cap's (under FLOOR_FPS over WIN_MS, the first SETTLE_MS of a state left out) in the SHED or ON THE GROUND (the
  // stand, the taxi), the preset steps down ONE rung (ORDER: ultra > gamer > current > retro > potato > laptop) - once per
  // state a page, through the settings screen like a pick in the menu - and says so on screen and in the GRAPHICS menu
  // (`measured`, with the way back). The step is saved (S.hw; the measured class per card under flydiy.hwclass).
  // NEVER FIGHTS A CHOICE: a pick in the menu (S.own), a preset picked on the welcome other than its suggestion, a custom
  // mix, ?gfx= in the URL - none is ever lowered. NEVER ON A RIG: a driven / headless browser, or a page from localhost (the
  // box's rigs drive a headed Chrome there) - ?hwstep=1 turns it on for a rig, ?hwstep=0 off anywhere. Off, nothing runs:
  // no timer, no reading.
  if (!('own' in S)) S.own = false;           // (keys in S before load(): load() reads back only the keys S has)
  if (!('hw' in S)) S.hw = null;
  // HW-FLIGHT (A0 14 Dec, the user's GTX 1060 log: retro -> potato at 900 s, 12 fps ON THE RUNWAY, put up a 67 s settings
  // screen mid-flight): THE STEP NEVER PUTS UP A SCREEN IN FLIGHT. A step measured on the ground (the stand, the taxi, a
  // landing) is RECORDED here and applied at the next garage (the shed's first tick) or roll-out screen (applyPending), with
  // the quiet note; the aeroplane flying keeps its preset. Saved, so a reload in between still applies it in the garage
  if (!('hwPending' in S)) S.hwPending = null;
  const HW = (() => {
    const ORDER = ['laptop', 'potato', 'retro', 'current', 'gamer', 'ultra'];   // GATE GFX holds welcome.js's ORDER to the presets
    const P = { FLOOR_FPS: 15, WIN_MS: 8000, SETTLE_MS: 5000, TICK_MS: 1000, MIN_FRAMES: 12, READINGS: 2 };
    const q = () => (W.location && W.location.search) || '';
    const host = () => (W.location && W.location.hostname) || '';
    const st = { on: false, why: '', kind: null, since: 0, stepped: [], last: null, ticks: 0, iv: 0, reading: null, inputT: -1e9 };
    // why the step-down stands down here (the page's own place), '' when it may run
    function offWhy() {
      if (/[?&]hwstep=0/.test(q())) return '?hwstep=0';
      if (FORCE('hwstep')) return '';
      if (RIG) return 'a rig (a driven or headless browser)';
      if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(host())) return 'localhost (a rig or a dev server)';
      if (/[?&]gfx=[a-z]/.test(q())) return '?gfx= chose the preset';
      return '';
    }
    // the player's own choice: never lowered
    function explicit() {
      if (S.own) return 'your pick in the menu';
      if (!PRESETS[S.preset]) return 'your own mix (custom)';
      if (/[?&]gfx=[a-z]/.test(q()) && !FORCE('hwstep')) return '?gfx=';
      try { const r = JSON.parse(W.localStorage.getItem('flydiy.welcome') || 'null');
            if (r && r.preset && r.suggested && r.preset !== r.suggested && r.preset === S.preset) return 'your pick on the welcome screen'; } catch (e) {}
      return '';
    }
    // THE DECISION, pure (GATE HWCOV): { preset, fps, frames, kind, stepped[], explicit } -> { to: preset | null, why }
    function decide(r) {
      if (!r || !r.kind) return { to: null, why: 'no state measured' };
      if (r.explicit) return { to: null, why: 'never lowers ' + r.explicit };
      if ((r.stepped || []).indexOf(r.kind) >= 0) return { to: null, why: 'already stepped down once in the ' + r.kind };
      if (!(r.frames >= P.MIN_FRAMES)) return { to: null, why: 'too few frames (' + (r.frames | 0) + ')' };
      if (!(r.fps < P.FLOOR_FPS)) return { to: null, why: 'holds ' + (+r.fps || 0).toFixed(1) + ' fps' };
      const i = ORDER.indexOf(r.preset);
      if (i < 0) return { to: null, why: 'not a preset (' + r.preset + ')' };
      if (i === 0) return { to: null, why: 'the lightest preset already' };
      if (r.floor && i <= ORDER.indexOf(r.floor)) return { to: null, why: 'the lightest rung of the full game already (' + r.floor + ')' };   // WS-455: the phone rung is the light experience's, never a step down
      return { to: ORDER[i - 1], why: (+r.fps).toFixed(1) + ' fps in the ' + r.kind + ' on ' + r.preset };
    }
    // the state the page is in: 'shed', 'ground' (the stand and the taxi), else null (in the air, under a screen, paused away)
    function kindNow() {
      const B = W.BOOT;
      if (B && (B.state !== 'gone' || (typeof B.busy === 'function' && B.busy()))) return null;
      if (W.document && W.document.hidden) return null;
      const body = W.document && W.document.body;
      if (body && body.classList && body.classList.contains('mode-ws')) return 'shed';
      const R = W.FLIGHT_REC && W.FLIGHT_REC.rec;
      if (R && R.frame > 0) { const row = R.row(R.frame - 1); if (row && row.agl === row.agl && row.agl < 3 && !(row.spd >= 15)) return 'ground'; return null; }
      return null;
    }
    // the last WIN_MS of rendered frames (the recorder's ring; a hidden gap or a frame under a screen left out):
    // delivered fps, the median frame, the median GPU timer and loop work
    function measure(winMs) {
      winMs = winMs || P.WIN_MS;
      const R = W.FLIGHT_REC && W.FLIGHT_REC.rec;
      const dts = [], gpus = [], works = [];
      if (R && R.frame > 0) {
        const F = R.F || {}, last = R.row(R.frame - 1), tEnd = last ? last.t : 0;
        for (let f = R.frame - 1; f >= Math.max(0, R.frame - Math.min(R.N || 4096, 4096)); f--) {
          const row = R.row(f); if (!row || tEnd - row.t >= winMs) break;
          const fl = row.flags | 0; if ((F.away && (fl & F.away)) || (F.boot && (fl & F.boot)) || !(row.dt === row.dt)) continue;
          dts.push(row.dt); if (row.gpu === row.gpu) gpus.push(row.gpu); if (row.work === row.work) works.push(row.work);
        }
      } else {
        const PC = W.FLYDIY_PACE, rec = PC && PC.recent ? PC.recent() : null;   // (the recorder off: the clock's own history)
        if (rec) { let sum = 0; for (let i = rec.length - 1; i >= 0 && sum < winMs; i--) { dts.push(rec[i]); sum += rec[i]; } }
      }
      const med = a => { if (!a.length) return NaN; const b = a.slice().sort((x, y) => x - y); return b[b.length >> 1]; };
      const sum = dts.reduce((a, b) => a + b, 0);
      return { frames: dts.length, fps: sum > 0 ? 1000 * dts.length / sum : 0, medMs: med(dts), gpuMs: med(gpus), workMs: med(works) };
    }
    function gpuName() { try { const E = W.WELCOME && W.WELCOME.env; return E && W.WELCOME.cleanGpu ? W.WELCOME.cleanGpu(E.gpu) : ''; } catch (e) { return ''; } }
    function noteOnScreen(L) {
      const d = W.document; if (!d || !d.createElement || !d.body) return;
      let el = d.getElementById('hwNote');
      if (!el) { el = d.createElement('div'); el.id = 'hwNote';
        el.style.cssText = 'position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:85;max-width:min(560px,92vw);padding:10px 34px 10px 14px;' +
          'background:rgba(26,24,21,.92);color:#f4efe6;border:1px solid rgba(255,255,255,.14);border-radius:8px;font:400 13px/1.45 system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.35)';
        const x = d.createElement('button'); x.textContent = '×'; x.type = 'button'; x.setAttribute('aria-label', 'close');
        x.style.cssText = 'position:absolute;top:4px;right:6px;background:none;border:0;color:inherit;font-size:18px;cursor:pointer';
        x.onclick = () => { el.hidden = true; }; el.appendChild(x); el.appendChild(d.createElement('span')); d.body.appendChild(el); }
      el.lastChild.textContent = 'Your machine measured slower than its class (' + L.fps.toFixed(1) + ' fps ' + (L.kind === 'shed' ? 'in the shed' : 'on the ground') +
        ' on ' + (PRESET_LABEL[L.from] || L.from) + ') - graphics lowered to ' + (PRESET_LABEL[L.to] || L.to) + '. Change it in GRAPHICS.';
      // POTATO-DEEP's catch: the BUDGETS levers that are BUILD-time (the impostor tile, the aeroplane's atlas, the flown bake,
      // the town under the screen, the mips) apply at the next load - the step's drawn rows are live, the memory is not
      let rl = d.getElementById('hwNoteReload');
      if (L.reload) {
        if (!rl) { rl = d.createElement('button'); rl.id = 'hwNoteReload'; rl.type = 'button';
          rl.style.cssText = 'display:block;margin-top:6px;font:600 12px system-ui,sans-serif;padding:3px 10px;border-radius:5px;border:1px solid #888;background:#2c2a26;color:inherit;cursor:pointer';
          rl.onclick = () => { try { W.location.reload(); } catch (e) {} }; el.insertBefore(rl, el.firstChild.nextSibling); }
        rl.textContent = 'reload to build lighter (' + L.reload.join(', ') + ' - less memory, a shorter load)'; rl.hidden = false;
      } else if (rl) rl.hidden = true;
      el.hidden = false;
      clearTimeout(el._t); el._t = setTimeout(() => { el.hidden = true; }, L.reload ? 30000 : 15000);
    }
    function step(to, r, applied) {
      const from = S.preset;
      const L = { from, to, kind: r.kind, fps: +r.fps.toFixed(2), medMs: +(r.medMs || 0).toFixed(1), gpuMs: r.gpuMs === r.gpuMs ? +r.gpuMs.toFixed(1) : null,
                  workMs: r.workMs === r.workMs ? +r.workMs.toFixed(1) : null, gpu: gpuName(), at: new Date().toISOString(), t: Math.round(performance.now()) };
      // the build-time levers the new rung lowers (BUDGETS: applied at the next load) - the note offers the reload
      // (POTATO-DEEP's list: shedGlass and the msaa cap are live, town reloads by its own rule)
      { const BT = ['mipSkip', 'townBoot', 'parked', 'forestK', 'impTile', 'aeroAtlas', 'flownBake', 'islandHalf', 'islandColour', 'patchTolPx', 'cabinFar', 'shedLamps'], a = BUDGETS[S.build] || {}, b = BUDGETS[to] || {};
        const ch = BT.filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k])); if (ch.length) L.reload = ch; }
      if (applied) L.applied = applied;      // (HW-FLIGHT: measured in flight, applied here)
      if (st.stepped.indexOf(r.kind) < 0) st.stepped.push(r.kind);
      st.last = L;
      set('preset', to);                     // (saved, applied, logged as a 'gfx' event - S.own untouched: not the player's pick)
      S.hw = L; save();
      try { W.localStorage.setItem('flydiy.hwclass', JSON.stringify(L)); } catch (e) {}
      if (W.FLIGHT_REC && W.FLIGHT_REC.event) W.FLIGHT_REC.event('hwstep', null, L);
      noteOnScreen(L);
      if (typeof W.FLYDIY_SETTLE === 'function') W.FLYDIY_SETTLE('preset');   // the new programs under the settings screen
      st.since = 0;
    }
    // HW-FLIGHT: the step measured in flight, applied now (the garage, or the roll-out screen: app.js may call it there) -
    // unless the player chose since (a pick in the menu, a custom mix: never lowered) or the preset already moved off its 'from'
    function applyPending(where) {
      const Pd = S.hwPending;
      if (!Pd) return null;
      S.hwPending = null; save();
      if (explicit() || S.preset !== Pd.from || !PRESETS[Pd.to]) return null;
      step(Pd.to, { kind: Pd.kind, fps: Pd.fps, medMs: Pd.medMs, gpuMs: Pd.gpuMs == null ? NaN : Pd.gpuMs, workMs: Pd.workMs == null ? NaN : Pd.workMs }, where || 'garage');
      return st.last;
    }
    function tick() {
      st.ticks++;
      if (st.held) { st.kind = null; return; }   // (the self-test holds it: its variants are not the player's frame)
      const k = kindNow(), t = performance.now();
      if (k === 'shed' && S.hwPending) applyPending('garage');
      if (k !== st.kind) { st.kind = k; st.since = t; st.below = 0; return; }
      if (!k || !st.since || t - st.since < P.SETTLE_MS + P.WIN_MS) return;
      // the SHED with the player's hands on the editor (a slider dragged, a click, the wheel) in the window: the frames are the
      // editor's rebuilds, not the picture's - no reading (GARAGE-LAG's case is not the graphics card's)
      if (k === 'shed' && t - st.inputT < P.WIN_MS) { st.since = t - P.SETTLE_MS; return; }
      const m = measure(P.WIN_MS);
      const r = Object.assign({ preset: S.preset, kind: k, stepped: st.stepped, explicit: explicit(), floor: (W.PROFILE && W.PROFILE.name === 'phone') ? null : 'potato' }, m);
      const d = decide(r); st.reading = Object.assign({ verdict: d.why }, m, { kind: k });
      // G1997b THE PLATEAU (A0, the laptop's ?diag: its card changed state mid-run, ~3x): a step needs TWO readings running under the
      // floor in the same state - one slow window (a clock ramp, a transient) is not a machine's class
      st.below = d.to ? (st.below || 0) + 1 : 0;
      if (d.to && st.below >= P.READINGS) {
        st.below = 0;
        if (k === 'shed') step(d.to, r);
        else {                                // HW-FLIGHT: in flight, recorded only - no preset change, no screen
          st.stepped.push(k);
          S.hwPending = { to: d.to, from: S.preset, kind: k, fps: +r.fps.toFixed(2), medMs: +(r.medMs || 0).toFixed(1), gpuMs: r.gpuMs === r.gpuMs ? +r.gpuMs.toFixed(1) : null,
                          workMs: r.workMs === r.workMs ? +r.workMs.toFixed(1) : null, at: new Date().toISOString() };
          save();
          if (W.FLIGHT_REC && W.FLIGHT_REC.event) W.FLIGHT_REC.event('hwstep-pending', null, S.hwPending);
        }
      }
      else st.since = t - P.SETTLE_MS;       // (judged: the next reading is a fresh window, WIN_MS on)
    }
    function start() {
      st.why = offWhy(); st.on = !st.why;
      if (st.on && W.addEventListener) for (const ev of ['pointerdown', 'input', 'wheel', 'keydown']) W.addEventListener(ev, () => { st.inputT = performance.now(); }, { capture: true, passive: true });
      if (st.on && !st.iv && typeof setInterval === 'function') st.iv = setInterval(tick, P.TICK_MS);
    }
    return {
      P, ORDER, decide, measure, start, tick, explicit, offWhy, applyPending, pending: () => S.hwPending || null,
      reveal: () => { st.kind = null; st.since = 0; },
      hold: on => { st.held = !!on; return st.held; },   // diag.js (?diag) holds it while it measures   // (app.js flRevealStart: the flight's first frames are not a reading)
      last: () => S.hw || null,
      words: L => 'on ' + (L.at || '').slice(0, 10) + ' this machine drew ' + L.fps + ' fps ' + (L.kind === 'shed' ? 'in the shed' : 'on the ground') + ' on ' +
                  (PRESET_LABEL[L.from] || L.from) + (L.gpuMs ? ' (' + L.gpuMs + ' ms of GPU a frame)' : '') + ': the game lowered it to ' + (PRESET_LABEL[L.to] || L.to) + '.',
      state: () => ({ on: st.on, why: st.why, kind: st.kind, stepped: st.stepped.slice(), last: st.last, reading: st.reading, ticks: st.ticks, explicit: explicit() }),
    };
  })();
  // ---- THE GRAPHICS SCREEN (the user 9 Dec: "a new better UI for those options. Let's have only the option names and choices,
  // typical video game graphic settings menu. The current menu is confusing and too long and too narrow ... designed as a screen?
  // And also an apply button, so changes can be made without waiting on every drop box or slider? With the presets selectable at
  // the top, changing the options below. And the options requiring a restart clearly identified. The whole thing well categorised,
  // the water options unified (simple, auto and full, no need for 2 rows)") --------------------------------------------------------
  // One overlay over whatever page shows (garage or flight): the six rungs across the top, the categories down the left, each option
  // as its name and its choices. A pick only changes the PENDING set (nothing recompiles, nothing re-streams); Apply commits them all
  // at once (setMany: one save, one apply, one settle screen, one reload check). The rows that need a restart wear a badge, and Apply
  // says "apply and restart" when one of them changed. The rails launch this panel.
  const RUNG = { laptop: ['0', 'Phone', 'phones, Intel HD / UHD, AMD integrated'], potato: ['1', 'Laptop', 'Iris Xe, GTX 600-900, GT / MX'],
                 retro: ['2', 'Retro', 'GTX 1060, RX 580 class'], current: ['3', 'Current', 'RTX 3060 class'],
                 gamer: ['4', 'Gamer', 'RTX 3080 class'], ultra: ['5', 'Ultra', 'everything at its maximum'] };
  // the water and its mirror as ONE choice (the user 9 Dec): simple / auto / full - a saved mix the three do not name ('on', the live
  // mirror everywhere) reads as 'custom' and stays until a choice is picked
  const WATER = [
    { v: 'simple', label: 'simple', why: 'the swell’s shading and the sun’s glitter; the water reflects the sky and its clouds, never the shore', set: { water: 'simple', mirror: 'off' } },
    { v: 'auto',   label: 'auto', why: 'simple water, and the shore, the trees and the aeroplane reflected in it from a low eye - switched off over land and faded out from 500 to 900 m up', set: { water: 'simple', mirror: 'auto' } },
    { v: 'full',   label: 'full', why: 'the wind’s ripples, the near sea lifted by the swell and the foam, with the reflections of auto', set: { water: 'full', mirror: 'auto' } } ];
  const waterOf = v => { const w = WATER.find(x => x.set.water === v.water && x.set.mirror === v.mirror); return w ? w.v : 'custom'; };
  const SCREEN = [
    // MENU-SPLIT (the user, 19 Dec: "possibly split menus having too many options in the graphics menu"): 'Ground & forest' had grown to 24
    // rows, so it is four pages of nine rows at most; GATE GFX holds the count
    { k: 'display', label: 'Display', rows: ['fps', 'steady', 'evenwait', 'aa', 'scale', 'drawDist', 'planeMat', 'cabinOut', 'litePics'] },
    { k: 'ground',  label: 'Ground & runways', rows: ['ground', 'terrain', 'pavdetail', 'pavlod', 'bumps', 'stripStones'] },
    { k: 'trees',   label: 'Trees', rows: ['density', 'bands', 'treecap', 'farTrees', 'canopy', 'sway'] },
    { k: 'grass',   label: 'Grass', rows: ['covTufts', 'fieldSparse', 'fieldClumps', 'fieldWide', 'lawn'] },
    { k: 'plants',  label: 'Plants & rocks', rows: ['cover', 'covReach', 'covBushes', 'covFlowers', 'covSticks', 'debrisLook', 'covRocks', 'rockLook', 'rockTex'] },
    { k: 'sky',     label: 'Sky & light', rows: ['shadows', 'clouds', 'mist', 'fmist', 'rain', 'glare'] },
    { k: 'water',   label: 'Water', rows: ['water', 'waterDetail', 'mirror', 'lakeReach', 'mirPlants'] },
    { k: 'effects', label: 'Effects', rows: ['bloom', 'rays', 'lens', 'look', 'eye'] },
    { k: 'town',    label: 'Towns', rows: ['town', 'scenery', 'rails', 'poles'] },
    { k: 'colour',  label: 'Colour', rows: ['tone', 'exposure', 'compositing', 'colour'] },
    { k: 'ui',      label: 'Interface', rows: ['ctlstrip', 'lessons'] } ];
  // an option the pages above do not name (a new row, e.g. World's cover sliders) goes on the page of its menu group, never nowhere
  const GROUP_PAGE = { perf: 'display', light: 'sky', terrain: 'ground', water: 'water', sky: 'sky', post: 'effects', town: 'town', ui: 'ui' };
  const pages = () => { const named = new Set([].concat(...SCREEN.map(c => c.rows)).concat(['mirror'])), out = SCREEN.map(c => ({ k: c.k, label: c.label, rows: c.rows.slice() }));
    for (const g of GROUPS) for (const k of g.rows) if (!named.has(k)) { const pg = out.find(c => c.k === (GROUP_PAGE[g.k] || 'display')); pg.rows.push(k); named.add(k); }
    // WS-458: the pages and rows that do nothing in the Workshop (profile.js WORKSHOP.gfxPage / gfxRow)
    const P = W && W.PROFILE;
    if (P && P.wsHide && P.workshop && P.workshop()) return out.filter(c => !P.wsHide('gfxPage', c.k)).map(c => Object.assign(c, { rows: c.rows.filter(r => !P.wsHide('gfxRow', r)) }));
    return out; };
  const SCREEN_LABEL = { aa: 'anti-aliasing', ground: 'ground textures', bands: 'forest detail', fps: 'frame rate', eye: 'auto exposure' };
  // the restart a row needs: 'always' (the page is rebuilt), 'on' (only turning it on), or none
  const restartOf = k => (k === 'fmist' ? 'on' : OPT[k] && OPT[k].reload ? 'always' : null);
  const needsRestart = (k, v) => {
    if (k === 'fmist') return v === 'on' && !!(W.FMIST && !W.FMIST.ON);
    if (k === 'clouds') return !!(W.FMIST && W.FMIST.ON && W.FMIST.automatic &&
      W.FMIST.methodForClouds(v) !== (W.FMIST.A ? 'a' : 'c'));
    if (k === 'colour') return W.THREE && W.THREE.ColorManagement ? (v === 'managed') !== !!W.THREE.ColorManagement.enabled : true;
    if (k === 'town') return !W.FLYDIY_TOWN || (v === 'all') !== !!W.FLYDIY_TOWN.all;
    return !!restartOf(k); };
  // several rows at once: one save, one apply, one reload check (and the caller's one settle screen)
  const setMany = vals => {
    const ks = Object.keys(vals).filter(k => k === 'preset' || OPT[k]);
    if (!ks.length) return Object.assign({}, S);
    for (const k of ks) if (k !== 'preset') S[k] = vals[k];
    if (vals.preset && PRESETS[vals.preset]) { S.build = vals.preset; }
    if ('fps' in vals) S.fpsOwn = true;
    S.preset = presetOf(); if (PRESETS[S.preset]) S.build = S.preset;
    if (!S.fpsOwn) S.fps = FPS_OF(S.preset);
    S.own = true;   // G1995: a pick on the screen is the player's own, the step-down never fights it
    if (W.FLIGHT_REC && W.FLIGHT_REC.event) W.FLIGHT_REC.event('gfx', null, 'screen: ' + ks.map(k => k + ' = ' + vals[k]).join(', '));
    save(); apply(); reloadCheck(ks);
    return Object.assign({}, S);
  };
  const pendingPreset = P => { for (const p in PRESETS) if (OPTIONS.every(o => o.free || PRESETS[p][o.k] === P[o.k])) return p; return 'custom'; };
  const suggested = () => { try { const v = JSON.parse(W.localStorage.getItem('flydiy.welcome') || 'null'); return v && PRESETS[v.suggested] ? v.suggested : null; } catch (e) { return null; } };
  const CSS = `
#gfxScreen{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;background:rgba(10,9,8,.62);backdrop-filter:blur(6px);
  font-family:'IBM Plex Sans',ui-sans-serif,system-ui,sans-serif;color:var(--ed-ink,#f4efe6);--g-acc:var(--ed-acc,#e6dbc9);--g-acc-ink:var(--ed-acc-ink,#221f1b);
  --g-hair:var(--ed-hair,rgba(255,248,236,.09));--g-bd:var(--ed-border,rgba(255,248,236,.14));--g-dim:var(--ed-dim,#c0b8ac);--g-faint:var(--ed-faint,#97907f);--g-warn:var(--ed-warn,#d8a07a)}
#gfxScreen *{box-sizing:border-box}
#gfxScreen .gsPanel{width:min(1120px,96vw);height:min(780px,94vh);display:grid;grid-template-rows:auto auto minmax(0,1fr) auto;background:var(--ed-panel,#201d1a);
  border:1px solid var(--g-bd);border-radius:10px;box-shadow:0 24px 80px rgba(0,0,0,.55);overflow:hidden}
#gfxScreen .gsHead{display:flex;align-items:center;gap:14px;padding:16px 22px 10px}
#gfxScreen .gsHead h2{margin:0;font:600 20px/1.1 'IBM Plex Sans',sans-serif;letter-spacing:.02em;flex:1}
#gfxScreen button{font:inherit;color:inherit;cursor:pointer}
#gfxScreen .gsX{background:none;border:1px solid var(--g-bd);border-radius:6px;width:34px;height:34px;font-size:18px;line-height:1}
#gfxScreen .gsRungs{display:grid;grid-template-columns:repeat(6,minmax(0,1fr)) auto;gap:8px;padding:4px 22px 16px;border-bottom:1px solid var(--g-hair)}
#gfxScreen .gsRung{position:relative;text-align:left;background:rgba(255,255,255,.04);border:1px solid var(--g-bd);border-radius:8px;padding:9px 11px 10px;min-height:74px}
#gfxScreen .gsRung:hover{border-color:rgba(255,255,255,.32)}
#gfxScreen .gsRung b{display:block;font:600 22px/1 'IBM Plex Sans',sans-serif;opacity:.55}
#gfxScreen .gsRung span{display:block;font-weight:600;font-size:14px;margin-top:5px}
#gfxScreen .gsRung small{display:block;font-size:11px;color:var(--g-faint);margin-top:2px;line-height:1.25}
#gfxScreen .gsRung.on{background:var(--g-acc);color:var(--g-acc-ink);border-color:var(--g-acc)}
#gfxScreen .gsRung.on b{opacity:.8}#gfxScreen .gsRung.on small{color:rgba(34,31,27,.72)}
#gfxScreen .gsRung i{position:absolute;top:8px;right:9px;font-style:normal;font-size:10px;letter-spacing:.06em;text-transform:uppercase;color:var(--g-warn)}
#gfxScreen .gsRung.on i{color:#7a4a20}
#gfxScreen .gsCustom{align-self:stretch;display:flex;align-items:center;padding:0 12px;border:1px dashed var(--g-bd);border-radius:8px;font-size:13px;color:var(--g-faint)}
#gfxScreen .gsCustom.on{border-style:solid;border-color:var(--g-acc);color:var(--ed-ink,#f4efe6)}
#gfxScreen .gsBody{display:grid;grid-template-columns:190px minmax(0,1fr);min-height:0}
#gfxScreen .gsNav{border-right:1px solid var(--g-hair);padding:12px 10px;overflow:auto}
#gfxScreen .gsNav button{display:flex;justify-content:space-between;width:100%;text-align:left;background:none;border:0;border-radius:6px;padding:9px 12px;font-size:14px;color:var(--g-dim)}
#gfxScreen .gsNav button:hover{background:rgba(255,255,255,.05);color:var(--ed-ink,#f4efe6)}
#gfxScreen .gsNav button.on{background:var(--ed-acc-soft,rgba(230,219,201,.14));color:var(--ed-ink,#f4efe6);font-weight:600}
#gfxScreen .gsNav em{font-style:normal;font-size:11px;color:var(--g-warn)}
#gfxScreen .gsRows{overflow:auto;padding:8px 22px 16px}
#gfxScreen .gsRow{display:grid;grid-template-columns:210px minmax(0,1fr);gap:14px;align-items:center;padding:11px 0;border-bottom:1px solid var(--g-hair)}
#gfxScreen .gsName{font-size:14px;font-weight:500}
#gfxScreen .gsName.ch::after{content:'';display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--g-warn);margin-left:8px;vertical-align:middle}
#gfxScreen .gsBadge{display:inline-block;margin-left:8px;font-size:10px;letter-spacing:.05em;text-transform:uppercase;padding:2px 6px;border-radius:4px;border:1px solid var(--g-warn);color:var(--g-warn);vertical-align:1px}
#gfxScreen .gsSeg{display:flex;flex-wrap:wrap;gap:4px}
#gfxScreen .gsSeg button{background:var(--ed-btn-bg,rgba(255,255,255,.06));border:1px solid var(--ed-btn-bd,rgba(255,255,255,.18));border-radius:6px;padding:6px 12px;font-size:13px;min-width:62px}
#gfxScreen .gsSeg button:hover{border-color:rgba(255,255,255,.34)}
#gfxScreen .gsSeg button.on{background:var(--g-acc);color:var(--g-acc-ink);border-color:var(--g-acc);font-weight:600}
#gfxScreen .gsSeg button[disabled]{opacity:.4;cursor:default}
#gfxScreen .gsFoot{display:flex;align-items:center;gap:10px;padding:12px 22px;border-top:1px solid var(--g-hair);background:rgba(0,0,0,.12)}
#gfxScreen .gsHelp{flex:1;font-size:12.5px;color:var(--g-dim);line-height:1.35;min-height:2.7em;display:flex;align-items:center}
#gfxScreen .gsBtn{background:var(--ed-btn-bg,rgba(255,255,255,.06));border:1px solid var(--ed-btn-bd,rgba(255,255,255,.18));border-radius:6px;padding:9px 16px;font-size:14px}
#gfxScreen .gsBtn.pri{background:var(--g-acc);color:var(--g-acc-ink);border-color:var(--g-acc);font-weight:600;min-width:130px}
#gfxScreen .gsBtn[disabled]{opacity:.4;cursor:default}
@media (max-width:760px){#gfxScreen .gsRungs{grid-template-columns:repeat(3,minmax(0,1fr))}#gfxScreen .gsCustom{grid-column:1/-1;justify-content:center;padding:6px}
  #gfxScreen .gsBody{grid-template-columns:1fr;grid-template-rows:auto minmax(0,1fr)}#gfxScreen .gsNav{display:flex;overflow-x:auto;border-right:0;border-bottom:1px solid var(--g-hair);padding:6px}
  #gfxScreen .gsNav button{width:auto;white-space:nowrap}#gfxScreen .gsRow{grid-template-columns:1fr;gap:6px}#gfxScreen .gsRung small{display:none}}
/* PHONE-GFX (the user 19 Dec: "the new graphics menu does not render correctly on the phone"): on a phone's screen, upright or sideways, the
   head, the six rungs and the foot took the whole height and the options had none. One line each; the options get the rest */
@media (max-width:760px),(max-height:520px){
  #gfxScreen .gsPanel{width:100vw;height:100vh;height:100dvh;border:0;border-radius:0;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
  #gfxScreen .gsHead{padding:8px 12px 6px;gap:8px}#gfxScreen .gsHead h2{font-size:16px}#gfxScreen .gsX{width:44px;height:40px}
  #gfxScreen .gsRungs{display:flex;overflow-x:auto;gap:6px;padding:2px 12px 8px}
  #gfxScreen .gsRung{flex:1 0 auto;min-height:40px;padding:6px 12px;display:flex;align-items:center;gap:6px}
  #gfxScreen .gsRung b{font-size:14px}#gfxScreen .gsRung span{margin-top:0;font-size:13px}#gfxScreen .gsRung small,#gfxScreen .gsRung i{display:none}
  #gfxScreen .gsCustom{flex:none;padding:0 12px}
  #gfxScreen .gsBody{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr)}
  #gfxScreen .gsNav{display:flex;overflow-x:auto;border-right:0;border-bottom:1px solid var(--g-hair);padding:4px 8px}
  #gfxScreen .gsNav button{width:auto;white-space:nowrap;min-height:40px;align-items:center;gap:6px}
  #gfxScreen .gsRows{padding:4px 12px 12px;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}
  #gfxScreen .gsSeg button{min-height:40px;min-width:52px}
  #gfxScreen .gsFoot{padding:6px 12px;gap:8px}#gfxScreen .gsHelp,#gfxScreen .gsCaches{display:none}
  #gfxScreen .gsFoot .gsBtn{flex:1;min-width:0;min-height:42px;padding:6px 4px;font-size:12px;letter-spacing:0;white-space:nowrap}}
/* sideways (how the game is held): the rungs and the cross on one line, the categories down the left - the options get the height */
@media (max-height:520px) and (min-width:560px){
  #gfxScreen .gsPanel{grid-template-columns:minmax(0,1fr) auto;grid-template-rows:auto minmax(0,1fr) auto}
  #gfxScreen .gsHead{grid-area:1/2;padding:6px 12px 6px 0;border-bottom:1px solid var(--g-hair)}#gfxScreen .gsHead h2,#gfxScreen .gsHead .gsBtn{display:none}
  #gfxScreen .gsRungs{grid-area:1/1;padding:6px 8px 6px 12px}
  #gfxScreen .gsBody{grid-area:2/1/3/-1;grid-template-columns:136px minmax(0,1fr);grid-template-rows:minmax(0,1fr)}#gfxScreen .gsFoot{grid-area:3/1/4/-1}
  #gfxScreen .gsNav{display:block;overflow:hidden auto;border-right:1px solid var(--g-hair);border-bottom:0;padding:4px 6px}
  #gfxScreen .gsNav button{width:100%;min-height:36px;padding:6px 8px;font-size:12px;letter-spacing:0;white-space:normal}
  #gfxScreen .gsRow{grid-template-columns:130px minmax(0,1fr);gap:10px;padding:7px 0}}
html.phone #gfxScreen :is(.gsRungs,.gsNav){scrollbar-width:none}html.phone #gfxScreen :is(.gsRungs,.gsNav)::-webkit-scrollbar{display:none}
/* WS-455: the experience switch stays in the head on every screen (the sideways phone hides the head's other buttons) */
#gfxScreen .gsHead .gsBtn.gsExp{display:inline-block;white-space:nowrap}`;
  const SCR = (() => {
    let root = null, P = null, cat = 'display', opts = {};
    const D = () => W.document;
    const el = (tag, cls, txt) => { const e = D().createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
    const keys = () => OPTIONS.map(o => o.k);
    const changed = () => keys().filter(k => P[k] !== S[k]);
    const help = t => { const h = root && root.querySelector('.gsHelp'); if (h) h.textContent = t || frameText(); };
    const close = () => { if (!root) return; root.remove(); root = null; D().removeEventListener('keydown', onKey, true); };
    const onKey = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } };
    const pickPreset = p => {
      for (const [k, v] of Object.entries(PRESETS[p])) {
        if (!opts.noReload || !needsRestart(k, v)) P[k] = v;
      }
      if (!S.fpsOwn) P.fps = FPS_OF(p);
      draw();
    };
    const rowFor = (host, k) => {
      if (k === 'water') {
        const cur = waterOf(P), was = waterOf(S);
        const r = el('div', 'gsRow'), n = el('div', 'gsName' + (cur !== was ? ' ch' : ''), 'water');
        const seg = el('div', 'gsSeg');
        for (const w of WATER) { const b = el('button', cur === w.v ? 'on' : '', w.label); b.type = 'button';
          b.onmouseenter = b.onfocus = () => help('Water · ' + w.label + ': ' + w.why);
          b.onclick = () => { Object.assign(P, w.set); draw(); }; seg.appendChild(b); }
        if (cur === 'custom') { const b = el('button', 'on', 'custom'); b.disabled = true; b.title = 'your own mix (the mirror on everywhere): pick one of the three to replace it'; seg.appendChild(b); }
        r.appendChild(n); r.appendChild(seg); host.appendChild(r); return;
      }
      if (k === 'waterDetail') k = 'water';
      const o = OPT[k]; if (!o) return;
      const r = el('div', 'gsRow'), n = el('div', 'gsName' + (P[k] !== S[k] ? ' ch' : ''), SCREEN_LABEL[k] || o.label);
      const rs = restartOf(k);
      if (rs) { const b = el('span', 'gsBadge', rs === 'on' ? 'restart to turn on' : 'restart'); b.title = 'the page reloads to apply this one'; n.appendChild(b); }
      const seg = el('div', 'gsSeg');
      for (const st of o.steps) {
        const b = el('button', P[k] === st.v ? 'on' : '', st.label); b.type = 'button';
        const locked = opts.noReload && needsRestart(k, st.v) && st.v !== S[k];
        if (locked) { b.disabled = true; b.title = 'needs a restart: change it from the garage or the flight menu'; }
        b.onmouseenter = b.onfocus = () => help((SCREEN_LABEL[k] || o.label) + ' · ' + st.label + ': ' + st.why);
        b.onclick = () => { P[k] = st.v; draw(); };
        seg.appendChild(b);
      }
      seg.onmouseleave = () => help('');
      r.appendChild(n); r.appendChild(seg); host.appendChild(r);
    };
    const draw = () => {
      if (!root) return;
      const pp = pendingPreset(P), sug = suggested();
      const rungs = root.querySelector('.gsRungs'); rungs.textContent = '';
      for (const p of Object.keys(PRESETS)) {
        if (p === 'laptop' && pp !== 'laptop' && S.preset !== 'laptop' && !(W.PROFILE && W.PROFILE.name === 'phone')) continue;   // WS-455: the phone rung is the light experience's, not the full game's (shown while it is the choice)
        const R = RUNG[p] || ['', PRESET_LABEL[p] || p, ''];
        const b = el('button', 'gsRung' + (pp === p ? ' on' : '')); b.type = 'button';
        b.appendChild(el('b', null, R[0])); b.appendChild(el('span', null, R[1])); b.appendChild(el('small', null, R[2]));
        if (sug === p) b.appendChild(el('i', null, 'suggested'));
        b.title = PRESET_WHY[p] || ''; b.onmouseenter = () => help(PRESET_WHY[p] || (R[0] + ' ' + R[1]));
        b.onclick = () => pickPreset(p); rungs.appendChild(b);
      }
      rungs.appendChild(el('div', 'gsCustom' + (pp === 'custom' ? ' on' : ''), pp === 'custom' ? 'custom mix' : 'custom'));
      const nav = root.querySelector('.gsNav'); nav.textContent = '';
      const ch = changed();
      for (const c of pages()) {
        const n = c.rows.reduce((a, k) => a + (k === 'water' ? (waterOf(P) !== waterOf(S) ? 1 : 0) : (ch.includes(k) ? 1 : 0)), 0);
        const b = el('button', cat === c.k ? 'on' : '', c.label); b.type = 'button';
        if (n) b.appendChild(el('em', null, n + ' changed'));
        b.onclick = () => { cat = c.k; draw(); }; nav.appendChild(b);
      }
      const rows = root.querySelector('.gsRows'); const top = rows.scrollTop; rows.textContent = '';
      for (const k of pages().find(c => c.k === cat).rows) rowFor(rows, k);
      rows.scrollTop = top;
      const ap = root.querySelector('.gsBtn.pri'), rs = root.querySelector('.gsReset');
      const restart = ch.some(k => needsRestart(k, P[k]));
      ap.disabled = !ch.length; rs.disabled = !ch.length;
      ap.textContent = !ch.length ? 'Apply' : restart ? 'Apply and restart' : 'Apply (' + ch.length + ')';
    };
    const applyNow = () => {
      const ch = changed(); if (!ch.length) return;
      const vals = {}; for (const k of ch) vals[k] = P[k];
      const pp = pendingPreset(P); if (PRESETS[pp]) vals.preset = pp;
      if ('fps' in vals && !S.fpsOwn && vals.fps === FPS_OF(pp)) delete vals.fps;   // the rung's own frame rate, not a pick (G1295)
      close();
      setMany(vals);   // a restart row reloads the page in here
      if (typeof W.FLYDIY_SETTLE === 'function' && !ch.every(k => k === 'fps')) W.FLYDIY_SETTLE(ch.length === 1 ? ch[0] : 'screen');
      if (opts.after) try { opts.after(); } catch (e) {}
    };
    const open = o => {
      opts = o || {};
      if (root) close();
      if (!D().getElementById('gfxScreenCss')) { const st = el('style'); st.id = 'gfxScreenCss'; st.textContent = CSS; D().head.appendChild(st); }
      P = {}; for (const k of keys()) P[k] = S[k];
      root = el('div'); root.id = 'gfxScreen';
      root.onclick = e => { if (e.target === root) close(); };
      const pan = el('div', 'gsPanel');
      const head = el('div', 'gsHead'); head.appendChild(el('h2', null, 'Graphics'));
      if (W.WELCOME && W.WELCOME.recheck && !opts.noReload) { const b = el('button', 'gsBtn', 'Detect my computer'); b.type = 'button';
        b.title = 'read the graphics card and the memory again and pick the suggested rung'; b.onclick = () => W.WELCOME.recheck().then(p => { if (p && PRESETS[p] && root) pickPreset(p); }); head.appendChild(b); }
      // WS-455 (the user 22 Dec: "an option in the menu for now, so it can be switched back"): THE EXPERIENCE, either way -
      // remembered, and the page loaded again in it (profile.js expSwitch; the names are profile.js EXP)
      if (W.PROFILE && W.PROFILE.expSwitch && W.PROFILE.EXP && !opts.noReload) {
        const to = W.PROFILE.name === 'phone' ? 'desktop' : 'phone';
        const b = el('button', 'gsBtn gsExp', 'Switch to ' + W.PROFILE.EXP[to]); b.type = 'button';
        b.title = (W.PROFILE.EXP_WHY && W.PROFILE.EXP_WHY[to] || '') + ' - remembered; the game loads again';
        b.onclick = () => W.PROFILE.expSwitch(to); head.appendChild(b);
      }
      const measured = HW.last();
      if (measured && measured.to === S.preset && PRESETS[measured.from]) {
        const back = el('button', 'gsBtn', 'Back to ' + PRESET_LABEL[measured.from]);
        back.type = 'button'; back.title = HW.words(measured); back.onclick = () => pickPreset(measured.from);
        head.appendChild(back);
      }
      const x = el('button', 'gsX', '×'); x.type = 'button'; x.title = 'close without applying (Esc)'; x.onclick = close; head.appendChild(x);
      pan.appendChild(head); pan.appendChild(el('div', 'gsRungs'));
      const body = el('div', 'gsBody'); body.appendChild(el('nav', 'gsNav')); body.appendChild(el('div', 'gsRows')); pan.appendChild(body);
      const foot = el('div', 'gsFoot');
      const showReadout = el('div', 'gsHelp', frameText());
      foot.appendChild(showReadout);
      if (W.STORAGE && !opts.noReload) {
        const refresh = el('button', 'gsBtn gsCaches', 'Refresh caches');
        const tip = () => { refresh.title = W.STORAGE.line(); };
        refresh.type = 'button'; refresh.onclick = () => W.STORAGE.refresh();
        tip();
        W.STORAGE.checkServer().then(tip);
        W.STORAGE.measure().then(tip);
        foot.appendChild(refresh);
      }
      const rs = el('button', 'gsBtn gsReset', 'Undo changes'); rs.type = 'button'; rs.onclick = () => { for (const k of keys()) P[k] = S[k]; draw(); };
      const cl = el('button', 'gsBtn', 'Close'); cl.type = 'button'; cl.onclick = close;
      const ap = el('button', 'gsBtn pri', 'Apply'); ap.type = 'button'; ap.onclick = applyNow;
      foot.appendChild(rs); foot.appendChild(cl); foot.appendChild(ap); pan.appendChild(foot);
      root.appendChild(pan); D().body.appendChild(root);
      D().addEventListener('keydown', onKey, true);
      draw(); help('Pick a rung at the top or change any option; nothing changes until Apply.');
      return root;
    };
    return { open, close, isOpen: () => !!root, pending: () => (P ? Object.assign({}, P) : null), changed: () => (root ? changed() : []), SCREEN, pages, WATER, waterOf, restartOf };
  })();

  load();
  BOOT_BUMPS = bumpsRung();   // BUMP-DETAIL: the rung this load's strips are built with, from the loaded choice
  BOOT_PAVD = pavRung();      // PAVE-MIN: the pavement program's rung, the same way
  BOOT_MEM = memRung();   // MEM-PRESETS: fixed for this load
  BOOT_COPY = copyRung();   // MEM-COPY: fixed for this load
  BOOT_PAVFAST = fastRung();   // PAV-FAST: fixed for this load
  // the colour row must SAY what runs: the page's loader decided it before
  // this script, from the same stored key, so read the truth back
  if (W.THREE && W.THREE.ColorManagement) S.colour = W.THREE.ColorManagement.enabled ? 'managed' : 'linear';
  W.GFX = {
    OPTIONS, PRESETS, PRESET_LABEL, PRESET_WHY, DEFAULT, BANDS, SHADOWS, GROUPS,
    get: () => Object.assign({}, S),
    groundTier: () => groundTier(),   // DEFAULTS-2: 'plain' | 'lean' | 'full', what the far rocks' map and the mud's depth follow
    aaTier: () => aaTier(),   // AA-AUTO: the tier the aa row draws with ('auto' resolved by the screen)
    bumps: () => ({ rung: BOOT_BUMPS, k: BUMPS_K[BOOT_BUMPS] || 1, of: Object.assign({}, BUMPS_OF) }),   // BUMP-DETAIL: this load's rung (render_world stripSpec)
    pavdetail: () => ({ rung: BOOT_PAVD, of: Object.assign({}, PAVD_OF) }),
    pavfast: () => ({ on: BOOT_PAVFAST, of: Object.assign({}, PAVFAST_OF) }),   // PAV-FAST: this load's (pavement.js fast())   // PAVE-MIN: this load's rung (pavement.js detail())
    mem: () => BOOT_MEM, memCopy: () => BOOT_COPY, memOf: () => Object.assign({}, MEM_OF),   // (MEM-COPY: memCopy, the no-pixel savings, every preset)
      // MEM-PRESETS: this load's graphics-memory savings (assets.js MEM_TRIAL), and the presets auto turns them on for
    BUDGETS, budget, townAll,   // G1230; G1526 townAll: Metlakatla built (the row under the budget's cap and the software rung): the build budget the world builds to (GFX.budget().mipSkip, .townBoot, ...)
    set, apply, mount, mountWorld, presetOf, frameText,
    setMany, screen: SCR,   // THE GRAPHICS SCREEN (the user 9 Dec): GFX.screen.open({ noReload, after }) - the rungs, the categories, Apply
    hw: HW,   // G1995: the runtime step-down (hw.state(), hw.decide(), hw.reveal(), hw.measure())
    setExposure, setEye, eye: () => eyeK, exposureBase: () => expBase,
    // G1460: the software rung - null on a graphics card; else what the rung is and why
    soft: () => (SOFT ? { tier: 'software', gpu: (W.WELCOME && W.WELCOME.env && W.WELCOME.env.gpu) || '', forced: FORCE('soft'), preset: S.preset } : null),
    // the world calls this once it exists (render_world.js, end of build)
    onWorld: () => { applied = {}; apply(); },
    reapply: () => apply(),   // train 31: the rows a late handle (the cover ring) never took - nothing already applied runs again
    // what each option costs to change, for anyone who asks
    restart: () => ({ aa: 'live (reallocates the frame)', density: 'live (re-streams the forest, ~10 s)',
                      bands: 'live', shadows: 'live (recompiles the lit surfaces)', canopy: 'live', lighting: 'live', scale: 'live (reallocates the frame; auto re-sizes it at most every 2 s)',
                      glare: 'live', mist: 'live', fmist: 'on reloads the page, off is live', drawDist: 'live', terrain: 'live (the far quadrants re-cut at once: a hitch)', ground: 'live', clouds: 'live',
                      bloom: 'live', look: 'live', lens: 'live', rays: 'live', eye: 'live',
                      compositing: 'live (reallocates the frame)', water: 'live', town: 'reloads the page (G590)', anything: 'no restart' }),
  };
  HW.start();   // G1995: off (no timer at all) on a rig, on localhost, under ?gfx= / ?hwstep=0
})();
