// * Engine Rows: before/after of a registry row change, on every card that flies it and on the garage default.
// usage: node before_after.js <worktree flyDiy dir> [--json out.json]
// Mutates C.POWERPLANTS in-process (the built core of the given tree = master), so no build is needed for "before"
// and "after" to come from the same core.
'use strict';
const path = require('path'), fs = require('fs');
const FD = process.argv[2];
const T = path.join(FD, 'tools');
const C = require(path.join(T, 'flight_core.js'));
const BJ = require(path.join(T, '_bake_joined.js')), LB = require(path.join(T, '_load_build.js'));
const { D } = BJ.loadPanel();

// THE CHANGES (each figure's source is in D:/Dev/_tmp/engrows/suspect_rows.md)
const CHANGES = {
  verner7u_wood:  { engine: { name: 'Verner Scarlett 7U', mass: 83, powerW: 91000, rpm: 2300 }, resynth: true },
  rotec3600_std:  { engine: { mass: 120, gear: 1.5 }, resynth: false },
  emrax228_3blade:{ engine: { name: 'EMRAX 228 / 48 kW', mass: 17.9, powerW: 48000 }, resynth: true },
  emrax268_carbon:{ engine: { name: 'EMRAX 268 / 64 kW', mass: 26.4, powerW: 64000 }, resynth: true },
  o540_hartzell:  { engine: { mass: 168.7 }, resynth: false },
  io720_hartzell3:{ engine: { mass: 259.0 }, resynth: false },
  io550_hartzell3:{ engine: { mass: 194.6 }, resynth: false },
  o200_eprops:    { engine: { mass: 86.2 }, resynth: false },
  io360_mccauley: { engine: { mass: 121.6 }, resynth: false },
  o320_mccauley:  { engine: { mass: 108.0 }, resynth: false },
  rotax912_warp:  { engine: { mass: 52.7 }, resynth: false },
  rotax912is_warp:{ engine: { mass: 59.2 }, resynth: false },
  rotax915_carbon:{ engine: { mass: 77.8 }, resynth: false },
  rotax916_carbon:{ engine: { mass: 81.4 }, resynth: false },
  jabiru2200_std: { engine: { mass: 56.6 }, resynth: false },
};
const keys = Object.keys(CHANGES);
const ORIG = {};
for (const k of keys) ORIG[k] = JSON.parse(JSON.stringify(C.POWERPLANTS[k]));

// a registry prop row, re-derived on the row's own D at the new power (the catalogue's rule: genPropSynth's output)
function resynthProp(k, eng) {
  const p0 = ORIG[k].prop, e0 = ORIG[k].engine;
  // each row keeps ITS OWN rule: the G157 amateur radials scale Tstatic at ~18 N per kW (linear, V0 kept); the
  // electric ladder sits on the A-65's curve (Tstatic ~ P^(2/3) at a fixed disc) with kV2 through propV0K
  if (k === 'verner7u_wood') {
    const s = eng.powerW / e0.powerW;
    return Object.assign({}, p0, { Tstatic: Math.round(p0.Tstatic * s), kV2: +(p0.kV2 * s).toFixed(3) });
  }
  const r = Math.pow(eng.powerW / e0.powerW, 2 / 3);
  const T = p0.Tstatic * r;
  const V0old = Math.sqrt(p0.Tstatic / p0.kV2), V0 = V0old * (eng.powerW / e0.powerW) / r;
  return Object.assign({}, p0, { Tstatic: +T.toFixed(1), kV2: +(T / (V0 * V0)).toFixed(4) });
}
function apply(on) {
  for (const k of keys) {
    const row = C.POWERPLANTS[k];
    const o = JSON.parse(JSON.stringify(ORIG[k]));
    if (on) {
      Object.assign(o.engine, CHANGES[k].engine);
      if (CHANGES[k].resynth) o.prop = resynthProp(k, o.engine);
    }
    row.engine = o.engine; row.prop = o.prop;
  }
}
const born = key => {
  const A = D.ARCHETYPES.find(x => x.key === key);
  const over = { cage: Object.assign({}, A.over && A.over.cage), spec: Object.assign({}, A.over && A.over.spec) };
  const s0 = D.designBake(Object.assign({}, A.sel), over);
  return LB.gameSpecFull({ v: s0.v, birth: 1, spec: s0 }).spec;
};
function measure(spec) {
  const def = C.buildGen(JSON.parse(JSON.stringify(spec)));
  const da = C.genDensityAlt(def);
  const isa = da && da.cases.find(c => c.id === 'isa');
  let empty = 0; for (const k in def.parts.ledger) { const e = def.parts.ledger[k]; if (!e.payload) empty += e.mass; }
  return { eng: def.spec.engines && def.spec.engines[0] && def.spec.engines[0].type,
           kW: def.params.gen && def.params.gen.powerW ? def.params.gen.powerW / 1000 : null,
           empty: +empty.toFixed(1), gross: def.params.gen && def.params.gen.mass,
           TORun: isa ? isa.TORun : null, climb: isa ? +isa.climbRate.toFixed(2) : null,
           VCruise: def.params.ap && def.params.ap.VCruise ? +(def.params.ap.VCruise * 3.6).toFixed(0) : null };
}
// which cards fly a changed row
const cards = [];
for (const A of D.ARCHETYPES) {
  let s; try { s = born(A.key); } catch (e) { continue; }
  const t = (s.engines || []).map(e => e.type);
  if (t.some(x => keys.includes(x))) cards.push([A.key + ' (' + A.name + ')', s]);
}
for (const bf of ['builds/cessna172r_2026-11-08.json', 'builds/cessna_stol_2026-12-07.json', 'bugReports/cessnaFloatsWOrks.json', 'builds/boatlab/pylonTractor.json', 'builds/boatlab/twoStep.json', 'builds/candidates/ugly_bi.json', 'builds/candidates/B-ITES.json', 'builds/pa18_floats_2026-10-23.json', 'builds/player/christen_eagle_2026-12-04.json', 'builds/player/garage_touring_prototype_2026-12-04.json', 'builds/player/pa28_cherokee_2026-12-04.json', 'builds/boatlab/aftBlade.json','builds/boatlab/be103.json','builds/boatlab/pushAft.json','builds/boatlab/rodBoat.json','builds/boatlab/seawind.json','builds/boatlab/tandem.json','builds/candidates/buggy_2026-11.json','builds/candidates/stol_cub_showcase.json','builds/candidates/superpetrel_V4_2.json','builds/candidates/Twin_busher_floats_4b.json','builds/client_cub_floats_2026-11-13.json','builds/client_cub_upgraded_2026-11-13.json','builds/player/risen_2026-12-04.json','builds/rufus_2026-10-18_certified.json']) {
  let r; try { r = LB.loadBuild(path.join(FD, bf)); } catch (e) { console.log('SKIP ' + bf + ' ' + e.message); continue; }
  const t = (r.spec.engines || []).map(e => e.type);
  if (t.some(x => keys.includes(x))) cards.push([bf, r.spec]); else console.log('NOT FLYING A CHANGED ROW: ' + bf + ' ' + t.join(','));
}
const hosts = keys.map(k => ['garage default + ' + k,
  Object.assign({}, JSON.parse(JSON.stringify(C.GEN_DEFAULT)), { engines: [{ type: k }] })]);
const rows = [];
for (const [name, spec] of cards.concat(hosts)) {
  apply(false); const b = measure(spec);
  apply(true);  const a = measure(spec);
  rows.push({ name, before: b, after: a });
}
apply(false);
const f = v => v == null ? '-' : String(v);
console.log('card | engine | kW b->a | empty kg b->a | TO run m b->a | climb m/s b->a | cruise km/h b->a');
for (const r of rows) console.log([r.name, r.before.eng, f(r.before.kW) + '->' + f(r.after.kW), f(r.before.empty) + '->' + f(r.after.empty),
  f(r.before.TORun) + '->' + f(r.after.TORun), f(r.before.climb) + '->' + f(r.after.climb),
  f(r.before.VCruise) + '->' + f(r.after.VCruise)].join(' | '));
for (const k of keys) { apply(true); console.log('PROP ' + k + ' ' + JSON.stringify(C.POWERPLANTS[k].prop)); }
const jo = process.argv.indexOf('--json');
if (jo > 0) fs.writeFileSync(process.argv[jo + 1], JSON.stringify(rows, null, 1));
