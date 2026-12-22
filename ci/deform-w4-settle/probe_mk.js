// builds probe_settle.js from the check's own source: the child path verbatim, plus a diagnostic dump at each measure
const fs = require('fs');
const src = fs.readFileSync(process.argv[2], 'utf8');
let s = src;
const hook = `series.push(row);
        if (f === SECS * 60 - 1 || true) { const DG = { t: +sim.t.toFixed(2), pieces: [] };
          const ang = (i) => { const k = pc[i], a = NF.q, b = NF.PQ; if (!b || b.length < (k + 1) * 4) return null; let d = 0; for (let j = 0; j < 4; j++) d += a[i * 4 + j] * b[k * 4 + j]; return +(2 * Math.acos(Math.min(1, Math.abs(d))) * 180 / Math.PI).toFixed(2); };
          const brk = (i) => P.T.adj[i].filter(bi => D.broken[bi]).length;
          for (const [q, o] of pcs) { const L = [], seen = new Set();
            recs.forEach((R, gi) => { const g = P.groups[gi], ix = R.idx0 || R.idx;
              for (let t = 0; t < R.nt; t++) { if (R.dead && R.dead[t]) continue;
                for (let e = 0; e < 3; e++) { const v = ix[t * 3 + e]; if ((R.vp ? R.vp[v] : 0) !== q) continue; const u = R.rep ? R.rep[v] : v; const key = gi + ':' + u; if (seen.has(key)) continue; seen.add(key);
                  L.push({ gi, v: u, vv: v, y: R.w[v * 3 + 1] - ELEV, held: !!(R.held && R.held[t]) }); } } });
            L.sort((a, b) => a.y - b.y);
            const low = L.slice(0, 10).map(x => { const R = recs[x.gi], g = P.groups[x.gi], K = R.K, nodes = [];
              for (let kk = 0; kk < K; kk++) { const w = R.w2[x.v * K + kk]; if (w === 0) continue; const i = R.wi[x.v * K + kk];
                nodes.push({ i, tag: def.nodes[i].tag || String(i), w: +w.toFixed(3), pc: pc[i], brk: brk(i), ang: ang(i), ny: +(sim.p[i * 3 + 1] - ELEV).toFixed(3) }); }
              return { u: x.v, vv: x.vv, sec: (g.sec || g.key) + (g.layer[x.v] ? ':' + g.layer[x.v] : ''), cls: g.cv[x.v], v: x.v, y: +x.y.toFixed(4), held: x.held, ride: R.ride ? R.ride[x.v] : null, nodes }; });
            const fast = o.ids.map(i => ({ i, tag: def.nodes[i].tag || String(i), sp: Math.hypot(sim.v[i * 3], sim.v[i * 3 + 1], sim.v[i * 3 + 2]), y: sim.p[i * 3 + 1] - ELEV })).sort((a, b) => b.sp - a.sp).slice(0, 5).map(z => ({ tag: z.tag, sp: +z.sp.toFixed(4), y: +z.y.toFixed(3) }));
            DG.pieces.push({ q, label: label(o.ids), n: o.ids.length, core: o.ids.includes(core), cover: o.cover, node: o.node, v: o.v, nverts: L.length, low, fast }); }
          diag[c.id] = DG; }`;
if (!s.includes('series.push(row);')) throw 'no hook';
s = s.replace('series.push(row);', hook);
s = s.replace("const out = { key: k,", "const diag = {}; const out = { key: k,");
s = s.replace('out.standins = standins(k, def, bug);', "out.standins = []; console.log('DIAG ' + JSON.stringify(diag));");
fs.writeFileSync(process.argv[3], s);
