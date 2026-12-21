// TREE-ROWS probe (World ground, 21 Dec; a debugging aid, never a gate): FRAMECOST_PROBE=tools/_probe_fillstat.js
// node tools/_framecost_check.js --census cub
// Prints the forest fill's state (TREE_FILL.stat(): busy, queued, gens, walkMs, lastMs) every 30 frames from here to the
// end of the census, so the stand window's SETTLE line can be read against whether the fill is still walking.
'use strict';
module.exports = async (W, P) => {
  const f = P.frames; let n = 0, next = 0, wasBusy = null;
  const line = tag => { const TF = W.TREE_FILL, s = TF && TF.stat ? TF.stat() : null;
    process.stderr.write('FILLSTAT ' + tag + ' frame ' + n + ' ' + (s ? JSON.stringify({ busy: s.busy, queued: s.queued, live: s.live, gens: s.gens,
      walkMs: +(s.walkMs || 0).toFixed(1), lastMs: +(s.lastMs || 0).toFixed(2), trees: s.trees }) : 'no TREE_FILL') + '\n');
    return s; };
  P.frames = async function (k) {
    for (let i = 0; i < k; i++) {
      await f.call(this, 1); n++;
      const TF = W.TREE_FILL, s = TF && TF.stat ? TF.stat() : null, b = s ? !!s.busy : null;
      if (b !== wasBusy) { line(b ? 'BUSY' : 'QUIET'); wasBusy = b; }
      if (n >= next) { line('every30'); next = n + 30; }
    }
  };
  line('start');
};
