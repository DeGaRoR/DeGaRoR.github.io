// ============================================================
// THE WING, AND THE MESH TOOLS THE GENERATOR IS BUILT FROM.
//
// This file was GARAGE 4/5's SKIN until G67.1 — genSkin, which built the
// whole aeroplane from the truss. The cage replaced every part of that
// except the WING, which `_cage_wing.js` builds out of here on every cage
// build, so the wing was lifted out into genWingInto/genWing and the rest
// was deleted. See the note where genSkin stood.
//
// THE FRAME IS THE SURFACE, and that is still the point of it. Every wing
// vertex is an affine blend of the truss nodes it sits on (weights summing
// to 1), so the covering follows the structure exactly and there is nothing
// to calibrate: the mount offset every imported model needs is [0,0,0] here
// BY CONSTRUCTION. It gets wing flex for free for the same reason —
// SKIN-PROC.md §6 lists that as deferred for imported skins, because binding
// a foreign mesh to a truss is the hard part, and generating the mesh from
// the truss makes it trivial.
//
// What is left here, in order: the mesh accumulator and the small solid
// builders, the rest frame, the aerofoil evaluators, the loft pair, one
// beam, the paint row, THE WING, and the pose/rest helpers the viewer uses
// to fly whatever it was handed.
// ============================================================
// ============================================================

// how far inside the covering the liner sits. Big enough that no pair of faces
// z-fights at any camera distance, small enough that the wall never reads as a
// thickness: 18 mm on an aeroplane whose fuselage is a metre across.
const INTR_T = 0.018;
const GEN_TUBE_R = { fus: 0.016, wing: 0.020, gear: 0.024,
                     // G185: the truss classes — struts as the lift strut's
                     // streamline section, a wire as a 5 mm cable
                     cabane: 0.020, interplane: 0.020, wire: 0.0025 };
// FUSELAGE SECTION RESOLUTION. 40, not 20, because the cabin opening's sill is
// a RING INDEX — `round(sill * GEN_RADIAL / 2)` — so this constant is also the
// number of sill positions the slider can reach and how finely the cut can
// follow the deck. At 20 the canopy's lower edge steps visibly. It is the main
// driver of the triangle count; see the perf note in HANDOVER.
const GEN_RADIAL = 40;
// Wheel resolution, around. 18 read as a dodecagon from a metre away — a wheel
// is the one part of this aeroplane whose silhouette is a circle and the eye
// knows it. 24 costs 684 more triangles across three wheels.
const GEN_WHEEL_SEG = 24;
// Where the cowl's lofted cover stops in its own sheet. Above it is the flat
// nose face, mapped as a rim strip (see the cowl block).
const GEN_COWL_V = 0.88;

// STREAMLINE SECTION for the external lift struts. A real lift strut is a
// streamline tube — ~3.5:1 fineness, chord fore-and-aft — and a round bar in
// its place is the most model-kit thing on a strut-braced aeroplane: it has no
// direction, so it reads as scaffolding rather than as structure.
// Closed loop, TE -> upper -> LE -> lower; chord fraction and half-thickness.
const GEN_STRUT_SECT = [
  [1.00,  0.000], [0.86,  0.036], [0.72,  0.068], [0.57,  0.094],
  [0.42,  0.111], [0.29,  0.118], [0.18,  0.111], [0.10,  0.092],
  [0.04,  0.059], [0.00,  0.000],
  [0.04, -0.059], [0.10, -0.092], [0.18, -0.111], [0.29, -0.118],
  [0.42, -0.111], [0.57, -0.094], [0.72, -0.068], [0.86, -0.036],
];
// NOTE: the design session also carried a GEN_SPIN_SECT and a rebuilt propeller.
// That work was dismissed, and the propeller here is the trunk's — which is not
// decoration: `prop` is a top-level spec group whose disc area drives static
// thrust and propwash and whose blades weigh something at the very front. Do NOT
// restore the propeller from the session bundle's `gen/orig/`; orig predates the
// trunk's rebuild, and taking it would silently delete it.

// A WHEEL IS A REVOLVED PROFILE, not a cylinder with two flat lids. Fractions
// of the wheel radius and of the half-width, walked from one bead round to the
// other. The widest point is at 84% of the radius because an aviation tyre is
// fat and round-shouldered; the flat-sided cylinder these replace was most of
// the "wheel meshes are ugly" report.
// The bead sits at 42% of the radius because that is where an aviation tyre's
// rim is: an 8.00-6 is a 6 inch rim inside a 16 inch tyre. Drawn first at 55%
// and the wheel came out as a pale disc with a band of rubber round it.
const GEN_TYRE_SECT = [
  [0.42, -0.44], [0.62, -0.86], [0.80, -1.00], [0.92, -0.90],
  [0.99, -0.58], [1.00, -0.20], [1.00,  0.20], [0.99,  0.58],
  [0.92,  0.90], [0.80,  1.00], [0.62,  0.86], [0.42,  0.44],
];
// The wheel under it: hub cap, dished disc, and the rim barrel the beads sit
// on. Its flange point IS the tyre's bead point, so the two meet exactly and
// there is no gap to close. Deliberately axisymmetric — no bolt heads, no
// spokes — because nothing spins the wheel and a bolt circle that never moves
// is worse than none.
const GEN_HUB_SECT = [
  [0.00, -0.26], [0.10, -0.26], [0.17, -0.23], [0.30, -0.26], [0.42, -0.44],
  [0.42,  0.44], [0.30,  0.26], [0.17,  0.23], [0.10,  0.26], [0.00,  0.26],
];
const GEN_LSEG = 4;             // lengthwise slices per fuselage bay
const GEN_WSEG = 2;             // spanwise slices per wing bay
const GEN_AF = 22;              // airfoil points per surface

// ---- mesh accumulator ------------------------------------------------------
// infl: [[nodeIndex, weight], ...], at most GEN_INFL entries, weights sum to 1.
// 8, because a section between two frames blends both frames' four corners.
const GEN_INFL = 8;
function genMesh() {
  return {
    pos: [], uv: [], sid: [], idx: [], wi: [], ww: [],
    v(p, u, vv, infl, sidv) {
      this.pos.push(p[0], p[1], p[2]);
      this.uv.push(u, vv);
      this.sid.push(sidv || 0);
      for (let k = 0; k < GEN_INFL; k++) {
        const e = infl[k];
        this.wi.push(e ? e[0] : (infl[0] ? infl[0][0] : 0));
        this.ww.push(e ? e[1] : 0);
      }
      return this.pos.length / 3 - 1;
    },
    tri(a, b, c) { this.idx.push(a, b, c); },
    quad(a, b, c, d) { this.idx.push(a, b, c, a, c, d); },
    done() {
      const nv = this.pos.length / 3;
      return {
        nv, nt: this.idx.length / 3,
        pos: Float32Array.from(this.pos), uv: Float32Array.from(this.uv),
        idx: nv > 65535 ? Uint32Array.from(this.idx) : Uint16Array.from(this.idx),
        sid: Uint8Array.from(this.sid),
        wi: Int32Array.from(this.wi), ww: Float32Array.from(this.ww),
      };
    },
  };
}

// One paint texture serves the whole aeroplane, so the UV space is split into
// two zones: BODY takes v 0.03..0.47 (u = angle around the section, v = station
// along the body) and PANEL takes v 0.53..0.97 (u = chord fraction, v = span).
// A stripe drawn across u therefore runs fore-and-aft on the fuselage and
// spanwise on the wing, which is what both want.
const genUVBody = t => 0.03 + 0.44 * Math.max(0, Math.min(1, t));
const genUVPanel = t => 0.53 + 0.44 * Math.max(0, Math.min(1, t));

const genV3 = {
  sub: (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]],
  add: (a, b) => [a[0]+b[0], a[1]+b[1], a[2]+b[2]],
  mul: (a, s) => [a[0]*s, a[1]*s, a[2]*s],
  cross: (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]],
  dot: (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2],
  norm: a => { const L = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0]/L, a[1]/L, a[2]/L]; },
};

// Rest body frame, computed with the same formula the solver's bodyAxes() uses
// so the generated skin lands in exactly the frame poseModel() will pose it in.
function genRestFrame(def) {
  const N = def.nodes, R = def.refs;
  const avg = ids => {
    const o = [0, 0, 0];
    for (const i of ids) { o[0] += N[i].p[0]; o[1] += N[i].p[1]; o[2] += N[i].p[2]; }
    return genV3.mul(o, 1 / ids.length);
  };
  const xA = genV3.norm(genV3.sub(avg(R.tailMid), avg(R.noseFrame)));
  let yU = genV3.norm(genV3.sub(avg(R.upHi), avg(R.upLo)));
  const zL = genV3.norm(genV3.cross(xA, yU));
  yU = genV3.norm(genV3.cross(zL, xA));
  let x = 0, y = 0, z = 0, m = 0;
  for (const n of N) { x += n.p[0]*n.m; y += n.p[1]*n.m; z += n.p[2]*n.m; m += n.m; }
  const cg = [x/m, y/m, z/m];
  return { cg, xA, yU, zL,
    // world point -> body coordinates
    to(p) {
      const d = genV3.sub(p, cg);
      return [d[0]*xA[0]+d[1]*xA[1]+d[2]*xA[2],
              d[0]*yU[0]+d[1]*yU[1]+d[2]*yU[2],
              d[0]*zL[0]+d[1]*zL[1]+d[2]*zL[2]];
    } };
}

// NACA 4-digit section. Returns closed contour, TE -> upper -> LE -> lower -> TE,
// in (chordFrac, thicknessFrac) with cosine spacing so the nose is resolved.
function genAirfoil(naca) {
  const { m, p, t } = nacaParts(naca);
  const yc = x => x <= p ? (m/(p*p))*(2*p*x - x*x) : (m/((1-p)*(1-p)))*((1-2*p) + 2*p*x - x*x);
  const dyc = x => x <= p ? (2*m/(p*p))*(p - x) : (2*m/((1-p)*(1-p)))*(p - x);
  const yt = x => 5*t*(0.2969*Math.sqrt(x) - 0.1260*x - 0.3516*x*x + 0.2843*x*x*x - 0.1015*x*x*x*x);
  const up = [], lo = [];
  for (let i = 0; i <= GEN_AF; i++) {
    const x = 0.5 * (1 - CORE_MATH.cos(Math.PI * i / GEN_AF));
    const th = Math.atan(dyc(x)), s = CORE_MATH.sin(th), c = CORE_MATH.cos(th), T = yt(x);
    up.push([x - T*s, yc(x) + T*c]);
    lo.push([x + T*s, yc(x) - T*c]);
  }
  // TE closes on the mean line; walk upper aft->fwd then lower fwd->aft
  const pts = [];
  for (let i = up.length - 1; i >= 1; i--) pts.push(up[i]);
  pts.push([0, yc(0)]);
  for (let i = 1; i < lo.length; i++) pts.push(lo[i]);
  return pts;                                   // open contour, TE..LE..TE
}

// Aerofoil as EVALUATORS rather than a fixed point list, so a section can be
// resampled between any two chord fractions with a chosen point count. That is
// the whole trick behind separated control surfaces: the fixed wing is lofted
// over [0..hinge] and the surface over [hinge..1], both with constant row
// lengths, so each is its own closed mesh and neither has to know about the
// other. Sampling BOTH at the same parameter `hinge` makes the cove and the
// surface's leading edge the same points by construction — no gap to close.
function genAfEval(naca) {
  const { m, p, t } = nacaParts(naca);
  const yc = x => x <= p ? (m/(p*p))*(2*p*x - x*x) : (m/((1-p)*(1-p)))*((1-2*p) + 2*p*x - x*x);
  const dyc = x => x <= p ? (2*m/(p*p))*(p - x) : (2*m/((1-p)*(1-p)))*(p - x);
  const yt = x => 5*t*(0.2969*Math.sqrt(Math.max(0,x)) - 0.1260*x - 0.3516*x*x
                       + 0.2843*x*x*x - 0.1015*x*x*x*x);
  const at = (x, sgn) => {
    const th = Math.atan(dyc(x)), T = yt(x);
    return [x - sgn * T * CORE_MATH.sin(th), yc(x) + sgn * T * CORE_MATH.cos(th)];
  };
  return { up: x => at(x, 1), lo: x => at(x, -1) };
}

// Closed section between chord fractions a..b: upper walked b->a, then lower
// a->b. Treated as a LOOP, so the cove (upper-a to lower-a) and the trailing
// edge (lower-b back to upper-b) both close for free.
function genAfSeg(naca, a, b, n) {
  const E = genAfEval(naca);
  const xs = i => a + (b - a) * 0.5 * (1 - CORE_MATH.cos(Math.PI * i / n));
  const pts = [];
  for (let i = n; i >= 0; i--) pts.push(E.up(xs(i)));
  for (let i = 0; i <= n; i++) pts.push(E.lo(xs(i)));
  return pts;
}

// ---------------------------------------------------------------------------
// THE TRAILING EDGE IS A CURB (G244)
// ---------------------------------------------------------------------------
// genAfTeCut(naca, curbC) -> the chord fraction where the section is `curbC`
// thick (a chord fraction), searching FORWARD from the trailing edge, or 1 if
// it is already that thick there. GEN_EDGE.maxCut bounds how far forward it
// will look, so a very thick curb on a very thin aerofoil gives up and takes
// the section's own edge rather than eating the last tenth of the chord.
function genAfTeCut(naca, curbC) {
  const E = genAfEval(naca);
  const th = x => { const u = E.up(x), l = E.lo(x);
                    return Math.hypot(u[0] - l[0], u[1] - l[1]); };
  if (th(1) >= curbC) return 1;
  const back = 1 - (GEN_EDGE ? GEN_EDGE.maxCut : 0.08);
  // OUT OF CHORD TO SPEND. At the rounded tip the bow's chord runs down to a
  // few centimetres, where a 7 mm curb would be a tenth of the section — so
  // the cut stops at the budget and takes the THICKEST edge it can buy rather
  // than giving up and leaving the aerofoil's own 0.2 mm point, which is the
  // one place a sharp edge is most visible.
  if (th(back) < curbC) return back;
  let lo = back, hi = 1;
  for (let i = 0; i < 28; i++) {
    const m = 0.5 * (lo + hi);
    if (th(m) > curbC) lo = m; else hi = m;
  }
  return 0.5 * (lo + hi);
}

// the flat across the trailing edge: `n - 1` NEW points from the lower edge
// to the upper one, so the wrap closes `n` faces across it instead of one.
// Straight, because a trailing edge is a straight curb; the arris each side
// comes for free from the two skins meeting it at an angle.
function genTeFace(lo, up, n) {
  const out = [];
  for (let i = 1; i < n; i++) {
    const t = i / n;
    out.push([lo[0] + (up[0] - lo[0]) * t, lo[1] + (up[1] - lo[1]) * t]);
  }
  return out;
}

// ---------------------------------------------------------------------------
// THE HINGE IS A CYLINDER (G237)
// ---------------------------------------------------------------------------
// Until this the fixed skin was cut off square at the hinge fraction and the
// control surface began at the same fraction with a square nose of its own —
// "sampling BOTH at the same parameter makes the cove and the surface's
// leading edge the same points by construction", which is true, and which
// means the two parts SHARE A PLANE and the surface's nose sweeps straight
// through the wing the moment it deflects. Measured before the fix, on the
// stock 1.6 m chord: 19.5 mm of aileron inside the wing at 25 degrees, and
// exactly half the nose thickness times sin(theta) at every angle, which is
// what a square nose on a mid-thickness hinge must do.
//
// The cure is the one every real aeroplane uses. The surface's leading edge
// is a CIRCULAR ARC of radius r about the hinge axis, where r is the local
// half-thickness at the hinge station; the fixed structure's cove is the SAME
// ARC opened by the rigging gap, and its skins are cut back to where they
// meet it. Then the nose turns inside the cove with a constant clearance and
// no deflection can foul — the clearance is a property of the construction,
// not of the angle, which is why it needs no per-angle check anywhere.
//
// genAfHinge(naca, h, gapC) measures that geometry once per station:
//   c     the hinge point — mid-thickness at fraction h, and the pivot
//   r     the nose radius, R the cove radius (r + the gap, in chord)
//   xUp   where the upper skin meets the cove, xLo where the lower does
// `ok` false means the section is too thin to hold a cove of that radius at
// that station (a hinge far aft on a very thin aerofoil): the caller falls
// back to the square cut it always drew, so a wing is never broken by it.
function genAfHinge(naca, h, gapC) {
  const E = genAfEval(naca);
  const u = E.up(h), l = E.lo(h);
  const c = [0.5 * (u[0] + l[0]), 0.5 * (u[1] + l[1])];
  const r = 0.5 * Math.hypot(u[0] - l[0], u[1] - l[1]);
  const R = r + Math.max(0, gapC);
  const dist = (x, up) => {
    const p = up ? E.up(x) : E.lo(x);
    return Math.hypot(p[0] - c[0], p[1] - c[1]);
  };
  // walk FORWARD from the hinge until the skin is R from the hinge point.
  // Bracketed rather than solved: the contour is smooth and monotone in the
  // 25 % of chord ahead of any hinge this generator can place.
  const back = Math.max(0.02, h - 0.25);
  const solve = up => {
    if (dist(back, up) < R) return null;      // too thin to hold the cove
    let lo = back, hi = h;
    for (let i = 0; i < 32; i++) {
      const m = 0.5 * (lo + hi);
      if (dist(m, up) > R) lo = m; else hi = m;
    }
    return 0.5 * (lo + hi);
  };
  const xUp = solve(true), xLo = solve(false);
  return { c, r, R, xUp, xLo, ok: r > 1e-5 && xUp != null && xLo != null };
}

// an arc of `n` NEW points from p0 to p1 about centre c, radius rr, taking
// the way round that passes FORWARD of the centre (the nose and the cove are
// both the front half of a circle). Endpoints are the caller's own and are
// not repeated.
function genArcFwd(c, rr, p0, p1, n) {
  let a0 = Math.atan2(p0[1] - c[1], p0[0] - c[0]);
  let a1 = Math.atan2(p1[1] - c[1], p1[0] - c[0]);
  // the short way round from a0 to a1, then flipped if it does not pass the
  // forward direction (angle pi, where x is least)
  let d = a1 - a0;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d <= -Math.PI) d += 2 * Math.PI;
  // ...and if the OTHER way round runs further forward, take that instead.
  // The nose's two ends are exactly opposite about the hinge point, so the
  // two candidates are both half turns and only this test separates them.
  const midX = dd => CORE_MATH.cos(a0 + dd * 0.5);
  const alt = d >= 0 ? d - 2 * Math.PI : d + 2 * Math.PI;
  if (midX(alt) < midX(d)) d = alt;
  const out = [];
  for (let i = 1; i < n; i++) {
    const a = a0 + d * i / n;
    out.push([c[0] + CORE_MATH.cos(a) * rr, c[1] + CORE_MATH.sin(a) * rr]);
  }
  return out;
}

// THE CONTROL SURFACE'S SECTION: the contour from the hinge back to the
// trailing edge, with its nose closed by the arc. genAfSeg's order is
// upper(b)..upper(a) then lower(a)..lower(b), so the nose arc goes in the
// MIDDLE — between the two halves — and the trailing edge still closes by
// the loop. Always the same point count (arcN - 1 extra), so a surface with
// no room for an arc still lofts against one that has.
function genAfSegNose(naca, h, n, arcN, gapC, curbC) {
  const E = genAfEval(naca);
  const H = genAfHinge(naca, h, gapC);
  // G244: the surface ends on a CURB, not on a point
  const teN = Math.max(1, (GEN_EDGE ? GEN_EDGE.faces : 3) | 0);
  const xTe = curbC > 0 ? genAfTeCut(naca, curbC) : 1;
  const xs = i => h + (xTe - h) * 0.5 * (1 - CORE_MATH.cos(Math.PI * i / n));
  const up = [], lo = [];
  for (let i = n; i >= 0; i--) up.push(E.up(xs(i)));
  for (let i = 0; i <= n; i++) lo.push(E.lo(xs(i)));
  const u0 = up[up.length - 1], l0 = lo[0];
  const arc = H.ok ? genArcFwd(H.c, H.r, u0, l0, arcN)
                   : new Array(arcN - 1).fill(0).map(() => [u0[0], u0[1]]);
  const te = genTeFace(lo[lo.length - 1], up[0], teN);
  return up.concat(arc, lo, te);
}

// THE FIXED SKIN'S SECTION, with the cove socket cut into its aft face. The
// socket is the closing run of the loop — where the square wall used to be —
// so it goes at the END of the list. `h` of 1 means no surface at this
// station: the section is exactly what it always was, plus arcN-1 points
// piled on the trailing edge so the row length never changes. Those are
// degenerate on purpose, the same device the band-end walls use: a zero-area
// face contributes no normal.
function genAfSegCove(naca, h, n, arcN, gapC, curbC) {
  const E = genAfEval(naca);
  // G244: TWO tails on every ring, so a station with a trailing edge and one
  // with a cove socket are the same length and loft against each other — the
  // set that does not apply collapses onto its neighbour and contributes no
  // face. The same device the band-end walls use.
  const teN = Math.max(1, (GEN_EDGE ? GEN_EDGE.faces : 3) | 0);
  const pad = (pts, k) => { const q = pts[pts.length - 1];
                            for (let i = 1; i < k; i++) pts.push([q[0], q[1]]); };
  if (!(h < 1 - 1e-9)) {
    const xTe = curbC > 0 ? genAfTeCut(naca, curbC) : 1;
    const xs = i => xTe * 0.5 * (1 - CORE_MATH.cos(Math.PI * i / n));
    const pts = [];
    for (let i = n; i >= 0; i--) pts.push(E.up(xs(i)));
    for (let i = 0; i <= n; i++) pts.push(E.lo(xs(i)));
    for (const p of genTeFace(pts[pts.length - 1], pts[0], teN)) pts.push(p);
    pad(pts, arcN);                            // no socket at this station
    return pts;
  }
  const H = genAfHinge(naca, h, gapC);
  if (!H.ok) {                                 // no room: the square cut
    const pts = genAfSeg(naca, 0, h, n);
    pad(pts, teN); pad(pts, arcN);
    return pts;
  }
  const xsU = i => H.xUp * 0.5 * (1 - CORE_MATH.cos(Math.PI * i / n));
  const xsL = i => H.xLo * 0.5 * (1 - CORE_MATH.cos(Math.PI * i / n));
  const pts = [];
  for (let i = n; i >= 0; i--) pts.push(E.up(xsU(i)));
  for (let i = 0; i <= n; i++) pts.push(E.lo(xsL(i)));
  pad(pts, teN);                               // no trailing edge here
  // the socket, from the lower cut point forward round to the upper one
  const a = pts[pts.length - 1], b = pts[0];
  for (const p of genArcFwd(H.c, H.R, a, b, arcN)) pts.push(p);
  return pts;
}

// Station cross-section: an asymmetric SUPERELLIPSE, thin wrapper over
// genSuper (60b_gen_loft.js). theta 0 = top, +pi/2 = +z side, pi = bottom.
// crownT applies at the top and fades to crownS by the sides.
//
// This used to be a per-angle LINEAR BLEND between an axis-aligned rectangle and
// an ellipse, and it carried a defect nobody had named. The rectangle's radius
// min(halfD/|cy|, halfW/|cz|) has a derivative discontinuity at each of its four
// corners, so for ANY crown < 1 the blend inherited four C1 breaks around EVERY
// ring — at the stock crownSide 0.07 the belly and sides were a creased
// rectangle running the whole length of the aeroplane. Measured at the real
// GEN_RADIAL = 40 tessellation, where a uniform ring turns 9.00 deg per vertex:
//
//   crownT/crownS   old       new
//   0.72 / 0.07     63.92 ->  37.12 deg     (the stock aeroplane)
//   0.50 / 0.50     43.28 ->  18.36
//   0.00 / 0.00     66.46 ->  42.15
//   1.00 / 1.00     11.11 ->  11.11         (already an ellipse: unchanged)
//
// crownTop and crownSide keep their spec paths and their meaning; they are
// reinterpreted as exponents by genCrownToN, which is a least-squares fit of
// genSuper against the genRing this replaces. See 60b_gen_loft.js for the fit
// table and for why the residual at crown = 0 is large on purpose.
function genRing(theta, halfW, halfD, crownT, crownS) {
  // the proud-former scale is blended by the SAME smoothstep genSuper uses on
  // the exponent — with max(0, cy) the two disagreed at the waterline, which is
  // precisely where a step in the section reads worst
  const s = Math.max(0, CORE_MATH.cos(theta));
  const k = genCrownScale(crownS + (crownT - crownS) * s * s * (3 - 2 * s));
  return genSuper(theta, halfW * k, halfD * k,
                  genCrownToN(crownT), genCrownToN(crownS));
}

// A member drawn between two nodes has to STRETCH with them. Otherwise the
// suspension travel it exists to show slides the whole leg down instead of
// compressing it, and the leg parts company with both the axle and the
// airframe. So the sweep helpers take their influence as a FUNCTION of position
// along the sweep as well as a fixed array.
const genInfl = infl => (typeof infl === 'function' ? infl : () => infl);
const genSpanInfl = (a, b) => t => [[a, 1 - t], [b, t]];

// generic swept tube, used for the engine block's cylinders and shaft
function genTubeInto(M, A, C, r, seg, infl, B) {
  const ax = genV3.norm(genV3.sub(C, A));
  const up = Math.abs(ax[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const e1 = genV3.norm(genV3.cross(ax, up)), e2 = genV3.cross(ax, e1);
  const IN = genInfl(infl);
  const rings = [A, C].map((base, s) => {
    const row = [];
    for (let h = 0; h <= seg; h++) {
      const a = 2 * Math.PI * (h % seg) / seg;
      const off = genV3.add(genV3.mul(e1, r * CORE_MATH.cos(a)), genV3.mul(e2, r * CORE_MATH.sin(a)));
      row.push(M.v(B(genV3.add(base, off)), h / seg, s, IN(s)));
    }
    return row;
  });
  for (let h = 0; h < seg; h++)
    M.quad(rings[0][h], rings[0][h+1], rings[1][h+1], rings[1][h]);
  // The two caps face OPPOSITE ways, so they cannot share a winding. Both used
  // to be wound the C end's way, which left every A-end cap in the aeroplane
  // lit from inside — invisible on the engine cylinders it was written for
  // (they are buried in the block) and not invisible at all on a gear leg.
  for (const [row, base, s] of [[rings[0], A, 0], [rings[1], C, 1]]) {
    const c = M.v(B(base), 0.5, 0.5, IN(s));
    for (let h = 0; h < seg; h++)
      if (s) M.tri(c, row[h], row[h+1]); else M.tri(c, row[h+1], row[h]);
  }
}

// Revolved solid about an axle. `sect` is [[r/R, w/halfW], ...] walked from one
// side to the other; a row at r = 0 collapses to a single apex vertex, which is
// how the hub caps itself.
//
// UV is the point of this helper. u = angle around the wheel, v = ARC LENGTH
// along the section, normalised — so a texture drawn for it appears exactly as
// drawn: a band at v = 0.5 is the crown, a band near v = 0 or 1 is a sidewall,
// and neither stretches. The wheel this replaced put v = 0 on one flat face and
// v = 1 on the other, so both sidewalls were a single texel row smeared over a
// triangle fan and nothing could be painted on them at all.
//
// Winding: (b-a) runs +angle and (c-a) runs +section, which puts the computed
// normal outward. Getting it backwards leaves the wheel lit from inside.
function genRevolveInto(M, c, axis, R, halfW, sect, seg, infl, B) {
  const ax = genV3.norm(axis);
  const up = Math.abs(ax[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const e1 = genV3.norm(genV3.cross(ax, up)), e2 = genV3.cross(ax, e1);
  const L = [0];
  for (let i = 1; i < sect.length; i++)
    L.push(L[i-1] + Math.hypot((sect[i][0] - sect[i-1][0]) * R,
                               (sect[i][1] - sect[i-1][1]) * halfW));
  const tot = L[L.length - 1] || 1;
  const rows = sect.map((s, i) => {
    const rr = s[0] * R, base = genV3.add(c, genV3.mul(ax, s[1] * halfW)), v = L[i] / tot;
    if (rr < 1e-6) return { apex: M.v(B(base), 0.5, v, infl) };
    const row = [];
    for (let h = 0; h <= seg; h++) {
      const a = 2 * Math.PI * (h % seg) / seg;
      row.push(M.v(B(genV3.add(base,
        genV3.add(genV3.mul(e1, rr * CORE_MATH.cos(a)), genV3.mul(e2, rr * CORE_MATH.sin(a))))),
        h / seg, v, infl));
    }
    return { row };
  });
  for (let i = 0; i < rows.length - 1; i++) {
    const A = rows[i], C = rows[i+1];
    for (let h = 0; h < seg; h++) {
      // `!= null`, not truthiness: an apex is a vertex INDEX and the hub's first
      // one is index 0
      if (A.apex != null) M.tri(A.apex, C.row[h+1], C.row[h]);
      else if (C.apex != null) M.tri(C.apex, A.row[h], A.row[h+1]);
      else M.quad(A.row[h], A.row[h+1], C.row[h+1], C.row[h]);
    }
  }
}

// Swept RECTANGULAR section, for the spring-steel gear leg. A leaf spring is a
// flat tapered bar and nothing else reads as one: half-dimensions are given at
// both ends so it tapers. The broad face comes out perpendicular to the leg and
// horizontal, which puts it fore-and-aft on a main leg (a Cessna leg, bending
// vertically) and across the aeroplane on a tailwheel leg (which is also right
// — one rule, both correct).
function genBladeInto(M, A, C, w0, t0, w1, t1, infl, B) {
  const ax = genV3.norm(genV3.sub(C, A));
  const up = Math.abs(ax[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const e1 = genV3.norm(genV3.cross(ax, up));           // broad
  const e2 = genV3.cross(ax, e1);                       // thin
  const CN = [[-1, -1], [1, -1], [1, 1], [-1, 1]];      // +angle order, as the revolve
  const IN = genInfl(infl);
  const rows = [[A, w0, t0], [C, w1, t1]].map(([base, w, t], s) =>
    CN.map(([su, sv], i) => M.v(B(genV3.add(base,
      genV3.add(genV3.mul(e1, su * w), genV3.mul(e2, sv * t)))), i / 4, s, IN(s))));
  for (let i = 0; i < 4; i++)
    M.quad(rows[0][i], rows[0][(i+1)%4], rows[1][(i+1)%4], rows[1][i]);
  M.quad(rows[0][3], rows[0][2], rows[0][1], rows[0][0]);
  M.quad(rows[1][0], rows[1][1], rows[1][2], rows[1][3]);
}

// The bungee wrap: a revolve about the LEG axis whose radius ripples, so one
// ripple is one turn of cord. Built rather than tabled because the turn count
// is the only thing that makes it read as cord.
// The valleys must stay OUTSIDE the leg they wrap — measured on screen, at
// 0.72 +- 0.28 of a 1.15 r0 wrap they dipped just inside the 0.55 r0 tube, so
// the steel showed through between the turns and the whole wrap read as a chain
// of pale beads instead of dark cord. 0.80 +- 0.20 of 1.30 r0 keeps the tightest
// turn at 0.78 r0, comfortably clear.
function genBungeeSect(turns) {
  const pts = [], n = turns * 4;
  for (let i = 0; i <= n; i++)
    pts.push([0.80 + 0.20 * CORE_MATH.cos(2 * Math.PI * turns * (i / n) - Math.PI),
              -1 + 2 * (i / n)]);
  return pts;
}

// THE SUSPENSION IS VISIBLE. Bungee, spring steel and oleo were three numbers
// with identical geometry — "springing has no visual feedback" — and they are
// three completely different pieces of hardware. A = the axle end, C = the
// airframe end; `rb` is the gear tube radius everything is sized against.
// Returns the mesh the cord (if any) went into, so the caller can group it.
function genGearLegInto(steel, rubber, A, C, kind, rb, nA, nC, B) {
  const d = genV3.sub(C, A), L = Math.hypot(d[0], d[1], d[2]);
  const at = t => genV3.add(A, genV3.mul(d, t));
  // the sweep helpers take t along their own span, which has to be remapped
  // onto the leg's when a piece covers only part of it
  const span = genSpanInfl(nA, nC);
  const part = (t0, t1) => t => span(t0 + (t1 - t0) * t);
  if (kind === 'spring') {
    // 76 mm x 20 mm at the top, tapering to 58 x 13 at the axle — a Cessna leg
    genBladeInto(steel, A, C, 1.15*rb, 0.28*rb, 1.60*rb, 0.42*rb, span, B);
  } else if (kind === 'oleo') {
    // two stages with a visible step: the piston below, the cylinder above it
    genTubeInto(steel, A, at(0.52), 0.62*rb, 8, part(0, 0.52), B);
    genTubeInto(steel, at(0.45), C, 1.05*rb, 8, part(0.45, 1), B);
  } else {
    // a thin steel leg with the cord wrapped round it, low down where it shows
    genTubeInto(steel, A, C, 0.55*rb, 8, span, B);
    // the wrap rides at one point on the leg rather than stretching along it:
    // it spans a third of the leg and its own stretch is under a millimetre
    const c0 = 0.10, c1 = 0.46;
    genRevolveInto(rubber, at(0.5*(c0+c1)), d, 1.30*rb, 0.5*(c1-c0)*L,
                   genBungeeSect(4), 10, span(0.5*(c0+c1)), B);
  }
}

// axis-aligned box, for the crankcase
function genBoxInto(M, lo, hi, infl, B) {
  const V = [];
  for (const x of [lo[0], hi[0]]) for (const y of [lo[1], hi[1]]) for (const z of [lo[2], hi[2]])
    V.push(M.v(B([x, y, z]), (x === lo[0] ? 0 : 1), (y === lo[1] ? 0 : 1), infl));
  // index bits: x*4 + y*2 + z
  const q = (a, b, c, d) => M.quad(V[a], V[b], V[c], V[d]);
  q(0,1,3,2); q(4,6,7,5); q(0,4,5,1); q(2,3,7,6); q(0,2,6,4); q(1,5,7,3);
}

// ONE BEAM, DRAWN (G67.1). Lifted out of genSkin's beam loop unchanged, so
// the WING'S LIFT STRUTS can be drawn by genWing without a second copy of the
// streamline section living anywhere. The loop above it still decides WHICH
// mesh a beam belongs in — that decision is about the aeroplane, not about
// the tube — and hands it in.
function genBeamInto(M, b, N, B) {
  const w1 = i => [[i, 1]];
    const A = N[b.a].p, C = N[b.b].p;
    const ax = genV3.norm(genV3.sub(C, A));
    const up = Math.abs(ax[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let e1 = genV3.norm(genV3.cross(ax, up)), e2 = genV3.cross(ax, e1);
    // 9 mm across for a wire: still about twice a real tie rod, so it reads at
    // distance, but 12 mm left the tailwheel looking braced by scaffolding poles
    // STRUT-OPTIONS (2026-11-10): a round lift strut (b.round, the wing's 'strut section' row) is a tube of the drag's
    // own diameter, and a jury strut (b.strut 'jury') the jury's frontal; absent, the lines they always were
    const r = b.vis === 'wire' ? 0.0045
      : b.round ? 0.5 * (b.strut === 'jury' ? GEN_STRUT_OPT.juryT : GEN_STRUT_OPT.tubeD)
      : GEN_TUBE_R[b.cls] * (b.ext ? 1.15 : 1);
    // Only a wing's external member is a lift strut. Every `vis === 'wire'` beam
    // 61_gen_frame.js emits is `cls: 'gear'`, so no wire reaches this branch.
    const lift = !b.round && b.ext && (b.cls === 'wing' || b.cls === 'cabane' || b.cls === 'interplane');
    if (lift) {
      // chord fore-and-aft: body x, projected perpendicular to the strut axis
      const d = ax[0];
      e1 = genV3.norm([1 - ax[0] * d, -ax[1] * d, -ax[2] * d]);
      e2 = genV3.norm(genV3.cross(ax, e1));
    }
    const SEG = lift ? GEN_STRUT_SECT.length : 8;
    const cw = 3.6 * r;
    const off = h => lift
      ? genV3.add(genV3.mul(e1, (GEN_STRUT_SECT[h][0] - 0.40) * cw),
                  genV3.mul(e2, GEN_STRUT_SECT[h][1] * cw))
      : genV3.add(genV3.mul(e1, r * CORE_MATH.cos(2 * Math.PI * h / SEG)),
                  genV3.mul(e2, r * CORE_MATH.sin(2 * Math.PI * h / SEG)));
    const ring = [];
    for (let s = 0; s < 2; s++) {
      const nd = s ? b.b : b.a, base = s ? C : A, row = [];
      for (let h = 0; h < SEG; h++)
        row.push(M.v(B(genV3.add(base, off(h))), h / SEG, s, w1(nd)));
      ring.push(row);
    }
    for (let h = 0; h < SEG; h++)
      M.quad(ring[0][h], ring[0][(h+1)%SEG], ring[1][(h+1)%SEG], ring[1][h]);
    for (const s of [0, 1]) {
      const row = ring[s], nd = s ? b.b : b.a;
      const c0 = M.v(B(s ? C : A), 0.5, 0.5, w1(nd));
      for (let h = 0; h < SEG; h++)
        if (s) M.tri(c0, row[h], row[(h+1)%SEG]);
        else   M.tri(c0, row[(h+1)%SEG], row[h]);
    }
}

// THE PAINTED ROW, once. Nine groups wear the aeroplane's livery — the
// covering, four wing surfaces and four tail surfaces — and until G67.1 came
// to split this file they were nine identical object literals, which is nine
// places to change the day the paint gains a coat. It is a function of the
// spec because that is all it ever was.
const genPaintRow = S => ({ tex: 'paint', color: S.paint.base, nrm: 'bump',
                            nrmScale: 0.9, mr: 'mr',
                            rough: 1 - S.paint.gloss });

// ---------------------------------------------------------------------------
// THE WING (G67.1) — the one half of this file the cage never replaced
// ---------------------------------------------------------------------------
// `_cage_wing.js` builds the wing of every cage build — the aeroplane that
// FLIES — out of this code: the covering, the tips, the ailerons, the flaps,
// the carry-through and the pitot mast. So when G67.1 came to retire the old
// generated skin it found the wing living inside it, and the answer is this:
// the wing becomes a thing of its own that both callers use, rather than a
// stretch of a 2600-line function that only one of them can reach.
//
// IT IS A MOVE, NOT A REWRITE, and that distinction is the whole risk of the
// chantier: a wing that came out three millimetres thinner, or with its rib
// stations off by one, or with its UV zone shifted (which is where G68.1's
// surface field comes from) would look completely normal and be wrong. Every
// line below is the line that was in genSkin. `tools/_wing_split.js` froze
// thirteen wings as digests over every position, every uv and every binding
// weight BEFORE the move and compares after — and it is negative-verified: a
// one-millimetre nudge on a single vertex fails it on every case.
//
// The caller hands over the meshes to write into, because the wing shares two
// of them with the fuselage — its covering goes in `skin` beside the body's,
// and a GLASS carry-through goes in `canopy` beside the windscreen's — and
// that sharing is the reason the split is a seam rather than a cut. What
// comes back is the handful of numbers the rest of genSkin still needs: the
// hinge fractions and band ends, which the control-surface hinge table reads.
function genWingInto(def, out) {
  const S = def.spec, P = def.parts, N = def.nodes;
  const B = out.B, skin = out.skin, pitot = out.pitot, canopy = out.canopy;
  const CTRL_MESH = out.ctrl;
  // G185: WHICH PLANE. The loft reads its plane's own spec (W), its own spar
  // record (PP: stations, roots, ribs, chord law) and its own controls; a
  // monoplane's plane 0 reads exactly what it always read, so its emission
  // is byte-identical (GATE WINGSPLIT). `out.plane` picks the plane; the
  // second plane's control-surface groups carry a '2'.
  const kPl = out.plane | 0;
  const W = S.wings[kPl] || S.wings[0];
  const PP = (P.planes && P.planes[kPl]) || P;
  const semiK = kPl === 0 ? S.geom.semi : (PP.semi != null ? PP.semi : 0.5 * W.span);
  const CTL = kPl === 0 ? S.controls
            : (W.controls || { aileron: { span: 0, chord: 0.22 }, flap: { type: 'none', span: 0.5, chord: 0.2 } });
  const GSFX = kPl ? String(kPl + 1) : '';
  // ---- 3. wing --------------------------------------------------------
  // A section at every spar station, lofted along the span. Chordwise position
  // is affine on the two spar nodes (the spars ARE the chord frame, so the
  // weights are exact and extrapolate past LE and TE); the thickness offset is
  // a rest-frame constant, which is what `base` carries.
  const af = genAirfoil(W.naca);
  const sparF = PP.sparFront, sparR = PP.sparRear;
  const kOf = xc => (xc - sparF) / (sparR - sparF);
  // Hinge lines follow the chords the player actually set, so a 30% aileron
  // LOOKS like a 30% aileron. The flap band is inboard, the aileron outboard,
  // and clampSpec has already guaranteed the gap between them.
  const aStart = (1 - CTL.aileron.span) * semiK;
  const AIL_HINGE = 1 - CTL.aileron.chord;
  const FLAP_ON = GEN_FLAPS[CTL.flap.type].dCl > 0;
  const fEnd = FLAP_ON ? CTL.flap.span * semiK : -1;
  const FLAP_HINGE = 1 - CTL.flap.chord;
  // sidAt: which control surface this station belongs to, or 0. Outboard of
  // aStart is aileron, inboard of fEnd is flap; the hinge fraction differs
  // between them, so the caller passes both and the section picks per vertex.
  // A section from arbitrary spar POINTS with arbitrary influence lists, so a
  // row can sit between spar stations. The node weights are the chordwise blend
  // times the spanwise one, which is exactly what the loft was already doing at
  // the stations themselves — subdividing adds resolution on the same ruled
  // surface and moves no geometry.
  // `pts` is the chord-fraction contour to map — genAfSeg over whatever range
  // this piece needs. It USED to ignore its last argument and always map the
  // full aerofoil `af`, which is how the cut silently did nothing: the fixed
  // skin and the control surface were both built full-chord, so the aeroplane
  // grew a second wing that rotated. Measured: both spanned x -0.492..1.108.
  const wingSectionAt = (pF, pR, wF, wR, chord, pts) => {
    const ch = genV3.norm(genV3.sub(pR, pF));                 // LE -> TE
    // The section's thickness axis must point UP on BOTH wings. Deriving it
    // from the wing's own z sign flipped it on the left, so the aerofoil was
    // built upside down on one side — visible as a mirrored camber, and the
    // centre section came out twisted between the two.
    let nrm = genV3.norm(genV3.cross(ch, [0, 0, 1]));
    if (nrm[1] < 0) nrm = genV3.mul(nrm, -1);
    return (pts || af).map(([xc, yc]) => {
      const base = genV3.add(pF, genV3.mul(ch, (xc - sparF) * chord));
      const p = genV3.add(base, genV3.mul(nrm, yc * chord));
      const k = kOf(xc);
      const infl = [];
      for (const [i2, w2] of wF) if (w2 > 1e-6) infl.push([i2, (1 - k) * w2]);
      for (const [i2, w2] of wR) if (w2 > 1e-6) infl.push([i2, k * w2]);
      return { p, infl, u: xc };
    });
  };
  // `flip` reverses the winding. The left wing is the mirror of the right, so
  // the same index pattern traverses it the other way round and every triangle
  // ends up facing inward — the surface renders (materials are DoubleSide) but
  // computeVertexNormals then lights that whole wing from the wrong side.
  const wingSection = (nF, nR, chord) =>
    wingSectionAt(N[nF].p, N[nR].p, [[nF, 1]], [[nR, 1]], chord, af);

  // (plane 0's only — a biplane carries one pitot)
  if (kPl === 0) {
  // ---- 3a. PITOT MAST, on the wing's lower skin ------------------------
  // It hangs UNDER the wing, so its root has to be a point on the lower
  // SURFACE. It used to be a hardcoded 0.10 m below a front-spar NODE, and a
  // spar node is inside the wing: how far inside depends on the aerofoil's
  // thickness at that chord station, which moves with `naca`, `chord` and
  // taper. So the constant was right for exactly one aeroplane — thin the
  // section or lengthen the chord and the mast floated clear of the skin or
  // disappeared up into it.
  //
  // The fix is the same rule the glazing follows: put the part ON the emitted
  // surface rather than near it. `wingSectionAt` with a single lower-surface
  // point from the very evaluator the loft uses returns both the position and
  // the node weights, so the mast is attached by construction and flexes with
  // the wing instead of being fitted to it.
  {
    const i = Math.min(1, PP.wf.L.F.length - 1);
    const nF = PP.wf.L.F[i], nR = PP.wf.L.R[i];
    // chordwise station of the mast: well aft of the leading edge, so it is
    // clear of the LE radius and sits on a part of the section that is
    // genuinely flat-ish whatever the aerofoil
    const XC = 0.35;
    const chord = PP.chordAt(Math.abs(N[nF].p[2]));
    const root = wingSectionAt(N[nF].p, N[nR].p, [[nF, 1]], [[nR, 1]], chord,
                               [genAfEval(W.naca).lo(XC)])[0];
    // the mast drops a fixed distance below the skin, and the probe runs
    // forward from its foot into clean air ahead of the leading edge.
    // G468 (playtest item 52, the white pieces under build (4)'s wing):
    // 0.22 m of drop was twice a real mast - a 172's stands ~0.10 m under
    // the skin with the tube ~0.20 m forward - and read as a strut. Real
    // proportions now, the mast raked 20 deg forward as the fitting is.
    const DROP = 0.11, REACH = 0.20;
    const foot = [root.p[0] - DROP * 0.36, root.p[1] - DROP, root.p[2]];
    // a raked tube's rim cuts the skin by r sin(rake) (3 mm, GATE CLIP allows
    // 1.5): the mast starts 6 mm down its own axis, under the skin's line
    const dm = Math.hypot(foot[0] - root.p[0], foot[1] - root.p[1]) || 1;
    const top = [root.p[0] + (foot[0] - root.p[0]) * 0.006 / dm,
                 root.p[1] + (foot[1] - root.p[1]) * 0.006 / dm, root.p[2]];
    genTubeInto(pitot, top, foot, 0.009, 8, root.infl, B);
    genTubeInto(pitot, foot, [foot[0] - REACH, foot[1], foot[2]], 0.010, 8,
                root.infl, B);
  }
  }
  // the loft pair is module-level now (G67.1) so the wing can take them with
  // it and the empennage can go on using them; `B` is the only thing they
  // closed over, so it becomes the last argument and nothing else changes.
  const emitLoft = (rows, mesh, vOf, flip, close) =>
    genEmitLoft(rows, mesh, vOf, flip, close, B);
  const capLoft = genCapLoft;
  const TIP = genTipOf(W);          // (HULL-B26: the kind, with the tip's own length / drop / fullness)
  // ---- 3b. the wing, and its control surfaces as SEPARATE MESHES ----------
  // The fixed skin is lofted over [0..hinge] and each surface over [hinge..1].
  // They are different groups, so a surface is a rigid body with a pivot and an
  // axis — the viewer turns the MESH. Nothing is deformed, so nothing outside
  // the surface can be dragged along by it (the rounded tip used to swing with
  // the aileron because it happened to carry the aileron's vertex tag).
  // chordwise points: fixed part / control surface. The fixed panels used
  // to loft at 9 while the centre carry-through lofts the full genAirfoil
  // contour at GEN_AF = 22 — a visible resolution cliff at the root rib
  // (user, G43: "make the wing as detailed as the center"). The panels
  // now match the centre's own sampling; the surfaces take the same
  // density over their ~0.3 chord. Display resolution only: the loft is
  // ruled on the same spar frames and the node weights are built the
  // same way, so nothing physical moves.
  const NAF = GEN_AF, NSURF = 7;
  for (const [side, fw] of [[1, PP.wf.R], [-1, PP.wf.L]]) {
    const sd = side > 0 ? 'R' : 'L';
    const zAll = [PP.zRoot, ...PP.zs];
    const zAilEnd = W.tipR > 1e-6 ? W.tipZ : zAll[zAll.length - 1];
    // which surface owns a station, and where its hinge is
    const bandAt = z => {
      if (z > aStart - 1e-6 && z < zAilEnd + 1e-6) return { n: 'ail', h: AIL_HINGE };
      if (FLAP_ON && z < fEnd + 1e-6 && z > PP.zRoot - 1e-6) return { n: 'flap', h: FLAP_HINGE };
      return null;
    };
    // spar frame at an arbitrary z, and a section over any chord range
    const frameAt = z => {
      let b2 = 0;
      while (b2 < zAll.length - 2 && z > zAll[b2 + 1]) b2++;
      const z0 = zAll[b2], z1 = zAll[b2 + 1];
      const t = Math.max(0, Math.min(1, (z - z0) / Math.max(1e-9, z1 - z0)));
      const F0 = fw.F[b2], F1 = fw.F[b2 + 1], R0 = fw.R[b2], R1 = fw.R[b2 + 1];
      const lerp = (a3, b3) => [a3[0] + (b3[0]-a3[0])*t, a3[1] + (b3[1]-a3[1])*t,
                                a3[2] + (b3[2]-a3[2])*t];
      const pF = lerp(N[F0].p, N[F1].p), pR = lerp(N[R0].p, N[R1].p);
      // AN ELLIPTIC WING'S SPARS WALK A CURVE (genPlanLaw's xoff): between two
      // spar stations the drawn section rides the law, not the chord between
      // the nodes, or every outer bay's leading edge kinks (display only: the
      // influences stay the nodes')
      if (PP.ell && PP.xFat && PP.xRat) {
        const zs0 = N[F0].p[2] * side, zs1 = N[F1].p[2] * side;
        const lin = PP.xFat(zs0) + (PP.xFat(zs1) - PP.xFat(zs0)) * t;
        const linR = PP.xRat(zs0) + (PP.xRat(zs1) - PP.xRat(zs0)) * t;
        pF[0] += PP.xFat(z) - lin; pR[0] += PP.xRat(z) - linR;
      }
      // TIP-TE (proto 17 Nov): the bow's chord closes from the leading edge only - both spar points slid aft along the
      // chord by tipTE x (1 - sparF) x (the joint's chord - this one), so the trailing edge holds its line to the tip
      const cZ = PP.chordAt(z);
      if (W.tipTE > 0 && W.tipR > 1e-6 && z > W.tipZ + 1e-6) {
        const cJ = PP.chordAt(W.tipZ), d = genV3.norm(genV3.sub(pR, pF)), s2 = W.tipTE * (1 - sparF) * (cJ - cZ);
        for (const q of [pF, pR]) { q[0] += d[0] * s2; q[1] += d[1] * s2; q[2] += d[2] * s2; }
      }
      return { pF, pR,
               wF: [[F0, 1-t], [F1, t]], wR: [[R0, 1-t], [R1, t]],
               chord: cZ };
    };
    const secAt = (z, a, b, n, pts) => {
      const f = frameAt(z);
      const row = wingSectionAt(f.pF, f.pR, f.wF, f.wR, f.chord,
                                pts || genAfSeg(W.naca, a, b, n));
      row.z0 = z;          // rows get duplicated at band ends, so carry the station
      return row;
    };
    // G237: THE TWO SECTIONS THE HINGE MADE. The rigging gap is millimetres
    // of real clearance, so as a CHORD FRACTION it is wider where the chord
    // is short — a tapered wing's cove opens up towards the tip, which is
    // what a rigged aeroplane does. Every fixed row carries the same point
    // count whether or not a surface lives at its station (genAfSegCove), so
    // the loft is unchanged in shape and one longer in the ring.
    const ARCN = Math.max(2, (GEN_HINGE && GEN_HINGE.arcN) | 0 || 6);
    const gapAt = z => (GEN_HINGE ? GEN_HINGE.gap : 0.004)
                       / Math.max(0.05, PP.chordAt(z));
    // G244: the trailing-edge curb is millimetres of real edge, so as a chord
    // fraction it is bigger on a short chord — the same reasoning as the gap
    const curbAt = z => (GEN_EDGE ? GEN_EDGE.curb : 0.007)
                        / Math.max(0.05, PP.chordAt(z));
    const fixSec = (z, h) =>
      secAt(z, 0, h, NAF, genAfSegCove(W.naca, h, NAF, ARCN, gapAt(z), curbAt(z)));
    const surfSec = (z, hf) =>
      secAt(z, hf, 1, NSURF, genAfSegNose(W.naca, hf, NSURF, ARCN, gapAt(z), curbAt(z)));
    // ---- station list: spar stations + surface edges, then subdivided ----
    const brk = zAll.slice();
    for (const zb of [fEnd, aStart, zAilEnd])
      if (zb > zAll[0] + 1e-3 && zb < zAll[zAll.length-1] - 1e-3) brk.push(zb);
    // EXTRA LOOP CUTS (G189, the user: "the lights within the wings are now
    // constrained to 1 spar length, it's too much, we should be able to set
    // it up much narrower, even if that means adding loop cuts to the
    // wing"). `W.cuts` is a list of spanwise stations (metres from the
    // centreline) the loft must put a row at — the lamp bay's two edges —
    // so a cut between two spar stations lands on real geometry instead of
    // snapping to the nearest existing row. A cut within 30 mm of a row the
    // loft already has snaps to that row rather than making a sliver strip.
    // Display topology only: the spars, ribs and node weights are the same.
    for (const zc of (Array.isArray(W.cuts) ? W.cuts : []))
      if (isFinite(zc) && zc > zAll[0] + 0.03 && zc < zAll[zAll.length-1] - 0.03
          && !brk.some(zb => Math.abs(zb - zc) < 0.03)) brk.push(zc);
    brk.sort((a2, b2) => a2 - b2);
    const zBrk = brk.filter((v, i) => i === 0 || v - brk[i-1] > 1e-3);
    const zStraight = W.tipR > 1e-6 ? W.tipZ : zAll[zAll.length - 1];
    const zEnd = zBrk.filter(v => v < zStraight - 1e-3).concat([zStraight]);
    const zs2 = [];
    for (let i = 0; i < zEnd.length - 1; i++)
      for (let sg = (i === 0 ? 0 : 1); sg <= GEN_WSEG; sg++)
        zs2.push(zEnd[i] + (zEnd[i+1] - zEnd[i]) * sg / GEN_WSEG);
    // AN ELLIPTIC WING's outer chord falls fastest at the tip: rows stepped in
    // angle over the outer half, as the bow's are, so the curve is drawn
    if (PP.ell) {
      const zE = zAll[zAll.length - 1], zA = zAll[0] + 0.5 * (zE - zAll[0]), nE = 14;
      for (let i = 1; i < nE; i++) {
        const ze = zA + (zE - zA) * CORE_MATH.sin((Math.PI / 2) * i / nE);
        if (!zs2.some(v => Math.abs(v - ze) < 0.02)) zs2.push(ze);   // a band edge keeps its own row
      }
      zs2.sort((a2, b2) => a2 - b2);
    }
    // THE BOW, stepped in angle (see G4.3): all curvature, no control surface
    if (W.tipR > 1e-6) {
      // (HULL-B26: a tip bent deeper than the kind's or made fuller carries more rows, so the bend is a curve)
      const nA = Math.max(2, TIP.arc | 0) + ((TIP.droop || 0) > 0.15 || (TIP.full || 1) > 1 ? 10 : 0), thMax = (Math.PI/2) * 0.965;
      for (let i = 1; i <= nA; i++) zs2.push(W.tipZ + W.tipR * CORE_MATH.sin(thMax * i / nA));
    }
    // ---- fixed skin: cut at the hinge wherever a surface lives ----
    const flip = side < 0;
    // EDGE LOOPS AT THE BAND ENDS. A cut row next to a full-chord row lofts as
    // a RAMP from the hinge line out to the trailing edge, so every band end
    // came out as a triangular wedge instead of a straight cut. (The root end
    // looked right only because the flap band starts at the first station and
    // has no neighbour to ramp from.) Emitting the boundary station TWICE —
    // once with each neighbour's chord range — turns that ramp into a
    // zero-width step, which is the vertical end wall of the cutout: the rib
    // face at the end of a real aileron.
    // The wall belongs to the station INSIDE the band (h !== 1), or the cutout
    // runs a subdivision past the surface that fills it — measured, a flap
    // ending at 2.50 left the wing open to 2.80.
    const hOf = z => { const b = bandAt(z); return b ? b.h : 1; };
    const fixRows = [];
    for (let i = 0; i < zs2.length; i++) {
      const z = zs2[i], h = hOf(z), inBand = Math.abs(h - 1) > 1e-9;
      const starts = inBand && i > 0 && Math.abs(hOf(zs2[i-1]) - h) > 1e-9;
      const ends = inBand && i < zs2.length - 1 && Math.abs(hOf(zs2[i+1]) - h) > 1e-9;
      // Each wall row is emitted TWICE. Rows do not share vertices, but a
      // single boundary row would be shared between the wall strip and the
      // skin strip beside it, and computeVertexNormals then averages a
      // near-vertical face into a near-horizontal one — the dark smear that
      // showed up on every cutout corner. Doubling the row gives the wall its
      // own vertices; the strip between the pair has zero area and so
      // contributes no normal at all.
      if (starts) {
        fixRows.push(fixSec(z, hOf(zs2[i-1])));
        fixRows.push(fixSec(z, hOf(zs2[i-1])));
      }
      fixRows.push(fixSec(z, h));
      if (starts || ends) fixRows.push(fixSec(z, h));
      if (ends) {
        fixRows.push(fixSec(z, hOf(zs2[i+1])));
        fixRows.push(fixSec(z, hOf(zs2[i+1])));
      }
    }
    // G2820: THE DROOPED TIP. HULL-B26 (the user, 5 Nov: "take the existing
    // wingtips, start from that very shape and modify it elegantly"): the bow
    // BENDS as one piece instead of sliding down - each of its rows rolled
    // about the path genTipBend lays from the joint (60_gen_spec: no kink at
    // the joint, the end a straight blade, `droop` tip chords down), its
    // section thickened by genTipFat about its own mid-line (the tip's
    // fullness), the node influences untouched (it rides the tip's spar
    // nodes as it did). The straight wing and every surface end inboard of
    // the joint are untouched; the buoyant tip the boat floats on is this
    // same shape (genTipBuoyTable)
    if ((TIP.droop > 0 || (TIP.full || 1) > 1) && W.tipR > 1e-6) {
      const f0 = frameAt(W.tipZ), cT = PP.chordAt(W.tipZ);
      const ch = genV3.norm(genV3.sub(f0.pR, f0.pF));
      let up = genV3.norm(genV3.cross(ch, [0, 0, 1])); if (up[1] < 0) up = genV3.mul(up, -1);
      const out = genV3.mul(genV3.norm(genV3.cross(ch, up)), side), O = f0.pF;
      const BD = genTipBend(W.tipR, (TIP.droop || 0) * cT), sgU = TIP.up ? -1 : 1;   // (HULL-B54: up - th and Y mirrored)
      for (const row of fixRows) {
        if (!(row.z0 > W.tipZ + 1e-6)) continue;
        const s0 = row.z0 - W.tipZ, th = sgU * BD.th(s0), cth = CORE_MATH.cos(th), sth = CORE_MATH.sin(th);
        const fat = genTipFat(TIP.full, s0, W.tipR);
        const loc = row.map(pt => { const d = genV3.sub(pt.p, O); return [genV3.dot(d, ch), genV3.dot(d, up), genV3.dot(d, out) - s0]; });
        let vLo = Infinity, vHi = -Infinity; for (const q of loc) { vLo = Math.min(vLo, q[1]); vHi = Math.max(vHi, q[1]); }
        const vm = 0.5 * (vLo + vHi), Z = BD.Z(s0), Y = sgU * BD.Y(s0);
        row.forEach((pt, i) => {
          const [a, v, w] = loc[i], v2 = vm + (v - vm) * fat;
          // p = O + a ch + (Z + w) out + Y up + v2 (up cos th + out sin th)
          pt.p = genV3.add(genV3.add(genV3.add(O, genV3.mul(ch, a)), genV3.mul(out, Z + w + v2 * sth)), genV3.mul(up, Y + v2 * cth));
        });
      }
    }
    if (TIP.fin > 0) {
      // G468: A BLENDED WINGLET (playtest item 41). The old winglet was the
      // last bow row copied straight up by 0.42 c - a band. This is the
      // shape every blended winglet has: from the last full station the
      // section rolls through a transition RADIUS (0.30 c) up to a cant of
      // 75 deg (15 off the vertical), then runs straight to `fin` tip chords
      // of height; the leading edge sweeps aft 35 deg as it climbs and the
      // chord tapers to 0.35 of the tip's at the top. Eight rows on the
      // path, each the tip station's own aerofoil rebuilt in a rotated
      // frame (the thickness axis rolls from up to inboard with the cant),
      // the node influences the tip station's, so the blade rides the spar
      // ends. Display only: the planform (chordAt) ends at the tip, so no
      // strip lifts and no rib weighs where the winglet stands.
      const zW = zStraight, f = frameAt(zW);
      const ch = genV3.norm(genV3.sub(f.pR, f.pF));
      let up = genV3.norm(genV3.cross(ch, [0, 0, 1]));
      if (up[1] < 0) up = genV3.mul(up, -1);
      const c0 = f.chord, Hh = TIP.fin * c0;
      const R = 0.30 * c0, PHI = 75 * Math.PI / 180, LAM = 0.35, SW = Math.tan(35 * Math.PI / 180);
      const hArc = R * (1 - CORE_MATH.cos(PHI));
      const L = Math.max(0.05 * c0, (Hh - hArc) / CORE_MATH.sin(PHI));
      const sArc = R * PHI, sTot = sArc + L, NW = 8;
      const pts = genAfSegCove(W.naca, 1, NAF, ARCN, gapAt(zW), curbAt(zW));
      // the wall at the aileron's outboard end (the winglet is full chord)
      const hLast = hOf(zW);
      if (Math.abs(hLast - 1) > 1e-9) { fixRows.push(fixSec(zW, 1)); fixRows.push(fixSec(zW, 1)); }
      for (let i = 1; i <= NW; i++) {
        const s = sTot * i / NW;
        let phi, dy, dz;
        if (s <= sArc) { phi = s / R; dy = R * (1 - CORE_MATH.cos(phi)); dz = R * CORE_MATH.sin(phi); }
        else { phi = PHI; dy = hArc + (s - sArc) * CORE_MATH.sin(PHI); dz = R * CORE_MATH.sin(PHI) + (s - sArc) * CORE_MATH.cos(PHI); }
        const cT = c0 * (1 - (1 - LAM) * (s / sTot));
        // the section's frame on the path: the LE swept aft, the thickness
        // axis rolled by the cant toward the inboard side
        const pF = genV3.add(genV3.add(f.pF, genV3.mul(ch, SW * dy)), [0, dy, side * dz]);
        const th = genV3.add(genV3.mul(up, CORE_MATH.cos(phi)), [0, 0, -side * CORE_MATH.sin(phi)]);
        const row = pts.map(([xc, yc]) => {
          const p = genV3.add(genV3.add(pF, genV3.mul(ch, (xc - sparF) * cT)), genV3.mul(th, yc * cT));
          const k = kOf(xc), infl = [];
          for (const [i2, w2] of f.wF) if (w2 > 1e-6) infl.push([i2, (1 - k) * w2]);
          for (const [i2, w2] of f.wR) if (w2 > 1e-6) infl.push([i2, k * w2]);
          return { p, infl, u: xc };
        });
        row.z0 = zW + dz;
        fixRows.push(row);
      }
    }
    // UV v is the TRUE span fraction, not the row index. Row-index v put the
    // paint's tip stripe wherever a loft happened to start, and once the
    // control surfaces became their own lofts each of them grew a stripe of its
    // own at its inboard end. Span fraction makes the paint continuous across
    // the cut, which is the point of cutting it there.
    const spanV = z => (z - PP.zRoot) / Math.max(1e-6, semiK - PP.zRoot);
    const ids = emitLoft(fixRows, skin, r => spanV(fixRows[r].z0), flip, true);
    capLoft([ids[0], ids[ids.length-1]], skin, flip);
    // ---- each surface: its own group, its own loft ----
    for (const [nm, gname, drive, sgnA, kA, drive2, sgn2] of [
      // da > 0 rolls right, which is right aileron DOWN (the solver raises that
      // wing's alpha). Signs re-measured after the cut became real: while the
      // "surface" was still a full-chord copy its centroid sat FORWARD of the
      // hinge, so every sign came out inverted and calibrated to the wrong body.
      // G237: `k` IS THE TRAVEL, and it is declared (GEN_TRAVEL). It was 1
      // radian on an aileron and 0.70 on a flap — 57 degrees of stick, which
      // no hinge and no horn could survive and which the cove is now sized
      // against.
      // G2820: DROOPING AILERONS answer the flap lever too, trailing edge
      // down as the flap goes, `droop` of a plain flap's travel
      ['ail',  'ail' + sd + GSFX,  'da', -1, genTravel('aileron'),
       W.stol && W.stol.droop > 0 ? 'flap' : null, W.stol && W.stol.droop > 0 ? -side : 0],
      ['flap', 'flap' + sd + GSFX, 'flap', -side,
       genTravel('flap', CTL.flap && CTL.flap.type), null, 0],
    ]) {
      const zz = zs2.filter(z => { const b = bandAt(z); return b && b.n === nm; });
      if (zz.length < 2) continue;
      const hf = nm === 'ail' ? AIL_HINGE : FLAP_HINGE;
      const M = genMesh();
      const rows = zz.map(z => surfSec(z, hf));
      const sIds = emitLoft(rows, M, r => spanV(zz[r]), flip, true);
      capLoft([sIds[0], sIds[sIds.length-1]], M, flip);
      // pivot on the hinge line at mid band, axis along it
      const zm = 0.5 * (zz[0] + zz[zz.length-1]);
      const hp = z => {
        const f = frameAt(z), E = genAfEval(W.naca);
        const u = E.up(hf), l = E.lo(hf), xc = 0.5*(u[0]+l[0]), yq = 0.5*(u[1]+l[1]);
        const ch = genV3.norm(genV3.sub(f.pR, f.pF));
        let nr = genV3.norm(genV3.cross(ch, [0,0,1])); if (nr[1] < 0) nr = genV3.mul(nr, -1);
        return genV3.add(genV3.add(f.pF, genV3.mul(ch, (xc - sparF) * f.chord)),
                         genV3.mul(nr, yq * f.chord));
      };
      const pA = hp(zz[0]), pB = hp(zz[zz.length-1]);
      // G239: A FOWLER LEAVES THE WING. The type's own `slide`/`drop` are
      // fractions of the SURFACE's chord — aft along the local chord line and
      // down along its normal — at full deflection. Published as a vector in
      // the emitted frame, so the viewer adds it to the hinge rotation and
      // nothing else has to know what a Fowler is. Every other flap and every
      // aileron leaves it null, which is what makes them plain hinges.
      let slide = null;
      if (nm === 'flap') {
        const FT = GEN_FLAPS[(CTL.flap && CTL.flap.type) || 'none'] || {};
        if (FT.slide > 0 || FT.drop > 0) {
          const f = frameAt(zm);
          const ch = genV3.norm(genV3.sub(f.pR, f.pF));
          let nr = genV3.norm(genV3.cross(ch, [0, 0, 1]));
          if (nr[1] < 0) nr = genV3.mul(nr, -1);
          const sc = (1 - hf) * f.chord;             // the surface's own chord
          const p0 = hp(zm);
          const p1 = genV3.add(p0, genV3.add(genV3.mul(ch, (FT.slide || 0) * sc),
                                             genV3.mul(nr, -(FT.drop || 0) * sc)));
          const a = B(p0), b2 = B(p1);
          slide = [b2[0] - a[0], b2[1] - a[1], b2[2] - a[2]];
        }
      }
      // G238: WHAT THE HARDWARE NEEDS TO KNOW, published with the surface.
      // The hinge is a LINE, not a point — a tapered or swept panel's hinge
      // rakes — and a bracket has to stand in the section's own plane, so the
      // two frame directions go with it. `r` is the nose radius the cove was
      // built to (metres): a hinge pin sits on the axis and a bracket has to
      // clear that cylinder. Nothing here is read by the flown model; it is
      // the drawing's own contract, and it lives with the geometry that
      // decided it rather than being measured back off the mesh.
      const fm = frameAt(zm);
      const chM = genV3.norm(genV3.sub(fm.pR, fm.pF));
      let nrM = genV3.norm(genV3.cross(chM, [0, 0, 1]));
      if (nrM[1] < 0) nrM = genV3.mul(nrM, -1);
      const o0 = hp(zm);
      const dirB = d => {
        const a = B(o0), b2 = B(genV3.add(o0, d));
        return genV3.norm([b2[0] - a[0], b2[1] - a[1], b2[2] - a[2]]);
      };
      const HG = genAfHinge(W.naca, hf, gapAt(zm));
      CTRL_MESH.push({ group: gname, mesh: M, pivot: B(hp(zm)),
        axis: genV3.norm(genV3.sub(B(pB), B(pA))),
        drive, sgn: sgnA, k: kA, drive2, sgn2, slide,
        ...(drive2 === 'flap' ? { k2: W.stol.droop * genTravel('flap', 'plain') } : {}),
        line: [B(pA), B(pB)], aft: dirB(chM), up: dirB(nrM),
        r: (HG.ok ? HG.r : 0) * fm.chord,
        chord: (1 - hf) * fm.chord, side,
        infl: frameAt(zm).wF });
    }
    // ---- AIRBRAKES (GEN_RULES.airbrake, wings[0].airbrake): THE PLATE, a moving group of its own ----------------------
    // A thin plate standing in the wing at mid-chord (between the spars, just aft of the main one), its top just under
    // the upper skin and its height `h` of the local chord below it; the handle (ctl.airbrake) slides it straight up
    // out of the skin by that height - published as a SLIDE along the section's up (the Fowler's contract, G239) and
    // no turn (k ~ 0). Its points ride the spar nodes as the loft's do. Plane 0's only, nothing without one.
    if (kPl === 0 && W.airbrake && W.airbrake.z1 > W.airbrake.z0) {
      const AB = W.airbrake, semiW = zAll[zAll.length - 1], E = genAfEval(W.naca), XC = 0.5, TH = 0.004;
      const zA = AB.z0 * semiW, zB = AB.z1 * semiW, zm = 0.5 * (zA + zB);
      const fr = z => { const f = frameAt(z), ch = genV3.norm(genV3.sub(f.pR, f.pF));
        let up = genV3.norm(genV3.cross(ch, [0, 0, 1])); if (up[1] < 0) up = genV3.mul(up, -1);
        const k = kOf(XC), infl = [];
        for (const [i2, w2] of f.wF) if (w2 > 1e-6) infl.push([i2, (1 - k) * w2]);
        for (const [i2, w2] of f.wR) if (w2 > 1e-6) infl.push([i2, k * w2]);
        return { f, ch, up, infl }; };
      const M = genMesh(), corner = [];
      for (const z of [zA, zB]) {
        const R = fr(z), c = R.f.chord, yTop = E.up(XC)[1] * c - 0.002, hP = AB.h * c;
        const base = genV3.add(R.f.pF, genV3.mul(R.ch, (XC - sparF) * c));
        const row = [];
        for (const [dx, dy] of [[-TH / 2, yTop], [TH / 2, yTop], [TH / 2, yTop - hP], [-TH / 2, yTop - hP]])
          row.push(M.v(B(genV3.add(genV3.add(base, genV3.mul(R.ch, dx)), genV3.mul(R.up, dy))), dx > 0 ? 1 : 0, dy === yTop ? 1 : 0, R.infl));
        corner.push(row);
      }
      // the box's four long faces and its two ends, both windings (a plate is seen from both sides)
      const face = (a1, b1, c1, d1) => { M.quad(a1, b1, c1, d1); M.quad(d1, c1, b1, a1); };
      for (let e = 0; e < 4; e++) { const e2 = (e + 1) % 4; face(corner[0][e], corner[0][e2], corner[1][e2], corner[1][e]); }
      face(corner[0][0], corner[0][1], corner[0][2], corner[0][3]); face(corner[1][0], corner[1][1], corner[1][2], corner[1][3]);
      const Rm = fr(zm), cm = Rm.f.chord;
      const p0 = genV3.add(Rm.f.pF, genV3.mul(Rm.ch, (XC - sparF) * cm));
      const a0 = B(p0), a1 = B(genV3.add(p0, genV3.mul(Rm.up, AB.h * cm)));
      const pA = genV3.add(fr(zA).f.pF, genV3.mul(fr(zA).ch, (XC - sparF) * fr(zA).f.chord));
      const pB = genV3.add(fr(zB).f.pF, genV3.mul(fr(zB).ch, (XC - sparF) * fr(zB).f.chord));
      const dirB = d => { const q0 = B(p0), q1 = B(genV3.add(p0, d)); return genV3.norm([q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]]); };
      CTRL_MESH.push({ group: 'brk' + sd + GSFX, mesh: M, pivot: a0,
        axis: genV3.norm(genV3.sub(B(pB), B(pA))),
        drive: 'airbrake', sgn: 1, k: 1e-6, drive2: null, sgn2: 0,
        slide: [a1[0] - a0[0], a1[1] - a0[1], a1[2] - a0[2]],
        line: [B(pA), B(pB)], aft: dirB(Rm.ch), up: dirB(Rm.up), r: 0, chord: AB.h * cm, side,
        infl: Rm.f.wF });
    }
    // ---- TIP-SKID (60_gen_spec GEN_TIP_SKID): THE WINGTIP SKID's HOOP, a fitting in the pitot's group ----
    // Off the numbers the frame hangs the shoe's node on (61_gen_frame 5c): the tip joint's station (where the bow
    // starts; a square or winglet tip's end), the aerofoil's own lower contour (genAfEval), from xc[0] to xc[1] of the
    // chord, its underside h under the skin at the middle (xs, where the node touches the ground). Each piece bound to the
    // joint bay's spar nodes as the loft's own points are (wingSectionAt), so it rides the wing as the pitot does; the
    // ends start just under the skin's line (the pitot's rule: a tube's rim must not cut the skin). Plane 0's only, and
    // nothing on a wing without one (the pitot group is the bytes it was)
    if (kPl === 0 && W.tipSkid > 0 && typeof GEN_TIP_SKID !== 'undefined') {
      const K = GEN_TIP_SKID, hS = +W.tipSkid, zS = genTipSkidZ(W, zAll[zAll.length - 1]);
      const f = frameAt(zS), E = genAfEval(W.naca), NSEG = 14;
      const ch = genV3.norm(genV3.sub(f.pR, f.pF));
      let nr = genV3.norm(genV3.cross(ch, [0, 0, 1])); if (nr[1] < 0) nr = genV3.mul(nr, -1);
      const sm = t => t * t * (3 - 2 * t);
      const pts = [];
      for (let i = 0; i <= NSEG; i++) {
        const u = i / NSEG, xc = K.xc[0] + (K.xc[1] - K.xc[0]) * u;
        // the hoop: down from just under the skin, a flat run along the bottom, back up (a rounded trapezoid); the
        // bottom's centreline 1.6 r over its underside - the shoe's radius (the frame's contact radius)
        const dep = K.r * 0.9 + (hS - 1.6 * K.r - K.r * 0.9) * sm(Math.min(1, CORE_MATH.sin(Math.PI * u) / 0.62));
        const q = wingSectionAt(f.pF, f.pR, f.wF, f.wR, f.chord, [E.lo(xc)])[0];
        pts.push({ p: genV3.sub(q.p, genV3.mul(nr, dep)), infl: q.infl });
      }
      for (let i = 0; i < NSEG; i++) genTubeInto(pitot, pts[i].p, pts[i + 1].p, K.r, 8, pts[i].infl, B);
      // the shoe: a nylon sleeve over the bottom run's middle third
      const i0 = Math.round(NSEG / 3), i1 = NSEG - i0;
      for (let i = i0; i < i1; i++) genTubeInto(pitot, pts[i].p, pts[i + 1].p, K.r * 1.6, 8, pts[i].infl, B);
    }
    // ---- G2820: THE STOL DEVICES, drawn where the strips fly them -------
    // Into the plane's own skin (they are painted with it, flex with it and
    // need no new group anywhere downstream); every point a blend of the
    // spar nodes its station hangs on, exactly as the loft's. Nothing here
    // runs on a wing without them: the emission is the bytes it was.
    const ST = W.stol || null;
    if (ST || TIP.plate) {
      // G2829: the skin vertices this block emits, reported (genWing's `stol`) so the wing layer can paint the
      // devices as their own livery section (aeroskin wingStol) - nothing is reported on a wing without them
      const stolV0 = skin.pos.length / 3;
      const E = genAfEval(W.naca);
      const zIn = PP.zRoot + 0.04, zOut = zStraight - 0.03;
      // rows over [z0, z1] at the loft's own stations plus the two ends
      const rowsZ = (z0, z1) => [z0].concat(zs2.filter(z => z > z0 + 0.02 && z < z1 - 0.02), [z1]);
      // the local frame at z: LE->TE unit, the section's up, the chord
      const fr3 = z => {
        const f = frameAt(z), ch = genV3.norm(genV3.sub(f.pR, f.pF));
        let up = genV3.norm(genV3.cross(ch, [0, 0, 1])); if (up[1] < 0) up = genV3.mul(up, -1);
        return { f, ch, up, at: (xc, yc) => genV3.add(genV3.add(f.pF, genV3.mul(ch, (xc - sparF) * f.chord)), genV3.mul(up, yc * f.chord)),
                 infl: xc => { const k = kOf(xc), o = [];
                   for (const [i2, w2] of f.wF) if (w2 > 1e-6) o.push([i2, (1 - k) * w2]);
                   for (const [i2, w2] of f.wR) if (w2 > 1e-6) o.push([i2, k * w2]);
                   return o; } };
      };
      // a closed crescent section over the nose: the aerofoil's own contour
      // from upper x=a round the leading edge to lower x=b (OUTER), then the
      // same contour pulled in toward (0.10, camber) by `k` (INNER), then
      // rotated by `rot` about the upper end and moved by (dx, dy)
      const crescent = (a, b, k, rot, dx, dy, droop) => {
        const n = 10, out = [];
        for (let i = 0; i <= n; i++) out.push(E.up(a * (1 - 0.5 * (1 - CORE_MATH.cos(Math.PI * i / n)))));
        for (let i = 1; i <= n; i++) out.push(E.lo(b * 0.5 * (1 - CORE_MATH.cos(Math.PI * i / n))));
        // a droop fades to nothing at both ends (upper x=a, lower x=b), so
        // the glove blends into the skin it is bonded to
        if (droop) out.forEach((q, i) => { const e = i <= n ? a : b, u = Math.max(0, 1 - q[0] / e); q[1] -= droop * u * u; });
        const c0 = [0.10, E.up(0.10)[1] * 0.5 + E.lo(0.10)[1] * 0.5];
        const inn = out.slice().reverse().map(q => [c0[0] + k * (q[0] - c0[0]), c0[1] + k * (q[1] - c0[1])]);
        const piv = out[0], cr = CORE_MATH.cos(rot), sr = CORE_MATH.sin(rot);
        return out.concat(inn).map(([x, y]) => {
          const ux = x - piv[0], uy = y - piv[1];
          return [piv[0] + cr * ux - sr * uy + dx, piv[1] + sr * ux + cr * uy + dy];
        });
      };
      const loftPts = (zz, pts) => {
        const rows = zz.map(z => { const F = fr3(z);
          const row = pts.map(([xc, yc]) => ({ p: F.at(xc, yc), infl: F.infl(xc), u: Math.max(0, Math.min(1, xc)) }));
          row.z0 = z; return row; });
        const ids = emitLoft(rows, skin, r => spanV(zz[r]), flip, true);
        capLoft([ids[0], ids[ids.length - 1]], skin, flip);
      };
      // THE SLAT. A fixed slot stands off the nose, rotated nose-down with a
      // visible gap (the Storch / the 701); an automatic slat lies NESTED on
      // the nose at cruise, its seam the only tell (it runs out in flight -
      // the drawing shows it home; see HANDOVER G2820)
      if (ST && ST.slat) {
        const z0 = Math.max(zIn, (1 - ST.slatSpan) * semiK), z1 = zOut;
        if (z1 > z0 + 0.1) loftPts(rowsZ(z0, z1), ST.slat === 'slot'
          ? crescent(0.15, 0.03, 0.80, 0.42, -0.072, 0.004, 0)
          : crescent(0.12, 0.02, 0.82, 0, -0.010, 0.004, 0));
      }
      // THE CUFF: a drooped glove over the outboard nose, its outer contour
      // the aerofoil's own pulled down toward the leading edge
      if (ST && ST.cuff) {
        const z0 = Math.max(zIn, (1 - ST.cuffSpan) * semiK), z1 = zOut;
        if (z1 > z0 + 0.1) loftPts(rowsZ(z0, z1), crescent(0.22, 0.10, 0.94, 0, -0.012, 0, 0.035));
      }
      // VORTEX GENERATORS: one row of small vanes on the upper skin, toed
      // alternately +-16 deg, every 0.11 m from the root to the tip's start
      if (ST && ST.vg) {
        const xV = ST.slat === 'slot' ? 0.16 : 0.12, LV = 0.030, HV = 0.016, TOE = 16 * Math.PI / 180;
        let i = 0;
        for (let z = zIn + 0.05; z < zOut - 0.02; z += 0.11, i++) {
          const F = fr3(z), c = F.f.chord, xa = xV, xb = xV + LV / c;
          const A = F.at(...E.up(xa)), Cb = F.at(...E.up(xb)), inf = F.infl(xV);
          const tz = (i % 2 ? 1 : -1) * Math.tan(TOE) * LV * 0.5;
          const a0 = [A[0], A[1], A[2] - tz], c0 = [Cb[0], Cb[1], Cb[2] + tz];
          const cT = genV3.add(c0, genV3.mul(F.up, HV));
          for (const off of [-0.0008, 0.0008]) {
            const v = q => skin.v(B([q[0], q[1], q[2] + off]), 0.5, genUVPanel(spanV(z)), inf);
            const ia = v(a0), ic = v(c0), it = v(cT);
            if ((off > 0) !== flip) skin.tri(ia, ic, it); else skin.tri(ia, it, ic);
          }
        }
      }
      // FENCES: a chordwise plate over the upper skin at each fence station,
      // h tall at the nose easing to a third of it at 75 % chord, wrapped
      // a little round the leading edge.
      // FENCE GEOMETRY (the user, 24 Dec, on the Twin Otter v2: "They are too thin, and they tend to have clipping/shading
      // issues. Ensure they get proper geometry"): A CLOSED PLATE. It was two open faces 3 mm apart with their base ON the
      // upper skin (a seam coplanar with nothing but standing on it: the skin and the plate's foot fought) and no edge at
      // all. Now: the plate is THICK (0.35 % of the local chord, 5 to 10 mm - 7 mm on the Twin Otter's 2 m chord), its foot
      // SUNK into the wing along the skin's own normal (half the thickness, 3 mm at least: nothing of it lies on the skin),
      // and RIMMED on every edge the eye can reach - the top, the trailing edge, the front down round the nose and the wrap's
      // foot - each rim quad on its own vertices, so the faces stay flat and the edges crisp (no normal smoothed across the
      // plate's edge). The foot's rim is inside the wing and is not drawn. Only the mesh moved: the stations
      // (genStolFences), the mass and price (61_gen_frame K.fence) and the drag (62_gen_aero) read none of this
      if (ST && ST.fences) {
        const CTk = CTL, fenceV0 = skin.pos.length / 3;
        for (const zf of genStolFences(ST, semiK, PP.zRoot, aStart, CTk.aileron.span)) {
          if (zf < zIn || zf > zOut) continue;
          const F = fr3(zf), H = (GEN_STOL.fence.h || 0.12), n = 12, inf = F.infl(0.3), c = F.f.chord;
          const T2 = 0.5 * Math.max(0.005, Math.min(0.010, 0.0035 * c)), sink = Math.max(0.003, T2) / c;   // (sink in chords)
          const xs = []; for (let i = 0; i <= n; i++) xs.push(0.75 * (1 - CORE_MATH.cos(Math.PI * i / n)) / 2);
          // the outline in the section's own (x, y) in chords: the foot on the upper contour pushed in along its normal, the
          // top over the UNSUNK contour by h, the wrap's foot ahead of the lower skin at 3 % (as before)
          // (the normal OUTWARD - away from the section's middle at quarter chord: at the nose it points forward, so the foot
          // goes aft into the nose and never pokes out ahead of the leading edge)
          const ups = xs.map(x => E.up(Math.max(0.0005, x))), mid = [0.25, 0.5 * (E.up(0.25)[1] + E.lo(0.25)[1])];
          const foot = ups.map((u, i) => { const a = ups[Math.max(0, i - 1)], b = ups[Math.min(n, i + 1)];
            let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const L = Math.hypot(nx, ny) || 1; nx /= L; ny /= L;
            if (nx * (u[0] - mid[0]) + ny * (u[1] - mid[1]) < 0) { nx = -nx; ny = -ny; }
            return [u[0] - nx * sink, u[1] - ny * sink]; });
          const top = ups.map((u, i) => [u[0], u[1] + H * (1 - 0.66 * xs[i] / 0.75)]);
          // THE FRONT, AHEAD OF THE FOOT (the stills, 24 Dec: a band down the plate's front on the Cessna STOL): the old wrap
          // point (2 % chord ahead of the LOWER skin at 3 %) still lay 1 % chord BEHIND the foot at the nose, so the wrap's
          // triangle folded back over the face's first column, wound the other way - two coplanar triangles facing opposite
          // ways, the band (the old fence had the same fold). Now the front runs from the top's first point down to a point
          // just ahead of the nose at the lower skin's 3 % height (the wrap), back under the nose to the lower skin at 1 %
          // (sunk, the hug) and up to the foot: no triangle overlaps another
          const lw = E.lo(0.03), wrap = [-0.005, lw[1]];
          const hug = (() => { const a = E.lo(0.005), b = E.lo(0.015), q = E.lo(0.01);
            let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const L = Math.hypot(nx, ny) || 1; nx /= L; ny /= L;
            if (nx * (q[0] - mid[0]) + ny * (q[1] - mid[1]) < 0) { nx = -nx; ny = -ny; }
            return [q[0] - nx * sink, q[1] - ny * sink]; })();
          const P3 = (q, dz) => { const p = F.at(q[0], q[1]); return B([p[0], p[1], p[2] + dz]); };
          // THE PLATE'S CHORD COORDINATE IS ITS OWN, NOT THE WING'S (the band, 24 Dec: * Planes on the Cessna STOL's stills): the
          // skin shader prints the wing's structure off it - the D-skin's aft edge, the spars - so a fence carrying the
          // wing's chord fraction drew the D-skin's edge as a dark band top to foot at ~20 % chord. Held at one value the
          // band went and the face sparkled (no gradient for the shader's footprint). So it runs, front to back, over
          // 0.30-0.60 of the chord: aft of any D-skin edge, clear of both spars' integer rails, and still a gradient
          // ...AND ITS PAINT IS LAID ON ITS SIDE, NOT FROM ABOVE (24 Dec, the user: "are they properly mapped on the sides?
          // There's a stray line, suggesting top mapping"): the wing's surface field is (span, chord), the same all the way up a
          // plate standing at one station - a projection from above, every vertical line on the face one point of the wing.
          // Each fence vertex reports its HEIGHT up the plate (metres over the unsunk skin, 0 at and under the foot), and the
          // wing layer lays the plate's field out on its side: along the chord, and up it
          const hOf = q => Math.max(0, q[1] - E.up(Math.max(0.0005, Math.min(1, q[0])))[1]) * c;
          const V = (q, dz, x) => { if (out.fenceH) out.fenceH.push(hOf(q));
            return skin.v(P3(q, dz), 0.30 + 0.30 * Math.max(0, Math.min(1, x / 0.75)), genUVPanel(spanV(zf)), inf); };
          // EVERY TRIANGLE WOUND BY WHERE IT FACES, not by the side's flag: its normal as drawn against the way out (the
          // face's side off the midplane, a rim's outward normal in the section) - no mirror or fold can turn one in
          const S3 = genV3.sub, faces = (pa, pb, pc, out) => genV3.dot(genV3.cross(S3(pb, pa), S3(pc, pa)), out) >= 0;
          // the two faces: each its own vertices (one an outline point), the front's two triangles and the strip foot->top
          const pts = [[wrap, 0], [hug, 0.01], ...foot.map((q, i) => [q, xs[i]]), ...top.map((q, i) => [q, xs[i]])];
          for (const off of [-T2, T2]) {
            const out = S3(P3(top[0], off), P3(top[0], 0)), id = new Map(pts.map(([q, x]) => [q, V(q, off, x)]));
            const T = (a, b, c) => { if (faces(P3(a, off), P3(b, off), P3(c, off), out)) skin.tri(id.get(a), id.get(b), id.get(c));
                                     else skin.tri(id.get(a), id.get(c), id.get(b)); };
            T(top[0], wrap, foot[0]); T(wrap, hug, foot[0]);
            for (let i = 0; i < n; i++) { T(foot[i], foot[i + 1], top[i + 1]); T(foot[i], top[i + 1], top[i]); }
          }
          // the rim, on its own four vertices a quad: the top aft to front, the front down to the wrap, under the nose to
          // the hug (sunk), and the trailing edge; the foot's run is inside the wing and is not drawn
          const ring = [...top.slice().reverse(), wrap, hug, ...foot];
          let area = 0;
          for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; area += p[0] * q[1] - q[0] * p[1]; }
          const rim = (p, q) => {
            // the way out of the edge p->q in the section: its right for a counter-clockwise outline, its left otherwise
            const dx = q[0][0] - p[0][0], dy = q[0][1] - p[0][1], sg = area > 0 ? 1 : -1, m2 = [p[0][0] + 0.5 * dx, p[0][1] + 0.5 * dy];
            const out = S3(P3([m2[0] + sg * dy, m2[1] - sg * dx], 0), P3(m2, 0));
            const pP = V(p[0], T2, p[1]), qP = V(q[0], T2, q[1]), pM = V(p[0], -T2, p[1]), qM = V(q[0], -T2, q[1]);
            if (faces(P3(p[0], T2), P3(q[0], T2), P3(q[0], -T2), out)) skin.quad(pP, qP, qM, pM); else skin.quad(pP, pM, qM, qP); };
          const loop = [];
          for (let i = n; i >= 0; i--) loop.push([top[i], xs[i]]);
          loop.push([wrap, 0], [hug, 0.01]);
          for (let i = 0; i + 1 < loop.length; i++) rim(loop[i], loop[i + 1]);
          rim([foot[n], xs[n]], [top[n], xs[n]]);   // the trailing edge, foot to top
        }
        // (the fences' own vertex range, reported beside the STOL devices': the wing layer leaves them out of its surface
        // probes - a fence places no nacelle, no pylon, no strut fitting)
        if (out.fenceV && skin.pos.length / 3 > fenceV0) out.fenceV.push([fenceV0, skin.pos.length / 3]);
      }
      // THE ENDPLATE: a flat plate at the tip, `plate` tip chords tall
      // (55 % above / 45 % below the chord line) and long (from 5 % ahead of
      // the nose), its front corners rounded; both faces and a rim
      let plateV0 = -1;   // (QOL 6: where a profile plate's vertices start - it wears the wing's own skin, not the STOL devices')
      if (TIP.plate) {
        const F = fr3(zStraight), [hP, lP] = TIP.plate;
        let ring = [], cx, cy;
        if (W.tipPlate) {
          // QOL 6 / WS-082 (the user, 2 Dec: "it takes the wing's own profile at the tip, OVERSIZED ... can be FLATTENED top
          // and/or bottom ... size editable through sliders (overhang fore / aft, height)"): THE OUTLINE IS THE TIP'S
          // AEROFOIL - cos-spaced along the chord, its upper and lower lines pulled toward their own extremes by the
          // flattening, scaled about the section's middle by the oversize (and the height in y), stretched fore and aft by
          // the overhangs; the same two faces and rim as the flat plate
          const TP = W.tipPlate, n = 18, xs = [];
          for (let i = 0; i <= n; i++) xs.push(0.5 * (1 - CORE_MATH.cos(Math.PI * i / n)));
          const up = xs.map(x => E.up(x)[1]), lo = xs.map(x => E.lo(x)[1]);
          const uMax = Math.max(...up), lMin = Math.min(...lo), c0 = 0.5 * (uMax + lMin);
          const ky = TP.k * TP.h, xMid = 0.5;
          const mapX = x => { const xk = xMid + (x - xMid) * TP.k, a0 = xMid - 0.5 * TP.k, a1 = xMid + 0.5 * TP.k;
            return (a0 - TP.fore) + (xk - a0) / Math.max(1e-6, a1 - a0) * ((a1 + TP.aft) - (a0 - TP.fore)); };
          const mapY = y => c0 + (y - c0) * ky;
          for (let i = n; i >= 0; i--) ring.push([mapX(xs[i]), mapY(up[i] + (uMax - up[i]) * TP.top)]);
          for (let i = 1; i < n; i++) ring.push([mapX(xs[i]), mapY(lo[i] + (lMin - lo[i]) * TP.bot)]);
          cx = mapX(0.4); cy = mapY(c0);
          plateV0 = skin.pos.length / 3;
        } else {
        const x0 = -0.05, x1 = x0 + lP;
        const yTop = 0.55 * hP, yBot = -0.45 * hP, R = 0.18;
        const arc = (cx, cy, a0, a1) => { for (let i = 0; i <= 5; i++) { const a = a0 + (a1 - a0) * i / 5; ring.push([cx + R * CORE_MATH.cos(a), cy + R * CORE_MATH.sin(a)]); } };
        ring.push([x1, yBot]); ring.push([x1, yTop]);
        arc(x0 + R, yTop - R, Math.PI / 2, Math.PI);
        arc(x0 + R, yBot + R, Math.PI, 1.5 * Math.PI);
        cx = 0.5 * (x0 + x1); cy = 0.5 * (yTop + yBot);
        }
        const T2 = 0.004;
        const face = dz => {
          const cI = skin.v(B(genV3.add(F.at(cx, cy), [0, 0, side * dz])), 0.5, genUVPanel(1), F.infl(cx));
          const ids = ring.map(([x, y]) => skin.v(B(genV3.add(F.at(x, y), [0, 0, side * dz])), Math.max(0, Math.min(1, x)), genUVPanel(1), F.infl(x)));
          return { cI, ids };
        };
        const oF = face(0.010 + T2), iF = face(0.010 - T2), nR = ring.length;
        for (let i = 0; i < nR; i++) {
          const j = (i + 1) % nR;
          if (flip) { skin.tri(oF.cI, oF.ids[j], oF.ids[i]); skin.tri(iF.cI, iF.ids[i], iF.ids[j]); }
          else { skin.tri(oF.cI, oF.ids[i], oF.ids[j]); skin.tri(iF.cI, iF.ids[j], iF.ids[i]); }
          if (flip) skin.quad(oF.ids[i], oF.ids[j], iF.ids[j], iF.ids[i]); else skin.quad(oF.ids[i], iF.ids[i], iF.ids[j], oF.ids[j]);
        }
      }
      // (QOL 6: a profile plate's vertices stay out of the STOL devices' section - the wing's own riveted skin)
      const stolV1 = plateV0 >= 0 ? plateV0 : skin.pos.length / 3;
      if (out.stolV && stolV1 > stolV0) out.stolV.push([stolV0, stolV1]);
    }
  }
  // ---- centre section: the wing carries through above the cabin ----------
  // Three ways to build it, because on a high wing it IS the cabin roof.
  //   solid  the covering, as before
  //   glass  the same loft in the canopy's material - a skylight over the seats
  //   open   only the UPPER surface, so the wing's own top skin is the roof and
  //          you look up into it, which is what a Cub's centre section does
  {
    const KEYS = (typeof GEN_CENTRE_KEYS !== 'undefined') ? GEN_CENTRE_KEYS
      : ['solid', 'glass', 'open', 'cutout', 'foreCut', 'topGlass', 'topFuselage', 'removed'];
    const CTR = KEYS.includes(W.centre) ? W.centre : 'solid';
    // G185: 'cutout' — the centre section's trailing edge cut back to 62 %
    // chord over the cockpit, as a CLOSED section so the aft wall is the
    // flat rib face the hinge walls already use (emitLoft's `close`)
    // G244: THE CARRY-THROUGH ENDS ON THE SAME CURB THE PANELS DO, and it
    // gains a trailing edge it never had: the centre used to loft `genAirfoil`
    // — an OPEN contour — with `close` false, so its trailing edge was a 4 mm
    // SLIT over the cabin roof rather than a face. The closed segment sampler
    // gives it the curb, the face and the same walk order (upper first, which
    // is what the `open` centre slices on).
    // G274: FOUR MORE WAYS (the user's centre-section paragraph). 'foreCut'
    // is the LEADING half cut instead — the same closed contour clipped at
    // 38 % chord, the cut face at the clip and the curb at the trailing
    // edge; 'topGlass' lofts the upper surface into the canopy and the
    // lower into the skin; 'topFuselage' lofts the lower alone (the upper
    // is the fuselage's own — a wing through the belly or the cabin);
    // 'removed' lofts nothing. The three cuts draw the carry-through as a
    // LONGERON (below).
    const curbC = (GEN_EDGE ? GEN_EDGE.curb : 0.007) / Math.max(0.05, W.chord);
    const CUT_AFT = 0.62, CUT_FORE = 0.38;
    let ctrPts;
    if (CTR === 'cutout') ctrPts = genAfSeg(W.naca, 0, CUT_AFT, GEN_AF);
    else if (CTR === 'foreCut') {
      // the full curbed contour (TE -> upper -> LE -> lower -> TE face),
      // clipped: keep x >= the cut, the two cut points at the junction
      const E = genAfEval(W.naca);
      const full = genAfSegCove(W.naca, 1, GEN_AF, 2, 0, curbC);
      ctrPts = [];
      let inside = true;
      for (const p of full) {
        const keep = p[0] >= CUT_FORE - 1e-9;
        if (inside && !keep) { ctrPts.push(E.up(CUT_FORE)); inside = false; }
        else if (!inside && keep) { ctrPts.push(E.lo(CUT_FORE)); inside = true; }
        if (keep) ctrPts.push(p);
      }
    } else ctrPts = genAfSegCove(W.naca, 1, GEN_AF, 2, 0, curbC);
    let rows = [
      wingSectionAt(N[PP.wf.L.F[0]].p, N[PP.wf.L.R[0]].p, [[PP.wf.L.F[0], 1]], [[PP.wf.L.R[0], 1]], W.chord, ctrPts),
      wingSectionAt(N[PP.wf.R.F[0]].p, N[PP.wf.R.R[0]].p, [[PP.wf.R.F[0], 1]], [[PP.wf.R.R[0], 1]], W.chord, ctrPts),
    ];
    // THE HUB (the Archaeopteryx study, 11 Nov; the user: "start from the geometry of the centre wing ... even if you need
    // to add a couple of subdivisions"): `centreRows` rows across the centre section instead of its two root rows - each
    // the section between the root ribs, its spar points and their weights blended - so the wing layer can shape the
    // centre (the rod's hump). Display topology only; absent, the two rows as ever
    if (W.centreRows > 2) {
      const nC = Math.round(W.centreRows), LF = PP.wf.L.F[0], LR = PP.wf.L.R[0], RF = PP.wf.R.F[0], RR = PP.wf.R.R[0];
      const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      rows = [];
      for (let i = 0; i < nC; i++) {
        const t = i / (nC - 1);
        rows.push(wingSectionAt(lerp(N[LF].p, N[RF].p, t), lerp(N[LR].p, N[RR].p, t),
                                [[LF, 1 - t], [RF, t]], [[LR, 1 - t], [RR, t]], W.chord, ctrPts));
      }
    }
    // the carry-through IS the root: both rows sit at span fraction 0. Row
    // index put the tip band on one side of it and the wing walk on the other.
    // the aerofoil contour runs TE -> upper -> LE -> lower -> TE, so its first
    // half IS the upper surface and the cut needs no new sampling
    if (CTR === 'open') rows = rows.map(r => r.slice(0, Math.ceil(r.length / 2)));
    if (CTR === 'topGlass' || CTR === 'topFuselage') {
      // split at the LEADING EDGE (the contour's lowest chord fraction), the
      // LE point on both halves, neither closed — the halves meet there and
      // the ends stand at the root ribs
      let iLE = 0;
      for (let i = 1; i < ctrPts.length; i++) if (ctrPts[i][0] < ctrPts[iLE][0]) iLE = i;
      const upper = rows.map(r => r.slice(0, iLE + 1));
      const lower = rows.map(r => r.slice(iLE));
      if (CTR === 'topGlass') emitLoft(upper, canopy, () => 0.02, false, false);
      emitLoft(lower, skin, () => 0.02, false, false);
    } else if (CTR !== 'removed') {
      // closed BOTH ways now: a cut centre closes on its rib face, an uncut one
      // on its trailing-edge curb
      emitLoft(rows, CTR === 'glass' ? canopy : skin, () => 0.02, false,
               CTR !== 'open');
    }
    // THE LONGERON IN THE CUT (G274, the user: "with a longeron modelled in
    // the cut"): the carry-through 61_gen_frame already builds — the root
    // spar pair tied across the cabin — drawn as a member from one root rib
    // to the other, so what is drawn is the load path the physics flies. The
    // rear spar's in an aft cut, the front spar's in a fore cut, both when
    // the section is removed. Its section is THE SPAR'S: a box as deep as
    // the aerofoil at the spar's chord station (85 % of it, inside the
    // skin) and a third as wide, in the section's own frame; a round tube
    // of that depth when the wing is built of steel tube.
    // T2.3 (48): optional — wings[].beam 'off' leaves the cut section bare
    if (out.longeron && W.beam !== 'off' && (CTR === 'cutout' || CTR === 'foreCut' || CTR === 'removed')) {
      const E = genAfEval(W.naca);
      const tube = W.material === 'steel';
      const which = CTR === 'cutout' ? ['R'] : CTR === 'foreCut' ? ['F'] : ['F', 'R'];
      for (const sp of which) {
        const a = N[PP.wf.L[sp][0]].p, c = N[PP.wf.R[sp][0]].p;
        const xc = sp === 'F' ? sparF : sparR;
        const depth = 0.85 * (E.up(xc)[1] - E.lo(xc)[1]) * W.chord;
        const half = 0.5 * Math.max(0.03, depth);
        // the section frame: chord (LE -> TE) and its normal, up
        const pF0 = N[PP.wf.R.F[0]].p, pR0 = N[PP.wf.R.R[0]].p;
        const ch = genV3.norm(genV3.sub(pR0, pF0));
        let nr = genV3.norm(genV3.cross(ch, [0, 0, 1]));
        if (nr[1] < 0) nr = genV3.mul(nr, -1);
        const SEG = tube ? 12 : 4;
        const off = h => {
          if (tube) { const t = 2 * Math.PI * h / SEG;
            return genV3.add(genV3.mul(ch, half * CORE_MATH.cos(t)), genV3.mul(nr, half * CORE_MATH.sin(t))); }
          const sx = [1, 1, -1, -1][h], sy = [1, -1, -1, 1][h];
          return genV3.add(genV3.mul(ch, sx * half / 3), genV3.mul(nr, sy * half));
        };
        const M = out.longeron;
        const ring = [];
        for (const [base, nd] of [[a, PP.wf.L[sp][0]], [c, PP.wf.R[sp][0]]]) {
          const row = [];
          for (let h = 0; h < SEG; h++)
            row.push(M.v(B(genV3.add(base, off(h))), h / SEG, base === a ? 0 : 1, [[nd, 1]]));
          ring.push(row);
        }
        for (let h = 0; h < SEG; h++) {
          const h2 = (h + 1) % SEG;
          M.quad(ring[0][h], ring[1][h], ring[1][h2], ring[0][h2]);
        }
      }
    }
  }

  return { aStart, fEnd, FLAP_ON, FLAP_HINGE, AIL_HINGE, sparF };
}


// ---------------------------------------------------------------------------
// genWing(def) -> the WING ALONE, in the payload shape
// ---------------------------------------------------------------------------
// The standalone entry point G67.1 exists to create. `_cage_wing.js` used to
// call genSkin and throw away the whole aeroplane to keep the wing; the
// workshop's wing-on-trestles did the same. Both now ask for the wing.
//
// IT IS THE SAME CODE, so it is the same wing: this builds the meshes, hands
// them to genWingInto, and adds the LIFT STRUTS — which are not part of the
// wing block at all, because a strut is a beam and beams are drawn from the
// beam list. That is the one thing a caller would otherwise have had to know,
// and it is here so that nobody has to.
//
// The payload has genSkin's shape (v/generated/groups/moving/mats/rest), so
// anything that could read a wing out of a skin payload can read this one.
function genWing(def) {
  const S = def.spec, N = def.nodes;
  const FR = genRestFrame(def);
  const B = FR.to;
  const skin = genMesh(), canopy = genMesh(), pitot = genMesh(),
        liftstrut = genMesh(), cabane = genMesh(), interplane = genMesh(),
        wire = genMesh(), longeron = genMesh();               // G274
  const CTRL_MESH = [], stolV = [], fenceV = [], fenceH = [];
  genWingInto(def, { B, skin, pitot, canopy, ctrl: CTRL_MESH, plane: 0, longeron, stolV, fenceV, fenceH });
  // G185: THE SECOND PLANE, into its own meshes — plane 0's groups are the
  // groups they always were, so a monoplane's payload is byte-identical
  const skin2 = genMesh(), canopy2 = genMesh();
  if (S.wings.length > 1 && def.parts.planes && def.parts.planes[1])
    genWingInto(def, { B, skin: skin2, pitot: genMesh(), canopy: canopy2, ctrl: CTRL_MESH, plane: 1 });
  // AN EXTERNAL WING BEAM IS A LIFT STRUT, and that is genSkin's own test
  // (`b.cls === 'wing' ? liftstrut : strut`, and only when `b.ext`). A leg is
  // never a wing beam and every wire 61_gen_frame emits is gear-class, so the
  // two branches this skips cannot reach here.
  for (const b of def.beams) {
    if (b.ext && b.cls === 'wing') genBeamInto(liftstrut, b, N, B);
    // G185: the truss, by class — each its own group so the editor and the
    // join can dress, paint and follow them separately
    else if (b.ext && b.cls === 'cabane') genBeamInto(cabane, b, N, B);
    else if (b.ext && b.cls === 'interplane') genBeamInto(interplane, b, N, B);
    else if (b.ext && b.cls === 'wire') genBeamInto(wire, b, N, B);
  }

  const groups = {};
  const put = (nm, M) => { const g = M.done(); if (g.nv) groups[nm] = g; };
  put('skin', skin); put('canopy', canopy);
  put('pitot', pitot); put('liftstrut', liftstrut);
  put('cabane', cabane); put('interplane', interplane); put('wire', wire);
  put('longeron', longeron);                                  // G274
  put('skin2', skin2); put('canopy2', canopy2);
  const moving = [];
  for (const c of CTRL_MESH) {
    put(c.group, c.mesh);
    if (!groups[c.group]) continue;
    moving.push({ group: c.group, p: c.pivot, ax: c.axis, infl: c.infl,
                  drive: c.drive, sgn: c.sgn, k: c.k, slide: c.slide || null,
                  line: c.line || null, aft: c.aft || null, up: c.up || null,
                  r: c.r || 0, chord: c.chord || 0, side: c.side || 1,
                  drive2: c.drive2 || null, sgn2: c.sgn2 || 0,
                  ...(c.k2 ? { k2: c.k2 } : {}) });          // G2820: the drooping aileron's travel
  }
  return {
    v: 5, generated: true, wingOnly: true,
    // G2829: the first plane's skin vertex ranges [from, to) that are STOL devices (the slat, the cuff, the VGs, the
    // fences, the endplates) - the wing layer's own livery section; absent on a wing without them
    // (fenceH: each fence vertex's height up its plate, in the ranges' order - the wing layer's side field for the plate)
    ...(stolV.length ? { stol: fenceV.length ? { skin: stolV, fence: fenceV, fenceH } : { skin: stolV } } : {}),
    linTex: ['bump', 'mr'],
    cover: ['skin', 'canopy'].concat(groups.skin2 ? ['skin2', 'canopy2'] : [], moving.map(m => m.group)),
    groups, moving,
    mats: {
      skin: genPaintRow(S),
      ailR: genPaintRow(S), ailL: genPaintRow(S),
      flapR: genPaintRow(S), flapL: genPaintRow(S),
      brkR: { color: 0xc9d0d4, rough: 0.38, metal: 0.75 }, brkL: { color: 0xc9d0d4, rough: 0.38, metal: 0.75 },   // AIRBRAKES: bare alloy plates
      canopy:    { color: 0xa9c6d6, opacity: 0.32, rough: 0.04, metal: 0.0 },
      // G185: the second plane's rows (same paint; the editor's livery
      // sections override per part)
      skin2: genPaintRow(S),
      ailR2: genPaintRow(S), ailL2: genPaintRow(S),
      flapR2: genPaintRow(S), flapL2: genPaintRow(S),
      canopy2:   { color: 0xa9c6d6, opacity: 0.32, rough: 0.04, metal: 0.0 },
      liftstrut: { color: 0xe6e2d8, rough: 0.30, metal: 0.10 },
      cabane:    { color: 0xe6e2d8, rough: 0.30, metal: 0.10 },
      interplane:{ color: 0xe6e2d8, rough: 0.30, metal: 0.10 },
      wire:      { color: 0x9aa0a6, rough: 0.35, metal: 0.80 },
      pitot:     { color: 0x7d8792, rough: 0.42, metal: 0.45 },
    },
    rest: (() => {
      const a = new Float32Array(N.length * 3);
      N.forEach((n, i) => { const b = B(n.p); a[i*3] = b[0]; a[i*3+1] = b[1]; a[i*3+2] = b[2]; });
      return a;
    })(),
  };
}

// ---------------------------------------------------------------------------
// THE LOFT PAIR. Lifted to module scope by G67.1 so the WING could leave this
// file with them: they were closures inside genSkin, and the only thing they
// closed over was the rest-frame transform, which is now the last argument.
// Not one line of the bodies changed — GATE WINGSPLIT is what says so.
//
// `close` wraps the last column back onto the first, which is what turns an
// open aerofoil contour into a closed tube — needed once a section is cut at
// a hinge, because then its ends no longer meet at a sharp trailing edge.
function genEmitLoft(rows, mesh, vOf, flip, close, B) {
  const ids = rows.map((row, r) => row.map(pt =>
    mesh.v(B(pt.p), pt.u, genUVPanel(vOf(r)), pt.infl, pt.sid)));
  for (let r = 0; r < ids.length - 1; r++) {
    const n = ids[r].length, last = close ? n : n - 1;
    for (let h = 0; h < last; h++) {
      const h2 = (h + 1) % n;
      if (flip) mesh.quad(ids[r][h], ids[r+1][h], ids[r+1][h2], ids[r][h2]);
      else      mesh.quad(ids[r][h], ids[r][h2], ids[r+1][h2], ids[r+1][h]);
    }
  }
  return ids;
}
function genCapLoft(ids, mesh, flip) {
  // close a section with a fan to its mid-chord point
  for (const row of ids) {
    const n = row.length;
    for (let h = 1; h < n - 1; h++)
      if (flip) mesh.tri(row[0], row[h+1], row[h]);
      else      mesh.tri(row[0], row[h], row[h+1]);
  }
}

// ---------------------------------------------------------------------------
// genSkin IS GONE (G67.1). It stood here for the whole garage arc and built
// the entire aeroplane: the fuselage covering, the glazing, the cowl, the
// engine, the wheels, the propeller, the seats, a seated figure and the wing.
//
// The CAGE replaced every one of those except the wing, over G12-G61, and
// the wing is why this could not simply be deleted: `_cage_wing.js` built
// the wing of every cage build out of it. So the wing was lifted out first
// (genWingInto / genWing, above), measured against thirteen frozen wings by
// GATE WINGSPLIT, and only then was the rest removed.
//
// WHAT WENT WITH IT, so that nobody has to wonder later: the fuselage loft
// and its cockpit cut, the side lights and windows, the coaming and dash,
// the registration DECAL group (G69 made a marking a metric read in the
// shader instead), the engine bay and cowl, the empennage, the wheels,
// tyres, hubs and fairings, the propeller, spinner and painted tips, the
// interior liner, the seats and belts, and the occupant. Every one of those
// is now built by a cage layer with its own bench and, since G67.1, its own
// gate: CAGEFIT, FIN, COWL, ENGMESH, JOIN.
//
// The pre-split file is kept whole at earlierVersions/63_gen_skin-preG67.1.js
// and in git history. Nothing reads it.
// ---------------------------------------------------------------------------

// Pose a generated skin: rigid mount is the group matrix (as for any model);
// this adds the structural delta, exactly parallel to applySkinDeform.
//   pos = base + SUM w_i * (node_i_body - node_i_rest_body)
// `hinged` verts already have their hinge-rotated position in `pos`, so the
// delta is ADDED rather than written, same contract as the imported path.
// G1851 (DMG-D4a): `brk` - over a break, src/viewer/skin_break.js's record for this group poses it instead (its
// vertices on their nodes' own frames, its weights kept on their own side of a broken member, the fabric's drape):
// { R, NF, down, poseGen }. Absent, or nothing broken, this loop is the whole of it, as it always was.
function poseSkinGen(g, rest, live, base, pos, gain, hinged, brk) {
  if (brk && brk.R && brk.R.active) return brk.poseGen(brk.R, rest, live, base, pos, gain, hinged, brk.NF, brk.down);
  const { wi, ww, nv } = g;
  for (let v = 0; v < nv; v++) {
    let dx = 0, dy = 0, dz = 0;
    for (let k = 0; k < GEN_INFL; k++) {
      const o = v * GEN_INFL + k, w = ww[o];
      if (w === 0) continue;
      const i3 = wi[o] * 3;
      dx += w * (live[i3] - rest[i3]);
      dy += w * (live[i3+1] - rest[i3+1]);
      dz += w * (live[i3+2] - rest[i3+2]);
    }
    dx *= gain; dy *= gain; dz *= gain;
    const o3 = v * 3;
    if (hinged && hinged[v]) { pos[o3] += dx; pos[o3+1] += dy; pos[o3+2] += dz; }
    else { pos[o3] = base[o3] + dx; pos[o3+1] = base[o3+1] + dy; pos[o3+2] = base[o3+2] + dz; }
  }
}

// Live node positions in the body frame, for poseSkinGen. Mirrors the codec's
// sparDeltas: same axes, same STRUCTURAL origin (G179: sim.bodyOrigin, the
// firewall ring — not the mass centre, which a sagging engine or a draining
// tank moves against the structure and every bound vertex moved with).
// `o` is the constant that puts the origin back on the point the gen mesh is
// authored about (genRestFrame's design CG, see the viewer's oNode): the
// mesh and its `rest` stay where they were authored, and `live - rest` is a
// delta measured from the firewall.
function genNodeBody(sim, out, o) {
  const cg = sim.bodyOrigin(), [xA, yU] = sim.axes();
  const ox = o ? o[0] : 0, oy = o ? o[1] : 0, oz = o ? o[2] : 0;
  const zL = [xA[1]*yU[2]-xA[2]*yU[1], xA[2]*yU[0]-xA[0]*yU[2], xA[0]*yU[1]-xA[1]*yU[0]];
  for (let i = 0; i < sim.n; i++) {
    const dx = sim.p[i*3]-cg[0], dy = sim.p[i*3+1]-cg[1], dz = sim.p[i*3+2]-cg[2];
    out[i*3]   = dx*xA[0]+dy*xA[1]+dz*xA[2] + ox;
    out[i*3+1] = dx*yU[0]+dy*yU[1]+dz*yU[2] + oy;
    out[i*3+2] = dx*zL[0]+dy*zL[1]+dz*zL[2] + oz;
  }
  return out;
}
