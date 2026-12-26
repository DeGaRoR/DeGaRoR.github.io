// (-2, 26 Dec: genSizeKey guarded - the old core lacks it and the first-yield block CRASHED there, read as no yield; REDS)
// deform-settle (A0 25 Dec, Perf Lead's stepprof-2): does a listed plane YIELD standing on the ground? Per card: built as
// the game loads it, placed on a flat strip (floats: the SEA lane), 600 + 600 frames at 1/60 s, damage on; raw physics
// and with its certificate stamped (as the garage's bench hands the flight). The first member to yield (index, tags,
// class, material, seam, t, its force / yield), the yields and dents after the warm-up, how many of the last 600 frames
// ran armed. Run from flyDiy: node settle.js <card.json>   (one card per process; run.sh loops the official list)
const path = require('path'), C = require(path.resolve('tools/flight_core.js')), LB = require(path.resolve('tools/_load_build.js'));
const L = require(path.resolve('tools/_treecrash_lib.js'));
const f = process.argv[2];
const spec = LB.loadBuild(path.resolve(f)).spec, d0 = C.buildGen(spec);
const hydro = !!(d0.parts && d0.parts.floats), Z = d0.parts.sizing || {};
let cert = null;
const out = [];
for (const mode of ['raw', 'cert']) {
  const d = Object.assign({}, d0, { params: Object.assign({}, d0.params, { damage: true }) });
  if (mode === 'cert') { if (!cert) { const W0 = hydro ? C.makeWorld() : null; cert = C.genCertify(d0, { world: W0 }); } d.cert = cert; } else d.cert = null;
  let W, sim;
  if (hydro) { W = C.makeWorld(); sim = C.makeSim(d, W); sim.reset(0); C.placeAtAerodrome(sim, W.aerodromes.find(a => a.id === 'SEA')); }
  else { const F = L.flatWorld(0); sim = C.makeSim(d, F.W); sim.reset(0); C.placeAtAerodrome(sim, Object.assign({}, F.strip, { elev: 0, spawnElev: 0 })); }
  let first = null, prevY = 0, y600 = 0, d600 = 0, a600 = 0;
  for (let fr = 0; fr < 1200; fr++) {
    sim.step(1 / 60);
    const D = sim.damage();
    if (D.yields > prevY && !first) {
      for (let bi = 0; bi < sim.beams.length; bi++) { const b = sim.beams[bi]; if (b.ep || b.ec || b.dOn) { const n = d0.nodes;
        first = { bi, tags: (n[b.a].tag || b.a) + '-' + (n[b.b].tag || b.b), cls: b.cls, mat: b.mat, seam: b.seam || null, t: +sim.t.toFixed(3), fy0: +(b.fy0 || 0).toFixed(1), fc0: +(b.fc0 || 0).toFixed(1), key: (typeof C.genSizeKey === 'function' ? C.genSizeKey : (x => Math.min(x.a, x.b) + ',' + Math.max(x.a, x.b)))(d0.beams[bi]), r: (Z.applied && spec.sizing && spec.sizing.map) ? (spec.sizing.map[C.genSizeKey(d0.beams[bi])] || 1) : null }; break; } } }
    prevY = D.yields;
    if (fr === 599) { y600 = D.yields; d600 = D.dents; a600 = D.armedN; }
  }
  const D = sim.damage();
  out.push(mode + ': yields ' + D.yields + ' (after warm-up +' + (D.yields - y600) + ') dents ' + D.dents + ' (+' + (D.dents - d600) + ') breaks ' + D.breaks + ' armed ' + (D.armedN - a600) + '/600 last frames' + (first ? ' | FIRST ' + JSON.stringify(first) : ' | no yield'));
}
console.log('RESULT ' + path.basename(f) + ' | nb ' + d0.beams.length + ' | sizing ' + (Z.applied ? 'applied' : Z.held ? 'held' : 'none') + ' | ' + out.join(' || '));
