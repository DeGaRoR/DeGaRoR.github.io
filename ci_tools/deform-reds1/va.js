const path = require('path'), R = process.cwd(), C = require(path.join(R, 'tools/flight_core.js')), LB = require(path.join(R, 'tools/_load_build.js'));
const def = C.buildGen(LB.loadBuild(path.join(R, 'builds/player/beaver_2026-12-04.json')).spec);
const g = def.params.gen || {}; console.log('Vs', g.Vs, 'W', g.W, 'Sw', g.Sw, 'lim', C.genCertLim ? C.genCertLim(def) : '?');
if (C.genCertSpeeds) { const V = C.genCertSpeeds(def); console.log('VA', V.VA, 'm/s =', (V.VA * 3.6).toFixed(0), 'km/h =', (V.VA / 0.5144).toFixed(0), 'kt; VD', (V.VD * 3.6).toFixed(0), 'km/h'); }
