// sz2t.js - deform-tailframe: sz2c.js + --rule=k=v (sets C.GEN_RULES[k] before any build, as tools/_size_probe.js does).
// sz2c.js - deform-camel (sz2.js + --tol / --rounds / --cap, as 66fcf15676's _size_probe). deform-sizing2's header follows.
// sz2.js - deform-sizing2. From flyDiy/ of the side (68ffa3a9a6 built):
//   node sz2.js <build.json> [--core=tools/flight_core.js] [--map=in.json] [--mapout=out.json]
// 1) the map: _size_probe.js's loop restated verbatim (genCertify, ratios: r = max(1.5 m Ft u / fu_physics, 1.5 m Fc u / fc_physics; Euler sqrt), members past
//    1.02 grown x r capped at 4, rebuilt with genSizeMapSet, 3 rounds) -> the round-3 sized def; or --map=<json> (no loop: that map, rebuilt with --core).
// 2) for the UNSIZED and the SIZED def: genCertAttach (as genFicheDestroy does) -> cert.ult; genFicheDestroy(def, {cert}) itself (the official verdict) AND a
//    replica of its loop (the same code: makeSim, makeLoadTest destroy, ult 3 U, ramp 12 s) that records the FRAME each member breaks -> the break ORDER.
//    For each: verdict, yieldAt, breakAt, brokeAt, brokeKey, firstBreak {beam, tags, cls, seam, how}, the first 5 broken (order), cert.ult.
//    For the first-broken member: in the map? (r), its STAMPED fu / fc0 (the certified sim) vs its PHYSICS ceiling (makeSim without the certificate, as the probe).
// --core=tools/flight_core_k1.js: the local copy whose GEN_SIZE_MAP line keeps kMul (k unchanged; section + mass only) - never committed.
'use strict';
const fs = require('fs'), path = require('path');
const args = process.argv.slice(2), opt = (k, d) => { const a = args.find(x => x.startsWith('--' + k + '=')); return a ? a.split('=').slice(1).join('=') : d; };
const FILE = args.find(a => !a.startsWith('--')), CORE = opt('core', 'tools/flight_core.js');
const C = require(path.resolve(CORE)), LB = require(path.resolve('tools/_load_build.js'));
for (const a of args.filter(x => x.startsWith('--rule='))) { const [k, v] = a.slice(7).split('='); C.GEN_RULES[k] = +v; }   // deform-tailframe: --rule=k=v as _size_probe
const ROUNDS = +opt('rounds', 3), CAP = +opt('cap', 4), TOL = +opt('tol', 1.02);
const keyOf = b => (b.a < b.b ? b.a + ',' + b.b : b.b + ',' + b.a);
const classOf = b => b.seam === 'fitting' ? 'fittings' : b.cls === 'tail' ? 'tail' : /^(wing|strut|interplane|cabane|wire|bracing)$/.test(b.cls || '') ? 'wing' : 'fuselage';
function build(spec, map) { C.genSizeMapSet(map && Object.keys(map).length ? map : null); try { return C.buildGen(spec); } finally { C.genSizeMapSet(null); } }
function ratios(def, cert) {   // _size_probe.js verbatim
  const K = C.GEN_CERT, DS = C.makeSim(Object.assign({}, def, { cert: null, params: Object.assign({}, def.params, { damage: true }) }), null);
  const isEng = i => /^(ENG|CGE)/.test(def.nodes[i].tag || ''); const out = [];
  def.beams.forEach((b, i) => {
    if (b.cls === 'gear' || (isEng(b.a) && isEng(b.b))) return;
    const s = DS.beams[i], fuP = s.fu, fcP = s.fc0; if (!(fuP < Infinity) && !(fcP < Infinity)) return;
    const rt = fuP < Infinity ? 1.5 * K.m * cert.Ft[i] * (b.seam ? K.uFit : K.uMember) / fuP : 0; let rc = 0;
    if (!b.tens && fcP < Infinity && fcP > 0) { rc = 1.5 * K.m * cert.Fc[i] * K.uMember / fcP; const R = C.GEN_CRASH[b.mat], crush = R && R.cy ? R.cy * b.A : 0; if (rc > 1 && crush > 0 && fcP < 0.999 * crush) rc = Math.sqrt(rc); }
    const r = Math.max(rt, rc); if (r > 1) out.push({ i, key: keyOf(b), r });
  }); return out;
}
const spec = LB.loadBuild(path.resolve(FILE)).spec;
let map = {}, rounds = [];
if (opt('map', '')) map = JSON.parse(fs.readFileSync(opt('map'), 'utf8'));
else { let def = build(spec, map);
  for (let k = 0; k <= ROUNDS; k++) { const cert = C.genCertify(def), over = ratios(def, cert).filter(x => x.r > TOL); rounds.push({ k, under: over.length, atCap: over.filter(x => (map[x.key] || 1) >= CAP - 1e-9).length });
    if (!over.length || k === ROUNDS) break; for (const x of over) map[x.key] = Math.min(CAP, (map[x.key] || 1) * x.r); def = build(spec, map); } }
if (opt('mapout', '')) fs.writeFileSync(opt('mapout'), JSON.stringify(map));
const tags = (def, i) => (def.nodes[def.beams[i].a].tag || def.beams[i].a) + '-' + (def.nodes[def.beams[i].b].tag || def.beams[i].b);
function side(def, name) {
  const world = def.parts && def.parts.floats && typeof C.makeWorld === 'function' ? C.makeWorld() : null;
  C.genCertAttach(def, { world }); const cert = def.cert;
  const off = C.genFicheDestroy(def, { cert });
  // the replica, with the break order
  const S = def.spec || {}, U = C.GEN_LOAD_ULT, d2 = Object.assign({}, def, { params: Object.assign({}, def.params, { damage: true }), cert });
  const sim = C.makeSim(d2, null); sim.reset(0);
  const rig = C.makeLoadTest(sim, d2, { material: (S.fuselage && S.fuselage.material) || undefined, wingMaterial: C.genSurfKey(S, 'wing', 0), destroy: true, ult: 3 * U, rampS: 12 });
  const order = []; let frames = 0; const seen = new Uint8Array(sim.beams.length);
  if (rig.state.ok) while (!rig.state.done && frames < 60 * 120) { rig.step(1 / 60); frames++; sim.beams.forEach((b, i) => { if (b.broken && !seen[i]) { seen[i] = 1; order.push({ i, t: +(frames / 60).toFixed(2) }); } }); }
  const st = rig.state;
  const phys = C.makeSim(Object.assign({}, def, { cert: null, params: Object.assign({}, def.params, { damage: true }) }), null);
  const fb = off.firstBreak; const fbi = fb ? fb.beam : null;
  const memb = i => { const b = def.beams[i]; return { beam: i, tags: tags(def, i), cls: b.cls, seam: b.seam || null, cls4: classOf(b), sized: map[keyOf(b)] > 1 ? +map[keyOf(b)].toFixed(3) : false,
    fuStamped: +(sim.beams[i].fu / 1e3).toFixed(3), fcStamped: sim.beams[i].fc0 == null ? null : +(sim.beams[i].fc0 / 1e3).toFixed(3), fuPhys: +(phys.beams[i].fu / 1e3).toFixed(3), fcPhys: phys.beams[i].fc0 == null ? null : +(phys.beams[i].fc0 / 1e3).toFixed(3) }; };
  return { side: name, ult: cert.ult, limit: cert.limit, verdict: off.verdict, yieldAt: off.yieldAt, breakAt: off.breakAt, brokeAt: off.brokeAt, brokeKey: off.brokeKey, brokeSeam: off.brokeSeam,
    firstBreak: fb ? Object.assign(memb(fbi), { how: fb.how }) : null, nBroken: off.broken.length,
    replica: { verdict: st.verdict, breakAt: st.breakAt, brokeAt: st.brokeAt, same: st.verdict === off.verdict },
    first5: order.slice(0, 5).map(o => Object.assign(memb(o.i), { t: o.t })) };
}
const res = { tol: TOL, roundsMax: ROUNDS, cap: CAP, file: FILE, core: CORE, mapFrom: opt('map', '') || 'loop', rounds, sized: Object.keys(map).length };
res.unsized = side(build(spec, {}), 'unsized');
res.sized = side(build(spec, map), 'sized');
console.log(JSON.stringify(res));
