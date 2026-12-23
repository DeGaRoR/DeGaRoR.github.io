// ============================================================
// THE WEATHER MENU (WX-MENU, 23 Dec 2026) - one section, both rails (the flight's SKY & WORLD, the shed's sky).
//
// THE USER (23 Dec ~03:00): "The weather menu needs a revamp too. Now it is very confusing, with lot of options seeming
// to mean the same. ... 1. Preset version ... They set all parameters. 2. The fine sliders, which get the original
// setting from the preset (they stay in sync). ... Clear groups, no more sliders than needed, clear labels and no
// subtext." (~03:15) "use the existing ones such as drizzle on the hills (all this group), and add new ones ... several
// nights ... a few calm wind days ... the perfect golden evening no wind showcase evening, that we will use for loading
// ... Some proper dawn ... A few covered weather's too. And keep the ability to load individual story days." (~03:25)
// "New sliders for what can't be set today". (~03:35) "add a weather import export in json please".
//
// It replaces three panels that each had presets (the day's conditions select, the weather's presets and the season's
// moments, the clouds' sky pills, the clock's sun pills): 5 families, ~45 rows, several names for one thing. Now:
//   THE PRESETS   whole days: each sets EVERY weather field below AND the hour (a clock hour or a sun height); it
//                 keeps the date (one exception: the moonlit night goes to the next full moon), the clock's rate and
//                 the sky's seed. The season's moments are here as presets: the crafted day's weather at that hour.
//   THE SLIDERS   one row = one field of the day's declared spec (DAY.set), never a derived number; a MACRO only where
//                 the climate ties fields together (the wind aloft: its speed factor and its turn; the mixing height:
//                 the column's shape and depth). The climate derives the rest (the base from the dew point, the haze,
//                 the fog's burn-off, the thermals' tops) and the "now" line says what it derived.
//   IN SYNC       a preset moves the sliders (they read the day); a slider touched lights "custom". THE VALUES are
//                 one format for the presets, the sliders, export and import (valuesOf / patchOf), so a preset
//                 round-trips through the sliders by construction - GATE WXMENU holds it, with the hour.
//   A STORY DAY   (the career's crafted days, played in the sandbox): the plan runs the weather hour by hour; the
//                 sliders SHOW the plan's own values (day.eff()), and touching one takes the plan's current values
//                 over as the sandbox's own (the plan goes off) - before, the sliders wrote the sandbox's hidden spec
//                 under the plan and nothing changed (the user's "the influence is strange").
// Every write goes through DAY_CLOCK.set, so both rails, the F8 fold, the URL and the saved day say the same thing.
// What left this menu: the clouds' render and look dials (DEV > cloud look; GRAPHICS keeps the clouds' quality), the
// low deck's base override (F8), the mud pills (DEV > overlays), the clock's sun pills (the hour and a preset do it).
// ============================================================
var WEATHER_UI = (function () {
  'use strict';
  const KT = 0.514444;
  const FORMAT = 'flydiy-weather', VERSION = 1;
  const TYPES = ['st', 'sc', 'cuh', 'cu', 'cb', 'ac', 'as'];
  const TYPE_WORD = { st: 'stratus', sc: 'stratocumulus', cuh: 'fair cumulus', cu: 'cumulus', cb: 'cumulonimbus', ac: 'altocumulus', as: 'altostratus' };
  const TYPE_ALT = { st: 400, sc: 1500, cuh: 1200, cu: 1200, cb: 1000, ac: 3500, as: 4000 };   // CLOUD_FIELD.TYPES[t].alt, read live when loaded
  const typeAlt = t => (typeof CLOUD_FIELD !== 'undefined' && CLOUD_FIELD.TYPES && CLOUD_FIELD.TYPES[t] ? CLOUD_FIELD.TYPES[t].alt : TYPE_ALT[t] || 3500);
  const COMPASS = [['N', 0], ['NE', 45], ['E', 90], ['SE', 135], ['S', 180], ['SW', 225], ['W', 270], ['NW', 315]];
  const deg = v => (((+v % 360) + 360) % 360);
  const cardinal = d => COMPASS.reduce((b, c) => { let e = Math.abs(deg(d) - c[1]); e = Math.min(e, 360 - e); return e < b.e ? { e, s: c[0] } : b; }, { e: 999, s: '' }).s;
  const hhmm = h => { const m = Math.round((((h % 24) + 24) % 24) * 60) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  const pct = v => (v * 100).toFixed(0) + ' %';

  // ---- THE SCRIPTS' CONDITIONS (#selCond, kept as they were): the rigs, the benches and the flight scripts press the
  // hidden select with these keys (perf_bench and flight_script 'calm', a script's weather step 'gale'...), and each
  // writes the wind and the air ONLY - the hour and the clouds untouched - so a bench measured last week measures the
  // same sky today. The menu never presses it: its presets (below) are whole days. 'showcase' is the game's day.
  const CONDS = [
    { k: 'showcase', label: 'Showcase evening', day: typeof DAY_CLOCK !== 'undefined' ? DAY_CLOCK.GAME_DAY : null },
    { k: 'calm', label: 'calm',
      day: { wind: null, oatC: null, qnhPa: null, dewC: null, diurnalC: null, lapse: null, mixH: null, inversion: null, storm: null } },
    { k: 'breeze', label: 'light breeze',
      day: { wind: { kts: 8, dirDeg: 250, gust: 0.15, refH: 10, breeze: 1 }, oatC: null, qnhPa: null, dewC: null,
             diurnalC: null, lapse: null, mixH: null, inversion: null, storm: null } },
    { k: 'ridge', label: 'ridge day',
      day: { wind: { kts: 20, dirDeg: 270, gust: 0.3, refH: 10, terrain: 1, aloftK: 1.25, veerDeg: 15 },
             oatC: 12, qnhPa: 101800, dewC: 3, diurnalC: null, lapse: null, mixH: null, inversion: null, storm: null } },
    { k: 'thermal', label: 'thermal day',
      day: { wind: { kts: 7, dirDeg: 200, gust: 0.25, refH: 10, terrain: 0.7, thermals: 1 },
             oatC: 24, qnhPa: 101600, dewC: 8, diurnalC: 11, lapse: 'mixed', mixH: 1900,
             inversion: { dT: 3, thick: 200 }, cloudCover: 0.35, cloudType: 'cu', storm: null } },
    { k: 'hot', label: 'hot and high',
      day: { wind: { kts: 5, dirDeg: 210, gust: 0.35, refH: 10 }, oatC: 35, qnhPa: 100800, dewC: 12,
             diurnalC: null, lapse: null, mixH: null, inversion: null, storm: null } },
    { k: 'front', label: 'a front',
      day: { wind: { kts: 12, dirDeg: 190, gust: 0.35, refH: 10, terrain: 0.6 }, oatC: 17, qnhPa: 101000, dewC: 13,
             diurnalC: null, lapse: null, mixH: null, inversion: null, stormIn: 3600 } },
    { k: 'gale', label: 'gale',
      day: { wind: { kts: 35, dirDeg: 245, gust: 0.5, refH: 10, terrain: 1, aloftK: 1.3, veerDeg: 20 },
             oatC: 9, qnhPa: 99200, dewC: 7, diurnalC: null, lapse: null, mixH: null, inversion: null, storm: null } },
  ];

  // ---- THE SLIDERS: one table, the panel and the gate read it ---------------------------------------------------------
  // k: the values' key; g: the group; lo / hi / step: the range (every value lives on this grid); kind: range | pills | select
  // off(v): the row is shown but has nothing to set (a deck with no cover, a front with none) - the gate skips it there
  const SLIDERS = [
    { k: 'speed',    g: 'wind',   label: 'speed',       lo: 0, hi: 45, step: 0.5, def: 0, fmt: v => (v > 0 ? v.toFixed(v % 1 ? 1 : 0) + ' kt' : 'calm') },
    { k: 'from',     g: 'wind',   label: 'from',        lo: 0, hi: 359, step: 1, def: 250, fmt: v => String(deg(v)).padStart(3, '0') + '° ' + cardinal(v) },
    { k: 'gusts',    g: 'wind',   label: 'gusts',       lo: 0, hi: 1, step: 0.05, def: 0, fmt: v => (v > 0 ? '±' + pct(v) : 'steady') },
    { k: 'aloft',    g: 'wind',   label: 'aloft',       lo: 1, hi: 1.5, step: 0.05, def: 1, fmt: v => (v > 1 ? '×' + v.toFixed(2) + ', veers ' + aloftVeer(v) + '°' : 'as below') },
    { k: 'hills',    g: 'wind',   label: 'hills',       lo: 0, hi: 1, step: 0.1, def: 0, fmt: v => (v > 0 ? pct(v) : 'off') },
    { k: 'thermals', g: 'wind',   label: 'thermals',    lo: 0, hi: 1, step: 0.1, def: 0, fmt: v => (v > 0 ? pct(v) : 'off') },
    { k: 'breeze',   g: 'wind',   label: 'sea breeze',  lo: 0, hi: 1, step: 0.1, def: 0, fmt: v => (v > 0 ? pct(v) : 'off') },
    { k: 'temp',     g: 'air',    label: 'temperature', lo: -25, hi: 40, step: 1, def: 15, fmt: v => v.toFixed(0) + ' °C' },
    { k: 'dew',      g: 'air',    label: 'dew point',   lo: -30, hi: 30, step: 1, def: 5, fmt: (v, V) => v.toFixed(0) + ' °C · base ' + baseOf(V) },
    { k: 'qnh',      g: 'air',    label: 'pressure',    lo: 960, hi: 1045, step: 1, def: 1013, fmt: v => v.toFixed(0) + ' hPa' },
    { k: 'swing',    g: 'air',    label: 'day swing',   lo: 0, hi: 18, step: 1, def: 0, fmt: v => (v > 0 ? '±' + (v / 2).toFixed(1) + ' °C' : 'steady') },
    { k: 'mix',      g: 'air',    label: 'mixing height', lo: 0, hi: 3500, step: 100, def: 0, fmt: v => (v > 0 ? v.toFixed(0) + ' m' : 'standard air') },
    { k: 'lid',      g: 'air',    label: 'lid',         lo: 0, hi: 8, step: 0.5, def: 0, off: V => !(V.mix > 0), fmt: v => (v > 0 ? '+' + v.toFixed(1) + ' °C' : 'none') },
    { k: 'low',      g: 'clouds', label: 'low cloud',   lo: 0, hi: 1, step: 0.01, def: 0, fmt: v => (v > 0 ? pct(v) : 'clear') },
    { k: 'lowType',  g: 'clouds', label: 'low type',    kind: 'select', opts: TYPES, def: 'cu', off: V => !(V.low > 0), fmt: v => TYPE_WORD[v] || v },
    { k: 'high',     g: 'clouds', label: 'high cloud',  lo: 0, hi: 1, step: 0.01, def: 0, fmt: v => (v > 0 ? pct(v) : 'clear') },
    { k: 'highType', g: 'clouds', label: 'high type',   kind: 'select', opts: TYPES, def: 'ac', off: V => !(V.high > 0), fmt: v => TYPE_WORD[v] || v },
    { k: 'highBase', g: 'clouds', label: 'high base',   lo: 500, hi: 9000, step: 20, def: 0, off: V => !(V.high > 0), fmt: v => v.toFixed(0) + ' m' },
    { k: 'vis',      g: 'visibility', label: 'visibility', lo: 1.6, hi: 10, step: 0.05, def: 2.5, fmt: v => visKm(v) },
    { k: 'fog',      g: 'visibility', label: 'fog',     lo: 0, hi: 1, step: 0.05, def: 0, fmt: v => (v > 0 ? pct(v) : 'none') },
    { k: 'fogWhere', g: 'visibility', label: 'fog lies', kind: 'pills', opts: ['low', 'sea'], def: 'low', off: V => !(V.fog > 0), fmt: v => (v === 'sea' ? 'on the sea' : 'in the valleys') },
    { k: 'rain',     g: 'visibility', label: 'rain',    lo: 0, hi: 1, step: 0.05, def: 0, fmt: v => (v > 0 ? pct(v) : 'none') },
    { k: 'aurora',   g: 'visibility', label: 'aurora',  lo: 0, hi: 9, step: 0.5, def: 0, fmt: v => (v > 0 ? 'Kp ' + v.toFixed(1) : 'none') },
    { k: 'front',    g: 'front',  label: 'front',       kind: 'pills', opts: [0, 1], def: 0, fmt: v => (v ? 'a cold front' : 'none') },
    { k: 'frontIn',  g: 'front',  label: 'arrives',     lo: -4, hi: 6, step: 0.5, def: 1, off: V => !V.front, fmt: v => (v > 0 ? 'in ' + v.toFixed(1) + ' h' : v < 0 ? (-v).toFixed(1) + ' h ago' : 'now') },
    { k: 'strength', g: 'front',  label: 'strength',    lo: 0.2, hi: 1, step: 0.1, def: 1, off: V => !V.front, fmt: v => pct(v) },
  ];
  const BY = {}; for (const s of SLIDERS) BY[s.k] = s;
  const GROUPS = ['wind', 'air', 'clouds', 'visibility', 'front'];
  const DEF = {}; for (const s of SLIDERS) DEF[s.k] = s.def;
  const aloftVeer = v => Math.round(60 * (v - 1));
  const visKm = t => { const km = 375 / (t * t); return km >= 60 ? '60+ km' : km >= 10 ? km.toFixed(0) + ' km' : km.toFixed(1) + ' km'; };
  // the base the dew point gives (125 m per degree of spread, the climate's own law - 07_day.js), said beside the dew point
  const baseOf = V => { const sp = Math.max(0, (V.temp != null ? V.temp : 15) - (V.dew != null ? V.dew : 5)); return Math.round(sp * 125 / 10) * 10 + ' m'; };
  // a value onto its slider's grid (and its range); a select / pills value onto its options
  function snap(k, v) {
    const s = BY[k]; if (!s) return v;
    if (s.kind === 'select' || s.kind === 'pills') { return s.opts.some(o => o === v) ? v : (k === 'front' ? (v ? 1 : 0) : s.def); }
    let x = +v; if (!Number.isFinite(x)) x = s.def;
    if (k === 'highBase' && !(x > 0)) return 0;                      // 0 = the type's own height
    x = Math.min(s.hi, Math.max(s.lo, x));
    return +(Math.round((x - s.lo) / s.step) * s.step + s.lo).toFixed(6);
  }
  const full = V => { const o = {}; for (const s of SLIDERS) o[s.k] = snap(s.k, V && V[s.k] != null ? V[s.k] : s.def); return o; };

  // ---- VALUES <-> THE DAY ------------------------------------------------------------------------------------------
  // patchOf(V, utc): the whole declared weather as ONE DAY.set patch (the plan off). Every field is named, so a preset
  // leaves nothing of the previous day behind (before, the presets set wind and air only and the clouds stayed).
  function patchOf(V0, utcNow) {
    const V = full(V0);
    const wind = { kts: V.speed, dirDeg: V.from, gust: V.gusts, refH: 10 };
    if (V.hills > 0) wind.terrain = V.hills;
    if (V.thermals > 0) wind.thermals = V.thermals;
    if (V.breeze > 0) wind.breeze = V.breeze;
    if (V.aloft > 1) { wind.aloftK = V.aloft; wind.veerDeg = aloftVeer(V.aloft); }
    const up = V.high > 0 ? Object.assign({ cover: V.high, type: V.highType }, V.highBase > 0 ? { base: V.highBase } : {}) : null;
    return {
      plan: null, wind,
      oatC: V.temp, dewC: V.dew, qnhPa: V.qnh * 100, diurnalC: V.swing > 0 ? V.swing : null,
      lapse: V.mix > 0 ? 'mixed' : null, mixH: V.mix > 0 ? V.mix : null, inversion: V.lid > 0 ? { dT: V.lid, thick: 200 } : null,
      cloudCover: V.low, cloudType: V.lowType, cloudUpper: up ? [up] : null,
      turbidity: V.vis,
      fogHold: V.fog > 0 ? V.fog : null, fogWhere: V.fog > 0 ? V.fogWhere : null,
      rain: V.rain > 0 ? V.rain : null, auroraKp: V.aurora > 0 ? V.aurora : null,
      storm: V.front ? { at: (utcNow || 0) + V.frontIn * 3600, intensity: V.strength } : null,
    };
  }
  // valuesOf(day): what the sliders show - the EFFECTIVE spec (the plan's own values while a story day plays), on the grid
  function valuesOf(day) {
    if (!day) return full({});
    const e = day.eff ? day.eff() : (day.spec ? day.spec() : {});
    const w = e.wind || {};
    const kts = w.kts != null ? +w.kts : w.mps != null ? +w.mps / KT : 0;
    const up = Array.isArray(e.cloudUpper) && e.cloudUpper[0] && e.cloudUpper[0].cover > 0 ? e.cloudUpper[0] : null;
    const st = e.storm || null;
    return full({
      speed: kts, from: deg(w.dirDeg || 0), gusts: w.gust || 0, aloft: w.aloftK || 1,
      hills: w.terrain || 0, thermals: w.thermals || 0, breeze: w.breeze || 0,
      temp: e.oatC != null ? e.oatC : (day.oatC != null ? day.oatC : 15),
      dew: e.dewC != null ? e.dewC : (day.dewC != null ? day.dewC : 5),
      qnh: (e.qnhPa != null ? e.qnhPa : 101325) / 100, swing: e.diurnalC || 0,
      mix: e.lapse === 'mixed' ? (e.mixH != null ? e.mixH : 1200) : 0, lid: e.inversion ? (e.inversion.dT || 0) : 0,
      low: e.cloudCover != null ? e.cloudCover : 0.2, lowType: e.cloudType || 'cu',
      high: up ? up.cover : 0, highType: up ? up.type : 'ac', highBase: up && up.base != null ? up.base : 0,
      vis: e.turbidity != null ? e.turbidity : 2.5,
      fog: day.fogHold || 0, fogWhere: day.fogWhere === 'sea' ? 'sea' : 'low', rain: day.rain || 0, aurora: day.auroraKp || 0,
      front: st ? 1 : 0, frontIn: st ? ((st.at || 0) - (day.utc || 0)) / 3600 : 1, strength: st && st.intensity != null ? st.intensity : 1,
    });
  }
  const same = (A, B) => SLIDERS.every(s => (BY[s.k].off && BY[s.k].off(A) && BY[s.k].off(B)) || A[s.k] === B[s.k]);

  // ---- THE PRESETS ---------------------------------------------------------------------------------------------------
  // at: a local clock hour, or { sun: elevation°, rising } (the same light whatever the date). v: the values (the rest are
  // the defaults above). THE SEASON'S MOMENTS (FOREST-MIST 10 Nov) are the crafted day's weather at that hour, read once
  // off the plan (tools/wx_presets.js prints them) and kept here as values, so the sliders hold them exactly.
  const PRESETS = [
    // -- clear and calm. THE SHOWCASE EVENING (the user 23 Dec: "the perfect golden evening no wind showcase evening, that we
    // will use for loading, based on the golden evening ... with no wind but maybe a few clouds"): the golden evening's
    // air, the wind and the sea breeze gone, a few altocumulus high enough to keep the sun when the ground has lost it.
    // DAY_CLOCK.GAME_DAY is this preset on the game's date (the first boot's day); GATE WXMENU holds the two together.
    { k: 'showcase', g: 'clear', label: 'showcase evening', at: { sun: 6, rising: false },
      v: { speed: 0, from: 131, temp: 16, dew: 7, qnh: 1021, mix: 100, lowType: 'cuh', high: 0.14, highType: 'ac', highBase: 4200, vis: 2.8 } },
    // a proper dawn: the sun 1.5° under, the altocumulus at 4 km already in its light (red, then gold), the ground still blue
    { k: 'dawn', g: 'clear', label: 'dawn', at: { sun: -1.5, rising: true },
      v: { speed: 0, from: 90, temp: 8, dew: 5, qnh: 1020, mix: 100, lowType: 'cuh', high: 0.36, highType: 'ac', highBase: 4000, vis: 2.3 } },
    { k: 'bright', g: 'clear', label: 'calm and bright', at: 9.5,
      v: { speed: 0.5, from: 320, temp: 14, dew: 3, qnh: 1024, lowType: 'cuh', vis: 1.8 } },
    { k: 'fair', g: 'clear', label: 'still and fair', at: 13,
      v: { speed: 1.5, from: 200, thermals: 0.4, temp: 19, dew: 8, qnh: 1020, swing: 8, mix: 1300, lid: 2, low: 0.18, lowType: 'cuh', vis: 2.6 } },
    { k: 'thermal', g: 'clear', label: 'thermal day', at: 14, from: 'thermal-day',
      v: { speed: 6.5, from: 200, gusts: 0.25, hills: 0.7, thermals: 1, breeze: 0.8, temp: 22, dew: 8, qnh: 1018, mix: 1800, lid: 3, low: 0.36, vis: 3 } },
    { k: 'golden', g: 'clear', label: 'golden evening', at: 20.5, from: 'golden-evening',
      v: { speed: 0.5, hills: 0.4, thermals: 0.4, breeze: 0.8, temp: 16, dew: 7, qnh: 1021, mix: 100, lowType: 'cuh', aurora: 3 } },
    // -- grey (covered days)
    { k: 'overcast', g: 'grey', label: 'overcast calm', at: 11,
      v: { speed: 1, from: 160, temp: 14, dew: 10, qnh: 1016, mix: 100, low: 0.9, lowType: 'sc', vis: 2.8 } },
    { k: 'mild', g: 'grey', label: 'grey and mild', at: 15,
      v: { speed: 6, from: 200, gusts: 0.15, hills: 0.5, temp: 16, dew: 11, qnh: 1012, mix: 100, low: 0.8, lowType: 'sc', high: 0.4, highType: 'as', vis: 3 } },
    { k: 'ceiling', g: 'grey', label: 'low ceiling', at: 10,
      v: { speed: 4, from: 140, gusts: 0.1, hills: 0.5, temp: 12, dew: 11, qnh: 1010, mix: 100, low: 0.96, lowType: 'st', vis: 3.4, rain: 0.05 } },
    // -- fog and rain: the season's moments, its crafted days' weather at that hour (tools/wx_presets.js)
    { k: 'vfog', g: 'wet', label: 'valley fog, dawn', at: 6.5, from: 'valley-fog-autumn',
      v: { speed: 0.5, gusts: 0.05, hills: 0.5, thermals: 0.6, breeze: 0.9, temp: 13, dew: 12, qnh: 1019, mix: 100, low: 0.02, lowType: 'cuh', vis: 2.8, fog: 0.85 } },
    { k: 'mfog', g: 'wet', label: 'morning fog', at: 7, from: 'morning-fog',
      v: { speed: 0.5, from: 180, gusts: 0.05, hills: 0.4, thermals: 0.4, breeze: 1, temp: 13, dew: 10, qnh: 1022, mix: 100, low: 0.02, lowType: 'cuh', vis: 3, fog: 0.8, aurora: 1 } },
    { k: 'sfog', g: 'wet', label: 'sea fog', at: 8, from: 'sea-fog',
      v: { speed: 3.5, from: 225, gusts: 0.1, hills: 0.5, thermals: 0.4, breeze: 0.8, dew: 12, qnh: 1017, mix: 100, low: 0.4, lowType: 'st', vis: 3.2, fog: 1, fogWhere: 'sea' } },
    { k: 'drizzle', g: 'wet', label: 'drizzle on the hills', at: 12, from: 'grey-drizzle',
      v: { speed: 7, from: 145, gusts: 0.1, hills: 0.5, breeze: 0.1, dew: 11, qnh: 1014, mix: 100, low: 0.86, lowType: 'st', vis: 2.4, rain: 0.1 } },
    { k: 'after', g: 'wet', label: 'after the storm', at: 19, from: 'first-autumn-storm',
      v: { speed: 10.5, from: 270, gusts: 0.3, aloft: 1.3, hills: 1, thermals: 0.1, temp: 13, dew: 9, qnh: 1005, mix: 100, low: 0.42, lowType: 'sc', high: 0.2, highType: 'as', highBase: 3880, vis: 2.2, rain: 0.05, aurora: 2.5, front: 1, frontIn: -4 } },
    // -- wind and air (the sandbox's days of CLIMATE K2, now with their clouds, and the season's storm)
    { k: 'breeze', g: 'wind', label: 'light breeze', at: 15,
      v: { speed: 8, from: 250, gusts: 0.15, breeze: 1, low: 0.25, lowType: 'cuh' } },
    { k: 'ridge', g: 'wind', label: 'ridge day', at: 13,
      v: { speed: 20, from: 270, gusts: 0.3, aloft: 1.25, hills: 1, temp: 12, dew: 3, qnh: 1018, low: 0.45, lowType: 'sc', vis: 2.2 } },
    { k: 'hot', g: 'wind', label: 'hot and high', at: 15,
      v: { speed: 5, from: 210, gusts: 0.35, temp: 35, dew: 12, qnh: 1008, mix: 2500, low: 0.12, lowType: 'cu', vis: 3.6 } },
    { k: 'front', g: 'wind', label: 'a front coming', at: 15,
      v: { speed: 12, from: 190, gusts: 0.35, hills: 0.6, temp: 17, dew: 13, qnh: 1010, low: 0.5, lowType: 'cu', high: 0.4, highType: 'as', vis: 2.8, front: 1, frontIn: 1 } },
    { k: 'storm', g: 'wind', label: 'the storm', at: 14, from: 'the-storm',
      v: { speed: 13, from: 185, gusts: 0.35, aloft: 1.3, hills: 1, dew: 15, qnh: 1002, mix: 100, low: 0.92, lowType: 'sc', high: 0.76, highType: 'as', highBase: 3180, vis: 2.2, rain: 0.95, aurora: 2.5, front: 1, frontIn: 0 } },
    { k: 'gale', g: 'wind', label: 'gale', at: 12,
      v: { speed: 35, from: 245, gusts: 0.5, aloft: 1.3, hills: 1, temp: 9, dew: 7, qnh: 992, low: 0.7, lowType: 'sc', vis: 2.8, rain: 0.3 } },
    // -- night
    { k: 'blue', g: 'night', label: 'blue hour', at: { sun: -4, rising: false },
      v: { speed: 0, from: 131, temp: 13, dew: 7, qnh: 1021, mix: 100, lowType: 'cuh', vis: 2.2 } },
    { k: 'moon', g: 'night', label: 'moonlit night', at: 23.5, date: 'fullmoon',
      v: { speed: 1, from: 320, temp: 10, dew: 4, qnh: 1022, mix: 100, lowType: 'cuh', high: 0.12, highType: 'ac', vis: 1.9 } },
    { k: 'stars', g: 'night', label: 'starry night', at: 1,
      v: { speed: 0, from: 320, temp: 8, dew: 3, qnh: 1024, mix: 100, lowType: 'cuh', vis: 1.7 } },
    { k: 'cloudnight', g: 'night', label: 'overcast night', at: 23.5,
      v: { speed: 3, from: 160, temp: 11, dew: 9, qnh: 1013, mix: 100, low: 0.9, lowType: 'sc', vis: 2.8 } },
    { k: 'fognight', g: 'night', label: 'foggy night', at: 2,
      v: { speed: 0, from: 180, temp: 8, dew: 8, qnh: 1020, mix: 100, lowType: 'cuh', vis: 3, fog: 0.7 } },
    { k: 'aurora', g: 'night', label: 'aurora night', at: 23, from: 'aurora-night',
      v: { speed: 1.5, from: 295, gusts: 0.05, hills: 0.4, thermals: 0.4, breeze: 0.8, temp: 11, dew: 4, qnh: 1023, mix: 100, lowType: 'cuh', vis: 1.8, aurora: 6.5 } },
  ];
  const PRESET_GROUPS = [['clear', 'clear & calm'], ['grey', 'grey'], ['wet', 'fog & rain'], ['wind', 'wind & air'], ['night', 'night']];

  // ---- THE HOUR A PRESET SETS -----------------------------------------------------------------------------------------
  // on the day's own date, snapped to the hour slider's 5 minutes; a sun height that the date never reaches -> the nearest
  // THE LOCAL DATE (the island keeps ~8 h behind UT: on an evening the UT date is already tomorrow). DAY.set's localHours
  // counts from the day's UT date, so every hour this menu sets carries the local date with it (atLocal), and a sun
  // height is solved on the local date (refDay) - before, each evening set hopped a day on (the old hour slider too)
  const atLocal = (d, h) => ({ date: (d && (d.localDate || d.date)) || undefined, localHours: h });
  let refKey = null, refD = null;
  function refDay(day) {
    const ld = day && (day.localDate || day.date);
    if (!ld || typeof DAY === 'undefined' || !DAY.makeDay || !day.geo) return day;
    if (refKey !== ld + '|' + day.geo.lat + '|' + day.geo.lon) { refKey = ld + '|' + day.geo.lat + '|' + day.geo.lon; refD = DAY.makeDay({ date: ld }, day.geo); }
    return refD;
  }
  function hourOf(p, day0) {
    if (typeof p.at === 'number') return p.at;
    const day = refDay(day0);
    if (!day || !day.utcFor) return 12;
    let u = day.utcFor(p.at.sun, !!p.at.rising);
    if (u == null) u = p.at.rising ? day.sunriseUtc : day.sunsetUtc;
    if (u == null) return 12;
    const h = ((u / 3600 + (day.offsetH || 0)) % 24 + 24) % 24;
    return Math.round(h * 12) / 12;
  }
  // apply(CK, p): THE preset - the time first (one jump), then every weather field (the front against the new clock)
  function apply(CK, p) {
    if (!CK || !p) return;
    if (p.date === 'fullmoon' && CK.nextFullMoon) CK.nextFullMoon();
    const d = CK.day();
    const P = patchOf(p.v, d.utc); delete P.storm;
    CK.set(Object.assign(P, atLocal(d, hourOf(p, d))));
    const V = full(p.v); CK.set({ storm: V.front ? { at: CK.day().utc + V.frontIn * 3600, intensity: V.strength } : null });
  }
  // presetOf(day): the preset this day IS (every value, and its hour within the slider's 5 minutes), else null = custom
  function presetOf(day) {
    if (!day || (day.plan && day.planSpec)) return null;
    const V = valuesOf(day), h = day.localSeconds != null ? day.localSeconds / 3600 : null;
    for (const p of PRESETS) {
      if (!same(V, full(p.v))) continue;
      if (h != null && Math.abs(((h - hourOf(p, day)) + 36) % 24 - 12) > 2.6 / 60) continue;
      return p.k;
    }
    return null;
  }
  // dayOf(p, day): the preset as one day patch (app.js #selCond keeps its handler; ?preset links)
  // a CONDS entry (the scripts' keeper) as it always was: its day, a front's stormIn turned into an instant on the clock
  function dayOf(p, dayNow) {
    if (p && p.day) {
      const o = Object.assign({}, p.day);
      if (o.stormIn != null) { o.storm = { at: (dayNow ? dayNow.utc : 0) + o.stormIn, intensity: 1 }; delete o.stormIn; }
      return o;
    }
    return Object.assign(patchOf(p.v, dayNow ? dayNow.utc : 0), atLocal(dayNow, hourOf(p, dayNow)));
  }

  // ---- A STORY DAY: the season's crafted days, played in the sandbox -------------------------------------------------
  const plan = () => (typeof WEATHER_PLAN !== 'undefined' && typeof SOLAR !== 'undefined' && WEATHER_PLAN.BLOCKS) ? WEATHER_PLAN : null;
  function seasonDays(y) {
    const P = plan(); if (!P) return [];
    const out = [];
    for (const B of P.BLOCKS) {
      const j0 = SOLAR.jdn(y, +B.day1.slice(0, 2), +B.day1.slice(3, 5));
      (B.days || []).forEach((D, i) => { const c = SOLAR.civil(j0 + i);
        out.push({ block: B.id, idx: i, id: D.id, name: D.name, story: D.story, date: c.y + '-' + String(c.m).padStart(2, '0') + '-' + String(c.d).padStart(2, '0') }); });
    }
    return out;
  }
  // a crafted day as one set: the plan on, its date, the hour kept (or given)
  function playDay(CK, d, sd, h) {
    if (!CK || !sd) return;
    const hNow = d && d.localSeconds != null ? d.localSeconds / 3600 : 12;
    CK.set({ plan: { id: 'season' }, date: sd.date, localHours: h != null ? h : hNow, rate: 0 });
  }
  // a slider touched: under a story day, the plan's current values become the sandbox's own first (the takeover)
  function setValue(CK, k, v) {
    const d = CK.day(), V = valuesOf(d); V[k] = snap(k, v);
    CK.set(patchOf(V, d.utc));
  }

  // ---- EXPORT / IMPORT ---------------------------------------------------------------------------------------------
  function exportOf(day) {
    const o = { format: FORMAT, version: VERSION, date: day ? (day.localDate || day.date) : null,
                hour: day && day.localSeconds != null ? Math.round(day.localSeconds / 300) / 12 : null, values: valuesOf(day) };
    const p = presetOf(day); if (p) o.preset = p;
    return o;
  }
  // importOf(text) -> { ok, values, hour, date, why }: the format and version said, unknown keys ignored, every value
  // clamped onto its slider's grid, a type or a place outside the lists back to the default
  function importOf(text) {
    let j = null;
    try { j = typeof text === 'string' ? JSON.parse(text) : text; } catch (e) { return { ok: false, why: 'not JSON' }; }
    if (!j || typeof j !== 'object' || j.format !== FORMAT) return { ok: false, why: 'not a weather file' };
    if (!(+j.version >= 1) || +j.version > VERSION) return { ok: false, why: 'version ' + j.version + ' is not known' };
    const V = {}; const src = j.values && typeof j.values === 'object' ? j.values : {};
    for (const s of SLIDERS) if (Object.hasOwn(src, s.k)) V[s.k] = snap(s.k, src[s.k]);
    const hour = Number.isFinite(+j.hour) && j.hour !== null ? Math.round(Math.min(24, Math.max(0, +j.hour)) * 12) / 12 : null;
    const date = typeof j.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(j.date) ? j.date : null;
    return { ok: true, values: full(V), hour, date };
  }
  function applyImport(CK, r) {
    if (!CK || !r || !r.ok) return;
    const t = {}; if (r.hour != null) Object.assign(t, atLocal(CK.day(), r.hour)); if (r.date) t.date = r.date;
    const d = CK.day(); const P = patchOf(r.values, d.utc); delete P.storm;
    CK.set(Object.assign(P, t));
    CK.set({ storm: r.values.front ? { at: CK.day().utc + r.values.frontIn * 3600, intensity: r.values.strength } : null });
  }

  // ---- THE PANEL ---------------------------------------------------------------------------------------------------
  // mount(host, H, ctx): H = { row, range, pills, note, select, field, live? }; ctx = { day: DAY_CLOCK, refresh }
  function mount(host, H, ctx) {
    const CK = ctx && ctx.day;
    const refresh = () => { if (ctx && ctx.refresh) ctx.refresh(); };
    const head = txt => { const r = H.row(host, txt); r.classList.add('fsec'); return r; };
    const d = CK && CK.day ? CK.day() : null;
    if (!d) { H.note(host, 'This build has no clock, so it has no weather either.'); return; }
    // the career's weather is TOLD, not set (TIME-CONTROLS, A0 2 Nov): the day brings it
    if (CK.isCareer && CK.isCareer()) {
      head('weather');
      const DU = typeof window !== 'undefined' ? window.DAY_UI : null;
      for (const l of (DU && DU.weatherWords ? DU.weatherWords(d) : [])) H.note(host, l);
      return;
    }
    const V = () => valuesOf(CK.day());
    const cur = presetOf(d), playing = !!d.planSpec;
    // SYNC IN PLACE (a slider is never rebuilt under the hand): after a slider's write, the preset lit (or custom), the rows
    // a value turns off hidden, every other row's thumb and readout re-read from the day (a temperature moves the base)
    const presetPills = [], rowsOf = [];
    const sync = () => {
      const day = CK.day(), now = valuesOf(day), p = presetOf(day);
      for (const w of presetPills) if (w && w.querySelectorAll) for (const b of w.querySelectorAll('button')) b.classList.toggle('on', b.dataset.wx === (p || 'custom'));
      for (const o of rowsOf) {
        const r = o.el && (o.el.tagName === 'SELECT' ? o.el.parentNode : o.el);
        if (!r || !r.style) continue;
        const off = !!(o.s.off && o.s.off(now));
        r.style.display = off ? 'none' : '';
        if (o.lbl && o.lbl.style) o.lbl.style.display = off ? 'none' : '';
        const act = typeof document !== 'undefined' ? document.activeElement : null;
        const i = r.querySelector && r.querySelector('input[type=range]'), v = r.querySelector && r.querySelector('.v');
        if (i && act !== i) i.value = now[o.s.k];
        if (v && act !== v && o.s.fmt) v.textContent = o.s.fmt(now[o.s.k], now);
        if (o.el.tagName === 'SELECT') o.el.value = now[o.s.k];
      }
    };
    // ---- the presets
    head('presets');
    for (const [g, word] of PRESET_GROUPS) {
      const list = PRESETS.filter(p => p.g === g);
      if (!list.length) continue;
      H.row(host, word);
      presetPills.push(tag(H.pills(host, list.map(p => ({ label: p.label, value: p.k })), o => o.value === cur,
        o => { apply(CK, PRESETS.find(p => p.k === o.value)); refresh(); }), list.map(p => p.k)));
    }
    presetPills.push(tag(H.pills(host, [{ label: playing ? 'story day' : 'custom', value: 'custom' }], () => !cur, () => {}), ['custom']));
    // ---- what the climate made of it, now
    if (H.live) H.live(host, 'now', 'wxNow'); else H.note(host, nowLine(CK.day()));
    // ---- a story day
    {
      const y = d.date ? +String(d.date).slice(0, 4) : 2026, days = seasonDays(y);
      if (days.length && H.select) {
        const pid = d.plan && d.plan.id;
        H.select(host, 'story day', [{ label: playing ? (d.plan && d.plan.name) || 'playing' : 'none', value: '' }]
          .concat(days.map(x => ({ label: x.name + ' (' + x.date.slice(5) + ')', value: x.id }))),
          () => (playing && pid ? pid : ''), v => { if (v) { playDay(CK, CK.day(), days.find(x => x.id === v), null); refresh(); } });
      }
    }
    // ---- export / import
    H.pills(host, [{ label: 'export', value: 'export' }, { label: 'import', value: 'import' }], () => false,
      o => { if (o.value === 'export') exportFile(CK.day()); else importFile(CK, refresh); });
    // ---- the time
    head('time');
    H.range(host, 'hour', 0, 24, 1 / 12, () => CK.localHours(), v => { CK.set(atLocal(CK.day(), v)); refresh(); }, hhmm);
    if (H.field && typeof document !== 'undefined') {
      const i = document.createElement('input'); i.type = 'date'; i.value = CK.day().localDate || CK.day().date;
      i.onchange = () => { if (i.value) { CK.set({ date: i.value, localHours: CK.localHours() }); refresh(); } };
      H.field(host, 'date', i);
    }
    if (CK.RATES) H.pills(host, CK.RATES.map(r => ({ label: r === 0 ? 'stopped' : r + '×', value: r })),
      o => o.value === CK.day().rate, o => { CK.rate(o.value); refresh(); });
    // ---- the groups
    for (const g of GROUPS) {
      head(g);
      for (const s of SLIDERS.filter(x => x.g === g)) {
        const put = v => { setValue(CK, s.k, v); refresh(); sync(); };
        if (s.kind === 'select') rowsOf.push({ s, el: H.select(host, s.label, s.opts.map(o => ({ label: s.fmt(o), value: o })), () => V()[s.k], put) });
        else if (s.kind === 'pills') { const lbl = H.row(host, s.label); rowsOf.push({ s, lbl, el: H.pills(host, s.opts.map(o => ({ label: s.fmt(o), value: o })), o => o.value === V()[s.k], o => put(o.value)) }); }
        else rowsOf.push({ s, el: H.range(host, s.label, s.lo, s.hi, s.step, () => V()[s.k], put, v => s.fmt(v, V())) });
      }
      // the same weather, another arrangement of its clouds (the seed: kept by the presets, saved with the day)
      if (g === 'clouds' && typeof CLOUD_FIELD !== 'undefined') H.pills(host, [{ label: 'another sky', value: 'seed' }], () => false,
        () => { CK.set({ cloudSeed: 1 + Math.floor(Math.random() * 98) }); refresh(); });
    }
    if (typeof document !== 'undefined') sync();
  }
  // a pill row's buttons named by their keys (sync lights them in place)
  function tag(w, keys) { try { const bs = w.querySelectorAll('button'); keys.forEach((k, i) => { if (bs[i]) bs[i].dataset.wx = k; }); } catch (e) {} return w; }
  // the export: a small file (and the same text on the clipboard, for a phone)
  function exportFile(day) {
    const txt = JSON.stringify(exportOf(day), null, 1);
    try { if (typeof navigator !== 'undefined' && navigator.clipboard) navigator.clipboard.writeText(txt).catch(() => {}); } catch (e) {}
    try {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' }));
      a.download = 'weather-' + String(day.localDate || day.date || 'day') + '-' + hhmm(day.localSeconds / 3600).replace(':', '') + '.json';
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    } catch (e) {}
  }
  function importFile(CK, refresh) {
    try {
      const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
      i.onchange = () => { const f = i.files && i.files[0]; if (!f) return; f.text().then(t => { const r = importOf(t); if (r.ok) { applyImport(CK, r); refresh(); } else if (typeof alert === 'function') alert('Weather not loaded: ' + r.why); }); };
      i.click();
    } catch (e) {}
  }

  // ---- THE LIVE WORDS (the "now" line, the time menu's weather, the career's told lines) --------------------------
  function worldNow() {
    const W = typeof window !== 'undefined' ? window : {};
    return (W.FLIGHT_PROBE && W.FLIGHT_PROBE.world) ? W.FLIGHT_PROBE.world() : null;
  }
  function wOf(day) {
    const w = worldNow(), c = w && w.climate ? w.climate : null;
    if (!c) return { rh: null, lcl: null, mixTop: null, vis: day ? day.visibilityKm : null, sfcVis: null, drawn: false };
    const p = c.profile ? c.profile(0) : null, hz = c.haze ? c.haze() : null;
    const L = (typeof window !== 'undefined') ? window.CLIMATE_LINK : null;
    const drawn = L && L.pub && L.pub.on && L.pub.visM != null ? L.pub.visM : null;
    return { rh: p ? p.rh : null, lcl: p ? p.lcl : null, mixTop: c.mixTop ? c.mixTop() : null,
             vis: hz ? hz.column.visibilityKm : (day ? day.visibilityKm : null),
             sfcVis: drawn != null ? drawn : (hz ? hz.surfaceVisM : null), drawn: drawn != null };
  }
  function visKmStr(km) { return km >= 60 ? '60+ km' : km >= 10 ? km.toFixed(0) + ' km' : km.toFixed(1) + ' km'; }
  function visLine(w) {
    if (w.vis == null) return '—';
    const col = visKmStr(w.vis);
    if (w.sfcVis == null || !isFinite(w.sfcVis)) return col;
    const sKm = w.sfcVis / 1000;
    if (sKm > w.vis * 0.9) return col;
    return col + ' · ' + (sKm < 1 ? (Math.round(w.sfcVis / 100) * 100) + ' m' : visKmStr(sKm)) + ' on the ground';
  }
  function frontLine(day) {
    const s = day && day.storm;
    if (!s) return 'no front';
    const dur = x => { const m = Math.round(Math.abs(x) / 60); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0'); };
    if (s.phase === 'none') return 'the front in ' + dur(s.inS);
    if (s.phase === 'pre') return 'the front coming, wind +' + ((s.windK - 1) * 100).toFixed(0) + ' %';
    if (s.phase === 'passage') return 'the front over us';
    return 'clearing, ' + (s.I * 100).toFixed(0) + ' % left';
  }
  function lines(day) {
    const w = wOf(day), wd = worldNow();
    const cl = wd && wd.climate ? wd.climate : null;
    const sw = cl && cl.surfaceWind ? cl.surfaceWind() : null;
    const from = sw && sw.spd > 0.05 ? deg(Math.atan2(-sw.base[0], sw.base[2]) * 180 / Math.PI) : null;
    return {
      wxWind: sw && sw.spd > 0.05 ? (sw.spd / KT).toFixed(0) + ' kt from ' + from.toFixed(0).padStart(3, '0') + '° ' + cardinal(from) : 'calm',
      wxCol: (day.oatC != null ? day.oatC.toFixed(0) : '—') + ' °C · ' + (day.qnhEff / 100).toFixed(0) + ' hPa'
             + (w.mixTop != null ? ' · thermals to ' + w.mixTop.toFixed(0) + ' m' : '')
             + (day.cloudBase > 0 && day.cloudCoverEff > 0.05 ? ' · base ' + day.cloudBase.toFixed(0) + ' m' : ''),
      wxVis: visLine(w),
      wxFront: day.storm ? day.storm.phase + ' · ' + (day.storm.I * 100).toFixed(0) + ' %' : (day.stormSpec ? 'coming' : 'none'),
      wxNow: nowLine(day),
    };
  }
  // the one live line: the wind the climate made, the air, the base, the sight, the front
  function nowLine(day) {
    const L = linesCore(day);
    return L.join(' · ');
  }
  function linesCore(day) {
    const w = wOf(day), wd = worldNow(), cl = wd && wd.climate ? wd.climate : null;
    const sw = cl && cl.surfaceWind ? cl.surfaceWind() : null;
    const from = sw && sw.spd > 0.05 ? deg(Math.atan2(-sw.base[0], sw.base[2]) * 180 / Math.PI) : null;
    const out = [sw && sw.spd > 0.05 ? (sw.spd / KT).toFixed(0) + ' kt ' + String(from.toFixed(0)).padStart(3, '0') + '°' : 'calm',
                 (day.oatC != null ? day.oatC.toFixed(0) : '—') + ' °C', (day.qnhEff / 100).toFixed(0) + ' hPa'];
    if (day.cloudBase > 0 && day.cloudCoverEff > 0.05) out.push('base ' + day.cloudBase.toFixed(0) + ' m');
    out.push(visLine(w));
    if (day.storm || day.stormSpec) out.push(frontLine(day));
    return out;
  }

  const API = { FORMAT, VERSION, CONDS, SLIDERS, GROUPS, PRESETS, PRESET_GROUPS, TYPES, DEF, snap, full, patchOf, valuesOf, same,
                hourOf, apply, presetOf, dayOf, seasonDays, playDay, setValue, exportOf, importOf, applyImport, mount, lines,
                nowLine, frontLine, cardinal, wOf };
  if (typeof window !== 'undefined') window.WEATHER_UI = API;
  return API;
})();
