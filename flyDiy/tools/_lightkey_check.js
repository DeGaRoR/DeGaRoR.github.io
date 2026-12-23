#!/usr/bin/env node
// _lightkey_check.js - GATE LIGHTKEY (FORK-LIGHTS lever B, 23 Dec 2026): A PROGRAM WHOSE TEXT READS NO LIGHT COUNT IS KEYED
// WITHOUT THE COUNTS (tools/three_light_key.js, built into vendor/three.min.js by tools/vendor_three.js).
//
// Why: three keys every program on the scene's light counts. The shed (1 dir with its shadow, 5 spot, a point) and the
// world (1 dir, 1 hemi) linked the sky, the clouds, the sprites, the labels - text that reads no light - twice
// (* World - water's 3080 visit-1 log: 76 of 78 same-text re-links). The real three (the vendor bundle) on the recording
// GL (tools/_fake_gl.js), two scenes with the two light layouts, the same materials made afresh in each:
//   1. THE VENDOR CARRIES THE PATCH: the bundle holds the light-macro test and the renderer's switch; the patch applies
//      once to the npm module and refuses a second time (when node_modules is there - FLYDIY_NODE_MODULES or ../node_modules).
//   2. ON (the default), four layouts in turn (the shed; the shed with the aircraft's lights; the world without shadows;
//      the world with a spot casting): each material links again exactly when a count ITS text carries changed (PHASES):
//      the light-free ones (a lights:false ShaderMaterial, a Sprite, a fogged ShaderMaterial) never; MeshBasic, Points and
//      Line (worldpos_vertex: NUM_SPOT_LIGHT_COORDS, USE_SHADOWMAP) NOT for the aircraft's lights (Livery's census: they
//      did, x14), again when the shadow-map define changes; the COORDS trap (names NUM_SPOT_LIGHT_COORDS alone) only when
//      a spot casts; the lit ones and the traps (a lights:false shader naming spot / dir / hemi counts, an unlit material
//      whose onBeforeCompile names one) every time.
//   3. OFF (renderer.lightFreeKeys = false, ?lightkey=0): every one links again - three as shipped (the gate sees the fault).
//   4. NOTHING DRAWN CHANGES: every material's program text ON is byte for byte its text OFF, in both scenes - but for the
//      light-free ones in the scene with a shadow map (the shed), whose ON text lacks the prefix's two shadow-map #define
//      lines (the world on a preset without shadows has none: the HP's case) and NAMES NO SHADOWMAP TOKEN ANYWHERE, so
//      nothing read them: the same GLSL.
//   5. THE ONE ASSUMPTION HOLDS: no src/viewer file reads a light count off a shader (an onBeforeCompile that wrote its
//      text from numPointLights would make the text depend on the counts without naming a macro).
//   6. THE OFF SWITCH IS WIRED: app.js sets renderer.lightFreeKeys = false on ?lightkey=0.
// Every run also runs its SELFTEST: doctored twins (the OFF run judged as ON, one material's text altered, a source that
// reads numPointLights, an app.js without the switch) must each go red.
//   node tools/_lightkey_check.js   -> "GATE LIGHTKEY: PASS|FAIL"
'use strict';
const fs = require('fs'), path = require('path');
const { boot, ROOT } = require('./_fake_gl.js');
let fails = 0;
const ok = (c, msg, extra) => { console.log((c ? '  ok   ' : '  FAIL ') + msg + (extra !== undefined ? '  (' + extra + ')' : '')); if (!c) fails++; return !!c; };
console.log('GATE LIGHTKEY');

// ---- the two light layouts and the material zoo ------------------------------------------------------------------
const FREE = ['shader', 'sprite', 'shaderFog'];
const KEYED = ['standard', 'shaderLit', 'basicMap', 'points', 'line', 'trapInclude', 'trapHook', 'trapCoords'];
const ALL = FREE.concat(KEYED);
// THE LAYOUTS, in order, and what each must link again over the one before (per macro, Livery's census 23 Dec):
//   craft  = the shed with the aircraft's lights (point 1 -> 3, spot 5 -> 6; the key light's map in both): only the
//            texts that name a point / spot / dir / hemi count - MeshBasic, Points, Line (worldpos_vertex: NUM_SPOT_LIGHT_COORDS,
//            spot shadows and maps 0 in both) and the COORDS trap link NOTHING;
//   world  = the world without shadows: the shadow-map define changes too - MeshBasic, Points, Line link again (USE_SHADOWMAP
//            in their text), the COORDS trap (no SHADOWMAP token) does not;
//   spotsh = the world with one spot casting: spot shadows 0 -> 1 reach NUM_SPOT_LIGHT_COORDS - the COORDS trap links again.
const LIT = ['standard', 'shaderLit', 'trapInclude', 'trapHook'];
const PHASES = [['shed', null], ['craft', LIT], ['world', LIT.concat(['basicMap', 'points', 'line'])], ['spotsh', LIT.concat(['basicMap', 'points', 'line', 'trapCoords'])]];
function zoo(THREE) {
  const tex = new THREE.Texture(); tex.image = { width: 4, height: 4 };
  const vs = 'varying vec2 vUv;\nvoid main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  const fsTxt = 'varying vec2 vUv;\nuniform vec3 uCol;\nvoid main(){ gl_FragColor = vec4(uCol * vUv.x, 1.0); }';
  return {
    shader: () => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fsTxt, uniforms: { uCol: { value: new THREE.Color(1, 0, 0) } } }),
    basicMap: () => new THREE.MeshBasicMaterial({ map: tex }),
    sprite: () => new THREE.SpriteMaterial({ map: tex }),
    points: () => new THREE.PointsMaterial({ size: 2 }),
    line: () => new THREE.LineBasicMaterial({ color: 0x00ff00 }),
    shaderFog: () => new THREE.ShaderMaterial({ fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uCol: { value: new THREE.Color() } }]),
      vertexShader: '#include <fog_pars_vertex>\nvoid main(){ vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
      fragmentShader: 'uniform vec3 uCol;\n#include <fog_pars_fragment>\nvoid main(){ gl_FragColor = vec4(uCol, 1.0);\n#include <fog_fragment>\n}' }),
    standard: () => new THREE.MeshStandardMaterial({ map: tex }),
    shaderLit: () => new THREE.ShaderMaterial({ lights: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.lights]), vertexShader: vs,
      fragmentShader: '#include <common>\n#include <lights_pars_begin>\nvoid main(){ gl_FragColor = vec4(ambientLightColor, float(NUM_POINT_LIGHTS)); }' }),
    // TRAP: lights:false, yet its text names a light macro (the counts reach its text): it must stay keyed on them
    trapInclude: () => new THREE.ShaderMaterial({ vertexShader: vs,
      fragmentShader: 'void main(){ gl_FragColor = vec4(float(NUM_SPOT_LIGHTS), float(NUM_DIR_LIGHTS), float(NUM_HEMI_LIGHTS), 1.0); }' }),
    // TRAP: an unlit material whose onBeforeCompile (its final text) names a light macro
    // TRAP: lights:false, naming NUM_SPOT_LIGHT_COORDS alone (as worldpos_vertex does): keyed on the spot shadows / maps only
    trapCoords: () => new THREE.ShaderMaterial({ vertexShader: vs,
      fragmentShader: 'void main(){ gl_FragColor = vec4(float(NUM_SPOT_LIGHT_COORDS), 0.0, 0.0, 1.0); }' }),
    trapHook: () => { const m = new THREE.MeshBasicMaterial({ color: 0xff00ff });
      m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'void main() {\n\tfloat gateSpots = float( NUM_SPOT_LIGHTS );'); };
      m.customProgramCacheKey = () => 'gate-trapHook'; return m; },
  };
}
function shedLights(THREE, sc) {
  const key = new THREE.DirectionalLight(0xffe0b0, 2.6); key.castShadow = true; sc.add(key, key.target);
  for (let i = 0; i < 5; i++) { const L = new THREE.SpotLight(0xffffff, 90, 26, 0.6, 0.45, 2); L.position.set(i * 3 - 6, 6, 0); sc.add(L, L.target); }
  const stove = new THREE.PointLight(0xff7a2a, 3, 7, 2); sc.add(stove);
}
function craftLights(THREE, sc) {
  shedLights(THREE, sc);
  for (let i = 0; i < 2; i++) sc.add(new THREE.PointLight(0xffffff, 0, 2, 1.6));
  const sp = new THREE.SpotLight(0xffffff, 0, 120, 0.42, 0.5, 1.2); sc.add(sp, sp.target);
}
function spotShadowLights(THREE, sc) {
  worldLights(THREE, sc);
  const sp = new THREE.SpotLight(0xffffff, 5, 30, 0.5, 0.5, 2); sp.castShadow = true; sc.add(sp, sp.target);
}
function worldLights(THREE, sc) {
  sc.add(new THREE.HemisphereLight(0xdfe8f0, 0x40382f, 1));
  const sun = new THREE.DirectionalLight(0xffffff, 3); sc.add(sun, sun.target);
  for (let i = 0; i < 2; i++) sc.add(new THREE.PointLight(0xffffff, 0, 2, 1.6));
  const sp = new THREE.SpotLight(0xffffff, 0, 120, 0.42, 0.5, 1.2); sc.add(sp, sp.target);
}

// ---- one run: compile the shed's zoo, then the world's (fresh materials), every material's program text recorded ----
function run(lightFree) {
  const B = boot(), { THREE, renderer, links } = B;
  if (!lightFree) renderer.lightFreeKeys = false;
  // a program's text: three makes its programs (renderer.info.programs) in the order the recording GL links them, one link
  // each (the fake GL is a Proxy: its functions cannot be wrapped from outside)
  const textOf = new Map(), mapTexts = () => { const P = renderer.info.programs; if (P.length !== links.length) throw Error('programs ' + P.length + ' != links ' + links.length); P.forEach((p, i) => textOf.set(p, links[i])); };
  const Z = zoo(THREE), cam = new THREE.PerspectiveCamera(60, 1, 0.1, 1000); cam.position.set(0, 2, 8); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
  const box = new THREE.BoxGeometry(), out = { links: {}, text: {}, key: {} };
  const objOf = (name, m) => {
    if (name === 'sprite') return new THREE.Sprite(m);
    if (name === 'points') return new THREE.Points(box, m);
    if (name === 'line') return new THREE.Line(box, m);
    const o = new THREE.Mesh(box, m); o.receiveShadow = true; o.castShadow = false; return o;
  };
  const LIGHTS = { shed: shedLights, craft: craftLights, world: worldLights, spotsh: spotShadowLights };
  for (const [phase] of PHASES) {
    const lightsOf = LIGHTS[phase];
    const sc = new THREE.Scene(); lightsOf(THREE, sc);
    const mats = {};
    for (const name of ALL) { mats[name] = Z[name](); sc.add(objOf(name, mats[name])); }
    sc.updateMatrixWorld(true);
    const n0 = links.length;
    renderer.compile(sc, cam); mapTexts();
    out.links[phase] = links.slice(n0);
    for (const name in mats) {
      const pp = renderer.properties.get(mats[name]), prog = pp && pp.currentProgram;
      const L = prog && textOf.get(prog);
      out.text[phase + ':' + name] = L ? L.vs + '\n//----\n' + L.fs : null;
      out.key[phase + ':' + name] = prog ? prog.cacheKey : null;
    }
  }
  return out;
}

// ---- the checks (functions of a run, so the selftest can feed them doctored runs) --------------------------------
const textOf = L => L.vs + '\n//----\n' + L.fs;
function checkOn(R, say) {
  const t = say || ok; let good = true;
  for (let p = 1; p < PHASES.length; p++) {
    const [ph, want] = PHASES[p], prev = PHASES[p - 1][0], linked = new Set(R.links[ph].map(textOf));
    for (const n of ALL) {
      const again = want.indexOf(n) >= 0;
      good = t(again ? R.key[ph + ':' + n] !== R.key[prev + ':' + n] && linked.has(R.text[ph + ':' + n])
                     : R.key[ph + ':' + n] === R.key[prev + ':' + n] && R.text[ph + ':' + n] === R.text[prev + ':' + n] && !linked.has(R.text[ph + ':' + n]),
        '2 ON ' + prev + ' -> ' + ph + ': ' + n + (again ? ' (a count that reaches its text changed) is keyed apart and linked again' : ' links nothing (no count its text carries changed): ' + prev + '\'s program, its key')) && good;
    }
    good = t(R.links[ph].length === want.length, '2 ON ' + prev + ' -> ' + ph + ': links only the ' + want.length + ' whose text a changed count reaches', R.links[ph].length + ' links') && good;
  }
  return good;
}
function checkOff(R, say) {
  const t = say || ok;
  const bad = PHASES.slice(1).filter(([ph], p) => R.links[ph].length !== ALL.length || ALL.some(n => R.key[ph + ':' + n] === R.key[PHASES[p][0] + ':' + n])).map(([ph]) => ph);
  return t(bad.length === 0, '3 OFF (three as shipped): every material links again in every layout - the fault the gate guards', bad.length ? 'not in ' + bad.join(', ') : PHASES.slice(1).map(([ph]) => R.links[ph].length).join('/') + ' links');
}
const DEAD = /^#define (USE_SHADOWMAP|SHADOWMAP_TYPE_\w+)\n/gm;
// ON = OFF byte for byte, but where the ON text names no SHADOWMAP token: there the OFF text may carry the two dead defines
function checkSame(ON, OFF, say) {
  const t = say || ok;
  const diff = Object.keys(OFF.text).filter(k => !OFF.text[k] || !ON.text[k] ||
    (/SHADOWMAP/.test(ON.text[k]) ? ON.text[k] !== OFF.text[k] : ON.text[k] !== OFF.text[k].replace(DEAD, '')));
  return t(diff.length === 0 && Object.keys(OFF.text).length === PHASES.length * ALL.length,
    '4 NOTHING DRAWN CHANGES: every material\'s program text ON = OFF, every layout (' + Object.keys(OFF.text).length + ' material-layouts)', diff.length ? 'differ: ' + diff.join(', ') : undefined);
}
const READS_COUNT = /\.num(Sun|Dir|Point|Spot|Hemi|RectArea)Light/;
function checkSources(files, say) {
  const t = say || ok;
  const bad = files.filter(([, s]) => READS_COUNT.test(s)).map(([f]) => f);
  return t(bad.length === 0, '5 no src/viewer file reads a light count off a shader (the patch\'s one assumption: the counts reach a text only by its macros)', bad.length ? bad.join(', ') : files.length + ' files');
}
const SWITCH = /lightkey=0[^\n]*renderer\.lightFreeKeys\s*=\s*false/;
function checkSwitch(app, say) { return (say || ok)(SWITCH.test(app), '6 app.js: ?lightkey=0 sets renderer.lightFreeKeys = false (three as shipped)'); }

// ---- 1. the vendor carries the patch -----------------------------------------------------------------------------
const VENDOR = fs.readFileSync(path.join(ROOT, 'vendor', 'three.min.js'), 'utf8');
ok(VENDOR.indexOf('/NUM_(SUN|DIR|SPOT|RECT_AREA|POINT|HEMI)_LIGHT/') >= 0 && VENDOR.indexOf('lightFreeKeys') >= 0 && VENDOR.split('/NUM_SPOT_LIGHT_COORDS/g').length >= 3,
  '1 vendor/three.min.js carries the light-free key, per macro (the macro test, the copied replace chain, renderer.lightFreeKeys)');
{
  const { patchLightKey } = require('./three_light_key');
  const { patchShadowArray } = require('./three_shadow_fallback');
  const deps = process.env.FLYDIY_NODE_MODULES || path.resolve(ROOT, 'node_modules'), mod = path.join(deps, 'three', 'build', 'three.module.js');
  if (fs.existsSync(mod)) {
    const p = patchLightKey(patchShadowArray(fs.readFileSync(mod, 'utf8')));
    let twice = false; try { patchLightKey(p); } catch (e) { twice = /already applied/.test(e.message); }
    ok(p.indexOf('readsLightNums( parameters.vertexShader )') > 0 && twice, '1 the patch applies once to three.module.js and refuses a second time');
    const { REPLACE_CHAIN } = require('./three_light_key');
    let refused = false; try { patchLightKey(patchShadowArray(fs.readFileSync(mod, 'utf8')).replace(REPLACE_CHAIN, REPLACE_CHAIN.replace('NUM_HEMI_LIGHTS/g', 'NUM_HEMI_LIGHTS_X/g'))); } catch (e) { refused = /replaceLightNums changed/.test(e.message); }
    ok(refused, '1 the patch refuses a three whose replaceLightNums is not the chain it copied');
  } else console.log('  note no node_modules/three here (FLYDIY_NODE_MODULES): the patch-on-npm row is skipped; the bundle rows run');
}

// ---- 2-4. the runs ---------------------------------------------------------------------------------------------------
const ON = run(true), OFF = run(false);
checkOn(ON); checkOff(OFF); checkSame(ON, OFF);
// ---- 5-6. the sources ------------------------------------------------------------------------------------------------
const VDIR = path.join(ROOT, 'src', 'viewer');
const files = fs.readdirSync(VDIR).filter(f => /\.js$/.test(f)).map(f => [f, fs.readFileSync(path.join(VDIR, f), 'utf8')]);
checkSources(files);
const APP = fs.readFileSync(path.join(VDIR, 'app.js'), 'utf8');
checkSwitch(APP);

// ---- the selftest: each doctored twin must go red ----------------------------------------------------------------
{
  const quiet = (c) => !!c;
  const doctored = JSON.parse(JSON.stringify(ON)); doctored.text['world:sprite'] += '\n// one changed byte';
  // the first cut (every count kept when any macro is named): MeshBasic / Points / Line keyed apart shed -> craft
  const firstCut = JSON.parse(JSON.stringify(ON)); for (const n of ['basicMap', 'points', 'line']) { firstCut.key['craft:' + n] += '|apart'; firstCut.text['craft:' + n] += '\n'; firstCut.links.craft.push({ vs: firstCut.text['craft:' + n], fs: '' }); }
  const twins = [
    ['the OFF run judged as ON', !checkOn(OFF, quiet)],
    ['the ON run judged as OFF', !checkOff(ON, quiet)],
    ['the first cut: MeshBasic / Points / Line keyed apart on the aircraft\'s lights', !checkOn(firstCut, quiet)],
    ['one material\'s text altered', !checkSame(doctored, OFF, quiet)],
    ['a source that reads shader.numPointLights', !checkSources(files.concat([['twin.js', 'm.onBeforeCompile = sh => { if (sh.numPointLights > 0) sh.fragmentShader += x; };']]), quiet)],
    ['an app.js without the switch', !checkSwitch(APP.replace(/renderer\.lightFreeKeys\s*=\s*false/g, 'renderer.lightFreeKeyz = false'), quiet)],
  ];
  for (const [what, red] of twins) ok(red, 'SELFTEST red on a broken twin: ' + what);
}
console.log('GATE LIGHTKEY: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
process.exit(fails ? 1 : 0);
