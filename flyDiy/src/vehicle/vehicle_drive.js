// ============================================================
// THE DRIVER (G2940 GROUND-VEHICLE, 2026-10-11) — the road a vehicle follows,
// the follower that steers it, the U-turn it plans at a roadside apron, the
// road graph and the destination it re-routes to. Pure: no THREE, no DOM; it
// drives a makeVehicle (vehicle.js) through its `ctl` and reads its pose.
// A lazy file of the page since TOW-LAUNCH, as vehicle.js (GROUND-VEHICLE §9).
//
// WHAT IT REUSES AND WHAT IT CANNOT (futureDesigns/GROUND-VEHICLE-2026-10.md §3, §4):
//  - the path's SHAPE is 39_ground_path.js's: samples { x, z, hdg, kap, s }, kap
//    signed "toward increasing atan2", fillets at the corners, `from` = a join
//    from where the vehicle stands. Two of patternPath's choices are wrong for a
//    road, so the sampler here is its own (patternPath is the aeroplane's and
//    stays bit-identical):
//      * a bend under 2 deg is a drawn DOT and the path runs straight from corner
//        to corner - a traced C2 spline road bends ~1 deg a vertex all along a
//        curve, so patternPath would draw the CHORD of every gentle curve; here
//        every vertex is filleted, its tangent clamped to half its legs (on a dense
//        spline that gives back the spline's own radius);
//      * GP_MAXPTS (4 000): a longer path is RESAMPLED coarser (a 9 km road at
//        2.3 m, a 40 km one at 10 m - the fillets then 2-3 samples); here the road
//        is sampled at 1 m in a WINDOW of WIN_LEN ahead and the window is re-planned
//        from the vehicle as it runs out (the flight's planFromHere, on the road).
//  - the FOLLOWER is the taxi follower's law (43_pilot.js TAXI: the path's curvature
//    fed forward, the cross-track and the heading error trimmed) retuned for a
//    FRONT-steered car: the tracked point is the REAR axle's centre (the unsteered
//    axle - its path's curvature is tan(delta) / wb exactly, forward and reversing),
//    the curvature asked is kap(ahead) - ey / L^2 - 2 zeta e_psi / L with L a
//    speed-scaled lookahead, and the wheels are steered delta = atan(wb kap) -
//    the same law reversing, with the sign the kinematics give (kap = -tan(delta)/wb).
//  - the DESTINATION is the flight's To (38b_dest.js, ap.setDest): one To, the From
//    derived from where the vehicle is, a new To re-planned FROM HERE; setDest
//    answers as the autopilot does ('replan' / 'uturn' / 'queued' / 'same' / 'none').
// ============================================================

const VD_DS = 1.0;            // road samples, m
const VD_WIN = 1500;          // the road window sampled ahead, m
const VD_WIN_REPLAN = 400;    // re-plan the window when this much of it is left (and the leg goes on)
const VD_JOIN = 25;           // a join from the vehicle goes to the first node at least this far ahead
const VD_UTURN_COST = 80;     // a U-turn's cost in the router, metres of road
const VD_JUNCTION_EXTRA = 40; // (TOW-LAUNCH) a U-turn in a side street costs this much more than at an apron
const VD_TURN_CANDIDATES = 12; // the nearest turning places priced by route()
const VD_LANE_RAMP = 15;      // (WS-531) the lane's offset changes 1 m in this many metres of road at most
const VD_LANE_RAMP_END = 10;  // ...and onto the STOP, the leg's last vertex (slow there): a stop 17 m past a junction's turn reaches its lane (DRIVE-TRIP LANE, Cedar Harbour); 10 all along kinked a sharp right turn's way out (CARPLACES' roadster, 1.5 m off)

const vdWrap = a => { a = (a + Math.PI) % (2 * Math.PI); if (a < 0) a += 2 * Math.PI; return a - Math.PI; };
const vdClamp = (x, a, b) => x < a ? a : x > b ? b : x;

// ---- THE ROAD PATH: a polyline [[x, z], ...] -> samples, every vertex filleted ----
// opts: ds, r (the fillet radius a corner wants, default 60 m - a rural road; the legs clamp it), w (the road's width:
// a corner's fillet never cuts more than `dev` inside its vertex, so the vehicle stays on the road - the world's
// settlement roads turn 45 and 90 deg at a vertex, and a 60 m fillet put the wheels 4.6 m and 9 m inside them, off
// the graded bed, on the shoulder's feather), dev (that cut, default w/2 - 1.3 m), rFloor (no tighter than this:
// the vehicle's own turn), stop (true: the path ends in a stop), dir (+1 forward, -1 the vehicle reverses along it).
// Every corner's tangent is clamped to half its legs (the endpoints' too: a window re-sampled from a vertex behind
// the vehicle draws the corners it shares with the window before exactly as that one did).
function vehPath(poly, opts) {
  opts = opts || {};
  const ds = opts.ds || VD_DS, rDes = opts.r || 60, rFloor = opts.rFloor || 0;
  const dev = opts.dev ?? (opts.w ? Math.max(0.5, opts.w / 2 - 1.3) : Infinity);
  const P = [];
  for (const q of poly) { const l = P[P.length - 1]; if (!l || Math.hypot(q[0] - l[0], q[1] - l[1]) > 0.05) P.push([q[0], q[1]]); }
  // (TOW-LAUNCH) A SHARP CORNER ON DENSE VERTICES: a junction's turn (r5 -> r40, 121 deg) where the island's lines are
  // sampled a metre apart - its fillet, clamped to half its 1 m legs, was a kink no car follows (it overshot, lost the road,
  // stuck). At a vertex turning more than 45 deg, the straight approach either side (every vertex within 0.3 m of the line
  // to the corner, up to 40 m) is ONE leg: its inner vertices dropped, so the fillet has room. A gentle curve has no such
  // vertex: every other path is sampled as it was, to the bit
  if (P.length > 3) {
    const drop = new Uint8Array(P.length);
    const turn = i => { const ax = P[i][0] - P[i - 1][0], az = P[i][1] - P[i - 1][1], bx = P[i + 1][0] - P[i][0], bz = P[i + 1][1] - P[i][1]; return Math.acos(vdClamp((ax * bx + az * bz) / ((Math.hypot(ax, az) * Math.hypot(bx, bz)) || 1e-12), -1, 1)); };
    const lineD = (q, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1e-12; return Math.abs((q[0] - a[0]) * dz - (q[1] - a[1]) * dx) / l; };
    for (let i = 1; i < P.length - 1; i++) {
      if (turn(i) <= Math.PI / 4) continue;
      for (const sg of [-1, 1]) {
        let j = i + sg, ok = j;
        while (j + sg >= 0 && j + sg < P.length && Math.hypot(P[j + sg][0] - P[i][0], P[j + sg][1] - P[i][1]) < 40) {
          const k = j + sg; let fine = true;
          for (let m = i + sg; m !== k; m += sg) if (lineD(P[m], P[i], P[k]) > 0.3) { fine = false; break; }
          if (!fine) break;
          j = k; ok = j;
        }
        for (let m = i + sg; m !== ok; m += sg) drop[m] = 1;
      }
    }
    if (drop.some(Boolean)) { const Q = []; for (let i = 0; i < P.length; i++) if (!drop[i]) Q.push(P[i]); P.length = 0; for (const q of Q) P.push(q); }
  }
  const pts = [];
  if (P.length < 2) return { pts, len: 0, sStop: null, dir: opts.dir || 1 };
  const n = P.length, tan = new Array(n).fill(0), rad = new Array(n).fill(Infinity), U = [];
  for (let i = 0; i < n - 1; i++) { const dx = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1], l = Math.hypot(dx, dz); U.push([dx / l, dz / l, l]); }
  for (let i = 1; i < n - 1; i++) {
    const a = U[i - 1], b = U[i], th = Math.acos(vdClamp(a[0] * b[0] + a[1] * b[1], -1, 1));
    if (th < 1e-4) continue;
    // the radius the road's width allows (the arc's middle is r (1 / cos(th / 2) - 1) inside the vertex)
    const rW = dev / Math.max(1e-9, 1 / Math.cos(th / 2) - 1);
    const r = Math.max(Math.min(rDes, rW), rFloor);
    const t = Math.min(r * Math.tan(th / 2), 0.5 * a[2], 0.5 * b[2]);
    tan[i] = t; rad[i] = t / Math.tan(th / 2);
  }
  let s = 0;
  const push = (x, z, hdg, kap) => { const q = pts[pts.length - 1]; if (q) s += Math.hypot(x - q.x, z - q.z); pts.push({ x, z, hdg, kap, s }); };
  const line = (ax, az, bx, bz) => {
    const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz); if (l < 1e-6) return;
    const h = Math.atan2(dz, dx); if (!pts.length) push(ax, az, h, 0);
    const k = Math.max(1, Math.round(l / ds));
    for (let j = 1; j <= k; j++) push(ax + dx * j / k, az + dz * j / k, h, 0);
  };
  let cur = P[0];
  for (let i = 1; i < n; i++) {
    if (i === n - 1 || !tan[i]) { line(cur[0], cur[1], P[i][0], P[i][1]); cur = P[i]; continue; }
    const a = U[i - 1], b = U[i], t = tan[i], r = rad[i];
    const p1 = [P[i][0] - a[0] * t, P[i][1] - a[1] * t], p2 = [P[i][0] + b[0] * t, P[i][1] + b[1] * t];
    line(cur[0], cur[1], p1[0], p1[1]);
    const sg = a[0] * b[1] - a[1] * b[0] >= 0 ? 1 : -1;
    const cx = p1[0] - sg * a[1] * r, cz = p1[1] + sg * a[0] * r;   // the centre, on the turn's side (-a.z, a.x) is +atan2
    const a0 = Math.atan2(p1[1] - cz, p1[0] - cx), a1 = Math.atan2(p2[1] - cz, p2[0] - cx);
    const dA = vdWrap(a1 - a0), k = Math.max(1, Math.ceil(Math.abs(dA) * r / ds));
    if (!pts.length) push(p1[0], p1[1], Math.atan2(a[1], a[0]), 0);
    for (let j = 1; j <= k; j++) {
      const an = a0 + dA * j / k;
      push(cx + r * Math.cos(an), cz + r * Math.sin(an), vdWrap(an + sg * Math.PI / 2), sg / r);
    }
    cur = p2;
  }
  return { pts, len: s, sStop: opts.stop ? s : null, dir: opts.dir || 1 };
}

// a MANOEUVRE's primitive list -> one sampled path per run of the same direction. prims: [{ dir, kb, len }] from a
// pose { x, z, hdg } (the reference point - the rear axle - and the chassis' heading); kb is the chassis' curvature
// (tan(delta) / wb, + right) per metre FORWARD; the samples carry the TRAVEL heading and curvature (reversing: the
// heading + pi and -kb)
function vehManoeuvrePaths(pose, prims, ds) {
  ds = ds || 0.25;
  let x = pose.x, z = pose.z, h = pose.hdg;
  const out = [];
  let cur = null;
  for (const p of prims) {
    if (!cur || cur.dir !== p.dir) {
      cur = { pts: [], dir: p.dir, len: 0, sStop: 0 };
      out.push(cur);
      cur.pts.push({ x, z, hdg: p.dir > 0 ? h : vdWrap(h + Math.PI), kap: p.dir > 0 ? p.kb : -p.kb, s: 0 });
    }
    const k = Math.max(1, Math.ceil(p.len / ds)), d = p.len / k;
    for (let j = 0; j < k; j++) {
      const hm = h + 0.5 * p.kb * p.dir * d;      // the midpoint heading of the step
      x += Math.cos(hm) * p.dir * d; z += Math.sin(hm) * p.dir * d; h += p.kb * p.dir * d;
      const q = cur.pts[cur.pts.length - 1];
      cur.pts.push({ x, z, hdg: vdWrap(p.dir > 0 ? h : h + Math.PI), kap: p.dir > 0 ? p.kb : -p.kb, s: q.s + d });
    }
    cur.len = cur.pts[cur.pts.length - 1].s; cur.sStop = cur.len;
  }
  return { paths: out, end: { x, z, hdg: vdWrap(h) } };
}

// where the vehicle's point (x, z) is on the path: the nearest SEGMENT (interpolated), searched forward from the
// last index (a road and its way back, an apron's two legs, lie side by side). ey + = on the +atan2 side.
function vehLocate(path, i0, x, z, full) {
  const P = path.pts, N = P.length;
  if (N < 2) return { i: 0, f: 0, ey: 0, s: 0, sRem: 0, hdg: 0, dist: 0 };
  const a = full ? 0 : Math.max(0, (i0 | 0) - 3), b = full ? N - 2 : Math.min(N - 2, (i0 | 0) + 120);
  let best = a, bf = 0, bd = Infinity;
  for (let i = a; i <= b; i++) {
    const p = P[i], q = P[i + 1], dx = q.x - p.x, dz = q.z - p.z, l2 = dx * dx + dz * dz || 1e-12;
    let f = ((x - p.x) * dx + (z - p.z) * dz) / l2;
    f = f < 0 ? 0 : f > 1 ? 1 : f;
    const ex = p.x + dx * f - x, ez = p.z + dz * f - z, d = ex * ex + ez * ez;
    if (d < bd - 1e-9) { bd = d; best = i; bf = f; }
  }
  const p = P[best], q = P[best + 1];
  const hdg = p.hdg + vdWrap(q.hdg - p.hdg) * bf;
  const tx = Math.cos(hdg), tz = Math.sin(hdg), px = p.x + (q.x - p.x) * bf, pz = p.z + (q.z - p.z) * bf;
  // past the end the error along the path is the distance still to run, signed (an overshoot reads negative)
  const s = p.s + (q.s - p.s) * bf;
  let sRem = path.len - s;
  if (best === N - 2 && bf >= 1) sRem = -((x - q.x) * tx + (z - q.z) * tz);
  return { i: best, f: bf, ey: tx * (z - pz) - tz * (x - px), s, sRem, hdg, dist: Math.sqrt(bd) };
}
// the path's curvature at arc length s (the sample's own)
function vehKapAt(path, i, s) {
  const P = path.pts; let j = Math.max(0, i);
  while (j < P.length - 1 && P[j + 1].s <= s) j++;
  return P[j].kap;
}

// THE STEERING LAW: the bicycle angle the follower asks, from where the reference point is (loc) and how fast it
// travels. The taxi follower's feed-forward + trims, in the space domain: L the lookahead (speed-scaled), the
// error dynamics e'' + (2 zeta / L) e' + e / L^2 = 0 per metre run - the same settling distance at any speed.
function vehSteer(def, path, loc, uT, psiT, tune) {
  tune = tune || {};
  // (tuned on GATE VEHICLE's 300 m road: L = 2 m + 0.4 s of travel, a 0.15 s preview - a longer preview or
  // lookahead cut the curve's entry: 0.54 m off at L = 3 + 0.9 s, 0.27 m here)
  const L = vdClamp((tune.L0 ?? 2.0) + (tune.Lt ?? 0.4) * uT, tune.Lmin ?? 2.0, tune.Lmax ?? 25);
  const zeta = tune.zeta ?? 0.75;
  const kff = vehKapAt(path, loc.i, loc.s + Math.max(0.3, uT * (tune.tff ?? 0.15)));   // the steering's lag, previewed
  const ePsi = vdWrap(psiT - loc.hdg);
  const k = kff - loc.ey / (L * L) - 2 * zeta * Math.sin(vdClamp(ePsi, -1.2, 1.2)) / L;
  const tanD = path.dir > 0 ? def.wb * k : -def.wb * k;
  return Math.atan(tanD);
}
// THE SPEED THE ROAD ALLOWS here: the cruise, every sample ahead within the braking distance at its own lateral
// limit (v^2 <= aLat / |kap| + 2 aDec ds), and the stop at the path's end
// ...and THE ROAD'S PROFILE (a crest, a dip, a ford): v^2 <= aVert / |y''| with y'' the ground's curvature along the
// path (sampled once per path from world.terrainH, smoothed over 5 m) - the world's roads cross their streams on the
// ground (the hydrology's carve beats the road's grade: 2-8 fords a road on the analytic world)
function vehProfile(path, world) {
  if (path.kv || !world || typeof world.terrainH !== 'function') return path.kv || null;
  const P = path.pts, n = P.length, y = new Float64Array(n), kv = new Float64Array(n);
  for (let j = 0; j < n; j++) y[j] = world.terrainH(P[j].x, P[j].z);
  const h = 2;   // the second difference over +-2 samples (~2 m), the bumps of a metre smoothed out
  for (let j = h; j < n - h; j++) {
    const d1 = P[j].s - P[j - h].s, d2 = P[j + h].s - P[j].s;
    kv[j] = d1 > 0 && d2 > 0 ? 2 * ((y[j + h] - y[j]) / d2 - (y[j] - y[j - h]) / d1) / (d1 + d2) : 0;
  }
  return (path.kv = kv);
}
function vehSpeedTarget(path, loc, uT, tune) {
  const P = path.pts, vC = tune.vCruise, aDec = tune.aDec ?? 1.6, aV = tune.aVert ?? 2.0, KV = path.kv;
  // aLat: the side acceleration held in a bend. aLatWide (absent = aLat everywhere): the open road's, from a 60 m radius up;
  // under 30 m (the town's corners, the junctions) aLat as ever, between the two a straight blend on the curvature
  const aT = tune.aLat ?? 2.2, aW = tune.aLatWide ?? aT, aLatAt = k => aT + (aW - aT) * Math.max(0, Math.min(1, (1 / 30 - k) * 60));
  // (the deceleration of the profile that binds is fed forward: `a`, so the pedals do not lag a braking curve)
  let v2 = vC * vC, a = 0;
  const look = uT * uT / (2 * aDec) + 15;
  for (let j = loc.i; j < P.length && P[j].s - loc.s < look; j++) {
    const k = Math.abs(P[j].kap), kz = KV ? Math.abs(KV[j]) : 0, lim = Math.min(k > 1e-5 ? aLatAt(k) / k : Infinity, kz > 1e-4 ? aV / kz : Infinity);
    if (lim < Infinity) {
      const c = lim + 2 * aDec * Math.max(0, P[j].s - loc.s);
      if (c < v2) { v2 = c; a = P[j].s > loc.s + 0.5 ? -aDec : 0; }
    }
  }
  if (path.sStop != null) {
    const aS = tune.aStop ?? aDec, pad = tune.stopPad ?? 0.05;
    const c = 2 * aS * Math.max(0, loc.sRem - pad);
    if (c < v2) { v2 = c; a = -aS; }
    if (loc.sRem < pad) { v2 = 0; a = -aS; }
  }
  return { v: Math.sqrt(Math.max(0, v2)), a: uT > 0.05 ? a : 0 };
}
// THE PEDALS: an acceleration asked (a P + I on the speed error), the force it needs with the grade, the rolling
// and the air fed forward, then the throttle (the gear's force available) or the brake
function vehPedals(car, dir, uT, vT, Sx, dt, tune, aRef) {
  const def = car.def, m = def.mass, A = car.axes();
  const err = vT - uT;
  // stopping: the last of the speed is braked out firmly, and held
  if (vT < 0.02 && uT < 0.6) { Sx.I = 0; return { thr: 0, brake: 1 }; }
  Sx.I = vdClamp((Sx.I || 0) + (tune.ki ?? 0.25) * err * dt, -0.6, 0.6);
  const aDes = vdClamp((tune.kp ?? 0.9) * err + Sx.I + (aRef || 0), -(tune.aBrake ?? 4.0), tune.aMax ?? 2.5);
  const grade = dir * A.fwd[1];   // + uphill along the travel
  const Fneed = m * aDes + m * 9.81 * grade + 0.015 * m * 9.81 + 0.5 * 1.225 * def.aero.CdA * uT * uT;
  const D = def.drive;
  const Favail = dir > 0 ? Math.min(D.F0, D.P / Math.max(0.5, uT)) : D.Frev * Math.max(0.05, 1 - uT / D.vRev);
  if (Fneed >= 0) return { thr: vdClamp(Fneed / Favail, 0, 1), brake: 0 };
  return { thr: 0, brake: vdClamp(-Fneed / def.brake.F, 0, 1) };
}

// ---- THE U-TURN at a roadside apron (or on a road wide enough) ----
// site (local frame): { x, z, hdg: the arrival direction at the apron's centre (world), hw: the road's half width,
//   side: +1 the apron on the +atan2 side (right of the arrival), -1 left, a0, a1: its extent along the road from
//   the centre (a0 < 0 < a1), depth: from the road's edge, back, ahead: the straight road behind / ahead of the
//   centre the manoeuvre may use, xNow: where the vehicle's reference point is (local X; the start is ahead of it) }
// Three families, all ending on the road's centreline facing back:
//   'back-in'      stop past the apron's middle, reverse into it, drive out turning the other way (the short rear
//                  goes in - but the long front swings over the far edge: a wide road's)
//   'nose-in'      drive into the apron, reverse out steering away (two moves; the narrow road's)
//   'three-point'  forward toward the apron, reverse across the road, forward away (a road nearly a circle wide)
// The candidates are swept (the body's footprint at 0.2 m of travel) against the corridor shrunk by a margin;
// the shortest feasible wins, the widest margin first. Returns { family, start (local X), prims, len, margin } or null.
function vehUturnPlan(def, site, opts) {
  opts = opts || {};
  const F = def.foot, Rm = def.rMin, sg = site.side >= 0 ? 1 : -1, hw = site.hw;
  const xMin = -(site.back ?? 40), xMax = site.ahead ?? 40, xNow = site.xNow ?? -Infinity;
  const inside = (X, Z, mg) => {
    if (X < xMin + mg || X > xMax - mg) return false;
    if (site.inside) return site.inside(X, Z, mg);   // (TOW-LAUNCH: a corridor of its own - a junction's road bands)
    if (Math.abs(Z) <= hw - mg) return true;
    const zs = sg * Z;
    return X >= site.a0 + mg && X <= site.a1 - mg && zs >= 0 && zs <= hw + site.depth - mg;
  };
  // the footprint's check points, from the reference point (front, rear, sides every ~0.6 m)
  const FP = [];
  for (let a = -F.rear; a <= F.front + 1e-6; a += (F.front + F.rear) / 8) { FP.push([a, F.half]); FP.push([a, -F.half]); }
  FP.push([F.front, 0]); FP.push([-F.rear, 0]);
  // (TOW-LAUNCH) A CORRIDOR WITH A CLEARANCE (site.clear: a junction's road bands, the hard ground - vehClearGrid): ONE
  // sweep per candidate at the narrowest margin, the clearance it kept recorded, the margins' preference (the widest
  // first) applied to that number - the three passes of the apron's search cost 3.5 s where no turn fits. Coarser steps
  // (0.4 m of travel, the start every 1 m): the corridor is a 0.2 m grid. An apron site keeps the search it had
  const FAST = typeof site.clear === 'function', MGS = [0.4, 0.25, 0.12];
  let mc = Infinity;
  const clr = (X, Z) => Math.min(site.clear(X, Z), X - xMin, xMax - X);
  const sweep = (X0, prims, mg) => {
    let x = X0, z = 0, h = 0;
    mc = Infinity;
    const ok = FAST
      ? () => { const c = Math.cos(h), s = Math.sin(h); for (const [a, b] of FP) { const v = clr(x + c * a - s * b, z + s * a + c * b); if (v < mg) return false; if (v < mc) mc = v; } return true; }
      : () => { const c = Math.cos(h), s = Math.sin(h); for (const [a, b] of FP) if (!inside(x + c * a - s * b, z + s * a + c * b, mg)) return false; return true; };
    if (!ok()) return null;
    const st = FAST ? 0.4 : 0.2;
    for (const p of prims) {
      const k = Math.max(1, Math.ceil(p.len / st)), d = p.len / k;
      for (let j = 0; j < k; j++) {
        const hm = h + 0.5 * p.kb * p.dir * d;
        x += Math.cos(hm) * p.dir * d; z += Math.sin(hm) * p.dir * d; h += p.kb * p.dir * d;
        if (!ok()) return null;
      }
    }
    return { x, z, h };
  };
  const Rs = [1.15, 1.3, 1.5, 1.8].map(k => k * Rm), R3max = 60;
  const best = { cost: Infinity, plan: null };
  const consider = (family, X0, prims, mg) => {
    const len = prims.reduce((s, p) => s + p.len, 0), nRev = prims.filter((p, i) => i && p.dir !== prims[i - 1].dir).length;
    const cost = len + 6 * nRev + 0.05 * Math.abs(X0 - Math.max(xNow, site.a0));
    if (FAST) {
      if (tiers[0] && cost >= tiers[0].cost) return;
      const e = sweep(X0, prims, mg);
      if (!e || Math.abs(e.z) > 0.3 || Math.abs(vdWrap(e.h - Math.PI)) > 0.05) return;
      const t = mc >= MGS[0] ? 0 : mc >= MGS[1] ? 1 : 2;
      if (!tiers[t] || cost < tiers[t].cost) tiers[t] = { cost, plan: { family, start: X0, prims, len, margin: MGS[t], clear: +mc.toFixed(3), end: e } };
      return;
    }
    if (cost >= best.cost) return;
    const e = sweep(X0, prims, mg);
    if (!e || Math.abs(e.z) > 0.3 || Math.abs(vdWrap(e.h - Math.PI)) > 0.05) return;
    best.cost = cost; best.plan = { family, start: X0, prims, len, margin: mg, end: e };
  };
  const deg = Math.PI / 180;
  const tiers = [null, null, null];
  for (const mg of FAST ? [MGS[2]] : (opts.margins || MGS)) {
    best.cost = Infinity; best.plan = null;
    for (let X0 = Math.max(xNow, site.a0 - 6); X0 <= site.a1 + 14; X0 += FAST ? 1.0 : 0.5) {
      // BACK-IN: reverse (steer toward the apron) by th1, straight back L2, forward out (steer away) to face back
      for (const R1 of Rs) for (let th = 50; th <= 120; th += 5) for (const L2 of [0, 0.5, 1, 1.5, 2, 3, 4]) {
        const t1 = th * deg;
        // the reference point after the reverse arc and the straight, in the apron's side's frame
        const Z2 = R1 * (1 - Math.cos(t1)) + L2 * Math.sin(t1);
        const R3 = Z2 / (1 + Math.cos(t1));
        if (!(R3 >= Rs[0] - 1e-9 && R3 <= R3max)) continue;
        const prims = [{ dir: -1, kb: sg / R1, len: R1 * t1 }];
        if (L2 > 0) prims.push({ dir: -1, kb: 0, len: L2 });
        prims.push({ dir: 1, kb: -sg / R3, len: R3 * (Math.PI - t1) });
        consider('back-in', X0, prims, mg);
      }
      // NOSE-IN, TWO MOVES: forward into the apron by th1 (+ L1 straight in), reverse out steering away to face back -
      // the front goes in first, so the far edge sees only the short rear's swing (back-in swings the long front
      // over it: 0.4 m past a 3 m road's edge for this pickup, at any radius)
      for (const R1 of Rs) for (let th = 50; th <= 120; th += 5) for (const L1 of [0, 0.5, 1, 1.5, 2, 3, 4]) {
        const t1 = th * deg;
        const Z1 = R1 * (1 - Math.cos(t1)) + L1 * Math.sin(t1);
        const R2 = Z1 / (1 + Math.cos(t1));
        if (!(R2 >= Rs[0] - 1e-9 && R2 <= R3max)) continue;
        const prims = [{ dir: 1, kb: sg / R1, len: R1 * t1 }];
        if (L1 > 0) prims.push({ dir: 1, kb: 0, len: L1 });
        prims.push({ dir: -1, kb: -sg / R2, len: R2 * (Math.PI - t1) });
        consider('nose-in', X0, prims, mg);
      }
      // THE THREE-POINT TURN: forward toward the apron by th1, reverse steering away by th2 (the rear across the
      // road), forward to face back. Z (the apron's side +): a right-steer arc moves it by R (cos h0 - cos h1), a
      // left-steer one by R (cos h1 - cos h0), h the heading turned toward the apron
      for (const R1 of Rs) for (let th = 30; th <= 110; th += 5) for (const R2 of Rs.slice(0, 3)) for (let th2 = 30; th + th2 <= 170; th2 += 10) {
        const t1 = th * deg, ps = t1 + (th2 * deg);
        const Z2 = R1 * (1 - Math.cos(t1)) + R2 * (Math.cos(ps) - Math.cos(t1));
        const R3 = -Z2 / (1 + Math.cos(ps));
        if (!(R3 >= Rs[0] - 1e-9 && R3 <= R3max)) continue;
        const prims = [{ dir: 1, kb: sg / R1, len: R1 * t1 }, { dir: -1, kb: -sg / R2, len: R2 * (ps - t1) }, { dir: 1, kb: sg / R3, len: R3 * (Math.PI - ps) }];
        consider('three-point', X0, prims, mg);
      }
    }
    if (best.plan) return best.plan;
  }
  if (FAST) { const T = tiers[0] || tiers[1] || tiers[2]; return T ? T.plan : null; }
  return null;
}
// a site's local pose -> the world
function vehSiteToWorld(site, X, Z, h) {
  const c = Math.cos(site.hdg), s = Math.sin(site.hdg);
  return { x: site.x + c * X - s * Z, z: site.z + s * X + c * Z, hdg: vdWrap(site.hdg + (h || 0)) };
}

// ---- THE OTHER TRAFFIC (WS-533, the user 22 Dec: "there is no awareness of other AI traffic") ----
// vehTrafficCap(def, path, loc, uT, others, o): the speed the traffic allows on the path ahead. others: [{ x, z, hx, hz
// (the way it drives, a unit vector), v (m/s), L, W (its length and width, m) }] in the world frame. o: { aDec, single (the
// road under the vehicle is single-track), jn (the junctions on the path: [{ s, x, z }]), yieldOff (the yield is waived) }.
//  - THE ONE AHEAD: a vehicle in the path's corridor ahead (its centre within the two half-widths and 0.4 m of the line) - the
//    van keeps 2 s + 6 m behind it (v = vLead + (gap - (6 + 2 vLead)) / 2), never more than it can stop for 3 m short of it;
//    one coming the other way in the corridor is a stopped one (it does not see the van). One coming the other way more
//    than three quarters of the two half-widths to the left is in its own lane (or squeezing past on a single-track road): not
//    in the corridor
//  - MEETING ON A SINGLE-TRACK ROAD (one coming within 60 m): 4 m/s at most, and `bias` 0.9 m to the right (the driver steers
//    for it): the two squeeze past as on a farm lane
//  - THE JUNCTION AHEAD (within 40 m): a vehicle that will reach it within 3.5 s from another way (not one driving the van's
//    way) - the van stops at its stop line (its nose 5 m short); past the stop line it is committed and goes on
// returns { v, why: 'follow' | 'stop' | 'meet' | 'yield' | null, gap, bias }
const VT_S0 = 6, VT_TH = 2, VT_STOP = 3, VT_LOOK = 40, VT_YIELD_T = 3, VT_STOPLINE = 5, VT_AYIELD = 3;
function vehTrafficCap(def, path, loc, uT, others, o) {
  o = o || {};
  const P = path.pts, aDec = o.aDec ?? 1.6, half = def.foot.half, front = def.foot.front;
  const out = { v: Infinity, why: null, gap: Infinity, bias: 0 };
  if (!others || !others.length || P.length < 2) return out;
  const look = Math.max(VT_LOOK, uT * uT / (2 * aDec) + 30), me = P[loc.i];
  // the samples ahead (every second one: the path is sampled at 1 m), the corridor's line
  const ahead = []; for (let j = loc.i; j < P.length && P[j].s - loc.s < look; j += 2) ahead.push(P[j]);
  let lead = null, meet = false, meetLat = 0;
  const bias = o.bias || 0;
  for (const O of others) {
    if (Math.abs(O.x - me.x) > look + 10 || Math.abs(O.z - me.z) > look + 10) continue;
    let bj = null, bd = Infinity;
    for (const q of ahead) { const d = (O.x - q.x) * (O.x - q.x) + (O.z - q.z) * (O.z - q.z); if (d < bd) { bd = d; bj = q; } }
    if (!bj) continue;
    const tx = Math.cos(bj.hdg), tz = Math.sin(bj.hdg);
    const lat = (O.x - bj.x) * -tz + (O.z - bj.z) * tx;           // + to the right of the path
    const along = (O.x - bj.x) * tx + (O.z - bj.z) * tz, sO = bj.s + along;
    const c = (O.hx || 0) * tx + (O.hz || 0) * tz, clear = half + (O.W || 1.8) / 2;
    if (sO - loc.s <= 0) continue;                                // beside or behind the van's reference point
    if (c < -0.5 && sO - loc.s < 60) { meet = true; meetLat = Math.min(meetLat, lat); }
    // (single-track: the van squeezed right by `bias` - a car coming the other way is in the way only if the bodies still overlap)
    if (o.single && c < -0.5) { if (Math.abs(lat - bias) > clear) continue; }
    else {
      // (the van's own line: `bias` off the path - 0 in its lane, the other lane while it overtakes)
      if (Math.abs(lat - bias) > clear + 0.4) continue;
      if (c < -0.5 && lat - bias < -0.75 * clear) continue;       // coming the other way in its own lane
    }
    const gap = sO - loc.s - front - (O.L || 4.5) / 2;
    if (o.passing && c > 0.5 && gap > 4 && lat - bias > 0.5) continue;   // (WS-533b: the one being overtaken, to the right of the van's line - not followed while 4 m clear of its tail)
    if (o.passing && c < -0.5 && gap > 3 * ((o.u || 0) + (O.v || 0))) continue;   // (overtaking: the pass's own law handles one coming; the brake only 3 s from it)
    if (!lead || gap < lead.gap) lead = { gap, v: c > 0.5 ? Math.max(0, (O.v || 0) * c) : 0, s: sO, L: O.L || 4.5, same: c > 0.5, O };
  }
  const cap = (v, why) => { v = Math.max(0, v); if (v < out.v) { out.v = v; out.why = why; } };
  if (lead) {
    out.gap = lead.gap; out.lead = lead;
    cap(Math.min(lead.v + (lead.gap - (VT_S0 + VT_TH * lead.v)) / VT_TH, Math.sqrt(lead.v * lead.v + 2 * aDec * Math.max(0, lead.gap - VT_STOP))), lead.v > 0.3 ? 'follow' : 'stop');
  }
  // the squeeze: far enough right that the two bodies clear by 0.25 m (onto the verge: a 3.6 m lane holds no two vehicles), 1.4 m at most
  if (o.single && meet) { cap(4, 'meet'); out.bias = Math.max(0.5, Math.min(1.4, half + 0.9 + 0.25 + meetLat)); }
  // the junction ahead: seen as far off as the van needs to stop for it (3 m/s/s); a vehicle from another way that reaches it
  // before the van is through (its time there < the van's + 3 s) - the van stops at its line. Traffic along the van's own road
  // (either way) is no conflict; a van that can no longer stop short of the line (at twice that braking) is committed and goes on
  const lookJ = Math.max(VT_LOOK, uT * uT / (2 * VT_AYIELD) + 25);
  if (o.jn && !o.yieldOff) for (const J of o.jn) {
    const dJ = J.s - loc.s; if (dJ < -2) continue; if (dJ > lookJ) break;
    const stopAt = dJ - front - VT_STOPLINE; if (stopAt < 0 || uT * uT > 2 * 2 * VT_AYIELD * stopAt + 1) break;   // committed (it could not stop short even braking twice as hard)
    const tV = dJ / Math.max(uT, 3), jh = P[Math.min(P.length - 1, loc.i + Math.max(0, Math.round(dJ - 8)))].hdg, tx = Math.cos(jh), tz = Math.sin(jh);
    for (const O of others) {
      const dx = J.x - O.x, dz = J.z - O.z, dO = Math.hypot(dx, dz); if (dO > 200 || dO < 1) continue;
      if (Math.abs((O.hx || 0) * tx + (O.hz || 0) * tz) > 0.7) continue;   // along the van's road, either way: no conflict
      const vc = (O.v || 0) * ((O.hx || 0) * dx + (O.hz || 0) * dz) / dO; if (vc < 1) continue;   // not coming to it
      if ((dO - 4) / vc > tV + VT_YIELD_T) continue;
      cap(Math.sqrt(2 * VT_AYIELD * Math.max(0, stopAt)), 'yield'); break;
    }
    break;   // the nearest junction only
  }
  return out;
}

// (WS-533b, the user 23 Dec: "The car should attempt overtaking when blocked or slowed down too much by another vehicle,
// it's more fun") IS THE WAY CLEAR TO OVERTAKE `lead` (vehTrafficCap's, a vehicle driving the van's way)? The pass planned:
// the van gathers speed at VP_ACC up to vPass (its own target, at least the lead's + VP_DV) until its tail is VP_BACK past
// the lead's nose - d metres of road in t seconds. Clear = the leg goes on past d + VP_MARGIN, no junction and no bend
// tighter than VP_R on that stretch, the road two-way all along it (o.twoWay(x, z)), and nothing coming the other way that
// could reach the stretch before the van is back in its lane: one d + its speed x t + VP_MARGIN ahead is too near.
// returns { ok, why: null | 'slow' | 'end' | 'junction' | 'bend' | 'narrow' | 'oncoming', d, t }
const VP_HELD_T = 3, VP_DV = 3, VP_ACC = 1.5, VP_BACK = 8, VP_MARGIN = 40, VP_R = 150, VP_LOOK = 600;
function vehPassClear(def, path, loc, u, lead, others, o) {
  o = o || {};
  const P = path.pts, vL = lead.v, vP = Math.max(o.vPass || 0, vL + VP_DV);
  const rel = Math.max(0, lead.gap) + (lead.L || 4.5) + def.foot.front + def.foot.rear + VP_BACK;
  let t = 0, x = 0, d = 0, v = Math.max(0, u);
  while (x < rel && t < 30) { v = Math.min(vP, v + VP_ACC * 0.1); x += (v - vL) * 0.1; d += v * 0.1; t += 0.1; }
  const R = why => ({ ok: !why, why: why || null, d, t });
  if (x < rel) return R('slow');
  const need = d + VP_MARGIN;
  if (P[P.length - 1].s - loc.s < need + 20) return R('end');
  if (o.jn) for (const J of o.jn) { const dJ = J.s - loc.s; if (dJ > -5 && dJ < need) return R('junction'); }
  for (let j = loc.i; j < P.length && P[j].s - loc.s < need; j++) {
    if (Math.abs(P[j].kap || 0) > 1 / VP_R) return R('bend');
    if (o.twoWay && (j - loc.i) % 20 === 0 && !o.twoWay(P[j].x, P[j].z)) return R('narrow');
  }
  // (the path is a window: one beyond its last sample is placed along that sample's heading - the stretch is straight)
  const ahead = []; for (let j = loc.i; j < P.length && P[j].s - loc.s < VP_LOOK; j += 4) ahead.push(P[j]);
  for (const O of others || []) {
    let bj = null, bd = Infinity;
    for (const q of ahead) { const dd = (O.x - q.x) * (O.x - q.x) + (O.z - q.z) * (O.z - q.z); if (dd < bd) { bd = dd; bj = q; } }
    if (!bj) continue;
    const tx = Math.cos(bj.hdg), tz = Math.sin(bj.hdg), c = (O.hx || 0) * tx + (O.hz || 0) * tz;
    if (c > -0.5) continue;                                       // not coming the other way
    if (Math.abs((O.x - bj.x) * -tz + (O.z - bj.z) * tx) > 12) continue;   // not on this road
    const sO = bj.s + (O.x - bj.x) * tx + (O.z - bj.z) * tz - loc.s;
    if (sO > 0 && sO < need + (O.v || 0) * t + VP_MARGIN) return R('oncoming');
  }
  return R(null);
}

// ---- THE ROAD GRAPH ----
// spec: { roads: [{ pts: [[x, z], ...], w: width m, r?: fillet m }], places: [{ id, road, s, kind: 'apron' | 'stop',
//   side?: +1 right of the road's DRAWN direction / -1, len?, depth? }] }  (futureDesigns/GROUND-VEHICLE-2026-10.md §5:
// the shape SCENERY-ED-2's road graph is asked to carry). Roads meet where their vertices coincide (0.5 m).
function vehRoadGraph(spec) {
  const nodes = [], edges = [], key = new Map(), places = {};
  const nodeAt = (x, z, extra) => {
    const k = Math.round(x * 2) + ',' + Math.round(z * 2);
    if (key.has(k) && !extra) return key.get(k);
    const id = nodes.length; nodes.push(Object.assign({ id, x, z, adj: [] }, extra || {})); if (!extra) key.set(k, id); return id;
  };
  spec.roads.forEach((rd, ri) => {
    // the road's vertices with its places inserted at their arc length
    const pl = (spec.places || []).filter(p => p.road === ri).sort((a, b) => a.s - b.s);
    const V = []; let s = 0, pi = 0;
    for (let i = 0; i < rd.pts.length; i++) {
      const p = rd.pts[i];
      if (i) {
        const q = rd.pts[i - 1], l = Math.hypot(p[0] - q[0], p[1] - q[1]);
        while (pi < pl.length && pl[pi].s < s + l) {
          const f = (pl[pi].s - s) / l, P = pl[pi], dx = (p[0] - q[0]) / l, dz = (p[1] - q[1]) / l;
          V.push({ x: q[0] + (p[0] - q[0]) * f, z: q[1] + (p[1] - q[1]) * f, place: P, dx, dz });
          pi++;
        }
        s += l;
      }
      V.push({ x: p[0], z: p[1] });
    }
    const sAt = new Map(); { let ss = 0, pv = null; for (const v of V) { if (pv) ss += Math.hypot(v.x - pv.x, v.z - pv.z); sAt.set(v, ss); pv = v; } }
    let prev = -1;
    for (const v of V) {
      const id = v.place ? nodeAt(v.x, v.z, { place: v.place.id }) : nodeAt(v.x, v.z);
      if (v.place) places[v.place.id] = Object.assign({ ahead: vdStraight(rd.pts, v, 1), back: vdStraight(rd.pts, v, -1) }, v.place,
                                                      { node: id, x: v.x, z: v.z, dx: v.dx, dz: v.dz, w: rd.w || 4 });
      if (prev >= 0 && prev !== id) {
        const e = edges.length, l = Math.hypot(nodes[id].x - nodes[prev].x, nodes[id].z - nodes[prev].z);
        // (TOW-LAUNCH: a stretch the road marks `closed` - too steep to drive, vehicle_island.js - is no way for the router)
        const sm = sAt.get(v) - l / 2, closed = !!(rd.closed && rd.closed.some(c => sm >= c[0] - 1 && sm <= c[1] + 1));
        edges.push(Object.assign({ a: prev, b: id, len: l, road: ri, w: rd.w || 4, r: rd.r }, closed ? { closed: true } : {}));
        nodes[prev].adj.push(e); nodes[id].adj.push(e);
      }
      prev = id;
    }
  });
  // (TOW-LAUNCH) THE JUNCTIONS: where three roads or more meet - a place a vehicle may U-turn (a side street), as an apron;
  // and THE ROADS' ENDS (a dead end, often on an apron, a yard, an airfield's pavement - vehClearGrid reads the hard ground)
  const turns = {};
  for (const n of nodes) if (n.adj.length === 1 && n.place == null) turns['end' + n.id] = { id: 'end' + n.id, kind: 'end', node: n.id, x: n.x, z: n.z, name: 'the end of the road' };
  for (const n of nodes) if (n.adj.length >= 3 && n.place == null) {
    // WS-232 (the user 6 Dec: "none should remain unnamed"; * World: invent no names): a road's OWN name only - its ids
    // (r.road / r.id: "r39", "taxi:HOME:0", "rwy:w3") were printed here; a junction of unnamed roads is "the junction"
    const rs = []; for (const e of n.adj) { const r = spec.roads[edges[e].road], nm = r && typeof r.name === 'string' && r.name.trim() ? r.name.trim() : null; if (nm && rs.indexOf(nm) < 0) rs.push(nm); }
    turns['jn' + n.id] = { id: 'jn' + n.id, kind: 'junction', node: n.id, x: n.x, z: n.z, name: rs.length ? 'the junction (' + rs.join(' / ') + ')' : 'the junction' };
  }
  return { nodes, edges, places, turns, spec };
}
// from node a toward its neighbour b, along the road (through the vertices where only one road goes on) until `dist`
// metres: the point reached
function vehWalk(G, a, b, dist) {
  let prev = a, cur = b, acc = Math.hypot(G.nodes[b].x - G.nodes[a].x, G.nodes[b].z - G.nodes[a].z);
  while (acc < dist && G.nodes[cur].adj.length === 2) {
    let nx = -1; for (const e of G.nodes[cur].adj) { const E = G.edges[e], o = E.a === cur ? E.b : E.a; if (o !== prev) nx = o; }
    if (nx < 0) break;
    acc += Math.hypot(G.nodes[nx].x - G.nodes[cur].x, G.nodes[nx].z - G.nodes[cur].z); prev = cur; cur = nx;
  }
  return [G.nodes[cur].x, G.nodes[cur].z];
}
// THE ROADS' BANDS ROUND A POINT (TOW-LAUNCH): the clearance (metres inside the nearest road's edge, the road's half
// width minus the distance to its centreline; negative off every road) on a 0.2 m grid R metres round (cx, cz). The
// corridor of a U-turn at a junction: the vehicle's footprint, grown by the planner's margin, must stay on the roads
function vehClearGrid(G, cx, cz, R, world) {
  const res = 0.2, n = Math.ceil(2 * R / res), x0 = cx - R, z0 = cz - R, g = new Float32Array(n * n).fill(-9);
  for (const E of G.edges) {
    const A = G.nodes[E.a], B = G.nodes[E.b];
    if (Math.abs(A.x - cx) > R + 20 || Math.abs(A.z - cz) > R + 20) continue;
    const hw = (E.w || 4) / 2, dx = B.x - A.x, dz = B.z - A.z, l2 = dx * dx + dz * dz || 1e-12;
    const i0 = Math.max(0, Math.floor((Math.min(A.x, B.x) - hw - x0) / res)), i1 = Math.min(n - 1, Math.ceil((Math.max(A.x, B.x) + hw - x0) / res));
    const j0 = Math.max(0, Math.floor((Math.min(A.z, B.z) - hw - z0) / res)), j1 = Math.min(n - 1, Math.ceil((Math.max(A.z, B.z) + hw - z0) / res));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = x0 + (i + 0.5) * res, pz = z0 + (j + 0.5) * res;
      let f = ((px - A.x) * dx + (pz - A.z) * dz) / l2; f = f < 0 ? 0 : f > 1 ? 1 : f;
      const v = hw - Math.hypot(A.x + dx * f - px, A.z + dz * f - pz), k = j * n + i;
      if (v > g[k]) g[k] = v;
    }
  }
  // THE HARD GROUND (world.surface PAVED / GRAVEL: an airfield's apron, a parking lot, a drawn roadside apron): sampled
  // at 1 m, its clearance the distance to the nearest sample that is not hard (a two-pass chamfer), less half a sample
  if (world && typeof world.surface === 'function') {
    const hs = 1, m = Math.ceil(2 * R / hs) + 1, d = new Float32Array(m * m);
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const sc = world.surface(x0 + i * hs, z0 + j * hs); d[j * m + i] = (sc === 5 || sc === 6) ? 1e6 : 0; }
    const a = hs, b = hs * Math.SQRT2, D = (k, v) => { if (v < d[k]) d[k] = v; };
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const k = j * m + i; if (!d[k]) continue;
      if (i > 0) D(k, d[k - 1] + a); if (j > 0) D(k, d[k - m] + a); if (i > 0 && j > 0) D(k, d[k - m - 1] + b); if (i < m - 1 && j > 0) D(k, d[k - m + 1] + b); }
    for (let j = m - 1; j >= 0; j--) for (let i = m - 1; i >= 0; i--) { const k = j * m + i; if (!d[k]) continue;
      if (i < m - 1) D(k, d[k + 1] + a); if (j < m - 1) D(k, d[k + m] + a); if (i < m - 1 && j < m - 1) D(k, d[k + m + 1] + b); if (i > 0 && j < m - 1) D(k, d[k + m - 1] + b); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const fi = Math.round(((i + 0.5) * res) / hs), fj = Math.round(((j + 0.5) * res) / hs);
      if (fi < 0 || fj < 0 || fi >= m || fj >= m) continue;
      const v = d[fj * m + fi] - hs / 2, k = j * n + i;
      if (v > g[k]) g[k] = Math.min(v, 30);
    }
  }
  return { at: (x, z) => { const i = Math.floor((x - x0) / res), j = Math.floor((z - z0) / res); return i < 0 || j < 0 || i >= n || j >= n ? -9 : g[j * n + i]; }, n, res };
}
// how far the road runs STRAIGHT from a point on it (within 0.3 m of its tangent), along its drawn direction (sg +1)
// or against it: the stretch a U-turn may use (the planner's corridor is that straight road and the apron)
function vdStraight(pts, v, sg) {
  const tx = v.dx * sg, tz = v.dz * sg;
  let best = 0;
  const order = sg > 0 ? pts.map((p, i) => i) : pts.map((p, i) => pts.length - 1 - i);
  let prevA = 0, prevD = 0;
  for (const i of order) {
    const p = pts[i], a = (p[0] - v.x) * tx + (p[1] - v.z) * tz;
    if (a <= 1e-6) continue;
    const d = Math.abs((p[0] - v.x) * tz - (p[1] - v.z) * tx);
    if (d > 0.3) return prevA + (a - prevA) * (0.3 - prevD) / Math.max(1e-6, d - prevD);
    prevA = a; prevD = d; best = a;
  }
  return best;
}
// Dijkstra from a node, an edge blocked (the one the vehicle stands on: no U-turn on the road itself)
function vehDijkstra(G, src, blocked) {
  const N = G.nodes.length, dist = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), done = new Uint8Array(N);
  dist[src] = 0;
  // (TOW-LAUNCH: a binary heap - the island's roads are ~20 000 vertices, every one a node; the O(N^2) scan of the
  // spike's few-thousand-vertex roads took seconds there. The same distances; a tie between two equal paths is the
  // only thing that can differ, and a road graph's lengths are irrational sums)
  const HK = [], HV = [];
  const push = (k, v) => { let i = HK.length; HK.push(k); HV.push(v); while (i > 0) { const p = (i - 1) >> 1; if (HK[p] <= HK[i]) break; [HK[p], HK[i]] = [HK[i], HK[p]]; [HV[p], HV[i]] = [HV[i], HV[p]]; i = p; } };
  const pop = () => { const v = HV[0], lk = HK.pop(), lv = HV.pop(); if (HK.length) { HK[0] = lk; HV[0] = lv; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < HK.length && HK[l] < HK[m]) m = l; if (r < HK.length && HK[r] < HK[m]) m = r; if (m === i) break; [HK[m], HK[i]] = [HK[i], HK[m]]; [HV[m], HV[i]] = [HV[i], HV[m]]; i = m; } } return v; };
  push(0, src);
  while (HK.length) {
    const u = pop();
    if (done[u]) continue;
    done[u] = 1;
    const du = dist[u];
    for (const e of G.nodes[u].adj) {
      if (blocked && blocked.has(e)) continue;
      const E = G.edges[e]; if (E.closed) continue;
      const v = E.a === u ? E.b : E.a, d = du + E.len;
      if (d < dist[v]) { dist[v] = d; prev[v] = u; push(d, v); }
    }
  }
  return { dist, prev };
}
const vdPathTo = (D, n) => { const out = []; for (let k = n; k >= 0; k = D.prev[k]) out.unshift(k); return out; };
// where a pose is on the graph: the nearest edge, the node ahead along the heading, the one behind
function vehGraphLocate(G, x, z, hdg) {
  let best = null;
  for (let e = 0; e < G.edges.length; e++) {
    const E = G.edges[e], A = G.nodes[E.a], B = G.nodes[E.b], dx = B.x - A.x, dz = B.z - A.z, l2 = dx * dx + dz * dz || 1e-12;
    let f = ((x - A.x) * dx + (z - A.z) * dz) / l2; f = vdClamp(f, 0, 1);
    const d = Math.hypot(A.x + dx * f - x, A.z + dz * f - z);
    if (!best || d < best.d) best = { e, f, d };
  }
  const E = G.edges[best.e], A = G.nodes[E.a], B = G.nodes[E.b];
  const fwd = Math.cos(hdg) * (B.x - A.x) + Math.sin(hdg) * (B.z - A.z) >= 0;
  const ahead = fwd ? E.b : E.a, behind = fwd ? E.a : E.b;
  const N = G.nodes[ahead];
  return { e: best.e, d: best.d, ahead, behind, dAhead: Math.hypot(N.x - x, N.z - z) };
}

// (TOW-LAUNCH) WHICH WAY TO STAND: of a heading on the road and its reverse, the one whose straight-on route to the place
// is shorter - a vehicle placed to set off faces its destination, so a trip needs no U-turn (one is for a new To behind)
function vehFaceToward(G, x, z, hdg, to) {
  const P = G.places[to]; if (!P) return hdg;
  const cost = h => { const L = vehGraphLocate(G, x, z, h); if (L.ahead === P.node) return L.dAhead; const D = vehDijkstra(G, L.ahead, new Set([L.e])); return L.dAhead + D.dist[P.node]; };
  const a = cost(hdg), b = cost(vdWrap(hdg + Math.PI));
  return b < a ? vdWrap(hdg + Math.PI) : hdg;
}

// ---- THE DRIVER ----
// makeDriver(car, G, tune): the vehicle's autopilot on the road. tune: { vCruise, aLat, aDec, ... } (vehSpeedTarget,
// vehPedals, vehSteer's), man: the manoeuvre's own { v, L0, Lt, Lmin }
function makeDriver(car, G, tune) {
  tune = Object.assign({ vCruise: 20, aLat: 2.2, aDec: 1.6, aStop: 1.4 }, tune || {});
  const manT = Object.assign({ vCruise: 1.5, aDec: 0.8, aStop: 0.6, L0: 2.0, Lt: 0.6, Lmin: 2.0, Lmax: 4, tff: 0.2, stopPad: 0.03, kp: 1.2 }, tune.man || {});
  const def = car.def;
  // THE LANE (WS-531): tune.lane = the premises' lane rule (27_premises laneOff / laneFits, the AI traffic's own): the leg is
  // drawn that far to the RIGHT of the road's centreline, 0 on a road too narrow for two (single-track: the middle). Absent
  // (the tow, the trailer, the vehicle gate's test roads): the centreline, to the bit
  // (WS-533) tune.traffic(x, z, r): the other vehicles round a point ([{ x, z, hx, hz, v, L, W }], the premises renderer's
  // trafficNear); absent: no traffic read, the drive as before
  const trafficOf = typeof tune.traffic === 'function' ? tune.traffic : null;
  // the width of the road under a point (the nearest edge, on a 32 m grid of the edges built at the first ask)
  let EGRID = null;
  function roadWAt(x, z) {
    if (!EGRID) {
      EGRID = new Map();
      G.edges.forEach((E, ei) => { const A = G.nodes[E.a], B = G.nodes[E.b];
        for (let i = Math.floor((Math.min(A.x, B.x) - 8) / 32); i <= Math.floor((Math.max(A.x, B.x) + 8) / 32); i++)
          for (let j = Math.floor((Math.min(A.z, B.z) - 8) / 32); j <= Math.floor((Math.max(A.z, B.z) + 8) / 32); j++) { const k = i + ',' + j; let L = EGRID.get(k); if (!L) EGRID.set(k, L = []); L.push(ei); } });
    }
    let bw = null, bd = Infinity;
    for (const ei of (EGRID.get(Math.floor(x / 32) + ',' + Math.floor(z / 32)) || [])) {
      const E = G.edges[ei], A = G.nodes[E.a], B = G.nodes[E.b], dx = B.x - A.x, dz = B.z - A.z, l2 = dx * dx + dz * dz || 1e-12;
      const f = vdClamp(((x - A.x) * dx + (z - A.z) * dz) / l2, 0, 1), d = Math.hypot(A.x + dx * f - x, A.z + dz * f - z);
      if (d < bd) { bd = d; bw = E.w; }
    }
    return bw;
  }
  const laneOf = tune.lane ? (w => (tune.lane.laneFits(w, def.foot.half) ? tune.lane.laneOff(w) : 0)) : null;
  const passOn = !!(trafficOf && laneOf && tune.overtake !== false);   // (WS-533b: overtakes on a two-way road; tune.overtake false: never)
  const D = {
    phase: 'IDLE', to: null, plan: null, leg: null, path: null, i: 0, man: null, manI: 0, wait: 0, Sx: {},
    log: [], stats: { xtMax: 0, xtSq: 0, xtN: 0, manXt: 0, uturns: 0, windows: 0 }, queued: null,
  };
  const say = (what, msg) => D.log.push({ t: +car.st.t.toFixed(2), what, msg });
  const pose = () => { const p = car.refPoint(); return { x: p[0], z: p[2], hdg: car.heading() }; };
  const turnPlace = id => (G.turns && G.turns[id]) || G.places[id];
  const placeName = id => { const T = turnPlace(id); return (T && T.name) || id; };
  // (TOW-LAUNCH) A U-TURN AT A JUNCTION: the arrival direction off the road 12 m back, the side streets' sides (not the
  // one straight on), the corridor the roads' own bands round the junction (vehClearGrid) - the planner's three families
  // swept in it, each side street tried, the cheapest kept
  function junctionTurn(T, came) {
    const J = G.nodes[T.node];
    const back = vehWalk(G, T.node, came, 12);
    let ux = J.x - back[0], uz = J.z - back[1]; const ul = Math.hypot(ux, uz) || 1; ux /= ul; uz /= ul;
    const hdg = Math.atan2(uz, ux);
    let wArr = 4;
    for (const e of J.adj) { const E = G.edges[e]; if ((E.a === came || E.b === came)) wArr = E.w; }
    const sides = new Set();
    for (const e of J.adj) {
      const E = G.edges[e], o = E.a === T.node ? E.b : E.a; if (o === came) continue;
      const q = vehWalk(G, T.node, o, 12); let bx = q[0] - J.x, bz = q[1] - J.z; const bl = Math.hypot(bx, bz) || 1; bx /= bl; bz /= bl;
      if (ux * bx + uz * bz > 0.85) continue;   // straight on: no room to turn there
      sides.add(ux * bz - uz * bx >= 0 ? 1 : -1);
    }
    if (!sides.size) { sides.add(1); sides.add(-1); }   // a dead end: whichever side the hard ground is
    const grid = T.grid || (T.grid = vehClearGrid(G, J.x, J.z, 45, car.world));
    const c = Math.cos(hdg), sn = Math.sin(hdg);
    const p = pose(), xNow = (p.x - J.x) * ux + (p.z - J.z) * uz;
    let best = null;
    for (const side of sides) {
      const site = { x: J.x, z: J.z, hdg, hw: wArr / 2, side, a0: -12, a1: 12, depth: 20, back: 40, ahead: 40,
                     xNow: Math.max(xNow, -40 + def.foot.rear + 1),
                     clear: (X, Z) => grid.at(J.x + c * X - sn * Z, J.z + sn * X + c * Z) };
      const plan = vehUturnPlan(def, site);
      if (plan && (!best || plan.len + 6 * plan.prims.length < best.plan.len + 6 * best.plan.prims.length)) best = { site, plan };
    }
    return best;
  }
  // THE ROUTE FROM HERE to a place: straight on, or a U-turn at an apron ahead and back (the cheaper)
  // (TOW-LAUNCH: and at a JUNCTION - G.turns, vehRoadGraph's nodes where three roads or more meet: the vehicle backs into
  // the side street and turns, as a driver does where the road has no apron. Jolene's roads carry no roadside apron yet.
  // The route returns the cheapest and, `alts`, every U-turn it priced, cheapest first: plan() tries them in turn when a
  // manoeuvre does not fit, and falls back on the drive)
  function route(to) {
    const P = G.places[to]; if (!P) return null;
    const p = pose(), L = vehGraphLocate(G, p.x, p.z, p.hdg);
    const blk = new Set([L.e]);
    const Df = vehDijkstra(G, L.ahead, blk);
    let drive = null;
    // the place on the very edge ahead of the vehicle
    if (L.ahead === P.node || Df.dist[P.node] < Infinity) {
      const c = L.dAhead + Df.dist[P.node];
      drive = { kind: 'drive', cost: c, nodes: vdPathTo(Df, P.node) };
    }
    // U-turns: an apron (or a junction) reachable ahead (or the one the vehicle stands at), then back the way it came
    const cand = [];
    const sites = [];
    for (const id in G.places) if (G.places[id].kind === 'apron') sites.push([id, G.places[id], 0]);
    for (const id in (G.turns || {})) sites.push([id, G.turns[id], VD_JUNCTION_EXTRA]);
    for (const [id, A, extra] of sites) {
      let dA, nodesA, came;
      if (A.node === L.behind && Math.hypot(A.x - p.x, A.z - p.z) < 6) {
        // stopped just past it: the vehicle came from A's neighbour BEHIND it (the one most against its heading)
        dA = 0; nodesA = []; came = -1; let bd = Infinity;
        for (const e of G.nodes[A.node].adj) { const E = G.edges[e], o = E.a === A.node ? E.b : E.a, N = G.nodes[o];
          const d = (N.x - A.x) * Math.cos(p.hdg) + (N.z - A.z) * Math.sin(p.hdg); if (o !== L.ahead && d < bd) { bd = d; came = o; } }
        if (came < 0) continue;
      }
      else if (Df.dist[A.node] < Infinity) { dA = L.dAhead + Df.dist[A.node]; nodesA = vdPathTo(Df, A.node); came = nodesA.length > 1 ? nodesA[nodesA.length - 2] : L.behind; }
      else continue;
      cand.push({ id, A, dA: dA + extra, nodesA, came });
    }
    // the nearest few are priced back to the place (a Dijkstra each: an island has a hundred junctions)
    cand.sort((a, b) => a.dA - b.dA);
    const alts = [];
    for (const C of cand.slice(0, VD_TURN_CANDIDATES)) {
      if (drive && C.dA + VD_UTURN_COST >= drive.cost) break;
      // after the turn the vehicle heads back toward `came`: the edges on the far side of the turning place are blocked
      const back = new Set();
      for (const e of G.nodes[C.A.node].adj) { const E = G.edges[e], o = E.a === C.A.node ? E.b : E.a; if (o !== C.came) back.add(e); }
      const Db = vehDijkstra(G, C.A.node, back);
      if (!(Db.dist[P.node] < Infinity) && C.A.node !== P.node) continue;
      const c = C.dA + VD_UTURN_COST + Db.dist[P.node];
      if (!drive || c < drive.cost) alts.push({ kind: 'uturn', cost: c, nodes: C.nodesA, apron: C.id, came: C.came });
    }
    alts.sort((a, b) => a.cost - b.cost);
    if (alts.length) return Object.assign({}, alts[0], { alts: alts.slice(1), drive });
    return drive;
  }
  // the arrival direction at an apron, the site in its local frame, the manoeuvre planned there
  function uturnAt(apronId, came) {
    if (G.turns && G.turns[apronId]) return junctionTurn(G.turns[apronId], came);
    const A = G.places[apronId], C = G.nodes[came];
    // the arrival direction: from the node it came from (or the drawn direction's sign) toward the apron
    let ux = A.dx, uz = A.dz;
    if (C && (A.x - C.x) * ux + (A.z - C.z) * uz < 0) { ux = -ux; uz = -uz; }
    const hdg = Math.atan2(uz, ux);
    // the apron's side relative to the ARRIVAL (the place's side is relative to the road's drawn direction)
    const flip = ux * A.dx + uz * A.dz < 0;
    const side = (A.side >= 0 ? 1 : -1) * (flip ? -1 : 1);
    const p = pose();
    const xNow = (p.x - A.x) * ux + (p.z - A.z) * uz;
    const back = flip ? A.ahead : A.back, ahead = flip ? A.back : A.ahead;
    const site = { x: A.x, z: A.z, hdg, hw: A.w / 2, side, a0: -(A.len || 20) / 2, a1: (A.len || 20) / 2, depth: A.depth || 7,
                   back: Math.min(60, back), ahead: Math.min(60, ahead), xNow: Math.max(xNow, -Math.min(60, back) + def.foot.rear + 1) };
    const plan = vehUturnPlan(def, site);
    return plan ? { site, plan } : null;
  }
  // the road leg's node polyline from the vehicle, the first node a join's length ahead
  function legPoly(nodes, endPt, wEnd) {
    const p = pose(), poly = [[p.x, p.z]], wv = [null];   // (wv: each vertex's road width for the lane, null: on the centreline)
    let started = false;
    const fx = Math.cos(p.hdg), fz = Math.sin(p.hdg);
    for (let k = 0; k < nodes.length; k++) {
      const n = nodes[k], N = G.nodes[n], ahead = (N.x - p.x) * fx + (N.z - p.z) * fz;
      if (!started && (ahead < VD_JOIN || Math.hypot(N.x - p.x, N.z - p.z) < VD_JOIN)) continue;
      started = true; poly.push([N.x, N.z]);
      if (laneOf) wv.push(Math.min(edgeW(nodes[k - 1], n), k + 1 < nodes.length ? edgeW(n, nodes[k + 1]) : Infinity));
    }
    // THE LEAD-IN (CAR, 13 Nov: master's HOME-DERELICT moved HOME's stand onto a junction - the route leaves 67 deg off the
    // way the car stands, and from rest it swung 3.7 m wide joining it): when the leg's first run is well off the car's
    // heading, a point straight ahead first, as far as the corner's fillet needs (vehPath rounds it at 1.15 rMin), so the
    // path under the wheels begins the way the car points and turns onto the route on an arc it can drive. A small
    // misalignment (< 20 deg) or one a U-turn answers (> 120 deg) is left as before
    if (poly.length >= 2) {
      const q = poly[1], dx = q[0] - p.x, dz = q[1] - p.z, L = Math.hypot(dx, dz);
      const th = L > 1e-6 ? Math.acos(vdClamp((dx * fx + dz * fz) / L, -1, 1)) : 0;
      if (th > 20 * Math.PI / 180 && th < 120 * Math.PI / 180) {
        const lin = Math.min(15, 1.15 * def.rMin * Math.tan(th / 2) + 2);
        if (L > 2.5 * lin) { poly.splice(1, 0, [p.x + fx * lin, p.z + fz * lin]); if (laneOf) wv.splice(1, 0, wv[1]); }
      }
    }
    if (endPt) {
      // the end point lies on the last edge: drop the nodes past it along the leg
      while (poly.length > 1) {
        const a = poly[poly.length - 1], b = poly.length > 1 ? poly[poly.length - 2] : null;
        if (!b) break;
        const dx = a[0] - b[0], dz = a[1] - b[1], f = ((endPt[0] - b[0]) * dx + (endPt[1] - b[1]) * dz) / (dx * dx + dz * dz || 1);
        if (f < 1 && poly.length > 2) { poly.pop(); wv.pop(); continue; }
        break;
      }
      // (WS-541 zones: a car-park zone's stop can stand on the road a metre from the place it serves - the town hall's zc_mk_hall
      // at its own site - and a node that close before the end left a span of nothing: its normal and its turn read noise and
      // the stop came out of its lane, DRIVE-TRIP's LANE 1.15 m for 1.60. A last node within 2 m of the end is dropped)
      while (poly.length > 2 && Math.hypot(poly[poly.length - 1][0] - endPt[0], poly[poly.length - 1][1] - endPt[1]) < 2) { poly.pop(); wv.pop(); }
      poly.push(endPt); wv.push(wEnd != null ? wEnd : null);
    }
    return laneOf ? laneShift(poly, wv) : poly;
  }
  // the width of the road between two adjacent nodes (Infinity: none - the vertex takes the other side's)
  function edgeW(a, b) {
    if (a == null) { const p = pose(); return G.edges[vehGraphLocate(G, p.x, p.z, p.hdg).e].w; }
    for (const e of G.nodes[b].adj) { const E = G.edges[e]; if (E.a === a || E.b === a) return E.w; }
    return Infinity;
  }
  // (WS-531) THE LEG MOVED INTO THE LANE: each vertex but the first (where the vehicle stands) laneOf(its road) to the right of
  // the way it is driven, on the corner's bisector (a mitre, capped; a hairpin takes the way out's side). The offset changes
  // no faster than 1 m in VD_LANE_RAMP along the leg - onto the lane from where the vehicle stands, onto a single-track road,
  // and back to the centreline where the leg ends on it (a U-turn's start: the manoeuvre is planned on the road's middle)
  function laneShift(poly, wv) {
    const n = poly.length, o = new Float64Array(n), s = new Float64Array(n);
    for (let i = 1; i < n; i++) { s[i] = s[i - 1] + Math.hypot(poly[i][0] - poly[i - 1][0], poly[i][1] - poly[i - 1][1]); o[i] = wv[i] == null || !isFinite(wv[i]) ? 0 : laneOf(wv[i]); }
    o[0] = 0;
    // (a sharp turn - a junction's: from 45 deg the offset shrinks, none from 80 deg - the junction is driven through its middle:
    // shifted, a turn's corner put the body off the junction's outer corner (a left turn, DRIVE-TRIP's mk_sa17 x mk_sc37, 1.4 m)
    // or cut its inner one (a right turn); the road's own bends keep their lane)
    for (let i = 1; i + 1 < n; i++) {
      const ax = poly[i][0] - poly[i - 1][0], az = poly[i][1] - poly[i - 1][1], bx = poly[i + 1][0] - poly[i][0], bz = poly[i + 1][1] - poly[i][1];
      const la = Math.hypot(ax, az) || 1e-9, lb = Math.hypot(bx, bz) || 1e-9, cr = (ax * bz - az * bx) / (la * lb), dt = (ax * bx + az * bz) / (la * lb);
      const th = Math.abs(Math.atan2(cr, dt));
      if (th > 0.785) o[i] = o[i] * Math.max(0, (1.396 - th) / 0.611);
      // (a tight bend, under 40 m of radius over the two spans round the vertex: nearer the middle, down to 0.4 of the lane at 22 m - the
      // body yawed round it sweeps wider than its lane: DRIVE-TRIP's 5.6 m street by HOME, 0.72 m off)
      const Rb = th > 1e-4 ? (la + lb) / 2 / th : Infinity;
      if (Rb < 40) o[i] *= Math.max(0.4, Math.min(1, (Rb - 10) / 30));
    }
    for (let i = 1; i < n; i++) o[i] = Math.min(o[i], o[i - 1] + (s[i] - s[i - 1]) / (i === n - 1 ? VD_LANE_RAMP_END : VD_LANE_RAMP));
    for (let i = n - 2; i >= 1; i--) o[i] = Math.min(o[i], o[i + 1] + (s[i + 1] - s[i]) / VD_LANE_RAMP);
    const nrm = i => { const a = poly[i], b = poly[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
    const out = [poly[0].slice()];
    for (let i = 1; i < n; i++) {
      if (!o[i]) { out.push(poly[i].slice()); continue; }
      const na = nrm(i - 1), nb = i + 1 < n ? nrm(i) : na, c = 1 + na[0] * nb[0] + na[1] * nb[1];
      let bx, bz;
      if (c < 0.16) { bx = nb[0]; bz = nb[1]; }
      else { bx = (na[0] + nb[0]) / c; bz = (na[1] + nb[1]) / c; const m = Math.hypot(bx, bz); if (m > 2.5) { bx *= 2.5 / m; bz *= 2.5 / m; } }
      out.push([poly[i][0] + bx * o[i], poly[i][1] + bz * o[i]]);
    }
    return out;
  }
  // a road leg sampled in a WINDOW (VD_WIN ahead): the GP_MAXPTS fix. A re-plan starts the window at the vertex
  // BEFORE the segment the vehicle is on - the corners it shares with the window before are drawn the same, so the
  // path under the wheels does not move (a re-plan from the vehicle's own pose, with a join, stepped the heading
  // 36 deg in the middle of a corner: the first cut spun the pickup off the world's road 0)
  function windowPath(leg, x, z) {
    let j = 0;
    if (x != null) {
      let bd = Infinity;
      for (let k = 0; k < leg.poly.length - 1; k++) {
        const a = leg.poly[k], b = leg.poly[k + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1e-12;
        const f = vdClamp(((x - a[0]) * dx + (z - a[1]) * dz) / l2, 0, 1), d = Math.hypot(a[0] + dx * f - x, a[1] + dz * f - z);
        if (d < bd) { bd = d; j = k; }
      }
      j = Math.max(0, j - 1);
      leg.poly = leg.poly.slice(j); j = 0;
    }
    const out = [leg.poly[j]];
    let s = 0, k = j + 1;
    for (; k < leg.poly.length; k++) {
      const a = leg.poly[k - 1], b = leg.poly[k]; s += Math.hypot(b[0] - a[0], b[1] - a[1]);
      out.push(b); if (s > VD_WIN) break;
    }
    const last = k >= leg.poly.length - 1;
    D.stats.windows++;
    return vehPath(out, Object.assign({ stop: last && leg.stop, r: leg.r, w: leg.w, rFloor: 1.15 * def.rMin, dir: 1 },
      laneOf ? { dev: Math.max(0.5, leg.w / 2 - 1.3 - laneOf(leg.w)) } : {}));
  }
  // the narrowest road on a route (the corners' fillets are cut to it)
  function legW(nodes) {
    let w = Infinity;
    for (let k = 1; k < nodes.length; k++) for (const e of G.nodes[nodes[k]].adj) { const E = G.edges[e]; if (E.a === nodes[k - 1] || E.b === nodes[k - 1]) w = Math.min(w, E.w); }
    if (!isFinite(w)) { const p = pose(), L = vehGraphLocate(G, p.x, p.z, p.hdg); w = G.edges[L.e].w; }
    return w;
  }
  // (WS-534) INTO A CAR PARK: a place with a lot (vehicle_island.js viCarParks) - past the stop on the road the leg turns off
  // into the lot: in through the side of its rectangle nearest the road, 4 m inside it, to its middle where the van parks
  // (the lot's middle the end of the leg: D.stopAt). A place without a lot: the leg as it was
  // the van's spot in a lot: the zone's first spot (props.zone.spots, * World's WS-541), else the lot's middle
  const lotSpot = P => { const S = P.lot.spots && P.lot.spots[0]; return S && isFinite(S.x) && isFinite(S.z) ? [S.x, S.z] : [P.lot.c[0], P.lot.c[1]]; };
  function lotIn(poly, P) {
    if (!P.lot || poly.length < 2) return poly;
    const Lt = P.lot, c = Math.cos(Lt.yaw || 0), s = Math.sin(Lt.yaw || 0), e = poly[poly.length - 1];
    // the stop in the lot's own frame, the nearest point of its rectangle, 4 m in
    const dx = e[0] - Lt.c[0], dz = e[1] - Lt.c[1], u = dx * c + dz * s, v = -dx * s + dz * c;
    const hu = Math.max(1, Lt.hw - 4), hv = Math.max(1, Lt.hd - 4), cu = vdClamp(u, -hu, hu), cv = vdClamp(v, -hv, hv);
    const inPt = [Lt.c[0] + cu * c - cv * s, Lt.c[1] + cu * s + cv * c];
    const out = poly.slice();
    const sp = lotSpot(P);
    if (Math.hypot(inPt[0] - e[0], inPt[1] - e[1]) > 2 && Math.hypot(inPt[0] - sp[0], inPt[1] - sp[1]) > 2) out.push(inPt);
    out.push(lotSpot(P));
    return out;
  }
  // (WS-533) the junctions a path passes through (G.turns' junctions within 3 m of a sample): [{ s, x, z }] in order
  function pathJunctions(path) {
    const P = path.pts, out = []; if (P.length < 2) return out;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const q of P) { if (q.x < x0) x0 = q.x; if (q.x > x1) x1 = q.x; if (q.z < z0) z0 = q.z; if (q.z > z1) z1 = q.z; }
    for (const id in (G.turns || {})) {
      const J = G.turns[id]; if (J.kind !== 'junction' || J.x < x0 - 3 || J.x > x1 + 3 || J.z < z0 - 3 || J.z > z1 + 3) continue;
      let bs = null, bd = 9;
      for (const q of P) { const d = (q.x - J.x) * (q.x - J.x) + (q.z - J.z) * (q.z - J.z); if (d < bd) { bd = d; bs = q.s; } }
      if (bs != null) out.push({ s: bs, x: J.x, z: J.z });
    }
    return out.sort((a, b) => a.s - b.s);
  }
  function startLeg(leg) {
    if (leg.then === 'arrive') D.stopAt = leg.poly[leg.poly.length - 1].slice();   // (WS-531: the stop in the lane - the place is on the road's middle)
    D.leg = leg; D.path = windowPath(leg); D.i = 0; D.phase = 'DRIVE'; D.Sx = {};
  }
  function plan(to, why) {
    let R = route(to);
    if (!R) { say('no-route', 'no road to ' + placeName(to)); D.phase = 'IDLE'; return 'none'; }
    if (R.kind === 'drive') {
      const P = G.places[to];
      startLeg({ poly: lotIn(legPoly(R.nodes.slice(0, -1), [P.x, P.z], P.w), P), stop: true, then: 'arrive', w: legW(R.nodes) });
      say('route', (why || 'route') + ': ' + Math.round(R.cost) + ' m to ' + placeName(to));
      return 'replan';
    }
    let U = null, Rt = R;
    for (const cand of [R].concat(R.alts || [])) {
      U = uturnAt(cand.apron, cand.came); Rt = cand;
      if (U) break;
      say('no-uturn', 'no U-turn fits at ' + placeName(cand.apron));
    }
    if (!U && R.drive) {
      const P = G.places[to];
      startLeg({ poly: lotIn(legPoly(R.drive.nodes.slice(0, -1), [P.x, P.z], P.w), P), stop: true, then: 'arrive', w: legW(R.drive.nodes) });
      say('route', (why || 'route') + ': ' + Math.round(R.drive.cost) + ' m to ' + placeName(to) + ' (no U-turn fits: on the long way)');
      return 'replan';
    }
    if (!U) { D.phase = 'IDLE'; return 'none'; }
    R = Rt;
    const s0 = vehSiteToWorld(U.site, U.plan.start, 0, 0);
    D.man = { site: U.site, plan: U.plan, apron: R.apron };
    const atStart = Math.hypot(s0.x - pose().x, s0.z - pose().z) < 1.0 && Math.abs(car.out.u) < 0.3;
    say('route', (why || 'route') + ': a U-turn (' + U.plan.family + ', margin ' + U.plan.margin + ' m) at ' + placeName(R.apron) + ', then ' + placeName(to));
    if (atStart) beginManoeuvre();
    else startLeg({ poly: legPoly(R.nodes.filter(n => n !== turnPlace(R.apron).node), [s0.x, s0.z]), stop: true, then: 'manoeuvre', w: legW(R.nodes) });
    return 'uturn';
  }
  function beginManoeuvre() {
    const U = D.man, s0 = vehSiteToWorld(U.site, U.plan.start, 0, 0);
    // planned from where the vehicle actually stopped, on the site's frame (its small error is the follower's)
    const M = vehManoeuvrePaths({ x: s0.x, z: s0.z, hdg: s0.hdg }, U.plan.prims);
    U.paths = M.paths; D.manI = 0; D.phase = 'MANOEUVRE'; D.wait = 0; D.path = U.paths[0]; D.i = 0; D.Sx = {};
    D.stats.uturns++;
    say('uturn', U.plan.family + ' at ' + placeName(U.apron) + ': ' + U.paths.length + ' moves, ' + U.plan.len.toFixed(1) + ' m');
  }
  // setDest: the flight's To, on the road. 'replan' / 'uturn' (the new To is behind: re-routed via an apron),
  // 'queued' (a manoeuvre runs: planned when it ends), 'same', 'none'
  D.setDest = (to) => {
    if (!G.places[to]) return 'none';
    if (to === D.to && D.phase !== 'ARRIVED' && D.phase !== 'IDLE') return 'same';
    D.to = to;
    if (D.phase === 'MANOEUVRE') { D.queued = to; say('new-destination', placeName(to) + ' - after the manoeuvre'); return 'queued'; }
    say('new-destination', 'the destination is now ' + placeName(to));
    return plan(to, D.phase === 'DRIVE' ? 're-planned from here' : 'route');
  };
  // one control step (call before car.step(dt))
  D.step = (dt) => {
    const c = car.ctl;
    if (D.phase === 'IDLE' || D.phase === 'ARRIVED' || D.phase === 'STUCK') { c.thr = 0; c.brake = 1; return; }
    const p = pose(), path = D.path, dir = path.dir, u = car.out.u, uT = dir * u;
    const loc = vehLocate(path, D.i, p.x, p.z);
    D.i = loc.i;
    const psiT = dir > 0 ? p.hdg : vdWrap(p.hdg + Math.PI);
    const man = D.phase === 'MANOEUVRE', T = man ? Object.assign({}, tune, manT) : tune;
    // the measured errors (the gate's)
    if (!man) { const a = Math.abs(loc.ey); if (a > D.stats.xtMax) D.stats.xtAt = [+p.x.toFixed(1), +p.z.toFixed(1), +u.toFixed(2), D.i]; D.stats.xtMax = Math.max(D.stats.xtMax, a); D.stats.xtSq += a * a; D.stats.xtN++; }   // (xtAt: where the worst was - the gate prints it)
    else D.stats.manXt = Math.max(D.stats.manXt, Math.abs(loc.ey));
    D.stats.ey = man ? null : loc.ey;   // (the last one: a gate may split the max by where the car is - GATE DRIVE-TRIP's streets / airfield)
    // a manoeuvre's move begins at rest, in its gear, the wheels steered to its first arc (dry steering)
    if (man && D.wait >= 0) {
      const k0 = path.pts[0].kap, d0 = Math.atan(dir > 0 ? def.wb * k0 : -def.wb * k0);
      c.gear = dir; c.thr = 0; c.brake = 1; c.steer = vdClamp(d0 / def.steer.dMax, -1, 1);
      D.wait += dt;
      if (Math.abs(car.out.delta - d0) < 0.03 && Math.abs(u) < 0.05 && D.wait > 0.3) D.wait = -1;
      return;
    }
    c.gear = dir;
    // (WS-533) the traffic: the cap on the speed, the squeeze to the right meeting one on a single-track road
    let TC = null;
    if (!man && trafficOf) {
      if (!path.jn) path.jn = pathJunctions(path);
      const wHere = laneOf ? roadWAt(p.x, p.z) : null, single = wHere != null && !(laneOf(wHere) > 0);
      if (D.yieldT > 10) { D.yieldOffT = car.st.t; D.yieldT = 0; }   // (a junction that never clears: go after 10 s, the way a driver does)
      const near = trafficOf(p.x, p.z, passOn ? VP_LOOK : 120);
      TC = vehTrafficCap(def, path, loc, Math.max(0, uT), near, { aDec: T.aDec, single, bias: D.bias || 0, passing: !!D.pass, u: Math.abs(u), jn: path.jn, yieldOff: car.st.t - (D.yieldOffT ?? -1e9) < 5 });
      // (WS-533b) OVERTAKING: held 3 s by a vehicle going the van's way at least VP_DV under what the van would do there, on a
      // two-way road -> if the way is clear (vehPassClear) out into the other lane (bias: the lane's width to the left), past
      // it, back in once VP_BACK clear of its nose. An oncoming one seen before the van is alongside: back in behind it
      if (passOn) {
        const L = TC.lead, free = D.spFree ?? uT;
        if (!D.pass) {
          D.heldT = L && L.same && !single && TC.why === 'follow' && L.v < free - VP_DV ? (D.heldT || 0) + dt : 0;
          if (D.heldT > VP_HELD_T && car.st.t - (D.passTryT ?? -1e9) > 1) {
            D.passTryT = car.st.t;
            const pc = vehPassClear(def, path, loc, Math.abs(u), L, near, { vPass: free, jn: path.jn, twoWay: (x, z) => { const w = roadWAt(x, z); return w != null && laneOf(w) > 0; } });
            D.passWhy = pc.why;
            if (pc.ok) { D.pass = { x: L.O.x, z: L.O.z, hx: L.O.hx || 0, hz: L.O.hz || 0, vL: L.v, L: L.L, t0: car.st.t, tMax: pc.t * 2 + 5, off: -2 * laneOf(wHere) }; D.heldT = 0; D.stats.passes = (D.stats.passes || 0) + 1; say('pass', 'overtaking (' + pc.d.toFixed(0) + ' m, ' + pc.t.toFixed(1) + ' s)'); }
          }
        } else {
          const Pp = D.pass; Pp.x += Pp.hx * Pp.vL * dt; Pp.z += Pp.hz * Pp.vL * dt;
          // the lead tracked in the world (the path is a window: its s moves with each re-plan): the same-way one nearest where it should be
          let bm = 8 * 8;
          for (const O of near) { if ((O.hx || 0) * Pp.hx + (O.hz || 0) * Pp.hz < 0.5) continue; const dd = (O.x - Pp.x) * (O.x - Pp.x) + (O.z - Pp.z) * (O.z - Pp.z); if (dd < bm) { bm = dd; Pp.x = O.x; Pp.z = O.z; Pp.hx = O.hx || 0; Pp.hz = O.hz || 0; Pp.vL = O.v || 0; } }
          const ch = Math.cos(p.hdg), sh = Math.sin(p.hdg), along = (Pp.x - p.x) * ch + (Pp.z - p.z) * sh;   // its centre ahead of the van's reference point
          const alongside = def.foot.front > along - Pp.L / 2, past = along + Pp.L / 2 < -(def.foot.rear + VP_BACK);
          let back = past;
          if (!alongside) { const pc = vehPassClear(def, path, loc, Math.abs(u), { gap: along - Pp.L / 2 - def.foot.front, v: Pp.vL, L: Pp.L }, near, { vPass: D.spFree ?? uT, jn: path.jn }); if (pc.why === 'oncoming' || pc.why === 'junction') { back = true; D.stats.passAborts = (D.stats.passAborts || 0) + 1; say('pass', 'pass called off: ' + pc.why); } }
          if (car.st.t - Pp.t0 > Pp.tMax) back = true;
          if (back) D.pass = null;
        }
        if (D.pass) TC.bias = D.pass.off;
      }
      D.yieldT = TC.why === 'yield' && Math.abs(u) < 0.3 ? (D.yieldT || 0) + dt : 0;
      D.bias = (D.bias || 0) + ((TC.bias || 0) - (D.bias || 0)) * Math.min(1, dt * (D.pass || Math.abs(D.bias || 0) > 1.5 ? 1.2 : 0.8));
      D.traffic = TC.why; D.stats.gapMin = Math.min(D.stats.gapMin ?? Infinity, TC.gap);
    }
    const locS = D.bias ? Object.assign({}, loc, { ey: loc.ey - D.bias }) : loc;
    const d = vehSteer(def, path, locS, Math.max(0, uT), psiT, T);
    c.steer = vdClamp(d / def.steer.dMax, -1, 1);
    if (!man) vehProfile(path, car.world);
    const sp = vehSpeedTarget(path, loc, Math.max(0, uT), T);
    if (D.vMax != null && D.vMax < sp.v) { sp.v = D.vMax; sp.a = 0; }
    D.spFree = sp.v;   // (WS-533b: what the van would do here without the traffic - held when well under it)
    if (TC && TC.v < sp.v) { sp.v = TC.v; sp.a = TC.v < 0.3 ? -(T.aDec ?? 1.6) : 0; }   // (WS-533: the traffic's cap)   // (WS-134: the tow driver's cap, tow.js makeTowDriver; absent on every other trip)
    const ped = vehPedals(car, dir, uT, sp.v, D.Sx, dt, T, sp.a);
    c.thr = ped.thr; c.brake = ped.brake;
    // the window runs out and the leg goes on: re-sample it from here
    if (!man && path.sStop == null && loc.sRem < VD_WIN_REPLAN) {
      D.path = windowPath(D.leg, p.x, p.z); D.i = vehLocate(D.path, 0, p.x, p.z, true).i;
      return;
    }
    // OFF THE ROAD (pushed off, a re-route's join gone wide): planned again from here, the flight's planFromHere
    if (!man && Math.abs(loc.ey) > 5 && car.st.t - (D.rejoinT ?? -1e9) > 5) {
      D.rejoinT = car.st.t; say('rejoin', Math.abs(loc.ey).toFixed(1) + ' m off the road - re-planned from here');
      plan(D.to, 'rejoin'); return;
    }
    // STUCK: the pedals down, nothing moving
    D.stuckT = (c.thr > 0.5 && Math.abs(u) < 0.3 && !(TC && TC.why)) ? (D.stuckT || 0) + dt : 0;
    if (D.stuckT > 20) { say('stuck', 'not moving for 20 s on the throttle'); D.phase = 'STUCK'; c.thr = 0; c.brake = 1; return; }
    // the end of a path that stops: stopped on it
    if (path.sStop != null && loc.sRem < 0.35 && Math.abs(u) < 0.08) {
      if (man) {
        D.manI++;
        if (D.manI < D.man.paths.length) { D.path = D.man.paths[D.manI]; D.i = 0; D.wait = 0; D.Sx = {}; return; }
        say('uturn-done', 'facing back at ' + placeName(D.man.apron));
        const q = D.queued || D.to; D.queued = null; D.man = null;
        plan(q, 'after the U-turn');
        return;
      }
      if (D.leg.then === 'manoeuvre') { beginManoeuvre(); return; }
      D.phase = 'ARRIVED'; c.thr = 0; c.brake = 1;
      say('arrived', 'at ' + placeName(D.to));
    }
  };
  return D;
}

// PLAYER DRIVING (the user 23 Dec: "add mapping to user controls for the car, so it can be driven ... Only if easy, with the simple
// driving model"): the player's hands - acc 0..1, brk 0..1, steer -1..1 (+ right) - as the car's pedals (ctl of vehicle.js), the gear
// the arcade way: the brake held at a standstill (under VH_STILL for VH_HOLD) puts it in reverse, where the brake pedal drives it back
// and the throttle brakes; the throttle held at a standstill in reverse puts it back in forward. Nothing pressed at a standstill holds
// it on the brake (no creep on a slope). h = { gear, t } is the caller's, kept between calls; out is written in place.
const VH_STILL = 0.5, VH_HOLD = 0.4, VH_PRESS = 0.2, VH_OFF = 0.05;
function vehHand(h, acc, brk, steer, u, dt, out) {
  acc = Math.max(0, Math.min(1, +acc || 0)); brk = Math.max(0, Math.min(1, +brk || 0));
  const still = Math.abs(u) < VH_STILL;
  const ask = h.gear > 0 ? brk > VH_PRESS && acc < VH_OFF : acc > VH_PRESS && brk < VH_OFF;   // asking for the other way, standing
  if (still && ask) { h.t += dt; if (h.t >= VH_HOLD) { h.gear = -h.gear; h.t = 0; } } else h.t = 0;
  const go = h.gear > 0 ? acc : brk, stop = h.gear > 0 ? brk : acc;
  out.gear = h.gear; out.thr = go; out.steer = Math.max(-1, Math.min(1, +steer || 0));
  out.brake = still && go < VH_OFF && stop < VH_OFF ? 1 : (ask && still ? 1 : stop);
  return out;
}

if (typeof module !== 'undefined') module.exports = {
  vehHand, VH_STILL, VH_HOLD,
  VD_DS, VD_WIN, vehPath, vehManoeuvrePaths, vehLocate, vehKapAt, vehSteer, vehProfile, vehSpeedTarget, vehPedals,
  vehUturnPlan, vehSiteToWorld, vehRoadGraph, vehTrafficCap, vehPassClear, vehDijkstra, vehGraphLocate, makeDriver, vehWalk, vehClearGrid, vehFaceToward,
};
