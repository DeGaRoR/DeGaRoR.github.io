// deform-t4list: the 40 planes a player can pick (builds/lists/official_planes.json rows -> plane_lists.json files), each
// through the PAGE chain (_load_build loadBuild -> buildGen): its own map applied / sized from the index by its stamp (the
// garage's untouched-plane path) / held out (size_cards UNSIZED) / background only (no map, no index entry: the garage's idle
// job sizes it after 30 s, the phone flies it as drawn) / no file
const fs = require('fs'), path = require('path'), R = path.join(process.cwd(), 'flyDiy');
const C = require(path.join(R, 'tools/flight_core.js')), LB = require(path.join(R, 'tools/_load_build.js'));
const O = JSON.parse(fs.readFileSync(path.join(R, 'builds/lists/official_planes.json'), 'utf8'));
const LS = JSON.parse(fs.readFileSync(path.join(R, 'builds/lists/plane_lists.json'), 'utf8'));
const IX = (JSON.parse(fs.readFileSync(path.join(R, 'src/core/sizing_index.json'), 'utf8')).maps) || {};
const src = fs.readFileSync(path.join(R, 'tools/size_cards.js'), 'utf8');
const CARDS = eval(src.match(/const CARDS = (\[[\s\S]*?\]);/)[1]), UNSIZED = eval('(' + src.match(/const UNSIZED = (\{[\s\S]*?\});/)[1] + ')');
const byN = {}; for (const p of LS.planes) byN[p.n] = p;
const n = { own: 0, index: 0, held: 0, bg: 0, nofile: 0, err: 0 };
for (const row of O.rows) {
  const p = byN[row] || {}, f = p.file, nm = String(row).padStart(3) + ' ' + String(p.name || '?').slice(0, 30).padEnd(30);
  if (!f || !fs.existsSync(path.join(R, f))) { n.nofile++; console.log(nm + ' NO FILE (' + (f || 'shape ' + p.shape) + ')'); continue; }
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(R, f), 'utf8')), rs = raw.spec || raw;
    const spec = LB.loadBuild(path.join(R, f)).spec, d = C.buildGen(JSON.parse(JSON.stringify(spec)));
    const Z = d.parts && d.parts.sizing, sig = C.genSizeSig(d.beams, spec, d.spec.category);
    const own = !!(Z && Z.applied), hit = !!IX[sig], held = f in UNSIZED, inC = CARDS.includes(f);
    let cls; if (own) { cls = 'SIZED (its map)'; n.own++; } else if (hit) { cls = 'SIZED from the index'; n.index++; }
    else if (held) { cls = 'HELD OUT - but no map and no index entry: the idle garage job WOULD size it'; n.held++; }
    else { cls = 'background only (no map, no index entry)'; n.bg++; }
    let empty = 0; const L = (d.parts && d.parts.ledger) || {}; for (const k in L) if (!L[k].payload) empty += L[k].mass;
    console.log(nm + ' ' + cls.padEnd(42) + ' | ' + f + ' | ' + (d.spec.category || 'normal') + ', ' + d.beams.length + ' members, empty ' + empty.toFixed(1) + ' kg'
      + (rs.sizing ? ', card map v' + rs.sizing.v + ' of ' + rs.sizing.of + (Z && Z.stale ? ' STALE vs ' + sig : '') : '') + (inC ? ', in CARDS' : '') + (held ? ', UNSIZED: ' + UNSIZED[f] : ''));
  } catch (e) { n.err++; console.log(nm + ' ERR ' + e.message.slice(0, 200) + ' | ' + f); }
}
console.log('\n' + O.rows.length + ' rows: ' + JSON.stringify(n));
for (const f of CARDS) if (!fs.existsSync(path.join(R, f))) console.log('CARDS names a file that is GONE: ' + f);
for (const f of CARDS) if (!O.rows.some(r => byN[r] && byN[r].file === f)) console.log('CARDS card not on the list (sized, not pickable): ' + f);
