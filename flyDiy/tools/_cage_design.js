// CAGE DESIGN — THE MACRO ROWS. The birth certificate's one declaration
// (futureDesigns/NEW-AIRCRAFT.md), beside _cage_parts.js for the same reason
// that file gives in its own header: several things read it and none of them
// is a panel.
//
//   the TILES        the creation flow, and the grid the properties panel
//                    shows when `Design & construction` is selected
//                    (src/viewer/design_flow.js renders; it never declares)
//   the ROWS         the raw params stay on their own sliders — a tile is a
//                    second rendering of state the panel already owns, never
//                    a second home for it
//   the TEST PLANES  the gates' parametric planes are rows of this table with
//                    values filled in - tools/_test_planes.js, tools only (the
//                    archetypes retired from the product, the user 24 Dec 2026)
//   GATE DESIGN      tools/_design_check.js — every row claimed, every option
//                    writing something or carrying a reason, every written
//                    key real
//
// TWO KINDS OF ROW, and the test when unclear (NEW-AIRCRAFT §2):
//   discriminator    decides WHICH PARTS EXIST. Editable any time. Never
//                    destructive — undoing one makes controls disappear.
//   starter          writes a COHERENT SET OF VALUES, once. Applying it a
//                    second time overwrites hand-tuned work, so the renderer
//                    must state how many non-default values it is about to
//                    overwrite and the apply must be undoable as ONE step
//                    (`engPreset`'s own label is the precedent: "preset
//                    (applies once)").
//
// FOUR HONESTY FIELDS (G132, the multiplicity audit — futureDesigns/
// DESIGN-TAB-AUDIT-2026-08-31.md; "a tile is a second rendering of state,
// never a second home for it" was the law, these are its enforcement):
//   once: true       the row's read CANNOT faithfully recover what its
//                    options wrote (a lossy classifier, a multi-key seed) —
//                    so the renderer never lights a "current" tile off it:
//                    initialization that cannot claim to be state cannot
//                    go stale. GATE DESIGN skips these in read-fidelity.
//   arm: true        a discriminator whose options overwrite hand-tunable
//                    values (the canopy's hood pair) arms like a starter —
//                    the warn/undo contract follows the WRITE, not the kind.
//   seed: {...}      an option's ONE-SHOT half, beside its live `writes`:
//                    the birth flow and the archetypes apply both
//                    (designApply seeds:true); the panel's pick applies
//                    `writes` alone, and offers the seed as an explicit
//                    "apply the starting values" action. This is how role
//                    and class stopped being lit tiles claiming a geometry
//                    that sliders had long since walked away from.
//   pair: [...]      {cage, spec, via} — the row writes ONE FACT into both
//                    parameter homes, and `via` names what keeps them one:
//                    'join' (the join measures the cage side back into the
//                    spec — _join_check proves it behaviorally) or 'tile'
//                    (the tile is the only writer of both). GATE DESIGN
//                    asserts every dual-channel row declares its pairs.
//
// TWO WRITE CHANNELS, because the project has two parameter homes:
//   writes.cage      keys of the editor's P (CAGE_PARAMS + page defaults).
//                    A value may be a FUNCTION (P) => v, resolved against P
//                    with every earlier write already applied — that is how
//                    an archetype's wing patch can set the tip as a fraction
//                    of whatever chord the class just wrote (G140: the
//                    planform TILES retired; the fractions live on in the
//                    archetypes' over.cage).
//   writes.spec      a nested patch over the game spec (GARAGE_SPEC.update's
//                    shape). Paths must exist in GEN_DEFAULT; GATE DESIGN
//                    walks them.
//
// EVERYTHING IS LAZY. This file sits right after _cage_parts.js in
// MANIFEST.editor ("pure data, no deps"), which is BEFORE the layers that
// carry ENG_PAGE and the page defaults — so nothing here reads a table at
// load time. Options that depend on one (the engine models) are functions.
'use strict';
(function () {

// reach a global in either host — the _cage_parts.js ACC_FIT_KEYS pattern,
// one literal guard per name, because a top-level `const` in the page is a
// lexical global (never on window) while the gate's core lands on `global`
// and its panel tables land on the window SHIM. Each accessor runs at CALL
// time: this file loads before the layers that fill these in.
const W = (typeof window !== 'undefined') ? window
        : (typeof global !== 'undefined') ? global : {};
const gSect = () => (typeof genSect !== 'undefined') ? genSect : W.genSect;
const gCrownToN = () =>
  (typeof genCrownToN !== 'undefined') ? genCrownToN : W.genCrownToN;
const gTips = () => (typeof GEN_TIPS !== 'undefined') ? GEN_TIPS : W.GEN_TIPS;
const gFlaps = () =>
  (typeof GEN_FLAPS !== 'undefined') ? GEN_FLAPS : W.GEN_FLAPS;
const gEngPage = () =>
  (typeof ENG_PAGE !== 'undefined') ? ENG_PAGE : W.ENG_PAGE;

// ---------------------------------------------------------------------------
// THE ICON BUILDERS. Generated where geometry exists (§8.3), and the drawn
// ones are themselves parameterised off four tiny view builders, so a tile
// cannot drift from the choice it stands for the way sixty hand-drawn SVGs
// eventually would. Every builder returns { vb, paths: [{ d, fill? }] } —
// stroke styling belongs to the renderer, never to the declaration.
// ---------------------------------------------------------------------------
const P2 = (x, y) => x.toFixed(1) + ' ' + y.toFixed(1);

// a closed outline from points
const poly = pts => 'M' + pts.map(p => P2(p[0], p[1])).join(' L') + ' Z';

// SECTION PROFILE — the real generator's own section, swept. genSect gives
// [dy, dz] for one theta; the crown knobs go through genCrownToN exactly as
// the cage does it, so the four tiles are the four shapes the option builds.
function iconSection(topRound, botRound) {
  const gS = gSect(), gN = gCrownToN();
  const pts = [];
  const nTop = gN ? gN(topRound) : (2 + 6 * (1 - topRound));
  const nBot = gN ? gN(botRound) : (2 + 6 * (1 - botRound));
  for (let i = 0; i <= 40; i++) {
    const th = (i / 40) * Math.PI * 2;
    let dy, dz;
    if (gS) { [dy, dz] = gS(th, 22, 16, 14, nTop, nBot); }
    else { dy = Math.sin(th) * (Math.sin(th) > 0 ? 16 : 14); dz = Math.cos(th) * 22; }
    pts.push([32 + dz, 20 - dy]);
  }
  return { vb: '0 0 64 40', paths: [{ d: poly(pts) }] };
}

// TIP — the planform's outboard end with GEN_TIPS' own `bow` closing it on a
// half-ellipse, the same construction chordAt() uses (a winglet lifts the
// last station instead).
function iconTip(key) {
  const tab = gTips() || {};
  const t = tab[key] || { bow: 0, fin: 0 };
  const c = 16, semi = 52, y0 = 12, bow = t.bow * c;
  const pts = [[4, y0], [semi - bow, y0]];
  for (let i = 1; i <= 8; i++) {
    const a = (i / 8) * Math.PI / 2;
    pts.push([semi - bow + Math.sin(a) * bow, y0 + c / 2 - Math.cos(a) * c / 2]);
  }
  for (let i = 8; i >= 1; i--) {
    const a = (i / 8) * Math.PI / 2;
    pts.push([semi - bow + Math.sin(a) * bow, y0 + c / 2 + Math.cos(a) * c / 2]);
  }
  pts.push([semi - bow, y0 + c], [4, y0 + c]);
  const paths = [{ d: poly(pts) }];
  if (t.fin) paths.push({ d: 'M' + P2(semi - 2, y0 + 2) + ' L' + P2(semi + 6, y0 - 8) });
  // G2820: an ENDPLATE is the plate itself, standing proud of the chord at
  // the tip; a DROOPED tip shows its front view under the plan, bending down
  if (t.plate) paths.push({ d: poly([[semi, y0 - 4], [semi + 3, y0 - 4], [semi + 3, y0 + c + 2], [semi, y0 + c + 2]]) });
  if (t.droop) paths.push({ d: 'M' + P2(4, 34) + ' L' + P2(40, 34) + ' Q' + P2(50, 34) + ' ' + P2(56, 39) });
  return { vb: '0 0 64 40', paths };
}

// G2820: THE STOL DEVICES' TILES - the leading-edge section (none / the
// slat standing off the nose / the automatic slat nested on it), and plan-
// view sketches of the spanwise devices. Drawn, like the flaps.
function iconSlat(key) {
  const wing = 'M12 18 Q26 8 46 14 L60 21 Q30 26 12 24 Z';
  const p = [{ d: wing }];
  if (key === 'slot') p.push({ d: 'M2 26 Q0 18 9 13 L12 15 Q5 19 6 25 Z' });
  if (key === 'auto') p.push({ d: 'M8 23 Q6 16 16 12 L18 14 Q10 17 11 23 Z' });
  return { vb: '0 0 64 40', paths: p };
}
function iconStol(kind, on) {
  // a planform, the device drawn on it when on
  const p = [{ d: poly([[4, 12], [58, 12], [58, 28], [4, 28]]) }];
  if (!on) return { vb: '0 0 64 40', paths: p };
  if (kind === 'vg') for (let x = 8; x <= 54; x += 5) p.push({ d: 'M' + P2(x, 15) + ' L' + P2(x + 2, 18) });
  if (kind === 'fence') for (const x of (on >= 2 ? [26, 40] : [40])) p.push({ d: poly([[x, 9], [x + 1.5, 9], [x + 1.5, 24], [x, 24]]) });
  if (kind === 'cuff') p.push({ d: poly([[36, 9], [58, 9], [58, 13], [36, 13]]) });
  if (kind === 'droop') { p.push({ d: poly([[36, 24], [58, 24], [58, 28], [36, 28]]) }); p.push({ d: 'M' + P2(47, 30) + ' L' + P2(47, 38) + ' M' + P2(44, 35) + ' L' + P2(47, 38) + ' L' + P2(50, 35) }); }
  if (kind === 'grow') { p.push({ d: poly([[8, 28], [30, 28], [30, 34], [8, 34]]) }); p.push({ d: 'M' + P2(19, 30) + ' L' + P2(19, 39) }); }
  return { vb: '0 0 64 40', paths: p };
}
// G2820: an option the MACHINE SHOP gates (60_gen_spec GEN_STOL.packs): when
// the page publishes the packs the player owns (window.MACHINE_SHOP_OWNS, an
// array - the GAME coordinator's to wire), a device whose pack is missing
// greys with its reason; with no list published nothing is locked
const stolLock = opt => {
  const owned = W.MACHINE_SHOP_OWNS;
  const pk = (typeof genStolLocked === 'function' ? genStolLocked : W.genStolLocked || (() => null))(opt, owned);
  return pk ? 'needs the ' + pk + ' pack from the machine shop' : undefined;
};

// CONFIG-MATRIX STEP 4: THE DYSFUNCTIONAL COMBINATIONS, GREYED. `off(P)` on a tile: the reason the tile cannot
// apply in the aeroplane's CURRENT state, or nothing. The panel greys it with the reason in the tile (design_flow.js
// tileGrid: nothing hover-only) and refuses the pick; the tile the aeroplane holds stays lit (a saved build is never
// rewritten - its engine notice is the join's error row). designApply is untouched: a birth composes its whole
// recipe and may pass through a state on its way. docs/CONFIG-MATRIX.md section 11 is the table.
const aftEng = P => [1, 4].includes(Math.round(+P.engMount || 0));
// WS-503 follow-up (24 Dec, the user: "The stabs can be moved freely and the config should deduce it from their
// position, not require to choose"): THE ORDINARY TAIL'S TYPE IS DEDUCED, never picked. Conventional / cruciform /
// T-tail come from the core's ONE deduction (genStabType, 60_gen_spec.js, its lines in GEN_RULES.stabType) over the
// join's measured tail.stabH and the stab's seat (stMount 2 = the fin tip). With no measured stabH (a page write
// before the join, a rod or pod with no tail rings) or on twin booms (no centre fin to measure against) the old stY
// rule stands, so twin-boom readings are what they were. A V, an inverted V and its boom variants are the caller's.
const empStabType = (P, S) => {
  const seat = Math.round(+P.stMount || 0);
  const f = typeof genStabType === 'function' ? genStabType : W.genStabType;
  const sh = S && S.tail && typeof S.tail.stabH === 'number' && isFinite(S.tail.stabH) ? S.tail.stabH : null;
  if (typeof f === 'function' && !+P.boomTwin && (sh != null || seat === 2)) { const t = f(sh, seat); if (t) return t; }
  if (seat === 2 || +P.stY >= 1.8) return 't';
  return +P.stY >= 0.75 ? 'cruci' : 'conv';
};
const EMP_WORD = { conv: 'Conventional', cruci: 'Cruciform', t: 'T-tail' };
const CM_OFF = {
  loftSingle: P => aftEng(P) && !+P.boomTwin
    ? 'a lofted body runs to the tail: no aft bulkhead for the pusher (twin booms first, or another mount)' : null,
  // (2 Nov, the user: a push-pull or pusher on a single rod "is very possible, with Rod on top or below the engine
  // and prop" - on a rod the tile goes, and the rod fit moves the rod clear of the disc; a lofted body has no face)
  single: P => aftEng(P) && !+P.boomStyle
    ? 'a lofted body runs to the tail: no aft bulkhead for the rear engine (Rod & pod first, or another mount)' : null,
  twinT: P => +P.boomTwin ? 'twin booms have no centre fin for the stab to ride (Between the booms seats it between the fins)' : null,
  twinV: P => +P.boomTwin ? 'a V-tail roots on the centreline, where twin booms have no boom (theirs: a V from the booms, four ways)' : null,
  wingTop: P => Math.round(+P.engMount || 0) === 2 ? 'the over-the-wing pylon stands on a high wing or a parasol' : null,
};

// CONFIG-MATRIX: a lofted twin's DRAWN dorsal carried onto rod-style booms (their own row, finDorsalTube); any other
// state keeps the row as it is. A cage write, resolved before the tile's boomStyle
const dorsalToRod = P => !+P.boomStyle ? (+P.finDorsal ? 1 : 0) : (+P.finDorsalTube || 0);
// ...and the rod placed clear of a rear disc on the next build (_cage_eng.js CAGE_ROD_FIT_NEXT): the panel's door
// (design_flow.js doApply runs `after`); designApply and the births never call it
const rodFit = () => { if (W.CAGE_ROD_FIT_NEXT) W.CAGE_ROD_FIT_NEXT(); };
rodFit.door = 'CAGE_ROD_FIT_NEXT';
// HULL-B3: ...and the boat's starting lines off the flown CG on the next builds (_cage_float.js CAGE_HULL_FIT_NEXT:
// the step by the 12-deg rule, the afterbody keel on a 7-deg run - _cage_gen.js cageHullFit)
const hullFit = () => { if (W.CAGE_HULL_FIT_NEXT) W.CAGE_HULL_FIT_NEXT(); };
// MONOWHEEL: leaving the single wheel for a pair, the pair's half track comes back (the gear page's own default);
// any pair the build already has is kept as it is
const mainsPairX = P => (+P.s1X > 0.01 ? +P.s1X : 0.86);
hullFit.door = 'CAGE_HULL_FIT_NEXT';

// FLAP — the classic trailing-edge cross-sections: none, hinged plain, the
// slotted gap, the fowler sliding aft. Drawn, because the generator prices a
// flap and does not draw its section.
function iconFlap(key) {
  const wing = 'M4 18 Q20 8 40 14 L40 22 Q20 26 4 24 Z';
  const p = [{ d: wing }];
  if (key === 'plain') p.push({ d: 'M40 15 L58 24 L40 21 Z' });
  if (key === 'slotted') p.push({ d: 'M43 17 L60 26 L44 23 Z' });
  if (key === 'fowler') p.push({ d: 'M46 20 L63 28 L47 26 Z' });
  if (key === 'split') p.push({ d: 'M26 24 L40 22 L52 32 Z' });   // the lower skin hinged down
  if (key === 'stol') p.push({ d: 'M40 15 L52 34 L40 21 Z' });    // the plain hinge, down to 50 deg
  return { vb: '0 0 64 40', paths: p };
}

// WING STRUCTURE (REAL-FIGURES-3, the user 9 Nov: "proper buttons, not buried in sliders"): a rib in section - its
// spar(s) and what covers it. Drawn, as the flap's are: the generator bills a construction and draws no section.
function iconCons(key) {
  const rib = 'M4 22 Q8 12 22 11 Q44 11 60 21 Q44 24 22 25 Q8 25 4 22 Z';
  const p = [{ d: rib }];
  const spar = (x, w) => p.push({ d: 'M' + x + ' 12 L' + (x + w) + ' 12 L' + (x + w) + ' 25 L' + x + ' 25 Z' });
  const tube = (x) => p.push({ d: 'M' + (x - 2.5) + ' 18 a2.5 2.5 0 1 0 5 0 a2.5 2.5 0 1 0 -5 0 Z' });
  if (key === 'auto') p.push({ d: 'M26 17 L38 17 L38 19 L26 19 Z' });
  if (key === 'carbon') p.push({ d: 'M4 22 Q8 12 22 11 Q44 11 60 21 L58 21 Q44 13 22 13 Q10 14 6 22 Z' });
  if (key === 'steel') { tube(18); tube(38); }
  if (key === 'fabric') { spar(16, 4); spar(36, 3); }                    // two spruce spars
  if (key === 'alloy') { spar(17, 2); spar(37, 2); p.push({ d: 'M4 22 Q8 12 22 11 Q44 11 60 21 L58 21 Q44 13 22 13 Q10 14 6 22 Z' }); }
  if (key === 'aluFabric') { tube(17); tube(37); }
  if (key === 'glass') p.push({ d: 'M4 22 Q8 12 22 11 Q44 11 60 21 L58 21 Q44 13 22 13 Q10 14 6 22 Z' });
  if (key === 'fabricAlu') { spar(17, 2); spar(37, 2); p.push({ d: 'M4 22 Q8 12 22 11 L22 13 Q10 14 6 22 Z' }); }   // metal spars, the leading-edge sheet
  if (key === 'dtube') { spar(21, 2); p.push({ d: 'M4 22 Q8 12 22 11 L22 13 Q10 14 6 22 Z' }); p.push({ d: 'M22 11.6 Q44 11.4 60 21 L59.4 21.2 Q44 12.4 22 12.4 Z' }); }   // the D-box closed by one spar, a thin film aft
  return { vb: '0 0 64 34', paths: p };
}

// THE TAIL OUTLINE TILES (TAIL CHANTIER 2 P3): a fin in side view on a
// stub of tail cone, and the hinge line. Five now, not two (2026-09-11) —
// each drawn at roughly the proportions its own macro tier builds, so the
// tile is a picture of the tail and not of the outline alone.
const FIN_ICON = {
  rounded:  'M20 24 Q28 6 38 6 Q48 6 50 16 L52 26 Z',
  straight: 'M22 24 L34 8 L48 8 L52 26 Z',
  swept:    'M18 24 L40 4 L50 4 L52 26 Z',
  broad:    'M14 24 Q22 2 34 2 L50 2 L52 26 Z',
  tall:     'M28 24 L42 0 L49 0 L52 26 Z',
};
const FIN_ICON_HINGE = {
  rounded: 'M44 8 L46 26', straight: 'M44 8 L46 26',
  swept: 'M45 5 L47 26', broad: 'M45 3 L47 26', tall: 'M46 2 L48 26',
};
function iconFin(kind) {
  const cone = 'M4 30 L60 30 L60 26 L4 24 Z';
  return { vb: '0 0 64 40',
           paths: [{ d: cone }, { d: FIN_ICON[kind] || FIN_ICON.rounded },
                   { d: FIN_ICON_HINGE[kind] || FIN_ICON_HINGE.rounded }] };
}

// THE MACRO TIER OF A TAIL STEREOTYPE (2026-09-11, the user: "You keep the
// tail and stabs almost exactly the same in all circumstances. You may at
// least want to build some more tail stereotypes").
//
// Twenty-five archetypes and every one of them wore the PAGE'S OWN TAIL: the
// `finArch` starter was live, gated and never selected by a single card, and
// the macro rows (height, chord, tip chord, sweep, and the same four laid
// flat for the tailplane — TAIL CHANTIER 2 P3) were never written by
// anything. So the outline was the Jodel's and the size was the Jodel's, on
// a Stearman and on a motorglider alike.
//
// The fix is not a new mechanism. It is that a STEREOTYPE IS AN OUTLINE PLUS
// A SIZE — two frozen corner dicts crossed with the macro tier give five
// recognisable tails, and the row that already exists is where they belong,
// so the builder gets them as tiles and not only the birth flow.
const finMacro = (h, c, ct, sw, sh, sc, sct, ssw) => ({
  finHeight: h, finChord: c, finChordTip: ct, finSweep: sw,
  stSpan: sh, stChord: sc, stChordTip: sct, stSweep: ssw });
// EVERY option writes the WHOLE set, deliberately: a starter that left the
// previous pick's height behind would build a tall Cub tail on the second
// press, and `once: true` means nothing reads these back to notice.
const FIN_ARCH = {
  //          fin: height chord tip   sweep | stab: span chord tip   sweep
  rounded:  [ 'rounded',  1.00, 1.00, 0.80,  0,   1.00, 1.00, 0.75, 0 ],
  straight: [ 'straight', 1.00, 0.95, 0.55,  6,   1.00, 0.95, 0.62, 3 ],
  swept:    [ 'straight', 1.18, 1.05, 0.42, 30,   1.10, 0.95, 0.60, 6 ],
  broad:    [ 'rounded',  1.22, 1.25, 0.88,  0,   1.20, 1.15, 0.85, 0 ],
  tall:     [ 'straight', 1.45, 0.72, 0.40, 14,   1.12, 0.62, 0.50, 4 ],
};
function finArchOption(key) {
  const a = FIN_ARCH[key];
  return Object.assign({}, finArchWrites(a[0]),
                       finMacro(a[1], a[2], a[3], a[4], a[5], a[6], a[7], a[8]));
}

// the finArch starter's delta sets, from the grammar's own frozen dicts:
// FIN_CUB (rounded) / FIN_STRAIGHT (straight) minus the dorsal and keel
// switches, plus the six keys FIN_CUB does not state, and the same set laid
// flat for the stab through ST2FIN (no creases on a tailplane). Computed
// once at load; the layers' defaults carry every key (GATE DESIGN checks).
function finArchWrites(kind) {
  const FG = W.FIN_GEN || ((typeof require === 'function') ? require('./_fin_gen.js') : null);
  if (!FG) return {};
  const src = kind === 'straight' ? FG.FIN_STRAIGHT : FG.FIN_CUB;
  const fill = { finRootFwd: 0, finSharpTip: 0, finSharpAft: 0, finSharpBase: 0,
                 finSharpShoulder: 0, finSharpLE: 0 };
  const fin = {};
  for (const k of Object.keys(Object.assign({}, fill, src)))
    if (k !== 'finDorsal' && k !== 'finKeel')
      fin[k] = src[k] !== undefined ? src[k] : fill[k];
  const out = Object.assign({}, fin);
  for (const [sk, fk] of Object.entries(FG.ST2FIN))
    if (fk in fin) out[sk] = fin[fk];
  return out;
}

// THE WING SHAPE PRESETS (NEW-PLANE, the user 2-3 Nov: "Do we have wing shape archetypes? Like we have with the fins
// and stabs?"). Not a new mechanism: the planform has been three stations since G140 (root chord, crank chord + seat,
// tip chord + seat) plus the elliptic law (wgPlan, 27 Oct) and the tip treatment, and these are named points in those
// rows - the same idea as FIN_ARCH, written as the `wingArch` starter row below so the editor offers them too.
// Every value is a FRACTION of the chord the aeroplane already has (the class's, or the builder's), resolved at the
// pick: a preset never resizes a wing, it shapes it. Every option writes the WHOLE planform set (the finArch rule: a
// starter that left the previous pick's crank behind would build half of two wings).
//   key        tip chord / root   tip aft (m)                crank (at / outer dihedral)   tip       plan
//   rect       1.00               0                          -                             rounded   straight  (Cub)
//   taper      0.62               quarter-chord line straight -                            rounded   straight  (RV, DR400 outer)
//   hershey    0.72               0.30 (the C172's)           0.42 / 3, constant inboard    clipped   straight  (C172)
//   elliptic   -                  0                          -                             -         elliptic  (Spitfire)
//   swept      0.55               quarter chord at ~12 deg    -                             clipped   straight  (the Tiger Moth's upper, a sport)
//   cranked    0.60               quarter-chord line straight 0.60 / 14, the inner flat     rounded   straight  (Jodel D11)
const tipIdx = k => Math.max(0, Object.keys(gTips() || {}).indexOf(k));
const qcTipX = (P, k) => +(0.25 * (+P.wgChord - k * +P.wgChord)).toFixed(2);   // the quarter-chord line straight
const WING_ARCH = {
  rect:     { label: 'Rectangular', note: 'constant chord, the Cub\'s: cheap, gentle stall',
              k: 1.00, cage: { wgPlan: 0, wgCrankAt: 0, wgTipX: 0, wgTip: () => tipIdx('rounded') } },
  taper:    { label: 'Tapered', note: 'straight taper, the RV\'s or the Jodel D112\'s',
              k: 0.62, cage: { wgPlan: 0, wgCrankAt: 0, wgTipX: P => qcTipX(P, 0.62), wgTip: () => tipIdx('rounded') } },
  hershey:  { label: 'Constant + taper', note: 'constant chord to the strut, tapered outboard: the C172\'s',
              k: 0.72, cage: { wgPlan: 0, wgCrankAt: 0.42, wgCrankChord: P => +P.wgChord, wgCrankX: 0,
                               wgDihedralOut: 3, wgTipX: 0.30, wgTip: () => tipIdx('clipped') } },
  elliptic: { label: 'Elliptic', note: 'one ellipse root to tip, the Spitfire\'s',
              k: null, cage: { wgPlan: 1, wgPlanAxis: 0.30, wgCrankAt: 0, wgTipX: 0 } },
  swept:    { label: 'Swept', note: 'the tips swept back about 12 degrees at the quarter chord',
              k: 0.55, cage: { wgPlan: 0, wgCrankAt: 0, wgTip: () => tipIdx('clipped'),
                               wgTipX: P => +Math.min(2.5, qcTipX(P, 0.55) +
                                 0.21 * Math.max(0, +P.wgSpan / 2 - 0.6)).toFixed(2) } },
  cranked:  { label: 'Cranked dihedral', note: 'a flat centre and steep outer panels, the Jodel D11\'s',
              k: 0.60, cage: { wgPlan: 0, wgCrankAt: 0.60, wgCrankChord: P => +P.wgChord, wgCrankX: 0,
                               wgDihedral: 0, wgDihedralOut: 14, wgTipX: P => qcTipX(P, 0.60),
                               wgTip: () => tipIdx('rounded') } },
};
function wingArchWrites(key) {
  const a = WING_ARCH[key];
  const out = Object.assign({}, a.cage);
  if (a.k != null) out.wgChordTip = P => +(+P.wgChord * a.k).toFixed(2);
  return out;
}
// the plan of the whole wing from above, root chord 14 units, the leading edge at y 10, the stations the preset
// writes (a 10 m x 1.6 m wing stands in for "the aeroplane's own")
function iconPlan(key) {
  const a = WING_ARCH[key], c = 14, semi = 28, y0 = 12;
  const P = { wgChord: 1.6, wgSpan: 10 };
  const sc = c / 1.6;
  const val = (v) => typeof v === 'function' ? v(P) : v;
  const le = [], te = [];
  if (a.cage.wgPlan === 1) {
    for (let i = 0; i <= 10; i++) {
      const e = i / 10, ch = c * Math.sqrt(Math.max(0, 1 - e * e));
      le.push([e * semi, y0 + 0.30 * (c - ch)]); te.push([e * semi, y0 + 0.30 * (c - ch) + ch]);
    }
  } else {
    const kt = a.k, tx = val(a.cage.wgTipX) * sc;
    const cr = val(a.cage.wgCrankAt) || 0;
    le.push([0, y0]); te.push([0, y0 + c]);
    if (cr > 0) { le.push([cr * semi, y0]); te.push([cr * semi, y0 + c]); }
    le.push([semi, y0 + tx]); te.push([semi, y0 + tx + c * kt]);
  }
  const half = s => le.map(p => [32 + s * p[0], p[1]]).concat(te.slice().reverse().map(p => [32 + s * p[0], p[1]]));
  const right = half(1), left = half(-1);
  const pts = left.slice(0, le.length).reverse().concat(right.slice(0, le.length).slice(1))
    .concat(right.slice(le.length)).concat(left.slice(le.length).reverse().slice(1));
  const paths = [{ d: poly(pts) }, { d: 'M30 4 L34 4 L34 38 L30 38 Z', w: 1 }];
  if (key === 'cranked') paths.push({ d: 'M' + P2(32 - 0.6 * semi, y0 - 3) + ' L' + P2(32 - 0.6 * semi, y0 + c + 3) +
                                          ' M' + P2(32 + 0.6 * semi, y0 - 3) + ' L' + P2(32 + 0.6 * semi, y0 + c + 3), w: 0.8 });
  return { vb: '0 0 64 40', paths };
}

// SIDE VIEW — one parameterised aeroplane profile. `o`: canopy 'screen' |
// 'half' | 'full' | 'none'; deck 'cabin' | 'turtle'; gear 'tail' | 'trike' |
// 'none'; tail 'conv' | 't' | 'v' | 'cruci' | 'twin'; pod (rod boom), radial
// (blunt nose), span (glider proportions). The DRAWN silhouettes all come out
// of this one builder so they read as one family.
function iconSide(o) {
  o = o || {};
  const paths = [];
  const noseX = 6, tailX = 58, keel = 26, deck = 18;
  let d = 'M' + P2(noseX, deck + 3);
  d += o.radial ? ' L' + P2(noseX, keel) : ' L' + P2(noseX + 2, keel);
  d += ' L' + P2(o.pod ? 34 : tailX - 4, keel + (o.pod ? 0 : -2));
  d += ' L' + P2(tailX, keel - 6);
  if (o.deck === 'turtle') d += ' L' + P2(30, deck - 2) + ' L' + P2(24, deck - 2);
  else d += ' L' + P2(26, deck) + ' L' + P2(22, deck);
  d += ' L' + P2(14, deck) + ' Z';
  paths.push({ d });
  if (o.pod) paths.push({ d: 'M32 24 L' + P2(tailX, keel - 6) });
  const cn = o.canopy;
  if (cn === 'screen') paths.push({ d: 'M22 18 L19 12 L15 18 Z' });
  if (cn === 'half') paths.push({ d: 'M15 18 Q20 11 27 18 Z' });
  if (cn === 'full') paths.push({ d: 'M14 18 Q21 6 29 18 Z' });
  const tl = o.tail || 'conv';
  if (tl === 'conv') paths.push({ d: 'M54 20 L58 8 L61 8 L61 20 Z' },
                                { d: 'M50 20 L64 18 L64 21 L50 22 Z' });
  if (tl === 't') paths.push({ d: 'M54 20 L58 6 L61 6 L61 20 Z' },
                             { d: 'M52 8 L66 8 L66 11 L52 11 Z' });
  if (tl === 'cruci') paths.push({ d: 'M54 20 L58 6 L61 6 L61 20 Z' },
                                 { d: 'M52 13 L66 13 L66 16 L52 16 Z' });
  if (tl === 'v') paths.push({ d: 'M54 20 L60 7 L63 8 L58 21 Z' });
  if (tl === 'twin') paths.push({ d: 'M50 20 L52 8 L55 8 L54 20 Z' },
                                { d: 'M50 21 L64 21 L64 24 L50 24 Z' });
  const gr = o.gear;
  if (gr === 'tail') paths.push({ d: 'M18 26 L18 33', w: 1 }, { d: 'M56 25 L56 30', w: 1 },
                                { d: 'M18 33 a3.2 3.2 0 1 0 0.1 0', w: 1 },
                                { d: 'M56 30 a1.8 1.8 0 1 0 0.1 0', w: 1 });
  if (gr === 'trike') paths.push({ d: 'M10 26 L10 32', w: 1 }, { d: 'M30 26 L30 32', w: 1 },
                                 { d: 'M10 32 a2.6 2.6 0 1 0 0.1 0', w: 1 },
                                 { d: 'M30 32 a2.6 2.6 0 1 0 0.1 0', w: 1 });
  // MONOWHEEL: one wheel under the body, the nose skid's blade ahead of it
  if (gr === 'mono') paths.push({ d: 'M24 26 L24 30', w: 1 }, { d: 'M24 30 a3 3 0 1 0 0.1 0', w: 1 },
                                { d: 'M9 26 L11 31 L17 31.5', w: 1 });
  // a pair of floats: two struts down to a long hull with a step
  if (gr === 'floats') paths.push({ d: 'M14 26 L12 32', w: 1 }, { d: 'M26 26 L28 32', w: 1 },
                                  { d: 'M4 32 L8 30 L24 30 L24 32 L32 33 L32 35 L4 35 Z', w: 1 });
  // HULL-B1: the body IS the boat - a deep forebody to a step under the cabin, the afterbody rising to the tail
  if (gr === 'hull') paths.push({ d: 'M6 24 Q10 31 18 31 L30 31 L30 29 L56 23', w: 1.4 },
                                { d: 'M2 30 L62 30', w: 0.6 });
  if (o.bigTyres) paths.push({ d: 'M18 30 a5 5 0 1 0 0.1 0', w: 1 });
  // THE PROPELLER IS WHERE THE MOUNT PUTS IT (2026-09-04, the user: "the
  // pusher does not push"): `prop: true` stays the nose line; 'pusher' is
  // an engine block behind the pod with its disc aft; 'wingTop' a block on a
  // pylon over the deck, disc behind; 'twin' a nacelle on the wing line.
  const pr = o.prop === true ? 'nose' : o.prop;
  if (pr === 'nose') paths.push({ d: 'M4 10 L4 32', w: 1 });
  if (pr === 'pusher')
    paths.push({ d: 'M34 15 L40 15 L40 22 L34 22 Z', w: 1 },
               { d: 'M42 9 L42 28', w: 1 });
  if (pr === 'wingTop')
    paths.push({ d: 'M27 7 L34 7 L34 12 L27 12 Z', w: 1 },
               { d: 'M30 12 L30 18', w: 1 }, { d: 'M36 3 L36 16', w: 1 });
  if (pr === 'twin')
    paths.push({ d: 'M24 14 L32 14 L32 20 L24 20 Z', w: 1 },
               { d: 'M23 9 L23 25', w: 1 });
  // an open frame: the truss showing through the body
  if (o.open) paths.push({ d: 'M12 20 L31 25', w: 0.8 },
                         { d: 'M12 25 L31 20', w: 0.8 },
                         { d: 'M22 18 L22 26', w: 0.8 });
  return { vb: '0 0 68 40', paths };
}

// FRONT VIEW — wing position and bracing.
function iconFront(pos, brace, opt) {
  const paths = [];
  const y = pos === 'parasol' ? 4 : pos === 'high' ? 12 : pos === 'mid' ? 19 : 26;
  paths.push({ d: 'M28 12 Q34 8 40 12 L40 28 Q34 32 28 28 Z' });
  paths.push({ d: poly([[2, y], [66, y], [66, y + 3], [2, y + 3]]) });
  // G185: a parasol stands on its cabane — two splayed posts to the deck
  if (pos === 'parasol') paths.push({ d: 'M30 11 L27 7', w: 1 }, { d: 'M38 11 L41 7', w: 1 });
  // G185: the second plane — a bar on the low band (its span as a fraction of
  // the first's), two interplane posts and the X of wires between
  if (opt && opt.second) {
    const f = opt.second, x0 = 34 - 32 * f, x1 = 34 + 32 * f, y2 = 26;
    paths.push({ d: poly([[x0, y2], [x1, y2], [x1, y2 + 3], [x0, y2 + 3]]) });
    for (const x of [34 - 22 * f, 34 + 22 * f]) paths.push({ d: 'M' + x + ' ' + (y + 3) + ' L' + x + ' ' + y2, w: 1 });
    paths.push({ d: 'M' + (34 - 22 * f) + ' ' + (y + 3) + ' L' + (34 + 22 * f) + ' ' + y2, w: 0.6 },
               { d: 'M' + (34 + 22 * f) + ' ' + (y + 3) + ' L' + (34 - 22 * f) + ' ' + y2, w: 0.6 });
  }
  if (brace === 'strut') paths.push({ d: 'M12 ' + (y + 3) + ' L30 27', w: 1 },
                                    { d: 'M56 ' + (y + 3) + ' L38 27', w: 1 });
  return { vb: '0 0 68 40', paths };
}

// STRUT-OPTIONS (2026-11-10): the lift strut's SECTION, cut across (a streamline teardrop, chord fore-and-aft, or a
// round tube), and its JURY STRUT in front view (the iconFront high wing and its strut, the jury off the strut's
// middle: up to the wing, or back in to the cabin's top - drawn dashed, it runs aft)
function iconStrutSec(round) {
  if (round) return { vb: '0 0 64 40', paths: [{ d: 'M32 9 A11 11 0 1 1 31.99 9 Z' }] };
  return { vb: '0 0 64 40', paths: [{ d: 'M10 20 Q14 12 26 12 L56 19 L56 21 L26 28 Q14 28 10 20 Z' }] };
}
function iconJury(kind) {
  const f = iconFront('high', 'strut');
  // the right-hand strut runs (56,15) -> (38,27); its middle (47,21)
  if (kind === 1) f.paths.push({ d: 'M47 21 L47 15', w: 1 });
  if (kind === 2) f.paths.push({ d: 'M47 21 L40 13', w: 1 });
  return f;
}

// TOP VIEW — seats and bays. THE BODY ELONGATES with the bay count (user,
// 2026-08-31: "your bay symbol should elongate... not simply subdivise") —
// each bay is fuselage you pay for, so the silhouette grows a segment per
// bay instead of ruling lines across a fixed one.
function iconSeats(layout, bays) {
  const n = bays || 0;
  const aft = 20 + n * 3.4;                    // where the cabin section ends
  const paths = [{ d: 'M30 2 Q38 6 38 12 L38 ' + aft.toFixed(1) +
    ' L33 ' + (aft + 5).toFixed(1) + ' L31 ' + (aft + 5).toFixed(1) +
    ' L26 ' + aft.toFixed(1) + ' L26 12 Q26 6 30 2 Z' }];
  const seat = (x, y) => paths.push({ d: 'M' + P2(x, y) + ' a3 3 0 1 0 0.1 0', w: 1 });
  if (layout === 'single') seat(32, 13);
  if (layout === 'side') { seat(29, 13); seat(35, 13); }
  if (layout === 'tandem') { seat(32, 10); seat(32, 16); }
  for (let i = 1; i <= n; i++)                 // each bay keeps its ring
    paths.push({ d: 'M26 ' + (20 + i * 3.4).toFixed(1) +
                    ' L38 ' + (20 + i * 3.4).toFixed(1), w: 1 });
  return { vb: '0 0 64 40', paths };
}

// TOP VIEW — the powerplant layout (user, 2026-08-31: "represent the plane
// from the top, with nose engine, wing engines and 3 engines, nose plus
// wings, and 4 engines on the wings"). Count and placement are ONE fact up
// here — a twin IS wing-mounted — which is why this row carries the wing-
// nacelle backlog and the mount row keeps only nose/pusher.
function iconTopEngines(nose, wingN, aft) {
  const paths = [];
  paths.push({ d: 'M32 2 Q35 5 35 11 L35 29 L33 37 L31 37 L29 29 L29 11 ' +
                  'Q29 5 32 2 Z' });                       // body
  paths.push({ d: poly([[4, 15], [60, 15], [60, 19], [4, 19]]) });   // wing
  paths.push({ d: poly([[23, 33], [41, 33], [41, 36], [23, 36]]) }); // stab
  const eng = x => {
    paths.push({ d: poly([[x - 2, 9], [x + 2, 9], [x + 1.6, 19],
                          [x - 1.6, 19]]) });              // nacelle
    paths.push({ d: 'M' + P2(x - 5, 8) + ' L' + P2(x + 5, 8), w: 1.8 });
  };
  if (nose) paths.push({ d: 'M25 2 L39 2', w: 1.8 });      // the nose prop
  // G2790: the push-pull's pusher, behind the cabin between the booms
  if (aft) {
    paths.push({ d: poly([[24, 19], [25, 33], [26, 33], [27, 19]]) });  // port boom
    paths.push({ d: poly([[37, 19], [38, 33], [39, 33], [40, 19]]) });  // starboard boom
    paths.push({ d: 'M26 24 L38 24', w: 1.8 });             // the aft prop
  }
  if (wingN === 2) { eng(17, 0); eng(47, 0); }
  if (wingN === 4) { eng(12, 0); eng(22, 0); eng(42, 0); eng(52, 0); }
  return { vb: '0 0 64 40', paths };
}

// swatch tiles carry their colour and no drawing
const iconSwatch = hex => ({ vb: '0 0 64 40',
  paths: [{ d: 'M6 4 L58 4 L58 36 L6 36 Z', fill: '#' + hex.toString(16).padStart(6, '0') }] });

// simple glyphs for the rest
const ICON = {
  engElectric: { vb: '0 0 64 40', paths: [{ d: 'M36 2 L20 24 L30 24 L26 38 L44 16 L33 16 Z' }] },
  // a turboprop: the long can, the fat gearbox at the front, two stacks
  engTurbine: { vb: '0 0 64 40', paths: [{ d: 'M18 14 L54 14 L54 26 L18 26 Z' },
    { d: 'M8 11 L18 11 L18 29 L8 29 Z' }, { d: 'M4 16 L8 16 L8 24 L4 24 Z' },
    { d: 'M20 14 L24 6 L30 6 L26 14 Z' }, { d: 'M20 26 L24 34 L30 34 L26 26 Z' }] },
  engFlat: { vb: '0 0 64 40', paths: [{ d: 'M24 14 L40 14 L40 26 L24 26 Z' },
    { d: 'M4 16 L24 16 L24 24 L4 24 Z' }, { d: 'M40 16 L60 16 L60 24 L40 24 Z' }] },
  engInline: { vb: '0 0 64 40', paths: [{ d: 'M26 20 L38 20 L38 34 L26 34 Z' },
    { d: 'M28 6 L36 6 L36 20 L28 20 Z' }, { d: 'M40 24 a6 8 0 1 0 0.1 0', w: 1 }] },
  engVee: { vb: '0 0 64 40', paths: [{ d: 'M26 26 L38 26 L38 36 L26 36 Z' },
    { d: 'M26 26 L12 6 L20 4 L32 24 Z' }, { d: 'M38 26 L52 6 L44 4 L32 24 Z' }] },
  engRadial: { vb: '0 0 64 40', paths: [{ d: 'M32 20 a7 7 0 1 0 0.1 0' },
    ...[0, 1, 2, 3, 4, 5, 6].map(i => {
      const a = i * Math.PI * 2 / 7 - Math.PI / 2;
      return { d: 'M' + P2(32 + Math.cos(a) * 9, 20 + Math.sin(a) * 9) +
                  ' L' + P2(32 + Math.cos(a) * 17, 20 + Math.sin(a) * 17), w: 2 };
    })] },
  mountNose: iconSide({ canopy: 'screen', deck: 'cabin', gear: 'none', prop: true }),
  boomTwin: iconSide({ canopy: 'none', gear: 'none', tail: 'twin', pod: true }),
  // the covering tiles: a closed pod, and the same pod as a bare truss
  coverSkin: { vb: '0 0 64 40', paths: [{ d: 'M6 20 Q14 8 32 8 Q52 8 58 20 Q52 32 32 32 Q14 32 6 20 Z' }] },
  coverOpen: { vb: '0 0 64 40', paths: [
    { d: 'M6 20 Q14 8 32 8 Q52 8 58 20 Q52 32 32 32 Q14 32 6 20 Z', w: 1 },
    { d: 'M14 12 L50 28', w: 1 }, { d: 'M14 28 L50 12', w: 1 },
    { d: 'M32 8 L32 32', w: 1 }, { d: 'M20 10 L20 30', w: 1 }, { d: 'M44 10 L44 30', w: 1 }] },
  mountPusher: { vb: '0 0 68 40', paths: [{ d: 'M8 16 Q20 10 32 16 L32 26 Q20 30 8 26 Z' },
    { d: 'M32 21 L58 19' }, { d: 'M34 10 L34 30', w: 1 }] },
  // which way a wing engine faces: a nacelle on the wing line, the disc
  // ahead (puller) or behind (pusher); 'as the mount' shows both, dimmed
  aimPull: { vb: '0 0 64 40', paths: [{ d: 'M4 19 L60 19 L60 22 L4 22 Z' },
    { d: 'M26 13 L40 13 L40 27 L26 27 Z', w: 1 }, { d: 'M24 6 L24 34', w: 1.6 }] },
  aimPush: { vb: '0 0 64 40', paths: [{ d: 'M4 19 L60 19 L60 22 L4 22 Z' },
    { d: 'M24 13 L38 13 L38 27 L24 27 Z', w: 1 }, { d: 'M40 6 L40 34', w: 1.6 }] },
  aimMount: { vb: '0 0 64 40', paths: [{ d: 'M4 19 L60 19 L60 22 L4 22 Z' },
    { d: 'M26 13 L38 13 L38 27 L26 27 Z', w: 1 }, { d: 'M24 8 L24 32', w: 0.8 },
    { d: 'M40 8 L40 32', w: 0.8 }] },
  // the over-the-wing pusher: a pod, the wing line, a pylon and a disc above
  mountWingTop: { vb: '0 0 68 40', paths: [{ d: 'M8 24 Q20 18 34 24 L34 32 Q20 36 8 32 Z' },
    { d: 'M14 22 L62 22', w: 2 }, { d: 'M34 22 L36 12 L44 12', w: 1 },
    { d: 'M46 4 L46 20', w: 1 }] },
  fixed: { vb: '0 0 64 40', paths: [{ d: 'M30 6 L34 6 L34 24 L30 24 Z' },
    { d: 'M32 26 a5 5 0 1 0 0.1 0', w: 1 }] },
  retract: { vb: '0 0 64 40', paths: [{ d: 'M30 6 L34 6 L34 14 L30 14 Z' },
    { d: 'M34 14 L48 24', w: 1 }, { d: 'M48 24 a5 5 0 1 0 0.1 0', w: 1 }] },
  suspBungee: { vb: '0 0 64 40', paths: [{ d: 'M20 8 L44 8', w: 2 },
    ...[0, 1, 2, 3].map(i => ({ d: 'M' + (24 + i * 5) + ' 8 a2.5 4 0 1 0 0.1 0', w: 1 })),
    { d: 'M32 16 L32 34', w: 1 }] },
  suspSpring: { vb: '0 0 64 40', paths: [{ d: 'M14 8 Q32 26 50 8', w: 2 },
    { d: 'M14 12 Q32 30 50 12', w: 1 }] },
  suspOleo: { vb: '0 0 64 40', paths: [{ d: 'M28 6 L36 6 L36 20 L28 20 Z' },
    { d: 'M30 20 L34 20 L34 34 L30 34 Z' }, { d: 'M26 22 L38 26', w: 1 }] },
  fairNone: { vb: '0 0 64 40', paths: [{ d: 'M32 8 L32 22', w: 1 },
    { d: 'M32 22 a6 6 0 1 0 0.1 0', w: 1 }] },
  fairSpat: { vb: '0 0 64 40', paths: [{ d: 'M32 8 L32 20', w: 1 },
    { d: 'M20 24 Q32 14 46 24 L40 32 L24 32 Z' }] },
  fairFull: { vb: '0 0 64 40', paths: [{ d: 'M28 6 Q20 22 22 30 L44 30 Q44 14 34 6 Z' }] },
  conCompo: { vb: '0 0 64 40', paths: [{ d: 'M8 8 L56 8 L56 32 L8 32 Z', w: 1 },
    { d: 'M8 20 Q32 12 56 20', w: 1 }, { d: 'M8 26 Q32 18 56 26', w: 1 }] },
  conTube: { vb: '0 0 64 40', paths: [{ d: 'M8 10 L56 10 L56 30 L8 30 Z', w: 1 },
    { d: 'M8 10 L24 30 M24 30 L40 10 M40 10 L56 30', w: 1 }] },
  conPly: { vb: '0 0 64 40', paths: [{ d: 'M8 8 L56 8 L56 32 L8 32 Z', w: 1 },
    { d: 'M14 8 L14 32 M26 8 L26 32 M38 8 L38 32 M50 8 L50 32', w: 1 }] },
  // (WEIGHT STUDY L4) the soft shell: a tent's poles bowed under its cloth
  conSoft: { vb: '0 0 64 40', paths: [{ d: 'M8 32 Q32 2 56 32', w: 1 }, { d: 'M16 32 Q32 12 48 32', w: 1 },
    { d: 'M8 32 L56 32', w: 1 }, { d: 'M12 26 Q32 10 52 26', w: 0.6 }] },
  conAlu: { vb: '0 0 64 40', paths: [{ d: 'M8 8 L56 8 L56 32 L8 32 Z', w: 1 },
    { d: 'M8 20 L56 20', w: 1 },
    ...[12, 22, 32, 42, 52].map(x => ({ d: 'M' + x + ' 11 a1 1 0 1 0 0.1 0', w: 1 })),
    ...[12, 22, 32, 42, 52].map(x => ({ d: 'M' + x + ' 27 a1 1 0 1 0 0.1 0', w: 1 }))] },
  seatTube: { vb: '0 0 64 40', paths: [{ d: 'M22 6 L26 6 L26 24 L44 24 L44 34 L18 34 L18 24 L22 24 Z', w: 1 }] },
  seatShell: { vb: '0 0 64 40', paths: [{ d: 'M24 4 Q18 20 22 26 L42 26 L44 34 L18 34 Q14 18 24 4 Z' }] },
  seatAirliner: { vb: '0 0 64 40', paths: [{ d: 'M22 4 L30 4 L30 24 L46 24 L46 34 L18 34 L18 4 Z' },
    { d: 'M22 8 L28 8', w: 1 }] },
  boomLoft: { vb: '0 0 68 40', paths: [{ d: 'M6 14 Q30 10 62 17 L62 23 Q30 30 6 28 Z' }] },
  boomRod: { vb: '0 0 68 40', paths: [{ d: 'M6 14 Q18 10 30 16 L30 26 Q18 30 6 28 Z' },
    { d: 'M30 20 L62 19 L62 22 L30 24 Z' }] },
  schemeBare: { vb: '0 0 64 40', paths: [{ d: 'M6 10 L58 10 L58 30 L6 30 Z', w: 1 }] },
  schemeTrim: { vb: '0 0 64 40', paths: [{ d: 'M6 10 L58 10 L58 30 L6 30 Z', w: 1 },
    { d: 'M6 24 L58 20 L58 24 L6 28 Z' }] },
  schemeSweep: { vb: '0 0 64 40', paths: [{ d: 'M6 10 L58 10 L58 30 L6 30 Z', w: 1 },
    { d: 'M6 18 Q30 26 58 14 L58 24 Q30 34 6 28 Z' }] },
};
// THE SEAT STYLES (SEATS, 2026-11-02): [label, icon, note, recline, squab tilt] per seatType, in SEAT_PRESETS order
// (tools/_seat_gen.js; GEN_SEAT_TYPES names their mass rows). GATE SEATS holds the three tables to one order.
const SEAT_STYLES = [
  ['Tube & sling',      'seatTube',     'a welded tube frame, laced canvas, a loose cushion', 12, 4],
  ['Carbon bucket',     'seatShell',    'a moulded carbon bucket on two rails', 22, 6],
  ['Vintage airliner',  'seatAirliner', 'a deep reclining day seat, buttoned, a linen headrest cover', 14, 4],
  ['Touring',           'seatAirliner', 'cloth and vinyl on a frame running on rails', 13, 4],
  ['Sculpted sport',    'seatShell',    'a gloss shell, leather bolsters, contrast stitching', 18, 5],
  ['Executive leather', 'seatAirliner', 'rolled-pleat leather, a headrest on posts, an armrest', 15, 4],
  ['Ultralight sling',  'seatTube',     'a bent alloy frame and a laced canvas sling', 16, 6],
  ['Aerobatic recline', 'seatShell',    'a carbon shell lying back, a parachute in it', 38, 10],
  ['Vintage crew',      'seatShell',    'a riveted bucket with arms; its cabin takes the vintage airliner seat', 14, 4],
  ['Heavy-duty work',   'seatShell',    'a crash-rated bucket under a sheepskin, on height tracks', 11, 5],
  ['Woven cane',        'seatShell',    'a rattan tub on ash bearers, a leather cushion', 9, 3],
  ['Reclined tub',      'seatShell',    'a moulded pan and an adjustable backrest board', 40, 16],
  ['Folding canvas',    'seatTube',     'a light frame on floor hinges, a canvas seat and strap back', 10, 3],
  ['Parachute bucket',  'seatShell',    'a deep resin bucket for a seat-pack parachute', 13, 6],
  ['Bush utility',      'seatTube',     'a tube frame, a pressed back panel, channel-pleated cushions', 12, 4],
];

// ---------------------------------------------------------------------------
// THE CLASSES (§5.2). Five live, three declared with the §5.2 decision's own
// reason. The figures are game-facing approximations of the real categories,
// and the class is A LABEL, NOT A CONSTRAINT — an ultralight that weighs
// 900 kg is gameplay information, not an error. The writes lean on the page's
// own measured cabin numbers (the seating STARTER table in _cage_page5.js)
// rather than inventing new ones.
//
// `preset` is an ENGINE PRESET NAME, applied through the same edge-detected
// `engPreset` mechanism the row uses, so a class cannot fit an engine the
// panel could not.
// ---------------------------------------------------------------------------
// 2026-09-04: the envelope opened for the SAILPLANE — clampSpec holds the wing
// to 6.5–18 m span and 0.80–2.10 m chord now (aspect ratio to 20); the
// utility class stays out for its own measured reason.
const ENV_REASON = 'outside the buildable envelope: clampSpec holds the wing ' +
  'to 6.5–18 m span and 0.80–2.10 m chord';
const UTIL_REASON = 'the R-1830 class: no airframe the clamps allow can carry ' +
  'it (measured 2026-08-31 — the tourer could not be landed); wants the ' +
  'heavy-structure chantier';

// THE CABIN WIDTHS ARE CAGE UNITS, NOT METRES (2026-09-11, the user: "you
// underestimate systematically the required cabin width by about 50 cm").
// They were written as though they were metres — the 2026-09-04 note below
// reasons out loud in metres ("1.12 m across at the waist") off a `halfW` of
// 0.56 — and `halfW` is not in metres: every cage length is multiplied by
// FS = CAGE_UNIT x planeScale, and the page's aeroplane is authored at
// planeScale 0.745. So every birth cabin came out a QUARTER narrower than
// the number that was reasoned about: 0.83 m across for a side-by-side two
// seater, 0.88 m for a four seater. Nothing said so, because the sliders
// print metres and nobody reads a seed.
//
// Corrected, and then widened to what the aeroplane actually needs, in metres
// across the waist (the roof keeps its own ~0.84 of the waist):
//   ul1  0.70   a single seat with a pair of shoulders in it
//   ulm  1.27   two abreast
//   lsa  1.30   two abreast, a little more elbow than a microlight
//   eab  0.78   tandem — one pair of shoulders, more frame around them
//   n23  1.37   four seats, two abreast (a real 172 is 1.00 and reads mean)
//   sail 0.67   one seat under a canopy
// which is +0.16 to +0.49 m on what was built, and the classes people
// actually fly two-up gain the ~0.5 m the report names.
// THE BODY NARROWS ON THE WAY AFT (2026-09-11, the user: "you should use the
// taper and boom narrowing more often (or curved, do not remember the exact
// term — cintred?)"). Two mechanisms the loft has had for chantiers and the
// birth flow has never asked for, and between them they are the difference
// between an aeroplane and an extruded box:
//
//   THE TAPER SECTION (G26) — the tightening bay between the aft cabin
//   pillar and the boom, with its own pillar pair and its own materials.
//   `taperW` pulls its aft ring in, so the fuselage stops being cabin-wide
//   where the cabin stops. It was reached only by a rod boom, a twin boom
//   and a pusher, which is to say by three archetypes out of twenty-five.
//
//   THE MID-BOOM RING (`boomMid`) — the CINTRE. A lofted boom is one C1 span
//   between the taper and the tailpost and therefore cannot waist: it runs
//   straight, which is what a Cub-alike's flank looked like from above. One
//   control ring at 38 % of the run, pinched to 0.86 of the line it would
//   otherwise hold, bends the whole boom into the concave run every fabric
//   fuselage actually has.
//
// IT RIDES THE CLASS SEED, not a tile's live `writes`, and deliberately: a
// seed is one-shot (birth and explicit request), so this reaches every
// aeroplane the shed builds for itself and never overwrites a taper somebody
// has since dialled by hand. The taper is ADDITIVE — the aeroplane grows by
// `taperLen` — which is why the number is modest and stated here rather than
// hidden in six copies.
const SHAPE_SEED = { taperOn: 1, taperLen: 0.55, taperW: 0.78,
                     boomMidOn: 1, boomMidT: 0.38, boomMidPinch: 0.86 };

// HULL-B7: a hull's section at the step (deadrise, chine roundness, with or without the step's notch in the keel line
// under it) - drawn, as the section tiles are, from the numbers the option writes
function iconHull(beta, round, step) {
  const t = Math.tan(beta * Math.PI / 180), cx = 32, top = 8, w = 20, yC = 26, yK = Math.min(37, yC + w * t);
  const pts = [[cx - w, top], [cx - w, yC - 6 * round]];
  if (round > 0) for (let i = 1; i <= 4; i++) { const a = i / 4; pts.push([cx - w + 4 * round * a, yC - 6 * round + 6 * round * a]); }
  pts.push([cx, yK]);
  for (let i = pts.length - 2; i >= 0; i--) pts.push([2 * cx - pts[i][0], pts[i][1]]);
  const paths = [{ d: poly(pts) }];
  if (step) paths.push({ d: 'M' + P2(cx - 6, yK - 1) + ' L' + P2(cx + 6, yK - 1), w: 1 });
  return { vb: '0 0 64 40', paths };
}
const HULL_OFF = P => +P.hullOn ? null : 'a hull form shapes a boat: pick Undercarriage > Hull first';
// THE AERODYNAMIC NOSE, AS A SHAPE AND NOT ONLY A SWITCH (2026-09-11, the
// user's own recipe: "increase the length, increase the cowl count, max the
// tip collapse, adjust the droop so the tip is in line with the fuselage,
// play with bulge and ease"). `noseFinish` alone only takes the firewall face
// off; the nose behind it is still sized for an engine, so it ends in a blunt
// bullet. These are the five numbers that make it a nose:
//   noseLen    0.95 cage (0.71 m) — long enough to run out
//   cowlLoops  4 — "several rings"; the row goes to 5 now
//   noseTip    0.98 — the clamp's own maximum, the last ring on the deck line
//   noseDroop  0.10 — the tip pulled down onto the fuselage's own line
//   ease/bulge 0.62 / 1.06 — the lag between z and the dims that makes the
//              outline convex, and a little fullness at the shoulder
// G3915: THE POD NACELLE (the user, 4 Nov, sketching it over the render: "why do you go down with your cowl? ...
// it looks better, no need for your complex shape there"). The over-the-wing engine's cowl, when it is turned on,
// is a POD round the engine (fitted: its size the engine's, _cage_cowl.js nacelleOfEngine) - so the mount writes
// the pod's STYLE once: a straight barrel continuing the nacelle's lines (no top-line sweep, no axis rise, the
// section round and level), closing only at the very end onto the spinner (a short bowl that bends late), no
// openings at the propeller's end (the air comes in at the nacelle's nose: the inlet rows), no cheeks, no cut-out.
// Every value stays the cowl's own row, the builder's to move.
// HULL-B9 (the user, 4 Nov, again over the render: "Adopt the linear design I corrected first, including on the
// wings" - the sketch: the cowl a straight barrel to the propeller, the tail cone after it): no bowl onto the
// spinner. The barrel holds its section to the propeller's end and closes in a 5 cm rounded lip onto a flat face
// round the spinner (lidLen 0.05, the bend at its last 8 %: lidShoulder 0.92, the end control on the barrel's
// line: lidRound 0.96). The over-the-wing pod and the wing nacelles (Twin, Four) wear the same rows
const NACELLE_POD = { cw_deckSweep: 0, cw_keelSweep: 0, cw_waistSweep: 0, cw_waist: 0, cw_lidRise: 0, cw_faceRise: 0,
                      cw_deckH: 1, cw_keelH: 1, cw_lidShoulder: 0.92, cw_lidLen: 0.05, cw_lidRound: 0.96, cw_lidMode: 1,
                      cw_sqAftTop: 0.55, cw_sqAftBot: 0.55, cw_sqFrontTop: 0.55, cw_sqFrontBot: 0.55,
                      cw_apMode: 0, cw_scoopOn: 0, cw_lobeN: 0, cw_cutSpan: 0, cw_aftMode: 1 };
const NOSE_AERO = { noseFinish: 1, noseLen: 0.95, cowlLoops: 4, noseTip: 0.98,
                    noseDroop: 0.10, cowlEase: 0.62, cowlBulge: 1.06 };
// ...and the same set as IDENTITIES when the predicate is false, so a row
// that must decide the nose (the engine COUNT, which can put the engine back
// on it) never undoes a loft the builder has dialled.
function noseAeroWhen(pred) {
  const out = {};
  for (const k of Object.keys(NOSE_AERO))
    out[k] = P => (pred(P) ? NOSE_AERO[k] : P[k]);
  return out;
}

const CLASS_ROWS = [
  { value: 'rc', label: 'RC model', note: 'park flyer → large sport',
    inactive: ENV_REASON, icon: iconSide({ canopy: 'none', gear: 'trike', prop: true }) },
  // MEASURED (2026-08-31): the Rotax 277 cannot climb what the cage BILLS
  // for even the smallest buildable airframe — empty 208 kg where a US-103
  // frame is ~115, climbRate 0.09 m/s, take-off rejected by the test pilot.
  // The class fits the 582 until a lighter-structure chantier exists; the
  // 277 stays on the family list for builders who want to learn why.
  // G292: BIRTH-ONLY. Everything the class pours over the sliders is its
  // SEED; birth and the archetypes compose it, and nothing else reads the
  // table — the tile, its label and `meta.class` are retired
  { value: 'ul1', label: 'Ultralight (single seat)', note: '~180 kg · 1 seat',
    icon: iconSide({ canopy: 'none', deck: 'turtle', gear: 'tail', pod: true, prop: true }),
    seed: { cage: Object.assign({}, SHAPE_SEED, {
                    wgSpan: 9.4, wgChord: 1.45, wgChordTip: 1.45,
                    seatLayout: 0, paxCount: 0, halfW: 0.47, roofHalfW: 0.38,
                    pilotLen: 0.42, intCons: 1, engPreset: 'rotax 582' }),
            spec: { fuel: { litres: 20 },
                    systems: { fit: 'minimal' }, cabin: { baggage: 0 } } } },
  { value: 'ulm', label: 'Microlight / ULM', note: '472–600 kg · 2 seats',
    icon: iconSide({ canopy: 'screen', gear: 'tail', prop: true }),
    // 2026-09-04 (the user: "your side by side setups are generally too
    // narrow, and the pilots stick out from the sides"), and again on
    // 2026-09-11 — the first pass wrote 0.56 believing it was half of 1.12 m
    // and it was half of 0.83 m (see the unit note above the table). 1.27 m
    // across the waist and 1.06 at the roof: two pairs of shoulders fit
    seed: { cage: Object.assign({}, SHAPE_SEED, {
                    wgSpan: 9.2, wgChord: 1.45, wgChordTip: 1.45,
                    seatLayout: 1, paxCount: 1, halfW: 0.85, roofHalfW: 0.71,
                    pilotLen: 0.42, paxLen: 0.91, intCons: 1,
                    engPreset: 'rotax 582' }),
            spec: { fuel: { litres: 50 },
                    systems: { fit: 'basic' }, cabin: { baggage: 10 } } } },
  { value: 'lsa', label: 'Light Sport', note: '600 kg · 2 seats · 45 kt stall',
    icon: iconSide({ canopy: 'half', gear: 'trike', prop: true }),
    seed: { cage: Object.assign({}, SHAPE_SEED, {
                    wgSpan: 9.0, wgChord: 1.40, wgChordTip: 1.15,
                    seatLayout: 1, paxCount: 1, halfW: 0.87, roofHalfW: 0.73,
                    pilotLen: 0.42, paxLen: 0.91, intCons: 3,
                    engPreset: 'rotax 912 (flat)' }),
            spec: { fuel: { litres: 65 },
                    systems: { fit: 'basic' }, cabin: { baggage: 15 } } } },
  { value: 'eab', label: 'Experimental (amateur-built)', note: 'Jodel · Cub · RV',
    icon: iconSide({ canopy: 'screen', deck: 'cabin', gear: 'tail', prop: true }),
    seed: { cage: Object.assign({}, SHAPE_SEED, {
                    wgSpan: 9.8, wgChord: 1.55, wgChordTip: 1.55,
                    seatLayout: 0, paxCount: 1, halfW: 0.52, roofHalfW: 0.42,
                    pilotLen: 0.42, paxLen: 0.85, intCons: 1,
                    engPreset: 'continental O-200' }),
            spec: { fuel: { litres: 70 },
                    systems: { fit: 'basic' }, cabin: { baggage: 20 } } } },
  { value: 'n23', label: 'Normal category', note: 'C172 · DR400 · 4 seats',
    icon: iconSide({ canopy: 'screen', gear: 'trike', prop: true }),
    seed: { cage: Object.assign({}, SHAPE_SEED, {
                    wgSpan: 11.0, wgChord: 1.60, wgChordTip: 1.15,
                    seatLayout: 1, paxCount: 3, halfW: 0.92, roofHalfW: 0.77,
                    pilotLen: 0.45, paxLen: 0.95, intCons: 3,
                    engPreset: 'lycoming IO-360' }),
            spec: { fuel: { litres: 120 },
                    systems: { fit: 'ifr' }, cabin: { baggage: 40 } } } },
  // WS-652 part 2 (the user, 25 Dec: "the generator does not allow for a heavier option, even though the button is
  // there. Could we get a starter for bigger planes like those?"): LIVE. UTIL_REASON (31 Aug) measured the R-1830 class
  // on the old 18 m box; the big box reaches 40 m since 7 Nov (GEN_WING_ENVELOPE.big) and the class seeds the 450 hp
  // R-985 instead. The single-engine seed is the user's Beaver C-IYUK (builds/player/beaver_c-iyuk_2026-12-10.json:
  // 14.63 x 1.60 m, halfW 0.92, paxLen 1.06, two bays, alloy, 318 L); a twin, three or four takes the user's Twin
  // Otter v2's frame in the generator (_new_plane.js UTIL_BIG). The AIRFRAME ONLY: the equipment a plane this size
  // carries is WS-650's default set by size (the generator's one hook, equipFor), never this seed's
  { value: 'util', label: 'Utility / cargo', note: 'Beaver · Twin Otter',
    icon: iconSide({ canopy: 'screen', gear: 'tail', radial: true, prop: true }),
    seed: { cage: Object.assign({}, SHAPE_SEED, {
                    wgSpan: 14.6, wgChord: 1.60, wgChordTip: 1.60,
                    seatLayout: 1, paxCount: 2, halfW: 0.92, roofHalfW: 0.90,
                    pilotLen: 0.46, paxLen: 1.00, intCons: 3,
                    // (the tail arm the user's Beaver carries: boom 6.3, tail 0.6 - the tile's 3.98 / 0.17 left the stab
                    // too short an arm for the flare and the full cabin together, ws652-3..3c)
                    boomLen: 6.3, tailLen: 0.6,
                    engPreset: 'P&W R-985' }),
            // (the Beaver's tank where the user's card has it, the nose bay; a twin's in the wing - UTIL_BIG)
            spec: { fuel: { litres: 320 },
                    systems: { fit: 'ifr' }, cabin: { baggage: 80 } } } },
  // 2026-09-04: LIVE (the user: "we have a sailplane model from the old days
  // ... and electrical engines"). A single seat under a full canopy, a slender
  // 15 m wing at 1.0 m chord tapering to 0.55, composite, no fuel — the
  // sustainer is electric.
  { value: 'sail', label: 'Sailplane / motorglider', note: '15–18 m span',
    icon: iconSide({ canopy: 'full', deck: 'turtle', gear: 'none', pod: true }),
    seed: { cage: Object.assign({}, SHAPE_SEED, {
                    wgSpan: 15.0, wgChord: 1.00, wgChordTip: 0.55,
                    seatLayout: 0, paxCount: 0, halfW: 0.45, roofHalfW: 0.36,
                    pilotLen: 0.42, intCons: 0, engPreset: 'FES sustainer' }),
            spec: { fuel: { litres: 0 },
                    systems: { fit: 'minimal' }, cabin: { baggage: 0 } } } },
];

// ---------------------------------------------------------------------------
// THE ROLES (§5.1). An INTENTION, not a geometry: what gives every other
// choice a meaning, and the hook P5 (missions) and P6 (the WHY report) will
// read. Writes are DEFAULTS AND NOTHING MORE — ROADMAP P8 §3's ruling stands,
// role never clamps.
//
// `targets` are DECLARED NOW AND READ BY NOTHING (the §5.1 decision): each in
// the unit genShakedown already returns for that key — speeds m/s, TORun m,
// climbRate m/s, climbGrad %, wingLoad kg/m², powerLoad kg/kW, staticMargin a
// fraction of chord, payload kg. GATE DESIGN holds the key set to the
// shakedown's own; GATE ARCHETYPES prints (never judges) the distance. RANGE
// and ENDURANCE are deliberately absent until the energy arc produces them.
// ---------------------------------------------------------------------------
const FLAP_IDX = { none: 0, plain: 1, slotted: 2, fowler: 3 };

// G292: BIRTH-ONLY, like the classes. The role's geometry is its SEED,
// composed at birth for every card that names one; the tile that used to
// claim the intention (G132's label) and `meta.role` are retired — the
// panel has no row that is a label and not a fact.
const ROLE_ROWS = [
  { value: 'bush', label: 'Bush', note: 'short field, rough ground, load',
    icon: iconSide({ canopy: 'screen', gear: 'tail', bigTyres: true, prop: true }),
    seed: { cage: { wgFlapType: FLAP_IDX.slotted, wgPos: 0, wgBrace: 0,
                    s1R: 0.26 } },
    // climbGrad is a FRACTION on the shakedown's sheet (measured 0.10 on
    // the Cub-alike run), not a percent — §5.1's whole point of declaring
    // targets in the instrument's own units, caught by the first printout
    targets: { TORun: 180, Vs: 13, climbGrad: 0.12 } },
  { value: 'touring', label: 'Touring', note: 'distance, comfort, speed',
    icon: iconSide({ canopy: 'screen', gear: 'trike', prop: true }),
    seed: { cage: { wgBrace: 1, wgFlapType: FLAP_IDX.plain, s1Fair: 1 },
            spec: { fuel: { litres: 90 } } },
    targets: { VCruise: 50, LD: 12, TORun: 420 } },
  { value: 'aerobatic', label: 'Aerobatic', note: 'strength and roll rate',
    icon: iconSide({ canopy: 'full', deck: 'turtle', gear: 'tail', prop: true }),
    seed: { cage: { wgPos: 2, wgBrace: 1, wgCamber: 0, wgTipX: 0,
                    wgAilSpan: 0.5, wgAilChord: 0.30,
                    wgFlapType: FLAP_IDX.none } },
    targets: { climbRate: 8, wingLoad: 60, staticMargin: 0.08 } },
  { value: 'glider', label: 'Glider', note: 'L/D above all',
    icon: iconSide({ canopy: 'full', deck: 'turtle', gear: 'none', pod: true }),
    seed: { cage: { wgBrace: 1, wgFlapType: FLAP_IDX.none, wgAilSpan: 0.45 },
            spec: { fuel: { litres: 5 } } },
    targets: { LD: 22, Vs: 16, wingLoad: 34 } },
  { value: 'cargo', label: 'Cargo', note: 'payload and volume',
    icon: iconSide({ canopy: 'screen', gear: 'tail', tail: 'conv', prop: true }),
    seed: { cage: { wgPos: 0, wgBrace: 0 },
            spec: { cargo: { len: 1.0 } } },
    targets: { payload: 350, TORun: 500, VCruise: 42 } },
  { value: 'trainer', label: 'Trainer', note: 'forgiving, cheap — the middle of everything',
    icon: iconSide({ canopy: 'screen', gear: 'trike', prop: true }),
    // the trainer deliberately seeds almost nothing: the middle of
    // everything IS the default aeroplane
    seed: { spec: { systems: { fit: 'basic' } } },
    targets: { Vs: 15, TORun: 300, staticMargin: 0.15 } },
];

// ---------------------------------------------------------------------------
// THE ENGINE MODELS (§6), lazily: ENG_PAGE loads after this file. The family
// of a preset is its own `arch` (default flat; electric marks itself), so the
// filter cannot disagree with what applying the preset builds.
// NOTE the CORRECTION to the spec, measured 2026-08-31: the two-stroke split
// ALREADY EXISTS and IS the inline row (`_eng_page.js` labels the arch
// 'inline (2-stroke)' and `_eng_mesh.js` forces twoStroke=1) — Rotax 277/582
// are its two models, not orphans. And `flat` has EIGHT models, not six.
// ---------------------------------------------------------------------------
function designEngineFamilies() {
  return [
    { value: 'electric', label: 'Electric', icon: ICON.engElectric,
      writes: { cage: { engPower: 1 } } },
    // 'Two-stroke (inline)' until 2026-09-05: since G165 the in-line holds
    // a Mikron and a Gipsy Major, both four-strokes, so the label lied
    { value: 'inline', label: 'Inline', icon: ICON.engInline,
      writes: { cage: { engPower: 0, eng_arch: 1 } } },
    { value: 'flat', label: 'Flat (boxer)', icon: ICON.engFlat,
      writes: { cage: { engPower: 0, eng_arch: 0 } } },
    // LIVE since 2026-09-05 (the V test): eng_arch 3 is the bench's fourth
    // layout, kM fitted on three published Vs, two of them registry rows,
    // and the mesh dresses it through the boxer's branch
    { value: 'vee', label: 'V engine', icon: ICON.engVee,
      writes: { cage: { engPower: 0, eng_arch: 3 } } },
    { value: 'radial', label: 'Radial', icon: ICON.engRadial,
      writes: { cage: { engPower: 0, eng_arch: 2 } } },
    // the turboprop (2026-09-05, TURBOPROP §9): the powertrain row's third
    // value, the way electric is its second
    { value: 'turbine', label: 'Turboprop', icon: ICON.engTurbine,
      writes: { cage: { engPower: 2 } } },
  ];
}

// preset name -> family key, from the preset table itself
function designPresetFamily(name) {
  const EP = gEngPage();
  const p = EP && EP.PRESETS && EP.PRESETS[name];
  return (p && p.arch) || 'flat';
}

// the model options, each carrying its family for the tile filter; `value`
// is the PRESET'S NAME — designApply resolves it to the panel's own index so
// a reordered preset list cannot silently re-engine every archetype.
// the custom engine (2026-09-05, the picker ruling): the option after the
// catalogue, in every family — no `family`, so the list filter keeps it
function designEngineModels() {
  const EP = gEngPage();
  if (!EP || !EP.PRESETS) return [];
  const custom = EP.CUSTOM_ENGINE || 'custom engine';
  // by increasing power (2026-09-06), the engine layer's own reading of
  // what flies — the list is the layer's order when the layer is loaded
  const names = Object.keys(EP.PRESETS).filter(n => n !== 'bare engine');
  const pw = (typeof window !== 'undefined') && window.CAGE_ENG_PRESET_POWER;
  if (pw) names.sort((a, b) => (pw(a) - pw(b)) || 0);
  return names.map(n => ({
    value: n, label: n, family: designPresetFamily(n),
    writes: { cage: { engPreset: n } },
  })).concat([{ value: custom, label: custom + ' — every geometry row is yours',
                writes: { cage: { engPreset: custom } } }]);
}

// engPreset is an INDEX into the panel's name list (the catalogue, then the
// custom engine) — the layer's SAVED order, which is the registry's, never
// the sorted order the tiles display (G195.1 sorted the tiles by power and
// designBake read the sorted list with the saved index: every card was born
// with some other card's engine — the Cub-alike on an RC outrunner, the
// ultralight on the A-65 — 2026-09-06, caught by the flight-test pass).
// ONE list for the write and the read-back, here.
function designPresetNames() {
  const EP = gEngPage();
  if (!EP || !EP.PRESETS) return [];
  return EP.presetNames ? EP.presetNames()          // NEW-SHAPES-1: the saved order's one keeper (_eng_page.js)
    : Object.keys(EP.PRESETS).filter(n => n !== 'bare engine').concat([EP.CUSTOM_ENGINE || 'custom engine']);
}
function designPresetIndex(name) {
  const i = designPresetNames().indexOf(name);
  return i >= 0 ? i : null;
}

// THE PART TILES' DRAWINGS (G2760). Same family as the tiles above — one
// outline, a few strokes, the renderer's stroke style — each a picture of
// the choice and not of a whole aeroplane.
//
// THE NOSE FRONT (G2770), the body's front end in side view: a flat
// firewall face (an engine bolts to it) or a faired, domed nose
function iconNoseFront(aero) {
  const body = aero ? 'M60 12 L22 12 Q6 13 5 20 Q6 27 22 28 L60 28'
                    : 'M60 12 L12 12 L12 28 L60 28';
  const paths = [{ d: body }];
  if (!aero) paths.push({ d: 'M12 12 L12 28', w: 2.6 });
  return { vb: '0 0 64 40', paths };
}
// THE CUT, on the fin in side view or the stab in plan view (the stab IS
// the fin laid flat, so it is the same drawing mirrored about its root):
// uncut is one sheet, hinge only is the sheet split on a straight line,
// horn balance gives the moving part a horn that reaches forward over the
// hinge at its tip.
function iconCut(surf, mode) {
  // the fin's pieces in side view, root on y = 26, tip at y = 6
  const whole = [[22, 26], [34, 6], [48, 6], [52, 26]];
  const front = mode === 2
    ? [[22, 26], [34, 6], [39, 6], [39, 12], [42.5, 12], [44.5, 26]]
    : [[22, 26], [34, 6], [42, 6], [44, 26]];
  const back = mode === 2
    ? [[41, 6], [48, 6], [52, 26], [46.5, 26], [44.5, 13.5], [41, 13.5]]
    : [[44, 6], [48, 6], [52, 26], [46, 26]];
  const pieces = mode === 0 ? [whole] : [front, back];
  if (surf !== 'stab') {
    return { vb: '0 0 64 40', paths: [{ d: 'M4 32 L60 32 L60 26 L4 24 Z', w: 1 }]
      .concat(pieces.map(p => ({ d: poly(p) }))) };
  }
  // plan view: the body along y = 20, one panel each side, the root on it
  const up = p => p.map(([x, y]) => [x, 4 + (y - 6) * 0.72]);
  const dn = p => p.map(([x, y]) => [x, 36 - (y - 6) * 0.72]);
  const paths = [{ d: 'M4 18.4 L60 18.4 L60 21.6 L4 21.6 Z', w: 1 }];
  for (const p of pieces) paths.push({ d: poly(up(p)) }, { d: poly(dn(p)) });
  return { vb: '0 0 64 40', paths };
}
// THE FIN'S EXTRAS: plain, the keel extension (the fin carried on under the
// tail cone) and the dorsal fillet (the leading edge run forward, low, along
// the deck)
function iconFinExtra(kind) {
  const paths = [{ d: 'M4 30 L60 30 L60 24 L4 22 Z', w: 1 },
                 { d: poly([[24, 24], [36, 6], [48, 6], [52, 24]]) }];
  if (kind === 'keel') paths.push({ d: poly([[44, 30], [58, 30], [57, 37], [50, 37]]) });
  if (kind === 'dorsal') paths.push({ d: 'M8 23 Q18 22 28 18 L24 24 Z' });
  return { vb: '0 0 64 40', paths };
}
// WHERE THE STAB SITS, in side view: on the boom's keel, on its deck, on the
// fin's tip, or across two booms (the tail seen from behind)
function iconSeat(mode) {
  if (mode === 3) return { vb: '0 0 64 40', paths: [
    { d: 'M12 26 a5 5 0 1 0 0.1 0', w: 1 }, { d: 'M52 26 a5 5 0 1 0 0.1 0', w: 1 },
    { d: poly([[10, 22], [12, 6], [15, 6], [15, 22]]) },
    { d: poly([[49, 22], [49, 6], [52, 6], [54, 22]]) },
    { d: 'M10 25 L54 25 L54 28 L10 28 Z' }] };
  const y = mode === 0 ? 29 : mode === 1 ? 20 : 4;
  return { vb: '0 0 64 40', paths: [
    { d: 'M4 30 L60 30 L60 22 L4 20 Z', w: 1 },
    { d: poly([[30, 22], [40, 6], [50, 6], [54, 22]]), w: 1 },
    { d: 'M34 ' + y + ' L62 ' + y + ' L62 ' + (y + 3) + ' L34 ' + (y + 3) + ' Z' }] };
}
// THE EXHAUST under a block: nothing, a stub off every port, the ports
// gathered into one pipe, the two-stroke's fat tuned chamber
function iconExhaust(mode) {
  const paths = [{ d: 'M12 8 L44 8 L44 20 L12 20 Z', w: 1 }];
  if (mode === 1) for (const x of [17, 25, 33, 41]) paths.push({ d: 'M' + x + ' 20 L' + x + ' 30', w: 2.4 });
  if (mode === 2) paths.push({ d: 'M17 20 Q19 30 30 31 M25 20 Q26 28 30 31 M33 20 Q32 28 30 31 M41 20 Q40 30 30 31', w: 1.6 },
                             { d: 'M30 31 L58 33', w: 2.4 });
  if (mode === 3) paths.push({ d: 'M24 20 Q24 28 30 29', w: 2 },
                             { d: 'M30 26 Q42 23 52 28 Q42 35 30 32 Z' },
                             { d: 'M52 30 L62 30', w: 1.6 });
  // the ejector stubs: short pipes swept back off the side, in pairs
  if (mode === 4) for (const x of [16, 22, 32, 38]) paths.push({ d: 'M' + x + ' 20 L' + (x + 5) + ' 27', w: 2.4 });
  return { vb: '0 0 64 40', paths };
}
// THE LEG, bare or under its streamline shroud
function iconLegFair(mode) {
  const paths = [{ d: 'M32 30 a7 7 0 1 0 0.1 0', w: 1 }];
  if (mode) paths.push({ d: 'M28 4 Q26 14 29 24 L35 24 Q38 14 36 4 Z' });
  else paths.push({ d: 'M32 4 L32 24', w: 2.4 });
  return { vb: '0 0 64 40', paths };
}
// THE STEERING, the wheel seen from above: fixed (straight, no link), linked
// (turned, a rod to the pedal), castor (turned, trailing behind its pivot)
// G3801: THE V FROM THE BOOMS, seen from behind - the two booms' sections and each one's panel, the way it runs (0 down
// & in, 1 down & out, 2 up & in, 3 up & out), a little wheel under a downward panel's tip
function iconBoomV(mode) {
  const up = mode >= 2, out = mode % 2 === 1, paths = [];
  for (const [bx, sg] of [[22, -1], [42, 1]]) {
    paths.push({ d: 'M' + (bx + 4) + ' 20 a4 4 0 1 0 -8 0 a4 4 0 1 0 8 0 Z' });
    const tx = bx + (out ? sg : -sg) * 13, ty = 20 + (up ? -11 : 11);
    paths.push({ d: 'M' + bx + ' 20 L' + tx + ' ' + ty, w: 2.6 });
    if (!up) paths.push({ d: 'M' + (tx + 2) + ' ' + (ty + 4) + ' a2 2 0 1 0 -4 0 a2 2 0 1 0 4 0 Z', w: 1 });
  }
  return { vb: '0 0 64 40', paths };
}
function iconSteer(mode) {
  const box = (cx, cy, a) => {
    const c = Math.cos(a), s = Math.sin(a);
    return poly([[-3, -8], [3, -8], [3, 8], [-3, 8]]
      .map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]));
  };
  if (mode === 0) return { vb: '0 0 64 40', paths: [
    { d: box(32, 20, 0) }, { d: 'M20 20 L44 20', w: 1 }] };
  if (mode === 1) return { vb: '0 0 64 40', paths: [
    { d: box(24, 20, 0.45) }, { d: 'M27 20 L52 20', w: 1 },
    { d: 'M52 14 L56 14 L56 26 L52 26 Z', w: 1 }] };
  // G3800: the lockable wheel (the castor, a pin through its pivot) and the skid (a sprung blade, its shoe on the ground)
  if (mode === 3) return { vb: '0 0 64 40', paths: [
    { d: 'M32 6 a2.4 2.4 0 1 0 0.1 0', w: 1 }, { d: 'M32 8.4 L32 16', w: 1.6 },
    { d: box(32, 24, 0) }, { d: 'M24 8.4 L40 8.4', w: 2.2 }] };
  if (mode === 4) return { vb: '0 0 64 40', paths: [
    { d: 'M14 10 Q34 12 46 30', w: 2.6 }, { d: 'M40 31 L54 31 L54 34 L40 34 Z' }, { d: 'M8 36 L58 36', w: 1 }] };
  return { vb: '0 0 64 40', paths: [
    { d: 'M32 6 a2.4 2.4 0 1 0 0.1 0', w: 1 }, { d: 'M32 8.4 L35 16', w: 1.6 },
    { d: box(37, 24, 0.4) }] };
}

// THE BRAKES (GEN_BRAKES): a wheel seen from the side; 0 none drawn, 1 a drum (an inner ring), 2 a disc with one
// caliper, 3 a disc with two calipers
function iconBrake(mode) {
  const ring = r => 'M' + P2(32 - r, 20) + ' a' + r + ' ' + r + ' 0 1 0 ' + (2 * r) + ' 0 a' + r + ' ' + r + ' 0 1 0 ' + (-2 * r) + ' 0 Z';
  const cal = (x, y) => ({ d: 'M' + P2(x - 3, y - 4) + ' L' + P2(x + 3, y - 4) + ' L' + P2(x + 3, y + 4) + ' L' + P2(x - 3, y + 4) + ' Z', w: 1 });
  const paths = [{ d: ring(16) }, { d: ring(4) }];
  if (mode === 1) paths.push({ d: ring(10), w: 1 });
  if (mode === 4) paths.push({ d: ring(7), w: 1 });   // (the sailplane's one small drum)
  if (mode >= 2 && mode <= 3) { paths.push({ d: ring(9), w: 1 }); paths.push(cal(32, 11)); }
  if (mode === 3) paths.push(cal(32, 29));
  return { vb: '0 0 64 40', paths };
}
// WS-240: HOW THE BRAKES ARE WORKED - a rudder pedal with the toe (0) or the heel (1) pressing, or a hand lever (2); and
// WHAT CARRIES THE FORCE - a hydraulic line with its drop (0), a cable over its pulley (1)
function iconBrakeCtl(mode) {
  const dot = (x, y) => ({ d: 'M' + P2(x - 2.4, y) + ' a2.4 2.4 0 1 0 4.8 0 a2.4 2.4 0 1 0 -4.8 0 Z' });
  if (mode === 2) return { vb: '0 0 64 40', paths: [{ d: 'M22 34 L42 34', w: 1 }, { d: 'M30 34 L40 9', w: 2.4 }, { d: 'M37.5 7 L44 10', w: 3.4 }, dot(30, 34)] };
  return { vb: '0 0 64 40', paths: [{ d: 'M24 34 L44 34', w: 1 }, { d: 'M30 34 L36 8 L42 9 L36 34', w: 1.6 }, mode === 1 ? dot(33, 30) : dot(38, 12)] };
}
function iconBrakeLine(mode) {
  if (mode === 1) return { vb: '0 0 64 40', paths: [{ d: 'M26 14 a6 6 0 1 0 0.1 0', w: 1.2 }, { d: 'M8 8 L26 8 M32 14 L32 34 L56 34', w: 1.2 }] };
  return { vb: '0 0 64 40', paths: [{ d: 'M8 12 L46 12 Q52 12 52 18 L52 34', w: 3 }, { d: 'M30 20 Q26 26 30 28 Q34 26 30 20 Z', w: 1 }] };
}
// THE CARCASS in section, as the tyre meets the ground: a standard tyre, the
// tundra's fat round balloon, a slim one — each round its rim
function iconCarcass(mode) {
  // MONOWHEEL: the bicycle wheel - a thin tyre ring, its spokes
  if (mode === 3) {
    const sp = [];
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; sp.push({ d: 'M32 20 L' + P2(32 + 13 * Math.cos(a), 20 + 13 * Math.sin(a)), w: 0.6 }); }
    return { vb: '0 0 64 40', paths: [{ d: 'M17 20 a15 15 0 1 0 30 0 a15 15 0 1 0 -30 0 Z', w: 2.2 }].concat(sp) };
  }
  const ell = (rx, ry) => 'M' + P2(32 - rx, 20) + ' a' + rx + ' ' + ry +
    ' 0 1 0 ' + (2 * rx) + ' 0 a' + rx + ' ' + ry + ' 0 1 0 ' + (-2 * rx) + ' 0 Z';
  const rx = mode === 1 ? 17 : mode === 2 ? 5 : mode === 3 ? 8 : 9;
  const ry = mode === 1 ? 17 : mode === 3 ? 18 : 15;
  return { vb: '0 0 64 40', paths: [{ d: ell(rx, ry) },
    { d: 'M' + P2(32 - Math.min(rx - 2, 6), 14) + ' L' + P2(32 + Math.min(rx - 2, 6), 14) +
         ' L' + P2(32 + Math.min(rx - 2, 6), 26) + ' L' + P2(32 - Math.min(rx - 2, 6), 26) + ' Z', w: 1 }] };
}

// ---------------------------------------------------------------------------
// THE ROWS (§5, with the 2026-08-31 verification's corrections applied).
//
//   key      stable id (a param key where one param carries the row)
//   kind     'discriminator' | 'starter' | 'field'
//   group    the tile grid's headings, in DESIGN_GROUPS order
//   status   'live' | 'declared' — GATE DESIGN counts both
//   help     ONE line under the row heading (per-tile prose turns a grid
//            into a form — §8.2)
//   read     (P, S) => the option value currently in force; S is the game
//            spec (may be null on the first host)
//   options  [{ value, label, icon, note?, writes?, inactive?, def? }]
//            `def: true` marks the option that IS the current sole live
//            state and therefore writes nothing (the mount's 'nose').
//            G2760: `hide(P)` leaves an option off the grid in a state where
//            it means nothing (it still lights when it is what P holds);
//            `after()` runs once the writes are in, before the build — a
//            door into a layer that sizes on the next build (the cowl presets)
//   twin     (G2760) the panel rows this tile IS. The editor draws the tile
//            in the first of those rows' slots, shows/hides it by that row's
//            own rules, and never draws the rows — one control per choice
//            (the user: "hunt for redundancy between icons and lists ... we
//            should remove the drop-down equivalent options"). GATE DESIGN
//            holds every twin key real and written by the tile.
//   slot     (G2760) a part's detail, drawn only in its twin's slot — never
//            in the Custom-build grid nor at the head of a column
//   grid     false: a head-of-column tile the Custom-build grid leaves out
//   when(P)  the head tile shows only while this holds (twins follow their
//            row's own rules instead)
//
// ONE CLICK APPLIES (G2760, the user: "all buttons should work the same,
// click and apply, at once"). The starter's second click is gone from the
// renderer; what stays of the starter contract is the one-step UNDO.
//
// NOT ROWS, by ruling:
//   name             the save-slot name IS meta.name (G65, garage.js — a
//                    birth-flow name field would be a second writer)
//   cabin.seating    DERIVED by the join from paxCount + seatLayout (§5.3)
//   cabin.pilots/pax LOADINGS, not birth settings
// ---------------------------------------------------------------------------
// SEA-OFF (SEAPLANES-LAND 8 Nov): the merge's new tiles and options stand behind the lab switch, as its rows do
// (_cage_gear.js RETRACT_LAB, CAGE_LAB_ROWS): off in the player's page, on in node and with the dev toggle. An option
// the build already holds still shows (design_flow tileGrid: a saved value is never hidden)
const SEA_LAB = () => !(typeof window !== 'undefined' && window.CAGE_RETRACT_LAB) || window.CAGE_RETRACT_LAB();
const DESIGN_GROUPS = ['identity', 'cabin', 'structure', 'wing', 'propulsion',
                       'tail', 'undercarriage', 'livery'];

const DESIGN_ROWS = [

  // ---- identity -----------------------------------------------------------
  { key: 'reg', label: 'Registration', kind: 'field', group: 'identity',
    status: 'live', help: 'painted along the boom; paint.regX places it',
    specPath: ['meta', 'reg'], maxLen: 8 },

  // G292: role and class are NOT ROWS any more (the user: "retire the role
  // and size class options"). G132 had made them labels — a pick wrote
  // meta.role / meta.class and nothing else, the seed rode a pill — and a
  // tile that is a label and not a fact is a tile the panel does not need.
  // The tables live on as BIRTH_ROWS below: the archetypes' recipes.

  // ---- cabin --------------------------------------------------------------
  { key: 'seatLayout', label: 'Seat arrangement', kind: 'discriminator',
    group: 'cabin', status: 'live',
    // G180: the ROW, in the cockpit and in every passenger bay. Tandem is
    // retired — it is a single row with one bay — and an older build's 2
    // reads as single (cageFromSpec migrates the saved value).
    help: 'the row every section seats — the cockpit and each passenger ' +
          'bay; a tandem is a single row with a bay behind it',
    read: P => { const v = Math.round(P.seatLayout); return v === 2 ? 0 : v; },
    options: [
      { value: 0, label: 'Single', icon: iconSeats('single'),
        writes: { cage: { seatLayout: 0 } } },
      { value: 1, label: 'Side-by-side', icon: iconSeats('side'),
        writes: { cage: { seatLayout: 1 } } },
    ] },

  // labelled by what they BUILD: each bay is a section of fuselage, and
  // (G180) each seats the cockpit's row — who actually sits there is the
  // bay's own `paxOcc<n>` row in the editor, not this tile's business
  { key: 'paxCount', label: 'Passenger bays', kind: 'discriminator',
    group: 'cabin', status: 'live',
    help: 'each bay is fuselage you pay for and seats a row as wide as the ' +
          'cockpit’s; who is aboard is set bay by bay',
    read: P => Math.round(P.paxCount),
    options: [0, 1, 2, 3, 4].map(n => ({
      value: n, label: n === 0 ? 'No bay' : n + (n === 1 ? ' bay' : ' bays'),
      icon: iconSeats(null, n), writes: { cage: { paxCount: n } } })) },

  // TWO questions, not one (§5.3): `canopy` is the glazing, `mirror` is what
  // the top of the fuselage does BEHIND the cockpit, and all four
  // combinations are real aeroplanes.
  //
  // The half/full bubble pair is ONE discriminator value plus a STARTER over
  // the shell's own controls. CORRECTED against _cage_gen.js (2026-08-31):
  // `bubH` rises off the SILL RAILS and its floor is 0.2 (the "0 = flush"
  // prose the spec quoted belongs to the DEAD spec.cabin.canopy.height) — so
  // a half-bubble is bubH near the floor with bubW flush, not a zero.
  { key: 'canopy', label: 'Canopy style', kind: 'discriminator',
    group: 'cabin', status: 'live', arm: true,
    // arm (G132): the bubble pair writes bubH/bubW/canLoops — a hand-tuned
    // hood deserves the same warning a starter gives, whatever the kind
    help: 'convertible and open stay on the slider (kept for later)',
    // G267: ONE BUBBLE (the user: "there's really no difference between
    // full bubble and half bubble options as far as I can see, apart from an
    // initial bubble setting"). The pair differed only in the starting
    // bubH/bubW it wrote; the hood's height is the slider's. The full's
    // numbers are the ones kept; the archetypes that said 'half' or 'full'
    // say 'bubble'.
    read: P => {
      const c = Math.round(P.canopy);
      if (c !== 3) return c === 0 ? 'screen' : null;
      return 'bubble';
    },
    options: [
      { value: 'screen', label: 'Windscreen',
        icon: iconSide({ canopy: 'screen', gear: 'none' }),
        note: 'no cut, no shell — the body’s own glazing',
        writes: { cage: { canopy: 0 } } },
      { value: 'bubble', label: 'Bubble',
        icon: iconSide({ canopy: 'full', gear: 'none' }),
        note: 'a blown hood — its height is the slider’s',
        writes: { cage: { canopy: 3, bubH: 0.79, bubW: 1.25, canLoops: 1 } } },
    ] },

  // the key stays `mirror` (it rides spec.cage into every save; renaming it
  // is a migration, renaming the LABEL is a string — §5.3's own ruling). The
  // label is the shape, not the mechanism.
  { key: 'mirror', label: 'Body & deck', kind: 'discriminator',
    group: 'cabin', status: 'live', twin: ['mirror'],
    help: 'what the fuselage top does behind the cockpit',
    read: P => Math.round(P.mirror),
    options: [
      { value: 0, label: 'Cabin',
        icon: iconSide({ canopy: 'screen', deck: 'cabin', gear: 'none' }),
        note: 'the roof runs aft to the boom — Cub, C172',
        writes: { cage: { mirror: 0 } } },
      { value: 1, label: 'Turtledeck',
        icon: iconSide({ canopy: 'full', deck: 'turtle', gear: 'none' }),
        note: 'the deck falls away and the cockpit stands proud — ' +
              'Spitfire, RV-4',
        writes: { cage: { mirror: 1 } } },
    ] },

  // THE SEATS (SEATS, 2026-11-02): the seat library's presets (tools/_seat_gen.js SEAT_PRESETS - the same order, the
  // index rides in every save). Named by their SPIRIT, not an aeroplane's (the user: "find names avoiding naming
  // planes"); 0 / 1 / 2 replaced the tube frame, the moulded shell and the airliner seat. A pick writes the type; its
  // SEED is the preset's own recline and squab tilt (an aerobatic seat lies back, a tourer sits up), offered as the
  // starting values - the rows keep them.
  { key: 'seatType', label: 'Interior style', kind: 'starter',
    group: 'cabin', status: 'live',
    help: 'the seats: each a calibrated model with its own weight; height, recline and place stay on the rows',
    read: P => Math.round(P.seatType),
    options: SEAT_STYLES.map((o, i) => ({ value: i, label: o[0], icon: ICON[o[1]], note: o[2],
      writes: { cage: { seatType: i } }, seed: { cage: { seatRake: o[3], seatTilt: o[4] } } })) },

  // ---- structure ----------------------------------------------------------
  { key: 'intCons', label: 'Construction', kind: 'discriminator',
    group: 'structure', status: 'live', twin: ['intCons'],
    help: 'what the aeroplane is made of; each surface can override later',
    read: P => Math.round(P.intCons),
    options: [
      { value: 0, label: 'Composite', icon: ICON.conCompo,
        writes: { cage: { intCons: 0 } } },
      { value: 1, label: 'Steel tube', icon: ICON.conTube,
        writes: { cage: { intCons: 1 } } },
      { value: 2, label: 'Plywood', icon: ICON.conPly,
        writes: { cage: { intCons: 2 } } },
      { value: 3, label: 'Aluminium', icon: ICON.conAlu,
        writes: { cage: { intCons: 3 } } },
      // G466: the ultralight's construction — bolted 6061 tube under a Dacron
      // sail (GEN_MATERIALS.aluTube; the Chinook's)
      { value: 4, label: 'Aluminium tube', icon: ICON.conTube,
        writes: { cage: { intCons: 4 } } },
      // G2047 (DMG-COMPOSITE): E-glass / epoxy over foam - the glider's and the homebuilt's moulding
      // (GEN_MATERIALS.glass)
      { value: 5, label: 'Glassfibre', icon: ICON.conCompo,
        writes: { cage: { intCons: 5 } } },
      // WEIGHT STUDY L4: the soft shell - poles under ripstop (GEN_MATERIALS.softShell): a tent of a cabin, built for
      // ~250 kg; on a hanging nacelle the mast, the keel and the motor's mount stay hard; on anything heavier it folds
      { value: 6, label: 'Soft shell', icon: ICON.conSoft, note: 'poles + ripstop; ultralight-only - heavier, it folds',
        writes: { cage: { intCons: 6 } } },
    ] },

  { key: 'boomStyle', label: 'Fuselage style', kind: 'discriminator',
    group: 'structure', status: 'live', twin: ['boomStyle'],
    help: 'the taper section stays its own switch on the slider',
    read: P => Math.round(P.boomStyle),
    options: [
      // CONFIG-MATRIX: THE DORSAL FOLLOWS ITS HOST. On twin booms both styles are the same host (the boom's own
      // lofted section), so the switch carries the dorsal as it was DRAWN: the rod's finDorsalTube becomes the
      // loft's finDorsal and back (a rod twin's stored finDorsal was never drawn - the rod clamp). Resolved before
      // boomStyle (designApply reads each function against the keys written above it)
      { value: 0, label: 'Lofted skin', icon: ICON.boomLoft, off: CM_OFF.loftSingle,
        writes: { cage: { finDorsal: P => +P.boomStyle ? (+P.finDorsalTube ? 1 : 0) : P.finDorsal,
                          boomStyle: 0 } } },
      // 2026-09-04 (the user): "the rod settings should automatically turn
      // the taper section on. It can be removed manually afterwards"
      { value: 1, label: 'Rod & pod', icon: ICON.boomRod,
        note: 'an always-bare tube carries the tail; the taper section comes on with it',
        after: rodFit,
        writes: { cage: { finDorsalTube: dorsalToRod, boomStyle: 1, taperOn: 1 } } },
    ] },

  // THE COUNT (2026-09-04, the user: "lofted or rod, and dual or single
  // boom"): single, or two booms of the chosen construction off the wing,
  // a fin each, the stab between them
  { key: 'booms', label: 'Booms', kind: 'discriminator',
    group: 'structure', status: 'live', twin: ['boomTwin'],
    help: 'two booms leave the wing; the pod ends at the bulkhead',
    read: P => +P.boomTwin ? 'twin' : 'single',
    options: [
      { value: 'single', label: 'Single', icon: ICON.boomLoft, after: rodFit, off: CM_OFF.single,
        writes: { cage: { boomTwin: 0, stMount: 0, stX: 0.05 } } },
      { value: 'twin', label: 'Twin booms', icon: ICON.boomTwin,
        note: 'two booms off the wing, a fin each, the stab between them',
        writes: { cage: { boomTwin: 1, taperOn: 1, stMount: 3, stX: 0,
                          stCant: 0, finOn: 1 } } },
    ] },

  // THE COVERING (2026-09-04, the user: "ability to remove all fuselage and
  // interior skin, naked structure"). `skinOn` is the one row (Structure &
  // skin > covering); the open tile also switches the interior structure ON,
  // because with the skin culled the drawn truss is the interior pass's
  // (nothing else draws a member). JOINED: fuselage.covering.
  { key: 'covering', label: 'Covering', kind: 'discriminator',
    group: 'structure', status: 'live', twin: ['skinOn'],
    help: 'an open frame flies lighter and draggier — the truss is the airframe',
    read: P => (P.skinOn == null || +P.skinOn) ? 'skin' : 'open',
    options: [
      { value: 'skin', label: 'Covered', icon: ICON.coverSkin,
        writes: { cage: { skinOn: 1 } } },
      { value: 'open', label: 'Open frame', icon: ICON.coverOpen,
        note: 'no fuselage covering, no liner — the truss in the wind',
        writes: { cage: { skinOn: 0, intOn: 1, intPillars: 1 } } },
    ] },

  { key: 'section', label: 'Section profile', kind: 'starter',
    group: 'structure', status: 'live', once: true,
    help: 'a starting point, not a cage — the roundness stays continuous',
    read: P => (+P.topRound >= 0.5 ? 1 : 0) + (+P.botRound >= 0.5 ? 2 : 0),
    options: [
      { value: 0, label: 'Box', icon: iconSection(0, 0),
        writes: { cage: { topRound: 0, botRound: 0 } } },
      { value: 1, label: 'Round top', icon: iconSection(1, 0),
        writes: { cage: { topRound: 1, botRound: 0, topAngCeil: 45,
                          topAngRoof: 78 } } },
      { value: 2, label: 'Round bottom', icon: iconSection(0, 1),
        writes: { cage: { topRound: 0, botRound: 1, topAngCeil: 45,
                          topAngRoof: 78 } } },
      { value: 3, label: 'Round', icon: iconSection(1, 1),
        writes: { cage: { topRound: 1, botRound: 1, topAngCeil: 45,
                          topAngRoof: 81 } } },
    ] },

  // ---- wing ---------------------------------------------------------------
  { key: 'wgPos', label: 'Wing position', kind: 'discriminator',
    group: 'wing', status: 'live', twin: ['wgPos'],
    read: P => Math.round(P.wgPos),
    options: [
      { value: 0, label: 'High', icon: iconFront('high'),
        writes: { cage: { wgPos: 0 } } },
      { value: 1, label: 'Mid', icon: iconFront('mid'), off: CM_OFF.wingTop,
        writes: { cage: { wgPos: 1 } } },
      { value: 2, label: 'Low', icon: iconFront('low'), off: CM_OFF.wingTop,
        writes: { cage: { wgPos: 2 } } },
      // G185: on a cabane above the deck, lift struts to the lower longeron
      { value: 3, label: 'Parasol', icon: iconFront('parasol', 'strut'),
        note: 'the wing on cabane struts above the deck',
        writes: { cage: { wgPos: 3 } } },
    ] },

  { key: 'wgBrace', label: 'Bracing', kind: 'discriminator',
    group: 'wing', status: 'live', twin: ['wgBrace'],
    help: 'cantilever buys a real spar box; struts buy their drag',
    read: P => Math.round(P.wgBrace),
    options: [
      { value: 0, label: 'Lift struts', icon: iconFront('high', 'strut'),
        writes: { cage: { wgBrace: 0 } } },
      { value: 1, label: 'Cantilever', icon: iconFront('low'),
        writes: { cage: { wgBrace: 1 } } },
    ] },

  // STRUT-OPTIONS (2026-11-10, the user: "an option so that these are simply tubes ... from the middle of the truss,
  // you got another half one going back towards the cabin"): the lift strut's section and its jury strut
  { key: 'wgStrutSec', label: 'Strut section', kind: 'discriminator',
    group: 'wing', status: 'live', twin: ['wgStrutSec'],
    help: 'a round tube is simpler and ~11x the drag of a streamline strut of the same frontal',
    read: P => Math.round(P.wgStrutSec || 0),
    options: [
      { value: 0, label: 'Profiled', icon: iconStrutSec(0), writes: { cage: { wgStrutSec: 0 } } },
      { value: 1, label: 'Round tube', icon: iconStrutSec(1), writes: { cage: { wgStrutSec: 1 } } },
    ] },
  { key: 'wgJury', label: 'Jury strut', kind: 'discriminator',
    group: 'wing', status: 'live', twin: ['wgJury'],
    help: 'a short brace from the lift strut\'s middle: up to the wing (Cub) or back to the cabin (Ruckus)',
    read: P => Math.round(P.wgJury || 0),
    options: [
      { value: 0, label: 'None', icon: iconJury(0), writes: { cage: { wgJury: 0 } } },
      { value: 1, label: 'Up to the wing', icon: iconJury(1), writes: { cage: { wgJury: 1 } } },
      { value: 2, label: 'Back to the cabin', icon: iconJury(2), writes: { cage: { wgJury: 2 } } },
    ] },

  // G185: THE PLANES. One, two, or a big one over a small one. The option
  // WRITES the switch and SEEDS the second plane from the first (span,
  // chord, tips), a cabane under the first when it is high or mid, the
  // second on the low band, a classic stagger, ailerons on the lower plane
  // only (Tiger Moth, Stearman), N struts and both wire sets — the
  // arm + seed contract (G132): the seed is a one-shot the panel offers,
  // never a second home for the rows.
  { key: 'planes', label: 'Wings', kind: 'discriminator',
    group: 'wing', status: 'live', twin: ['w2On'], arm: true,
    help: 'a second plane is a real aeroplane: its truss braces both wings',
    // G3871 (the user, 29 Oct: "I'm not sure we need the 2 options for bi plane and sesquiplane, now that we can
    // freely set the size of each wing individually"): two planes are ONE option; a sesquiplane is a biplane whose
    // second span the builder set short (the 'sesqui' design keeps its own spans through over.cage)
    read: P => !+P.w2On ? 'mono' : 'biplane',
    options: [
      { value: 'mono', label: 'Monoplane', icon: iconFront('high'),
        writes: { cage: { w2On: 0 } } },
      // the second plane's span is the builder's own row: kept as set, the first plane's when it has none
      { value: 'biplane', label: 'Biplane', icon: iconFront('parasol', 'none', { second: 1 }),
        note: 'two planes, each sized on its own; wires and N struts',
        writes: { cage: { w2On: 1,
                          w2Span: P => +P.w2Span > 0 ? +P.w2Span : +P.wgSpan } },
        seed: { cage: {
          // (biplane audit, 2026-09-21: the seed follows the BAND — a low
          // or mid first plane keeps its band and gets a parasol over it;
          // a high or parasol first becomes the parasol over a low second)
          wgPos: P => Math.round(P.wgPos) === 2 ? 2 : Math.round(P.wgPos) === 1 ? 1 : 3,
          wgParaH: 0.45,
          w2Pos: P => Math.round(P.wgPos) === 2 || Math.round(P.wgPos) === 1 ? 0 : 2,
          w2ParaH: 0.45,
          w2Stagger: P => Math.round(P.wgPos) === 2 || Math.round(P.wgPos) === 1 ? -0.35 : 0.35,
          w2Span: P => +P.wgSpan, w2Chord: P => +P.wgChord,
          w2ChordTip: P => +P.wgChordTip, w2Tip: P => P.wgTip,
          wgAilOn: P => Math.round(P.wgPos) === 2 ? 1 : 0,
          w2AilOn: P => Math.round(P.wgPos) === 2 ? 0 : 1,
          bpInter: 0, bpWires: 1, bpCabane: 0 } } },
    ] },

  // G140: THE PLANFORM ROW IS RETIRED (the user: "retire this option from
  // the design entirely"). The wing is three stations on the SHAPE panel
  // now — root chord, crank chord + seat, tip chord + seat — and three
  // buckets could never mirror that. The archetypes carry their planform
  // choices as over.cage writes instead (designBake grew the channel).

  // G132: one key, faithful read, nothing destroyed — that is a
  // discriminator's contract, whatever a tip's flavour text says
  { key: 'wgTip', label: 'Wing tips', kind: 'discriminator',
    group: 'wing', status: 'live', twin: ['wgTip'],
    read: P => Math.round(P.wgTip),
    // G2820: endplate and drooped APPENDED (the index is the saved value); HULL-B54: upturned
    options: () => ['square', 'clipped', 'rounded', 'elliptic', 'hoerner',
                    'winglet', 'endplate', 'drooped', 'upturned'].map((k, i) => ({
      value: i, label: ((gTips() || {})[k] || { name: k }).name,
      icon: iconTip(k), writes: { cage: { wgTip: i } },
      ...(k === 'upturned' ? { hide: () => !SEA_LAB() } : {}),   // SEA-OFF: HULL-B54's tip behind the lab switch
      ...(stolLock(k) ? { inactive: stolLock(k) } : {}) })) },

  // NEW-PLANE: THE WING SHAPE, AS A STARTER (WING_ARCH above) - the finArch idiom on the wing's own rows: once (no
  // planform can be read back into the preset that drew it), every option writes the whole planform set
  { key: 'wingArch', label: 'Wing shape', kind: 'starter',
    group: 'wing', status: 'live', once: true,
    help: 'a planform to start from, on the chord you have - the stations stay yours to move',
    read: P => null,
    options: () => Object.keys(WING_ARCH).map(k => ({ value: k, label: WING_ARCH[k].label, note: WING_ARCH[k].note,
      icon: iconPlan(k), writes: { cage: wingArchWrites(k) } })) },

  { key: 'wgFlapType', label: 'Flaps', kind: 'discriminator',
    group: 'wing', status: 'live', twin: ['wgFlapType'],
    read: P => Math.round(P.wgFlapType),
    // (the split flap, the Spitfire's, 27 Oct: the physics had it, the tile did not; its value is its own
    // index in GEN_FLAPS, as the row's)
    options: () => ['none', 'plain', 'slotted', 'fowler', 'split', 'stol'].map(k => {
      const i = Math.max(0, Object.keys(gFlaps() || {}).indexOf(k));
      return { value: i, label: ((gFlaps() || {})[k] || { name: k }).name,
               icon: iconFlap(k), writes: { cage: { wgFlapType: i } } }; }) },

  // THE WING'S STRUCTURE (REAL-FIGURES-3): the construction row's twin - seven tiles where the slider was. The value is
  // the row's own index: 0 'as the aeroplane', then the join's surface vocabulary in its order (the aluminium spar
  // under fabric, the PA-18's and the Carbon Cub's, the seventh)
  { key: 'wgCons', label: 'Wing structure', kind: 'discriminator',
    group: 'wing', status: 'live', twin: ['wgCons'],
    help: 'what the wing is built of - its spars and its covering; it sets the wing\'s weight, stiffness and price',
    read: P => Math.round(P.wgCons || 0),
    options: () => [['auto', 'As the aeroplane', 'follows the fuselage'], ['carbon', 'Carbon', 'moulded'],
                    ['steel', 'Steel tube', 'fabric over welded tube'], ['fabric', 'Wood + fabric', 'spruce spars, ply leading edge'],
                    ['alloy', 'Aluminium', 'stressed skin'], ['aluFabric', 'Aluminium tube', 'Dacron over 6061 tube'],
                    ['glass', 'Glassfibre', 'moulded'], ['fabricAlu', 'Aluminium spar + fabric', 'the PA-18\'s and the Carbon Cub\'s'],
                    // WEIGHT STUDY (12 Nov): APPENDED (the index is the saved value) - light, soft, built for ~250 kg: on a
                    // heavier aeroplane it breaks (GATE LIGHTWING)
                    ['dtube', 'Foot-launch D-tube', 'hang-glider light; built for ~250 kg - heavier, it breaks']]
      .map(([k, label, note], i) => ({ value: i, label, note, icon: iconCons(k), writes: { cage: { wgCons: i } } })) },

  // ---- G2820: THE STOL WING (60_gen_spec GEN_SLATS / GEN_STOL) ----------
  // Every device off by default; each tile writes its one cage row. The
  // shape panel's 'STOL devices' group carries the spans. G2823 (STOL-WING-2,
  // G2760's rule): each is its row's TWIN - the tiles stand in the row's slot
  // on the wing's panel (one control per choice) and in the Custom-build grid.
  { key: 'wgSlat', label: 'Leading edge', kind: 'discriminator',
    group: 'wing', status: 'live', twin: ['wgSlat'],
    help: 'a slat lets the wing fly to a higher angle before it stalls',
    read: P => Math.round(P.wgSlat || 0),
    options: () => ['none', 'slot', 'auto'].map((k, i) => ({
      value: i, label: (((typeof GEN_SLATS !== 'undefined' ? GEN_SLATS : W.GEN_SLATS) || {})[k] || { name: k }).name,
      icon: iconSlat(k), writes: { cage: { wgSlat: i } },
      ...(i && stolLock('slat') ? { inactive: stolLock('slat') } : {}) })) },
  { key: 'wgVG', label: 'Vortex generators', kind: 'discriminator',
    group: 'wing', status: 'live', twin: ['wgVG'],
    read: P => Math.round(P.wgVG || 0),
    options: () => [['none', 0], ['VG row', 1]].map(([lb, v]) => ({
      value: v, label: lb, icon: iconStol('vg', v), writes: { cage: { wgVG: v } },
      ...(v && stolLock('vg') ? { inactive: stolLock('vg') } : {}) })) },
  { key: 'wgFence', label: 'Wing fences', kind: 'discriminator',
    group: 'wing', status: 'live', twin: ['wgFence'],
    read: P => Math.round(P.wgFence || 0),
    options: () => [['none', 0], ['one a side', 1], ['two a side', 2]].map(([lb, v]) => ({
      value: v, label: lb, icon: iconStol('fence', v), writes: { cage: { wgFence: v } },
      ...(v && stolLock('fences') ? { inactive: stolLock('fences') } : {}) })) },
  { key: 'wgCuff', label: 'Leading-edge cuff', kind: 'discriminator',
    group: 'wing', status: 'live', twin: ['wgCuff'],
    read: P => Math.round(P.wgCuff || 0),
    options: () => [['none', 0], ['outboard cuff', 1]].map(([lb, v]) => ({
      value: v, label: lb, icon: iconStol('cuff', v), writes: { cage: { wgCuff: v } },
      ...(v && stolLock('cuff') ? { inactive: stolLock('cuff') } : {}) })) },
  { key: 'wgDroop', label: 'Drooping ailerons', kind: 'discriminator',
    group: 'wing', status: 'live', twin: ['wgDroop'],
    help: 'the ailerons go down with the flap lever',
    // G2823: the row is an index into GEN_STOL.droopSteps (0, 10, 20 deg of a plain flap's 40)
    read: P => Math.round(+P.wgDroop || 0),
    options: () => [['no droop', 0], ['10 deg with flaps', 1], ['20 deg with flaps', 2]].map(([lb, v]) => ({
      value: v, label: lb, icon: iconStol('droop', v), writes: { cage: { wgDroop: v } },
      ...(v && stolLock('droop') ? { inactive: stolLock('droop') } : {}) })) },
  { key: 'wgFowlerGrow', label: 'Fowler area growth', kind: 'discriminator',
    group: 'wing', status: 'live', twin: ['wgFowlerGrow'],
    help: 'a Fowler flap that adds its chord to the wing as it runs out',
    read: P => Math.round(P.wgFowlerGrow || 0),
    options: () => [['camber only', 0], ['area grows', 1]].map(([lb, v]) => ({
      value: v, label: lb, icon: iconStol('grow', v), writes: { cage: { wgFowlerGrow: v } },
      ...(v && stolLock('grow') ? { inactive: stolLock('grow') } : {}) })) },

  // ---- propulsion ---------------------------------------------------------
  { key: 'engFamily', label: 'Powertrain family', kind: 'discriminator',
    group: 'propulsion', status: 'live', twin: ['engPower', 'eng_arch'],
    help: 'selects into ENG_ARCH; the model list below follows it',
    read: P => [null, 'electric', 'turbine'][Math.round(P.engPower)]
             || (['flat', 'inline', 'radial', 'vee'][Math.round(P.eng_arch)] || 'flat'),
    options: designEngineFamilies },

  // `plain`: the model list renders as a LIST, not icon tiles — eighteen
  // near-identical silhouettes would be noise, and §6's level 2 is about
  // reading names ("choosing electric then picking among seven")
  { key: 'engModel', label: 'Engine model', kind: 'starter',
    group: 'propulsion', status: 'live', plain: true, once: true,
    help: 'a catalogue engine of the family above (its geometry is the ' +
          'maker\'s; the mount stays yours), or the custom engine, whose ' +
          'every row you edit',
    read: P => null,   // applied-once; the panel's own row shows the last pick
    options: designEngineModels },

  // 2026-09-04: THE MOUNTS ARE LIVE. `engMount` is the engine layer's row
  // (0 nose / 1 pusher / 2 over the wing / 3 a wing pair); the pusher needs
  // the pod to END at the aft bulkhead (a rod boom), the over-the-wing
  // engine a high wing — each tile writes what it needs. The pair is the
  // ENGINES row's (count and placement are one fact).
  { key: 'engMount', label: 'Engine mount', kind: 'discriminator',
    group: 'propulsion', status: 'live', twin: ['engMount'],
    // G2790: a layout (4 / 5 / 6) is the Engines row's; no mount tile is lit
    read: P => +P.engFree ? null : Math.round(P.engMount) === 1 ? 'pusher'     // (ENGUNITS E2: engines placed one by one: custom)
             : Math.round(P.engMount) === 2 ? 'wingTop'
             : Math.round(P.engMount) === 8 ? 'fin'
             : Math.round(P.engMount) >= 3 ? null : 'nose',     // (a twin's are on the wings: the Engines row says it)
    options: [
      // 2026-09-04 (the user): "pusher configs should have no cowl by
      // default, possible to manually reactivate it" — the two pushing
      // mounts switch the cowl off, the nose puts it back; the rod brings
      // its taper section (the Fuselage-style tile's own rule)
      // BOTH ENDS ARE FAIRED WHEN NOTHING IS BOLTED TO THEM (2026-09-11, the
      // user: "you should always choose aero nose with several rings when the
      // engine is not nose-mounted, and you should always have the aero
      // appendix at the back if the engine is not back mounted").
      //
      // The generator has had both since G19 and G26 and the birth flow asked
      // for neither, so every aeroplane the shed ever built for itself wore a
      // FIREWALL FACE on the nose whether or not an engine stood behind it,
      // and a pod that stopped dead at its bulkhead.
      //
      // AND `noseFinish` IS THE RIGHT SWITCH, NOT `aeroNose` (2026-09-11 fix
      // to the same day's first cut, the user: "the aeronose option you found
      // is a deprecated one I did not even know existed"). `aeroNose` is the
      // whole-front REPLACEMENT — the windscreen stops being a fold and
      // becomes a material zone on a cone of full rings — and it is not what
      // a pusher pod wants. `noseFinish` keeps the aeroplane's own windscreen
      // and changes only what the FRONT ends in: firewall face, or a domed
      // cap over several closing rings. That is the nose in the reference
      // picture, and it is the one the panel offers.
      //
      // THE SHAPE COMES WITH THE CHOICE, because a bare `noseFinish` on a
      // nose sized for a firewall is a blunt bullet: the user's own recipe —
      // "increase the length, increase the cowl count, max the tip collapse,
      // adjust the droop so the tip is in line with the fuselage, play with
      // bulge and ease". `NOSE_AERO` is that, once.
      // G476 (playtest item 73, the user from the cockpit: "the polygonality
      // of the nose is very visible ... the top part of the nose feels
      // blocky"): with `front rings` 0 the deck from the windscreen base to
      // the twin band is ONE control quad, 0.45 m of the surface nearest
      // the eye on four subdivided segments. Two rings smooth it; a loft
      // rule was tried and GATE CAGEFIT refused it (the template's nose is
      // 0.6 m on no rings), so the rings come with the CHOICE of a nose
      // engine, the way NOSE_AERO's four come with a pusher's cone. A
      // builder's own count stands: the write keeps a higher one.
      { value: 'nose', label: 'Nose', icon: ICON.mountNose,
        writes: { cage: { engMount: 0, cowlOn: 1, noseFinish: 0, aeroAftOn: 1,
                          cowlLoops: P => Math.max(2, Math.round(+P.cowlLoops || 0)) } } },
      // HULL-B22: ON THE FIN (the Seawind's): a tractor at the fin's leading edge on a tube mount into the fin's spars; the
      // nose and the tail faired; a first cut with no cowl (the bare engine on its mount)
      { value: 'fin', label: 'On the fin', icon: ICON.mountPusher, hide: () => !SEA_LAB(),
        note: 'a tractor on the fin\'s leading edge (the Seawind): the thrust line high over the CG',
        // (HULL-B25, the user: "take the one of the first plane, so the very simple one, the linear one ... the nacelle in
        // non-pusher mode, so it will be closed"): the straight pod (NACELLE_POD, sealed to the engine), its tail cone
        // closed - no inlet on a tractor
        writes: { cage: Object.assign({ engMount: 8, aeroAftOn: 1 }, NOSE_AERO, NACELLE_POD,
                                      { cowlOn: 1, fitNose: 2, cw_aftMode: 1, cw_tailLen: 0.55, cw_inletOn: 0 }) } },
      { value: 'pusher', label: 'Pusher', icon: ICON.mountPusher, after: rodFit,
        note: 'on the back of the aft bulkhead — the pod ends there (rod boom); no cowl',
        // ENGINE TOP = BOOM BOTTOM (2026-09-11, the user: "For pusher
        // configurations, engine and boom should be opposite; engine top =
        // boom bottom, and vice-versa", with a reference photograph). Both
        // stood at 0 and the prop disc swept the boom's own height, which is
        // the one place a pusher's boom cannot be. `rodY` is DERIVED from
        // `engY` so the rule survives the other choice: whichever side of the
        // datum the engine is on, the boom is on the other, clear of the disc
        // by its own 80 mm. designApply resolves a block's keys in order, so
        // the function reads the `engY` written one line above it.
        writes: { cage: Object.assign({ engMount: 1, finDorsalTube: dorsalToRod, boomStyle: 1, taperOn: 1,
                                        cowlOn: 0, aeroAftOn: 0,
                                        engY: 0.26,
                                        rodY: P => -Math.sign(+P.engY || 1)
                                                 * (0.08 + Math.abs(+P.engY || 0)) },
                                      NOSE_AERO) } },
      { value: 'wingTop', label: 'Over the wing', icon: ICON.mountWingTop,
        note: 'one engine on a pylon over the centre section, pushing; high wing; no cowl',
        // G3914 / G3915: sealed - a cowl turned on here is a NACELLE sized to its engine (_cage_cowl.js nacelleOfEngine), its section the pod's rows
        writes: { cage: Object.assign({ engMount: 2, wgPos: 0, cowlOn: 0, fitNose: 2,
                                        cw_aftMode: 1, cw_tailLen: 0.55,
                                        aeroAftOn: 1 }, NOSE_AERO, NACELLE_POD) } },
    ] },

  { key: 'engCount', label: 'Engines', kind: 'discriminator',
    group: 'propulsion', status: 'live', twin: ['engMount'],
    help: 'count and placement are one choice — a twin puts them on the wing',
    read: P => +P.engFree ? null : ({ 3: 2, 4: 'pushPull', 5: 3, 6: 4, 7: 'tandem' })[Math.round(P.engMount)] || 1,
    options: [
      // one engine: back to the nose unless a single mount is already chosen
      // ...AND THE COUNT DECIDES THE NOSE TOO, because a pair on the wing
      // leaves the nose empty (2026-09-11). `engMount` is resolved FIRST in
      // each write block — designApply applies a row's cage keys in
      // declaration order against a working copy — so the second function
      // reads the mount this option has just chosen, not the one before it.
      { value: 1, label: 'Single engine', icon: iconTopEngines(true, 0),
        writes: { cage: Object.assign(
          { engMount: P => Math.round(P.engMount) >= 3 ? 0
                         : Math.round(P.engMount || 0) },
          // an IDENTITY on every shape key when the engine is back on the
          // nose: a discriminator may decide what exists, never undo a loft
          // the builder has dialled
          noseAeroWhen(P => Math.round(P.engMount) >= 1)) } },
      { value: 2, label: 'Twin (wings)', icon: iconTopEngines(false, 2),
        note: 'a tractor nacelle a side, at the front spar; both pull',
        // HULL-B8 (the user, 4 Nov: "you do not need the cowl going down in this configuration. Do the same linear
        // shape as the pylon mounted one"): the wing nacelles wear the POD - the straight barrel, sealed to the engine
        writes: { cage: Object.assign({ engMount: 3, cw_aftMode: 1,
                                        cw_tailLen: 1.2, aeroAftOn: 1 },
                                      NOSE_AERO, NACELLE_POD, { fitNose: 2 }) } },
      // G2790 ENGINE-CONFIGS (the user, 10 Oct: "the configuration nose
      // engine + pusher engine (Cessna Skymaster) ... activate the 3 and 4
      // engines configuration"). THE PUSH-PULL: the nose keeps its engine
      // and cowl, the pod ends at the aft bulkhead where the second engine
      // pushes, the tail rides twin booms set outboard of the rear disc
      // (its radius and 0.30 m: the boom and a hand's clearance) — the
      // Skymaster's own answer to "where does the tail go". Centreline
      // thrust: an engine out yaws the aeroplane by its drag, not by a lever.
      { value: 'pushPull', label: 'Push-pull (nose + pusher)', icon: iconTopEngines(true, 0, true),
        note: 'one engine in the nose, one behind the cabin pushing, the tail on twin booms (the Skymaster): centreline thrust',
        writes: { cage: { engMount: 4, cowlOn: 1, noseFinish: 0, aeroAftOn: 0,
                          cowlLoops: P => Math.max(2, Math.round(+P.cowlLoops || 0)),
                          boomTwin: 1, taperOn: 1, stMount: 3, stX: 0, stCant: 0, finOn: 1,
                          boomX: P => Math.max(+P.boomX || 1.2, 0.5 * (+P.cw_propD || 1.8) + 0.30) } } },
      // HULL-B15: THE TANDEM (the user: "some push-pull ... maybe with a single mount for two engines"): two engines
      // back to back on one over-the-wing pylon, the front pulling, the rear pushing - the Seastar's; centreline thrust
      // over a high wing, the nose and the tail faired, the pods the straight nacelle
      { value: 'tandem', label: 'Push-pull (one pylon)', icon: iconTopEngines(false, 0, true), hide: () => !SEA_LAB(),
        note: 'two engines back to back on one pylon over the wing, one pulling, one pushing (the Seastar)',
        writes: { cage: Object.assign({ engMount: 7, engJoin: 1, engJoinLen: 0.8, wgPos: 0, cowlOn: 1, fitNose: 2, cw_aftMode: 1, cw_tailLen: 0.55, aeroAftOn: 1 },
                                      NOSE_AERO, NACELLE_POD) } },
      // THE THREE: the nose engine and a tractor nacelle a side (the Ford
      // Trimotor / Ju 52) — the nose keeps its cowl, the nacelles wear the
      // same cowl scaled to their faces with a nacelle tail
      { value: 3, label: 'Three (nose + wings)', icon: iconTopEngines(true, 2),
        note: 'the nose engine and a tractor nacelle a side',
        writes: { cage: Object.assign({ engMount: 5, cowlOn: 1, noseFinish: 0,
                                        cw_aftMode: 1, cw_tailLen: 1.2, aeroAftOn: 1,
                                        cowlLoops: P => Math.max(2, Math.round(+P.cowlLoops || 0)) }) } },
      // THE FOUR: two tractor pairs, inner and outer (the Heron / DC-4)
      { value: 4, label: 'Four (wings)', icon: iconTopEngines(false, 4),
        note: 'two tractor nacelles a side, inner and outer',
        writes: { cage: Object.assign({ engMount: 6, engNacAt: 0.30, engNacAt2: 0.62,
                                        cw_aftMode: 1, cw_tailLen: 1.2, aeroAftOn: 1 },
                                      NOSE_AERO, NACELLE_POD, { fitNose: 2 }) } },
    ] },

  // 2026-09-04 (the user: "a wing-mounted engine can be configured as pusher
  // or puller ... the same for the dual wing mounted engines")
  { key: 'engAim', label: 'Wing engines face', kind: 'discriminator',
    group: 'propulsion', status: 'live', twin: ['engAim'],
    help: 'over the wing pushes and a pair pulls unless told otherwise',
    read: P => Math.round(P.engAim) === 1 ? 'puller'
             : Math.round(P.engAim) === 2 ? 'pusher' : 'mount',
    options: [
      { value: 'mount', label: 'As the mount', icon: ICON.aimMount,
        writes: { cage: { engAim: 0 } } },
      { value: 'puller', label: 'Puller', icon: ICON.aimPull,
        writes: { cage: { engAim: 1 } } },
      { value: 'pusher', label: 'Pusher', icon: ICON.aimPush,
        writes: { cage: { engAim: 2 } } },
    ] },

  { key: 'prop', label: 'Propeller', kind: 'starter',
    group: 'propulsion', status: 'live',
    // G132: blades and material joined (the drawn blade is the physics'
    // author now); pitch has no drawn twist and stays the tile's alone
    pair: [{ cage: 'cw_bladeN', spec: 'prop.blades', via: 'join' },
           { cage: 'cw_material', spec: 'prop.material', via: 'join' }],
    help: 'disc, blades and pitch are the physics; the shape rides along',
    read: (P, S) => {
      const p = S && S.prop; if (!p) return null;
      return p.material + p.blades;
    },
    // Each tile ALSO dresses the drawn blade (cw_material / cw_bladeN are the
    // cowl page's own params, by index into COWL MATERIALS) — before G125 the
    // spec choice and the cage's blade were two unconnected answers to the
    // same question, and a "3-blade carbon" tile drew two birch blades.
    options: [
      { value: 'wood2', label: '2-blade wood',
        icon: { vb: '0 0 64 40', paths: [{ d: 'M32 20 L32 2 M32 20 L32 38', w: 2 },
                                         { d: 'M30 16 a3 5 0 1 0 4 0', w: 1 }] },
        note: 'the Cub’s cruise club',
        writes: { spec: { prop: { blades: 2, material: 'wood', pitch: 'cruise' } },
                  cage: { cw_material: 0, cw_bladeN: 2 } } },
      { value: 'alu2', label: '2-blade metal',
        icon: { vb: '0 0 64 40', paths: [{ d: 'M32 20 L28 2 M32 20 L36 38', w: 2 },
                                         { d: 'M30 16 a3 5 0 1 0 4 0', w: 1 }] },
        writes: { spec: { prop: { blades: 2, material: 'alu', pitch: 'standard' } },
                  cage: { cw_material: 2, cw_bladeN: 2 } } },
      { value: 'carbon3', label: '3-blade carbon',
        icon: { vb: '0 0 64 40', paths: [{ d: 'M32 20 L32 2 M32 20 L18 30 M32 20 L46 30', w: 2 },
                                         { d: 'M30 16 a3 5 0 1 0 4 0', w: 1 }] },
        note: 'climb pitch — the STOL pick',
        writes: { spec: { prop: { blades: 3, material: 'carbon', pitch: 'climb' } },
                  cage: { cw_material: 3, cw_bladeN: 3 } } },
      // G125: the scanned woods — same physics family as wood, their own
      // mass and price rows (GEN_PROP_MATS) and their own scanned finishes
      { value: 'maple2', label: '2-blade maple',
        icon: { vb: '0 0 64 40', paths: [{ d: 'M32 20 L31 2 M32 20 L33 38', w: 2.5 },
                                         { d: 'M30 16 a3 5 0 1 0 4 0', w: 1 }] },
        note: 'the pale show blank, varnished',
        writes: { spec: { prop: { blades: 2, material: 'maple', pitch: 'cruise' } },
                  cage: { cw_material: 6, cw_bladeN: 2 } } },
      { value: 'walnut2', label: '2-blade walnut',
        icon: { vb: '0 0 64 40', paths: [{ d: 'M32 20 L30 3 M32 20 L34 37', w: 2.5 },
                                         { d: 'M30 16 a3 5 0 1 0 4 0', w: 1 }] },
        note: 'the vintage blank — dark, light, dear',
        writes: { spec: { prop: { blades: 2, material: 'walnut', pitch: 'cruise' } },
                  cage: { cw_material: 7, cw_bladeN: 2 } } },
    ] },

  // ---- tail ---------------------------------------------------------------
  // `tail.stabH` is MEASURED off the built cage by the join (the gear.type
  // correction's twin) — so the T-tail tile is a STARTER over the CAGE's own
  // stab placement (stY off the boom underside), and the read leans on it.
  // The V-tail reason is re-sourced (2026-08-31): _cage_fin.js does NOT say
  // "conventional only" — its classifier is deliberately V-tail-proof; the
  // cage simply builds no V-tail yet, by absence.
  { key: 'empennage', label: 'Empennage', kind: 'starter',
    group: 'tail', status: 'live',
    help: 'the layout; with a fin and a tailplane, its type is read from where the stab sits',
    // the values are MEASURED against the join's own stabH readout
    // (2026-08-31, on the page's fin): stY 0.408 -> 0.10, 1.05 -> ~0.40,
    // 2.35 -> ~0.97 — a first guess of 1.25 measured 0.52, which is a
    // cruciform wearing a T-tail's tile, and only the measurement said so
    // 2026-09-04: the T-tail is a SEAT now (stMount 2 = the fin tip, whatever
    // the fin's height — the 2.35 guess only fitted the page's fin), and the
    // V is live: the stab layer cants its panels (stCant), roots them on the
    // boom deck at the centreline and the fin goes; the join writes
    // tail.type 'v' from the cant, the ruddervator mix is the solver's own
    // WS-503 (the user's Super Petrel photos, 24 Dec): conventional or cruciform is read on the card's OWN fin
    // - the join's measured tail.stabH = (stab - cone mid) / (fin top - cone mid). A stab seated on the cone
    // reads 0.10-0.22 (the Conventional option measured 0.10 above), so 0.25 and up is a stab above the cone's
    // top with the fin running on below it: a cruciform. The fixed stY 0.75 was fitted on the page's fin and read
    // the Petrel (stY 0.65, stabH 0.298 = the photo's ~0.27) as conventional.
    // WS-503 follow-up (24 Dec, the user: "The stabs can be moved freely and the config should deduce it from
    // their position, not require to choose"): CONVENTIONAL / CRUCIFORM / T-TAIL ARE NO LONGER CHOICES. One tile,
    // 'Fin + tailplane' (value 'conv', kept: saved selections and recipes name it), is the ordinary layout; the
    // read still says which of the three it is (empStabType: the core's genStabType over the measured stabH and
    // the seat), the tile lights for all three (`lit`) and the row's read-only TAG says the type - the seat live,
    // the measured height at each commit (design_flow.js says why: A0, no join export mid-drag, and no layer holds
    // the join's stabH). The fin tip stays reachable as a POSITION
    // ('Stab sits' > On the fin tip: the tag then says T-tail by itself). 't' and 'cruci' stay as options with
    // `tile: false` - STARTING POSITIONS the new-aeroplane sequence, the archetypes and the gates still apply
    // (their writes unchanged), never drawn as tiles. The genuinely different layouts (the V, the inverted V and
    // its boom variants) stay choices.
    read: (P, S) => {
      if (Math.round(P.stMount) === 4) return ['iv', 'ivOut', 'bvIn', 'bvOut'][Math.max(0, Math.min(3, Math.round(+P.stIvDir || 0)))];
      if (Math.abs(+P.stCant) >= 20) return 'v';    // (LAZAIR: a V canted down, its cant below -20, is still a V)
      return empStabType(P, S);
    },
    // the tile a read lights: the three deduced types are the one 'Fin + tailplane' tile
    lit: v => (v === 't' || v === 'cruci') ? 'conv' : v,
    // the read-only tag (design_flow.js rowBlock): the deduced type, or nothing on a V
    tag: (P, S) => {
      if (Math.round(P.stMount) === 4 || Math.abs(+P.stCant) >= 20) return null;
      // A0 (24 Dec): the tail moved since its last measure - no stale name (the fin-tip seat is known at once)
      if (S && S.stale && Math.round(+P.stMount || 0) !== 2 && !+P.boomTwin) return 'Type updates when you roll out or save';
      const t = empStabType(P, S);
      return EMP_WORD[t] ? EMP_WORD[t] + (t === 't' && Math.round(+P.stMount || 0) === 2
        ? ' (the stab on the fin tip)' : ' (from its position)') : null;
    },
    options: [
      { value: 'conv', label: 'Fin + tailplane',
        icon: iconSide({ canopy: 'none', gear: 'none', tail: 'conv' }),
        note: 'a fin with a tailplane; conventional, cruciform or T-tail is read from where the stab sits',
        writes: { cage: { stY: 0.408, stCant: 0, finOn: 1,
                          stMount: P => +P.boomTwin ? 3 : 0,
                          stX: P => +P.boomTwin ? 0 : 0.05 } } },
      { value: 't', label: 'T-tail', tile: false,
        icon: iconSide({ canopy: 'none', gear: 'none', tail: 't' }), off: CM_OFF.twinT,
        note: 'a starting position: the stab rides the fin tip',
        writes: { cage: { stMount: 2, stY: 0.02, stZ: -0.10, stCant: 0,
                          stX: 0.05, finOn: 1 } } },
      { value: 'cruci', label: 'Cruciform', tile: false,
        icon: iconSide({ canopy: 'none', gear: 'none', tail: 'cruci' }),
        note: 'a starting position: the stab part way up the fin',
        writes: { cage: { stY: 1.05, stZ: -0.12, stMount: 0, stCant: 0,
                          stX: 0.05, finOn: 1 } } },
      { value: 'v', label: 'V-tail',
        icon: iconSide({ canopy: 'none', gear: 'none', tail: 'v' }), off: CM_OFF.twinV,
        note: 'two canted panels, no fin — ruddervators',
        writes: { cage: { stCant: 35, stMount: 1, stX: 0, stY: 0, stZ: 0,
                          finOn: 0 } } },
      // G3800 (TAILWHEELS, the user 3 Nov): THE INVERTED V ON TWIN BOOMS (the RQ-7 Shadow's layout): a panel down and
      // inboard from each boom, no fin, the tail's wheels at the two tips (the gear page's tail contact, either kind)
      { value: 'iv', label: 'Inverted V', hide: P => !+P.boomTwin,
        icon: iconBoomV(0),
        note: 'a panel down from each boom toward the centreline; the tailwheels ride the tips',
        writes: { cage: { stMount: 4, stIvDir: 0, stCant: 35, stX: 0, stY: 0, stZ: 0, stIvGap: 0.30, finOn: 0 } } },
      // G3801 (the user 4 Nov: "inverted T-tail, but on the outside ... and for the upward ... facing towards each other,
      // inwards. So we have all possible options, with little wheels if the V is downward"): THE OTHER THREE WAYS
      { value: 'ivOut', label: 'Inverted V, outward', hide: P => !+P.boomTwin,
        icon: iconBoomV(1),
        note: 'a panel down and outboard from each boom; the tailwheels ride the tips',
        writes: { cage: { stMount: 4, stIvDir: 1, stCant: 35, stX: 0, stY: 0, stZ: 0, finOn: 0 } } },
      { value: 'bvIn', label: 'V, inward (an A)', hide: P => !+P.boomTwin,
        icon: iconBoomV(2),
        note: 'a panel up from each boom, leaning toward the other; a tailwheel under each boom',
        writes: { cage: { stMount: 4, stIvDir: 2, stCant: 35, stX: 0, stY: 0, stZ: 0, stIvGap: 0.30, finOn: 0 } } },
      { value: 'bvOut', label: 'V, outward', hide: P => !+P.boomTwin,
        icon: iconBoomV(3),
        note: 'a panel up and outboard from each boom - canted twin fins; a tailwheel under each boom',
        writes: { cage: { stMount: 4, stIvDir: 3, stCant: 35, stX: 0, stY: 0, stZ: 0, finOn: 0 } } },
      // 'Twin boom' was a greyed tile here ("needs a twin tail CARRIER") and
      // the user read it as a stab option that did nothing: "either deleted
      // or made to work". It works where it belongs — the Booms tile (G271
      // seats the stab between the booms) — so it is deleted here (G2760).
    ] },

  // THE TAIL'S OUTLINE, AS A STARTER (TAIL CHANTIER 2 P3, TAIL-ARCHETYPES
  // §3 tier 1): two shapes, rounded (the Cub reference cage) and straight
  // (a frozen, gated dict), each writing the FULL corner set of BOTH
  // surfaces — 24 fin keys and the same laid flat through ST2FIN as 22 stab
  // keys — ONCE. No `read`: the corners cannot faithfully recover which
  // shape they came from once a builder has moved one (the honesty field).
  // The dorsal and the keel tab are the builder's own switches and are not
  // written (ruling (c)); the macro tier sizes what this shapes.
  { key: 'finArch', label: 'Tail stereotype', kind: 'starter',
    group: 'tail', status: 'live', once: true,
    help: 'the whole tail to start from — an outline and the size that goes ' +
          'with it; the size rows re-scale it, the expert rows move its corners',
    read: P => null,
    options: [
      { value: 'rounded', label: 'Rounded',
        icon: iconFin('rounded'),
        note: 'the Cub\'s round-topped fin and elliptical tailplane',
        writes: { cage: finArchOption('rounded') } },
      { value: 'straight', label: 'Straight taper',
        icon: iconFin('straight'),
        note: 'straight tapered edges, crisp corners — the classic homebuilt',
        writes: { cage: finArchOption('straight') } },
      { value: 'swept', label: 'Swept',
        icon: iconFin('swept'),
        note: 'a tall raked fin over a small tailplane — the post-war tourer',
        writes: { cage: finArchOption('swept') } },
      { value: 'broad', label: 'Broad slab',
        icon: iconFin('broad'),
        note: 'a big low-aspect tail that works at bush speeds',
        writes: { cage: finArchOption('broad') } },
      { value: 'tall', label: 'Tall & slender',
        icon: iconFin('tall'),
        note: 'a high narrow fin and a thin tailplane — the glider\'s',
        writes: { cage: finArchOption('tall') } },
    ] },

  // ---- undercarriage ------------------------------------------------------
  // `gear.type` is a MEASUREMENT (_cage_join.js): the join reads taildragger
  // vs tricycle off where the built third wheel stands. So the layout tile is
  // a STARTER over the cage's own stations, and the read mirrors the join's
  // rule through the leg kind. TUNE: the tricycle values are first-cut and
  // GATE ARCHETYPES' C172-alike is what proves them (it must MEASURE
  // tricycle after the starter runs).
  { key: 'gearLayout', label: 'Undercarriage', kind: 'starter',
    group: 'undercarriage', status: 'live',
    pair: [{ cage: 's2Leg', spec: 'gear.type', via: 'join' }],
    help: 'different aeroplanes on the ground — the placement rule ' +
          'inverts and the rest attitude follows',
    read: P => +P.hullOn ? 'hull' : +P.gearFloats ? 'floats'
      : (+P.s1On && +P.s1X <= 0.01) ? 'mono' : +P.s2Leg === 3 ? 'tail' : 'trike',
    // the spec channel carries the INTENT (`gear.type` is a real spec field
    // with a default); the join then measures the built cage and overwrites
    // it, and the two agreeing is exactly what the starter's cage values are
    // for. GATE ARCHETYPES flies the birth spec — pre-join — so without the
    // intent write every tricycle archetype would fly the default taildragger.
    options: [
      { value: 'tail', label: 'Taildragger',
        icon: iconSide({ canopy: 'screen', gear: 'tail' }),
        writes: { cage: { s2On: 1, s2Leg: 3, s2Z: 0.06, s2X: 0, s2R: 0.07,
                          s2Steer: 1, s2Brake: 0, s1Z: 2.00, s1Steer: 0,
                          s1On: 1, gearFloats: 0, hullOn: 0, s1X: mainsPairX, s2Nose: 0 },
                  spec: { gear: { type: 'taildragger' } } } },
      // THE STRUT IS THE LONG PART AND THE FORK IS THE SHORT ONE
      // (2026-09-11, alongside the nose-fairing repair). The height from the
      // keel to the axle is split between the leg's own `drop` and the
      // castor's `twLegDrop`, and it was split 0.22 / 0.175 — a nose oleo
      // 100 mm long carrying a 175 mm fork, which is the wrong way round for
      // every tricycle ever built and is why its fairing had nothing to fair.
      // 0.30 / 0.09 keeps the SUM within 5 mm, so the aeroplane sits where it
      // sat and only the proportions of the leg change.
      // THE STANCE (PERF STUDY chantier 3, 2026-09-15): at 0.30 every trike
      // born here sat 2 deg NOSE-DOWN (measured on the joined C172-alike:
      // deck -1.95 deg; the RV-alike -1.0, the Caravan-alike -2.1) — the
      // wing at -0.5 deg to the ground, the nosewheel loaded, and the pilot's
      // full up elevator could not raise the nose before 1.35 Vs: 560-680 m
      // of roll on a 172. A tricycle sits a touch nose-UP (GEN_RULES.trikeDeck
      // 1.2 on the rule gear, a real 172 ~1 deg): 0.37 puts the drawn ones
      // there (+0.2..+1.2 measured on the three).
      { value: 'trike', label: 'Tricycle',
        icon: iconSide({ canopy: 'screen', gear: 'trike' }),
        writes: { cage: { s2On: 1, s2Leg: 2, s2Z: 2.60, s2X: 0, s2R: 0.14,
                          s2Steer: 1, s2Brake: 0, s1Z: 0.95, s1Steer: 0,
                          s2Drop: 0.37, s2_twLegDrop: 0.09,
                          s1On: 1, gearFloats: 0, hullOn: 0, s1X: mainsPairX, s2Nose: 0 },
                  spec: { gear: { type: 'tricycle' } } } },
      // MONOWHEEL (the Archaeopteryx study's stage 1, 11 Nov; the user: "a true single-wheel gear type, we will reuse it
      // on other gliders"): THE MAINS ON THE CENTRELINE (half track 0: the join measures a single main and writes
      // gear.mono), a little aft of the CG as a tricycle's; ahead, the NOSE SKID - the third unit's leaf spring and shoe
      // (the tail skid's, the Tail contact row's Skid) at the nose; the wing rests on its WINGTIP SKID (the wing's own
      // row, on any tip). Any of these is the builder's to change after: a nose wheel, a tail skid behind instead
      { value: 'mono', label: 'Monowheel',
        icon: iconSide({ canopy: 'screen', gear: 'mono' }),
        note: 'one wheel on the centreline, a nose skid, the wing resting on a wingtip skid (a sailplane\'s)',
        writes: { cage: { s1On: 1, s1X: 0, s1Z: 0.95, s1Steer: 0,
                          s2On: 1, s2Leg: 3, s2Nose: 1, s2Z: 0.45, s2X: 0, s2R: 0.07, s2Steer: 4, s2Brake: 0,
                          wgTipSkid: 1, gearFloats: 0, hullOn: 0 },
                  spec: { gear: { type: 'tricycle', mono: true } } } },
      // THE FLOATS (H1, G383): both wheel stations off, the flag on; the
      // frame builds two floats sized by the gross (32_hydro's
      // floatParamsFor) and the flight starts on the water. Not drawn in the
      // garage until H2 draws the float and the join measures it.
      { value: 'floats', label: 'Floats',
        icon: iconSide({ canopy: 'screen', gear: 'floats' }),
        writes: { cage: { s1On: 0, s2On: 0, gearFloats: 1, hullOn: 0 },
                  spec: { gear: { type: 'floats' } } } },
      // HULL-B1 (the user, 4 Nov: "Yes to Hull as a fourth Undercarriage option"): THE FUSELAGE IS THE BOAT. The
      // wheel stations off, the floats off, the hull on (_cage_gen.js THE BOAT HULL: the same frames read as keel,
      // chine and gunwale) with a hard chine - the boat rows stay the builder's (Fuselage > boat hull)
      { value: 'hull', label: 'Hull', after: hullFit, hide: () => !SEA_LAB(),
        icon: iconSide({ canopy: 'screen', gear: 'hull' }),
        note: 'the fuselage is the boat: the frames\' bottoms become a planing V with a step',
        writes: { cage: { s1On: 0, s2On: 0, gearFloats: 0, hullOn: 1, crKeel: 3, hullTips: 1 },
                  spec: { gear: { type: 'hull' } } } },
    ] },

  // (after the Undercarriage row: designApply runs the rows in this order, and the Hull option's hard chine must not
  // overwrite a Soft chine's)
  // HULL-B7 (HULL-TYPES §3.4, the user 4 Nov: "keep going ... let's test this thing asap"): THE HULL FORM, a starter
  // over the boat rows (and the two shared ones that make a chine hard or soft) - the families the base already
  // flies; two steps, the pad, rails, sponsons are capabilities still to build (HULL-TYPES §3.6). Greyed until the
  // Undercarriage tile's Hull has made the fuselage a boat
  { key: 'hullForm', label: 'Hull form', kind: 'starter', group: 'structure', status: 'live', once: true,
    when: P => SEA_LAB() || !!+P.hullOn,   // SEA-OFF
    help: 'the boat\'s bottom: deadrise, step, chine - a starting point, every row stays yours (Fuselage > boat hull)',
    read: P => !+P.hullOn ? null : !+P.hullSteps ? 'stepless' : +P.crKeel < 1 ? 'soft' :
      +P.hullBeta >= 25 ? 'deep' : +P.hullBeta <= 17 ? 'flat' : 'classic',
    options: [
      { value: 'classic', label: 'Classic V', icon: iconHull(22, 0, 1), off: HULL_OFF,
        note: 'single step, 22 deg at the step: the Seabee, the Lake, the Widgeon',
        writes: { cage: { hullBeta: 22, hullBetaBow: 38, hullBetaA: 18, hullSteps: 1, hullHs: 0.07, crKeel: 3, botRound: 0 } } },
      { value: 'deep', label: 'Deep V', icon: iconHull(28, 0, 1), off: HULL_OFF,
        note: 'rough water: 28 deg at the step, a deeper step - the Seastar\'s kind',
        writes: { cage: { hullBeta: 28, hullBetaBow: 45, hullBetaA: 22, hullSteps: 1, hullHs: 0.085, crKeel: 3, botRound: 0 } } },
      { value: 'flat', label: 'Shallow V', icon: iconHull(15, 0, 1), off: HULL_OFF,
        note: 'calm water, early planing: 15 deg - the light-sport boats',
        writes: { cage: { hullBeta: 15, hullBetaBow: 30, hullBetaA: 13, hullSteps: 1, hullHs: 0.06, crKeel: 3, botRound: 0 } } },
      { value: 'soft', label: 'Soft chine', icon: iconHull(22, 0.35, 1), off: HULL_OFF,
        // (HULL-B12, the user: "softpy has an extremely narrow hull, where seats do not fit" - botRound 0.55 rounded the
        // bottom's corners IN, the chine with them: the waterplane a third narrower, the cabin floor too. The soft
        // chine is the CREASE softened only - the section keeps the cabin's width)
        note: 'the V kept, the chine crease softened into the topsides - the full width',
        writes: { cage: { hullBeta: 22, hullBetaBow: 38, hullBetaA: 18, hullSteps: 1, hullHs: 0.07, crKeel: 0.4, botRound: 0 } } },
      { value: 'stepless', label: 'Stepless', icon: iconHull(8, 1, 0), off: HULL_OFF,
        note: 'a round body with no step (the LISA Akoya\'s, on foils): slow to plane, hydrofins still to come',
        writes: { cage: { hullBeta: 8, hullBetaBow: 20, hullBetaA: 8, hullSteps: 0, crKeel: 0, botRound: 0.25 } } },   // (B12: a light rounding - 1 narrowed it as the soft chine's did)
    ] },

  // RETRACT-1 (2026-11-03, futureDesigns/RETRACT-STUDY-2026-11.md §3.1): LIVE on a tricycle - the tile stands in the
  // gear layer's `gearRetract` row and follows its rules (shown on a wheeled tricycle only). Mass (GEN_RULES.retractKg),
  // drag (the gear's own CdA, off as it comes up), price (GEN_PRICES.retract) and the handle to remember
  { key: 'retract', label: 'Retraction', kind: 'discriminator',
    group: 'undercarriage', status: 'live', twin: ['gearRetract'],
    // RETRACT-LAB (SEAPLANES-LAND 7 Nov): behind the retract switch, as its row is (_cage_gear.js RETRACT_LAB)
    when: () => !(typeof window !== 'undefined' && window.CAGE_RETRACT_LAB) || window.CAGE_RETRACT_LAB(),
    help: 'the wheels swing up in flight: speed, for mass, price and a handle to remember',
    read: P => Math.round(+P.gearRetract || 0),
    options: [
      { value: 0, label: 'Fixed', icon: ICON.fixed,
        writes: { cage: { gearRetract: 0 } } },
      { value: 1, label: 'Retractable', icon: ICON.retract,
        note: 'gear up after the climb is positive, down before the landing — the horn reminds',
        writes: { cage: { gearRetract: 1 } } },
    ] },

  // THE SUSPENSION IS THE LEG (2026-09-11, the user: "YOU tend to use complex
  // suspensions a lot. Most little planes have simple beams"). It was, and it
  // still is — but this row only ever wrote `s1_shockKind`, the SHOCK on a
  // swinging link, and `s1Leg` stayed at the page's own 1. So every archetype
  // in the shed, whatever its card said, was drawn on the LINK V: a pivoted
  // arm, a V strut, a panel and a coil-over, twenty-five times. The join has
  // read the leg KIND as the suspension since G133 ("a beam leg IS a
  // spring-steel blade and a telescopic leg IS an oleo") — this row simply
  // never wrote it. Three options, three leg families, and the shock row
  // stays for the one family that really has a shock to choose.
  { key: 'suspension', label: 'Suspension', kind: 'starter',
    group: 'undercarriage', status: 'live', twin: ['s1Leg'],
    // G132: the join measures the drawn leg back into the spec, so the
    // mains' own rows can no longer fly a bungee wearing an oleo — the pair
    // is what _join_check proves
    pair: [{ cage: 's1Leg', spec: 'gear.suspension', via: 'join' },
           { cage: 's1_shockKind', spec: 'gear.suspension', via: 'join' }],
    // G2760: read off the LEG the tile writes (the join measures the same leg
    // back into the spec), because the tile now stands in the leg row's own
    // slot and must light whatever the row holds — a spec read lit nothing
    // until the next join
    read: P => ['spring', 'bungee', 'oleo', null, 'lever'][Math.round(P.s1Leg)] || null,
    options: [
      { value: 'spring', label: 'Spring steel blade', icon: ICON.suspSpring,
        note: 'the leg IS the spring — a tapered blade off a belly saddle',
        writes: { spec: { gear: { suspension: 'spring' } },
                  cage: { s1Leg: 0, s1_shockKind: 0 } } },
      { value: 'bungee', label: 'Bungee cord V', icon: ICON.suspBungee,
        note: 'a swinging half-axle on a V strut, sprung by a rubber wrap',
        writes: { spec: { gear: { suspension: 'bungee' } },
                  cage: { s1Leg: 1, s1_shockKind: 1 } } },
      { value: 'oleo', label: 'Oleo strut', icon: ICON.suspOleo,
        note: 'a telescopic strut with a torque scissor and a drag brace',
        writes: { spec: { gear: { suspension: 'oleo' } },
                  cage: { s1Leg: 2, s1_shockKind: 2 } } },
      // WILGA-GEAR (futureDesigns/WILGA-GEAR-STUDY-2026-11.md): the PZL-104 Wilga's long-stroke trailing link - a fixed
      // leg, a trailing arm on a pivot, a nitrogen-oil strut; a Wilga-length leg (the drop) so its 0.27 m of travel clears
      { value: 'lever', label: 'Trailing-link oleo (Wilga type)', icon: ICON.suspOleo,
        note: 'a fixed leg, a trailing arm on a pivot and a two-stage gas-oil strut: soft and very long-stroke, for rough strips',
        writes: { spec: { gear: { suspension: 'lever' } },
                  cage: { s1Leg: 4, s1_shockKind: 2, s1Drop: 0.85 } } },
    ] },

  { key: 's1Fair', label: 'Wheel fairings', kind: 'starter',
    group: 'undercarriage', status: 'live',
    // 2026-09-04 (the user: "the fairing is missing for the front wheel of
    // tricycle"): the tile wrote the MAINS' row only, so a trike's nose wheel
    // stayed bare whatever the card said. Both stations, one choice.
    read: P => Math.round(P.s1Fair),
    options: [
      { value: 0, label: 'None', icon: ICON.fairNone,
        writes: { cage: { s1Fair: 0, s2Fair: 0 } } },
      { value: 1, label: 'Spats', icon: ICON.fairSpat,
        writes: { cage: { s1Fair: 1, s2Fair: 1 } } },
      { value: 2, label: 'Full trousers', icon: ICON.fairFull,
        writes: { cage: { s1Fair: 2, s2Fair: 2 } } },
    ] },

  // ---- the part tiles (G2760) ---------------------------------------------
  // THE BIG BUTTONS THAT TAKE A ROW'S SLOT (the user's slider review, 10 Oct:
  // "big buttons for fin / rudder (horn balance, etc)", "the keel extension
  // and the leading edges could be big buttons with drawings", "buttons for
  // the type of cut" on the stabs, "exhaust should have big buttons", "a
  // couple more big buttons, for the leg fairing, the steering and the wheel
  // carcass. We should remove the drop-down equivalent options").
  //
  // Each is ONE ROW'S CHOICES AS TILES: `twin` names the row, every option
  // writes that row's own value and nothing else, and the read is the row's
  // value — so the tile IS the row, drawn bigger. `slot: true` keeps them out
  // of the Custom-build grid (they are a part's detail, not a birth choice);
  // the editor draws each one where its row was, and the row is not drawn.
  // G2770 (the user: "The main option is nose front; either firewall or
  // aerodynamic. this should definitely be one of the main options"): the
  // nose part's TYPE, as tiles in its row's slot
  { key: 'noseFrontT', label: 'Nose front', kind: 'discriminator',
    group: 'structure', status: 'live', slot: true, twin: ['noseFinish'],
    read: P => Math.round(P.noseFinish || 0),
    options: [
      { value: 0, label: 'Firewall', icon: iconNoseFront(false),
        note: 'a flat face for an engine on the nose', writes: { cage: { noseFinish: 0 } } },
      { value: 1, label: 'Aerodynamic', icon: iconNoseFront(true),
        note: 'a faired, domed nose: nothing is bolted to it', writes: { cage: { noseFinish: 1 } } },
    ] },
  { key: 'finCutT', label: 'Fin / rudder', kind: 'discriminator',
    group: 'tail', status: 'live', slot: true, twin: ['finCut'],
    read: P => Math.round(P.finCut || 0),
    options: [
      { value: 0, label: 'Uncut', icon: iconCut('fin', 0),
        note: 'one sheet, no moving rudder drawn', writes: { cage: { finCut: 0 } } },
      { value: 1, label: 'Hinge only', icon: iconCut('fin', 1),
        note: 'the rudder hangs on a straight hinge line', writes: { cage: { finCut: 1 } } },
      { value: 2, label: 'Horn balance', icon: iconCut('fin', 2),
        note: 'the rudder\'s top reaches forward of the hinge', writes: { cage: { finCut: 2 } } },
    ] },
  { key: 'finKeelT', label: 'Keel extension', kind: 'discriminator',
    group: 'tail', status: 'live', slot: true, twin: ['finKeel'],
    read: P => Math.round(P.finKeel || 0),
    options: [
      { value: 0, label: 'None', icon: iconFinExtra(null),
        writes: { cage: { finKeel: 0 } } },
      { value: 1, label: 'Keel extension', icon: iconFinExtra('keel'),
        note: 'the fin runs on under the tail cone', writes: { cage: { finKeel: 1 } } },
    ] },
  { key: 'finDorsalT', label: 'Leading edge', kind: 'discriminator',
    group: 'tail', status: 'live', slot: true, twin: ['finDorsal'],
    read: P => Math.round(P.finDorsal || 0),
    options: [
      { value: 0, label: 'Plain', icon: iconFinExtra(null),
        writes: { cage: { finDorsal: 0 } } },
      { value: 1, label: 'Dorsal fillet', icon: iconFinExtra('dorsal'),
        note: 'a long low fillet runs the leading edge forward along the deck',
        writes: { cage: { finDorsal: 1 } } },
    ] },
  // CONFIG-MATRIX: the same choice on rod-style twin booms, in ITS row's slot (finDorsalTube, _cage_fin.js) - the
  // dorsal the user wanted "on the pod too"
  { key: 'finDorsalTubeT', label: 'Leading edge', kind: 'discriminator',
    group: 'tail', status: 'live', slot: true, twin: ['finDorsalTube'],
    read: P => Math.round(P.finDorsalTube || 0),
    options: [
      { value: 0, label: 'Plain', icon: iconFinExtra(null),
        writes: { cage: { finDorsalTube: 0 } } },
      { value: 1, label: 'Dorsal fillet', icon: iconFinExtra('dorsal'),
        note: 'a long low fillet runs the leading edge forward along the boom',
        writes: { cage: { finDorsalTube: 1 } } },
    ] },
  { key: 'stCutT', label: 'Stab / elevator', kind: 'discriminator',
    group: 'tail', status: 'live', slot: true, twin: ['stCut'],
    read: P => Math.round(P.stCut || 0),
    options: [
      { value: 0, label: 'Uncut', icon: iconCut('stab', 0), writes: { cage: { stCut: 0 } } },
      { value: 1, label: 'Hinge only', icon: iconCut('stab', 1), writes: { cage: { stCut: 1 } } },
      { value: 2, label: 'Horn balance', icon: iconCut('stab', 2), writes: { cage: { stCut: 2 } } },
    ] },
  // THE SEAT. 'Between the booms' is the Booms tile's own seat (it writes 3
  // with the twin booms) and only a twin-boom build shows it — on one boom
  // it put the stab through the boom's middle (G2760, A0's ruling on the
  // user's "make it work or delete it"). A saved 3 still loads and lights.
  { key: 'stMountT', label: 'Stab sits', kind: 'discriminator',
    group: 'tail', status: 'live', slot: true, twin: ['stMount'],
    read: P => Math.round(P.stMount || 0),
    options: [
      { value: 0, label: 'On the keel', icon: iconSeat(0), writes: { cage: { stMount: 0 } } },
      { value: 1, label: 'On the deck', icon: iconSeat(1), writes: { cage: { stMount: 1 } } },
      { value: 2, label: 'On the fin tip', icon: iconSeat(2), off: CM_OFF.twinT, writes: { cage: { stMount: 2 } } },
      { value: 3, label: 'Between the booms', icon: iconSeat(3),
        hide: P => !+P.boomTwin, writes: { cage: { stMount: 3 } } },
      { value: 4, label: 'A V from the booms', icon: iconSeat(3),
        hide: P => !+P.boomTwin, writes: { cage: { stMount: 4 } } },
    ] },
  { key: 'exhaustT', label: 'Exhaust', kind: 'discriminator',
    group: 'propulsion', status: 'live', slot: true, twin: ['eng_exStyle'],
    read: P => Math.round(P.eng_exStyle || 0),
    options: [
      { value: 0, label: 'None', icon: iconExhaust(0), writes: { cage: { eng_exStyle: 0 } } },
      { value: 1, label: 'Stacks', icon: iconExhaust(1),
        note: 'a short pipe off every port', writes: { cage: { eng_exStyle: 1 } } },
      { value: 2, label: 'Collector', icon: iconExhaust(2),
        note: 'the ports gathered into one pipe a bank', writes: { cage: { eng_exStyle: 2 } } },
      { value: 3, label: 'Expansion', icon: iconExhaust(3),
        note: 'the two-stroke\'s tuned chamber', writes: { cage: { eng_exStyle: 3 } } },
      { value: 4, label: 'Ejector stubs', icon: iconExhaust(4),
        note: 'short stubs swept back off the cowl\'s side (the Merlin\'s)', writes: { cage: { eng_exStyle: 4 } } },
    ] },
  ...[1, 2].map(i => ({ key: (i === 1 ? 'mains' : 'third') + 'FairT',
    label: 'Fairing', kind: 'discriminator',
    group: 'undercarriage', status: 'live', slot: true, twin: ['s' + i + 'Fair'],
    read: P => Math.round(P['s' + i + 'Fair'] || 0),
    options: [
      { value: 0, label: 'None', icon: ICON.fairNone, writes: { cage: { ['s' + i + 'Fair']: 0 } } },
      { value: 1, label: 'Spat', icon: ICON.fairSpat, writes: { cage: { ['s' + i + 'Fair']: 1 } } },
      { value: 2, label: 'Trousers', icon: ICON.fairFull, writes: { cage: { ['s' + i + 'Fair']: 2 } } },
    ] })),
  ...[1, 2].map(i => ({ key: (i === 1 ? 'mains' : 'third') + 'LegFairT',
    label: 'Leg fairing', kind: 'discriminator',
    group: 'undercarriage', status: 'live', slot: true, twin: ['s' + i + 'LegFair'],
    read: P => Math.round(P['s' + i + 'LegFair'] || 0),
    options: [
      { value: 0, label: 'Bare', icon: iconLegFair(0), writes: { cage: { ['s' + i + 'LegFair']: 0 } } },
      { value: 1, label: 'Streamlined', icon: iconLegFair(1),
        writes: { cage: { ['s' + i + 'LegFair']: 1 } } },
    ] })),
  { key: 'mainsSteerT',
    label: 'Steering', kind: 'discriminator',
    group: 'undercarriage', status: 'live', slot: true, twin: ['s1Steer'],
    read: P => Math.round(P.s1Steer || 0),
    options: [
      { value: 0, label: 'Fixed', icon: iconSteer(0), writes: { cage: { s1Steer: 0 } } },
      { value: 1, label: 'Linked', icon: iconSteer(1),
        note: 'turned by the rudder pedals', writes: { cage: { s1Steer: 1 } } },
      { value: 2, label: 'Castor', icon: iconSteer(2),
        note: 'free to swivel, trailing its pivot', writes: { cage: { s1Steer: 2 } } },
    ] },
  // G3800 (TAILWHEELS): THE TAIL CONTACT, the four kinds that fly (30_solver twLine; the gear page's TW_STEERS). An old
  // save's 0 reads as the steerable wheel it always flew
  { key: 'thirdSteerT',
    label: 'Tail contact', kind: 'discriminator',
    group: 'undercarriage', status: 'live', slot: true, twin: ['s2Steer'],
    read: P => Math.max(1, Math.round(P.s2Steer || 0)),
    options: [
      { value: 1, label: 'Steerable', icon: iconSteer(1),
        note: 'sprung to the rudder; swivels free past its arc in a tight turn, re-locks near centre (Scott type)',
        writes: { cage: { s2Steer: 1 } } },
      { value: 2, label: 'Lockable', icon: iconSteer(3),
        note: 'locked straight for the runway, a free castor to taxi (brake and power steer it)',
        writes: { cage: { s2Steer: 2 } } },
      { value: 3, label: 'Fixed', icon: iconSteer(0), note: 'always straight', writes: { cage: { s2Steer: 3 } } },
      { value: 4, label: 'Skid', icon: iconSteer(4),
        note: 'a sprung skid on a steel shoe: it drags, and that is the brake', writes: { cage: { s2Steer: 4 } } },
    ] },
  // THE BRAKES (GEN_BRAKES, the user 9 Nov: "if you want better brakes, then it's gonna add weight to your plane"): the
  // brakes' hold row's twin - and the drawn brake follows (drums drawn as drums, discs as discs)
  { key: 'brakesT', label: 'Brakes', kind: 'discriminator',
    group: 'undercarriage', status: 'live', slot: true, twin: ['brkHold'],
    help: 'how hard the brakes can hold: stronger brakes stop shorter, weigh more and cost more',
    read: P => Math.round(P.brkHold || 0),
    options: () => [['as it was', 'locks the wheels on any surface (the old law, no mass)', 0],
                    ['Heel drums', 'about 0.2 g on a 550 kg aeroplane: the J-3, the D.112', 1],
                    ['Single-caliper discs', 'Cleveland class: about the grass grip of a 600 kg aeroplane', 0],
                    ['Double-caliper discs', 'Beringer / Grove class: the bush builds', 0],
                    ['Sailplane drum', 'one small drum in a glider\'s wheel, on the airbrake handle', 1]]
      .map(([label, note, drum], i) => {
        const B = typeof GEN_BRAKES !== 'undefined' ? GEN_BRAKES : (W.GEN_BRAKES || null), k = [null, 'drum', 'disc', 'double', 'sailplane'][i];
        const R = B && k ? B[k] : null;
        // (a slot tile writes its own row only, GATE DESIGN: the drawn brake stays the gear page's whBrake row)
        void drum;
        // (WS-240: the torque in * Planes' words, estimated until sourced, from the gear page's BRAKE_TEXT)
        // (only once the physics carries that model - before it, the old words and the old law's N a wheel)
        const GPg = W.GEAR_PAGE, T = GPg && GPg.brakeModel && GPg.brakeModel() && GPg.BRAKE_TEXT && GPg.BRAKE_TEXT[i];
        return { value: i, label, icon: iconBrake(i), note: T ? T + (R ? ' - ' + R.kg + ' kg' : '') : R ? note + ' - ' + R.kg + ' kg, ' + R.perWheelN + ' N a wheel' : note,
                 writes: { cage: { brkHold: i } } }; }) },
  // WS-240 (the user via A0 + * Planes, 7 Dec): the two rows beside the brakes' hold, their tiles shown once a brake is
  // chosen (the torque behind each is * Planes' physics; its ratings estimated until sourced)
  { key: 'brakeCtlT', label: 'Brake control', kind: 'discriminator',
    group: 'undercarriage', status: 'live', slot: true, twin: ['brkCtl'], when: P => !!(W.GEAR_PAGE && W.GEAR_PAGE.brakeModel()) && +P.brkHold > 0 && Math.round(+P.brkHold) !== 4,
    help: 'how the brakes are worked: toe or heel brakes hold each main on its own (steering by brake), a hand lever holds both together',
    read: P => (P.brkCtl != null ? Math.round(+P.brkCtl) : [0, 1, 0, 0, 2][Math.round(+P.brkHold || 0)] || 0),   // (absent: the brakes' own control, drums heel)
    options: [['Toe brakes', 'on top of the rudder pedals: each main on its own', 0], ['Heel brakes', 'pedals under the heels: each main on its own - the J-3, the Tiger Moth', 1],
              ['Hand lever', 'one lever, both wheels together, no differential: ultralights, sailplanes', 2]]
      .map(([label, note, i]) => ({ value: i, label, icon: iconBrakeCtl(i), note, writes: { cage: { brkCtl: i } } })) },
  { key: 'brakeLineT', label: 'Brake line', kind: 'discriminator',
    group: 'undercarriage', status: 'live', slot: true, twin: ['brkLine'], when: P => !!(W.GEAR_PAGE && W.GEAR_PAGE.brakeModel()) && +P.brkHold > 0,
    help: 'what carries the force to the brake: hydraulic is firm and quick, a cable gives less at full force and comes on softer',
    read: P => Math.round(P.brkLine || 0),
    options: [['Hydraulic', 'a master cylinder and a line: firm and quick', 0], ['Cable', 'a cable and its pulleys: 0.7 of the torque, a dead band, slower', 1]]
      .map(([label, note, i]) => ({ value: i, label, icon: iconBrakeLine(i), note, writes: { cage: { brkLine: i } } })) },
  { key: 'carcassT', label: 'Tyre carcass', kind: 'discriminator',
    group: 'undercarriage', status: 'live', slot: true, twin: ['whProfile'],
    read: P => Math.round(P.whProfile || 0),
    options: [
      { value: 0, label: 'Standard', icon: iconCarcass(0), writes: { cage: { whProfile: 0 } } },
      { value: 1, label: 'Tundra balloon', icon: iconCarcass(1),
        note: 'a fat low-pressure tyre for rough strips', writes: { cage: { whProfile: 1 } } },
      { value: 2, label: 'Slim', icon: iconCarcass(2), writes: { cage: { whProfile: 2 } } },
      // MONOWHEEL (the user, 11 Nov: "for gliders, we need to allow super light wheels ... a new model"): wire spokes, a
      // narrow tube tyre - its own mass law, price and drag (GEN_RULES.wheelCycleKg, GEN_PRICES.wheelCycle)
      { value: 3, label: 'Bicycle (light)', icon: iconCarcass(3),
        note: 'a wire-spoked wheel on a narrow tube tyre: a glider\'s, a third of an aircraft wheel\'s weight', writes: { cage: { whProfile: 3 } } },
      // CAR-3: the 1940s truck's military lug tyre (the van's; 4 since L40d - MONOWHEEL's bicycle took 3 first)
      { value: 4, label: 'Military lug', icon: iconCarcass(3),
        note: 'a tall 1940s truck tyre, chevron lugs', writes: { cage: { whProfile: 4 } } },
    ] },

  // THE COWL PRESETS (G2760, the user: "we need presets for the cowl shape,
  // one for each engine configuration" — one per ENGINE TYPE, the user's
  // answer through A0). A starter: the shape is the preset's, the size is
  // the FITTED engine's, measured on the next build by the cowl layer's own
  // door (_cage_cowl.js COWL_PRESETS / CAGE_COWL_PRESET_NEXT — `after`), and
  // every row is the builder's afterwards. `once`: no shape can be read back
  // into which preset made it. `writes` is the fit mode the presets share;
  // the rest lands through the door, and the undo takes the whole panel.
  // Head-of-column tiles of the Cowl part (`grid: false` keeps them out of
  // the Custom-build grid: a birth gets its cowl from its engine already).
  { key: 'cowlPreset', label: 'Cowl preset', kind: 'starter',
    group: 'propulsion', status: 'live', once: true, grid: false,
    when: P => +P.cowlOn,
    help: 'the shape for that kind of engine, sized to the one fitted',
    read: P => null,
    options: [['flat', 'Boxer', 'engFlat'], ['inline', 'In-line', 'engInline'],
              ['vee', 'V engine', 'engVee'], ['faired', 'Faired V (Spitfire)', 'engVee'],
              ['radial', 'Radial', 'engRadial'],
              ['electric', 'Electric', 'engElectric'], ['turbine', 'Turboprop', 'engTurbine']]
      .map(([v, label, ic]) => ({ value: v, label, icon: ICON[ic],
        writes: { cage: { fitNose: 2 } },
        after: () => { if (W.CAGE_COWL_PRESET_NEXT) W.CAGE_COWL_PRESET_NEXT(v); } })) },

  // ---- livery -------------------------------------------------------------
  // WRITE `paint`, NOT `finish` (§5.9): paint is the generated three-colour
  // scheme every aeroplane has had since G4; finish stays null — the factory
  // finish — and the FINISH tab is where the fine work already lives.
  { key: 'scheme', label: 'Scheme', kind: 'starter',
    group: 'livery', status: 'live',
    read: (P, S) => {
      const p = S && S.paint; if (!p) return null;
      if (p.job === 'bare') return 'bare';
      if (p.job === 'self') return 'white';
      return p.sweep >= 0.5 ? 'sweep' : 'trim';
    },
    options: [
      { value: 'bare', label: 'Bare / primer', icon: ICON.schemeBare,
        writes: { spec: { paint: { job: 'bare' } } } },
      // WEIGHT STUDY: white from the material (gelcoat, pre-dyed cloth, ripstop) - no paint, no kilos; the base is white
      { value: 'white', label: 'White (self-coloured)', icon: ICON.schemeBare, note: 'no paint: the gelcoat or the cloth is the white; a scheme on it adds its share',
        writes: { spec: { paint: { job: 'self', sweep: 0, base: 0xf3f4f1 } } } },
      { value: 'trim', label: 'Trim line', icon: ICON.schemeTrim,
        writes: { spec: { paint: { job: 'full', sweep: 0.35 } } } },
      { value: 'sweep', label: 'Full sweep', icon: ICON.schemeSweep,
        writes: { spec: { paint: { job: 'full', sweep: 0.65 } } } },
    ] },

  { key: 'base', label: 'Base colour', kind: 'starter',
    group: 'livery', status: 'live',
    read: (P, S) => S && S.paint ? S.paint.base : null,
    options: [
      ['Cub yellow', 0xf2c437], ['Cream', 0xefe6cf], ['Signal red', 0xb5342a],
      ['Sky blue', 0x7fa8c9], ['Forest', 0x3d5c40], ['Silver', 0xc7c9cc],
    ].map(([label, hex]) => ({ value: hex, label, icon: iconSwatch(hex),
      writes: { spec: { paint: { base: hex } } } })) },

  { key: 'trim', label: 'Trim colour', kind: 'starter',
    group: 'livery', status: 'live',
    read: (P, S) => S && S.paint ? S.paint.trim : null,
    options: [
      ['Night blue', 0x1b3a5c], ['Black', 0x20211f], ['Oxide red', 0x7c3327],
      ['White', 0xf4f2ea], ['Dark green', 0x2c4a31], ['Orange', 0xc96f2a],
    ].map(([label, hex]) => ({ value: hex, label, icon: iconSwatch(hex),
      writes: { spec: { paint: { trim: hex } } } })) },
];

// G3517: the open tandem trainer's rows (the round body, both sections open, the pilot in the rear)
// THE BODY'S COLOUR AS THE GLOBAL PAINT PICK WRITES IT (aeroskin.js aeroBaseReach, G2750): every exterior cage section
// - the skin, the rail bands, the pillars - not `body` alone (a tint on `body` left the round body's rails in the
// fabric's own colour on the bench). The liveries' cards spread it into finish.sections beside spec.paint.base.
const BODY_PAINT = hex => Object.fromEntries(['body', 'taper', 'taperPanel', 'waistband', 'ceilingLoop', 'floorLoop',
  'pillarWindow', 'pillarCabin', 'pillarPassenger', 'pillarTail', 'pillarFront', 'pillarTaper'].map(k => [k, { tint: hex }]));
const OPEN_TANDEM = {
  aeroNose: 1, noseFinish: 0, topRound: 1, botRound: 0,
  // the upper plane's centre section cut back at the trailing edge over the cockpit (GEN_CENTRE_KEYS 'cutout': the
  // PT-17's and the DH.82A's, the way a seated occupant gets in and looks up)
  wgCentre: 3,
  cpOpen: 1, paxOpen1: 1, paxCount: 1, pilotRear: 1, cabOcc: 0, paxSeatZ: 0.12,
  openCut: 0, openFore: 0.12, openAft: 0.12, openRim: 0.022, openScreen: 1, openScreenH: 0.24, openScreenRake: 38,
};
// ---------------------------------------------------------------------------
// APPLY — the one code path the tiles AND the gate go through, so the
// aeroplane the gate flies is the aeroplane the tile builds.
// ---------------------------------------------------------------------------
const rowByKey = {};
for (const r of DESIGN_ROWS) rowByKey[r.key] = r;

// G292: THE BIRTH ROWS — class and role, row-shaped so `optionOf`,
// `designApply` and the test planes' inactive check resolve a card's `class`/`role`
// exactly as they resolve its tiles, but NOT in DESIGN_ROWS: the grid
// never draws them, no `read` claims them, and their options write nothing
// live — each is a seed and nothing else, composed FIRST at birth (below).
const BIRTH_ROWS = [
  { key: 'class', label: 'Size class', kind: 'birth', options: CLASS_ROWS },
  { key: 'role', label: 'Role', kind: 'birth', options: ROLE_ROWS },
];
for (const r of BIRTH_ROWS) rowByKey[r.key] = r;

const rowOptions = r =>
  typeof r.options === 'function' ? r.options() : (r.options || []);

function optionOf(rowKey, value) {
  const r = rowByKey[rowKey];
  if (!r) return null;
  return rowOptions(r).find(o => o.value === value) || null;
}

// deep-merge b into a (plain objects only — the spec patch shape)
function designMerge(a, b) {
  for (const k in b) {
    if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]))
      designMerge(a[k] || (a[k] = {}), b[k]);
    else a[k] = b[k];
  }
  return a;
}

// resolve one selection map { rowKey: optionValue } into { cage, spec,
// missing }. `base` is the P the function-values see — every earlier write
// already applied, in DESIGN_ROWS order with `class` and `role` hoisted
// first (the archetype contract). engPreset name-values resolve to the
// panel's index here, and an unknown option lands in `missing` instead of
// silently writing nothing.
//
// G132: `opts.seeds` (default TRUE — birth, archetypes and the gate all
// compose the whole recipe) folds each option's one-shot `seed` in after
// its live `writes`; the PANEL passes seeds:false, which is the whole
// label-vs-starting-values split.
function designApply(P, sel, opts) {
  const seeds = !opts || opts.seeds !== false;
  const cage = {}, spec = {}, missing = [], afters = [];
  const work = Object.assign({}, P);
  const order = ['class', 'role'].concat(
    DESIGN_ROWS.map(r => r.key).filter(k => k !== 'class' && k !== 'role'));
  for (const rowKey of order) {
    if (!(rowKey in sel)) continue;
    const opt = optionOf(rowKey, sel[rowKey]);
    if (!opt) { missing.push(rowKey + '=' + sel[rowKey]); continue; }
    if (opt.inactive) continue;          // greyed tiles never write
    const chans = [opt.writes || {}];
    if (seeds && opt.seed) chans.push(opt.seed);
    for (const wr of chans) {
      for (const k in (wr.cage || {})) {
        let v = wr.cage[k];
        if (typeof v === 'function') v = v(work);
        if (k === 'engPreset' && typeof v === 'string') {
          const i = designPresetIndex(v);
          if (i === null) { missing.push('engPreset ' + v); continue; }
          v = i;
        }
        cage[k] = v; work[k] = v;
      }
      if (wr.spec) designMerge(spec, wr.spec);
    }
    // HULL-B8: the option's `after` door BY NAME (a headless caller hands it to the page chain: _load_build.js
    // gameSpecFull's `afters`, as design_flow.js doApply runs it in the game)
    if (opt.after && opt.after.door && !afters.includes(opt.after.door)) afters.push(opt.after.door);
  }
  return { cage, spec, missing, afters };
}

// G132: ONE option's seed, resolved against the live P — the panel's
// explicit "apply the starting values" action. Same resolution rules as
// designApply (function values, engPreset names), one code path's worth
// of them, so the pill and the birth cannot disagree about what a seed is.
function designSeed(P, rowKey, value) {
  const opt = optionOf(rowKey, value);
  if (!opt || !opt.seed) return { cage: {}, spec: {} };
  const cage = {}, work = Object.assign({}, P);
  for (const k in (opt.seed.cage || {})) {
    let v = opt.seed.cage[k];
    if (typeof v === 'function') v = v(work);
    if (k === 'engPreset' && typeof v === 'string') {
      const i = designPresetIndex(v);
      if (i === null) continue;
      v = i;
    }
    cage[k] = v; work[k] = v;
  }
  return { cage,
           spec: JSON.parse(JSON.stringify(opt.seed.spec || {})) };
}

// how many CURRENTLY NON-DEFAULT values a write set is about to change — the
// number a starter must state before it runs (§2). `defaults` is the panel's
// own base (CAGE_PARAMS + page defaults); tolerance is relative, the same
// float-noise argument as editor.js's dirtyOf.
function designOverwriteCount(P, cageWrites, defaults) {
  let n = 0;
  const near = (a, b) => Math.abs((+a) - (+b)) <=
    Math.max(1e-9, Math.abs(+b) * 1e-6) ||
    (isNaN(+a) && isNaN(+b) && a === b);
  for (const k in cageWrites) {
    const cur = P[k], def = defaults ? defaults[k] : undefined;
    if (near(cur, cageWrites[k])) continue;          // no change at all
    if (def !== undefined && near(cur, def)) continue; // default -> free
    n++;
  }
  return n;
}

// BAKE A BIRTH — the whole recipe, in the declaration, so the overlay and
// GATE ARCHETYPES compose the identical spec (the STOCK recipe garage.js
// bakes its shelf by: template + page defaults + the selection, out through
// cageToSpec as deviations). The engine preset's ~40 values land through the
// panel's own exported mapping — an index alone would bake a default engine
// wearing the preset's name.
// THE FULL CAGE OF A SELECTION (TAIL CHANTIER 2, P0): the page's own P for
// an archetype — defaults ⊕ the tiles' writes ⊕ the card's cage patch ⊕ the
// engine preset — as one object, so the headless tail (_tail_headless.js
// tailBuild) and the sweep build the drawn tail from exactly what the page
// would draw. designBake is this plus the spec composition.
// G445.3 (2026-09-20, the user: "make the C172-alike card this build too"):
// A CARD THAT IS A STOCK DESIGN. `over.stock` names a row of the page's
// stock designs (tools/_cage_page5.js presets + builds — the shelf's rows,
// imported verbatim from a finished build) and the card bakes THAT
// aeroplane: the stock cage over the tiles' cage (every key, as the shelf
// bakes it), the stock build's sections over the composed spec, no tail
// seed and no preset re-apply (the drawing is already the truth — the
// join measured it when the build was saved). The tiles (`sel`) remain
// the card's stated intent: the chooser shows them, the inactive check walks
// them, and a rule that reads the selection still reads the type's. One
// keeper: the shelf row; three doors: the shelf, the chooser, the gates.
function designStock(nm) {
  const PG = W.CAGE_PAGE || ((typeof CAGE_PAGE !== 'undefined') ? CAGE_PAGE : null);
  const pre = PG && PG.presets && PG.presets[nm];
  if (!pre) throw new Error('no stock design ' + nm);
  const cage = Object.assign({}, pre); delete cage._base;
  const B = PG.builds && PG.builds[nm];
  return { cage, spec: B ? JSON.parse(JSON.stringify(B)) : {} };
}

function designFull(sel, over) {
  const C2 = W.CAGE2 || ((typeof CAGE2 !== 'undefined') ? CAGE2 : null);
  const PG = W.CAGE_PAGE || ((typeof CAGE_PAGE !== 'undefined') ? CAGE_PAGE : null);
  if (!C2 || !C2.cageToSpec) throw new Error('CAGE2 not loaded');
  const base = Object.assign(C2.cageDefaults(), (PG && PG.defaults) || {});
  const { cage, spec, missing } = designApply(base, sel);
  if (missing.length) throw new Error('unresolved: ' + missing.join(', '));
  const stock = over && over.stock ? designStock(over.stock) : null;
  if (stock) Object.assign(cage, stock.cage);
  // G140: the archetype's own cage patch — the retired planform tiles'
  // writes live here now. Function values resolve against the selection's
  // result, so "tip = 0.72 of the chord" reads the class's chord.
  if (over && over.cage) {
    const work = Object.assign({}, base, cage);
    for (const k in over.cage) {
      let v = over.cage[k];
      if (typeof v === 'function') v = v(work);
      cage[k] = v; work[k] = v;
    }
  }
  // SEA-OFF: a card's RETRACT-LAB rows (labCage) only with the lab switch on
  if (over && over.labCage && SEA_LAB()) for (const k in over.labCage) cage[k] = over.labCage[k];
  const full = Object.assign(base, cage);
  if (!stock && 'engPreset' in cage && W.CAGE_ENG_APPLY_PRESET) {
    const nm = designPresetNames()[Math.round(cage.engPreset)];
    if (nm) W.CAGE_ENG_APPLY_PRESET(full, nm);
    // (12 Nov: A CARD'S OWN ENGINE-BENCH ROWS WIN over the preset it picked - the Archaeopteryx's mount pared to nothing
    // on its E-811 was overwritten here, the preset applied after the card; a card without such rows is untouched)
    if (over && over.cage) for (const k in over.cage) if (/^eng_/.test(k) && typeof over.cage[k] !== 'function') full[k] = cage[k] = over.cage[k];
  }
  // ENGINE-COOLING 3: the birth opens the cowl to what the engine needs (designCoolBirth); a stock tile is not a birth
  if (!stock) { const cw = designCoolBirth(full); for (const k in cw) cage[k] = cw[k]; }
  return { full, cage, spec };
}

// ENGINE-COOLING 3 - THE BIRTH OPENS THE COWL (the user 12 Nov: "the starting designs ... have never been authored, so
// they come as what they are ... just add a rule and regenerate them"). An archetype is born with the openings its
// engine needs - sized to its heat by GEN_COOL's own law (62_gen_aero genCooling: the inlet, the engine's passages and
// the outlet in series) at a light aeroplane's hot climb, to TARGET x the need (headroom over the 1.15 pass line) - and
// never smaller than its card draws (the rule only opens):
//   a puller (the nose, a pulling wing or pylon engine; a layout's pullers): the cowl's front, round the spinner
//   a pusher on the body (and a push-pull's or a tandem's rear engine): the chin scoop turned into the air, riding the
//     bottom line (the rear engine of a layout: its own scoop turned, cw_scoopAft), and the face round the spinner
//     opened as its way out
//   a pusher in a nacelle closed by its tail cone (aftMode 1): the cone's inlet
//   where the front cannot hold it - a wing nacelle's small face round its spinner, a narrow inline or vee - a chin
//   scoop into the air as well, riding the bottom line; a turbine's oil cooler: that scoop alone
//   a liquid engine with wing radiators (radMode): the radiators' mouths, the nose left as drawn
// Untouched: no cowl, an electric engine, a fin mount. Returns the rows it changed (the bake's cage gets them; GATE
// COOL's sweep checks every archetype the shed births then passes).
// (the climb's inlet speed grows with the engine: a light aeroplane's 32 m/s at 100 kW, a fighter's twice it - a fixed
// light-aeroplane speed sized the Spitfire-alike's radiators three times too big; Vy x the slipstream, roughly kW^0.3)
const COOL_BIRTH = { target: 1.4, V100: 32, Vexp: 0.3, Vmin: 28, Vmax: 75, push: 0.88, rho: 1.134, lip: 0.015, follow: 0.67, lenK: 3.2, hold: 0.33, slot: 2.2 };
function designCoolBirth(full) {
  const out = {};
  if (full.cowlOn != null && !+full.cowlOn) return out;
  let R = null;
  try { R = W.CAGE_ENG_SPEC && W.ENG_GEN && W.ENG_GEN.engResolve ? W.ENG_GEN.engResolve(W.CAGE_ENG_SPEC(full)) : null; } catch (e) { R = null; }
  if (!R || !(R.powerW > 0) || R.arch === 'electric') return out;
  const turbine = R.arch === 'turbine';
  const GC = typeof GEN_COOL !== 'undefined' ? GEN_COOL
    : { cp: 1005, path: { air: { Tlim: 160, eps: 0.30 }, liquid: { Tlim: 110, eps: 0.55 }, turbine: { Tlim: 90, eps: 0.50 } },
        ivr: 0.8, passages: 3.0, outRatio: 1.3 };
  const TH = typeof GEN_ENG_THERMO !== 'undefined' ? GEN_ENG_THERMO
    : { four: { cool: { air: 0.45, liquid: 0.42 } }, two: { cool: { air: 0.55, liquid: 0.50 } }, turbine: { cool: { air: 0.05, liquid: 0.05 } } };
  const liquid = !!(R.P && +R.P.liquid), two = !!(R.P && +R.P.twoStroke);
  const frac = ((TH[turbine ? 'turbine' : two ? 'two' : 'four'] || TH.four).cool || {})[liquid ? 'liquid' : 'air'] || 0.45;
  const pth = GC.path[turbine ? 'turbine' : liquid ? 'liquid' : 'air'];
  // (ENGINE-COOLING 5: the engine's own coolant limit and climb rating, GEN_COOL.engines by its registry type)
  const JE = (typeof CAGE_JOIN_ENGINES !== 'undefined') ? CAGE_JOIN_ENGINES : W.CAGE_JOIN_ENGINES;
  const eKey = JE && JE[designPresetNames()[Math.round(full.engPreset)]];
  const EF = (GC.engines && eKey && GC.engines[eKey]) || {};
  const need = frac * R.powerW * (EF.climbK > 0 ? EF.climbK : 1) / (GC.cp * pth.eps * ((EF.Tlim > 0 ? EF.Tlim : pth.Tlim) - 38));   // kg/s at 38 C, the climb rating
  const T = COOL_BIRTH.target * need, rhs = 1 / (T * T) - 1 / Math.pow(GC.passages * need, 2);
  const flowIn = rhs > 0 ? 1 / Math.sqrt(rhs) : T * 2;
  const areaAt = V => flowIn / (GC.ivr * COOL_BIRTH.rho * V);                   // m2 of inlet
  // a superellipse's area (the cowl's own apertures, cw_*Sq through its sqExp)
  const sqExp = q => { q = Math.max(0, Math.min(1, +q || 0)); return q < 0.5 ? 1 + q / 0.5 : 2 * Math.pow(5, (q - 0.5) / 0.5); };
  const sArea = (a, b, n) => { let S = 0; const N = 64;
    for (let i = 0; i < N; i++) { const t0 = i / N * 2 * Math.PI, t1 = (i + 1) / N * 2 * Math.PI;
      const p = t => [Math.sign(Math.cos(t)) * Math.pow(Math.abs(Math.cos(t)), 2 / n) * a, Math.sign(Math.sin(t)) * Math.pow(Math.abs(Math.sin(t)), 2 / n) * b];
      const P0 = p(t0), P1 = p(t1); S += P0[0] * P1[1] - P1[0] * P0[1]; }
    return Math.abs(S) / 2; };
  const set = (k, v) => { out[k] = v; full[k] = v; };
  const g = k => +full[k] || 0;
  // the cowl's front as drawn (its central opening net of the spinner, its pair), m2 - an estimate: the cowl fits an
  // opening to its face when it draws it
  const faceHave = () => {
    const mode = Math.round(g('cw_apMode'));
    const pairs = mode === 2 || mode === 3 ? 2 * sArea(g('cw_pairW'), g('cw_pairH'), sqExp(full.cw_pairSq)) : 0;
    const n = sqExp(full.cw_apSq != null ? full.cw_apSq : 0.47);
    return (mode === 1 || mode === 3 ? Math.max(0, sArea(Math.max(0.02, g('cw_apW')), Math.max(0.02, g('cw_apH')), n) - Math.PI * Math.pow(g('cw_spinR'), 2)) : 0) + pairs;
  };
  // the cowl's front, round the spinner, opened to `A` m2 (grown, never shrunk; the pair kept); `tall` a slot that
  // many times as tall as it is wide (a narrow inline's or vee's nose: a round opening is fitted down to its width)
  const openFace = (A, tall) => {
    const mode = Math.round(g('cw_apMode'));
    const pairs = mode === 2 || mode === 3 ? 2 * sArea(g('cw_pairW'), g('cw_pairH'), sqExp(full.cw_pairSq)) : 0;
    const spin = Math.PI * Math.pow(g('cw_spinR'), 2);
    const n = sqExp(full.cw_apSq != null ? full.cw_apSq : 0.47);
    const w0 = mode === 1 || mode === 3 ? Math.max(0.02, g('cw_apW')) : 0.1, h0 = mode === 1 || mode === 3 ? Math.max(0.02, g('cw_apH')) : 0.1;
    const have = faceHave();
    if (have >= A) return;
    if (mode === 0) set('cw_apMode', 1); else if (mode === 2) set('cw_apMode', 3);
    const want = A - pairs + spin;
    if (tall > 0) {
      const w = Math.sqrt(want / Math.max(1e-6, sArea(1, tall, n)));
      set('cw_apW', +Math.min(0.7, Math.max(w0 > 0.1 ? 0 : w0, w)).toFixed(3)); set('cw_apH', +Math.min(0.7, tall * w).toFixed(3));
      return;
    }
    const f = Math.sqrt(want / Math.max(1e-6, sArea(w0, h0, n)));
    set('cw_apW', +Math.min(0.7, w0 * f).toFixed(3)); set('cw_apH', +Math.min(0.7, h0 * f).toFixed(3));
  };
  // the chin scoop into the air, riding the bottom line, its open mouth (about two thirds of it stands out) `A` m2; `how`
  // 'pull' its mouth to the propeller (a tractor: into the air), 'push' turned round (a pusher), 'aft' the rear cowl's
  // own (a layout's rear engine)
  const scoop = (A, how) => {
    const hOpen = Math.sqrt(A / (COOL_BIRTH.follow * Math.PI * 1.25));
    const H = Math.min(0.2, hOpen + COOL_BIRTH.lip), Wd = Math.min(0.3, 1.25 * hOpen + COOL_BIRTH.lip);
    const turned = how === 'aft' ? +full.cw_scoopAft : how === 'push' ? +full.cw_scoopRev : !+full.cw_scoopRev;
    if (+full.cw_scoopOn > 0 && g('cw_scoopW') >= Wd && g('cw_scoopH') >= H && turned && +full.cw_scoopFollow) return;
    set('cw_scoopOn', 1); set('cw_scoopFollow', 1); set('cw_scoopAp', Math.max(0.9, g('cw_scoopAp')));
    if (how === 'aft') set('cw_scoopAft', 1); else if (how === 'push') set('cw_scoopRev', 1); else if (+full.cw_scoopRev) set('cw_scoopRev', 0);
    set('cw_scoopW', +Math.max(g('cw_scoopW'), Wd).toFixed(3)); set('cw_scoopH', +Math.max(g('cw_scoopH'), H).toFixed(3));
    // AN INLET, NOT A DISC (the user 12 Nov: "most of them have no length and look like a disc"): the length about 3.2 x
    // its height, within the cowl's barrel, its full section held over the front third (FIT-PROCEDURE's scoopHold)
    const Hn = g('cw_scoopH'), barrel = Math.max(0.3, 0.95 * (g('cw_cowlLen') || 0.6));
    set('cw_scoopLen', +Math.min(barrel, Math.max(g('cw_scoopLen'), COOL_BIRTH.lenK * Hn)).toFixed(3));
    if (!(g('cw_scoopHold') > 0)) set('cw_scoopHold', COOL_BIRTH.hold);
  };
  // the wing radiators' mouths (mode 1 a pair, 2 one and an oil cooler), grown to `A` m2 in all - the wing's rows, in
  // METRES (not the cage's planeScale'd units), each mouth as the wing layer draws it (62 genRadMouth)
  const radiators = A => {
    const rm = Math.round(g('radMode')), oilK = g('radOilK') || 0.55;
    const w0 = Math.max(0.05, g('radW')), h0 = Math.max(0.03, g('radH'));
    const m = typeof genRadMouth === 'function' ? genRadMouth : (W, H) => 0.57 * W * H;
    const tot = f => rm === 1 ? 2 * m(f * w0, f * h0) : m(f * w0, f * h0) + m(f * oilK * w0, f * oilK * h0);
    if (tot(1) >= A) return;
    let lo = 1, hi = 1; while (tot(hi) < A && hi < 8) hi *= 1.25;
    for (let i = 0; i < 30; i++) { const f = 0.5 * (lo + hi); if (tot(f) < A) lo = f; else hi = f; }
    set('radW', +(w0 * hi).toFixed(3)); set('radH', +(h0 * hi).toFixed(3));
  };
  const mK = Math.round(g('engMount')), aim = Math.round(g('engAim'));
  const Vp = Math.max(COOL_BIRTH.Vmin, Math.min(COOL_BIRTH.Vmax, COOL_BIRTH.V100 * Math.pow(R.powerW / 1e5, COOL_BIRTH.Vexp)));
  const pullA = areaAt(Vp), pushA = areaAt(COOL_BIRTH.push * Vp);
  if (mK === 8) return out;                                                      // a fin mount: left as drawn
  if (liquid && Math.round(g('radMode')) > 0) { radiators(Math.max(0, pullA - faceHave())); return out; }   // the radiators: what the nose leaves
  if (turbine) { scoop(pullA, mK === 1 ? 'push' : 'pull'); return out; }       // the oil cooler's scoop
  if (mK === 4 || mK === 7) {                                                    // push-pull, tandem: nose pulls, rear pushes
    openFace(Math.max(pullA, pushA * GC.outRatio)); scoop(pushA, 'aft'); return out;
  }
  const pushes = mK === 1 || (mK === 2 && aim !== 1) || ((mK === 3 || mK === 6) && aim === 2);
  if (!pushes) {
    // a narrow inline's or vee's nose: a proper front opening, a tall slot (the user 12 Nov, the Tiger Moth: "a proper
    // cowl front opening rather than this scoop")
    const inline = R.arch === 'inline' || R.arch === 'vee';
    openFace(pullA, inline ? COOL_BIRTH.slot : 0);
    // a wing nacelle's face is small and round its spinner, whatever the engine: a chin scoop as well
    if (mK === 3 || mK === 5 || mK === 6) scoop(pullA, 'pull');
    return out;
  }
  if ((mK === 2 || mK === 3 || mK === 6) && Math.round(g('cw_aftMode')) === 1) {   // a nacelle's tail cone: its inlet
    if (!+full.cw_inletOn) { set('cw_inletOn', 1); set('cw_inletW', Math.max(0.5, g('cw_inletW'))); set('cw_inletH', Math.max(0.5, g('cw_inletH'))); }
    return out;
  }
  scoop(pushA, 'push'); openFace(pushA * GC.outRatio);
  return out;
}

function designBake(sel, over) {
  const C2 = W.CAGE2 || ((typeof CAGE2 !== 'undefined') ? CAGE2 : null);
  const { full: full0, spec } = designFull(sel, over);
  // T2.1: the shape seed's taperW is lifted into the boom frame's widths
  // against this very aeroplane, so the birth spec carries frame rows
  const full = C2.cageHasLegacy && C2.cageHasLegacy(full0) ? C2.cageLiftLegacy(full0) : full0;
  const out = { cage: C2.cageToSpec(full) };
  // THE BIRTH SPEC STATES WHAT IT CHOSE. spec.cage carries the wing and the
  // engine as PANEL values, and in the app the join measures them back into
  // the spec on the very next build (loadSpec calls BUILD_SYNC) — but the
  // spec as COMPOSED must already be the aeroplane it names: GATE ARCHETYPES
  // flies it pre-join, and a birth document whose wing is GEN_DEFAULT's
  // whatever the class said would be wrong on its own terms. The mappings
  // are the join's own verbatim ones (_join_check gates them); where the
  // join MEASURES rather than passes (gear stations, tail arm, the cabin
  // box) nothing is stated here — the intent channel carries only choices.
  const tipKeys = Object.keys(gTips() || {});
  const flapKeys = Object.keys(gFlaps() || {});
  const wing = {
    span: +full.wgSpan, chord: +full.wgChord,
    taper: +full.wgChord > 0
      ? +(+full.wgChordTip / +full.wgChord).toFixed(4) : 1,
    sweep: +full.wgSweep, dihedral: +full.wgDihedral,
    position: ['high', 'mid', 'low'][Math.round(full.wgPos)] || 'high',
  };
  if (tipKeys[Math.round(full.wgTip)])
    wing.tip = tipKeys[Math.round(full.wgTip)];
  // THE ELLIPTIC PLANFORM is intent (the join's own two fields, and the tip
  // offset its straight line is swept by)
  if (+full.wgPlan === 1)
    Object.assign(wing, { plan: 'elliptic', planAxis: +full.wgPlanAxis || 0.30, tipX: +full.wgTipX || 0 });
  // PERF STUDY chantier 0 (2026-09-15): THE AIRFOIL AND THE INCIDENCE ARE
  // INTENT. The join's own line verbatim (_cage_join.js: naca from
  // wgCamber/wgThick, incidence, washout); without it every card flew
  // GEN_DEFAULT's 2412 at 1.5 deg whatever its panel said, and the
  // Cub-alike's USA 35B stand-in (a 4412) could not be stated.
  {
    const cam = Math.round(+full.wgCamber || 0), thk = Math.round(+full.wgThick || 12);
    wing.naca = cam * 1000 + (cam > 0 ? 400 : 0) + thk;
    if (full.wgIncidence != null) wing.incidence = +full.wgIncidence;
    if (full.wgWashout != null) wing.washout = +full.wgWashout;
  }
  // G185: a parasol's cabane height and the SECOND plane ride the intent
  // channel too — the pre-join spec GATE ARCHETYPES flies must be a biplane
  // when the card says so, or the card flies a monoplane and passes wrongly
  wing.position = ['high', 'mid', 'low', 'parasol'][Math.round(full.wgPos)] || 'high';
  if (wing.position === 'parasol') wing.cabaneH = +full.wgParaH || 0.45;
  // G185.11: THE FORE/AFT ROW IS A CHOICE, NOT A MEASUREMENT. The join reads
  // it back off the cabin ring (M.wingXLE; cage z runs FORWARD), so the
  // pre-join spec carries it as the plane's own nudge in body x (aft +).
  // A card with a 450 hp radial on the nose has to move its wings forward
  // to balance: the Stearman-alike sat 3 % MAC AHEAD of its leading edge
  // (47 % static margin) and ran out of up elevator on approach, twice.
  if (+full.wgDx) wing.place = { dx: -(+full.wgDx), dy: 0 };
  // PERF STUDY chantier 0 (2026-09-15): THE WING'S CONSTRUCTION IS INTENT
  // TOO - the join's own 1..4 vocabulary verbatim (_cage_join.js wgCons);
  // 0 says nothing and the wing follows the fuselage, as it always did.
  // The MW5-alike's sailcloth on tubes was billed as a ply D-box (0.80
  // kg/m2 against 0.42) until the card could say `steel`.
  if (Math.round(+full.wgCons || 0) > 0)
    wing.material = ['carbon', 'steel', 'fabric', 'alloy', 'aluFabric', 'glass', 'fabricAlu', 'dtube'][   // G466: the fifth stop; G2047 the sixth; the aluminium spar the seventh; the foot-launch D-tube the eighth
      Math.min(7, Math.round(+full.wgCons) - 1)];
  const wings = [wing];
  const bracing = { type: Math.round(full.wgBrace) ? 'cantilever' : 'strut',
                    struts: Math.round(+full.wgStruts) === 1 ? 1 : 2 };   // T2.3 (83)
  // STRUT-OPTIONS (2026-11-10): an archetype's strut section and jury strut (absent at 0: the bytes every card had)
  if (Math.round(+full.wgStrutSec || 0) === 1) bracing.section = 'tube';
  if (Math.round(+full.wgJury || 0) > 0) bracing.jury = [null, 'wing', 'cabin'][Math.round(+full.wgJury)] || undefined;
  if (+full.w2On) {
    const w2 = {
      span: +full.w2Span, chord: +full.w2Chord,
      taper: +full.w2Chord > 0 ? +(+full.w2ChordTip / +full.w2Chord).toFixed(4) : 1,
      dihedral: +full.w2Dihedral, incidence: +full.w2Incidence,
      position: ['parasol', 'mid', 'low', 'high'][Math.round(full.w2Pos)] || 'low',
      stagger: +full.w2Stagger || 0,
      controls: { aileron: { span: +full.w2AilOn ? +full.w2AilSpan : 0, chord: +full.w2AilChord },
                  flap: { type: flapKeys[Math.round(full.w2FlapType)] || 'none',
                          span: +full.w2FlapSpan, chord: +full.w2FlapChord } },
    };
    if (w2.position === 'parasol') w2.cabaneH = +full.w2ParaH || 0.45;
    if (tipKeys[Math.round(full.w2Tip)]) w2.tip = tipKeys[Math.round(full.w2Tip)];
    if (+full.w2Plan === 1)
      Object.assign(w2, { plan: 'elliptic', planAxis: +full.w2PlanAxis || 0.30, tipX: +full.w2TipX || 0 });
    wings.push(w2);
    Object.assign(bracing, {
      interplane: ['N', 'I', 'none'][Math.round(full.bpInter || 0)] || 'N',
      interplaneAt: +full.bpInterAt || 0.62,
      wires: ['none', 'both', 'flying'][Math.round(full.bpWires == null ? 1 : full.bpWires)] || 'both',
      cabane: Math.round(full.bpCabane || 0) ? 'V' : 'N' });
    // PHYSICS-AUDIT step 2 (2026-11-21): a card's streamline flying wires (absent at 0: the bytes every card had)
    if (Math.round(+full.bpWireSec || 0) === 1) bracing.wireSection = 'streamline';
    // the first plane's aileron switch is intent too (a Tiger Moth's upper
    // plane carries none)
    if (full.wgAilOn != null && !+full.wgAilOn)
      designMerge(out, { controls: { aileron: { span: 0 } } });
  }
  designMerge(out, { wings, bracing });
  if (flapKeys[Math.round(full.wgFlapType)])
    designMerge(out, { controls: { flap: {
      type: flapKeys[Math.round(full.wgFlapType)] } } });
  const JE = (typeof CAGE_JOIN_ENGINES !== 'undefined') ? CAGE_JOIN_ENGINES
           : W.CAGE_JOIN_ENGINES;
  const engKey = JE && JE[designPresetNames()[Math.round(full.engPreset)]];
  // THE MOUNT IS INTENT (2026-09-04): the pre-join spec GATE ARCHETYPES flies
  // must carry the mount the tiles chose, or a pusher archetype flies as a
  // tractor until the page's join runs. A wing pair is two entries.
  // G2790: the layouts (4 push-pull, 5 three, 6 four) are one entry per
  // engine, in the spec's own order (60_gen_spec GEN_ENG_LAYOUTS); a
  // push-pull's rear hand is the clamp's mirror of the nose's
  const mK = Math.round(full.engMount || 0);
  const LAYM = { 4: ['nose', 'pusher'], 5: ['nose', 'wing', 'wing'],
                 6: ['wing', 'wing', 'wing', 'wing'] }[mK];
  const mk = ['nose', 'pusher', 'wingTop', 'wing'][mK] || 'nose';
  const eng = Object.assign(engKey ? { type: engKey } : {}, { mount: mk });
  if (mk === 'wingTop') eng.pylon = Math.max(0.05, +full.engPylonH || 0.30);
  designMerge(out, { engines: LAYM ? LAYM.map(m => Object.assign({}, eng, { mount: m }))
                            : mk === 'wing' ? [eng, Object.assign({}, eng)] : [eng] });
  // ...and so is an open frame (G172's joined row)
  if (!(full.skinOn == null || +full.skinOn))
    designMerge(out, { fuselage: { covering: 'open' } });
  // PERF STUDY chantier 0 (2026-09-15): THE CONSTRUCTION AND THE FAIRINGS
  // ARE INTENT. The perf study (G396.5) measured every card as a
  // tube-and-fabric aeroplane on bare wheels - the RV-alike with
  // `intCons: 3, s1Fair: 1` included - because this pre-join spec carried
  // neither, and the join (which does write the fairing) never wrote the
  // fuselage's material at all. The mappings are the join's own, verbatim
  // (_cage_join.js fus.material / spec.gear.fairing..twLegFair); the join
  // rewrites them on the very next build in the app.
  designMerge(out, { fuselage: { material: ['carbon', 'tubeFabric', 'wood', 'alloy', 'aluTube', 'glass', 'softShell'][
    Math.max(0, Math.min(6, Math.round(+full.intCons || 0)))] } });
  if (full.canopy != null)
    designMerge(out, { cabin: { canopy: { style: Math.round(+full.canopy) === 3 ? 'bubble' : 'screen' } } });
  designMerge(out, { gear: {
    fairing: ['none', 'spat', 'full'][Math.round(+full.s1Fair || 0)] || 'none',
    twFairing: ['none', 'spat', 'full'][Math.round(+full.s2Fair || 0)] || 'none',
    legFair: Math.round(+full.s1LegFair || 0) ? 'fair' : 'none',
    twLegFair: Math.round(+full.s2LegFair || 0) ? 'fair' : 'none' } });
  // G328: ...AND THE TWIN BOOMS. tail.type 'twinBoom' is what the JOIN writes
  // when it measures the drawn booms (M.boomX); the headless path runs no
  // join, so the Skymaster-alike and the P-38-alike flew GATE ARCHETYPES
  // with a conventional tail on a pod that has none. The card's own rows
  // — the track and the length in metres, as the join would read them —
  // go on the pre-join spec; the join's measured rows replace them later.
  if (+full.boomTwin)
    designMerge(out, { tail: { type: 'twinBoom', boomX: +full.boomX || 1.2,
                               boomLen: +full.boomLen || 3.0 } });
  designMerge(out, spec);
  if (over && over.stock) designMerge(out, designStock(over.stock).spec);
  else if (over) designMerge(out, over.spec || over);
  // G1109: THE FITTED STOCK TANKS (tools/_test_planes.js) are the card's whole
  // vessel list, merged last - a card with no spec block merged `over` whole
  // above, so its `tanks` key is taken back out of the spec
  if (over && over.tanks) {
    delete out.tanks;
    designMerge(out, { energy: { vessels: JSON.parse(JSON.stringify(over.tanks)) } });
    if (!(out.energy && out.energy.kind === 'battery'))
      out.fuel = Object.assign({}, out.fuel || {}, { litres: +over.tanks.reduce((s, v) => s + (+v.capacity || 0), 0).toFixed(1) });
  }
  // THE SEED (TAIL CHANTIER 2 P5; RULED 2026-09-07: lands with the vortex
  // flip, one fleet move). At birth the RULE sizes the DRAWN tail once: the
  // volume coefficients' Sh and Sv — what this pre-join spec would fly — over
  // the drawn sheets' own areas, applied as the macro tier's height and
  // chord, uniform, so the drawn outline keeps its shape and the tail its
  // aspect ratio; and the cuts switched on (ruling (m): the flown aeroplane
  // has a rudder and an elevator). After this the drawing is the truth and
  // the join measures it — no circularity: this runs at birth, `once`. One
  // tail on twenty-five cards (the sweep, P0) becomes a tail sized to each
  // card's own wing. A twin-boom card keeps its drawn size (the headless
  // build cannot root its fin on the booms and says so).
  const seed0 = (over && over.stock) ? null : designTailSeed(full, out);
  // NEW-SHAPES-1 (the user, 27 Oct, the Camel drawn to a reference model: "I insist on fin/rudder/stabs shapes done
  // carefully"): A CARD THAT DRAWS A SURFACE ITSELF keeps it. The seed writes the macro height and chord as ONE
  // number (absolute, not a ratio), which keeps a drawn outline only while the two are equal - a fin fitted to a
  // reference has height and chord of its own. A card stating a surface's macro rows (finHeight / stSpan in its
  // cage) keeps its own size for that surface (the seed's cuts still go on); no card stated them before this, so
  // every other birth is untouched.
  const oc = (over && over.cage) || {};
  const seed = seed0 ? Object.fromEntries(Object.entries(seed0).filter(([k]) =>
    !(/^fin(Height|Chord)$/.test(k) && oc.finHeight != null) &&
    !(/^st(Span|Chord)$/.test(k) && oc.stSpan != null))) : null;
  if (seed && Object.keys(seed).length) {
    Object.assign(full, seed);
    out.cage = C2.cageToSpec(full);
  }
  return out;
}

function designTailSeed(full, spec0) {
  const TH = W.TAIL_HEADLESS || ((typeof require === 'function') ? require('./_tail_headless.js') : null);
  const RS = (typeof resolveSpec === 'function') ? resolveSpec
           : ((typeof require === 'function') ? require('./flight_core.js').resolveSpec : null);
  if (!TH || !RS) return null;
  let R, t;
  try { R = RS(JSON.parse(JSON.stringify(spec0))).spec.tail; } catch (e) { return null; }
  try { t = TH.tailBuild(full, { level: 2 }); } catch (e) { return null; }
  if (t.approx.length) return null;
  const rows = TH.tailRows(t);
  // the macro rows' own ranges (the layers' `size` groups): a ratio past
  // them is clamped, and the join's areas will say by how much
  const cl = v => Math.max(0.5, Math.min(1.6, v));
  const out = {};
  if (rows.Sh > 0 && R.Sh > 0) { const s = cl(Math.sqrt(R.Sh / rows.Sh)); out.stSpan = s; out.stChord = s; out.stCut = 1; }
  else if (rows.Svt > 0 && R.Svt > 0) { const s = cl(Math.sqrt(R.Svt / rows.Svt)); out.stSpan = s; out.stChord = s; out.stCut = 1; }
  if (rows.Sv > 0 && R.Sv > 0) { const s = cl(Math.sqrt(R.Sv / rows.Sv)); out.finHeight = s; out.finChord = s; out.finCut = 1; }
  return Object.keys(out).length ? out : null;
}

// CM_OFF (CONFIG-MATRIX step 4): the greyed-combination rules by id - NEW-PLANE's chooser reads them; the ids are stable
const API = { DESIGN_ROWS, DESIGN_GROUPS, BIRTH_ROWS, rowByKey, rowOptions, CM_OFF,
              optionOf, designApply, designSeed, designMerge,
              designOverwriteCount, designBake, designFull,
              designEngineModels, designEngineFamilies, designPresetFamily,
              designPresetIndex };
// NEW-PLANE: the tables the new-aeroplane generator reads (tools/_new_plane.js) - their own line, beside the API
Object.assign(API, { WING_ARCH, FIN_ARCH, NOSE_AERO, NACELLE_POD, OPEN_TANDEM, BODY_PAINT, CLASS_ROWS, ROLE_ROWS, iconPlan,
                     designPresetNames });

if (typeof module !== 'undefined' && module.exports) module.exports = API;
if (typeof window !== 'undefined') window.CAGE_DESIGN = API;

})();
