// GEAR GENERATOR — the undercarriage bench (G20). Throwaway prototype
// family (gitignored with _cage*/_gear*), never in MANIFEST.
//
// THE MODEL (user brief 2026-08-19). Four INDEPENDENT layers, so the
// space stays small and nothing is hard-coded to a configuration:
//
//   1 STATION   where a leg stands: z along the body, x half-track
//               (x = 0 is a single centreline wheel, x > 0 a mirrored
//               pair). Any number, anywhere — 'taildragger' and
//               'tricycle' are PRESETS over this, never types. Four
//               wheels on a light aeroplane is a legal thing to build.
//   2 LEG       how the wheel MOVES. Three kinematic families:
//                 beam  a bending blade — the leg IS the spring
//                 link  a swinging arm on a pivot + a separate shock
//                 oleo  a telescopic strut, piston + torque scissor
//   3 STEERING  ORTHOGONAL to the leg (the tailwheel forced this
//               correction): fixed | linked | castor | breakout.
//               A tailwheel and a trike nosewheel are THE SAME steering
//               module over different legs.
//   4 CONTACT   the wheel: tyre, hub, brake, optional fairing.
//
// FITMENTS ARE GENERATED. No leg is drawn "near" the aeroplane: each one
// asks the airframe contract for the SURFACE POINT AND NORMAL at its
// station and builds its bracket ON that surface, oriented to it — the
// pitot rule from G5, applied to every bolt.
//
// THE AIRFRAME CONTRACT lets the same module run on this bench's stub
// body and later on the real cage:
//   AF = { surf(z, ang), keelAt(z), halfWAt(z), heightAt(z), z0, z1 }
// `ang` is measured from the keel (0 = bottom centreline, +/- pi/2 = the
// flanks), so a fitting can be placed anywhere round the belly.
'use strict';
(() => {
const K = window.GEAR_KIT;
const { clamp, sub, add, mul, len, nrm, dot, crs, off, lerp3, rot,
        Bag, fillet, resample, bez, secRound, secBlade, sweep, tube,
        taper, revolve, boxIn, lug, bolt } = K;
const D2R = Math.PI / 180;

// ---- materials ------------------------------------------------------------
const lam = (c, o) => new THREE.MeshLambertMaterial(
  Object.assign({ userData: { progOwner: 'aircraft / landing gear / plain fallback' }, color: c }, o || {}));
const MAT = {
  body:    lam(0x8a95a2, { transparent: true, opacity: 0.20,
                           side: THREE.DoubleSide, depthWrite: false }),
  tyre:    lam(0x23262b),
  hub:     lam(0xb9c2cc),
  brake:   lam(0x6e757e),
  brakefix: lam(0x6e757e),     // the caliper: brake-coloured, does not turn
  steel:   lam(0x98a2ad),      // legs, blades, leaf springs
  alloy:   lam(0xc6ccd3),      // machined fittings, oleo cylinder
  chrome:  lam(0xdde3ea),      // the polished piston
  dark:    lam(0x3a4048),      // rubber, boots, bungee
  bronze:  lam(0xa8843c),      // bushes, castor pivot
  fair:    lam(0xcfd6de),      // spats
  // SKIS (13 Nov): the shell's finishes (the SS2300's standard white; red, yellow, black, the carbon weave), the UHMW
  // bottom skins, the non-skid walk, the heel wheel's polyurethane tyre
  skiWhite: lam(0xf1f0ea), skiRed: lam(0xb8261e), skiYellow: lam(0xe9b81c), skiBlack: lam(0x1c1d20), skiCarbon: lam(0x2b2e33),
  skiSole: lam(0xf6f5f0), skiPad: lam(0x1a1b1d), skiHeel: lam(0xe3a91e),
  mark:    new THREE.MeshBasicMaterial({ userData: { progOwner: 'aircraft / landing gear / bench marker' }, color: 0xff4d3d }),  // pre-ok: a bench marker (not used in the world)
};

// AEROSKIN (G70). The undercarriage was the most visible thing still wearing
// G38's understudy grey — it is at eye height, it is what you walk past, and
// a tyre that is not rubber is the single most obvious wrong material on the
// aeroplane. `AERO_HARD.gear` says what each of the names above is MADE OF;
// the colour stays the one on the row beside it.
//
// LAZY, AND IT HAS TO BE: in the game bundle `aeroskin.js` loads AFTER this
// file (dev.html's order, and build.js copies it), so resolving at module
// load would find no AEROSKIN and cache the Lambert answer forever. It is
// resolved on first use and pooled by the factory, so this costs one map
// lookup per bag.
// NOT CACHED HERE, deliberately: the material view is a switch the player can
// throw mid-session, and a cache in the layer would have to be invalidated by
// something that knows about it. The factory already pools on the look, so
// asking every time costs a string join and a Map hit.
function gearMat(name) {
  const A = (typeof window !== 'undefined' && window.AEROSKIN) || null;
  const m0 = MAT[name];
  if (!A || !A.aeroHardMat) return m0;
  // FrontSide, matching the Lambert it replaces: these are closed solids,
  // and the one open shell (the spat) has always shown its inside as empty.
  return A.aeroHardMat(THREE, 'gear', name,
    m0 && m0.color ? m0.color.getHex() : 0x9aa1a9,
    { side: THREE.FrontSide }) || m0;
}

// ---- THE AIRFRAME STUB ----------------------------------------------------
// The bench's own body: an elliptical section swept along z with a
// drooping keel. It exists ONLY to give the fitments a real surface to
// sit on — swap this provider for cageResolve and the same legs bolt to
// the real aeroplane.
function stubAirframe(P) {
  const z0 = -P.afLen * 0.62, z1 = P.afLen * 0.38;
  const shape = z => {
    const t = clamp((z - z0) / (z1 - z0), 0, 1);
    // fat through the cabin, tapering to the tail, rounded at the nose
    const f = t < 0.72 ? 0.34 + 0.66 * Math.pow(t / 0.72, 0.45)
                       : 1 - 0.55 * Math.pow((t - 0.72) / 0.28, 1.6);
    return clamp(f, 0.10, 1);
  };
  const halfWAt = z => P.afHalfW * shape(z);
  const heightAt = z => P.afHeight * shape(z);
  const keelAt = z => {
    const t = clamp((z - z0) / (z1 - z0), 0, 1);
    return P.afKeelY + P.afKeelRise * Math.pow(1 - t, 2.0);
  };
  const cyAt = z => keelAt(z) + heightAt(z);
  // ang from the keel: 0 = bottom centreline, +pi/2 = +x flank
  const surf = (z, ang) => [Math.sin(ang) * halfWAt(z),
                            cyAt(z) - Math.cos(ang) * heightAt(z), z];
  const nrmAt = (z, ang) => {
    const e = 0.004;
    const a = surf(z, ang - e), b = surf(z, ang + e), c = surf(z + 0.02, ang);
    const n = nrm(crs(sub(b, a), sub(c, surf(z, ang))));
    return dot(n, [0, -1, 0]) > 0 ? n : mul(n, -1);   // outward (downward)
  };
  return { z0, z1, halfWAt, heightAt, keelAt, cyAt, surf, nrmAt,
           stub: true };
}
function drawStub(parent, AF, P) {
  const bag = Bag();
  const NZ = 44, NA = 30;
  const rows = [];
  for (let i = 0; i <= NZ; i++) {
    const z = AF.z0 + (AF.z1 - AF.z0) * i / NZ, row = [];
    for (let k = 0; k <= NA; k++)
      row.push(bag.v(AF.surf(z, -Math.PI + 2 * Math.PI * k / NA)));
    rows.push(row);
  }
  for (let i = 0; i < NZ; i++) for (let k = 0; k < NA; k++)
    bag.quad(rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]);
  bag.mesh(parent, MAT.body);
  // THE LINES ARE WHAT MAKE IT READ AS A BODY: station rings every so
  // often, the keel, and a waterline each side. Cheap, and it beats
  // turning the opacity up until the gear is hard to see.
  const pos = [];
  const seg = (a2, b2) => pos.push(a2[0], a2[1], a2[2], b2[0], b2[1], b2[2]);
  for (let i = 0; i <= 8; i++) {
    const z = AF.z0 + (AF.z1 - AF.z0) * i / 8;
    for (let k = 0; k < NA; k++)
      seg(AF.surf(z, -Math.PI + 2 * Math.PI * k / NA),
          AF.surf(z, -Math.PI + 2 * Math.PI * (k + 1) / NA));
  }
  for (const ang of [0, Math.PI / 2, -Math.PI / 2, Math.PI])
    for (let i = 0; i < NZ; i++) {
      const z0 = AF.z0 + (AF.z1 - AF.z0) * i / NZ;
      const z1 = AF.z0 + (AF.z1 - AF.z0) * (i + 1) / NZ;
      seg(AF.surf(z0, ang), AF.surf(z1, ang));
    }
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position',
    new THREE.BufferAttribute(new Float32Array(pos), 3));
  parent.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ userData: { progOwner: 'aircraft / landing gear / bench stub body lines' },
    color: 0x7d8996, transparent: true, opacity: 0.42 })));
}

// ---- 4. THE CONTACT: WHEEL, TYRE, BRAKE -----------------------------------
// A revolved PROFILE in two shells (the G4.6 rule — never a cylinder with
// lids): the hub flange point IS the tyre bead point, so they meet with
// no gap. Sizes follow the radius: half-width 0.40 R, bead at 0.42 R.
// THE TYRE CARCASS. Three real profiles: a standard aviation tyre, a
// TUNDRA balloon (fat, low pressure, round-shouldered — the bush tyre)
// and a SLIM one for a glider or a spatted racer. Everything scales off
// the radius, so one number sizes the wheel.
// THE TUNDRA IS A DONUT (G2784, the user, 10 Oct: "the tundra balloon are
// wrong; their flank goes too high, and the shape is wrong ... more like a
// donut really"). It was the standard tyre's flank stretched: full width held
// up to 0.72 R, still 0.81 of it at 0.945 R, then a shoulder — a straight wall
// with a flat band on top, the buoy the user saw. A bush tyre (the Alaskan
// Bushwheel family: section height ~ section width on a small hub) is a
// TORUS: `torus` revolves an ellipse section, widest at mid-height, the bead
// on its inner side at `beadW` of the half-width — a rim narrower than the
// tyre, so the donut stands proud of its hub (`faceW`: the inset disc). The
// half-width comes down from 0.58 R (a section 1.76 x wider than tall) to
// 0.50 R (1.38: fat, and round). Drawing only: the flight reads R (s1R), and
// the weathering's wheel record reads hw from this table, as before.
// G3548: the Alaska Bushwheel family (26x12x6, 35x15x10) is W/D 0.43-0.46 on a rim
// 0.23-0.29 of the diameter, section height ~0.83 of its width; the torus was
// W/D 0.50 on a 0.35 rim (0.65 tall) - fat, on a standard tyre's hub. Now hw
// 0.44 R, bead 0.25 R (W/D 0.44, rim 0.26, 0.84 tall); no moulded rings on it.
const TYRE = {
  0: { hw: 0.40, bead: 0.42, bulge: 1.02, bulgeAt: 0.80, crown: 0.035 },
  1: { hw: 0.44, bead: 0.25, bulge: 1.04, bulgeAt: 0.72, crown: 0.10,
       torus: 1, beadW: 0.60, faceW: 0.50 },
  2: { hw: 0.29, bead: 0.46, bulge: 1.00, bulgeAt: 0.84, crown: 0.02 },
  // MONOWHEEL: the bicycle wheel (wheelCycle draws it): a narrow tube tyre on a big thin rim
  3: { hw: 0.10, bead: 0.82, bulge: 1.00, bulgeAt: 0.90, crown: 0.02 },
  // CAR-3 (the user, 12 Nov: "proper tires for our van ... a 1940s Power Wagon, American ... its own wheels"): the
  // military lug tyre - a 9.00-16 on a 16" rim (bead 0.46 of the tyre's radius), taller and narrower than the tundra,
  // its chevron lugs (MIL_LUG) meeting across the crown (4 since L40d: MONOWHEEL's bicycle took 3 first)
  4: { hw: 0.27, bead: 0.46, bulge: 1.00, bulgeAt: 0.80, crown: 0.03, torus: 1, beadW: 0.80, faceW: 0.70, mil: 1 },
};
// the torus section, [radius, axial] from one bead round the crown to the
// other: an ellipse whose outer extremity is R and whose inner side passes
// the bead seat (radius rb at axial +-zb). Pure, so a gate can measure it.
function tyreTorus(R, rb, zb, b, grooveAt) {
  const k = Math.min(0.95, zb / b), s = Math.sqrt(1 - k * k);
  const a = (R - rb) / (1 + s), rc = R - a;
  const phB = Math.PI - Math.asin(k);        // the bead's angle off the crown
  const phs = new Set();
  const N = 28;
  for (let i = 0; i <= N; i++) phs.add(-phB + 2 * phB * i / N);
  for (const z of grooveAt || []) if (Math.abs(z) < b) for (const d of [-0.05, -0.025, 0, 0.025, 0.05]) {
    const zz = Math.max(-b * 0.999, Math.min(b * 0.999, z + d * b));
    phs.add(Math.asin(zz / b));
  }
  const pts = [...phs].sort((p, q) => p - q).map(ph => [rc + a * Math.cos(ph), b * Math.sin(ph), ph]);
  return { pts, rc, a, b };
}
// G3549b (the user, 27 Oct: the tundras "suck in their geometry and thread"): A BUSH TYRE IS NEVER A SLICK. The
// Alaskan Bushwheel family (26-35") wears LOW, WIDE lugs (3/16-1/4": ~0.6 % of the diameter) with wide voids, across a
// round crown and onto the shoulders, no circumferential rib (futureDesigns/TYRES-2026-10.md). The torus drew a plain
// balloon for whTread 1 ('smooth') and 2 ('blocked' laid its boxes on a flat crown); it now wears these lugs for
// both - whTread is a hashed cage row (bench.js), so the drawing follows the carcass and no key moves. BUSH_LUG: N
// bars a side, staggered half a pitch; each runs from the centreline (ph0) onto the shoulder (ph1) along the section,
// leaning `lean` rad round the wheel over its run, so a pair reads as a chevron; `w` its width along the circumference
// and `h` its height off the carcass, both of R. Drawing only.
const BUSH_LUG = { N: 20, ph0: 0.05, ph1: 1.20, lean: 0.10, w: 0.11, h: 0.016, steps: 6 };
// CAR-3: the military (NDT) tread - chevrons: the two halves of a lug start at the crown's centre line together (no
// half-pitch stagger), lean back hard and run down onto the shoulder
const MIL_LUG = { N: 16, ph0: 0.0, ph1: 1.0, lean: 0.11, w: 0.16, h: 0.022, steps: 7, stagger: 0 };
function bushLugs(T, TT, R, at, LL) {
  const L = LL || BUSH_LUG, H = R * L.h, sink = R * 0.004;
  // the carcass point at section angle ph, `dh` off it along the section's normal, at wheel angle an
  const P = (ph, dh, an) => {
    const nr = TT.b * Math.cos(ph), nz = TT.a * Math.sin(ph), nl = Math.hypot(nr, nz) || 1;
    return at(TT.rc + TT.a * Math.cos(ph) + dh * nr / nl, TT.b * Math.sin(ph) + dh * nz / nl, an);
  };
  const quad = (a, b, c, d, out) => {
    const n = crs(sub(b.p, a.p), sub(d.p, a.p));
    if (dot(n, out) >= 0) T.quad(a.i, b.i, c.i, d.i); else T.quad(a.i, d.i, c.i, b.i);
  };
  const V = p => ({ p, i: T.v(p) });
  for (const s of [-1, 1])
    for (let k = 0; k < L.N; k++) {
      const an0 = 2 * Math.PI * (k + (s > 0 ? (L.stagger == null ? 0.5 : L.stagger) : 0)) / L.N;
      const st = [];
      for (let j = 0; j <= L.steps; j++) {
        const u = j / L.steps, ph = s * (L.ph0 + (L.ph1 - L.ph0) * u);
        const an = an0 + L.lean * u;
        const r = TT.rc + TT.a * Math.cos(ph), dA = L.w * R * 0.5 / Math.max(r, R * 0.3);
        st.push({ lo: [V(P(ph, -sink, an - dA)), V(P(ph, -sink, an + dA))],
                  hi: [V(P(ph, H, an - dA)), V(P(ph, H, an + dA))], ph, an });
      }
      // outward = off the carcass at the station's mid
      const outAt = q => sub(P(q.ph, H, q.an), P(q.ph, 0, q.an));
      for (let j = 0; j < L.steps; j++) {
        const a = st[j], b = st[j + 1], o = outAt(a);
        quad(a.hi[0], a.hi[1], b.hi[1], b.hi[0], o);                         // the lug's face
        const side = sub(a.hi[1].p, a.hi[0].p);
        quad(a.lo[1], b.lo[1], b.hi[1], a.hi[1], side);                      // its two walls
        quad(a.lo[0], a.hi[0], b.hi[0], b.lo[0], mul(side, -1));
      }
      const f = st[0], e = st[L.steps];
      quad(f.lo[0], f.lo[1], f.hi[1], f.hi[0], sub(P(f.ph, 0, f.an), P(e.ph, 0, e.an)));   // the ends
      quad(e.lo[0], e.hi[0], e.hi[1], e.lo[1], sub(P(e.ph, 0, e.an), P(f.ph, 0, f.an)));
    }
}
// G3851 TYRES PROPOSAL (the user, 27 Oct: "fitting huge wheels is really all the rage today, so these need to look
// good"). DISPLAY ONLY AND OFF BY DEFAULT: with TYRE_LOOK.on (?tyres=new, or a rig setting it) each carcass is drawn
// by futureDesigns/TYRES-2026-10.md section 3; off, wheel() draws G3548 byte for byte. No spec key moves (s1R/s2R/twR
// are what the flight reads, untouched); whTread and whRibs are READ AND IGNORED by the proposal - each carcass draws
// its own tread - and stay in every file as loaded (whTread is a hashed cage row: never stripped, never rewritten).
// G3851b (the user, 27 Oct, on the first renders: "normal ok for proposal. Tundra we should keep one without any
// [tread] ... Your proposal can be a new one, but the shading has to be better (smooth on top) and the border need to
// be beveled, then we can talk for a new type, or a variation. Yet the [slick] one stays as-is. Your tiny wheels are
// good."): under the proposal the TUNDRA STAYS G3548's slick balloon, byte for byte; the lugged bush tyre is a
// VARIANT drawn only with TYRE_LOOK.lugs (?tyres=new&lugs=1) - a candidate new carcass or tread, the user's call.
// Landed 2 Nov (A0) as an OPTION: the tundra row's third value, whSlick 2 'bevelled lugs' (a look row: no fingerprint
// reads it); the defaults stay as they are, and the proposal for the other carcasses stays behind ?tyres=new.
// G3851c (2 Nov): THE ACCEPTED PROPOSAL IS THE DEFAULT - the user, 27 Oct: "normal ok for proposal ... Your tiny
// wheels are good". The standard / slim / tiny carcasses draw tyreLook()'s proportions by default; ?tyres=old draws
// the pre-proposal wheel (G3548 + G3852) for a before/after. The tundra row is untouched either way.
const TYRE_LOOK = { on: 1, lugs: 0 };
try {
  if (/[?&]tyres=old\b/.test(location.search)) TYRE_LOOK.on = 0;
  if (/[?&]tyres=new\b/.test(location.search)) TYRE_LOOK.on = 1;
  if (/[?&]lugs=1\b/.test(location.search)) TYRE_LOOK.lugs = 1;
} catch (e) {}
const lerpTab = (x, xs, ys) => {
  if (x <= xs[0]) return ys[0];
  for (let i = 1; i < xs.length; i++)
    if (x <= xs[i]) return ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / (xs[i] - xs[i - 1]);
  return ys[ys.length - 1];
};
// the proposal's numbers for a wheel of radius R (m): W/D, rim/D (= TYRE's hw, bead), the tread. Pure, so a gate
// can hold it to the study's table.
//  - the rim follows a real 4-6" hub, not the tyre: rim radius 0.031 m + 0.20 R (the 8" tailwheel's 4" rim, the
//    5.00-5's 5", the 6.00-6's and 8.00-6's 6"), rim/D held 0.26-0.50 - so a 14 cm wheel is not a hub with a ring
//    of rubber and a 50 cm one not a dustbin lid
//  - W/D 0.36 to the 6.00-6 (R 0.22), 0.40 by the 8.00-6 (Goodyear data book: 17.15 x 6.1", 19.1 x 7.65")
//  - tundra: the 6" bush wheel under 26-31" (rim radius 0.0762 m), the 10" under the 35"; W/D off the Alaskan
//    Bushwheel family (26x12, 29x13, 31x13, 35x15); low chevron lugs (3/16-1/4": ~0.7 % of D) on a round crown
// opt.lugs: the lugged tundra variant; without it the tundra answers null (G3548's slick balloon, drawn as is)
function tyreLook(R, profile, opt) {
  const p = Math.round(profile || 0);
  if (p === 1) {
    if (!(opt && opt.lugs)) return null;
    const rimR = 0.0762 + Math.max(0, R - 0.40) * 1.1;
    return { kind: 'tundra', wd: lerpTab(R, [0.33, 0.368, 0.394, 0.445], [0.46, 0.45, 0.42, 0.43]),
             rimD: clamp(rimR / R, 0.18, 0.30), tread: 'lugs', grooves: 0,
             lugPairs: Math.round(clamp(20 * R / 0.394, 16, 24)), lugH: R * 0.014, lugShare: 0.40 };
  }
  const rimD = clamp((0.031 + 0.20 * R) / R, 0.26, 0.50);
  const grooves = R < 0.12 ? 2 : R < 0.235 ? 3 : 4;
  if (p === 2) return { kind: 'slim', wd: 0.29, rimD, tread: 'ribs', grooves: Math.min(grooves, 3) };
  return { kind: R <= 0.10 ? 'tiny' : 'normal', wd: R <= 0.10 ? 0.36 : lerpTab(R, [0.22, 0.245], [0.36, 0.40]),
           rimD, tread: 'ribs', grooves };
}
// THE TUNDRA'S LUGS (the variant): low bars on the torus from just off the centreline onto the shoulder, slanted so
// the two rows read as a V; the rows are offset half a pitch (the offset-block chevron). G3851b (the user: "smooth on
// top ... the border need to be beveled"): each bar is ONE swept section with shared vertices - a slightly crowned
// top, a bevel on each edge, a short wall into the carcass - so the light runs smooth along and across the top and
// rolls over the bevels; both ends close on a ring drawn in (the bevel round the ends). The foot sinks into the carcass.
function tyreLugs(bag, at3, TT, L, R) {
  const N = L.lugPairs, h = L.lugH, pitch = 2 * Math.PI / N;
  const ph0 = 0.05, ph1 = 1.22, NU = 10;
  const wArc = L.lugShare * pitch * R;         // the lug's width round the tyre: 40 % lug, 60 % void
  const slant = 0.42 * pitch;                  // how far round the lug runs from crown to shoulder
  // the section across the bar: [across -1..1, lift in h]: foot, wall, bevel, crowned top, bevel, wall, foot
  const SEC = [[-1, -0.6], [-1, 0.42], [-0.86, 0.80], [-0.66, 0.96], [-0.34, 1.02], [0, 1.04],
               [0.34, 1.02], [0.66, 0.96], [0.86, 0.80], [1, 0.42], [1, -0.6]];
  const S = (ph, th, lift) => {
    const c = Math.cos(ph), s = Math.sin(ph);
    let nr = c / TT.a, nz = s / TT.b; const nl = Math.hypot(nr, nz); nr /= nl; nz /= nl;
    return at3(TT.rc + TT.a * c + nr * lift, TT.b * s + nz * lift, th);
  };
  for (const side of [-1, 1])
    for (let k = 0; k < N; k++) {
      const th0 = k * pitch + (side > 0 ? 0 : pitch / 2);
      // the stations along the bar; the first and last are drawn in (narrower, lower): the bevel round each end
      const st = [[0, 0.62]];
      for (let i = 0; i <= NU; i++) st.push([0.03 + 0.94 * i / NU, 1]);
      st.push([1, 0.62]);
      const rings = st.map(([u, k2]) => {
        const ph = side * (ph0 + (ph1 - ph0) * u), r = TT.rc + TT.a * Math.cos(ph);
        const dth = wArc * (1 - 0.25 * u) / (2 * r) * (0.55 + 0.45 * k2), th = th0 + slant * u;
        // the bar's height falls off on the shoulder's last fifth: it runs out, it does not end in a step
        const hh = h * (u > 0.8 ? 1 - (u - 0.8) * 2.5 : 1) * k2;
        return { c: S(ph, th, 0), up: S(ph, th, h), v: SEC.map(([a, l]) => bag.v(S(ph, th + a * dth, l < 0 ? l * h : l * hh))),
                 p: SEC.map(([a, l]) => S(ph, th + a * dth, l < 0 ? l * h : l * hh)) };
      });
      // the winding, once per bar: the top's first quad must face away from the carcass
      const A = rings[1], B = rings[2], j = 5;
      const n = crs(sub(B.p[j], A.p[j]), sub(A.p[j + 1], A.p[j]));
      const flip = dot(n, sub(A.up, A.c)) < 0;
      const quad = (a, b, c, d) => flip ? bag.quad(d, c, b, a) : bag.quad(a, b, c, d);
      for (let i = 0; i < rings.length - 1; i++)
        for (let q = 0; q < SEC.length - 1; q++)
          quad(rings[i].v[q], rings[i + 1].v[q], rings[i + 1].v[q + 1], rings[i].v[q + 1]);
      // the two ends: a fan from the end ring's centre. (The underside, between the two feet, stays open: it is
      // buried 0.6 h inside the carcass, and closing it would bend the walls' smoothed normals toward it.)
      for (const [E, sgn] of [[rings[0], 1], [rings[rings.length - 1], -1]]) {
        const cv = bag.v(E.p.reduce((m, p) => add(m, mul(p, 1 / E.p.length)), [0, 0, 0]));
        for (let q = 0; q < SEC.length - 1; q++)
          if ((sgn > 0) === flip) bag.tri(cv, E.v[q + 1], E.v[q]); else bag.tri(cv, E.v[q], E.v[q + 1]);
      }
    }
}
// CAR-3 (the user, 12 Nov, of the van: "design a rim that looks less vintage ... this basic rim ... a little wavy there
// with holes in that, in probably aluminium ... on a quite fat wheel"): whRim 4, THE PRESSED WHEEL - a dished disc from
// the hub boss to the rim's well with a ring of N round holes (N = the bolts, 4..10), the disc between them pressed
// proud and dimpled round each hole (the wave), a real thickness and a wall round every hole, so it reads as a solid
// plate with light through it. at / ax are wheel()'s frame; s the face (+1 outboard, -1 inboard), hf its axial station.
// A closed band from the boss to the well: the annuli and the holed band share their edge samples, so no crack.
function pressedDisc(bag, at, ax, s, hf, Rh, bead, N) {
  // (12 Nov, the user: "the holes ... closer to the center of the wheel so that they do not clip with the walls of the
  // rim ... in between the outer walls and the inner walls"): the band sits between the hub boss (0.19 Rh) and the
  // rim's well wall (0.335 Rh), the holes BETWEEN the bolts (offset half a pitch), the dish falling to the well outside
  const rA = Rh * 0.15, rI = Rh * 0.205, rO = Rh * 0.315, rE = Math.max(bead * 0.99, Rh * 0.40);
  const rH = (rI + rO) / 2, hr = Math.min((rO - rI) * 0.44, Math.PI * rH / N * 0.55);
  const t = Rh * 0.022;                                      // the plate's thickness
  // the dish, in fractions of hf: the boss, the bolt face flat, the slope through the holes, down to the well
  const XS = [0.15, 0.19, 0.315, 0.335, 0.37, rE / Rh], YS = [0.86, 1.00, 0.985, 0.95, 0.86, 0.74];
  const A = 0.045;                                           // the wave, x hf
  const H = (r, th) => {
    const x = r / Rh; let h = lerpTab(x, XS, YS);
    if (x > 0.195 && x < 0.325) h -= A * Math.sin(Math.PI * (x - 0.195) / 0.13) * Math.cos(N * (th - Math.PI / N));
    return hf * h;
  };
  const V = (r, th, back) => bag.v(at(r, H(r, th) - (back ? s * t : 0), th));
  const m = 8, q = 4, NT = N * m, TH = j => 2 * Math.PI * j / NT;
  // a quad whose (a, b) runs CCW round +ax and (a, d) outward faces -ax: the front (facing s*ax) is turned for s > 0
  const Q = (a, b, c, d, front) => (front === (s > 0)) ? bag.quad(a, d, c, b) : bag.quad(a, b, c, d);
  // the two plain annuli, boss to the holes and the holes to the well
  const annulus = rs => { for (const back of [false, true]) {
    const G = rs.map(r => { const row = []; for (let j = 0; j < NT; j++) row.push(V(r, TH(j), back)); return row; });
    for (let i = 0; i + 1 < rs.length; i++) for (let j = 0; j < NT; j++) {
      const j2 = (j + 1) % NT; Q(G[i][j], G[i][j2], G[i + 1][j2], G[i + 1][j], !back); } } };
  annulus([rA, Rh * 0.17, Rh * 0.19, rI]);
  annulus([rO, Rh * 0.335, Rh * 0.355, Rh * 0.37, rE]);
  // the holed band, a sector per hole: its rectangle's edge (in r, theta) lofted in to the hole's circle
  const LV = [0, 0.3, 0.65, 1];
  for (let k = 0; k < N; k++) {
    const th0 = TH(k * m), th1 = TH((k + 1) * m), thc = (th0 + th1) / 2, per = [];
    for (let i = 0; i < m; i++) per.push([rI, th0 + (th1 - th0) * i / m]);
    for (let i = 0; i < q; i++) per.push([rI + (rO - rI) * i / q, th1]);
    for (let i = 0; i < m; i++) per.push([rO, th1 - (th1 - th0) * i / m]);
    for (let i = 0; i < q; i++) per.push([rO - (rO - rI) * i / q, th0]);
    const hole = per.map(([r, th]) => { const f = Math.atan2(rH * (th - thc), r - rH); return [rH + hr * Math.cos(f), thc + hr * Math.sin(f) / rH]; });
    const M = per.length;
    const ring = (l, back) => per.map(([r, th], p) => V(hole[p][0] + (r - hole[p][0]) * LV[l], hole[p][1] + (th - hole[p][1]) * LV[l], back));
    for (const back of [false, true]) {
      const G = LV.map((_, l) => ring(l, back));
      for (let l = 0; l + 1 < LV.length; l++) for (let p = 0; p < M; p++) {
        const p2 = (p + 1) % M; Q(G[l][p], G[l][p2], G[l + 1][p2], G[l + 1][p], !back); }
    }
    // the hole's wall, front ring to back ring, facing into the hole
    const F = ring(0, false), B = ring(0, true);
    for (let p = 0; p < M; p++) { const p2 = (p + 1) % M;
      if (s > 0) bag.quad(F[p], F[p2], B[p2], B[p]); else bag.quad(F[p], B[p], B[p2], F[p2]); }
  }
}
// MONOWHEEL (the user, 11 Nov, the Archaeopteryx's photograph: "super light wheels ... a new model"): THE BICYCLE WHEEL
// (whProfile 3) - its own drawing: a narrow tube tyre (a round section 0.20 R wide on a 0.16 R wall), a thin box-section
// rim, a small barrel hub with its two flanges, 24 wire spokes crossing from alternate flanges to the rim, a valve.
// Every part in the spinning bags (tyre, hub, alloy, dark), as wheel()'s are; no brake unless the build bought one (WS-241)
function wheelCycle(bags, ctr, axis, R, opt) {
  const ax = nrm(axis);
  let e1 = Math.abs(ax[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  e1 = nrm(sub(e1, mul(ax, dot(e1, ax))));
  const e2 = crs(ax, e1);
  const at = (rad, hh, an) => add(ctr, add(mul(ax, hh), add(mul(e1, Math.cos(an) * rad), mul(e2, Math.sin(an) * rad))));
  const h = 0.16 * R, w = 0.20 * R, rc = R - 0.5 * h, Rr = R - h;
  const tyre = [];
  for (let i = 0; i <= 20; i++) { const a = -Math.PI / 2 + Math.PI * 2 * i / 20; tyre.push([rc + 0.5 * h * Math.cos(a), 0.5 * w * Math.sin(a)]); }
  revolve(bags.tyre, ctr, ax, tyre, 48);
  const rw = 0.42 * w, rd = Math.max(0.012, 0.07 * R);
  revolve(bags.hub, ctr, ax, [[Rr + 0.004, -rw], [Rr + 0.004, rw], [Rr - rd, rw * 0.7], [Rr - rd, -rw * 0.7], [Rr + 0.004, -rw]], 48);
  const hb = Math.max(0.012, 0.06 * R), hw2 = Math.max(0.035, 0.30 * R), fl = Math.max(0.022, 0.11 * R);
  revolve(bags.alloy, ctr, ax, [[hb, -hw2], [hb, hw2]], 18, true);
  for (const s of [-1, 1]) revolve(bags.alloy, ctr, ax, [[hb, s * hw2 * 0.80], [fl, s * hw2 * 0.80], [fl, s * hw2 * 0.70], [hb, s * hw2 * 0.70]], 18, true);
  const NS = 24, sr = Math.max(0.0011, 0.0045 * R);
  for (let k = 0; k < NS; k++) {
    const an = 2 * Math.PI * k / NS, s = k % 2 ? 1 : -1;
    taper(bags.alloy, at(fl * 0.95, s * hw2 * 0.75, an + s * 0.30), at(Rr - rd * 0.6, s * rw * 0.25, an), sr, sr, 4);
  }
  const b0 = at(Rr - rd, 0, 0.4), b1 = at(Rr - rd - 0.03, 0, 0.4);
  taper(bags.dark, b0, b1, 0.003, 0.0025, 6);
  // WS-241: A BRAKE ONLY WHERE THE BUILD BOUGHT ONE (brkHold: the sailplane's drum, Tost class) - hidden in the hub, its
  // barrel round the inboard flange (the spokes' flange on it), its plate, the cam lever on the airbrake handle's cable.
  // Without the row the bicycle wheel stays as it was drawn (the Archaeopteryx's has none)
  const BM = opt && opt.brake ? brakeModel(opt.P) : null;
  if (!BM || !BM.held) return null;
  const F = brakeFrame(ctr, axis);
  // (its plate and lever with the leg's hardware: a sailplane's wheel never drew a brake, so no cast bag of its own - no new draw)
  const hwb = bags.brakehw || bags.brakefix || bags.alloy, lineB = bags.brakeline || bags.brakefix || bags.dark;
  const port = hubDrum(bags, F, { rS: Math.max(0.022, fl * 1.2), rIn: hb * 1.05, hb0: -hw2 * 0.40, hb1: -hw2 * 0.98, rAx: Math.max(0.008, hb * 0.9) }, BM, hwb, hwb);
  return { kind: 'sail', line: 1, n: 1, ...brakePigtail(lineB, F, ctr, R, port, 0.0032) };
}
function wheel(bags, ctr, axis, R, opt) {
  opt = opt || {};
  const P = opt.P || {};
  if (Math.round(+P.whProfile || 0) === 3) return wheelCycle(bags, ctr, axis, R, opt);   // (WS-241: its hub drum)
  const prof0 = TYRE[Math.round(P.whProfile || 0)] || TYRE[0];
  // G3851: the proposal's carcass (null = today's, untouched). The tundra's bevelled lugs (G3851b) come with it when the
  // tundra row picks them (whSlick 2) or the page asks (?tyres=new&lugs=1); the proposal itself stays off by default
  const pN = Math.round(P.whProfile || 0), slick = Math.round(+P.whSlick || 0);
  const lugV = pN === 1 && (slick === 2 || !!(TYRE_LOOK.on && TYRE_LOOK.lugs));
  const L = TYRE_LOOK.on || lugV ? tyreLook(R, pN, { lugs: lugV }) : null;
  const prof1 = L ? Object.assign({}, prof0, { hw: L.wd, bead: L.rimD }) : prof0;
  // CAR-1 (the user, 12 Nov: "can we increase the rim size? I'm OK for a new slider"): THE RIM'S DIAMETER, a fraction of
  // the wheel's (whRimD; absent = the carcass's own bead, every saved wheel byte for byte) - a car's 18" wire wheel
  // under a 28" tyre is ~0.64, an aeroplane's 5" hub under a 15" tyre ~0.42. The hub's parts scale with it (Rh below)
  const rimD = +P.whRimD > 0 ? Math.max(0.25, Math.min(0.85, +P.whRimD)) : null;
  const prof = rimD ? Object.assign({}, prof1, { bead: rimD }) : prof1;
  // CAR-1 (the user: "a little bigger and a little narrower"): whWide, the tyre's width x the carcass's (absent = 1)
  const hw = R * prof.hw * (+P.whWide > 0 ? Math.max(0.5, Math.min(1.5, +P.whWide)) : 1), bead = R * prof.bead;
  const half = hw * 0.70;                    // the crown band
  const beadH = hw * (prof.beadW || 0.90);   // where the tyre meets the rim
  const face = hw * (prof.faceW || 0.74);    // THE RIM IS INSET (user)
  // the hub's axial stations (barrel, caps, valve) follow the rim face: a torus's narrow rim pulls them in with it
  const hwHub = prof.torus ? hw * prof.faceW / 0.74 : hw;
  // G3852 (the user, 27 Oct: "the tread options can go"): EACH CARCASS DRAWS ITS OWN TREAD - the standard and the slim
  // their ribbed grooves, the tundra its bush lugs. whTread stays in every file exactly as loaded (a hashed cage row:
  // reading it and ignoring it here keeps every certificate) and is no longer a row on the panel. The tundra ALSO
  // comes smooth (the user, 27 Oct: "I also want a Tundra tyre with no pattern"): whSlick 1, the plain balloon - a
  // look row the fingerprints skip (bench.js BENCH_STATE_ROWS, 76_procure PROCURE_STATE_ROWS); absent or 0 = the
  // lugs, so every tundra on file (procure writes whTread 1, no whSlick) keeps the lugs it draws today
  // G3851b on top: whSlick 2 is the cloud study's bevelled lugs on the Bushwheel proportions (tyreLook, the variant)
  const tread = L ? (L.tread === 'ribs' ? 0 : 1) : (prof.torus ? 1 : 0);
  const T = bags.tyre, Hb = bags.hub;
  const ax = nrm(axis);
  let e1 = Math.abs(ax[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  e1 = nrm(sub(e1, mul(ax, dot(e1, ax))));
  const e2 = crs(ax, e1);
  // CAR-3 (WHEEL-TEX, the user 13 Nov: "all the tyres are much too clean ... a professional texturing job ... Don't forget
  // that turn"): whTex 1 - the tyre and the rim get a UV map in THE WHEEL'S OWN FRAME, so the maps turn with it: u round
  // the axle (revolve's own angle, its seam column at u = 1), v across - the tyre's profile in three bands (the inboard
  // sidewall 0-0.3, the tread 0.3-0.7, the outboard sidewall 0.7-1; +axis is outboard), the rim by radius. The maps are
  // CAGE_WHEELTEX's (below); absent = no uv, the plain materials, every wheel byte for byte
  const WT = +P.whTex === 1;
  const rTreadOf = () => R * (1 - (prof.crown || 0.06)) * 0.985;
  if (WT) {
    const loc = p => { const d = sub(p, ctr); const a = dot(d, e1), b = dot(d, e2); return [Math.hypot(a, b), dot(d, ax), (Math.atan2(b, a) / (2 * Math.PI) + 1) % 1]; };
    T.uvf = p => { const [r, h, u] = loc(p), rt = rTreadOf(), b0 = R * prof.bead;
      if (r >= rt) return [u, 0.5 + 0.2 * clamp(h / (hw * 0.78), -1, 1)];
      const f = clamp((r - b0) / Math.max(1e-6, rt - b0), 0, 1) * 0.3; return [u, h < 0 ? f : 1 - f]; };
    const rimR = R * prof.bead * 1.25;
    Hb.uvf = p => { const [r, , u] = loc(p); return [u, clamp(r / rimR, 0, 1)]; };
  }
  // the carcass profile's rows: piecewise arc length - the inboard flank to 0.3, the tread band to 0.7, the outboard to 1
  const vProf = pts => {
    if (!WT) return pts;
    const rt = rTreadOf(); let iA = pts.findIndex(q => q[0] >= rt), iB = pts.length - 1 - pts.slice().reverse().findIndex(q => q[0] >= rt);
    if (iA < 0) { iA = Math.floor(pts.length * 0.4); iB = Math.ceil(pts.length * 0.6); }
    const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const span = (i0, i1, v0, v1, i) => v0 + (v1 - v0) * (L[i1] - L[i0] > 1e-9 ? (L[i] - L[i0]) / (L[i1] - L[i0]) : 0);
    return pts.map((q, i) => [q[0], q[1], i <= iA ? span(0, iA, 0, 0.3, i) : i <= iB ? span(iA, iB, 0.3, 0.7, i) : span(iB, pts.length - 1, 0.7, 1, i)]);
  };
  const at = (rad, hh, an) => add(ctr, add(mul(ax, hh),
    add(mul(e1, Math.cos(an) * rad), mul(e2, Math.sin(an) * rad))));

  // ---- carcass ----------------------------------------------------------
  // The tread is GEOMETRY: circumferential grooves fall out of a revolve,
  // and being u-invariant they read right on a wheel that never spins.
  const ribs = L ? Math.max(1, L.grooves) : Math.max(1, Math.round(P.whRibs == null ? 3 : P.whRibs));
  // G3851: a real groove is ~0.2-0.3" deep on a 17" tyre (0.03 R) and narrow; G3548's is 0.052 R
  const gDeep = L ? 0.034 : 0.052, gWide = L ? 0.06 : 0.075;
  const rEdge = R * (1 - prof.crown);        // crown radius at its edge
  // SIDEWALL INFLATION (G33, user: "a more inflated shape on the
  // sides"): whBulge multiplies the two sidewall widths only — the bead
  // stays on the rim and the crown band stays put, so the tyre balloons
  // without leaving its wheel. 1 = the profile as drawn before (and
  // TYRE's own `bulge` column stays what it always was: unread).
  const B = P.whBulge == null ? 1 : Math.max(0.5, P.whBulge);
  // G3851: the proposal puts the widest point at the section's middle (a 6.00-6 is widest half-way up its 5.6"
  // section); G3548's 0.60 R sat it near a 0.42 rim
  const rWide = L ? bead + 0.45 * (R - bead) : R * 0.60, rBulge = L ? bead + 0.70 * (R - bead) : R * prof.bulgeAt;
  const flank = s => [
    [bead * 1.03, s * beadH * 1.00],
    [rWide, s * hw * B],                     // widest: the sidewall bulge
    [rBulge, s * hw * 0.97 * B],
    [R * 0.945, s * half * 1.16],
    [rEdge, s * half],                       // MEETS THE CROWN EXACTLY
  ];
  // SUBDIVIDE ONLY WHERE THERE IS SOMETHING TO RESOLVE (user: a smooth
  // tyre was still carrying 44 bands across the crown). The crown is a
  // gentle parabola, so it needs five samples; each groove brings its own
  // cluster. Smooth tread: 5 rows. Three ribs: 32.
  const rAt = t => {
    let r = R * (1 - prof.crown * t * t);
    if (tread === 0)
      for (let k = 0; k < ribs; k++) {
        const gp = -1 + 2 * (k + 0.5) / ribs;
        const d = (t - gp) / gWide;
        r -= R * gDeep * Math.exp(-d * d * 3.2);
      }
    return r;
  };
  const ts = new Set([-1, -0.55, 0, 0.55, 1]);
  if (tread === 0)
    for (let k = 0; k < ribs; k++) {
      const gp = -1 + 2 * (k + 0.5) / ribs;
      for (const d of [-0.16, -0.10, -0.055, -0.02, 0, 0.02, 0.055, 0.10, 0.16])
        ts.add(clamp(gp + d, -1, 1));
    }
  const crown = [...ts].sort((p, q) => p - q).map(t => [rAt(t), t * half]);
  // the sidewall at radius r: the torus's own surface, or the drawn flank's
  // straight wall (where the decorative bead rings below stand)
  let wallAt = () => hw * 0.90;
  if (prof.torus) {
    // G2784: one ellipse, bead to bead; whBulge widens it as it widens the flank
    const grooves = [];                       // G3852: the bush tyre wears lugs, never circumferential grooves
    const TT = tyreTorus(R, bead * 1.03, beadH, hw * B, grooves);
    revolve(T, ctr, ax, vProf(TT.pts.map(([r, z]) => [r, z])), 44);
    wallAt = r => { const u = (r - TT.rc) / TT.a; return Math.abs(u) < 1 ? TT.b * Math.sqrt(1 - u * u) : beadH; };
    if (L && L.tread === 'lugs') tyreLugs(T, (r, z, th) => at(r, z, th), TT, L, R);   // whSlick 2 (G3851b)
    else if (!slick) bushLugs(T, TT, R, at, prof.mil ? MIL_LUG : BUSH_LUG);
  } else revolve(T, ctr, ax, vProf(flank(-1).concat(crown, flank(1).reverse())), 44);
  if (!prof.torus && !L) for (const s of [-1, 1])
    for (const rr of [0.62, 0.70]) {
      // on the sidewall: the straight wall's 0.90 hw, or the torus where it is at that radius
      const w0 = prof.torus ? wallAt(R * rr) : hw * 0.90, w1 = prof.torus ? wallAt(R * (rr + 0.035)) + hw * 0.03 : hw * 0.93,
            w2 = prof.torus ? wallAt(R * (rr + 0.07)) : hw * 0.90;
      revolve(T, ctr, ax, [[R * rr, s * w0], [R * (rr + 0.035), s * w1], [R * (rr + 0.07), s * w2]], 36);
    }

  // ---- the rim ----------------------------------------------------------
  // G3548 (the user, 25 Oct: the tundra's "flank was protruding, and their proportions were bad"): a bush tyre sits
  // on a SMALL hub. For the torus the rim, its face, bolts, cap, valve and brake scale with the bead (Rh), not with the
  // tyre; the standard and slim wheels keep R (Rh === R), byte for byte
  // G3851: in the proposal EVERY carcass's hub follows its rim (the rim is a real 4-6" wheel), and the small parts
  // have floors and ceilings in metres, so an 8 cm tailwheel still shows a bolt, a valve and a brake you can read,
  // and a 35" tundra's hub stays a 10" wheel's
  const Rh = (prof.torus || L || rimD) ? R * prof.bead / 0.42 : R;
  const q = (v, lo, hi) => L ? clamp(v, lo, hi) : v;
  const rimK = Math.round(P.whRim == null ? 0 : P.whRim);
  const bolts0 = Math.max(3, Math.round(P.whBolts == null ? 6 : P.whBolts));
  const bolts = L && R <= 0.10 ? Math.min(bolts0, 4) : bolts0;   // a tiny split rim has 3-4 through-bolts
  // bead seats, flange lips and the well between them — the drum the
  // tyre actually mounts on, sitting INSIDE the tyre wall
  // A REAL FLANGE, standing PROUD of the bead: the tyre seats against it
  // and it closes the ring of daylight that showed between tyre and rim.
  // Rolled over at its lip, which is what the tyre bead beds into.
  // THE SECTION IS A CLOSED LOOP, so this revolves into a solid with a
  // real wall. As an open shell its inside faces showed through the well
  // and read as inverted normals.
  const wall = L ? clamp(bead * 0.07, 0.0025, 0.007) : R * 0.028;
  const outer = [
    [bead * 1.19, -beadH * 1.16], [bead * 1.21, -beadH * 1.08],
    [bead * 1.16, -beadH * 1.02], [bead * 1.02, -beadH * 0.97],
    [Rh * 0.335, -beadH * 0.52], [Rh * 0.335, beadH * 0.52],
    [bead * 1.02, beadH * 0.97], [bead * 1.16, beadH * 1.02],
    [bead * 1.21, beadH * 1.08], [bead * 1.19, beadH * 1.16],
  ];
  const inner = outer.map(([r, hh], i) => {
    const endLip = i === 0 || i === outer.length - 1;
    return [r - wall, endLip ? hh - Math.sign(hh) * wall * 0.6 : hh];
  }).reverse();
  const loop = outer.concat(inner);
  loop.push(loop[0].slice());                 // close the section
  revolve(Hb, ctr, ax, loop, 40);
  // hub barrel
  revolve(Hb, ctr, ax, [[Rh * 0.11, -hwHub * 0.92], [Rh * 0.17, -hwHub * 0.86],
    [Rh * 0.17, hwHub * 0.86], [Rh * 0.11, hwHub * 0.92]], 26);
  // THE OUTER FACE IS THE RIM STYLE — drawn on both faces, inset
  for (const s of [-1, 1]) {
    const hf = s * face;
    if (rimK === 1) {                        // SPOKED: open, see-through
      const NS = Math.max(6, bolts * 2);
      for (let k = 0; k < NS; k++) {
        const an = 2 * Math.PI * k / NS;
        taper(Hb, at(Rh * 0.165, hf * 0.80, an), at(Rh * 0.33, hf * 1.02, an),
              Rh * 0.026, Rh * 0.017, 7);
      }
      revolve(Hb, ctr, ax, [[Rh * 0.31, hf * 1.02], [Rh * 0.345, hf * 1.02],
        [Rh * 0.345, hf * 0.86], [Rh * 0.31, hf * 0.86]], 34, true);
    } else if (rimK === 2) {                 // LIGHTENED: ring + webs
      revolve(Hb, ctr, ax, [[Rh * 0.155, hf * 0.84], [Rh * 0.225, hf * 0.96],
        [Rh * 0.225, hf * 0.84], [Rh * 0.155, hf * 0.72]], 34, true);
      revolve(Hb, ctr, ax, [[Rh * 0.305, hf * 1.00], [Rh * 0.35, hf * 1.00],
        [Rh * 0.35, hf * 0.86], [Rh * 0.305, hf * 0.86]], 34, true);
      for (let k = 0; k < bolts; k++) {
        const an = 2 * Math.PI * k / bolts;
        const a0 = at(Rh * 0.20, hf * 0.92, an), a1 = at(Rh * 0.33, hf * 0.96, an);
        sweep(Hb, resample([a0, a1], 4),
              () => secBlade(Rh * 0.10, Rh * 0.030), true, ax);
      }
    } else if (rimK === 3) {                 // CAR-3: PRESSED STEEL DISC + LOCK RING (a 1940s truck's split-rim wheel)
      // the dished disc: the hub boss, a stamped stiffening ring, the dish out to the rim's well
      revolve(Hb, ctr, ax, [[Rh * 0.15, hf * 0.86], [Rh * 0.19, hf * 1.00], [Rh * 0.235, hf * 1.00], [Rh * 0.25, hf * 0.93],
        [Rh * 0.275, hf * 0.93], [Rh * 0.29, hf * 0.99], [Rh * 0.305, hf * 0.93], [bead * 0.99, hf * 0.70]], 44);
      // the split lock ring on the outer flange: a rolled band standing proud of the rim's lip
      revolve(Hb, ctr, ax, [[bead * 1.10, hf * 1.04], [bead * 1.17, hf * 1.06], [bead * 1.18, hf * 1.00],
        [bead * 1.11, hf * 0.98]], 44, true);
      // its split: a notch tab across the ring
      taper(bags.dark, at(bead * 1.10, hf * 1.05, 0.4), at(bead * 1.19, hf * 1.05, 0.4), Rh * 0.010, Rh * 0.010, 6);
    } else if (rimK === 4) {                 // CAR-3: A PRESSED WHEEL, ROUND HOLES (a plain modern wheel)
      pressedDisc(Hb, at, ax, s, hf, Rh, bead, Math.max(4, Math.min(10, bolts)));
    } else {                                 // CAST DISC: solid, dished
      revolve(Hb, ctr, ax, [[Rh * 0.16, hf * 0.80], [Rh * 0.24, hf * 1.00],
        [Rh * 0.32, hf * 0.96], [bead * 0.99, hf * 0.72]], 38);
    }
  }
  // bolt heads on the outer face, where a wheel shows them
  for (let k = 0; k < bolts; k++) {
    const an = 2 * Math.PI * k / bolts;
    bolt(bags.alloy, at(Rh * 0.255, face * 1.02, an), ax, q(Rh * 0.040, 0.0035, 0.007), q(hw * 0.10, 0.004, 0.012));
    bolt(bags.alloy, at(Rh * 0.255, -face * 1.02, an), mul(ax, -1),
         q(Rh * 0.034, 0.003, 0.006), q(hw * 0.06, 0.003, 0.008));
  }
  const cap = Math.round(P.whCap == null ? 1 : P.whCap);
  if (cap) for (const s of [-1, 1]) {
    const dome = [], ND = 8;
    for (let i = 0; i <= ND; i++) {
      const t = i / ND;
      const cR = q(Rh * 0.165, 0.012, 0.045);
      dome.push(cap === 1
        ? [cR * Math.cos(t * Math.PI / 2),
           s * (hwHub * 0.88 + q(Rh * 0.090, 0.006, 0.024) * Math.sin(t * Math.PI / 2))]
        : [cR * (1 - t), s * (hwHub * 0.88 + q(Rh * 0.020, 0.002, 0.006))]);
    }
    revolve(bags.alloy, ctr, ax, dome, 26);
  }
  if (P.whValve == null || P.whValve) {
    const an = Math.PI * 0.28;
    const b0 = at(Rh * 0.345, face * 0.80, an);
    const b1 = at(Rh * 0.405, hwHub * 1.24, an);
    const vs = L ? clamp(Rh, 0.10, 0.17) : Rh;   // a valve stem is a valve stem: ~6 mm across on any wheel
    taper(bags.dark, b0, b1, vs * 0.030, vs * 0.022, 8);
    revolve(bags.alloy, b1, nrm(sub(b1, b0)), [[vs * 0.023, 0],
      [vs * 0.023, vs * 0.034], [vs * 0.015, vs * 0.040]], 10, true);
  }

  // ---- brake --------------------------------------------------------------
  let brk = null;
  if (opt.brake) {
    // +axis IS outboard for both wheels of a pair (the station builds
    // axis = [sgn,0,0]), so inboard is simply -axis. Taking the sign from
    // the station as well flipped it back on the port wheel and put that
    // brake — and the valve — on the wrong face.
    const s = 1;
    // WS-241: THE BRAKE AS BUILT - the hold row's kind (brkHold: drum / disc / double / sailplane), else the drawn row
    // (whBrake: 0 the disc, 1 the drum, 2 the car's drum); brakeModel() is the one reading of it
    const BM = brakeModel(P), kind = BM.kind === 'car' ? 2 : -1;
    if (kind === 2) {
      // CAR-3 (the user, 13 Nov: "resize the brake disc and the inside of the wheels so they look good"): A CAR'S DRUM,
      // INSIDE THE RIM. The disc (kind 0) is an aeroplane's, sized off Rh - on a car's big rim (whRimD) it stood 0.3 m
      // proud of the wheel's inner face, larger than the rim itself. Here the drum sits in the rim's well (its radius the
      // well's, less a clearance), from the inner bead to the wheel's middle, three cooling ribs round it; a pressed
      // BACKING PLATE closes the rim's inner opening (a dish from the hub out to just inside the bead flange), its ring
      // of bolts - what the inside of a car wheel shows. No caliper.
      const wellR = Rh * 0.335 - wall, dRd = Math.max(0.02, Math.min(wellR - 0.008, bead * 0.82));
      const h0 = -s * beadH * 0.92, h1 = -s * beadH * 0.12, hb = Rh * 0.17;
      revolve(bags.brake, ctr, ax, [[hb, h1], [dRd * 0.97, h1], [dRd, h1 - s * 0.008], [dRd, h0], [hb, h0]], 32);
      for (const f of [0.3, 0.5, 0.7]) {
        const hh = h1 + (h0 - h1) * f;
        revolve(bags.brake, ctr, ax, [[dRd, hh - s * 0.006], [dRd + Math.max(0.004, 0.025 * dRd), hh - s * 0.004],
          [dRd + Math.max(0.004, 0.025 * dRd), hh + s * 0.004], [dRd, hh + s * 0.006]], 32);
      }
      const rB = Math.min(bead * 1.04, dRd + 0.04), hp = -s * beadH * 1.02;
      revolve(bags.brakefix || bags.brake, ctr, ax, [[hb * 0.55, hp - s * 0.012], [dRd * 0.55, hp - s * 0.014],
        [dRd * 1.04, hp - s * 0.006], [rB, hp + s * 0.004], [rB, hp + s * 0.012]], 36);
      for (let k = 0; k < 8; k++) {
        const an = 2 * Math.PI * (k + 0.5) / 8;
        revolve(bags.hub, at(dRd * 0.78, hp - s * 0.012, an), ax,
                [[Math.max(0.003, 0.03 * dRd), 0], [Math.max(0.003, 0.03 * dRd), -s * 0.010]], 6, true);
      }
    } else {
      // WS-241 (the user via A0, 7 Dec: "professional 3d models for the brake systems"): drawn from the real parts -
      // Cleveland 30-9 / 30-18 class calipers on a machined rotor, a Goodyear / Matco class drum on its backing plate, the
      // sailplane's drum in its hub; see brakeDraw below
      brk = brakeDraw(bags, { ctr, ax, R, Rh, hw, hwHub, beadH, bead, wall, L, q, lever: !!(opt && opt.lever) }, BM);
    }
  }
  if (WT) { T.uvf = null; Hb.uvf = null; }   // (WHEEL-TEX: the mappers are this wheel's alone)
  return brk;   // (WS-241: the brake's record - its line's port, for the layer's run up the leg; null without one)
}
// ---- WS-241: THE BRAKES AS BUILT -----------------------------------------------------------------------------------
// The user via A0, 7 Dec 2026: "do not forget professional 3d models for the brake systems, most important". Each kind
// is drawn from the real parts, sized off the wheel (its rim and its tyre), the small parts floored and ceilinged in
// metres as the hub's are (q: the proposal's clamp):
//   disc    a Cleveland 30-9 class: a machined steel rotor (1.28 x the rim's radius, ~6.4 mm) on the wheel's inboard
//           half with its drive bolts; ONE caliper astride its rim aft of the axle - the cylinder housing inboard (its
//           piston boss, the anchor ears under it), the back plate outboard (above the rim's flange), two through-bolts
//           over the rotor's edge, two anchor bolts sliding in the torque plate's bushings; the torque plate on the axle
//           flange at the leg's foot (its ring, four bolts, an arm to the caliper's ear); the bleeder on the housing's
//           crown, the inlet's B-nut on its inboard face
//   double  the same with TWO calipers either side of aft on one torque plate (the Beringer / Grove class: the bush
//           builds), a thicker rotor, a crossover tube between the two inlets
//   drum    a Goodyear / Matco class drum cast in the wheel's inboard half (three cooling fins, a turned mouth), the
//           pressed backing plate over its mouth (a dish with a stiffening ring, a lip lapped over the drum's, four flange
//           bolts, the anchor pin); a cable line works a CAM LEVER (its boss, the arm, the clevis), a hydraulic line a
//           WHEEL CYLINDER (its housing, the inlet, the bleeder)
//   sail    a Tost class drum hidden in the hub: a barrel inside the hub, a small plate, a cam lever on its cable (the
//           airbrake handle's end of travel pulls it) - on the bicycle wheel (wheelCycle) the same on its hub
// WHERE EACH PART RIDES: what turns rides the wheel unit (brake: the rotor; hub: a drum, cast in the wheel half; alloy:
// the rotor's bolts); what is bolted to the leg rides the leg (brakefix: the cast parts; brakehw: the bolts, bleeder and
// fittings; brakeline: the pigtail from the inlet). _cage_gear's proxy hands brakehw / brakeline the leg's own alloy and
// dark bags (bags the leg already draws in: no new draw call); a caller that does not (the bench, GATE GEAR) gets them
// in brakefix, or with no brakefix in alloy / dark, as before. The finishes are the gear table's (aeroskin AERO_HARD.gear:
// brake the machined steel, brakefix and hub the sand cast); no livery reaches them (the gear's hardware, never painted).
// Returns { kind, line, port, up, inb } - `port` the pigtail's top (0.78 R off the axle, inboard of the brake), where
// the layer's line up the leg starts (_cage_gear brakeRun); null without a brake.
const BRAKE_KINDS = [null, 'drum', 'disc', 'double', 'sail'];
// THE ONE READING OF THE BRAKE ROWS: brkHold (the hold the build bought: 1 drum, 2 disc, 3 double, 4 sailplane), else
// the drawn row whBrake (0 the disc, 1 the drum, 2 the car's drum); the control brkCtl (0 toe, 1 heel, 2 hand lever -
// absent: a drum's heel, a disc's toe, the sailplane's handle: GEAR_PAGE.brakeCtlOf's rule) and the line brkLine (1 a
// cable; absent hydraulic; the sailplane's is a cable). `on`: the mains are braked at all (s1Brake, absent = yes)
function brakeModel(P) {
  P = P || {};
  const held = BRAKE_KINDS[Math.round(+P.brkHold || 0)] || null;
  const w = Math.round(P.whBrake == null ? 0 : +P.whBrake);
  const kind = held || (w === 2 ? 'car' : w === 1 ? 'drum' : 'disc');
  const ctl = kind === 'sail' ? 2 : (P.brkCtl != null && isFinite(+P.brkCtl)) ? clamp(Math.round(+P.brkCtl), 0, 2)
            : kind === 'drum' ? 1 : 0;
  const line = kind === 'sail' ? 1 : Math.round(+P.brkLine || 0) === 1 ? 1 : 0;
  // WS-494: ...and the mains must HAVE wheels: a pure hull (s1On 0, the hull's keel on the water) and plain floats (no
  // amphibious wheels) brake nothing - the study's census found the 11 hulls' cockpits with a parking brake knob and toe
  // brakes' master cylinders, and this reading said disc ON. (The physics has no wheel contact there to brake: nothing
  // flies differently.) A car, a wheeled hull (s1On 1), amphibious floats (fltAmph) keep theirs
  const floats = +P.gearFloats > 0, wheels = (P.gearOn == null || !!+P.gearOn) &&
    (floats ? +P.fltAmph > 0 : (P.s1On == null || !!+P.s1On));
  const on = (P.s1Brake == null || !!+P.s1Brake) && wheels;   // (as the gear draws it: the cockpit never shows a brake the wheels lack)
  return { kind, held: !!held, ctl, line, on };
}
// a CAST BLOCK in a frame: a rounded-rectangle section in X-Y (half sizes hx, hy, corner radius r) swept along Z (half
// hz), its two ends bevelled by b - a casting's edges, never a box's (96 triangles)
function block(bag, c, X, Y, Z, hx, hy, hz, r, b) {
  r = Math.max(1e-4, Math.min(r, hx * 0.95, hy * 0.95)); b = Math.max(0, Math.min(b || 0, hz * 0.45, r * 0.8));
  const sec = ins => { const o = [], ax = hx - r, ay = hy - r, rr = Math.max(1e-5, r - ins);
    for (const [cx, cy, a0] of [[ax, ay, 0], [-ax, ay, Math.PI / 2], [-ax, -ay, Math.PI], [ax, -ay, -Math.PI / 2]])
      for (let k = 0; k <= 2; k++) { const a = a0 + Math.PI / 4 * k; o.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
    return o; };
  const P3 = (u, v, w) => [c[0] + X[0] * u + Y[0] * v + Z[0] * w, c[1] + X[1] * u + Y[1] * v + Z[1] * w,
                           c[2] + X[2] * u + Y[2] * v + Z[2] * w];
  const rings = [[-hz, b], [-hz + b, 0], [hz - b, 0], [hz, b]].map(([w, ins]) => sec(ins).map(([u, v]) => bag.v(P3(u, v, w))));
  const flip = dot(crs(X, Y), Z) < 0, K = rings[0].length;
  for (let i = 0; i < 3; i++) for (let k = 0; k < K; k++) {
    const k2 = (k + 1) % K, a = rings[i][k], b2 = rings[i][k2], c2 = rings[i + 1][k2], d = rings[i + 1][k];
    if (flip) bag.quad(d, c2, b2, a); else bag.quad(a, b2, c2, d);
  }
  const c0 = bag.v(P3(0, 0, -hz)), c1 = bag.v(P3(0, 0, hz));
  for (let k = 0; k < K; k++) { const k2 = (k + 1) % K;
    if (flip) { bag.tri(c0, rings[0][k], rings[0][k2]); bag.tri(c1, rings[3][k2], rings[3][k]); }
    else { bag.tri(c0, rings[0][k2], rings[0][k]); bag.tri(c1, rings[3][k], rings[3][k2]); } }
}
// the small hardware: a hex head or nut (24 triangles); a pipe along a path - a hose, a cable, a rigid line (6 sides)
const hexAt = (bag, p, dir, R, h) => revolve(bag, p, dir, [[R, 0], [R, h]], 6, true);
const pipe = (bag, pts, r) => sweep(bag, pts, () => secRound(r, 6), true);
// THE BRAKE'S OWN FRAME at a wheel: +ax outboard, `up` the world's up across the axle, `aft` the world's aft across it
function brakeFrame(ctr, axis) {
  const ax = nrm(axis);
  const u0 = sub([0, 1, 0], mul(ax, ax[1]));
  const up = len(u0) > 1e-6 ? nrm(u0) : nrm(crs(ax, [0, 0, 1]));
  let aft = nrm(crs(up, ax)); if (aft[2] > 0) aft = mul(aft, -1);
  const P3 = (r, h, th) => add(ctr, add(mul(ax, h), add(mul(aft, Math.cos(th) * r), mul(up, Math.sin(th) * r))));
  const radOf = th => add(mul(aft, Math.cos(th)), mul(up, Math.sin(th)));
  return { ax, inb: mul(ax, -1), up, aft, P3, radOf };
}
const BRAKE_TH = 20 * D2R;            // the caliper, the cam, the wheel cylinder: aft of the axle, a little above it
// a CAM LEVER on a plate's inboard face at (r, h, th): its boss, the arm up toward the leg, the clevis - the port is the
// clevis, where the cable takes hold
function camLever(F, fix, hwb, r, h, th, Lv) {
  const { ax, inb, up, aft, P3 } = F;
  const b = P3(r, h, th);
  revolve(fix, b, inb, [[0.0075, -0.001], [0.0075, 0.005], [0.0052, 0.0072], [0, 0.0072]], 12);
  const e0 = add(b, mul(inb, 0.0085)), dir = nrm(add(up, mul(aft, 0.30))), e1 = add(e0, mul(dir, Lv));
  sweep(fix, [e0, e1], t => { const w = 0.0062 - 0.0018 * t; return [[-0.0022, -w], [0.0022, -w], [0.0022, w], [-0.0022, w]]; }, true, ax);
  const Tg = nrm(crs(ax, dir));
  block(hwb, e1, Tg, dir, ax, 0.0045, 0.0055, 0.0042, 0.002, 0.0006);      // the clevis
  revolve(hwb, add(e1, mul(ax, 0.0052)), inb, [[0.0018, 0], [0.0018, 0.0105]], 6, true);   // its pin
  return add(e1, mul(inb, 0.0045));
}
function brakeDraw(bags, W, BM) {
  const { ctr, ax: axis, R, Rh, hw, hwHub, beadH, bead, wall, L, q, lever } = W;
  const F = brakeFrame(ctr, axis), { ax, inb, up, aft, P3, radOf } = F;
  const spin = bags.brake, spinHw = bags.alloy;
  const fix = bags.brakefix || bags.brake;
  const hwb = bags.brakehw || bags.brakefix || bags.alloy;
  const lineB = bags.brakeline || bags.brakefix || bags.dark;
  const hubIn = R * 0.40 + 0.020;                       // every leg family's foot (legBeam ... legLever): the axle flange
  const rAx = clamp(0.022 + 0.05 * R, 0.026, 0.034);    // just outside axleStub's flange (0.030)
  const TH = BRAKE_TH;
  let port = null, n = 0;
  if (BM.kind === 'disc' || BM.kind === 'double') {
    n = BM.kind === 'double' ? 2 : 1;
    // THE ROTOR: G3851's size (a Cleveland's disc is ~1.3 x the rim's radius: 7.6" on a 6" wheel), 6.4 mm (a double's
    // heavy disc 8.6 mm), its outboard face clear of the tyre's flank by the back plate and 2 mm
    let dR = L ? bead * 1.28 : Rh * 0.62;
    const tD = n > 1 ? q(Rh * 0.040, 0.0075, 0.0110) : q(Rh * 0.032, 0.0060, 0.0095);
    const g = 0.0015, tp = q(Rh * 0.022, 0.0035, 0.0050), tb = q(Rh * 0.030, 0.0040, 0.0060);
    const tT = q(Rh * 0.025, 0.004, 0.006), hT = -hubIn + tT / 2 + 0.001;
    // the rotor's inboard face clear of the torque plate on the axle flange (3 mm): a tyre wider than the leg's foot
    // (a tundra's) takes the rotor inside its width - then the rotor, its caliper's crown and back plate stay under the
    // tyre's flank (the flank rises from the bead seat at least as fast as it widens: 4 mm clear)
    const hCap = hubIn - tT - 0.003 - tD, hWant = Math.max(hw * 1.16, hw + g + tp + tb + 0.002);
    const h0 = -Math.min(hWant, hCap), h1 = h0 - tD, ch = tD * 0.22;
    if (hWant > hCap) { const over0 = q(Rh * 0.06, 0.008, 0.014), hB = -h0 - g - tp - tb;
      dR = Math.max(bead * 1.16, Math.min(dR, bead + Math.max(0, hB - beadH) - 0.004 - over0)); }   // (1.16 x the bead: >= 1.10 x the seat as the tyre is drawn, ~1 mm over the bead; 1.13 gave 57.0 mm on a 51.x seat, a hair short)
    // the bore clears the torque plate's ring on the axle flange by 3 mm (a small wheel's rotor sat on the ring)
    const rRing = rAx + clamp(0.08 * R, 0.014, 0.024);
    const dI = Math.max(L ? dR * 0.36 : Math.min(Rh * 0.22, dR * 0.40), rRing + 0.003);
    revolve(spin, ctr, ax, [[dI, h0], [dR - ch, h0], [dR, h0 - ch], [dR, h1 + ch], [dR - ch, h1], [dI, h1], [dI, h0]], 40);
    const rDb = dI + (dR - dI) * 0.16;
    for (let k = 0; k < 6; k++)
      hexAt(spinHw, P3(rDb, h1, TH + Math.PI * (2 * k + 1) / 6), inb, q(Rh * 0.022, 0.0035, 0.0055), q(Rh * 0.014, 0.0025, 0.0040));
    // THE CALIPER (Cleveland 30-9: the housing ~60 x 50 x 30 mm on a 6.00-6)
    const pad = q(Rh * 0.11, 0.014, 0.024), over = q(Rh * 0.06, 0.008, 0.014);
    const r0 = dR - pad, r1 = dR + over, rc = (r0 + r1) / 2, rh = (r1 - r0) / 2;
    const tw = q(Rh * 0.15, 0.016, 0.030), hd = q(Rh * 0.12, 0.014, 0.026);
    const hA = h1 - g - tp, hC = hA - hd / 2;
    const ra = r0 - 0.0075;
    // the torque plate: its ring on the axle flange at the leg's foot, four bolts, an arm to each caliper's ear
    revolve(fix, ctr, ax, [[rAx, hT + tT / 2], [rRing, hT + tT / 2], [rRing, hT - tT / 2], [rAx, hT - tT / 2], [rAx, hT + tT / 2]], 24);
    for (let k = 0; k < 4; k++) hexAt(hwb, P3((rAx + rRing) / 2, hT - tT / 2, TH + Math.PI / 4 + k * Math.PI / 2), inb, 0.0042, 0.0035);
    const ths = n > 1 ? [TH - 0.62, TH + 0.62] : [TH], ports = [];
    for (const th of ths) {
      const Rd = radOf(th), Tg = nrm(crs(ax, Rd)), wE = tw * 0.62 + 0.009;
      sweep(fix, [P3(rAx + 0.004, hT, th), P3(ra + 0.004, hT, th)],
            t => { const w = rRing * 0.75 + (wE - rRing * 0.75) * t; return [[-tT / 2, -w], [tT / 2, -w], [tT / 2, w], [-tT / 2, w]]; }, true, ax);
      // the cylinder housing, its anchor ears under it, the piston's boss on its inboard face
      block(fix, P3(rc, hC, th), Tg, Rd, ax, tw, rh, hd / 2, Math.min(tw, rh) * 0.45, 0.002);
      block(fix, P3(ra + 0.002, hC, th), Tg, Rd, ax, tw * 0.62 + 0.0075, 0.0075, hd / 2 - 0.0015, 0.0045, 0.0012);
      const pr = Math.min(tw, pad * 0.5) * 0.80;
      revolve(fix, P3(r0 + pad * 0.5, hA - hd, th), inb, [[pr, -0.001], [pr, 0.004], [pr * 0.86, 0.0058], [0, 0.0058]], 16);
      // the back plate outboard of the rotor, above the rim's flange
      const rB0 = Math.max(r0, bead * 1.22 + 0.002), rBh = Math.max(0.004, (r1 - rB0) / 2), hB = h0 + g + tp + tb / 2;
      block(fix, P3(rB0 + rBh, hB, th), Tg, Rd, ax, tw * 0.86, rBh, tb / 2, Math.min(tw, rBh) * 0.5, 0.0008);
      for (const sd of [-1, 1]) {
        const o = mul(Tg, sd * tw * 0.62);
        // the anchor bolts: threaded into the ears, sliding in the torque plate's bushings, their nuts inboard
        const a = add(P3(ra, hA - 0.004, th), o), e = add(P3(ra, Math.min(hT - tT / 2, hA - hd) - 0.007, th), o);
        pipe(hwb, [a, e], 0.0028);
        hexAt(hwb, add(e, mul(ax, 0.0045)), inb, 0.0048, 0.004);
        revolve(fix, add(P3(ra, hT + tT / 2 + 0.0015, th), o), inb, [[0.0058, 0], [0.0058, tT + 0.003]], 10, true);
        // the through-bolts over the rotor's rim, back plate to housing, a nut inboard
        const rTb = dR + over * 0.5;
        pipe(hwb, [add(P3(rTb, hB + tb / 2 + 0.0015, th), o), add(P3(rTb, hA - hd - 0.0015, th), o)], 0.0024);
        hexAt(hwb, add(P3(rTb, hA - hd, th), o), inb, 0.0042, 0.0035);
      }
      // the bleeder on the housing's crown, inboard; the inlet's B-nut on its inboard face
      const bd = nrm(add(Rd, mul(inb, 0.55))), b0 = add(P3(r1 - 0.001, hC - hd * 0.2, th), mul(Tg, tw * 0.45));
      hexAt(hwb, b0, bd, 0.0036, 0.003);
      taper(hwb, add(b0, mul(bd, 0.003)), add(b0, mul(bd, 0.011)), 0.0021, 0.0015, 6);
      const ip = add(P3(rc + rh * 0.30, hA - hd, th), mul(Tg, -tw * 0.42));
      hexAt(hwb, add(ip, mul(ax, 0.001)), inb, 0.0055, 0.0065);
      ports.push(add(ip, mul(inb, 0.0055)));
    }
    if (n > 1) {                                           // the crossover tube between the two inlets
      const [a, b] = ports, m = add(mul(add(a, b), 0.5), mul(inb, 0.014));
      pipe(lineB, bez(a, m, b, 8), 0.0022);
    }
    port = ports[ports.length - 1];
  } else if (BM.kind === 'drum') {
    n = 1;
    // THE DRUM: cast in the wheel's inboard half (the hub bag: the wheel's own casting), inside the rim's well and out
    // past its lip, three cooling fins, a turned mouth
    const wellR = Rh * 0.335 - wall;
    const dRi = Math.max(0.022, Math.min(wellR - 0.004, bead * 0.86));            // in the rim's well
    const dRd = Math.max(dRi, bead * 0.86);                                       // past the wheel's face: its size
    const tk = clamp(0.06 * dRd, 0.003, 0.006), fin = clamp(0.05 * dRd, 0.003, 0.0055), ft = 0.0018;
    const hF = -beadH * 1.02, extW = q(Rh * 0.09, 0.012, 0.024);
    const ext = Math.max(0.006, Math.min(extW, hubIn - beadH * 1.16 - 0.006));    // (its plate's dish must reach the flange)
    const hIn = -beadH * 0.35, hOut = -(beadH * 1.16 + ext), lip = clamp(0.08 * dRd, 0.004, 0.008);
    const prof = [[dRi - tk, hIn], [dRi, hIn], [dRi, hF + 0.002], [dRd, hF - 0.001]];
    const f0 = hF - 0.003, f1 = hOut + lip + 0.003, nF = Math.max(0, Math.min(3, Math.floor((f0 - f1) / (2 * ft + 0.003))));
    for (let k = 0; k < nF; k++) { const hm = f0 + (f1 - f0) * (k + 0.5) / nF; prof.push([dRd, hm + ft], [dRd + fin, hm], [dRd, hm - ft]); }
    prof.push([dRd, hOut + lip], [dRd + fin * 0.9, hOut + lip * 0.7], [dRd + fin * 0.9, hOut], [dRd - tk, hOut], [dRd - tk, hF - 0.001],
              [dRi - tk, hF + 0.002], [dRi - tk, hIn]);
    revolve(bags.hub, ctr, ax, prof, 28);
    // THE BACKING PLATE: a pressed dish from the axle flange out over the drum's mouth, a stiffening ring, its edge
    // lapped over the drum's lip (the labyrinth that keeps the mud out)
    const hp = hOut - 0.0015, dish = clamp(hubIn - 0.0005 + hp, 0.004, 0.035), tpl = 0.0025, rE = dRd + fin * 0.9 + 0.0025;
    const ob = [[rAx, hp - dish], [rAx + 0.45 * (dRd - rAx), hp - dish * 0.92], [rAx + 0.66 * (dRd - rAx), hp - dish * 0.40],
                [dRd * 0.96, hp - dish * 0.22], [rE, hp - 0.001], [rE, hp + 0.004]];
    const ib = ob.map(([r, h], i) => i >= 4 ? [r - tpl, i === 5 ? hp + 0.004 : h + tpl] : [r, h + tpl]).reverse();
    revolve(fix, ctr, ax, ob.concat(ib, [ob[0]]), 24);
    const faceAt = r => { for (let i = 0; i < 4; i++) if (r <= ob[i + 1][0]) { const t = (r - ob[i][0]) / Math.max(1e-6, ob[i + 1][0] - ob[i][0]); return ob[i][1] + (ob[i + 1][1] - ob[i][1]) * t; } return hp; };
    for (let k = 0; k < 4; k++) hexAt(hwb, P3(rAx + 0.008, hp - dish, TH + Math.PI / 4 + k * Math.PI / 2), inb, 0.0042, 0.0035);
    // the anchor pin, opposite the actuator: a boss and its nut
    const rP = rAx + 0.62 * (dRd - rAx), hPn = faceAt(rP);
    revolve(fix, P3(rP, hPn + 0.001, TH + Math.PI), inb, [[0.0085, 0], [0.0085, 0.004]], 12, true);
    hexAt(hwb, P3(rP, hPn - 0.003, TH + Math.PI), inb, 0.0062, 0.0045);
    const rA = rAx + 0.70 * (dRd - rAx), hAc = faceAt(rA);
    if (BM.line) port = camLever(F, fix, hwb, rA, hAc, TH, clamp(0.55 * dRd, 0.035, 0.07));
    else {
      // THE WHEEL CYLINDER: its housing through the plate, laid along the plate's tangent, the inlet and the bleeder
      const hx = clamp(0.22 * dRd, 0.009, 0.020), hy = clamp(0.12 * dRd, 0.005, 0.0085);
      const rW = Math.min(rA, Math.sqrt(Math.max(0, (rE - 0.003) ** 2 - hx * hx)) - hy);   // (inside the plate's rim)
      const Rd = radOf(TH), Tg = nrm(crs(ax, Rd)), c = add(P3(rW, faceAt(rW) - 0.005, TH), mul(inb, 0.001));
      block(fix, c, Tg, Rd, ax, hx, hy, 0.0065, Math.min(0.004, hy * 0.6), 0.001);
      const ip = add(c, mul(inb, 0.0065));
      hexAt(hwb, ip, inb, 0.0052, 0.006);
      const b0 = add(c, add(mul(Rd, hy), mul(Tg, hx * 0.6))), bd = nrm(add(mul(Rd, 0.3), inb));
      hexAt(hwb, b0, bd, 0.0034, 0.003);
      taper(hwb, add(b0, mul(bd, 0.003)), add(b0, mul(bd, 0.010)), 0.0020, 0.0014, 6);
      port = add(ip, mul(inb, 0.006));
    }
  } else if (BM.kind === 'sail') {
    n = 1;
    port = hubDrum(bags, F, { rS: Math.max(0.02, Rh * 0.22), rIn: Rh * 0.16, hb0: -hwHub * 0.50, hb1: -hwHub * 0.96, rAx: Math.max(0.010, Rh * 0.10) }, BM, hwb, hwb);   // (as the bicycle wheel's: no new draw)
  }
  if (!port) return null;
  return { kind: BM.kind, line: BM.line, n, ...brakePigtail(lineB, F, ctr, R, port, BM.line ? 0.0032 : 0.0028, hw * 1.10 + 0.004, lever) };
}
// THE SAILPLANE'S DRUM, hidden in the hub (Tost class): a barrel round the hub's inboard end (the hub's casting: hub), a
// small backing plate over it (brakefix), the cam lever on it (the cable's port)
function hubDrum(bags, F, D, BM, hwb, fix) {
  const { ax, inb, P3 } = F;
  const { rS, rIn, hb0, hb1, rAx } = D;
  revolve(bags.hub, P3(0, 0, 0), ax, [[rIn, hb0], [rS, hb0 - 0.003], [rS, hb1], [rIn, hb1], [rIn, hb0]], 24);
  const hp = hb1 - 0.0015;
  revolve(fix, P3(0, 0, 0), ax, [[rAx, hp - 0.004], [rS + 0.002, hp - 0.0025], [rS + 0.002, hp + 0.003], [rS - 0.001, hp + 0.003],
                                 [rS - 0.001, hp + 0.0005], [rAx, hp - 0.0015], [rAx, hp - 0.004]], 20);
  return camLever(F, fix, hwb, Math.max(rAx + 0.006, rS * 0.70), hp - 0.0035, BRAKE_TH, clamp(1.4 * rS, 0.03, 0.05));
}
// THE PIGTAIL: from the port inboard a little, then up to 0.78 R off the axle, where the layer's line up the leg takes
// over (a hose on a hydraulic brake, the cable's sheath on a mechanical one)
// (clr: the tyre's inboard face off the wheel's centre plane - the line steps inboard past it before it climbs; a
// wide tundra tyre over a narrow hub had the sailplane drum's cable rising through the tyre)
// (flat: a trailing arm's wheel - no climb: the layer runs the hose along the arm to its pivot; standing 0.78 R over the
// axle, it rode the arm up into the leg's boot at full stroke)
function brakePigtail(lineB, F, ctr, R, port, rl, clr, flat) {
  const { ax, inb, up } = F;
  const v = sub(port, ctr), rv = sub(v, mul(ax, dot(v, ax))), sIn = Math.max(0.012, clr != null ? dot(v, ax) + clr : 0);
  const want = 0.78 * R, a = dot(rv, up), k = flat ? 0.012 : Math.max(0.03, -a + Math.sqrt(Math.max(0, a * a - dot(rv, rv) + want * want)));
  const p1 = add(port, mul(inb, sIn)), p2 = add(p1, mul(up, k));
  pipe(lineB, resample(bez(port, add(p1, mul(up, k * 0.12)), p2, 10), 7), rl);
  return { port: p2, up, inb, aft: F.aft, rl };
}
// ---- THE SPAT -------------------------------------------------------------
// A wheel fairing is a STREAMLINED BODY, and the shape is the whole point
// of it — the first attempt was a swept teardrop that read as a blob, so
// it was deleted rather than left rough (user: properly or not at all).
//
// Built as a chordwise loft in the wheel's own plane: a rounded nose
// AHEAD of the tyre, maximum depth just aft of the axle, then a long fine
// run-out behind — and an elliptical section at every station, narrow at
// the crown and full at the axle line, so it is egg-shaped rather than a
// tube. The bottom is OPEN on a chord line so the tyre reaches the
// ground, and the opening carries a rolled edge bead, which is what a
// real glassfibre spat has where the two halves are joined.
// G133 made the shape an INSTRUMENT: the fifth argument is now an option
// object { full, skirt, tail, rake, width } (a bare boolean still reads as
// `full`, so the bench and every old caller stand). `tail` stretches the
// run-out into a droplet, `skirt` deepens or lifts the opening around the
// mode's own base, `rake` tips the whole shell nose-down (a taildragger's
// spat is set to its flying attitude, not its parked one), `width` follows
// a fat tyre. All defaults reproduce the pre-G133 shell exactly.
function spat(bags, hub, axis, R, o) {
  const O = (o && typeof o === 'object') ? o : { full: !!o };
  const full = !!O.full;
  const tail = clamp(O.tail || 1, 0.70, 1.60);
  const wid = clamp(O.width || 1, 0.80, 1.50);
  const rake = clamp(O.rake || 0, -25, 25) * D2R;
  const ax = nrm(axis);
  let up = sub([0, 1, 0], mul(ax, dot([0, 1, 0], ax)));
  up = nrm(up);
  let fwd = crs(up, ax);
  if (fwd[2] < 0) fwd = mul(fwd, -1);            // point it at the nose
  // the rake tips fwd/up in their own plane, so it is side-agnostic (a
  // rotation about `ax` would nose the two spats of a pair opposite ways)
  if (rake) {
    const cR = Math.cos(rake), sR = Math.sin(rake);
    const f2 = nrm(add(mul(fwd, cR), mul(up, -sR)));
    up = nrm(add(mul(up, cR), mul(fwd, sR)));
    fwd = f2;
  }
  // SPAT-NOSE-DEPTH (15 Nov, the 172's wheel pants from its blueprint): the nose's reach ahead of the axle and the
  // shell's depth, as multiples of the tyre (absent 1: the shell as it always was)
  const noseK = clamp(O.nose || 1, 0.70, 1.80), depK = clamp(O.depth || 1, 0.70, 1.50);
  const zN = R * 1.62 * noseK, zT = R * 2.45 * tail;     // nose ahead, tail behind
  const Hm = R * 1.20 * depK, Wm = R * 0.62 * wid;      // depth and half width
  const yCut = -R * clamp((full ? 0.80 : 0.48) + (O.skirt || 0), 0.30, 0.92);
  // FAIR-FACET (16 Nov, the 172's wheel pants, the user: "more pointy at the front and the back ... a polygonal shape
  // with beveled edges ... alternative wheel fairings"): style 1 = a pointed nose and tail and an octagonal section (a
  // box with its four long edges bevelled); `kick` (x R) sweeps the tail up behind the tyre (clear of a tail-down
  // rotation). Absent: the rounded shell, level, as it always was
  const style = Math.round(O.style || 0) === 1 ? 1 : 0, kick = clamp(O.kick || 0, 0, 0.8);
  const NT = 30, NA = 22;
  // THE FAIRING IS THE GREATER OF TWO SHAPES. Streamline alone is
  // shallower than the tyre at the front and back of the wheel, and the
  // wheel punched through it; the envelope alone is a drum. Take the max
  // and it encloses the wheel AND runs out to a fine tail.
  const gap = R * 0.07;
  const env = z => Math.abs(z) < R ? Math.sqrt(Math.max(0, R * R - z * z)) : 0;
  const stream = style === 1
    ? (z => z >= 0 ? Hm * Math.max(0, 1 - Math.pow(z / zN, 1.6))
                   : Hm * Math.max(0, 1 - Math.pow(-z / zT, 1.35)))
    : (z => z >= 0
      ? Hm * Math.sqrt(Math.max(0, 1 - (z / zN) * (z / zN)))
      : Hm * Math.pow(Math.max(0, 1 - Math.pow(-z / zT, 1.85)), 0.62));
  // the section point at angle an (0 crown, pi keel): the ellipse, or (style 1) the bevelled box - the ray from the
  // centre to the octagon |x| <= 1, |y| <= 1, |x| + |y| <= 2 - BEV (the bevel cuts BEV off each corner)
  const BEV = 0.62;
  const sec = (an, Hh, Ww) => {
    const ux = Math.sin(an), uy = Math.cos(an);
    if (style !== 1) return [Ww * ux, Hh * uy];
    const r = 1 / Math.max(Math.abs(ux), Math.abs(uy), (Math.abs(ux) + Math.abs(uy)) / (2 - BEV), 1e-9);
    return [Ww * r * ux, Hh * r * uy];
  };
  // where the section meets the cut, measured from the crown (the octagon's y falls monotonically with an)
  const aCut = Hh => {
    if (style !== 1) return Math.acos(clamp(yCut / Hh, -1, 1));
    if (sec(Math.PI, Hh, 1)[1] >= yCut) return Math.PI;
    let lo = 0, hi = Math.PI;
    for (let k = 0; k < 40; k++) { const m = 0.5 * (lo + hi); if (sec(m, Hh, 1)[1] > yCut) lo = m; else hi = m; }
    return 0.5 * (lo + hi);
  };
  // the tail's sweep up, from just behind the axle to the tip (a parabola: level where it leaves the tyre)
  const z0K = -R * 0.6;
  const kickAt = z => kick > 0 && z < z0K ? kick * R * Math.pow((z0K - z) / Math.max(1e-6, zT + z0K), 2) : 0;
  const Hat = z => Math.max(stream(z), env(z) > 0 ? env(z) + gap : 0);
  const Wat = z => {
    // full width wherever the tyre is, easing out just past it
    const kw = clamp((R * 1.06 - Math.abs(z)) / (R * 0.28), 0, 1);
    return Math.max(Wm * Math.pow(Math.max(0, stream(z) / Hm), 0.62),
                    (R * 0.40 + gap) * kw);
  };
  const bag = bags.fair;
  const rows = [], edges = [[], []];
  // FAIR-FACET (16 Nov, the user: "cut clean and straight, just in the last little portion"): the faceted shell stops
  // short of its point (CUT of the tail's run) and is closed by a flat end; the rounded one runs to its tip as always
  const CUT = style === 1 ? 0.86 : 1, endPts = [];
  for (let i = 0; i <= NT; i++) {
    const t = i / NT;
    const z = zN - t * (zN + zT * CUT);
    const Hh = Math.max(1e-4, Hat(z)), Ww = Math.max(1e-4, Wat(z));
    // where the section meets the cut, measured from the crown
    const aMax = aCut(Hh);                       // 0 = crown, pi = keel
    const yK = kickAt(z);
    const row = [];
    for (let j = 0; j <= NA; j++) {
      const an = -aMax + 2 * aMax * j / NA;
      const [x, y] = sec(an, Hh, Ww);
      const pp = add(hub, add(mul(fwd, z), add(mul(up, y + yK), mul(ax, x))));
      row.push(bag.v(pp));
      if (i === NT && CUT < 1) endPts.push(pp);
    }
    rows.push(row);
    // THE BEAD RUNS WHERE THE OPENING IS (A7, 2026-09-21, the user of
    // Screenshots 2026-09-17 192550/192612: "the fairings' faulty edges,
    // front and back"). Ahead of and behind the tyre the section shrinks
    // under the cut line, aMax reaches pi and the ring closes - and both
    // edge polylines went on to the tips ALONG THE KEEL, one on top of the
    // other: two 6 mm beads swept down the closed nose and tail, a ridge
    // with a pinch where they parted at the opening's ends. The edges stop
    // at the last open station; the closed run-out is plain shell.
    if (aMax < Math.PI - 1e-3) {
      const pE = an2 => { const q = sec(an2, Hh, Ww);
        return add(hub, add(mul(fwd, z), add(mul(up, q[1] + yK), mul(ax, q[0])))); };
      edges[0].push(pE(-aMax));
      edges[1].push(pE(aMax));
    }
  }
  // the (fwd, up, ax) frame flips handedness with the wheel side, which
  // turned one fairing of the pair inside out
  //
  // THE SIGN WAS INVERTED, and the reason it survived is that this term only
  // ever made the PAIR agree with each other — measured, both sides came out
  // 1599 faces inward against 329 outward, so left and right were consistently
  // wrong and nothing about the pair looked asymmetric. A fairing lit from
  // inside reads as a dark shell rather than as an obvious hole, which is why
  // the tyre's version of this (G20b) was caught and the spat's was not.
  // Counting normals against the outward radial is what found it; comparing
  // the two sides never could.
  const hand = dot(crs(fwd, up), ax) >= 0 ? -1 : 1;
  for (let i = 0; i < NT; i++) for (let j = 0; j < NA; j++) {
    if (hand > 0)
      bag.quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]);
    else
      bag.quad(rows[i][j + 1], rows[i][j], rows[i + 1][j], rows[i + 1][j + 1]);
  }
  // the faceted shell's flat end: a fan from its centre, every face turned to look aft
  if (CUT < 1 && endPts.length > 2) {
    const cc = endPts.reduce((a, q) => add(a, mul(q, 1 / endPts.length)), [0, 0, 0]), ic = bag.v(cc), last = rows[NT];
    const aft = mul(fwd, -1);
    for (let j = 0; j < NA; j++) {
      const nn = crs(sub(endPts[j], cc), sub(endPts[j + 1], cc));
      if (dot(nn, aft) >= 0) bag.tri(ic, last[j], last[j + 1]); else bag.tri(ic, last[j + 1], last[j]);
    }
  }
  // the rolled edge bead down both sides of the opening
  for (const e of edges)
    if (e.length >= 2) sweep(bag, resample(e, 24), () => secRound(R * 0.030, 7), true);
}

// ---- AN AIRFRAME FROM A MESH ---------------------------------------------
// Same contract as the stub, backed by the real exported fuselage. The
// export is a whole aeroplane (wings, interior, instruments), so faces
// are filtered to the CAGE MATERIALS — that set is exactly the fuselage
// skin, 1272 faces of it, and it keeps the wings out of the sections.
//
// surf(z, ang) is answered from a table baked once: slice the mesh at
// each station, then cast a ray from the section centre at each angle
// and keep the OUTERMOST hit. Ray casting (rather than tracing the
// section into an ordered loop) means a slice that comes back as loose
// segments still answers correctly.
// boomTube = the G26 rod boom: it IS the aft fuselage — the tailwheel
// probes it, and the fin/stab deck sweep (which borrows this set) must
// trace its top line to the tail
const CAGE_MATS = new Set(["body", "pillarWindow", "pillarCabin",
  "pillarPassenger", "pillarTail", "pillarFront", "windshield",
  "skyWindows", "pilotWindow", "pasengerWindow", "ceilingLoop",
  "floorLoop", "waistband", "boomTube", "taper", "pillarTaper",
  "taperPanel"]);
// ---- CLOSING THE SECTION OVER WHAT IS NOT THERE ---------------------------
// A ray that hits nothing came back as radius ZERO, and every consumer of this
// contract believed it. Zero is not "there is no surface here" — it reads as
// "the surface is on the centreline", so `surf` handed back the middle of the
// cabin, and the lift-strut doubler, the gear leg root and the fitting site
// all went there. That is the user's report exactly: the plate hunts for skin,
// finds none, and the fitting ends up inside the cockpit and through the pilot.
//
// AND THE HOLE IS NORMAL. `doorGone` takes the door panel away and leaves the
// opening; an open cockpit has no side at all; a naked frame is holes with an
// aeroplane round them. On the build that was reported, stations z 1.85..2.70
// answered ZERO over two thirds of the ring — the whole flank, both sides,
// which is precisely the band a main leg and a lift strut root in.
//
// A HOLE IS NOT A SHAPE. What a fitting wants is the ENVELOPE — the surface
// the covering would lie on — and the aeroplane's own skin either side of the
// gap says where that is.
//
// THE GAP IS CLOSED ALONG THE BODY, NOT ROUND THE SECTION, and that is the
// whole of the method. A fuselage changes slowly from frame to frame and fast
// from keel to crown, so the trustworthy neighbours of a missing flank are the
// SAME ANGLE at the stations fore and aft of it — the line the fabric would
// run — and not the crown and keel of its own ring. Measured on the reported
// build: closing round the ring put the flank at 0.42 m, because it was
// interpolating a 0.29 m flank between a 0.64 m keel and a 0.64 m crown;
// closing along the body puts it at 0.29 m, which is what the frames either
// side of the door actually measure.
//
// The ring is still the fallback, for an angle that is open at EVERY station
// (a fuselage with no top at all): walk to the nearest hit each way and
// interpolate, then relax those cells against their neighbours so the two
// fills meet without a step. A station with no section at all — the gap
// between a pod and its rod boom — takes its centre line the same way.
//
// WHAT IT DOES NOT DO IS PRETEND. `HIT` is kept and published as `solidAt`, so
// a fitting can ask whether there is real skin under it before it bolts a
// doubler to a hole: no skin, no plate — root on the structure instead. That
// is the other half of the user's ask and it lives at the call sites.
//
// -> the number of cells filled, or -1 when the mesh answered nothing at all.
function airframeClose(RAD, HIT, CY, LIVE, NZ, NA) {
  const live = [];
  for (let i = 0; i <= NZ; i++) if (LIVE[i]) live.push(i);
  if (!live.length) return -1;
  // the centre line first: a station with no section has none of its own, and
  // every radius below is measured from it
  for (let i = 0; i <= NZ; i++) {
    if (LIVE[i]) continue;
    let lo = -1, hi = -1;
    for (const j of live) { if (j < i) lo = j; else { hi = j; break; } }
    const A = lo < 0 ? hi : lo, B = hi < 0 ? lo : hi;
    const t = (lo < 0 || hi < 0) ? 0 : (i - lo) / (hi - lo);
    CY[i] = CY[A] + (CY[B] - CY[A]) * t;
  }
  let filled = 0;
  const ring = [];                     // what the body could not answer
  // 1. ALONG THE BODY, at this angle
  for (let k = 0; k < NA; k++) {
    const col = [];
    for (let i = 0; i <= NZ; i++) if (HIT[i][k]) col.push(i);
    for (let i = 0; i <= NZ; i++) {
      if (HIT[i][k]) continue;
      if (!col.length) { ring.push([i, k]); continue; }
      let lo = -1, hi = -1;
      for (const j of col) { if (j < i) lo = j; else { hi = j; break; } }
      const A = lo < 0 ? hi : lo, B = hi < 0 ? lo : hi;
      const t = (lo < 0 || hi < 0) ? 0 : (i - lo) / (hi - lo);
      RAD[i][k] = RAD[A][k] + (RAD[B][k] - RAD[A][k]) * t;
      filled++;
    }
  }
  if (!ring.length) return filled;
  // 2. ...and round the section for an angle the body never answered
  const known = (i, k) => HIT[i][k] || RAD[i][k] > 0;
  for (const [i, k] of ring) {
    let a = 1, b = 1;
    while (a < NA && !known(i, (k - a + NA) % NA)) a++;
    while (b < NA && !known(i, (k + b) % NA)) b++;
    if (a >= NA && b >= NA) continue;             // nothing on this ring
    const ra = RAD[i][(k - a + NA) % NA], rb = RAD[i][(k + b) % NA];
    RAD[i][k] = a >= NA ? rb : b >= NA ? ra : ra + (rb - ra) * (a / (a + b));
    filled++;
  }
  // 3. and settle them, so a bridged crown meets the fill either side of it
  //    without a step. Gauss-Seidel in place — it carries this sweep's own
  //    progress into the next cell, so it settles in about half the passes a
  //    Jacobi sweep needs — stopped on the answer, not on a count: a hundredth
  //    of a millimetre is far below anything a fitting can see.
  const at = (i, k) => RAD[i < 0 ? 0 : i > NZ ? NZ : i][(k + NA) % NA];
  for (let pass = 0; pass < 200; pass++) {
    let worst = 0;
    for (const [i, k] of ring) {
      const v = 0.25 * (at(i - 1, k) + at(i + 1, k) +
                        at(i, k - 1) + at(i, k + 1));
      const d = Math.abs(v - RAD[i][k]);
      if (d > worst) worst = d;
      RAD[i][k] = v;
    }
    if (worst < 1e-5) break;
  }
  return filled;
}

// THE BAKE, over a plain indexed mesh — `V` a list of points, `F` a list of
// index arrays, already filtered to the skin. Split out of objAirframe so a
// FROZEN export and a LIVE cage reach the contract by the same code path
// instead of two that can drift; the parser below and cageAirframe are now
// only their two front doors.
function meshAirframe(V, F) {
  if (!F || !F.length) return null;
  let z0 = 1e9, z1 = -1e9;
  for (const f of F) for (const i of f) {
    if (V[i][2] < z0) z0 = V[i][2];
    if (V[i][2] > z1) z1 = V[i][2];
  }
  z0 += 1e-4; z1 -= 1e-4;
  const NZ = 96, NA = 72;
  // bucket faces by the stations they span, so each slice tests few
  const buckets = Array.from({ length: NZ + 1 }, () => []);
  const iz = z => clamp(Math.floor((z - z0) / (z1 - z0) * NZ), 0, NZ);
  for (const f of F) {
    let a = 1e9, b = -1e9;
    for (const i of f) { a = Math.min(a, V[i][2]); b = Math.max(b, V[i][2]); }
    for (let k = iz(a); k <= iz(b); k++) buckets[k].push(f);
  }
  const RAD = [], CY = [], HIT = [], LIVE = [];
  for (let i = 0; i <= NZ; i++) {
    const z = z0 + (z1 - z0) * i / NZ;
    // slice: every face crossing this plane yields one segment
    const segs = [];
    let yLo = 1e9, yHi = -1e9;
    for (const f of buckets[i]) {
      const hits = [];
      for (let k = 0; k < f.length; k++) {
        const A = V[f[k]], B = V[f[(k + 1) % f.length]];
        const dA = A[2] - z, dB = B[2] - z;
        if ((dA > 0) === (dB > 0)) continue;
        const t = dA / (dA - dB);
        hits.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]);
      }
      if (hits.length >= 2) {
        segs.push([hits[0], hits[1]]);
        for (const p of hits) { yLo = Math.min(yLo, p[1]); yHi = Math.max(yHi, p[1]); }
      }
    }
    const cy = segs.length ? (yLo + yHi) / 2 : 0;
    CY.push(cy); LIVE.push(segs.length > 0);
    const row = [], hit = [];
    for (let k = 0; k < NA; k++) {
      const ang = -Math.PI + 2 * Math.PI * k / NA;
      const dx = Math.sin(ang), dy = -Math.cos(ang);   // 0 = straight down
      let best = 0;
      for (const [A, B] of segs) {
        const ex = B[0] - A[0], ey = B[1] - A[1];
        const den = dx * ey - dy * ex;
        if (Math.abs(den) < 1e-12) continue;
        const rx = A[0] - 0, ry = A[1] - cy;
        const t = (rx * ey - ry * ex) / den;          // along the ray
        const u = (rx * dy - ry * dx) / den;          // along the segment
        if (t > best && u >= 0 && u <= 1) best = t;
      }
      row.push(best);
      // A MISS IS A MISS, not a radius (see airframeClose): the ray left the
      // section without touching anything, and the honest reading of that is
      // "no skin at this angle", never "the skin is on the centreline".
      hit.push(best > 0);
    }
    RAD.push(row); HIT.push(hit);
  }
  const open = airframeClose(RAD, HIT, CY, LIVE, NZ, NA);
  if (open < 0) return null;                // nothing was hit anywhere
  const radAt = (z, ang) => {
    const fz = clamp((z - z0) / (z1 - z0) * NZ, 0, NZ);
    const i0 = Math.floor(fz), i1 = Math.min(NZ, i0 + 1), tz = fz - i0;
    let a = ang;
    while (a < -Math.PI) a += 2 * Math.PI;
    while (a > Math.PI) a -= 2 * Math.PI;
    const fa = (a + Math.PI) / (2 * Math.PI) * NA;
    const k0 = Math.floor(fa) % NA, k1 = (k0 + 1) % NA, ta = fa - Math.floor(fa);
    const r0 = RAD[i0][k0] * (1 - ta) + RAD[i0][k1] * ta;
    const r1 = RAD[i1][k0] * (1 - ta) + RAD[i1][k1] * ta;
    return r0 * (1 - tz) + r1 * tz;
  };
  const cyAt = z => {
    const fz = clamp((z - z0) / (z1 - z0) * NZ, 0, NZ);
    const i0 = Math.floor(fz), i1 = Math.min(NZ, i0 + 1), tz = fz - i0;
    return CY[i0] * (1 - tz) + CY[i1] * tz;
  };
  const surf = (z, ang) => {
    const r = radAt(z, ang);
    return [Math.sin(ang) * r, cyAt(z) - Math.cos(ang) * r, z];
  };
  // IS THERE ANYTHING HERE TO BOLT TO? True only when all four table samples
  // under the point were real skin. A fitting asks this before it draws a
  // doubler: over an opening — a removed door, an open cockpit, a bare frame
  // — the envelope above is still the right SHAPE, and it is still nothing to
  // rivet a plate onto, so the fitting roots on the structure instead.
  const solidAt = (z, ang) => {
    const fz = clamp((z - z0) / (z1 - z0) * NZ, 0, NZ);
    const i0 = Math.floor(fz), i1 = Math.min(NZ, i0 + 1);
    let a = ang;
    while (a < -Math.PI) a += 2 * Math.PI;
    while (a > Math.PI) a -= 2 * Math.PI;
    const fa = (a + Math.PI) / (2 * Math.PI) * NA;
    const k0 = Math.floor(fa) % NA, k1 = (k0 + 1) % NA;
    return !!(HIT[i0][k0] && HIT[i0][k1] && HIT[i1][k0] && HIT[i1][k1]);
  };
  const keelAt = z => surf(z, 0)[1];
  const halfWAt = z => Math.abs(surf(z, Math.PI / 2)[0]);
  const heightAt = z => (surf(z, Math.PI)[1] - surf(z, 0)[1]) / 2;
  const nrmAt = (z, ang) => {
    const e = 0.01;
    const a = surf(z, ang - e), b = surf(z, ang + e), c = surf(z + 0.05, ang);
    const n = nrm(crs(sub(b, a), sub(c, surf(z, ang))));
    return dot(n, [0, -1, 0]) > 0 ? n : mul(n, -1);
  };
  return { z0, z1, surf, keelAt, halfWAt, heightAt, cyAt, nrmAt, solidAt,
           // how much of the envelope was inferred rather than measured —
           // the gates read it, and it is the one number that says "this
           // aeroplane has openings where fittings go"
           open: open, mesh: { V, F }, stub: false };
}

function objAirframe(text) {
  const V = [], F = [];
  let cur = null;
  for (const line of text.split("\n")) {
    if (line.startsWith("v ")) {
      const p = line.trim().split(/\s+/);
      V.push([+p[1], +p[2], +p[3]]);
    } else if (line.startsWith("usemtl ")) cur = line.slice(7).trim();
    else if (line.startsWith("f ") && CAGE_MATS.has(cur)) {
      F.push(line.trim().split(/\s+/).slice(1)
        .map(s => parseInt(s.split("/")[0], 10) - 1));
    }
  }
  return meshAirframe(V, F);
}

// THE LIVE CAGE, in the same contract — this is what the stub was always a
// stand-in for. Takes the cage mesh as built (`{V, F:[{v, m}]}`) and the scale
// that turns cage units into metres.
//
// The hardware is METRIC and the aeroplane is not: the cage is generated at
// its own size and worn at `planeScale`, so the conversion happens ONCE, here,
// on the vertices. Every leg, pad, lug and bolt downstream is then in metres
// without knowing a cage exists — which is the same rule the crew layer
// follows, and the reason a pilot or a wheel can be the ruler at all.
//
// Faces are filtered to the skin materials for the reason the OBJ path filters
// them: an interior, a dash and a set of seats are inside the body, and a ray
// cast from the section centre would otherwise stop on the nearest of them.
function cageAirframe(mesh, scale) {
  if (!mesh || !mesh.V || !mesh.F) return null;
  const k = scale || 1;
  const V = mesh.V.map(p => [p[0] * k, p[1] * k, p[2] * k]);
  // AS-BUILT, not as-displayed (G29, user: the undercarriage moved with
  // `explode`): a cut part's faces carry their translation as `cutOff` —
  // measure every part back at its own place, the dims-pane rule. Cut
  // verts are per-part duplicates, so each is moved back exactly once.
  const F = [], undone = new Set();
  for (const f of mesh.F)
    if (f && f.v && f.v.length >= 3 && CAGE_MATS.has(f.m)) {
      if (f.cutOff)
        for (const i of f.v) {
          if (undone.has(i)) continue;
          undone.add(i);
          V[i] = [V[i][0] - f.cutOff[0] * k, V[i][1] - f.cutOff[1] * k,
                  V[i][2] - f.cutOff[2] * k];
        }
      F.push(f.v.slice());
    }
  return meshAirframe(V, F);
}
function drawBody(parent, AF) {
  const bag = Bag();
  const map = new Map();
  const vid = i => {
    if (!map.has(i)) map.set(i, bag.v(AF.mesh.V[i]));
    return map.get(i);
  };
  for (const f of AF.mesh.F) {
    if (f.length === 3) bag.tri(vid(f[0]), vid(f[1]), vid(f[2]));
    else if (f.length >= 4) bag.quad(vid(f[0]), vid(f[1]), vid(f[2]), vid(f[3]));
  }
  bag.mesh(parent, MAT.body);
}
// ---- FITMENTS -------------------------------------------------------------
// Where the leg meets the aeroplane. Each returns the ATTACH FRAME the
// leg then grows from, so the leg never has to know about the body.
// n = the surface's outward normal (downward-ish on a belly).
function fitFrame(AF, z, ang) {
  const p = AF.surf(z, ang), n = AF.nrmAt(z, ang);
  const fore = nrm(sub(AF.surf(z + 0.05, ang), AF.surf(z - 0.05, ang)));
  const side = nrm(crs(n, fore));
  return { p, n, fore, side };
}
// a bolted DOUBLER PAD: the plate that spreads a leg's load into the
// skin. Sits ON the surface, follows it, and carries its own bolts.
// A PLATE MAY NOT WRAP ITSELF ROUND THE AEROPLANE. `W` is an arc length and
// the section it is laid on can be narrower than the plate is wide — a boom, a
// tailpost, a nose cone — so the conversion to an angle has to be bounded or
// the doubler closes on itself and comes out as a twisted tube. 2.0 rad of
// total sweep is 115 degrees: far more than any real fitting takes, and far
// less than a shape. On anything with a body under it this changes nothing (a
// 100 mm plate on a 300 mm half-width spans 0.33 rad).
const PAD_ARC = 2.0;
// ...AND THE ARC IS WALKED, NOT DIVIDED (G304, the fitment study P2). W over
// the half-WIDTH is the angle only on a round section about its own centre;
// the contract's angle is about the section CENTRE `cy`, and on a tall,
// narrow tail cone (106 mm wide, 580 mm tall) a ray 45 degrees off the keel
// meets the flank 235 mm UP the side — the tailwheel's doubler, asked for
// 83 mm of arc, wrapped from the keel to a quarter of the way up both
// flanks (GATE CLIP: 18 mm inside the cone). The arc is integrated along
// the ring from `ang` until half the width is used, both ways, capped as
// before. Callers that pass no `ang` get the flank (the old meaning).
const padArc = (AF, z, W, ang) => {
  if (typeof AF.surf !== 'function')           // a bare width contract: the old rule
    return Math.min(PAD_ARC, W / Math.max(0.05, AF.halfWAt(z)));
  const a0 = ang == null ? Math.PI / 2 : ang;
  const half = W * 0.5, step = 0.02;
  let tot = 0;
  for (const s of [1, -1]) {
    let a = a0, L = 0, p = AF.surf(z, a);
    while (a * s - a0 * s < PAD_ARC * 0.5 && L < half) {
      const q = AF.surf(z, a + s * step);
      const d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
      if (!(d > 1e-6)) break;
      const take = Math.min(step, step * (half - L) / d);
      L += d * (take / step); a += s * take; p = q;
    }
    tot += Math.abs(a - a0);
  }
  return Math.min(PAD_ARC, tot);
};
// THE PAD IS PAINTED WITH THE AEROPLANE (G474, playtest item 20 - the user
// of Screenshot 2026-09-17 190717 read the mains' bare grey trunnion plate and
// brace plate, seen past the nose leg, as "a control poking through the
// aircraft"): a doubler bolted to the belly is painted over on every light
// aeroplane; it goes to the steel bag (gearLeg, `wears: 'parent'`) so the
// base colour reaches it, and only the bolt heads stay bare alloy.
function fitPad(bags, AF, z, ang, L, W, opt) {
  opt = opt || {};
  const NL = 7, NW = 5;
  const bag = bags.steel || bags.alloy;
  const rows = [], out = [];
  for (let i = 0; i <= NL; i++) {
    const zz = z + L * (i / NL - 0.5);
    const ri = [], ro = [];
    for (let k = 0; k <= NW; k++) {
      const aa = ang + padArc(AF, zz, W, ang) * (k / NW - 0.5);
      const p = AF.surf(zz, aa), n = AF.nrmAt(zz, aa);
      // rounded corners: pull the plate in at the ends
      const fi = Math.min(1, 2.6 * Math.min(i / NL, 1 - i / NL) + 0.35);
      const fk = Math.min(1, 2.6 * Math.min(k / NW, 1 - k / NW) + 0.35);
      const t = (opt.thick || 0.006) * Math.min(fi, fk);
      ri.push(bag.v(off(p, n, 0.0008)));
      ro.push(bag.v(off(p, n, t)));
    }
    rows.push(ri); out.push(ro);
  }
  for (let i = 0; i < NL; i++) for (let k = 0; k < NW; k++) {
    bag.quad(rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]);
    bag.quad(out[i][k], out[i + 1][k], out[i + 1][k + 1], out[i][k + 1]);
  }
  for (let i = 0; i < NL; i++) {
    bag.quad(rows[i][0], rows[i + 1][0], out[i + 1][0], out[i][0]);
    bag.quad(rows[i][NW], out[i][NW], out[i + 1][NW], rows[i + 1][NW]);
  }
  for (let k = 0; k < NW; k++) {
    bag.quad(rows[0][k], out[0][k], out[0][k + 1], rows[0][k + 1]);
    bag.quad(rows[NL][k], rows[NL][k + 1], out[NL][k + 1], out[NL][k]);
  }
  if (opt.bolts !== false) {
    const bw = padArc(AF, z, W, ang) * 0.34;
    for (const dz of [-L * 0.38, L * 0.38])
      for (const da of [-bw, bw]) {
        const p = AF.surf(z + dz, ang + da), n = AF.nrmAt(z + dz, ang + da);
        bolt(bags.alloy, off(p, n, (opt.thick || 0.006)), n, 0.011, 0.010);
      }
  }
}

// THE TOW RELEASE (the user via A0, 15 Nov: "you should have them towed from an anchor at their main wheel position,
// just forward of it ... Do the 3d anchor properly and professionally"). A CG release in its belly housing - the Tost
// Europa G 88 class GEN_RULES.towHook.cg names - on the keel (ang 0) at `z`, the station 61_gen_frame builds the
// release's node at (`ahead` of the main axle). Generated on the surface, like every fitting here:
//   THE DOUBLER   the plate the housing bolts through (fitPad: painted with the aeroplane, four bolt heads)
//   THE HOUSING   a blister lofted ON the skin - each section a superellipse in the belly's own frame at its station
//                 (fitFrame), so it follows the keel's curve - blunt and OPEN at the front (the ring's way in: the line
//                 pulls forward and down), its width and depth easing to the skin aft (a faired tail, no step)
//   THE THROAT    the mouth's lip (a rolled edge, steel) and its recess (dark): the release's body in the dark inside
//   THE JAW       the hook's claw across the throat (a bright steel bar, its bight forward: the ring hangs in it), its
//                 pivot pin through the throat's walls
// opt: { fore, aft (the housing's reach ahead of and behind the jaw, m), W (its width), D (its depth below the skin) }. Returns the jaw's point (where
// the line's ring sits) and the frame there - the page hangs the rope's rings on it.
function towRelease(bags, AF, z, opt) {
  opt = opt || {};
  // (the mouth `fore` ahead of the jaw's station; the faired tail `aft` behind it - the caller clears it of the main
  //  wheel: a monowheel's sunk tyre stands 5 cm behind the release on the Archaeopteryx)
  const W = opt.W || 0.072, D = opt.D || 0.034, fore = opt.fore || 0.06, aft = Math.max(0.025, opt.aft == null ? 0.11 : opt.aft);
  const zF = z + fore, zA = z - aft, L = fore + aft;
  const steel = bags.steel || bags.alloy, chrome = bags.chrome || bags.alloy, dark = bags.dark || steel;
  fitPad(bags, AF, z + (fore - aft) / 2 + 0.008, 0, L + 0.03, W + 0.04, { thick: 0.003 });
  const EXP = 2.6, NS = 18, NR = 14;
  // the section's half-width and depth at t (0 the mouth, 1 the tail): a swell just aft of the mouth, a cosine tail
  const wOf = t => (W / 2) * (t < 0.18 ? 0.92 + 0.08 * Math.sin(Math.PI / 2 * t / 0.18) : Math.max(0.06, Math.max(0, Math.cos(Math.PI / 2 * Math.min(1, (t - 0.18) / 0.82))) ** 0.8));
  const dOf = t => D * (t < 0.18 ? 0.94 + 0.06 * Math.sin(Math.PI / 2 * t / 0.18) : Math.max(0.03, Math.max(0, Math.cos(Math.PI / 2 * Math.min(1, (t - 0.18) / 0.82))) ** 1.15));
  const se = (c, e) => Math.sign(c) * Math.abs(c) ** (2 / e);
  // a section: from one skin edge round the belly to the other (phi 0..pi), in the frame at its station
  const ring = (zz, w, d, inset) => {
    const F = fitFrame(AF, zz, 0), out = [];
    for (let k = 0; k <= NS; k++) {
      const ph = Math.PI * k / NS, u = se(Math.cos(ph), EXP), v = se(Math.sin(ph), EXP);
      const x = (w - inset) * u, y = Math.max(0, (d - inset) * v) - 0.0012;   // (sunk 1.2 mm into the skin at the edges: no seam)
      out.push(add(add(F.p, mul(F.side, x)), mul(F.n, y)));
    }
    return { pts: out, F };
  };
  // orient a quad outward from an inside point (the loft's own winding cannot be trusted on a mirrored belly frame)
  const oq = (bag, ia, ib, ic, id, P, inside) => {
    const a = P[0], b = P[1], c = P[2];
    const nn = crs(sub(b, a), sub(c, a)), m = mul(add(add(a, b), add(c, P[3])), 0.25);
    if (dot(nn, sub(m, inside)) >= 0) bag.quad(ia, ib, ic, id); else bag.quad(id, ic, ib, ia);
  };
  // THE HOUSING'S SHELL: rings from the mouth (t 0) to the tail (t 1), the tail closed on the skin
  const rings = [];
  for (let i = 0; i <= NR; i++) { const t = i / NR, zz = zF - (zF - zA) * t; rings.push(ring(zz, wOf(t), dOf(t), 0)); }
  const ids = rings.map(r => r.pts.map(q => steel.v(q)));
  for (let i = 0; i < NR; i++) {
    const inside = add(rings[i].F.p, mul(rings[i].F.n, 0.3 * dOf(i / NR)));
    for (let k = 0; k < NS; k++)
      oq(steel, ids[i][k], ids[i][k + 1], ids[i + 1][k + 1], ids[i + 1][k],
         [rings[i].pts[k], rings[i].pts[k + 1], rings[i + 1].pts[k + 1], rings[i + 1].pts[k]], inside);
  }
  { const r = rings[NR], tip = steel.v(off(r.F.p, r.F.n, -0.001)), inside = off(r.F.p, r.F.n, 0.004);
    for (let k = 0; k < NS; k++) { const a = r.pts[k], b = r.pts[k + 1], nn = crs(sub(b, a), sub(r.F.p, a));
      if (dot(nn, sub(a, inside)) >= 0) steel.tri(ids[NR][k], ids[NR][k + 1], tip); else steel.tri(tip, ids[NR][k + 1], ids[NR][k]); } }
  // THE MOUTH: the lip (a rolled edge, 2.5 mm, steel) to the throat's opening, the throat recessed 26 mm (dark), its back
  const w0 = wOf(0), d0 = dOf(0), lip = 0.0045;
  const mouthIn = ring(zF - 0.003, w0, d0, lip), throatEnd = ring(zF - 0.026, w0 * 0.92, d0 * 0.92, lip);
  const outerI = ids[0], inI = mouthIn.pts.map(q => steel.v(q));
  const inside0 = add(rings[0].F.p, mul(rings[0].F.n, 0.45 * d0));
  for (let k = 0; k < NS; k++)   // (the lip's face looks forward)
    oq(steel, outerI[k], outerI[k + 1], inI[k + 1], inI[k], [rings[0].pts[k], rings[0].pts[k + 1], mouthIn.pts[k + 1], mouthIn.pts[k]], off(inside0, rings[0].F.fore, -0.05));
  const tA = mouthIn.pts.map(q => dark.v(q)), tB = throatEnd.pts.map(q => dark.v(q));
  const axisIn = add(rings[0].F.p, mul(rings[0].F.n, 0.45 * d0));
  for (let k = 0; k < NS; k++)   // (the throat's walls look inward, toward its axis)
  { const P4 = [mouthIn.pts[k], mouthIn.pts[k + 1], throatEnd.pts[k + 1], throatEnd.pts[k]], nn = crs(sub(P4[1], P4[0]), sub(P4[2], P4[0]));
    if (dot(nn, sub(axisIn, P4[0])) >= 0) dark.quad(tA[k], tA[k + 1], tB[k + 1], tB[k]); else dark.quad(tB[k], tB[k + 1], tA[k + 1], tA[k]); }
  { // the back wall: a fan, facing forward (seen through the mouth)
    const c = dark.v(add(throatEnd.F.p, mul(throatEnd.F.n, 0.4 * d0)));
    for (let k = 0; k < NS; k++) { const a = throatEnd.pts[k], b = throatEnd.pts[k + 1], nn = crs(sub(b, a), sub(add(throatEnd.F.p, mul(throatEnd.F.n, 0.4 * d0)), a));
      if (dot(nn, throatEnd.F.fore) >= 0) dark.tri(tB[k], tB[k + 1], c); else dark.tri(c, tB[k + 1], tB[k]); } }
  // THE JAW: a 7 mm steel bar bent to a claw across the throat - from its pivot up in the housing, down and forward to
  // the bight just inside the mouth, back up to its tip - and the pivot pin through the throat's walls
  const F0 = fitFrame(AF, zF - 0.012, 0), J = (a, dn) => add(add(F0.p, mul(F0.fore, a)), mul(F0.n, dn * d0));
  const claw = [J(-0.012, 0.22), J(-0.004, 0.42), J(0.006, 0.62), J(0.006, 0.80), J(-0.004, 0.86), J(-0.012, 0.74)];
  sweep(chrome, fillet(claw, 0.004, 4), () => secRound(0.0035, 10), true);
  const pin = J(-0.012, 0.22);
  tube(chrome, add(pin, mul(F0.side, -w0 * 0.82)), add(pin, mul(F0.side, w0 * 0.82)), 0.0028, 10);
  return { ring: J(0.002, 0.82), F: F0 };
}

// G133: WHERE A LEG MEETS THE AEROPLANE IS NOW A CHOICE. `st.mount`, when
// present, is a FRAME PROVIDER `zOff -> {p, n, fore, side}` and wins over
// the fuselage contract — the cage layer hands one in when the wing's
// underside is the nearer surface above the wheel (the low-wing rule), and
// the bench gate fabricates one to test the override headless. The leg
// builders know nothing about wings either way; the axle stays keel-datum'd
// (AF.keelAt - drop), so WHERE the leg roots never moves the wheel.
// G133.1 (user: "your legs are not straight, they bend inwards because you
// center the wheel and the fairing on the attachment, while it should be
// slightly offset, so everything remains straight"): `dx` shifts a MOUNTED
// frame sideways. A leg's strut stops at axleIn — the stub axle carries on
// to the wheel — so a mount straight above the WHEEL leans the whole strut
// inboard by hubIn over a short vertical leg. Each builder asks for its
// root above its own FOOT instead; the wheel and its spat then hang a
// little outboard on the stub axle, the way a real strut wears them. The
// fuselage path ignores dx: a flank root is diagonal by design.
function fitOn(AF, st, z, ang, dx) {
  return st && st.mount ? st.mount(z - st.z, dx) : fitFrame(AF, z, ang);
}
// ...and the doubler pad follows: on the fuselage it drapes the skin
// (fitPad); on a mount frame it is a flat plate on that surface.
function padOn(bags, AF, st, z, ang, L, W, opt, dx) {
  if (st && st.mount && st.mount.pivot) pivotOn(bags, st.mount(z - st.z, dx));
  else if (st && st.mount && st.mount.saddle) {
    // G307: on a bare tube the plate is a SADDLE's — a split collar with
    // the plate under it (ROD_FIT), never a doubler draped on a cylinder
    const RF = typeof window !== 'undefined' && window.ROD_FIT;
    const sd = st.mount.saddle;
    if (RF && RF.saddle) {
      const rec = RF.saddle(bags.alloy, { ctr: [sd.ctr[0], sd.ctr[1], z], axis: sd.axis, r: sd.r,
                                          plate: { bot: 1, W, L, t: (opt && opt.thick) || 0.006 } });
      if (st.mount.onDrawn) st.mount.onDrawn({ z, ctr: [sd.ctr[0], sd.ctr[1], z], r: sd.r, W, L });
      return rec;
    }
    padFlat(bags, st.mount(z - st.z, dx), L, W, opt);
  }
  else if (st && st.mount) padFlat(bags, st.mount(z - st.z, dx), L, W, opt);
  else fitPad(bags, AF, z, ang, L, W, opt);
}
// WHERE THE STRUCTURE IS, when the skin is not (2026-09-05). The interior
// pass publishes every truss member it draws as a segment (`window
// .CAGE_MEMBERS`, cage units); this turns "the point the skin contract WOULD
// have given" into a frame ON THE NEAREST TUBE:
//
//   p     the tube's surface, on the side the fitting is coming from
//   n     that side's outward direction
//   fore  the MEMBER's own direction, always aft-positive, which is what a
//         lug pair straddles and what a pin runs along
//
// ONE DESCRIPTION, TWO CALLERS. The gear layer had this inline and the lift
// struts needed the same answer; a second copy would be a second rule, and
// the two would part company the first time either was touched.
//
// `k` converts the member list to metres (cage units x CAGE_UNIT x scale) —
// the hardware is metric and never scales, the cage is and does.
//
// `maxD` IS NOT OPTIONAL IN SPIRIT. "The nearest tube" is only an answer while
// there IS one near: the interior pass publishes the members it draws, and a
// rod boom is not one of them, so a tailspring asking this question at the
// tailpost was handed the cabin frame a metre and a half forward and stretched
// itself to reach it. Past the reach the honest answer is "nothing here", and
// the caller falls back to the skin it does have.
function memberFrame(MB, tgt, k, maxD) {
  if (!MB || !MB.length) return null;
  const s = k || 1;
  let best = null;
  for (const mb of MB) {
    const a = mul(mb.a, s), b = mul(mb.b, s);
    const d = sub(b, a), L2 = dot(d, d);
    if (L2 < 1e-8) continue;
    const t = clamp(dot(sub(tgt, a), d) / L2, 0, 1);
    const q = add(a, mul(d, t));
    const dist = len(sub(tgt, q));
    if (!best || dist < best.dist) best = { dist, q, d, r: mb.r * s };
  }
  if (!best || (maxD != null && best.dist > maxD)) return null;
  let fore = nrm(best.d);
  if (fore[2] < 0) fore = mul(fore, -1);
  // WHICH WAY ROUND THE TUBE, and it is a RADIAL direction — the component of
  // "towards the fitting" that is perpendicular to the member. A bracket
  // clamped to a tube sits on its surface and faces out of it; the along-the-
  // tube part of that vector is not a direction the bracket can face, and
  // leaving it in tips every lug and pin by the tube's own rake. It matters
  // most exactly where it is easiest to miss: when the nearest point is a
  // member's END, the raw vector is mostly ALONG the tube.
  let v = sub(tgt, best.q);
  v = sub(v, mul(fore, dot(v, fore)));
  // ...and a target on the axis itself leaves nothing to normalise, so it
  // falls back to "downward" — the side a leg or a strut foot arrives from on
  // every aeroplane there has ever been.
  const n = len(v) > 1e-6 ? nrm(v) : [0, -1, 0];
  return { p: add(best.q, mul(n, best.r)), n, fore, side: nrm(crs(n, fore)),
           r: best.r, d: best.dist };
}

// THE PIVOT (2026-09-04, TWIN-BOOM spec §1.7; the user: "when there's only
// the structure, they should aim straight for the structural elements with
// their pivot point, and drop the metal plate entirely"): a lug pair astride
// the member with a bolt through — no doubler, nothing spreading a load into
// a skin that is not there. The frame's `fore` is the MEMBER's direction.
function pivotOn(bags, Fr) {
  const ax = nrm(Fr.fore);
  for (const s of [-1, 1])
    lug(bags.alloy, off(Fr.p, ax, s * 0.016), ax, Fr.n, 0.013, 0.006, 0.040);
  bolt(bags.alloy, off(Fr.p, ax, -0.030), ax, 0.006, 0.060);
}
// the flat doubler: same rounded-corner plate and bolt pattern as fitPad,
// but on a plane — a wing underside is locally flat at pad scale.
function padFlat(bags, Fr, L, W, opt) {
  opt = opt || {};
  const NL = 7, NW = 5;
  const bag = bags.steel || bags.alloy;           // G474: painted, as fitPad's
  const rows = [], out = [];
  for (let i = 0; i <= NL; i++) {
    const ri = [], ro = [];
    for (let k = 0; k <= NW; k++) {
      const p = add(add(Fr.p, mul(Fr.fore, L * (i / NL - 0.5))),
                    mul(Fr.side, W * (k / NW - 0.5)));
      const fi = Math.min(1, 2.6 * Math.min(i / NL, 1 - i / NL) + 0.35);
      const fk = Math.min(1, 2.6 * Math.min(k / NW, 1 - k / NW) + 0.35);
      const t = (opt.thick || 0.006) * Math.min(fi, fk);
      ri.push(bag.v(off(p, Fr.n, 0.0008)));
      ro.push(bag.v(off(p, Fr.n, t)));
    }
    rows.push(ri); out.push(ro);
  }
  for (let i = 0; i < NL; i++) for (let k = 0; k < NW; k++) {
    bag.quad(rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]);
    bag.quad(out[i][k], out[i + 1][k], out[i + 1][k + 1], out[i][k + 1]);
  }
  for (let i = 0; i < NL; i++) {
    bag.quad(rows[i][0], rows[i + 1][0], out[i + 1][0], out[i][0]);
    bag.quad(rows[i][NW], out[i][NW], out[i + 1][NW], rows[i + 1][NW]);
  }
  for (let k = 0; k < NW; k++) {
    bag.quad(rows[0][k], out[0][k], out[0][k + 1], rows[0][k + 1]);
    bag.quad(rows[NL][k], rows[NL][k + 1], out[NL][k + 1], out[NL][k]);
  }
  if (opt.bolts !== false)
    for (const dz of [-L * 0.38, L * 0.38])
      for (const dx of [-W * 0.34, W * 0.34]) {
        const p = add(add(Fr.p, mul(Fr.fore, dz)), mul(Fr.side, dx));
        bolt(bags.alloy, off(p, Fr.n, (opt.thick || 0.006)), Fr.n,
             0.011, 0.010);
      }
}

// ---- THE LEG SHROUD (G133) ------------------------------------------------
// A streamline fairing over a structural run — the trouser's missing half.
// `fairing: 'full'` has priced the legs at Cd 0.30 since G115 while drawing
// only a deeper shell; this is the geometry that makes that number honest,
// and the leg-fairing row draws it on its own (a Jodel's streamlined tubes,
// a Cherokee's strut fairing) without buying the wheel a spat.
//
// The section is the spat's own streamline family laid on its side: an
// elliptic nose over the leading 35% of chord, the spat's 1.85-power
// run-out behind — so a shroud and a spat read as one design.
function secTear(chord, thick) {
  const zN2 = chord * 0.35, zT2 = chord * 0.65, W = thick * 0.5;
  const out = [], S = 18;
  for (let k = 0; k < S; k++) {
    const a = 2 * Math.PI * k / S;
    const u = -zT2 + (zN2 + zT2) * (Math.cos(a) + 1) / 2;
    const w = u >= 0
      ? W * Math.sqrt(Math.max(0, 1 - (u / zN2) * (u / zN2)))
      : W * Math.pow(Math.max(0, 1 - Math.pow(-u / zT2, 1.85)), 0.62);
    out.push([u, w * Math.sign(Math.sin(a))]);
  }
  return out;
}
// keep the part of a descending path above yStop — the shroud stops above
// the tyre so the wheel (or its spat) stays the wheel's own
function trimAbove(path, yStop) {
  const out = [];
  for (let i = 0; i < path.length; i++) {
    const p = path[i];
    if (p[1] >= yStop) { out.push(p); continue; }
    if (out.length)
      out.push(lerp3(out[out.length - 1], p,
        (out[out.length - 1][1] - yStop) /
        Math.max(1e-6, out[out.length - 1][1] - p[1])));
    break;
  }
  return out;
}
function legShroud(bag, path, yStop, chord, thick) {
  const sh = trimAbove(path, yStop);
  if (sh.length < 2) return;
  // A FAIRING IS NOT WIDER THAN THE RUN IT FAIRS (2026-09-11, the user: "the
  // tricycle front wheel's suspension gets a faulty fairing ... probably
  // wrong shape"). The oleo's chord is solved from what it has to SWALLOW —
  // the cylinder plus the torque scissor's throw — and on a long main leg
  // that is the right question. On a short nose strut it is not: measured on
  // the C172-alike the chord came out 317 mm over a strut 195 mm long, i.e.
  // a plank one and a half times wider than it was tall, floating clear of
  // everything. Nothing about the scissor formula is wrong; it just cannot
  // be the ONLY constraint. The run is the other one, and where the two
  // fight the fairing stays a fairing and the scissor shows.
  const run = len(sub(sh[0], sh[sh.length - 1]));
  const c = Math.max(thick * 2.4, Math.min(chord, run * 1.05));
  sweep(bag, sh, t => secTear(c * (1 - 0.16 * t), thick), true,
        [0, 0, 1]);
}

// WHERE A LEG'S OWN FAIRING STOPS. Two different answers, and using the wrong
// one is the second half of the same report ("it is wrongly placed"):
//
//   an ORDINARY leg carries its wheel on its own axle, so the shroud stops
//   clear of the tyre and the wheel (or its spat) stays the wheel's own;
//
//   a STEERED CENTRE leg — the tricycle nose — carries NO wheel. It ends at
//   the castor's swivel top and the wheel hangs a `twLegDrop` below that, on
//   a fork that turns. Trimmed against this leg's axle plus a tyre radius the
//   fairing stopped 146 mm ABOVE the swivel it is bolted to, which is how it
//   came to hover in mid-air with the whole castor bare beneath it. It stops
//   at the swivel HOUSING instead — a fixed fairing must not enclose a
//   turning fork, and the housing's own height is exactly where the turning
//   part begins (CASTOR_HOUSE, the profile castorUnit revolves).
const CASTOR_HOUSE = 0.062;
// LEG-FAIR-TO (the user 15 Nov, the C172 refit: the main legs' fairings "look broke now, spending only half/a third of the
// total arm length"): with a wheel pant on (fair 1) and legFairTo set, the leg's shroud runs on INTO the pant - its end
// hidden in the pant's inboard face, 0.4 tyre radii over the axle - as a spring-steel leg's fairing meets the spat on the
// real aeroplane. Absent / no pant: it stops above the tyre as it always has.
// (INLINE-FORK, proto 17 Nov: the inline fork's wheel is ON the leg's axle - no castor below it - so its shroud stops
// clear of the tyre and of the spat's crown, the user: "it should stop short of the fairing and the wheel")
const fairStopY = (st, axleY) =>
  st.inline ? axleY + st.R * (st.fair ? 1.3 : 1.08)
  : (st.steer > 0 && st.x <= 0.01) ? axleY + CASTOR_HOUSE
                                 : axleY + st.R * (st.legFairTo && st.fair === 1 ? 0.4 : 1.04);

// the STUB AXLE: from where the leg ends, out through the hub and a
// little past it — the piece that was missing when legs ran to the
// wheel centre. Machined step + a nut face at the end.
function axleStub(bags, from, axis, reach) {
  revolve(bags.alloy, from, axis,
          [[0.026, 0], [0.030, 0.012], [0.030, 0.030],
           [0.018, 0.036], [0.018, reach * 1.55], [0.024, reach * 1.62],
           [0.024, reach * 1.70], [0.012, reach * 1.74]], 16, true);
}

// ---- 2. THE LEGS ----------------------------------------------------------
// Each builds from an attach frame down to an AXLE POINT and returns
// { axle, axis, travel } — travel is the unit direction the wheel moves
// when the leg compresses, which is what the physics will want.

// (a) BENDING BEAM — the leg IS the spring: a tapered blade bolted to a
// belly saddle, bowing out and down to the axle. Cessna spring steel,
// Wittman rod, composite blade.
// THE DRAWN SKIN AS A CONTRACT, ONCE PER AIRFRAME (G304): `strutSkin` over
// the whole body, memoised ON the airframe object (the gear layer rebuilds
// AF on every cage build, so the key cannot go stale). The gear's legs and
// the access layer's plates share the one build; a page without the strut
// module keeps the table.
function exactAirframe(AF) {
  if (!AF) return AF;
  if (AF.__exact) return AF.__exact;
  const SG = (typeof window !== 'undefined') && window.STRUT_GEN;
  if (!SG || !SG.strutSkin || !AF.mesh) return AF;
  const X = SG.strutSkin(AF, AF.z0, AF.z1) || AF;
  AF.__exact = X;
  return X;
}

// A LEG DOES NOT PASS THROUGH THE BODY IT HANGS FROM (G304, the fitment
// study P2). A spring blade's bow is a bezier whose control point sits
// inboard of the axle (`beamBow`), and from a flank root that curve cut
// through the lower flank/belly corner — 35 mm inside the skin over a tenth
// of the blade (GATE CLIP). Every point of the path is held outside the
// section it passes: at its own station, the point's angle about the
// section centre gives the skin's radius there, and a point inside it is
// moved out radially to the skin plus the blade's own half-thickness and a
// clearance. The blade then hugs the belly where it would have cut it.
function clearBody(AF, path, clr) {
  if (!AF || typeof AF.surf !== 'function' || typeof AF.cyAt !== 'function') return path;
  return path.map(p => {
    const cy = AF.cyAt(p[2]);
    const dx = p[0], dy = p[1] - cy;
    const rp = Math.hypot(dx, dy);
    if (rp < 1e-6) return p;
    const a = Math.atan2(dx, -dy);
    const s = AF.surf(p[2], a);
    if (!s || !isFinite(s[0])) return p;
    const rs = Math.hypot(s[0], s[1] - cy);
    if (rp >= rs + clr) return p;
    const k = (rs + clr) / rp;
    return [dx * k, cy + dy * k, p[2]];
  });
}

function legBeam(bags, AF, P, st, sgn) {
  // A LEG STOPS AT THE WHEEL, and a stub axle carries on to the hub — the
  // blade used to run to the axle CENTRE and so passed through the tyre.
  // A CENTRE STATION (a nosewheel, x = 0) ROOTS ON THE KEEL (2026-09-04, the
  // user: "the attachment is on the side, it's weird"): no flank angle, no
  // hub offset, no stub — the strut drops straight to the swivel and the
  // castor's own fork carries the wheel. Every two-sided station is unchanged.
  const cen = st.x <= 0.01, aS = cen ? 0 : sgn;
  const hubIn = cen ? 0 : st.R * 0.40 + 0.020;
  // G133.1: a mounted blade roots above its own foot (see fitOn)
  const F = fitOn(AF, st, st.z, aS * P.beamAng * D2R, -aS * hubIn);
  const drop = st.drop, half = st.x;
  // the blade sits ON its doubler, not above it
  const root = off(F.p, F.n, 0.009 + P.beamT * 0.5);
  // the station's own wheel offset (s<i>AxZ) rides on top of the family law
  const axle = [sgn * half, AF.keelAt(st.z) - drop,
                st.z + P.beamRake * drop + (st.axZ || 0)];
  const axleIn = [axle[0] - sgn * hubIn, axle[1], axle[2]];
  // the blade bows: the control point pulls it outboard, which is what
  // gives a spring leg its arc and its track gain under load
  const ctrl = [sgn * half * P.beamBow, root[1] - drop * 0.62,
                lerp3(root, axle, 0.5)[2]];
  const path = clearBody(AF, resample(bez(root, ctrl, axleIn, 14), 18),
                         P.beamT * 0.5 + 0.004);
  const w0 = P.beamW, w1 = P.beamW * P.beamTaper;
  const t0 = P.beamT, t1 = P.beamT * (0.62 + 0.38 * P.beamTaper);
  // BEAM-FLAT (17 Nov, the Virus; the user: "the beam suspension draws a band with the thickness the wrong way. It needs
  // to be thin when seen from the front, and bigger when seen from the side ... fixed once and for all"): the blade's
  // WIDTH runs fore-aft (the clamp block and its two bolts were always laid out that way, along F.fore) and its
  // thickness lies in the plane it flexes in - the section's up hint is F.fore, not F.side
  sweep(bags.steel, path,
        t => secBlade(w0 + (w1 - w0) * t, t0 + (t1 - t0) * t),
        true, F.fore);
  // G133: the trouser (st.fair 2) or the leg-fairing row shrouds the blade
  if (st.legFair || st.fair === 2)
    legShroud(bags.fair, path, fairStopY(st, axle[1]),
              Math.max(st.R * 0.95, P.beamW * 2.1),
              Math.max(P.beamW * 1.30, st.R * 0.34));
  padOn(bags, AF, st, st.z, aS * P.beamAng * D2R,
        P.beamW * 1.5, P.beamW * 1.35, { thick: 0.009 }, -aS * hubIn);
  // the CLAMP: the blade is trapped between the pad and a machined block
  boxIn(bags.alloy, off(root, F.n, t0 * 0.5 + 0.004),
        [P.beamW * 0.60, 0.012, P.beamW * 0.72],
        F.side, F.n, F.fore);
  for (const s of [-1, 1])
    bolt(bags.alloy, off(add(root, mul(F.fore, s * P.beamW * 0.42)),
                         F.n, t0 * 0.5 + 0.016), mul(F.n, -1), 0.010, 0.026);
  // axle boss at the tip
  const axis = [sgn, 0, 0];
  if (!cen) axleStub(bags, axleIn, axis, hubIn);
  // G58.7: `root` is the AIRFRAME anchor — the join pins the leg there
  // WS-241: THE BRAKE LINE'S PLACE on a spring leg - along the blade's trailing edge (its half-width at each station and
  // 7 mm), root -> foot; the gear layer runs the brake's line up it (brakeRun)
  const aftF = F.fore[2] > 0 ? mul(F.fore, -1) : F.fore;
  const linePath = cen ? null : path.map((p, i) => off(p, aftF, (w0 + (w1 - w0) * i / (path.length - 1)) / 2 + 0.007));
  return { axle, axis, root: F.p, travel: nrm([aS * 0.32, 1, 0]), linePath };
}

// (b) SWINGING LINK — the axle rides an arm that rotates about a pivot on
// the airframe; a separate shock takes the load. Trailing link, and the
// Cub's V-strut-plus-bungee is this with an elastic tie.
function legLink(bags, AF, P, st, sgn) {
  const drop = st.drop, half = st.x;
  // a centre station roots on the keel — see legBeam (2026-09-04)
  const cen = st.x <= 0.01;
  const ang = cen ? 0 : sgn * P.linkAng * D2R;
  // G133.1: on a wing mount, every fitting sits above the ARM'S OWN reach
  // (axleIn), not above the wheel — see fitOn
  const mdx = cen ? 0 : -sgn * (st.R * 0.40 + 0.020);
  // WHEEL ANGLE TO THE FUSELAGE, CONTINUOUS: the arm swings about its
  // pivot line, negative trailing through 0 (axle under the pivot) to
  // positive leading. The DROP stays authoritative — swinging the arm
  // moves the wheel fore and aft, never up and down. Ride height is
  // therefore unaffected; the DECK ANGLE still changes, correctly, because
  // the wheelbase does (measured: swing -60 to +40 takes the wheelbase
  // 2.82 -> 4.94 m and the deck 14.3 -> 8.2 deg).
  const axY = AF.keelAt(st.z) - drop;
  const swing = (P.linkSwing || 0) * D2R;
  const pivY = st.mount ? st.mount(0, mdx).p[1]
                        : AF.surf(st.z, sgn * P.linkAng * D2R)[1];
  const axle = [sgn * half, axY,
                st.z + Math.max(0.02, pivY - axY) * Math.tan(swing)
                + (st.axZ || 0)];
  const hubIn = cen ? 0 : st.R * 0.40 + 0.020;
  const axleIn = [axle[0] - sgn * hubIn, axle[1], axle[2]];
  const PADT = 0.008, R = P.linkArmW * 0.5;
  // THE V: two tubes, their fuselage ends split fore and aft. The line
  // between those two fittings IS the hinge, which is what makes the
  // triangle a swinging link and not a strut.
  const vee = P.linkVee > 0.5;
  const sp = vee ? P.linkSpread * 0.5 : 0;
  const FF = fitOn(AF, st, st.z + sp, ang, mdx),
        FR = fitOn(AF, st, st.z - sp, ang, mdx);
  // THE EYE CLEARS THE PAD (G319). The lug's eye is R + 3 mm round the
  // tube it holds and the tube's centre sat only 0.7 R off the pad, so the
  // eye's rim was 1.3 mm into the skin by construction — and its two lugs
  // sit 37 mm either way along the hinge line, which on a vee follows the
  // belly's own slope: at the Cub's aft foot the belly drops 10 mm over
  // the pad's length and the down-slope lug's eye was 5.7 mm inside the
  // flat belly (GATE CLIP, once the crossed strut no longer hid it). The
  // seat is as high as the lowest eye needs: the skin under each lug is
  // asked for, and the shortfall lifts the tube.
  const EYE = 0.024, LUGD = R + 0.013;
  const seat = (Fr, z) => {
    let h = PADT + R * 0.7;
    for (const s of (vee ? [-1, 1] : [0])) {
      const q = s ? fitOn(AF, st, z + s * LUGD, ang, mdx).p : Fr.p;
      const need = EYE + PADT + 0.001 - dot(sub(Fr.p, q), Fr.n);
      if (need > h) h = need;
    }
    return off(Fr.p, Fr.n, h);
  };
  const pF = seat(FF, st.z + sp), pR = seat(FR, st.z - sp);
  const feet = vee ? [[pF, FF, st.z + sp], [pR, FR, st.z - sp]]
                   : [[lerp3(pF, pR, 0.5), FF, st.z]];
  const pax = vee ? nrm(sub(pF, pR))                  // hinge along the body
                  : nrm(crs(sub(axleIn, pF), FF.n));  // lateral pin
  for (const [p] of feet) {
    const path = resample([p, axleIn], 8);
    sweep(bags.steel, path, t => secRound(R * (1 - 0.14 * t), 12), true);
  }
  for (const [p, Fr, z] of feet) {
    padOn(bags, AF, st, z, ang, 0.13, 0.11, { thick: PADT }, mdx);
    for (const s of [-1, 1])
      lug(bags.alloy, off(p, pax, s * (R + 0.013)), pax, sub(Fr.p, p),
          0.024, 0.009, 0.062);
    revolve(bags.bronze, off(p, pax, -(R + 0.021)), pax,
            [[0.012, 0], [0.012, 2 * (R + 0.021)]], 14, true);
  }
  // THE PANEL IN THE V (user, Cub reference): a light sheet filling the
  // triangle between the two tubes and the axle knuckle — on the real
  // aeroplane it carries the NO STEP and stiffens the vee. Inset from the
  // tube centrelines so the tubes still read as tubes at the edges.
  if (vee && P.linkPanel) {
    const cen = [(pF[0] + pR[0] + axleIn[0]) / 3, (pF[1] + pR[1] + axleIn[1]) / 3,
                 (pF[2] + pR[2] + axleIn[2]) / 3];
    const inset = q => lerp3(q, cen, 0.055);
    const tri = [inset(pF), inset(pR), inset(axleIn)];
    const nz = nrm(crs(sub(tri[1], tri[0]), sub(tri[2], tri[0])));
    const th = P.linkPanelT || 0.004;
    const fa = tri.map(q => bags.steel.v(off(q, nz, th / 2)));
    const fb = tri.map(q => bags.steel.v(off(q, nz, -th / 2)));
    bags.steel.tri(fa[0], fa[1], fa[2]);
    bags.steel.tri(fb[2], fb[1], fb[0]);
    for (let k = 0; k < 3; k++) {
      const k2 = (k + 1) % 3;
      bags.steel.quad(fa[k], fb[k], fb[k2], fa[k2]);
    }
  }
  // the KNUCKLE where the tubes meet the axle
  const axis0 = [sgn, 0, 0];
  revolve(bags.alloy, off(axleIn, axis0, -0.026), axis0,
          [[0.020, 0], [0.034, 0.012], [0.034, 0.040], [0.026, 0.050]],
          16, true);
  const pivot = vee ? lerp3(pF, pR, 0.5) : feet[0][0];
  const F = FF;
  // THE CROSS AXLE (NEW-SHAPES-1, the user, 27 Oct: "old, fixed suspensions ... linked with a bar between the
  // wheels"): the Camel's, the Tiger Moth's - a V each side to the axle, and ONE straight axle across from wheel to
  // wheel, its bungee lashed at the V's apex (no separate shock strut). Drawn by the starboard side once; the
  // physics is the bungee's, as before. `linkAxle` absent = today's split axle and its strut.
  if (P.linkAxle && !cen) {
    if (sgn > 0) {
      const far = [-axleIn[0], axleIn[1], axleIn[2]];
      sweep(bags.steel, resample([axleIn, far], 12), () => secRound(0.019, 14), true);
    }
    // THE CROSS-BRACING (the user, 27 Oct, the Camel's reference: "it has some X struts"): two wires in the plane
    // between the V's, each from an axle end up to the OTHER side's fuselage foot midway along its V - the X seen
    // from the front. Drawn once per pair (each side its own diagonal: the far foot is this V's mirror).
    if (P.linkAxleX && vee) {
      const mid = lerp3(pF, pR, 0.5), farFoot = [-mid[0], mid[1], mid[2]];
      sweep(bags.steel, resample([off(axleIn, [sgn, 0, 0], -0.02), farFoot], 10), () => secRound(0.0045, 8), true);
    }
    // the lashing at the apex: a few turns of cord round the axle inside the V
    for (let k = 0; k < 5; k++)
      revolve(bags.dark, off(axleIn, [sgn, 0, 0], -0.040 - k * 0.012), [sgn, 0, 0],
              [[0.021, 0], [0.027, 0.003], [0.027, 0.009], [0.021, 0.012]], 14, true);
    const axisX = [sgn, 0, 0];
    axleStub(bags, axleIn, axisX, hubIn);
    // WS-111: every member from its own fixed end (see the leg's last return)
    const mem = feet.map(([p, Fr]) => [Fr.p, axleIn, 0, 1]);
    if (P.linkAxleX && vee) { const mid = lerp3(pF, pR, 0.5); mem.push([[-mid[0], mid[1], mid[2]], axleIn, 0, 1]); }
    return { axle, axis: axisX, root: FF.p, members: mem, travel: nrm(crs(pax, sub(axle, pivot))) };
  }
  // THE SHOCK: from a second fitting up on the body down to the arm.
  // THE CUB'S CROSSED SHOCK STRUTS (user ask). On a J-3 the two shock
  // struts run up and INBOARD past the centreline, so head-on the gear
  // reads as an X under the belly rather than two separate vees. The
  // strut still carries the same bungee — only its upper fitting moves
  // to the far side. NOTE: modelled from the head-on X the user
  // described; if the real J-3 fitting is same-side, flip this back.
  const xTop = cen ? 0 : (P.linkX > 0.5 ? -sgn : sgn);
  const sTop = fitOn(AF, st, st.z + P.shockZ, xTop * P.shockAng * D2R, mdx);
  const foot = lerp3(vee ? pF : pivot, axleIn, clamp(P.shockAt, 0.15, 1.00));   // (12 Nov: 1.00 = on the knuckle)
  // THE STRUT CLEARS THE BELLY BY STANDING OFF IT (G363, the user's rule for
  // the skin: it is not changed to suit a fitting — G319 flattened the belly
  // for this strut and squared every saved aeroplane; G362 put the round
  // back). A crossed strut arrives at the far corner from below and inboard,
  // and on a round belly a straight bar from the foot to a pin 22 mm off the
  // skin runs its last 30 cm INSIDE the round (35 mm, GATE CLIP). The pin is
  // lifted along the fitting's normal until the whole bar is outside the
  // section — the same radius-about-the-centre test clearBody uses, on the
  // bar's own line — and the fitting grows a bracket to reach it. A flat
  // belly needs none and draws none.
  const rBar = 0.011, clr = 0.005;
  let hTop = 0.008 + 0.014;
  if (!cen && typeof AF.surf === 'function' && typeof AF.cyAt === 'function') {
    const intrude = top => {
      let worst = 0, tW = 0;
      for (let k = 0; k <= 24; k++) {
        const t = 0.7 * k / 24, p = lerp3(top, foot, t);
        const cy = AF.cyAt(p[2]), dx = p[0], dy = p[1] - cy;
        const rp = Math.hypot(dx, dy);
        if (rp < 1e-6) continue;
        const s = AF.surf(p[2], Math.atan2(dx, -dy));
        if (!s || !isFinite(s[0])) continue;
        const d = Math.hypot(s[0], s[1] - cy) + rBar + clr - rp;
        if (d > worst) { worst = d; tW = t; }
      }
      return { worst, tW };
    };
    for (let it = 0; it < 10 && hTop < 0.16; it++) {
      const { worst, tW } = intrude(off(sTop.p, sTop.n, hTop));
      if (worst <= 0) break;
      hTop = Math.min(0.16, hTop + worst / Math.max(0.3, 1 - tW) + 0.001);
    }
  }
  const top = off(sTop.p, sTop.n, hTop);
  padOn(bags, AF, st, st.z + P.shockZ, (cen ? 0 : sgn) * P.shockAng * D2R,
        0.11, 0.10, { thick: 0.007 }, mdx);
  if (hTop > 0.03) {
    // the bracket: a pedestal from the pad up to the pin, its foot wider than
    // its head, standing on the fitting's normal
    const nB = sTop.n, sideB = nrm(crs(nB, sTop.fore));
    const hB = hTop - 0.007;
    boxIn(bags.alloy, off(sTop.p, nB, 0.007 + hB * 0.5), [0.013, hB * 0.5, 0.020],
          sideB, nB, sTop.fore);
    boxIn(bags.alloy, off(sTop.p, nB, 0.007 + 0.006), [0.026, 0.006, 0.034],
          sideB, nB, sTop.fore);
  }
  const dir = nrm(sub(foot, top));
  const L = len(sub(foot, top));
  const mode = Math.round(P.shockKind);
  if (mode === 0) {                     // COIL-OVER
    const body = off(top, dir, L * 0.42);
    revolve(bags.alloy, top, dir, [[0.014, 0], [0.014, L * 0.44]], 14, true);
    revolve(bags.chrome, body, dir, [[0.009, 0], [0.009, L * 0.58]], 12, true);
    const turns = 7, NP = turns * 12;
    const e1 = nrm(sub([0, 1, 0], mul(dir, dot([0, 1, 0], dir))));
    const e2 = crs(dir, e1);
    const coil = [];
    for (let k = 0; k <= NP; k++) {
      const t = k / NP, a = 2 * Math.PI * turns * t, R = 0.028;
      coil.push(add(off(top, dir, L * (0.06 + 0.88 * t)),
                    add(mul(e1, Math.cos(a) * R), mul(e2, Math.sin(a) * R))));
    }
    sweep(bags.steel, coil, () => secRound(0.0055, 8), true);
  } else if (mode === 1) {
    // THE BUNGEE IS ONE CORD, WRAPPED (user: it was "only a set of
    // toruses"). A shock cord is lashed racetrack-wise round two pins —
    // straight down one side, round the lower pin, back up the other,
    // round the upper — turn after turn, each lying beside the last. So
    // it is a single continuous path swept once.
    const pinR = 0.026, turns = 7, gapT = 0.0085;
    const e1 = nrm(sub([0, 1, 0], mul(dir, dot([0, 1, 0], dir))));
    const e2 = crs(dir, e1);
    // the lashing is COMPACT and lives in the middle of the run; rods
    // carry the load out to the fuselage fitting and down to the strut
    const zA = clamp(0.5 - P.bungeeSpan * 0.5, 0.08, 0.45);
    const pinA = off(top, dir, L * zA);
    const pinB = off(top, dir, L * (zA + P.bungeeSpan));
    for (const p of [pinA, pinB])
      revolve(bags.alloy, add(p, mul(e2, -0.034)), e2,
              [[0.009, 0], [0.009, 0.068]], 12, true);
    taper(bags.steel, top, off(pinA, dir, 0.004), 0.011, 0.009, 12);
    taper(bags.steel, off(pinB, dir, -0.004), foot, 0.009, 0.011, 12);
    const path = [];
    for (let t = 0; t < turns; t++) {
      const o0 = (t - (turns - 1) / 2) * gapT;
      const o1 = (t + 1 - (turns - 1) / 2) * gapT;
      const lat = q => mul(e2, q);
      path.push(add(add(pinA, mul(e1, pinR)), lat(o0)));
      path.push(add(add(pinB, mul(e1, pinR)), lat(o0)));
      for (let k = 1; k < 7; k++) {          // round the lower pin
        const ang = Math.PI * k / 7;
        path.push(add(add(pinB, add(mul(e1, Math.cos(ang) * pinR),
                                    mul(dir, Math.sin(ang) * pinR))),
                      lat(o0 + (o1 - o0) * k / 14)));
      }
      path.push(add(add(pinB, mul(e1, -pinR)), lat(o0 + (o1 - o0) * 0.5)));
      path.push(add(add(pinA, mul(e1, -pinR)), lat(o0 + (o1 - o0) * 0.5)));
      for (let k = 1; k < 7; k++) {          // round the upper pin
        const ang = Math.PI * k / 7;
        path.push(add(add(pinA, add(mul(e1, -Math.cos(ang) * pinR),
                                    mul(dir, -Math.sin(ang) * pinR))),
                      lat(o0 + (o1 - o0) * (0.5 + k / 14))));
      }
    }
    sweep(bags.dark, resample(path, path.length * 2),
          () => secRound(0.0072, 8), true);
  } else if (mode === 3) {
    // THE PISTON (12 Nov, FIT-PROCEDURE; the user: "a proper shock option ... these wrappings don't convince me ... a
    // proper piston, like the Wilga, you can take it from there"): the trailing-link leg's strut, verbatim in its
    // shapes - the cylinder hung from the upper pin, a rubber boot at its gland, the polished rod rising from the foot
    // into it. It flies as the oleo it is (the join maps it with the rubber stack's).
    const Rc = 0.028, cylL = 0.52 * L, rodL = L - cylL + 0.035;
    revolve(bags.alloy, top, dir, [[0.016, -0.014], [0.020, 0], [Rc, 0.030], [Rc, cylL - 0.012], [Rc * 0.86, cylL]], 20, true);
    revolve(bags.dark, off(top, dir, cylL - 0.004), dir,
            [[Rc * 0.70, 0], [Rc * 0.92, 0.010], [Rc * 0.74, 0.020], [Rc * 0.92, 0.030], [Rc * 0.74, 0.040], [Rc * 0.92, 0.050], [Rc * 0.70, 0.060]], 18, true);
    revolve(bags.chrome, foot, mul(dir, -1), [[0.015, -0.012], [0.018, 0], [0.0215, 0.020], [0.0215, rodL]], 16, true);
  } else {                              // RUBBER DONUT STACK
    revolve(bags.chrome, top, dir, [[0.008, 0], [0.008, L]], 12, true);
    for (let k = 0; k < 5; k++)
      revolve(bags.dark, off(top, dir, L * (0.16 + 0.62 * k / 5)), dir,
              [[0.010, 0], [0.030, 0.008], [0.030, L * 0.088],
               [0.010, L * 0.096]], 18, true);
  }
  for (const [p, r] of [[top, 0.016], [foot, 0.014]])
    revolve(bags.alloy, off(p, pax, -r), pax, [[r * 0.7, 0], [r * 0.7, r * 2]],
            12, true);
  const axis = [sgn, 0, 0];
  axleStub(bags, axleIn, axis, hubIn);
  // G133: the trouser/leg-fairing shrouds every structural run — both V
  // tubes and the shock, each in the streamline section (a link leg has no
  // single pillar, so its fairing is the tubes' own, the Jodel way)
  if (st.legFair || st.fair === 2) {
    const cT = Math.max(st.R * 0.55, R * 5.2);
    const tT = Math.max(R * 2.7, cT * 0.34);
    for (const [p] of feet)
      legShroud(bags.fair, resample([p, axleIn], 8),
                fairStopY(st, axY), cT, tT);
    legShroud(bags.fair, resample([top, foot], 8), fairStopY(st, axY),
              Math.max(0.15, cT * 0.9), Math.max(0.055, tT * 0.9));
  }
  // WS-111 (the user, 29 Nov, the STOL Chinook landing: "the aft mount of the suspension moves on the skin ... these 2
  // should hold together well"): THE LEG'S MEMBERS, EACH FROM ITS OWN FIXED END. The flown leg stretches every vertex by
  // its projection along ONE line, root (FF) -> axle; a vee's aft fitting FR sits 0.88 m aft of FF and took 55 % of the
  // axle's travel, the shock's body fitting a share too - both slid on the skin at the touch. Each member is [fixed end,
  // moving end, weight there, weight here]: a tube 0 -> 1 from its fitting, the shock 0 at its body pin -> its foot's
  // share of the axle's travel (the foot rides the leg at shockAt). app.js weighs each vertex by its NEAREST member
  const tOn = (q, a, b) => { const e = sub(b, a), L2 = dot(e, e) || 1; return clamp(dot(sub(q, a), e) / L2, 0, 1); };
  const members = feet.map(([p, Fr]) => [Fr.p, axleIn, 0, 1]);
  members.push([top, foot, 0, tOn(foot, (vee ? feet[0][1] : FF).p, axleIn)]);
  return { axle, axis, root: FF.p, members, travel: nrm(crs(pax, sub(axle, pivot))) };
}

// (c) TELESCOPIC OLEO — a sliding piston in a cylinder, held in torsion
// by a SCISSOR link (the signature element), braced by a drag strut.
function legOleo(bags, AF, P, st, sgn) {
  // a centre station roots on the keel — see legBeam (2026-09-04)
  const cen = st.x <= 0.01, aS = cen ? 0 : sgn;
  const hubIn = cen ? 0 : st.R * 0.40 + 0.020;
  // G133.1: a mounted oleo roots above its own foot, so the strut hangs
  // dead vertical and the wheel rides its stub axle outboard (see fitOn)
  // (GR, the Catalina: `st.ret.flip` - the wheel rides INBOARD of the leg, so it slots into the hull's side while the
  // leg stays outside)
  const hS = st.ret && st.ret.flip ? -1 : 1;
  const F = fitOn(AF, st, st.z, aS * P.oleoAng * D2R, -aS * hubIn * hS);
  const drop = st.drop, half = st.x;
  // RETRACT GM1 (futureDesigns/RETRACT-STUDY-2026-11.md §8.11): A RETRACTING LEG TURNS ON A TRUNNION INSIDE THE
  // STRUCTURE - `st.ret` { in: metres inward from the skin (the wing's mid-depth, a body frame's), pin: the fold's first
  // axis, fix: the static bags } - the strut runs from there through the well's opening; no pad on the skin
  const RT = st.ret || null;
  // an oleo had no rake law of its own: the wheel offset IS its rake — the
  // strut is whatever line joins the trunnion to the axle
  const axle = [sgn * half, AF.keelAt(st.z) - drop, st.z + (st.axZ || 0)];
  const axleIn = [axle[0] - sgn * hubIn * hS, axle[1], axle[2]];
  // (RETRACT P2, the PBY-5A's mains - `RT.free`, the Canso handbook's Figs 12-13: the oleo stands UPRIGHT outboard of
  // the hull, its head at the side's fitting height, held by the side strut and the V-strut (the gear layer's links),
  // not on a trunnion in the structure - its head goes up and in with it)
  // (ANGLED-LEG, WS-482: `RT.knee` - the angled leg's bend, wherever its angle puts it: the strut runs from it to the axle)
  const trunn = RT && RT.knee ? RT.knee.slice()
    : RT && RT.free ? [axleIn[0], RT.kneeB ? axleIn[1] + RT.kneeB : Math.max(F.p[1], axleIn[1] + 2.2 * st.R), axleIn[2]]   // (P2: the folding knee's leg, its length solved)
    : RT ? off(F.p, F.n, -RT.in) : off(F.p, F.n, 0.009 + P.oleoDia * 0.42);
  const dir = nrm(sub(axleIn, trunn));
  // INLINE-FORK (proto 17 Nov, the Virus; the user: "the attachment point is coming from a position backward of it ... it
  // should just connect straight into it ... exactly like the plane does in real life"): a steered centre oleo whose
  // fork carries on in the strut's own line - the strut stops a fork's length short of the axle (inlineFork draws the
  // rest); absent / 0 the strut to the axle as ever
  const L0 = len(sub(axleIn, trunn)), L = st.inline ? Math.max(0.1, L0 - (st.R + 0.045)) : L0;
  const Rc = P.oleoDia * 0.5;
  if (!RT) padOn(bags, AF, st, st.z, aS * P.oleoAng * D2R, 0.19, 0.15,
                { thick: 0.009 }, -aS * hubIn);
  // trunnion: two lugs and the pin the strut swings on
  let pax = nrm(crs(dir, F.fore));
  if (RT) {
    // the pin along the fold's first axis (square to the strut); the lugs, the pin and a fitting plate on the spar or
    // the frame are the STRUCTURE's (static); the strut's head is a yoke across the pin and turns with the leg
    const pa = RT.pin || [0, 0, 1];
    const pp = sub(pa, mul(dir, dot(pa, dir)));
    if (len(pp) > 0.2) pax = nrm(pp);
    // the lugs reach up to the fitting plate under the far skin: as far as the structure's depth leaves (a thin
    // section shortens them; the gear layer's fit says when it is too thin - its 'mount' test)
    const up = mul(dir, -1), w = Rc + 0.034, reach = Math.max(0.025, Math.min(0.075, RT.in - 0.014));
    // (GR: `RT.fits` - the gear layer draws the trunnion's fitting itself once its well's ceiling is known: lugs, a
    // base plate bolted flat on the structure, gussets; here only its record)
    if (RT.fits) RT.fits.push({ c: trunn.slice(), pax: pax.slice(), w, r: 0.030, t: 0.014, kind: 'trunnion' });
    else if (!RT.free) {
    for (const s of [-1, 1]) {
      lug(RT.fix.alloy, off(trunn, pax, s * w), pax, up, 0.030, 0.014, reach);
      bolt(RT.fix.dark, off(off(trunn, up, reach), pax, s * w), up, 0.006, 0.010);
    }
    const sideV = nrm(crs(pax, up));
    boxIn(RT.fix.alloy, off(trunn, up, reach + 0.006), [w + 0.022, 0.006, 0.034], pax, up, sideV);
    }
    if (!RT.free) revolve(RT.fix.bronze, off(trunn, pax, -w - 0.012), pax, [[0.011, 0], [0.011, 2 * w + 0.024]], 14, true);
    else revolve(bags.bronze, off(trunn, pax, -w - 0.012), pax, [[0.011, 0], [0.011, 2 * w + 0.024]], 14, true);   // (its knuckle pin rides it)
    revolve(bags.alloy, off(trunn, pax, -w + 0.009), pax,
            [[Rc * 0.62, 0], [Rc * 0.62, 2 * w - 0.018]], 18, true);      // the yoke's cross-boss, on the pin
  } else {
    for (const s of [-1, 1])
      lug(bags.alloy, off(trunn, pax, s * (Rc + 0.016)), pax, mul(dir, -1),
          0.028, 0.011, 0.070);
    revolve(bags.bronze, off(trunn, pax, -Rc - 0.028), pax,
            [[0.012, 0], [0.012, 2 * Rc + 0.056]], 14, true);
  }
  // cylinder (upper) and polished piston (lower)
  // (GR: a shortening leg - `RT.low` - draws its piston, its axle stub and the scissor's lower arm into the piston's own
  // bags, which slide up the leg as it retracts; the scissor's arms are handed to the gear layer as a knee, RT.scissor)
  const LB = RT && RT.low ? RT.low : bags;
  const cylL = L * clamp(P.oleoCyl, 0.30, 0.80);
  revolve(bags.alloy, trunn, dir,
          [[Rc * 0.72, 0], [Rc, Rc * 0.5], [Rc, cylL - Rc * 0.3],
           [Rc * 0.92, cylL]], 20, true);
  revolve(LB.chrome, off(trunn, dir, cylL - 0.004), dir,
          [[Rc * 0.62, 0], [Rc * 0.62, L - cylL - 0.02]], 16, true);
  // the wiper boot at the gland
  revolve(bags.dark, off(trunn, dir, cylL - 0.010), dir,
          [[Rc * 0.68, 0], [Rc * 0.86, 0.008], [Rc * 0.86, 0.026],
           [Rc * 0.68, 0.034]], 18, true);
  // THE TORQUE SCISSOR — two arms with a knuckle, on the forward face
  const fwd = nrm(sub(F.fore, mul(dir, dot(F.fore, dir))));
  const a0 = add(off(trunn, dir, cylL * 0.80), mul(fwd, Rc * 0.95));
  const a2 = add(off(trunn, dir, L - 0.055), mul(fwd, Rc * 0.80));
  const knee = add(lerp3(a0, a2, 0.5), mul(fwd, P.oleoScissor));
  if (RT && RT.low) RT.scissor = { a0, a2, knee, pax: pax.slice(), fwd };
  else
  for (const [p, q] of [[a0, knee], [knee, a2]]) {
    const path = resample([p, q], 4);
    sweep(bags.alloy, path, t => secBlade(0.030 - 0.006 * Math.abs(t - 0.5),
                                          0.011), true, pax);
  }
  if (!(RT && RT.low))
  for (const p of [a0, knee, a2])
    revolve(bags.bronze, off(p, pax, -0.012), pax,
            [[0.008, 0], [0.008, 0.024]], 10, true);
  // drag brace back into the structure (a retracting leg's brace folds: GM2)
  if (P.oleoBrace && !RT) {
    // THE BRACE ROOTS ON THE BODY IT HAS (G322, the fitment study). The
    // twin-boom trike's nose leg sits 0.36 m short of the firewall and its
    // brace asked for a station 0.42 m ahead of it — past the end of the
    // airframe, where the table's last row is the open engine aperture and
    // a ray there hits nothing: the brace rooted on the centreline, 313 mm
    // inside the cowl (GATE CLIP). The station is held on the body's last
    // solid station; and when that leaves no run for a forward brace the
    // brace trails AFT instead, the way a nose leg's drag link does on
    // most tricycles. A fixture with no end keeps the old station. The
    // margin is the pad's own half-length and the aperture's dome: the last
    // 60 mm of the nose skin turn forward into the engine face.
    let zB = st.z + P.oleoBraceZ;
    if (AF.z1 != null && zB > AF.z1 - 0.12) {
      zB = AF.z1 - 0.12;
      if (zB - st.z < 0.15) zB = Math.max(AF.z0 != null ? AF.z0 + 0.06 : -Infinity, st.z - P.oleoBraceZ);
    }
    const bTop = fitOn(AF, st, zB, aS * P.oleoAng * D2R * 0.6, -aS * hubIn);
    const bp = off(bTop.p, bTop.n, 0.018);
    padOn(bags, AF, st, zB, aS * P.oleoAng * D2R * 0.6,
          0.10, 0.09, { thick: 0.006 }, -aS * hubIn);
    // G474 (playtest item 20, the user of Screenshot 2026-09-17 190717: "a
    // control poking through the aircraft, I can't identify"): the brace
    // was a bare rod from a flat pad to the cylinder, and read as a stray
    // pushrod. It is a DRAG BRACE, and it now looks like one: a clevis of
    // two lugs on the pad with a bolt through the rod's eye, the rod's
    // ends as eyes on both fittings, a collar on the cylinder where it
    // lands - the fittings every nose leg's drag link actually has.
    const bEnd = off(trunn, dir, cylL * 0.72);
    const bAx = nrm(crs(sub(bEnd, bp), bTop.n));             // the pivot's axis, across the brace
    for (const s of [-1, 1])
      lug(bags.alloy, off(bp, bAx, s * 0.012), bAx, bTop.n, 0.014, 0.006, 0.030);
    revolve(bags.bronze, off(bp, bAx, -0.019), bAx, [[0.005, 0], [0.005, 0.038]], 10, true);
    revolve(bags.steel, bp, bAx, [[0.011, -0.004], [0.011, 0.004]], 12, true);   // the rod's eye
    taper(bags.steel, off(bp, nrm(sub(bEnd, bp)), 0.012), bEnd, 0.011, 0.009, 12);
    revolve(bags.steel, bEnd, dir, [[P.oleoDia * 0.5 + 0.004, -0.014], [P.oleoDia * 0.5 + 0.004, 0.014]], 16, true);   // the collar
  }
  // G133: the oleo's shroud — THE pillar fairing. Chord is sized so the
  // elliptic nose still swallows the torque scissor's knee at full offset.
  if (st.legFair || st.fair === 2)
    legShroud(bags.fair, resample([trunn, axleIn], 10),
              fairStopY(st, axle[1]),
              Math.max(st.R * 0.95,
                       (Rc + Math.max(0, P.oleoScissor) + 0.03) / 0.35),
              Math.max(P.oleoDia * 1.5, st.R * 0.30));
  const axis = [sgn, 0, 0];
  axleStub(LB, axleIn, hS < 0 ? [-sgn, 0, 0] : axis, hubIn);
  return { axle, axis, root: RT ? trunn : F.p, travel: mul(dir, -1), ...(st.inline ? { inlineTop: off(trunn, dir, L), inlineDir: dir } : {}),
           ...(RT ? { pin: pax, trunnion: trunn, strutDir: dir, strutL: L, cylF: clamp(P.oleoCyl, 0.30, 0.80) } : {}) };
}

// INLINE-FORK (proto 17 Nov): the fork at the foot of a raked nose strut - a crown across the piston's end and two prongs
// straight on in the strut's line to the axle, either side of the tyre; it turns about the strut itself (ax = the strut's
// direction, top = the piston's end), so a steered nose yaws as the real one does
function inlineFork(bags, P, top, axle, dir, R) {
  const side = [1, 0, 0], ax = nrm(dir), fwd = nrm(crs(side, ax)), hw = R * 0.46;
  boxIn(bags.steel, off(top, ax, 0.012), [hw + 0.016, 0.014, 0.024], side, ax, fwd);
  for (const s of [-1, 1]) {
    const a = add(off(top, ax, 0.012), mul(side, s * hw)), b = add(axle, mul(side, s * hw));
    sweep(bags.steel, resample([a, b], 6), t => secBlade(0.030 - 0.008 * t, 0.012), true, fwd);
  }
  taper(bags.alloy, add(axle, mul(side, -R * 0.56)), add(axle, mul(side, R * 0.56)), 0.011, 0.011, 12);
  return { hub: axle.slice(), axis: side, ax, top: top.slice() };
}

// ---- 3. STEERING: THE CASTOR MODULE ---------------------------------------
// The correction the tailwheel forced. A steerable/castoring wheel is NOT
// a leg — it is a swivel unit that hangs UNDER one, and the same module
// serves a tailwheel and a trike nosewheel.
//
// Rigorously: the swivel axis is RAKED (top forward) by `rake`, the axle
// sits behind it by `trail`, and it is that trail on a raked axis that
// makes the wheel follow and self-centre. Steering springs and chains run
// from the steering arm to the rudder horn; past `breakout` degrees the
// unit unlocks and free-castors.
// PC6-TAILWHEEL: the oleo's rake (its foot aft of its top), the piston's run below the collar (to just above the
// tyre) and how far ahead of the strut the V's hinge and the stabiliser's node sit - one source for the leg and castor
const PC6_RAKE = 8 * D2R;
const PC6_GUARD_SGN = 1;   // (sweep's second section axis against the arc's outward radial)
// (the crosshead stands 7 cm over the tyre's crown: room for the mudguard's channel and its spoke under it)
function pc6PistonRun(hd, R) { return Math.max(0.05, hd - R - 0.07); }
// PC6-FITTINGS (15 Nov, the user: "proper attachments to the fuselage. Real technique and elements, no smooth shaded
// boxes, pro quality"; "all your connections and hinge points are clean, everything has a fixation plate"): the parts
// a welded-and-bolted tail gear is assembled from, so every joint reads as the hardware it is -
//   pcPlate   a machined plate (radiused corners, a real edge) with its rivets or bolts in rows;
//   pcClevis  two lugs and the pin through them, a nut on its end;
//   pcEye     the bored boss a member ends in, between a clevis's lugs or a gusset pair;
//   pcNut     a hex nut (with bolt(): a hex head and a shank).
// PC6-BILL (15 Nov, the user via A0: "proper price and weight billing for the new tailwheel ... such a specialised
// tailwheel would be a bit more expensive"): every part weighed from its drawn size and its material, and priced as
// the part it is. Densities (kg/m3): steel 7850 (4130 tube, the chromed piston, the forged crosshead), aluminium
// forging 2800 (the V, its bands, the plates), hydraulic oil 870. Prices DERIVED (USD, 2026) from the anchors named in
// pc6Price below; `at` says which node carries the part in the flight (cyl: the cylinder's anchors, slider: the
// wheel, stab: the stabiliser's node)
const PC6_RHO = { steel: 7850, alloy: 2800, oil: 870 };
const pcTube = (od, wall, L, rho) => Math.PI * Math.max(0, od - wall) * wall * L * rho;   // a tube's mass, its mean wall
const pcBar = (a, b, L, rho, fill) => a * b * L * rho * (fill || 1);                         // a bar's (fill: lightened)
// THE PRICES (USD, DERIVED - no PC-6 tail gear price is published): the anchors - a complete ABI/Scott 3200 leaf
// tailwheel ~$1 410 and ~4.1 kg (Wagaero; Aircraft Spruce: "approximately 9 lbs"); an Aeronca oleo shock strut, 1.75 in,
// $2 357 (Aircraft Spruce 05-08750); a 14 in heavy tailwheel assembly $7 085 (McFarlane). The strut unit here (a 2.4 in
// piston: the cylinder, the piston, the seals and the charging valve) at the Aeronca's scaled by its bore, $3 400; the
// machined and forged parts at shop rates; the wheel and tyre (the frame's row) $500. Sum ~$7 700: ~6.4 x the game's
// $1 200 third wheel, beside the McFarlane heavy assembly
const PC6_USD = { 'oleo cylinder': 1900, 'oleo charge (oil, gas valve, seals)': 400, 'oleo piston (chromed)': 1100,
  'clamps and bulkhead plates (2)': 600, 'stabiliser tubes (3, 4130)': 450, 'belly doublers, clevises, link band': 250,
  'steering collar and ears': 450, 'crosshead (forged)': 350, 'fork legs and axle': 300,
  'V upper arm and hinge pin (forged alloy)': 500, 'V bands (2, forged alloy)': 350,
  'steering arm, cables and springs': 300, 'mudguard, strap and doubler': 250 };
// PC6-MASS (REAL-FIGURES' verdict, 17 Nov: "lighten the tail gear to a SOURCED real assembly mass"). THE SOURCES:
//  - THE WHEEL GROUP (the wheel and tyre, the fork and axle, the crosshead, the V's arms, the steering arm): a 14 in
//    heavy tailwheel assembly - wheel, tyre, fork, swivel and steering - weighs 17.4 lb, 7.9 kg (McFarlane / Landing
//    Gear Works XPM1-3-8 and XPM1-5, FAA-PMA; eligible on the Cessna 180/185 and the T188C AgTruck). The PC-6's own
//    tailwheel is the same class (a 5.00-4 tyre, ~14 in: Beringer's PC-6 kit STC-002). The drawn parts keep their
//    shares and are scaled so the group with the wheel and tyre (the frame's row, 60_gen_spec wheelTwKg - the same rule
//    here) weighs the assembly's 7.9 kg.
//  - THE GUARD: the PC-6's own tail wheel debris guard, Dwg. 112.35.06.213, 2.7 kp at +9850 mm (TCDS F 56-10 issue 7,
//    2.96 Optional Equipment, item 15).
//  - THE STRUT AND ITS FITTINGS (the cylinder, the piston, the charge, the collar, the clamps, the truss): no published
//    figure was found - billed as drawn (their sizes, their materials).
const PC6_SRC = { groupKg: 7.9, guardKg: 2.7,
  group: ['crosshead (forged)', 'fork legs and axle', 'V upper arm and hinge pin (forged alloy)', 'V bands (2, forged alloy)', 'steering arm, cables and springs'] };
function pc6Source(bill, R) {
  const wheel = 2.0 * Math.pow(Math.max(0.03, R) / 0.10, 1.5);   // (60_gen_spec GEN_RULES.wheelTwKg)
  const grp = bill.filter(b => PC6_SRC.group.includes(b.part)), drawn = grp.reduce((s, b) => s + b.kg, 0);
  const k = drawn > 0 ? Math.max(0, PC6_SRC.groupKg - wheel) / drawn : 1;
  for (const b of grp) { b.drawnKg = b.kg; b.kg *= k; b.src = 'McFarlane XPM1-5 14 in assembly 17.4 lb (the group with the wheel)'; }
  for (const b of bill) if (b.part === 'mudguard, strap and doubler') { b.drawnKg = b.kg; b.kg = PC6_SRC.guardKg; b.src = 'TCDS F 56-10 2.96-15: debris guard 2.7 kp'; }
  return bill;
}
function pc6Price(bill) { for (const b of bill) b.usd = PC6_USD[b.part] || 0; return bill; }
function pcSecPlate(a, b, r) {               // a rounded rectangle, a along the sweep's reference, b across, corners r
  const out = [], A = 3, ha = Math.max(1e-4, a / 2 - r), hb = Math.max(1e-4, b / 2 - r);
  for (const [cx, cy, a0] of [[ha, hb, 0], [-ha, hb, Math.PI / 2], [-ha, -hb, Math.PI], [ha, -hb, -Math.PI / 2]])
    for (let k = 0; k <= A; k++) { const q = a0 + (Math.PI / 2) * k / A; out.push([cx + Math.cos(q) * r, cy + Math.sin(q) * r]); }
  return out;
}
function pcRivet(bag, p, n, r) { revolve(bag, p, n, [[r, 0], [r * 0.85, r * 0.4], [r * 0.45, r * 0.68], [0.0002, r * 0.75]], 8, true); }
function pcNut(bag, p, d, R) { revolve(bag, p, d, [[R, 0], [R, R * 0.8]], 6, true); }
// c: the point of the surface it sits on; n: out of that surface; u: the plate's length L; nf: fasteners 2 / 4 / 6
function pcPlate(bag, fast, c, n, u, L, W, t, nf, boltR) {
  const r = Math.min(L, W) * 0.22;
  sweep(bag, [c, off(c, n, t)], () => pcSecPlate(L, W, r), true, u);
  if (!nf || !fast) return;
  const v = nrm(crs(n, u)), top = off(c, n, t), eL = L / 2 - r * 0.85, eW = W / 2 - r * 0.85;
  const pts = nf >= 6 ? [[-1, -1], [0, -1], [1, -1], [-1, 1], [0, 1], [1, 1]] : nf >= 4 ? [[-1, -1], [1, -1], [1, 1], [-1, 1]] : [[-1, 0], [1, 0]];
  for (const [a, b] of pts) {
    const q = add(top, add(mul(u, a * eL), mul(v, b * eW)));
    if (boltR) bolt(fast, off(q, n, boltR * 0.34), n, boltR, 0.004); else pcRivet(fast, q, n, Math.max(0.0022, Math.min(L, W) * 0.045));
  }
}
// the pin's axis `pin`, the lugs rising along `up` from a root `reach` behind the eye; gap between the lugs
function pcClevis(bag, fast, eye, pin, up, R, t, gap, reach) {
  for (const s of [-1, 1]) lug(bag, off(eye, pin, s * (gap / 2 + t / 2)), pin, up, R, t, reach);
  const L = gap + 2 * t + 0.010, b0 = off(eye, pin, -(gap / 2 + t + 0.002));
  bolt(fast, b0, pin, R * 0.42, L);
  pcNut(fast, off(eye, pin, gap / 2 + t + 0.001), pin, R * 0.62);
}
function pcEye(bag, p, pin, R, w) { revolve(bag, off(p, pin, -w / 2), pin, [[R, 0], [R, w]], 14, true); }

function pc6Ahead(R) { return Math.max(0.16, 1.7 * R); }
// the stroke's end: the crosshead stops under the collar's wiper (the piston's shortest show)
function pc6CompMax(P, R) {
  const Dp = Math.max(0.03, +P.twPostD || 0.07), hd = +P.twLegDrop || 0.3;
  return Math.max(0, hd - (R + 0.07 + Dp * 1.3));
}
// THE SCISSOR (PC6-OLEO): the upper arm from the collar's pin `E` to the hinge, the lower from the hinge to the axle, their
// lengths the relaxed pose's (the hinge half way down the relaxed drop, pc6Ahead forward); under a compression `comp`
// the axle rides up the axis and the hinge is the forward crossing of the two circles (in the strut's plane: W ahead,
// -ax up). ok false = the arms cannot reach (a lock-out the mechanism check catches); reach = the hinge's swing
function pc6Scissor(top, ax, W, E, hdR, trail, R, comp) {
  const UP = mul(ax, -1), pl = p => [dot(sub(p, top), W), dot(sub(p, top), UP)];
  const at = (w, u) => add(top, add(mul(W, w), mul(UP, u)));
  const hub0 = add(off(top, ax, hdR), mul(W, -trail)), apex0 = add(off(top, ax, 0.5 * hdR), mul(W, pc6Ahead(R)));
  const [ew, eu] = pl(E), [aw, au] = pl(apex0), [hw0, hu0] = pl(hub0);
  const a = Math.hypot(aw - ew, au - eu), b = Math.hypot(aw - hw0, au - hu0);
  const hub = add(off(top, ax, hdR - comp), mul(W, -trail)), [hw, hu] = pl(hub);
  const dw = hw - ew, du = hu - eu, d = Math.hypot(dw, du);
  const ok = d <= a + b - 1e-6 && d >= Math.abs(a - b) + 1e-6;
  const x = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x));
  const bw = ew + dw * x / d, bu = eu + du * x / d, pw = -du / d, pu = dw / d;
  const s1 = [bw + pw * h, bu + pu * h], s2 = [bw - pw * h, bu - pu * h];
  const s = s1[0] >= s2[0] ? s1 : s2, apex = at(s[0], s[1]);
  return { apex, a, b, ok, uDir: nrm(add(nrm(sub(apex, E)), nrm(sub(apex, hub)))), reach: s[0] - aw };
}
function castorUnit(bags, P, top, sgn, R, steer, showLink, hornClamp) {
  const rake = P.twRake * D2R, pc6 = Math.round(+P.twStyle || 0) === 1, Dp = Math.max(0.03, +P.twPostD || 0.07);
  // swivel axis: down, tilted top-forward (+z is the nose); the PC-6's oleo: its own axis, the foot aft (PC6_RAKE)
  const ax = pc6 ? nrm([0, -Math.cos(PC6_RAKE), -Math.sin(PC6_RAKE)]) : nrm([0, -Math.cos(rake), Math.sin(rake)]);
  const fwd = nrm(sub([0, 0, 1], mul(ax, dot([0, 0, 1], ax))));
  const side = crs(ax, fwd);
  const yaw = steer * D2R;
  const F = v => rot(v, ax, yaw);            // steered frame
  // the housing on the swivel axis (the PC-6: the steering collar at the cylinder's foot, drawn below)
  if (!pc6) revolve(bags.alloy, top, ax,
          [[0.026, -0.010], [0.030, 0.004], [0.030, CASTOR_HOUSE - 0.010],
           [0.022, CASTOR_HOUSE]],
          18, true);
  if (!pc6) revolve(bags.bronze, off(top, ax, 0.060), ax,
          [[0.016, 0], [0.016, 0.020]], 14, true);
  // the fork: offset BEHIND the axis by trail, straddling the wheel (PC6-OLEO: the hub rides the stroke - `_twComp`, a
  // runtime compression in metres from the drawn, RELAXED pose; the game and the mechanism check hand it in)
  const comp = pc6 ? Math.max(0, Math.min(pc6CompMax(P, R), +P._twComp || (typeof window !== 'undefined' && +window.PC6_COMP) || 0)) : 0;   // (window.PC6_COMP: a preview's pose, quickshot --pc6comp)
  const hub = add(off(top, ax, P.twLegDrop - comp), mul(F(fwd), -P.twTrail));
  const yoke = off(top, ax, P.twLegDrop * 0.42);
  const yokeC = add(yoke, mul(F(fwd), -P.twTrail * 0.55));
  // PC6-TAILWHEEL (twStyle 1, the user's drawing over the render): below the collar everything turns with the wheel -
  //   the PISTON down to just above the tyre, a CROSSHEAD across the tyre at its foot;
  //   the "V on its side": its top member a U band clasping the collar, closed round a hinge AHEAD (pc6Ahead) and half
  //     way down; its lower members two bands, one each side of the wheel, from that hinge straight to the axle - a
  //     trailing link; the crosshead's two links press on them (the oleo is the link's spring);
  //   the steering cables hook at the hinge (the ears); a little MUDGUARD over the tyre's top and front.
  let vP = null, pc6Out = null, pc6Arm = 0;
  if (pc6) {
    // THE PARTS, each its own bag-set when the caller hands them (bags.pc6: the game poses each by the stroke): the
    // COLLAR (turns with the steering only), the UPPER arm of the V (turns, and swings on the collar's pin), the LOWER
    // arms (turn, swing on the axle), the SLIDER (turns and strokes: the piston, the crosshead, the fork, the axle, the
    // mudguard - and the wheel the game hangs in it)
    const PB = bags.pc6 || { collar: bags, upper: bags, lower: bags, slider: bags };
    const hdR = P.twLegDrop, bx = R * 0.46, S = F(side), W = F(fwd), UP = mul(ax, -1);
    const pB = off(top, ax, pc6PistonRun(hdR - comp, R));
    const tB = Dp * 0.16, tU = Dp * 0.18, wU = Dp * 0.75, wA = Dp * 0.55, xH = bx + tB / 2 + 0.012;
    // the steering collar (a ring round the cylinder's foot, the swivel's bearing) and its two ears forward
    revolve(PB.collar.alloy, off(top, ax, -0.004), ax, [[Dp * 0.62, 0], [Dp * 0.66, Dp * 0.06], [Dp * 0.66, Dp * 0.50], [Dp * 0.62, Dp * 0.56]], 24, true);
    const eC = add(off(top, ax, Dp * 0.28), mul(W, Dp * 0.62 + Dp * 0.30));
    for (const s of [-1, 1]) lug(PB.collar.steel, add(eC, mul(S, s * (wU - tU / 2 - 0.003))), S, W, Dp * 0.24, 0.006, Dp * 0.30 + Dp * 0.4);
    bolt(PB.collar.steel, add(eC, mul(S, -(wU + tU / 2 + 0.002))), S, Dp * 0.10, 2 * wU + tU + 0.012);
    pcNut(PB.collar.steel, add(eC, mul(S, wU + tU / 2 + 0.001)), S, Dp * 0.15);
    // THE V IS A SCISSOR: the upper arm's length (the ears' pin to the hinge) and the lower's (the hinge to the axle) are
    // the RELAXED pose's; under a stroke the hinge is where both still reach - the two circles' forward crossing
    const V = pc6Scissor(top, ax, W, eC, hdR, P.twTrail, R, comp);
    vP = V.apex;
    // the piston: chromed, its wiper under the collar, a boss into the crosshead
    sweep(PB.slider.alloy, resample([off(top, ax, 0.01), pB], 6), () => secRound(Dp * 0.36, 16), true, S);
    revolve(PB.collar.alloy, off(top, ax, Dp * 0.56), ax, [[Dp * 0.45, 0], [Dp * 0.40, Dp * 0.16]], 16, true);
    revolve(PB.slider.steel, off(pB, ax, -Dp * 0.55), ax, [[Dp * 0.42, 0], [Dp * 0.48, Dp * 0.30]], 16, true);
    // the crosshead: a machined bar across the tyre; the FORK: a flat leg from each end straight down to the axle
    sweep(PB.slider.steel, [add(pB, mul(S, -(xH + 0.008))), add(pB, mul(S, xH + 0.008))], () => pcSecPlate(Dp * 0.75, Dp * 0.5, Dp * 0.12), true, W);
    for (const s of [-1, 1]) {
      const c0 = add(pB, mul(S, s * xH)), c1 = add(hub, mul(S, s * xH)), dd = nrm(sub(c1, c0));
      sweep(PB.slider.steel, resample([add(c0, mul(dd, Dp * 0.2)), c1], 6), () => secBlade(Dp * 0.55, 0.008), true, nrm(crs(dd, S)));
      pcEye(PB.slider.steel, c1, S, Dp * 0.30, 0.009);
      pcNut(PB.slider.steel, add(hub, mul(S, s * (xH + 0.0045))), mul(S, s), Dp * 0.22);
    }
    sweep(PB.slider.alloy, [add(hub, mul(S, -(xH + 0.006))), add(hub, mul(S, xH + 0.006))], () => secRound(Dp * 0.13, 12), true, W);   // the axle
    // THE V: its top member a U of flat bar from the collar's ears round the hinge; the hinge pin, its nut
    const Upath = [add(eC, mul(S, -wU)), add(add(vP, mul(S, -wA)), mul(V.uDir, Dp * 0.5)),
                   add(add(vP, mul(S, wA)), mul(V.uDir, Dp * 0.5)), add(eC, mul(S, wU))];
    sweep(PB.upper.steel, resample(fillet(Upath, Dp * 0.4), 16), () => secBlade(tU, Dp * 0.6), true, S);
    bolt(PB.upper.steel, add(vP, mul(S, -(wA + tB + 0.006))), S, Dp * 0.13, 2 * (wA + tB) + 0.016);
    pcNut(PB.upper.steel, add(vP, mul(S, wA + tB + 0.004)), S, Dp * 0.19);
    // THE STEERING ARM (the user: "how could strings move that wheel?"): a cross-bar on the hinge's pin, its eyes ~0.7 R
    // each side - the cables pull across the strut's axis there, and the scissor (stiff in twist: what a torque link is
    // for) turns the collar, the piston and the wheel together. The ears (castorUnit's, where the runs hook) are its eyes
    const armS = Math.max(0.10, 0.7 * R);
    sweep(PB.upper.steel, [add(vP, mul(S, -armS)), add(vP, mul(S, armS))], () => secRound(Dp * 0.17, 12), true, W);
    for (const s of [-1, 1]) revolve(PB.upper.steel, add(add(vP, mul(S, s * armS)), mul(UP, -Dp * 0.06)), UP, [[Dp * 0.26, 0], [Dp * 0.26, Dp * 0.12]], 12, true);
    for (const s of [-1, 1]) {
      // ...its lower members: a flat bar each side of the wheel, an eye at the hinge, an eye on the axle inside the fork
      const a0 = add(vP, mul(S, s * wA)), a1 = add(hub, mul(S, s * bx)), d = sub(a1, a0), dn = nrm(d);
      sweep(PB.lower.steel, resample([add(a0, mul(dn, Dp * 0.25)), add(a1, mul(dn, -Dp * 0.25))], 6), () => secBlade(Dp * 0.6, tB), true, nrm(crs(d, S)));
      pcEye(PB.lower.steel, a0, S, Dp * 0.32, tB);
      pcEye(PB.lower.steel, a1, S, Dp * 0.36, tB);
    }
    // THE MUDGUARD: a channel (a U section round the tyre's crown, its flanges down the sides) over the top, and the
    // central spoke - a strap from the crosshead's underside to the channel's back, bolted at both ends
    {
      const TY = TYRE[Math.round(P.whProfile || 0)] || TYRE[0];
      const hw = Math.min(R * TY.hw * (TY.bulge || 1) + 0.010, bx - tB / 2 - 0.004), rg = R + 0.022, fd = R * 0.30, tg = 0.003;
      const a0 = 40, a1 = 150, N = 18, arc = [];
      for (let k = 0; k <= N; k++) { const a = (a0 + (a1 - a0) * k / N) * D2R; arc.push(add(hub, mul(add(mul(W, Math.cos(a)), mul(UP, Math.sin(a))), rg))); }
      // the channel's section across the tyre (x along the axle, y out from the hub: the crown at 0, the flanges down)
      const U = [[-hw, -fd], [-hw + tg, -fd], [-hw + tg, -tg], [hw - tg, -tg], [hw - tg, -fd], [hw, -fd], [hw, 0], [-hw, 0]];
      sweep(PB.slider.alloy, arc, () => U.map(([x, y]) => [x, PC6_GUARD_SGN * y]), true, S);
      const rel = sub(pB, hub), aS = Math.atan2(dot(rel, UP), dot(rel, W)), rS = add(mul(W, Math.cos(aS)), mul(UP, Math.sin(aS)));
      const gTop = add(hub, mul(rS, rg)), xBot = add(pB, mul(UP, -Dp * 0.25));
      if (dot(sub(xBot, gTop), rS) > 0.008) {
        sweep(PB.slider.steel, [gTop, xBot], () => secBlade(Dp * 0.55, 0.005), true, S);
        pcPlate(PB.slider.alloy, PB.slider.steel, gTop, rS, S, Dp * 1.4, Dp * 0.9, 0.003, 4);
        bolt(PB.slider.steel, add(xBot, mul(rS, -0.004)), rS, Dp * 0.09, 0.012);
      }
    }
    // THE GAME'S TABLE (PC6-OLEO): over the stroke, the V's upper arm's swing about the collar's pin (phi) and the lower
    // bands' about the axle (psi), signed about the pin's axis S, from the relaxed pose - the flight poses the arms by it
    // off the wheel node's travel up the axis (app.js castorTu / castorTl), so they are this solver's to the bit
    const sgnA = (a, b) => Math.atan2(dot(crs(a, b), S), dot(a, b));
    const hubAt = c => add(off(top, ax, hdR - c), mul(W, -P.twTrail));
    const V0 = pc6Scissor(top, ax, W, eC, hdR, P.twTrail, R, 0), hub0 = hubAt(0), tab = { comp: [], phi: [], psi: [] };
    const cM = pc6CompMax(P, R);
    for (let k = 0; k <= 24; k++) {
      const c = cM * k / 24, Vk = pc6Scissor(top, ax, W, eC, hdR, P.twTrail, R, c), hk = hubAt(c);
      tab.comp.push(c); tab.phi.push(sgnA(sub(V0.apex, eC), sub(Vk.apex, eC))); tab.psi.push(sgnA(sub(V0.apex, hub0), sub(Vk.apex, hk)));
    }
    // PC6-BILL: the moving parts from their drawn sizes (the relaxed pose: comp 0) - the piston (chromed 4130, 3 mm wall,
    // its run and a third of the cylinder inside), the collar and its ears, the crosshead (forged, 45 % of its block),
    // the fork's legs and the axle, the V (forged alloy: the U and its pin, the two bands), the steering arm and the
    // cables with their springs (~0.9 m a side), the mudguard (3 mm alloy sheet, its strap and doubler)
    const RH = PC6_RHO, run0 = pc6PistonRun(hdR, R), V00 = pc6Scissor(top, ax, W, eC, hdR, P.twTrail, R, 0);
    const TYb = TYRE[Math.round(P.whProfile || 0)] || TYRE[0], hwb = Math.min(R * TYb.hw * (TYb.bulge || 1) + 0.010, bx - tB / 2 - 0.004);
    const pc6Bill = [
      { part: 'oleo piston (chromed)', at: 'slider', kg: pcTube(0.72 * Dp, 0.003, run0 + 0.33 * hdR, RH.steel) },
      { part: 'steering collar and ears', at: 'cyl', kg: Math.PI * 0.25 * ((1.32 * Dp) ** 2 - Dp * Dp) * 0.56 * Dp * RH.steel + 0.12 },
      { part: 'crosshead (forged)', at: 'slider', kg: pcBar(2 * (xH + 0.008), 0.75 * Dp, 0.5 * Dp, RH.steel, 0.45) },
      { part: 'fork legs and axle', at: 'slider', kg: 2 * pcBar(0.55 * Dp, 0.008, hdR - run0, RH.steel) + pcBar(0.26 * Dp, 0.26 * Dp, 2 * xH, RH.steel, 0.6) },
      { part: 'V upper arm and hinge pin (forged alloy)', at: 'slider', kg: pcBar(tU, 0.6 * Dp, 2 * V00.a + 0.1, RH.alloy) + 0.12 },
      { part: 'V bands (2, forged alloy)', at: 'slider', kg: 2 * pcBar(0.6 * Dp, tB, V00.b, RH.alloy) },
      { part: 'steering arm, cables and springs', at: 'slider', kg: pcTube(0.34 * Dp, 0.003, 2 * armS, RH.steel) + 2 * (0.9 * 0.03 + 0.08) },
      { part: 'mudguard, strap and doubler', at: 'slider', kg: (R + 0.022) * (110 * D2R) * (2 * hwb + 2 * R * 0.30) * 0.003 * RH.alloy + 0.12 },
    ];
    pc6Arm = armS;
    pc6Out = { pin: eC, apex: vP, hub, hub0, pB, comp, compMax: cM, armS, bill: pc6Bill, a: V.a, b: V.b, reach: V.reach, ok: V.ok, wA, bx, xH, S, W, ax, top, tab };
  } else {
  boxIn(bags.steel, yokeC, [0.030, 0.014, 0.026],
        F(side), ax, F(fwd));
  for (const s of [-1, 1]) {
    const legTop = add(yokeC, mul(F(side), s * (R * 0.46)));
    const legBot = add(hub, mul(F(side), s * (R * 0.46)));
    sweep(bags.steel, resample(fillet([off(yokeC, ax, -0.004), legTop, legBot],
                                      0.03), 10),
          t => secBlade(0.026 - 0.006 * t, 0.012), true, F(fwd));
  }
  }
  if (!pc6) taper(bags.alloy, add(hub, mul(F(side), -R * 0.56)),
        add(hub, mul(F(side), R * 0.56)), 0.011, 0.011, 12);
  // the STEERING ARM and its springs/chains to the rudder horn
  if (showLink && P.twSteerVis && !pc6) {
    for (const s of [1, -1])
      sweep(bags.alloy, resample([off(top, ax, 0.030),
              add(add(off(top, ax, 0.030), mul(F(fwd), -0.010)),
                  mul(F(side), s * 0.052))], 4),
            () => secBlade(0.020, 0.008), true, ax);
    // THE HORN IS OUTSIDE THE AEROPLANE (G304, the fitment study P2): its
    // two sliders are offsets from the castor's top, and on a slender tail
    // cone they put the horn, its box and two chains INSIDE the cone (18 mm,
    // GATE CLIP). The caller that knows the body hands a clamp — the horn
    // is held under the keel at its own station — so the chains run under
    // the cone to a horn a rudder could carry.
    // G330: no rows behind these any more — the cage build's horn is the
    // rudder's; these offsets only place the bench's stand-in
    const horn0 = [0, top[1] + 0.46, top[2] - 0.30];
    const horn = hornClamp ? hornClamp(horn0) : horn0;
    // THE TWO RUNS MUST NOT CROSS (user). The steering arm swings with
    // the wheel so its ends use the STEERED frame, but the rudder horn is
    // bolted to the fin and must use the UNSTEERED one — mixing them put
    // the port arm on the starboard horn and the runs crossed. There are
    // always two: one each side, spring at the wheel end, chain to the
    // horn.
    //
    // G326: ON A CAGE BUILD THE RUNS ARE NOT DRAWN HERE. The rudder end of a
    // steering spring is the RUDDER'S horn, and that horn is the hinge
    // layer's; drawn here, into the castor's bags, the two runs and a horn
    // box under the keel yawed as one rigid piece with the fork (the box
    // swept sideways through the tail cone) while the rudder they belong
    // to turned on its own. `showLink === 'ears'` says a later layer draws
    // the runs from the ears this returns; the bench and the gate keep the
    // old picture (showLink === true).
    if (showLink === true)
      for (const s of [1, -1]) {
        const e = pc6 ? add(vP, mul(F(side), s * pc6Arm)) : add(add(off(top, ax, 0.030), mul(F(fwd), -0.010)),
                      mul(F(side), s * 0.052));
        const h = add(horn, mul(side, s * 0.045));
        steerRun(bags, e, h);
        boxIn(bags.alloy, h, [0.006, 0.020, 0.010], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
      }
  }
  // the steering arm's two ears — where a spring hooks on — port first
  const ears = pc6 ? [1, -1].map(s => add(vP, mul(F(side), s * pc6Arm)))
                   : [1, -1].map(s => add(add(off(top, ax, 0.030), mul(F(fwd), -0.010)),
                                    mul(F(side), s * 0.052)));
  // (G3800: no link, no ears - a lockable or a fixed wheel has no steering arm for the springs to hook on)
  return { hub, axis: F(side), ax, top, trail: P.twTrail, ears: showLink ? ears : null, pc6: pc6Out };
}

// ONE STEERING RUN: a coil spring at the wheel end (`e`, the steering arm's
// ear), a chain the rest of the way to `h` (the rudder horn's eye). Drawn
// straight between the two points it is given, in whatever bags it is
// given; the hinge layer draws it on a cage build (G326), the castor above
// on the bench. A run is a two-end member in the flown model: the ear end
// yaws with the castor, the eye end swings with the rudder.
function steerRun(bags, e, h) {
  const d = nrm(sub(h, e)), Ls = len(sub(h, e));
  if (!(Ls > 0.05)) return;
  // spring at the wheel end, chain the rest
  const e1 = nrm(sub([0, 1, 0], mul(d, dot([0, 1, 0], d))));
  const e2 = crs(d, e1);
  const NP = 60, turns = 9, Rs = 0.011;
  const coil = [];
  for (let k = 0; k <= NP; k++) {
    const t = k / NP, a = 2 * Math.PI * turns * t;
    coil.push(add(off(e, d, Ls * 0.10 + Ls * 0.34 * t),
                  add(mul(e1, Math.cos(a) * Rs), mul(e2, Math.sin(a) * Rs))));
  }
  sweep(bags.steel, coil, () => secRound(0.0026, 6), true);
  taper(bags.steel, e, off(e, d, Ls * 0.10), 0.004, 0.004, 8);
  // THE CHAIN INTERLOCKS (user: "the circles do not interlock").
  // Links are OVAL, not round, they alternate 90 degrees, and each
  // sits back inside the last by a third of its length — spaced a
  // whole link apart they were just a row of loose rings.
  const c0 = off(e, d, Ls * 0.46), c1 = h;
  const run = len(sub(c1, c0));
  const lk = 0.026, lw = 0.011, wire = 0.0024;
  const step = lk * 0.62;
  const NL = Math.max(2, Math.round(run / step));
  for (let k = 0; k < NL; k++) {
    const p = lerp3(c0, c1, (k + 0.5) / NL);
    const per = (k % 2) ? e1 : e2;
    const path = [];
    const NR = 16;
    for (let j = 0; j <= NR; j++) {           // a stadium, not a circle
      const an = 2 * Math.PI * j / NR;
      const cs = Math.cos(an), sn = Math.sin(an);
      const along = Math.sign(cs) * Math.min(Math.abs(cs) / 0.72, 1)
                    * (lk / 2 - lw / 2);
      path.push(add(p, add(mul(d, along + cs * lw / 2),
                           mul(per, sn * lw / 2))));
    }
    sweep(bags.steel, path, () => secRound(wire, 6), false);
  }
}

// ---- THE TAILWHEEL ASSEMBLY ----------------------------------------------
// leaf-spring bending beam + castor unit + steering. Modelled as its own
// thing because it IS its own thing (user, 2026-08-19).
// (e) TRAILING-LINK LEG, THE PZL-104 WILGA'S KIND (WILGA-GEAR, futureDesigns/WILGA-GEAR-STUDY-2026-11.md): a fixed,
// faired upper leg from a fitting on the body down and forward to a lateral pivot; a trailing arm on the pivot carries
// the axle; a separate oleo strut runs from a bracket up the leg to a horn on the arm (AAIB 7/2009 G-EPZL's
// description; the IPMS walkaround's photographs). Its points are the core's (62c gearLeverRef: the rows, the leg's
// drawn direction) - the frame stands its nodes on the same points, so what is drawn here is what flies. Drawn at
// FULL EXTENSION (the strut's length as built); the arm, the strut's two halves and the wheel are posed by the gear
// layer (the preview row) and the flight (app.js) from GEAR_LEVER. `bags.lever` (the gear layer's) holds the moving
// parts' own bags { arm, cyl, rod }; a bench without it draws them with the leg.
// Rows (P): lvArm, lvAng, lvComp, lvTop, lvReach (the axle ahead of the fitting), lvStat (the charge), lvLegW (the leg's
// fairing chord), lvRootAng (the fitting round the body from the keel).
function leverRowsOf(P) {
  const LR = (typeof GEN_RULES !== 'undefined' && GEN_RULES.lever) || {
    arm: 0.400, ang: 62, comp: 12, hornK: 0.959, hornDeg: 12.3, qPiv: 0.268, qHorn: 0.173, w: 0.06, top: 0.18,
    legDir: [0.640, 0.577, -0.514], dSt: 0.070 };
  const v = (k, d) => (P[k] != null && isFinite(+P[k]) ? +P[k] : d);
  return Object.assign({}, LR, { arm: v('lvArm', LR.arm), ang: v('lvAng', LR.ang), comp: v('lvComp', LR.comp),
                                 dSt: v('lvStat', LR.dSt) });   // (top: legLever's, from the lvTop share of the leg)
}
// THE TRAILING-LINK LEG'S FAIRING (WILGA-GEAR; the user: "an elegant fairing for that particular type of suspension ... not
// too complex, something robust that could go on many planes, but something that looks good and that hides a bit of
// this huge mechanics"). A BOOT down the fixed leg: one streamlined shell from the fitting to just under the pivot, whose
// sections are SIZED FROM WHAT THEY MUST HIDE - the leg's tube, the strut's bracket and its cylinder with its rubber boot
// at five points of the stroke (the strut swings about its upper eye as the arm rises) - so it swallows the knuckle on any
// build without a part moving through it; only the polished rod and the clean forged arm show below it. Each section is
// the spat's own teardrop (secTear) on its side: the nose forward, the thick point a fifth of the chord behind the
// enclosed box's front, the tail long; then the sizes are smoothed along the leg so the boot flares rather than steps.
// Fixed to the leg (its bags are the leg's: posed with the leg in the flight, whole or broken off).
// THE BOOT IS CACHED on its inputs (every number it reads, and the cut field's): the gear layer redraws on any row's
// change, and the boot's fit and cuts cost ~0.5 s a leg - a wing or paint edit replays the recorded geometry instead
const LEVER_BOOT_CACHE = new Map();
function leverBoot(bag, F) {
  const r6 = v => Array.isArray(v) ? v.map(r6) : (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v);
  const key = JSON.stringify(r6([F.root, F.piv, F.ax, F.w, F.axle, F.horn, F.top, F.comp, F.leg && [F.leg.a, F.leg.b, F.leg.chord, F.leg.thick], F.style || 0, F.tau || 0, F.clearKey || null, !!F.det, F.rootN || null, F.joint !== false])) + '|' + (F.skinKey || '');
  const bags = [bag, F.det && F.det.dark, F.det && F.det.alloy, F.det && F.det.steel];
  const hit = LEVER_BOOT_CACHE.get(key);
  if (hit) { hit.ops.forEach((ops, bi) => { const B = bags[bi]; if (!B) return; const map = [];
      for (const o of ops) { if (o[0] === 0) map[o[2]] = B.v(o[1]); else if (o[0] === 1) B.quad(map[o[1]], map[o[2]], map[o[3]], map[o[4]]); else B.tri(map[o[1]], map[o[2]], map[o[3]]); } });
    return Object.assign({}, hit.res); }
  const ops = bags.map(() => []), rec = bags.map((B, bi) => B && { v: p => { const r = B.v(p); ops[bi].push([0, [p[0], p[1], p[2]], r]); return r; },
    quad: (a, b, c, d) => { B.quad(a, b, c, d); ops[bi].push([1, a, b, c, d]); }, tri: (a, b, c) => { B.tri(a, b, c); ops[bi].push([2, a, b, c]); } });
  const res = leverBootBuild(rec[0], Object.assign({}, F, F.det ? { det: { dark: rec[1], alloy: rec[2], steel: rec[3] || undefined } } : {}));
  LEVER_BOOT_CACHE.set(key, { ops, res }); if (LEVER_BOOT_CACHE.size > 12) LEVER_BOOT_CACHE.delete(LEVER_BOOT_CACHE.keys().next().value);
  return res;
}
function leverBootBuild(bag, F) {
  const GL = (typeof GEAR_LEVER !== 'undefined') ? GEAR_LEVER : (typeof window !== 'undefined' ? window.GEAR_LEVER : null);
  // DIRECTIONAL (the user, 9 Nov: "take the direction of flight into account for a fairing that is directional"): every
  // section is a slice of the boot CONTAINING THE FLIGHT DIRECTION (+z, the cage's forward) - a streamline with its nose
  // into the flight and its chord along the airflow - and square to the leg AS SEEN FROM AHEAD (sF, the leg's direction
  // with its fore-aft rake taken out). Horizontal slices (the first try) cut the leg's 55 deg splay obliquely: a tube read
  // as a long ellipse across the flow, and the sections came out 0.35 m deep at the root (measured)
  const dl = nrm(sub(F.piv, F.root)), FW = [0, 0, 1], sF = nrm([dl[0], dl[1], 0]), LT = nrm(crs(sF, FW));
  const hOf = p => -dot(sub(p, F.root), sF);                               // the "height" up the leg, 0 at the fitting
  const Ay = y => add(F.root, mul(dl, -y / dot(dl, sF)));                  // the leg's line at a height
  const pts = [];
  // what it must hide (fixed, or swinging inside it): the leg's own faired tube, the strut's bracket lugs, the strut's
  // cylinder and gland over the whole stroke. NOT the pivot's tube (it passes through the cut's round holes) nor
  // anything of the arm (cut round)
  const L = GL ? GL.gearLeverInit({ piv: F.piv, ax: F.ax, w: F.w, axle: F.axle, horn: F.horn, top: F.top }) : null;
  const Lx = len(sub(F.horn, F.top)), cylL = 0.50 * Lx + 0.065, Rc = 0.034;
  for (const f of [0, 0.25, 0.5, 0.75, 1]) {
    const h = L ? GL.gearLeverAt(L, f * F.comp).horn : F.horn, ax = nrm(sub(h, F.top));
    const e1 = nrm(crs(ax, Math.abs(ax[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), e2 = crs(ax, e1);
    for (let a = 0; a <= cylL; a += 0.02)
      for (let k = 0; k < 8; k++) { const t = 2 * Math.PI * k / 8;
        pts.push(add(off(F.top, ax, a), add(mul(e1, Rc * Math.cos(t)), mul(e2, Rc * Math.sin(t))))); }
  }
  for (const s of [-1, 1]) for (const q of [0, 0.05]) for (const r of [-0.024, 0, 0.024]) pts.push(off(off(off(F.top, F.ax, s * 0.040), dl, -q), FW, r));
  const STYLE = F.style || 0;                     // 0 tapered, 1 flared, 2 trailing (the Wilga's: the leg tube is its nose)
  if (F.leg && STYLE !== 2) {                     // the leg's tube as drawn (legLever's sweep: its section square to it)
    const T = nrm(sub(F.leg.b, F.leg.a)), N0 = nrm(sub(FW, mul(T, dot(FW, T)))), B0 = crs(T, N0);
    for (let i = 0; i <= 20; i++) { const t = i / 20, c = lerp3(F.leg.a, F.leg.b, t);
      for (const [u, v] of secTear(F.leg.chord * (1 - 0.22 * t), F.leg.thick * (1 - 0.15 * t))) pts.push(add(c, add(mul(N0, u), mul(B0, v)))); }
  }
  // THE SLICES: from just inside the body (the root buried 3 cm) to just under the pivot (the pivot passes through the
  // cut's round holes, the arm through its slot; the strut's foot below is bare, as on the Wilga). What a slice holds is
  // every point of its height band, each grown into a ring of the clearance
  // THE SECTION: a strut fairing's own profile at TAU thickness (40 %: the strut sweeps wide at the knuckle)
  const TAU = F.tau || 0.40, clr = 0.010, n = 16, XM = 0.40;
  // (the section is CONVEX - an ellipse's nose, a concave half-thickness aft - so a slice's points fit it exactly when
  // their 2-D convex hull does: a few dozen points instead of a few hundred, the fit's cost, measured)
  const hull2 = P => { const q = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (q.length < 3) return q;
    const x = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
    for (const p of q) { while (lo.length >= 2 && x(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (let i = q.length - 1; i >= 0; i--) { const p = q[i]; while (up.length >= 2 && x(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
    lo.pop(); up.pop(); return lo.concat(up); };
  // a STRUT FAIRING's section (Hoerner's "fish form" family): an elliptic nose to the thickest point 40 % back, then a long
  // full tail closing to a fine point - fuller aft than a NACA 00xx, whose thin tail could hold the strut (20 cm behind the
  // leg) only on a 0.6 m chord (measured)
  const yt0 = x => x <= XM ? 0.5 * TAU * Math.sqrt(Math.max(0, 1 - Math.pow((XM - x) / XM, 2)))
                           : 0.5 * TAU * Math.pow(Math.max(0, 1 - Math.pow((x - XM) / (1 - XM), 2)), 0.80);
  // (a 2 049-point table: the fit asks the section's half-thickness about a million times a leg - Math.pow's cost, measured;
  // the nose's square root is kept exact over the first table step)
  const YT = new Float64Array(2049); for (let i = 0; i <= 2048; i++) YT[i] = yt0(i / 2048);
  const yt = x => { if (x <= 0) return 0; if (x >= 1) return 0; const f = x * 2048, i = f | 0; if (i < 1) return yt0(x); return YT[i] + (YT[i + 1] - YT[i]) * (f - i); };
  const yTop = 0.03, yBot = hOf(F.piv) - 0.012, Dy = (yTop - yBot) / n;
  const sl = [];
  for (let i = 0; i <= n; i++) {
    const y = yTop - Dy * i, A = Ay(y), Q = [];
    for (const p of pts) { const hp = hOf(p); if (hp < yBot - clr || Math.abs(hp - y) > 0.75 * Dy) continue; const r = sub(p, A);
      Q.push([dot(r, FW), dot(r, LT)]); }
    if (Q.length) sl.push({ t: i / n, Q: hull2(Q) });
  }
  // a slice's points fit a section of chord c whose leading edge is at `le` (along the flow) and lateral centre v0
  // (each point carries the clearance: clr ahead of it and behind it inside the chord, clr on its half-thickness)
  const fits = (Q, c, le, v0) => Q.every(([u, v]) => { const x = (le - u) / c, xa = x - clr / c, xb = x + clr / c;
    return xa >= 0 && xb <= 1 && Math.abs(v - v0) + clr <= c * Math.min(yt(x), yt(xa), yt(xb)); });
  const cOf = (Q, le, v0) => { let lo = 0.01, hi = 4; if (!fits(Q, hi, le, v0)) return hi; for (let it = 0; it < 18; it++) { const m = 0.5 * (lo + hi); if (fits(Q, m, le, v0)) hi = m; else lo = m; } return hi; };
  // ONE STRAIGHT LEADING EDGE (the user: "closer to the bone ... less goofy"): each slice's own best leading edge (a
  // golden search on the chord it needs) and its lateral middle, STRAIGHT LINES in height through them (least squares,
  // weighted by the chord); then the chord law: (0) TAPERED - a straight taper; (1) FLARED - slim down the leg and
  // swelling into the knuckle (the user's first try: c = c0 + k t^3) - each the smallest that holds every slice at those
  // lines (the best pair of slices to pass through, in the law's own variable)
  for (const S of sl) {
    let v1 = Infinity, v2 = -Infinity, u2 = -Infinity;
    for (const [u, v] of S.Q) { v1 = Math.min(v1, v); v2 = Math.max(v2, v); u2 = Math.max(u2, u); }
    S.v0 = 0.5 * (v1 + v2); S.uF = u2 + clr;
    let gA = u2 + clr, gB = u2 + clr + 0.25; const gr = 0.618;
    let x1 = gB - gr * (gB - gA), x2 = gA + gr * (gB - gA), f1 = cOf(S.Q, x1, S.v0), f2 = cOf(S.Q, x2, S.v0);
    for (let it = 0; it < 18; it++) { if (f1 < f2) { gB = x2; x2 = x1; f2 = f1; x1 = gB - gr * (gB - gA); f1 = cOf(S.Q, x1, S.v0); } else { gA = x1; x1 = x2; f1 = f2; x2 = gA + gr * (gB - gA); f2 = cOf(S.Q, x2, S.v0); } }
    S.le = f1 < f2 ? x1 : x2; S.c = Math.min(f1, f2);
  }
  const lsq = key => { let sw = 0, st = 0, sy = 0, stt = 0, sty = 0; for (const S of sl) { const w = S.c; sw += w; st += w * S.t; sy += w * S[key]; stt += w * S.t * S.t; sty += w * S.t * S[key]; }
    const den = sw * stt - st * st; const b1 = Math.abs(den) < 1e-12 ? 0 : (sw * sty - st * sy) / den; return [(sy - b1 * st) / sw, b1]; };
  let [la, lb] = lsq('le');
  const [va, vb] = lsq('v0');
  // ...and the edge line lies ahead of every slice's front-most point (moved forward to clear the worst, 2 mm more)
  la += Math.max(0, ...sl.map(S => S.uF + 0.002 - (la + lb * S.t)));
  // ...and moved forward, whole, by what the slice worst served by it needs: each slice's best edge AHEAD of the line (a
  // golden search on its chord over 0-15 cm), the line taking the largest - it stays straight, every slice fits
  { let dMax = 0;
    for (const S of sl) { const le0 = la + lb * S.t, v0 = va + vb * S.t; let gA = 0, gB = 0.15; const gr = 0.618;
      let x1 = gB - gr * (gB - gA), x2 = gA + gr * (gB - gA), f1 = cOf(S.Q, le0 + x1, v0), f2 = cOf(S.Q, le0 + x2, v0);
      for (let it = 0; it < 14; it++) { if (f1 < f2) { gB = x2; x2 = x1; f2 = f1; x1 = gB - gr * (gB - gA); f1 = cOf(S.Q, le0 + x1, v0); } else { gA = x1; x1 = x2; f1 = f2; x2 = gA + gr * (gB - gA); f2 = cOf(S.Q, le0 + x2, v0); } }
      if (cOf(S.Q, le0, v0) > 1.02 * Math.min(f1, f2)) dMax = Math.max(dMax, f1 < f2 ? x1 : x2); }
    la += dMax; }
  for (const S of sl) S.cL = cOf(S.Q, la + lb * S.t, va + vb * S.t);
  const g = STYLE === 1 ? (t => t * t * t) : (t => t);
  let best = null;
  const tryLine = (c0, k) => { if (c0 < 0.02 || c0 + k < 0.02) return; if (!sl.every(S => c0 + k * g(S.t) >= S.cL - 1e-9)) return; const area = 2 * c0 + k * (g(0.5) + g(1)); if (!best || area < best[2]) best = [c0, k, area]; };
  tryLine(Math.max(...sl.map(S => S.cL)), 0);
  for (let i = 0; i < sl.length; i++) for (let j = i + 1; j < sl.length; j++) { const A = sl[i], B = sl[j], dg = g(B.t) - g(A.t); if (dg < 1e-9) continue;
    const k = (B.cL - A.cL) / dg; tryLine(A.cL - k * g(A.t), k); }
  const lawC = t => best[0] + best[1] * g(Math.max(0, Math.min(1, t))), lawLE = t => la + lb * t, lawV = t => va + vb * t;
  // EACH STYLE'S SECTION at a height fraction t: KS points [u, v] about the leg's line (u along the flight, v lateral)
  // and its centre (inside it: the normals' side, the bottom's shrink)
  const KS = 36;
  let secAt, tubeR = 0;
  if (STYLE !== 2) {
    secAt = t => { const c = lawC(t), le = lawLE(t), v0 = lawV(t), out = [];
      for (let k = 0; k < KS; k++) { const q = 2 * Math.PI * k / KS, x = (1 - Math.cos(q)) / 2;   // cosine-spaced: a round nose, a fine tail
        out.push([le - x * c, v0 + Math.sign(Math.sin(q)) * c * yt(x)]); }
      return { pts: out, cen: [le - XM * c, v0] }; };
  } else {
    // (2) TRAILING - THE WILGA'S (photographs IMG_5504 / 5527): the round leg tube IS the leading edge; behind it a
    // flat-sided slab as thick as the tube, closing over its last 30 % to a 3 mm trailing edge, its trailing edge one
    // straight line. The tube's radius is the slab's: the largest half-thickness the strut needs about the leg's line
    const te = 0.0015, hA = (a, cA, R) => a <= 0.7 * cA ? R : te + (R - te) * Math.pow(Math.max(0, 1 - Math.pow((a - 0.7 * cA) / (0.3 * cA), 2)), 0.75);
    tubeR = Math.max(0.5 * (F.leg ? F.leg.thick : 0.04) + 0.004, ...sl.flatMap(S => S.Q.map(([u, v]) => (u > 0 ? Math.hypot(u, v) : Math.abs(v)) + clr)));
    const R = tubeR;
    for (const S of sl) { let lo = 2 * R, hi = 3;
      const ok = cA => S.Q.every(([u, v]) => u > 0 || (-u + clr <= cA && Math.abs(v) + clr <= Math.min(hA(-u, cA, R), hA(-u + clr, cA, R))));
      if (!ok(lo)) { for (let it = 0; it < 18; it++) { const m = 0.5 * (lo + hi); if (ok(m)) hi = m; else lo = m; } S.cA = hi; } else S.cA = lo; }
    let bestA = null;
    const tryA = (c0, k) => { if (c0 < 2 * R - 1e-9 || c0 + k < 2 * R - 1e-9) return; if (!sl.every(S => c0 + k * S.t >= S.cA - 1e-9)) return; if (!bestA || 2 * c0 + k < bestA[2]) bestA = [c0, k, 2 * c0 + k]; };
    tryA(Math.max(...sl.map(S => S.cA)), 0);
    for (let i = 0; i < sl.length; i++) for (let j = i + 1; j < sl.length; j++) { const A = sl[i], B = sl[j]; if (B.t - A.t < 1e-6) continue; const k = (B.cA - A.cA) / (B.t - A.t); tryA(A.cA - k * A.t, k); }
    const lawA = t => bestA[0] + bestA[1] * t, Rf = R - 0.0015;          // (the nose sits 1.5 mm inside the tube)
    secAt = t => { const cA = lawA(t), out = [];
      for (let j = 0; j <= 12; j++) { const a = cA * Math.cos(Math.PI / 2 * j / 12); out.push([-a, hA(a, cA, R)]); }          // upper side, TE -> tube
      for (let m = 1; m <= 10; m++) { const f = Math.PI / 2 - Math.PI * m / 11; out.push([Rf * Math.cos(f), Rf * Math.sin(f)]); }   // round the nose
      for (let j = 12; j >= 0; j--) { const a = cA * Math.cos(Math.PI / 2 * j / 12); out.push([-a, -hA(a, cA, R)]); }        // lower side, tube -> TE
      out.splice(KS); return { pts: out, cen: [-0.4 * cA, 0] }; };
  }
  // THE SURFACE, A FINE GRID: 48 slices from the root down, then THE SQUARE-CUT BOTTOM (the Wilga's): a 12 mm rounded rim
  // (4 rings) and a flat floor (8 rings to the centre) - the strut leaves through the floor, cut round, its gaiter below
  // (the round toe it replaces was crossed by the strut through its side: a gaiter poking out of the wall)
  const tOf = y => Math.min(1, Math.max(0, (yTop - y) / (yTop - yBot))), RE = 0.012;
  const sta = [];
  const EXT = F.skin ? 0.30 : 0;                  // (fitted to the skin: the grid runs on into the body, then is trimmed to it)
  for (let j = 0; j <= 48; j++) sta.push({ y: yTop + EXT - (yTop + EXT - yBot) * j / 48, sh: 0, f: 1 });
  for (let j = 1; j <= 4; j++) { const q = (Math.PI / 2) * j / 4; sta.push({ y: yBot - RE * Math.sin(q), sh: RE * (1 - Math.cos(q)), f: 1 }); }
  for (const f of [0.875, 0.75, 0.625, 0.5, 0.375, 0.25, 0.125, 0]) sta.push({ y: yBot - RE, sh: RE, f });   // (fine: the floor is cut round the pivot - a cut across a wide triangle is a chord inside the true outline)
  const J = sta.length, Pg = [], Ctr = [];
  for (const { y, sh, f } of sta) {
    const t = tOf(y), sec = secAt(t), A = Ay(y), cen = add(A, add(mul(FW, sec.cen[0]), mul(LT, sec.cen[1])));
    Ctr.push(sh > 0 ? add(cen, mul(sF, -0.05)) : cen);                // (the rim and floor face down the leg: their side from above)
    Pg.push(sec.pts.map(([u, v]) => { let du = u - sec.cen[0], dv = v - sec.cen[1]; const r = Math.hypot(du, dv) || 1;
      const k = Math.max(0, 1 - sh / r) * f; return add(cen, add(mul(FW, du * k), mul(LT, dv * k))); }));
  }
  // THE ROOT, FITTED TO THE BODY (the user, 10 Nov: "where the leg meets the fuselage, to have a fairing that fits", as the
  // engine's and the cabane's pylons do - _cage_eng pylonHug's rays, its fillet and its joint): the leg is fixed, so each of
  // the boot's 36 lengthwise columns is TRIMMED where it meets the drawn skin - a ray from the column's point 0.30 m down
  // the leg, up the leg (or, for a column running beside the body - a long slab's trailing edge along a vertical side -
  // into the body along the fitting's normal, then straight up, then straight inboard); the column re-spaced from that point to the hit, its last
  // RF flared out to the skin (the pylons' quarter circle), the foot sunk 6 mm; a rubber bead round the foot (the joint)
  let rootFit = null, tubeFit = null;
  const RF0 = 0.04, SINK = 0.006;
  // (one trim for any grid of columns G[row][k], KK round, rows 0..jS to fit; `refOf(p)` a point inside it, for the
  // normals' side). Returns the fit and, per column, the foot on the skin, the column's direction and the flare's
  let jS = 0; while (jS < 47 && sta[jS + 1].y > -0.30) jS++;
  // ONE AXIS FOR THE WHOLE TRIM (the user: "the joint now has some clipping ... not really smooth"): each column choosing
  // its own ray zig-zagged the foot and pinched the boot (measured: neighbours trimmed along different axes). The fairing's
  // axis is the FIRST of [up the leg, into the body along the fitting's normal, straight up, straight inboard] that reaches
  // the skin from 90 % of its columns (a column it misses falls back down the list alone); the tube takes the boot's
  const inb0 = nrm(mul(F.ax, -1));
  const AXES = [mul(dl, -1), F.rootN ? mul(F.rootN, -1) : null, [0, 1, 0], inb0].filter(Boolean);
  const castCol = (G, k, a) => F.skin(a === 0 ? G[jS][k] : G[Math.max(0, jS - Math.round(jS * 0.6))][k], AXES[a], a === 0 ? 0.8 : 0.9);
  let axisUsed = -1;
  const trimToSkin = (G, KK, refOf, force, RF = RF0) => {
    let a0 = force != null ? force : -1;
    if (a0 < 0) { for (let a = 0; a < AXES.length && a0 < 0; a++) { let n = 0; for (let k = 0; k < KK; k++) if (castCol(G, k, a)) n++; if (n >= 0.9 * KK) a0 = a; } if (a0 < 0) a0 = 0; }
    const order = [a0].concat(AXES.map((_, i) => i).filter(i => i !== a0));
    let hits = 0; const lens = [], dirs = [], HH = [];
    for (let k = 0; k < KK; k++) { let H = null; for (const a of order) { const h = castCol(G, k, a); if (h) { H = h.p; break; } } HH.push(H); }
    // (a ray that slipped through an opening - a window, the door's gap - and found the cabin's far side stretched its column
    // up the body as a fin: a hit 15 cm farther than its six neighbours' median is a miss; a miss takes the length of the
    // nearest good columns either side, interpolated round the ring, up the trim's axis)
    const L0 = HH.map((H, k) => H ? len(sub(H, G[jS][k])) : null);
    const ok = L0.map((L, k) => { if (L == null) return false; const nb = [];
      for (let d = -3; d <= 3; d++) if (d && L0[(k + d + KK) % KK] != null) nb.push(L0[(k + d + KK) % KK]);
      nb.sort((x, y) => x - y); return !nb.length || L <= nb[nb.length >> 1] + 0.15; });
    const Lfill = k => { let i = 1, j = 1; while (i < KK && !ok[(k - i + KK) % KK]) i++; while (j < KK && !ok[(k + j) % KK]) j++;
      if (i >= KK) return 0; return (L0[(k - i + KK) % KK] * j + L0[(k + j) % KK] * i) / (i + j); };
    for (let k = 0; k < KK; k++) {
      const P0 = G[jS][k]; let H = ok[k] ? HH[k] : null;
      if (H) hits++; else { const Lf = Lfill(k); H = Lf > 0 ? add(P0, mul(AXES[a0], Lf)) : G[Math.max(0, Math.round(EXT / ((yTop + EXT - yBot) / 48)))][k]; }
      const L = len(sub(H, P0)); lens.push(L);
      const dir = L > 1e-9 ? mul(sub(H, P0), 1 / L) : mul(dl, -1); dirs.push(dir);
      for (let j = 0; j <= jS; j++) { const s = (jS - j) / jS; G[j][k] = add(P0, mul(dir, L * s + (j === 0 ? SINK : 0))); }
    }
    // the fillet: each column's last RF flares out along the surface's own normal there (its row's tangent x its column)
    const flare = [], fN = [];
    for (let j = 0; j <= jS; j++) { const row = [];
      for (let k = 0; k < KK; k++) { const tk = sub(G[j][(k + 1) % KK], G[j][(k + KK - 1) % KK]), tc = sub(G[Math.max(0, j - 1)][k], G[Math.min(jS, j + 1)][k]);
        let nn = nrm(crs(tk, tc)); if (dot(nn, sub(G[j][k], refOf(G[j][k]))) < 0) nn = mul(nn, -1);
        if (j === 0) fN.push(nn);
        const dTop = lens[k] * j / jS, e = dTop < RF ? RF - Math.sqrt(Math.max(0, RF * RF - (RF - dTop) * (RF - dTop))) : 0;
        row.push(mul(nn, e)); }
      flare.push(row); }
    for (let j = 0; j <= jS; j++) for (let k = 0; k < KK; k++) G[j][k] = add(G[j][k], flare[j][k]);
    const feet = G[0].map((p, k) => sub(p, mul(dirs[k], SINK)));      // (the flare's foot, on the skin)
    return { columns: KK, hits, reach: Math.max(...lens), jS, feet, dirs, fN, axis: a0, wall: G.slice(0, jS + 1).map(r => r.slice()) };
  };
  const legPt = p => Ay(hOf(p));                  // (the leg's line beside a point)
  if (F.skin) {
    const c0 = Ctr[Math.min(J - 1, jS + 4)];
    const fit = trimToSkin(Pg, KS, p => add(c0, mul(sF, dot(sub(p, c0), sF))));
    rootFit = { columns: fit.columns, hits: fit.hits, reach: fit.reach, jS, axis: fit.axis }; axisUsed = fit.axis;
    rootFit._f = fit;
  }
  // THE WILGA'S LEG TUBE, FITTED WITH IT (the user: "the darker gray part in front ... would need to follow"): in the trailing
  // shape the round tube is the leading edge - drawn here, on the boot's own rows (round in the same slice planes, its
  // radius the slab's, the slab's nose 1.5 mm inside it) from the fitting down to the leg's foot, and trimmed and filleted
  // on the skin by the same rule, into the leg's own paint (F.det.steel)
  let TG = null; const KT = 24;
  if (STYLE === 2 && F.det && F.det.steel && F.skin) {   // (only with the fitted root: the plain root keeps legLever's own tube, as before)
    const hEnd = hOf(F.leg ? F.leg.b : F.piv); TG = [];
    for (let j = 0; j < J && sta[j].y >= hEnd && sta[j].sh === 0; j++) {
      const A = Ay(sta[j].y); TG.push(Array.from({ length: KT }, (_, m) => { const q = 2 * Math.PI * m / KT; return add(A, add(mul(FW, tubeR * Math.cos(q)), mul(LT, tubeR * Math.sin(q)))); }));
    }
    { const A = Ay(hEnd); TG.push(Array.from({ length: KT }, (_, m) => { const q = 2 * Math.PI * m / KT; return add(A, add(mul(FW, tubeR * Math.cos(q)), mul(LT, tubeR * Math.sin(q)))); })); }
    if (F.skin && TG.length > jS + 1) { const tf = trimToSkin(TG, KT, legPt, axisUsed >= 0 ? axisUsed : null, 0.003); tubeFit = { columns: KT, hits: tf.hits, _f: tf }; }   // (no fillet of its own: the slab's covers the junction - the tube's stood through the slab's thin sides)
  }
  const d = sF;                                   // (the floor looks down the leg; the root's cap up it)
  // each point's outward normal (from the grid; the toe's point looks down the leg)
  const Ng = Pg.map((row, j) => row.map((p, k) => {
    if (j === J - 1) return d;
    const tk = sub(row[(k + 1) % KS], row[(k + KS - 1) % KS]), tj = sub(Pg[Math.min(J - 1, j + 1)][k], Pg[Math.max(0, j - 1)][k]);
    let nn = crs(tk, tj); const l = len(nn); if (l < 1e-12) return nrm(sub(p, Ctr[j])); nn = mul(nn, 1 / l);
    return dot(nn, sub(p, Ctr[j])) < 0 ? mul(nn, -1) : nn; }));
  // THE CUTS (the user, 9 Nov: "do the little proper cuts so the wheel articulation can move freely without hitting the
  // fairing"): F.clear(p) is the clearance to everything that moves - the arm, its horn and bosses, the strut's rod and
  // cylinder, the pivot, the tyre - swept over the whole stroke (legLever's leverClear), less a margin. The shell keeps
  // only where it is >= 0; each cut edge is found ON that contour (bisection along the grid's edge), so the opening is
  // the swept shape's own outline, and a 2.5 mm lip turns in round each opening (its own vertices: the skin's shading
  // stays smooth to the edge). The fairing's material is two-sided (the livery's sections), so an opening shows the
  // shell's inside - an inner skin 2.5 mm under the outer z-fought through it, measured
  const TH = 0.0025, clear = F.clear || null;
  const Dg = Pg.map(row => row.map(p => (clear ? clear(p) : 1)));
  const cut = clear && Dg.some(row => row.some(v => v < 0));
  const Qg = Pg.map((row, j) => row.map((p, k) => sub(p, mul(Ng[j][k], TH))));
  const io = new Map(), xc = new Map();
  const vO = (j, k) => { const key = j * KS + k; if (!io.has(key)) io.set(key, bag.v(Pg[j][k])); return io.get(key); };
  const xing = (A, Bq) => {               // the cut on the edge A-B (one side kept, the other not): outer and inner points
    const kA = A[0] * KS + A[1], kB = Bq[0] * KS + Bq[1], key = kA < kB ? kA + ':' + kB : kB + ':' + kA;
    if (xc.has(key)) return xc.get(key);
    const pA = Pg[A[0]][A[1]], pB = Pg[Bq[0]][Bq[1]], dA = Dg[A[0]][A[1]];
    let lo = 0, hi = 1;                    // t from A to B; the sign at A is dA's
    for (let it = 0; it < 7; it++) { const m = 0.5 * (lo + hi), v = clear(lerp3(pA, pB, m)); if ((v >= 0) === (dA >= 0)) lo = m; else hi = m; }
    const t = 0.5 * (lo + hi), r = { o: bag.v(lerp3(pA, pB, t)), q: lerp3(Qg[A[0]][A[1]], Qg[Bq[0]][Bq[1]], t), p: lerp3(pA, pB, t) };
    xc.set(key, r); return r;
  };
  const P3 = g => Pg[g[0]][g[1]];
  const triOut = (a, b, c, pa, pb, pc, nOut) => { const nn = crs(sub(pb, pa), sub(pc, pa)); if (dot(nn, nOut) >= 0) bag.tri(a, b, c); else bag.tri(a, c, b); };
  const face = tri => {                   // one grid triangle, clipped to the kept side
    const dv = tri.map(g => Dg[g[0]][g[1]]), nOut = nrm(add(add(Ng[tri[0][0]][tri[0][1]], Ng[tri[1][0]][tri[1][1]]), Ng[tri[2][0]][tri[2][1]]));
    if (!cut || dv.every(v => v >= 0)) {
      const o = tri.map(g => vO(g[0], g[1])), p = tri.map(P3);
      triOut(o[0], o[1], o[2], p[0], p[1], p[2], nOut);
      return;
    }
    if (dv.every(v => v < 0)) return;
    const poly = [], xs = [];
    for (let e = 0; e < 3; e++) {
      const A = tri[e], Bq = tri[(e + 1) % 3], dA = dv[e], dB = dv[(e + 1) % 3];
      if (dA >= 0) poly.push({ o: vO(A[0], A[1]), p: P3(A) });
      if ((dA >= 0) !== (dB >= 0)) { const x = xing(A, Bq); poly.push(x); xs.push(x); }
    }
    for (let m = 1; m + 1 < poly.length; m++)
      triOut(poly[0].o, poly[m].o, poly[m + 1].o, poly[0].p, poly[m].p, poly[m + 1].p, nOut);
    if (xs.length === 2) {                // the lip: from the skin 2.5 mm in, facing into the opening
      const [x1, x2] = xs, cen = mul(poly.reduce((acc, q) => add(acc, q.p), [0, 0, 0]), 1 / poly.length);
      const mid = lerp3(x1.p, x2.p, 0.5), nq = crs(sub(x2.p, x1.p), mul(nOut, -1));
      const LB = (F.det && F.det.dark) || bag;   // (the lip is the cut's RUBBER TRIM: the dark bag)
      const a1 = LB.v(x1.p), a2 = LB.v(x2.p), b1 = LB.v(x1.q), b2 = LB.v(x2.q);
      if (dot(nq, sub(mid, cen)) >= 0) LB.quad(a1, a2, b2, b1); else LB.quad(a2, a1, b1, b2);
    }
  };
  for (let j = 0; j + 1 < J; j++) for (let k = 0; k < KS; k++) {
    const k2 = (k + 1) % KS;
    face([[j, k], [j, k2], [j + 1, k2]]); face([[j, k], [j + 1, k2], [j + 1, k]]);
  }
  // the root closes against the fitting (a fan, never cut: nothing moves up there)
  if (!rootFit) { const c0p = Ctr[0], cR = bag.v(c0p);
    for (let k = 0; k < KS; k++) { const k2 = (k + 1) % KS; triOut(cR, vO(0, k2), vO(0, k), c0p, Pg[0][k2], Pg[0][k], mul(d, -1)); } }
  if (TG) {                                       // the tube's skin, outward, and its foot closed
    const ST = F.det.steel, ids = TG.map(row => row.map(p => ST.v(p)));
    for (let j = 0; j + 1 < TG.length; j++) for (let m = 0; m < KT; m++) { const m2 = (m + 1) % KT, a = TG[j][m], b = TG[j][m2], c = TG[j + 1][m2];
      const nn = crs(sub(b, a), sub(c, a)); if (dot(nn, sub(a, legPt(a))) >= 0) ST.quad(ids[j][m], ids[j][m2], ids[j + 1][m2], ids[j + 1][m]); else ST.quad(ids[j][m2], ids[j][m], ids[j + 1][m], ids[j + 1][m2]); }
    const last = TG[TG.length - 1], cc = mul(last.reduce((acc, p) => add(acc, p), [0, 0, 0]), 1 / KT), ic = ST.v(cc);
    for (let m = 0; m < KT; m++) { const m2 = (m + 1) % KT, nn = crs(sub(last[m], cc), sub(last[m2], cc)); if (dot(nn, sF) >= 0) ST.tri(ic, ids[TG.length - 1][m], ids[TG.length - 1][m2]); else ST.tri(ic, ids[TG.length - 1][m2], ids[TG.length - 1][m]); }
  }
  // THE JOINT (the user: "the joint now has some clipping ... not really smooth"; "a rivet structure ... like you've done
  // before"), THE PYLONS' WAY (_cage_eng pylonHug's strip): per column a quadratic Bezier from the wall JW up the column,
  // over the foot, to the skin JW outside it - that point found by ITS OWN ray along the trim's axis, so it lies on the
  // skin whatever the skin's curvature - its middle a 2.5 mm bead; round the slab's sides and the front half of the tube
  // in the trailing shape; in the gear's alloy, a rivet every 3.5 cm along its outer half. lvJoint 1 (2: fitted with no strip; 0, the default: no fitted root at all)
  if (rootFit && F.det && F.joint !== false) {
    const fB = rootFit._f, cols = [], JW = 0.018, NJ = 5, AL = F.det.alloy, ax = AXES[fB.axis];
    if (TG && tubeFit) { for (let k = 0; k <= 12; k++) cols.push([fB, k]); for (let m = KT / 4; m >= -KT / 4; m--) cols.push([tubeFit._f, (m + KT) % KT]); for (let k = 23; k < KS; k++) cols.push([fB, k]); }
    else for (let k = 0; k < KS; k++) cols.push([fB, k]);
    const rows = [], outer = [], Q = [];
    for (const [fit, k] of cols) {
      const foot = fit.feet[k], d0 = fit.dirs[k], nO = fit.fN[k];
      // the wall point JW up the column (walking the trimmed column's rows from the foot)
      let W = fit.wall[Math.min(fit.jS, 2)][k]; { let acc = 0; for (let j = 0; j < fit.jS; j++) { const a2 = fit.wall[j][k], b2 = fit.wall[j + 1][k], l = len(sub(b2, a2)); if (acc + l >= JW) { W = lerp3(a2, b2, (JW - acc) / l); break; } acc += l; } }
      // (the skin's own normal at the foot from three short rays along the axis - a ray from foot + nO JW grazed a steep
      // side and stood the strip off it as a lid; the strip runs out along the skin's tangent, then is snapped onto it)
      const e1 = nrm(Math.abs(ax[1]) < 0.9 ? crs(ax, [0, 1, 0]) : crs(ax, [1, 0, 0])), e2 = crs(ax, e1), E = 0.012;
      const sk = q => { const h = F.skin(add(q, mul(ax, -0.05)), ax, 0.1); return h ? h.p : null; };
      const h0 = sk(foot), h1 = sk(add(foot, mul(e1, E))), h2 = sk(add(foot, mul(e2, E)));
      let nS = h0 && h1 && h2 ? nrm(crs(sub(h1, h0), sub(h2, h0))) : nrm(mul(d0, -1));
      if (!isFinite(nS[0])) nS = nrm(mul(d0, -1));
      if (dot(nS, ax) > 0) nS = mul(nS, -1);
      let u = sub(nO, mul(nS, dot(nO, nS))); u = len(u) > 1e-6 ? nrm(u) : nO;
      Q.push({ foot, W, nS, u });
    }
    // (smoothed round the ring - the trim's columns, the slab's and the tube's, kink where they meet: two passes of
    // 1-2-1 on the normals and the outward directions, then each outer point snapped onto the skin)
    const NQ = Q.length, sm = key => { for (let pass = 0; pass < 3; pass++) { const o = Q.map(q => q[key]);
      for (let i = 0; i < NQ; i++) Q[i][key] = nrm(add(add(o[(i + NQ - 1) % NQ], o[(i + 1) % NQ]), mul(o[i], 2))); } };
    sm('nS'); sm('u');
    for (const q of Q) { const S0 = add(q.foot, mul(q.u, JW)), hS = F.skin(add(S0, mul(q.nS, 0.02)), mul(q.nS, -1), 0.05); q.Sx = hS && len(sub(hS.p, S0)) < 0.015 ? hS.p : S0; }
    for (let pass = 0; pass < 2; pass++) { const o = Q.map(q => q.Sx); for (let i = 0; i < NQ; i++) Q[i].Sx = mul(add(add(o[(i + NQ - 1) % NQ], o[(i + 1) % NQ]), mul(o[i], 2)), 0.25); }
    for (const { foot, W, nS, Sx } of Q) {
      const row = [];
      for (let j = 0; j <= NJ; j++) { const t = j / NJ, m = 1 - t, lift = 0.0025 * 4 * t * m;
        row.push([m * m * W[0] + 2 * t * m * foot[0] + t * t * Sx[0] + nS[0] * lift, m * m * W[1] + 2 * t * m * foot[1] + t * t * Sx[1] + nS[1] * lift, m * m * W[2] + 2 * t * m * foot[2] + t * t * Sx[2] + nS[2] * lift]); }
      rows.push(row); outer.push({ p: lerp3(row[3], row[4], 0.5), n: nS });
    }
    const ids = rows.map(r => r.map(p => AL.v(p))), NC = rows.length;
    for (let i = 0; i < NC; i++) { const i2 = (i + 1) % NC;
      for (let j = 0; j < NJ; j++) { const a2 = rows[i][j], b2 = rows[i2][j], c2 = rows[i2][j + 1], nn = crs(sub(b2, a2), sub(c2, a2));
        if (dot(nn, outer[i].n) >= 0) AL.quad(ids[i][j], ids[i2][j], ids[i2][j + 1], ids[i][j + 1]); else AL.quad(ids[i][j + 1], ids[i2][j + 1], ids[i2][j], ids[i][j]); } }
    // the rivets, by arc length along the strip's outer half
    let acc = 0.0175, nR = 0;
    for (let i = 0; i < NC; i++) { const A = outer[i], B = outer[(i + 1) % NC], L = len(sub(B.p, A.p));
      while (acc <= L) { const f = acc / Math.max(1e-9, L), p = lerp3(A.p, B.p, f), nn = nrm(lerp3(A.n, B.n, f));
        revolve(AL, add(p, mul(nn, -0.0004)), nn, [[0.0026, 0], [0.0024, 0.0006], [0.0016, 0.0011], [0.0005, 0.0013]], 6, true); nR++; acc += 0.035; }
      acc -= L; }
    rootFit.joint = NC; rootFit.rivets = nR;
  }
  if (rootFit) delete rootFit._f;
  if (tubeFit) delete tubeFit._f;
  // THE DETAILING (the user: "details on bolts and seams ... a proper professional 3D model"; the Wilga's own fairing,
  // IMG_5504 / 5527: a screw line down its side, a joint at the root): SEAMS - 1.5 mm dark ribbons 0.4 mm proud of the
  // skin - down each side at the section's thickest point, round the root joint 7 cm under the fitting and round the
  // lower service panel's joint 10 cm above the floor; SCREWS - domed heads 8.4 mm across along each seam (7 cm / 6 cm
  // pitch); nothing on or within 10 mm of a cut
  let nScrew = 0;
  if (F.det) {
    const DK = F.det.dark, AL = F.det.alloy || F.det.dark;
    const free = p => !clear || clear(p) > 0.010;
    const ribbon = pl => { for (let i = 0; i + 1 < pl.length; i++) { const A = pl[i], B = pl[i + 1]; if (!free(A.p) || !free(B.p)) continue;
        const tg = nrm(sub(B.p, A.p)), bA = nrm(crs(tg, A.n)), bB = nrm(crs(tg, B.n)), lA = add(A.p, mul(A.n, 0.0004)), lB = add(B.p, mul(B.n, 0.0004));
        const pa1 = add(lA, mul(bA, 0.00075)), pa2 = add(lA, mul(bA, -0.00075)), pb1 = add(lB, mul(bB, 0.00075)), pb2 = add(lB, mul(bB, -0.00075));
        const a1 = DK.v(pa1), a2 = DK.v(pa2), b1 = DK.v(pb1), b2 = DK.v(pb2);
        if (dot(crs(sub(pb1, pa1), sub(pb2, pa1)), A.n) >= 0) DK.quad(a1, b1, b2, a2); else DK.quad(a1, a2, b2, b1); } };
    const screws = (pl, pitch) => { let acc = pitch * 0.5;
      for (let i = 0; i + 1 < pl.length; i++) { const A = pl[i], B = pl[i + 1], L = len(sub(B.p, A.p));
        while (acc <= L) { const f = acc / Math.max(1e-9, L), p = lerp3(A.p, B.p, f), nn = nrm(lerp3(A.n, B.n, f));
          if (free(p)) { revolve(AL, add(p, mul(nn, -0.0003)), nn, [[0.0042, 0], [0.0040, 0.0008], [0.0028, 0.0015], [0.0008, 0.0018]], 8, true); nScrew++; }
          acc += pitch; }
        acc -= L; } };
    const jm = 24, kSide = sg => { let bk = -1, bd = Infinity;
      for (let k = 0; k < KS; k++) { const r = sub(Pg[jm][k], Ctr[jm]), du = dot(r, FW), dv = dot(r, LT); if (Math.sign(dv) !== sg) continue; if (Math.abs(du) < bd) { bd = Math.abs(du); bk = k; } }
      return bk; };
    const down = k => Pg.slice(3, 49).map((row, j) => ({ p: row[k], n: Ng[j + 3][k] }));
    const ring = j => { const r = Pg[j].map((p, k) => ({ p, n: Ng[j][k] })); r.push(r[0]); return r; };
    const jAt = y => Math.max(1, Math.min(47, Math.round((yTop - y) / ((yTop - yBot) / 48))));
    for (const sg of [1, -1]) { const k = kSide(sg); if (k >= 0) { ribbon(down(k)); screws(down(k), 0.07); } }
    const jRoot = rootFit ? Math.max(2, Math.min(rootFit.jS - 1, Math.round(0.12 / (rootFit.reach / rootFit.jS)))) : jAt(yTop - 0.10);
    for (const j of [jRoot, jAt(yBot + 0.10)]) { ribbon(ring(j)); screws(ring(j), 0.06); }
  }
  return { style: STYLE, tubeR, cut: !!cut, cuts: xc.size, screws: nScrew, chord: STYLE === 2 ? null : [lawC(0), lawC(1)], rootFit, tubeFit, tubeDrawn: !!TG };
}
// THE ARTICULATION'S SWEPT SPACE (WILGA-GEAR, the fairing's cuts): every moving part as capsules (a segment and a radius
// from its drawing's own sizes, a little generous) at 25 poses from full extension to full stroke - the arm turned about
// the pivot by the kinematics (GEAR_LEVER, the preview row's and the flight's rule), the strut's halves about their eyes -
// plus the pivot's boss and nut and the tyre (a disc on the axle). Returns p -> the clearance to the nearest, less `gap`
function leverClear(GL, F) {
  const L = GL.gearLeverInit({ piv: F.piv, ax: F.ax, w: F.w, axle: F.axle, horn: F.horn, top: F.top }), ax = nrm(F.ax);
  // per PART, its capsules at every pose (its sweep is their plain union; the strut's rod and cylinder are one part -
  // coaxial, a smooth blend between them would shave the whole strut's length); the parts are blended below
  const parts = { arm: [], horn: [], lugs: [], boss: [], strut: [], strutC: [], pivot: [] }, discs = [];
  const app = (T, x) => [T[0] * x[0] + T[1] * x[1] + T[2] * x[2] + T[3], T[4] * x[0] + T[5] * x[1] + T[6] * x[2] + T[7], T[8] * x[0] + T[9] * x[1] + T[10] * x[2] + T[11]];
  for (let i = 0; i <= 24; i++) {
    const q = GL.gearLeverAt(L, F.comp * i / 24), pa = add(F.piv, ax);
    const T = GL.gearNodeFrame([F.piv, F.axle, pa], [F.piv, q.axle, pa]), tf = x => app(T, x);
    parts.arm.push([tf(F.pOut), tf(F.axleIn), 0.036]);                                   // the arm
    parts.horn.push([tf(F.hBase), q.horn, 0.024]);                                       // its horn
    parts.lugs.push([off(q.horn, ax, -0.042), off(q.horn, ax, 0.042), 0.030]);            // the horn's lugs (r 24 mm) and pin
    parts.boss.push([tf(off(F.axleIn, ax, -0.026)), tf(off(F.axleIn, ax, 0.026)), 0.046]);  // the axle's boss
    const rd = nrm(sub(F.top, q.horn));
    parts.strut.push([q.horn, off(q.horn, rd, F.rodL), 0.024]);                          // the rod
    parts.strutC.push([off(F.top, rd, -0.020), off(F.top, rd, -(F.cylL + 0.062)), 0.032]);  // the cylinder and its gland
    discs.push(tf(F.axle));
  }
  parts.pivot.push([off(F.piv, ax, -F.w - 0.012), off(F.piv, ax, F.w + 0.034), 0.052]); // the pivot: the arm's boss, the tube, the nut
  const segD = (p, a, b) => { const ab = sub(b, a), t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / Math.max(1e-12, dot(ab, ab)))); return len(sub(p, add(a, mul(ab, t)))); };
  // the parts are blended by a SMOOTH minimum (the polynomial one, 50 mm): where two parts' sweeps meet, the cut's outline
  // is one rounded line, never tighter than their plain union. (Folded over every pose's capsule it would not be: each
  // near-equal term shaves up to K/4 more - measured, it ate the boot's flank round the strut's cylinder)
  parts.strut.push(...parts.strutC); delete parts.strutC;                                  // (the rod's 25, then the cylinder's 25)
  const Rw = F.R + 0.010, Hw = 0.50 * F.R + 0.010, gap = F.gap || 0.008, K = 0.050, list = Object.values(parts);
  const smin = (a, b) => { const h = Math.max(K - Math.abs(a - b), 0) / K; return Math.min(a, b) - h * h * K * 0.25; };
  // THE FIELD'S HOT PATH, in plain arithmetic over flat arrays (the vector helpers allocate an array a call: the field ran
  // ~0.2 ms a point and the boot took 0.9 s a leg, measured): per part its capsules [a, b, r, the bounding sphere's centre
  // and radius] and its box; the wheel's discs; a part whose box is further than the field already is (plus the blend)
  // is skipped, and so is a capsule whose sphere is
  const packs = list.map(caps => { const A = new Float64Array(caps.length * 11), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    caps.forEach(([a, b, r], i) => { const o = i * 11; A[o] = a[0]; A[o + 1] = a[1]; A[o + 2] = a[2]; A[o + 3] = b[0]; A[o + 4] = b[1]; A[o + 5] = b[2]; A[o + 6] = r;
      A[o + 7] = 0.5 * (a[0] + b[0]); A[o + 8] = 0.5 * (a[1] + b[1]); A[o + 9] = 0.5 * (a[2] + b[2]); A[o + 10] = 0.5 * Math.sqrt((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 + (b[2] - a[2]) ** 2) + r;
      for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], a[k] - r, b[k] - r); hi[k] = Math.max(hi[k], a[k] + r, b[k] + r); } });
    // the SCALLOP between neighbouring poses: half the largest end movement h against the radius r - the union of sampled
    // capsules can read the swept field high by r - sqrt(r^2 - h^2), and leaves GAPS where h >= r (the rod and the horn's
    // lugs at a 4-pose step, measured: 1.4 mm left at full stroke on some placements)
    const scal = step => { let w = 0; for (let i = 0; i + step < caps.length; i += step) { if (caps.length === 50 && i < 25 && i + step >= 25) continue;
        const [a1, b1, r] = caps[i], [a2, b2] = caps[i + step], h = 0.5 * Math.max(len(sub(a2, a1)), len(sub(b2, b1)));
        w = Math.max(w, h >= r ? Infinity : r - Math.sqrt(r * r - h * h)); } return w; };
    return { A, n: caps.length, lo, hi, sFull: scal(1), sCoarse: scal(4) }; });
  // a part whose coarse scallop is deep (or open) is always worked in full; the coarse pass's threshold is the deepest left;
  // the full pass's own scallop goes on the clearance
  for (const P of packs) P.step4 = P.n > 2 && P.sCoarse <= 0.012;
  const thrCoarse = 0.003 + Math.max(0, ...packs.filter(P => P.step4).map(P => P.sCoarse));
  const gapAll = gap + Math.max(0, ...packs.map(P => isFinite(P.sFull) ? P.sFull : 0.006));
  const Dc = new Float64Array(discs.length * 3), wR = Math.sqrt(Rw * Rw + Hw * Hw), wlo = [Infinity, Infinity, Infinity], whi = [-Infinity, -Infinity, -Infinity];
  discs.forEach((c, i) => { for (let k = 0; k < 3; k++) { Dc[i * 3 + k] = c[k]; wlo[k] = Math.min(wlo[k], c[k] - wR); whi[k] = Math.max(whi[k], c[k] + wR); } });
  const ax0 = ax[0], ax1 = ax[1], ax2 = ax[2];
  const bxD = (lo, hi, x, y, z) => { const dx = Math.max(lo[0] - x, 0, x - hi[0]), dy = Math.max(lo[1] - y, 0, y - hi[1]), dz = Math.max(lo[2] - z, 0, z - hi[2]); return Math.sqrt(dx * dx + dy * dy + dz * dz); };
  // (a COARSE PASS first - every fourth pose, 7 of 25: it can only read the field high, by at most the scallop between its
  // poses, under 15 mm on these parts; where it reads more than 18 mm the point cannot be cut and its value is enough - the
  // cut's own edges, near zero, are always worked on all 25, whose own scallop is under 1 mm)
  const ulo = [Math.min(wlo[0], ...packs.map(P => P.lo[0])), Math.min(wlo[1], ...packs.map(P => P.lo[1])), Math.min(wlo[2], ...packs.map(P => P.lo[2]))];
  const uhi = [Math.max(whi[0], ...packs.map(P => P.hi[0])), Math.max(whi[1], ...packs.map(P => P.hi[1])), Math.max(whi[2], ...packs.map(P => P.hi[2]))];
  const field = (x, y, z, step) => {
    const far = bxD(ulo, uhi, x, y, z); if (far > 0.05) return far - gapAll;   // (far from everything that moves: a lower bound is enough)
    let m = Infinity;
    for (let pi = 0; pi < packs.length; pi++) { const P = packs[pi]; if (bxD(P.lo, P.hi, x, y, z) > m + K) continue;
      const A = P.A, st = P.step4 ? step : 1; let pm = Infinity;
      for (let j = 0; j < P.n; j += st) { const o = j * 11;
        const cx = x - A[o + 7], cy = y - A[o + 8], cz = z - A[o + 9]; if (Math.sqrt(cx * cx + cy * cy + cz * cz) - A[o + 10] >= pm) continue;
        const ex = A[o + 3] - A[o], ey = A[o + 4] - A[o + 1], ez = A[o + 5] - A[o + 2], px = x - A[o], py = y - A[o + 1], pz = z - A[o + 2];
        const ee = ex * ex + ey * ey + ez * ez, t = ee > 1e-12 ? Math.max(0, Math.min(1, (px * ex + py * ey + pz * ez) / ee)) : 0;
        const qx = px - ex * t, qy = py - ey * t, qz = pz - ez * t, v = Math.sqrt(qx * qx + qy * qy + qz * qz) - A[o + 6];
        if (v < pm) pm = v; }
      m = smin(m, pm); }
    if (bxD(wlo, whi, x, y, z) <= m + K) {
      let wm = Infinity;
      for (let j = 0; j < discs.length; j += step) { const vx = x - Dc[j * 3], vy = y - Dc[j * 3 + 1], vz = z - Dc[j * 3 + 2], ya = vx * ax0 + vy * ax1 + vz * ax2;
        const rx = vx - ax0 * ya, ry = vy - ax1 * ya, rz = vz - ax2 * ya, dx = Math.sqrt(rx * rx + ry * ry + rz * rz) - Rw, dy = Math.abs(ya) - Hw;
        const ox = dx > 0 ? dx : 0, oy = dy > 0 ? dy : 0, sd = Math.min(Math.max(dx, dy), 0) + Math.sqrt(ox * ox + oy * oy); if (sd < wm) wm = sd; }
      m = smin(m, wm);
    }
    return m - gapAll;
  };
  return p => { const c = field(p[0], p[1], p[2], 4); return c > thrCoarse ? c : field(p[0], p[1], p[2], 1); };
}
function legLever(bags, AF, P, st, sgn) {
  const GL = (typeof GEAR_LEVER !== 'undefined') ? GEAR_LEVER : (typeof window !== 'undefined' ? window.GEAR_LEVER : null);
  const R0 = leverRowsOf(P), half = st.x, drop = st.drop;
  const reach = P.lvReach != null ? +P.lvReach : 0.45, rootAng = (P.lvRootAng != null ? +P.lvRootAng : 80) * D2R;
  // frame <-> cage (the core's frame: x aft, y up, q outboard; the cage: x lateral, y up, z forward)
  const toCage = (o, v) => [o[0] + sgn * v[2], o[1] + v[1], o[2] - v[0]];
  const toFrame = d => [-d[2], d[1], sgn * d[0]];
  const axle = [sgn * half, AF.keelAt(st.z) - drop, st.z + reach + (st.axZ || 0)];
  // the pivot first (the rows alone), then the leg's direction from it to its fitting on the body, then the strut's
  // upper eye up that leg (the frame rebuilds the same from the join's measured points)
  const g0 = GL ? GL.gearLeverRef(R0) : null;
  const piv = toCage(axle, g0 ? g0.piv : [-0.188, 0.353, -0.268]);
  const F = fitOn(AF, st, st.z, sgn * rootAng, 0);
  const root = off(F.p, F.n, 0.012);
  const legDir = toFrame(nrm(sub(root, piv)));
  // THE STRUT'S UPPER MOUNT, a share of the leg from the pivot to the fitting (lvTop - the user: "how far on the leg does the
  // shock mount"; default 0.72, "definitely V2": the photographs' long strut, IMG_5504 / 5527 - the gaiter at the fairing's
  // foot, the cylinder up inside it, the upper pin near its top; ~0.13 is the derived short strut, v1). The frame, the
  // strut's design (its stroke, charge and orifice), the fairing and its cuts all follow the drawn points
  R0.top = Math.max(0.05, Math.min(0.90, P.lvTop != null && isFinite(+P.lvTop) ? +P.lvTop : 0.72)) * len(sub(root, piv));
  const g = GL ? GL.gearLeverRef(R0, legDir) : g0;
  const horn = toCage(axle, g.horn), top = toCage(axle, g.top), w = g.w;
  const ax = [sgn, 0, 0];                                   // the pivot's axis, outboard
  const hubIn = st.R * 0.40 + 0.020, axleIn = [axle[0] - sgn * hubIn, axle[1], axle[2]];
  const LB = bags.lever || { arm: bags, cyl: bags, rod: bags };
  // ---- THE FIXED LEG: its fitting, the faired strut (the Wilga's red tube with its white trailing fairing - one
  // streamlined section here), the rear brace, the pivot's lateral cylinder and the strut's bracket
  padOn(bags, AF, st, st.z, sgn * rootAng, 0.17, 0.13, { thick: 0.009 }, 0);
  const pivTop = off(piv, nrm(sub(root, piv)), 0.040);
  const chord = +P.lvLegW || 0.090, thick = chord * 0.46;
  // the leg fairing's shape (lvBoot): the Wilga's trailing fairing makes the leg a ROUND tube, its leading edge - drawn
  // after the fairing, which sizes it
  // (the row's order is the user's: 0 trailing - the default -, 1 tapered, 2 flared; the generator's own codes are 0
  // tapered, 1 flared, 2 trailing)
  const bootStyle = st.legFair ? [2, 0, 1][Math.max(0, Math.min(2, Math.round(+P.lvBoot || 0)))] : 0;
  if (bootStyle !== 2) sweep(bags.steel, resample([root, pivTop], 12), t => secTear(chord * (1 - 0.22 * t), thick * (1 - 0.15 * t)), true, [0, 0, 1]);
  // the rear brace: from the leg's upper third back to the body a third of a metre aft of the fitting (drawn; the frame's
  // leg carries the same aft anchor in its members)
  const bA = lerp3(root, piv, 0.36), Fb = fitOn(AF, st, st.z - 0.34, sgn * rootAng, 0);
  tube(bags.steel, bA, off(Fb.p, Fb.n, 0.010), 0.011, 10);
  padOn(bags, AF, st, st.z - 0.34, sgn * rootAng, 0.08, 0.06, { thick: 0.006 }, 0);
  revolve(bags.steel, off(piv, ax, -w - 0.010), ax, [[0.036, 0], [0.040, 0.008], [0.040, 2 * w + 0.012], [0.036, 2 * w + 0.020]], 18, true);
  revolve(bags.dark, off(piv, ax, w + 0.010), ax, [[0.022, 0], [0.022, 0.012]], 12, true);   // the spindle's retaining nut
  const legU = nrm(sub(root, piv));
  lug(bags.alloy, off(top, ax, -0.022), ax, mul(legU, -1), 0.024, 0.010, 0.045);
  lug(bags.alloy, off(top, ax, 0.022), ax, mul(legU, -1), 0.024, 0.010, 0.045);
  // ---- THE ARM (rides the pivot): a box-section forging from the pivot's outboard boss to the axle's boss inside the
  // wheel, the horn's lugs on it, the axle stub through the hub
  const pOut = off(piv, ax, w * 0.4);
  sweep(LB.arm.steel, resample([pOut, axleIn], 10), t => secBlade(0.062 - 0.012 * t, 0.034), true, [0, 1, 0]);
  revolve(LB.arm.steel, off(axleIn, ax, -0.024), ax, [[0.040, 0], [0.044, 0.010], [0.044, 0.040], [0.040, 0.048]], 18, true);
  revolve(LB.arm.steel, off(piv, ax, -w + 0.004), ax, [[0.046, 0], [0.050, 0.008], [0.050, 2 * w - 0.016], [0.046, 2 * w - 0.008]], 18, true);
  const hBase = lerp3(pOut, axleIn, 0.88);
  sweep(LB.arm.steel, resample([hBase, horn], 4), () => secBlade(0.040, 0.026), true, ax);
  lug(LB.arm.alloy, off(horn, ax, -0.020), ax, nrm(sub(hBase, horn)), 0.020, 0.009, 0.030);
  lug(LB.arm.alloy, off(horn, ax, 0.020), ax, nrm(sub(hBase, horn)), 0.020, 0.009, 0.030);
  axleStub(LB.arm, axleIn, ax, hubIn);
  // ---- THE STRUT, in two halves that slide on each other: the cylinder hangs from the bracket's pin (U) and aims at
  // the horn; the polished rod rises from the horn's pin (H) into it under the rubber boot (the photographs: the boot
  // at the gland, the chrome down to the arm). At full stroke the rod still clears the cylinder's head
  const Lx = len(sub(horn, top)), dir = nrm(sub(horn, top)), Rc = 0.030, cylL = 0.50 * Lx, rodL = Lx - cylL + 0.035;
  revolve(LB.cyl.alloy, top, dir, [[0.016, -0.014], [0.020, 0], [Rc, 0.030], [Rc, cylL - 0.012], [Rc * 0.86, cylL]], 20, true);
  revolve(LB.cyl.dark, off(top, dir, cylL - 0.004), dir,
          [[Rc * 0.70, 0], [Rc * 0.92, 0.010], [Rc * 0.74, 0.020], [Rc * 0.92, 0.030], [Rc * 0.74, 0.040], [Rc * 0.92, 0.050], [Rc * 0.70, 0.060]], 18, true);
  const rdir = mul(dir, -1);
  revolve(LB.rod.chrome, horn, rdir, [[0.015, -0.012], [0.018, 0], [0.0225, 0.020], [0.0225, rodL]], 16, true);
  for (const [b, p] of [[bags, top], [LB.arm, horn]]) bolt(b.dark, off(p, ax, -0.034), ax, 0.007, 0.068);
  // the leg's boot fairing: the leg-fairing row, cut round the articulation's swept space
  // (the trailing link wears no wheel fairing - the gear layer zeroes st.fair - so the leg-fairing row is its only one)
  const clearIn = { piv, ax, w, axle, horn, top, comp: g.comp, pOut, axleIn, hBase, rodL, cylL, R: st.R };
  const clear = (st.legFair && GL) ? leverClear(GL, clearIn) : null;
  const boot = st.legFair ? leverBoot(bags.fair, { root, piv, ax, w, axle, horn, top, comp: g.comp, leg: { a: root, b: pivTop, chord, thick }, clear, clearKey: clear ? clearIn : null, style: bootStyle, det: { dark: bags.dark, alloy: bags.alloy, steel: bags.steel },
    // (lvJoint - the root: 0 plain, the default; 1 fitted to the body with the riveted strip; 2 fitted, no strip. The user,
    // 10 Nov: the fitted root glitches where its rays cross a window's or a seam's cut - an option, "when it works, why not")
    joint: Math.round(+P.lvJoint || 0) === 1,
    skin: st.leverSkin && Math.round(+P.lvJoint || 0) >= 1 ? st.leverSkin.cast : null, skinKey: st.leverSkin ? st.leverSkin.key : '', rootN: F.n }) : null;
  if (bootStyle === 2 && !(boot && boot.tubeDrawn)) sweep(bags.steel, resample([off(root, nrm(sub(root, piv)), 0.03), pivTop], 12), () => secRound(boot && boot.tubeR || thick / 2, 20), true, [0, 0, 1]);
  return { axle, axis: [sgn, 0, 0], root: F.p, travel: [0, 1, 0], tip: axle,
           lever: { piv, ax, w, axle, horn, top, root, axleIn, rows: R0, boot } };
}

function legTailwheel(bags, AF, P, st) {
  // the station owns the wheel radius, as it does for every other leg —
  // a second `twR` alongside it was two names for one thing
  // ...and it takes its mount the way the other three families do (2026-09-05):
  // this was the one leg still asking the fuselage contract directly, so a
  // tailpost with no skin on it got the spring bolted to a doubler spread over
  // nothing while every other leg on the same aeroplane had a lug.
  const F = fitOn(AF, st, st.z, 0);
  const root = off(F.p, F.n, 0.008 + P.twSpringT * 0.5);
  const tipZ = st.z - P.twSpringLen;
  // G474 (item 130): on an inclined rod the mount rose with the tube; the
  // spring drops by that rise as well, so the wheel stays on the design
  // ground line (the mount says how much - see _cage_gear.js rodMount)
  const rise = st.rodRise || (st.mount && st.mount.rise) || 0;
  // G3800: a mount may carry its own keel and its own line (a twin boom's: the boom's belly, off the centreline)
  const keelAt = (st.mount && st.mount.keelAt) || AF.keelAt, x0 = (st.mount && st.mount.x0) || 0;
  let tip = [x0, keelAt(st.z) - P.twSpringDrop - rise, tipZ];   // (let: the oleo style moves it under the strut)
  const ctrl = [x0, root[1] - P.twSpringDrop * 0.30,
                lerp3(root, tip, 0.55)[2]];
  const path = resample(bez(root, ctrl, tip, 12), 16);
  // PC6-TAILWHEEL (15 Nov, the user's own drawing over the render, the last word on it): the OLEO style (twStyle 1,
  // absent 0) is a TRAILING LINK -
  //   the CYLINDER (fixed, "spans the full height of the fuselage") clamped along the tail's aft face, its foot at the
  //     keel ~8 deg aft of its top; the steering COLLAR at its foot is the castor's top (the swivel);
  //   below the fuselage everything turns with the wheel (castorUnit, pc6): the PISTON down to just above the tyre, a
  //     crosshead over the tyre; the "V on its side": its top member a U clasping the collar out to a hinge AHEAD, its
  //     lower members two bands (one each side of the wheel) from that hinge straight to the axle, the crosshead's links
  //     pressing on them; the steering cables hook at the V's hinge; a little mudguard;
  //   the STABILISER (fixed, `twGuard` 0 drops it): two tubes from the belly ahead converging on a node low and forward,
  //     a link from that node aft to the piston's foot (on the swivel's axis, so the steering does not move it).
  // The wheel hangs `twLegDrop` below the collar (the contact: the keel less that drop less the radius); the collar sits
  // `twSpringDrop` below the keel. A skid keeps its leaf
  let pc6Rec = null;   // (PC6-OLEO: the strut's record for the flight: the join hands it to the frame as gear.twOleo)
  if (Math.round(+P.twStyle || 0) === 1 && st.steer !== 4) {
    const D = Math.max(0.03, +P.twPostD || 0.07), Lp = Math.max(0.10, +P.twPostLen || 0.28), RAKE = PC6_RAKE;
    const zS = (st.mount && st.mount.keelAt) ? F.p[2] : AF.z0 - D * 0.5 - 0.008;   // aft of the aft face by the clamps' base plate (a twin boom: its fitting)
    // (the face's top: the section's centre plus its half-height - AF.cyAt / heightAt - less a hand for the clamp)
    const kP = keelAt(zS + D * 0.5), zF = AF.z0 + 0.01;
    const roofF = (AF.cyAt && AF.heightAt && !(st.mount && st.mount.keelAt)) ? AF.cyAt(zF) + AF.heightAt(zF) : kP + Lp;
    const cylTop = [x0, Math.min(kP + Lp, roofF - D * 0.6), zS];
    const yT = Math.min(tip[1], kP - 0.01);                               // the collar: at the keel (or below it)
    tip = [x0, yT, zS - (cylTop[1] - yT) * Math.tan(RAKE)];               // the cylinder's foot, raked aft
    const ax = nrm(sub(tip, cylTop)), at = s => add(cylTop, mul(ax, s)), Lc = Math.hypot(...sub(tip, cylTop));
    // the cylinder, two clamp bands on the aft face (reaching the skin - a band that stops short floats: the user)
    sweep(bags.steel, resample([cylTop, tip], 6), () => secRound(D / 2, 20), true, [1, 0, 0]);
    revolve(bags.alloy, at(-D * 0.1), ax, [[D * 0.58, 0], [D * 0.58, D * 0.3]], 20, true);       // its cap
    const zFace = (st.mount && st.mount.keelAt) ? zS + D * 0.5 : AF.z0 + 0.006;
    // THE CLAMPS (two, the photograph's): each a split BAND round the cylinder, its pinch bolt through two ears aft;
    // two CHEEKS from the band forward to a BASE PLATE on the aft bulkhead, bolted through it (six bolts)
    const zBase = (st.mount && st.mount.keelAt) ? zS + D * 0.5 : AF.z0;
    for (const f of [0.18, 0.62]) {
      const c = at(Lc * f), rI = D / 2 + 0.0015, rO = D / 2 + 0.008, w = D * 0.9, tP = 0.006;
      revolve(bags.alloy, off(c, ax, -w / 2), ax, [[rI, 0], [rO, 0], [rO, w], [rI, w], [rI, 0]], 24, false);
      pcPlate(bags.alloy, bags.steel, [x0, c[1], zBase], [0, 0, -1], [0, 1, 0], D * 2.0, D * 2.8, tP, 6, 0.0045);
      const zA = zBase - tP, zB = c[2] - rO * 0.2, Lc2 = Math.max(0.01, zA - zB);
      for (const s of [-1, 1]) {
        pcPlate(bags.alloy, null, [x0 + s * (rO - 0.001), c[1], 0.5 * (zA + zB)], [s, 0, 0], [0, 0, 1], Lc2, w, 0.005, 0);
        bolt(bags.steel, [x0 + s * (rO + 0.006), c[1], c[2] + rO * 0.2], [-s, 0, 0], 0.004, 0.012);   // cheek to band
      }
      const eye = [x0, c[1], c[2] - rO - D * 0.16];                                                   // the pinch
      pcClevis(bags.alloy, bags.steel, eye, [1, 0, 0], [0, 0, -1], D * 0.16, 0.005, 0.003, D * 0.24);
    }
    // THE FLIGHT'S STRUT (PC6-OLEO, 61_gen_frame): the relaxed drop (the drawing: fully extended), the cylinder, the
    // stroke to the crosshead's stop, the static stroke at three quarters of it (the charge: the user's "with this
    // weight pushed on it, it would have to stand with its boom aft horizontal" - the drawn three-point pose the
    // relaxed drop came down from), the piston's bore, the masses (INFERRED: a 3 mm wall steel cylinder with its
    // clamps ~4 kg, the piston, fork, V and guard ~4 kg, the welded truss ~2 kg)
    {
      const Sx = pc6CompMax(P, st.R), RH = PC6_RHO, bill = [];
      pc6Rec = { rake: 8, hd: +P.twLegDrop, Lc, S: Sx, sSt: 0.74 * Sx, dPiston: D * 0.72, stab: +P.twGuard !== 0 ? 1 : 0, bill };
      // the fixed parts: the cylinder (a 4130 tube, its wall 4.5 % of its bore), its charge (the oil over the stroke and a
      // third more), the two clamps (a steel band, two alloy cheeks, an alloy base plate, the pinch lugs and six bolts)
      const tw = Math.max(0.003, 0.045 * D), Ap = Math.PI * 0.25 * (0.72 * D) * (0.72 * D);
      bill.push({ part: 'oleo cylinder', at: 'cyl', kg: pcTube(D, tw, Lc, RH.steel) + 0.15, usd: 0 });
      bill.push({ part: 'oleo charge (oil, gas valve, seals)', at: 'cyl', kg: Ap * Sx * 1.33 * RH.oil + 0.08, usd: 0 });
      const clampKg = 2 * (Math.PI * (D + 0.013) * 0.0065 * 0.9 * D * RH.steel            // the band
                          + 2 * pcBar(0.06, 0.9 * D, 0.005, RH.alloy)                      // two cheeks
                          + pcBar(2.0 * D, 2.8 * D, 0.006, RH.alloy) + 0.12);              // the base plate, lugs, bolts
      bill.push({ part: 'clamps and bulkhead plates (2)', at: 'frame', kg: clampKg, usd: 0 });
    }
    // THE STABILISER (fixed): the node ahead and low, its two tubes to the belly (each foot the skin's own point with a
    // doubler: "make these robust, it's a generic option"), its link aft and up to a band on the CYLINDER's foot - the
    // fixed part: a link to the piston would jam its stroke (the piston slides straight; a link's end swings on an arc).
    // The node is WELDED (twNode 0, the user: "I'd rather have them welded") or a bolted GUSSET pair (twNode 1, kept).
    // Its proportions follow hS, the static drop (0.7 of the relaxed): the stroke never moves the fixed truss
    if (+P.twGuard !== 0) {
      const hS = 0.7 * Math.max(0.12, +P.twLegDrop || 0.3), zMax = (AF.z1 != null ? AF.z1 : zS + 3) - 0.05;
      // (the node twice the V's reach ahead: the V's hinge swings forward and up as the strut closes - its whole path
      // stays aft of the node and under the link: pc6_mech_check's table)
      const zH = Math.min(zMax - 0.3, tip[2] + 2.0 * pc6Ahead(st.R));
      const za = Math.min(zMax, zS + 3.2 * hS), zb = Math.min(za - 0.10, zS + 2.0 * hS);
      const FA = fitOn(AF, st, za, 0), FB = fitOn(AF, st, zb, 0), A = FA.p, B = FB.p;
      const H = [x0, Math.min(yT - 0.62 * hS, Math.min(A[1], B[1]) - D * 1.5), zH];
      const pin = [1, 0, 0], gap = D * 0.5, tG = 0.005;
      // the feet: a doubler draped on the belly skin (its fasteners), a clevis standing on it, the tube's eye on the pin
      const feet = [];
      for (const [Fp, z] of [[FA, za], [FB, zb]]) {
        padOn(bags, AF, st, z, 0, D * 2.4, D * 1.7, { thick: 0.006 });
        const eye = off(Fp.p, Fp.n, 0.006 + D * 0.40);
        pcClevis(bags.alloy, bags.steel, eye, pin, Fp.n, D * 0.24, 0.005, D * 0.30, D * 0.40 + 0.004);
        pcEye(bags.steel, eye, pin, D * 0.22, D * 0.28);
        feet.push(eye);
      }
      // the link's band on the cylinder just above its foot (a split clamp, its pinch bolt aft), a clevis forward
      const pL = at(Lc - D * 0.75), rO = D / 2 + 0.008, toH = nrm(sub(sub(H, pL), mul(ax, dot(sub(H, pL), ax))));
      revolve(bags.alloy, off(pL, ax, -D * 0.3), ax, [[D / 2 + 0.0015, 0], [rO, 0], [rO, D * 0.6], [D / 2 + 0.0015, D * 0.6], [D / 2 + 0.0015, 0]], 24, false);
      pcClevis(bags.alloy, bags.steel, add(pL, mul(toH, -(rO + D * 0.16))), pin, mul(toH, -1), D * 0.14, 0.005, 0.003, D * 0.22);
      const eL = add(pL, mul(toH, rO + D * 0.22));
      pcClevis(bags.alloy, bags.steel, eL, pin, toH, D * 0.20, 0.005, D * 0.28, D * 0.22 + 0.012);
      pcEye(bags.steel, eL, pin, D * 0.19, D * 0.26);
      // the members: tubes from the eyes to the node
      const ends = [feet[0], feet[1], eL], rad = [D * 0.24, D * 0.24, D * 0.26];
      // its bill: the three 4130 tubes (1.2 mm wall), the doublers, the clevises, the link's band, the node
      {
        const L3 = ends.map(e => Math.hypot(...sub(H, e)));
        pc6Rec.bill.push({ part: 'stabiliser tubes (3, 4130)', at: 'frame', kg: pcTube(0.48 * D, 0.0012, L3[0] + L3[1], PC6_RHO.steel) + pcTube(0.52 * D, 0.0012, L3[2], PC6_RHO.steel), usd: 0 });
        pc6Rec.bill.push({ part: 'belly doublers, clevises, link band', at: 'frame', kg: 2 * pcBar(2.4 * D, 1.7 * D, 0.006, PC6_RHO.alloy) + 3 * 0.09 + 0.25, usd: 0 });
      }
      const welded = Math.round(+P.twNode || 0) !== 1;
      ends.forEach((e, i) => { const d = nrm(sub(H, e));
        sweep(bags.steel, resample([off(e, d, D * 0.22), welded ? H : off(H, d, -D * 0.2)], 4), () => secRound(rad[i], 12), true, pin);
        if (welded) {   // the fillet weld round each tube where it meets the cluster
          const prof = []; for (let k = 0; k <= 10; k++) { const q = Math.PI * k / 10; prof.push([rad[i] + 0.0032 * Math.sin(q), -0.0032 * Math.cos(q)]); }
          revolve(bags.steel, off(H, d, -rad[i] * 1.6), d, prof, 14, false);
        } });
      if (!welded) {
        const gC = add(H, mul(nrm(add(add(nrm(sub(ends[0], H)), nrm(sub(ends[1], H))), nrm(sub(ends[2], H)))), D * 0.30));
        for (const s of [-1, 1]) pcPlate(bags.alloy, null, add(gC, mul(pin, s * gap / 2)), mul(pin, s), [0, 0, 1], D * 1.9, D * 1.35, tG, 0);
        const holes = [H].concat(ends.map(e => off(H, nrm(sub(e, H)), D * 0.62)));
        for (const hq of holes) { bolt(bags.steel, off(hq, pin, -(gap / 2 + tG + 0.002)), pin, D * 0.08, gap + 2 * tG + 0.008);
          pcNut(bags.steel, off(hq, pin, gap / 2 + tG + 0.001), pin, D * 0.12); }
      }
    }
  } else {
  // A LEAF SPRING IS LAMINATED: 3 leaves, each shorter than the one above
  //
  // ...AND EACH ONE SITS UNDER THE LAST (2026-09-10, the user: "the blade
  // count does not draw blades for tailwheels"). The stack was drawn on ONE
  // path, so every leaf occupied the same millimetre of space: the count
  // changed the mass and the clamp block and nothing you could see, and the
  // coincident faces z-fought. The line that was meant to do the offsetting
  // (`seg[k] = seg[k]`) assigned each point to itself.
  //
  // THE OFFSET IS THE SWEEP'S OWN THICKNESS AXIS, not "down". `sweep` builds
  // its frame from the tangent and the upHint [1,0,0], so a section's
  // thickness runs along B = T x N — and a leaf spring bows through 30-40
  // degrees between its root and its tip, so an offset along a fixed axis
  // would leave the stack fanning open at one end and biting into itself at
  // the other. Taken per point, the leaves stay a laminate the whole way
  // down. The sign is chosen once, at the root, so a stack cannot flip
  // halfway: the sense that carries the leaves AWAY from the fuselage (F.n's
  // side) is the one a real spring stacks on, the main leaf uppermost.
  const leaves = Math.max(1, Math.round(P.twLeaves));
  const nAt = k => {                        // the section's thickness axis
    const a = path[Math.max(0, k - 1)], b = path[Math.min(path.length - 1, k + 1)];
    const t = nrm(sub(b, a));
    return nrm(crs(t, [1, 0, 0]));          // T x N, N = the upHint
  };
  const sgnStack = dot(nAt(0), F.n) >= 0 ? 1 : -1;
  for (let i = 0; i < leaves; i++) {
    const frac = 1 - i * 0.26;
    const n0 = Math.max(3, Math.round(path.length * frac));
    const d = sgnStack * i * P.twSpringT;
    const seg = [];
    for (let k = 0; k < n0; k++) seg.push(add(path[k], mul(nAt(k), d)));
    sweep(bags.steel, seg,
          t => secBlade(P.twSpringW * (1 - 0.22 * t), P.twSpringT),
          true, [1, 0, 0]);
  }
  padOn(bags, AF, st, st.z, 0, P.twSpringW * 2.2, P.twSpringW * 1.6,
        { thick: 0.008 });
  boxIn(bags.alloy, off(root, F.n, P.twSpringT * (leaves - 0.5) + 0.006),
        [P.twSpringW * 0.62, 0.010, 0.030], [1, 0, 0], F.n, F.fore);
  for (const s of [-1, 1])
    bolt(bags.alloy, off(add(root, mul(F.fore, s * 0.022)), F.n,
                         P.twSpringT * (leaves - 0.5) + 0.016),
         mul(F.n, -1), 0.009, 0.024);
  }   // (PC6-TAILWHEEL: the leaf spring's own drawing)
  // G3800 (TAILWHEELS): THE TAIL SKID (the row's 4) - no castor, no wheel: the leaf spring runs on down as the skid's
  // blade to a STEEL SHOE (a hardened plate with an upturned toe, bolted under the blade) whose sole stands on the
  // contact line the wheel's tyre would have touched (the castor's own hub geometry, P.twLegDrop / twTrail / twRake,
  // less the radius) - so the stance, and the join's measure (the contact R under a virtual axle), are the wheel's
  if (st.steer === 4) {
    const rk = P.twRake * D2R, axS = nrm([0, -Math.cos(rk), Math.sin(rk)]);
    const hubS = add(off(tip, axS, P.twLegDrop), [0, 0, -P.twTrail]);
    const yS = Math.min(hubS[1] - st.R, keelAt(hubS[2]) - 0.05);   // the sole (never above the keel's line)
    const shoe = [x0, yS + 0.008, hubS[2]];
    const blade = resample(bez(tip, [x0, 0.5 * (tip[1] + shoe[1]) + 0.02, tip[2] - 0.35 * (tip[2] - shoe[2])],
                               [x0, shoe[1] + 0.014, shoe[2] + 0.05], 8), 10);
    sweep(bags.steel, blade, t => secBlade(P.twSpringW * (0.78 - 0.18 * t), P.twSpringT * 1.2), true, [1, 0, 0]);
    boxIn(bags.steel, shoe, [Math.max(0.03, P.twSpringW * 0.9), 0.008, 0.11], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
    sweep(bags.steel, resample([[x0, yS + 0.010, shoe[2] + 0.105], [x0, yS + 0.030, shoe[2] + 0.140]], 3),
          () => secBlade(Math.max(0.03, P.twSpringW * 0.9) * 2, 0.008), true, [1, 0, 0]);   // the toe, upturned
    for (const sz of [-0.05, 0.05]) bolt(bags.alloy, [x0, yS + 0.018, shoe[2] + sz], [0, 1, 0], 0.006, 0.016);
    // GLIDERS (WS-524): THE LAUNCH WHEEL (s2LaunchWheel, a nose skid's only) - the quick-release dolly the Archaeopteryx's
    // maker gives for the take-off on grass: two small wheels ASTRIDE the shoe on one axle, clamped over the blade, their
    // tyres on the sole's own contact line (the stance and the join's virtual axle unchanged; 30_solver LW rolls the unit)
    const LWB = bags.launchBags;
    if (LWB && +P.s2LaunchWheel && st.id === 2) {
      const rL = 0.075, wHalf = Math.max(0.03, P.twSpringW * 0.9) * 0.5, xo = wHalf + 0.012 + rL * 0.32;
      const yA = yS + rL;
      for (const sx of [-1, 1]) wheel(LWB, [x0 + sx * xo, yA, shoe[2]], [sx, 0, 0], rL, { brake: false, P: Object.assign(Object.create(P), { whProfile: 0, whCap: 0 }) });
      tube(LWB.steel, [x0 - xo, yA, shoe[2]], [x0 + xo, yA, shoe[2]], 0.007, 10);   // the axle
      boxIn(LWB.steel, [x0, 0.5 * (yA + yS + 0.016), shoe[2]], [wHalf + 0.006, 0.5 * (yA - yS - 0.016) + 0.010, 0.022], [1, 0, 0], [0, 1, 0], [0, 0, 1]);   // the clamp's cheeks
      bolt(LWB.alloy, [x0, yA + 0.012, shoe[2]], [0, 1, 0], 0.005, 0.012);   // its quick-release pin
    }
    // MONOWHEEL (the user, 11 Nov: "a skid with a fairing is in the end a protrusion of the fuselage with a protective
    // skid behind it"): a FAIRED skid wears no spat - the cage layer hangs the body's own protrusion over the spring down
    // to the shoe (_cage_gear skidProtrusion, the engine pylon's blended blade); here the spring and the shoe as ever
    return { axle: [x0, yS + st.R, shoe[2]], axis: [1, 0, 0], root, tip, travel: nrm([0, 1, 0.35]), skid: true };
  }
  // G58.3: a caller that wants the castor assembly separable (the cage
  // join yaws it for ground manoeuvring) passes `bags.castorBags`; the
  // bench and every other caller fall through unchanged.
  // G3800: only the STEERABLE wheel (1, and an old save's 0) is linked to the rudder - its arm, its ears, its springs
  // (the hinge layer draws them to the horn); the lockable (2) and the fixed (3) have none, and say what holds them
  const linked = !(st.steer === 2 || st.steer === 3);
  const u = castorUnit(bags.castorBags || bags, P, tip, 1, st.R,
                       P.twSteer, linked ? (st.steerByHinge ? 'ears' : true) : false,   // G326
                       h => [h[0], Math.min(h[1], keelAt(h[2]) - 0.018), h[2]]);
  if (!linked) {
    // on the swivel housing's top (the fixed airframe side): the LOCK - a pin housing aft of the swivel, its plunger
    // into the fork's notch and the cockpit's cable forward (2); or the FIXED wheel's clamp collar and bolt (3)
    const T0 = tip, ax = u.ax || [0, -1, 0];
    if (st.steer === 2) {
      boxIn(bags.alloy, [T0[0], T0[1] + 0.012, T0[2] - 0.045], [0.022, 0.018, 0.030], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
      bolt(bags.steel, [T0[0], T0[1] + 0.012, T0[2] - 0.075], [0, 0, 1], 0.006, 0.040);
      sweep(bags.steel, resample([[T0[0], T0[1] + 0.030, T0[2] - 0.045], [T0[0], T0[1] + 0.07, T0[2] - 0.02],
                                  [T0[0], T0[1] + 0.09, T0[2] + 0.10]], 6), () => secRound(0.0025, 6), true, [1, 0, 0]);
    } else {
      revolve(bags.steel, off(T0, ax, 0.004), ax, [[0.036, 0], [0.036, 0.016]], 16, true);
      bolt(bags.steel, [T0[0] + 0.036, T0[1] - 0.012, T0[2]], [1, 0, 0], 0.006, 0.020);
    }
  }
  wheel(bags, u.hub, u.axis, st.R, { brake: false, P });
  // G133: THE SMALL WHEEL GETS ITS SPAT — and it goes into the castor's own
  // bags, so a steered tailwheel steers its fairing with the fork. `full`
  // additionally shrouds the leaf spring: this is the geometry that lets
  // the drag model price a taildragger's third-wheel fairing at all
  // (G121.2 held that pricing back for want of exactly this shell).
  if (st.fair) {
    spat(bags.castorBags || bags, u.hub, u.axis, st.R,
         { full: st.fair === 2, skirt: st.fairSkirt, tail: st.fairTail,
           rake: st.fairRake, width: st.fairW, nose: st.fairNose, depth: st.fairH,
           style: st.fairStyle, kick: st.fairKick });
    if (st.fair === 2)
      legShroud(bags.fair, path, tip[1] + 0.02,
                Math.max(0.10, P.twSpringW * 2.2),
                Math.max(P.twSpringT * 4, P.twSpringW * 0.9));
  }
  // G58.7: the leaf spring's two ends — `root` bolts to the fuselage and
  // must not move; `tip` is the castor's swivel top. The join pins both.
  if (pc6Rec && u.pc6 && u.pc6.bill) {
    for (const b of u.pc6.bill) pc6Rec.bill.push(b);
    pc6Source(pc6Rec.bill, st.R);
    pc6Price(pc6Rec.bill);
    const sumAt = a => pc6Rec.bill.filter(b => b.at === a).reduce((s, b) => s + b.kg, 0);
    // (PC6-MASS: the 'frame' parts - the fittings - are the frame's members' own mass, not put on the nodes again)
    pc6Rec.kgCyl = sumAt('cyl'); pc6Rec.kgSlider = sumAt('slider'); pc6Rec.kgStab = sumAt('stab'); pc6Rec.kgFrame = sumAt('frame');
    pc6Rec.usd = pc6Rec.bill.reduce((s, b) => s + b.usd, 0);
    for (const b of pc6Rec.bill) { b.kg = Math.round(b.kg * 1000) / 1000; }
  }
  return { axle: u.hub, axis: u.axis, root, tip, travel: nrm([0, 1, 0.35]),
           castor: u, pc6Oleo: pc6Rec };
}

// G3800 (TAILWHEELS): THE INVERTED V's TIP WHEEL - the tail's contact at a panel's tip (st.mount: the tip, metres, the
// panel's underside there): a short castor fork hung from the tip on its own housing, the wheel in it - or, for the skid
// (st.steer 4), a steel shoe under the tip on a short blade. The hub stands R + 3 cm under the tip (61_gen_frame's T.vee
// rule, so a spec without its drawing flies the same wheel). Returns the leg families' record
function legTipWheel(bags, AF, P, st) {
  const tipP = st.mount(0).p, x0 = tipP[0];
  // (LAZAIR: st.fork, the V tip wheels' own row - the hub's drop past the tyre; the twin booms' V keeps its 3 cm)
  const hub = [x0, tipP[1] - st.R - (st.fork != null ? st.fork : 0.03), tipP[2]];
  if (st.steer === 4) {
    const yS = hub[1] - st.R;
    sweep(bags.steel, resample([[x0, tipP[1] + 0.01, tipP[2] + 0.04], [x0, 0.5 * (tipP[1] + yS), tipP[2] - 0.01],
                                [x0, yS + 0.012, tipP[2] - 0.05]], 6),
          () => secBlade(0.04, 0.008), true, [1, 0, 0]);
    boxIn(bags.steel, [x0, yS + 0.008, tipP[2] - 0.04], [0.035, 0.008, 0.09], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
    return { axle: [x0, yS + st.R, tipP[2]], axis: [1, 0, 0], root: tipP, tip: tipP, travel: [0, 1, 0], skid: true };
  }
  // the fork straight down from the tip (no rake, no trail of its own: the panel IS the post)
  const Pf = Object.assign({}, P, { twRake: 0, twTrail: Math.min(P.twTrail || 0.03, 0.5 * st.R),
                                    twLegDrop: Math.max(0.03, tipP[1] - hub[1]) });
  const top = [x0, tipP[1], tipP[2] + Pf.twTrail];
  const u = castorUnit(bags.castorBags || bags, Pf, top, 1, st.R, 0, false);
  wheel(bags, u.hub, u.axis, st.R, { brake: false, P });
  return { axle: u.hub, axis: u.axis, root: top, tip: top, travel: [0, 1, 0], castor: u };
}

// SKIS (13 Nov, the core's 29c_ski.js; futureDesigns/SKIS-2026-11-13.md): THE SKI, after the Summit Aircraft SS2300
// (the user's photographs, the maker's sheet) - one family for every aeroplane, the PC-6's wheel-skis a larger one.
// THE PLANFORM IS THE CORE'S (skiPlan): what is drawn is the outline the physics bears on. Pieces, all lofted on that
// outline (a grid of stations along the ski and columns across it, so the toe's half-round, the cutout's fillet and the
// upturn are smooth):
//   the BOTTOM SKINS   white UHMW, the outline grown by the skins' margin (the SS2300's 22 x 81 in under its 18 x 79)
//   the SHELL          the monocoque: a screwed flange round its edge, the walk-on DECK forward (flat, a slight crown),
//                      the aft BEAM a faceted spine rising from the heel to the pedestal and running into the deck;
//                      the toe's upturn lifts everything; its colour the row's (white, red, yellow, black, carbon)
//   the WALK           the non-skid pad on the deck
//   the SCREWS         round the flange, at a pitch
//   the PEDESTAL       on the beam over the axle: a base plate, two gussets, the axle's socket (a wheel beside it in the
//                      cutout: the axle runs on from the hub to the socket); the wheel-ski's is a slide and its jack
//   the RIGGING        the toe's and the heel's lugs (the flown rig runs the spring and the cables to the airframe) and
//                      the cable along the top between them, clamped
//   the HEEL WHEEL     the 4 in polyurethane wheel in its fork at the heel (just proud of the sole: the hard-surface rule)
// A tail / nose ski is the same lofts on a straight plank with its wheel through a slot, a cheek each side.
// o: the core's resolved unit (L, W, skin, skinL, at, beam, notchAt, tip) + { h (the axle over the ski's bottom), R,
// bT (the tyre's width), kind, third, out (+1 / -1: which side is outboard), heel (the heel wheel), retract }.
// Returns the drawing's record (the fittings, the bottom's height, the plan) for the join and the flown rig.
const SKI_GEO = { skinT: 0.009, flange: 0.022, rim: 0.035, hf: 0.007, deckH: 0.075, pitch: 0.075, ns: 72, nw: 14 };
function ski(bags, axle, o) {
  const G = SKI_GEO, CP = typeof skiPlan === 'function' ? skiPlan : (window && window.skiPlan);
  const P = CP({ L: o.L, W: o.W, skin: o.skin, skinL: o.skinL, at: o.at, beam: o.third ? 1 : o.beam, notchAt: o.notchAt, tip: o.tip,
                 bT: o.third ? null : o.bT, R: o.third ? 0 : o.R, prot: o.third || o.kind === 'plain' ? null : o.prot });
  const out = o.out || 1, kS = Math.max(0.6, Math.min(1.8, o.W / 0.457));
  // the ski's lateral place: the wheel in the cutout (its tyre's centre wTyre off the shell's centreline), or - a plain
  // ski, a tail ski - the pedestal (the beam's centre) under the axle
  const wAx = (o.kind === 'plain' || o.third) ? (o.third ? 0 : P.wc) : P.wTyre;
  const xc = axle[0] - out * wAx, yB0 = axle[1] - o.h, zc = axle[2];
  const X = (s, w, y) => [xc + out * w, y, zc + s];
  const E = [0, 0], sm = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
  // ---- the loft: a closed solid over [s0, s1], its columns between edges(s), bottom yb(s, w), height hh(s, w, wi, wo)
  const loft = (bag, s0, s1, edges, yb, hh, ns, nw) => {
    const R2 = [], R1 = [], cs = k => 0.5 - 0.5 * Math.cos(Math.PI * k / nw);
    const ss = i => { const u = i / ns, c = 0.5 - 0.5 * Math.cos(Math.PI * u); return s0 + (s1 - s0) * (0.35 * u + 0.65 * c); };
    for (let i = 0; i <= ns; i++) {
      const s = ss(i); edges(s, E); const wi = E[0], wo = E[1], top = [], bot = [];
      for (let j = 0; j <= nw; j++) { const w = wi + (wo - wi) * cs(j), y = yb(s, w); bot.push(bag.v(X(s, w, y))); top.push(bag.v(X(s, w, y + hh(s, w, wi, wo)))); }
      R2.push(top); R1.push(bot);
    }
    // each face outward: against a point inside its station (the column's middle, half height) - robust to the mirror
    const face = (a, b, c, d, inside) => {
      const pa = vp(a), pb = vp(b), pc = vp(c);
      const n = crs(sub(pb, pa), sub(pc, pa)), cen = mul(add(add(pa, pb), add(pc, vp(d))), 0.25);
      if (dot(n, sub(cen, inside)) >= 0) bag.quad(a, b, c, d); else bag.quad(a, d, c, b);
    };
    const mid = (i, j) => mul(add(vp(R2[i][j]), vp(R1[i][j])), 0.5);
    for (let i = 0; i < ns; i++) for (let j = 0; j < nw; j++) {
      const inC = mul(add(mid(i, j), mid(i + 1, j + 1)), 0.5);
      face(R2[i][j], R2[i][j + 1], R2[i + 1][j + 1], R2[i + 1][j], inC);
      face(R1[i][j], R1[i + 1][j], R1[i + 1][j + 1], R1[i][j + 1], inC);
    }
    for (let i = 0; i < ns; i++) {
      const cI = mid(i, nw >> 1);
      face(R2[i][0], R2[i + 1][0], R1[i + 1][0], R1[i][0], cI);
      face(R2[i][nw], R1[i][nw], R1[i + 1][nw], R2[i + 1][nw], cI);
    }
    for (const i of [0, ns]) for (let j = 0; j < nw; j++) {
      const cI = i === 0 ? mid(1, j) : mid(ns - 1, j);
      face(R2[i][j], R1[i][j], R1[i][j + 1], R2[i][j + 1], cI);
    }
  };
  // a bag's vertex back (the kit's Bag keeps them in a flat array: read through its own accessor or the closure's copy)
  const VP = new Map();
  const tap = bag => { if (bag._tapped) return bag; const v0 = bag.v; bag.v = p => { const i = v0(p); VP.set(bag._id + ':' + i, p); return i; };
                       bag._id = (ski._n = (ski._n || 0) + 1); bag._tapped = true; return bag; };
  let curBag = null;
  const vp = i => VP.get(curBag._id + ':' + i);
  const loftOn = (bag, ...a) => { curBag = tap(bag); loft(curBag, ...a); };
  // ---- the heights
  const up = P.up, sT = P.sT, sN = P.sN, tN = P.tN;
  const Hd = P.deckH || G.deckH * kS, Hp = Hd * (o.third ? 0.9 : 1.25), Hh = Hd * 0.45, hf = G.hf, fw = G.flange * kS, rim = G.rim * kS;
  const ridge = s => s < 0 ? Hh + (Hp - Hh) * sm((s - P.sHeel) / (0 - P.sHeel)) : Hp + (Hd - Hp) * sm(s / Math.max(0.05, sN - 0));
  const shellT = (s, w, wi, wo) => {
    const half = Math.max(1e-6, (wo - wi) / 2), u = Math.abs(w - (wi + wo) / 2) / half;
    const beamT = ridge(s) * (1 - 0.38 * Math.pow(u, 1.4)), deckT = Hd * (1 - 0.08 * u * u);
    const q = (P.notch && !o.third) ? sm((s - (sN - tN)) / tN) : 1;
    let T = (P.notch && !o.third) ? beamT + (deckT - beamT) * q : deckT;
    if (s > sT) T *= 1 - 0.5 * (s - sT) / Math.max(0.05, P.sToe - sT);
    if (s < P.sHeel + 0.08 * P.L && !(P.notch && !o.third)) T *= 0.6 + 0.4 * sm((s - P.sHeel) / (0.08 * P.L));
    return T;
  };
  const shellH = (s, w, wi, wo) => { const d = Math.min(w - wi, wo - w, s - P.sHeel); const e = sm((d - fw) / rim); return hf + (shellT(s, w, wi, wo) - hf) * e; };
  const skinT = P.skinT || G.skinT, skinY = (s) => yB0 + up(s), shellY = (s) => yB0 + up(s) + skinT;
  const skinH = (s, w, wi, wo) => { const d = Math.min(w - wi, wo - w); return skinT * (0.55 + 0.45 * sm(d / 0.01)); };
  // the tail ski's slot (its wheel through it): the plank in four pieces round it
  const slot = o.third && o.kind !== 'plain' ? { L: 2 * Math.sqrt(Math.max(0, 2 * o.R * (o.prot + 0.04))) + 0.05, W: o.bT + 0.035 } : null;
  const pieces = (edgesFn, s0, s1) => {
    if (!slot) return [[s0, s1, edgesFn]];
    const sF = slot.L / 2, sB = -slot.L / 2, hw = slot.W / 2;
    return [[sF, s1, edgesFn], [s0, sB, edgesFn],
            [sB, sF, (s, e) => { edgesFn(s, e); e[1] = -hw; return e; }], [sB, sF, (s, e) => { edgesFn(s, e); e[0] = hw; return e; }]];
  };
  // ---- 1 the bottom skins
  for (const [s0, s1, ed] of pieces(P.skin, P.sHeel - P.mL, P.sToe + P.mL))
    loftOn(bags.skiSole, s0, s1, ed, (s) => skinY(s), skinH, Math.max(8, Math.round(G.ns * (s1 - s0) / P.Lmax)), 6);
  // ---- 2 the shell
  for (const [s0, s1, ed] of pieces(P.body, P.sHeel, P.sToe))
    loftOn(bags.skiShell, s0, s1, ed, (s) => shellY(s), shellH, Math.max(8, Math.round(G.ns * (s1 - s0) / P.L)), G.nw);
  const topY = (s, w) => { P.body(s, E); return shellY(s) + shellH(s, w, E[0], E[1]); };
  // ---- 3 the walk (the SS2300's: 0.15-0.35 of the length from the toe, half the deck's width, round-cornered)
  if (!o.third) {
    const a0 = P.sToe - 0.36 * P.L, a1 = P.sToe - 0.15 * P.L, pw = 0.47 * P.W, rc = 0.05 * kS;
    const pc = P.notch ? -0.04 * P.W : 0;
    const pe = (s, e) => { const c = Math.min(rc, s - a0, a1 - s), d = rc - Math.sqrt(Math.max(0, rc * rc - Math.pow(Math.max(0, rc - c), 2)));
                           e[0] = pc - pw / 2 + d; e[1] = pc + pw / 2 - d; return e; };
    loftOn(bags.skiPad, a0, a1, pe, (s, w) => topY(s, w) - 0.0015, () => 0.0035, 16, 6);
  }
  // ---- 4 the screws round the flange (a dome each, at the pitch, on the flange's middle)
  {
    const pts = [], N = 400;
    for (let k = 0; k <= N; k++) { const s = P.sHeel + 0.012 + (P.sToe - 0.004 - P.sHeel - 0.012) * k / N; P.body(s, E); pts.push([s, E[1] - fw / 2]); }
    for (let k = N; k >= 0; k--) { const s = P.sHeel + 0.012 + (P.sToe - 0.004 - P.sHeel - 0.012) * k / N; P.body(s, E); pts.push([s, E[0] + fw / 2]); }
    let acc = G.pitch * kS;
    for (let k = 1; k < pts.length; k++) {
      const a = pts[k - 1], b = pts[k], d = Math.hypot(b[0] - a[0], b[1] - a[1]); acc += d;
      if (acc < G.pitch * kS) continue; acc = 0;
      const sp = b[0], wp = b[1], y = topY(sp, wp);
      if (slot && Math.abs(sp) < slot.L / 2 + 0.01) continue;
      revolve(bags.alloy, X(sp, wp, y - 0.0005), [0, 1, 0], [[0.0048, 0], [0.0042, 0.0018], [0.0022, 0.0032]], 6, true);
    }
  }
  // ---- 5 the pedestal (over the axle, on the beam's spine) and the axle's run to it
  const wP = o.third ? 0 : P.wc, sP = 0, yTop = topY(sP, wP), yAx = axle[1];
  const fitPts = {};
  if (o.third) {
    // two cheeks straddling the wheel, on the slot's sides, up to the axle; a bush through them
    const hw = (slot ? slot.W / 2 : 0.04) + 0.008;
    for (const sg of [-1, 1]) {
      const yS = topY(0, sg * (hw + 0.02)), c = X(0, sg * (hw + 0.004), 0.5 * (yS + yAx + 0.025));
      boxIn(bags.alloy, c, [0.004, 0.5 * (yAx + 0.025 - yS), 0.05 * kS], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
    }
    revolve(bags.alloy, X(0, -hw - 0.012, yAx), [out, 0, 0], [[0.012, 0], [0.012, 2 * hw + 0.024]], 12, true);
  } else {
    const pl = 0.11 * kS, pw2 = 0.045 * kS;
    boxIn(bags.alloy, X(sP, wP, yTop + 0.003), [pw2, 0.003, pl], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
    for (const bs of [-1, 1]) for (const bw of [-1, 1])
      revolve(bags.alloy, X(sP + bs * 0.8 * pl, wP + bw * 0.7 * pw2, yTop + 0.006), [0, 1, 0], [[0.005, 0], [0.004, 0.003]], 6, true);
    if (o.kind === 'retract') {
      // THE WHEEL-SKI'S SLIDE: a column the axle's carrier runs in, and the jack that lowers the ski (its body on the
      // column's head, its rod to the deck)
      const cH = Math.max(0.12, yAx - yTop + 0.16);
      boxIn(bags.alloy, X(sP, wP, yTop + cH / 2), [0.028 * kS, cH / 2, 0.045 * kS], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
      const jA = X(sP + 0.05 * kS, wP, yTop + cH - 0.03), jB = X(sP + 0.42 * Math.min(P.sToe, 0.5 * P.L), wP, topY(0.42 * Math.min(P.sToe, 0.5 * P.L), wP) + 0.02);
      const jm = lerp3(jA, jB, 0.55);
      tube(bags.dark, jA, jm, 0.024 * kS, 12); tube(bags.chrome, jm, jB, 0.011 * kS, 10);
      revolve(bags.alloy, jB, [out, 0, 0], [[0.016, -0.02], [0.016, 0.02]], 10, true);
    } else {
      // two gussets (a triangle each, fore and aft of the socket), the socket across the ski at the axle's height
      const gT = 0.005, gH = Math.max(0.03, yAx - yTop - 0.012);
      for (const gw of [-1, 1]) {
        const w0 = wP + gw * 0.022 * kS;
        const tri = [X(sP - pl * 0.92, w0, yTop + 0.006), X(sP + pl * 0.92, w0, yTop + 0.006), X(sP, w0, yTop + 0.006 + gH)];
        const nrmW = [out * gT / 2, 0, 0];
        const V = tri.map(p => bags.alloy.v(add(p, nrmW))).concat(tri.map(p => bags.alloy.v(sub(p, nrmW))));
        bags.alloy.tri(V[0], V[1], V[2]); bags.alloy.tri(V[3], V[5], V[4]);
        bags.alloy.quad(V[0], V[3], V[4], V[1]); bags.alloy.quad(V[1], V[4], V[5], V[2]); bags.alloy.quad(V[2], V[5], V[3], V[0]);
      }
      const sock0 = X(sP, wP - 0.045 * kS, yAx), sock1 = X(sP, wP + 0.045 * kS, yAx);
      tube(bags.alloy, sock0, sock1, 0.024 * kS, 14);
    }
    // the axle's run from the hub's inboard face to the socket (a wheel beside the ski)
    if (o.kind !== 'plain') {
      const hubIn = wAx - (o.bT / 2) * 0.85;
      tube(bags.steel, X(sP, wP - 0.03, yAx), X(sP, hubIn, yAx), 0.017 * kS, 12);
    }
  }
  // ---- 6 the rigging's lugs and the cable along the top
  {
    const lug = (s, w) => { const y = topY(s, w); boxIn(bags.alloy, X(s, w, y + 0.008), [0.004, 0.009, 0.016], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
                            revolve(bags.alloy, X(s, w - 0.006, y + 0.014), [out, 0, 0], [[0.007, 0], [0.007, 0.012]], 8, true);
                            return X(s, w, y + 0.016); };
    const sTo = P.sToe - (o.third ? 0.1 : 0.07) * P.L, sHe = P.sHeel + (o.third ? 0.1 : 0.07) * P.L;
    const wTo = o.third ? 0 : 0.02 * P.W, wHe = o.third ? 0 : P.wc;
    fitPts.toe = lug(sTo, wTo); fitPts.heel = lug(sHe, wHe);
    if (!o.third) {
      const path = [];
      for (let k = 0; k <= 40; k++) {
        const u = k / 40, s = sHe + (sTo - sHe) * u, wq = wHe + (wTo - wHe) * sm((s - (sN - tN)) / (2 * tN)) + 0.06 * P.W * Math.sin(Math.PI * u);
        path.push(X(s, wq, topY(s, wq) + 0.006));
      }
      sweep(bags.steel, path, () => secRound(0.0028, 6), true);
      for (const u of [0.22, 0.5, 0.78]) { const q = path[Math.round(40 * u)]; boxIn(bags.dark, q, [0.008, 0.004, 0.012], [1, 0, 0], [0, 1, 0], [0, 0, 1]); }
    }
  }
  // ---- 7 the heel wheel (a 4 in polyurethane wheel in its fork, proud of the sole by a hair)
  if (o.heel && !o.third) {
    const Rw = 0.0508 * Math.max(0.8, Math.min(1.4, kS)), bw = 0.034, sW = P.sHeel - 0.25 * Rw, wW = P.wc, yW = yB0 + Rw - 0.008;
    const hub = X(sW, wW, yW), ax = [out, 0, 0];
    revolve(bags.skiHeel, add(hub, [-out * bw / 2, 0, 0]), ax, [[Rw * 0.55, 0], [Rw * 0.92, 0.002], [Rw, bw * 0.3], [Rw, bw * 0.7], [Rw * 0.92, bw - 0.002], [Rw * 0.55, bw]], 20, true);
    revolve(bags.hub, add(hub, [-out * (bw / 2 + 0.004), 0, 0]), ax, [[0.012, 0], [0.012, bw + 0.008]], 10, true);
    for (const sg of [-1, 1]) {
      const fx = sg * (bw / 2 + 0.007), a = X(P.sHeel + 0.06 * kS, wW + fx, topY(P.sHeel + 0.06 * kS, wW + fx) - 0.003), b = add(hub, [out * fx, 0, 0]);
      sweep(bags.alloy, [a, lerp3(a, b, 0.5), b], () => secBlade(0.024, 0.005, 2), true, [1, 0, 0]);
    }
  }
  return { yBottom: yB0, plan: { L: P.L, W: P.W, A: P.Ab, notchAt: (P.sToe - P.sN) / P.L, wTyre: P.wTyre }, fittings: { toe: fitPts.toe, heel: fitPts.heel }, slot, xc, wAx };
}

// SKIS: A RIGGING RUN from the airframe's fitting (a) to the ski's lug (b): the cable (a swaged eye each end), and on the
// front run the long coil spring that holds the toe up against the check cable (the SS2300's, the photographs: a closed
// coil over the run's middle, a cable each side of it). Its own bags: the flown aeroplane stretches it pin to tip
function skiRigRun(bags, a, b, coil, kS) {
  const k = kS || 1, d = sub(b, a), L = len(d), t = nrm(d);
  const cab = (p, q) => sweep(bags.steel, [p, q], () => secRound(0.0024 * k, 6), true);
  for (const e of [a, b]) revolve(bags.alloy, off(e, t, e === a ? 0 : -0.02 * k), t, [[0.0042 * k, 0], [0.0042 * k, 0.02 * k]], 8, true);
  if (!coil) { cab(a, b); return; }
  const u0 = 0.30, u1 = 0.82, p0 = off(a, t, u0 * L), p1 = off(a, t, u1 * L);
  cab(a, p0); cab(p1, b);
  const n0 = nrm(Math.abs(t[1]) < 0.9 ? crs(t, [0, 1, 0]) : crs(t, [1, 0, 0])), n1 = crs(t, n0);
  const Rh = 0.013 * k, pitch = 0.0075 * k, turns = Math.max(6, Math.round((u1 - u0) * L / pitch)), path = [];
  for (let i = 0; i <= turns * 10; i++) {
    const f = i / (turns * 10), ang = 2 * Math.PI * turns * f, c = off(a, t, (u0 + (u1 - u0) * f) * L);
    path.push(add(c, add(mul(n0, Rh * Math.cos(ang)), mul(n1, Rh * Math.sin(ang)))));
  }
  sweep(bags.chrome, path, () => secRound(0.0019 * k, 5), true);
  for (const e of [p0, p1]) revolve(bags.alloy, off(e, t, e === p0 ? -0.012 * k : 0), t, [[0.004 * k, 0], [Rh, 0.006 * k], [0.004 * k, 0.012 * k]], 10, true);
}

// ---- WHEEL-TEX: THE TYRES' AND RIMS' OWN MAPS (CAR-3, the user 13 Nov: "all the tyres are much too clean. Please do a
// professional texturing job on these. Don't forget that turn, so no leaks and stuff like that. But a proper PBR material
// for the rubber, maybe some patterns/writing on the flanks as normals, maybe a new normal map with a proper tyre road
// pattern - wavy ridges for the speedster, and modern all paths and weather for the van. Apply the same treatment to the
// rims, proper UV mapping, PBR materials and believable wear and dirt ... Have those modifications also impact the
// normal planes, at least as an option") ---------------------------------------------------------------------------
// Drawn once per key on canvases, in the wheel's own uv (wheel() above: u round the axle, v across - the tyre's inboard
// sidewall 0-0.3, tread 0.3-0.7, outboard sidewall 0.7-1; the rim by radius). EVERYTHING IS PERIODIC IN u and nothing
// depends on where the wheel stands, so the maps turn with it without a seam or a smear: the dust settles in the grooves
// and toward the bead all the way round, not at the bottom of a picture. A HEIGHT FIELD first (the tread's blocks and
// grooves, the sidewall's bead seat, rib, serrations and raised lettering), the normal map off it (central differences,
// wrapped in u), the albedo and the roughness from the same field and the dirt. Keys: 'tyre|<pattern>|<dirt%>'
// (vintage wavy ribs, modern all-season, aviation ribbed), 'rim|<rrggbb>|<dirt%>'. A material is pooled per key and
// carries userData.tyreTex = key: the join keeps its uv and its own bucket, and the game rebuilds it from here.
const WHEELTEX = (() => {
  const pool = new Map();
  const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  // value noise, periodic in x over `px` lattice cells
  const noise = (x, y, px) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const w = q => ((q % px) + px) % px, sm = t => t * t * (3 - 2 * t);
    const a = hash(w(xi), yi), b = hash(w(xi + 1), yi), c = hash(w(xi), yi + 1), d = hash(w(xi + 1), yi + 1);
    return (a + (b - a) * sm(fx)) + ((c + (d - c) * sm(fx)) - (a + (b - a) * sm(fx))) * sm(fy); };
  const sstep = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const TEXT = { vintage: 'HOMEFIELD SPEEDWAY ★ RACING CORD ★ 5.25-18 ★ ', allseason: 'JOLENE ALL-TERRAIN • M+S • LT 7.50 R16 • TUBELESS • ',
                 aviation: 'FLYDIY AERO • 6.00-6 • 6 PLY RATING • TT • ' };
  // the tread's height at (u, t): t across the tread 0..1
  const tread = (pat, u, t) => {
    if (pat === 'vintage') {                     // five ribs between four WAVY grooves, notched shoulders
      let h = 1;
      for (let k = 0; k < 4; k++) { const c = 0.2 * (k + 1) + 0.032 * Math.sin(2 * Math.PI * (u * 36 + k * 0.5)); h = Math.min(h, sstep(0.020, 0.034, Math.abs(t - c))); }
      if (t < 0.08 || t > 0.92) { const f = (u * 96) % 1; h = Math.min(h, 0.35 + 0.65 * sstep(0.08, 0.16, Math.min(f, 1 - f))); }
      return h;
    }
    if (pat === 'aviation') { let h = 1; for (let k = 0; k < 4; k++) h = Math.min(h, sstep(0.018, 0.03, Math.abs(t - 0.2 * (k + 1)))); return h; }
    // ALL-SEASON: four circumferential grooves; shoulder slots; chevron-angled blocks in the intermediate rows (mirrored
    // about the centre - directional); a centre rib cut by sipes; two zig-zag sipes across every block
    const P = 64, xp = u * P, gC = [0.21, 0.42, 0.58, 0.79];
    let h = 1;
    for (const c of gC) h = Math.min(h, sstep(0.016, 0.03, Math.abs(t - c)));
    const side = t < 0.5 ? -1 : 1, tt = t < 0.5 ? t : 1 - t;        // folded to one half
    if (tt < 0.21) {                                                  // the shoulder: lateral slots
      const f = ((xp + tt * 0.6) % 1 + 1) % 1; h = Math.min(h, sstep(0.07, 0.12, Math.min(f, 1 - f)) * (tt < 0.03 ? 0.7 : 1) + (tt < 0.03 ? 0.3 : 0));
      const sp = ((xp * 2 + tt * 0.6 + 0.25) % 1 + 1) % 1; if (tt > 0.05 && tt < 0.18) h = Math.min(h, 0.55 + 0.45 * sstep(0.02, 0.04, Math.min(sp, 1 - sp)));
    } else if (tt < 0.42) {                                           // the intermediate rows: chevron grooves
      const f = ((xp + (tt - 0.21) * 2.2 * side * -1 + (side > 0 ? 0.5 : 0)) % 1 + 1) % 1;
      h = Math.min(h, sstep(0.06, 0.1, Math.min(f, 1 - f)));
      const sp = ((xp * 2 + (tt - 0.21) * 2.2 * -side + 0.25 + 0.03 * Math.sin(tt * 90)) % 1 + 1) % 1;
      h = Math.min(h, 0.55 + 0.45 * sstep(0.015, 0.03, Math.min(sp, 1 - sp)));
    } else {                                                          // the centre rib: sipes only
      const sp = ((xp * 3 + (t - 0.5) * 2 + 0.03 * Math.sin(t * 120)) % 1 + 1) % 1; h = Math.min(h, 0.6 + 0.4 * sstep(0.02, 0.04, Math.min(sp, 1 - sp)));
    }
    return h;
  };
  const textBand = (W, Hpx, text, size) => {   // the lettering, twice round, on its own canvas (alpha = raised)
    const c = document.createElement('canvas'); c.width = W; c.height = Hpx; const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.font = '800 ' + size + 'px "Barlow Condensed", "Arial Narrow", Arial, sans-serif';
    const w = g.measureText(text).width, reps = Math.max(1, Math.floor(W / (w + 40)));
    const step = W / reps;
    // (upside down in the canvas: on the outboard sidewall the letters' up is outward = the canvas's down, and they read
    //  clockwise = the canvas's leftward - the 180 degree turn does both)
    g.translate(W / 2, Hpx / 2); g.rotate(Math.PI); g.translate(-W / 2, -Hpx / 2);
    for (let k = 0; k < reps; k++) g.fillText(text, k * step + 8, Hpx / 2);
    return g.getImageData(0, 0, W, Hpx).data;
  };
  function tyreMaps(pat, dirt) {
    const W = 2048, H = 512, Hf = new Float32Array(W * H);
    const vOf = y => 1 - (y + 0.5) / H, inBand = (v0, v1) => [Math.max(0, Math.floor((1 - v1) * H)), Math.min(H, Math.ceil((1 - v0) * H))];
    // the lettering: the outboard sidewall, w 0.42-0.72 (v 0.784-0.874); a DOT-code line inboard
    const [lb0, lb1] = inBand(1 - 0.3 * 0.72, 1 - 0.3 * 0.42), Lh = lb1 - lb0;
    const txt = textBand(W, Lh, TEXT[pat] || TEXT.aviation, Math.round(Lh * 0.86));
    const [db0, db1] = inBand(0.3 * 0.45, 0.3 * 0.6), Dh = db1 - db0;
    const dot = textBand(W, Dh, 'DOT ' + (pat === 'vintage' ? '1938' : pat === 'allseason' ? 'HF7C 4623' : 'AV12 0946') + '   MADE ON JOLENE ISLAND   ', Math.round(Dh * 0.8));
    const T = new Float32Array(W * H);   // the tread mask (1 on the tread band), for the albedo
    for (let y = 0; y < H; y++) { const v = vOf(y);
      for (let x = 0; x < W; x++) { const u = x / W, i = y * W + x;
        let h;
        if (v >= 0.3 && v <= 0.7) { const t = (v - 0.3) / 0.4; h = 0.55 + 0.45 * tread(pat, u, t); T[i] = 1;
          h -= 0.03 * noise(u * 512, t * 64, 512); }                   // the wear's unevenness
        else { const w = v < 0.3 ? v / 0.3 : (1 - v) / 0.3;           // 0 at the bead, 1 at the shoulder
          h = 0.5 + 0.06 * sstep(0.10, 0.13, w) * (1 - sstep(0.21, 0.24, w)) - 0.04 * (1 - sstep(0.06, 0.1, w));   // the rim protector rib, the bead seat
          if (w > 0.84) h += 0.025 * Math.sin(w * 900);                // the shoulder's serrations
          h += 0.01 * noise(u * 256, w * 24, 256);
          if (y >= lb0 && y < lb1) h += 0.1 * txt[((y - lb0) * W + x) * 4 + 3] / 255;
          if (y >= db0 && y < db1) h += 0.05 * dot[((y - db0) * W + x) * 4 + 3] / 255; }
        Hf[i] = h; } }
    const nrm = document.createElement('canvas'), alb = document.createElement('canvas'), rgh = document.createElement('canvas');
    for (const c of [nrm, alb, rgh]) { c.width = W; c.height = H; }
    const nI = nrm.getContext('2d').createImageData(W, H), aI = alb.getContext('2d').createImageData(W, H), rI = rgh.getContext('2d').createImageData(W, H);
    const K = 6.0, d = Math.max(0, Math.min(1, dirt));
    for (let y = 0; y < H; y++) { const v = vOf(y), ym = Math.max(0, y - 1), yp = Math.min(H - 1, y + 1);
      for (let x = 0; x < W; x++) { const i = y * W + x, xm = (x + W - 1) % W, xp = (x + 1) % W;
        const du = (Hf[y * W + xp] - Hf[y * W + xm]) * 0.5, dv = (Hf[ym * W + x] - Hf[yp * W + x]) * 0.5;
        let nx = -du * K, ny = -dv * K, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
        nI.data[i * 4] = (nx * 0.5 + 0.5) * 255; nI.data[i * 4 + 1] = (ny * 0.5 + 0.5) * 255; nI.data[i * 4 + 2] = (nz * 0.5 + 0.5) * 255; nI.data[i * 4 + 3] = 255;
        const h = Hf[i], u = x / W, n1 = noise(u * 300, v * 80, 300), n2 = noise(u * 1400, v * 360, 1400);
        let r = 23, g = 23, b = 26, ro = 0.88;   // (a cool near-black: the first read warm under the studio key)
        if (T[i]) { const top = sstep(0.86, 0.97, h), groove = 1 - sstep(0.6, 0.8, h);
          const k = top * (0.55 + 0.45 * n1); r += 16 * k; g += 15 * k; b += 14 * k; ro = 0.9 - 0.2 * top;           // the road's polish on the blocks
          const dd = d * groove * (0.6 + 0.4 * n2); r += (82 - r) * dd * 0.6; g += (74 - g) * dd * 0.6; b += (62 - b) * dd * 0.6; ro = Math.max(ro, 0.9 + 0.08 * dd); }
        else { const w = v < 0.3 ? v / 0.3 : (1 - v) / 0.3;
          const lift = Math.max(0, h - 0.56) * 2.2; r += 26 * lift; g += 26 * lift; b += 27 * lift; ro -= 0.08 * lift;              // the raised letters' worn edges
          const dust = d * (0.2 + 0.8 * (1 - sstep(0.15, 0.7, w))) * (0.55 + 0.45 * n1) * 0.32;                                  // road dust toward the bead (grey, not tan: a render read the tyres beige)
          r += (78 - r) * dust; g += (74 - g) * dust; b += (68 - b) * dust; ro = Math.min(0.98, ro + 0.1 * dust);
          if (n2 > 0.93) { r += 14; g += 14; b += 14; } }                                                                         // the scuffs
        aI.data[i * 4] = r; aI.data[i * 4 + 1] = g; aI.data[i * 4 + 2] = b; aI.data[i * 4 + 3] = 255;
        const rv = Math.max(0, Math.min(1, ro)) * 255; rI.data[i * 4] = rI.data[i * 4 + 1] = rI.data[i * 4 + 2] = rv; rI.data[i * 4 + 3] = 255; } }
    nrm.getContext('2d').putImageData(nI, 0, 0); alb.getContext('2d').putImageData(aI, 0, 0); rgh.getContext('2d').putImageData(rI, 0, 0);
    return { nrm, alb, rgh };
  }
  function rimMaps(dirt) {
    const W = 512, H = 512, d = Math.max(0, Math.min(1, dirt));
    const nrm = document.createElement('canvas'), alb = document.createElement('canvas'), rgh = document.createElement('canvas');
    for (const c of [nrm, alb, rgh]) { c.width = W; c.height = H; }
    const nI = nrm.getContext('2d').createImageData(W, H), aI = alb.getContext('2d').createImageData(W, H), rI = rgh.getContext('2d').createImageData(W, H);
    for (let y = 0; y < H; y++) { const v = 1 - (y + 0.5) / H;
      for (let x = 0; x < W; x++) { const u = x / W, i = y * W + x;
        const n1 = noise(u * 64, v * 16, 64), n2 = noise(u * 400, v * 30, 400), n3 = noise(u * 900, v * 900, 900);
        // brake dust at the hub and in the bead seat, streaked round the wheel; paint chips; orange peel
        const dust = d * (0.75 * (1 - sstep(0.12, 0.42, v)) + 0.6 * sstep(0.74, 0.86, v) * (1 - sstep(0.95, 1, v))) * (0.55 + 0.45 * n1) * (0.75 + 0.25 * n2);
        let r = 236, g = 236, b = 236;
        r += (78 - r) * dust; g += (68 - g) * dust; b += (58 - b) * dust;
        const chip = n3 > 0.965 ? 1 : 0; if (chip) { r *= 0.55; g *= 0.55; b *= 0.6; }
        aI.data[i * 4] = r; aI.data[i * 4 + 1] = g; aI.data[i * 4 + 2] = b; aI.data[i * 4 + 3] = 255;
        const ro = Math.min(1, 0.32 + 0.5 * dust + 0.3 * chip) * 255; rI.data[i * 4] = rI.data[i * 4 + 1] = rI.data[i * 4 + 2] = ro; rI.data[i * 4 + 3] = 255;
        const px = (noise(u * 900 + 1.3, v * 900, 900) - 0.5) * 0.12, py = (noise(u * 900, v * 900 + 2.1, 900) - 0.5) * 0.12;
        const l = Math.hypot(px, py, 1); nI.data[i * 4] = (px / l * 0.5 + 0.5) * 255; nI.data[i * 4 + 1] = (py / l * 0.5 + 0.5) * 255; nI.data[i * 4 + 2] = (1 / l * 0.5 + 0.5) * 255; nI.data[i * 4 + 3] = 255; } }
    nrm.getContext('2d').putImageData(nI, 0, 0); alb.getContext('2d').putImageData(aI, 0, 0); rgh.getContext('2d').putImageData(rI, 0, 0);
    return { nrm, alb, rgh };
  }
  let canDraw = null;   // (a headless bench's document draws nothing: the plain materials there)
  const drawOK = () => { if (canDraw == null) { try { const c = document.createElement('canvas'); canDraw = !!(c && c.getContext && c.getContext('2d') && c.getContext('2d').createImageData); } catch (e) { canDraw = false; } } return canDraw; };
  function material(key) {
    if (typeof document === 'undefined' || !key || !drawOK()) return null;
    if (pool.has(key)) return pool.get(key);
    const [kind, a, b] = key.split('|'), dirt = (+b || 0) / 100;
    const M = kind === 'tyre' ? tyreMaps(a, dirt) : rimMaps(dirt);
    const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 8;
      if (srgb && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace; return t; };
    const m = (typeof MATLIB !== 'undefined' ? MATLIB : require('../src/viewer/matlib.js')).make(THREE, 'std', kind === 'tyre'
      ? { color: 0xffffff, map: tex(M.alb, true), roughnessMap: tex(M.rgh), roughness: 1, normalMap: tex(M.nrm), metalness: 0 }
      : { color: new THREE.Color('#' + (a || 'c8ccd0')), map: tex(M.alb, true), roughnessMap: tex(M.rgh), roughness: 1, normalMap: tex(M.nrm), metalness: 0.35 },
      'aircraft / landing gear / tyre and rim texture');   // (PERF-TRACE: the owner, MATLIB's 4th argument)
    m.normalScale.set(kind === 'tyre' ? 1.4 : 0.6, kind === 'tyre' ? 1.4 : 0.6);
    m.userData.tyreTex = key; m.userData.aeroskin = 1;
    pool.set(key, m); return m;
  }
  return { material };
})();
if (typeof window !== 'undefined') window.CAGE_WHEELTEX = WHEELTEX;
// the wheel's material for a bag: the textured tyre / rim when the build asks (whTex 1), else the plain gear material
function wheelMat(k, P) {
  if (!P || +P.whTex !== 1 || (k !== 'tyre' && k !== 'hub') || typeof document === 'undefined') return gearMat(k);
  const pats = ['vintage', 'allseason', 'aviation'];
  const pi = Math.round(+P.whTexPat || 0), pat = pi >= 1 && pi <= 3 ? pats[pi - 1] : (+P.isCar ? 'allseason' : 'aviation');
  const dirt = Math.round(100 * (P.whTexDirt != null ? +P.whTexDirt : 0.4));
  let key;
  if (k === 'tyre') key = 'tyre|' + pat + '|' + dirt;
  else { const h = gearMat('hub'); key = 'rim|' + ((h && h.color) ? h.color.getHexString() : 'c8ccd0') + '|' + dirt; }
  return WHEELTEX.material(key) || gearMat(k);
}

window.GEAR_GEN = { MAT, TYRE, tyreTorus, TYRE_LOOK, tyreLook, tyreLugs, gearMat, wheelMat, WHEELTEX, stubAirframe, drawStub, objAirframe, drawBody,
                    ski, SKI_GEO, skiRigRun,
                    meshAirframe, cageAirframe, CAGE_MATS, airframeClose,
                    padOn, exactAirframe, padArc, PAD_ARC,
                    wheel, spat, fitFrame, memberFrame, pivotOn, padFlat,
                    fitPad, towRelease, legBeam, legLink, legOleo, castorUnit, inlineFork, steerRun, pc6Scissor, pc6CompMax, pc6PistonRun, PC6_RAKE,
                    legTailwheel, legTipWheel, legLever, leverRowsOf, Bag,
                    brakeModel, brakeFrame, brakeDraw, BRAKE_KINDS, castBlock: block };   // (WS-241: the brakes as built)
})();
