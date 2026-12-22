// ci/deform-w4-fleetroot/fleetroot_probe.js - a node PROBE (no gate) on master 8dec759d6: per build (A) the tail - stab
// height, drawn, stabOnFin, the lowest elastic mode; (B) the wing root on OWN caps (the bench, no certificate);
// (C) the fin junction - its root ties' own caps and loads at 1 g, in a 25 m/s parked side wind, in the certificate's drops,
// against the belly. Run from flyDiy/ (built):  node <path>/fleetroot_probe.js <keys.txt> <shard> <nShards> <out.jsonl>
// The core: tools/flight_core.js compiled IN MEMORY, unchanged (no edits: compiled so the freshness check is skipped the
// same way as the other probes). Nothing on disk is changed.
// RULES (so they can be checked):
//  stabY = the y of the stab's root front node (the HF node of smallest |z|); TPT = the node tagged TPT; stabOnFin as
//   61_gen_frame.js 2905: !!tail.drawn && (stabY - TPT.y) > 0.15.
//  the lowest elastic mode: free, K = the axial springs (kTrue ?? k) + the cluster lin blocks, M = node masses, dense
//   eigen-solve of M^-1/2 K M^-1/2 (as ls4b); near-zero = lambda < 1e-9 lambda_max; Hz = sqrt(lambda) / 2 pi.
//   EMPENNAGE: at least 4 of the mode's 5 largest-amplitude nodes are tagged HF/HR/HB/HTL/HTR/VF/VR/VX/FIN/TPT/TPB.
//  (B) the bench: genCertBench at 1 / 2 / 3 g on genLoadStatic's system (genCertSystem, kTrue, the bench's pins and pose),
//   solved by genCertForces; caps fu (tension) / fc0 (compression) of a damage-on sim with cert null; per g from 1 g and
//   the highest of 3 / 2 g that converged (conv < 1e-3; 3 g if neither); g at cap linear from that pair; wing = cls 'wing'.
//  (C) THE FIN ROOT TIES: every member with one end tagged VF / VR / VX on the fin's ROW 0 (y within 1 mm of the lowest VF
//   node's y, per fin = per distinct z of its VF nodes, rounded to 1 cm) and the other end NOT tagged VF/VR/VX/FIN/HF/HR/
//   HB/HTL/HTR (the fuselage's: TPT, TPB, the last ring's and the ring before's tops - 61_gen_frame.js 3008-3022).
//   THE CUT 'caps': the fin cluster's dmg (61_gen_frame.js 151-167): Acap, d, mat; its side-bending limit as 30_solver
//   computes it: Mu = 1.15 GEN_CRASH[mat].tu Acap d (Mv = the same with s = |front - rear root|; T = Mv / sqrt 3).
//   THE BELLY: the fuselage members with BOTH ends on the bottom nodes of stations 1 and 2 (tags S1BL S1BR S2BL S2BR: the
//   bay from the firewall ring to the next ring - the cabin's floor on the builds looked at, Cub and PC-6).
//   THE TAIL BENCH (for (i) and (ii)): the wing bench pins the whole fuselage and the tail, so the fin's loads are solved
//   on a system of their own: genCertSystem (kTrue, the clusters' lin blocks, the def's own geometry) with EVERY node
//   pinned except the tail's (tags HF HR HB HTL HTR VF VR VX FIN TPT TPB) and the last two fuselage rings' (S<L>*,
//   S<L-1>*, L the highest station index) - the fin, the stab and the cone's last bay hang free off the fuselage ahead.
//   (i) 1 g: each free node's own weight m x 9.81 down (-y). (ii) THE WIND: q = 0.5 x 1.225 x 25^2 = 382.8 Pa on the fin's
//   side area - spec.tail.Sv when the build states it (the builder's own vertical-tail area), else the polygon of its VF
//   nodes up, the apex, its VR nodes down, in x-y (both are reported) - lumped equally on the four nodes (VF, VR, VX, VX2)
//   of the fin row nearest the polygon's centroid height, +z. Each root tie's force over its own cap, and the root moment
//   F x (centroid y - row 0 y) against the cut's Mu (the damage layer judges the fin by that cut: the fin's cluster spans
//   its root, so the projection carries part of the load across it beside the ties).
//   THE DROPS: cert.cases[name].t / .c for every case named drop* (the certificate's own drop cases; each member's peak
//   at limit), each over the member's own cap (t / fu, c / fc0); the fin root's largest share and the belly's largest
//   share in the same case; "fin root before the belly" when the fin root's share is the larger.
'use strict';
const path = require('path'), fs = require('fs'), Module = require('module');
const ROOT = process.cwd(), T = path.join(ROOT, 'tools');
const LB = require(path.join(T, '_load_build.js'));
const [KEYS, shard, nSh, OUT] = [process.argv[2], +process.argv[3], +process.argv[4], process.argv[5]];
const KL = fs.readFileSync(KEYS, 'utf8').trim().split('\n').map(l => { const s = l.indexOf(' '); return { i: +l.slice(0, s), key: l.slice(s + 1) }; });
const src = fs.readFileSync(path.join(T, 'flight_core.js'), 'utf8');
const fn = path.join(T, 'flight_core_fleetroot'); const m = new Module(fn, module); m.filename = fn; m.paths = Module._nodeModulePaths(T); m._compile(src, fn);
const C = m.exports;
const kT = b => (b.kTrue != null ? b.kTrue : b.k);
const clsOf = b => b.cls || (b.gear ? 'gear' : 'chassis');
const tagOf = (def, b) => b.a + '(' + (def.nodes[b.a].tag || '-') + ')-' + b.b + '(' + (def.nodes[b.b].tag || '-') + ')';
const EMP = /^(HF|HR|HB|HTL|HTR|VF|VR|VX|FIN|TPT|TPB)$/, FINT = /^(VF|VR|VX)$/, NOTFUS = /^(VF|VR|VX|FIN|HF|HR|HB|HTL|HTR)$/, BELLY = /^S[12]B[LR]$/;
// eigSym(A, n): ls4b's Householder + QL (copied from ci/deform-w4-ls4b/ls4b_probe.js)
function eigSym(A, n) {
  const a = []; for (let i = 0; i < n; i++) a.push(Float64Array.from(A.subarray(i * n, i * n + n)));
  const d = new Float64Array(n), e = new Float64Array(n);
  for (let i = n - 1; i > 0; i--) {
    const l = i - 1; let h = 0, scale = 0;
    if (l > 0) {
      for (let k = 0; k <= l; k++) scale += Math.abs(a[i][k]);
      if (scale === 0) e[i] = a[i][l];
      else {
        for (let k = 0; k <= l; k++) { a[i][k] /= scale; h += a[i][k] * a[i][k]; }
        let F = a[i][l]; const g = F >= 0 ? -Math.sqrt(h) : Math.sqrt(h);
        e[i] = scale * g; h -= F * g; a[i][l] = F - g; F = 0;
        for (let j = 0; j <= l; j++) {
          a[j][i] = a[i][j] / h; let g2 = 0;
          for (let k = 0; k <= j; k++) g2 += a[j][k] * a[i][k];
          for (let k = j + 1; k <= l; k++) g2 += a[k][j] * a[i][k];
          e[j] = g2 / h; F += e[j] * a[i][j];
        }
        const hh = F / (h + h);
        for (let j = 0; j <= l; j++) { const F2 = a[i][j]; const g3 = e[j] - hh * F2; e[j] = g3;
          for (let k = 0; k <= j; k++) a[j][k] -= (F2 * e[k] + g3 * a[i][k]); }
      }
    } else e[i] = a[i][l];
    d[i] = h;
  }
  d[0] = 0; e[0] = 0;
  for (let i = 0; i < n; i++) {
    const l = i - 1;
    if (d[i]) for (let j = 0; j <= l; j++) { let g = 0; for (let k = 0; k <= l; k++) g += a[i][k] * a[k][j]; for (let k = 0; k <= l; k++) a[k][j] -= g * a[k][i]; }
    d[i] = a[i][i]; a[i][i] = 1;
    for (let j = 0; j <= l; j++) a[j][i] = a[i][j] = 0;
  }
  for (let i = 1; i < n; i++) e[i - 1] = e[i];
  e[n - 1] = 0;
  for (let l = 0; l < n; l++) {
    let iter = 0, m;
    do {
      for (m = l; m < n - 1; m++) { const dd = Math.abs(d[m]) + Math.abs(d[m + 1]); if (Math.abs(e[m]) <= 1e-15 * dd) break; }
      if (m !== l) {
        if (iter++ === 60) throw new Error('tqli: too many iterations');
        let g = (d[l + 1] - d[l]) / (2 * e[l]), r = Math.hypot(g, 1);
        g = d[m] - d[l] + e[l] / (g + (g >= 0 ? Math.abs(r) : -Math.abs(r)));
        let s = 1, c = 1, p = 0, i;
        for (i = m - 1; i >= l; i--) {
          let F = s * e[i]; const b = c * e[i];
          e[i + 1] = (r = Math.hypot(F, g));
          if (r === 0) { d[i + 1] -= p; e[m] = 0; break; }
          s = F / r; c = g / r; g = d[i + 1] - p; r = (d[i] - g) * s + 2 * c * b; d[i + 1] = g + (p = s * r); g = c * r - b;
          for (let k = 0; k < n; k++) { F = a[k][i + 1]; a[k][i + 1] = s * a[k][i] + c * F; a[k][i] = c * a[k][i] - s * F; }
        }
        if (r === 0 && i >= l) continue;
        d[l] -= p; e[l] = g; e[m] = 0;
      }
    } while (m !== l);
  }
  const idx = Array.from({ length: n }, (_, i) => i).sort((x, y) => d[x] - d[y]);
  return { val: idx.map(i => d[i]), vec: idx.map(i => { const v = new Float64Array(n); for (let k = 0; k < n; k++) v[k] = a[k][i]; return v; }) };
}

function lowest(def) {
  const S = C.genCertSystem(def, { kOf: kT, sub: def.params.substepsTrue || def.params.substeps, free: true });
  const n = def.nodes.length, N = S.N, dof = S.dof, X = S.X, K = new Float64Array(N * N);
  def.beams.forEach(b => { const k = kT(b); if (!(k > 0)) return;
    let ex = X[b.b * 3] - X[b.a * 3], ey = X[b.b * 3 + 1] - X[b.a * 3 + 1], ez = X[b.b * 3 + 2] - X[b.a * 3 + 2];
    const L = Math.hypot(ex, ey, ez) || 1e-9; const e = [ex / L, ey / L, ez / L];
    for (const [ia, ib, sg] of [[b.a, b.a, 1], [b.b, b.b, 1], [b.a, b.b, -1], [b.b, b.a, -1]])
      for (let r = 0; r < 3; r++) { const dr = dof[ia * 3 + r]; if (dr < 0) continue; for (let c = 0; c < 3; c++) { const dc = dof[ib * 3 + c]; if (dc >= 0) K[dr * N + dc] += sg * k * e[r] * e[c]; } } });
  for (const Tb of S.lin) { const { idx, Kc } = Tb, m3 = idx.length;
    for (let p = 0; p < m3; p++) { const dr = dof[idx[p]]; if (dr < 0) continue; for (let q = 0; q < m3; q++) { const dc = dof[idx[q]]; if (dc >= 0) K[dr * N + dc] += Kc[p * m3 + q]; } } }
  const mOf = new Float64Array(N); for (let i = 0; i < n * 3; i++) if (dof[i] >= 0) mOf[dof[i]] = def.nodes[(i / 3) | 0].m;
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) K[r * N + c] /= Math.sqrt(mOf[r] * mOf[c]);
  const E = eigSym(K, N), tol = 1e-9 * E.val[N - 1], zero = E.val.filter(v => v < tol).length, v = E.vec[zero], amp = new Float64Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < 3; j++) { const d = dof[i * 3 + j]; if (d >= 0) { const u = v[d] / Math.sqrt(mOf[d]); s += u * u; } } amp[i] = Math.sqrt(s); }
  const top = Array.from(amp.keys()).sort((a, b) => amp[b] - amp[a]).slice(0, 5);
  const nEmp = top.filter(i => EMP.test(def.nodes[i].tag || '')).length;
  return { N, zero, lam: E.val[zero], hz: Math.sqrt(Math.max(0, E.val[zero])) / (2 * Math.PI), top: top.map(i => i + '(' + (def.nodes[i].tag || '-') + ')'), empennage: nEmp >= 4, nEmp };
}
for (let q = 0; q < KL.length; q++) {
  if (q % nSh !== shard) continue;
  const { i, key } = KL[q], h = key.indexOf('#'), file = h >= 0 ? key.slice(0, h) : key, patchKey = h >= 0 ? key.slice(h + 1) : null;
  const row = { i, key }; const t0 = Date.now();
  try {
    const lb = LB.loadBuild(file, patchKey ? { patch: LB.VALIDATED[patchKey].patch } : undefined);
    const def = C.buildGen(C.genMigrateSpec(lb.spec));
    row.name = lb.name; row.nb = def.beams.length; row.nn = def.nodes.length;
    const nd = def.nodes, tg = j => nd[j].tag || '-', tl = def.spec.tail || {};
    // ---- (A) ----
    const iTPT = nd.findIndex(x => x.tag === 'TPT');
    let iHF = -1; nd.forEach((x, j) => { if (x.tag === 'HF' && (iHF < 0 || Math.abs(x.p[2]) < Math.abs(nd[iHF].p[2]))) iHF = j; });
    const A = { type: tl.type || null, stabH: tl.stabH != null ? tl.stabH : null, drawn: tl.drawn != null ? tl.drawn : null };
    if (iTPT >= 0 && iHF >= 0) { A.stabY = nd[iHF].p[1]; A.tptY = nd[iTPT].p[1]; A.dy = A.stabY - A.tptY; A.stabOnFin = !!tl.drawn && A.dy > 0.15; A.raisedNoDrawn = A.dy > 0.15 && !tl.drawn; }
    const t1 = Date.now(); try { A.mode = lowest(def); } catch (e) { A.modeErr = String(e.message || e); } A.modeMs = Date.now() - t1;
    row.A = A;
    // ---- (B) ----
    const b0 = C.genCertBench(def, 0); let SY = null; const sys = () => SY || (SY = C.genCertSystem(def, { kOf: kT, sub: def.params.substepsTrue || def.params.substeps, pinned: b0.pinned, pos: b0.pos }));
    const DSo = C.makeSim(Object.assign({}, def, { cert: null, params: Object.assign({}, def.params, { damage: true }) }), null); DSo.reset(0);
    const fu = bi => DSo.beams[bi].fu, fc = bi => DSo.beams[bi].fc0;
    const st = C.genLoadStations(def, 0), semi = st && st.length ? Math.abs(nd[st[st.length - 1].f].p[2]) : null;
    const sol = {}; for (const nz of [1, 2, 3]) sol[nz] = C.genCertForces(sys, C.genCertBench(def, nz).F);
    const HI = sol[3].conv < 1e-3 ? 3 : (sol[2].conv < 1e-3 ? 2 : 3);
    const B = { conv: [1, 2, 3].map(z => ({ nz: z, conv: sol[z].conv, iters: sol[z].iters })), pair: '1-' + HI, semi };
    let best = null;
    def.beams.forEach((b, bi) => { if (clsOf(b) !== 'wing') return;
      const F1 = sol[1][bi], per = (sol[HI][bi] - F1) / (HI - 1), cap = per >= 0 ? fu(bi) : fc(bi); if (!(per !== 0) || !(cap > 0) || !isFinite(cap)) return;
      const g = 1 + (Math.sign(per) * cap - F1) / per; if (!(g > 0)) return;
      if (!best || g < best.g) best = { bi, g, per, cap, F1 }; });
    if (best) { const b = def.beams[best.bi]; B.first = { bi: best.bi, tags: tagOf(def, b), seam: b.seam || null, A_mm2: b.A * 1e6, kNg: best.per / 1000, cap_kN: best.cap / 1000, g: best.g, eta: semi ? Math.abs(0.5 * (nd[b.a].p[2] + nd[b.b].p[2])) / semi : null }; }
    row.B = B;
    // ---- certificate (for the limit and the drops) ----
    const t2 = Date.now(); const cert = C.genCertify(def); row.certMs = Date.now() - t2;
    row.limit = cert.limit; row.ult = cert.ult; row.dropNz = cert.dropNz;
    // ---- (C) ----
    const Cc = {};
    const vf = nd.map((x, j) => j).filter(j => tg(j) === 'VF');
    const fins = {}; for (const j of vf) { const z = Math.round(nd[j].p[2] * 100) / 100; (fins[z] = fins[z] || []).push(j); }
    Cc.fins = [];
    const stIdx = nd.map(x => { const mm = /^S(\d+)[TB][LR]$/.exec(x.tag || ''); return mm ? +mm[1] : -1; }), Lst = Math.max(...stIdx);
    const tpin = new Uint8Array(nd.length); let nFree = 0;
    nd.forEach((x, j) => { const free = EMP.test(tg(j)) || (stIdx[j] >= 0 && stIdx[j] >= Lst - 1); tpin[j] = free ? 0 : 1; if (free) nFree++; });
    let TS = null; const tsys = () => TS || (TS = C.genCertSystem(def, { kOf: kT, sub: def.params.substepsTrue || def.params.substeps, pinned: tpin }));
    const Fg = new Float64Array(nd.length * 3); nd.forEach((x, j) => { if (!tpin[j]) Fg[j * 3 + 1] = -9.81 * (x.m || 0); });
    const sg = C.genCertForces(tsys, Fg);
    Cc.tailBench = { lastStation: Lst, free: nFree, g1conv: sg ? sg.conv : null, g1iters: sg ? sg.iters : null };
    const isRoot = new Set();
    for (const [z, list] of Object.entries(fins)) {
      const y0 = Math.min(...list.map(j => nd[j].p[1]));
      const zf = +z, near = j => Math.abs(nd[j].p[2] - zf) < 0.6;   // this fin's VR/VX nodes (VX at +- half the fin's thickness)
      const row0 = nd.map((x, j) => j).filter(j => FINT.test(tg(j)) && Math.abs(nd[j].p[1] - y0) < 1e-3 && near(j));
      const ties = []; def.beams.forEach((b, bi) => { const ra = row0.includes(b.a), rb = row0.includes(b.b); if (ra === rb) return; const o = ra ? b.b : b.a; if (NOTFUS.test(tg(o))) return; ties.push(bi); isRoot.add(bi); });
      // the side profile: VF up, the apex, VR down
      const vfs = list.slice().sort((a, b) => nd[a].p[1] - nd[b].p[1]);
      const vrs = nd.map((x, j) => j).filter(j => tg(j) === 'VR' && near(j)).sort((a, b) => nd[b].p[1] - nd[a].p[1]);
      let apex = -1, ad = Infinity; nd.forEach((x, j) => { if (tg(j) === 'FIN') { const d = Math.abs(x.p[2] - zf); if (d < ad) { ad = d; apex = j; } } });
      const poly = vfs.concat(apex >= 0 ? [apex] : []).concat(vrs).map(j => [nd[j].p[0], nd[j].p[1]]);
      let a2 = 0, cx = 0, cy = 0; for (let k = 0; k < poly.length; k++) { const [x0, y0p] = poly[k], [x1, y1] = poly[(k + 1) % poly.length], cr = x0 * y1 - x1 * y0p; a2 += cr; cx += (x0 + x1) * cr; cy += (y0p + y1) * cr; }
      const area = Math.abs(a2) / 2; cx /= (3 * a2); cy /= (3 * a2);
      // the row nearest the centroid height: its VF and the VR / VX at the same height
      let jr = vfs[0], dj = Infinity; for (const j of vfs) { const d = Math.abs(nd[j].p[1] - cy); if (d < dj) { dj = d; jr = j; } }
      const yr = nd[jr].p[1], rowN = nd.map((x, j) => j).filter(j => FINT.test(tg(j)) && Math.abs(nd[j].p[1] - yr) < 1e-3 && near(j));
      const qW = 0.5 * 1.225 * 25 * 25, Aw = tl.Sv > 0 ? tl.Sv : area, Fw = qW * Aw;
      const Fv = new Float64Array(nd.length * 3); for (const j of rowN) Fv[j * 3 + 2] += Fw / rowN.length;
      const sw = C.genCertForces(tsys, Fv);
      const cl = (def.clusters || []).find(c => c.cls === 'fin' && c.dmg && c.dmg.kind === 'caps' && c.dmg.part && c.dmg.part.some(p => list.includes(p)));
      let cut = null;
      if (cl) { const D = cl.dmg, R = C.GEN_CRASH[D.mat], fuC = R && R.tu ? 1.15 * R.tu : 0;
        const s = D.lat ? Math.hypot(...[0, 1, 2].map(k => nd[D.lat[1]].p[k] - nd[D.lat[0]].p[k])) : null;
        cut = { mat: D.mat, Acap: D.Acap, d: D.d, s, tu: R && R.tu, Mu: fuC * D.Acap * D.d, Mv: s ? fuC * D.Acap * s : null, T: s ? fuC / Math.sqrt(3) * D.Acap * s : null,
                windM: Fw * (cy - y0) }; cut.windShare = cut.Mu > 0 ? cut.windM / cut.Mu : null; }
      const tieRow = bi => { const b = def.beams[bi], F1 = sg[bi], Fwd = sw[bi], share = F => F >= 0 ? F / fu(bi) : -F / fc(bi);
        return { bi, tags: tagOf(def, b), cls: clsOf(b), seam: b.seam || null, A_mm2: b.A * 1e6, fu_kN: fu(bi) / 1000, fc0_kN: fc(bi) / 1000, F1g_kN: F1 / 1000, s1g: share(F1), Fwind_kN: Fwd / 1000, sWind: share(Fwd) }; };
      Cc.fins.push({ z: zf, y0, nRow0: row0.length, area, cx, cy, Sv: tl.Sv != null ? tl.Sv : null, Awind: Aw, windRowY: yr, windN: rowN.length, Fwind_N: Fw, windConv: sw.conv, windIters: sw.iters, cut, ties: ties.map(tieRow) });
    }
    // the belly
    const belly = []; def.beams.forEach((b, bi) => { if (BELLY.test(tg(b.a)) && BELLY.test(tg(b.b))) belly.push(bi); });
    Cc.belly = belly.map(bi => ({ bi, tags: tagOf(def, def.beams[bi]), fu_kN: fu(bi) / 1000, fc0_kN: fc(bi) / 1000 }));
    // the drops
    const roots = [...isRoot];
    const sh = (cs, bi) => Math.max(cs.t[bi] > 0 ? cs.t[bi] / fu(bi) : 0, cs.c[bi] > 0 ? cs.c[bi] / fc(bi) : 0);
    Cc.drops = [];
    for (const nm of Object.keys(cert.cases || {})) { if (!/^drop/.test(nm)) continue; const cs = cert.cases[nm]; if (!cs || !cs.t) continue;
      let fm = 0, fb = -1, bm = 0, bb = -1; for (const bi of roots) { const s = sh(cs, bi); if (s > fm) { fm = s; fb = bi; } }
      for (const bi of belly) { const s = sh(cs, bi); if (s > bm) { bm = s; bb = bi; } }
      Cc.drops.push({ name: nm, finShare: fm, finBi: fb, finTags: fb >= 0 ? tagOf(def, def.beams[fb]) : null, finLoaded: roots.filter(bi => sh(cs, bi) > 0.01).length,
                      bellyShare: bm, bellyBi: bb, bellyTags: bb >= 0 ? tagOf(def, def.beams[bb]) : null }); }
    row.C = Cc;
  } catch (err) { row.error = String(err && err.stack || err).slice(0, 600); }
  row.ms = Date.now() - t0;
  fs.appendFileSync(OUT, JSON.stringify(row) + '\n');
  console.log(new Date().toISOString() + ' ' + i + ' ' + key + ' ' + (row.error ? 'ERROR ' + row.error.split('\n')[0] : 'mode ' + (row.A.mode ? row.A.mode.hz.toFixed(2) + ' Hz emp ' + row.A.mode.empennage : row.A.modeErr) + ' first wing ' + (row.B.first ? row.B.first.g.toFixed(2) : '-') + ' g fins ' + row.C.fins.length + ' ties ' + row.C.fins.map(f => f.ties.length).join('/')) + ' (' + row.ms + ' ms)');
}
console.log('SHARD-END ' + shard + '/' + nSh);
