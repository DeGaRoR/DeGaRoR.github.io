const path = require('path'), R = process.cwd(), T = path.join(R, 'tools');
const C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js'));
const MATS = Object.values(C.GEN_MATERIALS).map(m => m && m.phys).filter(p => p && p.E > 0 && p.rho > 0);
const rhoOf = E => { let best = MATS[0], d = 1e99; for (const p of MATS) { const x = Math.abs(Math.log(p.E / E)); if (x < d) { d = x; best = p; } } return best.rho; };
const K = C.GEN_CERT;
for (const f of process.argv.slice(2)) for (const tc of ['harsh', 'reg']) {
  const row = { file: f, tc };
  try {
    K.tailCase = tc;
    const def = C.buildGen(LB.loadBuild(path.join(R, f)).spec);
    row.empty = +def.nodes.reduce((a, n) => a + n.m, 0).toFixed(2);
    const t0 = Date.now(), cert = C.genCertify(def); row.certS = +((Date.now() - t0) / 1000).toFixed(1);
    row.unconv = cert.unconv ? Object.keys(cert.unconv).length : 0;
    const sim = C.makeSim(Object.assign({}, def, { cert: null }));
    const eng = i => /^(ENG|CGE)/.test(def.nodes[i].tag || '');
    let n = 0, nTail = 0, dm = 0, dmTail = 0, worst = [];
    def.beams.forEach((b, bi) => {
      if (b.cls === 'gear' || (eng(b.a) && eng(b.b))) return;
      const s = sim.beams[bi], fu = s.fu, fc = s.fc0;
      if (!(fu < Infinity)) return;
      const aT = 1.5 * K.m * cert.Ft[bi] * (b.seam ? K.uFit : K.uMember), aC = b.tens ? 0 : 1.5 * K.m * cert.Fc[bi] * K.uMember;
      const r = Math.max(fu > 0 ? aT / fu : 0, fc > 0 ? aC / fc : 0);
      if (!(r > 1)) return;
      const L = Math.hypot(...[0, 1, 2].map(k => def.nodes[b.b].p[k] - def.nodes[b.a].p[k])), E = b.A > 0 ? s.k * L / b.A : 0;
      const d = b.A > 0 && E > 0 ? b.A * L * rhoOf(E) * (r - 1) : 0;
      n++; dm += d; if (b.cls === 'tail') { nTail++; dmTail += d; }
      worst.push([bi, def.nodes[b.a].tag + '-' + def.nodes[b.b].tag, b.cls, +r.toFixed(2), cert.names[aT / fu >= aC / fc ? cert.byT[bi] : cert.byC[bi]]]);
    });
    worst.sort((a, b) => b[3] - a[3]);
    Object.assign(row, { n, nTail, dmKg: +dm.toFixed(2), dmTailKg: +dmTail.toFixed(2), worst: worst.slice(0, 5), stick: cert.stick || null });
  } catch (e) { row.err = String(e && e.message || e).slice(0, 200); }
  console.log(JSON.stringify(row));
}
