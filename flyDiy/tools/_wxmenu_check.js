#!/usr/bin/env node
// ============================================================================
// GATE WXMENU - THE WEATHER MENU (WX-MENU, 23 Dec 2026; the user: "Preset version ... They set all parameters ... The
// fine sliders, which get the original setting from the preset (they stay in sync) ... a clean match, and the ability to
// modify reliably the climate from the sliders"; "add a weather import export in json").
// viewer/day_clock.js + viewer/weather_ui.js in a vm over a REAL world (tools/flight_core.js makeWorld), the page's
// localStorage a Map, so a reload is a second page reading the first one's store.
// ============================================================================
// What is held, in blocks:
//   TABLE      the presets: keys and labels unique, every group known, no two the same day (values and hour); every
//              value already on its slider's grid (snap is a fixpoint), every key a slider's.
//   PRESET     each preset picked on a fresh page: the day IS that preset (presetOf), at its hour (within the hour
//              slider's 5 min), every slider showing the preset's value; the plan off; picked again, on the same local date.
//   SLIDERS    each preset, then each live row moved one step (or to another option): the sliders show that ONE value
//              changed (a row a value turns off excepted), the day's declared spec changed only in that row's fields,
//              and the row reads "custom" (presetOf null).
//   ROUND TRIP each preset written back through its own slider values (patchOf(valuesOf(day))) leaves the climate's
//              state as it was: the derived air, base, visibility, fog, rain, aurora, decks, wind, front.
//   RELOAD     after a preset, a story day, or a slider moved: a second page on the same store binding a NEW world
//              gives the same values, the same hour (5 min), the same plan.
//   JSON       export -> import round-trips every preset onto a fresh page (same values, same preset name, same hour);
//              an unknown key is ignored, a value off its range clamped, another version / not JSON / another file
//              refused.
//   STORY DAY  a crafted day played: the sliders show the PLAN's values (day.eff()), and a slider touched takes them
//              over (the plan off, every other value as the plan had it).
//   GAME DAY   DAY_CLOCK.GAME_DAY (the first boot's day, the loading's) is the showcase preset on the game's date, field
//              for field and hour for hour; #selCond's scripts' conditions keep their old keys (benches, flight scripts).
// ============================================================================
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const CORE = require('./flight_core.js');
const src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let checks = 0; const fails = [];
const ok = (c, m) => { checks++; if (!c) fails.push(m); };

// ---- the page: the clock and the panel over a real world ------------------------------------------------------------
const SRC = { clock: src('src/core/07b_clock.js'), c73: src('src/core/73_contracts.js'), c74: src('src/core/74_career.js') };
const namesOf = s => [...s.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m => m[1]);
const names = [].concat(namesOf(SRC.clock), namesOf(SRC.c73), namesOf(SRC.c74)).filter((n, i, a) => a.indexOf(n) === i);
const base = Object.assign({ console }, CORE); for (const n of names) delete base[n];
const mctx = vm.createContext(base);
vm.runInContext(SRC.clock + '\n' + SRC.c73 + '\n' + SRC.c74 + '\n;this.__M = { ' + names.join(', ') + ' };', mctx);
const M = mctx.__M;
const DC_SRC = src('src/viewer/day_clock.js'), WU_SRC = src('src/viewer/weather_ui.js');
function page(store) {
  store = store || new Map();
  const win = { location: { search: '' }, addEventListener() {}, dispatchEvent: () => true };
  const p = vm.createContext(Object.assign({}, base, M, { window: win, document: undefined,
    localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
    CustomEvent: function (t, o) { this.type = t; this.detail = o && o.detail; }, performance: { now: () => 0 } }));
  vm.runInContext(DC_SRC + '\n;this.__DC = DAY_CLOCK;', p);
  p.DAY_CLOCK = p.__DC;
  vm.runInContext(WU_SRC + '\n;this.__WU = WEATHER_UI;', p);
  const world = CORE.makeWorld(0);
  p.__DC.bind(world);
  return { DC: p.__DC, WU: p.__WU, world, store, day: () => world.day };
}
const hourOfDay = d => d.localSeconds / 3600;
const hourGap = (a, b) => Math.abs(((a - b) + 36) % 24 - 12);
const FIVE = 2.6 / 60;
// the climate's state as the world sees it (the derived numbers, not the sliders)
function state(d) {
  const r = x => (x == null ? null : Math.round(x * 1e6) / 1e6);
  const L = d.cloudLayers.map(l => ({ c: r(l.cover), t: l.type, b: r(l.base) }));
  const w = d.wind || {};
  return JSON.stringify({ oat: r(d.oatC), dew: r(d.dewC), rh: r(d.rh), base: r(d.cloudBase), vis: r(d.visibilityKm), mist: r(d.mistRho0),
    fog: r(d.fogHold), where: d.fogWhere || null, rain: r(d.rain), kp: r(d.auroraKp), L, qnh: r(d.qnhPa), turb: r(d.turbidity),
    wind: [r(w.kts), r(w.dirDeg), r(w.gust), r(w.terrain || 0), r(w.thermals || 0), r(w.breeze || 0), r(w.aloftK || 1), r(w.veerDeg || 0)],
    storm: d.stormSpec ? [r(d.stormSpec.at), r(d.stormSpec.intensity)] : null, hour: r(d.localSeconds), plan: !!d.planSpec });
}
// which spec keys each row writes (a row moved may change these and no other)
const FIELDS = {
  speed: ['wind'], from: ['wind'], gusts: ['wind'], aloft: ['wind'], hills: ['wind'], thermals: ['wind'], breeze: ['wind'],
  temp: ['oatC'], dew: ['dewC'], qnh: ['qnhPa'], swing: ['diurnalC'], mix: ['lapse', 'mixH'], lid: ['inversion'],
  low: ['cloudCover'], lowType: ['cloudType'], high: ['cloudUpper'], highType: ['cloudUpper'], highBase: ['cloudUpper'],
  vis: ['turbidity'], fog: ['fogHold', 'fogWhere'], fogWhere: ['fogWhere'], rain: ['rain'], aurora: ['auroraKp'],
  front: ['storm'], frontIn: ['storm'], strength: ['storm'],
};
const WEATHER_KEYS = ['wind', 'oatC', 'dewC', 'qnhPa', 'diurnalC', 'lapse', 'mixH', 'inversion', 'cloudCover', 'cloudType', 'cloudUpper',
  'turbidity', 'fogHold', 'fogWhere', 'rain', 'auroraKp', 'storm', 'plan'];
const specOf = d => { const s = d.spec(), o = {}; for (const k of WEATHER_KEYS) o[k] = s[k] == null ? null : JSON.stringify(s[k]); return o; };

const P0 = page();
const WU = P0.WU;
const PRESETS = WU.PRESETS, SL = WU.SLIDERS;

// ---- TABLE --------------------------------------------------------------------------------------------------------
{
  const ks = PRESETS.map(p => p.k), ls = PRESETS.map(p => p.label);
  ok(new Set(ks).size === ks.length, 'TABLE: preset keys unique');
  ok(new Set(ls).size === ls.length, 'TABLE: preset labels unique');
  const groups = new Set(WU.PRESET_GROUPS.map(g => g[0]));
  ok(PRESETS.every(p => groups.has(p.g)), 'TABLE: every preset in a known group');
  const keys = new Set(SL.map(s => s.k));
  for (const p of PRESETS) {
    const bad = Object.keys(p.v).filter(k => !keys.has(k));
    ok(!bad.length, 'TABLE: ' + p.k + ' names only slider keys (' + bad.join(', ') + ')');
    const off = Object.keys(p.v).filter(k => keys.has(k) && WU.snap(k, p.v[k]) !== p.v[k]);
    ok(!off.length, 'TABLE: ' + p.k + ' sits on the sliders\' grid (' + off.map(k => k + ' ' + p.v[k] + ' -> ' + WU.snap(k, p.v[k])).join(', ') + ')');
  }
  ok(SL.length === new Set(SL.map(s => s.k)).size && SL.every(s => FIELDS[s.k]), 'TABLE: every slider row unique and mapped to its spec fields');
  ok(new Set(SL.map(s => s.label)).size === SL.length, 'TABLE: slider labels unique');
  // no two the same day: values and hour on the game's date
  const d = P0.day();
  for (let i = 0; i < PRESETS.length; i++) for (let j = i + 1; j < PRESETS.length; j++) {
    const a = PRESETS[i], b = PRESETS[j];
    ok(!(WU.same(WU.full(a.v), WU.full(b.v)) && hourGap(WU.hourOf(a, d), WU.hourOf(b, d)) < FIVE && (a.date || '') === (b.date || '')),
       'TABLE: ' + a.k + ' and ' + b.k + ' are the same day');
  }
  console.log('TABLE: ' + PRESETS.length + ' presets in ' + groups.size + ' groups, ' + SL.length + ' rows');
}

// ---- PRESET / SLIDERS / ROUND TRIP / RELOAD / JSON per preset -------------------------------------------------------
let moved = 0;
for (const p of PRESETS) {
  const A = page();
  A.WU.apply(A.DC, p);
  const d = A.day();
  // PRESET
  ok(A.WU.presetOf(d) === p.k, 'PRESET: ' + p.k + ' picked reads as ' + A.WU.presetOf(d));
  ok(hourGap(hourOfDay(d), A.WU.hourOf(p, d)) < FIVE, 'PRESET: ' + p.k + ' lands at ' + hourOfDay(d).toFixed(3) + ' h, its hour ' + A.WU.hourOf(p, d).toFixed(3));
  ok(A.WU.same(A.WU.valuesOf(d), A.WU.full(p.v)), 'PRESET: ' + p.k + ' shows its own values on the sliders');
  ok(!d.planSpec, 'PRESET: ' + p.k + ' plays no plan');
  // the local date holds (the island keeps ~8 h behind UT: a bare localHours on an evening hopped a day per set)
  if (p.date !== 'fullmoon') {
    const ld = d.localDate; A.WU.apply(A.DC, p); A.WU.apply(A.DC, p);
    ok(A.day().localDate === ld, 'PRESET: ' + p.k + ' picked three times stays on ' + ld + ' (now ' + A.day().localDate + ')');
  }
  if (p.date === 'fullmoon') { const m = SOLARmoon(d); ok(m > 0.95, 'PRESET: ' + p.k + ' is on a full moon (' + m.toFixed(2) + ' lit)'); }
  // ROUND TRIP
  const s0 = state(d);
  A.DC.set(A.WU.patchOf(A.WU.valuesOf(d), d.utc));
  ok(state(A.day()) === s0, 'ROUND TRIP: ' + p.k + ' written back from its sliders moves the climate: ' + s0 + ' -> ' + state(A.day()));
  // RELOAD (a new page binding a new world from the store)
  A.DC.save && A.DC.save();
  { const B = page(new Map(A.store)); const e = B.day();
    ok(B.WU.same(B.WU.valuesOf(e), B.WU.full(p.v)) && hourGap(hourOfDay(e), hourOfDay(A.day())) < FIVE && !e.planSpec,
       'RELOAD: ' + p.k + ' comes back the same after a reload (' + B.WU.presetOf(e) + ' at ' + hourOfDay(e).toFixed(2) + ' h)'); }
  // JSON
  { const txt = JSON.stringify(A.WU.exportOf(A.day()));
    const C = page(); const r = C.WU.importOf(txt);
    ok(r.ok, 'JSON: ' + p.k + ' export reads back (' + r.why + ')');
    if (r.ok) { C.DC.set({ date: A.day().localDate || A.day().date }); C.WU.applyImport(C.DC, r);
      ok(C.WU.presetOf(C.day()) === p.k && C.WU.same(C.WU.valuesOf(C.day()), C.WU.full(p.v)) && hourGap(hourOfDay(C.day()), hourOfDay(A.day())) < FIVE,
         'JSON: ' + p.k + ' export -> import lands on ' + C.WU.presetOf(C.day()) + ' at ' + hourOfDay(C.day()).toFixed(2) + ' h'); } }
  // SLIDERS: every live row moved one step
  const V0 = A.WU.valuesOf(A.day());
  let prevK = null;
  for (const s of SL) {
    if (s.off && s.off(V0)) continue;
    const S = A; A.WU.apply(A.DC, p);          // the same page, the preset picked again (a world per row would cost ~25 builds a preset)
    { const e = A.day(), Vx = A.WU.valuesOf(e), dx = SL.filter(r => !(r.off && r.off(Vx)) && Vx[r.k] !== A.WU.full(p.v)[r.k]).map(r => r.k + ' ' + Vx[r.k]);
      ok(A.WU.presetOf(e) === p.k, 'SLIDERS: ' + p.k + ' picked again after ' + (prevK || 'nothing') + ' reads ' + A.WU.presetOf(e) + ' (hour ' + hourOfDay(e).toFixed(4) + ' vs ' + A.WU.hourOf(p, e).toFixed(4) + ', date ' + e.date + (dx.length ? ', off: ' + dx.join(' ') : '') + ')'); }
    const v0 = S.WU.valuesOf(S.day())[s.k];
    let v1;
    if (s.kind === 'select' || s.kind === 'pills') v1 = s.opts.find(o => o !== v0);
    else { v1 = S.WU.snap(s.k, v0 + s.step); if (v1 === v0) v1 = S.WU.snap(s.k, v0 - s.step); }
    if (s.k === 'highBase' && v0 === 0) v1 = 4000;
    const sp0 = specOf(S.day());
    S.WU.setValue(S.DC, s.k, v1);
    const V1 = S.WU.valuesOf(S.day());
    const changed = SL.filter(r => !(r.off && (r.off(V1) || r.off(V0))) && V1[r.k] !== V0[r.k] && r.k !== s.k)   // a row hidden on either side has nothing to show.map(r => r.k + ' ' + V0[r.k] + '->' + V1[r.k]);
    ok(V1[s.k] === v1 && !changed.length, 'SLIDERS: ' + p.k + ' / ' + s.k + ' ' + v0 + '->' + v1 + ' reads ' + V1[s.k] + (changed.length ? ', and moved ' + changed.join(', ') : ''));
    const sp1 = specOf(S.day());
    const fields = WEATHER_KEYS.filter(k => sp0[k] !== sp1[k] && !FIELDS[s.k].includes(k));
    ok(!fields.length, 'SLIDERS: ' + p.k + ' / ' + s.k + ' wrote other fields of the day: ' + fields.join(', '));
    ok(S.WU.presetOf(S.day()) === null, 'SLIDERS: ' + p.k + ' / ' + s.k + ' moved still reads ' + S.WU.presetOf(S.day()) + ', not custom');
    moved++; prevK = s.k;
  }
}
function SOLARmoon(d) { return CORE.SOLAR.moon({ jdn: d.jdn, utc: d.utc, lat: d.geo.lat, lon: d.geo.lon }).phase; }
console.log('PRESET / ROUND TRIP / RELOAD / JSON: ' + PRESETS.length + ' presets; SLIDERS: ' + moved + ' rows moved');

// ---- JSON: the refusals and the clamps ------------------------------------------------------------------------------
{
  const r1 = WU.importOf(JSON.stringify({ format: WU.FORMAT, version: WU.VERSION, hour: 30, values: { speed: 999, temp: -99, lowType: 'xx', junk: 5, fogWhere: 'moon' } }));
  ok(r1.ok && r1.values.speed === 45 && r1.values.temp === -25 && r1.values.lowType === 'cu' && r1.values.fogWhere === 'low' && !('junk' in r1.values) && r1.hour === 24,
     'JSON: values clamped onto the sliders, an unknown type / place back to its default, an unknown key ignored, the hour clamped');
  ok(!WU.importOf('{nope').ok, 'JSON: not JSON is refused');
  ok(!WU.importOf(JSON.stringify({ format: 'something-else', version: 1, values: {} })).ok, 'JSON: another file is refused');
  ok(!WU.importOf(JSON.stringify({ format: WU.FORMAT, version: WU.VERSION + 1, values: {} })).ok, 'JSON: a later version is refused');
  console.log('JSON: clamps and refusals held');
}

// ---- STORY DAY ---------------------------------------------------------------------------------------------------
{
  const A = page(); const d = A.day();
  const days = A.WU.seasonDays(+String(d.date).slice(0, 4));
  ok(days.length > 10, 'STORY DAY: the season\'s crafted days are listed (' + days.length + ')');
  const sd = days.find(x => x.id === 'grey-drizzle') || days[0];
  A.WU.playDay(A.DC, d, sd, 12);
  const e = A.day();
  ok(!!e.planSpec && hourGap(hourOfDay(e), 12) < FIVE, 'STORY DAY: ' + sd.id + ' plays at 12:00');
  const V = A.WU.valuesOf(e), eff = e.eff();
  ok(V.temp === A.WU.snap('temp', eff.oatC) && V.low === A.WU.snap('low', eff.cloudCover) && V.speed === A.WU.snap('speed', eff.wind ? eff.wind.kts : 0) && V.rain === A.WU.snap('rain', e.rain || 0),
     'STORY DAY: the sliders show the plan\'s values (temp ' + V.temp + ', low ' + V.low + ', wind ' + V.speed + ', rain ' + V.rain + ')');
  ok(A.WU.presetOf(e) === null, 'STORY DAY: no preset is lit while a story day plays');
  // the reload keeps the plan
  A.DC.save && A.DC.save();
  { const B = page(new Map(A.store)); ok(!!B.day().planSpec && B.WU.same(B.WU.valuesOf(B.day()), V), 'RELOAD: a story day comes back playing, the same values'); }
  // a slider touched takes the plan over
  A.WU.setValue(A.DC, 'speed', V.speed + 2);
  const f = A.day(), V2 = A.WU.valuesOf(f);
  const others = SL.filter(s => s.k !== 'speed' && !(s.off && s.off(V) && s.off(V2)) && V2[s.k] !== V[s.k]).map(s => s.k + ' ' + V[s.k] + '->' + V2[s.k]);
  ok(!f.planSpec && V2.speed === V.speed + 2 && !others.length, 'STORY DAY: a slider touched takes the plan over (plan ' + (!!f.planSpec) + ', moved ' + (others.join(', ') || 'nothing else') + ')');
  console.log('STORY DAY: ' + sd.id + ' shown, kept over a reload, taken over by a slider');
}

// ---- GAME DAY ----------------------------------------------------------------------------------------------------
{
  const G = P0.DC.GAME_DAY, sc = PRESETS.find(p => p.k === 'showcase');
  const A = page(); A.DC.set({ date: G.date });
  WU.apply(A.DC, sc);
  const s = A.day().spec();
  const diff = WEATHER_KEYS.filter(k => k !== 'plan' && JSON.stringify(s[k] == null ? null : s[k]) !== JSON.stringify(G[k] == null ? null : G[k]));
  ok(!diff.length, 'GAME DAY: the showcase preset on ' + G.date + ' is DAY_CLOCK.GAME_DAY field for field (' + diff.map(k => k + ' ' + JSON.stringify(s[k]) + ' vs ' + JSON.stringify(G[k])).join('; ') + ')');
  ok(Math.abs(hourOfDay(A.day()) - G.localHours) < FIVE, 'GAME DAY: and hour for hour (' + hourOfDay(A.day()).toFixed(3) + ' vs ' + G.localHours + ')');
  const F = page(); ok(F.WU.presetOf(F.day()) === 'showcase', 'GAME DAY: a fresh player boots on the showcase evening (' + F.WU.presetOf(F.day()) + ')');
  const body = src('src/viewer/body.html');
  const opts = [...body.matchAll(/<option value="([a-z]+)"/g)].map(m => m[1]).filter(k => /selCond/.test(body));
  const sel = (/<select id="selCond"[\s\S]*?<\/select>/.exec(body) || [''])[0];
  const selKeys = [...sel.matchAll(/<option value="([a-z]+)"/g)].map(m => m[1]);
  ok(selKeys.length >= 8 && selKeys.every(k => WU.CONDS.some(c => c.k === k)), '#selCond: every option is a scripts\' condition (' + selKeys.join(', ') + ')');
  ok(['calm', 'breeze', 'ridge', 'thermal', 'hot', 'front', 'gale', 'showcase'].every(k => WU.CONDS.some(c => c.k === k)), '#selCond: the old keys the benches and flight scripts press are kept');
  void opts;
  console.log('GAME DAY: the showcase preset = GAME_DAY at ' + G.localHours + ' h on ' + G.date);
}

for (const f of fails.slice(0, 60)) console.log('  FAIL ' + f);
if (fails.length > 60) console.log('  ... and ' + (fails.length - 60) + ' more');
console.log(`${checks} checks, ${fails.length} failed`);
console.log('GATE WXMENU: ' + (fails.length ? 'FAIL' : 'PASS'));
process.exit(fails.length ? 1 : 0);
