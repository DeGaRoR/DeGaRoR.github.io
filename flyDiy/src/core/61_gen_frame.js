// ============================================================
// GARAGE 2/5 — the FRAME. Resolved spec -> named node/beam lattice.
//
// This file is where the HANDOVER "STRUCTURAL RULES (each one paid for in
// blood)" live. They are enforced by construction here so that no generated
// airframe can omit one; the numbered comments below cite the rule they serve.
// Nothing downstream may relax them.
//
// The lattice is also the surface: 63_gen_skin.js reads the same stations and
// bays this file emits, so structure and skin cannot disagree. `parts` is that
// shared contract.
//
// Node tags match the hand-written fiches exactly (WF/WR/ENG/AXLE/TW/HT/FIN/
// TPB/TPT), because the solver, the skin binding, the shadow proxy and the
// gate harness all key off them.
// ============================================================

function genQuadArea(P, a, b, c, d) {
  const tri = (i, j, k) => {
    const ux = P[j][0]-P[i][0], uy = P[j][1]-P[i][1], uz = P[j][2]-P[i][2];
    const vx = P[k][0]-P[i][0], vy = P[k][1]-P[i][1], vz = P[k][2]-P[i][2];
    return 0.5 * Math.hypot(uy*vz-uz*vy, uz*vx-ux*vz, ux*vy-uy*vx);
  };
  return tri(a, b, c) + tri(a, c, d);
}

// One pass of the lattice. gearX/track are supplied by genFrame on the second
// pass once the CG is known (see the gear section).
// `gauge` (PERF STUDY chantier 1) is the second pass's { fus, wing, tail,
// gear } — the factor every structural row is billed at (see GEN_GAUGE);
// absent on the first pass, which is billed at 1 and MEASURED: the pass
// returns `gauged` (the mass per class that would follow the gauge, and
// its first moments) so genFrame can solve the design gross between the
// two passes without a third.
// WS-092 (the user's Chinook STOL: "generates no thrust"; "diverges on wing test"): A TAIL OLEO WITHOUT A STROKE IS NO
// OLEO. Its design (62c gearOleoDesignTele) sizes the gas on the static stroke inside the full stroke; a strut drawn with
// no travel (stroke 0, the STOL's: its spring drop below the post) gave volumes of 0, a static stiffness 0 / 0 = NaN, the
// bearing member's k NaN and with it the build's substep count NaN - the step ran zero substeps and the aeroplane never
// moved. Such a tail flies as the sprung tail leg (the drawing is unchanged: it reads nothing here). Usable: a stroke of
// at least 2 cm and a static stroke inside it
function genOleoUsable(TO) {
  return !!TO && +TO.S >= 0.02 && +TO.sSt > 0 && +TO.sSt < +TO.S;
}
// WS-076: an oleo drawn too short to stroke (S under 2 cm: the crosshead's stop over the tyre leaves none) flies as a
// RIGID strut on the drawn line - its drop and its cylinder real numbers, the stroke not
function genOleoRigid(TO) {
  return !!TO && !genOleoUsable(TO) && +TO.hd > 0 && isFinite(+TO.hd) && (TO.Lc == null || isFinite(+TO.Lc));
}
function genLattice(S, gearX, track, kScale, gross, gauge) {
  const M = GEN_MATERIALS[S.material];
  const GG = gauge || null;
  // the class -> gauge bucket: the fuselage's own rows; the wing's, and the
  // truss classes that hang off it (cabane, interplane, wires); the tail's;
  // the gear's. The engine bearer (mnt) is steel on every aeroplane at the
  // engine's own weight (G179) and is not gauged.
  const bucketOf = (cls, mnt) => mnt ? null
    : (cls === 'wing' || cls === 'cabane' || cls === 'interplane' || cls === 'wire') ? 'wing'
    : cls === 'tail' ? 'tail' : cls === 'gear' ? 'gear' : 'fus';
  // THE FOOT-LAUNCH D-TUBE (WEIGHT STUDY): a wing row BUILT FOR A WEIGHT (`buildKg`) is gauged in its OWN bucket, 'wingB',
  // against its own reference - not the wing bucket the carry-through and the truss classes billed in another material
  // share (they kept the first-billed row's refGross: the D-tube's 190 kg grew the Archaeopteryx's carbon bracing 7.1 ->
  // 12.3 kg). A card without such a row has no 'wingB' and is gauged exactly as before
  // (the tail in the D-tube - it follows a chosen wing - likewise: 'tailB')
  // (WEIGHT STUDY L4: the SOFT SHELL - a fuselage row built for a weight, GEN_MATERIALS.softShell - likewise: 'fusB')
  // (its wing-class members - a carry-through billed in the fuselage's row - stay in the shared 'wing' bucket: 'wingB' is
  //  a SURFACE row's)
  const bucketB = (bk, mat) => mat && mat.buildKg > 0 && ((bk === 'fus' && mat === M) || ((bk === 'wing' || bk === 'tail') && mat !== M)) ? bk + 'B' : bk;
  const gBag = bk => gauged[bk] || (gauged[bk] = { m: 0, x: 0, y: 0, z: 0 });
  const gauged = { fus: { m: 0, x: 0, y: 0, z: 0 }, wing: { m: 0, x: 0, y: 0, z: 0 },
                   tail: { m: 0, x: 0, y: 0, z: 0 }, gear: { m: 0, x: 0, y: 0, z: 0 } };
  // ...and the reference gross each bucket is gauged against: the BILLING
  // material's own (a carbon wing on a tube fuselage is gauged as carbon)
  const gaugeRef = {};
  // THE PART'S OWN CONSTRUCTION REACHES THE STRUCTURE (G116 mass + price,
  // G117 stiffness + damping — the user: "carbon should cost", then
  // "WYSIWYG is the rule"). `wing.material` / `tail.finMaterial` /
  // `tail.stabMaterial` are additive spec fields (absent = the aeroplane's
  // own), and the section material below follows the ledger's own marker:
  // the wing's members weigh, cost, FLEX and damp as what the wing is built
  // from. See B()'s note for why G116's mass move made the k/c coupling
  // safe to take. A V-TAIL IS ONE SURFACE and takes the stab's material:
  // it IS the horizontal tail, raked; there is no fin to build.
  // G213: the flying surfaces' OWN table — absent means the surface default
  // for this fuselage (fabric over wood on a wood or tube aeroplane), never
  // the fuselage's own row
  const MSEC = {
    wings: genSurfMaterial(S, 'wing', 0),
    tail:  genSurfMaterial(S, 'stab'),
  };
  let MB = M;                                   // what the open section BILLS
  // WEIGHT STUDY L5: a HANGING NACELLE's wing sits on a hub (the mast's head): its carry-through is the hub fitting
  // (GEN_HANG.hubKg, billed in 3d) and its 'bracing' box the wing's own, built at GEN_HANG.boxK of its mass and springs
  const HUBPIN = !!(S.fuse && S.fuse.hang && S.wings && S.wings[0]);
  let TOWH = -1;                                  // (the tow hook's node, built with the gear: refs.towHook)
  const HUBF = typeof GEN_HANG !== 'undefined' && GEN_HANG.boxK > 0 ? GEN_HANG.boxK : 1;
  // WEIGHT STUDY L6: THE ULTRALIGHT MONOWHEEL (gear.ul, on a monowheel only): its members at GEN_RULES.ulGear.linK
  const GUL = S.gear && S.gear.mono && S.gear.ul && GEN_RULES.ulGear && GEN_RULES.ulGear.linK > 0 ? GEN_RULES.ulGear : null;
  const KS = kScale || 1;                       // structure sized for the mass
  // ...but a wing BUILT FOR a weight (the foot-launch D-tube) is no stiffer than at that weight: kScale's own law at buildKg,
  // floored at the row's kFloorK of the aeroplane's own (what the integrator holds: at kScale's bare 0.45 the D-tube on
  // a 1.6 t Caravan took the solver with it once its bracing let go - GATE LIGHTWING; at 0.7 it breaks cleanly)
  const KSB = MW => Math.max(KS * (MW.kFloorK || 0), Math.min(4, Math.max(0.45, CORE_MATH.pow(MW.buildKg / ((M && M.refMass) || 390), 0.85))));
  const ARCH = GEN_SUSPENSION[S.gear.suspension] || GEN_SUSPENSION.bungee;
  const SUS = (S.gear.stiffness == null ? 1 : S.gear.stiffness) * ARCH.k;
  // Damping does NOT scale with stiffness the way stiffness does. Critical
  // damping is 2*sqrt(k*m), so at constant mass c goes as sqrt(k) — scaling it
  // linearly with the suspension knob piles damping onto the axle node until
  // sum(c)*dt/m passes 1 and the explicit integrator blows up. Measured: at
  // stiffness 3 the gear pinned at 100% strain and stayed there, which reads
  // exactly like a structural collapse and is nothing of the kind.
  // The archetype's damping is DESIGNED, not derived — an oleo really does damp
  // far harder than a bungee — so it multiplies directly. Only the player's
  // stiffness knob follows sqrt(k), since that is a change to one spring.
  // THE KNOB SOFTENS THE SPRING, NOT THE BRACING. It used to scale every gear
  // member, so turning the suspension down softened the drag braces and the
  // belly cross-bracing with it and the undercarriage FOLDED: measured, at 0.6x
  // the aeroplane settled on its belly with the axle 0.75 m in the air, fully at
  // rest, 1.4% strain — rule 1's snap-through, and no strain gate can see it.
  // The barrier was already that close: 1 kg more at the nose (G4.7's honest
  // prop mass) moved it from 0.6x standing at 8% strain to 0.6x folded.
  // Real gear behaves the way the split does: a soft spring gives long travel
  // and the drag brace is a tube either way. `vis === 'leg'` (see B, below) is
  // exactly the suspension member, which is why G4.6's visual work is what made
  // this expressible. IDENTICAL AT stiffness 1.0 for every archetype, which is
  // the whole default fleet — the split only opens up as the knob moves.
  const KG = KS * SUS;                       // the spring
  const KGB = KS * ARCH.k;                   // its bracing: archetype, no knob
  const CS = KS;
  const CG = KS * ARCH.c * Math.sqrt(S.gear.stiffness == null ? 1 : S.gear.stiffness);
  const CGB = KS * ARCH.c;
  const R = GEN_RULES;
  // THE ROD ROW (WEIGHT STUDY L2b, fuselage.rodMat / rodWall - latent): the rod's tube in its own material and wall.
  // Absent, RODM is the fuselage's row and RODT GEN_RULES.rodWall - every expression below is the old one. RODX: the row
  // is set; then the rod's own members (the fuselage's aft of the cabin box) are billed and sectioned at the tube's
  // section (rho t over the fuselage row's at the standard wall) until the tube is billed pi d t rho (AERO-BODY)
  const ROD0 = R.rodWall == null ? 1.2e-3 : R.rodWall;
  const RODX = !!(S.fuse && S.fuse.boom === 'rod' && (S.fuse.rodMat || S.fuse.rodWall > 0));
  const RODM = RODX && S.fuse.rodMat && GEN_MATERIALS[S.fuse.rodMat] && GEN_MATERIALS[S.fuse.rodMat].phys ? GEN_MATERIALS[S.fuse.rodMat] : M;
  const RODT = RODX && S.fuse.rodWall > 0 ? S.fuse.rodWall : ROD0;
  const RODMK = RODX && RODM && RODM.phys && M && M.phys ? (RODM.phys.rho * RODT) / (M.phys.rho * ROD0) : 1;
  const D = Math.PI / 180;
  const nodes = [], beams = [];
  const degenerate = [];                            // B10: the members B() refused (zero length)
  // STRUT-OPTIONS (2026-11-10): where the lift struts' optional drag acts - one 4-node blob a side on the struts' own
  // ends (refs.strutDrag), only when the spec asks for a strut option (the bytes every build had otherwise)
  const strutDragRefs = [];
  const clusters = [];                              // G294: rigid node groups (the tube)
  // G327: a fin's cluster — its truss and the station it stands on — with
  // its stiffness declared as a K_tip for the end-of-lattice resolution
  // G1840 (DMG-D3): `ends` = the fin's front and rear root nodes and its apex - the section's chord and span axes
  const finCluster = (tag, finNodes, rootNodes, hV, cRoot, mat, ends) => {
    if (R.finTube === 0 || R.finTube === false) return;
    const ph = mat && mat.phys;
    if (!ph || !(ph.E > 0) || !(hV > 0.2)) return;
    const d = 0.08 * Math.max(0.3, cRoot), Acap = 1e-4;
    const EI = ph.E * 2 * Acap * (0.5 * d) * (0.5 * d);
    const kt = 3 * EI / CORE_MATH.pow(hV, 3);
    const nodesC = finNodes.concat(rootNodes).filter((q, i, a) => q != null && a.indexOf(q) === i);
    const part = finNodes.filter((q, i, a) => q != null && a.indexOf(q) === i && rootNodes.indexOf(q) < 0);
    // G1840 (DMG-D3 CLUSTERS): THE FIN'S ROOT SECTION, for the damage layer's root limits (30_solver, behind
    // params.damage): the same two caps (Acap each, d apart) whose EI sets its omega, on its front and rear root posts
    clusters.push({ cls: 'fin', tag, nodes: nodesC,
                    omega: { k: kt, kRef: 29182, mRef: 61.6, wRef: 300 },
                    dmg: { kind: 'caps', mat: genPhysKey(ph), E: ph.E, Acap, d, part, root: rootNodes.filter(q => q != null),
                           ax: ends ? [ends.front, ends.tip] : null, lat: ends ? [ends.front, ends.rear] : null } });
  };
  // G1842 (DMG-D3, DEFORM §7.1 #8): A TUBE'S MID-SPAN STATION - the bay of a rod / boom tube that holds its middle (the
  // user's "booms crack, often in the middle": a long boom is spliced and carries its bracing's and its control runs'
  // through-bolted brackets along its length; the reports' "just aft of the cabin" is the tube's ROOT here, and the
  // monocoque's rivet line, DMG-D1a). The bay k (ring k to ring k+1) whose midpoint is nearest the tube's mid-length,
  // never the root bay (that is the root's own cut); the splice's joint efficiency is DMG-D1a's riveted joint (0.7,
  // the doc's range, not a certified number). -1: no station (a tube of fewer than three rings)
  const dmgStation = (rings, xTip) => {
    if (rings.length < 3) return -1;
    const xr = rings.map(r => r.reduce((s, q) => s + P[q][0], 0) / r.length), mid = 0.5 * (xr[0] + xTip);
    let k = -1, bd = Infinity;
    for (let j = 1; j + 1 < rings.length; j++) { const dd = Math.abs(0.5 * (xr[j] + xr[j + 1]) - mid); if (dd < bd) { bd = dd; k = j; } }
    return k;
  };
  const P = [];                                     // positions, for area math
  // WS-536: a tail-root frame tie only past GEN_RULES.tailRootFrameMinL (m)
  const tieLong = (a, b) => !(R.tailRootFrameMinL > 0) || Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1], P[a][2] - P[b][2]) >= R.tailRootFrameMinL;
  // G185: WHICH PLANE a node belongs to. Tags stay WF/WR/WB on every plane
  // (a tag suffix would silently drop the second plane from the load test's
  // wing set, the skin binding and the join's span); the plane is a FIELD.
  let curPlane = 0;
  const N = (x, y, z, tag, r = 0) => {
    nodes.push({ p: [x, y, z], m: 0, r, tag, plane: curPlane }); P.push([x, y, z]);
    return nodes.length - 1;
  };
  const NM = (x, y, z, tag, r = 0) =>
    [N(x, y, -Math.abs(z), tag + 'L', r), N(x, y, Math.abs(z), tag + 'R', r)];
  // G2044 (DMG-SETTLE): A NODE OUTSIDE THE DRAWN SURFACE. The boxes' third chords - the wing's lower caps (WB, at
  // GEN_RULES.sparBoxDepth x the chord under the spar caps), the stab's (HB) and the fin's side pair (VX, at tailBoxDepth) -
  // stand at a MODELLING depth (13 % of the chord: a lattice is stiff out of its plane by its depth squared), deeper than
  // the drawn section: the wing's NACA ordinate at the spar (genWingInto lofts it on the spar nodes' chord line), the
  // tail's plate (the cage's stThick / finThick x planeScale, centred on the stab's and the fin's plane). Measured on the
  // flown snapshot (ray-cast): the Jodel's WB 14.5 / 17.7 cm under its drawn wing, HB 9.1 cm under its stab; a wing or a
  // stab that came off rested on them, drawn 10-12 cm over the ground (the user, 2026-10-06: "the pieces hover").
  // `so` (m, only where > 0) is how far the node stands outside its surface: the solver's ground contact meets the
  // surface, not the node (30_solver rC = r - so). Nothing else reads it; flight never touches the ground with these
  const SO = (i, s) => { if (s > 1e-4) nodes[i].so = +s.toFixed(4); return i; };
  const cgT = S.cage || {}, psT = +cgT.planeScale || 1;
  const solidT = v => Math.round(v === undefined || v === null || v === '' ? 1 : +v) !== 0;
  const stHalf = solidT(cgT.stSolid) ? 0.5 * (+cgT.stThick || 0.05) * psT : 0;     // _cage_stab.js finThicken's thick
  const finHalf = solidT(cgT.finSolid) ? 0.5 * (+cgT.finThick || 0.06) * psT : 0;   // _cage_fin.js's
  // ext = the member is OUTSIDE the covering (struts, gear legs). It stays
  // visible when the aeroplane is covered; everything else disappears under
  // the fabric, which is what the Frame/Covered view modes key off.
  //
  // vis = HOW it is drawn, and it never touches the physics. The undercarriage
  // needs this: the truss the solver wants is not the hardware a real
  // aeroplane wears, and the report was "the tailwheel has too many struts"
  // with "keep the physical model" attached to it. So a member can be a wire
  // instead of a 48 mm tube, or be declared INTERNAL and drop out of the
  // covered view while still standing in Frame mode — which is honest, because
  // Frame mode's whole job is to show the structure that was welded.
  //   null    hexagonal tube, as before
  //   'wire'  thin bracing wire or tie rod
  //   'leg'   the suspension leg — drawn as bungee / spring / oleo (63)
  //   'inner' structural, but inside the covering: goes in the frame mesh
  //   mnt     an ENGINE BEARER member: GEN_RULES.mountK on k, its root on c
  //   opt     G185: { tens, pre } — a TENSION-ONLY member (a wire: no spring
  //           and no damper in compression) and its rigging pre-strain
  //           G266: { kx } — a stiffness multiplier on k (c by its root),
  //           the twin boom's tube factor (see the block)
  // THE ROD BOOM'S COMPENSATOR, COMPUTED (TAIL CHANTIER 2 P6, ruling (j)).
  // G199.5 swept `rodBoomK` by hand (1 / 2 / 3 / 4 / 8) and landed it at 1
  // because the number was a guess and the AP's crosswind steering was tuned
  // on the soft boom. The number is not a guess: the solver has no
  // rotational DOF, so a bay's torsion is what its DIAGONALS give it —
  // twist a bay of length L by θ and a face of width s at lever r from the
  // axis moves its aft edge by r·θ, a diagonal of length d = √(L² + s²)
  // stretches by that times s/d and pulls back with k times that, at lever
  // r through the same s/d: K_bay = Σ_faces n_diag · k · (s/d)² · r², and
  // GJ_lattice = K_bay · L (the audit's recipe). The TUBE the rod draws has
  // GJ_tube = G · 2π r³ t (thin wall, G = E/2.6 from the material's phys, t
  // = GEN_RULES.rodWall). Their ratio, on the mid-boom bay, is the factor
  // every boom member's k takes — `GEN_RULES.rodBoomK` set to 'computed';
  // a number there still means that number, 1 the identity.
  //
  // MEASURED on the ultralight fixture (0.75 m bays, 4130 at E 205 GPa,
  // its own drawn 113 mm x 1.2 mm tube): GJ_tube 108 kN·m², GJ_lattice
  // 69 → the factor is 1.56, and the aeroplane's stab roll against the
  // mains goes 3.82° → 1.84° with it, where G199.5's hand sweep needed 4
  // for 1.79°. The lattice comes out STIFFER here than the ~12x-softer the
  // audit estimated by hand, because this sums all four faces' diagonals
  // at their own levers rather than one face — and it is still the same
  // approximation underneath: axial springs standing in for a tube's shear
  // flow. What would end the approximation is the `tube` ELEMENT TYPE (the
  // solver has no rotational DOF at all), in the debt register, owed.
  let rodKv = null;
  // G314: with the rod on the tube element the factor is the cluster's
  const ROD_TUBE = S.fuse.boom === 'rod' && !(R.rodBoomTube === 0 || R.rodBoomTube === false);
  const rodK = () => {
    if (rodKv != null) return rodKv;
    if (ROD_TUBE) return (rodKv = 1);
    const r = R.rodBoomK;
    if (r !== 'computed') return (rodKv = (r == null ? 1 : +r));
    // the tube's radius: the resolved rod record when the join measured one,
    // else the DRAWING's own `rodD` (cage units x planeScale = metres) — a
    // save from before the join wrote `fuse.rod` still knows what it drew
    const rod = S.fuse.rod, ph = RODM && RODM.phys;   // (the rod row's material, else the fuselage's)
    const cg = S.cage || {};
    const rodR = (rod && rod.r > 0) ? rod.r
      : (+cg.rodD > 0 ? 0.5 * (+cg.rodD) * (+cg.planeScale || 1) : 0);
    if (!(rodR > 0) || !ph || !(ph.E > 0)) return (rodKv = 1);
    const t = RODT;   // (the rod row's wall, else GEN_RULES.rodWall)
    const G = ph.E / 2.6;
    const GJt = G * 2 * Math.PI * CORE_MATH.pow(rodR, 3) * t;
    // the mid-boom bay: its section off the station profile, its length
    // off the bay count, its diagonals as the bay loop lays them (one a
    // side, two on the top, two on the bottom)
    const x0 = S.fuse.boxRear, x1 = S.fuse.tailArm;
    const L = Math.max(0.2, (x1 - x0) / Math.max(1, S.fuse.tailBays || 1));
    const stAt = ST.length ? ST[Math.max(0, Math.min(ST.length - 1, Math.round(ST.length * 0.7)))] : null;
    const w = stAt ? stAt.w : (S.fuse.tailW || 0.05), h = stAt ? Math.max(0.05, stAt.yt - stAt.yb) : 0.2;
    const kf = (M.k.fus || 0) * KS;
    const face = (n, s, lev) => { const d = Math.hypot(L, s); return n * kf * (s / d) * (s / d) * lev * lev; };
    const Kbay = 2 * face(1, h, w) + face(2, 2 * w, 0.5 * h) + face(2, 2 * w, 0.5 * h);
    const GJl = Kbay * L;
    rodKv = GJl > 0 ? Math.max(1, Math.min(20, GJt / GJl)) : 1;
    return rodKv;
  };
  // G1810 (DMG-D1a): WHERE A CRASH FINDS THE STRUCTURE - the joints (DEFORM-AND-BREAK §7.2). A crash tears an
  // aeroplane along its fittings, rivet lines, glue lines and the frames round its openings, not through the middle
  // of a spar. B() stamps every member with its `seam` (null, 'fitting', 'rivet', 'bond', 'opening') and every
  // ATTACHMENT member with its break group (`grp`, §4.4: the group breaks whole), from what the generator already
  // knows: the node tags say which PART a node is (the body, a wing half, the stab, the fin, a boom, an engine, a
  // main gear leg, the third wheel, a float). A member joining two parts IS the joint (the lattice has no separate
  // bolt), so it is a `fitting` and belongs to the group of the part that comes off ("the child": the gear off the
  // body, the engine off its mount, the wing off the cabin). Read only by the damage layer (30_solver.js, behind
  // params.damage); zero cost to anything else. dmgGroups (returned) is the group table.
  const dmgGroups = [], dmgGrpKey = {}, dmgSib = [], dmgIso = [];   // dmgIso: G2361, the nose mount's isolators
  const dmgLump = [];               // G2367: a wing nacelle's fans over its bay (parts.dmg.lump: lumped stand-ins, no Euler)
  const dmgRootZ = [];                                   // per plane: the wing roots' |z| (a root node is a root fitting's)
  const dmgCovered = !(S.fuselage && S.fuselage.covering === 'open');
  const dmgGlazed = dmgCovered && !(S.cab && S.cab.glazing === 'none');
  // the part a node belongs to, and the part's rank: the higher rank is the child of a joint (it comes off)
  const dmgLay = S.engLayout === 'free' || S.engLayout === 'pushPull' || S.engLayout === 'tri' || S.engLayout === 'quad' || S.engLayout === 'tandem';
  const dmgPart = i => {
    const t = nodes[i].tag || '', z = P[i][2], sd = z < 0 ? 'L' : 'R';
    if (t === 'WF' || t === 'WR' || t === 'WB' || t === 'WB2') return { p: 'wing' + (nodes[i].plane || 0) + sd, r: 1, base: 'wing' + (nodes[i].plane || 0), wing: true };
    if (t.slice(0, 2) === 'BM') return { p: 'boom' + t[2], r: 2, base: 'boom' };
    if (/^(HF|HR|HB|HT)/.test(t)) return { p: 'stab', r: 3, base: 'stab' };
    if (/^(VF|VR|VX|FIN)/.test(t)) return Math.abs(z) > 0.2 ? { p: 'fin' + sd, r: 3, base: 'fin' } : { p: 'fin', r: 3, base: 'fin' };
    if (/^(ENG|CGE|MNT)/.test(t)) {
      // ENGINE-CONFIGS-2 (G3491): A LAYOUT'S EVERY ENGINE IS ITS OWN PART (its own break group: one mount letting go
      // takes its engine, not its neighbour's) - the nearest of the layout's mounts: the nose 'eng' as ever, a
      // push-pull's pusher 'engAft', the inner wing pair 'engL' / 'engR' as ever, a four's outer pair 'engL2' / 'engR2'
      if (dmgLay) {
        let best = null, bd = Infinity;
        for (const e of S.engAt) {
          const ez = e.mount === 'wing' ? (z < 0 ? -e.z : e.z) : 0, d = Math.hypot(P[i][0] - e.x, z - ez, S.engLayout === 'free' ? P[i][1] - e.y : 0);
          if (d < bd) { bd = d; best = e; }
        }
        const pp = !best || best.mount === 'nose' ? 'eng' : best.mount === 'pusher' ? 'engAft'
          : S.engLayout === 'free' && best.mount !== 'wing' ? 'engU' + best.unit          // (ENGUNITS E2: a pylon's, the fin's)
          : 'eng' + sd + (best.pair > 0 ? best.pair + 1 : '');
        return { p: pp, r: 3.5, base: 'eng' };
      }
      return Math.abs(z) > (S.cab ? S.cab.halfW : 0.5) ? { p: 'eng' + sd, r: 3.5, base: 'eng' } : { p: 'eng', r: 3.5, base: 'eng' };
    }
    if (t.slice(0, 4) === 'AXLE') return { p: 'gear' + sd, r: 4, base: 'gear' };
    if (t === 'TW') return { p: 'tw', r: 4, base: 'tw' };
    if (t === 'FLK' || t === 'FLD') return { p: 'float' + sd, r: 4, base: 'float' };
    // G3463 (BELLY-POD-2): the belly pod is a part of its own - its four nodes; the hangers to the fittings are its
    // joint (group pod:mount, anchor the body: a pod scrapes, then tears off whole at its fittings, never mid-shell)
    if (t === 'POD') return { p: 'pod', r: 4, base: 'pod' };
    return { p: 'body', r: 0, base: 'body' };          // the stations, the post, the nose tank's pair (VSN)
  };
  // which joint of its child part a member is: a wing's ROOT (its wing end on the root rib) or its STRUT (the fan,
  // the strut, the boxed outer's lower chord), the INTERPLANE truss; an engine's MOUNT; a gear's attach; a float's struts
  const dmgJoint = (C, cn, A) => C.wing ? (A.wing ? 'interplane' : (Math.abs(Math.abs(P[cn][2]) - (dmgRootZ[nodes[cn].plane || 0] ?? -1)) < 1e-6 ? 'root' : 'strut'))
    : (C.base === 'eng' || C.base === 'pod') ? 'mount' : C.base === 'float' ? 'strut' : (C.base === 'gear' || C.base === 'tw') ? 'gear' : 'attach';
  const dmgGroup = (key, part, joint, anchor) => {
    if (dmgGrpKey[key] != null) return dmgGrpKey[key];
    dmgGroups.push({ id: dmgGroups.length, key, part, joint, anchor, t0: [], t1: [] });
    return (dmgGrpKey[key] = dmgGroups.length - 1);
  };
  // the seam of a member inside one part: rivet lines and bond lines (§7.2), the frames round the openings
  const dmgRing = i => { const m = /^S(\d+)([BT])([LR])$/.exec(nodes[i].tag || ''); return m ? { i: +m[1], tb: m[2], sd: m[3] } : null; };
  const dmgSeamIn = (a, b, cls, mnt, opt, mat, pa) => {
    if (cls === 'fus' && !mnt && pa.p === 'body') {
      const ra = dmgRing(a), rb = dmgRing(b);
      if (!ra || !rb) return null;
      const lo = Math.min(ra.i, rb.i), hi = Math.max(ra.i, rb.i);
      // OPENINGS (a covered cabin with its glazing): the windscreen's frame (ring 0 to ring 1, the top: the posts'
      // tops and the header) and the cabin's sides (ring 1 to the cabin's rear: the door and the side windows, the
      // posts at both ends). Kt 1.5-2 on Fu (the 172's forward doorpost cracking, NTSB "broken at the windscreen
      // frame and cabin door posts")
      if (dmgGlazed) {
        const xA = ST[lo] ? ST[lo].x : 0, xB = ST[hi] ? ST[hi].x : 0, cab1 = S.cab ? S.cab.noseGap : 0;
        const cab2 = S.cab ? S.cab.noseGap + S.cab.len : 0;
        if (lo === 0 && hi === 1 && ra.tb === 'T' && rb.tb === 'T') return 'opening';            // the windscreen
        if (hi === lo + 1 && xA >= cab1 - 1e-6 && xB <= cab2 + 1e-6 && ra.sd === rb.sd && ra.tb !== rb.tb) return 'opening';   // a side bay's diagonal
        if (lo === hi && ra.sd === rb.sd && ra.tb !== rb.tb && (Math.abs(xA - cab1) < 1e-6 || Math.abs(xA - cab2) < 1e-6)) return 'opening';   // a doorpost
      }
      // THE CABIN-TO-TAILCONE JOINT (NASA's 172 test 3 "snapped the fuselage in half"; NTSB "tailcone separated just
      // aft of the baggage compartment ... along the rivet lines"): the frame at the box's rear and the bay behind it
      // (its longerons are the splices) - riveted on an alloy monocoque, bonded on a composite or a ply one; a welded
      // or bolted truss (4130, 6061 tube) has neither
      const iJ = ST.findIndex(s => Math.abs(s.x - boxRearJ) < 1e-6);
      if (iJ > 0 && lo === iJ && (hi === iJ || hi === iJ + 1)) return (mat === 'alloy') ? 'rivet' : (genComposite(mat) || mat === 'wood') ? 'bond' : null;
      // G2047 (DMG-COMPOSITE): A MOULDED SHELL IS TWO HALVES BONDED AT THE CENTRELINE (the mould's parting line, GEN_BUILD_GRAMMAR
      // partingAtWaist's other half: a glass glider's or a Glasair / Long-EZ kit's fuselage, left and right shells joined
      // with a glass tape at the crown and the keel, AS RECALLED): a member of one ring from the left side to the right
      // crosses that glue line
      if (genComposite(mat) && lo === hi && ra.sd !== rb.sd) return 'bond';
      // ...and the monocoque's frame-to-skin lines aft of the joint: the tailcone's skin panels (the bay diagonals)
      if (mat === 'alloy' && iJ > 0 && lo > iJ && hi === lo + 1 && !(ra.tb === rb.tb && ra.sd === rb.sd)) return 'rivet';
      return null;
    }
    // GLUE LINES: a wood or composite surface's ribs (the members of one station: the rib gussets, the root rib) and
    // its box webs (the ply or the laminate bonded to the spar caps - opt.web)
    if ((mat === 'wood' || genComposite(mat)) && (cls === 'wing' || cls === 'tail')) {
      if (opt && opt.web) return 'bond';
      const k = pa.base === 'fin' ? 1 : 2;
      if (Math.abs(P[a][k] - P[b][k]) < 1e-6) return 'bond';
    }
    return null;
  };
  const boxRearJ = S.fuse ? S.fuse.boxRear : -1;
  // G3505: the gauge's knee for strength (GEN_RULES.gaugeHoldK x the airframe material's design gross); Infinity = off
  // (WEIGHT STUDY L4: an airframe BUILT FOR a weight - the soft shell - has no knee: its sections never grow past it)
  const kneeW = R.gaugeHoldK > 0 && !(M && M.buildKg > 0) ? R.gaugeHoldK * (((GEN_MATERIALS[S.material] || {}).refGross) || 550) : Infinity;
  // WS-237 (the user, 6 Dec: "Ensure that the number of leaves are working in physics too for the Tailwheel"): THE LEAF
  // PACK - the tail spring's leaves (gear.twLeaves, the garage's s2_twLeaves; absent or 1: one leaf, as every build flew).
  // A pack of n leaves is n springs in parallel (each bends round the same seat, the shorter ones riding under the main
  // leaf): k x n, so the static deflection and the travel under a load go as 1/n. The rubbing between the leaves is a
  // pack's own damping (a single leaf has next to none): c x n, the damping ratio up by sqrt(n). Set over the tail's
  // branches below (not a tricycle's nose leg, not the PC-6's telescopic oleo), on the spring members only (vis 'leg')
  let LEAF = 1;
  // GLIDERS (WS-524): THE ROOT SPAR CAPS (GEN_RULES.sparCap) - the first plane's wing members' section and mass: the
  // SPANWISE share x out to eta R.flat, then 1 + (x - 1)(1 - eta')^2 to the tip; the ROOT BOX share (its chordwise bonds
  // and webs, eta < R.boxEta) 1 + R.boxK (x - 1); 1 (no key) = none
  const W0 = (Array.isArray(S.wings) && S.wings[0]) || S.wing || null;
  const SPARCAP = W0 && +W0.sparCap > 1 ? +W0.sparCap : 1, SEMI = W0 && W0.span > 0 ? W0.span / 2 : (S.wing && S.wing.span > 0 ? S.wing.span / 2 : 1);
  const B = (a, b, cls, ext, vis, mnt, opt) => {
    const L = Math.hypot(P[b][0]-P[a][0], P[b][1]-P[a][1], P[b][2]-P[a][2]);
    const SCK = SPARCAP > 1 && cls === 'wing' && !(nodes[a].plane > 0) ? (() => {
      const RS = R.sparCap, eta = Math.min(1, Math.abs(0.5 * (P[a][2] + P[b][2])) / SEMI);
      if (Math.abs(P[b][2] - P[a][2]) >= RS.spanwise * L) return 1 + (SPARCAP - 1) * (eta <= RS.flat ? 1 : (1 - (eta - RS.flat) / (1 - RS.flat)) ** 2);
      return eta < RS.boxEta ? 1 + RS.boxK * (SPARCAP - 1) : 1;   // (the root box: its chordwise bonds and webs)
    })() : 1;
    // A MEMBER BETWEEN TWO POINTS THAT ARE ONE POINT IS REFUSED (REVIEW
    // 2026-10-04 B10): its strain is (L - 0) / 0 = Infinity on every
    // shakedown and the load rig's force on it is NaN, which the rig then
    // skipped without a word. Not built, and COUNTED on parts.degenerate,
    // so GATE GENPAIRS sees a call site that asked for one; a node that
    // coincides with another is the call site's to alias.
    if (!(L >= 1e-6) || a === b) { degenerate.push([a, b, cls]); return; }
    // WS-524 THE SIZING (USER 23 Dec): a member the certificate asks more of than its section gives is grown by its
    // factor r - its section, its k and its billed mass all x r (a heavier tube, as the stab's tie row). GEN_SIZE_MAP
    // (66_gen_cert: the card's spec.sizing, set by buildGen around genFrame) is keyed by the member's two node indices;
    // null (a card without sizing, or one edited since) = every member as before, to the bit
    if (typeof GEN_SIZE_MAP !== 'undefined' && GEN_SIZE_MAP) {
      const rS = GEN_SIZE_MAP[a < b ? a + ',' + b : b + ',' + a];
      if (rS > 1) opt = Object.assign({}, opt, { kMul: ((opt && opt.kMul) || 1) * rS, aMul: ((opt && opt.aMul > 1) ? opt.aMul : 1) * rS,
                                                 massK: ((opt && opt.massK > 0) ? opt.massK : 1) * rS });
    }
    const isG = cls === 'gear';
    const ulG = isG && GUL ? GUL.linK : 1;            // (L6: the ultralight monowheel's members, GEN_RULES.ulGear)
    // GEN_RULES.wingK: the wing class is x19 softer than the cap its own mass
    // already buys. See the constant for the measurements and the substep
    // trade. Damping is NOT scaled with it — a stiffer structure at the same c
    // is a more lightly damped one, which is what a real one does, and c is not
    // what binds the timestep here.
    // ...and the TAIL class (P4) is the surface material's WING row — a
    // stab is a small wing, built of what the stab is built of — at its own
    // gain (GEN_RULES.tailK), so the rows below read `cls` through `row()`
    const kGain = cls === 'wing' ? (R.wingK ?? 1) : cls === 'tail' ? (R.tailK ?? R.wingK ?? 1) : 1;
    const tSec0 = R.tailSection == null ? 0.5 : R.tailSection;
    // ...a stressed-skin row names its own share (GEN_SURF_MATERIALS alloy/
    // carbon `tail.section`, G457): its cover already carries the ribs. The
    // share is the MASS's; the stiffness and damping follow it by
    // GEN_RULES.tailSectionK (G461): 1 = k stays the fleet's 0.20 share (the
    // alloy stock then binds its integrator on 0.26 kg stab tips against a
    // 9e5 k — 145 substeps where the tube stock reads 76); 0 = k follows
    // the mass share in full. The alloy tail at half keeps 2.3x the fabric
    // tail's k — a stressed-skin stab is the stiffer one either way.
    const tSecM = (cls === 'tail' && MB.tail && MB.tail.section != null) ? MB.tail.section : tSec0;
    const kFollow = R.tailSectionK == null ? 1 : R.tailSectionK;
    const tSec = tSec0 * CORE_MATH.pow(tSecM / tSec0, 1 - kFollow);
    const row = (tbl, c, sh = tSec) => (tbl[c] != null ? tbl[c] : (c === 'tail' ? sh * tbl.wing : undefined));
    // a gear member is either the SPRING (vis 'leg') or its bracing
    let kG = vis === 'leg' ? KG : KGB, cG = vis === 'leg' ? CG : CGB;
    // A SHORT SPRING IS A STIFF SPRING (2026-09-04, the user: "quite a few of
    // my builds break their tailwheel simply on spawning, it just flips").
    // k was a constant per build, so a 6 cm third-wheel leg deflected the
    // same 4 cm under the tail's weight that the 23 cm default does — 60 % of
    // its own length — and the node passed through the plane of its anchors
    // and latched there (measured: leg strain 0.37, the leg's direction
    // 70 deg off its rest). The join hands the frame that leg from the DRAWN
    // spring's hub, so a player's short spring is exactly how it happens.
    // A real spring of one section is stiffer in proportion to being shorter:
    // k scales by twLeg/L, floored at 1 so nothing at or above the default
    // length moves; c by its root, so the damping ratio is what it was. Only
    // gear springs — the mains' legs are long members and stay at the floor.
    if (isG && vis === 'leg' && L > 1e-6) {
      const short = Math.min(4, Math.max(1, R.twLeg / L));
      kG *= short; cG *= Math.sqrt(short);
    }
    if (isG && vis === 'leg' && LEAF !== 1) { kG *= LEAF; cG *= LEAF; }   // WS-237: the leaf pack (LEAF above)
    // MB THROUGHOUT (G117, the user: "WYSIWYG is the rule"): a member is
    // stiff, damped, heavy and priced as WHAT THE SECTION IS BUILT FROM —
    // G116 coupled the mass and the money and deliberately left k/c on the
    // aeroplane's own calibration; G117 finished it, and G116's own mass
    // move is what made that safe: with lin AND k from the same material,
    // a carbon wing's stiffness-to-mass ratio in a MIXED build equals the
    // all-carbon aeroplane's wing — a corner the FLEX matrix already flies.
    // The aeroplane-level scalings (KS from the global refMass, wingK, the
    // gear archetype) stay exactly where they were.
    // THE ENGINE BEARER IS 4130 TUBE ON EVERY AEROPLANE (G179): a wooden or
    // a carbon airframe still hangs its engine on a welded steel-tube mount,
    // so a `mnt` member is stiff, damped and heavy as the tubeFabric row says
    // — WYSIWYG (G117), and the member IS steel — and takes GEN_RULES.mountK
    // on k, its root on c (see the constant). Measured and rejected: x10 on
    // the SECTION'S own fus row put a carbon cantilever's load test into a
    // slow divergence (0.66 -> 14.7 % at 1 g), the rig's per-frame trestle
    // clamp resonating with a fuselage row that is already stiff. Steel
    // x10 is x1.5 over carbon's own row and the rig is quiet.
    // G185: the truss classes are steel on every airframe too
    const steel = mnt || cls === 'cabane' || cls === 'interplane' || cls === 'wire';
    // WEIGHT STUDY L4: A ROLE THAT STAYS HARD (`opt.hard`: the hanging nacelle's keel tubes and the motor's mount on the
    // mast) on a row that names one (GEN_MATERIALS.softShell.hard: the tent's poles are the pod, its frame is tube).
    // A row without `hard` - every row before the soft shell - builds the member of itself, as before
    const HARD = !steel && opt && opt.hard && MB && MB.hard ? GEN_MATERIALS[MB.hard] : null;
    const MM = steel ? (GEN_MATERIALS.tubeFabric || MB) : (HARD || MB);
    const mK = mnt ? (R.mountK == null ? 1 : R.mountK) : 1;
    // G199.5: a ROD boom's bays are a tube, not a lattice — GEN_RULES.rodBoomK
    // on every fuselage-class member aft of the cabin box (the post, the
    // stab's and fin's truss included: they stand on the tube). Damping by
    // the root, as the bearer's mountK does. Weightless: k only. The rule
    // sits at 1 today (see it for the measured trade against the AP's
    // crosswind roll), so this changes nothing until it is turned.
    const bK = ((S.fuse.boom === 'rod' && cls === 'fus' && !mnt &&
                 P[a][0] >= S.fuse.boxRear - 1e-6 && P[b][0] >= S.fuse.boxRear - 1e-6)
      ? rodK() : 1) * ((opt && opt.kx > 0) ? opt.kx : 1);
    // G396.2: `opt.kMul` — a member of a class at a multiple of its k (the
    // float truss: gear-class tube that is NOT a spring), c by its root
    const kMul = (opt && opt.kMul) || 1;
    // G2678: `opt.cMul` - its damper at a multiple of the class's (the belly pod's hangers: stiff on 2.5 kg nodes, damped so
    // the step the network asks is the one it asked without them). Absent = 1: every other member's c is its bytes
    const cMul = (opt && opt.cMul != null) ? opt.cMul : 1;
    // G445.7/8: THE AFT FUSELAGE'S GAUGE, computed once here for the mass
    // block below. THE STIFFNESS STAYS (G351: "the clusters hold the aft
    // structure") — tried the other way on 2026-09-20: k scaled with the
    // perimeter factor cleared GATE FLEX's substep budget and put the stock
    // aeroplane's elevator at 51 deg/s in gusts (GATE GEN's cruise-quiet
    // bound is 3): the body attitude is read off the nose frame and the
    // tail-mid nodes (genRestFrame), and a soft tail cone makes the pitch
    // reading wobble for the pilot to chase. The mass floors
    // (fusAftPerimMin / fusAftCoverMin) are what keep the post's nodes
    // heavy enough for the substep budgets instead.
    // ...and the PERIMETER factor starts a bay behind the box (fusAftStart):
    // the first ring aft of the cabin carries the wing's rear spar on the
    // stock aeroplane (WR -> S3, k 5.7e6), and lightening it to 1.5 kg put the
    // wing-pair fixture at 84 substeps against GATE MOUNT's 80 — a wing
    // attach frame is a heavy frame on any aeroplane. G351's flat 0.6 still
    // applies from boxRear as it always did.
    const aftX0 = S.fuse ? S.fuse.boxRear + (R.fusAftStart == null ? 0.5 : R.fusAftStart) : 0;
    // ...and never the WING'S ATTACH FRAMES: the rings the spars land on are
    // the heaviest frames of the fuselage wherever they fall (the stock's
    // rear spar lands on S3, 0.9 m behind the box). A member with an end
    // within fusAftSparReach of a spar station keeps the flat gauge.
    const nearSpar = x => sparX.some(sx => Math.abs(x - sx) < (R.fusAftSparReach == null ? 0.75 : R.fusAftSparReach));
    const aftG = (cls === 'fus' && !mnt && R.fusAftGauge > 0 && S.fuse &&
                  P[a][0] >= S.fuse.boxRear - 1e-6 && P[b][0] >= S.fuse.boxRear - 1e-6)
      ? R.fusAftGauge * ((P[a][0] >= aftX0 && P[b][0] >= aftX0 && !nearSpar(P[a][0]) && !nearSpar(P[b][0]))
                          ? perimK(0.5 * (P[a][0] + P[b][0])) : 1) : 1;
    // (the rod row: a member of the rod's own - the fuselage aft of the cabin box on a rod boom)
    const rodMem = RODX && cls === 'fus' && !mnt && S.fuse.boxRear != null && P[a][0] >= S.fuse.boxRear - 1e-6 && P[b][0] >= S.fuse.boxRear - 1e-6;
    // G2362 (DMG-MOUNTRIG): `opt.ghost` - a member that is BILLED and not built: its mass (and its gauge's record) as the
    // member would weigh, nothing in the lattice. The nose leg's wires, moved off the flange onto the mount's lower cups,
    // weigh what they did (so the aeroplane does not move); the new pair is built weightless
    const ghost = !!(opt && opt.ghost);
    if (!ghost) {
    const hubK = HUBPIN && SEC === 'bracing' && !isG ? HUBF : 1;   // (L5: the hub's box, below)
    // (WEIGHT STUDY L4: a rod of its OWN row springs and damps as that row - its mass and section already did; on a soft
    //  shell the rod's rings and the truss the stab stands on took the poles' springs, x0.09, and the Archaeopteryx's
    //  stab-root fitting kinked in a glide - Pilot's UNIFY ARCH. Only where a rod row is named: RODX)
    const MKC = rodMem && RODM && RODM.k ? RODM : MM;
    const bm = { a, b, k: hubK * row(MKC.k, cls) * (isG ? kG : ((cls === 'wing' || cls === 'tail' || MKC === M) && MKC.buildKg > 0 ? Math.min(KS, KSB(MKC)) : KS)) * kGain * mK * bK * kMul,
                 c: Math.sqrt(hubK) * row(MKC.c, cls) * (isG ? cG : CS) * Math.sqrt(mK) * Math.sqrt(bK) * Math.sqrt(kMul) * cMul,
                 gear: isG, cls, ext: vis === 'inner' ? false : (!!ext || isG),
                 vis: vis || null, L };
    if (opt && opt.tens) bm.tens = true;
    // STRUT-OPTIONS (2026-11-10): what a lift-strut member IS, only where the wing's strut rows asked for it
    // (bracing.section / bracing.jury): 'lift' a whole lift strut, 'half' one of its two halves at a jury strut's
    // clamp, 'jury' the jury strut, 'tie' the hidden fore-and-aft tie between the pair's clamps; `round` the tube
    // section. Absent on every member of every build without the rows (the bytes they were).
    if (opt && opt.strut) bm.strut = opt.strut;
    if (opt && opt.round) bm.round = true;
    if (opt && opt.pre) bm.pre = opt.pre;
    // G1803 (DMG-D0): THE LEDGER SECTION open as the member is built (sec(): 'fuselage', 'wings', 'bracing', 'tail', 'gear',
    // 'engines', ...) - the one its mass and money are billed to below, so the repair bill (DEFORM §10) sums a beam's
    // plastic work (DMG.wB) into the section that paid for it. Stamped here, no cost at run time
    bm.sec = SEC;
    // G1470 (TREE-CRASH): THE MEMBER'S SECTION, for the damage model (30_solver.js): the area its mass is
    // billed at (lin / rho at its gauge, the aft taper and the box webs in - the same A the load test
    // judges a class by, per member) and the material it is made of (the GEN_MATERIALS key whose `phys`
    // it reads; GEN_CRASH carries that material's ultimate and its elongation). Read by nothing else.
    {
      const bk = bucketB(bucketOf(cls, mnt), MM), g1 = bk && GG ? GG[bk] : 1;
      // (WS-524: the SECTION reads the box webs' webK only - a composite skin's chordwise stand-ins keep their section; their
      //  credit is in the mass below. W4 deform-w4-skinshear: applied here too it shrank 227-305 members' A on the D-tube,
      //  the Mosquito and a player card, the Archaeopteryx's wing 6.17 -> 5.70 g)
      const webK = (opt && opt.web && MM.coverGauged) ? (R.boxWebK == null ? 1 : R.boxWebK) : 1;
      const lin = row(MM.lin, cls, tSecM);
      // ...but never under its CLASS's section (lin / rho of the row, ungauged: exactly what the load test judges a
      // class by, 65_gen_loadtest yieldPct): a member billed lighter than its class - a box web billed as skin, the
      // aft taper, the gauge under 1 - has the rest of its strength in the skin, which the lattice bills under
      // `cover`, not `lin`. Measured: on the metal Cessna its own billed area put a wing member at 133 % of yield
      // at the 3.8 g limit (a 172's wing holds it), the class's at 52 % - the load test's own figure.
      bm.A = lin > 0 && MM.phys ? Math.max(lin * aftG * webK * g1, MM.noFloor ? 0 : lin) / MM.phys.rho : 0;   // (noFloor: the foot-launch D-tube - its section is what was paid for)
      // G3505 (DC3-BUILD, 2026-10-23): AN AIRLINER'S MEMBERS HOLD ITS STRESS. The gauge above is Raymer's mass rule,
      // sub-linear in the gross (fus 0.30, wing 0.49, tail 0.41, gear 0.75, capped at 3) - right for what the structure
      // WEIGHS, and on the fleet the members' strength is calibrated with it. But one lattice member stands for what an
      // airliner carries in many (stringers, skin, frames), and its loads grow with the gross: at 9 t the DC-3's aft
      // longerons were the 172's 180 mm2 (the class floor) and its tail cone broke settling on its wheels (DC3-BUILD).
      // Above GEN_RULES.gaugeHoldK x the AIRFRAME's design gross (its material row's refGross: the knee is the
      // aeroplane's, not a part's - a tube strut on an alloy floatplane is not past a 550 kg row's knee), a gauged
      // member's SECTION (strength only: the damage model's A) grows in proportion to the design gross over that knee,
      // so its stress holds; the mass, the bill and k stay the gauge's. At or below the knee (every saved build: the
      // heaviest, the Cessna on floats, is 0.50 of its 2 222 kg) nothing is multiplied.
      if (bk && GG && GG.W0 > kneeW) bm.A *= GG.W0 / kneeW;
      if (ulG !== 1) bm.A *= ulG;
      bm.mat = genPhysKey(MM.phys);
      // the rod row: the rod's own member in the rod's material, its section the wall's share of the standard's
      if (rodMem && RODM && RODM.phys) { bm.A *= RODT / ROD0; bm.mat = genPhysKey(RODM.phys); }
      // G2361 (DMG-MOUNTRIG): a member whose section is its own and not its class row's (the nose mount's bearer, its
      // isolators, the engine's case: GEN_RULES.mountTubeA / mountIsoA / mountCaseA) - weightless ones, so only the
      // damage layer reads it; `iso` an isolator (no Euler: a rubber cup bottoms, it does not buckle)
      // (an isolator is listed in parts.dmg.iso, not flagged on the member: a field on 8 members of ~450 gives the solver's
      // hottest loop two shapes of beam - measured, the Cub's step with the damage layer on 2.5 -> 5 ms a frame)
      if (opt && opt.A > 0) bm.A = opt.A;
      // G3501: a heavy wing engine's bearer (GEN_RULES.mountHeavyKg): its section times opt.aMul
      if (opt && opt.aMul > 1) bm.A *= opt.aMul;
      if (SCK !== 1) bm.A *= SCK;   // (GLIDERS: the root spar caps)
      if (opt && opt.iso) dmgIso.push(beams.length);
      if (opt && opt.lump) dmgLump.push(beams.length);
    }
    // G1810 / G1815 (DMG-D1a): the seam and the break group (see dmgPart above). Every member carries both fields (one
    // shape for the solver's beam loop); a member that is no joint reads null / -1
    {
      const pa = dmgPart(a), pb = dmgPart(b);
      bm.seam = null; bm.grp = -1;
      if (pa.p !== pb.p) {
        if (pa.base === pb.base && pa.r === pb.r && pa.base !== 'stab') dmgSib.push([beams.length, pa.p, pb.p]);   // a pair's own link (G1815)
        else {
          const ch = pa.r > pb.r || (pa.r === pb.r && (pa.p > pb.p)) ? [pa, a, pb] : [pb, b, pa];
          const joint = dmgJoint(ch[0], ch[1], ch[2]);
          bm.seam = 'fitting';
          bm.grp = dmgGroup(ch[0].p + ':' + joint, ch[0].p, joint, ch[2].p);
          dmgGroups[bm.grp].t0.push(beams.length);
        }
      } else bm.seam = dmgSeamIn(a, b, cls, mnt, opt, bm.mat, pa);
    }
    beams.push(bm);
    }
    // structural mass: linear density x length, half to each end (this is the
    // whole structural mass model — there is no separate mass budget to keep
    // in sync with the geometry)
    // ...except a member that only LOCATES a mass (opt.noMass — the engine's
    // CG node, 2026-09-05): the bearer that carries the engine already weighs
    // what it weighs on the mount nodes; six more steel tubes to hold a point
    // where the engine's mass sits would bill 1.7 kg of tube that is not
    // there (measured on the stock build). Stiff and damped like the rest,
    // weightless and unpriced.
    if (!(opt && opt.noMass)) {
      // G351: the rear fuselage's gauge (GEN_RULES.fusAftGauge) on a
      // fuselage member aft of the cabin box
      // G445.7 (the MASS chantier): ...AND IT FOLLOWS THE SECTION. A flat
      // 0.6 aft of the box left 35 kg on the Jodel's tail cone (S3 to the
      // post) where a plywood or tube cone weighs 11-15, and 31 on the Cub's:
      // the lattice's members are as long per bay at the post as at the
      // cabin, while a real cone's skin and frames shrink with its
      // perimeter. The member's gauge is the local section's perimeter over
      // the cabin box's (the joined profile where the build has one, the
      // box-to-post taper where it has not), floored at fusAftPerimMin.
      // Measured: the empty CG was 37 % of chord on the Cub AND the Jodel
      // where the books say 24 and 26; the same 13 % on two constructions.
      // (aftG: computed above with the member's k — one factor, mass and stiffness)
      // THE GAUGE (PERF STUDY chantier 1): the row at its size for this
      // aeroplane's design gross. Pass 1 bills at 1 and records what would
      // follow the gauge; pass 2 bills at the solved factor.
      const bk = bucketB(bucketOf(cls, mnt), MM);
      const g1 = bk && GG ? GG[bk] : 1;
      const webK = (opt && (opt.web || (opt.chord && MM.skinShear)) && MM.coverGauged) ? (R.boxWebK == null ? 1 : R.boxWebK) : 1;   // (WS-524: a composite skin's chordwise stand-ins too)
      // BIPLANE-SIZING (2026-11-09): a member's own MASS factor (opt.massK: a braced spar's relief, a truss plane's box
      // stand-in) - the mass and the bill only; its stiffness, damping and section are the member's as before
      const mKm = (opt && opt.massK > 0) ? opt.massK : 1;
      const h0 = 0.5 * L * row(MM.lin, cls, tSecM) * aftG * webK * mKm * (rodMem ? RODMK : 1) * (HUBPIN && SEC === 'bracing' && !isG ? HUBF : 1) * ulG, h = h0 * g1 * SCK;   // (SCK: the root spar caps' laminate, billed on top of the gauge - never in its record, which would gauge it back out)   // (the rod row's rho t)
      if (bk && !GG) { const G = gBag(bk); G.m += 2 * h0;
        G.x += h0 * (P[a][0] + P[b][0]); G.y += h0 * (P[a][1] + P[b][1]); G.z += h0 * (P[a][2] + P[b][2]);
        if (!gaugeRef[bk]) gaugeRef[bk] = MM.refGross || 550; }
      nodes[a].m += h; nodes[b].m += h;
      bill(2 * h, 2 * h * MM.price);          // ...and priced as it (G179)
    }
  };
  // G445.7: the aft fuselage's perimeter, relative to the cabin box's, at a
  // station — an ellipse through the section's half-width and height (the
  // joined `fuse.profile` rows: w, yb, yt over t from the box's rear to the
  // tail post; a bake without one tapers the box linearly to the post's
  // tailW / tailBot / tailTop). A fuselage-class member aft of the box bills
  // its length at fusAftGauge x this, floored at GEN_RULES.fusAftPerimMin.
  // the wing's spar stations (every plane), for the attach-frame exemption above
  const sparX = (() => {
    const out = [];
    const ws = Array.isArray(S.wings) && S.wings.length ? S.wings : (S.wing ? [S.wing] : []);
    for (const w of ws) {
      if (!w || typeof w.xLE !== 'number') continue;
      const c = w.chord || 1;
      out.push(w.xLE + (R.sparFront != null ? R.sparFront : 0.15) * c, w.xLE + (R.sparRear != null ? R.sparRear : 0.65) * c);
    }
    return out;
  })();
  // THE FLOORS ARE THE INTEGRATOR'S, BY MATERIAL (G457): a tube post's
  // nodes against the tube row's k set them (GEN_RULES.fusAftPerimMin /
  // fusAftCoverMin); a stressed-skin cone's k is not the tube's and its
  // substeps do not move between 0.7 and 0.3 (stock alloy 105, carbon 141
  // either way), so GEN_RULES.fusAftFloors names lower floors for those
  // rows — the 172's cone 43 -> 36 kg, 3 % of chord on its empty CG.
  const aftFloor = which => {
    const byMat = R.fusAftFloors && R.fusAftFloors[S.material];
    if (byMat && byMat[which] != null) return byMat[which];
    return which === 0 ? (R.fusAftPerimMin == null ? 0.3 : R.fusAftPerimMin)
                       : (R.fusAftCoverMin == null ? 0.5 : R.fusAftCoverMin);
  };
  const perimK = (() => {
    const fu = S.fuse || {}, cb = S.cab || {};
    const hw0 = Math.max(0.05, cb.halfW || 0.5), h0 = Math.max(0.1, cb.h || 1.0);
    const p0 = Math.PI * (hw0 + 0.5 * h0);
    const x0 = fu.boxRear || 0, x1 = Math.max(x0 + 0.1, fu.tailArm || (x0 + 3));
    const prof = Array.isArray(fu.profile) && fu.profile.length >= 2 ? fu.profile : null;
    const floor = aftFloor(0);
    return x => {
      const t = Math.max(0, Math.min(1, (x - x0) / (x1 - x0)));
      let hw, h;
      if (prof) {
        let i = 1; while (i < prof.length - 1 && prof[i].t < t) i++;
        const A = prof[i - 1], B = prof[i], u = Math.max(0, Math.min(1, (t - A.t) / Math.max(1e-6, B.t - A.t)));
        hw = A.w + (B.w - A.w) * u; h = (A.yt - A.yb) + ((B.yt - B.yb) - (A.yt - A.yb)) * u;
      } else {
        const hw1 = fu.tailW != null ? fu.tailW : 0.05, h1 = (fu.tailTop != null && fu.tailBot != null) ? (fu.tailTop - fu.tailBot) : 0.4;
        hw = hw0 + (hw1 - hw0) * t; h = h0 + (h1 - h0) * t;
      }
      const p = Math.PI * (Math.max(0, hw) + 0.5 * Math.max(0, h));
      return Math.max(floor, Math.min(1, p / p0));
    };
  })();
  // ---- the LEDGER (G3). Mass and money, attributed to the section being built
  // rather than reconstructed afterwards. `SEC` is a moving marker because this
  // file is already written component by component; tagging every call site
  // would be noise. Structure is priced by its own mass; things that are BOUGHT
  // rather than built (engine, wheels, instruments, paint) call spend().
  const ledger = {};
  // the outfit row's own items as billed (PHYSICS-PAGES, the mass page: "what is in Fittings?"); a record, no mass of its own
  let outfitKg = null;
  // ...and the gear row's kilos by node as billed (PHYSICS-PAGES: main gear / tail or nose wheel / floats on the page)
  let gearDm = null;
  let SEC = 'fuselage';
  // WHAT IS THE AEROPLANE AND WHAT IS THE LOAD. `pt()` bills crew, fuel and
  // freight into the same node masses the structure uses — it has to, the
  // solver flies the sum — so the ONLY place the two can be told apart is here,
  // by which section was open when the mass was billed. Naming the PAYLOAD
  // sections rather than the empty ones is deliberate: a component added later
  // and never classified then lands in the empty weight, where it is visible,
  // instead of vanishing into a payload figure nobody reads.
  // The flag rides on the ENTRY rather than in a list the rollup keeps, for the
  // same reason `cover` lives in the skin payload (63_gen_skin.js): the thing
  // that billed the mass knows what it was, and a list maintained anywhere else
  // goes stale the first time a section is added.
  const PAYLOAD_SECS = { cabin: 1, fuel: 1, cargo: 1, podLoad: 1, water: 1 };   // water: the water tanks' contents (GEN_RULES.water)   // podLoad: the freight in the belly pod (G2410)
  const bill = (mass, cost) => {
    const e = ledger[SEC] ||
      (ledger[SEC] = { mass: 0, cost: 0, payload: !!PAYLOAD_SECS[SEC] });
    e.mass += mass || 0; e.cost += cost || 0;
  };
  // ...and the section marker is ALSO the billing-material switch (G116):
  // one coupling point, so bracing, gear and everything after the wing reset
  // to the aeroplane's own material without a call site to forget.
  // ...and WHERE each section's mass went (G457, the 172's forward mass): at
  // every switch the node masses added since the last one are summed with
  // their x, so the ledger row carries `mx` (kg.m) and a reader gets the
  // section's own centroid as mx / mass — the instrument that showed the
  // 172's cabin box billed at 89 % of chord as one lump.
  let secSnap = null;
  const secClose = () => {
    if (!secSnap) return;
    const e = ledger[SEC] || (ledger[SEC] = { mass: 0, cost: 0, payload: !!PAYLOAD_SECS[SEC] });
    if (e.mx == null) e.mx = 0;
    const trace = (typeof globalThis !== 'undefined' && globalThis.GEN_MASS_TRACE) ? (e.nodeM || (e.nodeM = [])) : null;
    for (let i = 0; i < nodes.length; i++) {
      const dm = nodes[i].m - (secSnap[i] || 0);
      if (dm) { e.mx += dm * P[i][0]; if (trace) trace.push([i, dm]); if (SEC === 'gear') (gearDm || (gearDm = [])).push([i, dm]); }
    }
  };
  const secOpen = () => { secSnap = nodes.map(n => n.m); };
  // (WEIGHT STUDY L4: on a hanging nacelle the wing's box and its carry-through are the HARD row's when the fuselage's
  //  names one - a soft shell carries no wing; without the mast, they are the poles)
  const sec = s => { secClose(); SEC = s; MB = MSEC[s] || (s === 'bracing' && HUBPIN && M && M.hard && GEN_MATERIALS[M.hard] ? GEN_MATERIALS[M.hard] : M); secOpen(); };
  secOpen();                                        // the fuselage section is open from the first node
  const spend = c => bill(0, c);
  // EVERY SQUARE METRE THE AEROPLANE IS COVERED IN, kept as it is billed. The
  // paint has to weigh on something and this is the only place that knows the
  // real number -- it is summed from the panels actually built, not from a
  // planform estimate, so a bigger cabin or a longer boom is painted too.
  let coverA = 0;
  const coverSeen = {}, coverIds = [], coverAt = {};   // coverAt: m2 per node (G457)
  // G2040 (DMG-FABRIC): ...AND EACH PANEL AS BUILT - its area, its corners and what covers it (the billing row: its
  // material and whether it is cloth) - for the solver's cover ties (parts.dmg.cover): the covering that still spans a
  // bay once the frame under it has parted. Metadata: nothing reads it unless the damage layer is on
  const coverPan = [];
  const cover = (area, ids) => {
    coverA += area;
    coverPan.push({ A: area, ids: ids.slice(), mat: MB && MB.phys ? genPhysKey(MB.phys) : null, cloth: !!(MB && MB.coverGauged === false), sec: SEC });
    for (const i of ids) { if (!coverSeen[i]) { coverSeen[i] = 1; coverIds.push(i); }
                           coverAt[i] = (coverAt[i] || 0) + area / ids.length; }
    // a load-bearing skin follows the gauge (GEN_MATERIALS.coverGauged);
    // the bucket is the section's: the wings', the tail's, else the body's
    const bk = SEC === 'wings' ? bucketB('wing', MB) : SEC === 'tail' ? bucketB('tail', MB) : 'fus';
    // G445.7: THE SKIN AFT OF THE CABIN IS SKIN. The fuselage row's cover
    // (4.5 kg/m2 on alloy) "carries frames, doors, floors and windows" —
    // the cabin's things — and was billed on the bare tail cone at the same
    // rate: 36 kg of cone skin on the 172, its empty CG at 49 % of chord
    // where a 172R's is 24. A body panel whose centroid is aft of the box
    // takes the section's perimeter factor (perimK, floored at
    // fusAftCoverMin): stringers and a thinner sheet, no doors.
    let kA = 1;
    if (SEC === 'fuselage' && S.fuse && S.fuse.boxRear != null && ids.length) {
      let cx = 0; for (const i of ids) cx += P[i][0] / ids.length;
      if (cx > S.fuse.boxRear + (R.fusAftStart == null ? 0.5 : R.fusAftStart)) kA = Math.max(aftFloor(1), perimK(cx));
    }
    // ...and the tail's skin at the row's own tail rate (G457): thinner than the wing's
    if (SEC === 'tail' && MB.tail && MB.tail.cover != null) kA *= MB.tail.cover;
    const m0 = area * MB.cover * kA, gm = MB.coverGauged ? (GG ? GG[bk] : 1) : 1, m = m0 * gm;
    const per = m / ids.length;
    if (MB.coverGauged && !GG) { const G = gBag(bk); G.m += m0; const p0 = m0 / ids.length;
      for (const i of ids) { G.x += p0 * P[i][0]; G.y += p0 * P[i][1]; G.z += p0 * P[i][2]; }
      if (!gaugeRef[bk]) gaugeRef[bk] = MB.refGross || 550; }
    for (const i of ids) nodes[i].m += per;
    bill(m, m * MB.price);
  };
  const pt = (i, m) => { nodes[i].m += m; bill(m, 0); };

  // ---- 1. fuselage stations ------------------------------------------
  // rings 0..2 are firewall / cabin front / cabin rear; the rest are evenly
  // spaced to the tail. The cabin rings are pinned because the wing spars and
  // the seats attach to them.
  const cab = S.cab, fu = S.fuse;
  // STRUT-AXLE (SMALL-ENGINES 24 Nov; the user, the Minimax 1100R: "I'd need strut connecting to the main wheels center
  // (only available with the center rod option, so essentially fixed landing gear)"): S.bracing.strutAxle stands each
  // lift strut's foot on its side's MAIN AXLE (outboard of the wheel - a mid-wing Mini-MAX's extended axle) instead of
  // a fuselage ring. The axle pair is then made HERE, before the wings, at the gear's own place (the same gx / gy / track
  // the gear block below reads), and the gear block takes this pair instead of making its own: one node per wheel, the
  // strut and the gear meeting on it. Only on plain wheels (no retraction, no lever, no monowheel, no floats or hull);
  // absent, nothing is made here and every node keeps its index
  const STRUT_AXLE = !!(S.bracing && S.bracing.strutAxle) && (S.gear.type === 'taildragger' || S.gear.type === 'tricycle')
    && !S.gear.retract && S.gear.suspension !== 'lever' && !S.gear.mono;
  let AXLE_PRE = null;
  const axlePre = () => {
    if (!AXLE_PRE) {
      const gx0 = gearX !== null && gearX !== undefined ? gearX : cab.noseGap * 0.9;
      const tr0 = track !== null && track !== undefined ? track : 5 * cab.halfW;
      AXLE_PRE = NM(gx0, S.gear.y, 0.5 * tr0, 'AXLE', S.gear.contactR);
    }
    return AXLE_PRE;
  };
  const cabRear = cab.noseGap + cab.len;
  const boxRear = fu.boxRear;                 // cabin + cargo bay: full section
  // the stations: genRingXs (60_gen_spec.js, WS-252 - one home, the systems resolve reads the same rings). G3504
  // (DC3-BUILD): a cabin longer than GEN_RULES.cabBayMax gets evenly spaced full-section rings between its front and
  // rear; the cabin's rear ring is then 2 + their count (2 on every cabin inside the old ceiling: today's lattice).
  const xs = genRingXs(S);
  const nCabSub = genRingCabSub(S), iCabR = 2 + nCabSub;
  // each ring's section: genRingST (60_gen_spec.js, WS-252), the measured profile or the shape family's taper
  const ST = genRingST(S, xs);

  const F = ST.map((s, i) => {
    const [BL, BR] = NM(s.x, s.yb, s.w, `S${i}B`);
    const [TL, TR] = NM(s.x, s.yt, s.w, `S${i}T`);
    // rule 4: every quad panel needs its diagonal — the ring frame gets a
    // mirror-symmetric X so shear cannot fold it into a parallelogram
    B(BL, BR, 'fus'); B(TL, TR, 'fus'); B(BL, TL, 'fus'); B(BR, TR, 'fus');
    B(BL, TR, 'fus'); B(BR, TL, 'fus');
    return { BL, BR, TL, TR };
  });
  // AN OPEN FRAME CARRIES NO COVERING (2026-09-04): the truss below is built
  // exactly the same; the four panels per bay and the tail-post panel are
  // simply not billed — no cloth, no paint on them — and genFusCdA prices the
  // exposed truss. The wing and the tail keep their own covering.
  const fusCovered = !(S.fuselage && S.fuselage.covering === 'open');
  for (let i = 0; i < F.length - 1; i++) {
    const a = F[i], b = F[i + 1], alt = i % 2;
    B(a.BL, b.BL, 'fus'); B(a.BR, b.BR, 'fus');
    B(a.TL, b.TL, 'fus'); B(a.TR, b.TR, 'fus');
    // side-panel diagonals alternate direction bay to bay (a real welded
    // truss does this so the shear path zig-zags instead of running one way)
    B(alt ? a.BL : a.TL, alt ? b.TL : b.BL, 'fus');
    B(alt ? a.BR : a.TR, alt ? b.TR : b.BR, 'fus');
    B(a.TL, b.TR, 'fus'); B(a.TR, b.TL, 'fus');     // rule 4, top panel
    B(a.BL, b.BR, 'fus'); B(a.BR, b.BL, 'fus');     // rule 4, bottom panel
    // covering, four panels per bay, onto the bay's own corners
    const s0 = ST[i], s1 = ST[i + 1];
    if (fusCovered) {
      cover(genQuadArea(P, a.TL, a.TR, b.TR, b.TL), [a.TL, a.TR, b.TR, b.TL]);
      cover(genQuadArea(P, a.BL, a.BR, b.BR, b.BL), [a.BL, a.BR, b.BR, b.BL]);
      cover(genQuadArea(P, a.TL, a.BL, b.BL, b.TL), [a.TL, a.BL, b.BL, b.TL]);
      cover(genQuadArea(P, a.TR, a.BR, b.BR, b.TR), [a.TR, a.BR, b.BR, b.TR]);
    }
    void s0; void s1;
  }
  const last = F[F.length - 1], lastST = ST[ST.length - 1];
  // tail post: two centreline nodes. refs.tailMid points here, so rule 8
  // (attitude reference on RIGID structure) is satisfied by construction.
  const TPB = N(fu.postX, lastST.yb + 0.05, 0, 'TPB');
  const TPT = N(fu.postX, lastST.yt - 0.02, 0, 'TPT');
  B(TPB, TPT, 'fus');
  B(last.BL, TPB, 'fus'); B(last.BR, TPB, 'fus');
  B(last.TL, TPT, 'fus'); B(last.TR, TPT, 'fus');
  B(last.TL, TPB, 'fus'); B(last.TR, TPB, 'fus');
  if (fusCovered)
    cover(genQuadArea(P, last.TL, last.BL, TPB, TPT)
        + genQuadArea(P, last.TR, last.BR, TPB, TPT), [last.TL, last.TR, TPB, TPT]);
  // G314: THE ROD IS A TUBE — its aft bays one cluster, from the bulkhead
  // ring at boxRear (the attachment, in the cluster as the twin boom's spar
  // bay is) to the tail post, at the drawn tube's own stiffness. The
  // lattice members stay at the plain k (the drawing, the mass, the strains).
  if (ROD_TUBE) {
    const cl = [], rodRings = [];
    let rodGJ = 0;
    ST.forEach((s, i) => { if (s.x >= boxRear - 1e-6) {
      cl.push(F[i].BL, F[i].BR, F[i].TL, F[i].TR);
      rodRings.push([F[i].TL, F[i].TR, F[i].BR, F[i].BL]);       // G350: a ring, TL first
    } });
    cl.push(TPB, TPT);
    let omega = 0;
    const ph = RODM && RODM.phys, rod = S.fuse.rod, cg = S.cage || {};   // (the rod row's material, else the fuselage's)
    // (a save that carries neither the rod record nor the row: the cage's
    // own default tube, 0.12 across, in metres)
    const rodR = (rod && rod.r > 0) ? rod.r
      : (+cg.rodD > 0 ? 0.5 * (+cg.rodD) : 0.06) * (+cg.planeScale || 1);
    if (R.rodBoomTubeW > 0) omega = +R.rodBoomTubeW;
    else if (ph && ph.E > 0 && rodR > 0) {
      // THE ROD'S MODE IS TORSION (the tail rolling against the mains —
      // G199.5's number), so its omega is calibrated on GJ / L rather than
      // on the bending K_tip the twin boom uses: on the ultralight fixture
      // (4130, 113 mm x 1.2 mm, GJ 108 kN·m² over 2.99 m = 36.1 kN·m/rad,
      // 44.2 kg in the cluster) 400 rad/s reads the stab's roll against the
      // mains under ±150 N at the tips at 3.48 deg — what the lattice with
      // P6's computed factor (GJ-matched by construction) reads (3.47).
      // The mass is billed onto these nodes by the passes still to come
      // (the tail truss, the fittings): omega is resolved at the end of the
      // lattice, when the nodes weigh what they weigh.
      const tW = RODT;
      const GJt = (ph.E / 2.6) * 2 * Math.PI * CORE_MATH.pow(rodR, 3) * tW;
      const L = Math.max(0.5, fu.tailArm - boxRear);
      // G350: torsion is the twist constraint's now (GJ, below) — the
      // cluster's own omega goes back to BENDING, the tube's 3 EI / L³ on
      // the twin boom's pair
      const EIt = ph.E * Math.PI * CORE_MATH.pow(rodR, 3) * tW;
      omega = { k: 3 * EIt / CORE_MATH.pow(L, 3), kRef: 29182, mRef: 61.6, wRef: 300 };
      rodGJ = GJt;
    }
    // G1840 / G1842 (DMG-D3): the tube's section (the EI and GJ above, its radius and wall) and its mid-span station;
    // its root is the bulkhead ring at boxRear (the attachment, the cluster's first ring)
    let rodDmg = null;
    if (ph && ph.E > 0 && rodR > 0 && rodRings.length >= 2) {
      const tW = RODT;
      const ring0 = rodRings[0], last = rodRings[rodRings.length - 1];
      rodDmg = { kind: 'tube', mat: genPhysKey(ph), E: ph.E, EI: ph.E * Math.PI * CORE_MATH.pow(rodR, 3) * tW,
                 GJ: (ph.E / 2.6) * 2 * Math.PI * CORE_MATH.pow(rodR, 3) * tW, r: rodR,
                 part: cl.filter(q => ring0.indexOf(q) < 0), root: ring0.slice(), ax: [ring0[0], last[0]], lat: [ring0[0], ring0[1]],
                 station: dmgStation(rodRings, fu.postX), eta: 0.7 };
    }
    if (cl.length >= 6) clusters.push({ cls: 'rod', tag: 'ROD', omega, nodes: cl,
                                        rings: rodRings, gj: rodGJ, dmg: rodDmg });
  }

  // G2640 (DESIGN-TRUST): A STRESSED-SKIN BOOM IS A SHELL. The user, on a
  // carbon pod-and-boom: "the boom of the plane has no rigidity, while it's a
  // carbon tube, should be very rigid". Measured (200 N sideways at the tail
  // post, the cabin held): the lattice's four longerons and their diagonals
  // bend 18.9 mm on the mosquito where the DRAWN section, as a carbon shell
  // (1.2 mm at the laminate's 0.45 of the fibre's modulus), bends 2.7 - and
  // a 0.8 mm aluminium skin on the metal Cessna's section 0.3 mm against the
  // lattice's 12.6. A truss is right for a tube-and-fabric or an aluminium
  // tube frame; a monocoque's stiffness is its skin. So a covered lofted
  // boom of a stressed-skin construction (GEN_RULES.shellSkin: carbon, alloy,
  // wood's plywood box) flies on the tube element the rod and the twin boom
  // already fly on (G294 / G314): its aft bays - the ring at boxRear to the
  // tail post - one shape-matched cluster at the drawn section's own
  // cantilever stiffness, the shell's tip deflection integrated station by
  // station along the profile (thin elliptical shell, Roark: semi-axes the
  // half width and half the depth; the softer of the two ways), and the
  // twist constraint at the shell's Bredt GJ (4 A^2 t / perimeter). The
  // members stay at their plain k (the drawing, the mass, the strains); a
  // cluster's hold is a projection, so the step is not shortened by it.
  // GEN_RULES.shellBoom 0 = the lattice alone, the revert switch.
  const SHELL = (!ROD_TUBE && S.fuse.boom !== 'rod' && S.fuse.boom !== 'twin' && fusCovered
                 && !(R.shellBoom === 0 || R.shellBoom === false)) ? (R.shellSkin || {})[S.material] : null;
  if (SHELL && SHELL.t > 0 && M && M.phys && M.phys.E > 0) {
    // G3505 (DC3-BUILD): ABOVE THE GAUGE'S KNEE THE SKIN THICKENS (GEN_RULES.gaugeHoldK, the members' rule in B above):
    // the shell's skin by the root of the design gross over the knee, so its buckling-bound bending strength (~t^2)
    // grows in proportion to the gross, as the members' sections do - the DC-3's tailcone skin is 0.8-1.6 mm where a
    // 172's is 0.5-0.6. At or below the knee (every saved build) the row's own t
    const tS = (GG && GG.W0 > kneeW) ? SHELL.t * Math.sqrt(GG.W0 / kneeW) : SHELL.t;
    const E = M.phys.E * (SHELL.eK || 1), G = E / 2.6;
    const cl = [], rings = [];
    ST.forEach((st, i) => { if (st.x >= boxRear - 1e-6) {
      cl.push(F[i].BL, F[i].BR, F[i].TL, F[i].TR);
      rings.push([F[i].TL, F[i].TR, F[i].BR, F[i].BL]);
    } });
    cl.push(TPB, TPT);
    const xT = P[TPT][0], x0 = boxRear;
    const secAt = x => {                               // the station table, linear between rows
      let k = 0; while (k < ST.length - 2 && ST[k + 1].x < x) k++;
      const A = ST[k], B2 = ST[Math.min(ST.length - 1, k + 1)], u = B2.x > A.x ? Math.max(0, Math.min(1, (x - A.x) / (B2.x - A.x))) : 0;
      const w = A.w + (B2.w - A.w) * u, h = (A.yt - A.yb) + ((B2.yt - B2.yb) - (A.yt - A.yb)) * u;
      return { b: Math.max(0.01, w), a: Math.max(0.01, 0.5 * h) };
    };
    let dLat = 0, dVer = 0;
    const nS = 40, Lb = Math.max(0.3, xT - x0);
    for (let i = 0; i < nS; i++) {
      const x = x0 + Lb * (i + 0.5) / nS, dx = Lb / nS, m2 = (xT - x) * (xT - x), q = secAt(x);
      const Il = Math.PI * tS * q.b * q.b * (3 * q.a + q.b) / 4, Iv = Math.PI * tS * q.a * q.a * (3 * q.b + q.a) / 4;
      dLat += m2 / (E * Il) * dx; dVer += m2 / (E * Iv) * dx;
    }
    const Kt = 1 / Math.max(dLat, dVer, 1e-12);
    const qm = secAt(x0 + 0.5 * Lb);
    const Aenc = Math.PI * qm.a * qm.b;
    const per = Math.PI * (3 * (qm.a + qm.b) - Math.sqrt((3 * qm.a + qm.b) * (qm.a + 3 * qm.b)));
    const GJs = G * 4 * Aenc * Aenc * tS / Math.max(1e-6, per);
    // ...AND IT CAN BREAK (G1840 / G1842, DMG-D3): a cluster without a section
    // record is never cut, so with damage on a shell would hold a crashed
    // boom together after its members let go. Its record is the twin boom's
    // OVAL - the same thin elliptical shell, at its ROOT (the ring at boxRear:
    // the cluster's first ring, where the stressed skin is riveted or bonded
    // to the cabin's), its mid-span station, the riveted joint's 0.7
    let shellDmg = null;
    if (rings.length >= 2) {
      const qr = secAt(x0 + 1e-3), ring0 = rings[0], lastR = rings[rings.length - 1];
      const Ar = Math.PI * qr.a * qr.b, pr = Math.PI * (3 * (qr.a + qr.b) - Math.sqrt((3 * qr.a + qr.b) * (qr.a + 3 * qr.b)));
      shellDmg = { kind: 'oval', mat: genPhysKey(M.phys), E,
                   EIv: E * Math.PI * tS * qr.a * qr.a * (3 * qr.b + qr.a) / 4, cv: qr.a,
                   EIl: E * Math.PI * tS * qr.b * qr.b * (3 * qr.a + qr.b) / 4, cl: qr.b,
                   GJ: G * 4 * Ar * Ar * tS / Math.max(1e-6, pr), rT: Math.sqrt(qr.a * qr.b),
                   part: cl.filter(q => ring0.indexOf(q) < 0), root: ring0.slice(), ref: ring0.slice(0, 3),
                   ax: [ring0[0], lastR[0]], lat: [ring0[0], ring0[1]], station: dmgStation(rings, fu.postX), eta: 0.7,
                   // a thin unstiffened skin breaks by LOCAL BUCKLING: the classical cylinder's 0.605 E t / R times
                   // NASA SP-8007's BENDING knockdown gamma = 1 - 0.731 (1 - e^-phi), phi = sqrt(R / t) / 16 (Deform's
                   // review: the knockdown is R/t's, not a constant - the metal Cessna's R/t ~400 reads 0.48, a
                   // plywood box's ~50 0.74), R the section's mean radius. The Cessna's tailcone: tens of kN.m, not
                   // the alloy's full ultimate's 580. A LOWER BOUND, named: a real tailcone is stringer- and
                   // frame-stiffened and carries load past skin buckling
                   // (taken at the MID-SPAN STATION's own ring - Deform's: the record carries one section, and the
                   // narrower tailcone there has the smaller R/t, the higher knockdown and stress; the root ring's
                   // R would under-rate the station the part-off tests)
                   sigB: (() => { const st = dmgStation(rings, fu.postX), k0 = Math.max(0, Math.min(rings.length - 2, st >= 0 ? st : 0));
                                  const xs = [...rings[k0], ...rings[k0 + 1]].reduce((a, q) => a + P[q][0], 0) / 8, qs = secAt(xs);
                                  const Rm = Math.max(0.05, Math.sqrt(qs.a * qs.b)), ph = Math.sqrt(Rm / tS) / 16;
                                  return (1 - 0.731 * (1 - Math.exp(-ph))) * 0.605 * E * tS / Rm; })() };
      // G3572 (DC3-2, 2026-10-24): ABOVE THE KNEE THE CONE IS AN AIRLINER'S, STIFFENED. The bare skin's buckling is the
      // lower bound named above; a 9 t aeroplane's cone is stringer- and frame-stiffened, and the moment its tail
      // makes grows with the cone's length as well as the weight (G3505's t ~ sqrt(W0) held only the weight). So past
      // GEN_RULES.gaugeHoldK x the material's design gross, the break stress is raised until the root holds
      // GEN_RULES.shellHoldKappa x W0 g x the cone's length (the validated float Cessna's figure); the solver still
      // caps it at the alloy's ultimate (30_solver: min(fu, sigB)). Strength only: EI, GJ, Kt, the mass and the bill
      // are the skin's. Measured on the full-size DC-3: 220 kN.m -> 1.05 MN.m; at or below the knee nothing is set
      if (GG && GG.W0 > kneeW && R.shellHoldKappa > 0) {
        const Mu0 = shellDmg.sigB * shellDmg.EIv / (E * shellDmg.cv), Mreq = R.shellHoldKappa * GG.W0 * 9.81 * Lb;
        if (Mreq > Mu0) shellDmg.sigB *= Mreq / Mu0;
      }
    }
    if (cl.length >= 6) clusters.push({ cls: 'shell', tag: 'SHELL', nodes: cl, rings, gj: GJs,
                                        omega: { k: Kt, kRef: 29182, mRef: 61.6, wRef: 300 }, dmg: shellDmg,
                                        shell: { t: tS, E, Kt, GJ: GJs, dLat, dVer } });
  }

  // ---- 2. engine ------------------------------------------------------
  sec('engines');
  // G134: the resolved spec's own powerplant row — custom dials outrank the
  // registry preset; same shape either way (see resolveSpec's S.pplant).
  const PP = S.pplant || POWERPLANTS[S.engine];
  // G445.8: the engine's INSTALLED mass — the row's dry engine plus its
  // installation (resolveSpec's S.engInstallM: cowl, exhaust, mount, oil...)
  const engDryM = PP.engine.mass + (S.engInstallM || 0);
  // PROPELLER n (the user, 21 Dec): an engine with its own propeller hangs ITS blades (60_gen_spec S.engProps[k]); the
  // aeroplane's propeller on every other
  const propMassOf = k => (S.engProps && S.engProps[k] ? S.engProps[k].mass : S.prop.mass);
  // THE MOUNT (2026-09-04): a nose engine is the firewall pair below, byte for
  // byte; every other mount needs the wing's spar nodes and is built in 2b,
  // after the wing — so the default aeroplane's node order never moves.
  const EAT = S.engAt || [{ mount: 'nose', x: S.engX, y: S.engY, z: 0 }];
  const noseEng = EAT[0].mount === 'nose';
  let EL = -1, ER = -1;
  // every engine bearer member, on every mount, goes through here (G179)
  const BM = (a, b, vis) => B(a, b, 'fus', false, vis || null, true);
  // G2361 (DMG-MOUNTRIG): the nose mount's ring, when it has one ([TL, TR, BL, BR]; the nose leg is braced to its lower pair)
  let MRING = null;
  if (noseEng) {
    // SPIT-SHAFT (the user, 1 Dec): THE FLANGE PAIR IS THE PROP SHAFT'S - the thrust nodes and the blades' mass on the
    // shaft a reduction gearbox raises over the crank (engAt[0].shaftDy, absent = 0 = these bytes); the engine's own mass
    // (the CG node below, on S.engY) stays on the crank
    [EL, ER] = NM(S.engX, S.engY + (+EAT[0].shaftDy || 0), 0.55 * cab.halfW, 'ENG');
    // G2361-G2364 (DMG-MOUNTRIG): THE NOSE ENGINE ON A REAL MOUNT. Since G445.1 `engX` is the DRAWN FLANGE (and node flies it
    // since JOIN-PARITY, G1985): on the metal Cessna 1.16 m ahead of the firewall, its 199 kg CG node 0.83. The rig below
    // it (the bearers from the flange pair and the CG node to the firewall's corners, 1.1-1.5 m of 4130 at the class's
    // section, the nose leg's wires 44 deg forward to the flange) was the prop rule's, never re-shaped: a 3 m/s taxi into
    // a trunk spent 2.7 kJ of plastic work in it (DMG-RECAL's data/taxi_work_metal.txt). A real nose engine sits on a
    // MOUNT: a ring of steel tube at the engine's REAR face ~0.4 m ahead of the firewall (GEN_RULES.mountRing), bearers
    // from the firewall to it, the engine bolted to the ring through rubber ISOLATORS (dynafocal: their axes meet at the
    // engine's CG), and the engine itself - its case from the rear face to the flange - one rigid body. So:
    //   - the ring: four nodes (MNT TL / TR / BL / BR, the isolator cups) at the engine's rear face, as wide as the flange
    //     pair, as deep as it is wide inside the firewall; twelve bearers to the firewall's corners, each cup on three (see
    //     them below); 4130 tube at the type's section (GEN_RULES.mountTubeA);
    //   - the isolators: each cup to the CG node (its dynafocal axis) and to its side's flange node (the case is rigid
    //     between them): their own break section (an AN7 through-bolt, GEN_RULES.mountIsoA), no Euler (a rubber cup
    //     bottoms, it does not buckle), stamped by the certificate's own mount cases like any member;
    //   - the engine's case: the flange pair and the CG node (the crankcase, GEN_RULES.mountCaseA): rigid - elastic, never set;
    //   - a tricycle's nose leg braced to the ring's lower cups (the 172's nose strut to its mount's lower ring), not the
    //     flange (the gear block, below).
    // THE AEROPLANE DOES NOT CHANGE: every new member is weightless, and the old rig's seven bearer tubes are billed as
    // they always were (the same seven amounts, the same ledger) - their mass is the MOUNT's: a quarter on each cup, and
    // what is left on the flange pair and the firewall's corners split so the CG stays where it was, to the last bit
    // the arithmetic allows (x and y; z by symmetry). The engine's node carries the installed engine exactly (GATE
    // ENGINE), the flange the blades. The inertia moves by what a ~4-5 kg mount's moving 0.4-0.8 m makes (HANDOVER
    // G2361: -0.02 to -0.14 %, pitch the most). A build whose engine CG sits too close to the firewall for a mount (or with no measured CG)
    // keeps the rig below, byte for byte.
    const xFw = ST[0].x, xCG = S.engCgAft != null ? S.engX + S.engCgAft : null;
    const gapCg = R.mountCgGap ?? 0.10, gapFw = R.mountFw ?? 0.10;
    const xRg = xCG == null ? null : Math.min(xFw - gapFw, Math.max(xFw - (R.mountRing ?? 0.40), xCG + gapCg));
    const yB0 = P[F[0].BL][1], yT0 = P[F[0].TL][1], wR = 0.55 * cab.halfW;
    const hR = Math.min(wR, S.engY - yB0 - 0.03, yT0 - S.engY - 0.03);
    if (xRg != null && S.engX < xCG - 0.05 && xRg >= xCG + gapCg - 1e-9 && hR >= 0.06) {
      const CG = N(xCG, S.engY, 0, 'CGE');
      const [RTL, RTR] = NM(xRg, S.engY + hR, wR, 'MNTT'), [RBL, RBR] = NM(xRg, S.engY - hR, wR, 'MNTB');
      MRING = [RTL, RTR, RBL, RBR];
      // the old rig's bearers, billed as they were (G179: the bearer is 4130 on every aeroplane, half to each end)
      const lin = (GEN_MATERIALS.tubeFabric || M).lin.fus, prc = (GEN_MATERIALS.tubeFabric || M).price;
      const add = new Map(), A0 = (i, h) => add.set(i, (add.get(i) || 0) + h);
      let Mrig = 0;
      for (const [a, b] of [[EL, ER], [EL, F[0].TL], [EL, F[0].BL], [EL, F[0].BR], [ER, F[0].TR], [ER, F[0].BR], [ER, F[0].BL]]) {
        const L = Math.hypot(P[b][0] - P[a][0], P[b][1] - P[a][1], P[b][2] - P[a][2]), h = 0.5 * L * lin;
        A0(a, h); A0(b, h); Mrig += 2 * h; bill(2 * h, 2 * h * prc);
      }
      // the mount's mass on its cups; the flange pair and the firewall's top and bottom pairs give up what keeps the CG
      // (pair totals: dF ahead, dT + dB behind - x; dT against dB - y, the ring's centre on the engine's line)
      const x0 = P[F[0].TL][0], dF = -Mrig * (xRg - x0) / (S.engX - x0), Sb = -Mrig - dF;
      const dT = Sb * (S.engY - yB0) / (yT0 - yB0), dB = Sb - dT;
      A0(EL, 0.5 * dF); A0(ER, 0.5 * dF); A0(F[0].TL, 0.5 * dT); A0(F[0].TR, 0.5 * dT); A0(F[0].BL, 0.5 * dB); A0(F[0].BR, 0.5 * dB);
      for (const q of MRING) A0(q, 0.25 * Mrig);
      for (const [i, m] of add) nodes[i].m += m;
      const W = { noMass: true };
      const tubeA = engDryM > (R.mountTubeHeavy ?? 120) ? (R.mountTubeA ? R.mountTubeA.heavy : 9.45e-5) : (R.mountTubeA ? R.mountTubeA.light : 5.96e-5);
      const CASE = Object.assign({ A: R.mountCaseA ?? 4e-3 }, W), ISO = Object.assign({ A: R.mountIsoA ?? 9.7e-5, iso: true }, W), TUBE = Object.assign({ A: tubeA }, W);
      // (ENGUNITS: A NOSE ENGINE BESIDE OTHERS. The 172's tube stood under a 750 kg radial on an airliner's nose, its bearers 1.6-2.3 m
      // long: 22 kN on a tube that kinks at 4.1 as the aeroplane settled on its wheels, on the preset "Three" as on an engine
      // added by hand. Each bearer there holds GEN_RULES.mountTubeG times the engine's weight at ITS length, in Euler's load
      // (30_solver dmgMember's own) and in its material's: a short tube under a light engine keeps its section, to the bit. The
      // isolators likewise. A LONE nose engine keeps the mount it had: those aeroplanes do not move)
      const needN = EAT.length > 1 ? (R.mountTubeG || 0) * 9.81 * (engDryM + propMassOf(0)) : 0, phT = GEN_MATERIALS.tubeFabric.phys, crT = GEN_CRASH.tubeFabric || {};
      const aYield = needN > 0 && crT.cy > 0 ? needN / crT.cy : 0;
      const tubeFor = (c, f) => {
        if (!(needN > 0)) return TUBE;
        const L = Math.hypot(P[c][0] - P[f][0], P[c][1] - P[f][1], P[c][2] - P[f][2]);
        return Object.assign({}, TUBE, { A: Math.max(tubeA, aYield, Math.sqrt(8 * needN * L * L / (Math.PI * phT.E * GEN_CRASH_TUBE_DT))) });
      };
      if (aYield > ISO.A) ISO.A = aYield;
      // the case (rigid), the isolators, the bearers, the ring's sides
      B(EL, ER, 'fus', false, 'inner', true, CASE); B(CG, EL, 'fus', false, 'inner', true, CASE); B(CG, ER, 'fus', false, 'inner', true, CASE);
      for (const q of MRING) B(q, CG, 'fus', false, 'inner', true, ISO);
      B(RTL, EL, 'fus', false, 'inner', true, ISO); B(RBL, EL, 'fus', false, 'inner', true, ISO);
      B(RTR, ER, 'fus', false, 'inner', true, ISO); B(RBR, ER, 'fus', false, 'inner', true, ISO);
      // the bearers: each upper cup to its side's top and bottom corners and across to the other top; each lower cup to both
      // bottom corners and up to its side's top - every cup on three, no two of them in one plane. (Measured on the stiffness
      // matrix, firewall pinned: eight bearers - each cup on two - left the cups a near-mechanism, its softest mode 1/40 of the
      // old rig's, and the engine swung 0.43 m aft and 0.36 m up on its mount in a 4 m/s taxi; the ring's own tubes between
      // the cups add under 7 % once each cup stands on three, and are not built: their weight is the cups')
      for (const [c, f] of [[RTL, F[0].TL], [RTL, F[0].BL], [RTL, F[0].TR], [RTR, F[0].TR], [RTR, F[0].BR], [RTR, F[0].TL],
                            [RBL, F[0].BL], [RBL, F[0].BR], [RBL, F[0].TL], [RBR, F[0].BR], [RBR, F[0].BL], [RBR, F[0].TR]])
        B(c, f, 'fus', false, null, true, tubeFor(c, f));
      pt(CG, engDryM);
      pt(EL, 0.5 * propMassOf(0));
      pt(ER, 0.5 * propMassOf(0));
    } else {
    BM(EL, ER);
    BM(EL, F[0].TL); BM(EL, F[0].BL); BM(EL, F[0].BR);
    BM(ER, F[0].TR); BM(ER, F[0].BR); BM(ER, F[0].BL);
    // The BLADES weigh what the spec says they weigh (S.prop.mass, derived from
    // diameter, blade count and material) rather than the old 2 kg per metre of
    // registry diameter. It lands on the mount nodes rather than at the hub, which
    // is 0.10 m further forward — worth 3 cm of CG on a 500 kg aeroplane with the
    // heaviest prop the clamps allow, and there is no node out there to hang it on.
    //
    // THE ENGINE'S MASS SITS WHERE THE ENGINE IS (2026-09-05, the cgFwd
    // half-session, TURBOPROP §8). The mount nodes are the FLANGE station
    // (engX — the join measures a drawn engine's flange, the prop rule
    // approximates one), and the engine's centre of mass is `S.engCgAft`
    // behind it: 0.20 m on a boxer, 0.63 on a PT6 — the longest arm on the
    // aeroplane, and the lump on the flange had every CG a few centimetres
    // forward of true (a Caravan-alike's by a seat). One node at the CG,
    // held by the two mount nodes and the firewall ring's four corners — a
    // deep truss, the G179 bearer's own lesson — carries the ENGINE; the
    // blades stay on the flange, where they are. A row with no measured CG
    // (S.engCgAft null) hangs the lump exactly as before, byte for byte.
    if (S.engCgAft != null) {
      const CG = N(S.engX + S.engCgAft, S.engY, 0, 'CGE');
      const farN = (a, b) => Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1],
                                        P[a][2] - P[b][2]) > 0.05;
      for (const q of [EL, ER, F[0].TL, F[0].TR, F[0].BL, F[0].BR])
        if (farN(CG, q)) B(CG, q, 'fus', false, 'inner', true, { noMass: true });
      pt(CG, engDryM);
      pt(EL, 0.5 * propMassOf(0));
      pt(ER, 0.5 * propMassOf(0));
    } else {
      pt(EL, 0.5 * (engDryM + propMassOf(0)));
      pt(ER, 0.5 * (engDryM + propMassOf(0)));
    }
    }
  }
  spend((PP.price || 0) * S.engines.length);
  // PRICE-CAL: a propeller per engine (a twin billed one), and a constant-speed hub's premium + governor on each
  // (GOVERNED, 21 Dec: the hub where the PROPELLER is governed - its own prop.governed over the engine's cs)
  const hubOf = q => ((q && (q.governed === true || q.governed === false)) ? q.governed : !!(PP.engine && PP.engine.cs)) ? GEN_PRICES.csHub : 0;
  spend(S.engProps ? S.engines.reduce((a, e, k) => a + (S.engProps[k] ? (S.engProps[k].price || 0) + hubOf(S.engProps[k]) : (S.prop.price || 0) + hubOf(S.prop)), 0)
                    : ((S.prop.price || 0) + hubOf(S.prop)) * S.engines.length);

  // which frames straddle a given station, so a component that moves finds new
  // ones to attach to instead of dragging its old ones along
  const straddle = x => {
    let f = 0;
    for (let i = 0; i < ST.length; i++) if (ST[i].x < x - 0.05) f = i;
    let a = Math.min(F.length - 1, f + 1);
    for (let i = 0; i < ST.length; i++) if (ST[i].x > x + 0.05) { a = i; break; }
    return [f, Math.max(a, Math.min(f + 1, F.length - 1))];
  };
  // STRADDLE-FIX (LS4 READY, 16 Nov; the user: "fix it in the release"): WHERE A MASS SITS, the two stations that
  // BRACKET x - the last at or ahead of it and the next. straddle() keeps a 5 cm dead band round every station and,
  // for x inside it, skips that station for the ones either side: right for the structure's ties (the wing root's,
  // which add the nearest ring themselves), wrong for a mass - the Archaeopteryx's pilot (SEAT-CG's 0.129 m, 1.117 m
  // aft) put 24 kg on the nose ring S0 and 57 on S2 instead of on S1, the ring it sits at (GATE NACELLE C, the nose
  // keel 27 -> 39 mm). billAt and bodyRing (the masses' two doors) take this; every tie keeps straddle(). Outside the
  // bands the pair is straddle's; inside, the lever now runs to the station itself
  const bracket = x => {
    let f = 0;
    for (let i = 0; i < ST.length; i++) if (ST[i].x <= x) f = i;
    return [f, Math.min(f + 1, F.length - 1)];
  };
  const nearestRing = x => {
    let best = 0, bd = 1e9;
    ST.forEach((s, i) => { const d = Math.abs(s.x - x); if (d < bd) { bd = d; best = i; } });
    return best;
  };
  // ---- 3. wing --------------------------------------------------------
  // G185: ONE PLANE AT A TIME. The wing block is a function of the plane
  // index so a biplane's second plane is the same construction over
  // S.wings[1] and S.geom.planes[1]; a monoplane calls it once and emits the
  // nodes and beams it always did, in the same order (GATE GEN's G8 and the
  // WINGSPLIT digests hold that).
  // G185: THE INTERPLANE STATION, one number both planes share — measured on
  // the first plane's exposed semispan so the struts stand vertical between
  // equal planes; a shorter second plane clamps it inboard (its own
  // buildPlane does), so the struts lean, as a sesquiplane's do.
  const IP = (() => {
    const BR = S.bracing || {};
    if (!(S.biplane && BR.interplane && BR.interplane !== 'none')) return 0;
    const w0 = S.wings[0], p0 = (S.geom.planes && S.geom.planes[0]) || S.geom;
    const cH = w0.position === 'parasol' ? (w0.cabaneH == null ? 0.55 : w0.cabaneH) : 0;
    const zR = cab.halfW + (cH > R.cabaneMin ? R.cabaneSplay : 0);
    return zR + (p0.semi - zR) * (BR.interplaneAt == null ? 0.62 : BR.interplaneAt);
  })();
  // where a plane sits, before it is built — the truss needs to know which
  // of the two is the upper one to put the box caps on the far side
  const yOfPlane = w => {
    if (w.yRoot != null) return w.yRoot;                    // G266.1: measured
    const POSk = { high: 1, mid: 0.5, low: 0, parasol: 1 }[w.position] ?? 1;
    const cH = w.position === 'parasol' ? (w.cabaneH == null ? 0.55 : w.cabaneH) : 0;
    return cab.h * POSk + (cH > 0 ? cH : R.wingStandoff * (POSk >= 0.75 ? 1 : POSk <= 0.25 ? -1 : 0));
  };
  const sparKs = [];            // BIPLANE-SIZING: each plane's braced-spar mass factor (parts.sparK)
  const buildPlane = (k) => {
  sec('wings');
  curPlane = k;
  const w = S.wings[k], G = (S.geom.planes && S.geom.planes[k]) || S.geom;
  // G185: a PARASOL plane stands on a cabane this far above the roof, and
  // its roots splay outboard of the cabin side (see GEN_RULES.cabaneSplay)
  const cabH = w.position === 'parasol' ? (w.cabaneH == null ? 0.55 : w.cabaneH) : 0;
  const cabane = cabH > R.cabaneMin;
  // G274: the centre section's own width when the builder set one (the
  // root pair moves with it; the panels start there), else the cabin's
  // HULL-B78: A CENTRAL PYLON for the cabane (S.bracing.cabPylon, the first plane's) - the wing roots on the pylon, a
  // half-width CABPY_HW off the centreline, its cabane a narrow truss inside the fairing (below)
  // (THE HANGING NACELLE, 3d: the first plane stands on the mast alone - no ties to the cabin's rings, no cabane)
  const hangK = k === 0 && !!(S.fuse && S.fuse.hang);
  const CABPY_HW = 0.12, cabPy = cabane && k === 0 && !hangK && !!(S.bracing && S.bracing.cabPylon);
  const zRoot = cabPy ? CABPY_HW : (w.centreW > 0 ? 0.5 * w.centreW : cab.halfW) + (cabane ? R.cabaneSplay : 0);
  dmgRootZ[k] = zRoot;
  const cabPyBase = new Map();                            // (HULL-B78: the pylon's base nodes, per ring and side)                                    // G1815: a node here is a root fitting's

  // CRANK: a second wing section. The break gets its own spar station, because
  // it is a real joint — the outer panel bolts to the centre section there —
  // and because the dihedral changes across it, so a node has to exist at the
  // kink or the two panels would be joined by a straight member cutting the
  // corner. Only ONE crank: two sections, no more.
  const zCrank = w.crankAt > 0 ? zRoot + (G.semi - zRoot) * w.crankAt : 0;
  const zs = [];
  const ribZ = [];              // rib stations, metres from the centreline
  for (let i = 1; i <= w.panels; i++)
    zs.push(zRoot + (G.semi - zRoot) * i / w.panels);
  if (zCrank > 0) {
    zs.push(zCrank);
    zs.sort((a2, b2) => a2 - b2);
    // a station landing on top of the crank would give a zero-length bay
    for (let i = zs.length - 1; i > 0; i--)
      if (zs[i] - zs[i - 1] < 0.12) zs.splice(zs[i] === zCrank ? i - 1 : i, 1);
  }
  // G185: the interplane station is a real joint too — the strut and the
  // wires bolt on there — so it gets its own spar station, the crank's rule
  let zIP = IP > 0 ? Math.min(IP, G.semi - 0.12) : 0;
  if (zIP > zRoot + 0.12) {
    zs.push(zIP);
    zs.sort((a2, b2) => a2 - b2);
    for (let i = zs.length - 1; i > 0; i--)
      if (zs[i] - zs[i - 1] < 0.12) zs.splice(zs[i] === zIP ? i - 1 : i, 1);
  } else zIP = 0;
  // the wired truss: both planes braced by the interplane struts and the
  // flying/landing wires, never by a fuselage fan
  const BRk = S.bracing || {};
  const trussHere = zIP > 0 && BRk.wires !== 'none';
  // THE WIRED PLANE KEEPS ITS SPAR BOX (measured, twice). First cut: planar
  // two-spar inboard of the strut station, G140's box outboard — rank
  // 272/276: a spar station between the root and the strut has every member
  // in the wing's plane and is free to leave it. Second cut, one inner bay:
  // 248/252 — the outer panel HINGES at the strut station about its own
  // chord line, because the overhang's bending moment is reacted by nothing
  // but spar continuity through the station, and a planar inner bay has
  // none (the strut and the wires act AT the station, with no lever). That
  // is also the real aeroplane's load path: a braced spar is a bending
  // member everywhere and the truss relieves it. So a wired plane is built
  // as the cantilever box below and the interplane struts and wires go ON
  // it (block 3b) — the wires then carry a measured share of the lift
  // (GATE BIPLANE) rather than being the only thing between the wing and
  // the ground. DECLARED SIMPLIFICATION: the braced spar is modelled at
  // cantilever depth and cantilever cap stiffness; a lighter braced-spar
  // row (spruce I-beam sized for the braced case) is owed.

  // BIPLANE-SIZING (2026-11-09, the user: "go ahead with the biplane wing sizing pass"; the owed braced-spar row above).
  // THE BRACED SPAR'S MASS. The wing class's linear density was fitted on the Cub's spar: a strut monoplane carrying the
  // whole lift, its worst moment the overhang's (0.45 of the semispan, w a^2 / 2 = 0.101 w s^2). A wired plane carries its
  // SHARE of the lift (its area's) and its worst moment is the larger of its own overhang beyond the interplane station
  // (a^2 / 2) and its bay between the root and that station (b^2 / 8, the wires and the strut its supports). Its spar caps
  // bill (that moment over the Cub-like monoplane's) ^ 2/3 - a section of similar shape sized to its moment - between
  // GEN_RULES.trussSparK's floor and 1. The stiffness stays the cantilever lattice's (GATE BIPLANE flies it).
  // ...AND ITS BOX IS A STAND-IN: the cantilever box below gives the planar two-spar wing the depth its real spar has
  // inside its own section - the lower caps and the webs are not a second spar - and its lower plan diagonals repeat the
  // drag bracing the upper plane's diagonals already bill. On a CLOTH wing (a skinned wing's webs are its skin, boxWebK)
  // the box's members bill GEN_RULES.trussBoxK of their density: the compression ribs' and the fittings' share.
  const TRK = R.trussSparK || [0.35, 1];
  let sparK = 1;
  if (trussHere) {
    const Sw0 = (S.geom.planes || []).reduce((t, p) => t + (p.Sw || 0), 0);
    const phi = Sw0 > 0 && G.Sw > 0 ? G.Sw / Sw0 : 0.5;
    const s0 = G.semi, a = Math.max(0, s0 - zIP), b = Math.max(0, zIP - zRoot);
    const Mk = phi * Math.max(a * a / 2, b * b / 8), Mref = 0.10125 * s0 * s0;
    sparK = Math.min(TRK[1], Math.max(TRK[0], CORE_MATH.pow(Mk / Mref, 2 / 3)));
  }
  const SPAR = sparK < 1 ? { massK: sparK } : undefined;
  // UL-WING (the user 9 Nov: "we overestimate the wing weight by a factor 2 ... that's the kind of wing we should support
  // easy"): a surface row may say how much of a member's density its STAND-INS bill - the strut fan's hidden members (the
  // two drawn lift struts stay whole) and the wing plan's drag diagonals and rib members (a real tube-and-cable wing's are
  // compression tubes and drag wires, not spar caps). `standInK` on the row; absent = 1, every row but the ultralight's
  const MWk = genSurfMaterial(S, 'wing', k), SIK = MWk && MWk.standInK > 0 && MWk.standInK < 1 ? MWk.standInK : 1;
  const STAND = SIK < 1 ? { massK: SIK } : undefined;
  // WS-524 (Deform 23 Dec, A0's go): A COMPOSITE WING'S SHEAR IS ITS SKIN. The wing plan's ribs and drag diagonals stand
  // in for the shear the moulded skin carries - and the skin is billed (cover). On a row that says so (skinShear: glass,
  // carbon) they bill as the box's webs do (GEN_RULES.boxWebK); their section stays the class's (bm.A's floor), so the
  // strength is kept. Measured (W4 deform-w4-ls4mass): the LS4's wing 59 % of its empty (real ~40-45 %), the chordwise
  // members 49 kg beside 41.5 kg of skin; its empty 292 kg against the real 238
  const CHORD = { ...(STAND || {}), chord: true };
  const boxCloth = trussHere && !(GEN_SURF_MATERIALS && genSurfMaterial(S, 'wing', k).coverGauged);
  const boxK = R.trussBoxK == null ? 1 : R.trussBoxK;
  const TBOX = boxCloth && boxK !== 1 ? { massK: boxK } : undefined, TWEB = boxCloth && boxK !== 1 ? { web: true, massK: boxK } : null;
  sparKs[k] = sparK;
  // is this the UPPER plane of the pair (the box caps go on the far side)
  const upperHere = !S.biplane || S.wings.length < 2
    || (k === 0 ? yOfPlane(S.wings[0]) >= yOfPlane(S.wings[1])
                : yOfPlane(S.wings[1]) > yOfPlane(S.wings[0]));
  // the planform, tip bow included. One function, so the ribs, the covering,
  // the strips and the outline cannot disagree about where the wing is —
  // G140: and that one function is genPlanLaw's, shared with resolveSpec's
  // area/MAC/bow derivation, so the sheet and the structure agree too.
  const LAW = genPlanLaw(w, zRoot, G.semi);
  // structural chord (box depth reads this); an elliptic wing's box keeps a
  // depth to the tip rib (LAW.cBox) where its drawn chord closes to the tip
  const linC = LAW.cBox || LAW.cAt;
  const chordAt = z => {
    if (!(w.tipR > 1e-6) || z <= w.tipZ) return LAW.cAt(Math.min(z, G.semi));
    const u = Math.min(1, (z - w.tipZ) / w.tipR);
    return w.tipC * Math.sqrt(Math.max(0, 1 - u * u));
  };
  const sparFront = R.sparFront, sparRear = R.sparRear;
  // G2044: the drawn section's lower ordinate (chord fractions; genWingInto lofts this plane's NACA on the spar nodes)
  const AFk = typeof genAfEval === 'function' ? genAfEval(w.naca) : null;
  const loAt = xs => AFk ? AFk.lo(xs)[1] : 0;
  const sparSpacing = (sparRear - sparFront) * w.chord;
  const xF = w.xLE + sparFront * w.chord, xR = w.xLE + sparRear * w.chord;
  // THE SECTION WALK: both spars move together with the station's own
  // fore/aft offset — the legacy tan(sweep) line verbatim when the station
  // fields are null, the piecewise root->crank->tip walk when set. Measured
  // from the root either way, so the root rib, the strut anchor and the
  // carry-through stay exactly where they were.
  const xFat = z => xF + LAW.xoff(z);
  const xRat = z => xR + LAW.xoff(z);
  const dih = Math.tan(w.dihedral * D);
  const incAt = z => (w.incidence - w.washout * (z - zRoot) / Math.max(1e-6, G.semi - zRoot)) * D;
  // WHERE THE WING MEETS THE FUSELAGE. High sits on the top longerons, low
  // under the floor, mid through the cabin. `attach` is which longeron pair
  // carries it and `oppose` is the one the strut or the depth tie reaches to —
  // the strut on a low wing goes UP, not down.
  const POS = { high: 1, mid: 0.5, low: 0, parasol: 1 }[w.position] ?? 1;
  // G266.1: THE DRAWN HEIGHT WINS. The wing layer anchors the drawn wing on
  // the cage's own band (deck / waist / belly), and the join reads that
  // anchor back as `yRoot` exactly as it reads `xLE` — so the frame's spar
  // is where the drawn spar is. Measured before this on the user's low-wing
  // twin boom: the rule put the wing 0.10 m UNDER the keel, the drawing had
  // it 0.31 m above — 0.41 m apart, and the booms rooted on the frame's
  // wing flew 0.41 m under the drawn tubes whatever their own geometry did.
  const wingY0 = w.yRoot != null ? w.yRoot : cab.h * POS
    + (cabH > 0 ? cabH : R.wingStandoff * (POS >= 0.75 ? 1 : POS <= 0.25 ? -1 : 0));
  const attachHi = POS >= 0.5, attachTag = attachHi ? 'T' : 'B';
  const opposeTag = attachHi ? 'B' : 'T';
  // a strut is only a brace if its anchor is far enough from the wing — see
  // GEN_RULES.strutMinOffset. Otherwise build the box instead.
  // (STRUT-AXLE: a foot on the main axle stands that far under the wing - the axle's height is the brace's, not the
  // longeron's: a mid wing's struts to the axle are a real brace where struts to its own lower longeron are not)
  const strutOffset = STRUT_AXLE && k === 0 ? Math.abs(wingY0 - S.gear.y) : Math.abs(wingY0 - (attachHi ? 0 : cab.h));
  // G140: A CRANKED WING CAN BE STRUT-BRACED — WHEN THE STRUT LANDS ON THE
  // CRANK. The 2026-08-11 exclusion stays true for what it measured: a fan
  // reaching PAST the crank read 22.95 deg @200 N.m at 1.34x (the worst
  // corner in the configuration space), and extending it re-rigged the
  // aeroelastics of strip-force nodes (rule 10) until the aeroplane stopped
  // completing a circuit. Nothing reaches past the crank now: the crank
  // station IS the strut station (the user's ruling — "constrain the crank
  // point to the strut if there's one, free if not"), the fan braces the
  // inner panel only, and the OUTER panel gets the cantilever box from the
  // crank outward — which is the C172's own construction, crank at the
  // strut. An uncranked strutted wing is byte-identical to before; a
  // cranked cantilever keeps its full box; the hybrid is measured by GATE
  // FLEX's new row, and the panel reports `strut + boxed outer` so the
  // construction is never silent.
  const useStrut = w.strut && strutOffset >= R.strutMinOffset;
  // dihedral is piecewise across the crank: flat (or shallow) inboard, steeper
  // outboard. Without a crank both halves use the same angle and this is the
  // straight line it always was.
  const dihOut = Math.tan((w.dihedralOut == null ? w.dihedral : w.dihedralOut) * D);
  // THE SECOND PLANE'S OWN NUDGE (biplane audit, 2026-09-21). S.place.wingDy
  // is wings[0].place.dy under its flat name, and every plane read it — so
  // wings[1].place.dy (the editor's `up / down` on the second plane, written
  // by the join since G185) moved nothing. Plane 0 keeps the flat name (to
  // the bit); a later plane reads its own record.
  const planeDy = k === 0 ? S.place.wingDy : ((w.place && w.place.dy) || 0);
  const yF = z => {
    const base = wingY0 + planeDy;
    if (zCrank <= 0 || z <= zCrank) return base + (z - zRoot) * dih;
    return base + (zCrank - zRoot) * dih + (z - zCrank) * dihOut;
  };
  const wf = { L: null, R: null };
  const sftFoot = { L: null, R: null };                  // WS-122: each side's A-post strut foot, for the carry-through
  let iStrutK = 0;
  const mkWing = (s) => {
    // The wing owns its spar roots. They USED to be two fuselage frame nodes,
    // which is why the wing could not move: shifting it aft left the root on
    // the old frame while the outboard stations walked away from it. Now the
    // roots are the wing's own, and the loads go into the fuselage through a
    // carry-through that re-attaches to whichever frames straddle them.
    const rootF = N(xF, yF(zRoot), s * zRoot, 'WF');
    const rootR = N(xR, yF(zRoot) - sparSpacing * Math.tan(incAt(zRoot)), s * zRoot, 'WR');
    B(rootF, rootR, 'wing');                             // root rib
    // the strut braces from the longeron OPPOSITE the wing: down from a high
    // wing, up from a low one. Rule 1's barrier is the offset, not the direction
    const sd = s > 0 ? 'R' : 'L';
    // G59.2: THE LIFT STRUT LANDS ON THE CABIN LONGERON (user: "the truss
    // should get onto the main longerons of the cabin, at the bottom for
    // high wing, and at the top for low wings"). `nearestRing` alone could
    // pick a station AFT of the cabin — on a measured boom those rings are
    // already tapering, so the strut foot came out 0.23 m inboard and
    // 0.19 m above the cabin's own corner: hanging in air, attached to a
    // former instead of the structure. A lift strut is a primary member and
    // lands on the cabin box; clamp it to the last full-section ring.
    // STRICTLY forward of boxRear: since G54.3 the ring AT the box end
    // takes the measured profile's first row — the PAX PILLAR section,
    // which is already narrower and higher than the cabin. That is right
    // for the skin and wrong for a strut foot, and it is what put the
    // foot 0.23 m inboard of the cabin side. The cabin rings keep the
    // full cab.halfW section; land on the aft-most of those.
    const iBox = (() => {
      let r = 0;
      ST.forEach((s, i) => { if (s.x < boxRear - 0.01) r = i; });
      return r;
    })();
    // PILLAR-ANCHORS (P4): a PICKED pillar (S.bracing.strutAt, its ring's station, the join's) roots the strut on
    // that ring - the C pillar's included, the box clamp being the auto rule's; absent, the rule above, unchanged
    const strutAt = S.bracing && S.bracing.strutAt != null ? +S.bracing.strutAt : null;
    const iStrutRing = strutAt != null && isFinite(strutAt) ? nearestRing(strutAt) : Math.min(nearestRing(xF), iBox);
    let strutRoot = F[iStrutRing][opposeTag + sd];
    // A-POST STRUT (16 Nov, the 172, the user: "the anchor of the strut on the body should be at the base of the cabin
    // pillar ... that has the windscreen ... a very valid place to put a strut"): S.bracing.strutFoot (metres aft of the
    // firewall - the join writes the A post's station when the strut is picked onto it) stands the foot at its own
    // station on the lower longeron - a node between the two rings around it, tied to both and to the upper longeron
    // of the aft one (stand-ins: no mass, the longeron already bills its tube). Absent: the ring, as always
    const SFT = S.bracing && S.bracing.strutFoot > 0 ? +S.bracing.strutFoot : 0;
    if (SFT > 0) {
      let i0 = 0;
      ST.forEach((s2, i) => { if (s2.x <= SFT) i0 = i; });
      const i1 = Math.min(ST.length - 1, i0 + 1), la = F[i0][opposeTag + sd], lb = F[i1][opposeTag + sd];
      const tt = ST[i1].x > ST[i0].x ? Math.max(0, Math.min(1, (SFT - ST[i0].x) / (ST[i1].x - ST[i0].x))) : 0;
      if (tt < 0.03) strutRoot = la;
      else if (tt > 0.97) strutRoot = lb;
      else {
        const pa = P[la], pb = P[lb];
        const nf = N(pa[0] + (pb[0] - pa[0]) * tt, pa[1] + (pb[1] - pa[1]) * tt, pa[2] + (pb[2] - pa[2]) * tt, 'SFT' + sd);
        const up = F[i1][(opposeTag === 'B' ? 'T' : 'B') + sd];
        B(nf, la, 'fus', false, 'inner', false, { noMass: true });
        B(nf, lb, 'fus', false, 'inner', false, { noMass: true });
        if (up != null) B(nf, up, 'fus', false, 'inner', false, { noMass: true });
        strutRoot = nf;
        sftFoot[sd] = { nf, i1 };
        // WS-610a: A FOOT OF ITS OWN IS A FITTING OF ITS OWN (bracing.strutFit: a mid pillar, the main gear's station, a free
        // station - the A post's foot keeps the stand-ins above, massless, the bytes it built). Where no ring stands, the
        // generator puts real structure there: the local frame stub (the tie up the side to the upper longeron) and the
        // lug fitting, billed at the node - GEN_RULES-free 0.45 kg a side (INFERRED: a 4130 lug and doubler ~0.2 kg, a
        // 25 x 1 mm alloy stub ~0.6 m at 0.2 kg/m plus its clips). On a ring (tt at either end) the ring is the structure
        if (S.bracing.strutFit) pt(nf, 0.45);
      }
    }
    if (STRUT_AXLE && k === 0 && !cabane && !hangK) strutRoot = axlePre()[s > 0 ? 1 : 0];   // STRUT-AXLE: the foot on the axle
    // WS-122 (30 Nov, the user on the T-RUEX: "the bending of its wing ... far too much ... the wingtips move like 30 cm"):
    // A STRUT FOOT IS BRACED ACROSS THE FLOOR. The three ties above all lie in the side wall (two ALONG the longeron, one
    // up the frame), so the strut's outboard pull - ~0.8 of its tension - had no member to go into: the rank stays full
    // (the strut fan closes it) but the load went round the fan in self-cancelling pairs, a soft, non-linear path.
    // Measured on the T-RUEX (static 1 g, WS-122 notes): the tip 32 cm under the jig parked, 93 cm up from there at
    // 1 g, (2g-park)/(1g-park) 1.20. A real 172's strut fittings are tied by the carry-through under the floor: once
    // both feet stand, a cross tube joins them and each foot takes a floor diagonal to the OTHER side's longeron at its
    // aft ring (the cross alone still lets the pair slide sideways together: 13.7 cm, 1.19). With both: 4.8 cm, 1.90 -
    // the C172-alike's ring-node foot reads 4.0 / 1.82. Stand-ins like the ties above (no mass). Only a foot that IS the
    // strut's root (the axle rule above takes it away) and only where both sides have one: a card without
    // bracing.strutFoot builds the bytes it did. GATE WINGFLEX lints every strut foot braced in three directions
    if (sftFoot[sd] && strutRoot !== sftFoot[sd].nf) sftFoot[sd] = null;
    const sdO = s > 0 ? 'L' : 'R';
    if (sftFoot[sd] && sftFoot[sdO]) {
      const fA = sftFoot[sd], fB = sftFoot[sdO];
      B(fA.nf, fB.nf, 'fus', false, 'inner', false, { noMass: true });
      const dA = F[fB.i1][opposeTag + sdO], dB = F[fA.i1][opposeTag + sd];
      if (dA != null) B(fA.nf, dA, 'fus', false, 'inner', false, { noMass: true });
      if (dB != null) B(fB.nf, dB, 'fus', false, 'inner', false, { noMass: true });
    }
    const side = attachTag + sd, other = attachTag + (s > 0 ? 'L' : 'R');
    // rule 3, box depth through the root: front and rear spars land on
    // DIFFERENT frames wherever the geometry allows, so the biggest moment in
    // the aeroplane has a couple arm instead of passing through a point.
    // The NEAREST frame matters as much as the straddling pair. straddle()
    // has a dead band, so a root sitting almost exactly over a frame gets the
    // two frames either SIDE of it and no direct tie to the one underneath —
    // the wing then hangs on long diagonals, is soft in torsion, and folds
    // through under full-deflection abuse at ~1% strain. That is rule 1's
    // snap-through, and it cost a red STRESS gate to find.
    const lo = opposeTag + sd;
    for (const [nd, x] of [[rootF, xF], [rootR, xR]]) {
      if (hangK) continue;                               // (the hanging nacelle: the mast, 3d, carries the wing)
      const [iA, iB] = straddle(x), iN = nearestRing(x);
      const rings = [...new Set([iN, iA, iB])];
      if (!cabane) for (const i of rings) B(nd, F[i][side], 'wing');
      else if (cabPy) {
        // (THE HUB'S PYLON placed - S.bracing.cabPyAt / cabPyLen: the truss stands on the rings under the pylon's own
        // chord - its two ends' straddling pairs and the ring nearest its middle - not under each spar; absent, as ever)
        const BRp = S.bracing || {};
        if (BRp.cabPyAt != null || BRp.cabPyLen != null) {
          const pc = w.xLE + (BRp.cabPyAt != null ? BRp.cabPyAt : 0.40) * w.chord, ph = 0.5 * Math.max(0.30, (BRp.cabPyLen != null ? BRp.cabPyLen : 0.55) * w.chord);
          rings.length = 0;
          for (const i of new Set([nearestRing(pc), ...straddle(pc - ph), ...straddle(pc + ph)])) rings.push(i);
        }
        // HULL-B78: THE PYLON's TRUSS - each root node to a base node on the roof's centreline at the same half-width
        // (each ring's own, tied across to its top longerons and to its mirror): posts and diagonals fore / aft, all
        // inside the fairing, so undrawn ('inner'); the fairing's own skin (~1.5 kg/m2 over its two faces, INFERRED)
        for (const i of rings) {
          const key = i + '_' + s;
          if (!cabPyBase.has(key)) {
            const yR = Math.max(P[F[i].TL][1], P[F[i].TR][1]), b = N(ST[i].x, yR, s * CABPY_HW, 'CPB');
            B(b, F[i].TL, 'cabane', false, 'inner'); B(b, F[i].TR, 'cabane', false, 'inner');
            const m = cabPyBase.get(i + '_' + (-s)); if (m != null) B(b, m, 'cabane', false, 'inner');
            // PYLON-FOOT (Deform's certificate lookup, 13 Nov): a base sits ON its ring's top cross line, so its ties
            // (both top longerons, its mirror) are one straight line; a base under ONE root has a single strut up, and the
            // plane they span leaves a direction with no member at all - the certificate's static solve filled it with
            // 1e8-4e8 N (the Petrel's cabane in every flight case). Each base is also tied fore and aft along the roof,
            // to the neighbouring rings' top longeron on its side (the pylon's own longerons, inside the fairing)
            const topSd = s > 0 ? 'TR' : 'TL';
            // (massless: the fairing's own skin and the pylon's frame are billed above - these stand for its stiffness)
            for (const j of [i - 1, i + 1]) if (F[j] && F[j][topSd] != null) B(b, F[j][topSd], 'cabane', false, 'inner', undefined, { noMass: true });
            pt(b, 1.5 * 2 * Math.max(0.1, P[nd][1] - yR) * 0.3);
            cabPyBase.set(key, b);
          }
          B(nd, cabPyBase.get(key), 'cabane', false, 'inner');
        }
      } else {
        // G185: THE CABANE IS THESE MEMBERS, IN OPEN AIR. On a plane a cabane
        // height above the roof the root ties to the top longerons are not
        // hidden under the fabric — they are the struts you see, so they are
        // drawn (G117: WYSIWYG) and carry the steel class. Which are drawn
        // is the drawing selector bracing.cabane: 'N' = the post to the
        // nearest ring and one diagonal to the straddling ring (the third,
        // if any, stays inner); 'V' = the two straddling members, the post
        // inner. The structure is identical either way — the rigidity rank
        // is the proof — and no member is lumped: what is drawn is the
        // load path.
        const style = (S.bracing && S.bracing.cabane) === 'V' ? 'V' : 'N';
        const iD = iA !== iN ? iA : iB;
        for (const i of rings) {
          const drawn = style === 'N' ? (i === iN || i === iD) : (i === iA || i === iB);
          B(nd, F[i][side], 'cabane', drawn, drawn ? null : 'inner');
        }
      }
      B(nd, F[iN][lo], 'wing');                          // full depth: rule 3
      B(nd, F[iN][other], 'wing');                       // lateral shear path
    }
    const WF = zs.map(z => N(xFat(z), yF(z), s * z, 'WF'));
    const WR = zs.map(z => N(xRat(z), yF(z) - sparSpacing * Math.tan(incAt(z)), s * z, 'WR'));
    const cF = [rootF, ...WF], cR = [rootR, ...WR];
    for (let i = 0; i < zs.length; i++) {
      B(cF[i], cF[i + 1], 'wing', 0, 0, 0, SPAR); B(cR[i], cR[i + 1], 'wing', 0, 0, 0, SPAR);   // the spars (BIPLANE-SIZING)
      B(cF[i + 1], cR[i + 1], 'wing', 0, 0, 0, CHORD);         // rib (UL-WING: a stand-in's share on the ultralight row)
      // rule 4 again: the wing plan bay is a quad and gets its diagonals
      B(cF[i], cR[i + 1], 'wing', 0, 0, 0, CHORD); B(cR[i], cF[i + 1], 'wing', 0, 0, 0, CHORD);
      const zi = i === 0 ? zRoot : zs[i - 1], zo = zs[i];
      cover(1.9 * (zo - zi) * 0.5 * (chordAt(zi) + chordAt(zo)),
            [cF[i], cF[i + 1], cR[i], cR[i + 1]]);
      // ribs: one every 0.4 m of span, spruce/ply, hung on the two spars
      const nRib = Math.max(1, Math.round((zo - zi) / 0.4));
      const ribM = nRib * 0.5 * (chordAt(zi) + chordAt(zo)) * 0.30;
      pt(cF[i + 1], 0.5 * ribM); pt(cR[i + 1], 0.5 * ribM);
      // ...AND WHERE THEY ARE (G66). This loop has always known the rib
      // COUNT — it bills their mass — and thrown the stations away, so
      // anything that wanted to draw a rib tape had to guess: garage.js
      // carried GEN_RIBS = 13, which is right for the default Cub's
      // semispan and drifts on every other one. The pitch is the same 0.4 m
      // rule, read once, so the structure that pays for the ribs and the
      // surface that shows them cannot disagree.
      for (let k = 1; k <= nRib; k++) ribZ.push(zi + (zo - zi) * k / nRib);
    }
    let cFB = null, cRB = null;
    sec('bracing');
    // THE BOX'S WEBS ARE THE SKIN (PERF STUDY chantier 1, 2026-09-15). The
    // torsion box below is a lattice standing in for a two-spar box: its
    // caps are spar caps and weigh as such, but its webs, rib posts and
    // shear diagonals are, on a SKINNED wing (ply, sheet, laminate — the
    // rows whose cover is gauged), the very skin the cover row already
    // bills. Billed at the cap's density they doubled the RV-alike's wing
    // (bracing 52 kg on a cantilever, a 173 kg wing against the type's
    // 70). `web` members are billed at GEN_RULES.boxWebK of their density
    // when the billing material is skinned; a fabric wing's drag bracing
    // is real and stays at 1. Stiffness is untouched.
    const WEB = { web: true };
    // G140: where the visible strut lands. Uncranked: the first interior
    // station, exactly as always. Cranked: THE CRANK — the crank station is
    // the strut station now (zCrank was inserted into zs, so it is findable
    // by value), which is what keeps every brace member inboard of the break.
    // G153: a crank station that cannot be found is a BUG, not a root strut.
    // `Math.max(0, findIndex(...))` turned the -1 into station 0 — the
    // CENTRELINE — so a float mismatch in the 1e-9 compare would silently root
    // both lift struts at the fuselage and draw a plausible aeroplane with its
    // bracing attached to nothing. Latent today (zCrank is inserted into zs by
    // value, so it is always found), and latent is exactly when to fix it.
    // The honest fallback is the UNCRANKED rule: the first interior station,
    // which is where the strut goes on a wing with no break.
    const iCrank = zCrank > 0
      ? zs.findIndex(z2 => Math.abs(z2 - zCrank) < 1e-9) : -1;
    const iIP = zIP > 0 ? zs.findIndex(z2 => Math.abs(z2 - zIP) < 1e-9) : -1;
    const iStrut = iCrank >= 0 ? iCrank : (WF.length > 1 ? 1 : 0);
    // G185: on a biplane the station the truss reads is the interplane one
    iStrutK = iIP >= 0 ? iIP : iStrut;
    if (useStrut && !trussHere) {
      // rule 1: SPAR BOX ALWAYS. This wing has no full-depth box, so the
      // barrier against snap-through fold is the strut anchor a full cabin
      // height below the wing — the Cub geometry, and the only reason a
      // planar two-spar wing survives at all.
      // The two members to the strut station are the REAL lift struts and are
      // the only ones drawn; the rest of the fan is the lumped stand-in for a
      // spar box this planar wing does not have, so it lives under the fabric.
      // T2.3 (83): ONE strut (bracing.struts 1) draws only the front member;
      // the rear one stays as a hidden fan member, so the truss the physics
      // flies is the same aeroplane — the drawing is what changes
      // STRUT-OPTIONS (2026-11-10, the user on the Ruckus and the Cub: "an option so that these are simply tubes ...
      // from the middle of the truss, you got another half one going back towards the cabin ... we model this little
      // one as well"). Neither option touches a build without its row: no `section`, no `jury` -> the two lines as
      // they always were.
      const SOPT = genStrutOpts(S);
      // THE DRAG ACTS WHERE THE STRUTS ARE (REAL-FIGURES' finding on the first cut, 10 Nov: billed on the body's
      // axial row it acted at the cabin ring's blob, well aft of the CG on a rod-boom ultralight, and weathercocked
      // the Ruckus - SM 7.6 -> 17.1 %, the spiral 12.6 s -> a 4.5 s fail). The blob's four nodes are the strut's
      // foot and its wing end(s): their mean is the drawn strut's (or the V pair's) middle, on this side, so each
      // side's drag reads its own air (a yaw rate drags the advancing side's harder: the damping a real strut gives)
      if (SOPT.round || SOPT.jury)
        strutDragRefs.push((S.bracing && S.bracing.struts) === 1
          ? [strutRoot, WF[iStrut], strutRoot, WF[iStrut]]
          : [strutRoot, WF[iStrut], strutRoot, WR[iStrut]]);
      if (!SOPT.jury) {
        B(strutRoot, WF[iStrut], 'wing', true, 0, 0, SOPT.lift || undefined);
        B(strutRoot, WR[iStrut], 'wing', (S.bracing && S.bracing.struts) !== 1, 0, 0, SOPT.lift || undefined);
      } else {
        // THE JURY STRUT. A clamp node on each lift strut at GEN_STRUT_OPT.juryAt of its length from the foot; the
        // strut is the two halves either side of it, each at TWICE the class k so the pair in series is the one
        // strut's axial spring it was (30_solver: F = k dL, a member's k does not scale with its length), and
        // their masses sum to the whole strut's (half L each). From the clamp:
        //   'wing'   the J-3 / PA-18 arrangement: a short strut UP to the wing's spar at the station nearest the
        //            clamp, inboard of the lift strut's own (the front clamp to the front spar, the rear to the rear);
        //   'cabin'  the Ruckus's (the user: "going back towards the cabin"): a strut AFT and in to the fuselage's
        //            wing-side longeron one ring behind the strut's foot.
        // A clamp on a straight strut with one brace off it is a hinge (two directions at the node), so the pair's
        // clamps are joined by a HIDDEN fore-and-aft tie and a diagonal, massless: the jury fitting's own stiffness
        // across the pair (GATE GEN's rank test is the proof they are needed and enough: GATE STRUTOPT). On a single strut (bracing.struts 1) the
        // rear member is still in the truss, hidden, and so are its halves, its jury and the tie.
        const tops = [WF[iStrut], WR[iStrut]], spars = [cF, cR];
        const drawn = [true, (S.bracing && S.bracing.struts) !== 1];
        const f = GEN_STRUT_OPT.juryAt, rp = P[strutRoot];
        const iTo = SOPT.jury === 'cabin' ? Math.min(F.length - 1, iStrutRing + 1) : -1;
        const zMid = Math.abs(rp[2]) + f * (Math.abs(P[tops[0]][2]) - Math.abs(rp[2]));
        let jSt = 0;                                  // the spar station nearest the clamp, inboard of the strut's
        for (let j = 0; j <= iStrut; j++)
          if (Math.abs(Math.abs(P[cF[j]][2]) - zMid) < Math.abs(Math.abs(P[cF[jSt]][2]) - zMid)) jSt = j;
        const mids = [];
        for (let m = 0; m < 2; m++) {
          const tp = P[tops[m]];
          const md = N(rp[0] + f * (tp[0] - rp[0]), rp[1] + f * (tp[1] - rp[1]), rp[2] + f * (tp[2] - rp[2]), 'JS');
          mids.push(md);
          const HALF = { kx: 2, strut: 'half', ...(SOPT.round ? { round: true } : {}) };
          B(strutRoot, md, 'wing', drawn[m], 0, 0, HALF);
          B(md, tops[m], 'wing', drawn[m], 0, 0, HALF);
          const to = SOPT.jury === 'cabin' ? F[iTo][side] : spars[m][jSt];
          // (a hidden jury - the single strut's rear - is massless: it stands for the clamp's stiffness, not for a tube)
          B(md, to, 'wing', drawn[m], 0, 0, { strut: 'jury', ...(drawn[m] ? { massK: GEN_STRUT_OPT.juryMassK } : { noMass: true }),
                                              ...(SOPT.round ? { round: true } : {}) });
        }
        B(mids[0], mids[1], 'wing', 0, 0, 0, { strut: 'tie', noMass: true });
        // ...and its diagonal, the front clamp to the rear strut's wing end: two clamps on two straight struts are six
        // freedoms, held by the two struts, the two juries and the tie - five; the diagonal is the sixth (the rank
        // test's 3n - 6 found the hinge without it)
        B(mids[0], tops[1], 'wing', 0, 0, 0, { strut: 'tie', noMass: true });
      }
      // fan ends: station 0 always; the TIP pair only where the fan may
      // reach it — an uncranked wing (byte-identical emissions). On a
      // cranked wing nothing reaches past the crank; the outer panel's
      // stiffness is the box below.
      const ends = zCrank > 0
        // ...and when the crank IS station 0, the real struts already hold
        // it — a second pair would be the double-stiffness shape again
        ? (iStrut === 0 ? [] : [WF[0], WR[0]])
        : [WF[0], WR[0], WF[WF.length - 1], WR[WR.length - 1]];
      for (const t of ends)
        B(strutRoot, t, 'wing', 0, 0, 0, STAND);                // (UL-WING: the fan, a stand-in)
      // ...AND EVERY STATION IN BETWEEN (2026-08-11, GATE FLEX matrix).
      // The four lines above reach exactly three stations: 0, mid=1 and the
      // last. `wing.panels` is a PLAYER SLIDER clamped 2..5, so at 4 panels the
      // fan skips station 2 and at 5 panels it skips 2 AND 3 — those stations
      // hang between fan members on a planar two-spar wing with no box, which
      // is rule 1 with the barrier removed. Measured (static antisymmetric tip
      // couple, deg @200 N.m / doubling ratio, span 13 chord 1.6):
      //     panels 2   2.38   1.98x      panels 4   21.41   *** 1.56x
      //     panels 3   3.84   1.97x      panels 5   28.73   *** 1.46x
      // A doubling ratio under 2 means it stiffened geometrically on the way,
      // i.e. it started near a MECHANISM — and the rank test cannot see it,
      // because the framework is infinitesimally rigid the whole time. This is
      // the chinook wing's defect exactly (16.4 deg at 1.50x, cured the same
      // way), and it was reachable from the panel by moving one slider.
      // Appended rather than folded into the loop above so the emission ORDER
      // of the existing members is untouched: at panels <= 3 this adds nothing
      // and the whole battery stays bit-identical.
      // Known, left alone: at panels 2, `mid` and `WF.length-1` are the SAME
      // station, so those four lines emit that pair twice — a duplicated beam
      // is double stiffness. It measures linear and stiff, and unpicking it
      // would move panels-2 geometry in a commit about panels 4 and 5.
      // INBOARD OF THE CRANK ONLY. A lift strut reaches the straight inner
      // panel; it does not climb the outer panel of a cranked wing, and
      // pretending otherwise is not a modelling shortcut but a different
      // aeroplane. Measured: the jodel-crank preset (crankAt 0.45, dihedralOut
      // 14) flew a circuit before this block and did NOT after, because a stiff
      // member from the pod bottom to a station 14 deg up the outer panel
      // re-rigs the aeroelastics of nodes that carry strip force — rule 10's
      // "wires that anchor to strip-force-carrying nodes re-rig the
      // aeroelastics". zCrank is 0 when there is no crank, so a straight wing
      // gets every interior station, which is the case this block exists for.
      for (let i = 2; i < WF.length - 1; i++) {
        if (zCrank && zs[i] > zCrank + 1e-9) continue;
        // G140: the crank station already carries the REAL struts — a fan
        // pair on top would be the panels-2 double-stiffness case, chosen
        if (zCrank && i === iStrut) continue;
        B(strutRoot, WF[i], 'wing', 0, 0, 0, STAND); B(strutRoot, WR[i], 'wing', 0, 0, 0, STAND);
      }
      // G140: THE OUTER PANEL OF A CRANKED STRUTTED WING IS A BOX — the
      // C172's construction: strut to the crank joint, cantilever box from
      // the crank out. Same members as the full cantilever box below, built
      // over the outer stations only; its root moment lands on the crank
      // station, where the strut and the inner spars react it. No fuselage
      // carry-through — that is the root box's own line, and this box's
      // root is the crank.
      if (zCrank > 0 && iStrut + 1 < cF.length - 0) {
        const depth = z => R.sparBoxDepth * linC(z);
        const zAll = [zRoot, ...zs];
        const bs = iStrut + 1;              // cF/zAll index of the crank
        // (G2044: its standoff under the drawn section - the NACA lower ordinate at the spar xs, on the drawn chord)
        const mkLower = (up, z, dx, xs) =>
          SO(N(dx, nodes[up].p[1] - depth(z), s * z, 'WB'), depth(z) + loAt(xs) * chordAt(z));
        cFB = []; cRB = [];
        for (let i = bs; i < zAll.length; i++) {
          const z = zAll[i];
          cFB[i] = mkLower(cF[i], z, xFat(z), sparFront);
          cRB[i] = mkLower(cR[i], z, xRat(z), sparRear);
          B(cF[i], cFB[i], 'wing', 0, 0, 0, WEB); B(cR[i], cRB[i], 'wing', 0, 0, 0, WEB);
          B(cFB[i], cRB[i], 'wing', 0, 0, 0, WEB);
          B(cF[i], cRB[i], 'wing', 0, 0, 0, WEB); B(cR[i], cFB[i], 'wing', 0, 0, 0, WEB);
        }
        for (let i = bs; i < zAll.length - 1; i++) {
          B(cFB[i], cFB[i+1], 'wing'); B(cRB[i], cRB[i+1], 'wing');
          B(cFB[i], cRB[i+1], 'wing', 0, 0, 0, WEB); B(cRB[i], cFB[i+1], 'wing', 0, 0, 0, WEB);
          B(cF[i], cFB[i+1], 'wing', 0, 0, 0, WEB); B(cFB[i], cF[i+1], 'wing', 0, 0, 0, WEB);
          B(cR[i], cRB[i+1], 'wing', 0, 0, 0, WEB); B(cRB[i], cR[i+1], 'wing', 0, 0, 0, WEB);
        }
        // THE STRUT IS THE LOWER CHORD (G140, measured before this pair
        // existed): the box's lower caps END at the crank, so the outer
        // panel's bending moment had no couple arm inboard — the joint was
        // a HINGE, the tip folded 2.4 m up in flight, and the aeroplane
        // hovered at 1 m at full throttle while the static TORSION probe
        // read a healthy 1.81x (bending, not twist — the instrument that
        // catches this is the tip-lift, and GATE FLEX grew it). The real
        // C172 closes the path exactly here: outer lower-cap tension runs
        // into the STRUT at the crank and down to the fuselage. Two lumped
        // members under the fabric, like the fan they extend.
        B(strutRoot, cFB[bs], 'wing');
        B(strutRoot, cRB[bs], 'wing');
      }
    } else {
      // CANTILEVER: no strut, so rule 1 has to be paid for properly — a real
      // full-depth two-spar torsion box. Lower caps under both spars at every
      // station, webs, ribs and shear diagonals on all four faces. This is the
      // Jodel's construction; without it a planar fan folds (the drone did).
      // STRUCTURAL chord, not the aerodynamic outline. The tip bow is a light
      // fairing outboard of the spar box; the box itself does not taper to
      // nothing just because the planform is rounded. Using chordAt here drove
      // the box depth to zero at the tip and put a ZERO-LENGTH beam between the
      // upper and lower caps — the strain = Infinity trap from G2.3d, which
      // rule 1 says to remove geometrically rather than guard against.
      const depth = z => R.sparBoxDepth * linC(z);
      const zAll = [zRoot, ...zs];
      const mkLower = (up, z, dx, xs) => SO(N(dx, nodes[up].p[1] - depth(z), s * z, 'WB'), depth(z) + loAt(xs) * chordAt(z));
      cFB = []; cRB = [];
      for (let i = 0; i < zAll.length; i++) {
        const z = zAll[i];
        cFB.push(mkLower(cF[i], z, xFat(z), sparFront));
        cRB.push(mkLower(cR[i], z, xRat(z), sparRear));
        // station cell: webs down from each cap, lower rib, and its diagonals
        // (BIPLANE-SIZING: on a wired cloth plane the box is the spar's own depth - TWEB / TBOX bill trussBoxK)
        const WB_ = TWEB || WEB;
        B(cF[i], cFB[i], 'wing', 0, 0, 0, WB_); B(cR[i], cRB[i], 'wing', 0, 0, 0, WB_);
        B(cFB[i], cRB[i], 'wing', 0, 0, 0, WB_);
        B(cF[i], cRB[i], 'wing', 0, 0, 0, WB_); B(cR[i], cFB[i], 'wing', 0, 0, 0, WB_);
      }
      for (let i = 0; i < zs.length; i++) {
        const WB_ = TWEB || WEB;
        B(cFB[i], cFB[i+1], 'wing', 0, 0, 0, TBOX); B(cRB[i], cRB[i+1], 'wing', 0, 0, 0, TBOX);   // lower caps
        B(cFB[i], cRB[i+1], 'wing', 0, 0, 0, WB_); B(cRB[i], cFB[i+1], 'wing', 0, 0, 0, WB_);   // lower plan
        B(cF[i], cFB[i+1], 'wing', 0, 0, 0, WB_); B(cFB[i], cF[i+1], 'wing', 0, 0, 0, WB_);     // front web
        B(cR[i], cRB[i+1], 'wing', 0, 0, 0, WB_); B(cRB[i], cR[i+1], 'wing', 0, 0, 0, WB_);     // rear web
      }
      // and the box has to carry through the fuselage too, or the whole
      // bending moment still arrives at a point (rule 3)
      // (THE HANGING NACELLE, 3d: the box carries through the hub and down the mast, not into the cabin's rings)
      const [iA] = straddle(xF), iN = nearestRing(xF);
      if (!hangK) for (const i of [...new Set([iN, iA])]) {
        B(cFB[0], F[i][lo], 'wing'); B(cRB[0], F[i][lo], 'wing');
      }
    }
    sec('wings');
    // G140: the strut's LANDING rides out with the frame — the viewer's
    // two-end strut binding needs the exact nodes the beam runs between,
    // and guessing "station 1" over there is how the kink bug was born
    wf[s > 0 ? 'R' : 'L'] = { F: cF, R: cR, FB: cFB, RB: cRB, strutRoot,
                              strutF: useStrut && !trussHere ? WF[iStrut] : null,
                              strutR: useStrut && !trussHere ? WR[iStrut] : null };
  };
  mkWing(+1); mkWing(-1);
  // carry-through: the two spars run across the top of the cabin as one piece,
  // diagonals per rule 4. This is what makes the wing a wing rather than two
  // half-wings bolted to a fuselage.
  B(wf.L.F[0], wf.R.F[0], 'wing'); B(wf.L.R[0], wf.R.R[0], 'wing');
  B(wf.L.F[0], wf.R.R[0], 'wing'); B(wf.R.F[0], wf.L.R[0], 'wing');
  // G140 guard: only a box that REACHES THE ROOT carries through — the
  // hybrid's outer box (strut + boxed outer) starts at the crank, so its
  // FB array is sparse below the crank index and has nothing at [0]
  if (wf.L.FB && wf.L.FB[0] != null) {
    // a cantilever box that stops at the fuselage side is two half-boxes: the
    // lower caps have to run across as well, with their own shear diagonals
    B(wf.L.FB[0], wf.R.FB[0], 'wing'); B(wf.L.RB[0], wf.R.RB[0], 'wing');
    B(wf.L.FB[0], wf.R.RB[0], 'wing'); B(wf.R.FB[0], wf.L.RB[0], 'wing');
    B(wf.L.FB[0], wf.R.F[0], 'wing'); B(wf.R.FB[0], wf.L.F[0], 'wing');
  }
  // G274: the root bay's covering is what the centre construction leaves
  // of it (a half cut 62 %, 'removed' none — the user's ruling: physics,
  // not drawing only); the carry-through members above stay
  const ctrK = typeof genCentreSkin === 'function' ? genCentreSkin(w.centre) : 1;
  if (ctrK > 0) cover(1.9 * 2 * zRoot * w.chord * ctrK, [wf.L.F[0], wf.R.F[0], wf.L.R[0], wf.R.R[0]]);
  // G2828 (STOL-WING-2): THE STOL DEVICES WEIGH AND COST (60_gen_spec GEN_STOL.cost). Their own ledger row, 'stol';
  // each device's mass on the wing nodes it hangs on - the leading-edge ones shared over the front-spar nodes of
  // their span, a fence on the station nearest it, a plate or a drooped tip on the tip's two nodes, the droop's
  // linkage and the Fowler's tracks on the rear spar - so the CG, the inertia and the damage layer see them where
  // they are. Nothing on a wing without them: no row, no mass, the same bits.
  {
    const ST = (typeof genStolOf === 'function') ? genStolOf(w.stol) : null, TIPk = genTipOf(w) || {};
    if (ST || TIPk.plate || TIPk.droop) {
      sec('stol');
      const K = GEN_STOL.cost, zAt = [zRoot, ...zs];
      // mass `m` (per side) over the front (or rear) spar nodes inside [z0, z1]; the nearest one if none
      const spread = (row, z0, z1, m) => {
        if (!(m > 0)) return;
        for (const sd of ['L', 'R']) {
          const N = wf[sd][row], ids = [];
          zAt.forEach((z, i) => { if (z >= z0 - 1e-6 && z <= z1 + 1e-6 && N[i] != null) ids.push(N[i]); });
          if (!ids.length) { let b = 0; zAt.forEach((z, i) => { if (Math.abs(z - z0) < Math.abs(zAt[b] - z0)) b = i; }); if (N[b] != null) ids.push(N[b]); }
          for (const i of ids) pt(i, m / ids.length);
        }
      };
      const semi = G.semi, CTk = k === 0 ? S.controls : (w.controls || {});
      if (ST && ST.slat) { const span = ST.slatSpan * semi, R2 = K[ST.slat]; spread('F', semi - span, semi, R2.kgM * span); spend(2 * R2.perM * span); }
      if (ST && ST.vg) { spread('F', zRoot, semi, K.vg.kgM * (semi - zRoot)); spend(K.vg.kit); }
      if (ST && ST.cuff) { const span = ST.cuffSpan * semi; spread('F', semi - span, semi, K.cuff.kgM * span); spend(2 * K.cuff.perM * span); }
      if (ST && ST.fences) {
        const ail = CTk.aileron || { span: 0 };
        for (const zf of genStolFences(ST, semi, zRoot, (1 - ail.span) * semi, ail.span)) { spread('F', zf, zf, K.fence.kg); spend(2 * K.fence.each); }
      }
      if (ST && ST.droop > 0) { const ail = CTk.aileron || { span: 0 }; spread('R', (1 - ail.span) * semi, semi, 0.5 * K.droop.kg); spend(K.droop.kit); }
      if (ST && ST.grow && CTk.flap && GEN_FLAPS[CTk.flap.type] && GEN_FLAPS[CTk.flap.type].slide > 0) {
        const fs2 = (CTk.flap.span || 0) * semi; spread('R', zRoot, zRoot + fs2, K.grow.kgM * fs2); spend(2 * K.grow.perM * fs2);
      }
      if (TIPk.plate) { spread('F', semi, semi, 0.5 * K.plate.kg); spread('R', semi, semi, 0.5 * K.plate.kg); spend(2 * K.plate.each); }
      if (TIPk.droop) { spread('F', semi, semi, 0.5 * K.tipD.kg); spread('R', semi, semi, 0.5 * K.tipD.kg); spend(2 * K.tipD.each); }
      sec('wings');
    }
  }
  curPlane = 0;
  return { k, w, wf, zs, zRoot, zCrank, xF, xR, xFat, xRat, sparSpacing, chordAt, ell: !!LAW.ell,
           yF, incAt, ribZ, linC, useStrut, strutOffset, iStrut: iStrutK,
           semi: G.semi, sparFront, sparRear, cabane, cabH, wingY0,
           zIP, truss: trussHere, upper: upperHere,
           bracing: trussHere ? 'interplane truss'
                  : useStrut ? (w.crankAt > 0 ? 'strut + boxed outer' : 'strut')
                             : 'cantilever box' };
  };
  const planes = [buildPlane(0)];
  for (let k = 1; k < S.wings.length; k++) planes.push(buildPlane(k));
  // ---- 3b. THE INTERPLANE TRUSS (G185) ----------------------------------
  // Both planes exist now. Per side: the interplane strut between the two
  // station pairs ('N' = two posts and a diagonal, all drawn; 'I' = a blade,
  // drawn as its two posts, its shear path the one inner diagonal); the
  // wires — flying, lower root to upper station; landing, upper root to
  // lower station — tension-only and rigged (see B's opt). The truss
  // closes: quad root-station-station-root, its post, both its diagonals.
  if (planes.length > 1) {
    sec('bracing');
    const BR = S.bracing || {};
    const [pA, pB] = planes;
    const up = pA.wingY0 >= pB.wingY0 ? pA : pB, lo = up === pA ? pB : pA;
    const iU = up.iStrut + 1, iL = lo.iStrut + 1;      // cF index of the station
    const wopt = { tens: true, pre: R.wirePreStrain };
    for (const sd of ['L', 'R']) {
      const U = up.wf[sd], Lw = lo.wf[sd];
      const U1F = U.F[iU], U1R = U.R[iU], L1F = Lw.F[iL], L1R = Lw.R[iL];
      if (U1F == null || L1F == null || U1R == null || L1R == null) continue;
      if (BR.interplane === 'N') {
        B(U1F, L1F, 'interplane', true); B(U1R, L1R, 'interplane', true);
        B(U1F, L1R, 'interplane', true);
      } else if (BR.interplane === 'I') {
        B(U1F, L1F, 'interplane', true); B(U1R, L1R, 'interplane', true);
        B(U1F, L1R, 'interplane', false, 'inner');      // the blade's shear path
      }
      if (BR.wires && BR.wires !== 'none') {
        B(Lw.F[0], U1F, 'wire', true, null, false, wopt);      // flying
        B(Lw.R[0], U1R, 'wire', true, null, false, wopt);
        if (BR.wires === 'both') {
          B(U.F[0], L1F, 'wire', true, null, false, wopt);     // landing
          B(U.R[0], L1R, 'wire', true, null, false, wopt);
        }
      }
    }
    sec('wings');
  }
  // plane 0's record under the names every later block has always read
  const { wf, zs, zRoot, zCrank, xF, xR, xFat, xRat, sparSpacing, chordAt, yF,
          incAt, ribZ, linC, useStrut, strutOffset, sparFront, sparRear } = planes[0];
  const w = S.wing, G = S.geom;

  // ---- 3c. THE HUB'S REAR SOCKET (the Archaeopteryx study's stage 2, futureDesigns/archaeopteryx/CONFIG_STUDY.md;
  // the user, 11 Nov: "the centre section is the heart of the plane ... a rear socket for the rod to slot in") ----
  // fuselage.rodHub: THE ROD SLOTS INTO THE WING'S CENTRE SECTION. Its root ring (the bulkhead ring at boxRear, the ROD
  // cluster's first) is tied to the root bay's spar nodes - both spars, both sides, and the box caps under them - and
  // those nodes join the rod's rigid cluster: the twin boom's recipe (G294: the attachment BAY rigid, both its stations;
  // bolted to one rib the tail rode +-200 mm), so the tail's loads go into the wing's own box, not through the pod.
  // The pod's own members to the rod stay (stage 3's pylon takes the pod off them). Nothing without the key
  if (S.fuse && S.fuse.rodHub && S.fuse.boom === 'rod' && wf.L && wf.R) {
    const RC = clusters.find(c => c.tag === 'ROD');
    if (RC && RC.rings && RC.rings.length) {
      const hub = [];
      for (const sd of ['L', 'R']) for (const j of [0, Math.min(1, wf[sd].F.length - 1)])
        for (const q of [wf[sd].F[j], wf[sd].R[j], wf[sd].FB ? wf[sd].FB[j] : null, wf[sd].RB ? wf[sd].RB[j] : null])
          if (q != null && !hub.includes(q)) hub.push(q);
      const far = (a, b) => Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1], P[a][2] - P[b][2]) > 0.05;
      // (the ties WEIGHTLESS - the cluster is the stiffness, the members its damage joints - and the socket billed once:
      // a bolted alloy saddle and sleeve, ~1.2 kg INFERRED (the pod-and-rod's bulkhead socket's class), on the rod's root
      // ring; 64 members at the fuselage's own gauge weighed 17 kg on the Archaeopteryx card)
      for (const q of RC.rings[0]) for (const m of hub) if (far(q, m)) B(q, m, 'fus', 0, 0, 0, { noMass: true });
      for (const q of RC.rings[0]) pt(q, 1.2 / RC.rings[0].length);
      for (const m of hub) if (!RC.nodes.includes(m)) RC.nodes.push(m);
      if (RC.dmg) RC.dmg.root = hub.slice();
      RC.hub = hub.slice();
    }
  }

  // ---- 3d. THE HANGING NACELLE'S MAST (the Archaeopteryx study's stage 3, futureDesigns/archaeopteryx/CONFIG_STUDY.md;
  // the user, 11 Nov: "the pylon is structural and should go down to the bottom of the plane, where the supporting beam
  // will go, making the fuselage as we see it now not the central piece anymore ... a proper cut to allow the pylon
  // through, and be constrained at its bottom to the supporting beam") ----
  // fuselage.hang: ONE MAST on the centreline, from the wing's centre section straight down through the cabin to the
  // keel, where the drawn one stands (hangX, the join's measure; else its station on the root chord: hangAt its middle,
  // hangLen its chord, GEN_HANG's when absent - the hub's, the cabin slides free of it); a monowheel's axle hangs from its
  // foot and the pusher bolts on its back face (the user: "the wheel should anchor onto the pylon ... the engine ... on
  // the back face of the pylon"). A lattice of
  // four longerons at the drawn blade's own thickness (+-hw: tc of its chord, halved), a ring and a diagonal every lv
  // and a diagonal on every face - a beam in both directions, not a plane truss. Its HEAD is in the hub: tied to the
  // root bay's spar nodes and their caps, and in the rod's rigid cluster when the rod is rooted there (3c). Its FOOT is
  // CLAMPED ON THE KEEL: its two lowest levels tied to the bottom longerons' corners of the rings round its chord - two
  // levels, so the cabin cannot swing about it. The cabin's rings no longer carry the wing (3, mkWing: no root ties on
  // a hanging nacelle): the wing stands on the mast, the cabin hangs from its foot. Weightless members (the mast billed
  // once, kgM a metre, over its nodes); cabane class (its buckling, 30_solver); inside the blade, so undrawn ('inner')
  const MAST = [];
  let mastRef = null;
  if (S.fuse && S.fuse.hang && wf.L && wf.R && S.wings && S.wings[0]) {
    const w0 = S.wings[0], H0 = typeof GEN_HANG !== 'undefined' ? GEN_HANG : { at: 0.5, len: 0.35, tc: 0.12, kgM: 2.4, lv: 0.3 };
    const at = S.fuse.hangAt != null ? +S.fuse.hangAt : H0.at, len = S.fuse.hangLen != null ? +S.fuse.hangLen : H0.len;
    let ph = 0.5 * Math.max(0.10, len * w0.chord);
    // (where the join measured the drawn mast - hangX, its front and back - else at its station on the root chord)
    const HX = Array.isArray(S.fuse.hangX) ? S.fuse.hangX : null, xc0 = w0.xLE + at * w0.chord;
    const xa = HX ? HX[0] : xc0 - ph, xb = HX ? HX[1] : xc0 + ph, xc = 0.5 * (xa + xb);
    ph = 0.5 * (xb - xa);
    const hw = Math.max(0.012, 0.5 * H0.tc * 2 * ph);
    const rF = wf.L.F[0], rR = wf.L.R[0];
    // the head's level: the root chord line (the root spar nodes'), at x; the foot's: the keel (the bottom longerons')
    const yTop = x => { const t = Math.max(0, Math.min(1, (x - P[rF][0]) / ((P[rR][0] - P[rF][0]) || 1))); return P[rF][1] + (P[rR][1] - P[rF][1]) * t; };
    const yKeel = x => {
      let i = 0; while (i < ST.length - 2 && ST[i + 1].x < x) i++;
      const a = P[F[i].BL][1], b = P[F[i + 1].BL][1], t = Math.max(0, Math.min(1, (x - ST[i].x) / ((ST[i + 1].x - ST[i].x) || 1)));
      return a + (b - a) * t;
    };
    const Hm = 0.5 * (yTop(xa) + yTop(xb)) - 0.5 * (yKeel(xa) + yKeel(xb));
    if (Hm > 0.2) {
      const nL = Math.max(2, Math.round(Hm / H0.lv)), lv = [];
      for (let l = 0; l <= nL; l++) {
        const q = [];
        for (const [x, z] of [[xa, -hw], [xa, hw], [xb, -hw], [xb, hw]]) {
          const y = yKeel(x) + (yTop(x) - yKeel(x)) * l / nL;
          const n = N(x, y, z, 'MST'); q.push(n); MAST.push(n);
        }
        lv.push(q);
      }
      const M = (a, b) => B(a, b, 'cabane', false, 'inner', undefined, { noMass: true });
      for (let l = 0; l <= nL; l++) {
        const [aL, aR, bL, bR] = lv[l];
        M(aL, aR); M(bL, bR); M(aL, bL); M(aR, bR); M(l % 2 ? aR : aL, l % 2 ? bL : bR);   // the ring and its diagonal
        if (l === nL) continue;
        const [cL, cR, dL, dR] = lv[l + 1], alt = l % 2;
        M(aL, cL); M(aR, cR); M(bL, dL); M(bR, dR);                                       // the four longerons
        M(alt ? aL : bL, alt ? dL : cL); M(alt ? aR : bR, alt ? dR : cR);                 // the side faces
        M(alt ? aL : aR, alt ? cR : cL); M(alt ? bL : bR, alt ? dR : dL);                 // the leading / trailing faces
      }
      // the head in the hub
      const hub = [];
      for (const sd of ['L', 'R']) for (const q of [wf[sd].F[0], wf[sd].R[0], wf[sd].FB ? wf[sd].FB[0] : null, wf[sd].RB ? wf[sd].RB[0] : null])
        if (q != null && !hub.includes(q)) hub.push(q);
      for (const t of lv[nL]) for (const h of hub) M(t, h);
      const RCh = clusters.find(c => c.tag === 'ROD');
      if (RCh && RCh.hub) for (const t of lv[nL]) if (!RCh.nodes.includes(t)) RCh.nodes.push(t);
      // the foot clamped on the keel: the two lowest levels to the bottom corners of the rings round the chord
      const rings = [...new Set([nearestRing(xa), nearestRing(xb), ...straddle(xc)])];
      for (const l of [0, 1]) for (const t of lv[l]) for (const i of rings) { M(t, F[i].BL); M(t, F[i].BR); }
      const kg = H0.kgM * Hm;
      for (const n of MAST) pt(n, kg / MAST.length);
      // (L5) the hub: the wing's one fitting on the mast's head - on the wing's root nodes, where it is (the stiffest
      // springs of the aeroplane, the root's across the hub, end there) - billed as the carry-through ('bracing')
      if (HUBPIN && H0.hubKg > 0) { const s0 = SEC; sec('bracing'); for (const h of hub) pt(h, H0.hubKg / hub.length); sec(s0); }
      mastRef = { nodes: MAST.slice(), head: lv[nL].slice(), foot: lv[0].slice(), x: [xa, xb], hw, h: Hm, kg, rings };
    }
  }

  // ---- 3e. THE KEEL BEAM (the study's stage 3; the user, 12 Nov: "the keel beam should probably be paired with the
  // fuselage, as they will both host the seat and the pedals ... changing the length of 1 would change the other ... this
  // keel beam is actually the cabin floor and length") ----
  // On a hanging nacelle the cabin's floor IS a beam: on the centreline at the keel, from the nose's ring to the mast's
  // foot - the cabin's own stations (no length of its own: the cabin's rings make it, the mast ends it), a two-chord truss
  // (GEN_HANG.keelD deep: a bottom chord on the keel line, a top chord over it, a post and a diagonal a bay), each station
  // tied to its ring's bottom corners, its aft end clamped on the mast's foot (both chords on the mast's two lowest
  // levels' forward corners). Weightless members, the beam billed a metre (keelKgM); fuselage class; inside the skin
  let keelRef = null;
  // THE TWIN KEEL (fuselage.hangKeel 2): two tubes either side of the pilot at the window's sill (hangKeelK of the cabin's
  // height, the join's measure), straight from the nose's ring to the mast - each station tied to its ring's two corners
  // on its side, the pair laddered across, each tube's end on the mast's level at its height (its forward corners and
  // the level over and under). The controls will mount on them
  if (mastRef && S.fuse && +S.fuse.hangKeel === 2) {
    const H0 = typeof GEN_HANG !== 'undefined' ? GEN_HANG : { tubeKgM: 0.5, keelK: 0.33, keelIn: 0.85 };
    const k = S.fuse.hangKeelK != null ? +S.fuse.hangKeelK : H0.keelK, kin = H0.keelIn || 0.85, xa = mastRef.x[0];
    const st = []; for (let i = 0; i < F.length; i++) if (ST[i].x < xa - 0.05) st.push(i);
    if (st.length) {
      const M = (a, b) => B(a, b, 'fus', false, 'inner', undefined, { noMass: true, hard: true });   // (L4: a role that stays hard)
      const L = [], R = [];
      for (const i of st) {
        const at = (lo, hi) => P[lo].map((v, c) => v + (P[hi][c] - v) * k);
        const pl = at(F[i].BL, F[i].TL), pr = at(F[i].BR, F[i].TR);
        const l = N(ST[i].x, pl[1], pl[2] * kin, 'KEELL'), r = N(ST[i].x, pr[1], pr[2] * kin, 'KEELR');
        L.push(l); R.push(r); M(l, r);
        M(l, F[i].BL); M(l, F[i].TL); M(r, F[i].BR); M(r, F[i].TR); M(l, F[i].BR); M(r, F[i].BL);
      }
      for (let q = 0; q + 1 < L.length; q++) { M(L[q], L[q + 1]); M(R[q], R[q + 1]); M(q % 2 ? L[q] : R[q], q % 2 ? R[q + 1] : L[q + 1]); }
      // the ends on the mast: its level nearest the tubes' height, and the levels round it
      const lvN = Math.round(mastRef.nodes.length / 4) - 1, yE = P[L[L.length - 1]][1];
      const lvAt = l => mastRef.nodes.slice(4 * l, 4 * l + 4);
      let best = 0, bd = Infinity; for (let l = 0; l <= lvN; l++) { const d = Math.abs(P[lvAt(l)[0]][1] - yE); if (d < bd) { bd = d; best = l; } }
      for (const l of [best - 1, best, best + 1]) if (l >= 0 && l <= lvN) { const [aL, aR] = lvAt(l); M(L[L.length - 1], aL); M(R[R.length - 1], aR); M(L[L.length - 1], aR); M(R[R.length - 1], aL); }
      const len = xa - ST[st[0]].x, kg = 2 * (H0.tubeKgM || 0.5) * len;
      for (const n of L.concat(R)) pt(n, kg / (L.length + R.length));
      keelRef = { twin: 1, left: L, right: R, x: [ST[st[0]].x, xa], len, kg, rings: st, k };
    }
  }
  if (mastRef && !keelRef) {
    const H0 = typeof GEN_HANG !== 'undefined' ? GEN_HANG : { keelD: 0.08, keelKgM: 1.2 };
    const xa = mastRef.x[0], kd = H0.keelD || 0.08, KB = [], KT = [];
    const keelY = i => 0.5 * (P[F[i].BL][1] + P[F[i].BR][1]);
    const st = []; for (let i = 0; i < F.length; i++) if (ST[i].x < xa - 0.05) st.push(i);
    if (st.length) {
      const M = (a, b) => B(a, b, 'fus', false, 'inner', undefined, { noMass: true, hard: true });   // (L4: a role that stays hard)
      for (const i of st) {
        const b = N(ST[i].x, keelY(i), 0, 'KEELB'), t = N(ST[i].x, keelY(i) + kd, 0, 'KEELT');
        KB.push(b); KT.push(t);
        M(b, t); M(b, F[i].BL); M(b, F[i].BR); M(t, F[i].BL); M(t, F[i].BR);
      }
      // the last bay to the mast's foot: its forward corners, the two lowest levels
      const f0 = mastRef.foot, f1 = mastRef.nodes.slice(4, 8);
      for (let k = 0; k < KB.length - 1; k++) { M(KB[k], KB[k + 1]); M(KT[k], KT[k + 1]); M(k % 2 ? KB[k] : KT[k], k % 2 ? KT[k + 1] : KB[k + 1]); }
      const lb = KB[KB.length - 1], lt = KT[KT.length - 1];
      for (const q of [f0[0], f0[1], f1[0], f1[1]]) { M(lb, q); M(lt, q); }
      const len = xa - ST[st[0]].x, kg = (H0.keelKgM || 1.2) * len;
      for (const n of KB.concat(KT)) pt(n, kg / (KB.length + KT.length));
      keelRef = { bottom: KB, top: KT, x: [ST[st[0]].x, xa], len, kg, rings: st };
    }
  }

  // ---- 2b. engines OFF the nose (2026-09-04) ----------------------------
  // The pusher hangs on the ring nearest its station (the aft bulkhead) as
  // the nose engine hangs on the firewall; the over-the-wing engine is a
  // pylon: its pair braces to the root spars of BOTH sides and back to the
  // cabin roof; a wing nacelle sits on the four spar nodes of its own bay.
  // Each mount node carries its engine's share of engine + blades. refs.engine
  // is whatever list results — the solver spreads the thrust over it and
  // nEngines (the entries) multiplies it, so a pair pulls twice.
  const engNodes = noseEng ? [EL, ER] : [];
  const finEng = [];                     // HULL-B22: the fin engines, hung once the fin's truss exists (section 4)
  // G194: WHICH ENGINE each mount node belongs to — a single mount hangs one
  // engine on two nodes (0, 0); a wing pair hangs entry 0 on the port node
  // and entry 1 on the starboard one. Published as refs.engineOf so the
  // solver can share thrust per ENGINE (a cut engine, a trimmed lever)
  // instead of evenly over the nodes.
  const engIdx = noseEng ? [0, 0] : [];
  // G2790 ENGINE-CONFIGS: a LAYOUT (S.engLayout: pushPull / tri / quad) hangs
  // its nose engine on the firewall pair above and every other entry here,
  // each mount node carrying ITS OWN entry's index (the pusher of a push-pull
  // is engine 1, the Trimotor's nacelles 1 and 2, the quad's 0..3) — the
  // solver's per-engine thrust then makes a cut engine a real couple. The
  // single mounts and the classic pair run exactly the old loop.
  const LAYF = S.engLayout === 'free' || S.engLayout === 'pushPull' || S.engLayout === 'tri' || S.engLayout === 'quad' || S.engLayout === 'tandem';
  const engCowl = [];                    // G2790: [nodeA, nodeB] per off-nose engine of a layout
  if (!noseEng || LAYF) {
    sec('engines');
    const iRing = x => {
      let b = 0, d = 1e9;
      ST.forEach((s, i) => { const dd = Math.abs(s.x - x); if (dd < d) { d = dd; b = i; } });
      return b;
    };
    const engM = engDryM + S.prop.mass;
    // the engine's mass at its CG, behind the flange (ahead of it on a
    // pusher, whose flange faces aft) — the nose block's rule, per mount
    // (2026-09-05, the cfFwd half-session). Anchors: the mount pair and the
    // members the mount itself stands on. Null = the lump on the mount nodes.
    const cgA = S.engCgAft;
    const farN = (a, b) => Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1],
                                      P[a][2] - P[b][2]) > 0.05;
    // (MOUNT-2, 27 Dec: lumpAnc - a wing pair's CG locator legs to the bay's spar nodes are the nacelle's structure lumped
    // onto the spar box, as the fans beside them (G2367): no Euler. On the Twin Otter v2 they read 1.5-4.1 of a thin
    // tube's buckling load standing. Their k, mass and length are untouched: the flight is the same to the bit)
    const hangEngine = (e, mountNodes, anchors, z, mEng, mProp, aMul, lumpAnc) => {
      if (cgA == null) {
        for (const n of mountNodes) pt(n, (mEng + mProp) / mountNodes.length);
        return;
      }
      const CG = N(e.x + (e.pushes ? -cgA : cgA), e.y, z, 'CGE');
      const locOpt = aMul > 1 ? { noMass: true, aMul } : { noMass: true };     // G3501
      for (const q of mountNodes.concat(anchors))
        if (farN(CG, q)) B(CG, q, 'fus', false, 'inner', true, lumpAnc && anchors.indexOf(q) >= 0 ? Object.assign({ lump: true }, locOpt) : locOpt);
      pt(CG, mEng);
      for (const n of mountNodes) pt(n, mProp / mountNodes.length);
    };
    for (let i = 0; i < EAT.length; i++) {
      const e = EAT[i];
      if (LAYF) {
        if (e.mount === 'nose') continue;              // the firewall pair, above
        if (e.mount === 'wing' && e.side > 0) continue; // the pair's mirror
      } else if (e.mount === 'wing' && i > 0) continue;      // the pair's mirror
      const iE = LAYF ? i : 0;                         // this entry's engine index
      if (e.mount === 'pusher' && mastRef && mastRef.nodes.length >= 8) {
        // THE PUSHER BOLTED ON THE MAST (WEIGHT STUDY L7, 12 Nov, the user: "You might also save on engine mount ...
        // the heavy truss mount should just go also in the 3d model"; the hanging nacelle's: "the engine bolts directly
        // on the pillar's back face, with no mount"): on a hanging nacelle the mast's back face IS the mount - the pair
        // tied to the back-face nodes (bL, bR) of the two mast levels nearest its height, a short bolted plate, no
        // 4130 bearers to bill (weightless ties: the mast is billed once, GEN_HANG.kgM). Its mass hangs on the mast
        const [PL, PR] = NM(e.x, e.y, 0.55 * cab.halfW, 'ENG');
        const MN = mastRef.nodes, nLv = Math.floor(MN.length / 4);
        let l0 = 0, bd = Infinity;
        for (let l = 0; l < nLv; l++) { const d = Math.abs(P[MN[4 * l + 2]][1] - e.y); if (d < bd) { bd = d; l0 = l; } }
        const l1 = l0 + 1 < nLv && (l0 === 0 || Math.abs(P[MN[4 * (l0 + 1) + 2]][1] - e.y) < Math.abs(P[MN[4 * (l0 - 1) + 2]][1] - e.y)) ? l0 + 1 : l0 - 1;
        const back = [MN[4 * l0 + 2], MN[4 * l0 + 3], MN[4 * l1 + 2], MN[4 * l1 + 3]];
        const BT = (a, b) => B(a, b, 'fus', false, 'inner', true, { noMass: true });
        BT(PL, PR);
        BT(PL, back[0]); BT(PL, back[1]); BT(PL, back[2]); BT(PL, back[3]);
        BT(PR, back[1]); BT(PR, back[0]); BT(PR, back[3]); BT(PR, back[2]);
        hangEngine(e, [PL, PR], back, 0, engDryM, propMassOf(iE));
        engNodes.push(PL, PR); engIdx.push(iE, iE);
        if (LAYF) engCowl.push([PL, PR]);
      } else if (e.mount === 'pusher') {
        const [PL, PR] = NM(e.x, e.y, 0.55 * cab.halfW, 'ENG');
        const i0 = iRing(e.x), rg = F[i0];
        BM(PL, PR);
        BM(PL, rg.TL); BM(PL, rg.BL); BM(PL, rg.BR); BM(PL, rg.TR);
        BM(PR, rg.TR); BM(PR, rg.BR); BM(PR, rg.BL); BM(PR, rg.TL);
        // WS-068 (the user 29 Nov, the Chinook "severe shaking ... the engine shakes fore aft"): A MOUNT IS TRIANGULATED
        // FORE AND AFT. The four bearers run to ONE ring, the nearest; with the engine moved to stand right over it (the
        // user's chinook_modified_5: the block 33 cm fwd, 35 cm down) all four stood within 5 deg of vertical - fore-aft
        // they hold by 0.8 % of their stiffness, a mechanism: the engine 168 mm forward at full power (the original 11),
        // and the game's taxi turns rocked it 30 cm against the cabin, the fin and the tail with it. A real bed is braced
        // to a second frame: when the nearest ring's bearers lean under ~17 deg fore-aft (share < 0.3), the pair is also
        // tied to the neighbour ring, the nearer of the two, by its TOP corners only (two bearers a side, billed as bearers:
        // the bed sits on the top longerons as a real one does). Measured on the stock Chinook: all four corners of the
        // second ring held 25.9 % fore-aft for 8 bearers and 4.95 kg aft - the empty CG 0.7 % MAC aft and the Chinook-as-
        // Lazair fixture ground-looping its roll-out (GATE TAILWHEEL K5); the two lower ones ran 1.2-1.3 m half across the
        // line of flight and carried little of it. A mount that already leans is the bytes it was.
        {
          const pE = P[PL], lean = [rg.TL, rg.BL, rg.BR, rg.TR].map(q => {
            const d = [P[q][0] - pE[0], P[q][1] - pE[1], P[q][2] - pE[2]];
            return Math.abs(d[0]) / (Math.hypot(d[0], d[1], d[2]) || 1);
          });
          if (Math.max(...lean) < 0.3 && ST.length > 1) {
            const nb = i0 === 0 ? 1 : i0 === ST.length - 1 ? i0 - 1
              : (Math.abs(ST[i0 - 1].x - e.x) <= Math.abs(ST[i0 + 1].x - e.x) ? i0 - 1 : i0 + 1);
            const r2 = F[nb];
            BM(PL, r2.TL); BM(PL, r2.TR);
            BM(PR, r2.TR); BM(PR, r2.TL);
          }
        }
        hangEngine(e, [PL, PR], [rg.TL, rg.TR, rg.BL, rg.BR], 0,
                   engDryM, propMassOf(iE));
        engNodes.push(PL, PR); engIdx.push(iE, iE);
        if (LAYF) engCowl.push([PL, PR]);
      } else if (e.mount === 'wingTop') {
        const [WL, WR] = NM(e.x, e.y, 0.35 * cab.halfW, 'ENG');
        const rg = F[iRing(e.x)];
        let cgRing = rg;                                 // (the ring the engine's weight is tied to)
        BM(WL, WR);
        if (e.pylonAt === 'roof') {
          // HULL-B17: ON THE FUSELAGE BEHIND THE CABIN - the pylon stands on the roof of the two rings either side of the
          // engine's station (the nearest and the next one forward), its legs to their top corners, crossed; a blade
          // stands on a narrow root fitting between them on the centreline. No member reaches the wing
          // (HULL-B52: pylonFwd - the pylon's station that far forward of the engine's, x aft)
          // (ENGUNITS E1m, the user: each engine well anchored, and the drawn mount the same: the rings round the DRAWN feet
          // - an engine's flange stands half a metre and more from its mount's plate, so its own station named the wrong
          // pair; a spec without the measured station is braced as it was)
          const xPy = e.mountX != null ? e.mountX : e.x - (+e.pylonFwd || 0);
          const iA = iRing(xPy);
          let iB = Math.max(0, Math.min(F.length - 1, iA + (ST[iA].x > xPy ? -1 : 1)));
          if (iB === iA) iB = Math.max(0, iA - 1);
          const rA = F[iA], rB = F[iB];
          if (e.mountX != null) cgRing = rA;
          if (e.pylonForm === 'blade') {
            const BLADE_ROOT = 0.06;
            const [BAL, BAR] = NM(ST[iA].x, Math.max(P[rA.TL][1], P[rA.TR][1]), BLADE_ROOT, 'PYB'), [BBL, BBR] = NM(ST[iB].x, Math.max(P[rB.TL][1], P[rB.TR][1]), BLADE_ROOT, 'PYB');
            BM(BAL, BAR); BM(BBL, BBR); BM(BAL, BBL); BM(BAR, BBR); BM(BAL, BBR);
            for (const b of [BAL, BAR]) { BM(b, rA.TL); BM(b, rA.TR); }
            for (const b of [BBL, BBR]) { BM(b, rB.TL); BM(b, rB.TR); }
            for (const n of [WL, WR]) { BM(n, BAL); BM(n, BAR); BM(n, BBL); BM(n, BBR); }
          } else for (const [n, o] of [[WL, 'L'], [WR, 'R']]) {
            const q = o === 'L' ? 'R' : 'L';
            BM(n, rA['T' + o]); BM(n, rB['T' + o]); BM(n, rA['T' + q]);   // the legs, and a cross-brace
          }
        } else if (e.pylonForm === 'blade') {
          // HULL-B14: ONE BLADE ON THE CENTRELINE (the user: "a single pillar that would be shaped like a wing ... depending
          // on what we try to fit on it, it may be enough or not. And that's the physics and the breaking code that should
          // tell us this"). Its root is a short fitting across the centreline at the front and the rear spar stations
          // (BLADE_ROOT a side: the blade's own root width, its fitting's bolts), each tied to both roots' spar nodes and
          // the roof; the mount pair stands on those four alone - no legs out to the roots, no cross-brace. Its lateral
          // stiffness is that narrow root's: what it carries is the solver's and the break code's to say
          const BLADE_ROOT = 0.06;
          const yB = 0.25 * (P[wf.L.F[0]][1] + P[wf.R.F[0]][1] + P[wf.L.R[0]][1] + P[wf.R.R[0]][1]);
          const xBF = 0.5 * (P[wf.L.F[0]][0] + P[wf.R.F[0]][0]), xBR = 0.5 * (P[wf.L.R[0]][0] + P[wf.R.R[0]][0]);
          const [BFL, BFR] = NM(xBF, yB, BLADE_ROOT, 'PYB'), [BRL, BRR] = NM(xBR, yB, BLADE_ROOT, 'PYB');
          BM(BFL, BFR); BM(BRL, BRR); BM(BFL, BRL); BM(BFR, BRR); BM(BFL, BRR);
          for (const b of [BFL, BFR]) { BM(b, wf.L.F[0]); BM(b, wf.R.F[0]); BM(b, rg.TL); BM(b, rg.TR); }
          for (const b of [BRL, BRR]) { BM(b, wf.L.R[0]); BM(b, wf.R.R[0]); BM(b, rg.TL); BM(b, rg.TR); }
          for (const n of [WL, WR]) { BM(n, BFL); BM(n, BFR); BM(n, BRL); BM(n, BRR); }
        } else
        for (const [n, o] of [[WL, 'L'], [WR, 'R']]) {
          const q = o === 'L' ? 'R' : 'L';
          BM(n, wf[o].F[0]); BM(n, wf[o].R[0]);
          BM(n, wf[q].F[0]);                             // cross-brace
          BM(n, rg['T' + o]);                            // pylon leg, roof
        }
        hangEngine(e, [WL, WR], e.pylonAt === 'roof' ? [cgRing.TL, cgRing.TR] : [wf.L.F[0], wf.R.F[0], wf.L.R[0], wf.R.R[0]], 0,
                   engDryM, propMassOf(iE));
        engNodes.push(WL, WR); engIdx.push(iE, iE);   // (HULL-B15: a tandem's two entries, 0 and 1; a single mount 0)
        if (LAYF) engCowl.push([WL, WR]);
      } else if (e.mount === 'fin') {
        finEng.push({ e, iE, m: engDryM + propMassOf(iE) });   // (HULL-B22: below, on the fin)
      } else if (e.mount === 'wing') {
        // THE BEARER HAS DEPTH (G179). One node on the four spar nodes of
        // its bay is a node IN THE PLANE OF ITS ANCHORS — rule 1's mechanism
        // — and it read 300 mm of sag and a 2.5 Hz bounce on the user's
        // twin (see GEN_RULES.mountFoot). The engine node stays exactly
        // where the spec puts the engine; a FOOT goes under the front spar
        // at the nacelle station (above it, for an engine slung under the
        // wing), one box depth through the spar plane, and a post joins the
        // two. Engine and foot each brace to the bay's four spar nodes (and
        // to the box's lower caps where the wing has them): the post and
        // the two fans are a deep truss with a guaranteed couple arm, which
        // is what a nacelle ahead of the leading edge really hangs on.
        // GEN_RULES.mountFootAt says where along the engine->spar line the
        // foot stands, and why the spar (measured: 6.7 mm on the twin, vs
        // 13.3 under the engine). Whichever station the join measured, the
        // arm is there. The foot's legs are `inner`.
        const [NL, NR] = NM(e.x, e.y, e.z, 'ENG');
        // HULL-B30: A PAIR ON THE REAR FUSELAGE (pylonAt 'body' - the Be-103's): each nacelle node on a STUB TRUSS to the
        // two fuselage rings either side of its station, their side corners top and bottom - a pyramid off the body's
        // side, no member to the wing (the drawing's stub pylon, _cage_eng.js)
        if (e.pylonAt === 'body') {
          const xSt = e.mountX != null ? e.mountX : e.x, iA = iRing(xSt);       // (ENGUNITS E1m: the stub's drawn station)
          let iB = Math.max(0, Math.min(F.length - 1, iA + (ST[iA].x > xSt ? -1 : 1)));
          if (iB === iA) iB = Math.max(0, iA - 1);
          const rA = F[iA], rB = F[iB];
          // (MOUNT-2, 27 Dec, A0: "every wing engine's bearer is as strong as its engine is heavy" - the body's stubs too.
          // The Be-103's ~85 kg Rotax 915 side hung on the 59 kg Rotax's tubes: its CG locator legs at 1.5 x their limit
          // parked, 3.6 x on a 1 m/s landing; the boat lab's list was in no standing gate. The stub truss and the legs to
          // its ring corners are the stub pylon's structure LUMPED onto the rings (as the wing pair's fans, G2367): no
          // Euler, the section in proportion past the reference. Strength only: k, c, the mass and the bill as built)
          const mSideB = engDryM + Math.max(propMassOf(iE), propMassOf(LAYF ? i + 1 : 1));
          const bearB = (R.mountHeavyKg > 0 && mSideB > (R.mountRefKg || 59)) ? mSideB / (R.mountRefKg || 59) : 1;
          const LUMPB = bearB > 1 ? { lump: true, aMul: bearB } : { lump: true };
          for (const [n, o] of [[NL, 'L'], [NR, 'R']]) {
            const anc = [rA['T' + o], rA['B' + o], rB['T' + o], rB['B' + o]].filter(q => q != null);
            for (const q of anc) B(n, q, 'fus', false, null, true, LUMPB);
            hangEngine({ x: e.x, y: e.y, pushes: e.pushes }, [n], anc, P[n][2], engDryM, propMassOf(o === 'L' ? iE : (LAYF ? i + 1 : 1)), bearB, true);
          }
          engNodes.push(NL, NR); engIdx.push(iE, LAYF ? i + 1 : 1);
          if (LAYF) engCowl.push([NL, NL], [NR, NR]);
          continue;
        }
        const zAll = [zRoot, ...zs];
        let b = 0;
        for (let k = 0; k < zAll.length - 1; k++) if (e.z >= zAll[k]) b = k;
        b = Math.min(b, zs.length - 1);
        const ySp = yF(e.z), above = e.y >= ySp;
        const depth = R.sparBoxDepth * linC(Math.min(e.z, G.semi));
        const xFoot = e.x + (R.mountFootAt == null ? 1 : R.mountFootAt)
                            * (xFat(e.z) - e.x);
        const feet = R.mountFoot
          ? NM(xFoot, ySp + (above ? -depth : depth), e.z, 'MNT') : null;
        // G3501: the bearer's section factor (1 = today's members)
        const mSide = engDryM + Math.max(propMassOf(iE), propMassOf(LAYF ? i + 1 : 1));
        // (ENGUNITS E2: an engine placed by itself - the free list - has its bearer in proportion from the reference up: a 160 kg
        // engine hung on the 59 kg one's tubes broke two of them as the aeroplane settled on its wheels. The fixed layouts
        // keep the rule they were built by)
        // (MOUNT-2, 27 Dec: EVERY wing engine past the reference has its bearer in proportion, the fixed layouts too - the
        // 500 kg knee (G3501) left the Twin Otter v2's ~165 kg PT6 side on the 59 kg Rotax's 74 mm2 tubes, and its post
        // (1.9 m, engine to foot) buckled standing at 5.1 x its limit, GATE STANDYIELD list:128. Strength only - the
        // damage section A; k, c, the mass and the bill stay as built, so every card flies the same to the bit)
        const bearA = (R.mountHeavyKg > 0 && mSide > (R.mountRefKg || 59)) ? mSide / (R.mountRefKg || 59) : 1;
        for (const [n, o, ft] of [[NL, 'L', feet && feet[0]],
                                  [NR, 'R', feet && feet[1]]]) {
          const W = wf[o];
          const ring = [W.F[b], W.F[b + 1], W.R[b], W.R[b + 1]];
          // G2367 (DMG-BUNDLE-GREEN): the fans to the bay's four spar nodes are the nacelle's structure LUMPED onto the
          // spar box (they reach the bay's far end: 1.15-1.71 m on the twin, where a real nacelle bolts a short mount
          // to its spar fittings) - not a thin tube of the class's section: no Euler (30_solver dmgMember, as the
          // strut fan's hidden members). Measured: the twin's ENGL-WR (1.71 m) buckled at 4.52 kN, 1.47 x 23.361's limit
          // torque, against its certified 8.69 kN. The post too, since MOUNT-2 (below)
          // G3501 (DC3-BUILD): above GEN_RULES.mountHeavyKg a side, every bearer member's section in proportion to
          // the side's engine (aMul); below it the calls are today's, to the bit
          const LUMP = bearA > 1 ? { lump: true, aMul: bearA } : { lump: true };
          const BMb = bearA > 1 ? (a, b2, vis) => B(a, b2, 'fus', false, vis || null, true, { aMul: bearA }) : BM;
          for (const q of ring) B(n, q, 'fus', false, null, true, LUMP);
          if (ft != null) {
            // the post: lumped too (MOUNT-2, 27 Dec - 'the post keeps its tube' read it as one 74 mm2 tube 1.9 m long on
            // the Twin Otter v2, the lower chord of a nacelle cantilevered ahead of the spar: it is the nacelle's structure,
            // as the fans; k and the mass as built)
            B(n, ft, 'fus', false, null, true, bearA > 1 ? { lump: true, aMul: bearA } : { lump: true });
            for (const q of ring) B(ft, q, 'fus', false, 'inner', true, LUMP);
            // a box's own cap can sit where the foot does (an engine drawn
            // exactly on a station, on the spar) — a zero-length member is
            // strain = Infinity, so that one leg is simply not built
            const far = q => Math.hypot(P[q][0] - P[ft][0], P[q][1] - P[ft][1],
                                        P[q][2] - P[ft][2]) > 0.05;
            for (const caps of [W.FB, W.RB]) if (caps)
              for (const k of [b, b + 1])
                if (caps[k] != null && far(caps[k])) BMb(ft, caps[k], 'inner');
          }
          // a whole engine a side — at its CG when the row knows one, on the
          // nacelle node otherwise (the mirror's z is the node's own)
          hangEngine({ x: e.x, y: e.y, pushes: e.pushes }, [n], ring,
                     P[n][2], engDryM, propMassOf(o === 'L' ? iE : (LAYF ? i + 1 : 1)), bearA, true);
        }
        engNodes.push(NL, NR); engIdx.push(iE, LAYF ? i + 1 : 1);
        if (LAYF) engCowl.push([NL, NL], [NR, NR]);
      }
    }
    EL = engNodes[0]; ER = engNodes[1];
  }

  // ---- 4. empennage ---------------------------------------------------
  sec('tail');
  const t = S.tail;
  // A V-tail's panel tips ride UP as well as out. They keep the HTL/HTR tags —
  // they really are the tail tips, and the shadow proxy, the skin binding and
  // the gate harness all key off those names — so only their position changes
  // and there is simply no FIN node to build.
  const isV = t.type === 'v';
  const isTB = t.type === 'twinBoom' && t.boomX > 0 && t.boomLen > 0;
  const tailY = lastST.yb + 0.55 * (lastST.yt - lastST.yb);
  // STAB HEIGHT. 0 leaves it on the tail cone where it has always been; 1 puts
  // it level with the fin tip, which is a T-tail. Y only — `hX` is the tail arm
  // and is the builder's, so riding up the fin does not silently re-tune pitch.
  const finTopY = lastST.yt + t.vHeight * 0.82;
  // (LAZAIR: a V hung DOWN - vAngle < 0 - roots where it is drawn, tail.vRootY, else at the tail's keel; its tips stand
  // vHeight under the root)
  const stabY = isV ? (t.vAngle < 0 ? (t.vRootY != null ? t.vRootY : lastST.yb) - t.vHeight : tailY + t.vHeight)
                    : tailY + (t.stabH || 0) * (finTopY - tailY);
  let HTL, HTR, FIN = null, FIN2 = null, HTBL = null, HTBR = null, BOOMS = null;
  let TAIL = null;                    // P4: the conventional tail's truss record (the strips read it)
  if (isTB) {
    // ---- TWIN BOOMS, REBUILT (G266, 2026-09-11; the user: "far too
    // flexible and not well attached to the rest of the structure, and the
    // visual model is not associated with the physical model ... it bends
    // and falls like butter"). MEASURED on the user's build before this, the
    // fuselage clamped and the tail loaded with the stab's 1 g share (572 N):
    // the tail SAGGED 761 mm under its own weight, rose 1460 mm under the
    // load — 37 % of the arm — and rolled 36 deg under an antisymmetric
    // elevator load; a conventional tail on the same rig reads 1 mm, 22 mm
    // (0.7 %) and 1 deg, a rod boom 4 mm, 53 mm (1.5 %) and 2.3 deg. Three
    // causes, each its own cure:
    //   1. THE SECTION WAS A GUESS — a 0.12 x 0.14 m prism on a 0.08 m
    //      radius, whatever was drawn. The truss now stands INSIDE THE DRAWN
    //      TUBE: the join publishes the oval the wing layer lofted (boomR,
    //      boomTaper, boomOval = its height over its width), and the prism
    //      is inscribed in it at every station, tapering with it.
    //   2. THE LATTICE HAD THE FUSELAGE'S PER-MEMBER k ON A 0.12 m SECTION.
    //      The solver's k is N/m per member, no length in it, so a boom's
    //      bending stiffness is k·Lbay·Σy² — and the drawn tube it stands
    //      for is ~100x stiffer (the tube factor below has the arithmetic).
    //      The factor is computed, and CAPPED BY THE INTEGRATOR: the boom's
    //      nodes weigh 0.7-1.5 kg, so k goes straight into the substep
    //      count. Measured on this build (78 substeps without the booms'
    //      say), NB bays over the 4 m, K the factor, the tail under the
    //      stab's 1 g share, and its roll under the antisymmetric half:
    //        NB 7  K 1   80 substeps   sag 515 mm   27.7 %   37.8 deg
    //        NB 7  K 6  151            86           4.6      8.1
    //        NB 3  K 6  103            27           1.55     2.9
    //        NB 2  K 4   78            33           1.83     3.5
    //        NB 2  K 8  102            17           0.91     1.7
    //        NB 2  K 12 125            11           0.61     1.1
    //      FEWER, LONGER BAYS ARE STIFFER under this convention (the same k
    //      on a longer member is more EA), and lump the same mass on fewer
    //      nodes, which is what buys the factor: the pitch rule is 2 m
    //      (GEN_RULES.twinBoomBay; 2..5 bays) and the factor's cap is 8
    //      (twinBoomKMax) — a conventional tail's class (0.7 %, 1 deg) for
    //      a quarter more substeps. The residual to the real tube is the
    //      tube element type, owed in the debt register with the rod's.
    //   3. THE ROOT HUNG 0.1 m AFT OF THE REAR SPAR on a fan to four spar
    //      nodes. It is the DRAWN root now, tied to BOTH spars' nodes of
    //      its bay and to the box caps under them on a cantilever wing —
    //      the moment lands on the wing's own box across the whole spar
    //      spacing, and the ties to the front spar are the drag brace (a
    //      first cut stood a station at each spar, tied in the spar's own
    //      plane: every tie perpendicular to x, the boom free to slide
    //      fore-aft — rank 388 of 390, found by the rigidity test; and
    //      measured no stiffer than the direct ties once braced).
    // And THE FRAME STANDS WHERE THE DRAWING DOES: the root at the drawn
    // root station (boomX0 — the wing layer roots the tube just inside the
    // trailing edge; the join's x IS the frame's x, hX proves it daily), the
    // tail tops at the drawn stab, the fin apex the drawn fin's own height
    // above the oval's top. The HEIGHT is the frame's own: the wing layer
    // draws the tube on the trailing-edge line, so the axis sits on the
    // frame's trailing-edge line at that station — an absolute y from the
    // join was tried and measured 0.37 m above it (the join's keel datum is
    // not the frame's y = 0; nothing before this had ever put a join y
    // straight into the frame). A spec without the drawing (GATE GEN's
    // matrix row) roots 0.15 m inside the trailing edge.
    const bx = t.boomX, len = t.boomLen;
    const r0 = Math.max(0.04, t.boomR || 0.09);
    const tap = t.boomTaper == null ? 0.7 : t.boomTaper;   // tip radius over root
    const r1 = r0 * tap;
    const kv = t.boomOval == null ? 1.5 : t.boomOval;      // the oval: height over width
    const zAll = [zRoot, ...zs];
    let b = 0;
    for (let k = 0; k < zAll.length - 1; k++) if (bx >= zAll[k]) b = k;
    b = Math.min(b, zs.length - 1);
    const zB = Math.min(bx, zs[zs.length - 1]);
    const xTE = xRat(zB) + (1 - sparRear) * chordAt(zB);
    const x0 = t.boomX0 != null ? t.boomX0 : xTE - 0.15;
    // G271: ...plus the builder's up / down against that line (the wing
    // layer draws the tube's root there, the join reports it)
    const y0 = yF(zB) - (1 - sparFront) * chordAt(zB) * Math.tan(incAt(zB)) + (t.boomDy || 0);
    // G267.1: the boom's inclination — its axis climbs tan(incl) per metre
    // aft of the root (the drawn tube pivots there)
    const tInc = Math.tan((t.boomIncl || 0) * Math.PI / 180);
    const yAx = x => y0 + tInc * (x - x0);
    const pitch = R.twinBoomBay == null ? 2.0 : R.twinBoomBay;
    const NB = Math.max(2, Math.min(5, Math.round(len / pitch)));
    // THE BOOMS ARE FUSELAGE: built, billed and stiffened in the aeroplane's
    // own material (sec('tail') had switched MB to the stab's surface row,
    // so the tubes were being priced as fabric over wood)
    MB = M;
    // THE TUBE THE LATTICE STANDS FOR (rodK's recipe, on a bending section).
    // The drawn boom is a monocoque oval — E from the fuselage material, wall
    // GEN_RULES.rodWall — with EI = E·π·t·a²(a + 3b)/4 (thin ellipse, a the
    // vertical semi-axis); the prism's is Σ(k·Lbay)·y² over its three chords
    // = k·Lbay·1.5·a². Their ratio on the mid-boom section is the factor
    // every boom member's k takes (c by its root), clamped like rodK's.
    // MEASURED on the user's build (tubeFabric, 0.08 m root, 0.7 taper,
    // 1.5 oval, seven 0.57 m bays): the honest ratio is ~100 and the clamp
    // holds it at 20 — a lattice of the fuselage's own k on a 0.12 m section
    // is what it is. GEN_RULES.twinBoomK: 'computed' | a number | absent = 1.
    const tbK = (() => {
      const rk = R.twinBoomK;
      if (rk !== 'computed') return rk == null ? 1 : +rk;
      const ph = M && M.phys;
      if (!ph || !(ph.E > 0)) return 1;
      const tW = R.rodWall == null ? 1.2e-3 : R.rodWall;
      const rm = 0.5 * (r0 + r1), a = kv * rm;
      const EIt = ph.E * Math.PI * tW * a * a * (a + 3 * rm) / 4;
      const EIl = (M.k.fus || 0) * KS * (len / NB) * 1.5 * a * a;
      const cap = R.twinBoomKMax == null ? 8 : R.twinBoomKMax;
      return EIl > 0 ? Math.max(1, Math.min(cap, EIt / EIl)) : 1;
    })();
    // G294: THE TUBE. With the cluster on, the boom's members carry no
    // factor — the cluster is the stiffness — and the substep budget the
    // factor used to spend goes back to the aeroplane.
    const TUBE = !(R.twinBoomTube === 0 || R.twinBoomTube === false);
    const KX = { kx: TUBE ? 1 : tbK };
    // the stations: the drawn root, the bays aft of it TO THE DRAWN STAB
    // (t.hX — the stab layer's own station; the stab strips hang on the
    // tail nodes, so where those nodes stand IS the tail arm the aeroplane
    // flies, and a tail built at the tube's tip flew 0.5 m more arm than
    // was drawn on the user's build), then the tube's overhang past the
    // stab as one more bay when there is a metre of it (a shorter one is a
    // fairing: its station would be 0.3 kg nodes on k x 8 — measured, the
    // substep count went 101 -> 200 on the user's 0.5 m overhang)
    const xTip = x0 + len;
    // (a stab centred a hand past the tube's end is still that stab —
    // the user's sits 5 cm beyond it)
    const xStab = (t.hX > x0 + 0.5 * len && t.hX < xTip + 0.2) ? t.hX : xTip;
    const xs = [];
    for (let k = 0; k <= NB; k++) xs.push(x0 + (xStab - x0) * k / NB);
    const iRoot = 0, iTail = NB;
    if (xTip - xStab >= 1.0) xs.push(xTip);
    const rAt = x => x <= x0 ? r0 : r0 + (r1 - r0) * Math.min(1, (x - x0) / len);
    const chains = {};
    const far = (q, m) => Math.hypot(P[q][0] - P[m][0], P[q][1] - P[m][1],
                                     P[q][2] - P[m][2]) > 0.05;
    for (const [sd, sg] of [['L', -1], ['R', 1]]) {
      const st = [];
      xs.forEach((x, k) => {
        const r = rAt(x), h = kv * r;
        // the prism inscribed in the oval: the top on its crown, the two
        // bottoms at its lower shoulders (an equilateral in the ellipse).
        // (G266.2 raised the tail station's top to the drawn stab's height
        // and tagged it HT; G268 gives the stab its own nodes there — the
        // truss's boom station, a pyramid on this triangle — because a
        // 0.6 m mast on a 0.12 m triangle was a snap-through: ±50 N
        // antisymmetric on the stab dropped the whole tail 0.5 m.)
        const ya = yAx(x);
        const T = N(x, ya + h, sg * bx, 'BM' + sd + 'T');
        const I = N(x, ya - 0.5 * h, sg * bx - sg * 0.87 * r, 'BM' + sd + 'I');
        const O = N(x, ya - 0.5 * h, sg * bx + sg * 0.87 * r, 'BM' + sd + 'O');
        B(T, I, 'fus', 0, 0, 0, KX); B(I, O, 'fus', 0, 0, 0, KX); B(O, T, 'fus', 0, 0, 0, KX);
        if (k) {
          const p = st[k - 1];
          B(p.T, T, 'fus', 0, 0, 0, KX); B(p.I, I, 'fus', 0, 0, 0, KX); B(p.O, O, 'fus', 0, 0, 0, KX);
          B(p.T, I, 'fus', 0, 0, 0, KX); B(p.I, O, 'fus', 0, 0, 0, KX); B(p.O, T, 'fus', 0, 0, 0, KX);
        }
        st.push({ T, I, O });
      });
      // the ties to the wing: the root's three nodes to both spars' nodes
      // of the bay, and to the box caps under them where the wing has a box
      const w = wf[sd], rt = st[iRoot];
      const anchors = [w.F[b], w.F[b + 1], w.R[b], w.R[b + 1],
                       w.FB ? w.FB[b] : null, w.FB ? w.FB[b + 1] : null,
                       w.RB ? w.RB[b] : null, w.RB ? w.RB[b + 1] : null];
      for (const q of [rt.T, rt.I, rt.O])
        for (const m of anchors) if (m != null && far(q, m)) B(q, m, 'fus', 0, 0, 0, KX);
      // the covered tube, from the drawn root aft: an oval's girth, tapering
      cover(Math.PI * r0 * (1 + kv) * 0.5 * (1 + tap) * len,
            st.slice(iRoot).flatMap(q => [q.T, q.I, q.O]));
      chains[sd] = st;
      // G294: the whole boom, root station to tip, one rigid cluster — AND
      // THE SPAR STATION IT IS BOLTED TO: the nearer of the bay's two rib
      // stations (its front and rear spar nodes, the box caps under them)
      // is in the cluster, so the boom hangs rigidly off that rib and the
      // wing's own box carries it from there. Measured on the user's build
      // with the ties alone (plain k, the factor gone): sag 53 mm, rise
      // 2.5 %, roll 3.6 deg — the compliance had moved from the boom to
      // its attachment. The ties stay as members (redundant, harmless).
      // ...BOTH stations of the bay, not the nearer one: bolted to a single
      // rib the tail's moment twisted that rib in the wing's box and the tail
      // rode +-200 mm in flight, the pilot could not hold a climb (measured
      // on the user's fixture; the truss with its ties to both stations flew
      // the circuit). The attachment BAY is rigid — one bay of the wing's
      // bending and torsion, where a real boom mount is a reinforced bay.
      if (TUBE) {
        const rib = [];
        for (const j of [b, Math.min(b + 1, zAll.length - 1)])
          for (const q of [w.F[j], w.R[j], w.FB ? w.FB[j] : null, w.RB ? w.RB[j] : null])
            if (q != null && !rib.includes(q)) rib.push(q);
        const cl = st.flatMap(q => [q.T, q.I, q.O]).concat(rib);
        let omega = 0;
        if (R.twinBoomTubeW === 'computed') {
          // the tube's tip stiffness (the same EI the factor was computed
          // from) and the cluster's mass, against the calibration pair
          const ph = M && M.phys;
          if (ph && ph.E > 0) {
            const tW = R.rodWall == null ? 1.2e-3 : R.rodWall;
            const rm = 0.5 * (r0 + r1), a = kv * rm;
            const EIt = ph.E * Math.PI * tW * a * a * (a + 3 * rm) / 4;
            const Kt = 3 * EIt / CORE_MATH.pow(Math.max(0.5, len), 3);
            let Mc = 0;
            for (const q of cl) Mc += nodes[q].m || 0;
            omega = 300 * Math.sqrt((Kt / 29182) * (61.6 / Math.max(1, Mc)));
          }
        } else if (R.twinBoomTubeW > 0) omega = +R.twinBoomTubeW;
        // G350: the stations as rings and the tube's GJ (G = E / 2.6, the
        // oval's mean radius) — the twist constraint's own numbers
        let gj = 0;
        { const ph = M && M.phys;
          if (ph && ph.E > 0) {
            const tW = R.rodWall == null ? 1.2e-3 : R.rodWall;
            const rm = 0.5 * (r0 + r1) * Math.sqrt(kv);          // the oval's mean radius
            gj = (ph.E / 2.6) * 2 * Math.PI * CORE_MATH.pow(rm, 3) * tW;
          } }
        // G1840 / G1842 (DMG-D3): the oval tube's section (its EI both ways and its GJ, the same oval and wall), its
        // root (the wing bay's spar nodes it is bolted to: the cluster's `rib`) and its mid-span station
        let boomDmg = null;
        { const ph = M && M.phys;
          if (ph && ph.E > 0) {
            const tW = R.rodWall == null ? 1.2e-3 : R.rodWall, rm = 0.5 * (r0 + r1), a = kv * rm;
            const rings = st.map(q => [q.T, q.I, q.O]), r0n = st[iRoot], lastN = st[st.length - 1];
            boomDmg = { kind: 'oval', mat: genPhysKey(ph), E: ph.E,
                        EIv: ph.E * Math.PI * tW * a * a * (a + 3 * rm) / 4, cv: a,         // vertical bending (the EI of omega)
                        EIl: ph.E * Math.PI * tW * rm * rm * (rm + 3 * a) / 4, cl: rm,      // lateral bending
                        GJ: gj, rT: rm * Math.sqrt(kv),
                        part: st.flatMap(q => [q.T, q.I, q.O]), root: rib.slice(), ref: [r0n.T, r0n.I, r0n.O],
                        ax: [r0n.T, lastN.T], lat: [r0n.I, r0n.O], station: dmgStation(rings, xTip), eta: 0.7 };
          } }
        clusters.push({ cls: 'boom', tag: 'BM' + sd, omega, nodes: cl,
                        rings: st.map(q => [q.T, q.I, q.O]), gj, dmg: boomDmg });
      }
    }
    const tl = chains.L[iTail], tr = chains.R[iTail];
    HTBL = tl.I; HTBR = tr.I;
    // ---- THE TAIL ON THE BOOMS, IN THE WING'S IDIOM (G268 — TAIL CHANTIER 2
    // P4 applied to the twin boom; the user: "there has been a major tail
    // chantier recently, did we apply all that to the twin booms?" — it had
    // not: the stab was four nodes and two strips a side, each fin one node
    // and one strip, neither in the load rig). The stab is the P4 TWO-SPAR
    // TRUSS with its ROOT AT THE CENTRE (the carry-through) and its last
    // station ON EACH BOOM's tail triangle — a bridge from boom to boom, the
    // drawn stab overhanging a boom gets one bay outboard of it; each fin is
    // the P4 truss up from its boom's tail, the apex the drawn fin's top.
    // Every member is class 'tail' as the conventional's; the strips ride
    // the bays (62_gen_aero's P.TAIL branch, per fin); the load rig finds
    // HF/HR and VF/VR by tag as it does on the fuselage tail.
    if (t.ivAngle != null) {
    // ---- G3800 (TAILWHEELS, the user 3 Nov: "maybe it's the opportunity to do the inverted V-tail and the ability of
    // sticking wheels on top of the inverted V fins"): THE INVERTED V ON TWIN BOOMS - the AAI RQ-7 Shadow's layout: no
    // fin and no stab bridge; from each boom's tail station ONE panel runs DOWN AND INBOARD at the V's angle (tail.ivAngle)
    // toward the centreline, its tip tail.ivGap / 2 off it (the Shadow's two meet; here a gap is kept so each tip can
    // carry its own wheel - the tail's ground contact, 'sticking wheels on the fin tips'). Seen from behind the pair is a
    // V whose point hangs below the booms: each panel is a normal V's panel moved down, so the ruddervators mix as a V's
    // (the strips take their normals from these nodes - 62_gen_aero's T.vee branch). MEASURED (the probe at cruise, the
    // GEN_DEFAULT twin at 35 deg): d(yawLeft)/d(dr) +10 765 (the conventional twin's +5 508, the same sign), d(pitchUp)/
    // d(de) +14 093 (+11 460), the rudder's pitch 0.5 % of the elevator's; and the rudder's ROLL is still a V's (-3 146 /
    // dr, the fuselage V's -3 062): the panels' antisymmetric lift at +-0.68 m outweighs their side force below the CG,
    // which on a Shadow-like low tail would have made it proverse. Each panel is the fin's P4 truss laid
    // in its canted plane: front spar, hinge spar, the two thickness nodes either side of the plane, 2-3 bays; its root
    // section on the boom's tail triangle (the boom is the post); one cluster with that triangle.
    MB = genSurfMaterial(S, 'stab');
    const CT = (S.controls && S.controls.elevator && S.controls.elevator.chord > 0)
      ? S.controls.elevator.chord : 0.40;
    const sparF = R.tailSparFront == null ? 0.15 : R.tailSparFront;
    const dep = R.tailBoxDepth == null ? 0.08 : R.tailBoxDepth;
    const G = (t.ivAngle || 33) * Math.PI / 180, cG = CORE_MATH.cos(G), sG = CORE_MATH.sin(G);
    // G3801 (the user 4 Nov: "all possible options"): THE FOUR WAYS - up or down, in or out (genIvDir); an outward
    // panel's span is its own reach (genIvReach), an inward one's the booms' less half the gap
    const IVD = genIvDir(t), ud = IVD.up ? 1 : -1, io = IVD.out ? -1 : 1;
    const b1 = Math.max(0.25, genIvReach(t) / cG);                // one panel's own span, root to tip
    const hTap = t.hTaper == null ? 1 : t.hTaper;
    const cMean = t.ivS > 0 ? t.ivS / (2 * b1) : (t.hChord || 0.6);
    const cRootV = 2 * cMean / (1 + hTap), cTipV = hTap * cRootV;
    const chordV = u => cRootV + (cTipV - cRootV) * u;
    const yRoot = yAx(xStab);                                    // the boom's axis at the tail station
    const xFV = u => xStab + (sparF - 0.5) * chordV(u), xRV = u => xStab + (0.5 - CT) * chordV(u);
    const nV = Math.max(2, Math.min(3, Math.round(b1 / 0.55)));
    // the crowns at the tail station carry the tail tags (the first-tagged rule: the tail-arm rig, the gauge)
    for (const [sd, tg] of [['L', 'HTL'], ['R', 'HTR']]) { const q = chains[sd][iTail].T; nodes[q].tag = tg; if (sd === 'L') HTL = q; else HTR = q; }
    const panels = [];
    for (const [sd, sg] of [['R', 1], ['L', -1]]) {
      // along the panel (y, z) - down and inboard on the Shadow's (ud -1, io +1) - and its normal in that plane (up-ish)
      const dy = ud * sG, dz = -sg * io * cG, ny = cG, nz = sg * io * ud * sG;
      const at = u => [yRoot + dy * b1 * u, sg * bx + dz * b1 * u];
      const VF = [], VR = [], VX = [], VX2 = [];
      for (let i = 0; i <= nV; i++) {
        const u = i / nV, [y, z] = at(u), xm = 0.5 * (xFV(u) + xRV(u)), hd = 0.5 * dep * chordV(u);
        VF.push(N(xFV(u), y, z, 'VF')); VR.push(N(xRV(u), y, z, 'VR'));
        VX.push(SO(N(xm, y + ny * hd, z + nz * hd, 'VX'), hd - finHalf));
        VX2.push(SO(N(xm, y - ny * hd, z - nz * hd, 'VX'), hd - finHalf));
      }
      const [ya, za] = at(1 + 0.04 / b1);
      const apex = N(0.5 * (xFV(1) + xRV(1)), ya, za, sd === 'L' ? 'FIN2' : 'FIN');
      if (sd === 'L') FIN2 = apex; else FIN = apex;
      const q = chains[sd][iTail], prev = chains[sd][iTail - 1];
      for (const nd of [VF[0], VR[0], VX[0], VX2[0]]) {           // the root on the boom's tail
        B(nd, q.T, 'tail'); B(nd, q.I, 'tail'); B(nd, q.O, 'tail'); B(nd, prev.T, 'tail');
      }
      for (let i = 0; i <= nV; i++) {                             // the section diamond
        B(VF[i], VX[i], 'tail'); B(VX[i], VR[i], 'tail'); B(VR[i], VX2[i], 'tail'); B(VX2[i], VF[i], 'tail');
        B(VF[i], VR[i], 'tail');
      }
      for (let i = 0; i < nV; i++) {
        for (const [a2, b2] of [[VF[i], VF[i + 1]], [VR[i], VR[i + 1]], [VX[i], VX[i + 1]], [VX2[i], VX2[i + 1]]])
          B(a2, b2, 'tail');
        B(VF[i], VR[i + 1], 'tail'); B(VR[i], VF[i + 1], 'tail');
        for (const X of [VX, VX2]) {
          B(VF[i], X[i + 1], 'tail'); B(X[i], VF[i + 1], 'tail');
          B(VR[i], X[i + 1], 'tail'); B(X[i], VR[i + 1], 'tail');
        }
        const bayV = (b1 / nV) * 0.5 * (chordV(i / nV) + chordV((i + 1) / nV));
        cover(1.9 * bayV, [VF[i], VF[i + 1], VR[i], VR[i + 1], VX[i], VX[i + 1], VX2[i], VX2[i + 1]]
                            .concat(i === nV - 1 ? [apex] : []));
        const ribV = Math.max(1, Math.round((b1 / nV) / 0.4)) * 0.5 * (chordV(i / nV) + chordV((i + 1) / nV)) * 0.30;
        pt(VF[i + 1], 0.5 * ribV); pt(VR[i + 1], 0.5 * ribV);
      }
      for (const nd of [VF[nV], VR[nV], VX[nV], VX2[nV]]) B(apex, nd, 'tail');
      pt(apex, 1.15 * cTipV * 0.30);
      B(apex, VF[nV - 1], 'tail'); B(apex, VR[nV - 1], 'tail');
      panels.push({ VF, VR, VX, VX2, FIN: apex, side: sg, b1, chordV, nV });
      finCluster('FIN' + sd, [...VF, ...VR, ...VX, ...VX2, apex], [q.T, q.I, q.O, prev.T],
                 b1, chordV(0), MB, { front: VF[0], rear: VR[0], tip: apex });
    }
    TAIL = { vee: true, down: !IVD.up, out: IVD.out, panels, b1, chordV, nV, G, sparFront: sparF, rearV: 1 - CT, twin: true,
             VF: panels[0].VF, VR: panels[0].VR, VX: panels[0].VX, VX2: panels[0].VX2 };
    } else {
    MB = genSurfMaterial(S, 'stab');           // G213: the stab's own row
    const CT = (S.controls && S.controls.elevator && S.controls.elevator.chord > 0)
      ? S.controls.elevator.chord : 0.40;
    const CR = (S.controls && S.controls.rudder && S.controls.rudder.chord > 0)
      ? S.controls.rudder.chord : 0.42;
    const sparF = R.tailSparFront == null ? 0.15 : R.tailSparFront;
    const dep = R.tailBoxDepth == null ? 0.08 : R.tailBoxDepth;
    const hTap = t.hTaper == null ? 1 : t.hTaper;
    const semiH = Math.max(bx, 0.5 * (t.hSpan || 2 * bx));     // the drawn semispan, the boom at least
    const hc = t.Sh / (2 * semiH);                              // the mean chord
    const cRootH = 2 * hc / (1 + hTap), cTipH = hTap * cRootH;
    // ONE TRUSS ACROSS, NO JOINT AT THE CENTRE. The first cut built the
    // conventional's two halves meeting through a 0.12 m carry-through: on
    // a fuselage that joint sits on the post; between two booms it is a
    // HINGE (its moment arm is the box depth, 5 cm), and the bridge folded
    // at the centre under ±50 N — the halves hung from the booms, the fins
    // rolled a metre inward, the stab centre dropped 1.25 m. The centre
    // station is one node set shared by both sides' arrays (z 0), so every
    // bay runs continuous through it and the strips' per-side walk holds.
    const zRootH = 0;
    const chordH = z => cRootH + (cTipH - cRootH) * Math.min(1, Math.max(0, z / semiH));
    // TWIN4B-STAB: a stab drawn UNDER the crown flies there too (it was held up on the crown: the 4b's, drawn at the
    // middle of the boom, flew 10 cm above its own skin). Within 2 cm of the crown it is on the crown (onCrown, below)
    const yStab = (t.stabY != null && Math.abs(t.stabY - (yAx(xStab) + kv * rAt(xStab))) > 0.02)
      ? t.stabY : yAx(xStab) + kv * rAt(xStab);
    const xFH = z => xStab + (sparF - 0.5) * chordH(z);
    const xRH = z => xStab + (0.5 - CT) * chordH(z);
    // stations: the centre pair, the wing's pitch out to the BOOM (a station
    // exactly on it), then one bay outboard when the drawn stab runs past it
    const nH = Math.max(2, Math.min(4, Math.round((bx - zRootH) / 0.55)));
    const zsH = [zRootH];
    for (let i = 1; i <= nH; i++) zsH.push(zRootH + (bx - zRootH) * i / nH);
    const iBoom = zsH.length - 1;
    if (semiH > bx + 0.12) zsH.push(semiH);
    const nB = zsH.length - 1;
    // THE TAGGED TAIL NODES FIRST (the first-tagged rule every consumer
    // keys off): the stab's own point on each boom, mid-chord at the drawn
    // stab station — what the tail-arm rig loads, the gauge reads and the
    // game's tail assembly anchors on
    // ...AND WHERE THE STAB SITS ON THE BOOM'S CROWN (stabY unset: yStab is
    // the crown at xStab, which is the tail station's x) that point IS the
    // tail triangle's top: the tag goes on that node (REVIEW 2026-10-04
    // B10 — a second node on top of it was two zero-length members, strain
    // Infinity on every twin-boom shakedown). The aliased node's ties to I,
    // O and the bay before are the boom's own members already.
    const onCrown = sd => {
      const q = chains[sd][iTail].T;
      return Math.hypot(P[q][0] - xStab, P[q][1] - yStab, Math.abs(P[q][2]) - bx) < 1e-3 ? q : -1;
    };
    const aL = onCrown('L'), aR = onCrown('R');
    if (aL >= 0) { HTL = aL; nodes[aL].tag = 'HTL'; } else HTL = N(xStab, yStab, -bx, 'HTL');
    if (aR >= 0) { HTR = aR; nodes[aR].tag = 'HTR'; } else HTR = N(xStab, yStab, bx, 'HTR');
    // T2.3 (140): the incidence on the twin boom's stab too (LE up +)
    const tanI = Math.tan(((t.hInc || 0) * Math.PI) / 180);
    const yR = z => yStab - (xRH(z) - xFH(z)) * tanI;
    const HF = { L: [], R: [] }, HR = { L: [], R: [] }, HB = { L: [], R: [] };
    const C0 = { F: N(xFH(0), yStab, 0, 'HF'), R: N(xRH(0), yR(0), 0, 'HR'),
                 B: SO(N(0.5 * (xFH(0) + xRH(0)), yStab - dep * chordH(0) - 0.5 * (xRH(0) - xFH(0)) * tanI, 0, 'HB'), dep * chordH(0) - stHalf) };
    for (const [sd, sg] of [['L', -1], ['R', 1]]) {
      HF[sd] = zsH.map((z, i) => i === 0 ? C0.F : N(xFH(z), yStab, sg * z, 'HF'));
      HR[sd] = zsH.map((z, i) => i === 0 ? C0.R : N(xRH(z), yR(z), sg * z, 'HR'));
      HB[sd] = zsH.map((z, i) => i === 0 ? C0.B : SO(N(0.5 * (xFH(z) + xRH(z)), yStab - dep * chordH(z) - 0.5 * (xRH(z) - xFH(z)) * tanI, sg * z, 'HB'), dep * chordH(z) - stHalf));
      // the station ON THE BOOM is a PYRAMID on the boom's tail triangle:
      // its three spar nodes and the tagged node each tie to T, I, O and to
      // the bay before (out of the triangle's plane) — the boom is the post
      const q = chains[sd][iTail], prev = chains[sd][iTail - 1];
      const H = sd === 'L' ? HTL : HTR;
      for (const nd of [HF[sd][iBoom], HR[sd][iBoom], HB[sd][iBoom], H]) {
        if (nd === q.T) continue;                                // B10: aliased, its ties are the boom's
        B(nd, q.T, 'tail'); B(nd, q.I, 'tail'); B(nd, q.O, 'tail'); B(nd, prev.T, 'tail');
      }
      B(H, HF[sd][iBoom], 'tail'); B(H, HR[sd][iBoom], 'tail'); B(H, HB[sd][iBoom], 'tail');
      if (iBoom > 0) { B(H, HF[sd][iBoom - 1], 'tail'); B(H, HR[sd][iBoom - 1], 'tail'); }
      for (let i = (sd === 'R' ? 1 : 0); i <= nB; i++) {         // the section triangle (the centre's once)
        B(HF[sd][i], HR[sd][i], 'tail'); B(HF[sd][i], HB[sd][i], 'tail'); B(HR[sd][i], HB[sd][i], 'tail');
      }
      for (let i = 0; i < nB; i++) {
        const f0 = HF[sd][i], f1 = HF[sd][i + 1], r0 = HR[sd][i], r1 = HR[sd][i + 1];
        const b0 = HB[sd][i], b1 = HB[sd][i + 1];
        B(f0, f1, 'tail'); B(r0, r1, 'tail'); B(b0, b1, 'tail'); // the three chords
        B(f0, r1, 'tail'); B(r0, f1, 'tail');                   // rule 4: the plan's diagonals
        B(f0, b1, 'tail'); B(b0, f1, 'tail');                   // ...and the two faces'
        B(r0, b1, 'tail'); B(b0, r1, 'tail');
        const zi = zsH[i], zo = zsH[i + 1];
        cover(1.9 * (zo - zi) * 0.5 * (chordH(zi) + chordH(zo)), [f0, f1, r0, r1, b0, b1]);
        const nRib = Math.max(1, Math.round((zo - zi) / 0.4));
        const ribM = nRib * 0.5 * (chordH(zi) + chordH(zo)) * 0.30;
        pt(f1, 0.5 * ribM); pt(r1, 0.5 * ribM);
      }
      // an overhang's tip carries the bow (G235); the boom-end stab has none
      if (nB > iBoom) pt(HF[sd][nB], 1.15 * cTipH * 0.30);
    }
    // ---- THE FINS, one a boom, up from the tail triangle -------------------
    MB = genSurfMaterial(S, 'fin');            // G213
    const crownY = yAx(xStab) + kv * rAt(xStab);
    const finTopB = crownY + t.vHeight * 0.82;   // vHeight is measured from the crown
    const hV = finTopB - crownY;
    const xFin = Math.max(x0 + 0.5 * len, xTip - 0.30 * t.vChord);
    const vTap = t.vTaper == null ? 1 : t.vTaper;
    const vc = (0.5 * t.Sv) / Math.max(0.05, hV);              // one fin's mean chord
    const cRootV = 2 * vc / (1 + vTap), cTipV = vTap * cRootV;
    const chordV = u => cRootV + (cTipV - cRootV) * u;
    const rakeV = (xFin - xStab) / Math.max(0.05, hV);           // the apex sits where the drawn fin's top is
    const xFV = u => xStab + rakeV * hV * u + (sparF - 0.5) * chordV(u);
    const xRV = u => xStab + rakeV * hV * u + (0.5 - CR) * chordV(u);
    const nV = Math.max(2, Math.min(3, Math.round(hV / 0.55)));
    const fins = [];
    FIN = N(xFin, finTopB, bx, 'FIN');           // the tags consumers key off: the apexes FIRST
    FIN2 = N(xFin, finTopB, -bx, 'FIN2');
    for (const [sd, sg, apex] of [['R', 1, FIN], ['L', -1, FIN2]]) {
      const VF = [], VR = [], VX = [], VX2 = [];
      for (let i = 0; i <= nV; i++) {
        const u = i / nV, y = crownY + hV * u, xm = 0.5 * (xFV(u) + xRV(u));
        VF.push(N(xFV(u), y, sg * bx, 'VF')); VR.push(N(xRV(u), y, sg * bx, 'VR'));
        VX.push(SO(N(xm, y, sg * bx + 0.5 * dep * chordV(u), 'VX'), 0.5 * dep * chordV(u) - finHalf));
        VX2.push(SO(N(xm, y, sg * bx - 0.5 * dep * chordV(u), 'VX'), 0.5 * dep * chordV(u) - finHalf));
      }
      const q = chains[sd][iTail], prev = chains[sd][iTail - 1];
      for (const nd of [VF[0], VR[0], VX[0], VX2[0]]) {         // the root on the boom's tail
        B(nd, q.T, 'tail'); B(nd, q.I, 'tail'); B(nd, q.O, 'tail'); B(nd, prev.T, 'tail');
      }
      for (let i = 0; i <= nV; i++) {                           // the section diamond
        B(VF[i], VX[i], 'tail'); B(VX[i], VR[i], 'tail'); B(VR[i], VX2[i], 'tail'); B(VX2[i], VF[i], 'tail');
        B(VF[i], VR[i], 'tail');
      }
      for (let i = 0; i < nV; i++) {
        for (const [a, b] of [[VF[i], VF[i + 1]], [VR[i], VR[i + 1]], [VX[i], VX[i + 1]], [VX2[i], VX2[i + 1]]])
          B(a, b, 'tail');                                      // the four chords
        B(VF[i], VR[i + 1], 'tail'); B(VR[i], VF[i + 1], 'tail'); // the plane's diagonals
        for (const X of [VX, VX2]) {                            // the faces'
          B(VF[i], X[i + 1], 'tail'); B(X[i], VF[i + 1], 'tail');
          B(VR[i], X[i + 1], 'tail'); B(X[i], VR[i + 1], 'tail');
        }
        const bayV = (hV / nV) * 0.5 * (chordV(i / nV) + chordV((i + 1) / nV));
        cover(1.9 * bayV, [VF[i], VF[i + 1], VR[i], VR[i + 1], VX[i], VX[i + 1], VX2[i], VX2[i + 1]]
                            .concat(i === nV - 1 ? [apex] : []));
        const ribV = Math.max(1, Math.round((hV / nV) / 0.4)) * 0.5 * (chordV(i / nV) + chordV((i + 1) / nV)) * 0.30;
        pt(VF[i + 1], 0.5 * ribV); pt(VR[i + 1], 0.5 * ribV);
      }
      for (const nd of [VF[nV], VR[nV], VX[nV], VX2[nV]]) B(apex, nd, 'tail');
      pt(apex, 1.15 * cTipV * 0.30);           // the apex's bow (G235)
      B(apex, VF[nV - 1], 'tail'); B(apex, VR[nV - 1], 'tail');
      fins.push({ VF, VR, VX, VX2, FIN: apex, side: sg, hV, chordV, nV });
      // G327: the fin as one cluster with the boom's tail station it stands on
      finCluster('FIN' + sd, [...VF, ...VR, ...VX, ...VX2, apex], [q.T, q.I, q.O, prev.T],
                 hV, chordV(0), MB, { front: VF[0], rear: VR[0], tip: apex });
    }
    TAIL = { HF, HR, HB, zsH, semiH, zRootH, chordH, hV, chordV, nV,
             VF: fins[0].VF, VR: fins[0].VR, VX: fins[0].VX, VX2: fins[0].VX2, fins,
             sparFront: sparF, rearH: 1 - CT, rearV: 1 - CR, twin: true };
    }
    BOOMS = { L: chains.L, R: chains.R, r: r0, r1, kv, x0, len, iRoot, iTail, xs, k: TUBE ? 1 : tbK, tube: TUBE };
  } else if (isV) {
  // the V keeps its two tip nodes on four members each (the ruddervator
  // pair is one surface, raked; a truss for it is its own chantier)
  // LAZAIR: A V HUNG DOWN ON ITS TIP WHEELS (gear.vTip, with the wheel where the gear layer drew it) puts its tip nodes
  // AT the drawn tips - right over the wheels, so each wheel's leg stands straight under its tip (a wheel hung off a node
  // 0.4 m ahead of it swung up about the leg: measured on the Chinook-Lazair, the tail sat on its tips) - and ties the
  // two tips together (internal): the panels' only anchors are the boom's own narrow ring, so a tip loaded upward
  // rotated about the boom's axis; with the tie the Lambda is a triangle. Every other V: the lines below, to the bit
  const VTd = t.vAngle < 0 && S.gear && S.gear.vTip && S.gear.vTip.z > 0 ? S.gear.vTip : null;
  const vtW = !VTd ? null : VTd.mode === 'tail' ? (S.gear.twX != null && S.gear.twY != null ? [S.gear.twX, S.gear.twY] : null)
            : (VTd.x != null && VTd.y != null ? [VTd.x, VTd.y] : null);
  [HTL, HTR] = vtW ? NM(vtW[0], vtW[1] + (VTd.R || 0.10) + (VTd.fork || 0), VTd.z, 'HT') : NM(t.hX, stabY, 0.5 * t.hSpan, 'HT');
  // LAZAIR-TWIN (24 Nov): ON TIP WHEELS THE TIES ARE THE PANELS' SPARS. A V on its tip wheels stands on these four
  // members a side; built as the rod's own lattice (class 'fus' aft of the box: the rod row's section, the user's 0.7 mm
  // wall) nine of them yielded under the tail's 50 N a tip at the spawn and again on every take-off. They are the
  // panel's structure - the tail's class (the stab's truss gauge), as the twin booms' V panels are. Only for the EXTRA
  // wheels (the user's Lazair, a tricycle's tips): the tips as the tail wheel (mode 'tail', GATE TAILWHEEL K5's Chinook-
  // Lazair) keep 'fus' - re-classed, its roll-out ground-looped (157 deg) on master 237aa5754's stance. Every other V: 'fus'
  const VC = vtW && VTd.mode === 'extra' ? 'tail' : 'fus';
  for (const [H, side] of [[HTL, 'L'], [HTR, 'R']]) {
    B(H, TPB, VC); B(H, TPT, VC);
    B(H, side === 'L' ? last.BL : last.BR, VC);
    B(H, side === 'L' ? last.TL : last.TR, VC);
  }
  if (vtW) B(HTL, HTR, VC, false, 'inner');
  // LAZAIR-TWIN (24 Nov, the user: "an option for a stabilisation bar holding the fins together, say mid length? Should
  // avoid the yielding"): THE V's BAR (tail.vBar, its station along the panels, 0 the root .. 1 the tip; the stab page's
  // row, ABSENT at its default). A tube across the V at that station: a node on each panel's line from the tail post to
  // its tip, tied to the tip, the post and its ring corner (the panel's spar carried to the bar), the two joined by the
  // bar - a second path for the tip's load beside the tip's own four ties. The bar and its two clamps billed at
  // GEN_RULES-free 0.35 kg a side (INFERRED: a 25 mm alloy tube, ~0.45 kg/m, and its fittings). No key: the lines above
  const VBk = vtW && t.vBar > 0 ? Math.max(0.1, Math.min(0.9, +t.vBar)) : 0;
  if (VBk) {
    const pc = [0.5 * (P[TPB][0] + P[TPT][0]), 0.5 * (P[TPB][1] + P[TPT][1]), 0], VBn = [];
    for (const [H, side] of [[HTL, 'L'], [HTR, 'R']]) {
      const h = P[H], q = N(pc[0] + (h[0] - pc[0]) * VBk, pc[1] + (h[1] - pc[1]) * VBk, h[2] * VBk, 'VBAR' + side);
      B(q, H, 'tail'); B(q, TPB, 'tail'); B(q, TPT, 'tail'); B(q, side === 'L' ? last.BL : last.BR, 'tail');
      pt(q, 0.35); VBn.push(q);
    }
    B(VBn[0], VBn[1], 'tail');
  }
  cover(1.9 * t.Svt, [HTL, HTR, TPB, TPT]);
  } else {
  // ---- THE TAIL IN THE WING'S IDIOM (TAIL CHANTIER 2 P4) --------------------
  // Two tip nodes on four members each to the post and the last ring, no
  // spar between them, three members for the fin: that was D2 — 60 % of the
  // stab's load and half its skin booked to the fuselage, the incidence
  // welded to the body axes, the tail absent from the load test. The stab
  // is a TWO-SPAR TRUSS now: stations at the wing's own pitch (0.55 m a
  // bay, 2..4 of them) on the planform the join describes — gross Sh over
  // hSpan for the mean chord, hTaper (tip over root) for the trapezoid, the
  // elevator's chord fraction for the REAR spar (the hinge is a spar), the
  // front spar at GEN_RULES.tailSparFront — each bay a rib and two
  // diagonals (the wing's rule 4), the root pair tied to the post and the
  // last ring (as the tips were) and carried THROUGH (HF0L–HF0R,
  // HR0L–HR0R: the tips were never joined), the skin billed bay by bay
  // where it is. The fin is the same up the post, the apex following the
  // rake. The TIP nodes keep their tags and are made FIRST — app.js's
  // shadow proxy, _base_app, GATE TAKEOFF's stab roll and the tailwheel
  // wires key on the first node so tagged — hung on the last rib; the apex
  // keeps FIN. Every member is class 'tail': the surface material's wing
  // row at GEN_RULES.tailK (B() says how).
  const semiH = 0.5 * t.hSpan;
  [HTL, HTR] = NM(t.hX, stabY, semiH, 'HT');
  const CT = (S.controls && S.controls.elevator && S.controls.elevator.chord > 0)
    ? S.controls.elevator.chord : 0.40;
  const CR = (S.controls && S.controls.rudder && S.controls.rudder.chord > 0)
    ? S.controls.rudder.chord : 0.42;
  const sparF = R.tailSparFront == null ? 0.15 : R.tailSparFront;
  const hTap = t.hTaper == null ? 1 : t.hTaper;
  const hc = t.Sh / t.hSpan;                                   // the mean chord
  const cRootH = 2 * hc / (1 + hTap), cTipH = hTap * cRootH;
  const zRootH = Math.max(0.03, Math.min(0.4 * semiH, S.fuse.tailW || 0.08));
  const chordH = z => cRootH + (cTipH - cRootH) * Math.min(1, Math.max(0, z / semiH));
  const xFH = z => t.hX + (sparF - 0.5) * chordH(z);
  const xRH = z => t.hX + (0.5 - CT) * chordH(z);
  const nH = Math.max(2, Math.min(4, Math.round(semiH / 0.55)));
  const zsH = [zRootH];
  for (let i = 1; i <= nH; i++) zsH.push(zRootH + (semiH - zRootH) * i / nH);
  // A PLANE LATTICE HAS NO STIFFNESS OUT OF ITS PLANE (measured on the
  // first cut: the fin folded flat under its side load, −100 % of its
  // height), which is why the wing carries a BOX under its spars. The tail
  // is a PRISM: a third chord (HB) under each stab station at the tail's
  // own depth (GEN_RULES.tailBoxDepth × chord), and a pair (VX) either side
  // of the fin — the twin boom's own three-chord idiom.
  const dep = R.tailBoxDepth == null ? 0.08 : R.tailBoxDepth;
  // T2.3 (140): THE INCIDENCE — the front spar stays at stabY, the rear one
  // drops by the spar spacing x tan(hInc) (LE up +, x aft +); the aero
  // reads the stab's chord off these nodes, so the tail flies its setting
  const tanI = Math.tan(((t.hInc || 0) * Math.PI) / 180);
  // FIN-MOUNT (10 Nov, the user on the Petrel's tail: "the rudder really ... gets completely confused"): A STAB RAISED
  // UP THE FIN HANGS ON THE FIN. Its root and tip ties ran to the post and the last ring whatever its height - right
  // for a Cub's stab on the cone, but a cruciform stab 0.37 m up the fin drew them as long diagonals and wires down
  // through the rudder. Raised clear of the post's top (more than 0.15 m), the fin gets a row AT the stab's height
  // and the stab's roots tie to that row, its tips' up-and-down wires to the rows above and below (the Cub's own
  // brace, carried up the fin). On the cone (every stab under that line): the rule below, to the bit.
  // (REAL-CANON, A0 13 Nov: latent - a tail stated `drawn` only, its card's tailDrawn row: the Super Petrel V4.2's)
  const stabOnFin = !!t.drawn && (stabY - P[TPT][1]) > 0.15;
  const stabTips = [];
  const HF = { L: [], R: [] }, HR = { L: [], R: [] }, HB = { L: [], R: [] };
  for (const [sd, sg] of [['L', -1], ['R', 1]]) {
    HF[sd] = zsH.map(z => N(xFH(z), stabY, sg * z, 'HF'));
    HR[sd] = zsH.map(z => N(xRH(z), stabY - (xRH(z) - xFH(z)) * tanI, sg * z, 'HR'));
    HB[sd] = zsH.map(z => SO(N(0.5 * (xFH(z) + xRH(z)), stabY - dep * chordH(z) - 0.5 * (xRH(z) - xFH(z)) * tanI, sg * z, 'HB'), dep * chordH(z) - stHalf));
    const ring = sd === 'L' ? [last.TL, last.BL] : [last.TR, last.BR];
    if (!stabOnFin) for (const nd of [HF[sd][0], HR[sd][0], HB[sd][0]]) {
      B(nd, TPB, 'tail'); B(nd, TPT, 'tail');
      for (const r of ring) B(nd, r, 'tail');
      if (R.tailRootFrame) for (const r of (sd === 'L' ? [last.TR, last.BR] : [last.TL, last.BL])) if (tieLong(nd, r)) B(nd, r, 'tail');   // WS-536: the frame's far side
    }
    for (let i = 0; i <= nH; i++) {                           // the section triangle
      B(HF[sd][i], HR[sd][i], 'tail'); B(HF[sd][i], HB[sd][i], 'tail'); B(HR[sd][i], HB[sd][i], 'tail');
    }
    for (let i = 0; i < nH; i++) {
      const f0 = HF[sd][i], f1 = HF[sd][i + 1], r0 = HR[sd][i], r1 = HR[sd][i + 1];
      const b0 = HB[sd][i], b1 = HB[sd][i + 1];
      B(f0, f1, 'tail'); B(r0, r1, 'tail'); B(b0, b1, 'tail'); // the three chords
      B(f0, r1, 'tail'); B(r0, f1, 'tail');                   // rule 4: the plan's diagonals
      B(f0, b1, 'tail'); B(b0, f1, 'tail');                   // ...and the two faces'
      B(r0, b1, 'tail'); B(b0, r1, 'tail');
      const zi = zsH[i], zo = zsH[i + 1];
      // the skin on the whole section — the box chord and, on the last
      // bay, the tip node too: a node lighter than the substep rule's
      // 0.5 kg floor is what folded the first cut's fin at its first frame
      const H = sd === 'L' ? HTL : HTR;
      cover(1.9 * (zo - zi) * 0.5 * (chordH(zi) + chordH(zo)),
            i === nH - 1 ? [f0, f1, r0, r1, b0, b1, H] : [f0, f1, r0, r1, b0, b1]);
      // ribs, as the wing's: one every 0.4 m of span, hung on the spars
      const nRib = Math.max(1, Math.round((zo - zi) / 0.4));
      const ribM = nRib * 0.5 * (chordH(zi) + chordH(zo)) * 0.30;
      pt(f1, 0.5 * ribM); pt(r1, 0.5 * ribM);
    }
    const H = sd === 'L' ? HTL : HTR;                         // the tip, on the last section
    B(H, HF[sd][nH], 'tail'); B(H, HR[sd][nH], 'tail'); B(H, HB[sd][nH], 'tail');
    // THE TIP BOW (G235): the outboard edge is a formed bow closing the two
    // spars over an arc about 1.15 chords long, at the rib's own linear
    // density — and it is the one rib the loop above never bills (it bills
    // stations 1..n). Without it the tip carried its cover share alone,
    // 0.26 kg, and the 0.13 m box chord hanging off a node that light set
    // the timestep for the WHOLE aeroplane: omega 2200, 82 substeps.
    pt(H, 1.15 * cTipH * 0.30);
    // THE BRACES (measured on the first cut): the tip's three members lie in
    // its own station's plane, a mechanism (GATE BIPLANE's rank read one
    // short), and a root pair a hand's width apart let the stab ROLL on the
    // post through a taxi — 8.4° against the mains where the old tips held
    // 3.1° (two tail-class struts to the post: 6.1°). A Cub braces its stab
    // with steel WIRES from the tips up to the fin post and down to its foot
    // — tension-only, the G185 wire law, drawn — and the tip still ties to
    // the last ring's pair as the old tips did (the lattice's own roll path)
    // (FIN-MOUNT: the tip's wires go up and down the fin, below; its ties to the last ring stay - they are the stab's
    // roll path, G199.5: hung on the fin alone the v7 ultralight's stab rolled 5.4 deg on its mains through the taxi)
    // WS-557 (Deform 23 Dec, A0's go): THE TIP TIES' STIFFNESS ROW (tail.tieK, the stab page's stTieK; ABSENT at 1). These
    // two members a side are the stab's roll path to the fuselage; on the Archaeopteryx (0.13 kg of stab fittings, the
    // fleet's 2-4 kg) the stab rocked on them at 9 Hz and the prop wash pumped it into a flutter (W10 deform-archmodes /
    // ringk: x4 marginal, x10 decays; W10 deform-ringfleet: no other card's tail grows, so no fleet floor). A heavier tube,
    // honestly: its section, its k and its mass all x tieK. Absent: the members as before, to the bit
    const TIEK = S.tail.tieK > 1 ? { kMul: S.tail.tieK, aMul: S.tail.tieK, massK: S.tail.tieK } : undefined;
    if (stabOnFin) { stabTips.push([H, sd]); for (const r of ring) B(H, r, 'tail', undefined, undefined, undefined, TIEK); continue; }
    // (PHYSICS-AUDIT step 2: `ext` - in the wind - only on a wire-braced tailplane, genTailBraced; a cantilever's
    //  wires stand for the spar the lattice does not have: the same members, no drag, nothing to draw)
    B(H, TPT, 'wire', genTailBraced(S), 'wire', null, { tens: true, pre: 5e-4 });
    B(H, TPB, 'wire', genTailBraced(S), 'wire', null, { tens: true, pre: 5e-4 });
    for (const r of ring) B(H, r, 'tail', undefined, undefined, undefined, TIEK);
  }
  B(HF.L[0], HF.R[0], 'tail'); B(HR.L[0], HR.R[0], 'tail');   // the carry-through
  B(HB.L[0], HB.R[0], 'tail');
  cover(1.9 * 2 * zRootH * 0.5 * (chordH(0) + chordH(zRootH)), [HF.L[0], HF.R[0], HR.L[0], HR.R[0]]);
  // STABILATOR (1 Dec): the all-moving tail's pivot tube, its bearings and its mass balance (forward of the pivot, in
  // the cone) - GEN_STABILATOR's ESTIMATE on the stab's root front nodes, the tail section's bill
  if (genStabilatorOf(S)) { const hw = GEN_STABILATOR.hwKg + GEN_STABILATOR.hwKgM2 * (+t.Sh || 0); pt(HF.L[0], 0.5 * hw); pt(HF.R[0], 0.5 * hw); }
  // THE FIN'S OWN MATERIAL (G116): the stab was billed above under the
  // tail section's default; the fin bills its own from here — sec('gear')
  // below resets the marker, so nothing after can inherit it by accident
  MB = genSurfMaterial(S, 'fin');            // G213
  // the fin's apex node follows the RAKE, so the truss leans with the fin the
  // skin draws instead of standing upright inside a swept one
  const rakeV = Math.tan((t.vSweep || 0) * Math.PI / 180);
  // G2640 (the KEEL row): the truss roots where the drawn fin does - up to the
  // tail's own depth below the post's top (tail.vRootDrop; 0 = on the post)
  const yV0 = lastST.yt - Math.max(0, Math.min(lastST.yt - lastST.yb, t.vRootDrop || 0));
  const hV = finTopY - yV0;                                    // the truss's own height
  FIN = N(t.vX + rakeV * hV, finTopY, 0, 'FIN');
  const vTap = t.vTaper == null ? 1 : t.vTaper;
  // FIN-KEEL (21 Dec): the keel tab (tail.keel) flies under the post, where it is drawn; the truss carries the rest
  // (no keel: Ak 0, the same number as ever)
  const Ak = t.keel ? t.keel.S : 0;
  const vc = (t.Sv - Ak) / hV;                                 // the mean chord over the truss
  const cRootV = 2 * vc / (1 + vTap), cTipV = vTap * cRootV;
  const chordV = u => cRootV + (cTipV - cRootV) * u;
  const xFV = u => t.vX + rakeV * hV * u + (sparF - 0.5) * chordV(u);
  const xRV = u => t.vX + rakeV * hV * u + (0.5 - CR) * chordV(u);
  const nV = Math.max(2, Math.min(3, Math.round(hV / 0.55)));
  // (FIN-MOUNT: the interior row nearest the raised stab moves to its height - the stab's roots land on it)
  const uV = []; for (let i = 0; i <= nV; i++) uV.push(i / nV);
  let jStab = -1;
  if (stabOnFin) {
    const us = (stabY - yV0) / hV;
    if (us > 0.5 / nV && us < 1 - 0.5 / nV) {
      jStab = 1; for (let i = 1; i < nV; i++) if (Math.abs(uV[i] - us) < Math.abs(uV[jStab] - us)) jStab = i;
      uV[jStab] = us;
    }
  }
  const VF = [], VR = [], VX = [], VX2 = [];
  for (let i = 0; i <= nV; i++) {
    const u = uV[i], y = yV0 + hV * u, xm = 0.5 * (xFV(u) + xRV(u));
    VF.push(N(xFV(u), y, 0, 'VF')); VR.push(N(xRV(u), y, 0, 'VR'));
    // the pair either side: the fin's own thickness, a diamond section
    VX.push(SO(N(xm, y, 0.5 * dep * chordV(u), 'VX'), 0.5 * dep * chordV(u) - finHalf));
    VX2.push(SO(N(xm, y, -0.5 * dep * chordV(u), 'VX'), 0.5 * dep * chordV(u) - finHalf));
  }
  for (const nd of [VF[0], VR[0], VX[0], VX2[0]]) {
    // FIN-MOUNT (10 Nov): A ROOT AHEAD OF THE LAST RING STANDS ON THE BAY UNDER IT TOO. A swept fin's root runs forward
    // along the boom (the Petrel's front spar 0.8 m ahead of the post) and hung on the post alone. Ahead of the last
    // ring, the root node also ties to the top pair of the ring before it (the last ring's pair it already has). The post
    // ties stay: they are what holds the post's top square for a stab on the cone (GATE TAKEOFF's stab roll, G199.5:
    // taken off, the stand's stab rolled 5-6 deg on its post through the taxi). Over the last ring or aft of it: to the bit
    const xn = P[nd][0];
    let k = -1;
    if (xn < lastST.x - 0.02) for (let i = ST.length - 2; i >= 0; i--) if (ST[i].x <= xn) { k = i; break; }
    if (t.drawn && k >= 0 && F[k] && F[k] !== last) { B(nd, F[k].TL, 'tail'); B(nd, F[k].TR, 'tail'); }   // (latent, as above)
    B(nd, TPT, 'tail'); B(nd, TPB, 'tail');                   // the root, the keel row to TPB
    B(nd, last.TL, 'tail'); B(nd, last.TR, 'tail');
    if (R.tailRootFrame) { if (tieLong(nd, last.BL)) B(nd, last.BL, 'tail'); if (tieLong(nd, last.BR)) B(nd, last.BR, 'tail'); }   // WS-536: the frame's bottom pair
  }
  for (let i = 0; i <= nV; i++) {                             // the section diamond
    B(VF[i], VX[i], 'tail'); B(VX[i], VR[i], 'tail'); B(VR[i], VX2[i], 'tail'); B(VX2[i], VF[i], 'tail');
    B(VF[i], VR[i], 'tail');
  }
  // HULL-B22: THE FIN ENGINE - its mount pair at the engine's station, braced to the fin's front spar, its section pair
  // and its rear spar at the nearest height and to the front spar at the next one up and down (the drawn tubes' feet),
  // the engine and its blades' mass on the pair
  for (const { e, iE, m } of finEng) {
    let j = 0, dj = Infinity;
    for (let i = 0; i <= nV; i++) { const d = Math.abs(P[VF[i]][1] - e.y); if (d < dj) { dj = d; j = i; } }
    const [FL, FR] = NM(e.x, e.y, 0.07, 'ENG');
    B(FL, FR, 'tail');
    for (const n of [FL, FR]) {
      for (const q of [VF[j], VX[j], VX2[j], VR[j]]) B(n, q, 'tail');
      if (j > 0) B(n, VF[j - 1], 'tail');
      if (j < nV) B(n, VF[j + 1], 'tail');
    }
    pt(FL, 0.5 * m); pt(FR, 0.5 * m);
    engNodes.push(FL, FR); engIdx.push(iE, iE);
    if (!(EL >= 0)) { EL = FL; ER = FR; }   // (EL was engNodes[0]: undefined before a fin engine)
  }
  for (let i = 0; i < nV; i++) {
    const ch = [[VF[i], VF[i + 1]], [VR[i], VR[i + 1]], [VX[i], VX[i + 1]], [VX2[i], VX2[i + 1]]];
    for (const [a, b] of ch) B(a, b, 'tail');                 // the four chords
    B(VF[i], VR[i + 1], 'tail'); B(VR[i], VF[i + 1], 'tail'); // the plane's diagonals
    for (const X of [VX, VX2]) {                              // the faces'
      B(VF[i], X[i + 1], 'tail'); B(X[i], VF[i + 1], 'tail');
      B(VR[i], X[i + 1], 'tail'); B(X[i], VR[i + 1], 'tail');
    }
    const bayV = hV * (uV[i + 1] - uV[i]) * 0.5 * (chordV(uV[i]) + chordV(uV[i + 1]));
    cover(1.9 * bayV, [VF[i], VF[i + 1], VR[i], VR[i + 1], VX[i], VX[i + 1], VX2[i], VX2[i + 1]]
                        .concat(i === nV - 1 ? [FIN] : []));
    const ribV = Math.max(1, Math.round((hV * (uV[i + 1] - uV[i])) / 0.4)) * 0.5 * (chordV(uV[i]) + chordV(uV[i + 1])) * 0.30;
    pt(VF[i + 1], 0.5 * ribV); pt(VR[i + 1], 0.5 * ribV);
  }
  for (const nd of [VF[nV], VR[nV], VX[nV], VX2[nV]]) B(FIN, nd, 'tail');   // the apex on the last section
  pt(FIN, 1.15 * cTipV * 0.30);              // the apex's bow (G235), as the tips'
  B(FIN, VF[nV - 1], 'tail'); B(FIN, VR[nV - 1], 'tail');   // ...and out of its plane (the same mechanism)
  // FIN-MOUNT: the raised stab's roots on the fin's row at its height (its own side's section node, both spars, the
  // rows above and below for depth), its tips braced up and down the fin as a Cub's to its post (tension wires)
  if (stabOnFin) {
    const j = jStab >= 1 ? jStab : 1;
    for (const sd of ['L', 'R']) {
      const XS = sd === 'R' ? VX : VX2;
      for (const nd of [HF[sd][0], HR[sd][0], HB[sd][0]]) {
        B(nd, VF[j], 'tail'); B(nd, VR[j], 'tail'); B(nd, XS[j], 'tail');
        B(nd, XS[j - 1], 'tail'); B(nd, XS[Math.min(nV, j + 1)], 'tail');
      }
    }
    for (const [H, sd] of stabTips) {
      const XS = sd === 'R' ? VX : VX2;
      B(H, XS[Math.min(nV, j + 1)], 'wire', genTailBraced(S), 'wire', null, { tens: true, pre: 5e-4 });
      B(H, XS[j - 1], 'wire', genTailBraced(S), 'wire', null, { tens: true, pre: 5e-4 });
    }
  }
  // G327: the fin as one cluster with the post and the last ring it stands on
  finCluster('FIN', [...VF, ...VR, ...VX, ...VX2, FIN], [TPT, TPB, last.TL, last.TR],
             hV, chordV(0), MB, { front: VF[0], rear: VR[0], tip: FIN });
  // FIN-KEEL: the tab's quarter-chord point (x aft of the root's mid-chord, under the post's top) as non-negative
  // weights on nodes that stand there already (no new node: a light one would set the integrator's step, G457);
  // outside their triangle, its nearest point. Its skin as the fin's bays bill theirs.
  // KEEL-BODY (25 Dec, DMGINTEGRITY): the tab hangs UNDER THE POST - body structure - so it is weighed on BODY nodes
  // only: the post's top and bottom and the last ring's bottom pair (as one centreline point, half its weight on each
  // side). It was on [TPT, TPB, VR[0]], the fin's rear root: when fin:attach broke the strip stood on two pieces (the
  // fin gone, the body), against G1820 - DMGINTEGRITY red from 9b66214209 on. Aft of the post the point clamps to the
  // post's line (the tab's few cm behind it are not flown; the arm is the post's)
  let keelT = null;
  if (Ak > 0) {
    const tx = t.vX + t.keel.dx, ty = lastST.yt - Math.min(lastST.yt - lastST.yb, t.keel.dy);
    const pB = [0.5 * (nodes[last.BL].p[0] + nodes[last.BR].p[0]), 0.5 * (nodes[last.BL].p[1] + nodes[last.BR].p[1]), 0];
    const wK = genBaryW([nodes[TPT].p, nodes[TPB].p, pB], tx, ty);
    keelT = { S: Ak, c: t.keel.c, w: [[TPT, wK[0]], [TPB, wK[1]], [last.BL, 0.5 * wK[2]], [last.BR, 0.5 * wK[2]]] };
    cover(1.9 * Ak, [TPT, TPB, VR[0]]);
  }
  TAIL = { HF, HR, HB, VF, VR, VX, VX2, zsH, semiH, zRootH, chordH, hV, chordV, nV,
           fins: [{ VF, VR, VX, VX2, FIN, side: 1, hV, chordV, nV, uV }],   // G268: one fin here, two on a twin boom (FIN-MOUNT: its rows' heights)
           keel: keelT,                                                    // FIN-KEEL
           sparFront: sparF, rearH: 1 - CT, rearV: 1 - CR };
  }

  // THE LUMPS (G457): a lattice bills a member's mass half to each end, so
  // a stab tip's node — the end of one short rib and a bow — or a tail
  // post's comes out at 0.1-0.2 kg while the root nodes carry kilos, and
  // the integrator is sized by the LIGHTEST node against its class's k
  // (the stock's binding pair at 2160 rad/s was HR-HB, the user's twin
  // boom's TPB-TPT at 3800). That lumping hid behind the paint until G457
  // billed paint by area: 0.05 kg had sat on every covered node, four
  // times a tip's share. A tip really does carry its bow, its rib and its
  // tape, a post its fittings: each section's OWN mass is re-lumped so no
  // node of it is under `lumpMin` (GEN_RULES, 0.25 kg), the deficit taken
  // from the section's heaviest nodes in proportion — the total, the
  // symmetry and (to a few grams) the station are untouched, only how the
  // lattice shares its kilos out. Fuselage nodes (rings, posts, booms) and
  // tail nodes, each within its own section.
  const relump = (re) => {
    if (!(R.lumpMin > 0)) return;
    const tn = []; for (let i = 0; i < nodes.length; i++) if (re.test(nodes[i].tag)) tn.push(i);
    let need = 0, heavy = 0;
    for (const i of tn) { if (nodes[i].m < R.lumpMin) need += R.lumpMin - nodes[i].m; else heavy += nodes[i].m - R.lumpMin; }
    if (need > 0 && heavy > need) {
      const f = need / heavy;
      for (const i of tn) { if (nodes[i].m < R.lumpMin) nodes[i].m = R.lumpMin; else nodes[i].m -= f * (nodes[i].m - R.lumpMin); }
    }
  };
  relump(/^(H[FRB]|HT[LR]|V[FRX]|VX2|FIN)/);
  relump(/^(S\d+[BT][LR]|TP[BT]|BM)/);

  // ---- 5. gear --------------------------------------------------------
  sec('gear');
  // FLOATS-CLASSIC (the user 3 Nov: floats "need to come with weight and price"): a float build has no wheels to pay
  // for - it pays for its floats (HYDRO.floatPrice, billed with the pair below)
  // MONOWHEEL (60_gen_spec gear.mono): ONE main wheel on the centreline - one wheel, one fairing, one leg to pay for
  const MONO = !!S.gear.mono, nMn = MONO ? 1 : 2;
  // ...and THE BICYCLE WHEEL (the cage's whProfile 3, every wheel of the build as the row draws them): its own mass law
  // and price (GEN_RULES.wheelCycleKg, GEN_PRICES.wheelCycle). Every other carcass: the rule as before
  const CYCLE = Math.round(+((S.cage && S.cage.whProfile) || 0)) === 3;
  // PC6-BILL: an oleo tailwheel (gear.twOleo) pays for its parts, each priced as the part it is (the drawing's bill:
  // _gear_gen PC6_USD, the strut a machined sealed unit), and its wheel and tyre ($500) - not the leaf third wheel's set price
  const twOleoUsd = S.gear.twOleo && S.gear.twOleo.usd > 0 ? S.gear.twOleo.usd + 500 : 0;
  // SKIS (29c_ski.js): the resolved ski gear (null without: every line below as it was). A plain ski replaces its wheel
  // (the wheel, tyre and brake come off - neither bought nor carried); the others keep the wheel and add the ski.
  // (A MONOWHEEL on skis is not modelled: no ski)
  const SKR = S.gear.ski && !MONO ? skiResolve(S, gross) : null;
  if (SKR && BOOMS) SKR.third = null;                  // (a twin boom's two tail contacts: no tail ski - not modelled)
  if (SKR) {
    spend((SKR.kind === 'plain' ? 0 : 2 * (CYCLE ? GEN_PRICES.wheelCycle : GEN_PRICES.wheel))
          + (SKR.third && SKR.third.kind === 'plain' ? 0 : (twOleoUsd || GEN_PRICES.thirdWheel)) + (ARCH.price || 0));
    spend(SKR.usd);
  } else
  if (S.gear.type !== 'floats') spend(nMn * (CYCLE ? GEN_PRICES.wheelCycle : GEN_PRICES.wheel) + (twOleoUsd || GEN_PRICES.thirdWheel) + (ARCH.price || 0));
  // G133: THE FAIRINGS WEIGH AND COST. Glassfibre datum: a shell's mass
  // scales with the wheel's area (55·R² ≈ 2.2 kg at R 0.20; a trouser's
  // deeper shell 88·R², its leg shroud included), stretched a little by the
  // droplet; a shroud bought on its own goes by the leg's length.
  // GEN_FAIR_MATS scales mass and price both ways. Every term is zero at
  // the defaults, so no pre-G133 build gains a gram or a credit.
  const FMAT = GEN_FAIR_MATS[S.gear.fairMat] || GEN_FAIR_MATS.glass;
  const fairShellM = (f, r2, t2) => f === 'none' ? 0
    : (f === 'full' ? 88 : 55) * r2 * r2 * (0.8 + 0.2 * (t2 || 1)) * FMAT.m;
  const fairShroudM = l2 => 3.2 * l2 * FMAT.m;
  const mFairMain = fairShellM(S.gear.fairing, S.gear.wheelR || 0.20,
                               S.gear.fairTail)
    + (S.gear.legFair === 'fair' && S.gear.fairing !== 'full'
       ? fairShroudM(S.gear.legDrop || 0.42) : 0);
  const mFairTw = fairShellM(S.gear.twFairing, S.gear.twR || 0.10,
                             S.gear.twFairTail)
    + (S.gear.twLegFair === 'fair' && S.gear.twFairing !== 'full'
       ? fairShroudM(S.gear.twLeg || 0.20) : 0);
  spend(FMAT.price * (
    (S.gear.fairing === 'full' ? nMn * GEN_PRICES.trouser
      : S.gear.fairing === 'spat' ? nMn * GEN_PRICES.spat : 0)
    + (S.gear.legFair === 'fair' && S.gear.fairing !== 'full'
       ? nMn * GEN_PRICES.legFair : 0)
    + (S.gear.twFairing === 'full' ? GEN_PRICES.trouser
      : S.gear.twFairing === 'spat' ? GEN_PRICES.spat : 0)
    + (S.gear.twLegFair === 'fair' && S.gear.twFairing !== 'full'
       ? GEN_PRICES.legFair : 0)));
  const gy = S.gear.y;
  const gx = gearX !== null && gearX !== undefined ? gearX : cab.noseGap * 0.9;
  const tr = track !== null && track !== undefined ? track : 5 * cab.halfW;
  // CAMBER: the node's radius is what the solver contacts the ground on, and a
  // leaning wheel touches R*cos(camber) below its axle. Resolved once, on the
  // spec, so the mesh and the clearance rules cannot disagree with the physics.
  // Rule 7: the gear needs a LONGITUDINAL (drag) load path anchored well fore
  // AND aft of the axle, into HEAVY nodes. The anchors used to be hard-coded to
  // rings 0 and 1 — but the axle position is DERIVED, and when it landed aft of
  // ring 1 both anchors ended up forward of it, so nothing resisted the axle
  // swinging back and the gear folded (measured on a light engine, which pushes
  // the CG and therefore the axle aft). Pick the frames that straddle it.
  const iFwd = (() => { let r = 0; for (let i = 0; i < ST.length; i++) if (ST[i].x < gx - 0.10) r = i; return r; })();
  const iAft = (() => {
    for (let i = 0; i < ST.length; i++) if (ST[i].x > gx + 0.10) return i;
    return Math.min(F.length - 1, iFwd + 1);
  })();
  // If the axle sits ahead of EVERY frame (a heavy engine drags the CG, and the
  // rake rule then drags the axle, out past the firewall) there is nothing
  // forward to brace against. Hang the forward leg off the ENGINE MOUNT, which
  // is what a real aeroplane does when the gear lives that far forward — and
  // which keeps rule 7's "into HEAVY nodes" satisfied.
  const aheadOfAll = ST[0].x > gx + 0.10;
  // ...ONLY A NOSE ENGINE'S MOUNT (REVIEW 2026-10-04 B11). EL / ER are
  // reassigned to the engine's own nodes on a pusher, an over-wing pylon or
  // the wing nacelles (block 2b), and the mains then hung 2.3 m gear-class
  // braces off an engine at the back of the cabin or out on the wing. With no
  // mount ahead of the firewall the firewall ring is the forward anchor, and
  // the drag brace goes one ring aft so it is not the leg's own member.
  const engFwd = aheadOfAll && noseEng;
  const fwdL = engFwd ? EL : F[iFwd].BL, fwdR = engFwd ? ER : F[iFwd].BR;
  const AA = F[Math.max(iAft, engFwd ? 0 : Math.min(iFwd + 1, F.length - 1))];
  const trike = S.gear.type === 'tricycle';
  let GAL, GAR, TW, TW2 = -1, twX, twY, FLOATS = null, TWOLEO = null;   // (PC6-OLEO: the telescopic tail's record)
  // HULL-B3: THE FUSELAGE IS THE BOAT (gear.type 'hull', its measured lines in gear.hull - the join's cageHullTable)
  // (HULL-B55: an AMPHIBIAN - a tricycle that carries the hull's lines (the join's, a retracting gear on a boat hull):
  // the wheels below AND the hull after them; its mains / nose refs stay the wheels', the water's record rides FLOATS)
  const AMPH = S.gear.type === 'tricycle' && !!(S.gear.hull && Array.isArray(S.gear.hull.sta)) && typeof HYDRO !== 'undefined';
  // AMPH-FLOATS (GEAR-LEVER): floats with their amphibian wheels (gear.floats.amph, which clampSpec keeps only with the
  // retraction) - the floats block hangs the wheels; the refs are the wheels'
  const AMPH_FLOATS = S.gear.type === 'floats' && !!(S.gear.floats && S.gear.floats.amph && S.gear.retract) && typeof HYDRO !== 'undefined';
  const hullGear = (S.gear.type === 'hull' || AMPH) && S.gear.hull && Array.isArray(S.gear.hull.sta) && typeof HYDRO !== 'undefined';
  // G3800 (TAILWHEELS): THE SKID's shoe is a hand-sized contact where the wheel's tyre would touch (its contact point,
  // and so the three-point attitude, unchanged): a 3 cm radius at the tyre's bottom, half the wheel assembly's mass
  // (MONOWHEEL: and a tricycle's NOSE skid - the same shoe where the nose wheel's tyre would touch)
  const SKID = (S.gear.type === 'taildragger' || S.gear.type === 'tricycle') && S.gear.twMode === 'skid';
  const twRN = SKID ? 0.03 : S.gear.twR, twDy = SKID ? (S.gear.twR || 0.10) - 0.03 : 0, twKgK = SKID ? 0.5 : 1;
  // LAZAIR: the V hung down's tip wheels (60_gen_spec gear.vTip: a single body's V, vAngle < 0), or null
  const VTIP = isV && t.vAngle < 0 && S.gear.vTip ? S.gear.vTip : null;
  const XW = [];                                    // LAZAIR: the extra wheels' nodes (refs.xw)
  // ...and a 'hull' whose lines never reached the spec (an archetype's birth spec, pre-join) flies on the floats the
  // gross sizes, the seaplane it can be without its drawing - never on wheels it does not have
  const WHEELS = S.gear.type !== 'floats' && S.gear.type !== 'hull';
  // WILGA-GEAR: THE TRAILING-LINK LEG (62c GEAR_LEVER; the study futureDesigns/WILGA-GEAR-STUDY-2026-11.md) - on a
  // lever build the mains are not the six-member tripod below: each leg is its own truss, the points the drawn leg's
  const LEVER = WHEELS && S.gear.suspension === 'lever' && !S.gear.retract && !MONO;
  let LEVREC = null;
  if (WHEELS) {
  // MONOWHEEL: ONE AXLE NODE on the centreline ('AXLEC'); GAR is the same node (every reader of the pair - the lever's
  // design, the parts - reads one wheel), and refs.mains holds it once
  if (MONO) { GAL = GAR = N(gx, gy, 0, 'AXLEC', S.gear.contactR); }
  else
  [GAL, GAR] = AXLE_PRE || NM(gx, gy, 0.5 * tr, 'AXLE', S.gear.contactR);   // (STRUT-AXLE: the pair the struts stand on)
  if (LEVER) {
    // THE LEG, per side, at full extension (the strut's L0 is its length as built): the pivot as two bearing nodes on
    // its axis (PI inboard, PO outboard), the strut's eyes (H on the arm, U on the leg). The ARM is the rigid triangle
    // axle - PI - PO with the horn H on it: the axle turns about the pivot's axis and nothing else. The LEG is PI, PO
    // and U each held by three members to the body (the forward belly, the aft belly and the ring's top corner - rule
    // 10: never three on the belly plane) and to each other. The STRUT is not a member: 30_solver's oleo pass pushes
    // U and H apart by GEAR_LEVER's law (its spring is the gas, its damper the orifice). Every node is tagged AXLE*,
    // so the damage layer reads them as the leg's part: a joint member letting go DROPS the leg and its wheel whole.
    // No axle bar: the Wilga's legs are independent cantilevers.
    const LR = R.lever, LG = S.gear.lever || gearLeverRef(LR);
    LEVREC = { sides: [], geom: LG };
    for (const [ax, sd, nm] of [[GAL, -1, 'L'], [GAR, 1, 'R']]) {
      const A = P[ax], at = v => [A[0] + v[0], A[1] + v[1], A[2] + sd * v[2]];
      const c = at(LG.piv), w = LG.w;
      const PI = N(c[0], c[1], c[2] - sd * w, 'AXLEPI' + nm), PO = N(c[0], c[1], c[2] + sd * w, 'AXLEPO' + nm);
      const hp = at(LG.horn), tp = at(LG.top);
      const H = N(hp[0], hp[1], hp[2], 'AXLEH' + nm), U = N(tp[0], tp[1], tp[2], 'AXLEU' + nm);
      const fw = sd < 0 ? fwdL : fwdR, af = sd < 0 ? AA.BL : AA.BR, tp0 = sd < 0 ? F[iFwd].TL : F[iFwd].TR;
      // (the leg and the arm are STEEL STRUCTURE, not a spring: gear-class members at LR.kMul x the class's k - the
      // floats' rigging rule, G396.2; without it the fixed leg was a 1.2e5 N/m spring and folded under its own strut)
      // (...and damped as steel, not as a suspension: the class's damper scaled by LR.cMul - the engine mount's rule,
      // G2361 - else its dampers on 2-5 kg nodes ask 200 substeps where the springs ask ~50)
      const KL = { kMul: LR.kMul, cMul: LR.cMul };
      for (const q of [PI, PO, U]) { B(q, fw, 'gear', false, undefined, undefined, KL); B(q, af, 'gear', false, undefined, undefined, KL); B(q, tp0, 'gear', false, 'inner', undefined, KL); }
      B(PI, PO, 'gear', false, undefined, undefined, KL); B(U, PI, 'gear', false, undefined, undefined, KL); B(U, PO, 'gear', false, undefined, undefined, KL);
      // THE ARM: the axle and the horn on the pivot's two ends. The horn stands 12 deg off the arm's line, 8 cm off the
      // plane of the axle and the pivot's ends - three anchors it can REFLECT through (rule 10): measured, the spawn's
      // settle snapped it to its mirror and the strut read half its stroke for a 70 deg swing. The arm's rigid cluster
      // (below) holds it - a proper rotation has no mirror - so the members are the arm's mass and its damage joints
      B(ax, PI, 'gear', false, undefined, undefined, KL); B(ax, PO, 'gear', false, undefined, undefined, KL);
      B(H, PI, 'gear', false, undefined, undefined, KL); B(H, PO, 'gear', false, undefined, undefined, KL); B(H, ax, 'gear', false, undefined, undefined, KL);
      // the leg's own hardware where it hangs (GEN_RULES.lever: the arm and its bearings, the strut, the fittings)
      pt(ax, 0.5 * LR.kgArm); pt(PI, 0.15 * LR.kgArm); pt(PO, 0.15 * LR.kgArm); pt(H, 0.2 * LR.kgArm + 0.5 * LR.kgStrut);
      pt(U, 0.5 * LR.kgStrut + LR.kgLeg);
      // THE ARM IS FORGED, NOT A TRUSS: on a 0.12 m bearing base its members let the axle bend 16 mm away under the static
      // load and ~0.1 m in a limit drop (GATE WILGAGEAR 5 / 7 measured it). A rigid cluster (G294's shape matching - a
      // projection, no frequency, no substep cost) holds the axle, the pivot's ends and the horn in their shape (and the
      // horn off its mirror); the members inside still run (the mass, the damage layer's joints)
      clusters.push({ cls: 'lever', tag: 'LEV' + nm, nodes: [ax, PI, PO, H] });
      // ...and the leg's FOOT is a forging too (the knuckle that carries the pivot's cylinder and the strut's bracket): the
      // strut's upper eye held to the pivot's axis, so the stroke is the arm's angle's (the kinematics') under a drop's
      // 40 kN as at rest
      clusters.push({ cls: 'lever', tag: 'LEG' + nm, nodes: [PI, PO, U] });
      LEVREC.sides.push({ side: nm, axle: ax, pi: PI, po: PO, h: H, u: U });
    }
  } else if (!MONO)
  B(GAL, GAR, 'gear');
  // What each of those six members IS, now that `vis` can say so. The forward
  // pair is the SUSPENSION LEG — bungee cord, spring steel or oleo, drawn as
  // whichever the spec bought. The same-side aft pair is the drag brace, a
  // tube, which is what it is on any aeroplane. The two CROSS members run from
  // one axle end to the other side's frame, under the belly: as 48 mm tubes
  // they made the undercarriage read as a cage, and an X of bracing wires under
  // the belly is both what a tube-and-fabric aeroplane actually has and the
  // same load path. Nothing here changes k, c or mass.
  // MONOWHEEL: the one axle hangs on both sides' members - the two legs forward, the two drag braces aft (no cross
  // wires: the legs ARE the cross), and below both of the ring's top corners (rule 10, the same snap-blockers)
  // (THE HANGING NACELLE, 3d: the one wheel hangs from the MAST's foot - its four keel-level corners, and up to the level
  // above for rule 10 - not from the cabin's rings: the user, "the wheel has to be anchored on the pylon")
  if (MONO && mastRef) {
    const [aL, aR, bL, bR] = mastRef.foot, l1 = mastRef.nodes.slice(4, 8);
    B(GAL, aL, 'gear', false, 'leg'); B(GAL, aR, 'gear', false, 'leg'); B(GAL, bL, 'gear'); B(GAL, bR, 'gear');
    for (const q of l1) B(GAL, q, 'gear', false, 'inner');
  } else
  if (MONO) {
    B(GAL, fwdL, 'gear', false, 'leg'); B(GAL, fwdR, 'gear', false, 'leg');
    B(GAL, AA.BL, 'gear'); B(GAL, AA.BR, 'gear');
  } else
  if (!LEVER) {
  B(GAL, fwdL, 'gear', false, 'leg'); B(GAL, AA.BL, 'gear');
  B(GAL, fwdR, 'gear', false, 'wire');
  B(GAR, fwdR, 'gear', false, 'leg'); B(GAR, AA.BR, 'gear');
  B(GAR, fwdL, 'gear', false, 'wire');
  }
  // RULE 10 FOR THE MAINS (G53). Every one of the six members above lands on a
  // BELLY node, and the belly is a near-horizontal plane — so the axle is held
  // by three anchors it can REFLECT THROUGH. That is a snap-through, and it is
  // invisible to every strain gate: measured, the axle flipped 0.62 m UP at
  // 0.28% strain and the aeroplane settled on its belly with the wheels in the
  // air. It stayed hidden while the ride height was DERIVED, because a deep leg
  // puts the mirror position far enough away that the members must compress 37%
  // to reach it; measuring the ride height off a real build (0.32 m of leg)
  // drops that barrier to 13% and the gear flips on the first bounce.
  // The tailwheel has carried exactly this cure since G4.6 (TW->TPT, below).
  // A near-vertical member up to the ring's TOP corner is also what a
  // bungee-sprung light aeroplane actually has, and like the tailwheel's it is
  // INTERNAL: under the covering it should not be visible.
  if (MONO && mastRef) { /* (on the mast: its level above is the snap-blocker) */ }
  else if (MONO) { B(GAL, F[iFwd].TL, 'gear', false, 'inner'); B(GAL, F[iFwd].TR, 'gear', false, 'inner'); }
  else if (!LEVER) {
  B(GAL, F[iFwd].TL, 'gear', false, 'inner');
  B(GAR, F[iFwd].TR, 'gear', false, 'inner');
  }
  // wheels by their size (PERF STUDY chantier 1, GEN_RULES.wheelKg) + fairings
  const whProf = Math.round(+((S.cage && S.cage.whProfile) || 0));    // (BUSH-WHEELS: the carcass's own law)
  const mWheel = CYCLE ? R.wheelCycleKg(S.gear.wheelR) : R.wheelKg(S.gear.wheelR, whProf);
  // THE BRAKES (GEN_BRAKES): the pair's mass on the mains, its price with the wheels; absent: nothing (as it was)
  // (MONOWHEEL: the one main carries the whole of it)
  const BRK = genBrakeOf(S), mBrk = BRK ? 0.5 * BRK.kg : 0;
  if (BRK) spend(BRK.price);
  if (SKR) {   // SKIS: the ski (and half the wheel-ski's power pack) on each axle; a plain ski's wheel is off (and its brakes: clampSpec)
    const mS = (SKR.kind === 'plain' ? 0 : mWheel) + SKR.mains.kg + 0.5 * SKR.packKg + mFairMain + mBrk;
    pt(GAL, mS); pt(GAR, mS);
  } else { pt(GAL, mWheel + mFairMain + (MONO ? 2 : 1) * mBrk); if (!MONO) pt(GAR, mWheel + mFairMain + mBrk); }
  // (THE ULTRALIGHT MONOWHEEL'S RETRACTION, GEN_RULES.ulGear: the lever, the push rod, the over-centre link, the gas strut
  //  and the doors' hinges - on its axle)
  // (WS-558: ANY monowheel's retraction is the sailplane's kit - the pilot's lever, an over-centre link, a gas strut - the
  //  ultralight's or a full-weight one's; the key ul only builds the gear light, GEN_RULES.ulGear.linK / buildKg)
  const MONO_RK = S.gear.retract && S.gear.mono && GEN_RULES.ulGear && GEN_RULES.ulGear.retractKg > 0 ? GEN_RULES.ulGear : null;
  if (MONO_RK) { pt(GAL, MONO_RK.retractKg); spend(MONO_RK.retractPrice || 0); }
  // THE TOW HOOK (GEN_RULES.towHook; gear.towHook 'nose' | 'cg'): the release's node on the centreline - at the nose
  // ring's keel (aerotow), or on the belly `ahead` of the mains (winch, auto-tow) - tied to the HARD structure round it
  // (weightless members, a soft shell's hard row: the keel tubes and, on a hanging nacelle, the mast's foot; the line
  // pulls kN there, not on the poles), the release billed on it. refs.towHook names it for the tow line (tow.js)
  TOWH = -1;
  const HOOK = S.gear.towHook === 'nose' || S.gear.towHook === 'cg' ? S.gear.towHook : null;
  if (HOOK && R.towHook && R.towHook[HOOK]) {
    const K = R.towHook[HOOK], HB = (a, b) => B(a, b, 'fus', false, 'inner', undefined, { noMass: true, hard: true });
    let hx, hy, anch;
    if (HOOK === 'nose') {
      const r0 = F[0], r1 = F[Math.min(1, F.length - 1)];
      hx = ST[0].x + 0.05; hy = Math.min(P[r0.BL][1], P[r0.BR][1]) - 0.02;
      anch = [r0.BL, r0.BR, r0.TL, r0.TR, r1.BL, r1.BR];
      const kl = keelRef && keelRef.twin ? [keelRef.left[0], keelRef.right[0], keelRef.left[1], keelRef.right[1]]
               : keelRef && keelRef.bottom ? [keelRef.bottom[0], keelRef.top[0], keelRef.bottom[1], keelRef.top[1]] : [];
      // (on a SOFT shell - a fuselage row naming a hard one - the release bolts to the keel tubes alone: the pod's nose
      //  ring is poles, and an aerotow's pull tore it (62 members on a 130 m car tow, scratch, 13 Nov))
      if (M && M.hard && kl.filter(q => q != null).length) anch = kl.filter(q => q != null);
      else anch = anch.concat(kl.filter(q => q != null));
    } else {
      hx = P[GAL][0] - (K.ahead || 0.25);
      const ir = nearestRing(hx), rg = F[ir];
      hy = 0.5 * (P[rg.BL][1] + P[rg.BR][1]) - 0.02;
      anch = [rg.BL, rg.BR, rg.TL, rg.TR];
      if (mastRef) anch = anch.concat(mastRef.foot, mastRef.nodes.slice(4, 8));
    }
    TOWH = N(hx, hy, 0, 'TOWH');
    for (const a of [...new Set(anch)]) HB(TOWH, a);
    pt(TOWH, K.kg); spend(K.price || 0);
  }

  // The third wheel. `refs.tw` is whichever it is — the solver steers that node
  // and the sign of twSteer says which end it lives at.
  LEAF = !trike && S.gear.twLeaves >= 2 ? Math.min(4, Math.round(S.gear.twLeaves)) : 1;   // WS-237: the tail spring's leaf pack
  if (trike) {
    // NOSEWHEEL, forward under the engine bay, at a height that leaves the
    // aeroplane essentially level (a touch nose-up, the way a real trike sits).
    twX = S.gear.twX !== null && S.gear.twX !== undefined
      ? S.gear.twX : Math.min(-0.05, S.engX * 0.45);
    // Sign: rotating the body so BOTH contacts reach the ground gives
    // tan(deck) = (y_third - y_main) / (x_third - x_main). The nosewheel is
    // AHEAD, so the denominator is negative and a nose-UP rest attitude needs
    // its contact BELOW the mains — the opposite of a tailwheel. Getting this
    // backwards stood the aeroplane on its nose at "deck 178.8 deg".
    // SPLIT HEIGHT: given a nose LEG LENGTH the attitude falls out of it, the
    // way the tailwheel's always has. Left null, trikeDeck still works
    // backwards from the attitude and every existing number is unchanged.
    twY = S.gear.twY !== null && S.gear.twY !== undefined
      ? S.gear.twY
      : (S.gear.twLeg !== null && S.gear.twLeg !== undefined
         ? -0.02 - S.gear.twLeg
         : (gy - S.gear.contactR) + S.gear.twR
           - Math.tan(R.trikeDeck * D) * (gx - twX));
    TW = N(twX, twY, 0, 'TW', S.gear.twR);
    // it hangs off the firewall frame and the engine mount — the heavy nodes
    // at that end of the aeroplane (rule 7), with a fore-and-aft path.
    // A real nose gear is one strut and a drag link, so the firewall pair is
    // the leg and the other four are links.
    B(TW, F[0].BL, 'gear', false, 'leg'); B(TW, F[0].BR, 'gear', false, 'leg');
    // B11: the engine mount only when the engine IS on the nose; a pusher's
    // or a nacelle's EL / ER are 2.3 m away — the firewall's top corners are
    // the airframe above the leg there (off the belly plane, rule 10)
    // G2362 (DMG-MOUNTRIG): ...and a nose engine on a MOUNT braces it to the mount's lower cups, the 172's nose strut to
    // its engine mount's lower ring, near-vertical above the leg (rule 10) - not 44 deg forward to the flange
    const twUpL = noseEng ? (MRING ? MRING[2] : EL) : F[0].TL, twUpR = noseEng ? (MRING ? MRING[3] : ER) : F[0].TR;
    if (MRING) {
      B(TW, EL, 'gear', false, 'wire', undefined, { ghost: true }); B(TW, ER, 'gear', false, 'wire', undefined, { ghost: true });
      B(TW, twUpL, 'gear', false, 'wire', undefined, { noMass: true }); B(TW, twUpR, 'gear', false, 'wire', undefined, { noMass: true });
    } else { B(TW, twUpL, 'gear', false, 'wire'); B(TW, twUpR, 'gear', false, 'wire'); }
    B(TW, F[Math.min(1, F.length-1)].BL, 'gear', false, 'wire');
    B(TW, F[Math.min(1, F.length-1)].BR, 'gear', false, 'wire');
    pt(TW, (SKR && SKR.third ? (SKR.third.kind === 'plain' ? 0 : R.wheelTwKg(S.gear.twR)) + SKR.third.kg : GUL && SKID && GUL.skidKg > 0 ? (mFairTw > 0 ? 0 : GUL.skidKg) : CYCLE && !SKID ? R.wheelCycleKg(S.gear.twR) : R.wheelTwKg(S.gear.twR)) + mFairTw);   // (L6: the ultralight monowheel's nose skid, its own)        // the nosewheel with its fork, by size (a bicycle wheel's own) (SKIS: + its nose ski)
    // RETRACT-1: THE RETRACTION KIT, billed where it hangs - two thirds on the mains' axles (their actuators, locks
    // and trunnions), a third on the nose leg's (the pack sits by the firewall, the nose leg's anchors); priced once
    if (S.gear.retract && !S.gear.mono) {           // (a monowheel's own kit: MONO_RK above)
      const kit = R.retractKg(gross);
      pt(GAL, kit / 3); pt(GAR, kit / 3); pt(TW, kit / 3);
      spend(GEN_PRICES.retract);
    }
  } else if (BOOMS && TAIL && TAIL.vee && TAIL.down) {   // (G3801: a V whose tips hang below the booms; up, the booms' own)
    // G3800 (TAILWHEELS): THE INVERTED V's TAIL CONTACTS ARE ITS TIPS - a small wheel (or the skid's shoe) under each
    // panel's tip, on a short fork (its hub a hand under the tip), the tip's section and apex its five anchors. The
    // three-point attitude is the tail's own geometry (the V's angle, the booms' height, the gap): no leg to choose
    twX = nodes[TAIL.panels[0].FIN].p[0];
    const twId = {};
    for (const pn of TAIL.panels) {
      const ap = nodes[pn.FIN].p, R0 = S.gear.twR || 0.10;
      const y = ap[1] - R0 - 0.03;
      if (pn.side < 0) twY = y;
      const W_ = N(ap[0], y - twDy, ap[2], 'TW', twRN);
      const k = pn.nV;
      for (const nd of [pn.FIN, pn.VF[k], pn.VR[k], pn.VX[k], pn.VX2[k]]) B(W_, nd, 'gear', false, nd === pn.FIN ? 'leg' : 'wire');
      pt(W_, twKgK * R.wheelTwKg(S.gear.twR) + mFairTw);
      twId[pn.side] = W_;
    }
    TW = twId[-1]; TW2 = twId[1];
  } else if (BOOMS) {
    // G3800 (TAILWHEELS, the user 3 Nov: "one wheel per boom, same settings for the twin planes"): A TWIN BOOM'S TAIL
    // CONTACTS, one under each boom's tail station (the stab's - the tube's own end past it is a fairing), its leg off
    // the boom's two lower nodes there (the tube is the post), braced to the bay before (rule 10's lateral pyramid, as
    // the fuselage tailwheel's wires to the last ring) and the snap-blocker up to the station's crown (internal, inside
    // the tube). Both the same: refs.tw and refs.tw2, one law each (30_solver twLine), the same kind (the row's)
    const iT = BOOMS.iTail, xT = BOOMS.xs[iT];
    twX = S.gear.twX !== null && S.gear.twX !== undefined ? S.gear.twX : xT - 0.10;
    const twId = [];
    // ...ITS LEG LONG ENOUGH FOR THE POD: the line from the mains' contact to the tail contacts passes under the pod's
    // keel (every ring's bottom and the post, aft of the mains) by 5 cm - a pod that runs as far aft as the booms (a spec
    // without its drawing) otherwise met the ground first, and the aeroplane bounced off its own tail cone onto its nose
    const gyC = gy - (S.gear.contactR || 0.2);
    let yCmax = Infinity;
    for (const nd of [...F.map(f => f.BL), TPB]) {
      const xj = nodes[nd].p[0], yj = nodes[nd].p[1];
      if (xj > gx + 0.3) yCmax = Math.min(yCmax, gyC + (yj - 0.05 - gyC) * (twX - gx) / (xj - gx));
    }
    for (const sd of ['L', 'R']) {
      const q = BOOMS[sd][iT], pr = BOOMS[sd][iT - 1], yb = Math.min(nodes[q.I].p[1], nodes[q.O].p[1]);
      const zc = 0.5 * (nodes[q.I].p[2] + nodes[q.O].p[2]);
      let y = S.gear.twY !== null && S.gear.twY !== undefined ? S.gear.twY
        : yb - (S.gear.twLeg !== null && S.gear.twLeg !== undefined ? S.gear.twLeg : R.twLeg);
      if (y - (S.gear.twR || 0.1) > yCmax) y = yCmax + (S.gear.twR || 0.1);
      if (sd === 'L') twY = y;
      const W_ = N(twX, y - twDy, zc, 'TW', twRN);
      B(W_, q.I, 'gear', false, 'leg'); B(W_, q.O, 'gear', false, 'leg');
      B(W_, pr.I, 'gear', false, 'wire'); B(W_, pr.O, 'gear', false, 'wire');
      B(W_, q.T, 'gear', false, 'inner');
      pt(W_, twKgK * R.wheelTwKg(S.gear.twR) + mFairTw);
      twId.push(W_);
    }
    [TW, TW2] = twId;
  } else if (VTIP && VTIP.mode === 'tail') {
    // LAZAIR (24 Nov, the user: "an inverted V tail with a little wheel at each panel tip, on a single boom"): THE V HUNG
    // DOWN's TAIL CONTACTS ARE ITS TIPS - as the twin booms' inverted V's (above): a wheel (or the skid's shoe) under each
    // panel's tip, refs.tw and refs.tw2, one law each (30_solver twLine, the row's kind). Where the gear layer drew them
    // (gear.twX / twY, the drawn contact; vTip.z its lateral place), else under the frame's V tips by the fork's drop.
    // Each hangs on its tip node (the leg) and is braced to the tail post's two nodes and its side's last ring (rule 10's
    // pyramid: no member near-axial with another)
    const twId = {};
    for (const [H, sd, ring] of [[HTL, -1, [last.BL, last.TL]], [HTR, 1, [last.BR, last.TR]]]) {
      const hp = nodes[H].p, R0 = VTIP.R || S.gear.twR || 0.10;
      const x = S.gear.twX != null ? S.gear.twX : hp[0];
      const y = S.gear.twY != null ? S.gear.twY : hp[1] - R0 - VTIP.fork;
      const z = VTIP.z > 0 ? sd * VTIP.z : hp[2];
      if (sd < 0) { twX = x; twY = y; }
      const W_ = N(x, y - twDy, z, 'TW', twRN);
      B(W_, H, 'gear', false, 'leg');
      B(W_, TPB, 'gear', false, 'wire'); B(W_, TPT, 'gear', false, 'inner');
      for (const q of ring) B(W_, q, 'gear', false, 'wire');
      pt(W_, twKgK * R.wheelTwKg(R0) + mFairTw);
      twId[sd] = W_;
    }
    TW = twId[-1]; TW2 = twId[1];
  } else if (S.gear.twOleo && (genOleoUsable(S.gear.twOleo) || genOleoRigid(S.gear.twOleo)) && !SKID && S.gear.twX != null && S.gear.twY != null) {
    LEAF = 1;   // (WS-237: a telescopic oleo, no leaves)
    // PC6-OLEO (15 Nov, the user: "we really need to build the actual [suspension] piece to it. That's essential, that's
    // its reason to be"): THE PC-6's TAILWHEEL, A TELESCOPIC OLEO. The cylinder (TOA its top, TOB its foot: on the
    // strut's line through the wheel's RELAXED place - the drawing is the strut fully extended, in flight) clamped to
    // the tail post and the last frame (the drawn clamps, the aft bulkhead: steel fittings, gear-class members); the
    // STABILISER (TSH, the drawn node) braced to the belly's frames and linked to the cylinder's foot; the wheel (TW)
    // rides the strut's line - the solver's telescope pass (30_solver, parts.twOleo): along it the oleo's gas and
    // orifice (62c gearOleoDesignTele, designed on the final masses below), across it the piston's bearing. The member
    // TW-TOB is the piston drawn (no force: kMul ~0 - the stroke is the solver's; it keeps the wheel in the airframe's
    // part). twX / twY: the relaxed axle; the static stroke settles it onto the drawn three-point attitude's ground
    // WS-076: a strut drawn with NO stroke (the Chinook STOL's: its drop too short for the crosshead over the tyre - S 0)
    // is a RIGID strut on the same line: the piston a steel member (the gear class's), no oleo; the solver holds the wheel
    // on the line (30_solver teleHold) - not the sprung leaf the WS-092 fix fell back to, which let the drawn slider wander
    // off its cylinder
    const TO = S.gear.twOleo, rigidTO = !genOleoUsable(TO);
    twX = S.gear.twX; twY = S.gear.twY;
    TW = N(twX, twY, 0, 'TW', twRN);
    const rk = (TO.rake || 0) * D, u = [-CORE_MATH.sin(rk), CORE_MATH.cos(rk), 0];   // up the strut (x aft: it leans forward)
    const hd = TO.hd, Lc = Math.max(0.1, TO.Lc || 0.4);
    const OB = N(twX + u[0] * hd, twY + u[1] * hd, 0, 'TOB'), OA = N(twX + u[0] * (hd + Lc), twY + u[1] * (hd + Lc), 0, 'TOA');
    // (steel fittings, not a spring: the gear class's k, a tenth of its damper - the Wilga's leg and arm, R.lever.cMul;
    // kMul 8 or the class's full damper on the light tail-post nodes cost 40 % more substeps)
    // PC6-MASS (REAL-FIGURES' verdict, 17 Nov): these members ARE the strut's and the truss's fittings (the clamps, the
    // bulkhead plates, the stabiliser tubes, the doublers): the drawing's bill lists them at 'frame' and puts none of
    // them on the nodes below, and the members bill their own mass at half the gear class's tube (opt.massK - mass and
    // bill only, the stiffness and the damping as before; ~7.7 kg, the bill's drawn hardware 7.9). Before, both billed
    // the same steel (~23 kg at the tail, 370 % MAC). (Weightless members - opt.noMass - left the tail nodes too light for
    // the stand's pivot: a tail member broke taxiing at 0.7 m/s on powder, GATE SKISARDENT)
    const KC = { cMul: R.lever.cMul, massK: 0.5 };
    for (const q of [TPB, TPT, last.BL, last.BR]) B(OB, q, 'gear', false, 'inner', undefined, KC);
    for (const q of [TPT, TPB, last.TL, last.TR]) B(OA, q, 'gear', false, 'inner', undefined, KC);
    B(OA, OB, 'gear', false, 'leg', undefined, KC);                      // the cylinder
    B(TW, OB, 'gear', false, 'leg', undefined, rigidTO ? KC : { kMul: 1e-9 });   // the piston (its force: the telescope pass; rigid: steel)
    let SH = -1;
    if (TO.stab) {
      // the node ahead and low (the drawing's: twice the V's reach ahead, 0.62 of the static drop down), its tubes to the
      // belly's frames nearest the drawn feet (both corners: the truss's lateral spread), its link to the cylinder's foot
      const hS = 0.7 * hd, ahead = 2 * Math.max(0.16, 1.7 * (S.gear.twR || 0.1));
      SH = N(P[OB][0] - ahead, P[OB][1] - 0.62 * hS, 0, 'TSH');
      const nearF = x => { let j = 0, dd = Infinity; for (let q = 0; q < ST.length; q++) { const e = Math.abs(ST[q].x - x); if (e < dd) { dd = e; j = q; } } return F[j]; };
      const fa = nearF(P[OB][0] - 3.2 * hS), fb = nearF(P[OB][0] - 2.0 * hS);
      for (const fr of fa === fb ? [fa] : [fa, fb]) { B(SH, fr.BL, 'gear', false, 'wire', undefined, KC); B(SH, fr.BR, 'gear', false, 'wire', undefined, KC); }
      B(SH, OB, 'gear', false, 'wire', undefined, KC);
    }
    pt(TW, twKgK * R.wheelTwKg(S.gear.twR) + mFairTw + (TO.kgSlider || 0));   // the wheel, its fork, piston and V
    pt(OB, 0.6 * (TO.kgCyl || 0)); pt(OA, 0.4 * (TO.kgCyl || 0));
    if (SH >= 0) pt(SH, TO.kgStab || 0);
    TWOLEO = { tw: TW, oa: OA, ob: OB, sh: SH, hd, S: TO.S, sSt: TO.sSt, dPiston: TO.dPiston, ...(rigidTO ? { rigid: 1 } : {}),
               // PC6-BILL: the parts as billed (the drawing's, and the wheel's row here), for the fiche and the gates
               bill: (Array.isArray(TO.bill) ? TO.bill.slice() : []).concat([{ part: 'wheel and tyre', at: 'slider',
                 kg: Math.round(twKgK * R.wheelTwKg(S.gear.twR) * 1000) / 1000, usd: 500 }]) };
  } else {
    twX = S.gear.twX !== null && S.gear.twX !== undefined
      ? S.gear.twX : fu.postX - 0.10;
    // the tailwheel hangs off the tailpost foot by its leg length; the
    // three-point attitude is whatever that geometry produces (spec twLeg,
    // defaulting to GEN_RULES.twLeg)
    twY = S.gear.twY !== null && S.gear.twY !== undefined
      ? S.gear.twY : nodes[TPB].p[1]
        - (S.gear.twLeg !== null && S.gear.twLeg !== undefined ? S.gear.twLeg : R.twLeg);
    TW = N(twX, twY - twDy, 0, 'TW', twRN);
    // Six members, and on a real tailwheel exactly one of them is hardware you
    // can see: the spring the wheel hangs on. Report: "too many struts, no
    // spring". So the tailpost member IS the spring/oleo, the pair to the last
    // frame and the pair up to the stabiliser are bracing WIRES (which is what
    // the rule-10 pyramid has always been called in this file), and the
    // near-vertical snap-blocker is declared INTERNAL — it runs from below the
    // tailwheel to the TOP of the tailpost, i.e. straight up through the
    // fuselage, so under the covering it should not be there at all. It still
    // stands in Frame mode and still carries exactly the same load.
    B(TW, TPB, 'gear', false, 'leg');
    B(TW, last.BL, 'gear', false, 'wire'); B(TW, last.BR, 'gear', false, 'wire');
    // rule 10: a near-axial chain LATCHES with every strain under 1%, and no
    // strain gate can see it. Both cures the Cub needed are mandatory here:
    // a snap-blocking near-vertical member, AND a wide lateral pyramid.
    B(TW, TPT, 'gear', false, 'inner');
    B(TW, HTL, 'gear', false, 'wire'); B(TW, HTR, 'gear', false, 'wire');
    pt(TW, (SKR && SKR.third ? (SKR.third.kind === 'plain' ? 0.5 : twKgK) * R.wheelTwKg(S.gear.twR) + 0.4 * SKR.third.kg : twKgK * R.wheelTwKg(S.gear.twR)) + mFairTw);   // the tailwheel assembly, by size (G3800: a skid half of it; SKIS: + the tail ski, a plain one on the spring's half)
    // SKIS: the tail ski's mass mostly on the tailpost foot (its pedestal and rigging hang off the spring's root): on the
    // wheel's node alone 8 kg let a PC-6's spring snap through under full rudder at the take-off's start (measured)
    if (SKR && SKR.third) pt(TPB, 0.6 * SKR.third.kg);
  }
  LEAF = 1;   // (WS-237: the tail's branches done)
  // LAZAIR: THE V TIPS' EXTRA WHEELS (gear.vTip 'extra': a tricycle's tail-strike wheels, or a second pair beside any
  // gear) - one rolling contact under each tip (refs.xw: 30_solver rolls it as a main without brakes; castoring, it
  // takes no side force), where the gear layer drew it (vTip x / y / z), else under the frame's V tips by the fork's
  // drop; hung on the tip node and braced as the tail contacts above. No key, no node: every other build as it was
  if (VTIP && VTIP.mode === 'extra') {
    for (const [H, sd, ring] of [[HTL, -1, [last.BL, last.TL]], [HTR, 1, [last.BR, last.TR]]]) {
      const hp = nodes[H].p, R0 = VTIP.R || 0.10;
      const x = VTIP.x != null ? VTIP.x : hp[0], y = VTIP.y != null ? VTIP.y : hp[1] - R0 - VTIP.fork;
      const W_ = N(x, y, VTIP.z > 0 ? sd * VTIP.z : hp[2], 'XW', R0);
      B(W_, H, 'gear', false, 'leg');
      B(W_, TPB, 'gear', false, 'wire'); B(W_, TPT, 'gear', false, 'inner');
      for (const q of ring) B(W_, q, 'gear', false, 'wire');
      pt(W_, R.wheelTwKg(R0));
      XW.push(W_);
    }
  }
  // TAIL-RETRACT (2026-11-09): A TAILDRAGGER'S RETRACTION KIT, on the mains' axles (their actuators, locks and
  // trunnions; the tailwheel stays fixed); priced once, as the tricycle's
  if (!trike && S.gear.retract && !S.gear.mono && GAL != null && GAR != null) {   // (a monowheel's kit is its own: MONO_RK)
    const kit = R.retractKg(gross);
    pt(GAL, kit / 2); pt(GAR, kit / 2);
    spend(GEN_PRICES.retract);
  }
  } if (hullGear) {   // (HULL-B55: after the wheels on an amphibian - was `else if`)
    // ---- THE BOAT HULL (HULL-B3, futureDesigns/HULL-TYPES-2026-11.md §3.5). ONE centreline hull record: the drawn
    // fuselage's keel / chine / gunwale lines as 32_hydro's station table (hullParamsFromTable), so the water pushes
    // on exactly the hull the builder drew. It rides the floats' machinery whole - a rigid node body of five stations
    // (keel + the two gunwales: near the bow, mid-forebody, the step, mid-afterbody, near the stern), the slab table
    // for the force distribution, hydroBuild / tetraCtx unchanged - with its stations TIED INTO THE FUSELAGE'S OWN
    // FRAMES (no struts: the hull is the fuselage). The step keel's station and height are the join's (gear.hull x,
    // y: aft of the firewall, over the keel datum); the gunwales are the mains' refs (the pair the viewer and the
    // ground pass keep; the join's pose reads their mean against the cage's step at the gunwale).
    // THE MASS: the covering is the fuselage's and is billed there; the hull adds its PLANING BOTTOM's own structure
    // (keel, step, the bottom's reinforcement) at GEN_RULES-free 3.0 kg per m2 of the planing bottom - INFERRED (a
    // composite hull's bottom laminate over the fuselage's ~1.5 kg/m2 skin), stated, not measured.
    const HR = S.gear.hull;
    const HP = HYDRO.hullParamsFromTable(HR);
    const xS = HR.x != null ? HR.x : gx, yS = HR.y != null ? HR.y : 0;
    const FH = HYDRO.makeFloat(HP);
    let aBot = 0; for (const pn of FH.panels) if (pn.kind === 'bottomF' || pn.kind === 'bottomA') aBot += pn.area0;
    const mHull = 3.0 * aBot;
    HP.mFloat = mHull;
    const xBow = -HP.xs, xSt = HP.L - HP.xs;
    const stas = [0.90 * xBow, 0.45 * xBow, 0, 0.40 * xSt, 0.85 * xSt];
    const K = [], DL = [], DR = [], Q = [];
    for (const xs of stas) {
      const sc = HYDRO.sectionOf(HP, xs === 0 ? -1e-9 : xs);
      const bd = Math.max(0.05, sc.bd);
      K.push(N(xS + xs, yS + sc.yk, 0, 'HLK'));
      DL.push(N(xS + xs, yS + sc.yd, -bd, 'HLD'));
      DR.push(N(xS + xs, yS + sc.yd, bd, 'HLD'));
      Q.push([xs, sc.yk, 0], [xs, sc.yd, -bd], [xs, sc.yd, bd]);
    }
    const all = [...K, ...DL, ...DR];
    for (const i of all) pt(i, mHull / all.length);
    const NMh = { noMass: true, kMul: 8 }, KMh = { kMul: 8 };
    const NS = stas.length;
    for (let i = 0; i + 1 < NS; i++) {
      B(K[i], K[i + 1], 'gear', false, 'inner', undefined, NMh); B(DL[i], DL[i + 1], 'gear', false, 'inner', undefined, NMh); B(DR[i], DR[i + 1], 'gear', false, 'inner', undefined, NMh);
      B(K[i], DL[i + 1], 'gear', false, 'inner', undefined, NMh); B(K[i], DR[i + 1], 'gear', false, 'inner', undefined, NMh);
      B(DL[i], DR[i + 1], 'gear', false, 'inner', undefined, NMh); B(DR[i], DL[i + 1], 'gear', false, 'inner', undefined, NMh);
    }
    for (let i = 0; i < NS; i++) { B(K[i], DL[i], 'gear', false, 'inner', undefined, NMh); B(K[i], DR[i], 'gear', false, 'inner', undefined, NMh); B(DL[i], DR[i], 'gear', false, 'inner', undefined, NMh); }
    clusters.push({ cls: 'float', tag: 'HULL', nodes: all });
    // THE TIES: each station to the fuselage frame nearest it (the bow to the firewall ring, and to the nose mount
    // when there is one ahead of it; the stern to the last frame and the tail post), keel to both bottom corners,
    // each gunwale to its side's bottom and top corners - internal members, inside the covering
    const nearF = x => { let j = 0, d = Infinity; for (let q = 0; q < ST.length; q++) { const e = Math.abs(ST[q].x - x); if (e < d) { d = e; j = q; } } return j; };
    for (let i = 0; i < NS; i++) {
      const Fj = F[nearF(xS + stas[i])];
      B(K[i], Fj.BL, 'gear', false, 'inner', undefined, KMh); B(K[i], Fj.BR, 'gear', false, 'inner', undefined, KMh);
      B(DL[i], Fj.BL, 'gear', false, 'inner', undefined, KMh); B(DL[i], Fj.TL, 'gear', false, 'inner', undefined, KMh);
      B(DR[i], Fj.BR, 'gear', false, 'inner', undefined, KMh); B(DR[i], Fj.TR, 'gear', false, 'inner', undefined, KMh);
    }
    if (noseEng && EL >= 0 && ER >= 0) { B(K[0], EL, 'gear', false, 'inner', undefined, KMh); B(K[0], ER, 'gear', false, 'inner', undefined, KMh); }
    B(K[NS - 1], TPB, 'gear', false, 'inner', undefined, KMh);
    const slab = { x: stas.slice(), st: stas.map((xs, i) => ({ ids: [K[i], DL[i], DR[i]],
      K: [Q[i * 3][1], Q[i * 3][2]], DL: [Q[i * 3 + 1][1], Q[i * 3 + 1][2]], DR: [Q[i * 3 + 2][1], Q[i * 3 + 2][2]] })) };
    FLOATS = [{ side: 0, hull: true, K, DL, DR, tetra: [K[2], K[0], DL[2], DR[2]],
                tetraLocal: [Q[6], Q[0], Q[7], Q[8]], slab, P: HP, pos: [xS, yS, 0] }];
    if (!WHEELS) { GAL = DL[2]; GAR = DR[2]; TW = -1; twX = xS; twY = yS; }   // (HULL-B55: an amphibian's refs are its wheels)
    // ---- THE STRUT TIP FLOATS (HULL-B3, the boat's lateral stability: HULL-TYPES §3.4 "Strut tip floats" - Seabee,
    // Lake, SeaRey, the Goose; NACA TN-215: every boat but Dornier's stub types needs them. A flying boat with a high
    // wing and its engine on a pylon has its CG well over its metacentre: the hull alone capsized in 4 s, measured,
    // GATE HULL). Two small floats of the Wipline family (floatParamsFor: the pair displaces 180 % of what it is
    // sized for, so one sized for tip.vol / 0.9 of the gross displaces tip.vol of it), hung under the wing at tip.at
    // of the semispan on a strut pair to that station's spar nodes, their keel `clear` over the hull's own level
    // waterline at the gross (solved here off the table: a level boat sits on its hull, a heel of a few degrees puts
    // a float in). SIZED BY VOLUME for now - 6 % of the gross each by default, the Seabee / Lake class's practice,
    // INFERRED; the moment rule (righting = 2 x upsetting, HULL-TYPES §1.3) is the next row.
    const TP = HR.tips;
    const TIPF_UNDER = 0.07;   // (HULL-B46: a strut float's deck under its wing's spar line - half the wing's depth and a gap, m)
    // ---- HULL-B26: THE BUOYANT WING TIPS (tips.mode 'wing': the Seawind's, the Che-22's - the user, 5 Nov: "the real
    // one do not even have floats at the top ... it should be a setting of the wingtip itself"). The wing's own tip IS
    // the float: its record is the tip's drawn shape (60_gen_spec genTipBuoyTable: the bent, filled bow the loft draws,
    // laid as a station table volume layer by volume layer), its centre on the tip joint's own frame (genTipJoint, the
    // spar nodes the loft rides), a rigid node body tied into the joint's and the tip's spar nodes - no struts: the tip
    // is the wing. Its shell is the drooped tip's own (the wing's ledger bills it, 1603); the fuller section's extra
    // laminate here, 2 kg + 25 kg per m3 of tip, INFERRED (a glass shell of ~1.5 kg/m2 over its wetted area)
    const w0T = S.wings && S.wings[0], TIPw = w0T ? genTipOf(w0T) : null;
    if (TP && TP.on !== 0 && TP.mode === 'wing' && wf.L && wf.R && w0T && w0T.tipR > 1e-6 && !(TIPw && TIPw.up)) {   // (HULL-B54: an upturned tip floats nothing)
      const cT = w0T.tipC > 0 ? w0T.tipC : w0T.chord * (w0T.taper || 1);
      const BT = genTipBuoyTable(cT, w0T.tipR, (TIPw.droop || 0) * cT, TIPw.full || 1, ((w0T.naca | 0) % 100) / 100, R.sparFront != null ? R.sparFront : 0.15);
      const TPP = BT && HYDRO.hullParamsFromTable({ sta: BT.sta });
      if (TPP) {
        TPP.mFloat = 2 + 25 * BT.vol;
        for (const [sd, W] of [[-1, wf.L], [1, wf.R]]) {
          const J = genTipJoint(nodes, W, w0T.tipZ, sd);
          if (!J) continue;
          const c = [0, 1, 2].map(i => J.O[i] + J.ch[i] * BT.aMid + J.out[i] * BT.zc + J.up[i] * BT.yK);
          const xT = c[0], yT = c[1], zT = c[2];
          const st3 = [-0.80 * TPP.xs, 0, 0.80 * (TPP.L - TPP.xs)];
          const Kt = [], Lt = [], Rt = [], Qt = [];
          for (const xs of st3) {
            const sc = HYDRO.sectionOf(TPP, xs === 0 ? -1e-9 : xs);
            Kt.push(N(xT + xs, yT + sc.yk, zT, 'TFK'));
            Lt.push(N(xT + xs, yT + sc.yd, zT - sc.b, 'TFD')); Rt.push(N(xT + xs, yT + sc.yd, zT + sc.b, 'TFD'));
            Qt.push([xs, sc.yk, 0], [xs, sc.yd, -sc.b], [xs, sc.yd, sc.b]);
          }
          const allT = [...Kt, ...Lt, ...Rt];
          for (const i of allT) pt(i, TPP.mFloat / allT.length);
          for (let i = 0; i < 3; i++) { B(Kt[i], Lt[i], 'gear', false, 'inner', undefined, NMh); B(Kt[i], Rt[i], 'gear', false, 'inner', undefined, NMh); B(Lt[i], Rt[i], 'gear', false, 'inner', undefined, NMh); }
          for (let i = 0; i < 2; i++) {
            B(Kt[i], Kt[i + 1], 'gear', false, 'inner', undefined, NMh); B(Lt[i], Lt[i + 1], 'gear', false, 'inner', undefined, NMh); B(Rt[i], Rt[i + 1], 'gear', false, 'inner', undefined, NMh);
            B(Kt[i], Lt[i + 1], 'gear', false, 'inner', undefined, NMh); B(Kt[i], Rt[i + 1], 'gear', false, 'inner', undefined, NMh); B(Lt[i], Rt[i + 1], 'gear', false, 'inner', undefined, NMh);
          }
          clusters.push({ cls: 'float', tag: 'TIP' + (sd < 0 ? 'L' : 'R'), nodes: allT });
          // the tie: every station's three nodes into the joint's spar pair and the tip's (the wing's last station)
          const jo = Math.min(W.F.length - 1, J.j + 1), anc = [W.F[J.j], W.R[J.j], W.F[jo], W.R[jo]];
          for (let i = 0; i < 3; i++) for (const q of [Kt[i], Lt[i], Rt[i]]) for (const a of anc) B(q, a, 'gear', false, 'inner', undefined, KMh);
          const slabT = { x: st3.slice(), st: st3.map((xs, i) => ({ ids: [Kt[i], Lt[i], Rt[i]],
            K: [Qt[i * 3][1], Qt[i * 3][2]], DL: [Qt[i * 3 + 1][1], Qt[i * 3 + 1][2]], DR: [Qt[i * 3 + 2][1], Qt[i * 3 + 2][2]] })) };
          FLOATS.push({ side: sd, tip: true, wingTip: true, K: Kt, DL: Lt, DR: Rt, tetra: [Kt[1], Kt[0], Lt[1], Rt[1]],
                        tetraLocal: [Qt[3], Qt[0], Qt[4], Qt[5]], slab: slabT, P: TPP, pos: [xT, yT, zT] });
        }
      }
    } else if (TP && TP.on !== 0 && (TP.plane === 1 && planes[1] ? planes[1].wf : wf).L) {
      // HULL-B45 (the Super Petrel's floats hang under its LOWER wing, at the interplane struts): tips.plane 1 hangs the
      // strut floats from the second plane's spar stations, at tips.at of ITS semispan - the same float, struts and fit
      const PLT = TP.plane === 1 && planes[1] ? planes[1] : planes[0], WFT = PLT.wf, semiT = PLT.semi || G.semi;
      // HULL-B5: the ROWS' placement (hullTipKg / hullTipY, the Hull tile's fit - the drawing reads the same rows);
      // unset, the same rule off this build's gross (HYDRO.hullTipFit)
      const fit0 = (TP.kg > 0 && TP.y > -0.999) ? null : HYDRO.hullTipFit(HR, gross || 400);
      const kgT = TP.kg > 0 ? TP.kg : fit0.kg, yRel = TP.y > -0.999 ? TP.y : fit0.y;
      const TPP = HYDRO.tipFloatParams(kgT, TP.len);   // (PETREL-LS: the row's length, unset the family's own)
      const tAt = TP.at != null ? TP.at : 0.85;
      for (const [sd, W] of [[-1, WFT.L], [1, WFT.R]]) {
        // the spar station nearest tAt of the semispan
        let j = 1, dB = Infinity;
        for (let q = 1; q < W.F.length; q++) { const e = Math.abs(Math.abs(nodes[W.F[q]].p[2]) - tAt * semiT); if (e < dB) { dB = e; j = q; } }
        const nF = nodes[W.F[j]].p, nR = nodes[W.R[j]].p;
        // HULL-B46 (the user: "your floats are on top of the low wing. They should sit right below"): under a LOW wing the
        // waterline's float height can stand above the wing - its deck is held under the wing (the spars' line less
        // TIPF_UNDER: the wing's half-depth and a gap), the float wetted at rest as the Super Petrel's are
        const yDeck = Math.max(...[-0.80 * TPP.xs, 0, 0.80 * (TPP.L - TPP.xs)].map(xs => HYDRO.sectionOf(TPP, xs === 0 ? -1e-9 : xs).yd));
        const yUnder = Math.min(nF[1], nR[1]) - TIPF_UNDER - yDeck;
        const xT = 0.5 * (nF[0] + nR[0]) + 0.10 * TPP.L, zT = 0.5 * (nF[2] + nR[2]), yT = Math.min(yS + yRel, yUnder);
        const st3 = [-0.80 * TPP.xs, 0, 0.80 * (TPP.L - TPP.xs)];
        const Kt = [], Lt = [], Rt = [], Qt = [];
        for (const xs of st3) {
          const sc = HYDRO.sectionOf(TPP, xs === 0 ? -1e-9 : xs);
          Kt.push(N(xT + xs, yT + sc.yk, zT, 'TFK'));
          Lt.push(N(xT + xs, yT + sc.yd, zT - sc.b, 'TFD')); Rt.push(N(xT + xs, yT + sc.yd, zT + sc.b, 'TFD'));
          Qt.push([xs, sc.yk, 0], [xs, sc.yd, -sc.b], [xs, sc.yd, sc.b]);
        }
        const allT = [...Kt, ...Lt, ...Rt];
        for (const i of allT) pt(i, TPP.mFloat / allT.length);
        for (let i = 0; i < 3; i++) { B(Kt[i], Lt[i], 'gear', false, 'inner', undefined, NMh); B(Kt[i], Rt[i], 'gear', false, 'inner', undefined, NMh); B(Lt[i], Rt[i], 'gear', false, 'inner', undefined, NMh); }
        for (let i = 0; i < 2; i++) {
          B(Kt[i], Kt[i + 1], 'gear', false, 'inner', undefined, NMh); B(Lt[i], Lt[i + 1], 'gear', false, 'inner', undefined, NMh); B(Rt[i], Rt[i + 1], 'gear', false, 'inner', undefined, NMh);
          B(Kt[i], Lt[i + 1], 'gear', false, 'inner', undefined, NMh); B(Kt[i], Rt[i + 1], 'gear', false, 'inner', undefined, NMh); B(Lt[i], Rt[i + 1], 'gear', false, 'inner', undefined, NMh);
        }
        clusters.push({ cls: 'float', tag: 'TIP' + (sd < 0 ? 'L' : 'R'), nodes: allT });
        // the struts: both deck edges at the step up to the station's front spar node, the aft deck to the rear one,
        // a diagonal - streamlined tubes, stiff (kMul 8, the floats' rigging)
        if (TP.mode === 'outrigger') {
          // HULL-B28: AN OUTRIGGER HULL'S PYLON (the drawing's faired blade, _cage_float.js): every station's deck edges
          // to BOTH spar nodes - a triangulated, rigid pylon. The strut float's V pair and two tension wires let a side
          // hull swing about the spars' line under its water drag (measured: the Cessna boat leaned onto one outrigger to
          // 44 deg at 7 m/s, whatever its size)
          for (let i = 0; i < 3; i++) for (const q of [Lt[i], Rt[i]]) for (const a2 of [W.F[j], W.R[j]]) B(q, a2, 'gear', false, 'inner', undefined, KMh);
        } else {
          B(Lt[1], W.F[j], 'gear', true, undefined, undefined, KMh); B(Rt[1], W.F[j], 'gear', true, undefined, undefined, KMh);
          B(Lt[2], W.R[j], 'gear', true, undefined, undefined, KMh); B(Rt[2], W.R[j], 'gear', true, undefined, undefined, KMh);
          B(Lt[0], W.F[j], 'gear', true, 'wire', undefined, KMh); B(Rt[0], W.R[j], 'gear', true, 'wire', undefined, KMh);
          // TIP-FLOAT ROLL (Deform's certificate lookup, 13 Nov): every strut above lands on ONE spar station, its front
          // and rear nodes, so the float could roll about that chord line as a rigid body (the outrigger's own note); the
          // certificate's static solve filled that freedom with 1e7-1e8 N in every flight case (the Petrel's TFD-TFD). The
          // struts' root fittings are clamped: the deck edges at the step and aft also tie to the next station inboard
          // (hidden and massless, NMh: the fitting's stiffness, not a drawn member)
          const jIn = j > 1 ? j - 1 : (j + 1 < W.F.length ? j + 1 : null);
          if (jIn != null) { B(Lt[1], W.F[jIn], 'gear', false, 'inner', undefined, NMh); B(Rt[1], W.F[jIn], 'gear', false, 'inner', undefined, NMh);
                             B(Lt[2], W.R[jIn], 'gear', false, 'inner', undefined, NMh); B(Rt[2], W.R[jIn], 'gear', false, 'inner', undefined, NMh); }
        }
        const slabT = { x: st3.slice(), st: st3.map((xs, i) => ({ ids: [Kt[i], Lt[i], Rt[i]],
          K: [Qt[i * 3][1], Qt[i * 3][2]], DL: [Qt[i * 3 + 1][1], Qt[i * 3 + 1][2]], DR: [Qt[i * 3 + 2][1], Qt[i * 3 + 2][2]] })) };
        FLOATS.push({ side: sd, tip: true, K: Kt, DL: Lt, DR: Rt, tetra: [Kt[1], Kt[0], Lt[1], Rt[1]],
                      tetraLocal: [Qt[3], Qt[0], Qt[4], Qt[5]], slab: slabT, P: TPP, pos: [xT, yT, zT] });
      }
    }
    // ---- HULL-B19: THE SPONSONS (HULL-TYPES §1.2 'sponsons': the Icon, the Seastar, the Flywhale, the Wal) - a short
    // buoyant body a side ON the hull, its inboard deck edge against the hull's side at its station, partly in the water
    // at rest (the fit's rows: kg by the roll-moment rule on its short arm, its keel half its depth under the rest
    // waterline). A float of the family sized for its displacement (tipFloatParams), its three stations tied to the
    // fuselage frame nearest and the next one - no struts: the hull and the sponson are one structure
    const SP = HR.spon;
    // ---- HULL-B29: PLANING WING ROOTS (spon.mode 'root' - the Be-103's and the Equator's "float wings", HULL-TYPES 1.1:
    // the low wing's roots displace water and plane; three planing elements, the step and both wing roots). The wing's
    // OWN inner panel is the sponson: its record is the root's stub (HYDRO.sponsonTable: the wing's root chord and
    // thickness, k root chords of span, flat beneath), centred at mid-chord on the panel's own frame (genTipJoint at the
    // root station plus half the span), its keel on the wing's underside (the aerofoil's lower ordinate at 35 %), tied
    // into that bay's four spar nodes. Nothing is added to the drawing: the wing IS the float. Its skin doubling, 1.5 kg
    // per m2 of planing bottom, INFERRED
    const w0R = S.wings && S.wings[0];
    if (SP && SP.on && SP.mode === 'root' && w0R && wf.L && wf.R) {
      const cRt = w0R.chord, tR = Math.max(0.08, ((w0R.naca | 0) % 100) / 100), kR = SP.k || 0.75, spanR = Math.max(0.2, kR * cRt);
      const STB = HYDRO.sponsonTable(cRt, kR, tR), SPP = STB && HYDRO.hullParamsFromTable(STB);
      if (SPP) {
        SPP.mFloat = 1.5 * cRt * spanR;
        const sfR = R.sparFront != null ? R.sparFront : 0.15;
        const loR = (typeof genAfEval === 'function' ? genAfEval(w0R.naca).lo(0.35)[1] : -0.5 * tR) * cRt;
        for (const [sd, W] of [[-1, wf.L], [1, wf.R]]) {
          const z0 = Math.abs(nodes[W.F[0]].p[2]), J = genTipJoint(nodes, W, z0 + 0.5 * spanR, sd);
          if (!J) continue;
          const c = [0, 1, 2].map(i => J.O[i] + J.ch[i] * (0.5 - sfR) * cRt + J.up[i] * loR);
          const xT = c[0], yT = c[1], zT = c[2];
          const st3 = [-0.80 * SPP.xs, 0, 0.80 * (SPP.L - SPP.xs)];
          const Kt = [], Lt = [], Rt = [], Qt = [];
          for (const xs of st3) {
            const sc = HYDRO.sectionOf(SPP, xs === 0 ? -1e-9 : xs);
            Kt.push(N(xT + xs, yT + sc.yk, zT, 'SPK'));
            Lt.push(N(xT + xs, yT + sc.yd, zT - sc.b, 'SPD')); Rt.push(N(xT + xs, yT + sc.yd, zT + sc.b, 'SPD'));
            Qt.push([xs, sc.yk, 0], [xs, sc.yd, -sc.b], [xs, sc.yd, sc.b]);
          }
          const allT = [...Kt, ...Lt, ...Rt];
          for (const i of allT) pt(i, SPP.mFloat / allT.length);
          for (let i = 0; i < 3; i++) { B(Kt[i], Lt[i], 'gear', false, 'inner', undefined, NMh); B(Kt[i], Rt[i], 'gear', false, 'inner', undefined, NMh); B(Lt[i], Rt[i], 'gear', false, 'inner', undefined, NMh); }
          for (let i = 0; i < 2; i++) {
            B(Kt[i], Kt[i + 1], 'gear', false, 'inner', undefined, NMh); B(Lt[i], Lt[i + 1], 'gear', false, 'inner', undefined, NMh); B(Rt[i], Rt[i + 1], 'gear', false, 'inner', undefined, NMh);
            B(Kt[i], Lt[i + 1], 'gear', false, 'inner', undefined, NMh); B(Kt[i], Rt[i + 1], 'gear', false, 'inner', undefined, NMh); B(Lt[i], Rt[i + 1], 'gear', false, 'inner', undefined, NMh);
          }
          clusters.push({ cls: 'float', tag: 'SPON' + (sd < 0 ? 'L' : 'R'), nodes: allT });
          const jo = Math.min(W.F.length - 1, J.j + 1), anc = [W.F[J.j], W.R[J.j], W.F[jo], W.R[jo]];
          for (let i = 0; i < 3; i++) for (const q of [Kt[i], Lt[i], Rt[i]]) for (const a2 of anc) B(q, a2, 'gear', false, 'inner', undefined, KMh);
          const slabS = { x: st3.slice(), st: st3.map((xs, i) => ({ ids: [Kt[i], Lt[i], Rt[i]],
            K: [Qt[i * 3][1], Qt[i * 3][2]], DL: [Qt[i * 3 + 1][1], Qt[i * 3 + 1][2]], DR: [Qt[i * 3 + 2][1], Qt[i * 3 + 2][2]] })) };
          FLOATS.push({ side: sd, spon: true, root: true, K: Kt, DL: Lt, DR: Rt, tetra: [Kt[1], Kt[0], Lt[1], Rt[1]],
                        tetraLocal: [Qt[3], Qt[0], Qt[4], Qt[5]], slab: slabS, P: SPP, pos: [xT, yT, zT] });
        }
      }
    } else if (SP && SP.on) {
      const fitS = HYDRO.hullTipFit(HR, gross || 400);
      // HULL-B21: a STUB sponson flies its own station table (HYDRO.sponsonTable: the drawn stub), rooted ON the hull's
      // side (its record's centre half its span out); a float sponson the family's float, w outboard
      const stub = SP.mode === 'stub', cS = SP.c > 0 ? SP.c : Math.cbrt(1.3 * 2 * fitS.kg / (1000 * 0.685 * (SP.t || 0.22) * (SP.k || 0.75)));
      const STB = stub ? HYDRO.sponsonTable(cS, SP.k || 0.75, SP.t || 0.22) : null;
      const SPP = STB ? Object.assign(HYDRO.hullParamsFromTable(STB), { mFloat: 6.0 * cS * (SP.k || 0.75) * cS })
                      : HYDRO.tipFloatParams(SP.kg > 0 ? SP.kg : 2 * fitS.kg);
      const ySrel = SP.y > -0.999 ? SP.y : fitS.draft - 0.5 * (STB ? (SP.t || 0.22) * cS : SPP.H);
      const xsS = -(SP.x != null ? SP.x : 0.3), scH = HYDRO.sectionOf(HP, xsS === 0 ? -1e-9 : xsS);
      const nearFS = x => { let j = 0, d = Infinity; for (let q = 0; q < ST.length; q++) { const e = Math.abs(ST[q].x - x); if (e < d) { d = e; j = q; } } return j; };
      for (const sd of [-1, 1]) {
        const xT = xS + xsS + (STB ? 0 : 0.10 * SPP.L), yT = yS + ySrel;
        const zT = sd * (scH.bd + (STB ? 0.5 * (SP.k || 0.75) * cS - 0.03 : (SP.w != null ? SP.w : 0.32)));
        const st3 = [-0.80 * SPP.xs, 0, 0.80 * (SPP.L - SPP.xs)];
        const Kt = [], Lt = [], Rt = [], Qt = [];
        for (const xs of st3) {
          const sc = HYDRO.sectionOf(SPP, xs === 0 ? -1e-9 : xs);
          Kt.push(N(xT + xs, yT + sc.yk, zT, 'SPK'));
          Lt.push(N(xT + xs, yT + sc.yd, zT - sc.b, 'SPD')); Rt.push(N(xT + xs, yT + sc.yd, zT + sc.b, 'SPD'));
          Qt.push([xs, sc.yk, 0], [xs, sc.yd, -sc.b], [xs, sc.yd, sc.b]);
        }
        const allT = [...Kt, ...Lt, ...Rt];
        for (const i of allT) pt(i, SPP.mFloat / allT.length);
        for (let i = 0; i < 3; i++) { B(Kt[i], Lt[i], 'gear', false, 'inner', undefined, NMh); B(Kt[i], Rt[i], 'gear', false, 'inner', undefined, NMh); B(Lt[i], Rt[i], 'gear', false, 'inner', undefined, NMh); }
        for (let i = 0; i < 2; i++) {
          B(Kt[i], Kt[i + 1], 'gear', false, 'inner', undefined, NMh); B(Lt[i], Lt[i + 1], 'gear', false, 'inner', undefined, NMh); B(Rt[i], Rt[i + 1], 'gear', false, 'inner', undefined, NMh);
          B(Kt[i], Lt[i + 1], 'gear', false, 'inner', undefined, NMh); B(Kt[i], Rt[i + 1], 'gear', false, 'inner', undefined, NMh); B(Lt[i], Rt[i + 1], 'gear', false, 'inner', undefined, NMh);
        }
        clusters.push({ cls: 'float', tag: 'SPON' + (sd < 0 ? 'L' : 'R'), nodes: allT });
        // the root: each station's inboard deck edge and keel to the nearest fuselage frame's side corners
        const inb = sd < 0 ? Rt : Lt, o = sd < 0 ? 'L' : 'R';
        for (let i = 0; i < 3; i++) {
          const Fj = F[nearFS(xT + st3[i])];
          B(inb[i], Fj['B' + o], 'gear', false, 'inner', undefined, KMh); B(inb[i], Fj['T' + o], 'gear', false, 'inner', undefined, KMh);
          B(Kt[i], Fj['B' + o], 'gear', false, 'inner', undefined, KMh);
        }
        const slabS = { x: st3.slice(), st: st3.map((xs, i) => ({ ids: [Kt[i], Lt[i], Rt[i]],
          K: [Qt[i * 3][1], Qt[i * 3][2]], DL: [Qt[i * 3 + 1][1], Qt[i * 3 + 1][2]], DR: [Qt[i * 3 + 2][1], Qt[i * 3 + 2][2]] })) };
        FLOATS.push({ side: sd, spon: true, K: Kt, DL: Lt, DR: Rt, tetra: [Kt[1], Kt[0], Lt[1], Rt[1]],
                      tetraLocal: [Qt[3], Qt[0], Qt[4], Qt[5]], slab: slabS, P: SPP, pos: [xT, yT, zT] });
      }
    }
  } else if (!WHEELS) {   // (HULL-B55: the floats - never under an amphibian's wheels)
    // ---- FLOATS (H1, G382). Two floats, each a RIGID NODE BODY: keel and
    // both deck edges at four stations (bow, the flat's end, the step, the
    // stern), a triangulated shell drawn inside the float, one cluster so
    // it holds its shape — and struts to the same anchors the wheels use
    // (the forward leg, the aft brace, the inner post), spreader bars and
    // cross wires between the two. The float's hull for the water is
    // 32_hydro's, sized from the gross mass (floatParamsFor: a pair
    // displaces 180 % of it); its panels ride on the four frame nodes of
    // the tetra [step keel, bow keel, step deck L/R] by barycentrics
    // (hydroBuild). The step sits where the mains' axle would (the same
    // rake rule off the CG: 10-15 deg is the seaplane's), the step keel a
    // hand under the wheel contact plane. No third wheel: refs.tw is -1,
    // the stance and the power nose-over read none, the mains refs are the
    // two step keels (r 0) so the ground pass and the viewer keep a pair.
    // H2 (G389): the DRAWN float when the join measured one (its own hull
    // parameters, its keel height over the keel datum — the same datum
    // gear.y reads — and its track); the sizing rule otherwise
    // G451: a drawn Wipline carries its own hull mass (the catalogue's
    // system weight, 0.40 a hull) and every family key; the family scaled to
    // its length supplies what an older record lacks
    const FM = S.gear.floats;
    const AMPHF = FM && FM.amph && S.gear.retract ? FM.amph : null, AMPHW = [];   // AMPH-FLOATS (below)
    const FP = FM ? Object.assign(HYDRO.scaleParams(HYDRO.DEF, (FM.L || HYDRO.DEF.L) / HYDRO.DEF.L), FM,
                                  { mFloat: FM.mFloat != null ? FM.mFloat : HYDRO.DEF.mFloat * Math.pow(FM.L / HYDRO.DEF.L, 2),
                                    mLoad: 0, cgLoad: [0, 0, 0], loadI: [0, 0, 0], scale: FM.L / HYDRO.DEF.L })
                  : HYDRO.floatParamsFor(gross || 400);
    delete FP._keel;
    spend(HYDRO.floatPrice ? HYDRO.floatPrice(FP) : 0);   // FLOATS-CLASSIC: the pair, rigged and installed (credits)
    const yK = FM && FM.y != null ? FM.y : gy - S.gear.contactR - 0.10;
    // FIVE STATIONS (G451): bow, the flat's forward end (the front spreader
    // bar and the forward struts), the step (the tetra, the mains' ref),
    // the aft spreader bar (the aft struts: a Wipline's sit just aft of the
    // step, not on it), the stern
    const xAft = Math.min(FP.L - FP.xs - 0.2, FP.xAft != null ? FP.xAft : 0.28 * (FP.scale || 1));
    // the bow station sits where the hull still has a beam: the Wipline's
    // bow closes to a POINT at -xs, and three coincident nodes made a
    // zero-length beam (strain Infinity in GATE FLOATS)
    const stas = [-0.93 * FP.xs, -Math.min(0.9 * FP.xs, FP.flatK * FP.xs + (+FP.rigFwd || 0)), 0, xAft, FP.L - FP.xs];   // FLOAT-RIG-FWD: the front fitting moved (absent: the keel flat's end)
    // THE RIGGING (G396.3): the keel incidence, bow down positive, about the
    // step keel — the layer draws the hull through the same rotation. The
    // tetra and the slab stay float-local (the pose is read off the nodes).
    const incR = ((FM && FM.inc != null) ? FM.inc : 0) * Math.PI / 180;
    const cI = CORE_MATH.cos(incR), sI = CORE_MATH.sin(incR);
    const rig = (x, y) => [x * cI - y * sI, x * sI + y * cI];
    FLOATS = [];
    const trF = FM && FM.track != null ? 2 * FM.track : tr;
    for (const sd of [-1, 1]) {
      const zc = sd * 0.5 * trF;
      const K = [], DL = [], DR = [], Q = [];
      for (const xs of stas) {
        const sc = HYDRO.sectionOf(FP, xs === 0 ? -1e-9 : xs);
        // FLOATS-CLASSIC: an EDO's deck nodes sit where its fittings do, on the arc just inside the shoulder (0.85 of
        // the shoulder's half-width: bd is the shoulder on an EDO, yd its height); a
        // Wipline's are the deck edge over the chine half-beam, as they were
        const zD = FP.crownK ? 0.85 * sc.bd : sc.b, yDn = FP.crownK ? HYDRO.deckYAt(FP, sc, zD) : sc.yd;
        const [kx, ky] = rig(xs, sc.yk), [dx, dy] = rig(xs, yDn);
        K.push(N(gx + kx, yK + ky, zc, 'FLK'));
        DL.push(N(gx + dx, yK + dy, zc - zD, 'FLD'));
        DR.push(N(gx + dx, yK + dy, zc + zD, 'FLD'));
        Q.push([xs, sc.yk, 0], [xs, yDn, -zD], [xs, yDn, zD]);
      }
      const all = [...K, ...DL, ...DR];
      const mEach = FP.mFloat / all.length;
      for (const i of all) pt(i, mEach);
      // THE FLOAT'S OWN TRUSS WEIGHS NOTHING (G396; the user: "the base plane
      // does not even reach 30 km/h"). The 35 members that hold a float's 12
      // nodes rigid are the SHELL's stiffness, not tube: the shell's mass is
      // `mFloat`, billed above as points. Billed as gear tube they were 73 m
      // of steel at 1.05 kg/m — 77 kg of nothing on a 375 kg ultralight, on
      // top of the 73 kg pair, and the single 582 sat at the hump at 6.7 m/s
      // (T/W 0.216). The struts, spreaders and wires below are real and stay
      // billed.
      // ...and STIFF: the gear class is the suspension's (30x softer than a
      // fuselage tube); the hull is a rigid body and its struts are tubes,
      // x8 (still under the engine bearer's omega, so no substep is paid).
      // G396.2 measured the pilot's approach limit-cycling with stiff
      // struts and left them soft; G396.3 found the cause in the SOLVER
      // (extractRotation never converged about a long thin cluster's axis:
      // an angular damper the soft struts had been hiding) and with the
      // Newton step the struts go rigid, as a real installation is.
      const NM = { noMass: true, kMul: 8 }, KM = { kMul: 8 };
      const NS = stas.length;
      for (let i = 0; i + 1 < NS; i++) {
        B(K[i], K[i + 1], 'gear', false, 'inner', undefined, NM); B(DL[i], DL[i + 1], 'gear', false, 'inner', undefined, NM); B(DR[i], DR[i + 1], 'gear', false, 'inner', undefined, NM);
        B(K[i], DL[i + 1], 'gear', false, 'inner', undefined, NM); B(K[i], DR[i + 1], 'gear', false, 'inner', undefined, NM);
        B(DL[i], DR[i + 1], 'gear', false, 'inner', undefined, NM); B(DR[i], DL[i + 1], 'gear', false, 'inner', undefined, NM);
      }
      for (let i = 0; i < NS; i++) { B(K[i], DL[i], 'gear', false, 'inner', undefined, NM); B(K[i], DR[i], 'gear', false, 'inner', undefined, NM); B(DL[i], DR[i], 'gear', false, 'inner', undefined, NM); }
      // AMPH-FLOATS (GEAR-LEVER, 13 Nov; the backlog's AMPHIB-FLOATS): THE AMPHIBIAN'S WHEELS. A wheel node at each
      // axle the float layer drew (gear.floats.amph, the float's frame, turned by the same rigging), its radius the
      // tyre's, held to the float's nearest station by four members and IN the float's rigid body (a drag link and a
      // spring leg on a float are stiff next to the tyre: the tyre's own spring is the contact's). The system's weight
      // (Wipaire's, the pair over the seaplane's; a row with none: 0.5 of the hulls' [inferred off the published rows,
      // 0.3-0.9]) on the axles - the mains 0.70 of a float's, the nose 0.30 [inferred]. The solver's contact plane rises
      // with the retraction (params.retract.lift); its ROLL and the land / water split are the hull amphibian's
      // (parts.amph): the wheels on land, the floats on the water
      if (AMPHF) {
        const at = (xy, nm, r) => { const [x, y] = rig(xy[0], xy[1]); return N(gx + x, yK + y, zc, nm, r); };
        const near = x => { let b = 0; for (let i = 1; i < NS; i++) if (Math.abs(stas[i] - x) < Math.abs(stas[b] - x)) b = i; return b; };
        const kgF = (AMPHF.kg != null ? AMPHF.kg : 0.5 * 2 * FP.mFloat) / 2;
        const iM = at(AMPHF.main, sd < 0 ? 'AXLEL' : 'AXLER', AMPHF.rM), iN = at(AMPHF.nose, 'TW', AMPHF.rN);
        pt(iM, 0.70 * kgF); pt(iN, 0.30 * kgF);
        for (const [w, x] of [[iM, AMPHF.main[0]], [iN, AMPHF.nose[0]]]) {
          const b = near(x), b2 = x > stas[b] ? Math.min(NS - 1, b + 1) : Math.max(0, b - 1);
          B(w, K[b], 'gear', false, 'inner', undefined, NM); B(w, DL[b], 'gear', false, 'inner', undefined, NM);
          B(w, DR[b], 'gear', false, 'inner', undefined, NM); B(w, K[b2], 'gear', false, 'inner', undefined, NM);
        }
        all.push(iM, iN);
        AMPHW.push({ sd, main: iM, nose: iN });
      }
      // G1840 (DMG-D3): a rigid float is BeamNG's 'prop' - its root is its attachment (the struts and the spreader
      // bars that end on it: the solver reads them off the members), its axis the keel, its lateral the deck's beam
      clusters.push({ cls: 'float', tag: 'FLT' + (sd < 0 ? 'L' : 'R'), nodes: all,
                      dmg: { kind: 'bolts', part: all.slice(), root: null, ax: [K[0], K[NS - 1]], lat: [DL[2], DR[2]] } });
      const Din = sd < 0 ? DR : DL, Dout = sd < 0 ? DL : DR;
      const fB = sd < 0 ? fwdL : fwdR, aB = sd < 0 ? AA.BL : AA.BR, fT = sd < 0 ? F[iFwd].TL : F[iFwd].TR;
      // TWIN4B-STRUTS: `frontRing`: the FRONT strut stands on the ring nearest its deck fitting, not on the ring just ahead
      // of the step (the 4b: the step 2.1 m back, both pairs on rings 0.4 m apart, 1.7 m of float ahead of them with nothing)
      let iFront = iFwd;
      if (FM && FM.frontRing && !engFwd) for (let i = 0; i < iFwd; i++)
        if (Math.abs(ST[i].x - nodes[Din[1]].p[0]) < Math.abs(ST[iFront].x - nodes[Din[1]].p[0])) iFront = i;
      const fF = iFront === iFwd ? fB : (sd < 0 ? F[iFront].BL : F[iFront].BR);
      // G396.2: A FLOAT INSTALLATION HAS NO SPRING (the user: "quite
      // flexible, almost springy"). The forward strut was the gear's `leg`
      // member — the suspension spring, KS x SUS — so the whole float pair
      // rode on two bungees; every member here is BRACING (KS x ARCH.k),
      // a streamlined steel tube like the rest of the truss.
      // (G451: the aft attachments on the aft spreader bar's station, 3)
      B(Din[1], fF, 'gear', true, undefined, undefined, KM); B(Din[3], aB, 'gear', true, undefined, undefined, KM);
      B(Dout[3], fT, 'gear', false, 'inner', undefined, KM); B(Dout[1], fB, 'gear', true, 'wire', undefined, KM);
      B(Din[3], fB, 'gear', true, 'wire', undefined, KM); B(Din[1], aB, 'gear', true, 'wire', undefined, KM);
      // THE TRUSS MUST BE TALL (H2, G389): with the deck a hand under the
      // belly nodes the four points of the side truss are nearly collinear
      // and its pitch stiffness goes as the square of nothing — measured, a
      // float 0.44 m under the belly pitched itself nose-down to -35 deg in
      // a second on a 5 cm drop, its legs at 8 % strain, where 0.9 m held
      // at 1 deg. The loads go up to the top longerons as well: two
      // diagonals to the frames' top corners, inside the covering
      const aT = sd < 0 ? AA.TL : AA.TR;
      B(Din[1], aT, 'gear', false, 'inner', undefined, KM); B(Din[3], fT, 'gear', false, 'inner', undefined, KM);
      // the slab table for 32_hydro's force distribution: every station's
      // keel and deck edges, float-frame rest coordinates (x aft of the step)
      const slab = { x: stas.slice(), st: stas.map((xs, i) => ({ ids: [K[i], DL[i], DR[i]],
        K: [Q[i * 3][1], Q[i * 3][2]], DL: [Q[i * 3 + 1][1], Q[i * 3 + 1][2]], DR: [Q[i * 3 + 2][1], Q[i * 3 + 2][2]] })) };
      FLOATS.push({ side: sd, K, DL, DR, tetra: [K[2], K[0], DL[2], DR[2]],
                    tetraLocal: [Q[6], Q[0], Q[7], Q[8]], slab, P: FP, pos: [gx, yK, zc] });
    }
    const [FL, FR] = FLOATS;
    for (const i of [1, 3]) { B(FL.DR[i], FR.DL[i], 'gear', true, undefined, undefined, { kMul: 8 }); B(FL.DR[i], FR.DL[i === 1 ? 3 : 1], 'gear', true, 'wire', undefined, { kMul: 8 }); }
    GAL = FL.K[2]; GAR = FR.K[2]; TW = -1; twX = gx; twY = yK;
    // AMPH-FLOATS: an amphibian's refs are its WHEELS (the hull amphibian's rule, HULL-B55): the mains the two main
    // axles, the nose the port bow's wheel and tw2 the starboard's (the second contact rolls the first's law)
    if (AMPHF && AMPHW.length === 2) {
      const [WL, WR] = AMPHW[0].sd < 0 ? AMPHW : [AMPHW[1], AMPHW[0]];
      GAL = WL.main; GAR = WR.main; TW = WL.nose; TW2 = WR.nose;
      twX = nodes[TW].p[0]; twY = nodes[TW].p[1];
    }
  }

  // ---- 5c. TIP-SKID (60_gen_spec GEN_TIP_SKID): THE WINGTIP SKIDS, one a side under the first plane's tip joint ----
  // The shoe is ONE NODE, its ground contact (refs.skids: the solver slides it on the tail skid's law, 30_solver), on
  // the joint's own frame (genTipJoint: the front spar's point on the chord line, the chord, the section's up) at xs of
  // the chord, its underside h under the lower skin the loft draws (genAfEval, the same evaluator: 63_gen_wing draws
  // the hoop off the same numbers), tied into the joint bay's four spar nodes - a tetrahedron's apex, rigid (rule 4) -
  // by four members inside the hoop: gear class, the bracing's rate x8 (the apex stands a hand under a near-flat bay,
  // so its members are near the bay's plane and carry its load at sin^2 of their angle: the float tie's kMul), weightless
  // (the shoe's mass is the node's). Nothing on a wing without one: no node, no member, no key.
  const SKIDS = [];
  {
    const w0K = S.wings && S.wings[0], hK = w0K ? +w0K.tipSkid : 0;
    if (hK > 0 && wf.L && wf.R && typeof GEN_TIP_SKID !== 'undefined') {
      const K = GEN_TIP_SKID, tz = genTipSkidZ(w0K, G.semi);
      const cJ = chordAt(tz), lo = (typeof genAfEval === 'function' ? genAfEval(w0K.naca).lo(K.xs)[1] : -0.05);
      for (const [sd, W] of [[-1, wf.L], [1, wf.R]]) {
        const J = genTipJoint(nodes, W, tz, sd);
        if (!J) continue;
        const pS = [0, 1, 2].map(i => J.O[i] + J.ch[i] * (K.xs - sparFront) * cJ + J.up[i] * (lo * cJ - hK + 1.6 * K.r));
        const SKn = N(pS[0], pS[1], pS[2], 'SK', 1.6 * K.r);   // (the shoe's radius: the drawn sleeve's)
        const jo = Math.min(W.F.length - 1, J.j + 1);
        for (const a of [W.F[J.j], W.R[J.j], W.F[jo], W.R[jo]]) B(SKn, a, 'gear', false, 'inner', undefined, { noMass: true, kMul: 8 });
        pt(SKn, K.kg); spend(K.each);
        SKIDS.push(SKn);
      }
    }
  }

  // ---- 5d. AIRBRAKES (GEN_RULES.airbrake; wings[0].airbrake): THE BOXES, a side each ----------------------------
  // Each box's kilos (kgPerM a metre of its span) on the spar pair at its middle station - 40 % on the front, 60 % on
  // the rear (the box stands just aft of the main spar, between the two) - its own ledger line; nothing on a wing
  // without one (no section opened: the ledger's bytes)
  {
    const AB = S.wings && S.wings[0] && S.wings[0].airbrake;
    if (AB && wf.L && wf.R && R.airbrake) {
      sec('airbrake');
      const semiAB = G.semi || 1, zm = 0.5 * (AB.z0 + AB.z1) * semiAB, lenM = (AB.z1 - AB.z0) * semiAB;
      const kgSide = R.airbrake.kgPerM * lenM;
      for (const W of [wf.L, wf.R]) {
        let j = 0;
        for (let q = 1; q < W.F.length; q++) if (Math.abs(Math.abs(P[W.F[q]][2]) - zm) < Math.abs(Math.abs(P[W.F[j]][2]) - zm)) j = q;
        pt(W.F[j], 0.4 * kgSide); pt(W.R[Math.min(j, W.R.length - 1)], 0.6 * kgSide);
        spend(R.airbrake.pricePerM * lenM);
      }
    }
  }

  // ---- 5e. THE WING ROOT'S FILLET (WING-FILLET, 60_gen_spec GEN_FILLET): its skin, a side each ----------------------
  // areaK x R x c a side (R the trailing-edge radius, the cage's wgFillet in root chords), on the root's spar pair -
  // 30 % on the front, 70 % on the rear (the fillet is widest aft); its own ledger line; nothing without one (no section
  // opened: the ledger's bytes). The first plane's roots (a biplane's upper plane meets the cabane, not the body)
  {
    const rF = S.cage ? Math.max(0, +S.cage.wgFillet || 0) : 0, w0 = S.wings && S.wings[0];
    if (rF > 0 && w0 && w0.position !== 'parasol' && wf.L && wf.R && +w0.chord > 0) {
      sec('fillet');
      const c = +w0.chord, A = GEN_FILLET.areaK * rF * c * c, kgSide = GEN_FILLET.kgPerM2 * A;
      for (const W of [wf.L, wf.R]) {
        pt(W.F[0], 0.3 * kgSide); pt(W.R[0], 0.7 * kgSide);
        spend(GEN_FILLET.pricePerM2 * A);
      }
    }
  }

  // ---- 6. payload, fuel, systems --------------------------------------
  // tandem: pilot in the FRONT seat first (a J-3 is soloed from the rear, but
  // that is a CG choice the player can make by moving the seat, not a default)
  sec('cabin');
  // (PRICE-CAL: the 380-a-seat line is retired - the seat itself is billed by its GEN_SEATS row in the outfit)
  // WHICH FRAME EACH OCCUPANT SITS ON. This was a two-element literal, which
  // is the whole of why the aeroplane could not carry more than two people:
  // a third occupant fell through `|| F[1]` and was billed onto the front row
  // with the pilot, so a full cabin loaded like a solo one and the CG did not
  // move. It is per-LAYOUT now, and every existing layout resolves to exactly
  // what it resolved to before.
  //
  // A ROW OF TWO IS ONE FRAME. `side2` and the front row of `side4` sit
  // abreast, so both occupants bill onto the same ring — the mass is already
  // split BL/BR, which is where the lateral half comes from.
  const SEAT_ROWS = {
    single:  [1],
    tandem2: [1, 2],
    side2:   [1, 1],
    side4:   [1, 1, 2, 2],
    tandem4: [1, 1, 2, 2],
    drone:   [],
  };
  const seatRows = SEAT_ROWS[S.seating] || [1, 1];
  // OCCUPANTS, not crew: `S.crew` is the flight crew and `S.pax` the rest.
  // `S.occupants` is absent on a spec resolved by an older core, and there
  // the old meaning is the right fallback rather than a guess.
  const aboard = S.occupants != null ? S.occupants : S.crew;
  // THE SEATS THE CAGE DRAWS, when the join has measured them (2026-09-03).
  // `cabin.seatsX` is one station per seat, metres aft of the firewall, in
  // this same seat order. A ring is a pillar, not a chair: on the user's Cub
  // the pilot's seat back sat 0.27 m ahead of the front pillar and the
  // passenger's 0.86 m ahead of the aft one, so billing the people on the
  // pillars carried 13 % of MAC of CG aft and read a negative static margin
  // on an aeroplane built to its reference. A station between two rings is
  // split between them by lever arm, so the mass centre lands exactly there
  // and the frame nodes still carry it. Absent (a fiche, an older save), the
  // pillar rule below is unchanged — GATE BUILD's "old layouts resolve
  // exactly as they did" holds to the millimetre.
  const seatsX = Array.isArray(S.cab && S.cab.seatsX) ? S.cab.seatsX : null;
  // G3570 (DC3-2, 2026-10-24): A RAISED CABIN FLOOR CARRIES WHAT STANDS ON IT. `cabin.floorUp` (the cage's 'cabin
  // floor height', metres over the floor the door sills give) lifts the floor, its seats, the people and the bags on
  // it: what the frame billed on a ring's bottom pair (BL / BR) is shared with its top pair (TL / TR) so the mass
  // centre stands floorUp higher. Absent (every build before the row): onRing is pt, to the bit
  const floorUp = (S.cab && S.cab.floorUp > 0) ? S.cab.floorUp : 0;
  const onRing = (rg, sd, m) => {
    const b = rg['B' + sd], t = rg['T' + sd];
    if (!(floorUp > 0) || t == null) { pt(b, m); return; }
    const w = Math.max(0, Math.min(1, floorUp / Math.max(1e-6, P[t][1] - P[b][1])));
    pt(b, m * (1 - w)); pt(t, m * w);
  };
  const billAt = (x, m, up) => {
    const [f, a] = bracket(x);   // (STRADDLE-FIX: the bracket, not the ties' straddle)
    const put = up ? onRing : (rg, sd, mm) => pt(rg['B' + sd], mm);
    if (f === a || !F[a]) { put(F[f], 'L', 0.5 * m); put(F[f], 'R', 0.5 * m); return; }
    const x0 = ST[f].x, x1 = ST[a].x;
    const wa = Math.max(0, Math.min(1, (x - x0) / Math.max(1e-6, x1 - x0)));
    put(F[f], 'L', 0.5 * m * (1 - wa)); put(F[f], 'R', 0.5 * m * (1 - wa));
    put(F[a], 'L', 0.5 * m * wa);       put(F[a], 'R', 0.5 * m * wa);
  };
  const seatAt = i => (seatsX && typeof seatsX[i] === 'number') ? seatsX[i] : null;
  // WHICH CHAIRS ARE FILLED (G180). `S.occupied` is the resolved per-seat
  // list when the spec named one; otherwise the first `aboard` seats, the rule
  // this loop has always had. The capacity can exceed the layout table now (a
  // bench in every bay), so a seat past the table's rows falls to the row its
  // index implies — one ring per row of `abreast` — rather than to the front
  // ring, which is the collapse the SEAT_ROWS comment above describes.
  const occ = Array.isArray(S.occupied) ? S.occupied : null;
  const nSeats = occ ? occ.length : aboard;
  const abreast = /^side|^tandem4/.test(S.seating || '') ? 2 : 1;
  for (let i = 0; i < nSeats; i++) {
    if (occ ? !occ[i] : i >= aboard) continue;
    const sx = seatAt(i);
    if (sx != null) { billAt(sx, 80, true); continue; }
    // (G3504: a layout's second row is the cabin's rear ring, wherever the long cabin's frames put it)
    const ri = seatRows[i] != null ? Math.min(seatRows[i] >= 2 ? seatRows[i] + nCabSub : seatRows[i], F.length - 1)
             : Math.min(1 + Math.floor(i / abreast), F.length - 1);
    const rg = F[ri] || F[1];
    onRing(rg, 'L', 40); onRing(rg, 'R', 40);
  }
  // ---- THE ENERGY, ITS VESSELS AND WHERE THEY SIT (G98, placed at G99) ----
  // A vessel is a real solid in a declared bay, so its mass goes where the
  // solid is rather than onto one of three hard-coded nodes. `along` is metres
  // aft of the firewall for a body bay and a span fraction for a wing bay;
  // `lv` picks the level, keel to crown. Both may be null, and null means the
  // bay's own default — which for a migrated build is the station the old
  // enum's node was AT, so a v6 save does not move (GATE ENERGYBASE).
  //
  // ONE PAIR OF NODES, MIRRORED. Everything the frame bills is symmetric and
  // this is no exception: a tank on the centreline is billed half to each side
  // so the aeroplane does not fly one wing low, which is the same rule
  // GATE GEN's mirror check has enforced since G1.
  // WEIGHED WHERE IT IS DRAWN (2026-09-11). `bodyRing` used to snap a vessel
  // to the NEAREST ring, so a tank slid anywhere inside its bay weighed the
  // same: on the user's pusher the rings stand at 0, 1.1, 1.7 m and `along`
  // from -0.4 to +0.4 moved the CG by exactly nothing, while the seats a
  // metre away were already split between their two rings by lever arm
  // (`billAt`). A vessel now takes the same rule: its station straddled, the
  // mass shared between the two ring pairs so the mass centre lands at the
  // drawn station. `lv` still picks top or bottom pair. A station ON a ring
  // (the migrated `nose -> along 0` of GEN_MIGRATORS[6]) lands entirely on
  // that ring, exactly as before — GATE ENERGYBASE holds the Cub's twelve
  // gallons where they were.
  // AHEAD OF THE FIREWALL there is no ring to share with: a nose-engine
  // build has its mount pair out there, a pusher has nothing but the
  // nosewheel. A nose-bay tank (the bay runs the cowl deck, forward of ring
  // 0) therefore gets a light node pair of its own at its station, held to
  // the firewall ring's four corners by weightless locating members — the
  // engine's own CGE idiom (2026-09-05) — so the tank weighs where it is
  // drawn instead of on the firewall.
  const noseNodes = (xWant, lvWant) => {
    const rg = F[0], yL = (lvWant >= 0.5) ? P[rg.TL][1] : P[rg.BL][1];
    const [nl, nr] = NM(xWant, yL, Math.abs(P[rg.BL][2]), 'VSN');
    const farN = (a, b) => Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1],
                                      P[a][2] - P[b][2]) > 0.05;
    for (const n2 of [nl, nr])
      for (const q of [rg.TL, rg.TR, rg.BL, rg.BR])
        if (farN(n2, q)) B(n2, q, 'fus', false, 'inner', true, { noMass: true });
    B(nl, nr, 'fus', false, 'inner', true, { noMass: true });
    return [[nl, 0.5], [nr, 0.5]];
  };
  const bodyRing = (xWant, lvWant) => {
    const pick = rg => (lvWant >= 0.5) ? [rg.TL, rg.TR] : [rg.BL, rg.BR];
    if (xWant < ST[0].x - 0.05) return noseNodes(xWant, lvWant);
    const [f, a] = bracket(xWant);   // (STRADDLE-FIX: the bracket, not the ties' straddle)
    if (f === a || !F[a] || !F[f]) { const [n0, n1] = pick(F[f] || F[0]); return [[n0, 0.5], [n1, 0.5]]; }
    const x0 = ST[f].x, x1 = ST[a].x;
    const wa = Math.max(0, Math.min(1, (xWant - x0) / Math.max(1e-6, x1 - x0)));
    const [f0, f1] = pick(F[f]), [a0, a1] = pick(F[a]);
    return [[f0, 0.5 * (1 - wa)], [f1, 0.5 * (1 - wa)], [a0, 0.5 * wa], [a1, 0.5 * wa]];
  };
  const wingPair = (frac, plane) => {
    const W2 = (planes[plane | 0] || planes[0]).wf;        // G185: per plane
    const arrL = W2.L.F, arrR = W2.R.F;
    const k = Math.max(0, Math.min(arrL.length - 1,
      Math.round(frac * (arrL.length - 1))));
    return [arrL[k], arrR[k]];
  };
  // ...and the REAR spar's pair at the same station (G457): a wing tank is
  // the spar bay's own section (G445.2), so its kilos sit between the spars
  // — billed on the front pair alone the 172's 152 kg of fuel read at 16 %
  // of MAC where a 172R's tanks centre at ~34 (station 48). The section
  // is thickest near the front spar, so the bay's volume centres forward
  // of its middle: 0.6 on the front pair, 0.4 on the rear (the 172 reads
  // 35 %); the burn drains all four in place.
  const wingPairRear = (frac, plane) => {
    const W2 = (planes[plane | 0] || planes[0]).wf;
    const arrL = W2.L.R, arrR = W2.R.R;
    if (!arrL || !arrR || !arrL.length) return null;
    const k = Math.max(0, Math.min(arrL.length - 1,
      Math.round(frac * (arrL.length - 1))));
    return [arrL[k], arrR[k]];
  };
  sec('vessel');
  let fuelTotalM = 0;
  const VES = (S.energy && S.energy.vessels) || [];
  for (const v of VES) {
    const BAY = GEN_BAYS[v.bay] || GEN_BAYS.nose;   // (not `B`: that is the member builder)
    const bay = genBayResolve(S, GEN_BAYS[v.bay] ? v.bay : 'nose', ST);
    const r = genVesselResolve(
      S.energy.kind === 'battery' ? 'battery' : 'fuel',
      v.capacity, S.energy.vessel || (S.energy.kind === 'battery' ? 'packCase' : 'alu'),
      S.energy.kind === 'battery' ? S.energy.cell : S.energy.fuel);
    // THE TANK IS THE AIRFRAME'S, ITS CONTENTS ARE THE LOADING (SPEC-FIXPOINT
    // G1550). genSpecAtFuel drains a vessel by its capacity, and the shell was
    // sized off that same number - so the dry corner flew without its tanks
    // (the metal Cessna's 4.3 kg of shells billed 0) and the reserve sheet with
    // smaller ones. A drained vessel carries its design capacity (`designCap`,
    // fuel.designL's twin); the shell and its price are that vessel's.
    const rD = (S.energy.kind !== 'battery' && v.designCap > v.capacity)
      ? genVesselResolve('fuel', v.designCap, S.energy.vessel || 'alu', S.energy.fuel) : r;
    if (rD !== r) { r.vesselKg = rD.vesselKg; r.emptyKg = rD.emptyKg; r.price = rD.price; }
    let pair;
    if (BAY.on === 'strut') {
      // G477: A POD ON EACH FRONT LIFT STRUT — the vessel's litres shared
      // by the pair, each pod's kilos on its strut's two end nodes by lever
      // (`along` 0 at the foot on the body, 1 at the wing); a wing with no
      // strut sends the pod to the strut station's spar pair instead
      const t = Math.max(0.05, Math.min(0.95, v.along != null ? v.along : 0.5));
      const L2 = wf.L, R2 = wf.R;
      const ok = !v.unmounted && L2 && R2 && L2.strutRoot != null && L2.strutF != null && R2.strutRoot != null && R2.strutF != null;
      // TANK-FIT (Part 3): no strut, no pod - billed nowhere, its fuel not aboard (it was sent to the spar pair at
      // 0.3 of the span: a phantom tank nobody drew). The resolved spec says so (unmounted) and the editor shows why.
      pair = ok ? [[L2.strutRoot, 0.5 * (1 - t)], [L2.strutF, 0.5 * t], [R2.strutRoot, 0.5 * (1 - t)], [R2.strutF, 0.5 * t]] : [];
      if (!ok) v.unmounted = true;
    } else if (BAY.on === 'wing') {
      // the old 'wing' station was the ROOT spar node and 'panel' the next one
      // out; a null `along` reproduces that rather than picking a midpoint.
      // (PETREL-LS: the second plane's panel is an outboard bay too - it sat at the root; a leading-edge bay, the
      // span's middle, on the front spar alone)
      const frac = v.along != null ? v.along
                 : (v.bay === 'wingPanel' || v.bay === 'wing2Panel' ? 0.34 : BAY.le ? 0.17 : 0);
      const [wl, wr] = wingPair(frac, BAY.plane || 0);
      const rr = BAY.le ? null : wingPairRear(frac, BAY.plane || 0);
      pair = rr ? [[wl, 0.3], [wr, 0.3], [rr[0], 0.2], [rr[1], 0.2]]
                : [[wl, 0.5], [wr, 0.5]];
    } else {
      const xW = v.along != null ? v.along : bay.xMid;
      const lvW = v.lv != null ? v.lv
                : 0.5 * ((BAY.lv || [0, 1])[0] + (BAY.lv || [0, 1])[1]);
      pair = bodyRing(xW, lvW);
    }
    // `pair` is a weighted node list [[node, share], ...] — two entries for a
    // wing tank, four for a body tank between rings, sharing to 1.
    if (r.emptyKg > 0 && pair.length) { for (const [n2, w2] of pair) if (w2 > 0) pt(n2, w2 * r.emptyKg);
                         spend(r.price); }
    v._pair = pair; v._res = r;
    if (pair.length) fuelTotalM += r.payloadKg;
  }
  sec('fuel');
  const fuelM = fuelTotalM;
  for (const v of VES) {
    const m = v._res ? v._res.payloadKg : 0;
    if (m <= 0) continue;
    // G121: WHICH KILOS ARE FUEL, recorded on the node itself — the burn
    // chantier drains these through the solver's setNodeMass door, and
    // genSubsteps sizes the integrator at DRY mass off the same records (a
    // beam is stiffest, per unit mass, when its tank is empty: sized at full
    // it is stable on departure and divergent at reserves). The burn drains
    // every fuel node by the same fraction, so a tank shared between two
    // rings drains in place.
    // A PACK RECORDS NOTHING HERE, and that is not an omission: `mFuel` is
    // what the burn model drains, and cells do not drain.
    for (const [n2, w2] of v._pair) {
      if (w2 <= 0) continue;
      pt(n2, w2 * m);
      nodes[n2].mFuel = (nodes[n2].mFuel || 0) + w2 * m;
    }
  }
  // ---- WATER TANKS (GEN_RULES.water; the user 15 Nov: tanks filled with water, a release, a shower) ----------------
  // The fuel tank's billing again, on its own list: the shell (GEN_VESSELS.waterPoly) is the airframe's ('waterTank'),
  // the water - capacity x fill - the loading's ('water', a payload section), each on the pair of nodes its bay and
  // station give (bodyRing / the spar pairs), and recorded per node (`mWater`) for the solver's dump valve as `mFuel`
  // is for the burn. THE OUTLET: a round hole in the tank's floor, straight down - a body tank's on the centreline at
  // its station, at the keel's level (bodyRing at lv 0); a wing tank's one a side under its spar pair. parts.water says
  // where (node weights, the drop below them) and how fast it empties (Torricelli on GEN_RULES.water's hole).
  const WVES = (S.water && Array.isArray(S.water.vessels)) ? S.water.vessels : [];
  let WATER = null;
  if (WVES.length && R.water) {
    const RW = R.water, outs = [], tanks = [];
    sec('waterTank');
    for (const v of WVES) {
      const BAY = GEN_BAYS[v.bay] || GEN_BAYS.cabin;
      const bay = genBayResolve(S, GEN_BAYS[v.bay] ? v.bay : 'cabin', ST);
      const r = genVesselResolve('water', v.capacity, 'waterPoly', 'water');
      let pair, outl;
      if (BAY.on === 'wing') {
        const frac = v.along != null ? v.along : (v.bay === 'wingPanel' || v.bay === 'wing2Panel' ? 0.34 : 0);
        const [wl, wr] = wingPair(frac, BAY.plane || 0);
        const rr = wingPairRear(frac, BAY.plane || 0);
        pair = rr ? [[wl, 0.3], [wr, 0.3], [rr[0], 0.2], [rr[1], 0.2]] : [[wl, 0.5], [wr, 0.5]];
        outl = rr ? [{ pts: [[wl, 0.6], [rr[0], 0.4]], dy: 0.06 }, { pts: [[wr, 0.6], [rr[1], 0.4]], dy: 0.06 }]
                  : [{ pts: [[wl, 1]], dy: 0.06 }, { pts: [[wr, 1]], dy: 0.06 }];
      } else {
        const xW = v.along != null ? v.along : bay.xMid;
        const lvW = v.lv != null ? v.lv : 0.5 * ((BAY.lv || [0, 1])[0] + (BAY.lv || [0, 1])[1]);
        pair = bodyRing(xW, lvW);
        // (the floor's pair at the station; a tank ahead of the nose ring has its own nodes - bodyRing made them - so its own pair)
        outl = [{ pts: xW < ST[0].x - 0.05 ? pair : bodyRing(xW, 0), dy: 0.03 }];
      }
      if (r.vesselKg > 0) { for (const [n2, w2] of pair) if (w2 > 0) pt(n2, w2 * r.vesselKg); spend(r.price); }
      v._pair = pair; v._res = r; v._out = outl;
    }
    sec('water');
    let kg0 = 0;
    for (const v of WVES) {
      const kgW = v._res.contentsKg * (v.fill == null ? 1 : v.fill);
      const share = 1 / v._out.length;
      for (const o of v._out) outs.push({ pts: o.pts, dy: o.dy, share, tank: tanks.length });
      tanks.push({ bay: v.bay, litres: v.capacity, fill: v.fill == null ? 1 : v.fill, kg: kgW });
      if (!(kgW > 0)) continue;
      kg0 += kgW;
      for (const [n2, w2] of v._pair) {
        if (w2 <= 0) continue;
        pt(n2, w2 * kgW);
        nodes[n2].mWater = (nodes[n2].mWater || 0) + w2 * kgW;
      }
    }
    // Torricelli: one hole a tank (a wing tank's two share its flow), its own size or the rule's, litres a second at
    // full head - the valve's rate is the tanks' sum (each tank's on its record)
    let rateLs = 0;
    WVES.forEach((v, k) => { const d = v.outletD > 0 ? v.outletD : RW.outletD, A = Math.PI * d * d / 4;
      tanks[k].rateLs = 1000 * RW.Cd * A * Math.sqrt(2 * 9.81 * RW.head); rateLs += tanks[k].rateLs; });
    WATER = { kg0, rateLs, kgL: GEN_WATER.water.kgL, outlets: outs, tanks };
    for (const v of WVES) { delete v._pair; delete v._res; delete v._out; }
  }
  // ---- THE FIT, ITEMISED (the panel arc, session 2) ------------------------
  // One lump on the firewall top pair used to stand for the whole fit. Now
  // genSystemsResolve's own rows are billed, each where the thing sits:
  //   panel     the instruments, on the firewall ring's top pair (the dash
  //             hangs off it) — where the lump was, so a build that changes
  //             nothing else keeps its CG within the fit's own few kilos
  //   elec      the battery low on the firewall (a Cub's box is on the
  //             firewall's cabin side, at the floor); the alternator, the
  //             starter and a vacuum pump on the engine's accessory case —
  //             the engine nodes when the engine is on the nose, the
  //             firewall's lower pair otherwise; the harness on the top pair
  //   avionics  the radios in the stack, on the top pair with the panel
  // Three sections, so the plaque can show each and a future row cannot
  // hide inside `outfit`. Dropped items (an electric instrument on a build
  // with no battery) bill nothing: they are not fitted.
  const SYS = genSystemsResolve(S);
  let battAt = null;                                // WS-252: the hand-placed battery's billed centre (parts.battAt)
  const halfOn = (a, b, kg) => { if (kg > 0) { pt(a, 0.5 * kg); pt(b, 0.5 * kg); } };
  const engPair = (EL >= 0 && ER >= 0) ? [EL, ER] : [F[0].BL, F[0].BR];
  sec('panel');
  spend(SYS.bill.panel.price);
  halfOn(F[0].TL, F[0].TR, SYS.bill.panel.kg);
  sec('elec');
  for (const r of SYS.rows) {
    if (r.group !== 'elec') continue;
    spend(r.price);
    if (r.key.startsWith('battery:')) {
      // WS-252: a battery placed by hand is billed on its ring's four nodes - floor / deck by y, L / R by x (genBattPlace);
      // absent, the firewall ring's lower pair, the line it always was
      const BP = genBattPlace(S), Fb = BP && F[BP.i];
      if (Fb) {
        const q = [[Fb.BL, BP.wB * BP.wL], [Fb.BR, BP.wB * BP.wR], [Fb.TL, BP.wT * BP.wL], [Fb.TR, BP.wT * BP.wR]];
        for (const [n, w] of q) pt(n, w * r.kg);
        battAt = { ring: BP.i, role: BP.role, kg: r.kg, at: [0, 1, 2].map(k => q.reduce((a, [n, w]) => a + w * P[n][k], 0)) };
      } else halfOn(F[0].BL, F[0].BR, r.kg);
    }
    else if (r.key === 'harness') halfOn(F[0].TL, F[0].TR, r.kg);
    else halfOn(engPair[0], engPair[1], r.kg);
  }
  sec('avionics');
  spend(SYS.bill.avionics.price);
  // COMMS-SECTION ready 2: the ELT is billed with the radios but bolted in the tailcone, under its whip (a frame
  // short of the tailpost); with none fitted this is the line it always was
  const eltKg = (SYS.rows.find(r => r.key === 'elt:fitted') || {}).kg || 0;
  halfOn(F[0].TL, F[0].TR, eltKg ? SYS.bill.avionics.kg - eltKg : SYS.bill.avionics.kg);
  if (eltKg) { const Ft = F[Math.max(1, F.length - 2)]; halfOn(Ft.TL, Ft.TR, eltKg); }
  // ---- THE OUTFIT (G159) ------------------------------------------------
  // Everything a real aeroplane carries between its structure and its payload.
  // Each item hangs off a CHOICE or a MEASUREMENT of this aeroplane, never a
  // constant: see GEN_OUTFIT / GEN_SEATS for what each one is and why it is
  // the size it is. Billed to its own section so the plaque can show it and so
  // a future item added here cannot hide inside `fuselage`.
  sec('outfit');
  {
    const O = GEN_OUTFIT, cb = S.cab;
    const seat = GEN_SEATS[(S.outfit && S.outfit.seats)] || GEN_SEATS.sling;
    // HOW MANY SEATS THE AEROPLANE HAS, not how many are filled today. A
    // four-seater carries four seats whether or not anyone is in them, and
    // billing them per OCCUPANT made a passenger appear to weigh 86 kg — the
    // person plus the seat they arrived with. GATE BUILD caught it, which is
    // exactly what that check is for: an occupant weighs 80 kg and nothing
    // else may ride in on the same number.
    // A4 (CESSNA-FINAL, 8 Nov): ...AND EVERY SEAT THE CAGE DRAWS, once the cabin's seats are the SEAT LIBRARY's.
    // `seating` names the FAMILY (the join: "it still sizes a cabin the join did not measure"); the drawn count is
    // `cabin.seatsX`'s, one station per seat. Counted off the family, a four-seat 172 ('side2' by its bay count) billed
    // its two front seats and the rear pair weighed nothing. A cabin whose drawn seats carry their own masses
    // (`cabin.seatsKg`: the join writes it only when a drawn seat weighs other than the outfit's row - SEATS,
    // 2026-11-02) bills every one of them, seat for seat. A cabin on the old row (no seatsKg: every save drawn on the
    // tube & sling) keeps the family's count, to the bit - the validated Cub and Jodel among them (the Jodel's
    // drawn second sling is not billed: named in CESSNA-FINAL-PLAN, not changed here)
    const seats = (Array.isArray(cb.seatsKg) && seatsX && seatsX.length === cb.seatsKg.length) ? seatsX.length : Math.max(1, seatRows.length);
    const EN = (S.engines && S.engines[0]) || {};
    const PPn = S.pplant || POWERPLANTS[EN.type] || POWERPLANTS.a65_sensenich74;
    const kW = ((PPn.engine && PPn.engine.powerW) || 0) / 1000;
    const electric = (PPn.engine && PPn.engine.aspiration) === 'electric';
    // SEATS: one per position, at the weight of the kind you chose.
    // Spread over the seat frames so they sit where the people sit — the
    // cabin rings, which is where `pt` already puts the occupants.
    // ...each at the kind DRAWN there (SEATS, 2026-11-02): cabin.seatsKg is the join's seat-by-seat mass when the
    // seats differ from the outfit's row; absent, every seat is the row's, as before
    const seatsKg = Array.isArray(cb.seatsKg) ? cb.seatsKg : null;
    const seatKgAt = i => (seatsKg && typeof seatsKg[i] === 'number') ? seatsKg[i] : seat.kg;
    let seatM = 0;
    for (let i = 0; i < seats; i++) seatM += seatKgAt(i);
    // THE PANEL BOARD, from its own geometry. `cab.panel` carries the depth
    // and how far the coaming wraps; the board spans the cabin.
    let panelM = 0;
    // (the instrument pod, GEN_INSTR_POD: no board - the pod on its stalk, billed where the board was)
    if (S.systems && S.systems.mount === 'pod') panelM = GEN_INSTR_POD.podKg;
    else if (S.cage && +S.cage.dashHood && +S.cage.intDash && O.hoodKgM2) {
      // THE INSTRUMENT HOOD (GEN_OUTFIT.hoodKgM2, the cage's dashHood row): the drawn dash's depth, crowned, and its face
      // (16 Nov 2026, the LS4's pod 0.42 m further aft - the user: "The dash in the real plane really protrudes ... 40,
      //  even 50 centimeters": the moulding's top runs from the glass base to the face, the SETBACK too, and its face
      //  rises by the CROWN - both drawn rows, cage units x planeScale like the depth; the depth was read as metres)
      const psH = +S.cage.planeScale || 1;
      const depH = (S.cage.dashDepth != null ? +S.cage.dashDepth : 0.42) * psH, backH = (+S.cage.dashBack || 0) * psH,
            crnH = (+S.cage.dashCrown || 0) * psH;
      panelM = 2 * cb.halfW * (1.25 * (depH + crnH) + 0.22 + backH) * O.hoodKgM2;
    }
    else if (cb.panel && cb.panel.on) {
      const pw = 2 * cb.halfW * (0.6 + 0.8 * (cb.panel.wrap || 0));
      panelM = pw * (cb.panel.depth || 0.25) * O.panelKgM2;
    }
    // THE COWL, from the surface it actually has: the cowl's own half-width
    // and depth round the engine, over the nose length. Its skin follows the
    // aeroplane's material, because a fabric-over-frame cowl on a tube
    // aeroplane is not an alloy pressing.
    let cowlM = 0;
    // ...and only when there IS one (PERF STUDY chantier 1): the open-frame
    // MW5-alike billed a cowl it does not wear — `cowl.on` false is the
    // access table's own reading of a cowl-less aeroplane
    if (S.cowl && S.cowl.halfW > 0 && S.cowl.on !== false) {
      const cw = S.cowl.halfW, ch = (S.cowl.top || 0) + (S.cowl.bot || 0);
      // ellipse perimeter, Ramanujan's first approximation
      const a2 = cw, b2 = 0.5 * ch;
      const per = Math.PI * (3 * (a2 + b2) - Math.sqrt((3 * a2 + b2) * (a2 + 3 * b2)));
      cowlM = per * Math.max(0.1, cb.noseGap) *
              (O.cowlKgM2[S.material] || O.cowlKgM2.alloy);
      // CABIN-CRAFT (2026-11-02): A FIREWALL NARROWER AT THE TOP (or the bottom) IS LESS SKIN - the drawn section's
      // girth over the round one's (genSectW, the drag build-up's own walk), averaged firewall -> nose where it fades
      // to 1. Absent rows: no factor, the bit it was.
      const cwW = genCowlWidths(S);
      if (cwW) {
        const girth = w => { let L = 0, pv = null;
          for (let i = 0; i <= 48; i++) { const q = w ? genSectW(2 * Math.PI * i / 48, a2, b2, b2, 2, 2, w.top, w.bot)
                                                      : genSect(2 * Math.PI * i / 48, a2, b2, b2, 2, 2);
            if (pv) L += Math.hypot(q[0] - pv[0], q[1] - pv[1]); pv = q; }
          return L; };
        const g1 = girth(null);
        if (g1 > 0) cowlM *= 0.5 * (1 + girth(cwW) / g1);
      }
    }
    // THE EXHAUST, from the power it carries. Electric has none.
    const exhM = electric ? 0 : O.exhaustKgKW * kW;
    // THE FUEL PLUMBING, from the litres. A pack's cabling is the energy
    // module's, not this row's, so an electric aeroplane pays nothing here.
    // (SPEC-FIXPOINT: off the DESIGN litres when the spec is a fuel state -
    // the plumbing is the airframe's, a dry corner keeps its lines)
    const plumbL = (S.fuel && S.fuel.designL > 0) ? S.fuel.designL : S.fuelL;
    const plumbM = (electric || plumbL <= 0) ? 0
                 : O.fuelKgFixed + O.fuelKgL * plumbL;
    // THE CONTROLS, from the reach: out to the tips and back to the tail.
    // Dual controls are a second stick and a second set of pedals.
    const reach = S.geom.semi + S.fuse.tailArm;
    // (WEIGHT STUDY L3: light runs - push-pull carbon rods and Dyneema on the keel tubes - when the outfit says so)
    const ctlM = (cb.ctlRuns === 'light' && O.ctlKgMLight > 0 ? O.ctlKgMLight : O.ctlKgM) * reach + (seats > 1 ? O.ctlDualKg : 0);
    // THE GLAZING: the windscreen and the side windows, over the cabin.
    // ...an OPEN FRAME (PERF STUDY chantier 1) has a windscreen and no side
    // windows — there is no side to put them in
    // T2.2: the MEASURED glazed area when the join gave one (every pane the
    // skin carries, drawn windows included), the cabin-box estimate
    // otherwise; the material's own areal density either way
    const glassKg = (O.glassKgM2By && O.glassKgM2By[cb.glazingMat]) || O.glassKgM2;
    // G3516: ...but an open cockpit's SCREENS are glass (the user: "try to account for the glass weight"): their
    // measured area, while a section really is open and the glazing is on (a stale figure on a closed or unglazed
    // build bills nothing)
    const cgS = S.cage || {};
    const openS = ['cpOpen', 'paxOpen1', 'paxOpen2', 'paxOpen3', 'paxOpen4'].some(k => Math.round(+cgS[k] || 0) > 0)
      && !(cgS.glazeOn != null && !+cgS.glazeOn);
    const glassM = cb.glazing === 'none' ? (openS && cb.screenM2 > 0 ? glassKg * cb.screenM2 : 0)   // an open cockpit (2026-09-04)
      : glassKg * (cb.glazedM2 > 0 ? cb.glazedM2
                   : (2 * cb.halfW * cb.h * 0.55 +
                      (fusCovered ? 2 * cb.len * cb.h * 0.30 : 0)));
    // THE BUBBLE'S FRAME AND HINGE (GEN_OUTFIT.canopyFrameKgM / canopyHingeKg): its edge off the glazed area as a
    // half-cylinder over the cabin's width; billed with the glass (where the glass is); nothing on any other canopy
    const bubble = cb.canopy && cb.canopy.style === 'bubble' && cb.glazing !== 'none' && O.canopyFrameKgM > 0 && glassKg > 0 && cb.halfW > 0;
    const canopyFrameM = bubble ? (() => { const A = glassM / glassKg, Lc = A / (Math.PI * cb.halfW);
      return O.canopyFrameKgM * 2 * (Lc + 2 * cb.halfW) + O.canopyHingeKg; })() : 0;
    // THE FURNISHING (PERF STUDY chantier 1): the lining, by the fit's tier
    // as a fraction of Raymer's GA law on the DESIGN GROSS (GEN_OUTFIT.furnK)
    // — pass 2 only, on the gross pass 1 solved (genDesignGross carries the
    // same term in its fixed point); pass 1 bills nothing here
    // (G2806: the fraction is genFurnK's - the chosen trim, else the tier's exactly as before)
    const furnM = (GG && GG.W0 > 0)
      ? genFurnK(S) * Math.max(0, O.furnKgPerKg * GG.W0 - O.furnKgOffset) : 0;
    // WHERE IT ALL SITS. Each item goes on the frame it belongs to, so the
    // centre of gravity is the real one: seats and controls and glazing on
    // the cabin rings, the panel and the plumbing at the panel frame, the
    // cowl and the exhaust on the firewall.
    const half = (i, j, m) => { nodes[i].m += 0.5 * m; nodes[j].m += 0.5 * m;
                                bill(m, 0); };
    // THE SEATS GO WHERE THE SEATS ARE. With measured stations each chair is
    // billed at its own; without, the front ring as before.
    // THE FURNISHING IS ITS OWN ROW (G2806, AVIONICS-GPS phase 2; the user, 11 Oct): the chairs and the lining bill
    // to a section of their own, `furnish`, so the plaque and the price show them apart from the cowl and the
    // glass. The section marker moves; the masses go on the same nodes IN THE SAME ORDER as before, so the
    // airframe the solver flies is the same to the last bit (tools/avionics_parity.js).
    sec('furnish');
    if (seatsX && seatsX.length)
      for (let i = 0; i < seats; i++) billAt(seatAt(i) != null ? seatAt(i) : ST[1].x, seatKgAt(i), true);
    else half(F[1].BL, F[1].BR, seatM);
    sec('outfit');
    half(F[1].TL, F[1].TR, panelM + plumbM);
    // the cowl and the exhaust go where the ENGINE is (2026-09-04). On a
    // nose mount they were billed on ring 0 — the WINDSCREEN BASE, the
    // join's datum (G445): the 172's 19 kg of cowl and stacks sat 0.7 m
    // behind the cowl itself. G457: the cowl runs from ring 0 to the
    // spinner, so half of it rides the engine pair (its centroid at
    // mid-nose); the exhaust hangs under the engine.
    const engOn = (EL >= 0 && ER >= 0);
    if (noseEng && engOn) {
      half(F[0].TL, F[0].TR, 0.5 * cowlM); half(EL, ER, 0.5 * cowlM);
      half(EL, ER, exhM);
      // G2790: a layout's every other engine wears its own cowl (nacelle)
      // and its own exhaust, on its own mount nodes
      for (const [a, b] of engCowl) half(a, b, cowlM + exhM);
    } else if (engCowl.length) {
      for (const [a, b] of engCowl) half(a, b, cowlM + exhM);
    } else {
      half(noseEng ? F[0].TL : EL, noseEng ? F[0].TR : ER, cowlM);
      half(noseEng ? F[0].BL : EL, noseEng ? F[0].BR : ER, exhM);
    }
    half(F[1].TL, F[1].TR, glassM);
    if (canopyFrameM > 0) half(F[1].TL, F[1].TR, canopyFrameM);   // (the bubble's frame and hinge, with its glass)
    half(F[1].BL, F[1].BR, 0.5 * ctlM);
    half(F[iCabR].BL, F[iCabR].BR, 0.5 * ctlM);         // G3504: the cabin's rear ring
    { const nCowl = (noseEng && engOn) ? 1 + engCowl.length : engCowl.length ? engCowl.length : 1;
      outfitKg = { panel: panelM, plumbing: plumbM, cowl: nCowl * cowlM, exhaust: nCowl * exhM, glazing: glassM, controls: ctlM,
                   ...(canopyFrameM > 0 ? { canopyFrame: canopyFrameM } : {}) }; }
    // the furnishing on the cabin floor, both rings (G3570: the floor is in it - at the raised floor's height)
    sec('furnish');
    if (floorUp > 0) for (const rg of [F[1], F[iCabR]]) { onRing(rg, 'L', 0.25 * furnM); onRing(rg, 'R', 0.25 * furnM); }
    else {
    half(F[1].BL, F[1].BR, 0.5 * furnM);
    half(F[iCabR].BL, F[iCabR].BR, 0.5 * furnM);
    }
    // the price: the outfit's one rounded sum as before, the furnishing's share (the chairs and 60 cr a kilo of
    // lining) carved out of it, so the total is the credit it was
    // PRICE-CAL: the furnishing (lining, carpet, panels, trim) at 200 cr a kilo, was 60 - the materials of a builder's
    // interior (a C172's DIY interior kit is $3-8k for ~24 kg; a shop's job is $14-20k, labour the ledger does not bill)
    const outfitCr = Math.round(seat.price * seats + 40 * (panelM + cowlM + glassM) +
                                28 * (exhM + plumbM + ctlM) + 200 * furnM);
    const furnCr = Math.round(seat.price * seats + 200 * furnM);
    spend(furnCr);
    sec('outfit');
    spend(outfitCr - furnCr);
    // PRICE-CAL: the lights (nav / strobe and a landing light) on any aeroplane with a bus - in the outfit, beside the
    // panel's bill (GATE PANEL holds panel + elec + avionics to the resolver's); their draw is GEN_LIGHT_AMPS'
    if (SYS.hasBus) spend(GEN_PRICES.lights);
  }
  sec('paint');
  let clothAll = 0;             // WEAR-PRICE: the cloth's area, read out (parts.cover) for the refresh tasks' prices
  {
    // PAINT HAS MASS (G159). It was `spend()` -- money and nothing else -- and
    // the empty weight was light by it on every aeroplane the garage has ever
    // built. The covering is NOT double counted: GEN_MATERIALS.cover already
    // carries the fabric and its dope, and this is the colour on top. It rides
    // on the covered nodes in proportion, so it lands where the paint is and
    // moves no centre of gravity.
    const FIN = GEN_FINISH[S.paint.job] || GEN_FINISH.full;
    // PRICE-CAL: the colour coats per square metre painted (was a flat 1 800, a Cub's and a DC-3's alike), and the
    // fabric covering system's materials per square metre of CLOTH (the dope, the tapes, the rib lacing: the row's
    // kilos bill the cloth's weight, not its price) - both off the panels the frame actually built
    spend((FIN.perM2 || 0) * coverA);
    let clothA = 0;
    for (const c of coverPan) if (c.cloth) clothA += c.A;
    spend(GEN_PRICES.coverM2 * clothA);
    clothAll = clothA;
    // ...in proportion to the AREA each node covers (G457): per node it
    // rode on the tail cone and the empennage, whose many small panels put
    // the 172's 7 kg of paint at 3.6 m — 2.3 m behind the wing that carries
    // half the wetted surface
    // (the self-coloured white, WEIGHT STUDY: its colour coats are the scheme's share only, GEN_FINISH.self)
    const pm = coverA * ((FIN.kgM2 || 0) + (FIN.liveryKgM2 > 0 ? FIN.liveryKgM2 * Math.max(0, Math.min(1, +S.paint.sweep || 0)) : 0));
    if (pm > 0 && coverIds.length && coverA > 0) {
      for (const i of coverIds) nodes[i].m += pm * (coverAt[i] || 0) / coverA;
      bill(pm, 0);
    }
  }
  sec('cargo');
  // Freight goes in the cargo bay if there is one, otherwise on the baggage
  // frame with everything else — which is the point of building the bay: it
  // puts the load where you chose rather than wherever it fits.
  const load = S.baggage + S.cargoKg;
  if (fu.cargoLen > 1e-6) {
    // the bay spans frames 2 (cabin rear) and 3 (its own aft bulkhead); spread
    // the freight across both so it sits IN the bay rather than on one end
    for (const rg of [F[iCabR], F[iCabR + 1]]) { pt(rg.BL, 0.25 * load); pt(rg.BR, 0.25 * load); }
  } else {
    // ...IN THE BOX, behind the last seat (G457): the "baggage frame" was
    // ring 3 — on a build whose box ends at ring 2 that is the first TAIL
    // bay, a metre behind the aft bulkhead (the 172's 40 kg at 2.82 m
    // where a 172R's compartment centres at ~1.85, station 95). The
    // compartment runs from the last seat to the box's rear ring; its
    // middle is where the load goes, split between the rings by lever.
    const lastSeat = seatsX && seatsX.length ? Math.max(...seatsX.filter(v => typeof v === 'number')) : null;
    const boxX = ST.reduce((m, s) => (s.x <= boxRear + 1e-6 ? Math.max(m, s.x) : m), 0);
    if (lastSeat != null && isFinite(lastSeat) && lastSeat < boxX) billAt(0.5 * (lastSeat + boxX), load, true);
    else { const bi = ST.findIndex(s => Math.abs(s.x - boxX) < 1e-6);
           const bag = F[bi >= 0 ? bi : Math.min(iCabR + 1, F.length - 1)];
           onRing(bag, 'L', 0.5 * load); onRing(bag, 'R', 0.5 * load); }
  }

  // THE BELLY POD (G2410, BELLY-POD; src/core/60d_gen_pod.js). Off by default and absent by default: with no pod no
  // section opens, so the ledger, the nodes and every number after them are the bytes they were (GATE POD). On: the
  // shell (empty weight) and its price on the two rings that straddle the shell's centroid, the fittings on their
  // lower longerons (billAt: the pod's mounts, 66_gen_cert's mount rows); the freight in it is payload, on the rings
  // that straddle the hold's centroid.
  // G2678 (BELLY-POD-2): THE POD IS FLOWN AS A BODY OF ITS OWN - four nodes at its floor's lowest points (the flat
  // floor's fore and aft ends, half the pod's half-width out each side: the points genPodClearance finds lowest in
  // every attitude - nose down the fore pair, tail down / three-point / rotated the aft pair, level all four), hung
  // on the two straddling rings' lower longerons (the fittings) by 16 hangers and braced across by 6. They carry the
  // pod's mass (the shell, then the freight) by lever between the fore and aft pair, so the ledger's moment is the
  // shell's own centroid as before. They are ORDINARY nodes (r = 0, no wheel): a belly touch is the solver's scrape
  // branch (mu 0.8), on the pod. The members are noMass (the shell's mass is billed as its points) and stiff (the
  // floats' x8 bracing for the shell's six braces: a moulded pod is a rigid body; G3463: the hangers at the gear
  // class's own stiffness, GEN_POD.mountK - at x8 the pod braced the belly and the fuselage's flexing loaded its
  // fittings). Without a pod none of this runs.
  const podR = genPodResolve(S, ST);
  let podN = null, podM = null;
  if (podR) {
    sec('pod');
    const ff = genPodNodesAt(podR, ST);
    const [mf, ma] = podR.mounts;
    const ringA = F[ma] && ma !== mf ? ma : Math.min(F.length - 1, mf + 1), ringF = ringA === mf ? Math.max(0, mf - 1) : mf;
    podN = ff.map(q => N(q[0], q[1], q[2], 'POD'));
    const fit = [F[ringF].BL, F[ringF].BR, F[ringA].BL, F[ringA].BR];
    // G3463: the hangers as the fittings' steel, the braces as the glass shell (GEN_POD.mount* / shell*: sections and
    // materials the damage layer reads, nothing else)
    const GP = GEN_POD, CR = typeof GEN_CRASH !== 'undefined' ? GEN_CRASH : null;
    const bA = 2 * GP.shellSkin * (2 * podR.depth + 4 * podR.hw) / 6;
    const b0 = beams.length, KM = { noMass: true, kMul: GP.mountK, cMul: 0.1, A: 0 }, KB = { noMass: true, kMul: 8, cMul: 0.1, A: bA };
    for (const i of podN) for (const j of fit) B(i, j, 'gear', false, 'inner', undefined, KM);
    const [pfl, pfr, pal, par] = podN;
    for (const [i, j] of [[pfl, pfr], [pal, par], [pfl, pal], [pfr, par], [pfl, par], [pfr, pal]]) B(i, j, 'gear', false, 'inner', undefined, KB);
    for (let k = b0; k < beams.length; k++) beams[k].mat = k - b0 < 16 ? GP.mountMat : GP.shellMat;
    podM = { nodes: podN.slice(), fittings: fit, rings: [ringF, ringA], hangers: [], braces: [], bearKg: gross || 400 };   // (G3463: the mass the fittings bear)
    for (let k = b0; k < beams.length; k++) (k - b0 < 16 ? podM.hangers : podM.braces).push(k);
    // WS-225: the hangers' section (60d_gen_pod GEN_POD's derivation): the larger of the full pod's 9 g forward and the
    // gear-up landing at 23.473's limit sink on the hangers' own spring, at the ultimate (their springs are the class's:
    // the section changes no force, so it is set after the members are made)
    if (CR) {
      const m = gross || 400, cy = h => { const b = beams[h], pa = P[b.a], pb = P[b.b];
        return Math.abs(pb[1] - pa[1]) / Math.max(1e-9, Math.hypot(pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2])); };
      let Kv = 0; for (const h of podM.hangers) Kv += beams[h].k * cy(h) * cy(h);
      const Fv = m * 9.81 * (1 - GP.bearLift) + GP.bearSink * Math.sqrt(Kv * m);
      let Nmax = 0; for (const h of podM.hangers) Nmax = Math.max(Nmax, Fv * beams[h].k * cy(h) / Math.max(1e-9, Kv));
      const hA = Math.max(GP.mountG * 9.81 * (podR.shellKg + podR.maxKg) * GP.mountShare / (1.15 * CR[GP.mountMat].tu),
                          GP.bearUlt * Nmax / CR[GP.mountMat].cy);
      for (const h of podM.hangers) beams[h].A = hA;
      podM.bear = { V: GP.bearSink, Kv, Fv, Nmax, A: hA };   // (the derivation's numbers, for the gate and the bench)
    }
    const onPod = (x, m) => {
      const w = genClamp((x - podR.xa) / Math.max(1e-6, podR.xb - podR.xa), 0, 1);
      pt(pfl, 0.5 * m * (1 - w)); pt(pfr, 0.5 * m * (1 - w)); pt(pal, 0.5 * m * w); pt(par, 0.5 * m * w);
    };
    onPod(podR.xShell, podR.shellKg);
    spend(podR.price);
    if (podR.loadKg > 0) { sec('podLoad'); onPod(podR.xLoad, podR.loadKg); }
  }

  const refs = {
    noseFrame: [F[0].BL, F[0].BR, F[0].TL, F[0].TR],
    tailMid: [TPB, TPT],
    upLo: [F[0].BL, F[0].BR], upHi: [F[0].TL, F[0].TR],
    // WS-068 (the user 29 Nov, the Chinook's in-flight shake): A ROD BOOM'S ATTITUDE IS READ OFF THE BOX. The tail post
    // hangs at the end of a thin tube: its sideways wag (the Chinook's 2.9 Hz) went into every attitude the pilot, the
    // AP and the page read off noseFrame -> tailMid, and the AP chased it (the sensed yaw rate 16 deg/s against the
    // cabin's 4). `attAft`, the box's last ring (at boxRear), turns the body frame instead (30_solver genAttFrame: the
    // frame's rest direction kept, so every reading at rest is tailMid's). The key only on a rod boom
    // WS-134 (L40S's GATE TOW, the Archaeopteryx's circuit: the weak link at 22 m where it broke at 95): NOT ON A HUNG POD
    // (fuse.hang - the Archaeopteryx, the Lazair). There the airframe is the wing and its rod; the "box" is the pod swung
    // under the mast, and the tow line on its CG release turned it: the hands read the pod's pitch, held full nose-down
    // on the elevator and the glider went to 75 deg. A hung pod keeps noseFrame -> tailMid, every bit as before WS-068
    ...(S.fuse && S.fuse.boom === 'rod' && !S.fuse.hang ? (() => { const iB = ST.findIndex(q => Math.abs(q.x - boxRear) < 1e-6);
      return iB > 0 ? { attAft: [F[iB].BL, F[iB].BR, F[iB].TL, F[iB].TR] } : {}; })() : {}),
    fusDrag: [F[iCabR].BL, F[iCabR].BR, F[iCabR].TL, F[iCabR].TR],
    fusDragAft: [F[F.length-2].BL, F[F.length-2].BR, F[F.length-2].TL, F[F.length-2].TR],
    ...(strutDragRefs.length ? { strutDrag: strutDragRefs } : {}),   // STRUT-OPTIONS (the key only then)
    engine: engNodes, engineOf: engIdx, mains: GAL === GAR ? [GAL] : [GAL, GAR], tw: TW, fin: FIN, fin2: FIN2,   // (MONOWHEEL: one main)
    ...(TW2 >= 0 ? { tw2: TW2 } : {}),               // G3800: a twin boom's second tail contact (the key only then)
    ...(SKIDS.length ? { skids: SKIDS } : {}),       // TIP-SKID: the wingtip skids' shoes (the key only then)
    ...(XW.length ? { xw: XW, ...(VTIP.castor ? { xwFree: 1 } : {}) } : {}),   // LAZAIR: the V tips' extra wheels (the key only then)
    ...(TOWH >= 0 ? { towHook: [TOWH] } : {}),       // THE TOW HOOK: the release's node, for the tow line (the key only then)
    ...(mastRef ? { mast: mastRef } : {}),          // THE HANGING NACELLE: the mast (3d; the key only then)
    ...(keelRef ? { keel: keelRef } : {}),          // ...and its keel beam (3e)
    // SKIS (15 Nov, SNOW-MUD's ask): one record a ski, in the solver's order (out.skiSink[k] / skiLoad[k]: the mains, then the
    // tail / nose ski) - its node (the pedestal on the axle: the contact acts there), its width and length over the skins,
    // the toe `fwd` metres ahead of the node and the heel `aft` behind (along the body), main or not, its mounting; `posed`:
    // the physics already sinks the node into its rut (a visual drop must not sink a ski twice). The key only with skis
    ...(SKR ? { skis: [GAL, GAR, ...(SKR.third ? [TW] : [])].map((nd, k) => { const r = k < 2 ? SKR.mains : SKR.third;
      return { nodes: [nd], w: r.Wmax || r.W, L: r.Lmax || r.L, fwd: r.at * (r.Lmax || r.L), aft: (1 - r.at) * (r.Lmax || r.L),
               main: k < 2, kind: k < 2 ? SKR.kind : r.kind, posed: true }; }) } : {}),
    // THE DRAWING'S DATUM IS THE WING CARRY-THROUGH (G179.3, the user: "we
    // have to treat the whole wing consistently, and get rid of that
    // different treatment for the central part"). The centre section is
    // drawn rigid with the fuselage mesh; the panels outboard follow their
    // spar stations; the two meet at the root — so the root must be where
    // the pose is pinned, or the wing tears there by whatever the root
    // moves against the firewall (8-29 mm on the twin's roll). With the
    // four root spar nodes as the origin, that step is zero by definition,
    // and what the drawing does not show is the fuselage's own flex.
    origin: [wf.L.F[0], wf.R.F[0], wf.L.R[0], wf.R.R[0]],
  };
  secClose();                                       // the last section's mx (G457)
  const parts = {
    ST, F, TPB, TPT, EL, ER, HTL, HTR, FIN, FIN2, HTBL, HTBR, BOOMS, GAL, GAR, TW, TW2,
    TAIL,                       // P4: the stab's and fin's spar nodes and planform
    wf, zs, zRoot, zCrank, xF, xR, xFat, xRat, sparFront, sparRear, sparSpacing,
    chordAt, yF, incAt, cabRear, gx, tr, twX, twY,
    ribZ,
    planes,                     // G185: one record per plane; the flat fields above are planes[0]'s                       // G66: where the ribs the mass model billed are

    bracing: useStrut ? (w.crankAt > 0 ? 'strut + boxed outer' : 'strut')
                      : 'cantilever box', strutOffset, trike,
    ledger, outfitKg,
    // WS-252: the hand-placed battery as billed ({ring, role, kg, at: [x, y, z] the nodes' weighted centre}); the key
    // only with spec.systems.battPlace
    ...(battAt ? { battAt } : {}),
    // the gear row split as billed: each node's kilos to the nearer of the mains and the third wheel, a float's or a
    // hull's nodes to the floats; [kg, centroid x] each (a record: no mass moves)
    gearKg: (() => { if (!gearDm) return null;
      const mm = [GAL, GAR].filter(i => typeof i === 'number' && i >= 0), xm = mm.length ? mm.reduce((a, i) => a + P[i][0], 0) / mm.length : null;
      const xt = typeof TW === 'number' && TW >= 0 ? P[TW][0] : null, acc = { main: [0, 0], third: [0, 0], floats: [0, 0] };
      for (const [i, dm] of gearDm) { const x = P[i][0], k = /^(FL|HULL|PON)/.test(nodes[i].tag || '') ? 'floats'
        : (xt == null || xm == null || Math.abs(x - xm) <= Math.abs(x - xt)) ? 'main' : 'third'; acc[k][0] += dm; acc[k][1] += dm * x; }
      for (const k in acc) acc[k] = [acc[k][0], acc[k][0] ? acc[k][1] / acc[k][0] : 0];
      return acc; })(),
    gearAnchors: [iFwd, iAft], kScale: KS, kGear: KG,
    floats: FLOATS,             // H1: the float records, or null
    ...(AMPH || AMPH_FLOATS ? { amph: true } : {}),   // HULL-B55: an amphibian - the wheels are its contacts on land, the hull on the water (AMPH-FLOATS: the floats on the water)
    // PERF STUDY chantier 1: what the pass measured for the gauge (pass 1)
    // and the gauge it was billed at (pass 2)
    gauged, gaugeRef, gauge: GG,
    degenerate,                 // B10: [a, b, cls] of every member B() refused at zero length
  };
  // WEAR-PRICE: THE COVERED AREAS (m2) the paint section billed - painted and of cloth - so the refresh tasks price a
  // repaint (the paint alone) and a recover (the cloth and its paint) off the airframe actually built (76_ econRestoreCost)
  parts.cover = { paintA: coverA, clothA: clothAll };
  if (podR) parts.pod = podR;   // G2410: the resolved belly pod (absent with none: the parts keep their bytes)
  if (SKR) parts.ski = SKR;     // SKIS: the resolved ski gear - the solver's contacts and the drag read it (absent: no key)
  if (WATER) parts.water = WATER;   // WATER TANKS: the water aboard, the outlets, the dump rate (absent with none: the bytes kept)
  // WILGA-GEAR: THE STRUTS, each designed for this aeroplane (62c gearOleoDesign: the charge for the static deflection
  // at the design gross, the second stage, the orifice for the limit sink) - on the final masses: the wheel's static
  // load is the gross's share the mains carry at the built CG (the third wheel's lever arm), split per side. The
  // solver reads parts.lever (its oleo pass) and so does the flown drawing (absent on every other build: no key)
  if (LEVREC) {
    let Mx = 0, Mt = 0;
    for (const nd of nodes) { Mx += nd.m * nd.p[0]; Mt += nd.m; }
    const xc = Mx / Math.max(1e-9, Mt), xm = 0.5 * (P[GAL][0] + P[GAR][0]), xt = TW >= 0 ? P[TW][0] : xm;
    const share = Math.abs(xt - xm) > 0.2 ? Math.max(0.5, Math.min(1, (xt - xc) / (xt - xm))) : 1;
    const Wg = Math.max(Mt, gross || 0) * 9.81, W = 0.5 * share * Wg;
    // the FAR 23.473(d) limit sink of this aeroplane (4.4 (W/S)^0.25 ft/s, 7-10 ft/s) - the orifice's design point
    const WS = (Wg / 4.4482) / (Math.max(1, (S.geom && S.geom.Sw) || 15) * 10.7639);
    const sink = 0.3048 * Math.max(7, Math.min(10, 4.4 * CORE_MATH.pow(Math.max(1e-6, WS), 0.25)));
    const D = Object.assign({}, R.lever, S.gear.lever && S.gear.lever.dSt != null ? { dSt: S.gear.lever.dSt } : {});
    LEVREC.W = W; LEVREC.share = share; LEVREC.sink = sink;
    // ...on the PARKED attitude: the ground line under the mains' and the third wheel's contacts (a taildragger sits
    // nose-up, so the world's up leans aft in the body's frame and the arm's lift reads along it)
    const yT = TW >= 0 ? P[TW][1] - (nodes[TW].r || 0) : null, yM = 0.5 * (P[GAL][1] + P[GAR][1]) - (S.gear.contactR || 0);
    const deck = (TW >= 0 && Math.abs(xt - xm) > 0.2) ? Math.atan2(yT - yM, xt - xm) : 0;
    const upP = [-CORE_MATH.sin(deck), CORE_MATH.cos(deck), 0];
    LEVREC.deck = deck;
    for (const sd of LEVREC.sides) {
      const L = gearLeverInit({ piv: [0.5 * (P[sd.pi][0] + P[sd.po][0]), 0.5 * (P[sd.pi][1] + P[sd.po][1]), 0.5 * (P[sd.pi][2] + P[sd.po][2])],
                                ax: [0, 0, 1], w: LEVREC.geom.w, axle: P[sd.axle].slice(), horn: P[sd.h].slice(), top: P[sd.u].slice() }, upP);
      sd.O = gearOleoDesign(L, LEVREC.geom.comp, W, sink, D);
    }
    parts.lever = LEVREC;
  }
  // PC6-OLEO: THE TAIL'S STRUT designed for this aeroplane on the final masses (62c gearOleoDesignTele): the tail wheel's
  // static share of the gross at the built CG, the limit sink as the Wilga's, GEN_RULES.lever's rules on the drawn
  // piston; the bearing across the axis at 15 x the strut's static stiffness (~7 mm of give under a side load of the
  // static's order - as stiff as the bottom stop, which sets the substep: 60 x cost 40 % more substeps), damped at a
  // third of critical on the wheel's mass
  if (TWOLEO && TWOLEO.rigid) parts.twOleo = TWOLEO;   // (WS-076: a rigid strut - no oleo to design)
  else if (TWOLEO) {
    let Mx = 0, Mt = 0;
    for (const nd of nodes) { Mx += nd.m * nd.p[0]; Mt += nd.m; }
    const xc = Mx / Math.max(1e-9, Mt), xm = 0.5 * (P[GAL][0] + P[GAR][0]), xt = P[TWOLEO.tw][0];
    const share = Math.abs(xt - xm) > 0.2 ? Math.max(0.02, Math.min(0.5, (xc - xm) / (xt - xm))) : 0.1;
    const Wg = Math.max(Mt, gross || 0) * 9.81, W = share * Wg;
    const WS = (Wg / 4.4482) / (Math.max(1, (S.geom && S.geom.Sw) || 15) * 10.7639);
    const sink = 0.3048 * Math.max(7, Math.min(10, 4.4 * CORE_MATH.pow(Math.max(1e-6, WS), 0.25)));
    // THE TAIL'S OWN THREE (DERIVED, the three-point drops of 15 Nov on the PC-6, tools/... tw_drop): a three-point
    // touchdown loads the tail strut with the aeroplane's pitch-up onto it - 11-12 kN held through the stroke against
    // its 3.3 kN static share at the limit sink - so its orifice is sized for nLim 9 x the static at cd 1 (the mains'
    // rule, 2.67 at 0.5, bottomed it at the limit sink with nothing absorbed) and its charge is softer extended (rp 4.5:
    // the long relaxed stroke a tail oleo hangs out in flight, its gas rising steeply into the stroke's last quarter).
    // Measured: 1.0 / 1.5 m/s touchdowns 0.20 / 0.21 m of 0.23, no stop; the limit sink a brush of the stop, no set;
    // 1.2 x it no set; 4.5 - 7.5 m/s sets, nothing broken (the leaf's pyramid: 35 - 61 members broken)
    const D = Object.assign({}, R.lever, { dPiston: TWOLEO.dPiston || R.lever.dPiston, rp: 4.5, nLim: 9, cd: 1.0 });
    const O = gearOleoDesignTele(TWOLEO.S, TWOLEO.sSt, W, sink, D);
    O.Lx = TWOLEO.hd;
    const mW = Math.max(1, nodes[TWOLEO.tw].m);
    TWOLEO.O = O; TWOLEO.W = W; TWOLEO.share = share; TWOLEO.sink = sink;
    TWOLEO.kLat = 15 * O.kSt; TWOLEO.cLat = (1 / 3) * 2 * Math.sqrt(TWOLEO.kLat * mW);
    parts.twOleo = TWOLEO;
  }
  // G2678: the flown pod's own nodes and members (the damage hook's data: HANDOVER G2675-G2679)
  if (podM) parts.podFrame = podM;
  // G314: a cluster that declared a stiffness and its calibration pair gets
  // its omega now, on the final masses (omega scales as sqrt(K / M))
  for (const C of clusters) if (C.omega && typeof C.omega === 'object') {
    let Mc = 0;
    for (const q of C.nodes) Mc += nodes[q].m || 0;
    const o = C.omega;
    C.omega = o.wRef * Math.sqrt((o.k / o.kRef) * (o.mRef / Math.max(1, Mc)));
  }
  // G1815 (DMG-D1a): A PAIR'S OWN LINK (the wing carry-through, the main gear's axle bar, the floats' spreader bars) is
  // TYPE 1 in both sides' groups: either side's attachment letting go takes it (the half-wing does not hang on by the
  // carry-through), and it breaks neither (BeamNG's breakGroupType 1). On a side with a root group, that one
  for (const [bi, p1, p2] of dmgSib) for (const pp of [p1, p2]) {
    const g = dmgGroups.find(G => G.part === pp && G.joint === 'root') || dmgGroups.find(G => G.part === pp);
    if (g) g.t1.push(bi);
  }
  // ...AND EVERY GROUP IS A CLOSED SET (§4.4, BeamNG's leak warning: groups that chain drop the wrong parts) - a
  // generator assertion, read by GATE DMGMEMBERS on the validated builds: a group has a member that breaks it; a
  // member it takes along (type 1) breaks no other group, and sits in no more groups than its pair's two sides; each
  // member that breaks it has an end on its own part; and every member that joins two parts is in a group, so any
  // part can come off whole
  const dmgIssues = [], inT1 = new Int32Array(beams.length);
  for (const G of dmgGroups) {
    if (!G.t0.length) dmgIssues.push(G.key + ': no member breaks it');
    for (const bi of G.t1) { inT1[bi]++; if (beams[bi].grp >= 0) dmgIssues.push(G.key + ': takes member ' + bi + ', which breaks group ' + beams[bi].grp); }
    for (const bi of G.t0) { const b = beams[bi]; if (dmgPart(b.a).p !== G.part && dmgPart(b.b).p !== G.part) dmgIssues.push(G.key + ': member ' + bi + ' has no end on ' + G.part); }
  }
  for (let bi = 0; bi < beams.length; bi++) {
    const b = beams[bi];
    if (inT1[bi] > 2) dmgIssues.push('member ' + bi + ' taken by ' + inT1[bi] + ' groups');
    if (dmgPart(b.a).p !== dmgPart(b.b).p && b.grp < 0 && !inT1[bi]) dmgIssues.push('member ' + bi + ' (' + dmgPart(b.a).p + ' - ' + dmgPart(b.b).p + ') joins two parts in no group');
  }
  // G1822 (DMG-D1b, DEFORM-AND-BREAK §4.6 / §8.1): SUPPORT LIMITERS where a crash gate showed parts passing through
  // each other (L9), and only there: THE NOSE ENGINE THROUGH THE FIREWALL. In GATE TREECRASH's 30 m/s trunk flights the
  // engine's nodes, its mount gone, travelled 0.23-0.36 m into the cabin's bays (the Cub's through five of them), and the
  // metal Cessna's still-mounted engine 0.31-0.44 m in a severe nose-in. Each engine node gets a compression-only limiter
  // to each corner of the ring BEHIND the firewall (ring 1: a limiter to the firewall's own corners lies across a
  // centred node's path - the Cessna's engine CG node, 0.18 m ahead of a 1.1 m ring, met them at under 2 % of its
  // stand-off and went through - while one to ring 1 lies along it): slack while the engine is where it was built and
  // while its mount crushes, it closes once the node has come within SUPP_GAP of its stand-off of the firewall (L0 =
  // the distance it would have to that corner then, `pre` its rigging fraction) and pushes from there, on the cabin's
  // frame. Data only: the solver makes them members with the
  // damage layer on (30_solver.js), so a build flown without damage has the same members it always had. (Looked for in
  // the same cases - the trunk flights, the nose-ins and pancakes on the ground and the water, the bench to
  // destruction: the gear leg into the cabin floor and a crushed belly, never seen. A WING into the cabin, seen only
  // after its attachment had gone - a strut-braced wing folding at its first station once the strut let go (0.10-0.14
  // m, the Jodel and the Cessna hit 2.5 m out), the Cub's root end on its strut alone, the root fittings torn (0.18 m,
  // the trunk centreline, once this limiter stops the cabin there): a free end sweeping the hull, §8.2's point-against-
  // tube case. Limiters from its root nodes to the cabin's far corners were tried: the 0.18 m went, the other wing's
  // root went in 0.11 m a second later, at 16-32 more members in the beam loop - not kept.)
  const SUPP_GAP = 0.2, dmgSupp = [];
  if (F[0]) for (let i = 0; i < nodes.length; i++) {
    if (dmgPart(i).p !== 'eng') continue;                        // the nose engine (a wing engine is no firewall's)
    // (G2361: the mount's cups too - a severe nose-in drove them 6-13 cm through the firewall with the engine's own held)
    const ax = P[i][0], stand = ST[0].x - ax;
    if (!(stand > 0.05)) continue;
    const x1 = ax + (1 - SUPP_GAP) * stand;                       // where the node is when the limiter closes
    const R1 = F[1] || F[0];
    for (const c of [R1.BL, R1.BR, R1.TL, R1.TR]) {
      const d0 = Math.hypot(P[c][0] - ax, P[c][1] - P[i][1], P[c][2] - P[i][2]), d1 = Math.hypot(P[c][0] - x1, P[c][1] - P[i][1], P[c][2] - P[i][2]);
      if (d0 > 1e-6) dmgSupp.push({ a: i, b: c, pre: 1 - d1 / d0, path: 'engine-firewall' });
    }
  }
  parts.dmg = { groups: dmgGroups.map(G => ({ id: G.id, key: G.key, part: G.part, joint: G.joint, anchor: G.anchor, t0: G.t0, t1: G.t1 })), issues: dmgIssues,
    // G1821 (DMG-D1b): every node's part (the body's 'body'), for the refs-core's gate (the body frame's refs on the body)
    part: nodes.map((_, i) => dmgPart(i).p), supp: dmgSupp, iso: dmgIso, lump: dmgLump,
    // G2040 (DMG-FABRIC): the covered panels (cover() above), for the solver's cover ties
    cover: coverPan };
  return { nodes, beams, refs, parts, clusters };
}

function genLatticeCG(nodes) {
  let x = 0, y = 0, z = 0, m = 0;
  for (const n of nodes) { x += n.p[0]*n.m; y += n.p[1]*n.m; z += n.p[2]*n.m; m += n.m; }
  return [x/m, y/m, z/m, m];
}

// THE DESIGN GROSS (PERF STUDY chantier 1, 2026-09-15). The load the
// structure is built for — not the load aboard today: the structure at its
// gauge, the engines and the systems, EVERY seat filled, the tanks FULL, the
// baggage and a freight bay at its capacity. A fixed point, because the
// structure's own mass follows the gauge and the gauge follows the gross:
//   W0 = Mfix + sum_c Ms_c * (W0 / Wref_c) ^ e_c
// with Ms_c the pass-1 (gauge 1) structural mass of class c, Mfix everything
// else. Newton, a fixed count (GEN_GAUGE.iterations) so a double generate
// is byte-equal; the exponents are under 1 so it converges from below.
// Returns { W0, gauge, dm, cg } — the gauge per class, the mass the second
// pass will add over the first, and the CG the gauged lattice will have
// (the first moments the pass recorded, so the gear is placed against the
// mass that flies without a third pass).
function genDesignGross(S, a, cg) {
  const G = GEN_GAUGE, L = a.parts.ledger || {}, GD = a.parts.gauged || {};
  let payload = 0; for (const k in L) if (L[k].payload) payload += L[k].mass;
  let Ms = 0; for (const c in GD) Ms += GD[c].m;
  // the capacities
  const seats = Math.max(1, S.seats || 1);
  const F = genEnergyResolve(S);
  // a spec scaled to a fill (genSpecAtFuel) carries its design capacity in
  // fuel.designL, so the reserve sheet, the dry case and the fill slider
  // build the same tube as the full one; a pack's cells are empty weight
  const litresD = (S.fuel && S.fuel.designL > 0) ? S.fuel.designL : ((S.fuel && S.fuel.litres) || 0);
  const fuelFull = F.battery ? 0 : litresD * ((GEN_FUELS[F.medium] || GEN_FUELS.avgas100LL).kgL);
  const fu = S.fuse || {}, cb = S.cab || {};
  const freight = fu.cargoLen > 1e-6
    ? Math.min(GEN_RULES.cargoKgMax, 2 * (cb.halfW || 0.5) * (cb.h || 1) * fu.cargoLen * GEN_RULES.cargoKgM3) : 0;
  // WATER TANKS: the structure carries them full (their capacity, whatever the garage's fill) - absent, 0
  const waterFull = (S.water && Array.isArray(S.water.vessels)) ? S.water.vessels.reduce((t, v) => t + (+v.capacity || 0) * GEN_WATER.water.kgL, 0) : 0;
  const Mfix = cg[3] - payload - Ms + seats * GEN_RULES.occupantKg + fuelFull + (S.baggage || 0) + freight + waterFull;
  const ref = c => a.parts.gaugeRef[c] || (GEN_MATERIALS[S.material] || {}).refGross || 550;
  // THE BUILD WEIGHT (the foot-launch D-tube, GEN_SURF_MATERIALS.dtube): a wing built for buildKg thins below it but
  // never grows past it
  const WROW = genSurfMaterial(S, 'wing', 0) || {}, TROW = genSurfMaterial(S, 'stab') || {};
  // ('wingB': the D-tube's own bucket, gauged with the wing's exponent and capped at its build weight)
  const eOf = c => G.e[c] != null ? G.e[c] : G.e[c.replace(/B$/, '')];
  const rowOf = c => c === 'wingB' ? WROW : c === 'tailB' ? TROW : c === 'fusB' ? (GEN_MATERIALS[S.material] || null) : null;   // (L4: the soft shell's)
  const hiOf = c => { const h0 = (G.hiBy && G.hiBy[c]) || G.hi, r = rowOf(c); return r && r.buildKg > 0 ? Math.min(h0, CORE_MATH.pow(r.buildKg / ref(c), eOf(c))) : h0; };   // (MASS-SCALE: a class's own ceiling, the gear's)
  // THE CATEGORY (GEN_CATEGORY): Nz / 3.8 on the classes it sizes (not the gear: its landing load) - 1 on a normal one
  // (WS-524: the transport's law reads the design gross W itself; every other class one Nz, as before)
  const gOf = (c, W) => { const nzK = genCatNz(S, W) / GEN_CATEGORY.normal.nz;
    return Math.min(hiOf(c), Math.max(G.lo, CORE_MATH.pow((nzK !== 1 && c !== 'gear' ? W * nzK : W) / ref(c), eOf(c)))); };
  // the furnishing (GEN_OUTFIT.furnK, Raymer on W0) is billed in pass 2
  // and belongs to the same fixed point
  const O = GEN_OUTFIT, fK = genFurnK(S);            // (G2806: the chosen trim, else the tier's)
  const furnOf = W => fK * Math.max(0, O.furnKgPerKg * W - O.furnKgOffset);
  let W = Mfix + Ms;
  for (let i = 0; i < G.iterations; i++) {
    let f = Mfix + furnOf(W) - W, df = -1 + (furnOf(W) > 0 ? fK * O.furnKgPerKg : 0);
    for (const c in GD) { if (!(GD[c].m > 0)) continue; const g = gOf(c, W);
      f += GD[c].m * g;
      const raw = CORE_MATH.pow(W / ref(c), eOf(c));
      if (raw > G.lo && raw < hiOf(c)) df += GD[c].m * eOf(c) * g / W; }
    W = Math.max(Mfix, W - f / df);
  }
  const gauge = { W0: W }, dm = {}; let mAdd = furnOf(W), xAdd = 0, yAdd = 0, zAdd = 0;
  for (const c in GD) { gauge[c] = GD[c].m > 0 ? gOf(c, W) : 1; dm[c] = GD[c].m * (gauge[c] - 1);
    mAdd += dm[c]; xAdd += GD[c].x * (gauge[c] - 1); yAdd += GD[c].y * (gauge[c] - 1); zAdd += GD[c].z * (gauge[c] - 1); }
  // (the furnishing lands on the cabin rings; its moment is taken as the
  // pass-1 CG's — a few kilos at the cabin, which is where the CG is)
  const m2 = cg[3] + mAdd;
  return { W0: W, gauge, dm, mAdd,
           cg: [(cg[0] * cg[3] + xAdd + cg[0] * furnOf(W)) / m2, (cg[1] * cg[3] + yAdd + cg[1] * furnOf(W)) / m2,
                (cg[2] * cg[3] + zAdd + cg[2] * furnOf(W)) / m2, m2] };
}

// Two fixed passes: the first sizes the aeroplane, the second places the main
// gear against the CG it produced. Fixed count, so generation stays
// deterministic (GATE GEN byte-compares a double-generate).
function genFrame(S) {
  const R = GEN_RULES, D = Math.PI / 180;
  const M = GEN_MATERIALS[S.material];
  // THE SAME AIRFRAME, RE-FED (SPEC-FIXPOINT G1550, the review's A2). A
  // resolved spec carries what this function chose for it (S._frame, written
  // by buildGen): the mains' station and track, the structure's scale, the
  // gross the floats are sized from and the gauge. The reserve sheet, the CG
  // corners and the editor's fuel slider re-feed the resolved spec at another
  // loading, and every one of those numbers used to be solved again - off a
  // first pass that read the WRITTEN-BACK gear station (so a floatplane's
  // corners were a different lattice even at the same fuel: 1018.19 vs
  // 1018.09 kg on the validated Cessna floats) and off the loaded mass (so the
  // floats, the stiffness and the gear walked with the fuel). A spec that
  // carries the record builds the airframe it describes, once, at its loading.
  const FK = S._frame;
  if (FK && typeof FK === 'object' && isFinite(FK.gx) && isFinite(FK.tr) &&
      isFinite(FK.kScale) && FK.gauge && typeof FK.gauge === 'object') {
    const outK = genLattice(S, FK.gx, FK.tr, FK.kScale, FK.gross, FK.gauge);
    outK.cg0 = genLatticeCG(outK.nodes);
    outK.parts.designGross = FK.W0;
    outK.frameKeep = FK;
    return outK;
  }
  const a = genLattice(S, S.gear.x, S.gear.track);
  const cg1 = genLatticeCG(a.nodes);
  // THE GAUGE (PERF STUDY chantier 1): the design gross solved on the first
  // pass's measurement, the second pass billed at it; the CG below is the
  // one the gauged lattice will have, so the gear is placed against the
  // mass that flies. (The float placement further down reads it too.)
  const DG = genDesignGross(S, a, cg1);
  const cg = DG.cg;
  // structure sized for the mass the first pass produced. Sub-linear: a bigger
  // aeroplane is not stiffer in proportion, and clamped so a foam trainer does
  // not end up with rubber tube nor a radial with an unbreakable one.
  const kScale = Math.min(4, Math.max(0.45,
    CORE_MATH.pow(cg[3] / (M.refMass || 390), 0.85)));
  const gy = S.gear.y;
  // main axle rake: forward of the CG by gearRake degrees off vertical. Too
  // little and it noses over on the brakes; too much and it will not fly the
  // tail up. Track from the CG height, against ground-loop divergence.
  // The placement rule INVERTS with the gear type. A taildragger puts the mains
  // ahead of the CG so it rests on its tail; a tricycle puts them BEHIND, and
  // the design quantity is what fraction of the weight the nosewheel then
  // carries (real practice ~8-15%). Solving for that directly is clearer than
  // an angle: x_main = (x_cg - f*x_nose) / (1 - f).
  const trikeGear = S.gear.type === 'tricycle';
  const autoGx = trikeGear
    ? (() => {
        const xNose = Math.min(-0.05, S.engX * 0.45);
        return (cg[0] - R.noseLoad * xNose) / (1 - R.noseLoad);
      })()
    : cg[0] - Math.tan(R.gearRake * D) * (cg[1] - gy);
  // H1: a seaplane's STEP goes AFT of the CG — 12 deg off the vertical
  // from the CG down to the step keel (the rule is 10-15) — the inverse of
  // the taildragger's rake; and the wheels' axle station (S.gear.x, the
  // editor's or a fixture's) is not the step's, so it is not read for floats
  const floatsGear = S.gear.type === 'floats' || (S.gear.type === 'hull' && !(S.gear.hull && Array.isArray(S.gear.hull.sta)));
  // ...unless the join measured the drawn float's step (S.gear.floats.x).
  // THE FLOATS' OWN MASS MOVES WITH THE STEP (H2, G389): the first pass
  // stood them at the wheels' station, and their 80 kg walking 0.9 m aft
  // moved the CG 0.12 m — the step landed 0.02 m aft of the final CG
  // instead of 0.30, and the aeroplane sat nose-up at 17 deg. So the rule
  // is solved on the AIRFRAME's CG (the lattice less its float nodes) with
  // the floats' mass placed where the step puts it: step = cgFinal + k,
  // cgFinal = (Ma ca + Mf (step + off)) / M  =>  step = (Ma ca + Mf off + k M) / Ma
  const stepGx = floatsGear
    ? (S.gear.floats && S.gear.floats.x != null ? S.gear.floats.x
       : (() => {
           const yK0 = (S.gear.floats && S.gear.floats.y != null) ? S.gear.floats.y : gy - S.gear.contactR - 0.10;
           let Ma = 0, Mf = 0, xa = 0, xf = 0;
           for (const nd of a.nodes) {
             const isF = nd.tag === 'FLK' || nd.tag === 'FLD';
             if (isF) { Mf += nd.m; xf += nd.p[0] * nd.m; } else { Ma += nd.m; xa += nd.p[0] * nd.m; }
           }
           const ca = Ma > 0 ? xa / Ma : cg[0];
           const off = Mf > 0 ? xf / Mf - (a.parts && a.parts.gx != null ? a.parts.gx : cg[0]) : 0;   // the floats' CG from their step, pass 1
           const k = Math.tan(12 * D) * (cg[1] - yK0);
           return Ma > 0 ? (Ma * ca + Mf * off + k * (Ma + Mf)) / Ma : cg[0] + k;
         })())
    : null;
  // HULL-B3: a boat's "gear station" is its measured step (gear.hull.x)
  const hullStepX = S.gear.type === 'hull' && S.gear.hull && S.gear.hull.x != null ? S.gear.hull.x : null;
  const gx = (hullStepX != null ? hullStepX : floatsGear ? stepGx
              : (S.gear.x !== null && S.gear.x !== undefined ? S.gear.x : autoGx))
             + S.place.gearDx;
  const tr = Math.max(0.5, (S.gear.track !== null && S.gear.track !== undefined
    ? S.gear.track : R.trackRatio * (cg[1] - (gy - S.gear.contactR))) + S.place.gearDtrack);
  const out = genLattice(S, gx, tr, kScale, cg[3], DG.gauge);   // H1: the gross mass sizes the floats
  out.cg0 = genLatticeCG(out.nodes);
  out.parts.designGross = DG.W0;                    // the plaque's and GATE WEIGHT's
  // what a re-fed resolved spec rebuilds from (above; buildGen keeps it)
  out.frameKeep = { gx, tr, kScale, gross: cg[3], gauge: DG.gauge, W0: DG.W0 };
  return out;
}

// FIN-KEEL (21 Dec): non-negative weights on three points (x, y of each; z ignored, all on the centreline) that put
// their weighted sum at (tx, ty) - its barycentric coordinates in the triangle, or those of the triangle's nearest
// point when (tx, ty) falls outside it. A degenerate triangle hangs the whole weight on the nearest point.
function genBaryW(P3, tx, ty) {
  const [a, b, c] = P3, v0x = b[0] - a[0], v0y = b[1] - a[1], v1x = c[0] - a[0], v1y = c[1] - a[1];
  const den = v0x * v1y - v1x * v0y;
  const near = () => {
    const d = P3.map(p => Math.hypot(p[0] - tx, p[1] - ty)), k = d.indexOf(Math.min(...d));
    return [0, 1, 2].map(i => (i === k ? 1 : 0));
  };
  if (!(Math.abs(den) > 1e-9)) return near();
  const bary = (x, y) => {
    const px = x - a[0], py = y - a[1], u = (px * v1y - v1x * py) / den, v = (v0x * py - px * v0y) / den;
    return [1 - u - v, u, v];
  };
  const w = bary(tx, ty);
  if (w.every(x => x >= -1e-12)) return w.map(x => Math.max(0, x));
  // outside: the nearest point on the three edges
  let best = null, bd = Infinity;
  for (const [p, q] of [[a, b], [b, c], [c, a]]) {
    const ex = q[0] - p[0], ey = q[1] - p[1], L = ex * ex + ey * ey;
    const s = L > 0 ? Math.max(0, Math.min(1, ((tx - p[0]) * ex + (ty - p[1]) * ey) / L)) : 0;
    const x = p[0] + s * ex, y = p[1] + s * ey, d = Math.hypot(x - tx, y - ty);
    if (d < bd) { bd = d; best = [x, y]; }
  }
  return bary(best[0], best[1]).map(x => Math.max(0, x));
}
