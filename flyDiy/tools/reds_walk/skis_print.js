// SKIS section 1 base digests at the tree in cwd (flyDiy): --bless into the tree, one line per build (digest_walk.js)
const cp = require('child_process'), fs = require('fs');
cp.execSync('node tools/_skis_check.js --bless', { stdio: 'ignore', env: process.env });
const B = JSON.parse(fs.readFileSync('tools/fixtures/skis/base.json', 'utf8')).builds;
for (const k of Object.keys(B).sort()) console.log(`  '${k}': '${B[k].def} ${B[k].sh} ${B[k].sim} ${B[k].nodes}',`);
