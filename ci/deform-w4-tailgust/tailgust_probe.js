// ci/deform-w4-tailgust/tailgust_probe.js - a node PROBE (no gate): per build, on one side (P 6bd15909f or T 275d762ee), the
// certificate (helper 23's certfix columns, as certfix3_probe: limit, destroy g = genFicheDestroy brokeAt and its first member,
// cert.unconv, cert time, the cert key, the load-stepped cases) and the tail's numbers. Run from flyDiy/ of that side (built):
//   node <path>/tailgust_probe.js <side> <keys.txt> <shard> <nShards> <out.jsonl> <envDir>
// envDir/<i>.json gets the final envelopes (certfix3's format): certKey, names, Ft, Fc, byT, byC (N), each member's end tags.
// The core: tools/flight_core.js compiled IN MEMORY with these edits (nothing on disk is changed); an edit whose anchor is not in
// the core (P has no gust or hook cases) is skipped and named in the row (row.edits):
//  E1 put(name, Fb) reports each static case's solve (conv, res, iters, steps, stepsKept) - certfix3's;
//  E2 genCertForces records stepsKept (the five load steps did better) - certfix3's;
//  E3 the tail gust's gust(): after the increment is added, report the increment's sum over the surface's nodes (N, x y z) - the
//     stab's LIFT increment is its y sum, the fin's SIDE-FORCE increment its z sum;
//  E4 the stab's and the fin's mu and K (and the slope, l_t for the fin) as the core computes them, before their cases;
//  E5 the launch hook: its nodes (hk), the weak link pulled (weakT tow, weakW winch), params.towLineN.
// RULES:
//  governs: a member whose certified envelope's governing case (cert.byT for Ft, cert.byC for Fc, by name) is one of the case
//   set (gust: gustStabUp gustStabDn gustFinR gustFinL; hook: hookAhead hookUp hookDown hookSideR hookSideL winch30 winch60
//   winch75), counted once per member; per case the count of members it governs (Ft or Fc).
//  CERT CAPS: a damage-on sim made from the def WITH this side's certificate (def.cert = cert), sim.beams[i].fu (tension) and
//   .fc0 (compression); OWN CAPS: the same with cert null (fleetroot's own caps).
//  THE FIN ROOT TIES and THE BELLY: fleetroot's rules, unchanged (ci/deform-w4-fleetroot/fleetroot_probe.js header (C)).
//  THE STAB ROOT TIES (the rule added here): the stab's root row = the nodes tagged HF / HR / HB whose |z| is within 1 mm of the
//   smallest |z| of the HF nodes (both sides); a tie = a member with one end on that row and the other end NOT tagged HF / HR /
//   HB / HTL / HTR (the fuselage's TPT / TPB / last-ring nodes, or the fin's on a stab carried by the fin).
//  THE DROP RESERVE: fleetroot's ratio, unchanged: in each certificate case named drop*, the fin root's largest share and the
//   belly's largest share, a share = max(t / fu, c / fc0) over OWN caps, from this side's cert.cases.
//  THE DROP RESERVE ON THE CERTIFICATE'S CAPS (added): the same shares over the CERT caps (finShareCert, bellyShareCert, ratioCert).
//  MASS: the damage-on sim's totalM with the certificate and without (and the def's node masses summed).
'use strict';
const path = require('path'), fs = require('fs'), Module = require('module');
const ROOT = process.cwd(), T = path.join(ROOT, 'tools');
const LB = require(path.join(T, '_load_build.js'));
const [side, KEYS, shard, nSh, OUT, ENV] = [process.argv[2], process.argv[3], +process.argv[4], +process.argv[5], process.argv[6], process.argv[7]];
fs.mkdirSync(ENV, { recursive: true });
const KL = fs.readFileSync(KEYS, 'utf8').trim().split('\n').map(l => { const s = l.indexOf(' '); return { i: +l.slice(0, s), key: l.slice(s + 1) }; });
let src = fs.readFileSync(path.join(T, 'flight_core.js'), 'utf8');
const EDITS = [
  ['E1', 'const put = (name, Fb) => { if (!Fb) return;', 'const put = (name, Fb) => { if (globalThis.__PUT) globalThis.__PUT(name, Fb); if (!Fb) return;'],
  ['E2', '    if (!(rn < rn0)) { u.set(u0);', '    out.stepsKept = (rn < rn0); if (!(rn < rn0)) { u.set(u0);'],
  ['E3', '      put(nm, genCertForces(flight, genCertRelieve(def, F)));\n    };\n    if (Wg && Hg',
         '      if (globalThis.__GUST) { const inc = [0, 0, 0]; for (let i = 0; i < nN; i++) if (g.msk[i]) for (let j = 0; j < 3; j++) inc[j] += r1.raw[i * 3 + j] - tC.raw[i * 3 + j]; globalThis.__GUST(nm, inc, g.S); }\n      put(nm, genCertForces(flight, genCertRelieve(def, F)));\n    };\n    if (Wg && Hg'],
  ['E4s', '      const da = Math.atan(K * Ude / VC);', '      const da = Math.atan(K * Ude / VC); if (globalThis.__GUSTP) globalThis.__GUSTP(\'stab\', { mu, K, slope: aW, S: Hg.S, Swing: Wg.S, VC, Ude, da });'],
  ['E4f', "      for (const sg of [1, -1]) gust(sg > 0 ? 'gustFinR' : 'gustFinL', Vg, { side: sg * K * Ude });",
          "      if (globalThis.__GUSTP) globalThis.__GUSTP('fin', { mu, K, slope: aT, S: Vg.S, h: Vg.h, c: Vg.c, lt, kz: Math.sqrt(Iy / M), VC, Ude, side: K * Ude });\n      for (const sg of [1, -1]) gust(sg > 0 ? 'gustFinR' : 'gustFinL', Vg, { side: sg * K * Ude });"],
  ['E5', '      const tH = genCertAeroLoads(def, PS, { V: VS.VA, nz: 1, trim: true });', '      if (globalThis.__HOOK) globalThis.__HOOK({ hk: hk.slice(), weakT, weakW, LN: LN || null, W: Wt });\n      const tH = genCertAeroLoads(def, PS, { V: VS.VA, nz: 1, trim: true });'],
];
const applied = [];
for (const [id, o, n] of EDITS) { const k = src.split(o).length - 1; if (k === 0) { applied.push(id + ':absent'); continue; } if (k !== 1) throw new Error(id + ' anchor found ' + k + ' times'); src = src.replace(o, () => n); applied.push(id); }
console.log('edits: ' + applied.join(' '));
const fn = path.join(T, 'flight_core_tailgust');
const m = new Module(fn, module); m.filename = fn; m.paths = Module._nodeModulePaths(T); m._compile(src, fn);
const C = m.exports;
const tagOf = (def, b) => b.a + '(' + (def.nodes[b.a].tag || '-') + ')-' + b.b + '(' + (def.nodes[b.b].tag || '-') + ')';
const GUST = ['gustStabUp', 'gustStabDn', 'gustFinR', 'gustFinL'], HOOK = ['hookAhead', 'hookUp', 'hookDown', 'hookSideR', 'hookSideL', 'winch30', 'winch60', 'winch75'];
const FINT = /^(VF|VR|VX)$/, NOTFUS = /^(VF|VR|VX|FIN|HF|HR|HB|HTL|HTR)$/, BELLY = /^S[12]B[LR]$/, STABT = /^(HF|HR|HB)$/, STABALL = /^(HF|HR|HB|HTL|HTR)$/;
for (let q = 0; q < KL.length; q++) {
  if (q % nSh !== shard) continue;
  const { i, key } = KL[q], h = key.indexOf('#'), file = h >= 0 ? key.slice(0, h) : key, patchKey = h >= 0 ? key.slice(h + 1) : null;
  const row = { side, i, key, edits: applied };
  const t0 = Date.now();
  try {
    const lb = LB.loadBuild(file, patchKey ? { patch: LB.VALIDATED[patchKey].patch } : undefined);
    if (lb.errors && lb.errors.length) row.loadErrors = lb.errors;
    const def = C.buildGen(C.genMigrateSpec(lb.spec)), nd = def.nodes, tg = j => nd[j].tag || '-';
    row.name = lb.name; row.nb = def.beams.length;
    row.certKey = C.genCertKey(def);
    const rf = def.refs || {}; row.towHook = rf.towHook != null ? rf.towHook : null; row.towLineN = def.params && def.params.towLineN != null ? def.params.towLineN : null;
    const puts = [], gustInc = {}, gustP = {}; let hook = null;
    globalThis.__PUT = (name, Fb) => puts.push(Fb ? { name, conv: Fb.conv, res: Fb.res, iters: Fb.iters, steps: Fb.steps || 0, stepsKept: Fb.stepsKept === undefined ? null : Fb.stepsKept } : { name, nul: true });
    globalThis.__GUST = (nm, inc, S) => { gustInc[nm] = { inc, S }; };
    globalThis.__GUSTP = (k, o) => { gustP[k] = o; };
    globalThis.__HOOK = o => { hook = o; };
    const t1 = Date.now();
    const cert = C.genCertify(def);
    row.certMs = Date.now() - t1;
    delete globalThis.__PUT; delete globalThis.__GUST; delete globalThis.__GUSTP; delete globalThis.__HOOK;
    row.v = cert.v; row.limit = cert.limit; row.ult = cert.ult; row.nCases = cert.names.length; row.nPut = puts.length;
    row.puts = puts; row.unconv = cert.unconv || null;
    fs.writeFileSync(path.join(ENV, i + '.json'), JSON.stringify({ certKey: row.certKey, names: cert.names, Ft: Array.from(cert.Ft), Fc: Array.from(cert.Fc), byT: Array.from(cert.byT), byC: Array.from(cert.byC), tags: def.beams.map(b => tagOf(def, b)) }));
    row.gustP = gustP; row.gustInc = gustInc; row.hook = hook;
    // governs
    const gov = (set) => { const per = {}; let n = 0; const mem = [];
      for (let b = 0; b < def.beams.length; b++) { const gt = cert.byT[b] >= 0 && cert.Ft[b] > 0 ? cert.names[cert.byT[b]] : null, gc = cert.byC[b] >= 0 && cert.Fc[b] > 0 ? cert.names[cert.byC[b]] : null;
        let hit = false; for (const g of [gt, gc]) if (g && set.includes(g)) { per[g] = (per[g] || 0) + 1; hit = true; }
        if (hit) { n++; if (mem.length < 12) mem.push(b + ' ' + tagOf(def, def.beams[b]) + ' ' + (def.beams[b].cls || '') + ' ' + (set.includes(gt) ? 'Ft ' + gt + ' ' + (cert.Ft[b] / 1000).toFixed(3) + ' kN' : '') + (set.includes(gc) ? ' Fc ' + gc + ' ' + (cert.Fc[b] / 1000).toFixed(3) + ' kN' : '')); } }
      return { n, per, mem }; };
    row.govGust = gov(GUST); row.govHook = gov(HOOK);
    row.casesPresent = { gust: GUST.filter(n => cert.names.includes(n)), hook: HOOK.filter(n => cert.names.includes(n)) };
    // destroy
    const t2 = Date.now();
    const FD = C.genFicheDestroy(def, { cert });
    row.destroyMs = Date.now() - t2;
    row.verdict = FD.ok ? FD.verdict : 'NOT RUN: ' + FD.why; row.brokeAt = FD.brokeAt; row.breakAt = FD.breakAt; row.yieldAt = FD.yieldAt; row.brokeKey = FD.brokeKey || null;
    row.firstBreak = FD.firstBreak || null;
    if (FD.firstBreak && FD.firstBreak.beam >= 0) row.firstBreak.tags = tagOf(def, def.beams[FD.firstBreak.beam]);
    // caps: own (cert null) and the certificate's
    const DSo = C.makeSim(Object.assign({}, def, { cert: null, params: Object.assign({}, def.params, { damage: true }) }), null); DSo.reset(0);
    const DSc = C.makeSim(Object.assign({}, def, { cert, params: Object.assign({}, def.params, { damage: true }) }), null); DSc.reset(0);
    const fu = b => DSo.beams[b].fu, fc = b => DSo.beams[b].fc0, cu = b => DSc.beams[b].fu, cc = b => DSc.beams[b].fc0;
    row.mass = { simCert: DSc.totalM, simOwn: DSo.totalM, nodes: nd.reduce((s, x) => s + (x.m || 0), 0) };
    // fin root ties (fleetroot)
    const vf = nd.map((x, j) => j).filter(j => tg(j) === 'VF'); const fins = {}; for (const j of vf) { const z = Math.round(nd[j].p[2] * 100) / 100; (fins[z] = fins[z] || []).push(j); }
    const finTies = new Set();
    for (const [z, list] of Object.entries(fins)) { const y0 = Math.min(...list.map(j => nd[j].p[1])), zf = +z, near = j => Math.abs(nd[j].p[2] - zf) < 0.6;
      const row0 = nd.map((x, j) => j).filter(j => FINT.test(tg(j)) && Math.abs(nd[j].p[1] - y0) < 1e-3 && near(j));
      def.beams.forEach((b, bi) => { const ra = row0.includes(b.a), rb = row0.includes(b.b); if (ra === rb) return; const o = ra ? b.b : b.a; if (NOTFUS.test(tg(o))) return; finTies.add(bi); }); }
    // stab root ties (the rule added here)
    const hf = nd.map((x, j) => j).filter(j => tg(j) === 'HF'); const stabTies = new Set();
    if (hf.length) { const zmin = Math.min(...hf.map(j => Math.abs(nd[j].p[2])));
      const srow = nd.map((x, j) => j).filter(j => STABT.test(tg(j)) && Math.abs(Math.abs(nd[j].p[2]) - zmin) < 1e-3);
      def.beams.forEach((b, bi) => { const ra = srow.includes(b.a), rb = srow.includes(b.b); if (ra === rb) return; const o = ra ? b.b : b.a; if (STABALL.test(tg(o))) return; stabTies.add(bi); }); }
    const tieRow = bi => ({ bi, tags: tagOf(def, def.beams[bi]), fu: fu(bi), fc0: fc(bi), cfu: cu(bi), cfc0: cc(bi), Ft: cert.Ft[bi], Fc: cert.Fc[bi],
      gT: cert.byT[bi] >= 0 && cert.Ft[bi] > 0 ? cert.names[cert.byT[bi]] : null, gC: cert.byC[bi] >= 0 && cert.Fc[bi] > 0 ? cert.names[cert.byC[bi]] : null });
    row.finTies = [...finTies].map(tieRow); row.stabTies = [...stabTies].map(tieRow);
    // drops (fleetroot's ratio, own caps)
    const belly = []; def.beams.forEach((b, bi) => { if (BELLY.test(tg(b.a)) && BELLY.test(tg(b.b))) belly.push(bi); });
    const sh = (cs, bi) => Math.max(cs.t[bi] > 0 ? cs.t[bi] / fu(bi) : 0, cs.c[bi] > 0 ? cs.c[bi] / fc(bi) : 0);
    row.drops = [];
    for (const nm of Object.keys(cert.cases || {})) { if (!/^drop/.test(nm)) continue; const cs = cert.cases[nm]; if (!cs || !cs.t) continue;
      let fm = 0, fb = -1, bm = 0, bb = -1; for (const bi of finTies) { const s = sh(cs, bi); if (s > fm) { fm = s; fb = bi; } }
      for (const bi of belly) { const s = sh(cs, bi); if (s > bm) { bm = s; bb = bi; } }
      const shC = (bi) => Math.max(cs.t[bi] > 0 ? cs.t[bi] / cu(bi) : 0, cs.c[bi] > 0 ? cs.c[bi] / cc(bi) : 0);
      let fmC = 0, bmC = 0; for (const bi of finTies) fmC = Math.max(fmC, shC(bi)); for (const bi of belly) bmC = Math.max(bmC, shC(bi));
      row.drops.push({ name: nm, finShare: fm, finTags: fb >= 0 ? tagOf(def, def.beams[fb]) : null, bellyShare: bm, bellyTags: bb >= 0 ? tagOf(def, def.beams[bb]) : null, ratio: bm > 0 ? fm / bm : null,
                       finShareCert: fmC, bellyShareCert: bmC, ratioCert: bmC > 0 ? fmC / bmC : null }); }
  } catch (err) { row.error = String(err && err.stack || err).slice(0, 600); delete globalThis.__PUT; delete globalThis.__GUST; delete globalThis.__GUSTP; delete globalThis.__HOOK; }
  row.ms = Date.now() - t0;
  fs.appendFileSync(OUT, JSON.stringify(row) + '\n');
  console.log(new Date().toISOString() + ' ' + side + ' ' + i + ' ' + key + ' ' + (row.error ? 'ERROR ' + row.error.split('\n')[0] : 'limit ' + row.limit + ' destroy ' + row.brokeAt + ' unconv ' + (row.unconv ? Object.keys(row.unconv).length : 0) + ' gust gov ' + row.govGust.n + ' hook gov ' + row.govHook.n + ' cert ' + row.certMs + ' ms') + ' (' + row.ms + ' ms)');
}
console.log('SHARD-END ' + side + ' ' + shard + '/' + nSh);
