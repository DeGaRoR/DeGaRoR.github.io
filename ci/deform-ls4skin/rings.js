const path = require('path'), T = path.join(process.cwd(), 'tools');
const WL = require(path.join(T, '_dmg_wall_lib.js'));
const r = WL.snapshotOf(process.argv[2]); const snap = r.snap;
const all = [];
for (const k of Object.keys(snap.groups)) all.push([k, snap.groups[k].pos]);
for (const p of snap.parts || []) for (const k of Object.keys(p.groups || {})) all.push([(p.name || p.kind) + '/' + k, p.groups[k].pos || p.groups[k].dsg]);
for (const [k, pos] of all) { if (!pos) continue; const n = pos.length / 3; let zmax = 0; for (let i = 0; i < n; i++) zmax = Math.max(zmax, Math.abs(pos[i*3+2])); if (zmax < 1.5) continue;
  const rings = new Map(); for (let i = 0; i < n; i++) { const z = Math.abs(pos[i*3+2]).toFixed(1); const e = rings.get(z) || { n: 0, xa: 1e9, xb: -1e9, ya: 1e9, yb: -1e9 }; e.n++; const x = pos[i*3], y = pos[i*3+1]; e.xa = Math.min(e.xa, x); e.xb = Math.max(e.xb, x); e.ya = Math.min(e.ya, y); e.yb = Math.max(e.yb, y); rings.set(z, e); }
  const zs = [...rings.keys()].map(Number).sort((a, b) => a - b);
  console.log(k + ' nv ' + n + ' |z|max ' + zmax.toFixed(2) + ' ring-bins(0.1m) ' + zs.length);
  for (const want of [1, 3, 5, 7]) { const z = zs.reduce((b, v) => Math.abs(v - want) < Math.abs(b - want) ? v : b, zs[0]); const e = rings.get(z.toFixed(1)); console.log('   near ' + want + ': |z| ' + z.toFixed(1) + ' n ' + e.n + ' x ' + e.xa.toFixed(3) + '..' + e.xb.toFixed(3) + ' y ' + e.ya.toFixed(3) + '..' + e.yb.toFixed(3)); }
}
