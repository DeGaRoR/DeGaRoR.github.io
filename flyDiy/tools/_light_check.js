#!/usr/bin/env node
// _light_check.js — GATE LIGHT.
//
// WHY THIS GATE EXISTS. "The aeroplane is lit from below" has been reported
// THREE times, and closed three times by finding one culprit:
//
//   G62.7  "still something is lighting up the airplane"   -> the stove: a
//          THREE.Light nobody held a reference to. 52% of the night frame,
//          0.6 m off the floor.
//   G65    "when I turn everything off, I still have the bottom light"
//          -> lamp_desk: an emissive MATERIAL. Not a Light at all, so no
//          switch could see it.
//   this   "the plane is lit from the bottom ... the yellow one"
//          -> the aeroplane's own wing, filling the lower hemisphere of the
//          room's reflection probe. Not an object in any list; an ENVIRONMENT.
//
// Three reports, three different KINDS of source, three one-off fixes. Every
// one of those verdicts was measured by hand in a live page and written into
// HANDOVER, and not one of them could be re-run. That is why it kept coming
// back: the fix each time covered the kind that had just been found.
//
// So this gate does not check that the lighting looks right. It checks the
// things that let a source hide:
//   1. THE CONTRACT — one place decides exposure, the light model and the
//      ground-bounce term, and the rooms apply it.
//   2. THE CENSUS — the scene-graph audit can see all three kinds, and says
//      so when something emitting is not claimed by a switch.
//   3. THE SWITCHBOARD — every declared source has an action that mutes it,
//      and "all off" is one operation rather than seven.
//   4. THE FIXES THEMSELVES, as source assertions: the specific lines whose
//      removal reproduces a bug this project has already paid for.
//
// What it does NOT do is measure pixels: that needs a GPU and a browser, and
// there is none in the battery. The measurement lives in tools/_light_probe.js
// and is run against a served page (see the FOOT of this file for the recipe).
// This gate guards the structure that measurement depends on.
'use strict';
const fs = require('fs');
const path = require('path');

const V = path.join(__dirname, '..', 'src', 'viewer');
const read = f => fs.readFileSync(path.join(V, f), 'utf8').replace(/\r/g, '');
// CRLF FIRST, ALWAYS. GATE SKINMAT failed on its own documentation once
// because the files are CRLF and JS's `.` does not match `\r`; one of the
// files this gate reads currently has DOUBLED carriage returns. Normalise
// before matching anything, or a passing rule silently stops matching.

const fail = [];
const check = (ok, label) => { if (!ok) fail.push(label); return ok; };

// ---------------------------------------------------------------- 1. contract
const rigSrc = read('light_rig.js');
const RIG = require(path.join(V, 'light_rig.js'));

check(typeof RIG.applyRig === 'function', 'LIGHT_RIG.applyRig missing');
check(typeof RIG.board === 'function', 'LIGHT_RIG.board missing');
check(typeof RIG.census === 'function', 'LIGHT_RIG.census missing');
check(typeof RIG.groundBounce === 'function', 'LIGHT_RIG.groundBounce missing');
// THE BOUND MOVED, AND WHO MOVED IT (2026-08-31). This read `< 1`, and its
// message said why: 1 is the unoccluded half-dome of lit floor, which is the
// belly-glow the G94 occlusion term was written to remove. The user overruled
// it on the look and set the default to 1, so the check follows — `<= 1`,
// which still catches the two things it was really guarding: a negative or
// absent term, and a term above unity, which would be a floor returning more
// light than falls on it. The physics argument stays in light_rig.js.
check(RIG.groundBounce() > 0 && RIG.groundBounce() <= 1,
      `ground bounce ${RIG.groundBounce()} is not a fraction — it is the ` +
      'share of the lit floor an aeroplane standing on it can see, so 0 < b <= 1');

// ---------------------------------------------------------------- 2. census
// A SYNTHETIC SCENE with one of each kind, two of them unclaimed. The census
// has to find all three: this is the assertion that would have failed before
// G62.7 (a Light), before G65 (an emissive material), and before this chantier
// (an unlit MeshBasicMaterial, the kind nothing could ever dim).
{
  const mk = (o) => Object.assign({ visible: true, parent: null, children: [] }, o);
  const light = mk({ isLight: true, type: 'PointLight', position: { y: 0.6 }, intensity: 14 });
  const emisMat = { emissive: { r: 1, g: 0.9, b: 0.6 }, emissiveIntensity: 1, name: 'lamp_desk' };
  const emisMesh = mk({ isMesh: true, material: emisMat });
  const unlitMat = { isMeshBasicMaterial: true, name: 'skyBackdrop' };
  const unlitMesh = mk({ isMesh: true, material: unlitMat });
  const exemptMat = { isMeshBasicMaterial: true, name: 'view',
                      userData: { lightExempt: 'the view outside' } };
  const exemptMesh = mk({ isMesh: true, material: exemptMat });
  const all = [light, emisMesh, unlitMesh, exemptMesh];
  const scene = mk({ traverse(f) { f(this); all.forEach(f); } });

  const none = RIG.census(scene, new Set());
  check(none.lights.length === 1, 'census missed the THREE.Light (the G62.7 kind)');
  check(none.emissive.length === 1, 'census missed the emissive material (the G65 kind)');
  check(none.unlit.length === 1, 'census missed the unlit MeshBasicMaterial');
  check(none.unclaimed.length === 3,
        `census flagged ${none.unclaimed.length} unclaimed, want 3`);
  check(!none.unclaimed.some(u => u.name === 'view'),
        'census flagged an explicitly exempt source — the exemption is how the ' +
        'sky through the glazing stays honest instead of being fudged');

  const claimed = RIG.census(scene, new Set([light, emisMat, unlitMat]));
  check(claimed.unclaimed.length === 0,
        'census flagged a source that IS claimed by a switch');
}

// ---------------------------------------------------------------- 3. switchboard
{
  const hits = [];
  const b = RIG.board('test')
    .declare('a', 'A', 'light', () => hits.push('a'))
    .declare('b', 'B', 'emissive', () => hits.push('b'))
    .declare('c', 'C', 'unlit', () => hits.push('c'));
  check(b.list().length === 3, 'board lost a declared source');
  check(b.on('a') === true, 'a source is muted before anything muted it');

  b.allOff(); hits.length = 0; b.apply();
  check(hits.length === 3, `allOff+apply fired ${hits.length} mutes, want 3 — ` +
        'a switch with no action is a switch that does nothing');

  b.allOn(); hits.length = 0; b.apply();
  check(hits.length === 0, 'allOn still fired a mute');

  b.only('b'); hits.length = 0; b.apply();
  check(hits.join(',') === 'a,c', `only('b') muted [${hits}] — want a,c`);

  check(b.set('nope', false) === null, 'board accepted an undeclared key');
}

// ---------------------------------------------------------------- 4. the fixes
// Each of these is a line whose removal reproduces a bug that has already cost
// this project a session. They are read out of the source, never copied.
const app = read('app.js');
const world = read('render_world.js');
const shed = read('hangar.js');

// 4a. THE SUBJECT IS NOT IN ITS OWN PROBE. This is the bug that named the
// chantier. G62.3 excluded `craft`; the aeroplane you actually see in the
// garage is the EDITOR'S CAGE on its own mount, which no exclusion covered, so
// a lit 10 m wing one metre under the cube camera became the room's ambient
// and lit its own underside. Measured at NIGHT: belly 287% of the wing's own
// top surface with the cage in the probe, 3.4% with it out.
{
  const bake = app.slice(app.indexOf('function bakeHangarEnv'),
                         app.indexOf('function setEnvSource'));
  check(bake.length > 200, 'could not find bakeHangarEnv to check');
  const sub = /const\s+subjects\s*=\s*\[([^\]]*)\]/.exec(bake);
  check(!!sub, 'bakeHangarEnv no longer declares a `subjects` list — the room ' +
               'probe is bakeable with the aeroplane standing in it again');
  if (sub) {
    for (const name of ['craft', 'edSit', 'refSit'])
      check(sub[1].includes(name),
            `bakeHangarEnv excludes ${sub[1].trim()} — \`${name}\` is not among ` +
            'them, so that subject lights itself through the environment');
    check(/subjects\.forEach\([^)]*visible\s*=\s*false/.test(bake) ||
          /subjects\.forEach\(o\s*=>\s*\{[^}]*visible\s*=\s*false/.test(bake),
          'the subjects list is declared but never hidden for the bake');
  }
  // G439: the probe is 3.2 m in the club (the eave this gate measured under)
  // and 0.45 x the eave in a lower shed - the field shed's fixed 3.2 m stood
  // inside its middle pendant lamp. The club's number must stay 3.2 exactly.
  check(/const probeY = \(hangar\.dims && hangar\.dims\.EAVE < 7\) \? Math\.min\(3\.2, 0\.45 \* hangar\.dims\.EAVE\) : 3\.2;/.test(bake) &&
        /cam\.position\.set\(0,\s*probeY,\s*0\)/.test(bake),
        'the probe moved: re-measure the belly before trusting this gate');
}

// 4b. THE PROBE IS RE-BAKED WHEN A SWITCH MOVES. The environment is a
// photograph of the room taken under whatever lights were on at the time.
// Without this, muting the lamps leaves their light in the picture — the room
// stays lit by a lamp that is visibly off. It produced a FALSE ABLATION
// reading during this chantier before it was found.
// Sliced, not span-matched: the explanation this line needed is longer than
// any sane regex window, and a rule that silently stops matching when someone
// writes a comment is worse than no rule.
const setLightBody = (src) => {
  const i = src.indexOf('setLight: (k, on)');
  return i < 0 ? '' : src.slice(i, src.indexOf('\n    },', i));
};
check(/bakeHangarEnv\(\)/.test(setLightBody(app)),
      'GARAGE_ENV.setLight no longer re-bakes the probe — a muted source stays ' +
      'baked into the environment and the switch is a lie');

// 4c. THE AEROPLANE DOES NOT FLY OUT REFLECTING THE SHED. Every mood scales
// the room's environment for its probe (AFTERNOON runs x2.2) and nothing
// used to put it back. Measured after rolling out: 2.20 against an authored
// 1.0, pointed at a completely different environment. That is "washed out".
// SINCE W0.5a (r186) THE NUMBER IS THE SCENE'S: scene.environmentIntensity
// overrides envMapIntensity on every material without its own envMap, so the
// aeroSetEnv(WORLD_ENV) that stood at the door reached nothing for a week
// (found by the post-FX study, 2026-09-21). The door writes the scene's number.
{
  // G680: the door's body is rollOutStand now (rollOut decides the screen; the sync can run under it first)
  const rollAt = app.indexOf('function rollOutStand') >= 0 ? app.indexOf('function rollOutStand') : app.indexOf('function rollOut');
  // (to the function's end, not a fixed 3400 chars: the write sat 121 chars from that edge and G1005's crumb note pushed it out)
  const rollEnd = app.indexOf('\n  function ', rollAt + 10), roll = app.slice(rollAt, rollEnd > rollAt ? rollEnd : rollAt + 3400);
  check(/scene\.environmentIntensity\s*=\s*WORLD_ENV/.test(roll),
        'rollOut no longer writes the world scene\'s environmentIntensity (WORLD_ENV) at the door');
  const we = /const\s+WORLD_ENV\s*=\s*([\d.]+)/.exec(app);
  check(!!we && +we[1] > 0 && +we[1] <= 1,
        'WORLD_ENV is missing or not a fraction — the world counts the sky ' +
        'twice for Standard materials (hemisphere AND probe), so it is not 1');
}

// 4e. THE SHED'S LEVEL IS WRITTEN TO ITS SCENE, AND THE MUTE ZEROES IT. The
// per-material loops in setMood reach only the outdoor list (own envMap);
// everything else in the room reads the scene's number, so setMood must end
// by writing it - from the mood's factor, or 0 under the env mute.
{
  const sm = shed.slice(shed.indexOf('setMood = '), shed.indexOf('setMood = ') + 9000);
  // (G2318 WORKS-COZY) a layout may hold a floor under the mood's env (LAYIT.envFloor): Math.max(m.env, floor) / 0.55
  check(/environmentIntensity\s*=\s*muted\.env\s*\?\s*0\s*:\s*(?:m\.env|Math\.max\(\s*m\.env\s*,[^;]*?\))\s*\/\s*0\.55/.test(sm),
        'hangar.js setMood no longer writes the scene\'s environmentIntensity (mood factor, 0 under the mute)');
}
// 4e2. THE FLOOR'S LIFT (FLOOR-LIFT, 16 Dec) REACHES THE FLOOR: its number counts only while the slab carries the room's CURRENT probe.
// So: one number on both slabs; every place that writes the garage scene's environment hands it over; the probe is shot without it
// (else the lift lights the room, and itself, again at every bake); the mute zeroes it (setMood's list, applyMutes' loop).
{
  const app = read('app.js'), writes = app.split('\n').filter(l => /^[^/]*hangarScene\.environment\s*=[^=]/.test(l));
  check((shed.match(/envMapIntensity: FLOOR_ENV/g) || []).length === 2 && /const FLOOR_ENV = [1-6](?:\.\d+)?;/.test(shed), 'hangar.js: the floor slab lost its own light number (FLOOR_ENV on both slabs, 1 to 6)');
  check(writes.length > 0 && writes.every(l => /floorEnv\(/.test(l)), 'app.js writes hangarScene.environment without handing it to the floor (hangar.floorEnv): the floor keeps a disposed probe');
  check(/floorWas = hangar\.floorEnv \? hangar\.floorEnv\(null\)[\s\S]{0,1600}?finally \{[^}]*hangar\.floorEnv\(floorWas\)/.test(app), 'app.js shoots the room\'s probe with the floor\'s lift on: the lift would light the room');
  check(/M\.floor\.envMapIntensity = FLOOR_ENV \* Math\.max\(m\.env,/.test(shed), 'hangar.js setMood no longer scales the floor with the hour');
}
// 4f. NO CALL THAT CANNOT REACH A SCENE-LIT MATERIAL. aeroSetEnv, propSetEnv
// and CAGE_ENERGY.setEnv scale materials without an envMap of their own,
// which r186 ignores: a call to them from the shed's mood is a false fact.
check(!/aeroSetEnv\(|propSetEnv\(|CAGE_ENERGY\.setEnv\(/.test(shed.replace(/^\s*\/\/.*$/gm, '')),
      'hangar.js still calls aeroSetEnv / propSetEnv / CAGE_ENERGY.setEnv - inert under r186, the room\'s level is scene.environmentIntensity');

// 4d. THE WORLD'S RIG IS DECLARED ONCE. render_world used to build the same
// hemi+sun pair twice: once for the world, once for the tree-impostor bake,
// which froze it into an atlas drawn as an UNLIT MeshBasicMaterial - edit one
// and the far forest stayed lit for a world that no longer existed. Since
// W0c.8 the bake is a G-BUFFER (albedo + world normal, no light in it) and the
// impostor is drawn as a MeshStandardMaterial under the world's own lights;
// the check is that this is still so (one HemisphereLight, in the factory,
// and no lit bake anywhere).
{
  const hemis = world.match(/new THREE\.HemisphereLight\(/g) || [];
  check(hemis.length === 1,
        `render_world constructs ${hemis.length} HemisphereLights — there must ` +
        'be exactly one, inside the shared factory, or the impostor bake and ' +
        'the world it stands in will drift apart');
  check(/const RIG = \{[^}]*sun:/.test(world), 'the world RIG object is gone');
  // G462: THE SWITCHBOARD RE-RUNS THE DAY. applyWorldLights re-asserted the alps row's daytime sun and
  // hemisphere (RIG.sun x LIGHT_UNIT) before the mutes; under the physical sky those are the day's, so a
  // world-light pill pressed at night set a noon sun until the sun moved 0.02 deg (the ground flooded
  // yellow). The day is applied again (dayVer reset, dayApply) before worldSwitch.apply().
  check(/function applyWorldLights\(\) \{[\s\S]*?if \(world\.day && !rigCur\.manual\) \{ dayVer = -1; dayEl = NaN; dayAz = NaN; dayApply\(\); \}\r?\n\s*worldSwitch\.apply\(\);/.test(world),
        'applyWorldLights no longer re-runs the day before the mutes (a world-light pill at night floods the ground)');
  const uses = world.match(/RIG\.sun/g) || [];
  check(uses.length >= 2,
        `RIG.sun is read ${uses.length} time(s) — the impostor bake is supposed ` +
        'to read the same value the world does, not a copy of it');
  // W0c.8: the bake is unlit and the draw is lit - a second hemiLight() call
  // would mean a lit bake has come back
  check((world.match(/hemiLight\(\)/g) || []).length === 1,
        'the world calls hemiLight() other than once - a lit impostor bake is back?');
  check(/THE IMPOSTOR IS A G-BUFFER/.test(world) && /function impostorMat\([\s\S]*?new THREE\.MeshStandardMaterial\(/.test(world),
        'the impostor is no longer a G-buffer drawn as a MeshStandardMaterial under the world\'s lights');
}

// 4e. EVERY AMBIENT-FROM-BELOW IS OCCLUDED. The world stacked TWO independent
// uplights on the aeroplane's belly — the hemisphere's groundColor and the
// environment's solid ground cap — and neither knew about the other. Measured
// on the wing in flight, the belly came back RGB (14, 60, 34): green, from a
// light that is a flat colour and never moves.
check(/groundColor\.multiplyScalar\(gb\)/.test(world),
      'the world hemisphere\'s ground term is no longer occluded');
check(/\.multiplyScalar\(gb\)\.multiplyScalar\(capK\)/.test(world),
      'the world environment\'s ground cap (the one-shot fallback bake) is no longer occluded');
check(/multiplyScalar\(gb\)\.multiplyScalar\(groundIrradiance\(day\)\)/.test(read('atmo.js')),
      'the probe\'s cap is no longer occluded by the ground bounce');
check(/LIGHT_RIG\.groundBounce\(\)/.test(world) &&
      /LIGHT_RIG\.groundBounce\(\)/.test(app),
      'a room is deciding its own ground bounce instead of applying the rig\'s');

// 4e.2 THE CAP IS THE GROUND UNDER THE CRAFT (2026-09-22, the user: "the plane is
// receiving some green tint from the bottom, and I don't see where it should come
// from" - parked on concrete). The probe's lower hemisphere was ONE upland green for
// ever, wherever the aeroplane stood; it is the albedo of the SURFACE classes the
// belly actually sees now, eased, and the probe re-bakes when it has moved. GRASS
// must stay the colour every belly was judged against (0x6d7a45, linear .153/.194/.060).
{
  const atmo = read('atmo.js');
  const g = /GRASS: [[]([0-9.]+), ([0-9.]+), ([0-9.]+)]/.exec(world);
  check(!!g, 'the world no longer declares a GROUND_ALBEDO table');
  if (g) check(Math.abs(+g[1] - 0.153) < 0.002 && Math.abs(+g[2] - 0.194) < 0.002 && Math.abs(+g[3] - 0.060) < 0.002,
        'GROUND_ALBEDO.GRASS moved off the cap the bellies were judged with (0x6d7a45 = .153/.194/.060): ' + g.slice(1, 4).join('/'));
  const tbl = /const GROUND_ALBEDO = [{]([^]*?)[}];/.exec(world);
  check(!!tbl, 'GROUND_ALBEDO is no longer one table');
  if (tbl) for (const k of ['GRASS', 'FOREST_FLOOR', 'ROCK', 'SCREE', 'WATER', 'PAVED', 'GRAVEL', 'SAND'])
    check(new RegExp(k + ':').test(tbl[1]), 'GROUND_ALBEDO has no ' + k + ' - a SURFACE class with no albedo falls back to grass');
  check(/cap: capOf, gb,/.test(world) && /const capOf = [(][)] => GU[.]pin [|][|] GU[.]alb;/.test(world),
        'the world probe no longer takes the ground under the craft as its cap');
  check(/groundUnderPin: a =>/.test(world), 'the cap can no longer be pinned - the one-boot A/B (tools/light_shot.js --step) is gone');
  check(/groundUnderUpdate[(]cg[)];/.test(world), 'the ground under the craft is no longer sampled each frame');
  check(/if [(]!o[.]cap[)] return cap0;/.test(atmo) && /o[.]cap && capMoved[(][)]/.test(atmo),
        'atmo.makeProbe no longer reads a live cap, or no longer re-bakes when the cap has moved');
  check(/capHex: 0x3f3c38/.test(world), "the cabin's own neutral probe (G436.6) is gone");
}

// 4e.3 THE HEMISPHERE'S GROUND HALF IS THE WORLD'S ALBEDO (2026-09-22, the user: "now do the
// hemisphere ground from the world's mean albedo"). It was a hex per rig row - the last authored
// colour in the rig, fixed against the sky at every hour. It is derived now from the world's own
// mean albedo x what falls on the ground, and the derivation is ONE function because both the
// day's pass and a MANUAL row must agree. The world's mean albedo is likewise measured ONCE, in
// the pass that already walks the imagery for the splat's normalisation (G485).
{
  const sky = read('sky_light.js'), splat = read('splat_ground.js'), panel = read('dev_panel.js');
  check(/function groundHalf[(]key, hemi, dirY, alb, gb, gain[)]/.test(sky),
        'sky_light no longer owns ONE groundHalf - the derivation has been copied somewhere');
  check((sky.match(/hemi[.]groundColor[.]setRGB[(]/g) || []).length === 1,
        'the ground term is written from more than one place in sky_light');
  check(/kc[.]r [*] kI [+] sc[.]r [*] hI/.test(sky) && /key[.]intensity [*] Math[.]max[(]0, dirY[)]/.test(sky),
        'the ground half is no longer albedo x (key x cos + sky) - the physics has been rewritten');
  check(/groundHalf, calibrate/.test(sky), 'SKY_LIGHT no longer publishes groundHalf (rigApply needs it)');
  check(/SKY_LIGHT[.]groundHalf[(]sun, hemi, SUN[.]y, alb, gb, R[.]gndGain[)]/.test(world),
        'the MANUAL rig path no longer derives the ground half - a row with the sun by hand would keep the hex');
  check(/if [(][!]done[)] hemi[.]groundColor[.]setHex[(]R[.]hemiGnd[)][.]multiplyScalar[(]gb[)];/.test(world) &&
        /else if [(]hemi[.]groundColor && hemi[.]groundColor[.]setHex && o[.]hemiGnd != null[)]/.test(sky),
        'the row hex is no longer the fallback when the world has no albedo (the bench stubs need it)');
  check(/gndAlb: rigCur[.]gndDerive === false [?] null : worldAlbedo[(][)]/.test(world),
        'the day pass no longer hands the world albedo over, or the derive switch is gone');
  // the measurement lives ONCE, where the raster is already walked
  check(/R[.]albedoMean = \[r \/ n2, g \/ n2, b \/ n2\];/.test(splat) && /albedoMean: [(][)] =>/.test(splat),
        'splat_ground no longer publishes the world mean albedo off the normGains pass');
  // A SECOND WALK would show up INSIDE worldAlbedo() - the file at large decodes sRGB for the sky
  // shader, the impostor chunk and the alps env, so the check is scoped to the function's own body.
  {
    const grab = n => { const m = new RegExp('function ' + n + '[(][)] [{]([^]*?)\\n  [}]').exec(world); return m && m[1]; };
    const fi = grab('albedoFromImagery'), fc = grab('albedoFromClassifier'), fw = grab('worldAlbedo');
    check(!!fi && !!fc && !!fw, 'render_world no longer declares the three albedo functions (imagery / classifier / the chooser)');
    if (fi && fc && fw) {
      check(/sp[.]albedoMean/.test(fi), 'the imagery source no longer reads the mean from the splat module');
      check(!/0[.]04045/.test(fi) && !/[.]ttype/.test(fi),
            'the imagery source walks the raster itself - that is a SECOND definition of one measurement (use SPL.api.albedoMean)');
      check(/guClassAt/.test(fc) && /GROUND_ALBEDO/.test(fc), 'the classifier fallback is gone (the analytic world and the stubs)');
      check(/albedoFromImagery[(][)]/.test(fw) && /albedoFromClassifier[(][)]/.test(fw),
            'worldAlbedo no longer chooses between the two sources');
      const iAt = fw.indexOf('albedoFromImagery'), cAt = fw.indexOf('albedoFromClassifier');
      check(iAt >= 0 && cAt > iAt, 'the classifier is tried BEFORE the imagery - the measurement must win where it exists');
    }
    check(/img: albedoFromImagery[(][)], cls: albedoFromClassifier[(][)]/.test(world),
          'the readout no longer prints BOTH sources - the scale gap between them would be a claim, not a measurement');
  }
  check(/0[.]04045/.test(splat), 'the imagery decode has left splat_ground, where the one pass lives');
  check(/sp[.]albedoMean && sp[.]albedoMean[(][)]/.test(world), 'render_world no longer reads the imagery mean from the splat module');
  check(/if [(]k === 'WATER'[)] continue;/.test(world),
        'the classifier fallback no longer leaves WATER out - the sea is not the ground this term stands for');
  check(/worldAlbedo: [(][)] => [(][{] alb: worldAlbedo[(][)]/.test(world) && /worldAlbedoPin: a =>/.test(world),
        'the world albedo readout or its A/B pin is gone');
  check(/the world.{1,3}s mean albedo/.test(panel) && /ground bounce gain/.test(panel),
        'F8 no longer shows the world albedo or its gain');
}

// 4f. THE SHED'S SWITCH LIST COVERS ALL THREE KINDS, and every switch has an
// action. A list is what was wrong every previous time.
{
  const m = /const LIGHTS = \[([\s\S]*?)\n\];/.exec(shed);
  check(!!m, 'hangar LIGHTS table not found');
  if (m) {
    const keys = [...m[1].matchAll(/key:\s*'([a-z]+)'/g)].map(x => x[1]);
    const kinds = new Set([...m[1].matchAll(/kind:\s*'([a-z]+)'/g)].map(x => x[1]));
    for (const k of ['light', 'emissive', 'unlit', 'env'])
      check(kinds.has(k), `no shed source is declared kind '${k}' — the ` +
            'switchboard cannot be complete for a kind it does not name');
    check(keys.includes('sky'),
          'the shed has no switch for the backdrop — it is a MeshBasicMaterial, ' +
          'lit by nothing and dimmable by nothing, so "all off" cannot reach black');
    const mutes = shed.slice(shed.indexOf('function applyMutes'),
                             shed.indexOf('function setLight'));
    for (const k of keys)
      check(new RegExp(`muted\\.${k}\\b`).test(mutes) ||
            new RegExp(`muted\\[e\\.key\\]`).test(mutes),
            `switch '${k}' is declared but applyMutes never acts on it`);
    check(/skyMesh\.visible = !muted\.sky/.test(mutes),
          'the backdrop is muted but never restored — an unlit source that is ' +
          'only ever hidden can never be switched back on');
  }
  check(/function setLights\(/.test(shed),
        'the shed has no master switch: "start from nothing and add one back" ' +
        'is seven clicks and seven chances to leave one on');
  check(/claimed:/.test(shed), 'the shed no longer publishes what its switches reach');
}

// 4g. THERE IS NO SECOND, UNCONTROLLED ROOM. The studio was a white void with
// a full-strength hemisphere, a warm fill and a bright-floored dome, none of
// it switchable, reachable only as a silent fallback.
// G3726 (PHONE-GARAGE, landed in L28a) brought a studio back ON PURPOSE: the
// black studio (studio.js), the phone's room (PROFILE room 'studio') and a
// desktop MENU option, OFF by default. The row used to forbid the word; it now
// forbids the ACCIDENT - a studio built anywhere but behind its switch, the
// switch turned on by any line but its own, or a failed hangar answered with
// anything but the empty room and its console line.
{
  const studioWrites = (app.match(/\bstudioOn\s*=(?!=)/g) || []).length;
  const studioBuilds = (app.match(/\bSTUDIO\.build\(/g) || []).length;
  check(/const STUDIO_PHONE = [^\n]*PROFILE\.is\('room', 'studio'\)/.test(app) &&
        /let studioOn = STUDIO_PHONE \|\| prefGet\('flydiy\.garageStudio', '0'\) === '1'/.test(app) &&
        studioWrites === 2 && /function setStudio\(on\) \{[^}]*studioOn = on;/.test(app),
        'the studio is back — a second light rig with no switches, entered by ' +
        'accident when the hangar fails to build (its switch is no longer the ' +
        'phone profile or the MENU option alone: ' + studioWrites + ' writes)');
  check(studioBuilds === 1 && /if \(studioOn\) \{[^}]{0,200}\bSTUDIO\.build\(/.test(app) &&
        !/new THREE\.Scene\(\)[^\n]*studio|studio\w*\s*=\s*new THREE\.Scene\(/i.test(app.replace(/\/\/[^\n]*/g, '')),
        'the studio is built outside its switch (' + studioBuilds + ' builds) — ' +
        'a room the hangar\'s failure can fall into');
  check(/function garageScene\(\)[\s\S]{0,400}no fallback room by design[\s\S]{0,120}return hangarScene;/.test(app),
        'a hangar that fails to build no longer leaves the empty room and says so ' +
        '— the silent fallback the studio was');
}

// ---------------------------------------------------------------------------
// 5. THE AEROPLANE'S OWN LAMPS (2026-08-31, four items from the user's second
//    review). Source rules, in this file's own idiom: each names a behaviour
//    that is invisible from a number and silent when it rots.
// ---------------------------------------------------------------------------
{
  // `read` is rooted at src/viewer; the cage layers live in tools/, and they
  // are CRLF like everything else here — same normalisation, same reason.
  const lit = fs.readFileSync(path.join(__dirname, '_cage_light.js'), 'utf8')
                .split(String.fromCharCode(13)).join('');

  // 5a. THE BEACON IS SEATED, NOT STRADDLING. It used to put the fairing's
  // centre ON the fin's fitted top line — measured, 286 of 633 of its vertices
  // ended up under the fin's own top edge, buried up to 26 mm, and with
  // DoubleSide on the lodge and the lens that is the red light showing THROUGH
  // the fin the user reported.
  check(/sink:\s*beaconSink/.test(lit),
        'the beacon site no longer declares a sink — the fairing is back to ' +
        'straddling the fin, which is what "the light renders through the ' +
        'dorsal fin" looked like');
  check(/const sink = site\.sink == null \? 0\.5 : site\.sink;/.test(lit),
        'the pod branch lost its sink default — a site that does not declare ' +
        'one must keep the OLD behaviour, or every wingtip light moves');
  check(/const lift = high \* \(0\.5 - sink\)/.test(lit),
        'the fairing is no longer lifted off the surface it sits on');

  // 5b. AND THE ROTOR GOES WITH IT. The mirror is a child group positioned
  // independently; leaving it at site.p sweeps it inside the fin while the
  // dome stands on top — a fault that reads exactly like the one just fixed.
  check(/rot\.position\.set\(seat\[0\], seat\[1\], seat\[2\]\)/.test(lit),
        'the beacon rotor is placed at the SITE and not at the seated fairing ' +
        '— the mirror sweeps inside the fin while the dome stands proud');

  // 5c. THE CABIN LAMPS ASK THE CAGE WHERE ITS CEILING IS. `spec.cabin.roofY`
  // is a fuselage number and always was — but on a HIGH wing the wing sits AT
  // the deck, so a lamp at the roof line and the wing are in the same place
  // and the lamp reads as hung off the wing. Measuring the built ceiling is
  // what makes it right for a high wing, a low wing and a parasol alike.
  // (CABIN-CRAFT: the search takes the lamp's kind too - its radius sets how far it must stay from glass)
  check(/const ceilAt = \(x, z, rad, kind\) =>/.test(lit),
        'the cabin lamps no longer measure the ceiling they hang from');
  // G296: THE LADDER. A cabin lamp mounts on the first real structure its
  // cabin's top offers — roof face, ceiling-loop rail, windscreen header,
  // canopy arch, coaming — and a seat with none gets NO lamp: the G94
  // fallback to the spec's roof line hung a dome in the middle of a
  // skylight, so a lamp position may never come from `A.roofY` again.
  // (G442.3: the bubble's flood mounts on the arch or not at all - no coaming fallback, the user's ruling)
  // CABIN-CRAFT (2026-11-02, the user: "find flat faces, try and stick on the ceiling, but not where there are windows.
  // Never stick on bubble canopies or any sort of glass. Stick to the aft bulkhead if no other option, or into the
  // shoulder"): the ladder is ceiling -> aft bulkhead -> shoulder (a convertible's header, an open cockpit's coaming
  // first; a bubble from the bulkhead, its arch only clear of glass) and every rung asks clearOfGlass. GATE
  // CABINLAMP measures the result on built aeroplanes; this holds the rule's text. (CABIN-INTERIOR G1: a closed cabin's
  // ladder starts at the overhead console when the crew drew one - it is never under glass)
  check(/const LADDER = \{[\s\S]*?flood: \[\[consoleAt, roofAt, bulkheadAt, shoulderAt\], \[headerAt, bulkheadAt, shoulderAt\],\s*\[coamingAt, bulkheadAt, shoulderAt\], \[bulkheadAt, archClear, shoulderAt\]\]/.test(lit),
        'the cabin lamps no longer climb the mounting ladder per cabin top (closed / convertible / open / bubble)');
  check(/const clearOfGlass = \(p, nIn, kind\) =>/.test(lit) && /if \(q\.flat < CEIL_FLAT\) continue;/.test(lit) &&
        /clearOfGlass\(\[q\.x, q\.y, q\.z\], q\.n, kind\)/.test(lit) &&
        (lit.match(/clearOfGlass\(/g) || []).length >= 4,
        'a cabin lamp rung no longer keeps off glass (the ceiling, the bulkhead, the shoulder and the arch each ask clearOfGlass)');
  check(/const mountAt = \(kind, s\) =>/.test(lit) && /mountAt\('flood', pilot\)/.test(lit) && /mountAt\('pax', s\)/.test(lit),
        'the flood or the passenger lamps stopped using the mounting ladder');
  check(!/cl \? cl\.y : A\.roofY/.test(lit) && !/\(cl \? cl\.y : A\.roofY\)/.test(lit),
        'a cabin lamp position falls back to the spec roof line again — that is the dome in the skylight');
  check(/const sink = kind => 0\.62 \* \(LIGHTS\[kind\]\.w \/ 2\)/.test(lit),
        'the cabin lamps no longer sink their flange into the structure they mount on');
  check(/Math\.abs\(ny \/ nl\) < 0\.55/.test(lit),
        'the ceiling search no longer checks the face NORMAL: `body` is the ' +
        'whole fuselage skin, so a high side panel passes for a roof and the ' +
        'lamp is screwed to the cabin wall (measured: 269 mm low)');
  check(/q\.y > crown - 0\.06/.test(lit),
        'the ceiling search stopped preferring the liner under the crown');

  // 5d. THE REFLECTOR IS LIT BY THE BULB IT SURROUNDS, and the proud fitting
  // has a reflector at all — `PROF.cup` existed and was used only by the
  // recessed wing lamp and the beacon's mirror, so the ceiling flood was a
  // bulb standing in a bare barrel.
  check(/function cupMat\(/.test(lit),
        'the lit-reflector material is gone — a dark reflector under a lit ' +
        'bulb is what the user asked to have fixed');
  check(/revolveInto\(cup, /.test(lit),
        'the proud fitting has no reflector: PROF.can is a HOUSING, and the ' +
        'bowl is PROF.cup');
  check(/emissiveIntensity: lv \* 0\.55/.test(lit),
        'the reflector no longer follows the lamp dimmer, or it is at parity ' +
        'with the lens — at parity the cup reads as a second bulb');
  check(/cupMats\[id\]/.test(lit),
        'the reflector material is not pooled — one material per lamp per ' +
        'dim step is a new program every time a slider moves');

  // 5f. A DIMMER NOTCH NEVER CHANGES THE LIGHT COUNT (G2782, the user: "inside
  // dimmer -> flood. Moving that froze my interface for a few seconds"). three
  // keys every lit program on the scene's number of point / spot lights; the
  // flood's PointLight was made only when its row read > 0, so the first notch
  // re-linked every lit material in the shed in one frame. A fitted lamp's
  // light is armed at intensity 0 (the flight's cockpit.js rule), and a drag
  // tick hides the lamps, never the lights.
  {
    const { stripComments } = require('./_src_strip.js');
    const code = stripComments(lit);
    const made = code.match(/if \(([^\n]*)\) \{\s*const l = new THREE\.(Point|Spot)Light\(/g) || [];
    check(made.length >= 3,
          'the shed\'s real lights (landing spot, flood, pedal) are not found where they are made', String(made.length));
    const byLevel = made.filter(m => /level\(P/.test(m));
    check(!byLevel.length,
          'a real light is made only when its dimmer reads > 0 — the count follows the dimmer and every lit program re-keys on the first notch',
          byLevel.join(' | '));
    // G2787: ...and a light at 0 is NOT in the count (G2782 armed them at 0 and the shed's boot compiles, which take
    // the cage down, keyed without them: train 52b's 10 s boot freeze); a new lit set joins only after the room's
    // programs linked with it dressed in (app.js GARAGE_LIGHTS_PREP: compileSliced, the depth variants)
    check(/for \(const \[, l\] of lit\) l\.visible = false;/.test(code) && /if \(LINKED\.has\(sig\)\) show\(\);/.test(code) &&
          /pr\.then\(\(\) => \{ LINKED\.add\(sig\); LINKING\.delete\(sig\); if \(group === mine\) show\(\); \}\)/.test(code),
          'a light joins the shed\'s count before its programs linked (or at 0) - the dimmer freeze or the boot freeze is back');
    check(/const LINKED = new Set\(\['0,0'\]\);/.test(code),
          'the dimmers-at-0 light set is not the linked default - the boot would wait on a prep for nothing');
    {
      const app = stripComments(fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'app.js'), 'utf8'));
      const i = app.indexOf('window.GARAGE_LIGHTS_PREP = dress =>');
      const blk = i >= 0 ? app.slice(i, i + 900) : '';
      check(/compileSliced\(hangarScene, ensureEnvRT\(\), null, false, dress\)/.test(blk) && /compileDepthVariants\(hangarScene, true, dress\)/.test(blk),
            'app.js GARAGE_LIGHTS_PREP is gone or does not link the room with the lights dressed in');
    }
    check(!/if \(ctx\.defer\) \{\s*if \(group\) group\.visible = false/.test(code) &&
          /if \(ctx\.defer\) \{ if \(group\) for \(const c of group\.children\) if \(!c\.isLight\) c\.visible = false;/.test(code),
          'a drag tick hides the whole light group — its lights leave the count and every lit program re-keys at the drag\'s first tick');
  }

  // 5e. THE PLACEMENT ROWS ARE REAL ROWS, not literals with a comment.
  for (const k of ['li_beaconSink', 'li_navSpan', 'li_navChord', 'li_navRise',
                   'li_podLen', 'li_podGirth', 'li_reflect'])
    check(lit.indexOf("'" + k + "'") >= 0 && lit.indexOf(k + ':') >= 0,
          k + ' is not both declared and offered — a default with no row is ' +
          'unreachable, and a row with no default reads NaN');
  check(/x0 - nx \* navSpan/.test(lit) && /cFull \* 0\.30\) - navChord/.test(lit),
        'the wingtip nav is back to inline literals for its own position');
  check(/Number\.isFinite\(v\) \? Math\.max\(lo, Math\.min\(hi, v\)\) : d/.test(lit),
        'the placement rows are not clamped: a stale save reaches the ' +
        'geometry as NaN and the fitting vanishes');

  // 5f. A LAMP RIDES ITS PART (G300). The beacon sits on the crown's OWNER
  // (the rudder with finCut 2, the fin skin otherwise), the tail light on
  // the object its trailing-edge vertex belongs to, and both name it —
  // `partOf` — so the join bakes them into that part instead of the static
  // merge. In flight the lamps inside parts must still reach the cockpit
  // switch: the parts loop collects them exactly as the static loop does.
  check(/wantRud \? 'edSurf_rud' : 'edFinSkin'/.test(lit) && /partOf: host !== ch \? host\.name : null/.test(lit),
        'the beacon is no longer sliced off the owner of the crown and tagged with it');
  check(/partOf: tailPt\[3\] \|\| null/.test(lit),
        'the tail light no longer names the object its trailing edge belongs to');
  check(/if \(site\.partOf\) m\.userData\.partOf = site\.partOf/.test(lit),
        'the lamp meshes no longer carry the partOf of their site');
  const appSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'app.js'), 'utf8');
  const partsLoop = appSrc.slice(appSrc.indexOf('for (const pt of data.parts) {'), appSrc.indexOf("if (pt.kind === 'prop') {"));
  check(/lamps\.push\(\{ mesh, key: mats\[name\]\.lamp \|\| mats\[name\]\.lampCup/.test(partsLoop),
        'app.js: the parts loop no longer collects lamps — a beacon that rides ' +
        'the fin vanishes from the cockpit switch');
}

// ---------------------------------------------------------------- selftest
// THE G48 RULE: a gate that has never failed has not been tested. Each probe
// breaks one thing this file claims to guard; every one must be CAUGHT.
if (process.argv.includes('--selftest')) {
  console.log('  --- selftest ---');
  const probes = [
    ['probe excluded only craft', app,
      s => s.replace(/const subjects = \[craft, edSit, refSit\]/,
                     'const subjects = [craft]'),
      s => { const b = s.slice(s.indexOf('function bakeHangarEnv'),
                               s.indexOf('function setEnvSource'));
             const m = /const\s+subjects\s*=\s*\[([^\]]*)\]/.exec(b);
             return !m || !m[1].includes('edSit'); }],
    ['switch does not re-bake', app,
      s => s.replace(/if \(k !== 'env'\) bakeHangarEnv\(\);/, ''),
      s => !/bakeHangarEnv\(\)/.test(setLightBody(s))],
    ['craft flies out with the shed\'s env', app,
      s => s.replace(/scene\.environmentIntensity = WORLD_ENV;(\s*syncEnvBtn)/, 'void 0;$1'),
      s => { const at = s.indexOf('function rollOutStand') >= 0 ? s.indexOf('function rollOutStand') : s.indexOf('function rollOut');
             const r = s.slice(at, at + 3400);
             return !/scene\.environmentIntensity\s*=\s*WORLD_ENV/.test(r); }],
    ['shed mood forgets the scene\'s number', shed,
      s => s.replace(/if \(sc\) sc\.environmentIntensity = muted\.env \? 0 : m\.env \/ 0\.55;/, ''),
      s => !/environmentIntensity\s*=\s*muted\.env/.test(s)],
    ['impostor bake grows its own hemisphere', world,
      s => s.replace('      sc.add(hemiLight());',
                     '      sc.add(new THREE.HemisphereLight(C(0xbcd8f0), C(0x6a5a3c), 0.50));'),
      s => (s.match(/new THREE\.HemisphereLight\(/g) || []).length !== 1],
    ['world ground bounce un-occluded', world,
      s => s.replace('.multiplyScalar(gb).multiplyScalar(capK)', '.multiplyScalar(capK)'),
      s => !/\.multiplyScalar\(gb\)\.multiplyScalar\(capK\)/.test(s)],
    ['the cap stops following the ground under the craft', world,
      s => s.replace('cap: capOf, gb,', 'capHex: 0x6d7a45, gb,'),
      s => !/cap: capOf, gb,/.test(s)],
    ['the ground half stops being derived', world,
      s => s.replace('gndAlb: rigCur.gndDerive === false ? null : worldAlbedo(),', 'gndAlb: null,'),
      s => !/gndAlb: rigCur[.]gndDerive === false [?] null : worldAlbedo[(][)]/.test(s)],
    ['the manual rig path keeps the hex', world,
      s => s.replace(/const done = [(]typeof SKY_LIGHT[^;]*;/, 'const done = false;'),
      s => !/SKY_LIGHT[.]groundHalf[(]sun, hemi, SUN[.]y/.test(s)],
    ['GRASS moves off the judged cap', world,
      s => s.replace('GRASS: [0.153, 0.194, 0.060]', 'GRASS: [0.253, 0.394, 0.060]'),
      s => { const g = /GRASS: [[]([0-9.]+),/.exec(s); return !!g && Math.abs(+g[1] - 0.153) > 0.002; }],
    ['hemisphere ground term un-occluded', world,
      s => s.replace('h.groundColor.multiplyScalar(gb);', ''),
      s => !/groundColor\.multiplyScalar\(gb\)/.test(s)],
    ['the backdrop loses its switch', shed,
      s => s.replace(/\{ key: 'sky',[^}]*\}/, "{ key: 'nope', name: 'x', kind: 'unlit' }"),
      s => { const m = /const LIGHTS = \[([\s\S]*?)\n\];/.exec(s);
             return !m || !/key:\s*'sky'/.test(m[1]); }],
    ['the master switch goes', shed,
      s => s.replace('function setLights(', 'function setLightsX('),
      s => !/function setLights\(/.test(s)],
  ];
  let caught = 0;
  for (const [name, src, breakIt, detect] of probes) {
    const broken = breakIt(src);
    const changed = broken !== src;
    const noticed = changed && detect(broken);
    console.log(`  selftest ${name.padEnd(38)} ${noticed ? 'CAUGHT' : 'MISSED'}` +
                (changed ? '' : '  (probe did not bite — the rule it targets moved)'));
    if (noticed) caught++;
  }
  // the census's own failure mode, exercised for real
  const blind = RIG.census({ traverse(f) { f(this); } }, new Set());
  const emptyOK = blind.unclaimed.length === 0;
  console.log(`  selftest ${'census on an empty scene'.padEnd(38)} ` +
              `${emptyOK ? 'CAUGHT' : 'MISSED'}`);
  if (emptyOK) caught++;
  check(caught === probes.length + 1,
        `selftest: ${probes.length + 1 - caught} probe(s) went unnoticed`);
}

// ---------------------------------------------------------------- verdict
// counted off the TABLE, not off a loose match anywhere in the file — a
// summary line that reports a number nobody derived is the same class of thing
// this gate exists to stop
{
  const t = /const LIGHTS = \[([\s\S]*?)\n\];/.exec(shed);
  const shedKeys = t ? [...t[1].matchAll(/key:\s*'([a-z]+)'/g)].map(x => x[1]) : [];
  const worldKeys = [...world.matchAll(/\.declare\('([a-z]+)'/g)].map(x => x[1]);
  console.log(`sources: shed ${shedKeys.length} [${shedKeys.join(' ')}]` +
              `, world ${worldKeys.length} [${worldKeys.join(' ')}]` +
              `; ground bounce ${RIG.groundBounce()}`);
}
// THE PIXELS ARE NOT IN THIS GATE, and that is a limitation, not a decision:
// the battery has no GPU. To measure the thing this gate protects —
//   node flyDiy/tools/_serve.js 8125 ; node tools/make_probe.js
//   open tools/_probe.html, then in the page:
//     fetch('/flyDiy/tools/_light_probe.js').then(r=>r.text()).then(eval)
//     __lit.sweep()     // belly as a % of the wing's own top, every mood
//     __lit.ablate(4)   // NIGHT, from black, one source at a time
// A belly above ~25% of the top in any mood means it has come back.
// ---- 6. THE CRAFT'S OWN SHADOW MAP (A6, 2026-09-20: shadow_near.js) --------------------------
// The world's far map (0.2-1 m texels) stepped its shadow across the aeroplane a texel at a time
// ("the shadows refresh every so many metres"). A black second light casts a 60 m map round the CG;
// the craft reads that map ALONE (CRAFT_NEAR_ONLY), the world reads min(near, far) inside the box.
{
  const near = read('shadow_near.js'), world = read('render_world.js'), app = read('app.js'), atmo = read('atmo.js'), build = fs.readFileSync(path.join(__dirname, 'build.js'), 'utf8');
  check(/new THREE\.DirectionalLight\(0x000000, 1\)/.test(near) && /c\.layers\.set\(NEAR_LAYER\)/.test(near), 'near: a black light whose shadow camera sees the near layer only');
  check(/#ifdef CRAFT_NEAR_ONLY\s+directLight\.color \*= sNear;/.test(near) && /directLight\.color \*= inNear \? min\( sNear, sFar \) : sFar;/.test(near), 'near: the craft reads the near map alone, the world min(near, far) inside the box');
  check(/if \( uNearP\.x > 0\.5 \)/.test(near) && /UNROLLED_LOOP_INDEX == 1/.test(near), 'near: the rule is gated on the live flag (the shed has no near light) and skips the black light\'s own iteration');
  check(/mat\.defines\.CRAFT_NEAR_ONLY = 1; mat\.needsUpdate = true;/.test(near) && /m\.receiveShadow = !!S\.self;/.test(near), 'near: the craft\'s materials take the define and receive their own shadow (the opaque casters)');
  // (G650: the box's depth follows the sun to the ground shadow at any height - the craft is off the far map while the near map lives)
  check(/const far = !live;/.test(near) && /m\.layers\.disable\(FAR_LAYER\)/.test(near) && !/layers\.disable\(0\)/.test(near) && /2 \* S\.half \+ slant \+ S\.relief \/ sy/.test(near), 'near: the craft stays off the far map (FAR_LAYER, never layer 0 - the picks and the flare rays live there) while the near map is live; the near depth reaches its ground shadow');
  check(/sun\.shadow\.camera\.layers\.set\(SHADOW_NEAR\.FAR_LAYER\)/.test(world) && /if \(!o\.layers\.isEnabled\(FL\)\) o\.layers\.enable\(FL\);/.test(world), 'world: the far map camera sees FAR_LAYER and every caster is put there');
  const glare = read('sky_glare.js');
  check(/_ray\.o\.set\(_o2, _d2\); _ray\.o\.far = 60 - 0\.3;/.test(glare) && /const solidHit = h =>/.test(glare), 'glare: a second ray back toward the eye (the skin back faces from the cockpit), glass lets the light through');
  check(/SHADOW_NEAR\.make\(scene\)/.test(world) && /SHADOW_NEAR\.follow\(sunNear, cg, SUN, agl, snapToTexels, camera, groundAt\)/.test(world), 'world: the near light made and followed each frame, snapped to its own texels');
  // G1080 (SHADOW-EYES): the craft's maps are aimed at the DRAWN aeroplane - the pose model.grp carries, re-read right
  // after poseModel - never at the point worldUpdate is given (the camera under the free camera / the world editor)
  const poseAimOrder = text => /poseModel\(\);\s*\n(\s*(\/\/.*|if \(sceneSample\) FR\.sceneDetail\.lap\(0\);|if \(typeof CONTACT_SHADOW !== 'undefined'\) contactShadows\(\);)\n)*\s*if \(!inGarage && window\.SHADOW_NEAR && SHADOW_NEAR\.aim\) SHADOW_NEAR\.aim\(\);/.test(text);
  const poseFirst = '    poseModel();', aimLast = "    if (!inGarage && window.SHADOW_NEAR && SHADOW_NEAR.aim) SHADOW_NEAR.aim();";
  const reversedAim = app.replace(poseFirst, '__PERF_POSE__').replace(aimLast, poseFirst).replace('__PERF_POSE__', aimLast);
  check(!poseAimOrder(reversedAim), 'G1080 negative: moving near-shadow aim before pose is rejected');
  check(poseAimOrder(app.replace('    if (sceneSample) FR.sceneDetail.lap(0);\n', '')), 'G1080: removing optional pose timing preserves the wiring');
  check(/S\.aimDrawn && AIM\.hAt && drawnCentre\(\)/.test(near) && /aimDrawn: true/.test(near) && /nearTag\(SHADOW_NEAR\.aimPoint \? SHADOW_NEAR\.aimPoint\(cg\) : cg\)/.test(world)
    && poseAimOrder(app), 'G1080: the near maps follow the drawn aeroplane (aim() after poseModel; the near casters tagged round it)');
  // (G601: the registry's pass - a caster over NEAR_MIN_R within reach; GATE STAND runs it)
  check(/nearTag = cg =>/.test(world) && /s\[3\] >= NEAR_MIN_R && Math\.sqrt\(dx \* dx \+ dy \* dy \+ dz \* dz\) - s\[3\] < R/.test(world) &&/Math\.max\(512, Math\.min\(2048, R\.shadowMap \/ 2\)\)/.test(world), 'world: the near casters are the plain meshes (over NEAR_MIN_R) within reach of the CG; the map is half the tier\'s far map');
  check(/SHADOW_NEAR\.tagCraft\(craft(, model\.grp)?\)/.test(app), 'app: the craft is tagged when the model joins the world');
  check(/SHADOW_NEAR\.inject\(sh\)/.test(atmo), 'atmo: the near flag rides the inject chain');
  check(/'shadow_near\.js'/.test(build), 'build: shadow_near.js is in the page');
}
// ---- G2620 THE PRE-EXPOSURE: every writer of light in the WORLD's frame takes P, or says why not ----------------------
// At night the frame holds radiance x P (light_rig P(): 2^14 under -6.5 deg, 1 above -5.5) and the renderer's exposure is
// divided by P. A writer of ABSOLUTE light that forgets P reads 1/P at night - it VANISHES. So the sources are swept:
// every line that makes a light, writes an emissive intensity, adds emission in a shader or makes an unlit colour must
// carry P (LIGHT_RIG.P / preHold / a P-carrying factor) or a `pre-ok: <why>` tag on the same line; the files that are
// the garage's, an editor's, a bench's or offscreen only are exempt whole, each with its reason. A new writer that does
// neither fails here - and the sweep's own negative control proves it still sees one.
{
  const ROOT = path.join(__dirname, '..');
  const PRE_FILES = fs.readdirSync(V).filter(f => f.endsWith('.js')).map(f => 'src/viewer/' + f)
    .concat(['tools/_house_gen.js', 'tools/_hangar_gen.js', 'tools/_marine_gen.js', 'tools/_cage_light.js', 'tools/_cage_panel.js', 'tools/_gear_gen.js', 'tools/_totem_gen.js']);
  const PRE_EXEMPT = {
    'src/viewer/hangar.js': "the garage (its applyDay sets P = 1)",
    'src/viewer/editor.js': "the design editor's helpers",
    'src/viewer/blueprint.js': "the blueprint view",
    'src/viewer/boombox.js': "the shed's radio",
    'src/viewer/cabin.js': "the tram cabin's bench lights (the world feeds the lamp pool instead)",
    'src/viewer/pavement.js': "a debug view",
    'src/viewer/rock_map.js': "the rocks' albedo atlas (offscreen)",
    'src/viewer/shed_shadow.js': "the shed's shadow cache",
    'src/viewer/world_rail.js': "the rail's tree thumbnails (offscreen)",
    'src/viewer/studio.js': "the phone garage's black studio (G3726: the garage, P = 1)",
    'src/viewer/plane_fiche.js': "the fiche's pictures, drawn in the garage's own page (the garage, P = 1)",
  };
  const PAT = [/emissiveIntensity\s*[:=]/, /new\s+(THREE|T|three)\.(PointLight|SpotLight|DirectionalLight|HemisphereLight|AmbientLight|RectAreaLight)\b/,
               /totalEmissiveRadiance\s*\+=/, /MeshBasicMaterial\s*\(|'basic'\s*,/];
  const OK = /LIGHT_RIG\.P\b|preHold|\bPp\b|uRwyP|pre-ok:/;
  const sweep = (name, text) => {
    const bad = [];
    text.replace(/\r/g, '').split('\n').forEach((l, i) => {
      if (/^\s*\/\//.test(l)) return;
      if (PAT.some(p => p.test(l)) && !OK.test(l)) bad.push(name + ':' + (i + 1));
    });
    return bad;
  };
  let swept = 0; const bad = [];
  for (const f of PRE_FILES) {
    if (PRE_EXEMPT[f] || !fs.existsSync(path.join(ROOT, f))) continue;
    swept++; bad.push(...sweep(f, fs.readFileSync(path.join(ROOT, f), 'utf8')));
  }
  check(swept > 60 && bad.length === 0, 'G2620 pre-exposure: every light / emissive / unlit writer in the world sources takes P or names why not ('
    + swept + ' files swept' + (bad.length ? '; untagged: ' + bad.slice(0, 12).join(' ') : '') + ')');
  // the negative control: the sweep sees two writers that forgot P, and passes a line that carries it
  check(sweep('ctl', 'm.emissiveIntensity = 0.9;\nconst L = new THREE.PointLight(0xffffff, 2);').length === 2
    && sweep('ctl', 'm.emissiveIntensity = 0.9 * LIGHT_RIG.P();').length === 0, 'G2620 pre-exposure: the sweep catches a writer that forgot P (negative control)');
  for (const f of Object.keys(PRE_EXEMPT)) check(fs.existsSync(path.join(ROOT, f)), 'G2620 pre-exposure: an exempt file still exists (' + f + ')');
  // the switch itself (light_rig, in node)
  const P0 = RIG.P(), held = { emissiveIntensity: 0 };
  RIG.setPre(1); RIG.preHold(held, 'emissiveIntensity', 0.25);
  const night = RIG.preFor(-7);
  RIG.setPre(night);
  const stay = RIG.preFor(-6), back = RIG.preFor(-5), atNight = held.emissiveIntensity;
  RIG.setPre(1);
  check(RIG.preFor(-6) === 1 && night === RIG.PRE_NIGHT && stay === RIG.PRE_NIGHT && back === 1 && atNight === 0.25 * RIG.PRE_NIGHT && held.emissiveIntensity === 0.25,
    'G2620 pre-exposure: P = 2^14 under -6.5 deg, held to -5.5 (the hysteresis), 1 above; a held constant follows it both ways');
  RIG.setPre(P0);
  // the wiring: the central unit, the exposure, the rooms, the switch frame, the passes
  const sky = read('sky_light.js'), gfx = read('gfx_settings.js'), hang = read('hangar.js'), pfx = read('post_fx.js');
  const wld = read('render_world.js'), at = read('atmo.js'), prem = read('render_premises.js'), wat = read('water.js');
  check(/const unit = \(o\.unit \|\| 1\) \* P,/.test(sky) && /LIGHT_RIG\.P\(\) : 1;/.test(sky), 'G2620: applyDay unit carries P (the key, the hemisphere, the dome scale, the night grade scale)');
  check(/unit: LIGHT_UNIT, pre: true,/.test(wld) && /LIGHT_RIG\.setPre\(ATMO_ON && !rigCur\.manual && LIGHT_RIG\.preFor \? LIGHT_RIG\.preFor\(day\.sunEl\) : 1\)/.test(wld),
    'G2620: the world asks for P, decided first in dayApply (1 under the hand-placed sun and without the physical sky)');
  check((gfx.match(/\/ preP\(\)/g) || []).length >= 4, 'G2620: GFX divides the renderer exposure by P at every write; the base stays true');
  check(/LIGHT_RIG\.setPre\(1\)/.test(hang), 'G2620: the garage sets P = 1');
  check(/const probeCut = LE\.cut \|\| preCut; preCut = false;/.test(wld) && /if \(probeCut\) probe\.bake\(day, true\)/.test(wld) && /if \(probeCut\) probeIn\.bake\(day, true\)/.test(wld)
    && (wld.match(/gb, pre: true,/g) || []).length === 2 && /o\.pre && typeof LIGHT_RIG/.test(at), 'G2620: a switch cuts both probes at once, their caps x P');
  check(/for \(const k of \['sunI', 'hemiI', 'tSunI', 'tHemiI', 'setSunI', 'setHemiI'\]\)/.test(wld), 'G2620: a switch rescales the eased lights (the ease never sees a foreign write nor animates x P)');
  check(/U\.scale\.value \*= r; apScalars\[0\] = U\.scale\.value;/.test(at), 'G2620: a switch rescales the dome scale and its copies before the frame copies them');
  check(/uniform float uThr, uKnee, uClamp, uPre;/.test(pfx) && /c \* w \* uPre/.test(pfx), 'G2620: the bloom judges in true radiance (/ uPre) and hands on x uPre');
  check(/outgoingLight = diffuseColor\.rgb \* vRwy\.x \* rwS \* uRwyP;/.test(wld), 'G2620: the runway glow x P in its colour; its ceiling and core stay in true units');
  check(/kGlass = .*\* Pp, kLamp = .*\* Pp;/.test(prem) && /const kSmoke = .*\* Pp;/.test(prem), 'G2620: the premises lamps, panes, fixtures and smoke x P');
  check(/MIR\.last = null/.test(wat), 'G2620: the water mirror re-captures at a switch');
}
// LIGHTS THAT CANNOT LIGHT (the user 4 Nov: "We need a warning for no electrics"): the pure rule, off the layer's source
{
  const src = fs.readFileSync(path.join(__dirname, '_cage_light.js'), 'utf8');
  const i0 = src.indexOf('function lightWarnings'), i1 = src.indexOf('window.CAGE_LIGHT_WARNINGS');
  check(i0 > 0 && i1 > i0, 'lightWarnings is in the light layer');
  const W = new Function('EXT', 'INT', 'fitted', src.slice(i0, i1) + ';return lightWarnings;')(
    ['nav', 'land', 'taxi'], ['flood'], (P, k) => P['li_' + k + 'Fit'] == null || !!+P['li_' + k + 'Fit']);
  const keys = (P, sys, sites) => W(P, sys, sites).map(x => x.key).join();
  check(keys({ lightOn: 1 }, { battAh: 0, altA: 0 }, {}) === 'power', 'lights with no battery and no generator: warned');
  check(keys({ lightOn: 1 }, { battAh: 16, altA: 20 }, {}) === '', 'lights with both: nothing said');
  check(keys({ lightOn: 1 }, { battAh: 16, altA: 0 }, {}) === '', 'a battery alone powers them');
  check(keys({ lightOn: 1 }, { battAh: 0, altA: 20 }, {}) === '', 'a generator alone powers them');
  check(keys({ lightOn: 0 }, { battAh: 0, altA: 0 }, { wingLampNone: 'x' }) === '', 'no lights fitted: nothing said');
  check(keys({ lightOn: 1 }, { battAh: 16, altA: 20 }, { wingLampNone: 'x' }) === 'bay', 'a fitted landing light with no bay: warned');
  check(keys({ lightOn: 1, li_landFit: 0, li_taxiFit: 0 }, { battAh: 16, altA: 20 }, { wingLampNone: 'x' }) === '', 'no bay, neither fitted: nothing said');
  check(keys({ lightOn: 1 }, { battAh: 0, altA: 0 }, { wingLampNone: 'x' }) === 'power,bay', 'both say so');
  const ed = fs.readFileSync(path.join(__dirname, '..', 'src/viewer/editor.js'), 'utf8');
  check(/{ k: 'lightsWarn'/.test(ed) && /lightsWarn: { head: 'Lights'/.test(ed), 'the garage top bar carries the warning and its card');
}
if (fail.length) {
  for (const f of fail) console.log('  FAIL ' + f);
  console.log('GATE LIGHT: FAIL');
  process.exit(1);
}
console.log('GATE LIGHT: PASS');
