// SCRATCH, never for master (* Planes, 10 Dec). The user's Beaver file at HOME, no pilot: is the fin's break new, and what loads it: the side force on fin + rudder (N),
// the propwash there (m/s), VX-TPB's load against its limit. tools/_scratch_beaver_fin.js (from flyDiy/)
'use strict';
const fs = require('fs'), path = require('path'), T = __dirname;
// the core read with ONE reporting line added beside each tail strip's force (nothing it computes is changed)
{ const M = require('module'), js = M._extensions['.js'], A = "      if (st.kind === 'wing') { out.wingFy += Fy; out.dbgAl += al; out.dbgN++;";
  M._extensions['.js'] = function (m, f) { if (path.basename(f) !== 'flight_core.js') return js(m, f); const c = fs.readFileSync(f, 'utf8'); if (c.split(A).length !== 2) throw new Error('flight_core: anchor');
    m._compile(c.replace(A, () => "      if (globalThis.__TAIL && !probe && (st.kind === 'fin' || st.kind === 'stab')) globalThis.__TAIL(st, Fx, Fy, Fz, Math.sqrt(V2), wsh, al, Cl);\n" + A), f); }; }
const src = fs.readFileSync(path.join(__dirname, '_scratch_tdline.js'), 'utf8');
const a0 = src.indexOf("'use strict';"), a1 = src.indexOf('for (const [k, f] of PLANES) {');
let pre = src.slice(a0, a1);
const st = 'for (let i = 0; i < 120; i++) { sim.ctl.brake = 1; sim.step(1 / 60); }';
if (a0 < 0 || a1 < 0 || pre.split(st).length !== 2) throw new Error('tdline.js: anchors');
pre = pre.replace(st, () => '');
const req = require('module').createRequire(path.join(T, 'x.js'));
const { C, J, world, strip, stand, specOf } = new Function('require', '__dirname', pre + '\nreturn { C, J, world, strip, stand, specOf };')(req, T);

const r = (x, n) => (x == null || !isFinite(x) ? String(x) : (+x).toFixed(n == null ? 2 : n));
const d = C.buildGen(J.loadBuild('builds/player/beaver_2026-12-04.json').spec), def = Object.assign({}, d, { params: Object.assign({}, d.params, { damage: true }) });
const nm = i => d.nodes[i].tag || d.nodes[i].name || '#' + i, bn = n => { const b = d.beams[n]; return n + ' ' + nm(b.a) + '-' + nm(b.b); }, mats = {};
d.beams.forEach(b => { const q = (b.cls || '?') + ':' + b.mat; mats[q] = (mats[q] || 0) + 1; });
const fin = d.strips.filter(s => s.kind === 'fin'), VX = d.beams.map((b, n) => n).filter(n => { const b = d.beams[n], q = [nm(b.a), nm(b.b)]; return q.includes('VX') && q.includes('TPB'); });
console.log('members by material ' + JSON.stringify(mats) + ' | glass limit in this core ' + (C.GEN_CRASH.glass || {}).cy / 1e6 + ' MPa');
console.log('fin + rudder area ' + r(fin.reduce((s, q) => s + q.area, 0)) + ' m2 in ' + fin.length + ' strips, wash share ' + fin.map(q => r(q.wash)) + ' | prop ' + JSON.stringify(d.spec && d.spec.prop && { D: d.spec.prop.D, blades: d.spec.prop.blades }) + ' | mass ' + r(d.nodes.reduce((s, n) => s + n.m, 0), 0) + ' kg');
for (const n of VX) console.log('VX-TPB ' + bn(n) + ': ' + d.beams[n].mat + ', A ' + r(d.beams[n].A * 1e6, 1) + ' mm2, L ' + r(Math.hypot(...[0, 1, 2].map(k => d.nodes[d.beams[n].a].p[k] - d.nodes[d.beams[n].b].p[k]))) + ' m');
const h = world().aerodromes.find(q => q.id === 'HOME'), a = strip('HOME', h.hdg), u = [Math.cos(a.hdg), Math.sin(a.hdg)], s0 = -0.25 * a.len;
// [throttle, s to reach it, rudder, s to reach it]
const V = { 'both step': [0.5, 0, 1, 0], 'both over 3 s': [0.5, 3, 1, 3], 'throttle step, no rudder': [0.5, 0, 0, 0], 'rudder step, idle': [0, 0, 1, 0],
  // the propeller's swirl off (PAR.propFx, the core's own A/B): what the wash does to the fin without it; slower throttles; Pilot's steps (0.34, 0.49, 0.19 > 0.85 in 0.4 s)
  'throttle step, no rudder, NO SWIRL': [0.5, 0, 0, 0, 1], 'both step, NO SWIRL': [0.5, 0, 1, 0, 1], 'throttle over 0.5 s': [0.5, 0.5, 0, 0], 'throttle over 1 s': [0.5, 1, 0, 0], 'throttle over 3 s': [0.5, 3, 0, 0],
  'full throttle over 3 s': [1, 3, 0, 0], 'full throttle over 3 s + full rudder over 3 s': [1, 3, 1, 3], 'throttle 0.34 step': [0.34, 0, 0, 0], 'throttle 0.49 step, rudder 1.4 a second': [0.49, 0, 1, 0.7], 'full rudder other side, throttle step': [0.5, 0, -1, 0] };
for (const c in V) {
  const [T1, tT, R1, tR, noSw] = V[c]; C.PAR.propFx = noSw ? { swirl: 0 } : {}; const sim = stand(def, a, a.x + s0 * u[0], a.z + s0 * u[1], a.hdg + Math.PI - Math.PI / 180), F = sim.damageCaps(), lim = n => [F.FY[n], F.FC[n]], seam = VX.map(n => sim.beams[n].seam || '-');
  let zNow = sim.axes()[2], peak = { side: 0 }, worst = { x: 0 }, tb = null; const first = d.strips.find(s => s.kind === 'fin' || s.kind === 'stab'), rows = [];
  let cur = null; const seen = () => { if (cur && Math.abs(cur.side) > Math.abs(peak.side)) peak = Object.assign({ t: tNow }, cur); }; let tNow = 0;
  globalThis.__TAIL = (st, Fx, Fy, Fz, Vr, wsh, al, Cl) => { if (st.kind !== 'fin') return; if (st === fin[0] || !cur) { seen(); cur = { side: 0, V: 0, wash: 0, al: 0, Cl: 0 }; } const z = zNow; cur.side += Fx * z[0] + Fy * z[1] + Fz * z[2]; if (Vr > cur.V) { cur.V = Vr; cur.wash = wsh; cur.al = al * 57.3; cur.Cl = Cl; } };
  const load = n => { const b = sim.beams[n], p = sim.p, x = b.a * 3, y = b.b * 3; return b.k * (Math.hypot(p[x] - p[y], p[x + 1] - p[y + 1], p[x + 2] - p[y + 2]) - b.L0); }, share = n => { const f = load(n), L = lim(n); return f > 0 ? f / L[0] : -f / L[1]; };
  // (the limits before anything gives)
  const L0 = VX.map(lim);
  for (let i = 0; i < 480; i++) { const q = sim.ctl, t = (i - 120) / 60; tNow = t; if (i < 120) q.brake = 1; else { q.brake = 0; q.thr = T1 * (tT ? Math.min(1, t / tT) : 1); q.dr = R1 * (tR ? Math.min(1, t / tR) : 1); }
    zNow = sim.axes()[2]; sim.step(1 / 60);
    const D = sim.damage(); if (i >= 119 && tb == null) { sim.beams.forEach((b, n) => { if (b.cls !== 'tail' || b.broken) return; const x = share(n); if (isFinite(x) && x > worst.x) worst = { x, n, t }; });
      if (i < 136 || i % 30 === 0) rows.push('    ' + r(t) + ' s thr ' + r(q.thr) + ' dr ' + r(q.dr) + ' thrust ' + r(sim.out.thrustPer && sim.out.thrustPer[0], 0) + ' N | fin + rudder side ' + r(cur && cur.side, 0) + ' N, air ' + r(cur && cur.V, 1) + ' m/s, of it wash ' + r(cur && cur.wash, 1) + ', angle ' + r(cur && cur.al, 1) + ' deg, Cl ' + r(cur && cur.Cl) + ' | VX-TPB ' + VX.map(n => r(load(n), 0) + ' N = ' + r(share(n))).join(', ')); }
    if (tb == null && D.breaks) tb = t; }
  globalThis.__TAIL = null; const D = sim.damage();
  console.log('\n== ' + c + ': members ' + D.members + ', breaks ' + D.breaks + (tb != null ? ', first at ' + r(tb) + ' s ' + (D.firstBreak ? bn(D.firstBreak.beam) + ' ' + D.firstBreak.how : '') : '') + ' | highest tail load before a break ' + r(worst.x) + (worst.n != null ? ' ' + bn(worst.n) + ' at ' + r(worst.t) + ' s' : '') + ' | largest side force ' + r(peak.side, 0) + ' N at ' + r(peak.t) + ' s (air ' + r(peak.V, 1) + ' m/s)');
  console.log('   VX-TPB limits: ' + VX.map((n, k) => bn(n) + ' joint ' + seam[k] + ' tension ' + r(L0[k][0], 0) + ' compression ' + r(L0[k][1], 0) + ' N').join(' | '));
  for (const l of rows) console.log(l);
}
console.log('done');
