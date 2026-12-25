// cwd flyDiy (built): etrainer's empty kg (node masses) and the carbon base case's mass, at this commit
const path = require('path'), R = process.cwd(), C = require(path.join(R, 'tools/flight_core.js')), LB = require(path.join(R, 'tools/_load_build.js'));
const m = d => d.nodes.reduce((s, n) => s + n.m, 0).toFixed(3);
try { const s = LB.loadBuild(path.join(R, 'builds/candidates/electric_trainer.json')).spec; console.log('etrainer kg', m(C.buildGen(C.genMigrateSpec ? C.genMigrateSpec(s) : s))); } catch (e) { console.log('etrainer ERR', e.message.slice(0, 120)); }
try { const b = JSON.parse(JSON.stringify(C.GEN_DEFAULT)); b.fuselage = Object.assign({}, b.fuselage, { material: 'carbon' }); console.log('carbon base kg', m(C.buildGen(b))); } catch (e) { console.log('carbon ERR', e.message.slice(0, 120)); }
