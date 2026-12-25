// FIN GEN — the vertical tail as the user drew it (G22). The primitive is the
// user's own Blender sketch (Downloads/proceduralPlaneFinCage.obj, byte-copied
// to tools/_fin_ref.obj), reproduced exactly the way _cage_gen.js reproduces
// the fuselage template: FIN_DEFAULT is the fiche (every measured number),
// buildFin2 emits the cage, FIN_PARAMS is the slider identity, and
// _fin_check.js is the verdict.
//
// METHOD RULING (user, G21 §5 and again on delivery of the sketch): 2D FIRST.
// The fin is a FLAT quad sheet in the x = 0 plane; Catmull-Clark runs on the
// 2D shape, and thickness comes later, as does the post-subsurf cut into fin
// and rudder. So this module emits an OPEN sheet, and the mesh is safe through
// cageSubdivide because every boundary edge is max-creased (THE CREASE LAW: a
// boundary must stay put — its edge points never average missing faces). A
// creased boundary refines as the cubic B-spline of the boundary verts, which
// is exactly what Blender's subsurf does to an open sheet, so the outline here
// rounds its corners the way the user's sketch does under their modifier.
//
// WHAT THE SKETCH SAYS (materials are annotations):
//   leadingA / leadingB   the dorsal: the leading edge continues FORWARD along
//                         the fuselage top in two sections; the kink at each
//                         section's aft vertical edge is a controllable
//                         semi-sharp crease (crA at the A/B column, crB where
//                         B meets the fin proper)
//   doubleLoopH           TWO strands 0.1–14 mm apart running the root: the
//                         guard pair that keeps the sheet flat where it meets
//                         the fuselage. The LOWER strand is the root boundary
//                         and belongs to the SKIN (see deck below)
//   doubleLoopV           the guard pair of columns at the tailpost — holds
//                         the surface flat through the future rudder hinge
//   optionalKeelExtension the bottom part, optional: anchors the rudder base
//                         down at the keel
//   topFwd / topAft       the tip, split at the hinge columns
//
// THE ROOT FOLLOWS THE SKIN (G21: a line between two points on a curved body
// goes inside it). With S.deck = { top(z), bot(z) } — the fuselage centreline
// polylines, live from whatever cage the editor holds — the root strands are
// placed ON the deck keeping only the sketch's guard gap, the dorsal keeps its
// fiche height over the root line, and the keel row rides the keel. Aft of the
// hinge column the deck is ANCHORED level at its tailpost value: the raw
// centreline dives around the tail-cap corner rounding, which is the cap's
// geometry, not the deck's. After subdivision, finProjectRoot puts the
// boundary offspring back on the deck exactly — that is the cure for the
// rounded artifact that went through the fuselage in the sketch.
// With S.deck null the fiche's absolute values are used and the sketch is
// reproduced bit-exactly (the fit check runs this way).
//
// THE 3 CORNERS (user ask: free on two axes each): tip (fore-aft carries the
// shoulder with it), top-aft, and the rudder-base corner. The trailing edge
// re-derives as the line top-aft -> base with the sketch's residuals, so the
// identity deltas rebuild the sketch exactly and a raked TE stays straight.
'use strict';
(() => {

const FIN_DEFAULT = {
  // columns (z, + toward the nose; the sketch shares the template's units)
  zA: -0.545272,        // dorsal forward tip, on the fuselage top
  zB: -1.984325,        // section A/B junction (crA creases here)
  zC: -2.742262,        // dorsal joins the fin proper (crB creases here)
  zTip: -3.465211,      // tip corner column
  zShoulder: -3.449056, // the LE shoulder under the tip (moves with it)
  zH1: -4.153548,       // hinge guard column 1 — the tailpost
  zH2: -4.177224,       // hinge guard column 2
  zTE: -4.522893,       // trailing edge
  zCap: -4.162269,      // the TEMPLATE's tail cap, the sketch's anchor: with
                        // a live deck the whole fin translates by (deck aft
                        // end - zCap), so the hinge pair lands on the actual
                        // tailpost of whatever aeroplane the editor holds —
                        // measured on the jodel the fuselage is a full unit
                        // shorter than the template the sketch was drawn on
  // rows
  yTip: 2.552222,       // tip corner (4.4 mm proud of the top row)
  yTop: 2.547858,       // top row at H1/H2/TE
  yMid: 1.923337,       // mid row (tip quads sit on it)
  yShoulder: 1.943856,  // the shoulder, 20.5 mm above the mid row
  yU: 0.827620,         // upper-root row (the fin body's lower interior row)
  yKeel: -0.043367,     // keel-extension row
  // root strands, absolute sketch y per column: lo is the boundary that sits
  // on the fuselage, hi its guard — the gap (hi - lo) is the design, the
  // absolute values are the sketch's own approximation of the template deck
  lo: { A: 0.653574, B: 0.604850, C: 0.564827, H: 0.510651 },
  hi: { A: 0.653697, B: 0.605764, C: 0.579066, H: 0.524890 },
  // dorsal leading-edge heights (kept relative to the root line under deck)
  le: { A: 0.669103, B: 0.720054, C: 0.881796 },
  // keel-row stand-off above the fuselage keel at the tailpost, measured on
  // the step-2 template subdivided x2 (keel(zH1) = -0.063774); the check
  // re-measures it
  offKeel: 0.020407,
};

// boundary crease weight: sharp through any subsurf level the bench offers
const FIN_BOUNDARY_W = 9;

// material names, in the sketch's own usemtl order (used by the check and by
// the layer's palette)
const FIN_MATS = ['all', 'doubleLoopV', 'doubleLoopH', 'optionalKeelExtension',
                  'topFwd', 'topAft', 'leadingA', 'leadingB'];

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerpAt = (z1, y1, z2, y2, z) => y1 + (y2 - y1) * (z - z1) / (z2 - z1);
const ekey = (a, b) => a < b ? a + '_' + b : b + '_' + a;

// S = { dorsal, keelExt, crA, crB, tipZ, tipY, aftZ, aftY, baseZ, baseY,
//       midY, uY, leZ, leY, shoulderZ, shoulderY, topY, teRoot, teU, teMid,
//       deck }
function buildFin2(S) {
  // THE HINGE IS A FICHE COLUMN PAIR (TAIL CHANTIER 2 P3): `S.hinge` is the
  // rudder's share of the root chord (the LE column C to the TE); the fiche's
  // own is 0.2074, and at that value (or null) D is the fiche untouched, so
  // the sketch and the Cub tail rebuild bit for bit. Set, the guard pair
  // moves as ONE (its 24 mm gap kept) and every clamp, rail and cut that
  // reads D.zH1 / D.zH2 follows — one primitive, every consumer.
  const D0 = FIN_DEFAULT;
  const rH0 = (D0.zH1 - D0.zTE) / (D0.zC - D0.zTE);
  let D = D0;
  if (S.hinge != null && Math.abs(S.hinge - rH0) > 1e-9) {
    const r = clamp(S.hinge, 0.08, 0.50);
    const zH1 = D0.zTE + r * (D0.zC - D0.zTE);
    D = Object.assign({}, D0, { zH1, zH2: zH1 - (D0.zH1 - D0.zH2) });
  }
  // THE CLAMPS SPEAK (ruling (b)): every clamp below that CHANGES a value
  // names itself in out.clamped, so the panel can say a slider stopped
  // short instead of sliding a number that moves nothing
  const CL = [];
  const clampSay = (name, v, lo, hi) => {
    const c = clamp(v, lo, hi);
    if (c !== v) CL.push(name);
    return c;
  };
  const deck = S.deck || null;
  const dorsal = S.dorsal === undefined ? 1 : Math.round(S.dorsal);
  // ROOT LOOPS (user ask: "could we be more economical through clever use
  // of creasing?"): the sketch's doubleLoopH guard pair is the identity,
  // but the boundary is max-creased anyway (the crease law), so the hi
  // strand can be dropped entirely — every face table below resolves 'hi'
  // names to 'lo' and degenerate quads vanish. G12.2's move, on the fin.
  const guard = S.rootGuard === undefined ? 1 : Math.round(S.rootGuard);
  const R = n => (!guard && n[0] === 'h' && n[1] === 'i')
    ? 'lo' + n.slice(2) : n;
  // CUT PREP (1 = hinge cut, 2 = horn cut): a mesh-aligned cut needs its
  // rails — THE TWO ARTERIES, the user's term — to STAY PUT through
  // subdivision, so they are max-creased: a creased run of same-coordinate
  // verts is an affine average of itself, so the guard columns stay exact
  // vertical lines and the row stays exactly horizontal (verts may slide
  // ALONG a rail, which is harmless). Without this the drawn guard band
  // ballooned to 6-8x its width (topH1 slides forward under the tip's
  // pull, topH2 aft; the creased row's own B-spline walked midH1 toward
  // the shoulder). The columns crease FULL HEIGHT in both modes; horn prep
  // adds the row crease and snaps the shoulder onto the row, so the horn
  // line terminates on a mesh vertex.
  const prep = Math.round(S.cutPrep !== undefined ? S.cutPrep
                          : (S.hornPrep ? 2 : 0));
  const horn = prep === 2 ? 1 : 0;
  const def = (v, d) => v === undefined ? d : v;
  // rebase: the sketch is anchored at the TEMPLATE's tail cap; a live deck
  // translates the whole fin so the hinge pair lands on the actual tailpost
  // (deck.z0 is the live cap — the aft end of the skin's centreline).
  // Measured on the jodel: its fuselage is a full unit shorter than the
  // template the sketch was drawn on, so without this the fin floats in air
  // behind the aeroplane.
  // FIN STATION (DRAFTING TABLE, 11 Nov: the PC-6's rudder ends ahead of its tail cone, the DC-3's hinge stands 0.5 m
  // ahead of its post - REF_MATCH section 7): S.zShift moves the whole fin along its deck, + forward, cage units. Set by
  // the fin layer alone (the stab's spec never carries it); absent = 0 = every saved fin to the bit.
  const dz = (deck ? deck.z0 - D.zCap : 0) + (+S.zShift || 0);
  const Z = z => z + dz;
  // tailpost anchor: aft of the hinge the strand continues LEVEL
  const topAt = deck ? z => deck.top(Math.max(z, Z(D.zH1))) : null;
  const botAt = deck ? z => deck.bot(Math.max(z, Z(D.zH1))) : null;
  // VERTICAL REBASE (G26.5, user): the root rows already ride the live
  // deck, but the upper rows and corners were template-absolute — a
  // deck that MOVES (the rod height slider) stretched the fin between
  // a cured root and a fixed top. The whole fin now TRANSLATES with
  // the deck: dyR = the live deck at the hinge station vs the sketch's
  // own root level, added to every absolute height (rows and top/aft
  // corners; the keel side, the dorsal and the shoulders were already
  // relative). No deck = 0 = the sketch identity — and the stab's
  // FLAT deck sits exactly at the sketch root, so it stays 0 there.
  const dyR = deck ? topAt(Z(D.zH1)) - D.lo.H : 0;

  // the movable ROWS (the ring-editor rule: rows + corners is the shape).
  // The Cub tail is the proof case: it drops the mid row 0.46 and the u row
  // 0.19, and aligns its LE root and shoulder ONTO those rows.
  const yMid = D.yMid + (S.midY || 0) + dyR;
  let yU = D.yU + (S.uY || 0) + dyR;      // ordered against the root strand below (G2050)

  // THE ROOT'S FORWARD POINT IS ITS OWN STATION (user ask: shifting the
  // whole surface is not the control): rootFwd moves the drawn front
  // column, clamped between the dorsal's B column (dorsal on) or the
  // dorsal-tip station (off) and the hinge
  // THE DORSAL'S SHAPE (DRAFTING TABLE, 11 Nov: the PC-6's straight dorsal runs 1.9 m ahead of its fin's leading edge
  // and meets it high): S.dorsalFwd moves the dorsal's forward tip (column A) forward and its A/B column with it in
  // proportion; S.dorsalH raises the leading edge where the dorsal meets the fin (column C), and either one makes the
  // dorsal STRAIGHT from its tip to that junction (B on the line). Set by the fin layer alone; absent = the sketch's.
  const dFwd = dorsal ? (+S.dorsalFwd || 0) : 0, dH = dorsal ? (+S.dorsalH || 0) : 0;
  const zA_ = D.zA + dFwd, zB_ = D.zB + dFwd * (D.zB - D.zC) / (D.zA - D.zC);
  const zCc = clampSay('root length', D.zC + (S.rootFwd || 0),
                       D.zH1 + 0.15, dorsal ? zB_ - 0.05 : D.zA);

  // root rows per column: on the deck keeping the sketch's gaps, or the
  // fiche's absolute sketch values when no deck is given
  const lo = {}, hi = {}, le = {};
  for (const [c, z] of [['A', zA_], ['B', zB_], ['C', zCc]]) {
    lo[c] = deck ? topAt(Z(z)) : D.lo[c];
    hi[c] = lo[c] + (D.hi[c] - D.lo[c]);
    le[c] = lo[c] + (D.le[c] - D.lo[c]);
  }
  if (dH) le.C += dH;
  if (dFwd || dH) le.B = le.A + (le.C - le.A) * (zB_ - zA_) / ((zCc - zA_) || 1e-9);
  const loH = deck ? topAt(Z(D.zH1)) : D.lo.H;
  const hiH = loH + (D.hi.H - D.lo.H);
  const kY = deck ? botAt(Z(D.zH1)) + D.offKeel : D.yKeel;

  // corners, clamped so no column can cross its neighbour. baseY moves the
  // BASE CORNER ONLY: the Cub sweeps its rudder bottom up for tailwheel
  // clearance while kH1/kH2 stay on the keel at the tailpost.
  const leCz = zCc + (dorsal ? 0 : (S.leZ || 0));
  const tipZ = clampSay('tip fore / aft', D.zTip + (S.tipZ || 0), D.zH1 + 0.12, leCz - 0.05);
  const tipY = clampSay('tip up / down', D.yTip + (S.tipY || 0) + dyR, yMid + 0.10, Infinity);
  const taZ = clampSay('top-aft fore / aft', D.zTE + (S.aftZ || 0), D.zTE - 0.5, D.zH2 - 0.03);
  const taY = clampSay('top-aft up / down', D.yTop + (S.aftY || 0) + dyR, yMid + 0.10, Infinity);
  const baZ = clampSay('base fore / aft', D.zTE + (S.baseZ || 0), D.zTE - 0.5, D.zH2 - 0.03);
  const baY = kY + (S.baseY || 0);

  // the shoulder rides the tip and the mid row at its fiche offsets — both
  // offsets are sliders (defaults = the fiche, so identity moves nothing;
  // the Cub zeroes the y offset and pushes the shoulder 0.28 fwd)
  const shoulderZ = tipZ + def(S.shoulderZ, D.zShoulder - D.zTip);
  const shoulderY = horn ? yMid
    : yMid + def(S.shoulderY, D.yShoulder - D.yMid);

  // top guard pair: ONE shared y — on the moved tip->top-aft chord at the
  // pair's own mid-z, plus the sketch's residual over its own chord (exact
  // for the identity), plus the topY bulge (the Cub's rounded top sits 83 mm
  // proud of its chord)
  const zHmid = (D.zH1 + D.zH2) / 2;
  const topPairY = lerpAt(tipZ, tipY, taZ, taY, zHmid)
    + (D.yTop - lerpAt(D.zTip, D.yTip, D.zTE, D.yTop, zHmid))
    + (S.topY || 0);

  // trailing edge: the top-aft -> base chord, plus per-row BULGE offsets.
  // In the sketch both corners share z, so every height lands on zTE and the
  // bulges are 0 (the identity). The Cub's D-shaped rudder is drawn here:
  // furthest aft at the root rows, easing to both corners. The strand pair
  // takes ONE shared z (a guard pair is a vertical-aligned pair by role).
  // the base corner's PERPENDICULAR pull, keel-off (user ruling: the
  // clearance is centre-apart, not fore-aft): the strand's own TE end
  // lifts off the root line, guard partner riding along — on the stab that
  // is the elevator's inboard-aft corner pulled OUTBOARD, on a keel-less
  // fin the rudder's bottom corner pulled up. With the keel tab, baseY
  // keeps its kTE (up-down) meaning and the strand stays level.
  const loTEy = S.keelExt ? loH : loH + (S.baseY || 0);
  const hiTEy = loTEy + (D.hi.H - D.lo.H);
  const yBA = S.keelExt ? baY : loTEy;
  // THE ROWS STAY IN ORDER (G2050, JODEL-TAIL; the user, 6 Oct: "the Jodel
  // flickers at the tail, at the root of the stabs"). The u row is the
  // sheet's first row above the root strand, and the root strand's TE end is
  // the corner baseY pulls off the root line (the elevator's centre-apart
  // cut-out). The Jodel asked for both past each other - its u row 0.07 BELOW
  // the root guard pair (uY -0.385) and its TE corner 0.35 ABOVE the u row
  // (baseY 0.285) - and two control quads turned inside out: the subdivided
  // elevator folded its inboard third back over itself, 1045 cm2 a side of
  // sheet lying on sheet with opposite winding, which a double-sided skin
  // draws as a z-fight (the blue shards at the stab root, every aeroplane
  // built that way). A row cannot sit below the strand it is the next row
  // of: the u row keeps a margin over both the guard pair and the TE corner,
  // and names itself when that stops the slider. The corner the builder drew
  // stays where it was.
  yU = clampSay('u row', yU, Math.max(hiH, hiTEy) + 0.01, Math.max(Math.max(hiH, hiTEy) + 0.01, yMid - 0.05));
  const teZ = y => taZ + (baZ - taZ) * (taY - y) / ((taY - yBA) || 1);
  // positive offsets pull a TE row FORWARD (the clearance notch); clamped
  // aft of the hinge band so the surface can never fold through its own
  // hinge columns
  const teLim = D.zH2 - 0.05;
  let teRootZ = clampSay('TE root', teZ((loTEy + hiTEy) / 2) + (S.teRoot || 0), -Infinity, teLim);
  const teUZ = clampSay('TE u row', teZ(yU) + (S.teU || 0), -Infinity, teLim);
  const teMidZ = clampSay('TE mid row', teZ(yMid) + (S.teMid || 0), -Infinity, teLim);
  // THE NOTCH STAYS BEHIND ITS CHORD (G2050). The TE root corner is the
  // inner corner of the quad (u row at the hinge, guard pair at the hinge,
  // the corner, the u row's TE): pulled forward of the chord from the guard
  // pair's hinge end to the u row's TE it turns that quad concave, and the
  // subdivision folds it - the Jodel's teRoot 0.4 on top of its baseY 0.29
  // put the corner 0.32 forward of that chord, the inboard elevator's last
  // folded faces. Two clearances asked of one corner; the notch stops on the
  // chord (a margin aft of it) and names itself.
  if (!S.keelExt && yU - hiH > 1e-9) {
    const zChord = ((hiTEy - hiH) * teUZ + (yU - hiTEy) * D.zH2) / (yU - hiH);
    teRootZ = clampSay('TE root', teRootZ, -Infinity, zChord - 0.03);
  }
  // THE NOTCH STAYS BEHIND ITS CHORD (G2050). The TE root corner is the
  // inner corner of the quad (u row at the hinge, guard pair at the hinge,
  // the corner, the u row's TE): pulled forward of the chord from the guard
  // pair's hinge end to the u row's TE it turns that quad concave, and the
  // subdivision folds it - the Jodel's teRoot 0.4 on top of its baseY 0.29
  // put the corner 0.32 forward of that chord, the inboard elevator's last
  // folded faces. Two clearances asked of one corner; the notch stops on the
  // chord (a margin aft of it) and names itself.
  if (!S.keelExt && yU - hiH > 1e-9) {
    const zChord = ((hiTEy - hiH) * teUZ + (yU - hiTEy) * D.zH2) / (yU - hiH);
    teRootZ = clampSay('TE root', teRootZ, -Infinity, zChord - 0.03);
  }
  // THE GUARD PAIR STANDS SQUARE TO ITS STRAND (G2050). The pair is the
  // root strand's partner a guard gap off it, drawn as +y - square to a LEVEL
  // strand. baseY tilts the strand's TE end outboard (the Jodel's: 0.29 out
  // over 0.14 aft, 65 degrees off the chord), and a +y gap on a strand that
  // runs mostly +y is a gap ALONG it: the guard quad (loH2, loTE, hiTE, hiH2)
  // was a 6 mm sliver whose interior edge, smoothed by the subdivision past
  // the creased boundary, crossed it - the last folds of the stab-root
  // flicker. The partner now stands the gap off along the strand's own
  // normal (toward the sheet, +y); a level strand's normal IS +y, so every
  // fin and stab without a baseY is the same vertex as before.
  let hiTE = [hiTEy, teRootZ];
  if (!S.keelExt) {
    const dy = loTEy - loH, dzS = teRootZ - D.zH2, L = Math.hypot(dy, dzS);
    if (L > 1e-9) {
      let ny = -dzS / L, nz = dy / L;
      if (ny < 0) { ny = -ny; nz = -nz; }
      const g = hiTEy - loTEy;
      hiTE = [loTEy + g * ny, teRootZ + g * nz];
    }
  }

  // ---- emission, in the sketch OBJ's own vertex order -----------------------
  // (all z through Z(): the rebase, the identity when there is no deck)
  const V = [], IX = {};
  const P = (name, y, z) => { IX[name] = V.length; V.push([0, y, Z(z)]); };
  if (dorsal) {
    P('leA', le.A, zA_);               // 321
    P('loA', lo.A, zA_);               // 322
    P('leB', le.B, zB_);               // 323
    P('loB', lo.B, zB_);               // 324
  }
  P('midH2', yMid, D.zH2);              // 325
  P('midH1', yMid, D.zH1);              // 326
  // the LE root: with the dorsal it rides the deck at its fiche height over
  // the root line; WITHOUT the dorsal (the Cub) it becomes the fin's own
  // leading-edge corner — on the u row, free fore-aft — and the whole front
  // column turns boundary, so the LE rounds off like the reference tail
  if (dorsal) P('leC', le.C, zCc);      // 327
  else P('leC', yU + (S.leY || 0), leCz);
  P('loC', lo.C, zCc);                  // 328
  P('uH1', yU, D.zH1);                  // 329
  P('loH1', loH, D.zH1);                // 330
  P('uTE', yU, teUZ);                   // 331
  P('loTE', loTEy, teRootZ);            // 332
  if (S.keelExt) {
    P('kH1', kY, D.zH1);                // 333
    P('kTE', baY, teZ(baY));            // 334 — the base corner
  }
  if (dorsal && guard) {
    P('hiA', hi.A, zA_);               // 335
    P('hiB', hi.B, zB_);               // 336
  }
  P('shoulder', shoulderY, shoulderZ);  // 337
  if (guard) P('hiC', hi.C, zCc);       // 338
  if (guard) P('hiH1', hiH, D.zH1);     // 339
  if (guard) P('hiTE', hiTEy, teRootZ); // 340
  P('loH2', loH, D.zH2);                // 341
  P('uH2', yU, D.zH2);                  // 342
  if (S.keelExt) P('kH2', kY, D.zH2);   // 343
  if (guard) P('hiH2', hiH, D.zH2);     // 344
  P('midTE', yMid, teMidZ);             // 345
  P('topH2', topPairY, D.zH2);          // 346
  P('topTE', taY, taZ);                 // 347
  P('topH1', topPairY, D.zH1);          // 348
  P('tip', tipY, tipZ);                 // 349

  const F = [];
  const Q = (m, ...names) => {
    // resolve hi->lo in single-loop root mode; strips collapse and vanish
    const v = [];
    for (const n of names) {
      const i = IX[R(n)];
      if (v[v.length - 1] !== i && v[0] !== i) v.push(i);
    }
    if (v.length >= 3) F.push({ v, m });
  };
  Q('all', 'uH2', 'uTE', 'midTE', 'midH2');
  Q('all', 'uH2', 'hiH2', 'hiTE', 'uTE');
  Q('all', 'leC', 'hiC', 'hiH1', 'uH1');
  Q('all', 'leC', 'uH1', 'midH1', 'shoulder');
  Q('doubleLoopV', 'uH1', 'uH2', 'midH2', 'midH1');
  Q('doubleLoopV', 'midH1', 'midH2', 'topH2', 'topH1');
  Q('doubleLoopV', 'uH1', 'hiH1', 'hiH2', 'uH2');
  if (dorsal) Q('doubleLoopH', 'hiA', 'loA', 'loB', 'hiB');
  Q('doubleLoopH', 'hiC', 'loC', 'loH1', 'hiH1');
  Q('doubleLoopH', 'hiH2', 'loH2', 'loTE', 'hiTE');
  Q('doubleLoopH', 'hiH1', 'loH1', 'loH2', 'hiH2');
  if (dorsal) Q('doubleLoopH', 'loB', 'loC', 'hiC', 'hiB');
  if (S.keelExt) {
    Q('optionalKeelExtension', 'loH2', 'loH1', 'kH1', 'kH2');
    Q('optionalKeelExtension', 'loTE', 'loH2', 'kH2', 'kTE');
  }
  Q('topFwd', 'shoulder', 'midH1', 'topH1', 'tip');
  Q('topAft', 'midH2', 'midTE', 'topTE', 'topH2');
  if (dorsal) {
    Q('leadingA', 'leA', 'hiA', 'hiB', 'leB');
    Q('leadingB', 'hiC', 'leC', 'leB', 'hiB');
  }

  // ---- creases --------------------------------------------------------------
  const E = new Map();
  const tag = (w, a, b) => {
    const ia = IX[R(a)], ib = IX[R(b)];
    if (w > 0 && ia !== undefined && ib !== undefined && ia !== ib)
      E.set(ekey(ia, ib), w);
  };
  // the sections' vertical edges — semi-sharp, the same semantics as the
  // fuselage's crease sliders (weight = levels held sharp, fractions lerp).
  // Without the dorsal crA has no edges and crB's column is boundary anyway
  // (the boundary weight below wins, which is what a leading edge wants).
  tag(S.crA || 0, 'leB', 'hiB'); tag(S.crA || 0, 'hiB', 'loB');
  tag(S.crB || 0, 'leC', 'hiC'); tag(S.crB || 0, 'hiC', 'loC');
  // every boundary edge max-creased (open sheet through cageSubdivide)
  const use = new Map();
  for (const f of F) for (let i = 0; i < f.v.length; i++) {
    const k = ekey(f.v[i], f.v[(i + 1) % f.v.length]);
    use.set(k, (use.get(k) || 0) + 1);
  }
  for (const [k, n] of use)
    if (n === 1) E.set(k, Math.max(E.get(k) || 0, FIN_BOUNDARY_W));
  // THE RUDDER-BASE LINE STAYS PUT. With the keel extension on, the aft
  // strand is no longer a boundary — it is the fold the tab hangs from, and
  // its 0.55-unit quads pull the fold (and, through it, a metre of root line)
  // 86 mm down through the tail cone. That IS the sketch's rounded artifact.
  // Same law as the boundary, same weight: the fold refines as the B-spline
  // of its own verts, level, exactly as drawn — and the tab toggle no longer
  // changes how the line above it behaves.
  if (S.keelExt) {
    E.set(ekey(IX.loH1, IX.loH2), FIN_BOUNDARY_W);
    E.set(ekey(IX.loH2, IX.loTE), FIN_BOUNDARY_W);
  }

  // the root boundary strand, recorded as a chain so its offspring can be
  // projected back onto the deck after subdivision (cageSubdivide propagates
  // any key named in seamKeys)
  const strand = (dorsal ? ['loA', 'loB'] : [])
    .concat(['loC', 'loH1', 'loH2', 'loTE']);
  const finRootLo = [];
  for (let i = 0; i + 1 < strand.length; i++)
    finRootLo.push([IX[strand[i]], IX[strand[i + 1]]]);
  // the mid row and the two hinge guard COLUMNS, recorded the same way —
  // these are the horn cut's rails: the cut runs ALONG their offspring edge
  // loops, so it never crosses a quad (user ruling after the clipped-
  // triangle wireframe). Columns are split at the row so the horn cut can
  // use only their below-row halves (the crown stays whole over the slot).
  const chainOf = names => {
    const c = [];
    let prev = null;
    for (const n of names) {
      const i = IX[R(n)];
      if (i === undefined || i === prev) continue;
      if (prev !== null) c.push([prev, i]);
      prev = i;
    }
    return c;
  };
  const finMidRow = chainOf(['shoulder', 'midH1', 'midH2', 'midTE']);
  const kTail = S.keelExt ? ['kH1'] : [];
  const kTail2 = S.keelExt ? ['kH2'] : [];
  const finColH1a = chainOf(['topH1', 'midH1']);
  const finColH1b = chainOf(['midH1', 'uH1', 'hiH1', 'loH1'].concat(kTail));
  const finColH2a = chainOf(['topH2', 'midH2']);
  const finColH2b = chainOf(['midH2', 'uH2', 'hiH2', 'loH2'].concat(kTail2));
  // cut prep: crease THE TWO ARTERIES the cuts run along (user ruling: one
  // straight vertical, one straight horizontal, defining the cuts). The
  // vertical artery is the drawn guard pair, creased FULL HEIGHT — an
  // exact narrow parallel strip through the crown, no drift, no spread.
  // The horizontal artery is the row, creased FULL LENGTH: the line stays
  // dead horizontal to its very end (user ruling v2, on the wireframe: the
  // straight line outranks the soft TE corner — pinning midTE puts the
  // outline's corner exactly ON the line, which is what a full-horizontal
  // edge means). The earlier fade-and-snap compromise is gone: it also
  // sheared the quad row above the line after subdivision.
  const creaseChains = [];
  if (prep) creaseChains.push(finColH1a, finColH1b, finColH2a, finColH2b);
  if (prep === 2) creaseChains.push(finMidRow);
  for (const ch of creaseChains)
    for (const [a, b] of ch) E.set(ekey(a, b), FIN_BOUNDARY_W);
  // and the LEADING EDGE (the aerodynamic one), kept as the outline's
  // identity marker. With the dorsal it is the ridge from the dorsal tip to
  // the fin tip; without it, the fin's own front column down to the root.
  const finLE = chainOf(dorsal ? ['leA', 'leB', 'leC', 'shoulder', 'tip']
                               : ['loC', 'hiC', 'leC', 'shoulder', 'tip']);

  // CORNER SHARPNESS (the slider the original plan promised): semi-sharp
  // VERTEX weights on the outline's corners — an outline quad corner has
  // only two (boundary) edges, so no edge crease can ever pin it (the G21
  // trap); the vertex weight can. 0 = the B-spline round (the identity),
  // 3 = crisp through three levels; fractions in between are the radius
  // family. The Jodel's angular profile is straight outline runs with
  // these at high weight.
  const VW = new Map();
  const vwSet = (name, w) => {
    const i = IX[R(name)];
    if (i !== undefined && w > 0) VW.set(i, w);
  };
  vwSet('tip', S.sharpTip || 0);
  vwSet('topTE', S.sharpAft || 0);
  vwSet(S.keelExt ? 'kTE' : 'loTE', S.sharpBase || 0);
  vwSet('shoulder', S.sharpShoulder || 0);
  vwSet('leC', S.sharpLE || 0);

  // THE VERTEX NAMES GO OUT WITH THE MESH (2026-09-03). `IX` is the map this
  // function builds anyway — the sketch's own names against the emitted
  // order — and publishing it is what lets a caller ask WHERE a named corner
  // ended up: the editor pins the tip, the shoulder, the rows and the guard
  // strands from it while you hover their sliders. A caller must resolve
  // through it defensively: with the guard pair off there is no `hi*`, with
  // the keel tab off no `k*`, and without the dorsal no `leA`/`loA`/`leB`/`loB`.
  const out = { V, F, E, IX, finRootLo, finMidRow, finLE,
                finColH1a, finColH1b, finColH2a, finColH2b,
                seamKeys: ['finRootLo', 'finMidRow', 'finLE',
                           'finColH1a', 'finColH1b',
                           'finColH2a', 'finColH2b'] };
  if (VW.size) out.VW = VW;
  out.deckTop = topAt;              // for finProjectRoot (lost on subdivide —
  out.deckBot = botAt;              // callers keep the built mesh)
  // the band's centre (the row-shift transition hides on its far side of
  // this) and the row height, for the cutter and the thickness taper
  out.cutZ = Z((D.zH1 + D.zH2) / 2);
  out.rowY = yMid;                  // the mid row = the horn cut's own rail

  // ---- THE MACRO TIER (TAIL CHANTIER 2 P3) ----------------------------------
  // Four numbers in the wing's vocabulary — height, chord, tip chord, sweep
  // (the fifth, the hinge, moved the fiche's columns above) — over the
  // thirty fields: a spec-time transform of the EMITTED sheet, the corners
  // untouched (TAIL-ARCHETYPES §4, layering B). Each is an exact no-op at
  // its identity and GUARDED so the sketch and the Cub tail rebuild bit for
  // bit (r + 1·(y − r) is not always y in floating point). Order: the
  // height about the root line (the deck at each station; the keel tab
  // below the root stays), then the chord and the tip taper about the
  // HINGE — so the post stays straight and vertical, as a tapered fin's
  // does — then the sweep as a shear that rakes the post with the sheet (a
  // swept fin's rudder post rakes). The dorsal's own columns (A, B) keep
  // their stations: it fairs from wherever the fin's front column lands.
  // Root vertices leave the deck by the deck's slope × their shift;
  // finProjectRoot puts them back on it after subdivision, as always. The
  // hinge goes out as a LINE (root point → top point, fin space [y, z]):
  // one primitive for the measure, the cutter's rails and the join.
  {
    const rootAt = deck ? z => topAt(z) : () => D.lo.H;
    const hS = S.height == null ? 1 : S.height;
    const cS = S.chord == null ? 1 : S.chord;
    const tS = S.chordTip == null ? 1 : S.chordTip;
    const swp = S.sweep ? Math.tan(S.sweep * Math.PI / 180) : 0;
    const zH = out.cutZ;
    const keep = new Set(['leA', 'loA', 'hiA', 'leB', 'loB', 'hiB']
      .map(n => IX[n]).filter(i => i !== undefined));
    if (hS !== 1)
      for (const v of V) { const r = rootAt(v[2]); if (v[1] > r) v[1] = r + hS * (v[1] - r); }
    if (cS !== 1 || tS !== 1 || swp !== 0) {
      let top = -Infinity;
      for (const v of V) if (v[1] > top) top = v[1];
      V.forEach((v, i) => {
        if (keep.has(i)) return;
        const r = rootAt(v[2]);
        const u = Math.max(0, Math.min(1, (v[1] - r) / Math.max(1e-9, top - r)));
        const k = cS * (1 + (tS - 1) * u);
        v[2] = zH + k * (v[2] - zH) - swp * Math.max(0, v[1] - r);
      });
    }
    const mid = (a, b) => [(V[a][1] + V[b][1]) / 2, (V[a][2] + V[b][2]) / 2];
    out.hingeLine = [mid(IX.loH1, IX.loH2), mid(IX.topH1, IX.topH2)];
    // THE HORN LINE ON THE POST (2026-09-13, the user: "hinges should be
    // removed from the fin on the horn part when horn is selected, since
    // this part really does not move anymore"): where the mid row crosses
    // the hinge band, fin space [y, z], AFTER the macro tier (`rowY` above
    // is the fiche's number and the height macro moves the row). Under a
    // horn cut the post above this point is rudder on both sides — the horn
    // wraps over the fin's crown — so a hinge there would bolt the rudder
    // to itself; the hinge layer stops its stations here.
    out.hornPt = mid(IX.midH1, IX.midH2);
  }
  // THE BAND RIDES ITS ROOT (FIN-FOLD, * Planes 6 Dec; GATE FIN §10). finProjectRoot lays the lower root strand exactly on
  // the deck after subdivision, but the guard band's interior rows (subdivision's offspring between the root and its
  // guard strand) stay where subdivision put them, on the UNPROJECTED root. Where the deck runs well above the straight
  // line between two control columns (the refit 172: level at 0.72 to 0.25 m before the tailpost, then 55 mm down to it;
  // the root lifted up to 41 mm), the root crossed those rows and the band turned inside out: a fold on the double-sided
  // skin, the flicker the user reported on the Jodel (6 Oct). The guard's offspring go out as a chain like the root's,
  // so finProjectRoot can carry the band with its root.
  if (guard) {
    out.finRootHi = chainOf((dorsal ? ['hiA', 'hiB'] : []).concat(['hiC', 'hiH1', 'hiH2', 'hiTE']));
    out.seamKeys.push('finRootHi');
  }
  out.clamped = CL;
  return out;
}

// put the root boundary (and its subdivision offspring) ON the skin. topAt is
// the anchored deck from the mesh buildFin2 returned; zMin bounds the
// projection to WHERE THE FUSELAGE EXISTS (pass the deck polyline's aft end).
// Aft of it the strand is the rudder-base line hanging in air — and, with the
// keel extension on, an interior fold that subsurf legitimately eases toward
// the keel row — so it keeps the shape subdivision gave it. Returns the
// largest correction, which is the measured size of the artifact this cures.
// THE BAND RIDES ITS ROOT (FIN-FOLD): each interior vertex of the guard band (a doubleLoopH face's, on neither strand)
// has a root vertex BELOW it and a guard vertex ABOVE it - the nearest of each over the band's own edges (the band is
// a quad strip: that is its column). When one ends up under its root vertex's projected height, the band is inside
// out, and the whole band is carried with its root: each interior vertex moves by its root vertex's lift times (1 - t),
// t its place up its column from the unprojected root (0) to the guard (1). A sheet where no band vertex is under its
// root keeps every bit.
function finProjectRoot(m, topAt, zMin) {
  if (!m.finRootLo || !topAt) return { n: 0, max: 0 };
  if (zMin === undefined) zMin = -Infinity;
  const ids = new Set();
  for (const [a, b] of m.finRootLo) { ids.add(a); ids.add(b); }
  let max = 0, n = 0;
  const loLine = [];                                   // [z, y before, y after] along the root
  for (const i of ids) {
    const v = m.V[i], y0 = v[1];
    if (v[2] >= zMin) {
      const y = topAt(v[2]);
      max = Math.max(max, Math.abs(v[1] - y));
      v[1] = y; n++;
    }
    loLine.push([v[2], y0, v[1], i]);
  }
  const out = { n, max };
  if (!m.finRootHi || !(max > 0)) return out;
  const hid = new Set();
  for (const [a, b] of m.finRootHi) { hid.add(a); hid.add(b); }
  const band = new Set();
  for (const f of m.F) if (f.m === 'doubleLoopH')
    for (const i of f.v) if (!ids.has(i) && !hid.has(i)) band.add(i);
  if (!band.size) return out;
  // the band's own edges; each vertex's nearest root vertex and nearest guard vertex over them (multi-source BFS)
  const adj = new Map();
  const link = (a, b) => { if (!adj.has(a)) adj.set(a, []); if (!adj.has(b)) adj.set(b, []); adj.get(a).push(b); adj.get(b).push(a); };
  for (const f of m.F) if (f.m === 'doubleLoopH')
    for (let k = 0; k < f.v.length; k++) link(f.v[k], f.v[(k + 1) % f.v.length]);
  const nearest = src => {
    const by = new Map(), q = [];
    for (const i of src) if (adj.has(i)) { by.set(i, i); q.push(i); }
    for (let h = 0; h < q.length; h++) for (const j of adj.get(q[h])) if (!by.has(j)) { by.set(j, by.get(q[h])); q.push(j); }
    return by;
  };
  const loOf = nearest(ids), hiOf = nearest(hid);
  const y0Of = new Map(loLine.map(p => [p[3], p[1]]));
  let under = 0;
  for (const i of band) { const l = loOf.get(i); if (l !== undefined && m.V[i][1] < m.V[l][1]) under++; }
  if (!under) return out;
  let carried = 0, lift = 0;
  for (const i of band) {
    const l = loOf.get(i), g = hiOf.get(i);
    if (l === undefined || g === undefined) continue;
    const v = m.V[i], y0 = y0Of.get(l), d = m.V[l][1] - y0, h = m.V[g][1];
    if (!(d !== 0) || !(h - y0 > 1e-9)) continue;
    const t = Math.max(0, Math.min(1, (v[1] - y0) / (h - y0)));
    v[1] += d * (1 - t); carried++; lift = Math.max(lift, Math.abs(d * (1 - t)));
  }
  out.bandUnder = under; out.bandCarried = carried; out.bandLift = lift;
  return out;
}

// ---- THE CUT (fin / rudder), ALONG THE MESH --------------------------------
// USER RULING v2, from the wireframes: NO clipped polygons anywhere. The
// hinge slot IS the drawn doubleLoopV guard band — the strip of faces
// between the two guard columns is DELETED, and each part keeps its own
// guard column at its cut face, which is exactly what the pair was drawn
// for. The horn line is the mid row's own edge loop: faces partition
// topologically (a flood fill that never crosses a rail edge), and the slot
// opens by shifting the two copies of the row apart by gap/2. Every output
// face is a sheet quad, untouched except those row shifts.
//
// Rim flatness is TOPOLOGICAL too: every emitted copy of a rail vert (row
// or column chains) is recorded in cutKeys, and finThicken keeps a rim edge
// flat when both its ends are rail verts — no geometric line matching, so a
// rail that is not perfectly straight (the columns are not creased) still
// makes flat slot faces.
//   mode 1  hinge only: the full columns cut crown and all; the fin keeps
//           its crown forward of the band
//   mode 2  horn balance: the columns cut below the row only, the rudder
//           wraps over the fin through the crown
const keyOf = p => Math.round(p[1] * 1e7) + '_' + Math.round(p[2] * 1e7);

function finCutMesh(s, opts) {
  const mode = Math.round(opts.mode || 0);
  if (!mode) return s;
  const gap = opts.gap || 0;
  const chain = k => s[k] || [];
  const barrier = new Set();
  const add = k => { for (const [a, b] of chain(k)) barrier.add(ekey(a, b)); };
  add('finColH1b'); add('finColH2b');
  if (mode === 1) { add('finColH1a'); add('finColH2a'); }
  const rowV = new Set();
  if (mode === 2)
    for (const [a, b] of chain('finMidRow')) {
      barrier.add(ekey(a, b));
      rowV.add(a); rowV.add(b);
    }
  const colV = new Set();
  for (const k of ['finColH1a', 'finColH1b', 'finColH2a', 'finColH2b'])
    for (const [a, b] of chain(k)) { colV.add(a); colV.add(b); }
  // flood-fill the faces with the rails as barriers
  const EF = new Map();
  s.F.forEach((f, fi) => {
    for (let i = 0; i < f.v.length; i++) {
      const k = ekey(f.v[i], f.v[(i + 1) % f.v.length]);
      if (barrier.has(k)) continue;
      if (!EF.has(k)) EF.set(k, []);
      EF.get(k).push(fi);
    }
  });
  const comp = new Array(s.F.length).fill(-1);
  let nc = 0;
  for (let seed = 0; seed < s.F.length; seed++) {
    if (comp[seed] >= 0) continue;
    const c = nc++;
    const stack = [seed];
    comp[seed] = c;
    while (stack.length) {
      const fi = stack.pop(), f = s.F[fi];
      for (let i = 0; i < f.v.length; i++)
        for (const gi of (EF.get(ekey(f.v[i], f.v[(i + 1) % f.v.length]))
                          || []))
          if (comp[gi] < 0) { comp[gi] = c; stack.push(gi); }
    }
  }
  // classify components by their extremes: the crown is the topmost (horn
  // mode), the fin the forward-most of the rest, the aft rudder the
  // rearmost; whatever remains is the hinge band — the slot — and drops
  const cy = new Array(nc).fill(-1e9);
  const czMax = new Array(nc).fill(-1e9), czMin = new Array(nc).fill(1e9);
  s.F.forEach((f, fi) => {
    let y = 0, z = 0;
    for (const i of f.v) { y += s.V[i][1]; z += s.V[i][2]; }
    y /= f.v.length; z /= f.v.length;
    const c = comp[fi];
    cy[c] = Math.max(cy[c], y);
    czMax[c] = Math.max(czMax[c], z);
    czMin[c] = Math.min(czMin[c], z);
  });
  let aboveC = -1;
  if (mode === 2)
    for (let c = 0; c < nc; c++)
      if (aboveC < 0 || cy[c] > cy[aboveC]) aboveC = c;
  let fwdC = -1, aftC = -1;
  for (let c = 0; c < nc; c++)
    if (c !== aboveC && (fwdC < 0 || czMax[c] > czMax[fwdC])) fwdC = c;
  for (let c = 0; c < nc; c++)
    if (c !== aboveC && c !== fwdC &&
        (aftC < 0 || czMin[c] < czMin[aftC])) aftC = c;
  const V = [], F = [], cutKeys = new Set();
  s.F.forEach((f, fi) => {
    const c = comp[fi];
    let part = null;
    if (c === fwdC) part = 'fin';
    else if (c === aftC || c === aboveC) part = 'rudder';
    else return;                               // the band: the slot itself
    const ids = f.v.map(id => {
      const p = s.V[id];
      let q = p;
      // the horn slot: ONLY the fin's copy of the row drops, by the full
      // gap — the rudder's underside stays exactly ON the row line, so the
      // crown's underside and the aft body's top read as ONE horizontal
      // line (user ruling: the half-and-half shift misaligned them)
      if (gap && rowV.has(id) && part === 'fin')
        q = [p[0], p[1] - gap, p[2]];
      V.push(q);
      if (rowV.has(id) || colV.has(id)) cutKeys.add(keyOf(q));
      return V.length - 1;
    });
    F.push({ v: ids, m: f.m, part });
  });
  return { V, F, cutKeys };
}

// ---- THICKNESS (post-subsurf, post-cut) ------------------------------------
// The sheet is settled flat FIRST (the 2D-first ruling), then each part is
// thickened on its own: two offset copies of the part's faces plus a rim
// band around its boundary. Because the cut happened in 2D, there is no 3D
// slab to cut and G21 §5's Eulerian pinch cannot occur — every part is a
// closed all-quad manifold BY CONSTRUCTION, and the cost is ~2x the sheet
// plus the rim (against 4x per level had the shell been subdivided).
//
// THE SECTION: flat sides at +-t(p)/2 and a ROUNDED RIM EVERYWHERE on the
// outline ("everything needs to be rounded") — an N-segment arc bulging
// along the in-plane outward normal, the drawn outline as the arc's crown.
// Only the cut's RAIL edges stay flat: finCutMesh records every rail vert
// in cutKeys, so slot faces identify themselves topologically. At a corner
// where a rounded outline meets a rail, THE CUT CUTS THE ROUND (user
// ruling): the arc keeps the outline's own normal and its points are
// projected into the cut's half-plane — the corner is the uncut nose's
// cross-section, aligned with the flat cut face.
//
// THICKNESS IS A FIELD, NOT A NUMBER: t = thick everywhere forward of the
// hinge, tapering linearly to thickTE at the aft extreme — a control
// surface is thickest at its spar and thins to its trailing end. No other
// deformation: the sheet's own shape is never touched.
// RIM SEGMENTS across the rounded edge. It was a module constant at 4, with no
// row anywhere, and four facets across a 60 mm edge is what the user saw:
// "the fin and slabs rounding is too low poly, its sides show easily".
// It is `opts.rimN` now, and the constant is the DEFAULT rather than the
// value, so nothing moves for a caller that does not ask.
const FIN_NOSE_N = 4;                    // rim segments (the LE nose arc)
const FIN_NOSE_N_MAX = 12;

function finThicken(m, opts) {
  // clamped AND NaN-guarded: a stale save or a blank field reaches here as
  // NaN, and NaN survives Math.max/min silently — the loop below then runs
  // zero times and the part comes out with no rim at all, which is a hole.
  const rimAsked = Math.round(+opts.rimN);
  const N = Number.isFinite(rimAsked)
    ? Math.max(2, Math.min(FIN_NOSE_N_MAX, rimAsked))
    : FIN_NOSE_N;
  const base = opts.thick, te = opts.thickTE === undefined
    ? opts.thick : opts.thickTE;
  const zH = opts.zHinge, zA = opts.zAftEnd;
  const tOf = p => {
    if (zH === undefined || zA === undefined || p[2] >= zH) return base;
    const u = Math.min(1, (zH - p[2]) / Math.max(1e-9, zH - zA));
    return base + (te - base) * u;
  };
  // the cut rails (from finCutMesh): a rim edge between two rail verts is a
  // slot face and stays FLAT; every other boundary edge is outline, ROUNDS
  const ck = m.cutKeys || null;
  const onCut = (A, B) => !!ck && ck.has(keyOf(A)) && ck.has(keyOf(B));

  const parts = new Map();
  for (const f of m.F) {
    const k = f.part || 'all';
    if (!parts.has(k)) parts.set(k, []);
    parts.get(k).push(f);
  }
  const OV = [], OF = [];
  for (const [part, faces] of parts) {
    const fStart = OF.length;
    // weld by position (the same keyOf as cutKeys): the cutter emits
    // per-face vertices, and a rim needs real topology to know its boundary
    const wIdx = new Map(), WV = [];
    const wf = [];
    for (const f of faces) {
      const v = [];
      for (const i of f.v) {
        const p = m.V[i], k = keyOf(p);
        if (!wIdx.has(k)) { wIdx.set(k, WV.length); WV.push(p); }
        const wi = wIdx.get(k);
        if (v[v.length - 1] !== wi) v.push(wi);       // drop micro-edges
      }
      while (v.length > 1 && v[0] === v[v.length - 1]) v.pop();
      if (v.length >= 3) wf.push({ v, m: f.m });
    }
    // the two sides
    const t = WV.map(tOf);
    const top = WV.map((p, i) => {
      OV.push([t[i] / 2, p[1], p[2]]); return OV.length - 1;
    });
    const bot = WV.map((p, i) => {
      OV.push([-t[i] / 2, p[1], p[2]]); return OV.length - 1;
    });
    // G317 (the user: "smooth shading on the trailing edge of the tail
    // surfaces. Only on the beveled part though"): a side face in the
    // TAPER (aft of the hinge, where the thickness runs down to the TE)
    // carries normals — the taper's own, (±1, 0, −t'/2) on a flat sheet,
    // and on the hinge line the mean of that and the flat's (±1, 0, 0), so
    // the bevel reads as one smooth chamfer instead of a plane with a hard
    // line at its start. Forward of the hinge the sides stay flat-shaded,
    // which is what they are.
    const taper = (zH !== undefined && zA !== undefined && zH > zA && te !== base)
      ? (base - te) / (zH - zA) : 0;                     // dt/dz, > 0
    const sideN = (p, sgn) => {
      if (!taper || p[2] >= zH + 1e-9) return null;
      const nx = sgn, nz = -0.5 * taper, l = Math.hypot(nx, nz);
      const tN = [nx / l, 0, nz / l];
      if (p[2] > zH - 1e-6) {                             // the hinge line: blend
        const bx = tN[0] + sgn, bz = tN[2], bl = Math.hypot(bx, bz);
        return [bx / bl, 0, bz / bl];
      }
      return tN;
    };
    for (const f of wf) {
      const nT = f.v.map(i => sideN(WV[i], 1)), nB = f.v.slice().reverse().map(i => sideN(WV[i], -1));
      const fT = { v: f.v.map(i => top[i]), m: f.m, part };
      const fB = { v: f.v.slice().reverse().map(i => bot[i]), m: f.m, part };
      if (nT.some(n => n)) fT.n = nT.map((n, k) => n || [1, 0, 0]);
      if (nB.some(n => n)) fB.n = nB.map((n, k) => n || [-1, 0, 0]);
      OF.push(fT); OF.push(fB);
    }
    // boundary edges, directed as their face traverses them
    const eCount = new Map(), eDir = new Map();
    wf.forEach(f => {
      for (let i = 0; i < f.v.length; i++) {
        const a = f.v[i], b = f.v[(i + 1) % f.v.length];
        const k = a < b ? a + '_' + b : b + '_' + a;
        eCount.set(k, (eCount.get(k) || 0) + 1);
        eDir.set(k, { a, b, m: f.m });
      }
    });
    const bEdges = [];
    for (const [k, n] of eCount) if (n === 1) bEdges.push(eDir.get(k));
    // per-vertex in-plane outward normal: average of the adjacent boundary
    // edges' normals, each oriented away from its face's own centroid
    const centroid = new Map();               // boundary edge key -> face mid
    wf.forEach(f => {
      let cy = 0, cz = 0;
      for (const i of f.v) { cy += WV[i][1]; cz += WV[i][2]; }
      cy /= f.v.length; cz /= f.v.length;
      for (let i = 0; i < f.v.length; i++) {
        const a = f.v[i], b = f.v[(i + 1) % f.v.length];
        const k = a < b ? a + '_' + b : b + '_' + a;
        if (eCount.get(k) === 1) centroid.set(k, [cy, cz]);
      }
    });
    // per-vertex adjacency: each boundary vertex sees its incident boundary
    // edges with their in-plane outward normals and their flat/round nature
    const adj = new Map();                    // welded vert -> [{ny,nz,flat}]
    for (const e of bEdges) {
      const A = WV[e.a], B = WV[e.b];
      let ny = B[2] - A[2], nz = -(B[1] - A[1]);      // a perpendicular
      const k = e.a < e.b ? e.a + '_' + e.b : e.b + '_' + e.a;
      const c = centroid.get(k);
      const my = (A[1] + B[1]) / 2 - c[0], mz = (A[2] + B[2]) / 2 - c[1];
      if (ny * my + nz * mz < 0) { ny = -ny; nz = -nz; }  // away from face
      const L = Math.hypot(ny, nz) || 1;
      const rec = { ny: ny / L, nz: nz / L, flat: onCut(A, B) };
      for (const vi of [e.a, e.b]) {
        if (!adj.has(vi)) adj.set(vi, []);
        adj.get(vi).push(rec);
      }
    }
    // one rim profile per boundary vertex: N+1 points, ends reusing the
    // side verts so the tube closes onto the sheets exactly.
    //   all edges flat -> square (a slot corner stays a corner)
    //   otherwise -> THE CUT CUTS THE ROUND (user ruling: "imagine the
    //     uncut piece, and just cut through the rounded profile too"): the
    //     arc runs along the ROUND edges' own normal — never the bisector —
    //     and where the vertex also touches a flat (cut) edge, every arc
    //     point is PROJECTED into the cut plane, UNCONDITIONALLY: the
    //     corner is the nose's cross-section IN the plane. One-sided
    //     clamping was not enough — on the horn's underside the crown's LE
    //     bulges AWAY from the plane, so the nose curled around the corner
    //     instead of being sliced like the fin's edge just below it
    //     (user report, wireframe 4).
    const prof = new Map(), pNrm = new Map();
    for (const [vi, edges] of adj) {
      const rounds = edges.filter(e => !e.flat);
      const flats = edges.filter(e => e.flat);
      let ny = 0, nz = 0;
      for (const e of (rounds.length ? rounds : edges)) {
        ny += e.ny; nz += e.nz;
      }
      const L = Math.hypot(ny, nz) || 1;
      ny /= L; nz /= L;
      const p = WV[vi], r = t[vi] / 2;
      const pts = [top[vi]];
      // THE RIM'S NORMAL IS KNOWN EXACTLY, HERE AND NOWHERE ELSE (user,
      // 2026-08-31: "the edge... should have smooth shading on the tranche...
      // only apply smooth shading to the rim, so we don't generate shading
      // artifacts on the flat surfaces").
      //
      // finMesh emits NON-INDEXED geometry and calls computeVertexNormals,
      // which on a non-indexed buffer hands every vertex its own triangle's
      // face normal — so the fin and the stab are faceted everywhere by
      // construction, and there is no flatShading flag to turn off. The fix
      // is not to weld: it is to AUTHOR the normal on the rim and leave the
      // sheets alone, and the arc's normal is already in hand at the exact
      // point it is being placed. At phi = +-PI/2 it is (+-1, 0, 0), which is
      // the sheet's own direction, so the rim meets the flat sides tangentially
      // and the junction needs no crease.
      //
      // Two cases keep the face normal instead, and both are right:
      //   * a SQUARE corner (no round edges at this vertex — a slot corner
      //     stays a corner)
      //   * a vertex whose arc is PROJECTED into a cut plane, where the
      //     surface is no longer the ideal arc: the normal is projected the
      //     same way and renormalised, so the shading follows the geometry
      //     rather than an arc that is not there.
      const nrm = rounds.length ? [] : null;
      const nAt = phi => {
        const q = [Math.sin(phi), ny * Math.cos(phi), nz * Math.cos(phi)];
        for (const f of flats) {
          const d = q[1] * f.ny + q[2] * f.nz;
          q[1] -= f.ny * d; q[2] -= f.nz * d;
        }
        const L = Math.hypot(q[0], q[1], q[2]);
        return L > 1e-9 ? [q[0] / L, q[1] / L, q[2] / L] : [1, 0, 0];
      };
      if (nrm) nrm.push(nAt(Math.PI / 2));
      for (let k = 1; k < N; k++) {
        const phi = Math.PI / 2 - Math.PI * k / N;
        const x = r * Math.sin(phi);
        const out = rounds.length ? r * Math.cos(phi) : 0;
        const q = [x, p[1] + ny * out, p[2] + nz * out];
        for (const f of flats) {
          const d = (q[1] - p[1]) * f.ny + (q[2] - p[2]) * f.nz;
          q[1] -= f.ny * d; q[2] -= f.nz * d;
        }
        OV.push(q);
        pts.push(OV.length - 1);
        if (nrm) nrm.push(nAt(phi));
      }
      pts.push(bot[vi]);
      if (nrm) nrm.push(nAt(-Math.PI / 2));
      prof.set(vi, pts);
      pNrm.set(vi, nrm);
    }
    for (const e of bEdges) {
      const Pa = prof.get(e.a), Pb = prof.get(e.b);
      const Na = pNrm.get(e.a), Nb = pNrm.get(e.b);
      for (let k = 0; k < N; k++) {
        // `n` is one normal per CORNER, in the face's own vertex order. Only
        // the rim carries it; every other face falls through to the face
        // normal, which is what keeps the flat sheets flat.
        const f = { v: [Pb[k], Pa[k], Pa[k + 1], Pb[k + 1]], m: e.m, part };
        if (Na && Nb) f.n = [Nb[k], Na[k], Na[k + 1], Nb[k + 1]];
        OF.push(f);
      }
    }
    // outward (per part): the sides + rim are coherent by construction, so
    // one signed volume decides the global flip
    let vol = 0;
    for (let fi = fStart; fi < OF.length; fi++) {
      const p = OF[fi].v.map(i => OV[i]);
      for (let k = 1; k + 1 < p.length; k++) {
        const [a, b, c] = [p[0], p[k], p[k + 1]];
        vol += a[0] * (b[1] * c[2] - b[2] * c[1])
             - a[1] * (b[0] * c[2] - b[2] * c[0])
             + a[2] * (b[0] * c[1] - b[1] * c[0]);
      }
    }
    // THE FLIP REORDERS THE AUTHORED NORMALS AND DOES NOT NEGATE THEM, and
    // getting that backwards is the one way this whole change goes silently
    // wrong. `n` is a GEOMETRIC outward normal — built from (ny, nz), which
    // is oriented away from the face's own centroid, and from the profile's
    // own x — so it is already correct whichever way the winding came out.
    // What the flip changes is the CORNER ORDER, so `n` has to be reordered
    // to stay with its vertex; negating it as well would point the rim
    // inward on exactly the parts the flip exists to fix.
    // (GATE FIN forces this branch — no fin or stab built today reaches it.)
    if (vol < 0)
      for (let fi = fStart; fi < OF.length; fi++) {
        OF[fi].v.reverse();
        if (OF[fi].n) OF[fi].n.reverse();
      }
  }
  return { V: OV, F: OF };
}

// ---- THE HORIZONTAL TAIL RIDES THE SAME MODEL ------------------------------
// (user ruling: the fin is the base for the stabilizer + elevator, and both
// the Cub's and the 172's tailplanes are this sheet WITHOUT the dorsal — the
// Cub's rounded planform is literally the FIN_CUB shape, the 172's taper is
// the corner sliders with the bulges at zero.) The fin builds in the (y, z)
// plane; a stab is the same finished solid laid FLAT: span = the fin's
// root->tip axis, thickness goes vertical, and the surface mirrors across
// the centreline. sRef is the fin-space root line (the flat "deck" the
// sheet was built against), so the root lands at rootX exactly.
// side +1 = right (a reflection — faces reverse to stay outward), -1 = left
// (two reflections = a rotation — winding survives).
// `cant` (2026-09-04, the V-tail): the laid-flat panel rotates about its own
// ROOT LINE by that many radians, tip up, before the mirror — span x goes to
// (cos, sin), thickness y to (-sin, cos). A rotation keeps the winding, so the
// side rule below is untouched; 0 (the default) takes the old branch and is
// bit-identical to every stab built before the option existed.
function finToStab(m, opts) {
  const side = (opts.side || 1) >= 0 ? 1 : -1;
  const rootX = opts.rootX || 0, stabY = opts.stabY || 0;
  const sRef = opts.sRef || 0, zOff = opts.zOff || 0;
  const cant = opts.cant || 0, cC = Math.cos(cant), sC = Math.sin(cant);
  // T2.3 (140): THE INCIDENCE — a pitch about the root's leading edge
  // (opts.incZ, in the mesh's own frame), leading edge UP for a positive
  // angle, applied BEFORE the lay so the cant and the side rule are
  // untouched; 0 (every stab before) is the identity map exactly
  const inc = opts.inc || 0, cI = Math.cos(inc), sI = Math.sin(inc);
  const zP = opts.incZ || 0;
  const pitch = p => inc
    ? [p[0] * cI + (p[2] - zP) * sI, p[1], zP + (p[2] - zP) * cI - p[0] * sI]
    : p;
  const V = m.V.map(p0 => { const p = pitch(p0); return cant
    ? [side * (rootX + (p[1] - sRef) * cC - p[0] * sC),
       stabY + (p[1] - sRef) * sC + p[0] * cC, p[2] + zOff]
    : [side * (rootX + (p[1] - sRef)), stabY + p[0], p[2] + zOff]; });
  // G317: a face's built normals ride the lay — the same map as the
  // positions', less the translation, and reversed with the winding
  const nPitch = n => inc ? [n[0] * cI + n[2] * sI, n[1], n[2] * cI - n[0] * sI] : n;
  const nMap = n0 => { const n = nPitch(n0); return cant
    ? [side * (n[1] * cC - n[0] * sC), n[1] * sC + n[0] * cC, n[2]]
    : [side * n[1], n[0], n[2]]; };
  const F = m.F.map(f => {
    const o = { v: side > 0 ? f.v.slice().reverse() : f.v.slice(), m: f.m, part: f.part };
    if (f.n) o.n = (side > 0 ? f.n.slice().reverse() : f.n.slice()).map(nMap);
    return o;
  });
  return { V, F };
}

// T2.3 (140): the root chord's LEADING EDGE in the fin mesh's own frame —
// the most forward vertex on the root line (p[1] within 5 mm of it) — the
// point the incidence pitches about, so the seat and the stab's height row
// keep their meaning at the leading edge
function stabIncZ(m, rootLine) {
  let z = -Infinity;
  for (const p of (m && m.V) || []) if (Math.abs(p[1] - rootLine) < 0.005 && p[2] > z) z = p[2];
  return isFinite(z) ? z : 0;
}

// the fuselage centreline polylines from a built cage mesh: top is the deck
// the fin rides, bot the keel its extension anchors to. Faces filtered by
// isSkin(mat) — the airframe contract's lesson: with the interior on, an
// unfiltered sweep would put the dash in the deck. Interpolators clamp to
// their ends; .z0/.z1 report the polyline's domain (z0 = the tail cap, which
// is also finProjectRoot's zMin).
function finCentreline(mesh, isSkin) {
  const pts = [], seen = new Set();
  for (const f of mesh.F) {
    if (isSkin && !isSkin(f.m)) continue;
    for (const i of f.v) {
      const [x, y, z] = mesh.V[i];
      if (Math.abs(x) > 1e-4) continue;
      const k = Math.round(z * 1e5) + '_' + Math.round(y * 1e5);
      if (seen.has(k)) continue;
      seen.add(k);
      pts.push([z, y]);
    }
  }
  if (!pts.length) return null;
  pts.sort((a, b) => a[0] - b[0]);
  // split the points into the TOP surface (the deck) and the BOTTOM (the
  // keel) by each point's position in its z-neighbourhood. A per-z-bucket
  // max alone put KEEL points on the deck wherever a keel station had no
  // deck twin at the same z — the box booms hid it (every ring carries
  // both), the sailplane's drooping aero nose interleaved them and the
  // dorsal rode a 1.07-unit sawtooth (user report).
  const W = 0.3;
  const top = [], bot = [];
  for (let i = 0; i < pts.length; i++) {
    const [z, y] = pts[i];
    let lo = 1e9, hi = -1e9;
    for (let j = i; j >= 0 && pts[j][0] > z - W; j--) {
      lo = Math.min(lo, pts[j][1]); hi = Math.max(hi, pts[j][1]);
    }
    for (let j = i; j < pts.length && pts[j][0] < z + W; j++) {
      lo = Math.min(lo, pts[j][1]); hi = Math.max(hi, pts[j][1]);
    }
    const conv = hi - lo < 0.05;          // a converged tip is both
    if (conv || y >= (lo + hi) / 2) top.push([z, y]);
    if (conv || y < (lo + hi) / 2) bot.push([z, y]);
  }
  const fn = (arr, pickMax) => {
    const m = new Map();
    for (const [z, y] of arr) {
      const k = Math.round(z * 1e5);
      if (!m.has(k) || (pickMax ? y > m.get(k) : y < m.get(k))) m.set(k, y);
    }
    const ps = [...m.entries()].map(([k, y]) => [k / 1e5, y])
      .sort((a, b) => a[0] - b[0]);
    const at = z => {
      if (z <= ps[0][0]) return ps[0][1];
      if (z >= ps[ps.length - 1][0]) return ps[ps.length - 1][1];
      let i = 0;
      while (ps[i + 1][0] < z) i++;
      const [za, ya] = ps[i], [zb, yb] = ps[i + 1];
      return ya + (yb - ya) * (z - za) / (zb - za);
    };
    at.z0 = ps[0][0]; at.z1 = ps[ps.length - 1][0];
    return at;
  };
  const T = fn(top, true);
  return { top: T, bot: fn(bot, false), z0: T.z0, z1: T.z1 };
}

// ---- the slider layer ------------------------------------------------------
// identity: finSpec(FIN_PARAMS) rebuilds the sketch bit-exactly (no deck)
const FIN_PARAMS = {
  finDorsal: 1,     // the dorsal (leadingA/B + the fwd root strand) — the
                    // Cub tail deletes it and roots the LE at the fin proper
  finRootGuard: 1,  // 1 = the sketch's doubleLoopH pair (the identity);
                    // 0 = single creased root, the hi strand economised away
  finKeel: 1,       // the optional keel extension (the sketch has it)
  finCrA: 0,        // section A crease, 0..3 (the sketch is uncreased)
  finCrB: 0,        // section B crease
  finTipZ: 0, finTipY: 0,     // tip corner, fore-aft / up-down
  finAftZ: 0, finAftY: 0,     // top-aft corner
  finBaseZ: 0, finBaseY: 0,   // rudder-base corner (corner ONLY — the keel
                              // row at the tailpost stays put)
  finMidY: 0,       // mid row up-down
  finUY: 0,         // u row up-down
  finRootFwd: 0,    // the root's forward point (the front column station)
  finLEZ: 0,        // dorsal-less LE root corner fore-aft (from column C)
  finLEY: 0,        // ...and up-down (from the u row)
  // the shoulder's offsets from the tip / the mid row; defaults ARE the
  // fiche (computed from it, so the identity moves nothing)
  finShoulderZ: FIN_DEFAULT.zShoulder - FIN_DEFAULT.zTip,
  finShoulderY: FIN_DEFAULT.yShoulder - FIN_DEFAULT.yMid,
  finTopY: 0,       // top guard pair, bulge above the tip->top-aft chord
  finTERoot: 0,     // TE bulges aft of the top-aft -> base chord, per row
  finTEU: 0,
  finTEMid: 0,
  // corner sharpness, 0 round .. 3 crisp (semi-sharp vertex weights)
  finSharpTip: 0, finSharpAft: 0, finSharpBase: 0,
  finSharpShoulder: 0, finSharpLE: 0,
  // THE MACRO TIER (TAIL CHANTIER 2 P3), in the wing's vocabulary: the
  // builder's numbers over the thirty corner fields. Identity defaults —
  // 1 is the drawn sheet, 0 sweep, the hinge at the fiche's own share of
  // the root chord (EXACTLY that number, so finSpec({}) stays the identity)
  finHeight: 1,       // × the sheet's height over the root line
  finChord: 1,        // × the chord, about the hinge
  finChordTip: 1,     // the tip chord as a fraction of the root's (about the hinge)
  finSweep: 0,        // degrees of shear, the post raking with it
  finHinge: (FIN_DEFAULT.zH1 - FIN_DEFAULT.zTE) / (FIN_DEFAULT.zC - FIN_DEFAULT.zTE),
                      // the rudder's share of the root chord (0.2074 = the fiche)
};

function finSpec(P) {
  const g = k => (P && P[k] !== undefined) ? P[k] : FIN_PARAMS[k];
  return {
    dorsal: Math.round(g('finDorsal')),
    rootGuard: Math.round(g('finRootGuard')),
    keelExt: Math.round(g('finKeel')),
    crA: g('finCrA'), crB: g('finCrB'),
    tipZ: g('finTipZ'), tipY: g('finTipY'),
    aftZ: g('finAftZ'), aftY: g('finAftY'),
    baseZ: g('finBaseZ'), baseY: g('finBaseY'),
    midY: g('finMidY'), uY: g('finUY'),
    rootFwd: g('finRootFwd'),
    leZ: g('finLEZ'), leY: g('finLEY'),
    shoulderZ: g('finShoulderZ'), shoulderY: g('finShoulderY'),
    topY: g('finTopY'),
    teRoot: g('finTERoot'), teU: g('finTEU'), teMid: g('finTEMid'),
    sharpTip: g('finSharpTip'), sharpAft: g('finSharpAft'),
    sharpBase: g('finSharpBase'), sharpShoulder: g('finSharpShoulder'),
    sharpLE: g('finSharpLE'),
    height: g('finHeight'), chord: g('finChord'), chordTip: g('finChordTip'),
    sweep: g('finSweep'), hinge: g('finHinge'),
    deck: null,
  };
}

// THE CUB TAIL — the user's second reference cage (tools/_fin_cub_ref.obj,
// from Downloads/finCub.obj 2026-08-25): the same topology family with the
// dorsal deleted, reproduced by these settings alone. The numbers are solved
// from the reference by tools/_fin_check.js's own formulas and asserted
// there against the file, so they cannot silently drift.
const FIN_CUB = {
  finDorsal: 0, finKeel: 1, finCrA: 0, finCrB: 0,
  finTipZ: -0.371031, finTipY: -0.601326,
  finAftZ: 0.072501, finAftY: -0.780444,
  finBaseZ: -0.358237, finBaseY: 0.140736,
  finMidY: -0.455461, finUY: -0.191163,
  finLEZ: -0.349707, finLEY: 0,
  finShoulderZ: 0.284833, finShoulderY: 0,
  finTopY: 0.082651,
  finTERoot: -0.146812, finTEU: -0.177424, finTEMid: -0.153038,
};

// THE STRAIGHT FIN (TAIL CHANTIER 2 P3, the `finArch` starter's second
// option): a straight-tapered fin with crisp corners — the LE one line from
// the root corner through the shoulder to the tip, the top one line, the TE
// the plain top-aft → base chord, no dorsal, the keel tab on. There is no
// reference OBJ for it, so the dict is FROZEN here (the shoulder station
// solved once so the shoulder sits ON the LE line: 0.305521) and GATE FIN
// holds it straight — unfrozen, a solved dict drifts (the G19 sailplane
// lesson). Every key FIN_CUB lacks is stated, so the starter's delta set is
// complete and a previous pick leaves nothing behind.
const FIN_STRAIGHT = {
  finDorsal: 0, finKeel: 1, finCrA: 0, finCrB: 0,
  finTipZ: -0.20, finTipY: -0.30,
  finAftZ: 0, finAftY: -0.30,
  finBaseZ: 0, finBaseY: 0,
  finMidY: -0.20, finUY: 0,
  finRootFwd: 0,
  finLEZ: -0.10, finLEY: 0,
  finShoulderZ: 0.305521, finShoulderY: 0,
  finTopY: 0,
  finTERoot: 0, finTEU: 0, finTEMid: 0,
  finSharpTip: 3, finSharpAft: 3, finSharpBase: 3, finSharpShoulder: 0, finSharpLE: 3,
};

// THE STAB READS THE FIN'S GRAMMAR THROUGH THIS MAP (TAIL CHANTIER 2, P0:
// moved here from _cage_stab.js so it has ONE home — the stab layer, the
// headless tail and the sweep all read it; a copy in a bench drifted). The
// stab is the fin model laid flat (G23): every st* row is a fin row under
// another name, and the layer composes its spec through this map and
// nothing else. A new st* macro is a new entry here.
const ST2FIN = {
  stRootGuard: 'finRootGuard',
  stTipZ: 'finTipZ', stTipY: 'finTipY',
  stAftZ: 'finAftZ', stAftY: 'finAftY',
  stBaseZ: 'finBaseZ', stBaseY: 'finBaseY',
  stMidY: 'finMidY', stUY: 'finUY',
  stRootFwd: 'finRootFwd',
  stLEZ: 'finLEZ', stLEY: 'finLEY',
  stShoulderZ: 'finShoulderZ', stShoulderY: 'finShoulderY',
  stTopY: 'finTopY',
  stTERoot: 'finTERoot', stTEU: 'finTEU', stTEMid: 'finTEMid',
  stSharpTip: 'finSharpTip', stSharpAft: 'finSharpAft',
  stSharpBase: 'finSharpBase', stSharpShoulder: 'finSharpShoulder',
  stSharpLE: 'finSharpLE',
  // the macro tier (P3): the wing's words on both surfaces
  stSpan: 'finHeight', stChord: 'finChord', stChordTip: 'finChordTip',
  stSweep: 'finSweep', stHinge: 'finHinge',
};

// ---- THE MEASURE (TAIL CHANTIER 2, P0: the layers measure, the join reads)
// The drawn sheet's areas and chords — pure mesh arithmetic on the
// subdivided, CUT, UNTHICKENED sheet (one face per patch of skin; the
// thickened solid would count both sides and the rim). Until this, the
// join measured a bounding box and the flown area was the RULE's: eleven
// times the drawn area reached the same Sh (TAIL-PHYSICS-AUDIT D1).
//
// Faces are classed by `part` ('rudder' = the control surface, set by
// finCutMesh; absent = uncut, everything fixed) and by material (leadingA/B
// = the dorsal fairing, optionalKeelExtension = the keel tab). Lengths ×FS,
// areas ×FS² — METRES when FS is the build's scale; FS rides along so no
// reader has to guess the unit.
//   area        every face
//   areaCtl     the control surface (rudder / elevator)
//   areaDorsal  the dorsal (a stall-delay device — textbook Sv excludes it)
//   areaKeel    the keel extension tab (the cutter files it with the RUDDER
//               — the drawn rudder swings it — so it counts in areaCtl too)
//   areaProper  area − dorsal − keel (the fin proper + its control)
//   areaTail    area − dorsal: what Sv (and Sh) count — ruling (l), the
//               keel in, the dorsal out
//   ctlFrac     areaCtl / areaTail — the area-weighted mean chord fraction
//               of the moving surface, the honest input to a single-tau
//               flap model
//   y0, y1      the proper sheet's extent along the span direction (fin-
//   span        space y; the stab lays this into its own x)
//   z0, z1      the proper sheet's chordwise extent — chordBox = z1 − z0 is
//   chordBox    what the join measured before P1 (the dorsal excluded here)
//   chordMean   areaProper / span (the rule's own definition of a chord)
//   chordRoot   chordAt(0)
//   chordAt(t)  the sheet's chord at span station t (metres from y0): a
//               slice of the proper faces, so a tapered planform reads its
//               own taper (the frame's strips read this)
//   hinge       { z: the hinge plane at the root, fin-space z; zM: ×FS;
//               line: [[y0, z0], [y1, z1]] root → top, fin space; lineM:
//               the same ×FS } — the line the control turns about,
//               DECLARED, so no reader has to infer it from the surface's
//               own vertices (a horn-balanced rudder's forward-most
//               vertices are the horn, not the hinge). A swept sheet's
//               post rakes, so the LINE is the primitive; z is its root
//   cut         the cut mode the sheet was built with (0 uncut, 1 hinge, 2
//               horn)
//   keel        FIN-KEEL (21 Dec, the user: "apply the tail fix straight away"): WHERE THE KEEL TAB IS DRAWN - null
//               without one; else { yc, zc: its area centroid; y0, y1, z0, z1: its extent } (fin space, x FS). The
//               proper sheet's extent above leaves it out, so the join can say how far under the fin root it hangs
//               and fly it there (the frame spread its area over the proper fin, above the post)
// sheet: { V, F }; opts: { FS, zCut, cut, hingeLine }
function finMeasure(sheet, opts) {
  const FS = (opts && opts.FS) || 1;
  const DORSAL = new Set(['leadingA', 'leadingB']);
  const KEEL = 'optionalKeelExtension';
  const V = sheet.V;
  const faceArea = f => {                  // Newell: any planar polygon
    let nx = 0, ny = 0, nz = 0;
    const n = f.v.length;
    for (let i = 0; i < n; i++) {
      const a = V[f.v[i]], b = V[f.v[(i + 1) % n]];
      nx += (a[1] - b[1]) * (a[2] + b[2]);
      ny += (a[2] - b[2]) * (a[0] + b[0]);
      nz += (a[0] - b[0]) * (a[1] + b[1]);
    }
    return 0.5 * Math.hypot(nx, ny, nz);
  };
  const proper = f => !DORSAL.has(f.m) && f.m !== KEEL;
  let area = 0, ctl = 0, dorsal = 0, keel = 0;
  let y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  let kY = 0, kZ = 0, kY0 = Infinity, kY1 = -Infinity, kZ0 = Infinity, kZ1 = -Infinity;   // FIN-KEEL
  const faceCent = f => {                  // a polygon's area centroid (a fan from its first vertex), fin space y, z
    let A = 0, cy = 0, cz = 0; const p0 = V[f.v[0]];
    for (let i = 1; i + 1 < f.v.length; i++) {
      const p1 = V[f.v[i]], p2 = V[f.v[i + 1]];
      const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
      const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
      const a = 0.5 * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
      A += a; cy += a * (p0[1] + p1[1] + p2[1]) / 3; cz += a * (p0[2] + p1[2] + p2[2]) / 3;
    }
    return A > 0 ? [cy / A, cz / A] : [p0[1], p0[2]];
  };
  for (const f of sheet.F) {
    const a = faceArea(f);
    area += a;
    if (DORSAL.has(f.m)) { dorsal += a; continue; }
    if (f.m === KEEL) {
      keel += a; if (f.part === 'rudder') ctl += a;
      const c = faceCent(f); kY += a * c[0]; kZ += a * c[1];   // FIN-KEEL: where it is drawn
      for (const i of f.v) {
        const p = V[i];
        kY0 = Math.min(kY0, p[1]); kY1 = Math.max(kY1, p[1]); kZ0 = Math.min(kZ0, p[2]); kZ1 = Math.max(kZ1, p[2]);
      }
      continue;
    }
    if (f.part === 'rudder') ctl += a;
    for (const i of f.v) {
      const p = V[i];
      if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1];
      if (p[2] < z0) z0 = p[2]; if (p[2] > z1) z1 = p[2];
    }
  }
  // the chord at a span station: every proper edge crossing the plane
  // y = const, the extreme z of the crossings
  const chordAt = t => {
    const y = y0 + t / FS;
    let lo = Infinity, hi = -Infinity;
    for (const f of sheet.F) {
      if (!proper(f)) continue;
      const n = f.v.length;
      for (let i = 0; i < n; i++) {
        const a = V[f.v[i]], b = V[f.v[(i + 1) % n]];
        const da = a[1] - y, db = b[1] - y;
        if ((da < 0 && db < 0) || (da > 0 && db > 0)) continue;
        if (da === db) {                     // the edge lies IN the plane
          if (a[2] < lo) lo = a[2]; if (a[2] > hi) hi = a[2];
          if (b[2] < lo) lo = b[2]; if (b[2] > hi) hi = b[2];
          continue;
        }
        const z = a[2] + (b[2] - a[2]) * da / (da - db);
        if (z < lo) lo = z; if (z > hi) hi = z;
      }
    }
    return hi > lo ? (hi - lo) * FS : 0;
  };
  const pr = area - dorsal - keel, tail = area - dorsal;
  const span = y1 > y0 ? (y1 - y0) * FS : 0;
  return {
    FS,
    area: area * FS * FS, areaCtl: ctl * FS * FS,
    areaDorsal: dorsal * FS * FS, areaKeel: keel * FS * FS,
    areaProper: pr * FS * FS, areaTail: tail * FS * FS,
    ctlFrac: tail > 0 ? ctl / tail : 0,
    y0: y0 * FS, y1: y1 * FS, span,
    z0: z0 * FS, z1: z1 * FS, chordBox: z1 > z0 ? (z1 - z0) * FS : 0,
    chordMean: span > 0 ? pr * FS * FS / span : 0,
    chordRoot: chordAt(0),
    chordAt,
    hinge: (opts && opts.zCut != null)
      ? { z: opts.zCut, zM: opts.zCut * FS,
          line: opts.hingeLine || null,
          lineM: opts.hingeLine ? opts.hingeLine.map(p => [p[0] * FS, p[1] * FS]) : null }
      : null,
    cut: (opts && opts.cut != null) ? Math.round(opts.cut) : (ctl > 0 ? 1 : 0),
    keel: keel > 0 ? { yc: kY / keel * FS, zc: kZ / keel * FS,
                       y0: kY0 * FS, y1: kY1 * FS, z0: kZ0 * FS, z1: kZ1 * FS } : null,
  };
}

// ---- THE ROOT ON A FITTING (G307, the fitment study P3) --------------------
// A tube boom carries its tail on bolted saddles, so the fin's root has to
// land on the saddle's PLATE and not on the tube's crown: `deckOnFitting`
// lifts a deck's top line by the fitting's height (the bottom line is the
// tube's still — the ventral roots on it), and `rootKeys` names the root
// loop's vertices the way `cutKeys` names the slot's, so finThicken keeps
// the root rim SQUARE on the plate (the rounded rim bulged a half-thickness
// into the tube).
function deckOnFitting(deck, h) {
  if (!deck || !(h > 0)) return deck;
  return Object.assign({}, deck, { top: z => deck.top(z) + h });
}
function rootKeys(m) {
  const out = new Set();
  if (!m || !m.finRootLo) return out;
  for (const [a, b] of m.finRootLo) { out.add(keyOf(m.V[a])); out.add(keyOf(m.V[b])); }
  return out;
}

const API = { FIN_DEFAULT, FIN_PARAMS, FIN_CUB, FIN_STRAIGHT, FIN_MATS, FIN_BOUNDARY_W,
              ST2FIN,
              buildFin2, finSpec, finProjectRoot, finCentreline,
              finCutMesh, finThicken, finToStab, stabIncZ, finMeasure,
              deckOnFitting, rootKeys };
if (typeof module !== 'undefined' && module.exports) module.exports = API;
if (typeof window !== 'undefined') window.FIN_GEN = API;
})();
