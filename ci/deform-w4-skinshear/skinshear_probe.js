// ci/deform-w4-skinshear/skinshear_probe.js - a node PROBE (no gate), one side (B 275d762ee / F c4a525f10 / L c49238834).
// Run from flyDiy/ of that side's BUILT worktree:
//   node <path>/skinshear_probe.js <side> <keys.txt> <shard> <nShards> <out.jsonl> <envDir> [full|std]
// keys.txt: lines "<i> <key>" (certfix's keys63.txt: certconv's index and key; "file#patchKey" = the validated table's twin;
// the user's own cards builds/player/* get indices 100+). Per build:
//  THE STANDARD COLUMNS (certfix's, unchanged): genCertify (limit, ult, v, cases, each static case's solve via put(): conv,
//  res, iters; cert.unconv), genFicheDestroy (verdict, brokeAt, breakAt, yieldAt, first break: beam, end tags, cls, how),
//  the times; envDir/<i>.json: the envelopes (names, Ft, Fc, byT, byC) and each member's tags (certfix's file), plus
//  A (each member's section, m2) and mem (each member's billed kilos, from the billing hook) for the B/F compare.
//  THE JOB'S COLUMNS: wingKey (genSurfKey(spec, 'wing', k) for each wing k) and its row's skinShear / coverGauged flags;
//  genShakedown(def, {corners:false}): empty, payload, mass, Vs, VsFlap, VAppr (= Vref: 1.3 Vso, 64_gen_build 1102), TORun,
//  Sw; the real empty from tools/real_refs.js (PLANES[x].file -> REFS[ref].empty) when the card has one; the wing structure
//  split as ls4mass's report.py groups it (the ledger's 'wings' row = members + cover + points; members: spanwise caps
//  (WF/WR/WB to the same tag, mostly spanwise), chordwise / webs (wing tag to another wing tag), root fittings (a wing node to
//  an S<n> fuselage node), other members; points: ribs (the pt() calls on a ribM line) / other), kg and kg/m2 of Sw; the
//  'bracing' row too; a sha256 of the def (nodes p/m/tag, beams' own fields) and of the A list.
//  [full only] the bench on OWN caps (ls4f mode A): genCertSystem / genCertForces at 1 / 2 / 3 g (genCertBench), caps fu / fc0
//  of a damage-on sim with cert null; per g from 1 g and the highest converged of 3 / 2 g; the first wing member to its own
//  cap and its g; THE 4-s STATE: genCertSettled(def) - the 4 s on the wheels (or water) every certificate landing starts
//  from (66_gen_cert 746-764): its CG height (node-mass weighted), lowest node height, largest node speed (the snapshot's
//  A[0] / A[1]: positions / velocities).
// THE CORE IS COMPILED IN MEMORY (tools/flight_core.js read, edited, Module._compile under a .js-less name; nothing on disk):
// certfix's put() hook and ls4mass's three billing hooks and its ledger reset. They report; they change nothing.
'use strict';
const path = require('path'), fs = require('fs'), Module = require('module'), crypto = require('crypto');
const ROOT = process.cwd(), T = path.join(ROOT, 'tools');
const LB = require(path.join(T, '_load_build.js'));
const RR = require(path.join(T, 'real_refs.js'));
const [side, KEYS, shard, nSh, OUT, ENV, MODE] = [process.argv[2], process.argv[3], +process.argv[4], +process.argv[5], process.argv[6], process.argv[7], process.argv[8] || 'auto'];
const KL = fs.readFileSync(KEYS, 'utf8').trim().split('\n').map(l => { const s = l.indexOf(' '); return { i: +l.slice(0, s), key: l.slice(s + 1).trim() }; });
let src = fs.readFileSync(path.join(T, 'flight_core.js'), 'utf8');
const EDITS = [
  ['const put = (name, Fb) => { if (!Fb) return;', 'const put = (name, Fb) => { if (globalThis.__PUT) globalThis.__PUT(name, Fb); if (!Fb) return;'],
  ['  const ledger = {};', '  const ledger = {}; if (globalThis.__LMreset) globalThis.__LMreset();'],
  ['      bill(2 * h, 2 * h * MM.price);          // ...and priced as it (G179)',
   '      if (globalThis.__LM) globalThis.__LM({ t: "mem", sec: SEC, cls, a, b, ta: nodes[a].tag, tb: nodes[b].tag, dz: Math.abs(P[a][2] - P[b][2]), dx: Math.abs(P[a][0] - P[b][0]), dy: Math.abs(P[a][1] - P[b][1]), web: !!(opt && opt.web), chord: !!(opt && opt.chord), strut: (opt && opt.strut) || null, m: 2 * h });\n      bill(2 * h, 2 * h * MM.price);          // ...and priced as it (G179)'],
  ['    for (const i of ids) nodes[i].m += per;\n    bill(m, m * MB.price);',
   '    for (const i of ids) nodes[i].m += per;\n    if (globalThis.__LM) globalThis.__LM({ t: "cover", sec: SEC, area, m });\n    bill(m, m * MB.price);'],
  ['  const pt = (i, m) => { nodes[i].m += m; bill(m, 0); };',
   '  const pt = (i, m) => { nodes[i].m += m; if (globalThis.__LM) globalThis.__LM({ t: "pt", sec: SEC, tag: nodes[i].tag, m, at: ((new Error().stack.split("\\n")[2] || "").match(/:(\\d+):\\d+\\)?$/) || [])[1] }); bill(m, 0); };'],
];
for (const [o, n] of EDITS) { const k = src.split(o).length - 1; if (k !== 1) throw new Error('anchor found ' + k + ' times: ' + o.slice(0, 70)); src = src.replace(o, () => n); }
const fn = path.join(T, 'flight_core_skinshear');
const m = new Module(fn, module); m.filename = fn; m.paths = Module._nodeModulePaths(T); m._compile(src, fn);
const C = m.exports;
const LINES = src.split('\n');
fs.mkdirSync(ENV, { recursive: true });
const tagOf = (def, b) => b.a + '(' + (def.nodes[b.a].tag || '-') + ')-' + b.b + '(' + (def.nodes[b.b].tag || '-') + ')';
const clsOf = b => b.cls || (b.gear ? 'gear' : 'chassis');
const kT = b => (b.kTrue != null ? b.kTrue : b.k);
const REAL = {}; for (const p of Object.values(RR.PLANES)) if (p.file && p.ref && RR.REFS[p.ref] && RR.REFS[p.ref].empty != null) REAL[p.file] = { empty: RR.REFS[p.ref].empty, ref: p.ref };
const WT = new Set(['WF', 'WR', 'WB', 'WB2']);
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
function defBytes(def) {
  const nodes = def.nodes.map(n => ({ p: n.p, m: n.m, tag: n.tag || null }));
  const beams = def.beams.map(b => { const o = {}; for (const k of Object.keys(b).sort()) if (typeof b[k] !== 'function') o[k] = b[k]; return o; });
  return JSON.stringify({ nodes, beams });
}
for (let q = 0; q < KL.length; q++) {
  if (q % nSh !== shard) continue;
  const { i, key } = KL[q], h = key.indexOf('#'), file = h >= 0 ? key.slice(0, h) : key, patchKey = h >= 0 ? key.slice(h + 1) : null;
  const row = { side, i, key };
  const t0 = Date.now();
  try {
    let log = [];
    globalThis.__LMreset = () => { log = []; };
    globalThis.__LM = e => log.push(e);
    const lb = LB.loadBuild(file, patchKey ? { patch: LB.VALIDATED[patchKey].patch } : undefined);
    if (lb.errors && lb.errors.length) row.loadErrors = lb.errors;
    const spec = C.genMigrateSpec(lb.spec);
    const def = C.buildGen(spec);
    const billLog = log; globalThis.__LM = null;
    row.name = lb.name; row.nb = def.beams.length;
    const nW = (spec.wings || []).length || 1;
    row.wingKey = []; for (let k = 0; k < nW; k++) { let key2 = null; try { key2 = C.genSurfKey(spec, 'wing', k); } catch (e) { key2 = 'ERR'; } row.wingKey.push(key2); }
    const SM = C.GEN_SURF_MATERIALS;
    row.skinShear = row.wingKey.map(k => !!(SM[k] && SM[k].skinShear)); row.coverGauged = row.wingKey.map(k => !!(SM[k] && SM[k].coverGauged));
    row.composite = row.wingKey.some(k => k === 'glass' || k === 'carbon' || k === 'dtube');
    const sh = C.genShakedown(def, { corners: false });
    for (const k of ['empty', 'payload', 'mass', 'Vs', 'VsFlap', 'VAppr', 'TORun', 'Sw', 'span']) row[k] = sh[k] != null ? sh[k] : null;
    row.real = REAL[file] || null;
    const led = def.parts && def.parts.ledger || {};
    row.ledgerWings = led.wings ? led.wings.mass : null; row.ledgerBracing = led.bracing ? led.bracing.mass : null;
    const grp = { caps: 0, chord: 0, chordFlagged: 0, root: 0, otherMem: 0, skin: 0, skinA: 0, ribs: 0, otherPt: 0 };
    const mem = new Array(def.beams.length).fill(null);
    for (const e of billLog) {
      if (e.sec !== 'wings') continue;
      if (e.t === 'mem') {
        if (!e.strut && WT.has(e.ta) && WT.has(e.tb)) { if (e.ta === e.tb && e.dz > Math.max(e.dx, e.dy)) grp.caps += e.m; else { grp.chord += e.m; if (e.chord) grp.chordFlagged += e.m; } }
        else if (!e.strut && /\bS\d/.test((e.ta || '') + ' ' + (e.tb || ''))) grp.root += e.m;
        else grp.otherMem += e.m;
      } else if (e.t === 'cover') { grp.skin += e.m; grp.skinA += e.area; }
      else if (e.t === 'pt') { const line = LINES[+e.at - 1] || ''; if (/ribM/.test(line)) grp.ribs += e.m; else grp.otherPt += e.m; }
    }
    row.wing = grp;
    // each member's billed kilos, matched to def.beams by its end nodes (the hook's a, b), for the B/F compare
    const byEnds = {}; for (const e of billLog) if (e.t === 'mem') { const k = Math.min(e.a, e.b) + '-' + Math.max(e.a, e.b); (byEnds[k] = byEnds[k] || []).push(e.m); }
    def.beams.forEach((b, bi) => { const k = Math.min(b.a, b.b) + '-' + Math.max(b.a, b.b); const L = byEnds[k]; mem[bi] = L && L.length ? L.shift() : null; });
    const bytes = defBytes(def); row.defSha = sha(bytes); row.ASha = sha(JSON.stringify(def.beams.map(b => b.A)));
    if (/cub_2026-09-20_corrected|cessna172r_2026-11-08|pc6_drafting_2026-11-11|jodel_2026-09-20_corrected/.test(file) && !patchKey) fs.writeFileSync(path.join(ENV, 'def_' + i + '.json'), bytes);
    const puts = [];
    globalThis.__PUT = (name, Fb) => puts.push(Fb ? { name, conv: Fb.conv, res: Fb.res, iters: Fb.iters, steps: Fb.steps || 0 } : { name, nul: true });
    const t1 = Date.now();
    const cert = C.genCertify(def);
    row.certMs = Date.now() - t1;
    delete globalThis.__PUT;
    row.v = cert.v; row.limit = cert.limit; row.ult = cert.ult; row.nCases = cert.names.length; row.nPut = puts.length;
    row.puts = puts; row.unconv = cert.unconv || null;
    const t2 = Date.now();
    const FD = C.genFicheDestroy(def, { cert });
    row.destroyMs = Date.now() - t2;
    row.verdict = FD.ok ? FD.verdict : 'NOT RUN: ' + FD.why; row.brokeAt = FD.brokeAt; row.breakAt = FD.breakAt; row.yieldAt = FD.yieldAt; row.brokeKey = FD.brokeKey || null;
    row.firstBreak = FD.firstBreak || null;
    if (FD.firstBreak && FD.firstBreak.beam >= 0) { row.firstBreak.tags = tagOf(def, def.beams[FD.firstBreak.beam]); row.firstBreak.cls = row.firstBreak.cls || clsOf(def.beams[FD.firstBreak.beam]); }
    const full = MODE === 'full' || (MODE === 'auto' && (row.composite || i >= 100));
    if (full) {
      const t3 = Date.now();
      const b0 = C.genCertBench(def, 0); let SY = null; const sys = () => SY || (SY = C.genCertSystem(def, { kOf: kT, sub: def.params.substepsTrue || def.params.substeps, pinned: b0.pinned, pos: b0.pos }));
      const DSo = C.makeSim(Object.assign({}, def, { cert: null, params: Object.assign({}, def.params, { damage: true }) }), null); DSo.reset(0);
      const sol = {}; for (const nz of [1, 2, 3]) sol[nz] = C.genCertForces(sys, C.genCertBench(def, nz).F);
      const HI = sol[3].conv < 1e-3 ? 3 : (sol[2].conv < 1e-3 ? 2 : 3);
      const W = [];
      def.beams.forEach((b, bi) => { if (clsOf(b) !== 'wing') return; const d = DSo.beams[bi], F1 = sol[1][bi], per = (sol[HI][bi] - F1) / (HI - 1), cap = per >= 0 ? d.fu : d.fc0, g = per !== 0 ? 1 + (Math.sign(per) * cap - F1) / per : Infinity; if (g > 0 && isFinite(g)) W.push({ bi, g, tags: tagOf(def, b), how: per >= 0 ? 'T' : 'C', cap }); });
      W.sort((a, b) => a.g - b.g);
      row.ownCaps = { conv: [sol[1].conv, sol[2].conv, sol[3].conv], HI, first: W.slice(0, 3), ms: Date.now() - t3 };
      try {
        const snap = C.genCertSettled(def);
        const SP_ = snap && snap.A && snap.A[0], SV_ = snap && snap.A && snap.A[1];   // the sim's snap(): A[0] positions, A[1] velocities (n x 3), A[3] masses
        if (SP_ && SP_.length === def.nodes.length * 3) { let ms = 0, my = 0, ymin = Infinity, vmax = 0; def.nodes.forEach((n, j) => { ms += n.m; my += n.m * SP_[j*3+1]; if (SP_[j*3+1] < ymin) ymin = SP_[j*3+1]; if (SV_) vmax = Math.max(vmax, Math.hypot(SV_[j*3], SV_[j*3+1], SV_[j*3+2])); });
          row.settled = { cgY: my / ms, yMin: ymin, vMax: SV_ ? vmax : null, t: snap.S ? snap.S[2] : null }; }
        else row.settled = { none: true, keys: snap ? Object.keys(snap).slice(0, 12) : null };
      } catch (e) { row.settled = { error: String(e.message || e).slice(0, 200) }; }
    }
    fs.writeFileSync(path.join(ENV, i + '.json'), JSON.stringify({ names: cert.names, Ft: Array.from(cert.Ft), Fc: Array.from(cert.Fc), byT: Array.from(cert.byT), byC: Array.from(cert.byC), tags: def.beams.map(b => tagOf(def, b)), A: def.beams.map(b => b.A), mem }));
  } catch (err) { row.error = String(err && err.stack || err).slice(0, 600); delete globalThis.__PUT; }
  row.ms = Date.now() - t0;
  fs.appendFileSync(OUT, JSON.stringify(row) + '\n');
  console.log(new Date().toISOString() + ' ' + side + ' ' + i + ' ' + key + ' ' + (row.error ? 'ERROR ' + row.error.split('\n')[0] : 'wing ' + row.wingKey.join('/') + ' empty ' + (row.empty != null ? row.empty.toFixed(2) : '-') + ' limit ' + row.limit + ' verdict ' + row.verdict + (row.ownCaps ? ' owncap ' + (row.ownCaps.first[0] ? row.ownCaps.first[0].tags + ' ' + row.ownCaps.first[0].g.toFixed(2) + ' g' : '-') : '')) + ' (' + row.ms + ' ms)');
}
console.log('SHARD-END ' + side + ' ' + shard + '/' + nSh);
