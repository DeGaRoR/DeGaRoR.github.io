/* 09-12 - Piloting (series 4, its own accent: page.theme 'pilot'). Take-off and landing technique, told as a friend would.
   What the game simulates (flyDiy/src/core, read 2026-12-16; the claims table names the lines):
     the propeller's four effects - reaction torque, gyroscopic precession, P-factor, slipstream swirl on the tail
     (30_solver.js propMoments, PAR.propFx on by default; engines[i].sense +1 = clockwise from behind, the Cub's);
     every tyre's side force against its slip angle, and any other part scraping (30_solver.js ~4899-4957): a swerve on a
     taildragger grows by itself and ends in a ground loop; the tailwheel steered by the rudder (twMode 1, 0.5 x the rudder)
     and the rudder working in the propeller's wash.
   09A - the take-off, seen from above (03C's runway): the Cub rolls, the tail comes up at 3 s, the nose swings left; the right
         pedal catches it and it flies off. Feet off: the swing grows into a ground loop and a wingtip touches. */
(function () {
  'use strict';
  const G = typeof window !== 'undefined' ? window : globalThis, SH = G.HANDBOOK_SHARED || (G.HANDBOOK_SHARED = {});
const TOP9 = { picture: { w: 1000, le: 0, xle: 0, ppm: 1 }, images: { top: 'cub_top.webp' }, planes: { top: { img: 'top' } } };
const PIV9 = '50% 28%';
// the roll from the threshold: the runway comes down the screen (plane widths)
const ROLL9 = [[0, 9.3], [0.8, 9.3], [2, 9.5], [3, 10.6], [4, 12.2], [5, 14.3], [6, 16.9], [7, 20], [8, 23.6], [9, 27.6]];
const SWING_DEF = { icon: 'arr', color: '#9fd2f5', key: 'swing', def: 'as the tail comes up, the propeller pulls the nose to the left' };
const PEDAL_DEF = { icon: 'sw', color: '#9fd2f5', key: 'right pedal', def: 'the rudder pushes the nose back' };
const LOOP_DEF = { icon: 'sw', color: '#ea6a4a', key: 'ground loop', def: 'a swing left alone grows until the plane spins round' };
const FEET9 = (on, name) => ({ kind: 'fix', dur: 4, scene: 'xwind', xwind: 'calm', plane: 'top', pivot: PIV9, verdictAt: 0.6, name, mark: on ? '→' : '→',
  hand: { icon: 'slider', ends: ['on', 'off'] }, keys: { rwy: [[0, 9.3]], slider: [[0, on ? 1 : -1], [0.8, on ? 1 : -1], [2.6, on ? -1 : 1]] } });
const PAGE09A = { num: '09', short: 'Take-off', theme: 'pilot', title: 'Catch the swing with your feet', ...TOP9,
  legend: [SWING_DEF, PEDAL_DEF, LOOP_DEF],
  steps: [
    { kind: 'good', name: 'Feet on the pedals', dur: 9, scene: 'xwind', xwind: 'calm', shadow: true, plane: 'top', pivot: PIV9, verdictAt: 6.8,
      ok: { at: 6.6, pos: 'r' }, hand: { icon: 'pedals' }, arc: [25, -19],
      keys: { rwy: [ROLL9, 'linear'], shadow: [[[0, [0, 0]], [6.2, [0, 0]], [9, [9, 15]]], 'ease-in'],
              pitch: [[0, 0], [3.0, 0], [3.7, -13], [4.5, -4], [5.1, 0]], arc: [[0, 0], [2.9, 0], [3.2, 1], [4.4, 1], [4.8, 0]], pedal: [[0, 0], [3.2, 0], [3.6, 1], [4.6, 1], [5.2, 0.2]] } },
    FEET9(false, 'Feet off the pedals'),
    { kind: 'bad', name: 'Feet off', dur: 9, scene: 'xwind', xwind: 'calm', shadow: true, plane: 'top', pivot: PIV9, verdictAt: 5.4,
      crash: { at: 5.2 }, fail: { at: 5.2, pos: 'r' }, hand: { icon: 'pedals' }, arc: [25, -19],
      keys: { rwy: [[[0, 9.3], [0.8, 9.3], [2, 9.5], [3, 10.6], [4, 11.8], [5, 12.6], [5.7, 12.9], [6.6, 13]], 'linear'],
              pitch: [[[0, 0], [3.0, 0], [3.6, -8], [4.2, -25], [4.7, -60], [5.2, -115], [5.7, -165], [6.2, -190], [6.6, -196]], 'linear'],
              move: [[[0, [0, 0]], [3.6, [0, 0]], [4.2, [-0.1, 0]], [4.7, [-0.35, 0.02]], [5.2, [-0.65, 0.06]], [5.7, [-0.9, 0.1]], [6.2, [-1.02, 0.12]], [6.6, [-1.05, 0.12]]], 'linear'],
              arc: [[0, 0], [2.9, 0], [3.2, 1], [5.0, 1], [5.3, 0]], pedal: [[0, 0]] } },
    FEET9(true, 'Feet back on the pedals') ] };
/* 09B - the landing, side view (06A's runway and picture: cub_side.webp is drawn level; pitch 0 = the picture's own three-point attitude,
   -11 = level, tail up; + = nose up). Good: a slow approach, the flare ends in the three-point attitude as the wheels touch, the roll-out. Bad:
   fast and level, the main wheels touch first; the tail drops (the centre of gravity is behind them), the wing's angle grows,
   the plane balloons, stalls and comes down hard: the legs give and it pitches onto its nose. The game: no rule for this - it comes out of the tyre and leg springs, the
   tail's contact and the wing's polar (30_solver.js ~4814, 1004-1021); a leg yields at 1.5 x its limit load. */
const SIDE9 = { picture: { w: 1551, le: 378, xle: 0.285, ppm: 216 }, wheels: '20.97% 96.62%', images: { side: 'cub_side.webp' }, planes: { cub: { img: 'side' } } };
const PIV9B = '20.97% 96.62%';
const THREE_DEF = { icon: 'sw', color: '#9fd2f5', key: 'three-point', def: 'the main wheels and the tailwheel touch together, the wing near its stall' };
const BOUNCE_DEF = { icon: 'sw', color: '#ea6a4a', key: 'bounce', def: 'fast on the main wheels, the tail drops and the wing lifts the plane back up' };
const SPEED9 = (fast, name) => ({ kind: 'fix', dur: 4, scene: 'flight', plane: 'cub', pivot: PIV9B, verdictAt: 0.6, name, mark: '→',
  hand: { icon: 'slider', ends: ['slow', 'fast'] }, keys: { pitch: [[0, -9]], slider: [[0, fast ? -1 : 1], [0.8, fast ? -1 : 1], [2.6, fast ? 1 : -1]] } });
const PAGE09B = { num: '09', short: 'Landing', theme: 'pilot', title: 'Land slow, on all three wheels', ...SIDE9,
  legend: [THREE_DEF, BOUNCE_DEF],
  steps: [
    { kind: 'good', name: 'Slow, three wheels', dur: 10, scene: 'ground', plane: 'cub', pivot: PIV9B, verdictAt: 5.8, ok: { at: 5.6, pos: 'r' }, hand: { icon: 'stick' },
      keys: { up: [[[0, -120], [3.4, -14], [4.2, 0]], 'ease-out'], pitch: [[[0, -9], [3.0, -8], [4.2, 0]], 'ease-in-out'],
              roll: [[[0, -304], [4.2, -136], [5, -112], [6, -95], [7, -85], [8, -81], [10, -80]], 'linear'], stick: [[0, 2], [3, 4], [4.2, 22], [10, 22]] } },
    SPEED9(true, 'Come in faster'),
    { kind: 'bad', name: 'Fast, on the mains', dur: 10, scene: 'ground', plane: 'cub', pivot: PIV9B, verdictAt: 5.7, dig: true, crash: { at: 5.5 }, fail: { at: 5.5, pos: 'r' }, hand: { icon: 'stick' },
      keys: { up: [[[0, -110], [3.6, 0], [4.1, -45], [4.7, -55], [5.2, -30], [5.5, 0], [5.75, 7], [10, 7]], 'ease-in-out'],   // the hard arrival: the legs give, it sinks
              pitch: [[[0, -11], [3.6, -11], [3.8, -2], [4.4, 4], [5.0, -3], [5.5, -13], [5.8, -19], [10, -19]], 'ease-in-out'],   // and pitches onto its nose
              roll: [[[0, -420], [3.6, -144], [4.7, -95], [5.5, -70], [6, -62], [7, -58], [10, -58]], 'linear'], stick: [[0, 0], [3.6, 4], [10, 4]] } },
    SPEED9(false, 'Come in slower') ] };
/* 10A - the nose-wheel landing, side view (06B's Cessna: c172_side.webp stands on all three wheels, pitch 0; the mains at 33.75%, the nose
   wheel at 14.02%, both at 89.17%; 1.64 m apart; the propeller's tip 0.33 m off the ground). Good: slow, the flare holds the nose up, the
   main wheels touch first and the nose wheel is held off and lowered as the speed goes. Bad: fast and flat, the nose wheel touches first,
   bounces, touches again, the nose leg folds and the propeller hits the runway (the pivot is then the nose wheel: the mains come down with
   it 12 deg nose-down). The game: no rule - the tyres' and legs' springs and the wing's polar; the nose fork is a gear member that yields
   in compression past 1.5 x its limit load and gives over its own travel (66_gen_cert.js leg.nose, 30_solver.js gear bracket ~1004). */
const SIDE10 = { picture: { w: 1551, le: 0, xle: 0, ppm: 187 }, wheels: '33.75% 89.17%', images: { c: 'c172_side.webp' }, planes: { c172: { img: 'c' } } };
const PIV10 = '33.75% 89.17%', PIV10N = '14.02% 89.17%';
const MAINS10_DEF = { icon: 'sw', color: '#9fd2f5', key: 'mains first', def: 'the nose held up, the main wheels touch, the nose wheel comes down as the speed goes' };
const NOSE10_DEF = { icon: 'sw', color: '#ea6a4a', key: 'nose first', def: 'fast and flat, the light nose leg takes the blow' };
const SPEED10 = (fast, name) => ({ kind: 'fix', dur: 4, scene: 'flight', plane: 'c172', pivot: PIV10, verdictAt: 0.6, name, mark: '→',
  hand: { icon: 'slider', ends: ['slow', 'fast'] }, keys: { pitch: [[0, fast ? 2 : -1]], slider: [[0, fast ? -1 : 1], [0.8, fast ? -1 : 1], [2.6, fast ? 1 : -1]] } });
const PAGE10A = { num: '10', short: 'Nose wheel', theme: 'pilot', title: 'Land on the main wheels, nose up', ...SIDE10,
  legend: [MAINS10_DEF, NOSE10_DEF],
  steps: [
    { kind: 'good', name: 'Mains first', dur: 10, scene: 'ground', plane: 'c172', pivot: PIV10, verdictAt: 7.0, ok: { at: 6.8, pos: 'r' }, hand: { icon: 'stick' },
      keys: { up: [[[0, -110], [3.2, -12], [4.0, 0]], 'ease-out'], pitch: [[[0, 1], [2.8, 2], [4.0, 7], [5.3, 6], [6.6, 0]], 'ease-in-out'],
              roll: [[[0, -304], [4.0, -140], [5, -114], [6, -96], [7, -86], [8, -81], [10, -80]], 'linear'],
              stick: [[0, 2], [2.8, 4], [4.0, 20], [5.3, 18], [6.6, 4], [10, 4]] } },
    SPEED10(true, 'Come in fast and flat'),
    { kind: 'bad', name: 'Nose first', dur: 10, scene: 'ground', plane: 'c172', pivot: PIV10N, verdictAt: 4.9, dig: true, crash: { at: 4.7 }, fail: { at: 4.7, pos: 'r' }, hand: { icon: 'stick' },
      keys: { up: [[[0, -110], [3.5, 0], [3.85, -9], [4.25, 0], [4.7, 11], [10, 11]], 'ease-in-out'],   // touch, rebound, touch, the leg folds
              pitch: [[[0, -2], [3.5, -2], [3.85, 1], [4.25, -3], [4.7, -12], [10, -12]], 'ease-in-out'],   // and the mains come down on it
              roll: [[[0, -420], [3.5, -150], [4.25, -110], [4.7, -92], [5.2, -84], [6, -80], [10, -80]], 'linear'], stick: [[0, 0], [10, 0]] } },
    SPEED10(false, 'Come in slower') ] };
/* 11A - the short take-off, side view (02A's strip and hedge, the Cub). Good: the tail comes up, the plane lifts off and climbs with the
   nose just high enough - the steepest climb - and clears the hedge. Bad: the nose pulled high from the start: the wing flies near its
   stall, its drag eats the power and the climb flattens; it hangs over the strip and flies into the hedge. The game: nothing named - the
   climb's angle is the power left over the drag (the polar, the induced drag, the propeller's thrust: 30_solver.js); the game measures
   no best-angle speed (its sheet's Vx is a fixed ratio of Vy) and grows no hedge at a strip's end (02A's note). */
const ROLL11 = [[0, 0], [0.5, 0], [2.1, 30], [3.6, 110], [5.1, 240], [6.6, 400], [9.05, 680], [12.4, 1062]];
const BEST_DEF = { icon: 'sw', color: '#9fd2f5', key: 'best climb', def: 'the nose just high enough: the steepest climb' };
const HANG_DEF = { icon: 'sw', color: '#ea6a4a', key: 'nose too high', def: 'the wing drags, the climb flattens' };
const NOSE11 = (up, name) => ({ kind: 'fix', dur: 4, scene: 'flight', plane: 'cub', pivot: PIV9B, verdictAt: 0.6, name, mark: up ? '↑' : '↓',
  hand: { icon: 'stick' }, keys: { pitch: [[[0, up ? -6 : 5], [0.8, up ? -6 : 5], [2.6, up ? 5 : -6]], 'ease-in-out'], stick: [[0, up ? 4 : 24], [0.8, up ? 4 : 24], [2.6, up ? 24 : 4]] } });
const PAGE11A = { num: '11', short: 'Short take-off', theme: 'pilot', title: 'Pull too high and it climbs less', ...SIDE9,
  legend: [BEST_DEF, HANG_DEF],
  steps: [
    { kind: 'good', name: 'Best climb', dur: 12.4, scene: 'ground', plane: 'cub', pivot: PIV9B, verdictAt: 9.4, ok: { at: 9.2, pos: 'r' }, hand: { icon: 'stick' },
      keys: { roll: ROLL11, stick: [[0, 0], [1.8, 0], [2.3, -10], [4.0, -10], [4.4, 14], [5.2, 14], [5.8, 6]],
              pitch: [[0, 0], [2.2, 0], [3.0, -10], [4.1, -10], [4.9, -6]], up: [[0, 0], [4.3, 0], [5.5, -15], [6.9, -32], [9.05, -58], [12.4, -76]] } },
    NOSE11(true, 'Pull the nose higher'),
    { kind: 'bad', name: 'Nose too high', dur: 12.4, scene: 'ground', plane: 'cub', pivot: PIV9B, verdictAt: 9.0, dig: true, crash: { at: 8.75 }, fail: { at: 8.75, pos: 'r' }, hand: { icon: 'stick' },
      keys: { roll: [[[0, 0], [0.5, 0], [2.1, 30], [3.6, 110], [5.1, 238], [6.6, 395], [8.1, 570], [8.75, 652], [9.0, 662], [9.3, 664]], 'linear'],
              stick: [[0, 0], [2.0, 0], [2.6, 18], [8.75, 26], [9.2, 4]],
              pitch: [[[0, 0], [3.0, 0], [3.8, 4], [4.6, 6], [8.75, 6], [9.3, -34], [12.4, -34]], 'ease-in-out'],   // hangs nose-high, then into the hedge
              up: [[[0, 0], [3.9, 0], [5.0, -9], [6.2, -15], [7.4, -18], [8.75, -18], [9.3, 0], [12.4, 0]], 'ease-in-out'] } },
    NOSE11(false, 'Lower the nose') ] };
/* 11B - the short landing, a field between two hedges (02B's glide scene, a size down). Good: slow and steep over the near hedge, onto the
   first part of the field, a short roll. Bad: fast: the plane floats just above the ground (the ground effect cuts the wing's drag:
   30_solver.js ~3819, McCormick), touches far down and rolls into the far hedge. The game: the float comes out of the ground effect and
   the speed; the brakes and the field's length are the game's own (club.spot is a spot-landing challenge, 73c_mission_run.js). */
const FIELD11 = { ground: 82, field: [68, 18], far: true };
const SLOW11_DEF = { icon: 'sw', color: '#9fd2f5', key: 'slow and steep', def: 'over the hedge, onto the first part of the field' };
const FLOAT11_DEF = { icon: 'sw', color: '#ea6a4a', key: 'too fast', def: 'the plane floats just above the ground and eats the field' };
const SPEED11 = (fast, name) => ({ ...SPEED9(fast, name) });
const PAGE11B = { num: '11', short: 'Short landing', theme: 'pilot', title: 'Short fields: arrive slow and steep', ...SIDE9,
  legend: [SLOW11_DEF, FLOAT11_DEF],
  steps: [
    { kind: 'good', name: 'Slow and steep', dur: 9, scene: 'glide', small: true, glide: FIELD11, plane: 'cub', pivot: PIV9B, verdictAt: 6.4, ok: { at: 6.2, pos: 'r' }, hand: { icon: 'stick' },
      keys: { path: [[[0, [102, 46]], [3.4, [72, 72]], [4.4, [62, 82]], [5.0, [55, 82]], [5.6, [50.5, 82]], [6.2, [48, 82]], [6.8, [47.2, 82]], [9, [47, 82]]], 'linear'],
              pitch: [[[0, -7], [3.6, -7], [4.4, 0], [9, 0]], 'ease-in-out'], stick: [[0, 6], [3.6, 6], [4.4, 22], [9, 22]] } },
    SPEED11(true, 'Come in faster'),
    { kind: 'bad', name: 'Too fast', dur: 9, scene: 'glide', small: true, glide: FIELD11, plane: 'cub', pivot: PIV9B, verdictAt: 7.2, dig: true, crash: { at: 7.0 }, fail: { at: 7.0, pos: 'r' }, hand: { icon: 'stick' },
      keys: { path: [[[0, [102, 58]], [2.6, [72, 71]], [3.4, [62, 79]], [4.6, [46, 80]], [5.6, [33, 81]], [6.2, [27, 82]], [6.7, [22, 82]], [7.0, [20, 82]], [9, [20, 82]]], 'linear'],
              pitch: [[[0, -11], [3.4, -10], [5.6, -8], [6.2, -7], [7.0, -7], [7.4, -34], [9, -34]], 'ease-in-out'], stick: [[0, 0], [3.4, 4], [5.6, 10], [9, 10]] } },
    SPEED11(false, 'Come in slower') ] };
/* 12A - the take-off on floats, side view on a lake (the handbook Cub on the official Cub-on-floats rows: tools/handbook/cub_floats_rows.json; the
   picture cut at the surface, pivot = the floats' step). Good: full power, stick back - the nose rises, the floats push water (the hump),
   then the stick eases forward: the floats climb onto the step, skim, the speed comes and the plane lifts off over the trees.
   Bad: the stick held back: the nose stays high, the floats stay at the hump, the speed never comes and the lake ends.
   The game: 32_hydro.js hydroPanels - planing (Savitsky), the step and the wake, the hump. MEASURED (2026-12-16, GATE HYDROTRIM's run,
   tools/hydro_trim_table.js, the stick held, calm, 542 kg): stick back 0.45 or full back -> not off the water in 90 s; eased to 0.15 ->
   off at 45 s, 504 m; the gate's own technique (back, then the step attitude) -> off at 54 s, 515 m. No bow wave (kWave 0), no spray. */
const FLOATS12 = { picture: { w: 1551, le: 0, xle: 0, ppm: 216 }, wheels: '38.7% 96.8%', images: { fl: 'cub_side_floats.webp' }, planes: { fl: { img: 'fl' } } };
const PIV12 = '38.7% 96.8%';
const STEP_DEF = { icon: 'sw', color: '#9fd2f5', key: 'on the step', def: 'the floats skim on their front half, like a speedboat' };
const HUMP_DEF = { icon: 'sw', color: '#ea6a4a', key: 'the hump', def: 'nose high, the floats push the water and the speed stops growing' };
const HOLD12 = (back, name) => ({ kind: 'fix', dur: 4, scene: 'flight', plane: 'fl', pivot: PIV12, verdictAt: 0.6, name, mark: back ? '↑' : '↓',
  hand: { icon: 'stick' }, keys: { pitch: [[[0, back ? 3 : 11], [0.8, back ? 3 : 11], [2.6, back ? 11 : 3]], 'ease-in-out'], stick: [[0, back ? 4 : 22], [0.8, back ? 4 : 22], [2.6, back ? 22 : 4]] } });
const PAGE12A = { num: '12', short: 'Floats', theme: 'pilot', title: 'Ease the nose down onto the step', ...FLOATS12,
  legend: [STEP_DEF, HUMP_DEF],
  steps: [
    { kind: 'good', name: 'Onto the step', dur: 12.4, scene: 'ground', water: true, dig: true, plane: 'fl', pivot: PIV12, verdictAt: 9.2, ok: { at: 9.0, pos: 'r' }, hand: { icon: 'stick' },
      keys: { roll: [[[0, 0], [0.5, 0], [2, 15], [3.5, 45], [5, 95], [6.2, 170], [7.4, 270], [8.6, 400], [10, 560], [12.4, 860]], 'linear'],
              pitch: [[[0, 0], [0.6, 0], [2.0, 8], [3.4, 11], [4.3, 11], [5.3, 3], [7.6, 3], [8.4, 6], [12.4, 5]], 'ease-in-out'],
              up: [[[0, 7], [0.6, 7], [2, 6], [3.4, 5], [4.3, 5], [5.3, 1], [7.6, 0], [8.6, -10], [10, -34], [11, -48], [12.4, -60]], 'ease-in-out'],
              stick: [[0, 0], [0.4, 0], [1, 22], [4.2, 22], [5.0, 4], [7.4, 4], [8.0, 12], [12.4, 8]] } },
    HOLD12(true, 'Hold the stick back'),
    { kind: 'bad', name: 'Stuck at the hump', dur: 12.4, scene: 'ground', water: true, dig: true, plane: 'fl', pivot: PIV12, verdictAt: 11.8, crash: { at: 11.6 }, fail: { at: 11.6, pos: 'r' }, hand: { icon: 'stick' },
      keys: { roll: [[[0, 0], [0.5, 0], [2, 15], [3.5, 45], [5, 100], [6.5, 180], [8, 280], [9.5, 392], [10.8, 507], [11.6, 590], [11.8, 594]], 'linear'],
              pitch: [[[0, 0], [0.6, 0], [2.0, 8], [3.4, 11], [6, 12], [8, 11], [10, 12], [11.6, 11], [12.0, -16], [12.4, -16]], 'ease-in-out'],
              up: [[[0, 7], [0.6, 7], [2, 6], [3.4, 5], [11.6, 5], [12.0, 3], [12.4, 3]], 'ease-in-out'],
              stick: [[0, 0], [0.4, 0], [1, 22], [11.6, 22], [12.0, 4]] } },
    HOLD12(false, 'Ease the stick forward') ] };
  (G.HANDBOOK_PAGES || (G.HANDBOOK_PAGES = [])).push(Object.assign(PAGE09A, { id: '09A', topic: 'fly' }), Object.assign(PAGE09B, { id: '09B', topic: 'fly' }), Object.assign(PAGE10A, { id: '10A', topic: 'fly' }), Object.assign(PAGE11A, { id: '11A', topic: 'fly' }), Object.assign(PAGE11B, { id: '11B', topic: 'fly' }), Object.assign(PAGE12A, { id: '12A', topic: 'fly' }));
  if (typeof module !== 'undefined') module.exports = { PAGE09A, PAGE09B, PAGE10A, PAGE11A, PAGE11B, PAGE12A };
})();
