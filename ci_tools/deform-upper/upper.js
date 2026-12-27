// A0 27 Dec, MOUNT-2's honest upper row: a wing engine's mount in a crash where a real engine would leave. Per card, its
// certificate stamped, damage on, power off, on the flat world (elev 300) - the wing into a trunk (r 0.3 m) at the engine's
// own span station and at 0.75 of the semi-span, and a CARTWHEEL (banked 40 deg about the heading, 1.5 m up, sinking
// 4 m/s: the low wingtip digs), each at 45 and 60 m/s. Reads, in time: the first break on the ENGINE SIDE (a member with an
// end on an ENG / MNT / CGE node), the first WING break (cls wing), the first groups, and whether an engine left (every
// member on its ENG node broken). Run from flyDiy: node upper.js <card.json>...
const path = require('path');
const L = require(path.resolve('tools/_treecrash_lib.js')), C = L.core(), LB = require(path.resolve('tools/_load_build.js'));
const SPEEDS = [45, 60], SECS = 4;
for (const f of process.argv.slice(2)) {
  const d0 = C.buildGen(LB.loadBuild(path.resolve(f)).spec);
  const cert = C.genCertify(d0, { world: null });
  const tg = i => String(d0.nodes[i].tag || '');
  const engSide = bi => { const b = d0.beams[bi]; return /^(ENG|MNT|CGE)/.test(tg(b.a)) || /^(ENG|MNT|CGE)/.test(tg(b.b)); };
  // the engine's mass sits on its CGE node (the row's CG) when it has one, on the ENG node otherwise: an engine LEFT when every
  // member on that node is broken
  const cge = [], engNodes = []; d0.nodes.forEach((n, i) => { if (/^CGE/.test(tg(i))) cge.push(i); if (/^ENG/.test(tg(i))) engNodes.push(i); });
  const massNodes = cge.length ? cge : engNodes;
  const onNode = massNodes.map(i => d0.beams.map((b, bi) => (b.a === i || b.b === i) ? bi : -1).filter(x => x >= 0));
  let zEng = 0; for (const i of engNodes) zEng = Math.max(zEng, Math.abs(d0.nodes[i].p[2]));
  let semi = 0; for (const n of d0.nodes) semi = Math.max(semi, Math.abs(n.p[2]));
  console.log('CARD ' + path.basename(f) + ' | engine station z ' + zEng.toFixed(2) + ' m, semi-span ' + semi.toFixed(2) + ' m, ENG nodes ' + engNodes.length);
  const cases = [];
  for (const V of SPEEDS) {
    cases.push({ name: 'trunk at the engine  ' + V + ' m/s', V, off: zEng });
    cases.push({ name: 'trunk at 0.75 semi   ' + V + ' m/s', V, off: 0.75 * semi });
    cases.push({ name: 'cartwheel 40 deg      ' + V + ' m/s', V, wheel: true });
  }
  for (const k of cases) try {
    const d = Object.assign({}, d0, { params: Object.assign({}, d0.params, { damage: true }) }); d.cert = cert;
    const elev = 300, { W, TH, strip } = L.flatWorld(elev), sim = C.makeSim(d, W);
    sim.reset(0);
    const fx = Math.cos(strip.hdg), fz = Math.sin(strip.hdg);
    if (k.wheel) {
      C.placeAtAerodrome(sim, Object.assign({}, strip, { elev, spawnElev: elev + 1.5 }));
      // roll the whole frame 40 deg about the heading through its CG (Rodrigues), the left wing low
      const c = sim.cgPos(), a = 40 * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), ax = [fx, 0, fz];
      for (let i = 0; i < sim.n; i++) {
        const r = [sim.p[i*3] - c[0], sim.p[i*3+1] - c[1], sim.p[i*3+2] - c[2]];
        const dt = ax[0] * r[0] + ax[1] * r[1] + ax[2] * r[2];
        const cr = [ax[1] * r[2] - ax[2] * r[1], ax[2] * r[0] - ax[0] * r[2], ax[0] * r[1] - ax[1] * r[0]];
        for (let q = 0; q < 3; q++) sim.p[i*3+q] = c[q] + r[q] * ca + cr[q] * sa + ax[q] * dt * (1 - ca);
      }
      let lo = Infinity; for (let i = 0; i < sim.n; i++) lo = Math.min(lo, sim.p[i*3+1]);
      const lift = elev + 0.3 - lo; for (let i = 0; i < sim.n; i++) sim.p[i*3+1] += lift;   // the low tip 0.3 m over the ground
      for (let i = 0; i < sim.n; i++) { sim.v[i*3] = k.V * fx; sim.v[i*3+1] = -4; sim.v[i*3+2] = k.V * fz; }
    } else {
      if (sim.stance) sim.stance();
      C.placeAtAerodrome(sim, Object.assign({}, strip, { elev, spawnElev: elev }));
      for (let fr = 0; fr < 120; fr++) sim.step(1 / 60);
      for (let i = 0; i < sim.n; i++) { sim.v[i*3] = k.V * fx; sim.v[i*3+2] = k.V * fz; }
      const c0 = sim.cgPos(), D = 6;
      for (const side of [1]) TH.set('fill:test', [c0[0] + fx * D - fz * side * k.off, c0[2] + fz * D + fx * side * k.off, elev, 0.3, elev + 10.05]);
    }
    sim.ctl.thr = 0;
    let tEng = null, tWing = null, engBi = -1, wingBi = -1, left = [], bad = false;
    for (let fr = 0; fr < SECS * 60; fr++) {
      sim.step(1 / 60);
      let fin = true; for (let i = 0; i < sim.p.length; i++) if (!Number.isFinite(sim.p[i])) { fin = false; break; }
      if (!fin) { bad = true; break; }
      const D = sim.damage();
      for (const bi of D.broken) {
        if (tEng === null && engSide(bi)) { tEng = sim.t; engBi = bi; }
        if (tWing === null && sim.beams[bi].cls === 'wing') { tWing = sim.t; wingBi = bi; }
      }
      onNode.forEach((list, j) => { if (left.indexOf(j) < 0 && list.length && list.every(bi => sim.beams[bi].broken)) left.push(j); });
    }
    const D = sim.damage(), nm = bi => bi < 0 ? '' : ' ' + tg(d0.beams[bi].a) + '-' + tg(d0.beams[bi].b);
    const grp = (D.groups || []).slice(0, 5).map(g => g.key + '@' + g.t.toFixed(2)).join(' ');
    console.log('  ' + k.name + ' | breaks ' + String(D.breaks).padStart(3) + ' yields ' + String(D.yields).padStart(6) +
      ' | engine side ' + (tEng === null ? 'never' : tEng.toFixed(2) + ' s' + nm(engBi)) + ' | wing ' + (tWing === null ? 'never' : tWing.toFixed(2) + ' s' + nm(wingBi)) +
      ' | engines left ' + left.length + '/' + massNodes.length + (bad ? ' | NOT FINITE' : '') + ' | groups ' + (grp || 'none'));
  } catch (e) { console.log('  ' + k.name + ' | CRASHED (red, never zero): ' + String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')); process.exitCode = 1; }
}
