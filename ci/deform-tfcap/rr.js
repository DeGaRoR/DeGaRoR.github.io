// rr.js - deform-tailframe: the UNSIZED def's ratios r (= _size_probe's: 1.5 m F u / physics ceiling, Euler sqrt) for every member past 1, plus every member whose
// tags match --tags (default the old at-cap fittings VX-S6T*, VX-TPB, VX-TPT, HF-S6T*, HB-HB), with ask, ceiling and governing case. [--rule=k=v]
'use strict';
const path = require('path');
const C = require(path.resolve('tools/flight_core.js')), LB = require(path.resolve('tools/_load_build.js'));
const args = process.argv.slice(2), FILE = args.find(a => !a.startsWith('--'));
for (const a of args.filter(x => x.startsWith('--rule='))) { const [k, v] = a.slice(7).split('='); C.GEN_RULES[k] = +v; }
const TAGS = /^(VX-S6T[LR]|VX-TPB|VX-TPT|HF-S6T[LR]|HB-HB)$/;
C.genSizeMapSet(null); const def = C.buildGen(LB.loadBuild(path.resolve(FILE)).spec);
const t0 = Date.now(), cert = C.genCertify(def), ms = Date.now() - t0, K = C.GEN_CERT;
const DS = C.makeSim(Object.assign({}, def, { cert: null, params: Object.assign({}, def.params, { damage: true }) }), null);
const tag = i => def.nodes[i].tag || i, isEng = i => /^(ENG|CGE)/.test(def.nodes[i].tag || ''), out = [];
def.beams.forEach((b, i) => { if (b.cls === 'gear' || (isEng(b.a) && isEng(b.b))) return; const s = DS.beams[i], fuP = s.fu, fcP = s.fc0; if (!(fuP < Infinity) && !(fcP < Infinity)) return;
  const rt = fuP < Infinity ? 1.5 * K.m * cert.Ft[i] * (b.seam ? K.uFit : K.uMember) / fuP : 0; let rc = 0, euler = false;
  if (!b.tens && fcP < Infinity && fcP > 0) { rc = 1.5 * K.m * cert.Fc[i] * K.uMember / fcP; const R = C.GEN_CRASH[b.mat], crush = R && R.cy ? R.cy * b.A : 0; if (rc > 1 && crush > 0 && fcP < 0.999 * crush) { rc = Math.sqrt(rc); euler = true; } }
  const r = Math.max(rt, rc), tg = tag(b.a) + '-' + tag(b.b);
  if (r > 1 || TAGS.test(tg)) out.push({ beam: i, tags: tg, cls: b.cls, seam: b.seam || null, r: +r.toFixed(3), rt: +rt.toFixed(3), rc: +rc.toFixed(3), euler, Ft: +(cert.Ft[i] / 1e3).toFixed(3), Fc: +(cert.Fc[i] / 1e3).toFixed(3),
    fuPhys: +(fuP / 1e3).toFixed(2), fcPhys: fcP < Infinity ? +(fcP / 1e3).toFixed(2) : null, byT: cert.names[cert.byT[i]], byC: cert.names[cert.byC[i]], watched: TAGS.test(tg) }); });
console.log(JSON.stringify({ file: FILE, rules: Object.assign({}, C.GEN_RULES), nBeams: def.beams.length, nNodes: def.nodes.length, certMs: ms, nCases: cert.names.length, unconv: cert.unconv || null, over: out.filter(x => x.r > 1).length, members: out.sort((a, b) => b.r - a.r) }));
