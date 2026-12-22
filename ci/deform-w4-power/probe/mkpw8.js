// deform-w4-power harness: builds tools/_probe_power.js from a ref's tools/_dmg_settle_check.js child, verbatim but (1) only metal
// trunk-2.5, (2) at the end of each frame's onFrame (after WD.step), from t >= 10 s: one "PW" JSON line for the frame just flown
// (the energies per source in J from the probe core's hooks, the friction by branch, TPB#28 / HR#80's friction, #12's KE at the
// frame's end, the tail nodes' p and v), then the mask of piece #12 (D.pc === D.pc[12]) set for the next frame and the
// accumulators cleared, (3) the stand-in drops skipped
const fs = require('fs'); let s = fs.readFileSync(process.argv[2], 'utf8');
const rep = (a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error('anchor x' + n + ': ' + a.slice(0, 60)); s = s.replace(a, b); };
rep('  for (const c of CASES) {', "  for (const c of CASES.filter(c => k === 'metal' && c.id === 'trunk-2.5')) {");
const A = '      if (W.bodies.length) WD.step(W, 1 / 60, env);\n';
rep(A, A + `
      { const PW = globalThis.__PW || (globalThis.__PW = { on: false, mask: new Uint8Array(n), v0: new Float64Array(0), fp: new Float64Array(0), acc: null, node: null, nsub: 0, nflat: 0, kec: null });
        const TAIL = [88, 92, 96, 72, 80, 76, 84, 71, 28];
        if (PW.on) { const ke = PW.keFn ? PW.keFn(PW.mask) : null; let mn = 0; for (let i = 0; i < n; i++) mn += PW.mask[i];
          const r = x => +x.toFixed(6), acc = {}; for (const [kk, vv] of Object.entries(PW.acc)) acc[kk] = Array.isArray(vv) ? vv.map(r) : r(vv);
          console.log('PW ' + JSON.stringify({ f, t: +sim.t.toFixed(4), q: PW.q, mn, ke: ke == null ? null : r(ke), nsub: PW.nsub, nflat: PW.nflat, acc,
            n28: PW.node[28] ? PW.node[28].map(r) : null, n80: PW.node[80] ? PW.node[80].map(r) : null,
            tail: TAIL.map(i => ({ id: def.nodes[i].tag + '#' + i, p: [0, 1, 2].map(j => r(sim.p[i * 3 + j])), v: [0, 1, 2].map(j => r(sim.v[i * 3 + j])), in: PW.mask[i] })) })); }
        if (sim.t >= 10 - 1e-6) { const pcA = D.pc || new Int32Array(n), q = pcA[12]; PW.q = q; for (let i = 0; i < n; i++) PW.mask[i] = pcA[i] === q ? 1 : 0;
          PW.acc = { fric: [0, 0, 0], fricN: [0, 0, 0] }; PW.node = {}; PW.nsub = 0; PW.nflat = 0; if (!PW.on) PW.kec = null; PW.on = true; } }
`);
rep('out.standins = standins(k, def, bug);', 'out.standins = [];');
fs.writeFileSync(process.argv[3], s);
