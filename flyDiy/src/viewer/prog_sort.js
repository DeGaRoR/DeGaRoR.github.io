// prog_sort.js - THE OPAQUE DRAWS GATHERED BY PROGRAM (* World piers 15 Dec 2026, A0's order: "one function behind ?progsort=1").
//
// three r186 sorts the opaque list by groupOrder, renderOrder, material.id, variant, depth: by the order the materials were MADE in, so
// programs interleave. In node on Retro over HOME (tools/perf/draw_why.js) 134 of the frame's draws changed the program where 81 would
// do, and a draw that changes it costs three ~43 us of JavaScript (every uniform again) against ~27 us for a new material, ~6 us for none.
//
// WHAT IT DOES: today's sort runs first, untouched. Then, inside each stretch of one groupOrder and one renderOrder, the draws of one
// program are brought together where that program first stood, each program's own draws staying in today's order (material, variant,
// depth). So the order between two programs is still the materials' order, renderOrder is never crossed, no draw is added or lost, and
// the transparent and transmissive lists are not looked at.
// WHAT STAYS PUT: a material whose picture can depend on WHEN it is drawn (ordered() below: no depth write or test, a polygon offset,
// another depth function, blending, stencil, no colour write) keeps its place, and nothing is moved across it.
// What can still differ: two opaque surfaces at exactly the same depth, where the later one wins.
//
//   ?progsort=1            on (OFF by default; without it and without set(), nothing of three is wrapped)
//   PROG_SORT.set(b)       while the page runs (the paired sweeps)
//   PROG_SORT.stats        of the last list gathered: { draws, held (ordered), before, after (stretches of one program), moved }, and
//                          lists: how many were gathered since the page opened - read it at both ends of a window: an arm in which it
//                          did not grow measured nothing
const PROG_SORT = (function () {
  const S = { on: typeof location !== 'undefined' && /[?&]progsort=1(&|$)/.test(location.search || ''), stats: { lists: 0, draws: 0, held: 0, before: 0, after: 0, moved: 0 } };
  let R = null;
  const seen = new WeakSet(), hooked = new WeakSet(), groups = new Map(), gid = [], count = [], tmp = [];
  // three's own numbers: LessEqualDepth 3, NoBlending 0, NormalBlending 1
  const ordered = S.ordered = m => m.depthWrite === false || m.depthTest === false || m.polygonOffset === true || m.colorWrite === false || m.depthFunc !== 3 || m.blending > 1 || m.stencilWrite === true;
  // e: the opaque list as three sorted it; progOf(material): its program, or nothing while it has none (it then stays by itself)
  const gather = S.gather = function (e, progOf) {
    const n = e.length, T = S.stats; let i = 0, held = 0, before = 0, after = 0, moved = 0;
    while (i < n) {
      if (ordered(e[i].material)) { held++; before++; after++; i++; continue; }
      const go = e[i].groupOrder, ro = e[i].renderOrder; let j = i, ng = 0, runs = 0, m = null, g = -1; groups.clear();
      for (; j < n; j++) {
        const q = e[j]; if (q.groupOrder !== go || q.renderOrder !== ro) break;
        if (q.material !== m) {
          if (ordered(q.material)) break;
          m = q.material; const p = progOf(m) || m; let k = groups.get(p); if (k === undefined) { k = ng++; groups.set(p, k); count[k] = 0; }
          if (k !== g) { runs++; g = k; }
        }
        gid[j - i] = g; count[g]++;
      }
      before += runs; after += ng;
      if (runs > ng) {
        for (let k = 0, at = 0; k < ng; k++) { const c = count[k]; count[k] = at; at += c; }
        for (let k = i; k < j; k++) tmp[count[gid[k - i]]++] = e[k];
        for (let k = i; k < j; k++) { if (e[k] !== tmp[k - i]) moved++; e[k] = tmp[k - i]; tmp[k - i] = null; }
      }
      i = j;
    }
    groups.clear(); T.lists++; T.draws = n; T.held = held; T.before = before; T.after = after; T.moved = moved;
    return e;
  };
  const progOf = m => R.properties.get(m).currentProgram;
  function wrapList(l) { seen.add(l); const sort = l.sort; l.sort = function (byOpaque, byTransparent) { sort.call(l, byOpaque, byTransparent); if (S.on && !byOpaque && l.opaque.length > 2) gather(l.opaque, progOf); }; }
  // three asks renderer.renderLists.get(scene, depth) for a frame's list, then list.sort(): the one place taken, and only once on
  function hook() {
    const RL = R && !R.isWebGPURenderer && R.renderLists; if (!RL || hooked.has(RL)) return; hooked.add(RL);
    const get = RL.get; RL.get = function (scene, depth) { const l = get.call(RL, scene, depth); if (S.on && !seen.has(l)) wrapList(l); return l; };
  }
  // the page's renderer (app.js); a restored context makes three new lists
  S.attach = function (renderer) {
    R = renderer; if (S.on) hook();
    if (R && R.domElement && R.domElement.addEventListener) R.domElement.addEventListener('webglcontextrestored', () => { if (S.on) hook(); });
  };
  S.set = function (on) { S.on = !!on; if (S.on) hook(); return S.on; };
  return S;
})();
if (typeof window !== 'undefined') window.PROG_SORT = PROG_SORT;
if (typeof module !== 'undefined' && module.exports) module.exports = { PROG_SORT };
