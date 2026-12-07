// POD's base digests at the tree in cwd (flyDiy): --bless into the tree, print one line per build (for digest_walk.js)
const cp = require('child_process'), fs = require('fs');
cp.execSync('node tools/_pod_check.js --bless', { stdio: 'ignore', env: process.env });
const B = JSON.parse(fs.readFileSync('tools/_pod_base.json', 'utf8'));
for (const k of Object.keys(B).sort()) if (B[k] && B[k].def) console.log(`  '${k}': '${B[k].def} ${B[k].sh}',`);
