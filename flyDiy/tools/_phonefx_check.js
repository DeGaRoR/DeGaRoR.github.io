#!/usr/bin/env node
// _phonefx_check.js - GATE PHONEFX (WS-052 + WS-091, MOBILE-LOOP 2, 29 Nov 2026): THE PHONE'S GLASS SHOWS, ITS PARTICLES ARE FEW.
// The user (the master register): WS-052 "Glass is barely visible when using the phone interface"; WS-091 "Remove or
// substantially reduce unnecessary particle effects on phones. Prefer slightly higher rendering resolution over particle
// effects, subject to mobile performance". Held here, in the page in node (tools/_page_node.js), the garage alone:
//   1. THE PHONE (?profile=phone): the studio raises the panes' reflection alone (STUDIO.glassK = STUDIO.GLASS_K, every
//      pane's envMapIntensity = its env0 x the room's factor x that K - aeroskin.js aeroSetGlassRoom), the metals as they
//      were (no non-glass material carries the K); PROFILE fx 'few' and the dust made on its few tier (dust.js TIERS.few);
//      the render scale the preset's (0.5) while profile.js 'scale' is null.
//   2. THE SWITCHES on the phone: ?studioglass=1&fx=full&pscale=0.67 - the panes at K 1 (the look before), the dust on
//      the preset's tier (laptop = phone), the render scale 0.67.
//   3. THE DESKTOP, untouched (?profile=desktop): fx 'full', the room's glass factor 1, no studio.
// Usage: node --max-old-space-size=8192 tools/_phonefx_check.js     (about 2 min; exit 1 on a failure)
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const FILE = 'builds/cub_2026-09-20_corrected.json';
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
  const K = W.STUDIO && W.STUDIO.GLASS_K;
  ok(K > 1 && W.STUDIO.glassK === K && W.AEROSKIN.glassRoomK === K, 'the studio set the room\'s glass factor (STUDIO.glassK ' + (W.STUDIO && W.STUDIO.glassK) + ', AEROSKIN ' + (W.AEROSKIN && W.AEROSKIN.glassRoomK) + ', GLASS_K ' + K + ')');
  let M = mats(W.STUDIO && W.STUDIO.last);
  ok(M.glass.length > 0, 'the Cub stands with its panes (' + M.glass.length + ' glass materials)');
  const envF = M.other.length ? M.other[0].envMapIntensity / M.other[0].userData.env0 : 1;
  ok(M.glass.every(m => near(m.envMapIntensity, m.userData.env0 * envF * K)), 'every pane reflects at env0 x the room (' + envF.toFixed(3) + ') x K ' + K + ' (' + M.glass.map(m => (m.envMapIntensity / m.userData.env0).toFixed(3)).join(', ') + ')');
  ok(M.other.length > 0 && M.other.every(m => near(m.envMapIntensity, m.userData.env0 * envF)), 'the metals and the skin keep the room\'s factor alone (' + M.other.length + ' materials; the PHONE-1b look)');
  ok(W.PROFILE.get('fx') === 'few', 'PROFILE fx is few on the phone');
  let D = W.DUST_FX && W.DUST_FX.make();
  ok(!!(D && D.sys && D.sys.tierName === 'few' && D.sys.tier.puffs === W.DUST.TIERS.few.puffs), 'the dust is made on its few tier (' + (D && D.sys && D.sys.tierName) + ', ' + (D && D.sys && D.sys.tier.puffs) + ' puffs)');
  ok(W.GFX.get().scale === 0.5 && W.PROFILE.get('scale') == null, 'the render scale is the preset\'s (' + W.GFX.get().scale + ') while profile.js scale is null');
  try { P.close(); } catch (e) {}
  // 2. the switches on the phone
  P = await load('profile=phone&world=none&fleet=0&studioglass=1&fx=full&pscale=0.67');
  W = P.win;
  M = mats(W.STUDIO && W.STUDIO.last);
  ok(W.STUDIO.glassK === 1 && M.glass.length > 0 && M.glass.every(m => near(m.envMapIntensity / m.userData.env0, M.other.length ? M.other[0].envMapIntensity / M.other[0].userData.env0 : 1)), '?studioglass=1: the panes at the room\'s factor alone (the look before)');
  D = W.DUST_FX && W.DUST_FX.make();
  ok(W.PROFILE.get('fx') === 'full' && !!(D && D.sys && D.sys.tierName === 'phone'), '?fx=full: the dust on the preset\'s tier (' + (D && D.sys && D.sys.tierName) + ')');
  ok(W.GFX.get().scale === 0.67, '?pscale=0.67: the render scale ' + W.GFX.get().scale);
  try { P.close(); } catch (e) {}
  // 3. the desktop, untouched
  P = await load('profile=desktop&world=none&fleet=0');
  W = P.win;
  ok(W.PROFILE.get('fx') === 'full' && W.AEROSKIN.glassRoomK === 1 && !(W.STUDIO && W.STUDIO.last), 'the desktop: fx full, the room\'s glass factor 1, no studio');
  try { P.close(); } catch (e) {}
  console.log('GATE PHONEFX: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS'));
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error('_phonefx_check: ' + (e && e.stack || e)); console.log('GATE PHONEFX: FAIL (threw)'); process.exit(1); });
