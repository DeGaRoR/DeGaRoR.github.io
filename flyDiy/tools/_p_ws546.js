// PROBE (never lands on master): WS-546 - an end's approach set in the record (kit.papiGs + fly.ends) flown by the pilot.
// node tools/_p_ws546.js <plane.json> <aerodrome> <gsDeg> <aimM> <fafM> [--csv f]
const path = require('path');
const PT = require(path.join(__dirname, 'pilot_trace.js'));
const [file, id, gs, aim, faf] = process.argv.slice(2);
const csvI = process.argv.indexOf('--csv');
const o = PT.parseArgs([file, '--world', 'jolene', '--from', id, '--to', id, '--stand', '--day-wind', '1,131', '--max', '1500'].concat(csvI > 0 ? ['--csv', process.argv[csvI + 1]] : []));
o.worldMod = (W) => {
  const a = W.aerodromes.find(x => x.id === id);
  const ks = a.landHdg == null ? [0, 1] : [Math.abs(Math.cos(a.landHdg - a.hdg) + 1) < 1e-3 ? 1 : 0], k = ks.join('+');
  a.kit = Object.assign({}, a.kit || {}); const g = [null, null]; for (const q of ks) g[q] = +gs; a.kit.papiGs = g;
  a.fly = Object.assign({}, a.fly || {}); const e = [null, null]; for (const q of ks) e[q] = { aim: +aim, faf: +faf }; a.fly.ends = e;
  console.log('probe: ' + id + ' end ' + k + ' papiGs ' + gs + ', aim ' + aim + ', faf ' + faf + ' (len ' + a.len + ')');
  return W;
};
const out = PT.runTrace(o);
const r = out && out.summary ? out.summary : out;
console.log(JSON.stringify({ outcome: r && r.outcome, goArounds: r && r.goArounds, verdicts: r && r.verdicts, landing: r && r.landing, appr: r && r.appr }).slice(0, 5000));
