#!/usr/bin/env node
// _lightone_check.js - GATE LIGHTONE (FORK-LIGHTS lever A, 23 Dec 2026): THE SHED AND THE WORLD SHOW THREE ONE LIGHT LAYOUT
// (app.js 'ONE LIGHT LAYOUT FOR BOTH SCENES': zero pads up to the union of the two scenes' own lights, beside lever 2's
// aircraft stand-ins), so a material compiled in the shed is the world's program.
//
// Why: PERF-LEAD's HP (Intel HD 620, the '0 phone' preset, first visit): 181 of the world's 263 programs were the shed's,
// linked again for the scenes' lights alone (point 3-4 -> 2, spot 6 -> 1, hemi 0 -> 1, dir shadow 1 -> 0), about half
// of a 755 s compile.
//
// PART U (always, ~2 s): the app's own block (sliced out of app.js) over the real three on the recording GL
// (tools/_fake_gl.js), a shed lit as the laptop / potato budgets light it (the key light and its map, the stove, five
// lamps without maps; the aircraft's 2 point + 1 spot) and a world (the hemisphere, the sun without its map, the near
// map's light hidden, the aircraft's stand-ins):
//   U1 ONE KEY: a lit material's program key (three's own, renderer.compile with the scene's lights) carries the same
//      light fields in both scenes once each is synced - one program, where without the pads there are two;
//   U2 THE PADS DRAW NOTHING: every pad black at intensity 0, the pad with a shadow never updated (no map made after a
//      rendered frame), no mesh added, every real light as it was (colour, intensity, shadow, visibility);
//   U3 WHAT CANNOT BE PADDED IS NOT PADDED: the lamps' maps (the higher presets' shed: 5 spot shadows the world never
//      has) -> no pads in either scene, and the reason said; more than LONE.max pads (the derelict hall's 6 more lamps)
//      -> none;
//   U4 THE WORLD BEFORE ITS RIG: the guess (no hemisphere yet) is the built world's own layout, shadows off and on;
//   U5 THE OFF SWITCH: ?lightone=0 adds nothing; booted world first (not LAB.gf) nothing either, ?lightone=1 forces it;
//   U6 STICKY: a shed light that goes out (the stove hidden) gets a pad; neither key changes;
//   S  every collector of shadow-casting lights in src/viewer skips the pads (Livery's census of c8f3ac9be: the roll-out's
//      shadow warm-up let the world's dS pad in and linked 9 depth programs + 4 stand-in variants in the first frames).
// PART P (a child process: the page itself in node, tools/_page_node.js, ~3-4 min, ~3.6 GB): dev.html at the '0 phone'
// (laptop) preset, booted SHED FIRST as the real page boots (?boot=garagefirst: the node page boots world first), rolled out: at the shed (after the boot) and in flight, three's light fields of the shed's
// scene and of the world's (a probe material compiled against each with renderer.compile's target scene) are EQUAL, the
// pads are on, and the world's layout the boot guessed is the one it built; and the roll-out links no depth / distance
// program in its first frames (the boot's 'landing' state: the laptop world casts nothing).
// SELFTEST (every run): doctored twins must go red - a pad with light, a pad whose shadow updates, two keys that differ,
// a page record whose two scenes differ.
//
//   node tools/_lightone_check.js                 the gate (U, then P in a child)
//   node tools/_lightone_check.js --unit          part U only
//   node tools/_lightone_check.js --census [--q 'boot=garagefirst&lightone=0&lightkey=0'] [--preset laptop]   (give boot=garagefirst: the real page's order)
//                                                 a measurement: the page booted and rolled out, its programs counted
//                                                 (after the boot, after the roll-out) and the LIGHT TWINS (programs whose
//                                                 keys differ only in the light counts / the shadow-map bit) - not a gate
//   (PAGE_FALLBACK=<repo root> in a worktree: the gitignored assets)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), { spawnSync } = require('child_process');
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const ROOT = path.join(__dirname, '..');
let fails = 0;
const ok = (c, msg, extra) => { console.log((c ? '  ok   ' : '  FAIL ') + msg + (extra !== undefined ? '  (' + extra + ')' : '')); if (!c) fails++; return !!c; };

// ---- three's light fields of a key: from the precision field (r186 getProgramCacheKeyParameters) ------------------------
// precision +32 .. +43: numSunLights .. numSpotLightShadowsWithMaps; +51: the second boolean mask (bit 10 shadowMapEnabled)
function lightFields(key) {
  const a = String(key).split(','), p = a.findIndex(x => x === 'highp' || x === 'mediump' || x === 'lowp');
  if (p < 0) return null;
  return a.slice(p + 32, p + 44).join(',') + '|sh' + ((+a[p + 51] >> 10) & 1);
}
function normalKey(key) {
  const a = String(key).split(','), p = a.findIndex(x => x === 'highp' || x === 'mediump' || x === 'lowp');
  if (p < 0) return key;
  for (let i = p + 32; i < p + 44; i++) a[i] = '*';
  a[p + 51] = String((+a[p + 51]) & ~(1 << 10));
  return a.join(',');
}
// the light twins of a program list: groups of distinct keys equal but for the light fields
function twins(keys) {
  const by = new Map(); for (const k of new Set(keys)) { const n = normalKey(k); by.set(n, (by.get(n) || 0) + 1); }
  let extra = 0; for (const v of by.values()) extra += v - 1; return extra;
}

// =============================================== PART U ================================================================
function sliceBlock() {
  const src = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'app.js'), 'utf8');
  const a = src.indexOf('  const LIGHT_ONE_Q = '), b = src.indexOf('  // the shed as the roll-out shot draws it', a);
  if (a < 0 || b < 0) throw Error('the lever A block is not found in app.js');
  return src.slice(a, b);
}
function unitWorld(opt) {
  opt = opt || {};
  const { boot } = require('./_fake_gl.js');
  const B = boot(), { THREE, renderer } = B;
  const hangarScene = new THREE.Scene(), scene = new THREE.Scene(), craft = new THREE.Group();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 1000); camera.position.set(0, 2, 8); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
  // the shed (laptop / potato budget unless opt.lampMaps): the key light and its map, the stove, five lamps
  const key = new THREE.DirectionalLight(0xffe0b0, 2.6); key.castShadow = true; hangarScene.add(key, key.target);
  const stove = new THREE.PointLight(0xff7a2a, 14, 7, 2); hangarScene.add(stove);
  const lamps = [];
  for (let i = 0; i < 5 + (opt.fill ? 6 : 0); i++) { const L = new THREE.SpotLight(0xfff0d0, 90, 26, 0.6, 0.45, 2); L.castShadow = !!opt.lampMaps && i < 5; L.position.set(i * 2 - 5, 7, 0); hangarScene.add(L, L.target); lamps.push(L); }
  // the aircraft in the shed with its own lights (2 point + 1 spot: the Cub's)
  const model = { grp: new THREE.Group() }; craft.add(model.grp); hangarScene.add(craft);
  for (let i = 0; i < 2; i++) model.grp.add(new THREE.PointLight(0xff9f50, 0, 3.6, 1.6));
  { const s = new THREE.SpotLight(0xfff2dc, 0, 120, 0.42, 0.5, 1.2); model.grp.add(s, s.target); }
  // the world: lever 2's stand-ins first (the aircraft is in the shed), the rig unless opt.noRig
  const LSI = { by: new Map() };
  { const g = new THREE.Group(); g.name = 'craftLightStandIns'; for (let i = 0; i < 2; i++) g.add(new THREE.PointLight(0xffffff, 0, 2, 1.6)); const s = new THREE.SpotLight(0xffffff, 0, 120, 0.42, 0.5, 1.2); g.add(s, s.target); scene.add(g); LSI.by.set(scene, g); }
  const rig = () => {
    scene.add(new THREE.HemisphereLight(0xbcd8f0, 0x6a5a3c, 1.5));
    const sun = new THREE.DirectionalLight(0xffffff, 2.75); sun.castShadow = !!opt.shadows; scene.add(sun, sun.target);
    const near = new THREE.DirectionalLight(0x000000, 1); near.castShadow = !!opt.shadows; near.visible = !!opt.shadows; scene.add(near, near.target);
  };
  if (!opt.noRig) rig();
  const GFX = { get: () => ({ shadows: opt.shadows ? 'full' : 'off' }), SHADOWS: { off: { on: false }, full: { on: true } } };
  const ctx = { THREE, LIGHT_LAYOUT: true, LAB: { gf: opt.loadfirst ? false : true }, location: { search: opt.search || '' }, window: { GFX }, GFX, SHADOW_NEAR: { make() {} },
    scene, hangarScene, craft, model, camera, LSI, console, Math, Map, Object };
  vm.createContext(ctx);
  const api = vm.runInContext(sliceBlock() + '\n;({ lightOneSync, lightOneOwn, lightOneWorldGuess, LONE })', ctx);
  return { THREE, renderer, hangarScene, scene, craft, model, camera, key, stove, lamps, api, rig, LSI };
}
// three's own light fields of a scene: a probe standard material compiled against it (compile's target scene)
function keyIn(W, S) {
  const m = new W.THREE.MeshStandardMaterial(), o = new W.THREE.Mesh(new W.THREE.BoxGeometry(), m);
  W.renderer.compile(o, W.camera, S);
  const pr = W.renderer.properties.get(m).currentProgram; return pr ? pr.cacheKey : null;
}
const lightsOf = S => { const out = []; S.traverse(o => { if (o.isLight) out.push(o); }); return out; };
const pads = S => lightsOf(S).filter(o => /^lightOne:/.test(o.name || ''));
const realState = S => lightsOf(S).filter(o => !/^lightOne:/.test(o.name || '')).map(o => [o.type, o.color.getHex(), o.intensity, o.castShadow, o.visible].join(':')).join(' ');
const meshCount = S => { let n = 0; S.traverse(o => { if (o.isMesh || o.isLine || o.isPoints || o.isSprite) n++; }); return n; };
function padsDrawNothing(list, say) {
  const bad = list.filter(L => L.intensity !== 0 || (L.color && L.color.getHex() !== 0) || (L.groundColor && L.groundColor.getHex() !== 0) ||
    (L.castShadow && (!L.shadow || L.shadow.autoUpdate !== false || L.shadow.needsUpdate !== false || L.shadow.map)));
  return (say || ok)(list.length > 0 && bad.length === 0, 'U2 the pads draw nothing: black, intensity 0, a pad\'s shadow never updated and no map made (' + list.length + ' pads)', bad.length ? bad.map(L => L.name).join(', ') : undefined);
}
// the shadow-light collectors: a line testing castShadow && <x>.shadow must name lightOnePad - but ground_material_cache.js's
// probe, which matches three's shadow matrices in order (a pad among them) and binds null for a pad (three's empty texture)
const COLLECTOR = /castShadow\s*&&\s*[\w.]*\.?shadow\b/, COLLECT_OK = { 'ground_material_cache.js': /lightOnePad\) return null/ };
function checkCollectors(files, say) {
  const bad = [];
  for (const [n, src] of files) src.split('\n').forEach((l, i) => { if (COLLECTOR.test(l) && !/lightOnePad/.test(l) && !(COLLECT_OK[n] && COLLECT_OK[n].test(src))) bad.push(n + ':' + (i + 1)); });
  return (say || ok)(bad.length === 0, 'S every shadow-light collector in src/viewer skips the pads (the depth warm-ups, the roll-out\'s shadow warm, SHED_SHADOW, shader_warm)', bad.length ? bad.join(', ') : undefined);
}
function sameKeys(kG, kW, what, say) { return (say || ok)(!!kG && lightFields(kG) === lightFields(kW), what, lightFields(kG) + ' / ' + lightFields(kW)); }

function partU() {
  console.log('  -- part U: the app\'s block on the real three');
  // U1 / U2: the laptop / potato shed beside the world without shadows
  {
    const W = unitWorld();
    const before = { g: realState(W.hangarScene), w: realState(W.scene), mg: meshCount(W.hangarScene), mw: meshCount(W.scene) };
    const k0G = keyIn(W, W.hangarScene), k0W = keyIn(W, W.scene);
    ok(lightFields(k0G) !== lightFields(k0W), 'U1 control: without the pads the two scenes key a lit material apart', lightFields(k0G) + ' / ' + lightFields(k0W));
    W.api.lightOneSync(W.hangarScene); W.api.lightOneSync(W.scene);
    sameKeys(keyIn(W, W.hangarScene), keyIn(W, W.scene), 'U1 ONE KEY: synced, the shed and the world key a lit material the same (one program)');
    ok(W.api.LONE.why === null, 'U1 the layout is reachable (nothing differs that a pad cannot match)', String(W.api.LONE.why));
    const all = pads(W.hangarScene).concat(pads(W.scene));
    padsDrawNothing(all);
    W.renderer.render(W.scene, W.camera); W.renderer.render(W.hangarScene, W.camera);
    ok(all.filter(L => L.castShadow).every(L => !L.shadow.map), 'U2 after a rendered frame of each scene the pads\' shadows still have no map');
    ok(realState(W.hangarScene) === before.g && realState(W.scene) === before.w, 'U2 every real light as it was (colour, intensity, shadow, visibility)');
    ok(meshCount(W.hangarScene) === before.mg && meshCount(W.scene) === before.mw, 'U2 no mesh added');
    const nG = pads(W.hangarScene).length, nW = pads(W.scene).length;
    ok(nW <= W.api.LONE.max && nG <= W.api.LONE.max, 'U2 the pads within LONE.max a scene', 'shed ' + nG + ', world ' + nW);
    // the aircraft rolls out: the stand-ins hide in the world (lever 2's live rule is the app's; here by hand), the craft goes there
    W.scene.getObjectByName('craftLightStandIns').visible = false; W.scene.add(W.craft);
    const g2 = new W.THREE.Group(); g2.name = 'craftLightStandIns'; for (let i = 0; i < 2; i++) g2.add(new W.THREE.PointLight(0xffffff, 0, 2, 1.6)); { const s = new W.THREE.SpotLight(0xffffff, 0, 120); g2.add(s, s.target); } W.hangarScene.add(g2); W.LSI.by.set(W.hangarScene, g2);
    W.api.lightOneSync(W.scene); W.api.lightOneSync(W.hangarScene);
    sameKeys(keyIn(W, W.hangarScene), keyIn(W, W.scene), 'U1 the aircraft rolled out (its lights in the world, the shed\'s stand-ins up): still one key');
    // U6: the target never shrinks - a shed light goes out (the stove hidden), a pad takes its place, no key changes
    const kWas = lightFields(keyIn(W, W.scene)), pWas = pads(W.hangarScene).length;
    W.stove.visible = false; W.api.lightOneSync(W.hangarScene); W.api.lightOneSync(W.scene);
    ok(lightFields(keyIn(W, W.hangarScene)) === kWas && lightFields(keyIn(W, W.scene)) === kWas && pads(W.hangarScene).length === pWas + 1,
      'U6 STICKY: a shed light goes out (the stove hidden): both keys as they were, one more pad in the shed', kWas + ' / ' + lightFields(keyIn(W, W.hangarScene)) + ', pads ' + pWas + ' -> ' + pads(W.hangarScene).length);
    W.stove.visible = true;
  }
  // U3: what cannot be padded
  {
    const W = unitWorld({ lampMaps: true });
    W.api.lightOneSync(W.hangarScene); W.api.lightOneSync(W.scene);
    ok(pads(W.hangarScene).length === 0 && pads(W.scene).length === 0 && /sS 5\/0/.test(String(W.api.LONE.why)), 'U3 the lamps\' maps (the higher presets\' shed): no pads in either scene, the reason said', String(W.api.LONE.why));
    const F = unitWorld({ fill: true });
    F.api.lightOneSync(F.hangarScene); F.api.lightOneSync(F.scene);
    ok(pads(F.hangarScene).length === 0 && pads(F.scene).length === 0 && /pads over/.test(String(F.api.LONE.why)), 'U3 more than LONE.max pads (the derelict hall\'s fill): none', String(F.api.LONE.why));
  }
  // U4: the guess before the rig
  for (const shadows of [false, true]) {
    const W = unitWorld({ noRig: true, shadows });
    const guess = JSON.stringify(W.api.lightOneWorldGuess());
    W.rig(); W.api.LONE.lists.clear();
    const built = JSON.stringify(W.api.lightOneOwn(W.scene));
    ok(guess === built, 'U4 the world guessed before its rig is the built one (shadows ' + (shadows ? 'on' : 'off') + ')', guess + (guess === built ? '' : ' / ' + built));
  }
  // U5: the off switch
  {
    const W = unitWorld({ search: '?lightone=0' });
    W.api.lightOneSync(W.hangarScene); W.api.lightOneSync(W.scene);
    ok(pads(W.hangarScene).length === 0 && pads(W.scene).length === 0, 'U5 ?lightone=0 adds nothing (lever 2 alone)');
    const LF = unitWorld({ loadfirst: true });
    LF.api.lightOneSync(LF.hangarScene); LF.api.lightOneSync(LF.scene);
    ok(pads(LF.hangarScene).length === 0 && pads(LF.scene).length === 0, 'U5 booted world first (not LAB.gf): no pads (the world\'s programs are linked before the shed\'s lights exist)');
    const L1 = unitWorld({ loadfirst: true, search: '?lightone=1' });
    L1.api.lightOneSync(L1.hangarScene); L1.api.lightOneSync(L1.scene);
    ok(pads(L1.hangarScene).length + pads(L1.scene).length > 0, 'U5 ?lightone=1 turns it on whatever the boot order');
  }
  // S: every collector of shadow-casting lights in src/viewer skips the pads (a pad casts in three's key, its map is never
  // drawn: a pass that warms or caches it does work for nothing - the roll-out's first frames of c8f3ac9be)
  {
    const D = path.join(ROOT, 'src', 'viewer');
    checkCollectors(fs.readdirSync(D).filter(n => /\.js$/.test(n)).map(n => [n, fs.readFileSync(path.join(D, n), 'utf8')]));
  }
  // the selftest's twins on part U's instruments
  {
    const quiet = c => !!c, TH = require('../vendor/three.min.js'), T = new TH.PointLight(0xffffff, 1); T.name = 'lightOne:p';
    const S = new TH.DirectionalLight(0, 0); S.castShadow = true; S.name = 'lightOne:dS';
    ok(!padsDrawNothing([T], quiet), 'SELFTEST red on a broken twin: a pad with light');
    ok(!padsDrawNothing([S], quiet), 'SELFTEST red on a broken twin: a pad whose shadow updates (autoUpdate left on)');
    const k = 'standard,STANDARD,,highp,' + Array(31).fill('x').join(',') + ',0,1,3,6,0,0,0,0,1,0,0,0,0,0,1,4,0,0,0,0,0,0,0,1,8520723';
    ok(!sameKeys(k, k.replace(',0,1,3,6,0,0,0,', ',0,1,2,1,0,1,0,'), 'twin', quiet), 'SELFTEST red on a broken twin: two keys whose light fields differ');
    // row S's instrument: a shadow-light collector that lets the pads in
    ok(!checkCollectors([['twin.js', 'const ls = lights.filter(L => L.castShadow && L.shadow && L.shadow.mapSize);']], quiet), 'SELFTEST red on a broken twin: a shadow-light collector without the pad skip (the c8f3ac9be warm-up)');
  }
}

// =============================================== PART P ================================================================
async function pageRun(query, preset) {
  const { openPage } = require('./_page_node.js');
  const P = await openPage({ quiet: true, wip: 'default', query: query || '', hooks: {
    afterScript(name, Pg) { const W = Pg.win; if (name === 'src/viewer/gfx_settings.js' && W.GFX) W.GFX.set('preset', preset || 'laptop'); } } });
  const W = P.win, R = () => W.FLYDIY_RENDERER, L1 = () => W.FLYDIY_LIGHT_ONE;
  const probe = S => { const T = W.THREE, m = new T.MeshStandardMaterial(), o = new T.Mesh(new T.BoxGeometry(), m); R().compile(o, L1().camera(), S); const pr = R().properties.get(m).currentProgram; m.dispose(); return pr ? pr.cacheKey : null; };
  const snap = where => {
    const L = L1(), sc = L && L.scenes ? L.scenes() : null;
    if (L && L.sync) L.sync();   // (a scene not drawn is synced when it next is: both now, as their next frames would)
    const keys = R().info.programs.map(p => p.cacheKey);
    const out = { where, programs: keys.length, twins: twins(keys), lightOne: L ? L.on : null, state: L ? L.state() : null };
    out.layouts = {}; for (const k of keys) { const f = lightFields(k); if (f) out.layouts[f] = (out.layouts[f] || 0) + 1; }   // (which light layouts the programs were linked under)
    if (sc) { out.shed = lightFields(probe(sc.garage)); out.world = lightFields(probe(sc.world)); out.pads = { shed: 0, world: 0 };
      sc.garage.traverse(o => { if (/^lightOne:/.test(o.name || '')) out.pads.shed++; }); sc.world.traverse(o => { if (/^lightOne:/.test(o.name || '')) out.pads.world++; }); }
    return out;
  };
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
  await P.frames(10);
  const a = snap('shed');
  // the roll-out's programs, each with the boot's state when three made it ('landing': the steps ran, the frames under
  // the overlay - the census's "first frames"); three.info.programs is the array three pushes every new program into
  const made = [], PR = R().info.programs, push = PR.push;
  PR.push = function (...ps) { for (const p of ps) made.push({ state: W.BOOT ? W.BOOT.state : '?', kind: String(p.cacheKey).split(',')[0] }); return push.apply(this, ps); };
  W.document.getElementById('bGo').click();
  const done = () => { const T = W.FLYDIY_TRIPS, t = T && T[T.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
  await P.until(() => (W.FLYDIY_TRIPS ? done() : W.BOOT.state === 'gone'), 900000);
  await P.frames(30);
  const b = snap('flight');
  PR.push = push;
  const inFrames = made.filter(m => m.state === 'landing');
  b.rollout = { made: made.length, inFrames: inFrames.length, depthInFrames: inFrames.filter(m => m.kind === 'depth' || m.kind === 'distance').length, kinds: inFrames.map(m => m.kind).join(' ') };
  return { query, preset: preset || 'laptop', shed: a, flight: b, errors: P.errors.length };
}
function judgePage(rec, say) {
  const t = say || ok; let good = true;
  for (const s of [rec.shed, rec.flight]) {
    good = t(s.lightOne === true && s.state && s.state.why === null, 'P ' + s.where + ': the one layout is on, nothing differs that a pad cannot match', s.state && String(s.state.why)) && good;
    good = t(!!s.shed && s.shed === s.world, 'P ' + s.where + ': three\'s light fields of the shed\'s scene = the world\'s (one program per material)', s.shed + ' / ' + s.world) && good;
    good = t(s.pads && (s.pads.shed + s.pads.world) > 0, 'P ' + s.where + ': pads stand (the laptop shed and world differ on their own)', s.pads && ('shed ' + s.pads.shed + ', world ' + s.pads.world)) && good;
  }
  // Livery's census of c8f3ac9be: the world's dS pad ran the roll-out's shadow warm-up in the first frames (9 depth programs
  // and the stand-in's variants under the overlay). At this preset the world casts nothing: no depth / distance program there
  const ro = rec.flight.rollout;
  good = t(!!ro && ro.depthInFrames === 0, 'P roll-out: no depth / distance program first linked in the first frames (the laptop world casts nothing; a pad\'s map is never drawn)', ro ? ro.made + ' made in the roll-out, ' + ro.inFrames + ' in the first frames (' + (ro.kinds || '-') + ')' : 'no record') && good;
  return good;
}

(async () => {
  if (argv.includes('--child')) {   // part P's child: the record on stdout's last line
    const r = await pageRun(arg('q', 'boot=garagefirst'), arg('preset', 'laptop'));
    process.stdout.write('\nLIGHTONE_PAGE ' + JSON.stringify(r) + '\n'); process.exit(0);
  }
  if (argv.includes('--census')) {
    const r = await pageRun(arg('q', ''), arg('preset', 'laptop'));
    console.log('LIGHTONE CENSUS q="' + r.query + '" preset ' + r.preset + ': after the boot ' + r.shed.programs + ' programs (' + r.shed.twins + ' light twins), after the roll-out ' + r.flight.programs + ' (' + r.flight.twins + ' light twins); shed ' + r.flight.shed + ' world ' + r.flight.world + '; why ' + JSON.stringify(r.flight.state && r.flight.state.why));
    console.log(JSON.stringify(r)); process.exit(0);
  }
  console.log('GATE LIGHTONE');
  partU();
  if (!argv.includes('--unit')) {
    console.log('  -- part P: the page at the laptop preset, booted shed first as the real page (a child process)');
    const c = spawnSync(process.execPath, ['--max-old-space-size=6144', __filename, '--child'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28, env: process.env });
    const line = String(c.stdout || '').split('\n').reverse().find(l => l.indexOf('LIGHTONE_PAGE ') === 0);
    if (!ok(!!line, 'P the page child ran and reported', line ? undefined : 'exit ' + c.status + ' ' + String(c.stderr || '').slice(-600))) { /* nothing to judge */ }
    else {
      const rec = JSON.parse(line.slice('LIGHTONE_PAGE '.length));
      console.log('  note programs after the boot ' + rec.shed.programs + ' (' + rec.shed.twins + ' light twins), after the roll-out ' + rec.flight.programs + ' (' + rec.flight.twins + ' light twins)');
      judgePage(rec);
      const twin = JSON.parse(JSON.stringify(rec)); twin.flight.world = twin.flight.world + 'x';
      ok(!judgePage(twin, c2 => !!c2), 'SELFTEST red on a broken twin: a page record whose two scenes key apart');
      const twin2 = JSON.parse(JSON.stringify(rec)); twin2.flight.rollout = Object.assign({}, twin2.flight.rollout, { depthInFrames: 9 });
      ok(!judgePage(twin2, c2 => !!c2), 'SELFTEST red on a broken twin: a roll-out that links depth programs in its first frames (c8f3ac9be)');
    }
  }
  console.log('GATE LIGHTONE: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log(e && e.stack); console.log('GATE LIGHTONE: FAIL (crash)'); process.exit(1); });
