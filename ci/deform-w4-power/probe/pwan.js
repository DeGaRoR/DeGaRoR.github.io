// deform-w4-power analysis: reads the PW lines of one or more logs (label=path) and prints, per ref, over the frames ending in
// (12, 15] s: each source's mean power (sum of its J / 3 s), the sum (the forces' work), #12's KE at 12/13/14/15 s, dKE/dt, the gap
// and its parts; the friction at TPB#28 / HR#80 by branch; the tail swing's frequency (DFT peak of v_y and zero crossings)
const fs = require('fs'); const runs = process.argv.slice(2).map(a => { const [lab, f] = a.split('='); return { lab, L: fs.readFileSync(f, 'utf8').split('\n').filter(l => l.startsWith('PW ')).map(l => JSON.parse(l.slice(3))) }; });
const T0 = 12, T1 = 15, EPS = 1e-6, fmt = (x, d = 3) => x == null || !isFinite(x) ? '-' : x.toFixed(d);
const SRC = [['gravity', 'gravity'], ['aero', 'aero (aeroPass)'], ['members', 'members total (the beam pass, snapshot)'], ['memK', '  members k part'], ['memC', '  members c part'],
  ['oleo+tele', 'oleo + tele passes'], ['floor', 'floor pass'], ['tie', 'tie pass'], ['support', 'support pass'], ['ground loop', 'ground loop total (snapshot)'], ['FRIC', '  of it friction (stick/slide/kinetic)'], ['NORM', '  of it the rest (the normal spring + damper, other ground terms)'],
  ['nose+lump', 'nose + lump passes'], ['trunk', 'trunk pass (+ debris vs trunks)'], ['obstacles', 'obstacles']];
const R = runs.map(({ lab, L }) => { const W = L.filter(x => x.t > T0 + EPS && x.t <= T1 + EPS), sum = k => W.reduce((p, x) => p + (x.acc[k] || 0), 0);
  const o = { lab, n: W.length, mn: [...new Set(W.map(x => x.mn))], q: [...new Set(W.map(x => x.q))], nflat: W.reduce((p, x) => p + x.nflat, 0), nsub: W.reduce((p, x) => p + x.nsub, 0) };
  const fr = W.reduce((p, x) => p + x.acc.fric[0] + x.acc.fric[1] + x.acc.fric[2], 0);
  for (const [k] of SRC) o[k] = (k === 'FRIC' ? fr : k === 'NORM' ? sum('ground loop') - fr : sum(k)) / (T1 - T0);
  o.work = sum('work') / (T1 - T0); o.snapSum = ['gravity', 'aero', 'members', 'oleo+tele', 'floor', 'tie', 'support', 'ground loop', 'nose+lump', 'trunk', 'obstacles'].reduce((p, k) => p + o[k], 0);
  const keAt = t => { const x = L.find(y => Math.abs(y.t - t) < 0.5 / 60); return x ? x.ke : null; };
  o.ke = [12, 13, 14, 15].map(keAt); o.dke = (o.ke[3] - o.ke[0]) / (T1 - T0);
  for (const k of ['dKEpass', 'dKEint', 'dKEcl', 'dKEbetween']) o[k] = sum(k) / (T1 - T0);
  o.intGap = o.dKEint - o.work;   // what integrate (and its stops) did to KE beyond the forces' F . v0 dt
  const nd = id => { const a = [0, 0, 0, 0, 0, 0]; for (const x of W) { const v = x[id]; if (v) for (let j = 0; j < 6; j++) a[j] += v[j]; } return a; };
  o.n28 = nd('n28'); o.n80 = nd('n80'); o.fricBr = [0, 1, 2].map(j => W.reduce((p, x) => p + x.acc.fric[j], 0) / (T1 - T0)); o.fricN = [0, 1, 2].map(j => W.reduce((p, x) => p + x.acc.fricN[j], 0));
  // the swing: v_y of each tail node, 60 Hz samples over the window; DFT peak (0.2-30 Hz) and zero crossings of v_y - mean
  o.sw = W[0] ? W[0].tail.map((t0, j) => { const y = W.map(x => x.tail[j].v[1]), N = y.length, mu = y.reduce((p, q) => p + q, 0) / N, z = y.map(q => q - mu);
    let best = 0, bf = 0; for (let fq = 0.2; fq <= 30; fq += 0.05) { let re = 0, im = 0; for (let i = 0; i < N; i++) { const a = 2 * Math.PI * fq * i / 60; re += z[i] * Math.cos(a); im -= z[i] * Math.sin(a); } const A = Math.hypot(re, im) * 2 / N; if (A > best) { best = A; bf = fq; } }
    let zc = 0; for (let i = 1; i < N; i++) if (Math.sign(z[i]) !== Math.sign(z[i - 1])) zc++;
    const sp = W.map(x => Math.hypot(...x.tail[j].v)); return { id: t0.id, inMask: W.every(x => x.tail[j].in), peakHz: bf, amp: best, zcHz: zc / 2 / (T1 - T0), spMean: sp.reduce((p, q) => p + q, 0) / N }; }) : [];
  return o; });
const col = (f, d) => R.map(o => fmt(f(o), d).padStart(14)).join('');
console.log(`deform-w4-power: piece #12 (the nodes of D.pc === D.pc[12]), metal trunk-2.5, frames ending in (${T0}, ${T1}] s; v = the node's velocity at the substep's start`);
console.log('source (mean W over 12-15 s)'.padEnd(70) + R.map(o => o.lab.padStart(14)).join(''));
for (const [k, nm] of SRC) console.log(nm.padEnd(70) + col(o => o[k]));
console.log('sum of the sources (the forces\' work, F . v0 summed)'.padEnd(70) + col(o => o.work));
console.log('  (check: the snapshots\' sum, same thing)'.padEnd(70) + col(o => o.snapSum));
console.log('KE of #12 at 12 / 13 / 14 / 15 s (J)'.padEnd(70) + R.map(o => o.ke.map(x => fmt(x, 3)).join(' / ').padStart(36)).join('  '));
console.log('dKE/dt = (KE15 - KE12) / 3 s (W)'.padEnd(70) + col(o => o.dke));
console.log('gap = dKE/dt - the sum (W)'.padEnd(70) + col(o => o.dke - o.work));
console.log('  KE change in integrate and its stops (W)'.padEnd(70) + col(o => o.dKEint));
console.log('    of it beyond the forces\' F . v0 dt (integrate\'s own: damping of deformation, step order) (W)'.padEnd(70) + col(o => o.intGap));
console.log('  KE change in the clusters\' shapeMatch / twistHold (W)'.padEnd(70) + col(o => o.dKEcl));
console.log('  KE change by a pass writing v directly, before integrate (W)'.padEnd(70) + col(o => o.dKEpass));
console.log('  KE change between substeps (outside substep(): step()\'s own work) (W)'.padEnd(70) + col(o => o.dKEbetween));
console.log('  (check: the four parts\' sum vs dKE/dt)'.padEnd(70) + col(o => o.dKEint + o.dKEcl + o.dKEpass + o.dKEbetween));
console.log('frames / substeps / substeps on the flat beam pass (no k/c split there)'.padEnd(70) + R.map(o => `${o.n}/${o.nsub}/${o.nflat}`.padStart(14)).join(''));
console.log('piece id(s) / its node count(s) over the window'.padEnd(70) + R.map(o => `${o.q.join(',')}/${o.mn.join(',')}`.padStart(14)).join(''));
console.log('\nfriction by branch over #12 (mean W; substeps): stuck (stick law, Fm <= 0.8 Fn) / sliding (stick law, Fm > 0.8 Fn) / kinetic (master\'s law)');
for (const o of R) console.log(`  ${o.lab}: ${o.fricBr.map((w, j) => `${fmt(w)} W (${o.fricN[j]})`).join(' / ')}`);
for (const [id, nm] of [['n28', 'TPB#28'], ['n80', 'HR#80']]) { console.log(`friction at ${nm}: mean W over 3 s [substeps]; W per substep in that state`);
  for (const o of R) { const a = o[id]; const ps = 60 * o.nsub / o.n, st = j => a[j + 3] ? fmt(a[j] / a[j + 3] * ps, 4) : '-';   // substeps per second; J per substep in that state x that = the mean power while in it
    console.log(`  ${o.lab}: stuck ${fmt(a[0] / 3)} W [${a[3]}] (${st(0)} W while stuck) / sliding ${fmt(a[1] / 3)} W [${a[4]}] (${st(1)} W while sliding) / kinetic ${fmt(a[2] / 3)} W [${a[5]}] (${st(2)} W while kinetic)`); } }
console.log('\nthe tail swing: v_y over the window, DFT peak (0.2-30 Hz, 0.05 Hz steps) / zero crossings of v_y - mean / speed mean / in #12 throughout');
for (const o of R) for (const s of o.sw) console.log(`  ${o.lab} ${s.id.padEnd(8)} peak ${fmt(s.peakHz, 2)} Hz (amp ${fmt(s.amp, 4)} m/s), crossings ${fmt(s.zcHz, 2)} Hz, speed mean ${fmt(s.spMean, 4)} m/s, in #12 ${s.inMask}`);
