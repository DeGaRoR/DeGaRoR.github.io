// wx_presets.js - the weather menu's MOMENT presets read off the season's plan (WX-MENU, 23 Dec 2026).
// usage: node tools/wx_presets.js        prints one preset line per moment, the crafted day's weather at that hour as
//                                        the menu's values (on the sliders' grid), to paste into weather_ui.js PRESETS
// A moment is a crafted day of src/weather/days/ at the hour that shows it best (FOREST-MIST's season table). The menu
// keeps them as VALUES, not as a plan, so the sliders hold them exactly (GATE WXMENU); a story day itself stays playable
// from the menu's "story day" select, the plan running hour by hour.
'use strict';
const path = require('path');
const C = require('./flight_core.js');
const fs = require('fs'), vm = require('vm');
const box = { console, CLOUD_FIELD: C.CLOUD_FIELD };
vm.createContext(box);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'weather_ui.js'), 'utf8'), box);
const WU = box.WEATHER_UI;
// [key, group, label, crafted day id, local hour]
const MOMENTS = [
  ['vfog', 'wet', 'valley fog, dawn', 'valley-fog-autumn', 6.5],
  ['mfog', 'wet', 'morning fog', 'morning-fog', 7],
  ['sfog', 'wet', 'sea fog', 'sea-fog', 8],
  ['drizzle', 'wet', 'drizzle on the hills', 'grey-drizzle', 12],
  ['storm', 'wind', 'the storm', 'the-storm', 14],
  ['after', 'wet', 'after the storm', 'first-autumn-storm', 19],
  ['thermal', 'clear', 'thermal day', 'thermal-day', 14],
  ['golden', 'clear', 'golden evening', 'golden-evening', 20.5],
  ['aurora', 'night', 'aurora night', 'aurora-night', 23],
];
const P = C.WEATHER_PLAN, y = 2026;
for (const [k, g, label, id, h] of MOMENTS) {
  let sd = null;
  for (const B of P.BLOCKS) {
    const j0 = C.SOLAR.jdn(y, +B.day1.slice(0, 2), +B.day1.slice(3, 5));
    (B.days || []).forEach((D, i) => { if (D.id === id) { const c = C.SOLAR.civil(j0 + i); sd = c.y + '-' + String(c.m).padStart(2, '0') + '-' + String(c.d).padStart(2, '0'); } });
  }
  if (!sd) { console.log('// ' + k + ': no crafted day ' + id); continue; }
  const d = C.DAY.makeDay({ date: sd, plan: { id: 'season' } });
  d.set({ localHours: h });
  const A = P.at(d.jdn, d.utc, d.geo);
  // the plan's effective spec as the menu reads a day (valuesOf): its fields, and its meta's fog, rain and aurora
  const shim = { eff: () => JSON.parse(JSON.stringify(Object.assign({}, d.spec(), A.spec))), utc: d.utc,
                 fogHold: A.meta.fogHold, fogWhere: A.meta.fogWhere, rain: A.meta.rain, auroraKp: A.meta.kp };
  const V = WU.valuesOf(shim), out = {};
  for (const s of WU.SLIDERS) if (V[s.k] !== WU.DEF[s.k]) out[s.k] = V[s.k];
  console.log("    { k: '" + k + "', g: '" + g + "', label: '" + label + "', at: " + h + ", from: '" + id + "',\n      v: " +
    JSON.stringify(out).replace(/"([a-zA-Z]+)":/g, '$1: ').replace(/"/g, "'").replace(/,/g, ', ') + ' },');
}
