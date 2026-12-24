'use strict';
// SCRATCH (never lands): THE FLEET'S START FUEL at the game's load door (A0 24 Dec, genfuel-4's start fill). For every
// plane-list row with a file, plus the validated fixtures and the PC-6 skis test copy: the card's stated fuel.litres
// (raw), its stated vessel list, and AS THE GAME LOADS IT (tools/_load_build.js loadBuild -> buildGen): the loaded
// fuel.litres, the vessels' capacity sum, the def's fuel kg on its nodes (what the solver starts with: 30_solver FUEL0,
// always full) and the start mass (def.mass). One TSV line per card, so two trees diff line for line.
// run from flyDiy/:  node tools/_scratch_fleetfuel.js > fleet_<tree>.tsv
const path = require('path'), fs = require('fs'), T = __dirname, ROOT = path.join(T, '..');
const C = require(path.join(T, 'flight_core.js'));
for (const k of Object.keys(C)) if (!(k in global)) global[k] = C[k];
const LB = require(path.join(T, '_load_build.js'));
const f = (v, n) => v == null || !isFinite(v) ? '?' : (+v).toFixed(n == null ? 1 : n);
const rows = [];
const PL = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/plane_lists.json'), 'utf8'));
for (const p of PL.planes || []) if (p.file) rows.push([String(p.n != null ? p.n : (p.id || '')), p.file, p.name || '']);
for (const extra of ['tools/fixtures/test_copies/pc6_skis.json']) if (fs.existsSync(path.join(ROOT, extra))) rows.push(['x', extra, 'test copy']);
for (const k of Object.keys(LB.VALIDATED || {})) { const fl = LB.VALIDATED[k]; if (typeof fl === 'string' && !rows.some(r => r[1] === fl)) rows.push(['v:' + k, fl, 'validated']); }
console.log(['row', 'file', 'name', 'raw.litres', 'raw.vessels', 'raw.vesselL', 'load.litres', 'load.vessels', 'load.vesselL', 'def.fuelKg', 'kgL', 'startL', 'startFrac', 'def.mass'].join('\t'));
for (const [n, fl, name] of rows) {
  const out = [n, fl, name];
  try {
    const j = JSON.parse(fs.readFileSync(path.join(ROOT, fl), 'utf8')); const raw = j.spec || j;
    const rv = (raw.energy && Array.isArray(raw.energy.vessels)) ? raw.energy.vessels : [];
    out.push(f(raw.fuel && raw.fuel.litres, 0), rv.length, f(rv.reduce((a, v) => a + (+v.capacity || 0), 0), 0));
    const sp = LB.loadBuild(fl).spec;
    const lv = (sp.energy && Array.isArray(sp.energy.vessels)) ? sp.energy.vessels : [];
    out.push(f(sp.fuel && sp.fuel.litres, 0), lv.length, f(lv.reduce((a, v) => a + (+v.capacity || 0), 0), 0));
    const def = C.buildGen(JSON.parse(JSON.stringify(sp)));
    const fk = (def.nodes || []).reduce((a, nd) => a + (nd.mFuel > 0 ? nd.mFuel : 0), 0);
    const kgL = (def.params && def.params.energy && def.params.energy.kgL > 0) ? def.params.energy.kgL : 0.72;
    const cap = lv.length ? lv.reduce((a, v) => a + (+v.capacity || 0), 0) : (+(sp.fuel && sp.fuel.litres) || 0);
    out.push(f(fk, 1), f(kgL, 3), f(fk / kgL, 0), cap > 0 ? f(fk / kgL / cap, 3) : '?', f(def.mass, 1));
  } catch (e) { out.push('THREW ' + String(e.message).slice(0, 80)); }
  console.log(out.join('\t'));
}
