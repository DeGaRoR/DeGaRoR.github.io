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
  const bad = c => !!c && (empty(c) || c.mean < 8);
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
      TRIES, bad, empty, floorOf,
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
        const why = (empty(c) ? 'EMPTY' : 'BLACK') + ' (drawn ' + (c.cover * 100).toFixed(2) + ' %, mean byte ' + c.mean.toFixed(1) + ')';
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
  // THE RETRY QUEUE (LADDER-2, PERF-LEAD 9 Dec: a due retry joins a queue drained ONE re-bake a frame, so a batch of bad sheets
  // never lands in one frame) + LADDER-3 (PERF-LEAD 24 Dec): THE QUEUE WAITS WHILE THE LOADING SCREEN IS UP. A sheet reads back
  // bad when the GPU is busy with the world's compiles and uploads - the loading screen's frames are exactly those (boot.js:
  // "frames under the overlay are where the shaders compile") - so a retry drained there met the load that failed the first
  // bake and spent one of the four tries on it; the frames counted as the garage's landing carried them (GATE FRAMECOST,
  // boot/garage:landing: three 64 KB read-backs and +649 draws). io.hold() true (render_world.js: window.BOOT's state
  // 'loading' or 'landing'): the frame runs nothing and the queue asks again next frame; false: one re-bake, the oldest
  // first. Nothing is dropped, the order is kept, one a frame after as before. A hold longer than HOLD_MAX frames in one
  // stretch (a screen that never lifts) gives way, one a frame, until the screen goes. No io.hold (?rqwait=0): LADDER-2's
  // queue exactly. GATE IMPHOLD 9
  const HOLD_MAX = 3600;
  const queue = io => {
    const RQ = []; let on = false, ran = 0, waits = 0, stretch = 0, lastMs = 0, maxMs = 0, sumMs = 0;
    const now = () => (io && io.now) ? io.now() : 0;
    const raf = f => (io && io.raf) ? io.raf(f) : setTimeout(f, 16);
    const Q = {
      RQ, HOLD_MAX,
      push: fn => { RQ.push(fn); Q.next(); },
      next: () => {
        if (on || !RQ.length) return; on = true;
        raf(() => {
          on = false;
          if (!(io && io.hold && io.hold())) stretch = 0;
          else if (stretch < HOLD_MAX) { stretch++; waits++; Q.next(); return; }
          const fn = RQ.shift(); ran++; const t0 = now();
          try { if (fn) fn(); } catch (e) { if (io && io.warn) io.warn(e); }
          lastMs = now() - t0; sumMs += lastMs; if (lastMs > maxMs) maxMs = lastMs;
          Q.next(); });
      },
      // by value: queued now, re-bakes run, frames deferred (held), the last / longest / total re-bake's main-thread ms
      stat: () => ({ queued: RQ.length, ran, waits, lastMs, maxMs, sumMs }),
    };
    return Q;
  };
  const IMP_HOLD = { make, made, deal, queue, TRIES, bad, empty, floorOf, FLOOR, THIN_FLOOR };
  if (typeof window !== 'undefined') window.IMP_HOLD = IMP_HOLD;
  if (typeof globalThis !== 'undefined') globalThis.IMP_HOLD = IMP_HOLD;
  if (typeof module !== 'undefined' && module.exports) module.exports = IMP_HOLD;
})();
