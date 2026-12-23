// WS-552, GATE JOINPARITY's worker-timing rows: THE PAGE'S CG HANDSHAKE, replayed in node with a stand-in worker.
// A FLYDIY_JOIN_PROBE body (tools/_load_build.js runs it in the page context after the load) for a load made with
// FLYDIY_LOAD_HANDSHAKE=page: node's own handshake (3c) is skipped, so the aeroplane stands as garage.js loadSpec leaves
// it (the two rounds and the sync), and the energy layer's own balanceRequest / balanceAnswer / balanceApply then do
// what they do on the page - the answers come from the job's own computation (CAGE_ENERGY.balanceCompute), handed back
// when this probe says, and every timer the handshake sets runs in order (the 60 ms build, the commit after it).
// __probeEnv.CASE:
//   fast - the load's commit posts the job, its answer comes back before anything else happens
//   slow - a job about ANOTHER aeroplane (the same build on wheels: the boot's aeroplane, an older spec) is still out when
//          the load commits; its answer arrives after the load, then the newest spec's
// Returns { station: [x, y], builds, stood: [the CGs the step was stood on], timers, case }.
const E = window.CAGE_ENERGY, CASE = (window.__probeEnv && window.__probeEnv.CASE) || 'fast';
const core = { buildGen, genShakedown };
const G = window.GARAGE_SPEC;
const st0 = window.setTimeout, ct0 = window.clearTimeout, Q = [];
window.setTimeout = f => { Q.push(f); return Q.length; };
window.clearTimeout = id => { if (id > 0 && id <= Q.length) Q[id - 1] = null; };
const out = { case: CASE, builds: 0, stood: [], timers: 0, answers: 0, error: null };
const rec = () => { const F = window.CAGE_FLOAT; out.stood.push(F && F.cgM ? [+F.cgM[0].toFixed(5), +F.cgM[1].toFixed(5)] : null); };
const fake = { jobs: [], postMessage(j) { if (j && j.kind === 'balance') this.jobs.push(j); } };
const answer = j => Object.assign(E.balanceCompute(JSON.parse(JSON.stringify(j)), core), { seq: j.seq });
// the page after an editor build: the join's export merged (garage.js commit), and the commit asks for the balance
const arm = () => { window.CAGE_UI.build = () => { out.builds++; window.__rebuild(); rec(); arm(); E.balanceRequest(); }; };
try {
  rec();
  E.balanceWorker(fake);
  arm();
  if (CASE === 'slow') {
    // the other aeroplane's job, posted before the load (the same build on its wheels)
    const s = G.get(); s.gear = Object.assign({}, s.gear, { type: 'taildragger' }); delete s.gear.floats;
    s.cage = Object.assign({}, s.cage, { gearFloats: 0 });
    const get0 = G.get; G.get = () => JSON.parse(JSON.stringify(s));
    try { E.balanceRequest(); } finally { G.get = get0; }
  }
  E.balanceRequest();                                  // the load's commit (garage.js BUILD_SYNC -> commit -> onCommit)
  for (let n = 0; n < 400 && (fake.jobs.length || Q.some(f => f)); n++) {
    if (fake.jobs.length) { const j = fake.jobs.shift(); out.answers++; E.balanceAnswer(answer(j)); }
    while (Q.some(f => f) && out.timers < 4000) { const i = Q.findIndex(f => f); const f = Q[i]; Q[i] = null; out.timers++; try { f(); } catch (e) { out.error = String(e && e.message || e); } }
  }
} catch (e) { out.error = String(e && e.stack || e); }
finally { window.setTimeout = st0; window.clearTimeout = ct0; try { E.balanceWorker(null); } catch (e) {} }
const g = G.get().gear;
out.station = g && g.floats ? [g.floats.x, g.floats.y] : null;
return out;
