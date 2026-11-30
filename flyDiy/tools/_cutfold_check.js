#!/usr/bin/env node
// _cutfold_check.js - GATE CUTFOLD: the crash's cut folded into the base program (app.js; ON by default since perf-lead-20, the user
// 30 Nov "Yes, make the ready" on the bench's cut copies 24 -> 2; ?cutfold=0 the old copies).
//
// The user, 29 Nov: "the cutout ... should be almost free in the game ideally, not quite acceptable that it multiplies
// every shader". Off, a cut copy (G4102 brkCutMat) wears its source's hook + the cut under its own key ('|cut4102'):
// one more program per skin material. On, buildModel folds the cut, guarded, LAST into every mesh material's own chain
// (brkCutFold), and brkCutMat's copy keeps the source's own hook: the same function, the same text, the same key.
// This gate runs app.js's own cut block (sliced out of the source) on THE REAL three.js on a fake WebGL2 (_fake_gl.js),
// with ATMO's accessor (atmo.js), the scuff's wrapper and waker (skin_scuff.js) and a stand-in skin hook:
//   OFF  the switch reads no fold: brkCutFold folds nothing; the copy's key is the source's + '|cut4102' and its text
//        the old recipe, byte for byte; base + copy link TWO programs (the CONTROL: the gate sees the fault it guards)
//   ON   the base's key ends '|cutfold4102'; the copy's hook IS the base's (ATMO's served wrapper the same object, the
//        same customProgramCacheKey); both hooks write byte-identical vertex and fragment text, uCutOn 0 on the base and
//        1 on the copy; base + copy link ONE program; a scuffed material's key flips asleep / awake with its copy's,
//        and its awake twin is folded too; a second fold is no fold; a ShaderMaterial or a material with its own
//        customProgramCacheKey keeps the old copy
//   GUARD every jag noise call, the discard and the torn edge's colour in the folded fragment sit behind cutOn4102
//
//   node tools/_cutfold_check.js   -> "GATE CUTFOLD: PASS|FAIL", exit 1 on FAIL
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const { boot, ROOT } = require('./_fake_gl.js');
let fails = 0;
const ok = (c, msg, extra) => { console.log((c ? '  ok   ' : '  FAIL ') + msg + (extra !== undefined ? '  (' + extra + ')' : '')); if (!c) fails++; };
console.log('GATE CUTFOLD');

const APP = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'app.js'), 'utf8').replace(/\r\n/g, '\n');
const i0 = APP.indexOf('  const CUT_MAT = new WeakMap();'), i1 = APP.indexOf('  // (FLY-AGAIN DEBRIS', i0);
ok(i0 > 0 && i1 > i0, 'the cut block found in app.js');
const BLOCK = APP.slice(i0, i1);
ok(/const CUTFOLD = !LABQ\('cutfold=0'\);/.test(BLOCK), 'the switch is ON by default, ?cutfold=0 off, through LABQ (read once, node-safe)');
{
  const F1 = APP.indexOf('    if (CUTFOLD) brkCutFold(grp);'), F2 = APP.indexOf('    if (CUTFOLD) brkCutFold(grp);', F1 + 1);
  const park = APP.indexOf('for (const F of [fold, foldIn, foldEye]) if (F && F.park) F.park();'), audit = APP.indexOf('SCUFF.W.classAudit = {');
  const ppl = APP.indexOf('const people = buildPeople(data, grp, ctlMoves);'), out = APP.indexOf('const m = Object.assign(entry, { grp, props, deltas');
  ok(F1 > audit && audit > 0 && F1 < park && F2 > ppl && ppl > park && F2 < out, 'buildModel folds its group after the scuff\'s copies and the bake\'s (before the kept meshes park), and again after the crew, before the model is handed out');
}
ok(/if \(CUTFOLD\) brkCutFold\(WSG\);[^\n]*\n\s+for \(const m of WSG\.children\)/.test(APP), 'the prelink\'s wing structure folded before its first link');
// THE OFF PATH, AS IT WAS: the old cut recipe's text (G4102)
ok(BLOCK.includes("const f = function (sh, r) { if (own) own.call(this, sh, r); brkCutInject(sh); };") && BLOCK.includes("f.toString = () => (own ? own.toString() : '') + '|cut4102';")
   && BLOCK.includes("let fs = CUT_FS + sh.fragmentShader.replace('void main() {', 'void main() {\\n  float cutC = vCut.x + cutJag(vCutP);\\n  if (vCut.y * cutC < 0.0) discard;');"), 'OFF the old copy\'s hook and recipe untouched');

// a stand-in skin hook: module scope, one object, reads its uniforms off the material (as AEROSKIN_HOOK does)
const SKIN_SRC = "(function () { const H = function (sh) { const u = this.userData.aeroU; for (const k in u) sh.uniforms[k] = u[k];\n" +
  "  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', 'uniform float uSkinK;\\n#include <common>')\n" +
  "    .replace('#include <lights_physical_fragment>', 'diffuseColor.rgb *= uSkinK;\\n#include <lights_physical_fragment>'); }; return H; })()";

function world(on) {
  const B = boot(), { THREE, ctx, renderer: R } = B;
  for (const f of ['atmo.js', 'skin_scuff.js']) B.load(path.join('src', 'viewer', f));
  const SKIN = vm.runInContext(SKIN_SRC, ctx);
  const api = vm.runInContext('(function (LABQ) {\n' + BLOCK + '\nreturn { CUTFOLD, brkCutMat, brkCutFold, brkCutFoldMat, brkCutInject, brkCutInjectFold }; })', ctx)(k => !on && k === 'cutfold=0');   // OFF = the page with ?cutfold=0
  const sc = new THREE.Scene(); sc.add(new THREE.DirectionalLight(0xffffff, 1)); sc.add(new THREE.HemisphereLight());
  const cam = new THREE.PerspectiveCamera(60, 1, 0.1, 100); cam.position.set(0, 0, 5); cam.updateMatrixWorld();
  const skinMat = () => { const m = new THREE.MeshStandardMaterial({ color: 0x8090a0 }); m.userData.aeroU = { uSkinK: { value: 0.9 } }; m.onBeforeCompile = SKIN; return m; };
  const host = mat => { const g = new THREE.BoxGeometry(); return new THREE.Mesh(g, mat); };
  const twinGeo = () => { const g = new THREE.BoxGeometry(), n = g.attributes.position.count;
    g.setAttribute('aCut', new THREE.BufferAttribute(new Float32Array(n * 2).fill(0.01), 2)); g.setAttribute('aCutP', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); return g; };
  // the hooks' text on one shader object, as three hands it (ShaderLib's, the uniforms cloned)
  const run = m => { const L = THREE.ShaderLib.physical, sh = { vertexShader: L.vertexShader, fragmentShader: L.fragmentShader, uniforms: THREE.UniformsUtils.clone(L.uniforms) };
    m.onBeforeCompile.call(m, sh, R); return sh; };
  // base + its cut copy compiled in one scene: the links they cost
  const links = (base, copy) => { const s = sc.clone(false); s.add(host(base)); s.add(new THREE.Mesh(twinGeo(), copy)); const n0 = B.links.length; R.compile(s, cam); return B.links.length - n0; };
  return { B, THREE, ctx, R, api, SKIN, skinMat, run, links, S: ctx.SKIN_SCUFF };
}

// ---- OFF ---------------------------------------------------------------------------------------------
{
  const W = world(false), { api, THREE } = W;
  ok(api.CUTFOLD === false, 'OFF ?cutfold=0 reads off');
  const m = W.skinMat(), own = m._atmoHook, grp = new THREE.Group(); grp.add(new THREE.Mesh(new THREE.BoxGeometry(), m));
  ok(api.brkCutFold(grp) === 0 && api.brkCutFoldMat(m) === false && m._atmoHook === own, 'OFF brkCutFold folds nothing, the hook untouched');
  const c = api.brkCutMat(m);
  ok(c.customProgramCacheKey() === 'atmo.inject+' + own.toString() + '|cut4102', 'OFF the copy\'s key is the source\'s + |cut4102', c.customProgramCacheKey().slice(-40));
  const sb = W.run(m), scp = W.run(c);
  const want = { vertexShader: sb.vertexShader, fragmentShader: sb.fragmentShader, uniforms: sb.uniforms }; api.brkCutInject(want);
  ok(scp.vertexShader === want.vertexShader && scp.fragmentShader === want.fragmentShader && !/uCutOn/.test(scp.fragmentShader) && !/uCutOn/.test(sb.fragmentShader), 'OFF the copy\'s text is the base\'s with the old cut, byte for byte; no fold anywhere');
  const n = W.links(m, c);
  ok(n === 2, 'OFF CONTROL: base + cut copy link two programs', n + ' links');
}

// ---- ON ----------------------------------------------------------------------------------------------
{
  const W = world(true), { api, THREE, S } = W;
  ok(api.CUTFOLD === true, 'ON the switch is on by default');
  const m = W.skinMat(), own0 = m._atmoHook, plain = new THREE.MeshStandardMaterial(), grp = new THREE.Group();
  grp.add(new THREE.Mesh(new THREE.BoxGeometry(), m)); grp.add(new THREE.Mesh(new THREE.BoxGeometry(), [plain, m]));
  const sm = new THREE.ShaderMaterial({ vertexShader: 'void main() { gl_Position = vec4(0.0); }', fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }' });
  const ck = W.skinMat(); ck.customProgramCacheKey = () => 'own-key';
  grp.add(new THREE.Mesh(new THREE.BoxGeometry(), sm)); grp.add(new THREE.Mesh(new THREE.BoxGeometry(), ck));
  const nF = api.brkCutFold(grp);
  ok(nF === 2 && m._atmoHook !== own0 && /\|cutfold4102$/.test(m.customProgramCacheKey()) && /\|cutfold4102$/.test(plain.customProgramCacheKey()), 'ON the skin and a hookless material folded (2), their keys end |cutfold4102', nF + ' / ' + m.customProgramCacheKey().slice(-50));
  ok(m.customProgramCacheKey() === 'atmo.inject+' + own0.toString() + '|cutfold4102', 'ON the fold sits LAST in the own chain, where the copy put the cut');
  const h1 = m._atmoHook; api.brkCutFold(grp);
  ok(m._atmoHook === h1 && api.brkCutFoldMat(m) === false, 'ON a second fold is no fold');
  // THE KEY EQUALITY
  const c = api.brkCutMat(m);
  ok(c !== m && c._atmoHook === m._atmoHook && c.onBeforeCompile === m.onBeforeCompile, 'ON the copy\'s hook IS the base\'s (own hook and ATMO\'s served wrapper: the same objects)');
  ok(c.customProgramCacheKey() === m.customProgramCacheKey(), 'ON the copy\'s cache key equals the base\'s', c.customProgramCacheKey().slice(-60));
  ok(api.brkCutMat(m) === c && c.userData.cutOn4102 === true && !m.userData.cutOn4102 && c.userData.aeroU === m.userData.aeroU, 'ON one copy per material; the copy alone says cutOn4102; the skin\'s uniforms by reference');
  const sb = W.run(m), scp = W.run(c);
  ok(sb.vertexShader === scp.vertexShader && sb.fragmentShader === scp.fragmentShader, 'ON base and copy write byte-identical vertex and fragment text');
  ok(sb.uniforms.uCutOn && sb.uniforms.uCutOn.value === 0 && scp.uniforms.uCutOn && scp.uniforms.uCutOn.value === 1 && sb.uniforms.uSkinK && scp.uniforms.uSkinK, 'ON uCutOn 0 on the base, 1 on the copy; the skin\'s own uniforms on both');
  const n = W.links(m, c);
  ok(n === 1, 'ON base + cut copy link ONE program (the copy finds the base\'s)', n + ' links');
  // THE GUARD: no cut work on an intact pixel
  const F = sb.fragmentShader, main = F.slice(F.indexOf('void main() {'));
  // main with every `if (cutOn4102) { ... }` block taken out (braces counted): what an intact pixel runs
  const strip = txt => { let out = '', i = 0, g = 0, k; while ((k = txt.indexOf('if (cutOn4102) {', i)) >= 0) { out += txt.slice(i, k); g++;
    let d = 0, j = txt.indexOf('{', k); for (; j < txt.length; j++) { if (txt[j] === '{') d++; else if (txt[j] === '}' && --d === 0) break; } i = j + 1; } return { rest: out + txt.slice(i), g }; };
  const S0 = strip(main);
  ok(/void main\(\) \{\n  bool cutOn4102 = uCutOn > 0\.5 && vCut\.y != 0\.0;\n  float cutC = 0\.0;\n  if \(cutOn4102\) \{ cutC = vCut\.x \+ cutJag\(vCutP\); if \(vCut\.y \* cutC < 0\.0\) discard; \}/.test(F), 'GUARD the jag and the discard behind cutOn4102 (uCutOn and vCut.y), first thing in main');
  ok(S0.g === 2 && main.includes('cutJag(') && main.includes('cutN(vCutP * 140.0)') && main.includes('discard') && !/cutJag\(|cutN\(|discard|smoothstep\(0\.004, 0\.014|roughnessFactor = mix\(roughnessFactor, 0\.95/.test(S0.rest),
     'GUARD outside its two guarded blocks main runs no jag, no noise, no discard, no torn edge', S0.g + ' blocks');
  // THE SCUFF ROUND IT: the copy's key flips with the base's, and the awake twin is folded too
  const U = S.uniforms(THREE), Wk = S.waker();
  const ms = W.skinMat(); ms.onBeforeCompile = S.wrap(ms._atmoHook, 'live', U, Wk, -1);
  api.brkCutFoldMat(ms); const cs = api.brkCutMat(ms);
  const kA = ms.customProgramCacheKey(), kA2 = cs.customProgramCacheKey();
  Wk.pre++; S.wakeSet(Wk); const kW = ms.customProgramCacheKey(), kW2 = cs.customProgramCacheKey(); Wk.pre--; S.wakeSet(Wk);
  ok(kA === kA2 && kW === kW2 && kA !== kW && /^atmo\.inject\+dmg\.scuff\|asleep\|/.test(kA) && /\|cutfold4102$/.test(kW), 'ON a scuffed material: the copy\'s key equals the base\'s asleep and awake, and flips with it');
  const aw = ms._atmoHook.awakeTwin;
  ok(!!aw && 'atmo.inject+' + aw.toString() === kW, 'ON the scuff\'s awake twin folded: its key is the awake base\'s (the lab\'s background pass)');
  // NOT FOLDED: the old copy, as before
  const csm = api.brkCutMat(sm), cck = api.brkCutMat(ck);
  ok(/\|cut4102$/.test(csm.customProgramCacheKey()) && /\|cut4102$/.test(cck._atmoHook.toString()) && !/cutfold/.test(sm.customProgramCacheKey()) && ck.customProgramCacheKey() === 'own-key',
     'ON a ShaderMaterial and a material with its own key keep the old copy (|cut4102)');
}

console.log(fails ? 'GATE CUTFOLD: FAIL (' + fails + ')' : 'GATE CUTFOLD: PASS');
process.exitCode = fails ? 1 : 0;
