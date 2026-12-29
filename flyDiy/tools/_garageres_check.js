#!/usr/bin/env node
// _garageres_check.js - GATE GARAGERES (MOBILE-LOOP 6, 30 Nov 2026): THE GARAGE NEVER DROPS ITS RESOLUTION, ON THE DESKTOP TOO.
// The user via A0, 30 Nov: "don't downgrade the garage resolution in any case" (the phone, MOBILE-LOOP 5 - GATE PHONETRIP's
// rows), then: the garage stays at full resolution everywhere, the desktop included; only the flight scales down by preset (the
// laptop 0.5, potato 0.67, retro 0.85 no longer lower the garage). Held here, in the page in node (tools/_page_node.js), the
// desktop page (?profile=desktop&gfx=laptop):
//   1. the garage: the canvas's pixel ratio of today (min(devicePixelRatio, 1.75), app.js) and the resolve's draw scale 1
//      (FLYDIY_AA.report().drawScale) while the GFX scale is the preset's 0.5 - and after the preset is changed IN the garage
//      (potato 0.67, retro 0.85: GFX.apply runs there);
//   2. the flight (#bGo, the roll-out): drawn at the preset's scale (retro 0.85); the preset changed in flight (laptop) - 0.5;
//   3. the way back (#bHangar2): the garage at 1 again, the GFX scale still the flight's 0.5.
// NEGATIVE-VERIFIED: with app.js's GARAGE_FULL false the garage rows fail (draw scale 0.5 / 0.67 / 0.85).
// RE-PINNED 8 Dec (REDS, Perf Lead's report): the user's own 4f176f1f8 (4 Dec, "USER 4 Dec: full render scale") set scale 1 on
// every preset, so no preset lowers the flight any more and these rows' 0.5 / 0.67 / 0.85 came from the presets that no longer
// bring them. The render scale is still the player's own option (gfx_settings.js OPTIONS 'scale': 100 / 85 / 75 / 67 / 50 %),
// so the same rows now take the scale from the player's pick (GFX.set('scale', v)) instead of a preset: the garage at 1 while
// the pick is 0.5 / 0.67 / 0.85, the flight at the pick (0.85, then 0.5 picked in flight), the way back at 1. One row added:
// the laptop preset itself carries the user's full scale (1) at boot. NEGATIVE-VERIFIED again (8 Dec, the box): with app.js's
// GARAGE_FULL false the 4 garage rows fail (draw scale 0.5 / 0.67 / 0.85 / 0.5), the flight rows pass.
// RESTATED 10 Dec (the user: "keep 50% resolution on the phone setting, and only for this one please"): the laptop preset (0 Phone)
// carries 0.5 again, so the boot row says 0.5 and one garage row is added: the garage at 1 on the preset's OWN 0.5, nothing picked.
// Usage: node --max-old-space-size=8192 tools/_garageres_check.js     (several minutes; exit 1 on a failure)
'use strict';
const V_MAX = 900000;
let bad = 0;
const ok = (c, s) => { console.log((c ? 'PASS ' : 'FAIL ') + s); if (!c) bad++; };
const inShed = W => !!(W.document.body && W.document.body.classList && W.document.body.classList.contains('mode-ws'));
const trips = W => W.FLYDIY_TRIPS || [];
const lastTrip = W => { const L = trips(W); return L[L.length - 1] || null; };
const rep = W => (W.FLYDIY_AA && W.FLYDIY_AA.report ? W.FLYDIY_AA.report() : null);
(async () => {
  const { openPage } = require('./_page_node.js');
  const P = await openPage({ quiet: true, query: 'profile=desktop&gfx=laptop', workers: /sim_host\.js/ });
  const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone' && inShed(W), V_MAX);
  await P.until(() => false, 3000);
  const garage = async what => {
    await P.frames(5);
    const R = W.FLYDIY_RENDERER, A = rep(W), pr = R && R.getPixelRatio ? R.getPixelRatio() : NaN, want = Math.min(W.devicePixelRatio || 1, 1.75), g = W.GFX.get();
    ok(inShed(W) && Math.abs(pr - want) < 1e-6 && !!A && A.drawScale === 1 && g.scale < 1, 'the garage keeps its resolution ' + what + ' (pixel ratio ' + pr + ' of ' + want + ', draw scale ' + (A && A.drawScale) + ', the GFX scale ' + g.scale + ' on ' + g.preset + ', buffer ' + (A && A.buf) + ')');
  };
  const flight = async (what, want) => {
    await P.frames(5);
    const A = rep(W), g = W.GFX.get();
    ok(!inShed(W) && !!A && A.drawScale === want && g.scale === want, 'the flight draws at the picked scale ' + what + ' (draw scale ' + (A && A.drawScale) + ', the GFX scale ' + g.scale + ' on ' + g.preset + ', buffer ' + (A && A.buf) + ')');
  };
  ok(W.PROFILE && W.PROFILE.name === 'desktop' && W.GFX.get().preset === 'laptop', 'the desktop page on the laptop preset (' + (W.PROFILE && W.PROFILE.name) + ', ' + W.GFX.get().preset + ')');
  ok(W.GFX.get().scale === 0.5, 'the laptop preset (0 Phone) carries the user\'s 50 % (USER 10 Dec; the GFX scale ' + W.GFX.get().scale + ')');
  await garage('at boot, on the preset\'s own 50 %');
  W.GFX.set('scale', 0.5);
  await garage('at boot, the player\'s 50 % picked');
  for (const s of [0.67, 0.85]) { W.GFX.set('scale', s); await garage('after the player picked ' + s + ' in it'); }
  // the flight
  const n0 = trips(W).length;
  W.document.getElementById('bGo').click();
  const out = await P.until(() => { const t = lastTrip(W); return trips(W).length > n0 && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'; }, V_MAX);
  ok(out && !inShed(W), 'Fly rolls out (the flight)');
  await flight('(the player\'s 0.85)', 0.85);
  W.GFX.set('scale', 0.5);
  await flight('after the player picked 0.5 in flight', 0.5);
  // the way back
  const b = W.document.getElementById('bHangar2'); if (b) b.click();
  const back = await P.until(() => inShed(W) && W.BOOT.state === 'gone', V_MAX);
  ok(!!b && back, 'the way back (#bHangar2) reaches the garage');
  await garage('after the way back');
  try { P.close(); } catch (e) {}
  console.log('GATE GARAGERES: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS'));
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error('_garageres_check: ' + (e && e.stack || e)); console.log('GATE GARAGERES: FAIL (threw)'); process.exit(1); });
