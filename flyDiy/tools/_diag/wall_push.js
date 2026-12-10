// where the bounce comes from (a diagnosis): the wall's push by contact, on the way in and on the way out, the stretch energy the members hold when the aeroplane stands still, the nose's work
const fs = require('fs'), path = require('path'), R = path.resolve(process.argv[2]), src = path.join(R, 'tools/flight_core.js'), tmp = path.join(R, 'tools/_diag_wall_' + process.pid + '.js');
let s = fs.readFileSync(src, 'utf8'); const put = (a, b, must) => { const n = s.split(a).length - 1; if (n !== 1) { if (must) throw new Error(n + ' x ' + a); return; } s = s.replace(a, () => a + b); };
put("f[i3] += fk*nx; f[i3+1] += fk*ny; f[i3+2] += fk*nz;", " if (globalThis.__WP) globalThis.__WP(def.nodes[i].tag || '?', fk * nx * dt, fk * nz * dt);", true);
put("cIx += fx * dt; cIy += fy * dt; cIz += fz * dt;", " if (globalThis.__WP) globalThis.__WP('NOSE', fx * dt, fz * dt);", false);
fs.writeFileSync(tmp, s); process.on('exit', () => { try { fs.unlinkSync(tmp); } catch (e) {} });
const C = require(tmp), OB = C.OBSTACLES, W0 = C.makeWorld(0, {}), strip = W0.aerodromes.find(a => a.id === 'HOME') || W0.aerodromes[0], reg = OB.make();
const W = Object.assign({}, W0, { terrainH: () => strip.elev, treesNear: (x, z, o) => { o.length = 0; return o; }, obstacles: reg }), def = C.buildGen(), sim = C.makeSim(def, W);
const NS = Math.max(1, Math.round(def.params.substeps || 24)); console.log('substeps a frame ' + NS); sim.reset(0); C.placeAtAerodrome(sim, strip); for (let f = 0; f < 120; f++) sim.step(1 / 60);
const c0 = sim.cgPos().slice(), D = 70; let fx = 0, fz = 0, stood = false, phase = 0, M = 0; for (let i = 0; i < sim.n; i++) M += sim.m[i]; sim.ctl.thr = 1;
const vel = () => { let x = 0, y = 0, z = 0; for (let i = 0; i < sim.n; i++) { x += sim.m[i] * sim.v[i*3]; y += sim.m[i] * sim.v[i*3+1]; z += sim.m[i] * sim.v[i*3+2]; } return [(x * fx + z * fz) / M, x / M, y / M, z / M]; };
const P = [{}, {}]; globalThis.__WP = (t, a, b) => { const q = P[phase]; q[t] = (q[t] || 0) - (a * fx + b * fz); };
const beams = sim.beams, len = b => Math.hypot(sim.p[b.a*3] - sim.p[b.b*3], sim.p[b.a*3+1] - sim.p[b.b*3+1], sim.p[b.a*3+2] - sim.p[b.b*3+2]);
const rest = b => b.L0 !== undefined ? b.L0 : b.L !== undefined ? b.L : b.l0; console.log('a member: ' + Object.keys(beams[0]).slice(0, 24).join(' '));
const store = () => { const E = {}; let T = 0; for (const b of beams) { if (b.broken || !(b.k > 0)) continue; const e = 0.5 * b.k * (len(b) - rest(b)) ** 2; const k = b.cls || '?'; E[k] = (E[k] || 0) + e; T += e; } return [T, Object.entries(E).sort((a, b) => b[1] - a[1]).slice(0, 6).map(x => x[0] + ' ' + x[1].toFixed(0)).join(', ')]; };
const inner = u => { let e = 0; for (let i = 0; i < sim.n; i++) e += 0.5 * sim.m[i] * ((sim.v[i*3] - u[1]) ** 2 + (sim.v[i*3+1] - u[2]) ** 2 + (sim.v[i*3+2] - u[3]) ** 2); return e; };
const grp = t => /^(ENG|CGE|MNT)/.test(t) ? 'engine+mount' : /^W/.test(t) ? 'wing' : /^(H|V|TP)/.test(t) ? 'tail' : /^Sd/.test(t) ? 'frame' : 'other';
const groups = () => { const G = {}; for (let i = 0; i < sim.n; i++) { const g = G[grp(def.nodes[i].tag || '')] = G[grp(def.nodes[i].tag || '')] || [0, 0]; g[0] += sim.m[i]; g[1] += sim.m[i] * (sim.v[i*3] * fx + sim.v[i*3+2] * fz); } return Object.entries(G).map(([k, g]) => `${k} ${g[0].toFixed(0)} kg ${(g[1] / g[0]).toFixed(2)} m/s`).join(', '); };
const top = () => beams.map((b, i) => b.broken || !(b.k > 0) ? null : [0.5 * b.k * (len(b) - rest(b)) ** 2, i]).filter(Boolean).sort((a, b) => b[0] - a[0]).slice(0, 8).map(([e, i]) => { const b = beams[i]; return `${def.nodes[b.a].tag}-${def.nodes[b.b].tag} ${b.cls}${b.mat ? '/' + b.mat : ''} ${e.toFixed(0)} J ${((len(b) - rest(b)) * 1000).toFixed(1)} mm`; }).join('; ');
const show = (w, u) => { const [T, t] = store(), d = ((sim.damage().drive || [])[0] || {}), dm = sim.damage(); console.log(`${w}: speed ${u[0].toFixed(2)} m/s (${(0.5 * M * u[0] * u[0]).toFixed(0)} J), parts moving against each other ${inner(u).toFixed(0)} J, held in stretched members ${T.toFixed(0)} J (${t}), nose ${((d.crush || 0) * 100).toFixed(1)} cm ${(d.crushJ || 0).toFixed(0)} J, bending work ${(dm.work || 0).toFixed(0)} J, broken ${dm.breaks} bent ${dm.yields}
     ${groups()}
     most stretched: ${top()}`); };
let t0 = null, worst = 0, end = 0, core = false;
for (let f = 0; f < 14 * 60 && !end; f++) { const near = stood && (() => { let m = -1e9; for (let i = 0; i < sim.n; i++) m = Math.max(m, (sim.p[i*3] - c0[0]) * fx + (sim.p[i*3+2] - c0[2]) * fz); return m > D - 1.5; })();
  for (let k = 0; k < (near ? NS : 1); k++) { near ? sim.step(1 / 60 / NS, 1) : sim.step(1 / 60); if (!stood) continue; const u = vel();
    if (t0 === null && sim.out.obst > 0) { t0 = 0; show('touch', u); } else if (t0 !== null) { t0 += near ? 1 / 60 / NS : 1 / 60;
      const d = (sim.damage().drive || [])[0] || {}; if (!core && d.crushLayer === 'core') { core = true; show('nose used up ' + (t0 * 1000).toFixed(0) + ' ms', u); }
      if (!phase && u[0] <= 0) { phase = 1; show('standing still ' + (t0 * 1000).toFixed(0) + ' ms', u); } if (-u[0] > worst) worst = -u[0]; for (const q of [0.12, 0.14, 0.16, 0.2]) if (t0 >= q && t0 - 1 / 60 / NS < q) show(q + ' s', u); if (t0 > 0.35) { show('0.35 s', u); end = 1; break; } } }
  const c = sim.cgPos(), dx = c[0] - c0[0], dz = c[2] - c0[2], d = Math.hypot(dx, dz);
  if (!stood && d > 6) { fx = dx / d; fz = dz / d; stood = true; reg.add({ x: c0[0] + fx * (D + 4), z: c0[2] + fz * (D + 4), yaw: Math.atan2(fx, fz), y0: strip.elev, shape: OB.box(8, 30, 5, 1.0), tag: 'wall' }); sim.ctl.thr = 0.35; } }
console.log(`worst back ${worst.toFixed(2)} m/s`); ['in', 'out'].forEach((w, i) => console.log(`push on the way ${w} (N s): ` + Object.entries(P[i]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 10).map(x => x[0] + ' ' + x[1].toFixed(0)).join(', ')));
