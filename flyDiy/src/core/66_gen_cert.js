// ============================================================
// THE CERTIFICATE (G1830-G1834, DMG-D2a; DEFORM-AND-BREAK §4.3 (c), ruling dm1).
//
// TREE-CRASH judged a member on its PHYSICS: it yields at sigY x A (GEN_CRASH, its billed section). That is calibration
// (a) of §4.3 and it is crash-only: on the validated builds the worst member reaches 0.17-0.36 of its yield at the 3.8 g
// limit on the bench, so nothing a pilot can do in the air ever bends the aeroplane. The certificate anchors each
// member to the loads the aeroplane is CERTIFIED for, the way a real one is sized: the generator runs the cases a
// certification runs, records every member's peak force at LIMIT load (the per-member envelope F_l, tension and
// compression apart), and the solver stamps the member from it (30_solver.js certStamp, behind params.damage, only when
// the def carries a certificate), never past its physics (TREE-CRASH's material x section, D1a's seams and Euler):
//   - tension, ductile: the first set just past the limit, Fy = max(F_l x yTol, Fy_floor); the break at the certified
//     ultimate times the card's margin and the member's own, Fu = max(1.5 F_l m x uMember, Fu_floor), over a short
//     plastic travel (etu); brittle (spruce - its ragged stages kept, its scatter only upward -, carbon): Fy = Fu;
//   - a JOINT (D1a's seams: the fitting - the wing root, the strut, the tail, the mount, the float struts -, the rivet
//     line, the glue line, the opening's frame) is brittle at 1.5 F_l m x uFit: the part comes off as a part (§4.4) at
//     the card's broke-at, every member between the joints holding 1.15 x longer (see uFit / uMember below: FAR
//     23.625's 15 %, kept between the two, on the side the lattice can show);
//   - compression: the member crushes (perfectly plastic, to its kink) at the certified ULTIMATE, never at the limit -
//     a member perfectly plastic at its limit would be a mechanism one hair past it, the wing folding at 3.81 g -
//     Fc = min(max(1.5 F_l,c m x uMember, Fc_floor), its physics), the physics being D1a's Euler on a tube member: a
//     slender tube still buckles where the card would allow more (where a bad design shows);
//   - the FLOORS (kappa x the member's D1a physics) keep a member no certified case loads from being paper; a crash
//     into the ground or a trunk meets members past every certified case, and there the floors and Euler govern.
// The gear's own members keep D1a's limits (the gear bracket, §7.3, is DMG-D2b's).
//
// THE CASES (FAR 23 normal category; the sections named are written from the regulation's text as recalled, not from
// a search summary, and are A0's to open on the box before a number of theirs becomes a gate: §1, §11.2 #7):
//   ON THE SOLVER'S OWN AIR (sim.probe live: the strips' span and chord distribution, the aerofoil's pitching moment
//   twisting the box, the controls' loads on their strips, the propeller's thrust and wash), the aeroplane as it flies
//   (the flight box, G610), each case a static equilibrium of the lattice's own force law with whatever the loads leave
//   unbalanced taken by the rigid body's acceleration (inertia relief - nothing supports it):
//     the V-n corners (23.333/23.335/23.337): A (V_A, +3.8 g, trimmed), D (V_D, +3.8 g, trimmed), the negative limit
//     at V_C (-0.4 x 3.8 = -1.52 g); A and D again with the checked manoeuvre's pitching acceleration on top
//     (23.423(b)); the rolling pull (23.349: 2/3 of the limit, the aileron full, both ways); the elevator hard over at
//     V_D and the rudder hard over at V_A from 1 g, suddenly (x dynCtl: a stick snapped over is a step on an elastic
//     tail);
//   THE ENGINE ON ITS MOUNT (23.561(b): 9 g forward, 3 up, 6 down, 1.5 either way, ultimate) and THE AIRFRAME STOPPED
//   AT ITS NOSE (23.561's 9 g forward, the reaction at the propeller: a trunk at a taxi's pace);
//   THE BENCH (the garage's own rig, 65_gen_loadtest: the fuselage on trestles, inverted, the bags at 3.8 g with the
//   wing's own weight, the true box) - the static answer the rig converges to (to 0.05 %), so a bench run to the limit
//   leaves no set by construction;
//   DYNAMIC, the real sim under the probe: THE DROP (23.473: GATE TREECRASH's own, at the 10 ft/s cap, no lift), a
//   floatplane's BOW LANDING (23.527-23.529: TREECRASH's float nose-in), and THE FLIGHT TEST (23.307: the pull flown to
//   the limit - the airframe's own dynamics, read up to the step the wing's load first reaches it).
// Linear algebra: a dense Cholesky of ~300-400 degrees of freedom per stiffness, Newton on the tangent to the
// equilibrium (a few rounds a case). The dynamic cases are most of the cost: with DMG-D2b's gear cases 13-46 s a build
// in node, 8-24 s since G1891 (the settle shared, a wheel landing's window 1.2 s - the same envelope to the bit; GATE
// DMGCERTCOST). THE COST IS NEVER IN THE GARAGE'S EDIT LOOP: the page asks for the certificate when the aeroplane rolls
// out, on the bench's thread (bench_worker.js 'cert'), and stamps the live sim when it lands (app.js certKick); the
// bench's test to destruction takes it from there; the gates call genCertify / genCertAttach (cached by the spec's
// hash). G1891: the page keeps it across page loads (IndexedDB, bench_worker.js certStoreGet / certStorePut).
// ============================================================
// THE CATEGORY'S LIMIT (GEN_CATEGORY, 60_gen_spec): the corners at its Nz, the ultimate at GEN_CERT's 1.5 x - a normal
// build reads GEN_CERT.limit itself (3.8), to the bit
const genCertLim = def => { const S = def && def.spec; return S && S.category && typeof genCatNz === 'function' ? genCatNz(S, def.parts && def.parts.gauge && def.parts.gauge.W0) : GEN_CERT.limit; };
// the negative limit (as a positive g): GEN_CERT.neg x the limit, or the class's own (the transport's -1.0 g, FAR 25.337(c))
const genCertNegG = (def, L) => { const C = typeof GEN_CATEGORY !== 'undefined' && def && def.spec ? GEN_CATEGORY[def.spec.category] : null; return C && C.negG != null ? C.negG : GEN_CERT.neg * L; };
const genCertUlt = def => genCertLim(def) * GEN_CERT.ult / GEN_CERT.limit;
const GEN_CERT = {
  limit: GEN_LOAD_LIMIT,     // 23.337(a), the normal category's +3.8 g
  ult: GEN_LOAD_ULT,         // 23.303: 1.5 x limit
  neg: 0.4,                  // 23.337(b): the negative limit at least 0.4 x the positive
  roll: 2 / 3,               // 23.349: the rolling condition at 2/3 of the positive limit
  // WS-524 THE LAUNCHING LOADS (EASA CS-22 Amendment 3, read from its text): Qnom = max(qW x the maximum weight, qMin)
  // (22.581(b)(2): 1.3 x, 500 daN), the winch's 1.2 Qnom (22.583(b)(1)), the hook's attachment at 125 % (22.585(a))
  launch: { qW: 1.3, qMin: 5000, winchK: 1.2, hookK: 1.25 },
  m: 1.05,                   // the margin the card prints: a joint breaks at 1.5 F_l m (DEFORM §4.3: m ~ 1.0-1.1)
  yTol: 1.01,                // the first set at 1.01 x the envelope (the rig's substep peaks round its static answer)
  etu: 0.01,                 // a certified ductile member's plastic travel to its break: a built-up member (a spar cap, a
                             // stringer panel) gives within a percent or two, not the coupon's 8-10 % (D1a's rivet line:
                             // 2 %). Measured: at 10 % the metal Cessnas' box yields from 3.9 g and sheds its load, and the
                             // strut lets go at 6.9-7.3 g, past the card; at 2 %, 6.1-6.2 g; at 1 %, 6.06-6.10 g
  // THE FITTING FACTOR, READ AS THE LATTICE NEEDS IT (the coordinator's ruling asked for, HANDOVER G1831): the brief's
  // literal stamp (a fitting at 1.15 x the member's certified break) puts every joint 15 % past the members it joins,
  // so on every certified build the first thing to break is the middle of a member (§7.2 forbids it) and the joints
  // hold to 1.15 x 1.5 m x the limit (6.9 g at m 1.05; 7.2 at 1.1) - past §7.4's over-g row (the ultimate x 1.1 breaks
  // AT A FITTING, at the g on the card). In the lattice a joint member IS the bolt and the tube (D1a: no separate
  // bolt), and §7.2's own reason - "joints and cutouts are where a crash finds the structure: load concentration and
  // fasteners, not the certified strength" - is the concentration the 15 % is written for. So the 15 % stays between
  // the joint and the members, on the side the lattice can show: the joint lets go at the card's broke-at (1.5 F_l m),
  // every member between joints 1.15 x further. Both readings measured (GATE DMGCERT's evidence)
  uMember: 1.15,             // an ordinary member breaks at 1.5 F_l m x uMember
  uFit: 1,                   // a joint at 1.5 F_l m x uFit
  kappa: 0.1,                // the floor: kappa x the member's physics (the census: HANDOVER G1831, kappa.json)
  hookSpread: 0.3,           // WS-524: the tow line's nodes, within this of the hook (tow.js TOW_CG.spread)
  gustUde: 15.24,            // WS-539: 23.333(c)'s derived gust at V_C, 50 ft/s (the tail gust cases 23.425 / 23.443)
  dynCtl: 2,                 // the controls' hard-over cases, suddenly applied: twice the static load
  dropCap: true,             // the drop at 23.473(d)'s 10 ft/s cap rather than the build's own V (GATE TREECRASH drops there)
  flapN: 2.0,                // G1836 (DMG-D2b): 23.345's positive limit with the flaps extended (as recalled)
  ctlFlown: { hold: 0.3 },   // G1836: the controls flown at V_A - full one way, full the other, s each
  tailAsymMax: 0.8,          // G1836: 23.427(b)'s other side, 100 - 10 (n - 1) %, at most 80 %
  landK: 1.5,                // G1836: the airframe behind the gear at the gear's ultimate in the landing / ground / water cases
  rough: { A: 0.04, lam: 3, V: 8, secs: 12 },
  // G1891 (DMG-CERTCOST): A LANDING'S WINDOW, frames after the release (60 a second). On WHEELS the peaks that set the
  // envelope come in the first impact and its first rebound: the last frame that moved any member's envelope on the
  // three wheel builds was 14 / 13 / 42 of D2a's 120 (the Cub / the Jodel / the metal Cessna; tools/
  // dmg_certcost_evidence.js), so 1.2 s keeps every one of them, to the bit. On the WATER a float keeps porpoising and
  // the struts' peaks still move at 98-119 frames: the floats keep the 2 s
  win: { wheels: 72, water: 120 },
  weave: { V: 0.6, hold: 0.5 },   // G1836: a floatplane's run-out, the rudder hard over and back (s each way, 3 cycles) at 0.6 V_S0  // G1836: 23.491's roughest ground (a stated field: bumps of A m, lam m apart), at V m/s
  // G1835 (DMG-D2b): THE GEAR'S BRACKET (30_solver gearStamp; DEFORM §7.3): a wheel's gear gives in compression with no
  // set to its limit - where a steel section sized for the ultimate yields (yUlt: 1.5 x 4130's ty / tu = 1.18), then crushes at that load over its own TRAVEL (the share of a member's length it gives
  // before it kinks and its attach lets go), per archetype - a spring-steel leg is the energy absorber and spreads a
  // long way, an oleo bottoms and its strut bends, a bungee's lug or bracket hardly gives; the nose fork its own. In
  // tension every gear joint is its lug, brittle at the ultimate. floorW: every gear joint holds at least this share
  // of the aeroplane's weight at its limit (the cross wires and snap-blockers no case loads much: with no floor they
  // would be paper; at 0.25 W the metal Cessna's cross brace sits at 0.60 of its yield in a crosswind rollout)
  leg: { yTol: 1.01, yUlt: 1.5 * GEN_CRASH.tubeFabric.ty / GEN_CRASH.tubeFabric.tu, floorW: 0.25, bungee: { travel: 0.04 }, spring: { travel: 0.15 }, oleo: { travel: 0.10 }, nose: { travel: 0.06 } },
  // G1835 (DMG-D2b): THE GROUND AND WATER LOADS (genCertGroundLoads; FAR 23 as recalled, A0 to open them) and the gear's
  // own landings (genCertDrop's attitudes)
  gearDrop: { roll: 4, noseUp: 8, stepPitch: 0, xwind: 0.2 },   // the gear's landings: one wheel / float first (deg of
                             // roll), a tricycle's tail-down (deg nose-up), a float's step attitude, the drift (x V_S0)
  ground: { sideV: 1.33, sideIn: 0.5, sideOut: 0.33,        // 23.485
            brakeV: 1.33, brakeMu: 0.8,                     // 23.493
            nMin: 2.67,                                     // 23.473(g): the landing's limit inertia load factor at least
            twSide: 1,                                      // 23.497(b)
            noseK: 2.25, noseAft: 0.8, noseFwd: 0.4, noseSide: 0.7,   // 23.499
            C1: 0.012, nwMin: 0, lift: 2 / 3, oneFloat: 0.75 },      // 23.527 / 23.529 / 23.535
};
// the landing, ground and water cases (genCertify's names): the airframe takes them at GEN_CERT.landK
const GEN_CERT_LAND = /^(drop|bow|taxiRough|g[A-Z]|w[A-Z])/;
// the controls flown (genCertFlownCtl): a member's larger peak certifies it both ways
const GEN_CERT_RING = /^flown(Elev|Rud)/;
// G1895 (DMG-TUNE): THE FLOOR OUTSIDE THE WING. GEN_CERT.kappa (0.1) is the floor D2a's census sized ON THE WING: from 0.2
// it lifts the wing's strut and root joints off the certificate (the Cub's and the twin's first joint drifts, at 0.3 it
// jumps to 9 g), so it stays the wing's - the wing's members, its root, strut and interplane joints and their links -
// where the card's broke-at and the set past the limit live. Everywhere else (the fuselage, the engine mount, the tail,
// the tanks) no card is read, and the 0.1 made a member a tenth of the material it is billed for: on the five validated
// builds 40-77 % of the members sat on it (the Cub's 4130 fuselage tubes at 3-4 kN in tension where a 1/2 x 0.035 in
// tube - the smallest of a Cub's truss, as recalled - yields at ~16 kN; the engine mount's tubes and bolts at 5 kN, so
// one wing strike's yaw took the engine off). `body`: the floor there is half the member's physics - the smallest real
// member of a class is about half the section the generator bills the class at (the Cub's 1/2-5/8 in diagonals against
// its 1 in longerons' 74 mm2, as recalled from the type's tube schedule, not opened), and a mount at 0.5 x its 4130
// tube's fitting break (~25 kN) is one AN5 bolt in single shear (25.6 kN, the AN bolt table as recalled). Kept apart
// from GEN_CERT: the envelope (and its cache key, DMGCERTCOST's reference) does not depend on it.
const GEN_CERT_FLOOR = { body: 0.5 };
const GEN_CERT_V = 9;        // the certificate's own version (a cached answer is only valid for the rules that made it);
// WS-772 (Deform, 30 Dec): THE BOAT'S OWN WATER CASES - the regulation's text AS RECALLED (23.527 / 23.529 for a hull,
// 23.535 for its auxiliary floats: A0 opens the text before any of its numbers becomes a gate). Before them a boat's
// certificate had no water case at all (its parts.floats is the hull plus two tip floats or sponsons, never the twin
// pair the water branch asked for): its hull and its float ties were sized by the wheel cases on the hull's gunwales and
// the gear joints' floor (0.25 W), the tip and sponson ties 1.4-2.5 % of their physics (ws772-11b, W9). The constants are
// kept apart from GEN_CERT and enter the certificate's and the sizing map's keys ONLY on the builds they apply to
// (genCertWaterOn): a land plane's certificate, its key and its map are the same to the bit.
//   C5        23.535(b): the auxiliary float's step load L = C5 V_S0^2 W^(2/3) / (tan^(2/3) beta (1 + r_y^2)^(2/3)) (kt, lb)
//   betaMin   23.535(b): the deadrise read at the step, not less than 15 deg
//   capSub    23.535(b): L need not exceed this many times the weight of the water the float displaces submerged
//   ausUp     23.535(d): the unsymmetrical step load's upward part, x L
//   ausSide   23.535(d): its side part, x tan(beta) L, inboard and outboard
//   hullUnsSide 23.529(b): the hull's unsymmetrical step landing, the side part x tan(beta) of the upward 0.75
//   rhoW      fresh water, kg/m3
const GEN_CERT_WATER = { v: 1, C5: 0.0053, betaMin: 15, capSub: 3, ausUp: 0.75, ausSide: 3.25, hullUnsSide: 0.25, rhoW: 1000 };
function genCertWaterOn(spec) {   // the builds a hull (61_gen_frame hullGear) or amphibian floats (AMPH_FLOATS) are drawn on
  const g = spec && spec.gear; if (!g) return false;
  if (g.hull && Array.isArray(g.hull.sta) && (g.type === 'hull' || g.type === 'tricycle')) return true;
  return g.type === 'floats' && !!(g.floats && g.floats.amph && g.retract);
}
function genCertWaterKey(spec, params) {
  return genCertWaterOn(spec) ? (params && params.certWaterOld ? ':wold' : ':water' + JSON.stringify(GEN_CERT_WATER)) : '';
}
                             // 2: G1835-G1836 (DMG-D2b) - the gear's cases, the ground and water loads, the flaps;
                             // 3: G1891 (DMG-CERTCOST) - the settle shared, a wheel landing's window 1.2 s (the same envelope);
                             // 4: G1826 (DMG-DRIVE) - the engine's torque, side and gyroscopic loads on its mount (23.361 / .363 / .371)
                             //    (merged after CERTCOST, which had also taken 3: a stored certificate without the drive cases is stale)
                             // 5: G2014 (DMG-NOSE) - the nose's 9 g reacted at either corner (impactNoseL / R), the mount's mirror pairs alike
                             // 6: G2361-G2363 (DMG-MOUNTRIG) - the nose engine on a mount ring (new members), its tubes and its isolators each one kind
                             // 7: G2366 (DMG-BUNDLE-GREEN) - the whole airframe built symmetric (every member and its mirror one envelope)
                             // 8: WS-524 (Deform 22 Dec) - the static solve converges (round 0 capped, a line search, rounds on while
                             //    the residual falls); a case that still does not is named (unconv), never stamped; the load steps (round 3);
//    an oleo tailwheel's piston locked in the static frame (round 4, the PC-6's 29 cases)
//    9: WS-524 (Deform 23 Dec) - the launch hook read from CS-22's text (GEN_CERT.launch): Qnom = max(1.3 W, 500 daN, the
//    weak link), the winch from 0 deg, the hook's attachment at 125 % + W sideways, a sailplane's nose

// is the damage layer on for this def? (30_solver's own DMG_ON: params.damage, else the page's ?damage, else the
// default) - the page asks before it spends a thread on a certificate
function genDamageOn(def) {
  const P = (def && def.params) || {};
  return (P.damage ?? (typeof FLYDIY_DAMAGE === 'boolean' ? FLYDIY_DAMAGE
          : typeof GEN_DAMAGE_DEFAULT !== 'undefined' && GEN_DAMAGE_DEFAULT)) === true && typeof GEN_CRASH !== 'undefined';
}
// SEAPLANES-LAND (A0 8 Nov): HULL-B50 recalibrated the carbon and glass frame rows (GEN_MATERIALS: members, k, c) with no
// version - a design framed in one of them folds its row into its key and re-certifies once; any other frame's key is
// byte-identical to before (the rows of the other materials never moved)
const GEN_CERT_MAT_KEYED = ['carbon', 'glass'];
function genCertMatTag(spec) {
  const m = spec && (spec.material || (spec.fuselage && spec.fuselage.material));
  return GEN_CERT_MAT_KEYED.indexOf(m) >= 0 && typeof GEN_MATERIALS !== 'undefined' ? '|mat:' + m + JSON.stringify(GEN_MATERIALS[m]) : '';
}
// LIVERY-MANAGER (the user 13 Nov: "looks good, let's go with it", Q5): THE KEY IS BLIND TO THE LIVERY, as the plaque
// has been since A9 (bench.js BENCH_COSMETIC, 66b CERT_COSMETIC; the user 21 Sep: "liveries or paint colours should not
// lead to a re-certification"). The colours, the finish (sections, decals, texts, glass, wear), the name and the
// registration (meta) and the file's version are not what genCertify measures, so a livery swap, a new registration or
// a rename keeps the stored certificate. paint.JOB STAYS IN: the colour coats weigh (GEN_FINISH kgM2, 61_gen_frame
// "PAINT HAS MASS"), and the certificate's loads see that mass. Once, every stored certificate missed and was computed
// again on the plane's next roll-out (its own thread, 8-24 s); no version moved. (`name` and `reg` too: genAlias
// copies meta's two onto the built spec's top level, S.name / S.reg.)
const GEN_CERT_KEY_LOOK = ['paint', 'finish', 'meta', 'v', 'name', 'reg'];
function genCertKeySpec(spec) {
  const c = {};
  for (const k of Object.keys(spec)) if (GEN_CERT_KEY_LOOK.indexOf(k) < 0) c[k] = spec[k];
  if (spec.paint && typeof spec.paint === 'object' && spec.paint.job != null) c.paint = { job: spec.paint.job };
  // (HEAT-NET ADVISORY: the keys the join measures for the advisory air model alone are not the certificate's - 62_gen_aero
  // genHeatAdviceOff, a no-op while nothing advisory is written or once the network decides)
  if (c.cooling && typeof genHeatAdviceOff === 'function') c.cooling = genHeatAdviceOff(c.cooling);
  return c;
}
// ---- the build's key: the spec, else the frame's own numbers -----------------------------------------------------
function genCertKey(def) {
  let h = 0x811c9dc5;
  const mix = s => { for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; };
  mix('cert' + GEN_CERT_V + JSON.stringify(GEN_CERT) + (typeof PHYSICS_V !== 'undefined' ? PHYSICS_V : ''));
  // (G2827: the cage's STOL rows at "off" are the absent rows - the key every build had before the STOL wing)
  // CERT-KEY-BITS (REAL-CANON, 13 Nov) + LIVERY-MANAGER (genCertKeySpec: the look left out of the key): the resolved spec's numbers at 12 significant digits - an angle the build derives
  // through atan / pow can differ in its last bit between the page's V8 and node's (the Cub's tail.dorsal.angle,
  // 25.201123645475068 in Chromium, ...075 in node), and the certificate store's key must be one key everywhere
  if (def.spec) mix(JSON.stringify(genCertKeySpec(def.spec), (k, v) => k === 'cage' && typeof genStolCageOff === 'function' ? genStolCageOff(v)
    : (typeof v === 'number' && isFinite(v) && !Number.isInteger(v) ? +v.toPrecision(12) : v)));
  if (def.spec) { const mt = genCertMatTag(def.spec); if (mt) mix(mt); }   // (HULL-B50: a carbon / glass frame's rows)
  if (def.spec) mix(genCertWaterKey(def.spec, def.params));   // (WS-772: the boats' and amphibians' water cases, theirs alone)
  else {
    for (const nd of def.nodes) mix(nd.p.join(',') + ':' + nd.m);
    for (const b of def.beams) mix(b.a + ',' + b.b + ',' + b.k + ',' + (b.kTrue || '') + ',' + (b.cls || ''));
  }
  mix(':' + def.nodes.length + ':' + def.beams.length);
  return h.toString(16);
}

// ---- the static solver -------------------------------------------------------------------------------------------
// K u = f on the lattice as the solver builds it: each beam an axial spring k e e^T (and a pre-tensioned wire's
// geometric stiffness T / L (I - e e^T)), each shape-matched cluster the spring toward its rigid fit the projection
// is (30_solver shapeMatch: the fraction (omega dt)^2 of the way each substep = omega^2 m per node off the rigid
// fit; a rigid cluster's al = 1 is omega = 1 / dt), linearised about the def's own geometry. A tiny mass-weighted
// regularisation (eps M) makes the free body solvable: self-equilibrated loads have no component along its rigid
// modes, so it moves nothing they load. `pinned` (the bench's trestles) removes those nodes' degrees of freedom.
function genCertSystem(def, opt) {
  const n = def.nodes.length, P = opt.pos || null;
  const nodes = P ? def.nodes.map((nd, i) => ({ p: [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], m: nd.m })) : def.nodes;
  const pin = opt.pinned || null;
  const dof = new Int32Array(n * 3).fill(-1);
  let N = 0;
  for (let i = 0; i < n; i++) if (!pin || !pin[i]) for (let j = 0; j < 3; j++) dof[i * 3 + j] = N++;
  const K = new Float64Array(N * N), lin = [];
  const X = new Float64Array(n * 3);
  for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) X[i * 3 + j] = nodes[i].p[j];
  const kOf = opt.kOf;
  const B = def.beams, Lb = new Float64Array(B.length);
  const add = (ia, ib, blk) => {
    for (let r = 0; r < 3; r++) { const dr = dof[ia * 3 + r]; if (dr < 0) continue;
      for (let c = 0; c < 3; c++) { const dc = dof[ib * 3 + c]; if (dc < 0) continue; K[dr * N + dc] += blk[r * 3 + c]; } }
  };
  const blk = new Float64Array(9), nblk = new Float64Array(9);
  for (let bi = 0; bi < B.length; bi++) {
    const b = B[bi], pa = nodes[b.a].p, pb = nodes[b.b].p;
    let ex = pb[0] - pa[0], ey = pb[1] - pa[1], ez = pb[2] - pa[2];
    const L = Math.hypot(ex, ey, ez) || 1e-9; ex /= L; ey /= L; ez /= L;
    Lb[bi] = L;
    const k = kOf(b);
    if (!(k > 0)) continue;
    // (the axial stiffness only: a rigging wire's pre-tension alone is not a self-equilibrated set, and its geometric
    // stiffness would resist a rigid turn; the equilibrium (genCertForces) carries every member's force exactly, the
    // pre-tension - 30_solver reset's L0 = L (1 - pre) - included)
    const e = [ex, ey, ez];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { const v = k * e[r] * e[c]; blk[r * 3 + c] = v; nblk[r * 3 + c] = -v; }
    add(b.a, b.a, blk); add(b.b, b.b, blk); add(b.a, b.b, nblk); add(b.b, b.a, nblk);
  }
  // the clusters: omega^2 (M - M R (R^T M R)^-1 R^T M) on their nodes
  const dt = 1 / (60 * (opt.sub || 24));
  for (const Cl of def.clusters || []) {
    const idx = Cl.nodes || []; if (idx.length < 2) continue;
    const w = Cl.omega > 0 ? Math.min(Cl.omega, 1 / dt) : 1 / dt, w2 = w * w;
    const nc = idx.length;
    let M = 0, cx = 0, cy = 0, cz = 0;
    for (const i of idx) { const mi = nodes[i].m; M += mi; cx += mi * nodes[i].p[0]; cy += mi * nodes[i].p[1]; cz += mi * nodes[i].p[2]; }
    cx /= M; cy /= M; cz /= M;
    // R: 3 nc x 6 (translations, rotations theta x q); MR and G = R^T M R
    const R = new Float64Array(nc * 3 * 6);
    for (let k = 0; k < nc; k++) {
      const p = nodes[idx[k]].p, qx = p[0] - cx, qy = p[1] - cy, qz = p[2] - cz;
      for (let j = 0; j < 3; j++) R[(k * 3 + j) * 6 + j] = 1;
      // theta x q: rot x -> (0, -qz, qy); rot y -> (qz, 0, -qx); rot z -> (-qy, qx, 0)
      R[(k * 3 + 1) * 6 + 3] = -qz; R[(k * 3 + 2) * 6 + 3] = qy;
      R[(k * 3) * 6 + 4] = qz; R[(k * 3 + 2) * 6 + 4] = -qx;
      R[(k * 3) * 6 + 5] = -qy; R[(k * 3 + 1) * 6 + 5] = qx;
    }
    const MR = new Float64Array(nc * 3 * 6);
    for (let r = 0; r < nc * 3; r++) { const mi = nodes[idx[(r / 3) | 0]].m; for (let c = 0; c < 6; c++) MR[r * 6 + c] = mi * R[r * 6 + c]; }
    const G = new Float64Array(36);
    for (let a = 0; a < 6; a++) for (let c = 0; c < 6; c++) { let s = 0; for (let r = 0; r < nc * 3; r++) s += R[r * 6 + a] * MR[r * 6 + c]; G[a * 6 + c] = s; }
    const Gi = genCertInv(G, 6);
    // H = MR Gi
    const H = new Float64Array(nc * 3 * 6);
    for (let r = 0; r < nc * 3; r++) for (let c = 0; c < 6; c++) { let s = 0; for (let a = 0; a < 6; a++) s += MR[r * 6 + a] * Gi[a * 6 + c]; H[r * 6 + c] = s; }
    const m3 = nc * 3, Kc = new Float64Array(m3 * m3), ix = new Int32Array(m3);
    for (let r = 0; r < m3; r++) ix[r] = idx[(r / 3) | 0] * 3 + (r % 3);
    for (let r = 0; r < m3; r++) for (let c = 0; c < m3; c++) {
      let s = 0; for (let a = 0; a < 6; a++) s += H[r * 6 + a] * MR[c * 6 + a];
      Kc[r * m3 + c] = w2 * ((r === c ? nodes[idx[(r / 3) | 0]].m : 0) - s);
    }
    lin.push({ idx: ix, Kc });
    for (let r = 0; r < m3; r++) { const dr = dof[ix[r]]; if (dr < 0) continue;
      for (let c = 0; c < m3; c++) { const dc = dof[ix[c]]; if (dc < 0) continue; K[dr * N + dc] += Kc[r * m3 + c]; } }
  }
  // the regularisation: eps M, eps far under the lattice's own stiffest-to-lightest ratio
  let kmax = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const d = dof[i * 3 + j]; if (d >= 0) kmax = Math.max(kmax, K[d * N + d] / nodes[i].m); }
  const eps = 1e-9 * kmax;
  for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const d = dof[i * 3 + j]; if (d >= 0) K[d * N + d] += eps * nodes[i].m; }
  if (!genCertChol(K, N)) return null;
  return { N, dof, K, Lb, kOf, def, X, lin, eps, free: !!opt.free };
}
function genCertInv(A, n) {
  const M = Float64Array.from(A), I = new Float64Array(n * n);
  for (let i = 0; i < n; i++) I[i * n + i] = 1;
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r * n + c]) > Math.abs(M[p * n + c])) p = r;
    if (p !== c) for (let k = 0; k < n; k++) { let t = M[c * n + k]; M[c * n + k] = M[p * n + k]; M[p * n + k] = t; t = I[c * n + k]; I[c * n + k] = I[p * n + k]; I[p * n + k] = t; }
    const d = M[c * n + c] || 1e-30;
    for (let k = 0; k < n; k++) { M[c * n + k] /= d; I[c * n + k] /= d; }
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r * n + c]; if (f) for (let k = 0; k < n; k++) { M[r * n + k] -= f * M[c * n + k]; I[r * n + k] -= f * I[c * n + k]; } }
  }
  return I;
}
// in-place Cholesky (the lower triangle holds L); false if not positive definite
function genCertChol(A, N) {
  for (let j = 0; j < N; j++) {
    const rj = j * N;
    let d = A[rj + j];
    for (let k = 0; k < j; k++) d -= A[rj + k] * A[rj + k];
    if (!(d > 0)) return false;
    d = Math.sqrt(d); A[rj + j] = d;
    const inv = 1 / d;
    for (let i = j + 1; i < N; i++) {
      const ri = i * N;
      let s = A[ri + j];
      for (let k = 0; k < j; k++) s -= A[ri + k] * A[rj + k];
      A[ri + j] = s * inv;
    }
  }
  return true;
}
function genCertBack(S, f) {
  const N = S.N, A = S.K, y = new Float64Array(N);
  for (let i = 0; i < N; i++) { let s = f[i]; const ri = i * N; for (let k = 0; k < i; k++) s -= A[ri + k] * y[k]; y[i] = s / A[ri + i]; }
  for (let i = N - 1; i >= 0; i--) { let s = y[i]; for (let k = i + 1; k < N; k++) s -= A[k * N + i] * y[k]; y[i] = s / A[i * N + i]; }
  return y;
}
// the members' forces for nodal loads F (n * 3, the frame the system was built in): the EQUILIBRIUM of the lattice's
// own force law, not the linear answer - the true box's members are so stiff (1.7e7 N/m on the metal Cessna's wing)
// that a 7 cm bend's second-order stretch reads 30 kN in a linear field, and the load's P-delta moves a root member
// by 3-4 %. Modified Newton on the one factorisation: u += K0^-1 r(u), r the loads plus every member's
// k (|x_b - x_a| - L0) along its CURRENT direction (a wire slack carries nothing: 30_solver's law), the clusters' pull
// toward their rigid fit (linear: they barely turn) and the regularisation; to a micrometre or 40 rounds
// (bench-one-1: `cap` - optional, Float64Array(nb * 2): each member's tension and compression caps, the force it carries
//  at most (perfectly plastic past it; its tangent the geometric part alone). Without it, every bit as before)
function genCertForces(sysOf, F, cap, u0) {
  const S = sysOf(null); if (!S) return null;
  const def = S.def, n = F.length / 3, dof = S.dof, B = def.beams, P = S.X, N = S.N;
  const u = new Float64Array(n * 3), x = new Float64Array(n * 3), r = new Float64Array(N);
  const out = new Float64Array(B.length), E = new Float64Array(B.length * 4);
  let lam = 1;   // the share of the load applied (WS-524 round 3: the load steps below)
  // (WS-505: u0, a converged answer of a nearby load - the bench's capped continuation walks the load up from it)
  if (u0) u.set(u0);
  const resid = () => {
    for (let i = 0; i < n * 3; i++) x[i] = P[i] + u[i];
    r.fill(0);
    for (let i = 0; i < n * 3; i++) if (dof[i] >= 0) r[dof[i]] = lam * F[i];
    for (let bi = 0; bi < B.length; bi++) {
      const b = B[bi], k = S.kOf(b);
      if (!(k > 0)) { out[bi] = 0; continue; }
      const a3 = b.a * 3, b3 = b.b * 3;
      let ex = x[b3] - x[a3], ey = x[b3 + 1] - x[a3 + 1], ez = x[b3 + 2] - x[a3 + 2];
      const L = Math.hypot(ex, ey, ez) || 1e-9; ex /= L; ey /= L; ez /= L;
      let Fb = k * (L - S.Lb[bi] * (1 - (b.pre || 0)));
      if (b.tens && Fb < 0) Fb = 0;
      if (cap) { const ct = cap[bi * 2], cc = cap[bi * 2 + 1]; if (Fb > ct) Fb = ct; else if (Fb < -cc) Fb = -cc; }
      out[bi] = Fb; E[bi * 4] = ex; E[bi * 4 + 1] = ey; E[bi * 4 + 2] = ez; E[bi * 4 + 3] = L;
      const da = dof[a3], db = dof[b3];
      if (da >= 0) { r[da] += Fb * ex; r[da + 1] += Fb * ey; r[da + 2] += Fb * ez; }
      if (db >= 0) { r[db] -= Fb * ex; r[db + 1] -= Fb * ey; r[db + 2] -= Fb * ez; }
    }
    for (const T of S.lin) {
      const { idx, Kc } = T, m3 = idx.length;
      for (let p = 0; p < m3; p++) { const dp = dof[idx[p]]; if (dp < 0) continue; let s = 0; for (let q = 0; q < m3; q++) s += Kc[p * m3 + q] * u[idx[q]]; r[dp] -= s; }
    }
    for (let i = 0; i < n * 3; i++) if (dof[i] >= 0) r[dof[i]] -= S.eps * def.nodes[(i / 3) | 0].m * u[i];
    // THE FREE BODY (the flight cases): the loads are fixed in direction while the frame bends under them, so the
    // bent geometry leaves a small net force and moment; the body's own acceleration takes it (the inertia relief of
    // genCertRelieve, on the residual, about the current CG), so nothing turns the solve into a rigid drift
    if (S.free) {
      let M = 0, cx = 0, cy = 0, cz = 0;
      for (let i = 0; i < n; i++) { const m = def.nodes[i].m; M += m; cx += m * x[i * 3]; cy += m * x[i * 3 + 1]; cz += m * x[i * 3 + 2]; }
      cx /= M; cy /= M; cz /= M;
      let Fx = 0, Fy = 0, Fz = 0, Mx = 0, My = 0, Mz = 0;
      const I = [0, 0, 0, 0, 0, 0, 0, 0, 0];
      for (let i = 0; i < n; i++) {
        const m = def.nodes[i].m, rx = x[i * 3] - cx, ry = x[i * 3 + 1] - cy, rz = x[i * 3 + 2] - cz;
        const fx = r[dof[i * 3]], fy = r[dof[i * 3 + 1]], fz = r[dof[i * 3 + 2]];
        Fx += fx; Fy += fy; Fz += fz; Mx += ry * fz - rz * fy; My += rz * fx - rx * fz; Mz += rx * fy - ry * fx;
        const r2 = rx * rx + ry * ry + rz * rz;
        I[0] += m * (r2 - rx * rx); I[4] += m * (r2 - ry * ry); I[8] += m * (r2 - rz * rz); I[1] -= m * rx * ry; I[2] -= m * rx * rz; I[5] -= m * ry * rz;
      }
      I[3] = I[1]; I[6] = I[2]; I[7] = I[5];
      const Ii = genCertInv(I, 3), ax = Fx / M, ay = Fy / M, az = Fz / M;
      const al = [Ii[0] * Mx + Ii[1] * My + Ii[2] * Mz, Ii[3] * Mx + Ii[4] * My + Ii[5] * Mz, Ii[6] * Mx + Ii[7] * My + Ii[8] * Mz];
      for (let i = 0; i < n; i++) {
        const m = def.nodes[i].m, rx = x[i * 3] - cx, ry = x[i * 3 + 1] - cy, rz = x[i * 3 + 2] - cz;
        r[dof[i * 3]] -= m * (ax + al[1] * rz - al[2] * ry);
        r[dof[i * 3 + 1]] -= m * (ay + al[2] * rx - al[0] * rz);
        r[dof[i * 3 + 2]] -= m * (az + al[0] * ry - al[1] * rx);
      }
    }
  };
  // the tangent at u: each member's k e e^T + (F / L)(I - e e^T) along its current line (a slack wire: nothing)
  const tangent = () => {
    const K = new Float64Array(N * N), blk = new Float64Array(9);
    for (let bi = 0; bi < B.length; bi++) {
      const b = B[bi], k = S.kOf(b);
      if (!(k > 0)) continue;
      if (b.tens && out[bi] <= 0) continue;
      const e = [E[bi * 4], E[bi * 4 + 1], E[bi * 4 + 2]], g = out[bi] / E[bi * 4 + 3];
      const kk = (cap && (out[bi] >= cap[bi * 2] || out[bi] <= -cap[bi * 2 + 1])) ? k * 1e-4 : k;   // (at its cap: plastic)
      for (let q = 0; q < 3; q++) for (let c = 0; c < 3; c++) blk[q * 3 + c] = kk * e[q] * e[c] + g * ((q === c ? 1 : 0) - e[q] * e[c]);
      for (const [ia, ib, sg] of [[b.a, b.a, 1], [b.b, b.b, 1], [b.a, b.b, -1], [b.b, b.a, -1]])
        for (let q = 0; q < 3; q++) { const dr = dof[ia * 3 + q]; if (dr < 0) continue;
          for (let c = 0; c < 3; c++) { const dc = dof[ib * 3 + c]; if (dc >= 0) K[dr * N + dc] += sg * blk[q * 3 + c]; } }
    }
    for (const T of S.lin) { const { idx, Kc } = T, m3 = idx.length;
      for (let p = 0; p < m3; p++) { const dr = dof[idx[p]]; if (dr < 0) continue; for (let q = 0; q < m3; q++) { const dc = dof[idx[q]]; if (dc >= 0) K[dr * N + dc] += Kc[p * m3 + q]; } } }
    // a slack wire can leave a mode with no stiffness of its own (a wire-braced stab at negative g): the shift grows
    // until the tangent factors (Levenberg-Marquardt's damping; the residual, not the tangent, is the answer)
    const K0 = K.slice();
    for (let sh = S.eps; sh < 1e12 * (S.eps + 1); sh *= 100) {
      for (let i = 0; i < n * 3; i++) if (dof[i] >= 0) K[dof[i] * N + dof[i]] += sh * def.nodes[(i / 3) | 0].m;
      if (genCertChol(K, N)) return { N, K };
      K.set(K0);
    }
    return null;
  };
  // Newton: the first step on the system's own factorisation (the linear answer), then the tangent's, to a micrometre
  // WS-524 (Deform 22 Dec, A0's go): THE SOLVE THAT RAN AWAY. Round 0's linear step was taken whole; on a frame with a soft
  // mode it ran metres down it (the LS4's stab swaying on its root ties: 6.1 m, then 59 rounds of 2 cm steps never walked
  // back, residual 2.8e7 N - its 3.9 MN envelope stamped on a 4 kN fitting), and 49 of the fleet's 63 builds had such a
  // case governing members (W4 deform-w4-certconv; the validated set among them). Now: (1) round 0 is capped too, at
  // GEN_CERT_STEP0 (a frame's own deflection is centimetres; past it the linear step is the soft mode's guess); (2) a step
  // that makes the residual clearly worse (x GEN_CERT_LS) is halved, up to 6 times; (3) past the 60 rounds the solve runs
  // on, up to GEN_CERT_ROUNDS, while its residual still falls (-1 % over each 6 rounds); (4) out.res is the residual over
  // the largest applied load, so a case at rest to that share is an answer even with a step still moving (put())
  const rmax = () => { let m = 0; for (let i = 0; i < N; i++) { const a = Math.abs(r[i]); if (a > m) m = a; } return m; };
  let Fm = 0; for (let i = 0; i < n * 3; i++) if (dof[i] >= 0 && Math.abs(F[i]) > Fm) Fm = Math.abs(F[i]);
  let it = 0, du = Infinity, T = S, rn, rn6 = Infinity, every = 6, it0 = 0;
  const u1 = new Float64Array(n * 3);
  const newton = () => {
  resid(); rn = rmax(); du = Infinity; rn6 = Infinity;
  for (it0 = it; du > 1e-6 && it - it0 < GEN_CERT_ROUNDS; it++) {
    const j = it - it0;
    if (j % 6 === 0) { if (j >= 60 && !(rn < 0.99 * rn6)) break; rn6 = rn; }
    if ((j === 0 && it0 > 0) || j === 1 || (j > 1 && j % every === 0)) T = tangent() || T;   // the tangent once, refreshed every 6 rounds (every round on the load steps)
    const y = genCertBack(T, r);
    // a step capped at 2 cm a node (the frame's own deflections are centimetres; a larger step is the slack modes'
    // linear guess, never the answer) - round 0 at GEN_CERT_STEP0
    let ym = 0; for (let i = 0; i < N; i++) if (Math.abs(y[i]) > ym) ym = Math.abs(y[i]);
    // (WS-524 round 2: the 2 cm cap after round 0 is lifted to GEN_CERT_STEP0 too - the line search now refuses the
    // soft mode's runaway, and a 15 m glass wing's tip moves more than 60 x 2 cm at its limit: the LS4's bench case
    // stopped at round 60 still walking, conv 0.020 m, its envelope not stamped, its root fittings then sized to 9.9 kN)
    const cS = GEN_CERT_STEP0;
    if (ym > cS) { const q = cS / ym; for (let i = 0; i < N; i++) y[i] *= q; }
    u1.set(u);
    let a = 1, rn1;
    for (let ls = 0; ; ls++) {
      du = 0;
      for (let i = 0; i < n * 3; i++) if (dof[i] >= 0) { const d = a * y[dof[i]]; u[i] = u1[i] + d; if (Math.abs(d) > du) du = Math.abs(d); }
      resid(); rn1 = rmax();
      if (!(rn1 > GEN_CERT_LS * rn) || ls >= 6) break;
      a *= 0.5;
    }
    rn = rn1;
  }
  };
  newton();
  // WS-524 round 3 (Deform 23 Dec): A SOLVE THAT STILL FAILS IS RETRIED IN LOAD STEPS. A 15 m glass wing at its limit
  // bends through a geometry its unloaded tangent does not know (the LS4's own bench case: 60 rounds, residual 3.4 x the
  // load, its root fittings then sized to 9.9 kN - W4 deform-w4-ls4g); the classic cure is continuation: from rest, a
  // fifth of the load at a time, each step's answer the next one's start, the tangent refreshed every round. Only a case
  // the plain solve left unanswered pays for it, so every converged certificate keeps its numbers to the bit.
  if (!(du < GEN_CERT_CONV) && !(rn / Math.max(1, Fm) < GEN_CERT_RES)) {
    const u0 = u.slice(), du0 = du, rn0 = rn, out0 = out.slice(), E0 = E.slice();
    u.fill(0); every = 1;
    for (const l of [0.2, 0.4, 0.6, 0.8, 1]) { lam = l; newton(); }
    if (!(rn < rn0)) { u.set(u0); du = du0; rn = rn0; out.set(out0); E.set(E0); }   // (the steps did no better: the first answer stands)
    out.steps = 5;
  }
  out.U = i => u[i]; out.u = u; out.iters = it; out.conv = du; out.res = rn / Math.max(1, Fm);
  return out;
}

// ---- the loads ---------------------------------------------------------------------------------------------------
// the wing's lift (or the stab's) as unit node weights: each strip its area's share, then its own node weights
function genCertDist(def, kinds, sideF) {
  const w = new Float64Array(def.nodes.length);
  let A = 0;
  const S = def.strips.filter(s => kinds.indexOf(s.kind) >= 0);
  for (const s of S) A += s.area;
  if (!(A > 0)) return null;
  for (const s of S) {
    let z = 0, ws = 0; for (const q of s.w) { z += def.nodes[q[0]].p[2] * q[1]; ws += q[1]; }
    const f = sideF ? sideF(z / (ws || 1), s) : 1;
    for (const q of s.w) w[q[0]] += f * (s.area / A) * q[1];
  }
  return w;
}
function genCertMass(def) {
  let M = 0, cx = 0, cy = 0, cz = 0;
  for (const nd of def.nodes) { M += nd.m; cx += nd.m * nd.p[0]; cy += nd.m * nd.p[1]; cz += nd.m * nd.p[2]; }
  return { M, c: [cx / M, cy / M, cz / M] };
}
// whatever the applied loads leave unbalanced is the rigid body's acceleration: -m (a + alpha x r) on every node
function genCertRelieve(def, F) {
  const n = def.nodes.length, { M, c } = genCertMass(def);
  let Fx = 0, Fy = 0, Fz = 0, Mx = 0, My = 0, Mz = 0;
  const I = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (let i = 0; i < n; i++) {
    const p = def.nodes[i].p, m = def.nodes[i].m, rx = p[0] - c[0], ry = p[1] - c[1], rz = p[2] - c[2];
    const fx = F[i * 3], fy = F[i * 3 + 1], fz = F[i * 3 + 2];
    Fx += fx; Fy += fy; Fz += fz;
    Mx += ry * fz - rz * fy; My += rz * fx - rx * fz; Mz += rx * fy - ry * fx;
    const r2 = rx * rx + ry * ry + rz * rz;
    I[0] += m * (r2 - rx * rx); I[4] += m * (r2 - ry * ry); I[8] += m * (r2 - rz * rz);
    I[1] -= m * rx * ry; I[2] -= m * rx * rz; I[5] -= m * ry * rz;
  }
  I[3] = I[1]; I[6] = I[2]; I[7] = I[5];
  const Ii = genCertInv(I, 3);
  const ax = Fx / M, ay = Fy / M, az = Fz / M;
  const al = [Ii[0] * Mx + Ii[1] * My + Ii[2] * Mz, Ii[3] * Mx + Ii[4] * My + Ii[5] * Mz, Ii[6] * Mx + Ii[7] * My + Ii[8] * Mz];
  for (let i = 0; i < n; i++) {
    const p = def.nodes[i].p, m = def.nodes[i].m, rx = p[0] - c[0], ry = p[1] - c[1], rz = p[2] - c[2];
    F[i * 3]     -= m * (ax + al[1] * rz - al[2] * ry);
    F[i * 3 + 1] -= m * (ay + al[2] * rx - al[0] * rz);
    F[i * 3 + 2] -= m * (az + al[0] * ry - al[1] * rx);
  }
  return F;
}
// THE FLIGHT CASES ON THE SOLVER'S OWN AIR (G1830): the aeroplane at its level pose, a uniform airflow at angle of
// attack alpha (sim.probe: the strip pass with the circulation iterated, the node forces left in sim.f - the span
// and chord distribution the aeroplane flies with, the aerofoil's own pitching moment twisting the box, the
// controls' loads on their strips), the propeller's thrust at full throttle and its wash (the probe's `live` pass),
// the weight on every node, the rest the rigid body's acceleration. `o`:
// { V, nz (the load factor the aero force normal to the path is solved for: alpha by secant), trim (the elevator
// solved for no pitching moment about the CG), de / da / dr (a control held: full = +-1), thr }
function genCertProbeSim(def) {
  const sim = makeSim(Object.assign({}, def, { cert: null, params: Object.assign({}, def.params, { damage: false }) }), null);
  sim.reset(0);
  for (let i = 0; i < sim.n; i++) for (let j = 0; j < 3; j++) sim.p[i * 3 + j] = def.nodes[i].p[j];
  return sim;
}
function genCertAeroLoads(def, sim, o) {
  const n = def.nodes.length, { M, c } = genCertMass(def), W = M * 9.81, V = o.V;
  const vel = a => [-V * CORE_MATH.cos(a), -V * CORE_MATH.sin(a), o.side || 0];   // (side: a lateral gust, m/s)
  const thr = o.thr == null ? 1 : o.thr;
  sim.ctl.de = o.de || 0; sim.ctl.da = o.da || 0; sim.ctl.dr = o.dr || 0; sim.ctl.flap = o.flap || 0; sim.ctl.thr = thr;
  const pr = a => sim.probe(vel(a), true);
  const Fn = (a) => { const r = pr(a); return -r.Fx * CORE_MATH.sin(a) + r.Fy * CORE_MATH.cos(a); };
  // alpha for the load factor at this elevator (secant; the polar is smooth below the stall)
  const solveA = (target) => {
    let a0 = 0, a1 = 0.05, f0 = Fn(a0) - target, f1 = Fn(a1) - target;
    for (let k = 0; k < 12 && Math.abs(f1) > 1e-4 * W; k++) {
      const a2 = a1 - f1 * (a1 - a0) / ((f1 - f0) || 1e-9);
      a0 = a1; f0 = f1; a1 = Math.max(-0.35, Math.min(0.35, a2)); f1 = Fn(a1) - target;
    }
    return a1;
  };
  let a = 0;
  if (o.trim) {
    const pm = de => { sim.ctl.de = de; a = solveA(o.nz * W); return pr(a).pitchUp; };
    let d0 = 0, d1 = o.nz > 0 ? -0.2 : 0.2, m0 = pm(d0), m1 = pm(d1);
    for (let k = 0; k < 10 && Math.abs(m1) > 1; k++) {
      const d2 = d1 - m1 * (d1 - d0) / ((m1 - m0) || 1e-9);
      d0 = d1; m0 = m1; d1 = Math.max(-1, Math.min(1, d2)); m1 = pm(d1);
    }
    sim.ctl.de = d1; a = solveA(o.nz * W);
  } else a = o.alpha != null ? o.alpha : solveA(o.nz * W);
  pr(a);
  const F = Float64Array.from(sim.f);
  const de = sim.ctl.de;
  sim.ctl.de = 0; sim.ctl.da = 0; sim.ctl.dr = 0; sim.ctl.thr = 0; sim.ctl.flap = 0;
  for (let i = 0; i < n; i++) F[i * 3 + 1] -= def.nodes[i].m * 9.81;
  const raw = Float64Array.from(F);
  return { F: genCertRelieve(def, F), alpha: a, de, raw };
}
// the design speeds (23.335): V_A = Vs sqrt(n) (the stall at the limit), V_C at least 33 sqrt(W/S) kt, V_D 1.4 x that
function genCertSpeeds(def) {
  const g = (def.params && def.params.gen) || {}, Vs = g.Vs || 25, L = genCertLim(def);
  const WSpsf = g.W && g.Sw ? (g.W / 4.4482) / (g.Sw * 10.7639) : 10;
  const VC = Math.max(1.3 * Vs * Math.sqrt(L), 33 * Math.sqrt(WSpsf) * 0.5144);
  return { VA: Vs * Math.sqrt(L), VC, VD: 1.4 * VC, VF: Math.max(1.4 * Vs, 1.8 * (g.VsFlap || Vs)) };
}
// ---- the cases ---------------------------------------------------------------------------------------------------
function genCertSubs(def) { return (def.params && def.params.substeps) || 24; }
function genCertSubsTrue(def) { return (def.params && (def.params.substepsTrue || def.params.substeps)) || 24; }
// the bench (65_gen_loadtest's rig, static), in the rig's own pose: the aeroplane reset and turned over about its body
// x (the boom's axis, sim.axes()[0] - a few degrees off the def's x, so the bags press a little aft in the body's
// frame, as the rig's do) through its CG; the wing's nodes free, everything else on the trestles; the bags (the rig's
// own: the weight over the wing strips by area, through their node weights) pressing world-down, the wing's own
// weight with them, a wing-carried node's n m g against them; the true box
// WS-524 round 4 (Deform 23 Dec, W4 deform-pc6conv): THE OLEO TAILWHEEL'S PISTON IN THE STATIC FRAME. 61_gen_frame
// draws the PC-6's piston TW-TOB at kMul 1e-9 (the solver's telescope pass carries its force, 30_solver TELE); the
// certificate's static solve has no telescope, so the 13.4 kg wheel node hung free in it (the frame's lowest elastic
// mode, 0.0009 N/m, the wheel alone) and all 29 of the PC-6's unconverged cases were that node chased at the step cap
// (residual about the case's load, the cases never stamped). In the static frame the piston is LOCKED at the cylinder's
// own stiffness: in flight the oleo hangs topped out; on the ground its load goes up the strut into the clamps, the
// fittings the certificate sizes. With it every one of the 29 converges (24-276 rounds). Only a def whose parts carry
// a sprung twOleo moves (a rigid strut's piston is steel already, WS-076)
function genCertKLock(def, kOf) {
  const TO = def.parts && def.parts.twOleo;
  if (!TO || TO.rigid || !(TO.tw >= 0) || !(TO.ob >= 0) || !(TO.oa >= 0)) return kOf;
  const same = (b, p, q) => (b.a === p && b.b === q) || (b.a === q && b.b === p);
  const cyl = def.beams.find(b => same(b, TO.oa, TO.ob));
  if (!cyl || !(kOf(cyl) > 0)) return kOf;
  const kC = kOf(cyl);
  return b => same(b, TO.tw, TO.ob) ? kC : kOf(b);
}
function genCertBenchPose(def) {
  const sim = makeSim(Object.assign({}, def, { cert: null, params: Object.assign({}, def.params, { damage: false }) }), null);
  sim.reset(0);
  const a = sim.axes()[0], n = sim.n, P = Float64Array.from(sim.p);
  let cx = 0, cy = 0, cz = 0, M = 0;
  for (let i = 0; i < n; i++) { const m = def.nodes[i].m; M += m; cx += m * P[i * 3]; cy += m * P[i * 3 + 1]; cz += m * P[i * 3 + 2]; }
  cx /= M; cy /= M; cz /= M;
  for (let i = 0; i < n; i++) {
    const o = i * 3, dx = P[o] - cx, dy = P[o + 1] - cy, dz = P[o + 2] - cz, k = 2 * (a[0] * dx + a[1] * dy + a[2] * dz);
    P[o] = cx + k * a[0] - dx; P[o + 1] = cy + k * a[1] - dy; P[o + 2] = cz + k * a[2] - dz;
  }
  // (bench-one-1: the inverted body's up axis, the rig's `rise` axis - turned 180 deg about body x, up becomes -up)
  const up = sim.axes()[1]; P.up = [-up[0], -up[1], -up[2]];
  return P;
}
// THE WING LOADING, SOLVED (USER 6 Dec: "a quick calculation for the wings and the structure integrity, without
// simulation"; PERF-LEAD bench-one-1). The bench case here - the rig's own pose, trestles, bags and true box - solved as
// three static equilibria of the lattice's own force law (genCertForces: the factorised stiffness, then Newton on the
// tangent, the bent geometry and the slack wires included): the wing under its own 1 g (the rig's jig datum), at the
// limit and at the ultimate. It reports the rig's own numbers (65_gen_loadtest's state): the tip's rise along the
// inverted body's up axis from the datum, in % of the semispan, and the worst member's peak force against the yield
// proxy (one area a class, the wing class on the wing's material). What a static solve cannot see is the damage layer
// letting a member go (the rig's BROKE UP); the free test to destruction keeps that (bench_worker, cfg.destroy).
// genLoadStatic(def, { material, wingMaterial, limit, ult }) -> { ok, why, done, limitPct, ultPct, limitYield, ultYield,
//   worstCls, worstBeam, defl, semi, verdict, static: true, ms, iters }
function genLoadStatic(def, cfg) {
  cfg = cfg || {};
  const now = () => (typeof performance !== 'undefined' ? performance : Date).now(), t0 = now();
  const LIM = cfg.limit == null ? GEN_LOAD_LIMIT : cfg.limit, ULT = cfg.ult == null ? GEN_LOAD_ULT : cfg.ult;
  const st = genLoadStations(def, 0);
  const res = { ok: true, why: null, done: true, static: true, limitPct: null, ultPct: null, limitYield: null, ultYield: null,
                worstCls: null, worstBeam: -1, defl: null, semi: 1, verdict: null, ms: 0, iters: 0 };
  if (st.length < 2) { res.ok = false; res.why = 'no WF/WR spar stations (the wing has no tagged truss on this airframe)'; return res; }
  if (st.some(s => s.r < 0)) { res.ok = false; res.why = 'no WR node to pair with the WF stations'; return res; }
  const root = st[0], tip = st[st.length - 1];
  res.semi = def.nodes[tip.f].p[2];
  const b0 = genCertBench(def, 0);
  if (!b0) { res.ok = false; res.why = 'no wing strips to lay the bags on'; return res; }
  const kT = genCertKLock(def, b => (b.kTrue != null ? b.kTrue : b.k));
  let S = null;
  const sys = () => S || (S = genCertSystem(def, { kOf: kT, sub: genCertSubsTrue(def), pinned: b0.pinned, pos: b0.pos }));
  const solve = nz => { const bc = nz === 0 ? b0 : genCertBench(def, nz), out = genCertForces(sys, bc.F); if (out) res.iters += out.iters || 0; return out; };
  const up = b0.pos.up;
  const riseOf = out => st.map(s => { let r = 0;
    for (let j = 0; j < 3; j++) r += (out.U(s.f * 3 + j) - out.U(root.f * 3 + j) + b0.pos[s.f * 3 + j] - b0.pos[root.f * 3 + j]) * up[j];
    return r; });
  // the yield proxy, the rig's own (65_gen_loadtest yieldPct)
  const MAT = (typeof GEN_MATERIALS !== 'undefined' && cfg.material) ? GEN_MATERIALS[cfg.material] : null;
  const WM = cfg.wingMaterial == null ? null : (typeof cfg.wingMaterial === 'string'
    ? ((typeof GEN_SURF_MATERIALS !== 'undefined' && GEN_SURF_MATERIALS[cfg.wingMaterial]) || null) : cfg.wingMaterial);
  const yieldOf = out => {
    if (!MAT || !MAT.phys) return null;
    const peak = {};
    def.beams.forEach((bm, bi) => { const cls = bm.cls || (bm.gear ? 'gear' : 'chassis'), F = Math.abs(out[bi]);
      const g = peak[cls] || (peak[cls] = { F: 0, bi: -1 }); if (F > g.F) { g.F = F; g.bi = bi; } });
    const tSec = (typeof GEN_RULES !== 'undefined' && GEN_RULES.tailSection != null) ? GEN_RULES.tailSection : 0.5;
    let worst = null;
    for (const cls in peak) {
      const R = ((cls === 'wing' || cls === 'tail') && WM && WM.phys && WM.lin) ? WM : MAT;
      const linC = R.lin[cls] != null ? R.lin[cls] : (cls === 'tail' ? tSec * R.lin.wing : null);
      if (!linC) continue;
      const pct = 100 * peak[cls].F / (R.phys.sigY * (linC / R.phys.rho));
      if (!worst || pct > worst.pct) worst = { cls, pct, bi: peak[cls].bi };
    }
    return worst;
  };
  const o0 = solve(0), oL = solve(LIM), oU = solve(ULT);
  const bad = o => !o || !(o.conv < 1e-3) || !st.every(s => isFinite(o.U(s.f * 3 + 1)));
  if (bad(o0) || bad(oL) || bad(oU)) {
    res.ok = false; res.verdict = 'NOT SOLVED';
    res.why = 'the static equilibrium did not converge (a mechanism in the wing: a slack or missing member)';
  } else {
    const r0 = riseOf(o0), rL = riseOf(oL), rU = riseOf(oU), k = st.length - 1;
    res.defl = rU.map((v, i) => 100 * (v - r0[i]) / res.semi);
    res.limitPct = 100 * (rL[k] - r0[k]) / res.semi;
    res.ultPct = res.defl[k];
    const wL = yieldOf(oL), wU = yieldOf(oU);
    if (wL) res.limitYield = wL.pct;
    if (wU) { res.ultYield = wU.pct; res.worstCls = wU.cls; res.worstBeam = wU.bi; }
    res.verdict = res.ultYield !== null && res.ultYield >= 100 ? 'HELD — over yield' : 'HELD';
    // THE MEMBERS' OWN LIMITS (the damage layer, DMG-D1a, when it is on - as the rig's sim has it: params.damage, the page's
    // switch, GEN_DAMAGE_DEFAULT): a damage-on sim stamps each member's break forces on its own members (30_solver dmgMember:
    // fu in tension, fc0 in compression - the crush or the tube's Euler load, whichever is lower; a seam's, a glue line's,
    // a laminate's scatter, all seeded on the build). A member whose force at the ULTIMATE reaches its limit is the rig's
    // BROKE UP; the load it goes at is read off the ramp (the forces grow with the bags from the 1 g datum)
    const dmgOn = (def.params && def.params.damage != null) ? def.params.damage === true
      : typeof FLYDIY_DAMAGE === 'boolean' ? FLYDIY_DAMAGE : (typeof GEN_DAMAGE_DEFAULT !== 'undefined' && GEN_DAMAGE_DEFAULT === true);
    if (dmgOn && typeof GEN_CRASH !== 'undefined') {
      // (the limits are stamped on the SIM's own members - makeSim's copies of def.beams, the order kept). THE MEMBER LAW, as
      // the solver's (30_solver dmgMember / the beam loop): in tension a member yields at fy0 and breaks past its plastic
      // strain etu (a brittle one - etu 0, a fitting, a glue line - at once); in compression it crushes at fc0 (the crush or
      // the tube's Euler load) and kinks past its plastic shortening ecu. So the ultimate is solved again with every member
      // CAPPED at its yield / crush force (it carries that and no more: the load goes round it, as on the rig), and a member
      // is broken only once its plastic strain passes its own travel
      const DS = makeSim(Object.assign({}, def, { cert: null, params: Object.assign({}, def.params, { damage: true }) }), null);
      const nb = DS.beams.length, cap = new Float64Array(nb * 2);
      let any = false;
      DS.beams.forEach((b, bi) => {
        cap[bi * 2] = b.fy0 > 0 && isFinite(b.fy0) ? b.fy0 : Infinity; cap[bi * 2 + 1] = b.fc0 > 0 && isFinite(b.fc0) ? b.fc0 : Infinity;
        if (oU[bi] > cap[bi * 2] || -oU[bi] > cap[bi * 2 + 1]) any = true;
      });
      let first = null;
      // WS-505 (22 Dec, the Baron again: past the false tear, "the wing gives way by 3.3 g" - exactly where its first member
      // reaches its cap, while the rig to destruction, on the certificate's lower limits, yields at 3.30 g and holds 5.96 g):
      // THE CAPPED ANSWER BY CONTINUATION. A capped solve started from nothing at a load past the first cap does not converge
      // (the plastic tangent, members chattering at their caps) and its unconverged state was read for a collapse. The load
      // is walked up instead, each increment warm-started from the last converged answer (the capped member law is a force
      // of the stretch alone, so any converged answer below is a fair start), the increment grown while the frame is
      // elastic and kept small once a member sits at its cap (below), halved when one does not
      // converge; a COLLAPSE is the load no increment down to 0.02 g reaches - no equilibrium (the old rule's "tip past the
      // bench's cap" read an unconverged state; a converged one is an answer). The converged answers are kept: each load
      // case starts from the nearest one below it (an elastic answer inside every cap among them)
      const path = [];
      const cappedAt = nz => {
        let st = null;
        for (const q of path) if (q.g <= nz + 1e-9 && (!st || q.g > st.g)) st = q;
        if (st && Math.abs(st.g - nz) < 1e-9) return { out: st.out };
        // (the step: doubled, up to 1 g, while the frame is elastic - no member at its cap: there the answer at a load does not
        //  depend on the path; at most 0.1 g once a member sits at its cap - there it does: the capped members' FORCES are
        //  set, but their stretches, which the travel test reads, follow the path; the small steps follow the bags as they go
        //  on, as the rig does (an adaptive step that grew past the caps tore the Baron at 5.6 g where the 0.1 g walk held it,
        //  W10 deform-benchtime-baron); halved where an increment does not converge)
        const nCap = o => { let c = 0; for (let bi = 0; bi < nb; bi++) if (o[bi] >= cap[bi * 2] || -o[bi] >= cap[bi * 2 + 1]) c++; return c; };
        let g = st ? st.g : 0, u = st ? st.out.u : null, out = st ? st.out : null, h = out && nCap(out) ? 0.1 : 0.5;
        while (g < nz - 1e-9) {
          const gn = Math.min(nz, g + h), o = genCertForces(sys, genCertBench(def, gn).F, cap, u);
          if (o && o.conv < 1e-3) {
            g = gn; out = o; u = o.u.slice(); path.push({ g, out: Object.assign(o, { u }) });
            h = nCap(o) ? Math.min(0.1, h * 2) : Math.min(1, h * 2);
          } else { h *= 0.5; if (h < 0.02) return { collapse: true, at: gn }; }
        }
        return out ? { out } : { collapse: true, at: nz };
      };
      // WING-WORDS: one load case, capped - null if every member holds, else the first that goes (or the wing's collapse).
      // On WS-505: the elastic answer first, then the capped answer by continuation (cappedAt), then the member test; the
      // step loop and the halving between the last load held and the step it broke at both read it
      const brokenAt = nz => {
        const bc = genCertBench(def, nz);
        const el = genCertForces(sys, bc.F);
        if (el && el.conv < 1e-3 && !def.beams.some((bm, bi) => el[bi] > cap[bi * 2] || -el[bi] > cap[bi * 2 + 1])) { path.push({ g: nz, out: Object.assign(el, { u: el.u.slice() }) }); return null; }
        const ca = cappedAt(nz);
        if (ca.collapse) return { at: nz, bi: -1, cls: 'wing', how: 'collapse', seam: null };
        const out = ca.out, x = i => b0.pos[i] + out.U(i);
        let f = null;
        DS.beams.forEach((b, bi) => {
          if (f) return;
          const k = kT(def.beams[bi]); if (!(k > 0)) return;
          const L0 = S.Lb[bi] * (1 - (def.beams[bi].pre || 0));
          const L = Math.hypot(x(b.b * 3) - x(b.a * 3), x(b.b * 3 + 1) - x(b.a * 3 + 1), x(b.b * 3 + 2) - x(b.a * 3 + 2));
          const e = (L - L0) / L0, Fq = out[bi];
          if (Fq >= cap[bi * 2] && e > 0) {
            const ep = e - cap[bi * 2] / (k * L0), travel = (b.etu > 0 && b.fu > b.fy0) ? b.etu : 0;
            if (ep > travel) f = { at: nz, bi, cls: b.cls || (b.gear ? 'gear' : 'chassis'), how: 'tension', seam: b.seam || null };
          } else if (-Fq >= cap[bi * 2 + 1] && e < 0) {
            const ep = -e - cap[bi * 2 + 1] / (k * L0), travel = b.ecu > 0 ? b.ecu : 0;
            if (ep > travel) f = { at: nz, bi, cls: b.cls || (b.gear ? 'gear' : 'chassis'), how: 'compression', seam: b.seam || null };
          }
        });
        return f;
      };
      if (any) {
        // the ramp in steps (the plastic path depends on the order members reach their caps): the bags from the limit up
        const steps = [LIM, (LIM + ULT) / 2, ULT];
        let held = 1;
        for (const nz of steps) {
          first = brokenAt(nz);
          if (first) break;
          held = nz;
        }
        // WING-WORDS (the user, 21 Dec: "it needs to be 1.59 times stronger"): WHERE between the last load it held and the
        // step it broke at, to 0.1 g - each mid-load walks up from the nearest converged answer below it (WS-505), so the halving changes no verdict;
        // it only says the g, and the part that went first there (the bench's "broke at 4.2 g, 74 % of the 5.7 g")
        if (first) {
          // BENCHTORN (24 Dec): the g said is a load it was SEEN to break at, on the 0.1 g grid. Rounding the halving's hi to
          // the nearest 0.1 could name a load below the break, where every member holds (the Super Petrel V4_1 "5.4 g" with
          // #280 at 42.6 of its 42.8 kN there, the Stearman "4 g" with #477 at 21.9 of 22.0) - GATE BENCHTORN's TORN row.
          // So: the grid's first step at or above the break that breaks, found by halving the 0.1 g steps above the last
          // load held (each mid-load still walks up from the nearest converged answer below it, WS-505)
          let kLo = Math.floor(held * 10 + 1e-6), kHi = Math.ceil(first.at * 10 - 1e-6);
          if (kHi / 10 > first.at + 1e-9) { const f = brokenAt(kHi / 10); if (f) first = f; else kHi = -1; }
          if (kHi > 0) {
            while (kHi - kLo > 1) { const km = (kLo + kHi) >> 1, f = brokenAt(km / 10); if (f) { first = f; kHi = km; } else kLo = km; }
            first.at = kHi / 10;
          }
          first.part = genLoadPartName(def, first);
        }
      }
      res.ult = ULT; res.tipCap = cfg.tipCap || 15;
      if (first) {
        res.verdict = 'BROKE UP'; res.breakAt = first.at; res.breakFirst = first;
        res.why = first.how === 'collapse' ? 'the wing gives way (no equilibrium) by ' + first.at.toFixed(1) + ' g'
                : 'a ' + first.cls + ' member ' + (first.seam ? '(its ' + first.seam + ') ' : '') + (first.how === 'tension' ? 'tears' : 'kinks') + ' past its own travel by ' + first.at.toFixed(1) + ' g';
      }
    }
  }
  res.ms = now() - t0;
  return res;
}
// WING-WORDS (the user, 21 Dec): the part that let go first, in the garage's words - its side and what it is, read off the
// member's class and its two nodes' tags (an engine's nodes ENG*, CGE, MNT*: its mount; the wing's root box WB inside the
// cabin's width: the carry-through beam). Null for the wing's collapse (no one member) or a member the rig did not name
function genLoadPartName(def, first) {
  if (!first || !(first.bi >= 0) || !def || !def.beams || !def.beams[first.bi]) return null;
  const b = def.beams[first.bi], A = def.nodes[b.a], B = def.nodes[b.b];
  if (!A || !B) return null;
  const zm = 0.5 * (A.p[2] + B.p[2]), side = zm < -0.05 ? 'left ' : zm > 0.05 ? 'right ' : '';
  const tg = [String(A.tag || ''), String(B.tag || '')], has = re => tg.some(t => re.test(t));
  const out = Math.abs(zm);
  if (has(/^(ENG|CGE|MNT)/)) return 'the ' + side + 'engine mount';
  const cls = first.cls || b.cls || 'chassis';
  if (cls === 'wing') {
    if (tg.every(t => t === 'WB') && Math.max(Math.abs(A.p[2]), Math.abs(B.p[2])) < 1.2) return 'the wing\'s carry-through beam';
    return 'a ' + side + 'wing member ' + out.toFixed(1) + ' m out';
  }
  if (cls === 'strut') return 'the ' + side + 'lift strut';
  if (cls === 'tail') return 'a tail member';
  if (cls === 'gear') return 'a ' + side + 'landing gear member';
  if (cls === 'fus') return 'a fuselage tube';
  return 'a ' + cls + ' member';
}
function genCertBench(def, nz) {
  const n = def.nodes.length, wingTag = {};
  for (const t of GEN_LOAD_WINGTAGS) wingTag[t] = 1;
  const carried = genLoadCarried(def, GEN_LOAD_WINGTAGS), car = new Uint8Array(n);
  for (const i of carried) car[i] = 1;
  const pinned = new Uint8Array(n);
  def.nodes.forEach((nd, i) => { if (!wingTag[nd.tag] && !car[i]) pinned[i] = 1; });
  const { M } = genCertMass(def), W = M * 9.81, wl = genCertDist(def, ['wing'], null);
  const F = new Float64Array(n * 3);
  if (!wl) return null;
  // THE RIG'S BAGS ARE IMPULSES (65_gen_loadtest stepClamped: a velocity n F h / m on each bag node at every
  // substep's start), so the dampers between a bagged node and its neighbours feel that velocity in the very substep
  // and carry a share of the bag across (c e . (v_b - v_a)): the rig's settled answer includes it - 1-4 % of a root
  // member's force, measured - and a certificate that left it out would let a bench run to limit set by that much.
  // The impulsive part (the bags, a carried node's relief; not the weight, a force) is passed on through the
  // dampers' matrix: F_eff = F + C h M^-1 F_imp, h the true box's substep. (The pinned nodes' bags count too: the
  // trestle clamps them only after the substep.)
  const pos = genCertBenchPose(def), I = new Float64Array(n * 3);
  for (let i = 0; i < n; i++) {
    const m = def.nodes[i].m;
    I[i * 3 + 1] = -(nz * W * wl[i] - (car[i] ? nz * m * 9.81 : 0));
    F[i * 3 + 1] = I[i * 3 + 1] - m * 9.81;
  }
  const h = 1 / (60 * genCertSubsTrue(def));
  for (const b of def.beams) {
    const c = b.cTrue != null ? b.cTrue : b.c;
    if (!(c > 0)) continue;
    let ex = pos[b.b * 3] - pos[b.a * 3], ey = pos[b.b * 3 + 1] - pos[b.a * 3 + 1], ez = pos[b.b * 3 + 2] - pos[b.a * 3 + 2];
    const L = Math.hypot(ex, ey, ez) || 1e-9; ex /= L; ey /= L; ez /= L;
    const ma = def.nodes[b.a].m, mb = def.nodes[b.b].m;
    const dv = ((I[b.b * 3] / mb - I[b.a * 3] / ma) * ex + (I[b.b * 3 + 1] / mb - I[b.a * 3 + 1] / ma) * ey + (I[b.b * 3 + 2] / mb - I[b.a * 3 + 2] / ma) * ez) * h;
    if (b.tens) { /* a wire's damper only while taut: the tail's wires sit on the trestles */ }
    const D = c * dv;
    F[b.a * 3] += D * ex; F[b.a * 3 + 1] += D * ey; F[b.a * 3 + 2] += D * ez;
    F[b.b * 3] -= D * ex; F[b.b * 3 + 1] -= D * ey; F[b.b * 3 + 2] -= D * ez;
  }
  return { F, pinned, pos };
}
// THE DROP (23.473): the real sim under the probe (every member's peak force, per substep): settled on its wheels
// 4 s (a floatplane on the analytic world's sea lane), lifted 2 cm and dropped at the sink rate, no lift, 2 s - the
// procedure GATE TREECRASH's own drop flies (so the airframe starts the impact carrying its 1 g, as a real one does)
// G1891 (DMG-CERTCOST): THE SETTLE, ONCE A BUILD. Every landing starts from the same 4 s on the wheels (or the water)
// from the same reset; genCertSettled flies it once and keeps the sim's state (30_solver.js snap), and each landing's
// fresh sim, made and placed the same way, takes it (unsnap) instead of flying it again - to the bit the same start
// (GATE DMGCERTCOST). Without a settled state (a sim that will not snap) a landing settles itself, as before
function genCertDropSim(def, world) {
  const d2 = Object.assign({}, def, { cert: null, params: Object.assign({}, def.params, { damage: true, damageProbe: true }) });
  const floats = !!(def.parts && def.parts.floats), sea = floats && world && world.aerodromes ? world.aerodromes.find(a => a.id === 'SEA') : null;
  const sim = makeSim(d2, sea ? world : null);
  sim.reset(0);
  if (sea) placeAtAerodrome(sim, sea);
  if (sim.setEngine && sim.eng) for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'off' });
  return sim;
}
function genCertSettled(def, world) {
  const sim = genCertDropSim(def, world);
  for (let f = 0; f < 240; f++) genCertStep(sim);
  return typeof sim.snap === 'function' ? sim.snap() : null;
}
function genCertDrop(def, sink, world, o, settled, frames) {
  const sim = genCertDropSim(def, world);
  if (!(settled && sim.unsnap(settled))) for (let f = 0; f < 240; f++) genCertStep(sim);
  const n = sim.n, P = sim.damagePeak();
  for (let i = 0; i < n; i++) { sim.p[i * 3 + 1] += 0.02; sim.v[i * 3] = 0; sim.v[i * 3 + 1] = -sink; sim.v[i * 3 + 2] = 0; }
  // G1835 (DMG-D2b): THE GEAR'S OWN LANDING ATTITUDES (23.479-23.483, as recalled): the settled aeroplane turned about
  // its CG - `pitch` deg nose-up (a tricycle's tail-down landing, 23.481), `level` (a taildragger's level landing on
  // its mains, 23.479: the three-point attitude taken out), `roll` deg (one wheel or one float first, 23.483) - set
  // back down to touch where it touched, then dropped at the sink with `fwd` m/s along its heading and `lat` m/s
  // across it (the spin-up and the spring-back of a wheel meeting the ground at speed, a drift)
  if (o) {
    const [xA, , zR] = sim.axes(), c0 = sim.cgPos();
    let y0 = Infinity; for (let i = 0; i < n; i++) y0 = Math.min(y0, sim.p[i * 3 + 1] - def.nodes[i].r);
    const turn = (k, th) => { const cs = CORE_MATH.cos(th), sn = CORE_MATH.sin(th);
      for (let i = 0; i < n; i++) {
        const d = [sim.p[i*3] - c0[0], sim.p[i*3+1] - c0[1], sim.p[i*3+2] - c0[2]], kd = k[0]*d[0] + k[1]*d[1] + k[2]*d[2];
        const cr = [k[1]*d[2] - k[2]*d[1], k[2]*d[0] - k[0]*d[2], k[0]*d[1] - k[1]*d[0]];
        for (let j = 0; j < 3; j++) sim.p[i*3+j] = c0[j] + d[j] * cs + cr[j] * sn + k[j] * kd * (1 - cs);
      } };
    // the deck: the body's x axis over the horizontal, nose-up positive (x is aft: a raised nose has xA[1] < 0); a turn
    // about the body's right axis by a positive angle raises the nose (x aft, y up, z right is a left-handed frame)
    const deck = Math.asin(Math.max(-1, Math.min(1, -xA[1])));
    const th = (o.level ? -deck : 0) + (o.pitch || 0) * Math.PI / 180;
    if (th) turn(zR, th);
    if (o.roll) turn(xA, o.roll * Math.PI / 180);
    let y1 = Infinity; for (let i = 0; i < n; i++) y1 = Math.min(y1, sim.p[i * 3 + 1] - def.nodes[i].r);
    const hl = Math.hypot(xA[0], xA[2]) || 1, fwd = o.fwd || 0, lat = o.lat || 0, zl = Math.hypot(zR[0], zR[2]) || 1;
    for (let i = 0; i < n; i++) { sim.p[i * 3 + 1] += y0 - y1;
      sim.v[i * 3] = -fwd * xA[0] / hl + lat * zR[0] / zl; sim.v[i * 3 + 2] = -fwd * xA[2] / hl + lat * zR[2] / zl; }
  }
  P.t.fill(0); P.c.fill(0);
  let nzMax = 0;
  const nF = frames || 120;
  for (let f = 0; f < nF; f++) { genCertStep(sim); nzMax = Math.max(nzMax, sim.out.nz || 0); genCertTap(sim, f); }
  const nb = def.beams.length, t = new Float64Array(nb), c = new Float64Array(nb);
  for (let bi = 0; bi < nb; bi++) {
    const b = sim.beams[bi];
    t[bi] = Number.isFinite(b.fyP) ? P.t[bi] * b.fyP : 0;
    c[bi] = Number.isFinite(b.fcP) ? P.c[bi] * b.fcP : 0;
  }
  return { t, c, nz: nzMax };
}
// THE BOW LANDING (a floatplane, 23.527-23.529's bow condition; GATE TREECRASH's own float nose-in, A0's WATER CASE):
// 90 km/h along its heading, 5 m/s down, pitched 20 deg nose-down about its CG, power off, 0.3 m over the sea lane;
// the real sim under the probe for 1.2 s (the peak is in its first second)
function genCertBow(def, world) {
  if (!world || !world.aerodromes) return null;
  const sea = world.aerodromes.find(a => a.id === 'SEA'); if (!sea) return null;
  const d2 = Object.assign({}, def, { cert: null, params: Object.assign({}, def.params, { damage: true, damageProbe: true }) });
  const sim = makeSim(d2, world); sim.reset(0); placeAtAerodrome(sim, sea);
  const n = sim.n, p = sim.p, v = sim.v, ax = sim.axes(), xA = ax[0], k = ax[2], c0 = sim.cgPos();
  const th = -20 * Math.PI / 180, cs = CORE_MATH.cos(th), sn = CORE_MATH.sin(th);
  for (let i = 0; i < n; i++) {
    const d = [p[i*3] - c0[0], p[i*3+1] - c0[1], p[i*3+2] - c0[2]], kd = k[0]*d[0] + k[1]*d[1] + k[2]*d[2];
    const cr = [k[1]*d[2] - k[2]*d[1], k[2]*d[0] - k[0]*d[2], k[0]*d[1] - k[1]*d[0]];
    for (let j = 0; j < 3; j++) p[i*3+j] = c0[j] + d[j] * cs + cr[j] * sn + k[j] * kd * (1 - cs);
  }
  const wh = world.waterH ? world.waterH(c0[0], c0[2]) : 0;
  let yMin = Infinity; for (let i = 0; i < n; i++) yMin = Math.min(yMin, p[i*3+1] - def.nodes[i].r);
  const hl = Math.hypot(xA[0], xA[2]) || 1, V = 90 / 3.6;
  for (let i = 0; i < n; i++) { p[i*3+1] += wh + 0.3 - yMin; v[i*3] = -V * xA[0] / hl; v[i*3+1] = -5; v[i*3+2] = -V * xA[2] / hl; }
  sim.ctl.thr = 0;
  for (let f = 0; f < 72; f++) { genCertStep(sim); genCertTap(sim, f); }
  const P = sim.damagePeak(), nb = def.beams.length, t = new Float64Array(nb), c = new Float64Array(nb);
  for (let bi = 0; bi < nb; bi++) { const b = sim.beams[bi];
    t[bi] = Number.isFinite(b.fyP) ? P.t[bi] * b.fyP : 0; c[bi] = Number.isFinite(b.fcP) ? P.c[bi] * b.fcP : 0; }
  return { t, c };
}
// THE FLIGHT TEST (23.307: a structure may be shown by test): the aeroplane flown through a pull to its limit, the real
// sim (the flight box, the air, the propeller at full throttle and its wash, the airframe's own dynamics), every
// member's peak read up to the step its applied load factor first reaches the limit: what a pull does to a flown
// frame that a static case cannot (the onset's dynamics, the elevator still going as the limit arrives, the wash).
// TREE-CRASH's own pull: level at 1.33 x the speed the limit stalls at (2.6 Vs), the elevator on a PI to the load
// factor ramped over a second
function genCertFlown(def) {
  const d2 = Object.assign({}, def, { cert: null, params: Object.assign({}, def.params, { damage: true, damageProbe: true }) });
  const sim = makeSim(d2, null); sim.reset(0);
  if (sim.setAtmos) sim.setAtmos(null, 400);   // 400 m up, in its air (a sim with no world flies the declared height's)
  const g = (def.params && def.params.gen) || {}, V = 2.6 * (g.Vs || 25), L = genCertLim(def);
  for (let i = 0; i < sim.n; i++) { sim.p[i * 3 + 1] += 400; sim.v[i * 3] = -V; sim.v[i * 3 + 1] = 0; sim.v[i * 3 + 2] = 0; }
  sim.ctl.thr = 1;
  for (let f = 0; f < 60; f++) genCertStep(sim);
  const P = sim.damagePeak(); P.t.fill(0); P.c.fill(0);
  // THE LOAD FACTOR IS THE AIR'S: the aero force over the weight (out.aeroFy), not the CG's acceleration (out.nz),
  // which lags the wing's load through the frame's own springs in a quick pull - measured on the metal Cessna, the
  // wing carrying 5.7 W when the CG read 3.8 g. The pilot flies the CG's (the instrument), the case stops on the air's
  let I = 0, nzMax = 0, reached = false;
  const W = sim.totalM * 9.81;
  for (let f = 0; f < 60 * 6; f++) {
    const tgt = Math.min(L, 1 + (L - 1) * (f / 60));
    const e = tgt - sim.out.nz; I += e / 60;
    sim.ctl.de = Math.max(-1, Math.min(1, 0.4 * e + 0.8 * I));
    genCertStep(sim); genCertTap(sim, f);
    const na = sim.out.aeroFy / W;
    nzMax = Math.max(nzMax, na);
    if (na >= L) { reached = true; break; }
  }
  const nb = def.beams.length, t = new Float64Array(nb), c = new Float64Array(nb);
  for (let bi = 0; bi < nb; bi++) { const b = sim.beams[bi];
    t[bi] = Number.isFinite(b.fyP) ? P.t[bi] * b.fyP : 0; c[bi] = Number.isFinite(b.fcP) ? P.c[bi] * b.fcP : 0; }
  return { t, c, nz: nzMax, reached };
}
// G1835 (DMG-D2b): THE GROUND AND WATER LOADS on the free aeroplane (the static cases' machinery: the reactions at
// the wheels or on the floats, the weight on every node, the rest the rigid body's acceleration). Written from the
// regulation's text AS RECALLED - A0 to open 23.479-23.499 and 23.521-23.537 on the box before a number of theirs
// becomes a gate (§1, §11.2 #7). Each returns [name, nodal forces]; the reactions act at the axle (the wheel's node)
// or, on a float, over its step station (keel and both chines), the def's level frame (x aft, y up, z right).
function genCertGroundLoads(def, nTD) {
  const n = def.nodes.length, { M, c } = genCertMass(def), W = M * 9.81, R = def.refs || {}, out = [];
  const grav = () => { const F = new Float64Array(n * 3); for (let i = 0; i < n; i++) F[i * 3 + 1] = -def.nodes[i].m * 9.81; return F; };
  const add = (F, i, fx, fy, fz) => { F[i * 3] += fx; F[i * 3 + 1] += fy; F[i * 3 + 2] += fz; };
  const G = GEN_CERT.ground;
  const FL = def.parts && def.parts.floats;
  const wOld = !!(def.params && def.params.certWaterOld);   // WS-772's control: the certificate as it was before it
  const boat = !!(FL && FL.some(f => f.hull));
  if (FL && FL.length === 2 && (wOld || !boat)) {
    // 23.527: the water reaction load factor n_w = C1 V_S0^2 / (tan^(2/3) beta W^(1/3)) (V_S0 kt, W lb, beta the
    // deadrise at the step), with the wing's lift taken as 2/3 of the weight (as 23.473's); 23.529: the step landing
    // (the reaction through the step, both floats alike), the unsymmetrical step landing (0.75 of it on each float
    // with a side load of 0.25 tan beta of the upward load), and the landing on one float (23.535's one-float
    // condition read for a twin-float installation: the step load on one float, the other clear)
    const g = (def.params && def.params.gen) || {}, Vso = (g.VsFlap || g.Vs || 25) / 0.5144, Wlb = W / 4.4482;
    const beta = ((FL[0].P && FL[0].P.beta) || 22) * Math.PI / 180, tb = Math.tan(beta);
    const nw = Math.max(G.nwMin, G.C1 * Vso * Vso / (CORE_MATH.pow(tb, 2 / 3) * CORE_MATH.pow(Wlb, 1 / 3)));
    const st = f => [f.K[2], f.DL[2], f.DR[2]];
    const lift = F => { const wl = genCertDist(def, ['wing'], null); if (wl) for (let i = 0; i < n; i++) F[i * 3 + 1] += G.lift * W * wl[i]; };
    const onFloat = (F, f, up, side) => { for (const i of st(f)) add(F, i, 0, up / 3, side / 3); };
    { const F = grav(); lift(F); for (const f of FL) onFloat(F, f, 0.5 * (nw - G.lift) * W, 0); out.push(['wStep', F]); }
    for (const sg of [1, -1]) { const F = grav(); lift(F); const up = 0.75 * 0.5 * (nw - G.lift) * W;
      for (const f of FL) onFloat(F, f, up, sg * 0.25 * tb * up); out.push([sg > 0 ? 'wUnsymR' : 'wUnsymL', F]); }
    for (const f of FL) { const F = grav(); lift(F); onFloat(F, f, (nw - G.lift) * W * G.oneFloat, 0); out.push([f.side > 0 ? 'wOneR' : 'wOneL', F]); }
    out.nw = nw;
    // WS-772: AMPHIBIAN FLOATS land on their wheels too (refs.mains are the wheels, refs.tw the left float's nose wheel):
    // their wheel cases below as well (the PC-6 on Wiplines' axle and nose-wheel ties sat at the joints' floor)
    if (wOld || !def.parts.amph) return out;
  } else if (boat && !wOld) {
    // WS-772: THE BOAT. 23.527's n_w on the hull's own deadrise; 23.529 (a) the step landing on the hull alone and (b) the
    // unsymmetrical step landing (0.75 of it up, a side part of hullUnsSide tan(beta) of that, either way), at the hull's
    // step station (keel and both chines, the record's middle station); 23.535 (b) each auxiliary float's step load at
    // three quarters of the way from its bow to its step, capped at capSub times its submerged displacement, and (d) the
    // unsymmetrical step load (ausUp of it up, ausSide tan(beta) of it across, inboard and outboard). Every case with the
    // weight on every node and the wing's 2/3 lift, the rest the rigid body's acceleration (genCertRelieve). Then the
    // wheel cases as before (on the gunwales of a pure boat, on the wheels of an amphibian): nothing a case loaded is
    // dropped, so no member's certified load can fall. Not here yet (the text to read first): 23.529's bow and stern
    // landings, 23.535 (c) / (e) the bow and the immersed float, 23.533's bottom pressures.
    const H = GEN_CERT_WATER, g = (def.params && def.params.gen) || {}, Vso = (g.VsFlap || g.Vs || 25) / 0.5144, Wlb = W / 4.4482;
    const lift = F => { const wl = genCertDist(def, ['wing'], null); if (wl) for (let i = 0; i < n; i++) F[i * 3 + 1] += G.lift * W * wl[i]; };
    const hull = FL.find(f => f.hull), mid = a => a[(a.length - 1) >> 1];
    const bH = ((hull.P && hull.P.beta) || 22) * Math.PI / 180, tbH = Math.tan(bH);
    const nw = Math.max(G.nwMin, G.C1 * Vso * Vso / (CORE_MATH.pow(tbH, 2 / 3) * CORE_MATH.pow(Wlb, 1 / 3)));
    const onStep = (F, f, up, side) => { for (const i of [mid(f.K), mid(f.DL), mid(f.DR)]) add(F, i, 0, up / 3, side / 3); };
    { const F = grav(); lift(F); onStep(F, hull, (nw - G.lift) * W, 0); out.push(['wHullStep', F]); }
    for (const sg of [1, -1]) { const F = grav(); lift(F); const up = 0.75 * (nw - G.lift) * W;
      onStep(F, hull, up, sg * H.hullUnsSide * tbH * up); out.push([sg > 0 ? 'wHullUnsR' : 'wHullUnsL', F]); }
    // the pitch radius of gyration (23.535's r_y: the float's lateral distance from the CG over it)
    let Ip = 0; for (const nd of def.nodes) Ip += nd.m * ((nd.p[0] - c[0]) ** 2 + (nd.p[1] - c[1]) ** 2);
    const kP = Math.sqrt(Ip / M) || 1;
    for (const f of FL) {
      if (!(f.tip || f.spon) || !(f.K && f.K.length >= 2)) continue;
      const bA = Math.max(H.betaMin, (f.P && f.P.beta) || 22) * Math.PI / 180, tbA = Math.tan(bA);
      const ry = Math.abs(f.pos ? f.pos[2] - c[2] : def.nodes[f.K[1]].p[2] - c[2]) / kP;
      let L = 4.4482 * H.C5 * Vso * Vso * CORE_MATH.pow(Wlb, 2 / 3) / (CORE_MATH.pow(tbA, 2 / 3) * CORE_MATH.pow(1 + ry * ry, 2 / 3));
      let vol = null; try { if (typeof HYDRO !== 'undefined' && f.P) vol = HYDRO.makeFloat(f.P).volDeck; } catch (e) { vol = null; }
      if (vol > 0) L = Math.min(L, H.capSub * H.rhoW * 9.81 * vol);
      // three quarters of the way from the bow (pos - xs) to the step (pos): between the record's first two stations
      const xs = (f.P && f.P.xs) || 0, x0 = def.nodes[f.K[0]].p[0], x1 = def.nodes[f.K[1]].p[0];
      const xt = (f.pos ? f.pos[0] : x1) - 0.25 * xs, w1 = Math.abs(x1 - x0) > 1e-6 ? Math.max(0, Math.min(1, (xt - x0) / (x1 - x0))) : 1;
      const put = (F, up, side) => { for (const [k, w] of [[0, 1 - w1], [1, w1]]) for (const i of [f.K[k], f.DL[k], f.DR[k]]) add(F, i, 0, w * up / 3, w * side / 3); };
      const nm = (f.spon ? 'wSpon' : 'wTip') + (f.side > 0 ? 'R' : 'L');
      { const F = grav(); lift(F); put(F, L, 0); out.push([nm, F]); }
      for (const sg of [1, -1]) { const F = grav(); lift(F); put(F, H.ausUp * L, sg * H.ausSide * tbA * L); out.push([nm + (sg * (f.side || 1) > 0 ? 'Out' : 'In'), F]); }
    }
    out.nw = nw;
  }
  const Mn = (R.mains || []).filter(i => i >= 0);
  if (Mn.length !== 2 && Mn.length !== 1) return out;
  // MONOWHEEL: one main - both halves of every case on its one wheel (the side load's two pushes, the same way, sum)
  const [iL, iR] = Mn.length === 1 ? [Mn[0], Mn[0]] : def.nodes[Mn[0]].p[2] < def.nodes[Mn[1]].p[2] ? Mn : [Mn[1], Mn[0]];
  const tw = R.tw != null && R.tw >= 0 ? R.tw : -1;
  const xm = 0.5 * (def.nodes[iL].p[0] + def.nodes[iR].p[0]);
  const sT = tw >= 0 && Math.abs(def.nodes[tw].p[0] - xm) > 1e-3 ? Math.max(0, Math.min(1, (c[0] - xm) / (def.nodes[tw].p[0] - xm))) : 0;
  const trike = tw >= 0 && def.nodes[tw].p[0] < xm;
  const mainsStatic = F => { add(F, iL, 0, 0.5 * (1 - sT) * W, 0); add(F, iR, 0, 0.5 * (1 - sT) * W, 0); };
  // 23.485 SIDE LOAD: the level attitude on the mains only, 1.33 W vertical shared equally, 0.83 W across - 0.5 W
  // inboard on one wheel and 0.33 W outboard on the other (a skid: the ground pushes both the same way)
  for (const sg of [1, -1]) {
    const F = grav(); add(F, iL, 0, 0.5 * G.sideV * W, 0); add(F, iR, 0, 0.5 * G.sideV * W, 0);
    add(F, sg > 0 ? iL : iR, 0, 0, sg * G.sideIn * W); add(F, sg > 0 ? iR : iL, 0, 0, sg * G.sideOut * W);
    out.push([sg > 0 ? 'gSideR' : 'gSideL', F]);
  }
  // 23.493 BRAKED ROLL: 1.33 W on the mains, the drag 0.8 of it aft at the wheels (the nose-over moment the body's
  // pitch takes)
  { const F = grav(); for (const i of [iL, iR]) add(F, i, G.brakeMu * 0.5 * G.brakeV * W, 0.5 * G.brakeV * W, 0); out.push(['gBrake', F]); }
  if (tw >= 0 && !trike) {
    // 23.497 THE TAILWHEEL: (a) the tail-down landing's limit reaction (its static share x the drop's load factor)
    // up and aft at 45 deg; (b) its static load up with an equal side load, either way
    const Rt = sT * W * Math.max(nTD || 0, G.nMin);
    { const F = grav(); mainsStatic(F); add(F, tw, Rt * Math.SQRT1_2, Rt * Math.SQRT1_2, 0); out.push(['gTailObs', F]); }
    for (const sg of [1, -1]) { const F = grav(); mainsStatic(F); add(F, tw, 0, sT * W, sg * G.twSide * sT * W); out.push([sg > 0 ? 'gTailSideR' : 'gTailSideL', F]); }
  } else if (trike) {
    // 23.499 THE NOSEWHEEL: 2.25 x its static reaction up, with 0.8 of that aft, 0.4 of it forward, or 0.7 of it across
    const Rn = G.noseK * sT * W;
    for (const [nm, fx, fz] of [['gNoseAft', G.noseAft, 0], ['gNoseFwd', -G.noseFwd, 0], ['gNoseSideR', 0, G.noseSide], ['gNoseSideL', 0, -G.noseSide]]) {
      const F = grav(); mainsStatic(F); add(F, tw, fx * Rn, Rn, fz * Rn); out.push([nm, F]);
    }
  }
  return out;
}
// G1836 (DMG-D2b): THE ROUGHEST GROUND (23.491, as recalled: the structure and the gear "not less than the loads
// obtained when the airplane is operating over the roughest ground that may reasonably be expected in normal
// operation" - the regulation names no field, so the field is GEN_CERT.rough, a stated assumption): a taxi at
// GEN_CERT.rough.V over two crossed trains of bumps, the throttle on the speed, the rudder on the heading, the real
// sim under the probe. A world of its own (the ground, no water, no trees: makeWorld is seconds; this is nothing)
function genCertTaxi(def) {
  const R = GEN_CERT.rough, k1 = 2 * Math.PI / R.lam, k2 = 2 * Math.PI / (0.43 * R.lam);
  const W = { terrainH: (x, z) => R.A * CORE_MATH.sin(k1 * x + 0.7) * CORE_MATH.cos(0.8 * k1 * z) + 0.5 * R.A * CORE_MATH.sin(k2 * (0.6 * x + 0.8 * z)),
              waterH: () => -1e9, trees: [], treesNear: (x, z, q) => { q.length = 0; return q; } };
  const d2 = Object.assign({}, def, { cert: null, params: Object.assign({}, def.params, { damage: true, damageProbe: true }) });
  const sim = makeSim(d2, W); sim.reset(0);
  for (let f = 0; f < 120; f++) genCertStep(sim);
  const x0 = sim.axes()[0], hl = Math.hypot(x0[0], x0[2]) || 1, fx = -x0[0] / hl, fz = -x0[2] / hl, h0 = Math.atan2(fz, fx);
  for (let i = 0; i < sim.n; i++) { sim.v[i * 3] = R.V * fx; sim.v[i * 3 + 2] = R.V * fz; }
  const P = sim.damagePeak(); P.t.fill(0); P.c.fill(0);
  let I = 0;
  for (let f = 0; f < R.secs * 60; f++) {
    const v = sim.cgVel(), e = R.V - (v[0] * fx + v[2] * fz); I = Math.max(-2, Math.min(2, I + e / 60));
    sim.ctl.thr = Math.max(0, Math.min(1, 0.25 + 0.15 * e + 0.1 * I));
    const xA = sim.axes()[0]; let dh = Math.atan2(-xA[2], -xA[0]) - h0; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
    sim.ctl.dr = Math.max(-1, Math.min(1, 3 * dh));
    genCertStep(sim); genCertTap(sim, f);
  }
  const nb = def.beams.length, t = new Float64Array(nb), c = new Float64Array(nb);
  for (let bi = 0; bi < nb; bi++) { const b = sim.beams[bi];
    t[bi] = Number.isFinite(b.fyP) ? P.t[bi] * b.fyP : 0; c[bi] = Number.isFinite(b.fcP) ? P.c[bi] * b.fcP : 0; }
  return { t, c };
}
// G1836 (DMG-D2b, dm14): THE CONTROLS FLOWN (23.423 / 23.441's checked and maneuvering conditions, the static
// hard-over cases above, flown): level at V_A at full power, then the elevator (or the rudder) full one way for
// GEN_CERT.ctlFlown.hold s, full the other way as long, back to neutral, the throttle chopped as the input starts, the
// real sim under the probe; the elevator again at V_F with the flaps down (23.345's configuration, the approach's).
// What the static cases cannot show: the airframe RINGING after a step - a short tie
// between two posts that no static load path crosses (the metal Cessna's stab root cross-tie, HR-HR, 18 cm between
// its two root posts: 0.35 kN in every static case, 0.5 kN in a single frame as its final's throttle came off and its
// elevator moved) carries what the frame's own modes put through it, and only a flown case puts them there
// (G1891: `lead` - { S }: the elevator's and the rudder's cases at V_A fly the same second of level flight first; the
// first keeps it (30_solver snap), the second starts from it)
function genCertFlownCtl(def, k, flap, lead) {
  const d2 = Object.assign({}, def, { cert: null, params: Object.assign({}, def.params, { damage: true, damageProbe: true }) });
  const sim = makeSim(d2, null); sim.reset(0);
  if (sim.setAtmos) sim.setAtmos(null, 400);
  const V = flap ? genCertSpeeds(def).VF : genCertSpeeds(def).VA, CF = GEN_CERT.ctlFlown;
  sim.ctl.flap = flap || 0;
  for (let i = 0; i < sim.n; i++) { sim.p[i * 3 + 1] += 400; sim.v[i * 3] = -V; sim.v[i * 3 + 1] = 0; sim.v[i * 3 + 2] = 0; }
  sim.ctl.thr = 1;
  if (!(lead && lead.S && sim.unsnap(lead.S))) {
    for (let f = 0; f < 60; f++) genCertStep(sim);
    if (lead && typeof sim.snap === 'function') lead.S = sim.snap();
  }
  const P = sim.damagePeak(); P.t.fill(0); P.c.fill(0);
  const h = Math.round(CF.hold * 60);
  for (let f = 0; f < 4 * h; f++) {
    sim.ctl[k] = f < h ? 1 : f < 2 * h ? -1 : 0; sim.ctl.thr = 0;
    genCertStep(sim); genCertTap(sim, f);
  }
  const nb = def.beams.length, t = new Float64Array(nb), c = new Float64Array(nb);
  for (let bi = 0; bi < nb; bi++) { const b = sim.beams[bi];
    t[bi] = Number.isFinite(b.fyP) ? P.t[bi] * b.fyP : 0; c[bi] = Number.isFinite(b.fcP) ? P.c[bi] * b.fcP : 0; }
  return { t, c };
}
// G1836 (DMG-D2b, dm14): A FLOATPLANE'S WATER HANDLING - the run-out after a landing, the rudder (the water rudders) hard
// over one way then the other at the run-out's speed (GEN_CERT.weave: x V_S0), power off, on the sea lane, the real
// sim under the probe. No FAR 23 case asks for it (23.529's side loads are a tenth of the step's), and the twin
// floatplane's crosswind circuit rang a float strut to 1.7 x its water envelope as its pilot weaved the rudder at 12
// m/s on the run-out: a float's lateral load through its struts is a case the water's own handling makes
function genCertWaterWeave(def, world) {
  if (!world || !world.aerodromes) return null;
  const sea = world.aerodromes.find(a => a.id === 'SEA'); if (!sea) return null;
  const d2 = Object.assign({}, def, { cert: null, params: Object.assign({}, def.params, { damage: true, damageProbe: true }) });
  const sim = makeSim(d2, world); sim.reset(0); placeAtAerodrome(sim, sea);
  for (let f = 0; f < 120; f++) genCertStep(sim);
  const g = (def.params && def.params.gen) || {}, V = GEN_CERT.weave.V * (g.VsFlap || g.Vs || 25), xA = sim.axes()[0], hl = Math.hypot(xA[0], xA[2]) || 1;
  for (let i = 0; i < sim.n; i++) { sim.v[i * 3] = -V * xA[0] / hl; sim.v[i * 3 + 2] = -V * xA[2] / hl; }
  sim.ctl.thr = 0;
  const P = sim.damagePeak(); P.t.fill(0); P.c.fill(0);
  const h = Math.round(GEN_CERT.weave.hold * 60);
  for (let f = 0; f < 6 * h; f++) { sim.ctl.dr = (Math.floor(f / h) % 2) ? -1 : 1; genCertStep(sim); genCertTap(sim, f); }
  sim.ctl.dr = 0;
  const nb = def.beams.length, t = new Float64Array(nb), c = new Float64Array(nb);
  for (let bi = 0; bi < nb; bi++) { const b = sim.beams[bi];
    t[bi] = Number.isFinite(b.fyP) ? P.t[bi] * b.fyP : 0; c[bi] = Number.isFinite(b.fcP) ? P.c[bi] * b.fcP : 0; }
  return { t, c };
}
// FAR 23.473(d): the limit descent velocity, m/s
function genCertSink(def) {
  const g = def.params && def.params.gen;
  if (!g || !(g.W > 0) || !(g.Sw > 0)) return 3.05;
  const WS = (g.W / 4.4482) / (g.Sw * 10.7639);
  return Math.min(10, Math.max(7, 4.4 * CORE_MATH.pow(WS, 0.25))) * 0.3048;
}

// genCertify(def, opt) -> the certificate: per member the tension and compression envelopes at limit (N), and per
// case its own (the evidence and the gate read them). `opt.world`: the world a floatplane's drop lands on.
// G1891 (DMG-CERTCOST): genCertifySteps is the same computation as a generator - it yields the name of each case (or
// group of cases) as it completes, and returns the certificate - so the bench worker can give its event loop a turn
// between the cases; genCertify runs it to the end in one go
const GEN_CERT_CONV = 1e-3;   // WS-524: a static case's last Newton step (m) under which it is an answer...
const GEN_CERT_RES = 1e-4;    // ...or its residual, over the largest applied load, under which it is one
const GEN_CERT_STEP0 = 0.1;   // WS-524: round 0's step cap (m)
const GEN_CERT_LS = 1.2;      // WS-524: a step that leaves the residual past this x the last is halved
const GEN_CERT_ROUNDS = 240;  // WS-524: the rounds a solve may run on while its residual falls
function genCertify(def, opt) {
  const g = genCertifySteps(def, opt);
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}
function* genCertifySteps(def, opt) {
  opt = opt || {};
  const t0 = (typeof performance !== 'undefined' ? performance : Date).now(), s0 = GEN_CERT_HOOK.steps;
  const nb = def.beams.length, nN = def.nodes.length;
  const kF = genCertKLock(def, b => b.k), kT = genCertKLock(def, b => (b.kTrue != null ? b.kTrue : b.k));
  const sysCache = {};
  const sysOf = (key, o) => () => sysCache[key] || (sysCache[key] = genCertSystem(def, o));
  const flight = sysOf('flight', { kOf: kF, sub: genCertSubs(def), free: true });
  const cases = {};
  // WS-524 (Deform 22 Dec, A0's yes): A STATIC CASE THAT NEVER CONVERGED IS NAMED, NEVER STAMPED. genCertForces ends its
  // Newton after 60 rounds whatever the step; on a frame with a soft mode its first (uncapped) linear step can run metres
  // down that mode and the 2 cm steps after it never walk back - the LS4's stab swaying on its root ties (0.46 Hz): its
  // elevator-up case ended at conv 0.020 m with a residual of 2.8e7 N, and its 3.9 MN "envelope" on a 4 kN tail fitting was
  // stamped as the member's limit load. Such a case (out.conv >= GEN_CERT_CONV, the bench's own test) adds nothing to the
  // envelope; it is listed on the certificate (unconv: name -> { conv, iters }) for the sheet and the gates to read
  const unconv = {};
  const put = (name, Fb) => { if (!Fb) return;
    if (Fb.conv != null && !(Fb.conv < GEN_CERT_CONV) && !(Fb.res < GEN_CERT_RES)) { unconv[name] = { conv: Fb.conv, res: Fb.res, iters: Fb.iters }; return; }
    const t = new Float64Array(nb), c = new Float64Array(nb);
    for (let bi = 0; bi < nb; bi++) { if (Fb[bi] > 0) t[bi] = Fb[bi]; else c[bi] = -Fb[bi]; } cases[name] = { t, c }; };
  const L = genCertLim(def);
  // the V-n corners and the controls (23.333, 23.337, 23.349, 23.423, 23.441), on the solver's own air
  const VS = genCertSpeeds(def), PS = genCertProbeSim(def), aero = {};
  // (a corner the probe's polar cannot reach - alpha at its 20 deg clamp - is flown 8 % faster until it can: the
  // stall speed of the shakedown and the probe's own CLmax are not the same number on every build)
  const A = (nm, o) => {
    let r = genCertAeroLoads(def, PS, o), V = o.V;
    for (let k = 0; k < 8 && o.nz != null && o.alpha == null && Math.abs(r.alpha) > 0.34; k++) { V *= 1.08; r = genCertAeroLoads(def, PS, Object.assign({}, o, { V })); }
    aero[nm] = { alpha: r.alpha, de: r.de, V, nz: o.nz, dyn: o.dyn || 1 };
    if (o.dyn) for (let i = 0; i < r.F.length; i++) r.F[i] *= o.dyn;
    put(nm, genCertForces(flight, r.F));
    return r;
  };
  A('pullA', { V: VS.VA, nz: L, trim: true });                         // A: the stall at the limit
  A('pullD', { V: VS.VD, nz: L, trim: true });                         // D: the limit at the dive speed
  A('negC', { V: VS.VC, nz: -genCertNegG(def, L), trim: true, thr: 0 });  // the negative limit at V_C
  // the corners WITH the checked manoeuvre's pitching acceleration on top (23.423(b): nose up 39 n (n - 1.5) / V,
  // rad/s2, V in knots - written from the regulation's text as recalled, A0 to open it): a flown pull reaches the limit
  // with the elevator still going (the flown census: the fuselage's bottom member at the strut 1.4 x the trimmed
  // corner at 3.8 g, the elevator full at 3.3 g), so the limit load and the pitch acceleration arrive together
  {
    let Iz = 0; const { c } = genCertMass(def);
    for (const nd of def.nodes) { const dx = nd.p[0] - c[0], dy = nd.p[1] - c[1]; Iz += nd.m * (dx * dx + dy * dy); }
    for (const [nm, base] of [['pullAq', 'pullA'], ['pullDq', 'pullD']]) {
      const V = aero[base].V, a0 = aero[base].alpha, vel = [-V * CORE_MATH.cos(a0), -V * CORE_MATH.sin(a0), 0];
      const Mreq = Iz * 39 * L * (L - 1.5) / (V / 0.5144);
      const pm = de => { PS.ctl.de = de; PS.ctl.thr = 1; return PS.probe(vel, true).pitchUp - Mreq; };
      let d0 = aero[base].de, d1 = Math.min(1, d0 + 0.2), m0 = pm(d0), m1 = pm(d1);
      for (let k = 0; k < 10 && Math.abs(m1) > 1; k++) { const d2 = d1 - m1 * (d1 - d0) / ((m1 - m0) || 1e-9); d0 = d1; m0 = m1; d1 = Math.max(-1, Math.min(1, d2)); m1 = pm(d1); }
      PS.ctl.de = 0; PS.ctl.thr = 0;
      A(nm, { V, alpha: a0, de: d1 });
    }
  }
  A('rollR', { V: VS.VA, nz: GEN_CERT.roll * L, trim: true, da: 1 });  // 2/3 of the limit, the aileron full
  A('rollL', { V: VS.VA, nz: GEN_CERT.roll * L, trim: true, da: -1 });
  // G1836 (DMG-D2b, dm14): THE FLAPS EXTENDED (23.345, as recalled - A0 to open it): the positive limit with the flaps
  // fully down is 2.0 g, at the flap speed V_F (at least 1.4 Vs and 1.8 Vs with the flaps), trimmed. Without it no case
  // flew the flaps, and the circuit's FINAL loaded the metal Cessna's stab rear spar (HR-HR, the trim's download with
  // the flaps' nose-down moment) to 0.74 of a yield that sat on the floor (0.68 kN: the clean cases asked 0.29)
  A('flapF', { V: VS.VF, nz: GEN_CERT.flapN, trim: true, flap: 1 });
  // THE CONTROLS HARD OVER (beyond 23.423 / 23.441's checked and maneuvering cases, on purpose): from level 1 g, the
  // elevator at the dive speed and the rudder at V_A each full either way, the alpha held (the onset, before the
  // aeroplane answers). A game's stick is abrupt: a flown pull with a twitchy elevator loaded the stab 2-3.6 x the
  // checked manoeuvre at under 4 g (the census, HANDOVER G1830). So the tail, the control surfaces and whatever carries
  // their loads into the airframe are certified for what the controls can ask inside the envelope. And SUDDENLY: a
  // stick snapped over is a step on an elastic tail, whose peak is twice the static answer (the dynamic factor of a
  // suddenly applied load) - GEN_CERT.dynCtl. (The rudder at V_A, 23.441's speed: hard over at V_D its yaw
  // acceleration loads the wing's struts through their mass past every g case - 36-51 kN on the Cessnas' struts
  // against 18-25 kN at the limit pull - and a wing certified for that never breaks at its card. The ailerons are
  // 23.349's rolling condition above, full at V_A with 2/3 of the limit, for the same reason.)
  {
    const tD = genCertAeroLoads(def, PS, { V: VS.VD, nz: 1, trim: true }), tA = genCertAeroLoads(def, PS, { V: VS.VA, nz: 1, trim: true });
    for (const [nm, k, d, t1, V] of [['elevUpD', 'de', 1, tD, VS.VD], ['elevDownD', 'de', -1, tD, VS.VD], ['rudRA', 'dr', 1, tA, VS.VA], ['rudLA', 'dr', -1, tA, VS.VA]]) {
      const o = { V, alpha: t1.alpha, de: t1.de, dyn: GEN_CERT.dynCtl }; o[k] = d; const r = A(nm, o);
      // G1836 (DMG-D2b, dm14): THE UNSYMMETRICAL TAIL LOAD (23.427(b), as recalled - A0 to open it): 100 % of the
      // symmetrical case's stab load on one side, 100 - 10 (n - 1) % (at most 80 %) on the other. Without it nothing
      // loaded the stab's centre section (the rear spar across the fuselage, HR-HR): its yield sat on the floor and an
      // elevator moving on the metal Cessna's final read 0.74 of it
      if (k === 'de') {
        const Sn = new Uint8Array(nN);
        for (const st of def.strips) if (st.kind === 'stab') for (const q of st.w) Sn[q[0]] = 1;
        const pct = Math.min(GEN_CERT.tailAsymMax, 1 - 0.1 * (L - 1));
        for (const sd of [1, -1]) {
          const F2 = Float64Array.from(r.raw);
          for (let i = 0; i < nN; i++) if (Sn[i] && sd * def.nodes[i].p[2] > 0.01)
            for (let j = 0; j < 3; j++) F2[i * 3 + j] -= (1 - pct) * (r.raw[i * 3 + j] + (j === 1 ? def.nodes[i].m * 9.81 : 0));
          for (let i = 0; i < F2.length; i++) F2[i] *= GEN_CERT.dynCtl;
          put(nm + (sd > 0 ? 'uL' : 'uR'), genCertForces(flight, genCertRelieve(def, F2)));
        }
      }
    }
  }
  // WS-539 (Deform 23 Dec, A0's go): THE TAIL GUSTS (23.425 and 23.443, from the regulation's formulas). No case
  // gusted the tail: the fin root was certified for the rudder hard over and for the share of the fuselage's bending
  // it carries in a drop, with nothing in reserve, so an overload drop or a gust front broke it before the belly (the
  // user: a PC-6's fin parted standing in a storm; the Bee's fin junction goes before its belly in hard landings; W4
  // deform-w4-finroot). A real light aeroplane's fin is usually sized by 23.443's lateral gust at V_C. Each case: the
  // aeroplane in level flight at V_C (trimmed), the gust's INCREMENT on the tail surface alone (the probe's load at the
  // gusted airflow minus the level one, kept on the surface's own nodes - the wing and the fuselage keep their level
  // loads, as the regulation's tail cases assume), the rest the rigid body's acceleration.
  //   the alleviation  K = 0.88 mu / (5.3 + mu)
  //   23.425 (stab):   mu = 2 (M / S) / (rho c a)                       the airplane's mass ratio, the wing's slope
  //   23.443 (fin):    mu = 2 M / (rho c_t a_t S_t) x (k_z / l_t)^2      k_z the yaw radius of gyration, l_t the CG to the fin
  //   the gust         K U_de at V_C, U_de = 50 ft/s (15.24 m/s), either way; the slopes Helmbold's (the fin's aspect
  //                    ratio x 1.55, the fuselage's end plate)
  {
    const tC = genCertAeroLoads(def, PS, { V: VS.VC, nz: 1, trim: true });
    const { M, c } = genCertMass(def), rho = RHO, Ude = GEN_CERT.gustUde, VC = VS.VC;
    const slope = A => 2 * Math.PI * A / (2 + Math.sqrt(A * A + 4));
    const geo = kind => {   // a surface's area, span (or height), mean chord, area centroid (x), its node mask
      const msk = new Uint8Array(nN); let S = 0, cx = 0, zM = 0, yLo = Infinity, yHi = -Infinity, cA = 0;
      for (const st of def.strips) if (st.kind === kind) {
        S += st.area; cA += st.area * (st.chord || 0);
        let x = 0, ws = 0;
        for (const q of st.w) { const nd = def.nodes[q[0]]; msk[q[0]] = 1; x += nd.p[0] * q[1]; ws += q[1];
          zM = Math.max(zM, Math.abs(nd.p[2])); yLo = Math.min(yLo, nd.p[1]); yHi = Math.max(yHi, nd.p[1]); }
        cx += st.area * x / (ws || 1);
      }
      return S > 0 ? { S, msk, x: cx / S, c: cA / S || 1, b: 2 * zM, h: yHi - yLo } : null;
    };
    const Wg = geo('wing'), Hg = geo('stab'), Vg = geo('fin');
    const gust = (nm, g, o) => {
      const r1 = genCertAeroLoads(def, PS, Object.assign({ V: VC, alpha: tC.alpha, de: tC.de }, o));
      const F = Float64Array.from(tC.raw);
      for (let i = 0; i < nN; i++) if (g.msk[i]) for (let j = 0; j < 3; j++) F[i * 3 + j] += r1.raw[i * 3 + j] - tC.raw[i * 3 + j];
      put(nm, genCertForces(flight, genCertRelieve(def, F)));
    };
    if (Wg && Hg && Wg.b > 0) {
      const aW = slope(Wg.b * Wg.b / Wg.S), mu = 2 * (M / Wg.S) / (rho * (Wg.S / Wg.b) * aW), K = 0.88 * mu / (5.3 + mu);
      const da = Math.atan(K * Ude / VC);
      for (const sg of [1, -1]) gust(sg > 0 ? 'gustStabUp' : 'gustStabDn', Hg, { alpha: tC.alpha + sg * da });
    }
    if (Vg && Vg.h > 0) {
      let Iy = 0; for (const nd of def.nodes) { const dx = nd.p[0] - c[0], dz = nd.p[2] - c[2]; Iy += nd.m * (dx * dx + dz * dz); }
      const lt = Math.max(0.5, Math.abs(Vg.x - c[0])), aT = slope(1.55 * Vg.h * Vg.h / Vg.S);
      const mu = 2 * M / (rho * Vg.c * aT * Vg.S) * (Iy / M) / (lt * lt), K = 0.88 * mu / (5.3 + mu);
      for (const sg of [1, -1]) gust(sg > 0 ? 'gustFinR' : 'gustFinL', Vg, { side: sg * K * Ude });
    }
  }
  // WS-524 (Deform 23 Dec, * Game + A0): THE LAUNCH HOOK - EASA CS-22 Amendment 3 (ED Decision 2021/013/R), READ FROM
  // ITS TEXT 23 Dec (the first version, 09e35beac, was as recalled). No case pulled the tow hook, so nothing sized the
  // truss behind it: the Archaeopteryx's car tow broke a nose-pod diagonal (beam 46, a 0.35 kN compression cap) at 222 m
  // under ~1 kN of line (* Game gliders-line1). The rule:
  //   22.581 AEROTOWING: level flight at V_T with the cable at the hook (1) horizontally forwards, (2) forwards and 20 deg
  //     up, (3) forwards and 40 deg down, (4) forwards and 30 deg sideways; the surge to Qnom balanced by linear and
  //     rotational inertia; Qnom not less than 1.3 x the maximum weight and not less than 500 daN (22.581(b)(2));
  //   22.583 WINCH-LAUNCHING: level flight at V_W, the cable forwards and downwards 0-75 deg, 1.2 Qnom (the 'lesser of'
  //     22.583(b) allows is not taken: on the safe side), its surge balanced the same way;
  //   22.585 THE HOOK'S ATTACHMENT: 125 % of the highest cable load, and the maximum weight at 90 deg to the plane of
  //     symmetry - on the members meeting the line's nodes.
  // Qnom here is the larger of CS-22's and the weak link the game's line can pull (the card's line force x
  // GEN_RULES.towLine.weakK, else the sim's fall-backs): the structure holds what breaks the link. Limit loads (22.585
  // calls them so). The hooks: refs.towHook (the gear page's release, where the game's line pulls: tow.js towHookNodes)
  // and, on a sailplane without one, its nose - each with the nodes the line spreads on (GEN_CERT.hookSpread). Level flight at
  // V_A, 1 g (the solver's own air), under each.
  {
    const rf = def.refs || {}, n = def.nodes.length, LN = def.params && +def.params.towLineN, S = def.spec || {};
    const roots = [];
    for (const i of (Array.isArray(rf.towHook) ? rf.towHook : rf.towHook != null ? [rf.towHook] : [])) if (i >= 0 && i < n && roots.indexOf(i) < 0) roots.push(i);
    // (a sailplane with no release of its own: its nose, the most forward structure node ON the centreline - never an
    //  engine's or a mount's: on the LS4 the first rule, |z| < 0.25, took ENGL - W10 deform-launch)
    if (!roots.length && S.category === 'sailplane') {
      const { c } = genCertMass(def); let nose = -1, best = Infinity;
      for (let i = 0; i < n; i++) { const nd = def.nodes[i], p = nd.p; if (/^(ENG|CGE|MNT)/.test(nd.tag || '')) continue; if (Math.abs(p[2]) < 0.05 && p[1] - c[1] < 0.3 && p[0] < best) { best = p[0]; nose = i; } }
      if (nose >= 0 && roots.indexOf(nose) < 0) roots.push(nose);
    }
    if (roots.length) {
      const gearN = new Set([].concat(rf.mains || [], rf.tw != null ? [rf.tw] : [], rf.tw2 != null ? [rf.tw2] : []));
      const TL = (typeof GEN_RULES !== 'undefined' && GEN_RULES.towLine) || {}, WD = TL.weakDefault || { tow: 6000, winchW: 1.6 };
      const W0 = def.parts && def.parts.gauge && def.parts.gauge.W0, Wt = 9.81 * Math.max(genCertMass(def).M, W0 > 0 ? W0 : 0);
      const weakT = LN > 0 ? LN * (TL.weakK || 2) : WD.tow, weakW = LN > 0 ? LN * (TL.weakK || 2) : WD.winchW * Wt;
      const LC = GEN_CERT.launch, Qcs = Math.max(LC.qW * Wt, LC.qMin);
      const Qt = Math.max(Qcs, weakT), Qw = Math.max(LC.winchK * Qcs, weakW);
      const tH = genCertAeroLoads(def, PS, { V: VS.VA, nz: 1, trim: true });
      const D2R = Math.PI / 180, att = new Uint8Array(nb), hT = new Float64Array(nb), hC = new Float64Array(nb);
      roots.forEach((h0, h) => {
        const P0 = def.nodes[h0].p, hk = [];
        def.nodes.forEach((nd, i) => { if (!gearN.has(i) && Math.hypot(nd.p[0] - P0[0], nd.p[1] - P0[1], nd.p[2] - P0[2]) <= GEN_CERT.hookSpread) hk.push(i); });
        if (!hk.includes(h0)) hk.push(h0);
        const on = new Uint8Array(n); for (const i of hk) on[i] = 1;
        const mine = new Uint8Array(nb); def.beams.forEach((b, bi) => { if (on[b.a] || on[b.b]) { mine[bi] = 1; att[bi] = 1; } });
        const sfx = roots.length > 1 ? '_' + h : '';
        const take = (fb, k) => { if (fb) for (let bi = 0; bi < nb; bi++) if (mine[bi]) { if (fb[bi] > 0) hT[bi] = Math.max(hT[bi], k * fb[bi]); else hC[bi] = Math.max(hC[bi], -k * fb[bi]); } };
        for (const [nm, Q, up, side] of [['hookAhead', Qt, 0, 0], ['hookUp', Qt, 20, 0], ['hookDown', Qt, -40, 0],
                                          ['hookSideR', Qt, 0, 30], ['hookSideL', Qt, 0, -30],
                                          ['winch0', Qw, 0, 0], ['winch25', Qw, -25, 0], ['winch50', Qw, -50, 0], ['winch75', Qw, -75, 0]]) {
          // the line's direction from the hook (x aft, y up, z left): ahead is -x
          const cu = Math.cos(up * D2R), u = [-cu * Math.cos(side * D2R), Math.sin(up * D2R), cu * Math.sin(side * D2R)];
          const F = Float64Array.from(tH.raw), f = Q / hk.length;
          for (const i of hk) for (let j = 0; j < 3; j++) F[i * 3 + j] += f * u[j];
          const fb = genCertForces(flight, genCertRelieve(def, F));
          put(nm + sfx, fb); take(fb, LC.hookK);
        }
        // 22.585(b): the maximum weight at 90 deg to the plane of symmetry, on the attachment
        for (const sd of [1, -1]) {
          const F = new Float64Array(n * 3); for (const i of hk) F[i * 3 + 2] = sd * Wt / hk.length;
          take(genCertForces(flight, genCertRelieve(def, F)), 1);
        }
      });
      cases.hook585 = { t: hT, c: hC };
    }
  }
  // THE EMERGENCY LANDING (23.561(b)): an item of mass that could injure an occupant is restrained under ultimate
  // inertia of 9 g forward, 3 g up, 1.5 g sideways (either way) and 6 g down - for the engine on its mount (the ENG /
  // CGE / MNT nodes, the mount's bearer members carrying it to an airframe held where it is). ULTIMATE loads: the
  // envelope takes them at limit (/ 1.5). It is the case that keeps a trunk at a taxi's pace a dent: TREE-CRASH's 9 g
  // (FAR 23.561's own forward ultimate) is where the crash begins. (The g as recalled from the regulation; A0 opens it.)
  {
    const n = def.nodes.length, item = new Uint8Array(n), pinned = new Uint8Array(n);
    let any = false;
    def.nodes.forEach((nd, i) => { if (/^(ENG|CGE|MNT)/.test(nd.tag || '')) { item[i] = 1; any = true; } else pinned[i] = 1; });
    if (any) {
      const sysE = sysOf('mount', { kOf: kF, sub: genCertSubs(def), pinned });
      for (const [nm, ax, gx] of [['crashFwd', 0, -9], ['crashUp', 1, 3], ['crashDown', 1, -6], ['crashSideR', 2, 1.5], ['crashSideL', 2, -1.5]]) {
        const F = new Float64Array(n * 3);
        for (let i = 0; i < n; i++) if (item[i]) F[i * 3 + ax] = def.nodes[i].m * 9.81 * gx / GEN_CERT.ult * GEN_CERT.limit;
        put(nm, genCertForces(sysE, F));
      }
      // ...AND THE AIRFRAME STOPPED AT ITS NOSE (23.561's 9 g forward on the whole aeroplane, a minor crash landing:
      // the cabin and what holds it must keep the occupants): every node's inertia 9 g forward, the reaction where a
      // trunk at a taxi's pace meets it - the propeller, through the engine's thrust nodes on the centreline (the
      // firewall ring when the engines are on the wings) - a point, not a clamp: the free airframe pitches about it
      // (inertia relief), so the mount carries the reaction's moment as the trunk loads it (its lower members in
      // compression: measured on the Cub's taxi, 3.8 kN where a clamped engine read them in tension)
      const eng = ((def.refs && def.refs.engine) || []).filter(i => Math.abs(def.nodes[i].p[2]) < 0.6);
      const R = eng.length ? eng : ((def.refs && def.refs.noseFrame) || []);
      if (R.length) {
        const F = new Float64Array(n * 3), k9 = -9 / GEN_CERT.ult * GEN_CERT.limit * 9.81;
        let Mt = 0; for (let i = 0; i < n; i++) { F[i * 3] = def.nodes[i].m * k9; Mt += def.nodes[i].m; }
        for (const i of R) F[i * 3] -= Mt * k9 / R.length;
        put('impactNose', genCertForces(flight, genCertRelieve(def, F)));
        // G2014 (DMG-NOSE): ...AND AT EITHER CORNER. A trunk is not always met on the centreline: off it (a crosswind's
        // weathercock, a drift on the roll) the nose meets it at the engine's corner, and the reaction's moment loads the
        // mount's two sides unequally - at 7.5 m/s from 210 deg the Cub's CGE-S0TR, certified 2.03 kN in compression (no
        // case had loaded it), gave way where its mirror held (DMG-WINDBREAK open 1). The same 9 g, reacted at the thrust
        // nodes of ONE side (the engine's corner: z < 0 left, as the generator's L tags; z > 0 right), so the mount
        // members on both sides are certified for a corner hit
        if (eng.length >= 2) for (const [nm, sd] of [['impactNoseL', -1], ['impactNoseR', 1]]) {
          const Rc = eng.filter(i => sd * def.nodes[i].p[2] > 0.01);
          if (!Rc.length) continue;
          const F2 = new Float64Array(n * 3);
          for (let i = 0; i < n; i++) F2[i * 3] = def.nodes[i].m * k9;
          for (const i of Rc) F2[i * 3] -= Mt * k9 / Rc.length;
          put(nm, genCertForces(flight, genCertRelieve(def, F2)));
        }
      }
      // G1826 (DMG-DRIVE): THE ENGINE'S OWN LOADS ON ITS MOUNT - 23.361's torque, 23.363's side load, 23.371's
      // gyroscopic couple (33_drive.js; FAR 23 as recalled, A0 to open it) - on the same pinned airframe
      if (typeof genCertDrive === 'function') for (const [nm, F] of genCertDrive(def, item)) put(nm, genCertForces(sysE, F));
    }
  }
  const tF = (typeof performance !== 'undefined' ? performance : Date).now();
  yield 'static';
  const bc = genCertBench(def, L);
  if (bc) put('bench', genCertForces(sysOf('bench', { kOf: kT, sub: genCertSubsTrue(def), pinned: bc.pinned, pos: bc.pos }), bc.F));
  const tB = (typeof performance !== 'undefined' ? performance : Date).now();
  const sink = GEN_CERT.dropCap ? 10 * 0.3048 : genCertSink(def);
  let drop = null;
  const now = () => (typeof performance !== 'undefined' ? performance : Date).now(), msC = {};
  let tc = now(); const lap = nm => { const t = now(); msC[nm] = t - tc; tc = t; };
  const tap = nm => { GEN_CERT_HOOK.name = nm; };
  // G1891: the settle every landing starts from, flown once (opt.share === false: each landing settles itself)
  const settled = opt.drop !== false && opt.share !== false ? genCertSettled(def, opt.world) : null;
  if (settled) { lap('settle'); yield 'settle'; }
  // (opt.full: every landing its 2 s, D2a's window - the evidence's and the gate's uncut reference)
  const dropN = opt.full ? 120 : def.parts && def.parts.floats ? GEN_CERT.win.water : GEN_CERT.win.wheels;
  if (opt.drop !== false) { tap('drop'); drop = genCertDrop(def, sink, opt.world, null, settled, dropN); cases.drop = { t: drop.t, c: drop.c }; lap('drop'); yield 'drop'; }
  if (opt.drop !== false && def.parts && def.parts.floats) { tap('bow'); const bw = genCertBow(def, opt.world); if (bw) cases.bow = bw; lap('bow'); yield 'bow'; }
  // G1835 (DMG-D2b): THE GEAR'S OWN CASES - the landings at the drop's sink in the attitudes 23.479-23.483 ask for, at
  // the touchdown speed (the wheel's spin-up and spring-back, the float's step meeting the water at speed), and the
  // ground and water loads (genCertGroundLoads) on the free aeroplane
  let ground = null;
  if (opt.drop !== false) {
    const g = (def.params && def.params.gen) || {}, Vso = g.VsFlap || g.Vs || 25;
    const tw = def.refs && def.refs.tw != null && def.refs.tw >= 0 ? def.refs.tw : -1, R = def.refs || {};
    const xm = R.mains && R.mains.length ? R.mains.reduce((a, i) => a + def.nodes[i].p[0], 0) / R.mains.length : 0;
    const trike = tw >= 0 && def.nodes[tw].p[0] < xm, FLt = !!(def.parts && def.parts.floats);
    // (a floatplane's step landing again with the drift of the demonstrated crosswind component - 23.233's 0.2 V_S0, as
    // recalled - either way: 23.529's unsymmetrical side load, 0.25 tan(beta) of the step's, is a tenth of the vertical,
    // and an ordinary crosswind landing's drift and weathercocking put 1.5-1.8 x the struts' limit through them)
    const xw = GEN_CERT.gearDrop.xwind * Vso;
    const GD = FLt ? [['dropStep', { pitch: GEN_CERT.gearDrop.stepPitch, fwd: Vso }], ['dropOne', { roll: GEN_CERT.gearDrop.roll, fwd: Vso }],
                      ['dropDriftR', { pitch: GEN_CERT.gearDrop.stepPitch, fwd: Vso, lat: xw }], ['dropDriftL', { pitch: GEN_CERT.gearDrop.stepPitch, fwd: Vso, lat: -xw }]]
      : [[trike ? 'dropNoseUp' : 'dropLevel', trike ? { pitch: GEN_CERT.gearDrop.noseUp, fwd: Vso } : { level: true, fwd: Vso }], ['dropOne', { roll: GEN_CERT.gearDrop.roll, fwd: Vso }]];
    // ...and the touchdown at the build's own limit sink (23.473's V, under the cap) at the touchdown speed: a frame's
    // dynamic answer is not monotone in the sink (the Cessna on floats' wing spar took more at 2.54 m/s, level, than in
    // the one-float landing at the cap's 3.05)
    GD.push(['drop473', { fwd: Vso }]);
    for (const [nm, o] of GD) { tap(nm); const r = genCertDrop(def, nm === 'drop473' ? genCertSink(def) : sink, opt.world, o, settled, dropN); cases[nm] = { t: r.t, c: r.c }; lap(nm); yield nm; }
    if (!FLt) { tap('taxiRough'); cases.taxiRough = genCertTaxi(def); lap('taxiRough'); yield 'taxiRough'; }
    else { tap('wWeave'); const ww = genCertWaterWeave(def, opt.world); if (ww) cases.wWeave = ww; lap('wWeave'); yield 'wWeave'; }
    ground = genCertGroundLoads(def, drop ? drop.nz : 0);
    for (const [nm, F] of ground) put(nm, genCertForces(flight, genCertRelieve(def, F)));
    lap('ground'); yield 'ground';
  }
  let flown = null;
  if (opt.drop !== false) { tap('flown'); flown = genCertFlown(def); cases.flown = { t: flown.t, c: flown.c }; lap('flown'); yield 'flown'; }
  if (opt.drop !== false) {
    const lead = opt.share !== false ? {} : null;   // G1891: the elevator's and the rudder's second of level flight, flown once
    tap('flownElev'); cases.flownElev = genCertFlownCtl(def, 'de', 0, lead); lap('flownElev'); yield 'flownElev';
    tap('flownRud'); cases.flownRud = genCertFlownCtl(def, 'dr', 0, lead); lap('flownRud'); yield 'flownRud';
    tap('flownElevF'); cases.flownElevF = genCertFlownCtl(def, 'de', 1); lap('flownElevF'); yield 'flownElevF';
  }
  GEN_CERT_HOOK.name = '';
  const tD = (typeof performance !== 'undefined' ? performance : Date).now();
  const { Ft, Fc, byT, byC, names } = genCertCombine(def, cases);
  // THE BUILD WEIGHT (WEIGHT STUDY, 12 Nov): a wing built for a weight (GEN_SURF_MATERIALS.dtube.buildKg) is certified
  // as if its aeroplane weighed that - its members' and its bracing's limit loads (and so their fittings') x min(1,
  // buildKg / W0). The
  // certificate otherwise sizes every member to THIS aeroplane's own loads, and a light wing on a heavy aeroplane held 6 g
  // (weight_proto/, run 1): with this, it breaks where its physics says (a C172 2.7 g)
  { const S = def.spec || {}, WR = (typeof genSurfMaterial === 'function' && S.wings) ? genSurfMaterial(S, 'wing', 0) : null;
    const W0 = def.parts && def.parts.gauge && def.parts.gauge.W0;
    if (WR && WR.buildKg > 0 && W0 > WR.buildKg) {
      const f = WR.buildKg / W0;
      // the wing's own structure AND what carries it - its struts and its carry-through (the 'bracing' section): a light
      // wing comes with its bracing. (Measured: on the strut-braced Cub the full-strength struts relieved the D-tube's
      // spar and the wing held 6.13 g - the struts are the wing's, not the fuselage's.)
      def.beams.forEach((b, i) => { if (b.sec === 'wings' || b.sec === 'bracing') { Ft[i] *= f; Fc[i] *= f; } });
    }
    // ...and the tail built of it (it follows a chosen wing, 60_gen_spec genSurfKey): the same build weight
    const TR = (typeof genSurfMaterial === 'function') ? genSurfMaterial(S, 'stab') : null;
    if (TR && TR.buildKg > 0 && W0 > TR.buildKg) {
      const f = TR.buildKg / W0;
      def.beams.forEach((b, i) => { if (b.sec === 'tail') { Ft[i] *= f; Fc[i] *= f; } });
    }
    // ...and a FUSELAGE built of a row built for a weight (WEIGHT STUDY L4: the soft shell, GEN_MATERIALS.softShell):
    // its own members - the poles, wherever they stand: the cabin, the carry-through - the gear's aside (its bracket
    // is the gear's own cases, gearStamp) and the roles built hard (the keel, the mount: another row's members)
    const MR = typeof GEN_MATERIALS !== 'undefined' ? GEN_MATERIALS[S.material] : null;
    if (MR && MR.buildKg > 0 && MR.phys && W0 > MR.buildKg) {
      const f = MR.buildKg / W0, mk = genPhysKey(MR.phys);
      def.beams.forEach((b, i) => { if (b.mat === mk && b.cls !== 'gear') { Ft[i] *= f; Fc[i] *= f; } });
    }
    // ...and the ultralight monowheel (WEIGHT STUDY L6, GEN_RULES.ulGear): its gear's members, as built for its weight
    const UG = S.gear && S.gear.mono && S.gear.ul && typeof GEN_RULES !== 'undefined' ? GEN_RULES.ulGear : null;
    if (UG && UG.buildKg > 0 && W0 > UG.buildKg) {
      const f = UG.buildKg / W0;
      def.beams.forEach((b, i) => { if (b.cls === 'gear') { Ft[i] *= f; Fc[i] *= f; } });
    } }
  return { v: GEN_CERT_V, key: genCertKey(def), nb, nN, limit: L, ult: genCertUlt(def), neg: -genCertNegG(def, L), m: GEN_CERT.m,
           sink, dropNz: drop ? drop.nz : null, flownNz: flown ? flown.nz : null, flownReached: flown ? flown.reached : null,
           Ft, Fc, byT, byC, names, cases, speeds: VS, aero, nw: ground && ground.nw != null ? ground.nw : null,
           ms: { flight: tF - t0, bench: tB - tF, drop: tD - tB, total: tD - t0, cases: msC, frames: GEN_CERT_HOOK.steps - s0 },
           ...(Object.keys(unconv).length ? { unconv } : {}) };
}
// THE ENVELOPE from the cases (each { t, c }: every member's peak at limit, tension and compression), in the cases' own
// order (byT / byC: the governing case's index in `names`). G1890: its own function - the evidence re-reads it with a
// case's window cut short
function genCertCombine(def, cases, opt) {
  const nb = def.beams.length;
  const Ft = new Float64Array(nb), Fc = new Float64Array(nb), byT = new Int8Array(nb).fill(-1), byC = new Int8Array(nb).fill(-1);
  const names = Object.keys(cases);
  // G1836 (DMG-D2b, dm14): THE GEAR IS THE FUSE. The landing, ground and water cases (the drops, the bow, the taxi over
  // the roughest ground, the ground and water loads) certify the AIRFRAME at the gear's ultimate (GEN_CERT.landK):
  // §7.3's bracket yields the gear just past its limit sink and breaks it past 1.2 V, so the members that carry the
  // gear's loads into the airframe must hold, with no set, what the gear can deliver before it lets go - a landing
  // that bends the gear does not bend the fuselage (§7.4's NASA 172 Test 1: the gear separates, the cabin intact).
  // Read at its limit, the airframe behind the gear sat at its certified yield at the limit sink (the Cessna on
  // floats' wing 1.00 at 23.473's 2.5 m/s, its engine bay 0.70 in the circuit's water touchdown). The gear's own
  // members take these cases at their limit (gearStamp: their bracket)
  // ...AND A FRAME RINGING RINGS BOTH WAYS (G1836): the controls flown (flownElev / flownRud / flownElevF) are steps, and
  // what they put through a member that no static load path crosses is a RINGING about whatever it carried - the
  // metal Cessna's stab root cross-tie rang to 0.49 kN in tension and 1.99 in compression after the elevator's step,
  // and to 0.50 kN in tension on its final as the flaps ran out (its mean there in tension). So a flown control case's
  // peak is an amplitude, not a sign: its larger peak certifies the member both ways
  const landC = names.map(nm => GEN_CERT_LAND.test(nm)), ringC = names.map(nm => GEN_CERT_RING.test(nm));
  names.forEach((nm, ci) => { const C = cases[nm], kL = landC[ci] ? GEN_CERT.landK : 1; for (let bi = 0; bi < nb; bi++) {
    const k = def.beams[bi].cls === 'gear' ? 1 : kL, r = ringC[ci] ? Math.max(C.t[bi], C.c[bi]) : 0;
    const t = Math.max(C.t[bi], r) * k, c = (def.beams[bi].tens ? C.c[bi] : Math.max(C.c[bi], r)) * k;
    if (t > Ft[bi]) { Ft[bi] = t; byT[bi] = ci; } if (c > Fc[bi]) { Fc[bi] = c; byC[bi] = ci; } } });
  // G2014 (DMG-NOSE): THE MOUNT IS BUILT SYMMETRIC. A member of an engine's mount (an end on its ENG / CGE / MNT nodes)
  // takes the larger envelope of itself and its mirror (the node across the centreline, to a millimetre): a builder
  // welds both sides of a mount from one tube, and a case that loads one side only (the one-wheel drop rolls one way,
  // the engine's torque turns one way) left the Cub's CGE-S0TR at 3.20 kN in tension where CGE-S0TL held 3.93. Only
  // ever raises a limit
  // G2366 (DMG-BUNDLE-GREEN): ...AND SO IS THE WHOLE AEROPLANE. The same rule on every member that has a mirror (the
  // mount's pairs are among them): a builder builds the left float's struts, the left wing's strut fitting and the left
  // longeron from the right's drawing. Measured without it, the one-sided cases (the one-float drop rolls one way, the
  // drift drops, the engine's torque) left mirror pairs up to 2.1 x apart (the Cessna on floats' S2BL-S3BL 15.9 / 33.4
  // kN); the twin's right float's struts 1.7 x under the left's, so its root (a bolt group of them) held 1.27 kN m in
  // twist against the left's 1.87, and a 10 m/s beam wind on the water twisted it off at 1.0008 of that - at 0.68 of
  // its mirror's. Only ever raises a limit
  if (!(opt && opt.mirror === false)) for (const [i, j] of genCertMirrorAll(def)) {   // (opt.mirror false: the rules before, GATE DMGNOSE)
    if (Ft[j] > Ft[i]) { Ft[i] = Ft[j]; byT[i] = byT[j]; } else if (Ft[i] > Ft[j]) { Ft[j] = Ft[i]; byT[j] = byT[i]; }
    if (Fc[j] > Fc[i]) { Fc[i] = Fc[j]; byC[i] = byC[j]; } else if (Fc[i] > Fc[j]) { Fc[j] = Fc[i]; byC[j] = byC[i]; }
  }
  // G2363 (DMG-MOUNTRIG): A MOUNT IS WELDED FROM ONE TUBE AND HUNG ON ONE KIND OF ISOLATOR. A nose engine's mount
  // (61_gen_frame's ring) is sized as a builder sizes one: every tube of it - the bearers and the ring - is the tube its
  // worst member needs, every isolator the part its worst cup needs, and their bolts alike. Each member of a kind takes
  // the largest envelope of its kind, tension and compression apart. Measured without it: the Cub's lower cross bearers
  // (MNTBL-S0BR, the bottom V's diagonals) were certified by the engine's gyroscopic case alone, 2.0 kN in tension - on
  // their floor (kappa x physics, 4.0 kN) - and a 2 m/s taxi into a trunk pulled them to 5.3 kN: the mount's fittings let
  // go and it was a crash (the lower isolators to the CG sat at 0.97 of theirs). Only ever raises a limit
  if (!(opt && opt.mount === false)) for (const G of genCertMountKinds(def)) {
    let t = 0, c = 0, it = -1, ic = -1;
    for (const bi of G) { if (Ft[bi] > t) { t = Ft[bi]; it = byT[bi]; } if (Fc[bi] > c) { c = Fc[bi]; ic = byC[bi]; } }
    for (const bi of G) { if (Ft[bi] < t) { Ft[bi] = t; byT[bi] = it; } if (Fc[bi] < c) { Fc[bi] = c; byC[bi] = ic; } }
  }
  return { Ft, Fc, byT, byC, names };
}
// the nose mount's kinds (G2363): [its tubes (a member with an end on a ring cup, MNT TL / TR / BL / BR, that is no
// isolator), its isolators (parts.dmg.iso)] - none on a build without a ring
function genCertMountKinds(def) {
  const N = def.nodes, cup = i => /^MNT[TB][LR]$/.test(N[i].tag || ''), tube = [];
  const iso = ((def.parts && def.parts.dmg && def.parts.dmg.iso) || []).slice(), isI = new Set(iso);
  def.beams.forEach((b, bi) => { if (!isI.has(bi) && b.cls !== 'gear' && (cup(b.a) || cup(b.b))) tube.push(bi); });
  return [tube, iso].filter(G => G.length > 1);
}
// the engine mount's mirror pairs [i, j] (G2014): members with an end on an ENG / CGE / MNT node whose mirror (each end's
// node across z = 0 within a millimetre) is another member; computed once per def. genCertMirrorAll (G2366): every
// member's
const GEN_CERT_MIRROR = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
const GEN_CERT_MIRROR_ALL = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
function genCertMirrorAll(def) { return genCertMirror(def, true); }
function genCertMirror(def, all) {
  const MC = all ? GEN_CERT_MIRROR_ALL : GEN_CERT_MIRROR;
  const hit = MC && MC.get(def.beams); if (hit) return hit;
  const N = def.nodes, n = N.length, mir = new Int32Array(n).fill(-1), key = (a, b) => a < b ? a + ',' + b : b + ',' + a;
  const grid = new Map(), cell = p => Math.round(p[0] * 1000) + ':' + Math.round(p[1] * 1000) + ':' + Math.round(p[2] * 1000);
  for (let i = 0; i < n; i++) { const c = cell(N[i].p); if (!grid.has(c)) grid.set(c, []); grid.get(c).push(i); }
  for (let i = 0; i < n; i++) {
    const q = N[i].p, want = [q[0], q[1], -q[2]];
    let best = -1, bd = 1e-3;
    for (let dx = -1; dx <= 1 && best < 0; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
      const c = (Math.round(want[0] * 1000) + dx) + ':' + (Math.round(want[1] * 1000) + dy) + ':' + (Math.round(want[2] * 1000) + dz);
      for (const j of grid.get(c) || []) { const p = N[j].p, d = Math.hypot(p[0] - want[0], p[1] - want[1], p[2] - want[2]); if (d <= bd) { bd = d; best = j; } }
    }
    mir[i] = best;
  }
  const at = new Map(); def.beams.forEach((b, bi) => at.set(key(b.a, b.b), bi));
  const item = i => /^(ENG|CGE|MNT)/.test(N[i].tag || ''), out = [];
  def.beams.forEach((b, bi) => {
    if (!(all || item(b.a) || item(b.b)) || mir[b.a] < 0 || mir[b.b] < 0) return;
    const bj = at.get(key(mir[b.a], mir[b.b]));
    if (bj != null && bj > bi) out.push([bi, bj]);
  });
  if (MC) MC.set(def.beams, out);
  return out;
}
// G1890 (DMG-CERTCOST): THE EVIDENCE'S TAP - `frame(name, f, sim)` after every measured frame of a dynamic case (the
// case's name, the frame since its window opened, the sim under the probe); null in the game (one compare a frame)
// `steps`: every frame the certificate's sims have stepped (the certificate's own count: C.ms.frames, GATE DMGCERTCOST's
// budget - the time a machine takes, the frames do not move)
const GEN_CERT_HOOK = { frame: null, name: '', steps: 0 };
function genCertTap(sim, f) { if (GEN_CERT_HOOK.frame) GEN_CERT_HOOK.frame(GEN_CERT_HOOK.name, f, sim); }
function genCertStep(sim) { GEN_CERT_HOOK.steps++; sim.step(1 / 60); }
// G1826 (DMG-DRIVE): THE ENGINE'S OWN LOADS ON ITS MOUNT, at LIMIT (FAR 23 as recalled - 23.361, 23.363, 23.371; A0 to open
// them), each engine's item nodes (`item`: ENG / CGE / MNT, each given to the engine whose thrust node is nearest) loaded
// on the airframe held where it is (the crash cases' pinned system):
//   torque361 - the LIMIT torque (the mean torque at rated power and rpm through the reduction unit, x 23.361(c)'s factor
//     by cylinders: 2 for a four, 4 for a two, 1.33 from five) as the engine's reaction to its propeller (the sense the
//     build's engine turns, spec.engines[].sense), acting with condition A's 3.8 g on the engine (23.361(a)(2): at the
//     maximum continuous torque with 100 % of A; a piston's take-off and maximum continuous torques are one number here);
//   side363R / L - 1.33 g sideways on the engine, alone;
//   gyro371 a-d - the propeller's spin (I w, the blade-as-bar inertia of 33_drive) precessed by a yaw of 2.5 rad/s and
//     a pitch of 1.0 rad/s, both signs of each (the moment Omega x H on the mount), with 2.5 g and the maximum
//     continuous (static) thrust.
// A couple on the item nodes is laid out as a rigid body's angular acceleration would load them (F_i = m_i alpha x r_i,
// alpha = I_item^-1 M about the item's own centre of mass): a pure moment, no net force.
function genCertDrive(def, item) {
  const out = [], n = def.nodes.length, DS = typeof genDriveSpec === 'function' ? genDriveSpec(def) : null;
  if (!DS || !(DS.Q > 0)) return out;
  const G = GEN_DRIVE.far, E = (def.refs && def.refs.engine) || [], EO = (def.refs && def.refs.engineOf) || E.map(() => 0);
  const nE = (def.params && def.params.nEngines) || 1, sense = k => { const S = def.spec && def.spec.engines; return S && S[k] && +S[k].sense === -1 ? -1 : 1; };
  // each item node to the engine of its nearest thrust node
  const own = new Int32Array(n).fill(-1);
  for (let i = 0; i < n; i++) if (item[i]) { let best = Infinity;
    E.forEach((t, j) => { const a = def.nodes[i].p, b = def.nodes[t].p, d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); if (d < best) { best = d; own[i] = EO[j] | 0; } }); }
  const couple = (F, k, M) => {
    let m = 0, c = [0, 0, 0];
    for (let i = 0; i < n; i++) if (own[i] === k) { const w = def.nodes[i].m; m += w; for (let j = 0; j < 3; j++) c[j] += w * def.nodes[i].p[j]; }
    if (!(m > 0)) return;
    c = c.map(x => x / m);
    const I = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (let i = 0; i < n; i++) if (own[i] === k) { const w = def.nodes[i].m, r = [0, 1, 2].map(j => def.nodes[i].p[j] - c[j]), r2 = r[0] * r[0] + r[1] * r[1] + r[2] * r[2];
      for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) I[a * 3 + b] += w * ((a === b ? r2 : 0) - r[a] * r[b]); }
    // (a set of nodes in a line has no inertia about it: the least eigen-direction is padded by a millimetre's worth)
    for (let a = 0; a < 3; a++) I[a * 4] += 1e-6 * m;
    const Ii = genCertInv(I, 3), al = [0, 1, 2].map(a => Ii[a * 3] * M[0] + Ii[a * 3 + 1] * M[1] + Ii[a * 3 + 2] * M[2]);
    for (let i = 0; i < n; i++) if (own[i] === k) { const w = def.nodes[i].m, r = [0, 1, 2].map(j => def.nodes[i].p[j] - c[j]);
      F[i * 3] += w * (al[1] * r[2] - al[2] * r[1]); F[i * 3 + 1] += w * (al[2] * r[0] - al[0] * r[2]); F[i * 3 + 2] += w * (al[0] * r[1] - al[1] * r[0]); }
  };
  const gload = (F, ax, gx) => { for (let i = 0; i < n; i++) if (own[i] >= 0) F[i * 3 + ax] += def.nodes[i].m * 9.81 * gx; };
  // the engine's reaction to the prop it drives: about +x (aft) for a prop turning clockwise from behind (its spin is
  // along -x, the body's x being aft); the limit torque at the prop shaft (the crank's through the reduction unit)
  const Qlim = DS.tqK * DS.Qprop;
  { const F = new Float64Array(n * 3); for (let k = 0; k < nE; k++) couple(F, k, [sense(k) * Qlim, 0, 0]); gload(F, 1, -GEN_CERT.limit); out.push(['torque361', F]); }
  for (const [nm, sd] of [['side363R', 1], ['side363L', -1]]) { const F = new Float64Array(n * 3); gload(F, 2, sd * G.side); out.push([nm, F]); }
  // the gyroscopic couple: H = I w along -x sense; the mount carries -(Omega x H) on the engine (the reaction to the
  // precession it forces): with Omega = (0, q_yaw, q_pitch), Omega x H = (0, Omega_z H_x, -Omega_y H_x)
  const Hx = -DS.I * DS.omegaR;
  const T = def.params && def.params.prop ? def.params.prop.Tstatic : 0;
  [['a', 1, 1], ['b', 1, -1], ['c', -1, 1], ['d', -1, -1]].forEach(([nm, sy, sz]) => {
    const F = new Float64Array(n * 3), wy = sy * G.yaw, wz = sz * G.pitch;
    for (let k = 0; k < nE; k++) { const h = sense(k) * Hx; couple(F, k, [0, -(wz * h), wy * h]); }
    gload(F, 1, -G.gyroNz);
    // the thrust (maximum continuous: the static thrust) at the thrust nodes, forward (-x)
    if (T > 0) for (let k = 0; k < nE; k++) { const tn = E.filter((t, j) => (EO[j] | 0) === k); for (const t of tn) F[t * 3] -= T / tn.length; }
    out.push(['gyro371' + nm, F]);
  });
  return out;
}
// WS-524 THE SIZING (USER 23 Dec, "Yes, ok" to the fleet table: W10 deform-table): a member the certificate asks more
// of than its section gives is grown by its factor r - its section, k and billed mass x r (61_gen_frame B()). The map
// ('<a>,<b>' -> r, the member's two node indices) is the DESIGN's: spec.sizing { v, of, map, kg, under }, cut by
// tools/size_cards.js (the probe's rounds, tools/_size_probe.js), applied by buildGen while its frame IS the frame it was
// cut on (genSizeSig over the unsized members: ends, class, material, seam, section). A design edited since flies
// unsized and says so (def.parts.sizing.stale): never silent. GEN_SIZE_MAP is the map in force during one genFrame;
// genSizeMapSet (the probe's, the tools') overrides the card's: a map, null (unsized whatever the card), or undefined
// (the card's own again)
const GEN_SIZE_V = 6;   // (4: the design is the certificate's own, genSizeSpecKey - A0 25 Dec; 5: read on what the builder reads, genSizeCanon - A0 25 Dec; 6: the player's loading out of the key, genSizeLoadOut - A0 25 Dec)
let GEN_SIZE_MAP = null, GEN_SIZE_OVERRIDE;
function genSizeMapSet(m) { GEN_SIZE_OVERRIDE = m === undefined ? undefined : (m && Object.keys(m).length ? m : null); }
function genSizeKey(b) { return b.a < b.b ? b.a + ',' + b.b : b.b + ',' + b.a; }
// the frame a map was cut on AND THE RATING it was cut for (USER 23 Dec: the structure follows the rating and the
// materials): every member's ends, class, material, seam and UNSIZED section (a sized member's A / r), so the same
// signature comes from the unsized build and from the sized one; `cat` the resolved spec's category (absent = normal)
// GEN_SIZE_V 2 (Deform 23 Dec, W4 deform-sizecore red): the signature named the members' SECTIONS - but a sized build is
// heavier, its design gross moves and every member's gauge with it, so a card no longer matched its own map. It names
// now the DESIGN (the spec the build was asked with: genSizeSpecKey) and the FRAME's topology (every member's ends,
// class, material, seam - no section), and the rating. `spec` the caller's own spec (the raw one buildGen was handed)
// GEN_SIZE_V 4 (A0 25 Dec, GATE AUDIOENG section 8 red on PHYSICS TRIAL 1): the key stripped its own short list, so a row
// that is not the design still moved it - the engine's SOUND row (engines[].sound: physics-inert, AUDIOENG section 8) and,
// with Brutus-3, the join's advisory COOLING verdicts (spec.cooling.ring / band, units[].ring / band): the card's map was
// refused and the aeroplane flew UNSIZED, weaker, for a sound picked in the garage. The key is now THE CERTIFICATE'S OWN
// DESIGN (66b certStrip: R1's major rows, the one list the bench, the career and the acceptance share - no cosmetics, no
// minor rows, no bolt-on, no measured block (cooling, sizing), no wear, no cage state, the look equivalences), less the
// build's own keepings ('_' keys) and the engines' sound. What withdraws the certificate drops the map; what does not,
// does not. An unknown row still counts (certStrip's rule: "a change to the aeroplane until someone lists it as minor"):
// a harmless row nobody listed costs a visible "flies unsized", never a wrong map flown silently.
// A DECISION, not a side effect (Engines 25 Dec): certStrip also drops the MINOR blocks (systems, cargo, the fuel aboard),
// the BOLT-ON (the belly pod), the cabin's measured keys and the floats' station. The certificate's cases read the build
// AS LOADED (def.nodes' masses: the fuel aboard and a pod are in them, genCertPodMounts), so the map was cut for the
// card's own loading; changing the fuel or the cargo aboard keeps the map exactly as it keeps the certificate (R2: a
// loading is an operating limit, not a withdrawal). A cargo bay's LENGTH or a POD adds members to the frame (structure):
// the stamp's frame half moves and the map drops - the garage sizes it again (GATE SIZECORE E, 25 Dec). The SEAT TYPE (outfit.seats, GEN_SEATS 3-15 kg a seat) weighs: a major row, it drops the map
// GEN_SIZE_V 5 (A0 25 Dec, DMGCERT / TOUR r5 / Planes' STOL proof - one root): the key read the spec AS HANDED IN, so the
// same aeroplane written down another way got another stamp and flew its map STALE, unsized and silent: the page's bench
// thread (bench_worker buildGen(def.spec): the resolved spec, the builder's write-backs in it), a migrated spec, STOL's
// preStol (the tail's ctl / stabUp / stabDn nulls taken off) - the Cub 477.76 kg node side vs 477.04 page side, the metal
// Cessna 1076.17 vs 1070.5. The key is now A PURE FUNCTION OF WHAT THE BUILDER READS (genSizeCanon): the spec RESOLVED
// as buildGen resolves it (resolveSpec, a proven fixed point - GATE SPECFIX - and the gear's inputs as the stand had them,
// S._frame.gearIn), with the LOADING taken off first (the fuel, the cargo, the systems, the pod: R2, a loading keeps the
// map by construction; a cargo bay's length and a pod still move the frame half), then the certificate's design
// (certStrip), less every '_' keeping at any depth (energy.vessels[]._pair / _res), the builder's write-backs
// (GEN_SIZE_WRITEBACK: the propeller's fitted Vtop / Vd / etaD / V1), the nulls (absent, as the builder reads them) and
// the float noise (10 significant figures: 0.26 and 0.25999999999999995 are one design). Strict the other way: a row the
// builder reads still moves it (GATE SIZECORE F: one negative per family - span, chord, strut, engine, material)
const GEN_SIZE_LOADING = ['fuel', 'cargo', 'systems', 'pod', 'sizing', 'cooling', 'paint', 'finish', 'meta', 'aging'];
// (the propeller's: genPropFit Vtop / Vd / etaD / V1, genPropGovern cs, the maker's curve maker / Pcap, genPropAuto pitchAuto /
//  pitchAutoV - the rest of what the builder writes there, genPropSynth's, resolveSpec writes again from the inputs; and an
//  'auto' pitch the builder replaced by its choice (autoPitch kept true) is read back as 'auto' BEFORE the resolve - the
//  DC-3, the Archaeopteryx, the PC-6 and the Minimax went STALE on def.spec without them, GATE SIZECORE F 25 Dec)
const GEN_SIZE_WRITEBACK = { prop: ['Vtop', 'Vd', 'etaD', 'V1', 'cs', 'maker', 'Pcap', 'pitchAuto', 'pitchAutoV'] };
// GEN_SIZE_V 6 (A0 25 Dec, Planes' W&B sweep, Game's lead): THE PLAYER'S LOADING NEVER MOVES THE STAMP. V5 took the fuel block
// off but not what the loading writes elsewhere: genSpecAtFuel - the balance panel, the envelope's corners, the editor's fuel
// slider - scales every energy vessel's capacity and adds its designCap, and the panel writes the cabin's baggage, so a
// sized card boarded with a passenger or at half fuel was refused and flew UNSIZED (the PC-6's envelope read +0.6 % where
// the map gives -1.4). The canon now reads every tank at its DESIGN capacity (designCap where the loading kept it) and takes
// the cabin's load (pilots, pax, occupied, baggage, the top mirrors) and the water ballast's fill off, before the resolve and
// after it. Strict the other way: a tank's design capacity or its station is structure and mass - it still moves the stamp
// (GATE SIZECORE G: one row per player path, every sized card; the tank negatives)
const GEN_SIZE_CABIN_LOAD = ['pilots', 'pax', 'occupied', 'baggage'], GEN_SIZE_TOP_LOAD = ['pilots', 'baggage', 'occupants'];
function genSizeLoadOut(o) {
  if (!o || typeof o !== 'object') return o;
  if (o.cabin && typeof o.cabin === 'object') for (const k of GEN_SIZE_CABIN_LOAD) delete o.cabin[k];
  for (const k of GEN_SIZE_TOP_LOAD) delete o[k];
  if (o.energy && typeof o.energy === 'object' && Array.isArray(o.energy.vessels))
    for (const v of o.energy.vessels) if (v && typeof v === 'object') { if (v.designCap > 0) v.capacity = v.designCap; delete v.designCap; }
  if (o.water && typeof o.water === 'object' && Array.isArray(o.water.vessels))
    for (const v of o.water.vessels) if (v && typeof v === 'object') delete v.fill;
  return o;
}
function genSizeCanon(spec) {
  const c0 = JSON.parse(JSON.stringify(spec));
  // (V6: a fuel-only card's tank is its design litres - fuel.designL where the loading kept it: structure, kept in the key)
  const fuelCap = c0.fuel && typeof c0.fuel === 'object' ? (c0.fuel.designL > 0 ? c0.fuel.designL : c0.fuel.litres) : null;
  for (const k of GEN_SIZE_LOADING) delete c0[k];
  genSizeLoadOut(c0);
  // ('auto' read back: the builder's choice under autoPitch, and a rebuilt spec's - resolveSpec re-derives autoPitch from the
  //  class the builder wrote, so a build of def.spec flies it fixed (a resolve bug, filed for after the release: A0 25 Dec, a
  //  hand-picked class must stay fixed); a pitch equal to its own pitchAuto is the same thrust that day, one design)
  if (c0.prop && typeof c0.prop === 'object' && (c0.prop.autoPitch === true || (c0.prop.pitchAuto != null && c0.prop.pitch === c0.prop.pitchAuto))) c0.prop.pitch = 'auto';
  if (typeof resolveSpec !== 'function') return c0;
  const S = resolveSpec(c0).spec, F = S._frame && typeof S._frame === 'object' ? S._frame.gearIn : null;
  if (F && typeof F === 'object' && S.gear) for (const q of ['x', 'track', 'twX', 'twY']) if (q in F) S.gear[q] = F[q];
  genSizeLoadOut(S);
  if (S.fuel && typeof S.fuel === 'object') delete S.fuel;   // (the resolve writes a default fuel block back: the loading, off again)
  if (fuelCap != null && !(S.energy && Array.isArray(S.energy.vessels) && S.energy.vessels.length)) S.fuelCapL = fuelCap;
  return S;
}
function genSizeTidy(v) {
  if (Array.isArray(v)) return v.map(genSizeTidy);
  if (v && typeof v === 'object') { const r = {}; for (const k of Object.keys(v)) if (k.charAt(0) !== '_' && v[k] != null) r[k] = genSizeTidy(v[k]); return r; }
  return typeof v === 'number' && isFinite(v) ? +v.toPrecision(10) : v;
}
function genSizeSpecKey(spec) {
  if (!spec || typeof spec !== 'object') return '-';
  const S = genSizeCanon(spec);
  const c = typeof certStrip === 'function' ? certStrip(S) : JSON.parse(JSON.stringify(S));
  delete c.sizing; delete c.cooling;                                               // (certStrip drops both: CERT_MEASURED_BLOCKS)
  if (Array.isArray(c.engines)) for (const e of c.engines) if (e && typeof e === 'object') delete e.sound;   // (the engine's voice)
  for (const b in GEN_SIZE_WRITEBACK) if (c[b] && typeof c[b] === 'object') for (const k of GEN_SIZE_WRITEBACK[b]) delete c[b][k];
  const t = genSizeTidy(c);
  return typeof certCanon === 'function' ? certCanon(t) : JSON.stringify(t);
}
// A STALE MAP IS NEVER SILENT AGAIN (A0 25 Dec): buildGen counts every card map it refused (of -> sig, once a pair) and
// says it once on the console; GATE SIZECORE F and size_cards --check hold the list planes at 0
const GEN_SIZE_STALE = { n: 0, seen: {} };
function genSizeSig(beams, spec, cat) {
  let h = 0x811c9dc5;
  const mix = s => { for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; };
  mix('size' + GEN_SIZE_V + ':' + beams.length + ':' + (cat || 'normal') + ':' + genSizeSpecKey(spec));
  // GEN_SIZE_V 3 (A0 25 Dec, after WS-516's nose leg moved the tricycles' drop cases with no stamp moving): THE LOADS' OWN
  // VERSION - the certificate's version and rules (GEN_CERT_V, GEN_CERT) and the solver's honesty handle (PHYSICS_V), as the
  // certificate store keys on them (genCertKey): a map cut under other certificate rules or another solver answer is REFUSED
  // (the build flies unsized and says so), never flown silently. A solver change that does not bump PHYSICS_V is still
  // invisible here, as it is to the certificate store: PHYSICS_V is the handle, bump it when the loads move
  mix(':cert' + GEN_CERT_V + JSON.stringify(GEN_CERT) + ':phys' + (typeof PHYSICS_V !== 'undefined' ? PHYSICS_V : ''));
  mix(genCertWaterKey(spec, null));   // (WS-772: a boat's or an amphibian's map was cut on other water cases: refused)
  for (const b of beams) mix('|' + b.a + ',' + b.b + ',' + (b.cls || '') + ',' + (b.mat || '') + ',' + (b.seam || ''));
  return h.toString(16);
}
// THE PASS (the probe's rounds, in the core: the bench's background 'size' job and tools/size_cards.js run the same):
// certify, read every member's physics ceiling (the solver's own fu / fc0: the section x material, Euler, the seams),
// grow each member the certificate asks more of by r = ask / ceiling (Euler-governed compression by its square root: the
// solver's Euler goes with A^2), certify the grown aeroplane again, up to `rounds` times, until no member is past `tol`.
// Not sized: the gear (its own bracket) and the engine's own members (both ends on ENG / CGE). A member is capped at
// `cap` x (a fitting at `capfit`). Yields after every certificate case and every round ({ round, under }); returns the
// card's spec.sizing (USER 23 Dec production settings: tol 1.02, 5 rounds, cap 8)
const GEN_SIZE_PASS = { tol: 1.02, rounds: 5, cap: 8 };
function genSizeClass(b) { return b.seam === 'fitting' ? 'fittings' : b.cls === 'tail' ? 'tail'
  : /^(wing|strut|interplane|cabane|wire|bracing)$/.test(b.cls || '') ? 'wing' : 'fuselage'; }
function genSizeRatios(def, cert, all) {   // (all: the slack members too, r <= 1 - the trim reads them)
  const K = GEN_CERT, DS = makeSim(Object.assign({}, def, { cert: null, params: Object.assign({}, def.params, { damage: true }) }), null);
  const isEng = i => /^(ENG|CGE)/.test(def.nodes[i].tag || '');
  const out = [];
  def.beams.forEach((b, i) => {
    if (b.cls === 'gear' || (isEng(b.a) && isEng(b.b))) return;
    const s = DS.beams[i], fuP = s.fu, fcP = s.fc0;
    if (!(fuP < Infinity) && !(fcP < Infinity)) return;
    const rt = fuP < Infinity ? 1.5 * K.m * cert.Ft[i] * (b.seam ? K.uFit : K.uMember) / fuP : 0;
    let rc = 0;
    if (!b.tens && fcP < Infinity && fcP > 0) {
      rc = 1.5 * K.m * cert.Fc[i] * K.uMember / fcP;
      const Rw = GEN_CRASH[b.mat], crush = Rw && Rw.cy ? Rw.cy * b.A : 0;
      if (rc > 1 && crush > 0 && fcP < 0.999 * crush) rc = Math.sqrt(rc);
    }
    const r = Math.max(rt, rc);
    if (all || r > 1) out.push({ i, key: genSizeKey(b), r, cls: genSizeClass(b), seam: b.seam, tags: (def.nodes[b.a].tag || b.a) + '-' + (def.nodes[b.b].tag || b.b),
                          by: rt >= rc ? (cert.names[cert.byT[i]] || '?') : (cert.names[cert.byC[i]] || '?') });
  });
  return out;
}
function* genSizeSteps(spec, opt) {
  const o = Object.assign({}, GEN_SIZE_PASS, opt || {}), CAPF = o.capfit || o.cap;
  const empty = d => { const L = (d.parts && d.parts.ledger) || {}; let e = 0; for (const k in L) if (!L[k].payload) e += L[k].mass; return e; };
  const bld = m => { const prev = GEN_SIZE_OVERRIDE; GEN_SIZE_OVERRIDE = m && Object.keys(m).length ? m : null; try { return buildGen(spec); } finally { GEN_SIZE_OVERRIDE = prev; } };
  const map = Object.assign({}, o.start || {}), d0 = bld(null);   // (start: a map to grow from - the trim's, A0 25 Dec)
  // THE TWO SIDES ARE BUILT ALIKE (Deform 23 Dec, Game's gliders-size2: the LS4's r0 map grew its left root bay 1.91 and
  // the right 1.68, and some members on one side only - the certificate's asymmetric cases are not mirrored, and each
  // member took its own worst): a member and its mirror (genCertMirrorAll, the frame's own z-mirror) take the larger r
  const mirK = genCertMirrorAll(d0).map(([i, j]) => [genSizeKey(d0.beams[i]), genSizeKey(d0.beams[j])]);
  let def = Object.keys(map).length ? bld(map) : d0, short = 0, under = [], rounds = 0;
  for (let k = 0; k <= o.rounds; k++) {
    const world = def.parts && def.parts.floats && typeof makeWorld === 'function' ? makeWorld() : null;
    const cert = yield* genCertifySteps(def, { world });
    const over = genSizeRatios(def, cert).filter(x => x.r > o.tol).sort((a, b) => b.r - a.r);
    rounds = k; yield { round: k, of: o.rounds, under: over.length };
    if (!over.length || k === o.rounds) { short = over.length; under = over.slice(0, 8).map(x => [x.tags, x.cls, +x.r.toFixed(2), x.by]); break; }
    for (const x of over) map[x.key] = Math.min(x.seam === 'fitting' ? CAPF : o.cap, (map[x.key] || 1) * x.r);
    for (const [ka, kb] of mirK) { const r = Math.max(map[ka] || 1, map[kb] || 1); if (r > 1) { map[ka] = r; map[kb] = r; } }
    def = bld(map);
  }
  const e0 = empty(d0), cls = {}, kg = {};
  d0.beams.forEach(b => { cls[genSizeKey(b)] = genSizeClass(b); });
  for (const c of ['fittings', 'tail', 'wing', 'fuselage']) {
    const m = {}; for (const k in map) if (cls[k] === c) m[k] = map[k];
    kg[c] = Object.keys(m).length ? +(empty(bld(m)) - e0).toFixed(2) : 0;
  }
  kg.total = +(empty(Object.keys(map).length ? bld(map) : d0) - e0).toFixed(2);
  yield { phase: 'balance', step: 0 };
  const bal = o.balance === false ? { ok: true } : yield* genSizeBalanceSteps(spec, map);   // (balance: false - size_cards judges its final, trimmed map once)
  if (!bal.ok) return { v: GEN_SIZE_V, of: genSizeSig(d0.beams, spec, d0.spec.category), rating: d0.spec.category || 'normal',
    held: { why: 'balance', at: bal.at, smDrawn: bal.smDrawn, smSized: bal.smSized }, kg, short, under, rounds,
    pass: { tol: o.tol, rounds: o.rounds, cap: o.cap, capfit: CAPF, sym: 1 } };   // (no map: the plane stays as drawn)
  return { v: GEN_SIZE_V, of: genSizeSig(d0.beams, spec, d0.spec.category), rating: d0.spec.category || 'normal',
           kg, short, under, rounds, pass: { tol: o.tol, rounds: o.rounds, cap: o.cap, capfit: CAPF, sym: 1 }, map };
}
// STRENGTHENING NEVER MAKES A PLANE UNSTABLE (A0 25 Dec, the PC-6: its map put 19.7 kg in the tail and its full-cabin corner
// went from +0.7 % to -1.4 % static margin): the worst of the four loading corners (64_gen_build's envelope, the readout's,
// the map in force for the corners' own builds too) as drawn and with the map. A map that takes it from >= 0 to < 0 is
// never applied: the pass answers HELD (no map, its reason on the design: parts.sizing.held, the structure line says so)
function* genSizeBalanceSteps(spec, map) {   // (SIZE-BG: two slices - as drawn, then with the map; each one build + its four corners)
  const at = m => { const prev = GEN_SIZE_OVERRIDE; GEN_SIZE_OVERRIDE = m && Object.keys(m).length ? m : null;
    try { const E = genShakedown(buildGen(spec)).envelope; return E && E.worst ? { sm: E.staticMarginAft, label: E.worst.label } : null; }
    finally { GEN_SIZE_OVERRIDE = prev; } };
  const u = at(null); yield { phase: 'balance', step: 1 };
  const z = map && Object.keys(map).length ? at(map) : u;
  if (!u || !z || !isFinite(u.sm) || !isFinite(z.sm)) return { ok: true, why: 'no envelope' };
  return { ok: !(z.sm < 0 && !(u.sm < 0)), smDrawn: +u.sm.toFixed(4), smSized: +z.sm.toFixed(4), at: z.label };
}
function genSizeBalance(spec, map) { const g = genSizeBalanceSteps(spec, map); let r = g.next(); while (!r.done) r = g.next(); return r.value; }
function genSize(spec, opt) { const g = genSizeSteps(spec, opt); let r = g.next(); while (!r.done) r = g.next(); return r.value; }
// THE CACHE: one certificate per build (its spec hash), a few builds deep
const GEN_CERT_CACHE = new Map();
function genCertAttach(def, opt) {
  if (!def || !def.beams || !def.nodes) return null;
  if (def.cert && def.cert.nb === def.beams.length) return def.cert;
  const key = genCertKey(def);
  let C = GEN_CERT_CACHE.get(key);
  if (!C || C.nb !== def.beams.length) {
    C = genCertify(def, opt);
    GEN_CERT_CACHE.set(key, C);
    while (GEN_CERT_CACHE.size > 8) GEN_CERT_CACHE.delete(GEN_CERT_CACHE.keys().next().value);
  }
  def.cert = C;
  return C;
}

// ---- THE BELLY POD'S MOUNTS (G2410, BELLY-POD) -------------------------------------------------------------------
// The pod hangs on four fittings: the two frame rings that straddle its shell's centroid, a pair on each ring's
// lower longerons (60d_gen_pod's `mounts`, where 61_gen_frame bills its mass). A row per fitting: the kilograms it
// carries with the pod FULL (the shell where the frame billed it, the rated load - the floor limit over the floor -
// at the hold's centroid, both split by lever between the rings and in half across), and what that mass puts through
// the fitting in the certificate's cases (FAR 23 as recalled, the certificate's own constants): the positive limit
// (GEN_CERT.limit, inertia downward), the negative (GEN_CERT.neg x limit), the positive ultimate (GEN_CERT.ult), and
// the emergency landing's 9 g forward, ultimate (23.561(b)(3): the freight must not leave the pod through its nose).
// With a certificate (genCertify's { Ft, Fc }), each fitting's node also carries the members meeting there: their
// certified limit envelope, and the pod's limit share of it. THE CERTIFICATE IS OF THE AEROPLANE AS LOADED: a pod
// certified full is one whose `loadKg` was its rated load when genCertify ran (GATE POD computes both).
function genCertPodMounts(def, cert) {
  const P = def && def.parts, R = P && P.pod;
  if (!R || !P.F || !P.ST) return null;
  const [f, a] = R.mounts, ST = P.ST, F = P.F;
  const lever = (x, m) => {
    if (f === a) return [m, 0];
    const w = Math.max(0, Math.min(1, (x - ST[f].x) / Math.max(1e-6, ST[a].x - ST[f].x)));
    return [m * (1 - w), m * w];
  };
  const s = lever(R.xShell, R.shellKg), l = lever(R.xLoad, R.maxKg);
  const g = 9.81, L = genCertLim(def);   // (the category's: GEN_CATEGORY)
  const rows = [];
  for (const [k, ring] of [[0, f], [1, a]]) for (const side of ['BL', 'BR']) {
    const node = F[ring][side];
    const kg = 0.5 * (s[k] + l[k]);
    const row = { ring, side: side === 'BL' ? 'left' : 'right', node, x: ST[ring].x, kg,
                  up: kg * g * L, down: kg * g * L * GEN_CERT.neg, ult: kg * g * genCertUlt(def), fwd9: kg * g * 9 };
    if (cert && cert.Ft && cert.Fc) {
      let env = 0, nb = 0;
      def.beams.forEach((b, bi) => { if (b.a === node || b.b === node) { nb++; env = Math.max(env, cert.Ft[bi] || 0, cert.Fc[bi] || 0); } });
      row.members = nb; row.envelope = env; row.share = env > 0 ? row.up / env : null;
    }
    rows.push(row);
  }
  const tot = rows.reduce((t, r) => t + r.kg, 0);
  return { rows, kg: tot, limit: L, ult: genCertUlt(def), neg: GEN_CERT.neg, fwdG: 9,
           worstUp: Math.max(...rows.map(r => r.up)), worstShare: cert ? Math.max(...rows.map(r => r.share || 0)) : null };
}
