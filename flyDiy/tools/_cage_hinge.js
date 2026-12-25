// CAGE HINGE LAYER (G238/G239) — THE HARDWARE, ON THE LIVE AEROPLANE.
//
// The second piece of the hinge arc and the one you can see. `GEN_HINGE_KIT`
// (60_gen_spec.js) says what each control surface needs and what each thing
// serves; `_hinge_gen.js` draws the shapes; this finds the surfaces, works out
// where the hardware goes on THIS aeroplane, and hangs it on them.
//
// The audit this answers (futureDesigns/HINGES-ACTUATORS-2026-09-10.md) found
// the aeroplane had no hinge and no actuator geometry anywhere: every control
// surface was a slab that turned about an invisible line, and two fittings —
// the aileron bellcrank cover and the tail inspection ring — were covering
// mechanisms that had never been built.
//
// ---------------------------------------------------------------------------
// WHICH BAG A TRIANGLE GOES IN IS THE WHOLE ANIMATION.
//
// The layer keeps two sets of bags: one for what stays with the airframe, and
// one PER SURFACE for what turns with it. The moving mesh is then handed to
// the surface's own drawn object (`edSurf_ailR` and friends) with
// Object3D.attach, which preserves its world placement and computes the local
// transform — so it inherits the fin group's scale, the explode offset, and,
// once the join has baked it, the surface's own hinge rotation in the flown
// model. Nothing in app.js has to know that a horn exists.
//
// THE ONE EXCEPTION IS THE LINK. A pushrod runs from a bellcrank inside the
// wing to a horn on the aileron: one end is airframe, the other moves. It is
// published as a two-end MEMBER — G179.2's contract, which already flies every
// lift strut and every bracing wire — with the surface that moves its far end
// named on it, and the join and app.js do the rest.
//
// ---------------------------------------------------------------------------
// UNITS. Everything here is in SCENE METRES. The wing layer publishes its
// surfaces already converted (CAGE_WING.surfs); the fin and the stab publish
// theirs in their own sheet coordinates, which this multiplies by FS exactly
// as the join does. The group is NOT scaled — the hardware is metric and does
// not grow with planeScale, the gear layer's rule.
'use strict';
(() => {

const PAGE = window.CAGE_PAGE || (window.CAGE_PAGE = {});
const CG2 = window.CAGE2, K = window.GEAR_KIT, HG = window.HINGE_GEN;
const FIN = window.FIN_GEN;
const revolve = K && K.revolve;
if (!K || !HG) { console.error('cage hinge layer: _gear_kit / _hinge_gen first'); return; }

const V = {
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  crs: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2],
                  a[0] * b[1] - a[1] * b[0]],
  nrm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1;
              return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t,
                      a[2] + (b[2] - a[2]) * t],
  len: a => Math.hypot(a[0], a[1], a[2]),
};

// ---- parameters -----------------------------------------------------------
// The trunk's four headings (SLIDER-TRUNK-2026-09-03): what is fitted, what
// TYPE and how many, where it sits, how big it is. A hinge is not a thing a
// builder positions along the aeroplane — it is on the hinge line, which the
// surface decides — so `position` here means the INSET from the surface's
// ends and where along the span the horn stands, which are the two placements
// a real builder actually chooses.
const hgDef = {
  hgOn: 1, hgFamily: 0, hgCount: 0, hgOut: 0.06,
  hgOutSt: 0,                                // C172-CLIP part 2: the elevators' own end inset, 0 = hgOut (CAGE_DEFAULT_ABSENT)
  hgHorn: 1, hgHornAt: 0, hgHornLen: 0.085, hgSize: 1,
  hgFair: 0, hgLink: 1, hgDetail: 1,
  hgDoor: 1, hgDoorEdge: 0,                  // G310: the cabin doors' hinges (0 forward, 1 top, 2 aft, 3 bottom, 4 top + bottom - G1105)
  // PILLAR-ANCHORS (3 Nov, the user's call): THE DOOR STOP, degrees - how far the doors open, what the door-swing
  // check sweeps to (CAGE_DEFAULT_ABSENT: not written at 75)
  doorStop: 75,
  hgDrOff: 0, hgDrTilt: 0, hgDrSlide: 0, hgDrInset: 0,   // DOOR-HINGES: the doors' one axis, tweaked (0 each = the fitted line)
  hgFinish: -1,                              // T2.3 (51): 0 as the fuselage, 1 bare steel, 2 the finish tab's own; -1 = read off the finish tab once
};
const FAM = ['as built', 'strap', 'piano', 'bracket'];
PAGE.defaults = Object.assign(hgDef, PAGE.defaults || {});

const GROUP = ['13 · control hardware', [
  ['hgOn', 'hinges & horns', 0, 1, 1, ['off', 'on']],
  ['type', [
    ['hgFamily', 'hinge type', 0, 3, 1, FAM],
    ['hgCount', 'hinges per surface', 0, 6, 1],
  ], { when: P => +P.hgOn }],
  ['position', [
    ['hgOut', 'end inset (of the span)', 0.01, 0.20, 0.005],
    ['hgOutSt', 'elevator end inset (0 = as the others)', 0, 0.20, 0.005],
    ['hgHornAt', 'horn station (± along the span)', -0.30, 0.30, 0.01,
     { when: P => +P.hgOn && +P.hgHorn }],
  ], { when: P => +P.hgOn }],
  ['size', [
    ['hgHornLen', 'horn reach (m)', 0.03, 0.20, 0.005,
     { when: P => +P.hgOn && +P.hgHorn }],
    ['hgSize', 'hardware size ×', 0.6, 1.8, 0.05],
  ], { when: P => +P.hgOn }],
  ['linkage', [
    ['hgHorn', 'control horns', 0, 1, 1, ['off', 'on']],
    ['hgLink', 'pushrods & cables', 0, 1, 1, ['off', 'on'],
     { when: P => +P.hgOn && +P.hgHorn }],
  ], { when: P => +P.hgOn }],
  ['fairings', [
    ['hgFair', 'hinge fairings', 0, 1, 1, ['off', 'on']],
  ], { when: P => +P.hgOn }],
  // G310: THE DOORS HANG ON SOMETHING. A door had no hinge edge, no hardware
  // — a cut panel with a seal (the hinges audit's own inventory). Its edges
  // come off the built sheet (CAGE2.cageDoorEdges); the builder chooses the
  // edge it swings on and the piano runs go there, shut.
  ['doors', [
    ['hgDoor', 'door hinges', 0, 1, 1, ['off', 'on']],
    ['hgDoorEdge', 'hinge edge', 0, 4, 1, ['forward', 'top', 'aft', 'bottom', 'top + bottom'],
     { when: P => +P.hgOn && +P.hgDoor }],
    // PILLAR-ANCHORS: how far the doors open (the door-swing check sweeps to it; a red under 20 mm fails the
    // commercial certificate's "Doors open fully" row, DESIGN-AIDS aid.doors)
    ['doorStop', 'door stop', 45, 120, 5, { when: P => +P.hgOn && +P.hgDoor, dim: '°' }],
    // DOOR-HINGES (2026-10-27): every hinge of a door on ONE axis, fitted to
    // the straight part of the chosen edge; these move that axis. Display
    // hardware: bench.js / 76_procure.js keep them out of every certificate
    // fingerprint (BENCH_STATE_ROWS / PROCURE_STATE_ROWS, `hgDr*`)
    ['hgDrOff', 'axis offset into the door (m)', -0.03, 0.12, 0.005,
     { when: P => +P.hgOn && +P.hgDoor }],
    ['hgDrTilt', 'axis tilt (deg, 0 = the straight part)', -25, 25, 0.5,
     { when: P => +P.hgOn && +P.hgDoor }],
    ['hgDrSlide', 'hinges slide along the axis (m)', -0.20, 0.20, 0.005,
     { when: P => +P.hgOn && +P.hgDoor }],
    ['hgDrInset', 'ends inset (of the axis; 0 = auto)', 0, 0.45, 0.01,
     { when: P => +P.hgOn && +P.hgDoor }],
  ], { when: P => +P.hgOn }],
  // T2.3 (51): THE FINISH, on the layer's own rows. The hardware's section
  // (ctlHinge) is a soft pin in the finish table — steel until the fuselage
  // picks a finish, then the fuselage's (2026-09-13). The row names the
  // three states a builder means: 'as the fuselage' (that rule, every build
  // before), 'bare steel' (cadmium-plated whatever the fuselage wears), and
  // 'own' (the finish tab's pick on the hinges, which flips this row itself)
  ['finish', [
    ['hgFinish', 'finish', 0, 2, 1, ['as the fuselage', 'bare steel', 'own (finish tab)']],
  ], { when: P => +P.hgOn }],
  ['detail', [
    ['hgDetail', 'detail ×', 0.4, 2.0, 0.1],
  ], { when: P => +P.hgOn }],
], 'open'];
(PAGE.groupsOverride || (PAGE.groups = PAGE.groups || [])).push(GROUP);

// ---- the surfaces this aeroplane has --------------------------------------
// Each record is what a hinge needs and nothing else: the LINE it turns
// about, the nose radius the cove was built to, the two directions of the
// section at that line, and the drawn object the moving half belongs to.
// WHICH PART THE FIXED HALF IS BOLTED TO (G300, the fitment study P1): a
// rudder's fixed straps, pins and fairings are on its FIN, an elevator's on
// its STAB — and on twin booms those are parts of their own that ride the
// boom's tail (G267.2), so hardware left in the static merge parted from the
// fin under flex (measured by GATE CLIP: 6-14 mm at a ±40 mm anchor throw).
// A wing surface's fixed half is on the wing skin, which is the static
// merge's own binding — null. The name is the join's part `src`; a build
// with no such part (a single boom) keeps the hardware static, as it was.
function hostOf(key) {
  const k = key.replace(/2$/, '');
  if (k === 'rud') return 'edFinSkin' + (key.endsWith('2') ? '2' : '');
  if (k === 'elevR') return 'edStabSkinR';
  if (k === 'elevL') return 'edStabSkinL';
  return null;
}

if (typeof window !== 'undefined') window.CAGE_HINGE_HOST = hostOf;   // GATE HINGE reads it

function surfaceList(scene, P, FS, mesh) {
  const out = [];
  const objOf = {};
  scene.traverse(o => {
    if (o.name && o.name.lastIndexOf('edSurf_', 0) === 0)
      objOf[o.name.slice(7)] = o;
  });

  // THE WING'S, already in scene metres (the wing layer converts them: it is
  // the only thing that holds the generator's rest frame)
  const WG = window.CAGE_WING;
  for (const s of (WG && WG.surfs) || []) {
    const nm = s.name;
    if (!objOf[nm] || s.kind === 'brk') continue;   // (AIRBRAKES: a plate slides on its box's parallelogram - no hinge to hang)
    out.push({ key: nm, kind: s.kind, obj: objOf[nm], host: hostOf(nm),
               A: s.line[0], B: s.line[1], r: s.r,
               aft: s.aft, face: V.mul(s.up, -1),      // hardware lives UNDER a wing
               faces: 1, slide: s.slide, chord: s.chord });
  }

  // THE RUDDER. The fin layer publishes its declared hinge as a LINE in the
  // sheet's own (y, z); the sheet is at x = 0 and the group is scaled by FS,
  // which is the same conversion the join does to find the same line.
  // A HORN-BALANCED SURFACE HINGES BELOW ITS HORN (2026-09-13, the user:
  // "hinges should be removed from the fin on the horn part when horn is
  // selected, since this part really does not move anymore"): under cut
  // mode 2 the post above the mid row is rudder on BOTH sides — the horn
  // wraps over the fin's crown — so the declared line is cut back to where
  // the row crosses it (`cage.hornPt`, fin space, after the macro tier) and
  // the stations, the count and the end inset all follow the shorter line.
  // The slot's own half-gap keeps the top strap off the horn's slot face.
  const hornCut = (lay, L, gapC) => {
    if (!lay || !lay.cage || !lay.cage.hornPt) return L;
    if (Math.round((lay.measure && lay.measure.cut) || 0) !== 2) return L;
    const yH = lay.cage.hornPt[0] - (gapC || 0) * 0.5;
    const dy = L[1][0] - L[0][0];
    if (!(Math.abs(dy) > 1e-9)) return L;
    const t = Math.max(0.05, Math.min(1, (yH - L[0][0]) / dy));
    return [L[0], [L[0][0] + t * dy, L[0][1] + t * (L[1][1] - L[0][1])]];
  };
  const FN = window.CAGE_FIN;
  const TB = window.CAGE_BOOMS;
  if (FN && FN.measure && FN.measure.hinge && FN.measure.hinge.line) {
    const L = hornCut(FN, FN.measure.hinge.line, P.finCutGap), F2 = FN.measure.FS || FS;
    const thick = (P.finThick || 0.06) * F2;
    for (const [nm, xo] of TB ? [['rud', TB.x], ['rud2', -TB.x]] : [['rud', 0]]) {
      if (!objOf[nm]) continue;
      out.push({ key: nm, kind: 'rud', obj: objOf[nm], host: hostOf(nm),
                 A: [xo, L[0][0] * F2, L[0][1] * F2],
                 B: [xo, L[1][0] * F2, L[1][1] * F2],
                 r: thick * 0.5, aft: [0, 0, -1], face: [1, 0, 0], faces: 2,
                 slide: null, chord: (FN.measure.chordMean || 0.4) *
                                     (FN.measure.ctlFrac || 0.3) });
    }
  }

  // THE CABIN DOORS (G310, the fitment study P4). Each door's edges are
  // read off the built sheet — the same sheet every layer draws on, in cage
  // units, scaled here — and the hinge line is the edge the builder chose:
  // forward (the A-pillar's slant, the default), top (a gull), aft. A door
  // is a FLAT panel a few millimetres thick, not a lofted nose: the "nose
  // radius" the kit lays its leaves round is the piano barrel's own, the
  // line is lifted off the skin by that radius so the barrel sits ON the
  // surface and both leaves lie flat on it, and there is no `obj` — the
  // door does not move, so both halves stay with the airframe.
  const CG2d = window.CAGE2;
  const HCd = (typeof GEN_HINGE !== 'undefined' && GEN_HINGE) || (window.GEN_HINGE) || { pinR: 0.0045 };
  if (Math.round(P.hgDoor === undefined ? 1 : P.hgDoor) && CG2d && CG2d.cageDoorEdges && mesh) {
    const edge = Math.round(+P.hgDoorEdge || 0);
    const rBar = HCd.pinR * 2.1 * Math.max(0.4, +P.hgSize || 1);
    // G1105 (CUB-COCKPIT 2026-09-30, the user from the Cub's seat: "there are
    // hinges on the A pillar, which is a little strange and too visible from
    // the inside" - the G388 finding, owed since). The door zone takes its
    // window by design, so on a `bubble 0` cabin the FORWARD run is the whole
    // windscreen post, and the butt hinges climbed it to the screen's top
    // corner, at the pilot's eye. A hinge hangs on the door's SKIN, never on
    // its glass: a standing run (forward, aft) stops at the window's sill,
    // cut at that height - on every build, a saved one included - and the
    // hinges share out the door's opaque panel below it. Two new edges: 3
    // the sill (a door that folds down), 4 top AND bottom, the Cub's
    // clamshell (the window half hinged up under the wing, the lower half
    // down) - the stock 'piper cub' preset's.
    const belowSill = (run, winLo) => {
      const pts = (run.pts || [run.A, run.B]).slice().sort((p, q) => p[1] - q[1]);
      if (winLo == null || pts[pts.length - 1][1] <= winLo) return run;
      const keep = [];
      for (let i = 0; i < pts.length; i++) {
        if (pts[i][1] <= winLo) { keep.push(pts[i]); continue; }
        if (i > 0) {
          const p = pts[i - 1], q = pts[i], u = (winLo - p[1]) / ((q[1] - p[1]) || 1e-9);
          keep.push([p[0] + (q[0] - p[0]) * u, winLo, p[2] + (q[2] - p[2]) * u]);
        }
        break;
      }
      if (keep.length < 2) return null;
      return { A: keep[0], B: keep[keep.length - 1], pts: keep };
    };
    const runsOf = rec => edge === 4 ? [['_top', rec.top, rec.bot], ['_bot', rec.bot, rec.top]]
      : edge === 3 ? [['', rec.bot, rec.top]]
      : edge === 1 ? [['', rec.top, rec.bot]]
      : edge === 2 ? [['', belowSill(rec.aft, rec.winLo), rec.fwd]]
      : [['', belowSill(rec.fwd, rec.winLo), rec.aft]];
    for (const rec of CG2d.cageDoorEdges(mesh)) for (const [sfx, run, other] of runsOf(rec)) {
      if (!run || !other) continue;
      const n = rec.n;
      // each point of the run is lifted along the skin's LOCAL normal (the
      // body contract's, exact) — the door's mean normal put a barrel at the
      // belly corner 12 mm into the corner's curve; the mean stands in where
      // there is no contract
      const GBd = window.CAGE_GEAR, GGd = window.GEAR_GEN, SITEd = window.FIT_SITE;
      const XSd = (GBd && GBd.AF && GGd && GGd.exactAirframe) ? GGd.exactAirframe(GBd.AF) : null;
      const nAt = p => {
        if (!XSd || !SITEd) return n;
        const st = SITEd.siteToAF(XSd, { p: [p[0] * FS, p[1] * FS, p[2] * FS] });
        const q = XSd.nrmAt(st.z, st.ang);
        return (q && isFinite(q[0]) && q[0] * n[0] + q[1] * n[1] + q[2] * n[2] > 0.3) ? q : n;
      };
      const raw = run.pts || [run.A, run.B];
      // "aft" for the kit is INTO the panel: from this run's middle toward
      // the opposite run's, in the door's own plane
      const mid = [(run.A[0] + run.B[0]) * 0.5, (run.A[1] + run.B[1]) * 0.5, (run.A[2] + run.B[2]) * 0.5];
      const omid = [(other.A[0] + other.B[0]) * 0.5, (other.A[1] + other.B[1]) * 0.5, (other.A[2] + other.B[2]) * 0.5];
      let into = V.sub(omid, mid);
      into = V.sub(into, V.mul(n, V.dot(into, n)));
      if (V.len(into) < 1e-6) continue;
      into = V.nrm(into);
      // DOOR-HINGES (2026-10-27, the user on the STOL Cub's still: "the door
      // would not open as both hinges are not on the same rotation axis").
      // The stations shared out the run's POLYLINE, each on its local
      // tangent: on the Cub's forward edge (the belly corner's curve, the
      // vertical post, the slant up to the sill) the lower hinge stood on
      // the corner and the upper on the slant - two axes. A door turns about
      // ONE line, so the line is fitted first: the longest stretch of the
      // run whose vertices all lie within `tol` of the chord between its
      // ends (the vertical post, on a standing edge; the straight part of a
      // roof or belly edge), and every hinge of the run sits ON that chord,
      // its barrel along it. The builder's tweaks move the line itself
      // (dr*, below); the stations ride whatever line results.
      const sc = raw.map(p => [p[0] * FS, p[1] * FS, p[2] * FS]);
      const tol = 0.005;
      let best = [0, sc.length - 1], bestL = -1;
      for (let i = 0; i < sc.length - 1; i++) for (let j = i + 1; j < sc.length; j++) {
        const d = V.sub(sc[j], sc[i]), L = V.len(d);
        if (!(L > bestL)) continue;
        const u = V.mul(d, 1 / (L || 1));
        let ok = true;
        for (let k = i + 1; k < j && ok; k++) {
          const w = V.sub(sc[k], sc[i]);
          ok = V.len(V.sub(w, V.mul(u, V.dot(w, u)))) <= tol;
        }
        if (ok) { best = [i, j]; bestL = L; }
      }
      let P0 = sc[best[0]], P1 = sc[best[1]];
      // the barrel's lift direction: the skin's normal over the stretch,
      // square to the axis (frameOn keeps z on the axis only when the face
      // is), ONE for every hinge on the line
      let m = [0, 0, 0];
      for (let k = best[0]; k <= best[1]; k++) m = V.add(m, nAt(raw[k]));
      // MANUAL TWEAK (the '13 · control hardware' doors rows): the line slid
      // into the panel (m), tilted about the skin normal (deg, + leans the
      // run's far end into the door), the stations slid along it (m) and the
      // ends' inset; at 0 each, the fitted line as it is
      const drOff = +P.hgDrOff || 0, drTilt = (+P.hgDrTilt || 0) * Math.PI / 180, drSlide = +P.hgDrSlide || 0;
      if (drTilt) {
        const ax0 = V.nrm(m), c = V.lerp(P0, P1, 0.5);
        const rot = (v, a) => { const ca = Math.cos(a), sa = Math.sin(a);
          return V.add(V.add(V.mul(v, ca), V.mul(V.crs(ax0, v), sa)), V.mul(ax0, V.dot(ax0, v) * (1 - ca))); };
        const h = V.sub(P1, c), sg = V.dot(V.sub(rot(h, drTilt), h), into) >= 0 ? 1 : -1;
        P0 = V.add(c, rot(V.sub(P0, c), drTilt * sg)); P1 = V.add(c, rot(h, drTilt * sg));
      }
      const axU = V.nrm(V.sub(P1, P0));
      if (drOff) { P0 = V.add(P0, V.mul(into, drOff)); P1 = V.add(P1, V.mul(into, drOff)); }
      if (drSlide) { P0 = V.add(P0, V.mul(axU, drSlide)); P1 = V.add(P1, V.mul(axU, drSlide)); }
      m = V.sub(m, V.mul(axU, V.dot(m, axU)));
      m = V.len(m) > 1e-6 ? V.nrm(m) : n;
      // ON THE SKIN, AS ONE: the drawn sheet measured along `m` under the
      // line, every few centimetres and across the barrel's width (the chord
      // of a convex flank runs a hair inside it, a door's rim steps beside
      // it, a tweaked line crosses the panel), and the whole line lifted by
      // the most any of it needs - every barrel clears the skin by the hair,
      // and none leaves the line
      const wS = V.nrm(V.crs(axU, m));
      let need = -Infinity;
      const nS = Math.max(2, Math.ceil(V.len(V.sub(P1, P0)) / 0.04));
      for (let k = 0; k <= nS; k++) for (const e of [-1, -0.5, 0, 0.5, 1]) {
        const q = V.add(V.lerp(P0, P1, k / nS), V.mul(wS, e * rBar));
        const h = sheetRay(mesh, FS, V.add(q, V.mul(m, 0.15)), V.mul(m, -1), 0.30);
        if (h) need = Math.max(need, 0.15 - h.t + rBar * Math.sqrt(Math.max(0, 1 - e * e)));
      }
      if (!isFinite(need)) need = rBar;
      const liftH = 0.002;
      const A = V.add(P0, V.mul(m, need + liftH)), B = V.add(P1, V.mul(m, need + liftH));
      out.push({ key: 'door_' + rec.key.replace(':', '_') + sfx, kind: 'door', obj: null, host: null,
                 door: rec.key, part: sfx === '_top' ? 'up' : sfx === '_bot' ? 'lo' : 'all',   // PILLAR-ANCHORS: the swing's axis
                 A, B, r: rBar, aft: into, face: m, faces: 1, slide: null,
                 chord: V.len(V.sub(omid, mid)) * FS, flat: 1,
                 inset: +P.hgDrInset || 0 });
    }
  }

  // THE ELEVATORS. The stab is the fin model laid flat (G23), so its hinge
  // line has to go through the same `finToStab` the layer drew with — lay,
  // side and cant — or a canted V-tail's hardware sits in the fin's plane.
  const SB = window.CAGE_STAB;
  // (STABILATOR, 1 Dec: an all-moving tailplane has no hinge line to hang hardware on - it turns about its pivot tube)
  if (SB && !SB.allMove && SB.measure && SB.measure.hinge && SB.measure.hinge.line && SB.lay && FIN) {
    const L = hornCut(SB, SB.measure.hinge.line, P.stCutGap), F2 = SB.measure.FS || FS;
    const thick = (P.stThick || 0.05) * F2;
    for (const side of [1, -1]) {
      const nm = 'elev' + (side > 0 ? 'R' : 'L');
      if (!objOf[nm]) continue;
      const lay = SB.layOf ? SB.layOf(side) : Object.assign({}, SB.lay, { side });   // (G3800: the inverted V's own lay)
      const map = p => FIN.finToStab({ V: [p], F: [] }, lay).V[0];
      const laid = L.map(p => V.mul(map([0, p[0], p[1]]), F2));
      // the slab's own normal, through the same map: the fin's thickness
      // direction laid flat is 'up' on a tailplane and leans on a V
      const o0 = map([0, L[0][0], L[0][1]]);
      const n1 = map([1, L[0][0], L[0][1]]);
      let nrmS = V.nrm(V.sub(n1, o0));
      if (nrmS[1] > 0) nrmS = V.mul(nrmS, -1);          // hardware hangs BELOW
      out.push({ key: nm, kind: 'elev', obj: objOf[nm], host: hostOf(nm),
                 A: laid[0], B: laid[1], r: thick * 0.5,
                 aft: [0, 0, -1], face: nrmS, faces: 1, slide: null,
                 chord: (SB.measure.chordMean || 0.4) * (SB.measure.ctlFrac || 0.3) });
    }
  }
  return out;
}

// WHERE THE SKIN IS, MEASURED (G304, the fitment study P2). A strap's tail
// lies on the skin, and the skin is the DRAWN surface — not a cylinder of
// the nose radius (the wing thickens forward of the hinge; the fin's rim is
// not centred on the post). One ray per sample: from well above the hinge
// frame's face, down F.y, against the FIXED side's skin for the airframe
// half (the wing lofts; the fin skin and fillet; the stab half) and against
// the surface's own object for the moving half. Returns the height along
// F.y from the hinge axis at chordwise `a`, or null when nothing is hit
// (the kit then falls back to its cylinder).
function skinProbe(scene, s) {
  // G310: a DOOR's leaves both lie on the FUSELAGE, which is no scene object
  // the layers draw (the page's mesh is its own) — the body contract's exact
  // skin (GEAR_GEN.exactAirframe over CAGE_GEAR.AF) answers instead: the
  // skin point at the query's own station and angle, read along F.y
  if (s.kind === 'door') {
    const GB = window.CAGE_GEAR, GGm = window.GEAR_GEN, SITE = window.FIT_SITE;
    const AF0 = GB && GB.AF;
    if (!AF0 || !GGm || !GGm.exactAirframe || !SITE || !SITE.siteToAF) return null;
    const XS = GGm.exactAirframe(AF0);
    // the skin point ON THE LINE through q along F.y, not at q's angle
    // about the section centre (on a rounded belly corner those differ by
    // centimetres): walk the point onto the skin along F.y a few times
    const probe = (F, a, zOff) => {
      let q = [F.p[0] + F.x[0] * a + F.z[0] * zOff, F.p[1] + F.x[1] * a + F.z[1] * zOff, F.p[2] + F.x[2] * a + F.z[2] * zOff];
      let h = 0;
      for (let k = 0; k < 5; k++) {
        const st = SITE.siteToAF(XS, { p: q });
        if (!st) return null;
        const sp = XS.surf(st.z, st.ang);
        if (!sp || !isFinite(sp[0])) return null;
        const d = (sp[0] - q[0]) * F.y[0] + (sp[1] - q[1]) * F.y[1] + (sp[2] - q[2]) * F.y[2];
        h += d;
        q = [q[0] + F.y[0] * d, q[1] + F.y[1] * d, q[2] + F.y[2] * d];
        if (Math.abs(d) < 1e-5) break;
      }
      const q0 = [F.p[0] + F.x[0] * a + F.z[0] * zOff, F.p[1] + F.x[1] * a + F.z[1] * zOff, F.p[2] + F.x[2] * a + F.z[2] * zOff];
      return (q0[0] - F.p[0]) * F.y[0] + (q0[1] - F.p[1]) * F.y[1] + (q0[2] - F.p[2]) * F.y[2] + h;
    };
    probe.edge = () => null;
    return probe;
  }
  if (!THREE.Raycaster) return null;
  const fixed = [], moving = [];
  const wingSkin = o => o.isMesh && !o.name && o.parent && o.parent.name === 'cageLayer:wing';
  const finOf = s.host ? s.host : 'edFinSkin';
  const fillOf = finOf.replace('Skin', 'Fillet');
  scene.traverse(o => {
    if (!o.isMesh) return;
    const pn = (o.parent && o.parent.name) || '';
    if (s.kind === 'rud' && (pn === finOf || pn === fillOf || o.name === fillOf)) fixed.push(o);
    else if (s.kind === 'elev' && pn === s.host) fixed.push(o);
    else if ((s.kind === 'ail' || s.kind === 'flap') && wingSkin(o)) fixed.push(o);
  });
  if (s.obj) s.obj.traverse(o => { if (o.isMesh && !/^edHinge_/.test(o.name || '')) moving.push(o); });
  if (!fixed.length && !moving.length) return null;
  const rc = new THREE.Raycaster();
  const org = new THREE.Vector3(), dirV = new THREE.Vector3();
  const probe = (F, a, zOff, dir) => {
    const list = dir < 0 ? fixed : moving;
    if (!list.length) return null;
    const H = 0.6;
    const p = [F.p[0] + F.x[0] * a + F.y[0] * H + F.z[0] * zOff,
               F.p[1] + F.x[1] * a + F.y[1] * H + F.z[1] * zOff,
               F.p[2] + F.x[2] * a + F.y[2] * H + F.z[2] * zOff];
    org.set(p[0], p[1], p[2]); dirV.set(-F.y[0], -F.y[1], -F.y[2]);
    rc.set(org, dirV); rc.near = 0; rc.far = H + 0.3;
    const hits = rc.intersectObjects(list, false);
    if (!hits.length) return null;
    // the FIRST hit is the face the hardware shows on; a height below the
    // axis (the ray went through a hole to the far skin) is refused
    const h = H - hits[0].distance;
    return h > 0.002 ? h : null;
  };
  // WHERE THE FIXED SIDE ENDS (G304): a fin has no cove — its trailing edge
  // is a square end a gap ahead of the hinge, and a strap has to wrap that
  // end, not dive through it. A ray from the axis, along the chord away
  // from the moving side at a little under half the nose radius, meets the
  // end face (a fin's slot wall, a wing's cove wall) at `dist`; null when
  // nothing is there within the tail's reach.
  probe.edge = (F, zOff, dir, r, hFrac) => {
    const list = dir < 0 ? fixed : moving;
    if (!list.length) return null;
    const h0 = r * (hFrac || 0.45);
    const p = [F.p[0] + F.y[0] * h0 + F.z[0] * zOff, F.p[1] + F.y[1] * h0 + F.z[1] * zOff, F.p[2] + F.y[2] * h0 + F.z[2] * zOff];
    org.set(p[0], p[1], p[2]); dirV.set(F.x[0] * dir, F.x[1] * dir, F.x[2] * dir);
    rc.set(org, dirV); rc.near = 0; rc.far = r * 3;
    const hits = rc.intersectObjects(list, false);
    return hits.length ? hits[0].distance : null;
  };
  return probe;
}

// an orthonormal frame on the hinge: z along the axis, x aft, y out through
// the face the hardware shows on. Built so z = x × y, which is what
// _hinge_gen's lug calls assume (GEAR_KIT's tang follows the binormal).
// WHERE A CABLE LEAVES THE AIRFRAME. `E` the horn's eye (metres, the layer's
// frame), `reach` how far forward of it the exit stands (+z is forward here),
// `xo` the post's x (0 on a fuselage fin, ±CAGE_BOOMS.x on twin booms). The
// fuselage answers from the body contract's exact skin (GEAR_GEN.exactAirframe
// over CAGE_GEAR.AF — the same table the doors' hinges and every fitting use)
// where the station is inside it and the skin is real (`solidAt`: an open
// frame has nothing to exit through); a twin boom from its own loft. The
// flank band is 0.5 rad off both centrelines — the keel is the tailwheel's,
// the crown is the dorsal fillet's — and the point is the one whose height
// is nearest the eye's. The normal is OUTWARD (nrmAt is a fitting's, forced
// downward; a flank exit above the waist would get the inward one).
// a ray against the cage SHEET (cage units × FS), skin faces only — the
// same triangles GATE CLIP measures; returns { t, n } or null
// PHONE-EDIT-PERF (2 Nov): THE SHEET'S SKIN FACES AND THEIR Z-RANGES, ONCE PER SHEET. sheetRay ran over every face of the
// sheet on every call - the material Set made again, each face's z-range measured again - and the cable routing calls it
// dozens of times a build (`sheetRay` 0.6 s self in a few minutes of edits on the user's S20 FE). A sheet is not changed
// once built (the kept sheet, G1300); the list keeps the faces' own order, so the ray meets the same faces in the same
// order and the nearest hit is the same one
const SHEET_FACES = new WeakMap();
function sheetFaces(mesh, FS, mats) {
  let c = SHEET_FACES.get(mesh);
  if (c && c.FS === FS && c.mats === mats && c.nF === mesh.F.length) return c;
  const CMk = mats ? new Set(mats) : null, Vv = mesh.V, F = [], Z = [];
  for (const f of mesh.F) {
    if (CMk && !CMk.has(f.m)) continue;
    const v = f.v || f;
    // a tail cone is ONE long quad band: the face's z-range must overlap
    // the window, not a vertex fall inside it
    let fz0 = Infinity, fz1 = -Infinity;
    for (const i of v) { const z = Vv[i][2] * FS; if (z < fz0) fz0 = z; if (z > fz1) fz1 = z; }
    F.push(v); Z.push(fz0, fz1);
  }
  c = { FS, mats, nF: mesh.F.length, F, Z };
  SHEET_FACES.set(mesh, c);
  return c;
}
function sheetRay(mesh, FS, o, d, tMax) {
  if (!mesh || !mesh.V || !mesh.F) return null;
  const GGk = window.GEAR_GEN;
  const SF = sheetFaces(mesh, FS, GGk && GGk.CAGE_MATS ? GGk.CAGE_MATS : null);
  let best = null;
  const zLo = Math.min(o[2], o[2] + d[2] * tMax) - 0.05, zHi = Math.max(o[2], o[2] + d[2] * tMax) + 0.05;
  const Vv = mesh.V;
  for (let fi = 0; fi < SF.F.length; fi++) {
    const v = SF.F[fi];
    if (SF.Z[fi * 2 + 1] < zLo || SF.Z[fi * 2] > zHi) continue;
    for (let k = 1; k + 1 < v.length; k++) {
      const a = Vv[v[0]], b = Vv[v[k]], c = Vv[v[k + 1]];
      const e1 = [(b[0] - a[0]) * FS, (b[1] - a[1]) * FS, (b[2] - a[2]) * FS];
      const e2 = [(c[0] - a[0]) * FS, (c[1] - a[1]) * FS, (c[2] - a[2]) * FS];
      const pv = V.crs(d, e2), det = V.dot(e1, pv);
      if (Math.abs(det) < 1e-12) continue;
      const inv = 1 / det, tv = [o[0] - a[0] * FS, o[1] - a[1] * FS, o[2] - a[2] * FS];
      const u = V.dot(tv, pv) * inv; if (u < 0 || u > 1) continue;
      const qv = V.crs(tv, e1);
      const w = V.dot(d, qv) * inv; if (w < 0 || u + w > 1) continue;
      const t = V.dot(e2, qv) * inv;
      if (t > 1e-6 && t < tMax && (!best || t < best.t)) best = { t, n: V.nrm(V.crs(e1, e2)) };
    }
  }
  return best;
}

function cableExit(scene, mesh, FS, E, reach0, xo, S) {
  const GB = window.CAGE_GEAR, GG = window.GEAR_GEN, TB = window.CAGE_BOOMS;
  const XS = (GB && GB.AF && GG && GG.exactAirframe) ? GG.exactAirframe(GB.AF) : null;
  // THE STATIONS: the nominal reach first, then further forward in steps —
  // a mid-set tailplane (the jodel's stab is let into the fuselage with the
  // crown BELOW its top) leaves no clear flank at the nominal station at
  // all, and the exit has to stand ahead of the stab's leading edge with the
  // run passing over it. Cost: height off the eye's, and distance from the
  // nominal, so the nearest clear exit wins and not the first found.
  const reaches = [reach0];
  for (let k = 1; k <= 8; k++) reaches.push(reach0 + 0.1 * k);
  if (reach0 > 0.3) reaches.push(reach0 - 0.1);
  const bodiesAt = zF => {
  const bodies = [];
  if (XS && typeof XS.surf === 'function' && zF > XS.z0 + 0.02 && zF < XS.z1 - 0.02)
    bodies.push({ x: 0, at: ang => {
      if (XS.solidAt && !XS.solidAt(zF, ang)) return null;
      const p = XS.surf(zF, ang);
      if (!p || !isFinite(p[0])) return null;
      let n = XS.nrmAt ? XS.nrmAt(zF, ang) : [Math.sin(ang), -Math.cos(ang), 0];
      const cy = XS.cyAt ? XS.cyAt(zF) : p[1];
      if (n[0] * p[0] + n[1] * (p[1] - cy) < 0) n = V.mul(n, -1);
      return { p, n };
    } });
  if (TB && TB.rAt && zF > TB.zAft + 0.02 && zF < TB.zFore - 0.02)
    for (const bx of [TB.x, -TB.x]) bodies.push({ x: bx, at: ang => {
      const a = TB.rAt(zF), b = TB.hAt(zF);
      if (!(a > 0 && b > 0)) return null;
      return { p: [bx + Math.sin(ang) * a, TB.yAx(zF) - Math.cos(ang) * b, zF],
               n: V.nrm([Math.sin(ang) / a, -Math.cos(ang) / b, 0]) };
    } });
  // the body the post stands on first, else the nearest
  bodies.sort((p, q) => (Math.abs(p.x - xo) - Math.abs(q.x - xo)) || (Math.abs(p.x - E[0]) - Math.abs(q.x - E[0])));
  return bodies;
  };
  // THE TABLE SAYS WHERE, THE DRAWN SKIN SAYS EXACTLY WHERE: the airframe
  // table is a 96x72 ray-cast and reads up to 4 mm inside the sheet across
  // the tail cone's crease (GATE CLIP measures the sheet, and did); a twin
  // boom's loft record is its own scale. So the pick is snapped by a ray
  // along its own normal — the fuselage's onto the cage SHEET (the page's
  // mesh is not in the headless scene; the sheet is what both draw and what
  // GATE CLIP measures), a boom's onto the drawn boom part — and the flange
  // takes the face it lands on.
  const booms = [];
  scene.traverse(o => {
    if (!o.isMesh) return;
    for (let a = o; a; a = a.parent) if (/^edBoom[LR]$/.test(a.name || '')) { booms.push(o); break; }
  });
  const rc = (booms.length && THREE.Raycaster) ? new THREE.Raycaster() : null;
  const H = 0.30;
  const snap = (q, onBoom) => {
    const o = [q.p[0] + q.n[0] * H, q.p[1] + q.n[1] * H, q.p[2] + q.n[2] * H];
    const d = [-q.n[0], -q.n[1], -q.n[2]];
    if (!onBoom) {
      const h = sheetRay(mesh, FS, o, d, H + 0.08);
      if (!h) return q;
      let n = h.n;
      if (V.dot(n, q.n) < 0) n = V.mul(n, -1);
      return { d: q.d, p: V.add(o, V.mul(d, h.t)), n };
    }
    if (!rc) return q;
    rc.set(new THREE.Vector3(o[0], o[1], o[2]), new THREE.Vector3(d[0], d[1], d[2]));
    rc.near = 0; rc.far = H + 0.08;
    const hits = rc.intersectObjects(booms, false);
    if (!hits.length) return q;
    const h = hits[0];
    let n = q.n;
    if (h.face && h.object) {
      const nm = new THREE.Matrix3().getNormalMatrix(h.object.matrixWorld);
      const fn = h.face.normal.clone().applyMatrix3(nm).normalize();
      n = [fn.x, fn.y, fn.z];
      if (V.dot(n, q.n) < 0) n = V.mul(n, -1);
    }
    return { d: q.d, p: [h.point.x, h.point.y, h.point.z], n };
  };
  // THE RUN MUST BE CLEAR: the nearest-height exit on the stock jodel put
  // the rudder cable through the STAB's root (the horn stands above the
  // tailplane, the flank point nearest its height was under it). So the
  // candidates are tried nearest-height first and the first whose run to
  // the eye crosses neither the fuselage sheet nor a drawn tail part (the
  // fin, its fillet, the stab halves — the moving surfaces excepted, the
  // eye is on one) is the exit; none clear, the nearest stands.
  const tailFixed = [];
  scene.traverse(o => {
    if (!o.isMesh) return;
    const pn = (o.parent && o.parent.name) || '';
    if (/^(edFinSkin|edFinFillet|edStabSkin)/.test(pn) || /^edFinFillet/.test(o.name || '')) tailFixed.push(o);
  });
  const rcT = (tailFixed.length && THREE.Raycaster) ? new THREE.Raycaster() : null;
  const clear = ex => {
    // the boss itself must be on bare skin — not under the fin's fillet or
    // the stab's root (a ray down the normal reaches the skin first)
    if (rcT) {
      rcT.set(new THREE.Vector3(ex.p[0] + ex.n[0] * 0.06, ex.p[1] + ex.n[1] * 0.06, ex.p[2] + ex.n[2] * 0.06),
              new THREE.Vector3(-ex.n[0], -ex.n[1], -ex.n[2]));
      rcT.near = 0; rcT.far = 0.06 + 0.02;
      if (rcT.intersectObjects(tailFixed, false).length) return false;
    }
    // the run from the MOUTH the bush would get (not the skin point — the
    // first cut passed a run whose real cable shaved the stab's root), and
    // as a thick ray: the cable's own line plus four parallels a cable
    // radius and a margin out, so a run that grazes a root by millimetres
    // is refused with it
    const g = HG.fairleadMouth(ex.p, ex.n, V.nrm(V.sub(E, ex.p)), S);
    const u = V.sub(E, g.mouth), L = V.len(u);
    if (!(L > 0.05)) return false;
    const d = V.mul(u, 1 / L);
    const s1 = V.nrm(V.crs(d, Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), s2 = V.crs(d, s1);
    const m = S.cableR + 0.006;
    for (const o of [[0, 0], [m, 0], [-m, 0], [0, m], [0, -m]]) {
      const a = V.add(g.mouth, V.add(V.mul(s1, o[0]), V.mul(s2, o[1])));
      if (sheetRay(mesh, FS, a, d, L - 0.02)) return false;
      if (!rcT) continue;
      rcT.set(new THREE.Vector3(a[0], a[1], a[2]), new THREE.Vector3(d[0], d[1], d[2]));
      rcT.near = 0; rcT.far = L - 0.02;
      if (rcT.intersectObjects(tailFixed, false).length) return false;
    }
    return true;
  };
  let fallback = null;
  for (const reach of reaches) {
    const bodies = bodiesAt(E[2] + reach);
    for (const B of bodies) {
      const sx = (E[0] - B.x) >= 0 ? 1 : -1;
      // the band runs from just off the keel to just off the crown; the
      // boss-on-bare-skin test keeps it out of the fin's fillet and the
      // stab's root; a boom's crown carries its fin's root and fillet a
      // good way forward of the post, so its band stops further from the top
      const aTop = B.x !== 0 ? Math.PI - 0.9 : Math.PI - 0.35;   // the crown's corner is a crease: a boss 12° off it sat 1.8 mm in
      const cands = [];
      for (let k = 0; k <= 40; k++) {
        const q = B.at(sx * (0.5 + (aTop - 0.5) * k / 40));
        if (!q) continue;
        cands.push({ d: Math.abs(q.p[1] - E[1]) / 0.3 + Math.abs(reach - reach0) / 0.5, p: q.p, n: q.n });
      }
      if (!cands.length) continue;
      cands.sort((a, b) => a.d - b.d);
      // the part the boss is riveted to: a boom flexes with its tail (the
      // join poses it), so a boss on a boom is that boom's, not the static
      // airframe's
      const host = B.x !== 0 ? ('edBoom' + (B.x > 0 ? 'R' : 'L')) : '';
      for (const c of cands) {
        const r = snap(c, B.x !== 0);
        r.host = host;
        if (!fallback) fallback = r;              // the nominal nearest
        if (clear(r)) return r;
      }
    }
  }
  return fallback;
}

function frameOn(p, axis, aftIn, faceIn) {
  const z0 = V.nrm(axis);
  let x = V.sub(aftIn, V.mul(z0, V.dot(aftIn, z0)));
  if (V.len(x) < 1e-6) x = [1, 0, 0];
  x = V.nrm(x);
  let y = V.sub(faceIn, V.mul(x, V.dot(faceIn, x)));
  if (V.len(y) < 1e-6) y = V.crs(z0, x);
  y = V.nrm(y);
  const z = V.nrm(V.crs(x, y));
  return { p, x, y, z };
}

// ---- materials -------------------------------------------------------------
// Two sections, and the split is the one AERO_SEC already uses for hardware:
// what is STEEL is steel whatever colour the aeroplane is (a pinned finish,
// walking tint only), and what is a FAIRING is painted with the part it lies
// on (`wears: 'parent'`, G207 — the rule written for exactly this case).
const lam = (c, o) => new THREE.MeshLambertMaterial(Object.assign({ userData: { progOwner: 'aircraft / hinges and fairings / plain fallback' }, color: c }, o || {}));
let FALLBACK = null;
const TINT = { metal: 0x9aa2ab, fair: 0xc8ccd2, door: 0xb9c2cc };
const fallbackMats = () => (FALLBACK || (FALLBACK = {
  metal: lam(TINT.metal), fair: lam(TINT.fair), door: lam(TINT.door) }));

function matFor(name) {
  // DOOR-HINGES-2 (A0 and the user: "the same metal material and finish as
  // the other airframe hardware, not a flat orange box"): a door's hinges
  // are the door's hardware - the handle's metal (AERO_HARD.access.metal,
  // the fittings' tint), not the control hardware's livery section, which
  // follows the fuselage's paint ('as the fuselage', hgFinish 0)
  if (name === 'door') {
    const A = window.AEROSKIN;
    const m = A && A.aeroHardMat && A.aeroHardMat(THREE, 'access', 'metal', TINT.door, {});
    return m || fallbackMats().door;
  }
  const sec = name === 'fair' ? 'ctlFair' : 'ctlHinge';
  if (window.CAGE_SECMAT) {
    const ms = window.CAGE_SECMAT(sec, { surf: 0, fieldM: 1, tint0: TINT[name] });
    if (ms) return ms;
  }
  const A = window.AEROSKIN;
  if (A && A.aeroHardMat) {
    const m = A.aeroHardMat(THREE, 'hinge', name, TINT[name], {});
    if (m) return m;
  }
  return fallbackMats()[name];
}

// ---- build ----------------------------------------------------------------
let group = null;
const owned = [];                       // the meshes we attached to surfaces
const dispose = o => {
  if (!o) return;
  o.traverse(c => { if (c.geometry) c.geometry.dispose(); });
  if (o.parent) o.parent.remove(o);
};

const prevPost = PAGE.post;
PAGE.post = ctx => {
  if (prevPost) prevPost(ctx);
  if (ctx.defer) { if (group) group.visible = false; return; }   // G1303: a drag tick - built when the hand stops
  const { scene, mesh, P, stat } = ctx;
  dispose(group); group = null;
  for (const o of owned.splice(0)) dispose(o);
  if (!Math.round(P.hgOn === undefined ? 1 : P.hgOn)) return;

  const FS = (CG2 && CG2.CAGE_UNIT || 1) * (P.planeScale || 1);
  const KIT = (typeof GEN_HINGE_KIT !== 'undefined') ? GEN_HINGE_KIT
            : window.GEN_HINGE_KIT;
  const HC = (typeof GEN_HINGE !== 'undefined') ? GEN_HINGE : window.GEN_HINGE;
  const stationsOf = (typeof genHingeStations === 'function') ? genHingeStations
                   : window.genHingeStations;
  const familyOf = (typeof genHingeFamily === 'function') ? genHingeFamily
                 : window.genHingeFamily;
  if (!KIT || !HC || !stationsOf) {
    if (stat) stat.textContent += '  ·  hinges: no GEN_HINGE_KIT';
    return;
  }

  scene.updateMatrixWorld(true);               // G304: the probes ray-cast the drawn skins
  const surfs = surfaceList(scene, P, FS, mesh);   // G310: the doors are read off the sheet
  const sz = Math.max(0.4, +P.hgSize || 1);
  const detail = Math.max(0.35, +P.hgDetail || 1);
  const S0 = {
    gap: HC.gap, t: HC.strapT * Math.sqrt(sz), w: HC.strapW * sz,
    reach: HC.strapReach * sz, pinR: HC.pinR * sz,
    hornT: HC.hornT * sz, hornReach: Math.max(0.02, +P.hgHornLen || HC.hornReach),
    linkR: HC.linkR * sz, cableR: HC.cableR * sz, fairT: HC.fairT,
    detail,
    // A7: the bracket's and the piano's own sizes (GEN_HINGE), through the same knob
    bracketW: (HC.bracketW || 0.025) * sz, bracketReach: (HC.bracketReach || 0.035) * sz,
    leaf: (HC.pianoLeaf || 0.022) * sz, barrelR: (HC.pianoBarrelR || 0.0042) * sz,
  };

  // `inner` is the hardware that lives INSIDE the wing by design — the
  // bellcrank and the flap's torque-tube pivot — meshed as metal but kept
  // apart so GATE CLIP can allow it where a strap on the skin is not allowed
  // ONE SET OF AIRFRAME BAGS PER HOST: '' is the static merge (the wing's
  // hardware), 'edFinSkin' / 'edStabSkinR' ... the tail parts the halves
  // are bolted to; each set is meshed on its own and tagged `partOf`
  const HG_BAGS_F = HG.HINGE_BAGS.concat(['inner', 'door']);   // DOOR-HINGES-2: a door's own bag (its metal)
  const bagsFBy = {};
  const bagsFor = host => bagsFBy[host || ''] ||
    (bagsFBy[host || ''] = { metal: K.Bag(), fair: K.Bag(), inner: K.Bag(), door: K.Bag() });
  const perSurf = {};                  // key -> { metal, fair }
  const bagM = key => (perSurf[key] || (perSurf[key] = { metal: K.Bag(), fair: K.Bag(), door: K.Bag() }));

  // the SURFACE's own construction decides how it hangs. genSurfKey is the
  // G213 vocabulary; the cage's per-part rows (wgCons/finCons/stCons) are
  // 0 = 'as the aeroplane', so an unset row falls through to the fuselage's.
  const consOf = kind => {
    const row = kind === 'rud' ? P.finCons : kind === 'elev' ? P.stCons : P.wgCons;
    const n = Math.round(+row || 0);
    if (n === 1) return 'fabric';
    if (n === 2) return 'ply';
    if (n === 3) return 'alloy';
    if (n === 4) return 'carbon';
    if (n === 6) return 'carbon';                    // G2047: a glass surface hangs as a moulded one
    const m = String(P.material || (window.GARAGE_SPEC && window.GARAGE_SPEC.get
      && ((window.GARAGE_SPEC.get().fuselage || {}).material)) || 'tubeFabric');
    return (m === 'alu' || m === 'alloy') ? 'alloy' : (m === 'carbon' || m === 'glass') ? 'carbon' : 'fabric';
  };

  const links = [], placed = [];
  for (const s of surfs) {
    const row = KIT[s.kind] || KIT.ail;
    const span = V.len(V.sub(s.B, s.A));
    if (!(span > 0.05) || !(s.r > 1e-4)) continue;
    // a door hangs on piano runs whatever the aeroplane's surfaces do
    const fam = s.kind === 'door' ? 'piano'
              : Math.round(+P.hgFamily || 0) === 1 ? 'strap'
              : Math.round(+P.hgFamily || 0) === 2 ? 'piano'
              : Math.round(+P.hgFamily || 0) === 3 ? 'bracket'
              : (familyOf ? familyOf(consOf(s.kind)) : 'strap');
    // a door's stations keep clear of its corners (the belly and roof
    // curves the edge turns into): a deeper inset than a surface's
    // (DOOR-HINGES: the doors' own 'ends inset' row, 0 = this rule)
    const inset = (s.kind === 'door' && s.inset > 0) ? Math.min(0.45, s.inset)
      : Math.max(s.kind === 'door' ? 0.12 : 0.005, Math.min(0.30,
        // C172-CLIP part 2 (A0 9 Nov): THE ELEVATORS' OWN END INSET. A stab's hinge line starts at its root, so the
        // surfaces' shared inset can stand its first station against the fuselage's side (the corrected 172: 5.2 mm into
        // it at 0.06) while a deeper shared one runs the flaps' end hinges into the wing. 0 = the shared row, so every
        // build that never set it is byte for byte what it was (CAGE_DEFAULT_ABSENT: no saved build gains the key)
        (s.kind === 'elev' && +P.hgOutSt > 0) ? +P.hgOutSt : (+P.hgOut || HC.endInset)));
    const nOver = Math.round(+P.hgCount || 0);
    const ts = stationsOf(span, nOver).map(t =>
      inset + (1 - 2 * inset) * ((t - HC.endInset) / Math.max(1e-6, 1 - 2 * HC.endInset)));
    const axis = V.sub(s.B, s.A);
    // a door's butt hinge has two SHORT equal leaves (a strap's 90 mm tail
    // ran up the windscreen slope and dug into the roof corner)
    const S = Object.assign({}, S0, { r: s.r }, s.kind === 'door' ? { reach: 0.035 } : {});
    const bm = bagM(s.key);
    // G304: the skin as drawn, per station (the probe is per surface; the
    // frame changes per station, so the kit's callback carries it)
    const probe = skinProbe(scene, s);
    let Fcur = null;
    S.skin = probe ? (a, zOff, dir) => Fcur ? probe(Fcur, a, zOff, dir) : null : null;
    S.edge = probe ? (zOff, dir, hFrac) => Fcur ? probe.edge(Fcur, zOff, dir, s.r, hFrac) : null : null;
    if (window.CAGE_HINGE_TRACE) S.trace = o => window.CAGE_HINGE_TRACE(s.key, Fcur, o);
    const bagsF = bagsFor(s.host);
    // GATE CLIP reads the fixed halves per surface out of the airframe bags
    const tF0 = {}; for (const k of HG_BAGS_F) tF0[k] = bagsF[k].tris;

    // ---- the hinges ------------------------------------------------------
    // a station is a fraction of the run: on a straight hinge line the lerp,
    // on a curved one (`pts`, a polyline) the point at that fraction of the
    // ARC, with the local segment as its axis. A door's is straight since
    // DOOR-HINGES (one axis a run, fitted in surfaceList)
    const along = t => {
      if (!s.pts || s.pts.length < 3) return { p: V.lerp(s.A, s.B, t), ax: axis, face: s.face };
      const L = []; let tot = 0;
      for (let i = 1; i < s.pts.length; i++) { tot += V.len(V.sub(s.pts[i], s.pts[i - 1])); L.push(tot); }
      const want = t * tot; let i = 0;
      while (i < L.length - 1 && L[i] < want) i++;
      const a = s.pts[i], b = s.pts[i + 1], l0 = i ? L[i - 1] : 0, seg = L[i] - l0;
      const u = seg > 1e-9 ? (want - l0) / seg : 0;
      const face = s.nrms ? V.nrm(V.lerp(s.nrms[i], s.nrms[i + 1], u)) : s.face;
      return { p: V.lerp(a, b, u), ax: V.sub(b, a), face };
    };
    const faces = row.faces || 1;
    // A PIANO RUN TILES THE SPAN (A7, 2026-09-21, the user of Screenshot
    // 2026-09-18 193659: "some stick out" - at the stab tips). The runs are
    // span(1-2i)/n long and were CENTRED on the strap stations, which sit
    // ON the insets: the outermost run overhung its end by (1-2i)/2n - i of
    // the span, past the tip whenever n < 7 (8.7 % of the span at n 3 with
    // the 6 % inset). The runs' centres are the tiles' now - the first
    // starts at the inset, the last ends at the other - and they abut
    // instead of overlapping. Straps and doors keep their stations.
    const tsRun = (fam === 'piano' && s.kind !== 'door')
      ? ts.map((_, k) => inset + (1 - 2 * inset) * (k + 0.5) / ts.length) : ts;
    const stns = [];
    for (const t of tsRun) {
      const { p, ax: axL, face: faceL } = along(t);
      stns.push({ p, ax: V.nrm(axL) });
      for (let f = 0; f < faces; f++) {
        const F = frameOn(p, axL, s.aft, f ? V.mul(faceL, -1) : faceL);
        Fcur = F;
        if (s.kind === 'door' && HG.buttHinge)
          // a DOOR's runs are short BUTT hinges on its one axis (G310: a
          // 0.5 m straight run on the flank's curve sat 22 mm inside it at
          // its ends; DOOR-HINGES: each on the shared line, its leaves
          // probing down to the skin) - two whole leaves and a barrel, not
          // the piano's alternating squares (A7: "pixelated")
          HG.buttHinge(bagsF.door, bm.door, F, S,
                       Math.min(0.10, span * (1 - 2 * inset) / Math.max(1, ts.length)));
        else if (fam === 'piano')
          // a surface's piano runs join into one continuous hinge
          HG.pianoHinge(bagsF.metal, bm.metal, F, S,
                        span * (1 - 2 * inset) / Math.max(1, ts.length));
        // G2050: a fin's second face (f 1) is the same fitting's other legs,
        // not a second hinge - its eyes and pin are the first face's
        else if (fam === 'bracket' && HG.bracketHinge)
          HG.bracketHinge(bagsF.metal, bm.metal, F, S, f > 0);   // A7: the metal surface's fitting, three a surface
        else HG.strapHinge(bagsF.metal, bm.metal, F, S, f > 0);
      }
    }

    // ---- the fairing, one strip per bay ----------------------------------
    if (Math.round(+P.hgFair || 0))
      for (let i = 0; i < ts.length - 1; i++) {
        const p = V.lerp(s.A, s.B, 0.5 * (ts[i] + ts[i + 1]));
        const len = span * (ts[i + 1] - ts[i]) * 0.94;
        HG.hingeFair(bagsF.fair, frameOn(p, axis, s.aft, s.face),
                     Object.assign({}, S, { fairW: s.r * 1.6 }), len);
      }

    // ---- the horn, and what reaches it -----------------------------------
    if (row.horn !== 'none' && Math.round(P.hgHorn === undefined ? 1 : P.hgHorn)) {
      const tH = Math.max(0.03, Math.min(0.97,
        (row.hornAt || 0.15) + (+P.hgHornAt || 0)));
      const pH = V.lerp(s.A, s.B, tH);
      for (let f = 0; f < faces; f++) {
        const F = frameOn(pH, axis, s.aft, f ? V.mul(s.face, -1) : s.face);
        const eye = HG.controlHorn(bm.metal, F, S);
        if (!Math.round(P.hgLink === undefined ? 1 : P.hgLink)) continue;
        // WHERE THE OTHER END IS. A pushrod comes up from a bellcrank inside
        // the wing — the one the fittings table has had a cover over since
        // G83; a cable runs straight forward into the fuselage, which is what
        // the tail inspection ring is for; a flap rod comes off the torque
        // tube at the root. All three are AIRFRAME ends: they stay put while
        // the horn swings, which is why the link is a two-end member.
        let pin = null;
        if (row.link === 'pushrod') {
          // THE BELLCRANK SITS JUST FORWARD OF THE HINGE, inside the wing and
          // a little ABOVE the hinge line, so the rod down to the horn is
          // steep. At 280 mm forward and level with the axis — the first cut
          // — the rod ran nearly parallel to the lower skin and read as a
          // stick lying on the wing rather than as a rod coming out of it.
          const bc = HG.at(F, -0.13, -S.r * 0.25, 0);
          HG.bellcrank(bagsF.inner, frameOn(bc, axis, s.aft, s.face), S,
                       V.mul(V.nrm(V.sub(eye, bc)), 0.075),
                       V.mul(F.x, -0.075));
          pin = V.add(bc, V.mul(V.nrm(V.sub(eye, bc)), 0.075));
        } else if (row.link === 'rod') {
          // INSIDE THE WING (A7, 2026-09-21, the user of Screenshot 2026-09-17
          // 195236: "the aileron/flap actuator sticking out of the wing
          // underside"). F.y is the face's OUTWARD normal - the horn's eye is
          // at +reach along it, in the air, rightly - and the torque tube's
          // stub sat at +1.05 r: a nose radius OUTSIDE the lower skin, so the
          // rod lay along the underside from 240 mm forward of the hinge to
          // the horn, a stick on the wing. The tube is inside the section,
          // deeper than the aileron's crank; the rod comes out through the
          // skin to the horn the way the aileron's does.
          pin = HG.at(F, -0.24, -S.r * 0.9, 0);
          revolve(bagsF.inner, pin, F.z,
            [[S.linkR * 1.4, 0], [S.linkR * 1.4, S.w * 0.5]], 10, true);
        } else {
          // A CABLE ENTERS THE AIRFRAME THROUGH A FAIRLEAD (2026-09-13, the
          // user: "I can see there's a rod/cable connected to it, but I can't
          // see no device at the other end"). It used to end at a bare point
          // 0.35 m forward and a horn's reach off the fin's face — a swage
          // in mid-air. The exit is on the fuselage FLANK (the rod boom
          // counts as fuselage; a twin boom's fin exits its own boom), the
          // eye's side, a reach forward of the horn, at the height nearest
          // the eye's so the run is mostly along the aeroplane; the bush is
          // the static airframe's hardware, not the fin part's.
          // (G3800: THE INVERTED V's horn stands under its boom, beside the panel's root - a run forward along the flank
          // crosses that root until it is clear of the panel's leading edge, and the first clear exit was a metre up the
          // boom with the cable lying along its side (the user's picture, 4 Nov). There, as in the Shadow's booms, the
          // link comes out of the boom right over the horn: the exit is searched from a few centimetres ahead of it)
          const ivS = s.kind === 'elev' && window.CAGE_STAB && window.CAGE_STAB.mount === 4;
          const reach = ivS ? 0.08 : Math.max(0.35, s.chord * 2.0);
          const ex = cableExit(scene, mesh, FS, eye, reach, s.A[0], S);
          if (ex) pin = HG.fairlead(bagsFor(ex.host).metal, ex.p, ex.n, V.nrm(V.sub(eye, ex.p)), S);
          else pin = HG.at(F, -reach, S.hornReach, 0);   // an open frame: nothing to exit
        }
        // THE LINK GETS ITS OWN BAG, and that is not a draw-call accident:
        // the join can only publish a two-end member if the member's vertices
        // are their own object. Merged into the airframe's bag they would be
        // a rod that stayed straight while the horn it is bolted to swung.
        const lb = K.Bag();
        HG.linkRod(lb, pin, eye, S, row.link === 'cable' ? 'cable' : 'pushrod');
        links.push({ key: s.key + (f ? '_b' : ''), surf: s.key,
                     kind: row.link, pin, tip: eye, bag: lb });
      }
    }

    // ---- THE TAILWHEEL'S STEERING HORN AND SPRINGS (G326) ----------------
    // On a taildragger the tailwheel steers off the RUDDER. A horn at the
    // rudder's FOOT — a bar across the hinge line just above the rudder's
    // bottom edge, an eye at each end — and two runs from it, a coil
    // spring at the wheel end and a chain the rest of the way, each to the
    // ear of the fork's steering arm on the same side. Rudder over to the
    // left: the left eye swings forward (the arm is out to the side, so a
    // turn about the hinge moves it fore and aft), pulls the left ear
    // forward, the fork turns and the wheel rolls the tail to the right —
    // nose left, the same sense the solver steers by. The springs are what
    // lets the wheel castor further than the rudder when the aeroplane is
    // pushed round by hand.
    //
    // The gear layer used to draw both runs into the castor's own bags, to
    // a horn box of its own under the keel: the whole picture yawed rigidly
    // with the fork and the box swept through the tail cone, while the
    // rudder they belong to turned on its own. The horn is the rudder's now
    // (its moving bag), and each run is a MEMBER with two moving ends — the
    // ear rides the castor (`pinCastor`), the eye rides the rudder's hinge
    // like every other link. The cable horn a metre up the rudder is not
    // the place: a real steering spring is a foot long and lies beside the
    // leaf spring.
    if (s.kind === 'rud' && s.obj) {
      const CU = window.CAGE_GEAR && window.CAGE_GEAR.units && window.CAGE_GEAR.units.castor;
      const GGs = window.GEAR_GEN;
      const vis = P.twSteerVis == null ? 1 : Math.round(+P.twSteerVis);
      if (CU && CU.ears && GGs && GGs.steerRun && K.boxIn && vis) {
        scene.updateMatrixWorld(true);
        // WS-260b: IN THE SCENE'S OWN FRAME, the hinge line's. Box3.setFromObject answers in the ROOM's, and the game's
        // scene stands lifted and pitched on its wheels: the foot was compared with s.A across two frames, so the horn and
        // both runs moved with the stand (each tank commit, GATE INSTANT). The same box where the scene is its own root
        const bb = new THREE.Box3(), b1 = new THREE.Box3(), M4 = new THREE.Matrix4(), inv = new THREE.Matrix4().copy(scene.matrixWorld).invert();
        s.obj.traverse(o => {
          if (!o.geometry) return;
          if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
          bb.union(b1.copy(o.geometry.boundingBox).applyMatrix4(M4.multiplyMatrices(inv, o.matrixWorld)));
        });
        const yBot = isFinite(bb.min.y) ? bb.min.y : s.A[1];
        const up = V.nrm(V.sub(s.B, s.A));
        // the horn's centre: 35 mm above the rudder's foot, 35 mm AFT of the
        // hinge line (through the rudder's lower spar, not its nose) — on the
        // line itself the eye that swings forward at full rudder went 8 mm
        // into the tail post's aft face, 14 mm ahead of it; at 25 mm its
        // chain still grazed the post
        const yH = Math.min(yBot + 0.035, s.A[1]);
        const t = Math.abs(up[1]) > 1e-3 ? (yH - s.A[1]) / up[1] : 0;
        const hc = V.add(V.add(s.A, V.mul(up, t)), V.mul(s.aft, 0.035));
        const side = s.face, reach = 0.062;
        K.boxIn(bm.metal, hc, [reach + 0.008, 0.005, 0.010], side, up, s.aft);
        for (const sg of [1, -1]) {
          const eye = V.add(hc, V.mul(side, sg * reach));
          revolve(bm.metal, V.add(eye, V.mul(up, -0.007)), up,
                  [[0.009, 0], [0.009, 0.014]], 8, true);
          // (G3800: the NEAREST ear on the eye's side of the castor - on twin booms the castor rides one boom, and only
          // that boom's rudder horn reaches it; the other boom's horn finds none within the run's reach)
          const cx = 0.5 * (CU.ears[0][0] + (CU.ears[1] || CU.ears[0])[0]);
          const e = CU.ears.filter(q => (q[0] - cx) * (eye[0] - cx) > 0)
            .sort((a, b) => V.len(V.sub(a, eye)) - V.len(V.sub(b, eye)))[0];
          if (!e || V.len(V.sub(e, eye)) > 1.5) continue;
          const tip = V.add(eye, V.mul(up, -0.010));
          const bag = { steel: K.Bag(), alloy: K.Bag() };
          GGs.steerRun(bag, e, tip);
          if (!bag.steel.tris) continue;
          links.push({ key: 'tw' + (sg > 0 ? 'P' : 'S'), surf: s.key, kind: 'twSteer',
                       pin: e, tip, bag: bag.steel, pinCastor: true });
        }
      }
    }

    // ---- the Fowler's track and carriage ---------------------------------
    if (s.slide && V.len(s.slide) > 1e-3) {
      const travel = V.len(s.slide);
      for (const t of [0.22, 0.78]) {
        const p = V.lerp(s.A, s.B, t);
        const F = frameOn(p, axis, s.aft, s.face);
        HG.fowlerTrack(bagsF.metal, F, S, travel, travel * 0.22);
        HG.fowlerCarriage(bm.metal, F, S);
      }
    }
    const trisF = {}; for (const k of HG_BAGS_F) trisF[k] = [tF0[k], bagsF[k].tris];
    placed.push({ key: s.key, kind: s.kind, family: fam, n: ts.length,
                  span, r: s.r, serves: row.serves, trisF, host: s.host || '',
                  A: s.A, B: s.B,                  // the line the stations rode (cage m)
                  stations: stns });               // DOOR-HINGES: each hinge's barrel centre and axis (GATE HINGE)
  }

  // ---- into the scene --------------------------------------------------
  group = new THREE.Group();
  group.name = 'cageLayer:hinge';
  let tris = 0;
  // A ROW IS ONLY REAL IF THE BUILD DREW IT (the fittings arc's own rule):
  // `matFor` CLAIMS a livery section, so calling it for an empty bag would put
  // "the hinge fairings" in the material panel of an aeroplane that has none.
  for (const host in bagsFBy) {
    const bagsF = bagsFBy[host];
    for (const k of HG_BAGS_F) {
      if (!bagsF[k].tris) continue;
      tris += bagsF[k].tris;
      const mF = bagsF[k].mesh(group, matFor(k === 'inner' ? 'metal' : k));
      if (!mF) continue;
      mF.name = 'edHinge_' + (host || 'static') + '_' + k;
      mF.userData.hingeBag = k;                // which bag: GATE CLIP's key
      mF.userData.hingeHost = host;
      if (host) mF.userData.partOf = host;     // the join bakes it into that part
    }
  }
  // THE LINKS ARE THEIR OWN OBJECTS, named and carrying their two ends and
  // the surface that moves the far one, so the join can publish each as a
  // member the flown model re-solves every frame.
  for (const L of links) {
    tris += L.bag.tris;
    const m = L.bag.mesh(group, matFor('metal'));
    if (!m) continue;
    m.name = 'edLink_' + L.key;
    m.userData.linkMember = { pin: L.pin, tip: L.tip, surf: L.surf, kind: L.kind,
                              pinCastor: !!L.pinCastor };
  }
  scene.add(group);

  // the moving halves ride their surfaces. attach() keeps the world placement
  // and works out the local transform, which is what makes this survive the
  // fin group's scale, the boom offset and the explode slider all at once.
  scene.updateMatrixWorld(true);
  for (const s of surfs) {
    const b = perSurf[s.key];
    if (!b) continue;
    for (const k of HG.HINGE_BAGS.concat(['door'])) {
      if (!b[k].tris) continue;
      tris += b[k].tris;
      const tmp = new THREE.Group();
      const m = b[k].mesh(tmp, matFor(k));
      if (!m) continue;
      m.name = 'edHinge_' + s.key + '_' + k;
      group.add(m);
      // G310: a DOOR's moving leaf has no object to ride — the door is shut
      // and stays with the airframe; the leaf keeps its own bag so a swing
      // later costs nothing
      if (!s.obj) continue;
      scene.updateMatrixWorld(true);
      s.obj.attach(m);
      owned.push(m);
    }
  }

  window.CAGE_HINGE = { placed, tris, surfs: surfs.map(s => s.key), hostOf,
    links: links.map(L => ({ key: L.key, surf: L.surf, kind: L.kind,
                             pin: L.pin, tip: L.tip, pinCastor: !!L.pinCastor })),
    // PILLAR-ANCHORS: each door's hinge line as the barrels sit on it (metres, the cage frame) - the axis the
    // door-swing check turns the door about (one line, the one drawn)
    doors: surfs.filter(s => s.kind === 'door' && s.door).map(s => ({ door: s.door, part: s.part, A: s.A.slice(), B: s.B.slice() })) };
  if (stat)
    stat.textContent += '  ·  hinges: ' + placed.reduce((a, p) => a + p.n, 0) +
      ' on ' + placed.length + ' surfaces (' + tris + ' t)';
  doorSwingSchedule(ctx, FS);
};

// PILLAR-ANCHORS (2026-11-02): THE DOOR-SWING CHECK, in the editor. A door is a zone with hinges drawn on one edge
// and nothing opened it; the user's twin's doors hit the float strut and scraped the lift strut's foot and nobody
// could see it. PILLAR_SITE.doorSwingReport turns every door 0 -> 90 deg about the line drawn above against every
// drawn layer (~1 s a door), so it runs when the hand has stopped (an idle callback after the build, dropped when a
// newer build supersedes it), appends its answer to the status line and leaves it on CAGE_DOORSWING for the join's
// notes. A page without idle callbacks (node: the gates, the load door) never schedules it - they call the report.
let swingTok = 0, swingIdle = null, swingCtx = null;
function doorSwingSchedule(ctx, FS) {
  const tok = ++swingTok;
  window.CAGE_DOORSWING = { tok, last: null, P: ctx.P };
  // ONE PENDING PASS, THE LATEST BUILD'S, AND ONLY IN THE EDITOR: a pass per build queued with its own scene kept
  // every superseded aeroplane alive until its callback ran (GATE PARKED's page in node captures aeroplane after
  // aeroplane in the game and ran out of heap); the game's builds (CAGE_IN_GAME: the parked captures, the flown
  // aeroplane) and a drag tick's preview never ask
  swingCtx = null;
  if (swingIdle != null && typeof window.cancelIdleCallback === 'function') { try { window.cancelIdleCallback(swingIdle); } catch (e) {} }
  swingIdle = null;
  const PSm = window.PILLAR_SITE;
  if (!PSm || !PSm.doorSwingReport || typeof window.requestIdleCallback !== 'function' || !ctx.mesh) return;
  if (window.CAGE_IN_GAME || ctx.preview || ctx.defer) return;
  swingCtx = { ctx, FS };
  swingIdle = window.requestIdleCallback(() => {
    swingIdle = null;
    const SC = swingCtx; swingCtx = null;
    if (!SC || tok !== swingTok) return;
    const { scene, mesh, P, stat, spec } = SC.ctx;
    try {
      const R = CG2 && CG2.cageResolve ? CG2.cageResolve(spec || CG2.cageSpec(Object.assign({}, P))) : null;
      const rep = PSm.doorSwingReport(THREE, scene, mesh, R, SC.FS,
        { edge: Math.round(+P.hgDoorEdge || 0), hinges: window.CAGE_HINGE && window.CAGE_HINGE.doors, stop: +P.doorStop || 75 });
      if (tok !== swingTok) return;
      window.CAGE_DOORSWING.last = rep;
      if (stat && rep.doors.length) {
        const w = rep.worst;
        stat.textContent += '  ·  doors: ' + (rep.red ? 'SWING RED ' : 'swing ok, least ') + PSm.swingLine(w) +
          (rep.red ? ' — under ' + rep.redMM + ' mm' : '');
      }
    } catch (e) {}
  }, { timeout: 4000 });
}

})();
