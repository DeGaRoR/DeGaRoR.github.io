// GATE FLEX — how bendy is this aeroplane, really?
//
// The user report that started this: "the planes twist like they're gum
// sometimes". This gate exists to turn that into numbers, because the session
// ritual says measure before hypothesizing and there was no deflection
// instrument in the battery — only the outer-panel flap ANGLE that the circuit
// harness tracks as a safety bound, which says nothing about whether the angle
// is realistic.
//
// WHAT IT MEASURES, and why each one:
//   A  tip deflection vs LOAD FACTOR, as % of semispan. The number real
//      aircraft structures are quoted in. A quasi-static elevator ramp from
//      trim gives a scatter of (n, deflection) and the SLOPE is the honest
//      single number: % of semispan per g.
//   B  wing TORSION — the change in section incidence from root to tip. This
//      is the "twist like gum" complaint directly, and it is also the quantity
//      structural rule 2 is about (elastic axis ahead of AC -> washout or
//      divergence). Measured under full aileron, which is when a wing twists.
//   C  SOFTNESS. The solver's beam law is F = k*(L-L0) with k an absolute N/m
//      per member, carrying no length and no cross-section. Physics says
//      k = EA/L. The area is not a new number — `lin` is kg/m, so A = lin/rho
//      is already implied by the mass model. This reports k_used/(EA/L0).
//   D  LOAD vs ALLOWABLE. Peak |k*(L-L0)| against sigY*A. This is the one that
//      decides whether a failure model is worth building: failure is a FORCE
//      threshold, so if the peak in-flight loads sit sensibly under yield, a
//      force-calibrated rupture model would trigger correctly and rarely even
//      though the springs are soft.
//
// VERDICT CONTRACT, deliberately weak: this gate asserts only that every
// measurement is FINITE and that the instrument is DETERMINISTIC. It does not
// assert bounds. Asserting realism targets nobody has agreed to would be
// trading a fact for a preference, and the whole point of the chantier is to
// produce the numbers that decide what the targets should be.
const { buildGen, makeSim, makePilot, makeWorld,
        GEN_MATERIALS, GEN_DEFAULT, GEN_RULES, genNormaliseSpec } = require('./flight_core.js');

const world = makeWorld();
const say = s => console.log(s);
const results = {};
const D2R = 57.2957795;

// Reference figures for the comparison column. Handbook / static-test class
// values for real aeroplanes, quoted as such — nothing here is measured by this
// repo, and they are printed next to our numbers rather than asserted against.
const REALITY = [
  'REALITY (handbook / static-test class figures, for comparison only):',
  '  strut-braced light aircraft, wing tip deflection    ~0.3-1 % of semispan at 1 g',
  '                                                      ~2-4 %  at 3.8 g limit load',
  '  glass sailplane (the bendiest certified thing)      ~4-6 %  at 1 g',
  '  GA wing torsional twist, root to tip, full aileron  ~1-2 deg',
  '  elastic strain limits: 4130 0.22 %  2024-T3 0.47 %  spruce 0.36 %  carbon 1.1 %  6061-T6 0.40 %',
];

// ---------------------------------------------------------------------------
// Spar stations. Every fiche and the generator tag their front and rear spar
// nodes WF/WR, so one finder works for the whole fleet. One side only (z > 0);
// the airframes are mirrored and GATE GEN already proves the symmetry.
// ---------------------------------------------------------------------------
function stations(def, plane) {
  const wf = [], wr = [];
  plane = plane || 0;
  def.nodes.forEach((n, i) => {
    if (n.p[2] <= 0 || (n.plane || 0) !== plane) return;   // G185: one plane
    if (n.tag === 'WF') wf.push(i);
    if (n.tag === 'WR') wr.push(i);
  });
  wf.sort((a, b) => def.nodes[a].p[2] - def.nodes[b].p[2]);
  // pair each front station with its nearest rear station in z
  const st = wf.map(f => {
    const z = def.nodes[f].p[2];
    let best = -1, bd = Infinity;
    for (const r of wr) {
      const d = Math.abs(def.nodes[r].p[2] - z);
      if (d < bd) { bd = d; best = r; }
    }
    return { f, r: best, z };
  }).filter(s => s.r >= 0);
  return st;
}

// section incidence in body axes, degrees, nose-up positive. The chord vector
// runs front spar -> rear spar, i.e. AFT (x is aft), so a section at positive
// incidence has its rear spar LOWER and c.yB is negative.
function incidence(p, s, xB, yB) {
  const dx = p[s.r*3] - p[s.f*3], dy = p[s.r*3+1] - p[s.f*3+1], dz = p[s.r*3+2] - p[s.f*3+2];
  return Math.atan2(-(dx*yB[0] + dy*yB[1] + dz*yB[2]),
                      dx*xB[0] + dy*xB[1] + dz*xB[2]) * D2R;
}
// height of the tip station above the root station, along body up
function tipRise(p, root, tip, yB) {
  const dx = p[tip.f*3] - p[root.f*3], dy = p[tip.f*3+1] - p[root.f*3+1],
        dz = p[tip.f*3+2] - p[root.f*3+2];
  return dx*yB[0] + dy*yB[1] + dz*yB[2];
}

// least squares fit y = a + b*x
function fit(xs, ys) {
  const n = xs.length;
  if (n < 2) return { a: NaN, b: NaN };
  let sx = 0, sy = 0, sxx = 0, sxy = 0;
  for (let i = 0; i < n; i++) { sx += xs[i]; sy += ys[i]; sxx += xs[i]*xs[i]; sxy += xs[i]*ys[i]; }
  const den = n*sxx - sx*sx;
  if (Math.abs(den) < 1e-12) return { a: NaN, b: NaN };
  const b = (n*sxy - sx*sy) / den;
  return { a: (sy - b*sx) / n, b };
}

// ---------------------------------------------------------------------------
// C + D — the static audit. Pure arithmetic over the beam list; no simulation.
// Only possible where the beam carries a class AND the material declares its
// physical constants, i.e. generated airframes. The hand fiches assign k per
// aircraft with no material behind it, so there is nothing honest to divide by.
// ---------------------------------------------------------------------------
function audit(def, matKey) {
  const M = matKey && GEN_MATERIALS[matKey];
  if (!M || !M.phys) return null;
  const { E, rho, sigY } = M.phys;
  const byCls = {};
  for (const b of def.beams) {
    if (!b.cls) continue;
    // the tail class (P4) is the wing row of its material at the tail's section
    const tSec = require('./flight_core.js').GEN_RULES.tailSection;
    const A = (M.lin[b.cls] != null ? M.lin[b.cls]
               : (tSec == null ? 0.5 : tSec) * M.lin.wing) / rho;   // the mass model already implies it
    const kPhys = E * A / b.L;
    const g = byCls[b.cls] || (byCls[b.cls] = { A, sigY, n: 0, sSum: 0, sMin: Infinity, sMax: 0, Fy: sigY * A });
    const soft = b.k / kPhys;
    g.n++; g.sSum += soft;
    g.sMin = Math.min(g.sMin, soft); g.sMax = Math.max(g.sMax, soft);
  }
  return byCls;
}

// ---------------------------------------------------------------------------
// B2 — STATIC TORSION. Equal and opposite couples about the spanwise axis at
// the two wing tips: net force AND net moment are both zero, so the aeroplane
// does not accelerate and the wings simply twist against each other. No world,
// no aerodynamics, no autopilot — pure structure, and deterministic in 10 s.
//
// THIS IS THE HONEST TORSION NUMBER, and it exists because the in-flight one
// below is not. Measured under full aileron the chinook read 29.92 deg, which
// looked like a catastrophically soft wing; a time trace showed the twist
// tracking BANK, not aileron — the aeroplane was in a spiral dive at -89 deg
// and the number was mostly the departure. The static couple found the real
// defect underneath (132 deg/kN.m against the cub's 15.3) and, more usefully,
// found it was NON-LINEAR, which is the signature of a near-mechanism and the
// thing no single-load-case measurement can see. Run it at two torques and
// compare: a linear structure doubles its twist when you double the couple.
// ---------------------------------------------------------------------------
function statTorsion(def, torque, plane) {
  const sim = makeSim(def, null);            // no world: free-air, gear on a flat plane
  sim.reset(0);
  sim.trueBox();                             // G610: the actual wing, never the flight box (after the reset)
  const st = stations(def, plane);
  if (st.length < 2) return null;
  const root = st[0], tip = st[st.length - 1];
  // mirror of the tip station on the other wing
  const mirror = (i) => {
    const n = def.nodes[i]; let best = -1, bd = Infinity;
    def.nodes.forEach((o, j) => {
      if (o.tag !== n.tag || o.p[2] >= 0 || (o.plane || 0) !== (n.plane || 0)) return;
      // G185: y in the match too — an unstaggered biplane has the other plane's
      // station at the same x and z
      const d = Math.abs(o.p[2] + n.p[2]) + Math.abs(o.p[0] - n.p[0]) + Math.abs(o.p[1] - n.p[1]);
      if (d < bd) { bd = d; best = j; }
    });
    return best;
  };
  const fL = mirror(tip.f), rL = mirror(tip.r);
  if (fL < 0 || rL < 0) return null;
  const arm = Math.abs(def.nodes[tip.r].p[0] - def.nodes[tip.f].p[0]);
  if (!(arm > 1e-6)) return null;
  // angle of the chord line in the x-y plane; the frame cannot rotate here
  const ang = (f, r) => Math.atan2(-(sim.p[r*3+1] - sim.p[f*3+1]), sim.p[r*3] - sim.p[f*3]) * D2R;
  const dt = 1 / 60;
  // SETTLE UNDER GRAVITY FIRST, then take the baseline. The aeroplane sits on
  // its gear in the tunnel, and over ten seconds it droops onto the springs —
  // an offset that does NOT scale with the applied couple. Baselining at t=0
  // folded that droop into the answer, which was invisible while the wings were
  // soft (the droop was a few percent of the twist) and became the whole
  // reading once wingK stiffened them: `strut span 7` reported 0.10 deg at BOTH
  // torques, a doubling ratio of 0.99x, and the gate called a stiff wing a
  // mechanism. The instrument was measuring the undercarriage.
  for (let s = 0; s < 180; s++) sim.step(dt);
  const base = ang(tip.f, tip.r) - ang(root.f, root.r);
  const F = torque / arm;
  for (let s = 0; s < 600; s++) {            // 10 s: settled, checked
    sim.impulse(tip.f, 0,  F * dt, 0); sim.impulse(tip.r, 0, -F * dt, 0);
    sim.impulse(fL,    0, -F * dt, 0); sim.impulse(rL,    0,  F * dt, 0);
    sim.step(dt);
  }
  return ang(tip.f, tip.r) - ang(root.f, root.r) - base;   // signed (G457): the couple's way is +
}

// B3 — STATIC BENDING, distributed. Up at every station outboard of the root,
// down at the root, so net force and net moment are again zero and nothing
// accelerates. The load is SPREAD over the stations rather than dumped on the
// tip: a tip point load is not comparable across panel counts, because the tip
// station stands for a different fraction of the wing at 2 panels than at 5,
// and reading it that way makes station density look like a stiffness change.
// (13 Nov, FLAGSHIP's all-gates run on master: makeSim crashed in the negatives below since GEAR-FALLS (4 Nov) - a cut
// list shifts every member's index, but the frame's damage tables (parts.dmg groups / iso / lump) still named the old
// ones: the gear groups read a member past the end.) A def with members cut: the tables follow - each index mapped, a cut
// member dropped
function cutBeams(d, keep) {
  const map = new Int32Array(d.beams.length).fill(-1); let nk = 0;
  d.beams.forEach((b, i) => { if (keep(b, i)) map[i] = nk++; });
  const re = a => (a || []).map(i => (i >= 0 && i < map.length ? map[i] : -1)).filter(i => i >= 0);
  const dm = d.parts && d.parts.dmg;
  const dmg = dm ? Object.assign({}, dm, { groups: (dm.groups || []).map(G => Object.assign({}, G, { t0: re(G.t0), t1: re(G.t1) })),
    iso: dm.iso && re(dm.iso), lump: dm.lump && re(dm.lump) }) : dm;
  return Object.assign({}, d, { beams: d.beams.filter((b, i) => map[i] >= 0), parts: Object.assign({}, d.parts, { dmg }) });
}
function statBend(def, load, plane) {
  const sim = makeSim(def, null);
  sim.reset(0);
  sim.trueBox();                             // G610: the actual wing
  const st = stations(def, plane);
  if (st.length < 2) return null;
  const root = st[0], tip = st[st.length - 1];
  const mir = (i) => {
    const n = def.nodes[i]; let best = -1, bd = Infinity;
    def.nodes.forEach((o, j) => {
      if (o.tag !== n.tag || o.p[2] >= 0 || (o.plane || 0) !== (n.plane || 0)) return;
      // G185: y in the match too — an unstaggered biplane has the other plane's
      // station at the same x and z
      const d = Math.abs(o.p[2] + n.p[2]) + Math.abs(o.p[0] - n.p[0]) + Math.abs(o.p[1] - n.p[1]);
      if (d < bd) { bd = d; best = j; }
    });
    return best;
  };
  const outer = st.slice(1);
  const per = load / (2 * outer.length);          // per station, split front/rear
  const pts = [];
  for (const s of outer) for (const i of [s.f, s.r]) {
    const m = mir(i); if (m < 0) return null;
    pts.push([i, per / 2], [m, per / 2]);
  }
  for (const i of [root.f, root.r]) {
    const m = mir(i); if (m < 0) return null;
    pts.push([i, -load / 2], [m, -load / 2]);
  }
  const semi = def.nodes[tip.f].p[2];
  const rise = () => sim.p[tip.f*3+1] - sim.p[root.f*3+1];
  const dt = 1 / 60;
  for (let s = 0; s < 180; s++) sim.step(dt);   // settle first — see statTorsion
  const b0 = rise();
  for (let s = 0; s < 600; s++) {
    for (const [i, f] of pts) sim.impulse(i, 0, f * dt, 0);
    sim.step(dt);
  }
  const v = 100 * (rise() - b0) / semi;
  return Number.isFinite(v) ? v : null;
}

// ---------------------------------------------------------------------------
// The flight run.
// ---------------------------------------------------------------------------
function flex(name, def, matKey) {
  const sim = makeSim(def, world);
  sim.reset(0);
  sim.trueBox();                             // G610: the structural instrument flies the actual wing, at its own step
  const st = stations(def);
  if (st.length < 2) { say(`  ${name}: fewer than two spar stations — skipped`); return null; }
  const root = st[0], tip = st[st.length - 1];
  const semi = def.nodes[tip.f].p[2];            // rest semispan to the tip station

  // Rest references, taken from the SIM right after reset — undeformed geometry,
  // but read through `sim.axes()` so they live in the same body frame the live
  // samples do. Taking them in the design frame instead leaves a constant bias:
  // noseFrame->tailMid is not exactly the design x, and washout means the two
  // stations do not share it. reset() only translates in y, which cancels in a
  // difference, so this is the undeformed shape and not a settled one.
  const [rxB, ryB] = sim.axes();
  const restRise = tipRise(sim.p, root, tip, ryB);
  const restTwist = incidence(sim.p, tip, rxB, ryB) - incidence(sim.p, root, rxB, ryB);

  const ap = makePilot(sim, def);   // G1940: THE PILOT (the classic retired); its cruise is the settled DOWNWIND
  let t = 0;
  // 200 s to reach cruise, not 120 (2026-09-08): this gate measures FLEX at
  // cruise and does not care how long the climb took, and the alloy sheet —
  // the fleet's heaviest airframe — now reaches it at 121 s with the tail
  // carrying its own structure (TAIL CHANTIER 2 P4). A build that truly
  // cannot climb still says so, one second past the old window did not.
  while (ap.phase !== 'DOWNWIND' && t < 200) { ap.update(1/60); sim.step(1/60); t += 1/60; }
  if (ap.phase !== 'DOWNWIND') { say(`  ${name}: never reached cruise`); return null; }
  // G1940: THE PILOT flies the crosswind -> downwind ARC under DOWNWIND - the 1 g reference waits for the straight
  // leg (wings within 2 deg for 3 s, 40 s at most): measured from the arc the Dacron wing read a 1.08 % p2p "cruise
  // flail" at n 1.05 that was the turn (the classic's CRUISE was straight from its first frame)
  { let lvl = 0;
    for (let f = 0; f < 60 * 40 && lvl < 180 && ap.phase === 'DOWNWIND'; f++) {
      ap.update(1/60); sim.step(1/60); t += 1/60;
      const [, yB0, zB0] = sim.axes(); lvl = Math.abs(Math.atan2(zB0[1], yB0[1]) * 57.3) < 2 ? lvl + 1 : 0;
    } }

  // peak member load and strain, per class, over the whole measured run
  const peak = {};
  const track = () => {
    for (const b of sim.beams) {
      const cls = b.cls || (b.gear ? 'gear' : 'chassis');
      const F = Math.abs(b.k * b.strain * b.L0);
      const g = peak[cls] || (peak[cls] = { F: 0, strain: 0 });
      if (F > g.F) g.F = F;
      if (Math.abs(b.strain) > g.strain) g.strain = Math.abs(b.strain);
    }
  };

  let vPrev = sim.cgVel(), bad = false;
  // sample: returns [n, deflection % semispan, twist deg]
  const sample = () => {
    const [xB, yB] = sim.axes();
    const v = sim.cgVel();
    const ax = (v[0]-vPrev[0])*60, ay = (v[1]-vPrev[1])*60, az = (v[2]-vPrev[2])*60;
    vPrev = v;
    // load factor along body up: (a + g_up) . yB / g
    const n = (ax*yB[0] + (ay + 9.81)*yB[1] + az*yB[2]) / 9.81;
    const defl = 100 * (tipRise(sim.p, root, tip, yB) - restRise) / semi;
    const tw = (incidence(sim.p, tip, xB, yB) - incidence(sim.p, root, xB, yB)) - restTwist;
    if (sim.stats().bad) bad = true;
    track();
    return [n, defl, tw];
  };

  // --- SETTLE. CRUISE capture leaves a phugoid, and the first two seconds after
  // it average n = 0.72 rather than 1. Measured against two independent load
  // factors (CG acceleration, and aero Fy/mg) which agree to 0.003 once this
  // window is skipped — so the transient is real and the instrument is not the
  // problem. Discard it before taking the 1 g reference.
  for (let s = 0; s < 150; s++) { ap.update(1/60); sim.step(1/60); }
  vPrev = sim.cgVel();

  // --- HOLD: three seconds of AP-flown cruise. This is the 1 g reference, and
  // it is also what tells us whether the aeroplane is quiet in trim at all.
  let hN = 0, hD = 0, hT = 0, hC = 0, hDmin = 99, hDmax = -99;
  for (let s = 0; s < 180; s++) {
    ap.update(1/60); sim.step(1/60);
    const [n, d, tw] = sample();
    hN += n; hD += d; hT += tw; hC++;
    hDmin = Math.min(hDmin, d); hDmax = Math.max(hDmax, d);
  }
  const deTrim = sim.ctl.de, thrTrim = sim.ctl.thr;

  // --- PULL: quasi-static elevator ramp off the trim setting. Slow on purpose
  // — a step excites the structure's own ringing and measures the ring, not the
  // deflection. Four seconds to full, then held.
  const ns = [], ds = [], tws = [];
  for (let s = 0; s < 300; s++) {
    const ramp = Math.min(1, s / 240);
    sim.ctl.de = deTrim + 0.35 * ramp;
    sim.ctl.da = 0; sim.ctl.dr = 0; sim.ctl.thr = thrTrim;
    sim.step(1/60);
    const [n, d, tw] = sample();
    ns.push(n); ds.push(d); tws.push(tw);
  }
  const f = fit(ns, ds);
  const nMax = Math.max(...ns);
  const at = g => f.a + f.b * g;

  // --- ROLL: release, then full aileron. A wing twists under aileron load;
  // this is the "gum" complaint's own manoeuvre.
  for (let s = 0; s < 60; s++) { sim.ctl.de = deTrim; sim.ctl.da = 0; sim.step(1/60); sample(); }
  let twMax = 0;
  for (let s = 0; s < 120; s++) {
    sim.ctl.de = deTrim; sim.ctl.da = 0.30; sim.ctl.dr = 0; sim.ctl.thr = thrTrim;
    sim.step(1/60);
    const [, , tw] = sample();
    twMax = Math.max(twMax, Math.abs(tw));
  }

  const t200 = statTorsion(def, 200), t400 = statTorsion(def, 400);
  const out = {
    name, semi, bad, t200, t400,
    // linear structure: double the couple, double the twist. A ratio well under
    // 2 means the thing stiffened geometrically on the way, i.e. it started
    // near a mechanism. That is the tell the single-load-case number hides.
    tLin: (t200 && t400) ? t400 / t200 : NaN,
    deflHold: hD / hC, nHold: hN / hC, holdBand: hDmax - hDmin,
    slope: f.b, defl1g: at(1), defl38: at(3.8), nMax,
    twistHold: hT / hC, twistAil: twMax,
    peak, softness: audit(def, matKey), matKey,
  };
  return out;
}

function report(o) {
  if (!o) return;
  say(`  ${o.name.padEnd(22)} semispan ${o.semi.toFixed(2)} m`);
  // 3.8 g is EXTRAPOLATED: a hands-off ramp at de=0.35 runs out of energy around
  // n = 1.5-2.8, so the limit-load column is the fitted line carried past the
  // data, not a measurement. Legitimate for a linear structure and flagged as
  // such — the SLOPE is the measured quantity and the one to argue about.
  say(`    tip deflection   ${o.defl1g.toFixed(2).padStart(7)} % of semispan at 1 g` +
      `   ${o.defl38.toFixed(2).padStart(7)} % at 3.8 g (EXTRAP)` +
      `   slope ${o.slope.toFixed(2).padStart(6)} %/g   (n measured to ${o.nMax.toFixed(1)})`);
  say(`    cruise hold      ${o.deflHold.toFixed(2).padStart(7)} % at n=${o.nHold.toFixed(2)}` +
      `   peak-to-peak ${o.holdBand.toFixed(2)} %   twist ${o.twistHold.toFixed(2)} deg`);
  const lin = Number.isFinite(o.tLin)
    ? `${o.tLin.toFixed(2)}x  ${o.tLin < 1.8 ? '*** NON-LINEAR: near a mechanism' : 'linear'}` : '?';
  say(`    torsion (static) ${(o.t200 ?? NaN).toFixed(2).padStart(7)} deg @200 N.m` +
      `  ${(o.t400 ?? NaN).toFixed(2).padStart(7)} @400   doubling ${lin}`);
  say(`    torsion (flight) ${o.twistAil.toFixed(2).padStart(7)} deg root->tip under full aileron` +
      `   (CONFOUNDED by any departure — read the static row)`);
  const cls = Object.keys(o.peak).sort();
  for (const c of cls) {
    const p = o.peak[c];
    let line = `    ${c.padEnd(8)} peak load ${(p.F/1000).toFixed(2).padStart(8)} kN` +
               `   peak strain ${(p.strain*100).toFixed(2).padStart(6)} %`;
    const s = o.softness && o.softness[c];
    if (s) {
      // softness = k/(EA/L) varies LINEARLY with member length, because k is a
      // constant per class and EA/L is not. The spread is the second half of the
      // finding: the compliance is wrong in shape as well as in level, and the
      // short members are the softest relative to the structure they stand for.
      line += `   A ${(s.A*1e4).toFixed(2)} cm2` +
              `   soft x${(1/(s.sSum/s.n)).toFixed(0).padStart(4)}` +
              ` (x${(1/s.sMax).toFixed(0)}..x${(1/s.sMin).toFixed(0)})` +
              `   load/yield ${(100*p.F/s.Fy).toFixed(1).padStart(6)} %`;
    }
    say(line);
  }
}

// ---------------------------------------------------------------------------
say('FLEX — deflection, torsion, softness and load margin.');
say('');
REALITY.forEach(say);
say('');

const runs = [];
// The hand-written fiches measured here too until the fleet retired
// (2026-09-05); their rows live on in HANDOVER's STRUCTURAL REALISM tables as
// the reality column's own history. Every airframe below is generated.
// SHARDED (2026-09-14, the gate rationalization): run_gates spawns this file
// three times with --shard=i/3; the material flights, the matrix rows, the
// negative controls and the tail-arm block are dealt round-robin
// (tools/_shard.js) and a shard's summary counts its own rows. Unsharded,
// everything runs here as before.
const SH = require('./_shard.js');
const MY_MATS = SH.shardOf(Object.keys(GEN_MATERIALS));
// (MASTER-GREEN 23 Nov) A MATERIAL BUILT TO FOLD. The soft shell (WEIGHT STUDY L4, ba864d49c; the user 12 Nov: "a cabin ...
// tent-like material ... very, very low stiffness ... load any wing on top of it ... it should crumble") is built for 250
// kg; a wing on it without the hanging mast stands on its poles and folds, and "a Cub and a C172 on it come down parked
// within a second" (60_gen_spec GEN_MATERIALS.softShell; GATE ULTRALIGHT holds it). This gate walks every material, so the
// soft shell joined it at that commit: the stock airframe on it never reached cruise, and its 13 m cantilever read near a
// mechanism and folding (39 %) - true, and wanted. Its rows stay, and assert what the design says: it does not fly the
// stock airframe to cruise, and its cantilever is soft and folds. Every other material is held as before
const BUILT_TO_FOLD = { softShell: 'the soft shell (the user 12 Nov: "it should crumble"; GATE ULTRALIGHT)' };
const foldRuns = [];
say('GARAGE (generated — `lin` closes to an area, so softness and yield margin follow):');
for (const m of MY_MATS) {
  const spec = JSON.parse(JSON.stringify(GEN_DEFAULT));
  spec.fuselage.material = m;
  const o = flex(`GEN ${GEN_MATERIALS[m].name}`, buildGen(spec), m);
  if (BUILT_TO_FOLD[m]) { foldRuns.push({ m, flew: !!o }); say(`  ${m}: ${o ? '*** REACHED CRUISE - built to fold: ' : 'does not reach cruise, as built: '}${BUILT_TO_FOLD[m]}`); continue; }
  if (o) runs.push(o);
  report(o);
}

// ---------------------------------------------------------------------------
// THE GARAGE MATRIX. The Garage is not one aeroplane, and until this block
// existed its structure was verified at exactly one point of a space that spans
// 6.5-14 m of wing, 2-5 panels, three wing positions, strut or cantilever, four
// materials and a cargo bay. GATE GEN flies eleven configurations but measures
// no deflection; the materials sweep above measures deflection but only at the stock
// spec. The corner that was actually broken — strut bracing at 4 or 5 panels —
// was reachable by moving one slider in the panel and was invisible to every
// instrument in the battery, because the framework stays infinitesimally rigid
// the whole time and the rank test passes.
//
// This block is STATIC ONLY (no world, no autopilot, no aero) so it is cheap
// and deterministic. The assertion is the DOUBLING RATIO, which is a structural
// invariant rather than a preference: a linear structure twists twice as far
// under twice the couple. Anything materially under 2 stiffened geometrically
// on the way, i.e. it started near a mechanism. That is the only number in the
// battery that catches this class of defect.
// ---------------------------------------------------------------------------
const LIN_MIN = 1.80;
// A ratio is only evidence if there is a deflection to take it of. Once wingK
// landed, the short-span strut wing twisted less than 0.005 deg under 200 N.m
// and read 0.00 / 0.00 — ratio 1.22x, and the gate called the STIFFEST airframe
// in the matrix a mechanism. Below this floor the honest answer is "too stiff
// to measure", not a verdict. Raising the couple instead was rejected: it would
// re-scale every published number in HANDOVER for no gain, and a wing that
// cannot be twisted 0.05 deg by 200 N.m is not the failure mode this looks for.
// ...AND THE TWIST HAS TO HAVE THE COUPLE'S SIGN (G457, 2026-09-21): the alloy
// cantilever (k.wing 4.6e6) reads its tip twist at the carry-through's noise
// floor — +0.54 deg at 200 N.m with 10 kg of baggage on ring 3, +0.34 with
// none, -0.03 at span 11, and -0.14 / -0.09 (0.62x, "near a mechanism") once
// G457 put the baggage IN the box on ring 2, the ring the rear spar hangs on.
// A NEGATIVE twist under a positive couple is the root station's chord line
// turning with the ring more than the tip does, not the wing untwisting: the
// reading is the box's, and a box is not what this instrument rates. The
// reading is signed now (statTorsion), and a row is rated only when its
// twist is the couple's way and above the floor.
const TORS_FLOOR = 0.05;   // deg at 200 N.m, the couple's way
{
  const rows = [], soft = [];
  const CFG = [];
  const wing = (f) => (s) => { s.wings[0].chord = 1.6; f(s); };
  CFG.push(['stock', null]);
  for (const [l, f] of [
    ['cargo bay + 60 kg', s => { s.cargo.len = 1.2; s.cargo.kg = 60; }],
    ['tricycle',          s => { s.gear.type = 'tricycle'; }],
    ['high cantilever',   s => { s.bracing.type = 'cantilever'; }],
    ['mid wing',          s => { s.wings[0].position = 'mid'; }],
    ['low wing',          s => { s.wings[0].position = 'low'; }],
    ['low cantilever',    s => { s.wings[0].position = 'low'; s.bracing.type = 'cantilever'; }],
    // G185: the parasol — the wing on a cabane, lift struts to the lower longeron
    ['parasol',           s => { s.wings[0].position = 'parasol'; s.wings[0].cabaneH = 0.50; }],
    // planform variants: a crank INSERTS a spar station, so these reach 4
    // stations at the default 3 panels and exercise the same fan gap that
    // panels 4-5 do — from a different direction and without the slider.
    ['winglet',           s => { s.wings[0].tip = 'winglet'; }],
    ['jodel crank',       s => { s.wings[0].crankAt = 0.45; s.wings[0].dihedral = 0;
                                 s.wings[0].dihedralOut = 14; }],
    ['crank + cantilever', s => { s.wings[0].crankAt = 0.45; s.wings[0].dihedral = 0;
                                  s.wings[0].dihedralOut = 14; s.bracing.type = 'cantilever'; }],
    // G140: the crank+strut HYBRID is a real configuration now (strut to the
    // crank joint, boxed outer, the strut as the outer box's lower chord) —
    // legacy fields above ('jodel crank' on the default strut bracing IS the
    // hybrid), and the explicit three-station form here. The C172ish row is
    // the ruling's own aeroplane: constant chord to the strut, tapered and
    // seated-aft outboard.
    ['crank + strut stations', s => Object.assign(s.wings[0],
      { crankAt: 0.45, crankChord: 1.60, taper: 0.72, tipX: 0.35,
        crankX: 0.05, dihedralOut: 5 })],
    ['c172ish hybrid',    s => Object.assign(s.wings[0],
      { crankAt: 0.42, crankChord: 1.60, taper: 0.72, tipX: 0.30,
        dihedralOut: 3 })],
  ]) CFG.push([l, f]);
  // the risk surface: span and station density, against both bracings.
  // TWO POINTS PER AXIS (2026-09-14, the gate rationalization): span 7 and
  // 14, panels 2 and 5 — the ends of each range; 11 and 4 sat between two
  // green rows and 3 is the stock row, and the mechanism this sweep was
  // written for (the strut at four and five panels) reads at 5
  for (const br of ['strut', 'cantilever']) {
    for (const sp of [7, 14])
      CFG.push([`${br} span ${sp}`, wing(s => { s.bracing.type = br; s.wings[0].span = sp; })]);
    for (const p of [2, 5])
      CFG.push([`${br} panels ${p}`, wing(s => { s.bracing.type = br; s.wings[0].span = 13;
                                                 s.wings[0].panels = p; })]);
  }
  for (const m of Object.keys(GEN_MATERIALS))
    CFG.push([`${m} cantilever`, wing(s => { s.fuselage.material = m;
                                             s.bracing.type = 'cantilever'; s.wings[0].span = 13; })]);
  // G185: THE BIPLANE ROWS. A second plane on the low band under a parasol
  // first plane, N interplane struts and flying + landing wires (the wired
  // truss); the sesquiplane (a short lower plane, the strut leaning); the
  // I-strut cantilever (no wires, both planes boxed); and the risk corners
  // the monoplane rows walk — five stations, 14 m. Both planes are measured
  // and the WORSE is what the row carries (see the loop).
  const bip = (f) => (s) => {
    Object.assign(s.wings[0], { position: 'parasol', cabaneH: 0.50, chord: 1.4, span: 9 });
    s.wings[1] = Object.assign(JSON.parse(JSON.stringify(s.wings[0])),
      { position: 'low', cabaneH: null, stagger: 0.35,
        controls: { aileron: { span: 0.38, chord: 0.22 }, flap: { type: 'none', span: 0.5, chord: 0.2 } } });
    s.bracing = { type: 'cantilever', interplane: 'N', interplaneAt: 0.62, wires: 'both', cabane: 'N' };
    if (f) f(s);
  };
  CFG.push(['biplane N + wires', bip()]);
  CFG.push(['sesquiplane', bip(s => { s.wings[1].span = 6.5; s.wings[1].chord = 1.1; })]);
  CFG.push(['biplane I cantilever', bip(s => { s.bracing.interplane = 'I'; s.bracing.wires = 'none'; })]);
  CFG.push(['biplane panels 5', bip(s => { s.wings[0].panels = 5; s.wings[1].panels = 5; })]);
  CFG.push(['biplane 14 m', bip(s => { s.wings[0].span = 14; s.wings[1].span = 14; })]);
  CFG.push(['biplane flying wires only', bip(s => { s.bracing.wires = 'flying'; })]);

  say('GARAGE MATRIX — static structure across the configuration space.');
  say('  torsion deg @200 / @400 N.m antisymmetric tip couple; doubling < ' +
      LIN_MIN.toFixed(2) + 'x = near a mechanism.');
  say('  bend = tip rise, % of semispan, under 2 kN DISTRIBUTED over the stations.');
  const MY_CFG = SH.shardOf(CFG);
  for (const [lbl, fn] of MY_CFG) {
    let d;
    try {
      const sp = JSON.parse(JSON.stringify(GEN_DEFAULT));
      if (fn) fn(sp);
      d = buildGen(sp);
    } catch (e) { rows.push({ lbl, err: e.message }); continue; }
    // G185: a biplane is measured on BOTH planes and carries the worse
    const nPl = (d.parts.planes || [null]).length;
    let t2 = null, t4 = null, bd = null;
    for (let k = 0; k < nPl; k++) {
      const a2 = statTorsion(d, 200, k), a4 = statTorsion(d, 400, k), ab = statBend(d, 2000, k);
      if (a2 == null || a4 == null || ab == null) continue;
      if (t2 == null || a2 > t2) { t2 = a2; t4 = a4; }
      if (bd == null || ab > bd) bd = ab;
    }
    const st = stations(d);
    const r = { lbl, t2, t4, bd, panels: d.spec.wings[0].panels,
                semi: st.length ? d.nodes[st[st.length-1].f].p[2] : NaN,
                lin: (t2 && t4) ? t4 / t2 : NaN };
    r.tested = Number.isFinite(r.t2) && r.t2 >= TORS_FLOOR;
    rows.push(r);
    r.fold = BUILT_TO_FOLD[(/^(\S+) cantilever$/.exec(lbl) || [])[1]] || null;   // (MASTER-GREEN: a material built to fold)
    if (r.fold) continue;
    if (r.tested && (!Number.isFinite(r.lin) || r.lin < LIN_MIN)) soft.push(r);
  }
  for (const r of rows) {
    if (r.err) { say(`  ${r.lbl.padEnd(24)} BUILD FAILED: ${r.err}`); continue; }
    const bad = !r.fold && r.tested && (!Number.isFinite(r.lin) || r.lin < LIN_MIN);
    say(`  ${r.lbl.padEnd(24)} semi ${r.semi.toFixed(2).padStart(5)} m  p${r.panels}` +
        `  tors ${(r.t2 ?? NaN).toFixed(2).padStart(6)} /${(r.t4 ?? NaN).toFixed(2).padStart(7)}` +
        `  bend ${(r.bd ?? NaN).toFixed(1).padStart(6)} %` +
        `  ${r.tested ? 'doubling ' + (Number.isFinite(r.lin) ? r.lin.toFixed(2) + 'x' : '  ?')
                      : (r.t2 != null && r.t2 < 0) ? 'the root turns with the ring: the box, not the wing — not rated'
                      : `below the ${TORS_FLOOR} deg floor — too stiff to rate`}` +
        `${bad ? '   *** NEAR A MECHANISM' : ''}`);
  }
  const rated = rows.filter(r => r.tested).length;
  say(`  ${rated} of ${rows.length} configurations were stiff enough to need rating` +
      ` (the rest twist under ${TORS_FLOOR} deg at 200 N.m)${SH.tag}.`);
  results['no garage configuration is near a mechanism'] = soft.length === 0;
  results['every garage configuration built and measured'] = rows.every(r => !r.err && Number.isFinite(r.lin));
  if (soft.length) say(`  soft corners: ${soft.map(r => r.lbl).join(', ')}`);
  // G140: THE BENDING NET. The crank+strut hinge measured a healthy 1.81x
  // TORSION doubling while the tip FOLDED 2.4 m up in flight — torsion
  // loads twist, flight loads bend, and the bend column existed unasserted.
  // Healthy rows read 0.3-2.9 % under the 2 kN spread; the hinge reads
  // fifty-plus. 8 % is three times the stiffest legitimate cantilever.
  const BEND_MAX = 8;
  const folded = rows.filter(r => !r.err && !r.fold &&
    (!Number.isFinite(r.bd) || r.bd > BEND_MAX));
  // (MASTER-GREEN) a material built to fold: its cantilever must be soft AND fold - the claim inverted, never dropped
  const foldRows = rows.filter(r => r.fold);
  for (const r of foldRows) say(`  ${r.lbl}: ${r.bd > BEND_MAX ? 'folds, as built' : '*** DOES NOT FOLD - built to fold'} (${r.bd == null ? '?' : r.bd.toFixed(1)} %): ${r.fold}`);
  results['a material built to fold folds (its cantilever over ' + BEND_MAX + ' %)'] = foldRows.every(r => !r.err && Number.isFinite(r.bd) && r.bd > BEND_MAX);
  results['no garage configuration folds in bending'] = folded.length === 0;
  if (folded.length)
    say(`  *** FOLDING: ${folded.map(r => r.lbl + ' (' +
        (r.bd == null ? '?' : r.bd.toFixed(1)) + '%)').join(', ')}`);
  // ...and the net must be able to CATCH (negative half, the battery's own
  // discipline): rebuild the hybrid, strip the two strut->lower-cap chords
  // that close the outer box's bending path, and the fold must come back
  // past the bound. If it does not, the check above is inert.
  if (SH.take()) {
    const sp = JSON.parse(JSON.stringify(GEN_DEFAULT));
    Object.assign(sp.wings[0], { crankAt: 0.42, dihedralOut: 5 });
    const d = buildGen(sp);
    const cut = new Set();
    for (const side of ['L', 'R']) {
      const fw = d.parts.wf[side];
      if (!fw || fw.strutRoot == null) continue;
      d.beams.forEach((b, i) => {
        const o = b.a === fw.strutRoot ? b.b : b.b === fw.strutRoot ? b.a : -1;
        if (o >= 0 && d.nodes[o] && d.nodes[o].tag === 'WB') cut.add(i);
      });
    }
    const d2 = cutBeams(d, (b, i) => !cut.has(i));
    const bdCut = cut.size >= 4 ? statBend(d2, 2000) : null;
    results['the bending net can catch the hinge (strut chords cut -> fold)'] =
      cut.size >= 4 && Number.isFinite(bdCut) && bdCut > BEND_MAX;
    say(`  negative: ${cut.size} strut lower chords cut -> bend ` +
        `${bdCut == null ? '?' : bdCut.toFixed(1)}% (must exceed ${BEND_MAX}%)`);
  }
  // G185: THE WIRES CARRY THE WING. Rebuild the wired biplane, strip its
  // flying and landing wires, and the bend must rise by 3x or more on the
  // worse plane (measured 0.23 -> 1.26 % upper, 0.13 -> 1.16 % lower) —
  // otherwise the wire members are decoration. It does not fold: the
  // braced spar keeps its box (61_gen_frame's note), so the test is the
  // SHARE the wires take, not a collapse.
  if (SH.take()) {
    const sp = JSON.parse(JSON.stringify(GEN_DEFAULT));
    Object.assign(sp.wings[0], { position: 'parasol', cabaneH: 0.50, chord: 1.4, span: 9 });
    sp.wings[1] = Object.assign(JSON.parse(JSON.stringify(sp.wings[0])),
      { position: 'low', cabaneH: null, stagger: 0.35 });
    sp.bracing = { type: 'cantilever', interplane: 'N', interplaneAt: 0.62, wires: 'both', cabane: 'N' };
    const d = buildGen(sp);
    const wires = d.beams.filter(b => b.cls === 'wire').length;
    const d2 = cutBeams(d, b => b.cls !== 'wire');
    const bd0 = Math.max(statBend(d, 2000, 0) ?? 0, statBend(d, 2000, 1) ?? 0);
    const bd1 = Math.max(statBend(d2, 2000, 0) ?? 0, statBend(d2, 2000, 1) ?? 0);
    results['the wires carry the wing (wires cut -> bend x3 or more)'] =
      wires >= 8 && Number.isFinite(bd1) && bd1 >= 3 * bd0 && bd0 <= BEND_MAX;
    say(`  negative: ${wires} wires cut -> bend ${bd1.toFixed(2)}% (was ${bd0.toFixed(2)}%, must be 3x or more)`);
  }
}

// ---------------------------------------------------------------------------
// THE TAIL ARM (G266). The instrument that found the twin boom: everything
// that is not tail is clamped where it stands (the trestles of GATE LOAD),
// the tail is let settle under its own weight, then the stab's tip nodes are
// pushed with the stab's 1 g share of the aeroplane's weight (W·Sh/Sw, the
// load rig's own stab case) and, separately, with that half up one side and
// down the other. Three numbers: the SAG under its own weight, the RISE as a
// percentage of the arm, the ROLL of the stab under the antisymmetric pair.
// The user's twin-boom build read 761 mm / 37 % / 36 deg before G266 — "it
// bends and falls like butter" — against 1 mm / 0.7 % / 1 deg for the stock
// conventional tail and 4 mm / 1.5 % / 2.3 deg for a rod boom. Bounds are
// set at the rod's class with room: a twin boom must read under 40 mm,
// 2.5 % and 4 deg, and the tube factor must be LIVE (the same build at
// GEN_RULES.twinBoomK 1 reads at least three times softer — the negative
// control), and the price of the factor is bounded too (the substep count).
// ---------------------------------------------------------------------------
function statTail(def) {
  const sim = makeSim(def, null);
  sim.reset(0);
  const SUB = sim.trueBox() || 24;           // G610: the actual airframe, at the step it needs
  const P = def.parts, S = def.spec;
  if (P.HTL == null || P.HTR == null) return null;
  const free = new Set();
  def.nodes.forEach((n, i) => { if (/^(BM|HT|HF|HR|HB|FIN|VF|VR|VX|TP|F$)/.test(n.tag)) free.add(i); });
  // G3800 TAILWHEELS (3 Nov): a twin boom's tailwheel hangs from EACH BOOM's tail station (five gear members to the
  // boom's last two frames). Pinned with the trestles, it clamped both boom tips, and the truss negative below read
  // the tube's own numbers (rise 0.09 % / roll 0.14 deg against 0.05 / 0.09; the probe at 9 cores: the break is L31c's
  // TAILWHEELS merge, 8 Dec, * Planes · fleet fixes). It is the tail's own hardware, so it hangs free with the tail
  if (S.tail.type === 'twinBoom') def.nodes.forEach((n, i) => { if (n.tag === 'TW') free.add(i); });
  const pin = [];
  const reset = () => {
    pin.length = 0;
    for (let i = 0; i < sim.n; i++) {
      sim.p[i*3] = def.nodes[i].p[0]; sim.p[i*3+1] = def.nodes[i].p[1] + 200; sim.p[i*3+2] = def.nodes[i].p[2];
      sim.v[i*3] = sim.v[i*3+1] = sim.v[i*3+2] = 0;
    }
    def.nodes.forEach((n, i) => { if (!free.has(i)) pin.push([i, sim.p[i*3], sim.p[i*3+1], sim.p[i*3+2]]); });
  };
  const clamp = () => { for (const p of pin) { const i = p[0]*3; sim.p[i] = p[1]; sim.p[i+1] = p[2]; sim.p[i+2] = p[3]; sim.v[i] = sim.v[i+1] = sim.v[i+2] = 0; } };
  let W = 0; for (const n of def.nodes) W += n.m; W *= 9.81;
  const F = W * S.tail.Sh / S.geom.Sw;
  const HTL = P.HTL, HTR = P.HTR;
  const lo = [P.HTBL, P.HTBR];                       // the twin boom's bottom nodes share the load
  const run = (fL, fR, secs) => {
    for (let t = 0; t < secs; t += 1 / 60) {
      const dt = 1 / 60;
      for (let k = 0; k < SUB; k++) {
        sim.impulse(HTL, 0, fL * dt / SUB, 0); sim.impulse(HTR, 0, fR * dt / SUB, 0);
        if (lo[0] != null) { sim.impulse(lo[0], 0, fL * dt / SUB, 0); sim.impulse(lo[1], 0, fR * dt / SUB, 0); }
        sim.step(dt / SUB, 1); clamp();
      }
      for (let i = 0; i < sim.n; i++) { sim.v[i*3] *= 0.9; sim.v[i*3+1] *= 0.9; sim.v[i*3+2] *= 0.9; }
    }
  };
  const share = lo[0] != null ? F / 4 : F / 2;
  const y = i => sim.p[i*3+1];
  reset(); run(0, 0, 3);
  const sag = -(y(HTL) - 200 - def.nodes[HTL].p[1]);
  const y0 = y(HTL); run(share, share, 4);
  const rise = y(HTL) - y0;
  reset(); run(0, 0, 3);
  const a0 = y(HTL), b0 = y(HTR); run(share, -share, 4);
  const span = Math.abs(def.nodes[HTL].p[2] - def.nodes[HTR].p[2]);
  const roll = Math.atan(((y(HTL) - a0) - (y(HTR) - b0)) / span) * D2R;
  const xr = S.tail.type === 'twinBoom' && P.BOOMS ? P.BOOMS.x0 : S.fuse.boxRear;
  const arm = def.nodes[HTL].p[0] - xr;
  const pct = 100 * rise / arm;
  const fin = [sag, pct, roll].every(Number.isFinite);
  return { sagMm: 1000 * sag, pct, roll, arm, F, sub: SUB, ok: fin };
}

if (SH.take()) {
  say('');
  say('TAIL ARM — the stab tips under the stab\'s 1 g share, the rest of the aeroplane on trestles');
  const fmt = (n, r) => `  ${n.padEnd(34)} sag ${r.sagMm.toFixed(0).padStart(5)} mm   rise ${r.pct.toFixed(2).padStart(6)} % of ${r.arm.toFixed(2)} m   roll ${r.roll.toFixed(2).padStart(5)} deg   ${r.sub} substeps`;
  const conv = statTail(buildGen(JSON.parse(JSON.stringify(GEN_DEFAULT))));
  say(fmt('stock (conventional)', conv));
  results['tail arm: the stock tail is measured'] = !!(conv && conv.ok);
  // GATE GEN's own twin-boom row (no drawing: the frame derives the root)
  const tbSpec = () => { const s = JSON.parse(JSON.stringify(GEN_DEFAULT));
    s.tail.type = 'twinBoom'; s.tail.boomX = 1.25; s.tail.boomLen = 3.5; return s; };
  const tb = statTail(buildGen(tbSpec()));
  say(fmt('twin boom (matrix row)', tb));
  // ...and the user's build, the one that read 761 mm / 37 % / 36 deg
  const fxPath = require('path').join(__dirname, 'fixtures', 'test_copies', 'build_v8_twin-boom_2026-09-11.json');
  let tu = null, td = null;
  try {
    const raw = JSON.parse(require('fs').readFileSync(fxPath, 'utf8'));
    const sp = genNormaliseSpec(raw.what === 'flydiy-build' ? raw.spec : raw);
    tu = statTail(buildGen(JSON.parse(JSON.stringify(sp))));
    say(fmt('twin boom (the user\'s fixture)', tu));
    // ...and the same build with the join's own rows (the fixture predates
    // G266, so it carries none): the drawn root sits 0.25 m AHEAD of the
    // rear spar on this build, the wing at the drawn height (G266.1), the
    // stab 0.18 m over the tubes' crown (G266.2) — and the ties still have
    // to hold it
    Object.assign(sp.tail, { boomX0: 1.758, boomTaper: 0.7, boomOval: 1.5, stabY: 0.632 });
    sp.wings[0].yRoot = 0.292;
    td = statTail(buildGen(sp));
    say(fmt('twin boom (the fixture, drawn root)', td));
  } catch (e) { say('  twin boom fixture: ' + e.message); }
  const inBand = r => r && r.ok && r.sagMm <= 40 && r.pct <= 2.5 && Math.abs(r.roll) <= 4;
  results['tail arm: the twin boom holds its tail (sag <= 40 mm, rise <= 2.5 %, roll <= 4 deg)'] =
    inBand(tb) && inBand(tu) && inBand(td);
  results['tail arm: the twin boom does not buy its stiffness past 130 substeps'] =
    !!(tb && tu && td && tb.sub <= 130 && tu.sub <= 130 && td.sub <= 130);
  // the negative control: the tube factor is what holds it. The matrix
  // row's bending barely moves at K 1 (0.62 % against 0.51 — a 3.5 m boom
  // on two bays is already long members); its TORSION does (17 deg against
  // 2.3), which is the number the factor was bought for
  // G294: THE TUBE is a rigid cluster now (GEN_RULES.twinBoomTube 1), bolted
  // to its spar rib — on these trestles the boom cannot move at all and the
  // rows above read the stab and the fins alone. The negative control is
  // the truss the tube replaced, at the plain per-member k: at least three
  // times softer, or the cluster is not doing the holding.
  const K0 = GEN_RULES.twinBoomK, T0 = GEN_RULES.twinBoomTube;
  GEN_RULES.twinBoomK = 1; GEN_RULES.twinBoomTube = 0;
  const soft = statTail(buildGen(tbSpec()));
  GEN_RULES.twinBoomK = K0; GEN_RULES.twinBoomTube = T0;
  say(fmt('  negative: twin boom as a truss, twinBoomK 1, no tube', soft));
  results['tail arm: the tube factor is live (K 1 reads 3x softer in rise or roll)'] =
    !!(soft && tb && soft.ok && (soft.pct >= 3 * tb.pct || Math.abs(soft.roll) >= 3 * Math.abs(tb.roll)));
}

// --- verdict: finite, no divergence, and the instrument repeats itself.
const nums = [];
for (const o of runs) {
  nums.push(o.defl1g, o.defl38, o.slope, o.deflHold, o.twistHold, o.twistAil, o.t200, o.t400);
  for (const c of Object.keys(o.peak)) nums.push(o.peak[c].F, o.peak[c].strain);
}
results['every airframe reached cruise and was measured'] =
  runs.length === MY_MATS.filter(m => !BUILT_TO_FOLD[m]).length;
results['a material built to fold does not fly the stock airframe to cruise'] = foldRuns.every(f => !f.flew);
results['every measurement is finite'] = nums.every(Number.isFinite);
results['no airframe diverged during the sweep'] = runs.every(o => !o.bad);

// determinism: the whole instrument re-run on one airframe must land on the
// same numbers. Double-generate is GATE GEN's pattern; this is its analogue.
// (2026-09-14: run A IS the tubeFabric row above — the same spec, the same
// instrument; the four compared fields do not read the material key — so
// only B is flown, in the shard that flew tubeFabric)
{
  const a = runs.find(o => o.matKey === 'tubeFabric') || null;
  const spec = JSON.parse(JSON.stringify(GEN_DEFAULT));
  const b = a ? flex('determinism B', buildGen(spec)) : null;
  const same = !a || (b &&
    a.defl1g === b.defl1g && a.slope === b.slope &&
    a.twistAil === b.twistAil && a.deflHold === b.deflHold);
  results['instrument is deterministic'] = !!same;
  if (!same && a && b)
    say(`  determinism drift: defl1g ${a.defl1g} vs ${b.defl1g}, slope ${a.slope} vs ${b.slope}`);
}

say('');
const failed = Object.keys(results).filter(k => !results[k]);
for (const k of Object.keys(results)) say(`  ${results[k] ? 'ok  ' : 'FAIL'}  ${k}`);
const pass = failed.length === 0;
if (!pass) say(`failed: ${failed.join(' | ')}`);
say(pass ? 'GATE FLEX: PASS' : 'GATE FLEX: FAIL');
process.exitCode = pass ? 0 : 1;
