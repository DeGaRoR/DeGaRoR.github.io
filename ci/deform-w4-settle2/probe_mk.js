// builds probe_settle2.js from the check's own source (tools/_dmg_settle_check.js): the child path verbatim, plus one hook
// right after the frame's WD.step (NF, R.w, sim all as the check leaves them that frame) printing S1 (cub) / S2 (metal) lines
const fs = require('fs'); let s = fs.readFileSync(process.argv[2], 'utf8');
const A = '      if (W.bodies.length) WD.step(W, 1 / 60, env);\n';
if (s.split(A).length !== 2) throw 'anchor';
const hook = `
      if (c.id === 'trunk-2.5') { const pcA = D.pc || new Int32Array(n), q0 = pcA[core];
        const rotv = (M, o, x, y, z) => [M[o] * x + M[o + 1] * y + M[o + 2] * z, M[o + 3] * x + M[o + 4] * y + M[o + 5] * z, M[o + 6] * x + M[o + 7] * y + M[o + 8] * z];
        const qrot = (qx, qy, qz, qw, vx, vy, vz) => { const tx = 2 * (qy * vz - qz * vy), ty = 2 * (qz * vx - qx * vz), tz = 2 * (qx * vy - qy * vx);
          return [vx + qw * tx + (qy * tz - qz * ty), vy + qw * ty + (qz * tx - qx * tz), vz + qw * tz + (qx * ty - qy * tx)]; };
        if (k === 'cub' && f === SECS * 60 - 1) { const q = pcA[48], ids = []; for (let i = 0; i < n; i++) if (pcA[i] === q) ids.push(i);
          const L = [], seen = new Set();
          recs.forEach((R, gi) => { const g = P.groups[gi], ix = R.idx0 || R.idx;
            for (let t = 0; t < R.nt; t++) { if (R.dead && R.dead[t]) continue;
              for (let e = 0; e < 3; e++) { const v0 = ix[t * 3 + e]; if ((R.vp ? R.vp[v0] : 0) !== q || g.cv[v0] !== SB.INH.cover) continue; const v = R.rep ? R.rep[v0] : v0, key = gi + ':' + v; if (seen.has(key)) continue; seen.add(key);
                L.push({ gi, v, y: R.w[v * 3 + 1] - ELEV, held: !!(R.held && R.held[t]) }); } } });
          L.sort((a, b) => a.y - b.y);
          // the plane of the piece's nodes at rest (least squares: the covariance's smallest eigenvector, Jacobi), normal with +y
          const cR = [0, 0, 0]; for (const i of ids) for (let j = 0; j < 3; j++) cR[j] += P.rest[i * 3 + j] / ids.length;
          const Cv = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; for (const i of ids) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) Cv[a][b] += (P.rest[i * 3 + a] - cR[a]) * (P.rest[i * 3 + b] - cR[b]);
          const Vm = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], Am = Cv.map(r => r.slice());
          for (let sw = 0; sw < 50; sw++) for (let p = 0; p < 2; p++) for (let r = p + 1; r < 3; r++) { if (Math.abs(Am[p][r]) < 1e-15) continue;
            const th = 0.5 * Math.atan2(2 * Am[p][r], Am[r][r] - Am[p][p]), cs = Math.cos(th), sn = Math.sin(th);
            for (let kk = 0; kk < 3; kk++) { const a = Am[kk][p], b = Am[kk][r]; Am[kk][p] = cs * a - sn * b; Am[kk][r] = sn * a + cs * b; }
            for (let kk = 0; kk < 3; kk++) { const a = Am[p][kk], b = Am[r][kk]; Am[p][kk] = cs * a - sn * b; Am[r][kk] = sn * a + cs * b; }
            for (let kk = 0; kk < 3; kk++) { const a = Vm[kk][p], b = Vm[kk][r]; Vm[kk][p] = cs * a - sn * b; Vm[kk][r] = sn * a + cs * b; } }
          let mi = 0; for (let j = 1; j < 3; j++) if (Am[j][j] < Am[mi][mi]) mi = j;
          let nP = [Vm[0][mi], Vm[1][mi], Vm[2][mi]]; if (nP[1] < 0) nP = nP.map(x => -x);
          const planeRes = ids.map(i => +((P.rest[i * 3] - cR[0]) * nP[0] + (P.rest[i * 3 + 1] - cR[1]) * nP[1] + (P.rest[i * 3 + 2] - cR[2]) * nP[2]).toFixed(4));
          const PR = NF.PR, col = (kq) => [PR[kq * 9 + 1], PR[kq * 9 + 4], PR[kq * 9 + 7]].map(x => +x.toFixed(4)), row = (kq) => [PR[kq * 9 + 3], PR[kq * 9 + 4], PR[kq * 9 + 5]].map(x => +x.toFixed(4));
          const out1 = { t: +sim.t.toFixed(3), piece: q, core: q0, ids: ids.map(i => def.nodes[i].tag + '#' + i), nodeRest: ids.map(i => [0, 1, 2].map(j => +P.rest[i * 3 + j].toFixed(4))), plane: { c: cR.map(x => +x.toFixed(4)), n: nP.map(x => +x.toFixed(4)), nodeResidual: planeRes },
            up: { piece: { col: col(q), row: row(q), dotUp: +PR[q * 9 + 4].toFixed(4) }, core: { col: col(q0), row: row(q0), dotUp: +PR[q0 * 9 + 4].toFixed(4) } }, verts: [] };
          for (const x of L.slice(0, 10)) { const R = recs[x.gi], g = P.groups[x.gi], K = R.K, v = x.v, bx = R.g.pos[v * 3], by = R.g.pos[v * 3 + 1], bz = R.g.pos[v * 3 + 2];
            const sl = []; for (let kk = 0; kk < K; kk++) { const w = R.w2[v * K + kk]; if (w !== 0) sl.push({ i: R.wi[v * K + kk], w }); }
            const a = SB.onNodes(R, v, NF, P.rest, sim.p, bx, by, bz).slice();
            // (b) own-piece slots only, renormalised, onNodes' formula (weighted centroids, the blended own turn)
            const own = sl.filter(z => pcA[z.i] === q), ws = own.reduce((s0, z) => s0 + z.w, 0); let lb = [0, 0, 0], rb = [0, 0, 0], qb = [0, 0, 0, 0];
            const dom = own.slice().sort((p1, p2) => p2.w - p1.w)[0].i, Q = NF.q;
            for (const z of own) { const w = z.w / ws; for (let j = 0; j < 3; j++) { lb[j] += w * sim.p[z.i * 3 + j]; rb[j] += w * P.rest[z.i * 3 + j]; }
              const sg = (Q[z.i * 4] * Q[dom * 4] + Q[z.i * 4 + 1] * Q[dom * 4 + 1] + Q[z.i * 4 + 2] * Q[dom * 4 + 2] + Q[z.i * 4 + 3] * Q[dom * 4 + 3]) < 0 ? -w : w; for (let j = 0; j < 4; j++) qb[j] += sg * Q[z.i * 4 + j]; }
            const ql = Math.hypot(...qb); qb = qb.map(z => z / ql);
            const tb = qrot(qb[0], qb[1], qb[2], qb[3], bx - rb[0], by - rb[1], bz - rb[2]), b = [lb[0] + tb[0], lb[1] + tb[1], lb[2] + tb[2]];
            // (c) per-slot turns, each node its own NF.R; (d) the core's slots on the core piece's turn NF.PR[core]
            const wsum = sl.reduce((s0, z) => s0 + z.w, 0); const cc = [0, 0, 0], dd = [0, 0, 0];
            for (const z of sl) { const w = z.w / wsum, d0 = [bx - P.rest[z.i * 3], by - P.rest[z.i * 3 + 1], bz - P.rest[z.i * 3 + 2]];
              const rc = rotv(NF.R, z.i * 9, d0[0], d0[1], d0[2]), rd = pcA[z.i] === q0 ? rotv(PR, q0 * 9, d0[0], d0[1], d0[2]) : rc;
              for (let j = 0; j < 3; j++) { cc[j] += w * (sim.p[z.i * 3 + j] + rc[j]); dd[j] += w * (sim.p[z.i * 3 + j] + rd[j]); } }
            const hRest = (bx - cR[0]) * nP[0] + (by - cR[1]) * nP[1] + (bz - cR[2]) * nP[2];
            out1.verts.push({ sec: g.sec || g.key, v, held: x.held, drawn: +(x.y * 100).toFixed(2), a: +((a[1] - ELEV) * 100).toFixed(2), b: +((b[1] - ELEV) * 100).toFixed(2), c: +((cc[1] - ELEV) * 100).toFixed(2), d: +((dd[1] - ELEV) * 100).toFixed(2), wsum: +wsum.toFixed(4),
              slots: sl.map(z => def.nodes[z.i].tag + '#' + z.i + '(' + z.w.toFixed(3) + ',pc' + pcA[z.i] + ')').join(' '), restOverPlane: +(hRest * 100).toFixed(2), sag: R.sag ? +(R.sag[v] * 100).toFixed(2) : null, ride: R.ride ? R.ride[v] : null }); }
          console.log('S1 ' + JSON.stringify(out1)); }
        if (k === 'metal' && sim.t >= 12 - 1e-6) { const q = pcA[12], ids = []; for (let i = 0; i < n; i++) if (pcA[i] === q) ids.push(i);
          let M = 0; const xc = [0, 0, 0], vc = [0, 0, 0]; for (const i of ids) { const m = sim.m[i]; M += m; for (let j = 0; j < 3; j++) { xc[j] += m * sim.p[i * 3 + j]; vc[j] += m * sim.v[i * 3 + j]; } }
          for (let j = 0; j < 3; j++) { xc[j] /= M; vc[j] /= M; }
          const Lm = [0, 0, 0], I = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
          for (const i of ids) { const m = sim.m[i], r = [0, 1, 2].map(j => sim.p[i * 3 + j] - xc[j]), u = [0, 1, 2].map(j => sim.v[i * 3 + j] - vc[j]);
            Lm[0] += m * (r[1] * u[2] - r[2] * u[1]); Lm[1] += m * (r[2] * u[0] - r[0] * u[2]); Lm[2] += m * (r[0] * u[1] - r[1] * u[0]);
            const r2 = r[0] * r[0] + r[1] * r[1] + r[2] * r[2]; for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) I[a][b] += m * ((a === b ? r2 : 0) - r[a] * r[b]); }
          const det = I[0][0] * (I[1][1] * I[2][2] - I[1][2] * I[2][1]) - I[0][1] * (I[1][0] * I[2][2] - I[1][2] * I[2][0]) + I[0][2] * (I[1][0] * I[2][1] - I[1][1] * I[2][0]);
          const inv = [[I[1][1] * I[2][2] - I[1][2] * I[2][1], I[0][2] * I[2][1] - I[0][1] * I[2][2], I[0][1] * I[1][2] - I[0][2] * I[1][1]], [I[1][2] * I[2][0] - I[1][0] * I[2][2], I[0][0] * I[2][2] - I[0][2] * I[2][0], I[0][2] * I[1][0] - I[0][0] * I[1][2]], [I[1][0] * I[2][1] - I[1][1] * I[2][0], I[0][1] * I[2][0] - I[0][0] * I[2][1], I[0][0] * I[1][1] - I[0][1] * I[1][0]]];
          const om = [0, 1, 2].map(a => (inv[a][0] * Lm[0] + inv[a][1] * Lm[1] + inv[a][2] * Lm[2]) / det);
          const h = i => sim.p[i * 3 + 1] - (sim.r[i] - so(i)) - ELEV;
          const pick = ids.filter(i => ['HF', 'HR', 'HB', 'HTR'].includes(def.nodes[i].tag)), cont = ids.filter(i => h(i) < 0.01);
          const nv = i => ({ id: def.nodes[i].tag + '#' + i, v: [0, 1, 2].map(j => +sim.v[i * 3 + j].toFixed(5)), y: +h(i).toFixed(4) });
          console.log('S2 ' + JSON.stringify({ f, t: +sim.t.toFixed(4), piece: q, n: ids.length, M: +M.toFixed(2), xc: xc.map(x => +x.toFixed(4)), vc: vc.map(x => +x.toFixed(5)), om: om.map(x => +x.toFixed(5)), pick: pick.map(nv), cont: cont.map(nv) })); }
      }
`;
s = s.replace(A, A + hook);
s = s.replace('out.standins = standins(k, def, bug);', 'out.standins = [];');
fs.writeFileSync(process.argv[3], s);
