// still.js - deform-camel (and deform-launch 4: --members=a,b / --bay = every S0x-S1x member, all printed whatever r): the members still past tol on the sized def (map), their r (rt / rc), map factor, ask (Ft/Fc) and ceiling, governing case
'use strict';
const fs = require('fs'), path = require('path');
const C = require(path.resolve('tools/flight_core.js')), LB = require(path.resolve('tools/_load_build.js'));
const [FILE, MAP] = process.argv.slice(2).filter(a => !a.startsWith('--')), MEM = ((process.argv.find(a => a.startsWith('--members=')) || '').slice(10)).split(',').filter(Boolean).map(Number), BAY = process.argv.includes('--bay'), map = JSON.parse(fs.readFileSync(MAP, 'utf8')), spec = LB.loadBuild(path.resolve(FILE)).spec;
const keyOf = b => (b.a < b.b ? b.a + ',' + b.b : b.b + ',' + b.a);
C.genSizeMapSet(map); const def = C.buildGen(spec); C.genSizeMapSet(null);
const cert = C.genCertify(def), K = C.GEN_CERT, DS = C.makeSim(Object.assign({}, def, { cert: null, params: Object.assign({}, def.params, { damage: true }) }), null);
const tag = i => def.nodes[i].tag || i, out = [];
def.beams.forEach((b, i) => { if (b.cls === 'gear') return; const s = DS.beams[i], fuP = s.fu, fcP = s.fc0; if (!(fuP < Infinity) && !(fcP < Infinity)) return;
  const rt = fuP < Infinity ? 1.5 * K.m * cert.Ft[i] * (b.seam ? K.uFit : K.uMember) / fuP : 0; let rc = 0, euler = false;
  if (!b.tens && fcP < Infinity && fcP > 0) { rc = 1.5 * K.m * cert.Fc[i] * K.uMember / fcP; const R = C.GEN_CRASH[b.mat], crush = R && R.cy ? R.cy * b.A : 0; if (rc > 1 && crush > 0 && fcP < 0.999 * crush) { rc = Math.sqrt(rc); euler = true; } }
  const r = Math.max(rt, rc), ta = String(tag(b.a)), tb = String(tag(b.b)), inBay = BAY && ((/^S0/.test(ta) && /^S1/.test(tb)) || (/^S1/.test(ta) && /^S0/.test(tb))); if (MEM.length || BAY ? (MEM.includes(i) || inBay) : r > 0.98) out.push({ beam: i, tags: tag(b.a) + '-' + tag(b.b), cls: b.cls, seam: b.seam || null, map: map[keyOf(b)] || 1, r: +r.toFixed(3), rt: +rt.toFixed(3), rc: +rc.toFixed(3), euler,
    Ft: +(cert.Ft[i] / 1e3).toFixed(2), Fc: +(cert.Fc[i] / 1e3).toFixed(2), fuPhys: +(fuP / 1e3).toFixed(2), fcPhys: fcP < Infinity ? +(fcP / 1e3).toFixed(2) : null, byT: cert.names[cert.byT[i]], byC: cert.names[cert.byC[i]] }); });
out.sort((a, b) => b.r - a.r); console.log(JSON.stringify(out));
