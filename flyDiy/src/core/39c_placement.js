// ============================================================
// THE PLACEMENT (G1940, PILOT-ONE): putting an aeroplane on an aerodrome - the
// spawn identity, a stand, the true ground under the wheels, a line-up pose.
// Moved VERBATIM out of 40_autopilot.js when the classic pilot retired (the
// helpers never were a pilot's: ~30 gates, the page and the worker call them).
// ============================================================
// W10 spawn-at-aerodrome: after sim.reset(0), rotate the def geometry
// from its built-in -x nose heading onto the strip's takeoff heading
// (theta = pi - hdg) and translate to the record's spawn point at strip
// elevation. HOME (hdg pi, spawn [0,0], elev 0) is a BIT-EXACT no-op,
// so calling this unconditionally changes nothing for the home battery.
function placeAtAerodrome(sim, a) {
  const snap = v => Math.abs(v) < 1e-9 ? 0 : v;
  const th = Math.PI - (typeof a.spawnHdg === 'number' ? a.spawnHdg : a.hdg);   // ONE-WAY-OUT: a one-way strip's start faces its open end
  const c = snap(CORE_MATH.cos(th)), s = snap(CORE_MATH.sin(th));
  const sp = a.spawn || [0, 0];
  for (let i = 0; i < sim.n; i++) {
    const x = sim.p[i * 3], z = sim.p[i * 3 + 2];
    sim.p[i * 3] = x * c + z * s + sp[0];
    sim.p[i * 3 + 2] = -x * s + z * c + sp[1];
    sim.p[i * 3 + 1] += (a.spawnElev !== undefined ? a.spawnElev : a.elev);   // G398.3: a premises strip's spawn may sit on its profile, not at the strip's elevation
  }
}

// G151: THE STAND. placeAtAerodrome puts the aeroplane on the strip's SPAWN
// IDENTITY — the W10 datum every flying gate departs from, which is exactly
// why it must never move: shifting it would move every take-off measurement
// in the battery at once. But a PLAYER rolling out of the shed has not been
// teleported onto the runway; the aeroplane was wheeled onto the apron, and
// landing it 75 m away facing the wrong way is the first thing every flight
// used to show (G123 named it and wired `site.stand` to nothing).
// This places it on that declared stand instead. The spawn identity is NOT
// touched — the taxi that follows ENDS on the centreline, so the datum keeps
// its meaning and the gates keep their numbers.
// It is deliberately a THIN wrapper rather than a second copy of the
// transform: placeAtAerodrome reads exactly hdg / spawn / elev, so a stand is
// just another pose to hand it. One transform, one place, as ever.
function placeAtStand(sim, a, st) {
  return placeAtAerodrome(sim, st
    ? { hdg: st.hdg, spawn: [st.x, st.z], elev: st.elev !== undefined ? st.elev : a.elev } : a);   // G398.3: the stand's own ground when the site names it
}

// G700: THE WHEELS ON THE GROUND UNDER THEM. placeAtStand lifts the airframe by ONE elevation, read at
// the stand's point, and stance() set the third wheel on the mains' ground line in the design frame, which
// is flat; the wheels stand metres away on a slope (Jolene's East Point clearing is a 15 % grade under the
// stand: the tailwheel 84 cm up, the airframe falling 19 cm onto it at 0.9 m/s; the Skyline altiport's
// lowest tyre 2.7 cm into the ground). seatOnGround pitches the airframe about the mains' centroid until
// the third wheel (refs.tw, the nose wheel of a tricycle) meets ITS ground as the mains meet theirs, then
// moves it vertically so the lowest contact (node minus radius, over the ground at its own x, z) is 1 cm
// clear - the clearance sim.reset() leaves on the design floor. The GAME's placement step (app.js
// applyRoute); the gates' spawn datums are untouched. Returns the vertical shift (m).
function seatOnGround(sim, groundH, refs, opt) {
  if (typeof groundH !== 'function') return 0;
  const P = sim.p, R = sim.r;
  const clr = i => P[i * 3 + 1] - (R[i] || 0) - groundH(P[i * 3], P[i * 3 + 2]);
  const M = refs && refs.mains, tw = refs && refs.tw;
  if (M && M.length && tw != null && tw >= 0) {
    const pitchPass = () => {
      for (let it = 0; it < 3; it++) {           // the ground under the wheel moves as it swings: three passes
        let ax = 0, ay = 0, az = 0, cM = 0;
        for (const i of M) { ax += P[i * 3]; ay += P[i * 3 + 1]; az += P[i * 3 + 2]; cM += clr(i); }
        ax /= M.length; ay /= M.length; az /= M.length; cM /= M.length;
        // G3800: a twin boom's two tail contacts stand for one at their middle (the pitch about the mains, no roll)
        const t2 = refs.tw2 != null && refs.tw2 >= 0 ? refs.tw2 : tw;
        let ux = 0.5 * (P[tw * 3] + P[t2 * 3]) - ax, uz = 0.5 * (P[tw * 3 + 2] + P[t2 * 3 + 2]) - az;
        const L = Math.hypot(ux, uz);
        if (L < 0.2) break;
        ux /= L; uz /= L;
        const hT = 0.5 * (P[tw * 3 + 1] + P[t2 * 3 + 1]) - ay, Rr = Math.hypot(L, hT), want = hT - (0.5 * (clr(tw) + clr(t2)) - cM);
        if (Math.abs(want) >= Rr) break;
        const th = Math.asin(want / Rr) - Math.atan2(hT, L);
        if (!(Math.abs(th) < 0.35) || Math.abs(th) < 1e-5) break;   // 20 deg: past that it is not a stand
        const cs = CORE_MATH.cos(th), sn = CORE_MATH.sin(th);
        for (let i = 0; i < sim.n; i++) {
          const s = (P[i * 3] - ax) * ux + (P[i * 3 + 2] - az) * uz, h = P[i * 3 + 1] - ay;
          const s2 = s * cs - h * sn, h2 = s * sn + h * cs;
          P[i * 3] += (s2 - s) * ux; P[i * 3 + 2] += (s2 - s) * uz; P[i * 3 + 1] = ay + h2;
        }
      }
    };
    pitchPass();
    // SPAWN-SEAT (14 Dec): opt.roll - THE MAINS ON THEIR GROUND ACROSS THE SLOPE TOO. The pitch above levels the third
    // wheel against the mains' MEAN; on a cross-fall (Jolene's w6 spawn: 9.5 %) one main stood 18 cm up and the
    // airframe rocked onto it at the first step. The roll turns the airframe about the axis through the
    // mains' centroid along the body (the heading's own axis) until the outermost two mains clear their ground
    // alike, then the pitch again; three passes. Opt-in (the page's starts): the gates' line-up datums are untouched.
    if (opt && opt.roll && M.length >= 2) for (let k = 0; k < 3; k++) {
      // the axis: the BODY's own (the solver's heading axis, refs.noseFrame -> refs.tailMid), through the mains' centroid -
      // turning about it leaves the heading exactly the strip's (a horizontal axis swung the nose of a taildragger sat
      // 11 deg tail-down by tan 11 x sin 5.4 = 1 deg; the mains-to-tailwheel line still by 0.6). Without those refs, the
      // line from the mains' centroid to the third wheel
      let ax = 0, ay = 0, az = 0;
      for (const i of M) { ax += P[i * 3]; ay += P[i * 3 + 1]; az += P[i * 3 + 2]; }
      ax /= M.length; ay /= M.length; az /= M.length;
      const avg = ids => { const o = [0, 0, 0]; for (const i of ids) { o[0] += P[i * 3]; o[1] += P[i * 3 + 1]; o[2] += P[i * 3 + 2]; } return o.map(v => v / ids.length); };
      const nf = refs.noseFrame, tm = refs.tailMid, body = Array.isArray(nf) && nf.length && Array.isArray(tm) && tm.length;
      const n0 = body ? avg(nf) : null, t0 = body ? avg(tm) : null;
      let kx = body ? t0[0] - n0[0] : P[tw * 3] - ax, ky = body ? t0[1] - n0[1] : P[tw * 3 + 1] - ay, kz = body ? t0[2] - n0[2] : P[tw * 3 + 2] - az;
      const L = Math.hypot(kx, ky, kz);
      if (Math.hypot(kx, kz) < 0.2) break;
      kx /= L; ky /= L; kz /= L;
      const hL = Math.hypot(kx, kz), lx = -kz / hL, lz = kx / hL, lat = i => (P[i * 3] - ax) * lx + (P[i * 3 + 2] - az) * lz;
      let iL = M[0], iR = M[0]; for (const i of M) { if (lat(i) < lat(iL)) iL = i; if (lat(i) > lat(iR)) iR = i; }
      if (lat(iR) - lat(iL) < 0.2) break;
      // Rodrigues about k through the centroid: v' = v c + (k x v) s + k (k.v)(1 - c)
      const rot = (x, y, z, c, sn) => { const vx = x - ax, vy = y - ay, vz = z - az, d = kx * vx + ky * vy + kz * vz;
        return [ax + vx * c + (ky * vz - kz * vy) * sn + kx * d * (1 - c), ay + vy * c + (kz * vx - kx * vz) * sn + ky * d * (1 - c),
                az + vz * c + (kx * vy - ky * vx) * sn + kz * d * (1 - c)]; };
      const gap = (c, sn) => { const q = rot(P[iR * 3], P[iR * 3 + 1], P[iR * 3 + 2], c, sn), w = rot(P[iL * 3], P[iL * 3 + 1], P[iL * 3 + 2], c, sn);
        return (q[1] - (R[iR] || 0) - groundH(q[0], q[2])) - (w[1] - (R[iL] || 0) - groundH(w[0], w[2])); };
      const g0 = gap(1, 0), e = 1e-3, dg = (gap(CORE_MATH.cos(e), CORE_MATH.sin(e)) - g0) / e;
      if (!(Math.abs(dg) > 1e-6)) break;
      const ph = -g0 / dg;
      if (!(Math.abs(ph) < 0.35) || Math.abs(ph) < 1e-5) break;
      const cs = CORE_MATH.cos(ph), sn = CORE_MATH.sin(ph);
      for (let i = 0; i < sim.n; i++) { const q = rot(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], cs, sn); P[i * 3] = q[0]; P[i * 3 + 1] = q[1]; P[i * 3 + 2] = q[2]; }
      pitchPass();
    }
  }
  let minC = Infinity;
  for (let i = 0; i < sim.n; i++) minC = Math.min(minC, clr(i));
  if (!Number.isFinite(minC)) return 0;
  const dy = 0.01 - minC;
  for (let i = 0; i < sim.n; i++) P[i * 3 + 1] += dy;
  return dy;
}

// 182c (15 Dec): A START ON LAND, THE ONE WAY - on `stand` (the aerodrome's, the walked one, a spot) or, without one, on the
// strip's spawn identity; then the wheels on the ground under them, pitched AND rolled (G700, SPAWN-SEAT). The page
// (app.js applyRoute) and the physics worker (sim_host.js place) both call this: the worker's flight goes live only when
// its aeroplane stands where the page's does to the bit (sim_link placeCheck), and while each had its own copy of these
// lines, hotfix 181 changed the page's alone and every start at another strip flew on the main thread. GATE SIMWORKER-START.
// `groundH` null: not seated (the gates' datum). Call after sim.reset and stance, like placeAtStand.
function placeStart(sim, a, stand, groundH, refs) {
  if (stand) placeAtStand(sim, a, stand); else placeAtAerodrome(sim, a);   // HOME's spawn is a bit-exact no-op
  if (groundH) seatOnGround(sim, groundH, refs, { roll: true });
}

// G771: THE LINE-UP, WITHOUT THE TAXI (the user: "button to skip the taxi phase and straight to starting
// line"). The pose is the hold the pilot's own taxi would have ended on (43_pilot ap.lineupPose), and the
// aeroplane goes onto it the way it goes onto the stand - the one transform - then onto the strip's TRUE
// surface with G700's seatOnGround: the third wheel pitched onto its own ground, the lowest contact 1 cm over
// the solver's own ground (world.terrainH, what the tyres roll on). No record's elev, no premises' declared
// height: a sloped or crowned strip, a hold off the aerodrome's datum, all get the ground the tyres will meet.
// `refs` = def.refs (the wheels); without them the airframe is only lifted as one. Call after sim.reset (and
// stance), like placeAtStand.
function placeAtLineup(sim, a, pose, world, refs) {
  placeAtAerodrome(sim, { hdg: pose.hdg, spawn: [pose.x, pose.z], elev: (a && a.elev) || 0 });
  const gH = (world && typeof world.terrainH === 'function') ? world.terrainH : (() => (a && a.elev) || 0);
  return seatOnGround(sim, gH, refs);
}
