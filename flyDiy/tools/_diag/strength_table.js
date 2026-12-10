'use strict';
// THE STRENGTH PACKAGE, ONE ROW PER AEROPLANE (diagnostic, never to land; flydiy-notes/plans/CERT-TAXI-PROPOSAL.md section 6).
// node tools/_diag/strength_table.js <core> <core with the twist fix> <jobs> <all | key,key | partKofN>
// Keys: own:<the validated build>, a card's key, file:player/<x>.json or file:candidates/<x>.json (the planes a player gets ready made).
// Columns: today | the twist fix alone | undrawn alone | both. (The taxi paths and the glass roles join when they are decided.)
// Each: the garage's instant check (genLoadStatic), the certified wing to destruction (genFicheDestroy: the first break, the part
// off), the first member with its role and material, and the members whose strength moves by more than 1 % from today.
const cp = require('child_process'), path = require('path'), T = path.join(__dirname, '..');
function one(key, f0, f1) {
  const LB = require(path.join(T, '_load_build.js')), { D } = require(path.join(T, '_bake_joined.js')).loadPanel(); let spec;
  if (key.startsWith('own:')) spec = LB.loadValidated(key.slice(4)).spec; else if (key.startsWith('file:')) spec = LB.loadBuild('builds/' + key.slice(5)).spec;
  else { const A = D.ARCHETYPES.find(x => x.key === key), s0 = D.designBake(Object.assign({}, A.sel), { cage: Object.assign({}, A.over && A.over.cage), spec: Object.assign({}, A.over && A.over.spec) }); spec = LB.gameSpecFull({ v: s0.v, birth: 1, spec: s0 }).spec; }
  const cores = [require(path.resolve(f0)), require(path.resolve(f1))]; if (!cores[0].GEN_STRENGTH || !cores[1].GEN_STRENGTH) throw new Error('a core without GEN_STRENGTH');
  const certs = [], defs = cores.map(C => C.buildGen(JSON.parse(JSON.stringify(spec)))), nb = defs[0].beams.length; if (defs[1].beams.length !== nb) throw new Error('not the same members');
  cores.forEach((C, i) => { const d = defs[i]; C.GEN_STRENGTH.undrawn = false; certs.push(C.genCertify(d, { world: d.parts && d.parts.floats ? C.makeWorld() : null })); });
  const role = (d, i) => { if (!(i >= 0)) return '-'; const b = d.beams[i], p = d.nodes[b.a].p, q = d.nodes[b.b].p, v = [0, 1, 2].map(k => Math.abs(p[k] - q[k])), span = v[2] > 3 * Math.max(v[0], v[1]);
    return `#${i} ${b.cls} ${b.seam ? b.seam : span ? 'chord' : 'brace'} ${b.mat} ${d.nodes[b.a].tag}-${d.nodes[b.b].tag} ${Math.hypot(...v).toFixed(2)} m`; };
  const n2 = x => x == null ? '-' : (+x).toFixed(2); let base = null;
  console.log(`ROW ${key} | ${nb} members | fuselage ${spec.fuselage && spec.fuselage.material}, wing ${cores[0].genSurfKey(spec, 'wing', 0)}`);
  for (const [name, ci, u] of [['today', 0, false], ['twist', 1, false], ['undrawn', 0, true], ['both', 1, true]]) {
    const C = cores[ci], d = defs[ci], cert = certs[ci]; C.GEN_STRENGTH.undrawn = u;
    const on = Object.assign({}, d, { cert, params: Object.assign({}, d.params, { damage: true }) }), s = C.makeSim(on, null); if (!s.cert()) throw new Error('the certificate was not stamped');
    const q = s.damageCaps(), L = { t: s.beams.map(b => b.fu), y: Array.from(q.FY), c: Array.from(q.FC) }; if (!base) base = L;
    let up = 0, down = 0, hi = 1, lo = 1; for (let i = 0; i < nb; i++) { let a = 1, z = 1; for (const k of ['t', 'y', 'c']) { if (k === 'c' && d.beams[i].tens) continue; const o = base[k][i], w = L[k][i]; if (!(o > 0) || !isFinite(o)) continue; a = Math.max(a, w / o); z = Math.min(z, w / o); } if (a > 1.01) up++; if (z < 0.99) down++; hi = Math.max(hi, a); lo = Math.min(lo, z); }
    const st = C.genLoadStatic(Object.assign({}, d, { params: Object.assign({}, d.params, { damage: true }) }), { material: (spec.fuselage && spec.fuselage.material) || undefined, wingMaterial: C.genSurfKey(spec, 'wing', 0) }), F = C.genFicheDestroy(d, { cert }), fb = st.breakFirst;
    console.log(`   ${name.padEnd(8)}| garage: ${st.ok === false ? 'no rig (' + st.why + ')' : st.verdict + (fb ? ` at ${n2(fb.at)} g, ${fb.how}, ${role(d, fb.bi)}` : '')}${st.ultYield == null ? '' : `, ${Math.round(st.ultYield)} % of yield at 5.7 g`}` +
      ` | to destruction: ${F.ok === false ? '-' : `first break ${n2(F.breakAt)} g (${F.firstBreak ? F.firstBreak.how + ', ' + role(d, F.firstBreak.beam) : 'none'}), part off ${n2(F.brokeAt)} g`}` +
      ` | over 1 %: ${up} up, ${down} down (${lo.toFixed(3)}-${hi.toFixed(3)})`);
  }
}
if (process.argv[2] === '--one') { try { one(process.argv[3], process.argv[4], process.argv[5]); } catch (e) { console.log(`ROW ${process.argv[3]} | ERROR ${e.stack.split('\n').slice(0, 4).join(' / ')}`); process.exit(1); } }
else {
  const [, , a, b, J, which] = process.argv; if (!which) { console.log('usage: strength_table.js <core> <core twist> <jobs> <all | keys | partKofN>'); process.exit(2); }
  const { D } = require(path.join(T, '_bake_joined.js')).loadPanel(), all = Object.keys(require(path.join(T, '_load_build.js')).VALIDATED).map(k => 'own:' + k).concat(D.ARCHETYPES.map(x => x.key)).concat(['player', 'candidates'].flatMap(d => require('fs').readdirSync(path.join(T, '..', 'builds', d)).filter(x => /.json$/.test(x) && !/^(index|buggy|roadster)/.test(x)).map(x => 'file:' + d + '/' + x))), m = /^part(\d+)of(\d+)$/.exec(which);
  const q = which === 'all' ? all.slice() : m ? all.filter((k, i) => i % +m[2] === +m[1] - 1) : which.split(','), N = q.length; let done = 0, bad = 0;
  const next = () => { const k = q.shift(); if (!k) return; const t = Date.now(), c = cp.spawn(process.execPath, ['--max-old-space-size=4096', __filename, '--one', k, path.resolve(a), path.resolve(b)], { stdio: ['ignore', 'pipe', 'pipe'] }); let o = '', e = '';
    c.stdout.on('data', x => { o += x; }); c.stderr.on('data', x => { e += x; });
    c.on('close', r => { const L = o.split('\n'), i = L.findIndex(l => l.startsWith('ROW ')); console.log(i < 0 ? `ROW ${k} | NO ANSWER (exit ${r}) ${e.slice(-600)}` : L.slice(i).join('\n').trimEnd()); if (r) bad++;
      console.log(`   (${((Date.now() - t) / 1000).toFixed(0)} s)`); if (++done === N) { console.log(`STRENGTH TABLE DONE: ${N} aeroplanes, ${bad} without an answer`); process.exit(bad ? 1 : 0); } next(); }); };
  for (let i = 0; i < +J; i++) next();
}
