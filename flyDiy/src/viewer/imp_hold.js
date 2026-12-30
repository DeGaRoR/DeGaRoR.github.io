// imp_hold.js - WS-171 (World, 6 Dec 2026): A SPECIES' FAR CARDS ARE HIDDEN UNTIL ITS SHEET IS GOOD. The user, 3 Dec, after the
// beta's black polygonal far trees: "never those polygonal trees, ever". A first visit under load reads an impostor sheet back
// EMPTY or BLACK (the GPU busy with the world's compiles and uploads: D:/Dev/flydiy-notes/CODEX-BETA-TRIAGE-2026-12-03.md);
// hotfix 39 (BAKE-RETRY) bakes a bad sheet again into its layer 2 / 4 / 8 / 16 s later, but the cards kept drawing the bad sheet
// - black cones and hulls - until a retry came right, and for good when all four failed. Here THE LAYER IS HELD:
//   - from the bake until its read-back says the sheet is good, and while it is bad: the layer is hidden;
//   - a good verdict shows it; a bad one keeps it hidden and schedules the next retry (up to TRIES), each logged as a 'tree'
//     event in the flight log; after the last failed retry it STAYS hidden (no far cards for that species, never black ones);
//   - no read-back at all to be had (an old context), or a read-back that failed: shown, as before (nothing says it is bad).
// HIDING COSTS NO PROGRAM: the merged meshes read the layer's diameter from IMPA's table (row 0 .y) - 0 collapses the quad to a
// point, nothing rasterised; the one-layer materials share ONE uniform object a layer (layerU), whose value -1 trips the
// shaders' existing `vImpL < 0.0` collapse. The shaders' text and keys are unchanged (no compile on hold or release: the beta's
// minute-long blue screen was a compile storm).
// render_world.js makes one per world: IMP_HOLD.make({ apply(layer, shown, diam), later(fn, ms), log(kind, text), retryOn() }).
// Pure (no THREE, no DOM): GATE IMPHOLD drives it with forced-empty, black, good and failed read-backs.
(() => {
  'use strict';
  const TRIES = 4;                                    // BAKE-RETRY's bound: 2 / 4 / 8 / 16 s
  // THE EMPTY FLOOR, PER SERIES (A0 8 Dec, after the user's layers 33 and 57 read EMPTY on all 5 tries): a SNAG sheet (a dead
  // trunk and its few bare limbs) and every dead_* species draw ~1 % of their sheet when good - birch Birch2_21 / snag 1.06 %,
  // pine_lampi / snag 1.04 %, dead_deciduous Dead2 0.97 % on the box, 0.46 % on the user's - so the one 0.5 % floor called
  // them EMPTY and hid their far cards for good. Those read EMPTY only below 0.1 %; the live series keep 0.5 %; BLACK (mean
  // byte < 8) stays for every series. The bake writes the floor on its check (c.floor = floorOf(tag)).
  const FLOOR = 0.005, THIN_FLOOR = 0.001;
  const thin = tag => !!tag && (tag.series === 'snag' || /^dead_/.test(String(tag.key || '')));
  const floorOf = tag => thin(tag) ? THIN_FLOOR : FLOOR;
  const empty = c => !!c && c.cover < (c.floor > 0 ? c.floor : FLOOR);
  // WS-850 FULL (A0 30 Dec, a tester's far trees drawn as whole brown rectangles): a sheet drawn over most of its area is a sheet whose
  // background came out opaque (the bake's clear lost, a layer not cleared). The good sheets measure 0.65-23.9 % (imp_sheet_stats.json);
  // over FULL_CEIL (80 %) the layer is held and baked again like an EMPTY one, logged 'FULL' with its cover
  const FULL_CEIL = 0.8;
  const full = c => !!c && c.cover > FULL_CEIL;
  const bad = c => !!c && (empty(c) || c.mean < 8 || full(c));
  const make = io => {
    const held = [], dia = [], uL = [], state = [], fol = [];   // fol[m]: the rows that draw row m's sheet (IMP-SHARE)
    const sheetOf = l => (io && io.sheetOf) ? io.sheetOf(l) : l;
    let retries = 0, gaveUp = 0;
    const apply = (l, shown) => {
      held[l] = !shown;
      if (uL[l]) uL[l].value = shown ? sheetOf(l) : -1;
      if (io && io.apply) io.apply(l, shown, dia[l] !== undefined ? dia[l] : null);
      if (fol[l]) for (const f of fol[l]) apply(f, shown);
    };
    const H = {
      TRIES, bad, empty, full, floorOf,
      // the one-layer materials' uLayer: one object a layer, so a hold reaches every material made from that sheet
      layerU: l => uL[l] || (uL[l] = { value: held[l] ? -1 : sheetOf(l) }),
      held: l => !!held[l],
      // row l draws row m's sheet: hidden and shown with it from now on
      follow: (l, m) => { (fol[m] || (fol[m] = [])).push(l); state[l] = 'row ' + m; apply(l, !held[m]); },
      // IMPA.set's diameter: kept, and written as 0 while the layer is held
      diamOf: (l, d) => { dia[l] = d; return held[l] ? 0 : d; },
      // the sheet is copied into its layer and its read-back is on its way: hidden till the verdict
      pending: l => { state[l] = 'pending'; apply(l, false); },
      // the read-back's verdict on layer l, baked on try n (0 = the first bake); rebake(n + 1) bakes the layer again
      verdict: (l, c, n, rebake) => {
        n = n || 0;
        if (!c) { state[l] = 'unknown'; apply(l, true); return 'unknown'; }   // no read-back to be had: as before
        if (!bad(c)) {
          state[l] = 'good'; apply(l, true);
          if (n > 0 && io && io.log) io.log('tree', 'impostor layer ' + l + ' good after ' + n + ' retr' + (n > 1 ? 'ies' : 'y'));
          return 'shown';
        }
        apply(l, false);
        const why = (empty(c) ? 'EMPTY' : full(c) ? 'FULL' : 'BLACK') + ' (drawn ' + (c.cover * 100).toFixed(2) + ' %, mean byte ' + c.mean.toFixed(1) + ')';
        if (n < TRIES && typeof rebake === 'function' && !(io && io.retryOn && !io.retryOn())) {
          state[l] = 'retry'; retries++;
          const ms = 1000 * Math.pow(2, n + 1);
          if (io && io.log) io.log('tree', 'impostor layer ' + l + ' ' + why + ': hidden, retry ' + (n + 1) + ' in ' + ms / 1000 + ' s');
          if (io && io.later) io.later(() => rebake(n + 1), ms);
          return 'retry';
        }
        state[l] = 'hidden'; gaveUp++;
        if (io && io.log) io.log('tree', 'impostor layer ' + l + ' ' + why + ' after ' + n + ' retr' + (n === 1 ? 'y' : 'ies') + ': its far cards stay hidden');
        return 'hidden';
      },
      // by value, for the audit and the gate
      stat: () => ({ held: held.reduce((k, h) => k + (h ? 1 : 0), 0), retries, gaveUp, state: state.slice() }),
    };
    return H;
  };
  // TREE-SHEETS (A0 15 Dec, the user's 1660 at 4.4 GB of its 6): ONLY THE SHEETS A TREE CAN BE PLANTED WITH ARE MADE. The
  // forest's mix deals each tree one series: 'rungs' (the full tree), 'stand' (the tree inside a wood) or 'snag' (the dead
  // one); TREE_MIX.furnished is the living trees' share of 'rungs' - 1 by the user's ruling (only full trees show), so no
  // 'stand' was ever dealt, yet 19 of the 57 sheets were 'stand's. The two rules side by side, so they cannot part ways:
  //   made(ser, furnished)          is this series' sheet made, for a list planted at this `furnished`
  //   deal(r, dead, furnished, st)  which series (0 / 1 / 2) a tree of hash r is; st: its list was made WITH the stand sheets
  // A dial moved without its replant (TREE_MIX.apply) deals no 'stand' from a list that has none. GATE TREESHEETS
  const made = (ser, furnished) => ser !== 'stand' || furnished < 1;
  const deal = (r, dead, furnished, st) => r < dead ? 2 : (!st || (r - dead) / Math.max(1e-6, 1 - dead) < furnished) ? 0 : 1;
  const IMP_HOLD = { make, made, deal, TRIES, bad, empty, full, floorOf, FLOOR, THIN_FLOOR, FULL_CEIL };
  if (typeof window !== 'undefined') window.IMP_HOLD = IMP_HOLD;
  if (typeof globalThis !== 'undefined') globalThis.IMP_HOLD = IMP_HOLD;
  if (typeof module !== 'undefined' && module.exports) module.exports = IMP_HOLD;
})();
