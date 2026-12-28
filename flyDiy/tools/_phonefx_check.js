#!/usr/bin/env node
// _phonefx_check.js - GATE PHONEFX (WS-052 + WS-091, MOBILE-LOOP 2, 29 Nov 2026): THE PHONE'S GLASS SHOWS, ITS PARTICLES ARE FEW.
// The user (the master register): WS-052 "Glass is barely visible when using the phone interface"; WS-091 "Remove or
// substantially reduce unnecessary particle effects on phones. Prefer slightly higher rendering resolution over particle
// effects, subject to mobile performance". Held here, in the page in node (tools/_page_node.js), the garage alone:
//   1. THE PHONE (?profile=phone): the studio bakes the panes their own reflections (a grey dome, STUDIO.GLASS_DOME) and
//      every pane mirrors it (material.envMap - aeroskin.js aeroSetGlassRoom), the metals keep the room's; a lost and
//      restored context re-bakes it (WS-051's path) and the panes take the new one; PROFILE fx 'few' and the dust made on
//      its few tier (dust.js TIERS.few); the render scale the preset's (0.5: the user's 10 Dec) while profile.js 'scale' is null.
//   2. THE SWITCHES on the phone: ?studioglass=0&fx=full&pscale=0.67 - no glass bake (the look before), the dust on the
//      preset's tier (laptop = phone), the render scale 0.67.
//   3. THE DESKTOP, untouched (?profile=desktop): fx 'full', no glass bake, no studio.
// Usage: node --max-old-space-size=8192 tools/_phonefx_check.js     (about 2 min; exit 1 on a failure)
// RE-PINNED 8 Dec (REDS; A0's PHONEFX row in h97-98): the user's 4f176f1f8 (4 Dec, "full render scale" - gfx_settings.js
// PRESETS: every preset scale 1, the laptop's 0.5 included) moved the phone's render scale: the phone profile reads the laptop
// preset and its 'scale' row is null, so the phone renders at the preset's 1 now. Row 1's meaning kept (null = the preset's,
// the preset named), its value 0.5 -> 1; ?pscale=0.67 still moves it. Nothing loosened.
// RESTATED 10 Dec (the user: "keep 50% resolution on the phone setting, and only for this one please"): the preset's 0.5 again, the phone with it.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
// (JOIN-PARITY, L40R: the Cub named through the load door, tools/_load_build.js - the page then loads it as its autosave, its own chain)
const FILE = require('./_load_build.js').VALIDATED.cub.build;
let bad = 0;
const ok = (c, s) => { console.log((c ? 'PASS ' : 'FAIL ') + s); if (!c) bad++; };
async function load(query) {
  const { openPage } = require('./_page_node.js');
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, FILE), 'utf8') }, query });
  const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  await P.until(() => !!W.CAGE_UI, 60000);
  await P.until(() => false, 3000);
  return P;
}
// the materials of a scene: the panes (aeroFinish 'glass') and the rest of the aeroplane's skin
function mats(S) {
  const glass = new Set(), other = new Set();
  if (S && S.traverse) S.traverse(o => {
    if (!o.isMesh) return;
    for (const m of (Array.isArray(o.material) ? o.material : [o.material])) {
      if (!m || !m.userData) continue;
      if (m.userData.aeroFinish === 'glass') glass.add(m); else if (m.userData.aeroskin && m.userData.env0 > 0) other.add(m);
    }
  });
  return { glass: [...glass], other: [...other] };
}
const near = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b));
(async () => {
  // 1. the phone
  let P = await load('profile=phone&world=none&fleet=0');
  let W = P.win;
  ok(!!(W.PROFILE && W.PROFILE.is('room', 'studio')), 'the phone profile (the studio room)');
  const GD = W.STUDIO && W.STUDIO.GLASS_DOME, GE = W.AEROSKIN && W.AEROSKIN.glassRoomEnv;
  ok(GD > 0 && W.STUDIO.glassDome === GD && !!GE && GE !== W.STUDIO.last.environment, 'the studio baked the panes their own reflections (STUDIO.glassDome ' + (W.STUDIO && W.STUDIO.glassDome) + ', GLASS_DOME ' + GD + '; a texture apart from the room\'s)');
  let M = mats(W.STUDIO && W.STUDIO.last);
  ok(M.glass.length > 0, 'the Cub stands with its panes (' + M.glass.length + ' glass materials)');
  ok(M.glass.every(m => m.envMap === GE), 'every pane mirrors the glass bake (material.envMap)');
  ok(M.other.length > 0 && M.other.every(m => m.envMap !== GE), 'the metals and the skin keep the room\'s (' + M.other.length + ' materials; the PHONE-1b look)');
  // the context lost and restored (WS-051's path): the glass bake goes with it and comes back NEW
  const cv = (W.FLYDIY_RENDERER && W.FLYDIY_RENDERER.domElement) || W.document.querySelector('canvas');
  const n0 = W.STUDIO.restores;
  if (cv && cv.dispatchEvent) { cv.dispatchEvent(new W.Event('webglcontextlost')); cv.dispatchEvent(new W.Event('webglcontextrestored')); await P.until(() => false, 500); }
  const GE2 = W.AEROSKIN.glassRoomEnv;
  ok(W.STUDIO.restores === n0 + 1 && !!GE2 && GE2 !== GE && M.glass.every(m => m.envMap === GE2), 'a restored context re-bakes the glass\'s reflections too, and the panes take the new one (canvas ' + !!cv + ', restores ' + n0 + ' -> ' + W.STUDIO.restores + ', new texture ' + (!!GE2 && GE2 !== GE) + ')');
  ok(W.PROFILE.get('fx') === 'few', 'PROFILE fx is few on the phone');
  let D = W.DUST_FX && W.DUST_FX.make();
  ok(!!(D && D.sys && D.sys.tierName === 'few' && D.sys.tier.puffs === W.DUST.TIERS.few.puffs), 'the dust is made on its few tier (' + (D && D.sys && D.sys.tierName) + ', ' + (D && D.sys && D.sys.tier.puffs) + ' puffs)');
  ok(W.GFX.get().preset === 'laptop' && W.GFX.get().scale === 0.5 && W.PROFILE.get('scale') == null, 'the render scale is the laptop preset\'s (' + W.GFX.get().preset + ' ' + W.GFX.get().scale + '; the user\'s 10 Dec) while profile.js scale is null');
  try { P.close(); } catch (e) {}
  // 2. the switches on the phone
  P = await load('profile=phone&world=none&fleet=0&studioglass=0&fx=full&pscale=0.67');
  W = P.win;
  M = mats(W.STUDIO && W.STUDIO.last);
  ok(W.STUDIO.glassDome === 0 && !W.AEROSKIN.glassRoomEnv && M.glass.length > 0 && M.glass.every(m => !m.envMap), '?studioglass=0: no glass bake, the panes on the room\'s reflections (the look before)');
  D = W.DUST_FX && W.DUST_FX.make();
  ok(W.PROFILE.get('fx') === 'full' && !!(D && D.sys && D.sys.tierName === 'phone'), '?fx=full: the dust on the preset\'s tier (' + (D && D.sys && D.sys.tierName) + ')');
  ok(W.GFX.get().scale === 0.67, '?pscale=0.67: the render scale ' + W.GFX.get().scale);
  try { P.close(); } catch (e) {}
  // 3. the desktop, untouched
  P = await load('profile=desktop&world=none&fleet=0');
  W = P.win;
  ok(W.PROFILE.get('fx') === 'full' && !W.AEROSKIN.glassRoomEnv && W.AEROSKIN.glassRoomK === 1 && !(W.STUDIO && W.STUDIO.last), 'the desktop: fx full, no glass bake, no studio');
  try { P.close(); } catch (e) {}
  console.log('GATE PHONEFX: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS'));
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error('_phonefx_check: ' + (e && e.stack || e)); console.log('GATE PHONEFX: FAIL (threw)'); process.exit(1); });
