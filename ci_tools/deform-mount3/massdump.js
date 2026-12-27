// deform-mount3: what the wing engine's bearer would WEIGH at its damage section (A0 27 Dec: "stronger for free would
// be a small lie"). Per card: every member with an end on an ENG / MNT / CGE node, its length from the built nodes, its
// damage section A against the reference tube's 74 mm2 (GEN_RULES' bearer, G179), and the steel the extra section is
// (7850 kg/m3, the 4130 tube) - the mass the build does NOT carry. Run from flyDiy: node massdump.js <card.json>...
const path = require('path'), C = require(path.resolve('tools/flight_core.js')), LB = require(path.resolve('tools/_load_build.js'));
const A_REF = 74e-6, RHO = 7850;
for (const f of process.argv.slice(2)) {
  let d; try { d = C.buildGen(LB.loadBuild(path.resolve(f)).spec); } catch (e) { console.log('MASS ' + path.basename(f) + ' BUILD FAILED ' + e.message); continue; }
  const tg = i => String(d.nodes[i].tag || ''), P = i => d.nodes[i].p;
  let nM = 0, L = 0, extra = 0, maxA = 0;
  for (const b of d.beams) {
    if (!/^(ENG|MNT|CGE)/.test(tg(b.a)) && !/^(ENG|MNT|CGE)/.test(tg(b.b))) continue;
    const p = P(b.a), q = P(b.b), len = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), A = +b.A || 0;
    nM++; L += len; if (A > maxA) maxA = A;
    if (A > A_REF * 1.001) extra += (A - A_REF) * len * RHO;
  }
  let M = 0; for (const nd of d.nodes) M += nd.m;
  console.log('MASS ' + path.basename(f) + ' | bearer members ' + nM + ', ' + L.toFixed(2) + ' m, largest A ' + (maxA * 1e6).toFixed(1) + ' mm2 | steel past the 74 mm2 tube: ' + extra.toFixed(2) + ' kg (the build ' + M.toFixed(1) + ' kg)');
}
