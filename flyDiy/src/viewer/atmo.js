// ============================================================
// THE ATMOSPHERE — Hillaire 2020, by hand (SKY S3, 2026-09-14).
//
// "A Scalable and Production Ready Sky and Atmosphere Rendering Technique"
// (Sébastien Hillaire, EGSR 2020; the model Unreal ships). Written here
// rather than taken off the shelf because the shelf is WebGPU-only and the
// shipped renderer is WebGL (SKY-ATMOSPHERE §4b, RENDERER-DECISION §4k).
// Port-cheap by construction: the model and the DAY-ONLY tables live in JS
// and go up as DataTextures; the per-frame passes are standalone programs
// of pure functions (no chunk splices), so on flip day each is one TSL Fn.
//
//   the medium     Rayleigh (exp, H 8 km) + Mie (exp, H 1.2 km, Cornette-
//                  Shanks g 0.8, absorbing) + ozone (a tent 25 +/- 15 km),
//                  the paper's Table 1; the DAY scales Mie by its turbidity,
//                  ozone by its Dobson units, the ground by its albedo
//   transmittance  256 x 64 over (altitude, view zenith) - Bruneton's
//                  non-linear mapping; JS, 40 steps; re-baked on day.version
//   multi-scatter  32 x 32 over (sun zenith, altitude), Hillaire's Psi_ms =
//                  L2 / (1 - f_ms) from 64 uniform directions; JS
//   sky-view       192 x 108 over (azimuth, non-linear elevation about the
//                  horizon) from the camera's altitude, marched on the GPU
//                  every frame for the SUN and the MOON together - the
//                  moonlit sky for free
//   the dome       samples the sky-view, adds the limb-darkened sun disc,
//                  the phased moon and a hashed star field, and is
//                  TONE-MAPPED WITH THE SCENE (the raw palette retires)
//   aerial persp.  the froxel atlas (S4) - ATMO.install() is Session C's
//
// UNITS. Everything is per unit sun illuminance at the top of the
// atmosphere (E_sun = 1); the KEY is K_SUN x T(sun path), the dome is K_SUN
// x its radiance, the hemisphere K_SUN x the sky irradiance - one scale
// (sky_light.js fits K_SUN so the alps afternoon row the user judged comes
// out unchanged), and light_rig's exposure schedule does the rest.
//
// The CPU half is a mirror of the GLSL, step for step, so GATE ATMO can
// hold the model headless (and tools/atmo_lut.py holds the JS in turn).
// ============================================================
var ATMO = (function () {
  'use strict';
  const D2R = Math.PI / 180;
  // ---- the parameters (km) ------------------------------------------------
  const P0 = {
    Rg: 6360, Rt: 6460,
    rayS: [5.802e-3, 13.558e-3, 33.1e-3], rayH: 8,
    mieS: 3.996e-3, mieA: 4.40e-3, mieH: 1.2, mieG: 0.8,
    ozA: [0.650e-3, 1.881e-3, 0.085e-3], ozC: 25, ozW: 15,
    albedo: 0.15, sunRad: 0.2665 * D2R, moonRad: 0.259 * D2R,
    mieK: 1, ozK: 1, msK: 1,
  };
  const P = Object.assign({}, P0);
  let paramsKey = '';
  // the day's dials onto the parameters; true when the day-only tables must re-bake
  function setDay(day) {
    // the turbidity dial: Table 1's Mie is a very clear sky (vertical optical depth ~0.01), so the
    // day's turbidity (2.5 clear alpine .. 10 hazy) scales it on a power law - T10 is 15x, which
    // takes a 10.6 deg sun to ~45 % of its clear-sky transmittance (GATE ATMO holds the direction)
    const mieK = day ? Math.pow(Math.max(0.1, (day.turbidity - 1) / 1.5), 1.5) : 1;
    const ozK = day ? Math.max(0, day.ozone / 300) : 1;
    const alb = day ? day.groundAlbedo : 0.15;
    const key = mieK.toFixed(3) + '|' + ozK.toFixed(3) + '|' + alb.toFixed(3);
    if (key === paramsKey) return false;
    paramsKey = key; P.mieK = mieK; P.ozK = ozK; P.albedo = alb;
    return true;
  }

  // ---- the medium at height h (km): [dR, dM, dO] and the coefficients ----
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  function medium(h, out) {
    const dR = Math.exp(-h / P.rayH), dM = Math.exp(-h / P.mieH) * P.mieK;
    const dO = Math.max(0, 1 - Math.abs(h - P.ozC) / P.ozW) * P.ozK;
    out.sR[0] = P.rayS[0] * dR; out.sR[1] = P.rayS[1] * dR; out.sR[2] = P.rayS[2] * dR;
    out.sM = P.mieS * dM;
    const eM = (P.mieS + P.mieA) * dM;
    out.e[0] = out.sR[0] + eM + P.ozA[0] * dO;
    out.e[1] = out.sR[1] + eM + P.ozA[1] * dO;
    out.e[2] = out.sR[2] + eM + P.ozA[2] * dO;
    return out;
  }
  const newMed = () => ({ sR: [0, 0, 0], sM: 0, e: [0, 0, 0] });
  // distance along (r, mu) to a sphere of radius R; -1 when it misses (mu = cos of the zenith angle)
  function raySphere(r, mu, R) {
    const b = r * mu, c = r * r - R * R, disc = b * b - c;
    if (disc < 0) return -1;
    const s = Math.sqrt(disc);
    const t0 = -b - s, t1 = -b + s;
    if (t1 < 0) return -1;
    return t0 >= 0 ? t0 : t1;
  }
  // the path's end: the ground if hit, else the top of the atmosphere
  function pathEnd(r, mu) {
    const tg = raySphere(r, mu, P.Rg);
    if (tg >= 0) return { t: tg, ground: true };
    return { t: raySphere(r, mu, P.Rt), ground: false };
  }

  // ---- transmittance: (r, mu) -> [Tr, Tg, Tb], 40 steps --------------------
  const _m = newMed();
  function transmittance(r, mu, steps) {
    const end = pathEnd(r, mu);
    if (end.t <= 0) return [1, 1, 1];
    const n = steps || 40, dt = end.t / n;
    let a = 0, b = 0, c = 0;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) * dt;
      const h = Math.sqrt(r * r + t * t + 2 * r * mu * t) - P.Rg;
      medium(h, _m);
      a += _m.e[0] * dt; b += _m.e[1] * dt; c += _m.e[2] * dt;
    }
    return [Math.exp(-a), Math.exp(-b), Math.exp(-c)];
  }
  // Bruneton's (r, mu) <-> (u, v) mapping: the LUT's whole resolution sits where the horizon is
  const TW = 256, TH = 64;
  function tUV(r, mu) {
    const H = Math.sqrt(P.Rt * P.Rt - P.Rg * P.Rg);
    const rho = Math.sqrt(Math.max(0, r * r - P.Rg * P.Rg));
    const disc = r * r * (mu * mu - 1) + P.Rt * P.Rt;
    const d = Math.max(0, -r * mu + Math.sqrt(Math.max(0, disc)));
    const dMin = P.Rt - r, dMax = rho + H;
    return [(d - dMin) / (dMax - dMin), rho / H];
  }
  function tFromUV(u, v) {
    const H = Math.sqrt(P.Rt * P.Rt - P.Rg * P.Rg);
    const rho = H * v;
    const r = Math.sqrt(rho * rho + P.Rg * P.Rg);
    const dMin = P.Rt - r, dMax = rho + H;
    const d = dMin + u * (dMax - dMin);
    const mu = d === 0 ? 1 : (H * H - rho * rho - d * d) / (2 * r * d);
    return [r, clamp(mu, -1, 1)];
  }
  let lutT = null;         // Float32Array TW*TH*4
  function bakeT() {
    lutT = new Float32Array(TW * TH * 4);
    for (let j = 0; j < TH; j++) for (let i = 0; i < TW; i++) {
      const [r, mu] = tFromUV((i + 0.5) / TW, (j + 0.5) / TH);
      const T = transmittance(r, mu, 40);
      const k = (j * TW + i) * 4;
      lutT[k] = T[0]; lutT[k + 1] = T[1]; lutT[k + 2] = T[2]; lutT[k + 3] = 1;
    }
  }
  function lookup(lut, W, Hh, u, v, out) {   // bilinear, clamped
    const x = clamp(u * W - 0.5, 0, W - 1), y = clamp(v * Hh - 0.5, 0, Hh - 1);
    const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(W - 1, x0 + 1), y1 = Math.min(Hh - 1, y0 + 1);
    const fx = x - x0, fy = y - y0;
    for (let c = 0; c < 3; c++) {
      const a = lut[(y0 * W + x0) * 4 + c], b = lut[(y0 * W + x1) * 4 + c], cc = lut[(y1 * W + x0) * 4 + c], d = lut[(y1 * W + x1) * 4 + c];
      out[c] = (a * (1 - fx) + b * fx) * (1 - fy) + (cc * (1 - fx) + d * fx) * fy;
    }
    return out;
  }
  const _t3 = [0, 0, 0];
  function T(r, mu, out) { if (!lutT) bakeT(); const uv = tUV(r, mu); return lookup(lutT, TW, TH, uv[0], uv[1], out || _t3); }

  // ---- multi-scatter: Psi_ms(r, mu_s), 32 x 32 -----------------------------
  const MW = 32, MH = 32;
  let lutMS = null;
  const _tm = [0, 0, 0], _tm2 = [0, 0, 0];
  // the 64 directions (a Fibonacci sphere) and their phase-free integrals
  const DIRS = (() => { const a = []; const n = 64; for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + 0.5) / n, rr = Math.sqrt(1 - y * y), ph = i * 2.399963; a.push([Math.cos(ph) * rr, y, Math.sin(ph) * rr]); } return a; })();
  function bakeMS() {
    lutMS = new Float32Array(MW * MH * 4);
    const steps = 20;
    for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) {
      const muS = (i + 0.5) / MW * 2 - 1, r = P.Rg + (j + 0.5) / MH * (P.Rt - P.Rg);
      const L2 = [0, 0, 0], F = [0, 0, 0];
      for (const d of DIRS) {
        const mu = d[1];                                   // the zenith is +y; the sun sits in the x-y plane
        const sunX = Math.sqrt(1 - muS * muS), sunY = muS;
        const cosTheta = d[0] * sunX + d[1] * sunY;        // view . sun
        const end = pathEnd(r, mu);
        if (end.t <= 0) continue;
        const dt = end.t / steps;
        let Ta = 1, Tb = 1, Tc = 1, La = 0, Lb = 0, Lc = 0, Fa = 0, Fb = 0, Fc = 0;
        for (let s = 0; s < steps; s++) {
          const t = (s + 0.5) * dt;
          const px = t * d[0], py = r + t * d[1], pz = t * d[2];
          const rr = Math.sqrt(px * px + py * py + pz * pz), h = rr - P.Rg;
          medium(h, _m);
          const muSp = (px * sunX + py * sunY) / rr;         // sun zenith at the sample
          const shadow = raySphere(rr, muSp, P.Rg) >= 0 ? 0 : 1;
          T(rr, muSp, _tm);
          const pR = 3 / (16 * Math.PI) * (1 + cosTheta * cosTheta), pM = phaseMie(cosTheta);
          for (let c = 0; c < 3; c++) {
            const sig = _m.sR[c] * pR + _m.sM * pM, sIso = (_m.sR[c] + _m.sM);
            const tr = c === 0 ? Ta : c === 1 ? Tb : Tc;
            const e = _m.e[c], seg = (1 - Math.exp(-e * dt)) / Math.max(1e-9, e);
            const dL = tr * sig * _tm[c] * shadow * seg, dF = tr * sIso * seg;
            if (c === 0) { La += dL; Fa += dF; } else if (c === 1) { Lb += dL; Fb += dF; } else { Lc += dL; Fc += dF; }
          }
          Ta *= Math.exp(-_m.e[0] * dt); Tb *= Math.exp(-_m.e[1] * dt); Tc *= Math.exp(-_m.e[2] * dt);
        }
        if (end.ground) {   // the ground's albedo bounces the sun that reaches it
          const gx = end.t * d[0], gy = r + end.t * d[1], gz = end.t * d[2], gr = Math.sqrt(gx * gx + gy * gy + gz * gz);
          const muG = (gx * sunX + gy * sunY) / gr;
          if (muG > 0) { T(gr, muG, _tm2); La += Ta * P.albedo / Math.PI * muG * _tm2[0]; Lb += Tb * P.albedo / Math.PI * muG * _tm2[1]; Lc += Tc * P.albedo / Math.PI * muG * _tm2[2]; }
        }
        L2[0] += La; L2[1] += Lb; L2[2] += Lc; F[0] += Fa; F[1] += Fb; F[2] += Fc;
      }
      const k = (j * MW + i) * 4, w = 1 / DIRS.length;   // uniform sphere: each direction is 4pi/64 sr, and the 1/(4pi) isotropic phase cancels it
      for (let c = 0; c < 3; c++) { const l2 = L2[c] * w, f = F[c] * w; lutMS[k + c] = P.msK * l2 / Math.max(1e-6, 1 - f); }
      lutMS[k + 3] = 1;
    }
  }
  function phaseMie(c) { const g = P.mieG, g2 = g * g; const k = 3 / (8 * Math.PI) * (1 - g2) / (2 + g2); return k * (1 + c * c) / Math.pow(1 + g2 - 2 * g * c, 1.5); }
  function MS(r, muS, out) { if (!lutMS) bakeMS(); return lookup(lutMS, MW, MH, (muS + 1) / 2, (r - P.Rg) / (P.Rt - P.Rg), out || _tm); }

  // ---- the sky's radiance along a ray (CPU mirror of the sky-view pass) ----
  // r: camera radius (km); d: view dir [x, y(up), z]; sun: unit vector; E: the light's illuminance (1 for the sun)
  const _ms = [0, 0, 0];
  const R_MIN = 0.01;      // the eye is never ON the ground sphere (a ray from r = Rg hits the ground at t = 0): 10 m up at least
  function skyRadiance(r, d, sun, E, steps, out) {
    r = Math.max(r, P.Rg + R_MIN);
    const mu = d[1], end = pathEnd(r, mu);
    out[0] = out[1] = out[2] = 0;
    if (end.t <= 0) return out;
    const n = steps || 32, dt = end.t / n;
    const cosTheta = d[0] * sun[0] + d[1] * sun[1] + d[2] * sun[2];
    const pR = 3 / (16 * Math.PI) * (1 + cosTheta * cosTheta), pM = phaseMie(cosTheta);
    let Ta = 1, Tb = 1, Tc = 1;
    for (let s = 0; s < n; s++) {
      const t = (s + 0.5) * dt;
      const px = t * d[0], py = r + t * d[1], pz = t * d[2];
      const rr = Math.sqrt(px * px + py * py + pz * pz), h = rr - P.Rg;
      medium(h, _m);
      const muS = (px * sun[0] + py * sun[1] + pz * sun[2]) / rr;
      const shadow = raySphere(rr, muS, P.Rg) >= 0 ? 0 : 1;
      T(rr, muS, _tm); MS(rr, muS, _ms);
      const Ts = [Ta, Tb, Tc];
      for (let c = 0; c < 3; c++) {
        const S = (_m.sR[c] * pR + _m.sM * pM) * _tm[c] * shadow + (_m.sR[c] + _m.sM) * _ms[c];
        const e = _m.e[c];
        out[c] += Ts[c] * S * E * (1 - Math.exp(-e * dt)) / Math.max(1e-9, e);
      }
      Ta *= Math.exp(-_m.e[0] * dt); Tb *= Math.exp(-_m.e[1] * dt); Tc *= Math.exp(-_m.e[2] * dt);
    }
    if (end.ground) {   // the ground under the sky: albedo x (sun + sky) through the path's transmittance
      const gx = end.t * d[0], gy = r + end.t * d[1], gz = end.t * d[2], gr = Math.sqrt(gx * gx + gy * gy + gz * gz);
      const muG = (gx * sun[0] + gy * sun[1] + gz * sun[2]) / gr;
      T(gr, Math.max(0, muG), _tm2);
      const Ts = [Ta, Tb, Tc];
      for (let c = 0; c < 3; c++) out[c] += Ts[c] * P.albedo / Math.PI * E * (Math.max(0, muG) * _tm2[c] + 0.5 * _ms[c] * 4 * Math.PI * 0.1);
    }
    return out;
  }
  // ---- THE LIGHT SEEN (NIGHT-SUN, 21 Nov 2026) --------------------------------
  // The user: "In the midst of an aurora night (preset), I can still see crazy red reflections in the sea of a sun which is
  // not there, and the horizon keeps showing a huge red halo. I have the feeling the fix we applied for disabling reflections
  // when hidden by the terrain would deserve more focus to be really generic and physically correct."
  // LOOK-HALO and LOOK-GLINT hid the SUN, by DAY, behind the TERRAIN. A light is hidden by three things, and both of the
  // sky's lights (the sun and the moon) are hidden the same way at every hour:
  //   the EARTH    discOver(): the share of the light's disc over the horizon of the model's own sphere, from the eye's (or
  //                the water's) height - the dip of the horizon included. A set disc gives no corona, no flare, no glitter
  //                path, no forward peak in the mist, and is not in the reflection probe.
  //   the TERRAIN  the rays app.js walks (the eye's: sunHidden(); the glitter path's: water.js GLINT.vis), for the KEY
  //                light - the sun, and the moon when the moon is the key (sky_light's hysteresis).
  //   the DEPTH    twilight(): the SUN's light in the sky through the astronomical twilight - whole down to TWILIGHT.from,
  //                none under TWILIGHT.to (-18 deg: where the astronomical twilight ends, by definition the depth at which
  //                the sun adds nothing to the night sky). The model's own tail there is single scatter along rays that
  //                graze the ground for a thousand kilometres: a pure red residual (red / blue over 100) the real sky does
  //                not show, which the night's exposure (x 200 000) drew as a red band on the horizon and the sea mirrored.
  //                It weighs the sun's illuminance in the sky-view and aerial-perspective tables, and every CPU reader
  //                of the sun's sky irradiance (the hemisphere, the mist, the clouds' ambient, the probe's cap).
  // seen() holds the frame's answer; the dome reads it (uSeen: the screen's dome leaves its discs to the terrain drawn
  // over them, the probe's - a scene with no terrain in it - takes the eye's whole answer, and re-bakes when it moves).
  // OFF SWITCH: ?nightsun=0 = master to the bit (a rig's A/B); ATMO.TWILIGHT live.
  const NIGHTSUN_OFF = typeof location !== 'undefined' && /[?&]nightsun=0/.test(location.search || '');
  const TWILIGHT = { from: -12, to: -18 };
  function twilight(elDeg) {
    if (NIGHTSUN_OFF || !(TWILIGHT.from > TWILIGHT.to)) return 1;
    const t = clamp((elDeg - TWILIGHT.to) / (TWILIGHT.from - TWILIGHT.to), 0, 1);
    return t * t * (3 - 2 * t);
  }
  // the share of a disc of angular radius `rad` over the horizon, for a light at sin(elevation) seen from altKm
  // (the circular segment's area; the horizon's dip is acos(Rg / r))
  function discOver(sinEl, altKm, rad) {
    if (NIGHTSUN_OFF) return 1;
    const r = P.Rg + Math.max(0, altKm || 0);
    const x = (Math.asin(clamp(sinEl, -1, 1)) + Math.acos(clamp(P.Rg / r, -1, 1))) / Math.max(1e-6, rad || P.sunRad);
    if (x >= 1) return 1; if (x <= -1) return 0;
    return 0.5 + (x * Math.sqrt(1 - x * x) + Math.asin(x)) / Math.PI;
  }
  // SEEN: the frame's answer (update() writes it) - hor: the disc's share over the eye's horizon; ter: the share the terrain
  // leaves (the key light only: 1 for the other; the frame's own, un-eased - the land's haze and the mist take the eased
  // one, uApK.y); eye = hor x ter; keyMoon: which light the terrain share is of
  const SEEN = { sun: { hor: 1, ter: 1, eye: 1 }, moon: { hor: 1, ter: 1, eye: 1 }, keyMoon: false, tw: 1 };
  // the terrain's share as app.js walked it this frame, un-eased (thirds: three rays), and when it last moved: the probe takes it
  // once it has held for PROBE_TER_MS (a crest crossing the disc is not three bakes), and fades on its own
  let terRaw = 0, terRawAt = 0; const PROBE_TER_MS = 600;
  // (the user's pick, 22 Nov, of the three shown - "a bit bothered with the moonlight level": the probe's moon at THE MOONLIGHT'S OWN level and colour,
  // k 'own' + white 1; k 1 + white 0 = the dome's own disc, as it was - the land under a full moon reads 7 to 11 % lower, the orange streaks on metal go)
  const MOON_PROBE = { k: 'own', white: 1 }, _tmP = [0, 0, 0];
  // the level at which the probe's moon disc carries exactly the key's moonlight: the key's illuminance (light_rig moonE: NIGHT.moon x the phase law)
  // over the dome disc's own (a Lambert sphere of albedo 0.12: 0.08 r^2 at the full moon x its phase function)
  function moonProbeOwn(day) {
    if (!day || typeof LIGHT_RIG === 'undefined' || !LIGHT_RIG.moonE) return 1;
    const k = clamp(day.moonPhase == null ? 1 : day.moonPhase, 0, 1), a = Math.acos(clamp(2 * k - 1, -1, 1));
    const phi = (Math.sin(a) + (Math.PI - a) * Math.cos(a)) / Math.PI, Ed = 0.08 * P.moonRad * P.moonRad * phi;
    return Ed > 0 ? Math.min(4, LIGHT_RIG.moonE(k) / Ed) : 1;
  }
  const nowT = () => (typeof performance !== 'undefined') ? performance.now() : 0;
  // the sky's irradiance on an upward-facing surface (cosine-weighted, 8 azimuths x 4 elevations), E_sun = 1
  // (NIGHT-SUN: E, the light's illuminance - the sun's readers pass twilight(el); 1 when left out)
  function skyIrradiance(altKm, sun, out, E) {
    if (E != null && !(E > 0)) { out = out || [0, 0, 0]; out[0] = out[1] = out[2] = 0; return out; }
    const r = P.Rg + Math.max(R_MIN, altKm); out = out || [0, 0, 0]; out[0] = out[1] = out[2] = 0;
    const L = [0, 0, 0];
    let wsum = 0;
    for (let j = 0; j < 4; j++) {
      const el = ((j + 0.5) / 4) * (Math.PI / 2), w = Math.cos(el) * Math.sin(el);   // cos-weighted, dOmega = cos(el) dEl dAz
      for (let i = 0; i < 8; i++) {
        const az = (i + 0.5) / 8 * 2 * Math.PI;
        skyRadiance(r, [Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az)], sun, 1, 16, L);
        out[0] += L[0] * w; out[1] += L[1] * w; out[2] += L[2] * w; wsum += w;
      }
    }
    const k = Math.PI / wsum * (E != null ? E : 1);       // integral over the hemisphere of cos = pi
    out[0] *= k; out[1] *= k; out[2] *= k;
    return out;
  }
  // the sun's transmittance to a point at altKm, for a sun at elevation (unit vector's y)
  function sunTransmittance(altKm, sunY, out) { return T(P.Rg + Math.max(R_MIN, altKm), clamp(sunY, -1, 1), out || [0, 0, 0]); }

  // ---- GLSL: the same functions, for the passes and the dome ---------------
  const GLSL_LIB = `
    #define PI 3.14159265359
    uniform sampler2D uT, uMS;
    uniform float uLutGain;   // THE NIGHT'S GAIN (A6): the sky-view and AP tables hold radiance x this (2^the exposure's stops) - see update()
    uniform vec4 uAtm[4];   // [0]=Rg,Rt,rayH,mieH  [1]=mieS,mieA,mieG,mieK  [2]=ozC,ozW,ozK,albedo  [3]=rayS
    uniform vec3 uOzA;
    float raySphere(float r, float mu, float R) {
      float b = r * mu, c = r * r - R * R, disc = b * b - c;
      if (disc < 0.0) return -1.0;
      float s = sqrt(disc), t0 = -b - s, t1 = -b + s;
      if (t1 < 0.0) return -1.0;
      return t0 >= 0.0 ? t0 : t1;
    }
    void medium(float h, out vec3 sR, out float sM, out vec3 e) {
      float dR = exp(-h / uAtm[0].z), dM = exp(-h / uAtm[0].w) * uAtm[1].w;
      float dO = max(0.0, 1.0 - abs(h - uAtm[2].x) / uAtm[2].y) * uAtm[2].z;
      sR = uAtm[3].xyz * dR; sM = uAtm[1].x * dM;
      e = sR + vec3((uAtm[1].x + uAtm[1].y) * dM) + uOzA * dO;
    }
    vec2 tUV(float r, float mu) {
      float Rg = uAtm[0].x, Rt = uAtm[0].y;
      float H = sqrt(Rt * Rt - Rg * Rg), rho = sqrt(max(0.0, r * r - Rg * Rg));
      float disc = r * r * (mu * mu - 1.0) + Rt * Rt;
      float d = max(0.0, -r * mu + sqrt(max(0.0, disc)));
      float dMin = Rt - r, dMax = rho + H;
      return vec2((d - dMin) / (dMax - dMin), rho / H);
    }
    vec3 T(float r, float mu) { return texture2D(uT, tUV(r, mu)).rgb; }
    vec3 MS(float r, float muS) { return texture2D(uMS, vec2((muS + 1.0) * 0.5, (r - uAtm[0].x) / (uAtm[0].y - uAtm[0].x))).rgb; }
    float phaseR(float c) { return 3.0 / (16.0 * PI) * (1.0 + c * c); }
    float phaseM(float c) { float g = uAtm[1].z, g2 = g * g; return 3.0 / (8.0 * PI) * (1.0 - g2) / (2.0 + g2) * (1.0 + c * c) / pow(1.0 + g2 - 2.0 * g * c, 1.5); }
    // the scattered radiance along d from a camera at radius r, for one light (E = its illuminance), N steps
    vec3 skyRadiance(float r, vec3 d, vec3 sun, float E, int N, out vec3 Tpath) {
      float Rg = uAtm[0].x, Rt = uAtm[0].y, mu = d.y;
      float tg = raySphere(r, mu, Rg);
      bool ground = tg >= 0.0;
      float tEnd = ground ? tg : raySphere(r, mu, Rt);
      vec3 L = vec3(0.0); Tpath = vec3(1.0);
      if (tEnd <= 0.0) return L;
      float dt = tEnd / float(N);
      float ct = dot(d, sun), pR = phaseR(ct), pM = phaseM(ct);
      for (int s = 0; s < 48; s++) {
        if (s >= N) break;
        float t = (float(s) + 0.5) * dt;
        vec3 p = vec3(0.0, r, 0.0) + d * t;
        float rr = length(p), h = rr - Rg;
        vec3 sR, e; float sM; medium(h, sR, sM, e);
        float muS = dot(p, sun) / rr;
        float shadow = raySphere(rr, muS, Rg) >= 0.0 ? 0.0 : 1.0;
        vec3 S = (sR * pR + vec3(sM * pM)) * T(rr, muS) * shadow + (sR + vec3(sM)) * MS(rr, muS);
        vec3 seg = (1.0 - exp(-e * dt)) / max(vec3(1e-9), e);
        L += Tpath * S * E * seg;
        Tpath *= exp(-e * dt);
      }
      if (ground) {
        // THE GROUND AT NIGHT (G464 - landed as G461, the "white bar on the horizon" of every night frame): the sky term
        // of the ground's light read MS at max(0, muS) - a sun eleven degrees under the horizon lit the
        // ground as if it stood ON the horizon, 200x the night sky above it (the table read back: 0.52
        // against 2.2e-3 a row higher). The multiple-scattering table takes the sun's true cosine (the
        // path loop above hands it negatives all night); only the direct term keeps the clamp.
        vec3 g = vec3(0.0, r, 0.0) + d * tEnd; float gr = length(g);
        float muS0 = dot(g, sun) / gr, muG = max(0.0, muS0);
        L += Tpath * uAtm[2].w / PI * E * (muG * T(gr, muG) + 0.5 * MS(gr, muS0) * 4.0 * PI * 0.1);
      }
      return L;
    }
    // the sky-view LUT's mapping: u = azimuth / 2pi (from -z, clockwise seen from above), v = 0.5 +/- sqrt(|el| / (pi/2)) / 2
    vec2 skyUV(vec3 d) {
      float el = asin(clamp(d.y, -1.0, 1.0));
      float az = atan(d.x, -d.z);
      float v = 0.5 + 0.5 * sign(el) * sqrt(abs(el) / (0.5 * PI));
      return vec2(az / (2.0 * PI) + 0.5, v);
    }
    vec3 skyDir(vec2 uv) {
      float az = (uv.x - 0.5) * 2.0 * PI;
      float s = uv.y - 0.5, el = sign(s) * (4.0 * s * s) * (0.5 * PI);
      return vec3(cos(el) * sin(az), sin(el), -cos(el) * cos(az));
    }
  `;
  // ---- the sky-view pass ---------------------------------------------------
  const SKYVIEW_FRAG = GLSL_LIB + `
    uniform float uR;            // the camera's radius (km)
    uniform vec3 uSun, uMoon;    // unit vectors
    uniform float uEMoon;        // the moon's illuminance (sun = 1)
    uniform float uESun;         // NIGHT-SUN: the sun's (1; the twilight's weight under -12 deg, 0 from -18: atmo.js twilight())
    varying vec2 vUv2;
    void main() {
      vec3 d = skyDir(vUv2);
      vec3 Tp;
      vec3 L = skyRadiance(uR, d, uSun, uESun, 32, Tp);
      if (uEMoon > 0.0) { vec3 Tm; L += skyRadiance(uR, d, uMoon, uEMoon, 12, Tm); }
      gl_FragColor = vec4(L * uLutGain, Tp.g);
    }`;
  const QUAD_VERT = `varying vec2 vUv2; void main(){ vUv2 = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

  // ---- the aerial-perspective atlas (S4) -------------------------------------
  // Hillaire's froxel volume, made camera-independent for a forward renderer:
  // AP_N slices of DISTANCE (quadratic, 0 .. AP_DMAX km), each a 64 x 32 map of
  // DIRECTION (azimuth x the sky-view's non-linear elevation), laid side by side
  // in one 2048 x 32 target. A texel holds the in-scattered radiance to that
  // distance along that direction (rgb) and the path's transmittance (a). Every
  // material samples it by its own view vector and distance (the splice below),
  // so the far ridge fades into the sky it stands under and the fog wall goes.
  const AP_N = 32, AP_W = 64, AP_H = 32, AP_DMAX = 120.0;   // km
  // THE ATLAS CARRIES THE CLOUDS' SHADOW TILE TOO (CLOUDS C2): the island's ground program already
  // stands at the sampler limit (16), so the clouds' transmittance tile lives in the rows above the
  // aerial-perspective slices of this ONE texture every fogged material already binds - a 512^2
  // tile at row AP_TILE_Y, two rows of gap; apSample() reads the bottom AP_H rows only
  const AP_TILE = 512, AP_TILE_Y = AP_H + 2, AP_ATLAS_H = AP_TILE_Y + AP_TILE;
  // THE MIST'S FIELD (FOG-MIST F2) rides the SAME atlas, in the columns the clouds' tile leaves
  // free: the tile is x [0, 512) of the rows above AP_TILE_Y, so x [512, 512 + MIST_MAP) is ours
  // and no new sampler is needed (the island's ground programs stand at 15 of 16 units - one more
  // texture does not link, measured G424). A texel is (top, density x, H, -) in WORLD METRES.
  const MIST_MAP = 256, MIST_X = AP_TILE, MIST_Y = AP_TILE_Y;
  const AP_FRAG = GLSL_LIB + `
    uniform float uR, uEMoon, uDmax, uESun;
    uniform vec3 uSun, uMoon;
    varying vec2 vUv2;
    void main() {
      float fx = vUv2.x * ${AP_N}.0;
      float k = floor(fx), u = fract(fx);
      vec3 d = skyDir(vec2(u, vUv2.y));
      float dist = uDmax * pow((k + 0.5) / ${AP_N}.0, 2.0);
      float Rg = uAtm[0].x, Rt = uAtm[0].y, mu = d.y, r = uR;
      float tg = raySphere(r, mu, Rg);
      float tEnd = tg >= 0.0 ? tg : raySphere(r, mu, Rt);
      tEnd = min(tEnd, dist);
      vec3 L = vec3(0.0), Tp = vec3(1.0);
      if (tEnd > 0.0) {
        float dt = tEnd / 12.0;
        float cs = dot(d, uSun), pRs = phaseR(cs), pMs = phaseM(cs);
        float cm = dot(d, uMoon), pRm = phaseR(cm), pMm = phaseM(cm);
        for (int s = 0; s < 12; s++) {
          float t = (float(s) + 0.5) * dt;
          vec3 p = vec3(0.0, r, 0.0) + d * t;
          float rr = length(p), h = rr - Rg;
          vec3 sR, e; float sM; medium(h, sR, sM, e);
          float muS = dot(p, uSun) / rr;
          float shadow = raySphere(rr, muS, Rg) >= 0.0 ? 0.0 : 1.0;
          vec3 S = uESun * ((sR * pRs + vec3(sM * pMs)) * T(rr, muS) * shadow + (sR + vec3(sM)) * MS(rr, muS));
          if (uEMoon > 0.0) { float muM = dot(p, uMoon) / rr; float shm = raySphere(rr, muM, Rg) >= 0.0 ? 0.0 : 1.0;
            S += uEMoon * ((sR * pRm + vec3(sM * pMm)) * T(rr, muM) * shm + (sR + vec3(sM)) * MS(rr, muM)); }
          vec3 seg = (1.0 - exp(-e * dt)) / max(vec3(1e-9), e);
          L += Tp * S * seg;
          Tp *= exp(-e * dt);
        }
      }
      gl_FragColor = vec4(L * uLutGain, Tp.g);
    }`;
  // THE ONE SPLICE (RENDERER-DECISION §4k rule 3). three lays its fog on AFTER
  // the tone map, in display space (r186: opaque -> tonemapping -> colorspace ->
  // fog), so a physical in-scatter cannot live in fog_fragment: it goes at the
  // head of tonemapping_fragment, where gl_FragColor is still linear radiance,
  // guarded by USE_FOG (a material's own `fog` flag, and a scene with a fog
  // object) and by the shared flag uAtmoAP.z (the world sets it; the shed,
  // which keeps its dark-wall smoothstep, clears it). fog_vertex exports the
  // view-space position; the fragment rebuilds the world view ray from it
  // through viewMatrix (rigid: the transpose is the inverse rotation).
  const AP_PARS_VERT = `varying vec3 vAtmoV;`;
  const AP_VERT = `vFogDepth = - mvPosition.z; vAtmoV = mvPosition.xyz;`;
  // THE MIST's GLSL and the atlas sample stand alone (CLOUDS C1: the cloud march applies the same
  // aerial perspective and the same mist to a cloud at its own distance - ATMO.GLSL hands them over)
  // FOREST-MIST (prototype, futureDesigns/FOREST-MIST-STUDY-2026-11.md): only under ?fmist - off, every string below
  // and the lanes' array are exactly what they were
  const FM_ON = typeof FMIST !== 'undefined' && FMIST.ON;
  const FM_VEIL = FM_ON && FMIST.C;
  const MIST_GLSL = `
    // THE MIST (SKY S7): an exponential height layer over the world - density rho0 (per metre)
    // below its top yTop, decaying over H above it - integrated in closed form along the ray
    // (piecewise at the top plane), lit by the day (uMist[1].rgb: sun x T + sky at the mist, on
    // the dome's scale) with a forward peak toward the sun. uMist[0] = (rho0, yTop, H, on),
    // uMist[1] = (colour rgb, forward strength), uMist[2] = (sun dir xyz, 0). World metres.
    // uMist[3] = (rhoC, base, top, 0): IN CLOUD (CLOUDS C4) - the layer the eye is in, as a uniform slab
    // between two heights (its density the field's at the eye); the white-out is the mist's own machinery
    //
    // F2 - THE MIST ON THE LAND. uMist[4] = (eye xyz, march steps N - 0 means the closed form),
    // uMist[5] = (field origin x, z, 1/field size, the band's CEILING in metres: the highest top
    // plus a few scale heights, above which the layer contributes nothing and the march is skipped),
    // uMist[6] = (drift x, z, 1/bank size, patchiness). With N <= 1 the
    // closed form below runs EXACTLY as it always has (a flat, world-wide slab, bit-identical);
    // with N > 1 the ray is MARCHED through a layer whose top and thickness come from a 2-D field
    // (the valley floors and the water, baked once per world) and whose density is modulated by a
    // drifting noise - so it pools in the hollows, the ridges stand out of it, and a bank has a
    // near face you fly into. The march is bounded to the slice of the ray that is actually inside
    // the layer's band, which is what keeps it affordable at 10 km.
    uniform vec4 uMist[7];
    float atmoFwdK = 1.0;   // LOOK-HALO: the mist's forward peak, x (1 - the sun hidden) in the land's splice only (the dome and the clouds keep 1)
    float slabLen(float y0, float dy, float D, float yb, float yt) {   // the length of [0, D] along the ray inside the slab
      if (abs(dy) < 1e-5) return (y0 >= yb && y0 <= yt) ? D : 0.0;
      float ta = (yb - y0) / dy, tb = (yt - y0) / dy;
      float t0 = max(0.0, min(ta, tb)), t1 = min(D, max(ta, tb));
      return max(0.0, t1 - t0);
    }
    float mistAbove(float ya, float dy, float ta, float tb, float H) {   // optical depth over [ta, tb] above the top, density exp(-(y - yTop)/H)
      if (abs(dy) < 1e-4) return (tb - ta) * exp(-ya / H);
      return (H / dy) * (exp(-(ya + dy * ta) / H) - exp(-(ya + dy * tb) / H));
    }
    float mistOD(float y0, float dy, float D) {
      float rho0 = uMist[0].x, yTop = uMist[0].y, H = max(1.0, uMist[0].z);
      float ya = y0 - yTop, y1 = ya + dy * D;
      if (ya <= 0.0 && y1 <= 0.0) return rho0 * D;
      if (ya > 0.0 && y1 > 0.0) return rho0 * mistAbove(ya, dy, 0.0, D, H);
      float ts = -ya / dy;                                    // the crossing of the top plane
      if (ya <= 0.0) return rho0 * (ts + mistAbove(ya, dy, ts, D, H));
      return rho0 * (mistAbove(ya, dy, 0.0, ts, H) + (D - ts));
    }
    // THE FIELD: (top, density x, H, -) at a world xz, from the atlas's own columns. Clamped half a
    // texel inside its region so the bilinear tap never bleeds into the clouds' tile beside it.
    // The sampler is declared by AP_SAMPLE_GLSL wherever the two travel together (the splice, the
    // cloud march); the dome carries this block ALONE, so it declares it there - #ifndef keeps the
    // one declaration rule in both cases.
    #ifndef ATMO_AP_SAMPLER
    #define ATMO_AP_SAMPLER
    uniform sampler2D uApAtlas;
    #endif
    vec4 mistField(vec2 xz) {
      vec2 uv = clamp((xz - uMist[5].xy) * uMist[5].z, 0.0, 1.0);
      vec2 t = vec2((${MIST_X}.0 + 0.5 + uv.x * ${MIST_MAP - 1}.0) / ${AP_N * AP_W}.0,
                    (${MIST_Y}.0 + 0.5 + uv.y * ${MIST_MAP - 1}.0) / ${AP_ATLAS_H}.0);
      return texture2D(uApAtlas, t);
    }
    // THE PATCHES: analytic, not a texture - a tap costs a unit we do not have and the atlas does
    // not wrap, while two octaves of value noise cost ALU we measured to be free (FOG-MIST SS1c).
    float mistH21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
    float mistVN(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mistH21(i), mistH21(i + vec2(1.0, 0.0)), f.x),
                 mix(mistH21(i + vec2(0.0, 1.0)), mistH21(i + vec2(1.0, 1.0)), f.x), f.y);
    }
    float mistPatch(vec2 xz) {
      if (uMist[6].w <= 0.0) return 1.0;
      vec2 p = (xz - uMist[6].xy) * uMist[6].z;                  // drifted downwind, scaled to the bank size
      float n = 0.62 * mistVN(p) + 0.38 * mistVN(p * 2.7 + 11.3);
      // x2, not x1.7: smoothstep's mean over the noise is ~0.5, so this AVERAGES ONE and the
      // patches redistribute the day's fog instead of quietly thinning it. Patchiness must not
      // change how much mist the day has - that number is the day's own (Koschmieder, SS2a).
      return mix(1.0, smoothstep(0.15, 0.85, n) * 2.0, uMist[6].w);
    }
${FM_VEIL ? FMIST.GLSL(AP_N * AP_W, AP_ATLAS_H, AP_TILE_Y) : ''}
    // THE MARCH: the optical depth with a top and a density that vary over the ground. Only the
    // slice of the ray inside [ground, the field's highest top + 5H] is walked; outside it the
    // layer contributes nothing and a sample there is a sample wasted.
    float mistODField(vec3 o, vec3 d, float D) {
      float N = uMist[4].w;
      float yHi = uMist[5].w;                                    // the band's ceiling, baked with the field
      float t0 = 0.0, t1 = D;
      if (abs(d.y) > 1e-5) {                                     // clip the ray to y <= yHi (below it the ground stops us)
        float tc = (yHi - o.y) / d.y;
        if (d.y > 0.0) t1 = min(t1, max(0.0, tc)); else t0 = max(t0, max(0.0, tc));
      } else if (o.y > yHi) return 0.0;
      if (t1 <= t0) return 0.0;
      float od = 0.0, dt = (t1 - t0) / N;
      for (int i = 0; i < 16; i++) {
        if (float(i) >= N) break;
        vec3 p = o + d * (t0 + (float(i) + 0.5) * dt);
        vec4 f = mistField(p.xz);
        float H = max(1.0, f.z), h = p.y - f.x;
        float dens = uMist[0].x * f.y * (h <= 0.0 ? 1.0 : exp(-h / H));
        // the patches cost ~3x the field's tap (measured: 6 samples = +0.8 ms without them,
        // +3.3 ms with), and on a long ray MOST samples sit above the layer where the density is
        // already nothing. Buying the noise only where it can be seen is the whole optimisation.
        if (dens > 1e-6) od += dens * mistPatch(p.xz) * dt;
      }
      return od;
    }
    // col -> col through the mist along world dir d for D metres from the eye at y0
    vec3 mistApply(vec3 col, vec3 d, float D, float y0) {
      if (uMist[0].w < 0.5 || (uMist[0].x <= 0.0 && uMist[3].x <= 0.0${FM_ON ? ' && uMist[8].w < 0.5' : ''})) return col;
      float od = uMist[0].x <= 0.0 ? 0.0
               // the eye's XZ is a uniform (the signature carries only y0, and every caller - the
               // splice, the dome, the cloud march - passes the same eye's height in it)
               : (uMist[4].w > 1.5 ? mistODField(vec3(uMist[4].x, y0, uMist[4].z), d, D)
                                   : mistOD(y0, d.y, D));
      if (uMist[3].x > 0.0) od += uMist[3].x * slabLen(y0, d.y, D, uMist[3].y, uMist[3].z);
${FM_VEIL ? '      float odP = fmOD(vec3(uMist[4].x, y0, uMist[4].z), d, D);   // FOREST-MIST (?fmist): the pockets\n' : ''}      float T = exp(-od${FM_VEIL ? ' - odP' : ''});
      float fwd = 1.0 + uMist[1].w * atmoFwdK * pow(max(0.0, dot(d, uMist[2].xyz)), 8.0);
${FM_VEIL ? '      vec3 Lin = (od * uMist[1].rgb * fwd + odP * fmCol(d)) / max(1e-6, od + odP);   // two media, each its own light (the pockets: the beam, fmCol)\n      return col * T + Lin * (1.0 - T);\n' : ''}
      return col * T + uMist[1].rgb * fwd * (1.0 - T);
    }`.replace(FM_ON ? 'uniform vec4 uMist[' + '7];' : '\u0000', 'uniform vec4 uMist[' + '13];');   // FOREST-MIST's lanes, only when it is on (off: the text as it was)
  // apSample(d, distKm): the atlas at a world direction and a distance (the splice's own read, and the clouds')
  const AP_SAMPLE_GLSL = `
    #ifndef ATMO_AP_SAMPLER
    #define ATMO_AP_SAMPLER
    uniform sampler2D uApAtlas;
    #endif
    uniform vec2 uApK;         // x: the aerial perspective's optical-depth scale (1 = the atlas as baked; LOOK-1 8 Nov); y: the sun hidden from the eye by terrain (LOOK-HALO, 0 = seen)
    uniform vec4 uAtmoAP;      // x: the radiance scale (K_SUN x unit), y: dmax (km), z: on/off, w: the tables' gain (A6: the night's stops)
    vec4 apSample(vec3 d, float dist) {
      float el = asin(clamp(d.y, -1.0, 1.0)), az = atan(d.x, -d.z);
      float v = 0.5 + 0.5 * sign(el) * sqrt(abs(el) / 1.57079632679);
      float u = az / 6.28318530718 + 0.5;
      float s = sqrt(clamp(dist / uAtmoAP.y, 0.0, 1.0)) * ${AP_N}.0 - 0.5;
      float k0 = floor(s), f = s - k0;
      float k1 = min(k0 + 1.0, ${AP_N}.0 - 1.0);
      float uu = clamp(u, 0.5 / ${AP_W}.0, 1.0 - 0.5 / ${AP_W}.0);
      v = clamp(v * ${AP_H}.0, 0.5, ${AP_H}.0 - 0.5) / ${AP_ATLAS_H}.0;   // the AP rows of the shared atlas
      vec4 a = k0 < 0.0 ? vec4(0.0, 0.0, 0.0, 1.0) : texture2D(uApAtlas, vec2((k0 + uu) / ${AP_N}.0, v));
      vec4 b = texture2D(uApAtlas, vec2((k1 + uu) / ${AP_N}.0, v));
      vec4 r = mix(a, b, f); r.rgb /= max(1.0, uAtmoAP.w);   // the table's gain taken back out
      return r;
    }
    // THE HAZE FROM THE WEATHER (LOOK-1 8 Nov): uApK.x times the air along the same ray - T^k, and the in-scatter of
    // that one medium on the same path (Koschmieder: L = L_inf (1 - T), so L_k = L (1 - T^k) / (1 - T)). k = 1 is
    // the atlas exactly as baked. Every reader of apSample goes through this, or its haze disagrees with the rest.
    vec4 apScaled(vec4 ap) {
      float T = pow(max(ap.a, 1e-6), uApK.x);
      return vec4(ap.rgb * ((1.0 - T) / max(1.0 - ap.a, 1e-4)), T);
    }`;
  const AP_PARS_FRAG = `
    varying vec3 vAtmoV;
    ` + AP_SAMPLE_GLSL + MIST_GLSL + `
    vec4 atmoAP() { return apSample(normalize((vec4(vAtmoV, 0.0) * viewMatrix).xyz), length(vAtmoV) * 0.001); }`;
  // TWO GATES, NOT ONE (F3). The aerial perspective is the SKY's and wants a world to be under;
  // the mist is a MEDIUM and wants only a density - so a ROOM is a medium with no sky, and the
  // shed can have an honest haze instead of three's smoothstep to near-black. Splicing them apart
  // is what retires the last legacy fog in the tree.
  const AP_APPLY = `
    #ifdef USE_FOG
    if (uAtmoAP.z > 0.5) {
      vec4 ap = apScaled(atmoAP());
      // LOOK-HALO (the user 13 Nov on the golden lake: "the halo ... still feels like it's going through [the mountain]"): the atlas's
      // in-scatter knows the Earth's shadow, not the terrain's - so the Mie forward lobe of a sun behind the ridge lit the air in front of it,
      // the air that ridge shades. On the land, the sunward lobe (cos^8 round the sun) goes with the sun hidden from the eye (uApK.y, app.js);
      // the haze away from the sun, and the sky over the ridge (the dome), stay as they were
      if (uApK.y > 0.0) ap.rgb *= 1.0 - uApK.y * pow(max(0.0, dot(normalize((vec4(vAtmoV, 0.0) * viewMatrix).xyz), uMist[2].xyz)), 8.0);
      gl_FragColor.rgb = gl_FragColor.rgb * ap.a + ap.rgb * uAtmoAP.x * gl_FragColor.a;
    }
    atmoFwdK = 1.0 - uApK.y;
    gl_FragColor.rgb = mistApply(gl_FragColor.rgb, normalize((vec4(vAtmoV, 0.0) * viewMatrix).xyz), length(vAtmoV), cameraPosition.y);
    #endif
  `;
  // THE LEGACY FOG IS GONE (F3). `Fog(0x1a1712, 40, 120)` in the shed was its last user: a
  // smoothstep to near-black in DISPLAY space, which made the same aeroplane read darker on the
  // shed floor than on the apron for no physical reason (POST-FX SS3, the one-light-contract).
  // The room is a medium now - a density between the floor and the roof, through mistApply, in
  // linear radiance like everything else - so `fog_fragment` is emptied rather than replaced and
  // there is ONE path through the fog chunks instead of two.
  const AP_FOG_FRAG = '';
  const apScalars = new Float32Array([1, AP_DMAX, 0, 0]);    // shared by REFERENCE through every material's clone
  const mistScalars = new Float32Array(FM_ON ? 52 : 28);                    // [rho0, yTop, H, on | colour rgb, fwd | sun xyz, 0 | rhoC, base, top, 0 (in cloud, CLOUDS C4)
  // G2620 THE PRE-EXPOSURE: a switch rescales the dome's scale and its copies in the frame it happens (the update copies
  // U.scale into the aerial perspective and the mist BEFORE applyDay writes it - without this the switch frame's haze
  // would carry the old unit); applyDay then writes the same value from the day
  if (typeof LIGHT_RIG !== 'undefined' && LIGHT_RIG.onPre) LIGHT_RIG.onPre((P, old) => { const r = P / old; U.scale.value *= r; apScalars[0] = U.scale.value; for (let i = 4; i < 7; i++) mistScalars[i] *= r; });
                                                              //  | eye xyz, march N | field origin xz, 1/size, band ceiling | drift xz, patch scale, patchiness  (F2)]
  const HALO_OFF = typeof location !== 'undefined' && /[?&]halo=0/.test(location.search || '');   // LOOK-HALO off switch: master to the bit
  const apK_ = new Float32Array([1, 0]);                     // LOOK-1: the aerial perspective's optical-depth scale (x), by reference like apScalars
  // THE HAZE FROM THE WEATHER (LOOK-1, 8 Nov 2026). The atlas is baked from the day's TURBIDITY on Hillaire's Mie
  // (mieK above), and at the default T2.8 its sea-level extinction is 0.0246 /km - a Koschmieder visibility of 159 km.
  // The SAME day states 48 km (07_day.js: visibilityKm = 375 / T^2, less in humid air), so the picture was 3.3x
  // clearer than its own weather (4.5x at T4, 7.6x at T10), and nothing changed with the humidity at all. Here the
  // weather's extinction (3.912 / the column visibility: the climate's, a front's murk included, else the day's) over
  // the atlas's own is the optical-depth scale k, every frame. The mist layer is NOT in it - it is a second medium
  // (07_day.js), applied after.
  //   gain   THE DIAL: 1 = the weather's own visibility (k 3.3 on the default day - the user's pick, 8 Nov, against
  //          the A/B sheets). 1.5 is the hazier summer the user called "OK too" (~5x, ~30 km). ?haze=<gain> in the URL.
  //   force  a fixed k for a rig (ATMO.apK(k); ATMO.apK('auto') gives it back to the weather). 1 = the old picture.
  //   k, visKm   what was applied this frame, and from which visibility (read-only)
  const HAZE = { gain: 1, force: null, k: 1, visKm: null, kMax: 64 };
  try { const v = new URLSearchParams(location.search).get('haze'); if (v !== null && v !== '' && isFinite(+v)) HAZE.gain = Math.max(0, +v); } catch (e) {}
  const apUniforms = { uApAtlas: { value: null }, uAtmoAP: { value: apScalars }, uMist: { value: mistScalars }, uApK: { value: apK_ } };
  // THE MIST'S DIALS: on/off (the GRAPHICS menu), the density as a multiplier over the day's own
  // (`day.mistRho0`, derived in 07_day.js - saturated air sees 1.2 km), its top (m ASL)
  // and thickness (m), the forward peak. F8's atmosphere fold writes these.
  let mistWarned = false;                                    // the density's one-shot complaint (below)
  const MIST = { on: true, k: 1, top: 60, H: 18, fwd: 0.8, rhoDay: 0, get rho0() { return this.rhoDay * this.k; },
    cloud: { rho: 0, base: 0, top: 0 },                         // the slab the eye is in (clouds.js writes it)
    // F2: `relief` lifts the layer off one world altitude and onto the land (0 = the flat slab,
    // bit-identical to every picture taken before it); `patch` gives it banks with faces;
    // `steps` is the march (0/1 = the closed form). `top` becomes the height ABOVE the local
    // floor once relief is on, which is what it always meant on flat ground.
    relief: 0, patch: 0, steps: 6, bankM: 900, driftK: 1, blH: 200,
    // F3: a ROOM - a slab between floor and roof with its own light, set by whoever owns the room
    // (the shed). While it is set the day's ground mist is off and the slab's colour is the room's,
    // because there is no sky in here to take a colour from.
    room: null,
    field: null };                                              // { tex, x0, z0, inv, yHi, ms } from bakeField()
  let installed = false;
  function install() {
    if (installed || typeof THREE === 'undefined' || !THREE.ShaderChunk || !THREE.ShaderLib) return false;
    if (typeof window !== 'undefined' && window.FLYDIY_RENDERER && window.FLYDIY_RENDERER.isWebGPURenderer) return false;   // the node renderer reads no chunk
    const SC = THREE.ShaderChunk;
    SC.fog_pars_vertex = (SC.fog_pars_vertex || '') + '\n' + AP_PARS_VERT;
    SC.fog_vertex = '#ifdef USE_FOG\n' + AP_VERT + '\n#endif\n';
    SC.fog_pars_fragment = (SC.fog_pars_fragment || '') + '\n#ifdef USE_FOG\n' + AP_PARS_FRAG + '\n#endif\n';
    SC.fog_fragment = AP_FOG_FRAG;
    SC.tonemapping_fragment = AP_APPLY + '\n' + (SC.tonemapping_fragment || '');
    for (const k of ['basic', 'lambert', 'phong', 'standard', 'physical', 'toon', 'matcap', 'points', 'sprite']) {  // pre-ok: a list of material kinds, not a writer
      const lib = THREE.ShaderLib[k]; if (lib && lib.uniforms) { lib.uniforms.uAtmoAP = apUniforms.uAtmoAP; lib.uniforms.uMist = apUniforms.uMist; lib.uniforms.uApK = apUniforms.uApK; }
    }
    // EVERY MATERIAL TAKES THE SAMPLER, a hook of its own or not (G432.2, the user: "check why the
    // houses don't render"): the prototype's onBeforeCompile is an ACCESSOR - a material's own hook is
    // kept aside and served back wrapped in inject(); three reads the property at compile time and for
    // the program cache key (customProgramCacheKey = onBeforeCompile.toString()), so the wrapper's
    // toString carries the hook's own text. Before this the world pack's generators (the houses, the
    // big buildings, the towers, the mill) hooked their materials without inject and DREW NOTHING in
    // the game: a sampler never given a unit shares unit 0 with the map, and a draw whose samplers
    // disagree on a unit is refused whole by GL - no error on the console, no shader diagnostic, the
    // yards around them fine. A hook that still calls inject itself is harmless (inject is idempotent).
    const proto = THREE.Material.prototype;
    const WRAP = new WeakMap();
    const injectOnly = function (sh) { inject(sh); };
    injectOnly.toString = () => 'atmo.inject';
    Object.defineProperty(proto, 'onBeforeCompile', {
      configurable: true,
      get() {
        const f = this._atmoHook;
        if (!f) return injectOnly;
        let w = WRAP.get(f);
        if (!w) { w = function (sh, r) { inject(sh); return f.call(this, sh, r); }; w.toString = () => 'atmo.inject+' + f.toString(); WRAP.set(f, w); }
        return w;
      },
      set(f) { this._atmoHook = (f && f !== injectOnly) ? f : null; },   // a copy of the bare inject is no hook: wrapping it keys one source twice
    });
    installed = true;
    return true;
  }
  // inject(shader): the atlas sampler (a render-target texture cannot ride ShaderLib: cloneUniforms nulls it) - idempotent, text-guarded
  function inject(sh) {
    if (!sh || !sh.uniforms || sh.uniforms.uApAtlas) return;
    if (!/fog_pars_fragment|USE_FOG/.test(sh.fragmentShader || '')) return;
    sh.uniforms.uApAtlas = apUniforms.uApAtlas;
    if (!sh.uniforms.uAtmoAP) sh.uniforms.uAtmoAP = apUniforms.uAtmoAP;
    if (!sh.uniforms.uMist) sh.uniforms.uMist = apUniforms.uMist;
    if (!sh.uniforms.uApK) sh.uniforms.uApK = apUniforms.uApK;
    if (typeof CLOUDS !== 'undefined' && CLOUDS.inject) CLOUDS.inject(sh);   // the clouds' shadow sampler rides the same two paths (C2)
    if (typeof SHADOW_NEAR !== 'undefined' && SHADOW_NEAR.inject) SHADOW_NEAR.inject(sh);   // the craft's near map flag (A6)
  }
  function setAP(on) { apScalars[2] = on ? 1 : 0; }
  function apK(k) {
    if (k === 'auto' || k === false) HAZE.force = null;
    else if (k != null && isFinite(+k)) { HAZE.force = Math.max(0, +k); apK_[0] = HAZE.force; }
    return apK_[0];
  }
  const _medH = { sR: [0, 0, 0], sM: 0, e: [0, 0, 0] };
  function hazeK(day) {
    if (HAZE.force != null) { HAZE.visKm = null; return HAZE.force; }
    if (!day) return 1;
    const CL = typeof CLIMATE_LINK !== 'undefined' && CLIMATE_LINK.pub ? CLIMATE_LINK.pub.haze : null;
    const vis = (CL && CL.column && CL.column.visibilityKm > 0) ? CL.column.visibilityKm : day.visibilityKm;
    HAZE.visKm = vis > 0 ? vis : null;
    if (!(vis > 0)) return 1;
    medium(0, _medH);                                          // the atlas's own air at sea level (green, per km)
    return Math.min(HAZE.kMax, HAZE.gain * (3.912 / vis) / Math.max(1e-6, _medH.e[1]));
  }

  // ---- the dome ------------------------------------------------------------
  // The sky-view sample, the sun and moon discs from the transmittance, the
  // stars. Radiance x uScale (= K_SUN, sky_light.js), then three's own tone
  // map and output encoding - the dome is LIT like the ground it meets.
  const STAR_FIELD_GLSL = `
    // STAR-DIRECT (the user 15 Nov: the reflected stars "still much too big"): the star field as ONE function - the dome calls it along its
    // view ray, the water along its own reflected ray at the screen's resolution (ATMO.GLSL.STARS): the same stars, the same size, in both.
    // d: the world direction; pxA: the pixel's footprint (rad); wash: the moon's; pts 0 = the band only (no points); fCap: a star's flux cap.
    // Returns the points' radiance per unit uStars (rgb) and the Milky Way's band weight (a). Its uniforms: uStarM, uStarMag, uStarA, uStarK.
    float stHash13(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
    float stNoise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(stHash13(vec3(i, 7.0)), stHash13(vec3(i + vec2(1.0, 0.0), 7.0)), f.x), mix(stHash13(vec3(i + vec2(0.0, 1.0), 7.0)), stHash13(vec3(i + 1.0, 7.0)), f.x), f.y); }
    vec4 starField(vec3 d, float pxA, float wash, float pts, float fCap) {
      vec3 q = uStarM * d;                                          // the sky's frame (the mirror's pass and the shed's room read the same)
      vec3 aD = abs(q); vec2 fuv; vec3 fax; float fsg;
      if (aD.x >= aD.y && aD.x >= aD.z) { fuv = q.yz / aD.x; fax = vec3(1.0, 0.0, 0.0); fsg = sign(q.x); }
      else if (aD.y >= aD.z) { fuv = q.xz / aD.y; fax = vec3(0.0, 1.0, 0.0); fsg = sign(q.y); }
      else { fuv = q.xy / aD.z; fax = vec3(0.0, 0.0, 1.0); fsg = sign(q.z); }
      const float STAR_N = 900.0, STAR_P = 0.047;
      vec2 sq = (atan(fuv) * 1.2732395 * 0.5 + 0.5) * STAR_N;     // equal-angle: atan(uv) x 4 / pi, into cells
      vec2 sc = floor(sq);
      float cellA = 1.5707963 / STAR_N;                            // a cell, radians (at the face's centre; ~0.7 of it at a corner)
      float sr = min(max(uStarK.y, uStarK.x * pxA), 0.7 * cellA);
      // STAR_LVL: the field at 0.03 of the old one's light (STAR-LOVE, 8 Nov: the old stars were 30 x over the screen's white)
      const float STAR_LVL = 0.03;
      float sK0 = STAR_LVL * 3.0 / 3.14159265 * 1.5e-5 * 0.015 * (12.5663706 / (6.0 * STAR_N * STAR_N)) / STAR_P;   // over each star's own r^2
      // THE MILKY WAY: galactic (l, b) of q (the J2000 equatorial -> galactic rotation; the 26 years of precession since are a third of a degree)
      vec3 gq = vec3(dot(vec3(-0.0548755604, -0.8734370902, -0.4838350155), q),
                     dot(vec3( 0.4941094279, -0.4448296300,  0.7469822445), q),
                     dot(vec3(-0.8676661490, -0.1980763734,  0.4559837762), q));
      float gl = atan(gq.y, gq.x), gb = asin(clamp(gq.z, -1.0, 1.0));
      float wB = 0.07 + 0.10 * exp(-gl * gl / 0.8);                                   // the half-width, rad: ~4 deg at the anticentre, ~10 at the core
      float iB = 0.30 + 0.70 * exp(-gl * gl / 1.2) + 0.25 * exp(-(gl - 1.4) * (gl - 1.4) / 0.15);   // the core (Sagittarius) + Cygnus
      float band = iB * exp(-(gb / wB) * (gb / wB));
      if (uStarMag.w > 0.0 && band > 0.01 && abs(gl) < 2.6) {     // THE DUST (the low presets set w 0: a smooth band, no hashes)
        float rz = (gb - 0.025) / 0.03;
        float rift = exp(-rz * rz) * smoothstep(-0.55, -0.25, gl) * (1.0 - smoothstep(1.35, 1.6, gl));   // the Great Rift, Cygnus -> Sagittarius
        vec2 np = vec2(gl, gb) * 9.0;
        float fb = 0.5 * stNoise2(np) + 0.3 * stNoise2(np * 2.3 + 7.1) + 0.2 * stNoise2(np * 5.1 + 3.7);
        float mz = gb / (1.3 * wB);
        float mot = mix(1.0, smoothstep(0.25, 0.75, fb), 0.65 * exp(-mz * mz) * (1.0 - smoothstep(2.2, 2.6, abs(gl))));
        band *= mix(1.0, (1.0 - 0.8 * rift) * mot, uStarMag.w);
      }
      if (pts < 0.5) return vec4(0.0, 0.0, 0.0, band);
      float Pc = STAR_P * (1.0 + 2.5 * band);                      // the band's denser faint stars (the pixel's band for its 3 x 3: a cell is 0.1 deg)
      float sA = uStarA, aR = 1.0 - pow(uStarMag.x, -sA);                                        // the power law's inverse and its mean (in Fmin)
      float nR = abs(sA - 1.0) < 0.01 ? log(uStarMag.x) / aR : sA / (1.0 - sA) * (pow(uStarMag.x, 1.0 - sA) - 1.0) / aR;
      vec3 sAcc = vec3(0.0);
      vec3 fid = fax * (fsg + 2.0);
      for (int sj = -1; sj <= 1; sj++) for (int si = -1; si <= 1; si++) {
        vec2 cc = sc + vec2(float(si), float(sj));
        if (cc.x < 1.0 || cc.y < 1.0 || cc.x > STAR_N - 2.0 || cc.y > STAR_N - 2.0) continue;
        vec3 key = vec3(cc, dot(fid, vec3(1.0, 5.0, 25.0)));
        float h = stHash13(key);
        if (h < 1.0 - Pc) continue;
        vec2 jt = vec2(stHash13(key + 31.0), stHash13(key + 57.0));
        vec2 su = tan(((cc + jt) / STAR_N * 2.0 - 1.0) * 0.78539816);   // the star's place on the face (uv), back from equal-angle
        vec3 sd = fax.x > 0.5 ? vec3(fsg, su.x, su.y) : (fax.y > 0.5 ? vec3(su.x, fsg, su.y) : vec3(su.x, su.y, fsg));
        float u = stHash13(key + 71.0) * (h < 1.0 - STAR_P ? 0.5 : 1.0);   // the flux quantile (the band's extra stars from the faint half)
        float f = pow(1.0 - u * aR, -1.0 / sA) / nR;                    // the flux / the mean: N(>F) ~ F^-a
        f = min(f, fCap);   // the mirror's pass (its stars x10): a bright star's reflection, blurred by the water, kept under the screen's white - no coin on the near water
        float srs = min(sr * max(1.0, pow(f, uStarMag.y)), 0.7 * cellA);
        vec3 dq = q - normalize(sd);
        float x2 = dot(dq, dq) / (srs * srs);
        if (x2 >= 1.0) continue;
        float b = 0.35 * f / (srs * srs);                                // 0.35: STAR-LOVE's mean b - the field's light kept
        // G2600: THE MOON WASHES THE FAINT STARS OUT - under a full moon the eye's limiting magnitude falls from ~6.5 to ~4.5: the faint (low u)
        // go first, the full moon leaves the brightest 30 % (most of the light). By day the term is already 0 (the sky hides every star).
        b *= smoothstep(0.7 * wash, 0.7 * wash + 0.12, u);
        float h3 = stHash13(key + 83.0);
        vec3 sc3 = h3 < 0.10 ? vec3(0.72, 0.82, 1.0) : (h3 < 0.65 ? vec3(1.0) : (h3 < 0.87 ? vec3(1.0, 0.93, 0.80) : vec3(1.0, 0.78, 0.58)));
        sc3 /= dot(sc3, vec3(0.2126, 0.7152, 0.0722));                  // the colour keeps the star's light
        float w = 1.0 - x2;
        sAcc += mix(vec3(1.0), sc3, smoothstep(0.5, 8.0, f)) * b * w * w;
      }
      return vec4(sAcc * sK0, band);
    }
`;
  const DOME_FRAG = `
    uniform sampler2D uSky, uT2;
    uniform vec4 uAtm2;           // Rg, Rt, sunRad, moonRad
    uniform float uR, uScale, uEMoon, uStars, uFrame;   // uFrame: the room's yaw onto the world's frame (the shed is a quarter turn)
    uniform mat3 uStarM;   // STAR-SKY: the game frame -> the sky's own (equatorial): rows RA 0h, RA 6h, the pole - it turns with the island's sidereal time (update())
    uniform vec4 uStarMag; uniform float uStarA; uniform float uStarPts, uSkyA; // STAR-SKY: uStarA the counts' slope N(>F) ~ F^-a (a < 1: the light in the few bright stars, the many faint ones under the eye's threshold); x the flux range Fmax/Fmin, y the disc's growth r ~ f^y, z the Milky Way's glow (1 = the field's mean radiance at the core), w its dust (0 = a smooth band)
    uniform vec2 uStarK;   // STAR-LOVE: x the star disc's radius in pixels' footprints (the mirror's pass sets its own), y its least radius, radians
    uniform float uGlare, uEyeY, uLutGain;                // the corona's strength (S7); the eye's height for the mist; the tables' gain (A6)
    uniform vec4 uMoonP;  // NIGHT-SUN: the PROBE's moon - rgb the moonlight's own colour x its transmittance, a the share of it the disc takes (0: the disc's own colour; the screen's dome: 0)
    uniform vec4 uSeen;   // NIGHT-SUN (atmo.js THE LIGHT SEEN): x / y the sun's / the moon's disc seen (the screen: 1, the terrain is drawn over it; the probe: the eye's terrain share), z / w their coronas' (x the disc's share over the horizon)
    // THE VEIL (CLOUDS C4): cirrus / cirrostratus - a 2D noise sheet at uVeil.w metres, its coverage
    // uVeil.x (a threshold on the noise like the weather map's), drifted by uVeil.yz, optically thin:
    // L += (sun x T at the sheet x a forward phase + the sky's radiance there) x (1 - exp(-tau))
    uniform vec4 uVeil; uniform vec3 uVeilSun, uVeilSky;
    float vhash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(vhash(i), vhash(i + vec2(1.0, 0.0)), f.x), mix(vhash(i + vec2(0.0, 1.0)), vhash(i + vec2(1.0, 1.0)), f.x), f.y); }
    float vfbm(vec2 p) { return vnoise(p) * 0.5 + vnoise(p * 2.03 + 7.1) * 0.25 + vnoise(p * 4.07 + 3.3) * 0.125 + vnoise(p * 8.1 + 1.7) * 0.0625; }
    vec3 veil(vec3 d, vec3 sunDir) {
      if (uVeil.x <= 0.0 || d.y < 0.015) return vec3(0.0);
      vec2 p = d.xz * (uVeil.w / d.y) + uVeil.yz;               // the sheet's plane, drifted
      float n = vfbm(p / 60000.0) * 0.6 + vfbm(p / 9000.0 + 11.0) * 0.4;   // sheets of 60 km, streaks of 9 km
      float v = smoothstep(1.0 - uVeil.x, 1.0 - uVeil.x + 0.4, n * 1.2 - 0.1);
      float tau = 0.6 * v / max(d.y, 0.12);                     // the path through a thin sheet lengthens toward the horizon
      float c = dot(d, sunDir), g = 0.55;
      float ph = (1.0 - g * g) / (12.5663706 * pow(1.0 + g * g - 2.0 * g * c, 1.5)) * 8.0;   // a forward lobe, 8x the isotropic
      return (uVeilSun * ph + uVeilSky) * (1.0 - exp(-tau));
    }

${MIST_GLSL}
    uniform vec3 uSun, uMoon;
    varying vec3 vD;
    float hash13(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
    float vnoise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);   // STAR-SKY: the dust's value noise, 4 hashes
      return mix(mix(hash13(vec3(i, 7.0)), hash13(vec3(i + vec2(1.0, 0.0), 7.0)), f.x), mix(hash13(vec3(i + vec2(0.0, 1.0), 7.0)), hash13(vec3(i + 1.0, 7.0)), f.x), f.y); }
${STAR_FIELD_GLSL}
    vec2 tUV2(float r, float mu) {
      float Rg = uAtm2.x, Rt = uAtm2.y;
      float H = sqrt(Rt * Rt - Rg * Rg), rho = sqrt(max(0.0, r * r - Rg * Rg));
      float d = max(0.0, -r * mu + sqrt(max(0.0, r * r * (mu * mu - 1.0) + Rt * Rt)));
      return vec2((d - (Rt - r)) / (rho + H - (Rt - r)), rho / H);
    }
    vec2 skyUV2(vec3 d) {
      float el = asin(clamp(d.y, -1.0, 1.0)), az = atan(d.x, -d.z);
      return vec2(az / 6.28318530718 + 0.5, 0.5 + 0.5 * sign(el) * sqrt(abs(el) / 1.57079632679));
    }
    void main() {
      vec3 d = normalize(vD);
      { float c = cos(uFrame), s = sin(uFrame); d = vec3(d.x * c + d.z * s, d.y, -d.x * s + d.z * c); }   // into the world's frame
      vec4 sky = texture2D(uSky, skyUV2(d));
      vec3 L = sky.rgb / uLutGain;                           // the table's gain taken back out (A6)
      float Tview = sky.a;                                   // the path's (green) transmittance, for the discs and stars
      // the sun: a limb-darkened disc of angular radius sunRad, through the transmittance along its own path
      float cs = dot(d, uSun), sr = uAtm2.z;
      float ang = acos(clamp(cs, -1.0, 1.0));
      if (ang < sr * 1.5 && uSun.y > -0.1) {
        float x = clamp(ang / sr, 0.0, 1.0);
        float limb = 1.0 - 0.6 * (1.0 - sqrt(max(0.0, 1.0 - x * x)));
        float edge = 1.0 - smoothstep(sr * 0.96, sr * 1.04, ang);
        vec3 Tsun = texture2D(uT2, tUV2(uR, uSun.y)).rgb;
        float above = raySphere2(uR, d.y, uAtm2.x) < 0.0 ? 1.0 : 0.0;
        L += Tsun * limb * edge * above * uSeen.x / (3.14159265 * sr * sr);
      }
      // the moon: a sphere lit by the sun, albedo 0.12, its own transmittance
      float cm = dot(d, uMoon), mr = uAtm2.w;
      float angm = acos(clamp(cm, -1.0, 1.0));
      if (uEMoon > 0.0 && angm < mr * 1.5 && uMoon.y > -0.1) {
        vec3 o = (d - uMoon * cm) / mr;                        // offset on the disc, |o| <= 1
        float o2 = min(1.0, dot(o, o));
        vec3 n = normalize(o - uMoon * sqrt(1.0 - o2));       // the sphere's normal, facing the viewer
        float lit = max(0.0, dot(n, uSun));
        float edge = 1.0 - smoothstep(mr * 0.94, mr * 1.06, angm);
        vec3 Tm = mix(texture2D(uT2, tUV2(uR, uMoon.y)).rgb, uMoonP.rgb, uMoonP.a);
        float above = raySphere2(uR, d.y, uAtm2.x) < 0.0 ? 1.0 : 0.0;
        // the disc's radiance = albedo/pi x (sun on the moon) - the sun's illuminance at the moon is 1: E_moon on us = albedo/pi x omega
        L += Tm * 0.12 / 3.14159265 * lit * edge * above * uSeen.y;
      }
      // the stars: a hashed field, hidden by the sky's own light and the path's transmittance.
      // IN THE SUN'S UNITS: the whole starry sky is ~2e-9 of the sun's illuminance - anything brighter blurs into a glow in the reflection probe (measured: a white night)
      // STAR-LOVE (the user 8 Nov: "they really are white pixels, so smoothing, no halo, no decreasing intensity with the viewing angle"): the field was a 3D
      // grid of cells 1/900 wide, each lit cell drawn at one radiance, sampled once at the pixel's centre - a cell smaller than a pixel was hit or missed as the
      // view moved (the shimmer), and a mask that switched with the cells per pixel changed its brightness across the screen. Now each lit cell of an EQUAL-ANGLE
      // CUBE grid (STAR_N cells across a face, ~0.1 deg) holds ONE STAR at a hashed place, drawn as a smooth disc (1 - x^2)^2 - compact, no halo - of radius
      // max(uStarK.y rad, uStarK.x pixels' footprint), its height 3 F / (pi r^2) so its flux F is the same at any size: a star crossing pixels keeps its light,
      // on any screen and at any place on it. The 3 x 3 cells round the pixel's are read (a disc up to a cell wide); no star in a face's border cells (no seam).
      // The field's mean light is the old one's (the probe and the water see the same night): F = 1.5e-5 x 0.015 x the cell's solid angle / STAR_P per unit b.
      if (uStars > 0.0 && d.y > -0.02) {
        float pxA = 0.5 * (length(dFdx(d)) + length(dFdy(d)));      // the pixel's footprint, radians
        float wash = clamp(uEMoon / 2.5e-6, 0.0, 1.0) * smoothstep(-0.02, 0.1, uMoon.y);
        vec4 sf = starField(d, pxA, wash, uStarPts, uStars > 1.5 ? 25.0 : 1.0e9);   // (the mirror's old pass, its stars x10: a bright one capped at 25 x the mean)
        float lum = dot(L, vec3(0.2126, 0.7152, 0.0722));
        L += sf.rgb * uStars * (1.0 - smoothstep(0.0, 3e-6, lum));
        float band = sf.a;
        // STAR-LOVE (the user 8 Nov: "that's what I meant. The fading through denser air"): no extinction - a star keeps its light at every view angle,
        // down to the horizon (the sky's own light still hides it by day and in the glow)
        // the band's glow: 2.36e-9 = the field's mean radiance (0.03 x 1.5e-5 x 0.015 x 0.35); the mirror's x10 not on it (a smear, not points)
        L += vec3(1.0, 0.95, 0.88) * (band * uStarMag.z * 2.36e-9 * min(uStars, 1.0) * (1.0 - 0.85 * wash) * (1.0 - smoothstep(0.0, 3e-7, lum)));
      }
      L += veil(d, uSun);                                      // THE VEIL (C4): over the sun and moon discs, under the corona
      // THE CORONA (S7): the eye's own scatter around a disc ten thousand times the sky - a 1/theta^2
      // lobe (Spencer et al. 1995) through the sun's transmittance, a degree wide, on the disc's own
      // colour; the moon gets a faint one
      if (uGlare > 0.0) {
        vec3 Tsun = texture2D(uT2, tUV2(uR, uSun.y)).rgb;
        float above = raySphere2(uR, d.y, uAtm2.x) < 0.0 ? 1.0 : 0.0;
        float a = max(ang, sr);
        // (NIGHT-SUN: the corona is the eye's scatter of a disc it SEES - it went through the horizon on a 4 deg ramp of its own, half there with the sun a degree under)
        L += Tsun * uGlare * above * 0.02 / (1.0 + pow(a / 0.02, 2.0)) * uSeen.z;
        if (uEMoon > 0.0) L += texture2D(uT2, tUV2(uR, uMoon.y)).rgb * uEMoon * uGlare * above * 0.4 / (1.0 + pow(max(angm, mr) / 0.02, 2.0)) * uSeen.w;
      }
      // the mist over the sky itself: a ray above the horizon leaves the layer (the integral converges)
      L = mistApply(L * uScale, d, 60000.0, uEyeY) / max(1e-9, uScale);
      gl_FragColor = vec4(L * uScale * uSkyA, uSkyA);   // STAR-DIRECT: the mirror's pass flags its sky (alpha 2, rgb x 2 - the un-premultiply gives the colour back); 1 everywhere else
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  const DOME_VERT = `varying vec3 vD; void main(){ vD = (modelMatrix * vec4(position,1.0)).xyz - cameraPosition; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;

  // ---- the GPU half ---------------------------------------------------------
  const G = { ready: false, enabled: false, texT: null, texMS: null, rtSky: null, rtAP: null, quad: null, cam: null, skyMat: null, apMat: null, atmU: null };
  const U = {                                   // shared uniform objects (one value each, every consumer reads them)
    sun: null, moon: null, eMoon: { value: 0 }, r: { value: 6360.0 }, scale: { value: 1 }, stars: { value: 1 }, starK: { value: { x: 1.5, y: 1.5e-4 } }, starM: { value: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]) }, starMag: { value: { x: 1e5, y: 0.3, z: 8, w: 1 } }, starA: { value: 0.8 }, starPts: { value: 1 }, skyA: { value: 1 },
    glare: { value: 1 }, eyeY: { value: 0 },
    eSun: { value: 1 },                                                       // NIGHT-SUN: the sun's illuminance in the tables (twilight())
    moonP: { value: new Float32Array([1, 1, 1, 0]) }, moonP0: { value: new Float32Array([1, 1, 1, 0]) },      // NIGHT-SUN: uMoonP, the probes' and the screen's (never mixed)
    seenEye: { value: new Float32Array([1, 1, 1, 1]) }, seenProbe: { value: new Float32Array([1, 1, 1, 1]) },   // NIGHT-SUN: uSeen, the screen's dome and the probes' (update())
    lutGain: { value: 1 },   // A6: 2^(the exposure's stops) - the sky-view and AP tables are stored x this so a night sky (1e-6 of the sun) is not a half float's subnormal (the white bands on the night horizon)
    veil: { value: new Float32Array([0, 0, 0, 9000]) }, veilSun: { value: new Float32Array(3) }, veilSky: { value: new Float32Array(3) },   // CLOUDS C4
  };
  function uploadTex(tex, lut, W, Hh) {
    const half = new Uint16Array(W * Hh * 4);
    for (let i = 0; i < lut.length; i++) half[i] = THREE.DataUtils.toHalfFloat(Math.min(65000, lut[i]));
    if (tex) { tex.image.data.set(half); tex.needsUpdate = true; return tex; }
    const t = new THREE.DataTexture(half, W, Hh, THREE.RGBAFormat, THREE.HalfFloatType);
    t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false;
    t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true;
    return t;
  }
  function atmUniforms() {
    return {
      uT: { value: G.texT }, uMS: { value: G.texMS },
      uAtm: { value: [new THREE.Vector4(P.Rg, P.Rt, P.rayH, P.mieH), new THREE.Vector4(P.mieS, P.mieA, P.mieG, P.mieK),
                      new THREE.Vector4(P.ozC, P.ozW, P.ozK, P.albedo), new THREE.Vector4(P.rayS[0], P.rayS[1], P.rayS[2], 0)] },
      uOzA: { value: new THREE.Vector3(P.ozA[0], P.ozA[1], P.ozA[2]) },
      uLutGain: U.lutGain,
    };
  }
  function refreshAtmUniforms(u) {
    u.uT.value = G.texT; u.uMS.value = G.texMS;
    u.uAtm.value[1].w = P.mieK; u.uAtm.value[2].z = P.ozK; u.uAtm.value[2].w = P.albedo;
  }
  function init(renderer) {
    if (G.ready) return G.enabled;
    G.ready = true;
    if (typeof THREE === 'undefined' || !renderer || renderer.isWebGPURenderer || !THREE.DataUtils || !THREE.WebGLRenderTarget) return (G.enabled = false);
    U.sun = { value: new THREE.Vector3(0, 1, 0) }; U.moon = { value: new THREE.Vector3(0, -1, 0) };
    if (!lutT) bakeT(); if (!lutMS) bakeMS();
    G.texT = uploadTex(null, lutT, TW, TH); G.texMS = uploadTex(null, lutMS, MW, MH);
    G.rtSky = new THREE.WebGLRenderTarget(192, 108, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false });
    G.rtSky.texture.wrapS = THREE.RepeatWrapping; G.rtSky.texture.wrapT = THREE.ClampToEdgeWrapping;
    G.atmU = atmUniforms();
    G.skyMat = new THREE.ShaderMaterial({ userData: { progOwner: 'sky / atmosphere / sky-view LUT' }, uniforms: Object.assign({ uR: U.r, uSun: U.sun, uMoon: U.moon, uEMoon: U.eMoon, uESun: U.eSun }, G.atmU),
      vertexShader: QUAD_VERT, fragmentShader: SKYVIEW_FRAG, depthTest: false, depthWrite: false, fog: false, toneMapped: false });
    G.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), G.skyMat); G.quad.frustumCulled = false;
    G.scene = new THREE.Scene(); G.scene.add(G.quad);
    G.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    // the aerial-perspective atlas and its pass
    G.rtAP = new THREE.WebGLRenderTarget(AP_N * AP_W, AP_ATLAS_H, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false });
    G.rtAP.texture.wrapS = THREE.ClampToEdgeWrapping; G.rtAP.texture.wrapT = THREE.ClampToEdgeWrapping;
    G.apMat = new THREE.ShaderMaterial({ userData: { progOwner: 'sky / atmosphere / aerial-perspective LUT' }, uniforms: Object.assign({ uR: U.r, uSun: U.sun, uMoon: U.moon, uEMoon: U.eMoon, uESun: U.eSun, uDmax: { value: AP_DMAX } }, G.atmU),
      vertexShader: QUAD_VERT, fragmentShader: AP_FRAG, depthTest: false, depthWrite: false, fog: false, toneMapped: false });
    apUniforms.uApAtlas.value = G.rtAP.texture;
    G.enabled = true;
    return true;
  }
  // update(renderer, day, camAltM): the day-only tables on a change, the sky-view every call
  let lastVer = -1;
  const _vp = (typeof THREE !== 'undefined' && THREE.Vector4) ? new THREE.Vector4() : null, _sc = _vp ? new THREE.Vector4() : null;
  // ---- F1: WHAT THE SHADER WILL DRAW, ON THE CPU --------------------------
  // The renderer may only stop drawing where the player cannot see, and "cannot see" must be the
  // SHADER's opinion or the cut shows as a wall the moment the two disagree (FOG-MIST §2a). So
  // these are the closed form's own arithmetic, in JS: `mistODcpu` mirrors MIST_GLSL's `mistOD`
  // line for line, and `seeT` is the transmittance along a straight segment - the mist times the
  // clear air's own extinction (Rayleigh + Mie + ozone, the same `medium()` the tables are built
  // from). If one of them is ever edited without the other, GATE FOG says so.
  //
  // THE FIELD IS NOT SAMPLED HERE, on purpose. With F2 the layer's top and density vary over the
  // ground, so a ray into a bank and a ray down a clear lane differ - but the multipliers average
  // ONE by construction and a path of kilometres crosses several banks, so the day's own rho0 is
  // the honest mean and the contract's margin (1.3x) covers the variance. A single bank cannot
  // make a whole path clear; that is the assumption, and it is written down so it can be argued.
  function mistODcpu(y0, dy, D) {
    const rho0 = MIST.on ? MIST.rho0 : 0;
    // THE SLAB THE EYE IS IN (CLOUDS C4) counts too, and it is the case where this matters most:
    // inside a deck the world is white and the renderer is drawing an island nobody can see.
    let od = 0;
    if (MIST.on && MIST.cloud.rho > 0) {
      const yb = MIST.cloud.base, yt = MIST.cloud.top;
      if (Math.abs(dy) < 1e-5) od += (y0 >= yb && y0 <= yt) ? MIST.cloud.rho * D : 0;
      else { const ta = (yb - y0) / dy, tb = (yt - y0) / dy;
             od += MIST.cloud.rho * Math.max(0, Math.min(D, Math.max(ta, tb)) - Math.max(0, Math.min(ta, tb))); }
    }
    if (rho0 <= 0) return od;
    const yTop = MIST.top, H = Math.max(1, MIST.H);
    const above = (ya, t0, t1) => (Math.abs(dy) < 1e-4)
      ? (t1 - t0) * Math.exp(-ya / H)
      : (H / dy) * (Math.exp(-(ya + dy * t0) / H) - Math.exp(-(ya + dy * t1) / H));
    const ya = y0 - yTop, y1 = ya + dy * D;
    if (ya <= 0 && y1 <= 0) return od + rho0 * D;
    if (ya > 0 && y1 > 0) return od + rho0 * above(ya, 0, D);
    const ts = -ya / dy;
    return od + (ya <= 0 ? rho0 * (ts + above(ya, ts, D)) : rho0 * (above(ya, 0, ts) + (D - ts)));
  }
  const _med = newMed();
  // the transmittance from an eye at y0 to a point D metres away that stands at yT
  function seeT(y0, yT, D) {
    if (!(D > 0)) return 1;
    const dy = (yT - y0) / D;
    let od = mistODcpu(y0, dy, D);
    // the clear air, four samples along the segment (its extinction varies only with height)
    let e = 0;
    for (let i = 0; i < 4; i++) { medium(Math.max(0, (y0 + (yT - y0) * (i + 0.5) / 4) / 1000), _med); e += (_med.e[0] + _med.e[1] + _med.e[2]) / 3; }
    od += (e / 4) * (D / 1000) * apK_[0];   // medium() is per km; x the weather's scale, the shader's own (LOOK-1)
    return Math.exp(-od);
  }
  // the distance at which a thing standing at yT stops being visible from an eye at y0
  function seeRange(y0, yT, thresh) {
    const th = thresh || 0.01;
    if (seeT(y0, yT, 200000) > th) return Infinity;      // clear air all the way: nothing to cut
    let lo = 0, hi = 200000;
    for (let i = 0; i < 24; i++) { const m = 0.5 * (lo + hi); if (seeT(y0, yT, m) > th) lo = m; else hi = m; }
    return hi;
  }

  // eye / world are F2's: the march needs the eye's XZ (the GLSL signature carries only its height)
  // and the patches drift on the surface wind. Both optional - a caller that has neither (the boot,
  // the shed) gets the flat closed form, which is what it had before.
  // ---- F2: THE FIELD, BAKED ONCE PER WORLD ---------------------------------
  // Where the mist LIES. `yTop` was one world altitude, so the layer could only ever be a
  // horizontal sheet: full over the sea, absent in a valley whose floor stands above it, and with
  // a razor-straight lid across every frame (the pictures in FOG-MIST SS1f). Here the top follows
  // the land: the water's surface where there is water, and the VALLEY FLOOR elsewhere - the
  // terrain opened by a minimum filter, which is the height a hollow shares rather than the height
  // of the ridge beside it - then blurred, because mist has no edges the land does not give it.
  //
  // CPU, once, under the roll-out screen; the result is one 256^2 RGBA texture drawn into the
  // atlas's free columns. R = the top (m), G = a density multiplier (wetter ground holds more),
  // B = the thickness H (m; a hollow holds a deeper layer than a slope), A = 1.
  function bakeField(renderer, world, opt) {
    if (!renderer || !world || !G.rtAP) return null;
    const t0 = (typeof performance !== 'undefined') ? performance.now() : 0;
    const b = world.bounds, size = Math.max(b.x1 - b.x0, b.z1 - b.z0), N = MIST_MAP;
    const step = size / N, rel = (opt && opt.top != null) ? opt.top : MIST.top, H0 = (opt && opt.H != null) ? opt.H : MIST.H;
    const BL_H = (opt && opt.blH != null) ? opt.blH : MIST.blH;   // the depth over which the pooling dies with height
    const ter = new Float32Array(N * N), wat = new Float32Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = b.x0 + (i + 0.5) * step, z = b.z0 + (j + 0.5) * step, k = j * N + i;
      ter[k] = (world.terrainHBuild || world.terrainH)(x, z);   // (G1406: the build read)
      wat[k] = world.waterH ? (world.waterHBuild || world.waterH)(x, z) : -1e9;
    }
    // the valley floor: a minimum over ~400 m (separable, two passes), then a ~200 m blur
    const R = Math.max(1, Math.round(400 / step)), B = Math.max(1, Math.round(200 / step));
    const mn = new Float32Array(N * N), tmp = new Float32Array(N * N);
    const at = (a, i, j) => a[Math.min(N - 1, Math.max(0, j)) * N + Math.min(N - 1, Math.max(0, i))];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let m = 1e9; for (let o = -R; o <= R; o++) m = Math.min(m, at(ter, i + o, j)); tmp[j * N + i] = m; }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let m = 1e9; for (let o = -R; o <= R; o++) m = Math.min(m, at(tmp, i, j + o)); mn[j * N + i] = m; }
    const blur = a => { const o1 = new Float32Array(N * N), o2 = new Float32Array(N * N);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let sm = 0, n = 0; for (let o = -B; o <= B; o++) { sm += at(a, i + o, j); n++; } o1[j * N + i] = sm / n; }
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let sm = 0, n = 0; for (let o = -B; o <= B; o++) { sm += at(o1, i, j + o); n++; } o2[j * N + i] = sm / n; }
      return o2; };
    const floor = blur(mn);
    const px = new Float32Array(N * N * 4);
    let yHi = -1e9;
    for (let k = 0; k < N * N; k++) {
      const wet = wat[k] > ter[k] - 0.25;                      // standing water (the sea, a lake, a river's reach)
      const base = wet ? Math.max(wat[k], floor[k]) : floor[k];
      const above = Math.max(0, ter[k] - floor[k]);            // how far THIS cell stands over its own valley floor
      const top = base + rel;
      // THE BOUNDARY LAYER, and the first picture said this was missing. A top that simply follows
      // the land puts mist at 400 m on every shoulder, because the shoulder's own floor is up
      // there - and the first F2 frame duly washed out the whole middle distance. The moisture and
      // the cold that make this layer sit at the BOTTOM of the air: a basin at sea level fills, a
      // valley floor at 300 m gets a fifth of it, a 600 m shoulder gets nothing. One exponential,
      // and it is what makes the difference between mist in the valleys and haze over everything.
      const bl = Math.exp(-Math.max(0, base) / BL_H);
      px[k * 4] = top;
      // the wet bonus is SMALL on purpose: Jolene's muskeg is wet nearly everywhere, so a big one
      // lifts the whole plain and reads as "relief means more fog" rather than "fog lies lower"
      // (measured: 1.35 made B visibly thicker than the flat A at the same rh).
      px[k * 4 + 1] = bl * (wet ? 1.15 : (above < 12 ? 1.0 : Math.max(0.25, 1.0 - above / 260)));   // a slope holds less than a hollow
      px[k * 4 + 2] = H0 * (wet ? 1.25 : 1.0);
      px[k * 4 + 3] = 1;
      if (px[k * 4 + 1] > 0.02 && top > yHi) yHi = top;   // a top whose density has died is not a ceiling
    }
    const tex = new THREE.DataTexture(px, N, N, THREE.RGBAFormat, THREE.FloatType);
    tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
    // into the atlas's own columns, the way the clouds' tile goes in: a scissored quad, no clear
    const mat = new THREE.ShaderMaterial({ userData: { progOwner: 'sky / atmosphere / LUT tile copy' }, uniforms: { uSrc: { value: tex } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: 'uniform sampler2D uSrc; varying vec2 vUv; void main() { gl_FragColor = texture2D(uSrc, vUv); }',
      depthTest: false, depthWrite: false });
    const prevRT = renderer.getRenderTarget(), ac = renderer.autoClear, pm = G.quad.material;   // WS-633: the quad's material put back, as blit does
    const vp = new THREE.Vector4(), sc = new THREE.Vector4(); renderer.getViewport(vp); renderer.getScissor(sc);
    const st = renderer.getScissorTest();
    G.quad.material = mat; renderer.setRenderTarget(G.rtAP); renderer.autoClear = false;
    { const k = 1 / renderer.getPixelRatio();   // a render target's rectangle is in ITS OWN pixels, and setViewport / setScissor multiply by the canvas's pixel ratio whatever is bound
      renderer.setViewport(MIST_X * k, MIST_Y * k, N * k, N * k); renderer.setScissor(MIST_X * k, MIST_Y * k, N * k, N * k); } renderer.setScissorTest(true);
    renderer.render(G.scene, G.cam);
    renderer.setScissorTest(st); renderer.setViewport(vp); renderer.setScissor(sc);
    renderer.setRenderTarget(prevRT); renderer.autoClear = ac; G.quad.material = pm;
    mat.dispose(); tex.dispose();
    MIST.field = { x0: b.x0, z0: b.z0, inv: 1 / size, yHi: yHi + 5 * H0 * 1.25, N,
                   ms: ((typeof performance !== 'undefined') ? performance.now() : 0) - t0 };
    return MIST.field;
  }
  // blit(renderer, px, N, x, y): an N^2 RGBA float map drawn into the atlas's own columns at (x, y) - a scissored
  // quad, no clear, the way bakeField's field goes in. FOREST-MIST's map (forest_mist.js) is its only caller.
  function blit(renderer, px, N, x, y, proceduralFragment) {
    if (!renderer || !G.rtAP || !G.quad || typeof MATLIB === 'undefined') return false;
    const tex = proceduralFragment ? null : new THREE.DataTexture(px, N, N, THREE.RGBAFormat, THREE.FloatType);
    if (tex) { tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true; }
    const mat = MATLIB.make(THREE, 'shader', { uniforms: tex ? { uSrc: { value: tex } } : {},
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: proceduralFragment || 'uniform sampler2D uSrc; varying vec2 vUv; void main() { gl_FragColor = texture2D(uSrc, vUv); }',
      depthTest: false, depthWrite: false }, 'sky / atmosphere / aerial-perspective tile copy');
    const prevRT = renderer.getRenderTarget(), ac = renderer.autoClear, pm = G.quad.material;
    const vp = new THREE.Vector4(), sc = new THREE.Vector4(); renderer.getViewport(vp); renderer.getScissor(sc);
    const st = renderer.getScissorTest();
    G.quad.material = mat; renderer.setRenderTarget(G.rtAP); renderer.autoClear = false;
    { const k = 1 / renderer.getPixelRatio(); renderer.setViewport(x * k, y * k, N * k, N * k); renderer.setScissor(x * k, y * k, N * k, N * k); } renderer.setScissorTest(true);
    renderer.render(G.scene, G.cam);
    renderer.setScissorTest(st); renderer.setViewport(vp); renderer.setScissor(sc);
    renderer.setRenderTarget(prevRT); renderer.autoClear = ac; G.quad.material = pm;
    mat.dispose(); if (tex) tex.dispose();
    return true;
  }

  // STAR-SKY: the game frame -> the sky's own (equatorial) frame at the island's latitude and local sidereal time (GMST, the IAU 1982 linear term:
  // a second's error a century, nothing here), the grid's convergence as toFrame takes it. Rows X (RA 0h), Y (RA 6h), Z (the pole), written
  // column-major for the mat3 (uStarM * d = (X.d, Y.d, Z.d)). Checked against the sun's RA/Dec through SOLAR (star_sky node check, < 0.1 deg).
  function starMatrix(jdn, utc, lat, lon, conv, out) {
    const D2R = Math.PI / 180, JD = jdn - 0.5 + utc / 86400;
    const lst = ((280.46061837 + 360.98564736629 * (JD - 2451545.0) + lon) % 360 + 360) % 360 * D2R;
    const f = lat * D2R, cf = Math.cos(f), sf = Math.sin(f), c = (conv || 0) * D2R, cc = Math.cos(c), sc = Math.sin(c);
    const rot = (x, y, z) => [x * cc + z * sc, y, z * cc - x * sc];   // true azimuth -> the grid's (toFrame's A = az - convergence)
    const cl = Math.cos(lst), sl = Math.sin(lst);
    const X = rot(-sl, cf * cl, sf * cl), Y = rot(cl, cf * sl, sf * sl), Z = rot(0, sf, -cf);   // Q0 (0, cf, sf) on the meridian, W (-1, 0, 0) the west
    const o = out || new Float32Array(9);
    o[0] = X[0]; o[1] = Y[0]; o[2] = Z[0]; o[3] = X[1]; o[4] = Y[1]; o[5] = Z[1]; o[6] = X[2]; o[7] = Y[2]; o[8] = Z[2];
    return o;
  }
  function update(renderer, day, camAltM, eye, world) {
    if (!G.enabled) return false;
    if (setDay(day) || lastVer < 0) { bakeT(); bakeMS(); uploadTex(G.texT, lutT, TW, TH); uploadTex(G.texMS, lutMS, MW, MH); refreshAtmUniforms(G.atmU); lastVer = day ? day.version : 0; }
    HAZE.k = apK_[0] = hazeK(day);
    const s = day ? day.sun : [0, 1, 0], m = day ? day.moon : [0, -1, 0];
    U.sun.value.set(s[0], s[1], s[2]); U.moon.value.set(m[0], m[1], m[2]);
    if (day && day.geo && day.jdn != null) starMatrix(day.jdn, day.utc, day.geo.lat, day.geo.lon, day.geo.convergenceDeg, U.starM.value);   // STAR-SKY: the sky turns
    U.eMoon.value = day ? ((typeof LIGHT_RIG !== 'undefined' && LIGHT_RIG.moonE) ? LIGHT_RIG.moonE(day.moonPhase) : 2.5e-6 * day.moonPhase) : 0;   // G2600: the phase law (light_rig)
    U.r.value = P.Rg + Math.max(R_MIN, (camAltM || 0) / 1000);
    // NIGHT-SUN (THE LIGHT SEEN, above): the sun's light through the astronomical twilight, each disc's share over the eye's
    // horizon, the terrain's share for the key light (sunHidden(): app.js walked it last frame) - the dome's uSeen
    {
      const altKm = Math.max(0, (camAltM || 0) / 1000), keyMoon = !!(typeof SKY_LIGHT !== 'undefined' && SKY_LIGHT.isMoon), ter = 1 - terRaw;
      SEEN.tw = U.eSun.value = day ? twilight(day.sunEl) : 1;
      SEEN.keyMoon = keyMoon;
      SEEN.sun.hor = discOver(s[1], altKm, P.sunRad); SEEN.sun.ter = keyMoon ? 1 : ter; SEEN.sun.eye = SEEN.sun.hor * SEEN.sun.ter;
      SEEN.moon.hor = discOver(m[1], altKm, P.moonRad); SEEN.moon.ter = keyMoon ? ter : 1; SEEN.moon.eye = SEEN.moon.hor * SEEN.moon.ter;
      const se = U.seenEye.value, sp = U.seenProbe.value;
      se[0] = 1; se[1] = 1; se[2] = SEEN.sun.hor; se[3] = SEEN.moon.hor;
      sp[0] = SEEN.sun.ter; sp[1] = SEEN.moon.ter; sp[2] = SEEN.sun.eye; sp[3] = SEEN.moon.eye;
      // THE PROBE'S MOON (MOON_PROBE, a dial): k its disc's level in the probe (1 = the dome's own disc: an albedo 0.12 sphere, which is ~2x the
      // moonlight the key carries at the full moon and ~5x at a gibbous one - the key takes NIGHT.moon and the phase law, the disc neither);
      // white the share of the moonlight's own colour it takes (LOOK-1-MOON: the key is white at every height; the disc is the air's orange when low)
      { const mk = MOON_PROBE.k === 'own' ? moonProbeOwn(day) : Math.max(0, +MOON_PROBE.k || 0), w = Math.max(0, Math.min(1, +MOON_PROBE.white || 0));
        sp[1] *= mk; sp[3] *= mk;
        const Tm = sunTransmittance(altKm, m[1], _tmP), mT = Math.max(Tm[0], Tm[1], Tm[2]), mp = U.moonP.value;
        mp[0] = 0.80 * mT; mp[1] = 0.86 * mT; mp[2] = 1.0 * mT; mp[3] = w; }
      if (NIGHTSUN_OFF) {   // master to the bit: every disc whole, the coronas on their old ramp through the horizon
        U.moonP.value[3] = 0;
        const sm = y => { const t = clamp((y + 0.05) / 0.07, 0, 1); return t * t * (3 - 2 * t); };
        se[2] = sp[2] = sm(s[1]); se[3] = sp[3] = sm(m[1]); sp[0] = sp[1] = 1;
      }
    }
    // THE NIGHT'S GAIN (A6, the playtest: "white bands on the night horizon"): the tables are HalfFloat and a
    // night sky is ~1e-6 of the sun - under 6e-5 a half float is subnormal and steps in 6e-8: at the night's
    // x43 000 exposure those steps were the bands. The tables hold radiance x 2^(the exposure's stops) (the
    // same schedule the exposure takes, light_rig), every reader divides (the dome, apSample - the fogged
    // materials and the clouds through uAtmoAP.w); by day the gain is 1 and nothing moves
    U.lutGain.value = (day && typeof LIGHT_RIG !== 'undefined' && LIGHT_RIG.exposureStops) ? Math.pow(2, Math.max(0, Math.min(16, LIGHT_RIG.exposureStops(day.sunEl)))) : 1;
    apScalars[3] = U.lutGain.value;
    const prev = renderer.getRenderTarget(), ac = renderer.autoClear;
    renderer.autoClear = true;
    // WS-633 (Perf Lead 25 Dec, the HP freeze): the sky-view pass names its own material. bakeField left the quad on its disposed
    // copy material: the next update drew the sky-view table with the copy shader (one wrong table) and re-linked that program
    // at once - on the HP behind the world's compile wave, 9.4 s blocked in one frame (fz2: PROGRAMS n80 'LUT tile copy', rollout:ring)
    G.quad.material = G.skyMat;
    renderer.setRenderTarget(G.rtSky); renderer.render(G.scene, G.cam);
    if (installed && G.rtAP) {   // the AP pass writes its own rows of the shared atlas (the clouds' tile keeps the rest)
      G.quad.material = G.apMat; renderer.setRenderTarget(G.rtAP);
      renderer.getViewport(_vp); renderer.getScissor(_sc); const st = renderer.getScissorTest();
      { const k = 1 / renderer.getPixelRatio(); renderer.setViewport(0, 0, AP_N * AP_W * k, AP_H * k); renderer.setScissor(0, 0, AP_N * AP_W * k, AP_H * k); } renderer.setScissorTest(true);
      renderer.render(G.scene, G.cam);
      renderer.setScissorTest(st); renderer.setViewport(_vp); renderer.setScissor(_sc);
      G.quad.material = G.skyMat;
    }
    renderer.setRenderTarget(prev); renderer.autoClear = ac;
    apScalars[0] = U.scale.value;
    U.eyeY.value = camAltM || 0;
    // the mist's day: its density from the humidity, its colour from the sun and the sky at its top
    if (day) {
      // THE DENSITY IS THE DAY'S, and this file no longer carries a copy of the law.
      // It is a weather fact (a function of the humidity) and it was derived here and
      // nowhere else, which is how the climate came to publish a COLUMN density that
      // looked like it meant the same thing and was ten times thinner. 07_day.js now
      // derives it beside visibilityKm, where the difference between the two is
      // written down. What stays here is what this file actually owns: MIST.k (the F8
      // multiplier), the layer's SHAPE, its relief, its banks and its colour.
      // The zero is not a default: it means whoever called this handed a day that is not
      // a 07_day DAY, and a mist that quietly disappears is the failure this chantier has
      // twice paid to learn about (the fog session asked for it to be loud, and was right).
      if (day.mistRho0 == null && !mistWarned) { mistWarned = true;
        console.warn('ATMO: day.mistRho0 is undefined - this is not a 07_day day, so the mist is off. That is a bug, not a setting.'); }
      MIST.rhoDay = day.mistRho0 != null ? day.mistRho0 : 0;
      const km = MIST.top / 1000, T = [0, 0, 0], E = [0, 0, 0], Em = [0, 0, 0];
      sunTransmittance(km, day.sun[1], T); skyIrradiance(km, day.sun, E, SEEN.tw);
      const sy = Math.max(0, day.sun[1]);
      const lumS = lum3(E);   // (NIGHT-SUN: the sun's share of the sky's light on the mist, for the moon's forward peak below)
      if (U.eMoon.value > 0 && day.moon[1] > 0) { skyIrradiance(km, day.moon, Em); const mE = U.eMoon.value; E[0] += Em[0] * mE; E[1] += Em[1] * mE; E[2] += Em[2] * mE; }
      const S = U.scale.value * 0.9 / Math.PI;
      mistScalars[0] = MIST.rho0; mistScalars[1] = MIST.top; mistScalars[2] = MIST.H; mistScalars[3] = MIST.on ? 1 : 0;
      mistScalars[4] = S * (0.5 * T[0] * sy + E[0]); mistScalars[5] = S * (0.5 * T[1] * sy + E[1]); mistScalars[6] = S * (0.5 * T[2] * sy + E[2]);
      // NIGHT-SUN: THE FORWARD PEAK IS THE KEY LIGHT'S, and a set light has none. It was the sun's at every hour: at night the mist
      // (and the land's haze, the splice's sunward lobe) glowed toward a sun twenty degrees under the horizon. By day it is the sun's
      // x its disc's share over the horizon (1 with the sun up: nothing moves); with the moon as the key it turns to the moon,
      // x its disc's share x the moon's share of the light the mist holds (none at dusk, the whole of it in the deep night)
      {
        const kl = SEEN.keyMoon ? day.moon : day.sun, lumA = lum3(E);
        const kf = NIGHTSUN_OFF ? 1 : (SEEN.keyMoon ? SEEN.moon.hor * (lumA > 0 ? Math.max(0, 1 - lumS / lumA) : 0) : SEEN.sun.hor);
        const kd = NIGHTSUN_OFF ? day.sun : kl;
        mistScalars[7] = MIST.fwd * kf;
        mistScalars[8] = kd[0]; mistScalars[9] = kd[1]; mistScalars[10] = kd[2]; mistScalars[11] = 0;
      }
      mistScalars[12] = MIST.on ? MIST.cloud.rho : 0; mistScalars[13] = MIST.cloud.base; mistScalars[14] = MIST.cloud.top; mistScalars[15] = 0;
      // F2's lanes: the eye, the field's rect, and the patches' drift. The march is OFF unless a
      // field is baked AND relief is asked for - a missing field must never take the march path.
      const F = MIST.field, relief = (F && MIST.relief > 0) ? 1 : 0;
      mistScalars[16] = eye ? eye.x : 0; mistScalars[17] = camAltM; mistScalars[18] = eye ? eye.z : 0;
      mistScalars[19] = relief ? Math.max(2, Math.min(16, MIST.steps | 0)) : 0;
      mistScalars[20] = F ? F.x0 : 0; mistScalars[21] = F ? F.z0 : 0; mistScalars[22] = F ? F.inv : 0;
      mistScalars[23] = F ? F.yHi : 0;
      // THE BANKS DRIFT ON THE CLIMATE'S OWN FIELD, and as an INTEGRAL (the climate session's
      // ruling, 2026-09-22): a position computed as `wind now x seconds elapsed` jumps the whole
      // layer whenever the wind changes, because that is not a position. It accumulates instead,
      // and it reads `climate.sample()` - the field everyone but the solver reads - so the mist,
      // the sky and the windsocks cannot disagree about which way the weather is going.
      const tNow = (day.jd != null ? day.jd * 86400 : (day.utc || 0));
      const dt = (MIST._t == null) ? 0 : Math.max(0, Math.min(600, tNow - MIST._t));
      MIST._t = tNow;
      if (dt > 0 && world) {
        let wx = 0, wz = 0;
        if (world.climate && typeof world.climate.sample === 'function') {
          const f = world.climate.sample(eye ? eye.x : 0, Math.max(10, MIST.top), eye ? eye.z : 0, tNow, MIST._w || (MIST._w = {}));
          const v = (f && (f.wind || f.v || f)) || null;
          if (v && v.length >= 3) { wx = v[0]; wz = v[2]; }
        } else if (typeof world.wind === 'function') {
          const v = world.wind(0, Math.max(10, MIST.top), 0, 0); if (v) { wx = v[0]; wz = v[2]; }
        }
        MIST._dx = (MIST._dx || 0) - wx * dt * MIST.driftK;
        MIST._dz = (MIST._dz || 0) - wz * dt * MIST.driftK;
      }
      mistScalars[24] = MIST._dx || 0; mistScalars[25] = MIST._dz || 0;
      mistScalars[26] = 1 / Math.max(50, MIST.bankM); mistScalars[27] = MIST.patch;
      // F3 - A ROOM overrides the lot: no ground mist (there is no ground), the slab is the room's
      // own air between floor and roof, and the colour is the room's light rather than a sky's.
      if (MIST.room) {
        const R = MIST.room;
        mistScalars[0] = 0;                                   // the day's ground mist stops at the door
        mistScalars[3] = 1;                                   // the medium is on even where the sky is not
        mistScalars[4] = S * R.col[0]; mistScalars[5] = S * R.col[1]; mistScalars[6] = S * R.col[2];
        mistScalars[7] = 0;                                   // no forward peak: there is no sun in here
        mistScalars[12] = R.rho; mistScalars[13] = R.base; mistScalars[14] = R.top;
        mistScalars[19] = 0;                                  // and no march: a room is one slab
      }

    }
    return true;
  }
  // the dome material: one program serves the screen and the reflection probe
  function domeMat(extra, frameYaw, seen) {   // seen: the uSeen uniform (NIGHT-SUN) - the screen's by default, U.seenProbe for a probe's dome
    if (!G.enabled) return null;
    const m = new THREE.ShaderMaterial(Object.assign({ userData: { progOwner: 'sky / atmosphere / dome' },
      uniforms: { uSky: { value: G.rtSky.texture }, uT2: { value: G.texT }, uAtm2: { value: new THREE.Vector4(P.Rg, P.Rt, P.sunRad, P.moonRad) },
                  uR: U.r, uScale: U.scale, uEMoon: U.eMoon, uStars: U.stars, uStarK: U.starK, uStarM: U.starM, uStarMag: U.starMag, uStarA: U.starA, uStarPts: U.starPts, uSkyA: U.skyA, uSun: U.sun, uMoon: U.moon, uFrame: { value: frameYaw || 0 },
                  uGlare: U.glare, uEyeY: U.eyeY, uSeen: seen || U.seenEye, uMoonP: seen ? U.moonP : U.moonP0, uMist: apUniforms.uMist, uVeil: U.veil, uVeilSun: U.veilSun, uVeilSky: U.veilSky, uLutGain: U.lutGain,
                  // F2: MIST_GLSL samples the mist's field from the atlas, so the dome - which carries
                  // that block verbatim - needs the sampler too (it is the same texture it helps fill)
                  uApAtlas: apUniforms.uApAtlas },
      vertexShader: DOME_VERT,
      fragmentShader: `float raySphere2(float r, float mu, float R) { float b = r * mu, c = r * r - R * R, disc = b * b - c; if (disc < 0.0) return -1.0; float s = sqrt(disc), t0 = -b - s, t1 = -b + s; if (t1 < 0.0) return -1.0; return t0 >= 0.0 ? t0 : t1; }\n` + DOME_FRAG,
      side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false }, extra || {}));
    m.uniforms.uT2.value = G.texT;
    return m;
  }

  // ---- THE PROBE (S5): a PMREM of the sky, re-baked when the sun moves ----
  // One generator kept alive (its blur shaders compile once); each bake shoots
  // a throwaway scene of the dome and a ground cap LIT BY THE DAY into a new
  // target, hands it back, and disposes the previous one after the swap. Both
  // rooms take one (the shed's in its own frame): the aeroplane's skin, the
  // glazing, the water and the shed's outdoors read it, and the sunset through
  // the windows moves with the sun at last.
  // THE CAP IS THE GROUND UNDER THE EYE (2026-09-22, the user: "the plane is receiving some
  // green tint from the bottom, and I don't see where it should come from" - on the concrete
  // apron). o.capHex is a colour that never moves; o.cap is a function returning the cap's
  // LINEAR rgb now (render_world's GROUND UNDER THE CRAFT), read at every bake, and the probe
  // re-bakes when it has moved (maybe(): a 1 % step in any channel, at most every o.minGapMs).
  // G1351 THE PROBE CROSSFADES (LIGHT-SMOOTH, 2026-10-03; the user: "luminosity adjustments happen all of a sudden, one
  // frame over the other"). Every bake was a swap: the sun's 1.5 deg, the clouds' 400 m of drift, the ground under the
  // craft by a 1 % step - and the skin's, the glazing's and the water's whole ambient and reflection jumped on one
  // frame. A PMREM is a plain 2D atlas (CubeUV), so a third target - the one every material reads, `shown`, whose
  // identity never changes again - is drawn each frame of a fade as mix(the previous bake, the new one) over
  // PROBE_FADE.s seconds (smoothstep, wall clock), one fullscreen draw at the atlas's 768 x 1024 while it lasts and
  // nothing after. A bake asked for by maybe() during a fade waits for it to end; a direct bake() (the boot, a pin, the
  // shed) is a cut. PROBE_FADE.s 0 is the old swap. Cost: one more 768 x 1024 half-float target per probe (6.3 MB).
  const PROBE_FADE = { s: 2.0 };
  const FADE_VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const FADE_FRAG = 'uniform sampler2D tA, tB; uniform float uK; varying vec2 vUv; void main() { gl_FragColor = mix(texture2D(tA, vUv), texture2D(tB, vUv), uK); }';
  let fadeScene = null, fadeCam = null, fadeMat = null;
  function fadeBlit(renderer, a, b, k, to) {
    if (!fadeScene) {
      fadeScene = new THREE.Scene(); fadeCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      // (made in the material library, the one place a material is made - AS4a, GATE ASSETS)
      fadeMat = MATLIB.make(THREE, 'shader', { uniforms: { tA: { value: null }, tB: { value: null }, uK: { value: 0 } }, vertexShader: FADE_VERT, fragmentShader: FADE_FRAG,
        depthTest: false, depthWrite: false, toneMapped: false, fog: false }, 'sky / atmosphere / LUT cross-fade');
      const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), fadeMat); q.frustumCulled = false; fadeScene.add(q);
    }
    fadeMat.uniforms.tA.value = a.texture; fadeMat.uniforms.tB.value = b.texture; fadeMat.uniforms.uK.value = k;
    const prev = renderer.getRenderTarget(), ac = renderer.autoClear;
    renderer.autoClear = false; renderer.setRenderTarget(to); renderer.render(fadeScene, fadeCam);
    renderer.setRenderTarget(prev); renderer.autoClear = ac;
  }
  function fadeTarget(like) {   // a target the renderer reads exactly as PMREMGenerator's own (CubeUV, half float, linear)
    const t = new THREE.WebGLRenderTarget(like.width, like.height, { magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, generateMipmaps: false,
      type: like.texture.type, format: THREE.RGBAFormat, colorSpace: THREE.LinearSRGBColorSpace, depthBuffer: false });
    t.texture.mapping = THREE.CubeUVReflectionMapping; t.texture.name = 'PMREM.cubeUv';
    return t;
  }
  const lum3 = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  function groundIrradiance(day) {              // the ground's irradiance relative to the alps anchor (0..~1.2)
    const T = [0, 0, 0], E = [0, 0, 0];
    const Eg = (v, tw) => { sunTransmittance(0, v[1], T); skyIrradiance(0, v, E, tw); return Math.max(0, v[1]) * lum3(T) + lum3(E); };
    const ref = Eg([0, Math.sin(33.4 * D2R), Math.cos(33.4 * D2R)], 1);
    return Math.min(1.5, Eg(day ? day.sun : [0, 1, 0], day ? twilight(day.sunEl) : 1) / Math.max(1e-9, ref));   // (NIGHT-SUN: the sun's sky light through the twilight)
  }
  const probes = [];   // every probe made (aurora.js adds its sphere to their bake scenes)
  function makeProbe(renderer, o) {
    o = o || {};
    if (!G.enabled || !THREE.PMREMGenerator || !renderer || !renderer.setRenderTarget) return null;
    const pmrem = new THREE.PMREMGenerator(renderer);
    const es = new THREE.Scene();
    const domeG = new THREE.SphereGeometry(20, 32, 20);
    es.add(new THREE.Mesh(domeG, domeMat({ toneMapped: false, depthTest: true }, o.frameYaw || 0, U.seenProbe)));   // NIGHT-SUN: the discs the EYE sees (no terrain stands in this scene)
    const capMat = new THREE.MeshBasicMaterial({ userData: { progOwner: 'sky / atmosphere / light probe cap' }, color: 0xffffff, side: THREE.BackSide, toneMapped: false, fog: false });  // pre-ok: its colour x P at every bake (o.pre)
    const cap0 = new THREE.Color(o.capHex != null ? o.capHex : 0x6d7a45);
    const gb = o.gb != null ? o.gb : 1;      // the occlusion every ambient-from-below carries (LIGHT_RIG.groundBounce)
    const capNow = () => { if (!o.cap) return cap0; const c = o.cap(); return cap0.setRGB(c[0], c[1], c[2]); };
    const capBaked = [0, 0, 0];
    const capMoved = () => { const c = capNow(); return Math.abs(c.r - capBaked[0]) > 0.01 || Math.abs(c.g - capBaked[1]) > 0.01 || Math.abs(c.b - capBaked[2]) > 0.01; };
    es.add(new THREE.Mesh(new THREE.SphereGeometry(19.5, 24, 12, 0, 6.2832, Math.PI / 2, Math.PI / 2), capMat));
    if (o.decorate) o.decorate(es);          // CLOUDS C3: the layer's sphere over the dome (the water reflects the clouds)
    let rt = null, bakedSun = null, bakedVer = -1, bakes = 0, lastMs = 0, lastBake = -1e9;
    // NIGHT-SUN: the discs' shares the cube was shot with; a quarter's move of either (a ridge taking the sun, the moon setting) is a re-bake,
    // on the clouds' gap (o.minGapMs) and through the fade. Only a disc that matters: the sun's while it is the key, the moon's while it is
    const bakedSeen = [1, 1];
    const seenMoved = () => { const sp = U.seenProbe.value; return nowT() - terRawAt > PROBE_TER_MS && (SEEN.keyMoon ? Math.abs(sp[1] - bakedSeen[1]) > 0.25 : Math.abs(sp[0] - bakedSeen[0]) > 0.25); };
    let shown = null, prevRt = null, fadeK = 1, fadeLast = 0;   // G1351: what the materials read; the bake it fades from; how far
    const nowMs = () => (typeof performance !== 'undefined') ? performance.now() : 0;
    const canFade = () => !!(THREE.WebGLRenderTarget && THREE.ShaderMaterial && THREE.CubeUVReflectionMapping && typeof MATLIB !== 'undefined' && MATLIB.make);
    const probe = {
      get texture() { return shown ? shown.texture : (rt ? rt.texture : null); },
      get fading() { return !!prevRt; }, get fade() { return fadeK; },
      get bakes() { return bakes; }, get lastMs() { return lastMs; }, get scene() { return es; },   // aurora.js: its sphere in the bake
      get cap() { return capBaked.slice(); },   // the cap the current cube was shot over (linear rgb, before gb and the day)
      bake(day, cut) {
        const c = capNow(); capBaked[0] = c.r; capBaked[1] = c.g; capBaked[2] = c.b;
        capMat.color.copy(c).multiplyScalar(gb).multiplyScalar(groundIrradiance(day))
          .multiplyScalar(o.pre && typeof LIGHT_RIG !== 'undefined' && LIGHT_RIG.P ? LIGHT_RIG.P() : 1);   // G2620: the cap is an unlit colour - x P like every radiance in the world's frame
        const t0 = (typeof performance !== 'undefined') ? performance.now() : 0;
        const next = pmrem.fromScene(es, 0.035, 1, 100);
        lastMs = (typeof performance !== 'undefined') ? performance.now() - t0 : 0;
        const old = rt; rt = next; bakes++;
        if (!canFade()) {
          if (o.onSwap) o.onSwap(rt.texture);
          if (old) old.dispose();
        } else {
          const same = shown && shown.width === next.width && shown.height === next.height;
          if (same && old && PROBE_FADE.s > 0 && !cut) {   // G1351: fade from the cube on screen to the new one
            if (prevRt) prevRt.dispose();
            prevRt = old; fadeK = 0; fadeLast = nowMs();
          } else {                                          // the first bake, a cut: the new cube at once
            if (!same) { if (shown) shown.dispose(); shown = fadeTarget(next); }
            fadeBlit(renderer, next, next, 1, shown);
            if (old) old.dispose();
            if (prevRt) { prevRt.dispose(); prevRt = null; }
            fadeK = 1;
          }
          if (o.onSwap) o.onSwap(shown.texture);
        }
        bakedSun = day ? day.sun.slice() : [0, 1, 0]; bakedVer = day ? day.version : 0; bakedSeen[0] = U.seenProbe.value[0]; bakedSeen[1] = U.seenProbe.value[1];
        lastBake = (typeof performance !== 'undefined') ? performance.now() : 0;
        if (o.baked) o.baked();
        return probe.texture;
      },
      // GFREE (app.js gfreeAway, ?gfree=1): the probe's SCRATCH freed while nobody looks at what it lights (the shed's outdoors in
      // flight) - the bake's target, a fade's, the generator's ping-pong. The SHOWN cube stays (what the materials read: the
      // first picture back is finished), so the next bake is a cut into it (as the room's own bakes ask: bake(day, true)); the
      // generator and its programs stay. -> the MB freed
      free() {
        const mb = t => (t && t.width ? t.width * t.height * ((t.texture && t.texture.type === THREE.HalfFloatType) ? 8 : 4) / 1048576 + (t.depthBuffer ? t.width * t.height * 4 / 1048576 : 0) : 0);
        let out = 0;
        for (const t of [rt, prevRt]) if (t) { out += mb(t); t.dispose(); }
        rt = null; prevRt = null; fadeK = 1;
        const pp = pmrem && pmrem._pingPongRenderTarget;   // (three r186: kept for the generator's life; made again at its next use)
        if (pp && typeof pp.dispose === 'function') { out += mb(pp); pp.dispose(); }
        return out;
      },
      // re-bake when the sun moved past the threshold (deg), the day's dials changed, or the decorator
      // says its layer moved (the clouds' drift - at most every o.minGapMs, 4 s by default)
      // step(): a frame of the fade (maybe() takes it; a host that never calls maybe() calls this)
      step() {
        if (!prevRt) return;
        const t = nowMs(), dt = Math.max(0, Math.min(0.25, (t - fadeLast) / 1000)); fadeLast = t;
        fadeK = PROBE_FADE.s > 0 ? Math.min(1, fadeK + dt / PROBE_FADE.s) : 1;
        if (fadeK >= 1) { fadeBlit(renderer, rt, rt, 1, shown); prevRt.dispose(); prevRt = null; return; }
        fadeBlit(renderer, prevRt, rt, fadeK * fadeK * (3 - 2 * fadeK), shown);
      },
      maybe(day, thresholdDeg) {
        if (!rt) return probe.bake(day, true);
        probe.step();
        if (prevRt) return null;   // G1351: a fade is running - the next bake waits for it (a second or two of sun or drift)
        const s = day.sun, b = bakedSun;
        const cosA = Math.max(-1, Math.min(1, s[0] * b[0] + s[1] * b[1] + s[2] * b[2]));
        const moved = Math.acos(cosA) * 180 / Math.PI > (thresholdDeg || 1.5);
        if (moved || day.version !== bakedVer) return probe.bake(day);
        const now = (typeof performance !== 'undefined') ? performance.now() : 0;
        if (now - lastBake > (o.minGapMs || 4000) && ((o.dirty && o.dirty()) || (o.cap && capMoved()))) return probe.bake(day);
        if (now - lastBake > (o.minGapMs || 4000) && seenMoved()) return probe.bake(day);   // NIGHT-SUN: the key light's disc taken or given back by the terrain
        return null;
      },
    };
    probes.push(probe);
    return probe;
  }

  return {
    P, setDay, medium: (h) => medium(h, newMed()), transmittance, T, MS, skyRadiance, skyIrradiance, sunTransmittance, groundIrradiance, makeProbe, probes,
    bakeT, bakeMS, tUV, tFromUV, phaseMie, lut: () => ({ T: lutT, MS: lutMS, TW, TH, MW, MH }),
    init, update, domeMat, U, G, get enabled() { return G.enabled; },
    sunHidden: (h, raw) => { if (h != null) { apK_[1] = HALO_OFF ? 0 : Math.max(0, Math.min(1, +h) || 0); const r = HALO_OFF ? 0 : Math.max(0, Math.min(1, raw != null ? +raw || 0 : apK_[1])); if (r !== terRaw) { terRaw = r; terRawAt = nowT(); } } return apK_[1]; },   // LOOK-HALO (app.js, every frame); NIGHT-SUN: the KEY light's (the moon's at night)
    twilight, discOver, TWILIGHT, seen: () => SEEN, NIGHTSUN_OFF, MOON_PROBE, moonProbeOwn,   // NIGHT-SUN: THE LIGHT SEEN
    install, inject, setAP, apK, HAZE, hazeK, bakeField, blit, mistODcpu, seeT, seeRange,
    // the water's mirror capture renders from an eye BELOW the surface; the splice reads its own
    // `cameraPosition`, but the dome's mist takes `uEyeY`, which is the MAIN eye's. A capture that
    // wants it exact brackets itself with this (the water session's ask, 2026-09-22).
    setEyeY(y) { U.eyeY.value = y; }, getEyeY() { return U.eyeY.value; },
    PROBE_FADE, get installed() { return installed; }, AP: { N: AP_N, W: AP_W, H: AP_H, DMAX: AP_DMAX, TILE: AP_TILE, TILE_Y: AP_TILE_Y, ATLAS_H: AP_ATLAS_H },
    MIST, apUniforms, GLSL: { MIST: MIST_GLSL, MIST_CLOUD: FM_ON && FMIST.A && !FM_VEIL ? MIST_GLSL + '\n' + FMIST.GLSL(AP_N * AP_W, AP_ATLAS_H, AP_TILE_Y) : MIST_GLSL, AP: AP_SAMPLE_GLSL, STARS: STAR_FIELD_GLSL },   // density library only in passes that use it
  };
})();
if (typeof window !== 'undefined') { window.ATMO = ATMO; ATMO.install(); }   // BEFORE any program compiles: the splice must be in every fogged material's chunks
if (typeof module !== 'undefined' && module.exports) module.exports = ATMO;
