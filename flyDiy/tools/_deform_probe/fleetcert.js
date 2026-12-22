// PROBE, never to land (* Deform, the certificate GO 22 Dec): THE FLEET'S CERTIFICATES on one core - every plane of the list (not
// deleted, not a shape / stock / gen) and every archetype: cases unsolved (refused), members held (cert.held), members whose
// certified pull or push is over 1e6 N (an impossible answer), the largest pull, the time.
//   node tools/_deform_probe/fleetcert.js <core file> <out.json> [keys,...]     (from flyDiy/; the tree's kits and builds)
'use strict';
const path = require('path'), fs = require('fs'), FD = path.join(__dirname, '..', '..'), TD = path.join(FD, 'tools');
const C = require(path.resolve(process.argv[2]));
{ const T = TD, asrc = fs.readFileSync(path.join(TD, 'arch_fly.js'), 'utf8');
  eval(asrc.slice(asrc.indexOf('function loadPanel()'), asrc.indexOf('loadPanel();')).replace(/__dirname/g, JSON.stringify(TD)).replace('function loadPanel()', 'global.loadPanel = function ()')); global.loadPanel(); }
const LB = require(path.join(TD, '_load_build.js')), DS = require(path.join(TD, '_cage_design.js'));
const PL = JSON.parse(fs.readFileSync(path.join(FD, 'builds/lists/plane_lists.json'), 'utf8')).planes;
const keys = process.argv[4] ? process.argv[4].split(',') : [...PL.filter(p => p.file && !p.deleted && !p.shape && !p.stock && !p.gen).map(p => String(p.n)), ...DS.ARCHETYPES.map(a => a.key)];
const res = {}; let tot = 0;
console.log('core ' + process.argv[2] + ' PHYSICS_V ' + C.PHYSICS_V + ' GEN_CERT_V ' + C.GEN_CERT_V + ', ' + keys.length + ' builds');
for (const key of keys) {
  try {
    const p = PL.find(q => String(q.n) === key); let def, name;
    if (p) { def = C.buildGen(C.genMigrateSpec(LB.gameSpecFull(JSON.parse(fs.readFileSync(path.join(FD, p.file), 'utf8'))).spec)); name = p.name || p.file; }
    else { const a = DS.ARCHETYPES.find(x => x.key === key), s0 = DS.designBake(a.sel, a.over); def = C.buildGen(C.genMigrateSpec(LB.gameSpecFull({ v: s0.v, birth: 1, spec: s0 }).spec)); name = 'archetype ' + key; }
    const hydro = !!(def.parts && def.parts.floats);
    const t0 = Date.now(), c = C.genCertify(def, { world: hydro ? C.makeWorld() : null }), s = (Date.now() - t0) / 1e3;
    const u = c.unsolved || [], held = c.held ? Array.from(c.held).filter(Boolean).length : 0;
    let imp = 0, Fmax = 0; for (let i = 0; i < c.Ft.length; i++) { if (c.Ft[i] > 1e6 || c.Fc[i] > 1e6) imp++; Fmax = Math.max(Fmax, c.Ft[i], c.Fc[i]); }
    res[key] = { name, members: c.Ft.length, unsolved: u, held, imp, Fmax, s };
    tot += s;
    console.log(key + ' (' + name + '): unsolved ' + u.length + (u.length ? ' (' + u.join(',') + ')' : '') + ', held ' + held + ', over 1e6 N ' + imp + '/' + c.Ft.length + ', largest ' + (Fmax / 1e3).toFixed(0) + ' kN, ' + s.toFixed(1) + ' s');
  } catch (e) { res[key] = { err: String(e.message).slice(0, 200) }; console.log(key + ': ERROR ' + e.message); }
}
console.log('TOTAL ' + Object.keys(res).length + ' builds, cert time ' + tot.toFixed(0) + ' s');
fs.writeFileSync(process.argv[3], JSON.stringify(res, null, 1));
