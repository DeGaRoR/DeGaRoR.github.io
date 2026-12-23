// ci/deform-w4-certattach/strict_test.js - certattach part 3b (probe only). Run from the CARD checkout's repo root:
//   FLYDIY_CERT_STRICT=1 FLYDIY_CERT_CACHE=<dir> node <path>/strict_test.js
// (1) a damage-on Cub def (builds/cub_2026-09-20_corrected.json through tools/_load_build.js, as the probes load it; C.buildGen)
//     made into a sim WITHOUT a certificate: C.makeSim must throw CERT-STRICT - the error is printed;
// (2) attachCert(C, def) (tools/_cert.js), its ms and what it returned, then C.makeSim again: must not throw.
'use strict';
const path = require('path');
const ROOT = process.cwd();
console.log('env FLYDIY_*: ' + JSON.stringify(Object.fromEntries(Object.entries(process.env).filter(([k]) => k.startsWith('FLYDIY')))));
const C = require(path.join(ROOT, 'flyDiy/tools/flight_core.js'));
const LB = require(path.join(ROOT, 'flyDiy/tools/_load_build.js'));
const lb = LB.loadBuild('builds/cub_2026-09-20_corrected.json');
const def = C.buildGen(C.genMigrateSpec(lb.spec));
console.log('def: ' + lb.name + ', ' + def.beams.length + ' members, genDamageOn ' + C.genDamageOn(def) + ', def.cert ' + (def.cert ? 'present' : 'absent'));
const W = C.makeWorld ? (() => { try { return C.makeWorld(); } catch (e) { console.log('makeWorld(): ' + e.message); return undefined; } })() : undefined;
let threw = null;
try { C.makeSim(def, W); console.log('(1) makeSim WITHOUT a cert: did NOT throw'); }
catch (e) { threw = e; console.log('(1) makeSim WITHOUT a cert threw: ' + e.message); }
console.log('(1) verdict: ' + (threw && /CERT-STRICT/.test(threw.message) ? 'threw CERT-STRICT (as required)' : 'NOT a CERT-STRICT throw'));
const CT = require(path.join(ROOT, 'flyDiy/tools/_cert.js'));
const lines = [];
const t0 = Date.now();
const cert = CT.attachCert(C, def, { log: s => lines.push(s) });
const ms = Date.now() - t0;
console.log('(2) attachCert: ' + ms + ' ms (wall, around the call); returned ' + (cert ? 'a certificate (limit ' + cert.limit + ', ' + (cert.Ft ? cert.Ft.length : '?') + ' members)' : String(cert)) + '; def.cert ' + (def.cert ? 'present' : 'absent'));
for (const l of lines) console.log('(2) attachCert log: ' + l);
try { C.makeSim(def, W); console.log('(2) makeSim WITH the cert: did not throw (as required)'); }
catch (e) { console.log('(2) makeSim WITH the cert threw: ' + e.message); }
