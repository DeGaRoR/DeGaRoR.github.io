// ============================================================
// THE DESIGN AIDS (DESIGN-AIDS, the user 3 Nov: "I think we miss helpers in the garage. CG and neutral point are good,
// but maybe we could have center of lift, thrust vector, something to help with floats dimensioning and positioning?
// ... What would have helped me further getting it stable and good?").
//
// genDesignAids(def, bal, opts) -> the numbers the garage's aids draw AND the rows the certificate reads, from the BUILT
// aeroplane (def: the lattice, its strips, its floats, its prop) and its balance (bal: { cgX, npX, cBar } - the
// garage's balance job, LAST_BAL, or the shakedown). One function, two readers (app.js buildIndicators draws it,
// bench.js's certificate judges it), so the picture and the verdict can never disagree (WYSIWYG). Pure and cheap: no
// sim is stepped and no probe is flown - geometry, the ledger's masses and moments, and the float's own hull tables
// (32_hydro levelVolume) - so the garage asks for it on a release like the CG posts and a hidden aid asks nothing.
//
// FRAME: the design frame of def.nodes (x aft, y up, z left; metres). Every point the viewer draws is in it; the
// viewer maps it onto the posed lattice by the mains (app.js aidsToWorld).
//
// WHAT IT MEASURES (each one a published rule of thumb where there is one, named in its row):
//   lift     each lifting surface's aerodynamic centre (the area-weighted quarter chord of its strips - the point the
//            solver applies their lift at) and its area, for the lift arrows (sized by surface)
//   thrust   each propeller's axis through the disc, the static thrust (the def's own prop row), its offset from the
//            CG and the pitching moment at full power (nose-up +), as a share of the elevator at the approach
//   floats   the step against the CG (the step 10-15 deg aft of the vertical through the CG: the floatplane rule the
//            frame's own H1 rule solves to 12), the waterline at gross (the pair's level displacement = the mass),
//            the buoyancy reserve (FAR 23.751: 80 % over the gross -> 1.8; usual 1.8-2.5), the floats' length against
//            the fuselage (the rule: ~0.75-0.9 of it on a single; here the bow ahead of the prop and the CG inside the
//            planing bottom), the spacing (track), and the prop's clearance over the water at gross
//   range    the CG over the four loading corners (solo / every seat x full fuel / reserves), from the ledger's
//            payload rows moved seat by seat - the same corners genShakedown's envelope rebuilds (GATE AIDS holds the
//            two within 3 % of the chord on the validated builds)
//   tails    the horizontal and vertical tail volumes against the design check's own thresholds and Raymer's typical
//   prop     each disc's clearance to the ground (wheels) or the water (floats, at gross) and to the structure: the
//            wing's trailing edge WITH THE FLAPS DOWN (the travel and the Fowler's slide, 60_gen_spec), the stab
//   stance   on wheels: the tip-back / nose-over angle (the line from the main contact to the CG against the
//            vertical: a tricycle 15-25 deg, a taildragger's mains 12-25 deg ahead) and the nose wheel's share (8-20 %)
// and THE ROWS (the design check's row shape + `tier`) - see GEN_CERT_TIER in 64b_gen_design.js for the split.
// ============================================================

const GEN_AIDS = {
  mountShare: 0.03,         // WS-068: the least share of an engine mount's stiffness fore-aft, along the thrust. The user's
                            // Chinook 0.8 %: 168 mm at full power, a mechanism. The fleet's least (29 Nov scan) 5.8 % (the
                            // push-pull fixture), the twin pusher 6.3 %: 1-4 mm at full power, stiff (GATE AIDS MOUNT)
  personKg: 80,             // a seat's occupant when the ledger cannot say (the cabin ledger's own mass / occupants)
  stepDeg: [8, 16, 12],     // the step aft of the CG's vertical: low, high, the target (H1's 12; the rule 10-15). Measured
                            // (the bench's hydroplane run): the user's twin at -3 deg sat 31 deg nose-up afloat and reared
                            // to 89 (abort); at 2 deg (_4b) 5 deg nose-up afloat, off in 22 s; at 12 deg level, off in 22-27 s
  reserve: [1.8, 3.0],      // FAR 23.751 (80 % reserve) and the advisor's oversized edge (32_hydro floatAdvice)
  propWater: 0.30,          // m of disc over the water at gross, the spray band (spray rises ~0.3 m off the bow wave)
  propGround: 0.18,         // m: FAR 23.925(a)(1) - 7 in (0.18 m) on a tricycle, 9 in a taildragger: the smaller
  propStruct: 0.05,         // m: a disc to the structure (FAR 23.925(c): 1 in radial; 0.05 m axial is the cert's)
  tipBack: [15, 25],        // deg: a tricycle's main contact behind the CG
  noseShare: [0.08, 0.20],  // the nose wheel's share of the weight
  tailDragger: [12, 25],    // deg: a taildragger's mains ahead of the CG (genShakedown noseOver)
  Vh: [0.30, 0.50], Vv: [0.020, 0.040],   // the design check's warn edges and Raymer's homebuilt typical
  thrustTail: 0.40,         // TAIL-vs-THRUST (30 Nov): aid.thrust warns when a tail under Vh[0] meets a full-power moment at
                            // Vref that takes, weighed by Vh[0] / Vh, more than this share of the stick left after the
                            // approach trim (the Lazair 0.57, the next small tail 0.08: genAidThrustTail)
};

// TAIL-vs-THRUST (USER via A0, 30 Nov: the user's Lazair tumbled on a go-around, "the design check warns about the
// small tail"). aid.thrust's first rule weighs the full-power moment against the elevator at 1.3 Vs: the Lazair (two
// engines 0.55 m over the CG, 628 N m) read 41 % and passed - and so does the v7 ultralight on floats at 41 %, which
// flies its go-arounds. What sets the Lazair apart is its tail: Vh 0.18 (the v7's 0.32). A small tail has less elevator
// AND less pitch damping, so the same push runs further before the stick catches it. Here: the moment at Vref against
// the stick LEFT after the idle approach trim (gen.deAppr; the sim's whole travel, ctl.de -1..1, on the side the moment
// needs), weighed by GEN_AIDS.Vh[0] / Vh. A small tail (under the design check's Vh warn edge) whose weighed share passes
// GEN_AIDS.thrustTail warns; a moment the whole stick left cannot hold fails, whatever the tail. Measured (30 Nov, L40R,
// every card + the Lazair): the Lazair 34 % of the stick left, x1.67 = 57 % (warn); the v7 floats 46 % on Vh 0.32 (a
// tail at its edge: pass); every other card 26 % or less. Returns null when it cannot judge.
function genAidThrustTail(def, S, sumM) {
  const g = def.params.gen || {}, A = def.params.ap || {}, t = S.tail, gm = S.geom;
  if (!sumM || !(g.plant && g.plant.Mde > 0) || !(A.VCruise > 0) || !t || !gm || !(gm.Sw > 0) || !(t.Sh > 0)) return null;
  const Va = A.VAppr > 0 ? A.VAppr : 1.3 * (g.Vs || 20);
  const MdeA = g.plant.Mde * Math.pow(Va / A.VCruise, 2);
  const deA = isFinite(g.deAppr) ? g.deAppr : 0;
  const stop = 1, left = sumM < 0 ? 1 - deA : deA + 1;
  const need = Math.abs(sumM) / MdeA, Vh = t.Sh * t.lh / (gm.Sw * gm.cBar), E = GEN_AIDS.thrustTail, V0 = GEN_AIDS.Vh[0];
  const frac = left > 1e-6 ? need / left : Infinity, damp = Math.max(1, V0 / Vh), eff = frac * damp;
  const level = frac > 1 ? 'fail' : Vh < V0 && eff > E ? 'warn' : 'pass';
  // the remedies, each alone: the tail (the elevator ~ Sh lh and the weight V0 / Vh: the weighed share ~ 1 / Vh^2,
  // passing at the edge or at V0, whichever is first); the line's offset (the moment ~ the offset: moved by `move` of it)
  const VhFix = Math.min(V0, Vh * Math.sqrt(eff / E));
  return { Va, need, left, stop, frac, Vh, damp, eff, level, VhFix, move: Math.max(0, 1 - E / eff) };
}

// the strips' force point (their quarter chord, by their node weights) - the solver's own application point
function genAidStripPt(def, st) {
  let x = 0, y = 0, z = 0, ws = 0;
  for (const [i, w] of st.w) { const p = def.nodes[i].p; x += p[0] * w; y += p[1] * w; z += p[2] * w; ws += w; }
  return ws > 0 ? [x / ws, y / ws, z / ws] : [0, 0, 0];
}
function genAidNodeCG(def) {
  let m = 0, x = 0, y = 0, z = 0;
  for (const n of def.nodes) { m += n.m; x += n.p[0] * n.m; y += n.p[1] * n.m; z += n.p[2] * n.m; }
  return m > 0 ? [x / m, y / m, z / m, m] : [0, 0, 0, 0];
}

// THE LOADING CORNERS, by moving the ledger's payload: empty = every non-payload row; the occupants at the first N
// seats (the corner's rule, G180); the fuel scaled from its row (its moment arm kept: the tank does not move)
function genAidCorners(def) {
  const S = def.spec, L = def.parts && def.parts.ledger;
  if (!L || !S || !S.cabin) return null;
  let me = 0, mxe = 0;
  for (const k in L) { const e = L[k]; if (!e || e.payload || !(e.mass > 0)) continue; if (e.mx == null) return null; me += e.mass; mxe += e.mx; }
  if (!(me > 0)) return null;
  const cab = L.cabin || { mass: 0, mx: 0 }, fu = L.fuel || { mass: 0, mx: 0 };
  let cg0 = L.cargo || { mass: 0, mx: 0 };
  // SPIT-FIX-2 (the user, 1 Dec, the Spitfire's water tanks "simulating the guns" and the kit behind the cockpit): THE
  // REST OF THE PAYLOAD RIDES AS DRAWN. 61_gen_frame bills the water ballast ('water') and the belly pod's freight
  // ('podLoad') as payload sections, and the corners below rebuilt only the seats, the fuel and the cargo - so 760 kg
  // of the user's water left every corner: aid.range read the CG at -0.58 m and a 12 % margin while the aeroplane that
  // flies (the nodes, pitch.sm) sat at -0.26 m and -5 %. genShakedown's envelope rebuilds the spec with its water and
  // freight aboard (only the seats and the fuel move); so do these corners now, the drawn fill and load in every one.
  for (const k of ['water', 'podLoad']) { const e = L[k]; if (e && e.mass > 0 && e.mx != null) { cg0 = { mass: cg0.mass + e.mass, mx: cg0.mx + e.mx }; } }
  const occ = Array.isArray(S.cabin.occupied) ? S.cabin.occupied.filter(Boolean).length : Math.max(1, S.occupants | 0);
  const pk = occ > 0 && cab.mass > 0 ? cab.mass / occ : GEN_AIDS.personKg;
  const seatsX = Array.isArray(S.cabin.seatsX) && S.cabin.seatsX.length ? S.cabin.seatsX.slice()
    : [occ > 0 && cab.mass > 0 ? cab.mx / cab.mass : (S.cabin.seatX || 0)];
  const seats = Math.max(1, Math.min(seatsX.length, Math.max(1, S.seats | 0)));
  const litres = S.fuel && S.fuel.litres > 0 ? S.fuel.litres : 0;
  const res = litres > 10 ? Math.max(4, 0.15 * litres) / litres : 1;
  const xf = fu.mass > 0 ? fu.mx / fu.mass : 0;
  // the drawn fuel is full (a saved build's tanks are its capacity); a battery does not burn
  const battery = S.energy && S.energy.kind === 'battery';
  const corner = (label, n, k) => {
    let m = me + cg0.mass, mx = mxe + cg0.mx;
    for (let i = 0; i < n; i++) { m += pk; mx += pk * seatsX[i]; }
    const f = battery ? 1 : k; m += fu.mass * f; mx += fu.mass * f * xf;
    return { label, occupants: n, fuel: f, mass: m, cgX: mx / m };
  };
  const C = [corner('solo · full fuel', 1, 1), corner('solo · reserves', 1, res),
             corner('full cabin · full fuel', seats, 1), corner('full cabin · reserves', seats, res)];
  let fwd = C[0], aft = C[0];
  for (const c of C) { if (c.cgX < fwd.cgX) fwd = c; if (c.cgX > aft.cgX) aft = c; }
  return { corners: C, fwd, aft, emptyKg: me, personKg: pk, seats };
}

// the waterline over the step keel (m) where the pair displaces the mass, level trim (32_hydro levelVolume: the same
// sections the physics loft reads); null when the pair cannot carry it to the deck
function genAidWaterline(F, massKg, rho) {
  if (typeof HYDRO === 'undefined' || !HYDRO || !HYDRO.levelVolume) return null;
  const need = massKg / (2 * rho);
  const H = (F.P.H || 0.5) * 1.6;
  if (HYDRO.levelVolume(F, H, 160) < need) return null;
  let lo = 0, hi = H;
  for (let i = 0; i < 22; i++) { const m = 0.5 * (lo + hi); if (HYDRO.levelVolume(F, m, 160) < need) lo = m; else hi = m; }
  return 0.5 * (lo + hi);
}

// THE COOLING ROWS (ENGINE-COOLING; 62_gen_aero genCooling). Two rows, RULED (the user 12 Nov: "we can make the row,
// but we have to modify the twin busher and the superpetrel at once" - done, and every official card and every
// archetype the shed births passes; they landed PROPOSED first, 64b genCertTiers' door). A certificate already signed
// keeps its stored bench check until the aeroplane changes or the bench runs again (R3: no version bump):
//   cool.climb  safe   the hot-day climb (FAR 23.1043: 38 C at sea level, full power at Vy): fail under 1.00 x the air
//                      the engine needs, warn under 1.15
//   cool.taxi   comm   the hot strip at taxi power: a warning under 1.00 (it runs hot waiting at the hold)
// A bare engine (no cowl) passes, the air is all round it; a cowled spec the join never measured has no row.
function genCoolRows(def) {
  const S = def.spec || {}, ap = (def.params && def.params.ap) || {};
  if (typeof genCooling !== 'function') return [];
  const K = GEN_COOL, r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
  // (ENGINE-COOLING 5: the climb FAR 23.1043 cools at - the best rate of climb, genCoolVy - not the autopilot's 1.38 Vs)
  const Vy = typeof genCoolVy === 'function' ? genCoolVy(def) : null;
  const C = genCooling(S, { VClimb: Vy || ap.VClimb, VCruise: ap.VCruise });
  if (C.kind === 'legacy') return [];
  const lim = 'FAR 23.1043\'s climb cooling day: 38 C at sea level, full power at Vy. Fail under ' + K.pass.toFixed(2) +
              ' x the air the engine needs, warn under ' + K.warn.toFixed(2);
  const H = C.hot, T = C.taxi, m = H.margin;
  // (HEAT-NET ADVISORY: the network's verdict rides on the climb row as row.advice - shown, never the row's level)
  const adv = rows => { if (C.advice) for (const r of rows) if (r.id === 'cool.climb') r.advice = C.advice; return rows; };
  const lvlOf = v => v < K.pass ? 'fail' : v < K.warn ? 'warn' : 'pass';
  // ENGINE-COOLING 3 (the user: "check Rufus ... completely open engines, what kind of figure we get"): a bare engine's
  // own figure - its cylinders' frontal in the wind
  if (C.kind === 'bare' && (C.path === 'electric' || C.path === 'turbine'))
    return [{ id: 'cool.climb', group: 'power', tier: 'safe', label: 'Engine cooling, hot-day climb', value: null, unit: '',
              level: 'pass', limit: lim, why: 'no cowl: an ' + (C.path === 'electric' ? 'electric motor' : 'engine') + ' in the open air cools itself', fix: '' }];
  if (C.kind === 'bare') {
    const bl = lvlOf(m);
    return [{ id: 'cool.climb', group: 'power', tier: 'safe', label: 'Engine cooling, hot-day climb', value: r2(m),
              unit: 'x the air needed', level: bl, limit: lim,
              why: 'no cowl: ' + r3(C.bareA) + ' m2 of cylinders in the wind pass ' + r2(m) + ' x the ' + r2(H.need) + ' kg/s the engine needs at ' + Math.round(H.oatC) + ' C',
              fix: bl === 'pass' ? '' : 'a bare engine this hot needs a cowl with an inlet (or a bigger engine is the wrong fix: it heats more)' }];
  }
  const lvl = lvlOf(m);
  const cm = v => Math.round(v * 100);
  // the mouth to draw, as width x height (an oval 1.2 x as wide as tall)
  const mouth = A => { const h = Math.sqrt(4 * A / (Math.PI * 1.2)); return cm(1.2 * h) + ' x ' + cm(h) + ' cm'; };
  // the sizes to draw are the PASS line's (K.warn x the need: a design drawn to exactly 1.00 runs hot)
  const need = r3(H.inPass), have = r3(C.inA), outNeed = r3(H.outPass);
  // THE WING RADIATORS' REMEDY (ENGINE-COOLING 5), in the rows' own terms: the mouths the radiators must make up (the
  // nose's openings kept), split as the layer draws them (a pair alike; one + its oil cooler at radOilK), and the duct's
  // width x depth (radW x radH, the wing panel's metres) that draws each - one scale on both, genRadMouth's own shape
  const radFix = () => {
    const cg = S.cage || {}, rm = Math.round(+cg.radMode || 0);
    const W0 = +cg.radW || 0, H0 = +cg.radH || 0, oK = +cg.radOilK || 0.55;
    const per = rm === 2 ? (s => genRadMouth(s * W0, s * H0) + genRadMouth(s * oK * W0, s * oK * H0)) : (s => 2 * genRadMouth(s * W0, s * H0));
    const want = Math.max(0, H.inPass - (C.inA - C.radA));
    let lo = 1, hi = 1; while (per(hi) < want && hi < 8) hi *= 1.25;
    for (let i = 0; i < 30; i++) { const m = 0.5 * (lo + hi); if (per(m) < want) lo = m; else hi = m; }
    const one = genRadMouth(hi * W0, hi * H0), now = genRadMouth(W0, H0);
    return 'grow the wing radiators: each main mouth about ' + r3(one) + ' m2 (now ' + r3(now) + ') - the duct about ' + r2(hi * W0) + ' m wide x ' +
           r2(hi * H0) + ' m deep (radW x radH, now ' + r2(W0) + ' x ' + r2(H0) + '); or open their exit flaps';
  };
  // a push-pull: the engine that answers (the worst), named
  const who = Array.isArray(C.engines) && C.engines.length > 1 ? (C.pushes ? 'the rear engine: ' : 'the nose engine: ') : '';
  // the way out: a tractor's at its firewall end (the lowered bottom, the gills); a pusher's cowl is turned round, so
  // its way out is its face, round the spinner at the propeller's end
  const wayOut = C.pushes ? 'open the cowl\'s face round the spinner (inlets: one, round the spinner - on a pusher it is the way out)'
                          : 'lower the cowl\'s bottom (exit gap) or add gills';
  const fwd = C.parts.filter(p => p.faces === 'fwd').map(p => p.what).concat(C.radA > 0 ? ['the wing radiators (' + r3(C.radA) + ' m2)'] : []), aftIn = C.parts.filter(p => p.faces === 'aft' && /front|scoop|inlet/.test(p.what));
  let why, fix = '';
  const air = r2(H.need) + ' kg/s of air at ' + Math.round(H.oatC) + ' C to carry ' + Math.round(H.Q) + ' kW';
  // a scoop drawn but buried in the skin: its rows say a mouth, the drawing has none (the cowl measures what is open)
  const cg = S.cage || {}, buried = +cg.cw_scoopOn > 0 && S.cooling && !(+S.cooling.scoop > 0);
  const buriedNote = buried ? ' (the scoop is drawn inside the cowl\'s skin: none of its mouth faces the air - let it ride the bottom line or drop it further)' : '';
  if (!(C.inA > 0) && !(C.bareA > 0)) {
    why = 'no opening faces the air' + (C.pushes && aftIn.length ? ': this cowl\'s openings face the propeller, which on a pusher is backwards' : '') +
          ' - in a hot climb the engine gets none of the ' + air + buriedNote;
    // ...and the air needs a way out: a pusher's aft face round the spinner is its outlet, often a sliver
    const outFix = !C.exitSized && (!isFinite(outNeed) || C.outA < outNeed) ? '; and give the air a way out: about ' + (isFinite(outNeed) ? outNeed : r3(need * K.outRatio)) + ' m2 of outlet (now ' + r3(C.outA) +
                   ') - ' + wayOut : '';
    fix = (C.pushes ? (who ? 'turn the rear cowl\'s scoop into the air (cowl page, scoop: the rear engine\'s scoop), ' : 'turn the scoop round (cowl page, chin scoop: mouth faces the firewall), ') +
                      'let it stand out of the skin (rides the bottom line, or sits on top of the cowl) and size its mouth to about ' + need + ' m2 (about ' + mouth(need) + ')'
                    : 'open the cowl\'s front (inlets) or fit a scoop: about ' + need + ' m2 in all (about ' + mouth(need) + ')') + outFix;
  } else {
    const by = H.limit === 'outlet' ? 'the outlet' : 'the inlets';
    why = by + ' pass ' + r2(m) + ' of the ' + air + buriedNote + (C.bareA > 0 ? ' (the cylinder heads in the wind count)' : '') +
          (fwd.length ? '; in: ' + fwd.join(', ') + ', ' + have + ' m2' : '') + (C.exitSized ? '' : '; out: ' + r3(C.outA) + ' m2');
    if (lvl !== 'pass') {
      if (H.limit === 'outlet') fix = (C.inA >= need ? 'the inlet is big enough but the air cannot leave: ' : 'the air cannot leave: ') +
        'give it about ' + (isFinite(outNeed) ? outNeed : r3(need * K.outRatio)) + ' m2 of outlet (now ' + r3(C.outA) + ') - ' + wayOut +
        (C.inA < need ? '; then enlarge ' + (fwd.length ? fwd.join(' / ') : 'the inlets') + ' to about ' + need + ' m2 (now ' + have + ')' : '');
      else if (C.radA > 0 && (C.path === 'liquid' || C.radA >= C.inA - C.radA)) fix = radFix();
      else fix = 'enlarge ' + (fwd.length ? fwd.join(' / ') : 'the inlets') + ' to about ' + need + ' m2 (now ' + have + ')';
    }
  }
  if (who) { why = who + why + ' (the other engine ' + C.engines.filter(e => e.k !== C.k).map(e => r2(e.margin) + ' x').join(', ') + ')'; if (fix) fix = who + fix; }
  const rows = [{ id: 'cool.climb', group: 'power', tier: 'safe', label: 'Engine cooling, hot-day climb',
                  value: r2(m), unit: 'x the air needed', level: lvl, limit: lim, why, fix }];
  const tl = T.margin < K.pass ? 'warn' : 'pass';
  rows.push({ id: 'cool.taxi', group: 'power', tier: 'comm', label: 'Engine cooling on the ground (hot strip, taxi)',
              value: r2(T.margin), unit: 'x the air needed', level: tl,
              limit: 'the hot strip (38 C), 5 m/s at 20 % power, the slipstream doing the work: a warning under ' + K.pass.toFixed(2),
              why: (C.pushes ? 'a pusher\'s inlets get only the propeller\'s inflow on the ground' : 'the slipstream alone') + ': ' + r2(T.margin) + ' x the ' + r2(T.need) + ' kg/s needed',
              fix: tl === 'pass' ? '' : 'it runs hot waiting at the hold: a bigger inlet, or keep ground runs short' });
  return adv(rows);
}

function genDesignAids(def, bal, opts) {
  const o = opts || {};
  const S = def.spec || {}, P = def.parts || {};
  const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
  const ncg = genAidNodeCG(def);
  const M = ncg[3];
  // the CG: the lattice's, in the design frame every other point here is in (the balance's cgX is read off a sim at its
  // reset attitude - a float build sits ~4 deg nose-up there, 5 cm of x at the CG's height); the neutral point: the
  // balance's offset from ITS CG (the garage's live answer / the sheet), carried onto this one
  const cgX = ncg[0];
  const cBar = bal && bal.cBar > 0 ? bal.cBar : ((def.params.gen || {}).cBar || 1);
  const npX = bal && isFinite(bal.npX) && isFinite(bal.cgX) ? cgX + (bal.npX - bal.cgX) : null;
  const cg = [cgX, ncg[1], 0];
  const out = { frame: 'design', cg, npX, cBar, mass: M, rows: [] };
  const row = r => out.rows.push(Object.assign({ level: 'pass', unit: '', fix: '' }, r));

  // ---- LIFT: the aerodynamic centre of each surface, its area ------------------------------------------------
  {
    const by = {};
    for (const st of def.strips) {
      if (st.kind !== 'wing' && st.kind !== 'stab') continue;
      const k = st.kind + (st.kind === 'wing' && st.plane ? st.plane : '');
      const p = genAidStripPt(def, st), a = st.area || 0;
      const b = by[k] || (by[k] = { kind: st.kind, plane: st.plane || 0, area: 0, x: 0, y: 0 });
      b.area += a; b.x += a * p[0]; b.y += a * p[1];
    }
    let tot = 0;
    out.lift = Object.keys(by).map(k => { const b = by[k]; tot += b.area; return { kind: b.kind, plane: b.plane, area: b.area, x: b.x / b.area, y: b.y / b.area }; });
    for (const l of out.lift) l.share = tot > 0 ? l.area / tot : 0;
  }

  // ---- THRUST: each disc's axis and its pitch moment about the CG ---------------------------------------------
  {
    const pr = def.params.prop || {};
    const T = pr.Tstatic || 0, R = S.propR || (pr.D || 1.8) / 2;
    const at = Array.isArray(S.engAt) && S.engAt.length ? S.engAt : [{ x: S.engX, y: S.engY, z: 0, mount: 'nose' }];
    const g = def.params.gen || {};
    const Vs = g.Vs || 20, Vc = def.params.ap && def.params.ap.VCruise || 2 * Vs;
    const Mde = g.plant && g.plant.Mde > 0 ? g.plant.Mde * Math.pow(1.3 * Vs / Vc, 2) : null;   // the elevator at 1.3 Vs
    // THE DRAWN DISC: the engine station (engAt) is the mount's; the blade plane stands ahead of it (a tractor) or
    // behind (a pusher) by the engine's length and the spinner - the editor's own measure (CAGE_ENG.units: each unit's
    // mount point and its prop hub, the join's frame), handed in as opts.propOff [[dx, dy] per unit, design frame]
    const PO = Array.isArray(o.propOff) ? o.propOff : null;
    // LAZAIR-TWIN (24 Nov): EACH DISC WHERE IT IS DRAWN. engAt keeps a wing pair's lateral station unsigned (|z|, the
    // frame mirrors by `side`): both discs stood on the starboard station, one drawn over the other (the user: "the prop
    // clearance marker draws only for a single engine"). The disc is now on its own side (side -1 port: -z, the frame's
    // NL), its radius the DRAWN blade's (propOff's fifth number, the editor's own CW propD) where the editor measured
    // it, and its axis the drawn thrust line's (engines[i].tilt, downthrust +: the disc's plane is square to it)
    const SE = Array.isArray(S.engines) ? S.engines : [];
    out.thrust = at.map((e0, i) => {
      const off = PO && PO[i] ? PO[i] : null;
      // (SPIT-SHAFT: without the editor's measure, the hub stands on the raised shaft - the drawn one already carries it)
      const e = off ? Object.assign({}, e0, { x: e0.x + off[0], y: e0.y + off[1] }) : +e0.shaftDy ? Object.assign({}, e0, { y: e0.y + +e0.shaftDy }) : e0;
      // PROP-CHECK: the disc's axis is the drawn shaft's (the engine's tilt) when the editor measured it; the body axis else.
      // A pusher's shaft points aft in the model, its thrust forward all the same: the axis is taken pointing forward
      // (LAZAIR-TWIN: the editor's record is [dx, dy, ax, ay, R, fit, why]; without a measured shaft, the drawn tilt's axis)
      const tl = (SE[i] && +SE[i].tilt || 0) * Math.PI / 180;
      const ax = off && off[2] != null && off[3] != null ? (() => { const h = Math.hypot(off[2], off[3]) || 1, s = off[2] > 0 ? -1 : 1;
        return [s * off[2] / h, s * off[3] / h, 0]; })() : tl ? [-CORE_MATH.cos(tl), -CORE_MATH.sin(tl), 0] : [-1, 0, 0];
      const z = (e0.side < 0 ? -1 : 1) * (e.z || 0), Ri = off && off[4] > 0 ? off[4] : R;
      // WS-065 (LAZAIR-THRUST): THE ARROW IS THE FLOWN LINE. The solver turns each engine's force on its own body axes - the
      // body line (the nose ring to the tail post) and the up axis: on a rod by params.thrAxis (the drawn shaft written on
      // them, 62_gen_aero), on every other build by the tilt alone (G477: cos t xAft + sin t yUp) - and that line is not
      // the design x (the tail post stands 3-6 deg above the nose ring on most families: the Cub 3.4, the C172 4.1). The
      // force's own direction is carried back to the design frame here: the arrow, the line and the moment are what
      // flies. The disc's plane stays the drawn shaft's (ax)
      const tlP = def.params && def.params.engTilt ? (def.params.engTilt[i] || 0) : 0;
      const TXA = def.params && def.params.thrAxis && def.params.thrAxis[i] ? def.params.thrAxis[i] : [CORE_MATH.cos(tlP), CORE_MATH.sin(tlP)];
      const fdir = def.refs && def.refs.noseFrame && def.refs.tailMid && def.refs.upLo && def.refs.upHi ? (() => {
        const N = def.nodes, avg = ids => [0, 1].map(k => ids.reduce((s, q) => s + N[q].p[k], 0) / ids.length);
        const n0 = avg(def.refs.noseFrame), t0 = avg(def.refs.tailMid), lo = avg(def.refs.upLo), hi = avg(def.refs.upHi);
        const la = Math.hypot(t0[0] - n0[0], t0[1] - n0[1]) || 1, lb = Math.hypot(hi[0] - lo[0], hi[1] - lo[1]) || 1;
        const dx = -(TXA[0] * (t0[0] - n0[0]) / la + TXA[1] * (hi[0] - lo[0]) / lb), dy0 = -(TXA[0] * (t0[1] - n0[1]) / la + TXA[1] * (hi[1] - lo[1]) / lb);
        const h = Math.hypot(dx, dy0) || 1;
        return [dx / h, dy0 / h, 0]; })() : ax;
      // WS-027 (the user: "changing engine tilt does not appear to change thrust direction ... the thrust arrow is in the
      // wrong direction for pushers too"): THE LINE OF ACTION IS THE TILTED ONE. `dy` is the line's offset from the CG
      // measured square to the line (the moment arm: r x dir, + above), and the nose-up moment is -dy * T - the same
      // two numbers as before on an untilted line (dir -x: the arm is the engine's height over the CG), a downthrust
      // pusher's line now passing nearer the CG as the physics already flew it (30_solver, G477: the force turned by tilt)
      const rx = e.x - cg[0], ry = e.y - cg[1];
      const dy = rx * fdir[1] - ry * fdir[0];
      const Mup = -dy * T;
      return { at: [e.x, e.y, z], dir: ax, ...(fdir !== ax ? { force: fdir } : {}), T, R: Ri, mount: e.mount || 'nose',
               side: e0.side || 0, dy, Mup, drawn: !!off, elev: Mde ? Math.abs(Mup) / Mde : null,
               ...(off && off[5] === 0 ? { skinHit: off[6] || 'the drawn skin' } : {}) };
    });
    const sumM = out.thrust.reduce((s, t) => s + t.Mup, 0), share = Mde ? Math.abs(sumM) / Mde : null;
    const t0 = out.thrust[0];
    const tt = t0 && T > 0 ? genAidThrustTail(def, S, sumM) : null;
    if (tt && tt.level !== 'pass') {
      // TAIL-vs-THRUST (USER via A0, 30 Nov): the row below judges the moment against the whole elevator at 1.3 Vs; this
      // one against what is LEFT of it once the approach is trimmed, at Vref, weighed by the tail's damping (genAidThrustTail).
      // A card it does not trip keeps the row below word for word
      const lvl = tt.level;
      const r2v = Math.round(tt.Vh * 100) / 100;
      row({ id: 'aid.thrust', group: 'power', tier: 'comm', label: 'Thrust line against the CG',
            value: r2(t0.dy), unit: 'm ' + (t0.dy >= 0 ? 'above' : 'below'), level: lvl,
            limit: 'a tail under Vh ' + GEN_AIDS.Vh[0] + ' (less elevator, less pitch damping): on a go-around at Vref the full-power ' +
                   'pitch change, weighed by ' + GEN_AIDS.Vh[0] + ' / Vh, under ' + Math.round(GEN_AIDS.thrustTail * 100) +
                   ' % of the stick left after the approach trim (warn above); fail when the stick left cannot hold full power',
            why: 'the thrust line ' + Math.abs(r2(t0.dy)) + ' m ' + (t0.dy >= 0 ? 'above' : 'below') + ' the CG: full power at ' +
                 r2(tt.Va) + ' m/s pitches the nose ' + (sumM >= 0 ? 'UP' : 'DOWN') + ' ' + Math.round(Math.abs(sumM)) + ' N m, ' +
                 Math.round(tt.frac * 100) + ' % of the stick left after the approach trim (' + r2(tt.left) + ' of the travel ' + tt.stop +
                 '); the tail volume Vh ' + r2v + (tt.Vh < GEN_AIDS.Vh[0] ? ' (under ' + GEN_AIDS.Vh[0] + ': x' + r2(tt.damp) + ', ' + Math.round(tt.eff * 100) + ' %)' : '') +
                 (lvl === 'fail' ? ': the elevator cannot hold it' : ''),
            fix: 'a bigger tail (Vh ' + r2(tt.VhFix) + ' or more), or the thrust line ' + r2(Math.abs(t0.dy) * tt.move) + ' m ' +
                 (t0.dy >= 0 ? 'lower' : 'higher') + '; a gentle throttle on the go-around in the meantime' });
    } else if (t0 && T > 0) {
      const lvl = share != null && share > 0.5 ? 'warn' : 'pass';
      row({ id: 'aid.thrust', group: 'power', tier: 'comm', label: 'Thrust line against the CG',
            value: r2(t0.dy), unit: 'm ' + (t0.dy >= 0 ? 'above' : 'below'), level: lvl,
            limit: 'the full-power pitch change under half the elevator at 1.3 Vs (warn above): the pilot must out-trim it on a go-around',
            why: 'the thrust line ' + Math.abs(r2(t0.dy)) + ' m ' + (t0.dy >= 0 ? 'above' : 'below') + ' the CG: full power pitches the nose ' +
                 (sumM >= 0 ? 'UP' : 'DOWN') + ' ' + Math.round(Math.abs(sumM)) + ' N m' + (share != null ? ' (' + Math.round(share * 100) + ' % of the elevator at 1.3 Vs)' : ''),
            fix: lvl === 'pass' ? '' : 'bring the thrust line nearer the CG: the engine ' + r2(Math.abs(t0.dy) * (1 - 0.5 / share)) + ' m ' +
                 (t0.dy >= 0 ? 'lower' : 'higher') + ', or more elevator' });
    }
  }

  // ---- THE LOADING CORNERS (the CG range) --------------------------------------------------------------------
  const env = genAidCorners(def);
  if (env) {
    const sm = x => npX != null ? (npX - x) / cBar : null;
    out.range = { fwdX: env.fwd.cgX, aftX: env.aft.cgX, fwd: env.fwd, aft: env.aft, corners: env.corners,
                  smFwd: sm(env.fwd.cgX), smAft: sm(env.aft.cgX), drawnX: cgX, emptyKg: env.emptyKg };
    // the corners' CG moves with the drawn one: the ledger's empty CG and the sheet's differ by the lattice's
    // re-gauging; the range is held to the drawn loading's own offset
    const corr = cgX - genAidCorners.drawnOf(def, env);
    if (isFinite(corr)) { out.range.fwdX += corr; out.range.aftX += corr;
      for (const c of out.range.corners) c.cgX += corr;
      out.range.smFwd = sm(out.range.fwdX); out.range.smAft = sm(out.range.aftX); }
    if (npX != null) {
      const B = typeof GEN_MARGIN_BANDS !== 'undefined' ? GEN_MARGIN_BANDS : { unstable: 0, comfy: 0.05, noseHeavy: 0.40 };
      const a = out.range.smAft, f = out.range.smFwd;
      const worstC = out.range.corners.reduce((w, c) => (c.cgX > w.cgX ? c : w), out.range.corners[0]);
      // a red corner (unstable) fails the commercial certificate; an orange one (under 5 %, or nose-heavy) is its note
      const lvl = a < B.unstable ? 'fail' : (a < B.comfy || f > B.noseHeavy) ? 'warn' : 'pass';
      row({ id: 'aid.range', group: 'balance', tier: 'comm', label: 'CG over every loading (seats x fuel)',
            value: r3(a), unit: 'MAC at the aft corner', level: lvl,
            limit: 'every corner (solo / every seat, full fuel / reserves) on the garage\'s CG colours: red (fail) under ' + B.unstable + '; orange (a note) under ' + B.comfy + ' or over ' + B.noseHeavy + '; green between',
            why: 'the CG runs ' + r2(out.range.fwdX) + ' .. ' + r2(out.range.aftX) + ' m (' + Math.round((out.range.aftX - out.range.fwdX) / cBar * 100) +
                 ' % of the chord): margin ' + Math.round(f * 100) + ' % (' + out.range.fwd.label + ') to ' + Math.round(a * 100) + ' % (' + worstC.label + ')',
            fix: lvl === 'pass' ? '' : a < B.comfy ? 'the aft corner (' + worstC.label + ') needs ' + r2((B.comfy - a) * cBar) +
                 ' m more margin: seats or tank nearer the CG, or the remedies of the static margin'
                 : 'the forward corner is nose-heavy: ' + r2((f - 0.25) * cBar) + ' m of CG aft' });
    }
  }

  // ---- TAIL VOLUMES -------------------------------------------------------------------------------------------
  {
    const t = S.tail, gm = S.geom;
    if (t && gm && gm.Sw > 0) {
      out.tails = { Vh: t.Sh > 0 ? t.Sh * t.lh / (gm.Sw * gm.cBar) : null, Vv: t.Sv > 0 ? t.Sv * t.lv / (gm.Sw * (gm.span || 1)) : null,
                    VhTyp: GEN_AIDS.Vh, VvTyp: GEN_AIDS.Vv };
      const ac = (out.lift || []).filter(l => l.kind === 'stab')[0];
      out.tails.at = ac ? [ac.x, ac.y, 0] : null;
    }
  }

  // ---- FLOATS ---------------------------------------------------------------------------------------------------
  const FL = P.floats;
  if (FL && FL.length && typeof HYDRO !== 'undefined' && HYDRO && HYDRO.makeFloat) {
    const rec = FL[0], FP = rec.P;
    const keel = def.nodes[rec.tetra[0]].p;               // the step keel (the float frame's origin)
    const stepX = keel[0], keelY = keel[1];
    const F = HYDRO.makeFloat(Object.assign({}, FP, { mLoad: 0, cgLoad: [0, 0, 0], loadI: [0, 0, 0] }));
    const rho = FP.rho || 1000;
    const pairKg = 2 * F.volDeck * rho, reserve = pairKg / Math.max(1, M);
    const hw = genAidWaterline(F, M, rho);
    const D = GEN_AIDS.stepDeg, h = Math.max(0.3, cg[1] - keelY);
    const ang = Math.atan2(stepX - cgX, h) * 180 / Math.PI;   // + = the step aft of the CG's vertical
    // the move that puts the step at the target, the floats' own mass walking with it (the H1 rule's fixpoint)
    let mF = 0;   // the float nodes' mass
    for (const n of def.nodes) if (n.tag === 'FLK' || n.tag === 'FLD') mF += n.m;
    const want = cgX + Math.tan(D[2] * Math.PI / 180) * h;
    const move = (want - stepX) / Math.max(0.2, 1 - mF / Math.max(1, M));
    const L = FP.L, track = 2 * Math.abs(keel[2]);
    const bowX = stepX - FP.xs, sternX = stepX + (L - FP.xs);
    const fusL = (S.fuselage && S.fuselage.len) || (def.params.gen && def.params.gen.drag && def.params.gen.drag.L) || null;
    const wl = hw != null ? keelY + hw : null;
    // the scale that brings the reserve to 1.8 (the hull scales as k^3 in volume)
    const kNeed = reserve < GEN_AIDS.reserve[0] ? Math.cbrt(GEN_AIDS.reserve[0] / Math.max(0.05, reserve)) : 1;
    out.floats = { stepX, keelY, z: Math.abs(keel[2]), ang, want: D, moveX: move, L, B: FP.B, H: FP.H, track, bowX, sternX,
                   waterY: wl, draft: hw, pairKg, reserve, fusL, mFloats: mF, scaleNeed: kNeed };
    const lvlS = ang < 0 ? 'fail' : (ang < D[0] || ang > D[1]) ? 'warn' : 'pass';
    row({ id: 'aid.step', group: 'water', tier: 'safe', label: 'Float step against the CG',
          value: r2(ang), unit: 'deg aft of the CG', level: lvlS,
          limit: 'the step ' + D[0] + '-' + D[1] + ' deg aft of the vertical through the CG (the floatplane rule 10-15; the frame solves 12); ahead of it the tail sinks and the aeroplane rears on the water',
          why: ang < 0 ? 'the step is ' + r2(cgX - stepX) + ' m AHEAD of the CG (' + r2(-ang) + ' deg): afloat and on the step the tail goes down and the nose rears'
                       : 'the step is ' + r2(stepX - cgX) + ' m aft of the CG (' + r2(ang) + ' deg)' + (ang < D[0] ? ': barely - afloat it sits nose-up' : ang > D[1] ? ': far - the bow is heavy on the water' : ''),
          fix: lvlS === 'pass' ? '' : 'move the floats ' + (move >= 0 ? 'aft ' : 'forward ') + r2(Math.abs(move)) + ' m (the step to ' + D[2] + ' deg)' });
    const lvlR = reserve < GEN_AIDS.reserve[0] ? 'fail' : reserve > GEN_AIDS.reserve[1] ? 'warn' : 'pass';
    row({ id: 'aid.reserve', group: 'water', tier: 'safe', label: 'Float buoyancy reserve',
          value: r2(reserve), unit: 'x gross', level: lvlR,
          limit: 'the pair displaces ' + GEN_AIDS.reserve[0] + ' x the gross to the deck (FAR 23.751: an 80 % reserve; usual 1.8-2.5); over ' + GEN_AIDS.reserve[1] + ' oversized',
          why: 'the pair displaces ' + Math.round(pairKg) + ' kg for ' + Math.round(M) + ' kg (' + r2(reserve) + ' x)' + (hw != null ? '; at gross it floats ' + r2(hw) + ' m deep of ' + r2(FP.H) + ' m' : '; at gross it sinks to the deck'),
          fix: lvlR === 'fail' ? 'floats ' + Math.round((1 - reserve / GEN_AIDS.reserve[0]) * 100) + ' % too small: scale them ' + Math.round((kNeed - 1) * 100) + ' % (length, beam and depth), or ' + Math.round(pairKg / GEN_AIDS.reserve[0] > 0 ? M - pairKg / GEN_AIDS.reserve[0] : 0) + ' kg lighter'
             : lvlR === 'warn' ? 'smaller floats would carry it: ' + Math.round((1 - Math.cbrt(2.2 / reserve)) * 100) + ' % smaller (weight and drag back)' : '' });
  }

  // ---- PROPELLER CLEARANCE -------------------------------------------------------------------------------------
  {
    const pr = out.thrust || [];
    const flapK = (S.controls && S.controls.flap && S.controls.flap.type) || 'none';
    const ftab = typeof GEN_FLAPS !== 'undefined' ? GEN_FLAPS[flapK] || {} : {};
    const fDeg = typeof GEN_FLAP_TRAVEL !== 'undefined' && GEN_FLAP_TRAVEL[flapK] != null ? GEN_FLAP_TRAVEL[flapK] : 40;
    const fc = (S.controls && S.controls.flap && S.controls.flap.chord) || 0.2;
    const ground = def.nodes.reduce((m, n) => Math.min(m, n.p[1] - (n.r || 0)), Infinity);
    // a point against a disc: its gap along the axis and its distance from the axis
    const vsDisc = (t, p) => { const a = t.dir || [-1, 0, 0], d = [p[0] - t.at[0], p[1] - t.at[1], p[2] - t.at[2]];
      const ax = d[0] * a[0] + d[1] * a[1] + d[2] * a[2];
      return { gap: Math.abs(ax), rad: Math.hypot(d[0] - ax * a[0], d[1] - ax * a[1], d[2] - ax * a[2]) }; };
    // LAZAIR-TWIN: the body against an OFF-CENTRE disc (a wing pair's): the fuselage's and the rod's lattice, the mast,
    // the tail's tip nodes - any of their nodes in the disc's swept circle. A centreline disc turns ahead of (or behind)
    // its own cowl and spinner by construction: the editor's propFitCheck reads that one against the drawn skin
    const bodyNode = n => /^(S\d+[BT][LR]|TP[BT]|KEEL[BTLR]|MST|HT[LR])$/.test(n.tag || '');
    out.prop = pr.map((t, ti) => {
      const R = t.R, c0 = t.at;
      const o2 = { at: c0, R, dir: t.dir, side: t.side, ground: null, groundLevel: null, water: null, struct: null, who: null, flapsDown: false, hit: null, drawn: t.drawn };
      if (!(FL && FL.length)) {
        // on its wheels: a tricycle sits level (the taxi attitude); a taildragger on its three points - the disc's
        // lowest point rotated about the main contact by the deck angle - and its level (tail-up) figure beside it
        o2.groundLevel = c0[1] - R - ground;
        o2.ground = o2.groundLevel;
        const nM = P.GAL != null && P.GAL >= 0 ? def.nodes[P.GAL] : null, tw = P.TW != null && P.TW >= 0 ? def.nodes[P.TW] : null;
        if (nM && tw && tw.p[0] > nM.p[0]) {
          const xM = nM.p[0], yM = nM.p[1] - (nM.r || 0);
          const th = Math.atan2((tw.p[1] - (tw.r || 0)) - yM, tw.p[0] - xM);
          o2.deckDeg = th * 180 / Math.PI;
          o2.ground = (yM + (c0[1] - yM) * CORE_MATH.cos(th) - (c0[0] - xM) * CORE_MATH.sin(th)) - R - yM;
        }
      }
      else if (out.floats && out.floats.waterY != null) o2.water = c0[1] - R - out.floats.waterY;
      // THE OTHER DISCS (LAZAIR-TWIN): two discs whose circles reach each other (side by side within the structure's
      // gap along the axis, their centres nearer than the two radii) - the blades meet
      for (let tj = 0; tj < pr.length; tj++) {
        if (tj === ti) continue;
        const q = vsDisc(t, pr[tj].at), over = q.rad - (R + pr[tj].R);
        if (q.gap < 2 * GEN_AIDS.propStruct && over < 0 && (o2.discOver == null || over < o2.discOver)) { o2.discOver = over; o2.discWith = tj; }
      }
      if (!t.drawn) return o2;          // the structure: only against the disc the editor drew
      // the structure in the disc's swept circle: each wing / stab strip's trailing edge (flaps down where it has one)
      // and its leading edge, the gap ALONG the axis from the disc's plane
      let best = Infinity;
      for (const st of def.strips) {
        if (st.kind !== 'wing' && st.kind !== 'stab') continue;
        const q = genAidStripPt(def, st), c = st.chord || 1;
        const pts = [['LE', [q[0] - 0.25 * c, q[1], q[2]]], ['TE', [q[0] + 0.75 * c, q[1], q[2]]]];
        if (st.kind === 'wing' && st.flap && flapK !== 'none') {
          const d = fDeg * Math.PI / 180, hx = q[0] + (0.75 - fc) * c, fcl = fc * c;
          const sl = (ftab.slide || 0) * fcl, dr = (ftab.drop || 0) * fcl;
          pts.push(['flap', [hx + sl + fcl * CORE_MATH.cos(d), q[1] - dr - fcl * CORE_MATH.sin(d), q[2]]]);
        }
        for (const [nm, p] of pts) {
          const q2 = vsDisc(t, p);
          if (q2.rad > R) continue;
          if (q2.gap < best) { best = q2.gap; o2.who = st.kind === 'stab' ? 'the stabiliser' : nm === 'flap' ? 'the flap, down ' + fDeg + ' deg' : nm === 'TE' ? 'the wing\'s trailing edge' : 'the wing\'s leading edge'; o2.flapsDown = nm === 'flap'; o2.hit = p; }
        }
      }
      if (Math.abs(c0[2]) > 0.1) {
        let bodyIn = 0;
        for (const n of def.nodes) {
          if (!bodyNode(n)) continue;
          const q2 = vsDisc(t, n.p);
          if (q2.rad > R) continue;
          if (q2.gap < GEN_AIDS.propStruct) bodyIn = Math.max(bodyIn, R - q2.rad);
          if (q2.gap < best) { best = q2.gap; o2.who = n.tag === 'MST' ? 'the wing\'s mast' : /^HT/.test(n.tag) ? 'the tail' : 'the fuselage'; o2.flapsDown = false; o2.hit = n.p.slice(); }
        }
        // how far out the disc must go to clear the body by the structure's gap (its lateral station)
        if (bodyIn > 0) o2.bodyOut = bodyIn + GEN_AIDS.propStruct;
      }
      o2.struct = isFinite(best) ? best : null;
      // THE DRAWN SKIN (LAZAIR-TWIN): the editor's own fit of this disc against the body's and the wing's drawn surfaces
      // (propFitCheck - a cowl, a pod, a rod the lattice's nodes do not stand for): a hit there is a strike, said in its words
      if (t.skinHit) { o2.struct = 0; o2.who = t.skinHit.replace(/^through /, '').replace(/ \(.*$/, ''); o2.skinHit = t.skinHit; o2.flapsDown = false; }
      return o2;
    });
    // EVERY DISC IS JUDGED (LAZAIR-TWIN: the row read disc 0 alone); the row says the worst one's case, naming its side
    const R2c = v => Math.ceil(v * 100 - 1e-9) / 100;
    const sideName = p => p.side < 0 ? 'the starboard disc' : p.side > 0 ? 'the port disc' : 'the disc';   // (+z is port: G209)
    const cm = v => Math.round(v * 100) + ' cm';
    const judge = p => {
      const gV = p.ground != null ? p.ground : p.water, gLim = p.ground != null ? GEN_AIDS.propGround : GEN_AIDS.propWater;
      let lvlG = gV == null ? 'pass' : gV < 0 ? 'fail' : gV < gLim ? 'warn' : 'pass';
      // a taildragger lifted level (the tail-up run, FAR 23.925's 'level' attitude) is a warning, never more: how far
      // the tail is raised is the pilot's
      if (lvlG === 'pass' && p.deckDeg != null && p.groundLevel != null && p.groundLevel < GEN_AIDS.propGround) lvlG = 'warn';
      const lvlS = p.struct == null ? 'pass' : p.struct < GEN_AIDS.propStruct ? 'fail' : p.struct < 2 * GEN_AIDS.propStruct ? 'warn' : 'pass';
      const lvlD = p.discOver != null ? 'fail' : 'pass';
      const L3 = [lvlG, lvlS, lvlD], lvl = L3.includes('fail') ? 'fail' : L3.includes('warn') ? 'warn' : 'pass';
      return { gV, gLim, lvlG, lvlS, lvlD, lvl, value: Math.min(gV != null ? gV : 9, p.struct != null ? p.struct : 9, p.discOver != null ? p.discOver : 9) };
    };
    const J = out.prop.map(judge), RANK = { fail: 2, warn: 1, pass: 0 };
    for (let i = 0; i < out.prop.length; i++) out.prop[i].level = J[i].lvl;
    let wi = 0;
    for (let i = 1; i < J.length; i++) if (RANK[J[i].lvl] > RANK[J[wi].lvl] || (RANK[J[i].lvl] === RANK[J[wi].lvl] && J[i].value < J[wi].value)) wi = i;
    const p0 = out.prop[wi], j0 = J[wi];
    if (p0) {
      const { gV, gLim, lvlG, lvlS, lvlD, lvl } = j0;
      const many = out.prop.length > 1, who = many ? sideName(p0) : 'the disc';
      const parts = [];
      if (gV != null) parts.push(r2(gV) + ' m over the ' + (p0.ground != null ? 'ground' + (p0.deckDeg != null ? ' on its three points (' + r2(p0.groundLevel) + ' m tail up, level)' : '') : 'water at gross'));
      if (p0.struct != null) parts.push(r2(p0.struct) + ' m from ' + p0.who);
      if (p0.discOver != null) parts.push('its blades ' + cm(-p0.discOver) + ' into ' + sideName(out.prop[p0.discWith]) + '\'s circle');
      const fixes = [];
      if (lvlD !== 'pass') {
        // the pair's lateral stations apart by the two radii and the gap: each nacelle out by half the shortfall
        const o = out.prop[p0.discWith], need = R2c(p0.R + o.R + GEN_AIDS.propStruct), now = Math.abs(p0.at[2] - o.at[2]);
        fixes.push('the discs ' + need + ' m apart centre to centre (now ' + r2(now) + ' m): each nacelle ' + cm((need - now) / 2 + 0.005) + ' further out, or a smaller propeller');
      }
      if (lvlS !== 'pass' && p0.skinHit) fixes.push(who + ' ' + p0.skinHit + ' as drawn: the engine moved clear of it, or a smaller propeller');
      else if (lvlS !== 'pass') fixes.push(p0.bodyOut != null && /fuselage|mast|tail/.test(p0.who)
        ? who + ' ' + cm(p0.bodyOut + 0.005) + ' further out from ' + p0.who + ' (the nacelles\' station), or a smaller propeller'
        : who + ' ' + cm(2 * GEN_AIDS.propStruct - p0.struct + 0.005) + ' further from ' + p0.who + ' (the engine aft, a smaller disc, or shorter flaps)');
      if (lvlG !== 'pass') fixes.push('raise ' + who + ' ' + cm(gLim - Math.min(gV, p0.groundLevel != null ? p0.groundLevel : gV) + 0.005) + ' (or a smaller propeller, or longer legs)');
      row({ id: 'aid.prop', group: 'power', tier: 'safe', label: 'Propeller clearance (ground / water / structure, flaps down)',
            value: r2(j0.value), unit: 'm', level: lvl,
            limit: 'the disc ' + GEN_AIDS.propGround + ' m over the ground (FAR 23.925), ' + GEN_AIDS.propWater + ' m over the water at gross (the spray), ' +
                   GEN_AIDS.propStruct + ' m from any structure in its circle, the flaps fully down (warn under ' + 2 * GEN_AIDS.propStruct + ' m: the blades flex, the mount and the wing move)' +
                   (many ? '; every disc, and no two discs\' circles meeting' : ''),
            why: (parts.length ? (many ? who + ' (the worst of ' + out.prop.length + ')' : 'the disc') + ' is ' + parts.join(', ') : 'nothing in the disc\'s circle') + (p0.drawn ? '' : ' (the structure is measured against the drawn disc: the editor\'s)'),
            fix: lvl === 'pass' ? '' : fixes.join('; ') });
    }
  }

  // ---- GROUND STANCE (wheels) --------------------------------------------------------------------------------
  if (!(FL && FL.length) && P.GAL != null && P.GAL >= 0) {
    const nM = def.nodes[P.GAL], yG = nM.p[1] - (nM.r || 0);
    const xM = nM.p[0], h = Math.max(0.2, cg[1] - yG);
    const tw = P.TW != null && P.TW >= 0 ? def.nodes[P.TW] : null;
    // LAZAIR-TWIN (24 Nov, the user: "The Lazair actually sits on its tail at rest, the front wheel is there for braking"):
    // A NOSE WHEEL WITH TAIL CONTACTS BEHIND THE CG IS A BUMPER. A tricycle that carries extra wheels aft (refs.xw: the V
    // tips' 'extra' wheels) and its CG behind the mains rests on the mains and those tips, its nose wheel off the ground:
    // pitched about the mains until the tips touch, the nose wheel's contact stands over the ground. It is judged as the
    // taildragger it is (the mains ahead of the CG), the nose wheel named a bumper. Every other build: the lines below
    const XWn = def.refs && Array.isArray(def.refs.xw) && def.refs.xw.length ? def.nodes[def.refs.xw[0]] : null;
    let bumper = null;
    if (tw && XWn && tw.p[0] < xM && XWn.p[0] > xM && cgX > xM) {
      const yT = XWn.p[1] - (XWn.r || 0), th = Math.atan2(yT - yG, XWn.p[0] - xM);
      const yN = yG + ((tw.p[1] - (tw.r || 0)) - yG) * CORE_MATH.cos(th) - (tw.p[0] - xM) * CORE_MATH.sin(th);
      if (yN - yG > 0) bumper = { gap: yN - yG, deckDeg: th * 180 / Math.PI, tailX: XWn.p[0] };
    }
    const trike = !!(tw && tw.p[0] < xM) && !bumper;
    const ang = Math.atan2(trike ? xM - cgX : cgX - xM, h) * 180 / Math.PI;   // + = the right side of the CG
    const share = bumper ? null : tw ? (trike ? (xM - cgX) / Math.max(0.1, xM - tw.p[0]) : (xM - cgX) / Math.max(0.1, xM - tw.p[0])) : null;
    out.stance = { trike, mainX: xM, groundY: yG, tailX: bumper ? bumper.tailX : tw ? tw.p[0] : null, ang, share: share != null ? Math.abs(share) : null,
                   want: trike ? GEN_AIDS.tipBack : GEN_AIDS.tailDragger, ...(bumper ? { bumper } : {}) };
    const W = out.stance.want, sh2 = out.stance.share;
    // (a bumper's nose wheel stops the nose-over the taildragger's lower bound guards: under it is no warning there)
    const lvl = ang < 0 ? 'fail' : ((ang < W[0] && !bumper) || ang > W[1]) ? 'warn'
      : trike && sh2 != null && (sh2 < GEN_AIDS.noseShare[0] || sh2 > GEN_AIDS.noseShare[1]) ? 'warn' : 'pass';
    const moveM = Math.tan(W[0] * Math.PI / 180) * h - (trike ? xM - cgX : cgX - xM);
    row({ id: 'aid.stance', group: 'ground', tier: 'comm', label: trike ? 'Ground stance: tip-back angle and nose wheel share' : 'Ground stance: the mains ahead of the CG',
          value: r2(ang), unit: 'deg', level: lvl,
          limit: trike ? 'the mains ' + W[0] + '-' + W[1] + ' deg behind the CG\'s vertical (it sits on its tail when loaded aft under ' + W[0] + '), the nose wheel ' + Math.round(GEN_AIDS.noseShare[0] * 100) + '-' + Math.round(GEN_AIDS.noseShare[1] * 100) + ' % of the weight'
                       : 'the mains ' + W[0] + '-' + W[1] + ' deg ahead of the CG\'s vertical (nose-over under ' + W[0] + ', a heavy tail over ' + W[1] + ')',
          why: (trike ? 'tip-back ' : 'the mains ') + r2(ang) + ' deg' + (sh2 != null && trike ? ', nose wheel ' + Math.round(sh2 * 100) + ' %' : '') +
               (bumper ? '; it rests on the mains and the tail\'s tip wheels, ' + r2(-bumper.deckDeg) + ' deg tail-down, the nose wheel a bumper ' + Math.round(bumper.gap * 100) + ' cm off the ground' : ''),
          fix: lvl === 'pass' ? '' : ang < W[0] ? 'the mains ' + r2(Math.abs(moveM)) + ' m ' + (trike ? 'aft' : 'forward') : ang > W[1] ? 'the mains a little ' + (trike ? 'forward' : 'aft') : 'the mains ' + (sh2 < GEN_AIDS.noseShare[0] ? 'forward' : 'aft') + ' to share the weight' });
  }
  // ---- ENGINE COOLING (ENGINE-COOLING, 12 Nov; the user via A0: "the cooling requirements will need to be part of the
  // CERTIFICATE ... if something fails for it, it should be CLEAR") -----------------------------------------------------
  for (const r of genCoolRows(def)) row(r);
  // ---- THE SIMULATION CAN STEP IT (WS-092, the user 29 Nov: "our certification misses something here") ------------
  // A member whose spring or damper is not a number makes the substep count not a number, and the flight then runs no
  // substeps at all: frozen, no thrust, no fault, every flown test waiting for a settle that never comes (the Chinook
  // STOL's strokeless tail oleo). The design check says so first, by member.
  {
    const sub = (def.params || {}).substeps, bad = [];
    for (const b of def.beams || []) if (!isFinite(b.k) || !isFinite(b.c) || !(b.k >= 0)) bad.push(b);
    for (const n of def.nodes || []) if (!isFinite(n.m) || !(n.m >= 0)) bad.push({ node: n });
    const okSub = isFinite(sub) && sub > 0;
    const nm = b => b.node ? 'node ' + (b.node.tag || '?') : ((def.nodes[b.a] || {}).tag || b.a) + '-' + ((def.nodes[b.b] || {}).tag || b.b);
    row({ id: 'aid.sim', group: 'structure', tier: 'safe', label: 'The simulation can step this build',
          value: okSub ? sub : String(sub), unit: 'substeps', level: okSub && !bad.length ? 'pass' : 'fail',
          limit: 'every member\'s spring and damper a number, the substep count a whole number above 0',
          why: okSub && !bad.length ? sub + ' substeps per frame' :
               (bad.length ? bad.length + ' member(s) not a number: ' + bad.slice(0, 4).map(nm).join(', ') + (bad.length > 4 ? ', ...' : '') : '') +
               (okSub ? '' : (bad.length ? '; ' : '') + 'the substep count is ' + sub + ': the flight would stand still'),
          fix: okSub && !bad.length ? '' : 'a bug in the build, not the design: report it with the card' });
  }
  // ---- THE ENGINE MOUNT IS BRACED ALONG THE THRUST LINE (WS-068, the user 29 Nov: "our certification misses something
  // here"). An engine node held by members that all run across the line of flight is a mechanism along it: the user's
  // Chinook, its engine moved to stand over the frame it is bolted to, held fore-aft by 0.8 % of its bearers' stiffness,
  // 168 mm forward at full power, and rocked 30 cm against the cabin taxiing. Per engine node, the members to the airframe
  // (not the engine's own ties - its pair, its CG node; a nose mount's MNT ring IS the airframe side): the share of their stiffness along each design axis (sum k (d.a)^2 / sum k). Under
  // GEN_AIDS.mountShare fore-aft - the axis the thrust loads - it fails. (Up-down is reported, not judged: a wing
  // nacelle's bearers lie in the wing's plane, 0.2-2.5 % up-down across the fleet's wing twins, none rocks.)
  {
    const E = (def.refs && def.refs.engine) || [], own = new Set(E);
    def.nodes.forEach((n, i) => { if (/^(ENG|CGE)/.test(n.tag || '')) own.add(i); });
    let worst = null;
    for (const e of E) {
      const sh = [0, 0, 0]; let kt = 0;
      for (const b of def.beams || []) {
        if (b.a !== e && b.b !== e) continue;
        const o = b.a === e ? b.b : b.a; if (own.has(o)) continue;
        const pa = def.nodes[e].p, pb = def.nodes[o].p, d = [pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]];
        const L = Math.hypot(d[0], d[1], d[2]) || 1, k = isFinite(b.k) ? b.k : 0;
        for (let a = 0; a < 3; a++) sh[a] += k * (d[a] / L) * (d[a] / L);
        kt += k;
      }
      if (!(kt > 0)) continue;
      const s = sh.map(v => v / kt), m = s[0];
      if (!worst || m < worst.m) worst = { m, tag: def.nodes[e].tag, s };
    }
    if (worst) {
      const AX = ['fore-aft', 'up-down', 'sideways'], lim = GEN_AIDS.mountShare, ok = worst.m >= lim;
      row({ id: 'aid.mount', group: 'power', tier: 'safe', label: 'Engine mount braced along the thrust line',
            value: Math.round(worst.m * 1000) / 10, unit: '% of the bearers\' stiffness fore-aft', level: ok ? 'pass' : 'fail',
            limit: 'at least ' + Math.round(lim * 100) + ' % of the mount\'s stiffness fore-aft, along the thrust',
            why: worst.tag + ': ' + worst.s.map((v, a) => AX[a] + ' ' + Math.round(v * 1000) / 10 + ' %').join(', '),
            fix: ok ? '' : 'the bearers all run across the line of flight: move the engine off the frame it sits over, fore or aft, so they lean along it' });
    }
  }
  return out;
}
// the drawn loading's CG by the same ledger arithmetic (the corners' reference)
genAidCorners.drawnOf = (def, env) => {
  const L = def.parts.ledger; let m = 0, mx = 0;
  for (const k in L) { const e = L[k]; if (!e || !(e.mass > 0) || e.mx == null) continue; m += e.mass; mx += e.mx; }
  return m > 0 ? mx / m : NaN;
};

// ============================================================
// THE KEY ISSUES (DESIGN-AIDS part 2; the user: "a failed certification should be crystal clear on what fails and what
// to do, without the need of scrolling through its full report. Only a number of key issues with remedial
// suggestions"). genKeyIssues(def, sh, aids, opts) -> [{ id, tier, level, title, what, remedy, row }] - the 3-5 rows
// that matter most, worst first (a safe-to-fly fail, then a safe-to-fly warning - a PROPOSED safe check is a warning
// until the user rules -, then the commercial tier's), each in plain words with its number and limit, and its remedy
// SIZED FROM THE MODEL: for the pitch rows the aeroplane is REBUILT with the wing 0.1 m aft and with the stabiliser
// 10 % bigger (buildGen + the shakedown's own two-probe neutral point, genAidBalance), and the margin's slope on each
// lever gives the move that reaches the garage's green (GEN_MARGIN_BANDS.comfy); the CG lever is the arithmetic of the
// ledger. The other rows carry their own sized fix (the design check's and the aids'). opts.spec: the spec to nudge
// (the joined one the page builds from; def.spec by default); opts.levers === false skips the rebuilds; opts.lv: the
// levers measured elsewhere (the bench's thread: bench_worker.js 'levers', genAidLevers there).
// ============================================================
function genAidBalance(def) {
  const sim = makeSim(def, null);
  sim.reset(0);
  const W = sim.totalM * 9.81, V = def.params.ap.VCruise;
  const a = genAlphaForLift(sim, V, W, 0.85 * genStallAngle(def));
  const r0 = genProbeAt(sim, V, a), r1 = genProbeAt(sim, V, a + 0.02);
  const np = -((r1.pitchUp - r0.pitchUp) / 0.02) / Math.max(1e-6, (r1.Fy - r0.Fy) / 0.02);
  const g = def.params.gen || {};
  const cBar = g.cBar || 1;
  return { cgX: r0.cg[0], npX: r0.cg[0] + np, sm: np / cBar, cBar, mass: sim.totalM };
}
function genAidLevers(def, sh, spec) {
  const base = spec || def.spec;
  const S0 = JSON.parse(JSON.stringify(base));
  const at = mut => { const S = JSON.parse(JSON.stringify(S0)); mut(S); try { return genAidBalance(buildGen(S)); } catch (e) { return null; } };
  const b0 = at(() => {});
  const w = at(S => { for (const wg of S.wings || []) if (wg && typeof wg.xLE === 'number') wg.xLE += 0.1; });
  // the stabiliser 10 % bigger: its area and, where the join measured them, its span and chord (the strips are built off
  // those - the area alone would leave the drawn tail as it was)
  const t = at(S => { const T = S.tail; if (!T) return; const k = Math.sqrt(1.1);
    if (T.Sh > 0) T.Sh *= 1.1; if (T.hSpan > 0) T.hSpan *= k; if (T.hChord > 0) T.hChord *= k; });
  if (!b0) return null;
  return { base: b0, wingPerM: w ? (w.sm - b0.sm) / 0.1 : null, stabPer10: t ? t.sm - b0.sm : null,
           cgPerM: -1 / b0.cBar, mass: b0.mass };
}
function genKeyIssues(def, sh, aids, opts) {
  const o = opts || {};
  const r2 = v => Math.round(v * 100) / 100;
  const rows = [].concat((sh && sh.design && sh.design.rows) || [], (aids && aids.rows) || [])
    .map(r => Object.assign({}, r, { tier: r.tier || genCertTierOf(r.id) }));
  // the static margin row speaks for the short period ("see the static margin"): one issue
  const bad = rows.filter(r => r.level !== 'pass');
  const keep = bad.filter(r => !(r.id === 'pitch.short' && bad.some(x => x.id === 'pitch.sm')));
  const rank = r => (r.tier === 'safe' ? 0 : 4) + (r.level === 'fail' ? (r.proposed ? 1 : 0) : 2);
  keep.sort((a, b) => rank(a) - rank(b));
  // the margin's levers, measured once, when a pitch row is among the issues
  let LV = null;
  const pitchIds = ['pitch.sm', 'aid.range', 'pitch.short'];
  const B = typeof GEN_MARGIN_BANDS !== 'undefined' ? GEN_MARGIN_BANDS : { comfy: 0.05 };
  const out = [];
  for (const r of keep) {
    if (out.length >= (o.max || 5)) break;
    let remedy = r.fix || '';
    const isPitch = pitchIds.indexOf(r.id) >= 0 && (sh || aids);
    if (isPitch && (o.lv || o.levers !== false)) {
      if (!LV) LV = o.lv || genAidLevers(def, sh, o.spec) || {};
      const smNow = r.id === 'aid.range' && aids && aids.range ? aids.range.smAft
        : r.id === 'pitch.sm' && typeof r.value === 'number' ? r.value
        : sh && isFinite(sh.staticMargin) ? sh.staticMargin : null;
      if (smNow != null && smNow < B.comfy) {
        const need = B.comfy - smNow, opt = [];
        if (LV.wingPerM > 0.01) { const d = need / LV.wingPerM; opt.push('move the wing aft ~' + r2(d) + ' m'); }
        if (LV.stabPer10 > 0.001) { const pc = Math.round(need / LV.stabPer10 * 10); opt.push(pc <= 150 ? 'grow the stabiliser ~' + pc + ' %' : 'the stabiliser alone cannot (it would take +' + pc + ' %)'); }
        if (LV.mass > 0 && LV.cgPerM) { const kgm = need / -LV.cgPerM * LV.mass; opt.push('move ~' + Math.round(kgm / 2) + ' kg forward 2 m (or ' + r2(need * (aids ? aids.cBar : 1)) + ' m of CG)'); }
        if (opt.length) remedy = opt.join(', or ') + ' - to a margin of ' + Math.round(B.comfy * 100) + ' %';
      }
    }
    // the margin rows in the plain words the posts use (genMarginBand: "unstable in pitch"), number and limit first
    let what = r.why;
    if (r.id === 'pitch.sm' && typeof r.value === 'number') {
      const bd = typeof genMarginBand === 'function' ? genMarginBand(r.value) : null;
      what = (bd ? bd.title : 'static margin') + ': margin ' + Math.round(r.value * 100) + ' %, needs +' + Math.round(B.comfy * 100) + ' % or more' +
             (bd && bd.why ? ' - ' + bd.why : '');
    } else if (r.id === 'aid.range' && aids && aids.range) {
      what = 'over the loadings the margin runs ' + Math.round(aids.range.smFwd * 100) + ' to ' + Math.round(aids.range.smAft * 100) + ' % (the worst: ' +
             aids.range.aft.label + '); every loading needs +' + Math.round(B.comfy * 100) + ' % or more';
    }
    out.push({ id: r.id, tier: r.tier, level: r.level, proposed: !!r.proposed, title: r.label,
               what, value: r.value, unit: r.unit, limit: r.limit, remedy, levers: isPitch ? LV : null });
  }
  return out;
}

// the editor's engine record (CAGE_ENG: units[i].at, the mount, and .propAt, the drawn hub, both in the join's model
// frame - x aft of the firewall is -z there, y up) -> the disc's offset from each engine station, design frame, and (LAZAIR-TWIN) the DRAWN
// disc: its radius (the blade the editor built, u.prop.R: the cowl page's propD) and the editor's own fit of it against the
// drawn skin and wing (u.propFit, _cage_eng propFitCheck: 1 clear, 0 a hit, -1 not measured) and its words -
// [dx, dy, R, fit, why]. Readers of [dx, dy] read what they always read
function genAidPropOff(CE) {
  const U = CE && Array.isArray(CE.units) ? CE.units : null;
  if (!U || !U.length) return null;
  // [dx, dy] the hub off the mount; PROP-CHECK: + [ax, ay], the shaft's direction in the design frame (x aft: -z there)
  // (null, null where the unit has none); LAZAIR-TWIN: + [R, fit, why], the drawn disc's radius and the editor's fit
  return U.map(u => (u && u.at && u.propAt) ? [-(u.propAt[2] - u.at[2]), u.propAt[1] - u.at[1]]
    .concat(Array.isArray(u.propAxis) ? [-u.propAxis[2], u.propAxis[1]] : [null, null])
    .concat([u.prop && u.prop.R > 0 ? u.prop.R : 0, u.propFit ? (u.propFit.ok ? 1 : 0) : -1,
             u.propFit && !u.propFit.ok && Array.isArray(u.propFit.why) ? u.propFit.why.join(', ') : '']) : null);
}
