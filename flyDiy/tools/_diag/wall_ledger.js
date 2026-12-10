// WS-189, a DIAGNOSIS: every joule of the wall hit (REDS 10 Dec: the sum must close). The work of EVERY force on the nodes, a substep at a time, the integrator's damper and the shells'
// projection apart; the members' stretch by what changed it (the motion, a set / a break, the projection). A slack wire holds nothing (the solver's own rule, b.tens)
//   node wall_ledger.js <flyDiy dir> [together]    together = the test: the used-up nose and the core behind it unload on ONE line (today the crush force stays whole on the way out)
//   node wall_ledger.js <flyDiy dir> anchors       only says whether the hooks fit src/core/30_solver.js (no flight)
const fs = require('fs'), path = require('path'), R = path.resolve(process.argv[2]), mode = process.argv[3] || '', src = path.join(R, mode === 'anchors' ? 'src/core/30_solver.js' : 'tools/flight_core.js'), tmp = path.join(R, 'tools/_diag_ledger_' + process.pid + '.js');
let s = fs.readFileSync(src, 'utf8'); const A0 = '  function substep(dt) {', i0 = s.indexOf(A0), i1 = s.indexOf('  // THE ACTUAL WING (G610)', i0); if (i0 < 0 || i1 < 0) throw new Error('no substep'); let q = s.slice(i0, i1);
const rep = (a, b) => { const n = q.split(a).length - 1; if (n !== 1) throw new Error(n + ' x ' + a); q = q.replace(a, () => b); }, M_ = k => `if (LG) LG.mark('${k}'); `;
rep(A0, A0 + ' const LG = globalThis.__LG || null; if (LG) LG.begin(p, v, f, m, n, beams, dt);');
rep('    aeroPass(false);', '    ' + M_('weight') + '\n    aeroPass(false);');
rep('    for (let bi = 0; bi < nb; bi++) {', '    ' + M_('air + engine') + '\n    for (let bi = 0; bi < nb; bi++) {');
rep('      if (armed) { const Fs = b.k * (L - b.L0);', '      const e0_ = LG ? LG.e(b, L) : 0;\n      if (armed) { const Fs = b.k * (L - b.L0);');
const FB = 'const Fb = (b.tens && L <= b.L0) ? 0 : b.k * (L - b.L0) + b.c * vrel;'; rep(FB, FB + ' if (LG) LG.beam(bi, b, a3, b3, dx, dy, dz, L, vrel, e0_);');
rep('    if (OLEO !== null) oleoPass(dt);', '    ' + M_('members') + '\n    if (OLEO !== null) oleoPass(dt);');
rep('    if (postLive) {', '    ' + M_('oleo legs') + '\n    if (postLive) {');
rep('    const gH = world ? world.terrainH : null;', '    ' + M_('kinks, ties, supports') + '\n    const gH = world ? world.terrainH : null;');
rep('    const wIn = DMG_ON', '    ' + M_('ground') + '\n    const wIn = DMG_ON');
rep('    if (noseArm) nosePass(dt);', '    ' + M_('water, trees') + '\n    if (noseArm) nosePass(dt); ' + M_('nose') + '\n');
rep('    if (_prN) trunkPass(dt);', '    ' + M_('engine lump') + '\n    if (_prN) trunkPass(dt);');
rep('    out.obst = 0;', '    ' + M_('trunks') + '\n    out.obst = 0;');
rep('    integrate(dt);', '    ' + M_('wall on the nodes') + 'if (LG) LG.pre();\n    integrate(dt); if (LG) LG.post();');
rep('    let cy = 0;', '    if (LG) LG.end();\n    let cy = 0;');
s = s.slice(0, i0) + q + s.slice(i1);
const one = (a, b, must) => { const n = s.split(a).length - 1; if (n !== 1) { if (must) throw new Error(n + ' x ' + a); return; } s = s.replace(a, () => b); };
one("        F = genNoseF(N, c1, keep);\n", "        F = genNoseF(N, c1, keep); if (globalThis.__LG) globalThis.__LG.pl = F;\n", true);
one("      if (F > st.crushF) st.crushF = F;", "      if (globalThis.__LG) globalThis.__LG.nose(F, best < c0, vin, best - N.Dc, NZ.K[k]);\n      if (F > st.crushF) st.crushF = F;", true);
if (mode === 'together' || mode === 'anchors') {
  one('F += Math.max(0, NZ.K[k] * (e - ret) + NZ.C[k] * vin);', 'F = Math.max(0, F + NZ.K[k] * (e - ret) + NZ.C[k] * vin);', true);
  one('} else F = Math.max(0, genNoseF(N, c0, keep) - TK_RU * NZ.K[k] * (c0 - best));', '} else { const on_ = NZ.it[k] >= NZ.sub - 1 && NZ.it[k] > 0; if (on_) NZ.it[k] = NZ.sub; F = Math.max(0, genNoseF(N, c0, keep) - TK_RU * NZ.K[k] * (c0 - best) - (on_ ? (TK_RU - 1) * NZ.K[k] * NZ.im[k] : 0)); }', true);
}
if (mode === 'anchors') { new Function(s.slice(s.indexOf(A0), s.indexOf('  // THE ACTUAL WING (G610)')) + '; return substep'); console.log('every hook fits'); process.exit(0); }
fs.writeFileSync(tmp, s); process.on('exit', () => { try { fs.unlinkSync(tmp); } catch (e) {} });
const C = require(tmp), OB = C.OBSTACLES, W0 = C.makeWorld(0, {}), strip = W0.aerodromes.find(a => a.id === 'HOME') || W0.aerodromes[0], reg = OB.make();
const W = Object.assign({}, W0, { terrainH: () => strip.elev, treesNear: (x, z, o) => { o.length = 0; return o; }, obstacles: reg }), def = C.buildGen(), sim = C.makeSim(def, W), n = sim.n, tag = i => def.nodes[i].tag || '?';
const L = { B: {}, G: {}, sec: [], ns: 0, last: null, lastE: 0, pl: 0, nz: null, gain: {}, e: (b, l) => b.broken || !(b.k > 0) || (b.tens && l <= b.L0) ? 0 : 0.5 * b.k * (l - b.L0) ** 2,
  add(k, x) { this.B[k] = (this.B[k] || 0) + x; },
  ke() { let e = 0; for (let i = 0; i < this.n; i++) e += 0.5 * this.m[i] * (this.v[i*3] ** 2 + this.v[i*3+1] ** 2 + this.v[i*3+2] ** 2); return e; },
  es() { const p = this.p; let e = 0; for (const b of this.beams) e += this.e(b, Math.hypot(p[b.b*3] - p[b.a*3], p[b.b*3+1] - p[b.a*3+1], p[b.b*3+2] - p[b.a*3+2]) || 1e-9); return e; },
  begin(p, v, f, m, n, beams, dt) { Object.assign(this, { p, v, f, m, n, beams, dt, ns: 0, nz: null }); if (!this.fp) { this.fp = new Float64Array(3 * n); this.sp = new Float64Array(3 * n); this.v0 = new Float64Array(3 * n); }
    this.fp.fill(0); this.sp.fill(0); this.v0.set(v); this.k0 = this.ke(); this.e0 = this.es(); this.dSet = 0; if (this.last !== null) { this.add('between steps: motion', this.k0 - this.last); this.add('S between steps', this.e0 - this.lastE); } },
  mark(k) { const q = this.sec[this.ns] = this.sec[this.ns] || { d: new Float64Array(3 * this.n) }; q.k = k; for (let j = 0; j < 3 * this.n; j++) { q.d[j] = this.f[j] - this.fp[j]; this.fp[j] = this.f[j]; } this.ns++; },
  beam(bi, b, a, c, dx, dy, dz, l, vr, e0) { const d = this.e(b, l) - e0; if (d !== 0) { this.dSet += d; if (d > 0) { const t = tag(b.a) + '-' + tag(b.b); this.gain[t] = (this.gain[t] || 0) + d; } }
    const Fs = (b.tens && l <= b.L0) ? 0 : b.k * (l - b.L0), q = this.sp; q[a] += Fs * dx; q[a+1] += Fs * dy; q[a+2] += Fs * dz; q[c] -= Fs * dx; q[c+1] -= Fs * dy; q[c+2] -= Fs * dz; },
  nose(F, un, vin, e, K) { this.nz = { F, un, vin, pl: un ? 0 : Math.min(this.pl, F) }; this.maxE = Math.max(this.maxE || -9, e); this.K = K; this.plF = Math.max(this.plF || 0, this.nz.pl); },
  w(d) { let x = 0; for (let j = 0; j < 3 * this.n; j++) if (d[j] !== 0) x += d[j] * (this.v0[j] + 0.5 * this.f[j] * this.dt / this.m[(j / 3) | 0]); return x * this.dt; },   // exact for v* = v + f dt / m
  pre() { let sum = 0; for (let k = 0; k < this.ns; k++) { const q = this.sec[k], w = this.w(q.d); sum += w;
      if (q.k === 'members') { const a = this.w(this.sp); this.ws = a; this.add('members: springs', a); this.add('members: dampers', w - a); }
      else if (q.k === 'nose') { if (w !== 0) { const z = this.nz || { F: 1, pl: 0, un: false }, io = w < 0 ? 'in' : 'OUT'; if (z.un) this.add('nose unloading, ' + io, w); else { this.add('nose crush force, ' + io, w * z.pl / z.F); this.add('engine on the wall, ' + io, w * (1 - z.pl / z.F)); } } }
      else if (q.k === 'ground') { this.add('ground, ' + (w < 0 ? 'in' : 'OUT'), w); for (let i = 0; i < this.n; i++) { const i3 = i * 3; if (q.d[i3] || q.d[i3+1] || q.d[i3+2]) { let x = 0; for (let j = i3; j < i3 + 3; j++) x += q.d[j] * (this.v0[j] + 0.5 * this.f[j] * this.dt / this.m[i]); this.G[tag(i)] = (this.G[tag(i)] || 0) + x * this.dt; } } }
      else if (q.k === 'wall on the nodes') this.add('wall on the nodes, ' + (w < 0 ? 'in' : 'OUT'), w); else this.add(q.k, w); }
    this.kS = this.k0 + sum; },
  post() { this.k1 = this.ke(); this.e1 = this.es(); this.add("integrator's damper", this.k1 - this.kS); this.add('S the motion', this.e1 - this.e0 - this.dSet); this.add('S a set or a break', this.dSet); this.add('X spring work against the stretch', this.ws + (this.e1 - this.e0 - this.dSet)); },
  end() { this.last = this.ke(); this.lastE = this.es(); const d = this.last - this.k1; this.add('shells and stops: motion' + (d > 0 ? ', UP' : ', down'), d); this.add('S the shells moving nodes', this.lastE - this.e1); } };
const NS = Math.max(1, Math.round(def.params.substeps || 24)); sim.reset(0); C.placeAtAerodrome(sim, strip); for (let f = 0; f < 120; f++) sim.step(1 / 60);
const c0 = sim.cgPos().slice(), D = 70; let fx = 0, fz = 0, stood = false, M = 0; for (let i = 0; i < n; i++) M += sim.m[i]; sim.ctl.thr = 1;
const u = () => { let x = 0; for (let i = 0; i < n; i++) x += sim.m[i] * (sim.v[i*3] * fx + sim.v[i*3+2] * fz); return x / M; };
let K0 = 0, E0 = 0, U0 = 0, t = null, from = '', worst = 0, worstAt = 0, done = false, still = false, core = false; const TOT = {};
function cut(name) { const k = L.ke(), e = L.es(), un = u(), B = L.B, dK = k - K0, dE = e - E0; let wk = 0, we = 0;
  for (const x in B) { if (x[0] === 'X') continue; if (x.startsWith('S ')) we += B[x]; else wk += B[x]; TOT[x] = (TOT[x] || 0) + B[x]; }
  const outs = -(Object.entries(B).filter(([x]) => !x.startsWith('S ') && x[0] !== 'X' && x !== 'members: springs').reduce((a, [, w]) => a + w, 0));
  console.log(`\n${from} -> ${name}: speed ${U0.toFixed(2)} -> ${un.toFixed(2)} m/s; motion ${K0.toFixed(0)} -> ${k.toFixed(0)} J, members ${E0.toFixed(0)} -> ${e.toFixed(0)} J, together ${(dK + dE).toFixed(0)} J (put in by what is not a member's spring: ${(-outs).toFixed(0)})`);
  console.log(`  closes: motion to ${(dK - wk).toExponential(1)} J, stretch to ${(dE - we).toExponential(1)} J`);
  console.log('  ' + Object.entries(B).filter(([, w]) => Math.abs(w) >= 1).sort((a, b) => b[1] - a[1]).map(([x, w]) => `${x} ${w > 0 ? '+' : ''}${w.toFixed(0)}`).join(' | '));
  const g = Object.entries(L.G).filter(([, w]) => Math.abs(w) >= 5).sort((a, b) => b[1] - a[1]); if (g.length) console.log('  ground by node: ' + g.slice(0, 8).map(([x, w]) => x + ' ' + w.toFixed(0)).join(', '));
  const h = Object.entries(L.gain).filter(([, w]) => w >= 1).sort((a, b) => b[1] - a[1]); if (h.length) console.log('  MEMBERS A SET GAVE ENERGY TO: ' + h.slice(0, 8).map(([x, w]) => x + ' ' + w.toFixed(0)).join(', '));
  L.B = {}; L.G = {}; L.gain = {}; K0 = k; E0 = e; U0 = un; from = name; }
for (let f = 0; f < 14 * 60 && !done; f++) { const near = stood && (() => { let a = -1e9; for (let i = 0; i < n; i++) a = Math.max(a, (sim.p[i*3] - c0[0]) * fx + (sim.p[i*3+2] - c0[2]) * fz); return a > D - 1.5; })(); if (near && !globalThis.__LG) globalThis.__LG = L;
  for (let k = 0; k < (near || t !== null ? NS : 1) && !done; k++) { near || t !== null ? sim.step(1 / 60 / NS, 1) : sim.step(1 / 60); if (!stood || L.last === null) continue; const un = u();
    if (t === null) { if (sim.out.obst > 0) { t = 0; L.B = {}; L.G = {}; L.gain = {}; K0 = L.ke(); E0 = L.es(); U0 = un; from = 'touch'; } continue; }
    const t1 = t + 1 / 60 / NS, d = (sim.damage().drive || [])[0] || {}; if (!core && d.crushLayer === 'core') { core = true; cut('nose used up ' + (t1 * 1000).toFixed(0) + ' ms'); } if (!still && un <= 0) { still = true; cut('standing still ' + (t1 * 1000).toFixed(0) + ' ms'); }
    for (const q of [0.12, 0.14, 0.15, 0.16, 0.18, 0.2, 0.35]) if (t < q && t1 >= q) cut(q + ' s'); t = t1; if (-un > worst) { worst = -un; worstAt = t; } if (t > 0.351) done = true; }
  const c = sim.cgPos(), dx = c[0] - c0[0], dz = c[2] - c0[2], d = Math.hypot(dx, dz);
  if (!stood && d > 6) { fx = dx / d; fz = dz / d; stood = true; reg.add({ x: c0[0] + fx * (D + 4), z: c0[2] + fz * (D + 4), yaw: Math.atan2(fx, fz), y0: strip.elev, shape: OB.box(8, 30, 5, 1.0), tag: 'wall' }); sim.ctl.thr = 0.35; } }
if (t === null) { console.log('NO CONTACT'); process.exit(1); }
console.log(`\nWORST BACK ${worst.toFixed(2)} m/s at ${(worstAt * 1000).toFixed(0)} ms${mode ? ' (' + mode + ')' : ''}; the nose: crush force ${((L.plF || 0) / 1000).toFixed(1)} kN, deepest past it ${((L.maxE || 0) * 1000).toFixed(1)} mm, core spring ${((L.K || 0) / 1000).toFixed(0)} kN/m`);
console.log('touch to 0.35 s: ' + Object.entries(TOT).filter(([, w]) => Math.abs(w) >= 5).sort((a, b) => b[1] - a[1]).map(([x, w]) => `${x} ${w > 0 ? '+' : ''}${w.toFixed(0)}`).join(' | '));
