// GATE TRAVEL (WS-904, A0 31 Dec; the user: "nothing hard coding on these planes. They are purely procedural and should
// remain"): HOW FAR EACH CONTROL SURFACE MOVES is the aeroplane's own - measured on its airframe by one rule for every
// plane (64_gen_build genControlTravel), or its garage rows. Rows:
//   1  THE RULE OVER THE VALIDATED SET: every reproduction (real_refs PLANES, the files the list flies) gets a finite travel
//      for the elevator up / down, the ailerons up / down and the rudder, each 1-60 deg. The table prints the rule beside
//      the TYPE where a type certificate gives one (the referee, never a source: a miss improves the rule)
//   2  A ROW MOVES ITS PLANE ONLY: the C172 with its five rows set flies those rows to the bit and measures what it
//      measured without them; the Cub built before and after it carries the same travel
//   3  THE MEASURE MOVES NOTHING ELSE: a second genControlTravel on a built def leaves every other params key as it was
//   4  CLAMPSPEC: a row past 45 deg is 45, a nonsense row goes (absent = measured); a stabilator's elevator rows are its
//      panel's travel, not the hand's stop
//   5  THE SOURCES: input.js carries no travel table (no GEN_TRAVEL, no TRAVEL_DEG); the join and the wing write a travel
//      key only when the row exists (live: no row, no key)
const path = require('path'), fs = require('fs');
const T = __dirname, ROOT = path.join(T, '..');
let fails = 0; const t0 = Date.now();
const verdict = (ok, line) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + line); };
const PT = require(path.join(T, 'pilot_trace.js'));
const C = require(path.join(T, 'flight_core.js'));
const RR = require(path.join(T, 'real_refs.js'));
const R2D = 180 / Math.PI, deg = r => (r * R2D).toFixed(1);
const specOf = f => PT.specOf(path.join(ROOT, f)).spec;
const KEYS = ['eUp', 'eDn', 'aUp', 'aDn', 'rud'];
// THE REFEREE (type certificates), degrees: printed beside the rule, never read by it
const TYPE = {
  c172r: { eUp: 28, eDn: 23, aUp: 20, aDn: 15, rud: 17, src: 'C172 TCDS 3A12: elevator 28 up / 23 down, ailerons 20 up / 15 down, rudder 16-17.7 each way' },
};

// ---- 1 the rule over the validated set
const files = Object.entries(RR.PLANES).filter(([, p]) => !p.dropped && !p.supersededBy && p.file);
let bad = 0;
console.log('     plane       elev up        elev down      ail up         ail down       rudder        (rule / type, deg)');
for (const [k, p] of files) {
  let t;
  try { t = C.buildGen(specOf(p.file)).params.travel; } catch (e) { bad++; console.log('     ' + k + ': BUILD FAILED ' + String(e.message).slice(0, 100)); continue; }
  const ok = !!t && KEYS.every(x => Number.isFinite(t[x]) && t[x] * R2D >= 1 && t[x] * R2D <= 60);
  if (!ok) bad++;
  const ty = TYPE[p.ref] || {};
  console.log('     ' + k.padEnd(11) + KEYS.map(x => (t && Number.isFinite(t[x]) ? deg(t[x]) : ' -- ').padStart(6) + ' / ' + (ty[x] != null ? String(ty[x]) : '--').padEnd(5)).join(' ') + (ok ? '' : '  <- OUTSIDE 1-60'));
}
for (const r of Object.values(TYPE)) console.log('     referee: ' + r.src);
verdict(bad === 0 && files.length >= 8, `1 the rule over the validated set: ${files.length - bad} / ${files.length} reproductions with a travel, each 1-60 deg`);

// ---- 2 a row moves its plane only
{
  const F172 = 'builds/cessna172r_2026-11-08.json', FCUB = 'builds/cub_2026-09-20_corrected.json';
  const cub0 = C.buildGen(specOf(FCUB)).params.travel;
  const s0 = specOf(F172), d0 = C.buildGen(s0).params.travel;
  const s1 = specOf(F172);
  s1.controls = s1.controls || {};
  for (const [srf, kv] of [['rudder', { travel: 20 }], ['elevator', { travelUp: 25, travelDn: 18 }], ['aileron', { travelUp: 19, travelDn: 14 }]])
    s1.controls[srf] = Object.assign({}, s1.controls[srf] || { chord: null }, kv);
  const d1 = C.buildGen(s1).params.travel;
  const cub1 = C.buildGen(specOf(FCUB)).params.travel;
  const want = { rud: 20, eUp: 25, eDn: 18, aUp: 19, aDn: 14 };
  const rowsOk = KEYS.every(x => Math.abs(d1[x] * R2D - want[x]) < 1e-9);
  const measSame = ['eUp', 'eDn', 'ail', 'rud'].every(x => d1.measured[x] === d0.measured[x]);
  const cubSame = KEYS.every(x => cub1[x] === cub0[x]);
  verdict(rowsOk && measSame, `2 the C172's five rows fly as set (${KEYS.map(x => x + ' ' + deg(d1[x])).join(', ')}) and its measure is the same as without them`);
  verdict(cubSame, `2 the Cub built before and after the C172's rows: the same travel (rudder ${deg(cub0.rud)} deg)`);
}

// ---- 3 the measure moves nothing else
{
  const def = C.buildGen(specOf('builds/cessna172r_2026-11-08.json'));
  const snap = () => JSON.stringify(def.params, (k, v) => (k === 'travel' ? undefined : v));
  const a = snap();
  C.genControlTravel(def, def.spec);
  verdict(snap() === a, '3 a second measure on a built C172 leaves every other params key to the bit');
}

// ---- 4 clampSpec
{
  const s = specOf('builds/cessna172r_2026-11-08.json');
  s.controls.rudder = Object.assign({}, s.controls.rudder, { travel: 90 });
  s.controls.aileron = Object.assign({}, s.controls.aileron, { travelUp: 'x', travelDn: 0 });
  const c = C.clampSpec(JSON.parse(JSON.stringify(s)));
  verdict(c.controls.rudder.travel === 45 && !('travelUp' in c.controls.aileron) && !('travelDn' in c.controls.aileron),
    `4 clampSpec: rudder 90 -> ${c.controls.rudder.travel}, the aileron's nonsense rows gone (absent = measured)`);
  const st = specOf('builds/cessna172r_2026-11-08.json');
  st.tail = Object.assign({}, st.tail, { ctl: 'stabilator', stabUp: 14, stabDn: 4 });
  st.controls.elevator = Object.assign({}, st.controls.elevator, { travelUp: 30, travelDn: 30 });
  const tS = C.buildGen(st).params.travel;
  verdict(tS.stab === true && tS.eUp === tS.measured.eUp && tS.eDn === tS.measured.eDn,
    `4 a stabilator: its hand stop is measured (up ${deg(tS.eUp)} / down ${deg(tS.eDn)} deg), never its panel rows or the elevator's`);
}

// ---- 5 the sources
{
  const I = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'input.js'), 'utf8');
  const code = I.split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');
  verdict(!/GEN_TRAVEL/.test(code) && !/TRAVEL_DEG/.test(code) && /function setTravel\(/.test(code),
    '5 input.js: no travel table in its code (GEN_TRAVEL / TRAVEL_DEG), the aeroplane\'s travel handed in (setTravel)');
  const J = fs.readFileSync(path.join(T, '_cage_join.js'), 'utf8'), W = fs.readFileSync(path.join(T, '_cage_wing.js'), 'utf8');
  verdict(/if \(P\.finRudTravel !== undefined\)/.test(J) && /if \(P\.stElevUp !== undefined\)/.test(J) && /P\.wgAilUp !== undefined \?/.test(W),
    '5 the join and the wing: a travel key only when its row exists (live: no row, no key)');
}

console.log(`(${Math.round((Date.now() - t0) / 1000)} s)`);
console.log('GATE TRAVEL: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
process.exit(fails ? 1 : 0);
