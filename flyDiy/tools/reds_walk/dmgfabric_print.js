// GATE DMGFABRIC's bit lines at the tree in cwd (flyDiy): every check line that shows a hash, keyed by its text (digest_walk.js)
const cp = require('child_process');
let out = '';
try { out = cp.execSync('node tools/_dmg_fabric_check.js', { maxBuffer: 1 << 28, env: process.env }).toString(); } catch (e) { out = (e.stdout || '') + ''; }
for (const l of out.split('\n')) { const m = l.match(/^\s*(?:ok|FAIL)?\s*(.*?)\(([0-9a-f]{8,}(?: [0-9a-f]{8,})*)\)\s*$/); if (m && /bits/.test(m[1])) console.log(`  '${m[1].trim()}': '${m[2]}',`); }
