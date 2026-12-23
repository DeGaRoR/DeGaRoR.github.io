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
// the hooks + Qnom (restated; genCertMass restated verbatim, it is not exported)
const certMass = d => { let M = 0, cx = 0, cy = 0, cz = 0; for (const nd of d.nodes) { M += nd.m; cx += nd.m * nd.p[0]; cy += nd.m * nd.p[1]; cz += nd.m * nd.p[2]; } return { M, c: [cx / M, cy / M, cz / M] }; };
const S = def.spec || {}, R = def.refs || {}, n = def.nodes.length, hooks = [];
for (const i of (R.towHook || [])) if (i >= 0 && i < n && hooks.indexOf(i) < 0) hooks.push(i);
let noseAdded = false;
if (S.category === 'sailplane') { const { c } = certMass(def); let nose = -1, best = Infinity;
  for (let i = 0; i < n; i++) { const p = def.nodes[i].p; if (Math.abs(p[2]) < 0.25 && p[1] - c[1] < 0.3 && p[0] < best) { best = p[0]; nose = i; } }
  if (nose >= 0 && hooks.indexOf(nose) < 0) { hooks.push(nose); noseAdded = true; } }
const W0 = def.parts && def.parts.gauge && def.parts.gauge.W0, Wmax = 9.81 * Math.max(certMass(def).M, W0 > 0 ? W0 : 0), Qn = Math.max(1.3 * Wmax, 5000);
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
const att = def.beams.map((b, i) => i).filter(i => hooks.indexOf(def.beams[i].a) >= 0 || hooks.indexOf(def.beams[i].b) >= 0);
const names = cert.names || [], launch = names.filter(x => /^(tow581|winch583|hook585)/.test(x));
const res = { file: FILE, certV: C.GEN_CERT_V, certMs: ms, category: S.category || null, hooks: hooks.map(i => ({ node: i, tag: tag(i), p: def.nodes[i].p.map(v => +v.toFixed(3)) })), noseAdded,
  towHookRefs: R.towHook || null, Wmax: +Wmax.toFixed(1), Qnom: +Qn.toFixed(1), nCases: names.length, launchCases: launch,
  unconv: cert.unconv || null, ult: cert.ult, limit: cert.limit,
  members: [...new Set([...extra, ...bay])].sort((a, b) => a - b).map(row), hookAttach: att.map(row) };
console.log(JSON.stringify(res));
