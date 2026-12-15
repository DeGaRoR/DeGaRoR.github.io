// GATE HULLWALK (PERF-LEAD 15 Dec): the aeroplane's own reflection (water.js hullRender) no longer walks the matrices of the whole scene.
// The page in node, over water, the aeroplane moving: in ONE frame the pass runs as ?hullwalk=1 has it, then with three's whole walk (HULL.walk, the default), and
// every draw must be the same - the object, its modelView matrix, and the lights three handed the shaders.
//   node tools/_hullwalk_check.js [--x 974 --z -3165] [--selftest]   -> --selftest: by turns the plane's own update and the lights' left out:
// both must be caught (a part and a light are nudged before every pass: without it the frame had already brought them up to date, and a missing update
// showed nothing - the fault this gate let through on 15 Dec)
'use strict';
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..'), { openPage } = require('./_page_node.js');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; }, SELF = argv.includes('--selftest');
const ms = () => Number(process.hrtime.bigint()) / 1e6, med = a => a.sort((p, q) => p - q)[a.length >> 1];
let bad = 0; const row = (id, ok, t) => { if (!ok) bad++; console.log('  ' + (ok ? 'ok  ' : 'FAIL') + ' ' + id + '  ' + t); };
(async () => {
  console.log("GATE HULLWALK - the aeroplane's own reflection draws the same without the whole scene's matrix walk (the page in node)");
  let R = null; const storage = { 'flydiy.wip': fs.readFileSync(path.join(ROOT, 'builds/cessna172r_2026-11-08.json'), 'utf8') };
  const P = await openPage({ quiet: true, storage, query: '', hooks: { afterScript(n, P) { if (n === 'src/viewer/gfx_settings.js') P.win.GFX.set('preset', 'gamer'); },
    beforeScript(n, P) { if (n === 'src/viewer/app.js') Object.defineProperty(P.win, 'FLYDIY_RENDERER', { configurable: true, get: () => R, set: v => { R = v; } }); } } });
  const W = P.win; await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000); W.document.getElementById('bGo').click();
  await P.until(() => { const T = W.FLYDIY_TRIPS, t = T && T[T.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); }, 900000);
  const def = W.WATER.hull.walk; const FP = W.FLIGHT_PROBE, w = FP.world(), x = +opt('x', 974), z = +opt('z', -3165), WT = W.WATER, H = WT.hull;
  const y = Math.max(w.waterH ? w.waterH(x, z) : -1e9, w.terrainH(x, z));
  await FP.place({ at: [x, y + 25, z] }); await P.frames(30);
  const r0 = WT.hullRender, rb = R.renderBufferDirect; let lastDrawn = new Set(), log = null, same = 0, n = 0, moved = 0, diff = [], tA = [], tB = [], prev = null, draws = 0, nudged = 0, caught = { plane: 0, lights: 0 }, tried = { plane: 0, lights: 0 };
  R.renderBufferDirect = function (cam, s, g, m, o) { if (log) log.push([o.uuid, m.uuid, Array.from(o.modelViewMatrix.elements), Array.from(o.matrixWorld.elements)]); return rb.apply(this, arguments); };
  const lights = () => { const o = []; for (const c of (H.scene || { children: [] }).children) if (c.isLight) o.push(c.uuid, ...c.matrixWorld.elements, ...(c.target ? c.target.matrixWorld.elements : [])); return o; };
  WT.hullRender = function (T3, r, scene, cam, wy, root, o) {
    H.scene = scene; H.walk = false; const um = root.updateMatrixWorld, fault = SELF ? (n % 2 ? 'lights' : 'plane') : null;
    // what the frame has not yet brought up to date: one drawn part of the aeroplane and one light, 1 cm one way and back the next frame
    const sg = n % 2 ? -0.01 : 0.01; let part = null; root.traverse(q => { if (!part && q !== root && q.matrixAutoUpdate && lastDrawn.has(q.uuid)) part = q; });
    const lamp = scene.children.find(c => c.isLight && c.matrixAutoUpdate); if (part && lamp) { part.position.x += sg; lamp.position.x += sg; nudged++; }
    const lampsUm = []; if (fault === 'plane') root.updateMatrixWorld = () => {}; if (fault === 'lights') for (const c of scene.children) if (c.isLight) { lampsUm.push(c); c.updateMatrixWorld = () => {}; }
    log = []; let t = ms(); const a = r0.apply(this, arguments), dA = ms() - t; const A = log, LA = lights(); if (fault === 'plane') delete root.updateMatrixWorld; if (root.updateMatrixWorld !== um) root.updateMatrixWorld = um; for (const c of lampsUm) delete c.updateMatrixWorld;
    H.walk = true; log = []; t = ms(); r0.apply(this, arguments); const dB = ms() - t; const B = log, LB = lights(); log = null; H.walk = false;
    if (A.length) { lastDrawn = new Set(A.map(q => q[0])); n++; tA.push(dA); tB.push(dB); draws = A.length; const eq = JSON.stringify(A) === JSON.stringify(B) && JSON.stringify(LA) === JSON.stringify(LB); if (fault) { tried[fault]++; if (!eq) caught[fault]++; } if (eq) same++; else if (diff.length < 3) diff.push('frame ' + n + ': ' + A.length + ' / ' + B.length + ' draws, first different ' + A.findIndex((q, i) => JSON.stringify(q) !== JSON.stringify(B[i])));
      const p = A[0][3].slice(12, 15).join(); if (prev !== null && p !== prev) moved++; prev = p; }
    return a; };
  const e0 = (P.errors || []).length;
  await P.frames(90);
  WT.hullRender = r0; R.renderBufferDirect = rb;
  row('1', n >= 30 && moved >= n * 0.8, 'the pass ran on ' + n + ' frames over water, the aeroplane moving on ' + moved + ', ' + draws + ' draws');
  row('2', n > 0 && same === n, 'the same objects, matrices and lights on ' + same + ' of ' + n + ' frames' + (diff.length ? ' - ' + diff.join(' ; ') : ''));
  if (SELF) { const ok = tried.plane > 5 && tried.lights > 5 && caught.plane >= tried.plane - 1 && caught.lights === tried.lights;
    console.log('  planted: the plane\'s update left out, caught ' + caught.plane + ' of ' + tried.plane + '; the lights\' left out, caught ' + caught.lights + ' of ' + tried.lights);
    console.log('GATE HULLWALK selftest: ' + (ok ? 'PASS (both faults caught)' : 'FAIL (a planted fault got through)')); process.exit(ok ? 0 : 1); }
  row('2b', nudged >= n - 2, 'a drawn part and a light were out of date before the pass on ' + nudged + ' of ' + n + ' frames');
  row('3', def === true && /hullwalk=1/.test(fs.readFileSync(path.join(ROOT, 'src/viewer/water.js'), 'utf8')), 'off by default, ?hullwalk=1 turns it on');
  console.log('  the pass alone, ms (median): ' + med(tA).toFixed(2) + ' short, ' + med(tB).toFixed(2) + " with three's whole walk");
  // (the node page's recording GL reports some of its own on any build - GATE FRAMECOST prints them too: those before the pass ever ran are not this gate's)
  const E = P.errors || [], kinds = {}; for (const e of E) { const k = String((e && e.message) || e).slice(0, 110); kinds[k] = (kinds[k] || 0) + 1; }
  const fresh = E.length - e0; row('4', fresh === 0, 'page errors during the pass: ' + (fresh || 'none') + ' (' + E.length + ' in all: ' + Object.entries(kinds).slice(0, 3).map(([k, v]) => v + ' x ' + k).join(' ; ') + ')');
  console.log('GATE HULLWALK: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS')); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('GATE HULLWALK: FAIL ' + (e && e.stack)); process.exit(1); });
