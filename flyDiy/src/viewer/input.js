// ---------------------------------------------------------------------------
// MANUAL CONTROLS (G200) — the device-agnostic input model
// ---------------------------------------------------------------------------
// The user: "at some point, I'll want to fly them myself" — and then "it will
// be time soon", with one ruling on the shape of it: ONE mapping interface,
// from the keyboard step onward, that maps ACTIONS against N devices — the
// keyboard, a stick, a throttle, later a head tracker — and opens from both
// screens. This file is the model under that interface; input_panel.js is
// the interface; app.js is the one caller that writes the result into
// sim.ctl.
//
// THE SHAPE IS THE RESOLVE PASS'S (aa_resolve.js, G144): the module owns its
// state and its own pref, publishes an API at eval, and the screens are thin
// readers that press it. Nothing here touches the DOM at eval, so GATE INPUT
// loads it with `window` undefined and drives it by hand.
//
// WHAT IS AN ACTION. Something the aeroplane can be asked for: an AXIS
// (pitch, roll, yaw, throttle, a lever) with a range; a BUTTON (the brakes)
// that is held; a STEP (flaps, trim, the AP toggle, the view) that fires.
// The table is the contract — the panel draws one row per entry and GATE
// INPUT holds it.
//
// WHAT IS A BINDING. One device's way of asking for one action:
//   { dev:'keyboard', type:'keys', pos, neg[, max, min] }   an axis, by code
//   { dev:'keyboard', type:'key',  code }                   a button or step
//   { dev, type:'axis', index, invert, dead, expo, gain, lo, hi } a gamepad axis
//     (gain is the SENSITIVITY, G209: full stick = gain of full travel, after
//     the expo; 1 is the whole travel, 0.5 half of it — a centred axis only)
//   { dev, type:'button', index }                           a gamepad button
//   { dev, type:'hat', index, at }                          a hat position
// `dev` for a gamepad is its id string plus an ordinal ('#0'), so two
// identical sticks stay distinct. Keys are KeyboardEvent.code, never .key —
// the user is plausibly on AZERTY, and a physical key is the same key under
// every layout.
//
// SIGN CONVENTIONS ARE THE SOLVER'S (30_solver.js): de>0 nose-up, da>0 roll
// right, dr>0 nose LEFT — so the yaw action carries scale -1, and "right
// pedal" reads as +1 everywhere a human sees it. The solver clamps nothing;
// write() does.
//
// KEYBOARD AXES ARE RATE-SHAPED: a held key ramps toward full travel and a
// released one centres, because a key is a switch and a stick is not.
// Throttle LATCHES (it is a lever, and a lever stays where you left it).
// Trim is an input-side bias on the elevator applied AFTER the merge, so it
// biases a stick exactly as it biases the arrow keys; the model has no trim
// tab, and this is honest about that — it is a hand held on the stick.
//
// G2480 (HAND-CONTROLS, the user: "as many controls as possible should be
// exposed to hand flying"): the TOE BRAKES (one main each, keys or a pedal's
// toe axes, onto the solver's brake + brakeD), the brake-steer option, the
// RUDDER and AILERON trims beside the elevator's (the same input-side bias),
// trim wheels and a flap lever as axes, the floats' water-rudder handle, the
// alternator / avionics / pedal light, and the parking brake as a floor under
// the hand's own brakes. HANDOVER G2480 has the audit of what is still not
// modelled.
(() => {
  const VERSION = 1;
  const PREF = 'flydiy.input';
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const fin = (x, d) => (typeof x === 'number' && isFinite(x)) ? x : d;

  // ---- THE ACTION TABLE -----------------------------------------------------
  // `shape`: centre (ramps toward ±1, returns to 0), latch (a lever), pass
  // (an absolute reading, head tracking). `ctl` names the sim.ctl field, or
  // null for an event app.js consumes. Default keys never use Space, Enter
  // or Escape: those belong to the buttons and the flyouts.
  const ACTIONS = [
    { id: 'pitch', kind: 'axis', ctl: 'de', lo: -1, hi: 1, scale: 1, shape: 'centre',
      label: 'pitch', hint: 'stick back is nose up (+)', group: 'flying',
      keys: { pos: 'ArrowDown', neg: 'ArrowUp' } },
    { id: 'roll', kind: 'axis', ctl: 'da', lo: -1, hi: 1, scale: 1, shape: 'centre',
      label: 'roll', hint: 'stick right rolls right (+)', group: 'flying',
      keys: { pos: 'ArrowRight', neg: 'ArrowLeft' } },
    { id: 'yaw', kind: 'axis', ctl: 'dr', lo: -1, hi: 1, scale: -1, shape: 'centre',
      label: 'yaw', hint: 'right pedal is nose right (+)', group: 'flying',
      keys: { pos: 'Period', neg: 'Comma' } },
    { id: 'throttle', kind: 'axis', ctl: 'thr', lo: 0, hi: 1, scale: 1, shape: 'latch',
      label: 'throttle', hint: 'the pilot’s one lever', group: 'flying',
      keys: { pos: 'PageUp', neg: 'PageDown', max: 'Home', min: 'End' } },
    { id: 'flapDown', kind: 'step', ctl: null, label: 'flaps down', group: 'flying',
      hint: 'one notch', keys: { key: 'KeyF' } },
    { id: 'flapUp', kind: 'step', ctl: null, label: 'flaps up', group: 'flying',
      hint: 'one notch', keys: { key: 'KeyG' } },
    // G2480 (HAND-CONTROLS): a flap LEVER on a controller - the notch nearest the lever, travelling at the
    // aeroplane's own rate as a step's notch does (the detents the pilot's own notches are)
    { id: 'flapLever', kind: 'axis', ctl: 'flap', lo: 0, hi: 1, scale: 1, shape: 'latch',
      label: 'flap lever', hint: 'an axis: the nearest notch', group: 'flying', keys: null },
    // THE BRAKES (G2480). `brake` is both mains alike; the TOE BRAKES are one main each, buttons or axes (the toe
    // axes of a pair of rudder pedals: a Thrustmaster TFRP / T-Rudder). write() puts every source on its own main and
    // hands the solver the pair as it defines it (30_solver, G1938): a main's brake is clamp(brake + side x brakeD,
    // 0, 1), side +1 for the main at +z of the built pose - MEASURED the LEFT main on the Cub, the Jodel and the metal
    // Cessna - so brake = (L + R) / 2, brakeD = (L - R) / 2, exact on both mains, and brakeD 0 when they agree
    { id: 'brake', kind: 'button', ctl: 'brake', label: 'brakes', group: 'ground',
      hint: 'both mains, held; with the brake-steer option the rudder takes the outside one off', ramp: { on: 4, off: 6 },
      keys: { key: 'KeyB' } },
    { id: 'brakeL', kind: 'button', ctl: 'brakeD', side: 1, analog: true, label: 'left toe brake', group: 'ground',
      hint: 'the left main; a pedal\u2019s toe axis binds here', ramp: { on: 4, off: 6 },
      keys: { key: 'Semicolon' } },  // ; and ' - the brackets [ ] are the radio's station keys (G1880 RADIO_PICKER), AUDIO's 'keys over a binding'
    { id: 'brakeR', kind: 'button', ctl: 'brakeD', side: -1, analog: true, label: 'right toe brake', group: 'ground',
      hint: 'the right main', ramp: { on: 4, off: 6 },
      keys: { key: 'Quote' } },
    // the floats' water rudders (32_hydro waterRudder): steered by the pedals, raised and lowered by THE RULE (down
    // below 12 m/s, up at take-off power) unless the hand says - the handle's three places
    { id: 'waterRudder', kind: 'step', ctl: 'wr', label: 'water rudders', group: 'ground',
      hint: 'AUTO · UP · DOWN round (floats only)', keys: { key: 'KeyV' } },
    // G3800 (TAILWHEELS): the LOCKABLE tailwheel's lock (the DC-3's, the warbirds'; 30_solver twLine law 2): IN pins it
    // straight for the take-off and the landing, OUT lets it castor to taxi (steer it on the toe brakes and the
    // engines). Any other tail contact ignores it. The aeroplane starts with it in
    { id: 'twLock', kind: 'step', ctl: 'twLock', label: 'tailwheel lock', group: 'ground',
      hint: 'IN · OUT (a lockable tailwheel only)', keys: { key: 'Slash' } },
    // RETRACT-1: the retractable gear's handle (30_solver ctl.gear: 1 down, 0 up) - UP and DOWN, no AUTO: a real gear
    // has no rule, only a pilot (and a squat switch: the handle up on the ground holds the gear down)
    // (SEA-OFF, SEAPLANES-LAND 8 Nov: `lab` - the controls panel lists it only while the lab switch is on, as the
    // retract rows; the key itself stays bound, inert on a fixed build)
    { id: 'gear', kind: 'step', ctl: 'gear', label: 'landing gear', group: 'flying', lab: true,
      hint: 'UP · DOWN (retractable gear only)', keys: { key: 'Digit9' } },
    // WS-496 (the user 22 Dec: "all options requiring inside controls are modeled"): THE GEAR'S EMERGENCY EXTENSION - the
    // solver had it (gearEmergency, the autopilot's door) and no hand reached it: the red knob in the cockpit or this key
    // blows the gear DOWN (ctl.gearEmg, held till a reset); inert on a fixed gear
    { id: 'gearEmg', kind: 'step', ctl: 'gear', label: 'gear emergency extension', group: 'flying', lab: true,
      hint: 'blows the gear DOWN (retractable gear only)', keys: { key: 'Digit5' } },
    // WS-496: THE TOW RELEASE (the yellow knob) as a bindable step - the page's R key stays as it was; a click on the knob
    // or a binding fires this, the page lets go of the line (a tow hook only)
    { id: 'towRelease', kind: 'step', ctl: null, label: 'tow release', group: 'flying',
      hint: 'lets go of the tow line (a tow hook only; R in flight)', keys: null },
    // SKIS (13 Nov): THE WHEEL-SKIS' SELECTOR (30_solver ctl.ski: 1 down - the aeroplane on its skis -, 0 up - on its
    // wheels through the skis' cutouts). Unset (null) the skis follow the surface under the mains; the first press takes
    // them from where they are (the solver's out.ski, skiFrom), then UP <-> DOWN. Inert on every other build
    { id: 'ski', kind: 'step', ctl: 'ski', label: 'wheel-skis', group: 'flying',
      hint: 'UP (on the wheels) · DOWN (on the skis) - wheel-skis only', keys: { key: 'Digit0' }, sw: { on: 'skiDown', off: 'skiUp' } },
    // A0-SKIS (22 Dec, WS-247's third report: 'the keyboard/HOTAS bindings'): SET, NOT TOGGLE, for a HOTAS - a push button
    // for DOWN and another for UP, and a maintained switch bound to the selector above fires DOWN on its ON end and UP on its
    // OFF end (`sw`): a two-position toggle on the Warthog's base IS the selector, never out of step with it
    { id: 'skiDown', kind: 'step', ctl: null, label: 'wheel-skis DOWN', group: 'ground', pg: 'gearBrakes', hint: 'sets them down (a push button) - wheel-skis only', keys: null },
    { id: 'skiUp', kind: 'step', ctl: null, label: 'wheel-skis UP', group: 'ground', pg: 'gearBrakes', hint: 'sets them up, on the wheels (a push button) - wheel-skis only', keys: null },
    // WATER TANKS (the user 15 Nov: "they will have a release mechanism, and a particle animation when it releases"):
    // the dump valve, OPEN <-> CLOSED - the sim drains every water tank through its outlet while it is open (ctl.dump,
    // a key only a build with water carries: inert on any other, as the gear handle on a fixed gear)
    { id: 'dump', kind: 'step', ctl: 'dump', label: 'water dump', group: 'flying',
      hint: 'OPEN · CLOSED (water tanks only)', keys: { key: 'Digit6' } },
    // AIRBRAKES (the user 15 Nov: "We can model airbrakes, along with their dashboard control"): the blue handle, a
    // fifth of its travel a press, repeating while held (a build without brakes has no handle: inert)
    { id: 'brkOut', kind: 'step', ctl: 'airbrake', label: 'airbrakes out', group: 'flying', repeat: 0.12,
      hint: 'the blue handle aft (airbrakes only)', keys: { key: 'Digit8' } },
    { id: 'brkIn', kind: 'step', ctl: 'airbrake', label: 'airbrakes in', group: 'flying', repeat: 0.12,
      hint: 'the blue handle forward', keys: { key: 'Digit7' } },
    { id: 'trimUp', kind: 'step', ctl: null, label: 'trim nose up', group: 'trim',
      hint: 'fine adjustment; hold to repeat faster', repeat: 0.15,
      keys: { key: 'Numpad1' } },
    { id: 'trimDown', kind: 'step', ctl: null, label: 'trim nose down', group: 'trim',
      hint: 'fine adjustment; hold to repeat faster', repeat: 0.15, keys: { key: 'Numpad7' } },
    // G2480: RUDDER AND AILERON TRIM - biases on the pedals and the stick after the merge, exactly as the
    // elevator's (the model has no trim tab on any surface, and says so). The propeller swings the aeroplane since
    // G2080: the Cub's climb wants ~0.14 of right rudder held, and the autopilot holds it as its own trim
    { id: 'trimRudL', kind: 'step', ctl: null, label: 'rudder trim left', group: 'trim',
      hint: 'repeats while held', repeat: 0.15, keys: { key: 'Numpad0' } },
    { id: 'trimRudR', kind: 'step', ctl: null, label: 'rudder trim right', group: 'trim',
      hint: 'against the propeller\u2019s swing on the climb', repeat: 0.15, keys: { key: 'NumpadEnter' } },
    { id: 'trimRollL', kind: 'step', ctl: null, label: 'aileron trim left', group: 'trim',
      hint: 'repeats while held', repeat: 0.15, keys: { key: 'Numpad4' } },
    { id: 'trimRollR', kind: 'step', ctl: null, label: 'aileron trim right', group: 'trim',
      hint: 'repeats while held', repeat: 0.15, keys: { key: 'Numpad6' } },
    { id: 'trimCentre', kind: 'step', ctl: null, label: 'rudder + aileron trim centred', group: 'trim',
      hint: 'the elevator\u2019s stays', keys: { key: 'Numpad5' } },
    // trim WHEELS on a controller: absolute, the last to speak owns the trim (a wheel that moves takes it from the
    // keys, a key steps from where the wheel left it)
    { id: 'trimPitch', kind: 'axis', ctl: null, trim: 'e', lo: -1, hi: 1, scale: 1, shape: 'pass',
      label: 'elevator trim wheel', hint: 'an axis: + nose up, the whole travel is \u00b10.5', group: 'trim', keys: null },
    { id: 'trimYaw', kind: 'axis', ctl: null, trim: 'r', lo: -1, hi: 1, scale: 1, shape: 'pass',
      label: 'rudder trim knob', hint: 'an axis: + right, \u00b10.3', group: 'trim', keys: null },
    { id: 'trimRoll', kind: 'axis', ctl: null, trim: 'a', lo: -1, hi: 1, scale: 1, shape: 'pass',
      label: 'aileron trim knob', hint: 'an axis: + right, \u00b10.2', group: 'trim', keys: null },
    { id: 'apToggle', kind: 'step', ctl: null, label: 'autopilot / by hand', group: 'flight',
      hint: 'hands the aeroplane over, either way', keys: { key: 'KeyA' } },
    { id: 'viewNext', kind: 'step', ctl: null, label: 'next view', group: 'flight',
      hint: 'chase · orbit · cockpit · wing · tower', keys: { key: 'KeyC' } },
    // G442.3 (the user: "all possible dashboard controls should be able to be
    // mapped to joysticks, and they should have default keyboard mappings"):
    // THE DASH. Steps app.js hands to the cockpit (cockpit.js dashAction) -
    // the same writes a click on the panel makes, so the hand on the key and
    // the hand on the dash are one hand. Keys off the head's (Z W S Q D R F)
    // and the flying set's.
    { id: 'lightTaxi', kind: 'step', ctl: null, label: 'taxi light', group: 'dash', hint: 'toggle', keys: { key: 'KeyT' }, sw: { on: 'lightTaxiOn', off: 'lightTaxiOff' } },
    { id: 'lightLand', kind: 'step', ctl: null, label: 'landing light', group: 'dash', hint: 'toggle', keys: { key: 'KeyL' }, sw: { on: 'lightLandOn', off: 'lightLandOff' } },
    { id: 'lightNav', kind: 'step', ctl: null, label: 'nav lights', group: 'dash', hint: 'toggle', keys: { key: 'KeyN' }, sw: { on: 'lightNavOn', off: 'lightNavOff' } },
    { id: 'lightBeacon', kind: 'step', ctl: null, label: 'beacon', group: 'dash', hint: 'toggle', keys: { key: 'KeyK' }, sw: { on: 'lightBeaconOn', off: 'lightBeaconOff' } },
    { id: 'dimInstr', kind: 'step', ctl: null, label: 'instrument lights', group: 'dash', hint: 'a quarter up, round to off', keys: { key: 'KeyI' } },
    { id: 'dimFlood', kind: 'step', ctl: null, label: 'cabin flood', group: 'dash', hint: 'a quarter up, round to off', keys: { key: 'KeyO' } },
    { id: 'master', kind: 'step', ctl: null, label: 'master switch', group: 'dash', hint: 'toggle', keys: { key: 'KeyM' }, sw: { on: 'masterOn', off: 'masterOff' } },
    { id: 'keyNext', kind: 'step', ctl: null, label: 'ignition key · turn', group: 'dash', hint: 'OFF · L · R · BOTH · START', keys: { key: 'KeyJ' } },
    { id: 'keyPrev', kind: 'step', ctl: null, label: 'ignition key · back', group: 'dash', hint: '', keys: { key: 'KeyH' } },
    { id: 'park', kind: 'step', ctl: null, label: 'parking brake', group: 'dash', hint: 'toggle', keys: { key: 'KeyP' } },
    { id: 'fuelSel', kind: 'step', ctl: null, label: 'fuel selector', group: 'dash', hint: 'OFF · R · L · BOTH round', keys: { key: 'KeyU' } },
    // G2480: the rest of the panel the cockpit already models (31_elec's bus, cockpit.js's switches)
    { id: 'alt', kind: 'step', ctl: null, label: 'alternator', group: 'dash', hint: 'toggle (the bus charges with it)', keys: { key: 'KeyE' }, sw: { on: 'altOn', off: 'altOff' } },
    { id: 'avionics', kind: 'step', ctl: null, label: 'avionics master', group: 'dash', hint: 'toggle (the radios\u2019 loads)', keys: { key: 'KeyX' }, sw: { on: 'avionicsOn', off: 'avionicsOff' } },
    { id: 'dimPedal', kind: 'step', ctl: null, label: 'pedal light', group: 'dash', hint: 'a quarter up, round to off', keys: { key: 'KeyY' } },
    // HOTAS-FIX-1 (A0 3 Dec: "differential power on a twin (the DC-3's hand-taxi) can't be reached from a keyboard"):
    // THE ENGINES' OWN LEVERS ON KEYS - engine 1 (the left of a pair) 1 less / 2 more, engine 2 (the right) 3 / 4, engines 3 and 4 on the
    // numpad 2 / 3 and 8 / 9 (free in every layer: the head's keys, the radio's brackets, the dash's letters untouched).
    // A lever writes its engine only once a hand has touched it - the main throttle has every engine until then - and its
    // first key starts from where the main throttle is; a reset or a takeover gives the engines back (seed)
    { id: 'eng1', kind: 'axis', ctl: 'eng', idx: 0, lo: 0, hi: 1, scale: 1, shape: 'latch',
      label: 'lever · engine 1', hint: 'its own once touched (the main throttle until then)', group: 'engines', keys: { pos: 'Digit2', neg: 'Digit1' } },
    { id: 'eng2', kind: 'axis', ctl: 'eng', idx: 1, lo: 0, hi: 1, scale: 1, shape: 'latch',
      label: 'lever · engine 2', hint: 'its own once touched (the main throttle until then)', group: 'engines', keys: { pos: 'Digit4', neg: 'Digit3' } },
    { id: 'eng3', kind: 'axis', ctl: 'eng', idx: 2, lo: 0, hi: 1, scale: 1, shape: 'latch',
      label: 'lever · engine 3', hint: 'its own once touched (the main throttle until then)', group: 'engines', keys: { pos: 'Numpad3', neg: 'Numpad2' } },
    { id: 'eng4', kind: 'axis', ctl: 'eng', idx: 3, lo: 0, hi: 1, scale: 1, shape: 'latch',
      label: 'lever · engine 4', hint: 'its own once touched (the main throttle until then)', group: 'engines', keys: { pos: 'Numpad9', neg: 'Numpad8' } },
    // the head, for the tracker that is not wired yet (item 3): six absolute
    // axes app.js will read for the cockpit camera. Bind them and they show
    // on the live bars today; nothing consumes them until the camera does.
    { id: 'headYaw', kind: 'axis', ctl: null, lo: -1, hi: 1, scale: 1, shape: 'pass',
      label: 'head · yaw', hint: 'a tracker as a gamepad', group: 'head', keys: null },
    { id: 'headPitch', kind: 'axis', ctl: null, lo: -1, hi: 1, scale: 1, shape: 'pass',
      label: 'head · pitch', hint: '', group: 'head', keys: null },
    { id: 'headRoll', kind: 'axis', ctl: null, lo: -1, hi: 1, scale: 1, shape: 'pass',
      label: 'head · roll', hint: '', group: 'head', keys: null },
    { id: 'headX', kind: 'axis', ctl: null, lo: -1, hi: 1, scale: 1, shape: 'pass',
      label: 'head · x', hint: '', group: 'head', keys: null },
    { id: 'headY', kind: 'axis', ctl: null, lo: -1, hi: 1, scale: 1, shape: 'pass',
      label: 'head · y', hint: '', group: 'head', keys: null },
    { id: 'headZ', kind: 'axis', ctl: null, lo: -1, hi: 1, scale: 1, shape: 'pass',
      label: 'head · z', hint: '', group: 'head', keys: null },
    // HOTAS-2 (the user 2 Dec, a Thrustmaster Warthog: "an important piece"). No default keys on any of these: they are
    // for a HOTAS's buttons, toggles, hats and axes (the keyboard keeps its own keys for the same jobs).
    // SET, NOT TOGGLE: a push button for ON and another for OFF (a toggle's ON / OFF ends: `sw` on the base action)
    ...[['lightTaxi', 'taxi light'], ['lightLand', 'landing light'], ['lightNav', 'nav lights'], ['lightBeacon', 'beacon']].flatMap(([id, l]) => [
      { id: id + 'On', kind: 'step', ctl: null, label: l + ' ON', group: 'dash', pg: 'lights', hint: 'sets it on (a push button)', keys: null },
      { id: id + 'Off', kind: 'step', ctl: null, label: l + ' OFF', group: 'dash', pg: 'lights', hint: 'sets it off (a push button)', keys: null }]),
    ...[['master', 'master switch'], ['alt', 'alternator'], ['avionics', 'avionics master']].flatMap(([id, l]) => [
      { id: id + 'On', kind: 'step', ctl: null, label: l + ' ON', group: 'dash', pg: 'engine', hint: 'sets it on (a push button)', keys: null },
      { id: id + 'Off', kind: 'step', ctl: null, label: l + ' OFF', group: 'dash', pg: 'engine', hint: 'sets it off (a push button)', keys: null }]),
    // FLAPS STRAIGHT TO A DETENT - the Warthog's 3-position flap switch (UP / MVR / DN: UP and DN are buttons held, MVR is
    // neither): bind UP and DOWN as SWITCHES, their release goes to MID (`sw.off`). MID is the aeroplane's take-off /
    // approach notch, or its first stage when it has none
    { id: 'flapSetUp', kind: 'step', ctl: null, label: 'flaps to UP', group: 'flying', pg: 'flapsTrim', hint: 'as a switch: held UP, released MID', keys: null, sw: { off: 'flapSetMid' } },
    { id: 'flapSetMid', kind: 'step', ctl: null, label: 'flaps to MID', group: 'flying', pg: 'flapsTrim', hint: 'the take-off / approach notch (else the first stage)', keys: null },
    { id: 'flapSetDown', kind: 'step', ctl: null, label: 'flaps to DOWN', group: 'flying', pg: 'flapsTrim', hint: 'as a switch: held DOWN, released MID', keys: null, sw: { off: 'flapSetMid' } },
    // THE DIMMERS ON AN AXIS: continuous, 0 (off) .. 1 (full), while the axis owns them (a key step still turns them)
    { id: 'dimInstrAx', kind: 'axis', ctl: null, lo: 0, hi: 1, scale: 1, shape: 'pass', label: 'instrument lights · dimmer', hint: 'an axis: off .. full', group: 'dash', pg: 'lights', keys: null },
    { id: 'dimFloodAx', kind: 'axis', ctl: null, lo: 0, hi: 1, scale: 1, shape: 'pass', label: 'cabin flood · dimmer', hint: 'an axis: off .. full', group: 'dash', pg: 'lights', keys: null },
    { id: 'dimPedalAx', kind: 'axis', ctl: null, lo: 0, hi: 1, scale: 1, shape: 'pass', label: 'pedal light · dimmer', hint: 'an axis: off .. full', group: 'dash', pg: 'lights', keys: null },
    // THE HEAD'S LOOK on buttons or a hat (the tracker's axes are headYaw / headPitch above); the CABIN MOVE (the keys'
    // W S Q D R F) on buttons or a hat - held, the head turns / leans at its own rate (app.js headCam)
    ...[['headLookL', 'look left'], ['headLookR', 'look right'], ['headLookU', 'look up'], ['headLookD', 'look down']].map(([id, l]) =>
      ({ id, kind: 'button', ctl: null, label: 'head · ' + l, hint: 'held: the head turns', group: 'head', keys: null, ramp: { on: 8, off: 12 } })),
    ...[['cabFwd', 'forward'], ['cabBack', 'back'], ['cabLeft', 'left'], ['cabRight', 'right'], ['cabUp', 'up'], ['cabDown', 'down']].map(([id, l]) =>
      ({ id, kind: 'button', ctl: null, label: 'lean ' + l, hint: 'held: the head moves in the cabin (W S Q D R F)', group: 'cabin', keys: null, ramp: { on: 8, off: 12 } })),
    // CARS (the user 23 Dec: "the same interface as for planes ... but a new tab 'cars' and dedicated mappable actions"): THE CAR'S OWN
    // ACTIONS (group 'car', car: true) - read only while driving (app.js INP.car()), the plane's only while flying. Their keys are a
    // layer of their own: a car default never clashes with a plane key (the profile's load, below). Defaults = the drive as it was:
    // the arrows; until a device is bound here, the plane's stick, pedals and lever drive the car as they did (INP.car)
    { id: 'carGo', kind: 'button', analog: true, ctl: null, car: true, pg: 'carDrive', label: 'accelerate', group: 'car',
      hint: 'held (a trigger or a pedal axis: how far)', ramp: { on: 3, off: 6 }, keys: { key: 'ArrowUp' } },
    { id: 'carBrake', kind: 'button', analog: true, ctl: null, car: true, pg: 'carDrive', label: 'brake · reverse', group: 'car',
      hint: 'held; held at a stop it reverses (then accelerate brakes)', ramp: { on: 4, off: 6 }, keys: { key: 'ArrowDown' } },
    { id: 'carSteer', kind: 'axis', ctl: null, car: true, pg: 'carDrive', lo: -1, hi: 1, scale: 1, shape: 'centre',
      label: 'steer', hint: 'right is + (a wheel, a stick)', group: 'car', keys: { pos: 'ArrowRight', neg: 'ArrowLeft' } },
    { id: 'carPedal', kind: 'axis', ctl: null, car: true, pg: 'carDrive', lo: -1, hi: 1, scale: 1, shape: 'centre',
      label: 'pedals on one axis', hint: '+ accelerates, - brakes (a stick\u2019s fore-aft, combined triggers)', group: 'car', keys: null },
    { id: 'carHand', kind: 'step', ctl: null, car: true, pg: 'carMore', label: 'take the wheel · give it back', group: 'car',
      hint: 'the driver drives on from where the car is', keys: { key: 'KeyA' } },
    { id: 'carView', kind: 'step', ctl: null, car: true, pg: 'carMore', label: 'next view', group: 'car',
      hint: 'chase · cockpit · orbit', keys: { key: 'KeyC' } },
  ];
  const BY_ID = {};
  for (const a of ACTIONS) BY_ID[a.id] = a;

  // rates, per second of real input time: a centring axis reaches full in
  // 0.67 s and recentres in under 0.2; a lever walks its range in 2 s
  // WS-163 (the user 2 Dec: "very reactive around the neutral point, for ALL planes ... overcorrection after
  // overcorrection"): the key's centre ramp 2.5 -> 1.5 /s - a tap was a quarter of the surface's travel in 0.1 s. A
  // stored profile's rate at the OLD default (2.5, never a player's own: no screen sets it) takes the new one
  const RATES = { centre: 1.5, release: 6, latch: 0.5 };
  const RATES_OLD = { centre: 2.5 };
  const TRIM_STEP = 0.002, TRIM_MAX = 0.5;
  // G2480: the rudder's and the aileron's, in the PILOT's sense (+ = right pedal / right stick): the Cub's climb
  // holds 0.14 of right rudder against the swirl (G2080), the Cessna floats' roll 0.18 mean
  const TRIM_R_STEP = 0.01, TRIM_R_MAX = 0.30, TRIM_A_STEP = 0.01, TRIM_A_MAX = 0.20;
  // the options a profile carries besides its bindings. brakeSteer: THE BRAKE KEY WITH THE RUDDER HELD brakes the
  // inside main and lets the outside one off in proportion to the pedal (full right pedal + brake = the right main
  // alone) - the keyboard's differential brake most sims offer; off by default, the symmetric brake as before
  // WS-163: `feel` THE STICK FEEL - a curve on the hand's pitch, roll and yaw, out = (1 - e) x + e x^3 (full travel kept,
  // the gain round neutral 1 - e): e = feel on pitch and roll, 0.6 feel on yaw; 0 is linear (as before WS-163). Measured
  // first (dmgdamp_evidence, master 23936eedb): the aeroplanes' own damping matches the design check's on every axis
  // (Cub / metal Cessna / DC-3 dutch zeta 0.24 / 0.18 / 0.18, roll tau 0.10 / 0.13 / 0.18 s, the pitch kick halved in
  // 0.13-0.27 s) - the hand wrote the stick straight onto the surface at full authority, no curve. NO surface rate limit
  // (a lag is what a pilot-induced oscillation feeds on). A pad axis with its own binding expo (the HOTAS preset) is
  // curved there and not again here
  // WS-291 (RUDDER ASSIST, the user 30 Dec: "direction only, or direction and position, and then the percentage of assist"):
  // rudderAssist 'auto' | 'off' | 'dir' (Direction: the runway's direction) | 'pos' (Direction and position: back to the
  // middle too) and rudderStrength 10..100 % in steps of 10 - 'auto' (the user's OK of 26 Dec): Direction when no rudder
  // pedals are bound to the yaw, Off with them; the strength 50 % until changed (rudderAssist() / rudderStrength() below)
  const OPTS = { brakeSteer: false, rudderAssist: 'auto', rudderStrength: 50 };
  const RA_LEVELS = ['off', 'dir', 'pos'];
  // a device that is a set of rudder pedals, by its name (Thrustmaster TFRP / TPR, Logitech / Saitek, MFG Crosswind, CH, VKB...)
  const RA_PEDALS = /pedal|rudder|\bTPR\b|\bTFRP\b|crosswind|\bMFG\b/i;
  // HOTAS-3 (the user 2 Dec: "stick feel is useless, all controls go through a curve" - "every control comes with a
  // default curve: smooth for controls, linear for lights"): EVERY ACTION HAS ITS OWN CURVE - { dead, expo, sat, inv }:
  // the dead band about the centre (an axis) or the idle end (a lever, a button's ramp), the expo (1 - e) x + e x^3 (WS-163's
  // shape: the gain round neutral 1 - e, full travel kept), the saturation (the most it gives: sat x full), the invert.
  // EVERY SOURCE bound to the action goes through it once (a pad or HOTAS axis, the keys' ramp, a held button's ramp).
  // The defaults: pitch and roll smooth (0.5, WS-163's), yaw 0.3 (WS-163's shipped 0.6 x 0.5 - the rudder the player has
  // today), the head's look smooth (0.5); the rest linear (the throttle and the levers, the brakes, the trims, the
  // dimmers). The profile stores only what the player changed (profile.curves[id]); 'reset to default' drops it.
  // The old 'stick feel' (WS-163's opts.feel) maps once onto pitch / roll / yaw and is dropped; a binding's own expo
  // (the HOTAS preset's, before HOTAS-3) moves once into its action's curve - never a second curve
  const CURVE_ZERO = { dead: 0, expo: 0, sat: 1, inv: false };
  const CURVE_DEF = { pitch: { expo: 0.5 }, roll: { expo: 0.5 }, yaw: { expo: 0.3 }, headYaw: { expo: 0.5 }, headPitch: { expo: 0.5 }, carSteer: { expo: 0.3 } };   // (CARS: the wheel as the rudder)
  const curveDefault = id => Object.assign({}, CURVE_ZERO, CURVE_DEF[id] || {});
  const curveClean = (c, id) => {
    const d = curveDefault(id), o = c && typeof c === 'object' ? c : {};
    return { dead: clamp(fin(o.dead, d.dead), 0, 0.5), expo: clamp(fin(o.expo, d.expo), 0, 1),
             sat: clamp(fin(o.sat, d.sat), 0.1, 1), inv: o.inv == null ? d.inv : !!o.inv };
  };
  const STEER_YAW_DEAD = 0.02;   // STEER-2 (curveFly, below)
  const curveSame = (a, b) => a.dead === b.dead && a.expo === b.expo && a.sat === b.sat && !!a.inv === !!b.inv;
  // the curve on a value in the action's own range (lo..hi): a centred action (lo < 0) about 0, a lever from its lo
  function curveRun(C, a, x) {
    if (!C.dead && !C.expo && C.sat === 1 && !C.inv) return x;              // linear: the value as it was, to the bit
    if (a.lo < 0) {
      let v = clamp(x / (a.hi || 1), -1, 1), m = Math.abs(v);
      m = m <= C.dead ? 0 : (m - C.dead) / (1 - C.dead);
      m = ((1 - C.expo) * m + C.expo * m * m * m) * C.sat;
      v = Math.sign(v) * m;
      if (C.inv) v = -v;
      return v * (a.hi || 1);
    }
    const span = (a.hi - a.lo) || 1;
    let u = clamp((x - a.lo) / span, 0, 1);
    u = u <= C.dead ? 0 : (u - C.dead) / (1 - C.dead);
    u = ((1 - C.expo) * u + C.expo * u * u * u) * C.sat;
    if (C.inv) u = 1 - u;
    return a.lo + u * span;
  }
  const REPEAT_DELAY = 0.4;
  const ACTIVE_FOR = 5;             // seconds an input keeps the stand's sweep off

  const defaults = () => {
    const b = {};
    for (const a of ACTIONS) {
      if (!a.keys) continue;
      b[a.id] = [a.kind === 'axis'
        ? Object.assign({ dev: 'keyboard', type: 'keys' }, a.keys)
        : { dev: 'keyboard', type: 'key', code: a.keys.key }];
    }
    return { v: VERSION, bindings: b, rates: Object.assign({}, RATES), opts: Object.assign({}, OPTS), curves: {} };
  };
  const DEFAULTS = defaults();

  // ---- pure pieces ----------------------------------------------------------
  // a gamepad axis reading → an action value: deadzone about the rest, the
  // expo curve (monotonic, endpoints kept), then the raw lo..hi span onto the
  // action's lo..hi — which is how a throttle that idles at +1 lands on 0
  function mapBinding(b, raw, act) {
    const lo = fin(b.lo, -1), hi = fin(b.hi, 1);
    if (hi === lo) return act.lo;
    let u = (fin(raw, lo) - lo) / (hi - lo);        // 0..1 across the declared span
    u = clamp(u, 0, 1);
    // centred axes dead-zone about the middle, levers about their idle end
    const dead = clamp(fin(b.dead, 0), 0, 0.5);
    if (act.shape === 'centre' || act.shape === 'pass') {
      let s = u * 2 - 1;
      if (Math.abs(s) < dead) s = 0;
      else s = Math.sign(s) * (Math.abs(s) - dead) / (1 - dead);
      const ex = clamp(fin(b.expo, 0), 0, 1);
      s = (1 - ex) * s + ex * s * s * s;
      s = clamp(s * clamp(fin(b.gain, 1), 0.05, 2), -1, 1);   // G209: sensitivity
      if (b.invert) s = -s;
      u = (s + 1) / 2;
    } else {
      if (u < dead) u = 0; else u = (u - dead) / (1 - dead);
      if (b.invert) u = 1 - u;
    }
    return act.lo + u * (act.hi - act.lo);
  }

  // the listen flow's inference: what did the player just do, against the
  // snapshot taken when they were asked
  const HAT = [-1, -5 / 7, -3 / 7, -1 / 7, 1 / 7, 3 / 7, 5 / 7, 1];
  function inferBinding(base, now, act) {
    // a button, on any device
    for (const dev in now) {
      const b0 = (base[dev] && base[dev].buttons) || [];
      const b1 = now[dev].buttons || [];
      for (let i = 0; i < b1.length; i++)
        if (b1[i] && !b0[i]) return { dev, type: 'button', index: i };
    }
    // an axis that moved more than half its travel
    for (const dev in now) {
      const a0 = (base[dev] && base[dev].axes) || [];
      const a1 = now[dev].axes || [];
      for (let i = 0; i < a1.length; i++) {
        const r0 = fin(a0[i], 0), r1 = fin(a1[i], 0), d = r1 - r0;
        if (Math.abs(d) < 0.5) continue;
        // G2480: an ANALOG button (a toe brake) asked for: the pedal's toe axis is a lever from its rest to the
        // far end, whichever way it runs - bound as an axis, not as a hat position
        if (act.kind !== 'axis' && act.analog) {
          const lo = Math.abs(r0) > 0.5 ? Math.sign(r0) : 0;
          return { dev, type: 'axis', index: i, invert: false, dead: 0.03, expo: 0, gain: 1, lo, hi: Math.sign(d) };
        }
        if (act.kind !== 'axis') {
          // a hat parks at one of eight values; snap to the nearest
          let at = HAT[0];
          for (const h of HAT) if (Math.abs(h - r1) < Math.abs(at - r1)) at = h;
          return { dev, type: 'hat', index: i, at };
        }
        if (act.shape === 'latch') {
          // a lever: rest was `lo`, the far end is `hi`, whichever way it runs
          const lo = Math.abs(r0) > 0.5 ? Math.sign(r0) : 0;
          return { dev, type: 'axis', index: i, invert: false, dead: 0.03,
                   expo: 0, gain: 1, lo, hi: Math.sign(d) };
        }
        // a centred axis asked to move the POSITIVE way: a negative excursion
        // means the device runs the other way round
        return { dev, type: 'axis', index: i, invert: d < 0, dead: 0.04,
                 expo: 0, gain: 1, lo: -1, hi: 1 };
      }
    }
    return null;
  }

  // the profile as stored; garbage becomes the defaults, unknown actions and
  // malformed bindings are dropped, missing fields are filled
  const TYPES = { keys: 1, key: 1, axis: 1, button: 1, hat: 1 };
  function normalise(raw) {
    const out = defaults();
    if (!raw || typeof raw !== 'object' || !raw.bindings || typeof raw.bindings !== 'object')
      return out;
    out.bindings = {};
    for (const id in raw.bindings) {
      const act = BY_ID[id];
      if (!act) continue;
      const list = Array.isArray(raw.bindings[id]) ? raw.bindings[id] : [];
      const ok = [];
      for (const b of list) {
        if (!b || typeof b !== 'object' || !TYPES[b.type] || typeof b.dev !== 'string') continue;
        if (b.type === 'keys') {
          if (act.kind !== 'axis' || typeof b.pos !== 'string' && typeof b.neg !== 'string') continue;
          const n = { dev: 'keyboard', type: 'keys' };
          for (const k of ['pos', 'neg', 'max', 'min']) if (typeof b[k] === 'string') n[k] = b[k];
          ok.push(n);
        } else if (b.type === 'key') {
          if (act.kind === 'axis' || typeof b.code !== 'string') continue;
          ok.push({ dev: 'keyboard', type: 'key', code: b.code });
        } else if (b.type === 'axis') {
          if (!Number.isInteger(b.index) || b.index < 0) continue;
          ok.push({ dev: b.dev, type: 'axis', index: b.index, invert: !!b.invert,
                    dead: clamp(fin(b.dead, 0.04), 0, 0.5), expo: clamp(fin(b.expo, 0), 0, 1),
                    gain: clamp(fin(b.gain, 1), 0.05, 2),
                    lo: clamp(fin(b.lo, -1), -1, 1), hi: clamp(fin(b.hi, 1), -1, 1) });
        } else if (b.type === 'button') {
          if (act.kind === 'axis' || !Number.isInteger(b.index) || b.index < 0) continue;
          ok.push(Object.assign({ dev: b.dev, type: 'button', index: b.index }, b.sw && act.kind === 'step' ? { sw: 1 } : {}));
        } else if (b.type === 'hat') {
          if (act.kind === 'axis' || !Number.isInteger(b.index) || b.index < 0) continue;
          ok.push(Object.assign({ dev: b.dev, type: 'hat', index: b.index, at: clamp(fin(b.at, 1), -1, 1) }, b.sw && act.kind === 'step' ? { sw: 1 } : {}));
        }
      }
      // one binding per device per action: the last one written wins
      const seen = {};
      for (let i = ok.length - 1; i >= 0; i--) {
        if (seen[ok[i].dev]) ok.splice(i, 1); else seen[ok[i].dev] = 1;
      }
      out.bindings[id] = ok;
    }
    // G2480: AN ACTION THE STORED PROFILE NEVER HEARD OF (a profile saved before the action existed) takes its
    // default - an action the player unbound is stored as [] and stays unbound. A default key the stored profile
    // already gives to another action is left off: the player's binding wins, nothing fires twice
    // (CARS: per LAYER - the car's actions and the plane's are never read together, so a car default beside a plane key is no clash)
    const layer = id => (BY_ID[id] && BY_ID[id].car ? 'car' : 'plane'), usedL = { car: {}, plane: {} };
    for (const id in out.bindings) for (const b of out.bindings[id]) {
      const used = usedL[layer(id)];
      if (b.type === 'key') used[b.code] = 1;
      if (b.type === 'keys') for (const k of ['pos', 'neg', 'max', 'min']) if (b[k]) used[b[k]] = 1;
    }
    for (const a of ACTIONS) {
      if (out.bindings[a.id] || !a.keys) continue;
      const used = usedL[a.car ? 'car' : 'plane'];
      const codes = Object.keys(a.keys).map(k => a.keys[k]);
      if (codes.some(c => used[c])) { out.bindings[a.id] = []; continue; }
      out.bindings[a.id] = [a.kind === 'axis' ? Object.assign({ dev: 'keyboard', type: 'keys' }, a.keys)
                                              : { dev: 'keyboard', type: 'key', code: a.keys.key }];
      for (const c of codes) used[c] = 1;
    }
    if (raw.rates && typeof raw.rates === 'object')
      for (const k in RATES) out.rates[k] = (k in RATES_OLD && raw.rates[k] === RATES_OLD[k]) ? RATES[k] : clamp(fin(raw.rates[k], RATES[k]), 0.05, 50);
    if (raw.opts && typeof raw.opts === 'object')
      for (const k in OPTS) if (typeof raw.opts[k] === typeof OPTS[k]) out.opts[k] = raw.opts[k];
    // HOTAS-3: the player's curves, cleaned; then the migrations (each once: what they move is gone after)
    if (raw.curves && typeof raw.curves === 'object')
      for (const id in raw.curves) if (BY_ID[id]) { const c = curveClean(raw.curves[id], id); if (!curveSame(c, curveDefault(id))) out.curves[id] = c; }
    // WS-163's stick feel -> pitch / roll at feel, yaw at 0.6 feel (unless the player has a curve there already)
    const fe = raw.opts && typeof raw.opts.feel === 'number' ? clamp(raw.opts.feel, 0, 1) : null;
    if (fe !== null) for (const [id, e] of [['pitch', fe], ['roll', fe], ['yaw', 0.6 * fe]]) if (!out.curves[id]) {
      const c = Object.assign(curveDefault(id), { expo: +e.toFixed(3) });
      if (!curveSame(c, curveDefault(id))) out.curves[id] = c;
    }
    // a binding's own expo (the HOTAS preset's before HOTAS-3) -> its action's curve, the binding's set to 0
    for (const id in out.bindings) for (const b of out.bindings[id]) if (b.type === 'axis' && b.expo > 0) {
      if (!out.curves[id]) { const c = Object.assign(curveDefault(id), { expo: b.expo }); if (!curveSame(c, curveDefault(id))) out.curves[id] = c; }
      b.expo = 0;
    }
    return out;
  }

  // two identical sticks are '#0' and '#1', in the order the browser lists them
  function deviceKeys(pads) {
    const count = {}, keys = [];
    for (const p of pads || []) {
      if (!p || typeof p.id !== 'string') { keys.push(null); continue; }
      const n = count[p.id] = (count[p.id] || 0);
      count[p.id]++;
      keys.push(p.id + '#' + n);
    }
    return keys;
  }

  // a key code as a human reads it, for the chips
  function keyLabel(code) {
    if (!code) return '—';
    const M = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
                Period: '.', Comma: ',', Slash: '/', Semicolon: ';', Quote: "'",
                BracketLeft: '[', BracketRight: ']', Backslash: '\\', Minus: '-',
                Equal: '=', Backquote: '`', Space: 'space', Enter: 'enter',
                Escape: 'esc', Tab: 'tab', Backspace: 'bksp', Delete: 'del',
                Insert: 'ins', Home: 'home', End: 'end', PageUp: 'pg up',
                PageDown: 'pg dn', ShiftLeft: 'l shift', ShiftRight: 'r shift',
                ControlLeft: 'l ctrl', ControlRight: 'r ctrl', AltLeft: 'l alt',
                AltRight: 'r alt', CapsLock: 'caps', NumpadAdd: 'num +',
                NumpadSubtract: 'num -', NumpadMultiply: 'num *',
                NumpadDivide: 'num /', NumpadEnter: 'num enter',
                NumpadDecimal: 'num .' };
    if (M[code]) return M[code];
    let m;
    if ((m = /^Key([A-Z])$/.exec(code))) return m[1];
    if ((m = /^Digit(\d)$/.exec(code))) return m[1];
    if ((m = /^Numpad(\d)$/.exec(code))) return 'num ' + m[1];
    if ((m = /^F(\d+)$/.exec(code))) return 'F' + m[1];
    return code;
  }

  // ---- the live instance ----------------------------------------------------
  function make(opts) {
    const O = opts || {};
    const win = O.win || null, nav = O.nav || null;
    const store = O.store || (win && (() => { try { return win.localStorage; } catch (e) { return null; } })());
    let profile = null;
    let boundCodes = {};           // code → true, for preventDefault
    const held = {};               // code → true while down
    const heldSince = {};          // code → t of the press
    // A0-SKIS (22 Dec, WS-247's third report: 'the keyboard bindings'): A TAP SHORTER THAN A FRAME. A key pressed and let go
    // between two updates was never seen held - the step never fired: on the 1060 at 15-20 fps (a frame 50-66 ms) or in a
    // hitch, a quick tap of 0 (the skis), 9 (the gear), F / G (the flaps) did nothing. A press is latched here until the next
    // update has read it: a STEP reads it as one press (the axes and the held buttons keep reading `held` alone)
    const tapped = {};             // code → true from its keydown until the next update
    const repeatAt = {};           // action id → next repeat time
    let t = 0;                     // input time, advanced by update(dt)
    let touchedAt = -1e9;
    let carAt = -1e9;              // CARS: the last time one of the car's own controls moved (the car's takeover)
    let flownAt = -1e9;            // G3325: the last time a FLIGHT CONTROL (an action with a ctl) was moved - the takeover's signal
    let listening = null;
    let onChange = null;

    // per-action shaping state
    const S = {};
    for (const a of ACTIONS) S[a.id] = { kb: 0, out: a.kind === 'axis' ? (a.shape === 'latch' ? a.lo : 0) : 0,
                                          owner: null, last: {}, fired: false, edge: {}, ramp: 0, moved: false };
    let trim = 0, trimR = 0, trimA = 0;     // G2480: the rudder's and the aileron's (+ = right)
    let notches = [0], flapI = 0, flapOut = 0, flapRate = 0.15, flapMidI = 0;   // (HOTAS-2: flapMidI the MID detent)
    let nEng = 1, engNum = null, engSides = null;   // ENGUNITS E3: the side of every engine, on an aeroplane with side levers only (50_model_codec.js engSideLevers)
    let wr = null;                          // G2480: the water rudders - null THE RULE (32_hydro), 0 up, 1 down
    let twLock = 1;                         // G3800: the tailwheel lock - 1 in (straight), 0 out (castoring)
    let twLockable = false;                 // DC3-HAND (3 Dec): the aeroplane has a lockable tail wheel (aircraft({ twLockable }))
    let gearH = 1;                          // RETRACT-1: the gear handle - 1 down, 0 up (written only on a retract build)
    let gearEmgH = 0;                       // WS-496: the emergency extension pulled (1, till a reset)
    let skiH = null, skiPosFn = null;       // SKIS: the wheel-skis' selector (null: the surface's), the skis' place
    let dumpH = 0;                          // WATER TANKS: the dump valve - 1 open (written only on a build with water)
    let abH = 0;                            // AIRBRAKES: the blue handle, 0 in .. 1 out (written only on a build with brakes)
    let parkFn = null;                      // G2480: the parking brake's owner (cockpit.js CK.park), read in write()
    let padsNow = [], keysNow = [], rawNow = {};
    let firedNow = [];
    // G318: a step fired by the cockpit's own click (the flap lever), consumed
    // by the next update exactly as a bound key's edge is
    const fireQ = [];

    const rebind = () => {
      boundCodes = {};
      for (const id in profile.bindings)
        for (const b of profile.bindings[id]) {
          if (b.type === 'keys') for (const k of ['pos', 'neg', 'max', 'min']) if (b[k]) boundCodes[b[k]] = true;
          if (b.type === 'key') boundCodes[b.code] = true;
        }
    };
    const save = () => {
      try { if (store) store.setItem(PREF, JSON.stringify(profile)); } catch (e) {}
      rebind();
      if (onChange) { try { onChange(); } catch (e) {} }
    };
    const load = () => {
      let raw = null;
      try { raw = store ? JSON.parse(store.getItem(PREF) || 'null') : null; } catch (e) { raw = null; }
      profile = normalise(raw);
      rebind();
    };
    load();

    // ---- the keyboard ---------------------------------------------------
    // returns whether the code is bound, so the listener can preventDefault
    // exactly the keys it owns (arrows scroll a page; PageUp pages one)
    function press(code, down) {
      if (typeof code !== 'string') return false;
      if (down) {
        if (listening && listening.want !== 'gamepad') {
          bindKey(listening, code);
          return true;
        }
        if (!held[code]) { held[code] = true; heldSince[code] = t; touchedAt = t; tapped[code] = true; }
      } else {
        delete held[code]; delete heldSince[code];
      }
      return !!boundCodes[code];
    }
    function releaseAll() { for (const k in held) delete held[k]; }
    if (win && typeof win.addEventListener === 'function') {
      const guard = e => {
        if (e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return true;
        const tg = e.target;
        if (tg && typeof tg.closest === 'function' &&
            tg.closest('input, select, textarea, [contenteditable]')) return true;
        return false;
      };
      win.addEventListener('keydown', e => {
        if (guard(e)) return;
        if (e.repeat) { if (boundCodes[e.code]) e.preventDefault(); return; }
        if (press(e.code, true)) e.preventDefault();
      });
      win.addEventListener('keyup', e => {
        if (e.isComposing) return;
        if (press(e.code, false)) e.preventDefault();
      });
      win.addEventListener('blur', releaseAll);
    }

    // ---- gamepads -------------------------------------------------------
    function poll(snap) {
      let pads = snap;
      if (!pads) {
        pads = [];
        try {
          if (nav && typeof nav.getGamepads === 'function') {
            const g = nav.getGamepads();
            if (g) for (let i = 0; i < g.length; i++) pads.push(g[i] || null);
          }
        } catch (e) { pads = []; }
      }
      padsNow = pads;
      keysNow = deviceKeys(pads);
      const raw = {};
      for (let i = 0; i < pads.length; i++) {
        const p = pads[i], k = keysNow[i];
        if (!p || !k) continue;
        const axes = [], buttons = [];
        const A = p.axes || [], B = p.buttons || [];
        for (let j = 0; j < A.length; j++) axes.push(fin(+A[j], 0));
        for (let j = 0; j < B.length; j++) {
          const b = B[j];
          buttons.push(typeof b === 'object' && b ? (b.pressed || fin(b.value, 0) > 0.5) : !!b);
        }
        raw[k] = { axes, buttons };
      }
      rawNow = raw;
    }
    const rawAxis = (dev, i) => { const r = rawNow[dev]; return r && r.axes ? fin(r.axes[i], 0) : null; };
    const rawBtn = (dev, i) => { const r = rawNow[dev]; return r && r.buttons ? !!r.buttons[i] : null; };

    // ---- listen ---------------------------------------------------------
    // listen(actionId, { want:'key'|'gamepad'|'any', slot }) — slot names the
    // keyboard key an axis is asking for (pos/neg/max/min); a gamepad axis or
    // button needs no slot. Escape (the panel) cancels.
    function listen(id, o, cb) {
      const act = BY_ID[id];
      if (!act) return false;
      // the baseline is the FIRST poll after the ask, not a poll taken now:
      // a lever that rests at +1 must read as at rest, not as an excursion
      listening = { id, act, want: (o && o.want) || 'any', slot: (o && o.slot) || null,
                    base: null, cb: cb || null, t0: t };
      return true;
    }
    function cancelListen() { listening = null; }
    function bindKey(L, code) {
      const act = L.act;
      const list = profile.bindings[act.id] || (profile.bindings[act.id] = []);
      let b = list.find(x => x.dev === 'keyboard');
      if (act.kind === 'axis') {
        if (!b) { b = { dev: 'keyboard', type: 'keys' }; list.push(b); }
        b[L.slot || 'pos'] = code;
      } else {
        if (!b) { b = { dev: 'keyboard', type: 'key', code }; list.push(b); }
        else b.code = code;
      }
      finishListen(b);
    }
    function finishListen(b) {
      const L = listening; listening = null;
      save();
      if (L && L.cb) { try { L.cb(b); } catch (e) {} }
    }
    function listenTick() {
      const L = listening;
      if (!L || L.want === 'key') return;
      if (L.base === null) { L.base = JSON.parse(JSON.stringify(rawNow)); return; }
      const b = inferBinding(L.base, rawNow, L.act);
      if (!b) return;
      const list = profile.bindings[L.act.id] || (profile.bindings[L.act.id] = []);
      const i = list.findIndex(x => x.dev === b.dev);
      if (i >= 0) list[i] = b; else list.push(b);
      claim(L.act.id, b);
      finishListen(b);
    }

    // a binding just made or just tuned is READ AT ONCE — the device it
    // names owns the action from this frame, or a lever bound at full would
    // sit at idle until it moved again
    function claim(id, b) {
      const s = S[id];
      if (!s || !b || b.type !== 'axis') return;
      s.owner = b.dev; s.last = {};
    }

    // ---- profile doors --------------------------------------------------
    function unbind(id, dev) {
      const list = profile.bindings[id];
      if (!list) return;
      const i = list.findIndex(x => x.dev === dev);
      if (i >= 0) list.splice(i, 1);
      save();
    }
    function setBinding(id, b) {
      // HOTAS-3: a binding handed in with its own expo (an old export, a script) gives it to the ACTION's curve, once
      if (b && b.type === 'axis' && fin(b.expo, 0) > 0 && BY_ID[id]) { setCurve(id, { expo: clamp(fin(b.expo, 0), 0, 1) }); b = Object.assign({}, b, { expo: 0 }); }
      const n = normalise({ bindings: { [id]: [b] } }).bindings[id];
      if (!n || !n.length) return false;
      const list = profile.bindings[id] || (profile.bindings[id] = []);
      const i = list.findIndex(x => x.dev === n[0].dev);
      if (i >= 0) list[i] = n[0]; else list.push(n[0]);
      claim(id, n[0]);
      save();
      return true;
    }
    function setProfile(p) { profile = normalise(p); save(); }
    // HOTAS-3: the preset is values of the pitch and roll CURVES (0.6 / 0.4), the bound axes at full authority - never a
    // second curve on the binding
    function hotasPreset() {
      let count = 0;
      for (const id of ['pitch', 'roll'])
        for (const b of profile.bindings[id] || []) if (b.type === 'axis') { b.expo = 0; b.gain = 1; count++; }
      if (count) for (const [id, e] of [['pitch', 0.6], ['roll', 0.4]]) profile.curves[id] = Object.assign(curveOf(id), { expo: e });
      save();
      return count;
    }
    // Re-arm against the current wheel/stick position when another source speaks.
    function releaseAxis(id) {
      const s = S[id]; s.owner = null; s.last = {}; s.live = false;
      for (const b of profile.bindings[id] || []) if (b.type === 'axis') {
        const r = rawAxis(b.dev, b.index);
        if (r !== null) s.last[b.dev] = mapBinding({ ...b, expo: 0, gain: 1 }, r, BY_ID[id]);
      }
    }
    // HOTAS-3: an action's curve (the player's, else its default), set, reset
    function curveOf(id) { return profile && profile.curves && profile.curves[id] ? Object.assign({}, profile.curves[id]) : curveDefault(id); }
    // STEER-2 (A0 27 Dec): under ?steer=new the yaw FLIES with a small dead band about the centre on every device (0.02 at least: a
    // twist grip's or a pedal's rest is never quite zero, and a 0.3 expo alone still answers the first hair of travel). Applied
    // where the curve runs (curveOf's copy), never written into the player's saved curves - back on live their settings are as
    // they were; live, curveOf itself, to the bit
    function curveFly(id) {
      const C = curveOf(id);
      if (id === 'yaw' && typeof window !== 'undefined' && window.FLYDIY_STEER === 'new' && !(C.dead >= STEER_YAW_DEAD)) C.dead = STEER_YAW_DEAD;
      return C;
    }
    function setCurve(id, c) {
      if (!BY_ID[id]) return false;
      const n = curveClean(Object.assign(curveOf(id), c || {}), id);
      if (!profile.curves) profile.curves = {};
      if (curveSame(n, curveDefault(id))) delete profile.curves[id]; else profile.curves[id] = n;
      save(); return true;
    }
    function resetCurve(id) { if (profile.curves) delete profile.curves[id]; save(); return true; }
    // HOTAS-3 (A0 2 Dec: "a real sim syncs to the physical position"): A MAINTAINED SWITCH TAKES THE AEROPLANE TO WHERE IT
    // STANDS - once, at the flight's start or a takeover: every switch binding fires its end as the switch is now. The
    // OFF ends first, then the ON ends (a 3-position flap switch held DN: UP's release says MID, DN's press says DOWN -
    // DOWN wins). o.ground false (in the air, or rolling out): the flaps are not moved; the lights and the master are
    let syncWant = false;
    function syncSwitches(o) {
      const ground = !(o && o.ground === false), offs = [], ons = [];
      for (const a of ACTIONS) {
        if (a.kind !== 'step') continue;
        for (const b of profile.bindings[a.id] || []) {
          if (!b.sw || (b.type !== 'button' && b.type !== 'hat')) continue;
          let on = null;
          if (b.type === 'button') { const r = rawBtn(b.dev, b.index); on = r === null ? null : r; }
          else { const r = rawAxis(b.dev, b.index); on = r === null ? null : Math.abs(r - b.at) < 0.1; }
          if (on === null) continue;                                                // the device is not here
          const to = on ? (a.sw && a.sw.on) || a.id : (a.sw && a.sw.off) || null;   // (a toggle without ends: ON only)
          if (!to || (!ground && /^flapSet/.test(to))) continue;
          (on ? ons : offs).push(to);
          const S0 = S[a.id]; if (S0) (S0.sw || (S0.sw = {}))[b.dev + '|' + b.type + '|' + b.index + '|' + (b.at == null ? '' : b.at)] = on;
        }
      }
      for (const id of offs.concat(ons)) fireQ.push(id);
      return offs.length + ons.length;
    }
    function resetDefaults() { profile = defaults(); save(); }
    const exportJSON = () => JSON.stringify(profile, null, 1);
    function importJSON(s) {
      let raw = null;
      try { raw = JSON.parse(s); } catch (e) { return false; }
      if (!raw || typeof raw !== 'object') return false;
      setProfile(raw);
      return true;
    }

    // ---- the aeroplane's own facts ---------------------------------------
    // flaps notch from def.params.flaps (to/ldg/rate); engines count
    function aircraft(a) {
      const FS = a && a.flaps;
      if (FS) {
        const set = [0, clamp(fin(FS.to, 0), 0, 1), clamp(fin(FS.ldg, 1), 0, 1), 1];
        notches = Array.from(new Set(set.map(x => +x.toFixed(3)))).sort((p, q) => p - q);
        flapRate = fin(FS.rate, 0.15) || 0.15;
        // HOTAS-2: the MID detent - the take-off / approach notch, or the first stage on an aeroplane without one
        const to = +clamp(fin(FS.to, 0), 0, 1).toFixed(3), iT = to > 0 ? notches.indexOf(to) : -1;
        flapMidI = iT > 0 ? iT : Math.min(1, notches.length - 1);
      } else { notches = [0]; flapMidI = 0; }
      flapI = 0; flapOut = 0;
      nEng = Math.max(1, fin(a && a.nEngines, 1) | 0);
      // E3: ABOVE FOUR ENGINES engine 1's lever is the LEFT side's and engine 2's the RIGHT side's - the same keys, the same
      // bindings, a player's own included; 3 and 4 move nothing there. The controls panel reads the names off ACTIONS
      // (engNum: the number each engine is read by, a pair's left one first: 50_model_codec.js engNumbers. Lever 1 is the left engine's)
      engNum = a && Array.isArray(a.engNum) ? a.engNum : null;
      engSides = a && Array.isArray(a.engSides) ? a.engSides : null;
      const SIDE_LABEL = { eng1: 'lever · left engines', eng2: 'lever · right engines', eng3: 'lever · (not on this aeroplane)', eng4: 'lever · (not on this aeroplane)' };
      for (const q of ACTIONS) if (q.ctl === 'eng') { if (q.label0 == null) q.label0 = q.label; q.label = engSides ? SIDE_LABEL[q.id] : q.label0; }
      twLockable = !!(a && a.twLockable);
    }

    // ---- seed: take the aeroplane as it is (the AP→manual handoff) --------
    // G2480: o.air - the aeroplane is flying: the pilot's rudder and aileron are carried as THEIR trims too
    // (bumpless, as the elevator always was: the Cub's climb holds 0.14 of right rudder against the swirl, and a
    // keyboard's pedals centre). On the ground they start centred - a taxi's steering is not a trim - so nothing
    // the autopilot held on the ground stays on the player's pedals; the parking of the toe brakes and the water
    // rudders' handle start where the hand has nothing on them (no brake, THE RULE)
    // WS-162 (the user, 2 Dec: "The initial trim is +60 up by default when taking the manual controls"): ...AND THE ELEVATOR
    // TOO. Taken on the ground (the hand's toggle says o.air false) the autopilot's held-back taxi stick (taxiDe 0.30, 0.35
    // stopped) became the hand's trim - 0.30 of the 0.5 travel, +60 % nose up on the HUD. On the ground the trim starts
    // neutral; in the air it carries the stick as it always did (bumpless); a reset or a tow's release (no o) as before
    function seed(ctl, o) {
      const c = ctl || {};
      trim = o && o.air === false ? 0 : clamp(fin(c.de, 0), -TRIM_MAX, TRIM_MAX);
      const air = !!(o && o.air);
      trimR = air ? clamp(-fin(c.dr, 0), -TRIM_R_MAX, TRIM_R_MAX) : 0;   // (dr > 0 is nose LEFT: the pilot's right is -dr)
      trimA = air ? clamp(fin(c.da, 0), -TRIM_A_MAX, TRIM_A_MAX) : 0;
      wr = null;
      twLock = c.twLock === 0 ? 0 : 1;        // G3800: the hand takes the lock as the aeroplane has it
      gearH = c.gear === 0 ? 0 : 1;          // RETRACT-1: the handle where the aeroplane has it (the AP's or the reset's)
      gearEmgH = c.gearEmg ? 1 : 0;          // WS-496: ...and the emergency knob
      for (const id of ['eng1', 'eng2', 'eng3', 'eng4']) if (S[id]) { const e = engOf(c, id); S[id].owner = null; S[id].kb = clamp(fin(e && e.thr, 1), 0, 1); S[id].seeded = true; }   // HOTAS-FIX-1: the engines back to the main throttle (E2: each lever at the share the aeroplane has)
      skiH = c.ski === 0 || c.ski === 1 ? c.ski : null;   // SKIS: the selector as the aeroplane has it
      dumpH = c.dump ? 1 : 0;                // WATER TANKS: the valve as the aeroplane has it (a reset closes it)
      abH = clamp(fin(c.airbrake, 0), 0, 1); // AIRBRAKES: the handle where the aeroplane has it
      for (const a of ACTIONS) {
        const s = S[a.id];
        // Preserve only controls speaking now, not a stale throttle owner
        // from a previous manual flight while the autopilot changed power.
        const keyHeld = (profile.bindings[a.id] || []).some(b => b.type === 'keys' &&
          [b.pos, b.neg, b.max, b.min].some(code => code && held[code]));
        if (o && o.takeover && a.ctl && (t - s.spokeAt < 0.3 || keyHeld)) continue;
        s.owner = null; s.last = {}; s.live = false; s.spokeAt = -1e9;
        if (a.kind !== 'axis') { s.kb = 0; s.out = 0; continue; }
        if (a.shape === 'latch') {
          const v = a.ctl === 'thr' ? clamp(fin(c.thr, 0), 0, 1)
                  : a.ctl === 'eng' ? clamp(fin((engOf(c, a.id) || {}).thr, 1), 0, 1) : a.lo;
          s.kb = v; s.out = v;
        } else { s.kb = 0; s.out = 0; }
      }
      const f = clamp(fin(c.flap, 0), 0, 1);
      let best = 0;
      for (let i = 0; i < notches.length; i++)
        if (Math.abs(notches[i] - f) < Math.abs(notches[best] - f)) best = i;
      flapI = best; flapOut = f;
      for (const a of ACTIONS) S[a.id].ramp = 0;
    }

    // ---- update: one frame of input time -----------------------------------
    function update(dt, snap) {
      dt = clamp(fin(dt, 1 / 60), 0, 0.25);
      t += dt;
      firedNow = [];
      poll(snap);
      listenTick();
      const R = profile.rates;
      let anyPad = false;
      for (const a of ACTIONS) {
        const s = S[a.id];
        const list = profile.bindings[a.id] || [];
        if (a.kind === 'axis') {
          // keyboard: shaped; gamepad: absolute; THE LAST TO SPEAK OWNS IT —
          // a stick that moved this frame, else a key that is held, else
          // whoever owned it (a still stick holds its reading; a released
          // key centres or latches). A device seen for the first time only
          // records itself: a throttle that idles at +1 must not pull the
          // lever to idle the moment it is plugged in.
          let kbBind = null, padMoved = false, padVal = null, padIntent = 0, padDev = null, padOwn = null, kbTouch = false;
          for (const b of list) {
            if (b.type === 'keys') { kbBind = b; continue; }
            if (b.type !== 'axis') continue;
            const r = rawAxis(b.dev, b.index);
            if (r === null) { delete s.last[b.dev]; if (s.owner === b.dev) s.owner = null; continue; }
            const v = mapBinding(b, r, a);
            const travel = mapBinding({ ...b, expo: 0, gain: 1 }, r, a);
            const prev = s.last[b.dev];
            // Displacement from an anchor, not velocity between frames. Expo
            // must soften the command without delaying deliberate takeover.
            if (prev === undefined) s.last[b.dev] = travel;
            else if (Math.abs(travel - prev) > 0.02) {
              s.last[b.dev] = travel; padMoved = true; padVal = v; padIntent = travel; padDev = b.dev;
            }
            if (s.owner === b.dev) padOwn = v;
          }
          if (kbBind) {
            const pos = !!(kbBind.pos && held[kbBind.pos]), neg = !!(kbBind.neg && held[kbBind.neg]);
            const mx = !!(kbBind.max && held[kbBind.max]), mn = !!(kbBind.min && held[kbBind.min]);
            kbTouch = pos || neg || mx || mn;
            if (a.shape === 'centre') {
              const want = pos === neg ? 0 : (pos ? 1 : -1);
              const rate = want === 0 ? R.release : R.centre;
              s.kb += clamp(want - s.kb, -rate * dt, rate * dt);
            } else if (a.shape === 'latch') {
              if (kbTouch && s.owner !== 'keyboard') s.kb = a.ctl === 'eng' && !s.owner ? (s.seeded ? fin(s.kb, 1) : 1) : fin(s.raw, s.out);   // step from where it is (HOTAS-3: the hand's, uncurved; ENGUNITS E2: an engine's untouched lever from ITS OWN SHARE, all of the main throttle until told otherwise - the lever is a share of it (30_solver thrEffOf), so from the throttle's value 60 % fell to 36)
              if (mx) s.kb = a.hi; else if (mn) s.kb = a.lo;
              else if (pos !== neg) s.kb = clamp(s.kb + (pos ? 1 : -1) * R.latch * (a.hi - a.lo) * dt, a.lo, a.hi);
            }
          }
          s.moved = padMoved;
          if (padMoved || kbTouch) s.spokeAt = t;
          // G3325 (AP-TOGGLE): a hand on the stick, the pedals or the lever takes the aeroplane - a centring axis past 0.12 of
          // its travel (a pad's rest noise is not a hand), a lever moved, a key held; never a view or a trim
          if (a.ctl && (kbTouch || (padMoved && (a.shape !== 'centre' || Math.abs(padIntent) > 0.12)))) flownAt = t;
          if (a.car && (kbTouch || (padMoved && Math.abs(padIntent) > 0.12))) carAt = t;   // (CARS)
          if (padMoved) { s.owner = padDev; s.out = padVal; touchedAt = t; anyPad = true; }
          else if (kbTouch) { if (s.owner !== 'keyboard') releaseAxis(a.id); s.owner = 'keyboard'; s.out = s.kb; touchedAt = t; }
          else if (padOwn !== null) s.out = padOwn;
          else if (kbBind) s.out = s.kb;      // a released key centres; a lever holds
          s.out = clamp(fin(s.out, a.lo), a.lo, a.hi);
          s.raw = s.out; s.out = curveRun(curveFly(a.id), a, s.out);   // HOTAS-3: the action's curve, every source once
          s.live = padMoved || (padOwn !== null && s.owner !== 'keyboard');
        } else {
          // button / step: any digital source pressed; an axis on a button
          // reads as analog (toe brakes); a step fires on the edge
          let digital = false, analog = 0;
          for (const b of list) {
            let on = false;
            if (b.type === 'key') on = !!held[b.code] || (a.kind === 'step' && !!tapped[b.code]);   // (A0-SKIS: the tap's latch)
            else if (b.type === 'button') on = !!rawBtn(b.dev, b.index);
            else if (b.type === 'hat') { const r = rawAxis(b.dev, b.index); on = r !== null && Math.abs(r - b.at) < 0.1; }
            else if (b.type === 'axis') {
              const r = rawAxis(b.dev, b.index);
              if (r !== null) { const v = mapBinding(b, r, { lo: 0, hi: 1, shape: 'latch' }); analog = Math.max(analog, v); }
            }
            // HOTAS-2: A MAINTAINED SWITCH (the Warthog's toggles hold a button down while ON): edges only - ON on the
            // way down, OFF on the way up, nothing while it is held (no repeat, no toggle on every repeat event). Its
            // first sight only records it: a toggle already ON when the stick is plugged in fires nothing
            if (b.sw && a.kind === 'step' && (b.type === 'button' || b.type === 'hat')) {
              const k = b.dev + '|' + b.type + '|' + b.index + '|' + (b.at == null ? '' : b.at), was = s.sw ? s.sw[k] : undefined;
              (s.sw || (s.sw = {}))[k] = on;
              if (was !== undefined && on !== was) {
                const to = on ? (a.sw && a.sw.on) || a.id : (a.sw && a.sw.off) || a.id;
                fireQ.push(to); touchedAt = t;
              }
              continue;
            }
            if (on) digital = true;
          }
          if (a.kind === 'button') {
            // (G2480: the ramp is each button's own - the toe brakes ramp apart from the pair)
            const ramp = a.ramp || { on: 4, off: 6 };
            s.ramp = digital ? Math.min(1, s.ramp + ramp.on * dt) : Math.max(0, s.ramp - ramp.off * dt);
            const out0 = Math.max(s.ramp, analog), out = curveRun(curveFly(a.id), { lo: 0, hi: 1 }, out0);   // HOTAS-3
            s.raw = out0;
            if (digital || analog > 0.05) touchedAt = t;
            if (a.ctl && (digital || analog > 0.05)) flownAt = t;   // G3325: the brakes are flying it too
            if (a.car && (digital || analog > 0.05)) carAt = t;     // (CARS)
            s.out = out;
          } else {
            const was = s.fired;
            s.fired = digital;
            if (digital && !was) { firedNow.push(a.id); s.pressedAt = t; repeatAt[a.id] = t + REPEAT_DELAY; touchedAt = t; }
            else if (digital && a.repeat) {
              while (t + 1e-9 >= repeatAt[a.id]) {
                firedNow.push(a.id);
                // Fine taps; after one second held, repeat at 50 clicks/s.
                const fine = a.id === 'trimUp' || a.id === 'trimDown';
                repeatAt[a.id] += fine && repeatAt[a.id] - s.pressedAt >= 1 - 1e-9 ? 0.02 : a.repeat;
              }
            }
          }
        }
      }
      for (const k in tapped) delete tapped[k];   // (A0-SKIS: each latched tap read once)
      while (fireQ.length) { const id = fireQ.shift(); if (ACTIONS.some(a => a.id === id)) { firedNow.push(id); touchedAt = t; } }
      // the steps this module consumes itself
      for (const id of firedNow) {
        if (id === 'trimUp' || id === 'trimDown') releaseAxis('trimPitch');
        if (id === 'trimRudR' || id === 'trimRudL' || id === 'trimCentre') releaseAxis('trimYaw');
        if (id === 'trimRollR' || id === 'trimRollL' || id === 'trimCentre') releaseAxis('trimRoll');
        if (id === 'trimUp') trim = clamp(trim + TRIM_STEP, -TRIM_MAX, TRIM_MAX);
        else if (id === 'trimDown') trim = clamp(trim - TRIM_STEP, -TRIM_MAX, TRIM_MAX);
        else if (id === 'trimRudR') trimR = clamp(trimR + TRIM_R_STEP, -TRIM_R_MAX, TRIM_R_MAX);
        else if (id === 'trimRudL') trimR = clamp(trimR - TRIM_R_STEP, -TRIM_R_MAX, TRIM_R_MAX);
        else if (id === 'trimRollR') trimA = clamp(trimA + TRIM_A_STEP, -TRIM_A_MAX, TRIM_A_MAX);
        else if (id === 'trimRollL') trimA = clamp(trimA - TRIM_A_STEP, -TRIM_A_MAX, TRIM_A_MAX);
        else if (id === 'trimCentre') { trimR = 0; trimA = 0; }
        else if (id === 'waterRudder') wr = wr === null ? 0 : wr === 0 ? 1 : null;   // AUTO -> UP -> DOWN -> AUTO
        else if (id === 'twLock') twLock = twLock ? 0 : 1;                              // G3800: IN <-> OUT
        else if (id === 'gear') gearH = gearH === 0 ? 1 : 0;                           // RETRACT-1: UP <-> DOWN
        else if (id === 'gearEmg') { gearEmgH = 1; gearH = 1; }                       // WS-496: blown down (the handle follows)
        // SKIS: UP <-> DOWN FROM WHERE THEY ARE ASKED TO BE (A0-SKIS 22 Dec, WS-247's third report): the aeroplane's own selector
        // (app.js skiFrom: ctl.ski when set, else the skis' place) - never this hand's last value alone: under the autopilot the
        // pilot moves the skis itself (it taxis on its wheels, lowers them at the hold), and a press that flipped the stale hand
        // asked for what the skis were already doing - 'I press and nothing happens'. No aeroplane to read: the hand's own flip
        else if (id === 'ski') { let p = null; try { p = skiPosFn ? skiPosFn() : null; } catch (e) {}
          const cur = typeof p === 'number' ? (p > 0.5 ? 1 : 0) : skiH; skiH = cur === 1 ? 0 : 1; }
        else if (id === 'skiDown') skiH = 1;                                          // A0-SKIS: the HOTAS's set steps
        else if (id === 'skiUp') skiH = 0;
        else if (id === 'dump') dumpH = dumpH ? 0 : 1;                                 // WATER TANKS: OPEN <-> CLOSED
        else if (id === 'brkOut') abH = Math.min(1, Math.round((abH + 0.2) * 100) / 100);   // AIRBRAKES: a fifth out
        else if (id === 'brkIn') abH = Math.max(0, Math.round((abH - 0.2) * 100) / 100);    // AIRBRAKES: a fifth in
        else if (id === 'flapDown') flapI = Math.min(notches.length - 1, flapI + 1);
        else if (id === 'flapUp') flapI = Math.max(0, flapI - 1);
        else if (id === 'flapSetUp') flapI = 0;                                       // HOTAS-2: straight to a detent
        else if (id === 'flapSetDown') flapI = notches.length - 1;
        else if (id === 'flapSetMid') flapI = flapMidI;
      }
      // An owned trim wheel tracks every sample; a step releases it until deliberate movement. A flap lever
      // that moved picks the nearest notch (the steps walk on from it)
      if (S.trimPitch.live) trim = clamp(S.trimPitch.out * TRIM_MAX, -TRIM_MAX, TRIM_MAX);
      if (S.trimYaw.live) trimR = clamp(S.trimYaw.out * TRIM_R_MAX, -TRIM_R_MAX, TRIM_R_MAX);
      if (S.trimRoll.live) trimA = clamp(S.trimRoll.out * TRIM_A_MAX, -TRIM_A_MAX, TRIM_A_MAX);
      if (S.flapLever.moved) {
        const v = S.flapLever.out; let best = 0;
        for (let i = 0; i < notches.length; i++) if (Math.abs(notches[i] - v) < Math.abs(notches[best] - v)) best = i;
        flapI = best;
      }
      // flaps travel over seconds (the AP's own rate), never jump
      const ft = notches[flapI] || 0;
      flapOut += clamp(ft - flapOut, -flapRate * dt, flapRate * dt);
      const axes = {};
      for (const a of ACTIONS) if (a.kind === 'axis') axes[a.id] = S[a.id].out;
      return { axes, fired: firedNow.slice(), active: t - touchedAt < ACTIVE_FOR, pads: anyPad };
    }

    // TRAVEL-TRY (WS-899, A0 30 Dec): under ?travel=real (app.js: window.FLYDIY_TRAVEL) full stick / pedal moves a surface its
    // REAL travel, not one radian: the solver turns the strip by tau x ctl (30_solver: ailTau da, elevTau de, rudTau dr), so ctl
    // = the travel in radians is tau x travel. The trims stay in today's units and shift the middle; stick + trim stops at the
    // travel. The hand only: the autopilot writes ctl itself (bit-identical), the rudder assist stops at the same travel
    // (travelLim, its step's last argument). No parameter: today's, to the bit
    // WS-904 (the user 31 Dec: "nothing hard coding on these planes"): THE TRAVEL IS THE AEROPLANE'S OWN - def.params.travel
    // (64_gen_build genControlTravel: measured on its airframe, or its garage rows), handed in by the page as a build loads
    // (setTravel). The elevator has its up and its down apart (the stick's sign picks the stop); the ailerons' two rows reach
    // the solver as their mean (ONE da for both wings, for now). No table: a plane without its travel (a def built before
    // WS-904) is a GARAGE GAP, said once on the console, and flies today's units, never a made-up travel
    // TRAVEL-TRY 3: THE PEDAL ALSO STEERS THE WHEEL (30_solver: the steered wheel at twSteer x dr), so the rudder's real travel
    // would halve every taxi turn (a Cub's 28.6 deg tail wheel to 13). The rudder's stop fades in with the ground speed the
    // page reports (travelSpeed): today's whole ctl below TRAVEL_V0 (a walk: the fin has no air to speak of), the real travel
    // from TRAVEL_V1 (the take-off run, the air). The elevator and the ailerons: the real travel at any speed
    const TRAVEL_V0 = 4, TRAVEL_V1 = 10;
    let travelV = 99, travelOf = null, travelGapSaid = false;
    const travelOk = t => !!t && ['eUp', 'eDn', 'aUp', 'aDn', 'rud'].every(x => Number.isFinite(t[x]) && t[x] > 0);
    function setTravel(t) { travelOf = travelOk(t) ? t : null; travelGapSaid = false; }
    // k: 'de' / 'da' / 'dr'; sgn (elevator only): > 0 the up stop (nose up, de > 0), < 0 the down stop; absent = the larger
    function travelLim(k, sgn) {
      if (typeof window === 'undefined' || window.FLYDIY_TRAVEL !== 'real') return 1;
      const t = travelOf;
      if (!t) {
        if (!travelGapSaid) { travelGapSaid = true; try { console.warn('[travel] GARAGE GAP: this build carries no control travel (def.params.travel) - today\'s units'); } catch (e) {} }
        return 1;
      }
      const d = k === 'de' ? (sgn > 0 ? t.eUp : sgn < 0 ? t.eDn : Math.max(t.eUp, t.eDn))
              : k === 'da' ? 0.5 * (t.aUp + t.aDn) : t.rud;
      const K = Math.min(1, d);
      if (k !== 'dr') return K;
      const f = Math.max(0, Math.min(1, (travelV - TRAVEL_V0) / (TRAVEL_V1 - TRAVEL_V0)));
      return 1 + (K - 1) * f;
    }
    // ---- write: the one door into the aeroplane -----------------------------
    function write(ctl) {
      if (!ctl) return;
      const kU = travelLim('de', 1), kD = travelLim('de', -1), kA = travelLim('da'), kR = travelLim('dr');
      const pIn = fin(S.pitch.out, 0);                                   // (WS-904: the up and the down stop apart; 1 and 1 off)
      ctl.de = clamp(pIn * (pIn >= 0 ? kU : kD) + trim, -kD, kU);        // (HOTAS-3: the action's curve is on the value)
      ctl.da = clamp(fin(S.roll.out, 0) * kA + trimA, -kA, kA);
      ctl.dr = clamp((fin(S.yaw.out, 0) * kR + trimR) * BY_ID.yaw.scale, -kR, kR);
      ctl.thr = clamp(fin(S.throttle.out, 0), 0, 1);
      // G2480: THE BRAKES, PER MAIN. The pair's brake on both (with the brake-steer option the pedal takes the
      // outside main off: full right pedal leaves the right main alone), each toe brake on its own main, the parking
      // brake under all of them; then the solver's pair: brake = (L + R) / 2, brakeD = (L - R) / 2 (30_solver: a
      // main's brake is clamp(brake + side x brakeD, 0, 1), side +1 the LEFT main) - exact on each main, and brakeD
      // 0 whenever the mains agree, which is the symmetric brake to the bit
      const sym = clamp(fin(S.brake.out, 0), 0, 1), y = clamp(fin(S.yaw.out, 0), -1, 1);
      let bL = sym, bR = sym;
      if (profile.opts && profile.opts.brakeSteer) { bL = sym * (1 - Math.max(0, y)); bR = sym * (1 - Math.max(0, -y)); }
      bL = Math.max(bL, clamp(fin(S.brakeL.out, 0), 0, 1));
      bR = Math.max(bR, clamp(fin(S.brakeR.out, 0), 0, 1));
      if (parkFn) { let pk = false; try { pk = !!parkFn(); } catch (e) {} if (pk) { bL = 1; bR = 1; } }
      ctl.brake = bL === bR ? bL : (bL + bR) / 2;
      ctl.brakeD = bL === bR ? 0 : (bL - bR) / 2;
      ctl.wr = wr;
      ctl.twLock = twLock;                             // G3800: the tailwheel lock (read by a lockable wheel only)
      if ('gear' in ctl) ctl.gear = gearH;   // RETRACT-1: a fixed build's ctl has no gear key, and gets none
      if ('gear' in ctl && (gearEmgH || 'gearEmg' in ctl)) ctl.gearEmg = gearEmgH;   // WS-496: the emergency knob (written once pulled)
      if ('ski' in ctl && skiH !== null) ctl.ski = skiH;   // SKIS: a ski build's only; unset leaves the surface's rule
      if ('dump' in ctl) ctl.dump = dumpH;   // WATER TANKS: a build without water has no dump key, and gets none
      if ('airbrake' in ctl) ctl.airbrake = abH;   // AIRBRAKES: a build without brakes has no handle, and gets none
      ctl.flap = clamp(fin(flapOut, 0), 0, 1);
      // (the levers' record is made by the page as a lever is touched: app.js, engTouched below)
      if (Array.isArray(ctl.eng))
        for (let i = 0; i < ctl.eng.length; i++) {
          const id = engLeverOf(i);
          if (!id) continue;                              // E3: a centre engine among side levers, or no lever of its own
          const list = profile.bindings[id] || [];
          if (!list.length || !ctl.eng[i]) continue;      // inert unless bound
          if (!S[id].owner) continue;                     // HOTAS-FIX-1: ...and until a hand touches it (the main throttle has it)
          ctl.eng[i].thr = clamp(fin(S[id].out, 1), 0, 1);
        }
    }

    // ---- readers ------------------------------------------------------------
    const devices = () => {
      const out = [{ key: 'keyboard', label: 'keyboard', kind: 'keyboard' }];
      for (let i = 0; i < padsNow.length; i++) {
        const p = padsNow[i], k = keysNow[i];
        if (!p || !k) continue;
        out.push({ key: k, label: String(p.id).replace(/\s*\(.*$/, '') + (k.endsWith('#0') ? '' : ' ' + k.slice(k.lastIndexOf('#'))),
                   id: p.id, kind: 'gamepad', axes: (p.axes || []).length, buttons: (p.buttons || []).length });
      }
      return out;
    };
    const state = () => {
      const act = {};
      for (const a of ACTIONS) act[a.id] = { value: S[a.id].out, owner: S[a.id].owner, fired: S[a.id].fired };
      return { actions: act, raw: rawNow, trim, trimR, trimA, wr, twLock, twLockable, opts: Object.assign({}, profile.opts), flapI, flapOut, notches, held: Object.keys(held),
               listening: listening ? { id: listening.id, want: listening.want, slot: listening.slot } : null,
               t };
    };
    const bound = id => (profile.bindings[id] || []).slice();
    // E3: the lever action of engine i (0 the first): its own up to the fourth; its side's above four; null = the main throttle's
    function engLeverOf(i) { return engSides ? (engSides[i] < 0 ? 'eng1' : engSides[i] > 0 ? 'eng2' : null) : numOf(i) < 4 ? 'eng' + (numOf(i) + 1) : null; }
    function numOf(i) { return engNum && engNum[i] != null ? engNum[i] : i; }
    // ...and the engine's record a lever action starts from (a side's lever: its first engine)
    function engOf(c, id) { if (!c || !Array.isArray(c.eng)) return null; for (let i = 0; i < c.eng.length; i++) if (engLeverOf(i) === id) return c.eng[i]; return null; }
    // a side's lever let go: one of its engines was moved by itself (the levers on the screen, the engines menu)
    function engRelease(id) { if (S[id]) { S[id].owner = null; S[id].seeded = true; } }
    function engTouched() {
      for (let i = 0; i < nEng; i++) { const id = engLeverOf(i); if (id && S[id] && S[id].owner && (profile.bindings[id] || []).length) return true; }
      return false;
    }
    const isBound = id => !!(profile.bindings[id] && profile.bindings[id].length);
    // ENGUNITS E2: a lever's WRITER. The default keys are no controller (the menu's sliders were grey for everybody);
    // and a hand on any engine's lever, so the page gives the aeroplane its levers (ctl.eng is null until then)
    const onDevice = id => (profile.bindings[id] || []).some(b => b.type !== 'keys' && b.type !== 'key');
    // WS-291: rudder pedals found - the yaw bound to an axis of a device named as pedals (RA_PEDALS)
    const pedalsFound = () => { const dv = devices(); return (profile.bindings.yaw || []).some(b => b.type === 'axis' && dv.some(d => d.key === b.dev && RA_PEDALS.test(String(d.id || '')))); };

    return {
      ACTIONS, PREF, VERSION,
      press, releaseAll, update, write, seed, aircraft,
      listen, cancelListen, listening: () => listening ? listening.id : null,
      unbind, setBinding, bound, isBound, onDevice, engTouched, engLeverOf, engRelease, sideLevers: () => !!engSides, profile: () => JSON.parse(JSON.stringify(profile)),
      setProfile, resetDefaults, hotasPreset, exportJSON, importJSON,
      devices, state, active: () => t - touchedAt < ACTIVE_FOR,
      flown: () => t - flownAt < 0.3,   // G3325: a flight control moved in the last 0.3 s (the takeover)
      // CARS: the hands on the car, from the car's own actions: acc 0..1, brk 0..1, steer -1..1, take (one of them moved in the last
      // 0.3 s). Until a device (not the keyboard) is bound to the car's tab, the plane's stick, pedals and lever while a device holds
      // them (S.live) drive it as before the tab - never the plane's keys
      car: () => {
        const v = id => (S[id] ? fin(S[id].out, 0) : 0), ped = v('carPedal');
        let acc = Math.max(v('carGo'), ped), brk = Math.max(v('carBrake'), -ped), steer = v('carSteer'), take = t - carAt < 0.3;
        const pad = ['carGo', 'carBrake', 'carSteer', 'carPedal'].some(id => (profile.bindings[id] || []).some(b => b.dev !== 'keyboard'));
        if (!pad) {
          const L = id => (S[id] && S[id].live ? fin(S[id].out, 0) : null), p = L('pitch'), r = L('roll'), y = L('yaw'), th = L('throttle');
          if (p !== null) { acc = Math.max(acc, -p); brk = Math.max(brk, p); }
          if (th !== null) acc = Math.max(acc, th);
          if (r !== null || y !== null) steer += (r || 0) + (y || 0);
          if ((p !== null || r !== null || y !== null || th !== null) && t - flownAt < 0.3) take = true;
        }
        return { acc: clamp(acc, 0, 1), brk: clamp(brk, 0, 1), steer: clamp(steer, -1, 1), take };
      },
      trim: () => trim, setTrim: v => { releaseAxis('trimPitch'); trim = clamp(fin(v, 0), -TRIM_MAX, TRIM_MAX); },
      // G2480: the rudder's and the aileron's trims (+ = right), the water rudders' handle, the options, the park
      trims: () => ({ e: trim, r: trimR, a: trimA }),
      setTrims: o => { if (!o) return; if (o.e != null) { releaseAxis('trimPitch'); trim = clamp(fin(o.e, 0), -TRIM_MAX, TRIM_MAX); }
                       if (o.r != null) { releaseAxis('trimYaw'); trimR = clamp(fin(o.r, 0), -TRIM_R_MAX, TRIM_R_MAX); }
                       if (o.a != null) { releaseAxis('trimRoll'); trimA = clamp(fin(o.a, 0), -TRIM_A_MAX, TRIM_A_MAX); } },
      waterRudder: () => wr,
      twLock: () => twLock, setTwLock: v => { twLock = v ? 1 : 0; },   // G3800 (the hand-off seeds it from the aeroplane's)
      gear: () => gearH,                     // RETRACT-1: the gear handle (1 down, 0 up)
      gearEmg: () => gearEmgH,               // WS-496: the emergency extension (1 pulled)
      ski: () => skiH, skiFrom: f => { skiPosFn = typeof f === 'function' ? f : null; },   // SKIS: the selector, the skis' place
      dump: () => dumpH,                     // WATER TANKS: the dump valve (1 open)
      airbrake: () => abH,                   // AIRBRAKES: the blue handle (0 in .. 1 out)
      // WS-493: the cockpit's own hand on the blue handle (cockpit.js 'airbrake' pick: a click a fifth further, the drag)
      setAirbrake: v => { abH = clamp(Math.round(fin(v, abH) * 100) / 100, 0, 1); touchedAt = t; },
      opt: k => profile.opts ? profile.opts[k] : undefined,
      // WS-291: the pedal alone in ctl units (dr > 0 nose left; no trim), and the assist's level ('auto' resolved)
      pedal: () => clamp(fin(S.yaw.out, 0) * BY_ID.yaw.scale, -1, 1),
      travelLim,
      setTravel,                                       // WS-904: the page hands in def.params.travel as a build loads
      travelSpeed: v => { travelV = Number.isFinite(v) ? v : 99; },
      pedalsFound,
      rudderAssist: () => { const v = profile.opts && profile.opts.rudderAssist; return RA_LEVELS.includes(v) ? v : (pedalsFound() ? 'off' : 'dir'); },
      rudderStrength: () => { const v = profile.opts ? +profile.opts.rudderStrength : 50; return Math.max(10, Math.min(100, Math.round((Number.isFinite(v) ? v : 50) / 10) * 10)); },
      // HOTAS-2: an action's value (a held button's ramp, an axis' out) - no allocation, read every frame by the head;
      // liveAx: an axis's value while a device owns it (it moved, or it holds it), else null (the dimmers' axes)
      val: id => (S[id] ? fin(S[id].out, 0) : 0),
      // HOTAS-3: the curves (the editor's), the uncurved hand (the editor's live dot), the switches' sync
      curve: id => curveOf(id), curveDefault: id => curveDefault(id), setCurve, resetCurve,
      curveRun: (id, x) => (BY_ID[id] ? curveRun(curveFly(id), BY_ID[id].kind === 'axis' ? BY_ID[id] : { lo: 0, hi: 1 }, x) : x),
      rawVal: id => (S[id] ? fin(S[id].raw, fin(S[id].out, 0)) : 0),
      syncSwitches,
      // (the app asks at a flight's start and a takeover; the frame loop runs it once the flight is live - its fired ends
      // reach the cockpit only then)
      syncSwitchesLater: () => { syncWant = true; },
      syncSwitchesDue: o => { if (!syncWant) return 0; syncWant = false; return syncSwitches(o); },
      liveAx: id => (S[id] && S[id].live ? fin(S[id].out, 0) : null),
      setOpt: (k, v) => { if (!(k in OPTS) || typeof v !== typeof OPTS[k]) return false; profile.opts[k] = v; save(); return true; },
      parkFrom: f => { parkFn = typeof f === 'function' ? f : null; },
      // G364: the cockpit's own hand on a lever (the throttle dragged in the
      // 3D cockpit): the axis takes the value and the mouse owns it until a
      // device or a key speaks — a latch, like a key's own step
      axis: id => S[id] ? S[id].out : 0,
      setAxis: (id, v) => { const a = BY_ID[id], s = S[id]; if (!a || !s || a.kind !== 'axis') return;
                            releaseAxis(id); s.kb = s.out = clamp(fin(v, a.lo), a.lo, a.hi); s.owner = 'mouse'; touchedAt = t; },
      fire: id => { fireQ.push(String(id)); },       // G318
      onChange: f => { onChange = typeof f === 'function' ? f : null; },
      keyLabel,
    };
  }

  const API = { ACTIONS, DEFAULTS, PREF, VERSION, RATES, OPTS,
                TRIM: { e: TRIM_MAX, r: TRIM_R_MAX, a: TRIM_A_MAX },
                mapBinding, inferBinding, normalise, deviceKeys, keyLabel, make };
  if (typeof window !== 'undefined') window.FLYDIY_INPUT_API = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})();
