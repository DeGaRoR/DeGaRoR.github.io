// builds probe_wall2.js from tools/_dmg_wall_study.js (the study GATE DMGWALL spawns), verbatim but for: the leak record of
// probe_wall.js (deform-w4-wall) and, per leak, the slots of the place and of its covering triangle's 3 vertices (rep-resolved)
// with each one's onNodes turn (the blended quaternion, re-computed by onNodes' own rule), kept for the deepest place-frames
const fs = require('fs'); let s = fs.readFileSync(process.argv[2], 'utf8');
const A = "        if (d < -0.001) { m.leak++;";
if (s.split(A).length !== 2) throw 'no hook';
s = s.replace(A, `        if (d < -0.001 && sc.name === 'inh') { const K = R.K, Kc = C.K, I = P.groups[r].idx, nd = [];
          for (let k = 0; k < K; k++) { const w = R.w2[v * K + k]; if (w) nd.push([R.wi[v * K + k], +w.toFixed(3)]); }
          (globalThis.__LK = globalThis.__LK || []).push({ f: m.frames, d: +(-d).toFixed(4), sec: (g.sec || g.key) + ':' + (g.layer[v] || '-'), v, csec: (P.groups[r].sec || P.groups[r].key) + ':' + (P.groups[r].layer[I[t*3]] || '-'), t, nodes: nd, ...(() => { const vps = [0, 1, 2].map(qq => { const u0 = I[t*3+qq], u = C.rep ? C.rep[u0] : u0; return C.vp ? C.vp[u] : -1; }); const ps = [...new Set(vps)]; let pa = null;
            if (ps.length >= 2 && sc.NF.PQ) { pa = 0; for (let a = 0; a < ps.length; a++) for (let b = a + 1; b < ps.length; b++) { const Q = sc.NF.PQ, x = ps[a] * 4, y = ps[b] * 4; if (Q.length < Math.max(x, y) + 4) continue; pa = Math.max(pa, 2 * Math.acos(Math.min(1, Math.abs(Q[x]*Q[y] + Q[x+1]*Q[y+1] + Q[x+2]*Q[y+2] + Q[x+3]*Q[y+3]))) * 180 / Math.PI); } }
            return { cvps: vps, cheld: !!(C.held && C.held[t]), pang: pa == null ? null : +pa.toFixed(3) }; })() });
          const DP = globalThis.__DP = globalThis.__DP || new Map(), key = i + ':' + v, old = DP.get(key);
          if (!old || -d > old.d) {
            const Q = sc.NF.q, pcN = Dd.pc;
            // onNodes' turn of vertex u of record Rr: the dominant slot (first strict max of w2), the sign-aligned w2 blend of NF.q over
            // the slots on the vertex's own piece (Rr.vp) - a slot on another piece is position-only - normalised
            const turn = (Rr, u) => { const Kk = Rr.K, o = u * Kk; let dd = -1, dw = -Infinity; for (let k = 0; k < Kk; k++) { const w = Rr.w2[o + k]; if (w !== 0 && w > dw) { dw = w; dd = Rr.wi[o + k]; } }
              const own = Rr.pc && Rr.vp ? Rr.vp[u] : -1, q4 = [0, 0, 0, 0], sl = [];
              for (let k = 0; k < Kk; k++) { const w = Rr.w2[o + k]; if (w === 0) continue; const ni = Rr.wi[o + k], po = own >= 0 && Rr.pc[ni] !== own;
                sl.push({ n: ni, tag: P.def.nodes[ni].tag + '#' + ni, w: +w.toFixed(3), pc: pcN ? pcN[ni] : 0, recPc: Rr.pc ? Rr.pc[ni] : null, posOnly: po }); if (po) continue;
                const sg = (Q[ni*4] * Q[dd*4] + Q[ni*4+1] * Q[dd*4+1] + Q[ni*4+2] * Q[dd*4+2] + Q[ni*4+3] * Q[dd*4+3]) < 0 ? -w : w; for (let j = 0; j < 4; j++) q4[j] += sg * Q[ni*4+j]; }
              const L = Math.hypot(...q4) || 1; return { own, q: q4.map(x => x / L), slots: sl }; };
            const ang = (a, b) => +(2 * Math.acos(Math.min(1, Math.abs(a[0]*b[0] + a[1]*b[1] + a[2]*b[2] + a[3]*b[3]))) * 180 / Math.PI).toFixed(2);
            const pt = turn(R, v), cov = [0, 1, 2].map(qq => { const u0 = I[t*3+qq], u = C.rep ? C.rep[u0] : u0, T = turn(C, u); return { u0, u, vp: T.own, slots: T.slots, angToPlace: ang(pt.q, T.q) }; });
            DP.set(key, { d: -d, f: m.frames, t: +sim.t.toFixed(3), sec: (g.sec || g.key) + ':' + (g.layer[v] || '-'), v, vp: pt.own, slots: pt.slots, csec: (P.groups[r].sec || P.groups[r].key) + ':' + (P.groups[r].layer[I[t*3]] || '-'), ct: t, cov }); } }
` + A);
const B = "    const m = sc.m; m.frames++;";
s = s.replace(B, B + `\n    if (sc.name === 'inh') { (globalThis.__FR = globalThis.__FR || []).push({ f: m.frames, t: +sim.t.toFixed(3), pc: Dd.pc ? Array.from(Dd.pc) : null, broken: Dd.br.length, brk: Array.from(Dd.broken).map((x, i) => x ? i : -1).filter(i => i >= 0), y: Array.from(sim.p.filter((_, j) => j % 3 === 1)).map(x => +x.toFixed(3)) }); }`);
s = s.replace("if (opt('out', null)) fs.writeFileSync(opt('out'), JSON.stringify(res, null, 1));",
  "if (opt('out', null)) fs.writeFileSync(opt('out'), JSON.stringify(res, null, 1)); const DPa = [...(globalThis.__DP || new Map()).values()].sort((a, b) => b.d - a.d).slice(0, 10); const FG = []; for (const sc of (globalThis.__SC || [])) {} fs.writeFileSync(opt('probe', 'probe_wall.json'), JSON.stringify({ FOLD: globalThis.__FOLD || [], LK: globalThis.__LK || [], FR: globalThis.__FR || [], DP: DPa, def: { nodes: P.def.nodes.map(d => ({ tag: d.tag || '', r: d.r || 0, so: d.so || 0 })), beams: P.def.beams.map(b => [b.a, b.b, '']), refs: P.def.refs } }));");
const F0 = 'm.followed += R.followed || 0;'; if (s.split(F0).length !== 2) throw 'fold anchor';
s = s.replace(F0, F0 + " if (sc.name === 'inh' && R.folded) (globalThis.__FOLD = globalThis.__FOLD || []).push({ case: caseId, gi: i, sec: g.sec || g.key, key: g.key, folded: R.folded, removed: R.removed, followed: R.followed || 0 });");
fs.writeFileSync(process.argv[3], s);
