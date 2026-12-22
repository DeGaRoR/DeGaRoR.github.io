// deform-w4-power: writes a probe copy of a ref's built tools/flight_core.js with read-only hooks into globalThis.__PW (when
// PW.on). Per substep, over the nodes of PW.mask (piece #12, set by the harness each frame), with v0 = v at the substep's start:
//  the power of each pass = sum over mask nodes of (f after the pass - f before it) . v0, times dt, summed into PW.acc[tag] (J);
//  the members' k and c parts inside the beam loop (Fk = k (L - L0), Fc = c vrel, each end in the mask: +-F d . v), PW.acc.memK/memC;
//  the ground friction at each mask node, by branch: the stick law stuck (Fm <= 0.8 Fn) / sliding (Fm > 0.8 Fn) / the kinetic law
//  (master's, sp >= SCRAPE_HOLD or no stick law): PW.acc.fric[state] and PW.node[i][state] (J and substep counts);
//  the kinetic energy of the mask nodes: at the substep's start (KE0), before integrate (KEpi), after integrate and its stops (KEi),
//  after the clusters' shapeMatch / twistHold (KEc); PW.acc.dKEint (KEi - KEpi), dKEcl (KEc - KEi), dKEpass (KEpi - KE0: a pass
//  writing v directly), dKEbetween (KE0 - the previous substep's KEc), work (the forces' sum this substep, J)
// Nothing computed by the sim is changed: the hooks only read p, v, f, m and write into globalThis.__PW.
const fs = require('fs'); let s = fs.readFileSync(process.argv[2], 'utf8'); const out = process.argv[3];
const rep = (a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error('anchor x' + n + ': ' + a.slice(0, 70)); s = s.replace(a, b); };
const H = (tag) => `if (globalThis.__PW && globalThis.__PW.on) __pw('${tag}', dt);`;
// the helpers, defined right before substep (in makeSim's scope: n, m, v, f)
rep("  function substep(dt) {\n    for (let i = 0; i < n; i++) { f[i*3]=0; f[i*3+1]=G*m[i]; f[i*3+2]=0; }\n",
`  function __ke(M) { let e = 0; for (let i = 0; i < n; i++) if (M[i]) { const i3 = i * 3; e += 0.5 * m[i] * (v[i3]*v[i3] + v[i3+1]*v[i3+1] + v[i3+2]*v[i3+2]); } return e; }
  function __pw(tag, dt) { const W = globalThis.__PW, M = W.mask, V = W.v0, F = W.fp; let P = 0;
    for (let i = 0; i < n; i++) if (M[i]) { const i3 = i * 3; P += (f[i3] - F[i3]) * V[i3] + (f[i3+1] - F[i3+1]) * V[i3+1] + (f[i3+2] - F[i3+2]) * V[i3+2]; F[i3] = f[i3]; F[i3+1] = f[i3+1]; F[i3+2] = f[i3+2]; }
    W.acc[tag] = (W.acc[tag] || 0) + P * dt; W.sw += P * dt; }
  function substep(dt) {
    for (let i = 0; i < n; i++) { f[i*3]=0; f[i*3+1]=G*m[i]; f[i*3+2]=0; }
    if (globalThis.__PW && globalThis.__PW.on) { const W = globalThis.__PW; W.keFn = __ke; if (W.v0.length < 3 * n) { W.v0 = new Float64Array(3 * n); W.fp = new Float64Array(3 * n); }
      W.v0.set(v.subarray(0, 3 * n)); W.fp.fill(0); W.sw = 0; W.nsub++; if (bmFlat) W.nflat++;
      W.ke0 = __ke(W.mask); if (W.kec != null) W.acc.dKEbetween = (W.acc.dKEbetween || 0) + W.ke0 - W.kec; }
    ${H('gravity')}
`);
rep("    if (out.trq) out.trqAero = trqOf();", `    ${H('aero')}\n    if (out.trq) out.trqAero = trqOf();`);
rep("      const Fb = (b.tens && L <= b.L0) ? 0 : b.k * (L - b.L0) + b.c * vrel;\n      f[a3]+=Fb*dx;",
"      const Fb = (b.tens && L <= b.L0) ? 0 : b.k * (L - b.L0) + b.c * vrel;\n      if (globalThis.__PW && globalThis.__PW.on && Fb !== 0) { const W = globalThis.__PW, M = W.mask; if (M[b.a] || M[b.b]) { let dv = 0; if (M[b.a]) dv += dx * v[a3] + dy * v[a3+1] + dz * v[a3+2]; if (M[b.b]) dv -= dx * v[b3] + dy * v[b3+1] + dz * v[b3+2]; W.acc.memK = (W.acc.memK || 0) + b.k * (L - b.L0) * dv * dt; W.acc.memC = (W.acc.memC || 0) + b.c * vrel * dv * dt; } }\n      f[a3]+=Fb*dx;");
rep("    if (OLEO !== null) oleoPass(dt);", `    ${H('members')}\n    if (OLEO !== null) oleoPass(dt);`);
rep("    if (postLive) {", `    ${H('oleo+tele')}\n    if (postLive) {`);
rep("      if (nTieL) tiePass();", `      ${H('floor')}\n      if (nTieL) tiePass();`);
rep("      if (nSup && (armed || DMG.breaks)) suppPass();", `      ${H('tie')}\n      if (nSup && (armed || DMG.breaks)) suppPass();`);
rep("    const gH = world ? world.terrainH : null;", `    ${H('support')}\n    const gH = world ? world.terrainH : null;`);
// the friction, by branch (v[] here is still v0: integrate comes later)
const fr = (st, expr) => `if (globalThis.__PW && globalThis.__PW.on && globalThis.__PW.mask[i]) { const W = globalThis.__PW, Pf = (${expr}) * dt; W.acc.fric[${st}] += Pf; W.acc.fricN[${st}]++; const o = W.node[i] || (W.node[i] = [0, 0, 0, 0, 0, 0]); o[${st}] += Pf; o[${st} + 3]++; }`;
rep("          f[i3] -= kf*vx; f[i3+2] -= kf*vz;", "          " + fr(2, "-kf * (vx * v[i3] + vz * v[i3+2] + (flat ? 0 : vy * v[i3+1]))") + "\n          f[i3] -= kf*vx; f[i3+2] -= kf*vz;");
let stick = false;
if (s.includes("          f[i3] += Fx; f[i3+2] += Fz;")) { stick = true;
  rep("          f[i3] += Fx; f[i3+2] += Fz;", "          " + fr("(Fm > lim ? 1 : 0)", "Fx * v[i3] + Fz * v[i3+2] + (flat ? 0 : Fy * v[i3+1])") + "\n          f[i3] += Fx; f[i3+2] += Fz;"); }
rep("    if (noseArm) nosePass(dt);", `    ${H('ground loop')}\n    if (noseArm) nosePass(dt);`);
rep("    if (_prN) trunkPass(dt);", `    ${H('nose+lump')}\n    if (_prN) trunkPass(dt);`);
rep("    out.obst = 0;", `    ${H('trunk')}\n    out.obst = 0;`);
rep("    if (out.trq) out.trqTotal = trqOf();\n", `    ${H('obstacles')}\n    if (globalThis.__PW && globalThis.__PW.on) { const W = globalThis.__PW; W.kepi = __ke(W.mask); W.acc.dKEpass = (W.acc.dKEpass || 0) + W.kepi - W.ke0; W.acc.work = (W.acc.work || 0) + W.sw; }\n    if (out.trq) out.trqTotal = trqOf();\n`);
rep("    for (const C of clusters) { if (C.off) continue; shapeMatch(C, dt); twistHold(C, dt); }",
  "    if (globalThis.__PW && globalThis.__PW.on) { const W = globalThis.__PW; W.kei = __ke(W.mask); W.acc.dKEint = (W.acc.dKEint || 0) + W.kei - W.kepi; }\n    for (const C of clusters) { if (C.off) continue; shapeMatch(C, dt); twistHold(C, dt); }");
rep("    let cy = 0;", "    if (globalThis.__PW && globalThis.__PW.on) { const W = globalThis.__PW; W.kec = __ke(W.mask); W.acc.dKEcl = (W.acc.dKEcl || 0) + W.kec - W.kei; }\n    let cy = 0;");
fs.writeFileSync(out, s); console.log('power probe core written; stick-law hook: ' + stick);
