// builds probe_wall3.js from tools/_dmg_wall_study.js, verbatim but for one hook at the top of measure() (scheme inh, after the
// frame's nodeFrames / poseCage / tear / wallFollow), printing one W3 line per frame up to t = 1.0 s
const fs = require('fs'); let s = fs.readFileSync(process.argv[2], 'utf8');
const B = "    const m = sc.m; m.frames++;";
if (s.split(B).length !== 2) throw 'anchor';
s = s.replace(B, B + `
    if (sc.name === 'inh' && sim.t <= 1.0 + 1e-6) { const NF = sc.NF, pc = Dd.pc, n = sim.n, nP = pc ? Math.max(1, Dd.nPc || 1) : 1;
      const ang = (a, oa, b, ob) => +(2 * Math.acos(Math.min(1, Math.abs(a[oa]*b[ob] + a[oa+1]*b[ob+1] + a[oa+2]*b[ob+2] + a[oa+3]*b[ob+3]))) * 180 / Math.PI).toFixed(3);
      // per piece: G = sum (live - live~)(rest - rest~)^T as nodeFrames builds it; det; singular values = sqrt(eig(G^T G)) by Jacobi
      const pcs = []; for (let k = 0; k < nP; k++) { const ids = []; for (let i = 0; i < n; i++) if ((pc ? pc[i] : 0) === k) ids.push(i);
        const lc = [0,0,0], rc = [0,0,0]; for (const i of ids) for (let j = 0; j < 3; j++) { lc[j] += sim.p[i*3+j] / ids.length; rc[j] += P.rest[i*3+j] / ids.length; }
        const G = [0,0,0,0,0,0,0,0,0]; for (const i of ids) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) G[a*3+b] += (sim.p[i*3+a] - lc[a]) * (P.rest[i*3+b] - rc[b]);
        const det = G[0]*(G[4]*G[8]-G[5]*G[7]) - G[1]*(G[3]*G[8]-G[5]*G[6]) + G[2]*(G[3]*G[7]-G[4]*G[6]);
        const A = [[0,0,0],[0,0,0],[0,0,0]]; for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) for (let c = 0; c < 3; c++) A[a][b] += G[c*3+a] * G[c*3+b];
        for (let sw = 0; sw < 60; sw++) for (let p = 0; p < 2; p++) for (let r = p + 1; r < 3; r++) { if (Math.abs(A[p][r]) < 1e-18) continue;
          const th = 0.5 * Math.atan2(2 * A[p][r], A[r][r] - A[p][p]), cs = Math.cos(th), sn = Math.sin(th);
          for (let kk = 0; kk < 3; kk++) { const x = A[kk][p], y = A[kk][r]; A[kk][p] = cs*x - sn*y; A[kk][r] = sn*x + cs*y; }
          for (let kk = 0; kk < 3; kk++) { const x = A[p][kk], y = A[r][kk]; A[p][kk] = cs*x - sn*y; A[r][kk] = sn*x + cs*y; } }
        const sv = [A[0][0], A[1][1], A[2][2]].map(x => Math.sqrt(Math.max(0, x))).sort((x, y) => y - x);
        pcs.push({ k, n: ids.length, tags: ids.length <= 70 ? ids.map(i => P.def.nodes[i].tag + '#' + i) : null, det: +det.toExponential(4), sv: sv.map(x => +x.toExponential(4)), cond: +(sv[2] / sv[0]).toExponential(3) }); }
      const PQ = NF.PQ, W = { f: m.frames, t: +sim.t.toFixed(4), nP, broken: Dd.br.length, pcs };
      if (PQ && PQ.length >= 8) { W.pq01 = ang(PQ, 0, PQ, 4); W.pq0 = Array.from(PQ.subarray(0, 4)).map(x => +x.toFixed(5)); W.pq1 = Array.from(PQ.subarray(4, 8)).map(x => +x.toFixed(5)); }
      if (PQ && PQ.length >= 8) W.nodeVsPQ1 = [15, 13, 14].map(i => ({ id: P.def.nodes[i].tag + '#' + i, pc: pc ? pc[i] : 0, brk: P.T.adj[i].filter(bi => Dd.broken[bi]).length, ang: ang(NF.q, i * 4, PQ, 4), angPQ0: ang(NF.q, i * 4, PQ, 0) }));
      // the held covering triangles t1558-t1560 of every 'body' cover group: held? and the corners' onNodes turns' biggest angle
      const turn = (Rr, u) => { const Kk = Rr.K, o = u * Kk, Q = NF.q; let dd = -1, dw = -Infinity; for (let k = 0; k < Kk; k++) { const w = Rr.w2[o + k]; if (w !== 0 && w > dw) { dw = w; dd = Rr.wi[o + k]; } }
        const own = Rr.pc && Rr.vp ? Rr.vp[u] : -1, q4 = [0,0,0,0];
        for (let k = 0; k < Kk; k++) { const w = Rr.w2[o + k]; if (w === 0) continue; const ni = Rr.wi[o + k]; if (own >= 0 && Rr.pc[ni] !== own) continue;
          const sg = (Q[ni*4]*Q[dd*4] + Q[ni*4+1]*Q[dd*4+1] + Q[ni*4+2]*Q[dd*4+2] + Q[ni*4+3]*Q[dd*4+3]) < 0 ? -w : w; for (let j = 0; j < 4; j++) q4[j] += sg * Q[ni*4+j]; }
        const L = Math.hypot(...q4) || 1; return { own, q: q4.map(x => x / L) }; };
      W.tris = []; P.groups.forEach((g, gi) => { if ((g.sec || g.key) !== 'body') return; const R = sc.recs[gi], I = g.idx;
        for (const t of [1558, 1559, 1560]) { if (t >= R.nt) continue; if (g.cv[I[t*3]] !== SB.INH.cover) continue;
          const T = [0, 1, 2].map(q => { const u0 = I[t*3+q], u = R.rep ? R.rep[u0] : u0; return turn(R, u); });
          let mx = 0; for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) mx = Math.max(mx, ang(T[a].q, 0, T[b].q, 0));
          W.tris.push({ gi, t, held: !!(R.held && R.held[t]), dead: R.dead ? R.dead[t] : 0, vps: T.map(x => x.own), maxAng: mx }); } });
      console.log('W3 ' + JSON.stringify(W)); }`);
fs.writeFileSync(process.argv[3], s);
