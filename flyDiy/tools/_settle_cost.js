// SETTLE PROBE (not to land): the price of one fresh child per card - loadPanel, the first bake, a second bake
// usage (from a built flyDiy): node tools/_settle_cost.js [keys...]   (default: cub c172 da62 stearman beaver ls4)
const path = require('path'), cp = require('child_process');
const keys = process.argv.slice(2).filter(k => !k.startsWith('--'));
if (process.argv.includes('--one')) {
  const k = keys[0], T = path.join(process.cwd(), 'tools'), t0 = Date.now();
  const BJ = require(path.join(T, '_bake_joined.js')); BJ.loadPanel(); const t1 = Date.now();
  BJ.bakeCard(k); const t2 = Date.now(); BJ.bakeCard(k); const t3 = Date.now();
  console.log(k + '\tload ' + (t1 - t0) + '\tbake1 ' + (t2 - t1) + '\tbake2 ' + (t3 - t2));
} else {
  const L = keys.length ? keys : ['cub', 'c172', 'da62', 'stearman', 'beaver', 'ls4'];
  for (const k of L) process.stdout.write(cp.execFileSync(process.execPath, ['--max-old-space-size=4096', __filename, k, '--one'], { cwd: process.cwd(), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
}
