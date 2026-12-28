// PROP-VIEW's cost, flown (WS-301; A0 14 Dec: "the cost of a row rewrite: main-thread ms and instance bytes uploaded per
// rewrite, worst case flying low over the town ... it must not trade triangles for hitches"). A FRAMECOST_PROBE (a debugging
// aid, never a gate's verdict):
//   cd flyDiy && FRAMECOST_QUERY='town=1' FRAMECOST_PROBE=tools/_propview_probe.js node tools/_framecost_check.js --census cub --frames 4
// It stands the aeroplane in the middle of Metlakatla (FRAMECOST's metPose: the most central kit plot), builds what lies within
// 700 m (drainNear), then three runs of 90 frames, each read from the town host's PV counters (premises.propView()):
//   FLY   the aeroplane carried 40 m up at 60 m/s (2 m a frame at 30 fps) across the town, the chase camera behind it;
//   PAN   standing, the cockpit's head swung 0.1 rad a frame (3 rad/s at 30 fps: a fast look round);
//   BOTH  flying and panning at once (the worst case).
// Prints one line a run to stderr: PROPVIEW <run> rewrites, ms p50 / p95 / max, bytes p50 / max, props drawn min / max.
'use strict';
module.exports = async (W, P, FP) => {
  const out = s => process.stderr.write('PROPVIEW ' + s + '\n');
  const R = W.WORLD && W.WORLD.premises;
  if (!R || !R.propView || !R.plots || !W.PREMISES_GEN) { out('no premises.propView (this tree has no PROP-VIEW, or the town is off)'); return; }
  const F = W.PREMISES_GEN.frameOf(R.record, FP.world()), pts = [];
  for (const p of R.plots()) if (/^mk_/.test(String(p.zone)) && p.poly && p.poly.length) { let x = 0, z = 0; for (const q of p.poly) { x += q[0]; z += q[1]; } pts.push(F.toWorld(x / p.poly.length, z / p.poly.length)); }
  if (!pts.length) { out('no Metlakatla plots'); return; }
  const med = k => { const a = pts.map(p => p[k]).sort((x, y) => x - y); return a[a.length >> 1]; };
  const mx = med(0), mz = med(1);
  let best = pts[0]; for (const p of pts) if (Math.hypot(p[0] - mx, p[1] - mz) < Math.hypot(best[0] - mx, best[1] - mz)) best = p;
  const sim = FP.sim(), world = FP.world(), def = FP.def();
  const hdg = -Math.PI / 2, x0 = best[0], z0 = best[1] + 25;
  sim.reset(0); if (typeof sim.stance === 'function') sim.stance();
  W.placeAtAerodrome(sim, { hdg, spawn: [x0, z0], elev: 0 });
  if (typeof W.seatOnGround === 'function') W.seatOnGround(sim, (x, z) => world.terrainH(x, z), def.refs);
  const left = R.drainNear(x0, z0, 700);
  await P.frames(30);
  const base = Float64Array.from(sim.p.subarray(0, sim.n * 3));
  // the heading's ground direction, read off the placed aeroplane (its nose: the particles' spread along the line through x0, z0)
  const dir = [Math.sin(Math.PI - hdg), Math.cos(Math.PI - hdg)];
  const pose = (dx, dy, dz) => { for (let i = 0; i < sim.n; i++) { sim.p[i * 3] = base[i * 3] + dx; sim.p[i * 3 + 1] = base[i * 3 + 1] + dy; sim.p[i * 3 + 2] = base[i * 3 + 2] + dz; }
    if (sim.v) sim.v.fill(0); };
  const q = (a, f) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(f * s.length))] : 0; };
  const drawn = () => { let n = 0; const sc = W.WORLD.scene; sc.traverse(o => { if (o.isInstancedMesh && o.visible && o.parent && /town/.test(String(o.name || '') + String(o.parent.name || ''))) n += o.count; }); return n; };
  const run = async (name, fly, pan) => {
    if (FP.camMode) FP.camMode(pan ? 'cockpit' : 'chase');
    const PV = R.propView(); if (!PV) { out(name + ': no town host'); return; }
    const r0 = PV.rewrites, ms = [], by = [], dn = [];
    for (let f = 0; f < 90; f++) {
      const s = fly ? (f - 45) * 2 : 0;
      pose(dir[0] * s, fly ? 40 : 0, dir[1] * s);
      if (pan && W.HEAD_CAM) { W.HEAD_CAM.yaw = Math.sin(f * 0.1) * 1.4 + f * 0.05; W.HEAD_CAM.pitch = -0.1; }
      const rw = PV.rewrites;
      await P.frames(1);
      if (PV.rewrites !== rw) { ms.push(PV.ms); by.push(PV.bytes); }
      dn.push(drawn());
    }
    out(name + ': ' + (PV.rewrites - r0) + ' rewrites in 90 frames; ms p50 ' + q(ms, 0.5).toFixed(2) + ' p95 ' + q(ms, 0.95).toFixed(2) + ' max ' + Math.max(0, ...ms).toFixed(2) +
      '; bytes p50 ' + q(by, 0.5) + ' max ' + Math.max(0, ...by) + '; town instances drawn ' + Math.min(...dn) + '..' + Math.max(...dn) + ' (keep ' + PV.keep + ' m, margin ' + PV.margin + ', reach k ' + PV.sizeK + ')');
  };
  out('pose ' + x0.toFixed(0) + ', ' + z0.toFixed(0) + '; ' + pts.length + ' plots; drain left ' + left + ' queued');
  await run('FLY', true, false);
  await run('PAN', false, true);
  await run('BOTH', true, true);
  pose(0, 0, 0); if (FP.camMode) FP.camMode('chase'); if (W.HEAD_CAM) { W.HEAD_CAM.yaw = 0; W.HEAD_CAM.pitch = 0; }
  await P.frames(10);
};
