// [CLOUD] DEFORM deform-trim (A0 25 Dec): is a sized card on a HEAVY fixpoint? The core's own pass (66_gen_cert genSizeSteps,
// re-written here so it can start from a given map) and a TRIM: every mapped member taken back to what its worst case needs
// (r x its load ratio, at most halved a step), then the pass re-grows any member a case still asks more of. Never shipped
// as is: a light map that holds every case (short 0, or no more than the production map's) is the evidence for a ruling.
//   node trim.js <card> --mode=fresh|fromold|trim --out=<file.json> [--from=<sizing json: the map to start / trim from>]
const path = require('path'), fs = require('fs'), R = process.cwd();
const C = require(path.join(R, 'tools/flight_core.js')), LB = require(path.join(R, 'tools/_load_build.js'));
const args = process.argv.slice(2), opt = (k, d) => { const a = args.find(x => x.startsWith('--' + k + '=')); return a ? a.split('=').slice(1).join('=') : d; };
const card = args[0], mode = opt('mode', 'fresh'), out = opt('out'), t0 = Date.now();
const P = C.GEN_SIZE_PASS, tol = P.tol, cap = P.cap, capf = P.capfit || P.cap, ROUNDS = P.rounds;
const spec = LB.gameSpec(JSON.parse(fs.readFileSync(card, 'utf8')));
const bld = m => { C.genSizeMapSet(m && Object.keys(m).length ? m : null); try { return C.buildGen(JSON.parse(JSON.stringify(spec))); } finally { C.genSizeMapSet(undefined); } };
const empty = d => { const L = (d.parts && d.parts.ledger) || {}; let e = 0; for (const k in L) if (!L[k].payload) e += L[k].mass; return e; };
const certify = def => C.genCertify(def, { world: def.parts && def.parts.floats ? C.makeWorld() : null });
// genSizeRatios without its r > 1 filter: every member's worst-case ratio (the slack ones too)
function ratios(def, cert) {
  const K = C.GEN_CERT, DS = C.makeSim(Object.assign({}, def, { cert: null, params: Object.assign({}, def.params, { damage: true }) }), null);
  const isEng = i => /^(ENG|CGE)/.test(def.nodes[i].tag || ''), o = {};
  def.beams.forEach((b, i) => {
    if (b.cls === 'gear' || (isEng(b.a) && isEng(b.b))) return;
    const s = DS.beams[i], fuP = s.fu, fcP = s.fc0;
    if (!(fuP < Infinity) && !(fcP < Infinity)) return;
    const rt = fuP < Infinity ? 1.5 * K.m * cert.Ft[i] * (b.seam ? K.uFit : K.uMember) / fuP : 0;
    let rc = 0;
    if (!b.tens && fcP < Infinity && fcP > 0) { rc = 1.5 * K.m * cert.Fc[i] * K.uMember / fcP; const Rw = C.GEN_CRASH[b.mat], cr = Rw && Rw.cy ? Rw.cy * b.A : 0; if (rc > 1 && cr > 0 && fcP < 0.999 * cr) rc = Math.sqrt(rc); }
    o[C.genSizeKey(b)] = { r: Math.max(rt, rc), seam: b.seam, tags: (def.nodes[b.a].tag || b.a) + '-' + (def.nodes[b.b].tag || b.b), cls: b.cls };
  });
  return o;
}
const d0 = bld(null), e0 = empty(d0);
const mirK = C.genCertMirrorAll(d0).map(([i, j]) => [C.genSizeKey(d0.beams[i]), C.genSizeKey(d0.beams[j])]);
const mirror = map => { for (const [a, b] of mirK) { const r = Math.max(map[a] || 1, map[b] || 1); if (r > 1) { map[a] = r; map[b] = r; } } };
const log = [];
function pass(map0, tag) {
  const map = Object.assign({}, map0); let def = Object.keys(map).length ? bld(map) : d0;
  for (let k = 0; k <= ROUNDS; k++) {
    const Rr = ratios(def, certify(def)), over = Object.entries(Rr).filter(([, x]) => x.r > tol);
    log.push(tag + ' round ' + k + ' under ' + over.length + ' kg ' + (empty(def) - e0).toFixed(2) + ' ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s'); console.log(log[log.length - 1]);
    if (!over.length || k === ROUNDS) return { map, short: over.length, under: over.sort((a, b) => b[1].r - a[1].r).slice(0, 8).map(([k2, x]) => [x.tags, x.cls, +x.r.toFixed(2)]) };
    for (const [key, x] of over) map[key] = Math.min(x.seam === 'fitting' ? capf : cap, (map[key] || 1) * x.r);
    mirror(map); def = bld(map);
  }
}
const from = opt('from') ? JSON.parse(fs.readFileSync(opt('from'), 'utf8')) : null, M0 = from ? (from.map || (from.spec && from.spec.sizing && from.spec.sizing.map) || from) : {};
let res;
if (mode === 'fresh') res = pass({}, 'fresh');
else if (mode === 'fromold') res = pass(M0, 'fromold');
else if (mode === 'trim') {
  let map = Object.assign({}, M0);
  for (let it = 0; it < 4; it++) {
    const def = bld(map), Rr = ratios(def, certify(def)); let cut = 0;
    for (const key of Object.keys(map)) { const x = Rr[key]; if (x && x.r < 0.98) { map[key] = Math.max(1, map[key] * Math.max(0.5, x.r)); cut++; } }
    for (const key of Object.keys(map)) if (!(map[key] > 1.0001)) delete map[key];
    mirror(map);
    log.push('trim ' + it + ': ' + cut + ' members taken back'); console.log(log[log.length - 1]);
    const p = pass(map, 'trim' + it); map = p.map; res = p;
    if (!cut) break;
  }
}
const d1 = bld(res.map), kg = +(empty(d1) - e0).toFixed(2), byC = {};
for (const b of d0.beams) { const k = C.genSizeKey(b); if (res.map[k] > 1) { const c = b.seam === 'fitting' ? 'fittings' : b.cls === 'tail' ? 'tail' : /^(wing|strut|interplane|cabane|wire|bracing)$/.test(b.cls || '') ? 'wing' : 'fuselage'; byC[c] = (byC[c] || 0) + 1; } }
const O = { card, mode, kg, short: res.short, under: res.under, members: Object.keys(res.map).length, byClass: byC, log, s: (Date.now() - t0) / 1000, map: res.map };
if (out) fs.writeFileSync(out, JSON.stringify(O));
console.log('RESULT ' + JSON.stringify({ card: path.basename(card), mode, kg, short: res.short, members: O.members, byClass: byC, s: O.s }));
