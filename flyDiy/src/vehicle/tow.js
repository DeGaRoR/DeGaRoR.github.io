// ============================================================
// THE TOW LINE (TOW-LAUNCH phase 3, 2026-11-12) - a glider launched behind the car down a runway (an auto-tow). The user:
// "when you select something without an engine, then by default we are getting in a glider tow mode ... we start at the
// start line with the cable and the car". The glider study (futureDesigns/glider-launch/STUDY.md, probe_car_tow.js) proved
// the mechanism: a TENSION-ONLY spring-damper between the car's hitch and the glider's nose hook, applied to the
// aeroplane's solver through its own per-substep hook (sim.onSubstep) as impulses (sim.impulse) - no solver change.
// Pure: no THREE, no DOM. The car is makeVehicle's (vehicle.js); its share of the pull goes back as car.extF.
//
// THE COUPLING. The aeroplane steps its substeps (24-120 a frame), the car its own 4: the line reads the car's hitch at
// the frame's start and its velocity, extrapolated through the frame (the study's frame-lagged coupling, stable with a
// line of a few kN/m), and returns the frame's MEAN pull to the car for its next step.
// THE LINE. EA (N) / L0: a 400 m line of EA 1 MN is 2.5 kN/m - stretchy enough to take the snatch, the probes' nylon.
// Damping for zeta ~0.5 on the glider's mass. A weak link (default 6 kN; a real one is ~1.3-2 x the glider's weight
// class, the auto-tow's ~5-8 kN) breaks it.
// RELEASE. The line's angle above the horizon at the glider past `relDeg` (65 deg: the top of the launch, the glider
// over the car); the car stopped (the runway's end) with the line slack; the weak link; or the player's key (tow.release()).
// ============================================================

// THE TOW HOOK - THE CG RELEASE (the user, 15 Nov: "you should have them towed from an anchor at their main wheel
// position, just forward of it. That's more realistic and may avoid nose over"). A ground launch - the car's tow, a
// winch - pulls at the BELLY release a glider carries for it (Tost Europa G 88 class: GEN_RULES.towHook.cg), just ahead
// of the main wheel; the nose release is the aerotow's. The pull near the wheel and under the CG cannot lever the
// glider over its wheel onto its nose: it rotates into the climb on its own (the old hook - the most forward node in
// the lower half - was the Archaeopteryx's NOSEWHEEL: the line took it up and stood the glider on its nose, 23 deg,
// then rolled it onto a wingtip at 6 s).
//   1. the build's own CG release (refs.towHook, 61_gen_frame: a node on the belly's hard structure `ahead` of the
//      mains) - a hook within TOW_CG.near of the mains' station is the CG one (a nose release stands metres ahead);
//   2. else the same site, unfitted: the station TOW_CG.ahead ahead of the mains, the lowest structure there that is not
//      the gear - the keel node, or a corner ring's bottom pair - every glider and motorglider tows from there.
// With its neighbours within TOW_CG.spread (the release's ring: the pull over the hard nodes round it, not one light
// node). sim.refs() is the solver's def.refs; `refs` may be given (a caller holding the def)
const TOW_CG = { ahead: 0.25, near: 0.8, spread: 0.3, side: 0.6, band: 0.35 };
function towHookNodes(sim, refs) {
  const R = refs || (typeof sim.refs === 'function' ? sim.refs() : null) || {};
  const n = sim.n, p = sim.p, A = sim.axes(), fx = -A[0][0], fy = -A[0][1], fz = -A[0][2], zR = A[2];
  const P = i => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]];
  const mains = (R.mains || []).filter(i => i >= 0 && i < n), gear = new Set([...mains, R.tw, R.tw2].filter(i => i != null && i >= 0));
  // the mains' station (their mean), and a point's along / across / up from it
  let M = null;
  if (mains.length) { M = [0, 0, 0]; for (const i of mains) { const q = P(i); M[0] += q[0] / mains.length; M[1] += q[1] / mains.length; M[2] += q[2] / mains.length; } }
  const rel = (q, o) => { const dx = q[0] - o[0], dy = q[1] - o[1], dz = q[2] - o[2]; return { a: dx * fx + dy * fy + dz * fz, s: dx * zR[0] + dy * zR[1] + dz * zR[2] }; };
  let hook = -1;
  // GLIDERS (WS-524, the user 22 Dec: 'the hook point of the archeopteryx does not match its real one at all'): THE BUILD'S OWN
  // RELEASE, WHICHEVER IT IS. A fitted hook (refs.towHook: the card's nose or CG release, 61_gen_frame) is where the line
  // pulls - the Archaeopteryx's real one is a NOSE release (its maker), and a nose release was dropped here for the belly
  // site because it stood 'metres ahead' of the mains. The unfitted site below is unchanged (the user's 15 Nov law)
  if (R.towHook && R.towHook.length) { const h = R.towHook[0]; if (h >= 0 && h < n && !gear.has(h)) hook = h; }
  if (hook < 0 && M) {
    // (unfitted: the belly at that station - the lowest structure node there, not the gear's, within the body's width; a
    //  frame of corner rings has no keel node, so the hook is that ring's bottom PAIR - the pull on the centreline between
    //  them, as 61_gen_frame ties a fitted release to them)
    let best = Infinity, bi = -1;
    for (let i = 0; i < n; i++) {
      if (gear.has(i)) continue;
      const q = P(i), r = rel(q, M);
      if (Math.abs(r.s) > TOW_CG.side || Math.abs(r.a - TOW_CG.ahead) > TOW_CG.band || q[1] < M[1] + 0.08) continue;   // (above the axle: the belly, not the wheel)
      if (q[1] < best) { best = q[1]; bi = i; }
    }
    if (bi >= 0) {
      const rb = rel(P(bi), M), pair = [];
      for (let i = 0; i < n; i++) { if (gear.has(i)) continue; const q = P(i), r = rel(q, M);
        if (Math.abs(r.a - rb.a) < 0.06 && Math.abs(q[1] - best) < 0.06 && Math.abs(r.s) <= TOW_CG.side) pair.push(i); }
      return pair;
    }
  }
  if (hook < 0) {   // (no mains at all - a float or a hull on the water: the nose, as before)
    const cg = sim.cgPos(); let best = -1e9;
    for (let i = 0; i < n; i++) { const r = rel(P(i), cg), dy = p[i * 3 + 1] - cg[1]; if (Math.abs(r.s) < 0.25 && dy < 0.3 && r.a > best) { best = r.a; hook = i; } }
  }
  const out = [hook], h = P(hook);
  for (let i = 0; i < n; i++) if (i !== hook && !gear.has(i) && Math.hypot(p[i * 3] - h[0], p[i * 3 + 1] - h[1], p[i * 3 + 2] - h[2]) < TOW_CG.spread) out.push(i);
  return out;
}

// THE NOSE RELEASE's site (the aerotow's; the car tow's before 15 Nov): the most forward node near the centre plane in the
// lower half, with its neighbours within 0.3 m - GATE TOW's TAKEUP row tows on it too, the before against the after
function towNoseNodes(sim) {
  const n = sim.n, p = sim.p, A = sim.axes(), cg = sim.cgPos();
  const fx = -A[0][0], fy = -A[0][1], fz = -A[0][2], zR = A[2];
  let hook = -1, best = -1e9;
  for (let i = 0; i < n; i++) {
    const dx = p[i * 3] - cg[0], dy = p[i * 3 + 1] - cg[1], dz = p[i * 3 + 2] - cg[2];
    const ahead = dx * fx + dy * fy + dz * fz, side = dx * zR[0] + dy * zR[1] + dz * zR[2];
    if (Math.abs(side) < 0.25 && dy < 0.3 && ahead > best) { best = ahead; hook = i; }
  }
  const out = [hook];
  for (let i = 0; i < n; i++) if (i !== hook && Math.hypot(p[i * 3] - p[hook * 3], p[i * 3 + 1] - p[hook * 3 + 1], p[i * 3 + 2] - p[hook * 3 + 2]) < 0.3) out.push(i);
  return out;
}

// sim: the glider's makeSim; car: makeVehicle; o: { L0 (400 m), EA (1e6 N), zeta (0.5), weak (6000 N), relDeg (65), hitch
// (the car's body point; default its rear bumper's middle, 0.5 m up), hook: [nodes] }
function makeTowLine(sim, car, o) {
  o = o || {};
  const hook = o.hook || towHookNodes(sim), nh = hook.length;
  const L0 = o.L0 || 400, k = (o.EA || 1e6) / L0;
  const mG = sim.totalM || 300, c = 2 * (o.zeta ?? 0.5) * Math.sqrt(k * mG);
  const WD = typeof GEN_RULES !== 'undefined' && GEN_RULES.towLine && GEN_RULES.towLine.weakDefault;   // (the cert's hook cases read it too)
  const weak = o.weak || (WD && WD.tow) || 6000, relDeg = o.relDeg ?? 65;
  // (the car's drawn tow ball when its sheet has one - vehicleDef's def.hitch, the CAR session's garage cars; else the
  //  reference point's body x less the rear overhang, 0.5 m up: the conquer's)
  const hitchB = o.hitch || car.def.hitch || [car.def.steer.xRef - car.def.foot.rear, 0.5, 0];
  const T = { on: true, released: null, L: 0, T: 0, Tmax: 0, angle: 0, slack: 0, hook, hitch: hitchB, L0, k, c, weak,
              Fcar: [0, 0, 0], frameN: 0, carP: [0, 0, 0], carV: [0, 0, 0], tRel: null };
  const prevHook = sim.onSubstep;   // (no chaining in the solver's setter: one reader; the line is it while attached)
  const hookPos = () => { let x = 0, y = 0, z = 0, vx = 0, vy = 0, vz = 0; for (const i of hook) { x += sim.p[i * 3]; y += sim.p[i * 3 + 1]; z += sim.p[i * 3 + 2]; vx += sim.v[i * 3]; vy += sim.v[i * 3 + 1]; vz += sim.v[i * 3 + 2]; } return [x / nh, y / nh, z / nh, vx / nh, vy / nh, vz / nh]; };
  let acc = [0, 0, 0], accT = 0;
  sim.onSubstep = (s, dt) => {
    if (!T.on) return;
    const t = (s + 1) * dt, hx = T.carP[0] + T.carV[0] * t, hy = T.carP[1] + T.carV[1] * t, hz = T.carP[2] + T.carV[2] * t;
    const H = hookPos(), dx = hx - H[0], dy = hy - H[1], dz = hz - H[2], L = Math.hypot(dx, dy, dz) || 1e-9;
    const ux = dx / L, uy = dy / L, uz = dz / L;
    const rate = (T.carV[0] - H[3]) * ux + (T.carV[1] - H[4]) * uy + (T.carV[2] - H[5]) * uz;   // the stretch rate
    let F = 0;
    if (L > L0) { F = k * (L - L0) + c * rate; if (F < 0) F = 0; }
    T.L = L; T.T = F; if (F > T.Tmax) T.Tmax = F;
    if (F > weak) { T.on = false; T.released = 'the weak link broke (' + (F / 1000).toFixed(1) + ' kN)'; return; }
    if (F > 0) { const J = F * dt / nh; for (const i of hook) sim.impulse(i, ux * J, uy * J, uz * J); }
    acc[0] -= ux * F * dt; acc[1] -= uy * F * dt; acc[2] -= uz * F * dt; accT += dt;
    if (F <= 0) T.slack++;
  };
  // before the frame's steps: the hitch's place and velocity (the car's state at the frame's start)
  T.before = () => {
    const P = car.toWorld(hitchB), A = car.axes(), v = car.st.v, w = car.st.w, cgW = car.toWorld(car.def.cg), r = [P[0] - cgW[0], P[1] - cgW[1], P[2] - cgW[2]];
    T.carP = P; T.carV = [v[0] + w[1] * r[2] - w[2] * r[1], v[1] + w[2] * r[0] - w[0] * r[2], v[2] + w[0] * r[1] - w[1] * r[0]];
    acc = [0, 0, 0]; accT = 0;
  };
  // after the aeroplane's frame: the mean pull back onto the car (for its step), the line's angle, the releases
  T.after = (dtFrame) => {
    if (!T.on) { car.extF = null; return; }
    const m = accT > 0 ? 1 / accT : 0;
    T.Fcar = [acc[0] * m, acc[1] * m, acc[2] * m];
    car.extF = { f: T.Fcar, at: hitchB };
    const H = hookPos(), dx = H[0] - T.carP[0], dz = H[2] - T.carP[2], dy = H[1] - T.carP[1];
    T.angle = Math.atan2(dy, Math.hypot(dx, dz)) * 180 / Math.PI;
    // THE TOP OF THE LAUNCH: the line past relDeg, or the climb over - above 30 m with the line slack for 2 s (the glider
    // has caught up with its own line), or its angle no higher than 4 s ago (a pilot releases there: hanging on, the
    // glider overruns the car and porpoises on a slack line - measured: at 275 m, 45 s on, it banked 26 deg)
    const agl = H[1] - (o.groundAt ? o.groundAt(H[0], H[2]) : T.carP[1]);
    T.hist = T.hist || []; T.hist.push([T.tOn || 0, T.angle]); while (T.hist.length && T.hist[0][0] < (T.tOn || 0) - 4) T.hist.shift();
    T.slackT = T.T <= 0 ? (T.slackT || 0) + dtFrame : 0;
    if (T.angle > relDeg) T.release('the top of the launch (the line ' + T.angle.toFixed(0) + ' deg up)');
    else if (agl > 30 && T.slackT > 2) T.release('the top of the launch (the line slack at ' + agl.toFixed(0) + ' m)');
    else if (agl > 30 && T.angle > 20 && T.hist.length > 30 && (T.tOn || 0) > 10 && T.angle <= T.hist[0][1]) T.release('the top of the launch (the climb over at ' + agl.toFixed(0) + ' m)');
    else if (Math.abs(car.out.u) < 0.3 && T.T <= 0 && T.tOn > 5) T.release('the car stopped');
    T.tOn = (T.tOn || 0) + dtFrame;
  };
  T.release = (why) => { if (!T.on) return; T.on = false; T.released = why || 'released by the pilot'; car.extF = null; };
  T.detach = () => { T.on = false; car.extF = null; if (sim.onSubstep !== undefined) sim.onSubstep = prevHook || null; };
  return T;
}

// THE LAUNCH'S PLAN AND THE CAR'S DRIVER (WS-134, 10 Dec; the user: "go for the archeopteryx fix"): each glider towed its
// own way. Every glider was pulled at 28 m/s into a 32 deg climb whatever it weighed: the Archaeopteryx (166 kg, off the
// ground at 17 m/s) ran up to 38 m/s and broke the 6 kN link at 97 m, nose high. THE CAUSE (measured): the line pulls at
// the pod's belly, well under the CG, so it lifts the nose; over ~1.5 x its weight the full nose-down elevator no longer
// holds it, the climb steepens, the pull grows, the link goes. A slower car alone did not cure it.
//   towPlan(def, Vs) -> { v, pull, maxPitch }: a glider whose own launch speed (the winch's, winch_mode.js: the larger of
//     1.6 Vs and 1.15 VClimb) is within TOW_DRV.near of 28 m/s, or over it, is towed as before (the motorglider 25.9, the
//     LS4 34.0); a slower one is a LIGHT glider (the Archaeopteryx 18.4): at its own speed, a shallow climb, a soft pull
//   makeTowDriver(D, line, plan, sim): step(dt), before the driver's own D.step - the cap on the car's speed (D.vMax) is
//     plan.v; while the line pulls over plan.pull x the glider's weight (smoothed over TOW_DRV.tau), or the glider flies
//     faster than TOW_DRV.vAir x plan.v, the driver lifts off, never under TOW_DRV.kMin plan.v, and comes back gently.
//     Neither is reached by the motorglider (1.62 x its weight, 1.40 x 28 m/s) or the LS4: their launches are as they were
const TOW_DRV = { near: 0.9, kVs: 1.6, kClimb: 1.15, std: { v: 28, pull: 1.65, maxPitch: 32 }, light: { pull: 1.0, maxPitch: 20 },
                  vAir: 1.45, kAir: 3, kMin: 0.7, tau: 0.4, off: 6, offMax: 3, on: 0.6, nose: 20, noseMax: 30,
                  // GLIDERS (WS-524, A0 22 Dec: 'a slow take-up phase, then full pull, not a snatch'): TAKE UP SLACK - the car
                  // creeps at take.v (m/s) until the line holds take.T of the planned pull for take.hold s (or take.maxT s at
                  // most), then ALL OUT. The car drove off at its full pace into 2 m of slack: the line came taut at ~3.5 m/s,
                  // its damper alone 2.3 kN - the Archaeopteryx's 80 daN line (weak link 1.6 kN) broke before it rolled
                  take: { v: 1.0, T: 0.15, hold: 0.5, maxT: 12 },
                  // GLIDERS (WS-524, gliders-size2): A HEAVY GLIDER IS TOWED NEARER ITS OWN SPEED - the standard car held 28 m/s
                  // whatever the glider: the LS4 full of water (own launch speed 34.0) sat on its tail at 1.28 Vs, the wing at
                  // 60 % of its stall AoA, lift = weight to the percent - off the ground on one flight, a rejected take-off on the
                  // next for +3 kg. The car now runs at the glider's own speed, at most carMax (m/s, 120 km/h: a tow car on a
                  // strip); under std.v as before (the motorglider 25.9 stays at 28)
                  carMax: 33.3 };
// GLIDERS (WS-524, A0 for the user 22 Dec): THE GLIDER'S OWN LINE FORCE - a card's gear.towLineDaN (def.params.towLineN, N) is the
// pull the driver holds (plan.pull, as a share of the glider's weight, mG kg) and its WEAK LINK (plan.weak: towLineWeakK x
// it, GEN_RULES.towLine.weakK); without it the plan is as before (the 6 kN link, the class pull). A glider broken by our
// own over-strong pull is our bug: the Archaeopteryx's maker gives 80 daN
const towLineWeakK = () => (typeof GEN_RULES !== 'undefined' && GEN_RULES.towLine && GEN_RULES.towLine.weakK) || 2;
function towPlan(def, Vs, mG) {
  const ap = def && def.params && def.params.ap, v = Math.max(TOW_DRV.kVs * (Vs || 0), TOW_DRV.kClimb * ((ap && ap.VClimb) || 0));
  const plan = v > 0 && v < TOW_DRV.near * TOW_DRV.std.v ? Object.assign({ v }, TOW_DRV.light)
    : Object.assign({}, TOW_DRV.std, { v: Math.min(TOW_DRV.carMax, Math.max(TOW_DRV.std.v, v)) });
  const FL = def && def.params && +def.params.towLineN;
  if (FL > 0) { plan.lineN = FL; plan.weak = towLineWeakK() * FL; if (mG > 0) plan.pull = FL / (mG * 9.81); }
  return plan;
}
function makeTowDriver(D, line, plan, sim) {
  const v = plan.v, W = (sim.totalM || 300) * 9.81, S = { v, cap: v, T: 0, eased: 0, capMin: v, take: true, takeT: 0, tautT: 0 };
  const TK = TOW_DRV.take, pullN = () => plan.lineN || plan.pull * W;
  D.vMax = TK.v;   // (taking up the slack first)
  S.step = (dt) => {
    if (!line.on) return;
    if (S.take) {   // (TAKE UP SLACK: creep until the line holds, then all out)
      S.takeT += dt; S.tautT = line.T > TK.T * pullN() ? S.tautT + dt : 0;
      if (S.tautT >= TK.hold || S.takeT >= TK.maxT) S.take = false; else { D.vMax = TK.v; return; }
    }
    S.T += (Math.hypot(line.Fcar[0], line.Fcar[1], line.Fcar[2]) - S.T) * Math.min(1, dt / TOW_DRV.tau);
    const c = sim.cgVel(), over = Math.max(S.T / pullN() - 1, TOW_DRV.kAir * (Math.hypot(c[0], c[1], c[2]) / (TOW_DRV.vAir * v) - 1));
    if (over > 0) { S.cap = Math.max(TOW_DRV.kMin * v, S.cap - Math.min(TOW_DRV.offMax, TOW_DRV.off * over) * dt); S.eased += dt; }
    else if (S.cap < v) S.cap = Math.min(v, S.cap + TOW_DRV.on * dt);
    S.capMin = Math.min(S.capMin, S.cap); D.vMax = S.cap;
  };
  return S;
}

// GLIDERS (WS-524, 22 Dec): THE RELEASE EASED - off the line the hands lowered the nose to the glide's attitude at once (the
// gain 0.06 at the elevator's stop, the winch's climb trim still held): the LS4 off the winch's top (374 m) lost 59 m in the
// 2 s before the pilot took it and dived on to 51 m/s. A pilot eases forward: the wanted attitude walks down from the one
// held at the release at TOW_REL.rate deg/s to the glide's, the climb's trim bleeds off in TOW_REL.trimTau s, the pitch rate damped
const TOW_REL = { rate: 8, trimTau: 1, damp: 0.015 };
const relWant = (st, pitch, glide, dt) => { if (st.p0 == null) { st.p0 = pitch; st.t = 0; } st.t += dt || 0; return Math.max(glide, Math.min(st.p0, glide + 30) - TOW_REL.rate * st.t); };
// THE TOWED GLIDER'S HANDS (the gate's; the page's player flies): wings level on the ailerons, the nose on the line with
// the rudder, the pitch by height - never past `maxPitch`
function makeTowHands(sim, o) {
  o = o || {};
  const g0 = o.ground || 0, maxP = o.maxPitch ?? TOW_DRV.std.maxPitch, maxPull = o.pull ?? TOW_DRV.std.pull;   // (towPlan's)
  const cl = (x, m) => Math.max(-m, Math.min(m, x));
  // (the signs are the glider study's, flown: probe_aerotow - bank + = the right wing down, a negative aileron rolls it up;
  //  the nose left of the line + , a negative rudder yaws it right)
  // THE WING RUNNER (the user via A0, 15 Nov - a glider on one wheel rests on a wingtip): a person at the right wingtip
  // holds the wings level - a vertical hand on the tip, a spring and a damper on the bank, at most WING_RUN.F - and runs
  // with it to WING_RUN.V (a sprint), then lets go; the ailerons have the air by then. Its tip: the node farthest to the
  // right at the start
  // right at the start (makeWingRunner below - WS-090 shares it with the winch launch and a launch flown by hand)
  let bank0 = null, pitch0 = null, head0 = null, pull = 0, gI = 0, bF = null, rF = 0; const rel = {};   // (rel: the release eased, TOW_REL)
  const runner = o.wingRunner !== false ? makeWingRunner(sim) : null;
  const hands = (tow, dt) => {
    const A = sim.axes(), xA = A[0], zR = A[2], cg = sim.cgPos(), agl = cg[1] - g0, v = sim.cgVel(), V = Math.hypot(v[0], v[1], v[2]);
    const pitch = Math.asin(cl(-xA[1], 1)) * 57.3, bankR = -Math.asin(cl(zR[1], 1)) * 57.3;
    const rate = bank0 == null || !(dt > 0) ? 0 : (bankR - bank0) / dt; bank0 = bankR;
    // GLIDERS (WS-524, 24 Dec): THE ROLL'S RATE SMOOTHED, as the wing runner's (makeWingRunner, gliders-fix3): the bank read off
    // the lattice carries the wing's own flex, and its frame-to-frame rate flipped the ground aileron between +-0.7 every
    // step - on the Archaeopteryx's car tow it twisted the wing into its tip-skid struts, which yielded at the rotation
    // (gliders-skid2: first at cap t 10.60, the sized frame); the winch's hands carry no rate and showed none
    const bPrev = bF, k1 = dt > 0 ? Math.min(1, dt / WING_RUN.tauB) : 1, k2 = dt > 0 ? Math.min(1, dt / WING_RUN.tauR) : 1;
    bF = bF == null ? bankR : bF + (bankR - bF) * k1; rF += ((bPrev == null || !(dt > 0) ? 0 : (bF - bPrev) / dt) - rF) * k2;
    const pRate = pitch0 == null || !(dt > 0) ? 0 : (pitch - pitch0) / dt; pitch0 = pitch;
    const gam = Math.atan2(v[1], Math.hypot(v[0], v[2])) * 57.3;   // (the flight path's angle)
    hands.runF = runner ? runner(dt) : 0;
    const fx = -xA[0], fz = -xA[2];
    let headL = 0;
    if (tow && tow.on) { const dx = tow.carP[0] - cg[0], dz = tow.carP[2] - cg[2], l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;   // the line's direction
      headL = Math.atan2(fx * uz - fz * ux, fx * ux + fz * uz) * 57.3; }   // + the nose left of the line
    // GLIDERS (WS-524, gliders-board1: the push down Skyline Altiport ran 9 and 16 m off its 6 m strip - with no line the rudder
    //  held nothing): a launch with NO line and an o.axis { x, z, ux, uz } (the strip's centre line, the way it runs) steers for
    //  a point o.axis.ahead (40 m) down that line, as the tow steers for the car; no axis = as before
    else if (!tow && o.axis) { const Ax = o.axis, al = (cg[0] - Ax.x) * Ax.ux + (cg[2] - Ax.z) * Ax.uz + (Ax.ahead || 40), tx = Ax.x + Ax.ux * al - cg[0], tz = Ax.z + Ax.uz * al - cg[2], l = Math.hypot(tx, tz) || 1;
      headL = Math.atan2(fx * (tz / l) - fz * (tx / l), fx * (tx / l) + fz * (tz / l)) * 57.3; }
    const onG = sim.wheelsOnGround() > 0;
    // the pitch: on the ground the elevator neutral to 15 m/s (the tail lifts with the speed), then the flying attitude;
    // in the air up by the height made - the auto-tow's steep climb under the line's pull
    // (o.vRot, GLIDERS WS-524: the speed the attitude is taken at - 15 m/s by default; the push gives its glider's own, 1.15 Vs:
    //  the Archaeopteryx, Vs 11.5, rolled down the slope at 14 m/s on its nose skid with the elevator neutral and broke its nose bay)
    if (onG && V < (o.vRot ?? 15)) { sim.ctl.de = 0; gI = 0; }
    else {
      const off = !tow || !tow.on;
      let want = onG ? 6 : off ? (tow ? relWant(rel, pitch, o.glidePitch ?? 0, dt) : (o.glidePitch ?? 0)) : Math.min(maxP, 6 + Math.max(0, agl) * 0.45);   // (released - or no line at all, a push start down a slope: the glide's attitude)
      // THE ANGLE OF ATTACK HELD (15 Nov): a CG release rotates the glider nose-up by itself - the winch launch's whole
      // point - so on the line the attitude never leads the flight path by more than TOW_AOA (lower near the ground,
      // where a wing that drops has no room): the Archaeopteryx, lifted off at 18.6 m/s, pitched to 13 deg in a
      // second, stalled a wing and rolled to 80 deg on full aileron. The pitch's rate damps the elevator
      if (tow && tow.on && !onG) want = Math.min(want, gam + (agl < 15 ? TOW_AOA.low : TOW_AOA.high));
      // THE LINE'S PULL WATCHED (WS-134): over the plan's pull the hands lower the nose, as a pilot does on a fast launch
      if (tow && tow.on && !onG) {
        pull += (Math.hypot(tow.Fcar[0], tow.Fcar[1], tow.Fcar[2]) / (sim.totalM * 9.81) - pull) * Math.min(1, (dt || 0) / 0.2);
        if (pull > maxPull) want -= Math.min(TOW_DRV.noseMax, TOW_DRV.nose * (pull - maxPull));
      }
      // (GLIDERS WS-524: ON THE GROUND the attitude is REACHED - the P alone left the LS4 2 deg short of its 6 (the weight on
      //  the wheel holds the nose), the wing at 59 % of its stall AoA at 1.24 Vs, and it rolled at 28 m/s to the car's stop;
      //  the pilot's gentle back-pressure is this integral, no wind-up at the stop, let go in the air)
      if (onG) { const u0 = 0.06 * (want - pitch) + gI; if (Math.abs(u0) < 0.7 || (u0 > 0) !== (want > pitch)) gI = cl(gI + 0.03 * (want - pitch) * (dt || 0), 0.5); }
      else gI *= Math.exp(-(dt || 0) / 1.5);
      sim.ctl.de = cl(0.06 * (want - pitch) - 0.015 * pRate + gI, 0.7);
    }
    // (the wings on the ROLL: firmer, damped by the bank's rate and with no heading in them - on one wheel a drift of 8 deg
    //  puts a 15 m wing's tip on the grass, and its drag then rolls the glider over; in the air as before)
    sim.ctl.da = onG ? cl(-0.08 * bF - 0.02 * rF, 0.7) : cl(-0.03 * bankR + 0.02 * headL, 0.7);
    // (the rudder DAMPED by the heading's rate: undamped, the nose swung 4.6 deg either side of the line in 0.7 s, and on
    //  one tall wheel each swing's tyre force - 0.8 m under the CG - rolled the glider; at the lift-off the ailerons lost it)
    const hRate = head0 == null || !(dt > 0) ? 0 : (headL - head0) / dt; head0 = headL;
    sim.ctl.dr = cl(-0.04 * headL - 0.03 * hRate, 0.7);
    sim.ctl.thr = 0;
    return { pitch, bank: bankR, agl, headL, runF: hands.runF };
  };
  return hands;
}
// (the runner: a hand of at most 200 N on the tip, ~700 N a radian of bank and its rate damped, to 6 m/s - a sprint)
const WING_RUN = { V: 6, F: 200, k: 700, c: 250, reach: 0.6, tauB: 0.05, tauR: 0.1, slew: 600 };   // (the filters short, the slew the guard: at 0.15 / 0.3 s GATE WINCH's LS4 runner lagged, 1.6 deg at the let-go against 1.2 without one)
// THE WING RUNNER ON ITS OWN (WS-090, 28 Nov - the register: "for sailplanes with a single/central wheel, keep the wings
// level during initial launch until sufficient lift is generated, analogous to a person running alongside and holding the
// wingtip"): makeWingRunner(sim) -> run(dt), called once a 1/60 s step while the launch rolls; it returns the hand's force
// (N, 0 once let go). The tow's hands carry one (above); the winch's hands carry one (winch.js makeWinchHands); a launch
// flown BY HAND gets one from its mode (drive_mode.js / winch_mode.js towPre) - the person at the tip is there whoever flies
function makeWingRunner(sim) {
  const cl = (x, m) => Math.max(-m, Math.min(m, x));
  let tip = -1, bank0 = null, on = true, bF = null, rF = 0, F0 = 0;
  { const c0 = sim.cgPos(), z0 = sim.axes()[2]; let best = -1e9;
    for (let i = 0; i < sim.n; i++) { const s = (sim.p[i * 3] - c0[0]) * z0[0] + (sim.p[i * 3 + 1] - c0[1]) * z0[1] + (sim.p[i * 3 + 2] - c0[2]) * z0[2]; if (s > best) { best = s; tip = i; } } }
  // GLIDERS (WS-524): THE HAND ON THE TIP, NOT ON ONE NODE. It pushed its 200 N on the single outermost node - on the
  // Archaeopteryx the tip skid's own node, grams: hammered to 35 m/s at rest once the glider had settled onto a tip (bank 11
  // deg, the hand at its 200 N), the wing yielded and a tail brace broke (gliders-still-wip). A hand holds the tip's
  // structure: the force goes on every node within WING_RUN.reach of the tip, shared by mass (the tow hook's own spread)
  const grip = [], gripM = [];
  if (tip >= 0) { let M = 0; for (let i = 0; i < sim.n; i++) { const d = Math.hypot(sim.p[i * 3] - sim.p[tip * 3], sim.p[i * 3 + 1] - sim.p[tip * 3 + 1], sim.p[i * 3 + 2] - sim.p[tip * 3 + 2]); if (d <= WING_RUN.reach && sim.m[i] > 0) { grip.push(i); M += sim.m[i]; } }
    for (const i of grip) gripM.push(M > 0 ? sim.m[i] / M : 1 / grip.length); }
  return dt => {
    if (!on || tip < 0) return 0;
    const v = sim.cgVel(), V = Math.hypot(v[0], v[1], v[2]), bankR = -Math.asin(cl(sim.axes()[2][1], 1)) * 57.3;
    // GLIDERS (WS-524): A PERSON'S HAND, NOT A SERVO AT THE FRAME RATE. The bank read off the lattice carries the wing's own
    // flex (the tips move ~1 m/s for seconds after the placement, master too), and its frame-to-frame rate flipped the hand
    // between +-200 N every step: it pumped the wing's flex until a tail brace broke at rest (gliders-fix3). The bank and its
    // rate are smoothed (tauB, tauR) and the hand's force changes at most WING_RUN.slew N/s
    const k1 = dt > 0 ? Math.min(1, dt / WING_RUN.tauB) : 1, k2 = dt > 0 ? Math.min(1, dt / WING_RUN.tauR) : 1;
    const bPrev = bF; bF = bF == null ? bankR : bF + (bankR - bF) * k1;
    rF += ((bPrev == null || !(dt > 0) ? 0 : (bF - bPrev) / dt) - rF) * k2; bank0 = bankR;
    if (V >= WING_RUN.V || sim.wheelsOnGround() === 0) { if (V >= WING_RUN.V) on = false; F0 = 0; return 0; }   // (let go - the run is over for good)
    const Fw = cl(WING_RUN.k * bF / 57.3 + WING_RUN.c * rF / 57.3, WING_RUN.F);   // (bank + = the right wing down: lift it)
    const F = F0 = dt > 0 ? F0 + cl(Fw - F0, WING_RUN.slew * dt) : Fw;
    for (let k = 0; k < grip.length; k++) sim.impulse(grip[k], 0, F * dt * gripM[k], 0);
    return F;
  };
}
// (the angle of attack the hands allow on the line, deg: under 15 m up, and above)
const TOW_AOA = { low: 6, high: 9 };

// (THE SLOPE'S PULL, 12 Nov - the stopgap that rolled a push start down Skyline Altiport while the solver's ground pushed
//  straight up - is gone: the solver's ground pushes along the terrain's normal now (TOW-LAUNCH slope reaction, 30_solver.js,
//  GATE SLOPE), and the two together would have doubled the slope)

// THE LINE'S END (the user via A0, 15 Nov: "a ring, the line meeting it"): the Tost ring pair a tow rope ends in - the
// LARGE ring (54 mm, 6 mm stock) in the release's jaw, the SMALL one (40 mm) linked through it, crossed at right angles,
// and the rope's eye spliced round the small one (a thimble, 6 cm of doubled rope). For the page's rope: towRingRig(THREE)
// -> { group, pose(hook [x,y,z], toward [x,y,z]) } - the large ring hung at the release's jaw (the hook nodes' mean), the
// pair laid along the line to the first point of the drawn rope. Bright galvanised steel; ~1.3 k triangles.
function towRingRig(T) {
  const g = new T.Group(); g.name = 'towRings';
  const steel = new T.MeshStandardMaterial({ userData: { progOwner: 'vehicles / tow line / ring steel' }, color: 0xc9ccd0, metalness: 0.85, roughness: 0.32 });
  const rope = new T.MeshStandardMaterial({ userData: { progOwner: 'vehicles / tow line / rope eye' }, color: 0xf2e6c8, metalness: 0, roughness: 0.9 });
  const big = new T.Mesh(new T.TorusGeometry(0.027, 0.003, 10, 32), steel);
  const small = new T.Mesh(new T.TorusGeometry(0.020, 0.0028, 10, 28), steel);
  // (the eye: 0.8 of a loop, its gap turned to face along the line - the two legs leave it forward into the doubled rope)
  const eyeG = new T.TorusGeometry(0.016, 0.0045, 8, 24, Math.PI * 1.6); eyeG.rotateZ(Math.PI * 1.2);
  const eye = new T.Mesh(eyeG, rope);
  const tail = new T.Mesh(new T.CylinderGeometry(0.0045, 0.0045, 0.06, 8), rope);
  for (const m of [big, small, eye, tail]) { m.castShadow = true; g.add(m); }
  const X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3(), M = new T.Matrix4(), q = new T.Quaternion();
  const place = (m, at, x, y, z) => { M.makeBasis(x, y, z); q.setFromRotationMatrix(M); m.quaternion.copy(q); m.position.copy(at); };
  return { group: g, pose(hook, toward) {
    // the line's direction (u), a side (s) square to it and level, and the third (w)
    const u = new T.Vector3(toward[0] - hook[0], toward[1] - hook[1], toward[2] - hook[2]); if (u.lengthSq() < 1e-9) u.set(1, 0, 0); u.normalize();
    const s = new T.Vector3().crossVectors(u, new T.Vector3(0, 1, 0)); if (s.lengthSq() < 1e-6) s.set(0, 0, 1); s.normalize();
    const w = new T.Vector3().crossVectors(s, u).normalize();
    const H = new T.Vector3(hook[0], hook[1], hook[2]);
    // a torus lies in its own x-y plane: the large ring's plane holds the line and the vertical (u, w); its far edge in the jaw
    const cBig = H.clone().addScaledVector(u, 0.022);
    place(big, cBig, X.copy(u), Y.copy(w), Z.copy(s));
    // the small ring through it, crossed: its plane (u, s)
    const cSmall = cBig.clone().addScaledVector(u, 0.027 + 0.020 - 0.006);
    place(small, cSmall, X.copy(u), Y.copy(s), Z.copy(w).negate());
    // the rope's eye round the small ring's far side, and the doubled rope leaving it
    const cEye = cSmall.clone().addScaledVector(u, 0.020);
    place(eye, cEye, X.copy(u).negate(), Y.copy(w), Z.copy(s).negate());
    const cTail = cEye.clone().addScaledVector(u, 0.016 + 0.03);
    place(tail, cTail, X.copy(s), Y.copy(u), Z.copy(w));   // (a right-handed basis: s x u = w; the cylinder's axis along the line)
    return cTail.clone().addScaledVector(u, 0.03).toArray();   // (where the drawn rope begins)
  } };
}

if (typeof module !== 'undefined') module.exports = { towHookNodes, towNoseNodes, makeTowLine, towPlan, towLineWeakK, TOW_REL, relWant, makeTowDriver, TOW_DRV, makeTowHands, makeWingRunner, towRingRig, TOW_CG, WING_RUN, TOW_AOA };
