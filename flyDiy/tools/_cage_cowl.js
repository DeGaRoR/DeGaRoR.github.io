// CAGE COWL LAYER — the cowl and the propeller, on the nose of the aeroplane.
//
// The cowl generator was developed standalone on the web and ported verbatim
// into _cowl_gen.js (checked bit-exact against the original by
// _cowl_check.js). This is the half that makes it part of the aeroplane rather
// than a bench exhibit: it bolts the cowl to the cage's own ENGINE FACE and
// hangs the propeller off the front of it.
//
// WHERE IT GOES, and why it is not a guess. The cage already emits the nose
// aperture — the flat face the engine bolts to — and MARKS those faces at
// emission with `capFace` so they survive subdivision (G13: "the engine nose
// grid has no distinctive material, so marks not materials"). This layer reads
// that mark. So the cowl sits on the firewall the fuselage actually has, and
// follows it when the nose is edited, instead of being placed at a station
// somebody typed in.
//
// AND ITS AFT SECTION IS THAT FACE. A cowl's back end is the firewall; those
// are not two numbers that ought to agree, they are one number. `fitNose`
// takes the aperture's own half-width and half-height, so a wider nose gives a
// wider cowl with nothing to keep in step by hand.
//
// FRAMES. The cowl generator works with the firewall at z = 0 and runs FORWARD
// in +z; the cage's nose is +z too, so the group only has to be translated to
// the aperture. Everything here is metric and unscaled — the cowl was authored
// in metres and the aeroplane is worn at planeScale, the crew layer's rule.
//
// Load after _cage_gen (needs the mesh) and before _cage_ui; chains PAGE.post.
'use strict';
(() => {

const PAGE = window.CAGE_PAGE || (window.CAGE_PAGE = {});
const CW = window.COWL_GEN, CG2 = window.CAGE2, EG = window.ENG_GEN,
      GG = window.GEAR_GEN;
if (!CW) { console.error('cage cowl layer: _cowl_gen.js not loaded'); return; }

// ---- parameters -----------------------------------------------------------
// THE TOOL'S OWN PANEL, from _cowl_rows.js — every control it declares, with
// its label, range and relevance condition, extracted rather than retyped.
//
// The first cut of this file hand-picked ~35 keys and three of them ('apY',
// 'apSpread', 'apN') are not parameters of the cowl at all. An unknown key
// makes no row and no noise, so the aperture OFFSETS and two thirds of the
// chin scoop were simply absent — and a scoop driven by three of its nine
// numbers renders badly, because the other six are whatever the preset left.
const ROWS = window.COWL_ROWS || [];
// The aft termination is the BENCH'S STUB FUSELAGE (its own group in the
// tool). This page has a real fuselage and does not draw it, so its controls
// would move nothing. g_mesh's one row (detail) moved to the page's
// polycount group (G28); the spinner and propeller groups moved to the
// ENGINE layer (G29 — they are the engine's children now), which re-homes
// their rows and builds their meshes. Their VALUES still ride through
// CW.P (SHOWN keeps them), so the tool stays one parameter set.
const SKIP_GROUPS = new Set(['g_mesh', 'g_spin', 'g_prop']);
// THE NACELLE (2026-09-04, the user: "the original engine cage/bench tool had
// a nacelle generator, can we have this back please?"): the bench's
// termination group is back — `aftMode` (blend / tail cone), `tailLen`,
// `tailDrop` — for a cowl on a synthetic face (a pylon, a nacelle). The
// fuselage stub and the bench's pylon-and-wing-stub scenery stay out.
const NACELLE_SKIP = new Set(['stubLen', 'pylon']);

const SHOWN = [];
for (const g of ROWS) {
  for (const r of g.rows)
    if (CW.P[r.k] !== undefined && !(g.id === 'g_aft' && NACELLE_SKIP.has(r.k)))
      SHOWN.push(r.k);
}
// WS-518: scoop 2's keys with no slider of their own (the angle, the size and length factors: the generator still reads them)
for (const k of ['scoop2On', 'scoop2Az', 'scoop2K', 'scoop2Rev', 'scoop2Z', 'scoop2Depth', 'scoop2L', 'scoop2Y']) if (CW.P[k] !== undefined && !SHOWN.includes(k)) SHOWN.push(k);
// SEALED BY DEFAULT (G213, the user: "the match to the nose cone section
// should be deactivated by default"): the firewall SIZE is always the
// fuselage's, the SECTION is the builder's — so every section row is live
// from the first click. A birth still seeds the section from the fuselage
// once (see `sectionFromFace` in PAGE.post), and `fitted` is one click away
// for a builder who wants the body to keep winning.
// CABIN-CRAFT (2026-11-02): ROWS ABSENT AT THEIR DEFAULT (the G3570 floor-height rule). The firewall's width by level
// is NOT in the defaults table: the file states every row the page knows (G377), so a defaulted row would ride into
// every saved build and move every key the game hashes it by. A build that never moved it carries no key; the row
// shows its `absent` value, and the generator is handed that value whenever the key is absent (below).
// G3914: the nacelle inlet's rows too - absent at their defaults (no saved build gains a key)
const ABSENT_AT = { apLift: 0, wAftTop: 1, wAftBot: 1, inletOn: 0, inletW: 0.42, inletH: 0.42, inletLip: 0.014, inletDuct: 0.22, inletY: 0,
  faceRing: 0, waistF: null,
  exitGap: 0, exitSpan: 140, exitLen: 0.45, exitHold: 0, keelShoulder: null, keelRound: null, deckShoulder: null, deckRound: null, scoopFollow: 0, scoopDepth: null, scoopHold: 0, scoopWFit: 0, scoopTaperH: 1, scoopTaperW: 1, scoopRev: 0, scoopTop: 0, scoopAft: 0, scoop2On: 0, scoop2Az: 90, scoop2K: 1, scoop2Rev: 0, scoop2Z: null, scoop2Depth: 1 / 6, scoop2L: 1, scoop2Y: null, scoop2Len: null, scoop2W: null, scoop2H: null, scoop2Hold: null, scoop2TaperH: null, scoop2TaperW: null, scoop2Sq: null, scoop2Ap: null, scoop2Follow: null, scoop2Rake: null, scoop2LipH: null, scoop2LipDepth: null, scoop2Duct: null, lobeCount: 0, lobeT2: null, lobeStream: 0, lobeNose: 0.94, lobeTail: 0.04, partArc: 0, podFit: 0, cylOn: 0, cylAz: 0, cylOff: 0.3, cylR: 0.12, cylZ0: 0.1, cylZ1: 0.4, cylNose: 0.1, cylTail: 0.15, cylRin: 0, cylOffIn: null, cylBlend: 0.025, cylOgive: 0, cylProfile: 0, cylFront: 0.7, cylInlet: 0, cylVert: 1, cylSq: 0.5, cylLipT: null, cylDuctLen: null, cylDuctEnd: null, cylDuctBack: null, lidRW: null, lidRTop: null, lidRBot: null, exRampH: 0.04, exCut: 0, exCutSpan: 50, exCutLen: 0.12, exCutAz: 270,
  gillOn: 0, gillN: 6, gillZ: 0.35, gillY: 0.5, gillL: 0.22, gillH: 0.12, gillSlant: 25, gillLip: 0.012, gillT: 0.004, tailHold: 0, inletBand: 0, gillUp: null,
  holeN: 0, holeShape: 0, holeProj: 0, holeZ: 0.25, holePitch: 0.15, holeY: 0, holeW: 0.14, holeH: 0.10, holeR: 0.02, holeTopK: 1, holeSkew: 0,   // WS-522: the cut-outs
  grilleOn: 0, grilleN: 9, grilleBar: 0.012, grilleSet: 0.03, grilleHBar: 1, capOn: 0, capR: 0.032, capBack: 0.07,
  grilleNum: 0, grilleNumH: 0.5, grilleRows: 0, lampOn: 0, lampR: 0.085, lampGap: 0.06, lampY: 0.05, lampBack: 0.10, lampIn: 0, blinkOn: 0, blinkY: 0 };   // PROPER-COWLS: the exit   // PROPER-COWLS: faceRing, waistF (null = follows waist)   // (PETREL-LS: tailHold, the tail cone's held height; inletBand, the inlet's even band)
const cowlDef = { cowlOn: 1, fitNose: 2, cowlGap: 0.0 };
for (const k of SHOWN) if (!(k in ABSENT_AT)) cowlDef['cw_' + k] = CW.P[k];
PAGE.defaults = Object.assign(cowlDef, PAGE.defaults || {});

// ---- panel ----------------------------------------------------------------
// the 'material' names entry is an extraction artifact (the tool built
// them at runtime) — the real list lives in CW.MATERIALS
const rowNames = r => r.k === 'material' && CW.MATERIALS
  ? CW.MATERIALS.map(mm => mm.name) : r.names;
// THE ROW'S OWN `when` RIDES ON THE ROW (G213). The tool's conditions are
// source over its own P (`P.lidMode===0`); the panel keeps the same values
// under `cw_` keys, so the text is rewritten onto that copy and compiled
// into the row's opts — which is what _cage_ui's applyRowVis AND the game's
// inspector (editor.js applyVis) both read. Before this the conditions were
// applied here by writing `display` on the DOM row, and the inspector, which
// decides display from the row's opts, put every hidden row straight back:
// the nose ring radius under a matched ring, the roll depth under a plain
// cut, all five pair rows under a single inlet — a page of sliders that
// moved nothing (the user: "lots of sliders do nothing").
const panelWhen = src => {
  try { return new Function('P', 'return (' + src.replace(/P\.(\w+)/g, '+P.cw_$1') + ');'); }
  catch (e) { return null; }           // a condition that will not compile never hides
};
const groupItems = g => g.rows
  .filter(r => CW.P[r.k] !== undefined && !(g.id === 'g_aft' && NACELLE_SKIP.has(r.k)))
  .map(r => {
    const it = ['cw_' + r.k, r.label, r.lo,
                r.k === 'material' && CW.MATERIALS ? CW.MATERIALS.length - 1
                                                   : r.hi,
                r.step, rowNames(r)];
    const w = r.when ? panelWhen(r.when) : null;
    const o = {};
    if (w) o.when = w;
    if (r.k in ABSENT_AT && ABSENT_AT[r.k] != null) o.absent = ABSENT_AT[r.k];      // CABIN-CRAFT
    // WS-519: absent, a following scoop's top sits a third of its half-height inside the skin (null above, so the cowl
    // computes h/3 itself, to the bit; the row shows the third)
    if (r.k === 'scoopDepth') o.absent = 1 / 3;
    // PROPER-COWLS: the front's waist FOLLOWS the firewall's (the follow box, ticked while the key is absent)
    if (r.k === 'waistF') o.follow = () => (LP() && LP().cw_waist != null ? +LP().cw_waist : null);
    if (r.k === 'lidRW' || r.k === 'lidRTop' || r.k === 'lidRBot')
      o.follow = () => (LP() ? (+LP().cw_lidMode === 1 ? +LP().cw_spinR + +LP().cw_lidGap : +LP().cw_lidR) : null);
    if (r.k === 'cylOffIn') o.follow = () => (LP() && LP().cw_cylOff != null ? +LP().cw_cylOff : null);
    if (r.k === 'lobeT2') o.follow = () => (LP() && LP().cw_lobeT != null ? +LP().cw_lobeT : null);
    // WS-518: the side pair's mouth station follows the chin scoop's stretch while its key is absent (the generator says where)
    if (r.k === 'scoop2Z') o.follow = () => (CW.scoop2Station ? CW.scoop2Station() : null);
    if (r.k === 'scoop2Y') o.follow = () => (CW.scoop2Height ? CW.scoop2Height() : null);
    // (the side pair's shape rows: the chin scoop's value while absent)
    { const m = /^scoop2(Len|W|H|Hold|TaperH|TaperW|Sq|Ap|Follow|Rake|LipH|LipDepth|Duct)$/.exec(r.k);
      if (m) o.follow = () => (LP() && LP()['cw_scoop' + m[1]] != null ? +LP()['cw_scoop' + m[1]] : (CW.P['scoop' + m[1]] != null ? +CW.P['scoop' + m[1]] : null)); }
    if (r.k === 'keelShoulder') o.follow = () => (LP() && LP().cw_lidShoulder != null ? +LP().cw_lidShoulder : null);
    if (r.k === 'keelRound') o.follow = () => (LP() && LP().cw_lidRound != null ? +LP().cw_lidRound : null);
    if (r.k === 'deckShoulder') o.follow = () => (LP() && LP().cw_lidShoulder != null ? +LP().cw_lidShoulder : null);
    if (r.k === 'deckRound') o.follow = () => (LP() && LP().cw_lidRound != null ? +LP().cw_lidRound : null);
    if (Object.keys(o).length) it.push(o);
    return it;
  });

const GROUP = ['2b · cowl', [
  ['cowlOn',  'cowl',            0, 1, 1],
  ['fitNose', 'fit to the nose', 0, 2, 1,
   // (short enough for the panel's box, A0 15 Dec: 'free - nothing from the fus...' was cut off there. Free = nothing from
   // the fuselage; fitted = size and section follow it; the third = the size follows, the section is yours)
   ['free, its own shape', 'fitted to the fuselage', 'fitted size, own section'],
   { when: P => +P.cowlOn }],
  // (FIREWALL RULE: only off the body - a pylon, a nacelle - where the face is the engine's own plate)
  ['cowlGap', 'fore / aft (stand-off from the face)', -0.05, 0.15, 0.002,
   { when: P => +P.cowlOn && [2, 3, 5, 6, 7, 8].includes(Math.round(+P.engMount || 0)) }],
  // HEAT-NET H1b (WS-520 1b, the user 22 Dec): ON THE BODY, A GAP between the cowl's aft edge and the firewall - the
  // cowl stands forward by it and the band it opens (aft perimeter x gap) is a way in or out for the engine's air.
  // ABSENT = 0: every saved card's cowl starts at its firewall, as the FIREWALL RULE has it
  ['cowlBodyGap', 'gap to the firewall', 0, 0.05, 0.001,
   { when: P => +P.cowlOn && ![2, 3, 5, 6, 7, 8].includes(Math.round(+P.engMount || 0)), absent: 0 }],
].concat(ROWS.filter(g => !SKIP_GROUPS.has(g.id))
             .map(g => [g.id === 'g_aft' ? 'nacelle' : g.name.toLowerCase(), groupItems(g),
                        g.id === 'g_barrel' || g.id === 'g_bowl' || g.id === 'g_scoop' || g.id === 'g_scoop2' ? 'open' : undefined,
                        // the nacelle rows only mean something off the body
                        g.id === 'g_aft'
                          ? { when: P => +P.cowlOn && [2, 3, 5, 6, 7, 8].includes(Math.round(P.engMount || 0)) }
                          : { when: P => +P.cowlOn }]))];
(PAGE.groupsOverride || (PAGE.groups = PAGE.groups || [])).push(GROUP);

// ---- WHAT IS LOCKED, AND WHAT DOES NOT APPLY ------------------------------
// Two different reasons a control should not be touched, and they read
// differently on purpose:
//   LOCKED    the fuselage is deciding this one — greyed, and its value still
//             shown, because the number is informative even when it is not
//             yours to set
//   HIDDEN    the tool's own `when`: the control does not apply at all in this
//             configuration (an end radius on a cone matched to the spinner)
const LOCK_SIZE = ['aftW', 'aftH'];
const LOCK_SECTION = ['sqAftTop', 'sqAftBot', 'deckH', 'keelH', 'waist'];
const lockedFor = mode =>
  mode === 1 ? LOCK_SIZE.concat(LOCK_SECTION, ['inheritStub'])
  : mode === 2 ? LOCK_SIZE.concat(['inheritStub'])
  : ['inheritStub'];

// HIDDEN is the row's own business now (G213): every relevance condition —
// the tool's, and the ones G28's audit added (the seam, scoop, inlet and
// pair sets behind their master rows) — is declared on the row in
// _cowl_rows.js and compiled into its opts above, so the one pass that
// decides display (applyRowVis, and the inspector's applyVis over it) reads
// it. The stub section rows are gone from the table altogether. This pass
// keeps only the LOCK, which is this page's own knowledge.
let LAST_MODE = 0;                       // Engine 1's fit mode, of the last build
function applyRowStates(mode) {
  LAST_MODE = mode;
  // (ENGUNITS E1: with a unit's own cowl selected the rows are ITS, so are the locks)
  const UU = window.CAGE_UI;
  if (UU && UU.unit > 0) mode = Math.round(+UU.rowP().fitNose || 0);
  const locked = new Set(lockedFor(mode));
  for (const k of SHOWN) {
    const el = document.getElementById('p_cw_' + k);
    if (!el) continue;
    const rowEl = el.parentElement;
    const lock = locked.has(k);
    el.disabled = lock;
    rowEl.style.opacity = lock ? 0.42 : '';
    rowEl.title = lock
      ? 'set by the fuselage — change "fit to the nose" to take it back'
      : '';
  }
}

// THE PANEL MUST READ WHAT THE COWL IS. In `fitted` the body decides the aft
// section, so the sliders that describe it have to follow — otherwise the panel
// shows the last value the builder set while the aeroplane shows another. It
// also means switching fitted -> sealed HANDS OVER the shape the body chose
// rather than snapping back to a stale one.
const FITTED_KEYS = ['aftW', 'aftH', 'sqAftTop', 'sqAftBot',
                     'deckH', 'keelH', 'waist'];
let LIVE_P = null;
window.CAGE_COWL_ROWSTATE = () => applyRowStates(LAST_MODE);
// what a follow row reads: the last build's rows, or the selected engine unit's own (ENGUNITS E1)
function LP() { const UU = window.CAGE_UI; return LIVE_P && UU && UU.unit > 0 ? UU.rowP() : LIVE_P; }
function syncFitted() {
  if (!LIVE_P) return;
  for (const k of FITTED_KEYS)
    if (CW.P[k] !== undefined && LIVE_P['cw_' + k] !== undefined)
      LIVE_P['cw_' + k] = CW.P[k];
  const UI = window.CAGE_UI;
  if (UI && UI.syncSliders) UI.syncSliders();
}

// ---- materials ------------------------------------------------------------
// the powerplant bench's set, rebuilt here: makeMats() lives in that page, not
// in the module, so a second consumer needs its own
// AEROSKIN (G70): a cowl is SHEET METAL on every aeroplane, fabric ones
// included — it is the panel that takes the heat, the oil and a fastener
// every hundred millimetres, and nobody has ever covered one in cloth. So
// `AERO_HARD.cowl` sends the skin to alclad whatever the fuselage behind it
// is made of, which is a statement about aeroplanes rather than a default.
//
// NOT MEMOISED across the switch: `mats()` caches, so the AEROSKIN answer is
// asked for first and the cache below stays exactly the fallback it was.
// THE COWL ALPHA (G29) IS PART OF THE MATERIAL, not something done to it
// afterwards. AEROSKIN materials are POOLED on their look, so mutating one
// in place would reach through the pool into whoever else asked for the same
// finish; the opacity therefore goes into the key, exactly as the cage's own
// sections already pass theirs. The dial has 20 stops, so the pool is bounded
// and every material on it shares one program and one sheet.
const AKC = () => (typeof window !== 'undefined' && window.AEROSKIN) || null;
function cowlMats(cA) {
  const A = AKC(), base = mats(), out = {};
  for (const nm of Object.keys(base)) {
    const b = base[nm];
    // A COWL AGES FASTER THAN WHAT IT IS BOLTED TO. It is the panel that
    // catches the exhaust, the oil weep and every hand that has ever opened
    // it, and — since the streaks live in the surface field and the cowl has
    // none — a higher rate is also the honest way to say "the soot starts
    // here" on the one surface that cannot draw the trail.
    // the cowl SKIN is the builder's to paint (phase C): its own livery
    // section, alclad by default, borrowing the fuselage's colour; the
    // faster ageing rides along. host/dark/steel stay hardware.
    // THE SKIN STAYS TWO-SIDED (G243.3). G243.1 asked for FrontSide so the
    // interior twin could own the back face — but aeroMaterial builds
    // `o.side || DoubleSide`, and THREE.FrontSide is ZERO, so the request
    // was silently DoubleSide all along, the twin was fighting a painted back
    // face on the same depth, and in the GAME (which rebuilds every payload
    // material DoubleSide) the twin covered the nose: black from outside.
    // The twin now sits a millimetre and a half INSIDE the skin instead
    // (see the twins below), which needs nothing from any material's side.
    const side = THREE.DoubleSide;
    if (nm === 'skin' && typeof window !== 'undefined' && window.CAGE_SECMAT) {
      const ms = window.CAGE_SECMAT('cowlSkin',
        { surf: 0, fieldM: 1, side, opacity: cA,
          wearK: 1.5, tint0: b.color.getHex() });
      if (ms) { out[nm] = ms; continue; }
    }
    const m = (A && A.aeroHardMat)
      ? A.aeroHardMat(THREE, 'cowl', nm, b.color.getHex(),
                      { side, opacity: cA,
                        wearK: nm === 'skin' ? 1.5 : undefined })
      : null;
    if (m) { out[nm] = m; continue; }
    // the fallback set is mutated in place as it always was — but not the
    // propeller, which is never see-through
    if (nm !== 'prop') {
      b.transparent = cA < 1; b.opacity = cA; b.depthWrite = cA >= 1;
    }
    out[nm] = b;
  }
  // ---- THE INTERIOR (2026-09-11, the user: "make the interior of the cowl
  // very dark ... paint it same shade as the cowl, but much, much darker,
  // almost black") -----------------------------------------------------
  // Every inward-facing surface of this shell — the firewall fold's return,
  // the inlet throats and ducts — wore the SKIN material, so it caught the
  // sky and read as painted topside seen from the wrong side. A cowl's inside
  // is bare primer under a shell nothing lights; until there is an occlusion
  // pass, a dark albedo is what stands in for the light that never gets in.
  //
  // IT IS THE COWL'S OWN COLOUR, not a constant, and that is the whole point
  // of taking it off the built material rather than writing a hex here: the
  // livery decides `cowlSkin`, so a red cowl gets a dark red inside and an
  // alclad one a dark grey, with nothing to keep in step by hand.
  out.inner = innerOf(out.skin, cA);
  out.innerBack = innerOf(out.skin, cA, true);
  INNER_LAST.push({ skin: out.skin, inner: out.inner, back: out.innerBack, cA });     // G1301 (repaint)
  while (INNER_LAST.length > 16) INNER_LAST.shift();
  return out;
}
// Pooled on the colour and the alpha, like every other material here: the
// cowl rebuilds on every slider drag and a fresh material per drag is a leak
// with a shader compile attached. Never disposed — `dispose` above takes
// geometries only.
const INNER_POOL = new Map();
// G1301 (GARAGE-LAG-2): A REPAINT DARKENS THE TWINS AGAIN. The editor's paint rows swap the materials the factories
// hand out (_cage_ui.js repaint) and know nothing of a colour a layer DERIVES from one: the twins' dark is 6 % of
// the skin's albedo. The repaint hands each hook its swap (old material -> new); a twin whose skin moved takes
// innerOf over the new skin - the same call, the same pool, as the build that made it.
// INNER_LAST: the (skin, inner, inner back, alpha) sets the last builds derived; a mesh wearing one of those inners
// (or the game's understudy of one) takes the inner of the skin's replacement.
const INNER_LAST = [];
if (typeof PAGE !== 'undefined') (PAGE.repaint = PAGE.repaint || []).push((swap, scene) => {
  const map = new Map();
  for (const L of INNER_LAST.slice()) {
    const sk = swap.get(L.skin);
    if (!sk) continue;
    map.set(L.inner, innerOf(sk, L.cA)); map.set(L.back, innerOf(sk, L.cA, true));
    INNER_LAST.push({ skin: sk, inner: map.get(L.inner), back: map.get(L.back), cA: L.cA });
  }
  if (!map.size) return;
  while (INNER_LAST.length > 16) INNER_LAST.shift();
  scene.traverse(o => {
    if (!o.isMesh || !o.material || Array.isArray(o.material)) return;
    const m = o.material, om = (m.userData && m.userData.cageUniOf) || m;
    if (map.has(om)) o.material = map.get(om);
  });
});
const INNER_K = 0.06;              // of the skin's own albedo — see GATE COWL
const INNER_OFF = 0.0015;          // m, the twin's stand-in inside the skin (G243.3)
function innerOf(skin, cA, back) {
  const c = (skin && skin.color) ? skin.color.clone().multiplyScalar(INNER_K)
                                 : new THREE.Color(0x0d0b09);
  const op = cA != null ? cA : 1;
  const key = c.getHexString() + '|' + op.toFixed(3) + (back ? '|B' : '');
  const hit = INNER_POOL.get(key);
  if (hit) return hit;
  // MATTE AND NOT METAL, whatever the outside is: a polished alclad cowl is
  // still primer on the inside, and a metalness that high on an albedo this
  // low reflects the sky straight back and undoes the darkening.
  const m = new THREE.MeshStandardMaterial({ userData: { progOwner: 'aircraft / cowl / inner lining' },
    color: c, metalness: 0.0, roughness: 0.95,
    side: back ? THREE.BackSide : THREE.DoubleSide,
    transparent: op < 1, opacity: op, depthWrite: op >= 1 });
  // G2228: THE BACK TWIN (back: the skin's inside, 1.5 mm in, BackSide) IS INSIDE-ONLY - the join carries the flag
  // (`inner`) and a BAKED aeroplane (parked.js: the parked / fleet props, the cook) leaves it out: in a bake, rebuilt
  // two-sided, it fought the skin (the user: "there is clipping of the cowl ... You can get rid of it for baked planes").
  // The two-sided `inner` (the fold's return, the throats, the inner lofts) is seen through the inlets: it stays
  if (back) m.userData.aeroInner = 1;
  INNER_POOL.set(key, m);
  return m;
}
let MATS = null;
function mats() {
  if (MATS) return MATS;
  const D = THREE.DoubleSide;
  MATS = {
    skin:  new THREE.MeshStandardMaterial({ userData: { progOwner: 'aircraft / cowl / skin fallback' }, color: 0xdfe3e7, metalness: 0.55, roughness: 0.36, side: D }),
    host:  new THREE.MeshStandardMaterial({ userData: { progOwner: 'aircraft / cowl / host fallback' }, color: 0x99a3ad, metalness: 0.40, roughness: 0.55, side: D }),
    dark:  new THREE.MeshStandardMaterial({ userData: { progOwner: 'aircraft / cowl / dark fallback' }, color: 0x15181b, metalness: 0.10, roughness: 0.92, side: D }),
    // (no `inner` here: the interior is DERIVED from the built skin by
    // innerOf, on both paths — it is not hardware and has no finish of its
    // own, and GATE SKINMAT reads this table as the list of what does)
    steel: new THREE.MeshStandardMaterial({ userData: { progOwner: 'aircraft / cowl / steel fallback' }, color: 0x6d737a, metalness: 0.90, roughness: 0.35, side: D }),
    prop:  new THREE.MeshStandardMaterial({ userData: { progOwner: 'aircraft / cowl / prop fallback' }, color: 0xc79a63, metalness: 0.0, roughness: 0.62, side: D }),
  };
  return MATS;
}
// (propMat moved to the engine layer with the blades — G29)

// ---- THE NOSE FACE --------------------------------------------------------
// The cage's engine aperture, read off the marks it carries. The FORWARD one:
// a mirrored pod (S2) has a second aperture at the back, and taking whichever
// came first in the face list would put the cowl on the tail.
// THE MARK DOES NOT ALWAYS SURVIVE, so there are three signals and they are
// tried in order of exactness. Measured on the jodel at L2, all three land on
// the same face (half-width 0.496 / 0.496 / 0.497 m):
//
//   capFace      the emission mark. Exact — but the INTERIOR pass consumes it
//                (11264 faces, 0 marks left) because it uses those faces to
//                build its own firewall, so it is absent whenever the interior
//                is switched on, which is the page default.
//   'firewall'   the inboard copy the interior pass makes from them. Present
//                exactly when capFace is not, which is what makes the pair
//                complete — but only if intFire is on.
//   'pillarFront' the aperture band's material. Always there, and 11 mm
//                further aft because the band has depth; the stand-off slider
//                covers that.
// `end` (2026-09-04): 'nose' (default) takes the forward-most aperture as
// always; 'tail' the aft-most — the pusher's face on the aft bulkhead, which
// the rod-boom cage caps and marks exactly as it marks the nose.
function noseFace(mesh, FS, end) {
  if (!mesh || !mesh.F) return null;
  let caps = mesh.F.filter(f => f.capFace);
  if (!caps.length) caps = mesh.F.filter(f => f.m === 'firewall');
  if (!caps.length) caps = mesh.F.filter(f => f.m === 'pillarFront');
  if (!caps.length) return null;
  const sg = end === 'tail' ? -1 : 1;
  let zBest = -Infinity;
  for (const f of caps) for (const i of f.v)
    if (sg * mesh.V[i][2] > zBest) zBest = sg * mesh.V[i][2];
  // keep only the faces belonging to that end
  let x1 = 0, y0 = Infinity, y1 = -Infinity, zs = 0, n = 0;
  for (const f of caps) {
    let fz = -Infinity;
    for (const i of f.v) fz = Math.max(fz, sg * mesh.V[i][2]);
    if (fz < zBest - 0.25) continue;              // the other end's aperture
    for (const i of f.v) {
      const p = mesh.V[i];
      x1 = Math.max(x1, Math.abs(p[0]));
      y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]);
      zs += p[2]; n++;
    }
  }
  if (!n) return null;
  // The cap is FLAT, so its own vertices give the size exactly. The z window
  // has to be TIGHT: at 0.25 cage units it swept in 0.19 m of a tapering nose
  // and reported the body behind the face instead of the face.
  const z = zs / n * FS;
  let cx = 0, cy0 = Infinity, cy1 = -Infinity, cn = 0;
  for (const f of caps) {
    for (const i of f.v) {
      const p = mesh.V[i];
      if (Math.abs(p[2] * FS - z) > 0.012) continue;
      cx = Math.max(cx, Math.abs(p[0] * FS));
      cy0 = Math.min(cy0, p[1] * FS); cy1 = Math.max(cy1, p[1] * FS);
      cn++;
    }
  }
  if (!cn) return null;
  const halfW = cx, halfH = (cy1 - cy0) / 2, yc = (cy0 + cy1) / 2;

  // HOW FAR THE SKIN COMES PAST THE CAP (2026-09-10). The firewall is a FLAT
  // bulkhead and `z` is its plane — but the fuselage skin round the aperture
  // is not flat, it domes FORWARD of it, and it is the SKIN, not the bulkhead,
  // that the cowl's aft edge butts against. Measured on the cage's own nose
  // (rays cast onto the top and bottom of the joint): the skin reaches 4-5 mm
  // past the cap and stands 2-6 mm proud of the cowl fitted to it. So the last
  // 5 mm of every cowl has always been inside the fuselage — invisible while
  // the aft edge was a cut in a zero-thickness surface, and fatal to a FOLDED
  // edge, which is 4 mm long and would be buried whole.
  //
  // The measurement is the mesh's own vertices, not a ray: everything in a
  // band just outside the aperture's outline and within 50 mm forward of it.
  // Structure is inboard (normalised radius < 1) and the coaming is well aft,
  // so the band sees the skin and nothing else.
  // ...and NOT THE ROD'S HARDWARE (ARCHAEOPTERYX, the user 11 Nov: "ignore the plate of the rod to place the cowl"):
  // a pod-and-rod's bolted socket stands aft of the bulkhead at the face's top edge, inside this band, and was read as
  // skin - a pusher's cowl stood ~2 cm off its firewall with the firewall showing through. The fittings' faces carry
  // `fit` (_cage_gen.js, the G26 pod-and-rod fittings); their vertices are their own, so they are left out by index.
  const fitV = new Set();
  for (const f of mesh.F) if (f.fit) for (const i of f.v) fitV.add(i);
  let over = 0;
  for (let vi = 0; vi < mesh.V.length; vi++) {
    if (fitV.has(vi)) continue;
    const p = mesh.V[vi];
    const d = sg * (p[2] * FS) - sg * z;
    if (d <= 1e-4 || d > 0.05) continue;
    const nr = Math.max(Math.abs(p[0] * FS) / Math.max(halfW, 1e-4),
                        Math.abs(p[1] * FS - yc) / Math.max(halfH, 1e-4));
    if (nr < 0.95 || nr > 1.45) continue;
    if (d > over) over = d;
  }
  // and TUCK, by a millimetre and a half: seated exactly on the skin's edge a
  // rounding either way is a hairline into the engine bay, and the last of the
  // roll is already curling inward where nothing can see it.
  const seat = Math.max(0, over - 0.0015);
  return { z, halfW, halfH, yc, seat };
}

// THE ENGINE FACES (2026-09-04): one description of where every engine
// bolts on, read by the cowl layer AND the engine layer. A list, because a
// wing pair is two. Each unit: the face (z, yc, halfW, halfH, x lateral),
// `aft` when the engine faces backwards (the pusher and the over-the-wing
// engine push), and `kind`. Faces off the body are SYNTHETIC: the engine
// draws its own mount plate on them (fwOn), the cage having no firewall
// there. The over-the-wing mount needs a HIGH wing (the user's rule) and
// sits its plate a pylon above the upper skin at 30 % chord; a nacelle's
// plate is just inside the leading edge at the station asked for.
// The BLOCK rows (2026-09-04): `engBlockZ` / `engBlockY` move a synthetic
// face bodily (pylon, nacelle, engine and prop together); `engAim` says which
// way a wing engine faces — 0 the mount's own, 1 puller, 2 pusher. A pusher
// nacelle roots at the TRAILING edge (`teAt`), a puller at the leading edge.
// G2790 ENGINE-CONFIGS: THE LAYOUTS are the faces of the single mounts put
// together, in the order the spec lists its engines (the join reads unit i
// as engines[i]): 4 push-pull = the nose face + the aft bulkhead's (the
// Skymaster); 5 = the nose + a nacelle pair at `engNacAt` (the Trimotor);
// 6 = two nacelle pairs, inner at `engNacAt`, outer at `engNacAt2`.
// FIREWALL RULE (CABIN-CRAFT, the user 2 Nov ~22:25: "I think the back cowl should be constrained to stick to the
// firewall, so I don't even know why this option exists. Only the stand and the cowl length should be editable in this
// axis"): A COWL ON A BODY FACE (the nose, the pusher's aft face) STARTS AT THE FIREWALL. Neither the stand-off
// (cowlGap) nor, on a cowled pusher, the engine block (engBlockZ / engBlockY, which moved the whole face - the cowl
// with the engine) takes it off; fore and aft, the engine STAND (eng_mountGap) and the COWL LENGTH are what move. A
// face OFF the body (a pylon, a nacelle: the engine's own plate, no firewall) keeps both - they are how it is placed.
// No saved build moved (the survey of every repo build and the flagship's files: the cowled pushers and the body
// cowls all sat at 0; the Chinook's block is on a cowl-less pusher, the twin floatplane's gap on nacelles).
// GR (the user, 5 Nov: "the enormous pod you've created is also unacceptable. The idea is to fit the nacelle so it
// fits, maybe swinging front or back, and possibly retracting ... Start again from the linear cowl and nacelle, extend
// the nacelle as much as required, move the whole assembly up and down, possibly make the nacelle higher if required
// (and the cowl, keep these aligned, same height, same width)"): THE NACELLE FITTED TO ITS GEAR. When the mains fold
// into a puller's nacelle (gearRetract, gearFold 'nacelle', the row gearNacFit on) and their wheel is under it, and
// the nacelle as drawn cannot take the folded leg either way, the engine's FACE is changed - and with it the cowl, the
// nacelle and the engine together (every layer reads this face):
//   DEEP ENOUGH   the half-height grows to hold the wheel and its clearance round the leg's pin (the pin 45 % of the
//                 depth up, the gear layer's own rule), with room for the tail cone's taper; the width to the tyre and
//                 its offset - cowl and nacelle one section, the same height and width;
//   HUNG LOWER    the whole assembly moves down just enough for the folded wheel to pass under the wing's underside
//                 (never up; the leg shortens with it);
//   LONG ENOUGH   forward under the engine when the folded leg fits there (no longer nacelle needed), else the tail
//                 cone runs till the folded wheel (the leg's stowed length, less its shortening) lies in its first 55 %
//                 (where the cone still has 86 % of its section), 4 m at most.
// Nothing is saved: the rows keep their values; the face says what it did (face.gearFit) and the cowl shows it.
const NACFIT = { clr: 0.05, coneE: 0.55, coneK: 0.86, over: 0.03, tailMax: 4.0 };
let nacFitAF = null;
function nacGearFit(mesh, FS, P, W, face) {
  if (!+P.gearRetract || Math.round(+P.gearFold || 0) !== 7 || !(P.gearNacFit == null ? 1 : +P.gearNacFit) || !+P.s1On || +P.gearFloats) return null;
  const sx = +P.s1X || 0, zs = +P.s1Z || 0, R = +P.s1R || 0.2, drop = +P.s1Drop || 0.4;
  if (Math.abs(Math.abs(face.x) - sx) > face.halfW + 0.15) return null;             // (the wheel is not under it)
  const GGx = window.GEAR_GEN;
  if (!GGx || !GGx.cageAirframe || !W.overAt) return null;
  if (!nacFitAF || nacFitAF.mesh !== mesh || nacFitAF.FS !== FS) nacFitAF = { mesh, FS, AF: GGx.cageAirframe(mesh, FS) };
  const AF = nacFitAF.AF; if (!AF) return null;
  const ya = AF.keelAt(zs) - drop, clr = NACFIT.clr;
  const cyl = Math.max(0.30, Math.min(0.80, +P.s1_oleoCyl || 0.55)), sh = Math.max(0, Math.min(0.45, +P.gearShort || 0));
  const cylF = sh > 0 ? Math.max(0.30, Math.min(cyl, 1 - sh - 0.06)) : cyl;
  const stowed = L => L - (sh > 0 ? Math.max(0, Math.min(sh * L, L - cylF * L - 0.05)) : 0);
  const tail0 = P.cw_tailLen != null ? +P.cw_tailLen : 1.5, cone0 = Math.round(+(P.cw_aftMode == null ? 1 : P.cw_aftMode)) === 1;
  const lenFwd = (+P.cw_cowlLen || 0.4) + (+P.cw_lidLen || 0.1);
  // the wing's underside over the stowed wheel (its lowest over the tyre's length; none: off the wing's chord)
  // (a HIGH wing's only - its middle over the body's centre line at the station: a low wing's wheel stows ahead of it
  // or into its own well, the gear layer's wing cuts)
  const wm = (() => { const o2 = W.overAt(face.x, zs), u2 = W.underAt ? W.underAt(face.x, zs) : null; return o2 && u2 ? (o2.y + u2.y) / 2 : null; })();
  const high = wm != null && AF.cyAt && wm > AF.cyAt(Math.max(AF.z0, Math.min(AF.z1, zs)));
  const underOver = zw => { if (!high) return null; let y = null;
    for (const dz of [-R, 0, R]) { const u = W.underAt ? W.underAt(face.x, zw + dz) : null; if (u && (y == null || u.y < y)) y = u.y; }
    return y; };
  // the section as drawn: a free cowl (fitNose 0) takes its own rows, not the face's
  const free = Math.round(+P.fitNose || 0) === 0;
  const W0 = free && P.cw_aftW != null ? +P.cw_aftW : face.halfW, H0 = free && P.cw_aftH != null ? +P.cw_aftH : face.halfH;
  // ONE WAY (fwd / aft), A SECTION (centre yc, half-height H), A TAIL: the pin 45 % up the depth; the folded wheel inside
  // the section with its clearance; under the wing's underside where it stows (none behind the trailing edge); long
  // enough - forward, under the engine's rear (60 % of the cowl's length past the firewall: the DC-3's), aft, in the
  // cone's first 55 %
  const way = (yc, H, tail, cone, fwd) => {
    const yh = yc - 0.1 * H, L = stowed(Math.max(0, yh - ya)), zw = zs + (fwd ? L : -L), u = underOver(zw);
    const deep = 0.9 * H >= R + clr && 1.1 * H >= R + clr;
    const under = u == null || yh + R + clr <= u;
    const long = fwd ? zw + R + clr <= face.z + lenFwd * 0.6
                     : cone && face.z - (zw - R - clr) <= NACFIT.coneE * tail;
    return { ok: deep && under && long, deep, under, long, yh, L, zw, u };
  };
  const hw = Math.max(W0, Math.abs(Math.abs(face.x) - sx) + 0.38 * R + 0.06 + clr);
  if ((way(face.yc, H0, tail0, cone0, true).ok || way(face.yc, H0, tail0, cone0, false).ok) && hw <= W0 + 1e-6) return null;
  // GROW, the least first: deep enough for the wheel - deepened DOWNWARD (its top kept: the assembly lowered by the
  // growth; cowl and nacelle one section) - then lowered just enough for the folded wheel to pass under the wing;
  // forward when it then fits under the engine's rear, else aft into a tail cone as long as it needs (4 m at most)
  const H = Math.max(H0, (R + clr) / 0.9);
  const dropFor = fwd => { let dy = -(H - H0);
    for (let it = 0; it < 5; it++) { const w = way(face.yc + dy, H, tail0, true, fwd);
      if (w.u == null || w.under) break; dy -= w.yh + R + clr - w.u + 0.002; }
    return dy; };
  const dyF = dropFor(true), wF = way(face.yc + dyF, H, tail0, true, true);
  if (wF.ok) return { dy: dyF, halfW: hw, halfH: H, tailLen: tail0, aftMode: 1, fold: 'forward', legStowed: wF.L, ok: true };
  const dyA = dropFor(false), wA0 = way(face.yc + dyA, H, tail0, true, false);
  const tail = Math.min(NACFIT.tailMax, Math.max(tail0, (face.z - (wA0.zw - R - clr)) / NACFIT.coneE));
  const wA = way(face.yc + dyA, H, tail, true, false);
  return { dy: dyA, halfW: hw, halfH: H, tailLen: tail, aftMode: 1, fold: 'aft', legStowed: wA.L, ok: wA.ok };
}
const cowledPusher = P => P && (P.cowlOn == null || +P.cowlOn) &&
  [1, 4].includes(Math.round(+P.engMount || 0));
// PROPER-COWLS (2026-11-08): A POD'S PLATE IS THE POD'S SIZE. Off the body the engine draws its own mount plate on the
// synthetic face, at a fixed size (0.16 x 0.14 over the wing, 0.20 x the wing's depth on a nacelle) - and a pod drawn
// tight round its engine (a cowl on, free - fitNose 0 - closed by the tail cone, aftMode 1) showed that plate's
// corners and the mount's spread through its sides. Such a pod hands the face its own half-width and half-height; any
// other cowl, and every cowl-less engine, keeps the fixed plate it always had.
const podPlate = (P, face) => {
  // (absent cw_podFit = 0, ABSENT_AT: a saved pod keeps the fixed plate it was drawn with - Q1, saved draws never move)
  if (!P || !(+P.cw_podFit) || !(+P.cowlOn) || Math.round(+P.fitNose || 0) !== 0 || Math.round(+P.cw_aftMode || 0) !== 1) return face;
  const w = +P.cw_aftW, h = +P.cw_aftH;
  // ...AND NO PLATE AT ALL (the user, 9 Nov: "there seem to be a flat plate between the cowl and the nacelle, it should
  // not be there, at all"): the pod is the engine's housing; a rectangle the pod's half-sizes stood out of its rounded,
  // uneven section at the corners and the top. `podSized` tells the engine layer to draw no plate (the mount's spread
  // still reads the size, inside the pod) - since PROPER-COWLS round 12, the plate drawn instead is the NACELLE'S
  // FIREWALL, cut to the pod's own section 6 mm inside its skin (_cage_eng.js podOutline -> _eng_mesh.js fwShape).
  return (w > 0 && h > 0) ? Object.assign(face, { halfW: w, halfH: h, podSized: true }) : face;
};
// ENGUNITS E1m: WHERE A MOUNT TOUCHES THE STRUCTURE (the study's rule: the frame says what holds the engine, the drawing draws
// that). Both are read only when their row asks for tubes, so a face without it is the face it was.
// sparFittings: a wing engine's four bolts on the spar the frame hangs it on - the front one, a pusher's the rear one - at its
// station, inside the drawn skins (0.62 of the half depth, 0.11 m either side: the cutaway's own fittings, wing_struct.js)
function sparFittings(W, x, aft) {
  const le = W.leAt && W.leAt(x), te = W.teAt && W.teAt(x), pt = W.def && W.def.parts;
  if (!le || !te || !W.overAt || !W.underAt) return null;
  const sf = pt && pt.sparFront != null ? pt.sparFront : 0.15, sr = pt && pt.sparRear != null ? pt.sparRear : 0.65;
  // (the wing's own chord law, the flap and the aileron in it: teAt reads the fixed skin, which ends at their hinge line)
  const pl = pt && pt.planes && pt.planes[W.k || 0] || pt, ch = pl && pl.chordAt ? pl.chordAt(Math.abs(x)) : le.z - te.z;
  // (leAt walks the wing in 48 steps, a hand's width each on a deep tip: the edge itself is between its hit and the step before)
  let zLE = le.z, zOff = le.z + 0.08;
  for (let k = 0; k < 7; k++) { const m = 0.5 * (zLE + zOff); if (W.overAt(x, m) && W.underAt(x, m)) zLE = m; else zOff = m; }
  // (the rear spar runs a fixed way behind the front one, 61_gen_frame sparSpacing - not at a share of a tapered wing's chord)
  const z = zLE - sf * ch - (aft ? (pl && pl.sparSpacing > 0 ? pl.sparSpacing : (sr - sf) * ch) + 0.012 : -0.012), out = [];
  // (a skin is sheets: a ray down the seam between two, the Lazair's nose sheet ends on its spar, meets neither)
  const skin = (at, px) => { for (const d of [0, 0.003, -0.003, 0.008, -0.008]) { const h = at(px, z + d); if (h) return h; } return null; };
  for (const k of [0.62, -0.62]) for (const dx of [-0.11, 0.11]) {
    const o = skin(W.overAt, x + dx), u = skin(W.underAt, x + dx);
    if (!o || !u) return null;
    out.push([x + dx, 0.5 * (o.y + u.y) + k * 0.5 * (o.y - u.y), z]);
  }
  return out;
}
// stubFeet: a rear-fuselage nacelle's four feet on the body's side, high and low, at two stations (the frame's stub truss
// runs to the side corners of the two rings either side of the engine)
function stubFeet(AF, P, z) {
  if (!(+P.engPylonTube > 0)) return null;
  const feet = [];
  for (const dz of [0.02, -0.48]) for (const a of [0.72, 0.36]) {
    const zc = Math.min(AF.z1 - 1e-3, Math.max(AF.z0 + 1e-3, z + dz)), s = AF.surf(zc, a * Math.PI);
    if (!s || !isFinite(s[0]) || !isFinite(s[1])) return null;
    feet.push([Math.abs(s[0]), s[1], zc]);
  }
  return { feet };
}
// ENGUNITS E0: engineFaces runs through the engine UNIT LIST (_cage_parts.js engUnitsOf, loaded before this layer:
// the tree and the drawing read one list) - the same faces in the same order as the old switch on engMount.
function engineFaces(mesh, FS, P) {
  const units = window.CAGE_PARTS.engUnitsOf(P), mount = Math.round((P && P.engMount) || 0), free = window.CAGE_PARTS.unitsFree(P);
  // a single unit drawn by the mount P names reads P itself (no copy, the old path to the byte)
  if (!free && units.length === 1 && units[0].src && units[0].src.mount === mount && !units[0].src.each && !units[0].src.both)
    return mountFaces(mesh, FS, P).map((f, k) => k ? Object.assign(f, { look: k }) : f);   // (`look`: the engine it is, from 0)
  // (PERF-SLIDERS: CAGE_CHAIN.over - the rows laid over P, P's own read through and not copied: the copy read every row
  // and the cowl layer re-ran on every tick of any slider on a mount 4-7 aeroplane)
  const over = ((window.CAGE_CHAIN && window.CAGE_CHAIN.over) || ((p, o) => Object.assign({}, p, o)));
  const PTU = window.CAGE_PARTS;
  let Pi = P;                              // (E1: a unit with its own look is placed by it - its plate, and the firewall rule of a cowled pusher)
  const one = (m, extra) => mountFaces(mesh, FS, over(Pi, Object.assign({ engMount: m }, extra || {})));
  const out = [];
  for (let i = 0; i < units.length; i++) {
    const u = units[i], s = u.src || {}, n0 = out.length;
    Pi = PTU.unitP(P, u.n, over);
    if (free) {
      // ENGUNITS E2: a free list's unit: its own rows are on Pi already; an engine a station a side, and for a push-pull
      // the front one pulling and the rear one pushing - on the wing itself ahead of its leading edge and behind its
      // trailing edge, on a pylon back to back on it (the tandem's gap; the pylon drawn once, under the front one)
      const g = 0.04, onPylon = u.kind !== 'wing';
      for (const at of (s.each ? u.at : [null])) {
        const ex = at == null ? {} : { [s.each]: at };
        if (!s.both) out.push(...one(s.mount, ex));
        else for (const aim of [1, 2])
          out.push(...one(s.mount, Object.assign({ engAim: aim }, ex)).map(f => Object.assign(f,
            onPylon ? { face: Object.assign({}, f.face, { z: f.face.z + (aim === 1 ? g : -g) }) } : {}, aim === 2 && onPylon ? { tandemRear: true } : {})));
      }
    } else if (s.both) {
      // HULL-B15: THE TANDEM - the over-the-wing mount's face twice, back to back: the front unit pulls (its block
      // forward of the face), the rear one pushes (aft of it), a hand's gap between their plates; one pylon (the first)
      // (E1: joined in one nacelle, the gap is a row - engJoinLen, plate to plate; absent or two nacelles = 0.04 each, as ever)
      const g = +P.engJoin > 0 && +P.engJoinLen > 0.08 ? Math.min(2, +P.engJoinLen) / 2 : 0.04;
      out.push(...one(2, { engAim: 1 }).map(f => Object.assign(f, { face: Object.assign({}, f.face, { z: f.face.z + g }) })),
               ...one(2, { engAim: 2 }).map(f => Object.assign(f, { face: Object.assign({}, f.face, { z: f.face.z - g }), tandemRear: true })));
    } else if (s.each) {
      // the four: one wing unit, a station per engine a side (inner, outer), each drawn as the pair at that station
      for (const at of u.at) out.push(...one(s.mount, { [s.each]: at }));
    } else out.push(...one(s.mount));
    // (`unit`: the first engine of the mounting point the face is on, `look`: the engine it is, both from 0; absent = Engine 1.
    // The faces of a mounting point come as its engines stand in the list: left, right, behind left, behind right)
    for (let k = n0; k < out.length; k++) { if (u.n) out[k].unit = u.n; if (u.n + k - n0) out[k].look = u.n + k - n0; }
  }
  return out;
}
function mountFaces(mesh, FS, P) {
  const mount = Math.round((P && P.engMount) || 0);
  // HULL-B22: ON THE FIN (engMount 8 - the Seawind's): a tractor at the fin's leading edge, engFinAt of its height (the
  // drawn fin: CAGE_FIN's mesh, cage units x FS); the plate a hand ahead of the edge, the engine forward of it. A first
  // cut: the bare engine on its mount, no cowl (the user: "don't bother with the cowls at this stage")
  if (mount === 8) {
    if (P.unitKind === 'fin' && (+P.boomTwin || +P.stCant >= 20)) return [];   // (ENGUNITS E2: no centreline fin to hang it on; the engine layer says so)
    const CF = window.CAGE_FIN, V = CF && CF.mesh && CF.mesh.V;
    if (!V || !V.length) return [];
    let y0 = Infinity, y1 = -Infinity;
    for (const v of V) { y0 = Math.min(y0, v[1]); y1 = Math.max(y1, v[1]); }
    // HULL-B34 (the user, 5 Nov: "extend the nacelle, and have it cross the fin, which should be sized to accept that.
    // If you put them in contact, you don't even need dedicated support ... a bit like the wing-mounted engine ... except
    // that we allow modifying the nacelle so the engine is pushed forward"): THE NACELLE CROSSES THE FIN. engFinAt the
    // height on the fin (of its height; 1 = ON ITS TOP, the nacelle's belly on the fin's tip), engFinFwd how far the
    // engine stands forward of the fin's leading edge (the nacelle lengthened to reach it); the nacelle's tail runs back
    // through the fin to past its trailing edge (the cowl's tail cone, sized here: tailLen). No block, no pylon - the
    // frame ties the engine into the fin's own section at that height (61_gen_frame HULL-B22)
    const at = Math.max(0.2, Math.min(1, +P.engFinAt || 0.55)), atS = Math.min(at, 0.96);
    const yE = y0 + at * (y1 - y0), yS = y0 + atS * (y1 - y0), band = 0.05 * (y1 - y0);
    let zLE = -Infinity, zTE = Infinity;
    for (const v of V) if (Math.abs(v[1] - yS) < band) { zLE = Math.max(zLE, v[2]); zTE = Math.min(zTE, v[2]); }
    if (!isFinite(zLE)) return [];
    const NE = nacelleOfEngine(P), hN = NE ? NE.aftH : 0.14, top = at >= 0.999;
    const yc = yE * FS + (top ? 0.85 * hN : 0);
    return [{ face: { z: zLE * FS + 0.14 + Math.max(0, +P.engFinFwd || 0), yc, x: 0, halfW: 0.16, halfH: 0.14, uv: null, waist: 0, synthetic: 1,
                      fin: { y: yE * FS, zLE: zLE * FS, zTE: zTE * FS, top } },
              aft: false, kind: 'fin' }];
  }
  // G185: an over-the-wing engine sits on the UPPER plane of a biplane
  const W0 = window.CAGE_WING;
  const W = (W0 && W0.planes) ? (W0.planes[W0.upper] || W0) : W0;
  const bz = +P.engBlockZ || 0, by = +P.engBlockY || 0;
  const aim = Math.round(P.engAim || 0);
  if (mount === 1) {
    // CONFIG-MATRIX: ONLY A BODY THAT ENDS AT A BULKHEAD HAS AN AFT FACE (_cage_gen.js cageAftEngineFace, the rule
    // the sheet's aperture follows; or the page's own rear-aperture row). Without one the aft-most cap noseFace finds
    // is the NOSE's - or, on an aerodynamic nose, the windscreen band - and the pusher was bolted there facing aft,
    // its disc in front of the cabin. No face, no engine: the engine layer says why and the join files it.
    const C2 = window.CAGE2;
    if (C2 && C2.cageAftEngineFace && !+P.rearAperture && !C2.cageAftEngineFace(P)) return [];
    let f = noseFace(mesh, FS, 'tail');
    // HULL-B20: ON A HULL THE ENGINE'S FACE IS THE BODY'S, ABOVE THE GUNWALE (the user: "you need to get the engine at the
    // cabin level"): the aft cap's lower part is the boat's hull, not a firewall - the face (and the cowl on it) is the
    // cap from its gunwale (the drawn skin's widest line there) to its roof; the hull's depth below it never moves it
    if (f && +P.hullOn) {
      try {
        const AF = GG && GG.cageAirframe ? GG.cageAirframe(mesh, FS) : null;
        if (AF) {
          const zc = Math.min(AF.z1 - 1e-3, Math.max(AF.z0 + 1e-3, f.z + 0.05)), yW = AF.surf(zc, Math.PI / 2)[1];
          const top = f.yc + f.halfH, bot = f.yc - f.halfH;
          if (isFinite(yW) && yW > bot + 0.05 && yW < top - 0.10) f = Object.assign({}, f, { yc: 0.5 * (top + yW), halfH: 0.5 * (top - yW), uv: null, waist: 0 });
        }
      } catch (e) {}
    }
    // G461 (the Chinook): THE PUSHER'S BLOCK MOVES TOO. The pod's aft face
    // is where the mount bolts, and a Chinook's engine sits over the wing's
    // trailing edge, a third of a metre ahead of where the pod ends — the
    // same engBlockZ / engBlockY the over-the-wing and nacelle mounts take
    // (block fore / aft, up / down), applied to the face the pusher stands on.
    // ARCHAEOPTERYX (11 Nov): THE AERO AFT OVER THE PUSHER IS A DRAWING (_cage_gen.js aeroAftOver) - its rings move the
    // aft-most cap to the pod's tip, so the face is put back on the bulkhead by the aero aft's own length: the engine,
    // its shaft and its prop stand where they stand without it (a build loads the same on a page without the row)
    if (f && +P.aeroAftOver && +P.aeroAftOn && (+P.boomStyle || +P.boomTwin))
      f = Object.assign({}, f, { z: f.z + Math.max(0.3, +P.aeroAftLen || 0.9) * FS });
    // THE HANGING NACELLE (the user, 11 Nov: "the fact that in this case the engine anchors on the pillar is really good"):
    // the pusher bolts on the MAST's back face, wherever the cabin ends (the wing layer's CAGE_HANG, published before its
    // early readers: the engine layer places again over it, _cage_eng)
    const HGe = +P.hangOn && P.wingOn && typeof window !== 'undefined' ? window.CAGE_HANG : null;
    if (f && HGe && isFinite(HGe.zR)) f = Object.assign({}, f, { z: HGe.zR });
    // (FIREWALL RULE: a cowled pusher stands on the face itself - the block does not move it)
    if (f && cowledPusher(P)) return [{ face: f, aft: true, kind: 'pusher' }];
    return f ? [{ face: Object.assign({}, f, { z: f.z + bz, yc: f.yc + by }), aft: true, kind: 'pusher' }] : [];
  }
  if (mount === 2) {
    if (!W || !W.leAt || ![0, 3].includes(Math.round(P.wgPos || 0))) return [];   // G185: or a parasol
    let le = W.leAt(0);
    // THE PYLON ON A CABIN ROOF (G3912, the user: "Draw the 'Over the wing' engine on high-wing cabins"). A cabin
    // wing whose centre is REMOVED (wgCentre 'removed': the two roots bolt to the cabin roof's sides - the Cessna's,
    // 11 saved builds) has no skin on the centreline, so leAt(0) answered null and the engine was FLOWN AND NOT DRAWN
    // ("no wing to sit on" - the frame hangs it all the same: 61_gen_frame braces the pylon to both roots' spars and
    // down to the roof ring). The pylon stands on the roof between the roots: the leading edge and the top read at
    // the nearest station either side where the wing answers, its foot at the roots' lower skin (the roof line)
    let onRoof = false, footX = 0.12;
    for (let k = 1; !le && k <= 30; k++) {
      const q = [W.leAt(0.05 * k), W.leAt(-0.05 * k)].filter(Boolean);
      if (q.length) {
        le = { z: Math.max(...q.map(r => r.z)), yTop: Math.max(...q.map(r => r.yTop)), yBot: Math.min(...q.map(r => r.yBot)) };
        onRoof = true; footX = 0.05 * k;
      }
    }
    if (!le) return [];
    const chPl = W.def && W.def.parts &&
      ((W.def.parts.planes && W.def.parts.planes[W.k || 0]) || W.def.parts);
    const ch = (chPl && chPl.chordAt) ? chPl.chordAt(0) : 1.4;
    const hp = Math.max(0.05, +P.engPylonH || 0.30);
    const aft = aim === 0 ? true : aim === 2;
    // HULL-B17: ON THE FUSELAGE BEHIND THE CABIN (engPylonAt 1 - the Icon's, the Aventura's: the engine stands on the
    // roof aft of the wing, its prop over the tail boom). The mount's plate engPylonAft behind the trailing edge, its
    // feet on the roof's crown there (the drawn skin, cageAirframe's top line) a fore-aft pair under the block; the
    // frame braces it to the fuselage rings it stands on (61_gen_frame, engines[].pylonAt 'roof')
    if (Math.round(+P.engPylonAt || 0) === 1) {
      const AF = GG && GG.cageAirframe ? GG.cageAirframe(mesh, FS) : null;
      // (HULL-B37, the user: "the engine should reach the wing and intersect it. Place it further fore and high" - a
      // negative engPylonAft stands the mount FORWARD of the trailing edge, under the wing, to 1.5 m; 0 and up as ever)
      const pa = +P.engPylonAft, paft = pa < 0 ? Math.max(-1.5, pa) : Math.max(0, pa || 0.15);
      const zP = le.z - ch - paft + bz;
      // (HULL-B18, the user: "you have a large gap now because where you placed it is not that flat ... it should try
      // and follow the fuselage shape"): each foot reads the roof at ITS OWN station - the tail cone falls away aft
      const topAt = z => { try { if (!AF) return null; const zc = Math.min(AF.z1 - 1e-3, Math.max(AF.z0 + 1e-3, z)); const y = AF.surf(zc, Math.PI)[1]; return isFinite(y) ? y : null; } catch (e) { return null; } };
      // (HULL-B52: engPylonFwd stands the feet and the body that far FORWARD of the mount, the engine where it was - its
      // height still over the roof at its own station; the foot's y the roof at the pylon's)
      const pf = Math.max(-0.6, Math.min(0.8, +P.engPylonFwd || 0));
      const zF = zP + 0.10 + pf, zR = zP - 0.45 + pf, yR = topAt(zP), yP = pf ? topAt(zP + pf) : yR, yFF = topAt(zF), yFR = topAt(zR);
      if (yR == null) return [];
      return [{ face: podPlate(P, { z: zP, yc: yR + hp + by, x: 0, halfW: 0.16, halfH: 0.14, uv: null, waist: 0,
                        synthetic: 1, yBase: yR, chord: 0.9, onRoof: true, aftRoof: true, pylonFwd: pf,
                        foot: { x: 0.10, y: yP != null ? yP : yR, zF, zR, yF: yFF != null ? yFF : yR, yR: yFR != null ? yFR : yR } }),
                aft, kind: 'wingTop' }];
    }
    return [{ face: podPlate(P, { z: le.z - 0.30 * ch + bz, yc: le.yTop + hp + by, x: 0,
                      halfW: 0.16, halfH: 0.14, uv: null, waist: 0,
                      synthetic: 1, yBase: onRoof ? le.yBot : le.yTop, chord: ch, onRoof,
                      // G3913: THE MOUNT'S FEET (the engine layer draws the pylon's bars to them): the front and rear
                      // spars' stations at the root (a quarter and two thirds of the chord), on the wing's top skin
                      // either side - the frame braces the pylon's pair to both roots' spars (61_gen_frame)
                      foot: { x: footX, y: le.yTop, zF: le.z - 0.20 * ch, zR: le.z - 0.62 * ch } }),
              aft, kind: 'wingTop' }];
  }
  if (mount === 3) {
    if (!W || !W.leAt) return [];
    const semi = W.semi || 5;
    const x = Math.max(0.3, (+P.engNacAt || 0.35) * semi);
    const aft = aim === 2;
    const out = [];
    // HULL-B8: A NACELLE OVER THE WING (the user, 4 Nov: "if you have to lift these engines so high up, you need a
    // pylon. Wing mounted should remain anchored and in contact with the wing structure"). engNacOver 1 stands the
    // nacelle ON the wing's top skin (its underside on the skin at the station, the block over the spars as the
    // over-the-wing engine's: the LA-8's, a boat's propellers out of the spray); engNacLift raises it that far again
    // on a PYLON - the over-the-wing mount's own bars and cables or fairing (_cage_eng.js drawPylonMount, engPylonFair)
    // down to the front and rear spars either side. The block rows do not move an over-wing nacelle off its skin
    const over = +P.engNacOver > 0, lift = over ? Math.max(0, +P.engNacLift || 0) : 0;
    // HULL-B30: ON THE REAR FUSELAGE (engNacOver 2 - the Be-103's engines): each nacelle beside the body behind the wing,
    // engPylonAft behind its trailing edge, its axis at the fuselage's crown there plus engNacLift, its inboard flank a
    // stub pylon off the side (the hub a blade's radius + 0.10 out); the stub's root on the skin at the waist (the drawn skin, cageAirframe). The
    // frame braces it to the two fuselage rings either side (61_gen_frame, engines[].pylonAt 'body')
    if (Math.round(+P.engNacOver || 0) === 2) {
      const AF = GG && GG.cageAirframe ? GG.cageAirframe(mesh, FS) : null;
      // (the wing's leading edge at its first station that answers - a low or a mid wing's root is inside the body)
      let e0 = null; for (let k = 0; !e0 && k <= 40; k++) e0 = W.leAt(0.05 * k);
      const NE = nacelleOfEngine(P);
      if (!AF || !e0) return [];
      const chPl = W.def && W.def.parts && ((W.def.parts.planes && W.def.parts.planes[W.k || 0]) || W.def.parts);
      const ch = (chPl && chPl.chordAt) ? chPl.chordAt(0) : 1.4;
      const z = e0.z - ch - Math.max(0, +P.engPylonAft || 0.15) + bz;
      const zc = Math.min(AF.z1 - 1e-3, Math.max(AF.z0 + 1e-3, z));
      let top, side;
      try { top = AF.surf(zc, Math.PI); side = AF.surf(zc, Math.PI / 2); } catch (e) { return []; }
      if (!top || !side || !isFinite(top[1]) || !isFinite(side[0])) return [];
      const hN = NE ? NE.aftH : 0.30, wN = 0.20, xS = Math.abs(side[0]), yc = top[1] + Math.max(0, +P.engNacLift || 0) + by;
      for (const s of [1, -1]) {
        // (the hub one blade radius + 0.10 off the side: the disc clears the body - a 0.30 stub put a 912's blade through it)
        const xN = s * (xS + Math.max(0.30 + wN, 0.5 * (+P.cw_propD || 1.7) + 0.10));
        out.push({ face: { z, yc, x: xN, halfW: wN, halfH: hN, uv: null, waist: 0, synthetic: 1, chord: 0.9, over: true,
                           side: Object.assign({ x: xS, y: Math.min(yc, side[1] + 0.5 * (top[1] - side[1])), z: z - 0.25 }, stubFeet(AF, P, z)) },
                   aft, kind: 'nacelle' });
      }
      return out;
    }
    if (over) {
      const NE = nacelleOfEngine(P);
      const chPl = W.def && W.def.parts && ((W.def.parts.planes && W.def.parts.planes[W.k || 0]) || W.def.parts);
      for (const s of [1, -1]) {
        const e = W.leAt(s * x);
        if (!e) continue;
        const ch = (chPl && chPl.chordAt) ? chPl.chordAt(s * x) : 1.4;
        const hN = NE ? NE.aftH : 0.5 * (e.yTop - e.yBot) + 0.10;
        // (on the skin: the barrel sinks 0.03 into it - in contact, not touching at a line)
        const yc = e.yTop + (lift > 0.02 ? lift : -0.03) + hN;
        const face = { z: e.z - 0.30 * ch, yc, x: s * x, halfW: 0.20, halfH: hN, uv: null, waist: 0, synthetic: 1,
                       chord: ch, over: true };
        if (lift > 0.02) face.foot = { x: 0.12, y: e.yTop, zF: e.z - 0.20 * ch, zR: e.z - 0.62 * ch };
        out.push({ face, aft, kind: 'nacelle' });
      }
      return out;
    }
    for (const s of [1, -1]) {
      const e = aft && W.teAt ? W.teAt(s * x) : W.leAt(s * x);
      if (!e) continue;
      const face = { z: (aft ? e.z - 0.10 : e.z + 0.10) + bz,
                     yc: 0.5 * (e.yTop + e.yBot) + by, x: s * x,
                     halfW: 0.20, halfH: 0.5 * (e.yTop - e.yBot) + 0.10,
                     uv: null, waist: 0, synthetic: 1 };
      const gf = aft ? null : nacGearFit(mesh, FS, P, W, face);
      if (gf) Object.assign(face, { yc: face.yc + gf.dy, halfW: gf.halfW, halfH: gf.halfH, gearFit: gf });
      const sp = +P.engSparMount > 0 ? sparFittings(W, s * x, aft) : null;
      if (sp) face.spar = sp;
      // PROPER-COWLS: a pod's own size, unless the nacelle is fitted round its gear (HULL's gearFit wins)
      out.push({ face: gf ? face : podPlate(P, face), aft, kind: 'nacelle' });
    }
    return out;
  }
  const f = noseFace(mesh, FS);
  return f ? [{ face: f, aft: false, kind: 'nose' }] : [];
}

// THE OUTLINE COMES FROM THE CONTRACT, NOT FROM THE CAP'S VERTICES.
// The cap is a GRID (G12's 3-column cap), so most of its vertices are interior
// points, and taking the furthest one per bearing produces a ragged profile
// that is not the outline at all — measured on the jodel it read 0.483 at +30
// degrees and 0.262 at -30, which is not even symmetric on a mirrored body.
//
// `cageAirframe` already bakes the true skin profile: it slices the mesh at a
// station and ray-casts from the section centre, keeping the outermost hit. So
// the shape is read the same way the undercarriage reads it, through the same
// contract, and there is one description of this fuselage rather than two.
//
// AND IT MUST BE SAMPLED WHERE THE SLICE IS DENSE. Right at the nose the cut
// crosses almost no faces, so the bake returns a sliver and its section centre
// with it — measured on the jodel, 2 mm aft of the face it reported a half
// width of 0.043 m and a centre at +0.110 where the face is 0.497 m and
// centred at -0.229. Fitting to that shrank the whole cowl to nothing while
// every error metric said the fit was excellent, because the cowl really had
// matched the thing it was given. So the SIZE comes from the cap (flat, exact)
// and only the SHAPE comes from a slice, taken at the first station aft that
// has grown to most of the cap's width.
function noseSampleZ(AF, z, halfW) {
  for (const d of [0.04, 0.06, 0.08, 0.11, 0.15, 0.20, 0.28]) {
    const zs = z - d;
    if (zs < AF.z0 + 0.01) break;
    let x1 = 0;
    for (let k = 0; k < 48; k++)
      x1 = Math.max(x1, Math.abs(AF.surf(zs, -Math.PI + k / 48 * Math.PI * 2)[0]));
    if (x1 >= 0.9 * halfW) return zs;
  }
  return Math.max(AF.z0 + 0.01, z - 0.08);
}
// ENGUNITS E1: the same for an AFT face, its body lying forward of it
function aftSampleZ(AF, z, halfW) {
  for (const d of [0.04, 0.06, 0.08, 0.11, 0.15, 0.20, 0.28]) {
    const zs = z + d;
    if (zs > AF.z1 - 0.01) break;
    let x1 = 0;
    for (let k = 0; k < 48; k++) x1 = Math.max(x1, Math.abs(AF.surf(zs, -Math.PI + k / 48 * Math.PI * 2)[0]));
    if (x1 >= 0.9 * halfW) return zs;
  }
  return Math.min(AF.z1 - 0.01, z + 0.08);
}
function noseProfile(AF, z, N) {
  if (!AF) return null;
  const zs = Math.min(AF.z1 - 1e-3, Math.max(AF.z0 + 1e-3, z));
  const pts = [];
  for (let k = 0; k < N; k++) {
    const ang = -Math.PI + k / N * Math.PI * 2;   // 0 = straight down (keel)
    const p = AF.surf(zs, ang);
    pts.push([p[0], p[1]]);
  }
  let x1 = 0, y0 = Infinity, y1 = -Infinity;
  for (const [x, y] of pts) {
    x1 = Math.max(x1, Math.abs(x));
    y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  const yc = (y0 + y1) / 2, halfW = x1, halfH = (y1 - y0) / 2;
  const uv = pts.map(([x, y]) => [Math.abs(x) / (halfW || 1),
                                  (y - yc) / (halfH || 1)]);
  // WHERE THE SECTION IS WIDEST, as a fraction of the half-height. The cowl
  // calls this the waist, and on a drooping nose it is not the mid-height —
  // left at the stub's value it tilts the join.
  let wy = 0, wx = -1;
  for (const [u, v] of uv) if (u > wx) { wx = u; wy = v; }
  return { halfW, halfH, yc, uv,
           waist: Math.max(-0.85, Math.min(0.85, wy)) };
}

// ---- THE SECTION, NOT JUST THE BOX ---------------------------------------
// Matching half-width and half-height is NOT matching a shape. Measured on the
// jodel with both exact: the cowl's outline still ran 290 mm proud of the
// fuselage at 45 degrees, because a superellipse is far fuller at the corners
// than the cage's nose section — a visible step all the way round the joint,
// and exactly the sort of thing two agreeing numbers hide.
//
// So the SQUARENESS is fitted too. A cowl section is |u|^n + |v|^n = 1 in the
// face's own box, so every outline point implies an n; bisect for it, take the
// MEDIAN over the points that are actually informative (near an axis, u or v
// is ~1 and n is undetermined), and do the halves separately because a drooping
// nose is not the same shape above and below.
//
// `sqExp` maps the panel's 0..1 squareness onto n, so this inverts it:
//   s < 0.5 : n = 1 + 2s          ->  s = (n - 1) / 2
//   s >= 0.5: n = 2 * 5^(2s-1)    ->  s = 0.5 + ln(n/2) / (2 ln 5)
const nOf = (u, v) => {
  let lo = 0.6, hi = 12;
  for (let k = 0; k < 40; k++) {
    const m = (lo + hi) / 2;
    if (Math.pow(u, m) + Math.pow(v, m) > 1) lo = m; else hi = m;
  }
  return (lo + hi) / 2;
};
const sqOf = n => n <= 2 ? Math.max(0, (n - 1) / 2)
                         : Math.min(1, 0.5 + Math.log(n / 2) / (2 * Math.log(5)));
const median = a => {
  if (!a.length) return null;
  const b = a.slice().sort((x, y) => x - y);
  return b[b.length >> 1];
};
function fitSection(face) {
  if (!face || !face.uv || !face.uv.length) return null;
  const top = [], bot = [];
  for (const [u, v] of face.uv) {
    const au = Math.abs(u), av = Math.abs(v);
    // both coordinates have to carry information: on an axis the exponent is
    // unconstrained, and a point outside the box cannot be solved at all
    if (au < 0.20 || av < 0.20 || au > 0.999 || av > 0.999) continue;
    (v >= 0 ? top : bot).push(nOf(au, av));
  }
  return { top: median(top), bot: median(bot) };
}

// ---- build ----------------------------------------------------------------
let group = null;
const dispose = o => {
  if (!o) return;
  o.traverse(c => { if (c.geometry) c.geometry.dispose(); });
  if (o.parent) o.parent.remove(o);
};

// ---------------------------------------------------------------------------
// THE COWL FOLLOWS THE ENGINE (G154)
// ---------------------------------------------------------------------------
// The user's scope, and it is deliberately small: "What we mainly want is a
// round open cowl for rotary engines, properly calibrated. In the cases of the
// nose mounted boxer engines, the default shape with 2 side openings is
// alright, the default from the initial bench tool."
//
// So ONE architecture changes anything. The other three are `null`, and that
// null is A DECISION RECORDED, not a gap: it says the default this layer
// already ships is the right cowl for that engine, so a reader does not have
// to wonder whether the case was considered.
//
// CALIBRATED, NOT COPIED. The bench's "NACA cowl, radial" preset is the shape
// the user approved, but its numbers are one aeroplane's. What makes a cowl
// fit a RADIAL is that it clears the cylinder heads, so the size comes from
// the engine: `_eng_gen.js` publishes `env.radius` with the comment "what a
// cowl actually needs: the radius that encloses everything, about the
// THRUSTLINE". This reads exactly that and derives the taper, the length and
// the inlet from it. The static half below is only the SHAPE — round section,
// blunt lid, rolled lip, no scoop — which is the same on every radial.
//
// WHAT IT DOES NOT TOUCH: `aftW`/`aftH`. The cowl's back end is the firewall
// and stays the firewall (fitNose owns those two). It sets `fitNose` to
// SEALED instead of FITTED, because a radial cowl is round and a fitted cowl
// takes its section from the fuselage — on a boxy nose that would square the
// very thing being asked for. Sealed keeps the firewall's SIZE and lets the
// tool's own round section stand.
//
// The CUT-OUT is deliberately not set. `cw_cutSpan` / `cw_cutAz` already exist
// as rows ("Cut-out span (horseshoe)"), which is the old-aeroplane look the
// user remembered, and it is a STYLE choice rather than something an engine
// implies — a Camel has one and a DC-3 does not.
const COWL_CLEAR = 0.06;          // 6% over the engine's own enclosing radius
// 2026-09-04: the cap rose 1.15 -> 1.30 — an IO-360's heads (radius 0.48)
// on an n23 firewall (0.40 half-width) need 1.28, and a cowl that bulges
// past its firewall is what a real one does round a big boxer
const COWL_TAPER_LO = 0.3, COWL_TAPER_HI = 1.15;   // the row's own range
// 2026-09-04 (the user: "there seems to be little attention in your builds to
// match the engine size with the cowl. They are quite systematically too
// short, and not wide enough, leading to massive clipping"): the boxer, the
// in-line and the electric keep their STYLE (the bench default — the earlier
// ruling) but take the engine's SIZE: an empty style row means "size only".
// WITHDRAWN (2026-09-04, the user: "forget that, I'll do it myself, you've
// made ugly things here" — an inverse-taper nose): the boxer, the in-line and
// the electric keep the bench default again; only the radial is styled and
// sized. The user's own method, for the record: match ~80 % of the width by
// changing the CABIN width (the crew needs it), keep a continuous nose
// profile in line with the fuselage, possibly rising a tad, add a couple of
// lobes for a boxer and tune them until the engine fits, then tune the cowl
// length so the nose cone falls right, adjusting the engine's distance from
// the firewall on the way.
const COWL_BY_ARCH = {
  flat: null, inline: null, vee: null, electric: null,
  radial: {
    fitNose: 2,                        // sealed: firewall size, round section
    // ROUND, and level: no deck rise, no keel sweep, no waist
    cw_sqAftTop: 0.5, cw_sqAftBot: 0.5, cw_sqFrontTop: 0.5, cw_sqFrontBot: 0.5,
    cw_lidSqTop: 0.5, cw_lidSqBot: 0.5,
    cw_deckH: 1, cw_keelH: 1, cw_waist: 0,
    cw_lidRise: 0, cw_faceRise: 0,
    cw_keelSweep: 0, cw_deckSweep: 0, cw_waistSweep: 0,
    // a blunt lid rolled straight into a big annular inlet
    cw_lidMode: 0, cw_lidRound: 0.85, cw_lidShoulder: 0.3,
    cw_apMode: 1, cw_apSq: 0.5, cw_apOffX: 0, cw_apOffY: 0,
    cw_lipMode: 1, cw_lipThick: 0.030, cw_lipProtrude: 0.7, cw_lipInset: 0.06,
    cw_lipDepth: 0.17, cw_lipRound: 0.75, cw_ductLen: 0.26,
    // nothing bulges, and nothing hangs underneath: a radial's cooling air
    // goes through the ring, not through a chin scoop
    cw_lobeN: 0, cw_scoopOn: 0,
  },
  // THE TURBOPROP (2026-09-05, TURBOPROP §7): the radial's rows at the back
  // and the OPPOSITE at the front. Sealed and round, a CLOSED nose rolled to
  // the spinner with one small annulus for the gearbox's cooling air (a
  // radial's ring is the whole engine's, a turbine's is a gearbox's), no
  // lobes — and the chin scoop ON and AT THE FIREWALL, because a PT6
  // breathes at the back of its can. The two exhaust stacks pierce the skin
  // where they stand: a side aperture pair for them is owed (the tool cuts
  // its apertures in the front face only).
  turbine: {
    fitNose: 2,
    cw_sqAftTop: 0.5, cw_sqAftBot: 0.5, cw_sqFrontTop: 0.5, cw_sqFrontBot: 0.5,
    cw_lidSqTop: 0.5, cw_lidSqBot: 0.5,
    cw_deckH: 1, cw_keelH: 1, cw_waist: 0,
    cw_lidRise: 0, cw_faceRise: 0,
    cw_keelSweep: 0, cw_deckSweep: 0, cw_waistSweep: 0,
    cw_lidMode: 0, cw_lidRound: 0.75, cw_lidShoulder: 0.35,
    cw_apMode: 1, cw_apSq: 0.5, cw_apOffX: 0, cw_apOffY: 0,
    cw_lipMode: 1, cw_lipThick: 0.020, cw_lipProtrude: 0.4, cw_lipInset: 0.04,
    cw_lipDepth: 0.10, cw_lipRound: 0.7, cw_ductLen: 0.16,
    cw_scoopOn: 1, cw_scoopZ: 1, cw_scoopDrop: 0.9, cw_scoopSq: 0.55,
    // ENGINE-COOLING 3: the oil cooler's scoop stands out of the skin (only its open mouth is measured)
    cw_scoopFollow: 1,
    cw_lobeN: 0,
  },
};
// THE PROPORTIONS a styled cowl takes from its engine's own size: the lid
// and the inlet as fractions of the barrel, the scoop (turbine only) too.
// The radial's are the approved preset's; the turbine's inlet is a third of
// it because it cools a gearbox, not nine cylinders.
const COWL_PROPS = {
  radial:  { lid: 0.30, lidR: 0.23, ap: 0.58 },
  // (ENGINE-COOLING 3: the scoop 0.42 x 0.30 -> 0.55 x 0.40 of the barrel - a PT6's oil cooler at a 38 C climb)
  turbine: { lid: 0.30, lidR: 0.23, ap: 0.22,
             scoopW: 0.55, scoopH: 0.40, scoopLen: 0.30 },
};

// PURE, so the gate can exercise it without a browser. Returns the cage keys
// to write and a NOTE when the firewall cannot be made to clear the engine —
// which is a real outcome (a 1.2 m radial on a 0.6 m nose) and is reported
// rather than silently drawn with the cylinders through the shell.
// PUBLISHED FOR THE GATE (2026-09-10): `seat` moves every cowl on the
// aeroplane and is a number nobody types, so GATE COWL measures it on a mesh
// it builds itself rather than trusting the comment above it.
window.CAGE_COWL_NOSE_FACE = noseFace;
// `baseOver` (G2760): the cowl PRESET door hands its own shape in; a shape
// with no COWL_PROPS entry takes the engine's SIZE only (taper and length),
// exactly the 'size only' reading an empty style row always had.
window.CAGE_COWL_FOR_ENGINE = function (arch, env, face, baseOver) {
  const base = baseOver || COWL_BY_ARCH[arch];
  if (!base || !env || !face || !(env.radius > 0)) return null;
  const styled = Object.keys(base).length > 0;
  const vals = Object.assign({}, base);
  const aftW = Math.max(1e-3, face.halfW), aftH = Math.max(1e-3, face.halfH);
  const need = env.radius * (1 + COWL_CLEAR);
  const cl = v => Math.max(COWL_TAPER_LO, Math.min(COWL_TAPER_HI, v));
  // ROUND THE TAPER UP TO THE ROW'S OWN STEP, never to nearest. The row moves
  // in 0.01, and a taper of 1.1433 written back as 1.14 makes the barrel
  // 1.368 m across where the engine needs 1.372 — four millimetres of cylinder
  // head outside the cowl, produced by the rounding alone. GATE COWL caught
  // exactly that. Ceiling first, then clamp, so the cap still holds.
  const ceil2 = v => Math.ceil(v * 100 - 1e-9) / 100;
  vals.cw_taperW = cl(ceil2(need / aftW));
  vals.cw_taperH = cl(ceil2(need / aftH));
  // the barrel runs the engine's own length, plus a little for the lip roll
  vals.cw_cowlLen = +Math.max(0.05, Math.min(2, env.length * 1.10)).toFixed(3);
  // proportions taken from the preset the user approved, expressed against the
  // size this engine actually needs rather than against that aeroplane's
  const front = Math.min(aftW * vals.cw_taperW, aftH * vals.cw_taperH);
  // the lid and inlet proportions are the RADIAL preset's — a boxer keeps
  // its own lid and aperture rows (size only, see COWL_BY_ARCH)
  const PR = COWL_PROPS[arch];
  if (styled && PR) {
    vals.cw_lidLen = +Math.max(0.02, Math.min(1, vals.cw_cowlLen * PR.lid)).toFixed(3);
    vals.cw_lidR = +Math.max(0.005, Math.min(0.55, front * PR.lidR)).toFixed(3);
    vals.cw_apW = +Math.max(0.02, Math.min(0.7, front * PR.ap)).toFixed(3);
    vals.cw_apH = vals.cw_apW;
    if (PR.scoopW) {
      vals.cw_scoopW = +Math.max(0.03, Math.min(0.3, front * PR.scoopW)).toFixed(3);
      vals.cw_scoopH = +Math.max(0.02, Math.min(0.2, front * PR.scoopH)).toFixed(3);
      vals.cw_scoopLen = +Math.max(0.05, Math.min(0.8, vals.cw_cowlLen * PR.scoopLen)).toFixed(3);
    }
  }
  const note = front + 1e-9 < need
    ? arch + ' cowl: the firewall is too small — ' +
      (front * 2).toFixed(2) + ' m across where this engine needs ' +
      (need * 2).toFixed(2) + ' m'
    : null;
  return { vals, note, need, front };
};

// The starter fires on a CHANGE of architecture, exactly as `engPreset` fires
// on a change of preset: it writes the rows once and every one of them stays
// the builder's afterwards. It deliberately does NOT fire on the first build
// of a session — a loaded aeroplane carries its own cowl, and re-deriving it
// would overwrite the shape somebody saved.
//
// ...AND NOT ON A LOAD EITHER (2026-09-03). "The first build of a session" was
// the only load this guarded against; a build LOADED LATER that changed the
// architecture re-fired it and re-drew a cowl somebody had saved. The
// decision is now a pure step — "has the architecture changed since I last
// recorded it?" — with `PAGE.load` as the editor's way of saying P was
// replaced rather than edited. Published for GATE STARTER, which drives it
// without a scene; see the engine layer's own starter for the twin.
// ...AND ON A CHANGE OF THE ENGINE'S SIZE, not only of its architecture
// (2026-09-04): an O-200 swapped for an IO-360 is the same boxer in a cowl
// drawn for the smaller one, which is the clipping the user reported. The
// step is "has the architecture OR the enclosing radius OR the length
// changed since I last recorded it?" — a dress dial moves none of those.
let lastArch = null;
const envSig = (arch, R) => arch + ':' +
  (R && R.env ? (R.env.radius || 0).toFixed(2) + ':' + (R.env.length || 0).toFixed(2) : '');
function cowlArchStarter(P) {
  const specOf = window.CAGE_ENG_SPEC, EG2 = window.ENG_GEN;
  if (!specOf || !EG2 || !EG2.engResolve || !+P.engOn) return null;
  let spec, R;
  try { spec = specOf(P); R = EG2.engResolve(spec); } catch (e) { return null; }
  const arch = spec && spec.arch;
  if (!arch) return null;
  const sig = arch;                 // arch only (the size rule is withdrawn)
  if (lastArch === null) { lastArch = sig; return null; }
  if (sig === lastArch) return null;
  lastArch = sig;
  return { arch, R };
}
const prevLoad = PAGE.load;
PAGE.load = () => { if (prevLoad) prevLoad(); lastArch = null; presetNext = null; };
window.CAGE_COWL_STARTER = cowlArchStarter;
// A BIRTH IS THE ONE LOAD THAT WANTS THE FIT (2026-09-04): a card bakes a
// fresh cage with the page's default cowl rows around whatever engine it
// chose, and the load rule (rightly) keeps the starter quiet — so every
// archetype was born in a cowl drawn for the default engine. The birth flow
// asks for one fit on the next build; a saved build never does.
// RE-ARMED FOR STYLED ARCHITECTURES ONLY (2026-09-05, TURBOPROP): the size
// rule's withdrawal left the door inert, and every card born with a radial
// or a turbine came up in the DEFAULT cowl with the engine through the
// shell (the Caravan-alike: a 1.46 m PT6 in a 0.455 m fitted boxer cowl —
// seen in a screenshot, not a gate). The starter is rightly silent on a
// load; a birth asks ONCE through this door, and only an architecture with
// a COWL_BY_ARCH style answers — the boxer, the in-line and the electric
// keep the bench default exactly as the user ruled.
let fitNext = false;
window.CAGE_COWL_FIT_NEXT = () => { fitNext = true; };
// G2880: `dec` is a first pass's decision, for a placement run again over the
// wing just published (CAGE_WING_EARLY, _cage_wing.js): the starter and the
// birth are not asked twice, the same decision is applied to the new face
function cowlForEngine(P, face, stat, dec) {
  let hit, birth;
  if (dec) {
    // G2760 x G2880: a preset asked for on the first pass is applied again on the re-run over the published wing
    if (dec.preset) return Object.assign({}, cowlPreset(P, face, stat, dec.preset), { dec });
    hit = dec.hit; birth = dec.birth;
  }
  else {
    hit = cowlArchStarter(P);
    if (birthPreset) { if (!presetNext) presetNext = birthPreset; birthPreset = null; }
    // an asked-for PRESET wins this build (the arch starter above has still
    // recorded the architecture, so it does not fire on the next one instead)
    if (presetNext) {
      const key = presetNext;
      presetNext = null; fitNext = false;
      return Object.assign({}, cowlPreset(P, face, stat, key), { dec: { preset: key } });
    }
    birth = fitNext;
    if (!hit && fitNext) {
      const specOf = window.CAGE_ENG_SPEC, EG2 = window.ENG_GEN;
      try {
        const spec = specOf && +P.engOn ? specOf(P) : null;
        const R = spec && EG2 && EG2.engResolve ? EG2.engResolve(spec) : null;
        if (R && COWL_BY_ARCH[spec.arch]) hit = { arch: spec.arch, R };
      } catch (e) { hit = null; }
    }
    fitNext = false;
  }
  dec = { hit, birth };
  if (!hit) return { birth, styled: false, dec };
  const got = window.CAGE_COWL_FOR_ENGINE(hit.arch, hit.R.env, face);
  if (!got) return { birth, styled: false, dec };
  // NEW-SHAPES-1 (the Camel, 27 Oct, the user: "the cowl fits on top and on the sides, but not at the bottom, where
  // it hangs lower"): A FREE COWL KEEPS ITS SIZE. A build whose cowl is `free` (fitNose 0 - nothing from the
  // fuselage) chose its own barrel; the birth gives it the architecture's STYLE (lid, inlet, lip, roundness) and
  // leaves the fit mode, the size rows (aft half-width / half-height, tapers, length) and the barrel's vertical
  // placing (top line, bottom line, widest line) where they were. Every other fit
  // mode is fitted exactly as before.
  const KEEP = Math.round(P.fitNose) === 0
    ? new Set(['fitNose', 'cw_aftW', 'cw_aftH', 'cw_taperW', 'cw_taperH', 'cw_cowlLen',
               'cw_deckH', 'cw_keelH', 'cw_waist']) : null;
  for (const k in got.vals) if (P[k] !== undefined && !(KEEP && KEEP.has(k))) P[k] = got.vals[k];
  const UI = window.CAGE_UI;
  if (UI && UI.syncSliders) UI.syncSliders();
  if (got.note && stat) stat.textContent += '  ·  ' + got.note;
  return { birth, styled: true, dec };
}

// THE COWL PRESETS (G2760, the user's slider review: "we need presets for the
// cowl shape, one for each engine configuration" — confirmed through A0 as
// one per ENGINE TYPE). A preset is the cowl's SHAPE for that kind of engine
// and its SIZE taken from the engine that is fitted, by the same door the
// radial and the turbine have used since G154/TURBOPROP:
//
//   shape    the section, the bowl, the cheeks, the inlet KINDS — written as
//            they are (radial and turbine: COWL_BY_ARCH, the approved ones)
//   scaled   the drawn sizes (inlets, cheek height, scoop, lip), stated at
//            the reference cowl's front opening `ref.front`, and multiplied
//            by this cowl's front over it — the inlet of a Cessna on a Cub
//            would be a hole the width of the nose
//   lenScaled  the same along the cowl, against `ref.len`
//
// THE BOXER IS THE VALIDATED CESSNA'S OWN COWL (builds/cessna172_2026-09-20_
// corrected.json, front 0.307 = min(aftW x taperW, aftH x taperH), length
// 0.90). The in-line, the V and the electric are drawn for their engines:
// a long flat-sided box round an inverted in-line, a chin radiator under a V,
// a slim closed nose with two cooling slots round a motor.
//
// ONE CLICK, NEVER A BUILD RULE: the arch-change starter keeps its ruling
// (the boxer, the in-line and the electric are never restyled behind the
// builder's back — "forget that, I'll do it myself"). This door opens only
// when the builder presses a preset tile (design_flow `after`), and every
// row it writes is the builder's afterwards. Keyed by engine type; a MOUNT
// variant is a key with '@mount' after it ('flat@pusher') and needs no other
// change here (cowlPreset reads the part before the '@' as the type).
const COWL_PRESETS = {
  flat: {
    shape: { fitNose: 2,
      cw_lidRise: 0.22, cw_lidShoulder: 0.13, cw_lidRound: 0.06, cw_faceRise: -0.026,
      cw_deckSweep: 0.95, cw_keelSweep: 0.3, cw_waistSweep: 0.95,
      cw_lidMode: 1, cw_lidGap: 0.013,
      cw_deckH: 1.09, cw_keelH: 1.13, cw_waist: 0.54,
      cw_sqAftTop: 0.42, cw_sqAftBot: 0.57, cw_sqFrontTop: 0.71, cw_sqFrontBot: 0.69,
      cw_lidSqTop: 0.74, cw_lidSqBot: 0.28,
      cw_lobeN: 2, cw_lobeT: 0.56, cw_lobeAz: 0, cw_lobeSig: 34, cw_lobeTSig: 0.31,
      cw_cutSpan: 0,
      cw_apMode: 1, cw_apSq: 0.48, cw_apOffX: 0, cw_apOffY: 0, cw_pairSq: 0.625,
      cw_lipMode: 0, cw_lipRound: 0.55, cw_lipProtrude: 0.5, cw_ductFlare: 0,
      cw_scoopOn: 1, cw_scoopZ: 0, cw_scoopSq: 0.5, cw_scoopDrop: 0.7,
      cw_scoopRake: 0.18, cw_scoopAp: 0.68 },
    ref: { front: 0.307, len: 0.9 },
    scaled: { cw_lobeAmp: 0.024, cw_apW: 0.35, cw_apH: 0.12,
      cw_pairX: 0.2, cw_pairW: 0.08, cw_pairH: 0.048, cw_pairY: 0.012,
      cw_lipThick: 0.009, cw_lipDepth: 0.055, cw_lipInset: 0.028, cw_ductLen: 0.12,
      cw_scoopW: 0.065, cw_scoopH: 0.055, cw_scoopLipH: 0.011,
      cw_scoopLipDepth: 0.032, cw_scoopDuct: 0.125, cw_lidR: 0.17 },
    lenScaled: { cw_lidLen: 0.095, cw_scoopLen: 0.22 },
  },
  inline: {
    shape: { fitNose: 2,
      cw_lidRise: 0, cw_lidShoulder: 0.5, cw_lidRound: 0.5, cw_faceRise: 0,
      cw_deckSweep: 0.2, cw_keelSweep: 0.4, cw_waistSweep: 0.3,
      cw_lidMode: 1, cw_lidGap: 0.012,
      cw_deckH: 1, cw_keelH: 1.1, cw_waist: 0.2,
      cw_sqAftTop: 0.62, cw_sqAftBot: 0.66, cw_sqFrontTop: 0.6, cw_sqFrontBot: 0.6,
      cw_lidSqTop: 0.55, cw_lidSqBot: 0.55,
      cw_lobeN: 0, cw_cutSpan: 0,
      cw_apMode: 2, cw_apSq: 0.6, cw_apOffX: 0, cw_apOffY: 0, cw_pairSq: 0.8,
      cw_lipMode: 0, cw_lipRound: 0.6, cw_lipProtrude: 0.46, cw_ductFlare: 0,
      cw_scoopOn: 1, cw_scoopZ: 0, cw_scoopSq: 0.5, cw_scoopDrop: 0.6,
      cw_scoopRake: 0.1, cw_scoopAp: 0.7 },
    ref: { front: 0.307, len: 0.9 },
    scaled: { cw_lobeAmp: 0, cw_apW: 0.1, cw_apH: 0.08,
      cw_pairX: 0.2, cw_pairW: 0.06, cw_pairH: 0.05, cw_pairY: 0.02,
      cw_lipThick: 0.008, cw_lipDepth: 0.06, cw_lipInset: 0.03, cw_ductLen: 0.15,
      cw_scoopW: 0.05, cw_scoopH: 0.045, cw_scoopLipH: 0.01,
      cw_scoopLipDepth: 0.03, cw_scoopDuct: 0.12, cw_lidR: 0.17 },
    lenScaled: { cw_lidLen: 0.12, cw_scoopLen: 0.25 },
  },
  vee: {
    shape: { fitNose: 2,
      cw_lidRise: 0.02, cw_lidShoulder: 0.6, cw_lidRound: 0.45, cw_faceRise: 0,
      cw_deckSweep: 0.3, cw_keelSweep: 0.5, cw_waistSweep: 0.4,
      cw_lidMode: 1, cw_lidGap: 0.012,
      cw_deckH: 1.05, cw_keelH: 1.15, cw_waist: 0.25,
      cw_sqAftTop: 0.55, cw_sqAftBot: 0.5, cw_sqFrontTop: 0.55, cw_sqFrontBot: 0.5,
      cw_lidSqTop: 0.5, cw_lidSqBot: 0.5,
      cw_lobeN: 2, cw_lobeT: 0.45, cw_lobeAz: 35, cw_lobeSig: 30, cw_lobeTSig: 0.35,
      cw_cutSpan: 0,
      cw_apMode: 0, cw_apSq: 0.5, cw_apOffX: 0, cw_apOffY: 0, cw_pairSq: 0.8,
      cw_lipMode: 0, cw_lipRound: 0.6, cw_lipProtrude: 0.46, cw_ductFlare: 0,
      cw_scoopOn: 1, cw_scoopZ: 0.3, cw_scoopSq: 0.7, cw_scoopDrop: 0.8,
      cw_scoopRake: 0.1, cw_scoopAp: 0.85 },
    ref: { front: 0.307, len: 0.9 },
    scaled: { cw_lobeAmp: 0.02, cw_apW: 0.1, cw_apH: 0.08,
      cw_pairX: 0.2, cw_pairW: 0.06, cw_pairH: 0.05, cw_pairY: 0.02,
      cw_lipThick: 0.008, cw_lipDepth: 0.06, cw_lipInset: 0.03, cw_ductLen: 0.15,
      cw_scoopW: 0.1, cw_scoopH: 0.07, cw_scoopLipH: 0.012,
      cw_scoopLipDepth: 0.035, cw_scoopDuct: 0.15, cw_lidR: 0.17 },
    lenScaled: { cw_lidLen: 0.12, cw_scoopLen: 0.45 },
  },
  electric: {
    shape: { fitNose: 2,
      cw_lidRise: 0, cw_lidShoulder: 0.3, cw_lidRound: 0.7, cw_faceRise: 0,
      cw_deckSweep: 0.5, cw_keelSweep: 0.5, cw_waistSweep: 0.5,
      cw_lidMode: 1, cw_lidGap: 0.008,
      cw_deckH: 1, cw_keelH: 1, cw_waist: 0,
      cw_sqAftTop: 0.5, cw_sqAftBot: 0.5, cw_sqFrontTop: 0.5, cw_sqFrontBot: 0.5,
      cw_lidSqTop: 0.5, cw_lidSqBot: 0.5,
      cw_lobeN: 0, cw_cutSpan: 0,
      cw_apMode: 2, cw_apSq: 0.5, cw_apOffX: 0, cw_apOffY: 0, cw_pairSq: 0.9,
      cw_lipMode: 0, cw_lipRound: 0.6, cw_lipProtrude: 0.4, cw_ductFlare: 0,
      cw_scoopOn: 0 },
    ref: { front: 0.307, len: 0.9 },
    scaled: { cw_lobeAmp: 0, cw_apW: 0.05, cw_apH: 0.05,
      cw_pairX: 0.18, cw_pairW: 0.03, cw_pairH: 0.02, cw_pairY: 0,
      cw_lipThick: 0.007, cw_lipDepth: 0.05, cw_lipInset: 0.02, cw_ductLen: 0.08,
      cw_lidR: 0.17 },
    lenScaled: { cw_lidLen: 0.15 },
  },
  // THE FAIRED V (27 Oct, the user: "we always have built the cowl generator so it could do spitfires, so we
  // should have default settings"): the bench's own "Faired inline (Spitfire type)" preset (_cowl_gen.js), brought
  // to the cage - no aperture, the lid running straight onto a long ogival spinner, cheeks over the two banks, a
  // chin scoop; the cooling in the wing radiators (the wing's `radiators` part). Its sizes are the bench preset's,
  // stated at ITS front (min(0.46 x 0.82, 0.42 x 0.84) = 0.353) and length (1.02), so they scale to the fitted engine
  faired: {
    shape: { fitNose: 2,
      cw_lidRise: 0.015, cw_lidShoulder: 0.62, cw_lidRound: 0.3, cw_faceRise: 0.01,
      cw_deckSweep: 0, cw_keelSweep: 0.3, cw_waistSweep: 0,
      cw_lidMode: 1, cw_lidGap: 0.004,
      cw_deckH: 1, cw_keelH: 1, cw_waist: 0,
      cw_sqAftTop: 0.55, cw_sqAftBot: 0.55, cw_sqFrontTop: 0.525, cw_sqFrontBot: 0.525,
      cw_lidSqTop: 0.5, cw_lidSqBot: 0.5,
      cw_lobeN: 2, cw_lobeT: 0.55, cw_lobeAz: 52, cw_lobeSig: 26, cw_lobeTSig: 0.26,
      cw_cutSpan: 0,
      cw_apMode: 0, cw_apSq: 0.5, cw_apOffX: 0, cw_apOffY: 0, cw_pairSq: 0.8,
      cw_lipMode: 1, cw_lipRound: 0.55, cw_lipProtrude: 0.5, cw_ductFlare: 0,
      cw_scoopOn: 1, cw_scoopZ: 0.3, cw_scoopSq: 0.7, cw_scoopDrop: 0.8,
      cw_scoopRake: 0.4, cw_scoopAp: 0.75, cw_spinRound: 0.32, cw_noseOff: 0 },
    ref: { front: 0.353, len: 1.02 },
    scaled: { cw_lobeAmp: 0.045, cw_scoopW: 0.13, cw_scoopH: 0.09, cw_scoopLipH: 0.014,
      cw_lipThick: 0.009, cw_lipDepth: 0.055, cw_lipInset: 0.028, cw_ductLen: 0.12,
      cw_scoopLipDepth: 0.032, cw_scoopDuct: 0.125, cw_spinR: 0.22 },
    lenScaled: { cw_lidLen: 0.55, cw_scoopLen: 0.5, cw_spinLen: 0.60 },
  },
  // the approved two: COWL_BY_ARCH's shape and COWL_PROPS' proportions
  radial: { arch: true },
  turbine: { arch: true },
};
window.CAGE_COWL_PRESET_KEYS = Object.keys(COWL_PRESETS);
let presetNext = null;
window.CAGE_COWL_PRESET_NEXT = key => { presetNext = String(key); };
// NEW-PLANE (3 Nov): THE BIRTH'S PRESET. The new-plane generator gives every aeroplane the cowl preset of its engine
// type (the user: "The cowl gets its preset from Engine type and engine architecture"), but a birth is a LOAD, and a
// load clears `presetNext` (PAGE.load below: a load is not a row change). This door survives the load and is spent on
// the birth's first cowl build - or dropped by a build with no cowl, so it can never fire later behind the builder's back.
let birthPreset = null;
window.CAGE_COWL_BIRTH_PRESET = key => { birthPreset = key ? String(key) : null; };
// every row's own range, so a scaled size can never leave its slider
const ROW_RANGE = {};
for (const g of ROWS) for (const r of (g.rows || []))
  if (typeof r.lo === 'number' && typeof r.hi === 'number')
    ROW_RANGE['cw_' + r.k] = [r.lo, r.hi];
const inRange = (k, v) => {
  const r = ROW_RANGE[k];
  return r ? Math.max(r[0], Math.min(r[1], v)) : v;
};
// QOL 7 (the user, 2 Dec, their tuned generated tourer: "these params are better starting points, simpler"): A PRESET'S
// VARIANT, '<type>~<variant>' - the type's own preset (its engine fit, its reference) with the variant's rows over it.
// 'flat~tour' is the n23 tourer's flat cowl as the user tuned it (a round bowl, the deck and keel at the body's own
// heights, the waistline lower, gentler sweeps, squarer aft and rounder fore, no cylinder bulges); New Plane asks for
// it for a nose flat engine in the n23 class only (the LSA's flat stays the plain preset: its nose wheel load)
// WS-652 (the user, 25 Dec: "That plane has cleanest base settings for the cowls ... can you look at it and update the new
// plane generation?"): THE USER'S SECTION for every nose cowl New Plane draws - the bowl, the deck and keel at the body's
// own heights, the waistline, the sweeps, the squareness - each type keeping only what its engine needs: its inlets and
// scoop (the type's own preset), the V's cheeks over its two banks (lobes), the motor's closed nose (no scoop). The
// radial's ring and the turbine's nose are the engine's own shapes (COWL_BY_ARCH) and the faired V is a chosen look:
// no variant. A new plane only (New Plane asks for it): no saved build and no card moves
const USER_SECTION = { cw_lidRise: 0, cw_lidShoulder: 0.01, cw_lidRound: 0.99, cw_faceRise: 0,
                       cw_deckSweep: 0.25, cw_keelSweep: 0.25, cw_waistSweep: 0,
                       cw_deckH: 1, cw_keelH: 1, cw_waist: 0.31,
                       cw_sqAftTop: 0.57, cw_sqAftBot: 0.8, cw_sqFrontTop: 0.5, cw_sqFrontBot: 0.5 };
const COWL_VARIANTS = {
  'flat~tour': Object.assign({}, USER_SECTION, { cw_lobeN: 0 }),          // (no cylinder bulges: the user's)
  'inline~tour': Object.assign({}, USER_SECTION, { cw_lobeN: 0 }),
  'vee~tour': Object.assign({}, USER_SECTION),                             // (the cheeks stay: the two banks)
  'electric~tour': Object.assign({}, USER_SECTION, { cw_lobeN: 0 }),
};
function cowlPreset(P, face, stat, keyIn) {
  const [key, variant] = String(keyIn).split('~');
  const arch = key.split('@')[0];
  const pr = COWL_PRESETS[arch];
  if (!pr) return { birth: false, styled: false };
  const base0 = pr.arch ? COWL_BY_ARCH[arch] : pr.shape;
  const VAR = variant ? COWL_VARIANTS[arch + '~' + variant] : null;
  const base = VAR ? Object.assign({}, base0, VAR) : base0;
  let vals = Object.assign({}, base);
  // the fitted engine's size, when there is an engine to measure
  let env = null;
  try {
    const specOf = window.CAGE_ENG_SPEC, EG2 = window.ENG_GEN;
    if (specOf && EG2 && EG2.engResolve && +P.engOn) {
      const R = EG2.engResolve(specOf(P));
      env = R && R.env;
    }
  } catch (e) { env = null; }
  if (env && face) {
    const got = window.CAGE_COWL_FOR_ENGINE(arch, env, face, base);
    if (got) {
      vals = got.vals;
      if (got.note && stat) stat.textContent += '  ·  ' + got.note;
    }
  }
  if (!pr.arch && face) {
    const tW = vals.cw_taperW != null ? vals.cw_taperW : +P.cw_taperW;
    const tH = vals.cw_taperH != null ? vals.cw_taperH : +P.cw_taperH;
    const len = vals.cw_cowlLen != null ? vals.cw_cowlLen : +P.cw_cowlLen;
    const front = Math.min(face.halfW * tW, face.halfH * tH);
    const k = front > 0 ? front / pr.ref.front : 1;
    const kl = len > 0 ? len / pr.ref.len : 1;
    for (const n in (pr.scaled || {}))
      vals[n] = +inRange(n, pr.scaled[n] * k).toFixed(4);
    for (const n in (pr.lenScaled || {}))
      vals[n] = +inRange(n, pr.lenScaled[n] * kl).toFixed(4);
  }
  for (const n in vals) if (P[n] !== undefined) P[n] = vals[n];
  const UI = window.CAGE_UI;
  if (UI && UI.syncSliders) UI.syncSliders();
  // `styled` keeps the birth's section seed away: the preset's section stands
  return { birth: false, styled: true };
}

// THE SECTION THE FUSELAGE IMPLIES, as the five firewall rows. `fitted`
// writes it every build; a BIRTH in `sealed` writes it once (below), so a
// newborn's cowl meets its nose with no step and the rows are the builder's
// from then on. yc is the face's mid-height, so the two halves are equal by
// construction and the deck/keel scalings must not then shorten one of them.
function sectionFromFace(face) {
  const out = { deckH: 1, keelH: 1, waist: face.waist || 0 };
  const fit = fitSection(face);
  if (fit && fit.top) out.sqAftTop = sqOf(fit.top);
  if (fit && fit.bot) out.sqAftBot = sqOf(fit.bot);
  return out;
}

// G2880 (NACELLE-LAG): the faces this layer stands on the WING (the pylon, the
// nacelle pair) are read off CAGE_WING, which the wing layer - later in the
// chain - publishes; the placement is handed to the wing's early readers
// (CAGE_WING_EARLY, _cage_wing.js) and placed again, once, over the wing this
// build publishes when that wing reads differently. A nose or a pusher face
// never touches the wing and is placed once, as it always was.
// (ENGINE-CONFIGS-2: and the three's / the four's nacelles, mounts 5 and 6)
const onWing = P => { if (window.CAGE_PARTS.unitsFree(P)) return window.CAGE_PARTS.unitsOnWing(P);      // (ENGUNITS E2)
  const m = Math.round(+(P && P.engMount) || 0); return m === 2 || m === 3 || m === 5 || m === 6; };
// ENGUNITS E1: a bare Engine 1 and a further engine in its own cowl (_cage_parts.js ownCowl; false on every build without eu<n>_own)
const ownCowlAlone = P => !+P.cowlOn && window.CAGE_PARTS.ownCowl(P);
const facesSig = ctx => {
  const P = ctx.P;
  if (!(+P.cowlOn || ownCowlAlone(P)) || !onWing(P)) return null;
  const FS = (CG2 && CG2.CAGE_UNIT || 1) * (P.planeScale || 1);
  return JSON.stringify(engineFaces(ctx.mesh, FS, P));
};
const prevPost = PAGE.post;
PAGE.post = ctx => {
  if (prevPost) prevPost(ctx);
  const EW = window.CAGE_WING_EARLY;
  if (EW) EW.place('cowl', ctx, cowlPlace, () => facesSig(ctx));
  else cowlPlace(ctx, null);
};
// the layer's own build; `again` is the first pass's starter decision when the
// wing places it again (returned here for that)
// G3914: the nacelle's size off the engine it wraps: the envelope's half-span and half-height (about the crank, the
// thrust line the face stands on) plus a clearance, the barrel its length plus a margin; null without an engine
const NAC_CLEAR_W = 0.04, NAC_CLEAR_H = 0.10, NAC_MARGIN_L = 0.06, NAC_TAPER = 0.96;
function nacelleOfEngine(P) {
  try {
    const specOf = window.CAGE_ENG_SPEC, EG2 = window.ENG_GEN;
    const spec = specOf && +P.engOn ? specOf(P) : null;
    const R = spec && EG2 && EG2.engResolve ? EG2.engResolve(spec) : null;
    const e = R && R.env;
    if (!e || !isFinite(e.x0) || !isFinite(e.y0)) return null;
    return { aftW: Math.max(Math.abs(e.x0), Math.abs(e.x1)) + NAC_CLEAR_W,
             aftH: Math.max(Math.abs(e.y0), Math.abs(e.y1)) + NAC_CLEAR_H,
             cowlLen: Math.abs(e.z1 - e.z0) + NAC_MARGIN_L };
  } catch (err) { return null; }
}
// HEAT-NET H1b: THE FIREWALL A COWL UNIT SITS ON, as CW.coolRing takes it. On the body: the face's half-sizes and the
// exponents fitted to its outline (fitSection; none fitted: the cowl's own aft section's, so a fitted cowl reads flush),
// in the frame of the first unit's shell (a clone scaled to another face is that face scaled back, sx sy). Off the body
// (a nacelle, a pylon): the bench's stub stands for it, only the stand-off is said. The gap: the stand-off off the body,
// cowlBodyGap on it (absent 0), over sqrt(kf) so the scaled clone's band comes out right once scaled by kf.
function coolFw(u, u0, P, kf) {
  const f = u.face, f0 = u0.face, kk = kf > 0 ? kf : 1;
  const gap = Math.max(0, f.synthetic ? +P.cowlGap || 0 : +P.cowlBodyGap || 0) / Math.sqrt(kk);
  if (f.synthetic) return { gap };
  const sx = u.kind !== u0.kind && f0.halfW > 0 ? f.halfW / f0.halfW : 1, sy = u.kind !== u0.kind && f0.halfH > 0 ? f.halfH / f0.halfH : 1;
  const fit = fitSection(f), s0 = CW.sectionAtZ(0);
  return { halfW: f.halfW / sx, halfH: f.halfH / sy, nT: fit && fit.top > 0 ? fit.top : s0.nT, nB: fit && fit.bot > 0 ? fit.bot : s0.nB, gap };
}
// the rows of a cowl that fits the body's end `f` and keeps the front end Engine 1's nacelle has (its half-width and half-height
// at the propeller, over the body's); FITTED: the ones the last build drew, by engine (_cage_parts.js unitOwn starts from them)
let FITTED = {};
function bodyFit(P, f) {
  const NE = Math.round(+P.fitNose || 0) ? nacelleOfEngine(P) : null, k = (a, t, h) => Math.max(0.35, Math.min(1, (a * (+t || 1)) / Math.max(0.05, h)));
  return { fitNose: 1, cw_aftMode: 0, cw_inletOn: 0, cw_taperW: k(NE ? NE.aftW : +P.cw_aftW || f.halfW, P.cw_taperW, f.halfW), cw_taperH: k(NE ? NE.aftH : +P.cw_aftH || f.halfH, P.cw_taperH, f.halfH) };
}
function cowlPlace(ctx, again) {
  if (CW.__eyeDet0 != null) { CW.P.detail = CW.__eyeDet0; CW.__eyeDet0 = null; }   // G3713: a thrown build's dial
  const { scene, mesh, P, stat } = ctx;
  dispose(group); group = null;
  // ENGINE-COOLING: what the cowl opens to the air (CW.coolOpenings, below), the join's spec.cooling; no cowl, no openings
  window.CAGE_COOL_OPEN = null; window.CAGE_COWL_SHELLS = null;
  const lone = ownCowlAlone(P);            // (E1: no shell for Engine 1, its own for the unit that has one)
  if (!P.cowlOn) { birthPreset = null; if (!lone) return null; }

  const FS = (CG2 && CG2.CAGE_UNIT || 1) * (P.planeScale || 1);
  const units = engineFaces(mesh, FS, P);
  if (!units.length) { if (stat) stat.textContent += '  ·  cowl: no engine face on this body'; return null; }
  const AF = GG ? GG.cageAirframe(mesh, FS) : null;
  // ENGUNITS E1: ONE SHELL PER LOOK. `shell` is the layer's own build, to one station off one set of rows; Engine 1's runs
  // as it always did (the last, so the cowl module holds its values for the layers after this one), and a unit with its
  // own look (_cage_parts.js unitOwns: eu2_own) runs it first, off ITS rows and to ITS face. `own` is that unit's index
  // (E1) ONE NACELLE JOINING BOTH (engJoin, the in-line push-pull): no tail cones, the loft between the two shells' own
  // firewall outlines instead; only with a cowl at each end
  const rearU = units.find(u => u.tandemRear), PTU = window.CAGE_PARTS;
  const joined = !!rearU && !lone && !(PTU.unitsFree(P) && rearU.unit) && +P.engJoin > 0 && !(PTU.wears(P, rearU.look || 0) && P[PTU.unitKey(PTU.wears(P, rearU.look), 'cowlOn')] === 0);
  // the look a face wears: its own engine's rows, or those of the engine it is identical to (_cage_parts.js wears)
  const lookOf = u => PTU.wears(P, u.look || 0);
  const shell = (P, u0, own) => {
  const inOne = joined && (!own || !!u0.tandemRear);   // (the joined nacelle is that pair's own: another engine keeps its tail cone)
  LIVE_P = P;
  const station = u0.face;
  // SIZE from the cap, SHAPE from the first dense slice behind it (a
  // synthetic face has no body behind it and stays round)
  const prof = AF && !station.synthetic
    ? noseProfile(AF, (own && u0.aft ? aftSampleZ : noseSampleZ)(AF, station.z, station.halfW), 180) : null;
  const face = Object.assign({}, station,
    prof ? { uv: prof.uv, waist: prof.waist } : { uv: null, waist: 0 });

  // G154: BEFORE the values are pushed, not after. The engine layer's post
  // runs AFTER this one (build.js MANIFEST.editor order), so applying the
  // starter there would leave the cowl a build behind its own engine — the
  // staleness the manifest's own comments warn about twice. It runs here, with
  // the firewall just measured and the panel's values not yet copied, so the
  // cowl this frame draws is the cowl the new engine asked for.
  // (a unit's own look is never born: it starts from what Engine 1 wears, unitOwn)
  const forEng = (own ? null : cowlForEngine(P, face, stat, again)) || { birth: false, styled: false };
  // A BIRTH SEEDS THE SECTION ONCE (G213): sealed is the default now, so a
  // newborn would otherwise wear the bench's own section against a nose
  // that is not that shape. Written into the PANEL's rows (they are the
  // keeper in sealed mode) — a styled architecture (radial, turbine) has
  // just been given its round section and is left alone.
  if (forEng.birth && !forEng.styled && Math.round(P.fitNose) === 2 &&
      !station.synthetic && face.uv) {
    const sec = sectionFromFace(face);
    for (const k in sec) if (P['cw_' + k] !== undefined) P['cw_' + k] = sec[k];
    const UI = window.CAGE_UI;
    if (UI && UI.syncSliders) UI.syncSliders();
  }

  // push the panel's values into the cowl's own parameter set
  for (const k of SHOWN) {
    const v = P['cw_' + k];
    if (v !== undefined && CW.P[k] !== undefined) CW.P[k] = v;
    // CABIN-CRAFT: an absent row is its default, not the last aeroplane's value (CW.P is one object for every build)
    else if (v == null && k in ABSENT_AT) CW.P[k] = ABSENT_AT[k];
  }
  // THE SPLIT LINE IS ALWAYS LEVEL (the user 13 Nov via A0: "the cowl's side split line ... must ALWAYS draw straight and
  // level, not distorted by the cowl's section"): the panel joint and its camloc row at the height partY gives at the
  // firewall, a fixed width (_cowl_gen.js partLevel 1, its own default). No row, and a saved cw_partLevel is read by
  // nothing: the spec keeps its bytes, so no certificate, bench or parked key moves - the drawing only.
  CW.P.partLevel = 1;
  // THE AFT SECTION IS THE FIREWALL — its size AND its shape. One section, not
  // two that are asked to agree.
  // THE STUB NEVER SHAPES THE COWL HERE, whatever the fit mode. `inheritStub`
  // makes eSqAftTop / eSqAftBot / eDeckH / eKeelH / eWaist read `stubSqTop` and
  // friends, and those are not on this panel — so leaving it set would make the
  // aft-section sliders below dead controls, which is the same trap in a
  // different direction. Off always; the fuselage or the builder decides.
  CW.P.inheritStub = 0;

  // FIT MODES. The cowl's back end IS the firewall, but "fits the firewall" and
  // "is shaped like the firewall" are two claims, and a builder may want only
  // the first — a cowl that seals to the nose and is then drawn by eye is a
  // real thing to want, and it is how most of the tool's presets were made.
  //   0 free       nothing inherited; the tool's own controls, entirely
  //   1 fitted     size AND section from the body (the default)
  //   2 sealed     size from the body, SECTION from the tool's controls
  // RULING (the user, 2026-09-03): "fitted means the body wins." A saved
  // build carries cw_aftW / cw_aftH / cw_waist / cw_sqAftTop / cw_sqAftBot
  // as deviations, and in mode 1 they are re-derived from the firewall on
  // every load — by design, not by accident. A builder who wants the saved
  // section honoured chooses `sealed`.
  const mode = Math.round(P.fitNose);
  let fit = null;
  if (mode === 1 || mode === 2) {
    // G3914: A NACELLE FITS ITS ENGINE (the user, 4 Nov: "your nacelle is much too big, no reason to have it this tall
    // and wide"). Off the body (a pylon, a wing nacelle) there is no firewall to fit: the face is the engine's own
    // plate (0.16 m half-width), so a fitted nacelle came out a third of the engine's width, and a free one wore the
    // NOSE cowl's rows it was saved with (the Cessna's firewall: 1.14 x 0.89 m round a flat four 0.31 m tall). The
    // size is the ENGINE's envelope (ENG_GEN.engResolve: the cylinders' span, the case's height) plus a clearance,
    // and the barrel its length; the section stays the builder's (sealed) or the fit's (fitted)
    const NE = station.synthetic ? nacelleOfEngine(P) : null;
    CW.P.aftW = NE ? NE.aftW : face.halfW;
    CW.P.aftH = NE ? NE.aftH : face.halfH;
    // (the barrel HOLDS its width to the propeller's end: a pusher's cylinders sit there, and a nose cowl's taper
    // - 0.76 on the Cessna - put their heads through the skin; the hardware on the case top takes the height's margin)
    if (NE) {
      CW.P.cowlLen = NE.cowlLen; if (P.cw_cowlLen !== undefined) P.cw_cowlLen = NE.cowlLen;
      CW.P.taperW = Math.max(+CW.P.taperW || 0, NAC_TAPER); CW.P.taperH = Math.max(+CW.P.taperH || 0, NAC_TAPER);
      if (P.cw_taperW !== undefined) P.cw_taperW = CW.P.taperW;
      if (P.cw_taperH !== undefined) P.cw_taperH = CW.P.taperH;
    }
  }
  // GR: THE NACELLE FITTED TO ITS GEAR (nacGearFit): its section (free mode too), its tail cone's length
  if (face.gearFit) {
    const g = face.gearFit;
    CW.P.aftW = Math.max(mode === 0 ? CW.P.aftW : 0, g.halfW); CW.P.aftH = Math.max(mode === 0 ? CW.P.aftH : 0, g.halfH);
    CW.P.aftMode = 1; CW.P.tailLen = g.tailLen;
  }
  if (mode === 1) {
    // SECTION FROM THE BODY (sectionFromFace), then the fitted values back on
    // the panel, so the sliders read what the cowl is rather than what it
    // was before the body decided
    fit = sectionFromFace(face);
    Object.assign(CW.P, fit);
    syncFitted();
  }

  // THE FIREWALL LIP GOES WHERE THERE IS A FIREWALL. On a synthetic face
  // closed by the bench's tail cone (a nacelle, `aftMode` 1) the shell does
  // not end at z = 0 at all — it carries on aft — so a folded edge there
  // would be a rolled hem in the middle of a continuous surface, and the
  // skin's aft row would stand off the cone by the lip's own lap.
  if (inOne && CW.P.inletOn) CW.P.inletOn = 0;   // (no tail cone, so no inlet in one: nothing opens to the air there)
  const nacelle = station.synthetic && (inOne || Math.round(CW.P.aftMode) === 1);
  // HULL-B34: A FIN NACELLE CROSSES ITS FIN - its tail cone runs from the engine's face back past the fin's trailing
  // edge at that height (0.25 beyond), whatever the row says
  if (nacelle && face.fin && isFinite(face.fin.zTE)) CW.P.tailLen = Math.max(0.4, face.z - face.fin.zTE + 0.25);
  if (CW.P.fwLipOn !== undefined) CW.P.fwLipOn = nacelle ? 0 : CW.P.fwLipOn;
  CW.prepareLid();
  // G3713 (COWL-RES): THE EYE VARIANT'S COWL - from variant 1 up the cowl is sampled at detail 2 (the page's own
  // `cowl detail` row at its top, 2x the samples round and along), for this build only: nothing saved. Every builder
  // below reads the dial (the lips, the spinner, the propeller, the aft ring), so it holds until this function returns
  // (restored there, and at the top of the next call should a build have thrown). Held off in a parked aeroplane's
  // capture and by ?eye=off (CAGE_EYE_VARIANT_OF says 0 there).
  const eyeV = window.CAGE_EYE_VARIANT_OF ? window.CAGE_EYE_VARIANT_OF() : 0;
  // G3715: variant 1 only - the cowl is drawn in every view, and the user wants no smoothing outside (27 Oct); the
  // 01:55 stills showed detail 2 changes nothing in the seat's view (v0 = v1): variants 2-4 keep the cowl's own dial
  if (eyeV === 1) { CW.__eyeDet0 = CW.P.detail; CW.P.detail = Math.max(2, +CW.P.detail || 1); }
  CW.prepareMesh();
  // COWL ALPHA (G29, user): see the engine through the shell. The view panel
  // owns the dial (viewer state, never spec) and the materials are built to
  // it — read HERE, before the shell is built, because the alpha is now part
  // of which material this is rather than a property set on it afterwards.
  let cA = (window.CAGE_VIEW && window.CAGE_VIEW.cowlA != null)
    ? window.CAGE_VIEW.cowlA : 1;
  // SEE INSIDE takes the cowl too, and for the reason it exists: the engine
  // is the first thing anybody wants to reach through the covering, and the
  // shell is what stands in front of it. The switch MULTIPLIES the dial the
  // same way it does the cage's own alphas — a builder who has already
  // ghosted the cowl keeps their value — and `xray` on the group is what
  // tells the pick this shell is not a thing you can click ON (app.js).
  const XRAY = !!(window.CAGE_VIEW && window.CAGE_VIEW.xray);
  if (XRAY) cA = Math.min(cA, window.CAGE_VIEW.xrayA || 0.12);
  const M = cowlMats(cA), aps = CW.apertureList();
  // ENGINE-COOLING (futureDesigns/ENGINE-COOLING-2026-11.md): the openings, measured off the cowl this frame draws (m2,
  // per cowl: every engine wears the same one); its own global (CAGE_COOL_OPEN, as CAGE_BOOMS), the join carries them to spec.cooling, the core decides which way each
  // faces (genCoolOpen) and what air they pass (genCooling)
  // (HEAT-NET H1b: with the firewall this shell sits on - coolFw above - for the ring and the band; u0 is the face the
  // shell is built to, units[0] for Engine 1)
  let open = null;
  if (CW.coolOpenings) { try { open = CW.coolOpenings(aps, coolFw(u0, u0, P)); } catch (e) { open = null; } }
  if (!own) window.CAGE_COOL_OPEN = open;

  if (!own) {
  group = new THREE.Group();
  // NAMED for the editor (G76/G77): the part table says which layer a
  // part lives in, and G79's raycast resolves a hit to a part through
  // that. One string, no behaviour.
  group.name = 'cageLayer:cowl';
  group.userData.xray = XRAY ? 1 : 0;
  }
  const cowl = new THREE.Group();
  CW.buildSurface(cowl, M, aps);
  // the folded aft edge and its inner return — guarded like buildDetail is,
  // because the cowl module is shared with a bench that may predate it
  if (CW.buildFirewallLip) CW.buildFirewallLip(cowl, M);
  CW.buildLips(cowl, M, aps);
  // (ENGINE-COOLING 3: the scoop's meshes marked, so a push-pull's aft cowl can wear its own - cw_scoopAft, below;
  // the same meshes in the same order, a flag on each)
  const markScoop = (into, rev) => {
    const sg = new THREE.Group(), r0 = CW.P.scoopRev;
    if (rev != null) CW.P.scoopRev = rev;
    try { CW.buildScoop(sg, M); } finally { CW.P.scoopRev = r0; }
    for (const ch of sg.children.slice()) { ch.userData.coolScoop = 1; into.add(ch); }
  };
  markScoop(cowl, null);
  // G94: the fasteners, the parting line and the oil door — the three things
  // that say this panel comes off. Guarded, because the cowl module is shared
  // with a bench that may predate them.
  const nDet0 = cowl.children.length;
  if (CW.buildDetail) CW.buildDetail(cowl, M);
  // WS-522: the panel lines, camlocs and oil door that fall in a cut-out go with the skin (nothing without one)
  if (CW.trimHoles && +CW.P.holeN > 0) CW.trimHoles(cowl, nDet0);
  if (CW.buildGills) CW.buildGills(cowl, M);          // PROPER-COWLS: the side gills (off unless gillOn)
  if (CW.buildCylinders) CW.buildCylinders(cowl, M);  // PROPER-COWLS: the head cylinders + their fillet (off unless cylOn)
  if (CW.buildGrille) CW.buildGrille(cowl, M);        // CAR-1: the grille (off unless grilleOn)
  if (CW.buildCap) CW.buildCap(cowl, M);              // CAR-1: the radiator cap (off unless capOn)
  // CAR-1: the headlamps (off unless lampOn), their shells in the BODY's livery material
  if (CW.buildBlinkers) CW.buildBlinkers(cowl, M);    // CAR-3: the wingtip teardrops as blinkers (off unless blinkOn)
  if (CW.buildLamps) CW.buildLamps(cowl, M, (typeof window !== 'undefined' && window.CAGE_SECMAT)
    ? window.CAGE_SECMAT('body', { surf: 0, fieldM: 1, side: THREE.DoubleSide, opacity: 1, tint0: 0xc8c8c8 }) : null);
  // THE INSIDE OF THE SHELL (G243.1, the user, with the back faces of the
  // barrel ringed on a screenshot: "I meant the inside faces of the cowl").
  // Every skin mesh gets a TWIN in the interior's material, BackSide, so
  // through any gap, aperture or stand-off the inside of the shell is the
  // same near-black the fold's return and the throats are, instead of the
  // livery lit from the wrong side.
  //
  // A MILLIMETRE AND A HALF INSIDE THE SKIN, NOT ON IT (G243.3, the user:
  // "the nose of the plane shows black in game. It's fine in the editor").
  // The first cut shared the skin's geometry and relied on the skin being
  // FrontSide; it never was (see cowlMats), and the game rebuilds every
  // payload material DoubleSide anyway, so the twin's outward face sat at
  // the skin's depth and won the nose. Offset inward along the skin's own
  // normals the twin is BEHIND the skin from outside and IN FRONT of it from
  // inside, whatever side either material is built with, in the editor and
  // in flight alike. Its own position buffer; everything else shared.
  //
  // WHY BackSide AND NOT A FLAG IN THE SHADER: three.js's back-face test is
  // the WINDING, so it is only as good as the winding is consistent — and it
  // was measured, on every preset: the barrel agrees with its outward normals
  // on every triangle, the lips face forward, the lofts face out (GATE COWL
  // holds it). An inward-wound loft would not be dark, it would be missing.
  {
    const twins = [];
    cowl.traverse(o => { if (o.isMesh && o.material === M.skin) twins.push(o); });
    for (const o of twins) {
      const g = o.geometry.clone();
      const pa = g.attributes.position, na = o.geometry.attributes.normal;
      if (na && pa.count === na.count) {
        for (let i = 0; i < pa.count; i++)
          pa.setXYZ(i, pa.getX(i) - na.getX(i) * INNER_OFF,
                       pa.getY(i) - na.getY(i) * INNER_OFF,
                       pa.getZ(i) - na.getZ(i) * INNER_OFF);
        pa.needsUpdate = true;
      }
      const t = new THREE.Mesh(g, M.innerBack);
      t.name = o.name; t.userData.innerTwin = 1;
      if (o.userData.coolScoop) t.userData.coolScoop = 1;
      o.parent.add(t);
    }
  }
  // PROPER-COWLS: the head cylinders and the shell cut each other, the twins with them (off unless cylOn)
  if (CW.cutCylJoin) CW.cutCylJoin(cowl);
  // THE NACELLE TAIL CONE (2026-09-04): on a face that is not the body's,
  // `aftMode` 1 closes the shell on the bench's own tail cone — the pylon
  // scenery off, the cone in the cowl's skin
  if (station.synthetic && !inOne && Math.round(CW.P.aftMode) === 1) {
    CW.P.pylon = 0;
    CW.buildAft(cowl, M);
  }
  // NO buildAft — THE STUB FUSELAGE IS NOT DRAWN HERE.
  // `buildAft` is the bench's stand-in for the aeroplane: at aftMode 0 it lofts
  // a constant section aft from the firewall in `mats.host`, and at aftMode 1 a
  // pod tail cone. On the bench that is what gives the cowl something to sit
  // against; here the real fuselage IS the thing it sits against, and drawing
  // both put a grey blob between the cage's nose and the cowl. Same move the
  // gear layer makes with `stubAirframe`: the stub exists so the module can be
  // developed alone, and integration is exactly the moment it goes away.
  return { cowl, M, aps, open, face, mode, forEng, markScoop, XRAY, ring: inOne && CW.fireRing ? CW.fireRing(96) : null };
  };
  const over = ((window.CAGE_CHAIN && window.CAGE_CHAIN.over) || ((p, o) => Object.assign({}, p, o)));
  const ownShells = {};
  for (const u of units) {
    const i = lookOf(u);
    if (!i || i in ownShells || !PTU.unitOwns(P, i)) continue;
    const PU = PTU.unitP(P, i, over);
    if (!+PU.cowlOn) { ownShells[i] = null; continue; }      // (its own look, and no cowl in it)
    // ENGOWN-AFT (25 Dec, GATE ENGUNITS 4d): "its own" switched on starts from the cowl it wears, row for row. Until a row of
    // its own moves it IS that cowl, so it wears it as before: the clone, with an aft unit's turned scoop (scoopAft) and the
    // face scale of another kind of face. Built as its own shell instead, it lost both (the push-pull's rear cowl flew
    // 0.0399 cooling drag for 0.0675). The first row that moves makes it its own.
    if (PTU.unitLook().every(row => (PU[row] == null && P[row] == null) || PU[row] === P[row])) continue;
    // the cowl module's set is one object for every build: put back after, so Engine 1's rows land on what they always did
    const was = Object.assign({}, CW.P), read = {};
    for (const row of PTU.unitLook()) read[row] = PU[row];
    try { ownShells[i] = shell(PU, u, i); }
    finally {
      for (const k of Object.keys(CW.P)) if (!(k in was)) delete CW.P[k];
      Object.assign(CW.P, was); CW.__eyeDet0 = null;
    }
    // what the fit decided goes back on the unit's own rows, as syncFitted puts Engine 1's on the panel
    for (const row of PTU.unitLook()) if (PU[row] !== read[row] && PU[row] != null) P[PTU.unitKey(i, row)] = PU[row];
  }
  // AN ENGINE ON THE BODY, IDENTICAL TO ONE OFF IT (20 Dec: a nose engine added to a wing twin): the nacelle's shell scaled to
  // the body's end was a tunnel with the propeller inside it. It wears Engine 1's cowl FITTED to the body: the firewall's
  // section, no tail cone, its front end the size Engine 1's is. A free list's alone: a preset's first engine is the nose's
  const bodyShells = {};
  FITTED = {};
  if (!lone && PTU.unitsFree(P) && units[0].face.synthetic) for (const u of units) {
    if (u.face.synthetic || lookOf(u) || bodyShells[u.look]) continue;
    const fit = bodyFit(P, u.face), was = Object.assign({}, CW.P);
    FITTED[u.look] = fit;
    try { bodyShells[u.look] = shell(Object.assign({}, P, fit), u, u.look); }
    finally {
      for (const k of Object.keys(CW.P)) if (!(k in was)) delete CW.P[k];
      Object.assign(CW.P, was); CW.__eyeDet0 = null;
    }
  }
  const lead = lone ? Object.values(ownShells).find(Boolean) : shell(P, units[0], 0);
  if (!lead) return null;                  // (the unit that owns a cowl is not drawn on this body)
  const { cowl, M, aps, face, mode, forEng, markScoop, XRAY, ring } = lead;
  if (lone) { group = new THREE.Group(); group.name = 'cageLayer:cowl'; group.userData.xray = XRAY ? 1 : 0; }
  else group.add(cowl);
  // (the nose cone and the propeller are the ENGINE's children now — G29;
  // _cage_eng.js builds them on the crank)

  // ON THE FACE. The cowl's own origin is its firewall, so the group only has
  // to move to the aperture's centre — x on the centreline, y at the face's
  // middle (which is NOT y = 0: a drooping nose puts it well below), z at the
  // face itself plus whatever stand-off the builder asked for.
  // ONE SHELL PER ENGINE (2026-09-04): the first unit's cowl is the one just
  // built; every further unit (a wing pair's other side) wears a clone at
  // its own face. An AFT unit turns the shell round — its firewall end stays
  // on the face, its inlet faces the propeller behind.
  // (2026-09-04, the user's screenshot: the second cowl a metre off its
  // engine — the clone's group was a CHILD of the first unit's group and
  // inherited its translation and its π turn. Every unit now has its own
  // group under an identity root.)
  const ex = Math.max(0, P.explodeD || 0) * FS;
  // ENGINE-COOLING 3: each unit's shell (the engine layer reads the heads against unit 0's), and the area each unit's
  // openings are worth against unit 0's (a clone scaled to another kind of face scales its openings by sx sy)
  const shells = [], unitK = [];
  units.forEach((u, k) => {
    const f = u.face;
    // E1: a unit with its own look wears its own shell (the pair's second side a clone of it), or none if its cowl is off
    const lk = lookOf(u), own = lk && lk in ownShells ? ownShells[lk] : bodyShells[u.look] || undefined;
    if (own === null || (lone && !own)) { unitK.push({ aft: !!u.aft, k: 1, bare: 1 }); return; }
    const c = own ? (own.used ? own.cowl.clone() : own.cowl) : k === 0 ? cowl : cowl.clone();
    if (own) { own.used = 1; if (lk) c.name = 'edCowlU' + lk; }      // (named: a click on it, and its highlight, are that engine's)
    else if (k > 0 && lk && PTU.unitOwns(P, lk) && +P.cowlOn) c.name = 'edCowlU' + lk;   // (its own, still alike: the clone, still its click)
    c.userData.engLook = lk && own ? 0 : u.look || 0;                // (a shared shell: the engine it stands on, from 0)
    shells.push(c); unitK.push(Object.assign({ aft: !!u.aft, k: 1 }, own && own.open ? { own: own.open } : {}));
    // ENGINE-COOLING 3 (the user 12 Nov: "this pusher-puller inline should allow for a scoop on the aft engine as
    // well"): the aft cowl is the nose cowl turned round, so a scoop facing the flight on the nose faces the rear
    // propeller there. `scoopAft` 1 turns the AFT cowl's scoop on its own (its mouth at the other end: into the air
    // on a push-pull's rear engine); the nose cowl keeps its own. Absent / 0: the clone as it was
    if (!own && k > 0 && u.aft && +CW.P.scoopOn && +CW.P.scoopAft) {
      for (const ch of c.children.slice()) if (ch.userData && ch.userData.coolScoop) c.remove(ch);
      const sg = new THREE.Group();
      markScoop(sg, CW.P.scoopRev ? 0 : 1);
      for (const o of sg.children.slice()) {
        c.add(o);
        if (o.isMesh && o.material === M.skin && o.geometry.attributes.normal) {
          const g = o.geometry.clone(), pa = g.attributes.position, na = o.geometry.attributes.normal;
          for (let i = 0; i < pa.count; i++)
            pa.setXYZ(i, pa.getX(i) - na.getX(i) * INNER_OFF, pa.getY(i) - na.getY(i) * INNER_OFF, pa.getZ(i) - na.getZ(i) * INNER_OFF);
          const t = new THREE.Mesh(g, M.innerBack); t.name = o.name; t.userData.innerTwin = 1; t.userData.coolScoop = 1; c.add(t);
        }
      }
      unitK[k].scoopTurned = 1;
    }
    const ug = new THREE.Group();
    ug.name = 'cageLayer:cowl'; ug.userData.xray = XRAY ? 1 : 0;
    ug.add(c);
    if (u.aft) ug.rotation.y = Math.PI;
    // G2790: A LAYOUT'S OTHER FACES ARE OTHER SIZES — the Skymaster's aft
    // bulkhead, a Trimotor's nacelle — so a clone on a face of another KIND
    // than the first unit's is the same cowl scaled to that face (its width,
    // its height, its length by their mean): the nacelle a nose cowl makes.
    // A pair's second side is the same kind and stays a plain clone.
    {
      const f0 = units[0].face;
      if (!own && k > 0 && u.kind !== units[0].kind && f0.halfW > 0 && f0.halfH > 0 && f.halfW > 0 && f.halfH > 0) {
        const sx = f.halfW / f0.halfW, sy = f.halfH / f0.halfH;
        c.scale.set(sx, sy, Math.sqrt(sx * sy));
        unitK[k].k = sx * sy;
      }
    }
    // ON THE SKIN, NOT IN IT: `seat` is how far the fuselage skin domes past
    // the flat firewall cap (noseFace). The builder's stand-off adds to it.
    // (FIREWALL RULE: the stand-off applies off the body only - a body face's cowl starts at its firewall, unless its
    // own gap row says otherwise: cowlBodyGap, absent 0)
    ug.position.set(f.x || 0, f.yc,
                    f.z + (u.aft ? -1 : 1) * ((f.synthetic ? (P.cowlGap || 0) : (+P.cowlBodyGap || 0)) + (f.seat || 0)));
    // THE COWL SHELL EXPLODES WITH THE AIRFRAME (G28, user), forward off
    // the face, scaled like the cage parts (explodeD is cage units, this
    // group is metres, so × FS); the engine layer stages the cone and the
    // blades beyond it
    if (ex > 0) c.position.z += ex * 0.9;
    group.add(ug);
    // (E1) the joining nacelle, in the front unit's frame: its firewall outline carried to the rear shell's, which stands
    // turned round (x mirrored: the same azimuth from the other side)
    if (joined && k === 0 && ring) {
      const rs = (ownShells[lookOf(rearU)] || {}).ring || ring, R = rearU.face;
      const zB = (R.z - (R.seat || 0) - ((R.synthetic ? (P.cowlGap || 0) : 0))) - ug.position.z, yB = R.yc - f.yc, n = ring.length, rings = [];
      for (let i = 0; i <= 12; i++) {
        const t = i / 12, e = t * t * (3 - 2 * t);
        rings.push(ring.map((p, j) => { const q = rs[(n + n / 2 - j) % n];   // (th -> pi - th: the turned shell's point on this side)
          return new THREE.Vector3(p[0] + (-q[0] - p[0]) * e, p[1] + (yB + q[1] - p[1]) * e, zB * t); }));
      }
      const jm = new THREE.Mesh(CW.loftRings(rings.reverse(), null), M.skin);
      jm.userData.nacJoin = 1; jm.castShadow = jm.receiveShadow = true;
      ug.add(jm);                          // (not the shell: the rear unit may wear a clone of it)
    }
  });
  scene.add(group);
  window.CAGE_COWL_SHELLS = shells;
  if (lone) window.CAGE_COOL_OPEN = { face: 0, scoop: 0, scoopAlt: 0, scoopRev: 0, nacInlet: 0, exit: 0, gills: 0 };   // (Engine 1 is bare)
  // HEAT-NET H1b: each unit's ring and band against ITS firewall (a clone scaled to another face: the face scaled back
  // into the clone's frame, the answer scaled by the area factor)
  if (window.CAGE_COOL_OPEN && CW.coolRing) units.forEach((u, k) => {
    if (unitK[k].bare) return;           // (a bare engine has no shell: no ring, no band)
    try { const R = CW.coolRing(coolFw(u, units[0], P, unitK[k].k)), kf = unitK[k].k || 1;
          unitK[k].ring = +(R.ring * kf).toFixed(5); unitK[k].band = +(R.band * kf).toFixed(5); } catch (e) { /* no ring said */ }
  });
  if (window.CAGE_COOL_OPEN) window.CAGE_COOL_OPEN.units = unitK;

  applyRowStates(mode);
  window.CAGE_COWL = { face, len: CW.zEnd(), aps: aps.length, mode,
                       seat: face.seat || 0,
                       units: units.map(u => ({ kind: u.kind, aft: u.aft })) };
  if (stat) {
    stat.textContent += `  ·  cowl: face ${(face.halfW * 2).toFixed(2)}×` +
      `${(face.halfH * 2).toFixed(2)} at z ${face.z.toFixed(2)} · ` +
      `${(CW.zEnd() * 1000).toFixed(0)} mm long` +
      (face.seat ? ` · seat +${(face.seat * 1000).toFixed(1)} mm` : '');
  }
  if (CW.__eyeDet0 != null) { CW.P.detail = CW.__eyeDet0; CW.__eyeDet0 = null; }   // G3713: the dial as it was
  return forEng.dec || null;
}
// THE AERO AFT, CUT 1 (2026-09-04, TWIN-BOOM spec §1.2; the user: "an 'aero
// aft' to the cabin, encompassing the bulkhead — not so different from a cowl
// fitted at the back really, maybe we can start there? — and finishing
// rounded or as a teardrop (slider wanted)"). On a rod boom with nothing on
// the bulkhead, the cowl bench's own tail-cone loft is lofted OFF THE AFT
// FACE, turned round: the face's section shrinks over `aftLen` to a point
// (`aftTip` 0 = the dome's sqrt law, 1 = a teardrop), the axis dropping by
// `aftDroop`. It wears the cowl's skin section (cut 1's admitted compromise:
// the fuselage's own rings are cut 2) and lives in its own hook so it exists
// with the cowl switched off — a pusher's aft face is the engine's, not this.
let aftGroup = null;
const prevPostAft = PAGE.post;
PAGE.post = ctx => {
  if (prevPostAft) prevPostAft(ctx);
  const { scene, mesh, P, stat } = ctx;
  if (aftGroup) {
    aftGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    if (aftGroup.parent) aftGroup.parent.remove(aftGroup);
    aftGroup = null;
  }
  return;   // CUT 2 (2026-09-04): the cage's own rings draw the aero aft now
  // eslint-disable-next-line no-unreachable
  if (!+P.aeroAftOn || !(+P.boomStyle || +P.boomTwin) || [1, 4].includes(Math.round(P.engMount || 0))) return;
  const FS = (CG2 && CG2.CAGE_UNIT || 1) * (P.planeScale || 1);
  const face = noseFace(mesh, FS, 'tail');
  if (!face) { if (stat) stat.textContent += '  ·  aero aft: no aft face'; return; }
  const L = Math.max(0.3, +P.aeroAftLen || 0.9), droop = +P.aeroAftDroop || 0;
  const tip = Math.max(0, Math.min(1, +P.aeroAftTip == null ? 0.5 : +P.aeroAftTip));
  const sect = { a: face.halfW, bT: face.halfH, bB: face.halfH,
                 nT: CW.sqExp(0.65), nB: CW.sqExp(0.65), yw: 0 };
  const NS = 22, NA = 48, rings = [];
  for (let i = 0; i < NS; i++) {
    const e = CW.smooth(i / (NS - 1));
    // dome (tip 0): sqrt(1 - e^2.2); teardrop (tip 1): (1 - e^0.9)^1.4
    const k = Math.pow(Math.max(0, 1 - Math.pow(e, 2.2 - 1.3 * tip)), 0.5 + 0.9 * tip);
    const ring = [];
    for (let j = 0; j < NA; j++) {
      const th = j / NA * Math.PI * 2;
      const [x, y] = CW.sectPt(th, { a: Math.max(sect.a * k, 0.012),
        bT: Math.max(sect.bT * k, 0.012), bB: Math.max(sect.bB * k, 0.012),
        nT: CW.lerp(sect.nT, 2, e), nB: CW.lerp(sect.nB, 2, e), yw: 0 });
      ring.push(new THREE.Vector3(x, face.yc - droop * e + y, face.z - e * L));
    }
    rings.push(ring);
  }
  let cA = (window.CAGE_VIEW && window.CAGE_VIEW.cowlA != null) ? window.CAGE_VIEW.cowlA : 1;
  if (window.CAGE_VIEW && window.CAGE_VIEW.xray) cA = Math.min(cA, window.CAGE_VIEW.xrayA || 0.12);
  const M = cowlMats(cA);
  aftGroup = new THREE.Group();
  aftGroup.name = 'cageLayer:cowl';
  aftGroup.add(new THREE.Mesh(CW.loftRings(rings, null), M.skin));
  scene.add(aftGroup);
  window.CAGE_AERO_AFT = { face, len: L, droop, tip };
  if (stat) stat.textContent += '  ·  aero aft: ' + L.toFixed(2) + ' m, tip ' + tip.toFixed(2);
};

// the engine layer reads the same nose face (G29) — one description of
// where the firewall is, not two
window.CAGE_NOSE = { noseFace, engineFaces, fitted: i => FITTED[i] || null };
})();
