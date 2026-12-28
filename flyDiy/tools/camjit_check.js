// WS-794 (Game, a MEASURING tool on a scratch branch, not a gate): the chase camera at a standstill, engine idling, parking brake on - per picture, what moves.
// The page in node (tools/_page_node.js), the user's Cub, the sim worker. At each spawn (home = the base, then --at ids):
// 240 pictures settle, then N pictures recorded:
//   eye: camera.position delta (mm); turn: the camera's orientation delta (urad), split into ROLL (the up vector about the
//   view axis), YAW and PITCH; az - azT, az / el / dist deltas; the plane: CG delta (mm), its up axis yU delta (urad), heading
//   delta (urad); and FIXED GROUND POINTS (5, 20, 100, 500 m ahead of the eye at the start) projected each picture, in f64
//   (the camera's own motion) and in an f32 emulation of the GPU (position f32, modelView f32, projection f32) - pixels on a
//   1080-px-high screen. Median / p95 / max of each.
//   node camjit.js --root=<flyDiy> --out=<json> [--at=home|w20] [--n=600] [--wind=<kts>]   (one site a process)
'use strict';
const fs = require('fs'), path = require('path');
const argv = process.argv.slice(2), arg = (k, d) => { const a = argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const ROOT = path.resolve(arg('root', path.join(__dirname, '..'))), OUT = arg('out'), N = +arg('n', 600), ATS = String(arg('at', 'home')).split(',').filter(Boolean).slice(0, 1), WIND = +arg('wind', 0);   // ONE site a process
const f = Math.fround;
const st = a => { const s = a.slice().sort((x, y) => x - y), q = p => s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : null;
  const r = v => v == null ? null : +v.toPrecision(3); return { med: r(q(0.5)), p95: r(q(0.95)), max: r(s.length ? s[s.length - 1] : null), n: s.length }; };
(async () => {
  const { openPage } = require(path.join(ROOT, 'tools/_page_node.js'));
  const GATE_DAY = { cloudCover: 0.25, cloudType: 'cu', cloudUpper: null, wind: { kts: WIND, dirDeg: 131, gust: 0, refH: 10 }, oatC: 22, qnhPa: 101800, dewC: 8,
    diurnalC: 8, lapse: 'mixed', mixH: 1900, inversion: { dT: 3, thick: 200 }, turbidity: 2.8 };
  const out = { sites: [], errors: [] };
  for (const at of ATS) {
    const storage = { 'flydiy.wip': fs.readFileSync(path.join(ROOT, 'builds/cub_2026-09-20_corrected.json'), 'utf8'), 'flydiy.day.v3': JSON.stringify(GATE_DAY) };
    const P = await openPage({ quiet: true, storage, query: 'simw=1&day=2026-06-21T12:00', workers: /sim_host\.js/ });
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
      try { FP.setManual(true); } catch (e) {}
      try { const CKI = W.FLYDIY_COCKPIT_I; if (CKI && CKI.setPark) CKI.setPark(true, 'rig'); } catch (e) {}
      try { FP.camMode('chase'); } catch (e) { out.errors.push('chase: ' + e.message); }
      const sim = FP.sim(), cam = FP.camera(), world = FP.world();
      try { sim.ctl.thr = 0; } catch (e) {}
      await P.frames(240);
      const c0 = sim.cgPos(); S.cg = [+c0[0].toFixed(1), +c0[1].toFixed(1), +c0[2].toFixed(1)]; S.fromOrigin = Math.round(Math.hypot(c0[0], c0[2]));
      S.mode = FP.camModeNow ? FP.camModeNow() : null;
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
      let prev = null;
      for (let i = 0; i < N; i++) {
        await P.frames(1);
        cam.updateMatrixWorld(true);
        const V = cam.matrixWorldInverse.elements.slice(), Pm = cam.projectionMatrix.elements.slice();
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
        cur.q = cam.quaternion.clone(); prev = cur; S.rows++;
      }
      S.fovDeg = cam.fov; S.pxPerUrad = +(H / (cam.fov * Math.PI / 180) / 1e6).toPrecision(3);
      S.stats = {}; for (const k of Object.keys(A)) if (!/^g(64|32)$/.test(k)) S.stats[k] = st(A[k]);
      S.ground = PTS.map((p, k) => ({ d: p[3], px64: st(A.g64[k]), px32: st(A.g32[k]) }));
      S.errors = P.errors.filter(e => !/impostor bake/.test(e)).slice(0, 10);
    } catch (e) { S.fatal = String(e && e.stack || e).slice(0, 800); }
    out.sites.push(S);
    try { P.close(); } catch (e) {}
  }
  fs.writeFileSync(OUT, JSON.stringify(out, null, 1)); process.exit(0);
})().catch(e => { try { fs.writeFileSync(OUT, JSON.stringify({ fatal: String(e && e.stack || e) })); } catch (e2) {} process.exit(1); });
