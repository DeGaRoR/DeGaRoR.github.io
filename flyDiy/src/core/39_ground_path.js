// ============================================================
// THE GROUND PATH (G193) — a declared pattern graph, sampled into a path
// the pilots can FOLLOW rather than chase.
//
// The user, 2026-09-05: "the current taxi pattern is wrong, the plane cuts
// corners. It should do mostly 90° turns (smoothed out), and complete a
// graph dot-arc and try to follow that. We need the notion of stop point,
// where the plane lines up and completely stops before taking off."
//
// Two facts drove the shape of this file. The old TAXI was pure pursuit at a
// single waypoint with a 10/22 m capture radius — it could not hold a LEG,
// only a point, so every corner was cut by the capture radius. And the
// aeroplane it was flying could not make the corner anyway: a tailwheel
// steer is a rear-steered bicycle, R = Lwb / tan(|twSteer| · dr), which on
// the user's ultralight at the ±0.45 rudder clamp is 20.8 m — the taxiway's
// 12 m corners were physically out of reach at the travel the pilot allowed.
// So the path carries its CURVATURE, the follower feeds that curvature
// forward into the rudder (the PD only trims), the taxi speed comes down for
// the bend ahead, and the rudder may use its whole travel at taxi speed.
//
// PURE: no THREE, no DOM, no solver. 25_airfield.js declares the pattern,
// 40_/41_ follow it, pattern_vis.js draws it, GATE SITE and GATE TAKEOFF
// measure it — all off this one sampling, so the ribbon on the ground is the
// line the aeroplane is steering to.
//
// THE PATTERN'S SHAPE (sitePattern, 25_airfield.js):
//   nodes[]      { id, x, z, kind, r?, hdg? }   kind: stand | apron | gate |
//                entry | taxi | hold. `r` is the corner's own fillet radius
//                (else pattern.fillet); a `hold` carries the lined-up heading.
//   arcs[]       [idA, idB] — the graph's edges, for the drawing
//   routes       { out: [ids by take-off direction T], back: [...] }
//   stops[]      the hold ids
//   approaches[] one per LANDING direction k (see 25_airfield.js)
//
// THE SAMPLED PATH (patternPath):
//   pts[]  { x, z, hdg, kap, s }  hdg = atan2(dz, dx) of the tangent, kap the
//          signed curvature (+ = turning toward increasing atan2, the same
//          sense as the pilots' heading error `e`), s the arc length
//   len, sEnd, sStop (= sEnd when the last node is a hold), rMin (the
//   smallest fillet actually drawn — a corner too tight for its legs is
//   REDUCED and reported, never silently drawn wrong).
// ============================================================

const GP_DS = 1.0;                 // sample spacing, metres
const GP_MAXPTS = 4000;

function gpUnit(ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1e-9;
  return [dx / l, dz / l, l];
}
// left of a direction in the (x, z) plane, the +atan2 side
function gpLeft(ux, uz) { return [-uz, ux]; }

// pattern + an ordered list of node ids -> the sampled path. `from` (optional,
// [x, z]) is a start point PREPENDED as a node, so a route that begins where
// the aeroplane happens to be gets a real join leg and a real fillet at the
// first declared node, instead of a jump.
function patternPath(pattern, ids, ds, from) {
  ds = ds || GP_DS;
  const byId = {};
  for (const n of pattern.nodes) byId[n.id] = n;
  const nodes = [];
  if (from && isFinite(from[0]) && isFinite(from[1])) {
    const n0 = byId[ids[0]];
    if (!n0 || Math.hypot(from[0] - n0.x, from[1] - n0.z) > 1.0)
      nodes.push({ id: '@', x: from[0], z: from[1], kind: 'pose' });
  }
  for (const id of ids) { const n = byId[id]; if (n) nodes.push(n); }
  if (nodes.length < 2) return { pts: [], len: 0, sEnd: 0, sStop: null, rMin: Infinity, ids };
  // straight-through nodes (< 2 deg of bend) are drawn dots, not corners: the
  // fillet legs are measured between CORNERS and endpoints
  const isCorner = new Array(nodes.length).fill(false);
  for (let i = 1; i < nodes.length - 1; i++) {
    const [u1x, u1z] = gpUnit(nodes[i - 1].x, nodes[i - 1].z, nodes[i].x, nodes[i].z);
    const [u2x, u2z] = gpUnit(nodes[i].x, nodes[i].z, nodes[i + 1].x, nodes[i + 1].z);
    const dot = Math.max(-1, Math.min(1, u1x * u2x + u1z * u2z));
    isCorner[i] = Math.acos(dot) > 2 * Math.PI / 180;
  }
  // the corner list with its legs to the previous / next corner-or-endpoint
  const cIdx = [];
  for (let i = 0; i < nodes.length; i++)
    if (i === 0 || i === nodes.length - 1 || isCorner[i]) cIdx.push(i);
  // tangent length per corner, clamped so neighbouring fillets never overlap
  const tan = {}, rEff = {};
  let rMin = Infinity;
  for (let k = 1; k < cIdx.length - 1; k++) {
    const i = cIdx[k], A = nodes[cIdx[k - 1]], B = nodes[i], C = nodes[cIdx[k + 1]];
    const [u1x, u1z, l1] = gpUnit(A.x, A.z, B.x, B.z);
    const [u2x, u2z, l2] = gpUnit(B.x, B.z, C.x, C.z);
    const dot = Math.max(-1, Math.min(1, u1x * u2x + u1z * u2z));
    const th = Math.acos(dot);
    const r = B.r != null ? B.r : (pattern.fillet != null ? pattern.fillet : 12);
    let t = r * Math.tan(th / 2);
    // neighbouring fillets share a leg, so each may take half of it — but an
    // ENDPOINT has no fillet of its own, and the leg to it is the corner's
    // whole (G399.3: the air path's first corner, one radius ahead of the
    // aeroplane, was halved to a 125 m fillet the cub could not fly)
    const tMax = Math.min(k === 1 ? l1 : 0.5 * l1, k === cIdx.length - 2 ? l2 : 0.5 * l2);
    if (t > tMax) t = tMax;
    const re = t / Math.max(1e-9, Math.tan(th / 2));
    tan[i] = t; rEff[i] = re;
    if (re < rMin) rMin = re;
  }
  // walk corner to corner: straight to the fillet's start, the arc, on
  const pts = [];
  let s = 0;
  const push = (x, z, hdg, kap) => {
    if (pts.length) {
      const q = pts[pts.length - 1];
      s += Math.hypot(x - q.x, z - q.z);
    }
    pts.push({ x, z, hdg, kap, s });
  };
  const straight = (ax, az, bx, bz) => {
    const [ux, uz, l] = gpUnit(ax, az, bx, bz);
    const hdg = Math.atan2(uz, ux);
    if (!pts.length) push(ax, az, hdg, 0);
    const n = Math.max(1, Math.round(l / ds));
    for (let i = 1; i <= n; i++) push(ax + ux * l * i / n, az + uz * l * i / n, hdg, 0);
  };
  let cur = [nodes[cIdx[0]].x, nodes[cIdx[0]].z];
  for (let k = 1; k < cIdx.length; k++) {
    const i = cIdx[k], B = nodes[i];
    if (k === cIdx.length - 1) { straight(cur[0], cur[1], B.x, B.z); break; }
    const A = nodes[cIdx[k - 1]], C = nodes[cIdx[k + 1]];
    const [u1x, u1z] = gpUnit(A.x, A.z, B.x, B.z);
    const [u2x, u2z] = gpUnit(B.x, B.z, C.x, C.z);
    const t = tan[i], r = rEff[i];
    const P1 = [B.x - u1x * t, B.z - u1z * t], P2 = [B.x + u2x * t, B.z + u2z * t];
    straight(cur[0], cur[1], P1[0], P1[1]);
    // the arc: centre off P1 on the turning side; sign = the turn's sense
    const cr = u1x * u2z - u1z * u2x;          // + = toward increasing atan2
    const sg = cr >= 0 ? 1 : -1;
    const [lx, lz] = gpLeft(u1x, u1z);
    const cx = P1[0] + sg * lx * r, cz = P1[1] + sg * lz * r;
    const a0 = Math.atan2(P1[1] - cz, P1[0] - cx);
    const a1 = Math.atan2(P2[1] - cz, P2[0] - cx);
    let dA = a1 - a0;
    while (dA > Math.PI) dA -= 2 * Math.PI;
    while (dA < -Math.PI) dA += 2 * Math.PI;
    const n = Math.max(2, Math.ceil(Math.abs(dA) * r / ds));
    for (let j = 1; j <= n; j++) {
      const a = a0 + dA * j / n;
      const x = cx + r * CORE_MATH.cos(a), z = cz + r * CORE_MATH.sin(a);
      // the tangent turns with the arc: heading = radius angle +/- 90 deg
      const hdg = a + sg * Math.PI / 2;
      push(x, z, Math.atan2(CORE_MATH.sin(hdg), CORE_MATH.cos(hdg)), sg / r);
    }
    cur = P2;
  }
  // REVIEW C: A PATH IS NEVER CUT SHORT. Past GP_MAXPTS samples the path was
  // truncated with `len` / `sEnd` / `sStop` still those of the whole route —
  // the follower's distance to go, the stop it brakes for and the hold it
  // stops on were all somewhere the sampled path did not reach (a long air
  // path at 5 m: 20 km). Sampled again, coarser, it is whole and consistent;
  // every path under the cap is drawn exactly as before.
  if (pts.length > GP_MAXPTS && ds < 256) return patternPath(pattern, ids, ds * Math.ceil(pts.length / GP_MAXPTS + 1e-9) * 1.01, from);
  const last = nodes[nodes.length - 1];
  // (a graph of thousands of corners still over the cap at 256 m: cut, and
  // the path says where it ends — no stop it does not reach)
  const cut = pts.length > GP_MAXPTS;
  if (cut) { pts.length = GP_MAXPTS; s = pts[pts.length - 1].s; }
  return { pts, len: s, sEnd: s, sStop: !cut && last.kind === 'hold' ? s : null,
           rMin, ids: nodes.map(n => n.id), holdHdg: last.hdg };
}

// the nearest path point to (x, z), searched MONOTONICALLY from the last
// index so the aeroplane cannot latch onto a later leg that passes nearby (the
// U-turn's two legs are 22 m apart). Returns the index, the signed cross-track
// (+ = the aeroplane is on the path's left, the +atan2 side) and the length
// still to run.
function pathLocate(path, i0, x, z, full) {
  const P = path.pts;
  if (!P.length) return { i: 0, ey: 0, sRem: 0, dist: 0 };
  // `full`: the whole path (P1 — a follower far off its path re-finds it)
  const a = full ? 0 : Math.max(0, (i0 | 0) - 5), b = full ? P.length - 1 : Math.min(P.length - 1, (i0 | 0) + 60);
  let best = a, bd = Infinity;
  for (let i = a; i <= b; i++) {
    const d = (P[i].x - x) * (P[i].x - x) + (P[i].z - z) * (P[i].z - z);
    if (d < bd) { bd = d; best = i; }
  }
  const q = P[best];
  const tx = CORE_MATH.cos(q.hdg), tz = CORE_MATH.sin(q.hdg);
  const dx = x - q.x, dz = z - q.z;
  const ey = tx * dz - tz * dx;
  return { i: best, ey, sRem: path.len - q.s, dist: Math.sqrt(bd) };
}

// what is AHEAD: the tangent heading and curvature a lookahead away, and the
// tightest bend within the stopping distance, for the speed governor
function pathLook(path, i, Vg) {
  const P = path.pts;
  if (!P.length) return { hdgL: 0, kapL: 0, kapMax: 0 };
  const La = Math.max(3, Math.min(8, 0.8 * Vg + 2));
  const s0 = P[Math.min(i, P.length - 1)].s;
  let j = i;
  while (j < P.length - 1 && P[j].s - s0 < La) j++;
  const dLook = Vg * Vg / (2 * 0.5) + 6;
  let kapMax = 0, k = i;
  while (k < P.length && P[k].s - s0 <= dLook) { kapMax = Math.max(kapMax, Math.abs(P[k].kap)); k++; }
  return { hdgL: P[j].hdg, kapL: P[j].kap, kapMax, jL: j };
}

// WS-135: the path's curvature averaged over a window of +-h metres centred on sample j (pathLook's look point) - a
// bend's start and end ramp across 2h, centred where kapL steps, so a feed-forward read off it eases in and out with
// no step and no lag (a rod boom's taxi, 43_pilot)
function pathKapMean(path, j, h) {
  const P = path.pts;
  if (!P.length) return 0;
  j = Math.min(Math.max(0, j), P.length - 1);
  const s0 = P[j].s;
  let a = j, b = j;
  while (a > 0 && s0 - P[a - 1].s <= h) a--;
  while (b < P.length - 1 && P[b + 1].s - s0 <= h) b++;
  let sum = 0;
  for (let k = a; k <= b; k++) sum += P[k].kap;
  return sum / (b - a + 1);
}

// the taxi speed this stretch allows: the cap, the bend ahead (1 m/s^2 of
// lateral acceleration), and the stop at the end of the path (0.5 m/s^2)
function pathSpeed(path, i, Vg, Vmax, sRem) {
  const K = pathLook(path, i, Vg);
  let v = Vmax;
  if (K.kapMax > 1e-6) v = Math.min(v, Math.sqrt(1.0 / K.kapMax));
  if (path.sStop != null) v = Math.min(v, Math.sqrt(2 * 0.5 * Math.max(0, sRem - 1.5)));
  return Math.max(0, v);
}

// the tightest turn this aeroplane can taxi: a rear-steered bicycle,
// wheelbase over the tangent of the steer angle at `drMax` of rudder
function groundRmin(def, drMax) {
  const N = def.nodes, R = def.refs;
  if (!R || !R.mains || !R.mains.length || R.tw == null || R.tw < 0) return Infinity;
  const mx = R.mains.reduce((s, i) => s + N[i].p[0], 0) / R.mains.length;
  const Lwb = Math.abs(N[R.tw].p[0] - mx);
  // STEER-2: under ?steer=new the planner reads the LOW-SPEED angle (steerMax at rest: today's, or the garage's when larger) -
  // a planned corner keeps its authority; live, the line below as it was
  const st = (steerNewOn() ? steerMax(def, 0) : Math.abs((def.params && def.params.twSteer) || 0.5)) * (drMax || 0.85);
  return Lwb / Math.max(1e-6, Math.tan(st));
}

if (typeof module !== 'undefined') {
  module.exports = { patternPath, pathLocate, pathLook, pathKapMean, pathSpeed, groundRmin,
                     GP_DS, steerNewOn, steerGeom, steerAutoDeg, steerMax };
}

// ---- STEER-2 (A0 27 Dec, the user 22:05: "the easier ground controls"; plans/STEER-DEFAULT-2026-12-27.md) ----------------
// THE STEERING WHEEL'S ANGLE FROM THE DESIGN, AND LESS OF IT WITH SPEED. Today one constant per gear (62_gen_aero twSteer: a nose
// wheel 0.35 rad = 20 deg at full pedal, a tail wheel 0.5 rad = 28.6 deg) - the same 20 deg on a 1.65 m Cessna wheelbase as on a
// big twin, about twice a real 172's pedal-only angle (~10 deg; 30 with a brake or a tow). Under ?steer=new (FLYDIY_STEER 'new':
// the page's URL, the sim worker's from its init, a gate's env) and ONLY there:
//   the angle at speed (HIGH) = the garage's spec.gear.steerDeg when set, else steerAutoDeg (never above today's): the pedal-only turn radius is
//     STEER_K x the span (wingtip room on a taxiway), atan(Lwb / (STEER_K span)), clamped to STEER_CLAMP - a bound on the
//     formula, never a per-plane figure (C172 10.5 deg, real ~10; Cub 27.6, Scott wheel 25-30: checks, not inputs)
//   the angle at walking pace (LOW) = today's, or HIGH when larger: every planned corner keeps its authority, the planner reads it
//   between: up to STEER_V0 the LOW angle; past it tan(d) = max(tan HIGH, tan LOW x STEER_V0 / v) - the full-pedal yaw rate held
//     flat until HIGH is reached (an angle smoothstep would dip it while accelerating: C172 44 -> 39 deg/s), monotonic, continuous
// Live (no switch, the default): nothing here is called; every line reads twSteer as it did, bit for bit
const STEER_K = 0.8, STEER_CLAMP = [6, 35], STEER_V0 = 3;
const STEER_GEOM = new WeakMap();
// (node: the env FLYDIY_STEER=new does it for every gate and tool; the page and the worker have no process)
function steerNewOn() {
  if (typeof FLYDIY_STEER === 'string') return FLYDIY_STEER === 'new';
  return typeof process !== 'undefined' && !!process.env && process.env.FLYDIY_STEER === 'new';
}
// the wheelbase (groundRmin's: the third wheel to the mains' mean, along the body) and the span (the nodes' extent across)
function steerGeom(def) {
  let g = STEER_GEOM.get(def);
  if (g) return g;
  const N = def.nodes || [], R = def.refs || {};
  let Lwb = 0;
  if (R.mains && R.mains.length && R.tw != null && R.tw >= 0) { const mx = R.mains.reduce((s, i) => s + N[i].p[0], 0) / R.mains.length; Lwb = Math.abs(N[R.tw].p[0] - mx); }
  let zl = Infinity, zh = -Infinity; for (const n of N) { if (n.p[2] < zl) zl = n.p[2]; if (n.p[2] > zh) zh = n.p[2]; }
  g = { Lwb, span: zh > zl ? zh - zl : 0 };
  STEER_GEOM.set(def, g);
  return g;
}
// the computed angle at speed, degrees (no wheelbase or no span: today's)
function steerAutoDeg(def) {
  const g = steerGeom(def), today = Math.abs((def.params && def.params.twSteer) || 0.5) * 180 / Math.PI;
  if (!(g.Lwb > 0.05) || !(g.span > 0.5)) return today;
  const d = Math.atan(g.Lwb / (STEER_K * g.span)) * 180 / Math.PI;
  return Math.min(STEER_CLAMP[1], Math.max(STEER_CLAMP[0], d));
}
// the full-pedal angle (rad, a magnitude) at ground speed v (m/s)
function steerMax(def, v) {
  const today = Math.abs((def.params && def.params.twSteer) || 0.5);
  const gs = def.spec && def.spec.gear && Number.isFinite(def.spec.gear.steerDeg) && def.spec.gear.steerDeg > 0 ? def.spec.gear.steerDeg : null;
  // (the computed angle never above today's: a Cub's 30.9 stays 28.6, the Stearman's and the Tiger Moth's too - the rule only
  // ever calms; the garage's row may set any angle)
  const hi = gs != null ? gs * Math.PI / 180 : Math.min(today, steerAutoDeg(def) * Math.PI / 180);
  const lo = Math.max(today, hi);
  if (!(v > STEER_V0)) return lo;
  return Math.atan(Math.max(Math.tan(hi), Math.tan(lo) * STEER_V0 / v));
}
