// ============================================================
// GARAGE 1/5 — the SPEC. Source of truth for a generated airframe.
//
// Everything downstream (structure, aero, skin) is a pure function of a
// resolved spec, so the spec is the single root: there is no second place
// where a number about this aeroplane lives.
//
// PROCEDURAL BY DEFAULT: any field may be `null`, which means "derive it".
// resolveSpec() fills every null from the fields before it and records which
// ones it touched in `.auto`, so the editor can show auto-vs-manual and a
// player who changes nothing still gets a coherent aeroplane.
//
// Frame is the sim's: x AFT (nose at -x), y up, z lateral, datum x=0 at the
// firewall. Units SI throughout.
// ============================================================

// Build materials. `lin` = kg per metre of member, `cover` = kg/m^2 of covered
// surface (fabric + dope + stringers, or ply + finish). k/c are the beam
// spring/damping constants by member class — the tubeFabric row IS the Cub's
// (2.0e5/60 chassis, 5.0e5/450 wing, 2.8e4/900 gear), which is the only row
// this chantier validates. cd0 is the wing profile-drag finish penalty.
// PHYSICAL constants (`phys`) are REPORTING ONLY. Nothing in the solver, the
// generator or the viewer reads them — GATE FLEX does, and only GATE FLEX. They
// exist so the model's own spring rates can be compared against the structure
// they claim to represent, because `k` here is an absolute N/m per member and
// physics says EA/L. The area is not a new number: `lin` is kg/m, so A = lin/rho
// is already implied by the mass model, and it comes out right — tubeFabric's
// fuselage A is 0.58/7850 = 7.4e-5 m2, which IS 1" x 0.035" 4130 tube.
//   E     Pa    Young's modulus
//   rho   kg/m3 density (closes lin -> area)
//   sigY  Pa    the governing allowable in compression, which is what a truss
//               member usually fails in: 4130 yield, 2024-T3 yield, spruce
//               crushing parallel to grain, carbon UD tensile (it has no yield).
// Handbook class values (MIL-HDBK-5 / Wood Handbook), not measurements taken
// here. See GATE FLEX and the STRUCTURAL REALISM section of HANDOVER.md.
// ---------------------------------------------------------------------------
// `cover` IS AN EFFECTIVE AREAL DENSITY, AND FOR THREE OF THESE FOUR IT HAS TO
// STAND IN FOR STRUCTURE THE LATTICE DOES NOT MODEL (G159, the user: "we
// underestimate the amount of structural elements, in particular for metal
// aircrafts").
//
// On tube and fabric the lattice IS the structure: the members are the tubes,
// the covering is the cloth, and `cover` is literally what a square metre of
// finished fabric weighs. On a semi-monocoque none of that holds. The load is
// in the skin, carried by stringers and frames in a density no 50-node truss
// has, and `cover` is the only place their mass can live.
//
// MEASURED, and it is not a small error: a C172-shaped alloy build billed
// 52 kg of skin over 50 m2 at 1.05 kg/m2 -- LESS THAN HALF the bare 0.7 mm
// 2024-T3 sheet, before a single stringer. Empty weight came out 479 kg
// against a real 767.
//
// THE FOUR NUMBERS, each anchored on what the construction really weighs per
// square metre of covered surface, skin plus the substructure under it:
//   tubeFabric  a finished Ceconite / Poly-Fiber system is 0.30-0.45. The
//               lattice already carries the tubes, so this one is literal --
//               and it is corroborated: the Cub comes out at 331 kg empty
//               against a published 308-345.
//   wood        1.5 mm birch ply is 1.02, plus glue, gussets, capping and the
//               fabric and dope over it.
//   alloy       0.7 mm 2024-T3 is 1.95, and stringers, frames, rivets and lap
//               joints are about 1.3x the skin again. GA semi-monocoques
//               measure 4-5.5 kg/m2 of covered surface.
//   carbon      a cloth/foam/cloth sandwich with its resin is 2-3, and being
//               lighter than alloy for the same job is the whole point of it.
//
// DECLARED RESIDUAL: even at 4.5 the alloy build lands about 15 % light,
// because the members themselves (`lin`) are still a truss standing in for a
// stringer field. That is the next lever and it is deliberately not pulled
// here -- one change, one measurement.
//
// THE GAUGE (PERF STUDY chantier 1, 2026-09-15). The lever above, pulled,
// and it is not a fourth areal density: the perf study (G396.5) measured
// the fuselage at 43-47 kg on every card from the Cub to the Caravan,
// because `lin` and `cover` are constants of the MATERIAL while a real
// member's section is sized for the aeroplane's design load — the same
// reasoning refMass already applies to k/c and never to the mass. So every
// structural row is billed at its gauge: `(W0 / refGross) ^ e` per class
// (GEN_GAUGE, Raymer's exponents), W0 the DESIGN GROSS the frame derives
// (61_gen_frame genDesignGross: the structure at its gauge, plus every
// seat filled, the tanks full and the baggage — a fixed point, solved).
//   refGross     the design gross the row's lin/cover were written AT: the
//                MTOW of the aeroplane the row was fitted on. Not refMass
//                (an as-loaded mass, the k/c calibration's).
//   coverGauged  whether `cover` follows the gauge: a skin that carries
//                the load thickens with it (ply, sheet, laminate); cloth
//                does not.
const GEN_MATERIALS = {
  tubeFabric: {
    name: '4130 tube + fabric',
    phys: { E: 205e9, rho: 7850, sigY: 460e6 },
    // G185: cabane / interplane struts and the bracing wires are 4130 on
    // EVERY airframe (B() routes these classes here, as it does the engine
    // bearer). Strut k is the wing class at its wingK correction, baked in;
    // a wire is E*A/L of a 2.4 m 4 mm 7x7 cable, its mass with the
    // turnbuckle and fittings amortised.
    lin:   { fus: 0.58, wing: 0.62, gear: 1.05,
             cabane: 0.62, interplane: 0.62, wire: 0.16 },
    cover: 0.42,      // finished fabric: the lattice carries the tubes
    // THE FUSELAGE ROW x4 (G179.2, the user: "the wing mount to the frame
    // just seems far too bendy ... You allow the wing to move almost
    // independently of the cabin"). Measured on the user's wing-mounted twin
    // at full thrust on the take-off roll, against the firewall: the wing
    // root 29 mm forward, the strut feet 8 aft, the cabin box sheared 30 mm
    // roof to floor — and the elongation was not in the box (a x10 on its
    // own members moved nothing) but 3 mm in EVERY bay's longerons and
    // diagonals from the firewall to the tail post: the whole truss bending
    // under a thrust couple, at 0.3-0.5 % strain. The fus row was the Cub
    // fiche's hand value, ~50x under the E*A/L of the tube it names (see
    // wingK for the same accounting on the wing); x4 puts a steel truss at
    // the alloy monocoque's level. Measured after: shear 7 mm, root 8, and
    // the substep count did not move on ANY material (the wing sets it):
    // twin 54 -> 54, fleet 46/57/87/124/77/139/107/180 -> the same. The
    // engine bearer is held at its own measured value (mountK 10 -> 2.5 on
    // this row). THIS ROW ONLY, and here is why that is not two rules: the
    // wood, alloy and carbon rows were FITTED to their fiches with the
    // fuselage's compliance inside the wing's measured flex (a strut-braced
    // wing's load path runs floor to roof through the box), and x4 on them
    // dropped their strut cases under GATE LOAD's 0.3-1 % band (wood 0.40
    // -> 0.15, alloy 0.31 -> 0.11, carbon 0.07 -> -0.01, the last a rig
    // artefact) — measured. This row was never fitted to anything: it was
    // the Cub fiche's hand value. Its strut case moves 0.77 -> 0.46 %/g,
    // inside the band. Re-fitting the other three is their own measurement.
    k:     { fus: 8.0e5, wing: 5.0e5, gear: 2.8e4,
             cabane: 2.0e6, interplane: 2.0e6, wire: 1.0e6 },
    c:     { fus: 120,   wing: 450,   gear: 900,
             cabane: 450,  interplane: 450,  wire: 300 },
    // The k/c above are the Cub's, and the Cub is a ~390 kg aeroplane. They are
    // NOT constants of the material — you build heavier tube for a heavier
    // machine — so they scale with all-up mass off this reference. Without it a
    // big engine simply folds the gear (measured: a 750 kg radial put the
    // aeroplane on its firewall with the gear hanging unloaded).
    refMass: 390,
    // the lin rows are the J-3 fiche's, and a J-3 is designed for 550 kg;
    // its cloth is cloth at any gross
    refGross: 550, coverGauged: false,
    // THE SKIN'S DRAG (PERF STUDY chantier 2, 2026-09-15): the equivalent
    // flat-plate drag coefficient per square metre of WETTED body — the
    // turbulent skin friction (0.0027-0.0030 at a light aeroplane's Reynolds
    // numbers, Hoerner ch. 2) with the roughness, the seams and the sag of
    // the construction on top. Doped fabric over a truss sags between its
    // stringers and carries tapes and stitches: this row is the ONE free
    // constant of the drag build-up, solved so the stock aeroplane's body
    // reads what the Cub fiche calibrated (genFusCdA); the three rows below
    // are literature and the clean cards check them.
    cdWet: 0.0125,
    // `price` is credits per kg of finished structure — the stock, the covering
    // and the labour rolled into one number. Steel tube and fabric is the cheap
    // way to build an aeroplane; that is most of why the Cub exists.
    price: 42,
    cd0: 0.0022, clmaxK: 1.00,
  },
  wood: {
    name: 'spruce + ply',
    // sigY is spruce CRUSHING parallel to grain (~39 MPa), not its tension
    // figure (~70): a wooden airframe fails in compression and at its glue
    // joints long before the timber pulls apart.
    phys: { E: 10.9e9, rho: 450, sigY: 39e6 },
    lin:   { fus: 0.50, wing: 0.58, gear: 1.20 },
    cover: 1.35,      // 1.5 mm ply + glue, gussets, capping, dope
    // the same rule as the metal rows below, and applied here even though this
    // row was already linear and already in band: a ply skin carries bending
    // too, so leaving it alone would have been one rule for the materials that
    // failed and another for the one that did not. Per-group factors fus x1.04,
    // wing x1.26, gear x1.01 — small, because ply was the least wrong of the
    // three covering figures. Strut moves 0.91 -> 0.40 %, still in band.
    k:     { fus: 4.15e5, wing: 3.15e6, gear: 1.31e5 },
    c:     { fus: 311,   wing: 1198,  gear: 2416 },
    refMass: 630,                       // the Jodel's row, and the Jodel's mass
    refGross: 650, coverGauged: true,   // the D.119's MTOW; ply thickens with the load
    cdWet: 0.0055,                      // painted ply: smooth, a few laps and screws
    // Dearer than steel tube despite cheaper stock: `price` is the FINISHED
    // cost with the labour in it, and a wooden airframe is thousands of hours
    // of gluing and clamping where a tube fuselage is a fortnight of welding.
    // At 30 it was strictly cheaper AND lighter AND stiffer AND slipperier
    // than tube+fabric, which is not a choice.
    price: 55,
    cd0: 0.0009, clmaxK: 1.02,
  },
  // Aluminium semi-monocoque. The k/c are MEASURED off the C172 fiche rather
  // than chosen — 8.0e5/500 through the fuselage, 2.2e6/900 through the wing,
  // 1.6e5/2600 in the gear — so the one material the fleet actually flies in
  // metal sets the numbers. refMass is that aeroplane's mass, which is what
  // makes a SMALL alloy aeroplane come out in thinner sheet.
  alloy: {
    name: '2024 alloy sheet',
    phys: { E: 73.1e9, rho: 2780, sigY: 345e6 },
    lin:   { fus: 0.50, wing: 0.55, gear: 1.10 },
    cover: 4.50,      // 0.7 mm 2024-T3 + stringers, frames, rivets, laps
    // AND THE STIFFNESS FOLLOWS THE SKIN, because on a semi-monocoque they are
    // the same thickness: bending stiffness of a skin-stringer box goes as
    // thickness x depth^2 and its mass goes as thickness, so EI is LINEAR in
    // the structural mass. Leaving `k` where it was left the wing carrying four
    // times the skin on the old spring, and GATE LOAD could not have been
    // clearer about it.
    //
    // BUT THE FACTOR IS THE GROUP'S OWN MASS, NOT THE COVERING RATIO, and
    // getting that wrong is what cost this arc its second lap. `cover` moved
    // 4.29x, so I moved all three of `k` by 4.29x. Measured, the mass each
    // group actually gained is fus x1.17, wing x2.10, gear x1.00 — covering is
    // only a part of a wing and none of an undercarriage. So that pass
    // stiffened the fuselage 3.6x too far and the gear 4.3x too far, for a
    // change to the paint-side of the ledger the gear never saw. The strut wing
    // came out at 0.053 % of semispan at 1 g against this file's own stated
    // band of 0.3-1 %, an order of magnitude rigid, and the gate passed it
    // because the gate asserts LINEARITY, not the band in its header.
    //
    // AND `c` SCALES WITH IT, which is the half I missed entirely the first
    // time. zeta = c/(2*sqrt(k*m)): raising k and m while holding c drops the
    // damping ratio, the structure rings, and the rig's 4 s settle stops
    // converging — carbon cantilever read 6.73 % at 1 g and then 3.80 and 3.85
    // at 3.8 and 5.7 g, deflection FALLING as load rose. That is not a wing
    // giving up either; it is a measurement taken while the wing was still
    // moving. Scaling c by the same per-group factor holds zeta and the settle
    // converges again. Every case is linear to 1.5 % afterwards.
    k:     { fus: 9.36e5, wing: 4.62e6, gear: 1.60e5 },
    c:     { fus: 585,   wing: 1888,  gear: 2606 },
    refMass: 998,
    // the 172R's MTOW: the k/c came off the C172 fiche and the 15 % residual
    // above was measured at that size; sheet and stringers follow the load
    refGross: 1111, coverGauged: true,
    cdWet: 0.0050,                      // sheet: flush and mixed rivets, laps, oil-canning
    price: 78,                          // jigs, rivets, and a skilled hand
    cd0: 0.0012, clmaxK: 1.02,          // flush rivets, but laps and oil-canning
  },
  // Carbon over foam. The lightest airframe here and the dearest by a long way.
  // Its DAMPING is deliberately the lowest of the four: a composite structure
  // rings where a bolted metal or glued wooden one does not, and that is not a
  // detail — c is what binds the timestep, so getting it wrong the flattering
  // way would have cost 64 substeps instead of 50 for no physical reason.
  carbon: {
    name: 'carbon + epoxy',
    // no yield at all — sigY is the UD tensile strength and the material goes
    // straight from elastic to in pieces. That is the second axis this row
    // gains once a failure model exists; today it is reporting only.
    phys: { E: 135e9, rho: 1550, sigY: 1500e6 },
    // HULL-B50, THE COMPOSITE RECALIBRATION (the user: "I've been a little surprised by how little we could save using
    // composite materials ... let's make this carbon worth it"; the reference: the Super Petrel LS, carbon/epoxy foam,
    // 320 kg empty on a 912 iS). The members were 0.38 / 0.44 / 0.85 - 70-80 % of the alloy row's - so a carbon
    // wing came out 4 % under an alloy one and 45 % over the ultralight's tube-and-Dacron; the skin (cover) was right and
    // was never the mass (a wing's cover is ~3 % of it here). x0.45: the Petrel at 332 kg empty (wings 68 kg + struts
    // 18 for its 15 m2 biplane), carbon's members ~35 % of alloy's - the UD spar caps' 2-3x specific stiffness and a
    // moulding's missing fasteners. k / c follow (below)
    lin:   { fus: 0.17, wing: 0.20, gear: 0.38 },
    cover: 2.40,      // cloth / foam / cloth sandwich, with its resin
    // same reasoning as the alloy row above: the sandwich skin IS the spar cap
    // here, so its stiffness rides with its mass, and `c` rides with both to
    // hold zeta. Measured per-group factors: fus x1.10, wing x1.80, gear x1.04.
    // This row is the one that PROVED the damping half — it was the carbon
    // cantilever that rang, and it rang here rather than on the metal because
    // this row's damping is deliberately the lowest of the four.
    //
    // The carbon STRUT case settles at 0.076 % at 1 g, below the 0.3-1 % band,
    // and that is left standing on purpose: a strut-braced carbon wing is a
    // combination nobody builds, because the point of paying for carbon is the
    // cantilever. It is linear, its cantilever sits at 0.66 % in the middle of
    // the band, and the ratio to the alloy strut is about 4x where the material
    // and the mass together argue for 3x. An outlier configuration, not a bug.
    // (HULL-B50: the stiffness and the damping follow the members down - k x0.55, c x0.50, the damping ratio held. The
    // lattice's springs are absolute and its masses are lin's: at x0.45 of the mass the old k rang the solver to NaN at
    // t 0 (measured: k/m up to x1.33 holds, x1.56 diverges - the row already sat near the explicit step's limit); a
    // composite airframe's deflection under load rises with it, its frequencies ~10 % up)
    k:     { fus: 0.666e6, wing: 1.98e6, gear: 0.853e5 },
    c:     { fus: 138,   wing: 450,   gear: 933 },
    refMass: 420,                       // tuned at the size this generator builds
    refGross: 600, coverGauged: true,   // a two-seat composite at that size; the laminate follows the load
    skinShear: true,                    // WS-524: the wing's chordwise members are the skin's shear (61_gen_frame CHORD)
    cdWet: 0.0045,                      // moulded: the smoothest body on the list
    price: 165,                         // moulds, cloth, vacuum, and the hours
    cd0: 0.0004, clmaxK: 1.05,          // moulded: the best surface on the list
  },
  // THE ULTRALIGHT'S ROW (G466, the user's Chinook: "do the aluminium tube
  // material row then. It also needs to have appropriate mechanical
  // characteristics ... there needs to be a trade-off in stiffness"). A
  // Chinook, a Quicksilver, a Kolb: 6061-T6 tube, BOLTED and gusseted (no
  // welded clusters, few diagonals — cables and tang brackets), Dacron
  // sailcloth sewn over it, undoped. Weighed as 4130 + wood at the J-3's
  // gauge the Chinook read 269 kg empty against its 209, and the excess sat
  // aft (CHINOOK-STUDY §3).
  //   phys    6061-T6: E 68.9 GPa (a third of steel's), yield 276 MPa (60 %)
  //           — its elastic strain limit is 0.40 % where 4130's is 0.22, so
  //           it bends further before it yields, and the load test reads
  //           that off `phys` as it does every row's.
  //   lin     kg per metre of member. A 1.75 x 0.058 in 6061 tube is 0.82
  //           kg/m — HEAVIER than the 7/8 x 0.035 4130 tube's 0.58 — and the
  //           aeroplane is lighter because there are half the members: a
  //           bolted pod is four longerons, a keel and its struts. The
  //           lattice's member count is the frame's, so the per-metre carries
  //           that: fus 0.42 (a Chinook pod + boom ~22 kg), wing 0.40 (two
  //           tube spars, formed ribs, cables: ~24 kg of structure on 14 m2),
  //           gear 0.75 (a bungee or a spring rod, small wheels).
  //   cover   0.20: 3.9 oz Dacron (132 g/m2) with its tapes and stitching,
  //           no dope — the sail is the sail at any gross.
  //   k, c    THE TRADE-OFF: E_alu x A_alu against E_steel x A_steel on the
  //           tubes actually used comes out near 1 (the fat tube buys back
  //           the soft metal), and the bolted joints, the tang brackets and
  //           the missing diagonals give a third of that back: 0.6 x the
  //           steel row per class, the damping by root(k m) at the lighter
  //           mass (0.7 x). A Chinook's boom visibly flexes on a rough
  //           strip; GATE FLEX's materials sweep and the load test measure
  //           where that lands (wing k per its own surface row, aluFabric).
  //   refMass the row IS an ultralight's: 400 kg loaded (a two-seater on a
  //           582 at its 476 kg gross), refGross 476, cloth ungauged.
  //   cdWet   sailcloth is smooth but sags between its ribs and tubes, and
  //           the tubes stand proud of it: the doped-fabric figure.
  aluTube: {
    name: '6061 tube + Dacron',
    phys: { E: 68.9e9, rho: 2700, sigY: 276e6 },
    lin:   { fus: 0.42, wing: 0.40, gear: 0.75 },
    cover: 0.20,
    k:     { fus: 4.8e5, wing: 3.0e5, gear: 1.7e4 },
    c:     { fus: 84,    wing: 315,   gear: 630 },
    refMass: 400,
    refGross: 476, coverGauged: false,
    cdWet: 0.0125,
    price: 30,                          // bolted tube and sewn sail: the cheapest way to fly
    cd0: 0.0022, clmaxK: 1.00,
  },
  // G2047 (DMG-COMPOSITE, the user 2026-10-06: "something made out of glassfiber/carbon"): E-GLASS / EPOXY - the
  // homebuilt's and the glider's structure (wet layup or prepreg; quasi-isotropic woven skins over foam, UD
  // rovings in the spar caps). Derived from the carbon row it shares a construction with (moulded sandwich, the
  // same moulds and hours), by the material alone - AS RECALLED, not opened here (A0 opens the sources):
  //   phys    E 20 GPa: a QI / woven E-glass laminate (7781 satin / BID +-45 + UNI, Vf 0.40-0.50) 17-22 GPa
  //           (MIL-HDBK-17-2 / CMH-17 Vol 2 woven E-glass/epoxy; Hexcel 7781 / Gurit SE 84 datasheets) against a
  //           carbon QI's 45-55 - the UD 135 GPa of the carbon row is a FIBRE-DIRECTION number, kept for GATE FLEX;
  //           rho 1900 (glass 2540 at Vf 0.45 in epoxy 1150-1200); sigY the governing allowable IN COMPRESSION,
  //           as the row defines it: 300 MPa (GEN_CRASH.glass cy). It was 0.6 x the woven laminate's tension, 180 MPa
  //           - a QI skin's figure. HULL-B50 (x0.75 on lin, below) then thinned the members ON THE REASONING THAT A
  //           GLASS STRUCTURE'S BENDING MEMBERS ARE UD SPAR CAPS, and kept the skin's allowable: GATE LOAD's glass
  //           cantilever broke at 5.7 g, its worst member at 148 % of 180 (8 Dec, * Planes · fleet fixes). A glass
  //           wing's members are its caps (UD E-glass rovings: the glass glider's spar) and its webs: UD E-glass/epoxy
  //           compression F1c 620 MPa (FOUND 8 Dec by a web search's summary, the paper itself not read: the control E-glass/epoxy laminate of the NSF-funded SAMPE 2019
  //           nanofibre study, https://par.nsf.gov/servlets/purl/10096112 - "620 MPa", the unmodified laminate; Daniel &
  //           Ishai's E-glass/epoxy table, ~600 as recalled, NOT opened here; a generic table, AZoM's
  //           E-glass/epoxy https://www.azom.com/article.aspx?ArticleID=2453, gives 300 MPa longitudinal: the low end),
  //           x0.8 for the B-basis and hot-wet knockdown and x0.6 for the caps' share of a member's section
  //           = 298 -> 300 MPa, the row's own tension figure. Glass stays under carbon (cy 360) and brittle (ecu 0).
  //   lin     x1.3 the carbon row's: a glass structure of the same stiffness needs more laminate (a glass glider
  //           against its carbon successor ~ +20-30 % in wing structure: ASW 19 / ASW 24, LS4 / LS8 class
  //           figures as recalled) - the gauge then follows the design gross as every row's does.
  //   cover   x1.25 the carbon row's sandwich: the same cloth / foam / cloth, glass plies heavier for the
  //           same job (a Rutan VariEze / Long-EZ glass-foam shell ~2.5-3.5 kg/m2 finished, as recalled).
  //   k, c    the carbon row's per class x0.5 on the fuselage and the wing (E x A: 20 / 50 GPa on 1.3 x the
  //           carbon section, 0.4-0.5 - a glass airframe is the floppy one: a glass glider's tip deflects
  //           visibly where a carbon one does not), the damping by root(k m) to hold zeta as the alloy row's
  //           note asks (x0.81); the GEAR's row is the carbon row's, its c by root(m): the leg is the gear's.
  //   refMass / refGross: the carbon row's (the same size of composite two-seater the k/c ride from).
  //   price   below carbon's: the cloth is a tenth the price per kilo, the moulds and the hours are the same.
  glass: {
    name: 'glass + epoxy',
    phys: { E: 20e9, rho: 1900, sigY: 300e6 },   // (8 Dec: the spar cap's allowable, above - was 180e6)
    lin:   { fus: 0.38, wing: 0.43, gear: 0.83 },   // (HULL-B50: x0.75 - glassfibre's members ~25 % under alloy's, carbon's ~50 % under glass)
    cover: 3.00,
    k:     { fus: 6.05e5, wing: 1.80e6, gear: 1.55e5 },
    c:     { fus: 222,   wing: 725,   gear: 2128 },
    refMass: 420,
    refGross: 600, coverGauged: true,
    skinShear: true,                    // WS-524: the wing's chordwise members are the skin's shear (61_gen_frame CHORD)
    cdWet: 0.0045,                      // moulded, gelcoated: as smooth as the carbon
    price: 110,
    cd0: 0.0004, clmaxK: 1.05,
  },
  // THE SOFT SHELL (WEIGHT STUDY L4, the user 12 Nov: "a cabin ... tent-like material ... very, very low stiffness ...
  // load any wing on top of it ... it should crumble"; "the soft material, yeah, we put it everywhere"). A TENT: thin
  // 7075 poles under a ripstop skin, the pod's shape and nothing more - a cabin that keeps the wind off and carries
  // nothing it was not built for. AS RECALLED, not opened here (A0 opens the sources):
  //   phys    7075-T6 drawn tube (the tent pole's alloy: 7001 / 7075, Easton / DAC) E 71.7 GPa, rho 2810, sigY 503 MPa
  //           (MIL-HDBK-5 / MMPDS 7075-T6 tube) - its OWN row so the damage model, the bench and the certificate know a
  //           pole from the bolted 6061 of the aluTube row (GEN_CRASH.softShell; Euler on, 30_solver dmgMember).
  //   lin     fus 0.07: an 11 mm x 0.6 mm pole is ~0.055 kg/m, a ferrule and a sleeve a metre on top - a SIXTH of the
  //           bolted ultralight's 0.42 (whose members are 1.75 in tube); the lattice's member count is the frame's, so
  //           the per-metre is what a pole frame of that many bays weighs (a pod's ~4 kg of poles).
  //   cover   0.15: 70 den ripstop / silnylon (~70 g/m2) with its taped seams, sleeves and zips doubled - the tent's
  //           own figure (a 2-person tent's fly ~0.12-0.18 kg/m2 finished). Not gauged: cloth is cloth at any gross.
  //   k, c    an EIGHTH of the bolted 6061 row's fuselage (6e4 against 4.8e5): a pole frame is held by its tension and
  //           its sleeves, not by triangulated joints - it sways; the damping by root(k m) at its mass (lin x0.17).
  //           THE WING ROW IS A POLE TOO: the fuselage's row bills the wing-class members the aeroplane builds of
  //           itself - the struts, the carry-through, a cantilever's box (the 'bracing' section) - so on a soft shell
  //           they are poles (lin 0.07, k a third of the 6061 row's, c by root(k m)). Measured: with the 6061 row's
  //           wing figures (0.40 kg/m of 7075) the soft-shell C172 held 9.7 g on the wing bench, past its alloy self
  //           (6.1) - the certificate never stamps a member under its floor share of its physics, so only the section
  //           can make it weak. (The wing's own surface is its own part: the default aluFabric, GEN_SURF_DEFAULT.)
  //           The GEAR row is the carbon row's (the sprung fork of the composite pod it replaces): the gear is its own
  //           part, and a pod's construction does not move it (the 6061 row's bungee gear put the Archaeopteryx's
  //           7.5 kg against its 5.5, and its springs a fifth as stiff).
  //   refMass the carbon row's (the moulded pod it replaces on the Archaeopteryx, so kScale - the wing's and the tail's
  //           springs - reads the same); refGross 250: a foot-launch-class pod.
  //   buildKg BUILT FOR A WEIGHT, as the foot-launch D-tube (GEN_SURF_MATERIALS.dtube): its gauge never grows past it
  //           ('fusB', 61_gen_frame genDesignGross), its springs no gain past it (KSB), and it is CERTIFIED as if its
  //           aeroplane weighed buildKg (66_gen_cert: its members' limit loads x min(1, buildKg / W0)) - so a tent on a
  //           Cessna sags and comes down at rest, and nothing makes a light pod free (GATE SOFTSHELL).
  //   hard    THE ROLES THAT STAY HARD: on a hanging nacelle the cabin is not what flies - the mast (cabane class: steel,
  //           as every truss; the motor's mount on it: a mount, steel), the keel tubes the seat and the pack hang from,
  //           and the wing's box and carry-through on the hub (the 'bracing' section) are built of this row - carbon
  //           tube, the frame a modern soft pod hangs from; the pod's skin and its poles are the tent. A wing on a soft
  //           shell WITHOUT the mast stands on the poles, and they fold.
  //   price   the cheapest: a sewn skin over poles.
  softShell: {
    name: 'poles + ripstop',
    phys: { E: 71.7e9, rho: 2810, sigY: 503e6 },
    lin:   { fus: 0.07, wing: 0.07, gear: 0.38 },
    cover: 0.15,
    k:     { fus: 6.0e4, wing: 1.0e5, gear: 8.53e4 },
    c:     { fus: 12,    wing: 76,    gear: 933 },
    refMass: 420,
    refGross: 250, coverGauged: false,
    buildKg: 250, kFloorK: 0.5, hard: 'carbon',
    cdWet: 0.0140,                      // cloth between poles: it sags, the doped-fabric figure and a little
    price: 22,
    cd0: 0.0024, clmaxK: 1.00,
  },
};
// G2047 (DMG-COMPOSITE): a moulded composite (carbon or glass): no laced rings, no screwed panels, bonded joints
function genComposite(m) { return m === 'carbon' || m === 'glass'; }

// ===========================================================================
// GEN_CRASH (G1470, TREE-CRASH) — WHERE A MEMBER STOPS SPRINGING BACK, AND WHERE IT BREAKS
// ===========================================================================
// The user (2026-10-04): "The crash should be as realistic as possible ... I hope the nodes and beam mesh
// from the plane can deform." The solver's beams were purely elastic: a trunk stopped the aeroplane and the
// airframe sprang it back 5-10 m. Each member now YIELDS (its rest length moves - the bend stays, and the
// work done moving it is gone from the rebound) and past its ultimate it BREAKS (30_solver.js).
//
// JUDGED ON FORCE, NOT ON THE SPRING'S STRAIN. A beam's k is a calibrated lattice spring (the tube row's
// fuselage is ~50x under the E*A/L of the tube it names; see GEN_MATERIALS.tubeFabric), so the sim's elastic
// strain is not the metal's. Its FORCE is (the load test's own proxy, 65_gen_loadtest: "failure is a force
// threshold"): a member yields at sigY x A, A its billed section (61_gen_frame bm.A = lin / rho at its gauge).
// What happens AFTER yield is geometry, and the lattice's geometry is the aeroplane's own metres: a member
// whose rest length has moved 8 % has stretched 8 %. So the ultimate is an ELONGATION, the material's.
//   ty   tensile yield, Pa (phys.sigY, the row's own number: the load test's allowable)
//   tu   tensile ultimate, Pa: the force climbs linearly from ty*A to tu*A over the plastic strain etu
//        (bilinear hardening), and the member breaks there
//   etu  plastic strain at the tensile break: the UNIFORM elongation (before necking), not the 2-inch gauge
//        figure, because a lattice member is 0.5-1.5 m long and a neck is a few millimetres of it
//   cy   compressive yield, Pa: the row's governing compression allowable (sigY is defined that way)
//   ecu  plastic shortening at which a member in compression has KINKED (a tube buckled flat, a spruce spar
//        crushed through): it carries nothing past it. A truss tube kinks long before the metal runs out.
// Sources (handbook class values, as GEN_MATERIALS.phys):
//   4130 normalized tube   MIL-HDBK-5J Table 2.3.1.0(b): Ftu 95 / Fty 75 ksi (x1.27 on sigY), elongation
//                          10-12 % (S-basis), uniform ~8 %. Kink: AC 43.13-1B 4-46 treats a dented / bent
//                          tube as unairworthy past a few % of its diameter; 3 % of length is folded.
//   Sitka spruce           USDA FPL-GTR-190 Wood Handbook (2010) Table 5-3a, 12 % MC: compression parallel
//                          38.7 MPa (the row's sigY), MOR 70 MPa; ANC-18: tension parallel ~ the MOR.
//                          Tension is BRITTLE (it breaks at ~0.6 % strain with no plastic range: ty = tu);
//                          compression crushes and keeps crushing (Bodig & Jayne, Mechanics of Wood: a
//                          plateau to ~2-3 % before the fibres kink through).
//   2024-T3 sheet          MIL-HDBK-5J Table 3.2.3.0(b): Ftu 64 / Fty 47 ksi (x1.36), elongation 15 %,
//                          uniform ~10 %. A riveted skin-stringer field folds in compression early: 3 %.
//   6061-T6 tube           MIL-HDBK-5J Table 3.6.2.0(b): Ftu 42 / Fty 35 ksi (x1.20), elongation 10 %,
//                          uniform ~6 %.
//   carbon / epoxy         no yield (GEN_MATERIALS.carbon): linear to failure; ty = tu, etu 0. G2047 (DMG-COMPOSITE):
//                          the LAMINATE's, not the UD fibre's - the 1500 MPa this row carried is a 0-degree UD coupon
//                          (T300 / AS4 UD 1.4-2.1 GPa); a lattice member stands for a skin (QI or +-45 woven) with its
//                          caps, and a QI carbon/epoxy laminate breaks at 0.5-0.65 GPa in tension (MIL-HDBK-17-2 /
//                          CMH-17 Vol 2, AS4/3501-6 and T300 fabric [0/45/90/-45]s, AS RECALLED): 600 MPa. Compression
//                          ~0.6 x tension (CMH-17's QI and open-hole figures; compression after impact lower still): 360.
//   E-glass / epoxy        G2047: a QI / woven E-glass laminate 250-350 MPa in tension (MIL-HDBK-17-2 7781/epoxy
//                          warp ~400 on its axes, ~half at 45 deg; Rutan's BID / UNI wet layup class, AS RECALLED):
//                          300 MPa; compression 0.6 x: 180. Interlaminar (short-beam) shear 40-60 MPa (carbon 70-90):
//                          the delamination - where the plies part, at a bond, round a fitting.
//   COMPOSITES BREAK BRITTLE (both rows, G2047; 30_solver.js dmgMember / beamKink / beamYield):
//     - no plastic set either way: tension breaks at its strength (etu 0); compression past cy is crushed through
//       at once (ecu 0: broken, its kink floor still pushes - the crushed shell is still in the way);
//     - a seeded SCATTER (scat, +-): a laminate's strength CoV is 5-10 % (CMH-17's B-basis spreads; a hand
//       layup the wide end), applied to the plain members as spruce's 15 % is;
//     - its FITTINGS (a metal fitting potted or bolted into the laminate) break in the laminate round the bolt at
//       fitE of the laminate (Hart-Smith, NASA CR-144899 / CR-3271, 1976-80: a bolted composite joint's efficiency
//       seldom over 0.5 of the unnotched laminate; a metal one 0.7-0.9), not the steel's 1.15;
//     - its GLUE LINES (bond: a rib, a box web, the moulded shell's halves at the centreline, the cabin-to-
//       tailcone joint) at 0.6-0.8 of the member (D1a's bond row, the seeded scatter);
//     - BENT SIDEWAYS (a trunk at a point along it) a laminate member does not fold and hang on: it cracks at
//       its fracture moment (thf 0), or sooner where its SANDWICH lets go first - the core in shear: a panel
//       strip of the member's own section (two skins of tS, b = A / 2 tS wide) over a foam core cC deep carries
//       a transverse load P = 2 tauC b cC (the core's shear on both sides of the load) before the skin parts from
//       the core: PVC foam H60-H80 0.8-1.2 MPa in shear (Divinycell / Airex datasheets), 3/8 in (9.5 mm) cores
//       and 2-3 plies a skin (Rutan's VariEze / Long-EZ, the Glasair's, AS RECALLED) - the delamination of a
//       sandwich, broken 'core'.
//   fabric covering        NOT A MEMBER (cover is mass only, 60_gen_spec), so nothing reads this row: AC
//                          43.13-1B Table 2-1, grade A cotton 80 lb/in new (14 kN/m), a polyester system
//                          (Ceconite, Poly-Fiber STCs) at or over it, ~15-20 % elongation. A fabric wing's
//                          MEMBERS are its spruce spars (GEN_SURF_MATERIALS.fabric.phys = the wood row).
//   thf  the FOLD ANGLE (rad) at which a member BENT SIDEWAYS (a trunk at a point along it) has torn through: the
//        sum of the two arms' rotations at the bend. Its plastic moment is ty x Z_p, Z_p a thin tube's A D / pi with
//        D / wall = GEN_CRASH_TUBE_DT (1" x 0.035" 4130 is 29; a lattice member of any material is read as that tube
//        of its own area - the spruce spar's 0.11 m equivalent tube carries 3.2 kN m, a real 3/4 x 5 1/2" spar 0.9
//        about its weak axis and 6.5 about its strong one). A welded or riveted tube folds flat and still hangs on
//        (Jones, Structural Impact, ch. 3: a tube's hinge runs to large rotations before it tears): 1.2 rad steel,
//        0.8 the aluminiums (lower elongation). Spruce breaks in bending at about span / 25 of deflection (Wood
//        Handbook ch. 5, work to maximum load): 0.12 rad. Carbon, glass: 0 (G2047: a laminate cracks, above).
const GEN_CRASH_TUBE_DT = 30;
// G1898 (DEFORM COORDINATOR): THE DAMAGE LAYER'S DEFAULT - ONE CONSTANT. A build's params.damage (true / false) wins;
// else the page's ?damage=1|0 (FLYDIY_DAMAGE, the worker's from its init); else this. Off until DMG-D2 anchors the
// limits on the certificate (DEFORM-AND-BREAK §11.4: train 35 flips it); params.damage === false stays master's bits.
// DAMAGE ON (19 Oct 2026, the user: "if it does not have an impact on normal flight, we should go for it, and not chase
// milliseconds for now" - the crash's own stalls accepted as they are; ?damage=0 turns it off for a page)
const GEN_DAMAGE_DEFAULT = true;
// G1894 (DMG-TUNE): WHEN A BREAK GROUP LETS GO (DEFORM §4.4; the solver's beamBreak). A group is a part's attachment:
// the members joining it to the rest (D1a's fittings - in the lattice the bolt and the tube end are one member) - an
// engine mount's 10-12 tubes and bolts, a stab's 32, a wing root's 8-10. D1a let a group go WHOLE on ANY ONE member's
// break (BeamNG's breakGroupType 0), which is right for a group that is one bolt and wrong for one that is many:
// measured (reports/evidence/DMG-TUNE/groups.md), every group that let go in the standard crashes went on one member,
// most with the others at 0.2-0.6 of their limits - one mount tube kinking or one lug at its ultimate took the
// engine, one stab fitting of 32 the tailplane. Now:
//   - one member never lets a group of many go: a mount tube KINKING (crushed past its kink strain) is a bent joint,
//     not a released one - the rest of the joint still pulls, its own floor still pushes;
//   - the group lets go once its broken members carry `rel` of the group's tension capacity (the sum of its members'
//     break forces) - severed (a lug or bolt at its ultimate in tension, spruce's last ragged stage, a tube torn
//     through at its fold angle) or kinked (the kink floor pushes only: its pull is gone, so its share is lost): a
//     THIRD - with a third of its strength gone the rest carries 1.5 x its share, and a joint sized to its ultimate
//     (1.5 x its limit, FAR 23.303) has nothing left past it: the joint, not a member, has failed. (Measured: at a half
//     the Jodel's card read 6.14 g against the band's 6.14; at a third 6.06; at a quarter 6.05 - the crashes alike);
//   - a cluster's root cut (DMG-D3: the section's moment or torque, the joint judged whole) and a gate's hook
//     (sim.damageBreak: "this joint let go") release it whole, as before.
//   - GEAR-FALLS (the user, 4 Nov: "broken landing trains were really one of the first asks ... the plane has to behave
//     like it loses a connection, a wheel, a leg"): NOT a wheel's gear. One load member of a leg or a tailwheel, severed or
//     kinked, lets its joint go whole (30_solver gearGrp); its wires only snap. A float's struts keep the third.
const GEN_DMG_GROUP = { rel: 1 / 3 };
// G4103 (JOINT-TETHER; the user 13 Nov: "usually a couple of large parts stay together" - a direction; the PHYSICS sets
// the numbers): A KINKED MEMBER STILL HOLDS what its material keeps. A member crushed past its kink (G1813) kept only its
// floor (push): its pull was gone, so a buckled longeron parted the fuselage as if cut. A buckled tube is FOLDED, not
// severed - its wall is still one piece. It now keeps a TETHER, tension only, PLASTIC (it stretches, never springs back:
// G1898.6's lesson), by its material (GEN_CRASH row):
//   - a ductile tube or sheet (etu > 0: 4130, 6061, 2024): pulled, the fold OPENS first - at the force that folded it
//     (`rFold` x its kept crush force Ff: the hinge's plastic collapse load, the same mechanism run back) - until it is
//     straight again (its rest length Lr); then the creased wall carries `rDuct` x its strength (a fold's crease takes a
//     thin wall's outer fibre to ~t / 2r ~ 50 % strain against the 8-12 % elongation: cracked through on the fold's
//     outer half, the rest whole) and tears after `eDuct` x its uniform elongation (what the crease left);
//   - spruce (wood): crushed through, its fibres are kinked in a band (Wood Handbook ch. 5, compression failures: brash
//     in tension); tension is brittle (etu 0) - `rWood` x its strength, torn once back at its rest length;
//   - a laminate (carbon, etu 0, not wood): crushed is delaminated - no tether.
// While it holds, its two ends are ONE piece (pieces(): the verdict, the strips, the drawing's unparted kink); its tear is
// a parting (the piece event again).
// (G4104, the user 18 Nov on the electric trainer's nose-down: "a wing exploding into panels that end up perfectly cut ...
// these things are really getting torn" - the real composite wrecks keep their wings, a spar broken and the skin torn round
// it: a cracked laminate still holds by its FIBRES, rComp x its strength, torn once stretched eComp past its length at the
// crack - the fibres pulled out of the matrix)
const GEN_DMG_TETHER = { on: true, rFold: 1, rDuct: 0.5, eDuct: 0.5, rWood: 0.25, rComp: 0.2, eComp: 0.04 };
// G2040-G2043 (DMG-FABRIC): THE COVERING HOLDS THE WRECK - a cover tie per pair of frame nodes a covered panel spans
// once the frame under it has parted (the solver's tieEvent; 61_gen_frame parts.dmg.cover the panels). The covering is
// a MEMBRANE: tension only, no compression, no bending; slack until stretched past the length the covering has between
// those two nodes; it tears at its strain at break, by strain (never by a rate or a frame), one tie - one bay's worth
// of covering - at a time. Sources (AS RECALLED unless marked; A0 opens them before a number becomes a gate):
//   fabric  AC 43.13-1B Table 2-1: grade A cotton 80 lb/in new (14.0 kN/m), airworthy down to 70 % of new (56 lb/in,
//           9.8 kN/m: the replace-at); a polyester system's STC fabric is at or over it - Ceconite 102 108 lb/in (Aircraft
//           Spruce's catalogue page for P/N 09-00900, a search summary; the Ceconite / Poly-Fiber procedure manuals not
//           opened). Elongation at break 15-20 % (polyester; GEN_CRASH.fabric.etu = 0.15, the drawing's TEAR): the
//           lower is taken. Taken: 80 lb/in at 15 % - the floor every STC fabric meets, new; the replace-at and the
//           Ceconite 102 are the sensitivity rows (HANDOVER G2042). A wood aeroplane's ply (the Jodel) is covered in the
//           same doped fabric (the user's "fabric over ply"); the ply itself is the frame's members (glue lines).
//           The tie is linear to its strength at its strain at break (its modulus = strength / strain: 93 kN/m per unit
//           strain), and the doped cloth TAKES the energy: it unloads ru = 10 x stiffer than it loaded (the crimp and the
//           dope do not come back - a declared ratio, as TREE-CRASH's TK_RU), so a held piece swinging on its covering
//           loses 9/10 of each swing's stretch energy. slack: the covering is longer than the chord between two frame
//           nodes by the sag it draws between them (skin_break DRAPE_K 0.06 of the span: (8/3) 0.06^2 = 0.96 %).
//   sheet   2024-T3: Ftu 64 ksi (441 MPa, MIL-HDBK-5J Table 3.2.3.0(b) - GEN_CRASH.alloy's own source), elongation 15 %
//           (ibid.). A riveted panel whose rivet line has let go holds by TEARING: the ligament a tear runs through is
//           about one rivet pitch (AC 43.13-1B ch. 4: pitch 6-8 D, 1/8 in rivets on a light single's skin: ~25 mm), so a
//           panel's tie flows at Ftu t x 25 mm (the tear-out) and tears through at the sheet's 15 %. Gauges (a 172's
//           structural repair manual, as recalled): the fuselage 0.025 in, the wing 0.020 in, the tail 0.016 in.
//           Elastic at E t w_tear / L to the tear-out, then flat - the sheet's plastic tearing - to the 15 %.
//   carbon  no tie: the laminate is the structure (its members), brittle; nothing spans it once it has broken.
const GEN_COVER = {
  fabric: { tuN: 80 * 4.44822 / 0.0254, eu: 0.15, ru: 10, slack: (8 / 3) * 0.06 * 0.06, zeta: 0.05 },
  sheet:  { ftu: 441e6, eu: 0.15, wTear: 0.025, t: { fuselage: 0.025 * 0.0254, wings: 0.020 * 0.0254, tail: 0.016 * 0.0254 }, slack: 0, zeta: 0.05 },
  on: true,                  // (GATE DMGFABRIC --selftest: false - no tie is made)
};
const GEN_CRASH = {
  tubeFabric: { ty: 460e6, tu: 460e6 * 95 / 75, etu: 0.08, cy: 460e6, ecu: 0.03, thf: 1.2 },
  wood:       { ty: 70e6,  tu: 70e6,            etu: 0,    cy: 39e6,  ecu: 0.03, thf: 0.12 },
  alloy:      { ty: 345e6, tu: 345e6 * 64 / 47, etu: 0.10, cy: 345e6, ecu: 0.03, thf: 0.8 },
  aluTube:    { ty: 276e6, tu: 276e6 * 42 / 35, etu: 0.06, cy: 276e6, ecu: 0.03, thf: 0.8 },
  carbon:     { ty: 600e6, tu: 600e6,           etu: 0,    cy: 360e6, ecu: 0,    thf: 0,
                scat: 0.10, fitE: 0.5, tauC: 0.9e6, cC: 0.0095, tS: 0.0006 },
  glass:      { ty: 300e6, tu: 300e6,           etu: 0,    cy: 300e6, ecu: 0,    thf: 0,   // (8 Dec: cy 180e6 -> 300e6, GEN_MATERIALS.glass)
                scat: 0.10, fitE: 0.5, tauC: 0.9e6, cC: 0.0095, tS: 0.0008 },
  // (WEIGHT STUDY L4: the soft shell's 7075-T6 poles, MMPDS as recalled - 503 / 572 MPa, 11 % elongation; a pole FOLDS
  //  a long way before it tears: thf 1.0)
  softShell:  { ty: 503e6, tu: 572e6,           etu: 0.11, cy: 503e6, ecu: 0.03, thf: 1.0 },
  fabric:     { cover: true, tuN_m: 14e3, etu: 0.15 },   // reported only (above)
};
// the GEN_MATERIALS key a phys row is (surface rows share their structure's phys object)
function genPhysKey(ph) {
  for (const k in GEN_MATERIALS) if (GEN_MATERIALS[k].phys === ph) return k;
  return null;
}

// ===========================================================================
// GEN_SURF_MATERIALS (G213) — WHAT A WING OR A TAIL IS BUILT OF
// ===========================================================================
// The user, 2026-09-07: "In a plywood plane, the wing is wooden structure,
// but cloth on top. Only the leading edge is made of plywood. That also means
// that the list of materials for the wing is wrong; it should be carbon,
// steel, aluminium or fabric. Fabric being the default when the fuselage is
// either plywood or steel tubes ... The same goes for the fins and
// stabilisers. These are fabric wrapped on top of either a wooden or tubular
// structure."
//
// THE CONFUSION, AUDITED: a wing, a fin and a stab "as the aeroplane" took
// the FUSELAGE'S construction row — so a wood aeroplane grew a PLYWOOD wing:
// ply's finish and grammar (gimp pins, panel laps), ply's covering weight
// (1.35 kg/m2 for a skin that is 0.42 of fabric), ply's cd0. And the polar
// penalty (62_gen_aero) read the fuselage's row even when the wing had its
// own. This table is the flying surfaces' OWN vocabulary; GEN_MATERIALS
// stays the fuselage's, unchanged, because a fuselage of "fabric" is not a
// thing (that is tube + fabric) and the gates that sweep GEN_MATERIALS build
// fuselages from every row.
//
//   fabric  a wooden structure (spruce spars, built-up ribs, a ply D-box at
//           the leading edge) under doped fabric — the Jodel's and the
//           Cub's wing, and every wood or tube aeroplane's default
//   steel   4130 tube spars and ribs under the same fabric
//   alloy   the 2024 sheet wing, riveted — an alloy aeroplane's default
//   carbon  the moulded wing — a composite aeroplane's default
//
// The structure columns (phys, lin, k, c) are SHARED with the fuselage row
// they come from — a spruce spar flexes as spruce whether it is in a wing
// or a fuselage — and only what the COVER is differs: fabric's 0.42 plus the
// D-box's share of ply (about a third of the wetted skin, both faces) is
// 0.80 kg/m2 against ply's 1.35 for the whole skin.
const GEN_SURF_MATERIALS = {
  // ...and it FLEXES MORE than a ply-covered one: the ply skin of the wood
  // row's wing is a stressed shell and most of its torsional and a share of
  // its bending stiffness; fabric carries neither. A THIRD of the ply
  // wing's k, twice the tube wing's (G213.1: 2/3 put the stock aeroplane at
  // 92 integrator substeps against GATE MOUNT's 80; a third holds 64 — the
  // integrator's budget set the number where no measurement could), the
  // damping in proportion.
  fabric: { name: 'wood + fabric', phys: GEN_MATERIALS.wood.phys,
            lin: GEN_MATERIALS.wood.lin,
            k: { fus: GEN_MATERIALS.wood.k.fus, wing: 1.0e6,
                 gear: GEN_MATERIALS.wood.k.gear },
            c: { fus: GEN_MATERIALS.wood.c.fus, wing: 700,
                 gear: GEN_MATERIALS.wood.c.gear },
            cover: 0.80, price: 50, cd0: 0.0022, clmaxK: 1.00, shop: 'wood',
            // the Cub's wing corroborated the row at 550 kg; the cloth stays cloth
            refGross: 550, coverGauged: false },
  steel:  { name: 'steel tube + fabric', phys: GEN_MATERIALS.tubeFabric.phys,
            lin: GEN_MATERIALS.tubeFabric.lin, k: GEN_MATERIALS.tubeFabric.k,
            c: GEN_MATERIALS.tubeFabric.c,
            cover: 0.42, price: 42, cd0: 0.0022, clmaxK: 1.00, shop: 'tube',
            refGross: 550, coverGauged: false },
  // THE ALUMINIUM SPAR UNDER FABRIC (REAL-FIGURES-3, the user 9 Nov): the PA-18's wing and the Carbon Cub's -
  // extruded aluminium spars, stamped aluminium ribs, an aluminium leading edge, fabric over all. The members are
  // the alloy row's (2024 extrusions), the cloth carries no torsion (the fabric row's wing k), and the cover is the
  // cloth plus the leading edge's sheet and the lighter metal ribs: between the tube row's 0.42 and the wooden
  // row's 0.80 (whose ribs are spruce and whose D-box is ply). Built in the metal shop
  fabricAlu: { name: 'aluminium spar + fabric', phys: GEN_MATERIALS.alloy.phys,
            lin: GEN_MATERIALS.alloy.lin,
            k: { fus: GEN_MATERIALS.alloy.k.fus, wing: 1.0e6, gear: GEN_MATERIALS.alloy.k.gear },
            c: { fus: GEN_MATERIALS.alloy.c.fus, wing: 700, gear: GEN_MATERIALS.alloy.c.gear },
            cover: 0.55, price: 55, cd0: 0.0022, clmaxK: 1.00, shop: 'metal',
            refGross: 794, coverGauged: false },
  // G466: the ultralight's wing and tail — two 6061 tube spars, formed
  // ribs, drag cables, Dacron sewn on (see GEN_MATERIALS.aluTube)
  aluFabric: { name: '6061 tube + Dacron', phys: GEN_MATERIALS.aluTube.phys,
            lin: GEN_MATERIALS.aluTube.lin, k: GEN_MATERIALS.aluTube.k,
            c: GEN_MATERIALS.aluTube.c,
            cover: 0.20, price: 30, cd0: 0.0022, clmaxK: 1.00, shop: 'tube',
            refGross: 476, coverGauged: false,
            // UL-WING (9 Nov): the lattice's stand-ins (the strut fan's hidden members, the plan's drag diagonals and rib
            // members) bill 0.25 of the row's density: a tube-and-cable wing's compression tubes and drag wires. [TUNE] on
            // the Chinook (172-209 kg) and the Ruckus's wing (the user's internals model: two tube spars, formed ribs)
            standInK: 0.25 },
  // A WING'S SKIN IS NOT A FUSELAGE'S (PERF STUDY chantier 1, 2026-09-15):
  // the fuselage rows' cover carries frames, doors, floors and windows in
  // its 4.5 kg/m2; a wing panel is skin, stringers and ribs — a GA alloy
  // wing weighs 2.5-3 kg/m2 of its wetted surface (a 172's 105 kg over 32
  // m2 with its spars), a composite one 1.5-2. Measured with the box's webs
  // billed as skin (GEN_RULES.boxWebK): the RV-alike's wing 173 -> ~90 kg,
  // the 172's 180 -> ~110.
  // ...AND A TAIL'S SKIN IS NOT A WING'S (G457, the 172's forward mass): a
  // stressed-skin row's `cover` already carries the stringers and ribs, and
  // the tail class billed its members at GEN_RULES.tailSection of a wing
  // spar ON TOP — the 172's empennage read 38 kg (cover 24 + members 11 +
  // posts) where a 172R's stab, elevator, fin and rudder weigh ~23. A tail
  // is skinned thinner than a wing (0.5 mm against 0.6-0.8) and its spars
  // are channels, not beams: `tail.cover` scales the row's cover on the
  // tail, `tail.section` replaces GEN_RULES.tailSection for its members.
  // The cloth rows say nothing here — cloth is cloth, and their members ARE
  // the structure (the J-3's 14-16 kg fixed tailSection at 0.20).
  // (G461: 0.75 -> 0.70 — a 172's stab skin is 0.5 mm, 1.35 kg/m2 per
  // wetted m2, ~1.85 with its ribs and stringers = 0.70 of the wing row's 2.6)
  alloy:  Object.assign({}, GEN_MATERIALS.alloy,  { shop: 'metal', cover: 2.6,
            tail: { cover: 0.70, section: 0.10 } }),
  carbon: Object.assign({}, GEN_MATERIALS.carbon, { shop: 'composite', cover: 1.6,
            tail: { cover: 0.70, section: 0.10 } }),
  // G2047 (DMG-COMPOSITE): the glass glider's wing - the carbon row's moulded wing in glass, its cover x1.25 as
  // the fuselage rows' (GEN_MATERIALS.glass)
  glass:  Object.assign({}, GEN_MATERIALS.glass,  { shop: 'composite', cover: 2.0,
            tail: { cover: 0.70, section: 0.10 } }),
  // THE FOOT-LAUNCH D-TUBE (WEIGHT STUDY, 12 Nov; the user: "offer the ultralight options, but with the cost in terms of
  // rigidity ... if I put such a lightweight wing on another plane, it should probably break"): the Archaeopteryx's,
  // the Swift's, the Atos's wing - a carbon D-box leading edge, carbon ribs, a film / fabric aft. Carbon's phys, its
  // members at 0.3 of the moulded row's rate and its cover at 0.6 kg/m2 (1.6), its springs at half. BUILT FOR A WEIGHT:
  // `buildKg` is the aeroplane it was designed for, and three things follow (the frame, the certificate):
  //   - its gauge thins below it but never grows past it ((buildKg / refGross)^e caps GEN_GAUGE.hi);
  //   - its members' section has no floor (`noFloor`: the section is what was paid for), its springs no gain past it;
  //   - it is CERTIFIED as if its aeroplane weighed buildKg (66_gen_cert: its members' limit loads x min(1, buildKg /
  //     W0)), so on a heavier aeroplane it breaks where its physics says. Measured (weight_proto/, the garage's destroy
  //     bench): the Archaeopteryx 6.3 g (certified), a Cub 3.7 g, a C172 2.7 g, a Caravan 1.6 g - the spar folding at
  //     its root. Without the certificate's part, a 31 kg wing on the C172 held 6 g: the exploit GATE LIGHTWING keeps shut.
  // (WS-524: skinShear false - the D-tube's skin is its nose cell only, the rest is fabric: its ribs and drag diagonals
  //  are the wing's own shear and drag path, billed whole. The Archaeopteryx is validated)
  dtube:  Object.assign({}, GEN_MATERIALS.carbon, { skinShear: false, name: 'foot-launch D-tube', shop: 'composite', cover: 0.6,
            lin: Object.assign({}, GEN_MATERIALS.carbon.lin, { wing: GEN_MATERIALS.carbon.lin.wing * 0.3 }),
            k: Object.assign({}, GEN_MATERIALS.carbon.k, { wing: GEN_MATERIALS.carbon.k.wing * 0.5 }),
            refGross: 190, buildKg: 250, noFloor: true, kFloorK: 0.7,
            tail: { cover: 0.70, section: 0.10 } }),
};
// what a surface that says nothing is built of, by the fuselage it hangs on.
// THE WING: fabric over a wooden structure on both a wood and a tube
// aeroplane (the user's ruling; a Cub's spars are not its fuselage's tubes).
// THE TAIL: "fabric wrapped on top of either a wooden or tubular structure"
// — and the structure is the fuselage's: a tube aeroplane's fin post and
// stab spars are welded tube, so its tail is `steel`, a wood aeroplane's
// is `fabric`. Measured reason for the split (G213, the test-section
// session): handing a tube aeroplane's tail the wooden row halved its
// stiffness (k.fus 8.0e5 -> 4.15e5) and the stab rolled 3.7 deg against the
// mains through a taxi, over GATE TAKEOFF's 3.5 deg bar set with the tube.
const GEN_SURF_DEFAULT = { tubeFabric: 'fabric', wood: 'fabric',
                           alloy: 'alloy', carbon: 'carbon', aluTube: 'aluFabric', glass: 'glass',
  softShell: 'aluFabric' };   // (L4: a tent's wing and tail are the ultralight's sail)
const GEN_SURF_DEFAULT_TAIL = { tubeFabric: 'steel', wood: 'fabric',
                                alloy: 'alloy', carbon: 'carbon', aluTube: 'aluFabric', glass: 'glass',
  softShell: 'aluFabric' };   // (L4: a tent's wing and tail are the ultralight's sail)
// the tokens a saved spec may still carry from before G213, read as what
// they always meant on a flying surface: a "wood" wing was fabric over
// wood, a "tubeFabric" wing was fabric over tube
const GEN_SURF_LEGACY = { wood: 'fabric', tubeFabric: 'steel' };
// which: 'wing' (plane k) | 'fin' | 'stab'
function genSurfKey(S, which, k) {
  const w = which === 'wing' ? (S.wings && S.wings[k || 0]) : null;
  const raw = which === 'wing' ? (w && w.material)
            : which === 'fin' ? (S.tail && S.tail.finMaterial)
            : (S.tail && S.tail.stabMaterial);
  const key = raw == null ? null
            : (GEN_SURF_MATERIALS[raw] ? raw : (GEN_SURF_LEGACY[raw] || null));
  // a resolved spec carries `material`; a raw one only `fuselage.material`
  const fus = S.material || (S.fuselage && S.fuselage.material);
  const D = which === 'wing' ? GEN_SURF_DEFAULT : GEN_SURF_DEFAULT_TAIL;
  // THE TAIL FOLLOWS A CHOSEN WING (WEIGHT STUDY L2, 12 Nov, the user: "have the tail material just follow the wing
  // material"): a tail that says nothing is built as the wing when the wing's construction was CHOSEN (wings[0].material
  // stated); a wing left to the aeroplane leaves the tail to the fuselage as before - the Cub's welded tail under its
  // wooden wing stays (G213's measured reason). Measured: of the 33 cards only the Archaeopteryx's tail moves; no saved
  // build in builds/ states a wing over a silent tail.
  if (!key && which !== 'wing') {
    const w0 = S.wings && S.wings[0] && S.wings[0].material;
    const wk = w0 == null ? null : (GEN_SURF_MATERIALS[w0] ? w0 : (GEN_SURF_LEGACY[w0] || null));
    // (...a wing CHOSEN, not named: the wing's own default said out loud is the aeroplane's, and the tail stays the
    //  aeroplane's too - GATE BUILD G116/G213/G117: naming the default changes nothing)
    if (wk && wk !== GEN_SURF_DEFAULT[fus]) return wk;
  }
  return key || D[fus] || 'fabric';
}
function genSurfMaterial(S, which, k) {
  return GEN_SURF_MATERIALS[genSurfKey(S, which, k)];
}

// ===========================================================================
// GEN_BUILD_GRAMMAR (G68) — HOW EACH CONSTRUCTION SHOWS ITSELF
// ===========================================================================
// The four rows above already move physics and have always moved NOTHING you
// can see: the longest-standing open playtest item in HANDOVER is "Structure
// has no visual feedback ... Four materials look identical". This is the
// other half of each row — what an aeroplane built that way actually looks
// like, in metres, so the fasteners and seams land on the real structure
// instead of being a decorative tiled texture (the user's own objection).
//
// It lives HERE, beside GEN_MATERIALS, because it is the same fact seen from
// the other side. `alloy.cd0`'s own comment already reads "flush rivets, but
// laps and oil-canning" — the grammar was documented in a comment and not
// implemented.
//
// EVERY LENGTH IS METRES, and every one is a real number rather than a chosen
// one. The renderer consumes them through the G66 surface field, whose sL and
// sC are also metres, so a 25 mm rivet pitch is 25 mm on the aeroplane at any
// size of aeroplane.
//
// THE PITCHES ARE NOT THE CAGE'S RING SPACING, and must not be. The cage's
// rings sit at ANATOMY stations (pillars, bulkheads, the tailpost) 0.6-1.5 m
// apart, and the boom is a single ~4 m bay with no ring in it at all (seen
// directly in G66's lattice view). A real airframe carries frames every
// 0.38-0.50 m regardless. So the frames run at their own metric pitch along
// sL and the cage's own rings get a HEAVIER line on top — which is also what
// a real frame diagram looks like, bulkheads being frames like any other.
const GEN_BUILD_GRAMMAR = {
  // 4130 tube + Ceconite. THERE ARE NO FASTENERS IN THE COVERING AT ALL: the
  // fabric is cemented and sewn to the frame and there is nothing to rivet.
  // Everything you see is the STRUCTURE PUSHING THROUGH A MEMBRANE, which is
  // why this row is all tape and sag and no heads.
  tubeFabric: {
    name: 'tube + fabric',
    // THE FRAMES DO NOT PRINT (G206, the user: Cubs "seem very flat on the
    // fuselage. You can see the internal structure slightly (especially the
    // longitudinal beams of the boom)"). The covering touches only the
    // STRINGERS — wooden battens laid fore-aft over the formers — and the
    // truss bays behind them never touch it, so nothing prints at a frame
    // pitch. framePitch 0.42 put a tape AND a sag at every bay, which with
    // the stringers' own made a quilt. The real formers the generator knows
    // about (the cage's rings, uG4.x) still take their faint line.
    // ...AND NEITHER DO THE STRINGERS (2026-09-10, the user: "set frame pitch
    // and stringer pitch both to zero for tubes + fabric — the cub settings").
    // G206 took the frames out and left a 0.16 m stringer pitch behind, so a
    // Cub still wore twenty fore-aft ridges down each flank. It is the user's
    // own ruling twice over and it is also the right one: a light steel-tube
    // fuselage is fabric on a TRUSS, and there are no stringers between the
    // longerons to print at all — the flank is a flat panel with the four
    // longerons at its edges, which is exactly what a Cub's flank is. The
    // REAL members the generator knows about (the cage's own rings and rails,
    // uG4.x) still take their faint line, so nothing that IS there vanishes.
    // Both pitches at zero also switch the tape and the sag off by
    // construction — each rides `aeroNear(m, pitch)`, which answers 1e3 at
    // pitch 0 — and that is the flatness the ruling asks for.
    framePitch: 0,
    stringerPitch: 0,
    panelAlong: 0, panelAround: 0,   // one envelope: no panels, no lines
    // KEPT, THOUGH NOTHING NOW DRAWS THEM at these pitches: the tape width
    // and the sag fraction are the FABRIC's numbers, not the pitch's, and the
    // material lab still dials both pitches back up over them. Zeroing the
    // rows as well would lose the measurement and gain nothing.
    tape: { w: 0.018, rise: 0.0009 },
    sag: { frac: 0.004, exp: 1.4 },
    dish: 0,
    fastener: null,
    seam: null,
    rough: { member: -0.04, seam: 0 },   // dope pools slightly on a tape
  },
  // spruce + birch ply. Pinned and glued: the pins are a STIPPLE under dope,
  // not bright dots, and they follow every glue line.
  // FABRIC OVER A STRUCTURE, the wing's and the tail's own (G213): the same
  // grammar as tube + fabric — rib tapes and sag, no fasteners — because what
  // prints through a fabric cover is the ribs under it, whatever they are
  // made of. Two keys, one look; GEN_SURF_MATERIALS says what they weigh.
  // Filled from tubeFabric's row below the table.
  fabric: null,
  steel: null,
  // THE USER'S OWN, off the lab (G217): wider bays, a wider and FLAT tape
  // (the members do not telegraph at all through a varnished ply skin), no
  // sag, and the look carried by a shallow per-bay dish and a proud pinned
  // fastener. The numbers are theirs; the reasons in the lines below are the
  // ones the table was built on and still hold.
  wood: {
    name: 'spruce + ply',
    framePitch: 0.555,
    stringerPitch: 0.330,
    panelAlong: 1.88,        // a ply sheet is 1220 x 2440 and scarfs at a frame
    panelAround: 0.86,       // and will not wrap much past this
    tape: { w: 0.044, rise: 0 },         // the frame under the skin: nothing
    // A STRESSED PLY SKIN IS FLAT (G206): glued to every longeron and frame,
    // it neither sags nor dishes between them at 0.22 m — a Jodel's flank is
    // dead flat with the members ghosting through and a scarf or two. The
    // 0.3 mm dish per cell, quadrupled by the old single gain, was a quilt.
    sag: { frac: 0, exp: 2.0 },
    dish: 0.00065,           // G217: the user's, and it BULGES rather than dishes
    // pins on the glue lines, at the size the user dialled them to read at
    // ...and the row is 15 mm, not the 12.5 the lab was left at: the mask
    // clips a head wider than 2/3 of its band, so a 9.8 mm screw in a
    // 12.5 mm row came out as a stripe rather than a head (GATE SKINMAT's
    // own rule, and it is why the row is stated beside the head).
    fastener: { kind: 'nail', pitch: 0.040, rowW: 0.015,
                dia: 0.0098, rise: 0.0008 },
    seam: { width: 0.0015, step: 0.00025 },  // a 10:1 scarf, sanded flush-ish
    rough: { member: 0.0, seam: 0.065 },
  },
  // 2024-T3 semi-monocoque. The loudest grammar, and where believability is
  // won: A RIVET IS A LOAD PATH. It exists only where the skin meets a frame,
  // a stringer, a spar cap or another sheet — never in the middle of a panel.
  alloy: {
    name: '2024 alloy sheet',
    framePitch: 0.45,        // 380-500 mm; the C172 is ~20 in
    stringerPitch: 0.14,     // 100-180 mm on a light aeroplane
    panelAlong: 1.0, panelAround: 0.55,
    tape: { w: 0.012, rise: 0.00008 },   // the frame telegraphing through
    sag: { frac: 0, exp: 1 },
    // OIL-CANNING, and it is what makes metal read as metal in raking light.
    // 0.5-2 mm, and it DISHES IN more than it bulges out — hence the sign.
    // IRREGULAR since G206: the shader dishes one bay in two, each its own
    // depth, bent again by the large-scale field — a dish in every cell at
    // one sine was a waffle whatever this number said.
    dish: -0.0012,
    // AN470 universal: 4.8 mm across, 1.4 mm proud, 20-25 mm pitch (the 4D-6D
    // design rule). EDGE DISTANCE is 2D, so the row sits 5-8 mm INSIDE the
    // sheet edge rather than on it — a cheap, strong, specific cue, and it
    // falls out for free here because the row is on the member and the panel
    // line is beside it.
    fastener: { kind: 'rivet', pitch: 0.024, rowW: 0.016,
                dia: 0.0048, rise: 0.0014 },
    // lap: 20-25 mm overlap, one sheet thickness of step
    seam: { width: 0.022, step: 0.0008 },
    rough: { member: 0.02, seam: 0.06 },
  },
  // carbon over foam. ALMOST NOTHING, AND THAT IS THE LOOK — the point of a
  // moulded structure is that it has no fasteners and no seams in the flying
  // surfaces. Getting this row right means resisting the urge to add detail.
  carbon: {
    name: 'carbon + epoxy',
    framePitch: 0, stringerPitch: 0,     // nothing telegraphs through a moulding
    panelAlong: 0, panelAround: 0,
    // ONE line, at the waterline, because that is where the mould splits —
    // and the waist rail is exactly sC = 0, so it costs a single comparison
    partingAtWaist: 0.003,
    tape: { w: 0, rise: 0 },
    sag: { frac: 0, exp: 1 },
    dish: 0,
    // 5-10 mm weave print-through at ~0.05 mm is the whole difference between
    // "moulded" and "plastic"; it rides the finish's own twill sheet
    fastener: null,
    seam: null,
    rough: { member: 0, seam: 0.03 },
  },
};
// `alias` says these two are tube + fabric's grammar ON PURPOSE (GATE
// SKINMAT's duplicate check is for copy errors and steps over declared ones)
GEN_BUILD_GRAMMAR.fabric = Object.assign({}, GEN_BUILD_GRAMMAR.tubeFabric,
                                         { name: 'wood + fabric', alias: 'tubeFabric' });
GEN_BUILD_GRAMMAR.steel  = Object.assign({}, GEN_BUILD_GRAMMAR.tubeFabric,
                                         { name: 'steel tube + fabric', alias: 'tubeFabric' });
// G466: the ultralight's sail over its bolted tube reads like doped fabric
// over a truss — the same grammar, its own name
GEN_BUILD_GRAMMAR.aluTube   = Object.assign({}, GEN_BUILD_GRAMMAR.tubeFabric,
                                            { name: '6061 tube + Dacron', alias: 'tubeFabric' });
GEN_BUILD_GRAMMAR.aluFabric = Object.assign({}, GEN_BUILD_GRAMMAR.tubeFabric,
                                            { name: '6061 tube + Dacron', alias: 'tubeFabric' });
// (REAL-FIGURES-3's aluminium spar under fabric: what prints through the cloth is the ribs, so the fabric grammar
// under its own name - GATE SKINMAT holds every construction to a grammar row)
GEN_BUILD_GRAMMAR.fabricAlu = Object.assign({}, GEN_BUILD_GRAMMAR.tubeFabric,
                                            { name: 'aluminium spar + fabric', alias: 'tubeFabric' });
// G2047: a glass moulding reads as the carbon one - no fasteners, no seams, the mould's parting line
GEN_BUILD_GRAMMAR.glass = Object.assign({}, GEN_BUILD_GRAMMAR.carbon, { name: 'glass + epoxy', alias: 'carbon' });
// the foot-launch D-tube: its moulded D-box is what shows (the film aft is taut, no rib print at this scale)
GEN_BUILD_GRAMMAR.dtube = Object.assign({}, GEN_BUILD_GRAMMAR.carbon, { name: 'foot-launch D-tube', alias: 'carbon' });
// (L4) the soft shell: a sewn skin over poles reads as the sail over its tube
GEN_BUILD_GRAMMAR.softShell = Object.assign({}, GEN_BUILD_GRAMMAR.tubeFabric, { name: 'poles + ripstop', alias: 'tubeFabric' });


// ===========================================================================
// GEN_ACCESS (G82) — WHAT AN AEROPLANE HAS TO HAVE ON THE OUTSIDE OF IT
// ===========================================================================
// The third table in this file, and it is one more fact seen from one more
// side. GEN_MATERIALS says what a construction WEIGHS and DRAGS;
// GEN_BUILD_GRAMMAR says what it LOOKS LIKE; this says what has to be BOLTED
// TO IT so the thing can be fuelled, inspected, flown and tied down.
//
// It is this file's own long-standing gap, written out at last. HANDOVER's
// G68 list has carried it for two chantiers:
//
//   "No access panels, no inspection rings, no fuel caps. GEN_ACCESS is
//    designed (a declared table of REQUIREMENTS, each naming what it serves
//    and a placement rule, resolved against built geometry and SNAPPED to
//    structure) and not written. The acceptance test for it is stated: you
//    can point at any hatch and say what is behind it, and no tank means no
//    fuel cap."
//
// ---------------------------------------------------------------------------
// EVERY ROW NAMES WHAT IT SERVES, AND THAT IS THE POINT OF THE TABLE.
//
// `serves` is not a comment. It is the answer to the acceptance test, it is
// what the verdict prints, and GATE ACCESS fails a row that leaves it empty.
// An aeroplane with a hatch nobody can explain has decoration on it, and
// decoration is what this arc exists to avoid — the ruling is already on the
// record for wear: "a hand-placed smudge is decoration, and decoration does
// not survive the aeroplane changing shape under it".
//
// So there is no row for "a panel, about here, because it looks bare". Every
// one is a thing a real aeroplane cannot do without, and the ones this
// particular aeroplane does not need do not appear on it.
//
// ---------------------------------------------------------------------------
// `need(R)` IS THE HALF THAT MAKES IT HONEST.
//
// R is a REQUIREMENTS RECORD, not a spec: a small flat reading of what the
// aeroplane is, which both front doors below produce. That indirection is the
// airframe contract's own, for its stated reason — objAirframe and
// cageAirframe reach one meshAirframe "instead of two that can drift". The
// game spec and the cage editor's parameters are two descriptions of one
// aeroplane, and this table must not learn either of them.
//
// `need` returns HOW MANY, so 0 is the honest answer and not a special case:
//   no tank                  -> no filler cap
//   minimal panel, no radio  -> no aerials at all, which is a visible and
//                               correct difference between two aeroplanes
//   no cargo bay             -> no baggage door
//   carbon                   -> no laced ring and no screwed panel: you do
//                               not cut an inspection hole in a moulding,
//                               and not having any is the point of one
//
// ---------------------------------------------------------------------------
// THE PLACEMENT RULE IS METRIC, AND THEN IT IS SNAPPED.
//
// `at(R)` returns { sL, lv }. sL is METRES aft of the firewall, because a
// station is a real distance: a fitting 300 mm behind the cabin is 300 mm
// behind the cabin on any aeroplane. `lv` is the RAIL it sits on — 0 keel,
// 1 floor, 2 waist, 3 band, 4 ceiling, 5 roof, fractions in between — plus
// the two names the rails do not cover, 'crown' and 'keel', which mean the
// CENTRELINE at the top and at the bottom.
//
// ROUND THE SECTION IS A PLACE, NOT A DISTANCE, and getting that wrong cost
// two rewrites. Metres round the section fail because a fuselage SHRINKS:
// "0.67 m below the waist" is on the belly at the cabin and 300 mm off the
// aeroplane at the tailpost, so the tail tie-down silently never appeared at
// all. A fraction of the measured arc fails for a subtler reason — the arc
// has to be sampled over a fore-aft window, and the window's maximum
// overshoots the section at its aft end. `lv` needs no measurement: it is
// exact at every station, and "on the keel" means the same thing everywhere.
//
// `snap` then rounds the STATION onto real structure, which _fit_site.js does
// as an integer rounding rather than a search, because the field's st IS an
// integer at every ring.
//
// MOST FITTINGS WANT 'bay', NOT 'ring'. An access panel goes BETWEEN two
// frames, because a frame is precisely what it is there to reach past; a
// panel centred on a former is the tell that a hatch was placed by eye. The
// exceptions are the ones that bolt THROUGH structure — a step, a tie-down,
// an aerial doubler — and they take 'ring' for the same reason.
//
// ---------------------------------------------------------------------------
// SIDES. sC and lv are mirrored across the spine and the keel by construction
// (_cage_gen.js:180), so a metric site names a point on EACH flank and 'both'
// is the cheap case. A one-sided fitting is declared here and drawn into its
// own group, because GATE GEN asserts the aeroplane mirrors and `pitot` has
// had to do exactly that since G5 (63_gen_skin.js:436).
//
// `on` NAMES WHOSE SKIN IT IS. The fuselage cage, the wing loft and the cowl
// are three different surfaces with three different coordinates, and a row
// says which one it belongs to rather than pretending there is one. G83
// places the body's; the wing's and the cowl's are G84. A row is DECLARED
// here the moment the aeroplane needs it, even if its placer is not written
// yet — because the alternative is a wing-tank aeroplane that silently has no
// filler cap anywhere, which is the acceptance test failing quietly, and
// quietly is how this gap survived two chantiers already.
//
// EVERY DIMENSION IS METRES, and every one is a real number rather than a
// chosen one — the rule GEN_BUILD_GRAMMAR set, and the reason its rivet pitch
// is 24 mm and not "small".
const GEN_ACCESS = {
  // -------------------------------------------------------------------------
  // FLUIDS — the openings named first, and the ones with the strictest
  // justification: each is where a fluid enters or leaves, so where it goes
  // is decided by where the fluid is.
  // -------------------------------------------------------------------------
  fuelCap: {
    name: 'Fuel filler cap',
    serves: 'the fuel tank',
    // THE ACCEPTANCE TEST, IN ONE LINE: no tank, no cap. And a wing tank's
    // cap is not on the fuselage at all — GEN_TANKS already says where the
    // fuel is, so this row does not get an opinion about it.
    need: R => (R.tank === 'nose' && R.fuelL > 0) ? 1 : 0,
    // ahead of the windscreen on the cowl deck: where a nose tank is filled
    // from, and why a Cub's cap sits in front of the pilot's face
    // ON THE CROWN, AND WELL FORWARD. Two things about the nose had to be
    // measured rather than assumed: it has NO ROOF RAIL at all (its ring is
    // deck/floor/keel, so lv 5 does not exist forward of the firewall), and
    // its "deck" sits at WAIST height — the nose is a slender cone whose top
    // is the waist line. So the crown query is the right one and it lands on
    // the top of the nose, which is where a Cub's cap is. At sL -0.10 it hits
    // the windscreen and is correctly refused; -0.35 is clear of it on every
    // build in the battery.
    at: () => ({ sL: -0.35, lv: 'crown' }),
    snap: 'bay', side: 'centre',
    // G2808 (E8): with a fuel sight gauge fitted, its wire stands up through the cap (_fit_gen.js capSight)
    form: R => (Array.isArray(R.items) && R.items.includes('fuelSight')) ? 'capSight' : 'capProud',
    size: { d: 0.075, h: 0.014, wire: 0.11 },
  },
  fuelCapWing: {
    name: 'Wing filler cap',
    serves: 'the wing tank',
    need: R => (R.fuelL > 0 && (R.tank === 'wing' || R.tank === 'panel'))
      ? 2 : 0,
    on: 'wing',
    // THE WING'S OWN FIELD, which is the same four numbers meaning something
    // else (G68.1): sL is spanwise METRES FROM THE ROOT, lv is 0 at the front
    // spar and 1 at the rear. A tank sits in the bay BETWEEN the spars, so its
    // cap is between them too — 0.30 is just aft of the front spar, where the
    // filler neck clears it.
    //
    // ON THE UPPER SURFACE, and that is not a detail: chordwise distance from
    // the leading edge is identical on both skins, so `side` is the only thing
    // that stops the cap being fitted to the underside of the wing.
    at: R => ({ sL: R.semispan * (R.tank === 'panel' ? 0.62 : 0.24),
                lv: 0.30 }),
    snap: 'bay', side: 'upper',
    form: 'capFlush', size: { d: 0.075, h: 0.004 },
  },
  fuelDrain: {
    name: 'Fuel drain',
    serves: 'the tank sump — the pre-flight fuel sample',
    need: R => R.fuelL > 0 ? 1 : 0,
    // THE LOWEST POINT UNDER THE TANK. A sump drain anywhere else drains
    // nothing, which is why sC is pinned to the keel and not offered a range.
    at: R => ({ sL: R.tank === 'nose' ? 0.10 : 0.55, lv: 'keel' }),
    snap: 'bay', side: 'centre',
    form: 'drainValve', size: { d: 0.022, h: 0.030 },
  },
  oilDoor: {
    name: 'Oil filler door',
    serves: 'the engine oil filler and the dipstick',
    need: R => (R.engine && R.cowl) ? 1 : 0,
    on: 'cowl',
    // THE COWL IS AN ANALYTIC SURFACE, not a mesh with a field: `surfPoint(th,
    // z)` evaluates it directly (_cowl_gen.js:311). So this row speaks the
    // cowl's own parameters — `frac` along its length from the firewall, and
    // `az` the section angle, where 0 is the starboard flank, 90 the crown and
    // 180 the port flank. 122 degrees is the port upper shoulder, which is
    // where you reach an oil filler from standing beside the aeroplane.
    at: () => ({ frac: 0.45, az: 122 }),
    snap: 'free', side: 'port',
    form: 'doorHinged', size: { w: 0.170, h: 0.130, t: 0.006 },
  },
  staticDrain: {
    name: 'Static system drain',
    serves: 'the static line — water out of the instrument plumbing',
    need: R => R.systems === 'ifr' ? 1 : 0,
    // CLEAR OF THE FUEL DRAIN, which is the other thing on the keel and which
    // MOVES: a nose tank drains at 0.10 and a wing tank at 0.55. At a fixed
    // 0.72 with a 'bay' snap the two collapsed into the same bay on every IFR
    // wing-tank aeroplane and drew through each other. Measured from the back
    // of the cabin it clears both, and 'free' keeps it there — a drain is a
    // small fitting through its own doubler and has no reason to sit on a
    // frame, unlike the things that bolt through one.
    at: R => ({ sL: R.cabinAft * 0.85, lv: 'keel' }),
    snap: 'free', side: 'centre',
    form: 'drainValve', size: { d: 0.018, h: 0.024 },
  },

  // -------------------------------------------------------------------------
  // ACCESS — the inspection traps. WHAT THEY REACH DECIDES WHERE THEY ARE,
  // and the four constructions reach it four different ways: you unlace a
  // fabric ring, unscrew an alloy plate or a ply doubler, and on a moulding
  // you do not go in at all.
  // -------------------------------------------------------------------------
  inspTail: {
    name: 'Tail inspection ring',
    serves: 'the elevator and rudder cable runs along the boom',
    // ONE, UNDERNEATH, ON THE STRAIGHT PART OF THE BOOM (G244, the user: "the
    // inspection trap on the left side usually falls wrong. Try and shoot for
    // a flat surface, maybe the bottom of the plane? ... Or somewhere on the
    // straight part of the boom?").
    //
    // It used to put one EACH SIDE on a full section, at lv 1.7 — the lower
    // flank, which is the one part of a tapering boom that is curved in both
    // directions at once, so a flat 130 mm ring sat on it like a coin on a
    // ball. The keel is the flattest line on any fuselage this generator
    // builds and it is where you would actually cut the panel, which is what
    // the slim-boom case had been doing correctly all along.
    //
    // 0.62 OF THE TAIL ARM, not 0.86: the cable runs go the whole length, so
    // any station along them serves; 0.86 is the tailpost, where the tailwheel
    // leg, the castor and the tie-down already are (the G84 pixel pass found
    // the tie-down buried inside the tailwheel there). Forward of that cluster
    // the boom keel is straight and empty.
    // ...AND NONE AT ALL ON A ROD (G189): a bare tube has no fabric to lace
    // a ring into and nothing inside it to inspect — the cables run outside.
    need: R => (genComposite(R.material) || R.rod) ? 0 : (R.booms ? 2 : 1),
    // G278: on twin booms, one a boom on the outboard flank, where the cable
    // runs to the fin and the elevator are reached
    on: R => R.booms ? 'boom' : 'body',
    at: R => R.booms ? { sL: R.booms.len * 0.78, lv: 'flank' }
                     : { sL: R.tailArm * 0.62, lv: 'keel' },
    snap: 'bay', side: R => R.booms ? 'both' : 'centre',
    form: R => (R.material === 'tubeFabric' || R.material === 'aluTube' || R.material === 'softShell') ? 'ringLace' : 'plateOval',
    size: { w: 0.130, h: 0.130 },
  },
  inspBelly: {
    name: 'Belly inspection panel',
    serves: 'the control runs and the seat-belt anchorages under the floor',
    need: R => genComposite(R.material) ? 0 : 1,
    at: R => ({ sL: R.cabinAft * 0.72, lv: 0.55 }),
    snap: 'bay', side: 'centre',
    form: R => (R.material === 'tubeFabric' || R.material === 'aluTube' || R.material === 'softShell') ? 'ringLace' : 'plateOval',
    size: { w: 0.200, h: 0.150 },
  },
  inspAileron: {
    name: 'Aileron bellcrank cover',
    serves: 'the aileron bellcrank and its cable ends',
    need: R => (R.wing && !genComposite(R.material)) ? 2 : 0,
    on: 'wing',
    // AFT OF THE REAR SPAR (lv > 1) and UNDERNEATH, because that is where a
    // bellcrank is and where you reach it from. lv runs past 1 to the trailing
    // edge — with the stock 15/65% spars the TE is lv 1.7 — so 1.25 is in the
    // bay between the rear spar and the aileron hinge.
    at: R => ({ sL: R.semispan * 0.66, lv: 1.25 }),
    snap: 'bay', side: 'lower',
    form: 'plateOval', size: { w: 0.150, h: 0.110 },
  },
  // G185: THE SECOND PLANE'S OWN FITTINGS (DEBT §5 closed: "a biplane's
  // lower wing gets no fittings"). The same two rows, on 'wing2' — the
  // second plane's field — with their own needs: a cap when a vessel sits
  // in a second-plane bay, a bellcrank cover when the second plane carries
  // ailerons. Their stations read the second plane's semispan.
  fuelCapWing2: {
    name: 'Second wing filler cap',
    serves: 'the second wing tank',
    need: R => (R.wing2 && R.tank2) ? 2 : 0,
    on: 'wing2',
    at: R => ({ sL: R.semispan2 * 0.30, lv: 0.35 }),
    snap: 'bay', side: 'upper',
    form: 'capFlush', size: { d: 0.075, h: 0.006 },
  },
  inspAileron2: {
    name: 'Second aileron bellcrank cover',
    serves: 'the second plane\'s aileron bellcrank',
    need: R => (R.wing2 && R.ail2 && !genComposite(R.material)) ? 2 : 0,
    on: 'wing2',
    at: R => ({ sL: R.semispan2 * 0.66, lv: 1.25 }),
    snap: 'bay', side: 'lower',
    form: 'plateOval', size: { w: 0.150, h: 0.110 },
  },
  baggageDoor: {
    name: 'Baggage door',
    serves: 'the cargo bay',
    // no bay, no door — the same shape of test as the fuel cap
    need: R => R.cargo > 0.25 ? 1 : 0,
    at: R => ({ sL: R.cabinAft + R.cargo * 0.5, lv: 2.6 }),
    snap: 'bayrail', side: 'port',
    form: 'doorHinged', size: { w: 0.480, h: 0.420, t: 0.008 },
  },

  // -------------------------------------------------------------------------
  // INSTRUMENTS — the things that have to sit in clean air, which is what
  // decides where each one goes. A static port in the wake of a door frame
  // reads the wrong altitude, and that is not a cosmetic fact.
  // -------------------------------------------------------------------------
  staticPort: {
    name: 'Static port',
    serves: 'the altimeter, the ASI and the VSI',
    // G2808: wherever an instrument reads the static line (the items as fitted), else the tier's answer
    need: R => Array.isArray(R.items) ? (R.items.some(k => k === 'asi' || k === 'alt' || k === 'vsi') ? 2 : 0)
                                      : (R.systems === 'minimal' ? 0 : 2),
    // aft of the cabin, on the flank at waist height: the flattest and least
    // disturbed piece of skin an aeroplane has
    at: R => ({ sL: R.cabinAft + 0.30, lv: 1.85 }),
    snap: 'bay', side: 'both',
    form: 'portStatic', size: { d: 0.030, h: 0.003 },
  },
  venturi: {
    name: 'Venturi',
    serves: 'the vacuum for the turn indicator, on an aeroplane with no'
          + ' engine-driven pump',
    // G2808 (E5): drawn where the fit's suction IS a venturi (billed on the build: systems.elec.vac), on any
    // airframe - it followed the tier's NAME and the tube airframes, so a custom fit with one drew none
    need: R => (R.vac !== undefined ? R.vac === 'venturi'
                : (R.systems === 'basic' && (R.material === 'tubeFabric' || R.material === 'aluTube'))) ? 1 : 0,
    at: () => ({ sL: 0.34, lv: 1.45 }),
    snap: 'ring', side: 'port',
    form: 'venturi', size: { d: 0.058, len: 0.190, stand: 0.070 },
  },
  oatProbe: {
    name: 'OAT probe',
    serves: 'the outside air temperature gauge',
    need: R => R.systems === 'minimal' ? 0 : 1,
    // ABOVE THE WAIST AND WELL AFT OF THE VENTURI. Both want clean air low on
    // the port side of the nose, and the first cut put them 53 mm apart —
    // which is not "near", it is interpenetrating, since the venturi alone is
    // 190 mm long. An OAT probe lives by the windscreen post where the pilot
    // can read it, so up it goes.
    at: () => ({ sL: 0.30, lv: 2.45 }),
    snap: 'free', side: 'port',
    form: 'probeOAT', size: { d: 0.012, len: 0.075 },
  },

  // -------------------------------------------------------------------------
  // AERIALS AND LIGHTS — GEN_SYSTEMS already prices the radios, so it also
  // decides what is on the outside carrying them.
  // -------------------------------------------------------------------------
  commAerial: {
    name: 'Comm aerial',
    serves: 'the VHF radio',
    radio: 'com1',                  // COMMS-SECTION: the radio it serves (GEN_COMMS)
    // the panel arc, session 2: fitted when the fit carries a COM (the tier's
    // answer or the player's), not by the tier's name
    // G278: on twin booms the pod's deck is the wing's shadow and ends at
    // the bulkhead — the blades go on the booms' crowns (the nav aerial
    // takes the starboard one's, further forward)
    // G297 (the user: "shouldn't we have 2, one on each boom in this
    // config?"): one a boom, the pair
    need: R => (R.avionics && R.avionics.com) ? (R.booms ? 2 : 1) : 0,
    on: R => R.booms ? 'boom' : 'body',
    at: R => R.booms ? { sL: R.booms.len * 0.45, lv: 'crown' }
                     : { sL: R.cabinAft + 0.45, lv: 'crown' },
    snap: 'ring', side: R => R.booms ? 'both' : 'centre',
    form: 'bladeAerial', size: { h: 0.230, c: 0.090, t: 0.010 },
  },
  navAerial: {
    name: 'Nav aerial',
    serves: 'the VOR receiver',
    radio: 'nav',
    need: R => (R.avionics && R.avionics.nav) ? 1 : 0,
    // ON A ROD (G189) it is clamped to the tube's crown, a third of the way
    // down it — `on` picks the surface per aeroplane, and the rod placer
    // puts a split collar under whatever form the row draws
    on: R => R.rod ? 'rod' : R.booms ? 'boom' : 'body',
    at: R => R.rod ? { sL: R.rod.from + R.rod.len * 0.35, lv: 'crown' }
           : R.booms ? { sL: R.booms.len * 0.35, lv: 'crown' }        // G278: on the starboard boom
                     : { sL: R.tailArm * 0.55, lv: 'crown' },
    snap: 'ring', side: R => R.booms ? 'star' : 'centre',
    // `foot` is what it OCCUPIES, which is not what it spans. The wire runs
    // 1.2 m aft to the fin and passes clean over anything under it, so
    // clearance is a question about the MAST — 140 mm of insulator and base.
    // Without it the aerial demanded 650 mm of empty deck and pushed the
    // beacon off a short-coupled aeroplane for no physical reason.
    form: 'wireAerial', size: { h: 0.120, run: 1.20, foot: 0.140 },
  },
  xpdrAerial: {
    name: 'Transponder aerial',
    serves: 'the transponder',
    radio: 'xpdr',
    // UNDERNEATH, ALWAYS: a transponder aerial talks to a radar below it.
    //
    // AND AFT OF THE FUEL DRAIN, which is the other thing on the keel. At
    // 0.65 of the cabin length the two were 0.72 m and 0.55 m apart before the
    // snap and IN THE SAME BAY after it — the same point, to the millimetre,
    // on any IFR aeroplane with wing tanks. Measured aft from the back of the
    // cabin instead, it is clear of the drain on every fuselage, and it is
    // also where a real one is: under the baggage bay, behind the spar.
    need: R => (R.avionics && R.avionics.xpdr) ? 1 : 0,
    on: R => R.rod ? 'rod' : R.booms ? 'boom' : 'body',   // G189: clamped under the tube
    at: R => R.rod ? { sL: R.rod.from + R.rod.len * 0.18, lv: 'keel' }
           : R.booms ? { sL: R.booms.len * 0.18, lv: 'keel' }         // G278: under the starboard boom
                     : { sL: R.cabinAft + (R.tailArm - R.cabinAft) * 0.18,
                         lv: 'keel' },
    snap: 'bay', side: R => R.booms ? 'star' : 'centre',
    form: 'bladeAerial', size: { h: 0.075, c: 0.050, t: 0.008 },
  },
  // COMMS-SECTION ready 2 (9 Nov; the user: "just have the option to equip them, and the little accessories then show,
  // but that's it"): the GPS's puck and the ELT's whip, each drawn ONLY when its unit is fitted. Their placement keys
  // are absent at 0 (_cage_gen.js CAGE_DEFAULT_ABSENT), so no saved build gains a key.
  gpsAerial: {
    name: 'GPS aerial',
    serves: 'the GPS navigator',
    radio: 'gps',
    // a puck on the cabin roof's aft edge, ahead of the comm blade: it wants the sky. A portable GPS has its own
    // aerial in the unit (R.avionics.gps is true only for a panel, glass or 10 in unit)
    need: R => (R.avionics && R.avionics.gps) ? 1 : 0,
    on: R => R.rod ? 'rod' : R.booms ? 'boom' : 'body',
    at: R => R.rod ? { sL: R.rod.from + R.rod.len * 0.08, lv: 'crown' }
           : R.booms ? { sL: R.booms.len * 0.25, lv: 'crown' }
                     : { sL: R.cabinAft + 0.18, lv: 'crown' },
    snap: 'free', side: R => R.booms ? 'port' : 'centre',
    form: 'puckAerial', size: { d: 0.090, h: 0.022 },
  },
  eltAerial: {
    name: 'ELT aerial',
    serves: 'the emergency locator transmitter',
    radio: 'elt',
    // the whip on the tailcone's crown, over the ELT bolted inside it (GEN_AVIONICS.elt: 1.0 kg, billed aft)
    need: R => (R.avionics && R.avionics.elt) ? 1 : 0,
    on: R => R.rod ? 'rod' : R.booms ? 'boom' : 'body',
    // (on a rod, at 0.48 between the nav mast (0.35) and the beacon (0.60): at 0.80 it stood 30 mm in the fin - the
    // CLIP look of 9 Nov)
    at: R => R.rod ? { sL: R.rod.from + R.rod.len * 0.48, lv: 'crown' }
           : R.booms ? { sL: R.booms.len * 0.80, lv: 'crown' }
                     : { sL: R.cabinAft + (R.tailArm - R.cabinAft) * 0.40, lv: 'crown' },
    // `foot` is what it occupies (its base), not its 0.45 m reach - as the nav aerial's mast
    snap: 'free', side: R => R.booms ? 'star' : 'centre',
    form: 'whipAerial', size: { h: 0.450, d: 0.006, foot: 0.050 },
  },
  beacon: {
    name: 'Anti-collision beacon',
    serves: 'being seen',
    // G297: NOT WHERE A FIN CARRIES ONE. The light layer puts a beacon on
    // top of every fin it finds (one a fin on twin booms), and this row's
    // was a second — on the crown at 0.6 of the tail arm, which on a
    // fuselage with a dorsal is INSIDE the dorsal (the user: "a very
    // longstanding issue of the beacon not taking the dorsal fin into
    // account ... inside it, major clipping"). This row is the beacon of
    // an aeroplane with no fin to carry one (a V-tail), and the rod boom
    // keeps its clamped one (G189, GATE FIT's row); the crown placer now
    // refuses the fin's footprint as well, for every crown row.
    need: R => R.systems === 'minimal' ? 0 : R.booms ? 0 : R.rod ? 1 : R.fin ? 0 : 1,
    // 'free', not 'ring'. A beacon is a small light on its own doubler and
    // does not bolt through a frame, and snapping it to one put it on the
    // same station as the comm aerial — two fittings in one place, which
    // draws as z-fighting rather than as a mistake.
    //
    // AND ITS STATION IS A FRACTION OF THE WAY AFT, not a fraction of the tail
    // arm. Those are different: 0.40 of the tail arm is still over the CABIN
    // on a short-coupled aeroplane, where the roof is glazed and the fitting
    // is refused. Measured from the back of the cabin to the tailpost it is
    // always on the turtledeck, which is where a beacon goes.
    on: R => R.rod ? 'rod' : R.booms ? 'boom' : 'body',   // G189: clamped on the tube
    at: R => R.rod ? { sL: R.rod.from + R.rod.len * 0.60, lv: 'crown' }
           : R.booms ? { sL: R.booms.len * 0.60, lv: 'crown' }        // G278: on the starboard boom
                     : { sL: R.cabinAft + (R.tailArm - R.cabinAft) * 0.60,
                         lv: 'crown' },
    snap: 'free', side: R => R.booms ? 'star' : 'centre',
    form: 'lightBeacon', size: { d: 0.062, h: 0.055 },
  },

  // -------------------------------------------------------------------------
  // HANDLING — how a person gets in, and how the aeroplane spends the night.
  // These bolt THROUGH structure, so they snap to a ring and not to a bay: a
  // step screwed to unsupported fabric is a step that leaves with the first
  // person who stands on it.
  // -------------------------------------------------------------------------
  // A STEP IS NEEDED WHEN THE SILL IS HIGH, and that is a measurement, not a
  // proxy for one. The first cut keyed on the cabin's own HEIGHT, which is
  // the wrong quantity twice over: it says nothing about how far off the
  // ground the floor is, and on the resolved default it landed 0.01 m under
  // its own threshold — a fitting appearing or vanishing on a knife edge that
  // means nothing. `sillH` is the cabin keel above the ground line, which is
  // exactly what a person climbing in has to deal with. 0.62 m is a long
  // step up and about where real aeroplanes start fitting one.
  step: {
    name: 'Boarding step',
    serves: 'getting in over a high sill',
    need: R => R.sillH > 0.62 ? (R.doorBoth ? 2 : 1) : 0,
    at: R => ({ sL: R.cabinAft - 0.12, lv: 0.85 }),
    snap: 'ring', side: R => R.doorBoth ? 'both' : 'port',
    form: 'stepBoard', size: { reach: 0.150, w: 0.110, r: 0.011 },
  },
  // G310 (the fitment study P4): THE DOOR HANDLE. A door had a step and a
  // grab handle on the fuselage beside it and nothing on the panel itself.
  // One handle per door side, on the edge OPPOSITE the hinges — the aft
  // edge for a forward-hung door (the default), the forward edge for an
  // aft-hung one, the bottom for a gull — at mid-height, a hand's width in
  // from the edge. `on: 'door'` is its own surface: the door's outline off
  // the built sheet (CAGE2.cageDoorEdges), which is also what the hinge
  // layer hangs its runs on, so the two agree by construction.
  doorHandle: {
    name: 'Door handle',
    serves: 'opening the door from outside',
    need: R => R.doorBoth ? 1 : 0,
    on: 'door',
    at: () => ({ sL: 0, lv: 0 }),
    snap: 'free', side: 'both',
    form: 'handleGrab', size: { reach: 0.032, w: 0.115, r: 0.007 },
  },
  grabHandle: {
    name: 'Grab handle',
    serves: 'the same hand, one move earlier',
    // it goes with the step, because it is half of the same movement
    need: R => R.sillH > 0.62 ? (R.doorBoth ? 2 : 1) : 0,
    at: R => ({ sL: R.cabinAft - 0.30, lv: 3.3 }),
    snap: 'ring', side: R => R.doorBoth ? 'both' : 'port',
    form: 'handleGrab', size: { reach: 0.070, w: 0.130, r: 0.009 },
  },
  tieDownTail: {
    name: 'Tail tie-down',
    serves: 'the night, and the wind',
    need: () => 1,
    // FORWARD OF THE TAILWHEEL, and that is why it is 0.86 and not 0.94. At
    // 0.94 it lands ON the tailpost, which is exactly where the tailwheel leg
    // and its castor are: measured on the bench build, the assembly spans
    // z -2.69..-2.17 and the ring sat at -2.31, entirely inside it. The
    // geometry was correct and completely invisible.
    //
    // IT WAS FOUND BY COUNTING PIXELS, not by the gate, and that is the
    // declared limit of GATE FIT: it checks fittings against the SKIN and
    // against each other, and knows nothing about the gear, engine or tail
    // layers. Cross-layer clearance is not solved here.
    // ON A ROD (G189) the ring hangs off a clamp on the tube's underside,
    // forward of the tailwheel's own clamp
    on: R => R.rod ? 'rod' : R.booms ? 'boom' : 'body',
    at: R => R.rod ? { sL: R.rod.from + R.rod.len * 0.80, lv: 'keel' }
           : R.booms ? { sL: R.booms.len * 0.86, lv: 'keel' }         // G278: one under each boom
                     : { sL: R.tailArm * 0.86, lv: 'keel' },
    snap: 'ring', side: R => R.booms ? 'both' : 'centre',
    form: 'ringTiedown', size: { d: 0.044, t: 0.008 },
  },
};

// ---------------------------------------------------------------------------
// THE TWO FRONT DOORS. One table, two ways in — the objAirframe/cageAirframe
// idiom, for its stated reason: a frozen description and a live one must reach
// the same code "instead of two that can drift".
//
// Both produce a REQUIREMENTS RECORD. Everything in it is either read off a
// declaration this file already owns (GEN_TANKS, GEN_SYSTEMS, GEN_MATERIALS)
// or measured off the aeroplane. Nothing is invented, and a field nobody can
// supply is left null so a `need` can refuse on it.
// IT TAKES A RESOLVED SPEC, and that is not a preference. In GEN_DEFAULT
// `cabin.h`, `cabin.len` and `fuselage.tailArm` are all NULL — null means
// "derive it", and resolveSpec is what does. Handed a raw spec this would
// fall back to plausible constants and place every fitting on an aeroplane
// that does not exist, silently. It is the G48 lesson in a new place: any
// assertion or measurement against the spec has to run POST-resolveSpec,
// because the interesting values are derived and the raw ones are holes.
//
// So the fallbacks below are a LAST RESORT for a partial spec, and `derived`
// records whether any of them fired. GATE ACCESS asserts it is false for a
// resolved spec — a fallback that becomes the normal path is a measurement
// that has quietly stopped measuring.
function genAccessNeeds(S) {
  const f = S.fuselage || {};
  const c = S.cabin || {};
  const g = S.gear || {};
  let derived = 0;
  const need = (v, d) => { if (v == null) { derived++; return d; } return v; };
  const cabH = need(c.h, 1.15);
  return {
    // the DESIGN litres when the spec is a fuel state (genSpecAtFuel; SPEC-
    // FIXPOINT): a drained tank keeps its filler cap and its vent
    tank:      (S.fuel && (S.fuel.designL > 0 || S.fuel.litres > 0)) ? (S.fuel.tank || 'nose') : null,
    fuelL:     (S.fuel && (S.fuel.designL > 0 ? S.fuel.designL : S.fuel.litres)) || 0,
    systems:   (S.systems && S.systems.fit) || 'basic',
    // the panel arc, session 2: which radios the fit actually carries — the
    // aerials' `need`s read these, so a custom fit with a COM grows its blade
    avionics:  (() => { const r = genSystemsResolve(S);
                        return { com: r.avionics.com !== 'none', nav: r.avionics.nav !== 'none',
                                 xpdr: r.avionics.xpdr !== 'none', gps: genGpsPuck(r.avionics.gps),
                                 elt: r.avionics.elt === 'fitted' }; })(),
    // G2808: the fitted dials and the suction, as the core resolves them (the static port, the venturi, the sight)
    items:     genSystemsResolve(S).items,
    vac:       genSystemsResolve(S).vac,
    material:  f.material || 'tubeFabric',
    cargo:     (S.cargo && S.cargo.len) || 0,
    engine:    !!((S.engines && S.engines.length) || S.engine),
    cowl:      !!(S.cowl && S.cowl.on !== false),
    // `wings` IS AN ARRAY (one entry per plane; a biplane has two), and
    // reading it as a single object is how this row silently answered "no
    // wing" for every aeroplane ever built.
    wing:      !!(S.wings && S.wings.length),
    // G185: the second plane, its semispan, whether a vessel sits in one of
    // its bays and whether it carries ailerons
    wing2:     !!(S.wings && S.wings.length > 1),
    semispan2: ((S.wings && S.wings[1] && S.wings[1].span) || 0) * 0.5,
    tank2:     !!(S.energy && Array.isArray(S.energy.vessels) &&
                  S.energy.vessels.some(v => v && /^wing2/.test(v.bay || ''))),
    ail2:      !!(S.wings && S.wings[1] && S.wings[1].controls &&
                  S.wings[1].controls.aileron && S.wings[1].controls.aileron.span > 0),
    // the game spec carries no rod flag (a rod boom's fittings are the
    // editor's own bake, through genAccessNeedsCage); this door never has one
    rod:       null,
    // the geometry the placement rules need, in metres on the skin
    tailArm:   need(f.tailArm, 4.0),
    // the section at the tailpost, which decides whether two inspection rings
    // fit side by side or one goes underneath
    tailHalfW: need(f.tailW, 0.10),
    // half the span, because a wing fitting's station is measured from the
    // ROOT outward. `wings` is an array; the first plane is the one fittings
    // go on (a biplane's lower wing is P7's problem).
    semispan:  ((S.wings && S.wings[0] && S.wings[0].span) || 10) * 0.5,
    cabinAft:  need(c.len, 1.6) + 0.45,
    deckArc:   cabH * 0.50,
    keelArc:   cabH * 0.42,
    // THE SILL ABOVE THE GROUND LINE, and it is two real dimensions and
    // nothing else: the leg hangs the axle `legDrop` below the bottom of the
    // fuselage, and the wheel carries the axle `wheelR` off the ground. Their
    // sum IS how far the floor is up. The first cut subtracted a fraction of
    // the cabin height as well, which mixed the cabin's frame into the gear's,
    // and it read `gear.drop` — a key that does not exist, so the fallback
    // fired on every aeroplane and the whole term was a constant.
    // G3570 (DC3-2): a raised cabin floor (cabin.floorUp, the cage's 'cabin floor height') lifts the door sills with
    // it, so the climb in is that much higher; absent (every build before the row) adds nothing
    sillH:     need(g.legDrop, 0.42) + need(g.wheelR, 0.20) + ((c.floorUp > 0) ? c.floorUp : 0),
    doorBoth:  true,
    derived,
  };
}

// The LIVE CAGE's own parameters. The editor never has a game spec in hand
// during a build — the join is what makes one, and running the join on every
// pixel of a slider drag is not a thing to do — so the cage reads its own
// knobs. The keys are ones the panel already carries, which is the discipline
// _cage_parts.js applies to its own `when(P)` discriminators.
//
// `extra` carries the handful of facts the CAGE HAS NO KNOB FOR — the tank,
// the instrument fit, the covering — which live in the game spec and reach
// the editor through GARAGE_SPEC. Defaulted rather than assumed absent,
// because an aeroplane with no declared tank is a bench artefact, not a
// design decision.
function genAccessNeedsCage(P, extra) {
  const E = extra || {};
  const keel = Math.abs((P.waistY || 0) - (P.keelY == null ? -0.7 : P.keelY));
  const deck = Math.abs((P.roofY == null ? 1.0 : P.roofY) - (P.waistY || 0));
  const bays = Math.max(0, Math.round(+P.paxCount || 0));
  let derived = 0;
  return {
    tank:      E.tank !== undefined ? E.tank : 'nose',
    fuelL:     E.fuelL !== undefined ? E.fuelL : 50,
    systems:   E.systems || 'basic',
    // the panel arc, session 2: the editor hands the resolved radios over
    // (E.avionics); a bench with no game spec takes the tier's own answer
    avionics:  E.avionics || (() => {
      const T = GEN_SYSTEMS[E.systems] || GEN_SYSTEMS.basic;
      return { com: T.avionics.com !== 'none', nav: T.avionics.nav !== 'none',
               xpdr: T.avionics.xpdr !== 'none', gps: genGpsPuck(T.avionics.gps), elt: false }; })(),
    // G2808: the fitted dials and the suction (the editor hands the resolved ones over; a bench takes the tier's)
    items:     Array.isArray(E.items) ? E.items : genSystemsResolve({ systems: { fit: E.systems || 'basic' } }).items,
    vac:       E.vac !== undefined ? E.vac : genSystemsResolve({ systems: { fit: E.systems || 'basic' } }).vac,
    material:  E.material || 'tubeFabric',
    cargo:     E.cargo || 0,
    engine:    !!(P.engOn == null ? 1 : +P.engOn),
    fin:       !!(P.finOn == null ? 1 : +P.finOn),          // G297: a fin carries the beacon
    cowl:      !!(P.cowlOn == null ? 1 : +P.cowlOn),
    wing:      !!(P.wingOn == null ? 1 : +P.wingOn),
    // G185: the second plane, off the panel; the vessel rows are the energy
    // layer's, so a second-plane tank is E's to say
    wing2:     !!((P.wingOn == null ? 1 : +P.wingOn) && +P.w2On),
    semispan2: (+P.w2On ? (P.w2Span || 10) : 0) * 0.5,
    tank2:     !!(E && E.tank2),
    ail2:      !!(+P.w2On && (P.w2AilOn == null ? 1 : +P.w2AilOn)),
    // MEASURED OFF THE CAGE, not guessed. The cabin's length, the bays and
    // the boom's run are parameters the panel already has, so a short
    // aeroplane gets its fittings closer together — which is the whole reason
    // the rules are metric rather than fractions of anything.
    // G189: on a ROD the taper is carved out of boomLen (the truss wraps the
    // tube's first stretch), so it adds nothing here either
    tailArm:   (P.pilotLen || 1.6) + (P.paxLen || 0) * bays
               + (+P.taperOn && +P.boomStyle !== 1 ? (P.taperLen || 0) : 0)
               + (P.boomLen || 2.2),
    cabinAft:  (P.pilotLen || 1.6) + 0.45,
    // a ROD boom is its own diameter; a lofted tail cone is its half-width
    tailHalfW: (+P.boomStyle === 1) ? (P.rodD || 0.18) * 0.5
                                    : (P.tailHalfW == null ? 0.10 : P.tailHalfW),
    // THE ROD (G189): a bare tube from the aft bulkhead to the tail, and the
    // rows that live on it say so through `on`. `from` is the bulkhead's
    // station in the same tape arithmetic tailArm uses; `len` the tube's run.
    rod: (+P.boomStyle === 1 && !+P.boomTwin)
      ? (() => { const from = (P.pilotLen || 1.6) + (P.paxLen || 0) * bays;
                 return { from, len: Math.max(0.5, (P.boomLen || 2.2)),
                          r: (P.rodD || 0.12) * 0.5 }; })()
      : null,
    // G278: THE TWIN BOOMS (the user: "I'd still like for the accessories
    // to also get onto the booms"). Two tubes off the wing's trailing edge:
    // a row that lives on them says so through `on` ('boom'), its station
    // in metres along the tube from its ROOT (the boom placer reads the
    // drawn tube, CAGE_BOOMS). Not the rod: a lofted boom is a skin, so a
    // hatch is let into it; a rod-style one takes the collar.
    booms: (+P.boomTwin)
      ? { from: 0, len: Math.max(0.8, (P.boomLen || 3.0)), x: (P.boomX || 1.2) }
      : null,
    semispan:  (P.wgSpan || 10) * 0.5,
    deckArc:   deck * 0.94,
    keelArc:   keel * 0.94,
    // MEASURED BY THE LAYER, which has both ends of it: the gear layer
    // publishes the ground line it settled the aeroplane onto (CAGE_GEAR.gy)
    // and the cage's own keel is on the mesh. Passed in rather than guessed
    // here, and counted when it is not — a step that appears because nobody
    // measured is the decoration this table exists to refuse.
    sillH:     (E.sillH != null ? E.sillH : (derived++, 0.62)) + ((+P.floorUp > 0) ? +P.floorUp : 0),   // G3570: the raised floor's sills
    doorBoth:  !!(+P.doorOn) && !(+P.doorGone),
    derived,
  };
}

// every row THIS aeroplane needs, with its count and its site rule already
// resolved — the list the layer draws and the verdict prints
function genAccessList(R) {
  const out = [];
  for (const key in GEN_ACCESS) {
    const row = GEN_ACCESS[key];
    let n = 0;
    try { n = Math.max(0, Math.round(row.need(R) || 0)); } catch (e) { n = 0; }
    if (!n) continue;
    let at = null;
    try { at = row.at(R); } catch (e) { at = null; }
    if (!at) continue;
    out.push({
      key, n, at,
      name:   row.name,
      serves: row.serves,
      // G189: a row may pick its SURFACE per aeroplane (the rod boom)
      on:     typeof row.on === 'function' ? (row.on(R) || 'body') : (row.on || 'body'),
      snap:   row.snap || 'free',
      side:   typeof row.side === 'function' ? row.side(R) : (row.side || 'both'),
      form:   typeof row.form === 'function' ? row.form(R) : row.form,
      size:   row.size,
    });
  }
  return out;
}

// Fuselage shape families. The aft body tapers from the cabin box to the
// tailpost, and the FAMILY is the profile of that taper — an exponent on the
// station fraction, applied to width, floor and deck alike. Straight is a
// welded truss narrowing evenly (Cub, Jodel). Waisted holds the section aft of
// the cabin and necks down late, which is what a roomy machine looks like.
// Pod-and-boom drops to a slender tail quickly and runs it out.
//
// Deliberately NOT a preset over crownTop/crownSide: roundness is already a
// continuous knob and a family that reset it would fight the sliders. This
// changes geometry the sliders cannot reach.
const GEN_SHAPES = {
  straight: { name: 'Straight taper', taper: 1.00 },
  waisted:  { name: 'Waisted',        taper: 1.80 },
  boom:     { name: 'Pod and boom',   taper: 0.45 },
};

// High-lift devices. `dCl` is the SECTIONAL lift increment of a fully deployed
// flap at the reference chord fraction below — the strips decide how much span
// carries one, so this number is per section, not per aeroplane. The slotted
// row IS the PA-18's, tunnel-calibrated against its POH Vs ratio.
//
// The pitching moment is NOT a fourth free number. Both flapped fiches give the
// same ratio to their lift increment — PA-18 -0.40/1.60 = -0.250, C172
// -0.29/1.15 = -0.252 — so dCm0 is derived as GEN_FLAP_CM * dCl0 and cannot
// drift away from the lift it belongs to.
const GEN_FLAP_CREF = 0.20;   // chord fraction the dCl values are quoted at
const GEN_FLAP_CM = -0.25;
// THE TAKE-OFF SETTING (2026-09-21, the user: "for a game about STOL, our
// rolling distances ... are always too high"). Every take-off flew and was
// estimated flaps UP (`flaps.to` 0), against sheets whose short-field
// figures are flown with the take-off notch: the 172R's POH ground roll is
// at flaps 10 deg, an ultralight's at its flaperons' first stop. One fraction
// of the travel for every row that has a flap - 10 deg of a 40 deg slotted
// or plain flap, 9 of the Fowler's 35 - which is the setting the doctrine
// gives (more lift than drag until ~15 deg; past it the drag wins the roll).
// The pilot lowers it for the roll and raises it at 2 x hSafe (43_pilot);
// genTORunAt integrates at it, so the plaque's roll is the roll the pilot
// flies. Measured on the four validated builds at MTOW: 172 299 -> 264 m
// (POH 288 at flaps 10), Jodel 198 -> 183, Chinook 142 -> 128; the Cub's
// own roll is bound by its rotation floor, not its lift, so its notch costs
// it 9 % in drag - a J-3 has no flap, and a build that gives it one pays.
const GEN_FLAP_TO = 0.25;
const GEN_FLAPS = {
  none:    { name: 'None',         dCl: 0,    cd: 0,     rate: 0.20 },
  plain:   { name: 'Plain flap',   dCl: 0.95, cd: 0.055, rate: 0.25 },
  slotted: { name: 'Slotted flap', dCl: 1.60, cd: 0.070, rate: 0.20 },
  // G239: `slide` is the FOWLER'S OWN MOTION — the fraction of the surface's
  // own chord it translates AFT as it goes down, and the fraction it drops
  // while doing it. A Fowler is a flap that leaves the wing; drawn as a plain
  // flap it is the same picture as `plain` and the choice is invisible. Zero
  // on every other row, which is what makes them plain hinges.
  fowler:  { name: 'Fowler flap',  dCl: 2.05, cd: 0.095, rate: 0.14,
             slide: 0.62, drop: 0.10 },
  // G3506 (DC3-BUILD, 2026-10-23): THE SPLIT FLAP - the DC-3's, the lower skin
  // alone hinged down. About a plain flap's lift (Abbott & von Doenhoff: a 0.20c
  // split flap ~0.9 on the 23012 / 2412 family) for markedly more drag - the
  // flap a transport lands on steeply. Last in the table so every saved row's
  // index (the editor's wgFlapType) is the one it was. Drawn as a plain hinge.
  split:   { name: 'Split flap',   dCl: 0.90, cd: 0.110, rate: 0.20 },
  // THE STOL FLAP (REAL-FIGURES-3, the Carbon Cub SS, 2026-11-09): a big PLAIN
  // hinge that runs to 50 deg - the Carbon Cub SS's (15/30/50, Plane & Pilot;
  // a 2012 SS's listing), and the PA-18's own. The slotted row above was
  // tunnel-calibrated against the PA-18's POH Vs ratio, and the PA-18's flap is
  // this one, so the lift is that calibration's; the drag is a plain flap's
  // past 40 deg, between the slotted row's and the split's. Last in the table
  // so every saved wgFlapType keeps its index.
  stol:    { name: 'STOL flap (50 deg)', dCl: 1.60, cd: 0.090, rate: 0.16 },
};

// ===========================================================================
// GEN_TRAVEL (G237) — HOW FAR A CONTROL SURFACE ACTUALLY MOVES
// ===========================================================================
// The drawn deflection has always been `ang = sgn * k * ctl` with ctl in
// [-1, 1] and k = 1, so full stick turned an aileron ONE RADIAN — 57.3
// degrees. Nothing in the spec said otherwise, because until now nothing had
// to: the physics reads the control CHORD (genTauAt) and never the angle, and
// a surface with no hardware on it can bury its nose in the wing without
// anybody seeing it do so.
//
// Both of those stopped being true in the same chantier. The nose is radiused
// about the hinge now, so the travel decides how big the cove has to be; the
// hinges and horns are drawn, so the travel decides whether they collide. So
// the travel is DECLARED, once, here — a fixed table, per the user's ruling
// ("fixed table for travel"), not a slider: it is what the stops in the
// cockpit are set to, and a builder does not tune it per aeroplane.
//
// SYMMETRIC ON PURPOSE. Real ailerons are differential (more up than down)
// and a real elevator is not symmetric either; carrying that would mean a
// second scale factor in three files and a sign branch in the hot loop, for a
// difference of a few degrees that nothing measures. The value below is the
// LARGER of the two travels, so nothing is drawn short of where it can go.
//
// VISUAL ONLY. `k` has always been a display scale (50_model_codec applyHinges,
// app.js surfParts) and it stays one — no aerodynamic coefficient reads it.
const GEN_TRAVEL = {                       // degrees, each way
  aileron:  25,
  elevator: 28,
  rudder:   27,
  flap:     40,                            // 0 -> full, one way only
  airbrake: 0.0001,                        // AIRBRAKES: no turn - the plate SLIDES up (its slide, 63_gen_wing)
};
// the flap's own travel is the type's, where the type has an opinion: a
// Fowler runs out further than it turns down, and a split flap goes further
// than either. Absent = the table's own number.
const GEN_FLAP_TRAVEL = { fowler: 35, slotted: 40, plain: 40, split: 45, stol: 50 };   // (G3506: the DC-3's 45 deg)

// travel in RADIANS for one surface key, which is what every caller wants
function genTravel(which, flapType) {
  if (which === 'flap') {
    const t = (flapType && GEN_FLAP_TRAVEL[flapType]) || GEN_TRAVEL.flap;
    return t * Math.PI / 180;
  }
  return (GEN_TRAVEL[which] || 25) * Math.PI / 180;
}
// THE STABILATOR (1 Dec, the user: "another option as a stab type" - the PA-28's and the Jodel D112's all-moving
// tailplane). tail.ctl 'stabilator': the whole tailplane turns about a pivot near its quarter chord, so its
// effectiveness is the surface's own (tau 1) over its own travel, up and down apart (stabilators are asymmetric).
// ON THE ELEVATOR'S FOOTING: the solver's elevTau is a CALIBRATED number per unit of linkage (0.50 at a 40 % chord,
// the fleet's), not tau x travel. A stabilator is put on the same calibration - K = 0.50 / (tau(0.40) x the
// elevator's 28 deg) - so a stabilator turning tau(0.40) x 28 deg (~17 deg) flies exactly the default elevator, and
// more travel is more authority. The pilot's linkage caps (39b deMin / deMax) are unchanged: a stabilator gives the
// same share of ITS travel. up / dn: degrees at full linkage (defaults: a PA-28-like 14 up / 4 down, to be fitted
// to the type sheets). hwKg / hwKgM2: the pivot tube, its bearings and the mass balance forward of the pivot -
// ESTIMATE (no weighed part in reach), billed on the stab's root nodes.
const GEN_STABILATOR = { up: 14, dn: 4, upRange: [3, 30], dnRange: [1, 20], hwKg: 1.2, hwKgM2: 0.9 };
function genStabilatorOf(S) {
  const t = S && S.tail;
  if (!t || t.ctl !== 'stabilator') return null;
  const K = 0.50 / (genFlapTau(0.40) * genTravel('elevator'));
  const up = (+t.stabUp > 0 ? +t.stabUp : GEN_STABILATOR.up) * Math.PI / 180;
  const dn = (+t.stabDn > 0 ? +t.stabDn : GEN_STABILATOR.dn) * Math.PI / 180;
  return { up, dn, tauUp: K * up, tauDn: K * dn, K };
}

// ===========================================================================
// GEN_HINGE (G237/G238) — THE HINGE ITSELF, AND WHAT MOVES IT
// ===========================================================================
// The geometry constants first (this table's other half — the declared
// requirements each surface has — is GEN_HINGE_KIT below, next to the access
// table it is built the same way as).
//
// `gap` is the clearance between the control surface's radiused nose and the
// fixed structure's cove. It is a real number on a real aeroplane: 3 to 6 mm,
// set by the rigging, and the reason a control surface does not bind. It is
// what the cove is built from, so it is here and not in a layer.
const GEN_HINGE = {
  gap: 0.004,            // m, nose-to-cove clearance, at every deflection
  arcN: 6,               // points across the nose arc and the cove socket
  pitchMax: 0.90,        // m — the widest a hinge bay may be
  nMin: 2, nMax: 6,      // hinges per surface
  endInset: 0.06,        // fraction of the surface's span, each end
  // the hardware's own sizes, as fractions of the surface's local nose
  // radius unless the unit says otherwise — a hinge on a big wing is a big
  // hinge, and a builder should not have to scale one
  // A HINGE STRAP IS NARROW AND LONG, and the first cut had it 55 mm wide
  // over a 75 mm reach — square, which reads as a patch riveted to the wing
  // rather than as a hinge. Measured off the real thing: ~30 mm of strap, a
  // hand's width of tail.
  strapW: 0.030,         // m, strap width across the hinge
  strapT: 0.0022,        // m, strap gauge
  strapReach: 0.090,     // m, how far the strap runs onto each skin
  // the metal surface's BRACKET (A7): the exposed fitting of a Cessna-type
  // hinge - 25 mm wide, 35 mm of tail each side, the same barrel
  bracketW: 0.025,       // m
  bracketReach: 0.035,   // m
  // the piano hinge, as extruded (MS20257-type): the leaf each side, the barrel
  pianoLeaf: 0.022,      // m, per side
  pianoBarrelR: 0.0042,  // m
  pinR: 0.0045,          // m, the hinge pin
  hornT: 0.0032,         // m, the horn plate
  hornReach: 0.085,      // m, eye centre from the hinge axis
  linkR: 0.0075,         // m, pushrod tube
  cableR: 0.0018,        // m, a 3/32 cable and its swage
  fairT: 0.0012,         // m, the fairing strip's gauge
};

// ===========================================================================
// GEN_EDGE (G244) — THE TRAILING EDGE IS NOT A LINE
// ===========================================================================
// The user: "We need a proper bevel on the wing and control surfaces trailing
// edges. Right now it feels like a single vertex. The curb should stay real
// small (maybe 1 cm, maybe a little less), but still feature a proper bevel
// with at least 3 faces."
//
// It was not QUITE a single vertex — a NACA section closes at a real
// thickness (2412 measures 4 mm on a 1.6 m chord) — but the loft wrapped it
// in ONE face, so the edge caught one shading value and read as a crease.
// A real trailing edge is a rolled or riveted CURB: a few millimetres of flat
// with an arris each side, and it is what tells the eye which way the section
// is thinning.
//
// `curb` is a MINIMUM in metres, not a fraction: a trailing edge is the same
// few millimetres of aluminium on a Cub and on a twin, so on a short chord it
// is a bigger part of the section and on a long one a smaller. Where the
// aerofoil is already thicker than the curb at its own trailing edge, nothing
// is cut — the section keeps its shape and only gains faces.
const GEN_EDGE = {
  curb: 0.007,           // m — the flat at the trailing edge, minimum
  faces: 3,              // faces across it (the user's floor)
  maxCut: 0.08,          // of chord — never eat more than this to find it
};

// ===========================================================================
// GEN_HINGE_KIT (G238) — WHAT EACH CONTROL SURFACE NEEDS HUNG ON IT
// ===========================================================================
// The GEN_ACCESS shape, applied to the one part of the aeroplane that had no
// hardware at all: a declared requirement per surface, saying what holds it
// on, what moves it, and — the acceptance test this table exists to make
// passable — WHAT EACH THING SERVES. Two of the fittings table's own rows
// have been advertising this hardware since G83: "the aileron bellcrank and
// its cable ends", "the elevator and rudder cable runs at the tailpost".
// They cover it now.
//
//   family  how it hangs. 'strap' is the bent steel strap with its eye on the
//           hinge line and its two tails riveted to the skins each side of
//           the gap — a fabric aeroplane's hinge, and the one you can see.
//           'piano' is the continuous alloy knuckle run of a metal wing.
//           Decided by the surface's CONSTRUCTION, not by taste.
//   horn    which face the control horn stands on ('lower', 'both' for a
//           rudder, which is symmetric and gets one each side).
//   link    what reaches the horn: a 'pushrod' from a bellcrank inside the
//           wing, a 'cable' pair from the fuselage, a 'rod' from a torque
//           tube at the wing root.
//   faces   how many faces the hinge straps wrap (a rudder's show both sides)
const GEN_HINGE_KIT = {
  ail:  { name: 'Aileron hinges', serves: 'the ailerons and their pushrods',
          horn: 'lower', link: 'pushrod', faces: 1, hornAt: 0.30 },
  flap: { name: 'Flap hinges', serves: 'the flaps and the flap torque tube',
          horn: 'lower', link: 'rod', faces: 1, hornAt: 0.08 },
  rud:  { name: 'Rudder hinges', serves: 'the rudder and its cable ends',
          horn: 'both', link: 'cable', faces: 2, hornAt: 0.10 },
  elev: { name: 'Elevator hinges', serves: 'the elevators and their cables',
          horn: 'lower', link: 'cable', faces: 1, hornAt: 0.12 },
  // G310: the cabin doors — piano runs on the edge the builder chose, no
  // horn, no link, shut (the door does not swing yet)
  door: { name: 'Door hinges', serves: 'the cabin doors',
          horn: 'none', link: 'none', faces: 1, family: 'piano' },
};

// A FABRIC SURFACE HANGS ON STRAPS, A METAL ONE ON HINGE BRACKETS. The surface
// material vocabulary is GEN_SURF_MATERIALS' (G213), and a surface can be
// made of something the aeroplane is not — so this reads the SURFACE's own
// construction and never the fuselage's.
// THE METAL SURFACE'S HINGE IS A BRACKET, NOT A PIANO (A7, 2026-09-21, the
// user: "they need to remain quite small, and not too numerous ... determine
// real world size and counts"). A Cessna 172 hangs each aileron on THREE
// hinge brackets, the elevator and rudder likewise: a fitting the size of a
// hand's two fingers, mostly inside the gap, a barrel and a bolt showing.
// The piano hinge (MS20257-type extrusion: 20-25 mm of leaf each side, an
// 8 mm barrel, continuous along the whole hinge line) is the homebuilt's
// answer and is still there as the builder's explicit choice (hgFamily 2).
function genHingeFamily(surfMat) {
  const m = String(surfMat || 'fabric');
  return (m === 'alloy' || genComposite(m) || m === 'composite') ? 'bracket' : 'strap';
}

// HOW MANY, from the span it has to hold: one bay every pitchMax, never
// fewer than two (one hinge is a bearing, not a hinge) and never more than
// the table's limit, which is what keeps a 12 m flap from growing fourteen.
function genHingeCount(spanM) {
  const n = Math.ceil(Math.max(0.01, spanM) / GEN_HINGE.pitchMax) + 1;
  return Math.max(GEN_HINGE.nMin, Math.min(GEN_HINGE.nMax, n));
}

// the hinge stations along a surface, as fractions of its span: inset from
// both ends (a hinge sits on a rib, and the end rib is the tip), evenly
// spaced between.
function genHingeStations(spanM, nOver) {
  const n = nOver ? Math.max(GEN_HINGE.nMin, Math.min(GEN_HINGE.nMax, Math.round(nOver)))
                  : genHingeCount(spanM);
  const a = GEN_HINGE.endInset, b = 1 - GEN_HINGE.endInset;
  const out = [];
  for (let i = 0; i < n; i++) out.push(a + (b - a) * (n === 1 ? 0.5 : i / (n - 1)));
  return out;
}

// Fuel tank station. Where the fuel sits moves the CG and the roll inertia, and
// those are the two things a builder gets wrong. Mass only — burn is not
// modelled, so this is the FULL-tanks case.
const GEN_TANKS = {
  nose: { name: 'Nose tank' },        // ahead of the panel: the Cub's, and the default
  wing: { name: 'Wing root' },
  panel: { name: 'Outboard wing' },   // out in the panel: relieves the spar, slows the roll
};

// ===========================================================================
// THE OUTFIT (G159) — everything a real aeroplane carries that this ledger
// billed at nothing.
// ===========================================================================
// The ledger sums structure from its material and volume, the engine from its
// registry row, the covering per square metre and the payload per occupant.
// Between those, an aeroplane is full of things nobody was charging for:
// seats, the panel board, the cowl, the exhaust, the fuel plumbing, the
// controls, the glazing. Measured on a Cub that is about 35 kg — a tenth of
// the empty weight — and it sat near the published figure only because the
// structure carries more than its name suggests. Two errors cancelling is
// what this project keeps finding; this is one of them, closed.
//
// EVERY ITEM IS TIED TO A CHOICE OR A MEASUREMENT, never to a constant per
// aeroplane. A seat is a seat you picked, times the people who sit in it; the
// panel is the board's own area; the cowl is the cowl's own surface; the
// exhaust follows the power it carries; the plumbing follows the litres. An
// aeroplane that changes shape changes its outfit.
//
// WHAT IS NOT HERE, DECLARED: the instrument fit is GEN_SYSTEMS below and
// stays there (it is the avionics, and it was already billed), and the tank
// or pack itself belongs to the energy module, which prices and weighs the
// vessel — this row is only the plumbing between it and the engine.

// SEATS, per position. A Cub's is a steel tube frame with a sling; a modern
// certified seat is a crushable structure with a 26 g stroke and weighs four
// times as much, which is a real trade and now a visible one.
const GEN_SEATS = {
  sling:    { name: 'Tube and sling',     kg: 3.0,  price: 120 },
  basic:    { name: 'Moulded pan',        kg: 7.0,  price: 400 },
  standard: { name: 'Upholstered',        kg: 11.0, price: 900 },
  energy:   { name: 'Energy-absorbing',   kg: 15.0, price: 2600 },
  // THE SEAT LIBRARY'S PRESETS (SEATS, 2026-11-02): one row per drawn seat type (tools/_seat_gen.js SEAT_PRESETS, the
  // masses argued in docs/SEATS-REFERENCES.md). The join measures each drawn seat's row into cabin.seatsKg, so a
  // build weighs the seats it draws; type 0 is `sling` above, the row every saved build already bills.
  carbon:      { name: 'Carbon bucket',     kg: 4.5,  price: 1400 },
  airliner:    { name: 'Vintage airliner',  kg: 18.0, price: 1100 },
  touring:     { name: 'Touring',           kg: 14.0, price: 1300 },
  sculpted:    { name: 'Sculpted sport',    kg: 9.0,  price: 2400 },
  executive:   { name: 'Executive leather', kg: 18.0, price: 2900 },
  ultralight:  { name: 'Ultralight sling',  kg: 3.5,  price: 150 },
  aerobatic:   { name: 'Aerobatic recline', kg: 6.0,  price: 1600 },
  vintageCrew: { name: 'Vintage crew',      kg: 20.0, price: 1000 },
  work:        { name: 'Heavy-duty work',   kg: 16.0, price: 2200 },
  cane:        { name: 'Woven cane',        kg: 3.0,  price: 300 },
  reclined:    { name: 'Reclined tub',      kg: 3.0,  price: 700 },
  folding:     { name: 'Folding canvas',    kg: 2.5,  price: 100 },
  parachute:   { name: 'Parachute bucket',  kg: 8.0,  price: 800 },
  utility:     { name: 'Bush utility',      kg: 12.0, price: 700 },
};
// the cage's seatType -> its GEN_SEATS row (the order of SEAT_PRESETS; append only - the index rides in every save)
const GEN_SEAT_TYPES = ['sling', 'carbon', 'airliner', 'touring', 'sculpted', 'executive', 'ultralight', 'aerobatic',
                        'vintageCrew', 'work', 'cane', 'reclined', 'folding', 'parachute', 'utility'];
// THE CABIN'S TRIM, CHOSEN (G2806, AVIONICS-GPS phase 2; the user, 11 Oct: "cabin furnishing (seats, panel, trim)
// accounted accurately", a row of its own). The lining - side panels, floor covering, headliner, soundproofing, the
// heater's ducting - as a fraction of Raymer's GA furnishings law on the design gross (GEN_OUTFIT.furnK's law). Until
// now the fraction was the INSTRUMENT TIER's (a minimal panel bought a bare cabin, an IFR panel a lined one, whatever
// was drawn: AVIONICS-STATUS §1A's hidden coupling). `spec.outfit.trim` chooses it; ABSENT (every save before this
// row), it is the tier's, exactly as before - so a save that never touches the row bills what it did, byte for byte.
//   k  the fraction of Raymer's furnishings (0.0582 W0 - 29.5 kg); priced at the outfit's 60 cr a kilo
const GEN_TRIM = {
  bare:  { name: 'Bare',            k: 0,    note: 'paint on the tubes and a rubber floor mat: a J-3' },
  light: { name: 'Light trim',      k: 0.25, note: 'side pads, a floor mat, no headliner: a Champ or a Jodel' },
  lined: { name: 'Lined',           k: 0.5,  note: 'side panels, carpet, a headliner: a basic trainer' },
  full:  { name: 'Lined and quiet', k: 1.0,  note: 'the lot, soundproofed, with the heater ducted: a 172 as delivered' },
};
// THE LINING'S FRACTION: the chosen trim's, else the instrument tier's (the rule every save before G2806 bills by).
// The ONE reader for the frame's furnishing and the design gross's fixed point (61_gen_frame), so the two agree.
function genFurnK(S) {
  const t = S && S.outfit && S.outfit.trim;
  if (t != null && GEN_TRIM[t]) return GEN_TRIM[t].k;
  return GEN_OUTFIT.furnK[genSystemsResolve(S).tier] || 0;
}

// AREAL DENSITIES for the sheet items, kg/m2 of surface.
//   panel   an alloy instrument board with its mounts and coaming ribs
//   cowl    0.6 mm alloy skin plus its fasteners, baffles and hinges; a
//           fabric-over-frame cowl on a tube aeroplane is lighter
//   glass   3 mm acrylic, which is what a light aeroplane's screen is
const GEN_OUTFIT = {
  panelKgM2: 6.0,
  // THE BUBBLE CANOPY'S FRAME AND HINGE (the user, 16 Nov, the LS4: "maybe you should count a frame for the canopy, and an
  // opening hinge"): a bubble's sheet stands in its own frame - a moulded glass / alloy channel round its edge (~0.55 kg a
  // metre with its bonding, INFERRED: a Standard Class's ~4.2 m of frame ~2.3 kg) - and opens on a hinge with a latch,
  // a gas strut and its jettison pins (canopyHingeKg). The edge is the glazed area's: a half-cylinder over the cabin's
  // width, so length = area / (pi x halfW) and the edge 2 (length + width). Every bubble canopy (the canopy row's 3);
  // a framed cabin's windows are its pillars'
  canopyFrameKgM: 0.55, canopyHingeKg: 0.5,
  // THE INSTRUMENT HOOD (the LS4, the user 16 Nov: "make the dashboard bigger, like the real LS4 hood"): a sailplane's
  // panel and its glareshield moulded as one deep glass hood (the cage's dashHood row) - billed from the drawn rows as a
  // shell (the cabin's width x (the dash's depth x 1.25 for its crown + a 0.22 m face)) at hoodKgM2 (a glass-epoxy hood
  // with its instrument mounting ring, ~5 kg/m2, INFERRED), in place of the flat board's panelKgM2
  hoodKgM2: 5.0,
  cowlKgM2:  { tubeFabric: 2.4, wood: 2.4, alloy: 3.2, carbon: 2.0, aluTube: 1.6, glass: 2.4, softShell: 1.6 },
  glassKgM2: 3.6,
  // THE GLAZING MATERIAL (T2.2, 2026-09-22): acrylic is the 3 mm sheet above;
  // polycarbonate (Lexan, 1.20 g/cc against acrylic's 1.19) weighs the same
  // at the same gauge; tempered GLASS at 3 mm is 2.5 g/cc — 7.5 kg/m2, twice
  // the acrylic, which is why light aeroplanes do not carry it
  // ...and SOFT GLAZING (WEIGHT STUDY L3, 12 Nov, the user: "maybe we can have an even lighter glazing option, like
  // soft glazing"): a 0.5 mm PET / PETG film stretched on the frame, ~0.7 kg/m2 with its edge tape - a fifth of the
  // sheet; it hazes, wrinkles and cracks sooner (aeroskin GLASS_MATS.film), the foot-launch gliders' and the trikes'
  glassKgM2By: { acrylic: 3.6, polycarbonate: 3.6, glass: 7.5, film: 0.7 },
  // EXHAUST scales with the power it has to carry away: an A-65's two short
  // stacks are about 3 kg on 48.5 kW, and a collector ring on a big radial is
  // heavier per kW because it is longer as well as fatter.
  exhaustKgKW: 0.062,
  // FUEL PLUMBING: tank fittings, lines, gascolator, selector, primer, and a
  // mechanical pump where the tank is not above the carburettor. Per litre
  // plus a fixed head. An ELECTRIC aeroplane has none of it — the pack's own
  // cabling is the energy module's, not this row's.
  fuelKgL: 0.055, fuelKgFixed: 2.5,
  // CONTROLS: sticks, torque tube, pedals, cables, pulleys, bellcranks and
  // horns. They run the length of the aeroplane and out to the tips, so the
  // driver is the reach — semi-span plus tail arm — and dual controls cost a
  // second stick and a second set of pedals.
  ctlKgM: 0.62, ctlDualKg: 3.4,
  // LIGHT CONTROL RUNS (WEIGHT STUDY L3, 12 Nov, the user: "they should be fitted in the tubes ... no central levers"):
  // push-pull carbon rods and Dyneema lines on the keel tubes, small bellcranks, no torque tube -
  // cabin.ctlRuns 'light' (latent: absent, the 0.62 above)
  ctlKgMLight: 0.15,
  // FURNISHING (PERF STUDY chantier 1, 2026-09-15): what a cabin is lined
  // with — side panels, floor, trim, headliner, soundproofing, carpet, the
  // heater and its ducting — by the fit's tier, as a fraction of Raymer's
  // GA furnishings equation (Aircraft Design 15.3: 0.0582 W0 - 65 lb, W0
  // the design gross in lb; 0.0582 W0 - 29.5 in kg): nothing on a day-VFR
  // minimum (a bare truss and a sling), half of it on a basic fit, all of
  // it on an IFR aeroplane. A 172 (W0 1111) gets 35 kg, a Caravan (3629)
  // 180, a basic-fit Cub (550) 1.4. Billed in the frame's second pass, on
  // the design gross the first pass solved (it is part of that fixed point).
  furnK: { minimal: 0, basic: 0.5, ifr: 1.0, custom: 0.5 },
  furnKgPerKg: 0.0582, furnKgOffset: 29.5,
};

// THE GAUGE LAW (PERF STUDY chantier 1, 2026-09-15). Per structural class,
// the exponent of the design-gross ratio the class's mass follows:
//   gauge_c = clamp((W0 / refGross_material) ^ e_c, lo, hi)
// Raymer (Aircraft Design, 15.3, the GA equations): wing (Nz Wdg)^0.49,
// horizontal tail (Nz Wdg)^0.414, main gear (Nl Wl)^0.768. The fuselage is
// 0.30, not his 0.177: his fuselage's size sits in Sf^1.086, which our
// lin x L and cover x area already carry, and on tube-and-fabric the load
// must reach the members — measured against the seven engine-matched
// cards, not argued (GATE WEIGHT). Nz is common to every class today
// (GEN_LOAD_LIMIT) and cancels in the ratio; a category field enters as
// (Nz / 3.8)^e when it exists. The clamp keeps a foam trainer from
// vanishing and a Twin Wasp from building itself of bridge steel.
// THE CONSTRUCTION'S STRENGTH (the user, 15 Nov, the LS4: "By increasing the strength, we should also get heavier"; then
// "it should be a choice in the airplane construction ... not be able to specify the G. We should have very light,
// normal, heavy/sail planes, and aerobatic ... a category of rigidity the player should choose ... clear options"):
// the positive limit load factor the structure is built and certified to, chosen as one of four words. The gauge above
// takes it as (Nz / 3.8)^e on the classes Nz sizes - the fuselage, the wing, the tail; the gear is sized by its landing
// load, not by Nz (Raymer's Nl) - and the certificate (66_gen_cert) flies its corners at it, the ultimate at 1.5 x.
// spec.category, absent = 'normal' (every build before it: the bytes kept).
//   normal     most light aircraft: CS-23 / FAR 23.337(a) normal, CS-VLA, +3.8
//   light      VERY LIGHT - an ultralight's own choice: no certification standard asks less than +3.8 of a light
//              aeroplane (the microlight codes ask ~+4: BCAR-S, ASTM F2245; FAR 103 sets none at all), so this is the
//              builder's risk - +3.0, INFERRED; only the airliners' FAR 25 goes lower (+2.5), and they are not light
//   sailplane  STRONG - the sailplanes (CS-22.337 utility, +5.3 at VA); a utility aeroplane's +4.4 sits under it
//   aerobatic  CS-23 aerobatic, +6.0
// THE RATING (WS-524, the user 23 Dec ~19:45-20:08: "a real G rating ... a list with clear names ... mapping the gs to the
// aircraft classes", "That should replace the existing list", "map the FAR categories"): the same row, ONE list, the g in
// each label, the old four at their indices (no saved build moves), two classes added. Read in the regulation text
// (Deform 23 Dec): 14 CFR 23.337(a) (pre-2017 Part 23): normal n >= 2.1 + 24,000/(W+10,000) "except that n need not be
// more than 3.8" (the CAP, reached at W <= 4,118 lb: the label's 3.8, flat here as every card flew), utility 4.4,
// acrobatic 6.0; (b) the negative 0.4 x (0.5 x acrobatic; ours stays GEN_CERT.neg 0.4 for all but the transport, as it
// flew). 14 CFR 25.337(b): the same formula, "may not be less than 2.5 and need not be greater than 3.8" (the transport's
// law, on its design gross), (c) the negative -1.0 up to VC. CS-22.337: utility n1 +5.3 (the sailplane; CS-22 A +7.0).
//   utility    CS-23 / FAR 23 utility +4.4 (the bush and STOL work)
//   transport  CS-25 / FAR 25 +2.5 to +3.8 by its weight (law 'far25'), its negative -1.0 g (negG)
// (the microlight's +3.0 is the game's own, above; "unlimited aerobatic" waits for its source)
const GEN_CATEGORY = {
  normal:    { nz: 3.8, name: 'normal (CS-23 / FAR 23) +3.8 g' },
  light:     { nz: 3.0, name: 'microlight +3.0 g' },
  sailplane: { nz: 5.3, name: 'sailplane (CS-22) +5.3 g' },
  aerobatic: { nz: 6.0, name: 'aerobatic (CS-23 / FAR 23) +6.0 g' },
  utility:   { nz: 4.4, name: 'utility (CS-23 / FAR 23) +4.4 g' },
  transport: { nz: 2.5, law: 'far25', negG: 1.0, name: 'transport (CS-25 / FAR 25) +2.5 to +3.8 g' },
};
const GEN_CATEGORY_KEYS = ['normal', 'light', 'sailplane', 'aerobatic', 'utility', 'transport'];   // the cage's certCat row, in its order
// the rating's limit g; Wkg (the design gross, kg) for a class whose law reads it (the transport's FAR 25.337(b))
function genCatNz(S, Wkg) {
  const C = GEN_CATEGORY[S && S.category] || GEN_CATEGORY.normal;
  if (C.law === 'far25' && Wkg > 0) { const lb = Wkg / 0.45359237; return Math.max(2.5, Math.min(3.8, 2.1 + 24000 / (lb + 10000))); }
  return C.nz;
}
// THE DRAG BUILD-UP'S CONSTANTS (PERF STUDY chantier 2, 2026-09-15; read by
// 62_gen_aero genFusCdA). Every number is a flat-plate drag AREA in m2 or
// a factor, with where it comes from. The skin's own coefficient per m2 of
// wetted body (cdWet) sits on the material row.
const GEN_DRAG = {
  cdWetDefault: 0.0125,        // a material row without cdWet reads as fabric
  // the slab-side penalty on the crown rows: a box section runs ~10 % over
  // a round one of the same area (Hoerner ch. 6, rectangular bodies)
  boxK: 0.10,
  // cooling drag per kW of heat the engine rejects at rated power
  // (genEngineThermo.coolKW): the classic 5 % of a light aeroplane's drag
  // for a pressure-baffled cowl (a 172's 60 kW of heat ~ 0.024 m2); a
  // liquid-cooled installation's radiator and duct run 50 % over the
  // baffled air-cooled figure (Hoerner ch. 9); a turbine's inlet is an
  // engine's own affair (its momentum drag is in the thrust); a bare
  // radial is a wall of cylinders (Hoerner: a nine-cylinder bare radial
  // ~ 0.5 m2 on a 450 hp engine's ~170 kW of heat), a Townend ring or a
  // NACA cowl takes two thirds of it off
  // A RADIAL'S COWL BY ITS LENGTH (DRAG-SCALE 2026-11-09): a Townend ring is a short band (its chord ~0.3 of the
  // engine's diameter) and keeps the 0.0009; a NACA cowl encloses the cylinders (chord 0.6 D and more) with baffles and
  // cowl flaps, and its cooling drag falls to about a baffled flat engine's - a round face's 25 % over the pressure cowl
  // (NACA TR 592, Theodorsen et al. 1937: the full cowling with baffles; Hoerner ch. 9). Between, by the cowl's chord
  // over the engine's diameter (the cage's cw_cowlLen over 2 x engBox.cylReach), linear from ringLD to nacaLD.
  kCool: { pressureCowl: 0.0004, liquid: 0.0006, turbine: 0.0002,
           radialBare: 0.0030, radialRing: 0.0009, radialNaca: 0.0005, ringLD: 0.35, nacaLD: 0.60 },
  // THE REYNOLDS NUMBER ABOVE THE CALIBRATED SIZES (DRAG-SCALE 2026-11-09). Every skin coefficient (the materials'
  // cdWet, the polars' 0.0055 + 0.018 t) was fitted on light aeroplanes: bodies to 7 m (the garage's default reads
  // 7.6, hence lBody 8), chords to 1.6 m. A bigger body or chord flies at a higher Reynolds number, where turbulent skin friction is lower (Schlichting's
  // Cf = 0.455 / (log10 Re)^2.58). Beyond the calibrated length its friction scales by Cf(Re) / Cf(Re at the
  // calibrated length), at one reference speed (vRef: conservative, a big aeroplane flies faster). Up to lBody and
  // cSurf the factor is 1: every light aeroplane is as calibrated. The finish's own penalty (matCd0: laps, rivets,
  // roughness) does not scale: a rough skin is in the fully rough regime.
  reynolds: { vRef: 60, nu: 1.46e-5, lBody: 8.0, cSurf: 2.0 },
  // the cylinders that stand outside the cowl: a bare finned block's Cd on
  // its own frontal (the nacelle rule's 0.9)
  cdBlock: 0.9,
  // the windscreen: an open cockpit's coaming and heads (Hoerner: 0.03 m2
  // the hole, 0.02 a seated head and shoulders), a flat screen's step
  // (0.02, plus 0.01 for every full cabin height it stands over the cowl
  // deck), a blown hood's fairing (0.01)
  screen: { open: 0.030, openPerSeat: 0.020, flat: 0.020, flatStep: 0.010, bubble: 0.010 },
  // interference per junction (Hoerner ch. 8, at these chords): a wing
  // root 0.006 m2, a low wing without a fillet half again, a strutted high
  // wing on its cabane less; a tail junction 0.003
  junct: { wing: 0.006, lowBare: 1.5, strutHigh: 0.7, tail: 0.003 },
  // an exhaust stack in the wind
  exhStack: 0.003,
  // THE SPAN EFFICIENCY OF A SLENDER WING (PHYSICS-AUDIT step 1, 2026-11-21; 62_gen_aero genOswald): the inviscid span
  // loading of a straight tapered wing (eInv) and the profile drag's growth with CL^2 (kv: a turbulent riveted or
  // fabric surface 0.007 - with it the law meets Raymer's fit at an aspect ratio of 7.9; a smooth composite skin,
  // GEN_SURF_MATERIALS cd0 at or under smoothCd0, half of it: sailplanes hold 0.8-0.9 at aspect ratios of 15-25),
  // phased in over arLo..arHi
  span: { arLo: 6, arHi: 10, eInv: 0.95, kv: 0.007, kvSmooth: 0.0035, smoothCd0: 0.0006 },
  // A BRACING WIRE'S DRAG ON ITS THICKNESS (PHYSICS-AUDIT step 2, 2026-11-21): a round cable across the flow, below the
  // drag crisis, is the Cd 1.0 the truss always billed (Hoerner ch. 3: 1.0-1.2); a STREAMLINE wire - the lenticular
  // "RAF wire" every wire-braced biplane from 1916 on flew, a Tiger Moth's and a Stearman's - is 0.3-0.4 on the same
  // thickness (Hoerner ch. 6, lenticular and faired wire sections at a fineness of 3-4): 0.35
  wire: { cdRound: 1.0, cdStream: 0.35 },
  // THE ROWS THE DRAG STUDY SUPPORTS (PHYSICS-AUDIT step 5, 2026-11-22; reports/PHYSICS-AUDIT-2026-11-21.md; GATE DRAGROWS)
  //   float     A FLOAT'S OWN DRAG. A floatplane paid for a phantom wheeled gear: genGearCdA billed two bare wheels and
  //             two legs on gear.type 'floats' (the PA-18 on floats' gear row was the landplane Cub's, to the digit) and
  //             its floats nothing. Now: each float `cd` on its frontal (beam x depth; Hoerner, Fluid-Dynamic Drag
  //             ch. 13: seaplane floats with their step 0.2-0.25) and its struts and spreaders - the frame's own exposed
  //             float members - a streamline section strutT thick at `strutCd`, the truss's own figure; no wheels, no
  //             legs (an amphibian's wheels are the amph row's, as before)
  //   hullK     A HULL IS NOT A FUSELAGE: the step, the chines and the spray rails cost a planing hull about half again
  //             a streamlined body's drag (Hoerner ch. 13: flying-boat hulls 0.10-0.14 on their frontal where a
  //             fuselage of the same fineness is 0.07-0.09). The body row x hullK when the fuselage is the boat
  //   radialWake  A BARE RADIAL AHEAD OF THE BODY: the cooling row bills an uncowled or ring-cowled radial as a wall of
  //             cylinders (kCool.radialBare / radialRing: the engine's own pressure drag), and the body row billed the
  //             fuselage behind it its full form factor on top - the same pressure drag twice. The body's form share
  //             (FF - 1) / FF is taken off in proportion to the body's frontal the engine's disc covers, and to how far
  //             the cowl is from a NACA cowl (which is the body's own nose: nothing taken off)
  float: { cd: 0.25, strutCd: 0.10 },
  hullK: 1.5,
  radialWake: 1,
};
// THE TAIL'S BRACE WIRES ARE THE TAILPLANE'S CONSTRUCTION'S (PHYSICS-AUDIT step 2, 2026-11-21; GATE WIRES). The frame
// braces every conventional stab's tips to the fin post with four tension wires (61_gen_frame, G233: the lattice's own
// roll path; no layer draws them, G284), and the drag billed all four on every build - a 172's, a DC-3's, a sailplane's
// cantilever tailplane paid for cables it does not carry. A FABRIC-COVERED stab (a Cub's, a Camel's: GEN_SURF_MATERIALS
// fabric / steel / fabricAlu / aluFabric) is wire-braced; a STRESSED-SKIN one (alloy, carbon, glass, a D-tube) is a
// cantilever. The row says otherwise when the aeroplane does: tail.brace 'wires' | 'none' (the stab layer's stBrace).
// Read by the drag alone (62_gen_aero) and by the members' `ext` flag - the structure, its masses and its stiffness are
// the same either way (a cantilever's wires stand for the spar the lattice does not have).
const GEN_TAIL_CANTILEVER = { alloy: 1, carbon: 1, glass: 1, dtube: 1 };
function genTailBraced(S) {
  const b = S && S.tail && S.tail.brace;
  if (b === 'wires') return true;
  if (b === 'none') return false;
  return !GEN_TAIL_CANTILEVER[genSurfKey(S, 'stab')];
}

// ENGINE COOLING (ENGINE-COOLING, the user 12 Nov: "planes look the way they look because they need these things ...
// I'd rather that be encoded in physics"; futureDesigns/ENGINE-COOLING-2026-11.md, its defaults ruled "OK"). The heat
// genEngineThermo says the engine rejects is carried off by AIR, and the air comes in through what is DRAWN: the cowl's
// forward-facing openings, a scoop that faces the flight, a pusher nacelle's nose inlet, the wing radiators' mouths, the
// cylinder heads left in the wind. Read by 62_gen_aero genCooling; the join measures the openings (spec.cooling).
//   path      the air may warm by dT = eps (Tlim - T_ambient) before the hot side is at its limit: a hot day shrinks
//             the gap, which is why a hot climb is the sizing case. PROPOSED constants, calibrated so the cowls fitted
//             to real reference models (the Cub, the V2-172, the Jodel) pass the hot climb with a real margin (GATE COOL)
//   ivr       the inlet's BEST velocity ratio V_inlet / V_free (ENGINE-COOLING 3): a small inlet, the engine's passages
//             pulling hard behind it, runs near it (0.6-0.9 in a climb); a big one spills (the passages limit it)
//   passages  the engine's own fins and baffles: `passages` x the air its hot climb needs, at that climb's inlet speed,
//             with nothing ahead of them (an engine is built to be cooled); in series with the inlet and a drawn outlet,
//             mdot = 1 / sqrt(sum 1 / mdot_i^2). Calibrated so the reference-fitted cowls (the Cub, the V2-172, the
//             Jodel) keep a real margin and a big inlet stops buying air past ~3 x (it spills round the cowl)
//   kappaBare the heads and fins left in the stream (the Cub's, a bare engine's), beside the cowl's air
//   r         the exit velocity over the free stream: the momentum the air keeps (a baffled cowl 0.7, a radiator duct
//             with a diffuser 0.8): cooling drag D = mdot V (1 - r), CdA = 2 (mdot / rho V) (1 - r)
//   outRatio  the drawn outlet that passes the inlet's flow (the heated air is thinner: the classic 1.3 x)
//   slip      the slipstream's share at a nose inlet (behind the propeller's roots), of the actuator disc's velocity
//             ratio; a pusher's own inlets on the ground get `pushInflow` of the disc's static velocity (the prop sucks)
//   suck      IN FLIGHT a pusher's prop sucks on the cowl's OUTLET, just ahead of the disc (the user 12 Nov, the Super
//             Petrel: "it has quite a large opening"): the static pressure there falls by rho/2 ((V + v)^2 - V^2) of
//             the disc's induced velocity v, so the pressure that drives the air through the engine grows and the flow
//             with its root: V_in = V sqrt(1 + suck (f^2 - 1)), f = (V + v) / V the actuator disc's ratio; `suck` the
//             share of v at the outlet (the hub's inner disc, like `slip`)
//   hot       FAR 23.1043's climb cooling day: 38 C (100 F) at sea level, ISA + 23, full power at Vy
//   taxi      the hot strip: 5 m/s, 20 % power, the slipstream does the work
//   meredith  the heat added in a radiator DUCT is a little ramjet: thrust power ~ k M^2 Q (Meredith, RAE 1935); none on
//             a cowl
//   pass/warn the margin (air passed / air needed) the design check reads: under `pass` the engine overheats, under
//             `warn` it runs hot
const GEN_COOL = {
  cp: 1005,
  path: { air:      { Tlim: 160, eps: 0.30 },
          liquid:   { Tlim: 110, eps: 0.55 },
          electric: { Tlim: 70,  eps: 0.50 },
          turbine:  { Tlim: 90,  eps: 0.50 } },
  ivr: 0.8, passages: 3.0, kappaBare: 0.5,
  r: { cowl: 0.70, duct: 0.80 },
  outRatio: 1.3,
  slip: 0.6, etaClimb: 0.65, FM: 0.7, pushInflow: 0.25, suck: 0.6,
  hot: { dISA: 23, h: 0 },
  taxi: { V: 5, power: 0.2 },
  cruisePower: 0.75,
  meredith: 0.1,
  // (ENGINE-COOLING 5, 3 Dec: the wing radiators' mouths are measured as the wing layer DRAWS them - 62 genRadMouth -
  // where `radMouth` 0.8 x width x depth credited them about 1.4 x the opening inside the rolled lip)
  pass: 1.0, warn: 1.15,
  // THE ENGINE'S OWN FACTS the registry does not state (ENGINE-COOLING 5, the user 3 Dec on the Spitfire: "the wing
  // radiators seem huge already and still don't provide the requirements"), by powerplant type:
  //   Tlim    the coolant's climbing limit, C - a pressurised glycol engine runs far hotter than a light engine's
  //           water: the Merlin's pilot's notes give 125 C for a climb (135 C for 5 min)
  //   climbK  the climb rating as a share of the take-off power the registry quotes: FAR 23.1043 cools at the maximum
  //           CONTINUOUS power, which a light engine's take-off power is; a boosted engine's take-off rating is a few
  //           minutes' (the Merlin 66: +18 lb take-off, the +12 lb climb rating about 0.8 of it)
  engines: { merlin66_rotol4: { Tlim: 125, climbK: 0.8 } },
  // the oil's red line, C (a light aero engine's 118 C / 245 F): the cockpit's needle reaches it at exactly enough air
  oilRed: 118,
  // HEAT-NET (H1, GEN_RULES.heatNet; the plan's 3.3 and 3.5b, solved as one fixed sequence): every opening an orifice between the bay and the air AT ITS OWN
  // local pressure, p = p_local + q_local x Cp(facing); starting values from the NACA cowling reports and Hoerner, to be
  // replaced per engine by the makers' cooling data (H1c):
  //   Cd        an opening's discharge coefficient (sharp to rounded edges 0.6-0.8)
  //   etaR      a mouth facing the local flow recovers etaR of its dynamic pressure (clean lip 0.8-0.95)
  //   cpFlush   a flush opening along the mid-body, Cp (-0.05 to -0.15)
  //   cpShoulder a flush opening on the cowl's propeller-end shoulder, the forward 30 % (-0.3 to -0.6)
  //   cpBase    an opening facing aft, the base pressure (-0.1 to -0.25)
  //   cpGill    the gills' hoods add their own suction over a flush opening (Cp - kf sin(theta))
  //   dpNeed    (H1a's one figure, kept for an engine the law below cannot read) the fins' pressure drop, Pa
  //   gap       the propeller's disc stands this far ahead of the cowl's propeller end, m
  // H1c, THE FINS' PRESSURE DROP PER ENGINE (genHeatDpNeed), at the air the HOT climb needs (the installation figure is what
  // the airframe must give in its certification cooling test, judged hot-day corrected; impact table 2, 22 Dec):
  //   an engine's own GEN_COOL.engines row's dpNeed when a maker gives one; else
  //   AIR-COOLED HEADS: dpRef x (power per cylinder / cylRef) ^ dpExp - anchored on Lycoming's installation figure for
  //     the O-320, 5.5 in H2O = 1370 Pa at 40 hp a cylinder (the O-360's 6.5 in at 45 hp a cylinder gives the exponent
  //     between 1.1 and 1.4; 1.1 is what the fins' own scaling gives - heat per cylinder over a fin area growing with
  //     the cylinder - and reads the O-360 at 6.3 in, the A-65 at ~2 in). FLAGGED ESTIMATE off the anchor ('law').
  //   LIQUID (the radiator in the cowl, no duct): dpLiquid, a radiator core's drop at its design flow (~2 in), FLAGGED
  // H1f, THE ANCHOR ON THE MAKERS' OWN FIGURES (the real-type check, 23 Dec, plans/heat/realtype-check_2026-12-23.md;
  // advisory network only - today's law and every certificate read none of these):
  //   needAir   the network's air need for AIR-COOLED heads x this. Lycoming's IO-360-N1A Installation and Operation
  //             Manual (Feb 2016), Fig. C-4 "Cooling Air Requirements": 180 bhp on a 100 F day holding 500 F CHT takes
  //             1.8 lb/s = 0.8165 kg/s; the heat sheet (cool.air 0.45 x 134 kW) over cp x the air path's rise (36.7 K
  //             at 38 C) reads 1.64 kg/s - the air leaves the fins about twice as warm as the path's eps says, so the
  //             need is 0.8165 / 1.64 = 0.50 of it (the product decides; which of heat or rise is off, the chart does not)
  //   dpRef/dpExp/cylKnee/dpExpHi  the fins' drop at RATED power per cylinder, carried down the fins' own square law to
  //             the hot climb's air (the drop goes with the air squared, and the air with the power): the same chart,
  //             4.7 in H2O = 1170 Pa at 1.8 lb/s for 180 hp on 4 cylinders (33.5 kW each) - so dpRef 1030 at cylRef
  //             with the law's exponent 1.1 below that cylinder (the A-65 / O-320 side keeps its shape, scaled), and
  //             above it the growth flattened (dpExpHi) to NACA ARR 3H16 (Silverstein & Kinghorn, 1943): an R-1830-43
  //             (14 cylinders, 64 kW each) cooled on 4.5 in = 1120 Pa near its rating. (The old anchor - AOPA's 5.5 /
  //             6.5 in quoting Lycoming for the O-320 / O-360 - sits on the same chart's 435 F CHT, 135 bhp curve: the
  //             cooler cruise CHT, not the climb's limit.)
  net: { Cd: 0.65, etaR: 0.85, cpFlush: -0.10, cpShoulder: -0.40, cpBase: -0.20, cpGill: -0.15, dpNeed: 1250, gap: 0.10,
         dpRef: 1030, cylRef: 29830, dpExp: 1.1, cylKnee: 33500, dpExpHi: -0.066, dpLiquid: 500, finZ: 0.5,
         needAir: 0.50 },
};

const GEN_GAUGE = {
  e: { fus: 0.30, wing: 0.49, tail: 0.41, gear: 0.75 },
  lo: 0.6, hi: 3.0,
  // MASS-SCALE (2026-11-09): THE GEAR'S OWN CEILING. The 3.0 cap kept the gear of a Twin Wasp aeroplane at 3x a light
  // one's while its gross is 10x: the DC-3's gear billed 2.4 % of its gross where a transport's is 4-5 % (Torenbeek,
  // Synthesis of Subsonic Airplane Design 8.4; Raymer's transport gear law runs on (Nl Wl)^0.888, steeper than the
  // GA 0.768 used here). The GA law, uncapped to 8, puts the DC-3's at 4.7 %. Only a gear whose raw gauge passes 3
  // moves (a design gross over 4.3x its row's refGross: no light aeroplane)
  hiBy: { gear: 8.0 },
  iterations: 20,        // Newton steps on the fixed point; fixed, so a double generate is byte-equal
};

// ===========================================================================
// THE PANEL ARC, SESSION 2 (2026-09-11) — THE INSTRUMENT FIT, ITEMISED.
// ===========================================================================
// Until this date the fit was three lumps (6 / 12 / 26 kg, 700 / 2400 / 9500
// cr) and nothing on the dash knew what it was made of. The user's ruling:
// NEW LIST PRICES, documented per row, weights with them; the fit is a LIST
// the tiers preset and the player can edit; units are per build.
//
// Three catalogues, one table of tiers, one resolver. `spec.systems` keeps
// its name and its `fit` (the tier — no field changed home, no migration;
// a v8 save reads exactly as it did), and grows: `units`, `items` (null =
// the tier's list; a list = the player's), `elec` and `avionics` (each
// value null = the tier's answer), `side`. The dash draws what
// genSystemsResolve says and the ledger bills the same record — one keeper.
//
// PRICES: what the part costs NEW, in credits at parity with the dollar list
// prices of 2025-26 (the sources per row), rounded; mass is the unit with
// its mount and connector. The panel BOARD itself is GEN_OUTFIT.panelKgM2's
// (unchanged), the aerials are GEN_ACCESS's (they read `avionics` now), the
// wiring is the harness row below.
//
// POWER: 'none' (a pitot line, a cable, a fluid) / 'elec' (needs a bus: a
// battery, and draws `amps`) / 'vac' (needs suction: a venturi or an
// engine-driven pump). The resolver DROPS an item its build cannot feed and
// says so (`dropped`) — a turn coordinator on a Cub with no battery is not a
// cheaper instrument, it is a dead one.
//   d       dial cut-out, m (3-1/8 in = 79.4 mm, 2-1/4 in = 57.2 mm; 0 = no dial)
//   coaming the compass sits on the coaming, not the panel (iron)
//   perTank a sender per tank, billed with the gauge
// THE INSTRUMENT POD (WEIGHT STUDY, the user 13 Nov: no dashboard, the gauges in glider size on a small mount): a
// moulded pod on a stalk ahead of the stick, the dash gone - systems.mount 'pod' (the cage's instPod, the join). Its
// dials are the glider's 57 mm (2 1/4 in) flight instruments: d, and kgK of an 80 mm one's mass (a 57 mm ASI or vario
// ~0.25 kg, an altimeter ~0.30, against the 0.40-0.50 of an 80 mm one - INFERRED, glider-instrument catalogue weights
// as recalled); the pod itself podKg (a glass shell and its stalk). The frame bills it in the dash board's place
// (61_gen_frame panelM), the board none
const GEN_INSTR_POD = { d: 0.0572, kgK: 0.6, podKg: 0.2 };
const GEN_INSTR = {
  asi:     { name: 'airspeed indicator',   d: 0.0794, kg: 0.40, price: 350,
             power: 'none', note: 'UMA / Falcon 3-1/8 in; a TSO\'d United is ~700' },
  alt:     { name: 'altimeter',            d: 0.0794, kg: 0.50, price: 600,
             power: 'none', note: 'sensitive three-pointer; Falcon ~450, United 5934 ~1200' },
  vsi:     { name: 'vertical speed',       d: 0.0794, kg: 0.40, price: 320,
             power: 'none', note: 'UMA / Falcon' },
  ai:      { name: 'attitude, vacuum',     d: 0.0794, kg: 1.10, price: 1900,
             power: 'vac',  note: 'RC Allen RCA22 class' },
  aiE:     { name: 'attitude, electric',   d: 0.0794, kg: 1.00, price: 2800,
             power: 'elec', amps: 1.0, note: 'RC Allen RCA26 class' },
  dg:      { name: 'directional gyro',     d: 0.0794, kg: 1.20, price: 1600,
             power: 'vac',  note: 'RC Allen RCA11A class' },
  turn:    { name: 'turn coordinator',     d: 0.0794, kg: 0.70, price: 1260,   // PRICE-CAL: 800 -> 1 260 (RC Allen 82A TSO, $1 195-1 325)
             power: 'elec', amps: 0.3, note: 'Mid-Continent 1394T class' },
  tacho:   { name: 'tachometer',           d: 0.0794, kg: 0.45, price: 260,
             power: 'none', note: 'mechanical, cable-driven' },
  gmeter:  { name: 'accelerometer',        d: 0.0794, kg: 0.45, price: 500,
             power: 'none', note: 'three-needle, with the max hands' },
  oilP:    { name: 'oil pressure',         d: 0.0572, kg: 0.20, price: 130,
             power: 'none', note: 'mechanical, capillary line' },
  oilT:    { name: 'oil temperature',      d: 0.0572, kg: 0.20, price: 130,
             power: 'none', note: 'bulb and capillary' },
  fuel:    { name: 'fuel quantity',        d: 0.0572, kg: 0.25, price: 180,
             power: 'elec', amps: 0.1, perTank: { kg: 0.30, price: 90 },
             note: 'one gauge, a float sender per tank',
             // THE CHARGE GAUGE (A3, the 2026-09-20 playtest): the same key
             // on a battery build is the pack's state-of-charge meter, fed by
             // the pack's own BMS - no 12 V bus and no float senders. The key
             // stays `fuel` so every tier, save and layout slot holds; the
             // resolver swaps this row in (see genSystemsResolve).
             charge: { name: 'charge (state of charge)', d: 0.0572, kg: 0.20, price: 220,
                       power: 'pack', amps: 0, note: 'the BMS read-out on the panel (a Velis shows it on its EPSI)' } },
  fuelSight: { name: 'fuel sight gauge',   d: 0,      kg: 0.05, price: 30,
             power: 'none', note: 'a cork on a wire through the cap (J-3); a nose tank only' },
  volts:   { name: 'volt / ammeter',       d: 0.0572, kg: 0.15, price: 120,
             power: 'elec', amps: 0.02 },
  clock:   { name: '8-day clock',          d: 0.0572, kg: 0.25, price: 240,
             power: 'none', note: 'mechanical; a digital one is ~150' },
  // (G2808: drawn - a 2-1/4 in counter on the panel; it was faceless, billed and powered and never seen)
  hobbs:   { name: 'hour meter',           d: 0.0572, kg: 0.10, price: 110,
             power: 'elec', amps: 0.02 },
  compass: { name: 'magnetic compass',     d: 0.0700, kg: 0.30, price: 630,   // PRICE-CAL: 300 -> 630 (Airpath C2400, $455-883)
             power: 'none', coaming: true, note: 'Airpath C2300 class' },
};
// THE ELECTRICAL SYSTEM. A Cub-class aeroplane has NONE (hand-propped, a
// venturi or nothing for its gyros) and that is a legal, cheaper build. The
// harness is billed once any bus exists: master switch, breakers, wire,
// plus a little per powered item. Amps at 12 V; the bus is 31_elec.js's
// (session 4), which reads `Ah` and `A` from here.
const GEN_ELEC = {
  battery: {
    none:    { name: 'no battery',            kg: 0,   price: 0,   Ah: 0 },
    lead:    { name: 'lead-acid 12 V, 16 Ah', kg: 7.0, price: 180, Ah: 16,
               note: 'Odyssey PC680 class' },
    lithium: { name: 'lithium 12 V, 13 Ah',   kg: 2.3, price: 520, Ah: 13,
               note: 'EarthX ETX900 class' },
    // ELEC-SYSTEMS (9 Nov, futureDesigns/ELEC-SYSTEMS-2026-11.md): the CLASS rows, additive - no tier names them, so a
    // build that never picked one resolves exactly as before. `set` is the engine's set the row belongs to (GEN_ELEC_SETS).
    lifeSmall: { name: 'small lithium 12 V, 5 Ah', kg: 1.0, price: 260, Ah: 5, set: 'ultralight',
                 note: 'LiFePO4 4A2P class, 0.91 kg - what a Rotax 912 iS is wired for' },
    leadSmall: { name: 'small sealed lead 12 V, 9 Ah', kg: 3.2, price: 90, Ah: 9, set: 'ultralight',
                 note: 'a powersport AGM (YTX9 class) - the two-stroke ultralights\' usual' },
    leadHeavy: { name: 'heavy lead-acid 12 V, 35 Ah', kg: 12.5, price: 420, Ah: 35, set: 'heavy',
                 note: 'Gill G-35 class for a radial\'s cranking (ESTIMATE: mass and price not sourced; 12 V - a DC-3 / C-47 bus is really 24 V, the game keeps one 12 V bus)' },
  },
  alternator: {
    none:  { name: 'no alternator',   kg: 0,   price: 0,   A: 0 },
    // ELEC-SYSTEMS: `selfExcited` a machine that makes its own field - a DC generator off its iron's residual magnetism,
    // a permanent-magnet generator - and so carries the bus with NO battery once the engine turns above its cut-in
    // (a Rotax's regulator wants a 22 000 uF capacitor in place of the battery). An alternator excites its field from
    // the battery: with none it never comes on line (FAA AC 20-40), so its dials stay refused.
    gen20: { name: '20 A generator',  kg: 4.0, price: 450, A: 20, selfExcited: true, cableKgM: 0.055,
             note: 'the small Continentals\' belt generator; cuts in above idle' },
    alt60: { name: '60 A alternator', kg: 4.5, price: 1150, A: 60, cableKgM: 0.13,   // PRICE-CAL: 800 -> 1 150 (Plane-Power, $1 057-1 287)
             note: 'Plane-Power class, with its regulator' },
    // ELEC-SYSTEMS: `cutIn` the PROP rpm the row starts charging at (absent = 1100, the bus's own default: a geared Rotax
    // turns its prop ~2.4x slower than its crank, and its coil makes current from idle); `internal` the machine is inside
    // the engine's dry weight (the bill is the regulator; nothing is drawn on the case)
    coil12: { name: 'lighting coil + regulator, 12 A', kg: 0.8, price: 250, A: 12, cutIn: 500, internal: true, selfExcited: true, cableKgM: 0.055,
              set: 'ultralight', note: 'the two-stroke\'s own lighting coil and a rectifier-regulator (Rotax 503 / 582)' },
    int18:  { name: 'integrated generator, 18 A', kg: 0.9, price: 350, A: 18, cutIn: 700, internal: true, selfExcited: true, cableKgM: 0.055,
              set: 'ultralight', note: 'the Rotax 912\'s 250 W internal generator and its external regulator' },
    genHeavy: { name: 'heavy generator, 50 A', kg: 15.0, price: 2600, A: 50, selfExcited: true, set: 'heavy', cableKgM: 0.09,
                note: 'engine-driven, on a radial\'s accessory pad (ESTIMATE: ~15-18 kg for the period units; 12 V here, 24 V on a DC-3)' },
  },
  starter: {
    none: { name: 'hand-propped',      kg: 0,   price: 0,   amps: 0 },
    yes:  { name: 'electric starter',  kg: 4.0, price: 1100, amps: 150, cableKgM: 0.33,   // (2 AWG copper)   // PRICE-CAL: 700 -> 1 100 (Sky-Tec, $1 086-1 120)
            note: 'Sky-Tec class; 150 A while cranking' },
    // ELEC-SYSTEMS: `amps` is the bus's draw while cranking (cockpit.js reads it; `yes`'s 150 is the constant it had)
    ul:    { name: 'ultralight electric starter', kg: 3.5, price: 650, amps: 80, cableKgM: 0.13,   // (6 AWG) set: 'ultralight',
             note: 'Rotax 582 / 912 class (3.4-4.5 kg; 0.6 kW)' },
    heavy: { name: 'heavy direct-cranking starter', kg: 15.0, price: 2800, amps: 300, cableKgM: 0.55,   // (1/0 AWG) set: 'heavy',
             note: 'a radial\'s starter (DC-3: two Eclipse 12 V with brackets, 67 lb)' },
  },
  vac: {
    none:    { name: 'no suction',            kg: 0,   price: 0,   minV: 0 },
    venturi: { name: 'venturi',               kg: 0.4, price: 150, minV: 20,
               note: 'on the strut; makes suction above ~40 kt' },
    pump:    { name: 'engine-driven vacuum pump', kg: 1.2, price: 600, minV: 0,
               note: 'dry pump on the accessory pad; suction whenever the engine turns' },
  },
  // the harness: master + breakers + the wire. ELEC-SYSTEMS (9 Nov, the user: "go cable runs"; MASS-BUDGET.md): the
  // wire is BILLED BY ITS RUNS, not a lump - it follows where the current goes, not how heavy the structure is:
  //   the starter cable  battery -> contactor -> starter and its return, sized by the starter row's `cableKgM`
  //   the charging lead  generator -> bus, by the charging row's `cableKgM`
  //   a run per powered dial / radio (two 22 AWG conductors, `loadRunM` long)
  //   the outside lights  every bus aeroplane carries them (GEN_PRICES.lights bills them so): the nav lights out to
  //                      both tips, the tail light / beacon down the tail arm, the landing light a third out along
  //                      each wing - two conductors each at their gauge
  //   x `install` for the connectors, the clamps, the sleeving and the grommets
  // A 172 reads 3.7 kg of wire against the 5-7 kg REAL-FIGURES calls real: `install` is the one knob to calibrate when a
  // real harness weight is found. `kg` / `kgPerItem` are the rule this replaced (1.2 kg + 0.15 kg per powered item),
  // kept for the record. The bus parts (master contactor, bus bar, breakers) are GEN_ELEC_PARTS.bus, billed with it.
  harness: { kg: 1.2, kgPerItem: 0.15, price: 1200,   // PRICE-CAL: 250 -> 1 200 (wire, master, breakers; $500-3 000, est.)
             runs: { loadRunM: 2, loadKgM: 0.006, navKgM: 0.012, landKgM: 0.025, minFeedM: 0.6, install: 1.6 } },
};
// THE ELECTRICS AS INSTALLED PARTS (G2801, AVIONICS-GPS phase 2; futureDesigns/AVIONICS-STATUS-2026-10.md §1B, §1G).
// The rows above BILL; this table says what each billed thing IS once it is bolted in: its size, and where it hangs.
// It moves no mass and no price: the parts genSystemsResolve lists are the bill's own rows broken out (the harness
// row split into the bus - the master contactor, the bus bar and the breaker panel - and the wire), each `at` the
// frame station 61_gen_frame bills it on (`firewallLow` the firewall ring's lower pair, `engine` the accessory case
// = the engine pair, `panel` the firewall ring's top pair, where the dash hangs). The engine bay draws the battery,
// the generator and the starter from these (no longer from its own rows); the dash draws the breakers.
//   dims  a box, m (length x width x height, the battery's case); len / dia a can (the rotating machines)
const GEN_ELEC_PARTS = {
  battery: {
    lead:    { dims: [0.178, 0.079, 0.168], note: 'Odyssey PC680: 178 x 79 x 168 mm' },
    lithium: { dims: [0.150, 0.086, 0.132], note: 'EarthX ETX900: 150 x 86 x 132 mm' },
    lifeSmall: { dims: [0.113, 0.070, 0.105], note: 'a 4-cell LiFePO4 brick' },
    leadSmall: { dims: [0.150, 0.087, 0.105], note: 'YTX9 class: 150 x 87 x 105 mm' },
    leadHeavy: { dims: [0.260, 0.170, 0.220], note: 'a heavy cranking battery' },
  },
  alternator: {
    gen20: { len: 0.21, dia: 0.11, note: 'a belt generator on the case top' },
    alt60: { len: 0.16, dia: 0.13, note: 'Plane-Power class, gear-driven on the accessory pad' },
    genHeavy: { len: 0.30, dia: 0.16, note: 'a radial\'s engine-driven generator' },
  },
  starter: { yes: { len: 0.19, dia: 0.09, note: 'Sky-Tec class, on the ring gear' },
             ul: { len: 0.15, dia: 0.08, note: 'a Rotax-class starter' },
             heavy: { len: 0.30, dia: 0.17, note: 'a radial\'s direct-cranking starter' } },
  // the bus: the master contactor and the bus bar (`kg`), plus a breaker each (`perBreaker`) - the share of the
  // harness row that is not wire. The wire is the rest of the row, so the two always add up to it exactly.
  bus: { kg: 0.45, perBreaker: 0.03 },
  // a breaker's rating: the next standard push-to-reset size over 1.4 x what it feeds (a Klixon 7274's sizes);
  // the alternator's field breaker is 5 A whatever the alternator
  breakerSizes: [1, 2, 3, 5, 7.5, 10, 15, 20, 25, 30, 35],
  breakerMargin: 1.4, fieldA: 5,
};
// THE ENGINE'S SETS (ELEC-SYSTEMS, 9 Nov; futureDesigns/ELEC-SYSTEMS-2026-11.md). Not a new kind of choice: each set is
// the three catalogue rows (battery, charging, starter) an engine of that size usually carries, so the garage can mark
// them on the parts' own tiles and fit them in one press. 'light' is the basic tier's own set (the Cub's, the Jodel's),
// so the tiers and every saved build stay where they were. The engine only SUGGESTS (genElecSetOf); nothing applies it.
//   ultralight  a Rotax 503 / 582 / 912: a small battery, the engine's own coil or generator, a 3.5 kg starter (~6 kg)
//   light       a Continental / Lycoming flat four or six: PC680, 20 A generator, Sky-Tec (~15 kg, as every build had)
//   heavy       a radial: a cranking battery, an engine-driven generator, a direct-cranking starter (~43 kg)
// (the vacuum source is not in a set: it follows the gyros, not the engine)
const GEN_ELEC_SETS = {
  ultralight: { name: 'Ultralight', battery: 'leadSmall', alternator: 'coil12', starter: 'ul',
                note: 'two-stroke or Rotax 912 class: a small battery, the engine\'s own coil, a light starter' },
  light:      { name: 'Light', battery: 'lead', alternator: 'gen20', starter: 'yes',
                note: 'flat four or six (Continental, Lycoming): what the basic fit carries' },
  heavy:      { name: 'Heavy', battery: 'leadHeavy', alternator: 'genHeavy', starter: 'heavy',
                note: 'a radial or a big piston: cranking battery, engine-driven generator, heavy starter' },
};
// AS BUILT (REAL-FIGURES, 9 Nov: "engine mass cannot tell a 1940 trainer from a 1950 Beaver"): where history says what an
// engine's aeroplanes carried, that wins over the mass rule. Kept OUT of POWERPLANTS (its rows ride into the build's
// params, so a field there would move every build's fingerprint). Keyed by the powerplant row.
const GEN_ELEC_AS_BUILT = {
  a65_sensenich74:  { set: 'none', why: 'the A-65-8 of the J-3 Cub and the Jodel D.11: no starter, no generator - hand-propped' },
  clerget9b_wood:   { set: 'none', why: 'a 1917 rotary (the Camel): magnetos only, swung by hand' },
  gipsymajor1_wood: { set: 'none', why: 'the Tiger Moth as built: no electrics (some post-war ones got a wind generator for lights)' },
  w670_hs2b:        { set: 'none', why: 'the PT-17 as delivered: no electrical system, a hand-cranked inertia starter' },
  mikron3_wood:     { set: 'none', why: 'a 1930s light engine: magnetos only, swung by hand' },
};
// the set the engine suggests: none for a motor or a turbine (a pack or its own starter-generator), ultralight for a
// two-stroke or anything under 70 kg dry (a Rotax 912 is 57-61 kg), heavy over 200 kg (the radials), light between.
// A Rotax 912's own coil is the 18 A integrated generator, a two-stroke's the 12 A lighting coil: `alternator` says which.
function genElecSetOf(engine, key) {
  const E = engine || {};
  const AB = key && GEN_ELEC_AS_BUILT[key];
  if (AB) return { set: AB.set, why: (E.name || key) + ': ' + AB.why };
  if (E.family === 'electric') return { set: null, why: 'an electric motor: the pack starts it, no 12 V starter' };
  if (E.family === 'turbine') return { set: 'heavy', why: 'a turbine: a heavy starter-generator' };
  const kg = +E.mass || 0;
  if (E.family === 'two' || (kg > 0 && kg < 70))
    return { set: 'ultralight', alternator: E.family === 'two' ? 'coil12' : 'int18',
             why: (E.name || 'the engine') + ', ' + Math.round(kg) + ' kg: an ultralight\'s electrics' };
  if (kg > 200) return { set: 'heavy', why: (E.name || 'the engine') + ', ' + Math.round(kg) + ' kg: a heavy engine\'s electrics' };
  return { set: 'light', why: (E.name || 'the engine') + ', ' + Math.round(kg) + ' kg: a light aeroplane\'s electrics' };
}
// THE LAMPS' DRAWS (A at 12 V) - cockpit.js's LIGHT_AMPS moved into the core (E6): the bus, the breaker sizes and
// GATE ELEC read one table. The beacon draws half its rating on average (the lamp is pulsed).
const GEN_LIGHT_AMPS = { taxi: 5, beacon: 3, land: 8, nav: 2.5, flood: 0.5, instr: 0.6, pedal: 0.3, pax: 0.5 };
// the interior lamps share one breaker ('cabinLt'); each outside light has its own (named apart from the radios':
// the NAV receiver's breaker is 'nav', the navigation lights' 'navLt')
const GEN_LIGHT_BREAKER = { taxi: 'taxiLt', beacon: 'beaconLt', land: 'landLt', nav: 'navLt',
                            flood: 'cabinLt', instr: 'cabinLt', pedal: 'cabinLt', pax: 'cabinLt' };
function genBreakerSize(amps) {
  const P = GEN_ELEC_PARTS, need = Math.max(1, (+amps || 0) * P.breakerMargin);
  for (const s of P.breakerSizes) if (s >= need - 1e-9) return s;
  return P.breakerSizes[P.breakerSizes.length - 1];
}
// THE AVIONICS. The radios need a bus; the aerials that carry them are
// GEN_ACCESS rows (comm / nav / transponder) and read this through
// genAccessNeeds. `later` rows are declared so the ledger's schema is final
// — priced and weighed when fitted, nothing drawn yet (a receiver in the
// stack, no needle).
// COMMS-SECTION (8 Nov; the user via A0: "give them their own section ... COMMUNICATIONS. At some point we'll end up
// having a radio, but right now just cosmetically. But let's prepare for that, for a coherent set"). THE SET: each radio
// the panel can carry, the avionics key that fits it (GEN_AVIONICS, spec.systems.avionics) and the GEN_ACCESS row that is
// its aerial (the row's own `radio` names it back). The garage's Communications part is laid out from this table, in
// this order; a working radio later reads "fitted, powered, its aerial placed and whole" through it. Nothing flies off it
// today. `later` rows are declared, not drawn: COM 2 (a second COM and blade), the GPS's own aerial and the ELT
// (COMMS-SECTION ready 2).
const GEN_COMMS = [
  { radio: 'com1', label: 'COM 1',       avionics: 'com',  aerial: 'commAerial' },
  { radio: 'com2', label: 'COM 2',       avionics: null,   aerial: null, later: true },
  { radio: 'nav',  label: 'NAV',         avionics: 'nav',  aerial: 'navAerial' },
  { radio: 'xpdr', label: 'Transponder', avionics: 'xpdr', aerial: 'xpdrAerial' },
  { radio: 'gps',  label: 'GPS',         avionics: 'gps',  aerial: 'gpsAerial' },    // (ready 2: a panel, glass or 10 in unit)
  { radio: 'elt',  label: 'ELT',         avionics: 'elt',  aerial: 'eltAerial' },
];
// the GPS units that carry a roof aerial (a portable has its own in the unit)
const genGpsPuck = g => g === 'panel' || g === 'glass' || g === 'flat' || g === 'flatPair';

const GEN_AVIONICS = {
  com: {
    none:    { name: 'no radio',           kg: 0,   price: 0,    amps: 0 },
    compact: { name: 'VHF COM, compact',   kg: 1.0, price: 1600, amps: 0.5, ampsTx: 2.0,
               note: 'Trig TY91 class with its controller; a Garmin GTR 200 is ~1800' },
  },
  xpdr: {
    none:  { name: 'no transponder',      kg: 0,   price: 0,    amps: 0 },
    modeS: { name: 'Mode-S transponder',  kg: 0.7, price: 3400, amps: 0.7,   // PRICE-CAL: 2 300 -> 3 400 (Trig TT21 $3 053, GTX 335 $3 399-3 893)
             note: 'Trig TT21 class; an ADS-B-out GTX 335 is ~3300' },
  },
  nav: {
    none: { name: 'no nav receiver',      kg: 0,   price: 0,    amps: 0 },
    vor:  { name: 'VOR receiver + CDI',   kg: 1.6, price: 2200, amps: 0.5, later: true,
            note: 'a second-hand KX 155 + KI 208; navaids are a world item' },
  },
  // G2803 (AVIONICS-GPS phase 2): the GPS is DRAWN now - a unit on the panel's plate whose screen is the moving map
  // (src/viewer/gps_face.js) - so its rows lose `later` and carry their FACE: the unit's front (w x h) and the
  // screen in it (sw x sh), m, from the makers' drawings. Mass, price and draw are unchanged. The portable is drawn
  // in a panel cradle (the plate is where the layout has room; a yoke mount is the crew layer's, not this one's).
  gps: {
    none:     { name: 'no GPS',             kg: 0,   price: 0,    amps: 0 },
    // G2812 (the user, 27 Oct: "fix the bezel so the screen fills it ... a few generic buttons straight on the GPS"):
    // the face is the unit's housing ROUND its screen - a frame, a band of four softkeys (`keys`: under the screen, or a
    // column on its left for a slim navigator) and, where the face leaves the room, the dual knob on the pilot's right.
    // The glass unit's was 198 x 159 mm round a 155 x 93 screen, drawn on its side (159 wide): half of it blank housing.
    // `knob`: the unit has the dual knob (a portable has none: its screen is centred)
    portable: { name: 'portable GPS',       kg: 0.7, price: 900,  amps: 0.5,
                face: { w: 0.135, h: 0.087, sw: 0.111, sh: 0.067, keys: 'below' },
                note: 'aera 660 class (135 x 87 mm, a 5 in 800 x 480 screen) in a panel cradle' },
    panel:    { name: 'panel GPS navigator', kg: 1.5, price: 6300, amps: 1.0,   // PRICE-CAL: 4 500 -> 6 300 (GPS 175 $4 995, GNX 375 $7 995)
                face: { w: 0.159, h: 0.051, sw: 0.112, sh: 0.040, keys: 'left', knob: true },
                note: 'GPS 175 class (6.25 x 2 in, a 4.8 in screen)' },
    glass:    { name: 'glass PFD/MFD',       kg: 3.5, price: 6500, amps: 2.5,
                face: { w: 0.193, h: 0.115, sw: 0.155, sh: 0.093, keys: 'below', knob: true },
                note: 'G3X Touch / HDX class with ADAHRS and magnetometer (a 7 in screen, 193 x 115 mm with its softkeys and dual knob); drawn as its map page' },
    // G2815 (the user, 27 Oct: "a larger version, more like a tablet or a small screen. Typically what you'd see fitted in
    // cessna skyhawks. I don't expect all other instruments to fit then ... 2 of them, one configured PFD by default, one
    // MFD ... or only 1 of them, and if one ... on the pilot side or the passenger side"): the G1000 class display, one
    // (`flat`: the PFD; systems.gpsSide 'pilot' or 'copilot', written only once picked) or two (`flatPair`: the PFD in front of the pilot,
    // the MFD with its engine strip beside it). Its face: a 10.4 in 4:3 screen in a 271 x 208 mm bezel, a knob each side
    // (`knobs: 'both'`), twelve softkey caps under the glass (`keysN`) of which four switch (`keySlots`: the same four
    // KEYS the smaller units have). Mass, price and draw are per display x n (GDU 1040 class: 2.7 kg, ~4 A)
    flat:     { name: '10 in glass display', kg: 2.9, price: 9500, amps: 4.0,
                face: { w: 0.271, h: 0.208, sw: 0.211, sh: 0.158, keys: 'below', knob: true, knobs: 'both', keysN: 12, keySlots: [1, 2, 3, 11], n: 1 },
                note: 'G1000 GDU 1040 class with ADAHRS (a 10.4 in 1024 x 768 screen, 271 x 208 mm): the PFD, the map on its page' },
    flatPair: { name: 'twin 10 in displays (PFD + MFD)', kg: 5.8, price: 19000, amps: 8.0,
                face: { w: 0.271, h: 0.208, sw: 0.211, sh: 0.158, keys: 'below', knob: true, knobs: 'both', keysN: 12, keySlots: [1, 2, 3, 11], n: 2 },
                note: 'G1000 class, a Skyhawk\'s: the PFD in front of the pilot, the MFD with its engine strip beside it' },
  },
  // COMMS-SECTION ready 2 (9 Nov): the emergency locator, an option and nothing more (the user: "non essential feature
  // at this stage"). Its own battery (no bus, no breaker, no panel room), bolted in the tailcone under its whip; billed
  // with the radios, its mass placed aft (61_gen_frame.js). In a spec only when fitted (genSystemsResolve, clampSpec).
  elt: {
    none:   { name: 'no ELT',                 kg: 0,   price: 0,    amps: 0 },
    fitted: { name: 'ELT, 406 MHz',            kg: 1.0, price: 1100, amps: 0, ownBattery: true,
              note: 'ACK E-04 / Artex ELT 345 class with its own battery and whip aerial, in the tailcone' },
  },
};
// G2815: where a single big display stands - in front of the pilot or of the passenger beside him
const GEN_GPS_SIDES = ['pilot', 'copilot'];
// THE TIERS: what each fit buys. Day VFR is what an engine and an airframe
// need to be flown; basic is the user's minimum set (speed, altitude,
// attitude, climb, compass, clock, rpm, fuel) with the electrics that feed a
// fuel gauge and a starter; IFR is the six-pack with radios behind an
// alternator. `custom` takes everything from the spec.
const GEN_SYSTEMS = {
  minimal: { name: 'Minimal (day VFR)',
             items: ['asi', 'alt', 'tacho', 'oilP', 'oilT', 'compass', 'fuelSight'],
             elec: { battery: 'none', alternator: 'none', starter: 'none', vac: 'none' },
             avionics: { com: 'none', xpdr: 'none', nav: 'none', gps: 'none' } },
  basic:   { name: 'Basic VFR',
             items: ['asi', 'alt', 'ai', 'vsi', 'compass', 'clock', 'tacho',
                     'oilP', 'oilT', 'fuel', 'volts'],
             elec: { battery: 'lead', alternator: 'gen20', starter: 'yes', vac: 'venturi' },
             avionics: { com: 'compact', xpdr: 'none', nav: 'none', gps: 'none' } },
  ifr:     { name: 'IFR panel + radios',
             items: ['aiE', 'asi', 'alt', 'turn', 'dg', 'vsi', 'compass', 'clock',
                     'tacho', 'oilP', 'oilT', 'fuel', 'volts', 'hobbs'],
             elec: { battery: 'lead', alternator: 'alt60', starter: 'yes', vac: 'pump' },
             avionics: { com: 'compact', xpdr: 'modeS', nav: 'vor', gps: 'none' } },
  custom:  { name: 'Custom fit', items: null,
             elec: { battery: 'lead', alternator: 'gen20', starter: 'yes', vac: 'venturi' },
             avionics: { com: 'compact', xpdr: 'none', nav: 'none', gps: 'none' } },
};
const GEN_SYSTEMS_UNITS = { aviation: 'kt / ft / fpm', metric: 'km/h / m / m/s' };
const GEN_SYSTEMS_SIDES = ['pilot', 'centre'];
// THE ONE READER. The ledger, the dash, the plaque, the aerials and the bus
// all read this record, so they cannot disagree about what the aeroplane
// carries. Takes a spec (resolved or not: it needs only `systems` and the
// vessel count) and returns:
//   tier, units, side, items[] (keys, deduped, fed), elec{}, avionics{}
//   (keys), dropped[] ({key, why}), rows[] ({key, group, name, kg, price,
//   amps}), bill.panel/elec/avionics {kg, price}, kg, price, loads[] ({key,
//   amps}), hasBus, battAh, altA, starter (bool), vac (key)
// G2801 (AVIONICS-GPS phase 2) adds, moving nothing in the bill:
//   loads[].av      the radios ride the AVIONICS bus, behind the avionics master
//   loads[].cb      the breaker that feeds the load
//   breakers[]      {key, A, feeds[], group} - one per powered dial and radio, the alternator's field, and (with
//                   opts.lights, the light keys the build has FITTED) one per outside light and one for the cabin's
//   parts[]         {key, kind, name, kg, at, dims | len/dia} - the electrics as installed things (GEN_ELEC_PARTS);
//                   the bus and the wire split the harness row and add up to it exactly
// THE HARNESS BY ITS RUNS (ELEC-SYSTEMS, 9 Nov; GEN_ELEC.harness above). Pure on the spec, so the frame, the ledger and
// the column bill one number: the bus parts (contactor, bar, a breaker per powered load and the field's - the lights'
// breakers are 30 g each and left out, so the number does not depend on the lights the caller names) plus the wire.
// Lengths from the spec: the engine's station (the firewall is x = 0; a pusher's engine aft of it), the widest wing's
// span, the tail arm.
// WS-252: `battX` - the station of the ring a battery placed by hand is billed on (genBattPlace); the STARTER cable then
// runs from it to the engine. The alternator's lead keeps the firewall feed (it charges through the bus). Absent (null /
// undefined), every number is the one it was.
function genHarnessKg(S, elec, nPowered, battX) {
  const H = GEN_ELEC.harness.runs, PT = GEN_ELEC_PARTS.bus;
  const eng = S && S.engines && S.engines[0];
  // (lengths to the centimetre: a wire run is an estimate, and the join measures the engine's station to a few 1e-9 m
  // differently from node - GATE JOINPARITY - which an unrounded length carried into every node of the build)
  const cm = x => Math.round(x * 100) / 100;
  const feed = Math.max(H.minFeedM, cm(Math.abs((eng && +eng.x) || 0) + 0.2));
  const feedSt = (typeof battX === 'number' && isFinite(battX))
    ? Math.max(H.minFeedM, cm(Math.abs(battX - ((eng && +eng.x) || 0)) + 0.2)) : feed;
  let span = 0;
  for (const w of (S && S.wings) || []) if (w && +w.span > span) span = cm(+w.span);
  const arm = cm((S && S.fuselage && +S.fuselage.tailArm) || 0);
  const st = GEN_ELEC.starter[elec.starter], al = GEN_ELEC.alternator[elec.alternator];
  let w = 0;
  if (st && st.cableKgM) w += 2 * feedSt * st.cableKgM;
  if (al && al.cableKgM) w += (feed + 0.4) * al.cableKgM;
  w += nPowered * 2 * H.loadRunM * H.loadKgM;
  w += 2 * (span / 2) * 2 * H.navKgM + (arm + 0.5) * 2 * H.navKgM + 2 * (span / 6 + 1) * 2 * H.landKgM;
  const bus = PT.kg + PT.perBreaker * (nPowered + (al && al.A > 0 ? 1 : 0));
  return +(bus + H.install * w).toFixed(3);
}
// THE FUSELAGE'S RINGS (WS-252), one home: the frame builds its stations from these (61_gen_frame genLattice, section
// 1) and the systems resolve reads the ring a hand-placed battery is billed on. On a RESOLVED spec (cab.len,
// fuse.boxRear, fuse.tailArm filled). Rings 0..2 are firewall / cabin front / cabin rear; a cabin longer than
// GEN_RULES.cabBayMax gets evenly spaced rings between its front and rear (G3504); then the box end (boxRear) when a
// cargo bay lengthens the box, and the tail bays evenly to the tail arm.
// (the cabin's sub-rings: how many full-section rings stand between its front and rear)
function genRingCabSub(S) {
  const R = GEN_RULES, cab = S.cab || S.cabin;
  return (R.cabBayMax > 0 && cab.len > R.cabBayMax + 1e-6) ? Math.ceil(cab.len / R.cabBayMax - 1e-9) - 1 : 0;
}
function genRingXs(S) {
  const cab = S.cab || S.cabin, fu = S.fuse || S.fuselage;
  const cabRear = cab.noseGap + cab.len;
  const boxRear = fu.boxRear;                 // cabin + cargo bay: full section
  const xs = [0, cab.noseGap, cabRear];
  const nCabSub = genRingCabSub(S);
  for (let k = nCabSub; k >= 1; k--) xs.splice(2, 0, cab.noseGap + cab.len * k / (nCabSub + 1));
  if (boxRear > cabRear + 1e-6) xs.push(boxRear);
  for (let i = 1; i <= fu.tailBays; i++)
    xs.push(boxRear + (fu.tailArm - boxRear) * i / fu.tailBays);
  return xs;
}
// ...and each ring's section {x, w (half width), yb (floor), yt (deck)}, the frame's own (moved here unchanged, WS-252)
function genRingST(S, xs) {
  const cab = S.cab || S.cabin, fu = S.fuse || S.fuselage;
  const SHP = GEN_SHAPES[fu.shape] || GEN_SHAPES.straight;
  const boxRear = fu.boxRear;
  // G54.1: when the join measured the boom PROFILE, the aft stations take
  // their section from it, row-interpolated by the same normalised t — the
  // built boom's own heights, section by section, instead of the family
  // exponent. The user's prescription verbatim: mains fixed, tailwheel
  // measured, "adjust the height of every section of the boom".
  const PROF = Array.isArray(fu.profile) && fu.profile.length >= 2
             ? fu.profile : null;
  const profAt = t0 => {
    let a = PROF[0], b = PROF[PROF.length - 1];
    if (t0 <= a.t) b = PROF[1];
    else if (t0 >= b.t) a = PROF[PROF.length - 2];
    else for (let i = 1; i < PROF.length; i++)
      if (PROF[i].t >= t0) { b = PROF[i]; a = PROF[i - 1]; break; }
    const u = Math.max(0, Math.min(1,
      (t0 - a.t) / Math.max(1e-6, b.t - a.t)));
    return { w: a.w + (b.w - a.w) * u, yb: a.yb + (b.yb - a.yb) * u,
             yt: a.yt + (b.yt - a.yt) * u };
  };
  return xs.map(x => {
    if (x <= boxRear) {
      // G54.3: the ring AT the box end takes the measured profile's first
      // row when there is one — the built belly can already be sweeping up
      // at the passenger pillar, and the full-box default dipped below it
      // (user: "still one fitting issue around the passenger pillar").
      if (PROF && x >= boxRear - 1e-6) {
        const p = profAt(0);
        return { x, w: p.w, yb: p.yb, yt: p.yt };
      }
      // firewall is slightly narrower and lower than the cabin (cowl line)
      const u = x / Math.max(1e-6, cab.noseGap);
      const f = x < cab.noseGap ? u : 1;
      // ring 0 is the firewall: its top is the COWL DECK, well below the cabin
      // roof, and the step between them is the windscreen (see 63_gen_skin.js)
      const deck = fu.cowlDeck;
      return { x, w: cab.halfW * (0.92 + 0.08 * f), yb: -0.02 * f,
               yt: cab.h * (deck + (1 - deck) * f) };
    }
    const t0 = (x - boxRear) / Math.max(1e-6, fu.tailArm - boxRear);
    if (PROF) { const p = profAt(t0); return { x, w: p.w, yb: p.yb, yt: p.yt }; }
    // the SHAPE FAMILY is the profile of the aft taper: an exponent on the
    // station fraction, so width, floor and deck all narrow together but on a
    // straight, late (waisted) or early (pod-and-boom) curve. See GEN_SHAPES.
    const t = SHP.taper === 1 ? t0 : CORE_MATH.pow(t0, SHP.taper);
    return { x, w: cab.halfW + (fu.tailW - cab.halfW) * t,
             yb: -0.02 + (fu.tailBot + 0.02) * t,
             yt: cab.h + (fu.tailTop - cab.h) * t };
  });
}
// THE BATTERY PLACED BY HAND (WS-252; the user via A0, 7 Dec: "garage controls to place the battery by hand ... it must
// stay on structure the frame can bill, never floating"). spec.systems.battPlace = { st, y, x }, each key only when its
// row is set (absent: the firewall's lower pair, centred - the line it always was):
//   st  0..0.85  the station, a fraction of the fuselage from the firewall (0) to its last ring; it SNAPS to the
//                nearest ring 0..n-2 (never the last, the tailpost's), here where the rings are known
//   y   0..1     from the ring's floor (0, its lower pair) to its deck (1): billed bilinearly on the two pairs
//   x   -1..1    across: the R pair takes 0.5 + 0.5 x of it (R is the frame's +z side), the L pair the rest
// `Sr`: the spec the rings are read from when `S` is not resolved (the column hands the garage's resolved spec); with
// no rings to read (an unresolved spec and none handed) the answer is null and nothing moves. Returns
//   { i, n, role, st, y, x, ring: {x, w, yb, yt}, wB, wT, wL, wR, at: [x, y, z] }   (at: the billed centre, frame m)
const GEN_BATT_PLACE = { st: [0, 0.85], y: [0, 1], x: [-1, 1] };
function genBattPlace(S, Sr) {
  const bp = S && S.systems && S.systems.battPlace;
  if (!bp || typeof bp !== 'object') return null;
  const num = v => typeof v === 'number' && isFinite(v);
  if (!num(bp.st) && !num(bp.y) && !num(bp.x)) return null;
  const R0 = (Sr && typeof Sr === 'object') ? Sr : S;
  const cab = R0 && (R0.cab || R0.cabin), fu = R0 && (R0.fuse || R0.fuselage);
  if (!cab || !fu || !num(cab.noseGap) || !num(cab.len) || !num(cab.halfW) || !num(cab.h) ||
      !num(fu.boxRear) || !num(fu.tailArm)) return null;
  const xs = genRingXs(R0);
  if (xs.length < 2) return null;
  const ST = genRingST(R0, xs);
  const cl = (v, k) => Math.min(GEN_BATT_PLACE[k][1], Math.max(GEN_BATT_PLACE[k][0], v));
  const st = num(bp.st) ? cl(bp.st, 'st') : 0, y = num(bp.y) ? cl(bp.y, 'y') : 0, x = num(bp.x) ? cl(bp.x, 'x') : 0;
  const xT = st * xs[xs.length - 1];
  let i = 0;
  for (let k = 1; k <= xs.length - 2; k++) if (Math.abs(xs[k] - xT) < Math.abs(xs[i] - xT) - 1e-9) i = k;
  const s = ST[i], cabRear = cab.noseGap + cab.len;
  const role = i === 0 ? 'engine bay' : s.x < cabRear - 1e-6 ? 'cabin floor'
    : s.x <= fu.boxRear + 1e-6 ? 'behind the seats' : 'aft fuselage';
  return { i, n: xs.length, role, st, y, x, ring: { x: s.x, w: s.w, yb: s.yb, yt: s.yt },
           wB: 1 - y, wT: y, wL: 0.5 - 0.5 * x, wR: 0.5 + 0.5 * x,
           at: [s.x, s.yb + (s.yt - s.yb) * y, x * s.w] };
}
function genSystemsResolve(S, opts) {
  const sy = (S && S.systems) || {};
  const tier = GEN_SYSTEMS[sy.fit] ? sy.fit : 'basic';
  const T = GEN_SYSTEMS[tier];
  const pick = (tab, v, d) => (v != null && tab[v]) ? v : d;
  const elec = {}, avionics = {};
  for (const k of ['battery', 'alternator', 'starter', 'vac'])
    elec[k] = pick(GEN_ELEC[k], sy.elec && sy.elec[k], T.elec[k]);
  for (const k of ['com', 'xpdr', 'nav', 'gps'])
    avionics[k] = pick(GEN_AVIONICS[k], sy.avionics && sy.avionics[k], T.avionics[k]);
  // COMMS-SECTION ready 2: the ELT is resolved only when fitted (no tier carries one; every other build keeps its keys)
  if (sy.avionics && sy.avionics.elt === 'fitted') avionics.elt = 'fitted';
  // G2815: a single big display's side (only for it: no other fit carries the key)
  if (avionics.gps === 'flat') avionics.gpsSide = sy.gpsSide === 'copilot' ? 'copilot' : 'pilot';
  // A BATTERY BUILD HAS A CHARGE GAUGE (A3, 2026-09-20): a pack has no cork
  // on a wire, so the minimal tier's sight glass becomes the pack's own
  // meter, and the `fuel` key reads GEN_INSTR.fuel.charge - fed by the pack,
  // never dropped for want of a 12 V bus. The user's 2 kWh trainer flew with
  // NO energy instrument at all (minimal fit: fuelSight, battery 'none') and
  // spiralled into the sea with nothing that said why.
  const battery = !!(S && S.energy && S.energy.kind === 'battery');
  const rowOf = k => (battery && k === 'fuel') ? GEN_INSTR.fuel.charge : GEN_INSTR[k];
  const custom = Array.isArray(sy.items);
  // WS-553 (the user, 23 Dec: the magnetic compass "sticks out too much" - off by default): a NEW build (`noCompass`,
  // written at its birth only) takes its tier's list without the compass; every card before it keeps its compass and
  // its mass (A0, 23 Dec: the v2 layout is a layout-only change), and a list of the player's own keeps what it names
  const tierItems = (T.items || GEN_SYSTEMS.basic.items).filter(k => !(sy.noCompass === true && k === 'compass'));
  const src = (custom ? sy.items : tierItems).map(k => (battery && k === 'fuelSight') ? 'fuel' : k);
  const seen = new Set(), items = [], dropped = [];
  // a bus: a battery, or a self-exciting generator with none (it lives only above its cut-in - the cockpit's bus says
  // so in flight; the dials, the radios and the harness are fitted and billed as on any bus)
  const hasBus = elec.battery !== 'none' || !!(GEN_ELEC.alternator[elec.alternator] && GEN_ELEC.alternator[elec.alternator].selfExcited);
  const vacOn = elec.vac !== 'none';
  // NO ROOM ON THE DASH (G2808, the user: "Wysiwyg, and as billed for all"): what the panel's layout could not place
  // (a dial, a radio head, the GPS, a breaker - the join writes `noRoom` from the layout the dash was drawn with) is
  // not drawn, so it is not carried: off the bill, off the bus. The panel layer lays out from its own state, which
  // never holds this list, so a dial dropped here is offered the dash again on every build.
  const noRoom = new Set(Array.isArray(sy.noRoom) ? sy.noRoom.filter(k => typeof k === 'string') : []);
  for (const k of src) {
    const r = rowOf(k);
    if (!r || seen.has(k)) continue;
    seen.add(k);
    // A MOTOR HAS NO OIL (G442.1, the user's ruling): a tier's oil pressure
    // and oil temperature are dropped on a battery build, and say so; a
    // player's own list that names them keeps them (a custom fit is explicit)
    if (battery && !custom && (k === 'oilP' || k === 'oilT')) { dropped.push({ key: k, why: 'no oil (electric)' }); continue; }
    if (r.power === 'elec' && !hasBus) { dropped.push({ key: k, why: 'no battery' }); continue; }
    if (r.power === 'vac' && !vacOn) { dropped.push({ key: k, why: 'no suction' }); continue; }
    if (noRoom.has(k)) { dropped.push({ key: k, why: 'no room on the dash' }); continue; }
    items.push(k);
  }
  for (const k of ['com', 'xpdr', 'nav', 'gps'])
    if (avionics[k] !== 'none' && !hasBus) { dropped.push({ key: k, why: 'no battery' }); avionics[k] = 'none'; }
    else if (avionics[k] !== 'none' && noRoom.has(k)) { dropped.push({ key: k, why: 'no room on the dash' }); avionics[k] = 'none'; }
  // the bill, row by row
  const rows = [], loads = [];
  const nTanks = Math.max(1, ((S && S.energy && S.energy.vessels) || []).length || 1);
  let nPowered = 0;
  for (const k of items) {
    const r = rowOf(k);
    let kg = r.kg, price = r.price;
    if (r.perTank) { kg += r.perTank.kg * nTanks; price += r.perTank.price * nTanks; }
    // (the instrument pod: a big dial is the glider's 57 mm one, GEN_INSTR_POD)
    if (S && S.systems && S.systems.mount === 'pod' && r.d > GEN_INSTR_POD.d + 1e-6) kg = +(kg * GEN_INSTR_POD.kgK).toFixed(3);
    rows.push({ key: k, group: 'panel', name: r.name, kg, price, amps: r.amps || 0 });
    if (r.power === 'elec') { nPowered++; loads.push({ key: k, amps: r.amps || 0 }); }
  }
  for (const k of ['battery', 'alternator', 'starter', 'vac']) {
    const r = GEN_ELEC[k][elec[k]];
    if (r.kg > 0 || r.price > 0)
      rows.push({ key: k + ':' + elec[k], group: 'elec', name: r.name, kg: r.kg, price: r.price, amps: 0 });
  }
  // G2815: a pair whose second display (the MFD) found no room on the dash is drawn - and billed - as the one display
  const pairLost = avionics.gps === 'flatPair' && noRoom.has('gps2');
  if (pairLost) dropped.push({ key: 'gps2', why: 'no room on the dash' });
  for (const k of ['com', 'xpdr', 'nav', 'gps']) {
    let r = GEN_AVIONICS[k][avionics[k]];
    if (k === 'gps' && pairLost) r = Object.assign({}, GEN_AVIONICS.gps.flat, { name: GEN_AVIONICS.gps.flat.name + ' (the MFD: no room)' });
    if (r.kg > 0 || r.price > 0) {
      rows.push({ key: k + ':' + avionics[k], group: 'avionics', name: r.name, kg: r.kg, price: r.price, amps: r.amps || 0 });
      nPowered++; loads.push({ key: k, amps: r.amps || 0, av: true });
    }
  }
  // the ELT: billed with the radios, on its own battery (no load, no breaker, no harness share)
  if (avionics.elt === 'fitted') {
    const r = GEN_AVIONICS.elt.fitted;
    rows.push({ key: 'elt:fitted', group: 'avionics', name: r.name, kg: r.kg, price: r.price, amps: 0, at: 'tailcone' });
  }
  // WS-252: a battery placed by hand (genBattPlace; opts.rings: the resolved spec to read the rings from, when `S` is
  // not resolved) - its starter cable runs from its ring. No battery fitted: nothing is placed
  const BP = elec.battery !== 'none' ? genBattPlace(S, opts && opts.rings) : null;
  if (hasBus) {
    const H = GEN_ELEC.harness;
    rows.push({ key: 'harness', group: 'elec', name: 'master, breakers and harness',
                kg: BP ? genHarnessKg(S, elec, nPowered, BP.ring.x) : genHarnessKg(S, elec, nPowered), price: H.price, amps: 0 });
  }
  // THE BREAKERS (G2801): a load is fed through its own, the radios' through theirs on the avionics bus
  const breakers = [];
  if (hasBus) {
    // (a breaker the dash had no room for is not fitted: its load is fed straight off the bus, G2808)
    for (const l of loads) {
      if (noRoom.has('breaker:' + l.key)) continue;
      l.cb = l.key;
      breakers.push({ key: l.key, A: genBreakerSize(l.amps), feeds: [l.key], group: l.av ? 'avionics' : 'panel' });
    }
    if (elec.alternator !== 'none' && !noRoom.has('breaker:field'))
      breakers.push({ key: 'field', A: GEN_ELEC_PARTS.fieldA, feeds: ['alternator'], group: 'elec' });
    const lit = (opts && Array.isArray(opts.lights)) ? opts.lights : [];
    const lb = {};
    for (const k of Object.keys(GEN_LIGHT_AMPS)) {
      if (!lit.includes(k)) continue;
      const b = GEN_LIGHT_BREAKER[k];
      if (noRoom.has('breaker:' + b)) continue;
      if (!lb[b]) { lb[b] = { key: b, A: 0, feeds: [], group: 'lights', amps: 0 }; breakers.push(lb[b]); }
      lb[b].feeds.push(k); lb[b].amps += GEN_LIGHT_AMPS[k] * (k === 'beacon' ? 0.5 : 1);
    }
    for (const b of Object.values(lb)) { b.A = genBreakerSize(b.amps); delete b.amps; }
  }
  // THE PARTS (G2801): the electrics rows as installed things, each where the frame bills it
  const parts = [];
  {
    const PT = GEN_ELEC_PARTS;
    const put = (k, at) => {
      const v = elec[k], r = GEN_ELEC[k][v], g = PT[k] && PT[k][v];
      if (!(r && r.kg > 0)) return;
      parts.push(Object.assign({ key: k, kind: v, name: r.name, kg: r.kg, at }, g ? cleanPart(g) : {}));
    };
    const cleanPart = g => { const o = {}; for (const q of ['dims', 'len', 'dia']) if (g[q] != null) o[q] = g[q]; return o; };
    put('battery', BP ? 'ring' : 'firewallLow');
    // WS-252: where the hand put it - the ring (its index and role), the rows as normalised, the billed centre (frame m)
    if (BP) { const b = parts.find(q => q.key === 'battery');
      if (b) b.place = { ring: BP.i, n: BP.n, role: BP.role, st: BP.st, y: BP.y, x: BP.x, ringX: BP.ring.x, sec: Object.assign({}, BP.ring), at: BP.at.slice() }; }
    put('alternator', 'engine');
    { const a = parts.find(q => q.key === 'alternator'); if (a && GEN_ELEC.alternator[elec.alternator].internal) a.internal = true; }
    put('starter', 'engine');
    put('vac', 'engine');
    const hr = rows.find(r => r.key === 'harness');
    if (hr) {
      const busKg = +Math.min(hr.kg, PT.bus.kg + PT.bus.perBreaker * breakers.length).toFixed(3);
      parts.push({ key: 'bus', kind: 'bus', name: 'master contactor, bus bar and ' + breakers.length + ' breakers',
                   kg: busKg, at: 'panel', breakers: breakers.length });
      parts.push({ key: 'wire', kind: 'wire', name: 'the wire', kg: hr.kg - busKg, at: 'panel' });
    }
  }
  // THE REFUSALS THAT ARE NOT DROPS (ELEC-SYSTEMS, 9 Nov): what the fit carries and bills but can never work. Said, not
  // removed - removing them would move the mass of every saved build that carries them. The column paints them red.
  const warnings = [];
  const motor = !!(S && S.energy && S.energy.kind === 'battery');
  if (elec.starter !== 'none' && motor)
    warnings.push({ key: 'starterOnMotor', why: 'an electric motor is started by its pack: the 12 V starter is dead weight' });
  else if (elec.starter !== 'none' && elec.battery === 'none')
    warnings.push({ key: 'starterNoBatt', why: 'a starter with no battery cannot crank: the prop is swung by hand' });
  if (elec.alternator !== 'none' && !hasBus)
    warnings.push({ key: 'altNoBatt', why: 'an alternator with no battery never comes on line (its field is excited from the battery): nothing electric can be fed' });
  else if (elec.alternator !== 'none' && elec.battery === 'none')
    warnings.push({ key: 'genOnly', why: 'no battery: the generator feeds the bus only while the engine turns above its cut-in - every electric dial, radio and lamp is dead on the ground and at idle' });
  // the engine's set the three rows make together, or null for a mix
  let elecSet = null;
  if (elec.battery === 'none' && elec.alternator === 'none' && elec.starter === 'none') elecSet = 'none';
  else for (const c of Object.keys(GEN_ELEC_SETS)) {
    const C = GEN_ELEC_SETS[c];
    if (elec.battery === C.battery && elec.starter === C.starter &&
        (elec.alternator === C.alternator || (c === 'ultralight' && elec.alternator === 'int18'))) { elecSet = c; break; }
  }
  const sum = g => rows.filter(r => r.group === g)
    .reduce((a, r) => ({ kg: a.kg + r.kg, price: a.price + r.price }), { kg: 0, price: 0 });
  const panel = sum('panel'), el = sum('elec'), av = sum('avionics');
  return {
    tier, units: GEN_SYSTEMS_UNITS[sy.units] ? sy.units : 'aviation',
    side: GEN_SYSTEMS_SIDES.includes(sy.side) ? sy.side : 'pilot',
    items, elec, avionics, dropped, rows,
    bill: { panel, elec: el, avionics: av },
    kg: panel.kg + el.kg + av.kg, price: panel.price + el.price + av.price,
    loads, breakers, parts, hasBus, battAh: GEN_ELEC.battery[elec.battery].Ah,
    altA: GEN_ELEC.alternator[elec.alternator].A,
    starter: elec.starter !== 'none', vac: elec.vac,
    // ELEC-SYSTEMS: the bus's catalogue numbers (absent on a row = the bus's old constants, 1100 rpm and 150 A)
    altCutIn: GEN_ELEC.alternator[elec.alternator].cutIn || 1100,
    starterA: GEN_ELEC.starter[elec.starter].amps || 150,
    altInternal: !!GEN_ELEC.alternator[elec.alternator].internal,
    altSelf: !!GEN_ELEC.alternator[elec.alternator].selfExcited,
    warnings, elecSet,
    // A3: what the `fuel` slot measures on this build - 'fuel' (litres, a
    // sender per tank, on the bus) or 'battery' (the pack's state of charge,
    // fed by the pack). The dash paints it and the cockpit reads it by this.
    energyKind: battery ? 'battery' : 'fuel',
  };
}

// Undercarriage springing. The multipliers are relative to the Cub's bungee
// cord, read off the fleet's own gear constants normalised by mass:
// cub 74 k/kg (bungee) · c172 160 · chinook 152 · jodel 206 (spring steel).
// Damping is given PER ARCHETYPE rather than derived from k — an oleo really
// does damp far harder than a rubber cord — and genSubsteps() then picks a
// timestep that can integrate whatever this produces.
const GEN_SUSPENSION = {
  bungee: { name: 'Bungee cord',  k: 1.00, c: 1.00, price: 250 },
  spring: { name: 'Spring steel', k: 2.20, c: 1.20, price: 2200 },   // PRICE-CAL: 900 -> 2 200 (Grove-class legs, $2.0-2.5k)
  oleo:   { name: 'Oleo strut',   k: 3.50, c: 2.60, price: 2600 },
  // WILGA-GEAR (futureDesigns/WILGA-GEAR-STUDY-2026-11.md): THE TRAILING-LINK LEG WITH ITS OLEO-PNEUMATIC STRUT (the
  // PZL-104 Wilga's kind). Its spring and its damper are NOT these multipliers: the strut is its own law (62c GEAR_LEVER,
  // 30_solver's oleo pass) and the leg's members are its bracing - k / c here are the bracing's, the oleo row's (a fixed
  // steel leg and a forged arm are as stiff as an oleo's barrel). Price: two struts at the oleo row's set price plus the
  // forged arms, pivots and bearings - DERIVED (the study's §6), a Wilga main leg's own price is not published
  lever:  { name: 'Trailing-link oleo (Wilga type)', k: 3.50, c: 2.60, price: 5400 },
};

// FAIRING LAYUP (G133). Mass and price factors on the fairing set — the
// glassfibre column is the datum (a GA wheel pant is ~2 kg at R 0.20, which
// the 55·R² anchor in genLattice reproduces); carbon buys weight with money,
// alloy the reverse. One material for the whole set: spats are laid up as
// one job, the way a real shop does them.
const GEN_FAIR_MATS = {
  glass:  { name: 'Glassfibre', m: 1.00, price: 1.00 },
  carbon: { name: 'Carbon',     m: 0.62, price: 2.40 },
  alloy:  { name: 'Alloy',      m: 1.30, price: 0.85 },
};

// THE PROPELLER, which is not part of the engine. The registry welds one to each
// powerplant (`POWERPLANTS[k].prop`) because the fleet's fiches are real
// aeroplanes with the props they were built with; a GARAGE aeroplane chooses.
//
// Per BLADE at D = 1.88 m, scaling as (D/1.88)^2.5 — props are not
// geometrically similar, so this is a fitted exponent, not a derivation.
// Anchors: a 1.88 m two-blade wooden prop is about 4.8 kg, and a 1.73 m
// three-blade carbon one about 3.9 kg (E-Props Durandal, ~4 kg real).
// G2080: THE PROP'S POLAR MOMENT, I = GEN_PROP_IK . mass . R^2 (the gyroscopic couple's I_p). A blade is thick and
// heavy at the hub and thin at the tip, so it sits well under a uniform rod's 1/3. Anchors: the 75-in two-blade metal
// prop (McCauley 1C160 class, 16.1 kg installed per its data sheet) is 1.67 slug.ft2 = 2.26 kg.m2 in JSBSim's
// engine/prop_75in2f.xml -> 0.156; the E-Props carbon blades measured by their maker (Durandal 4-blade 1.92 m 3.2 kg
// 4 100 kg.cm2 -> 0.139; Excalibur 4-blade 1.72 m 2.9 kg 2 800 kg.cm2 -> 0.131). The hub, the spinner and the crank
// are not counted (a few per cent of a light prop's figure).
const GEN_PROP_IK = 0.15;
const GEN_PROP_MATS = {
  // PRICE (PRICE-CAL 2026-11, credits = USD 2025-26 at parity, futureDesigns/PRICE-STUDY-2026-11.md): a pair of
  // blades at 1.88 m. Wood 900 -> 3 900 (a Sensenich wood Cub prop, $3.5-4.4k), alloy 2 200 -> 9 000 (a fixed metal
  // C172 prop, $8.2-10.8k; a PT6A 3-blade 2.69 m comes to ~27 600), carbon 5 200 -> 2 600 (the ground-adjustable
  // composites a builder buys: Warp Drive, E-Props, IVO, $1.3-4.4k for a 3-blade). A constant-speed hub and its
  // governor are GEN_PRICES.csHub on top. GATE PRICE holds each against its benchmark.
  wood:   { name: 'Wood',      kg: 2.40, price: 3900 },
  alu:    { name: 'Aluminium', kg: 4.20, price: 9000 },
  carbon: { name: 'Carbon',    kg: 1.60, price: 2600 },
  // G125: the scanned woods, priced as the boutique blanks they are. Mass
  // scales the wood anchor by Wood Handbook density (birch ~680: hard maple
  // ~705 -> 2.50, black walnut ~640 -> 2.25) — a walnut prop really is the
  // lighter one, and the vintage look is what the premium buys.
  maple:  { name: 'Maple',     kg: 2.50, price: 5600 },    // PRICE-CAL: the wood anchor's x4.3, the premium kept
  walnut: { name: 'Walnut',    kg: 2.25, price: 6500 },
};

// PITCH is a real trade and ONE number carries it: the figure of merit in
// momentum theory (ideal = 1). A fine prop bites hard standing still and runs
// out of pitch early; a coarse one gives away static thrust and keeps pulling.
// `fm` runs low to high the other way round from what the names suggest for
// exactly that reason.
//
// MEASURED, which is how the second half of this stopped being a fudge. The six
// registry props imply fm from 0.36 (the Sensenich cruise prop on the A-65) to
// 0.67 (the Rotax's slow-fly wooden one) — real spread, real props.
// The zero-thrust speed is the part momentum theory does NOT give you, and the
// registry's own kV2 values are per-AEROPLANE fits carrying its drag as well as
// its prop, so they cannot all be reproduced. What CAN be: `P / Tstatic` is the
// only velocity scale available without a shaft rpm, and ONE constant on it
// (GEN_RULES.propV0K) reproduces the A-65 entry to under a per cent — AND the
// pitch trade then falls out for free, because a fine prop's higher Tstatic
// lowers P/Tstatic and therefore its own zero-thrust speed. A first cut tabled
// `v0k` per pitch as well and got the trade BACKWARDS: it put a fine prop's
// thrust running out at 86 km/h on an aeroplane that cruises at 103.
//
// `pd` IS THE GEOMETRY AND `fm` IS THE PHYSICS, and they are two fields on
// purpose. The blade twist is built from a real pitch law — atan(P / 2 pi r) —
// which needs pitch as a fraction of the DIAMETER, the number written on the
// side of a real prop (a 74x45 is a P/D of 0.61). `fm` cannot stand in for it:
// it is a momentum-theory efficiency, it runs the other way round, and its
// spread is nothing like a pitch ratio's. Using one for the other would give a
// fine prop a coarser twist than a cruise prop, which is backwards and visible.
//
// G158 — THE fm COLUMN IS A STATIC FIGURE OF MERIT AND MUST READ AS ONE. The
// old 0.58 / 0.46 / 0.36 was back-fitted out of the registry's Tstatic values,
// which were themselves fitted through the 42 %-efficiency propV0K above (see
// it for the whole story), so the column had drifted below the physical band:
// a real fixed-pitch propeller sits at roughly 0.40-0.55 statically, and 0.36
// is a propeller that does not exist. The three rows are now inside that band
// and keep their order and their meaning.
//
// STANDARD IS THE ANCHOR at 0.477, because that is what makes the synthesis
// reproduce the A-65 + Sensenich 74 row exactly (1202 N on a 1.88 m disc
// absorbing 48.5 kW) — registry and generator still agree by construction,
// which is the whole reason this table is fitted rather than invented.
//
// THE TRADE IS UNCHANGED IN KIND and is now measurable: at the A-65, fine
// pitch out-pulls coarse below ~42 m/s and coarse wins above ~48 m/s
// (1335 N vs 1058 N standing; 670 N vs 727 N at 50 m/s). It rides entirely in
// V0, which falls as Tstatic rises — so a fine prop's thrust still runs out
// earlier without being told to.
// THE SYNTHESIS, AS A FUNCTION. It was inline in resolveSpec until G159, and
// it has to be callable twice now: once there, and again from buildGen when the
// pitch was left on 'auto' and the wing has since been measured. One
// implementation, so the automatic answer and the manual one cannot drift.
// `pr` carries D, blades, material and powerW; everything else is derived.
function genPropSynth(pr, pitchKey) {
  const PI = GEN_PROP_PITCH[pitchKey] || GEN_PROP_PITCH.standard;
  const MT = GEN_PROP_MATS[pr.material] || GEN_PROP_MATS.wood;
  const P = pr.powerW || 48500;
  pr.area = Math.PI * (pr.D / 2) * (pr.D / 2);
  // More blades is more disc solidity: better static thrust for the same
  // diameter, at a little peak efficiency. 5.5% a blade past two.
  pr.fm = PI.fm * (1 + 0.055 * (pr.blades - 2));
  // MOMENTUM THEORY. The ideal static thrust of a disc absorbing P is
  // (2 rho A)^(1/3) P^(2/3); a real propeller reaches a fraction of it.
  pr.Tstatic = pr.fm * Math.cbrt(2 * RHO * pr.area) * CORE_MATH.pow(P, 2 / 3);
  // and the quadratic decay, through the speed at which thrust runs out. One
  // constant on the only velocity scale there is; the pitch trade rides in
  // Tstatic, so a fine prop's thrust runs out earlier without being told to.
  pr.V0 = GEN_RULES.propV0K * P / Math.max(1, pr.Tstatic);
  pr.kV2 = pr.Tstatic / (pr.V0 * pr.V0);
  // the speed this propeller is at its best at: T*V peaks at V0/sqrt(3).
  pr.VPeak = pr.V0 / Math.sqrt(3);
  pr.pitchUsed = GEN_PROP_PITCH[pitchKey] ? pitchKey : 'standard';
  // blade mass, at the very front of the aeroplane
  pr.mass = pr.blades * MT.kg * CORE_MATH.pow(pr.D / 1.88, 2.5);
  pr.price = Math.round(MT.price * pr.blades / 2 * Math.pow(pr.D / 1.88, 2));
  pr.name = `${pr.blades}-blade ${MT.name.toLowerCase()} ${pr.D.toFixed(2)} m`;
  return pr;
}

// THE PROPELLER IS CUT FOR THE AEROPLANE (PHYSICS-AUDIT step 3, 2026-11-21; reports/PHYSICS-AUDIT-2026-11-21.md;
// GATE PROPFIT). genPropSynth above gives every propeller the same curve: `Tstatic x V0 = propV0K x P`, so the peak is
// 75 % for all of them, at V0 / sqrt(3) - and V0 is set by the disc loading alone (255-478 km/h on aeroplanes that top
// out at 87-370). A wooden cruise propeller on a 140 km/h aeroplane really is where that puts it (the J-3: 0.73 at
// its top speed, the rule's own anchor); a metal one is not (the 172R: 0.75 flown where its book needs 0.80), and a
// slow aeroplane on a big disc flies far down the left of a curve cut for three times its speed (the Ruckus: 0.43 in
// the climb). A real fixed-pitch propeller is cut for ITS aeroplane, and what it then makes is bounded by the air
// through its disc. So, once the drag is known (64_gen_build, after the stall is measured):
//   THE DESIGN TOP SPEED   Vtop: where nE discs' thrust meets the build-up's drag (the body row wheels up, the
//                          surfaces' Cd0 x area, the struts; the induced term on the wing's own eAR) - a closed solve
//                          on the build-up, no probe
//   THE DESIGN POINT       the propeller is cut for Vd = design[class] x Vtop (a climb propeller for less, a cruise one
//                          for more) and there it makes the ACTUATOR DISC's thrust at its blade efficiency:
//                          T (V + w) = etaBlade P,  T = 2 rho A (V + w) w   (genPropDiscT). etaBlade is the blade's
//                          own losses - profile drag, swirl, the tips - by its material: a thick wooden blade 0.79 (the
//                          J-3's anchor above, reproduced), a thin metal or composite one 0.84 (the 172R's 0.80 at
//                          123 kt; the 6 % PROP-CLASSES measured between wood and metal, here on the top end only)
//   THE LAW IS UNCHANGED   T = Tstatic - kV2 V^2, through the static thrust of the pitch class (the fm column: validated
//                          on the Cub's and the 172's rolls and climbs, kept) and the design point: kV2 = (Tstatic -
//                          Td) / Vd^2. A slow aeroplane on a big disc would need MORE than its class's static thrust to
//                          reach its design point (the disc's thrust barely falls from standing to 25 m/s): no
//                          propeller pulls more than its disc allows, so kV2 is at least what keeps the law under the
//                          disc's thrust past the design point, and the static thrust is what that gives when it is
//                          more than the class's (the Ruckus: fm 0.48 -> ~0.6, a paramotor propeller's)
//   THE REDLINE            a fixed pitch unloads as the aeroplane accelerates and the engine runs up to its rated speed:
//                          past that the pilot comes off the power. The speed where the full-throttle rpm reaches the
//                          redline is Vred = redline[class] x Vtop - a standard propeller is pitched to turn rated rpm
//                          flat out in level flight (the J-3: 2300 at its 87 mph; the 172R: 2500), a climb propeller
//                          gets there sooner and its top speed is rpm-limited, a cruise one never does. It rides the
//                          shaft law the tachometer already reads (00_registry genShaftRpm: n^2 = t nS^2 + (nR V /
//                          V1)^2, V1 = Vred / sqrt(1 - staticK^2)), so the needle and the thrust agree; the solver
//                          holds the throttle to what keeps n at the redline (30_solver thrLimit)
// A CONSTANT-SPEED PROPELLER (the engine's `cs`; PHYSICS-AUDIT step 6, 2026-11-22; genPropGovern below) has no pitch to
// be cut for: its governor turns the blades to absorb the power at every speed, so it flies the actuator disc ITSELF -
// T = min(its static cap, genPropDiscT(P, A, V, etaBlade)) - from the take-off roll to the top speed, and has no
// redline to meet (the governor holds the rpm). The quadratic cannot follow that curve: laid through its static and
// top-speed thrust it over-reads the climb by 7-23 %. The solver flies the disc (30_solver csThrust, params.prop.cs);
// Tstatic and kV2 are still written, as the quadratic through the disc's thrust at 0.4 x and 1 x the design top speed,
// for the readers that estimate with them (the pilot's, the hull's and the drive's). An unpowered build has no propeller.
const GEN_PROP_FIT = {
  etaBlade: { wood: 0.79, maple: 0.79, walnut: 0.79, alu: 0.84, carbon: 0.84 },
  design:   { climb: 0.85, standard: 1.0, cruise: 1.10, seaplane: 0.75 },
  redline:  { climb: 0.80, standard: 1.0, cruise: 1.15, seaplane: 0.70 },
  // a biplane's span efficiency on its total area, for the design top speed's induced term (the audit's measured
  // 1.06-1.13 on the three wire-braced recreations)
  eBiplane: 1.1,
  // how far the quadratic may stand over the disc's thrust between the design speed and 1.5 x it
  over: 1.03,
  // a governed propeller standing: the figure of merit of full-power constant-speed propellers tied down (FM 0.49-0.59,
  // Hartzell and MT statics on the O-360, Flight Resource's tests for STC SA02245CH: fm = FM^(2/3) 0.62-0.70), x the
  // blade-count factor genPropSynth uses
  fmGoverned: 0.65,
};
// the actuator disc: the thrust a propeller of disc A absorbing P makes at V, at blade efficiency etaB (standing: the
// momentum figure (2 rho A)^(1/3) (etaB P)^(2/3)). A fixed 12-pass relaxation: smooth in every argument
function genPropDiscT(P, A, V, etaB, rho) {
  if (!(V > 0.5)) return Math.cbrt(2 * rho * A) * CORE_MATH.pow(etaB * P, 2 / 3);
  let T = etaB * P / V;
  for (let i = 0; i < 12; i++) {
    const q = 0.5 * rho * V * V;
    T = 0.5 * T + 0.5 * etaB * (2 / (1 + Math.sqrt(1 + T / (q * A)))) * P / V;
  }
  return T;
}
// the design top speed (m/s): the highest V where nE discs meet f q + W^2 / (q S eAR); null when they never do
function genPropVtop(o) {
  const g = V => { const q = 0.5 * RHO * V * V; return o.nE * genPropDiscT(o.P, o.A, V, o.etaB, RHO) - (q * o.f + o.W * o.W / (q * o.S * o.eAR)); };
  let hi = 400; if (!(g(hi) < 0)) return null;
  let lo = hi; while (lo > 5 && !(g(lo) > 0)) lo *= 0.9;
  if (!(lo > 5)) return null;
  for (let i = 0; i < 40; i++) { const m = 0.5 * (lo + hi); if (g(m) > 0) lo = m; else hi = m; }
  return 0.5 * (lo + hi);
}
// `pr` the propeller genPropSynth has just synthesised at its pitch class (D, area, material, powerW, Tstatic,
// pitchUsed); `o` the aeroplane: { nE, f (m2, wheels up), W (N), S (m2), eAR }. Writes Tstatic, kV2, V0, VPeak and the
// fit's own Vtop / Vd / etaD / V1 on `pr`; returns it, or null when there is nothing to fit (and `pr` is as it was).
function genPropFit(pr, o) {
  const F = GEN_PROP_FIT;
  if (!pr || pr.none || !(pr.Tstatic > 0) || !(pr.powerW > 0) || !o || !(o.f > 0) || !(o.W > 0) || !(o.S > 0) || !(o.eAR > 0)) return null;
  const A = pr.area > 0 ? pr.area : Math.PI * pr.D * pr.D / 4, etaB = F.etaBlade[pr.material] || F.etaBlade.wood;
  const cls = F.design[pr.pitchUsed] ? pr.pitchUsed : 'standard';
  const Vt = genPropVtop({ P: pr.powerW, nE: o.nE > 0 ? o.nE : 1, A, etaB, f: o.f, W: o.W, S: o.S, eAR: o.eAR });
  if (!(Vt > 0)) return null;
  const Vd = F.design[cls] * Vt;
  const Td = genPropDiscT(pr.powerW, A, Vd, etaB, RHO);
  // the least kV2 that keeps the law within `over` of the disc's thrust past the design point (read at 1.1 .. 1.5 Vd:
  // a quadratic is not the disc's curve, and a propeller whose class already stands within 3 % of it keeps its class's
  // static thrust - the Tiger Moth's, the Carbon Cub's)
  let kNeed = 0;
  for (let j = 1; j <= 5; j++) {
    const V = Vd * (1 + 0.1 * j);
    kNeed = Math.max(kNeed, (Td - F.over * genPropDiscT(pr.powerW, A, V, etaB, RHO)) / (V * V - Vd * Vd));
  }
  const T0 = Math.max(pr.Tstatic, Td + kNeed * Vd * Vd);
  pr.Tstatic = T0;
  pr.kV2 = (T0 - Td) / (Vd * Vd);
  pr.V0 = Math.sqrt(T0 / pr.kV2);
  pr.VPeak = pr.V0 / Math.sqrt(3);
  pr.Vtop = Vt; pr.Vd = Vd; pr.etaD = Td * Vd / pr.powerW;
  pr.V1 = F.redline[cls] * Vt / Math.sqrt(1 - GEN_SHAFT.staticK * GEN_SHAFT.staticK);
  return pr;
}

// THE PROPELLER AT IDLE IS A BRAKE (PHYSICS-AUDIT step 4, 2026-11-21; reports/PHYSICS-AUDIT-2026-11-21.md; GATE
// IDLEPROP). The thrust was `throttle x max(0, Tstatic - kV2 V^2)`: with the throttle closed the propeller was not
// there, and the aeroplane glided on its clean polar - the 172 at 11.2:1 where its handbook, propeller windmilling,
// gives 9.0 at 65 KIAS. A propeller that is not driven is driven BY the air: its disc takes momentum out of the stream.
// As a drag area, a share `k` of the disc's own:  D = k x q x A  (per propeller), and the thrust runs linearly from
// that drag with the throttle closed to the law's thrust with it open:
//     T(thr) = thr x Tcap(V) - (1 - thr) x k q A
//   dead      a fixed pitch WINDMILLING on a dead engine, 0.10: the 172R's polar (drag area 0.54 m2, e 0.70, measured
//             and matched to its top speed) glides 9.2:1 at 128 km/h with 0.10 of its 2.85 m2 disc - the POH's 9.0 at
//             120. Hoerner (Fluid-Dynamic Drag, ch. 13) puts a windmilling propeller at 0.1-0.2 of its disc
//   run       the same propeller on an engine IDLING, 0.05: the idling engine carries half of what the air would have
//             to (an idle-power glide is flatter than an engine-out one: every instructor's warning about practice
//             forced landings)
//   stopped   a seized engine's stopped blades, 0.04 (Raymer: 0.8 x the solidity x the disc, a two-blade's 0.05)
//   electric  a motor's propeller, driven or not, 0.03: nothing to turn over but the rotor (the Velis's 15:1 is flown
//             with the motor off)
//   governedDead  a governed propeller on a dead engine goes coarse or feathers, 0.02
// The throttle that gives no thrust at all is k q A / (Tcap + k q A): a few per cent on the approach. Read by the
// solver (30_solver, each engine by its own state), by the trim (64_gen_build: the cruise and approach throttles are
// solved on the same line) and by real_check's glide rows. No propeller (an unpowered build): nothing.
const GEN_PROP_IDLE = { run: 0.05, dead: 0.10, stopped: 0.04, electric: 0.03, governedDead: 0.02 };
// `state` 'run' (the engine turning, by its throttle) | 'dead' (windmilling) | 'stopped' (seized)
// IS THIS PROPELLER GOVERNED (the user, 21 Dec): its own `gov` (64_gen_build: the propeller row's choice, true / false),
// else the engine's `cs` - every def without `gov` reads as before, to the bit
function genPropGov(eng, pr) { return pr && (pr.gov === true || pr.gov === false) ? pr.gov : !!(eng && eng.cs); }
function genPropIdleK(eng, pr, state) {
  if (!pr || !(pr.D > 0) || !(pr.Tstatic > 0)) return 0;
  const K = GEN_PROP_IDLE, e = eng || {};
  if (e.aspiration === 'electric') return K.electric;
  if (state === 'stopped') return K.stopped;
  if (state === 'dead') return genPropGov(e, pr) ? K.governedDead : K.dead;
  return K.run;
}

// A GOVERNED PROPELLER'S NUMBERS (step 6): `pr` as genPropSynth left it, `o` as genPropFit's. Writes pr.cs { T0, etaB }
// (the solver's law), the estimating quadratic (Tstatic, kV2, V0, VPeak) and Vtop; returns pr, or null (nothing to do)
function genPropGovern(pr, o) {
  const F = GEN_PROP_FIT;
  if (!pr || pr.none || !(pr.Tstatic > 0) || !(pr.powerW > 0) || !o || !(o.f > 0) || !(o.W > 0) || !(o.S > 0) || !(o.eAR > 0)) return null;
  const A = pr.area > 0 ? pr.area : Math.PI * pr.D * pr.D / 4, etaB = F.etaBlade[pr.material] || F.etaBlade.wood;
  const T0 = F.fmGoverned * (1 + 0.055 * ((pr.blades || 2) - 2)) * Math.cbrt(2 * RHO * A) * CORE_MATH.pow(pr.powerW, 2 / 3);
  pr.cs = { T0, etaB };
  const Vt = genPropVtop({ P: pr.powerW, nE: o.nE > 0 ? o.nE : 1, A, etaB, f: o.f, W: o.W, S: o.S, eAR: o.eAR });
  if (Vt > 0) {
    const Ta = Math.min(T0, genPropDiscT(pr.powerW, A, 0.4 * Vt, etaB, RHO)), Tb = genPropDiscT(pr.powerW, A, Vt, etaB, RHO);
    pr.kV2 = Math.max(1e-9, (Ta - Tb) / (Vt * Vt * (1 - 0.16)));
    pr.Tstatic = Tb + pr.kV2 * Vt * Vt;
    pr.V0 = Math.sqrt(pr.Tstatic / pr.kV2); pr.VPeak = pr.V0 / Math.sqrt(3);
    pr.Vtop = Vt; pr.Vd = Vt; pr.etaD = Tb * Vt / pr.powerW;
  }
  return pr;
}

// WHICH PITCH THIS AEROPLANE WANTS, given the stall speed its wing actually
// measured.
//
// THE OBVIOUS CRITERION IS A TRAP, and it was measured before it was rejected:
// "pick the pitch that makes the most thrust at cruise" chooses the FINEST one
// for every aeroplane in this game. That is not a bug in the search, it is an
// honest reading of a model with NO PROPELLER RPM in it. On the A-65 a fine
// prop out-pulls a coarse one at every speed below 46 m/s, and almost nothing
// here cruises faster than that. What makes a coarse prop right for a fast
// aeroplane in the real world is the limit we do not model: a fine prop lets
// the engine overspeed, so the pilot throttles back and never sees rated power.
//
// SO THE RULE STANDS IN FOR THAT LIMIT, with the one quantity the model does
// carry: V0, the speed at which this propeller's thrust runs out. A propeller
// whose thrust has collapsed by the time the aeroplane reaches its cruise is
// over-fine, and that is exactly the symptom the missing rpm limit produces.
// Take the FINEST pitch that still has real thrust in hand at cruise --
//
//     T(V)/Tstatic = 1 - (V/V0)^2  >=  GEN_PROP_AUTO_MARGIN
//
// -- and if none qualifies, the coarsest, which is the honest answer for an
// aeroplane too fast for any of them.
//
// THE CRUISE ESTIMATE IS DELIBERATELY CRUDE and is allowed to be: this picks
// between three coarse buckets, not a speed. 1.75 x Vs is the fleet's own
// VCruise/Vs, which 62_gen_aero records as scattering 1.69-2.68 -- far too
// loose to COMMAND a cruise with (which is why that file solves the real one
// off the power curve) and far tighter than the spread between pitch classes.
// The real cruise cannot be used here: solving it needs the propeller this
// function is choosing.
const GEN_PROP_AUTO_VR = 1.75;
const GEN_PROP_AUTO_MARGIN = 0.60;
// finest first, so the first that qualifies is the finest that qualifies
const GEN_PROP_AUTO_ORDER = ['climb', 'standard', 'cruise'];
function genPropAuto(pr, Vs) {
  const V = GEN_PROP_AUTO_VR * Vs;
  let pick = GEN_PROP_AUTO_ORDER[GEN_PROP_AUTO_ORDER.length - 1];
  for (const k of GEN_PROP_AUTO_ORDER) {
    const t = genPropSynth({ D: pr.D, blades: pr.blades, material: pr.material,
                             powerW: pr.powerW }, k);
    if (1 - (V / t.V0) * (V / t.V0) >= GEN_PROP_AUTO_MARGIN) { pick = k; break; }
  }
  genPropSynth(pr, pick);
  pr.pitchAuto = pick;
  pr.pitchAutoV = V;
  return pick;
}

// `fm` IS FM^(2/3), NOT THE FIGURE OF MERIT (HYDRO-TRIM G3443's reading): momentum theory's
// T = (FM P sqrt(2 rho A))^(2/3) = FM^(2/3) (2 rho A)^(1/3) P^(2/3), and genPropSynth multiplies by fm. So 'standard'
// 0.477 is FM 0.33 (the A-65 + Sensenich anchor) and 'climb' 0.530 FM 0.386.
// G3445 (FLOAT-KIT, the user 22 Oct: "4 yes" - fitting floats fits the certified seaplane propeller, OTHER PLANES ARE
// LEFT ALONE): G3443 raised 'climb' for every aeroplane (0.530 -> 0.630) and is REVERTED - the land classes are
// byte-identical to master. The float prop is its OWN class instead: 'seaplane', FM 0.50 (fm 0.630), the static figure
// of merit measured on full-power fixed props standing - Flight Resource's static tests for STC SA02245CH (C170B,
// O-360-A1A 180 hp, 1000 ft, 75 F): Hartzell 2-blade 76 in 672 lbf (FM 0.49), MT 2-blade 80 in 785 lbf (FM 0.59) - a
// float prop is the fine prop that DOES reach rated rpm standing. pd 0.524: the 172's McCauley 1A200/WFA8243 is 82 x 43
// in. NOT in GEN_PROP_AUTO_ORDER: 'auto' never picks it; only the float kit (GEN_SEAPLANE_PROPS, below) fits it.
const GEN_PROP_PITCH = {
  climb:    { name: 'Fine (climb)',    fm: 0.530, pd: 0.55 },
  standard: { name: 'Standard',        fm: 0.477, pd: 0.70 },
  cruise:   { name: 'Coarse (cruise)', fm: 0.420, pd: 0.85 },
  seaplane: { name: 'Seaplane (float prop)', fm: 0.630, pd: 0.524 },
  // GLIDERS (WS-524, 23 Dec): THE MAKER'S CURVE - standard's synthesis as the placeholder, then 64_gen_build flies the
  // engine row's quoted point (prop.maker; GEN_RULES.propMaker); on a row with none it stays standard's
  maker:    { name: "The maker's curve", fm: 0.477, pd: 0.70 },
};
// G3445 THE CERTIFIED SEAPLANE PROPELLER, per float model: what the float's STC fits with it (Wipaire's Wipline 2350
// page, the 172R / 172S row: McCauley 1A200/WFA8243, fixed pitch; McCauley's naming = 82 in diameter x 43 in pitch).
// A float model with no row here has no propeller we could SOURCE (an STC, a TCDS or the maker's own page: never invented):
// the aeroplane keeps its own and the kit sets the pitch alone (WS-270, the user 15 Dec: "we already have the mechanics
// that sets the right propeller when fitting floats ... Let's use this, and if broken, fix it").
//   2100      Wipaire's Cessna 172/175 page, its 2100 table: the 172I-N at 2,300 lb and the 172P at 2,400 lb carry the
//             McCauley 1A200/DFA8243 (https://www.wipaire.com/aircraft_page/cessna-172-175-skyhawk/, read 15 Dec 2026)
//   EDO 1320  FAA TCDS A-691 rev 34 (the J3C-65), propeller item 2: McCauley 1A90CF / 1B90CM, with its own seaplane
//             static limits (2050-2250 rpm), 72.5 to 74 in
//   none found on Wipaire's pages for the 1450 (Carbon Cub), 3000, 3450, 6000 and up: the 82 / 84 in Hartzell
//             Trailblazers there belong to an engine conversion, not to the floats
// Read by the editor's float layer (tools/_cage_float.js) when floats are fitted; `D` m, `blades`, `material` the
// cowl page's blade rows, `pitch` a GEN_PROP_PITCH class.
const GEN_SEAPLANE_PROPS = {
  'Wipline 2350': { name: 'McCauley 1A200/WFA8243 (82 x 43 in)', D: 2.083, blades: 2, material: 'alu', pitch: 'seaplane',
                    for: 'Cessna 172 / 172R / 172S on Wipline 2350 (Wipaire STC)' },
  'Wipline 2100': { name: 'McCauley 1A200/DFA8243 (82 x 43 in)', D: 2.083, blades: 2, material: 'alu', pitch: 'seaplane',
                    for: 'Cessna 172I-N / 172P on Wipline 2100 (Wipaire\'s 172 page)' },
  'EDO 1320': { name: 'McCauley 1A90CF / 1B90CM (74 in)', D: 1.880, blades: 2, material: 'alu', pitch: 'seaplane',
                for: 'Piper J3C-65S on Edo 60-1320 (FAA TCDS A-691, propeller item 2)' },
};

// COWL INTAKES. Texture only, deliberately (and still: ENGINE-COOLING measures the cowl's DRAWN openings - its
// apertures, its scoop, its exits - not these louvres; 62_gen_aero genCoolOpen): a grill drawn on the cover reads at
// every distance the aeroplane is ever seen from, and a modelled duct would cost
// a hole in the one panel whose whole job since G1.7 has been to have no holes
// in it ("a big opening… either the prop attachment or an air intake").
// `u` and `w` are the centre and half-width in the cowl's own angle coordinate
// (0 = top, 0.25 = +z side, 0.5 = belly); `n` is how many louvres.
const GEN_INTAKES = {
  none:  { name: 'None',            slots: [] },
  chin:  { name: 'Chin scoop',      slots: [{ u: 0.50, w: 0.085, n: 5 }] },
  twin:  { name: 'Twin cheek',      slots: [{ u: 0.34, w: 0.055, n: 4 },
                                            { u: 0.66, w: 0.055, n: 4 }] },
  ring:  { name: 'Ring (radial)',   slots: [{ u: 0.25, w: 0.075, n: 6 },
                                            { u: 0.75, w: 0.075, n: 6 },
                                            { u: 0.50, w: 0.075, n: 6 }] },
};

// AGE COSTS PERFORMANCE (PRICE-CAL step 2, futureDesigns/PRICE-STUDY-2026-11.md §D; the user 4 Nov: "we'd need to
// degrade performance too for it to make sense"). spec.aging = { years, engineHours } - written on a USED aeroplane by
// the market (76_procure procureUsedSpec), absent on everything built: absent = 1 and 1, a build bit for bit as before.
//   power  the engine's rated power x (1 - min(powerMax, engineHours x powerPerHour)): a tired engine loses
//          compression - 1 % per 400 h since its overhaul, to 6 % (the overhaul's TBO ~2 000 h: ~5 % at TBO)
//   drag   every zero-lift drag (the body's axial CdA and each flying surface's Cd0) x (1 + min(dragMax, years x
//          dragPerYear)): the paint layers, the patched fabric, the rigging - 0.1 % a year, to 5 % at 50 years
const GEN_AGING = { powerPerHour: 1 / 40000, powerMax: 0.06, dragPerYear: 0.001, dragMax: 0.05 };
function genAgingOf(S) {
  const A = S && S.aging;
  if (!A || typeof A !== 'object') return { powerK: 1, dragK: 1 };
  const h = Math.max(0, +A.engineHours || 0), y = Math.max(0, +A.years || 0);
  return { powerK: 1 - Math.min(GEN_AGING.powerMax, h * GEN_AGING.powerPerHour),
           dragK: 1 + Math.min(GEN_AGING.dragMax, y * GEN_AGING.dragPerYear) };
}

// Bought, not built: things with a price that does not follow from their mass.
// Credits. Nothing is unaffordable yet — the ledger records, it does not gate.
// PRICE-CAL 2026-11 (futureDesigns/PRICE-STUDY-2026-11.md): CREDITS ARE USD 2025-26 AT PARITY, the convention the panel
// arc (G251) and the floats (FLOATS-CLASSIC) already priced in, and the ledger is a PARTS BILL - what a builder buys,
// the labour free (the maker way). So a labour-heavy line is priced as its MATERIALS: the paint a builder sprays, the
// interior a builder fits, the fabric a builder covers with - not a shop's job. GATE PRICE holds every row here against
// a sourced benchmark. `seat` is retired (GEN_SEATS prices the seat; this line billed every seat a second time);
// `paintJob` is retired for `paintM2` (a flat 1 800 painted a Cub and a DC-3 alike).
const GEN_PRICES = {
  wheel: 790,          // each: wheel, tyre, brake (a Matco 5.00-5 pair $1 096 + a tyre $254-294 = $680-900); was 320
  thirdWheel: 1200,    // tailwheel or nosewheel assembly (ABI / Scott 3200, $1.0-1.4k); was 260
  wheelCycle: 160,     // MONOWHEEL: a bicycle wheel (whProfile 3) - a 16-20" wheel, tyre and tube ($80-250, catalogue)
  // `instruments` retired (the panel arc, session 2): GEN_INSTR prices the fit
  paintM2: 40,         // the colour coats a builder sprays, per m2 painted (DIY materials for a C172, ~60 m2, $1.5-4k est.)
  coverM2: 75,         // a fabric covering system's materials per m2 of CLOTH, over the row's kilos (a Cub's $3-6k)
  lights: 1500,        // a nav / strobe set + a landing light, on any aeroplane with a bus (AeroLEDs pair $1.2-1.9k)
  csHub: 1600,         // a constant-speed hub's premium and its governor, per prop (Hartzell CS 2-blade $10.5-11.8k)
  // G133 fairings — glassfibre datum, per piece; GEN_FAIR_MATS scales
  spat: 380,           // one wheel pant (a main or the third wheel)
  trouser: 560,        // one wheel in full trousers (shell + leg shroud)
  legFair: 240,        // one leg's streamline shroud on its own
  // RETRACT-1: the retraction system - three actuators, the power pack (or the crank), the up- and down-locks, the
  // squat switch, the lamps and the horn. A real one is ~10-15 % of a light single's price (RETRACT-STUDY §1.9-1.10)
  retract: 4200,
};

// FINISH. `paintJob` above used to be spent unconditionally, which made 1800
// credits the one line on the bill nobody could argue with — and a homebuilt
// leaves the shop in primer more often than it leaves it painted. So it is a
// choice. `sweep` scales the trim stripe the paint sheet bakes (garage.js), so
// bare loses the scheme as well as the price; the base colour stays the
// player's, because a primer is still a colour and they already have a swatch
// for it. NOTE `paint.gloss` is NOT touched here: it is a spec field nothing
// currently reads, and wiring a dead field would be a second change wearing
// this one's clothes.
// THE BRAKES (the user, 9 Nov: "we have to account for the power of brakes as well ... if you want better brakes, then
// it's gonna add weight to your plane"). The solver's wheel brake was the surface's friction only (GROUND_SURF's brake mu
// x the brake command x the wheel's load): every aeroplane's brakes could lock its wheels. A real light aeroplane's
// often cannot - the J-3's and the D.112's heel drums are why their books' landing rolls are long. `perWheelN` is the
// most a main's brake holds (N, at the tyre): the braking friction becomes min(the surface's, perWheelN / the wheel's
// load). `kg` the pair with their lines and master cylinders, billed on the mains; `price` the pair, new.
// ABSENT IS AS IT WAS: a gear without `brakes` brakes to the surface's friction (no cap, no mass), so every saved build
// flies bit for bit and keeps its certificate. Values (estimates, stated as such):
//   drum    a cable / heel drum in a 6 in wheel (J-3, D.112): ~0.2 g on a 550 kg aeroplane
//   disc    one Cleveland 30-9 class caliper a wheel: about the grass friction limit of a 600 kg aeroplane
//   double  two calipers / a double-puck heavy-duty disc (Beringer, Grove class: the bush builds), past it
const GEN_BRAKES = {
  drum:   { name: 'heel drum brakes',            perWheelN: 600,  kg: 2.4, price: 400,
            note: 'cable or heel-operated drums in 6 in wheels: the J-3 and D.112 era' },
  disc:   { name: 'single-caliper discs',        perWheelN: 1400, kg: 3.6, price: 1300,
            note: 'Cleveland 30-9 class, one caliper a wheel' },
  double: { name: 'double-caliper heavy discs',  perWheelN: 2600, kg: 5.4, price: 3200,
            note: 'Beringer / Grove class, two pucks a wheel: the bush builds' },
  // (the LS4-alike, 15 Nov, the user: "what about our wheel ... Is this billed accurately?"): A SAILPLANE'S WHEEL DRUM - one
  // small drum in a 5 in glider wheel (Tost class), pulled by the airbrake handle's end of travel or a lever on the stick;
  // INFERRED ~1 kg with its cable, a gentle hold (a glider stops on its skid and its wingtip as much as on its brake)
  sailplane: { name: 'sailplane wheel drum', perWheelN: 450, kg: 1.0, price: 300,
               note: 'one small drum in the main wheel (Tost class), on the airbrake handle\'s end of travel' },
};
// the build's brake row, or null (absent / unknown: the surface's friction, as it always was)
function genBrakeOf(S) { const k = S && S.gear && S.gear.brakes; return (k && GEN_BRAKES[k]) || null; }

const GEN_FINISH = {
  // `kgM2` is the COLOUR COATS ONLY, and the distinction matters. The covering
  // system itself -- fabric and its dope, or the alloy skin -- is already
  // billed per square metre by GEN_MATERIALS.cover, which is why a doped Cub
  // already carries 21 kg of covering over 51 m2 before anything is painted.
  // What was missing was the finish on top of it: three or four butyrate
  // colour coats are 0.10-0.15 kg/m2, and primer alone is a tenth of that.
  // Six kilos on a Cub -- small, real, and it was zero.
  // PRICE-STUDY: `perM2` x the covered area the frame builds (61_gen_frame coverA), was a flat 1 800
  full: { name: 'Painted',       perM2: GEN_PRICES.paintM2, sweep: 1,
          kgM2: 0.12 },
  bare: { name: 'Bare / primer', perM2: 0,                  sweep: 0,
          kgM2: 0.03 },
  // WEIGHT STUDY (the user, 13 Nov: "if we say 0 kilo, I guess that's fine, but then it's got to be white ... and if you
  // put a livery onto it, then it's a little bit more"): WHITE FROM THE MATERIAL - a moulding's gelcoat as it leaves the
  // mould (the white of every sailplane: the gelcoat is in the composite rows' cover), a pre-dyed covering (Oratex), a
  // ripstop skin. No colour coats: kgM2 0, nothing to pay a painter. The base IS white (clampSpec holds it); a trim line
  // or a sweep on it is colour coats on its share only - liveryKgM2 x sweep over the covered area (the full job's
  // 0.12 kg/m2 x the share the scheme paints). The registration's vinyl is grams
  self: { name: 'White (self-coloured)', perM2: 0, sweep: 1,
          kgM2: 0, liveryKgM2: 0.12, base: 0xf3f4f1 },
};

// Cabin box per seating layout: half-width, height above the lower longeron,
// fore-aft length, and the crew mass it carries.
// `deck` is the firewall top as a fraction of cabin height: the STEP between
// the two is the windscreen (see 63_gen_skin.js). A drone has no windscreen at
// all, so its deck is 1.0 and the nose runs continuously into the body — which
// is the whole visual difference between an aeroplane and an airframe.
//
// `crew` IS THE NUMBER OF SEATS, not the number of people in them — the
// loading is `cabin.pilots` plus `cabin.pax`, below. The name is older than
// the distinction and is left alone because four files read it.
const GEN_SEATING = {
  single:  { halfW: 0.32, h: 0.92, len: 0.62, crew: 1, deck: 0.70 },
  tandem2: { halfW: 0.36, h: 1.00, len: 0.78, crew: 2, deck: 0.70 },
  side2:   { halfW: 0.53, h: 1.05, len: 0.90, crew: 2, deck: 0.70 },
  // FOUR SEATS (2026-08-31, the user: "we need passenger seats and passengers,
  // impacting the mass and CG"). Two rows of two and a 2+2 — a wider, taller,
  // longer box, because four people need one. The numbers are the side-by-side
  // grown by what the second row costs: 0.86 m of pitch on `side4` (the spec's
  // own `cabin.seatPitch` default), and `tandem4`'s narrower pair-behind-pair.
  // NEITHER IS THE DEFAULT and neither changes an existing aeroplane: a spec
  // that does not name them resolves exactly as it did.
  side4:   { halfW: 0.56, h: 1.12, len: 1.76, crew: 4, deck: 0.70 },
  tandem4: { halfW: 0.42, h: 1.06, len: 1.94, crew: 4, deck: 0.70 },
  drone:   { halfW: 0.20, h: 0.30, len: 0.55, crew: 0, deck: 1.00 },
};

// Tip treatment. `e` multiplies the Oswald efficiency: a square-cut tip sheds a
// stronger vortex than a rounded one, and a winglet is worth a few per cent of
// span for its height. Everything else about it is shape.
// `round` is how far the last station shrinks about the tip chord's mid point.
// `arc` is how many extra stations walk that shrink round a QUARTER CIRCLE of
// radius (reach x tip chord) — one station gives the old blunt corner, four
// give the half-round Spitfire/DC-3 tip. `fin` lifts the last station into a
// winglet.
// `bow` is the rounding radius as a fraction of the chord where the rounding
// STARTS, and the bow lives INSIDE the semispan: the planform runs straight to
// (semi - bow), then the chord closes to nothing on a half-ellipse whose tip is
// at exactly `semi`. So the wing you see is the wing you set — bow 0.5 is a
// true half-round of the tip chord. `arc` is how many skin rows draw it.
//
// This lives in the PLANFORM, not in the skin: chordAt() carries it, so the rib
// masses, the covered area, the strip areas and the outline are all one shape.
// A tip that only existed in the mesh would be a wing that lifts where there is
// no wing.
const GEN_TIPS = {
  square:  { name: 'Square cut', e: 0.97, bow: 0,    arc: 0, fin: 0 },
  clipped: { name: 'Clipped',    e: 0.99, bow: 0.15, arc: 2, fin: 0 },
  rounded: { name: 'Rounded',    e: 1.00, bow: 0.50, arc: 7, fin: 0 },
  elliptic:{ name: 'Elliptical', e: 1.03, bow: 0.80, arc: 9, fin: 0 },
  hoerner: { name: 'Hoerner',    e: 1.02, bow: 0.30, arc: 5, fin: 0 },
  // G468 (playtest item 41, the user: "a proper winglet, not just a straight
  // up band"): the planform runs full-chord to the tip and the winglet is a
  // BLENDED one lofted off that station (63_gen_wing): a 0.30 c transition
  // radius canting to 75 deg, then a straight blade to `fin` tip chords of
  // height, the leading edge swept 35 deg, the chord tapering to 0.35 at the
  // top. `bow` 0 because the blend IS the tip; `fin` is the height in tip
  // chords (0.42 was the old band's).
  winglet: { name: 'Winglet',    e: 1.07, bow: 0,    arc: 0, fin: 0.75 },
  // G2820 (STOL-WING, the user 2026-10-10: "the large flat surfaces at the
  // wingtips"). APPENDED, never inserted: the cage saves a tip as an INDEX
  // into Object.keys(GEN_TIPS), so every saved build keeps its meaning.
  // ENDPLATE: a flat plate standing above and below the full-chord tip.
  // Hoerner's end-plate law (e/e0 ~ 1 + 1.9 h/b) at a STOL plate's height
  // (~0.55 c over a 6-8 AR wing) gives ~+12 %; a flat plate is a poorer
  // vortex fence than a cambered winglet and its own wetted area is paid as
  // drag (`plate`: its height and length in tip chords, 62_gen_aero prices
  // both faces at Cf 0.006). e 1.05 is the honest middle.
  // DROOPED: the bush tip (Hoerner's drooped tip, the Super Cub / Maule
  // fibreglass tips) - the last bow rows bent down `droop` tip chords, which
  // keeps the tip vortex outboard of the span as a Hoerner tip does; e as
  // the Hoerner row and a hair more, no drag of its own.
  endplate:{ name: 'Endplate',   e: 1.05, bow: 0,    arc: 0, fin: 0, plate: [0.55, 1.10] },
  drooped: { name: 'Drooped',    e: 1.03, bow: 0.30, arc: 5, fin: 0, droop: 0.14 },
  // HULL-B54 (the user, the Super Petrel: "the wingtips are going up, not down ... this very one, but inverted would be
  // quite perfect"; "flipping the tip is really a new type of wingtip, the current one should not be changed"): the
  // drooped tip's bend MIRRORED - the same bow rolled UP, its end `droop` tip chords above the joint (63_gen_wing reads
  // `up`); its length, rise and fullness the same three rows (wgTipBow / wgTipDroop / wgTipFull); e as the drooped. A
  // buoyant tip is a drooped one (genTipBuoyTable bends down): an upturned tip floats nothing
  upturned:{ name: 'Upturned',   e: 1.03, bow: 0.30, arc: 5, fin: 0, droop: 0.14, up: 1 },
};

// HULL-B26: THE TIP'S OWN SHAPE (the user, 5 Nov: "take the existing wingtips, start from that very shape and modify it
// elegantly ... it should be a setting of the wingtip itself, and how far it is allowed to drop, within reason").
// Three numbers on the tip (wings[].tipShape; absent, or a number left at the kind's own, = the kind): `bow` its
// length in tip chords (the planform's own half-ellipse, so the strips, the area and the ribs follow), `droop` how far
// its end drops, in tip chords, and `full` its section's thickness over the wing's aerofoil where it is fullest. The
// droop BENDS the tip as one piece (genTipBend): the chord plane rolls down along the bow, theta = PHI smoothstep(s/L)
// - no kink where the bow starts, its end a straight blade - with PHI solved so the end drops `droop`. WITHIN REASON:
// PHI <= 85 deg, so a tip of length L drops at most ~0.59 L; a deeper drop is a longer tip. One function for the drawn
// loft (63_gen_wing), the flown buoyant tip (61_gen_frame, genTipBuoyTable) and the boat's fit (_cage_gen.js)
const GEN_TIP_SHAPE = { bow: [0.15, 0.80], droop: [0, 0.45], full: [1, 2.6], phiMax: 85 };
// TIP-SKID (the Archaeopteryx study, 11 Nov; the user: "do the skid under any tip type. It's better"): THE WINGTIP SKID,
// a SETTING ON ANY TIP, not a kind - a hoop of tube under the tip joint (genTipJoint's frame: where the tip's bow starts,
// a square or winglet tip's end), its shoe `wings[0].tipSkid` metres under the lower skin (absent = none: no key moves
// the hash of a wing without one), standing from xc[0] to xc[1] of the joint's chord and touching the ground at xs. One
// ground contact a side (61_gen_frame refs.skids) that SLIDES on the tail skid's law (30_solver TW_SKID_MU) - the wing
// that goes down at rest on a single main wheel, a sailplane's - instead of scraping. Its drag: the hoop's two legs, a
// round tube (Cd 1.2 on h x 2r each), on the tip's strip. The first plane's only. Mass and price INFERRED (a glider's
// bolt-on tip skid: a bent 6061 tube and a nylon shoe, ~0.3 kg, the STOL fence's 90 a side) - WEIGHT STUDY (the user,
// 13 Nov): 0.1 kg, a moulded skid on a sailplane's tip (a nylon or glass shoe bonded under the tip, ~0.1 kg as recalled)
// THE HANGING NACELLE'S MAST (61_gen_frame 3d, the Archaeopteryx study's stage 3): its station (at, the middle) and chord
// (len) as fractions of the root chord when the spec leaves them out (the hub's: the cabin slides free of it); tc its section's thickness over chord (the drawn
// blade's 12 %, _cage_eng pylonOutline); kgM its mass a metre - a carbon blade, spar and fairing, ~2.4 kg/m INFERRED (a
// sailplane's fin post class); lv the lattice's bay height (m)
const GEN_HANG = { at: 0.50, len: 0.35, tc: 0.12, kgM: 2.4, lv: 0.30,
  // THE KEEL BEAM (61_gen_frame 3e): the cabin's floor beam to the mast's foot - its depth (m) and its mass a metre, a
  // carbon box ~80 x 60 mm, ~1.2 kg/m INFERRED
  keelD: 0.08, keelKgM: 1.2,
  // ...or TWO (the user, 12 Nov: "in the real plane, it's actually 2 of them and the pilot fits between, mounted at the
  // level of the bottom of the pilot window"): carbon tubes ~50 mm, ~0.5 kg/m each INFERRED, at keelK of the cabin's
  // height when the join measured none, inset keelIn of the half-width
  tubeKgM: 0.5, keelK: 0.33, keelIn: 0.85,
  // THE HUB (WEIGHT STUDY L5, the user 12 Nov: "the wing attachment ... just giving it some number"): the wing goes on
  // the mast's head in one piece - a machined fitting, its pins and the mast's head plate, ~1.5 kg INFERRED (a hang
  // glider's keel-to-hang-block hardware is ~0.5 kg; this one takes a 13 m wing and a 200 kg aeroplane), billed on the
  // wing's root nodes (where it is) as the carry-through ('bracing'). And THE BOX: a cantilever wing's 'bracing' lattice
  // is its torsion box billed in the fuselage's row (6.5 kg of carbon on the Archaeopteryx) - on a hub that box is the
  // wing's own (the D-tube's D-box, billed in 'wings'), so it is built at boxK of its mass AND its springs (dampers by
  // the root: the integrator's ratio held). boxK is the integrator's floor, not the structure's: the box's bottom
  // nodes carry nothing but the box, and under a quarter (0.15, 0.10) the card at the 200-substep cap diverged parked
  // (measured 12 Nov, scratch soft.js / stiff.js); at a quarter, with the hub on the root, it holds 5.9 g on the bench
  hubKg: 1.5, boxK: 0.25 };
const GEN_TIP_SKID = { h: [0.02, 0.30], h0: 0.10, xc: [0.15, 0.75], xs: 0.45, bow: 0.6, r: 0.008, cd: 1.2, kg: 0.10, each: 90 };
// ...its STATION (m from the centreline): `bow` of the way out along a tip's bow (a rounded, clipped, Hoerner or
// elliptic tip: the bow's own outer reach would otherwise touch the ground first, the wing tilted on a single main), at
// the tip joint on a tip that bends (drooped, upturned: the bend is its own) and at the tip on one without a bow (square,
// winglet, endplate). Measured on the motor glider at rest on its tip: a skid at the joint left the rounded tip's last
// 0.34 m to touch first. One function, so the frame's shoe and the loft's hoop are the same station
function genTipSkidZ(w, semi) {
  if (!(w && w.tipR > 1e-6)) return semi;
  const K = genTipOf(w) || {};
  return (K.droop > 0 || K.up) ? w.tipZ : w.tipZ + GEN_TIP_SKID.bow * w.tipR;
}
function genTipOf(w) {
  const K = GEN_TIPS[w && w.tip] || GEN_TIPS.rounded, T = w && w.tipShape;
  if (!T) return K;
  return Object.assign({}, K, T.bow != null ? { bow: T.bow } : {}, T.droop != null ? { droop: T.droop } : {},
                       T.full != null ? { full: T.full } : {});
}
// the bend: a path in the tip joint's (out, up) plane over the bow's span s in [0, L], the end `D` metres down:
// { PHI, drop, th(s), Z(s) out, Y(s) up (negative: down) }
function genTipBend(L, D) {
  const N = 64, sm = t => t * t * (3 - 2 * t);
  const run = PHI => { const Z = [0], Y = [0];
    for (let i = 0; i < N; i++) { const th = PHI * sm((i + 0.5) / N); Z.push(Z[i] + CORE_MATH.cos(th) * L / N); Y.push(Y[i] - CORE_MATH.sin(th) * L / N); }
    return { Z, Y }; };
  const pMax = GEN_TIP_SHAPE.phiMax * Math.PI / 180;
  let PHI = 0;
  if (D > 1e-6 && L > 1e-6) {
    if (-run(pMax).Y[N] <= D) PHI = pMax;
    else { let lo = 0, hi = pMax; for (let k = 0; k < 40; k++) { const m = 0.5 * (lo + hi); if (-run(m).Y[N] < D) lo = m; else hi = m; } PHI = 0.5 * (lo + hi); }
  }
  const R = run(PHI);
  const at = (A, s) => { const u = Math.max(0, Math.min(N, (s / Math.max(1e-9, L)) * N)), i = Math.min(N - 1, Math.floor(u)), f = u - i; return A[i] + (A[i + 1] - A[i]) * f; };
  return { PHI, drop: -R.Y[N], th: s => PHI * sm(Math.max(0, Math.min(1, s / Math.max(1e-9, L)))), Z: s => at(R.Z, s), Y: s => at(R.Y, s) };
}
// the section's fullness along the bow: 1 at the joint (the wing's own aerofoil, no step at the aileron's end), the
// tip's `full` from mid-bow out
const genTipFat = (full, s, L) => { const t = Math.max(0, Math.min(1, s / Math.max(1e-9, 0.5 * L))); return 1 + ((full || 1) - 1) * t * t * (3 - 2 * t); };
// the tip joint's frame off the wing's spar nodes (the station nearest inboard of tipZ and the next): O the front spar's
// point at the joint, ch the chord (aft), up its normal, out the span outward - what the loft bends about and the frame
// hangs the buoyant tip on
function genTipJoint(nodes, Wn, tipZ, side) {
  if (!Wn || !Wn.F || Wn.F.length < 2) return null;
  let j = 0;
  while (j < Wn.F.length - 2 && Math.abs(nodes[Wn.F[j + 1]].p[2]) < tipZ) j++;
  const a = nodes[Wn.F[j]].p, b = nodes[Wn.F[j + 1]].p, aR = nodes[Wn.R[j]].p, bR = nodes[Wn.R[j + 1]].p;
  const t = Math.max(0, Math.min(1, (tipZ - Math.abs(a[2])) / Math.max(1e-9, Math.abs(b[2]) - Math.abs(a[2]))));
  const L3 = (p, q) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
  const O = L3(a, b), OR = L3(aR, bR);
  const nrm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const cr = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const ch = nrm([OR[0] - O[0], OR[1] - O[1], OR[2] - O[2]]);
  let up = nrm(cr(ch, [0, 0, 1])); if (up[1] < 0) up = up.map(x => -x);
  const out = nrm(cr(ch, up)).map(x => x * side);
  return { O, ch, up, out, j };
}
// THE BUOYANT TIP FOR THE WATER, off the same shape: in the joint's frame (a aft of the front spar, out, up) the solid
// the loft draws - the row at s its chord c(s) = cT sqrt(1 - (s/L)^2) (the bow's half-ellipse, about the front spar),
// its NACA half-thickness x genTipFat, rolled by th(s) about the bend's path - rasterised at each chord station into
// its horizontal widths and laid as a float record's station table holding, station by station, the drawn tip's own
// area under its chine and under its deck (a symmetric stand-in of the true volume, layer by layer). Returns the table,
// the volume (m3), the record's centre (aMid aft of the front spar, zc out, yK the keel, up) in the joint's frame
function genTipBuoyTable(cT, L, D, full, t, sparF) {
  if (!(cT > 0.05) || !(L > 0.02)) return null;
  const BD = genTipBend(L, D), NS = 160, NV = 18, NX = 13, e = cT / 90;
  const yt = x => 5 * t * (0.2969 * Math.sqrt(x) - 0.1260 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
  const sf = sparF != null ? sparF : 0.15, a0 = -sf * cT, a1 = (1 - sf) * cT, cells = [];
  let vol = 0, zA = 0, zW = 0, yK = Infinity;
  for (let i = 0; i < NX; i++) {
    const a = a0 + (a1 - a0) * (i + 0.5) / NX, occ = new Map();
    for (let k = 0; k <= NS; k++) {
      const s = L * k / NS, c = cT * Math.sqrt(Math.max(0, 1 - (s / L) ** 2));
      if (!(c > 1e-3) || a < -sf * c || a > (1 - sf) * c) continue;
      const h = yt(Math.max(0, Math.min(1, a / c + sf))) * c * genTipFat(full, s, L), th = BD.th(s), Z = BD.Z(s), Y = BD.Y(s);
      for (let q = 0; q <= NV; q++) {
        const v = -h + 2 * h * q / NV, o = Z + v * CORE_MATH.sin(th), u = Y + v * CORE_MATH.cos(th);
        const iu = Math.floor(u / e), io = Math.floor(o / e), row = occ.get(iu) || new Set();
        row.add(io); occ.set(iu, row);
      }
    }
    if (!occ.size) { cells.push(null); continue; }
    const rows = [...occ.keys()].sort((p, q) => p - q), w = rows.map(r => occ.get(r).size * e);
    rows.forEach((r, n) => { for (const io of occ.get(r)) { zA += (io + 0.5) * e * e * e; zW += e * e; } });
    vol += w.reduce((p, q) => p + q, 0) * e * (a1 - a0) / NX;
    yK = Math.min(yK, rows[0] * e);
    cells.push({ a, yk: rows[0] * e, yd: (rows[rows.length - 1] + 1) * e, rows, w });
  }
  if (!(zW > 0)) return null;
  const zc = zA / zW, aMid = 0.5 * (a0 + a1), sta = [];
  for (const C of cells) {
    if (!C) continue;
    const H = Math.max(2 * e, C.yd - C.yk), yc = C.yk + 0.6 * H;
    let A1 = 0, A2 = 0;
    C.rows.forEach((r, n) => { const y = r * e; if (y < yc) A1 += C.w[n] * e; else A2 += C.w[n] * e; });
    // (half-beams: a vee keel -> chine holds b (yc - yk) of area, the chine -> deck trapezoid (b + bd)(yd - yc))
    const b = Math.max(0.005, A1 / Math.max(1e-6, yc - C.yk)), bd = Math.max(b, A2 / Math.max(1e-6, C.yd - yc) - b);
    const x = C.a - aMid;
    sta.push({ x: Math.abs(x) < 1e-6 ? -1e-4 : +x.toFixed(5), yk: +(C.yk - yK).toFixed(5), b: +b.toFixed(5), yc: +(yc - yK).toFixed(5),
               bd: +bd.toFixed(5), yd: +(C.yd - yK).toFixed(5) });
  }
  if (!sta.some(r => r.x <= 0) || !sta.some(r => r.x > 0)) return null;
  return { sta, vol, aMid, zc, yK, drop: BD.drop, PHI: BD.PHI };
}
// a built aeroplane's tip joint (the right wing's; the left is its mirror) and the tip's own numbers - what the boat's
// fit shapes the buoyant tip from
function genTipJointOf(def) {
  const S = def && def.spec, w = S && ((S.wings && S.wings[0]) || S.wing), wf = def && def.parts && def.parts.wf;
  if (!w || !(w.tipR > 1e-6) || !wf || !wf.R) return null;
  const J = genTipJoint(def.nodes, wf.R, w.tipZ, 1), K = genTipOf(w);
  if (!J) return null;
  return Object.assign(J, { cT: w.tipC > 0 ? w.tipC : w.chord * (w.taper || 1), L: w.tipR, t: ((w.naca | 0) % 100) / 100,
                            sparF: GEN_RULES.sparFront != null ? GEN_RULES.sparFront : 0.15, tip: w.tip,
                            bow: K.bow || 0, droop: K.droop || 0, full: K.full || 1 });
}
// HULL-B26: THE BUOYANT TIP'S FIT - the shortest tip (from its own length up, GEN_TIP_SHAPE.bow) whose bend can put its
// keel down to yTarget (model y) and whose fullness can then hold kgNeed fully immersed: the drop by bisection on the
// keel, the fullness on the volume, the drop again at that fullness. Returns { bow, droop, full, kg, keel, ok, reach }
// in tip chords; ok false = even the longest, fullest tip falls short (reach false: its keel does not get down there)
function genTipFit(J, yTarget, kgNeed) {
  const G = GEN_TIP_SHAPE, cT = J.cT;
  const at = (bow, D, full) => { const B = genTipBuoyTable(cT, bow * cT, D * cT, full, J.t, J.sparF);
    return B ? { y: J.O[1] + B.yK * J.up[1], kg: 1000 * B.vol } : null; };
  const dropTo = (bow, dMax, full) => { let a = 0, b = dMax; const r0 = at(bow, 0, full);
    if (r0 && r0.y <= yTarget) return 0;
    for (let k = 0; k < 14; k++) { const m = 0.5 * (a + b), r = at(bow, m, full); if (r && r.y > yTarget) a = m; else b = m; }
    return b; };
  let best = null;
  for (let bow = Math.max(J.bow || 0, G.bow[0]); bow <= G.bow[1] + 1e-9; bow = +(bow + 0.05).toFixed(3)) {
    const dMax = Math.min(G.droop[1], genTipBend(bow * cT, 99).drop / cT), deep = at(bow, dMax, G.full[1]);
    if (!deep) break;
    if (deep.y > yTarget) { best = { bow, droop: dMax, full: G.full[1], kg: deep.kg, keel: deep.y, ok: false, reach: false }; continue; }
    if (deep.kg < kgNeed) { best = { bow, droop: dropTo(bow, dMax, G.full[1]), full: G.full[1], kg: deep.kg, keel: yTarget, ok: false, reach: true }; continue; }
    let D = dropTo(bow, dMax, 1), f1 = 1, f2 = G.full[1];
    const r1 = at(bow, D, 1);
    if (r1 && r1.kg >= kgNeed) f2 = 1;
    else for (let k = 0; k < 12; k++) { const m = 0.5 * (f1 + f2), r = at(bow, D, m); if (r && r.kg < kgNeed) f1 = m; else f2 = m; }
    D = dropTo(bow, dMax, f2);
    const r = at(bow, D, f2);
    return { bow, droop: D, full: f2, kg: r ? r.kg : 0, keel: r ? r.y : yTarget, ok: true, reach: true };
  }
  return best;
}

// ===========================================================================
// THE STOL WING (G2820) - LEADING-EDGE AND SPANWISE HIGH-LIFT DEVICES
// ===========================================================================
// The user (2026-10-10): "it's a bush flying game, and there were plans for
// STOL wing features back in the day". The flap model (GEN_FLAPS) is a
// camber + drag + stall-margin delta per strip; what it never had is the
// OTHER half of a STOL wing - the devices that do not add camber but let the
// section fly to a HIGHER ANGLE before it lets go: the slat and the slot,
// vortex generators, the cuff. They are modelled as what they physically
// are, an increment of the STALL ANGLE (`dAs`, rad: the lift curve runs on
// past the clean stall, so dCLmax = a3d x dAs on the strip and nothing below
// the stall moves), plus their profile drag (`cd`, on the strip's own
// coefficient). A cuff also droops the nose, which is a little camber (dCl).
//
// Every device is a SPEC OPTION, OFF BY DEFAULT, on `wings[k].stol` - absent
// (or null) is off, and an aeroplane without it flies the bits it flew
// before (GATE STOL's section 1). Numbers, all per section, ~ +-30 %:
//   slot  the fixed leading-edge slot / fixed slat (Storch, Zenith CH 701,
//         Savannah): Abbott & von Doenhoff fig. 105 / Hoerner Fluid-Dynamic
//         Lift 3-15 give ~+8 deg of stall and dCLmax 0.5-0.7; it is ALWAYS
//         open, so its gap drag is paid at cruise (the 701 cruises ~15 %
//         under a clean wing on the same power: dCd0 ~0.006).
//   auto  the Handley Page automatic slat (Helio Courier, Me 108, Do 27):
//         nested at cruise (a seam's drag), it runs out on its tracks when
//         the suction peak pulls it - modelled as deploying over the last
//         `open` rad before the clean stall, ~+10 deg once out, and the gap
//         drag only while out.
//   vg    vortex generators (Micro AeroDynamics kits on Cubs, 172s, the
//         Savannah VG): +2-4 deg and 3-5 mph of stall on the kit sheets,
//         dCd0 under 0.001.
//   cuff  a drooped leading-edge cuff (the Robertson / Horton STOL kits) on
//         the outboard wing: the tip stalls ~4 deg later than the root, so
//         the aileron still answers in the stall - `dAs` on the cuffed
//         strips only, a little nose camber.
//   fence chordwise fences on top of the wing: on a straight wing they stop
//         the root's separation creeping outboard along the span, a small
//         stall gain OUTBOARD of the fence; each fence pays its own wetted
//         area (`h` x the chord, both faces, Cf 0.008).
//   droop drooping ailerons (Kitfox, Robertson): the ailerons go down with
//         the flap lever by `droop` of a plain flap's travel (0.35 = 14 deg),
//         a plain-flap increment at the aileron's own chord, and they still
//         deflect differentially about the drooped datum.
//   grow  FOWLER AREA GROWTH: the Fowler's dCl 2.05 stood in for its camber
//         AND the chord it adds (HANDOVER, session 2). With `grow` the flap
//         flies the slotted row's camber (1.60) and the strip's own area and
//         chord grow by slide x flap chord as it runs out - the same lift at
//         the stall to a few per cent, more of it at every lower angle, the
//         moment arm and the drag of the bigger wing.
// The devices' increments ADD on a strip, capped at `dAsMax` (a slatted,
// VG'd, cuffed wing does not stall at 45 deg - the slat's own wake bounds it).
const GEN_SLATS = {
  none: { name: 'None',           dAs: 0,    cd: 0 },
  slot: { name: 'Fixed slot',     dAs: 0.14, cd: 0.0060 },
  auto: { name: 'Automatic slat', dAs: 0.17, cd: 0.0006, cdOut: 0.0040, open: 0.10, band: 0.06 },
};
const GEN_STOL = {
  vg:    { dAs: 0.05, cd: 0.0008 },
  cuff:  { dAs: 0.07, dCl: 0.04, cd: 0.0006 },
  fence: { dAs: 0.025, h: 0.12, cf: 0.008 },        // h: fence height in local chords
  dAsMax: 0.22,
  droopMax: 0.50,                                   // of a plain flap's travel
  // G2823: the editor's three settings (the cage row wgDroop is an index): none, 10 and 20 deg of a plain flap's
  // 40. Kitfox / Zenith flaperons and the Robertson / Horton droop kits run ~10-20 deg at full flap (the kits'
  // supplements; owners report the aileron answering less the further it droops - GATE STOL, the design check's
  // ctl.droop row)
  droopSteps: [0, 0.25, 0.50],
  growCamber: 'slotted',                            // the Fowler's camber row under `grow`
  // THE MACHINE SHOP (the GAME coordinator's): which purchasable pack each
  // option would sit in. A FLAG, nothing more - no era, no calendar, no
  // price; the editor greys an option whose pack the player does not own
  // when (and only when) the page publishes an owned-pack list
  // (window.MACHINE_SHOP_OWNS, see genStolLocked). Candidates, not rulings.
  packs: { slat: 'stol-kit', vg: 'stol-kit', cuff: 'stol-kit', fences: 'stol-kit',
           droop: 'stol-kit', grow: 'stol-kit', endplate: 'stol-kit', drooped: null },
  // G2828 (STOL-WING-2, the user 23 Oct: "add weights and prices first"): WHAT EACH DEVICE WEIGHS AND COSTS, billed
  // into the ledger's own 'stol' row (61_gen_frame, per plane, onto the wing nodes the device hangs on - the mass
  // flies where it is, and the damage layer takes it with its wing). Kit catalogue and type-data figures as recalled,
  // +-30 %, in the game's credits (dollar-like: the Cub's A-65 bills ~10 000, the whole Cub ~30 000):
  //   slot   a fixed aluminium slat on its brackets: ~0.8 kg per metre of span (SLAT-KG, was 1.2), ~280 / m (the Zenith 701 slat pair
  //          ~1500 for ~5.5 m)
  //   auto   the Handley Page slat on tracks and rollers: ~1.2 kg/m, ~420 / m (the tracks are the weight and the money)
  //          (SLAT-KG, the user 9 Nov: "recalibrate the slats weight" - 1.8 billed a Ruckus's full-span pair 18.6 kg; a
  //          SuperSTOL-class aluminium slat on its tracks ~1.1-1.3 kg/m, a fixed slot ~0.8: estimates, +-30 %)
  //   vg     a vortex-generator row: ~80 g per metre of span (the vanes are a few grams each, glued), the kit ~1100
  //          for an aeroplane (Micro AeroDynamics' Cub / Cessna kits ~1000-1400)
  //   cuff   a moulded leading-edge glove: ~0.6 kg/m, ~200 / m
  //   fence  a riveted chordwise plate: ~0.25 kg, ~90 each
  //   droop  the mixer, its push-pull rods and the bellcranks: ~3 kg for the pair, ~900 (the R/STOL droop kits)
  //   grow   the Fowler's longer tracks and carriage: ~1.0 kg per metre of flap span, ~250 / m
  //   plate  an endplate (formed sheet, its doubler): ~1.5 kg, ~350 each
  //   tipD   a drooped glassfibre tip over a plain one: +0.6 kg, ~300 each (Super Cub drooped tips ~600-800 a pair)
  cost: { slot: { kgM: 0.8, perM: 280 }, auto: { kgM: 1.2, perM: 420 }, vg: { kgM: 0.08, kit: 1100 },
          cuff: { kgM: 0.6, perM: 200 }, fence: { kg: 0.25, each: 90 }, droop: { kg: 3.0, kit: 900 },
          grow: { kgM: 1.0, perM: 250 }, plate: { kg: 1.5, each: 350 }, tipD: { kg: 0.6, each: 300 } },
};
// the option a pack gates, against a list of owned packs (null/undefined =
// no machine shop in play: nothing is locked). Returns the pack's name when
// locked, else null.
function genStolLocked(opt, owned) {
  const pk = GEN_STOL.packs[opt];
  if (!pk || !Array.isArray(owned)) return null;
  return owned.includes(pk) ? null : pk;
}
// THE EDITOR'S ROWS -> the record (the cage's wgSlat... rows; the join and
// the wing layer both read it, so the drawn wing and the flown one cannot
// disagree). A P without the rows says nothing (undefined); with them, the
// record or null - STATED in both states (A3), so the garage's merge can
// take a device back off.
const GEN_STOL_ROWS = ['wgSlat', 'wgSlatSpan', 'wgVG', 'wgFence', 'wgCuff', 'wgCuffSpan', 'wgDroop', 'wgFowlerGrow'];
// G2827 (STOL-WING-2): THE ROWS' "OFF" - the wing layer's PAGE.defaults (tools/_cage_wing.js spreads this table) and
// the value every fingerprint treats as ABSENT. A build that never touched a STOL row carries them at these values
// once the editor has seen it (the cage states its rows), and every key the game hashes a build by - the certificate's
// (genCertKey: the IndexedDB store's), the bench's and the parked fleet's (bench.js benchStripCosmetic: the shipped
// parked bakes are keyed by it - a miss drew the fleet live, 139 draws for 2, GATE FRAMECOST), the procurement's -
// must not see them: the build is the one it was before the STOL wing existed.
const GEN_STOL_ROW_OFF = { wgSlat: 0, wgSlatSpan: 1.0, wgVG: 0, wgFence: 0, wgCuff: 0, wgCuffSpan: 0.40, wgDroop: 0, wgFowlerGrow: 0 };
// THE NEUTRAL ROWS OF LATER DIALS (REAL-FIGURES-3, 2026-11-09), by the same rule: the engine's tune and build
// (tools/_eng_gen.js bmepK / massK) at 1 are every engine as it was, and the join writes them into every cage - so at
// 1 they are absent from every key the STOL rows are absent from, and no certificate is withdrawn by a dial nobody moved
// (ENGINE-DIALS, 9 Nov: the reduction's ratio, the maximum rpm and the constant-speed propeller by the same rule)
// ENGINE-DIALS (2026-11-09): THE PROPELLER DIAMETER THE WING'S BALANCE RULE ASSUMES FOR A NOSE ENGINE - the registry
// row's own for a registry engine (every build before, byte for byte), and for a CUSTOM engine its own disc (the
// spec's D, else the generic 1.80 m) - never the A-65's 1.88 it borrowed through the fallback key
function genEngPropD0(S, e0, PP0) {
  if (e0 && e0.custom) return (S.prop && S.prop.D > 0) ? S.prop.D : 1.80;
  return PP0.prop.D;
}
// (STRUT-OPTIONS, 2026-11-10: the wing's lift-strut section, wgStrutSec 0 = profiled, and jury strut, wgJury 0 = none)
// (the Archaeopteryx branch's rows, each absent = this value = every build before it: the fin's rudder below the
//  stab, the hub's pylon, the wingtip skid, the light control runs, the rod's own material and wall, the ultralight
//  monowheel - GATE STOL's join-to-master parity on the saved builds read them as a moved spec)
// (PHYSICS-AUDIT step 2, 2026-11-21: the tailplane's bracing, stBrace 0 = by its skin, and the flying wires' section,
//  bpWireSec 0 = round cable)
// WING-FILLET (29 Nov 2026; the user: "land this as an option", for the DC-3 - FUSELAGE-DRAG builds 10-12b, 22-23 Nov):
// THE WING ROOT'S FILLET, one row (the cage's wgFillet: its radius at the trailing edge, in root chords; 0 = none, ABSENT -
// every build before it, to the bit). The wing layer DRAWS it (tools/_cage_wing.js wfDraw: a ball of that radius rolled
// along the root between the body and the wing as they stand, the lines eased, a conic blend, a tapering tail) and the
// core bills it by the same number:
//   left / full   the drag: a full fillet (radius `full` root chords and more; Hoerner's optimum 0.06-0.08 c, the
//                 DC-3's 0.08) leaves `left` of the root junction's interference drag (Hoerner, Fluid-Dynamic Drag ch. 8:
//                 a fillet takes most of it away); a smaller one in proportion; a parasol's plane meets no body
//   areaK         its skin, per side: areaK x R x c (R the trailing-edge radius, c the root chord) - the quarter-circle
//                 section (pi/2 r) over the chord at the drawing's mean radius (0.25 at the leading edge to 1 at the
//                 trailing edge: 0.73) and a short tail past it (INFERRED, 0.85 of pi/2)
//   kgPerM2 / pricePerM2  a formed aluminium fairing on its formers and attach strips (INFERRED: 0.8 mm skin 2.2 kg/m2,
//                 the formers ~0.8), its own ledger line ('fillet', 61_gen_frame), the first plane's roots
const GEN_FILLET = { left: 0.3, full: 0.08, areaK: 0.85 * Math.PI / 2, kgPerM2: 3.0, pricePerM2: 400 };
// the junction's share a plane keeps (1 with no fillet - exactly: x 1 leaves every build's drag to the bit)
function genFilletLeft(S, w) {
  const r = S && S.cage ? Math.max(0, +S.cage.wgFillet || 0) : 0;
  if (!(r > 0) || (w && w.position === 'parasol')) return 1;
  return 1 - (1 - GEN_FILLET.left) * Math.min(1, r / GEN_FILLET.full);
}
const GEN_CAGE_ROW_NEUTRAL = { stBrace: 0, stTieK: 1, bpWireSec: 0, wgFillet: 0, eng_bmepK: 1, eng_massK: 1, eng_gearRatio: 1, eng_rpmMax: 0, eng_cs: 0, s1Stiff: 1,
                               finRudBelow: 0, bpCabPyAt: 0.4, bpCabPyLen: 0.55, wgTipSkid: 0, wgTipSkidH: 0.1, wgSparCap: 1, wgLaminar: 0,
                               ctlRuns: 0, rodMat: 0, rodWallMm: 1.2, s1Ul: 0, aeroAftOver: 0, instPod: 0, towHook: 0, towLine: 0, s2LaunchWheel: 0, canClear: 0,
                               brkHold: 0, wgStrutSec: 0, wgJury: 0, certCat: 0, wgBrake: 0, dashHood: 0, rodOn: 1, spinOn: 1, stAllMove: 0, stabUp: 14, stabDn: 4,
                               vtWheels: 0, vtD: 0.2, vtWide: 0, vtFork: 0.03, vtCastor: 0, vtBar: 0, vtBarAt: 0.5,
                               fltKitPrevDrop: 0, s2Anchor: 0 };   // (CAR, 12 Nov: the boom's rod and the spinner's cone, ON by default - every build as it was - absent from every key at 1; GATE STOL found them moving the six validated builds' keys at the TOW-LAUNCH x CAR merge)
                               // (LAZAIR, 24 Nov: the V hung down's tip wheels' rows, off - the vt* keys)
                               // (BRUTUS-3, 25 Dec: the float kit's undo memory fltKitPrevDrop - the keel height it gives back when the floats
                               //  come off, _cage_float.js PAGE.defaults 0 - the join writes it into every cage; at 0 it is absent from every key,
                               //  or GATE STOL saw the six validated builds' certificates withdrawn by a field nobody set)
                               // (NOSE-ANCHOR, 26 Dec: the nose leg's anchor s2Anchor - 0 on the fuselage, the frame every build stands on since
                               //  b01 - absent from every key at 0: no card, no certificate, no parked bake moves for a row nobody set)
// STRUT-OPTIONS (2026-11-10): THE LIFT STRUT'S OPTIONS - the figures the frame (61_gen_frame, the jury strut's members)
// and the aero (62_gen_aero genStrutOptCdA, the drag of a round strut and of the jury) read. None is read by a build
// without bracing.section / bracing.jury.
//   juryAt     the jury's clamp, the fraction of the lift strut's length from its foot ("from the middle of the
//              truss", the user; the J-3's and PA-18's jury struts clamp near mid-strut, Piper's parts drawings)
//   juryMassK  the drawn jury member's mass against the wing class's per metre. MEASURED on the Ruckus (fabric on
//              aluminium): the class bills 0.50 kg/m on its lift strut; a 1 in x .035 4130 jury tube is 0.53 kg/m
//              (25.4 x 0.89 mm, 7.85 t/m3) and a 25 x 1.2 mm 6061 one 0.24 kg/m - the class's own figure sits in
//              that band, so 1 (the jury is billed as the lift strut's own tube per metre)
//   cdStream   a streamline strut's drag coefficient on its frontal thickness: the figure the model already bills
//              the lift strut and the truss at (62_gen_aero genGearCdA, G185), kept
//   cdRound    a round tube's, on its diameter: a circular cylinder across the flow below the drag crisis (Re =
//              V D / nu ~ 3e4-1e5 for a 25-50 mm tube at 15-35 m/s) is Cd 1.0-1.2 (Hoerner, Fluid-Dynamic Drag,
//              1965, ch. 3 fig. 1 / Table: 1.17 two-dimensional, ~1.0 at a finite length-to-diameter of 20-40); 1.1
//              taken. The streamline section is ~0.06-0.10 on its thickness (Hoerner ch. 6, strut sections at t/c
//              0.25-0.33): a round strut of the same frontal is ~11x the drag
//   tubeD      a round lift strut's diameter: 1.75 in (44.5 mm) 6061-T6, the ultralight class's (the Ruckus's and
//              the Kolb / Quicksilver lift struts are 1.5-2 in round tube)
//   juryT      a jury strut's frontal: 1 in (25 mm), round or streamline (the J-3's are small streamline tubes)
const GEN_STRUT_OPT = { juryAt: 0.5, juryMassK: 1, cdStream: 0.10, cdRound: 1.1, tubeD: 0.045, juryT: 0.025 };
// the options a spec asks of its lift struts: { round, jury, lift } - `lift` the member option a whole lift strut
// carries (null when it carries none: the bytes every build had)
function genStrutOpts(S) {
  const Bq = (S && S.bracing) || {};
  const round = Bq.section === 'tube';
  const jury = Bq.jury === 'wing' || Bq.jury === 'cabin' ? Bq.jury : null;
  return { round, jury, lift: round ? { strut: 'lift', round: true } : null };
}
// the cage without its STOL rows at "off" and its later dials at neutral (the same object when it has none: a hash
// over it is the old bytes)
function genStolCageOff(cage) {
  if (!cage || typeof cage !== 'object') return cage;
  let out = null;
  for (const k of GEN_STOL_ROWS) if (k in cage && cage[k] === GEN_STOL_ROW_OFF[k]) { out = out || Object.assign({}, cage); delete out[k]; }
  // RETRACT-1 / G1: THE RETRACTABLE GEAR'S ROWS, the same rule - with the gear FIXED (gearRetract 0) every one of them is
  // a row every build before them lacked, and the preview's position (gearPos) is state whatever the gear: none of them
  // withdraws a certificate, re-keys the certificate cache or moves a procured fingerprint (every caller of this one)
  const fixed = !(+cage.gearRetract);
  for (const k of GEN_RETRACT_ROWS) if (k in cage && (fixed || k === 'gearPos')) { out = out || Object.assign({}, cage); delete out[k]; }
  // SEAPLANES-LAND (HULL rows): the hull-types branch's new cage rows, at the value every build before them meant, the
  // same rule - absent IS that value, so they withdraw no certificate, re-key no cache, move no procured fingerprint
  for (const k in GEN_HULL_ROW_OFF) if (k in cage && cage[k] === GEN_HULL_ROW_OFF[k]) { out = out || Object.assign({}, cage); delete out[k]; }
  // WILGA-GEAR: the trailing-link leg's rows at their defaults (absent IS the default) and its preview (state, never the
  // aeroplane) - no certificate withdrawn, no cache re-keyed, no procured fingerprint moved
  for (const k in GEN_LEVER_ROW_OFF) if (k in cage && cage[k] === GEN_LEVER_ROW_OFF[k]) { out = out || Object.assign({}, cage); delete out[k]; }
  if ('gearLvPos' in cage) { out = out || Object.assign({}, cage); delete out.gearLvPos; }
  // SKIS: the ski rows at "no skis" (absent IS that) and the wheel-ski's preview (state, never the aeroplane)
  for (const k in GEN_SKI_ROW_OFF) if (k in cage && cage[k] === GEN_SKI_ROW_OFF[k]) { out = out || Object.assign({}, cage); delete out[k]; }
  if ('skiPos' in cage) { out = out || Object.assign({}, cage); delete out.skiPos; }
  for (const k in GEN_CAGE_ROW_NEUTRAL) if (k in cage && cage[k] === GEN_CAGE_ROW_NEUTRAL[k]) { out = out || Object.assign({}, cage); delete out[k]; }
  return out || cage;
}
// SEAPLANES-LAND: the hull-types rows' "off" (tools/_cage_brace.js, _cage_eng.js PAGE.defaults: the value the draw and the
// join read when the key is absent)
const GEN_HULL_ROW_OFF = { bpStrutK: 1, bpCabDraw: 1, bpCabPylon: 0, engPylonFair: 0, engPylonForm: 0, engPylonAt: 0, engPylonAft: 0.15,
                           engPylonFwd: 0, engFinAt: 0.55, engFinFwd: 0, engNacOver: 0, engNacLift: 0 };
// WILGA-GEAR: the trailing-link leg's rows per station (tools/_gear_page.js LEG_ROWS[4]) at the value a build without them
// draws (_cage_gen CAGE_DEFAULT_ABSENT holds the same)
const GEN_LEVER_ROW_OFF = (() => { const d = { lvArm: 0.4, lvAng: 62, lvComp: 12, lvTop: 0.72, lvReach: 0.45, lvStat: 0.07, lvLegW: 0.09, lvRootAng: 80, lvBoot: 0, lvJoint: 0,
      twStyle: 0, twPostLen: 0.28, twPostD: 0.07, twGuard: 1, twNode: 0,   // (PC6-TAILWHEEL: + the oleo tailwheel's rows, _gear_page.js)
      agIn: 0.4, agOut: 0.45, agBend: 90, agTilt: 0, agSusp: 0 }, o = {};   // (ANGLED-LEG, WS-482: + the angled leg's rows)
  for (const k in d) { o[k] = d[k]; for (const i of [1, 2]) o['s' + i + '_' + k] = d[k]; }   // (the flat base copy too)
  return o; })();
// SKIS (29c_ski.js): the gear layer's ski rows (tools/_cage_gear.js) at the value a build without skis draws (_cage_gen
// CAGE_DEFAULT_ABSENT holds the same): gearSki 0 none / 1 plain / 2 wheel-through / 3 wheel-ski; L, W, tip 0 = sized
const GEN_SKI_ROW_OFF = { gearSki: 0, skiL: 0, skiW: 0, skiTip: 0, skiAt: 0.585, skiInc: 3, skiT: 1, skiTL: 0, skiTW: 0, skiSkin: 0.051, skiBeam: 0.57, skiNotchAt: 0.49, skiMat: 0, skiColor: 0, skiHeelW: 1, skiProt: 0.03 };
// RETRACT-1 / G1: the gear layer's retraction rows (tools/_cage_gear.js), dropped by genStolCageOff when the gear is fixed
const GEN_RETRACT_ROWS = ['gearRetract', 'gearRetT', 'gearRetAct', 'gearRetFrac', 'gearFold', 'gearFoldNose', 'gearPos',
                          'gm1Ax', 'gm1Ang', 'gm2Ax', 'gm2Ang', 'gmTwist', 'gn1Ax', 'gn1Ang', 'gn2Ax', 'gn2Ang', 'gnTwist', 'gearWellCut', 'gearDoors', 'gearLegDoor', 'gearNacFit', 'gearNacPod', 'gearShort', 'gearShortNose', 'gearKneeDoor'];
function genStolCage(P) {
  if (!P || !GEN_STOL_ROWS.some(k => P[k] != null)) return undefined;
  return genStolOf({ slat: Object.keys(GEN_SLATS)[Math.round(+P.wgSlat || 0)] || 'none',
                     slatSpan: P.wgSlatSpan, vg: P.wgVG, fences: P.wgFence,
                     cuff: P.wgCuff, cuffSpan: P.wgCuffSpan,
                     droop: GEN_STOL.droopSteps[Math.round(+P.wgDroop || 0)] || 0, grow: P.wgFowlerGrow });
}
// THE PLANE'S STOL RECORD, normalised: null when every device is off (the
// key then leaves the spec - absent IS off, so an old file and a new file
// that says "nothing" are the same file).
function genStolOf(st) {
  if (!st || typeof st !== 'object') return null;
  const o = {};
  if (GEN_SLATS[st.slat] && st.slat !== 'none') {
    o.slat = st.slat;
    o.slatSpan = genClamp(st.slatSpan == null ? 1 : +st.slatSpan, 0.30, 1);
  }
  if (+st.vg) o.vg = 1;
  if (+st.fences) o.fences = genClamp(Math.round(+st.fences), 1, 2);
  if (+st.cuff) { o.cuff = 1; o.cuffSpan = genClamp(st.cuffSpan == null ? 0.40 : +st.cuffSpan, 0.20, 0.60); }
  if (+st.droop > 0) o.droop = genClamp(+st.droop, 0.05, GEN_STOL.droopMax);
  if (+st.grow) o.grow = 1;
  return Object.keys(o).length ? o : null;
}

// Design constants that are rules rather than choices. Each one reproduces a
// measured value on the Cub (noted), which is why they are constants and not
// parameters — see the derivations in resolveSpec.
const GEN_RULES = {
  tailArmC:    2.60,   // wing c/4 -> stab c/4, in root chords (Cub 4.14/1.6)
  hAR:         3.70,   // stab aspect ratio
  vAR:         1.90,   // fin aspect ratio
  // THE TAIL VOLUMES, RE-BASELINED ONCE (TAIL CHANTIER 2 P5, 2026-09-08).
  // 0.370 / 0.0267 were "Cub effective strip areas" under a weightless
  // three-node tail and a constant 0.40 downwash. With the tail carrying
  // its structure (P4, ~19 kg on a light aeroplane, four metres aft), the
  // vortex downwash on every build and the fin end-plated (P5), the fleet
  // measured at those volumes put four archetypes under the 5 % static
  // margin floor (the Jodel-alike 2.8 %, the electric trainer 4.5 %). At
  // 0.45 / 0.033 — a typical light aeroplane's, GA runs 0.5-0.7 — one card
  // is outside the window and it was outside before (the Caravan-alike,
  // 44 %); the stock reads 15.4 %. The seed (designBake) sizes every drawn
  // tail to these at birth; the rule stands for a build with no drawn tail.
  Vh:          0.45,   // horizontal tail volume
  Vv:          0.033,  // vertical tail volume
  // The carry-through spar sits ON the top longerons, not inside them. Without
  // this the wing root node lands exactly on a frame node, the tie between
  // them is a zero-length beam, and strain reads Infinity. Special-casing
  // degenerate beams would hide that; giving the spar the depth it physically
  // has removes the coincidence altogether.
  wingStandoff: 0.10,
  // THE CABANE (G185). A plane standing more than cabaneMin above the roof is
  // on a cabane: its root ties to the top longerons are drawn (they are the
  // struts you see on a Pietenpol or under a Tiger Moth's top wing), and the
  // roots splay cabaneSplay outboard of the cabin side so the posts lean out
  // in the front view — which is what makes a cabane laterally stiff.
  cabaneMin:   0.30,
  cabaneSplay: 0.20,
  // THE WIRES (G185). A flying/landing wire is a 4 mm cable, tension-only, and
  // rigged to a small pre-strain so both sets are taut at 1 g (a slack landing
  // wire in flight is the real aeroplane's behaviour under negative g, and
  // the solver reproduces it). Streamline struts are strutT thick for drag.
  wirePreStrain: 5e-4,
  wireD:       0.004,
  strutT:      0.06,
  sparFront:   0.15,   // front spar, fraction of chord
  // Rule 1 again, as a NUMBER. "The Cub survives only because its strut root is
  // a full metre below the wing" — the anchor offset IS the barrier against
  // snap-through and against the wing twisting under aileron load. A MID wing
  // cannot give a strut more than about half a cabin height, and measured, that
  // is not enough: the mid-wing strut aeroplane saturated its ailerons and
  // spiralled into the ground while standing, settling and straining perfectly
  // (0.7%). The identical wing with a cantilever box flew and landed. So below
  // this offset the generator builds the box instead of a strut that cannot
  // work, and says so in the shakedown.
  strutMinOffset: 0.60,
  sparBoxDepth: 0.13,  // cantilever box depth, fraction of chord (Jodel's)
  // THE ENGINE BEARER (G179, 2026-09-04, the user's wing-mounted twin: "the
  // engines will move A LOT on their mounts during flight, the whole plane
  // shakes ... there is still something deforming the wing when not moving").
  // Measured on that build, parked: each engine hung 300 mm below its mount
  // and rang at 2.5 Hz, because a wing nacelle was ONE node braced to the
  // four spar nodes of its bay — all four in one plane, the node a hand's
  // width above it: rule 1's mechanism, and its stiffness was whatever the
  // drawn station happened to give (the derived default sat 0.17 m below the
  // spar line and read 17 mm; the join's measured station 0.07 m above it
  // read 300). Two rules, both for EVERY mount:
  //   mountK    an engine bearer is a short WELDED truss, and its members are
  //             E*A/L stiff where the fuselage row is a calibrated bending
  //             stand-in (see wingK for the same accounting on the wing).
  //             The bearer's measured value is 10x the ORIGINAL steel fus
  //             row (2.0e5): with that row x4 in G179.2, mountK is 2.5 and
  //             the bearer is byte-identical. c takes the root, so the
  //             mount's damping ratio is what it was.
  //   mountFoot a wing nacelle gets a BEARER FOOT: a second node a box depth
  //             through the spar plane (below a wing the engine sits on, above
  //             one it hangs under), tied to the same spar nodes and to the
  //             engine by a post — the depth a real bearer has, so the mount's
  //             stiffness no longer depends on where the engine was drawn.
  // GATE MOUNT holds both, on every mount kind, with a negative control.
  mountK:      2.5,
  mountFoot:   true,
  // THE WING PAIR'S BEARER AT AN AIRLINER'S ENGINE (G3501, DC3-BUILD 2026-10-23).
  // The bearer's members are one steel-tube section (74 mm2) on every wing pair,
  // calibrated on the user's twin: two Rotax 582s, 59 kg a side with the prop
  // (G179). Under an R-1830 (750 kg + a 3.4 m Hamilton Standard, ~945 kg a side)
  // the same members buckle 0.25 s after spawn (DC3-STUDY §3: proven by the same
  // build standing with a 150 kg engine). Above mountHeavyKg a side, every member
  // with an end on the engine (the four-node fans, the post, the foot's caps, the
  // CG's locators) takes a section in proportion to the side's engine mass over
  // mountRefKg: strength only (A, read by the damage model); k, c, the mass and
  // the bill stay as built. Below it - every engine but the R-1830 class - the
  // bearer is today's to the bit.
  // MOUNT-2 (27 Dec): the knee is gone - every wing engine past mountRefKg takes its
  // section in proportion (61_gen_frame bearA); mountHeavyKg > 0 only turns the
  // rule on. The Twin Otter v2's PT6 (~165 kg a side) buckled its post standing.
  mountHeavyKg: 500,
  mountRefKg:   59,
  // THE CABIN BOX'S LONGEST BAY (G3504): a cabin longer than this gets frames along
  // it (61_gen_frame). 2.6 m = the cabin.len ceiling every build had until G3503,
  // so no saved cabin is split.
  cabBayMax:    2.6,
  // THE GAUGE'S KNEE FOR STRENGTH (G3505): above this multiple of the airframe
  // material's design gross (refGross) a member's damage section and the tail
  // cone's skin grow with the gross (61_gen_frame); the billed mass keeps
  // GEN_GAUGE's exponents. 2 x: the alloy row's knee is 2 222 kg; the validated
  // builds sit at 0.47-0.50 of their own knee (the metal Cessna 1 049 kg, on
  // floats 1 111; the Cub 541 of 1 100, the Jodel 544 of 1 300).
  gaugeHoldK:   2,
  // THE TAIL CONE'S ROOT AT SIZE (G3572, DC3-2): above the knee the shell's bending break (its root cut, 30_solver
  // clCuts) holds at least this x the design weight x the cone's length - the moment the tail's loads make grows
  // with the arm as well as the weight (the tailwheel's reaction, the empennage's inertia). 1.45 m/m: the validated
  // float Cessna's own (Mu 67.2 kN.m over 1 111 kg x 4.25 m; the metal Cessna 1.54). The full-size DC-3's bare skin
  // read 0.31 - a 220 kN.m root against ~1.5 MN.m for a real stringer-stiffened DC-3 cone (150 MPa over a ~2 mm
  // smeared skin at R 1.3 m): it folded where a tail dropped after a braked stop. Strength only (the cut's sigB);
  // the shell's stiffness, mass and bill stay G3505's. At or below the knee: the row's skin, to the bit
  shellHoldKappa: 1.45,
  // A ROD BOOM IS A TUBE, AND THE TRUSS IS NOT (G199.5, 2026-09-07; the user:
  // "the stabs are moving with the tail wheel, and getting a huge torsion,
  // even when simply taxiing"). A rod-boom build flies the lofted default
  // section — a 0.1 x 0.18 m lattice at the post — because measuring the
  // tube's own section collapses the truss (G199.3), and that lattice is
  // about 12x softer in torsion than the 113 mm tube it stands for: the
  // tailwheel's steering side-load (0.3 m below the boom axis) rolls the
  // whole tail against the mains at full rudder on the taxi. This multiplies
  // k (and c by its root) on every 'fus' member aft of boxRear of a boom
  // declared 'rod'. MEASURED on the user's ultralight (GATE TAKEOFF's
  // fixture), the taxi at full rudder and the 2 m/s crosswind take-off roll:
  //   rodBoomK   stab roll vs the mains   cross-track through the roll
  //      1            3.09 deg                   11.2 m
  //      2            2.48                       12.0
  //      3            1.49                       12.5
  //      4            1.29                       12.7
  //      8            the integrator blows up on the spawn
  // The twist goes down as it should; the crosswind wander goes UP, because
  // the autopilot's tailwheel steering was tuned on the soft boom, and GATE
  // TAKEOFF bounds that wander at 12 m. So the switch is landed at 1 — the
  // aeroplane flies exactly what it flew — with the machinery and its gates
  // in place. Turning it to 4 is the user's ruling, paired with either a
  // retune of the AP's crosswind steering or a re-based 12 m bound; the
  // remaining 3x to the real tube is the tube member class, owed.
  // TAIL CHANTIER 2 P6 (2026-09-08): LANDED, AND DERIVED. 'computed' asks
  // the frame for GJ_tube / GJ_lattice on the mid-boom bay (61_gen_frame.js
  // rodK derives both); a number here still means that number, and 1 is the
  // identity. What unblocked it was not the boom at all: the 12 m
  // crosswind bound that G199.5 could not get under belonged to a PILOT
  // that flew a crosswind take-off with the wings level, and with
  // into-wind aileron (43_pilot.js groundSteer) the roll holds 2.6 m
  // whatever the boom does. Measured on the ultralight fixture, the taxi at
  // full rudder:
  //   rodBoomK      stab roll vs the mains     cross-track through the roll
  //      1                 3.82 deg                    2.60 m
  //      'computed' (1.56) 1.84                        2.55
  //      4 (the old sweep) 1.79                        2.55
  // — the derived factor lands where the hand sweep did, and the aeroplane
  // the user complained about ("the stabs move with the tailwheel") now
  // twists half of what it did before this chantier began (3.09 deg).
  // The residual to a real tube is the `tube` ELEMENT TYPE (the solver has
  // no rotational DOF, so a truss's axial springs stand in for a shear
  // flow): in the debt register, owed, and honest about being owed.
  rodBoomK:    'computed',
  // G314: THE ROD BOOM ON THE TUBE ELEMENT (the user: "let's do the rod boom
  // on the same cluster element now"). The rod's aft bays — the bulkhead
  // ring at boxRear, every station to the tail arm, the tail post — are ONE
  // shape-matched cluster (30_solver's clusters, as the twin boom's since
  // G294) at the drawn tube's own cantilever stiffness (3 EI / L³, E the
  // material's, rodWall the wall, the same calibration as twinBoomTubeW);
  // with it on the rodBoomK factor is 1. The fin's and the stab's trusses
  // still stand on the post as trusses. 0 = the lattice with its factor,
  // as G199.5/TAIL CHANTIER 2 P6 left it — the revert switch.
  rodBoomTube: 1,
  // G318: THE FIN ON THE TUBE ELEMENT. The P4 fin is a plane lattice with a
  // VX pair — measured, its apex moves 70 mm under 297 N side load on the
  // trestles (a real fin's spar: 5–10). Every fin's nodes and the station
  // it is rooted on (the boom's tail triangle, the fuselage's post and last
  // ring) are ONE cluster at a spar's cantilever stiffness: 3 EI / h³, the
  // spar a pair of 1 cm² caps 8 % of the root chord apart in the tail's own
  // material, on the twin boom's bending calibration. 0 = the lattice.
  finTube: 1,
  // A TWIN BOOM'S BAY PITCH AND TUBE FACTOR (G266). The tail of the user's
  // twin-boom build sagged 0.76 m under its own weight and rose 1.46 m —
  // 37 % of its arm — under the stab's 1 g share: a 0.12 m prism of the
  // fuselage's per-member k. The lattice stands for the DRAWN monocoque
  // oval now (rodWall thick, the fuselage material's E): 'computed' is
  // EI_tube / EI_lattice on the mid-boom section — about 100 on that build
  // — CAPPED at twinBoomKMax, because the boom's 1 kg nodes turn k straight
  // into substeps (61_gen_frame's block has the recipe and the measured
  // table). 2 m bays (2..5 of them) because a longer member is more EA at
  // the same k, and the same mass on fewer nodes is what buys the factor:
  // at K 8 the tail reads 0.9 % / 17 mm / 1.7 deg — a conventional tail's
  // class — for 78 -> 102 substeps. A number is that number, absent = 1.
  twinBoomBay: 2.0,
  twinBoomK:   'computed',
  twinBoomKMax: 8,
  // THE TUBE (G294, the user: "let's go with the tube"). A monocoque boom is
  // ~100x stiffer than the truss that stands for it, and the truss's k is
  // capped at 8 by the substep budget (a stiffer spring is a shorter step).
  // So the boom is not a spring at all: its nodes are a RIGID CLUSTER the
  // solver shape-matches every substep (30_solver's clusters — the best-fit
  // rigid transform of the rest shape, mass-weighted, momentum-conserving,
  // unconditionally stable), the members stay for the drawing, the mass
  // and the ties to the wing and the tail at the plain per-member k (no
  // factor, no substeps for it). 1 = the tube; 0 = the truss + factor as
  // G266 landed it — THE REVERT SWITCH (the user: "be ready to revert").
  twinBoomTube: 1,
  // ...and how stiff the tube is: the cluster's projection frequency
  // (rad/s). 'computed' = the drawn tube's own cantilever stiffness,
  // 3 EI / L^3 on the oval section (E the fuselage material's, rodWall the
  // wall), scaled from ONE calibration on the trestle rig: the user's
  // fixture (K_tip 29.2 kN/m per boom, 61.6 kg in the cluster) rises 10 mm
  // under the stab's 1 g share at 300 rad/s — the 10 mm that K_tip says.
  // omega scales as sqrt(K / M). A number is that number; 0 = rigid.
  twinBoomTubeW: 'computed',
  rodWall:     1.2e-3, // the rod boom's tube wall, m (4130: 1.2 mm on a 113 mm tube)
  // G2640 (DESIGN-TRUST): A STRESSED-SKIN BOOM IS A SHELL (61_gen_frame's SHELL
  // block): a covered lofted boom of one of these constructions flies on the
  // tube element at its drawn section's stiffness as a thin shell. `t` the
  // skin, `eK` the share of the material's modulus a shell laminate carries -
  // carbon's phys E is the fibre's (135 GPa, UD); a quasi-isotropic layup is
  // ~0.45 of it (~60 GPa: CMH-17 vol. 2, T300/epoxy quasi-isotropic 50-60
  // GPa); alloy 0.8 mm (a light aircraft's aft fuselage skin, 0.025-0.032 in
  // 2024-T3); plywood 2.5 mm at 0.9 (the Jodel's box). Tube-and-fabric and the
  // aluminium tube frame are trusses: the lattice is them.
  shellSkin: { carbon: { t: 1.2e-3, eK: 0.45 }, alloy: { t: 0.8e-3, eK: 1 }, wood: { t: 2.5e-3, eK: 0.9 } },
  shellBoom: 1,
  // G351 (the user: "let's do a"): THE REAR FUSELAGE'S GAUGE. Aft of the
  // cabin box every fuselage-class member was billed at the one lin.fus of
  // the material — 71 members, 47-54 m of tube at 0.58 kg/m, 41-44 kg of
  // structure aft of the cabin on the Cub and the Jodel where a real rear
  // fuselage is 20-25 (lighter gauge aft, and no rule-4 diagonal on every
  // panel is a tube). The distribution error, not the total: the Jodel sat
  // at 41 % MAC where a D11 sits at 21-31. The factor on the linear mass
  // (and the price) of a fuselage member with both ends aft of boxRear —
  // the rear fuselage, the rod boom, the tail post. Stiffness is untouched
  // (the tubes' clusters hold the aft structure now, not the member gauge).
  fusAftGauge: 0.6,
  // G445.7: ...times the local section's perimeter over the cabin box's
  // (61_gen_frame perimK), floored here. A tube fuselage's longerons step
  // down a gauge or two toward the post and its diagonals shorten; a
  // plywood cone is its skin. THE FLOOR IS THE SUBSTEP BUDGET'S (2026-09-20):
  // at 0.3 the post's nodes went light enough against the tail members' k
  // to cost the stock aeroplane 5 substeps and the Cub 8 (GATE MOUNT's 80
  // for the wing pair); 0.5 costs none on the Cub and 5 on the stock, and
  // the mass it keeps at the post is 1 % of chord on the Jodel's CG.
  // G457 tried 0.4 (the 172's cone -6 kg, 2 % of chord): the stock wing
  // pair held 80, the twin fixture's post ring (S5, 0.32 kg nodes against
  // the tube row's k) went 79 -> 84. The floor IS the post's; it stays.
  fusAftPerimMin: 0.5,
  // ...from a bay behind the box: the first ring aft of the cabin is the
  // wing's rear-spar frame on a high wing (61_gen_frame, the GATE MOUNT lesson)
  fusAftStart: 0.5,
  // ...and never within this of a spar station (the wing's attach frames)
  fusAftSparReach: 0.75,   // the ring a spar root braces to sits a bay behind it (stock: 0.63 m)
  // ...and the same factor on the body COVER aft of the box (the row's
  // kg/m2 carries the cabin's doors, floor and windows), floored higher: a
  // bare skin with its stringers is about half the cabin panel's weight —
  // 0.7 for the same substep reason as fusAftPerimMin (G457 tried 0.5 with
  // the member floor at 0.4 — the twin's post ring, see above)
  fusAftCoverMin: 0.7,
  // ...and BY MATERIAL where the integrator does not need them (G457): a
  // stressed-skin cone's substeps do not move between these and the tube
  // floors (stock alloy 105 / carbon 141 either way; the twin fixture's
  // post ring is the tube row's, 79 -> 84 at 0.4). [member, cover]; a row
  // absent here takes the two floors above. The alloy cone's real ratio:
  // a 172's post is ~0.4 of its box's perimeter and its cone ~28 kg.
  // (G461: [0.3, 0.4] -> [0.2, 0.3]; the stock alloy and carbon variants
  // read the same substeps at 0.2 as at 0.7, the 172's cone 36 -> 33 kg
  // against a 172R's ~28)
  fusAftFloors: { alloy: [0.2, 0.3], carbon: [0.2, 0.3], glass: [0.2, 0.3] },
  // G445.8: the engine INSTALLATION as a fraction of the dry mass — the
  // mount, the baffles, the oil, the hoses and the engine controls
  // (60_gen_spec engInstallM). NOT the cowl and NOT the exhaust: the outfit
  // row bills those from their own geometry and power (61_gen_frame cowlM,
  // exhM, on the firewall frame) — 0.20 had counted them twice. A 172R's
  // IO-360 (133 kg dry): mount 5 + baffles 3 + oil 7 + hoses/controls 3 =
  // 18 kg, 0.13; a Cub's A-65 (77): 3 + 1.5 + 3.5 + 1.5 = 9.5, 0.12. A
  // two-stroke has no sump and a light mount; a turbine's oil and mount
  // weigh less against its core; an electric motor's controller cabling.
  engInstallK: { four: 0.13, two: 0.08, turbine: 0.10, electric: 0.06 },
  // ...and WHERE the foot goes, as a fraction of the way from the engine to
  // the front spar: 1 = under the front spar. Measured on the twin (engines
  // 0.65 m ahead of the spar), foot at 0 / 0.5 / 0.75 / 1 / 1.25 / 1.5:
  // 13.3 / 8.2 / 6.7 / 6.7 / 9.3 / 15.0 mm. Under the engine every leg back
  // to the spar is shallow; past the spar the post is. The spar is the
  // stiff point of the wing, and the foot stands on it.
  mountFootAt: 1.0,
  // G2361 (DMG-MOUNTRIG): A NOSE ENGINE'S MOUNT IS A RING AT THE ENGINE'S REAR FACE (61_gen_frame's nose block). The
  // numbers are as recalled, not looked up (A0 to check them against a mount drawing):
  //   mountRing   the ring's station, metres ahead of the firewall: a light-aircraft engine mount is ~0.4 m deep - the
  //               172's dynafocal mount for its O-320 / O-300, the PA-18's conical mount for its O-200 / A-65 class, a
  //               Jodel's for its O-200 / C90; the engine's rear (accessory) face sits on it, ~0.75 m behind the prop
  //               flange (an O-320 is ~29.5 in long, an O-200 ~28.5, an A-65 ~31: flange to the rear face, as recalled)
  //   mountCgGap  the ring stays at least this far aft of the engine's CG (the block's CG inside it), and mountFw this
  //               far ahead of the firewall; a build whose engine CG sits too close to the firewall for both keeps the
  //               old rig (no room for a mount: the lump hangs on the flange pair and the firewall, as before)
  //   mountTubeA  the bearer's section, 4130 tube: 1.000 x 0.049 in (94.5 mm2) on an engine over mountTubeHeavy kg
  //               installed (the 172's dynafocal mount, as recalled), 0.875 x 0.035 (59.6 mm2) under it (the Cub's and
  //               the Jodel's conical mounts, as recalled)
  //   mountIsoA   an isolator's own break section: the AN7 (7/16 in) through-bolt's shank, 0.150 in2 (97.0 mm2), 4130
  //               class - the rubber cup carries the load to its snubbing washer and the bolt is what lets go
  //   mountCaseA  the engine's own case between its rear face, its CG and the flange (the crankcase, cast aluminium,
  //               ~6 mm wall round ~1.2 m of girth, as its steel equivalent): one rigid body - it never yields
  mountRing: 0.40, mountCgGap: 0.10, mountFw: 0.10,
  mountTubeA: { heavy: 9.45e-5, light: 5.96e-5 }, mountTubeHeavy: 120,
  mountIsoA: 9.70e-5, mountCaseA: 4.0e-3,
  //   mountTubeG  a nose engine on an aeroplane with several: each bearer holds this many times the engine's weight (the
  //               worst one carries 2.7 of them as a DC-3 settles on its wheels)
  mountTubeG: 10,
  // WING STIFFNESS CORRECTION (2026-08-11, GATE FLEX). The wing class is x19
  // softer than the structure the MASS MODEL already pays for: lin.wing
  // 0.62 kg/m over rho 7850 is 0.79 cm2 of cap, and E*A/L at a 1.7 m bay is
  // 9.5e6 N/m against the 5.0e5 in the material row. This takes 4 of those 19
  // back. It is a CORRECTION, not a buff — no extra mass, because the aeroplane
  // was already carrying a cap it was not getting the stiffness of.
  //
  // The strut fan hid this everywhere except on a cantilever, which has no
  // lever arm to hide behind: measured, the cantilever preset flew at 14.90 %/g
  // with its tip 12.64% of semispan up in LEVEL FLIGHT — twice a glass
  // sailplane, one click in the panel.
  //
  // WHY 4, and why not more. Measured (static bend % under 2 kN distributed,
  // and the substeps genSubsteps then demands, strut/cantilever):
  //     x1  1.00 / 6.48   24/28      x4  0.30 / 1.61   45/55
  //     x2  0.52 / 3.25   32/39      x8  0.19 / 0.76   63/78
  //   full E*A/L per member: 0.12 / 0.18 but 200/200 — AT THE CAP, dead.
  // Substeps are gate time (GATE GEN flies eleven circuits), so this is a
  // straight trade of realism against the battery, and x4 is where it lands:
  // the STRUT wing — the default, and what most builds are — comes out at
  // ~0.54 %/g, inside the real 0.3-1 band, for 1.9x the solver cost. The
  // cantilever lands ~2.9 %/g, still ~3x real but a 5x improvement on 14.90.
  // x8 would put the cantilever near-real at 2.7x the solver cost; take it if
  // the battery budget ever allows.
  // ALSO MEASURED AND REJECTED: stiffening only the spanwise cap chords, on the
  // theory that the short ribs were driving omega. They are not — chord-only x8
  // buys bend 1.50 for 56/69 substeps where uniform x4 buys 1.61 for 45/55, and
  // it leaves torsion untouched (2.21 vs 0.59). Uniform is strictly better.
  wingK: 4.0,
  // THE TAIL'S OWN CLASS (TAIL CHANTIER 2 P4, ruling (q)): the stab's and
  // fin's trusses are class 'tail' — the SURFACE material's wing row (k, c,
  // lin), the way the wing is what the wing is built of — at this gain, the
  // wing's own until GATE FLEX measures the tail against a beam of its own
  // (the wing's 4.0 was measured; the tail's is the wing's idiom, said, not
  // tuned). The stab's front spar sits at 15 % chord; the rear spar is the
  // HINGE, wherever the drawn control puts it.
  tailK: 4.0,
  tailSparFront: 0.15,
  // THE FIN'S END-PLATE (P5, ruling (n)): the effective aspect ratio gain
  // the tailplane lends the fin at its root, by tail type (Raymer's
  // figures); a V-tail has no fin to plate
  finEndPlate: { conv: 1.55, cruci: 1.4, t: 1.7, v: 1.0 },
  // WS-503 follow-up (24 Dec, the user: "The stabs can be moved freely and the config should deduce it from their
  // position, not require to choose"): THE TAIL TYPE IS READ OFF WHERE THE STAB SITS (genStabType below), on the
  // join's measured tail.stabH = (stab - tail cone mid) / (fin top - cone mid). cruci: the 68 stored cards split
  // cleanly - every stab seated on its cone measures 0.10-0.224, the Super Petrel 0.287-0.298 (the user's photos
  // ~0.27). t: the stab at the fin's top. (62_gen_aero's own end-plate bands, 0.3 / 0.8, are not this yet.)
  stabType: { cruci: 0.25, t: 0.8 },
  // THE TAIL'S SECTION, as a fraction of the wing row's (lin, k and c all
  // scale with it — k and c by the same factor as the mass, the way a
  // smaller tube of the same wall is stiffer and heavier in proportion): a
  // stab spar is 3/4" × 0.035" where a wing spar is 1-1/8" — about half the
  // metal. A judgement against one number: a J-3's tail group weighs 30-35
  // lb (14-16 kg) with its fabric, and at 0.25 the archetypes' prism tails
  // bill 16-20 kg with their brace wires where the three-node tail billed
  // 10.7 (its skin and eleven members — the structure was never there);
  // 0.35 read 24 kg and cost the fleet 3-4 % of static margin (P5's
  // measurement). The tail members' k follows.
  // G461 (the 172's neutral point, the aero item): the body's Munk moment,
  // 2 q (k2 - k1) Vol per radian, with (k2 - k1) (~0.9 at fineness 6-8) and
  // Multhopp's correction for the wing's up/downwash folded into one factor
  // (30_solver, on the two fuselage blobs). Measured: 172 NP 65 -> 59 %,
  // Cub 44 -> 41, Jodel 36 -> 33 (their hand calculations 51 / 40 / 33-38).
  bodyMunkK: 0.75,
  // ...and the stab's dynamic pressure behind the body, 0.9 (a
  // conventional tail; the propwash is in its local wind already)
  tailEta: 0.9,
  tailSection: 0.20,
  // G461: the tail's k and c FOLLOW a stressed-skin row's mass share
  // (tail.section) — "stiffness follows mass", the rule the whole lattice
  // keeps: 0 = in full (the alloy stock 145 -> 102 substeps, carbon 180 ->
  // 128, the same reads as before the tail rate landed), 1 = k keeps the
  // 0.20 share whatever the mass does (see 61_gen_frame)
  tailSectionK: 0,
  // G457: no fuselage or tail node lighter than this (61_gen_frame re-lumps
  // each section's own mass toward its light nodes; the total and the
  // station stay). A stab tip's bow, rib and tape, a tail post's fittings
  // weigh this much; the integrator was sized by 0.09-0.12 kg tips and
  // posts against their class's k once the paint left them.
  lumpMin: 0.25,   // G445.7: 16-20 kg read against the J-3's 14-16; 0.20 lands there
  // the prism's depth (the third chord under the stab, the pair either side
  // of the fin) as a fraction of the local chord — the WING's own box depth
  // (sparBoxDepth), because a lattice of constant-k members is stiff out of
  // its plane by its depth squared and nothing else: at a tail's real 8 %
  // thickness the first cut's fin swayed its whole height under its side
  // load. A modelling depth, said as one.
  tailBoxDepth: 0.13,
  // WS-536 THE TAIL'S FRAME (the user 23 Dec ~20:05: "many tails were badly designed ... fix at the source"; the sizing
  // table's at-cap rows are all tail fittings): a real fin's spars run into the fuselage and bolt to a FRAME, its root
  // couple reacted across the fuselage's own width and height; the lattice's fin root (a diamond +-tailBoxDepth/2 of the
  // chord wide) tied to the post's two centreline nodes and the last ring's TOP pair carried it across the fin's own
  // thickness. 1: each fin root node also ties to the last ring's BOTTOM pair, each stab root node to the other side's
  // pair too (both sides of the frame, top and bottom). 0 = every tail as before, to the bit (MEASURING, Deform 23 Dec)
  tailRootFrame: 0,
  // ...a tie shorter than this (m) is not made (MEASURING, Deform 23 Dec: the LS4's fin sits ON the ring - its ties 0.12-0.17 m
  // of stiff glass - and its elevator cases stop converging; 0 = every tie)
  tailRootFrameMinL: 0,
  sparRear:    0.65,   // rear spar. A two-spar wing is 15/65 because that is
                       // where the spars go — NOT, as it was, wherever the
                       // cabin frames happen to be. That coupling is exactly
                       // what made the wing unmovable.
  // PROP TIP TO GROUND, in the LEVEL attitude — which is the right attitude to
  // measure a taildragger in, because the critical moment is the take-off roll
  // with the tail already up, not the three-point stand where the nose is high
  // and the disc is well clear.
  //
  // It was 0.40 m, which is a Cub's actual 0.42 rounded down: what a real
  // aeroplane HAS, not what it is allowed. FAR 23.925 asks for nine inches on a
  // taildragger and seven on a nosewheel, with the tyres flat and the strut
  // deflated, and 0.40 is nearly double that — so it was buying a long leg
  // nobody asked for and standing the aeroplane on stilts. These are the
  // certificated minima instead, and the builder gets the rest of the range.
  //
  // The reason it errs high at all is still true and still worth reading: a leg
  // the player shortened into a prop strike is not a bad aeroplane, it is a
  // broken one on the first landing. So it is a MINIMUM, it still beats legDrop,
  // and gear.yBoundBy still says which bound applied.
  propClear:      0.229,  // taildragger, FAR 23.925 (nine inches)
  propClearNose:  0.178,  // nosewheel, FAR 23.925 (seven inches)
  // Zero-thrust speed as a multiple of power/static-thrust. See GEN_PROP_PITCH
  // for why this is one constant and not a table.
  //
  // G158 — THIS CONSTANT IS THE PROPELLER'S PEAK EFFICIENCY, and until now it
  // was 42 %. The law is `T = Tstatic - kV2 V^2` with `V0 = propV0K P /
  // Tstatic`, so `Tstatic * V0 = propV0K * P` is a CONSTANT: thrust power
  // `T*V` peaks at `V = V0/sqrt(3)` with
  //
  //     P_prop_max = Tstatic * V0 * 2/(3 sqrt 3) = 0.3849 * propV0K * P
  //
  // At 1.10 that is 42.3 % of shaft power — for every generated aeroplane,
  // whatever its engine, diameter, blade count, material or pitch. A finer
  // prop raises Tstatic and lowers V0 by exactly as much: the pitch trade is
  // real INSIDE the budget, and the budget never moved. A real fixed-pitch
  // wooden propeller peaks near 75 %, so five eighths of every engine in the
  // garage was being thrown away in this one line.
  //
  // 1.10 came from fitting the A-65 + Sensenich 74CK row, which at 42.0 % is
  // the WORST row in POWERPLANTS — the hand-fitted rows the fleet actually
  // flies on sit at 52-86 % (io360 85 %, o200 86 %, r1830 67 %). So the
  // constant reproduced the single outlier and then handed it to the whole
  // garage.
  //
  // WHY IT SURVIVED: the A-65 row's own Tstatic had been fitted so the J-3
  // fiche would reproduce the published 433 fpm — but that fiche billed
  // 265 kg for an airframe whose real empty weight is 345 kg, and 450 fpm is
  // a GROSS-weight figure. A 23 %-light aeroplane on a 40 %-weak propeller
  // reproduces the book, and neither error is visible at that one point. Flown
  // at the real 550 kg the same fiche climbed 0.78 m/s against a published
  // 2.29. See futureDesigns/PROP-THRUST-2026-09-02.md; the airframe mass is
  // fixed in the same chantier, because the two errors cancel and only move
  // together.
  //
  // 1.95 IS TWO INDEPENDENT ANCHORS AGREEING. Peak efficiency 0.3849 x 1.95 =
  // 75.1 %, which is what a real fixed-pitch propeller reaches; and it is what
  // makes the J-3's own geometry climb the published 450 fpm at the published
  // 550 kg on a static thrust (1202 N) that is inside the published 250-280
  // lbf band for an A-65 on a Sensenich 74. Neither number was fitted to the
  // other.
  propV0K:     1.95,
  // Minimum drop from the fuselage underside to the axle. This is rule 5, not
  // tidiness: a near-horizontal gear leg has almost no vertical stiffness no
  // matter what k it is given, so a short undercarriage squats onto its belly
  // and no amount of suspension tuning saves it. It also subsumes belly
  // clearance, being the stronger of the two constraints in every case.
  // DEFAULT only since G4.6 — spec.gear.legDrop overrides it, which is the
  // "mains" half of the split suspension height.
  // 0.35 UNTIL G8, AND IT HAD NEVER ONCE BOUND. propClear was 0.40 m and always
  // won, so this number — the one that is actually SUPPOSED to own leg length —
  // was never the constraint and was never validated. Dropping propClear to the
  // certificated minimum exposed it, and 0.35 turned out to be nowhere near
  // enough: GATE GEN failed on four undercarriage checks at once and GATE FLEX
  // called the gear a mechanism.
  //
  // MEASURED, sweeping legDrop with propClear at 0.229: the softest suspension
  // the panel offers stops standing below 0.64 m and rests on its tailwheel,
  // and some powerplants stop standing below 0.58. 0.66 is 0.64 with enough
  // headroom not to sit on the cliff. The aeroplane still ends up 0.12 m lower
  // than it was, because the leg now sets ride height and prop clearance is
  // only the floor beneath it — which is the right way round, and lets a
  // builder who WANTS the blades closer lower this and be allowed to, until
  // the prop stops them.
  legDrop:     0.66,
  // Tailwheel leg length below the tailpost foot. The three-point deck angle
  // is DERIVED from this, not the other way round: a real tailwheel spring has
  // a length, and the attitude is what falls out of it. (Fixing the deck angle
  // instead pushes the tailwheel up into the tailpost as the tail arm grows,
  // and the tailpost then drags — measured, parked clearance halved.)
  // Also a DEFAULT since G4.6: spec.gear.twLeg overrides it, and does the same
  // job for a nosewheel, where it replaces the trikeDeck derivation below.
  twLeg:       0.23,   // m (Cub: TPB 0.25, TW axle 0.02)
  // TRICYCLE: the fraction of the weight the nosewheel carries on the ground.
  // The textbook figure for a rigid aeroplane is 8-15%; this is 0.25, because
  // the fleet's only tricycle — the C172 fiche — sits at 26%, and because a
  // soft-body airframe on a long nose leg needs the margin. Measured: at 0.12
  // and 0.18 the aeroplane rocked back until the TAILPOST touched and sat there
  // on mains-plus-tail with the nosewheel in the air; from 0.24 it stands on
  // all three. The rest attitude is a touch nose-up — a trike that sits
  // nose-down wheelbarrows on the landing roll.
  noseLoad:    0.25,
  trikeDeck:   1.2,    // deg nose-up at rest
  deckMin:     8.0, deckMax: 15.0,   // deg, reported and gated
  gearRake:    16.0,   // deg, CG to main axle from vertical (nose-over guard)
  trackRatio:  1.23,   // main track / CG height above ground
  washSpread:  1.12,   // propwash effective radius / prop radius (Cub-fitted)
  stabWash:    0.60,   // fraction of propwash seen by the stab / fin
  finWash:     1.00,
  // THE DESIGN GROSS'S OWN NUMBERS (PERF STUDY chantier 1, 2026-09-15):
  // what the frame adds to the empty structure to know the load it is
  // built for — every seat filled, the tanks full, the baggage, a freight
  // bay at its capacity — whatever is aboard today.
  occupantKg:  80,     // one keeper for the 80 the cabin billed per person
  cargoKgM3:   120,    // a light aeroplane's freight bay, at its density limit (600 kg cap)
  cargoKgMax:  600,
  // WHEELS BY SIZE (the audit's arc 7): tyre, rim, bearings and a brake, by
  // the wheel's radius. A 5.00-5 (R 0.18) is 2.7 kg, an 8.00-6 (0.26) 6.7,
  // a 26" bush tyre (0.33) 12, a 4" microlight wheel (0.13) 1.2 — the
  // exponent sits between area and volume. The stock Cub (R 0.20 / 0.10)
  // reproduces the 3.5 / 2.0 literals it had.
  // BUSH-WHEELS (the user 9 Nov: "we need big bush wheels that work"): a low-pressure BALLOON carcass (the cage's whProfile
  // 1, tundra) is light for its size - a thin carcass on a small hub: an Aero Classic / Airstreak 26" (R 0.33) tyre ~5 kg,
  // with its tube and a 6" wheel ~8 kg; a 31" bushwheel assembly (R 0.39) ~9-10 kg (makers' listings, as recalled). Its own
  // law, R^1.6 off the same 3.5 kg anchor: 7.8 / 10.2 kg (the standard carcass's R^2.5 billed 12.2 / 18.6)
  wheelKg:     (R, prof) => 3.5 * CORE_MATH.pow(Math.max(0.03, R) / 0.20, prof === 1 ? 1.6 : 2.5),
  wheelTwKg:   R => 2.0 * CORE_MATH.pow(Math.max(0.03, R) / 0.10, 1.5),
  // MONOWHEEL (the user, 11 Nov, the Archaeopteryx's main: "for gliders, we need to allow super light wheels"): THE
  // BICYCLE WHEEL (the cage's whProfile 3) - a wire-spoked rim, a narrow tube tyre and a small hub: a 16" wheel (R 0.25)
  // with its tyre and tube ~1.3 kg (a 20" ~1.6), INFERRED from bicycle catalogue weights; no brake drum of its own
  wheelCycleKg: R => 1.3 * CORE_MATH.pow(Math.max(0.03, R) / 0.25, 1.5),
  // THE ULTRALIGHT MONOWHEEL (WEIGHT STUDY L6, the user 12 Nov: "the gear has been specifically developed for that plane
  // ... give it the weight you want, provided it remains something unique as a gear type ... it's really like a
  // bicycle wheel. It's like an ultralight wheel"): gear.ul, on a monowheel only - the bicycle wheel (wheelCycleKg) in a
  // sprung fork that bolts to the pod's hard points, the pod's box carrying it. Its members (the fork, its legs and
  // braces in the lattice) are the gear row's at linK of their section and mass (a bicycle fork ~0.6 kg against a
  // light aeroplane's spring leg ~3 kg; INFERRED), their springs as built (the ground handling is the card's); and it
  // is BUILT FOR A WEIGHT as the D-tube and the soft shell: certified as if its aeroplane weighed buildKg (66_gen_cert),
  // so on anything heavier it folds where it lands. Its NOSE SKID (the third unit as a skid ahead, twMode 'skid') is its
  // own too: a rubber-sprung shoe on a short leaf, skidKg (a glider's nose skid ~0.3-0.5 kg, INFERRED) - not the
  // tailwheel assembly's law the tricycle branch bills a skid by (2.0 kg at R 0.10). A FAIRED one (twFairing) is its
  // fairing: the moulded nose shell with a rubber shoe bonded under it - the shell's mass (the fairing row) and no more
  // (the user, 13 Nov: "for real this is almost just the fairing")
  // ...and ITS RETRACTION (the user, 13 Nov: "a tiny retraction mechanism, weighing almost nothing ... billed as ultra
  // light too, no need for a user choice"): a glider's - the pilot's lever, a push rod to an over-centre link, a gas strut,
  // two doors on hinges and springs - retractKg on the axle (not GEN_RULES.retractKg's powered kit, 12 kg at the least),
  // retractPrice; the tail wheel stays down. INFERRED: a 15 m sailplane's gear retraction weighs well under a kilogram
  // (retractKg 0.6 -> 2.0, 15 Nov, the user: "what about our wheel retraction system? Is this billed accurately?" - 0.6
  //  counted the lever alone: a Standard Class's manual retraction is the steel swing frame the fork hangs in, the
  //  over-centre link, the handle and its push-rod down the cockpit, the gas strut, the two doors and their springs and
  //  the well's own moulded box - INFERRED ~2 kg, the wheel and its fork apart)
  ulGear: { linK: 0.3, buildKg: 250, skidKg: 0.4, retractKg: 2.0, retractPrice: 600 },
  // AIRBRAKES (the user, 15 Nov, the LS4: "We can model airbrakes, along with their dashboard control"): a sailplane's
  // Schempp-Hirth plates - a pair of boxes in the wing behind the spar, each a plate that rises out of the upper skin
  // on a parallelogram when the blue handle is pulled. Unlike a flap (which cambers the section: more lift at a given
  // speed, a lower stall, some drag) a brake SPOILS the lift behind it and stands a plate in the stream: a steeper
  // glide at the same speed, the approach's path control, and a speed limiter in a dive. wings[0].airbrake {z0, z1: the
  // span's fractions of the semispan, h: the plate's height over the local chord}. On the strips it covers (62_gen_aero
  // `ab`), at the handle's e (ctl.airbrake 0..1): Cl x (1 - spoil e), Cd + cdPlate x h x e (a plate across the flow,
  // Cd ~1.2 on its frontal height - Hoerner). INFERRED: spoil 0.6 (the wake behind a full-out brake carries ~40 % of
  // the clean lift); a Standard Class's pair at 1.2 m each, 0.2 c high takes the glide from ~40 to ~8 (the LS4 manual's
  // approach with full brakes, as recalled ~7-9). kgPerM / pricePerM a side, per metre of box (the cassette, two plates'
  // linkage, the springs, the cover strips: ~1.4 kg a metre)
  // cdPlate 1.2 -> 2.0 (PHYSICS-AUDIT 1d, 23 Nov 2026; GATE SAILPLANE B). At 1.2 the LS4-alike's pair added 245-250 N
  // at 28 m/s: under 10:1 only while its clean glide was 19.5 (a clean drag of 247 N). The plan's span efficiency
  // (step 1) put the clean glide at 24.5 (197 N; the book's is ~38 there) and the same plates left it at 10.9 - further
  // from the 7-9 above, not nearer. 1.2 is a plate in the free stream; this one stands on the wing's upper surface at
  // mid chord, where the air runs ~1.25 x the flight speed at a glide's lift (1.5-1.6 x the pressure), and its wake
  // takes the pressure recovery of the section behind it. INFERRED 2.0: 8.2:1 at 28 m/s, 9.2 at 25, 6.5 at 33.
  airbrake: { spoil: 0.6, cdPlate: 2.0, kgPerM: 1.4, pricePerM: 900, z: [0.12, 0.92], h: [0.05, 0.35] },
  // THE TOW HOOK (A0 for the user, 13 Nov: "a tow hook (nose or CG release, as real gliders have) ... with its mass, and make
  // the TOW-LAUNCH car tow use it"): gear.towHook 'nose' | 'cg' (the gear page's towHook). A NOSE release (Tost E 85
  // class: aerotow - the line pulls from ahead, the glider stays in line behind the tug) at the nose's keel; a CG release
  // (Tost Europa G 88 class: winch and auto-tow - the pull near the CG lets the glider rotate into the climb, and it
  // back-releases itself when overrun) `ahead` of the main wheel on the belly. kg / price per release INFERRED (as
  // recalled: ~0.4 / ~0.6 kg with the ring and the cable). 61_gen_frame builds the hook's node on the hard structure and
  // names it refs.towHook - what TOW-LAUNCH's line (src/vehicle/tow.js makeTowLine, `o.hook`) pulls on
  towHook: { nose: { kg: 0.4, price: 450 }, cg: { kg: 0.6, ahead: 0.25, price: 650 } },
  // GLIDERS (WS-524, A0 for the user 22 Dec: "a glider broken by our own over-strong pull is our bug"): THE GLIDER'S OWN LINE
  // FORCE (gear.towLineDaN, the gear page's towLine row, daN; absent = the launch's own default): the pull the car's driver
  // and the winch hold (src/vehicle/tow.js towPlan, winch.js), and the WEAK LINK chosen for it - weakK x the figure (the
  // pull plus the snatch of a take-up; ours, not a rule read anywhere). The Archaeopteryx's maker: 80 daN, the ideal
  // line force of its car tow and winch (tools/ref_match/refs/archaeopteryx_bp.json sources)
  // weakDefault (GLIDERS WS-524 with * Deform, 23 Dec): the weak link of a launch with NO card line force - the car tow's
  // and the aerotow's 6 kN, the winch's 1.6 x the glider's weight; the sim (tow.js, winch.js) and the certificate's hook
  // cases (66_gen_cert) read this one rule
  // THE MAKER'S CURVE (GLIDERS WS-524, A0 23 Dec): the pitch row's 'maker' value flies the engine row's one quoted point
  // (prop.maker { V m/s, T N }) instead of the synthesis - the curve T = Tstatic - kV2 V^2 through it, Tstatic the
  // generator's law (Tstatic x V0 = propV0K x P) through the point, BOUNDED by momentum theory on the DRAWN disc at a figure
  // of merit fmMax (A0: never a static the disc cannot make). Absent: the synthesis, as before
  // etaMax: the curve's thrust power never past etaMax x the shaft's (A0 23 Dec: a small folding propeller's ~80 %; the
  // quadratic through the point with the bounded static peaked at 87 %)
  propMaker: { fmMax: 0.75, etaMax: 0.80 },
  towLine: { minDaN: 20, maxDaN: 1000, weakK: 2, weakDefault: { tow: 6000, winchW: 1.6 } },
  // GLIDERS (WS-524, Deform 22 Dec): THE ROOT SPAR CAPS - wings[0].sparCap (x) multiplies the SECTION (the damage layer's A:
  // the strength) and the mass (the laminate added is billed) of the first plane's wing members; k stays the class's (the
  // load share does not move). Two shares (Deform's bench on the LS4's own caps, deform-w4-ls4e): the SPANWISE members
  // (|dz| >= spanwise x L) x flat to eta 'flat' (the root bending held by the chords to a quarter span: 303 at the root
  // and 174 at eta 0.2 bind alike), then 1 + (x - 1)(1 - eta')^2 to the tip; the ROOT BOX (its chordwise bonds and webs,
  // eta < boxEta) 1 + boxK (x - 1) (207 / 116, WF-WR: x 1.3 at x 2.65). eta = the member's middle over the semispan.
  // Absent = every build bit for bit
  sparCap: { max: 4, spanwise: 0.7, flat: 0.25, boxEta: 0.1, boxK: 0.3 / 1.65 },
  // GLIDERS (WS-558, A0 23 Dec): A LAMINAR SECTION - wings[].laminar (1) prices the section's profile drag as a sailplane's
  // laminar aerofoil (Wortmann FX 61-163 / FX 67-K-150 / FX 67-K-170, HQ-17 class at Re 1-2 M: cd ~0.0050-0.0060 in the
  // bucket, Althaus & Wortmann's Stuttgarter Profilkatalog I; Thomas, Fundamentals of Sailplane Design ch. 4) instead of
  // the turbulent NACA 4-digit law (62_gen_aero genPolar: 0.0055 + 0.018 t): Cd0 = base + kt x t + the finish's own, and
  // outside its low-drag bucket (the section lift lo..hi) the drag climbs back as k x (the lift past the edge)^2 (30_solver
  // polar: at 0.3 past it the turbulent section's figure again). ABSENT (0) = every build bit for bit
  laminar: { base: 0.0030, kt: 0.014, lo: 0.20, hi: 1.20, k: 0.030 },
  // WATER TANKS (the user, 15 Nov: "remove the ballast option and replace with the tanks ... We need to be able to put
  // tanks, and fill them with water ... they will have a release mechanism, and a particle animation when it releases
  // (water shower). There will be a release point, by default a simple downwards opening"): spec.water.vessels, the
  // fuel tank's list again (a bay, a capacity in litres, a station and a level) plus `fill` (0..1, the garage's). The
  // vessel is GEN_VESSELS.waterPoly, the contents GEN_WATER; the OUTLET is a round hole `outletD` m across in the tank's
  // floor, straight down through the skin (not cut yet: the garage checks the run is clear - "little checks regarding
  // collision"), emptying by Torricelli: Q = Cd x A x sqrt(2 g head), `head` the water's mean height over it. maxL a
  // ceiling a tank. INFERRED: a 40 mm dump valve, Cd 0.6 (a sharp-edged hole), a 0.25 m head -> ~1.6 L/s
  water: { maxL: 400, outletD: 0.04, Cd: 0.6, head: 0.25 },
  // RETRACT-1: THE RETRACTION KIT by the design gross - the actuators, the pack, the locks, the beefier trunnions. The real
  // pairs (RETRACT-STUDY §1.9): a 177 to a 177RG +66 kg (a bigger engine in it), a 172 to a 172RG ~+80 kg (engine and
  // prop in it), the gear itself 2.5-5 % of the gross; 3.5 % of the gross, 12 kg at the least. [TUNE] on a reference retract
  retractKg:   gross => Math.max(12, 0.035 * (gross || 0)),
  // WILGA-GEAR: THE TRAILING-LINK LEG (GEAR_LEVER, 62c). The reference geometry is the PZL-104 Wilga 80's, measured off the
  // Aerofly FS4 Wilga 80 (K. Kaniewski; 3D R. Pearsons: its pivot, axle and strut eyes - the study's §2, [A1]) and held
  // against the EASA TCDS (prop 2650 mm), the published track and wheelbase and the 500 x 200 tyre; the strut's charge
  // and its orifice are DERIVED by the study's §4 rules (the maintenance manual's figures are not public). Frame axes
  // (x aft, y up, q outboard), metres and degrees, the axle at the origin and the strut at FULL EXTENSION:
  //   arm       pivot to axle (0.400, measured)                 ang   the arm below horizontal at full extension (62)
  //   comp      the arm below horizontal at full stroke (12)     hornK / hornDeg  the strut's lower eye on the arm:
  //             0.959 of the arm from the pivot, 12.3 deg above the arm's line (measured)
  //   qPiv / qHorn  the pivot's centre and the horn inboard of the axle (0.268 / 0.173, measured: the arm runs inside the
  //             wheel)            w   the pivot bearing's half-width (0.06)
  //   top       the strut's upper eye up the leg from the pivot (0.18, DERIVED: the measured eye toggles the strut 50 mm
  //             in; this keeps the measured horn and a working 115 mm stroke)
  //   legDir    the leg's direction up from the pivot (aft, up, inboard) when nothing drew it (DERIVED from the photos)
  //   dSt       the static deflection at the design gross, the CHARGE (0.070 m of wheel travel: DERIVED, §4.2)
  //   dPiston   the strut's piston (0.045, from the photographs against the 200 mm tyre); rp, n, p2k, nFull, cd, nLim,
  //             rb, zl, ff, vf, stopK: gearOleoDesign's rules (§4)
  //   kgArm / kgStrut / kgLeg  the forged arm with its pivot and bearings, the strut, the upper leg's fittings (DERIVED:
  //             the study's §6, inside the 4-6 % of gross a fixed gear weighs)
  //   kMul / cMul  the leg's and the arm's members at kMul x the gear class's k and cMul x its damper: steel
  //             structure, not a spring (the strut is the spring and its orifice the damper)
  lever: { arm: 0.400, ang: 62, comp: 12, hornK: 0.959, hornDeg: 12.3, qPiv: 0.268, qHorn: 0.173, w: 0.06, top: 0.18,
           legDir: [0.640, 0.577, -0.514], dSt: 0.070, dPiston: 0.045, rp: 3.0, n: 1.3, p2k: 2.2, nFull: 3.0, cd: 0.5,
           nLim: 2.67, rb: 4, zl: 0.15, ff: 0.05, vf: 0.005, stopK: 3, kgArm: 4.5, kgStrut: 3.2, kgLeg: 2.5, kMul: 20, cMul: 0.1 },
  // THE BOX'S WEBS ON A SKINNED WING (chantier 1, see 61_gen_frame's
  // bracing section): the fraction of the cap's linear density a web, rib
  // post or shear diagonal of the torsion-box lattice bills when the
  // material's cover is the load-bearing skin. The stiffness is the
  // member's own either way.
  boxWebK:     0.30,
  // BIPLANE-SIZING (2026-11-09, 61_gen_frame buildPlane): a wired plane's spar caps bill their braced moment over a
  // Cub-like strut monoplane's, ^2/3, held in [0.35, 1]. Its cantilever box on a cloth wing may bill a fraction of its
  // density (trussBoxK) - MEASURED and left at 1: the box at 0.10 put the Tiger Moth at -10 % and the PT-17 at -25 %
  // against their books (0.30: -5 / -19), where at 1 with the spar relief they read 520 kg (book 506-535) and 831 (876):
  // the box's density stands in for what the lattice bills nowhere else on a wired wing - the deep spars' webs, the
  // compression ribs, the strut and wire fittings. The Camel's surplus (+31 %) is its own (a 1917 fighter's
  // featherweight build: no construction row for it yet). reports/evidence/MASS-SCALE-2026-11-09/biplane_sweep.txt
  trussSparK:  [0.35, 1],
  trussBoxK:   1,
  // HEAT-NET (H1, * Engines · heat, 22 Dec 2026; plans/HEAT-SYSTEM-REVAMP-2026-12-22.md): the cowl as an AIR NETWORK
  // (62_gen_aero genHeatSolve / genHeatField / genHeatOpenings, GEN_COOL.net). OFF: the series law as it was, bit for
  // bit; on only after the impact table has gone to the user. DECISIVE: the network decides the certificate - OFF until
  // the plane roster is validated (the user, 23 Dec: "advisory only for now, with the new model. I don't want to roughly
  // add many intakes. We'll do that proper once we validate the plane roster")
  heatNet:     false,
  // ADVISORY (23 Dec): with heatNet off, genCooling also solves the network and hangs its verdict on the answer
  // (C.advice: margin, what limits, the hint; genCoolRows' cool.climb row carries it as row.advice) - it never moves a
  // level, a value, a margin, a drag or a certificate (GATE HEATNET ADVISORY); the join measures the ring and band for it
  heatAdvice:  true,
};

// WS-503 follow-up (24 Dec, the user: "The stabs can be moved freely and the config should deduce it from their
// position, not require to choose"): THE ONE DEDUCTION of the ordinary tail's type from the stab's position - 't' on
// the fin-tip seat (the cage's stMount 2) or at and above GEN_RULES.stabType.t, 'cruci' at and above .cruci, else
// 'conv'; null when nothing says (no finite stabH and not on the fin tip). READ ONLY: a label the garage shows, never
// written into a card (spec.tail.type keeps 'conventional' / 'v' / 'twinBoom'). A V or twin booms are the caller's.
function genStabType(stabH, seat) {
  const R = GEN_RULES.stabType;
  if (seat === 2) return 't';
  if (typeof stabH !== 'number' || !isFinite(stabH)) return null;
  return stabH >= R.t ? 't' : stabH >= R.cruci ? 'cruci' : 'conv';
}

// SECTIONS (G3). The spec is organised the way the aeroplane is, and the way
// the editor presents it: one block per component, each with its discrete
// options, its values, and its own `place` offsets. Multiplicity is an ARRAY
// only where it is real — `wings` (monoplane or biplane) and `engines` — so the
// rest stays a named block and the diff stays legible.
//
// `genNormaliseSpec` accepts the old flat shape as well, and `resolveSpec`
// republishes the flat aliases the generator reads, so 61-64 are untouched by
// the reshape. Those aliases retire as each consumer moves to sections.
// 4: the cabin gained its glazing surface — `cabin.glazing`, `cabin.canopy`,
// `cabin.panel`, `cabin.pilot`, the seat offsets — plus `fuselage.tailY`,
// `paint.regX` and `wings[].centre`.
// G274: THE CENTRE SECTION'S CONSTRUCTIONS, in the editor row's order (a saved
// index 0..3 keeps its meaning). The strip and cover factor is what each
// leaves of the root bay's skin: the two half cuts keep 62 % of the chord,
// 'removed' none — the frame's carry-through members stay in every case.
const GEN_CENTRE_KEYS = ['solid', 'glass', 'open', 'cutout', 'foreCut', 'topGlass', 'topFuselage', 'removed'];
const GEN_CENTRE_SKIN = { solid: 1, glass: 1, open: 1, cutout: 0.62, foreCut: 0.62,
                          topGlass: 1, topFuselage: 1, removed: 0 };
function genCentreSkin(c) { return GEN_CENTRE_SKIN[c] == null ? 1 : GEN_CENTRE_SKIN[c]; }
// 5: `cage` — the template-cage fuselage design (see the field).
//
// ONE THING READS THIS NUMBER: `genMigrateSpec` below walks a spec from its
// own `v` to here through GEN_MIGRATORS, one step per version. Everything else
// still holds: `genNormaliseSpec` defaults every missing field from
// GEN_DEFAULT, a field left `null` stays null and keeps being derived, so an
// older spec loads correctly without being told what it is — which is why the
// migrator table is EMPTY today. Do not add a migration that only re-does what
// normalisation already does; a migrator earns its entry only when a field
// changes UNITS, SIGN, or HOME (`fuel.litres` becoming a vessel list is the
// reserved case — the 5 -> 6 bump belongs to the energy arc). The mechanism
// exists BEFORE its first real entry so that entry lands in an exercised,
// gated machine: GATE BUILD injects a throwaway migrator, runs the walk, and
// removes it (G106). Every real entry ships with a frozen save of the
// OUTGOING vintage in tools/fixtures/, which GATE BUILD loads forever.
// v6 (G140): the wing became three stations — wings[0] grew crankChord /
// crankX / tipX (null = derived from sweep/taper exactly as v5 did), the
// cage retired wgSweep, and GEN_MIGRATORS[5] lifts a save's stored angle
// into the offsets. The v5 fixture that proves it: build_v5_swept_*.json.
// v7 -> v8 (G189): on a ROD boom the taper section stopped ADDING its length
// and now lives inside boomLen, so a saved rod build keeps its tube by
// carrying taperLen over into boomLen — GEN_MIGRATORS[7]. The two cage
// defaults it needs are pinned in GEN_MIGRATE_CAGE_DEFAULTS and asserted
// against cageDefaults() by GATE PARTS, because the core cannot read the
// cage's own table.
// v9 -> v10 (PERF STUDY chantier 0, 2026-09-15): the construction tile
// (cage.intCons) reaches fuselage.material through the join, so the row
// changed HOME; GEN_MIGRATORS[9] fills an ABSENT tile from the material the
// save was flying, so only a chosen tile moves an aeroplane. The v9 fixture
// that proves it: build_v9_stock_2026-09-15.json (tile wood, spec tube).
const GEN_SPEC_V = 10;
const GEN_MIGRATE_CAGE_DEFAULTS = { boomLen: 3.983966, taperLen: 0.6 };
// THE PHYSICS VERSION (TAIL CHANTIER 2 P5, ruling (p)). GEN_SPEC_V says what
// a saved FILE means; this says what the SOLVER answers — and a certificate
// (bench.js) is measured under both. Bump it BY HAND when a landed change
// moves the answers the plaque shows for an unchanged spec (an area rule, a
// downwash model, a structure the mass model bills, a polar); never for a
// change that only reads new fields. The bench folds both versions into its
// fingerprint, so a certificate from an older physics loads WITHDRAWN with
// the reason, never valid over a plaque that now disagrees with it.
//   1  2026-09-07, TAIL CHANTIER 2: the measured tail (P1), the tail truss
//      and its mass (P4), the vortex downwash on every build and the fin's
//      end-plate (P5)
//   2  2026-09-08, G235: the tail's tips and the fin's apex are billed their
//      tip bow (0.888 kg on the stock, its CG 8.8 mm aft) and the substep
//      rule's dry floor stopped applying to nodes that carry no fuel, so the
//      integrator runs a different step on every build
//   3  2026-09-11, the panel arc session 2: the instrument fit is ITEMISED
//      (GEN_INSTR / GEN_ELEC / GEN_AVIONICS) — the panel, the electrics and
//      the radios bill their own masses on the firewall ring where one
//      lump did, so every plaque's empty weight moved by a few kilos
//   4  2026-09-15, PERF STUDY chantier 0: the construction tile reaches
//      fuselage.material (mass, stiffness, price, the surfaces' default)
//      and the fairing / airfoil / incidence rows ride the birth spec; a
//      plaque whose tile and material disagreed reads a different aeroplane
//   5  2026-10-06, G2080 ENGINE-TORQUE: the propeller's reaction torque, gyroscopic couple, P-factor and swirl
//      (30_solver propMoments) - the certificate's flown cases run at full power and their engine mount and tail now
//      carry them, so an unchanged spec's certificate moves; the plaque's own numbers (probes, the analytic roll, the
//      stance with the engine stopped) do not
//   6  2026-10-08, G2470 JODEL-PITCH: the Munk body couple's arm along the body (30_solver; it was measured in the world
//      x-y plane, x1/cos(heading) and off near world +-z) - the certificate's flown cases that turn off x move (the Jodel's
//      steps a frame more); the probes along the def's x do not
//   7  2026-11-03, G3800 TAILWHEELS: every taildragger's tail contact flies a law (30_solver twLine) - the steerable
//      wheel's springs in series with its tyre and its breakout past the pawl's arc, the lockable / fixed / skid kinds,
//      a twin boom's wheel a boom - so a certificate's ground cases (the taxi, the roll-out, the drops onto the tail)
//      move; the plaque's probes in the air do not
//   8  (never on master: claimed by ELEC-SYSTEMS and PROP-CLASSES while unmerged; ELEC-SYSTEMS lands inside 9 below)
//   9  2026-11-13, REAL-CANON (L40b; A0: one bump, one certificate re-pin for both):
//      PHYS-SCALE (the REAL-FIGURES study, the user's 8-10 Nov approvals): DRAG-SCALE (a radial's NACA cowl by its length,
//      skin friction at the Reynolds number of bodies over 8 m and chords over 2 m), MASS-SCALE (the gear's own gauge
//      ceiling, 8), BIPLANE-SIZING (a wired plane's spar caps by their braced moment), BUSH-WHEELS (a balloon carcass
//      R^1.6), SLAT-KG (slats 1.2 / slots 0.8 kg/m), UL-WING (the aluminium-tube wing's stand-ins at 0.25) - the mass, the
//      drag and so the certificate of every build they reach move; a light aeroplane none reaches does not.
//      + ELEC-SYSTEMS (the user's ruling "go cable runs, no need of latent"): the wiring harness is billed by its cable runs
//      (genHarnessKg: the starter cable, the charging lead, a run per powered load, the outside lights over the span and
//      the tail arm) where it was 1.2 kg + 0.15 kg per item - every aeroplane with a bus weighs a little more (the Cub
//      +1.7 kg empty, MASS-BUDGET.md)
//  10  2026-11-21, PHYSICS-AUDIT (reports/PHYSICS-AUDIT-2026-11-21.md; the user: "I'm OK with the plan and you may
//      proceed"), its steps 1-4 on one bump:
//      step 1  the span efficiency of a wing of aspect ratio over 6-8 (62_gen_aero genOswald, GEN_DRAG.span): the polar
//              of every such wing moves - its induced drag, its lift slope - and so its plaque and certificate; a wing
//              at or under 6, and a fabric or metal one under 7.9, is as it was to the bit
//      step 2  the bracing wires' drag (GEN_DRAG.wire, genTailBraced): a stressed-skin tailplane no longer pays four
//              brace wires (every alloy and composite build: 0.02-0.07 m2 off its body row), a biplane's flying wires
//              may be streamline; a fabric-tailed monoplane is as it was to the bit
//      step 3  the fixed-pitch propeller is cut for the aeroplane (genPropFit: its design speed, its blade's material,
//              the actuator disc's thrust there) and held to its redline (30_solver thrLimit, on the tachometer's own
//              law): every powered build's thrust curve moves - a wooden standard propeller's by a per cent or two, a
//              metal or composite one's by ~6 % at the top end, a slow aeroplane's by a third in the climb
//      step 4  the propeller at idle is a brake (GEN_PROP_IDLE, 30_solver): below full throttle every powered build
//              carries a share of its disc as drag - nothing at full throttle or standing, a few per cent of the
//              cruise throttle, a steeper glide and a shorter float with the throttle closed; the trim's cruise and
//              approach throttles are solved on the same law
//      step 5  (2026-11-22) the drag rows the study supports (GEN_DRAG.float / hullK / radialWake): a floatplane pays its floats and
//              their struts where it paid a phantom wheeled gear, a hull half again a fuselage's body row, a bare
//              radial's fuselage less the form drag the engine already pays - every float, hull and bare-radial build
//      step 6  (2026-11-22) a governed propeller flies the actuator disc itself (genPropGovern, 30_solver csThrust):
//              every build whose engine is `cs` - the turbines, and the Twin Wasp's Hydromatic (the registry row now
//              says so) - climbs and cruises on etaBlade x the disc's ideal efficiency, and stands on fm 0.65
//      step 7  (2026-12-22, AEROSTEP) the air's forces every 3rd substep (30_solver substep), held between: every build's
//              flight moves a little (the structure still steps at its own bound) - a certificate of 10 is not this solver's
//  12  2026-12-25, THE PHYSICS RELEASE (A0's yes, 25 Dec): WS-516 the nose leg damped on the mass it carries (30_solver: every
//      tricycle's roll and its certificate's drop cases); the certificate's new cases and solver (GEN_CERT_V 9: the line search
//      and continuation, the tail gust cases 23.425 / 23.443, the tow-hook cases, the held tails); WS-524 the composite wing's
//      shear billed as its skin (the carbon / glass builds' mass); WS-524 / WS-585 the sizing (spec.sizing, GEN_SIZE_V 3 names
//      this number); WS-448 the fin's keel tab flown where it is drawn (Planes, lands on this bump). Every certificate key moves
//      (GEN_CERT_V did already); a stored plaque is HELD and said 'measured under an older version' (bench f3 has no version),
//      a factory certificate stays (procureP1Matches reads every past version); the story's Rufus is re-stamped once, at the end
// THE RULE (A0 25 Dec): ANY CHANGE TO THE SOLVER OR THE CONTACTS (30_solver, the ground / water / gear contact, the
// integrator) THAT MOVES A FLIGHT OR A CERTIFICATE BUMPS THIS NUMBER, in its own named commit with the list of what it
// touches: the certificate store and the sizing stamp (66_gen_cert genCertKey / genSizeSig) can see no other sign of it
const PHYSICS_V = 12;

// { fromVersion: spec => spec } — each entry lifts a spec one version. May
// mutate and return its argument. Runs BEFORE normalisation, on the raw shape
// the old game actually saved.
// THE LIFT FROM A CAPACITY TO A VESSEL, and it is not only a migration.
// `fuel.litres` became a READING of the vessel list at G99 — but it is still
// what people WRITE: every archetype in _cage_design.js says
// `spec: { fuel: { litres: 90 } }`, GATE ENERGYBASE's cases vary it, and a
// spec pasted out of a console says it too. A derived field that silently
// ignores what it is set to is the worst kind, so a capacity written with no
// vessel list SEEDS one. An explicit `energy.vessels` always wins.
//
// GATE ENERGYBASE caught this the moment the list landed: three of its cases
// stopped differing from each other, because "panel tank", "dry" and "brimmed"
// were all writing to a field that had stopped listening.
// ENGINELESS (the LS4, 13 Nov - A0 for the user: "remove the engine completely ... engineless support"): A SAILPLANE.
// `engines[0].none` (the cage's engine switch off, engOn 0: tools/_cage_join.js) - the aeroplane carries no powerplant:
// resolveSpec resolves it to GEN_NO_POWERPLANT (no mass, no power, no price) and a propeller of nothing (no blades' mass,
// no thrust, no price), the energy section holds no vessel (no tank, no pack), the frame bills no cowl and no exhaust
// (no power). The entry stays (every reader of engines[0] keeps its shape: the mount, the station); absent, every build
// is the bit it was.
const GEN_NO_POWERPLANT = { price: 0, engine: { name: 'none (sailplane)', mass: 0, powerW: 0, rpm: 2300, aspiration: 'na', family: 'four', cooling: 'air', none: true },
                            prop: { D: 0.20 } };
function genUnpowered(S) { const e0 = S && S.engines && S.engines[0]; return !!(e0 && e0.none === true); }
function genEnergyLift(S) {
  const f = S.fuel || {};
  const E = S.energy || (S.energy = {});
  if (!Array.isArray(E.vessels)) {
    const tank = f.tank || 'nose';
    const bay = tank === 'wing' ? 'wingRoot'
              : tank === 'panel' ? 'wingPanel' : 'nose';
    E.vessels = [{
      bay,
      capacity: (E.kind === 'battery') ? (E.kWh || 0) : (f.litres || 0),
      // THE OLD THREE STATIONS WERE NODES, NOT PLACES: `nose` billed onto the
      // firewall ring's TOP pair and the wing stations onto a spar node. The
      // lift gives the vessel the station those nodes are AT — explicitly, in
      // the spec, where it can be read — rather than a bay midpoint that would
      // look reasonable and quietly move a Cub's twelve gallons half a metre
      // aft. That is what GATE ENERGYBASE exists to prove and it does.
      along: bay === 'nose' ? 0 : null,
      lv: bay === 'nose' ? 1 : null,
      rot: 0,
    }];
  }
  return S;
}

const GEN_MIGRATORS = {
  // 8 -> 9 (G267): the twin boom's diameter and taper became a LOFT — a
  // width and a height at each end. A v8 pair lifts exactly into the sizes
  // the old tube had (a lofted boom was 1.5 x taller than wide, a rod
  // round), so the drawn boom is the one it was; the new fairing rows take
  // their defaults. Absent keys read as the old defaults (0.16 / 0.7).
  8: r => {
    const c = r && r.cage;
    if (!c || typeof c !== 'object') return r;
    if (c.boomD == null && c.boomTaper == null) return r;
    const d = c.boomD == null ? 0.16 : +c.boomD, tp = c.boomTaper == null ? 0.7 : +c.boomTaper;
    const kv = +c.boomStyle === 1 ? 1 : 1.5;
    if (isFinite(d) && isFinite(tp)) {
      c.boomWf = +d.toFixed(4); c.boomHf = +(kv * d).toFixed(4);
      c.boomWa = +(tp * d).toFixed(4); c.boomHa = +(kv * tp * d).toFixed(4);
    }
    delete c.boomD; delete c.boomTaper;
    return r;
  },
  // 6 -> 7, THE ENERGY MODULE'S OWN BUMP (G99), reserved for it since G97 and
  // finally earned: `spec.fuel = {litres, tank}` becomes a LIST of vessels in
  // declared bays, so capacity belongs to the thing that has a size.
  //
  // KEYED BY THE SOURCE VERSION, which is the walk's own convention and cost
  // one wrong number to learn: `genMigrateSpec` runs `MIGRATORS[i]` for i from
  // the spec's v up to GEN_SPEC_V, so the lift OUT OF 6 lives under 6 — as the
  // wing's v5 -> v6 lift lives under 5. Filed as 7, this ran on nothing at
  // all and every old save quietly kept the defaults instead of its tank.
  //
  // AND IT MUST MOVE NOTHING, which is what GATE ENERGYBASE exists to prove.
  // The old three stations were nodes, not places: `nose` billed onto the
  // firewall ring's TOP pair, `wing` and `panel` onto a wing spar node. So the
  // migrated vessel is given the station those nodes are AT — explicitly, in
  // the spec, where it can be read — rather than a bay midpoint that would
  // look reasonable and quietly move a Cub's twelve gallons half a metre aft.
  6: S => genEnergyLift(S),
  // 7 -> 8 (G189): the rod boom's taper is carved out of boomLen now (the
  // truss wraps the tube's first stretch instead of pushing the tail aft),
  // so a save that had both keeps the tube it was drawn with: taperLen
  // rides into boomLen. Absent keys are the cage defaults (pinned above);
  // a lofted taper still adds its length and is left alone; twin booms
  // never had a rod taper. Only the CAGE moves — the spec's own tailArm is
  // re-measured by the join off the drawn tube, which is now the same tube.
  7: r => {
    const c = r && r.cage;
    if (!c || typeof c !== 'object') return r;
    if (+c.boomStyle === 1 && !+c.boomTwin && +c.taperOn) {
      const D = GEN_MIGRATE_CAGE_DEFAULTS;
      const bl = c.boomLen == null ? D.boomLen : +c.boomLen;
      const tl = c.taperLen == null ? D.taperLen : +c.taperLen;
      if (isFinite(bl) && isFinite(tl)) c.boomLen = +Math.min(6.0, bl + tl).toFixed(4);
    }
    // ...AND THE ROD ITSELF REACHES THE FLOWN SPEC (2026-09-08, TAIL
    // CHANTIER 2 P6). `fuselage.boom` — the row the frame reads to know it
    // is stiffening a TUBE and not a truss (GEN_RULES.rodBoomK) — was only
    // written by the join from G199.5 on. A save drawn before that carries
    // its rod in the CAGE (`boomStyle 1`) and nothing in the spec, so in
    // node, where no join runs, it resolves to `fuse.boom null` and flies as
    // a LOFTED FUSELAGE: measured on the ultralight fixture, the aeroplane
    // the whole rod-boom arc was measured on — GATE TAKEOFF had been
    // patching the row into its own copy by hand, which is one gate's fix
    // for every save's problem.
    // A field that changes HOME is what a migrator is for. The cage is the
    // drawing and the drawing wins; a save that already states its boom
    // keeps what it states.
    if (+c.boomStyle === 1 && !+c.boomTwin) {
      const fu = r.fuselage || (r.fuselage = {});
      if (fu.boom == null) fu.boom = 'rod';
    }
    return r;
  },
  // 9 -> 10 (PERF STUDY chantier 0, 2026-09-15): THE CONSTRUCTION TILE
  // REACHES THE PHYSICS. The join now writes fuselage.material from the
  // cage's `intCons` on every join (the tile IS the declaration, the
  // user's ruling), which changes HOME: the row used to be the spec's own,
  // written by nothing. A save that CHOSE a tile flies it from its next
  // load (a wood interior on a tube-and-fabric spec was the lie, not the
  // fix). A save with NO tile - drawn before the row existed, or slimmed
  // without it - would take the cage default (0, composite) and fly carbon:
  // so the absent tile is filled from the material the save was flying,
  // and nothing moves for it. The map is the tile's own order (CONS_MAP).
  9: r => {
    const c = r && r.cage;
    if (!c || typeof c !== 'object') return r;
    if (c.intCons == null) {
      const m = r.fuselage && r.fuselage.material;
      c.intCons = { carbon: 0, tubeFabric: 1, wood: 2, alloy: 3, aluTube: 4, glass: 5 }[m];
      if (c.intCons == null) c.intCons = 1;
    }
    return r;
  },};

function genMigrateSpec(r) {
  if (!r || typeof r !== 'object') return r;
  const v = r.v;
  // no `v` at all: the pre-versioned flat shape — genNormaliseSpec's flat
  // branch IS its migration, and stamps GEN_SPEC_V itself.
  if (typeof v !== 'number' || !isFinite(v)) return r;
  if (v >= GEN_SPEC_V) return r;            // current, or from the future
  for (let i = Math.floor(v); i < GEN_SPEC_V; i++)
    if (GEN_MIGRATORS[i]) r = GEN_MIGRATORS[i](r) || r;
  r.v = GEN_SPEC_V;
  return r;
}

// G140: v5 -> v6 — THE WING BECAME THREE STATIONS (root, crank, tip; the
// user's model: "specify the section at root, crank point and tip, and move
// them aft/forward"). The SPEC keeps `sweep` as a legal legacy input that
// derives the stations when they are null, so a hand-written spec means what
// it always meant — but a SAVE carries the cage's own keys, and the cage
// retired wgSweep for wgTipX/wgCrankX. This lift converts the stored angle
// into the offsets it always denoted, at the save's own geometry, and drops
// the retired key so it cannot become a second home again. The spec-level
// sweep of a lifted SAVE is zeroed in the same motion (the offsets are its
// value now); a spec WITHOUT a cage never lifts — its sweep stays the input.
GEN_MIGRATORS[5] = r => {
  const c = r && r.cage;
  if (!c || typeof c !== 'object') return r;
  const sw = +c.wgSweep;
  if (isFinite(sw) && c.wgTipX == null) {
    const semi = 0.5 * (+c.wgSpan > 0 ? +c.wgSpan : 10);
    const zR = (r.cabin && +r.cabin.halfW > 0) ? +r.cabin.halfW
             : (+c.halfW > 0 ? +c.halfW : 0.5);
    const span = Math.max(1e-6, semi - zR);
    if (Math.abs(sw) > 1e-9) {
      const t = Math.tan(sw * Math.PI / 180);
      c.wgTipX = +(t * span).toFixed(4);
      if (+c.wgCrankAt > 0)
        c.wgCrankX = +(t * span * +c.wgCrankAt).toFixed(4);
      if (r.wings && r.wings[0]) {
        if (r.wings[0].tipX == null) r.wings[0].tipX = c.wgTipX;
        if (+c.wgCrankAt > 0 && r.wings[0].crankX == null)
          r.wings[0].crankX = c.wgCrankX;
        r.wings[0].sweep = 0;
      }
    }
  }
  delete c.wgSweep;
  return r;
};

// ---------------------------------------------------------------------------
// G140: THE PLANFORM LAW — one builder, so the area/MAC/xAC derivation, the
// tip bow, the frame's spars and covering, and the skin's sections cannot
// disagree about where the wing is (the same contract 61's own comment
// declared for chordAt, now honoured across files).
//
//   legacy    tipX/crankX/crankChord all null: the chord is ONE line from
//             root to tip and the offsets are the tan(sweep) walk — the
//             EXPRESSIONS ARE THE PRE-G140 ONES VERBATIM, so every existing
//             spec resolves to the identical wing.
//   explicit  any station field set: chord runs root->crank->tip piecewise,
//             the section offsets run 0 -> crankX -> tipX piecewise, and
//             per-panel sweep is whatever falls out. `explicit` is the flag
//             the derived block branches on.
//
// The crank still means what G61-era code said: ONE break, two sections.
//
//   elliptic  `plan: 'elliptic'` (the Spitfire's wing, the user: "a truly
//             elliptic wing"): the chord follows ONE ellipse over the whole
//             semispan, c0 sqrt(1 - (z/semi)^2) with c0 = `chord` the
//             CENTRELINE chord, constant across the cabin as every law is.
//             The line at `planAxis` of the chord (0.30 on the Spitfire,
//             measured) runs straight, swept by `tipX` at the tip; the
//             offsets below are the FRONT SPAR's (the section scales about
//             it: 63's wingSectionAt), so the drawn line at planAxis is the
//             straight one. The chord closes on the ellipse itself (no tip
//             bow), floored at ELL.tip of c0 so the last section is a tip,
//             not a point; `cBox` floors the STRUCTURAL depth (a spar box
//             must keep a depth to the tip rib).
// ---------------------------------------------------------------------------
const GEN_PLAN_ELL = { tip: 0.035, box: 0.25 };
function genPlanLaw(w, zR, semi) {
  if (w.plan === 'elliptic') {
    const c0 = w.chord, sf = GEN_RULES.sparFront;
    const ax = w.planAxis != null ? +w.planAxis : 0.30;
    const spanE = Math.max(1e-6, semi - zR);
    const rel = z => {
      const u = Math.max(zR, Math.min(z, semi)) / Math.max(1e-6, semi);
      return Math.sqrt(Math.max(0, 1 - u * u));
    };
    const cAt = z => c0 * Math.max(GEN_PLAN_ELL.tip, rel(z));
    const cBox = z => c0 * Math.max(GEN_PLAN_ELL.box, rel(z));
    const xTip = w.tipX == null ? 0 : +w.tipX, cR = cAt(zR);
    // the front spar's walk: the planAxis line straight means the spar moves
    // aft by (planAxis - sparFront) of every metre of chord lost, plus the sweep
    const xoff = z => {
      z = Math.max(zR, Math.min(z, semi));
      return (ax - sf) * (cR - cAt(z)) + xTip * (z - zR) / spanE;
    };
    // the DRAWN leading edge, aft of xLE: the section sits on the front spar
    // (at sparFront of its own chord), the spar at sparFront of c0 + xoff
    const leAt = z => sf * c0 + xoff(z) - sf * cAt(z);
    return { zC: 0, xTip, xCrk: 0, cCrk: null, tipC: cAt(semi), cAt, xoff,
             explicit: true, ell: true, cBox, leAt, axis: ax };
  }
  const span = Math.max(1e-6, semi - zR);
  const zC = w.crankAt > 0 ? zR + span * w.crankAt : 0;
  const swT = Math.tan((w.sweep || 0) * Math.PI / 180);
  const explicit = w.tipX != null || w.crankX != null ||
                   (zC > 0 && w.crankChord != null);
  const xTip = w.tipX == null ? swT * span : +w.tipX;
  const xCrk = zC > 0
    ? (w.crankX == null ? xTip * (zC - zR) / span : +w.crankX) : 0;
  const cCrk = zC > 0 && w.crankChord != null ? +w.crankChord : null;
  const tipC = w.chord * w.taper;
  const cAt = z => {
    z = Math.min(z, semi);
    if (cCrk == null)                    // the pre-G140 line, verbatim
      return w.chord * (1 - (1 - w.taper) *
        (Math.max(z, zR) - zR) / Math.max(1e-6, semi - zR));
    if (z <= zC)
      return w.chord + (cCrk - w.chord) *
        (Math.max(z, zR) - zR) / Math.max(1e-6, zC - zR);
    return cCrk + (tipC - cCrk) * (z - zC) / Math.max(1e-6, semi - zC);
  };
  const xoff = z => {
    z = Math.max(zR, Math.min(z, semi));
    if (!explicit) return (z - zR) * swT;   // the pre-G140 walk, verbatim
    if (!(zC > 0)) return xTip * (z - zR) / span;
    if (z <= zC) return xCrk * (z - zR) / Math.max(1e-6, zC - zR);
    return xCrk + (xTip - xCrk) * (z - zC) / Math.max(1e-6, semi - zC);
  };
  return { zC, xTip, xCrk, cCrk, tipC, cAt, xoff, explicit };
}

// The one preset this chantier ships: a strut-braced high-wing taildragger in
// the Cub envelope. Nulls are the derived fields — that is most of the
// aeroplane, which is the point.
const GEN_DEFAULT = {
  v: GEN_SPEC_V,
  // G296: `role` and `class` are GONE from meta. They were the birth
  // flow's labels (G132) — an intention and a size class, stored for the
  // missions and the plaque that never came to read them, and never a
  // constraint. The tiles are retired; the tables they named are birth-only
  // seeds now (tools/_cage_design.js BIRTH_ROWS). An older save still
  // carrying them is not wrong, only untidy: clampSpec drops the pair.
  meta: { name: 'Garage Special', reg: 'F-PGAR' },
  cabin: {
    seating: 'tandem2',
    // THE GLAZING (2026-09-04, the user: "we need to be able to deactivate
    // the glazing too"): 'glass' bills the windscreen and the side windows
    // as always; 'none' is an open cockpit — no glass mass. The cage's
    // `glazeOn` row is the one writer (tools/_cage_join.js). (REVIEW 2026-10-04: the key was declared twice in this
    // literal, 'glass' here and 'bubble' below; the last wins in JS, so the dead first one is gone - no value moved.)
    // T2.2: WHAT the glazing is made of (one material for the whole aeroplane,
    // the cage's `glazeMat` row), and the glazed AREA the join MEASURES off
    // the built skin — windscreen, side windows, skylight, every drawn pane
    // — in m2; null = not measured (a hand-written spec, a build with no
    // join), and the ledger falls back to its cabin-box estimate
    glazingMat: 'acrylic',
    glazedM2: null,
    // LOADING, not capacity: `seating` sizes the cabin, `pilots` says how many
    // seats are filled for the flight the shakedown and the gates measure. A
    // J-3-class aeroplane is flown solo; loading both seats is a different
    // aeroplane and should read as one.
    pilots: 1,
    // AND THE PASSENGERS. Same idea as `pilots` and the same units: how many
    // of the remaining seats are FILLED for the flight the gates measure.
    // 0 by default — a two-seat aeroplane flown solo is the aeroplane this
    // battery has always measured, and it stays that.
    pax: 0,
    baggage: 10,             // kg
    halfW: null, h: null, len: null, noseGap: 0.62,
    // WHERE THE SEATS SIT, as an OFFSET from what the cabin derives. The base is
    // per-layout (SEAT_BASE in 63_gen_skin.js) because a side-by-side and a
    // tandem measure their "right" seat station from different places; a single
    // common base means one layout always carries a constant the other undoes.
    seatX: 0, seatY: 0.10, seatPitch: 0.86,
    // WHERE THE OCCUPANTS ARE BILLED, metres aft of the firewall, one station
    // per seat in seat order (pilot first). MEASURED by the join off the crew
    // layer's own seats (2026-09-03); null = derived = the frame's cabin
    // pillar rings, which is what a hand-written fiche and every save from
    // before this field still mean. It is a list rather than a pitch because
    // side-by-side and tandem place their rows differently and the layer
    // already knows.
    seatsX: null,
    // HOW MANY SEATS THERE ARE, and WHO IS IN THEM (G180, 2026-09-04, the
    // user: "every passenger bay should be able to hold as many seats as the
    // cabin ... for each section, we can decide whether passengers are
    // seated"). `seats` is the CAPACITY the cage actually drew — a row as
    // wide as the cockpit's in the cockpit and in every passenger bay — and
    // null means the seating table's own count, which is what a fiche and
    // every older save mean. `occupied` is one 0/1 per seat in seat order
    // (pilot first, then the cockpit's other seat, then the bays front to
    // back), so a full back bench behind an empty co-pilot seat is sayable
    // and bills where it sits; null means "the first pilots + pax seats",
    // the old rule, which is why no existing aeroplane's balance moves.
    seats: null, occupied: null,
    // GLAZING. `glazing` is the ROUTE the cabin transparency is built by, and it
    // is a route rather than a style because each has different failure modes
    // (topology, sorting, distortion):
    //   none        no cabin transparency at all (drones)
    //   windshield  the fuselage's OWN windscreen step, in glass: zero stand-off,
    //               so the covered surface is reproduced exactly and the seam is
    //               invisible. The control case for the edge-loop machinery.
    //   bubble      a rounded shell standing off that same cut
    //   greenhouse  kept only so old specs still load — it is now `facet: true`
    //               on a `bubble`, and clampSpec rewrites it as one.
    glazing: 'bubble',
    // THE COAMING + INSTRUMENT PANEL, off the windscreen fit line (which never
    // moves — see 63_gen_skin.js). `depth` is how far aft the coaming shelf runs;
    // `wrap` is how far down the sill arc it wraps, and 0.5 is exactly the sill.
    panel: { on: true, depth: 0.27, inset: 0.06, wrap: 0.50 },
    // A RETIRED FIELD, UNREAD (G3700). The first generator posed a figure of
    // its own from these numbers; the cage's crew layer seats the characters
    // now (the pilot is the racer, _cage_crew.js) and nothing reads `pilot`.
    // It stays, normalised as before, because every saved build carries it
    // and the bench's fingerprint hashes it: dropping it would withdraw every
    // certificate (A0's ruling, 25 Oct).
    pilot: { show: true, stature: 1.75, lean: 17, thigh: -9, shank: 10,
             armDown: 40, fore: 6, head: -11, armIn: 26,
             ankle: 40, toeOut: 7, hipOut: 0, kneeOut: 3 },
    // THE CANOPY'S OWN CONTROLS. `sill` and the window are what the CUT is made
    // from, so they move the fixed edge loop; `height` and `skew` move only the
    // middle of the shell.
    canopy: {
      // THE STYLE (PERF STUDY chantier 2, 2026-09-15): what the cage's canopy
      // tile draws — a flat windscreen on the body's own glazing, or a blown
      // hood — written by the join and the bake (the tile IS the
      // declaration); the drag build-up reads it (a flat screen is a step,
      // a bubble a faired one). The rows below it are the shell's own.
      style: 'screen',
      // `height` is the rise above the body's own deck line: 0 means the
      // fuselage face turns to glass and nothing protrudes.
      height: 0, sill: 0.30, skew: 0.42,
      // `bubble` is the SECTION's fullness (1 = half-round blown canopy, 0 =
      // flat-sided with a crown). `lid` is a virtual clipping plane as a
      // fraction of the rise — 1 leaves the dome whole, lower slices the top off
      // flat. A wing inside the envelope lowers it further, which is the only
      // thing a high wing does differently.
      bubble: 0.70, lid: 1.0,
      // MAX WIDTH: how far the section swells sideways past the sill line. 1 is
      // flush with the body, 1.4 is a blown bubble standing proud of it.
      // Independent of height on purpose — the rise used to be capped at the
      // half-width, which silently tied the two knobs together.
      width: 1.0,
      // WHERE THE WINDOW BEGINS AND ENDS. `reach` is a FRACTION of the cabin and
      // is what the panel drives; `x1` is the absolute station it resolves to.
      // An absolute station cannot survive a cabin-length change — the window
      // stays put while the cabin moves out from under it — so the knob is the
      // fraction and the station is derived. x1 remains settable for a build
      // that wants the window pinned whatever the cabin does; setting it wins.
      x0: null, x1: null, reach: null,
      // THE JOINT. Chamfers the corner where the front bow meets the sill rail,
      // instead of letting it come to a downward point. `jointRun` is its length
      // in ring indices. Frame detail only — the glass and its seam are untouched.
      joint: 'square', jointRun: 3,
      // FACETED STRUCTURE (the old 'greenhouse' style, now a flag on any
      // canopy): frame bars down every section edge instead of two rails.
      facet: false,
      // SUNSCREEN: the fraction of the arc, from the crown down, that goes
      // opaque and is painted with the fuselage. `sunStart` is where along the
      // window the roof begins, so that it stops short of the screen.
      sun: 0, sunStart: 0.38,
      // SIDE LIGHTS: a band of the same cut at the waistline. Meant for a
      // WINDSCREEN build — with a full canopy the two openings meet, which is a
      // mistake the player is allowed to make. `sideGap` is the door post
      // between screen and light.
      sides: false, sideTop: 0.34, sideDepth: 0.5, sideReach: 1.0, sideGap: 0.10,
      // the windscreen's RAKE in degrees; null keeps the fuselage's own windRun
      // angle. The body's step and the canopy's front bow use it alike, so they
      // move together by construction rather than by agreement.
      wsAngle: null,
      // how much the screen bows in plan
      wsCurve: 1,
    },
  },
  // CARGO BAY: metres of full-section fuselage aft of the cabin, and what is in
  // it. It is the fuselage that grows, so the tail arm and the frames the wing
  // and gear attach to all move with it.
  cargo: { len: 0, kg: 0 },
  fuel: { litres: 50, tank: 'nose' },
  // WHAT THE ENERGY IS AND WHAT HOLDS IT (G98). `fuel.litres` above stays the
  // liquid capacity and `fuel.tank` the station, so nothing saved before this
  // moves; this section says what KIND of energy it is, which fuel or which
  // cells, and which vessel holds them. A pack's capacity is in kWh because
  // litres is not how a battery is sold.
  //
  // NO SPEC VERSION BUMP, deliberately. genDefaults fills an absent section
  // with exactly these values, which is what an old file meant, so there is
  // nothing for a migrator to branch on — the same reasoning `finish: null`
  // was added under at G105. G99 restructures this into a vessel LIST when
  // placement needs one, and that is the change that earns the bump.
  energy: { kind: 'fuel', fuel: 'avgas100LL', cell: 'lifepo4',
            kWh: 0, vessel: null,
            // THE LOOK, added 2026-09-04 with the drawn vessels and weighing
            // nothing: `finish` is one of the scanned surfaces (null = as the
            // vessel is made), `hue` turns the painted sheet's own colour and
            // `tint` multiplies whichever sheet is on. No version bump, for
            // the same reason `finish: null` needed none: absent already
            // means exactly what these values say.
            finish: null, hue: 0, tint: null,
            // G99 — THE VESSELS, AND THE CAPACITY IS THEIRS. A vessel is a
            // real solid dropped into a declared bay and nudged until it
            // fits, so it is the thing that has a size: `fuel.litres` and
            // `energy.kWh` are now DERIVED as the sum of the list, and
            // `S.fuelL` with them. That is the shape G97 found by measurement
            // — "spec.fuel.litres is not what the mass model reads, 61_gen_frame
            // reads S.fuelL, derived during resolveSpec" — and it is why the
            // access fittings keep their fuel cap and drain with no edit.
            //   bay       a GEN_BAYS key
            //   capacity  litres, or kWh for a pack
            //   along     metres aft of the firewall (body bays), or a span
            //             fraction (wing bays); null = the bay's own default
            //   lv        height in the section, 0 keel to 1 crown; null = the
            //             middle of the bay's own band
            //   rot       degrees about the vertical. Declared here and drawn
            //             in G99b; the fit test already respects it.
            //   finish    this tank's own surface, hue and tint (2026-09-05);
            //   hue       null = the section's, above. A look, never a weight.
            //   tint
            // NULL, AND THAT IS THE WHOLE MECHANISM. A default LIST here
            // would make `fuel.litres` unwritable: every archetype, every gate
            // case and every hand-written spec merges over this object, so
            // they would all inherit a 50-litre nose tank and their own
            // capacity would be silently ignored. That is exactly what GATE
            // ENERGYBASE reported when the list first landed — "panel tank",
            // "dry" and "brimmed" became the same aeroplane. Absent,
            // `clampSpec` builds the list from whatever capacity the spec DOES
            // name, and an explicit list always wins over it.
            vessels: null },
  // THE FIT (the panel arc, session 2): the tier, the units on the faces,
  // the list (null = the tier's), the electrics and the avionics (null = the
  // tier's answer), and which side of the dash the T is built on. See
  // GEN_INSTR / GEN_ELEC / GEN_AVIONICS / genSystemsResolve.
  systems: { fit: 'basic', units: 'aviation', items: null,
             elec: { battery: null, alternator: null, starter: null, vac: null },
             avionics: { com: null, xpdr: null, nav: null, gps: null },
             side: 'pilot' },
  // WHAT YOU SIT IN (G159). A choice, like the instrument fit beside it, and
  // it weighs: four kilos a seat between a Cub's sling and a certified
  // energy-absorbing one, times however many people are aboard.
  outfit: { seats: 'sling' },
  // Control surfaces. Span fractions are of the SEMISPAN — the aileron measured
  // inboard from the tip, the flap outboard from the centreline — and clampSpec
  // keeps a gap between them. Chord fractions are of the local chord and are
  // what set each surface's effectiveness (genTauAt).
  controls: {
    flap:     { type: 'none', span: 0.50, chord: 0.20 },
    aileron:  { span: 0.38, chord: 0.22 },
    elevator: { chord: 0.40 },
    rudder:   { chord: 0.42 },
  },      // usable litres (avgas 0.72 kg/l)
  fuselage: {
          material: 'tubeFabric', shape: 'straight',
          // THE COVERING IS A CHOICE (2026-09-04, the user: "remove all fuselage
          // and interior skin, naked structure"). 'skin' = every fuselage bay
          // covered in the material above, as always; 'open' = a bare truss
          // with its occupants in the wind — no covering mass on the fuselage
          // bays and an open-frame drag delta (genFusCdA). The cage's `skinOn`
          // row is the one writer (tools/_cage_join.js); the wing and the tail
          // keep their own covering either way.
          covering: 'skin',
          tailArm: null, postGap: 0.67, tailBays: 4,
          tailW: 0.10, tailBot: 0.20, tailTop: 0.38,
          // THE BOOM'S CONSTRUCTION (G199.5): 'rod' (one bare tube carries the
          // tail), 'loft' (a lofted, trussed boom) or 'twin'; null = unsaid, and
          // the frame treats it as a loft. Written by the join off the cage's
          // boomStyle; the frame reads it to stiffen a rod's bays by GEN_RULES.
          // rodBoomK — the truss has no tube class, and a rod boom flying the
          // lofted default section is ~12x too soft in torsion (HANDOVER G199.5).
          boom: null,
          // THE MEASURED BOOM PROFILE (G54.1): rows of {t, w, yb, yt} with t
          // normalised over boxRear..tailArm. When present, the aft stations
          // take their section from HERE (interpolated by t) instead of the
          // shape family's exponent — the built boom's own heights, section by
          // section. null = derive from `shape` exactly as before. The join
          // writes it; clampSpec bounds every row and drops a degenerate list.
          profile: null,
          // TAIL-END SECTION HEIGHT. Not a new dimension: clampSpec moves
          // tailBot and tailTop together by it, on the clone, so 61_gen_frame.js
          // still reads only those two and the offset cannot accumulate across
          // repeated clamps the way gear.track once did.
          tailY: 0,
          // The top line ahead of the cabin is the COWL DECK, and the windscreen
          // is the step up from it — a fuselage whose top runs smoothly from
          // spinner to tail is a carrot, not an aeroplane. cowlDeck is a
          // fraction of cabin height; windRun is the fore-aft run of the
          // windscreen (0.30 m rise over 0.26 m run ~ 49 deg).
          cowlDeck: null, windRun: 0.26,
          // skin-only former bulge, 0 = bare truss. A tube-and-fabric fuselage
          // has FLAT sides and belly and a rounded turtledeck, so these are
          // very different numbers on purpose.
          crownTop: 0.72, crownSide: 0.07 },
  // THE TEMPLATE CAGE — the fuselage as a Catmull-Clark control cage (G12), and
  // the slot a bench-built body arrives in. The block above describes a fuselage
  // as a LOFT (a taper family plus crown knobs); this one describes it as the
  // user's Blender cage — stations, levels, rails — which is what can carry
  // doors, windows, a canopy and an interior. They are two descriptions of one
  // part and only one of them can be in force, so this field is the switch:
  //
  //   null   the loft above builds the body, exactly as it always has
  //   object the cage builds it, and the loft's shape knobs are inert
  //
  // NULL IS NOT "no cage", IT IS "THE TEMPLATE". The parameter set and its
  // defaults live with the generator that reads them (tools/_cage_gen.js,
  // CAGE_PARAMS — measured off templatePlaneProcedural_2 and fit-locked by
  // _cage_fit.js), and they are NOT copied here: a number about the cage has one
  // home, and a second copy under a different name is the ambiguity the units
  // ruling (G19d) already outlawed. So this carries a BUILD's cage, never the
  // template's — which is also why normalisation must leave an object here
  // verbatim instead of filling it field by field from a default that is null.
  //
  // Units are metres (G19d: 1 cage unit = 1 metre; `planeScale` is a design
  // scale on top, not a unit conversion).
  cage: null,
  // The engine bay is its own component with its own cover, not the front of
  // the fuselage. It is a loft from the firewall section to a NOSE SECTION OF
  // ITS OWN, finished flat with a rounded-over front edge, and the propeller
  // mounts on that flat face. `fillet` is the radius of the rounded edge;
  // `taper` scales the derived nose section.
  //
  // `halfW`, `top` and `bot` are the nose section, and they are measured ABOUT
  // THE THRUSTLINE, which is the datum a cowl actually has — it is a cover over
  // an engine, and the engine sits on the thrustline. Referencing the firewall's
  // centre instead is what made the cowl "collapse below its engine": on a body
  // whose deck line is not near its mid-height (a drone, cowlDeck 1.0) the two
  // datums are 4 cm apart on a 30 cm cowl and the engine hangs out of the
  // bottom. `top` and `bot` are separate so the top line and the bottom line can
  // be set independently — a flat-top/bulged-chin Cub cowl and a round-top
  // Cessna cowl with a chin scoop are the same three numbers.
  // Left null they are derived from the firewall section (tapered, about the
  // thrustline), which is the shape that was there before.
  // `intake` is texture only, for now — see genCowlDataURI in garage.js.
  cowl: { fillet: 0.10, taper: 0.94,
          halfW: null, top: null, bot: null, intake: 'chin' },
  // An ARRAY because a twin is a real aeroplane, not a variant. Its LENGTH is
  // what the solver multiplies thrust by (via `params.nEngines`); `refs.engine`
  // is a separate thing entirely — the mount NODES the force is spread over.
  // THE MOUNT (2026-09-04): 'nose' (the firewall pair, as always), 'pusher'
  // (the back of the aft bulkhead — a pod-and-boom), 'wingTop' (one engine on
  // a pylon over the centre section, high wing, pushing) or 'wing' (a PAIR of
  // tractor nacelles, one entry per side). x/y/z are the mount station in the
  // frame's own metres (x aft of the firewall, y over the cabin keel, z the
  // nacelle's half-span); null = each mount's own derivation; the join writes
  // them off the drawn engine. `pylon` is the over-the-wing pylon's height.
  // `sense` (G194): which way the propeller turns, seen from behind — +1
  // clockwise (the Lycoming / Continental hand), -1 anticlockwise. Absent
  // means +1, which is what every spec before this field meant, so
  // GEN_SPEC_V does not move for it. The one field a wing pair's two entries
  // may DISAGREE on (counter-rotation); the solver reads nothing from it yet
  // (futureDesigns/PROP-EFFECTS-2026-09-05.md is the assessment), the drawn
  // propellers turn by it.
  engines: [{ type: 'a65_sensenich74', mount: 'nose', place: { dx: 0, dy: 0 },
              x: null, y: null, z: null, pylon: null, sense: 1 }],
  // THE PROPELLER IS ITS OWN COMPONENT. `D` null keeps the one the chosen
  // powerplant shipped with, so a build nobody has touched flies exactly as it
  // did. Everything about it is honest physics rather than decoration: the disc
  // area sets static thrust AND the propwash the tail flies in, the pitch trades
  // static thrust against high-speed thrust, and the blades weigh something at
  // the very front of the aeroplane, where mass costs the most CG.
  // pitch 'cruise' is not a neutral default, it is the TRUTH about this preset:
  // the A-65 it ships with swings a Sensenich 74CK, which is a cruise prop. That
  // is also why the default build's thrust is unchanged by all of this.
  // The four fields above the line are the PROPELLER AS PHYSICS — disc area,
  // blade count, the mass of the material at the very front, and the pitch
  // trade. The three below it are the propeller as a SHAPE, and they buy
  // nothing but the look: blade planform, where the blade leaves the spinner,
  // and the spinner itself. Kept in the same block because a builder does not
  // think of them as two things, and marked here because a change to the top
  // four moves the aeroplane and a change to the bottom three does not.
  // PITCH: 'standard' since G158, and it is the registry's keeper as much as a
  // default. GATE GEN requires the SYNTHESIS to reproduce the powerplant row
  // this build flies on to 2 % in both Tstatic and kV2 — so whatever pitch the
  // default carries IS the pitch the A-65 + Sensenich 74CK row states. It was
  // 'cruise' because the old fm table put that row at a figure of merit of
  // 0.36; the real 74CK-42 is a 0.57 pitch-to-diameter propeller, which is not
  // a coarse one, and a generic homebuilt does not leave the shed on a cruise
  // prop either. See GEN_PROP_PITCH.
  prop: { D: null, blades: 2, material: 'wood', pitch: 'standard',
          // chord and root as fractions of the RADIUS, so they survive a
          // diameter change instead of being metres that no longer fit
          chord: 0.10, root: 0.16,
          spinner: { shape: 'ogive', len: 2.2, dia: 0.17 } },
  // An ARRAY because a biplane is a real aeroplane. `position` is where the
  // spar meets the fuselage.
  wings: [{ span: 10.0, chord: 1.60, taper: 1.0, dihedral: 3.0,
            incidence: 1.5, washout: 1.5, naca: 2412, panels: 3,
            position: 'high', sweep: 0, tip: 'rounded',
            crankAt: 0, dihedralOut: null,
            // G140: the three-station planform. Chord at the crank, and the
            // fore/aft offsets of the crank and tip SECTIONS (metres, + aft).
            // Null = derived from sweep/taper exactly as v5 did — `sweep`
            // stays the legacy input; these are the honest model.
            crankChord: null, crankX: null, tipX: null,
            // THE ELLIPTIC PLANFORM (genPlanLaw): `plan` null = the straight
            // stations above, 'elliptic' = one ellipse over the semispan;
            // `planAxis` the chord fraction that runs straight (null 0.30)
            plan: null, planAxis: null,
            // EXTRA LOFT STATIONS (G189): spanwise metres from the centreline
            // where the covering must have a row — the lamp bay's two edges,
            // so a narrow bay is cut on its own geometry. Null = none.
            // Display topology only: spars, ribs and node weights ignore it.
            cuts: null,
            // THE CENTRE SECTION: what happens where a high wing's carry-through
            // crosses the cabin roof. 'solid' covers it, 'glass' makes the wing
            // itself the roof and you look up into it (a Cub's centre section),
            // 'open' leaves the bay out altogether. Ignored on a low wing, which
            // has no bay over the cabin to treat.
            centre: 'solid',
            // G274 (the user's centre-section paragraph): the section's
            // WIDTH in metres (null = the cabin's own width at the spar
            // station), and `centre` grew four constructions — 'cutout' is
            // the AFT half cut back over the cockpit (G185), 'foreCut' the
            // LEADING half cut instead (the view down past the leading
            // edge), 'topGlass' the upper skin glazed over the wing's own
            // lower, 'topFuselage' the upper skin left to the fuselage (a
            // wing through the belly or the cabin: the lower skin is the
            // wing's, the cabin closes over it), 'removed' no centre section
            // at all — two half-wings on the carry-through, which the frame
            // still builds and the cut draws as a longeron.
            centreW: null,
            // T2.3 (48): the carry-through BEAM drawn in a cut centre section
            // ('on', every build before; 'off' leaves the cut bare)
            beam: 'on',
            // G185: THE CABANE. A 'parasol' plane stands this far above the
            // cabin roof on four drawn cabane struts (null = the default
            // 0.55 m). Ignored on every other position. It is the ONE knob
            // for a biplane's gap: the lower plane sits on the fuselage's own
            // longeron band, so the gap is a readout (S.geom.gap), never a key.
            cabaneH: null,

            xLE: null,
            // G266.1: THE WING'S HEIGHT, measured (the front spar's root
            // station, frame y — the join reads it off the wing layer's own
            // anchor, as it reads xLE); null = the position rule in
            // 61_gen_frame (roof + standoff, under the floor, the waist).
            // Before this the frame's wing never asked the drawing how high
            // it sat: a low wing drawn on the belly band flew 0.41 m under
            // the keel, and every twin boom rooted on it flew there too.
            yRoot: null, place: { dx: 0, dy: 0 } }],
  // Wing fixation, its own section because it is its own structure. Cantilever
  // gets a real four-chord spar box — rule 1 says a planar two-spar wing only
  // survives because the strut anchor is a long way below it, so taking the
  // strut away without adding the box builds an aeroplane that folds.
  bracing: { type: 'strut',
             // G185: the biplane's truss. `interplane` N (two posts and a
             // diagonal) | I (one blade) | none; `interplaneAt` its station as
             // a fraction of the first plane's exposed semispan; `wires` the
             // flying + landing wires ('both'), flying only, or none;
             // `cabane` how the upper centre section's struts are drawn.
             // A monoplane never reads them.
             interplane: 'none', interplaneAt: 0.62, wires: 'both', cabane: 'N' },
  tail: { type: 'conventional', vAngle: 33,
          // THE AREAS (declared at TAIL CHANTIER 2 P1; inputs since G115).
          // Null = the volume-coefficient rule sizes them; set — by the
          // join off the DRAWN sheets, or by hand — they stick and the
          // spans/chords derive from them. Sh is GROSS (both panels + the
          // carry-through), Sv the fin proper + rudder + keel tab (the
          // dorsal apart), Svt a V-tail's two panels uncanted.
          Sh: null, Sv: null, Svt: null,
          hSpan: null, hChord: null, hX: null, hTaper: 1.0,
          // `tip` is the tail's shared tip shape and stays the one the V-tail
          // uses, since a V-tail is ONE surface. `tipV` and `tipH` override it
          // per surface on a conventional tail — a Cub has a big round fin and a
          // near-elliptical tailplane, and they are not obliged to match. Null
          // means "whatever `tip` says", so an older save keeps its shape.
          tip: 'rounded', tipV: null, tipH: null,
          // FIN RAKE, degrees of leading-edge sweep. Null derives the angle the
          // fin already had (its LE carried a hardcoded 0.30 chord of sweep over
          // its height), so an untouched build is unchanged and the control
          // starts where the aeroplane already was.
          vSweep: null,
          // WHERE THE TAILPLANE SITS UP THE FIN. 0 is on the tail cone, as it
          // has always been; 1 puts it at the fin tip, which IS a T-tail — so
          // the old backlog's "T-tail" is this control at its limit rather than
          // a separate kind of aeroplane. It moves the stab in Y only: `hX` is
          // the tail ARM and stays the builder's to set, because moving it here
          // would re-tune the pitch authority behind their back.
          stabH: 0,
          // THE DORSAL FIN, ahead of the fin's leading edge. `angle` is the
          // slope of its own leading edge and is nullable: set it and `len` is
          // driven from `height`, leave it and it is derived from the two
          // lengths and reads AUTO. Four controls for a three-cornered shape is
          // one too many, and this is which one gives way.
          // `area` (P1): the drawn dorsal's area, measured by the join and
          // read by nothing yet — Sv excludes it (a stall-delay device)
          dorsal: { len: 0.34, height: 0.16, width: 0.55, angle: null, area: null },
          vHeight: null, vChord: null, vX: null,
          // THE FIN'S TAPER (P4), tip chord over root chord, as hTaper is the
          // stab's — both read by the frame now (they were declared and dead):
          // the join measures them off the drawn sheets (the 75 % slice over
          // the 25 %), the truss stations sit on that trapezoid
          vTaper: 1.0,
          place: { dx: 0 },
          // twin booms (2026-09-04): the type says two fins on two booms at
          // ±boomX; the FRAME still builds the centreline tail (its post, one
          // FIN node) — cut 1's stated approximation, the two fins' area on
          // the one node, the booms' drag not yet priced
          boomX: null, boomLen: null, boomR: null,
          // G266: THE DRAWN TUBE, whole — where the wing layer rooted it
          // (boomX0, spec x), its taper (tip radius over root) and its oval
          // (height over width; a rod is round). The frame's truss stands
          // inside exactly that tube, on the frame's own trailing-edge line;
          // null = the frame's own derivation (0.15 m inside the trailing edge)
          boomX0: null, boomTaper: null, boomOval: null,
          boomIncl: 0,                    // G267.1: degrees, tail up, about the root
          boomDy: 0,                      // G271: the root's height over the trailing-edge line, m
          // G266.2: the drawn stab's height (frame y) on a twin boom — the
          // panel seats above the booms' crown; null = on the crown
          stabY: null,
          // G2640 (the KEEL row): how far the drawn fin roots BELOW the tail
          // post's top (m, the join measures it); the fin's truss and strips
          // start there. 0 = on the post, as every build before
          vRootDrop: 0 },
  // `stiffness` is the suspension: 1.0 is the mass-scaled default, below that
  // is soft (long travel, bottoms out), above is hard (jars, but holds).
  // type 'taildragger' puts the third wheel at the tail and the mains AHEAD of
  // the CG; 'tricycle' puts a steerable nosewheel forward and the mains BEHIND
  // it. They are different aeroplanes on the ground, not a cosmetic swap: the
  // placement rule inverts, the rest attitude goes from nose-high to level, the
  // steering sign flips, and the autopilot needs its trike rollout.
  // Every section carries its own `place` OFFSETS — from whatever the rules
  // derived, never absolute positions — so a nudge rides along when something
  // upstream moves instead of pinning the component and quietly breaking the
  // aeroplane around it. Move the cabin and a wing you pulled back 0.2 m is
  // still 0.2 m back.
  //
  // They are deliberately NOT constrained to sensible values. Building a
  // machine that will not fly is a mistake the player is allowed to make; the
  // shakedown says so (static margin, nose-over, stands-on) rather than the
  // generator refusing. The clamps below only keep the geometry from becoming
  // degenerate enough to break generation itself.
  // `legDrop` and `twLeg` are the SPLIT SUSPENSION HEIGHT: how far the main
  // axle hangs below the fuselage underside, and how long the third wheel's leg
  // is, set independently. The rest attitude is then whatever those two
  // produce — the same doctrine the tailwheel has always followed (a real
  // spring has a length; the deck angle falls out of it), now applied to the
  // nosewheel as well, which used to work backwards from a fixed 1.2 deg.
  // `camber` leans the MAIN wheels: positive tips their tops outboard. It is
  // not cosmetic — a leaning wheel touches down R*cos(camber) below its axle,
  // so it is one of the two things that set prop clearance, the other being
  // legDrop. See GEN_RULES.legDrop / twLeg for the defaults these override.
  // G133 fairing fields: `legFair`/`twLegFair` are the LEG's own streamline
  // shroud (independent of the wheel's spat at last), `fairTail`/`twFairTail`
  // the tail-droplet length the shell is drawn AND priced with (1 = the
  // G20-era proportions), `fairMat` the layup for the whole set (mass and
  // price; GEN_FAIR_MATS). All defaults reproduce a pre-G133 build exactly —
  // genNormaliseSpec is the migration path, no version bump (the G85 rule).
  gear: { type: 'taildragger', fairing: 'none', twFairing: 'none',
          // MONOWHEEL: one main on the centreline - false here, and the clamp DELETES it unless true (a resolved spec
          // carries the key only on a monowheel; genNormaliseSpec drops the false the defaults fill in)
          mono: false,
          legFair: 'none', twLegFair: 'none',
          fairTail: 1.0, twFairTail: 1.0, fairMat: 'glass',
          suspension: 'bungee',
          track: null, x: null, y: null, wheelR: 0.20,
          twX: null, twY: null, twR: 0.10, stiffness: 1.0,
          legDrop: null, twLeg: null, camber: 0,
          // H2 (G389): the measured floats, or null (the frame sizes a pair)
          floats: null,
          place: { dx: 0, dtrack: 0 } },
  // `regX` places the registration along the body: 0 just aft of the cabin, 1 at
  // the fin. It was pinned at 45-78% of the run, which on a long fuselage put it
  // in the taper where the section halves in width.
  paint: { job: 'full', base: 0xf2c437, trim: 0x1b3a5c, sweep: 0.55, gloss: 0.42, regX: 0.30 },
  // THE AEROPLANE'S FINISH (G105). `paint` above is the GENERATED skin's
  // three-colour scheme, which every aeroplane in the fleet has had since G4.
  // This is the AEROSKIN one: what each section of the cage is made of and
  // what it looks like — the finish, the tint, the tile / roughness / normal
  // multipliers, how flown it looks, and where the markings sit.
  //
  //   finish: { sections: { <sec>: {fin, tint, tile, rough, nrm} },
  //             wear: 0..1,
  //             decals: { regH, regL, regC, regTarget, img* } }
  //
  // NULL IS THE FACTORY FINISH, and it is the default for the same reason
  // `cage` is null by default: every field of it is derivable, so a spec that
  // says nothing gets the aeroplane its construction implies. That is also the
  // whole of the migration — a spec written before this field existed is a
  // spec with no overrides, which is exactly what it meant.
  //
  // AND THAT IS WHY GEN_SPEC_V DOES NOT MOVE FOR THIS. The version exists to
  // give a MIGRATION something to branch on, and there is nothing to branch:
  // genDefaults fills the null and the aeroplane is unchanged. The 5 -> 6 bump
  // is reserved by the ENERGY MODULE arc (see tools/_energy_base.js), whose
  // change to `spec.fuel` really does need one — taking it here for a field
  // that needs no migrator would spend their number on bookkeeping.
  //
  // DELIBERATE GAP: a loaded livery IMAGE is not carried. `decals` holds where
  // the image sits and how big it is, never the pixels — a base64 texture in a
  // build file is a different decision, and one nobody has asked for.
  // Sections are a MAP and not an array on purpose: a section that a build
  // does not have is one this file simply does not mention.
  finish: null,
};

const GEN_PRESETS = { garage: GEN_DEFAULT };

// ---------------------------------------------------------------------------
// NORMALISE. Accepts the old flat shape or the sectioned one and returns the
// sectioned one, with every missing field defaulted from GEN_DEFAULT. This is
// also the migration path: a spec written before a field existed simply gets
// the default, and a field that is `null` stays null so it keeps being derived.
// ---------------------------------------------------------------------------
function genDefaults(target, defaults) {
  for (const k in defaults) {
    const d = defaults[k];
    if (Array.isArray(d)) {
      if (!Array.isArray(target[k]) || !target[k].length) target[k] = genClone(d);
      else target[k] = target[k].map(e =>
        genDefaults(e && typeof e === 'object' ? e : {}, d[0]));
    } else if (d && typeof d === 'object') {
      target[k] = genDefaults(target[k] && typeof target[k] === 'object' ? target[k] : {}, d);
    } else if (target[k] === undefined) {
      target[k] = d;                        // note: an explicit null is KEPT
    }
  }
  return target;
}

// THE SECTIONED KEYS. The sniff below used to be `Array.isArray(r.wings)`
// alone, which is true of every spec the game itself writes and false of every
// PARTIAL one — a file carrying only a cage, or only a paint, took the pre-G3
// flat branch and came out the other side with `controls`, `prop`, `systems`,
// `bracing` and a sectioned `meta` quietly missing, because that branch
// rebuilds `out` field by field from the FLAT names. A spec that names any
// section is a sectioned spec: normalising it is genDefaults' job and nothing
// else's. (G63; the `cage` line below was the one-field patch this replaces.)
// ONLY keys the flat shape CANNOT have. `tail`, `gear`, `cowl` and `paint` are
// deliberately absent from this list: the flat shape carries all four under
// those very names, so sniffing on them would route a genuine old file into
// the sectioned branch and lose it. `wings` keeps its array test because the
// flat name is `wing`, singular.
const GEN_SECTIONED = ['cabin', 'fuselage', 'cage', 'engines', 'controls',
                       'bracing', 'prop', 'systems', 'fuel', 'cargo', 'meta'];
const genIsSectioned = r => Array.isArray(r.wings) ||
  GEN_SECTIONED.some(k => r[k] !== undefined && r[k] !== null);

function genNormaliseSpec(raw) {
  // migrate FIRST, on the clone: a migrator sees the raw shape its vintage
  // actually wrote, before defaulting fills the modern fields in around it.
  const r = genMigrateSpec(genClone(raw && typeof raw === 'object' ? raw : {}));
  // NO LIFT HERE, and that is deliberate. A current spec with a capacity and no
  // vessel list is left exactly as it was written: `energy.vessels` is a
  // DERIVED null, and this file's own rule is that a derived null has to
  // survive a save and a load — "freeze the derived number into the save and
  // it stops following whatever it was derived from". `clampSpec` builds the
  // list at RESOLVE time, which is derivation and the right place for it.
  // GATE BUILD caught the first cut doing it here: the stock spec came back
  // from a round trip carrying a vessel list it never had.
  if (genIsSectioned(r)) {
    const monoSaid = !!(r.gear && typeof r.gear === 'object' && 'mono' in r.gear);   // (before the fill: genDefaults fills in place)
    const d = genDefaults(r, GEN_DEFAULT);
    // (MONOWHEEL: the false the defaults fill in is the absent key - a two-wheel spec carries none, as before the row;
    //  GATE STOL's join-to-master parity read the filled `gear.mono: false` on every saved build as a moved spec)
    if (d && d.gear && d.gear.mono === false && !monoSaid) delete d.gear.mono;
    return d;
  }
  // --- pre-G3 flat shape ---
  const p = r.place || {}, w = r.wing || {}, f = r.fuse || {};
  const out = {
    v: GEN_SPEC_V,
    meta: { name: r.name, reg: r.reg },
    cabin: Object.assign({}, r.cab, { seating: r.seating, pilots: r.pilots,
                                      baggage: r.baggage }),
    cargo: { len: f.cargoLen, kg: r.cargoKg },
    fuel: { litres: r.fuelL },
    fuselage: Object.assign({}, f, { material: r.material }),
    // The cage post-dates the flat shape entirely, so a genuinely old spec
    // never has one, and since G63 a spec that carries one is sniffed as
    // SECTIONED and never reaches here. Kept because a hand-written hybrid
    // costs one field to honour and nothing to leave out.
    cage: r.cage,
    cowl: r.cowl,
    engines: [{ type: r.engine, mount: 'nose',
                place: { dx: p.engineDx, dy: p.engineDy } }],
    wings: [Object.assign({}, w, { place: { dx: p.wingDx, dy: p.wingDy } })],
    bracing: { type: w.strut === false ? 'cantilever' : 'strut' },
    tail: Object.assign({}, r.tail, { place: { dx: p.tailDx } }),
    gear: Object.assign({}, r.gear, { place: { dx: p.gearDx, dtrack: p.gearDtrack } }),
    paint: r.paint,
  };
  delete out.fuselage.cargoLen; delete out.wings[0].strut;
  return genDefaults(out, GEN_DEFAULT);
}

// The flat aliases the generator (61-64) still reads. They are REFERENCES to
// the section objects wherever the value is an object, so a derivation that
// writes through an alias updates the section too.
function genAlias(S) {
  S.wing = S.wings[0];
  S.planes = S.wings;                          // G185: every plane, in order
  S.biplane = S.wings.length >= 2;
  S.cab = S.cabin;
  S.fuse = S.fuselage;
  S.name = S.meta.name; S.reg = S.meta.reg;
  S.material = S.fuselage.material;
  S.engine = S.engines[0].type;
  S.seating = S.cabin.seating; S.pilots = S.cabin.pilots;
  S.baggage = S.cabin.baggage;
  S.fuelL = S.fuel.litres;
  S.cargoKg = S.cargo.kg;
  S.fuse.cargoLen = S.cargo.len;
  S.wing.strut = S.bracing.type === 'strut';
  S.place = {
    wingDx: S.wings[0].place.dx, wingDy: S.wings[0].place.dy,
    engineDx: S.engines[0].place.dx, engineDy: S.engines[0].place.dy,
    tailDx: S.tail.place.dx,
    gearDx: S.gear.place.dx, gearDtrack: S.gear.place.dtrack,
  };
  return S;
}

// THE GARAGE'S MERGE (moved here from src/viewer/garage.js verbatim, SPEC-
// FIXPOINT G1550, so GATE SPECFIX drives the merge the page runs). The join's
// output is an UPDATE to the build: merged per KEY, wings element-wise, every
// other array and the `finish` / `cage` sections replaced whole. A key the
// join does not write keeps its previous value - which is why the join STATES
// every row it owns (GEN_FIELDS `join`; the review's A3 / E2).
const genIsPlain = o => o && typeof o === 'object' && !Array.isArray(o);
function genSpecMerge(base, over) {
  if (!genIsPlain(over)) return over;
  const out = genIsPlain(base) ? Object.assign({}, base) : {};
  for (const k in over) {
    if (Array.isArray(over[k])) {
      // WINGS merge element-wise: the join writes nearly every wing key but
      // not `place`, and a wholesale replace loses it. Every other array —
      // the boom profile, the engine list — is a measurement of a whole
      // thing and replaces as a whole.
      out[k] = (k === 'wings' && Array.isArray(base && base[k]))
        ? over[k].map((w, i) => genSpecMerge(base[k][i], w))
        : over[k];
    } else if (k === 'finish' || k === 'cage' || k === 'sizing') {   // (WS-585: a sizing is one cut, its map whole - a merged map would keep members of another cut)
      // THE FINISH AND THE CAGE REPLACE AS A WHOLE (G105; the cage joined it
      // 2026-09-03), like the arrays above and for the same reason: each is
      // one measurement of one thing, and each is written as DEVIATIONS — so
      // "this row is back at its default" is said by the KEY'S ABSENCE.
      // Deep-merged, a deviation could be put on and never taken off again.
      //
      // THE CAGE HAD EXACTLY THE FINISH'S BUG and nobody noticed, because it
      // only bites on the way BACK. Move a row off its default and the
      // fragment carries it; move it back and the fragment stops mentioning
      // it — and the merge then kept the old value for ever. The user built
      // a side-by-side jodel with a central cowl opening, and the file said
      // tandem with a pair of intakes, because both rows had been off their
      // defaults once (an archetype's seating, the cub's cowl) and coming
      // home was unsayable. Their build carried the tell: `cage.seatLayout`
      // 2 beside `cabin.seating` 'side2' — the same join run writing both,
      // one of them merged and stale, the other a plain value and current.
      // (The user: "the tandem configuration was never in my build.")
      out[k] = over[k];
    } else if (genIsPlain(over[k])) out[k] = genSpecMerge(base && base[k], over[k]);
    else out[k] = over[k];
  }
  // WS-159 (the user's DC-3, 1 Dec: "even when I select steerable" the tail wheel stayed locked): THE GEAR ROWS THE JOIN
  // WRITES ONLY WHEN CHOSEN (the gear page's tail contact, twMode, with the DC-3's old twSwivel; the brakes' hold) are
  // OFF when a whole gear comes home without them - the per-key merge above kept the saved 'lock' for ever. A whole gear
  // is the join's (it states gear.type, tools/_cage_join.js spec.gear = { type }); a patch of other rows is not touched.
  // The join's export, and so every certificate's body hash, is unchanged: absent is still how it says 'steerable'
  if (genIsPlain(over.gear) && over.gear.type != null && genIsPlain(out.gear))
    for (const g of GEN_JOIN_GEAR_WHEN_CHOSEN) if (!(g in over.gear) && !(g === 'twOleo' && over.gear.twX == null) && !(g === 'stiffness' && +out.gear[g] === 1)) delete out.gear[g];   // (the strut: only where the tail wheel was measured; a stiffness of 1 is the default itself)
  return out;
}
// THE CHINOOK STOL (the user, 19 Dec: "the tail wheel ... keeps breaking ... the physics build the wrong structure I think"): its tail went
// from the oleo strut back to the leaf spring, and the merge kept the strut: a rigid steel leg, every spring row unheard. The rest of the
// rows the join writes only when chosen (tools/_cage_join.js: each `else delete spec.gear.X`) had the same hole
const GEN_JOIN_GEAR_WHEN_CHOSEN = ['twMode', 'twSwivel', 'brakes', 'twOleo', 'twLeaves', 'vTip', 'retract', 'lever', 'stiffness', 'sink', 'towHook', 'towLineDaN', 'launchWheel', 'steerDeg'];   // (STEER-2: steerDeg)

// ---- helpers ------------------------------------------------------------
function genClone(o) {
  if (Array.isArray(o)) return o.map(genClone);
  if (o && typeof o === 'object') {
    const r = {};
    for (const k in o) r[k] = genClone(o[k]);
    return r;
  }
  return o;
}
const genClamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
// G3801: THE V FROM THE BOOMS, FOUR WAYS (tail.ivDir: absent = 'downIn', the Shadow's; 'downOut', 'upIn', 'upOut') -
// which way each boom's panel runs, and its lateral reach from the boom's centre plane: an inward panel's is the booms'
// (boomX - ivGap / 2: its tip ivGap / 2 off the centreline), an outward one's tail.ivReach (default boomX - 0.15, the
// inward default's). The panel's own span is the reach over cos(ivAngle)
function genIvDir(t) {
  const d = t && t.ivDir;
  return { up: d === 'upIn' || d === 'upOut', out: d === 'downOut' || d === 'upOut' };
}
function genIvReach(t) {
  const bx = (t && t.boomX) || 1.2, D = genIvDir(t);
  return Math.max(0.2, D.out ? (t.ivReach > 0 ? t.ivReach : bx - 0.15)
                             : bx - 0.5 * (t.ivGap == null ? 0.30 : t.ivGap));
}
// null means "derive it" and must survive clamping — genClamp would coerce it
// to 0 and hand back the lower bound, silently turning every AUTO field into a
// pinned one. Nullable fields go through this.
const genClampN = (v, lo, hi) => (v == null ? null : genClamp(v, lo, hi));

// Thin-airfoil flap effectiveness: the fraction of a full-chord alpha change
// that a hinged rear portion of chord fraction `c` actually delivers.
//   tau = 1 - (theta - sin theta) / pi,   cos theta = 2c - 1
// Raw theory OVERSTATES what a real surface does — gaps, limited throw, adverse
// yaw, a fuselage in the way — so it is never used bare. genTauAt scales it so
// the fleet's own calibrated value is reproduced at that surface's reference
// chord, and theory only supplies the TREND away from it.
const genFlapTau = c => {
  const th = Math.acos(2 * genClamp(c, 0.05, 0.70) - 1);   // 0.70: GEN_TAIL_ENVELOPE's ceiling and a margin
  return 1 - (th - CORE_MATH.sin(th)) / Math.PI;
};
const genTauAt = (c, refC, refTau) => refTau * genFlapTau(c) / genFlapTau(refC);

// NACA 4-digit digits -> {m, p, t} as fractions of chord.
function nacaParts(code) {
  const d = String(code | 0).padStart(4, '0');
  return { m: +d[0] / 100, p: Math.max(0.05, +d[1] / 10), t: +d.slice(2) / 100 };
}

// Keep the parameter space inside an envelope this chantier has flown. The
// editor calls this on every change, so a slider can never build something the
// structure rules were not written for.
// G185: ONE PLANE'S CONTROL SURFACES — the aeroplane's block and a second
// plane's own, clamped by the same lines
function clampControls(ct) {
  ct.flap = ct.flap || { type: 'none', span: 0.50, chord: 0.20 };
  ct.aileron = ct.aileron || { span: 0, chord: 0.22 };
  if (!GEN_FLAPS[ct.flap.type]) ct.flap.type = 'none';
  // a span of 0 is a plane WITHOUT ailerons (a biplane's upper plane,
  // usually) and is admitted as such; anything else is clamped as before
  ct.aileron.span = ct.aileron.span > 0 ? genClamp(ct.aileron.span, 0.15, 0.55) : 0;
  ct.aileron.chord = genClamp(ct.aileron.chord == null ? 0.22 : ct.aileron.chord, 0.10, 0.35);
  // the flap gets whatever semispan the aileron leaves, less a 4% gap for the
  // break between them — they cannot share a section
  ct.flap.span = genClamp(ct.flap.span == null ? 0.50 : ct.flap.span, 0.10,
                          Math.max(0.10, 1 - ct.aileron.span - 0.04));
  ct.flap.chord = genClamp(ct.flap.chord == null ? 0.20 : ct.flap.chord, 0.10, 0.40);
}

// THE PAIR'S RULE (biplane audit, 2026-09-21): a biplane's two planes stand
// in DIFFERENT BANDS of the fuselage — the upper on the roof or a cabane
// (high, parasol), the lower on the belly or through the waist (low, mid).
// G185's rank test (|rank0 - rank1| < 0.5, ranks 0 / 0.5 / 1 / 1.5) let two
// same-band pairs through: a 'parasol' second plane over a 'high' first
// (35 cm apart — the "extra wing" the playtest saw when the second wing was
// switched on), and 'mid' over 'low' (36 cm apart, both through the cabin).
// The first plane keeps what it says; the second is coerced to the far
// side of the other band. One function, so the spec clamp, the editor's
// row and the design tile's seed cannot disagree about which pairs exist.
const GEN_UPPER_BAND = { high: 1, parasol: 1, low: 0, mid: 0 };
function genPlanePair(pos0, pos1) {
  const b0 = GEN_UPPER_BAND[pos0], b1 = GEN_UPPER_BAND[pos1];
  if (b0 == null) return pos1;
  if (b1 != null && b1 !== b0) return pos1;
  return b0 ? 'low' : 'parasol';
}

// THE WING'S FLOWN ENVELOPE (G1283, the CONFIGURATIONS §9 sliders) — the
// bounds clampWing cuts a plane to, declared once (GEN_TAIL_ENVELOPE's
// pattern) so the editor's wing rows can reach exactly this and SAY when the
// resolver moved a value, instead of a slider that silently stops mattering.
// Metres; `spanPerChord` bounds span / chord; `taper` is tip over root chord.
// Widen here, nowhere else.
// G3503 (DC3-BUILD, 2026-10-23, the user: "On the DC3, we'll go full size"):
// THE BIG ENVELOPE. A wing asked WIDER than span[1] (18 m: every build the
// garage made before the DC-3) is a big aeroplane, and `big` widens its rows:
// the span to 30 m, the root chord to 5 m, the leading edge to 9 m aft of the
// firewall (a DC-3 is 29 m x 4.4 m, its root LE ~4.5 m aft of the windscreen
// base) - and with it the cabin, the tail arm and the tail (GEN_FIELDS
// clampBig, GEN_TAIL_ENVELOPE.big), the gear and the fuel (clampSpec, genBig).
// A build that asks 18 m or less is clamped by exactly the numbers above, so
// nothing it draws moves (the metal Cessna's drawn 1.51 m cabin is held to
// its 1.45, as ever). The editor's rows reach the big envelope.
// NEW-SHAPES-1 (the user, 27 Oct, matching a Camel and a Tiger Moth to reference models: "our settings for the
// biplanes are too restrictive, and the sliders too. We should freely set both wings sizes"): the leading edge to
// 1.2 m AHEAD of the firewall (an upper plane overhanging its engine - the DH.82's 0.52 m, the Camel's 0.26 off the
// physics datum - was held at 0.20), the second plane's up / down to -1.0 .. +1.5 m, and `second`: the second
// plane's own size floor (a short lower plane - a sesquiplane's - was held to the first plane's 6.5 m and 0.80 m).
// Only a wing the old numbers clamped moves.
// The chord to 3.0 m (the Spitfire's elliptic wing, 27 Oct: 2.55 m on the centreline, 11.2 m of span).
// DC3-EDITABLE (the user, 7 Nov: "supports the wider range, allowing us to build wider planes"): the big box to a
// ~40 m class - the span to 40 m, the chord and the crank chord to 6 m, the leading edge to 12 m aft (a DC-4's 35.8 m
// x 5.8 m, a C-130's 40.4 m x 4.9 m); its tail, cabin, tail arm, gear and fuel with it. Past 18 m only, as before:
// the DC-3 sits inside the old big box, so nothing it flies moves; the small box is unchanged.
// SPIT-FORE (the user, 1 Dec, the Spitfire: "I need to get the wing further fore, but a limit does not let me, remove it.
// Atm it tips over because the engine is so heavy"): the leading edge to 2.5 m AHEAD of the firewall (was 1.2) - a long-
// nosed fighter's wing (the Spitfire's root LE sits under its long Merlin bay, its mains on the front spar, ahead of the
// CG) - and the wing's fore / aft nudge (placeDx) with it. The one bound kept is this NAMED envelope floor, the
// FIREWALL-REACH: a root drawn further forward than 2.5 m ahead of the firewall stands in the engine bay of every
// nose-engine build the garage makes (a 1.5-2.3 m cowl and the disc ahead of it) - the prop's clearance row (aid.prop)
// then says so. Only a wing the old floor clamped moves.
const GEN_WING_ENVELOPE = {
  chord: [0.80, 3.00], span: [6.5, 18.0], spanPerChord: [4.0, 20.0],
  taper: [0.45, 1.0], xLE: [-2.50, 3.00],   // SPIT-FORE: the FIREWALL-REACH floor (-1.20 until 1 Dec)
  // THE SLENDER WING'S TAPER (the LS4, 13 Nov; re-pinned for L40c's WINGROWS 15 Nov): a sailplane's outer panel runs
  // to 0.40 of its root (0.36 m on 0.90) where the 0.45 floor held it at 0.405 - so a wing whose span is at least
  // `spanPerChord` root chords (the LS4's 16.7; every validated card's under 10) tapers to `taper`; every other wing
  // keeps the 0.45 floor, its rows to the bit (genTaperLo)
  slender: { spanPerChord: 14, taper: 0.35 },
  placeDx: [-2.5, 1.8], placeDy: [-1.0, 1.5],
  // G3579 (DC3-2, the reference model's fit): a big wing's taper to 0.25 (the DC-3's outer panel, 4.63 -> 1.4 m) and its
  // crank chord to the big chord (its constant-chord centre section, 4.63 m) - past 18 m only: every validated build's
  // wing is inside the small box, which is unchanged
  big: { chord: [0.80, 6.00], span: [6.5, 40.0], xLE: [-2.50, 12.0], taper: [0.25, 1.0], crankChord: [0.55, 6.00] },
  second: { chord: 0.40, span: 2.0, spanPerChord: 2.0 },
};
// is a wing of this span a big aeroplane's? / the envelope it is clamped by / is this spec a big aeroplane?
function genEnvBig(span) { return +span > GEN_WING_ENVELOPE.span[1]; }
// the taper's floor for a wing of this span and root chord in envelope E (GEN_WING_ENVELOPE.slender)
function genTaperLo(E, span, chord) {
  const SL = GEN_WING_ENVELOPE.slender;
  return SL && +chord > 0 && +span / +chord >= SL.spanPerChord ? Math.min(E.taper[0], SL.taper) : E.taper[0];
}
function genWingEnv(span) { return genEnvBig(span) ? Object.assign({}, GEN_WING_ENVELOPE, GEN_WING_ENVELOPE.big) : GEN_WING_ENVELOPE; }
function genBig(S) {
  const w = S && (Array.isArray(S.wings) ? S.wings[0] : S.wing);
  // MASTER-GREEN (8 Nov): on the span the wing FLIES (genWingSize), not the span asked - clampSpec reads genBig for the
  // fuel, the vessels and the clampBig rows BEFORE clampWing runs, and a 40 m request on a 0.2 m chord (it flies 16 m)
  // took the big aeroplane's caps (GATE GEN's wild spec: 4 000 L). A wing asked at 18 m or under is never big: the old
  // answer, no clamp run (and a wing with no chord to clamp by - a partial spec - keeps the asked answer)
  if (!(w && genEnvBig(w.span))) return false;
  const sp = genWingSize(w, 0).span;
  return isFinite(sp) ? genEnvBig(sp) : true;
}
// THE WING'S SIZE, clamped (chord and span; the plane's index k: a second plane's own floor) - clampWing's first lines,
// lifted so genBig reads the same clamp; w is not touched
function genWingSize(w, k) {
  // NEW-SHAPES-1: the second plane sized freely below the first plane's floor (GEN_WING_ENVELOPE.second)
  const envOf = sp => { const E0 = genWingEnv(sp);       // G3503: the big envelope past 18 m asked
    return k > 0 ? Object.assign({}, E0, { chord: [GEN_WING_ENVELOPE.second.chord, E0.chord[1]],
      span: [GEN_WING_ENVELOPE.second.span, E0.span[1]], spanPerChord: [GEN_WING_ENVELOPE.second.spanPerChord, E0.spanPerChord[1]] }) : E0; };
  let E = envOf(w.span);
  const big = genEnvBig(w.span);
  let chord = genClamp(w.chord, ...E.chord);
  let span = genClamp(w.span, Math.max(E.span[0], E.spanPerChord[0] * chord),
                              Math.min(E.span[1], E.spanPerChord[1] * chord));
  // G3579: THE ENVELOPE OF THE SPAN THAT FLIES. A wing asking past 18 m on a chord whose aspect holds it under (19.4 m on
  // 0.89: held at 17.9) took the big envelope here and the small one on the next resolve - its crank chord flew 3.74 m,
  // then 2.10 (GATE WINGROWS' sweep). Read again off the clamped span and, if that is the other envelope, clamped again by
  // it: a wing that is small or big from the start takes exactly the path it always did
  if (genEnvBig(span) !== big) {
    E = envOf(span);
    chord = genClamp(w.chord, ...E.chord);
    span = genClamp(span, Math.max(E.span[0], E.spanPerChord[0] * chord),
                          Math.min(E.span[1], E.spanPerChord[1] * chord));
  }
  return { chord, span, E };
}

// G185: ONE PLANE'S CLAMP. Lifted out of clampSpec so a biplane's second
// plane is clamped by the same lines as the first (every wing key lives on
// each entry of wings[]); the text is the old block verbatim.
function clampWing(w, S, k) {
  // G185: the SECOND plane's own keys. stagger is metres its leading edge
  // sits AFT of the first plane's (the trunk's fore/aft sign; classic
  // positive stagger, upper forward, is a lower plane aft). Its controls,
  // when it carries any, are clamped as the aeroplane's are.
  if (k > 0) {
    w.stagger = genClamp(w.stagger == null ? 0.35 : w.stagger, -2.5, 2.5);
    if (w.controls && typeof w.controls === 'object') clampControls(w.controls);
    else w.controls = null;
  }
  // 2026-09-04: the envelope opened for the SAILPLANE class (the user: "you
  // should be able to enable the motor glider") — 0.80 m chord and 18 m span,
  // aspect ratio to 20. Every build inside the old 1.15-2.10 / 6.5-14 box is
  // untouched; GATE GEN's wild spec still clamps, and the sail archetype's
  // circuit is the new corner's flight test.
  // the size (chord, span, and the envelope the rest of the plane is clamped by): genWingSize, the clamp genBig reads
  const Z = genWingSize(w, k);
  let E = Z.E;
  w.chord = Z.chord; w.span = Z.span;
  w.taper = genClamp(w.taper, genTaperLo(E, w.span, w.chord), E.taper[1]);
  w.dihedral = genClamp(w.dihedral, 0, 6);
  // Quarter-chord sweep, degrees, positive aft. At the speeds this game flies
  // sweep buys nothing aerodynamically — it is a compressibility device — so it
  // is here as a BALANCE tool: it walks the aerodynamic centre aft without
  // moving the spar root off its frame. It costs lift-curve slope either way,
  // which is why forward sweep is allowed and is not free.
  w.sweep = genClamp(w.sweep || 0, -15, 30);
  // The wing's fore-aft STATION, now that the join measures it off the built
  // wing's anchor (G52). Nullable — left alone it keeps the noseGap-derived
  // default. The envelope spans a wing rooted on the firewall to one rooted
  // well down the cabin; static margin is the honest consequence either way,
  // and the shakedown posts it.
  w.xLE = genFieldClamp('wings[].xLE', w.xLE, S);
  w.yRoot = genClampN(w.yRoot, -1.0, 3.0);                  // G266.1
  if (!GEN_TIPS[w.tip]) w.tip = 'rounded';
  // G2820: the STOL record - normalised, and GONE when nothing is on (null
  // and absent are both "off", and neither may reach the resolved spec: a
  // key there moves genCertKey's hash on an aeroplane that flies the same)
  if ('stol' in w) { const st = genStolOf(w.stol); if (st) w.stol = st; else delete w.stol; }
  // THE ELLIPTIC PLANFORM: one curve, so no crank; its tip IS the ellipse's
  // closing (the 'elliptic' tip's Oswald factor and loft arc stand for it)
  if (w.plan !== 'elliptic') { w.plan = null; w.planAxis = null; }
  else {
    w.planAxis = genClamp(w.planAxis == null ? 0.30 : +w.planAxis, 0.10, 0.50);
    w.crankAt = 0;
    w.tip = 'elliptic';
  }
  // HULL-B26: THE TIP'S OWN SHAPE (GEN_TIP_SHAPE) - on a tip that has a bow, each number clamped, and kept only where it
  // is off the kind's own (absent = the kind: no key moves the hash of a wing that is drawn and flown the same)
  if ('tipShape' in w) {
    const T = w.tipShape, K = GEN_TIPS[w.tip], G = GEN_TIP_SHAPE, o = {};
    if (T && typeof T === 'object' && K && K.bow > 0 && w.plan !== 'elliptic') {
      const put = (key, r, own) => { const v = +T[key]; if (T[key] != null && Number.isFinite(v)) { const c = genClamp(v, r[0], r[1]); if (Math.abs(c - own) > 1e-9) o[key] = c; } };
      put('bow', G.bow, K.bow); put('droop', G.droop, K.droop || 0); put('full', G.full, 1);
    }
    if (Object.keys(o).length) w.tipShape = o; else delete w.tipShape;
  }
  // THE HUB: the centre section's rows across (63_gen_wing; the wing layer shapes them) - 3..48, absent otherwise
  if ('centreRows' in w) { const n = Math.round(+w.centreRows); if (n > 2) w.centreRows = Math.min(48, n); else delete w.centreRows; }
  // TIP-SKID: the skid's depth under the skin, clamped; absent, zero or not a number = none (the key gone). The first
  // plane's only (the frame hangs it on plane 0's tip joint)
  if ('tipSkid' in w) {
    const h = +w.tipSkid;
    if (k === 0 && Number.isFinite(h) && h > 0) w.tipSkid = genClamp(h, GEN_TIP_SKID.h[0], GEN_TIP_SKID.h[1]); else delete w.tipSkid;
  }
  // GLIDERS (WS-524): THE ROOT SPAR CAPS (GEN_RULES.sparCap) - the first plane's only, x over the class rule; absent or 1 = none
  // GLIDERS (WS-558): A LAMINAR SECTION (GEN_RULES.laminar) - 1 or absent
  if ('laminar' in w) { if (+w.laminar === 1) w.laminar = 1; else delete w.laminar; }
  if ('sparCap' in w) { const x = +w.sparCap; if (k === 0 && Number.isFinite(x) && x > 1) w.sparCap = Math.round(genClamp(x, 1, GEN_RULES.sparCap.max) * 100) / 100; else delete w.sparCap; }
  // QOL 6 / WS-082: THE PROFILE END PLATE (63_gen_wing) - the first plane's only, its numbers held to their rows' ranges;
  // anything else (null, not an object) is deleted: absent = the flat plate, the bytes it was
  if ('tipPlate' in w) {
    const T = w.tipPlate, n = (v, lo, hi, d) => Number.isFinite(+v) ? genClamp(+v, lo, hi) : d;
    if (k === 0 && T && typeof T === 'object')
      w.tipPlate = { k: n(T.k, 1, 1.5, 1.15), top: n(T.top, 0, 1, 0), bot: n(T.bot, 0, 1, 0),
                     fore: n(T.fore, 0, 0.5, 0.05), aft: n(T.aft, 0, 0.5, 0.05), h: n(T.h, 0.6, 4, 1) };
    else delete w.tipPlate;
  }
  // AIRBRAKES (GEN_RULES.airbrake): the first plane's only - its span's two fractions (at least 4 % of the semispan
  // apart) and its plate's height; anything else, or another plane's, the key gone
  if ('airbrake' in w) {
    const A = w.airbrake, R = GEN_RULES.airbrake;
    if (k === 0 && A && typeof A === 'object' && Number.isFinite(+A.z0) && Number.isFinite(+A.z1) && Number.isFinite(+A.h)) {
      const z0 = genClamp(+A.z0, R.z[0], R.z[1] - 0.04), z1 = genClamp(+A.z1, z0 + 0.04, R.z[1]);
      w.airbrake = { z0, z1, h: genClamp(+A.h, R.h[0], R.h[1]) };
    } else delete w.airbrake;
  }
  // CRANK: a second wing section, and only a second. `crankAt` is the break
  // station as a fraction of the semispan; 0 means a single straight panel.
  // This is the Jodel's wing — a flat centre section and sharply dihedralled
  // outer panels — which is a real structure, not a styling choice: the crank
  // is where the outer panel bolts to the centre section.
  w.crankAt = genClamp(w.crankAt || 0, 0, 0.85);
  if (w.crankAt > 0 && w.crankAt < 0.15) w.crankAt = 0;
  w.dihedralOut = genFieldClamp('wings[].dihedralOut', w.dihedralOut);
  // G140: the three stations. Chord at the crank inside the chord clamp;
  // the offsets inside the sweep clamp's own reach (tan 30 deg of the
  // exposed semispan — the same envelope the angle always had). Null stays
  // null: it is the derive-from-sweep contract, not a value.
  {
    const reach = Math.tan(30 * Math.PI / 180) *
                  Math.max(0.5, 0.5 * w.span - 0.3);
    if (w.crankChord != null)
      w.crankChord = genClamp(w.crankChord, ...(E.crankChord || [0.55, 2.10]));
    if (w.tipX != null) w.tipX = genClamp(w.tipX, -reach, reach);
    if (w.crankX != null) w.crankX = genClamp(w.crankX, -reach, reach);
    // G189: loft cuts are finite stations strictly inside the semispan,
    // sorted, at most four; anything else is no cut at all
    if (w.cuts != null) {
      const semi = 0.5 * w.span;
      const cs = (Array.isArray(w.cuts) ? w.cuts : [])
        .map(Number).filter(z => isFinite(z) && z > 0.05 && z < semi - 0.05)
        .sort((a, b) => a - b).slice(0, 4);
      w.cuts = cs.length ? cs : null;
    }
    // a crank field without a crank is a claim about a station that does
    // not exist — nulled, same rule as dihedralOut's "left alone" line
    if (!(w.crankAt > 0)) { w.crankChord = null; w.crankX = null; }
  }
  w.incidence = genClamp(w.incidence, -1, 4);
  w.washout = genClamp(w.washout, 0, 4);
  w.panels = genClamp(w.panels | 0, 2, 5);
  const n = nacaParts(w.naca);
  w.naca = (genClamp(Math.round(n.m * 100), 0, 6) * 1000)
         + (genClamp(Math.round(n.p * 10), 2, 6) * 100)
         + genClamp(Math.round(n.t * 100), 9, 18);
  // G185: 'parasol' — on a cabane, this far above the roof
  if (!['high', 'mid', 'low', 'parasol'].includes(w.position)) w.position = 'high';
  w.cabaneH = genClampN(w.cabaneH, 0.25, 1.20);
  // the centre section over the cabin. NOTE the path: this is `wings[].centre`,
  // not `cabin.wingBay` — the transfer spec named it the latter, and the latter
  // exists nowhere. The enum is `glass`, not `skylight`, for the same reason.
  // G185: 'cutout' — the trailing edge of the centre section cut back over
  // the cockpit, the classic view from a biplane's seat
  if (!GEN_CENTRE_KEYS.includes(w.centre)) w.centre = 'solid';
  w.centreW = genClampN(w.centreW, 0.2, 3.0);                    // G274
  if (w.beam !== 'off') w.beam = 'on';                              // T2.3 (48)
  // placement: generous bounds, because the point is to allow bad aeroplanes.
  // These stop the geometry going degenerate, nothing more.
  w.place.dx = genFieldClamp('wings[].place.dx', w.place.dx);
  w.place.dy = genFieldClamp('wings[].place.dy', w.place.dy);

}

// THE TAIL'S FLOWN ENVELOPE (TAIL CHANTIER 2 P1) — the bounds clampSpec
// cuts the tail rows and the control chords to, declared once so the JOIN
// can read them and SAY when a DRAWN value is cut (an ERRS row on the
// build: "the drawn tail is not the flown tail"), instead of the silent cut
// that hid every over-size drawing until 2026-09-07. Metres, and chord
// FRACTIONS for the controls. Widen here, nowhere else.
const GEN_TAIL_ENVELOPE = {
  // PC6-TAIL (2026-11-12): the stab's span to 6.0 m and the fin's height to 3.0 m (were 4.5 / 2.2). A 2.8 t STOL
  // utility aeroplane under 18 m of wing - the Pilatus PC-6/B2-H4, a 5.13 m tailplane and a ~2.5 m fin - flew
  // clamped. Nothing downstream was sized to the old ceiling: the stab truss takes 2..4 bays on any span, the fin the
  // same up the post, the polars read hSpan^2/Sh and vHeight^2/Sv, mass and inertia are billed per bay off the area,
  // and the big envelope below already flies an 8 m stab and a 4.3 m fin. A tail inside the old bounds is not touched
  // (the clamp is the identity there); only a value the old ceiling cut moves.
  hSpan: [1.50, 6.00], hChord: [0.40, 1.60],
  vHeight: [0.60, 3.00], vChord: [0.40, 1.80],
  // G3503 (DC3-BUILD): A BIG AEROPLANE'S TAIL (genBig: a wing over 18 m) - the
  // DC-3's 8.2 m x 2.25 m stab and its 3 m fin of 2.9 m chord, with headroom
  // (DC3-EDITABLE: the ~40 m class's - a 12 m x 4 m stab, a 5.5 m fin of 4.5 m chord)
  big: { hSpan: [1.50, 12.0], hChord: [0.40, 4.00], vHeight: [0.60, 5.50], vChord: [0.40, 4.50] },
  // P3: re-cut to what a DRAWN control can be — the Cub reference reads a
  // 35 % rudder, a horn-balanced tailplane reaches 60 % (measured on the
  // stock); the thin-airfoil tau formula holds to 0.70
  elevChord: [0.15, 0.65], rudChord: [0.15, 0.65],
  // P4: the trapezoid the truss stands on — tip over root chord
  hTaper: [0.35, 1.0], vTaper: [0.35, 1.0],
  // (REAL-CANON, A0 13 Nov: PETREL-LS's floor, 0.15, holds only for a tail stated `drawn` - its card's tailDrawn row)
  drawnTaperLo: 0.15,
};
// TAIL-ENV (10 Dec): THE LIMITS OF ONE TAIL - a big aeroplane's or not, stated `drawn` or not - key by key. clampSpec cuts by
// it and the garage's join SAYS the cut by it: the join kept its own reading without the drawn floor, so the bench refused to
// measure the stock Super Petrel ("the drawn vTaper 0.235 ... flies clamped") while 0.235 flew as drawn. GATE JOIN
function genTailEnv(big, drawn) {
  const E = Object.assign({}, GEN_TAIL_ENVELOPE, big ? GEN_TAIL_ENVELOPE.big : null);
  if (drawn) for (const k of ['hTaper', 'vTaper']) E[k] = [GEN_TAIL_ENVELOPE.drawnTaperLo, E[k][1]];
  delete E.big; delete E.drawnTaperLo;
  return E;
}

// THE FIELD REGISTRY (SPEC-FIXPOINT G1550-G1559, the 2026-10-04 review's E3).
// A field's default, its clamp, the way resolveSpec treats it and whether the
// editor's join states it were kept by hand in four places (GEN_DEFAULT,
// clampSpec, resolveSpec, tools/_cage_join.js), and the review's A2, A3, B8,
// B9 and the tailY finding were drift between them. Declared once here, for
// every field those findings touch; clampSpec and resolveSpec read the clamp
// from it, GATE SPECFIX walks it (the default against GEN_DEFAULT, the clamp
// idempotent, every offset consumed exactly once, every join row stated in
// both states and surviving the garage's merge on -> off -> commit).
//   def    GEN_DEFAULT's value (null = derived)
//   clamp  [lo, hi] - bounds an override AND the derivation (see `rule`)
//   rule   'derive'  null = resolveSpec derives it (`auto` is its key in
//                     R.auto); put() cuts the derived value to `clamp` too, so
//                     a resolved spec re-fed to resolveSpec is a fixed point
//                     (B8: a derived tail arm of 8.99 m flew past the 6.5 m
//                     envelope that the next pass then cut - the CG corners
//                     of that build were a shorter aeroplane)
//          'offset'  a nudge CONSUMED ONCE into `into` and zeroed on the
//                     resolved spec (recorded in S._offsets) - A2: applied
//                     additively on every pass, so re-resolving a resolved
//                     spec moved the wing / the tail / the tail-end section
//                     again
//          'frame'   a nudge genFrame applies to its own choice (gear.x /
//                     track); the choice is kept in S._frame by buildGen, so
//                     a re-fed resolved spec rebuilds the same placement
//          'pass'    applied where it is read, every pass, never written
//                     back (idempotent by construction)
//          'input'   a plain input, clamped
//   join   the editor's join OWNS the row: it states it in every state (the
//          default included) - A3: a row written only when off its default
//          was kept for ever by the garage's per-key merge. `states` lists
//          what it writes; `with` names the keys a state nulls.
const GEN_FIELDS = {
  // ---- derived, clamped at derivation (B8) ----
  // The cabin's floor reaches THIS seating's own derived cabin (`seatFloor`:
  // the drone's 0.20 x 0.30 x 0.55 sits under the 0.28 / 0.75 / 0.60 floors,
  // which cut its DERIVED cabin on the second pass only); every other
  // seating's table cabin is inside the floors, so a measured cabin is cut
  // exactly as before.
  // G3503 (DC3-BUILD): `clampBig` is a BIG aeroplane's (genBig: a wing over 18 m) - here
  // a DC-3's cabin box (outside the skin, the join's datum: ~2.5 m wide, ~2.6 m deep,
  // 9.1 m long) with headroom; a cabin longer than 2.6 m gets frames along it
  // (61_gen_frame G3504), so the wing and the mains never sit inside one long bay
  // (DC3-EDITABLE: the ~40 m class's - 3.6 m wide, 3.6 m deep, 14 m long; the tail post to 26 m, the surfaces to 27 m)
  // CABIN-1 (the user, 21 Dec, the cabin planes - Caravan, Otter, Bonanza, Baron, Seneca, Seastar: "physics follows the
  // drawing"): LIMITS-UP's rule for the cabin's WIDTH and LENGTH too - a drawn cabin reaches the big aeroplane's bounds at
  // any span (a Caravan's 1.6 m wide, ~4 m long box flew 1.50 x 2.60); a derived cabin keeps its old bounds (clampAuto)
  'cabin.halfW':   { def: null, clamp: [0.28, 1.80], clampAuto: [0.28, 0.75], clampBig: [0.28, 1.80], seatFloor: 'halfW', rule: 'derive', auto: 'cab.halfW' },
  // LIMITS-UP (the user, 16 Dec: "The Beaver needed extension and the physics should follow. These are arbitrary limits."):
  // a measure the drawing STATES reaches the big aeroplane's own upper bound at any span - the Beaver's 7.23 m tail arm and
  // 1.64 m cabin flew 6.50 and 1.45. `clampAuto` is the DERIVED value's bound, as it was: a derived arm must not run away
  // (B8's 8.99 m), and an aeroplane that states nothing flies the same numbers as before
  'cabin.h':       { def: null, clamp: [0.75, 3.60], clampAuto: [0.75, 1.45], clampBig: [0.75, 3.60], seatFloor: 'h', rule: 'derive', auto: 'cab.h' },
  'cabin.len':     { def: null, clamp: [0.60, 14.0], clampAuto: [0.60, 2.60], clampBig: [0.60, 14.0], seatFloor: 'len', rule: 'derive', auto: 'cab.len' },   // (CABIN-1)
  'cabin.canopy.reach':   { def: null, clamp: [0, 1], rule: 'derive', auto: 'cabin.canopy.reach' },
  'cabin.canopy.x1':      { def: null, clamp: [0, 14], rule: 'derive', auto: 'cabin.canopy.x1' },   // (9 -> 14, Deform 25 Dec: the DC-3 DERIVES 9.974 - the derive is not clamped - so its resolved spec built again was cut to 9, another canopy, GATE SIZECORE F; no card writes one past 8)
  'cabin.canopy.wsAngle': { def: null, clamp: [22, 80], rule: 'derive', auto: 'cabin.canopy.wsAngle' },
  'fuselage.cowlDeck':    { def: null, clamp: [0.50, 1.00], rule: 'derive', auto: 'fuse.cowlDeck' },
  'wings[].xLE':          { def: null, clamp: GEN_WING_ENVELOPE.xLE, clampBig: GEN_WING_ENVELOPE.big.xLE, rule: 'derive', auto: 'wing.xLE' },
  'wings[].dihedralOut':  { def: null, clamp: [0, 20], rule: 'derive', auto: 'wing.dihedralOut' },
  // G3503 (DC3-BUILD): a big aeroplane's tail post to 20 m (the DC-3's ~17.8 m from the windscreen base)
  'fuselage.tailArm':     { def: null, clamp: [2.00, 26.0], clampAuto: [2.00, 6.50], clampBig: [2.00, 26.0], rule: 'derive', auto: 'fuse.tailArm' },
  'tail.hX':       { def: null, clamp: [2.00, 27.0], clampAuto: [2.00, 9.00], clampBig: [2.00, 27.0], rule: 'derive', auto: 'tail.hX' },
  'tail.vX':       { def: null, clamp: [2.00, 27.0], clampAuto: [2.00, 9.00], clampBig: [2.00, 27.0], rule: 'derive', auto: 'tail.vX' },
  // B9: the AREAS had no clamp at all - a 0 or a negative from a hand spec
  // or the console reached the lattice as a NaN chord. The bounds are a
  // non-degenerate tail, not a taste: the envelope's own spans x chords
  // (4.5 x 1.6 = 7.2 m2 a tailplane, twice 2.2 x 1.8 a pair of boom fins)
  // with headroom for the volume rule on the largest wing.
  // (G3503: a big aeroplane's to 27 m2 a stab - 9 x 3, its envelope - and 15 / 20 the fins; DC3-EDITABLE: 48 m2 - 12 x 4 -
  // and 25 / 30)
  'tail.Sh':       { def: null, clamp: [0.20, 12.0], clampBig: [0.20, 48.0], rule: 'derive', auto: 'tail.Sh', join: 'measure' },
  'tail.Sv':       { def: null, clamp: [0.10, 10.0], clampBig: [0.10, 25.0], rule: 'derive', auto: 'tail.Sv', join: 'measure' },
  'tail.Svt':      { def: null, clamp: [0.20, 14.0], clampBig: [0.20, 30.0], rule: 'derive', auto: 'tail.Svt', join: 'measure' },
  'tail.hSpan':    { def: null, clamp: GEN_TAIL_ENVELOPE.hSpan, clampBig: GEN_TAIL_ENVELOPE.big.hSpan, rule: 'derive', auto: 'tail.hSpan', join: 'measure' },
  'tail.hChord':   { def: null, clamp: GEN_TAIL_ENVELOPE.hChord, clampBig: GEN_TAIL_ENVELOPE.big.hChord, rule: 'derive', auto: 'tail.hChord', join: 'measure' },
  'tail.vHeight':  { def: null, clamp: GEN_TAIL_ENVELOPE.vHeight, clampBig: GEN_TAIL_ENVELOPE.big.vHeight, rule: 'derive', auto: 'tail.vHeight', join: 'measure' },
  'tail.vChord':   { def: null, clamp: GEN_TAIL_ENVELOPE.vChord, clampBig: GEN_TAIL_ENVELOPE.big.vChord, rule: 'derive', auto: 'tail.vChord', join: 'measure' },
  'tail.vSweep':   { def: null, clamp: [-20, 60], rule: 'derive', auto: 'tail.vSweep' },
  'tail.dorsal.angle': { def: null, clamp: [8, 80], rule: 'derive', auto: 'tail.dorsal.angle' },
  'prop.D':        { def: null, clamp: [0.20, 4.00], rule: 'derive', auto: 'prop.D' },
  'cowl.halfW':    { def: null, clamp: [0.05, 1.10], rule: 'derive', auto: 'cowl.halfW' },
  'cowl.top':      { def: null, clamp: [0.03, 1.10], rule: 'derive', auto: 'cowl.top' },
  'cowl.bot':      { def: null, clamp: [0.03, 1.10], rule: 'derive', auto: 'cowl.bot' },
  'gear.legDrop':  { def: null, clamp: [0.15, 1.20], clampBig: [0.15, 1.80], rule: 'derive', auto: 'gear.legDrop' },   // G3503: a DC-3's oleo under its nacelle
  // The ride height's floor reaches what its own derivation produces: the
  // legDrop row's 1.20 m leg (-0.02 - 1.20) and a 4 m disc's clearance. The
  // old -0.90 cut a derived stance on the second pass only, so the corners of
  // a long-legged build stood 30 cm lower than its stand.
  'gear.y':        { def: null, clamp: [-2.40, 0.90], rule: 'derive', auto: 'gear.y' },
  // ---- offsets ----
  'wings[].place.dx': { def: 0, clamp: GEN_WING_ENVELOPE.placeDx, rule: 'offset', into: ['wings[].xLE'] },
  'tail.place.dx':    { def: 0, clamp: [-1.5, 1.5], rule: 'offset', into: ['tail.hX', 'tail.vX'] },
  'fuselage.tailY':   { def: 0, clamp: [-0.60, 0.80], rule: 'offset', into: ['fuselage.tailBot', 'fuselage.tailTop'] },
  'gear.place.dx':    { def: 0, clamp: [-0.80, 1.20], rule: 'frame', into: ['gear.x'] },
  'gear.place.dtrack': { def: 0, clamp: [-0.80, 1.50], rule: 'frame', into: ['gear.track'] },
  'wings[].place.dy': { def: 0, clamp: GEN_WING_ENVELOPE.placeDy, rule: 'pass' },
  'engines[].place.dx': { def: 0, clamp: [-0.60, 0.45], rule: 'pass' },
  'engines[].place.dy': { def: 0, clamp: [-0.30, 0.40], rule: 'pass' },
  // ---- the rows the join owns (A3 / E2) ----
  'cabin.glazing':     { def: 'bubble', rule: 'input', join: { states: ['glass', 'none'] } },
  'fuselage.covering': { def: 'skin', rule: 'input', join: { states: ['skin', 'open'] } },
  'tail.type':         { def: 'conventional', rule: 'input',
                         join: { states: ['conventional', 'v', 'twinBoom'],
                                 with: { conventional: ['tail.vAngle', 'tail.Svt', 'tail.boomX', 'tail.boomLen', 'tail.boomR', 'tail.boomX0',
                                                        'tail.boomTaper', 'tail.boomOval', 'tail.boomIncl', 'tail.boomDy', 'tail.stabY'],
                                         v: ['tail.Sh', 'tail.Sv', 'tail.boomX', 'tail.boomLen', 'tail.boomR', 'tail.boomX0',
                                             'tail.boomTaper', 'tail.boomOval', 'tail.boomIncl', 'tail.boomDy', 'tail.stabY'],
                                         twinBoom: ['tail.vAngle', 'tail.Svt'] } } },
  'wings[].material':  { def: undefined, rule: 'input', join: { states: [null, 'carbon', 'steel', 'fabric', 'alloy', 'aluFabric', 'glass', 'fabricAlu', 'dtube'] } },
  'tail.finMaterial':  { def: undefined, rule: 'input', join: { states: [null, 'carbon', 'steel', 'fabric', 'alloy', 'aluFabric', 'glass', 'fabricAlu'] } },
  'tail.stabMaterial': { def: undefined, rule: 'input', join: { states: [null, 'carbon', 'steel', 'fabric', 'alloy', 'aluFabric', 'glass', 'fabricAlu'] } },
  'bracing.cabane':       { def: 'N', rule: 'input', join: { states: ['N', 'V'] } },
  'bracing.interplane':   { def: 'none', rule: 'input', join: { states: ['none', 'N', 'I'] } },
  'bracing.interplaneAt': { def: 0.62, clamp: [0.30, 0.95], rule: 'input', join: { states: [0.62] } },
  'bracing.wires':        { def: 'both', rule: 'input', join: { states: ['none', 'both', 'flying'] } },
};
// put()'s key -> the registry path ('wing.xLE1' is plane 1's: the digit goes)
const GEN_FIELD_BY_AUTO = (() => {
  const m = {};
  for (const p in GEN_FIELDS) if (GEN_FIELDS[p].auto) m[GEN_FIELDS[p].auto] = p;
  return m;
})();
// a value cut to its registry clamp; null (= derive) and an unclamped field
// pass through. `S` (the spec being clamped) is read for a seating floor.
function genFieldClamp(path, v, S, derived) {
  const F = GEN_FIELDS[path];
  if (!F || !F.clamp || v == null) return v;
  // G3503: a big aeroplane's bounds (genBig); LIMITS-UP: a derived value's own
  const C = (F.clampBig && genBig(S)) ? F.clampBig : (derived && F.clampAuto) || F.clamp;
  let lo = C[0];
  if (F.seatFloor && S && S.cabin && GEN_SEATING[S.cabin.seating])
    lo = Math.min(lo, GEN_SEATING[S.cabin.seating][F.seatFloor]);
  return genClamp(v, lo, C[1]);
}
const genFieldClampAuto = (autoKey, v, S) =>
  genFieldClamp(GEN_FIELD_BY_AUTO[String(autoKey).replace(/\d+$/, '')], v, S, true);

// B13: AN EXPLICIT NULL ON A FIELD THAT IS NEVER DERIVED IS THE DEFAULT. The
// header's rule is "null = derive it"; on a field with nothing to derive from
// (a wing chord, its section, the post gap) the clamp below used to read the
// null as 0 and hand back the FLOOR - `chord: null` flew a 0.80 m chord,
// `naca: null` a 0209. Every NUMBER whose GEN_DEFAULT value is not null takes
// that value instead (the derivable fields all default to null and are left
// alone; strings and switches already fall back through their enum checks).
// On the clone, at clamp time: a save keeps its nulls (GATE BUILD's rule).
function genNullToDefault(t, d) {
  if (!t || typeof t !== 'object' || !d || typeof d !== 'object') return;
  for (const k in d) {
    const dv = d[k];
    if (Array.isArray(dv)) {
      if (Array.isArray(t[k]) && dv.length && dv[0] && typeof dv[0] === 'object')
        for (const e of t[k]) genNullToDefault(e, dv[0]);
    } else if (dv && typeof dv === 'object') genNullToDefault(t[k], dv);
    else if (typeof dv === 'number' && t[k] === null) t[k] = dv;
  }
}

// G2790 ENGINE-CONFIGS (2026-10-12, the user's slider review: "the
// configuration nose engine + pusher engine (Cessna Skymaster) ... activate
// the 3 and 4 engines configuration"): THE ENGINE LAYOUTS. `engines[]` has
// been an array since day one and the solver shares thrust per engine over
// each engine's own mount nodes (refs.engineOf); what held it to one mount
// was the clamp. A layout is the LIST OF MOUNTS, in order, and only these
// exact lists fly as several engines — anything else is clamped the way it
// always was (a single mount, or the wing pair), so no save changes meaning.
//   pushPull  nose + pusher: centreline thrust, the Skymaster. The rear prop
//             turns the other way (the same engine turned round on its mount,
//             so seen from behind it is the front one's mirror), which is
//             what cancels the propeller's torque and P-factor in pairs.
//   tri       nose + a wing pair: the Trimotor / Ju 52.
//   quad      two wing pairs, inner then outer: the Heron / DC-4.
// ONE ENGINE TYPE PER AEROPLANE: the solver flies one propeller law (PR,
// EN) and multiplies it per engine, so every entry carries entry 0's type
// and custom row, as a wing pair always did. `nacAt` is the default semispan
// fraction of each wing pair, inner first.
const GEN_ENG_LAYOUTS = {
  pushPull: { mounts: ['nose', 'pusher'],              nacAt: [] },
  tri:      { mounts: ['nose', 'wing', 'wing'],        nacAt: [0.35] },
  quad:     { mounts: ['wing', 'wing', 'wing', 'wing'], nacAt: [0.30, 0.62] },
  // HULL-B15: THE TANDEM - two engines back to back on ONE over-the-wing pylon, the front one pulling, the rear one
  // pushing (the Dornier Seastar's push-pull pylon; the Wal's tandem nacelles)
  tandem:   { mounts: ['wingTop', 'wingTop'],         nacAt: [] },
};
// the layout key of an engine list, or null for every list the clamp keeps
// to one mount / the classic pair (the pre-G2790 path, byte for byte)
// ENGUNITS E2 (the user, 15 Dec: "all those can be added together"): 'free' - the garage's own list, any mounts in any
// number (GEN_ENG_FREE_MAX entries), every entry carrying the index of its engine unit (`unit`, the garage's order) and a
// wing engine its `side` (-1 port, +1 starboard; the pair's two entries next to each other, port first). No entry
// without `unit` reads as before: the exact lists above, the pair, the single mount
const GEN_ENG_FREE_MAX = 20;
const genEngIsFree = E => Array.isArray(E) && E.length > 0 && E.every(e => e && Number.isInteger(e.unit));
function genEngLayoutOf(E) {
  if (!Array.isArray(E)) return null;
  if (genEngIsFree(E)) return 'free';
  for (const k in GEN_ENG_LAYOUTS) {
    const m = GEN_ENG_LAYOUTS[k].mounts;
    if (E.length === m.length && m.every((x, i) => E[i] && E[i].mount === x)) return k;
  }
  return null;
}
// a spec's engine list FOR a layout (the editor's tiles and the archetypes'
// birth spec): every entry the first one's type, the mounts in order, the
// pusher's hand the nose's mirror, each wing pair's tops-inward rows kept
// to +1 / +1 (one hand, the Lycoming's, as the twin fixture flies)
function genEngLayoutEngines(layout, type, base) {
  const L = GEN_ENG_LAYOUTS[layout];
  const b = Object.assign({ type: type || 'a65_sensenich74', place: { dx: 0, dy: 0 } }, base || {});
  if (!L) return [Object.assign({}, b, { mount: (base && base.mount) || 'nose' })];
  return L.mounts.map((m, i) => Object.assign(genClone(b), { mount: m,
    sense: (layout === 'pushPull' && i === 1) ? -1 : 1 }));
}

// WATER TANKS, CLAMPED (GEN_RULES.water; the list the garage's energy layer draws beside the fuel's): each tank a bay
// the aeroplane can have (no strut pod), its litres, its fill, its station and level and turn, its form and its own
// look - the fuel vessel's rules; the list gone when it is empty
function genWaterClamp(S) {
  const Wt = S.water;
  if (!Wt || typeof Wt !== 'object' || !Array.isArray(Wt.vessels)) { delete S.water; return; }
  const out = [];
  for (const v0 of Wt.vessels) {
    if (!v0 || typeof v0 !== 'object') continue;
    const v = Object.assign({}, v0);
    if (!GEN_BAYS[v.bay] || GEN_BAYS[v.bay].on === 'strut') v.bay = 'cabin';
    v.capacity = genClamp(+v.capacity || 0, 0, GEN_RULES.water.maxL);
    if (!(v.capacity > 0)) continue;
    v.fill = v.fill == null ? 1 : genClamp(+v.fill || 0, 0, 1);
    v.along = v.along == null ? null : genClamp(+v.along, -1, 12);
    v.lv = v.lv == null ? null : genClamp(+v.lv, 0, 1);
    v.rot = genClamp(+v.rot || 0, -90, 90);
    // THE OUTLET'S OWN SIZE (the LS4: a sailplane's dump valves let its 170 L go in ~3-4 minutes, a 40 mm hole in under
    // one): metres across, absent the rule's (GEN_RULES.water.outletD)
    if (v.outletD != null) { if (+v.outletD > 0) v.outletD = genClamp(+v.outletD, 0.006, 0.08); else delete v.outletD; }
    if (v.form === 'deck' && v.dims && Array.isArray(v.dims.profile) && v.dims.profile.length >= 2 && v.dims.profile.length <= 33)
      v.dims.profile = v.dims.profile.map(x => genClamp(+x || 0, 0, 1));
    else v.form = v.form === 'cyl' ? 'cyl' : 'box';
    if (v.finish != null && !['paint', 'alu', 'plastic', 'rubber', 'bluePoly', 'cleanPoly'].includes(v.finish)) v.finish = null;
    v.hue = v.hue == null ? null : genClamp(v.hue, 0, 359);
    if (v.tint != null && !/^#[0-9a-fA-F]{6}$/.test(String(v.tint))) v.tint = null;
    out.push(v);
  }
  if (out.length) S.water = { vessels: out }; else delete S.water;
}
function clampSpec(spec) {
  const S = genNormaliseSpec(spec);
  genNullToDefault(S, GEN_DEFAULT);                  // B13 (above)
  // THE OFFSETS CONSUMED SO FAR (SPEC-FIXPOINT): a resolved spec carries the
  // nudges it has already applied, zeroed, here - a record for the editor and
  // the gate, never an input (nothing reads it back into a value)
  S._offsets = Object.assign({}, S._offsets && typeof S._offsets === 'object' ? S._offsets : null);
  const fu = S.fuselage, cb = S.cabin;
  if (!GEN_MATERIALS[fu.material]) fu.material = 'tubeFabric';
  if (!GEN_SHAPES[fu.shape]) fu.shape = 'straight';
  if (!['skin', 'open'].includes(fu.covering)) fu.covering = 'skin';
  // THE PART'S OWN CONSTRUCTION (G116) — additive, no default written: absent
  // means the aeroplane's own material, which is what every spec written
  // before these fields existed already meant, and why GEN_SPEC_V does not
  // move (nothing to branch on; genDefaults fills nothing). The one thing to
  // clamp is that a value names a real material — an unknown falls back to
  // absent rather than reaching GEN_MATERIALS as undefined.
  // G213: the flying surfaces have their OWN vocabulary (GEN_SURF_MATERIALS);
  // a legacy fuselage token is read as what it meant on a wing, an unknown
  // falls back to absent, and every plane of a biplane is checked
  const surf = v => v == null ? null
    : (GEN_SURF_MATERIALS[v] ? v : (GEN_SURF_LEGACY[v] || null));
  // SPEC-FIXPOINT (A3): the join now STATES the row, null when the part is
  // the aeroplane's own material - null and absent are the same answer, and
  // the resolved spec carries it as absent, exactly as before
  if (S.wings) for (const w of S.wings) if (w && w.material != null) {
    const m = surf(w.material);
    if (m) w.material = m; else delete w.material;
  } else if (w && 'material' in w) delete w.material;
  if (S.tail) for (const f of ['finMaterial', 'stabMaterial'])
    if (S.tail[f] != null) {
      const m = surf(S.tail[f]);
      if (m) S.tail[f] = m; else delete S.tail[f];
    } else if (f in S.tail) delete S.tail[f];
  // The cage rides through verbatim — its generator owns its own ranges, and
  // clamping a copy of them here would be the second home the field's own note
  // forbids. The one thing this level can enforce is the SWITCH'S TYPE, so a
  // truthy non-object can never reach a consumer that reads fields off it.
  if (S.cage !== null && (typeof S.cage !== 'object' || Array.isArray(S.cage)))
    S.cage = null;
  // ...and the finish rides through for the same reason and takes the same one
  // guard: aeroskin.js owns which finish names and which multiplier ranges are
  // real, and a second copy of those tables here is the second home that note
  // forbids. The type is this level's business, because a truthy non-object
  // would reach a consumer that reads `.sections` off it.
  if (S.finish !== null && (typeof S.finish !== 'object' || Array.isArray(S.finish)))
    S.finish = null;
  if (!GEN_TANKS[S.fuel.tank]) S.fuel.tank = 'nose';
  if (!GEN_SYSTEMS[S.systems.fit]) S.systems.fit = 'basic';
  {
    // the panel arc, session 2: the fit's new fields. A list holds only
    // catalogue keys, once each; a custom fit with no list is handed the
    // basic one to edit; a tier's list stays null (derived). Unknown
    // electrics / avionics keys fall back to null (the tier's answer).
    const sy = S.systems;
    if (!GEN_SYSTEMS_UNITS[sy.units]) sy.units = 'aviation';
    if (!GEN_SYSTEMS_SIDES.includes(sy.side)) sy.side = 'pilot';
    if (Array.isArray(sy.items)) {
      const seen = new Set();
      sy.items = sy.items.filter(k => GEN_INSTR[k] && !seen.has(k) && seen.add(k));
    } else sy.items = null;
    if (sy.mount !== 'pod') delete sy.mount;          // (the instrument pod, GEN_INSTR_POD - the key only when on)
    if (sy.layoutV !== 2) delete sy.layoutV;          // (WS-553: the v2 layout rules - the key only at 2; absent = v1)
    if (sy.noCompass !== true) delete sy.noCompass;   // (WS-553: a new build's tier carries no compass - only when true)
    if (sy.fit === 'custom' && !sy.items) sy.items = GEN_SYSTEMS.basic.items.slice();
    if (!sy.elec || typeof sy.elec !== 'object') sy.elec = {};
    for (const k of ['battery', 'alternator', 'starter', 'vac'])
      if (sy.elec[k] != null && !GEN_ELEC[k][sy.elec[k]]) sy.elec[k] = null;
    if (!sy.avionics || typeof sy.avionics !== 'object') sy.avionics = {};
    for (const k of ['com', 'xpdr', 'nav', 'gps'])
      if (sy.avionics[k] != null && !GEN_AVIONICS[k][sy.avionics[k]]) sy.avionics[k] = null;
    if (sy.gpsSide != null && !GEN_GPS_SIDES.includes(sy.gpsSide)) delete sy.gpsSide;   // G2815 (written only when picked)
    if ('elt' in sy.avionics && sy.avionics.elt !== 'fitted') delete sy.avionics.elt;  // ready 2: only when fitted
    // WS-252: the battery placed by hand - each row clamped, a non-number dropped (the column writes null to clear one),
    // the key gone when nothing is left (absent: the firewall's lower pair, as always)
    if ('battPlace' in sy) {
      const b = sy.battPlace, o = {};
      if (b && typeof b === 'object')
        for (const k of ['st', 'y', 'x'])
          if (typeof b[k] === 'number' && isFinite(b[k])) o[k] = Math.min(GEN_BATT_PLACE[k][1], Math.max(GEN_BATT_PLACE[k][0], b[k]));
      if (Object.keys(o).length) sy.battPlace = o; else delete sy.battPlace;
    }
  }
  const ct = S.controls;
  clampControls(ct);
  ct.elevator.chord = genClamp(ct.elevator.chord, ...GEN_TAIL_ENVELOPE.elevChord);
  ct.rudder.chord = genClamp(ct.rudder.chord, ...GEN_TAIL_ENVELOPE.rudChord);
  if (!GEN_SEATING[cb.seating]) cb.seating = 'tandem2';

  // ---- cabin glazing --------------------------------------------------------
  // Every fallback here matches GEN_DEFAULT exactly. genNormaliseSpec has
  // already filled anything missing, so these `== null` arms are only reached by
  // a spec built by hand — and a fallback that disagrees with the default is a
  // trap that only fires on that path.
  if (!['none', 'windshield', 'bubble', 'greenhouse'].includes(cb.glazing))
    cb.glazing = 'bubble';
  // 'greenhouse' survives only so old specs still load: it IS a faceted bubble,
  // and carrying it as a third shape would mean two code paths for one shell.
  if (cb.glazing === 'greenhouse') { cb.glazing = 'bubble'; cb.canopy.facet = true; }
  const cn = cb.canopy || (cb.canopy = {});
  cn.style    = (cn.style === 'bubble') ? 'bubble' : 'screen';   // chantier 2: the drawn style
  cn.height   = genClamp(cn.height   == null ? 0    : cn.height,   0,    0.90);
  cn.width    = genClamp(cn.width    == null ? 1.0  : cn.width,    0.85, 1.60);
  cn.bubble   = genClamp(cn.bubble   == null ? 0.70 : cn.bubble,   0,    1);
  cn.lid      = genClamp(cn.lid      == null ? 1.0  : cn.lid,      0.25, 1);
  cn.sill     = genClamp(cn.sill     == null ? 0.30 : cn.sill,     0.10, 0.85);
  cn.skew     = genClamp(cn.skew     == null ? 0.42 : cn.skew,     0.20, 1.60);
  cn.sun      = genClamp(cn.sun      == null ? 0    : cn.sun,      0,    0.92);
  cn.sunStart = genClamp(cn.sunStart == null ? 0.38 : cn.sunStart, 0,    0.85);
  cn.sideTop  = genClamp(cn.sideTop  == null ? 0.34 : cn.sideTop,  0.05, 0.75);
  cn.sideDepth= genClamp(cn.sideDepth== null ? 0.5  : cn.sideDepth,0,    1);
  cn.sideReach= genClamp(cn.sideReach== null ? 1.0  : cn.sideReach,0.2,  1);
  cn.sideGap  = genClamp(cn.sideGap  == null ? 0.10 : cn.sideGap,  0,    0.6);
  // -1 concave, 0 the plain smoothstep, +1 convex. The panel only offers 0..1;
  // the clamp is wider so a hand-written spec can ask for a concave screen.
  cn.wsCurve  = genClamp(cn.wsCurve  == null ? 1    : cn.wsCurve,  -1,   1);
  cn.jointRun = genClamp(cn.jointRun == null ? 3    : cn.jointRun | 0, 1, 8);
  if (!['square', 'chamfer'].includes(cn.joint)) cn.joint = 'square';
  cn.facet = !!cn.facet;
  cn.sides = !!cn.sides;
  // nullable = "derive it", and they ride the panel's AUTO path
  cn.wsAngle = genFieldClamp('cabin.canopy.wsAngle', cn.wsAngle);
  cn.x0      = genClampN(cn.x0, 0, 8);
  cn.x1      = genFieldClamp('cabin.canopy.x1', cn.x1);
  cn.reach   = genFieldClamp('cabin.canopy.reach', cn.reach);
  // a windscreen-only cut is covered flush — zero stand-off is the definition of
  // the case, and it is what makes it the control for the edge-loop machinery
  if (cb.glazing === 'windshield') cn.height = 0;

  const pn = cb.panel || (cb.panel = {});
  pn.on    = pn.on !== false;
  pn.depth = genClamp(pn.depth == null ? 0.27 : pn.depth, 0.05, 1.20);
  pn.inset = genClamp(pn.inset == null ? 0.06 : pn.inset, 0,    0.25);
  // how far down the sill arc the coaming wraps; 0.5 is exactly the sill
  pn.wrap  = genClamp(pn.wrap  == null ? 0.50 : pn.wrap,  0,    1);

  // seat station is an OFFSET about a per-layout base (SEAT_BASE, 63_gen_skin.js),
  // so 0 means "right" in either layout
  cb.seatX     = genClamp(cb.seatX     == null ? 0    : cb.seatX,     -0.45, 0.45);
  cb.seatY     = genClamp(cb.seatY     == null ? 0.10 : cb.seatY,      0.06, 0.50);
  // a real distance between tandem seats, not a fraction of the cabin
  cb.seatPitch = genClamp(cb.seatPitch == null ? 0.86 : cb.seatPitch,  0.55, 1.35);
  // the measured seat stations: a list of finite metres aft of the firewall,
  // or null. Anything else is a malformed file and reads as "derived".
  cb.seatsX = Array.isArray(cb.seatsX) && cb.seatsX.length &&
              cb.seatsX.every(x => typeof x === 'number' && isFinite(x))
    ? cb.seatsX.map(x => genClamp(x, 0.05, 25)) : null;   // (G3573: 12 -> 25 m - the full-size DC-3's aft rows stand past 12 m; only a seat that far aft moves)
  // SEATS (2026-11-02): each drawn seat's mass, kg, seat order - the join writes it only when a seat weighs other than
  // the outfit's row, so ABSENT is every save before and every all-default cabin (and stays absent: no key is added)
  if (cb.seatsKg !== undefined)
    cb.seatsKg = Array.isArray(cb.seatsKg) && cb.seatsKg.length &&
                 cb.seatsKg.every(x => typeof x === 'number' && isFinite(x) && x > 0)
      ? cb.seatsKg.map(x => genClamp(x, 0.5, 60)) : undefined;
  // G180: the drawn capacity — a whole number of seats, or null = the table's;
  // and the occupancy — a list of 0/1 per seat, or null = the first N. A
  // malformed list reads as "derived", never as a crash or a jump, the same
  // ruling seatsX has.
  cb.seats = (typeof cb.seats === 'number' && isFinite(cb.seats))
    ? Math.round(genClamp(cb.seats, 0, 96)) : null;   // (G3573: 24 -> 96 - an airliner's cabin; the clamp only moves a cabin of more than 24)
  cb.occupied = Array.isArray(cb.occupied) && cb.occupied.length &&
                cb.occupied.every(o => o === 0 || o === 1 || o === true || o === false)
    ? cb.occupied.map(o => o ? 1 : 0) : null;
  // G3570 (DC3-2, 2026-10-24): THE CABIN FLOOR'S HEIGHT, metres over the floor the door sills give (the cage's
  // 'cabin floor height', floorUp: it lifts the sills, and the floor, the seats and the people on it follow). The
  // frame bills the occupants and the furnishing that much higher (61_gen_frame). READ OFF THE CAGE, which replaces
  // as a whole (genSpecMerge) and writes the row only when raised (cageToSpec): a floor put back down can never
  // stay up in the flown spec. A spec with no cage (a fiche) may say it here. ABSENT AT ITS DEFAULT: no key is
  // written, so no build from before the row changes by a byte
  {
    const fu = S.cage ? +S.cage.floorUp : +cb.floorUp;
    if (fu > 0 && isFinite(fu)) cb.floorUp = genClamp(fu, 0, 1.5); else delete cb.floorUp;
  }

  const pl = cb.pilot || (cb.pilot = {});
  pl.show    = pl.show !== false;
  // standing height in metres; the rig is anthropometric, so this one length
  // scales the whole figure
  pl.stature = genClamp(pl.stature == null ? 1.75 : pl.stature, 1.45, 2.05);
  pl.lean    = genClamp(pl.lean    == null ? 17   : pl.lean,    -5,  45);
  pl.thigh   = genClamp(pl.thigh   == null ? -9   : pl.thigh,  -20,  40);
  pl.shank   = genClamp(pl.shank   == null ? 10   : pl.shank,   10,  95);
  pl.armDown = genClamp(pl.armDown == null ? 40   : pl.armDown, -10, 90);
  pl.fore    = genClamp(pl.fore    == null ? 6    : pl.fore,   -45,  60);
  pl.head    = genClamp(pl.head    == null ? -11  : pl.head,   -25,  25);
  // arms IN toward the body centre — a tight canopy is narrower than a pair of
  // elbows, so this is a control and not a constant
  pl.armIn   = genClamp(pl.armIn   == null ? 26   : pl.armIn,  -10,  40);
  // the legs' OTHER axis: thigh and shank are flexion, these are abduction.
  // Both splays share a range because they are the same kind of control, and
  // because a clamp narrower than its slider leaves dead travel at the ends.
  pl.hipOut  = genClamp(pl.hipOut  == null ? 0    : pl.hipOut,  -5,  35);
  pl.kneeOut = genClamp(pl.kneeOut == null ? 3    : pl.kneeOut, -5,  35);
  // the feet: pitch about the ankle (toes up positive), and splay
  pl.ankle   = genClamp(pl.ankle   == null ? 40   : pl.ankle,  -25,  40);
  pl.toeOut  = genClamp(pl.toeOut  == null ? 7    : pl.toeOut,   0,  30);

  S.paint.regX = genClamp(S.paint.regX == null ? 0.30 : S.paint.regX, 0, 1);
  if (!GEN_FINISH[S.paint.job]) S.paint.job = 'full';
  if (S.paint.job === 'self') S.paint.base = GEN_FINISH.self.base;   // (the self-coloured finish: the material's own white)

  // G296: the birth flow's labels are retired (see GEN_DEFAULT.meta); an
  // older save still carrying them is tidied here, on the clone.
  delete S.meta.role; delete S.meta.class;

  // TAIL-END SECTION HEIGHT. Applied here, on the clone, by moving the two
  // dimensions 61_gen_frame.js actually reads. clampSpec runs on a fresh
  // normalised clone every time - but a clone OF A CLAMPED SPEC is a second
  // pass, and the old note's "cannot accumulate" was wrong there: the review's
  // tailY finding (clampSpec(clampSpec(s)) raised the section twice, and every
  // CG corner re-fed the resolved spec). SPEC-FIXPOINT: CONSUMED ONCE - the
  // offset lands in the two dimensions and is zeroed, its value recorded in
  // S._offsets (GEN_FIELDS 'fuselage.tailY', rule 'offset').
  fu.tailY = genFieldClamp('fuselage.tailY', fu.tailY == null ? 0 : fu.tailY);
  fu.tailBot += fu.tailY;
  fu.tailTop += fu.tailY;
  if (fu.tailY) S._offsets['fuselage.tailY'] = (S._offsets['fuselage.tailY'] || 0) + fu.tailY;
  fu.tailY = 0;

  for (const e of S.engines) {
    if (!(e.none === true && e === S.engines[0])) delete e.none;   // (ENGINELESS: the first entry's flag, true or absent)
    e.sense = (+e.sense === -1) ? -1 : 1;             // G194: +1 or -1, never else
    if (e.unit != null && !(Number.isInteger(e.unit) && e.unit >= 0 && e.unit < 10)) delete e.unit;   // ENGUNITS E2: the garage's engine unit
    if (e.no != null && !(e.unit != null && Number.isInteger(e.no) && e.no > 0 && e.no < GEN_ENG_FREE_MAX)) delete e.no;   // (the number the garage calls a nose engine by, when it is not the first)
    if (e.side != null && (e.unit == null || e.mount !== 'wing' || (e.side !== -1 && e.side !== 1))) delete e.side;
    if (e.pylonForm !== 'blade') delete e.pylonForm;  // HULL-B14: 'blade' or absent (the V legs)
    if (e.pylonAt !== 'roof' || !isFinite(+e.pylonFwd) || !+e.pylonFwd) delete e.pylonFwd; else e.pylonFwd = Math.max(-0.6, Math.min(0.8, +e.pylonFwd));   // HULL-B52
    if (e.pylonAt !== 'roof' && e.pylonAt !== 'body') delete e.pylonAt;   // HULL-B17: 'roof' (behind the cabin); HULL-B30: 'body' (a wing pair on the rear fuselage); absent (the wing)
    if (!e.pylonAt || e.mountX == null || !isFinite(+e.mountX)) delete e.mountX; else e.mountX = genClamp(+e.mountX, -5, 25);   // ENGUNITS E1m: where the drawn mount stands on the body (its feet's middle, x aft); absent = the engine's own station, as before
    // G477 (the Chinook): THE THRUST LINE'S TILT, degrees, downthrust
    // positive (the prop axis points down at the front). A high pusher's
    // line of action runs above the CG and its thrust pitches the nose
    // down; the Chinook's mount is inclined so the line passes nearer the
    // CG. The solver turns each engine's thrust by it (62_gen_aero
    // engTilt); the cage's `engTilt` dial draws the unit at the angle.
    e.tilt = genClamp(+e.tilt || 0, -15, 15);
    // SPIT-SHAFT (the user, 1 Dec, the Spitfire's Merlin): THE PROP SHAFT'S OFFSET over the crank axis, metres, + up (a
    // reduction gearbox's): the first entry's, on a nose mount, -0.4..0.4; absent (0) on every other entry and build
    if (e === S.engines[0] && (e.mount || 'nose') === 'nose' && isFinite(+e.shaftDy) && Math.abs(+e.shaftDy) > 1e-6)
      e.shaftDy = genClamp(+e.shaftDy, -0.4, 0.4);
    else delete e.shaftDy;
    if (typeof POWERPLANTS !== 'undefined' && !POWERPLANTS[e.type])
      e.type = 'a65_sensenich74';
    if (!['nose', 'pusher', 'wingTop', 'wing', 'fin'].includes(e.mount)) e.mount = 'nose';   // (HULL-B22: 'fin')
    e.place.dx = genFieldClamp('engines[].place.dx', e.place.dx);
    e.place.dy = genFieldClamp('engines[].place.dy', e.place.dy);
    // the mount station (2026-09-04): an envelope, null kept for derivation.
    // -1.0 -> -3.0 (G457): since G445.1 a NOSE mount's x is the drawn
    // flange, and a 172's sits 1.10 m ahead of the windscreen base (a
    // Caravan's 2 m) — the old floor put the 172's engine 10 cm aft of
    // where the cowl page drew it, 1.6 % of chord on its CG.
    e.x = genClampN(e.x, -3.0, 8.0);
    e.y = genClampN(e.y, -1.0, 2.5);
    e.z = genClampN(e.z, 0, 6.0);
    e.pylon = genClampN(e.pylon, 0.05, 1.5);   // (HULL-B15: 1.5 m - a tandem's two discs over a cabin)
    // which way a WING engine faces (2026-09-04): null = the mount's own
    // (over the wing pushes, a pair pulls)
    if (!['puller', 'pusher'].includes(e.aim)) e.aim = null;
    // G134: THE CUSTOM ROW — the editor's dials resolved to facts by the
    // join (tools/_cage_eng.js CAGE_ENG_FACTS; identity ruled 2026-09-01:
    // an untouched preset ships NO row and the registry flies). Clamped
    // here so a save can never smuggle a free engine — mass and power move
    // the whole aeroplane. The envelope is the registry's own span (a
    // 0.1 kg park-flyer can to a warbird radial) with headroom, and every
    // enum falls back the way genEngineThermo's legacy inference does.
    const cu = e.custom;
    if (cu && typeof cu === 'object' && isFinite(cu.powerW) && isFinite(cu.mass)) {
      cu.name = typeof cu.name === 'string' && cu.name
        ? cu.name.slice(0, 48) : 'custom engine';
      cu.mass = genClamp(cu.mass, 0.05, 900);
      // (ENGINE-DIALS: 1 MW -> 2 MW - the registry's Merlin 66 is 1.283 MW, and every registry row is a custom point)
      cu.powerW = genClamp(cu.powerW, 100, 2000000);
      cu.rpm = genClamp(cu.rpm == null ? 2300 : cu.rpm, 400, 14000);
      // the panel arc: a reduction unit between crank and prop (prop = rpm /
      // gear); 1 = direct drive. Read by genShaftRpm, never by the thrust law.
      cu.gear = genClamp(cu.gear == null ? 1 : cu.gear, 1, 5);
      cu.torque = genClampN(cu.torque, 0, 5000);
      cu.aspiration = ['electric', 'turbine', 'turbo', 'super']
        .includes(cu.aspiration) ? cu.aspiration : 'na';
      cu.family = (typeof GEN_ENG_THERMO !== 'undefined' && GEN_ENG_THERMO[cu.family])
        ? cu.family : (cu.aspiration === 'electric' ? 'electric'
                       : cu.aspiration === 'turbine' ? 'turbine' : 'four');
      cu.cooling = cu.cooling === 'liquid' ? 'liquid' : 'air';
      // ENGINE-DIALS (2026-11-09): THE FIELDS A CUSTOM ENGINE USED TO BORROW FROM THE A-65 (its engines[].type is the
      // A-65's: the join's fallback key), now its own, each absent unless its dial says so: the cylinders (33_drive's
      // FAR 23.361 factor; a piston's resolve), the radial layout (the drag build-up's cooling term), a governed
      // propeller (a turbine; a piston's row) and the drivetrain's maximum rpm (33_drive's overspeed bands)
      if (Number.isFinite(+cu.cyl) && Math.round(+cu.cyl) >= 1) cu.cyl = Math.min(28, Math.round(+cu.cyl)); else delete cu.cyl;
      if (cu.layout !== 'radial') delete cu.layout;
      if (cu.cs === true || cu.cs === 1) cu.cs = true; else delete cu.cs;
      if (Number.isFinite(+cu.rpmMax) && +cu.rpmMax > 0) cu.rpmMax = genClamp(+cu.rpmMax, cu.rpm, 14000); else delete cu.rpmMax;
      // WHERE ITS MASS SITS (the cgFwd half-session, 2026-09-05): the CG aft
      // of the prop flange, the bench's own cgZ for a drawn engine; null lets
      // the registry table (GEN_ENG_CG) answer, or the old mount-node lump
      cu.cgAft = genClampN(cu.cgAft, 0, 2.5);
      // A TURBINE'S OWN TWO NUMBERS (2026-09-05, TURBOPROP §1/§8): the
      // flat-rating margin 05_atmos reads (absent = 1.3, a PT6A's usual), and
      // the bare length the engine box reads. Neither exists on any other
      // family — a piston that smuggles a margin would flat-rate itself.
      if (cu.aspiration === 'turbine') {
        cu.flatK = genClamp(cu.flatK == null ? 1.3 : cu.flatK, 1, 2);
        cu.length = genClampN(cu.length, 0.3, 3);
      } else { delete cu.flatK; delete cu.length; }
      // A BLOWN PISTON'S OWN NUMBER (the blower model, 2026-09-05): the
      // critical altitude 05_atmos holds the rating to; nothing else may
      // carry one, or an A-65 would supercharge itself by a stray field
      if (cu.aspiration === 'turbo' || cu.aspiration === 'super')
        cu.critAlt = genClamp(cu.critAlt == null ? 0 : cu.critAlt, 0, 9000);
      else delete cu.critAlt;
      // an unpriced custom row takes the market curve — one keeper (00_registry)
      // (the cap rose 200k -> 600k with the turbine curve, 2026-09-05)
      cu.price = genClamp(cu.price == null
        ? genEnginePrice(cu.family, cu.powerW) : cu.price, 10, 600000);
    } else if ('custom' in e) delete e.custom;
  }
  if (!['strut', 'cantilever'].includes(S.bracing.type)) S.bracing.type = 'strut';
  // T2.3 (83): the lift struts drawn per side — the V pair (2, every build
  // before) or a single front strut (1); the truss is the same either way
  S.bracing.struts = Math.round(+S.bracing.struts) === 1 ? 1 : 2;
  if (+S.bracing.cabPylon === 1) S.bracing.cabPylon = 1; else delete S.bracing.cabPylon;   // HULL-B78: the central pylon (absent = struts)
  // THE HUB'S PYLON (the Archaeopteryx study's stage 3; the user: "the pylon ... have controls for moving these fore and
  // aft"): the central pylon's place along the centre section's chord (its middle, a share from the leading edge) and its
  // own chord (a share of the wing's) - it is the HUB's, so the wing's fore / aft row carries it. Absent: HULL-B78's 0.40
  // and 0.55 (the frame's own rings, every build before); only with the pylon
  for (const [k, lo, hi] of [['cabPyAt', 0.10, 0.95], ['cabPyLen', 0.20, 0.95]]) {
    const v = +S.bracing[k];
    if (S.bracing.cabPylon && S.bracing[k] != null && Number.isFinite(v)) S.bracing[k] = genClamp(v, lo, hi); else delete S.bracing[k];
  }
  // STRUT-OPTIONS (2026-11-10): the lift strut's section ('tube'; absent = the streamline section every build before
  // had) and its jury strut ('wing' | 'cabin'; absent = none). Anything else, null included (the join STATES a row back
  // at its default as null, so the garage's merge can take it off), is deleted: absent is the old bytes
  if (S.bracing.section !== 'tube') delete S.bracing.section;
  // STRUT-FOOT (16 Nov, the 172): the lift strut's foot at its own station, metres aft of the firewall (absent: its ring)
  if (S.bracing.strutFoot != null && Number.isFinite(+S.bracing.strutFoot) && +S.bracing.strutFoot > 0)
    S.bracing.strutFoot = genClamp(+S.bracing.strutFoot, 0.05, 8); else delete S.bracing.strutFoot;
  // WS-610a (24 Dec, the user on the Twin Otter: "more freedom for the foot placement ... anchor to every passenger section
  // intermediate pillar"): the foot stands on a FITTING of its own - a local frame stub and its lug, drawn and weighed
  // (61_gen_frame) - when the strut pillar row put it on a mid pillar, the main gear's station or a free station. 1 or
  // absent, and only with a foot station (the A post's foot, every build before, stays the massless node it was)
  if (S.bracing.strutFit && S.bracing.strutFoot > 0) S.bracing.strutFit = 1; else delete S.bracing.strutFit;
  // STRUT-AXLE (24 Nov): the lift struts' feet on the main axles (61_gen_frame) - 1 or absent
  if (S.bracing.strutAxle) S.bracing.strutAxle = 1; else delete S.bracing.strutAxle;
  if (S.bracing.jury !== 'wing' && S.bracing.jury !== 'cabin') delete S.bracing.jury;
  // PHYSICS-AUDIT step 2 (2026-11-21): the flying wires' section ('streamline'; absent = the round cable every build
  // before had) and the tailplane's bracing ('wires' | 'none'; absent = by the stab's own skin, genTailBraced). Anything
  // else, null included, is deleted: absent is the default
  if (S.bracing.wireSection !== 'streamline') delete S.bracing.wireSection;
  if (S.tail && S.tail.brace !== 'wires' && S.tail.brace !== 'none') delete S.tail.brace;
  // WS-557: the stab's tip ties' stiffness (x1..10), absent at 1 (61_gen_frame TIEK)
  if (S.tail && +S.tail.tieK > 1) S.tail.tieK = genClamp(+S.tail.tieK, 1, 10); else if (S.tail) delete S.tail.tieK;
  // STABILATOR (1 Dec): tail.ctl 'stabilator' and its travel (degrees, GEN_STABILATOR's ranges); anything else, null
  // included, is deleted with its travel: absent is the elevator every build before had
  if (S.tail && S.tail.ctl === 'stabilator') {
    const G = GEN_STABILATOR;
    S.tail.stabUp = genClamp(Number.isFinite(+S.tail.stabUp) && +S.tail.stabUp > 0 ? +S.tail.stabUp : G.up, G.upRange[0], G.upRange[1]);
    S.tail.stabDn = genClamp(Number.isFinite(+S.tail.stabDn) && +S.tail.stabDn > 0 ? +S.tail.stabDn : G.dn, G.dnRange[0], G.dnRange[1]);
  } else if (S.tail) { delete S.tail.ctl; delete S.tail.stabUp; delete S.tail.stabDn; }
  // THE FUEL CAPS ROSE (2026-09-05, TURBOPROP §5, the user's ruling): 140 L
  // here and 400 L per vessel / in total were a light aeroplane's numbers;
  // a Caravan carries 1 250 L. Now 2 000 L total, 1 000 L a vessel. Every
  // saved file sits inside the old range, so nothing moves.
  // G3503 (DC3-BUILD): a big aeroplane's (genBig) 4 000 L total, 2 000 L a vessel (the
  // DC-3's 3 111 L in two centre-section tanks; DC3-EDITABLE: 8 000 L, 4 000 L a vessel)
  S.fuel.litres = genClamp(S.fuel.litres, 0, genBig(S) ? 8000 : 2000);
  if (!S.outfit || typeof S.outfit !== 'object') S.outfit = { seats: 'sling' };
  if (!GEN_SEATS[S.outfit.seats]) S.outfit.seats = 'sling';
  // G2806: a trim the catalogue does not know is the tier's (removed, never written: an unset row adds no key)
  if (S.outfit.trim != null && !GEN_TRIM[S.outfit.trim]) delete S.outfit.trim;
  {
    const E = S.energy || (S.energy = {});
    if (E.kind !== 'battery') E.kind = 'fuel';
    if (!GEN_FUELS[E.fuel]) E.fuel = 'avgas100LL';
    // ONE KEEPER of "a turbine burns Jet-A and a piston does not" (2026-09-05,
    // TURBOPROP §5). The medium is a READING of the engine, the way `kind`
    // is a reading of the vessels below: the first engine's family — its
    // custom row's if it ships one, else the registry row's — decides, and
    // the editor's fuel select shows what this wrote. Not GATE DESIGN's, not
    // the panel's: a save cannot put avgas in a PT6 or kerosene in a Rotax.
    {
      const e0 = S.engines && S.engines[0];
      const fam = e0 && e0.custom && e0.custom.family ? e0.custom.family
        : (e0 && POWERPLANTS[e0.type] ? POWERPLANTS[e0.type].engine.family : null);
      if (fam === 'turbine') E.fuel = 'jetA';
      else if (E.fuel === 'jetA') E.fuel = 'avgas100LL';
    }
    if (!GEN_CELLS[E.cell]) E.cell = 'lifepo4';
    E.kWh = genClamp(E.kWh || 0, 0, 400);
    // a vessel that cannot hold this kind is not a vessel for this aeroplane
    const want = E.kind === 'battery' ? 'battery' : 'fuel';
    if (E.vessel != null &&
        !(GEN_VESSELS[E.vessel] && GEN_VESSELS[E.vessel].holds === want))
      E.vessel = null;
    // THE LOOK, and it is only a look: `finish` names one of the scanned
    // surfaces the editor draws a shell with, `hue` turns the painted one's
    // own colour, `tint` multiplies whichever it is. Nothing here is read by
    // the ledger — the vessel row above is what weighs and prices a tank —
    // so there is no version bump and an absent value means "as the vessel
    // itself is made", which is what every file written before this meant.
    if (E.finish != null &&
        !['paint', 'alu', 'plastic', 'rubber', 'cleanPoly'].includes(E.finish)) E.finish = null;   // (TANK-BAYS: the clean jug)
    E.hue = genClamp(E.hue || 0, 0, 359);
    if (E.tint != null && !/^#[0-9a-fA-F]{6}$/.test(String(E.tint))) E.tint = null;
    // WATER TANKS (GEN_RULES.water): the fuel tank's own fields, clamped the same way, plus the fill; a body or wing
    // bay (not a strut pod); the key only while a tank is listed (a build without one is the bytes it was)
    genWaterClamp(S);
    // THE VESSELS ARE THE CAPACITY (G99). Each one is clamped on its own, and
    // the section's total is their sum — so `fuel.litres` and `energy.kWh`
    // stop being settable facts and become readings, which is what stops a
    // build saying 50 litres while carrying two 40-litre tanks.
    // NO LIST? BUILD ONE FROM THE CAPACITY THE SPEC NAMES. genEnergyLift is
    // that rule, shared with the v6 migrator, so a lifted save and a
    // hand-written spec land on the same aeroplane.
    if (genUnpowered(S)) E.vessels = [];               // (ENGINELESS: no tank, no pack - nothing to feed)
    else if (!Array.isArray(E.vessels) || !E.vessels.length) genEnergyLift(S);
    let total = 0;
    // TANK-FIT (Part 3): A POD ON A STRUT THE AEROPLANE DOES NOT HAVE IS NOT FITTED. It stays in the list (the
    // builder's fuel is never dropped silently: the editor says so, red, and a strut put back hangs it again), but it
    // holds nothing here - the litres are the fitted tanks' - and the frame bills it nowhere (it was billed on the
    // wing's spar pair: a phantom tank, its fuel flown where nothing was drawn).
    const strutted = !!(S.bracing && S.bracing.type === 'strut');
    for (const v of E.vessels) {
      if (!GEN_BAYS[v.bay]) v.bay = 'nose';
      if (v.bay === 'strut' && !strutted) v.unmounted = true; else delete v.unmounted;
      v.capacity = genClamp(v.capacity || 0, 0,
                            E.kind === 'battery' ? 400 : genBig(S) ? 4000 : 1000);
      v.along = v.along == null ? null : genClamp(v.along, -1, 12);
      // a fuel state's design capacity (genSpecAtFuel; the shell is sized off it)
      if (v.designCap != null) v.designCap = genClamp(+v.designCap || 0, 0, E.kind === 'battery' ? 400 : genBig(S) ? 4000 : 1000);
      v.lv = v.lv == null ? null : genClamp(v.lv, 0, 1);
      v.rot = genClamp(v.rot || 0, -90, 90);
      // ROUND OR SQUARED (2026-09-04). Geometry, and therefore capacity: a
      // cylinder in the same box holds 0.78 of what the squared shell does,
      // which _vessel_gen.js applies as the drawn box's fill. Absent means
      // 'box', so every spec written before this one is unchanged.
      // G1150: THE DECK FORM - a straight tank whose top follows the bay's deck,
      // its section a flat floor and a profile (dims.profile: the top's height
      // fraction from the centreline to the flank). A geometry only the drawn
      // shape and the capacity read; without a profile it is a box.
      if (v.form === 'deck' && v.dims && Array.isArray(v.dims.profile) && v.dims.profile.length >= 2 && v.dims.profile.length <= 33) {
        v.dims.profile = v.dims.profile.map(x => genClamp(+x || 0, 0, 1));
      } else v.form = v.form === 'cyl' ? 'cyl' : 'box';
      // THE LOOK IS THE TANK'S OWN (2026-09-05, the user: "per tank colour
      // please"). The same three fields as the section's above, one level
      // down, and ABSENT MEANS THE SECTION'S ANSWER — which is what every
      // spec written before this one says, so there is no migration and no
      // version bump, exactly as the section-wide rows needed none at G105.
      // Nothing here weighs: GEN_VESSELS is still what prices and weighs a
      // tank, and it knows nothing about colour.
      if (v.finish != null &&
          !['paint', 'alu', 'plastic', 'rubber', 'cleanPoly'].includes(v.finish))
        v.finish = null;
      v.hue = v.hue == null ? null : genClamp(v.hue, 0, 359);
      if (v.tint != null && !/^#[0-9a-fA-F]{6}$/.test(String(v.tint)))
        v.tint = null;
      if (!v.unmounted) total += v.capacity;
    }
    if (E.kind === 'battery') { E.kWh = total; S.fuel.litres = 0; }
    else { S.fuel.litres = genClamp(total, 0, genBig(S) ? 8000 : 2000); E.kWh = 0; }   // (DC3-EDITABLE's 8 000 L, as above)
    // `fuel.tank` is the pre-G99 station and is kept as a READING of the first
    // vessel's bay, because GEN_ACCESS decides where the filler cap goes from
    // it and a cap that moved would be a fitting nobody asked to move.
    const b0 = E.vessels[0] && E.vessels[0].bay;
    S.fuel.tank = b0 === 'wingRoot' ? 'wing'
                : b0 === 'wingPanel' ? 'panel' : 'nose';
  }
  cb.baggage = genClamp(cb.baggage, 0, 60);
  if (!['glass', 'none'].includes(cb.glazing)) cb.glazing = 'glass';
  if (!['acrylic', 'polycarbonate', 'glass', 'film'].includes(cb.glazingMat)) cb.glazingMat = 'acrylic';
  // (WEIGHT STUDY L3: the light control runs, GEN_OUTFIT.ctlKgMLight - latent, 'light' the only stated value)
  if (cb.ctlRuns != null && cb.ctlRuns !== 'light') delete cb.ctlRuns;
  cb.glazedM2 = (typeof cb.glazedM2 === 'number' && isFinite(cb.glazedM2) && cb.glazedM2 >= 0)
    ? genClamp(cb.glazedM2, 0, 40) : null;
  // G3516 (NEW-SHAPES-1): an OPEN COCKPIT'S SCREENS, m2 as the join measured them (cabin.glazing 'none' because every
  // seated section is open, tools/_cage_join.js). ABSENT unless the join wrote it - no default, so every build that
  // never opened a section keeps every key it had; the frame bills it (61_gen_frame)
  if ('screenM2' in cb) {
    if (typeof cb.screenM2 === 'number' && isFinite(cb.screenM2) && cb.screenM2 > 0) cb.screenM2 = genClamp(cb.screenM2, 0, 10);
    else delete cb.screenM2;
  }
  // G185: the wing clamp is a function of the PLANE (clampWing, above), run
  // on every entry of wings[] — a biplane's second plane keeps the same
  // envelope as the first.
  // G185: at most TWO planes (a triplane is a follow-on)
  if (S.wings.length > 2) S.wings.length = 2;
  S.wings.forEach((wk, k) => clampWing(wk, S, k));
  {
    const br = S.bracing;
    // PILLAR-ANCHORS (P4, the user 3 Nov: "which pillar is less important; the most important is that anchors land on
    // a pillar"): THE LIFT STRUT'S ROOT STATION, metres aft of the firewall, when the builder picked a pillar (the
    // join writes the picked pillar's ring station; 61_gen_frame roots the strut on the ring nearest it). Absent or
    // null = the frame's own rule, every build before the row - nothing is added to a spec that does not state it
    if (br.strutAt != null) br.strutAt = isFinite(+br.strutAt) && +br.strutAt >= 0 ? +br.strutAt : null;
    if (!['none', 'N', 'I'].includes(br.interplane)) br.interplane = 'none';
    br.interplaneAt = genClamp(br.interplaneAt == null ? 0.62 : br.interplaneAt, 0.30, 0.95);
    if (!['none', 'both', 'flying'].includes(br.wires)) br.wires = 'both';
    if (!['N', 'V'].includes(br.cabane)) br.cabane = 'N';
    if (S.wings.length === 2) {
      // THE PAIR. One plane above the other, and not both on one longeron:
      // (parasol|high) over (low|mid). The first plane keeps what it says;
      // the second is coerced to the other band.
      const rank = { low: 0, mid: 0.5, high: 1, parasol: 1.5 };
      const [w0, w1] = S.wings;
      // (the band rule — genPlanePair — replaced G185's rank test here)
      w1.position = genPlanePair(w0.position, w1.position);
      // wires need the interplane station to land on
      if (br.wires !== 'none' && br.interplane === 'none') br.interplane = 'N';
      // a sesquiplane's small plane is at least 0.45 of the big one
      const up = rank[w0.position] > rank[w1.position] ? w0 : w1, lo = up === w0 ? w1 : w0;
      if (lo.span < 0.45 * up.span) lo.span = 0.45 * up.span;
      // THE FUSELAGE LIFT-STRUT FAN DOES NOT EXIST ON A BIPLANE — the truss
      // braces both planes (61_gen_frame's truss branch) — so the fuselage
      // bracing reads 'cantilever' for every consumer of the flat flag
      br.type = 'cantilever';
    }
  }
  if (!GEN_TIPS[S.tail.tip]) S.tail.tip = 'rounded';
  // null is legal on the two overrides and means 'use tail.tip'
  // G2640: down to -0.5 - a stab drawn BELOW the tail cone's mid-height (the
  // mosquito's on its boom's centre, the Cub's on its longerons) was clamped up
  // to it: 2.6 and 4.6 cm above the drawn stab (the geometry-parity row)
  S.tail.stabH = genClamp(S.tail.stabH == null ? 0 : S.tail.stabH, -0.5, 1);
  S.tail.vSweep = genFieldClamp('tail.vSweep', S.tail.vSweep);
  S.tail.vRootDrop = genClamp(S.tail.vRootDrop == null ? 0 : S.tail.vRootDrop, 0, 1.0);   // G2640
  // FIN-KEEL (21 Dec): the keel tab's area flown where it is drawn, under the post (the join's tail.keel: S m2 of Sv,
  // dy m its quarter chord under the post's top, dx m aft of the fin root's mid-chord, c m its chord). Absent or not a
  // number: deleted - the whole of Sv flies on the fin's truss, as every build before it
  { const K = S.tail.keel;
    if (K && typeof K === 'object' && [K.S, K.dy, K.dx, K.c].every(v => v != null && isFinite(+v)) && +K.S > 0 && S.tail.Sv > 0)
      S.tail.keel = { S: genClamp(+K.S, 0, 0.5 * S.tail.Sv), dy: genClamp(+K.dy, 0, 2), dx: genClamp(+K.dx, -2, 3),
                      c: genClamp(+K.c, 0.02, 3) };
    else delete S.tail.keel; }
  const dr = S.tail.dorsal || (S.tail.dorsal = {});
  dr.height = genClamp(dr.height == null ? 0.16 : dr.height, 0, 0.90);
  dr.width  = genClamp(dr.width  == null ? 0.55 : dr.width,  0.15, 1.60);
  dr.angle  = genFieldClamp('tail.dorsal.angle', dr.angle);
  dr.len    = genClamp(dr.len    == null ? 0.34 : dr.len,    0, 2.00);
  if (S.tail.tipV != null && !GEN_TIPS[S.tail.tipV]) S.tail.tipV = null;
  if (S.tail.tipH != null && !GEN_TIPS[S.tail.tipH]) S.tail.tipH = null;
  // REAL-CANON (A0 13 Nov): `drawn` - PETREL-LS's drawn-tail rules - is stated (1) or absent, never false
  if (S.tail.drawn) S.tail.drawn = 1; else delete S.tail.drawn;
  const tEnv = genTailEnv(false, S.tail.drawn);   // TAIL-ENV (no taper or control chord of its own in `big`)
  S.tail.hTaper = genClamp(S.tail.hTaper == null ? 1 : S.tail.hTaper, ...tEnv.hTaper);
  S.tail.vTaper = genClamp(S.tail.vTaper == null ? 1 : S.tail.vTaper, ...tEnv.vTaper);
  if (!['conventional', 'v', 'twinBoom'].includes(S.tail.type)) S.tail.type = 'conventional';
  S.tail.boomX = genClampN(S.tail.boomX, 0.3, 4.0);
  S.tail.boomLen = genClampN(S.tail.boomLen, 0.5, 8.0);
  S.tail.boomR = genClampN(S.tail.boomR, 0.03, 0.30);
  S.tail.boomX0 = genClampN(S.tail.boomX0, 0, 12);          // G266
  S.tail.boomTaper = genClampN(S.tail.boomTaper, 0.3, 1);
  S.tail.boomIncl = genClamp(S.tail.boomIncl || 0, -15, 15);
  S.tail.boomDy = genClamp(S.tail.boomDy || 0, -0.8, 0.8);
  S.tail.stabY = genClampN(S.tail.stabY, -1, 4);
  S.tail.boomOval = genClampN(S.tail.boomOval, 1, 2);
  // the V's dihedral. Too shallow and it cannot make yaw at any sane area; too
  // steep and it cannot make pitch. The Bonanza's is about 33.
  // LAZAIR (24 Nov, the user: an inverted V-tail on a single boom): THE SIGN IS THE WAY - a negative vAngle is the
  // classic V hung DOWN from the tail (the same 20-55 bounds on its size); every V before it is positive, to the bit
  S.tail.vAngle = S.tail.vAngle < 0 ? -genClamp(-S.tail.vAngle, 20, 55)
                                    : genClamp(S.tail.vAngle == null ? 33 : S.tail.vAngle, 20, 55);
  // ...and its drawn root's height (vRootY, m over the keel datum: the join's), the key only on a V hung down
  if (S.tail.type === 'v' && S.tail.vAngle < 0 && S.tail.vRootY != null && isFinite(+S.tail.vRootY)) S.tail.vRootY = genClamp(+S.tail.vRootY, -2, 4);
  else delete S.tail.vRootY;
  // LAZAIR-TWIN: the V's bar (its station along the panels, 0.1-0.9), the key only on a V hung down
  if (S.tail.type === 'v' && S.tail.vAngle < 0 && +S.tail.vBar > 0) S.tail.vBar = genClamp(+S.tail.vBar, 0.1, 0.9);
  else delete S.tail.vBar;
  // G3800 (TAILWHEELS): THE INVERTED V ON TWIN BOOMS (61_gen_frame's T.vee: a panel down and inboard from each boom, the
  // tail's wheels at the tips). Its own keys - a twin boom states the V's vAngle / Svt null (GEN_FIELDS 'tail.type').
  // ivAngle (deg, the panels' cant below the horizontal; the key's presence IS the layout), ivGap (m, the gap between
  // the two tips), ivS (m2, both panels' true area: the join's measure, or null - derived from the volumes). Off twin
  // booms, or absent: no key at all
  if (S.tail.type === 'twinBoom' && S.tail.ivAngle != null && isFinite(+S.tail.ivAngle)) {
    S.tail.ivAngle = genClamp(+S.tail.ivAngle, 20, 55);
    S.tail.ivGap = genClamp(S.tail.ivGap == null ? 0.30 : +S.tail.ivGap || 0, 0.10, 1.20);
    if (S.tail.ivS != null) S.tail.ivS = genClamp(+S.tail.ivS || 0.2, 0.20, 14.0); else delete S.tail.ivS;
    // G3801 (the user 4 Nov: "can we also have inverted T-tail, but on the outside? And for the upward T-Tail ... an
    // option where they face towards each other, inwards. So we have all possible options, with little wheels if the V
    // is downward"): THE V FROM THE BOOMS, FOUR WAYS - ivDir 'downIn' (the Shadow's, the default: no key), 'downOut',
    // 'upIn', 'upOut'; an inward panel's span is the booms' (boomX - ivGap / 2), an outward one's is ivReach (m, the
    // tip's lateral reach outboard of its boom; default boomX - 0.15, the inward default's)
    if (['downOut', 'upIn', 'upOut'].indexOf(S.tail.ivDir) < 0) delete S.tail.ivDir;
    if (/Out$/.test(S.tail.ivDir || '') && S.tail.ivReach != null) S.tail.ivReach = genClamp(+S.tail.ivReach || 0.2, 0.20, 2.0);
    else delete S.tail.ivReach;
  } else { delete S.tail.ivAngle; delete S.tail.ivGap; delete S.tail.ivS; delete S.tail.ivDir; delete S.tail.ivReach; }
  // T2.3 (140): the stabiliser's INCIDENCE, degrees, leading edge up +
  // (a stab is usually set a degree or two nose-down; the birdman's sits
  // inclined at rest). 0 = every build before: the spars level
  S.tail.hInc = genClamp(S.tail.hInc || 0, -10, 10);
  // HULL-B1: 'hull' - the fuselage is the boat (the cage's hullOn; its measured lines ride gear.hull)
  if (!['taildragger', 'tricycle', 'floats', 'hull'].includes(S.gear.type)) S.gear.type = 'taildragger';
  // MONOWHEEL (the Archaeopteryx study's stage 1, 11 Nov; the user: "a true single-wheel gear type, we will reuse it on
  // other gliders"): THE MAINS ARE ONE WHEEL ON THE CENTRELINE - a sailplane's, a motor glider's. A flag on a wheeled
  // gear, not a type: the third unit keeps its own end (a nose wheel or a nose skid ahead - 'tricycle' -, a tail wheel or
  // a tail skid behind - 'taildragger'), and every rule that reads the type reads the same unit. At rest the wing goes
  // down on a tip (the wingtip skid, wings[0].tipSkid, is the wing's own row). The key only when on (a two-wheel build's
  // spec is the bytes it was); no retraction, no trailing link (both are built per side)
  if (S.gear.mono === true && (S.gear.type === 'taildragger' || S.gear.type === 'tricycle')) {
    // (WS-558: any monowheel may retract - a sailplane's, built light or not: the kit is GEN_RULES.ulGear.retractKg; until
    //  23 Dec only the ULTRALIGHT one could, and the LS4's card took the 250 kg wheel to get it: certified for 250 / 542 kg)
    if (S.gear.ul !== true) delete S.gear.ul;
    if (S.gear.suspension === 'lever') S.gear.suspension = 'oleo';     // (L6: the ultralight monowheel, GEN_RULES.ulGear - the key only when on)
  } else { delete S.gear.mono; delete S.gear.ul; }
  // (THE TOW HOOK, GEN_RULES.towHook: a nose or a CG release on a wheeled gear - the key only when one is fitted; a spec
  //  built from its cage without the join - a design bake - reads the cage's row, as the frame reads whProfile)
  if (S.gear.towHook == null && S.cage && Math.round(+S.cage.towHook || 0) > 0) S.gear.towHook = ['nose', 'cg'][Math.min(2, Math.round(+S.cage.towHook)) - 1];
  if (!((S.gear.towHook === 'nose' || S.gear.towHook === 'cg') && (S.gear.type === 'taildragger' || S.gear.type === 'tricycle'))) delete S.gear.towHook;
  // (GLIDERS WS-524: the glider's own line force, daN - only with a hook, the key only when set)
  if (S.gear.towLineDaN == null && S.cage && +S.cage.towLine > 0) S.gear.towLineDaN = +S.cage.towLine;   // (a spec without the join reads the cage's row, as the hook does)
  if (S.gear.towHook && +S.gear.towLineDaN > 0) S.gear.towLineDaN = Math.max(GEN_RULES.towLine.minDaN, Math.min(GEN_RULES.towLine.maxDaN, Math.round(+S.gear.towLineDaN)));
  else delete S.gear.towLineDaN;
  // (GLIDERS WS-524: the launch wheel - only under a tricycle's nose skid, the key only when fitted; a design bake reads the cage's row)
  if (S.gear.launchWheel == null && S.cage && +S.cage.s2LaunchWheel) S.gear.launchWheel = true;
  if (!(S.gear.launchWheel === true && S.gear.type === 'tricycle' && S.gear.twMode === 'skid')) delete S.gear.launchWheel;
  // (THE CATEGORY, GEN_CATEGORY: the key only off 'normal'; a design bake reads the cage's certCat row, as the tow hook)
  if (S.category == null && S.cage && Math.round(+S.cage.certCat || 0) > 0) S.category = GEN_CATEGORY_KEYS[Math.min(GEN_CATEGORY_KEYS.length - 1, Math.round(+S.cage.certCat))];
  if (!GEN_CATEGORY[S.category] || S.category === 'normal') delete S.category;
  // MONOWHEEL: THE SUNK MAINS - the share of the wheel's diameter inside the body (the cage's s1Sink, the join's); the
  // drag counts the rest, no leg in the stream. Absent at 0
  if (+S.gear.sink > 0) S.gear.sink = genClamp(+S.gear.sink, 0, 0.7); else delete S.gear.sink;
  // H2 (G389): the measured floats — the drawn hull's parameters and its
  // placement; absent, the frame sizes a pair from the gross (H1's rule)
  if (S.gear.floats && typeof S.gear.floats === 'object') {
    const f = S.gear.floats;
    // FLOATS-CLASSIC (2026-11-03): an EDO-style record ('edo', the only style a record names - a Wipline carries none)
    // may be an EDO Model 78 (the DC-3's: 12.8 m, 1.73 m of beam, ~1 t a hull), so ITS length, beam, hull mass and
    // rudder depth get room the Wipline line never needed; every other record keeps the bounds it had, to the bit
    if (f.style != null && f.style !== 'edo') delete f.style;
    const big = f.style === 'edo';
    // G451: THE WIPLINE FAMILY (32_hydro DEF): the catalogue runs 4.6-9.9 m;
    // every key absent falls to the family's own (scaled to the length) in
    // the frame, so only what is present is clamped. A record from before
    // G451 (yBow, bBow, hSide, xFlat) carries keys the family no longer
    // reads; they ride along harmlessly and the hull is the family's.
    f.L = genClamp(f.L || 4.3, 2.0, big ? 16.0 : 12.0);
    f.xs = genClamp(f.xs || 0.553 * f.L, 0.3 * f.L, 0.7 * f.L);
    f.B = genClamp(f.B || 0.67, 0.3, big ? 2.2 : 1.6);
    f.beta = genClamp(f.beta == null ? 22 : f.beta, 0, 45);
    f.betaA = genClamp(f.betaA == null ? Math.min(f.beta, 18) : f.betaA, 0, 45);
    f.hs = genClamp(f.hs == null ? 0.013 * f.L : f.hs, 0, 0.2);
    f.aftAngle = genClamp(f.aftAngle == null ? 6.5 : f.aftAngle, 0, 15);
    f.bStern = genClamp(f.bStern == null ? 0.42 : f.bStern, 0.15, 1.0);
    for (const [k, lo, hi] of [['H', 0.2, big ? 2.0 : 1.5], ['betaBow', 10, 70], ['aftCurve', 0, 0.3], ['flatK', 0.05, 0.7], ['stemK', 0.05, 0.7],
                               ['rake', 0, 35], ['noseR', 0.02, 0.45], ['planK', 1.0, 5.0], ['flare', 0, 15], ['bevel', 0, 0.08],
                               ['rChine', 0, 0.05], ['rGun', 0, 0.08], ['rLip', 0, 0.04], ['rTransom', 0, 0.06],
                               ['railW', 0, 0.1], ['railT', 0, 0.02], ['keelW', 0, 0.12], ['keelH', 0, 0.03], ['skZ', 0.2, 0.8],
                               ['skW', 0, 0.08], ['skH', 0, 0.03], ['wrArea', 0.01, big ? 1.2 : 0.6], ['wrDepth', 0.05, big ? 1.4 : 0.8], ['mFloat', 5, big ? 2000 : 600],
                               ['fineK', -0.7, 1], ['scale', 0.3, big ? 4 : 3], ['xAft', 0.05, big ? 3.0 : 2.0], ['sheerK', 0, 0.5], ['aftHold', 0, 0.6], ['aftPow', 1, 3],
                               ['crownK', 0, 0.985], ['bowDrop', 0, 0.4], ['noseMul', 1, 3], ['shoulderZ', 0.3, 1], ['tumble', 0, 40], ['flute', 0, 0.2]])
      if (f[k] != null) f[k] = genClamp(+f[k] || 0, lo, hi);
    if (f.preset != null && typeof f.preset !== 'string') delete f.preset;
    f.track = genClamp(f.track == null ? 0.8 : f.track, 0.3, big ? 4.0 : 2.0);
    f.inc = genClamp(f.inc == null ? 0 : f.inc, -5, 10);   // G396.3: the keel's incidence, deg, bow down positive (0: measured no unstick gain at 3 or 5 on the card, and the fixture's approach went around at 3 — a row, not a default)
    f.x = f.x == null ? null : genClamp(f.x, -3, big ? 12 : 6);
    f.y = f.y == null ? null : genClamp(f.y, big ? -4.5 : -2.5, 0.5);
    // AMPH-FLOATS (GEAR-LEVER, 13 Nov): THE AMPHIBIAN'S WHEELS (the join's, as drawn: the float's own frame, x aft of
    // the step, y up from its keel) - a nose wheel in each bow, the mains aft of each step; their tyres, the mains'
    // count, the system's kg over the seaplane's (absent: the frame estimates it). The key only on an amphibian
    if (f.amph && typeof f.amph === 'object' && Array.isArray(f.amph.main) && Array.isArray(f.amph.nose)) {
      const a = f.amph, xy = v => [genClamp(+v[0] || 0, -0.8 * f.L, f.L), genClamp(+v[1] || 0, -1.5, 1.5)];
      f.amph = { main: xy(a.main), nose: xy(a.nose), rM: genClamp(+a.rM || 0.18, 0.08, 0.6), rN: genClamp(+a.rN || 0.12, 0.05, 0.5),
                 wM: genClamp(+a.wM || 0.13, 0.04, 0.4), wN: genClamp(+a.wN || 0.10, 0.03, 0.4), mainN: a.mainN === 2 ? 2 : 1,
                 ...(a.kg != null && isFinite(+a.kg) ? { kg: genClamp(+a.kg, 5, 1500) } : {}), ...(a.est ? { est: 1 } : {}) };
    } else delete f.amph;
  } else S.gear.floats = null;
  // HULL-B2: THE BOAT'S MEASURED LINES (the join's cageHullTable): rows { x, yk, b, yc, bd, yd } in the water's frame
  // (x aft of the step, y up from its keel, metres), plus the step keel's place (x aft of the firewall, y over the keel
  // datum). A row that is not six finite numbers drops the record. ABSENT otherwise -
  // no key is added to a build that is not a boat.
  if (S.gear.hull && typeof S.gear.hull === 'object') {
    const h = S.gear.hull, K6 = ['x', 'yk', 'b', 'yc', 'bd', 'yd'];
    const rows = Array.isArray(h.sta) ? h.sta.filter(r => r && K6.every(k => Number.isFinite(+r[k])))
      .map(r => Object.assign({ x: genClamp(+r.x, -12, 16), yk: genClamp(+r.yk, -2, 4), b: genClamp(+r.b, 0, 3), yc: genClamp(+r.yc, -2, 4),
                   bd: genClamp(+r.bd, 0, 3), yd: genClamp(+r.yd, -2, 5) },
                   // (HULL-B48: a fluted bottom's water ridge - across and its height - rides along; the normaliser dropped it,
                   // so the water read the plain V under a drawn arch)
                   Number.isFinite(+r.zr) && Number.isFinite(+r.yr) ? { zr: genClamp(+r.zr, 0, 3), yr: genClamp(+r.yr, -2, 4) } : {}))
      .sort((a, b) => a.x - b.x) : [];
    const nF = rows.filter(r => r.x <= 0).length, nA = rows.length - nF;
    if (rows.length > 200 || nF < 2 || nA < 2) delete S.gear.hull;
    else {
      h.sta = rows;
      h.x = h.x == null || !Number.isFinite(+h.x) ? null : genClamp(+h.x, -4, 12);
      h.y = h.y == null || !Number.isFinite(+h.y) ? null : genClamp(+h.y, -2.5, 2.0);
      h.steps = h.steps === 0 ? 0 : h.steps === 2 ? 2 : 1;   // (HULL-B31: two steps - the table carries the second break)
      // the strut tip floats (HULL-B3): absent = none
      if (h.tips && typeof h.tips === 'object') {
        // kg 0 / y -1 (or absent): not fitted - the frame's gross rule (HULL-B5)
        h.tips = { on: h.tips.on === 0 ? 0 : 1, at: genClamp(Number.isFinite(+h.tips.at) ? +h.tips.at : 0.85, 0.3, 0.98),   // (HULL-B28: an outrigger stands inboard, to 0.3)
                   kg: Number.isFinite(+h.tips.kg) && +h.tips.kg > 0 ? genClamp(+h.tips.kg, 2, 2000) : 0,
                   y: Number.isFinite(+h.tips.y) && +h.tips.y > -0.999 ? genClamp(+h.tips.y, -0.99, 3) : -1,
                   // (HULL-B26: 'wing' = the wing's own tips are the floats - its drooped, buoyant tip; absent = strut floats)
                   ...(h.tips.mode === 'wing' || h.tips.mode === 'outrigger' ? { mode: h.tips.mode } : {}),
                   // (HULL-B45: the plane the strut floats hang under - 1 = a biplane's second plane, the Super Petrel's
                   // lower wing; absent = the first)
                   ...(h.tips.plane === 1 ? { plane: 1 } : {}) };   // (HULL-B28: 'outrigger' - the strut float's record, sized and seated as a side hull)
      } else h.tips = null;
      // HULL-B19: the sponsons - absent = none; kg 0 / y -1 not fitted (the frame's rule)
      if (h.spon && typeof h.spon === 'object' && h.spon.on) {
        const sp = h.spon;
        h.spon = { on: 1, kg: Number.isFinite(+sp.kg) && +sp.kg > 0 ? genClamp(+sp.kg, 2, 3000) : 0,
                   y: Number.isFinite(+sp.y) && +sp.y > -0.999 ? genClamp(+sp.y, -0.99, 2) : -1,
                   x: genClamp(Number.isFinite(+sp.x) ? +sp.x : 0.3, -3, 5), w: genClamp(Number.isFinite(+sp.w) ? +sp.w : 0.32, 0.05, 3),
                   // HULL-B21: the stub (mode 'stub'): its mean chord (0 not fitted), span / chord, thickness / chord
                   mode: sp.mode === 'stub' || sp.mode === 'root' ? sp.mode : 'float', c: Number.isFinite(+sp.c) && +sp.c > 0 ? genClamp(+sp.c, 0.2, 4) : 0,   // (HULL-B29: 'root' - the low wing's own roots plane)
                   k: genClamp(Number.isFinite(+sp.k) ? +sp.k : 0.75, 0.3, 2), t: genClamp(Number.isFinite(+sp.t) ? +sp.t : 0.22, 0.08, 0.4) };
      } else delete h.spon;
    }
  } else if (S.gear.hull !== undefined) delete S.gear.hull;
  // (a 'hull' with no usable record keeps its type and flies on floats the frame sizes by the gross: a seaplane that
  // floats, never a boat on phantom wheels - 61_gen_frame.js HULL-B3)
  // RETRACT-1 (2026-11-03, futureDesigns/RETRACT-STUDY-2026-11.md §3.1): THE RETRACTABLE GEAR - a tricycle's three wheels
  // swing up in flight. The key only when chosen (the full swivel's rule, G3575): a fixed build carries none and its spec,
  // its def and its flight are what they were, to the bit. `time` the cycle (s, one way - an Arrow ~7, the A5 ~7, a
  // Bonanza ~4), `act` what drives it (electric / hydraulic: the bus must be alive; manual: the pilot's arm), `emerg`
  // the emergency extension (crank, free fall, hand pump, gas blow-down - each its time, 30_solver gearEmerg)
  // TAIL-RETRACT (2026-11-09): ...and a taildragger's MAINS (the DC-3's into its nacelles): its tailwheel stays down, fixed
  // (AMPH-FLOATS: an amphibian's floats retract their wheels too - floats with gear.floats.amph; never plain floats)
  const AMPH_FLOATS = S.gear.type === 'floats' && !!(S.gear.floats && S.gear.floats.amph);
  if (S.gear.retract && typeof S.gear.retract === 'object' && (S.gear.type === 'tricycle' || S.gear.type === 'taildragger' || (S.gear.mono && S.gear.ul) || AMPH_FLOATS)) {   // (the ultralight monowheel: its main alone, the tail wheel fixed)
    const r = S.gear.retract;
    r.time = genClamp(r.time == null ? 6 : +r.time || 6, 2, 20);
    if (!['electric', 'hydraulic', 'manual'].includes(r.act)) r.act = 'hydraulic';
    if (!['crank', 'freefall', 'pump', 'blow'].includes(r.emerg)) r.emerg = r.act === 'hydraulic' ? 'freefall' : 'crank';
    // G1: the FRACTION of the fold it retracts (1 all the way: the key absent; 0.6 a Catalina's or a DC-3's - the stowed
    // wheel still rolls), and the LIFT the drawn fold gives the wheel's lowest point (m, the join's measurement; absent:
    // the frame's own rule, 30_solver GH x frac)
    if (r.frac != null) { r.frac = genClamp(+r.frac || 1, 0.3, 1); if (r.frac >= 1) delete r.frac; }
    if (r.lift && typeof r.lift === 'object') {
      for (const k of ['mains', 'nose']) if (r.lift[k] != null) r.lift[k] = genClamp(+r.lift[k] || 0, 0, 3); else delete r.lift[k];
      if (!Object.keys(r.lift).length) delete r.lift;
    } else delete r.lift;
    // G3 (RETRACT-STUDY §8.3): THE WELLS the stowed units reserve, the join's measurement - per unit its station range x
    // (the frame's body x), its band of the section lv (0 keel .. 1 top), its span fractions, and its litres in the body
    // and in the wing. The bays give them up (60c genBayResolve). Only with a retraction; four at the most
    if (Array.isArray(S.gear.wells)) {
      const ok = w => w && typeof w === 'object' && Array.isArray(w.x) && w.x.length === 2 && w.x.every(v => isFinite(+v));
      S.gear.wells = S.gear.wells.filter(ok).slice(0, 4).map(w => {
        const pair = (a, lo, hi) => { const u = [genClamp(+a[0] || 0, lo, hi), genClamp(+a[1] || 0, lo, hi)]; return u[0] <= u[1] ? u : [u[1], u[0]]; };
        const o = { unit: ['L', 'R', 'T'].includes(w.unit) ? w.unit : 'L', x: pair(w.x, -20, 40),
                    bodyL: genClamp(+w.bodyL || 0, 0, 2000), wingL: genClamp(+w.wingL || 0, 0, 2000) };
        if (Array.isArray(w.lv) && w.lv.length === 2) o.lv = pair(w.lv, 0, 1);
        if (Array.isArray(w.span) && w.span.length === 2) o.span = pair(w.span, 0, 1.5);
        return o;
      });
      if (!S.gear.wells.length) delete S.gear.wells;
    } else delete S.gear.wells;
    // a retracting gear wears no spat, trouser or leg shroud (its doors are its fairing, RETRACT-STUDY §8): the drag and
    // the mass price it bare (the fairing fields are normalised just below, so they must be set before)
    S.gear.fairing = S.gear.twFairing = 'none'; S.gear.legFair = S.gear.twLegFair = 'none';
  } else { delete S.gear.retract; delete S.gear.wells; }
  if (!GEN_SUSPENSION[S.gear.suspension]) S.gear.suspension = 'bungee';
  // WILGA-GEAR: THE TRAILING-LINK LEG'S DRAWN GEOMETRY (the join's measurement of the drawn leg, frame axes relative to
  // the axle at full extension - GEN_RULES.lever says which) rides only a lever suspension on wheels; absent, the frame
  // builds the reference leg (GEN_RULES.lever). A build that never chose it carries no key (to the bit)
  if (S.gear.suspension === 'lever' && (S.gear.type === 'taildragger' || S.gear.type === 'tricycle') && !S.gear.retract) {
    const v = S.gear.lever;
    if (v && typeof v === 'object') {
      const pt = (a, lo, hi) => Array.isArray(a) && a.length === 3 && a.every(c => isFinite(+c)) ? a.map(c => genClamp(+c, lo, hi)) : null;
      const o = {};
      for (const k of ['piv', 'horn', 'top']) { const q = pt(v[k], -2, 2); if (q) o[k] = q; }
      if (!(o.piv && o.horn && o.top)) delete S.gear.lever;
      else {
        o.w = genClamp(+v.w || GEN_RULES.lever.w, 0.02, 0.2);
        o.comp = genClamp(isFinite(+v.comp) ? +v.comp : (GEN_RULES.lever.ang - GEN_RULES.lever.comp) * Math.PI / 180, 0.1, 1.5);
        if (v.dSt != null) o.dSt = genClamp(+v.dSt || GEN_RULES.lever.dSt, 0.02, 0.4);
        S.gear.lever = o;
      }
    } else delete S.gear.lever;
    // the trailing link wears no wheel fairing (its wheel swings on the arm under the leg's boot; the user, 9 Nov): the
    // drag, the mass and the price follow the drawing - the leg-fairing row is its fairing
    S.gear.fairing = 'none';
  } else {
    delete S.gear.lever;
    if (S.gear.suspension === 'lever') S.gear.suspension = 'oleo';   // (a retracting gear or floats: no trailing link)
  }
  // WHEEL FAIRINGS, off by default. `spat` is the shell over the wheel alone;
  // `full` carries it up the leg as well. The drag model this comment once
  // said "may arrive" arrived at G115 (genGearCdA prices these fields), the
  // mass model at G133 (genLattice bills them, GEN_FAIR_MATS × GEN_PRICES).
  if (!['none', 'spat', 'full'].includes(S.gear.fairing)) S.gear.fairing = 'none';
  // G121.2: the THIRD WHEEL's own fairing. Since G133 the tailwheel castor
  // draws its own shell, so this prices on every leg family — the old
  // tricycle-only condition in genGearCdA is retired.
  if (!['none', 'spat', 'full'].includes(S.gear.twFairing)) S.gear.twFairing = 'none';
  // G3800 (TAILWHEELS): THE TAIL CONTACT'S KIND - 'lock' (the lockable wheel, the DC-3's), 'fixed', 'skid', or no key
  // at all: the steerable wheel (the Scott kind, every taildragger's default). G3575's full swivel (`twSwivel: true`, the
  // DC-3's only) is the lockable wheel now: a saved one loads as 'lock', and the old key goes
  if (S.gear.twSwivel === true && S.gear.twMode == null) S.gear.twMode = 'lock';
  delete S.gear.twSwivel;
  if (!['lock', 'fixed', 'skid'].includes(S.gear.twMode)) delete S.gear.twMode;
  // STEER-2: the steering angle set by hand (the garage row s2SteerDeg, ?steer=new): 2-45 deg, else no key (computed: 39_ground_path)
  if (S.gear.steerDeg != null) { const v = +S.gear.steerDeg; if (Number.isFinite(v) && v > 0) S.gear.steerDeg = Math.min(45, Math.max(2, v)); else delete S.gear.steerDeg; }
  // (19 Dec) a saved build that still carries the strut its own cage no longer draws (the merge's hole, GEN_JOIN_GEAR_WHEN_CHOSEN): the
  // cage is the aeroplane - the style row absent IS the leaf spring (GEN_LEVER_ROW_OFF)
  if (S.gear.twOleo && S.cage && typeof S.cage === 'object' && Math.round(+(S.cage.s2_twStyle != null ? S.cage.s2_twStyle : S.cage.twStyle) || 0) !== 1) {
    delete S.gear.twOleo;
    const n = Math.round(+S.cage.s2_twLeaves || 1); if (S.gear.twLeaves == null && n >= 2 && Math.round(+S.cage.s2Leg) === 3) S.gear.twLeaves = Math.min(4, n);
  }
  // WS-237: THE TAIL SPRING'S LEAF PACK (61_gen_frame LEAF) - 2 to 4 leaves; 1 (or no key) is the single leaf every build
  // flew, so no key: a saved build without it flies as it did; a taildragger's leaf spring only (a tricycle's nose leg, floats, the PC-6 oleo strut: no key)
  if (S.gear.twLeaves != null) { const n = Math.round(+S.gear.twLeaves); if (n >= 2 && S.gear.type === 'taildragger' && !S.gear.twOleo) S.gear.twLeaves = Math.min(4, n); else delete S.gear.twLeaves; }
  // LAZAIR (24 Nov): THE V TIPS' WHEELS (the join's gear.vTip, a single body's V hung down: tail.type 'v', vAngle < 0) -
  // mode 'tail' (the tail contact is the two tips: a taildragger's), 'extra' (two more rolling contacts, castoring or
  // fixed); R the wheel's radius, fork the hub's drop past the tyre under the tip, z the tips' lateral place, x / y an
  // extra pair's station and height (the join's measure; absent: under the frame's V tips). Anything else: no key
  { const VT = S.gear.vTip, fin = v => v != null && isFinite(+v);
    if (VT && typeof VT === 'object' && S.tail && S.tail.type === 'v' && S.tail.vAngle < 0
        && ((VT.mode === 'extra' && (S.gear.type === 'taildragger' || S.gear.type === 'tricycle'))
            || (VT.mode === 'tail' && S.gear.type === 'taildragger'))) {
      const o = { mode: VT.mode, R: genClamp(fin(VT.R) ? +VT.R : 0.10, 0.03, 0.25), fork: genClamp(fin(VT.fork) ? +VT.fork : 0.03, 0, 0.40) };
      if (fin(VT.z) && +VT.z > 0) o.z = genClamp(+VT.z, 0.05, 4);
      if (VT.mode === 'extra' && fin(VT.x) && fin(VT.y)) { o.x = +VT.x; o.y = +VT.y; }
      if (VT.mode === 'extra' && VT.castor === true) o.castor = true;
      S.gear.vTip = o;
    } else delete S.gear.vTip; }
  // G133: the LEG fairings, the droplet lengths and the layup — every one
  // drawn by the gear layer before it is priced anywhere (the G121.2 rule).
  if (!['none', 'fair'].includes(S.gear.legFair)) S.gear.legFair = 'none';
  if (!['none', 'fair'].includes(S.gear.twLegFair)) S.gear.twLegFair = 'none';
  S.gear.fairTail = genClamp(S.gear.fairTail == null ? 1 : S.gear.fairTail,
                             0.70, 1.60);
  S.gear.twFairTail = genClamp(S.gear.twFairTail == null ? 1 : S.gear.twFairTail,
                               0.70, 1.60);
  if (!GEN_FAIR_MATS[S.gear.fairMat]) S.gear.fairMat = 'glass';
  if (S.gear.brakes != null && !GEN_BRAKES[S.gear.brakes]) delete S.gear.brakes;   // (the brakes: absent is as it was)
  // SKIS (13 Nov, 29c_ski.js): THE SKI GEAR - the key only when chosen (absent: no key, the build as it was, to the bit).
  // On the wheels' legs only (a taildragger or a tricycle, not folding, not on floats); a ski wears no spat (the wheel-
  // ski's tyre runs through the slot, a plain ski has no wheel): the drag and the mass price the gear bare. Lengths in
  // metres; null / absent = sized at SKI_RULES.pDesign from the gross by the frame
  if (S.gear.ski && typeof S.gear.ski === 'object' && (S.gear.type === 'taildragger' || S.gear.type === 'tricycle') && !S.gear.retract) {
    const k = S.gear.ski, o = { kind: k.kind === 'wheel' || k.kind === 'retract' ? k.kind : 'plain' };
    const num = (v, lo, hi) => Number.isFinite(+v) && v !== null && v !== '' ? genClamp(+v, lo, hi) : undefined;
    const put = (dst, key, v) => { if (v !== undefined) dst[key] = v; };
    put(o, 'L', num(k.L, 0.4, 6)); put(o, 'W', num(k.W, 0.08, 1.5)); put(o, 'tip', num(k.tip, 0, 0.5));
    put(o, 'at', num(k.at, 0.35, 0.85)); put(o, 'inc', num(k.inc, -5, 10));
    // (the planform, 29c skiPlan: the bottom skins' margin, the aft beam's share of the width - 1 a straight plank -, the
    // wheel's cutout's start from the toe; the shell's material: carbon (absent), aluminium, glassfibre)
    put(o, 'skin', num(k.skin, 0, 0.15)); put(o, 'skinL', num(k.skinL, 0, 0.1)); put(o, 'beam', num(k.beam, 0.3, 1));
    put(o, 'notchAt', num(k.notchAt, 0.2, 0.8));
    if (k.mat === 'alu' || k.mat === 'glass') o.mat = k.mat;
    if (o.kind === 'plain') put(o, 'ped', num(k.ped, 0.05, 0.6));
    else put(o, 'prot', num(k.prot, 0, 0.2));
    if (o.kind === 'retract') { put(o, 'drop', num(k.drop, 0.01, 0.3)); put(o, 'time', num(k.time, 2, 60)); }
    if (k.bottom === 'alu') o.bottom = 'alu';
    if (k.third && typeof k.third === 'object') {
      const t = { };
      put(t, 'L', num(k.third.L, 0.2, 3)); put(t, 'W', num(k.third.W, 0.05, 1)); put(t, 'tip', num(k.third.tip, 0, 0.3));
      put(t, 'at', num(k.third.at, 0.3, 0.8)); if (o.kind !== 'plain') put(t, 'prot', num(k.third.prot, 0, 0.15));
      put(t, 'skin', num(k.third.skin, 0, 0.1)); put(t, 'skinL', num(k.third.skinL, 0, 0.1));
      o.third = t;
    }
    S.gear.ski = o;
    S.gear.fairing = S.gear.twFairing = 'none';
    if (o.kind === 'plain') delete S.gear.brakes;      // (a straight ski has no wheel to brake: GEN_BRAKES' pair comes off with it)
  } else delete S.gear.ski;
  // G121 (the review's B8): ONE ENGINE UNTIL THE MOUNTS ARE REAL. `engines`
  // is an array by design and `nEngines` multiplies thrust honestly — but
  // every mount today is the one nose pair, so a second entry would fly as
  // doubled thrust with ZERO asymmetry: no offset nacelles, no engine-out,
  // no Vmc. That is not a twin, it is a lie wearing one's spec. Clamped
  // here, loudly, until P7 gives each engine its own mount nodes; the clamp
  // is the declared guard the review asked for in place of a later surprise.
  // 2026-09-04: THE MOUNTS ARE REAL for one shape — a wing PAIR. 'wing' is
  // exactly two entries (the second is the first's mirror: same type, same
  // station, the other side), every other mount stays one. A lone 'wing'
  // entry is doubled rather than flown as one nacelle on one side.
  // G2790: THE LAYOUTS (GEN_ENG_LAYOUTS above) — an exact list of mounts
  // keeps every entry; each wing pair is its own mirror (entry 2k+1 follows
  // entry 2k of the wing entries), every entry flies entry 0's engine, and
  // a push-pull's rear prop is the front one's mirror hand.
  const LAY = genEngLayoutOf(S.engines);
  if (LAY === 'free') {
    // ENGUNITS E2: a free list, each entry where it says. Held here: at most one engine on the nose, on the aft bulkhead and
    // on the fin (the first of each); a wing engine with no partner gets one; the nose entry first (the frame's firewall
    // pair, the spec's own nose station); one engine type; a pair one station; hands as the entries say
    const one = new Set(), L = [];
    for (const e of S.engines) {
      const m = e.mount || 'nose';
      if (m !== 'wing' && m !== 'wingTop') { if (one.has(m)) continue; one.add(m); }
      L.push(e);
    }
    const E = [];
    for (let i = 0; i < L.length; i++) {
      const a = L[i];
      if (a.mount !== 'wing') { E.push(a); continue; }
      let b = L[i + 1];
      if (b && b.mount === 'wing' && b.unit === a.unit) i++; else b = genClone(a);
      b.x = a.x; b.y = a.y; b.z = a.z; b.pylon = a.pylon; b.tilt = a.tilt;
      for (const k of ['aim', 'pylonAt', 'mountX']) if (a[k] != null) b[k] = a[k]; else delete b[k];
      a.side = -1; b.side = 1;
      E.push(a, b);
    }
    const n0 = E.findIndex(e => (e.mount || 'nose') === 'nose');
    if (n0 > 0) { E.unshift(E.splice(n0, 1)[0]); E[0].no = n0; }      // (the number the garage calls it by: 50_model_codec.js engNumbers)
    while (E.length > GEN_ENG_FREE_MAX) E.pop();
    if (E[E.length - 1].mount === 'wing' && E[E.length - 1].side === -1) E.pop();      // (never half a pair)
    for (let i = 1; i < E.length; i++) {
      E[i].type = E[0].type;
      if (E[0].custom) E[i].custom = genClone(E[0].custom); else delete E[i].custom;
    }
    S.engines = E;
  } else if (LAY) {
    const E = S.engines, e0 = E[0];
    for (let i = 1; i < E.length; i++) {
      E[i].type = e0.type;
      if (e0.custom) E[i].custom = genClone(e0.custom); else delete E[i].custom;
    }
    const W = E.filter(e => e.mount === 'wing');
    for (let k = 0; k + 1 < W.length; k += 2) {
      const a = W[k], b = W[k + 1];
      b.x = a.x; b.y = a.y; b.z = a.z; b.pylon = a.pylon; b.tilt = a.tilt;
      if (a.aim) b.aim = a.aim; else delete b.aim;
    }
    // the outer pair stands outboard of the inner one (a measured inner
    // nacelle past a measured outer one is the pair order swapped)
    if (LAY === 'quad' && W[0].z != null && W[2].z != null && W[2].z < W[0].z + 0.3) {
      const zi = Math.min(W[0].z, W[2].z), zo = Math.max(W[0].z, W[2].z, zi + 0.3);
      W[0].z = W[1].z = zi; W[2].z = W[3].z = genClamp(zo, 0, 6.0);
    }
    if (LAY === 'pushPull') E[1].sense = -E[0].sense;
    // the tandem's pair: one pylon (the front entry's height), the front pulling, the rear pushing, opposite hands
    if (LAY === 'tandem') { E[1].pylon = E[0].pylon; E[0].aim = 'puller'; E[1].aim = 'pusher'; E[1].sense = -E[0].sense;
      if (E[0].pylonForm) E[1].pylonForm = E[0].pylonForm; else delete E[1].pylonForm;
      if (E[0].mountX != null && E[1].pylonAt) E[1].mountX = E[0].mountX; }
  } else if (Array.isArray(S.engines) && S.engines.length) {
    const pair = S.engines[0].mount === 'wing';
    S.engines = S.engines.slice(0, pair ? 2 : 1);
    if (pair && S.engines.length === 1) S.engines.push(genClone(S.engines[0]));
    for (let i = 1; i < S.engines.length; i++) {
      const e = S.engines[i], e0 = S.engines[0];
      // ...and its own HAND (G194): `sense` is the one field the pair may
      // disagree on — counter-rotation is the whole point of it. `aim` is
      // a pair property and follows the first entry like the rest.
      e.mount = e0.mount; e.type = e0.type;
      e.x = e0.x; e.y = e0.y; e.z = e0.z; e.pylon = e0.pylon;
      if (e0.aim) e.aim = e0.aim; else delete e.aim;
      if (e0.custom) e.custom = genClone(e0.custom); else delete e.custom;
    }
  }
  S.cargo.len = genClamp(S.cargo.len || 0, 0, 2.5);
  S.cargo.kg = genClamp(S.cargo.kg || 0, 0, 400);
  fu.tailBays = genClamp(fu.tailBays | 0, 3, 6);
  fu.boom = (fu.boom === 'rod' || fu.boom === 'loft' || fu.boom === 'twin') ? fu.boom : null;
  // THE HUB'S REAR SOCKET (61_gen_frame 3c): the rod slots into the wing's centre section - a rod's only, the key only
  // when on
  if (!(fu.rodHub === true && fu.boom === 'rod')) delete fu.rodHub;
  // THE ROD ROW (WEIGHT STUDY L2b, 12 Nov; the user: "an ultralight rod ... whose stiffness would be impacted"; A0: "the
  // rod row, material + wall per build"): LATENT - absent, the rod is the fuselage's material at GEN_RULES.rodWall, as
  // ever. A rod's only: `rodMat` a GEN_MATERIALS key with a phys row, `rodWall` its tube wall in metres, 0.3 - 3 mm
  if (fu.boom !== 'rod') { delete fu.rodMat; delete fu.rodWall; }
  else {
    if (fu.rodMat != null && !(GEN_MATERIALS[fu.rodMat] && GEN_MATERIALS[fu.rodMat].phys)) delete fu.rodMat;
    if (fu.rodWall != null) { const t = +fu.rodWall; if (Number.isFinite(t) && t > 0) fu.rodWall = genClamp(t, 3e-4, 3e-3); else delete fu.rodWall; }
  }
  // THE HANGING NACELLE (the Archaeopteryx study's stage 3, 61_gen_frame 3d): the cabin hangs on ONE structural mast from
  // the wing's centre section down to the keel - a first plane above the cabin (high or parasol) only; the mast's station
  // on the root chord (hangAt, its middle) and its chord (hangLen), both fractions of the root chord, only with the key
  {
    const w0h = S.wings && S.wings[0], posH = w0h ? (w0h.position || 'high') : null;
    // (hangX: the drawn mast's front and back stations, the join's measure - the frame stands it there)
    const hx = fu.hangX, hxOk = Array.isArray(hx) && hx.length === 2 && hx.every(Number.isFinite) && hx[1] - hx[0] > 0.05 && hx[1] - hx[0] < 2;
    if (!(fu.hang === true && hxOk)) delete fu.hangX;
    // (hangKeel 2: the twin keel tubes either side of the pilot, at hangKeelK of the cabin's height - absent, the single
    // box on the centreline)
    if (!(fu.hang === true && +fu.hangKeel === 2)) { delete fu.hangKeel; delete fu.hangKeelK; }
    else { fu.hangKeel = 2; const kk = +fu.hangKeelK; if (fu.hangKeelK != null && Number.isFinite(kk)) fu.hangKeelK = genClamp(kk, 0.05, 0.95); else delete fu.hangKeelK; }
    if (!(fu.hang === true && (posH === 'high' || posH === 'parasol'))) { delete fu.hang; delete fu.hangAt; delete fu.hangLen; delete fu.hangX; delete fu.hangKeel; delete fu.hangKeelK; }
    else for (const [k, lo, hi] of [['hangAt', 0.10, 0.95], ['hangLen', 0.10, 0.60]]) {
      const v = +fu[k];
      if (fu[k] != null && Number.isFinite(v)) fu[k] = genClamp(v, lo, hi); else delete fu[k];
    }
  }
  fu.postGap = genClamp(fu.postGap, S.tail && S.tail.drawn ? 0.05 : 0.35, 1.10);   // (PETREL-LS's 0.05: a drawn tail's, latent)
  fu.crownTop = genClamp(fu.crownTop, 0, 1);
  fu.crownSide = genClamp(fu.crownSide, 0, 0.6);
  // The TAIL-END SECTION. These were in the spec from the start but had no
  // control, so every aeroplane got a 0.10 m half-width tailpost whatever its
  // size. A bigger section is also a deeper truss, which is a GEOMETRY change,
  // not a stiffness one — the beam constants are untouched here.
  fu.tailW = genClamp(fu.tailW, 0.06, 0.45);
  fu.tailBot = genClamp(fu.tailBot, 0, 0.80);
  fu.tailTop = genClamp(fu.tailTop, 0.10, 1.20);
  fu.cowlDeck = genFieldClamp('fuselage.cowlDeck', fu.cowlDeck);
  fu.windRun = genClamp(fu.windRun, 0.10, 0.60);
  S.cowl.fillet = genClamp(S.cowl.fillet, 0.02, 0.22);
  S.cowl.taper = genClamp(S.cowl.taper, 0.70, 1.0);
  // The cowl's own nose section. Generous, because a slim cowl on a fat engine
  // and a fat cowl on a slim one are both aeroplanes somebody builds — the
  // shakedown says which you have, it does not refuse to build it.
  S.cowl.halfW = genFieldClamp('cowl.halfW', S.cowl.halfW);
  S.cowl.top = genFieldClamp('cowl.top', S.cowl.top);
  S.cowl.bot = genFieldClamp('cowl.bot', S.cowl.bot);
  if (!GEN_INTAKES[S.cowl.intake]) S.cowl.intake = 'chin';
  // THE PROPELLER. Diameter is bounded by what a nose can carry rather than by
  // what flies: prop clearance is a GEN_RULES constraint and it will lengthen the
  // undercarriage to hold it, so a 4 m disc on a Cub is a legal, stilted mistake.
  S.prop.D = genFieldClamp('prop.D', S.prop.D);
  S.prop.blades = genClamp(Math.round(S.prop.blades) || 2, 2, 6);
  if (!GEN_PROP_MATS[S.prop.material]) S.prop.material = 'wood';
  // 'auto' is a legal pitch and is NOT a class: it means "choose one for me",
  // and buildGen does the choosing once the wing has been measured. See
  // genPropSynth / genPropAuto below.
  if (S.prop.pitch !== 'auto' && S.prop.pitch !== 'maker' && !GEN_PROP_PITCH[S.prop.pitch])
    S.prop.pitch = 'standard';
  // GOVERNED (the user, 21 Dec: "variable pitch under the propeller items"): a constant-speed propeller is the PROPELLER's
  // choice - true / false on the propeller row; ABSENT = what the engine says (its registry row's or its own `cs`), so every
  // saved card flies as it did. (Not `cs`: genPropGovern writes the governed numbers there)
  if (S.prop.governed !== true && S.prop.governed !== false) delete S.prop.governed;
  // the shape half — visual only, so the bounds are what reads as a propeller
  // rather than what flies
  S.prop.chord = genClamp(S.prop.chord == null ? 0.10 : S.prop.chord, 0.05, 0.20);
  S.prop.root  = genClamp(S.prop.root  == null ? 0.16 : S.prop.root,  0.08, 0.35);
  const sn = S.prop.spinner || (S.prop.spinner = {});
  if (!['ogive', 'cone', 'dome', 'none'].includes(sn.shape)) sn.shape = 'ogive';
  // len and dia are multiples of the spinner RADIUS and of the prop radius
  // respectively — again fractions, so a bigger propeller gets a bigger nose
  sn.len = genClamp(sn.len == null ? 2.2  : sn.len, 0.6,  4.0);
  sn.dia = genClamp(sn.dia == null ? 0.17 : sn.dia, 0.08, 0.32);
  // PROPELLER n (the user, 21 Dec): an engine's OWN propeller (the join's engines[k].prop - only what differs from the
  // aeroplane's: D, blades, material, pitch), bounded as the aeroplane's is. Absent on every entry that shares it
  for (const e of S.engines || []) if (e && e.prop) {
    const q = {};
    if (typeof e.prop === 'object') {
      if (+e.prop.D > 0) q.D = genFieldClamp('prop.D', +e.prop.D);
      if (e.prop.blades != null) q.blades = genClamp(Math.round(e.prop.blades) || 2, 2, 6);
      if (GEN_PROP_MATS[e.prop.material]) q.material = e.prop.material;
      if (e.prop.pitch === 'auto' || GEN_PROP_PITCH[e.prop.pitch]) q.pitch = e.prop.pitch;
      if (e.prop.governed === true || e.prop.governed === false) q.governed = e.prop.governed;
    }
    if (Object.keys(q).length) e.prop = q; else delete e.prop;
  }
  cb.noseGap = genClamp(cb.noseGap, 0.40, 1.10);
  S.gear.stiffness = genClamp(S.gear.stiffness == null ? 1 : S.gear.stiffness, 0.35, 3.0);
  S.gear.place.dx = genFieldClamp('gear.place.dx', S.gear.place.dx);
  S.gear.place.dtrack = genFieldClamp('gear.place.dtrack', S.gear.place.dtrack);
  S.tail.place.dx = genFieldClamp('tail.place.dx', S.tail.place.dx);
  // fields the generator normally derives, but which the editor now exposes.
  // Bounded so an override cannot go degenerate; still nullable, so leaving
  // them alone keeps the derivation.
  // G54.1: the measured boom profile — every row bounded, t strictly rising,
  // deck kept above floor; anything degenerate falls back to the shape family.
  if (Array.isArray(fu.profile)) {
    const P2 = [];
    let tPrev = -1;
    for (const r of fu.profile) {
      if (!r || !isFinite(r.t) || !isFinite(r.w) ||
          !isFinite(r.yb) || !isFinite(r.yt)) continue;
      const t = genClamp(r.t, 0, 1);
      if (t <= tPrev + 1e-6) continue;
      const yb = genClamp(r.yb, -0.40, 1.20);
      P2.push({ t, w: genClamp(r.w, 0.05, 0.90),
                yb, yt: genClamp(r.yt, yb + 0.06, 3.60) });   // (LIMITS-UP: the cabin's height bound; 1.60 cut the DC-3's 2.26)
      tPrev = t;
      if (P2.length >= 16) break;
    }
    fu.profile = P2.length >= 2 ? P2 : null;
  } else fu.profile = null;
  cb.halfW = genFieldClamp('cabin.halfW', cb.halfW, S);
  cb.h = genFieldClamp('cabin.h', cb.h, S);
  cb.len = genFieldClamp('cabin.len', cb.len, S);
  fu.tailArm = genFieldClamp('fuselage.tailArm', fu.tailArm, S);
  // the tail's flown envelope has ONE home (GEN_TAIL_ENVELOPE, above): the
  // join reads the same numbers to SAY when a drawn value is cut here
  // (through GEN_FIELDS, which resolveSpec's put() reads as well - B8)
  S.tail.hSpan = genFieldClamp('tail.hSpan', S.tail.hSpan, S);
  S.tail.hChord = genFieldClamp('tail.hChord', S.tail.hChord, S);
  S.tail.vHeight = genFieldClamp('tail.vHeight', S.tail.vHeight, S);
  S.tail.vChord = genFieldClamp('tail.vChord', S.tail.vChord, S);
  // B9: the AREAS - never clamped before, so a 0 or a negative reached the
  // lattice as a NaN chord (GEN_FIELDS 'tail.Sh' says why these bounds)
  S.tail.Sh = genFieldClamp('tail.Sh', S.tail.Sh, S);
  S.tail.Sv = genFieldClamp('tail.Sv', S.tail.Sv, S);
  S.tail.Svt = genFieldClamp('tail.Svt', S.tail.Svt, S);
  // the tail surfaces' STATIONS, measured by the join since G54.3 — bounded
  // like the other measured stations; nullable keeps the volume-coefficient
  // derivation for everything that does not measure them.
  S.tail.hX = genFieldClamp('tail.hX', S.tail.hX, S);
  S.tail.vX = genFieldClamp('tail.vX', S.tail.vX, S);
  // G3503 (DC3-BUILD): a big aeroplane's (genBig) track to 6 m and wheel to 0.65 m (the
  // DC-3's 5.64 m and 1.14 m tyres); its stations below to a 20 m tailwheel and 8 m mains
  // (DC3-EDITABLE: the ~40 m class's 8 m track on 1.8 m tyres, a tailwheel to 26 m)
  const bigG = genBig(S);
  S.gear.track = genClampN(S.gear.track, 0.90, bigG ? 8.00 : 3.50);
  S.gear.wheelR = genClamp(S.gear.wheelR, 0.10, bigG ? 0.90 : 0.40);
  // b11 (the user 26 Dec, the DC-3's tail wheel half in the ground, Screenshot 171829): A BIG AEROPLANE'S TAIL WHEEL
  // TO 0.45 m, as its mains above. The flat 0.25 m flew the user's DC-3 (s2R 0.385) and Twin Otter v2 (0.41) on a
  // smaller wheel than the one drawn, the drawn tyre 13.5 / 16 cm into the ground; a light aeroplane keeps 0.25 to the bit
  S.gear.twR = genClamp(S.gear.twR, 0.05, bigG ? 0.45 : 0.25);
  // Leg lengths: generous, because a stilt-legged bush aeroplane and a squatting
  // racer are both aeroplanes somebody builds. The floor is rule 5 (a leg this
  // short has no vertical stiffness whatever its k) and the shakedown says so.
  S.gear.legDrop = genFieldClamp('gear.legDrop', S.gear.legDrop, S);
  S.gear.twLeg = genClampN(S.gear.twLeg, 0.06, 1.40);
  // The THIRD WHEEL the join measures off the built cage (G51). They were
  // nullable expose-the-derivation fields with no bounds because nothing ever
  // wrote them; now that a measurement does, they get the same generous-but-
  // non-degenerate envelope as the leg lengths. twY is an axle height in the
  // lattice's own datum (the cabin keel line since G49); twX is a station,
  // NEGATIVE for a nose wheel ahead of the firewall.
  S.gear.twX = genClampN(S.gear.twX, -1.50, bigG ? 26.0 : 8.00);
  S.gear.twY = genClampN(S.gear.twY, -1.00, 1.50);
  // The RIDE HEIGHT, measured since G53. G51 blamed its collapse on soft long
  // levers and left it derived — WRONG twice over: the collapse was a rule-10
  // snap-through (the mains' anchors all lay in the belly plane; the axle
  // reflected through it at 0.28% strain), and it was the DERIVED depth that
  // had been hiding the mechanism. With the mains' snap-blocker in the frame,
  // a measured shallow stance stands. Prop clearance is no longer guaranteed
  // by derivation — the shakedown's propClear row posts what the built stance
  // actually leaves under the registry prop.
  S.gear.y = genFieldClamp('gear.y', S.gear.y);   // SPEC-FIXPOINT: the floor reaches the derivation's own (GEN_FIELDS)
  // The mains STATION, measured by the join since G52. Setting it bypasses
  // the CG/rake placement rule — deliberately: the wheels go where the built
  // aeroplane's wheels are, and the shakedown's noseOver row posts the
  // consequence. The height (gear.y) stays the prop-clearance rule's.
  // SPIT-FORE (the user, 1 Dec, the Spitfire: "When I move the wheels only ... the CG updates bizarrely ... jumping a
  // meter forward", "it tips over because the engine is so heavy"): THE MAINS' FLOOR WAS 0.50 m AHEAD OF THE FIREWALL.
  // The user's mains drawn 1.02 m ahead (the Merlin's CG at -0.71) flew at -0.50, 0.21 m BEHIND the CG - the nose-over
  // the plaque named, and no wheel row could move the flown wheels past it. The garage draws the physics' CG through the
  // wheels' calibration (the join: "off[0] = zFw - cg0[0]"), so every drawn wheel past the floor slid the drawn CG by its
  // own step: s1AxZ 0.43 alone moved the marker 0.43 m, the leg 0.43 more, about the "meter". Now the FIREWALL-REACH
  // (GEN_WING_ENVELOPE.xLE[0], 2.5 m ahead, the wing's own floor - the mains ride the wing): an axle ahead of every
  // frame hangs its forward leg on the nose engine's mount (61_gen_frame aheadOfAll), as it always could.
  S.gear.x = genClampN(S.gear.x, GEN_WING_ENVELOPE.xLE[0], bigG ? 8.00 : 3.00);
  // Camber, degrees, tops-outboard positive. Real aeroplanes run a few degrees
  // either way; the range is wide enough to be a look and not wide enough for
  // the wheel to lie on its side.
  S.gear.camber = genClamp(S.gear.camber || 0, -12, 20);
  return genAlias(S);
}

// Fill every null from the fields before it. `auto` records what was derived
// so the editor can mark a field "auto" and show the proposal it overrode.
// Order matters: this IS the design flow (cabin -> fuselage -> engine ->
// wing -> tail -> gear), each step reading only what precedes it.
//
// A FIXED POINT (SPEC-FIXPOINT G1550, the review's A2 / B8 / E1): the
// resolved spec, re-fed, resolves to itself - the reserve sheet, the CG
// corners and the editor's fuel slider all re-feed it (genSpecAtFuel). Three
// rules hold that: a derived value is cut to its envelope AS IT IS DERIVED
// (put() reads GEN_FIELDS - the next pass's clamp then has nothing to cut); an
// offset is CONSUMED ONCE (applied, zeroed, recorded in S._offsets - a second
// pass adds nothing); and nothing here writes a derived number into a field
// the derivation itself reads. GATE SPECFIX proves it on the validated builds.
function resolveSpec(spec) {
  const S = clampSpec(spec);
  const auto = {};
  const put = (o, k, v, path) => {
    if (o[k] === null || o[k] === undefined) { o[k] = genFieldClampAuto(path, v, S); auto[path] = true; }
  };
  // an offset consumed: zeroed on its section and on the flat alias, its value
  // recorded (summed, so a record survives the passes it was made in)
  const consume = (o, k, path, alias) => {
    const v = o[k] || 0;
    if (v) S._offsets[path] = (S._offsets[path] || 0) + v;
    o[k] = 0;
    if (alias) S.place[alias] = 0;
  };

  // 1. cabin — the payload box everything else is built around
  const seat = GEN_SEATING[S.seating];
  put(S.cab, 'halfW', seat.halfW, 'cab.halfW');
  put(S.cab, 'h', seat.h, 'cab.h');
  put(S.cab, 'len', seat.len, 'cab.len');
  // THE WINDOW'S AFT END, and why it is a fraction. `reach` is what the panel
  // drives; `x1` is the absolute station it resolves to, and it resolves HERE
  // because it needs the cabin length that was derived on the line above.
  //
  // An absolute station cannot survive a cabin-length change: stretch the cabin
  // and the window stays where it was while the cabin moves out from under it,
  // which is the failure the prototype harness hit and fixed. A fraction of the
  // cabin follows it by construction. The extra 0.5 m is the bay behind the
  // cabin, so reach = 1 runs the window to the end of it.
  //
  // Setting `x1` explicitly still wins — `put` only fills nulls — so a build
  // that wants the window pinned whatever the cabin does can still say so. The
  // aft-of-tailpost safety clamp stays in 63_gen_skin.js, where postX lives.
  put(S.cab.canopy, 'reach', (S.cab.len + 0.35) / (S.cab.len + 0.5),
      'cabin.canopy.reach');
  put(S.cab.canopy, 'x1', S.cab.noseGap + (S.cab.len + 0.5) * S.cab.canopy.reach,
      'cabin.canopy.x1');
  // no windscreen on a drone: the firewall top IS the cabin top, so the nose
  // runs straight into the body with no step to break
  put(S.fuse, 'cowlDeck', seat.deck, 'fuse.cowlDeck');
  // THE WINDSCREEN RAKE, as ONE number driving both things that must agree.
  // The fuselage owns its windscreen — the step up from the cowl deck over
  // `windRun` — and the canopy's front bow sits on that same step. Expressed as
  // two independent fields they drift, the shell stands off the body, and you
  // get the slab the transfer spec's crown-line note describes. So the angle is
  // the control and the run is derived from it: same rise, same angle, one
  // source. Left null, the angle is read back OUT of the fuselage's own run, so
  // an untouched build is bit-for-bit what it was.
  {
    const rise = Math.max(0.02, S.cab.h * (1 - S.fuse.cowlDeck));
    const cn = S.cab.canopy;
    if (cn.wsAngle == null) {
      const a = Math.atan2(rise, S.fuse.windRun) * 180 / Math.PI;
      put(cn, 'wsAngle', a, 'cabin.canopy.wsAngle');
      // the envelope cut the derived angle (SPEC-FIXPOINT): the angle is now
      // the control, so the run follows it - as the next pass would make it
      if (cn.wsAngle !== a) S.fuse.windRun = rise / Math.tan(cn.wsAngle * Math.PI / 180);
    } else
      S.fuse.windRun = rise / Math.tan(cn.wsAngle * Math.PI / 180);
  }
  // THE CAPACITY IS WHAT WAS DRAWN (G180): the join writes `cabin.seats` off
  // the crew layer's own chairs — a row as wide as the cockpit's per section —
  // and the seating table's count is the fallback for a fiche and every save
  // from before the field. A drone has none either way.
  S.seats = (S.cab.seats != null && seat.crew > 0) ? Math.max(1, S.cab.seats) : seat.crew;
  // A DRONE HAS NO CREW (2026-09-05). G180's clamp read `never fewer than one
  // pilot` and put a pilot in a drone: `seats` is 0 there, and the seating
  // table's crew 0 is the rule — GATE GEN's drone case asserts it. Every
  // crewed seating keeps the G180 floor of one.
  S.crew = S.seats > 0 ? genClamp(S.pilots | 0, 1, S.seats) : 0;
  // WHO ELSE IS ABOARD. `pilots` has always been LOADING rather than capacity
  // (its own comment in GEN_DEFAULT says so); `pax` is the same idea for the
  // seats the flight crew are not in, so the two together are the occupants
  // and `seats` stays the capacity. Clamped to what is left, so a spec cannot
  // load five people into four seats — and 0 by default, which is why no
  // existing aeroplane's mass moves.
  S.pax = genClamp(S.cab.pax | 0, 0, Math.max(0, S.seats - S.crew));
  S.occupants = S.crew + S.pax;
  // ...AND WHICH SEATS (G180). `cabin.occupied` names the filled chairs one by
  // one; the pilot's is always filled (crew is never 0), the list is cut or
  // padded to the capacity, and the loading numbers are READ OFF IT so the
  // plaque, the price and the frame cannot disagree about who is aboard.
  // Null keeps the old rule — the first `occupants` seats in seat order.
  S.occupied = null;
  if (Array.isArray(S.cab.occupied) && S.seats > 0) {
    const occ = [];
    for (let i = 0; i < S.seats; i++) occ.push(i === 0 ? 1 : (S.cab.occupied[i] ? 1 : 0));
    S.occupied = occ;
    S.occupants = occ.reduce((a, b) => a + b, 0);
    S.crew = genClamp(S.pilots | 0, 1, S.occupants);
    S.pax = S.occupants - S.crew;
  }

  // 2. wing longitudinal placement — the front spar lands on the cabin-front
  //    frame, which is what puts a high-wing carry-through over the cabin
  const w = S.wing, pl = S.place;
  put(w, 'xLE', S.cab.noseGap - GEN_RULES.sparFront * w.chord, 'wing.xLE');
  // the nudge lands BEFORE the tail arm is worked out, so pulling the wing back
  // takes the empennage with it and the aeroplane stays a coherent shape. Move
  // the tail relative to that with place.tailDx.
  w.xLE += pl.wingDx;
  consume(w.place, 'dx', 'wings.0.place.dx', 'wingDx');   // SPEC-FIXPOINT (A2)
  // THE WING FOLLOWS THE ENGINE (2026-09-04, the mounts). The station above
  // sizes the wing to the CABIN, which is where every nose-engined aeroplane
  // balances; an engine moved to the aft bulkhead (a pusher) or over the wing
  // drags the CG aft by its own lever and, measured, took the default build's
  // static margin from +0.19 to -0.11 — a hard landing in GATE GEN. So a
  // DERIVED station moves aft by that lever, estimated off the registry's
  // masses (engine × its shift over the material's reference mass, the extra
  // engine of a pair counted): a pusher's wing sits ~0.45 m further back, an
  // over-the-wing engine's ~0.3. A MEASURED station (the join's, off a drawn
  // wing) is the builder's and does not move — the plaque tells the margin.
  // G2790: A LAYOUT'S ENGINES, the same estimate per entry. Entry 0 off the
  // nose has MOVED from the nose (the lever from engX0, as above); every
  // further engine is ADDED to an aeroplane that balanced on its wing, so its
  // lever is from the wing's own quarter chord — a Skymaster's pusher pulls
  // the wing aft by its arm behind it, a Trimotor's nacelles (ahead of the
  // quarter chord) bring it forward a little. The single mounts and the
  // classic pair keep the branch below, byte for byte.
  const LAYW = genEngLayoutOf(S.engines);
  if (auto['wing.xLE'] && LAYW) {
    const PP0 = POWERPLANTS[S.engine] || POWERPLANTS.a65_sensenich74;
    const e0 = S.engines[0];
    const mE = (e0.custom && e0.custom.mass) || PP0.engine.mass;
    const engX0 = -(0.18 + 0.32 * genEngPropD0(S, e0, PP0) / 2);
    const xAC = w.xLE + 0.25 * w.chord;
    const xOf = e => e.x != null ? e.x
      : e.mount === 'pusher' ? S.cab.noseGap + S.cab.len + S.fuse.cargoLen + 0.30
      : e.mount === 'wing' ? w.xLE + 0.05 : engX0;
    let mom = 0;
    S.engines.forEach((e, i) => {
      if (i === 0) { if (e.mount !== 'nose') mom += mE * (xOf(e) - engX0); }
      else mom += mE * (xOf(e) - xAC);
    });
    const mRef = ((GEN_MATERIALS[S.material] || {}).refMass || 390) + (S.engines.length - 1) * mE;
    w.xLE += mom / mRef;
  } else if (auto['wing.xLE'] && S.engines[0].mount && S.engines[0].mount !== 'nose') {
    const e = S.engines[0], m = e.mount;
    const PP0 = POWERPLANTS[S.engine] || POWERPLANTS.a65_sensenich74;
    const mE = (e.custom && e.custom.mass) || PP0.engine.mass;
    const engX0 = -(0.18 + 0.32 * genEngPropD0(S, e, PP0) / 2);
    const xE = e.x != null ? e.x
             : m === 'pusher' ? S.cab.noseGap + S.cab.len + S.fuse.cargoLen + 0.30
             : m === 'wingTop' ? w.xLE + 0.30 * w.chord : w.xLE + 0.05;
    const n = m === 'wing' ? 2 : 1;
    const mRef = ((GEN_MATERIALS[S.material] || {}).refMass || 390) + (n - 1) * mE;
    w.xLE += n * mE * (xE - engX0) / mRef;
  }
  // the nudge and the engine's lever can carry the station past its
  // envelope: cut here, where it is made, not by the next pass (B8)
  w.xLE = genFieldClamp('wings[].xLE', w.xLE, S);
  // G185: THE PLANFORM OF ONE PLANE. The block below is the old one verbatim
  // as a function of the plane, so a biplane's second plane gets the same
  // law, MAC, aerodynamic centre, tip bow and reference area as the first.
  // Returns the plane's own geometry record; S.geom composes the planes.
  const resolvePlane = (w, k) => {
  // G185: the SECOND plane's station is the first's plus its stagger (an
  // explicit xLE wins, like every nullable), then its own nudge
  if (k > 0) {
    put(w, 'xLE', S.wings[0].xLE + (w.stagger || 0), 'wing.xLE' + k);
    w.xLE = genFieldClamp('wings[].xLE', w.xLE + ((w.place && w.place.dx) || 0), S);
    if (w.place) consume(w.place, 'dx', 'wings.' + k + '.place.dx');   // SPEC-FIXPOINT (A2)
  }
  // an uncranked wing's outer dihedral IS its dihedral, so the field can be
  // left alone and the aeroplane stays a single straight panel
  put(w, 'dihedralOut', w.crankAt > 0 ? Math.min(20, w.dihedral + 11) : w.dihedral,
      'wing.dihedralOut' + (k ? k : ''));
  const semi = 0.5 * w.span;
  // G315: the centre section's own width when set (G274's centreW — the
  // frame's root pair stands there), else the cabin's; and what its
  // construction leaves of its skin (a half cut 62 %, removed none) comes
  // off the area — the strips and the cover already read it (G274), the
  // plaque's S, AR and the tail volumes did not
  const zR0 = w.centreW > 0 ? 0.5 * w.centreW : S.cab.halfW;
  const ctrK = typeof genCentreSkin === 'function' ? genCentreSkin(w.centre) : 1;
  // G140: the one planform law — legacy fields reproduce the pre-G140
  // expressions verbatim inside it, stations make it piecewise.
  const LAW = genPlanLaw(w, zR0, semi);
  let cBar, yMac, xAC, ellA = 0;
  if (LAW.ell) {
    // THE ELLIPTIC WING, integrated: no trapezoid composes a curve. Area, MAC
    // (2/S int c^2), and the quarter chord of the DRAWN sections (their own
    // leading edge, LAW.leAt) weighted by area; the sweep reported is the
    // quarter-chord line's - an ellipse's leading edge turns to 90 deg at the
    // tip and says nothing there.
    const n = 240, dz = (semi - zR0) / n;
    let A = 0, cS = 0, xS = 0, swS = 0;
    for (let i = 0; i < n; i++) {
      const z = zR0 + (i + 0.5) * dz, c = LAW.cAt(z);
      const q = z2 => LAW.leAt(z2) + 0.25 * LAW.cAt(z2);
      A += c * dz; cS += c * c * dz; xS += c * dz * (w.xLE + q(z));
      swS += c * dz * Math.abs(Math.atan2(q(z + 0.5 * dz) - q(z - 0.5 * dz), dz)) * 180 / Math.PI;
    }
    cBar = cS / Math.max(1e-9, A);
    xAC = xS / Math.max(1e-9, A);
    yMac = null;
    w.sweepEff = swS / Math.max(1e-9, A);
    ellA = A;
  } else if (!LAW.explicit) {
    // LEGACY (sweep/taper only): the pre-G140 lines, byte for byte. The
    // aerodynamic centre sits at the quarter chord OF THE MAC, and sweep
    // carries that aft with the spanwise station the MAC lives at:
    //   yMac = (b/6) (1 + 2 lambda) / (1 + lambda)
    // Everything downstream reads xAC — the tail arm above all.
    cBar = w.chord * (2 / 3) * (1 + w.taper + w.taper * w.taper) / (1 + w.taper);
    yMac = (w.span / 6) * (1 + 2 * w.taper) / (1 + w.taper);
    xAC = w.xLE + 0.25 * w.chord + yMac * Math.tan(w.sweep * Math.PI / 180);
    w.sweepEff = w.sweep;
  } else {
    // EXPLICIT stations: per-panel trapezoid composition — each panel its
    // own area, MAC, MAC station and LE sweep; the wing's numbers are the
    // area-weighted sums. Two honesty notes against the legacy line above:
    // the quarter chord is of each panel's MAC (not the root chord), and
    // the offset walk is measured from zR0 where the walk actually starts
    // (the legacy formula walked yMac from the centreline — it over-walked
    // by tan(sweep)*zR0, which is why a MIGRATED swept save's xAC may sit
    // a couple of centimetres forward of its frozen v5 number).
    const zsP = LAW.zC > 0 ? [zR0, LAW.zC, semi] : [zR0, semi];
    let A = 0, cS = 0, xS = 0, swS = 0;
    for (let i = 0; i + 1 < zsP.length; i++) {
      const z0 = zsP[i], z1 = zsP[i + 1], b = z1 - z0;
      const cA = LAW.cAt(z0), cB = LAW.cAt(z1);
      const Si = 0.5 * (cA + cB) * b;
      const lam = cB / Math.max(1e-6, cA);
      const mac = cA * (2 / 3) * (1 + lam + lam * lam) / (1 + lam);
      const yM = z0 + (b / 3) * (1 + 2 * lam) / (1 + lam);
      const xACi = w.xLE + LAW.xoff(yM) + 0.25 * mac;
      const swp = Math.atan2(LAW.xoff(z1) - LAW.xoff(z0), b) * 180 / Math.PI;
      A += Si; cS += Si * mac; xS += Si * xACi; swS += Si * Math.abs(swp);
    }
    cBar = cS / Math.max(1e-9, A);
    xAC = xS / Math.max(1e-9, A);
    yMac = null;                       // no single station carries the MAC now
    w.sweepEff = swS / Math.max(1e-9, A);   // area-weighted |LE sweep|, deg
  }
  // TIP BOW. The radius is a fraction of the chord AT the joint, and the joint
  // is a radius inboard of the tip — implicit, so settle it by iteration (it
  // converges in two on any sane taper). LAW.cAt IS the old `lin` when the
  // stations are null, so the legacy bow is unchanged to the bit.
  // (an elliptic planform closes on its own curve: no bow)
  const bowF = LAW.ell ? 0 : genTipOf(w).bow || 0;            // (HULL-B26: the tip's own length when it has one)
  let Rb = bowF * LAW.cAt(semi);
  for (let i = 0; i < 3; i++) Rb = bowF * LAW.cAt(Math.max(zR0, semi - Rb));
  Rb = Math.max(0, Math.min(Rb, 0.45 * (semi - zR0)));
  w.tipR = Rb;
  w.tipZ = semi - Rb;
  w.tipC = Rb > 1e-6 ? LAW.cAt(w.tipZ) : 0;
  // THE REFERENCE AREA IS THE SHAPE THAT WAS BUILT. This used to be the area of
  // a trapezoid tapering from the CENTRELINE — but the wing does not taper from
  // there. `linC` (61_gen_frame.js) runs the root chord out to zR0 and only
  // tapers outboard of it, because the centre section spans the cabin, so the
  // real planform is a rectangle plus two trapezoids and the old sum under-read
  // it by zR0 * chord * (1 - taper): nothing at taper 1, 0.24 m2 on a 11.6 m2
  // wing at the taper clamp.
  //
  // Two things went wrong with that, and the second is the worse one. The panel
  // reported `Sw` and `loading` off the STRIPS (64_gen_build.js) while `Vs` came
  // from here, so the sheet disagreed with itself about the same wing. And AR
  // below feeds genOswald, the 3D lift-curve slope, ClMax and the tail volume
  // coefficients — so every one of those inherited the error.
  //
  // The bow still comes off: it removes a quarter of the rectangle it replaces
  // on each tip (half-ellipse of span Rb and chord tipC).
  const Sw = LAW.ell
    // the elliptic wing: the centre's rectangle at its own chord, and the integral
    ? 2 * zR0 * LAW.cAt(zR0) * ctrK + 2 * ellA
    : !LAW.explicit
    ? 2 * zR0 * w.chord * ctrK
      + (semi - zR0) * w.chord * (1 + w.taper)
      - 2 * w.tipC * Rb * (1 - Math.PI / 4)
    // explicit stations: the same rectangle + trapezoids + bow, panel by
    // panel — reduces to the line above when the crank chord is unset
    : 2 * zR0 * w.chord * ctrK
      + (LAW.zC > 0
          ? (LAW.zC - zR0) * (LAW.cAt(zR0) + LAW.cAt(LAW.zC))
            + (semi - LAW.zC) * (LAW.cAt(LAW.zC) + LAW.cAt(semi))
          : (semi - zR0) * (LAW.cAt(zR0) + LAW.cAt(semi)))
      - 2 * w.tipC * Rb * (1 - Math.PI / 4);
  return { xAC, cBar, semi, Sw, AR: w.span * w.span / Sw, span: w.span,
           yMac, sweepEff: w.sweepEff };
  };
  const planes = S.wings.map(resolvePlane);
  // THE COMBINED REFERENCE (G185.4). One plane: exactly its own record, to
  // the bit (the single-plane branch is the record itself, not a sum of one
  // term — a*b/a is not b in floating point). Two planes: the reference
  // area is the sum; the mean chord is area-weighted; the aerodynamic
  // centre is weighted by area AND lift slope (a cheap 2π/(1+2/AR) here —
  // genPolar is not available at this level, and the neutral point that
  // matters is MEASURED by the shakedown anyway); the aspect ratio is the
  // system's, span²/Sw, the number a biplane's efficiency is judged by;
  // semi stays plane 0's for the readers that only ever had one.
  let geom;
  if (planes.length === 1) {
    const p0 = planes[0];
    geom = { xAC: p0.xAC, cBar: p0.cBar, semi: p0.semi, Sw: p0.Sw, AR: p0.AR,
             span: p0.span };
  } else {
    let Sw = 0, cS = 0, xS = 0, aS = 0, span = 0;
    for (const p of planes) {
      const a = 2 * Math.PI / (1 + 2 / Math.max(1e-6, p.AR));
      Sw += p.Sw; cS += p.Sw * p.cBar; xS += p.Sw * a * p.xAC; aS += p.Sw * a;
      span = Math.max(span, p.span);
    }
    geom = { xAC: xS / aS, cBar: cS / Sw, semi: planes[0].semi, Sw, AR: span * span / Sw, span,
             stagger: S.wings[1].stagger || 0,
             decalage: (S.wings[0].incidence || 0) - (S.wings[1].incidence || 0) };
  }
  geom.planes = planes;
  S.geom = geom;
  const { xAC, cBar, semi } = geom;

  // 3. fuselage length from the tail arm rule. The cargo bay is full-section
  //    fuselage aft of the cabin, so the tail has to start behind it.
  S.fuse.boxRear = S.cab.noseGap + S.cab.len + S.fuse.cargoLen;
  put(S.fuse, 'tailArm', xAC + GEN_RULES.tailArmC * w.chord, 'fuse.tailArm');
  S.fuse.tailArm = Math.max(S.fuse.tailArm, S.fuse.boxRear + 0.9 * w.chord);
  const post = S.fuse.tailArm + S.fuse.postGap;
  S.fuse.postX = post;

  // 4. empennage from tail volume coefficients against the wing just sized
  const t = S.tail;
  put(t, 'hX', S.fuse.tailArm + 0.70 * S.fuse.postGap, 'tail.hX');
  put(t, 'vX', S.fuse.tailArm + 0.90 * S.fuse.postGap, 'tail.vX');
  t.hX = genFieldClamp('tail.hX', t.hX + pl.tailDx, S);
  t.vX = genFieldClamp('tail.vX', t.vX + pl.tailDx, S);
  consume(t.place, 'dx', 'tail.place.dx', 'tailDx');      // SPEC-FIXPOINT (A2)
  const lh = Math.max(1.0, t.hX - xAC), lv = Math.max(1.0, t.vX - xAC);
  // G115: the tail AREAS are derivable, not imposed — `put`, not assignment.
  // The volume rule fills them when the builder says nothing (identical to
  // the old unconditional write for every existing build), but a set Sh or
  // Sv now STICKS: the auto-tail was silently rescuing every design from the
  // classic mistake, and a fin you cannot shrink is a fin you cannot learn
  // from. Areas resolve FIRST so the spans and chords below derive from the
  // EFFECTIVE area, whichever of the rule or the builder supplied it. The
  // arms stay computed — they are geometry readouts, not choices.
  // twin booms: a MEASURED fin is one of two, so the vertical area is twice it
  if (t.type === 'twinBoom' && t.Sv == null && t.vHeight != null && t.vChord != null)
    t.Sv = genFieldClamp('tail.Sv', 2 * t.vHeight * t.vChord, S);
  put(t, 'Sh', GEN_RULES.Vh * S.geom.Sw * cBar / lh, 'tail.Sh');
  // G185: the vertical volume divides by the aeroplane's span (a biplane's
  // longer plane; a monoplane's own, exactly)
  put(t, 'Sv', GEN_RULES.Vv * S.geom.Sw * (S.geom.span || w.span) / lv, 'tail.Sv');
  const Sh = t.Sh, Sv = t.Sv;
  put(t, 'hSpan', Math.sqrt(Sh * GEN_RULES.hAR), 'tail.hSpan');
  put(t, 'hChord', Sh / t.hSpan, 'tail.hChord');
  put(t, 'vHeight', Math.sqrt(Sv * GEN_RULES.vAR), 'tail.vHeight');
  put(t, 'vChord', Sv / t.vHeight, 'tail.vChord');
  S.tail.lh = lh; S.tail.lv = lv;
  // THE FIN'S RAKE, derived from what it already was. The skin swept the fin's
  // leading edge by a hardcoded 0.30 of the chord over the fin's height; left
  // null that is exactly what comes back, so making it a control moves no
  // existing aeroplane. It is an ANGLE and not a chord fraction because that is
  // what a builder reads off a drawing and what stays meaningful when the fin's
  // height and chord both change.
  put(t, 'vSweep', Math.atan2(0.30 * t.vChord, t.vHeight) * 180 / Math.PI,
      'tail.vSweep');
  // the dorsal's over-determined corner: an angle SET drives the length, an
  // angle left null is read back out of it
  {
    const d = t.dorsal;
    if (d.angle != null && d.height > 0)
      d.len = Math.max(0, d.height / Math.tan(d.angle * Math.PI / 180));
    else {
      const a = Math.atan2(d.height, Math.max(1e-6, d.len)) * 180 / Math.PI;
      put(d, 'angle', a, 'tail.dorsal.angle');
      // cut by its envelope, the angle drives the length (the next pass would)
      if (d.angle !== a && d.height > 0)
        d.len = Math.max(0, d.height / Math.tan(d.angle * Math.PI / 180));
    }
  }
  // ---- V-TAIL: one pair of panels doing both jobs ----
  // A panel canted at G contributes cos^2 G of its area to pitch and sin^2 G to
  // yaw (one cosine because a pitch rate only reaches the panel through its
  // tilted normal, a second because only the vertical part of the resulting
  // force makes a pitching moment). So the area that satisfies BOTH volume
  // coefficients is whichever requirement binds — and on a shallow V it is
  // always pitch, which is why real V-tails are big.
  if (S.tail.type === 'v') {
    const G = S.tail.vAngle * Math.PI / 180;
    const cG = CORE_MATH.cos(G), sG = CORE_MATH.sin(G);
    // A BUILT V-TAIL IS THE TAIL (2026-09-04, the G54.3 rule): when the join
    // measured the panels (hSpan = their horizontal projection, hChord their
    // chord), the panel span is that projection un-canted and the area is
    // what those panels have — the shakedown posts the stability that
    // results. Left null, the volume-coefficient sizing below stands.
    const built = t.hSpan != null && !auto['tail.hSpan']
               && t.hChord != null && !auto['tail.hChord'];
    let bVt = built ? t.hSpan / cG
              : Math.sqrt(Math.max(Sh / (cG * cG), Sv / (sG * sG)) * GEN_RULES.hAR);
    // B8 / SPEC-FIXPOINT: a RULED span is cut to the tailplane envelope here
    // (its projection is what lands in hSpan, which the next pass reads as
    // built); the area stays the rule's, so the chord takes up the cut
    if (!built) bVt = genFieldClamp('tail.hSpan', bVt * cG, S) / cG;
    // P1: a MEASURED panel area (the join's Svt, off the drawn sheets) is
    // the area; its mean chord is that over the uncanted span. Left null,
    // the chord is the measured (or ruled) one and the area their product.
    let cVt = (built && t.Svt > 0) ? t.Svt / bVt
              : built ? t.hChord
              : Math.max(Sh / (cG * cG), Sv / (sG * sG)) / bVt;
    let Svt = (built && t.Svt > 0) ? t.Svt : bVt * cVt;
    if (!(built && t.Svt > 0)) {
      auto['tail.Svt'] = true;
      const SvtC = genFieldClamp('tail.Svt', Svt, S);
      if (SvtC !== Svt) { Svt = SvtC; cVt = Svt / bVt; }
    }
    S.tail.Svt = Svt; S.tail.vG = G;
    S.tail.hSpan = bVt * cG;                          // horizontal projection
    S.tail.hChord = cVt;
    // (LAZAIR: a height - the downward V's is its depth under the tail, the frame lays it by vAngle's sign)
    S.tail.vHeight = 0.5 * bVt * Math.abs(sG);
    S.tail.vChord = cVt;
    S.tail.Sh = Svt * cG * cG;                        // effective, for reporting
    S.tail.Sv = Svt * sG * sG;
    // a built V keeps its measured span and chord as the builder's own
    if (!built) auto['tail.hSpan'] = auto['tail.hChord'] = true;
    auto['tail.vHeight'] = auto['tail.vChord'] = true;
  }

  // G3800 (TAILWHEELS): ---- THE INVERTED V ON TWIN BOOMS: the V's own sizing (the area that meets BOTH volumes: Sh /
  // cos^2 G or Sv / sin^2 G, whichever binds - the same projections), on the span the booms give it: each panel runs
  // from its boom to ivGap / 2 off the centreline, (boomX - ivGap / 2) / cos G long. A measured area (the join's ivS)
  // is the area. The effective Sh and Sv (reported, and what the design check's volumes read) are its projections
  if (S.tail.type === 'twinBoom' && S.tail.ivAngle != null) {
    const G = S.tail.ivAngle * Math.PI / 180, cG = CORE_MATH.cos(G), sG = CORE_MATH.sin(G);
    const b1 = Math.max(0.25, genIvReach(S.tail) / cG);     // G3801: the four ways' own span
    let ivS = S.tail.ivS > 0 ? S.tail.ivS : Math.max(Sh / (cG * cG), Sv / (sG * sG));
    if (!(S.tail.ivS > 0)) { auto['tail.ivS'] = true; ivS = genClamp(ivS, 0.20, 14.0); }
    S.tail.ivS = ivS; S.tail.ivG = G;
    S.tail.hChord = ivS / (2 * b1);
    S.tail.Sh = ivS * cG * cG;
    S.tail.Sv = ivS * sG * sG;
    // G3801 (found checking the pusher with the A): THE V's FIN IS ITS PANELS - the vertical arm is theirs, the
    // horizontal one's. The join's vX is a fin's (none here: it read 1.5-2.1 m against the panels' 4.05 on the chooser's
    // twin-boom pusher), and the design check's Vv divided by it - every way's Vv read 2-2.7 x short (the A's 0.018 is
    // 0.049). The frame builds the panels where they are drawn; this is the readout, and resolve's own sizing above
    S.tail.vX = S.tail.hX; S.tail.lv = S.tail.lh;
  }

  // 5. gear — the two hard geometric constraints of a taildragger.
  //    y: the prop must clear the ground in the LEVEL attitude (this is the
  //    binding case; three-point has the nose up and is generous).
  //    twY: falls out of the third leg's length (both gear types since G4.6).
  //    x and track need the CG, so genFrame() places them on a second pass.
  //
  //    CAMBER first, because the contact radius it produces is what every
  //    clearance below is measured from. A wheel leaning by gamma touches
  //    R*cos(gamma) under its axle, so a cambered aeroplane sits LOWER on the
  //    same legs. `contactR` is published on the spec because five places need
  //    to agree about it — the node radius the solver contacts on, the prop
  //    clearance rule, the frame's track derivation, the shakedown's ground
  //    line, and the wheel mesh.
  //    NOT modelled: the contact patch also moves inboard by R*sin(gamma). The
  //    solver contacts directly under the node, so the effective track is the
  //    axle track. At the clamp (20 deg, 0.40 m wheels) that is 14 cm on a
  //    track of about 1.5 m — an honest cut, and the only one camber makes.
  S.gear.camberRad = S.gear.camber * Math.PI / 180;
  S.gear.contactR = S.gear.wheelR * CORE_MATH.cos(S.gear.camberRad);
  // SKIS: a PLAIN ski's pedestal is the mains' contact (the wheel is off; `ped` the axle over the ski's bottom)
  if (S.gear.ski && S.gear.ski.kind === 'plain' && S.gear.ski.ped > 0) S.gear.contactR = S.gear.ski.ped;
  const REG = (typeof POWERPLANTS !== 'undefined' && POWERPLANTS[S.engine]) || null;
  // G134: a CUSTOM row (the editor's dials, resolved + clamped) outranks the
  // registry row it started from. Shape-compatible with a registry entry so
  // every PP reader below — and 61/62 through S.pplant — is one code path;
  // the preset survives as the prop-diameter default and the legacy lookup
  // key (params.powerplant), so nothing built before this line moves.
  const CU = S.engines[0] && S.engines[0].custom;
  // (ENGINE-DIALS: a custom row's default propeller is the generic 1.80 m, never the registry row's it fell back to -
  // the A-65's 1.88 for every custom engine; a drawn build always states its own D, so only a bare spec reads it)
  const PP = genUnpowered(S) ? GEN_NO_POWERPLANT
    : CU ? { price: CU.price, engine: CU, prop: { D: 1.80 } }
    : REG;
  S.pplant = PP;
  // WHERE THE ENGINE'S MASS SITS (2026-09-05, the cgFwd half-session): the CG
  // aft of the prop flange, the custom row's own number or the registry's
  // measured table (GEN_ENG_CG); null = no entry = the frame hangs the lump
  // on the mount nodes as it always did. A READING on the spec, never
  // written into the registry row (a registry dict is shared by every build).
  S.engCgAft = genUnpowered(S) ? null : (typeof genEngineCgAft === 'function' && PP)   // (ENGINELESS: no engine's CG - the frame's old rig, no CG node of nothing)
    ? genEngineCgAft(S.engine, PP.engine) : null;
  // G445.8 (the MASS chantier, the forward item): THE INSTALLATION. A
  // registry row's `mass` is the DRY engine — the number a Lycoming sheet
  // prints. The outfit row bills the cowl and the exhaust (61_gen_frame
  // cowlM, exhM); nothing billed the mount, the baffles, the oil (8 qt on
  // an IO-360), the hoses and the controls that hang on it: ~18 kg on a
  // 172R's IO-360, ~10 on a Cub's A-65. Measured: the 172 read 630 kg empty
  // against 736 and its empty CG 43 % of chord against 24 — the missing
  // mass is forward. A fraction of the dry mass by family
  // (GEN_RULES.engInstallK), billed where the engine is (61_gen_frame,
  // every mount).
  {
    const K = (typeof GEN_RULES !== 'undefined' && GEN_RULES.engInstallK) || {};
    const en = PP && PP.engine;
    const fam = !en ? 'four' : en.aspiration === 'electric' ? 'electric'
              : en.family === 'turbine' ? 'turbine' : en.family === 'two' ? 'two' : 'four';
    S.engInstallM = en ? (K[fam] == null ? 0 : K[fam]) * (en.mass || 0) : 0;
  }
  // 4a. THE PROPELLER, synthesised from the disc it actually is. The registry's
  // prop is the DEFAULT diameter and nothing more; every number below is derived,
  // so a bigger disc really does pull harder and blow harder over the tail.
  {
    const pr = S.prop;
    put(pr, 'D', PP ? PP.prop.D : 1.80, 'prop.D');
    // (PRICE-CAL step 2: a used aeroplane's tired engine - GEN_AGING - makes less thrust; the powerplant row, its mass,
    // its exhaust and its price are the engine's as rated. Absent spec.aging: x1, as before)
    const P = (PP ? PP.engine.powerW : 48500) * genAgingOf(S).powerK;
    // AUTO (G159, the user: "I would like some automatic control... could the
    // setup of the prop be assisted?"). The pitch class is the one dial on the
    // propeller with a right answer that a builder cannot read off a slider,
    // and getting it wrong is expensive — a coarse prop on a Cub costs 100 fpm
    // and 30 m of runway. So 'auto' is a legal value and buildGen picks the
    // class once the wing has been measured (genPropAuto). Everything here is
    // synthesised at STANDARD in the meantime, because the choice needs a stall
    // speed and the stall speed needs a built aeroplane; the resolved spec
    // records which class was actually chosen, and the SAVED spec keeps saying
    // 'auto' so the answer follows the aeroplane when it changes.
    pr.autoPitch = (pr.pitch === 'auto');
    pr.powerW = P;
    genPropSynth(pr, pr.autoPitch ? 'standard' : pr.pitch);
    // (ENGINELESS: a propeller of nothing - no blades, no thrust, no price; the disc's D stays the clamp's least, unread)
    if (genUnpowered(S)) { pr.powerW = 0; pr.Tstatic = 0; pr.kV2 = 0; pr.V0 = 0; pr.VPeak = 0; pr.mass = 0; pr.price = 0; pr.none = true; pr.name = 'none'; }
  }
  // PROPELLER n: each engine with its own propeller gets ITS synthesis - the aeroplane's propeller with that engine's
  // disc, blades and material laid over, on the same engine and pitch (S.engProps[k]; null where it shares). No engine
  // with its own: S.engProps is absent and nothing below reads it
  delete S.engProps;
  if (!genUnpowered(S) && (S.engines || []).some(e => e && e.prop)) {
    S.engProps = S.engines.map(e => {
      if (!e || !e.prop) return null;
      const pr = Object.assign(genClone({ D: S.prop.D, blades: S.prop.blades, material: S.prop.material, pitch: S.prop.pitch,
                                          governed: S.prop.governed,
                                          chord: S.prop.chord, root: S.prop.root, spinner: S.prop.spinner }), e.prop);
      pr.autoPitch = (pr.pitch === 'auto'); pr.powerW = S.prop.powerW;
      genPropSynth(pr, pr.autoPitch ? 'standard' : pr.pitch);
      return pr;
    });
  }
  const propR = S.prop.D / 2;
  S.propR = propR;
  S.engY = 0.36 * S.cab.h + pl.engineDy;        // thrustline, above the lower longeron
  // firewall forward: cowl + prop — OR the engine's own declared length plus
  // a stand-off, when the row says how long it is (2026-09-05, the cgFwd
  // half-session: a derived PT6 stood 0.61 m ahead of the firewall on the
  // prop rule where its flange is 1.6 m out; the join measures a drawn one,
  // a bake has only the row)
  S.engX = -Math.max(0.18 + 0.32 * propR,
                     (PP && PP.engine.length > 0 ? PP.engine.length + 0.10 : 0))
           + pl.engineDx;
  // G445.1 (the C172 study): A MEASURED NOSE FLANGE OUTRANKS THE RULE. The
  // join writes `engines[0].x` for a nose mount now (the station the engine
  // layer drew, metres aft of the datum ring, negative ahead of it), as it
  // always did for the other mounts; the rule stays for a bake with no
  // drawn engine. Measured on the user's 172: the rule put the flange at
  // -0.49 m, the drawn one is at -1.16, and the 144 kg that hang on it moved
  // the CG 7 % MAC aft of the aeroplane on the screen.
  {
    const e0 = S.engines[0];
    if (e0 && (e0.mount || 'nose') === 'nose' && typeof e0.x === 'number' && isFinite(e0.x) && e0.x < 0)
      S.engX = e0.x + pl.engineDx;
    // G2365 (DMG-BUNDLE-GREEN): ...AND A MEASURED THRUSTLINE OUTRANKS ITS
    // RULE. The join writes the drawn flange's height too (metres over the
    // cabin keel). Measured: the rule hung the user's metal Cessna's hub
    // 0.28 m under the drawn one and its 2.06 m disc 2.4 cm into the ground
    // at rest (the drawing clears it by 0.26 m); the Cub's 0.13 m low, the
    // Jodel's 0.05 m high. A bake with no drawn engine keeps the rule.
    if (e0 && (e0.mount || 'nose') === 'nose' && typeof e0.x === 'number' && isFinite(e0.x) && e0.x < 0
        && typeof e0.y === 'number' && isFinite(e0.y))
      S.engY = e0.y + pl.engineDy;
  }

  // WHERE EACH ENGINE ACTUALLY SITS (2026-09-04): engX/engY stay the NOSE
  // station (the cowl loft, the nose gear and the fleet read them); engAt is
  // the mount the frame builds and the wash blows from. A nose mount IS
  // engX/engY. The others derive from the aeroplane's own anatomy unless the
  // join measured the drawn engine: a pusher 0.30 m behind the aft bulkhead
  // at 0.45 of the cabin height; the over-the-wing engine 30 % of the chord
  // behind the leading edge, a pylon above the upper skin; a wing pair at
  // the front spar, 35 % of the way out from the root.
  // G2790: a layout's wing pairs — entry 2k of the wing entries is the
  // port nacelle of pair k, 2k+1 its starboard mirror; the default station
  // is the layout's own semispan fraction for that pair (GEN_ENG_LAYOUTS)
  const LAYA = genEngLayoutOf(S.engines);
  const wingRank = []; { let r = 0; for (const e of S.engines) wingRank.push(e.mount === 'wing' ? r++ : -1); }
  S.engLayout = LAYA || (S.engines[0].mount === 'wing' ? 'pair' : 'single');
  S.engAt = S.engines.map((e, i) => {
    const m = e.mount || 'nose';
    const nacAt = LAYA && m === 'wing'
      ? (LAYA === 'free' ? Math.min(0.9, 0.35 + 0.2 * (wingRank[i] >> 1)) : GEN_ENG_LAYOUTS[LAYA].nacAt[wingRank[i] >> 1]) : 0.35;
    const semi = 0.5 * w.span, zR = S.cab.halfW;
    const wingY = S.wing.position === 'low' ? 0.22 * S.cab.h
                : S.wing.position === 'mid' ? 0.55 * S.cab.h : S.cab.h + 0.01;
    const pylon = e.pylon != null ? e.pylon : 0.30;
    const d = m === 'pusher' ? { x: S.fuse.boxRear + 0.30, y: 0.45 * S.cab.h, z: 0 }
            : m === 'wingTop' ? { x: w.xLE + 0.30 * w.chord,
                                  y: wingY + 0.06 * w.chord + pylon, z: 0 }
            : m === 'fin' ? { x: (S.tail && S.tail.vX != null ? S.tail.vX : S.fuse.boxRear + 2) - 0.4, y: 1.3 * S.cab.h, z: 0 }
            : m === 'wing' ? { x: w.xLE + 0.05, y: wingY,
                               z: zR + nacAt * Math.max(0.5, semi - zR) }
            : { x: S.engX, y: S.engY, z: 0 };
    return { mount: m,
             // G194: the hand, and which SIDE of a wing pair this entry is
             // (the frame builds NL from entry 0 and NR from entry 1)
             sense: (+e.sense === -1) ? -1 : 1,
             side: m === 'wing' ? (LAYA ? ((wingRank[i] & 1) ? 1 : -1) : (i === 0 ? -1 : 1)) : 0,
             // G2790: which wing pair (0 inner) — the frame builds a pair
             // from its port entry and mirrors it
             pair: m === 'wing' ? (LAYA ? wingRank[i] >> 1 : 0) : -1,
             ...(LAYA === 'free' ? { unit: e.unit } : {}),           // ENGUNITS E2
             ...(LAYA === 'free' && i === 0 && m === 'nose' && Number.isInteger(e.no) && e.no > 0 ? { no: e.no } : {}),
             x: e.x != null ? e.x : d.x,
             y: e.y != null ? e.y : d.y,
             z: m === 'wing' ? Math.abs(e.z != null ? e.z : d.z) : 0,
             pylon,
             // SPIT-SHAFT: the prop shaft over the crank (y is the crank's): the disc, the thrust and the blades at y + shaftDy
             ...(m === 'nose' && i === 0 && +e.shaftDy ? { shaftDy: +e.shaftDy } : {}),
             // HULL-B14: the over-the-wing pylon's FORM - 'blade' a single wing-section post on the centreline; absent the
             // V legs to both roots (the frame braces each as it is)
             ...(e.pylonForm === 'blade' && m === 'wingTop' ? { pylonForm: 'blade' } : {}),
             ...(e.pylonAt === 'roof' && m === 'wingTop' ? { pylonAt: 'roof' } : {}),
             ...(e.pylonAt === 'roof' && m === 'wingTop' && +e.pylonFwd ? { pylonFwd: +e.pylonFwd } : {}),   // (HULL-B52)
             ...(e.pylonAt === 'body' && m === 'wing' ? { pylonAt: 'body' } : {}),   // (HULL-B30: a pair on the rear fuselage)
             ...(e.mountX != null && (e.pylonAt === 'roof' ? m === 'wingTop' : e.pylonAt === 'body' && m === 'wing') ? { mountX: +e.mountX } : {}),   // (ENGUNITS E1m)
             pushes: m === 'pusher' ? true : m === 'nose' ? false
                   : e.aim ? e.aim === 'pusher' : m === 'wingTop' };
  });

  // 4b. THE ENGINE BLOCK's own size, derived here rather than in the skin that
  // draws it, because the cowl has to be able to ask whether it covers the
  // thing. Scaled off the registry mass so a bigger engine looks like one; the
  // floor stops a model-aircraft outrunner from vanishing. Cylinders reach out
  // to `cylZ` either side, which is what pokes out of a Cub's cowl on purpose.
  {
    const k = Math.cbrt(Math.max(8, PP ? PP.engine.mass : 80) / 80);
    // A TURBINE HAS NO CYLINDERS AND IS LIGHT FOR ITS LENGTH (2026-09-05,
    // TURBOPROP §8): cube-root-of-mass gives a 160 kg / 1.6 m PT6 a 0.35 m
    // box with phantom cylinders reaching 0.38 m either side, and both the
    // nacelle drag (62_gen_aero) and the cowl floor (4c) read it. The row's
    // own `length` sizes the box fore-aft and nothing reaches sideways.
    // Piston and electric are byte-identical to before.
    const turbine = !!(PP && PP.engine.family === 'turbine');
    const halfW = 0.105 * k, cylZ = turbine ? halfW : 0.30 * k, cylR = 0.072 * k;
    // A cylinder is a TILTED tube, so its outer cap ring reaches further out
    // than its axis does — 15 mm on an O-200, which is exactly the margin the
    // enclosure verdict was getting wrong. `cylZ` is what the skin draws to;
    // `cylReach` is what actually sticks out, and is what the test uses.
    const tilt = (0.04 * k) / Math.hypot(0.04 * k, cylZ - halfW);
    S.engBox = { k, halfW, halfH: 0.105 * k, cylZ, cylR,
                 cylReach: turbine ? halfW : cylZ + cylR * tilt,
                 xF: S.engX - 0.09 * k,
                 xA: turbine ? S.engX - 0.09 * k + (PP.engine.length || 1.4)
                             : S.engX + 0.19 * k };
  }

  // 4c. THE COWL's nose section, about the THRUSTLINE. Derived from the firewall
  // section tapered about that datum, which is the same shape as before wherever
  // the two datums nearly coincide (every seating but the drone) and is centred
  // on the engine where they do not.
  {
    const cw = S.cowl, ck = genClamp(cw.taper, 0.70, 1.0);
    const fwW = S.cab.halfW * 0.92;               // firewall ring, as station 0
    const fwT = S.cab.h * S.fuse.cowlDeck, fwB = 0;
    // THE DERIVED TOP AND BOTTOM CLEAR THE CRANKCASE. That line is the fix for
    // "the drone cowl collapses below its engine", and it is drawn at the CASE
    // rather than at the cylinders on purpose: a cowl covers the case and lets
    // the cylinder heads out — that is what a J-3 does, and enclosing everything
    // by default would make every aeroplane a cowled Cessna. Measured, the floor
    // bites ONLY on the drone (its deck line is its cabin roof, so the firewall
    // section sits 4 cm above the thrustline on a 30 cm body): +2.4 cm of cowl
    // bottom there, and not a millimetre on any other seating.
    // The earlier attempt at this floored the FIREWALL RING on engine size and
    // had to be reverted because it widened every aeroplane's nose. The cowl
    // having a section of its own is what makes the same idea safe.
    const E = S.engBox;
    const clr = Math.max(0.02, 0.20 * E.halfH);
    const xNose = S.engX - 0.10, len = Math.max(0.12, 0 - xNose);
    // The cover is a loft with a FILLET rolled onto its nose, and the fillet is
    // an inset from every side. The case's forward face sits within a couple of
    // centimetres of the nose plane, i.e. INSIDE the fillet, so flooring the
    // nose section alone leaves the case poking out of the belly anyway
    // (measured: 1.7 cm on the drone, down from 4.3, but still there).
    // So solve for the nose section that covers the case AT THE CASE'S OWN
    // STATIONS. Four fixed passes rather than a while-loop: generation has to
    // stay deterministic (GATE GEN byte-compares a double-generate), and the
    // update is monotone, so four is past convergence everywhere measured.
    const shrinkAt = (t, nHW, hDN) => {
      const fil = Math.min(cw.fillet, 0.40 * Math.min(nHW, hDN), 0.45 * len);
      const d = (1 - t) * len;                     // distance back from the nose
      if (d >= fil) return 0;
      // the quarter-round: shrink = fil (1 - cos a), sin a = 1 - d/fil
      const s = Math.max(0, Math.min(1, 1 - d / Math.max(1e-6, fil)));
      return fil * (1 - Math.sqrt(Math.max(0, 1 - s * s)));
    };
    // ONE section function, shared by the floor solver and the verdict below, so
    // what the panel claims and what the loft builds cannot drift apart. `t` is
    // the fraction along the cowl (0 = firewall), and the fillet's inset is in it.
    const secAt = (t, nHW, nTop, nBot) => {
      const hDN = 0.5 * (nTop + nBot), yN = S.engY + 0.5 * (nTop - nBot);
      const sh = shrinkAt(t, nHW, hDN);
      const yc = 0.5 * (fwT + fwB) + (yN - 0.5 * (fwT + fwB)) * t;
      const hd = 0.5 * (fwT - fwB) + (hDN - 0.5 * (fwT - fwB)) * t;
      return { halfW: Math.max(0.02, fwW + (nHW - fwW) * t - sh),
               yLo: yc - hd + sh, yHi: yc + hd - sh, t };
    };
    let nT = Math.max(0.03, E.halfH + clr, (fwT - S.engY) * ck);
    let nB = Math.max(0.03, E.halfH + clr, (S.engY - fwB) * ck);
    const nHW0 = fwW * ck;
    for (let pass = 0; pass < 4; pass++) {
      let needT = 0, needB = 0;
      // the case occupies xF..xA; its most exposed station is the forward one,
      // but walk it so a long case cannot slip between samples
      for (let i = 0; i <= 4; i++) {
        const s2 = secAt(Math.max(0, Math.min(1,
          (0 - (E.xF + (E.xA - E.xF) * i / 4)) / len)), nHW0, nT, nB);
        needT = Math.max(needT, (S.engY + E.halfH + clr) - s2.yHi);
        needB = Math.max(needB, s2.yLo - (S.engY - E.halfH - clr));
      }
      if (needT <= 1e-6 && needB <= 1e-6) break;
      nT += Math.max(0, needT); nB += Math.max(0, needB);
    }
    put(cw, 'halfW', nHW0, 'cowl.halfW');
    put(cw, 'top', nT, 'cowl.top');
    put(cw, 'bot', nB, 'cowl.bot');
    S.cowl.secAt = t => secAt(t, cw.halfW, cw.top, cw.bot);
    S.cowl.tAt = x => Math.max(0, Math.min(1, (0 - x) / len));
    S.cowl.len = len;                   // chantier 2: the drag build-up wets it
    // What the cowl covers, reported rather than enforced: a cowl is not obliged
    // to enclose its engine (a Cub's cylinders stick out), but the player should
    // be told which it is instead of finding out by looking at a collapsed nose.
    //
    // Measured at EACH PART'S NARROWEST STATION, not at the nose and not at the
    // block's midpoint. The cover is a loft: widest at the firewall, narrowest at
    // the nose. Comparing against the nose section says "engine out" for cowls
    // that visibly swallow the engine; comparing at the block's midpoint says
    // "enclosed" for a cylinder that pokes through 6 mm further forward, which is
    // exactly the disagreement with the mesh this started as.
    // So: the crankcase is checked where its FORWARD face is, and the cylinders
    // where the FORWARD one of them is — through the same shrink-aware section
    // function the floor above solved with.
    const sCase = cw.secAt(cw.tAt(E.xF)), sCyl = cw.secAt(cw.tAt(S.engX + 0.01 * E.k));
    cw.atEngine = sCase;
    cw.covers = {
      above: sCase.yHi >= S.engY + E.halfH - 1e-6,
      below: sCase.yLo <= S.engY - E.halfH + 1e-6,
      sides: sCyl.halfW >= E.cylReach - 1e-6,
    };
    cw.enclosed = cw.covers.above && cw.covers.below && cw.covers.sides;
  }
  // Two constraints, and the gear has to satisfy BOTH: the propeller must clear
  // the ground, and the legs must be long enough to be stiff. Prop clearance
  // alone gave a tiny prop a tiny undercarriage, and the aeroplane squatted
  // onto its own floor (measured with the model-aircraft outrunner).
  put(S.gear, 'legDrop', GEN_RULES.legDrop, 'gear.legDrop');
  // twLeg is NOT resolved here. A tailwheel's default is a constant, but a
  // nosewheel's is only knowable once the wheelbase is — same reason gear.x and
  // gear.track are placed by genFrame on its second pass. Left null it keeps
  // each type's own derivation; set, it is the leg length for both.
  // the two gear types are certificated to different clearances, so they get
  // different ones here rather than sharing the stricter
  const clearReq = S.gear.type === 'tricycle' ? GEN_RULES.propClearNose
                                              : GEN_RULES.propClear;
  // the LOWEST engine's disc is the one that strikes (2026-09-04): a nose
  // mount reads engY exactly as before
  const yEngLo = Math.min(...S.engAt.map(e => e.y));
  const byProp = yEngLo - propR + S.gear.contactR - clearReq;
  const byLeg = -0.02 - S.gear.legDrop;
  // WHICH ONE BOUND IT, published because otherwise the legDrop slider looks
  // broken. min() picks the LOWER axle, i.e. the LONGER leg, so a legDrop
  // shorter than prop clearance demands changes nothing at all — measured, on
  // the default aeroplane the prop wants 0.76 m and anything under that is
  // silently ignored. The prop keeps winning on purpose: a leg the player
  // shortened into a prop strike is not a bad aeroplane, it is a broken one on
  // the first landing.
  S.gear.yBoundBy = byProp <= byLeg ? 'prop clearance' : 'legDrop';
  put(S.gear, 'y', Math.min(byProp, byLeg), 'gear.y');
  return { spec: S, auto };
}

if (typeof module !== 'undefined' && typeof exports !== 'undefined') { /* concat build: no-op */ }
