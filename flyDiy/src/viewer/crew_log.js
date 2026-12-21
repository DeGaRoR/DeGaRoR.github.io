// crew_log.js - CREW-LOG (A0 21 Dec, the user 02:40: "We'll have to seriously address the pilot missing in most of my flights.
// The log should be able to tell if the pilot is rendered, and the passengers").
//
// The flight log's 'crew' event: per body aboard, whether it is there to be drawn and whether the main pass DID draw it. Sent at
// the flight's start, on every camera mode change, whenever a body is built, goes, shows or hides (looked at once a second), every
// 10 s, and at the flight's end. Its counters run from the flight's start, so the last event of a flight says the whole flight.
//
// THE BODIES, where app.js flies them:
//   live   model.people[i]: a character instanced under the aeroplane (buildPeople): P.crew.fig is its seat ('flCrew' + idx), P.inst
//          its meshes once the body has landed (none before: built 0). The pilot is live whenever it holds a control.
//   job    the accepted load's passengers seated after a stop (app.js FST.pax, fsPeople): the same records, a seat of their own.
//   baked  the bake's crew buckets: model.meshes[k] with model.mats[k].char (a passenger at rest, or a pilot holding nothing).
//          No seat number in the bake: the character key says who (the pilot's is CK.pilotKey).
// Per body: built, in the scene, visible up the parent chain (and the first hidden ancestor's name), the main camera's layer, a LOD
// level when one holds it, the material (missing, invisible, see-through, writes no colour, nothing to draw), drawn by the main
// pass: three's own test redone for the MAIN camera (shown up the chain, on its layer, a material that draws, frustumCulled off or
// its bounding sphere in the frustum; no per-mesh onBeforeRender, GATE FRAMECOST counts those), the hips' distance from
// the seat point (live: Hips sit on the seat's figure by construction - a body adrift reads metres), its distance from the camera,
// on screen (its seat point inside the camera's frustum), and the counters since the start: frames, drawn, on screen, drawn while
// on screen (the pilot's 'on screen' leaves out the cockpit view, where it is hidden on purpose).
// EXPECTED, from the build: the spec's cabin.seats / occupied / pilots / pax (the join's, as flown) and the card's crew rows (pilOn,
// cabOcc, paxOcc1-6; absent = the default).
// THE COST: a frame = the chain walk, layer, material and sphere test per body mesh until one draws, one frustum point a body (no allocation); the walk, the signature and
// the event once a second / on a change / every 10 s. ?reccrew=0 turns it off.
// The reader: tools/crew_read.js (analyze_log.js and perf/log_read.js print its lines). GATE FLIGHTREC 8 plants a hidden pilot.
(function () {
  'use strict';
  const W = typeof window !== 'undefined' ? window : globalThis;
  const EVERY_MS = 10000, LOOK_EVERY = 30;

  function make(o) {
    const THREE = o.THREE || W.THREE;
    if (!THREE || !THREE.Frustum || !THREE.Matrix4 || !THREE.Vector3 || !THREE.Sphere) return null;   // (the smoke test's stub THREE: no crew log)
    const S = { n: 0, on: false, uuid: null, mode: null, bodies: [], sig: '', tLast: 0, f: 0, fCock: 0, cam: null };
    const frustum = new THREE.Frustum(), PS = new THREE.Matrix4(), v = new THREE.Vector3(), v2 = new THREE.Vector3(), sph = new THREE.Sphere();
    // the main camera's frustum, from its matrices as they stand
    function setFrustum(cam) { PS.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); frustum.setFromProjectionMatrix(PS); }
    const seatOf = fig => { const r = fig && /(\d+)$/.exec(fig.name || ''); return r ? +r[1] : null; };
    function collect() {
      const M = o.model(), out = [];
      if (!M) return out;
      const recs = (M.data && M.data.people) || [], pk = o.pilotKey ? o.pilotKey() : null;
      const live = (P, kind, seat) => {
        if (!P || P.dead) return;
        const fig = P.crew && P.crew.fig, s = seat != null ? seat : seatOf(fig);
        const rec = recs.find(r => r && r.idx === s);
        const role = (rec && rec.role) || (kind === 'job' ? 'pax' : s === 1 ? 'pilot' : 'pax');
        const meshes = P.inst && P.inst.meshes ? P.inst.meshes.filter(Boolean) : [];
        let hips = null;
        if (P.inst && P.inst.skeleton) hips = P.inst.skeleton.bones.find(b => /Hips$/.test(b.name || '')) || null;
        out.push({ s, role, kind, key: P.key || null, P, fig, meshes, hips, c: null, n: 0, nDr: 0, nScr: 0, nDrScr: 0 });
      };
      for (const P of M.people || []) live(P, 'live', null);
      for (const q of (o.extra && o.extra()) || []) live(q.P, 'job', q.seat != null ? q.seat + 1 : null);
      const by = new Map(), mats = M.mats || {};
      for (const k in M.meshes || {}) {
        const rec = mats[k], m = M.meshes[k];
        if (!rec || !rec.char || !m) continue;
        (by.get(rec.char) || by.set(rec.char, []).get(rec.char)).push(m);
      }
      for (const [key, meshes] of by) {
        // the body's middle, in the first bucket's own frame (all of one body ride the same frame)
        let c = null;
        const g = meshes[0].geometry;
        if (g) { if (!g.boundingSphere && g.computeBoundingSphere) g.computeBoundingSphere(); if (g.boundingSphere) c = g.boundingSphere.center.clone(); }
        out.push({ s: null, role: pk && key === pk ? 'pilot' : 'pax', kind: 'baked', key, P: null, fig: null, meshes, hips: null, c, n: 0, nDr: 0, nScr: 0, nDrScr: 0 });
      }
      return out;
    }
    // the seat point in the world: the live figure's origin, the baked body's middle
    function seatPoint(b, to) {
      if (b.fig) return b.fig.getWorldPosition ? (b.fig.updateWorldMatrix(true, false), to.setFromMatrixPosition(b.fig.matrixWorld)) : null;
      if (b.c && b.meshes[0]) return to.copy(b.c).applyMatrix4(b.meshes[0].matrixWorld);
      return null;
    }
    function hiddenBy(x, root) {
      for (let p = x; p; p = p.parent) { if (!p.visible) return p.name || p.type || '?'; if (p === root) return null; }
      return 'not in the scene';
    }
    // would the main pass draw it: three's own test (WebGLRenderer projectObject) for the main camera, after the last frame's matrices
    function drawable(m, root, cam) {
      if (hiddenBy(m, root) !== null || !m.layers.test(cam.layers) || matWhy(m)) return false;
      if (m.frustumCulled === false) return true;
      const g = m.geometry;
      if (!g.boundingSphere && g.computeBoundingSphere) g.computeBoundingSphere();
      return !!(g.boundingSphere && frustum.intersectsSphere(sph.copy(g.boundingSphere).applyMatrix4(m.matrixWorld)));
    }
    function inScene(x, root) { for (let p = x; p; p = p.parent) if (p === root) return true; return false; }
    function matWhy(m) {
      const L = Array.isArray(m.material) ? m.material : [m.material];
      for (const t of L) {
        if (!t) return 'no material';
        if (t.visible === false) return 'material hidden';
        if (t.colorWrite === false) return 'writes no colour';
        if (t.transparent && !(t.opacity > 0.05)) return 'opacity ' + (+t.opacity).toFixed(2);
      }
      const g = m.geometry;
      if (!g) return 'no geometry';
      const cnt = g.index ? g.index.count : (g.attributes && g.attributes.position ? g.attributes.position.count : 0);
      if (!(Math.min(cnt, g.drawRange ? g.drawRange.count : Infinity) > 0)) return 'nothing to draw';
      return null;
    }
    const lodOf = x => { for (let p = x; p; p = p.parent) if (p.isLOD && p.getCurrentLevel) return p.getCurrentLevel(); return null; };
    function seatOn(b) {
      const p = seatPoint(b, v);
      return !!(p && frustum.containsPoint(p));
    }
    function sigOf(L) {
      let s = (o.mode ? o.mode() : '') + '|';
      for (const b of L) {
        const vis = b.meshes.length ? (hiddenBy(b.meshes[0], o.scene()) === null ? 1 : 0) : (b.fig && hiddenBy(b.fig, o.scene()) === null ? 1 : 0);
        s += b.kind[0] + (b.s || '') + ':' + (b.key || '') + ':' + b.meshes.length + vis + ',';
      }
      return s;
    }
    function body(b, root, cam) {
      const m0 = b.meshes[0] || null, anchor = m0 || b.fig;
      const hid = anchor ? hiddenBy(anchor, root) : 'not built';
      let mat = null, layer = null;
      for (const m of b.meshes) { const w = matWhy(m); if (w) { mat = w; break; } }
      if (m0 && cam) layer = b.meshes.some(m => m.layers.test(cam.layers)) ? 1 : 0;
      let off = null, dCam = null;
      const p = seatPoint(b, v);
      if (b.hips && p) { b.hips.updateWorldMatrix(true, false); off = +v2.setFromMatrixPosition(b.hips.matrixWorld).distanceTo(p).toFixed(2); }
      if (p && cam) dCam = +p.distanceTo(v2.setFromMatrixPosition(cam.matrixWorld)).toFixed(1);
      const r = { s: b.s, role: b.role, kind: b.kind, key: b.key, built: b.meshes.length ? 1 : 0, meshes: b.meshes.length,
                  scene: anchor && inScene(anchor, root) ? 1 : 0, vis: hid === null ? 1 : 0, layer, lod: m0 ? lodOf(m0) : null,
                  mat: m0 ? (mat || 'ok') : null, drawn: cam && b.meshes.some(m => drawable(m, root, cam)) ? 1 : 0,
                  off, cam: dCam, scr: seatOn(b) ? 1 : 0, n: b.n, nDr: b.nDr, nScr: b.nScr, nDrScr: b.nDrScr };
      if (hid !== null) r.hid = hid;
      if (b.fig && o.jobHidden && o.jobHidden().includes(b.fig)) r.job = 'hidden by the load';
      return r;
    }
    function expected() {
      // the spec as flown keeps the seats in its cabin (the join's seats / occupied / pilots / pax) and the crew rows in its cage
      const sp = (o.spec && o.spec()) || {}, cab = sp.cabin && typeof sp.cabin === 'object' ? sp.cabin : sp, p = (o.params && o.params()) || {};
      const c = sp.cage && typeof sp.cage === 'object' ? sp.cage : p.cage && typeof p.cage === 'object' ? p.cage : p;
      const e = { seats: cab.seats != null ? cab.seats : null, occupied: Array.isArray(cab.occupied) ? cab.occupied.slice() : null,
                  pilots: cab.pilots != null ? cab.pilots : null, pax: cab.pax != null ? cab.pax : null };
      for (const k of ['pilOn', 'cabOcc', 'paxOcc1', 'paxOcc2', 'paxOcc3', 'paxOcc4', 'paxOcc5', 'paxOcc6']) if (c[k] != null) e[k] = c[k];
      return e;
    }
    function sample(why) {
      if (!o.event) return;
      const root = o.scene(), cam = S.cam;
      if (cam) { cam.updateMatrixWorld && cam.updateMatrixWorld(); setFrustum(cam); }
      o.event({ why, mode: S.mode, f: S.f, fCock: S.fCock, exp: expected(), seats: S.bodies.map(b => body(b, root, cam)) });
      S.tLast = o.now();
    }
    // a frame (FR_HOOKS.frame, before the frame's render: the matrices are the last frame's)
    function tick() {
      const flying = o.flying(), M = flying ? o.model() : null, uuid = M && M.grp ? M.grp.uuid : null;
      if (!flying || !M) {
        if (S.on) { sample('end'); S.on = false; S.bodies = []; }
        return;
      }
      S.cam = o.camera();
      if (!S.cam) return;
      const mode = o.mode ? o.mode() : '';
      if (!S.on || uuid !== S.uuid) {
        if (S.on) sample('end');
        S.on = true; S.uuid = uuid; S.mode = mode; S.f = 0; S.fCock = 0; S.n++;
        S.bodies = collect(); S.sig = sigOf(S.bodies);
        sample('start');
        return;
      }
      // the last frame's counts
      setFrustum(S.cam);
      const root = o.scene();
      const cock = S.mode === 'cockpit';
      S.f++; if (cock) S.fCock++;
      for (let i = 0; i < S.bodies.length; i++) {
        const b = S.bodies[i];
        let dr = 0;
        for (let j = 0; j < b.meshes.length; j++) if (drawable(b.meshes[j], root, S.cam)) { dr = 1; break; }
        const scr = !(cock && b.role === 'pilot') && seatOn(b);
        b.n++; b.nDr += dr; if (scr) { b.nScr++; b.nDrScr += dr; }
      }
      if (mode !== S.mode) { S.mode = mode; recollect(); sample('camera'); }
      else if (S.f % LOOK_EVERY === 0) {
        const L = collect(), sg = sigOf(L);
        if (sg !== S.sig) { carry(L); S.bodies = L; S.sig = sg; sample('change'); }
        else if (o.now() - S.tLast >= EVERY_MS) sample('every 10 s');
      }
      S.n++;
    }
    // a body found again keeps its counters (the same kind, seat and key)
    function carry(L) {
      for (const b of L) {
        const a = S.bodies.find(x => x.kind === b.kind && x.s === b.s && x.key === b.key);
        if (a) { b.n = a.n; b.nDr = a.nDr; b.nScr = a.nScr; b.nDrScr = a.nDrScr; }
      }
    }
    function recollect() { const L = collect(); carry(L); S.bodies = L; S.sig = sigOf(L); }
    return { tick, sample, state: () => S };
  }
  const off = (() => { try { return /[?&]reccrew=0(?:&|$)/.test(W.location ? W.location.search || '' : ''); } catch (e) { return false; } })();
  W.CREW_LOG = { make, off };
  if (typeof module !== 'undefined' && module.exports) module.exports = W.CREW_LOG;
})();
