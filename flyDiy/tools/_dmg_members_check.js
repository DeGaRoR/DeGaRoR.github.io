#!/usr/bin/env node
// GATE DMGMEMBERS (G1810-G1817, DMG-D1a MEMBERS) - the members' own limits on top of TREE-CRASH's loop
// (DEFORM-AND-BREAK §4.0, §4.1, §4.4, §7.1, §7.2), on the user's validated builds, damage ON (params.damage true):
//   1. THE SEAMS (G1810): every member carries `seam` (null / fitting / rivet / bond / opening) and `grp`; a member
//      joining two parts is a fitting in a group
//   2. THE GROUPS ARE CLOSED SETS (G1815): the generator's assertion (61_gen_frame parts.dmg.issues) is empty, and in
//      the solver breaking ONE member of a group breaks exactly its group (the pair's own links with it) and no other;
//      breaking a pair's own link breaks nothing else
//   3. EULER (G1812): Fc = min(cy A, pi^2 E I / L^2) on the tube members (I of a thin tube of their A, D / wall 30): the
//      table, the reference 0.7 m 1" x 0.035" 4130 tube at ~0.75, and nothing else capped
//   4. THE SEAM RULES (G1811): fitting 1.15 x Fu brittle; rivet 0.7 x Fu, travel <= 2 %; bond 0.6-0.8 x Fu brittle,
//      seeded (two sims of a build the same, the scatter spread); opening Fu / Kt, Kt 1.5-2
//   5. WOOD'S RAGGED BREAK (G1814): spruce's tension strength +-15 % (seeded); on the bench to destruction a spruce
//      member that lets go cracks to 60 % (and 30 %) first: 2-3 stages, over milliseconds
//   6. THE KINK FLOOR (G1813): after a 30 m/s crash a kinked member's ends never come closer than half its crushed
//      length (its floor pushes), and nothing is non-finite
//   7. PARKED, NOTHING (§11.2): 10 s at rest on the wheels (the floats on the water): no yield, no frame armed
//   8. THE BREAK ORDER (G1816, §7.2): the bench to destruction (the garage's rig, damage on, the bags ramped to 60 g),
//      and TREECRASH's wing / centreline trunk flights at 30 m/s: the FIRST GROUP to break is a fitting's; the first
//      MEMBER to break is a fitting, a seam, or one folded round the trunk - never a ductile member broken by load
//      (anything else is printed REPORT, with where it is). A SIZED card's bench (25 Dec, A0 through REDS: its fittings
//      carry FAR 23's 1.15, the member fails first): nothing breaks before 1.5 x the category's limit g and a group
//      follows - its NEG the same bench with every material weakened to put the first break at 0.7 of that line (the break
//      g scales with strength: measured 0.48-0.53 at half); the first break and group are reported, never pinned
//   8d. THE 15 % BETWEEN THE JOINT AND ITS MEMBERS on a SIZED card (A0 25 Dec, read by REDS; GEN_CERT's ruling: a joint
//      lets go at the card's broke-at, 1.5 F_l m x uFit 1, every member 1.15 x further, uMember): on the stamped sim (sim.cert())
//      every fitting a certified case loads breaks at >= 1.0 x its certified ultimate, and every member BESIDE a loaded
//      fitting (sharing a node; not a seam, a gear or an engine member) at >= 1.15 x its own (tension fu / 1.5 F_l m Ft,
//      compression fc0 / 1.5 F_l m Fc, the lower). A member under 1.15 is one its physics caps (certStamp: min(the
//      certificate, the physics)): each is NAMED in PIN8D per plane, by its size key; a new one is red, the pin only
//      shrinks (A0's ruling). The lowest fitting and the lowest member ratio printed per plane. Its NEGs on the SOURCE:
//      the strongest loaded fitting set on the sim under its ultimate (x0.99), and the strongest unpinned member beside a
//      fitting set to exactly its certified load (x1.0) - each re-read through the same path must go red. (8691a30471's
//      sentence that a sized card's fittings carry FAR 23's 1.15 was wrong: the 15 % is on the members, by the ruling)
//   8. (2) narrowed (A0 + REDS 25 Dec): a sized card keeps the unsized order too - the first group a fitting's, the first
//      member a fitting, a seam, a fold or a brittle one - on top of nothing before 1.5 x the limit and a group following
//   2b. G1894's kink row kinks the strongest member NOT on a cluster cut (a cut member parts its cut by G1840: its own row,
//      the excluded case still held); its NEG the fraction cut to 0.02
// Run: node tools/_dmg_members_check.js   (one final `GATE DMGMEMBERS: PASS|FAIL`; the builds in parallel children)
'use strict';
const path = require('path');
const argv = process.argv.slice(2);
const L = require('./_treecrash_lib.js');

const SEAMS = [null, 'fitting', 'rivet', 'bond', 'opening'];
// 8d's pin (A0 25 Dec: named, by size key; it only shrinks without A0's ruling): the members beside a loaded fitting that
// stand under 1.15 x their certified ultimate, per validated build key, each with its cause (deform-dmge-3, the first run
// with the certificate stamped: 23 members - 22 at 1.126-1.149, the sizing pass's own tolerance; one at the map's cap)
const PIN8D_TOL = 'the sizing pass\'s tolerance (GEN_SIZE_PASS tol 1.02: a member is accepted down to 1.15 / 1.02 = 1.128 x its certified load) and its last round\'s load shift';
const PIN8D_CAP = 'the map\'s cap r 8: the card\'s own named short member (sizing.under HB-HB tail 1.29, elevUpD) - its tail drawing, after the release (the C172 trims)';
const PIN8D = {
  cub: [{ key: '2,4', at: 'S0TL-S1BL', f: 1.131, how: 'compression', why: PIN8D_TOL },
    { key: '3,5', at: 'S0TR-S1BR', f: 1.131, how: 'compression', why: PIN8D_TOL },
    { key: '63,75', at: 'HB-HB', f: 1.131, how: 'compression', why: PIN8D_TOL },
    { key: '56,63', at: 'HB-HF', f: 1.132, how: 'compression', why: PIN8D_TOL },
    { key: '68,75', at: 'HB-HF', f: 1.132, how: 'compression', why: PIN8D_TOL },
    { key: '4,8', at: 'S1BL-S2BL', f: 1.137, how: 'compression', why: PIN8D_TOL },
    { key: '5,9', at: 'S1BR-S2BR', f: 1.137, how: 'compression', why: PIN8D_TOL },
    { key: '55,67', at: 'HF-HF', f: 1.142, how: 'tension', why: PIN8D_TOL }],
  jodel: [{ key: '80,85', at: 'HB-HF', f: 1.13, how: 'compression', why: PIN8D_TOL },
    { key: '89,94', at: 'HB-HF', f: 1.13, how: 'compression', why: PIN8D_TOL },
    { key: '85,94', at: 'HB-HB', f: 1.132, how: 'compression', why: PIN8D_TOL },
    { key: '82,91', at: 'HR-HR', f: 1.138, how: 'compression', why: PIN8D_TOL },
    { key: '80,82', at: 'HR-HF', f: 1.14, how: 'compression', why: PIN8D_TOL },
    { key: '89,91', at: 'HR-HF', f: 1.14, how: 'compression', why: PIN8D_TOL }],
  metal: [{ key: '81,93', at: 'HB-HB', f: 0.888, how: 'compression', why: PIN8D_CAP, decl: ['HB-HB', 'tail'] },
    { key: '73,85', at: 'HF-HF', f: 1.126, how: 'tension', why: PIN8D_TOL },
    { key: '77,89', at: 'HR-HR', f: 1.13, how: 'compression', why: PIN8D_TOL },
    { key: '77,78', at: 'HR-HR', f: 1.131, how: 'compression', why: PIN8D_TOL },
    { key: '89,90', at: 'HR-HR', f: 1.131, how: 'compression', why: PIN8D_TOL },
    { key: '81,82', at: 'HB-HB', f: 1.138, how: 'compression', why: PIN8D_TOL },
    { key: '93,94', at: 'HB-HB', f: 1.138, how: 'compression', why: PIN8D_TOL },
    { key: '73,74', at: 'HF-HF', f: 1.149, how: 'tension', why: PIN8D_TOL },
    { key: '85,86', at: 'HF-HF', f: 1.149, how: 'tension', why: PIN8D_TOL }],
};
for (const k in PIN8D) for (const x of PIN8D[k]) if (x.f < 1 && !x.decl) throw new Error('PIN8D ' + k + ' ' + x.at + ' [' + x.key + '] x' + x.f + ': a pin under 1.0 needs the card\'s declared short (decl)');
const PIN8D_SPREAD = 0.005;   // (a pinned member read under its pin by more is red: the bench is deterministic, measured 0 - deform-dmge-3)
// (2) MEMBER FIRST (A0 + REDS 25 Dec): a sized card whose bench breaks a MEMBER first (no fitting, no seam, ductile) passes
// (2) only when pinned here - by name, its first member (the tags) and its factor = the bench g at that break / the
// card's ultimate g (1.5 x the limit) - and the run reads the same member at no less than the pin less SPREAD (the
// bench's run-to-run spread, measured: deform-dmge-3). A card not listed, another first member, or a factor under
// pin - SPREAD is red; a re-pin needs a named cause. The row prints the list every run. The real cure is the spar's
// section per station (board row, after the release).
// metal: the C172R's spar lattice member at the strut station kinks at 9.59 g = 1.68 x 5.70 (DMGCERT the same member)
const MEMBER_FIRST = { metal: { at: 'WF-WF', f: 1.68, why: 'the spar lattice member at the strut station kinks (one section root to tip, DMG-D2)' } };
const MF_SPREAD = 0.01, MF_FLOOR = 1.15;   // (the spread MEASURED 0: the metal bench 3 times, each its own process, WF-WF at 9.595 g, x1.6833 each - deform-dmge-3; 0.01 kept as REDS asked)
//   // (REDS: a pin under the floor is red - PIN UNDER THE FLOOR - whatever the card reads)
// the bench to destruction: the garage's rig, the bags ramped at twice its own rate to `ult`; stops 0.5 s after the
// first group has let go
function destroy(k, weak) {
  // (the sized arm's NEG: every material at `weak` of its strength - the solver derives each member's yield, ultimate and
  //  crush from GEN_CRASH at its build and again on a reset, so the table is scaled for the whole run, then put back)
  const C0 = L.core(), keep = [];
  if (weak) for (const m in C0.GEN_CRASH) { const R = C0.GEN_CRASH[m]; for (const q of ['ty', 'tu', 'cy']) if (R && R[q] > 0) { keep.push([R, q, R[q]]); R[q] *= weak; } }
  try { return destroyRun(k); } finally { for (const [R, q, v] of keep) R[q] = v; }
}
function destroyRun(k) {
  const C = L.core(), def = L.defOf(k), spec = def.spec, sim = C.makeSim(def, null); sim.reset(0);
  const ULT = 60;
  const rig = C.makeLoadTest(sim, def, { material: spec.fuselage && spec.fuselage.material, wingMaterial: C.genSurfKey(spec, 'wing', 0), surface: 'wing', ult: ULT, rampS: ULT / 5.7 * 2 });
  let fb = null, nAtB = null, g0 = null, nAtG = null, yAt = null;
  for (let f = 0; f < 60 * 60 && !rig.state.done; f++) {
    rig.step(1 / 60);
    const D = sim.damage();
    if (yAt == null && D.yields) yAt = rig.state.n;
    if (!fb && D.firstBreak) { fb = D.firstBreak; nAtB = rig.state.n; }
    if (!g0 && D.groups.length) { g0 = D.groups[0]; nAtG = rig.state.n; }
    if (g0 && sim.t - g0.t > 0.5) break;
  }
  const D = sim.damage(), b = fb ? sim.beams[fb.beam] : null;
  // the spruce members' stages: crack (60 %), [30 %], gone - their times
  const st = {}; for (let i = 0; i < D.rag.length; i += 3) (st[D.rag[i]] = st[D.rag[i]] || []).push([D.rag[i + 1], D.rag[i + 2]]);
  const rag = Object.keys(st).map(bi => ({ bi: +bi, n: sim.beams[bi].rgN, st: st[bi] })).filter(r => r.st.length && r.st[r.st.length - 1][0] >= r.n);
  return { yAt, fb: fb && { cls: fb.cls, seam: fb.seam, how: fb.how, mat: b.mat, ductile: b.etu > 0, tags: def.nodes[b.a].tag + '-' + def.nodes[b.b].tag, z: [def.nodes[b.a].p[2], def.nodes[b.b].p[2]], t1: (def.parts.dmg.groups.some(G => G.t1.includes(fb.beam))) },
    nAtB, g0: g0 && { key: g0.key, seam: g0.seam, cls: g0.cls }, nAtG, breaks: D.breaks, groups: D.groups.map(G => G.key), cracks: D.cracks, floors: D.floors,
    rag: rag.map(r => ({ n: r.n, stages: r.st.length, ms: 1000 * (r.st[r.st.length - 1][1] - r.st[0][1]) })), finite: L.finite(sim) };
}

if (argv[0] === '--build') {
  const k = argv[1], C = L.core(), out = { key: k };
  const def = L.defOf(k), D = def.parts.dmg, sim = C.makeSim(def, null); sim.reset(0);
  const B = sim.beams;
  // 1. the seams
  const cnt = {}; let bad = 0;
  B.forEach(b => { if (!SEAMS.includes(b.seam) || typeof b.grp !== 'number') bad++; const kk = (b.seam || '-') + ':' + b.cls; cnt[kk] = (cnt[kk] || 0) + 1; });
  out.seams = { n: B.length, bad, cnt, fitNoGrp: B.filter(b => b.seam === 'fitting' && b.grp < 0).length, grpNoFit: B.filter(b => b.grp >= 0 && b.seam !== 'fitting').length };
  // 2. the groups, closed: the generator's assertion, then the solver's
  out.groups = D.groups.map(G => ({ key: G.key, t0: G.t0.length, t1: G.t1.length }));
  out.issues = D.issues;
  out.closed = D.groups.map(G => {
    sim.reset(0); sim.damageBreak(G.t0[0]);
    const X = sim.damage(), want = new Set(G.t0.concat(G.t1)), got = new Set(X.broken);
    return { key: G.key, ok: X.groups.length === 1 && got.size === want.size && [...want].every(i => got.has(i)), broke: got.size, want: want.size, chained: X.groups.length - 1 };
  });
  // (GEAR-FALLS, the user's ruling 4 Nov, rule (b): a gear's axle bar is a load member, broken alone it lets a leg go - GATE GEARFALL's row)
  const links = [...new Set(D.groups.flatMap(G => G.t1))].filter(bi => sim.beams[bi].cls !== 'gear');
  out.links = links.map(bi => { sim.reset(0); sim.damageBreak(bi); const X = sim.damage(); return X.broken.length === 1 && X.groups.length === 0; });
  // 2b. G1894 (DMG-TUNE): THE RELEASE RULE (GEN_DMG_GROUP) - one member kinked: a group of several does not let go; its
  // members severed one by one (the weakest first): it lets go exactly when the severed carry `rel` of its capacity
  // (DMGMEMBERS 25 Dec, A0 through REDS: a member of a cluster's root / station cut (the solver's cutOf, G1840) parts that
  // cut when it breaks - the part comes off by design, whatever G1894's fraction says. On a sized card the map grows such
  // a member past its group's others (the metal Cessna's fin post VX-TPB, 50.8 kN against 11.2) and the kink row, which
  // took the group's strongest, tested G1840 instead of G1894. The kink row takes the strongest member NOT on a cut; the
  // cut's strongest member is its own row (it DOES part the cut); a NEG runs the row with the fraction cut to 0.02.)
  const CC = sim.clusterCuts ? sim.clusterCuts() : { cuts: [], clusters: [] }, onCut = new Set();
  for (const c of CC.cuts) { if (c.kind === 'bay') continue; const cn = new Set((CC.clusters[c.cl] || {}).nodes || []);
    for (const x of c.X) if (cn.has(def.beams[x].a) && cn.has(def.beams[x].b)) onCut.add(x); }
  out.onCut = onCut.size;
  const releaseOf = neg => D.groups.map(G => {
    // GEAR-FALLS (the user's ruling, 4 Nov: "the plane has to behave like it loses a connection, a wheel, a leg"): a wheel's
    // gear joint is not G1894's rule - its first LOAD member severed or kinked lets it go, its wires alone never
    if (/:gear$/.test(G.key)) {
      sim.reset(0); const fu = j => sim.beams[j].fu, ord = G.t0.slice().sort((x, y) => fu(x) - fu(y)), want = ord.findIndex(j => sim.beams[j].vis !== 'wire');
      sim.damageBreak(ord[want], 'kink'); const kinkRel = sim.damage().groups.length;
      sim.reset(0); let at = -1;
      for (let q = 0; q < ord.length; q++) { sim.damageBreak(ord[q], 'tension'); if (sim.damage().groups.length) { at = q; break; } }
      return { key: G.key, n0: G.t0.length, kinkRel, at, want, ok: kinkRel === 1 && at === want };
    }
    sim.reset(0); const cap0 = G.t0.reduce((a, j) => a + sim.beams[j].fu, 0), free = G.t0.filter(j => !onCut.has(j)), cut = G.t0.filter(j => onCut.has(j));
    const top = A => A.length ? A.reduce((a, j) => sim.beams[j].fu > sim.beams[a].fu ? j : a, A[0]) : -1, strongest = top(free), cutTop = top(cut);
    sim.damageBreak(G.t0.length > 1 && strongest >= 0 && (neg || sim.beams[strongest].fu < C.GEN_DMG_GROUP.rel * cap0) ? strongest : -1, 'kink');
    const kinkRel = sim.damage().groups.length;
    let cutRow = null;
    if (cutTop >= 0 && !neg) { sim.reset(0); sim.damageBreak(cutTop, 'kink'); const X = sim.damage(), cs = sim.clusterCuts().cuts;
      cutRow = { m: cutTop, tags: def.nodes[def.beams[cutTop].a].tag + '-' + def.nodes[def.beams[cutTop].b].tag, parts: cs.some(c => c.done && c.X.includes(cutTop)), groups: X.groups.map(g => g.key + ' ' + g.how) }; }
    if (neg) return { key: G.key, n0: G.t0.length, kinkRel };
    sim.reset(0);
    const fu = j => sim.beams[j].fu, cap = G.t0.reduce((a, j) => a + fu(j), 0), ord = G.t0.slice().sort((x, y) => fu(x) - fu(y));
    let lost = 0, at = -1, early = false;
    for (let q = 0; q < ord.length; q++) {
      const before = sim.damage().groups.length;
      if (sim.beams[ord[q]].broken) break;
      sim.damageBreak(ord[q], 'tension'); lost += fu(ord[q]);
      const now = sim.damage().groups.length;
      if (now > before) { at = q; early = lost < C.GEN_DMG_GROUP.rel * cap * (1 - 1e-9); break; }
    }
    const want = ord.reduce((a, j, q) => (a.q < 0 && (a.s += fu(j)) >= C.GEN_DMG_GROUP.rel * cap * (1 - 1e-9) ? { s: a.s, q } : a), { s: 0, q: -1 }).q;
    return { key: G.key, n0: G.t0.length, kinkRel, at, want, cutRow, ok: kinkRel === 0 && at === want && !early };
  });
  out.release = releaseOf(false);
  { const r0 = C.GEN_DMG_GROUP.rel; C.GEN_DMG_GROUP.rel = 0.02; try { out.releaseNeg = releaseOf(true).filter(x => !/:gear$/.test(x.key) && x.n0 > 1 && x.kinkRel > 0).length; } finally { C.GEN_DMG_GROUP.rel = r0; } }
  sim.reset(0);
  // 3. Euler: the table by class, and which members it caps
  const eu = {}; let capOff = 0;
  B.forEach(b => {
    const R = C.GEN_CRASH[b.mat]; if (!R || !(b.A > 0) || b.tens) return;
    const r = b.fc0 / (R.cy * b.A), tube = b.cls === 'cabane' || b.cls === 'interplane' || (b.cls === 'fus' && (b.mat === 'tubeFabric' || b.mat === 'aluTube'));
    if (r < 0.9999 && !tube) capOff++;
    const key = b.cls + ' ' + b.mat + (tube ? ' (tube)' : '');
    const e = eu[key] || (eu[key] = { n: 0, capped: 0, Lmin: 1e9, Lmax: 0, rmin: 1, rs: [] });
    e.n++; if (r < 0.9999) e.capped++; e.Lmin = Math.min(e.Lmin, b.Lr); e.Lmax = Math.max(e.Lmax, b.Lr); e.rmin = Math.min(e.rmin, r); e.rs.push(r);
  });
  for (const e of Object.values(eu)) { e.rs.sort((a, b) => a - b); e.rmed = e.rs[e.rs.length >> 1]; delete e.rs; }
  out.euler = { tab: eu, capOff };
  // 4. the seam rules, against the member's physics (GEN_CRASH x A)
  const rule = { fitting: [], rivet: [], bond: [], opening: [] }, travel = { rivet: 0, opening: 0 };
  B.forEach(b => { if (!b.seam) return; const R = C.GEN_CRASH[b.mat]; if (!R) return; const fu = R.tu * b.A;
    rule[b.seam].push(b.fu / fu);
    if (b.seam === 'fitting' && !(Math.abs(b.fy0 - b.fu) < 1e-6 * b.fu && b.etu === 0)) rule.fitBad = (rule.fitBad || 0) + 1;
    if (b.seam === 'bond' && !(b.fy0 === b.fu && b.etu === 0)) rule.bondBad = (rule.bondBad || 0) + 1;
    if (b.seam in travel) travel[b.seam] = Math.max(travel[b.seam], b.etu); });
  // (a spruce opening takes its +-15 % on top of its Kt)
  out.openWood = B.some(b => b.seam === 'opening' && b.rgN > 0);
  const rng = a => a.length ? [Math.min(...a), Math.max(...a)] : null;
  out.rules = { fitting: rng(rule.fitting), rivet: rng(rule.rivet), bond: rng(rule.bond), opening: rng(rule.opening), fitBad: rule.fitBad || 0, bondBad: rule.bondBad || 0, travel };
  const sim2 = C.makeSim(L.defOf(k), null); sim2.reset(0);
  out.seeded = B.every((b, i) => b.fy0 === sim2.beams[i].fy0 && b.fu === sim2.beams[i].fu && b.rgN === sim2.beams[i].rgN);
  // 5. spruce: the scatter and the stage counts
  const wood = B.filter(b => b.rgN > 0 && b.seam !== 'opening');
  out.wood = { n: wood.length, sc: rng(wood.map(b => b.fy0 / (C.GEN_CRASH.wood.ty * b.A))), n2: wood.filter(b => b.rgN === 2).length, n3: wood.filter(b => b.rgN === 3).length };
  // 7. parked: 10 s at rest
  {
    let W = null, s3;
    const pr = C.makeSim(def, null);
    if (pr.hydro) { W = C.makeWorld(); s3 = C.makeSim(def, W); s3.reset(0); C.placeAtAerodrome(s3, W.aerodromes.find(a => a.id === 'SEA')); }
    else { const F = L.flatWorld(0); s3 = C.makeSim(def, F.W); s3.reset(0); C.placeAtAerodrome(s3, Object.assign({}, F.strip, { elev: 0, spawnElev: 0 })); }
    for (let f = 0; f < 120; f++) s3.step(1 / 60);
    const a0 = s3.damage().armedN;
    for (let f = 0; f < 600; f++) s3.step(1 / 60);
    const X = s3.damage();
    out.parked = { yields: X.yields, breaks: X.breaks, armed0: a0, armed: X.armedN - a0, water: !!pr.hydro };
  }
  // 8. the break order: the bench to destruction, and the trunk flights (the land builds)
  out.bench = destroy(k);
  // (DMGMEMBERS 25 Dec, A0 through REDS: a SIZED card's fittings carry FAR 23's 1.15 fitting factor (K.uFit), so the
  // member fails before its joint - the order of a correctly designed airframe; its arm: nothing breaks before 1.5 x the
  // category's limit g, a group follows; the NEG flies the same bench with every material weakened by w = 0.7 x the line /
  // the card's own first break (capped 0.9), so it aims under the line whatever the card's margin - a fixed half strength
  // left the Cub at 14.9 g, far over 5.7: no test at all)
  out.sized = !!(def.parts.sizing && def.parts.sizing.applied);
  // (REDS 25 Dec: a pin UNDER 1.0 stands only while the card itself declares that member short - its sizing.under carries
  //  [at, role]; read from the card file as written, every run)
  { const cp = (PIN8D[k] || []).filter(x => x.decl);
    if (cp.length) { const fs = require('fs'), raw = JSON.parse(fs.readFileSync(path.join(__dirname, '..', L.BUILDS[k].build), 'utf8')), U = ((raw.spec || raw).sizing || {}).under || [];
      out.capDecl = cp.map(x => ({ key: x.key, at: x.at, f: x.f, decl: x.decl, ok: U.some(u => u[0] === x.decl[0] && u[1] === x.decl[1]), row: (U.find(u => u[0] === x.decl[0] && u[1] === x.decl[1]) || null) })); } }
  // (the limit g: the certificate's own, else the category's - which one is printed; neither is a FAIL, never a quiet 3.8)
  { const a = typeof C.genCertLim === 'function' ? C.genCertLim(def) : null, c = typeof C.genCatNz === 'function' ? C.genCatNz(def.spec) : null;
    out.limN = a > 0 ? a : c > 0 ? c : null; out.limSrc = a > 0 ? 'genCertLim' : c > 0 ? 'genCatNz (the category)' : 'none'; }
  // 8d. the 15 % between the joint and its members, on the stamped sim (sim.cert() is the certificate certStamp used)
  // (the 8d rows on their own sim, stamped with the card's certificate as the bench's is - L.certOf, sim.certStamp; the
  //  child's plain sim carries none: dmge's first run read "NO CERTIFICATE STAMPED" on every sized card)
  if (out.sized) { const s8 = C.makeSim(def, null); s8.reset(0); const stamped = s8.certStamp(L.certOf(k)), Cc = stamped ? s8.cert() : null, m = C.GEN_CERT.m, isEng = j => /^(ENG|CGE)/.test(def.nodes[j].tag || '');
    const tg = i => def.nodes[def.beams[i].a].tag + '-' + def.nodes[def.beams[i].b].tag;
    const read = () => { const fit = [], mem = [], at = new Set(); if (!(Cc && Cc.Ft)) return { fit, mem };
      s8.beams.forEach((b, i) => { if (b.seam === 'fitting' && Cc.Ft[i] > 0) { fit.push({ i, f: b.fu / (1.5 * m * Cc.Ft[i]) }); at.add(b.a); at.add(b.b); } });
      s8.beams.forEach((b, i) => { if (b.seam || b.cls === 'gear' || (isEng(b.a) && isEng(b.b)) || !(at.has(b.a) || at.has(b.b))) return;
        const ft = Cc.Ft[i] > 0 ? b.fu / (1.5 * m * Cc.Ft[i]) : Infinity, fc = !b.tens && Cc.Fc[i] > 0 && b.fc0 > 0 ? b.fc0 / (1.5 * m * Cc.Fc[i]) : Infinity;
        if (Math.min(ft, fc) < Infinity) mem.push({ i, f: Math.min(ft, fc), how: ft <= fc ? 'tension' : 'compression', key: C.genSizeKey(def.beams[i]) }); });
      fit.sort((x, y) => x.f - y.f); mem.sort((x, y) => x.f - y.f); return { fit, mem }; };
    const R0 = read(), low = A => A.filter(x => x.f < 1.15 * (1 - 1e-9));
    out.d8 = { cert: !!(Cc && Cc.Ft), nFit: R0.fit.length, nMem: R0.mem.length, fitMin: R0.fit.length ? R0.fit[0].f : null, fitMinAt: R0.fit.length ? tg(R0.fit[0].i) : '-', fitUnder: R0.fit.filter(x => x.f < 1 - 1e-9).map(x => tg(x.i) + ' x' + x.f.toFixed(3)),
      memMin: R0.mem.length ? R0.mem[0].f : null, memMinAt: R0.mem.length ? tg(R0.mem[0].i) + ' (' + R0.mem[0].how + ')' : '-', capped: low(R0.mem).map(x => ({ key: x.key, at: tg(x.i), f: +x.f.toFixed(3), how: x.how })) };
    // its NEGs on the source: set on the sim, re-read through read(), put back, the sim reset
    out.d8neg = { fit: null, mem: null };
    if (R0.fit.length) { const j = R0.fit[R0.fit.length - 1].i, bj = s8.beams[j], keep = bj.fu; bj.fu = 0.99 * 1.5 * m * Cc.Ft[j];
      try { const G = read(); out.d8neg.fit = { at: tg(j), under: G.fit.filter(x => x.f < 1 - 1e-9).length, base: out.d8.fitUnder.length }; } finally { bj.fu = keep; s8.reset(0); } }
    const pin = new Set((PIN8D[k] || []).map(x => x.key)), free = R0.mem.filter(x => !pin.has(x.key) && x.f >= 1.15);
    if (free.length) { const x = free[free.length - 1], bj = s8.beams[x.i], q = x.how === 'tension' ? 'fu' : 'fc0', keep = bj[q]; bj[q] = 1.5 * m * (x.how === 'tension' ? Cc.Ft[x.i] : Cc.Fc[x.i]);
      try { const G = read(); out.d8neg.mem = { at: tg(x.i) + ' (' + x.how + ')', fresh: low(G.mem).filter(y => !pin.has(y.key)).length }; } finally { bj[q] = keep; s8.reset(0); } } }
  if (out.sized && out.limN && out.bench && out.bench.nAtB > 0) { out.negW = Math.min(0.9, 0.7 * 1.5 * out.limN / out.bench.nAtB); out.benchNeg = destroy(k, out.negW); }
  if (!/floats/i.test(k)) {
    out.trunk = [0, 2.5].map(off => { const r = L.atTrunk(k, { D: 40, agl: 4, V: 30, thr: 0, secs: 5, off }), s = L.lastRun.sim, X = s.damage(), fb = X.firstBreak, b = fb ? s.beams[fb.beam] : null;
      // 6. the kink floors: how close each kinked member's ends came, from its crushed length on
      let fl = Infinity;
      for (const bi of X.broken) { const m = s.beams[bi]; if (!m.kink) continue; const a3 = m.a * 3, b3 = m.b * 3; fl = Math.min(fl, Math.hypot(s.p[b3] - s.p[a3], s.p[b3 + 1] - s.p[a3 + 1], s.p[b3 + 2] - s.p[a3 + 2]) / m.Lf); }
      return { off, crashed: X.crashed, finite: r.finite, fb: fb && { cls: fb.cls, seam: fb.seam, how: fb.how, mat: b.mat, ductile: b.etu > 0 }, g0: X.groups[0] ? { key: X.groups[0].key, seam: X.groups[0].seam } : null,
        groups: X.groups.map(G => G.key), breaks: X.breaks, floors: X.floors, floorMin: fl, cracks: X.cracks }; });
  }
  console.log('RESULT ' + JSON.stringify(out));
  process.exit(0);
}

// ---- the gate ----
let checks = 0, fails = 0;
const yes = (ok, msg) => { checks++; if (!ok) fails++; console.log('  ' + (ok ? 'ok  ' : 'FAIL') + '  ' + msg); };
const f2 = x => (x == null ? '-' : (+x).toFixed(2)), rg = a => (a ? f2(a[0]) + '-' + f2(a[1]) : '-');
(async () => {
  const { spawn } = require('child_process');
  // NOT YET IN THIS GATE (A0 8 Nov): the Super Petrel (SEAPLANES' carbon pod, VALIDATED since 7 Nov) - its carbon
  // members meet rules written for tube / alloy / spruce (3. Euler caps only the tube members; 4. a fitting at 1.15),
  // and Deform rules on carbon buckling and fittings first. Named here, never dropped silently; the five keep every rule
  const NOT_YET = { petrel: 'carbon: Euler and the fitting rules wait for the carbon class Deform rules on (A0 8 Nov)' };
  const keys = Object.keys(L.BUILDS).filter(k => !NOT_YET[k]), t0 = Date.now();
  for (const k of Object.keys(NOT_YET)) if (L.BUILDS[k]) console.log('  (not in this gate yet: ' + L.BUILDS[k].label + ' - ' + NOT_YET[k] + ')');
  const run = k => new Promise(res => {
    const c = spawn(process.execPath, [__filename, '--build', k], { stdio: ['ignore', 'pipe', 'pipe'] });
    let so = '', se = ''; c.stdout.on('data', d => { so += d; }); c.stderr.on('data', d => { se += d; });
    c.on('close', () => { const l = so.split('\n').reverse().find(x => x.indexOf('RESULT ') === 0); res(l ? JSON.parse(l.slice(7)) : { key: k, err: se.slice(-800) }); });
  });
  const R = {}, q = keys.slice();
  await Promise.all((process.env.GATES_JOBS === '1' ? [0] : [0, 1, 2]).map(async () => { while (q.length) { const k = q.shift(); R[k] = await run(k); } }));
  console.log('(' + ((Date.now() - t0) / 1000).toFixed(0) + ' s, ' + keys.length + ' builds)');
  // the reference tube (§4.1): 0.7 m of 1" x 0.035" 4130, as the solver reads a member of its area
  {
    const C = L.core(), A = Math.PI * 0.0254 * 0.000889 - Math.PI * 0.000889 * 0.000889, D2 = C.GEN_CRASH_TUBE_DT * A / Math.PI;
    const r = Math.PI * Math.PI * C.GEN_MATERIALS.tubeFabric.phys.E * (A * D2 / 8) / (0.7 * 0.7) / (C.GEN_CRASH.tubeFabric.cy * A);
    console.log('the reference: 0.7 m of 1" x 0.035" 4130 buckles at ' + f2(r) + ' of its crush force');
    yes(r > 0.6 && r < 0.9, 'Euler on the reference tube: ' + f2(r) + ' (DEFORM-AND-BREAK §4.0: ~0.7)');
  }
  for (const k of keys) {
    const r = R[k], lab = L.BUILDS[k].label;
    console.log(lab + ':');
    if (r.err) { yes(false, 'the child ran: ' + r.err); continue; }
    console.log('1. the seams (G1810)');
    yes(r.seams.bad === 0 && r.seams.fitNoGrp === 0 && r.seams.grpNoFit === 0, r.seams.n + ' members, each with its seam and group: ' + Object.entries(r.seams.cnt).filter(([kk]) => kk[0] !== '-').map(([kk, v]) => v + ' ' + kk).join(', '));
    console.log('2. the break groups are closed sets (G1815)');
    yes(r.issues.length === 0, r.groups.length + ' groups (' + r.groups.map(G => G.key + ' ' + G.t0 + (G.t1 ? '+' + G.t1 : '')).join(', ') + '); the generator\'s assertion: ' + (r.issues.length ? r.issues.join('; ') : 'clean'));
    const nc = r.closed.filter(c => !c.ok);
    yes(nc.length === 0, 'one member of each group broken in the solver breaks exactly its group' + (nc.length ? ': ' + nc.map(c => c.key + ' ' + c.broke + '/' + c.want + (c.chained ? ' +' + c.chained + ' chained' : '')).join(', ') : ''));
    yes(r.links.every(Boolean), 'a pair\'s own link broken alone breaks nothing else (' + r.links.length + ' links)');
    { const bad = r.release.filter(x => !x.ok);
      yes(bad.length === 0, 'G1894 the release rule: one member kinked lets no group of several go; severed one by one (the weakest first) a group lets go at the member that takes the severed past ' + (1 / 3).toFixed(2) + ' of its capacity - '
        + r.release.map(x => x.key + ' ' + (x.at + 1) + '/' + x.n0).join(', ') + (bad.length ? ' | WRONG: ' + bad.map(x => x.key + ' kink ' + x.kinkRel + ' at ' + x.at + ' want ' + x.want).join(', ') : '') + ' (the kink on the strongest member not on a cluster cut; ' + r.onCut + ' members on cuts)');
      const cr = r.release.filter(x => x.cutRow);
      if (cr.length) yes(cr.every(x => x.cutRow.parts), 'G1840 the excluded case still holds: the strongest cut member of a group, kinked, parts its cut - ' + cr.map(x => x.key + ' m' + x.cutRow.m + ' ' + x.cutRow.tags + (x.cutRow.parts ? ' parts' : ' DOES NOT PART') + ' (' + (x.cutRow.groups.join(', ') || 'no group') + ')').join('; '));
      yes(r.releaseNeg > 0, 'NEG the narrowed kink row: with the fraction cut to 0.02, one non-cut member kinked lets ' + r.releaseNeg + ' group(s) go - the row sees it'); }
    console.log('3. Euler (G1812): Fc / (cy A) by class (L range; the smallest, the median; members capped)');
    for (const [kk, e] of Object.entries(r.euler.tab)) console.log('        ' + kk.padEnd(28) + String(e.n).padStart(4) + '  L ' + f2(e.Lmin) + '-' + f2(e.Lmax) + ' m  ' + f2(e.rmin) + ' / ' + f2(e.rmed) + '  capped ' + e.capped);
    yes(r.euler.capOff === 0, 'Euler caps the tube members only (the truss, the bearer, the cabane and interplane struts)');
    console.log('4. the seam rules (G1811): Fu over the member\'s physics Fu');
    const ru = r.rules;
    yes((!ru.fitting || (Math.abs(ru.fitting[0] - 1.15) < 1e-9 && Math.abs(ru.fitting[1] - 1.15) < 1e-9)) && !ru.fitBad, 'fittings ' + rg(ru.fitting) + ', brittle (no set)');
    yes(!ru.rivet || (Math.abs(ru.rivet[0] - 0.7) < 1e-9 && Math.abs(ru.rivet[1] - 0.7) < 1e-9 && ru.travel.rivet <= 0.02), 'rivet lines ' + rg(ru.rivet) + ', travel ' + (100 * ru.travel.rivet).toFixed(1) + ' %');
    yes(!ru.bond || (ru.bond[0] >= 0.6 && ru.bond[1] <= 0.8 && ru.bond[1] - ru.bond[0] > 0.1 && !ru.bondBad), 'glue lines ' + rg(ru.bond) + ' (seeded), brittle');
    const sw = r.openWood ? 0.15 : 0;
    yes(!ru.opening || (ru.opening[0] >= 0.5 * (1 - sw) - 1e-9 && ru.opening[1] <= (1 + sw) / 1.5 + 1e-9), 'openings ' + rg(ru.opening) + ' (Kt 1.5-2' + (sw ? '; spruce, its +-15 % on top' : '') + ')');
    yes(r.seeded, 'the scatter is the build\'s own: a second sim of it stamps the same limits');
    console.log('5. spruce (G1814)');
    yes(!r.wood.n || (r.wood.sc[0] >= 0.85 - 1e-9 && r.wood.sc[1] <= 1.15 + 1e-9 && r.wood.sc[1] - r.wood.sc[0] > 0.2 && r.wood.n2 && r.wood.n3), r.wood.n + ' spruce members: tension strength x ' + rg(r.wood.sc) + ', ' + r.wood.n2 + ' break in 2 stages, ' + r.wood.n3 + ' in 3');
    const rag = r.bench.rag;
    if (rag.length) {
      const ms = rag.map(x => x.ms).sort((a, b) => a - b);
      yes(rag.every(x => x.stages === x.n && x.ms > 0), 'on the bench to destruction ' + rag.length + ' spruce members let go in ' + rag.map(x => x.stages).join('/') + ' stages, crack to gone in ' + f2(ms[0]) + '-' + f2(ms[ms.length - 1]) + ' ms (median ' + f2(ms[ms.length >> 1]) + ')');
    }
    console.log('7. parked 10 s (damage on)');
    yes(r.parked.yields === 0 && r.parked.breaks === 0 && r.parked.armed === 0, 'nothing yields, nothing breaks; once settled (2 s) no frame armed in 10 s'
      + (r.parked.armed0 ? ' (' + r.parked.armed0 + ' armed while it settled' + (r.parked.water ? ' onto the water: the water\'s own arm, G1479' : '') + ')' : ''));
    console.log('8. the break order (G1816)');
    const bo = r.bench, fbOk = fb => fb && (fb.seam || fb.how === 'fold' || !fb.ductile);
    const fbTxt = fb => fb ? fb.cls + ' ' + fb.mat + (fb.seam ? ' ' + fb.seam : ' (no seam)') + ' (' + fb.how + ')' : 'none';
    // (G1894, DMG-TUNE: a group lets go when a third of its strength is severed. On D1a's physics the Jodel's wing parts
    // at its spruce carry-through first - a type-1 link of both roots, brittle - and its root fittings, unloaded once it
    // has gone, no longer let go 0.3 g later as they did when ANY one of them took the group; that case reads as the
    // root joint's own failure and is printed so)
    const linkFirst = !bo.g0 && bo.fb && bo.fb.t1 && !bo.fb.ductile;
    // THE OPEN LIST (T41b, the user's word 10 Oct): the Jodel's bench to destruction - a spruce member of the wing box breaks
    // first and no group parts (the box shreds inside, never separates), an interaction of train 39 (TUNE) x DMG-BUNDLE-GREEN
    // (each green alone; their merge 8b9d055d0 red; not the joined spec). Damage on only. Owner Deform, G2399, opened
    // 2026-10-10: printed, never counted, until the next damage session lands; any other build's failure counts as ever
    if (r.sized) {
      yes(r.limN > 0, '(sized) the limit g: ' + f2(r.limN) + ' from ' + r.limSrc);
      yes(bo.nAtB != null, '(sized) something breaks on the bench to 60 g' + (bo.nAtB != null ? ' (first at ' + f2(bo.nAtB) + ' g)' : ': NOTHING broke - the sized arm and its NEG would read nothing'));
      const d = r.d8 || {}, pin = PIN8D[k] || [], pinK = new Set(pin.map(x => x.key)), capK = new Set((d.capped || []).map(x => x.key));
      const fresh = (d.capped || []).filter(x => !pinK.has(x.key)), holds = pin.filter(x => !capK.has(x.key)), pinF = {}; for (const x of pin) pinF[x.key] = x.f;
      const sank = (d.capped || []).filter(x => pinK.has(x.key) && x.f < pinF[x.key] - PIN8D_SPREAD);
      yes(d.cert && d.nFit > 0 && !d.fitUnder.length, '8d. every loaded fitting breaks at >= 1.0 x its certified ultimate: ' + (d.cert ? d.nFit + ' fittings, the lowest x' + (d.fitMin != null ? d.fitMin.toFixed(3) : '-') + ' (' + d.fitMinAt + ')' + (d.fitUnder.length ? ' | UNDER: ' + d.fitUnder.join(', ') : '') : 'NO CERTIFICATE STAMPED on a sized card'));
      yes(d.cert && !fresh.length && !sank.length, '8d. every member beside a loaded fitting at >= 1.15 x its own: ' + d.nMem + ' members, the lowest x' + (d.memMin != null ? d.memMin.toFixed(3) : '-') + ' (' + d.memMinAt + '); under 1.15 ' + (d.capped || []).length + ', pinned ' + pin.length + (sank.length ? ' | UNDER ITS PIN: ' + sank.map(x => x.at + ' x' + x.f + ' [' + x.key + '] (pin x' + pinF[x.key] + ')').join(', ') : '')
        + (fresh.length ? ' | NEW, not pinned: ' + fresh.map(x => x.at + ' x' + x.f + ' ' + x.how + ' [' + x.key + ']').join(', ') : ''));
      for (const c of r.capDecl || []) { console.log('  REPORT  8d CAP PIN: ' + c.at + ' [' + c.key + '] x' + c.f + ' under its ultimate - stands only while the card declares it short: sizing.under ' + (c.row ? JSON.stringify(c.row) : 'NOT LISTED'));
        yes(c.ok, '8d. the cap pin ' + c.at + ' [' + c.key + '] x' + c.f + ': the card\'s sizing.under lists ' + c.decl.join('/') + (c.ok ? '' : ' - CAP PIN WITHOUT THE CARD\'S DECLARED SHORT')); }
      if (holds.length) console.log('  REPORT  8d: pinned but now at >= 1.15 - shrink the pin: ' + holds.map(x => x.at + ' [' + x.key + ']').join(', '));
      const nf = (r.d8neg || {}).fit, nm = (r.d8neg || {}).mem;
      yes(!!nf && nf.under > nf.base, '8d NEG the strongest loaded fitting' + (nf ? ' (' + nf.at + ')' : '') + ' set on the sim under its ultimate (x0.99): the row counts ' + (nf ? nf.under + ' under 1.0 against ' + nf.base : 'nothing') + ' - it sees it');
      yes(!!nm && nm.fresh > fresh.length, '8d NEG the strongest unpinned member beside a fitting' + (nm ? ' (' + nm.at + ')' : '') + ' set on the sim to its certified load (x1.0): the row counts ' + (nm ? nm.fresh + ' new under 1.15' : 'nothing') + ' - it sees it');
    }
    // ((2) narrowed, A0 + REDS 25 Dec: a sized card keeps the unsized order too - its first group a fitting's, its first member
    //  a fitting, a seam, a fold or a brittle one; 8691a30471's own reading of the sized Cessna, a spar member at 9.59 g before
    //  the strut group at 42.75 g, is the order the design forbids)
    const mfPin = MEMBER_FIRST[k], mfF = bo.nAtB != null && r.limN > 0 ? bo.nAtB / (1.5 * r.limN) : null;
    const mfFloor = !mfPin || mfPin.f >= MF_FLOOR, mfOk = !!(r.sized && mfPin && mfFloor && bo.fb && !fbOk(bo.fb) && bo.fb.tags === mfPin.at && mfF != null && mfF >= mfPin.f - MF_SPREAD);
    const orderOk = (((bo.g0 && bo.g0.seam === 'fitting') || linkFirst) && fbOk(bo.fb)) || mfOk;
    const benchOk = r.sized ? bo.finite && bo.nAtB != null && r.limN > 0 && bo.nAtB >= 1.5 * r.limN * (1 - 1e-9) && !!bo.g0 && orderOk : bo.finite && ((bo.g0 && bo.g0.seam === 'fitting') || linkFirst) && fbOk(bo.fb);
    if (!benchOk && k === 'jodel') console.log('  OPEN  the bench to destruction: first yield at ' + f2(bo.yAt) + ' g; the first member broken at ' + f2(bo.nAtB) + ' g: ' + fbTxt(bo.fb) + '; no group [owner Deform G2399: the wing box shreds without separating, opened 2026-10-10]');
    else yes(benchOk,
      (r.sized ? '(sized: nothing breaks before 1.5 x ' + f2(r.limN) + ' = ' + f2(1.5 * r.limN) + ' g, a group follows, a fitting or a seam first) ' : '') + (linkFirst ? '(no group let go: the wing parted at its root\'s own link, brittle) ' : '') + 'the bench to destruction: first yield at ' + f2(bo.yAt) + ' g; the first member broken at ' + f2(bo.nAtB) + ' g: ' + fbTxt(bo.fb) + ' ' + (bo.fb ? bo.fb.tags : '') + '; the first GROUP at ' + f2(bo.nAtG) + ' g: ' + (bo.g0 ? bo.g0.key : 'none') + '; ' + bo.breaks + ' broken, groups ' + bo.groups.join(', '));
    if (r.sized && (mfPin || (bo.fb && !fbOk(bo.fb)))) console.log('  (2) MEMBER FIRST, the pinned list: ' + Object.keys(MEMBER_FIRST).map(q => q + ' ' + MEMBER_FIRST[q].at + ' x' + MEMBER_FIRST[q].f.toFixed(2) + ' (' + MEMBER_FIRST[q].why + ')').join('; ') + ' - spread ' + MF_SPREAD + ', floor ' + MF_FLOOR + '; this card: ' + (bo.fb ? bo.fb.tags : '-') + ' x' + (mfF != null ? mfF.toFixed(3) : '-') + ' - ' + (mfOk ? 'as pinned' : !mfPin ? 'NOT LISTED' : !mfFloor ? 'PIN UNDER THE FLOOR (' + MF_FLOOR + ')' : bo.fb && bo.fb.tags !== mfPin.at ? 'ANOTHER FIRST MEMBER than its pin' : fbOk(bo.fb) ? 'a fitting / seam first now (the pin may go)' : 'UNDER ITS PIN'));
    if (r.sized && r.benchNeg) { const bn = r.benchNeg; yes(!(bn.finite && bn.nAtB != null && bn.nAtB >= 1.5 * r.limN * (1 - 1e-9) && !!bn.g0), 'NEG the sized bench weakened (x' + f2(r.negW) + ', aimed at 0.7 of the line): the first member broken at ' + f2(bn.nAtB) + ' g (under ' + f2(1.5 * r.limN) + ') - the row goes red'); }
    if (bo.fb && !bo.fb.seam) console.log('  REPORT  the bench\'s first member is not a fitting or a seam: ' + fbTxt(bo.fb) + ' ' + bo.fb.tags + ' at z ' + bo.fb.z.map(f2).join(' / ') + (bo.fb.t1 ? ' (a pair\'s own link: the carry-through)' : '') + ' - ' + (bo.fb.ductile ? 'DUCTILE' : 'brittle') + '; the lattice\'s spar has one section root to tip (DMG-D2\'s per-member envelope)');
    for (const t of r.trunk || []) {
      yes(t.finite && t.crashed && (!t.g0 || t.g0.seam === 'fitting') && fbOk(t.fb),
        (t.off ? 'the wing ' + t.off + ' m out' : 'the centreline') + ' at 30 m/s: the first member ' + fbTxt(t.fb) + '; the first group ' + (t.g0 ? t.g0.key : 'none') + '; ' + t.breaks + ' broken, groups ' + (t.groups.join(', ') || '-'));
      if (t.floors) yes(t.floorMin >= 0.5, '  6. the kink floor: ' + t.floors + ' kinked members, their ends at least ' + f2(t.floorMin) + ' of their crushed length apart at the end');
    }
  }
  console.log('  ' + (checks - fails) + '/' + checks + ' checks');
  console.log('GATE DMGMEMBERS: ' + (fails ? 'FAIL' : 'PASS'));
  process.exit(fails ? 1 : 0);
})();
