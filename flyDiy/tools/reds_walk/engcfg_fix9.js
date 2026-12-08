// ENGCONFIG 9: which differing keys MOVE the geometry (the gate's "load is the saved aeroplane" hash)?
// usage: node engcfg_fix9.js <flyDiy>
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = process.argv[2], T = path.join(ROOT, 'tools');
process.chdir(ROOT);
const C = require(path.join(T, 'flight_core.js'));
const EF = require(path.join(T, 'engconfig_fixtures.js'));
const LB = require(path.join(T, '_load_build.js'));
const clone = o => JSON.parse(JSON.stringify(o));
const H = o => crypto.createHash('sha1').update(JSON.stringify(o, (k, v) => typeof v === 'number' && !isFinite(v) ? String(v) : v)).digest('hex').slice(0, 16);
const geo = spec => { const d = C.buildGen(clone(spec)); return H({ n: d.nodes, b: d.beams, p: d.params, s: d.strips }); };
function diff(a, b, p, out) {
  if (a && b && typeof a === 'object' && typeof b === 'object') { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) diff(a[k], b[k], p ? p + '.' + k : k, out); return out; }
  if (JSON.stringify(a) !== JSON.stringify(b)) out.push([p, a, b]);
  return out;
}
const get = (o, p) => p.split('.').reduce((x, k) => x == null ? x : x[k], o);
const set = (o, p, v) => { const ks = p.split('.'), last = ks.pop(); const t = ks.reduce((x, k) => x[k] = x[k] || {}, o); if (v === undefined) delete t[last]; else t[last] = v; };
for (const k of Object.keys(EF.FIX)) {
  const raw = JSON.parse(fs.readFileSync(EF.fileOf(k), 'utf8'));
  const L = LB.loadBuild(path.relative(ROOT, EF.fileOf(k)).split(path.sep).join('/'));
  const g0 = geo(raw.spec), gL = geo(L.spec);
  const d = diff(raw.spec, L.spec, '', []);
  console.log(`== ${k}: saved geo ${g0} | loaded geo ${gL} ${g0 === gL ? 'SAME' : 'DIFFERENT'}; ${d.length} differing paths, join errors ${(L.errors || []).length}`);
  const movers = [];
  for (const [p, a, b] of d) { const s = clone(raw.spec); set(s, p, b); let g; try { g = geo(s); } catch (e) { g = 'THROW ' + e.message; } if (g !== g0) movers.push([p, a, b, g]); }
  console.log(`   keys that move the geometry alone (${movers.length}):`);
  for (const [p, a, b] of movers) console.log(`     ${p}: saved ${JSON.stringify(a)} -> loaded ${JSON.stringify(b)}`);
  const rest = d.filter(([p]) => !movers.some(m => m[0] === p)).map(([p]) => p.replace(/^cage\./, ''));
  console.log(`   the rest (no geometry alone): ${rest.join(' ')}`);
  // and the reverse: the loaded spec with the saved values of the movers - does it come back?
  const back = clone(L.spec); for (const [p, a] of movers) set(back, p, a);
  console.log(`   loaded spec with the movers put back: geo ${geo(back)} ${geo(back) === g0 ? '= SAVED (the movers explain it all)' : '!= saved (keys interact)'}`);
  const b = EF.bake(k), db = diff(raw.spec, b.spec, '', []);
  console.log(`   the bake vs the saved file: ${db.length} paths; bake geo ${geo(b.spec)}; vs loaded: ${diff(L.spec, b.spec, '', []).map(x => x[0] + ' ' + JSON.stringify(x[1]) + '->' + JSON.stringify(x[2])).join(', ') || 'identical'}`);
}
