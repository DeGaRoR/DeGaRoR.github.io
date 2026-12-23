// certeq.js - deform-camel: node certeq.js <build.json> from flyDiy/ of a side: genCertify -> sha256 of Ft, Fc (Float64 bytes) and the case names
'use strict';
const path = require('path'), crypto = require('crypto');
const C = require(path.resolve('tools/flight_core.js')), LB = require(path.resolve('tools/_load_build.js'));
const def = C.buildGen(LB.loadBuild(path.resolve(process.argv[2])).spec), cert = C.genCertify(def);
const h = a => crypto.createHash('sha256').update(Buffer.from(Float64Array.from(a).buffer)).digest('hex').slice(0, 20);
console.log(JSON.stringify({ file: process.argv[2], certV: C.GEN_CERT_V, nCases: cert.names.length, Ft: h(cert.Ft), Fc: h(cert.Fc), names: crypto.createHash('sha256').update(cert.names.join(',')).digest('hex').slice(0, 12), byT: h(cert.byT), byC: h(cert.byC), ult: cert.ult }));
