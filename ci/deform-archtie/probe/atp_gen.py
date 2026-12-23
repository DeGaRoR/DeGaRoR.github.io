import sys, re
# Makes the TAKEUP probe from a COPY of tools/_tow_check.js (no edit in the tree): its loader, world and launch(),
# with measuring and perturbation hooks added; the tree's modules are required by absolute path (TOW_TOOLS).
src = open(sys.argv[1]).read(); out = sys.argv[2]
head = src[:src.index("// one launch:")]
head = head.replace("'use strict';", "'use strict';\nconst TOOLS = process.env.TOW_TOOLS;")
head = head.replace("path.join(__dirname, '..')", "path.join(TOOLS, '..')")
head = head.replace("const T = __dirname, src = fs.readFileSync(path.join(__dirname, 'arch_fly.js')", "const T = TOOLS, src = fs.readFileSync(path.join(TOOLS, 'arch_fly.js')")
head = head.replace("JSON.stringify(__dirname)", "JSON.stringify(TOOLS)")
head = head.replace("path.join(__dirname, 'fixtures'", "path.join(TOOLS, 'fixtures'")
head = re.sub(r"require\('\./([^']+)'\)", lambda m: "require(TOOLS + '/" + m.group(1) + "')", head)
assert "__dirname" not in head.replace("/__dirname/g", ""), [l for l in head.split('\n') if '__dirname' in l]
L = src[src.index("const TAKEUP_V = 10;"):src.index("// ---- LAUNCH + GLIDE ----")]
# (iii) the tail-tip node: the node farthest aft along the body's x axis from the CG, at the placement; +tailKg on sim.m
L = L.replace("const sim = C.makeSim(def, W); sim.reset(0);",
  "const sim = C.makeSim(def, W); sim.reset(0); const addTail = () => { if (!o.tailKg) return; const c0 = sim.cgPos(), x0 = sim.axes()[0]; let best = -1e9, ti = -1; for (let i = 0; i < sim.n; i++) { const s = -((sim.p[i*3]-c0[0])*x0[0] + (sim.p[i*3+1]-c0[1])*x0[1] + (sim.p[i*3+2]-c0[2])*x0[2]); if (s > best) { best = s; ti = i; } } sim.m[ti] += o.tailKg; o.tailNode = ti; o.tailBack = best; o.tailM = sim.m[ti]; };", 1)
L = L.replace("C.placeAtLineup(sim, aH, { x: P0.x, z: P0.z, hdg }, W, def.refs); for (let i = 0; i < 120; i++) sim.step(1 / 60);\n  let xA",
  "C.placeAtLineup(sim, aH, { x: P0.x, z: P0.z, hdg }, W, def.refs); addTail(); for (let i = 0; i < 120; i++) sim.step(1 / 60);\n  let xA", 1)
L = L.replace("hdg += Math.PI; C.placeAtLineup(sim, aH, { x: P0.x, z: P0.z, hdg }, W, def.refs);",
  "hdg += Math.PI; C.placeAtLineup(sim, aH, { x: P0.x, z: P0.z, hdg }, W, def.refs); if (o.tailKg) sim.m[o.tailNode] -= o.tailKg; addTail();", 1)
pre = """  const dt = 1 / 60;
  if (o.delay) { for (let k = 0; k < o.delay; k++) { sim.step(dt); car.step(dt); } }
  { const A0 = sim.axes(), x0 = A0[0], z0 = A0[2], c0 = sim.cgPos(); R.bank0 = -Math.asin(Math.max(-1, Math.min(1, z0[1]))) * 57.3; R.pitch0pre = -Math.asin(Math.max(-1, Math.min(1, x0[1]))) * 57.3;
    let bR = -1e9, bL = 1e9, iR = -1, iL = -1; for (let i = 0; i < sim.n; i++) { const s = (sim.p[i*3]-c0[0])*z0[0] + (sim.p[i*3+1]-c0[1])*z0[1] + (sim.p[i*3+2]-c0[2])*z0[2]; if (s > bR) { bR = s; iR = i; } if (s < bL) { bL = s; iL = i; } }
    const ht = i => sim.p[i*3+1] - W.terrainH(sim.p[i*3], sim.p[i*3+2]);
    R.tipR = { i: iR, h: ht(iR), s: bR }; R.tipL = { i: iL, h: ht(iL), s: bL }; R.bmax = 0; R.bmin = 0;
    R.lowR = { h: 1e9 }; R.lowL = { h: 1e9 }; for (let i = 0; i < sim.n; i++) { const s = (sim.p[i*3]-c0[0])*z0[0] + (sim.p[i*3+1]-c0[1])*z0[1] + (sim.p[i*3+2]-c0[2])*z0[2], h = ht(i); if (s > 0.5 * bR && h < R.lowR.h) R.lowR = { i, h, s }; if (s < 0.5 * bL && h < R.lowL.h) R.lowL = { i, h, s }; } }
"""
L = L.replace("  const dt = 1 / 60;\n", pre, 1)
L = L.replace("if (handed) ap.update(dt); else hands(tow, dt);", "if (handed) ap.update(dt); else if (!(o.skipHands && fr < o.skipHands)) hands(tow, dt);", 1)
L = L.replace("Rn.pMin = Math.min(Rn.pMin, pi);", "{ const sb = -Math.asin(Math.max(-1, Math.min(1, zR[1]))) * 57.3; R.bmax = Math.max(R.bmax, sb); R.bmin = Math.min(R.bmin, sb); } Rn.pMin = Math.min(Rn.pMin, pi);", 1)
for k in ["o.delay", "o.skipHands", "R.bmax = Math.max", "addTail(); for (let i", "sim.m[o.tailNode] -= o.tailKg"]:
    assert k in L, k
main = r"""
const KEY = 'archaeopteryx', ARC = DS.ARCHETYPES.find(x => x.key === KEY), K0 = ARC.over.cage.stTieK;
const setK = k => { ARC.over.cage.stTieK = k; delete JOINED[KEY]; };
const g = (x, n = 2) => (x == null ? '-' : (+x).toFixed(n));
function line(label, k, o) {
  o = Object.assign({ key: KEY, T: 25, after: 1 }, o || {}); setK(k); const R = launch(o);
  const down = R.tipR.h < R.tipL.h ? 'right' : 'left';
  const runSide = Math.abs(R.bmax) >= Math.abs(R.bmin) ? 'right' : 'left';
  const s = [label.padEnd(30), 'stTieK ' + String(k).padEnd(4),
    'bank0 ' + g(R.bank0, 2), 'pitch0 ' + g(R.pitch0pre, 2) + ' (gate pitch0 ' + g(R.pitch0, 2) + ')',
    'tip down at rest: ' + down + ' (outermost nodes: R ' + g(R.tipR.h, 3) + ' m up at ' + g(R.tipR.s, 2) + ' m out, L ' + g(R.tipL.h, 3) + ' m up at ' + g(-R.tipL.s, 2) + ' m out; lowest node of each outer half-wing: R ' + g(R.lowR.h, 3) + ' m at ' + g(R.lowR.s, 2) + ' m out, L ' + g(R.lowL.h, 3) + ' m at ' + g(-R.lowL.s, 2) + ' m out; on the ground (node centre <= 1 cm): R ' + (R.lowR.h <= 0.01 ? 'yes' : 'no') + ', L ' + (R.lowL.h <= 0.01 ? 'yes' : 'no') + ')',
    'up.bank ' + g(R.up.bank, 2), 'up.down ' + g(Math.max(0, R.up.down), 2), 'run.bank ' + g(R.run.bank, 2),
    'run: ' + runSide + ' wing down (signed +' + g(R.bmax, 2) + ' / ' + g(R.bmin, 2) + ')',
    'lift ' + (R.lift ? g(R.lift.t, 2) + ' s / ' + g(R.lift.V, 2) + ' m/s' : 'none in 25 s'),
    'TAKEUP ' + ((R.up.down > 5 || R.up.bank > 5 || R.bad) ? 'FAILED' : 'ok') + (R.bad ? ' (sim bad)' : '')];
  if (o.tailKg) s.push('tail node ' + o.tailNode + ' (' + g(o.tailBack, 3) + ' m aft of the CG on the body x axis; its m now ' + g(o.tailM, 4) + ' kg)');
  console.log(s.join(' | '));
  return R;
}
console.log('# the card row stTieK as built at this SHA: ' + K0 + '; bank + = the right wing down (tow.js sign)');
const want = (process.argv[2] || 'a,b').split(',');
if (want.includes('a')) for (const k of [1, 1.5, 2, 3, 5, 10]) line('a) sweep', k);
if (want.includes('t')) for (const k of [1, 10]) line('b-iii) +0.05 kg tail tip', k, { tailKg: 0.05 });
if (want.includes('b')) for (const k of [1, 10]) {
  line('b) base', k);
  line('b-i) start delayed 1 frame', k, { delay: 1 });
  line('b-ii) hands/runner +1 frame', k, { skipHands: 1 });
  line('b-iii) +0.05 kg tail tip', k, { tailKg: 0.05 });
}
"""
open(out, 'w').write(head + L + main)
