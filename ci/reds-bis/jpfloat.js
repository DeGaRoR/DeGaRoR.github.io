// REDS probe (never to land): node's float station vs the page's just-captured one, for the twin floatplane. Run in flyDiy/.
'use strict';
const path = require('path'), fs = require('fs'), ROOT = process.cwd();
let LB; try { LB = require(path.join(ROOT, 'tools/_load_build.js')); } catch (e) { console.log('no _load_build: ' + e.message); process.exit(125); }
const P = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/fixtures/join_parity_page.json'), 'utf8')).builds.twinFloats;
if (!P || !P.spec.gear || !P.spec.gear.floats) { console.log('no page twin floats'); process.exit(125); }
let r; try { r = LB.loadValidated('twinFloats'); } catch (e) { console.log('loadValidated threw: ' + e.message); process.exit(125); }
const n = r.spec.gear.floats, p = P.spec.gear.floats, dx = Math.abs(n.x - p.x), dy = Math.abs(n.y - p.y);
console.log(`node x ${n.x.toFixed(5)} y ${n.y.toFixed(5)} | page x ${p.x.toFixed(5)} y ${p.y.toFixed(5)} | page mass ${P.page && P.page.mass} build ${P.page && P.page.build}`);
process.exit(dx <= 0.005 && dy <= 0.005 ? 0 : 1);
