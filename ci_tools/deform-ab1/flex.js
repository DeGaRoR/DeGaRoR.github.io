// cwd flyDiy (built): A0 25 Dec - wing-tip deflection at 1 g (WINGFLEX's own measure), unsized vs sized, every card that
// carries a map + the 'arch' test planes; for the LS4 (card + arch) the map split by class and member by member
const path = require('path'), W = require(path.join(__dirname, 'wf_lib.js')), C = W.C;
const only = process.argv[2] && !process.argv[2].startsWith('--') ? new RegExp(process.argv[2]) : null, SPLIT = process.argv.includes('--split'), HKa = process.argv.find(x => x.startsWith('--hk=')), HK = HKa ? +HKa.slice(5) : 1;
const f2 = x => (x == null || !isFinite(x)) ? '-' : x.toFixed(2);
const run = (spec, map) => { C.genSizeMapSet(map); try { const d = C.buildGen(JSON.parse(JSON.stringify(spec))); return { d, m: W.measure(d, { hk: HK }) }; } finally { C.genSizeMapSet(undefined); } };
const line = (name, kind, a, b) => console.log(name.padEnd(34), kind.padEnd(10), '1g-park cm', f2(a.m && a.m.cm1), '->', f2(b.m && b.m.cm1),
  '| %', f2(a.m && a.m.one), '->', f2(b.m && b.m.one), '| park-jig %', f2(a.m && a.m.droop), '->', f2(b.m && b.m.droop),
  '| lin', f2(a.m && a.m.lin), '->', f2(b.m && b.m.lin), '| M', f2(a.m && a.m.M), '->', f2(b.m && b.m.M), '| sized:', (b.d.parts.sizing && b.d.parts.sizing.applied) ? 'applied' : 'NOT applied');
console.log('settle x' + HK + ' (park ' + 240 * HK + ' steps, each hold ' + 480 * HK + ' + 60)');
for (const c of W.cards()) {
  if (only && !only.test(c.name)) continue;
  let spec; try { spec = c.load(); } catch (e) { console.log(c.name, 'LOAD ERR', e.message.slice(0, 80)); continue; }
  if (!spec || !spec.sizing || !spec.sizing.map) continue;
  const kind = W.construction(spec), a = run(spec, null), b = run(spec, undefined);
  line(c.name, kind, a, b);
  if (SPLIT && b.d.parts.sizing && b.d.parts.sizing.applied) {
    const Z = spec.sizing.map, cls = {}; for (const bm of a.d.beams) cls[C.genSizeKey(bm)] = bm.cls;
    const tags = k => k.split(',').map(i => a.d.nodes[+i].tag).join('-');
    const sub = f => { const m = {}; for (const k in Z) if (f(k)) m[k] = Z[k]; return m; };
    for (const [nm, f] of [['wing members only', k => cls[k] === 'wing'], ['all but wing', k => cls[k] !== 'wing']]) { const r = run(spec, sub(f)); console.log('   ', nm.padEnd(30), '1g-park cm', f2(r.m && r.m.cm1), 'park-jig %', f2(r.m && r.m.droop), 'M', f2(r.m && r.m.M)); }
    const rows = [];
    for (const k in Z) { const r = run(spec, { [k]: Z[k] }); rows.push([k, tags(k), cls[k], Z[k], r.m ? r.m.cm1 - a.m.cm1 : NaN, r.m ? r.m.droop - a.m.droop : NaN]); }
    rows.sort((x, y) => Math.abs(y[4]) - Math.abs(x[4]));
    for (const r of rows.slice(0, 15)) console.log('     one member', r[0].padEnd(7), r[1].padEnd(14), String(r[2]).padEnd(8), 'r', f2(r[3]), '| d(1g-park) cm', f2(r[4]), '| d(park-jig) %', f2(r[5]));
  }
}
