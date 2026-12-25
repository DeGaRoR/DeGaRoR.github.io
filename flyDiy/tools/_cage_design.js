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
//   the ARCHETYPES   the named canonical builds are rows of this table with
//                    values filled in (GATE ARCHETYPES flies the live ones)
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

// AN ARCHETYPE'S OWN ICON (2026-09-04): drawn from its selection, so the card
// shows the aeroplane it bakes — the pod, the tail, the gear and where the
// propeller is — instead of its size class's silhouette.
function archIcon(a) {
  const s = (a && a.sel) || {};
  const prop = s.engMount === 'pusher' ? 'pusher'
             : s.engMount === 'wingTop' ? 'wingTop'
             : s.engCount === 2 ? 'twin' : 'nose';
  return iconSide({
    canopy: s.canopy || 'screen',
    gear: s.gearLayout === 'trike' ? 'trike' : s.gearLayout === 'floats' ? 'floats' : 'tail',
    tail: s.empennage || 'conv',
    pod: s.boomStyle === 1, prop,
    radial: s.engFamily === 'radial', open: s.covering === 'open',
    deck: s.mirror === 1 ? 'turtle' : undefined });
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
  { value: 'util', label: 'Utility / cargo', note: 'Beaver · DC-3',
    inactive: UTIL_REASON, icon: iconSide({ canopy: 'screen', gear: 'tail', radial: true, prop: true }) },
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

// ---------------------------------------------------------------------------
// THE ARCHETYPES (§7) — a DECLARED LIST, not a cartesian product. Each is a
// selection over the rows above (class and role first, so later fractions see
// the class's chord), plus the odd direct write where a recognisable
// aeroplane needs one. GATE ARCHETYPES flies every archetype whose every
// option is live; the others are SKIPPED WITH THEIR REASON PRINTED, so the
// gate log is also the backlog.
//
// CORRECTED from the spec (2026-08-31): the "radial biplane-alike" is a
// radial MONOPLANE tourer — nothing in the generator builds a second wing,
// and an archetype must be a build the table can actually ask for.
// ---------------------------------------------------------------------------
// G140: the retired planform tiles' writes, kept as archetype wing patches
// (over.cage — resolved by designBake against the class's own chord)
const PLAN_RECT = { wgChordTip: P => +P.wgChord, wgTipX: 0 };
const PLAN_TAPER = { wgChordTip: P => +(+P.wgChord * 0.62).toFixed(2),
                     wgTipX: 0 };
// ...and the C172-alike finally wears its REAL wing: constant chord to the
// crank, taper and a small aft seat outboard — and the crank is where the
// strut lands (the frame's G140 ruling), which is what a C172 is
const PLAN_C172 = { wgCrankAt: 0.42, wgCrankChord: P => +P.wgChord,
                    wgCrankX: 0, wgDihedralOut: 3,
                    wgChordTip: P => +(+P.wgChord * 0.72).toFixed(2),
                    wgTipX: 0.30 };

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
const ARCHETYPES = [
  { key: 'cub', kind: 'recreation', name: 'Cub-alike', note: 'taildragger, strut-braced high ' +
      'wing, windscreen, tube & fabric, tandem',
    sel: { class: 'eab', role: 'bush', seatLayout: 0, paxCount: 1,
           canopy: 'screen', mirror: 0, intCons: 1, boomStyle: 0, section: 1,
           wgPos: 0, wgBrace: 0, wgTip: 2, wgFlapType: 0,
           engFamily: 'flat', engModel: 'continental A-65', engMount: 'nose',
           gearLayout: 'tail', suspension: 'bungee', s1Fair: 0,
           finArch: 'rounded', empennage: 'conv', scheme: 'sweep', base: 0xf2c437, trim: 0x1b3a5c },
    // 2026-09-04 (the user: "be a little more inventive with the liveries
    // ... use at least the preset decals"): the Cub's lightning flash
    // PERF STUDY chantier 0 (2026-09-15): THE J-3'S OWN WING. The card had
    // flown the class default (9.8 x 1.5 m, 14.7 m2, a 2412 at 1.5 deg):
    // Vs +15 % and an unstick at 1.28 Vs. The type is 10.7 x 1.6 m (16.6
    // m2) on a USA 35B (4.5 % camber, CLmax ~1.7): the nearest four-digit
    // is a 4412 (Cl0 0.31, CLmax 1.58 here). The 3 deg of incidence stand
    // in for the 2 deg of deck angle the stance cannot give (ours 9.2 on
    // its tailwheel, the J-3 11.5): wing-to-ground 12.2 deg against the
    // type's 13. MEASURED at the baked mass: Vs 61.7 km/h (real 61),
    // Vun/Vs 1.15, analytic roll 112 m (real 113).
    // THE CAPACITIES ARE THE DESIGN (PERF STUDY chantier 1, 2026-09-15):
    // the frame's gauge is sized for the design gross — every seat filled
    // and the tanks full — so a recreation card states the type's tankage
    // (and its bays: a bay seats a row as wide as the cockpit's). The J-3
    // carries 12 US gal (45 L) in the nose.
    // G445.4: THE CARD IS THE STOCK DESIGN — the user's Cub traced off the
    // PA-18 payload, measured within 7 % of the J-3 POH on every column
    // (futureDesigns/CUB-STUDY-2026-09-20.md); the tile-baked plan above
    // (10.7 x 1.6, a 4412 at 3 deg, the lightning flash) was the card until then
    over: { stock: 'piper cub' } },
  // G185: the parasol — the wing on a cabane, lift struts to the lower
  // longeron, wood, two open cockpits. The Air Camper is the type.
  { key: 'pietenpol', kind: 'recreation', name: 'Air Camper-alike', note: 'parasol wing ' +
      'on cabane struts, wood, tandem open cockpits',
    sel: { class: 'eab', role: 'touring', seatLayout: 0, paxCount: 1,
           canopy: 'screen', mirror: 0, intCons: 2, boomStyle: 0, section: 1,
           wgPos: 3, wgBrace: 0, wgTip: 2, wgFlapType: 0,
           engFamily: 'flat', engModel: 'continental A-65', engMount: 'nose',
           gearLayout: 'tail', suspension: 'bungee', s1Fair: 0,
           finArch: 'rounded', empennage: 'conv', scheme: 'trim', base: 0xb5342a, trim: 0xf4f2ea },
    // PERF STUDY chantier 0: the Air Camper's 1930s section is a thick
    // cambered one (a modified USA 35B / Clark Y family) - a 4412 stands in
    over: { cage: { wgSpan: 8.8, wgChord: 1.52, wgChordTip: 1.52, wgTipX: 0,
                    wgParaH: 0.50, wgCamber: 4 },
            spec: { fuel: { litres: 60 } } } },
  // G185: THE BIPLANES. A parasol first plane over a low second, N struts
  // and both wire sets; the DH.82's swept upper plane and lower-only
  // ailerons; the PT-17's radial and oleos; the aerobatic four-aileron
  // I-strut fiction; the sesquiplane fiction. Every value a panel key or a
  // live option (GATE DESIGN); every one flown (GATE ARCHETYPES).
  // (the DH.82's inverted Gipsy Major had no row in the join's engine map
  // until G195; PERF STUDY chantier 0 (2026-09-15) puts the card on it -
  // the study had flagged its power numbers as not comparable)
  // G3517 (NEW-SHAPES-1, the user 26 Oct: "Move the archetypes, the current ones are rubbish anyways"): the two
  // tandem trainers are BORN as what they are - the round body (the aero nose's full rings to the engine face,
  // topRound 1 over slab sides), both sections open with a coaming and a small screen ahead of each, the pilot in
  // the REAR seat (as both types are flown solo; the panel and the controls go with them). The rows are the ones
  // the proofs were measured and flown on (tools/newshapes_build.js, HANDOVER G3510): the keel set so a seated head
  // stands ~21 cm over the coaming, the mains dropped for a prop clearance over FAR 23.925's 0.229 m.
  { key: 'tigermoth', kind: 'recreation', name: 'Tiger Moth-alike', note: 'wood & fabric biplane, ' +
      'swept upper plane, lower ailerons, wires, round turtle-deck body, tandem open cockpits flown from the rear, inverted Gipsy Major',
    sel: { class: 'eab', role: 'trainer', seatLayout: 0, paxCount: 1,
           canopy: 'screen', mirror: 0, intCons: 2, boomStyle: 0, section: 1,
           wgPos: 3, wgBrace: 1, wgTip: 2, wgFlapType: 0, planes: 'biplane',
           engFamily: 'inline', engModel: 'DH Gipsy Major', engMount: 'nose',
           gearLayout: 'tail', suspension: 'bungee', s1Fair: 0,
           finArch: 'rounded', empennage: 'conv', scheme: 'trim', base: 0xf2c437, trim: 0x1b3a5c },
    over: { cage: { wgSpan: 8.94, wgChord: 1.37, wgChordTip: 1.37, wgTipX: 0.37,
                    // G3517: the front cockpit under the centre section, the rear one clear of the trailing edge (the
                    // DH.82A's), the upper plane higher; the planes' station: measured (STEP 1 below)
                    wgParaH: 0.58, wgDx: 0.35, w2Span: 8.94, w2Chord: 1.37, w2ChordTip: 1.37,
                    w2Pos: 2, w2Stagger: 0.56, wgAilOn: 0, w2AilOn: 1,
                    bpInter: 0, bpWires: 1, bpWireSec: 1, bpCabane: 0,
                    ...OPEN_TANDEM,
                    halfW: 0.54, roofHalfW: 0.42, roofY: 0.68, keelY: -0.58, waistY: 0.22, floorY: -0.32,
                    // G3519: the boom frame's top and bottom on the line from the rear cockpit to the tail post (the
                    // class's 0.78 / -0.765 stood the taper ring over the deck and under the keel: a hump top and bottom)
                    aftRoofY: 0.63, aftKeelY: -0.42, taperW: 0.92,   // (the class's 0.78 pinched the plan aft of the rear cockpit)
                    pilotLen: 1.04, paxLen: 1.06, s1Drop: 0.6,      // (a prop clearance of 0.25 m: FAR 23.925 0.229)
                    aeroWsLen: 0.59, aeroLen: 0.24, aeroTipW: 0.91, aeroTipH: 0.95, aeroDroop: 0.025,
                    // MEASURED (tools/REF_MATCH.md; the user's DH.82 model, Sketchfab 'Dh82' by manilov.ap, CC-BY-4.0, its
                    // 8.94 m span x 0.98, its length anchored at the type's 7.29 m; every station aft of the prop's plane): the body 2.3 m
                    // shorter, its sections station by station
                    boomLen: 3.36, cw_cowlLen: 0.85, cw_taperW: 0.45, cw_taperH: 0.84, engY: 0.21, frCabTopY: 0.64,
                    frCabBotY: -0.6, frCabWaistW: 0.525, frCabBotW: 0.5, frPaxTopY: 0.66, frPaxBotY: -0.52,
                    frPaxWaistW: 0.495, frPaxBotW: 0.47, frBoomWaistW: 0.485, frBoomTopW: 0.38, frBoomBotW: 0.45,
                    tailRoofY: 0.38, tailKeelY: 0.03, tailHalfW: 0.12, boomMidPinch: 1, w2Dy: 0.07,
                    cw_keelSweep: 0.04, s1X: 0.69, s1R: 0.22, wgDihedral: 3, w2Dihedral: 4,
                    // the tail outlines fitted (1 - IoU 0.15 / 0.11); the mains: STEP 3 below
                    s1Z: 2.08, s1AxZ: -0.29, finDorsal: 0, finHeight: 0.8, finChord: 0.85, finChordTip: 1.48,
                    finSweep: 27.5, finHinge: 0.255, finTipZ: -0.37, finTipY: -0.225, finAftZ: 0.125, finAftY: -0.78,
                    finBaseZ: -0.5, finBaseY: 0.345, finMidY: -0.155, finUY: -0.19, finLEZ: -0.315, finLEY: -0.02,
                    finShoulderZ: 0.285, finShoulderY: -0.03, finTopY: 0.085, finTERoot: 0.17, finTEU: -0.175,
                    finTEMid: -0.025, finSharpTip: 0, finSharpAft: 0, finSharpBase: 0.55, finSharpShoulder: 0.15,
                    finSharpLE: 1.45, finRootFwd: 0, stTipZ: -0.6, stTipY: -0.675, stAftZ: -0.185, stAftY: -0.71,
                    stBaseZ: 0.14, stBaseY: 0.01, stMidY: -0.455, stUY: -0.18, stRootFwd: 0, stLEZ: -0.575,
                    stLEY: -0.15, stShoulderZ: 0.445, stShoulderY: -0.08, stTopY: 0.175, stTERoot: 0.005,
                    stTEU: -0.195, stTEMid: -0.2, stSharpTip: 0, stSharpAft: 2.25, stSharpBase: 0,
                    stSharpShoulder: 0.85, stSharpLE: 1.75, stSpan: 1.36, stChord: 1.36, stChordTip: 0.75,
                    stSweep: 0, stHinge: 0.08,
                    // STEP 1/2 (prop datum, 27 Oct): the wings 0.44 aft and both swept as measured (LE within 1 cm), the keel
                    // and deck lines straight to the post, the boom full in plan and closing late (its own plan pinch)
                    w2TipX: 0.415, boomMidPinchW: 1.55,
                    // the tips by measurement (fit_tips: clipped 0.093 / 0.108 against rounded 0.135 / 0.147; the type's tip rounds
                    // its trailing corner, a shape the garage does not offer - the closest taken)
                    wgTip: 1, w2Tip: 1,
                    // STEP 3, the gear (prop datum): the V from the lower longeron 1.02 aft (the type's front strut) back to its rear
                    // leg, the wheel exact (1 mm / 4 mm); the split axle, as the type's hinges on a bracket under the belly
                    s1Root: 1, s1_linkSpread: 1,
                    // STEP 3, the cowl, in the user's order (27 Oct): waist and sizes fitted to the nose (fitNose); the top squarer,
                    // the bottom rounder; the barrel narrowed to the type's tapering nose and DROOPED to it (the face 0.21 under the thrust
                    // line, the inverted Gipsy's); no front inlet (the type's nose cap is closed); engY puts the thrust line back
                    cw_lidRise: -0.056, cw_faceRise: 0.006, cw_lidMode: 0, cw_sqFrontTop: 0.62, cw_sqFrontBot: 0.8,
                    cw_apMode: 0,
                    // the face by eye against the reference's head-on view: a tombstone - round on top, straight sides, flat bottom
                    cw_lidSqTop: 0.62, cw_lidSqBot: 0.8 },
            // the registration on the rear fuselage's side, clear of the cockpits (the user, 27 Oct)
            // THE LIVERY (27 Oct, the user: "a proper livery for each"): an RAF elementary trainer - trainer yellow
            // overall, the type A roundel (blue / white / red) on the fuselage and on all four wing panels, the fin
            // flash (red leading, white, blue), the serial in black on the rear fuselage. No trim line.
            spec: { fuel: { litres: 87 },                                              // 19 imp gal, the centre-section tank
                    paint: { job: 'full', sweep: 0, base: 0xf2c437, trim: 0xf2c437 },
                    finish: { decals: {
                      regL: 4.00, regC: 0.04, regH: 0.24, regCol: 0x20211f, regOutOn: 0,
                      // the fuselage roundel, between the rear cockpit and the serial
                      m1On: 1, m1Pat: 8, m1A: 0x23306b, m1B: 0xf4f2ea, m1D: 0xb5342a, m1P: 1, m1Q: 0.667, m1R: 0.333,
                      m1Tgt: 0, m1Mode: 0, m1L: 2.70, m1C: 0.0, m1W: 0.62, m1H: 0.62,
                      // the wing roundels, one on each panel (field: root to tip, leading to trailing edge)
                      m2On: 1, m2Pat: 8, m2A: 0x23306b, m2B: 0xf4f2ea, m2D: 0xb5342a, m2P: 1, m2Q: 0.667, m2R: 0.333,
                      m2Tgt: 4, m2Mode: 0, m2L: 3.10, m2C: 0.68, m2W: 1.00, m2H: 1.00,
                      // the fin flash: three upright bands (red leading, white, blue) on the fin alone (the fin target),
                      // stood in the side view on the fixed fin ahead of the rudder post
                      m3On: 1, m3Pat: 9, m3A: 0xb5342a, m3B: 0xf4f2ea, m3D: 0x23306b, m3P: 3, m3Q: 3, m3R: 0,
                      m3Tgt: 6, m3Mode: 1, m3L: 2.50, m3C: 0.70, m3W: 0.50, m3H: 0.60 },
                      // trainer yellow on the planes and the tail (the fabric's own cream otherwise)
                      sections: { ...BODY_PAINT(0xf2c437), wingSkin: { tint: 0xf2c437 }, finSkin: { tint: 0xf2c437 }, stabSkin: { tint: 0xf2c437 } } },
                    meta: { reg: 'T7230' } } } },
  // PERF STUDY chantier 0 (2026-09-15): the PT-17's engine is the 220 hp
  // W-670 (a row since G195), not the 450 hp R-985 the card flew (ROC
  // +156 %, V75 +35 % against the type - the engine, not the airframe)
  { key: 'stearman', kind: 'recreation', name: 'Stearman-alike', note: 'radial biplane trainer, ' +
      'oleo gear, wires and N struts, lower ailerons, round turtle-deck body, tandem open cockpits flown from the rear',
    sel: { class: 'n23', role: 'trainer', seatLayout: 0, paxCount: 1,
           canopy: 'screen', mirror: 0, intCons: 1, boomStyle: 0, section: 1,
           wgPos: 3, wgBrace: 1, wgTip: 2, wgFlapType: 0, planes: 'biplane',
           engFamily: 'radial', engModel: 'Continental W-670', engMount: 'nose',
           prop: 'alu2',                       // chantier 2: a 2.5 m two-blade metal, not the cage's 1.91
           gearLayout: 'tail', suspension: 'oleo', s1Fair: 0,
           // G3517: the Cub's rounded fin - the 'broad' one read vTaper 0.24 against the flown 0.35 floor (a join
           // ERRS row on the card itself)
           finArch: 'rounded', empennage: 'conv', scheme: 'trim', base: 0xf2c437, trim: 0x1b3a5c },
    over: { cage: { wgSpan: 9.80, wgChord: 1.52, wgChordTip: 1.52, wgTipX: 0,
                    // G3517: the cockpits stand AFT of the upper wing as on the PT-17 (the front opening under its trailing
                    // edge, the rear clear of it - the bench's first picture had the wing over both and the screens
                    // through its skin): a long forward deck (aeroWsLen), the wings 0.15 forward, the upper plane higher
                    wgDx: 0.55,      // (the planes' station now follows the shorter forward deck: measured below)
                    wgParaH: 0.44, w2Span: 9.5, w2Chord: 1.52, w2ChordTip: 1.52,
                    w2Pos: 2, w2Stagger: 0.66, wgAilOn: 0, w2AilOn: 1,
                    bpInter: 0, bpWires: 1, bpWireSec: 1, bpCabane: 0, cw_propD: 2.5,
                    // the PT-17's Continental radial runs UNCOWLED (the user, 27 Oct: "remove the cowl, there's a proper
                    // option for that" - the cowl part's own switch)
                    cowlOn: 0,
                    ...OPEN_TANDEM,
                    halfW: 0.74, roofHalfW: 0.59, roofY: 0.76, keelY: -0.63, waistY: 0.28, floorY: -0.30,
                    // G3519: the boom frame's top and bottom on the line from the rear cockpit to the tail post (the
                    // class's 0.78 / -0.765 stood the taper ring over the deck and under the keel: a hump top and bottom)
                    aftRoofY: 0.76, aftKeelY: -0.5, taperW: 0.92,   // (the class's 0.78 pinched the plan aft of the rear cockpit)
                    boomMidPinch: 1.2,    // (the class's 0.86 pod pinch sagged the deck and lifted the belly mid-boom)
                    pilotLen: 1.19, paxLen: 1.23,
                    // the mains measured (below): the wheel's centre 0.75 m aft of the firewall and 1.24 under the thrust
                    // line on R 0.285 (G3517's 0.80 drop / 2.30 station stood a 0.20 wheel 0.67 m further aft - the
                    // prop strike it cured is re-checked by the flown fixture)
                    s1Drop: 0.69, s1Z: 2.2,
                    aeroWsLen: 1.18, aeroLen: 0.55, aeroTipW: 0.78, aeroTipH: 0.72, aeroDroop: 0.0,
                    // MEASURED (tools/REF_MATCH.md; the user's PT-17 model, Sketchfab 'Boeing Stearman PT.17' by helijah,
                    // CC-BY-4.0, its 9.80 m span x 1.002): the body 0.87 m shorter, the planes 0.6 m forward and the upper
                    // 0.3 m lower, the wider oval body, bigger wheels (R 0.285) further out, the oleo legs on the fuselage
                    // side, and the tail outlines fitted (1 - IoU 0.16 / 0.16 against a reference merged by material)
                    boomLen: 3.5, w2Dy: 0.21, wgDihedral: 0.5, w2Dihedral: 0.5, s1R: 0.285, s1X: 0.87, s1AxZ: 0.23,
                    s1Root: 1, frBoomWaistW: 0.65, frBoomTopW: 0.52, frBoomBotW: 0.6, tailRoofY: 0.5,
                    tailKeelY: -0.15, tailHalfW: 0.04, s1_oleoAng: 60, finDorsal: 0, finKeel: 1, finHeight: 0.97,
                    finChord: 1.04, finChordTip: 0.57, finSweep: -10, finHinge: 0.205, finTipZ: -0.41,
                    finTipY: -0.645, finAftZ: -0.1, finAftY: -0.85, finBaseZ: -0.11, finBaseY: 0.41,
                    finMidY: -0.42, finUY: 0.2, finLEZ: -0.03, finLEY: -0.2, finShoulderZ: 0.5,
                    finShoulderY: -0.055, finTopY: 0.015, finTERoot: -0.25, finTEU: -0.4, finTEMid: -0.195,
                    finSharpTip: 0, finSharpAft: 1.05, finSharpBase: 0.2, finSharpShoulder: 0.85, finSharpLE: 1.9,
                    finRootFwd: -0.2, stTipZ: 0.23, stTipY: -0.495, stAftZ: 0.05, stAftY: -0.66, stBaseZ: 0.29,
                    stBaseY: 0.19, stMidY: -0.8, stUY: -0.115, stRootFwd: 0, stLEZ: -0.69, stLEY: 0.125,
                    stShoulderZ: 0.265, stShoulderY: -0.095, stTopY: 0.26, stTERoot: 0.055, stTEU: 0.125,
                    stTEMid: 0.05, stSharpTip: 0, stSharpAft: 0, stSharpBase: 0.55, stSharpShoulder: 1.6, stSharpLE: 0,
                    stSpan: 1.51, stChord: 1.57, stChordTip: 0.69, stSweep: -10, stHinge: 0.25,
                    stY: 0.54,
                    // re-anchored on the published PT-17 (the user: 'sources prevail'): 7.54 m long, the lower plane 31 ft 2 in
                    engY: -0.08,
                    s2Z: 0.5, s2Drop: 0.16,
                    wgTip: 4 },     // the tailplane 0.16 m over the thrust line, on the reference's
            // the registration on the rear fuselage's side, clear of the cockpits (the user, 27 Oct: "get them out
            // of the cockpit area"): the default 2.10 m aft of the round body's forward datum lands on the cockpits
            // THE LIVERY (27 Oct, the user: "a proper livery for each"): a US Army PT-17 of 1940 - true blue fuselage,
            // chrome yellow planes and tail, the rudder's blue upright band at the hinge and the thirteen red and white
            // stripes aft of it, the white star with its red centre in the blue disc on the wings, the serial in black
            spec: { fuel: { litres: 174 }, prop: { D: 2.5, blades: 2 },    // 46 US gal in the upper centre section
                    // the body's blue: the paint's base, and BODY_PAINT's sections (the global pick's reach)
                    paint: { job: 'full', sweep: 0, base: 0x23306b, trim: 0x23306b },
                    finish: { decals: {
                      regL: 4.40, regC: 0.05, regH: 0.26, regCol: 0xf4f2ea, regOutOn: 0,   // white on the blue
                      // the rudder's stripes, lying (across the layer), on the fin alone, in the side view
                      m1On: 1, m1Pat: 9, m1A: 0xb5342a, m1B: 0xf4f2ea, m1D: 0xf4f2ea, m1P: 13, m1Q: 2, m1R: 1,
                      m1Tgt: 6, m1Mode: 1, m1L: 3.60, m1C: 0.62, m1W: 0.44, m1H: 1.56,
                      // the blue band at the rudder's hinge
                      m2On: 1, m2Pat: 9, m2A: 0x23306b, m2B: 0x23306b, m2D: 0x23306b, m2P: 1, m2Q: 1, m2R: 0,
                      m2Tgt: 6, m2Mode: 1, m2L: 3.29, m2C: 0.62, m2W: 0.16, m2H: 1.56,
                      // the wing stars (field: root to tip, leading to trailing edge)
                      m3On: 1, m3Pat: 8, m3A: 0x23306b, m3B: 0xf4f2ea, m3D: 0xb5342a, m3P: 1, m3Q: 0.667, m3R: 0.22, m3S: 1,
                      m3Tgt: 4, m3Mode: 0, m3L: 3.55, m3C: 0.76, m3W: 1.20, m3H: 1.20 },
                      sections: { ...BODY_PAINT(0x23306b), wingSkin: { tint: 0xf2c437 }, finSkin: { tint: 0xf2c437 },
                                  stabSkin: { tint: 0xf2c437 } } },
                    meta: { reg: '40-1749' } } } },
  // NEW-SHAPES-1 (the user, 27 Oct: "the stearman and the moth are very similar, can you try a sopwith camel as a
  // third proof? And be careful on matching the actual dimensions as best you could?"): the Sopwith Camel F.1 - the
  // round body, ONE open cockpit under the upper plane's trailing edge, two equal 8.53 x 1.37 m planes, the upper flat,
  // the lower at 5 deg and 0.46 m aft, four ailerons, the Clerget 9B rotary up front (its own catalogue entry).
  // THE SHAPE IS MEASURED, NOT GUESSED (the user's reference model, 27 Oct: "here's a reference 3d model ... once
  // scaled, it should be the source of all the measurements you need" - Sketchfab 'Sopwith' by stealth86, CC-BY-4.0,
  // scaled to the 8.53 m span): every number below was read off it in its terms - metres AFT OF THE FIREWALL (the
  // cowl's back face) and ABOVE THE THRUST LINE - and matched on the built aeroplane by tools/ref_match (the method:
  // tools/REF_MATCH.md). Every row is a garage row; nothing here is out of a hand's reach.
  { key: 'camel', kind: 'recreation', name: 'Camel-alike', note: 'rotary scout biplane, ' +
      'equal planes, flat upper, lower dihedral, one open cockpit, round body',
    sel: { class: 'eab', role: 'touring', seatLayout: 0, paxCount: 0,
           canopy: 'screen', mirror: 0, intCons: 2,      // wood: the spruce and ash box girder
           boomStyle: 0, section: 1,
           wgPos: 3, wgBrace: 1, wgTip: 2, wgFlapType: 0, planes: 'biplane',
           engFamily: 'radial', engModel: 'Clerget 9B', engMount: 'nose', prop: 'wood2',
           gearLayout: 'tail', suspension: 'bungee', s1Fair: 0,
           finArch: 'rounded', empennage: 'conv', scheme: 'trim', base: 0x3d5c40, trim: 0xf4f2ea },   // PC10 khaki over clear-doped linen
    over: { cage: { wgSpan: 8.53, wgChord: 1.37, wgChordTip: 1.37, wgTipX: 0, wgDihedral: 0, cw_propD: 2.59,   // the 8 ft 6 in wooden propeller
                    w2Span: 8.53, w2Chord: 1.37, w2ChordTip: 1.37, w2Dihedral: 3,   // the reference measures 2.8 deg; the row steps 0.5 (the F.1 drawings say 5)
                    w2Pos: 2, w2Stagger: 0.48, wgAilOn: 1, w2AilOn: 1,
                    bpInter: 0, bpWires: 1, bpWireSec: 1, bpCabane: 0,
                    ...OPEN_TANDEM, paxCount: 0, paxOpen1: 0, pilotRear: 0,
                    // the upper centre section NOT cut (the user's review)
                    wgCentre: 0,
                    // THE WINGS (reference: upper LE 0.08 m AHEAD of the firewall at 1.19 m over the thrust line, lower LE
                    // 0.41 m aft with its root in the fuselage's bottom line, the gap 1.5 m)
                    wgDx: 0.4, wgParaH: 0.58, w2Dy: 0.15,   // wgDx: the row's step nearest the reference (the LE 2.6 cm
                    // aft; the envelope opened 27 Oct no longer holds it); the stagger takes the lower plane to its own station
                    // THE BODY (cage units, x 0.745 = m; the reference station by station: 1.02 m deep and 0.68 m wide at
                    // the cockpit, 1.05 m wide at the cowl, the top 0.61 over the thrust line, the bottom flat 0.41 under it
                    // to the cockpit, then ONE straight taper top and bottom to the tail post 4.50 m aft - the user, 27 Oct:
                    // "keep the continuous line front to back")
                    halfW: 0.67, roofHalfW: 0.55, roofY: 0.945, keelY: -0.425, waistY: 0.22, floorY: -0.25,
                    pilotLen: 1.15, frCabTopY: 0.945, frCabBotY: -0.425, frCabWaistW: 0.45, frCabTopW: 0.37, frCabBotW: 0.45,
                    paxLen: 0.54, taperOn: 0,
                    aftRoofY: 0.88, aftKeelY: -0.37, frBoomWaistW: 0.42, frBoomTopW: 0.34, frBoomBotW: 0.42,
                    boomLen: 3.87, boomMidPinch: 1.25,
                    tailRoofY: 0.405, tailKeelY: -0.05, tailHalfW: 0.06,
                    // THE NOSE: the deck rises behind the cowl into the gun hump (the user's sketch), the front ring meets the
                    // cowl at the top and the sides, the bottom stays flat above the cowl's lower lip, and the sections round
                    // off toward the front ("blends from rounded rectangle to more fully rounded in the nose section")
                    // ONE LINE, FEW EXCEPTIONS (the user, 27 Oct: "the nose part of your fuselage has become a little ugly
                    // with time ... rework that one with as little exceptions as possible"): the cockpit ring carries the
                    // body's full width, the front holds it to the cowl (no flare, no windscreen-frame widening), and the
                    // cockpit and boom frames take the one taper aft
                    aeroWsLen: 0.50, aeroLen: 0.24, aeroTipW: 1.04, aeroTipH: 0.92, aeroDroop: 0.065, aeroRound: 0.5,
                    // THE COWL: free of the fuselage (it is bigger than the nose it sits on - "in reality, they don't fit in
                    // size"), ONE diameter fore to aft ("the cowl does not extend in diameter fore"), 1.10 m across (the
                    // reference's 1.05, and the Clerget's heads need 1.06 + clearance: 0 vertices through), round about the
                    // thrust line, so it laps the nose's top and sides and hangs below its bottom ("where it hangs lower");
                    // the engine 6 cm under the face's centre carries the thrust line there
                    fitNose: 0, cw_aftW: 0.555, cw_aftH: 0.555, cw_deckH: 0.90, cw_keelH: 1.10, cw_waist: -0.10,
                    cw_taperW: 1.0, cw_taperH: 1.0, cw_cowlLen: 0.34, engY: -0.06,
                    // the engine drawn back into the barrel (the stand-off the engine bench calls fore / aft): 0 vertices of
                    // the Clerget outside the cowl, measured
                    eng_mountGap: 0.40,
                    // THE TAIL, fitted to the reference's outline (1 - IoU 0.070 side, 0.063 plan; tools/ref_match/fit_tail.js): a small fin and a big D
                    // rudder hinged on the tail post, no dorsal; a square-ended tailplane with rounded tips, the elevators
                    // notched at the root. Drawn areas 0.70 m2 (fin + rudder; the Camel's 0.28 + 0.455) and 2.22 m2 (the
                    // Camel's 1.30 + 0.98). The card states the macro rows, so the birth's seed keeps them.
                    finDorsal: 0,
                    finHeight: 0.5, finChord: 1.11, finChordTip: 1.17, finSweep: 14.5, finHinge: 0.21,
                    finTipZ: -0.37, finTipY: -0.61, finAftZ: 0.075, finAftY: -0.405, finBaseZ: -0.155, finBaseY: -0.045,
                    finMidY: -0.8, finUY: -0.1, finLEZ: -0.71, finLEY: -0.055, finShoulderZ: 0.425, finShoulderY: -0.1,
                    finTopY: 0.07, finTERoot: -0.22, finTEU: -0.23, finTEMid: -0.215, finRootFwd: -0.05,
                    finSharpTip: 0, finSharpAft: 0.3, finSharpBase: 0, finSharpShoulder: 0.1, finSharpLE: 1.15,
                    stSpan: 1.08, stChord: 1.08, stChordTip: 0.75, stSweep: 0, stHinge: 0.16,
                    stTipZ: -0.07, stTipY: -0.65, stAftZ: -0.275, stAftY: -0.595, stBaseZ: -0.03, stBaseY: 0.005,
                    stMidY: -0.12, stUY: -0.14, stLEZ: -0.8, stLEY: -0.2, stShoulderZ: 0.43, stShoulderY: 0.095,
                    stTopY: 0.04, stTERoot: 0.315, stTEU: -0.185, stTEMid: -0.155, stRootFwd: 0,
                    stSharpTip: 1.55, stSharpAft: 0.9, stSharpBase: 0.85, stSharpShoulder: 0, stSharpLE: 0.9,
                    stY: 0.535,     // the tailplane 0.24 m over the thrust line, on the reference's (x 0.745 = m)
                    // THE GEAR (reference: the wheels' centre 0.35 m aft of the firewall, their bottom 1.46 m under the
                    // thrust line): big thin wheels (700 x 75 mm, covered) on a V each side and one cross axle, bungee at
                    // the apexes
                    // (the wheel placed by itself - s1X / s1AxZ / s1Drop - and the V's roots by the station and its base: the
                    // user, 27 Oct: "you can manipulate the suspension anchor point and the wheel separately")
                    // the V on the FUSELAGE (s1Root 1: its feet on the lower longerons, 0.07 and 0.87 m aft of the firewall
                    // - the low-wing rule would bolt it to the lower plane), the wheel then put back on its own spot
                    s1Root: 1, s1Z: 2.01, s1_linkSpread: 0.81, s1_linkAng: 43,
                    s1X: 0.525, s1AxZ: -0.12, s1Drop: 0.70,
                    s1R: 0.35, whProfile: 2, whBulge: 0.85, whRim: 0, whCap: 2,
                    // the cross axle and the X of bracing wires between the two V's (the reference's)
                    s1Leg: 1, s1_linkVee: 1, s1_linkX: 0, s1_linkPanel: 0, s1_linkAxle: 1, s1_linkAxleX: 1, s1_shockKind: 1,
                    // the tips chosen by tools/ref_match/fit_tips.py (elliptic: the closest the garage has, both planes)
                    wgTip: 3, w2Tip: 3 },
            // THE LIVERY (27 Oct, the user: "a proper livery for each" - the bands chosen by the user): the PC10 khaki
            // planes and tail, the fuselage aft of the cockpit in yellow and dark grey bands, the cowl and the front panels
            // grey, the rudder's RFC tricolour (blue leading, white, red), the type A roundels on the planes
            spec: { fuel: { litres: 136 },
                    paint: { job: 'full', sweep: 0, base: 0x8a8d8f, trim: 0x8a8d8f },
                    finish: { decals: {
                      regL: 3.75, regC: 0.10, regH: 0.16, regCol: 0xf4f2ea, regOutOn: 0,
                      // the bands, upright, wrapped round the rear fuselage (field: metres aft of the firewall)
                      m1On: 1, m1Pat: 9, m1A: 0xf2c437, m1B: 0x3a3d40, m1D: 0x3a3d40, m1P: 8, m1Q: 2, m1R: 0,
                      m1Tgt: 0, m1Mode: 0, m1L: 2.35, m1C: 0.0, m1W: 1.90, m1H: 3.00,
                      // the rudder's tricolour on the fin alone, aft of the post, in the side view
                      m2On: 1, m2Pat: 9, m2A: 0x23306b, m2B: 0xf4f2ea, m2D: 0xb5342a, m2P: 3, m2Q: 3, m2R: 0,
                      m2Tgt: 6, m2Mode: 1, m2L: 2.33, m2C: 0.40, m2W: 0.62, m2H: 1.10,
                      // the wing roundels
                      m3On: 1, m3Pat: 8, m3A: 0x23306b, m3B: 0xf4f2ea, m3D: 0xb5342a, m3P: 1, m3Q: 0.667, m3R: 0.333,
                      m3Tgt: 4, m3Mode: 0, m3L: 3.20, m3C: 0.68, m3W: 1.05, m3H: 1.05 },
                      sections: { ...BODY_PAINT(0x8a8d8f), cowlSkin: { tint: 0x8a8d8f }, wingSkin: { tint: 0x3d5c40 },
                                  finSkin: { tint: 0x3d5c40 }, finRud: { tint: 0xf4f2ea }, stabSkin: { tint: 0x3d5c40 } } },
                    meta: { reg: 'B6313' } } } },
  { key: 'pittsAlike', kind: 'fiction', name: 'aerobatic biplane', note: 'short-span four-aileron ' +
      'biplane on I struts and wires, spring gear, flat six',
    sel: { class: 'eab', role: 'touring', seatLayout: 0, paxCount: 0,
           canopy: 'screen', mirror: 0, intCons: 1, boomStyle: 0, section: 1,
           wgPos: 3, wgBrace: 1, wgTip: 0, wgFlapType: 0, planes: 'biplane',
           engFamily: 'flat', engModel: 'lycoming IO-360', engMount: 'nose',
           gearLayout: 'tail', suspension: 'spring', s1Fair: 1,
           finArch: 'rounded', empennage: 'conv', scheme: 'trim', base: 0xb5342a, trim: 0xf4f2ea },
    over: { cage: { wgSpan: 6.5, wgChord: 1.15, wgChordTip: 1.15, wgTipX: 0,
                    wgDx: 0.40,      // wings forward over the short fuselage (CG 25 % MAC, margin 21 %)
                    wgParaH: 0.35, w2Span: 6.5, w2Chord: 1.15, w2ChordTip: 1.15,
                    w2Pos: 2, w2Stagger: 0.30, wgAilOn: 1, w2AilOn: 1,
                    bpInter: 1, bpWires: 1, bpCabane: 0 } } },
  { key: 'sesqui', kind: 'fiction', name: 'sesquiplane', note: 'a short lower plane under a ' +
      'long upper one, leaning struts, wires',
    sel: { class: 'eab', role: 'touring', seatLayout: 0, paxCount: 1,
           canopy: 'screen', mirror: 0, intCons: 1, boomStyle: 0, section: 1,
           wgPos: 3, wgBrace: 1, wgTip: 2, wgFlapType: 0, planes: 'biplane',
           engFamily: 'flat', engModel: 'continental O-200', engMount: 'nose',
           gearLayout: 'tail', suspension: 'bungee', s1Fair: 0,
           finArch: 'straight', empennage: 'conv', scheme: 'trim', base: 0xefe6cf, trim: 0x7c3327 },
    over: { cage: { wgSpan: 10.0, wgChord: 1.45, wgChordTip: 1.45, wgTipX: 0,
                    wgParaH: 0.45, w2Span: 6.5, w2Chord: 1.15, w2ChordTip: 1.15,
                    w2Pos: 2, w2Stagger: 0.35, wgAilOn: 1, w2AilOn: 0,
                    bpInter: 0, bpWires: 1, bpCabane: 0 } } },
  // PERF STUDY chantier 1: two seats side by side is the cockpit alone (no
  // bay); a bay had given the D.119-, RV-7- and Savannah-alikes four seats
  { key: 'jodel', kind: 'recreation', name: 'Jodel-alike', note: 'cantilever wood wing, ' +
      'side-by-side, the page’s own aeroplane reborn',
    sel: { class: 'eab', role: 'touring', seatLayout: 1, paxCount: 0,
           canopy: 'screen', mirror: 0, intCons: 2, boomStyle: 0, section: 1,
           wgPos: 2, wgBrace: 1, wgTip: 2, wgFlapType: 1,
           engFamily: 'flat', engModel: 'continental A-65', engMount: 'nose',
           gearLayout: 'tail', suspension: 'spring', s1Fair: 1,
           finArch: 'straight', empennage: 'conv', scheme: 'trim', base: 0xefe6cf, trim: 0x7c3327 },
    // G445.4: THE CARD IS THE STOCK DESIGN 'jodel D112' — the user's Jodel,
    // taken back from its DR.1050 mix to the D.112's two seats, A-65 and 45 L
    // (futureDesigns/JODEL-STUDY-2026-09-20.md); the page's own aeroplane
    // (PLAN_TAPER, the cheat line along the waist) was the card until then
    over: { stock: 'jodel D112' } },
  { key: 'c172', kind: 'recreation', name: 'C172-alike', note: 'alloy, tricycle, 2+2 cabin, ' +
      'slotted flaps — the shed’s own 172, measured against the 172R (G445)',
    // PERF STUDY chantier 1: ONE bay — a bay seats a row as wide as the
    // cockpit, so a 2+2 is one; three bays had given the card eight seats
    sel: { class: 'n23', role: 'touring', seatLayout: 1, paxCount: 1,
           canopy: 'screen', mirror: 0, intCons: 3, boomStyle: 0, section: 1,
           wgPos: 0, wgBrace: 0, wgTip: 1, wgFlapType: 2,
           // G445.3: the picker's CUSTOM ENGINE — the build's IO-360 dials at
           // 2450 rpm (159 hp, the L2A's 160), the identity rule's own answer
           engFamily: 'flat', engModel: 'custom engine', engMount: 'nose',
           gearLayout: 'trike', suspension: 'spring', s1Fair: 1,
           finArch: 'swept', empennage: 'conv', scheme: 'sweep', base: 0xefe6cf, trim: 0x2c4a31 },
    // G445.3: THE CARD IS THE STOCK DESIGN — the user's 172 corrected to
    // the 172R type sheet (futureDesigns/C172-STUDY-2026-09-20.md), the
    // shelf's 'cessna 172' row, verbatim; the tile-baked C172 plan
    // (PLAN_C172, the seventies' twin stripe, 200 L in the wings) was the
    // card until then and stays in the file for the other cards that read it
    over: { stock: 'cessna 172' } },
  // THE CHINOOK (G461, 2026-09-21): the user's birdman.json, "the architecture
  // from the birdman chinook 2S", corrected to the Chinook Plus 2 / Rotax 582
  // sheet through the headless join (futureDesigns/CHINOOK-STUDY-2026-09-21.md)
  // and the shelf's 'chinook' row, verbatim — the fourth validated aeroplane
  { key: 'chinook', kind: 'recreation', name: 'Chinook-alike', note: 'tube-and-Dacron pod, ' +
      'the 582 pushing over the wing, tandem, tailwheel — the shed’s own Chinook (G461)',
    sel: { class: 'ulm', role: 'trainer', seatLayout: 0, paxCount: 1,
           canopy: 'bubble', mirror: 0, intCons: 1, boomStyle: 1, section: 1,
           wgPos: 0, wgBrace: 0, wgTip: 1, wgFlapType: 3,
           engFamily: 'inline', engModel: 'rotax 582', engMount: 'pusher',
           gearLayout: 'tail', suspension: 'oleo', s1Fair: 0,
           finArch: 'tall', empennage: 'conv', scheme: 'trim', base: 0xf2c437, trim: 0x1b3a5c },
    over: { stock: 'chinook' } },
  // THE TURBOPROP SINGLE (2026-09-05, TURBOPROP §9 — the reason the arc
  // exists): a PT6A-114A on a strutted high-wing tricycle with the most
  // bays the class allows. On `n23` by the user's ruling (`util` stays
  // inactive until this card lands its circuit). THE WING IS THE
  // MEASUREMENT: on the C172 plan's 11 x 1.6 m the card cruised 61.9 m/s
  // against the role's 50, and the test pilot went around twice on terrain
  // and was still going around at 420 s; at the slider's full 14 m and a
  // 1.9 m chord (a Caravan's is 15.9 x 1.8) it cruises 50.3, stalls 22.5,
  // and completes the circuit with a full stop at 334 s (sink 1.86 m/s).
  // The fuel is what the raised cap allows a card to declare.
  { key: 'caravan', kind: 'recreation', name: 'Caravan-alike', note: 'turboprop single, ' +
      'strut-braced high wing, four bays, tricycle',
    sel: { class: 'n23', role: 'touring', seatLayout: 1, paxCount: 4,
           canopy: 'screen', mirror: 0, intCons: 3, boomStyle: 0, section: 1,
           wgPos: 0, wgBrace: 0, wgTip: 1, wgFlapType: 2,
           engFamily: 'turbine', engModel: 'P&W PT6A-114A', engMount: 'nose',
           gearLayout: 'trike', suspension: 'spring', s1Fair: 1,
           // the prop through the TILE (its rows outrank spec.prop in the
           // editor — a spec-only prop was born as the cage's 2-blade 1.91)
           prop: 'carbon3',
           // the palette's own silver and night blue — a card must pick
           // from the six the rows list (GATE DESIGN checks)
           finArch: 'swept', empennage: 'conv', scheme: 'sweep', base: 0xc7c9cc, trim: 0x1b3a5c },
    over: { cage: Object.assign({}, PLAN_C172,
                                { wgSpan: 14, wgChord: 1.9, wgChordTip: 1.5,
                                  cw_propD: 2.7,
                                  // the wing 0.10 m aft (the cgFwd half-session,
                                  // 2026-09-05): with the PT6's mass at its true
                                  // CG, 8.6 cm further aft than the flange lump,
                                  // the card went around on terrain and was
                                  // still on approach at 420 s; at wgDx 0.10 it
                                  // completes at 340 s (sink 2.0), at 0.20 at 347
                                  wgDx: 0.10 }),
            spec: { fuel: { litres: 1257, tank: 'wing' }, prop: { D: 2.7, blades: 3 },   // 332 US gal in the wings
                    finish: { decals: { m1On: 1, m1Pat: 1, m1A: 0x1b3a5c,
                                        m1B: 0x7fa8c9, m1D: 0xc7c9cc } } } } },
  { key: 'rv', kind: 'recreation', name: 'RV-alike', note: 'low wing, bubble, cantilever alloy, fast',
    sel: { class: 'eab', role: 'touring', seatLayout: 1, paxCount: 0,
           canopy: 'bubble', mirror: 1, intCons: 3, boomStyle: 0, section: 3,
           wgPos: 2, wgBrace: 1, wgTip: 1, wgFlapType: 1,
           engFamily: 'flat', engModel: 'lycoming IO-360', engMount: 'nose',
           gearLayout: 'trike', suspension: 'spring', s1Fair: 1,
           finArch: 'straight', empennage: 'conv', scheme: 'sweep', base: 0xc7c9cc, trim: 0x7c3327 },
    // the RV's two-tone sweep, bent up aft
    // PERF STUDY chantier 0: the type's legs are faired (the drag model
    // prices a bare leg at Cd 1.0, a faired one 0.30)
    // PERF STUDY chantier 2: the RV's cowl ENCLOSES its IO-360 (the derived
    // cowl, tapered off this narrow firewall, left the cylinders 8 cm in the
    // wind at 0.11 m2 — a cowl is not obliged to cover its engine, a card is)
    over: { cage: Object.assign({}, PLAN_TAPER, { s1LegFair: 1 }),
            spec: { fuel: { litres: 159, tank: 'wing' },            // 42 US gal in the wings
                    cowl: { halfW: 0.42 },
                    finish: { decals: { m1On: 1, m1Pat: 2, m1A: 0x7c3327,
                                        m1B: 0xc7c9cc, m1D: 0x7c3327 } } } } },
  { key: 'spitfire', kind: 'recreation', name: 'Spitfire-alike (WIP)', note: 'elliptic-wing fighter, ' +
      'Merlin V12 on the nose, radiators under the wings, one seat under a blown hood',
    // THE SPITFIRE LF Mk IX (the user, 27 Oct: "I would want a spitfire"), built to the user's reference model by
    // tools/REF_MATCH.md (refs/spitfire.json; Sketchfab 'Spitfire Highpoly' by Renafox, CC-BY-4.0), its span on
    // the published 36 ft 10 in and its length on the museum's 9.5 m. THE BODY: a lofted alloy monocoque, round in
    // section, its ROOF RUNNING AFT as the high spine to the fin (the cabin body: a turtledeck pod falls away behind
    // its hood and thins to a boom - the RV's line, not this one's: drawn both, 27 Oct); the windscreen and the blown
    // hood are the cabin's own glazing (a skylight with the bubble glass over it); the Merlin in a long faired bonnet
    // WORK IN PROGRESS (the user, 27 Oct: "drop your efforts on the spitfire, we're starting from too far ... deliver
    // the spitfire as a WIP"): step 1 half done - the firewall, the wing's station and height, the windscreen and
    // the tail post placed; the sections, the cowl, the tail and the gear are not matched, and it has not been
    // flown. Blocked from the birth list and the gates until it is.
    blocked: 'WIP: the Spitfire is half-matched (tools/REF_MATCH.md section 10) and not flown',
    sel: { class: 'eab', role: 'aerobatic', seatLayout: 0, paxCount: 0,
           canopy: 'screen', mirror: 0, intCons: 3, boomStyle: 0, section: 3,
           wgPos: 2, wgBrace: 1, wgTip: 3, wgFlapType: 4, planes: 'mono',
           engFamily: 'vee', engModel: 'Rolls-Royce Merlin 66', engMount: 'nose', prop: 'wood2',
           gearLayout: 'tail', suspension: 'oleo', s1Fair: 0,
           finArch: 'rounded', empennage: 'conv', scheme: 'trim', base: 0x3d5c40, trim: 0x20211f },
    over: { cage: { // THE ELLIPTIC WING (genPlanLaw): 2.55 m on the centreline, the 30 % chord line straight, 6 deg
                    wgPlan: 1, wgPlanAxis: 0.30, wgSpan: 11.23, wgChord: 2.55, wgTipX: 0,
                    wgDihedral: 6, wgIncidence: 2, wgWashout: 2.5, wgCamber: 2, wgThick: 13,
                    // the windscreen and the hood: the cabin's skylight, bulged
                    skylight: 1, skyExt: 2, bubble: 1,
                    // STEP 1 so far (prop datum, refs/spitfire.json): the firewall 2.35 m aft of the prop (the bonnet
                    // 1.8 m over the Merlin and its bay), the wing's LE 2.0 aft and its chord line 0.60 under the
                    // thrust line (exact), the windscreen at 3.4, the hood to 4.7, the tail post at 9.24
                    cw_cowlLen: 1.30, cw_lidLen: 0.50, wgDx: 1.05, wgDy: -0.5, boomLen: 5.22,
                    halfW: 0.62, roofHalfW: 0.52, roofY: 0.85, keelY: -1.15,
                    noseLen: 1.40, wsRun: 0.60, pilotLen: 1.10, paxLen: 0.30,
                    // the radiators under the wings, the Mk IX's pair (the reference's: 0.55 - 0.95 m out)
                    radMode: 1, radX: 0.75, radAt: 0.35, radLen: 1.30, radW: 0.42, radH: 0.24,
                    // the Rotol four-blade on the Merlin's reduction
                    cw_bladeN: 4, cw_material: 0 },
            spec: { prop: { blades: 4, material: 'wood', pitch: 'cruise' },
                    fuel: { litres: 386 } } } },          // 85 imp gal, the two fuselage tanks
  // CAR-1 (the user, 12 Nov 2026: "build a car in Fly DIY ... one of these 1930 cars ... start from the Flying Moth ...
  // get rid of the propeller, get rid of the wings, reuse the mechanics that we have for powering the wheels from the
  // engine ... four wheels and directional wheels ... the front face of these old cars ... avoid having to do wheel wells
  // ... no boom at all, an aeropod instead, and that would be the trunk"). THE FIRST CAR: the Tiger Moth-alike's body
  // (its sections and its tandem open cockpits, aeroscreens and all) with no wing, no tail, no propeller and no cone; a
  // ROD-AND-POD body whose tube is off (rodOn 0) so the pod ends at its bulkhead and the AERO AFT closes it - the
  // boat-tail trunk; the nose a long bonnet ending in a tall square radiator opening (the cowl's own inlet, squared);
  // FOUR WHEELS - the mains are the rear axle, the third station is the FRONT AXLE drawn as a pair (s2X off the
  // centreline), short spring-blade stubs, open wheels (no wells, no fairings); the Argus As 10C, a 1930s inverted V8.
  // It DRIVES, it does not fly: its physics is the ground vehicle's shell (src/vehicle/vehicle.js, the AI car's - the
  // driven rear wheels, Ackermann front, tyres, springs), fed from this card by tools/car_sheet.js
  // (futureDesigns/CAR-1-2026-11.md). Blocked from the birth list and the flying gates.
  { key: 'roadster', kind: 'fiction', name: 'Boat-tail roadster (car, WIP)', note: '1930s single-seat roadster: the ' +
      'Moth\'s body on four wheels, a V8 under a long bonnet, an aeropod trunk - drives, does not fly',
    blocked: 'WIP: a car (CAR-1) - it drives on the ground vehicle\'s physics (tools/car_sheet.js), it does not fly',
    sel: { class: 'eab', role: 'trainer', seatLayout: 0, paxCount: 0,
           canopy: 'screen', mirror: 0, intCons: 2, boomStyle: 1, section: 1,
           wgPos: 3, wgBrace: 1, wgTip: 2, wgFlapType: 0, planes: 'mono',
           engFamily: 'vee', engModel: 'Argus As 10C', engMount: 'nose',
           gearLayout: 'tail', suspension: 'bungee', s1Fair: 0,
           finArch: 'rounded', empennage: 'conv', scheme: 'trim', base: 0x7fa8c9, trim: 0xc96f2a },
    over: { cage: { ...OPEN_TANDEM, paxCount: 0, paxOpen1: 0, pilotRear: 0, cabOcc: 1,   // ONE SEAT ("do a 1 seater"), the driver in
                    // it (OPEN_TANDEM's cabOcc 0 is the Moth's empty front seat)
                    // THE BODY: the Tiger Moth-alike's section (its card, MEASURED off the DH.82 reference) HELD STRAIGHT -
                    // the user (12 Nov): "straighten all the lines you can. The cabin bottom is wavy": one keel, one roof
                    // and one width from the firewall to the bulkhead (the Moth's frames step them station by station)
                    halfW: 0.54, roofHalfW: 0.42, roofY: 0.66, keelY: -0.56, waistY: 0.22, floorY: -0.32,
                    aftRoofY: 0.66, aftKeelY: -0.56, taperW: 1, pilotLen: 1.04, paxLen: 1.06,
                    frCabTopY: 0.66, frCabBotY: -0.56, frCabWaistW: 0.54, frCabBotW: 0.5, frPaxTopY: 0.66,
                    frPaxBotY: -0.56, frPaxWaistW: 0.54, frPaxBotW: 0.5, frBoomWaistW: 0.54, frBoomTopW: 0.42,
                    frBoomBotW: 0.5, boomLen: 3.36, boomMidPinch: 1, boomMidPinchW: 1.55,
                    tailRoofY: 0.38, tailKeelY: 0.03, tailHalfW: 0.12, cw_keelSweep: 0,
                    // the nose section between the cockpit and the cowl: the Moth's length (the class's runs a long closed
                    // cone), its pinch and droop held STRAIGHT (1, 1, 0) - the body meets the bonnet at its own section
                    aeroWsLen: 0.59, aeroLen: 0.24, aeroTipW: 1, aeroTipH: 1, aeroDroop: 0,
                    // THE PILLARS' BREAKS (the user: "chase the little breaks in the profile ... around your pillars"): the
                    // windscreen frame's keel was 6.6 cm over the others (-0.494: the bottom stepped at the front pillar,
                    // measured -0.425 against -0.416 m) - -0.481 lands it on the line; the pillar and frame rings drawn
                    // without their creases (crPillar / crFrame 3 -> 0: a ring crease folds the subdivided skin at every
                    // pillar even when the sections agree). Measured after: the bottom -0.415 +- 0.001 m from the rear
                    // pillar to the firewall, the top 0.499
                    frWinBotY: -0.481, crPillar: 0, crFrame: 0,
                    // NOTHING THAT FLIES: no wing, no fin, no stab, no blades, no cone, no tube
                    wingOn: 0, w2On: 0, finOn: 0, stOn: 0, propOn: 0, spinOn: 0, rodOn: 0,
                    // THE TRUNK: the pod's aero aft, a long teardrop drooping to a low boat tail
                    boomStyle: 1, aeroAftOn: 1, aeroAftLen: 1.9, aeroAftTip: 0.35, aeroAftDroop: 0.15,   // (one seat: the trunk longer, past the rear axle)
                    // THE BONNET AND THE RADIATOR: the user (12 Nov): "ensure that the cowl keeps a constant shape over its
                    // profile ... a constant cross section until the radiator part" - the barrel end's section IS the
                    // firewall's (taper 1 x 1, the fitted squareness carried forward, no rise, no sweep, the widest line
                    // held), the nose bowl short and blunt, carrying the barrel line to the radiator's face; the inlet a
                    // tall rectangle in it
                    cw_cowlLen: 1.2, cw_taperW: 1, cw_taperH: 1, cw_lidRise: 0, cw_faceRise: 0, cw_lidMode: 0,
                    cw_deckSweep: 0, cw_waistSweep: 0, cw_lidLen: 0.06, cw_lidShoulder: 0.92, cw_lidRound: 1,
                    // THE BONNET'S SECTION IS THE BODY'S, SET, NOT FITTED (the user, 12 Nov: "disable the auto fitting of the
                    // cowl at the firewall ... You have raised the waist at the front, not at the firewall"): the birth fit
                    // (fitNose 1) wrote its own firewall waist (-0.59) over the card's, so the widest line sloped up along
                    // the bonnet. Off; the firewall section given: the body's half-width and height there (0.398 / 0.460 m,
                    // measured off the drawn airframe), its widest line at the body's waistline (0.263 of the half-height
                    // over the middle = y 0.162 m, waistY 0.22 x the plane's scale), held to the front; the squareness
                    // searched against the body's own section at the joint (top 0.38 round like the body's turtle deck,
                    // bottom 0.92 boxy like its floor: a mean 7-8 mm apart, from 22-50); the Gipsy's two head lobes off
                    // (they swelled the bonnet 2.5 cm mid-length)
                    fitNose: 0, cw_aftW: 0.3977, cw_aftH: 0.457, cw_lobeN: 0,
                    cw_waist: 0.263, cw_waistF: 0.263,
                    cw_sqAftTop: 0.38, cw_sqFrontTop: 0.38, cw_lidSqTop: 0.38,
                    cw_sqAftBot: 0.92, cw_sqFrontBot: 0.92, cw_lidSqBot: 0.92,
                    // THE CUT AT THE WAISTLINE, STRAIGHT ("an option so the cut at the bonnet waistline is drawn straight
                    // and nice"): the split held LEVEL (partLevel, PROPER-COWLS' option) with an even groove, ON the widest
                    // line (partY 0) - the waistline
                    cw_partOn: 1, cw_partArc: 1, cw_partY: 0,   // (the split is always level since L40d: cw_partLevel has no row)
                    // THE LOUVRES under the cut, each flank ("shark fins on the cowls"): the side gills, a long panel of
                    // slanted slots
                    // (the user: "the side grill higher up, and if you can straight and longer, like the cars of that era"):
                    // upright slots, a long panel, high in the band under the cut (gillUp, gillL / gillN's wider ranges)
                    cw_gillOn: 1, cw_gillN: 22, cw_gillZ: 0.85, cw_gillL: 0.72, cw_gillH: 0.24, cw_gillSlant: 0, cw_gillUp: 0.8,
                    // THE FACE (the user, 12 Nov: "the front face ... looks a little goofy. Look at the inlet options,
                    // especially a lip ... another shape of opening, and the modeling of a grill, and maybe a radiator cap"):
                    // a tall rounded opening, a ROLLED LIP standing proud round it (the shell's surround), a grille of
                    // upright chrome bars with a cross bar over a dark core (grilleOn, new), a filler cap on top (capOn, new)
                    cw_apMode: 1, cw_apW: 0.26, cw_apH: 0.37, cw_apSq: 0.78, cw_apOffY: -0.01,
                    cw_lipMode: 1, cw_lipThick: 0.014, cw_lipDepth: 0.06, cw_lipRound: 0.85, cw_lipProtrude: 1.2, cw_lipInset: 0.025,
                    cw_grilleOn: 1, cw_grilleN: 30, cw_grilleBar: 0.007, cw_grilleSet: 0.04, cw_grilleHBar: 0, cw_grilleRows: 22,
                    // ("a simple grill with a number will do the trick"): nine bars, the race number on a plate over them
                    cw_grilleNum: 28, cw_grilleNumH: 0.42,   // (the number painted ON the grille, the user's '28': a sticker on a fine open mesh)
                    // ("little lamps like the ones in the wing of the aircraft, just give them a backface in fuselage
                    // material"): a pair beside the radiator, their shells in the body's livery section
                    cw_lampOn: 1, cw_lampR: 0.085, cw_lampGap: 0.07, cw_lampY: 0.10, cw_lampBack: 0.12,
                    // the radiator shell shorter ("make this part a little less long"): the bonnet's panel joint forward
                    cw_seamPos: 0.81,
                    cw_capOn: 1, cw_capR: 0.03, cw_capBack: 0.08,
                    // THE ENGINE (the user, 12 Nov: "an enormous engine for that car ... an engine that would be more
                    // appropriate"): the CUSTOM engine on the Argus's V8 layout (90 deg, eight cylinders) at a 1930s car
                    // V8's size - a 3.6 L flathead's 77.8 x 95.3 mm - turning 3000 rpm: the engine model gives ~86 kW and
                    // 89 kg (an air-cooled aero model: a cast-iron car V8 of the size is ~65 kW and ~250 kg - a GAP: no
                    // car-engine family)
                    engPreset: 41, eng_arch: 3, eng_cyl: 8, eng_vee: 90, eng_inlineAim: 0, eng_exStyle: 2,   // (the Argus's layout dials:
                    eng_bore: 0.0778, eng_stroke: 0.0953, eng_rpm: 3000, engY: 0.05,                   //  the custom's own defaults are a twin)
                    // FOUR WHEELS (metres): the rear axle on the mains, the front axle on the third station as a pair;
                    // 0.72 m wheels on short spring stubs, the body low between them (track 1.5 m, wheelbase 2.8 m). THE
                    // FRONT AXLE UNDER THE RADIATOR, the rear 0.3 m ahead of the Moth's tail: at 3.05 / 0.15 the car stood
                    // 64 % on its front wheels, the driven axle's tyres filled their friction ellipse at a third of the
                    // throttle and a 0.9 g lane change spun it (car_sheet.js LANE); the period's cars put the axle there
                    // THE SUSPENSION (the user, 12 Nov: "a triangle suspension with shocks"): the swinging link - a
                    // triangle (the arm and its V strut) on a coil-over shock - at all four, swinging level
                    s1On: 1, s1Leg: 1, s1Z: 0.55, s1X: 0.75, s1R: 0.40, s1Drop: 0.08, s1Brake: 1, s1Steer: 0,
                    s2On: 1, s2Leg: 1, s2Z: 3.45, s2AxZ: 0.30,   // ("push the wheels max to the front": the axle at the radiator's
                    // face, 3.75 - its mounts just behind the polished shell, the arm reaching forward: "stay clear with the
                    // support of the metallic part")
                    s2X: 0.75, s2R: 0.40, s2Drop: 0.08, s2Brake: 1, s2Steer: 1,
                    // (the user: "put the shock mount point on the sides of the body, not below ... a proper triangle
                    // suspension setup, with the shock anchoring higher up"): the wishbone's two feet on the body's lower
                    // side (linkAng 55, spread 0.5 m), the coil-over's top on the body's SIDE at the same station
                    // (shockAng 90, the row's limit: the side at mid-height), its foot near the wheel end of the arm, on
                    // its own side (linkX 0: the Cub's crossed X put the tops under the belly)
                    s1_shockKind: 0, s2_shockKind: 0, s1_linkSwing: 0, s2_linkSwing: 0, s1_linkPanel: 0, s2_linkPanel: 0,
                    s1_linkAng: 55, s2_linkAng: 55, s1_linkSpread: 0.5, s2_linkSpread: 0.5, s1_linkX: 0, s2_linkX: 0,
                    s1_shockAng: 90, s2_shockAng: 90, s1_shockAt: 0.85, s2_shockAt: 0.85, s1_shockZ: 0, s2_shockZ: 0,
                    // THE CONTROLS ("give it a yoke for now"; then, 13 Nov: "let's also model a full wheel ... for both the van
                    // and the roadster", "for a car, we'll deactivate the throttle control, and we'll keep the pedals"):
                    // the steering wheel (ctlStick 4), no throttle lever (ctlThr 3); the pedals stay
                    ctlStick: 4, ctlThr: 3,
                    whBrake: 2,   // (13 Nov, the user: "redo the brake sizing for the speedster too": the car's drum inside the rim)
                    whTex: 1, whTexPat: 1, whTexDirt: 0.15,   // (WHEEL-TEX: textured tyres - the speedster's wavy ribs, a little dust)
                    s1Fair: 0, s2Fair: 0, whProfile: 2,
                    // (the user: "can we increase the rim size?"): spoked, the rim 0.64 of the wheel - an 18" wire wheel in a
                    // 28" tyre (whRimD, the new row)
                    whRim: 1, whRimD: 0.64, whWide: 0.8,   // ("a little bigger and a little narrower": 0.80 m wheels, 80 % of the slim tyre's width)
                    // ("put a spare wheel on one of the sides, at the back, like the ref picture"): behind the cockpit
                    isCar: 1, carDrive: 0, spareOn: 1, spareZ: 1.15, spareSide: 1, spareY: 0.0 },   // (a little lower: its crown under the body's top line)
            // THE TANK (the user, 12 Nov: "Where did you place the tank? Let's do something realistic"): none was
            // drawn - the 60 L rode the ledger at the firewall's station. A 1930s racer carries it in the tail: one
            // box tank in the 'behind the cabin' bay, the boat tail just aft of the seat
            // (50 L: the 60 L box, refitted to 57 L, stood 12 mm into the skin - GATE TANKMOUNT)
            tanks: [{ bay: 'aftCabin', capacity: 50, rot: 0, form: 'box' }],
            spec: { fuel: { litres: 50 },
                    // THE DASH (the user, 12 Nov: "make a dashboard that makes sense for a car out of what we have"): a custom
                    // fit, centred, metric - the speedometer (the airspeed dial's face reads km/h; a car's would read the
                    // wheels - a gap), the tachometer, oil pressure and temperature, the fuel gauge, the volt / ammeter, the
                    // clock; a battery, a generator and a starter, no vacuum, no radios
                    systems: { fit: 'custom', units: 'metric', side: 'centre',
                               items: ['asi', 'tacho', 'oilP', 'oilT', 'fuel', 'volts', 'clock'],
                               elec: { battery: 'lead', alternator: 'gen20', starter: 'yes', vac: 'none' },
                               avionics: { com: 'none', xpdr: 'none', nav: 'none', gps: 'none' } },
                    cabin: { baggage: 40 },
                    // THE LIVERY (the user, 12 Nov: "a nice livery ... some metallic shades in there please, and not too
                    // dark"): a light METALLIC STEEL-BLUE body (half metal: a full metal mirrors the dark studio navy - the first
                    // phone render), the bonnet POLISHED ALUMINIUM, a METALLIC COPPER cheat line
                    // along the waistline (on the bonnet's level cut and on along the body), an ivory racing roundel ringed
                    // in copper on the flank behind the bonnet, its number in black. (The markings' stations run aft from the
                    // FIREWALL: the first placement, 2.35 m, landed on the boat tail; the cheat line's band is m2P of its H)
                    paint: { job: 'full', sweep: 0, base: 0x7fa8c9, trim: 0xc96f2a },
                    finish: { decals: {   // (the roadster's 0.01 weathering rides its saved build, builds/candidates/roadster_2026-11.json: a card's finish carries no wear - GATE DESIGN)
                      regL: 0.45, regC: -0.10, regH: 0.26, regCol: 0x20211f, regOutOn: 0,
                      // THE RADIATOR SHELL POLISHED, THE BONNET BLUE (the user, 12 Nov: "the blue up till the end ... restore
                      // the metallic only for the tip, like in the attached picture. Maybe make this part a little less long"):
                      // the bonnet section takes the body's blue (below), the shell - the face back to the panel joint, now at
                      // z 3.58 - a polished-metal marking in SIDE projection (side / plan markings live in the craft's frame,
                      // along = aft from the craft root, the garage's -z)
                      m1On: 1, m1Pat: 0, m1A: 0xd5d9de, m1B: 0xd5d9de, m1D: 0xd5d9de, m1P: 1, m1Q: 0, m1Metal: 1,
                      m1Tgt: 0, m1Mode: 1, m1L: -3.76, m1C: 0.04, m1W: 0.36, m1H: 1.4,
                      // the copper cheat line at the waistline, the radiator nose to the boat tail
                      m2On: 1, m2Pat: 0, m2A: 0xb87333, m2B: 0xb87333, m2D: 0xb87333, m2Metal: 1,
                      m2Tgt: 0, m2Mode: 1, m2L: 0.9, m2C: 0.0, m2W: 5.0, m2H: 0.07, m2P: 0.6, m2Q: 0.25,
                      // the racing roundel behind the number
                      m3On: 1, m3Pat: 8, m3A: 0xb87333, m3B: 0xefe6cf, m3D: 0xefe6cf, m3P: 1, m3Q: 0.9, m3R: 0.333,
                      m3Tgt: 0, m3Mode: 0, m3L: 0.45, m3C: -0.10, m3W: 0.56, m3H: 0.56,
                      // twin copper pinstripes along the top, bonnet to tail
                      m4On: 1, m4Pat: 1, m4A: 0xb87333, m4B: 0xb87333, m4D: 0xefe6cf, m4Metal: 1,
                      m4Tgt: 0, m4Mode: 2, m4L: 0.9, m4C: 0.0, m4W: 5.0, m4H: 0.30,
                      // her name, in script, on the tail's flank (LIVERY-TEXT; the user: "it should be american, call it something in english")
                      t1On: 1, t1Txt: 'Lady Luck', t1Face: 'greatvibes', t1B: 0, t1I: 0, t1Col: 0xefe6cf, t1Line: 0xb87333,
                      t1H: 0.20, t1L: 1.45, t1C: 0.12, t1Tgt: 0, t1Mode: 0 },
                      sections: { ...Object.fromEntries(Object.keys(BODY_PAINT(0)).map(k => [k, { tint: 0x8fb0d4, metal: 1, rough: 0.32 }])),
                                  cowlSkin: { tint: 0x8fb0d4, metal: 1, rough: 0.32 } } },   // (the bonnet blue to the shell)
                    meta: { reg: '28' } } } },
  { key: 'savannah', kind: 'recreation', name: 'Savannah-alike', note: 'STOL microlight, high ' +
      'wing, big flaps, bush role',
    sel: { class: 'ulm', role: 'bush', seatLayout: 1, paxCount: 0,
           canopy: 'screen', mirror: 0, intCons: 3, boomStyle: 0, section: 0,
           wgPos: 0, wgBrace: 0, wgTip: 0, wgFlapType: 3,
           engFamily: 'flat', engModel: 'rotax 912 (flat)', engMount: 'nose',
           gearLayout: 'tail', suspension: 'spring', s1Fair: 0,
           finArch: 'rounded', empennage: 'conv', scheme: 'trim', base: 0x7fa8c9, trim: 0xf4f2ea },
    over: { cage: PLAN_RECT, spec: { fuel: { litres: 68, tank: 'wing' } } } },
  { key: 'ul1', kind: 'fiction', name: 'Single-seat ultralight', note: 'the smallest ' +
      'buildable, minimum systems',
    sel: { class: 'ul1', role: 'trainer', seatLayout: 0, paxCount: 0,
           canopy: 'screen', mirror: 0, intCons: 1, boomStyle: 1, section: 0,
           wgPos: 0, wgBrace: 0, wgTip: 0, wgFlapType: 0,
           engFamily: 'inline', engModel: 'rotax 582', engMount: 'nose',
           gearLayout: 'tail', suspension: 'spring', s1Fair: 0,
           finArch: 'straight', empennage: 'conv', scheme: 'bare' },
    over: { cage: PLAN_RECT } },
  // THE FLOATPLANE (WATER H1-H4, G396; the user: "register that plane as a
  // default game plane, along the cub and the jodel"). The single-seat
  // ultralight on TWO 582s at the front spar and a pair of floats — the
  // build GATE FLOATS and GATE SEAPLANE fly (tools/fixtures/build_v7_
  // ultralight_2026-09-05.json with gear.type 'floats'), as a card: the
  // fixture's own wing (11.8 x 1.5, its pod-and-rod, its twin) so the card
  // bakes the aeroplane that is proven over the hump (0.41 W of thrust; the
  // single 582 at 0.23 W never gets on the step). Lives on the SEA lane:
  // GATE ARCHETYPES departs a float card from the water.
  { key: 'floatplane', kind: 'fiction', name: 'Twin-582 floatplane', note: 'the single-seat ' +
      'ultralight on floats, a 582 a side, pod and rod',
    sel: { class: 'ul1', role: 'trainer', seatLayout: 0, paxCount: 0,
           canopy: 'screen', mirror: 0, intCons: 1, boomStyle: 1, section: 0,
           wgPos: 0, wgBrace: 0, wgTip: 0, wgFlapType: 1,
           engFamily: 'inline', engModel: 'rotax 582', engMount: 'nose',
           engCount: 2, gearLayout: 'floats', suspension: 'spring', s1Fair: 0,
           finArch: 'straight', empennage: 'conv', scheme: 'trim', base: 0xc7c9cc, trim: 0x1b3a5c },
    // ...and the fixture's ENGINE BLOCK: the user's twin sits 0.51 m aft and
    // 0.09 m down from the layer's default nacelle (engBlockZ/Y). Measured:
    // at the default the thrust line is 0.72 m over the CG and the card
    // noses over into the sea in the first second of full power (pitch -16
    // at 1 s, -52 at 2, capsized); at the fixture's it rides the hump at -5
    // and is on the step in 4 s. THE THRUST LINE IS A SEAPLANE'S FIRST
    // NUMBER, and the fixture's is the one that flies.
    over: { cage: Object.assign({}, PLAN_RECT, { wgSpan: 11.8, wgChord: 1.5,
                                                  engBlockZ: -0.51, engBlockY: -0.09, engNacAt: 0.28 }) } },
  // 2026-09-04: LIVE. The pod ends at the aft bulkhead (no mirror — a
  // mirrored pod has no bulkhead face, its aft half is a second nose), the
  // rod runs from there and the engine sits on the bulkhead's back.
  { key: 'pusherPod', kind: 'fiction', name: 'Pod-and-boom pusher', note: 'rod + pusher',
    sel: { class: 'ulm', role: 'trainer', canopy: 'bubble', mirror: 0,
           boomStyle: 1, engFamily: 'inline', engModel: 'rotax 582',
           engMount: 'pusher', gearLayout: 'trike', suspension: 'spring',
           finArch: 'tall' } },
  // 2026-09-04: LIVE with the sail class — a cantilever mid wing on a round
  // slender body, T-tail, the electric sustainer in the nose, a tailwheel.
  { key: 'motorglider', kind: 'fiction', name: 'Motorglider', note: '15 m cantilever wing, ' +
      'electric sustainer, T-tail',
    sel: { class: 'sail', role: 'glider', seatLayout: 0, paxCount: 0,
           canopy: 'bubble', mirror: 1, intCons: 0, boomStyle: 0, section: 3,
           wgPos: 1, wgBrace: 1, wgTip: 2, wgFlapType: 0,
           engFamily: 'electric', engModel: 'pipistrel E-811', engMount: 'nose',
           gearLayout: 'tail', suspension: 'spring', s1Fair: 1,
           finArch: 'tall', empennage: 't', scheme: 'trim', base: 0xefe6cf, trim: 0x1b3a5c },
    // MEASURED (2026-09-04): at the class's 15 m the test pilot reports
    // 'wont-climb' at 88 s and never completes the circuit; at 13 m x 1.15
    // (AR 11) it completes in 330 s, sink 0.79. The 15 m wing's flight is a
    // debt of the opened envelope (HANDOVER G176), not of the card.
    // THE WING 0.30 m AFT (2026-09-06, the flight-test pass): with the E-811
    // at its true CG the card baked at a static margin of -3.1 % (the plaque's
    // red) and still flew; the sweep read +5 % of margin per 10 cm of wing
    // station, and at wgDx -0.30 it is 12.0 % (circuit 314 s, sink 0.36).
    // What the wing station does not fix: at full throttle the pilot holds
    // 33.6 m/s at 150 m against the sheet's 39.5 cruise (cant-hold-speed) —
    // the sheet's cruise solve and the flown aeroplane disagree on this card
    // alone, and that is owed to the shakedown, not to the card.
    over: { cage: Object.assign({}, PLAN_TAPER, { wgSpan: 13.0, wgChord: 1.15,
                                                   wgChordTip: 0.65, wgDx: -0.30 }),
            spec: { fuel: { litres: 0 } } } },
  // MEASURED OUT (2026-08-31): the R-1830 tourer FLIES (TORun 187 m,
  // VCruise 67 m/s) and cannot be LANDED — the test pilot gave up still
  // INBOUND at 900 s; carded circuits refuse (cant-hold-speed at 45 and a
  // clamped 38 m/s); fowler flaps do not tip it. 895 kW at idle outruns the
  // pattern on any airframe the wing clamps allow — which is the spec's own
  // finding 3 ("an R-1830 has an engine and no airframe that can carry it")
  // arriving as a flight result. Unblocks with the `util` class, i.e. the
  // envelope chantier. `blocked` is archetype-level backlog: the family and
  // the engine stay live on the tiles.
  // 2026-09-04: LIVE on an AMATEUR radial (the user: "we have more radial
  // engines now") — the Rotec R3600, 150 hp, on the touring airframe the
  // R-1830 could not be landed on; the R-1830 stays on the family list.
  { key: 'radial', kind: 'fiction', name: 'Radial tourer', note: 'a nine-cylinder Rotec on ' +
      'a low-wing tourer, oleo legs, trousers',
    sel: { class: 'n23', role: 'touring', seatLayout: 1, paxCount: 1,
           canopy: 'screen', mirror: 0, intCons: 3, boomStyle: 0, section: 3,
           wgPos: 2, wgBrace: 1, wgTip: 2, wgFlapType: 1,
           engFamily: 'radial', engModel: 'Rotec R3600', engMount: 'nose',
           gearLayout: 'tail', suspension: 'oleo', s1Fair: 2,
           finArch: 'broad', empennage: 'conv', scheme: 'sweep', base: 0x3d5c40, trim: 0xf4f2ea },
    over: { cage: PLAN_TAPER } },
  { key: 'etrainer', kind: 'fiction', name: 'Electric trainer', note: 'no fuel; the altitude ' +
      'model’s other branch',
    sel: { class: 'lsa', role: 'trainer', seatLayout: 1, paxCount: 1,
           canopy: 'bubble', mirror: 0, intCons: 0, boomStyle: 0, section: 3,
           wgPos: 2, wgBrace: 1, wgTip: 3, wgFlapType: 1,
           engFamily: 'electric', engModel: 'pipistrel E-811', engMount: 'nose',
           gearLayout: 'trike', suspension: 'spring', s1Fair: 1,
           finArch: 'straight', empennage: 'conv', scheme: 'sweep', base: 0xefe6cf, trim: 0xc96f2a },
    // the wing 0.30 m aft (2026-09-06, the flight-test pass): margin -2.6 %
    // as drawn (the E-811 is light for the nose it sits in), and the circuit
    // arrived at 5.1 m/s of sink; at wgDx -0.30 the margin is 10.9 % and the
    // sink 1.05 (circuit 227 s, the card held 39.5 of 39.0 at 150 m)
    over: { cage: Object.assign({}, PLAN_TAPER, { wgDx: -0.30 }),
            spec: { fuel: { litres: 0 } } } },
  // 2026-09-04: LIVE — the stab rides the fin tip (G173's seat); the
  // retraction it once asked for stays declared and is not asked for
  { key: 'ttail', kind: 'fiction', name: 'T-tail tourer', note: 'stab on the fin tip, low ' +
      'cantilever wing, half bubble',
    sel: { class: 'n23', role: 'touring', seatLayout: 1, paxCount: 1,
           canopy: 'bubble', mirror: 0, intCons: 3, boomStyle: 0, section: 3,
           wgPos: 2, wgBrace: 1, wgTip: 1, wgFlapType: 1,
           engFamily: 'flat', engModel: 'lycoming IO-360', engMount: 'nose',
           gearLayout: 'trike', suspension: 'spring',
           s1Fair: 1, finArch: 'swept', empennage: 't', scheme: 'sweep',
           base: 0xefe6cf, trim: 0x1b3a5c },
    over: { cage: PLAN_TAPER } },
  { key: 'vtail', kind: 'fiction', name: 'V-tail tourer', note: 'two canted panels, no fin — ' +
      'ruddervators',
    sel: { class: 'n23', role: 'touring', canopy: 'bubble', mirror: 0,
           wgPos: 2, wgBrace: 1, engFamily: 'flat',
           engModel: 'lycoming IO-360', gearLayout: 'trike',
           finArch: 'straight', empennage: 'v' } },
  // 2026-09-04 (the user): "a more-than-ultra-light, basically a suspended
  // cabin, bare metal tubes, and the engine mounted on top of the wing.
  // Maybe even a swept wing. I'm thinking of the Whittaker MW5/6" — an
  // assembly of wing + rod + engine with a suspended nacelle: the open
  // frame (no covering, the truss in the wind), a strut-braced high wing
  // with a little sweep, the two-stroke on a pylon over the centre section
  // pushing, a rod boom, a trike.
  { key: 'mw5', kind: 'recreation', name: 'Whittaker-alike', note: 'open-frame nacelle, engine ' +
      'over a swept high wing, rod boom',
    sel: { class: 'ul1', role: 'trainer', seatLayout: 0, paxCount: 0,
           canopy: 'screen', mirror: 0, intCons: 1, covering: 'open',
           boomStyle: 1, section: 0,
           wgPos: 0, wgBrace: 0, wgTip: 0, wgFlapType: 0,
           // PERF STUDY chantier 0 (2026-09-15): the MW5's engine is the
           // 503 (a row since G195), not the 582 the card flew
           engFamily: 'inline', engModel: 'rotax 503', engMount: 'wingTop',
           gearLayout: 'trike', suspension: 'spring', s1Fair: 0,
           finArch: 'straight', empennage: 'conv', scheme: 'bare' },
    // (the sweep is the tip's own station since G140 — wgTipX walks the tip aft)
    // THE PYLON AT 0.15 m (2026-09-06, the flight-test pass): the 582 on a
    // 0.32 m pylon over a high wing pushes the nose DOWN, and a tricycle
    // rolls on a fixed elevator (41_test_pilot ROLL: rotateTD is the
    // taildragger's alone) until the wing floats it off — measured 76 s and
    // 35 m/s on three wheels against the sheet's 123 m run; the same 582 on
    // the ultralight's nose lifts at 12 s. At 0.15 m the roll is 32 s, at
    // 0.05 m 27 s; the engine stays over the wing. The rest is the trike's
    // rotation, which is the pilot's and is flagged, not the card's.
    // PERF STUDY chantier 0: the MW5's wing is sailcloth over aluminium
    // tubes - the wing's own construction row (2 = steel tube + fabric,
    // cover 0.42 kg/m2), not the ply D-box the wood default billed (0.80)
    over: { cage: Object.assign({}, PLAN_RECT, { wgTipX: 0.30, engPylonH: 0.15,
                                                  wgCons: 2 }),
            // day VFR, no battery: the trainer role seeds 'basic' over the
            // class's 'minimal', and a 503 microlight has neither starter
            // nor alternator (17 kg of electrics on a 160 kg aeroplane)
            spec: { systems: { fit: 'minimal' } } } },
  // ...and "the Archaeopteryx is probably one of the strangest designs out
  // there. Rod almost directly on the high wing, a suspended cabin with aero
  // nose, and an electric engine in pusher config, at the bottom" — the pod
  // keeps its skin and its full canopy, the aero nose follows from the
  // mount, the rod rides high on the bulkhead and the electric pusher hangs
  // LOW on the bulkhead's back (engY down).
  // THE PROPORTIONS, TO THE MAKER'S THREE-VIEW (2026-11-10, the user: "get the proportions all right on the
  // archaeopteryx existing card, so I have a reasonable starting point"): the 'Class 2 Hang Glider, 2005' drawing,
  // traced and matched with tools/ref_match/blueprint.py (refs/archaeopteryx_bp.json; REF_MATCH.md section 12). The
  // wing (cantilever, 13.4 m to the winglets' tops, the trailing edge straight and the taper on the leading edge - a
  // crank for the drawing's curve -, winglets; LE 1.08 m behind the nose), the rod (0.22 m, at the wing, to the aft
  // bulkhead) and the tail (the stab 2.66 m on the rod at the fin's foot, the fin's outline by fit_tail.js, no dorsal)
  // are the drawing's: IoU plan 0.90, front 0.55. The cabin is the Chinook's (below): the user shapes it from here.
  // The aft bulkhead about mid-chord (the user: "you don't see it really well on your drawing, but it's sitting at the
  // middle of the wing"). Left as it was: the E-811 and its fuel (the study's chantier, futureDesigns/archaeopteryx/
  // STUDY.md). The gear: one sunk bicycle wheel, a faired nose skid and wingtip skids (CONFIG_STUDY.md stage 1); the rod
  // in the wing's hub (stage 2). Not flown since (stage 4 rebuilds and flies it).
  { key: 'archaeopteryx', kind: 'recreation', name: 'Archaeopteryx-alike', note: 'suspended pod, ' +
      'rod on the wing, electric pusher low on the bulkhead',
    sel: { class: 'ul1', role: 'glider', seatLayout: 0, paxCount: 0,
           // (WEIGHT STUDY L4: the soft shell - poles + ripstop, GEN_MATERIALS.softShell; the mast, the keel tubes and
           // the hub's box hard (carbon), the rod named carbon below: the pod 25.0 -> 4.5 kg)
           canopy: 'screen', mirror: 0, intCons: 6, covering: 'skin',
           boomStyle: 1, section: 3,
           wgPos: 0, wgBrace: 1, wgTip: 5, wgFlapType: 1,
           // (L7 OF THE WEIGHT PATH, 12 Nov: the real drive - the e-PPG 12 kW direct drive, 7 kg, the real one's ~10.5 kW;
           // it was the Velis's 57.6 kW, 30 kg E-811)
           engFamily: 'electric', engModel: 'e-PPG 12 kW', engMount: 'pusher',
           gearLayout: 'mono', suspension: 'spring', s1Fair: 0,
           finArch: 'tall', empennage: 'conv', scheme: 'trim', base: 0xefe6cf, trim: 0xc96f2a },
    over: { cage: { rodY: 0.8129, rodD: 0.27, boomLen: 4.326,
                    // THE REPROJECTION (12 Nov, the user: "time for a reprojection on the blueprints ... the rod's diameter
                    // is a little high ... get the waist up ... our cabin is not long enough ... the angle of the cabin is
                    // much more than ours ... ensure that we have the pillar where it should be ... really at the back of the
                    // wing"; tools/ref_match/blueprint.py on refs/archaeopteryx_bp, our parts drawn over the drawing): the rod
                    // 0.20 m (rodD 0.30 -> 0.27; rodY the hump's refit); the waist up (waistY -0.4 -> -0.2: the side window's
                    // sill 0.38 m over the keel, the drawing's ~0.35); more nose and a longer windscreen run (noseLen 0.38 ->
                    // 0.61, wsRun 1.28 -> 1.75: the window's front edge from 0.61 m aft of the nose at its sill to 1.71 at
                    // the wing, the drawing's 0.57 / 1.72 - 31 deg, it was 42); the cabin's aft frame at 2.07 m (pilotLen
                    // 0.52; the drawing's window ends at 2.07); the wing put back on the drawing (wgDx 0.5: LE 1.08, TE 2.26);
                    // the mast at the back of the wing (hangAt 0.86: 2.00 - 2.21 m), the cabin's aft frame on it; the aft
                    // section to 2.97 m (aeroAftLen 1.0; the drawing's aft face 3.0), the shaft 0.41 (the prop just past its
                    // tip); the tail where it was (boomLen 4.46). IoU side 0.805 -> 0.831, plan 0.902 -> 0.908, the length
                    // 6.01 as the drawing's. THE CG goes aft with the cabin: 73 % of the root chord, the static margin -14 %
                    // - the masses' chantier (stage 4: the 54 kg, the battery beside the pilot) brings it forward
                    // THE HUB (the study's stage 2, 11 Nov): the rod slots into the wing's centre section, the top skin
                    // raised over it in a Gaussian hump, the rod's crown at the wing's highest point - rodY is the hump's
                    // own fit on this wing (_cage_wing.js hubHump), a ring with screws where the rod leaves the TE
                    rodHub: 1,
                    // THE FOOT-LAUNCH D-TUBE WING (12 Nov, the user: "I'm definitely okay to change the wing of the
                    // Archaeopteryx, but I want to keep track of the path"; WEIGHT_STUDY.md THE PATH): the Wing structure
                    // tile's 9th option - the wing 47.9 -> 34.7 kg, the empty 169.1 -> 155.0 kg, certified (built for 250 kg)
                    wgCons: 8,
                    // (WEIGHT STUDY L4: the rod's own row named - carbon, as it was - so the soft shell is the pod's alone)
                    rodMat: 1,
                    // (WEIGHT STUDY, the user 13 Nov: no dashboard - the three gauges in glider size, 57 mm, on a small pod)
                    intDash: 0, instPod: 1,
                    // (A0 for the user, 13 Nov: the tow hook, the Archaeopteryx first - a CG release ahead of the wheel: the
                    //  auto-tow behind the car and the winch)
                    towHook: 2,
                    // THE DRIVE (the user, 10-11 Nov: the engine "right in the back of the pilot at the bottom", on the aft
                    // bulkhead - "the pillar is where the aft bulkhead is where the engine is"): the pusher on the
                    // bulkhead, no cowl; a shaft aft (cw_noseOff) to the small prop just past the aft pod's tip, its
                    // disc 0.24 m off the ground and ~0.19 m under the rod (engY)
                    cw_propD: 0.95, cowlOn: 0,     // (engY, cw_noseOff: A SMALL ENGINE, below)
                    // THE DRIVE PARED DOWN (12 Nov, the user: "limit the engine mount to the minimum ... the nose cone
                    // slimmer, the prop blades with a lower chord and the whole assembly in carbon fiber, including the
                    // shaft"): the mount at the engine bench's least (stand-off 0.4 of the case, tubes x0.5, no diagonals);
                    // the cone 6 cm in radius (10.1), the blades 0.10 / 0.035 m of chord (0.165 / 0.05); blades, cone and
                    // shaft carbon / epoxy (the cone and its shaft are one part, worn as the blades: spinMat 0)
                    eng_mountGap: 0.4, eng_mountR: 0.5, eng_mountX: 0,
                    // ...AND NO MOUNT AT ALL (12 Nov, the user: "on the real thing it really bolts into it, so we don't even
                    // have the support there"): the engine bolted on the mast's back face; the thrust line midway between
                    // the ground and the rod's underside (engY -0.38 -> -0.318: 0.60 m either way), so a bigger prop
                    // ("a slightly bigger propeller"): 0.75 -> 0.95 m, 12 cm clear of the rod and of the ground
                    eng_mount: 0,
                    cw_material: 3, spinMat: 0,     // (the cone and the chords: A SMALL ENGINE, below)
                    // A SMALL ENGINE, A SMALL PROP (12 Nov, the user: "the rod is much smaller. The nose cone is much smaller,
                    // it's actually not even a cone ... the chord of the blades is even smaller. This is really a small
                    // engine ... adapt the length so that there is no clipping ... move it up a notch ... Make all the nose
                    // cones and the blades and everything thinner"): the cone at the row's least and short and round - a
                    // hub, not a cone (cw_spinR 0.04, cw_spinLen 0.25 -> 0.07, cw_spinRound 1) - and the shaft it grows
                    // back to the engine with it (its radius is a third of the cone's: 20 -> 14 mm); the blades narrower and
                    // thinner (chord 0.07 / 0.03, t/c 0.12 / 0.06, the shank 45 -> 20 mm, the cuff 0.10); the thrust line
                    // up a notch (engY -0.343 -> -0.29, ~4 cm); the shaft 0.41 -> 0.50 m so the blades, now further
                    // forward on the short hub, clear the aft pod's tip (0.46 still cut it: the join's own check)
                    engY: -0.29, cw_noseOff: 0.58, cw_spinR: 0.04, cw_spinLen: 0.07, cw_spinRound: 1, cw_bladeStation: 0.45,
                    cw_rootChord: 0.07, cw_tipChord: 0.03, cw_thickRoot: 0.12, cw_thickTip: 0.06, cw_shankR: 0.02, cw_cuff: 0.1,
                    // THE AFT POD: THE AERO AFT OVER THE PUSHER (11 Nov, the user: "try again with the aero aft instead of
                    // the cowl ... the real thing is straight tapers; the cowl looks odd and bulby"). aeroAftOver is a row
                    // of this branch (_cage_gen.js, _cage_cowl.js): the aero aft drawn over a pusher's bulkhead, the engine
                    // staying on it; a page without the row draws no aft pod. The blade, 0.89 m (to ~2.99 m behind the
                    // nose; the plans' aft face 2.95), continuous skin from the pillar (no gap): its width tapers straight
                    // to a 4 cm edge (aeroAftTip 0.85 - 0.5 bows in, 1.0 sags), its tip 0.75 of the height raised to the rod
                    // (aeroAftDroop -0.2): the bottom line climbs 0.25 m to the tip, near straight (the fin shape climbs
                    // dead straight, but from the pillar and 0.5 m: too steep)
                    aeroAftOver: 1, aeroAftOn: 1, aeroAftShape: 1, aeroAftLen: 1.0, aeroAftTip: 0.85, aeroAftEdge: 0.75,
                    aeroAftDroop: -0.2,
                    // THE HANGING NACELLE (the study's stage 3; the user's photo of the real one, 11 Nov: the cabin, then the
                    // aft section with "the pillar and the wheel ... at the back of the cabin pillar"): one mast from the hub
                    // down to the keel inside the aft section, at 0.85 of the root chord (its middle ~1.79 m behind the nose,
                    // about the CG; 0.30 of the chord, 0.36 m), the wheel hung from its foot, the pusher on its back face.
                    // The cabin slides free of it: pulled 0.30 m forward (pilotLen 1.05 -> 0.75, the rod as much longer,
                    // boomLen 4.63 -> 4.93, the aft section 1.2 -> 1.5 so its tip stays where it was)
                    // (12 Nov, the user: "make the main pillar 40% less wide": 0.30 -> 0.18 of the chord, 0.21 m)
                    // (SUPERSEDED by THE REPROJECTION above: the mast at the back of the wing, as drawn - what follows was the
                    // first placement) ON THE CG (12 Nov, the user: "compute the CG already and put the pillar just on the CG ... to get the
                    // engine a little further forward"): the mast's middle on the loaded CG (genShakedown, 1.38 m behind the
                    // nose, 0.50 of the root chord; it was 1.79) - the cabin brought forward with it to its least, the
                    // Chinook's own (pilotLen 0.42), the rod as much longer (boomLen 5.26), the aft section 1.33 m (its
                    // tip 7 cm ahead of the prop); the cabin's aft pillar bolts onto the mast's front (its depth of
                    // overlap). The static margin -4 % -> +11 %. The wheel 6 cm aft of the mast's middle (s1AxZ, under its
                    // chord): at the CG exactly it rocked back onto the tail post; 6 cm aft it parks on the nose skid
                    // the keel as the real one's (12 Nov, the user: "it's actually 2 of them and the pilot fits between, mounted
                    // at the level of the bottom of the pilot window"): twin carbon tubes at the sill, nose to mast
                    hangKeels: 2,
                    hangOn: 1, hangAt: 0.80, hangLen: 0.18,
                    // THE WING 20 cm AFT (8 Dec, the user via A0, asks/TOW-archaeopteryx-margin.md option A: wgDx 0.50 -> 0.30): the
                    // CG sat behind the neutral point (static margin -8.4 %), so GATE TOW's glider circuit was never flown round;
                    // at 0.30 the margin is +4.7 % (CG 1.324, MAC LE 0.825), no weight added. The wing sits 20 cm off the drawing
                    // (LE 1.28 at the root); the mast rides the root chord (hangAt), so it follows the wing. THE MAST RE-FITTED UNDER IT
                    // (9 Dec, GATE ULTRALIGHT C): at hangAt 0.86 the mast met the pod 20 cm aft of where it stood (1.74-1.96 m) and a drop
                    // at the limit sink (0.22 m) broke 4 of the pod's soft-shell members over its opening (master 0); at 0.80 (1.67-1.88 m)
                    // none break (0.75 and 0.69 none too), the mast still at the back of the wing (71-89 % of the root chord).
                    // the wing: LE 1.08 / TE 2.30 behind the nose at the root, chord 1.19 -> 1.09 at the crank -> 0.56
                    wgSpan: 13.0, wgChord: 1.19, wgCrankAt: 0.48, wgCrankChord: 1.09, wgCrankX: 0.08,
                    wgChordTip: 0.56, wgTipX: 0.52, wgDihedral: 1, wgDihedralOut: 1, wgDx: 0.3,
                    // THE CABIN IS THE CHINOOK'S (the user, 10 Nov: "take the setting of the Birdman Chinook for the
                    // cabin only ... the architecture, and in particular the very low waistline ... a pax out; you
                    // are not allowed to modify how it looks, you are just allowed to scale it"): the shape rows of
                    // builds/chinook_2026-09-21_corrected.json verbatim (its planeScale is this card's 0.745 and its
                    // pod is this one's size, 0.72 x 1.14 m: no scaling), the pax bay off (sel paxCount 0); the
                    // covering and the material stay this card's.
                    halfW: 0.48, roofHalfW: 0.195, keelY: -0.576, floorY: -0.446, ceilInset: 0.2, waistY: -0.2,
                    bandH: 0.052, ringPullIn: 0, wsRun: 1.75, wsBaseBow: 0.48, wsCeilBow: 0.115, wsBaseLift: 0,
                    noseLen: 0.61, noseW: 0.8, noseH: 0.06, noseCrown: 0, noseDroop: 0.15,
                    topRound: 0, topAngCeil: 52, crSill: 3, crCeil: 3, crFrontCap: 0.65, crKeel: 3, crSillNose: 3,
                    cowlLoops: 2,
                    // no taper section (11 Nov, the user: "remove the taper section"): the rod straight off the aft pillar
                    taperOn: 0,
                    // doorless, as the Chinook (11 Nov, the user: "the window joint is drawing wrong, as a staircase
                    // across the window" - the door's front edge, cut along the lattice where it crossed the long
                    // raked windscreen run)
                    doorOn: 0,
                    // THE STANCE (11 Nov, the user: "the main wheels on the back pillar as far back as you can, and the
                    // front wheel almost at the tip ... as little as you can ... if not, we just push the back pillar
                    // back a little bit until it stands"): the mains on the aft pillar, the nose wheel 0.2 m behind the
                    // tip, both at the row's 0.05 m minimum; the pillar pushed 0.47 m aft (pilotLen 0.42 -> 1.05) with
                    // the wing and the tail held where they were (boomLen). THEN (the
                    // user: "it really looks toyish"): the wheels a little bigger (0.13 / 0.10 m), the mains' anchor
                    // on the pillar kept and the wheels 0.2 m aft of it, the legs as short as the pod floor allows
                    // (0.15 m clear; a 45-deg leg from that anchor would put the axle above the floor): ~19 deg from
                    // vertical, level. Measured: the mains 2.23 m behind the nose, the CG empty 1.93, loaded 1.77
                    // ...AND WITH THE ENGINE ON THE BULKHEAD the mains 0.2 m further back: 0.40 m aft of the anchor (the
                    // user's 45 deg max), angled legs
                    // THE SECTION STRAIGHT TO THE PILLAR (11 Nov, the user: "a little thing that is going downwards just
                    // aft of the cabin ... the section should remain straight"): with no taper section the aft rows act
                    // at the pillar, and the original card's aftKeelY (-0.765) / aftRoofY (0.78) stood off the Chinook
                    // cabin's keelY / roofY - the last ring dipped 4 cm. Equal now
                    aftKeelY: -0.576, aftRoofY: 0.815,
                    // THE CABIN 10 CM LESS DEEP (12 Nov, the user: "our cabin is still a little too high, let's chop off 10
                    // cm out of it, to match the drawing"): its bottom up 0.10 m (keelY, floorY, aftKeelY and the windscreen
                    // frame's bottom frWinBotY up 0.134), the nose a touch more droop (noseDroop 0.08 -> 0.15: its tip on the
                    // drawing's), the wing, the rod and the window's sill where the drawing has them; the bottom now on the
                    // drawing's from 0.75 to 2.25 m (side IoU 0.832 -> 0.847). The wheel and the skid rise with it
                    frWinBotY: -0.538,
                    // ...THEN ON ONE WHEEL (the study's stage 1, 11 Nov, the user's photo of the real one: "for gliders,
                    // we need to allow super light wheels ... sunk wheels"): the Undercarriage tile's Monowheel - the main
                    // on the centreline under the mast (below), a bicycle wheel (whProfile 3, 0.20 m) half sunk
                    // through a square cut in the skin (s1Sink), the nose unit a skid 0.45 m behind the nose faired as the
                    // nose grown down (s2Fair) - its shoe level with the wheel's contact (12 Nov, the user: "the skid so
                    // it's at the same level as the wheel": s2_twLegDrop 0.09 -> 0, within 7 mm), a skid under each wingtip
                    // (wgTipSkid)
                    pilotLen: 0.52, s1Z: 1.13, s1X: 0, s1AxZ: -0.06, s1R: 0.2, s1Drop: 0.05, s1Root: 1, s1Sink: 0.45, s1Ul: 1,   /* (WEIGHT STUDY L6: the ultralight monowheel) */
                    whProfile: 3,
                    s2Leg: 3, s2Nose: 1, s2Z: 0.45, s2Steer: 4, s2Fair: 1, s2R: 0.10, s2Drop: 0.05, s2_twLegDrop: 0.055,
                    wgTipSkid: 1,
                    // the tail: the stab's size and station, the fin's outline (fit_tail.js), no dorsal fillet
                    stSpan: 0.98, stChord: 0.44, stChordTip: 1.35, stZ: 0.262,
                    finDorsal: 0, finDorsalTube: 0,
                    finHeight: 1.25, finChord: 1.05, finChordTip: 0.7, finSweep: 0, finHinge: 0.29,
                    finTipZ: 0, finTipY: -0.3, finAftZ: -0.12, finAftY: -0.275, finBaseZ: 0, finBaseY: 0.2,
                    // THE CONTROL SURFACES ON THE DRAWING (12 Nov, the user: "the fin-rudder proportion is still a little
                    // off, and the length of the beam too, as I assume it stop at the rudder leading edge ... the rudder to
                    // go below, covering the boom's height ... matching the control surfaces is not [optional]"): the rod
                    // ends on the hinge (boomLen 4.46 -> 4.326, its end 5.57 m from the nose, the drawing's 5.57), the fin
                    // slid aft on it (finZ, the fin's station row - master's DRAFTING TABLE; this branch's finShiftZ merged into it) with its leading edge upright (finSweep 0: 5.24 vs 5.25), the
                    // hinge vertical (finHinge 0.29, finAftZ: 5.57 / 5.57), the trailing edge 5.99 / 5.92 (drawing 6.00 /
                    // 5.94), the rudder down over the rod's height (finRudBelow, the new row: its foot 0.21 m under the
                    // rod's top, the drawing's 0.20); the stab unswept (stSweep 0) at the drawing's station (stZ, stTipZ,
                    // stChordTip), then on the PLAN (the user: "also fix the stab shape pls, so it matches well"): the root chord
                    // 0.47 -> 0.44 and the stab swept 2 deg forward so the trailing edge comes forward to the tip as drawn -
                    // LE 4.93 -> 5.06 (drawing 4.93 -> 5.07), TE 5.54 -> 5.53 (5.55 -> 5.53), the elevator 0.10 m deep (stHinge)
                    // the rudder's foot raked up to its trailing edge as drawn, a crisp corner (finBaseY 0.05 -> 0.2,
                    // finSharpBase), within a pixel of the drawing's diagonal
                    finZ: -0.134, finRudBelow: 1, stSweep: -2, stTipZ: -0.12, stHinge: 0.15, finSharpBase: 3,
                    // THE PILOT LAID BACK, THE BELLY FLATTER, THE WING'S SURFACES, NO LIGHTS (12 Nov, the user: "the bottom of
                    // our fuselage is still too rounded ... the pilot barely fits ... You may choose another one, like a
                    // sports recline ... a much bigger recline ... put the feet much further forward ... into the nose";
                    // "the flaps, which are, I think, acting as aero brakes ... from the center section to half of the
                    // wing ... the rest is for the ailerons"; "You can remove the lights in the wings. That thing probably
                    // has no electrics"): the belly flatter (botRound 1 -> 0.3); the aerobatic recline seat (seatType 7)
                    // laid back 42 deg on the floor (seatRake, seatH 0), slid forward (seatZ 0.205 -> 0.32) with the
                    // pedals 1.0 m off its back (pedalZ, pedalH 0.25): the feet in the nose, the head clear of the roof.
                    // Past ~1.3 m from the cockpit's aft ring the nose's floor falls away and the feet stand through the
                    // skin, so that is where they stop. Plain flaps from the centre section to mid-span (wgFlapType 1 - the
                    // garage has no airbrake flap: a GARAGE GAP, REF_MATCH section 7), the ailerons the rest (0.54 / 0.55 meet);
                    // the lights off (lightOn 0); the windows' joint thin (rimW 0.012 -> 0.008: under ~6 mm the bead draws dotted)
                    botRound: 0.3, seatType: 11, seatRake: 42, seatTilt: 3, seatH: 0, seatZ: 0.32, pedalZ: 1.0, pedalH: 0.25,
                    // L3 OF THE WEIGHT PATH - THE FIXED ITEMS (12 Nov, the user: "we have already very light seats ... the
                    // controls ... should be fitted in the tubes ... no central levers. There should be no dashboard ...
                    // an even lighter glazing option, like soft glazing"; WEIGHT_STUDY.md THE PATH): the reclined tub
                    // (seatType 11, 3.0 kg, the aerobatic recline's 6.0), the soft film glazing (glazeMat 3, 0.7 kg/m2),
                    // the light control runs (ctlRuns 1: push-pull carbon rods and Dyneema, 0.15 kg/m of reach), the stick
                    // at the side, on the right keel tube (ctlStick 2, stickX 0.1 inboard: at its default the side
                    // stick's console stood through this narrow pod's skin) and three instruments (spec.systems.items:
                    // airspeed, altimeter, vario). The DASHBOARD STAYS (0.2 kg): without it the instruments float in the
                    // air - a GARAGE GAP, an instrument mount with no dashboard (the real one's varios on the shoulders)
                    glazeMat: 3, ctlRuns: 1, ctlStick: 2, stickX: 0.1,   // (and seatType 11, above)
                    wgFlapType: 1, wgFlapSpan: 0.54, wgAilOn: 1, wgAilSpan: 0.55, lightOn: 0, rimW: 0.008,
                    // THE TWO AFT WINDOWS (12 Nov, the user with a photo of the real aeroplane: "draw these 2 little windows
                    // at the back, with their subtleties (the bottom one has an angle)"): two drawn windows (4b) side by side
                    // on the aft section under the rod, between the pilot's window and the engine's face - the upper a
                    // free quad (its corners placed in the side view, so they land as drawn on the tapering skin), the
                    // lower the same with the new fifth corner (win2Q5On, THE KINK): its bottom edge level aft, then
                    // rising forward from 65 % of its length as on the photo; the proportions read off the photo
                    paxWinN: 1, paxWinShape: 2, paxWinZ: 1.56, paxWinPitch: 0.5, paxWinY: 0.52, paxWinW: 1.06, paxWinH: 0.26,
                    paxWinR: 0.02, paxWinQ1Z: 2.089, paxWinQ1Y: 0.647, paxWinQ2Z: 1.033, paxWinQ2Y: 0.647,
                    paxWinQ3Z: 1.033, paxWinQ3Y: 0.392, paxWinQ4Z: 2.089, paxWinQ4Y: 0.392,
                    // (the merge with master's fifth corner, FIT-PROCEDURE: master's Q5 sits between Q4 and Q1, so the
                    // same pentagon is written round from its top-aft corner - Q1 top-aft, Q2 bottom-aft, Q3 the kink,
                    // Q4 bottom-fwd, Q5 top-fwd: the outline and its winding unchanged)
                    win2N: 1, win2Shape: 2, win2Z: 1.56, win2Pitch: 0.5, win2Y: 0.24, win2W: 1.08, win2H: 0.23, win2R: 0.02,
                    win2Q1Z: 1.021, win2Q1Y: 0.345, win2Q2Z: 1.021, win2Q2Y: 0.125, win2Q3Z: 1.398, win2Q3Y: 0.116,
                    win2Q4Z: 2.102, win2Q4Y: 0.212, win2Q5On: 1, win2Q5Z: 2.102, win2Q5Y: 0.345,
                    finMidY: 0, finUY: -0.4, finLEZ: -0.65, finLEY: -0.09, finShoulderZ: 0,
                    finShoulderY: 0, finTopY: 0, finTERoot: -0.055, finTEU: -0.075, finTEMid: 0.01,
                    finSharpShoulder: 0, finSharpTip: 3, finSharpLE: 3, finSharpAft: 3,
                    // THE FIN SQUARED (12 Nov, the user, drawing it in red: "fix the inelegant shape up top of the fin. Make
                    // everything perfectly straight over there"): the shoulder straight under the tip on the mid row
                    // (finShoulderZ / Y 0, finTipZ 0, finMidY 0), the top flat (finTopY 0), its corners crisp - the leading
                    // edge straight within 2 mm from the root to the tip, the trim's line level across fin and rudder
                    },
            // THE LIVERY (12 Nov, the user: "do a little nice livery"; then "keep it white ... I can't really judge the
            // volumes ... get rid of the livery. You may keep the registration"): the real aeroplane's gloss white
            // overall, no cheat line, the registration in navy low on the nose's flank, clear of
            // the windows' and the cheat line's lines (on the fin it fought the hinge: 12 Nov, the user: "messy where it is")
            // L7 OF THE WEIGHT PATH (12 Nov, the user: "Let's go next weight level. You might also save on engine mount"):
            // the e-PPG 12 kW (sel) on a 2 kWh NMC pack under the floor (the real one's ~2 kWh; the nose bay holds 1.2),
            // no fuel - the card's avgas nose tank under an electric motor was a stage-1 leftover; the shaft 0.50 ->
            // 0.58 m (the shorter case brought the blades into the aft pod). And the motor BOLTED ON THE MAST in the frame
            // (61_gen_frame: a hanging nacelle's pusher ties to the mast's back face, no 4130 bearers billed: -3.6 kg)
            spec: { fuel: { litres: 0 },
                    // THE PACKS WHERE THE REAL ONES ARE (15 Nov, the user: "at the level of the thighs of the pilot"; then
                    // the photos: TWO packs standing on the cabin's side walls, left and right of the pilot's legs, below the
                    // sill, forward of the seat). It had no station (L7: 'under the floor', settled by the bay at 1.18 m, 0.13 m
                    // AFT of the seat); now the cabin bay, one 1 kWh pack a side at 0.85 m aft of the datum (the photo's
                    // box: ~0.71-1.14 m against the nose and the wheel, ~0.3 m ahead of the hip), mid-wall (lv 0.35: floor
                    // to sill). A real figure, not a re-tune
                    energy: { kind: 'battery', cell: 'nmc', vessels: [{ bay: 'cabin', capacity: 1, along: 0.85, lv: 0.35 },
                                                                      { bay: 'cabin', capacity: 1, along: 0.85, lv: 0.35 }] },
                    // THE NOSE WATER TANK (the user, 15 Nov: "add 5 kg weight ballast in nose", then "remove the ballast
                    // option and replace with the tanks, including for the archaeopteryx"): 5 L of water in the very nose,
                    // full - standing for the rescue parachute and the kit stowed there, which nothing else bills - and
                    // the pilot can dump it (GEN_RULES.water: the outlet straight down, the valve, the shower). The nose bay
                    // (this pod's datum, x 0, is the panel's ring; the nose cone runs to -0.43): a long slim cylinder
                    // 0.52 x 0.115 x 0.12 m centred 0.06 m ahead of it - the pod's nose is tight, the layer reads it 1 mm
                    // into the nose's shoulder (a cubic 5 L tank 17-47 mm; a slimmer one fits and holds 4 L)
                    water: { vessels: [{ bay: 'nose', capacity: 5, fill: 1, along: -0.06, lv: 0.3, form: 'cyl', dims: { L: 0.52, W: 0.115, H: 0.12 } }] },
                    systems: { fit: 'minimal', items: ['asi', 'alt', 'vsi'] },   // (L3: airspeed, altimeter, vario)
                    // (WEIGHT STUDY: white from the gelcoat and the cloth - no paint, 5.1 -> 0 kg; the registration is vinyl)
                    paint: { job: 'self', sweep: 0, base: 0xf3f4f1, trim: 0x17325e },
                    finish: { decals: {
                      regTarget: 0, regMode: 0, regL: 0.95, regC: -0.30, regH: 0.12 },
                      sections: { ...BODY_PAINT(0xf3f4f1), wingSkin: { tint: 0xf3f4f1 }, finSkin: { tint: 0xf3f4f1 },
                                  stabSkin: { tint: 0xf3f4f1 }, boomTube: { tint: 0xf3f4f1 }, boomSkin: { tint: 0xf3f4f1 } } },
                    meta: { reg: 'HB-WXA' } } } },
  // THE LS4-ALIKE (the user 13-15 Nov: the LS4 from the motorglider - the sailplane preset's pod, engineless, the
  // LS4's wing and tail fitted to the factory sheet 1U-87 and the 0-4 m three-view (tools/ref_match/refs/ls4/), the
  // retracting ultralight monowheel, the wingtip skids, the clear canopy; then: the wing at 15 % (the LS4's thin-section
  // Wortmann mod., the FX 67-K-150's thickness), 170 L of water in the wings (2 x 85 L, the LS4-a / -b's bags) dumped by
  // 20 mm outlets in ~3.4 min, the CG tow release, the sailplane category (+5.3 g, CS-22), Schempp-Hirth airbrakes
  // (0.30-0.46 of the semispan, 0.2 c plates). The card is the motorglider's tiles and the rows the build
  // builds/ls4_2026-11-13.json differs by (the fit's own record: born_ls4.js + prototype_cage.json + the later rows).
  // Open: the mass (204 kg empty against the LS4-b's 238), the drag (L/D ~17 here: the drag study)
  { key: 'ls4', kind: 'recreation', name: 'LS4-alike', note: 'Standard Class sailplane, 15 m, ' +
      'water ballast, airbrakes, retracting monowheel',
    sel: {class: "sail",role: "glider",seatLayout: 0,paxCount: 0,canopy: "bubble",mirror: 1,intCons: 5,boomStyle: 0,section: 3,wgPos: 1,wgBrace: 1,wgTip: 2,wgFlapType: 0,engFamily: "electric",engModel: "pipistrel E-811",engMount: "nose",gearLayout: "tail",suspension: "spring",s1Fair: 1,empennage: "t",scheme: "trim",base: 15722191,trim: 1784412},
    over: { cage: {
                    planeScale: 0.595, boomLen: 6.14, cabPillarW: 0.085, paxPillarW: 0.115, pillarW: 0.085,
                    halfW: 0.43, roofHalfW: 0.41, roofY: 0.625, keelY: -0.74, ceilInset: 0.2, waistY: -0.05,
                    bandH: 0.084, aftRoofY: 0.47, aftKeelY: -0.635, tailRoofY: 0.18, tailKeelY: 0.08, ringPullIn: 0,
                    apilW: 1.12, noseLen: 0.97, noseW: 0.9, pfW: 1.21, topComp: 1.15, bubble: 0, crFrontCap: 0,
                    crNoseCap: 0, botRound: 0.36, cowlEase: 0.53, cowlBulge: 0.975, noseFinish: 1, aeroNose: 1,
                    aeroLen: 1, aeroDroop: 0, aeroTipW: 0.08, aeroTipH: 0.08, boomMidPinch: 0.75, bubH: 0.9,
                    bubAt: 0.55, canLoops: 3, bubH2: 0.56, bubAt2: 0.18, bubH3: 0.5, bubAt3: 0.78, noseTip: 0.98,
                    aftNoseTip: 0.21, noseJointOn: 0, aftRingWinW: 0.08, aftRingScrW: -0.03, aftRingCowl1W: 0,
                    aftRingCowl2W: 0, aftPilotLen: 0.42, aftWsRun: 0.95, aftNoseLen: 0.75, aftNoseW: 0.98,
                    aftNoseH: 1.2, aftDroop: -0.005, aftNoseCrown: 0.585, aftCowlEase: 0.03, aftCowlBulge: 0.985,
                    aftWsBaseLift: 0.255, aftWsTopOff: 0.081824, aftWsBaseBow: 0.45, aftWsCeilBow: 0.3,
                    aftCowlLoops: 2, aftRingNoseTop: 0.285, aftRingNoseBot: -0.14, frNoseTopY: -0.39999999999999997,
                    frWinBotY: -0.68329950868154, frPostWaistW: 0.545, frPostBotW: 0.545, frCabWaistW: 0.545,
                    frCabBotW: 0.545, rimW: 0.01, doorSill: 0.094, dashHood: 1, canClear: 1,
                    stY: -0.06, stZ: 0.25, stSpan: 1.027, stChord: 0.59, finVentralOn: 0, finFillet: 0.04,
                    finDorsal: 0, finTipZ: 0.25, finTipY: -0.3, finAftZ: 0, finAftY: -0.3, finBaseZ: 0, finBaseY: 0,
                    finMidY: -0.2, finUY: 0, finLEZ: -0.1, finShoulderZ: 0.15, finSharpBase: 3, finSharpLE: 3,
                    finHeight: 0.98, finChord: 1.12, finChordTip: 0.8, finSweep: 4, wgSpan: 15, wgChord: 0.9,
                    wgChordTip: 0.36, wgTipX: 0.09, wgCrankChord: 0.72, wgCrankX: 0.05, wgWashout: 2.1, wgThick: 15,
                    wgTipSkid: 1, wgTipSkidH: 0.06, wgCrankAt: 0.6, wgDx: -1.04, wgCons: 6, engOn: 0, cowlOn: 0,
                    s1Z: 0.6, s1X: 0, s1R: 0.155, s1Drop: 0.05, s1Fair: 0, s2Drop: 0.05, s2Fair: 0, whProfile: 3,
                    s2_twSpringLen: 0.12, s2_twSpringDrop: 0.02, s2_twLegDrop: 0, gearRetract: 1, gearRetT: 3,
                    gearRetAct: 2, gearFold: 0, gearFoldNose: 0, gearRetFrac: 1, gearWellCut: 0, gearDoors: 2,
                    gearLegDoor: 1, gearNacFit: 1, gearNacPod: 0, gearShort: 0, gearShortNose: 0, gearKneeDoor: 0,
                    gm1Ax: 0, gm1Ang: 90, gm2Ax: 1, gm2Ang: 0, gmTwist: 0, gn1Ax: 1, gn1Ang: 90, gn2Ax: 0, gn2Ang: 0,
                    gnTwist: 0, seatType: 11, seatH: 0, seatGap: 0.285, pedalSpread: 0.09, pilElbows: 0,
                    pilRecline: 6,
                    // THE PILOT LYING BACK (the user 16 Nov: "the pilot is still sitting a little forward. In the
                    // pictures, the head is really at the back of the canopy ... ensure that the pedals and the controls
                    // and all that stuff do not poke through"): the seat 0.44 m aft of the cabin's aft ring (the mirrored
                    // section - nothing holds it in the cabin), its back at 50 deg, the boards 25 mm up off the keel; the
                    // head in the canopy's rear third, 3 cm under the glass; the stick between the knees (aft, its pivot
                    // inside the belly), the feet on the pedals under the panel; no throttle (an engineless glider) and so
                    // the airbrakes' blue handle on the LEFT wall in the left hand; no centre console. Every crew part
                    // inside the skin (the cut and the poke check: scratchpad tools, HANDOVER 16 Nov)
                    seatZ: -0.40, seatRake: 50, floorLift: 0.025, consoleOn: 0, ctlThr: 3,
                    stickZ: -0.15, stickY: 0.02, stickLen: 0.33, pedalZ: 1.03, pedalH: 0.15,
                    // THE INSTRUMENT POD (the user 16 Nov: "The dash in the real plane really protrudes ... maybe 40,
                    // even 50 centimeters ... have this thing go slightly up and bulge a little"; "bring the pedals ...
                    // closer to the feet ... extend his feet a tad more"): the moulded hood 0.42 m further aft (dashBack
                    // 0.10 -> 0.70 cage, its range opened to 1.00), crowned 0.18 m, its face shallow (dashDepth 0.42 ->
                    // 0.12) so the extended legs run under it, the seat 4 cm forward again; no clash of the body with the
                    // pod (the clash check), nothing through the skin. The portable GPS finds no room for its cradle under
                    // the glass: named, not drawn (still billed)
                    dashBack: 0.70, dashCrown: 0.30, dashDepth: 0.12,
                    noseDome: 0.3, s1Sink: 0.5, finZ: -0.25, s1Ul: 0, hgHorn: 0,   /* (WS-558: a 525 kg sailplane's wheel - not the 250 kg ultralight one: its retraction is any monowheel's now) */ hgFamily: 2, towHook: 2, certCat: 2, brkHold: 4,
                    wgBrake: 1, wgBrakeAt: 0.3, wgBrakeLen: 0.16, wgBrakeH: 0.2,
                    },
            // THE KIT (the user 15 Nov: "let's try to bridge the weight gap ... More avionics, heavier batteries? Paint,
            // seat?"): a sailplane's panel - the airspeed, the altimeter, the vario, the compass - a VHF radio, a Mode-S
            // transponder (the competition glider's), a portable GPS in a cradle standing for the flight computer, the
            // glider's batteries (one lead-acid 16 Ah row, ~7 kg: two 12 V 7 Ah gel cells are ~5), a moulded seat pan with
            // its cushion and harness. No paint: the white is the gelcoat, already in the glass row's cover
            spec: { systems: { fit: 'minimal', items: ['asi', 'alt', 'vsi', 'compass'], elec: { battery: 'lead' },
                               avionics: { com: 'compact', xpdr: 'modeS', gps: 'portable' } },
                    outfit: { seats: 'basic' },
                    paint: {job: "self",sweep: 0,base: 15987953,trim: 1520222}, finish: {sections: {body: {tint: 15987953}}},
                    water: {vessels: [{bay: "wingRoot",capacity: 140,fill: 1,outletD: 0.02},{bay: "wingPanel",capacity: 30,fill: 1,outletD: 0.02}]} } } },
  // 2026-09-04 (the user): "We need a twin engine aircraft archetype, maybe
  // a couple of them. I'm thinking a luxury, small tourer, like the Diamond
  // DA62 or the Beechcraft Baron, and a larger plane (maybe our first)".
  // THE LUXURY TWIN: a low cantilever composite wing carrying an IO-360 a
  // side, four seats under a half bubble, a T-tail, spatted trike gear, a
  // 14 m span. Count and placement are one fact — the ENGINES row writes
  // the pair (engMount 3) after the mount row's nose, in row order.
  { key: 'da62', kind: 'recreation', name: 'DA62-alike', note: 'luxury twin: ' +
      'low composite wing, an engine a side, T-tail, four seats',
    sel: { class: 'n23', role: 'touring', seatLayout: 1, paxCount: 3,
           canopy: 'bubble', mirror: 0, intCons: 0, boomStyle: 0, section: 3,
           wgPos: 2, wgBrace: 1, wgTip: 1, wgFlapType: 1,
           engFamily: 'flat', engModel: 'lycoming IO-360', engMount: 'nose',
           engCount: 2, gearLayout: 'trike', suspension: 'oleo', s1Fair: 1,
           finArch: 'swept', empennage: 't', scheme: 'trim', base: 0xefe6cf, trim: 0x1b3a5c },
    over: { cage: Object.assign({}, PLAN_TAPER, { wgSpan: 14.0, wgChord: 1.55,
                                                   wgChordTip: 0.95,
                                                   // the wing 0.10 m aft (G198, the
                                                   // cgFwd half-session): with both
                                                   // engines' mass at their true CG
                                                   // (8.2 cm aft, 6.4 % MAC — the
                                                   // largest shift of any card) the
                                                   // twin was still in TURNBACK at
                                                   // 420 s; at wgDx 0.10 (SM 14.7 %)
                                                   // it completes at 279 s, sink 1.13
                                                   wgDx: 0.10 }),
            spec: { fuel: { litres: 320, tank: 'wing' },            // 86 US gal (the DA62's 76 usable + reserve)
                    finish: { decals: { m1On: 1, m1Pat: 2, m1A: 0x1b3a5c,
                                        m1B: 0xefe6cf, m1D: 0x1b3a5c } } } } },
  // THE LARGER TWIN — the first "larger plane": a strut-braced high wing on
  // a boxy alloy body, four bays, an IO-360 a side at the front spar, fixed
  // trike gear, a conventional tail; the Twin Otter's shape at the size the
  // registry's pistons can lift.
  { key: 'twinBush', kind: 'fiction', name: 'Twin bush hauler', note: 'the ' +
      'first larger aeroplane: high strut wing, an engine a side, four bays',
    sel: { class: 'n23', role: 'cargo', seatLayout: 1, paxCount: 4,
           canopy: 'screen', mirror: 0, intCons: 3, boomStyle: 0, section: 0,
           wgPos: 0, wgBrace: 0, wgTip: 0, wgFlapType: 2,
           engFamily: 'flat', engModel: 'lycoming IO-360', engMount: 'nose',
           engCount: 2, gearLayout: 'trike', suspension: 'oleo', s1Fair: 0,
           finArch: 'broad', empennage: 'conv', scheme: 'trim', base: 0xefe6cf, trim: 0xc96f2a },
    over: { cage: Object.assign({}, PLAN_RECT, { wgSpan: 16.0, wgChord: 1.95,
                                                  wgChordTip: 1.95,
                                                  // G351: the rear fuselage's gauge took 14 kg off
                                                  // the tail and the CG went 5 cm forward (margin
                                                  // 10.5 -> 13.3 %): on approach the elevator sat
                                                  // at 0.25 of its 0.35 holding 4.7 deg, could not
                                                  // climb back to the slope, and the card went
                                                  // around twice for terrain and gave up. Wings
                                                  // 8 cm forward: margin 11.8 %, lands at -25 m.
                                                  // ENGROWS-1 (WS-425, 23 Dec): the engines weigh DRY now
                                                  // (the starter and the alternator are the electrical
                                                  // ledger's) and the user keeps that in the release; the
                                                  // two IO-360s at the front spar took the CG aft and the
                                                  // shakedown's static margin fell to 1.9 % MAC: the card
                                                  // bounced 1 m off its touchdown, went around at 16.6 m/s
                                                  // and rolled over in GOAROUND (GATE ARCHETYPES capsized).
                                                  // The wing 4 cm further forward gives the margin back
                                                  // (2.7 %): it lands and stops at 314 s. At 0.06 it still
                                                  // capsizes; at 0.04 the elevator already holds the flap
                                                  // back to 0.75 on final (its verdict, not a failure).
                                                  wgDx: 0.04 }),
            spec: { finish: { decals: { m1On: 1, m1Pat: 0, m1A: 0xc96f2a,
                                        m1B: 0x1b3a5c, m1D: 0xc96f2a } } } } },
  // TWIN BOOMS (2026-09-04, spec §3): the 337's shape (its rear pusher since
  // ENGINE-CONFIGS-2, below) and a small P-38: two pullers on the booms' own
  // stations.
  // ENGINE-CONFIGS-2 (G3493, 22 Oct): THE REAR PUSHER IS PAID - the Engines row's Push-pull tile (G2790): the nose engine
  // and a second IO-360 pushing behind the cabin, its prop between the booms (boomX 1.25 is the rear disc's radius +
  // 0.31 m), the two turning opposite ways
  // ENGINE-CONFIGS-2 (the user, 25 Oct: "you can rebalance the skymaster"): THE CARD BALANCES. It read a static margin
  // of -0.52 as drawn (-0.94 at the worst corner; -0.16 already as a nose-only single on master): paxCount 3 drew a
  // 2.4 m cabin of EIGHT seats (the note says four) whose full load sat 0.5 m further aft, and the wing stood ahead
  // of an aeroplane whose 144 kg pusher hangs off the aft bulkhead. Now the note's four seats (paxCount 1, the C172's
  // 2 + 2) and the wing 0.5 m aft: CG 23-32 % MAC over the four corners, the neutral point 37-38 %, the design check
  // PASS, the rear disc clear of the wing (0.7 m aft puts the wing into it)
  // ENGINE-CONFIGS-2 (the user, 27 Oct: "updated archetypes for the push-pull (your twin boom)"): THE SKYMASTER'S
  // BOOMS, 0.24 x 0.34 m at the wing and 0.16 x 0.22 at the tail (they were 0.18 x 0.27 and 0.126 x 0.189, rods
  // beside the cabin), a 0.7 m fairing forward. The wing takes LIFT STRUTS: its cantilever already held the bench's
  // 5.7 g only past yield, and with the real booms' 6 kg more it BROKE UP at 4.9 g at the root fitting (0.21 x 0.30
  // booms: 5.1 g); strut-braced it holds with no yield, 23 kg lighter. And the stab 1.2 x span / 1.1 x chord: on
  // the strut wing the rule's stab between the heavier booms yielded from the downwind's 61 m/s on (damage on, 1.1 g
  // level) until a member kinked at 70 s; this one flies the circuit with no yield (the Push-pull starter's 1.4 /
  // 1.25 too). Design check PASS, the bench's 5.7 g HELD with no yield
  { key: 'skymaster', kind: 'recreation', name: 'Skymaster-alike', note: 'twin ' +
      'booms off a strut-braced high wing, four seats, an engine in the nose and one pushing behind the cabin',
    sel: { class: 'n23', role: 'touring', seatLayout: 1, paxCount: 1,
           canopy: 'screen', mirror: 0, intCons: 3, boomStyle: 0, booms: 'twin',
           section: 3,
           wgPos: 0, wgBrace: 0, wgTip: 1, wgFlapType: 1,
           engFamily: 'flat', engModel: 'lycoming IO-360', engMount: 'nose', engCount: 'pushPull',
           gearLayout: 'trike', suspension: 'oleo', s1Fair: 0,
           finArch: 'straight', empennage: 'conv', scheme: 'trim', base: 0xefe6cf, trim: 0x1b3a5c },
    // RETRACT P2 (the user, 5 Nov: "you may change the skymaster. It has never been authored"): THE 337's GEAR - the
    // mains under the pod (0.43 m half track, 0.17 m tyres) at 1.7 m, folding aft and in with the wheel turned flat
    // (the 210's twist-and-tuck) into one belly well ahead of the rear engine, their legs shortening 30 % on the way;
    // the nose aft, shortened 30 % (its own well); the cabin floor at -0.25 for the belly's room
    over: { cage: Object.assign({}, PLAN_TAPER, { boomX: 1.25, boomLen: 3.2,
                                                   boomWf: 0.24, boomHf: 0.34,
                                                   boomWa: 0.16, boomHa: 0.22, boomNoseLen: 0.7,
                                                   stSpan: 1.2, stChord: 1.1, wgDx: -0.5 }),
            // SEA-OFF (SEAPLANES-LAND 8 Nov, RETRACT-ROBUST X3): the 337's gear is the RETRACT-LAB's - off, the card is
            // master's to the row (fixed gear, master's mains and floor); on (node, the rigs, ?retract=lab) the gear above
            labCage: { gearRetract: 1, gearFold: 3, gearShort: 0.3, gearShortNose: 0.3,
                       s1X: 0.43, s1Z: 1.7, s1R: 0.17, floorY: -0.25 },
            spec: { finish: { decals: { m1On: 1, m1Pat: 0, m1A: 0x1b3a5c,
                                        m1B: 0xefe6cf, m1D: 0x1b3a5c } } } } },
  { key: 'p38', kind: 'recreation', name: 'P-38-alike', note: 'a puller a boom, ' +
      'mid wing, one seat under a bubble, twin booms and fins',
    sel: { class: 'eab', role: 'aerobatic', seatLayout: 0, paxCount: 0,
           canopy: 'bubble', mirror: 0, intCons: 3, boomStyle: 1, booms: 'twin',
           section: 3,
           wgPos: 1, wgBrace: 1, wgTip: 2, wgFlapType: 1,
           engFamily: 'flat', engModel: 'rotax 912 (flat)', engMount: 'nose',
           engCount: 2, engAim: 'puller', gearLayout: 'trike',
           suspension: 'oleo', s1Fair: 0,
           finArch: 'swept', empennage: 'conv', scheme: 'bare' },
    over: { cage: Object.assign({}, PLAN_TAPER, { wgSpan: 11.0, wgChord: 1.55,
                                                   wgChordTip: 0.95,
                                                   boomX: 1.35, boomLen: 3.0,
                                                   boomWf: 0.22, boomHf: 0.33,
                                                   boomWa: 0.154, boomHa: 0.231,
                                                   engNacAt: 0.245 }) } },
  // THE LAYOUT STARTERS (ENGINE-CONFIGS-2, the user, 27 Oct: "updated archetypes for the push-pull ... and starting
  // points for 3- and 4-engine layouts"): the Engines row's Push-pull, Three and Four over the C172-alike's own
  // choices (its tiles, not its stock cage), the straight fin (the swept fin's ventral strake draws detached under a
  // twin boom's fins). These three cards ARE tools/fixtures/build_v10_engcfg_{pushpull,trimotor,four}_2026-10-22.json
  // (tools/engconfig_fixtures.js bakes the files from them; GATE ENGCONFIG 9 holds the files to the game's load, the
  // design check, a circuit with an engine cut and the bench's 5.7 g).
  // Push-pull: two IO-360s on the Skymaster's booms (0.24 x 0.34 m at the wing, a 0.7 m fairing forward); the wing
  // 0.45 m aft and the stab 1.40 x span / 1.25 x chord for the pusher's 144 kg behind the cabin (the C172's wing
  // station left a static margin of -0.16); the wing keeps its struts (a cantilever one broke up at 5.7 g)
  { key: 'pushPull', kind: 'fiction', name: 'Push-pull starter', note: 'an IO-360 in the ' +
      'nose and one pushing between twin booms; strut-braced high wing, four seats',
    sel: { class: 'n23', role: 'touring', seatLayout: 1, paxCount: 1,
           canopy: 'screen', mirror: 0, intCons: 3, boomStyle: 0, section: 1,
           wgPos: 0, wgBrace: 0, wgTip: 1, wgFlapType: 2,
           engFamily: 'flat', engModel: 'lycoming IO-360', engMount: 'nose', engCount: 'pushPull',
           gearLayout: 'trike', suspension: 'spring', s1Fair: 1,
           finArch: 'straight', empennage: 'conv', scheme: 'sweep', base: 0xefe6cf, trim: 0x2c4a31 },
    over: { cage: { wgDx: -0.45, stSpan: 1.4, stChord: 1.25,
                    boomWf: 0.24, boomHf: 0.34, boomWa: 0.16, boomHa: 0.22, boomNoseLen: 0.7 } } },
  // Three and Four: Rotax 912s, the wing MID and strut-braced: on the C172's high wing the nacelles' thrust line
  // stands 1.5 m up and full power tips the aeroplane onto its nosewheel; on a low wing the nacelle discs clear the
  // grass by 2 cm; a cantilever mid wing lets go at its root on the bench's 5.7 g. Each wing a little aft for its
  // nacelles' mass
  { key: 'trimotor', kind: 'fiction', name: 'Trimotor', note: 'three Rotax 912s, ' +
      'one in the nose and one on each wing; mid strut-braced wing, four seats',
    sel: { class: 'n23', role: 'touring', seatLayout: 1, paxCount: 1,
           canopy: 'screen', mirror: 0, intCons: 3, boomStyle: 0, section: 3,
           wgPos: 1, wgBrace: 0, wgTip: 1, wgFlapType: 2,
           engFamily: 'flat', engModel: 'rotax 912 (flat)', engMount: 'nose', engCount: 3,
           gearLayout: 'trike', suspension: 'spring', s1Fair: 1,
           finArch: 'straight', empennage: 'conv', scheme: 'sweep', base: 0xefe6cf, trim: 0x2c4a31 },
    over: { cage: { wgDx: -0.15 } } },
  { key: 'fourEngine', kind: 'fiction', name: 'Four-engine starter', note: 'four ' +
      'Rotax 912s in wing nacelles, two a side; mid strut-braced wing, four seats',
    sel: { class: 'n23', role: 'touring', seatLayout: 1, paxCount: 1,
           canopy: 'screen', mirror: 0, intCons: 3, boomStyle: 0, section: 1,
           wgPos: 1, wgBrace: 0, wgTip: 1, wgFlapType: 2,
           engFamily: 'flat', engModel: 'rotax 912 (flat)', engMount: 'nose', engCount: 4,
           gearLayout: 'trike', suspension: 'spring', s1Fair: 1,
           finArch: 'straight', empennage: 'conv', scheme: 'sweep', base: 0xefe6cf, trim: 0x2c4a31 },
    over: { cage: { wgDx: -0.2 } } },
  // "a mono engine larger aircraft ... something like the Beaver now that we
  // have large radial engines": the R-985 Wasp Junior (this batch's registry
  // row) on a strut-braced high wing, four bays, a taildragger on oleos.
  { key: 'beaver', kind: 'recreation', name: 'Beaver-alike', note: 'the bush ' +
      'radial: R-985, strut high wing, four bays, taildragger',
    sel: { class: 'n23', role: 'bush', seatLayout: 1, paxCount: 3,   // eight seats (the DHC-2's 7-8)
           canopy: 'screen', mirror: 0, intCons: 3, boomStyle: 0, section: 1,
           wgPos: 0, wgBrace: 0, wgTip: 0, wgFlapType: 2,
           engFamily: 'radial', engModel: 'P&W R-985', engMount: 'nose',
           // PERF STUDY chantier 2: the prop through the TILE (the caravan's
           // rule) — the card flew the cage's 1.91 m two-blade wood on a 450
           // hp radial: T0/W 0.19 and a 575 m roll. The 2B20 is 2.59 m.
           prop: 'alu2',
           gearLayout: 'tail', suspension: 'oleo', s1Fair: 0,
           finArch: 'broad', empennage: 'conv', scheme: 'sweep', base: 0xf2c437, trim: 0x2c4a31 },
    // PERF STUDY chantier 0: the DHC-2's wing is 14.6 x 1.59 m (23.2 m2);
    // the card had 28.5 m2 and stalled 24 % slow at its real mass
    // WS-333 (* Deform for A0, 13 Dec): THE LEG FOR THE 2B20. The PERF STUDY's 2.59 m disc stood on the cage's default
    // leg, 11-15 cm INTO the ground three-point: a braked taxi circle tipped it 4 cm more, the drive struck, a blade went
    // and its imbalance shook the mount off (Pilot's taxi-4, The Ridge). s1Drop 0.60 stands the disc 0.245 m clear
    // three-point (the DHC-2's ~25 cm), pitch 6.9 deg (5.6 on the default leg) - GATE PROPCLEAR
    over: { cage: Object.assign({}, PLAN_RECT, { wgSpan: 14.6, wgChord: 1.59,
                                                  wgChordTip: 1.59, cw_propD: 2.59, s1Drop: 0.60 }),
            spec: { fuel: { litres: 360 }, prop: { D: 2.59, blades: 2 },   // 95 US gal in the belly tanks
                    finish: { decals: { m1On: 1, m1Pat: 1, m1A: 0x3d5c40,
                                        m1B: 0xefe6cf, m1D: 0x3d5c40 } } } } },
];

// THE STOCK TANKS, FITTED (G1109, CUB-COCKPIT 2026-10-01; the user: "refit the
// tanks"). Every stock design's default tank must FIT its bay - the energy
// layer's own verdict, crew included - and most did not (HANDOVER G1105-G1109).
// tools/tank_refit.js searched each one with the smallest change first: a
// shape and station inside the bay at the design's capacity, then the largest
// capacity that fits. A design is listed here when today's shapes reach
// within 15 % of what a deck-following tank could hold (tank_bay_probe); the
// rest (the Cub's nose bay among them) wait for the deck form (G1150-G1154)
// and keep G1108's state - the fuel in the ledger, the tank not drawn. The
// table is GENERATED (tools/tank_refit_apply.js) from the search's output:
// edit the search, not the numbers. Each entry is the card's whole vessel
// list, its refitted body tanks in place.
const STOCK_TANKS = {
  stearman: [{"bay":"wingRoot","capacity":174,"rot":0,"form":"box"}],
  tigermoth: [{"bay":"wingRoot","capacity":87,"rot":0,"form":"box"}],
  skymaster: [{"bay":"wingRoot","capacity":90,"rot":0,"form":"box"}],
  pietenpol: [{"bay":"wingRoot","capacity":60,"rot":0,"form":"box"}],
  sesqui: [{"bay":"wingRoot","capacity":90,"rot":0,"form":"box"}],
  jodel: [{"bay":"nose","capacity":22,"along":-0.2012,"lv":0.6566,"rot":0,"form":"deck","dims":{"L":0.19,"W":0.829,"H":0.194,"profile":[1,1,1,0.9899,0.9194,0.8306,0.7417,0.6069,0.5413]}}],
  ul1: [{"bay":"nose","capacity":13,"along":-0.1517,"lv":0.6088,"rot":0,"form":"deck","dims":{"L":0.172,"W":0.498,"H":0.228,"profile":[1,0.9985,0.9808,0.9272,0.8739,0.7659,0.6319,0.4622,0.3829]}}],
  // TANK-FIT (the user, 3 Nov: "Yes"): the refitted 13 L deck tank stood 3 mm into a frame tube (the drawn clearance);
  // the card's nose tank is the nose's own auto-fit now (_cage_energy.js noseAuto), shaped on the card as built
  floatplane: [{"bay":"nose","capacity":13,"along":null,"lv":null,"rot":0,"form":"box","dims":null,"fit":"auto"}],
  pusherPod: [{"bay":"nose","capacity":29,"along":-0.2454,"lv":0.5,"rot":0,"form":"box","dims":{"L":0.399,"W":0.58,"H":0.15}}],
  radial: [{"bay":"nose","capacity":44,"along":-0.1636,"lv":0.5435,"rot":0,"form":"deck","dims":{"L":0.217,"W":0.809,"H":0.303,"profile":[1,1,1,1,1,0.9943,0.9773,0.9038,0.8796]}}],
  ttail: [{"bay":"nose","capacity":56,"along":-0.1513,"lv":0.571,"rot":0,"form":"deck","dims":{"L":0.302,"W":0.808,"H":0.275,"profile":[1,1,1,1,1,0.9925,0.9701,0.8983,0.8743]}}],
  vtail: [{"bay":"nose","capacity":58,"along":-0.1515,"lv":0.615,"rot":0,"form":"deck","dims":{"L":0.302,"W":1.045,"H":0.236,"profile":[1,1,1,1,1,0.9414,0.8326,0.6878,0.5971]}}],
};
for (const a of ARCHETYPES)
  if (STOCK_TANKS[a.key]) a.over = Object.assign({}, a.over || {}, { tanks: STOCK_TANKS[a.key] });

// ---------------------------------------------------------------------------
// APPLY — the one code path the tiles AND the gate go through, so the
// aeroplane the gate flies is the aeroplane the tile builds.
// ---------------------------------------------------------------------------
const rowByKey = {};
for (const r of DESIGN_ROWS) rowByKey[r.key] = r;

// G292: THE BIRTH ROWS — class and role, row-shaped so `optionOf`,
// `designApply` and `archInactive` resolve an archetype's `class`/`role`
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
// the card's stated intent: the chooser shows them, archInactive walks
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
  // G1109: THE FITTED STOCK TANKS (STOCK_TANKS above) are the card's whole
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

// an archetype is skippable exactly when one of its selected options is
// inactive — DERIVED, never declared, so the two cannot disagree. The one
// exception is `blocked`: a MEASURED archetype-level reason (every option
// live, the combination un-flyable — the radial tourer). It is declared
// prose because the measurement cannot be re-taken cheaply; the guard on it
// going stale is loud, not silent — deleting the field makes GATE ARCHETYPES
// fly the build and fail.
function archInactive(a) {
  if (a.blocked) return a.blocked;
  for (const rowKey in a.sel) {
    const opt = optionOf(rowKey, a.sel[rowKey]);
    if (opt && opt.inactive)
      return rowByKey[rowKey].label + ' · ' + opt.label + ': ' + opt.inactive;
  }
  return null;
}

// CM_OFF (CONFIG-MATRIX step 4): the greyed-combination rules by id - NEW-PLANE's chooser reads them; the ids are stable
const API = { DESIGN_ROWS, DESIGN_GROUPS, BIRTH_ROWS, ARCHETYPES, rowByKey, rowOptions, CM_OFF,
              optionOf, designApply, designSeed, designMerge,
              designOverwriteCount, designBake, designFull, archInactive, archIcon,
              designEngineModels, designEngineFamilies, designPresetFamily,
              designPresetIndex };
// NEW-PLANE: the tables the new-aeroplane generator reads (tools/_new_plane.js) - their own line, beside the API
Object.assign(API, { WING_ARCH, FIN_ARCH, NOSE_AERO, NACELLE_POD, OPEN_TANDEM, BODY_PAINT, CLASS_ROWS, ROLE_ROWS, iconPlan,
                     designPresetNames });

if (typeof module !== 'undefined' && module.exports) module.exports = API;
if (typeof window !== 'undefined') window.CAGE_DESIGN = API;

})();
