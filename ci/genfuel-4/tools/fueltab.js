// usage (from a worktree's flyDiy/): node fueltab.js <out.json>
// Every plane-list card (builds/lists/plane_lists.json rows with a file) plus the PC-6 skis test copy, read through the
// game's load door (tools/_load_build.js loadBuild), then: litres, tanks (bay + capacity + x), fuel kg, take-off mass
// (genShakedown mass), CG % MAC (genShakedown envelope.cgPct). FLYDIY_JOIN_NOCACHE=1 so no cache is shared between sides.
'use strict';
process.env.FLYDIY_JOIN_NOCACHE = '1';
const fs = require('fs'), path = require('path'), ROOT = process.cwd();
const C = require(path.join(ROOT, 'tools/flight_core.js'));
const LB = require(path.join(ROOT, 'tools/_load_build.js'));
const cl = o => JSON.parse(JSON.stringify(o));
const live = s => ((s.energy || {}).vessels || []).filter(v => v && +v.capacity > 0 && !v.unmounted);
const rows = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/plane_lists.json'), 'utf8')).planes.filter(p => p.file && !/private/i.test(p.file));
const items = [{ n: 'pc6_skis', name: 'PC-6 on wheel-skis (test copy)', file: 'tools/fixtures/test_copies/pc6_skis.json' }].concat(rows.map(p => ({ n: p.n, name: p.name, file: p.file }))).slice(0, +process.env.LIMIT || 1e9);
const out = [];
for (const it of items) {
  const r = { n: it.n, name: it.name, file: it.file };
  try {
    if (!fs.existsSync(path.join(ROOT, it.file))) throw new Error('no file');
    const L = LB.loadBuild(it.file); if (L.errors && L.errors.length) r.loadErrors = L.errors.slice(0, 3).map(String);
    const spec = cl(L.spec), def = C.buildGen(spec), S = def.spec;
    const sim = C.makeSim(def, C.makeWorld()); sim.reset(0);
    r.litres = (S.fuel && +S.fuel.litres) || 0;
    r.tanks = live(S).map(v => ({ bay: v.bay || '?', cap: +(+v.capacity).toFixed(1), along: v.along != null ? +(+v.along).toFixed(3) : null, form: v.form || null }));
    r.fuelKg = sim.fuel ? +(+sim.fuel.kg || 0).toFixed(1) : 0;
    const sh = C.genShakedown(def);
    r.tomKg = sh && sh.mass != null ? +(+sh.mass).toFixed(1) : null;
    const cp = sh && sh.envelope ? sh.envelope.cgPct : null;
    r.cgPctMac = cp != null && isFinite(cp) ? +(100 * cp).toFixed(1) : null;
  } catch (e) { r.err = String((e && e.message) || e).slice(0, 200); }
  out.push(r); process.stdout.write('.');
}
fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 1));
console.log('\nfueltab: ' + out.length + ' rows, ' + out.filter(r => r.err).length + ' errors -> ' + process.argv[2]);
