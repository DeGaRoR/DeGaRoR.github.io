#!/usr/bin/env node
// _keyhold_check.js - GATE KEYHOLD (WS-855, A0 30 Dec: "no program is ever waited for once the world is up, on any strip
// or plane"). The draw guard (src/viewer/shader_warm.js PROG_WARM.guard, G1340) held only a material three had NO program
// for; a material whose KEY changed (a light count, fog, shadow, a define) and the shadow pass's depth variants linked and
// WAITED inside the frame (Forest Air Club 28 Dec: 721-760 ms at 17 m, 943-1326 ms at 141 m, the 'shader' column).
// WS-855 holds those draws at three's one wait - the new program's first getUniforms() - until the driver says linked.
// This gate runs THE REAL three (vendor/three.min.js r186) on the fake WebGL2 (tools/_fake_gl.js) with the driver's link
// made SLOW on demand: a program linked while `slow` is on answers COMPLETION_STATUS false until released, and a
// LINK_STATUS / info-log query on it is a WAIT (a driver blocks the page there) - counted, never allowed in a held case.
//   K1  three's order, read in the vendored file: renderBufferDirect calls setProgram first; setProgram calls the
//       program's getUniforms() before useProgram (the premise of the hold: nothing drawn or bound before the throw)
//   K2  a KEY CHANGE (a second light) in the world scene: the draw is held (no wait, nothing drawn with the new program),
//       counted ('guardkey' event, stats.keyHeld / keyPrograms); held again next picture; drawn once linked, with
//       three's own getUniforms put back (nothing per draw afterwards), 'guardkeyready'
//   K3  THE SHADOW PASS (scene null): a caster's new depth variant is held in the shadow pass, not waited; drawn once linked
//   K4  a ground-family material held this way holds the frame (settle -> waitGround > 0: ?holdframe=ground)
//   K5  what is NOT guarded still waits as three does (the detector is live: no false pass): the loading screen
//       (onKey false), another scene (a full-screen pass), ?guardkey=0 (opt.key false)
//   K7  the own plane (the craft's tree) and the runway hold the FRAME (opt.frameHold, A0 30 Dec), anything else is held
//       alone - its size on the screen (px) and how long it was missing (ms, pictures) logged
//   K6  the game wires it (+ frameHold): app.js hands the guard key (?guardkey=0) and onKey (out of the shed, the loading screen gone)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const { makeGL, THREE_SRC, ROOT } = require('./_fake_gl.js');
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) fails++; };

// ---- K1: three's order --------------------------------------------------------------------------------------------
{
  const rbd = /this\.renderBufferDirect=function\(([\w$]+),([\w$]+),([\w$]+),([\w$]+),([\w$]+),[\w$]+\)\{([^{}]{0,80}?)=([\w$]+)\(\1,\2,\3,\4,\5\);/.exec(THREE_SRC);
  ok(!!rbd && !/useProgram|draw(Arrays|Elements)|setMaterial/.test(rbd[6]), 'K1 renderBufferDirect calls setProgram (' + (rbd ? rbd[7] : '?') + ') before anything else');
  const sp = rbd ? new RegExp('function ' + rbd[7].replace(/\$/g, '\\$') + '\\(').exec(THREE_SRC) : null;
  const body = sp ? THREE_SRC.slice(sp.index, sp.index + 12000) : '';
  const iu = body.indexOf('.getUniforms()'), iy = body.indexOf('useProgram(');
  ok(iu > 0 && iy > iu && !/draw(Arrays|Elements)|\.setValue\(/.test(body.slice(0, iu)), 'K1 setProgram asks getUniforms() (at ' + iu + ') before useProgram (at ' + iy + ') and before any uniform or draw');
}

// ---- the real three, a slow driver ----------------------------------------------------------------------------------
function rig(opt) {
  const o = opt || {};
  const { gl: g0, WebGL2RenderingContext, canvas } = makeGL({ links: [] });
  const S = { slow: false, notReady: new Set(), waits: 0, waited: [], cur: null, drawsBy: new Map() };
  const LINK = g0.LINK_STATUS, CS = 37297;   // COMPLETION_STATUS_KHR (three asks it by number)
  const gl = new Proxy(g0, { get(t, p) {
    const f = t[p];
    if (p === 'linkProgram') return prog => { f(prog); if (S.slow) S.notReady.add(prog); };
    if (p === 'getProgramParameter') return (prog, q) => {
      if (q === CS) return !S.notReady.has(prog);
      if (q === LINK && S.notReady.has(prog)) { S.waits++; S.waited.push(prog); S.notReady.delete(prog); }   // (the driver blocks until it is linked)
      return f(prog, q); };
    if (p === 'getProgramInfoLog') return prog => { if (S.notReady.has(prog)) { S.waits++; S.waited.push(prog); S.notReady.delete(prog); } return f(prog); };
    if (p === 'useProgram') return prog => { S.cur = prog; return f(prog); };
    if (p === 'drawElements' || p === 'drawArrays' || p === 'drawElementsInstanced' || p === 'drawArraysInstanced') return (...a) => { S.drawsBy.set(S.cur, (S.drawsBy.get(S.cur) || 0) + 1); return f(...a); };
    return f;
  } });
  const events = [];
  const ctx = { console, performance, setTimeout, clearTimeout, requestAnimationFrame: () => 0, cancelAnimationFrame: () => {}, WebGL2RenderingContext, navigator: { userAgent: 'node' } };
  ctx.globalThis = ctx; ctx.window = ctx; ctx.self = ctx;
  ctx.FLIGHT_REC = { event: (k, ms, d) => events.push([k, ms, d]) };
  vm.createContext(ctx); vm.runInContext(THREE_SRC, ctx);
  const THREE = ctx.THREE; canvas.getContext = () => gl;
  const renderer = new THREE.WebGLRenderer({ context: gl, canvas, reversedDepthBuffer: true });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'shader_warm.js'), 'utf8'), ctx);
  const PW = vm.runInContext('PROG_WARM', ctx);
  const scene = new THREE.Scene(), other = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(50, 1, 0.1, 100); cam.position.set(0, 3, 8); cam.lookAt(0, 0, 0);
  const sun = new THREE.DirectionalLight(0xffffff, 1); sun.position.set(3, 8, 2); sun.castShadow = true; scene.add(sun);
  const box = new THREE.BoxGeometry(1, 1, 1);
  const mk = (mat, x, cast) => { const m = new THREE.Mesh(box, mat); m.position.x = x; m.castShadow = !!cast; m.receiveShadow = true; scene.add(m); return m; };
  const flags = { on: true, onKey: true };
  const G = PW.guard(THREE, renderer, { on: () => flags.on, onKey: () => flags.onKey, scenes: () => [scene], key: o.key !== false, frameHold: o.frameHold });
  const frame = (sc) => { renderer.render(sc || scene, cam); G.settle(cam); G.flush(cam); };
  const progOf = mat => { const p = renderer.properties.get(mat).currentProgram; return p ? p.program : null; };
  return { THREE, renderer, gl, S, G, ctx, scene, other, cam, sun, mk, frame, flags, events, progOf };
}

// ---- K2: a key change in the world scene ----------------------------------------------------------------------------
{
  const R = rig(), { THREE, S, G } = R;
  const mat = new THREE.MeshStandardMaterial({ color: 0x808080 }); R.mk(mat, 0, true);
  R.frame(); R.frame();
  const p0 = R.progOf(mat); ok(!!p0 && S.waits === 0, 'K2 warm: drawn, ' + S.waits + ' waits');
  S.slow = true; const p2l = new THREE.PointLight(0xffffff, 1); p2l.position.set(0, 2, 0); R.scene.add(p2l);   // (the light count changes every lit key)
  const d0 = new Map(S.drawsBy); R.frame();
  const p1 = R.progOf(mat), drew1 = (S.drawsBy.get(p1) || 0) - (d0.get(p1) || 0);
  ok(p1 && p1 !== p0, 'K2 the key changed: three made a new program for the material');
  ok(S.waits === 0, 'K2 picture 1: no wait on the unlinked program (waits ' + S.waits + ')');
  ok(drew1 === 0, 'K2 picture 1: nothing drawn with it (draws ' + drew1 + ')');
  ok(G.stats.keyHeld >= 1 && G.stats.keyPrograms >= 1 && R.events.some(e => e[0] === 'guardkey' && e[2] && e[2].pass === 'scene'), 'K2 counted: keyHeld ' + G.stats.keyHeld + ', keyPrograms ' + G.stats.keyPrograms + ', a guardkey event (scene)');
  const h1 = G.stats.keyHeld; R.frame();
  ok(S.waits === 0 && G.stats.keyHeld > h1, 'K2 picture 2: held again, still no wait (keyHeld ' + G.stats.keyHeld + ')');
  S.notReady.clear(); S.slow = false;
  const d2 = S.drawsBy.get(p1) || 0; R.frame();
  ok((S.drawsBy.get(p1) || 0) > d2 && S.waits === 0, 'K2 linked: drawn with the new program, no wait');
  const wp = R.renderer.properties.get(mat).currentProgram;
  ok(wp && !/guardKeyHold|HOLD/.test(String(wp.getUniforms)) && G.stats.keyReady >= 1 && R.events.some(e => e[0] === 'guardkeyready'), "K2 three's own getUniforms put back, keyReady " + G.stats.keyReady + ', a guardkeyready event');
}

// ---- K3: the shadow pass --------------------------------------------------------------------------------------------
{
  const R = rig(), { THREE, S, G } = R;
  R.mk(new THREE.MeshStandardMaterial({ color: 0x808080 }), 0, true);
  const tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); tex.needsUpdate = true;
  const leafy = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5 }); const A = R.mk(leafy, 2, false);   // (drawn, casts nothing yet)
  R.frame(); R.frame();
  ok(S.waits === 0, 'K3 warm: ' + S.waits + ' waits');
  S.slow = true; A.castShadow = true;   // (its depth variant - map + alphaTest - is new to the shadow pass)
  R.frame();
  const sh = R.events.filter(e => e[0] === 'guardkey' && e[2] && e[2].pass === 'shadow');
  ok(S.waits === 0 && G.stats.keyShadow >= 1 && sh.length >= 1, 'K3 the new depth variant held in the shadow pass, no wait (keyShadow ' + G.stats.keyShadow + ', waits ' + S.waits + ')');
  S.notReady.clear(); S.slow = false; const r0 = G.stats.keyReady; R.frame();
  ok(S.waits === 0 && G.stats.keyReady > r0, 'K3 linked: it casts, no wait');
}

// ---- K4: the ground holds the frame ---------------------------------------------------------------------------------
{
  const R = rig(), { THREE, S, G } = R;
  const gm = new THREE.MeshStandardMaterial({ color: 0x556b2f }); gm.groundFamily = true; R.mk(gm, 0, false);
  R.frame(); R.frame();
  S.slow = true; R.scene.add(new THREE.PointLight(0xffffff, 1));
  R.renderer.render(R.scene, R.cam); G.settle(R.cam);
  ok(S.waits === 0 && G.waitGround > 0, 'K4 a ground-family key hold holds the frame (waitGround ' + G.waitGround + '), no wait');
  G.flush(R.cam);
}

// ---- K7: the own plane and the runway hold the frame (opt.frameHold); anything else is held alone, its size and time logged
{
  let craftG = null;
  const R = rig({ frameHold: ob => { for (let p = ob; p; p = p.parent) { if (p === craftG) return true; if (/^runway:/.test(p.name || '')) return true; } return false; } }), { THREE, S, G } = R;
  craftG = new THREE.Group(); R.scene.add(craftG);
  const pm = new THREE.MeshStandardMaterial(); const plane = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), pm); craftG.add(plane);
  const tm = new THREE.MeshLambertMaterial(); const tree = R.mk(tm, 3, false); tree.name = 'tree';
  R.frame(); R.frame();
  S.slow = true; R.scene.add(new THREE.PointLight(0xffffff, 1));
  R.renderer.render(R.scene, R.cam); G.settle(R.cam);
  const ev = R.events.filter(e => e[0] === 'guardkey' && e[2] && e[2].pass === 'scene'), evP = ev.find(e => e[2].mat === 'MeshStandardMaterial'), evT = ev.find(e => e[2].obj === 'tree');
  ok(S.waits === 0 && G.waitGround > 0 && evP && evP[2].frame === true, 'K7 the own plane (under the craft) held: it holds the frame (waitGround ' + G.waitGround + '), no wait');
  ok(evT && evT[2].frame === false && typeof evT[2].px === 'number' && evT[2].px > 0 && evT[2].d > 0 && Array.isArray(evT[2].c) && evT[2].c[0] === 3, 'K7 a tree held alone, its size on the screen, its distance from the eye and its place logged (px ' + (evT && evT[2].px) + ', d ' + (evT && evT[2].d) + ' m, c ' + (evT && JSON.stringify(evT[2].c)) + ')');
  G.flush(R.cam); S.notReady.clear(); S.slow = false; R.frame();
  const rd = R.events.filter(e => e[0] === 'guardkeyready');
  ok(rd.length >= 2 && rd.every(e => typeof e[1] === 'number' && e[2].frames >= 1), 'K7 how long each was held logged (guardkeyready: ms + pictures, ' + rd.length + ' programs)');
}

// ---- K5: what is not guarded waits, as three does (the detector is live) --------------------------------------------
{
  const R = rig(), { THREE, S } = R;
  const mat = new THREE.MeshStandardMaterial(); R.mk(mat, 0, true); R.frame(); R.frame();
  R.flags.onKey = false; S.slow = true; R.scene.add(new THREE.PointLight(0xffffff, 1)); R.frame();
  ok(S.waits >= 1, 'K5 under the loading screen (onKey false): three waits as before (waits ' + S.waits + ')');
}
{
  const R = rig(), { THREE, S } = R;
  const m2 = new THREE.MeshBasicMaterial(); R.other.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m2));
  R.frame(R.other); S.slow = true; m2.fog = false; m2.vertexColors = true; m2.needsUpdate = true; R.frame(R.other);
  ok(S.waits >= 1, 'K5 another scene (a full-screen pass): not held, waits as before (waits ' + S.waits + ')');
}
{
  const R = rig({ key: false }), { THREE, S } = R;
  const mat = new THREE.MeshStandardMaterial(); R.mk(mat, 0, true); R.frame(); R.frame();
  S.slow = true; R.scene.add(new THREE.PointLight(0xffffff, 1)); R.frame();
  ok(S.waits >= 1 && !R.G.stats.keyHeld, '?guardkey=0 (key false): three waits, nothing held (waits ' + S.waits + ')');
}

// ---- K6: the game wires it ------------------------------------------------------------------------------------------
{
  const app = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'app.js'), 'utf8');
  const i = app.indexOf('PROG_WARM.guard(THREE, renderer, {'), call = i > 0 ? app.slice(i, app.indexOf(') : null;', i)) : '';
  ok(/key: !\(typeof location !== 'undefined' && \/\[\?&\]guardkey=0\(&\|\$\)\/\.test\(location\.search\)\)/.test(call), 'K6 app.js: key (?guardkey=0 the way back)');
  ok(/frameHold: o => \{ for \(let p = o, i = 0; p && i < 64; p = p\.parent, i\+\+\) \{ if \(p === craft\) return true; if \(\/\^\(runway:\|pave:\|pavement:\)\/\.test/.test(call), 'K6 app.js: frameHold - the craft (plane, crew) and the runway / apron pavement hold the frame');
  ok(/onKey: \(\) => !inGarage && !holdRender && !!WF && !\(typeof window !== 'undefined' && window\.BOOT && window\.BOOT\.state !== 'gone'\)/.test(call), 'K6 app.js: onKey - out of the shed, the loading screen gone');
}

if (!fails) console.log('  (three holds a key change and a shadow variant at its one wait, never waits once the world is up; the ground holds the frame; the rest waits as before)');
console.log(fails ? 'GATE KEYHOLD: FAIL (' + fails + ')' : 'GATE KEYHOLD: PASS');
process.exit(fails ? 1 : 0);
