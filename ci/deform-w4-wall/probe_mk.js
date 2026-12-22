// builds probe_wall.js from tools/_dmg_wall_study.js (the study GATE DMGWALL spawns), verbatim but for a record of every leak
const fs = require('fs'); let s = fs.readFileSync(process.argv[2], 'utf8');
const A = "        if (d < -0.001) { m.leak++;";
if (!s.includes(A)) throw 'no hook';
s = s.replace(A, `        if (d < -0.001 && sc.name === 'inh') { const K = R.K, Kc = C.K, I = P.groups[r].idx, nd = [];
          for (let k = 0; k < K; k++) { const w = R.w2[v * K + k]; if (w) nd.push([R.wi[v * K + k], +w.toFixed(3)]); }
          const cn = []; for (let q = 0; q < 3; q++) { const u = I[t * 3 + q]; for (let k = 0; k < Kc; k++) { const w = C.w2[u * Kc + k]; if (w) cn.push([R.wi === C.wi && 0, C.wi[u * Kc + k], +w.toFixed(3)]); } }
          (globalThis.__LK = globalThis.__LK || []).push({ f: m.frames, d: +(-d).toFixed(4), sec: (g.sec || g.key) + ':' + (g.layer[v] || '-'), v, csec: (P.groups[r].sec || P.groups[r].key) + ':' + (P.groups[r].layer[I[t*3]] || '-'), t,
            nodes: nd, cov: cn.map(x => [x[1], x[2]]), vp: R.vp ? R.vp[v] : null, cvp: C.vp ? C.vp[I[t*3]] : null }); }
` + A);
const B = "    const m = sc.m; m.frames++;";
s = s.replace(B, B + `\n    if (sc.name === 'inh') { (globalThis.__FR = globalThis.__FR || []).push({ f: m.frames, t: +sim.t.toFixed(3), pc: Dd.pc ? Array.from(Dd.pc) : null, broken: Dd.br.length, brk: Array.from(Dd.broken).map((x, i) => x ? i : -1).filter(i => i >= 0), y: Array.from(sim.p.filter((_, j) => j % 3 === 1)).map(x => +x.toFixed(3)) }); }`);
s = s.replace("if (opt('out', null)) fs.writeFileSync(opt('out'), JSON.stringify(res, null, 1));",
  "if (opt('out', null)) fs.writeFileSync(opt('out'), JSON.stringify(res, null, 1)); fs.writeFileSync(opt('probe', 'probe_wall.json'), JSON.stringify({ LK: globalThis.__LK || [], FR: globalThis.__FR || [], def: { nodes: P.def.nodes.map(d => ({ tag: d.tag || '', r: d.r || 0, so: d.so || 0 })), beams: P.def.beams.map(b => [b.a, b.b, b.kind || b.type || '']), refs: P.def.refs } }));");
fs.writeFileSync(process.argv[3], s);
