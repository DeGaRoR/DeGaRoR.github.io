// REDS probe (never to land): the cowl body in node's load path (FLYDIY_JOIN_PROBE). Run in flyDiy/: node <this> <key>
process.env.FLYDIY_JOIN_PROBE = require('path').resolve(__dirname, 'cowl_probe_body.js'); process.env.FLYDIY_JOIN_NOCACHE = '1';
const LB = require(require('path').resolve('tools/_load_build.js'));
const r = LB.loadValidated(process.argv[2] || 'metal');
console.log(JSON.stringify({ side: 'node', key: process.argv[2] || 'metal', specCowlDeck: r.spec.fuselage && r.spec.fuselage.cowlDeck, probe: r.probe }, null, 1));
