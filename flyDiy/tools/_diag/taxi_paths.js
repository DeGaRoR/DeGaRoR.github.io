'use strict';
// THE CERTIFICATE'S ROUGH TAXI, ONE PATH OR SEVERAL (diagnostic, never to land; flydiy-notes/plans/CERT-TAXI-PROPOSAL.md).
// node tools/_diag/taxi_paths.js <core of today> <core with the twist fix> <jobs> <all | key,key,...>
// Per wheeled aeroplane: the certificate today, with the twist fix (a), and with (a) and the highest load of N paths, N = 2, 4,
// 8, 16; then 16 OTHER paths over the same field against each: is any member loaded past what it carries without a set (the
// stamped yield / crush)? The worst of them is then flown for real (damage on, certified). Nothing about crashes in here.
const cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), T = path.join(__dirname, '..');
const NS = [1, 2, 4, 8, 16], fr = x => x - Math.floor(x), shift = j => j ? [97 * fr(j * 0.7548776662), 89 * fr(j * 0.5698402910)] : [0, 0];
function patched(file) {   // the taxi's own function reachable, its ground movable, its answer replaceable
  let s = fs.readFileSync(file, 'utf8'); const rp = (a, b) => { if (s.split(a).length !== 2) throw new Error('anchor x' + (s.split(a).length - 1) + ': ' + a); s = s.replace(a, () => b); };
  rp('function genCertTaxi(def) {', 'globalThis.__taxi = d => genCertTaxi(d); globalThis.__rough = () => GEN_CERT.rough; globalThis.__math = () => CORE_MATH;\nfunction genCertTaxi(def) {\n  if (globalThis.__taxiOut) return globalThis.__taxiOut;');
  rp('terrainH: (x, z) => R.A * CORE_MATH.sin(k1 * x + 0.7)', 'terrainH: (x, z) => (x += globalThis.__ox || 0, z += globalThis.__oz || 0, 0) + R.A * CORE_MATH.sin(k1 * x + 0.7)');
  const o = path.join(os.tmpdir(), 'taxi_core_' + process.pid + '_' + path.basename(file)); fs.writeFileSync(o, s); return o; }
function one(key, coreToday, coreFix) {
  const LB = require(path.join(T, '_load_build.js')), { D } = require(path.join(T, '_bake_joined.js')).loadPanel(); let spec;
  if (key.startsWith('own:')) spec = LB.loadValidated(key.slice(4)).spec;
  else { const A = D.ARCHETYPES.find(x => x.key === key), s0 = D.designBake(Object.assign({}, A.sel), { cage: Object.assign({}, A.over && A.over.cage), spec: Object.assign({}, A.over && A.over.spec) }); spec = LB.gameSpecFull({ v: s0.v, birth: 1, spec: s0 }).spec; }
  const load = f => { const p = patched(f); const C = require(p); fs.unlinkSync(p); return C; }, copy = () => JSON.parse(JSON.stringify(spec)), now = () => Date.now();
  const caps = (C, d, cert) => { const s = C.makeSim(Object.assign({}, d, { cert, params: Object.assign({}, d.params, { damage: true }) }), null), q = s.damageCaps(); if (!s.cert()) throw new Error('the certificate was not stamped'); return { FY: Float64Array.from(q.FY), FC: Float64Array.from(q.FC), fu: Float64Array.from(s.beams, b => b.fu), tens: s.beams.map(b => !!b.tens) }; };
  const C0 = load(coreToday), d0 = C0.buildGen(copy()); globalThis.__taxiOut = null; globalThis.__ox = globalThis.__oz = 0;
  if (d0.parts && d0.parts.floats) { console.log(`ROW ${key} | on floats: no rough taxi`); return; }
  const K0 = C0.genCertify(d0, {}); if (!K0.cases.taxiRough) { console.log(`ROW ${key} | no rough taxi in its certificate`); return; } const q0 = caps(C0, d0, K0);
  const C = load(coreFix), d = C.buildGen(copy()), nb = d.beams.length; if (nb !== d0.beams.length) throw new Error('not the same members');
  const K1 = C.genCertify(d, {}), P = [K1.cases.taxiRough], tT = now(); for (let j = 1; j < 32; j++) { [globalThis.__ox, globalThis.__oz] = shift(j); P.push(globalThis.__taxi(d)); } const msTaxi = (now() - tT) / 31; globalThis.__ox = globalThis.__oz = 0;
  const top = N => { const t = new Float64Array(nb), c = new Float64Array(nb); for (let j = 0; j < N; j++) for (let i = 0; i < nb; i++) { t[i] = Math.max(t[i], P[j].t[i]); c[i] = Math.max(c[i], P[j].c[i]); } return { t, c }; };
  const K = { 1: K1 }, Q = { 1: caps(C, d, K1) }; for (const N of NS.slice(1)) { globalThis.__taxiOut = top(N); K[N] = C.genCertify(d, {}); globalThis.__taxiOut = null; Q[N] = caps(C, d, K[N]); }
  const nm = i => { const b = d.beams[i]; return `${d.nodes[b.a].tag}${b.a}-${d.nodes[b.b].tag}${b.b}[${b.cls}]`; };
  const diff = (a, b) => { const L = []; for (let i = 0; i < nb; i++) { const u = a.fu[i] > 0 && isFinite(a.fu[i]) ? b.fu[i] / a.fu[i] : 1, c = !a.tens[i] && a.FC[i] > 0 && isFinite(a.FC[i]) ? b.FC[i] / a.FC[i] : 1, r = Math.abs(Math.log(u)) > Math.abs(Math.log(c)) ? u : c; if (Math.abs(r - 1) > 0.01) L.push([i, r, r === c ? 'crush' : 'pull']); } L.sort((x, y) => Math.abs(Math.log(y[1])) - Math.abs(Math.log(x[1])));
    return `${L.length} of ${nb} by over 1 %, ${L.filter(x => Math.abs(x[1] - 1) > 0.05).length} by over 5 % (up ${L.filter(x => x[1] > 1.01).length}, down ${L.filter(x => x[1] < 0.99).length}): ${L.slice(0, 10).map(x => `${nm(x[0])} ${x[2]} x${x[1].toFixed(2)}`).join(', ')}`; };
  // flown for real: the taxi's own control law (66_gen_cert genCertTaxi), certified, damage on
  const fly = (cert, j) => { const R = globalThis.__rough(), M = globalThis.__math(), [ox, oz] = shift(j), k1 = 2 * Math.PI / R.lam, k2 = 2 * Math.PI / (0.43 * R.lam);
    const W = { terrainH: (x, z) => (x += ox, z += oz, R.A * M.sin(k1 * x + 0.7) * M.cos(0.8 * k1 * z) + 0.5 * R.A * M.sin(k2 * (0.6 * x + 0.8 * z))), waterH: () => -1e9, trees: [], treesNear: (x, z, q) => { q.length = 0; return q; } };
    const s = C.makeSim(Object.assign({}, d, { cert, params: Object.assign({}, d.params, { damage: true }) }), W); s.reset(0); for (let f = 0; f < 120; f++) s.step(1 / 60);
    const x0 = s.axes()[0], hl = Math.hypot(x0[0], x0[2]) || 1, fx = -x0[0] / hl, fz = -x0[2] / hl, h0 = Math.atan2(fz, fx); for (let i = 0; i < s.n; i++) { s.v[i * 3] = R.V * fx; s.v[i * 3 + 2] = R.V * fz; } let I = 0;
    for (let f = 0; f < R.secs * 60; f++) { const v = s.cgVel(), e = R.V - (v[0] * fx + v[2] * fz); I = Math.max(-2, Math.min(2, I + e / 60)); s.ctl.thr = Math.max(0, Math.min(1, 0.25 + 0.15 * e + 0.1 * I)); const xA = s.axes()[0]; let dh = Math.atan2(-xA[2], -xA[0]) - h0; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI; s.ctl.dr = Math.max(-1, Math.min(1, 3 * dh)); s.step(1 / 60); }
    const D = s.damage(); return `${D.yields || 0} bent, ${D.breaks || 0} broken`; };
  console.log(`ROW ${key} | ${nb} members, ${(d.clusters || []).length} shells | certificate ${(K1.ms.total / 1000).toFixed(1)} s, its taxi ${(K1.ms.cases.taxiRough / 1000).toFixed(1)} s; one more path ${(msTaxi / 1000).toFixed(1)} s; frames ${K1.ms.frames}`);
  // standing on flat ground for 5 s, certified, the engine at idle: a card that breaks or strikes its propeller just standing is marked
  { const s = C.makeSim(Object.assign({}, d, { cert: K1, params: Object.assign({}, d.params, { damage: true }) }), { terrainH: () => 0, waterH: () => -1e9, trees: [], treesNear: (x, z, q) => { q.length = 0; return q; } }); s.reset(0); for (let f = 0; f < 300; f++) s.step(1 / 60); const D = s.damage(), bad = D.breaks || D.yields || D.propAt || D.noseAt;
    console.log(`   at rest: ${D.yields || 0} bent, ${D.breaks || 0} broken, propeller ${D.propAt || D.noseAt ? 'STRUCK ' + JSON.stringify(D.propAt || D.noseAt) : 'clear'}${bad ? ' *** MARKED: not sound at rest' : ''}`); }
  console.log(`   today -> (a): ${diff(q0, Q[1])}`);
  for (const N of NS) { let w = 0, wi = -1, wj = -1, wk = '', paths = 0; const mem = new Set(); for (let j = 16; j < 32; j++) { let any = false; for (let i = 0; i < nb; i++) { const a = P[j].t[i] / Q[N].FY[i], b = Q[N].tens[i] ? 0 : P[j].c[i] / Q[N].FC[i], r = Math.max(a || 0, b || 0); if (r > 1) { any = true; mem.add(i); } if (r > w) { w = r; wi = i; wj = j; wk = b > a ? 'crush' : 'pull'; } } if (any) paths++; }
    console.log(`   N=${N}: 16 other paths, worst ${w.toFixed(3)} of the no-set load (${wi >= 0 ? nm(wi) + ' ' + wk : '-'}, path ${wj}); ${paths} paths and ${mem.size} members over 1; flown on it: ${wj < 0 ? '-' : fly(K[N], wj)}`); if (N > 1) console.log(`      (a) -> (a)+(b): ${diff(Q[1], Q[N])}`); }
}
if (process.argv[2] === '--one') { try { one(process.argv[3], process.argv[4], process.argv[5]); } catch (e) { console.log(`ROW ${process.argv[3]} | ERROR ${e.stack.split('\n').slice(0, 4).join(' / ')}`); process.exit(1); } }
else { const [, , a, b, J, which] = process.argv; if (!which) { console.log('usage: taxi_paths.js <core today> <core fix> <jobs> <all | keys>'); process.exit(2); }
  const { D } = require(path.join(T, '_bake_joined.js')).loadPanel(), V = Object.keys(require(path.join(T, '_load_build.js')).VALIDATED).map(k => 'own:' + k), all = V.concat(D.ARCHETYPES.map(x => x.key)), q = which === 'all' ? all : which.split(',').flatMap(k => { const m = /^part(\d)of(\d)$/.exec(k); return m ? all.filter((_, i) => i % m[2] === m[1] - 1) : [k]; }), n = q.length; let done = 0, bad = 0;
  const next = () => { const k = q.shift(); if (!k) return; const t = Date.now(), c = cp.spawn(process.execPath, [__filename, '--one', k, path.resolve(a), path.resolve(b)], { stdio: ['ignore', 'pipe', 'pipe'] }); let o = '', e = ''; c.stdout.on('data', x => o += x); c.stderr.on('data', x => e += x);
    c.on('close', r => { const rows = o.split('\n'), i = rows.findIndex(l => l.startsWith('ROW ')); console.log(i < 0 ? `ROW ${k} | NO ANSWER (exit ${r}) ${e.slice(-600)}` : rows.slice(i).join('\n').trimEnd()); if (r) bad++; console.log(`   (${++done} of ${n}, ${((Date.now() - t) / 1000).toFixed(0)} s)`); next(); if (done === n) { console.log(`TAXI PATHS DONE: ${n} aeroplanes, ${bad} failed`); process.exitCode = bad ? 1 : 0; } }); };
  for (let i = 0; i < +J; i++) next(); }
