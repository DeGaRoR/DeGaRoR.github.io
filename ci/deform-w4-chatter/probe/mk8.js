// builds probe_chatter.js from a ref's tools/_dmg_settle_check.js: the child path verbatim but (1) only the case asked per build
// (jodel trunk-0, metal trunk-2.5), (2) globalThis.__CH arrays made before the flight (read by the probe core's hooks), (3) after each
// frame's WD.step, from t = 12 s, one CH line per tracked piece (the 5 fastest nodes; every ground contact), then the per-frame
// arrays cleared; (4) the stand-in drops skipped
const fs = require('fs'); let s = fs.readFileSync(process.argv[2], 'utf8');
const rep = (a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error('anchor x' + n + ': ' + a.slice(0, 60)); s = s.replace(a, b); };
rep('  for (const c of CASES) {', "  for (const c of CASES.filter(c => c.id === (k === 'jodel' ? 'trunk-0' : 'trunk-2.5'))) {");
rep("const P = ST.prepare(k), def = L.defOf(k), n = def.nodes.length, core = def.refs.noseFrame[0];",
 "const P = ST.prepare(k), def = L.defOf(k), n = def.nodes.length, core = def.refs.noseFrame[0];\n  globalThis.__CH = { fn: new Float64Array(n), on: new Uint8Array(n), sp: new Float64Array(n), st: new Uint8Array(n), cl: new Uint8Array(n), fm: new Float64Array(n), lim: new Float64Array(n), nsub: new Int32Array(n), ncl: new Int32Array(n), flip: new Int32Array(n), lc: new Uint8Array(n).fill(255) };");
const A = '      if (W.bodies.length) WD.step(W, 1 / 60, env);\n';
rep(A, A + `
      { const CH = globalThis.__CH;
        if (sim.t >= 12 - 1e-6) { const pcA = D.pc || new Int32Array(n);
          const want = k === 'jodel' ? [['fin#97', pcA[97]]] : (process.env.CH_ONLY12 ? [['#12', pcA[12]]] : [['core', pcA[core]], ['#12', pcA[12]]]);
          for (const [nm, q] of want) { const ids = []; for (let i = 0; i < n; i++) if (pcA[i] === q) ids.push(i);
            const spd = i => Math.hypot(sim.v[i * 3], sim.v[i * 3 + 1], sim.v[i * 3 + 2]);
            const fast = ids.slice().sort((a, b) => spd(b) - spd(a)).slice(0, 5).map(i => ({ id: def.nodes[i].tag + '#' + i, s: +spd(i).toFixed(5), v: [0, 1, 2].map(j => +sim.v[i * 3 + j].toFixed(5)), c: CH.on[i], fn: +CH.fn[i].toFixed(2) }));
            const cont = ids.filter(i => CH.on[i]).map(i => ({ id: def.nodes[i].tag + '#' + i, fn: +CH.fn[i].toFixed(2), sp: +CH.sp[i].toFixed(5), vy: +sim.v[i * 3 + 1].toFixed(5), y: +(sim.p[i * 3 + 1] - ELEV).toFixed(4), st: CH.st[i], cl: CH.cl[i], fm: +CH.fm[i].toFixed(2), lim: +CH.lim[i].toFixed(2), nsub: CH.nsub[i], ncl: CH.ncl[i], flip: CH.flip[i] }));
            console.log('CH ' + JSON.stringify({ k, piece: nm, q, f, t: +sim.t.toFixed(4), n: ids.length, fast, cont })); } }
        CH.fn.fill(0); CH.on.fill(0); CH.sp.fill(0); CH.st.fill(0); CH.cl.fill(0); CH.fm.fill(0); CH.lim.fill(0); CH.nsub.fill(0); CH.ncl.fill(0); }
`);
rep('out.standins = standins(k, def, bug);', 'out.standins = [];');
fs.writeFileSync(process.argv[3], s);
