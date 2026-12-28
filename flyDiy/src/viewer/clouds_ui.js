// ============================================================
// THE CLOUDS' OWN PANEL (2026-09-20, the user: "we need a proper UI for the
// cloud layers, as well as some settings covering the range of capabilities,
// also in a clear UI accessible from the left option bar").
//
// One flyout on the flight rail (`clouds`), in the rail's own rows and pills
// (app.js hands them in, the way GRAPHICS mounts), over two kinds of state:
//   THE WEATHER - the day's: the low deck (cover, type; its base is the
//     dewpoint's, an override here), two upper decks (cover, type, base) and
//     the cirrus veil. Presets pick a whole sky. Saved with the day
//     (day_clock.js: flydiy.day carries the cloud fields since this panel).
//   THE LOOK AND THE COST - the march's dials the player may want: how the
//     cloud is drawn (resolution, quality), how it looks (detail, erosion,
//     the shadow's strength and softness, the depth of the underside), how it
//     moves (the drift), which sky (the seed). Saved as flydiy.clouds and
//     applied over CLOUDS.S at boot - the developer's F8 fold keeps every
//     other dial.
// Every row writes through the same setters the F8 fold and the WORLD editor
// use (CLOUDS.S, DAY_CLOCK.set, CLOUD_FIELD.upperWith), so the three agree.
// ============================================================
var CLOUDS_UI = (function () {
  'use strict';
  const W = typeof window !== 'undefined' ? window : {};
  const PREF = 'flydiy.clouds';
  // the dials this panel owns (a whitelist: what is saved and restored)
  const DIALS = ['detail', 'erodeK', 'shadow', 'shadowSoft', 'ambDepth', 'driftK', 'veil', 'veilKm', 'steps', 'lightSteps', 'seed', 'base'];
  const CL = () => (typeof CLOUDS !== 'undefined' ? CLOUDS : null);
  const S = () => (CL() ? CL().S : null);
  const CF = () => (typeof CLOUD_FIELD !== 'undefined' ? CLOUD_FIELD : null);
  const read = () => { try { return JSON.parse(W.localStorage.getItem(PREF) || 'null'); } catch (e) { return null; } };
  const save = () => { const s = S(); if (!s) return; const o = {}; for (const k of DIALS) o[k] = s[k]; try { W.localStorage.setItem(PREF, JSON.stringify(o)); } catch (e) {} };
  // apply(): the saved dials over CLOUDS.S (at boot, before the first frame draws)
  function apply() {
    const s = S(), o = read(); if (!s || !o) return;
    for (const k of DIALS) if (o[k] != null && isFinite(+o[k])) s[k] = +o[k];
  }
  // (WX-MENU 23 Dec: the sky presets went - the weather menu's presets are whole days, its clouds among them)
  // mount(host, H, ctx): H = { row, range, pills, note } the rail's helpers; ctx = { day: DAY_CLOCK, refresh }
  // WX-MENU (23 Dec): THE CLOUD LOOK, the developer's (DEV > cloud look). The decks, their types and the sky presets are the
  // WEATHER menu's now (weather_ui.js: low cloud, high cloud, their types and base - fields of the day); what stays here is
  // how this machine DRAWS a cloud - the veil, the look, the motion, the march's cost - and the low deck's base OVERRIDE
  // (a render dial: the climate keeps the dew point's base, which is why it left the player's menu).
  function mount(host, H, ctx) {
    const s = S();
    const head = txt => { const r = H.row(host, txt); r.classList.add('fsec'); return r; };
    if (!s) { H.note(host, 'This build has no cloud renderer.'); return; }
    const day = () => (ctx && ctx.day && ctx.day.day ? ctx.day.day() : null);
    head('low deck base');
    H.range(host, 'override', 0, 4000, 50, () => s.base, v => { s.base = v; save(); },
      v => v > 0 ? v + ' m' : 'the dew point\'s' + (day() ? ' (' + Math.round(day().cloudBase) + ' m)' : ''));
    head('cirrus veil');
    H.range(host, 'amount', 0, 2.5, 0.05, () => s.veil, v => { s.veil = v; save(); }, v => v > 0 ? v.toFixed(2) + '×' : 'off');
    H.range(host, 'height', 5, 12, 0.5, () => s.veilKm, v => { s.veilKm = v; save(); }, v => v.toFixed(1) + ' km');
    head('look');
    H.range(host, 'detail', 0, 0.8, 0.02, () => s.detail, v => { s.detail = v; save(); }, v => v.toFixed(2));
    H.range(host, 'erosion', 0.4, 1.6, 0.05, () => s.erodeK, v => { s.erodeK = v; save(); }, v => v.toFixed(2) + '×');
    H.range(host, 'underside depth', 0, 0.4, 0.01, () => s.ambDepth, v => { s.ambDepth = v; save(); }, v => v.toFixed(2));
    H.range(host, 'shadow', 0, 1, 0.05, () => s.shadow, v => { s.shadow = v; save(); }, v => v > 0 ? (v * 100).toFixed(0) + ' %' : 'off');
    H.range(host, 'shadow softness', 0.1, 1, 0.05, () => s.shadowSoft, v => { s.shadowSoft = v; save(); }, v => v.toFixed(2));
    head('motion');
    H.range(host, 'drift × wind', 0, 4, 0.1, () => s.driftK, v => { s.driftK = v; save(); }, v => v > 0 ? v.toFixed(1) + '×' : 'still');
    head('render');
    const G = W.GFX;
    if (G && G.get) H.pills(host, [['off', 'off'], ['half', 'half resolution'], ['full', 'full resolution']].map(p => ({ label: p[1], value: p[0] })),
      o => o.value === G.get().clouds, o => G.set('clouds', o.value));
    H.pills(host, [{ label: 'fast', value: 24 }, { label: 'standard', value: 48 }, { label: 'fine', value: 96 }], o => o.value === s.steps, o => { s.steps = o.value; save(); });
    H.pills(host, [{ label: 'light x3', value: 3 }, { label: 'light x5', value: 5 }, { label: 'light x8', value: 8 }], o => o.value === s.lightSteps, o => { s.lightSteps = o.value; save(); });
    const c = CL();
    if (c && c.baked) H.note(host, 'GPU ' + c.stats.gpuMs.toFixed(2) + ' ms a frame.');
  }
  const API = { PREFS: PREF, DIALS, mount, apply, save, read };
  if (typeof window !== 'undefined') { window.CLOUDS_UI = API; API.apply(); }   // the saved dials over CLOUDS.S, at load
  return API;
})();
