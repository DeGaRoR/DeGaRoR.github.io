// walk_skip.js - THE STANDING SCENERY LEAVES THE MATRIX WALK (PERF-LEAD 15 Dec 2026, A0's order: "?mwfix=1 first").
//
// three visits EVERY object every frame (Object3D.updateMatrixWorld), hidden or frozen: the flags (matrixAutoUpdate composes,
// matrixWorldAutoUpdate multiplies) save the sums, not the visit. Read in node on Retro over HOME (tools/perf/render_js.js, 15 Dec):
// 11 427 visits a frame, 5 442 of them to objects with both flags off - a visit that does nothing - and 1 800 to the ground ring's
// chunks and the rock fields, which never move once built. With the walk off the render call fell ~8 ms of 37 in the air.
//
// THE RULE: the walk stops at an object only when IT AND EVERYTHING UNDER IT has both flags off - where three itself would change
// nothing - and only in the groups named here: the premises' frozen groups (render_premises FROZEN_GROUPS), the ground ring
// and the rock fields (frozen here: their local compose was off already). The aeroplane, the sheds, doors, parked planes, towed
// cars, trams, animals, people, the garage: never looked at.
// It is given back at once when
//   - anything is added under a stopped object (a prop's late LOD rung, a rebuilt chunk): Object3D.add / attach climb to it;
//   - the stopped object's own flags come back on (freezeStatic's re-pose): the stop reads them each time it is called;
//   - a flag was turned on deeper down: the sweep looks at one group a frame, the whole list every ~60 frames.
// A ROAD'S CARS OUT OF REACH (render_premises moveTraffic: hidden, their world matrix already held) are held out of the walk by
// moveTraffic itself (hold) and walked again the frame they show.
//
//   ON BY DEFAULT (mwfix-2, A0 28 Dec: clean on the 3080 and the 1060 - CPU work -0.5 to -1.45 ms a frame, the same matrices);
//   ?mwfix=0            off: three's own walk, as before the switch (the A/B's "before" arm); no page (no location): off, as before
//   WALK_SKIP.set(b)    in a flight (the paired sweeps)      .stats { stops, under, held, released, sweeps }
//   WALK_SKIP.check()   every matrix under a stop against three's own full walk (GATE WALKSKIP): { stops, under, wrong: [..] }
const WALK_SKIP = (function () {
  const S = { on: typeof location !== 'undefined' && !/[?&]mwfix=0(&|$)/.test(location.search || ''), stats: { stops: 0, under: 0, held: 0, released: 0, sweeps: 0 } };
  const own = Object.prototype.hasOwnProperty, STATIC = /^(groundRing$|rocks:)/;
  let T = null, hooked = false, list = [], at = 0, premises = null, names = null, scene = null, stops = 0, under = 0;
  // the stop: as three's own walk of a wholly frozen subtree - nothing - unless this object's flags came back on
  function stopWalk(force) { if (this.matrixAutoUpdate || this.matrixWorldAutoUpdate) { release(this); this.updateMatrixWorld(force); } }
  function heldWalk() {}
  const stopped = o => own.call(o, 'updateMatrixWorld') && o.updateMatrixWorld === stopWalk;
  function release(o) { if (stopped(o)) { delete o.updateMatrixWorld; S.stats.released++; } }
  // an object with a walk of its own (a settled house's, a merged mesh's) is never counted as standing; freezeStatic gives a
  // re-opened house three's own back as an own property: that one is three's
  const plain = o => !own.call(o, 'updateMatrixWorld') || o.updateMatrixWorld === stopWalk || o.updateMatrixWorld === T.Object3D.prototype.updateMatrixWorld;
  function standing(o) {
    if (o.matrixAutoUpdate || o.matrixWorldAutoUpdate || !plain(o)) return false;
    const k = o.children; for (let i = 0; i < k.length; i++) if (!standing(k[i])) return false;
    return true;
  }
  const count = o => { let n = 0; const k = o.children; for (let i = 0; i < k.length; i++) n += 1 + count(k[i]); return n; };
  function sweep(o) {
    const k = o.children; if (!k.length) return;   // (a leaf: its visit is the call itself)
    if (standing(o)) { if (!stopped(o)) o.updateMatrixWorld = stopWalk; stops++; under += count(o); return; }
    release(o);
    if (plain(o)) for (let i = 0; i < k.length; i++) sweep(k[i]);
  }
  // the ring and the rocks: their locals are composed once by their builder and their flag is off; the world matrix goes the same way
  function freeze(o) {
    let auto = false, open = false; o.traverse(q => { if (q.matrixAutoUpdate) auto = true; if (q.matrixWorldAutoUpdate) open = true; });
    if (auto || !open) return;
    if (o.parent) o.parent.updateWorldMatrix(true, false);
    release(o); o.traverse(q => { q.matrixWorldAutoUpdate = true; }); T.Object3D.prototype.updateMatrixWorld.call(o, true); o.traverse(q => { q.matrixWorldAutoUpdate = false; });
  }
  function hook() {
    if (hooked) return; hooked = true;
    const P = T.Object3D.prototype;
    for (const k of ['add', 'attach']) { const f = P[k]; P[k] = function () { const r = f.apply(this, arguments); if (S.on) for (let p = this; p; p = p.parent) release(p); return r; }; }
  }
  // one group a frame, from the premises' tick: the premises' group (its `G`), the names of its frozen groups
  S.tick = function (THREE, G, frozen, root) {
    if (!S.on) return;
    T = THREE; premises = G; names = frozen; hook();
    if (at >= list.length + 40) {   // (a rest between two looks: a still world is asked about once a second, not every frame)
      S.stats.stops = stops; S.stats.under = under; S.stats.sweeps++; at = 0; list = [];
    }
    if (!at) {
      stops = under = 0; list = frozen.map(k => G[k]).filter(Boolean);
      scene = root; while (scene && scene.parent) scene = scene.parent;
      if (scene && scene.isScene) for (const c of scene.children) if (STATIC.test(c.name)) list.push(c);
    }
    const o = list[at++]; if (!o || !o.parent) return;
    if (STATIC.test(o.name)) { freeze(o); sweep(o); } else for (const c of o.children) sweep(c);
  };
  // a car out of reach: no walk at all until it is back (its world matrix is held by the caller; nothing under it can be drawn)
  const wants = new Set();   // (the cars asked out, whatever the switch: set(true) holds them again)
  S.hold = function (o, on) {
    if (on) wants.add(o); else wants.delete(o);
    if (on && S.on) { if (!own.call(o, 'updateMatrixWorld')) { o.updateMatrixWorld = heldWalk; S.stats.held++; } }
    else if (own.call(o, 'updateMatrixWorld') && o.updateMatrixWorld === heldWalk) { delete o.updateMatrixWorld; S.stats.held--; }
  };
  S.set = function (on) {
    S.on = !!on; at = 0; list = [];
    if (!S.on && scene) scene.traverse(release);
    for (const o of [...wants]) { if (!S.on) { S.hold(o, false); wants.add(o); } else if (o.parent) S.hold(o, true); else wants.delete(o); }
    return S.on;
  };
  S.isStopped = o => stopped(o); S.isHeld = o => own.call(o, 'updateMatrixWorld') && o.updateMatrixWorld === heldWalk;
  // THE PROOF: each stopped subtree walked as three would walk it without this file (the ring's and the rocks' world flag on), every
  // world matrix against the one held; put back after
  S.check = function () {
    const R = { stops: 0, under: 0, wrong: [], outside: [] }; if (!scene || !T) return R;
    const inside = new Set(); for (const k of names) if (premises[k]) inside.add(premises[k]);
    const P = T.Object3D.prototype.updateMatrixWorld;
    (function go(o, ok) {
      ok = ok || inside.has(o) || (o.parent === scene && STATIC.test(o.name));
      if (stopped(o)) {
        R.stops++; if (!ok) R.outside.push(o.name || o.type);
        const fixed = STATIC.test(o.name), was = [], fns = []; o.traverse(q => { was.push([q, q.matrixWorld.elements.slice()]); if (stopped(q)) { fns.push(q); delete q.updateMatrixWorld; } if (fixed) q.matrixWorldAutoUpdate = true; });
        o.parent.updateWorldMatrix(true, false); P.call(o, true);
        for (const [q, m] of was) { R.under++; const e = q.matrixWorld.elements; for (let i = 0; i < 16; i++) if (Math.abs(e[i] - m[i]) > 1e-6 * Math.max(1, Math.abs(m[i]))) { if (R.wrong.length < 20) R.wrong.push((q.name || q.type) + ' under ' + (o.name || o.type)); break; } }
        for (const q of fns) q.updateMatrixWorld = stopWalk; if (fixed) o.traverse(q => { q.matrixWorldAutoUpdate = false; });
        return;
      }
      for (const c of o.children) go(c, ok);
    })(scene, false);
    return R;
  };
  return S;
})();
if (typeof window !== 'undefined') window.WALK_SKIP = WALK_SKIP;
if (typeof module !== 'undefined' && module.exports) module.exports = { WALK_SKIP };
