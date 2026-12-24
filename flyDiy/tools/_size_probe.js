#!/usr/bin/env node
// WS-524 THE SIZING PASS, AS A PROBE (Deform 23 Dec, A0's go: "honest, never silent, cached"; nothing is wired into the
// game until the user has seen the fleet table). For each build: certify, read every member's physics ceiling (the
// section x material, Euler, the seams: the same figures the sim stamps against), grow each member the certificate asks
// more of by r = ask / ceiling (its section, k and billed mass all x r, through 61_gen_frame's GEN_SIZE_MAP), certify
// the sized aeroplane again, up to --rounds times, until no member is past 1.02. Reports the empty mass (real_check's
// ledger definition) before / after, the kg added by class, the destroy verdict before / after, the members still
// past their ceiling at the cap, and the certificate's time.
//
//   node tools/_size_probe.js <build.json> [more.json ...] [--rounds=3] [--cap=4] [--tol=1.02] [--out=file.jsonl] [--mapdir=dir]
//
// --mapdir: each card's final map (map_<card>.json) and its record (sz_<card>.jsonl) - what tools/size_cards.js --from
// writes into the cards (USER 23 Dec: the production cut is --tol=1.02 --rounds=5 --cap=8). The card's own spec.sizing is
// ignored here (genSizeMapSet: null = unsized, whatever the card carries)
//
// The gear (its own bracket, gearStamp) and the engine's own members (both ends on ENG / CGE) are not sized, as the
// certificate does not stamp them from the envelope. A member whose compression ceiling is its Euler load (below the
// crush) grows by the square root of its ratio (the solver's Euler goes with A^2: a tube grown in proportion).
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname, C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js'));
const args = process.argv.slice(2), opt = (k, d) => { const a = args.find(x => x.startsWith('--' + k + '=')); return a ? a.split('=').slice(1).join('=') : d; };
const files = args.filter(a => !a.startsWith('--'));
const ROUNDS = +opt('rounds', 3), CAP = +opt('cap', 4), OUT = opt('out', ''), TOL = +opt('tol', 1.02), MAPDIR = opt('mapdir', '');
// --capfit: a FITTING's own cap (a machined fitting weighs grams: WS-536), the members' --cap otherwise; --rule=k=v sets a
// GEN_RULES row for the run (the measuring switches, e.g. --rule=tailRootFrame=1)
const CAPF = +opt('capfit', CAP);
for (const a of args.filter(x => x.startsWith('--rule='))) { const [k, v] = a.slice(7).split('='); C.GEN_RULES[k] = +v; }
const capOf = cls0 => cls0 === 'fitting' ? CAPF : CAP;
if (!files.length) { console.log('usage: node tools/_size_probe.js <build.json> ... [--rounds=3] [--cap=4] [--out=file.jsonl]'); process.exit(2); }
const now = () => Date.now();
const keyOf = b => (b.a < b.b ? b.a + ',' + b.b : b.b + ',' + b.a);
const classOf = b => b.seam === 'fitting' ? 'fittings' : b.cls === 'tail' ? 'tail'
  : /^(wing|strut|interplane|cabane|wire|bracing)$/.test(b.cls || '') ? 'wing' : 'fuselage';
const emptyOf = def => { const L = (def.parts && def.parts.ledger) || {}; let e = 0; for (const k in L) if (!L[k].payload) e += L[k].mass; return e; };
const ledgerOf = def => { const L = (def.parts && def.parts.ledger) || {}, o = {}; for (const k in L) if (!L[k].payload) o[k] = +L[k].mass.toFixed(2); return o; };
function build(spec, map) { C.genSizeMapSet(map && Object.keys(map).length ? map : null); try { return C.buildGen(spec); } finally { C.genSizeMapSet(undefined); } }
function ratios(def, cert) {
  const K = C.GEN_CERT, DS = C.makeSim(Object.assign({}, def, { cert: null, params: Object.assign({}, def.params, { damage: true }) }), null);
  const isEng = i => /^(ENG|CGE)/.test(def.nodes[i].tag || '');
  const out = [];
  def.beams.forEach((b, i) => {
    if (b.cls === 'gear' || (isEng(b.a) && isEng(b.b))) return;
    const s = DS.beams[i], fuP = s.fu, fcP = s.fc0;
    if (!(fuP < Infinity) && !(fcP < Infinity)) return;
    const rt = fuP < Infinity ? 1.5 * K.m * cert.Ft[i] * (b.seam ? K.uFit : K.uMember) / fuP : 0;
    let rc = 0;
    if (!b.tens && fcP < Infinity && fcP > 0) {
      rc = 1.5 * K.m * cert.Fc[i] * K.uMember / fcP;
      const R = C.GEN_CRASH[b.mat], crush = R && R.cy ? R.cy * b.A : 0;
      if (rc > 1 && crush > 0 && fcP < 0.999 * crush) rc = Math.sqrt(rc);   // Euler-governed: A^2
    }
    const r = Math.max(rt, rc);
    if (r > 1) out.push({ i, key: keyOf(b), r, rt, rc, cls: classOf(b), seam: b.seam, tags: (def.nodes[b.a].tag || b.a) + '-' + (def.nodes[b.b].tag || b.b),
                          by: rt >= rc ? (cert.names[cert.byT[i]] || '?') : (cert.names[cert.byC[i]] || '?') });
  });
  return out;
}
function destroyOf(def) { try { const v = C.genFicheDestroy(def); return v && (v.verdict || v.text || JSON.stringify(v).slice(0, 80)); } catch (e) { return 'ERR ' + e.message.slice(0, 60); } }
const lines = [];
for (const f of files) {
  const t0 = now(), rec = { file: f, rounds: [] };
  try {
    const spec = LB.loadBuild(path.resolve(f)).spec;
    let map = {}, def = build(spec, map);
    rec.empty0 = +emptyOf(def).toFixed(2); rec.ledger0 = ledgerOf(def);
    let cert = null;
    for (let k = 0; k <= ROUNDS; k++) {
      const tc = now(); cert = C.genCertify(def); const ms = now() - tc;
      const R = ratios(def, cert), over = R.filter(x => x.r > TOL);
      rec.rounds.push({ k, certMs: ms, under: over.length, worst: over.sort((a, b) => b.r - a.r).slice(0, 5).map(x => [x.tags, x.cls, +x.r.toFixed(2), x.by]),
                        unconv: cert.unconv ? Object.keys(cert.unconv).length : 0 });
      if (k === 0) { rec.destroy0 = destroyOf(Object.assign(def, { cert })); }
      if (!over.length || k === ROUNDS) { rec.stillUnder = over.length; rec.atCap = over.filter(x => (map[x.key] || 1) >= capOf(x.seam) - 1e-9).map(x => [x.tags, x.cls, +x.r.toFixed(2), x.by]); break; }
      for (const x of over) map[x.key] = Math.min(capOf(x.seam), (map[x.key] || 1) * x.r);
      def = build(spec, map);
      const hit = def.beams.filter(b => map[keyOf(b)] > 1).length;
      rec.rounds[rec.rounds.length - 1].mapped = Object.keys(map).length; rec.rounds[rec.rounds.length - 1].hit = hit;
    }
    def.cert = cert;
    rec.empty1 = +emptyOf(def).toFixed(2); rec.ledger1 = ledgerOf(def); rec.destroy1 = destroyOf(def);
    rec.sized = Object.keys(map).length;
    if (MAPDIR) { fs.mkdirSync(MAPDIR, { recursive: true }); fs.writeFileSync(path.join(MAPDIR, 'map_' + path.basename(f, '.json') + '.json'), JSON.stringify(map)); }
    // the kg by class: the map restricted to one class at a time (builds only, no certificate)
    const def0 = build(spec, {}), cls0 = {}; def0.beams.forEach(b => { cls0[keyOf(b)] = classOf(b); });
    rec.kgByClass = {};
    for (const c of ['fittings', 'tail', 'wing', 'fuselage']) {
      const m = {}; for (const k in map) if (cls0[k] === c) m[k] = map[k];
      rec.kgByClass[c] = Object.keys(m).length ? +(emptyOf(build(spec, m)) - rec.empty0).toFixed(2) : 0;
    }
  } catch (e) { rec.err = e.message.slice(0, 200); }
  rec.ms = now() - t0;
  const ln = JSON.stringify(rec); lines.push(ln); console.log(ln);
  if (OUT) fs.appendFileSync(OUT, ln + '\n');
  if (MAPDIR) fs.writeFileSync(path.join(MAPDIR, 'sz_' + path.basename(f, '.json') + '.jsonl'), ln + '\n');
}
