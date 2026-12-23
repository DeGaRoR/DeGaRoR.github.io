// launch.js - deform-launch 1)+2). From flyDiy/ of a side: node launch.js <build.json> [--members=44,45,...]
// genCertify (timed) -> the case names, unconv, the hook nodes and Qnom as 66_gen_cert's WS-524 block computes them (restated: refs.towHook + on a
// sailplane the foremost node |z| < 0.25, y - cg_y < 0.3; Wmax = 9.81 max(genCertMass M, parts.gauge.W0); Qnom = max(1.3 Wmax, 5000)), and for the
// nose bay (every member S0x-S1x, + --members) and the hook's attachment members: Ft, Fc, governing case (byT / byC), r = ask / physics ceiling
// (_size_probe.js's ratios(), verbatim).
'use strict';
const fs = require('fs'), path = require('path');
const C = require(path.resolve('tools/flight_core.js')), LB = require(path.resolve('tools/_load_build.js'));
const args = process.argv.slice(2), FILE = args.find(a => !a.startsWith('--')), opt = (k, d) => { const a = args.find(x => x.startsWith('--' + k + '=')); return a ? a.split('=').slice(1).join('=') : d; };
const def = C.buildGen(LB.loadBuild(path.resolve(FILE)).spec);
const t0 = Date.now(), cert = C.genCertify(def), ms = Date.now() - t0;
const tag = i => def.nodes[i].tag || String(i), tags = bi => tag(def.beams[bi].a) + '-' + tag(def.beams[bi].b);
// the hooks + Qnom, restated from b94549179b's 66_gen_cert block (and B's 68ffa3a9a6 block for its old values); genCertMass restated (not exported)
const certMass = d => { let M = 0, cx = 0, cy = 0, cz = 0; for (const nd of d.nodes) { M += nd.m; cx += nd.m * nd.p[0]; cy += nd.m * nd.p[1]; cz += nd.m * nd.p[2]; } return { M, c: [cx / M, cy / M, cz / M] }; };
const S = def.spec || {}, R = def.refs || {}, n = def.nodes.length, hooks = [];
for (const i of (Array.isArray(R.towHook) ? R.towHook : R.towHook != null ? [R.towHook] : [])) if (i >= 0 && i < n && hooks.indexOf(i) < 0) hooks.push(i);
let noseAdded = false;
if (!hooks.length && S.category === 'sailplane') { const { c } = certMass(def); let nose = -1, best = Infinity;
  for (let i = 0; i < n; i++) { const nd = def.nodes[i], p = nd.p; if (/^(ENG|CGE|MNT)/.test(nd.tag || '')) continue; if (Math.abs(p[2]) < 0.05 && p[1] - c[1] < 0.3 && p[0] < best) { best = p[0]; nose = i; } }
  if (nose >= 0) { hooks.push(nose); noseAdded = true; } }
const gearN = new Set([].concat(R.mains || [], R.tw != null ? [R.tw] : [], R.tw2 != null ? [R.tw2] : [])), SPREAD = (C.GEN_CERT.hookSpread || 0.3);
const spread = h0 => { const P0 = def.nodes[h0].p, hk = []; def.nodes.forEach((nd, i) => { if (!gearN.has(i) && Math.hypot(nd.p[0] - P0[0], nd.p[1] - P0[1], nd.p[2] - P0[2]) <= SPREAD) hk.push(i); }); if (!hk.includes(h0)) hk.push(h0); return hk; };
const LN = def.params && +def.params.towLineN, TL = (C.GEN_RULES && C.GEN_RULES.towLine) || {}, WD = TL.weakDefault || { tow: 6000, winchW: 1.6 };
const W0 = def.parts && def.parts.gauge && def.parts.gauge.W0, Mn = certMass(def).M, WtF = 9.81 * Math.max(Mn, W0 > 0 ? W0 : 0), WtB = 9.81 * Mn;
const LC = C.GEN_CERT.launch || { qW: 1.3, qMin: 5000, winchK: 1.2 };
const weak = Wt => ({ T: LN > 0 ? LN * (TL.weakK || 2) : WD.tow, W: LN > 0 ? LN * (TL.weakK || 2) : WD.winchW * Wt });
const wF = weak(WtF), wB = weak(WtB), Qcs = Math.max(LC.qW * WtF, LC.qMin);
const RULE = { towLineN: LN || null, weakK: TL.weakK || 2, Wmax: +WtF.toFixed(1), Qcs: +Qcs.toFixed(1), weakT: +wF.T.toFixed(1), weakW: +wF.W.toFixed(1),
  F_Qt: +Math.max(Qcs, wF.T).toFixed(1), F_Qw: +Math.max(LC.winchK * Qcs, wF.W).toFixed(1), B_tow: +(1.3 * wB.T).toFixed(1), B_winch: +(1.2 * wB.W).toFixed(1) };
const Wmax = WtF, Qn = RULE.F_Qt;
// ratios (verbatim _size_probe)
const K = C.GEN_CERT, DS = C.makeSim(Object.assign({}, def, { cert: null, params: Object.assign({}, def.params, { damage: true }) }), null);
function rOf(i) { const b = def.beams[i], s = DS.beams[i], fuP = s.fu, fcP = s.fc0;
  const rt = fuP < Infinity ? 1.5 * K.m * cert.Ft[i] * (b.seam ? K.uFit : K.uMember) / fuP : 0; let rc = 0;
  if (!b.tens && fcP < Infinity && fcP > 0) { rc = 1.5 * K.m * cert.Fc[i] * K.uMember / fcP; const Rr = C.GEN_CRASH[b.mat], crush = Rr && Rr.cy ? Rr.cy * b.A : 0; if (rc > 1 && crush > 0 && fcP < 0.999 * crush) rc = Math.sqrt(rc); }
  return { rt: +rt.toFixed(3), rc: +rc.toFixed(3), r: +Math.max(rt, rc).toFixed(3), fuPhys: +(fuP / 1e3).toFixed(2), fcPhys: fcP < Infinity ? +(fcP / 1e3).toFixed(2) : null }; }
const isEngGear = i => def.beams[i].cls === 'gear';
const row = i => Object.assign({ beam: i, tags: tags(i), cls: def.beams[i].cls, seam: def.beams[i].seam || null, Ft: +(cert.Ft[i] / 1e3).toFixed(3), Fc: +(cert.Fc[i] / 1e3).toFixed(3),
  byT: cert.names[cert.byT[i]] || null, byC: cert.names[cert.byC[i]] || null }, rOf(i));
const extra = (opt('members', '') || '').split(',').filter(Boolean).map(Number);
const bay = def.beams.map((b, i) => i).filter(i => { const a = tag(def.beams[i].a), b = tag(def.beams[i].b); return (/^S0/.test(a) && /^S1/.test(b)) || (/^S1/.test(a) && /^S0/.test(b)); });
const hkAll = new Set([].concat(...hooks.map(spread))); const att = def.beams.map((b, i) => i).filter(i => hkAll.has(def.beams[i].a) || hkAll.has(def.beams[i].b));
const names = cert.names || [], launch = names.filter(x => /^(tow581|winch|hook)/.test(x));
const res = { file: FILE, certV: C.GEN_CERT_V, certMs: ms, category: S.category || null, hooks: hooks.map(i => ({ node: i, tag: tag(i), p: def.nodes[i].p.map(v => +v.toFixed(3)), spread: spread(i).map(tag) })), rule: RULE, noseAdded,
  towHookRefs: R.towHook || null, Wmax: +Wmax.toFixed(1), Qnom: +Qn.toFixed(1), nCases: names.length, launchCases: launch,
  unconv: cert.unconv || null, ult: cert.ult, limit: cert.limit,
  members: [...new Set([...extra, ...bay])].sort((a, b) => a - b).map(row), hookAttach: att.map(row) };
console.log(JSON.stringify(res));
