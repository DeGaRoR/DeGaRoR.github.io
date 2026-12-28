// WS-794 (Game, a MEASURING tool on a scratch branch, not a gate): the chase camera at a standstill, engine idling, parking brake on - per picture, what moves.
// The page in node (tools/_page_node.js), the user's Cub, the sim worker. At each spawn (home = the base, then --at ids):
// 240 pictures settle, then N pictures recorded:
//   eye: camera.position delta (mm); turn: the camera's orientation delta (urad), split into ROLL (the up vector about the
//   view axis), YAW and PITCH; az - azT, az / el / dist deltas; the plane: CG delta (mm), its up axis yU delta (urad), heading
//   delta (urad); and FIXED GROUND POINTS (5, 20, 100, 500 m ahead of the eye at the start) projected each picture, in f64
//   (the camera's own motion) and in an f32 emulation of the GPU (position f32, modelView f32, projection f32) - pixels on a
//   1080-px-high screen. Median / p95 / max of each.
//   node camjit.js --root=<flyDiy> --out=<json> [--at=home|w20] [--n=600] [--wind=<kts>] [--fly=1] [--build=builds/<card>.json] [--obj=pavement:] [--scan=1] [--eye=1] [--query=a=b&c=d]   (one site a process)
// THE F32 WOBBLE (res32, both modes): each picture, ground points 5 / 20 / 100 / 500 m ahead of the CURRENT eye (horizontal)
// projected through this picture's camera and the last one's, in f64 and in f32; res32 = |f32 step - f64 step| in px =
// what the GPU's rounding adds to the true motion (a world-space vertex x a modelView carrying the far translation).
// --fly=1 (WS-794 in flight): no hand flying, no brake - the PILOT'S OWN TAKE-OFF off the roll-out (FLIGHT_PROBE.ap()),
// N pictures from its ROLL on, res32 split by height above the ground: 'ground' (< 3 m), 'low' (3-30 m), 'high' (>= 30 m)
'use strict';
const fs = require('fs'), path = require('path');
const argv = process.argv.slice(2), arg = (k, d) => { const a = argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const ROOT = path.resolve(arg('root', path.join(__dirname, '..'))), OUT = arg('out'), N = +arg('n', 600), ATS = String(arg('at', 'home')).split(',').filter(Boolean).slice(0, 1), WIND = +arg('wind', 0), FLY = arg('fly', '0') === '1', SCAN = arg('scan', '0') === '1';   // ONE site a process
// --scan=1 (WS-794's rule row, GATE WORLDORIGIN): after the settle, every VISIBLE Mesh / InstancedMesh / BatchedMesh / Line /
// Points in the world scene (WORLD.scene, + FLIGHT_PROBE.scene if another): its REACH = the farthest vertex from its OWN origin
// (object space, exact over the position attribute) + the farthest instance / batch translation. A mesh that draws a vertex
// R m from its origin rounds it to f32's step at R (R >= 2048 m: >= 0.24 mm). Grouped by a key: the material's
// userData.progOwner, else the object's name up to its first ':' or '#', else its type
function reachScan(W, FP, EYEP) {
  const t0 = Date.now(), G = new Map(), seenGeo = new Map();
  const geoReach = g => { if (seenGeo.has(g)) return seenGeo.get(g); const a = g.attributes && g.attributes.position; let m = 0;
    if (a) { const n = a.count; for (let i = 0; i < n; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), d = x * x + y * y + z * z; if (d > m) m = d; } }
    m = Math.sqrt(m); seenGeo.set(g, m); return m; };
  const keyOf = o => { const mt = Array.isArray(o.material) ? o.material[0] : o.material, po = mt && mt.userData && mt.userData.progOwner;
    if (po) return String(po); const nm = String(o.name || '').split(/[:#]/)[0].replace(/\d+$/, ''); return nm || o.type; };
  const scenes = []; try { if (W.WORLD && W.WORLD.scene) scenes.push(W.WORLD.scene); } catch (e) {}
  try { const s = FP.scene && FP.scene(); if (s && !scenes.includes(s)) scenes.push(s); } catch (e) {}
  for (const sc of scenes) sc.traverseVisible(o => {
    if (!(o.isMesh || o.isLine || o.isPoints) || !o.geometry) return;
    const gr = geoReach(o.geometry); let ir = 0, n = 1;
    let eo = o; while (eo && !(eo.userData && eo.userData.pavEye)) eo = eo.parent;   // (an eye mesh's own child - its depth copy - stands at its origin too)
    if (eo && EYEP) { // (WS-812: an EYE-ORIGIN mesh - world vertices, its translation taken off by its shader: what counts is its origin's distance from the eye)
      const k = keyOf(o) + ' [eye origin]', d = Math.hypot(eo.position.x - EYEP.x, eo.position.z - EYEP.z), E = G.get(k) || { key: k, kind: 'eye', objects: 0, items: 0, reach: 0, geoReach: 0, instReach: 0, worst: '' };
      E.objects++; E.items++; if (d > E.reach) { E.reach = d; E.worst = String(o.name || '').slice(0, 60); } E.geoReach = Math.max(E.geoReach, gr); G.set(k, E); return; }
    if (o.isInstancedMesh && o.instanceMatrix) { const A = o.instanceMatrix.array; n = o.count; for (let i = 0; i < n; i++) { const j = i * 16, d = Math.hypot(A[j + 12], A[j + 13], A[j + 14]); if (d > ir) ir = d; } }
    else if (o.isBatchedMesh && o.getMatrixAt) { const II = o._instanceInfo || [], M = new (o.matrix.constructor)(); n = 0;
      for (let i = 0; i < II.length; i++) { if (II[i] && II[i].active === false) continue; o.getMatrixAt(i, M); const e = M.elements, d = Math.hypot(e[12], e[13], e[14]); if (d > ir) ir = d; n++; } }
    const k = keyOf(o), r = gr + ir, E = G.get(k) || { key: k, kind: o.isBatchedMesh ? 'batched' : o.isInstancedMesh ? 'instanced' : o.isPoints ? 'points' : o.isLine ? 'line' : 'mesh', objects: 0, items: 0, reach: 0, geoReach: 0, instReach: 0, worst: '' };
    E.objects++; E.items += n; if (r > E.reach) { E.reach = r; E.worst = String(o.name || '').slice(0, 60); } E.geoReach = Math.max(E.geoReach, gr); E.instReach = Math.max(E.instReach, ir); G.set(k, E);
  });
  const rows = [...G.values()].map(E => Object.assign(E, { reach: Math.round(E.reach), geoReach: Math.round(E.geoReach), instReach: Math.round(E.instReach) })).sort((a, b) => b.reach - a.reach);
  return { scenes: scenes.length, ms: Date.now() - t0, rows };
}
const f = Math.fround, OBJ = arg('obj', ''), EYEM = arg('eye', '0') === '1', QUERY = arg('query', '');
// column-major 4x4 (three's elements): A B, and A p (p a point)
const mul4 = (A, B) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = A[r] * B[c * 4] + A[4 + r] * B[c * 4 + 1] + A[8 + r] * B[c * 4 + 2] + A[12 + r] * B[c * 4 + 3]; return o; };
const mul4p = (A, p) => [0, 1, 2].map(r => A[r] * p[0] + A[4 + r] * p[1] + A[8 + r] * p[2] + A[12 + r]);
const st = a => { const s = a.slice().sort((x, y) => x - y), q = p => s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : null;
  const r = v => v == null ? null : +v.toPrecision(3); return { med: r(q(0.5)), p95: r(q(0.95)), max: r(s.length ? s[s.length - 1] : null), n: s.length }; };
(async () => {
  const { openPage } = require(path.join(ROOT, 'tools/_page_node.js'));
  const GATE_DAY = { cloudCover: 0.25, cloudType: 'cu', cloudUpper: null, wind: { kts: WIND, dirDeg: 131, gust: 0, refH: 10 }, oatC: 22, qnhPa: 101800, dewC: 8,
    diurnalC: 8, lapse: 'mixed', mixH: 1900, inversion: { dT: 3, thick: 200 }, turbidity: 2.8 };
  const out = { sites: [], errors: [] };
  for (const at of ATS) {
    const storage = { 'flydiy.wip': fs.readFileSync(path.join(ROOT, arg('build', 'builds/cub_2026-09-20_corrected.json')), 'utf8'), 'flydiy.day.v3': JSON.stringify(GATE_DAY) };
    const P = await openPage({ quiet: true, storage, query: 'simw=1&day=2026-06-21T12:00' + (QUERY ? '&' + QUERY : ''), workers: /sim_host\.js/ });
    const W = P.win, S = { at, rows: 0 };
    try {
      await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
      if (at !== 'home' && W.FLYDIY_ROUTE) S.spawn = W.FLYDIY_ROUTE.spawn(at);
      W.document.getElementById('bGo').click();
      const tripDone = () => { const T = W.FLYDIY_TRIPS; const t = T && T[T.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
      await P.until(() => (W.FLYDIY_TRIPS ? tripDone() : (W.BOOT.state === 'gone' && W.BOOT.set === 'rollout')), 900000);
      const FP = W.FLIGHT_PROBE, SW = W.FLYDIY_SIMW || null;
      const live = () => { const s = SW && SW.state(); return !!(s && s.phase === 'live' && s.flight && s.flight.live); };
      for (let i = 0; i < 600 && !live(); i++) await P.frames(1);
      S.live = live();
      S.fly = FLY;
      const phase = () => { try { const a = FP.ap(); return a ? a.phase : null; } catch (e) { return null; } };
      if (!FLY) {
        try { FP.setManual(true); } catch (e) {}
        try { const CKI = W.FLYDIY_COCKPIT_I; if (CKI && CKI.setPark) CKI.setPark(true, 'rig'); } catch (e) {}
      }
      try { FP.camMode('chase'); } catch (e) { out.errors.push('chase: ' + e.message); }
      const sim = FP.sim(), cam = FP.camera(), world = FP.world();
      if (!FLY) { try { sim.ctl.thr = 0; } catch (e) {} await P.frames(240); }
      else { let w = 0; for (; w < 7200 && phase() !== 'ROLL'; w++) await P.frames(1); S.waitRoll = w; S.phase0 = phase(); }
      const c0 = sim.cgPos(); S.cg = [+c0[0].toFixed(1), +c0[1].toFixed(1), +c0[2].toFixed(1)]; S.fromOrigin = Math.round(Math.hypot(c0[0], c0[2]));
      S.mode = FP.camModeNow ? FP.camModeNow() : null;
      if (SCAN) S.reach = reachScan(W, FP, FP.camera().position);
      // fixed ground points ahead of the eye
      cam.updateMatrixWorld(true);
      const e0 = cam.position.clone(), fw = [0, 0, -1]; { const q = cam.quaternion; const v = new (cam.position.constructor)(0, 0, -1).applyQuaternion(q); fw[0] = v.x; fw[2] = v.z; }
      const hl = Math.hypot(fw[0], fw[2]) || 1, PTS = [5, 20, 100, 500].map(d => { const x = e0.x + fw[0] / hl * d, z = e0.z + fw[2] / hl * d; return [x, world.terrainH(x, z), z, d]; });
      const H = 1080;
      const proj64 = (p, V, Pm) => { const v = [0, 1, 2, 3].map(r => V[r] * p[0] + V[4 + r] * p[1] + V[8 + r] * p[2] + V[12 + r]);
        const c = [0, 1, 2, 3].map(r => Pm[r] * v[0] + Pm[4 + r] * v[1] + Pm[8 + r] * v[2] + Pm[12 + r] * v[3]); return [c[0] / c[3] * H / 2, c[1] / c[3] * H / 2]; };
      const proj32 = (p, V, Pm) => { const q = p.map(f), V3 = V.map(f), P3 = Pm.map(f);
        const v = [0, 1, 2, 3].map(r => f(f(f(f(V3[r] * q[0]) + f(V3[4 + r] * q[1])) + f(V3[8 + r] * q[2])) + V3[12 + r]));
        const c = [0, 1, 2, 3].map(r => f(f(f(f(P3[r] * v[0]) + f(P3[4 + r] * v[1])) + f(P3[8 + r] * v[2])) + f(P3[12 + r] * v[3]))); return [c[0] / c[3] * H / 2, c[1] / c[3] * H / 2]; };
      const A = { eye: [], turn: [], roll: [], yaw: [], pitch: [], azLag: [], dAz: [], dEl: [], dDist: [], cg: [], yU: [], hdg: [], g64: PTS.map(() => []), g32: PTS.map(() => []) };
      // --obj=<name prefix> (e.g. pavement:): the visible mesh of that name nearest the eye (its world bounding sphere); its
      // matrixWorld (column-major, f64) carries res32obj. On master the strip's is identity (res32obj = res32)
      let OM = null, OMi = null;
      if (OBJ) { let best = null, bd = Infinity; const sc = W.WORLD && W.WORLD.scene, ep = cam.position, want = OBJ + (S.spawn && S.spawn.id ? S.spawn.id : at);
        // (proof-1's lesson: 'pavement:' also matched 'pavement:under' - the island-wide depth copy, whose sphere holds every eye. The
        // pick now: never a ':under' copy; the spawn's own '<prefix><id>' when drawn; else the mesh with the NEAREST REAL VERTEX)
        if (sc) sc.traverseVisible(o => { const nm = String(o.name || ''); if (!o.isMesh || !o.geometry || nm.indexOf(OBJ) !== 0 || /:under$/.test(nm)) return;
          const a = o.geometry.attributes.position; if (!a) return; o.updateMatrixWorld(true); const E = o.matrixWorld.elements; let d = Infinity;
          for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), wx = E[0] * x + E[4] * y + E[8] * z + E[12], wz = E[2] * x + E[6] * y + E[10] * z + E[14], q = Math.hypot(wx - ep.x, wz - ep.z); if (q < d) d = q; }
          if (nm === want) d = -1;
          if (d < bd) { bd = d; best = o; } });
        if (best) { OM = best.matrixWorld.elements.slice(); OMi = best.matrixWorld.clone().invert().elements.slice();
          S.obj = { name: best.name, pos: [best.position.x, best.position.y, best.position.z].map(v => +v.toFixed(2)), identity: best.matrixWorld.equals(new (best.matrixWorld.constructor)()), gapM: +bd.toFixed(1) }; }
        else S.obj = null; }
      const DS = [5, 20, 100, 500], BK = {}, bucket = n => BK[n] || (BK[n] = { rows: 0, aglMax: 0, phases: {}, res32: DS.map(() => []), res32obj: DS.map(() => []), res64step: DS.map(() => []) });
      // --eye=1 (WS-812's proofs, standstill): REAL VERTICES of the road / apron meshes (names road:* / pave:*) 3-60 m from the
      // eye, projected as the table's program draws them - a TAGGED mesh (its translation's fract = 0.25 on x and z) takes the
      // translation off the f32 vertex (f(f(x) - f(Tx))), else the vertex as stored; MV = V M in f64 then f32. res32eye = |f32 step
      // - f64 step| per vertex, by distance band (3-10 / 10-30 / 30-60 m)
      const EV = [], EB = [[3, 10], [10, 30], [30, 60]], eyeRes = EB.map(() => []);
      const isTag = E => Math.abs((E[12] - Math.floor(E[12])) - 0.25) < 0.01 && Math.abs((E[14] - Math.floor(E[14])) - 0.25) < 0.01;
      const projEye = (v, V, Pm) => { const E = v.m.matrixWorld.elements, lp = isTag(E) ? [f(f(v.p[0]) - f(E[12])), f(v.p[1]), f(f(v.p[2]) - f(E[14]))] : v.p.map(f); return proj32(lp, mul4(V, E), Pm); };
      if (EYEM) { const sc = W.WORLD && W.WORLD.scene, ep = cam.position, cand = [];
        if (sc) sc.traverseVisible(o => { if (!o.isMesh || !o.geometry || !/^(road|pave):/.test(String(o.name || ''))) return; const a = o.geometry.attributes.position; if (!a) return;
          const tag = isTag(o.matrixWorld.elements); for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i), d = Math.hypot(x - ep.x, z - ep.z); if (d >= 3 && d < 60) cand.push({ m: o, p: [x, a.getY(i), z], d, tag }); } });
        // ON SCREEN ONLY (ws812eye-2's lesson: a vertex behind or beside the eye has w ~ 0 and its projection blows up - 9 px "res32" at
        // 3-10 m with the fix OFF, where a 2 mm step can give 0.9 at most): in front by >= 1 m and inside the frame (|ndc| <= 1)
        { cam.updateMatrixWorld(true); const V0 = cam.matrixWorldInverse.elements, P0 = cam.projectionMatrix.elements; const nIn = cand.length;
          const keep = cand.filter(q => { const p = q.p, v = [0, 1, 2].map(r => V0[r] * p[0] + V0[4 + r] * p[1] + V0[8 + r] * p[2] + V0[12 + r]);
            const cx = P0[0] * v[0] + P0[4] * v[1] + P0[8] * v[2] + P0[12], cy = P0[1] * v[0] + P0[5] * v[1] + P0[9] * v[2] + P0[13], cw = P0[3] * v[0] + P0[7] * v[1] + P0[11] * v[2] + P0[15];
            return v[2] < -1 && cw > 0 && Math.abs(cx / cw) <= 1 && Math.abs(cy / cw) <= 1; }); cand.length = 0; for (const q of keep) cand.push(q);
          cand.offScreen = nIn - cand.length; }
        for (const [b0, b1] of EB) { const c = cand.filter(v => v.d >= b0 && v.d < b1); for (let j = 0; j < 12 && c.length; j++) EV.push(c[Math.floor(j * c.length / 12)]); }
        const PV = W.PAVEMENT; S.eye = { on: !!(PV && PV.EYE && PV.EYE.on), meshes: [...new Set(cand.map(v => v.m.name))].slice(0, 12), tagged: cand.filter(v => v.tag).length, cand: cand.length, offScreen: cand.offScreen, picked: EV.length,
          origin: PV && PV.EYE ? PV.EYE.O : null, eye: [+ep.x.toFixed(2), +ep.z.toFixed(2)] }; }
      // DRAWN? (A0: "the taxiway and apron drawn, main view, shadow and mirror"): node draws nothing, but three calls onBeforeRender
      // for every object it draws in a render() (after its frustum test) and onBeforeShadow for a shadow caster - counted per camera
      // over the recorded pictures, for every road / apron mesh (both legs: paveye=0 has no eye set) and the --obj strip mesh
      const DRAWN = new Map(), drawKey = c => c === cam ? 'main' : (c && (c.name || c.type) || '?') + (c && c.isOrthographicCamera ? ':ortho' : '');
      if (EYEM || OBJ) { const sc = W.WORLD && W.WORLD.scene, list = [];
        if (sc) sc.traverse(o => { const nm = String(o.name || ''); if (o.isMesh && (/^(road|pave):/.test(nm) || (OM && S.obj && nm === S.obj.name) || (o.parent && /^(road|pave):/.test(String(o.parent.name || ''))))) list.push(o); });
        for (const o of list) { const rec = { main: 0, other: {}, shadow: 0 }; DRAWN.set(o, rec); const b0 = o.onBeforeRender, s0 = o.onBeforeShadow;
          o.onBeforeRender = function (r, s, c, g, m, gr) { const k = drawKey(c); if (k === 'main') rec.main++; else rec.other[k] = (rec.other[k] || 0) + 1; return b0.apply(this, arguments); };
          o.onBeforeShadow = function () { rec.shadow++; return s0 ? s0.apply(this, arguments) : undefined; }; } }
      let prev = null;
      for (let i = 0; i < N; i++) {
        await P.frames(1);
        cam.updateMatrixWorld(true);
        const V = cam.matrixWorldInverse.elements.slice(), Pm = cam.projectionMatrix.elements.slice();
        { // the f32 wobble at the current eye (both modes)
          const cg1 = sim.cgPos(), agl = cg1[1] - world.terrainH(cg1[0], cg1[2]), ph = phase();
          const bn = !FLY ? 'stand' : agl < 3 ? 'ground' : agl < 30 ? 'low' : 'high', B = bucket(bn);
          B.rows++; B.aglMax = Math.max(B.aglMax, +agl.toFixed(1)); B.phases[ph] = (B.phases[ph] || 0) + 1;
          if (prev && prev.V) {
            const ex = cam.position.x, ez = cam.position.z, fv = new (cam.position.constructor)(0, 0, -1).applyQuaternion(cam.quaternion), fh = Math.hypot(fv.x, fv.z) || 1;
            for (let k = 0; k < DS.length; k++) {
              const x = ex + fv.x / fh * DS[k], z = ez + fv.z / fh * DS[k], p = [x, world.terrainH(x, z), z];
              const a64 = proj64(p, V, Pm), b64 = proj64(p, prev.V, prev.Pm), a32 = proj32(p, V, Pm), b32 = proj32(p, prev.V, prev.Pm);
              const s64 = [a64[0] - b64[0], a64[1] - b64[1]], s32 = [a32[0] - b32[0], a32[1] - b32[1]];
              B.res32[k].push(Math.hypot(s32[0] - s64[0], s32[1] - s64[1])); B.res64step[k].push(Math.hypot(s64[0], s64[1]));
              if (OM) {   // through the ACTUAL mesh (--obj): local = M^-1 p, MV = V M in f64 then f32 - as three draws it
                const lp = mul4p(OMi, p), A32 = proj32(lp, mul4(V, OM), Pm), B32 = proj32(lp, mul4(prev.V, OM), prev.Pm);
                B.res32obj[k].push(Math.hypot(A32[0] - B32[0] - s64[0], A32[1] - B32[1] - s64[1]));
              }
            }
          }
        }
        const ax = sim.axes(), cg = sim.cgPos(), cs = FP.cam();
        const fwd = new (cam.position.constructor)(0, 0, -1).applyQuaternion(cam.quaternion), up = new (cam.position.constructor)(0, 1, 0).applyQuaternion(cam.quaternion);
        const cur = { e: cam.position.clone(), fwd, up, cs, cg: cg.slice(), yU: ax[1].slice(), xA: ax[0].slice(), g64: PTS.map(p => proj64(p, V, Pm)), g32: PTS.map(p => proj32(p, V, Pm)) };
        A.azLag.push(Math.abs(cs.az - cs.azT) * 1e6);
        if (prev) {
          A.eye.push(cur.e.distanceTo(prev.e) * 1000);
          const dq = cam.quaternion.clone().multiply(prev.q.clone().invert()); A.turn.push(2 * Math.acos(Math.min(1, Math.abs(dq.w))) * 1e6);
          // roll: the up vector's change projected off the view axis, as an angle about it
          const u0 = prev.up, u1 = up, a = fwd; const cr = u0.clone().cross(u1); A.roll.push(Math.abs(cr.dot(a)) * 1e6);
          A.yaw.push(Math.abs(Math.atan2(fwd.z, fwd.x) - Math.atan2(prev.fwd.z, prev.fwd.x)) * 1e6);
          A.pitch.push(Math.abs(Math.asin(Math.max(-1, Math.min(1, fwd.y))) - Math.asin(Math.max(-1, Math.min(1, prev.fwd.y)))) * 1e6);
          A.dAz.push(Math.abs(cs.az - prev.cs.az) * 1e6); A.dEl.push(Math.abs(cs.el - prev.cs.el) * 1e6); A.dDist.push(Math.abs(cs.dist - prev.cs.dist) * 1000);
          A.cg.push(Math.hypot(cg[0] - prev.cg[0], cg[1] - prev.cg[1], cg[2] - prev.cg[2]) * 1000);
          const yd = Math.hypot(cur.yU[0] - prev.yU[0], cur.yU[1] - prev.yU[1], cur.yU[2] - prev.yU[2]); A.yU.push(yd * 1e6);
          A.hdg.push(Math.abs(Math.atan2(cur.xA[2], cur.xA[0]) - Math.atan2(prev.xA[2], prev.xA[0])) * 1e6);
          for (let k = 0; k < PTS.length; k++) { A.g64[k].push(Math.hypot(cur.g64[k][0] - prev.g64[k][0], cur.g64[k][1] - prev.g64[k][1])); A.g32[k].push(Math.hypot(cur.g32[k][0] - prev.g32[k][0], cur.g32[k][1] - prev.g32[k][1])); }
        }
        if (EYEM && prev && prev.V) for (const v of EV) { const a32 = projEye(v, V, Pm), b32 = projEye(v, prev.V, prev.Pm), a64 = proj64(v.p, V, Pm), b64 = proj64(v.p, prev.V, prev.Pm);
          eyeRes[EB.findIndex(([b0, b1]) => v.d >= b0 && v.d < b1)].push(Math.hypot(a32[0] - b32[0] - (a64[0] - b64[0]), a32[1] - b32[1] - (a64[1] - b64[1]))); }
        cur.q = cam.quaternion.clone(); cur.V = V; cur.Pm = Pm; prev = cur; S.rows++;
      }
      S.fovDeg = cam.fov; S.pxPerUrad = +(H / (cam.fov * Math.PI / 180) / 1e6).toPrecision(3);
      S.stats = {}; for (const k of Object.keys(A)) if (!/^g(64|32)$/.test(k)) S.stats[k] = st(A[k]);
      S.ground = PTS.map((p, k) => ({ d: p[3], px64: st(A.g64[k]), px32: st(A.g32[k]) }));
      S.wobble = {}; for (const [n, B] of Object.entries(BK)) S.wobble[n] = { rows: B.rows, aglMax: B.aglMax, phases: B.phases,
        at: DS.map((d, k) => ({ d, res32: st(B.res32[k]), res32obj: OM ? st(B.res32obj[k]) : null, step64: st(B.res64step[k]) })) };
      S.phaseEnd = phase();
      if (DRAWN.size) S.drawn = [...DRAWN].map(([o, r]) => ({ name: o.name + (o.parent && /^(road|pave):/.test(String(o.parent.name || '')) ? ' (child of ' + o.parent.name + ')' : ''), frustumCulled: o.frustumCulled, visible: o.visible, main: r.main, other: r.other, shadow: r.shadow, of: S.rows })).slice(0, 16);
      if (S.obj && OM) { const o = [...DRAWN.keys()].find(q => q.name === S.obj.name); if (o) { const E = o.matrixWorld.elements; S.obj.placed = E[12] === o.position.x && E[14] === o.position.z;
        S.obj.inView = new W.THREE.Frustum().setFromProjectionMatrix(new W.THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)).intersectsObject(o);
        S.obj.frozen = o.matrixWorldAutoUpdate === false; } }
      if (EYEM) {
        S.eye.res32 = EB.map(([b0, b1], k) => ({ band: b0 + '-' + b1 + ' m', res32: st(eyeRes[k]) }));
        // (b) THE CELL CROSSING through the game's own eyeTick: the eye put 0.05 m either side of the nearest 512 m edge (x), the
        // meshes re-placed and their matrices updated, the SAME camera: every picked vertex's f32 picture with origin A vs origin B
        // (must be the same: no jump), the culling sphere's world centre the same, the frustum still holds the mesh; then the eye
        // truly moved 0.1 m across the edge (f32 step vs f64 step). The eye's own tick restored after
        const PV = W.PAVEMENT, EY = PV && PV.EYE;
        // (ws812eye-1's lesson: the roads group is FROZEN - matrixWorldAutoUpdate off - so an origin that moves m.position may never reach
        // matrixWorld, the matrix the GPU and the culling read. LIVE, after the game's own frames: every eye mesh's matrixWorld translation
        // against EYE.O, its children's too, and three's frustum test with the game camera - the very test the renderer culls by)
        if (EY && EY.on && EY.set.size) { const fr0 = new W.THREE.Frustum().setFromProjectionMatrix(new W.THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
          S.eye.live = [...EY.set].slice(0, 8).map(m => { const E = m.matrixWorld.elements; return { name: m.name, pos: [m.position.x, m.position.z], mw: [E[12], E[14]], placed: E[12] === EY.O[0] && E[14] === EY.O[1],
            kidsPlaced: m.children.map(c => c.matrixWorld.elements[12] === EY.O[0] && c.matrixWorld.elements[14] === EY.O[1]), frustumCulled: m.frustumCulled, inView: fr0.intersectsObject(m) }; }); }
        if (EY && EY.on && EY.set.size && EV.length) {
          cam.updateMatrixWorld(true); const V = cam.matrixWorldInverse.elements.slice(), Pm = cam.projectionMatrix.elements.slice(), ep = cam.position.clone(), C = EY.cell;
          const edge = (Math.floor(ep.x / C + 0.5) + 0.5) * C, ms = [...new Set(EV.map(v => v.m))].filter(m => EY.set.has(m));
          const at = x => { PV.eyeTick({ x, y: ep.y, z: ep.z }); for (const m of ms) m.updateMatrixWorld(true);
            return { O: EY.O.slice(), placed: ms.every(m => m.matrixWorld.elements[12] === EY.O[0] && m.matrixWorld.elements[14] === EY.O[1]), pics: EV.map(v => projEye(v, V, Pm)), cw: ms.map(m => { const s = m.geometry.boundingSphere; return s ? [s.center.x + m.position.x, s.center.z + m.position.z] : null; }) }; };
          const A = at(edge - 0.05), B = at(edge + 0.05), snaps0 = EY.snaps;
          const fr = new W.THREE.Frustum().setFromProjectionMatrix(new W.THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
          let jump = 0; A.pics.forEach((p, i) => { jump = Math.max(jump, Math.hypot(p[0] - B.pics[i][0], p[1] - B.pics[i][1])); });
          let cmove = 0; A.cw.forEach((c, i) => { if (c && B.cw[i]) cmove = Math.max(cmove, Math.hypot(c[0] - B.cw[i][0], c[1] - B.cw[i][1])); });
          const inView = ms.map(m => fr.intersectsObject(m));
          // the eye truly moving 0.1 m across the edge: the camera translated, the pictures' step in f32 vs f64
          const shift = (Vm, dx) => { const o = Vm.slice(); o[12] -= Vm[0] * dx; o[13] -= Vm[1] * dx; o[14] -= Vm[2] * dx; return o; };
          const VA = shift(V, edge - 0.05 - ep.x), VB = shift(V, edge + 0.05 - ep.x);
          at(edge - 0.05); const pA = EV.map(v => projEye(v, VA, Pm)); at(edge + 0.05); const pB = EV.map(v => projEye(v, VB, Pm));
          let moveRes = 0; EV.forEach((v, i) => { const a = proj64(v.p, VA, Pm), b = proj64(v.p, VB, Pm); moveRes = Math.max(moveRes, Math.hypot(pB[i][0] - pA[i][0] - (b[0] - a[0]), pB[i][1] - pA[i][1] - (b[1] - a[1]))); });
          PV.eyeTick(ep); for (const m of ms) m.updateMatrixWorld(true);
          S.eye.cross = { edge, originA: A.O, originB: B.O, snapped: A.O[0] !== B.O[0], placedA: A.placed, placedB: B.placed, meshes: ms.length, jumpPx: +jump.toPrecision(3), sphereMoveM: +cmove.toPrecision(3), inView, moveResPx: +moveRes.toPrecision(3), snaps: EY.snaps - snaps0 };
        }
        // the programs: every linked vertex program with the eye chunk, and the chunk's place (after begin_vertex's transformed, before project_vertex)
        try { const R = W.FLYDIY_RENDERER, gl = R.getContext(), progs = (R.info && R.info.programs) || [];
          S.eye.programs = progs.map(p => { const src = p.vertexShader ? gl.getShaderSource(p.vertexShader) || '' : '', i0 = src.indexOf('vec3 transformed = vec3( position )'), i1 = src.indexOf('transformed.xz -= pvMt'), i2 = src.indexOf('vec4 mvPosition');
            return i1 < 0 ? null : { name: p.name, ordered: i0 >= 0 && i0 < i1 && (i2 < 0 || i1 < i2) }; }).filter(Boolean); } catch (e) { S.eye.programsErr = String(e.message || e); }
      }
      S.errors = P.errors.filter(e => !/impostor bake/.test(e)).slice(0, 10);
    } catch (e) { S.fatal = String(e && e.stack || e).slice(0, 800); }
    out.sites.push(S);
    try { P.close(); } catch (e) {}
  }
  fs.writeFileSync(OUT, JSON.stringify(out, null, 1)); process.exit(0);
})().catch(e => { try { fs.writeFileSync(OUT, JSON.stringify({ fatal: String(e && e.stack || e) })); } catch (e2) {} process.exit(1); });
