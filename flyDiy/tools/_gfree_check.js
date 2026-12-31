#!/usr/bin/env node
// _gfree_check.js - GATE GFREE: ?gfree=1 (A0 31 Dec, Perf's dose test on the 1060: its 3 GB at the limit, the slow starts
// follow ~100-150 MB more). app.js gfreeAway / gfreeBack: at the roll-out the shed's SCRATCH targets go - the room probe's
// cube, the PMREM generators' ping-pongs, the outdoors' probe's bake target / a fade's / its ping-pong (atmo.js probe.free),
// the floor print's blur target (hangar.js GS.free), the room's lights' shadow maps, any parked room - only on the Laptop,
// Retro and Potato presets. The user's bar (via A0): the round trip as quick as today and the room finished in its first
// picture - so what is ON SCREEN stays (the room's PMREM, the outdoors' shown cube, the floor print) and the way back bakes
// nothing more than today (three makes each freed target again at its next use; the lights' maps in the first frame's
// own shadow pass, before it draws the room).
//
// The blocks are LIFTED from the sources and run in a sandbox on the real vendor three's targets (their own dispose
// events), so the rows read what the page runs:
//   1  OFF: no ?gfree=1, or ?gfree=1 on gamer / ultra / custom - nothing freed, nothing logged
//   2  ON (retro, potato, laptop): every scratch target freed once, the light maps let go, the parked room dropped; the
//      room's PMREM, the sky's and the scene's environment KEPT; the MB logged = the targets' own sizes, each item named
//   3  once: a second roll-out without a way back frees nothing more
//   4  the way back owes nothing more than today: a sliced bake the roll-out cut half-shot is owed whole (envDirty, as
//      envSliceStep0 owes it), no other bake, no frame waited for; counted and logged
//   5  probe.free (atmo.js): its bake target, a fade's and its ping-pong freed; its SHOWN cube kept; no fade left running
//   6  GS.free (hangar.js): the blur target freed; the print (rtA) and its quad kept
//   7  the wiring: the roll-out frees after envAway is set; the return counts just before its own (unchanged) bake and
//      asks for no other; the two handles exported
//
// Usage: node tools/_gfree_check.js [--selftest]      (prints GATE GFREE: PASS|FAIL)
//   --selftest: three mutants of the lifted sources, each must turn its row red (a: gamer allowed, row 1; b: the room's
//   PMREM freed, row 2; c: the probe's shown cube freed, row 5)
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const THREE = require(path.join(ROOT, 'vendor', 'three.min.js'));
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const APP = read('src/viewer/app.js'), ATMO = read('src/viewer/atmo.js'), HANG = read('src/viewer/hangar.js');

const cut = (src, a, b, label) => {
  const i = src.indexOf(a), j = i < 0 ? -1 : src.indexOf(b, i + a.length);
  if (i < 0 || j < 0) throw new Error('GFREE: the block "' + label + '" is not in its source');
  return src.slice(i, j + b.length);
};
const SRC = {
  app: cut(APP, '  // ---- GFREE (A0 31 Dec', '  // (GFREE ends', 'app.js GFREE'),
  probeFree: cut(ATMO, '      free() {', '\n      },', 'atmo.js probe.free'),
  gsFree: cut(HANG, '  GS.free = function () {', '\n  };', 'hangar.js GS.free'),
};

const MB = (w, h, bpp, depth, faces) => w * h * (faces || 1) * (bpp + (depth ? 4 : 0)) / 1048576;   // the rows' own rule
const watch = (t, log, name) => { t.addEventListener('dispose', () => log.push(name)); return t; };

// ---- the app's block in its sandbox: the shed as the roll-out finds it ----------------------------------------------
function appWorld(src, search, preset) {
  const log = [], events = [], rafs = [];
  const T = (w, h, o, name) => watch(new THREE.WebGLRenderTarget(w, h, o), log, name);
  const S = {
    envPM: T(768, 1024, { type: THREE.HalfFloatType }, 'envPM'),
    envRT: watch(new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType }), log, 'envRT'),
    skyPM: T(768, 1024, { type: THREE.HalfFloatType }, 'skyPM'),
    envGens: { room: { _pingPongRenderTarget: T(768, 1024, { type: THREE.HalfFloatType }, 'ppRoom') },
               sky: { _pingPongRenderTarget: T(768, 1024, { type: THREE.HalfFloatType }, 'ppSky') } },
    probeFreed: 0,
  };
  S.shedSkyProbe = { free() { S.probeFreed++; return 21.5; } };
  const group = new THREE.Group(), sub = new THREE.Group();
  const key = new THREE.DirectionalLight(0xffffff, 1); key.castShadow = true; key.shadow.map = T(2048, 2048, {}, 'keyMap');
  const lamp = new THREE.SpotLight(0xffffff, 1); lamp.castShadow = true; lamp.shadow.map = T(1024, 1024, {}, 'lampMap');
  const lamp2 = new THREE.SpotLight(0xffffff, 1);   // a lamp that casts nothing (potato): no map, nothing to free
  sub.add(lamp, lamp2); group.add(key, sub);        // (a lamp inside its fitting's group, as hangar.js hangs them)
  S.hangar = { group, freeGroundShadow() { log.push('floorPrint'); return 8; } };
  S.hangarScene = { environment: S.envPM.texture };
  const envTex0 = S.hangarScene.environment;
  S.ROOMS = new Map([['barn', { hangar: {}, envPM: {} }]]);
  const W = { THREE, console, performance, Math, JSON, Object, Array, Map, Set, Number, String, isFinite, Promise,
              location: { search: search || '' }, setTimeout: f => rafs.push(f), requestAnimationFrame: f => rafs.push(f),
              GFX: { get: () => ({ preset }) } };
  W.window = W;
  W.FLIGHT_REC = { event: (kind, ms, d) => events.push([kind, d]) };
  W.GARAGE_ROOMS = { drop: id => { log.push('room:' + id); return S.ROOMS.delete(id); } };
  vm.createContext(W);
  const box = vm.runInContext(`(function (S) {
    let envSlice = { step: 3 }, envPM = S.envPM, envRT = S.envRT, skyPM = S.skyPM, shedSkyProbe = S.shedSkyProbe, hangar = S.hangar;
    let envDirty = false, envAway = true, inGarage = false;
    const envGens = S.envGens, hangarScene = S.hangarScene, ROOMS = S.ROOMS, renderer = { info: { memory: { textures: 40 } } };
    const roomBytes = r => ({ geoMB: 3.5, texMB: 9, envMB: r.envPM ? 6 : 0 });
    const perfNow = () => performance.now();
    ${src}
    return { GFREE, gfreeAway, gfreeBack, st: () => ({ envSlice, envPM, envRT, skyPM, envDirty }) };
  })`, W, { filename: 'app.js (GFREE)' })(S);
  return { S, W, box, log, events, rafs, envTex0 };
}

const rows = [];
const row = (n, ok, label, extra) => { rows.push({ n, ok: !!ok, label: label + (extra ? ' - ' + extra : '') }); return ok; };

function run(src) {
  rows.length = 0;
  // 1 OFF
  { const bad = [];
    for (const [q, pr] of [['', 'retro'], ['?gfree=0', 'retro'], ['?gfree=1x', 'retro'], ['?gfree=1', 'gamer'], ['?gfree=1', 'ultra'], ['?gfree=1', 'custom'], ['?gfree=1', 'current']]) {
      const w = appWorld(src.app, q, pr);
      w.box.gfreeAway();
      if (!(w.log.length === 0 && w.events.length === 0 && w.box.GFREE.items === null && w.box.st().envSlice && w.S.probeFreed === 0)) bad.push((q || '(none)') + ' ' + pr + ': ' + JSON.stringify(w.log));
    }
    row(1, !bad.length, 'OFF without ?gfree=1, and on every preset but laptop / retro / potato: nothing freed, nothing logged', bad.join('; ')); }
  // 2 ON, 3 once, 4 the way back - on each of the three presets
  { const bad = []; let shown = null;
    for (const pr of ['retro', 'potato', 'laptop']) {
      const w = appWorld(src.app, '?x=1&gfree=1', pr);
      w.box.gfreeAway();
      const G = w.box.GFREE, st = w.box.st(), items = G.items || {};
      const want = ['envRT', 'ppRoom', 'ppSky', 'floorPrint', 'keyMap', 'lampMap', 'room:barn'];
      const missing = want.filter(k => w.log.filter(x => x === k).length !== 1);
      const kept = ['envPM', 'skyPM'].filter(k => w.log.includes(k));
      const maps = []; w.S.hangar.group.traverse(o => { if (o.isLight && o.shadow && o.shadow.map) maps.push(o.type); });
      const exp = { roomCube: MB(256, 256, 8, true, 6), pingPong: 2 * MB(768, 1024, 8, true), outdoorProbe: 21.5, floorPrint: 8,
                    lightShadows: MB(2048, 2048, 4, true) + MB(1024, 1024, 4, true), parkedRooms: 3.5 + 6 };
      const off = Object.keys(exp).filter(k => !(Math.abs((items[k] || 0) - exp[k]) <= 0.15)).concat(Object.keys(items).filter(k => !(k in exp)));
      const sum = Object.keys(exp).reduce((s, k) => s + exp[k], 0);
      const ev = w.events.find(e => e[0] === 'gfree' && e[1] && e[1].way === 'away');
      const why = [missing.length ? 'not freed once: ' + missing : '', kept.length ? 'freed but on screen: ' + kept : '', maps.length ? maps.length + ' light map(s) kept' : '',
        off.length ? 'MB off: ' + off.map(k => k + ' ' + items[k] + '/' + (exp[k] || 0).toFixed(1)) : '', st.envPM !== w.S.envPM || st.skyPM !== w.S.skyPM ? 'a shown PMREM let go' : '',
        w.S.hangarScene.environment !== w.envTex0 ? 'environment changed' : '', w.S.probeFreed !== 1 ? 'probe.free x' + w.S.probeFreed : '', st.envSlice ? 'a sliced bake left half-shot' : '',
        ev && ev[1].mb === G.mb && ev[1].preset === pr ? '' : 'no gfree event with the MB', Math.abs(G.mb - sum) <= 0.3 ? '' : 'sum ' + G.mb + '/' + sum.toFixed(1)].filter(Boolean);
      if (why.length) bad.push(pr + ': ' + why.join(', '));
      shown = shown || G.mb;
      // 3 once
      const n0 = w.log.length; w.box.gfreeAway();
      if (!(w.log.length === n0 && w.box.GFREE.away === 1 && w.S.probeFreed === 1)) bad.push(pr + ': a second roll-out freed again');
      // 4 the way back (the sandbox's shed had a sliced bake half-shot: owed by the roll-out, as envSliceStep0 owes it)
      const dirty0 = w.box.st().envDirty;
      w.box.gfreeBack();
      const back = { dirty0, dirty: w.box.st().envDirty, freed: w.box.GFREE.freed, back: w.box.GFREE.back, frames: w.rafs.length, ev: w.events.some(e => e[0] === 'gfree' && e[1].way === 'back') };
      if (pr === 'retro') row(4, back.dirty0 === true && back.dirty === true && back.freed === false && back.back === 1 && back.frames === 0 && back.ev,
        'the way back owes nothing more: a half-shot slice owed whole (as today), no other bake, no frame waited for; counted and logged', JSON.stringify(back));
    }
    const once = bad.filter(b => /second roll-out/.test(b)), on = bad.filter(b => !/second roll-out/.test(b));
    row(2, !on.length, 'ON (retro / potato / laptop): every scratch target freed once, what is on screen kept, the MB its targets\' own (' + shown + ' MB)', on.join('; '));
    row(3, !once.length, 'once: a second roll-out without a way back frees nothing more', once.join('; ')); }
  // 5 probe.free
  { const log = [], T = (n, depth) => watch(new THREE.WebGLRenderTarget(768, 1024, { type: THREE.HalfFloatType, depthBuffer: depth }), log, n);
    const W = { THREE, console, Math }; vm.createContext(W);
    const sh = T('shown', false);
    const p = vm.runInContext(`(function (a, b, c, pp) {
      let rt = a, shown = b, prevRt = c, fadeK = 0.4; const pmrem = { _pingPongRenderTarget: pp };
      const probe = { ${src.probeFree}
        get st() { return { rt, shown, prevRt, fadeK }; } };
      return probe; })`, W, { filename: 'atmo.js (probe.free)' })(T('rt', true), sh, T('prev', true), T('pp', true));
    const mb = p.free(), st = p.st, exp = 3 * MB(768, 1024, 8, true);
    row(5, ['rt', 'prev', 'pp'].every(k => log.filter(x => x === k).length === 1) && !log.includes('shown') && st.shown === sh && !st.rt && !st.prevRt && st.fadeK === 1 && Math.abs(mb - exp) < 0.05,
        'probe.free: its bake target, a fade\'s and its ping-pong freed; its shown cube kept; no fade left', mb.toFixed(1) + '/' + exp.toFixed(1) + ' MB ' + JSON.stringify(log)); }
  // 6 GS.free
  { const log = [], mk = n => watch(new THREE.WebGLRenderTarget(1024, 1024, {}), log, n);
    const W = { THREE, console }; vm.createContext(W);
    const GS = vm.runInContext(`(function (a, b) { const GS = { rtA: a, rtB: b, quad: { visible: true } }; ${src.gsFree}; return GS; })`, W, { filename: 'hangar.js (GS.free)' })(mk('A'), mk('B'));
    const mb = GS.free();
    row(6, log.join() === 'B' && GS.quad.visible === true && Math.abs(mb - MB(1024, 1024, 4, true)) < 0.01, 'GS.free: the blur target freed; the print and its quad kept', mb + ' MB ' + JSON.stringify(log)); }
  // 7 the wiring (code, not comments: each line looked for starts a statement)
  { const ro = cut(APP, 'function rollOutStand', '\n  }\n', 'rollOutStand');
    const iAway = ro.search(/\n\s+envAway = true;/), iFree = ro.search(/\n\s+gfreeAway\(\);/);
    const m = /\n(\s+)if \(envAway && GFREE\.freed\) gfreeBack\(\);[^\n]*\n\1if \(envAway\) \{ envAway = false; if \(envDirty\) \{ envDirty = false; bakeHangarEnv\(\); \} \}\n/.exec(APP);
    const near = m ? APP.slice(m.index, m.index + 900) : '';
    row(7, iAway > 0 && iFree > iAway && !!m && !/bakeHangarEnvSliced|bakeGroundShadow/.test(near) && (APP.match(/gfreeBack\(\)/g) || []).length === 2
          && /freeGroundShadow: GS\.free\b/.test(HANG) && /\n\s+free\(\) \{/.test(ATMO),
        'the wiring: freed at the roll-out after envAway; the return counts before its own bake and asks for no other; the handles exported',
        JSON.stringify({ iAway, iFree, back: !!m })); }
  return rows.slice();
}

const out = run(SRC);
for (const r of out) console.log((r.ok ? '  ok  ' : '  FAIL') + ' ' + r.n + '  ' + r.label);
let pass = out.length === 7 && out.every(r => r.ok);
if (process.argv.includes('--selftest')) {
  const mut = [
    ['a', 1, Object.assign({}, SRC, { app: SRC.app.replace("const GFREE_PRESETS = ['laptop', 'retro', 'potato'];", "const GFREE_PRESETS = ['laptop', 'retro', 'potato', 'gamer'];") })],
    ['b', 2, Object.assign({}, SRC, { app: SRC.app.replace("if (envRT) { add('roomCube'", "if (envPM) envPM.dispose();\n      if (envRT) { add('roomCube'") })],
    ['c', 5, Object.assign({}, SRC, { probeFree: SRC.probeFree.replace('for (const t of [rt, prevRt])', 'for (const t of [rt, shown, prevRt])') })],
  ];
  for (const [k, n, s] of mut) {
    const changed = s.app !== SRC.app || s.probeFree !== SRC.probeFree;
    let red = false;
    try { const r = run(s); red = r.some(x => x.n === n && !x.ok); } catch (e) { red = false; }
    console.log('  selftest ' + k + ': ' + (changed && red ? 'caught by row ' + n : 'NOT caught (row ' + n + ')'));
    if (!(changed && red)) pass = false;
  }
}
console.log('GATE GFREE: ' + (pass ? 'PASS' : 'FAIL'));
process.exit(pass ? 0 : 1);
