// FIT SITE (G81) — WHERE A FITTING GOES.
//
// GEN_ACCESS's design (HANDOVER, G68's gap list) is "a declared table of
// REQUIREMENTS, each naming what it serves and a placement rule, resolved
// against built geometry and SNAPPED to structure". This file is the
// resolution half: it turns a placement rule into a point on the skin with an
// outward normal, or into NOTHING when the aeroplane has no such place.
//
// ---------------------------------------------------------------------------
// THE SPLIT, and it is the whole reason this file is small.
//
//   THE SURFACE FIELD CHOOSES THE STATION.  aStruct = [sL, sC, st, lv]
//   (_cage_gen.js:165) is metres along the body, metres around the section,
//   and — the part that matters here — an INTEGER st at every structural ring
//   and an INTEGER lv at every structural rail. "Snapped to structure" is
//   already spelled in the data: it is a rounding, not a search. Guards take
//   FRACTIONAL coordinates and nothing is ever drawn on them, so landing on
//   an integer is landing on a real former.
//
//   THE AIRFRAME CONTRACT MOUNTS THE PART.  fitFrame/fitPad
//   (_gear_gen.js:606) already answer "give me a point, an outward normal and
//   a bolted doubler plate on the skin at this station", and they are proven
//   on the entire undercarriage under a header that states the rule: "the
//   pitot rule from G5, applied to every bolt".
//
// So this file writes neither. It reads the field, rounds, and hands over.
//
// ---------------------------------------------------------------------------
// THE LOOKUP IS A BARYCENTRIC INVERSE, NOT A SEARCH.
//
// The field is per-vertex on quads, so a target (sL, sC) is found by splitting
// each quad into two triangles, testing containment in FIELD space, and
// carrying the barycentric weights over to the POSITIONS. It is exact, it
// needs no iteration, and it costs one pass over the faces.
//
// It also works on (st, lv) with no second implementation, because those are
// two more components of the same vector — which is what makes the snap one
// more call rather than a solver. `ax` selects the pair.
//
// ---------------------------------------------------------------------------
// TWO HITS ARE THE NORMAL CASE, NOT A FAULT. sC and lv are per-LEVEL, so the
// +x and -x halves carry IDENTICAL values (_cage_gen.js:180: "ANY FUTURE
// NON-MIRROR-SYMMETRIC SURFACE COORDINATE BREAKS THIS SILENTLY, as a smear
// rather than an error"). A metric site therefore names a point on EACH flank,
// which is what a static port on both sides actually wants. A one-sided
// fitting picks its flank by the sign of x, and must then be drawn into its
// own group or GATE GEN's mirror check fails it — the rule `pitot` already
// follows (63_gen_skin.js:436).
//
// ON A RAIL the target lies on a quad EDGE, so four triangles claim it instead
// of two. They are the same two points. The dedup is by position and it is not
// optional: a doubled site draws a fitting twice into the same millimetre,
// which reads as z-fighting rather than as a bug.
'use strict';
(function () {

// The field's own component order, and the two pairs a rule may speak.
const AX_METRIC = [0, 1];      // sL, sC   — metres, what a decal uses
const AX_STRUCT = [2, 3];      // st, lv   — station, rail: the structure
// sL, lv — METRES ALONG, RAIL AROUND, and it is the pair a fitting wants.
// A fitting's station is a real distance ("300 mm behind the cabin") but its
// position round the section is a PLACE ("on the keel", "at the waist", "on
// the crown"), and lv already names those exactly: 0 keel, 1 floor, 2 waist,
// 3 band, 4 ceiling, 5 roof, fractions in between. It is defined at every
// station and needs no measuring, which the two attempts before it did.
const AX_RAIL = [0, 3];

// NOT A PLACE TO PUT A FITTING. Glass is the editor's own set
// (_cage_ui.js:246 GLASSM, and aeroskin.js's AERO_GLASS agrees); the rim beads
// carry no field at all so they can never be hit anyway; the interior liners
// and frames are inside the body and a fitting bolted to one would be
// invisible. Named rather than derived because "which surfaces are outside" is
// a fact about the aeroplane, not about the mesh.
// two hits closer than this (cage units) on one flank are one site — the
// largest door gap (0.06) + the recess (0.004), with room
const SAME_SITE = 0.03;
const NOT_SKIN = new Set([
  'windshield', 'pilotWindow', 'pasengerWindow', 'skyWindows',   // glazing
  'joint',                                                       // rim beads
  // the ROD BOOM (G189): a bare 120 mm tube is not a skin to lace a ring
  // into or screw a plate onto — what goes on it is a CLAMP, and the rod
  // placer (_cage_access.js rodSite) puts those there. Without this the
  // body placer walked the crown/keel chains down the tube and laced a
  // 130 mm inspection ring into a pipe.
  'boomTube',
  'bulkhead', 'bulkTrim', 'baggage', 'firewall', 'dash', 'dashFace', 'tube', 'woodFrame',   // (+ AFT-BULKHEAD's two)
  'aluminium',
  'plywood', 'cloth', 'composite', 'toele',                      // interior
  'headliner', 'cabWall',                                        // (CABIN-INTERIOR: the liner's split)
  // the firewall's engine face and the seal round it: inside the cowl, not
  // on the outside of the aeroplane, and a fitting bolted there would be
  // invisible under the cowling
  'fireProof', 'fireSeal',
]);

const TRI3 = [[0, 1, 2]];
const TRI4 = [[0, 1, 2], [0, 2, 3]];

function triNormal(a, b, c) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const l = Math.hypot(nx, ny, nz) || 1;
  return [nx / l, ny / l, nz / l];
}

// ---------------------------------------------------------------------------
// the inverse: (field x, field y) -> every point on the skin that carries it
// ---------------------------------------------------------------------------
// `ax` is the component pair; `tx`/`ty` the target. Returns one entry per
// triangle that contains the target, BEFORE dedup and BEFORE any filtering,
// because the callers want to say different things about a rejected hit.
// THE FIELD INDEX (2026-09-04). fieldHits walked EVERY face of the mesh for
// every (sL, lv) it was asked about, and the energy layer asks about ten
// thousand of them per fuselage build: 28 stations x 34 levels per sL table,
// forty-odd x 34 per bay profile, three bays, two sweeps each. Measured on the
// stock garage build: 2.0 s of a 2.6 s cabin-ring slider tick, ~60 million
// triangle tests to find a few hundred hits. The user, after a day of it:
// "changing any parameter causes lag while it was full smooth yesterday".
//
// So the faces are BINNED ONCE PER MESH by their bounding box in the field
// plane being searched, and a query walks its cell's faces instead of all of
// them. Nothing about the test changes: the same faces, in the same order,
// through the same barycentric walk — the index only decides which faces
// cannot contain the point, and a face whose padded box misses the point
// cannot (the walk's own tolerance is 1e-9 in barycentric terms, the box is
// padded by 1e-7 in field units). GATE FIT runs the walk both ways on every
// fixture and asserts the hits are identical.
//
// Keyed on the mesh OBJECT (a WeakMap: a build makes a new mesh, and the
// index goes with the old one), checked against the V/A/F arrays it was built
// from, and per axis pair — a rail query and a metric query bin differently.
const FIELD_IDX = (typeof WeakMap !== 'undefined') ? new WeakMap() : null;
function fieldIndexFor(mesh, ax) {
  const key = ax[0] + ',' + ax[1];
  let per = FIELD_IDX ? FIELD_IDX.get(mesh) : null;
  if (!per || per.V !== mesh.V || per.A !== mesh.A || per.F !== mesh.F || per.nF !== mesh.F.length) {
    per = { V: mesh.V, A: mesh.A, F: mesh.F, nF: mesh.F.length, idx: {} };
    if (FIELD_IDX) FIELD_IDX.set(mesh, per);
  }
  if (!per.idx[key]) per.idx[key] = buildFieldIndex(mesh, ax);
  return per.idx[key];
}
function buildFieldIndex(mesh, ax) {
  const A = mesh.A, F = mesh.F, ix = ax[0], iy = ax[1];
  const PAD = 1e-7;
  const live = [], box = [];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let fi = 0; fi < F.length; fi++) {
    const f = F[fi], ids = f && f.v;
    if (!ids || ids.length < 3) continue;
    let bare = false, bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
    for (const i of ids) {
      const a = A[i];
      if (!a) { bare = true; break; }
      const x = a[ix], y = a[iy];
      if (x < bx0) bx0 = x; if (x > bx1) bx1 = x;
      if (y < by0) by0 = y; if (y > by1) by1 = y;
    }
    if (bare || !(bx0 <= bx1) || !(by0 <= by1)) continue;   // NaN-safe
    live.push(fi);
    box.push(bx0 - PAD, by0 - PAD, bx1 + PAD, by1 + PAD);
    if (bx0 < x0) x0 = bx0; if (bx1 > x1) x1 = bx1;
    if (by0 < y0) y0 = by0; if (by1 > y1) y1 = by1;
  }
  if (!live.length) return { empty: true };
  x0 -= PAD; y0 -= PAD; x1 += PAD; y1 += PAD;
  const n = Math.max(4, Math.min(96, Math.ceil(Math.sqrt(live.length))));
  const nx = n, ny = n;
  const sx = nx / Math.max(1e-12, x1 - x0), sy = ny / Math.max(1e-12, y1 - y0);
  const cells = new Array(nx * ny).fill(null);
  const cellOf = (v, o, sc, nn) => Math.max(0, Math.min(nn - 1, Math.floor((v - o) * sc)));
  for (let k = 0; k < live.length; k++) {
    const fi = live[k], b = k * 4;
    const cx0 = cellOf(box[b], x0, sx, nx), cx1 = cellOf(box[b + 2], x0, sx, nx);
    const cy0 = cellOf(box[b + 1], y0, sy, ny), cy1 = cellOf(box[b + 3], y0, sy, ny);
    for (let cy = cy0; cy <= cy1; cy++)
      for (let cx = cx0; cx <= cx1; cx++) {
        const c = cy * nx + cx;
        (cells[c] || (cells[c] = [])).push(fi);   // ascending: k walks the faces in order
      }
  }
  return { x0, y0, x1, y1, nx, ny, sx, sy, cells };
}
// the faces that could hold (tx, ty), ascending by face index; [] when none can
function fieldIndexQuery(mesh, ax, tx, ty) {
  const I = fieldIndexFor(mesh, ax);
  if (!I || I.empty) return [];
  if (!(tx >= I.x0 && tx <= I.x1 && ty >= I.y0 && ty <= I.y1)) return [];
  const cx = Math.max(0, Math.min(I.nx - 1, Math.floor((tx - I.x0) * I.sx)));
  const cy = Math.max(0, Math.min(I.ny - 1, Math.floor((ty - I.y0) * I.sy)));
  return I.cells[cy * I.nx + cx] || [];
}
function fieldHits(mesh, ax, tx, ty) {
  if (!mesh || !mesh.A || !mesh.V || !mesh.F) return [];
  return fieldScan(mesh, ax, tx, ty, fieldIndexQuery(mesh, ax, tx, ty));
}
// the walk itself, over `cand` (face indices, ascending) or over every face
// when `cand` is null — the gate runs it both ways and asserts they agree
function fieldScan(mesh, ax, tx, ty, cand) {
  const A = mesh && mesh.A, V = mesh && mesh.V;
  if (!A || !V || !mesh.F) return [];
  const out = [];
  const ix = ax[0], iy = ax[1];
  const F = mesh.F, nC = cand ? cand.length : F.length;
  for (let ci = 0; ci < nC; ci++) {
    const f = F[cand ? cand[ci] : ci];
    const ids = f && f.v;
    if (!ids || ids.length < 3) continue;
    // THE FIELD IS SHORTER THAN THE MESH. cageRims appends its bead vertices
    // after the field array, so A[i] is undefined up there — measured on the
    // stock build: 5794 vertices, 2594 of them fielded. Every bare face is
    // skipped rather than defaulted, which is also what keeps the
    // per-material purity _surf_check asserts from being violated by accident.
    let bare = false;
    for (const i of ids) if (!A[i]) { bare = true; break; }
    if (bare) continue;
    // THE REVEAL IS A SURFACE OF LAST RESORT (2026-08-31). The window frame
    // pass insets along the outward NORMAL, so its two bands carry the SAME
    // (sL, lv) as the skin loop they came from: three faces at one point on
    // the aeroplane, and a site that should resolve once resolved three
    // times. GATE FIT read that as "the table wants 1 but the skin offers 3"
    // — 176 checks with `winFrameW` non-zero, which is what kept the real
    // window recess from being a default.
    //
    // BUT SKIPPING THEM OUTRIGHT IS ALSO WRONG, and the gate said so: inside
    // a glazed zone the bands are ALL the body-material surface there is, so
    // four probe stations went from three sites to none. So the reveal is
    // TAGGED here and weighed at the end: where real skin covers the point
    // the bands are dropped, and where it does not they are what there is.
    const isRev = !!f.reveal;
    const tris = ids.length >= 4 ? TRI4 : TRI3;
    for (const t of tris) {
      const ia = ids[t[0]], ib = ids[t[1]], ic = ids[t[2]];
      const a = A[ia], b = A[ib], c = A[ic];
      const axx = a[ix], ayy = a[iy], bx = b[ix], by = b[iy],
            cx = c[ix], cy = c[iy];
      const den = (by - cy) * (axx - cx) + (cx - bx) * (ayy - cy);
      // a degenerate triangle in field space is a real thing, not a fault:
      // the nose cap collapses a whole ring onto one station
      if (den > -1e-12 && den < 1e-12) continue;
      const w0 = ((by - cy) * (tx - cx) + (cx - bx) * (ty - cy)) / den;
      const w1 = ((cy - ayy) * (tx - cx) + (axx - cx) * (ty - cy)) / den;
      const w2 = 1 - w0 - w1;
      if (w0 < -1e-9 || w1 < -1e-9 || w2 < -1e-9) continue;
      const pa = V[ia], pb = V[ib], pc = V[ic];
      out.push({
        p: [pa[0] * w0 + pb[0] * w1 + pc[0] * w2,
            pa[1] * w0 + pb[1] * w1 + pc[1] * w2,
            pa[2] * w0 + pb[2] * w1 + pc[2] * w2],
        // every component, whichever pair was searched on — a rule that
        // snapped in structural space still wants to report its metres
        sL: a[0] * w0 + b[0] * w1 + c[0] * w2,
        sC: a[1] * w0 + b[1] * w1 + c[1] * w2,
        st: a[2] * w0 + b[2] * w1 + c[2] * w2,
        lv: a[3] * w0 + b[3] * w1 + c[3] * w2,
        n: triNormal(pa, pb, pc),
        mat: f.m,
        reveal: isRev,
      });
    }
  }
  // THE SKIN WINS WHERE THERE IS SKIN. See the note on `isRev` above: the
  // reveal's bands share their field coordinate with the loop they were inset
  // from, so keeping both would multiply every site inside a glazed zone.
  // Where a real face covers the point the bands are dropped; where the bands
  // are the only body-material surface there is — which is the whole inside of
  // a window frame — they stand, because no site at all is the worse answer.
  const solid = out.filter(h => !h.reveal);
  return solid.length ? solid : out;
}

// ---------------------------------------------------------------------------
// THE OUTWARD NORMAL, and it has to be decided rather than trusted.
// ---------------------------------------------------------------------------
// The quads' winding is consistent within a section, but this file is handed
// meshes that have been through the cut, canopy, rim and interior passes, and
// an inward normal puts a filler cap inside the fuel tank. So the sign is
// taken from the geometry: the body is a closed tube about its own centreline,
// so "outward" is "away from the section centre" — the same test meshAirframe
// casts its rays under. `cy` is the section's own mid-height at this station
// rather than a global axis: a deep nose and a shallow tail do not share a
// centre.
function faceOut(n, p, cy) {
  const rx = p[0], ry = p[1] - cy;
  return (n[0] * rx + n[1] * ry) >= 0 ? n : [-n[0], -n[1], -n[2]];
}

// the mid-height of the body at this station, from the mesh's own fielded
// vertices in a slice around it. Cheap, and it does not need the airframe
// contract to have been built — which matters, because the gear layer only
// publishes AF when the aeroplane HAS gear.
function sectionCY(mesh, z, halfBand) {
  const V = mesh.V, A = mesh.A;
  const band = halfBand || 0.12;
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < V.length; i++) {
    if (!A[i]) continue;
    const p = V[i];
    if (p[2] < z - band || p[2] > z + band) continue;
    if (p[1] < lo) lo = p[1];
    if (p[1] > hi) hi = p[1];
  }
  if (!isFinite(lo)) return 0;
  return (lo + hi) / 2;
}

// ---------------------------------------------------------------------------
// THE SECTION'S OWN ARC AT A STATION — and why sC is asked for as a FRACTION
// ---------------------------------------------------------------------------
// sL in metres is right: a station is a real distance aft of the firewall, and
// a fitting 300 mm behind the cabin is 300 mm behind the cabin on any
// aeroplane. sC in metres is NOT, and the first cut of GEN_ACCESS got this
// wrong in a way that only showed up as silence.
//
// A fuselage SHRINKS. The cabin's section is a metre and a half around; the
// tailpost's is a few hundred millimetres. So a rule that says "0.67 m below
// the waist" is on the belly at the cabin and 300 mm off the aeroplane
// entirely at the tail — and `accessSites` correctly refuses, so the tail
// tie-down simply never appeared and nothing said why. The same error put the
// beacon 310 mm off the spine while asking for the centreline, because the
// cabin's own half-height is nowhere near the crown once you are aft of it.
//
// What a fitting's position round a section actually means is ON THE CROWN, AT
// THE WAIST, ON THE KEEL — and those are fractions. So the table gives `sCf`
// in [-1, +1] and this converts, at the station, against the section's real
// arc. Where a rule genuinely means a distance (a static port 60 mm below the
// waist rail, because that is where the flat is) it may still say `sC`.
// ---------------------------------------------------------------------------
// THE CROWN AND THE KEEL — a GEOMETRIC query, because the field cannot do it
// ---------------------------------------------------------------------------
// lv 5 is the ROOF LONGERON and lv 0 is the KEEL longeron, and a longeron is
// not the centreline: it runs at the roof's own half-width, so an aerial
// placed on lv 5 sits 90 mm off the spine at mid-body. Small enough to read as
// sloppiness rather than as a bug, which is exactly why it needs naming.
//
// AND THE FIELD CANNOT FIND THE SPINE. sC is mirrored across it by
// construction, so (sL, sC) names a point on EACH flank and never one on the
// centreline; at the crown sC is at a maximum, where interpolating is
// unstable and the lookup mostly returns nothing at all. Two attempts went
// this way before the reason was clear: metres round the section, then a
// fraction of the measured arc. Both were the field being asked a question it
// is structurally unable to answer.
//
// So this is geometry. The spine is where |x| is least; the crown and the keel
// are the extremes of y there. It returns a REAL MESH VERTEX, so the site is
// exactly on the skin by construction rather than to a tolerance, and the
// normal comes from a face that actually contains it.
// THE SPINE IS BUILT ONCE PER MESH, not searched per fitting. It is the
// vertices with |x| under a tenth of the local half-width, sorted by station —
// the welded crown and keel chains — and every centreline query is a lookup in
// it. Built lazily and cached against the mesh object, because a rebuild hands
// over a new one and every slider drag is a rebuild.
//
// This replaced a per-fitting search that widened its window until it found
// something, and what it found was the cabin wherever you asked: the fuel cap,
// the comm aerial and the beacon all landed on the same square centimetre of
// cabin roof while each had asked for a different station. A profile cannot do
// that, because the station is an INDEX into it rather than the outcome of a
// search.
const SPINE_CACHE = new WeakMap();

function spineOf(mesh, sign) {
  let rec = SPINE_CACHE.get(mesh);
  if (!rec) SPINE_CACHE.set(mesh, rec = {});
  const key = sign > 0 ? 'up' : 'dn';
  if (rec[key]) return rec[key];
  const A = mesh.A, V = mesh.V;
  // G278: ONLY A VERTEX A FACE USES IS ON THE SPINE. The welded mesh keeps
  // orphan vertices (a pass that cut or replaced faces leaves the old
  // corners behind, field records and all) — measured on the user's build:
  // eleven of them 4-6 m AHEAD of the nose, |x| 0, with stale stations 20
  // and 24 and an sL that put them at the AFT end of the sorted chain. The
  // comm aerial's station bracketed between the pod's last ring and one of
  // those, and the fitting stood on the nose cap.
  const used = new Uint8Array(A.length);
  for (const f of mesh.F) if (f && f.v) for (const j of f.v) if (j < used.length) used[j] = 1;
  // the local half-width, binned along the body, so "near the centreline" is a
  // fraction of the aeroplane THERE rather than an absolute
  const BIN = 0.25, half = new Map();
  for (let i = 0; i < A.length; i++) {
    const a = A[i];
    if (!a || !used[i]) continue;
    const b = Math.round(a[0] / BIN);
    const ax = Math.abs(V[i][0]);
    if (!(half.get(b) >= ax)) half.set(b, ax);
  }
  const best = new Map();
  for (let i = 0; i < A.length; i++) {
    const a = A[i];
    if (!a || !used[i]) continue;
    const hw = half.get(Math.round(a[0] / BIN)) || 0;
    if (hw <= 1e-6 || Math.abs(V[i][0]) > hw * 0.10) continue;
    // AND IT MUST BE ON THE RIGHT SIDE OF THE WAIST. sC is signed — zero on
    // the waist rail, positive upward — so the crown chain is sC > 0 and the
    // keel chain sC < 0, which separates them with no geometry at all. Without
    // this the two lists mix wherever the spine is sparse: over the nose the
    // only centreline vertex in a bin is sometimes the KEEL one, and it went
    // into the crown list and put the fuel cap under the aeroplane.
    if (sign * a[1] <= 0) continue;
    const b = Math.round(a[0] / 0.02);
    const cur = best.get(b);
    if (cur === undefined || sign * V[i][1] > sign * V[cur][1]) best.set(b, i);
  }
  return (rec[key] = Array.from(best.values())
    .sort((x, y) => A[x][0] - A[y][0]));
}

// How far past the ends of the spine a station may ask before it is refused.
// A fitting beyond that has nothing to bolt to, and inventing a station for it
// is how a fitting ends up floating behind the aeroplane.
const CROWN_MAX_OFF = 0.6;

// A CENTRELINE SITE, INTERPOLATED ALONG THE SPINE. `key` selects what `want`
// is measured in: 0 for metres along the body, 2 for the structural station,
// which is how the snap asks.
//
// IT INTERPOLATES RATHER THAN SNAPPING TO THE NEAREST VERTEX, and that is not
// a refinement — it is what makes the aft half of the aeroplane usable at all.
// The crown chain is dense over the cabin and then nearly empty along the boom
// (one bay, no rings), so "the nearest spine vertex" is sometimes a metre and
// a half away. Snapping to it put the beacon on top of the comm aerial; then,
// once that was refused, it put the beacon nowhere. Between two entries the
// spine is a straight run of skin and a point on it is perfectly well defined.
function crownSite(mesh, sL, sign, key, want) {
  const A = mesh.A, V = mesh.V;
  const k = key == null ? 0 : key;
  const target = want == null ? sL : want;
  const list = spineOf(mesh, sign);
  if (!list.length) return null;

  // BRACKET IT, IN WHICHEVER DIRECTION THE KEY RUNS. The list is sorted by sL
  // ascending, and st is monotone along it — but DESCENDING: the stations are
  // numbered from the nose, so st falls from 11 at the firewall to 0 at the
  // tailpost while sL rises. A walk that assumed ascending fell straight
  // through to list[0] and put every centreline fitting on the nose cap.
  const end = list.length - 1;
  const up = A[list[end]][k] >= A[list[0]][k];
  const cmp = (i, t) => up ? A[list[i]][k] <= t : A[list[i]][k] >= t;
  let lo = 0, hi = end;
  if (!cmp(0, target)) { lo = hi = 0; }
  else if (cmp(end, target)) { lo = hi = end; }
  else {
    for (let i = 0; i < end; i++)
      if (cmp(i, target) && !cmp(i + 1, target)) { lo = i; hi = i + 1; break; }
  }
  const ia = list[lo], ib = list[hi];
  const da = A[ia][k], db = A[ib][k];
  const t = (hi === lo || Math.abs(db - da) < 1e-9) ? 0
          : Math.max(0, Math.min(1, (target - da) / (db - da)));
  // OFF THE END IS A REFUSAL, not an extrapolation: a fitting past the tailpost
  // has nothing to bolt to, and inventing a station for it is how a fitting
  // ends up floating behind the aeroplane.
  if (k === 0) {
    const first = A[list[0]][0], last = A[list[end]][0];
    if (target < first - CROWN_MAX_OFF || target > last + CROWN_MAX_OFF)
      return null;
  }
  // G278: THE STATION LOOKUP REFUSES TOO. A snapped station off the chain's
  // range clamped to list[0] — the NOSE — and the comm aerial of a twin-boom
  // pod (its deck ends at the bulkhead) stood on the nose cap, tilted with
  // it (the user: "the shark fin is positioned on the nose, and not even
  // pointing straight up"). Half a station of slack, no more.
  if (k === 2) {
    let lo2 = Infinity, hi2 = -Infinity;
    for (const i of list) { lo2 = Math.min(lo2, A[i][2]); hi2 = Math.max(hi2, A[i][2]); }
    if (target < lo2 - 0.5 || target > hi2 + 0.5) return null;
  }
  const lerp = (u, v2) => u + (v2 - u) * t;
  const near = t < 0.5 ? ia : ib;
  const a = A[ia], b = A[ib];
  const hit = {
    p: [lerp(V[ia][0], V[ib][0]), lerp(V[ia][1], V[ib][1]),
        lerp(V[ia][2], V[ib][2])],
    sL: lerp(a[0], b[0]), sC: lerp(a[1], b[1]),
    st: lerp(a[2], b[2]), lv: lerp(a[3], b[3]),
    n: [0, sign, 0], mat: 'body',
  };
  // the normal and the material from a face the nearer vertex is a corner of.
  // THE CROWN VERTEX IS OFTEN A SEAM — the cabin's centre column is shared
  // between the skylight and the pillar either side of it — so the faces round
  // it do not agree about what this place is made of. Prefer one that is real
  // skin: an aerial on the pillar beside the glazing is right, and an aerial
  // refused because the first face happened to be the window is not.
  let fallback = null;
  for (const f of mesh.F) {
    const ids = f && f.v;
    if (!ids || ids.length < 3 || ids.indexOf(near) < 0) continue;
    let bare = false;
    for (const j of ids) if (!A[j]) { bare = true; break; }
    if (bare) continue;
    const nn = triNormal(V[ids[0]], V[ids[1]], V[ids[2]]);
    const rec = { n: nn[1] * sign >= 0 ? nn : [-nn[0], -nn[1], -nn[2]], m: f.m };
    if (!NOT_SKIN.has(f.m)) { hit.n = rec.n; hit.mat = rec.m; return hit; }
    if (!fallback) fallback = rec;
  }
  if (fallback) { hit.n = fallback.n; hit.mat = fallback.m; }
  return hit;
}

// G278: THE CROWN'S RINGS — every station of the spine that is a real ring
// (an integer st) and real skin, as sites, sL ascending. What a crown fitting
// falls back to when its own station has nothing to bolt to: the top of the
// aeroplane, which is the cabin's and the passenger bays' pillars — always
// there, whatever the tail does.
function crownRings(mesh, sign) {
  const A = mesh.A;
  const out = [];
  for (const i of spineOf(mesh, sign)) {
    const st = A[i][2];
    if (Math.abs(st - Math.round(st)) > 1e-3) continue;
    const h = crownSite(mesh, A[i][0], sign);
    // real skin, and FACING the way the chain does — the aft ring's crown
    // vertex is the bulkhead's edge, whose face looks aft, not up
    if (h && !NOT_SKIN.has(h.mat) && h.n[1] * sign > 0.3) out.push(h);
  }
  return out;
}

// G297: A CROWN SITE AT A BODY STATION given as z (cage units) rather than
// as metres along the body — the spine's sL is interpolated between the two
// vertices bracketing that z, then the ordinary lookup runs. What a crown
// fitting falls back to when its rings are all spoken for: 'just ahead of
// the fin' is a z, not an sL.
function crownAtZ(mesh, z, sign) {
  const A = mesh.A, V = mesh.V;
  const list = spineOf(mesh, sign).slice().sort((a, b) => V[a][2] - V[b][2]);
  if (list.length < 2) return null;
  if (z < V[list[0]][2] || z > V[list[list.length - 1]][2]) return null;
  for (let i = 0; i + 1 < list.length; i++) {
    const a = list[i], b = list[i + 1];
    if (z >= V[a][2] && z <= V[b][2]) {
      const t = (z - V[a][2]) / Math.max(1e-9, V[b][2] - V[a][2]);
      return crownSite(mesh, A[a][0] + (A[b][0] - A[a][0]) * t, sign);
    }
  }
  return null;
}

// THE BAND HAS TO WIDEN, and the reason is the boom. Subdivision follows the
// RINGS, and GEN_BUILD_GRAMMAR's own note says the aft body is "a single ~4 m
// bay with no ring in it at all" — so between the cabin and the tailpost the
// vertices are hundreds of millimetres apart in sL. A fixed 180 mm window
// finds nothing out there and every aft fitting silently vanishes, which is
// how the tail tie-down went missing on the first run.
//
// So it widens until it has enough of a section to measure, and gives up
// rather than reporting an arc it inferred from three vertices.
function sectionArc(mesh, sL, band) {
  const A = mesh.A;
  let b = band || 0.18;
  for (let pass = 0; pass < 6; pass++, b *= 2) {
    let lo = 0, hi = 0, seen = 0;
    for (let i = 0; i < A.length; i++) {
      const a = A[i];
      if (!a) continue;
      if (a[0] < sL - b || a[0] > sL + b) continue;
      if (a[1] < lo) lo = a[1];
      if (a[1] > hi) hi = a[1];
      seen++;
    }
    // eight vertices is two levels either side of the waist on both flanks —
    // the least that can describe a section rather than a corner of one
    if (seen >= 8 && hi > 1e-4 && lo < -1e-4) return { lo, hi, band: b };
  }
  return null;
}

// ---------------------------------------------------------------------------
// THE SNAP — a rounding, because the field already did the work
// ---------------------------------------------------------------------------
//   'free'     where the rule asked
//   'ring'     the nearest structural ring       st -> round(st)
//   'bay'      the middle of the bay it fell in  st -> floor(st) + 0.5
//   'rail'     the nearest structural rail       lv -> round(lv)
//   'bayrail'  both
//
// 'bay' is the one the design names and the one most fittings want: an access
// panel goes BETWEEN frames, not on one, because a frame is exactly what it is
// there to reach past. A panel centred on a former is the tell that a hatch
// was placed by eye.
function snapTo(mode, st, lv) {
  switch (mode) {
    case 'ring':    return [Math.round(st), lv];
    case 'bay':     return [Math.floor(st) + 0.5, lv];
    case 'rail':    return [st, Math.round(lv)];
    case 'bayrail': return [Math.floor(st) + 0.5, Math.round(lv)];
    default:        return [st, lv];
  }
}

// ---------------------------------------------------------------------------
// accessSites(mesh, rule) -> [site, ...]
// ---------------------------------------------------------------------------
//   rule = { sL, sC,                          the target, in metres
//            snap: 'free'|'ring'|'bay'|'rail'|'bayrail',
//            side: 'both'|'port'|'star',
//            allow: [material names] }        optional widening of NOT_SKIN
//
// RETURNS AN EMPTY LIST RATHER THAN A GUESS. G65.1's ruling, in its own words:
// "an instrument in the wrong place is worse than no instrument". A rule whose
// station is off the end of a short fuselage, or which lands on the
// windscreen, yields nothing and the fitting is simply not fitted — which is
// also how a failing `need()` reads downstream, so the two are one behaviour.
function accessSites(mesh, rule) {
  if (!mesh || !mesh.A || !mesh.V || !mesh.F) return [];
  const r = rule || {};
  const sL = r.sL || 0;
  // A RULE GIVES `lv` OR `sC`, and `lv` is what almost all of them want.
  //
  // TWO EARLIER FORMULATIONS FAILED HERE, both silently, and the failure is
  // worth keeping because it is the same shape twice. First `sC` in METRES: a
  // fuselage shrinks, so "0.67 m below the waist" is on the belly at the cabin
  // and off the aeroplane entirely at the tailpost — the tail tie-down simply
  // never appeared. Then `sCf` as a FRACTION of the measured section arc:
  // better, but the arc has to be sampled over a fore-aft window (the boom is
  // one 4 m bay with no ring in it), and the window's MAXIMUM overshoots the
  // section at its aft end, so the crown fittings fell off too.
  //
  // `lv` needs no measurement at all. It IS the around-the-section structural
  // coordinate, exact at every station: 0 keel, 2 waist, 5 roof. "On the
  // crown" is lv 5 and nothing else, wherever you ask.
  //   lv: 'crown' | 'keel'  the centreline, top or bottom (see above)
  //   lv: <number>          a structural rail, 0 keel .. 5 roof
  //   sC: <metres>          up from the waist, for a rule that means a
  //                         distance (a static port 60 mm below the rail,
  //                         because that is where the flat is)
  let hits;
  if (r.lv === 'crown' || r.lv === 'keel') {
    const h = crownSite(mesh, sL, r.lv === 'crown' ? 1 : -1);
    if (!h) return [];
    hits = [h];
  } else if (r.lv != null) {
    hits = fieldHits(mesh, AX_RAIL, sL, r.lv);
  } else {
    hits = fieldHits(mesh, AX_METRIC, sL, r.sC || 0);
  }
  if (!hits.length) return [];

  // Snap in structural space, then look the snapped station back up. The
  // second lookup is on (st, lv) — the same function, a different pair — so
  // the snapped point is a REAL point on the skin rather than the first one
  // nudged, which would drift off a curved section.
  const mode = r.snap || 'free';
  const onSpine = (r.lv === 'crown' || r.lv === 'keel');
  const onWing = (r.side === 'upper' || r.side === 'lower');
  if (mode !== 'free') {
    const [ts, tl] = snapTo(mode, hits[0].st, hits[0].lv);
    if (onSpine) {
      // A CENTRELINE FITTING SNAPS ALONG THE BODY ONLY. Re-looking-up in
      // (st, lv) space would find the ROOF LONGERON at that station and throw
      // the spine away — which is what put the fuel cap, the comm aerial and
      // the beacon 110 mm off the centreline while each had asked to be on it.
      // The profile is indexed by station, so this is a LOOKUP and not a
      // solve; the secant solve it replaced diverged on the boom, where the
      // stations are metres apart and its gradient meant nothing.
      const snapped = crownSite(mesh, sL, r.lv === 'crown' ? 1 : -1, 2, ts);
      if (!snapped) return [];
      hits = [snapped];
    } else {
      const snapped = fieldHits(mesh, AX_STRUCT, ts, tl);
      // a snap that leaves the body is not a fitting slightly out of place, it
      // is a fitting with nothing to bolt to
      if (!snapped.length) return [];
      hits = snapped;
    }
  }

  const blocked = new Set(NOT_SKIN);
  for (const m of (r.allow || [])) blocked.delete(m);

  const seen = [], out = [];
  for (const h of hits) {
    if (blocked.has(h.mat)) continue;
    // dedup by position: a target on a rail is claimed by the quads on both
    // sides of it, so the same point arrives twice (four times at sC = 0)
    let dup = false;
    for (const q of seen)
      if (Math.abs(q[0] - h.p[0]) < 1e-4 && Math.abs(q[1] - h.p[1]) < 1e-4 &&
          Math.abs(q[2] - h.p[2]) < 1e-4) { dup = true; break; }
    if (dup) continue;
    seen.push(h.p);
    // A WING IS NOT A TUBE. `faceOut` orients away from the SECTION CENTRE,
    // which is exactly right for a closed fuselage and meaningless out on a
    // wing panel — there the test is dominated by the spanwise coordinate and
    // returns whatever it likes. Measured: it handed back a site on the wing's
    // UPPER surface carrying a DOWNWARD normal, and the aileron cover was
    // drawn into the skin, invisible from every angle. Wings orient by their
    // own geometry, below.
    if (!onWing) h.n = faceOut(h.n, h.p, sectionCY(mesh, h.p[2]));
    h.side = h.p[0] > 1e-4 ? 'star' : (h.p[0] < -1e-4 ? 'port' : 'centre');
    // A DOOR'S EDGE AND ITS JAMB ARE ONE SITE (2026-09-14). The doors are
    // cut on every build now (`cutParts` retired), and a ring station on a
    // door's edge is claimed twice: by the door's recessed edge (`body`,
    // 4 mm in) and by the jamb beside it (a pillar material) — 10 mm apart,
    // so the exact-position dedup above lets both through and the venturi
    // was fitted twice on the stock build, 11 mm apart. Two hits on one
    // side within a door gap + recess of each other are the same place;
    // the one further OUT is the skin proper, and keeps.
    if (!onWing) {
      let merged = false;
      for (let i = 0; i < out.length; i++) {
        const q = out[i];
        if (q.side !== h.side) continue;
        if (Math.abs(q.p[0] - h.p[0]) > SAME_SITE || Math.abs(q.p[1] - h.p[1]) > SAME_SITE ||
            Math.abs(q.p[2] - h.p[2]) > SAME_SITE) continue;
        if (Math.abs(h.p[0]) > Math.abs(q.p[0])) out[i] = h;
        merged = true; break;
      }
      if (merged) continue;
    }
    out.push(h);
  }

  const want = r.side || 'both';
  if (want === 'port' || want === 'star')
    return out.filter(h => h.side === want || h.side === 'centre');
  // 'centre' — a fitting ON the spine or the keel: the filler cap on the cowl
  // deck, the aerial on the turtledeck, the sump drain under the belly. The
  // crown and keel chains are SHARED between the two halves (P() welds with x
  // snapped to 0), so the site is genuinely single there — but a rule that
  // asks for the centreline and lands slightly off it must not silently
  // become two fittings 40 cm apart. Take the one nearest the spine, and only
  // that one.
  // 'upper' / 'lower' — A WING SURFACE, not a flank. See THE WING IS THE SAME
  // FOUR NUMBERS above: chordwise distance from the LE is identical on both
  // skins, so a target names FOUR points on a pair of wings — upper and lower,
  // port and starboard.
  //
  // CHOOSE BY HEIGHT, NOT BY THE NORMAL. The winding of an imported loft is
  // not something to trust, and the first cut trusted it: it filtered on the
  // sign of n.y and picked a point on the UPPER surface for a 'lower' rule,
  // because `faceOut` had already turned that normal the wrong way round. The
  // two skins at one station differ by the aerofoil's thickness — 94 mm on the
  // stock wing — so which is which is not in question. Then the normal is SET
  // from the answer rather than consulted for it.
  if (want === 'upper' || want === 'lower') {
    const s2 = want === 'upper' ? 1 : -1;
    const keep = [];
    for (const sgn of [1, -1]) {
      let best = null;
      for (const h of out) {
        if (h.p[0] * sgn <= 0) continue;
        if (!best || s2 * h.p[1] > s2 * best.p[1]) best = h;
      }
      if (!best) continue;
      if (best.n[1] * s2 < 0) best.n = [-best.n[0], -best.n[1], -best.n[2]];
      keep.push(best);
    }
    return keep;
  }
  if (want === 'centre') {
    let best = null;
    for (const h of out)
      if (!best || Math.abs(h.p[0]) < Math.abs(best.p[0])) best = h;
    return best ? [best] : [];
  }
  return out;
}

// ---------------------------------------------------------------------------
// THE MOUNTING FRAME AT A SITE
// ---------------------------------------------------------------------------
// +z is the nose, so AFT is -z. `fore` is that direction laid flat on the
// surface; `side` completes a right-handed set with the outward normal. A
// form is authored once in (side, fore, normal) and lands correctly on a flat
// flank, a curved turtledeck or a tapering boom without knowing which it is.
//
// IT LIVES HERE AND NOT IN THE LAYER because the gate has to build the same
// frame the aeroplane does. A second copy in the verdict would drift from the
// first inside a week, and the drift would be invisible — both would look
// like fittings.
function frameAt(p, n) {
  const aft = [0, 0, -1];
  const d = n[0] * aft[0] + n[1] * aft[1] + n[2] * aft[2];
  let fore = [aft[0] - n[0] * d, aft[1] - n[1] * d, aft[2] - n[2] * d];
  // ON THE NOSE CAP the outward normal IS the fore-aft axis, so that
  // projection collapses. Fall back to "up, flattened onto the surface",
  // which is well defined everywhere the first one is not.
  if (Math.hypot(fore[0], fore[1], fore[2]) < 1e-6) {
    const up = [0, 1, 0];
    const d2 = n[0] * up[0] + n[1] * up[1] + n[2] * up[2];
    fore = [up[0] - n[0] * d2, up[1] - n[1] * d2, up[2] - n[2] * d2];
  }
  const fl = Math.hypot(fore[0], fore[1], fore[2]) || 1;
  fore = [fore[0] / fl, fore[1] / fl, fore[2] / fl];
  const side = [n[1] * fore[2] - n[2] * fore[1],
                n[2] * fore[0] - n[0] * fore[2],
                n[0] * fore[1] - n[1] * fore[0]];
  const sl = Math.hypot(side[0], side[1], side[2]) || 1;
  return { p, n, fore, side: [side[0] / sl, side[1] / sl, side[2] / sl] };
}

// ---------------------------------------------------------------------------
// THE WING IS THE SAME FOUR NUMBERS MEANING SOMETHING ELSE (G84)
// ---------------------------------------------------------------------------
// G68.1 gave the wing its own surface field, and deliberately kept the shape:
//
//   sL  spanwise metres from the ROOT      (the fuselage's: aft of the firewall)
//   sC  chordwise metres from the LE       (the fuselage's: up from the waist)
//   st  INTEGER AT EVERY RIB               (the fuselage's: at every ring)
//   lv  0 at the front spar, 1 at the rear (the fuselage's: keel 0 .. roof 5)
//
// So every function above works on a wing already and none of them had to
// learn what a wing is. What differs is only what a rule MEANS by them, and
// one real thing: **the wing's sC does not distinguish upper from lower.** It
// is chordwise distance from the leading edge, so a point 160 mm back is on
// BOTH skins — the same doubling the fuselage has across its flanks, in a
// different axis. The fuselage picks a flank by the sign of x; the wing picks
// a surface by which way the normal points, which is `side: 'upper' | 'lower'`
// below.
//
// A filler cap goes on TOP (you pour downward) and a bellcrank cover
// underneath (that is where the bellcrank is), so getting this wrong is not a
// detail — it is the cap on the underside of the wing.

// A THREE BufferGeometry, adapted into the { V, F, A } shape fieldHits reads.
// The wing layer emits indexed geometry per class with an `aStruct` attribute
// (_cage_wing.js:293); the cage emits plain arrays. One adapter rather than a
// second lookup, because a second lookup would drift from the first.
function geoMesh(list, matOf) {
  const V = [], A = [], F = [];
  for (const rec of (Array.isArray(list) ? list : [list])) {
    const geo = rec && (rec.geo || rec.geometry || rec);
    if (!geo || !geo.attributes || !geo.attributes.position) continue;
    const pos = geo.attributes.position, fld = geo.attributes.aStruct;
    if (!fld) continue;                       // no field, nothing to place on
    const idx = geo.index;
    const base = V.length;
    // `xf` bakes a mesh's own placement into the vertices as they are read, so
    // a caller that traverses a scene graph does not have to flatten it first.
    // Kept as a plain function rather than a Matrix4 because this file runs in
    // node, where there is no THREE.
    const xf = rec && rec.xf;
    for (let i = 0; i < pos.count; i++) {
      const q = [pos.getX(i), pos.getY(i), pos.getZ(i)];
      V.push(xf ? xf(q) : q);
      A.push([fld.getX(i), fld.getY(i), fld.getZ(i), fld.getW(i)]);
    }
    const m = (matOf && matOf(rec)) || (rec && rec.name) || 'wing';
    const n = idx ? idx.count : pos.count;
    for (let k = 0; k + 2 < n; k += 3)
      F.push({ v: idx ? [base + idx.getX(k), base + idx.getX(k + 1),
                         base + idx.getX(k + 2)]
                      : [base + k, base + k + 1, base + k + 2], m });
  }
  return V.length ? { V, A, F } : null;
}

// (z, ang) for the airframe contract — fitFrame/fitPad speak the gear bench's
// cylindrical coordinates, where ang is measured FROM THE KEEL (0 = straight
// down, +/- pi/2 = the flanks; _gear_gen.js:515 casts its ray along
// [sin(ang), -cos(ang)] from the section centre). The site is already a point
// in the same frame, so this is the conversion and nothing more.
//
// It is deliberately a SECOND derivation of the same place: the field found
// the point by interpolation, the contract finds it by ray cast, and GATE
// ACCESS asserts the two agree to a millimetre. Two independent routes to one
// answer is the only cheap way to catch a frame convention that has silently
// drifted.
function siteToAF(AF, site) {
  const z = site.p[2];
  const cy = AF && AF.cyAt ? AF.cyAt(z) : 0;
  return { z, ang: Math.atan2(site.p[0], -(site.p[1] - cy)) };
}

// THE DOOR HANDLE'S SITE (G310, the fitment study P4). `rec` is one door's
// outline (CAGE2.cageDoorEdges: fwd / aft / top / bot runs, the door's mean
// outward normal, cage units); `edge` is the HINGE edge (0 forward, 1 top,
// 2 aft) and the handle goes on the opposite one: at the run's mid-height,
// `inset` metres into the panel along the door's own plane, on the panel's
// surface (the point is walked between the two opposite runs, so it lies
// on the door's own chord — a curved flank's sagitta over 6 cm is nothing,
// and the access layer's sagitta lift takes the rest). Returns the site the
// access layer's forms take: p, n and the door's key as its material.
function doorHandleSite(rec, o) {
  o = o || {};
  // DOOR-HINGES-2: with the sheet in hand, the handle goes on the door's solid
  // skin (doorHandleOnSkin, below) - null means nowhere clear, never the glass
  if (o.mesh) return doorHandleOnSkin(rec, o);
  // a gull door (hinged on top) carries its handle LOW on the aft edge —
  // the sill's own run turns under the belly and a site walked up from it
  // sat 36 mm inside the flank
  const edge = Math.round(o.edge || 0);
  const from = edge === 2 ? rec.fwd : rec.aft;
  const to = edge === 2 ? rec.aft : rec.fwd;
  if (!from || !to) return null;
  // WAIST HEIGHT, not mid-height: a door runs from the sill to the roof
  // and its middle is where a low wing's root fairing is (the handle stood
  // inside the wing, 15 mm); a hand reaches for a handle at the waist, 0.62
  // of the way up, with the nudge on top
  // ...along the run's OWN polyline (the door's edge follows the curved
  // flank; the chord between its ends passed 78 mm inside the cabin)
  const up = edge === 1 ? 0.22 : 0.62;
  const at = r => {
    const pts = r.pts || [r.A, r.B];
    const L = []; let tot = 0;
    for (let i = 1; i < pts.length; i++) { tot += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]); L.push(tot); }
    const want = up * tot; let i = 0;
    while (i < L.length - 1 && L[i] < want) i++;
    const p = pts[i], q = pts[i + 1], l0 = i ? L[i - 1] : 0, seg = L[i] - l0;
    const u = seg > 1e-9 ? (want - l0) / seg : 0;
    return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u];
  };
  const a = at(from), b = at(to);
  const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1;
  const t = Math.max(0.02, Math.min(0.45, ((o.inset == null ? 0.06 : o.inset) + (o.dSL || 0)) / L));
  const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + (o.dLV || 0), a[2] + (b[2] - a[2]) * t];
  return { p, n: rec.n.slice(), sL: 0, sC: 0, st: 0, lv: 0, mat: 'door',
           side: rec.sgn > 0 ? 'star' : 'port', doorKey: rec.doorKey };
}

// ---------------------------------------------------------------------------
// A HANDLE IS NEVER ON THE GLASS (DOOR-HINGES-2, 2026-10-27, A0 and the user:
// "it must NEVER sit on top of a window or any glazing"). The site above put
// the handle at 0.62 of the opposite run's arc, and a door zone takes its
// window by design: on the Cub, the Jodel, the stock and the player builds
// the 115 mm U stood across the sill, a third of it on the glass. The
// placement now works on the FLANK AS DRAWN: one side of the sheet seen
// along x - each face a triangle in (z, y) carrying its x, its outward
// normal and its flags (`win` the glass, `doorKey` the door's own skin) -
// and the handle's footprint (its long axis, its half-length and half-
// height, each grown by a clearance) is a rectangle that must land wholly
// on the faces it is allowed (the door's solid skin, else the frame round
// it), with no glazed face under any of its samples and no glass vertex
// inside it. The outermost face under a point is the one it sees (a wing
// root or a fairing behind the flank does not count).
const FLANK_SKIP = new Set(['joint', 'doorSeal', 'paneEdge']);
function flankOf(mesh, sgn, box) {
  const V = mesh.V, tris = [], glassV = [];
  for (const f of mesh.F) {
    if (f.shoulder || f.doorPanel || !f.v || f.v.length < 3) continue;
    const vs = f.v.map(i => V[i]);
    let cx = 0, cy = 0, cz = 0;
    for (const p of vs) { cx += p[0]; cy += p[1]; cz += p[2]; }
    cx /= vs.length; cy /= vs.length; cz /= vs.length;
    if (cx * sgn <= 0) continue;
    if (box && (cz < box.z0 || cz > box.z1 || cy < box.y0 || cy > box.y1)) continue;
    for (let k = 1; k + 1 < vs.length; k++) {
      const a = vs[0], b = vs[k], c = vs[k + 1];
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const L = Math.hypot(n[0], n[1], n[2]);
      if (L < 1e-12) continue;
      n = [n[0] / L, n[1] / L, n[2] / L];
      if (n[0] * sgn < 0) n = [-n[0], -n[1], -n[2]];
      if (n[0] * sgn < 0.2) continue;                 // seen edge-on from the side: not the flank
      tris.push({ a, b, c, n, f, glass: !!f.win,
                  z0: Math.min(a[2], b[2], c[2]), z1: Math.max(a[2], b[2], c[2]),
                  y0: Math.min(a[1], b[1], c[1]), y1: Math.max(a[1], b[1], c[1]) });
      if (f.win) glassV.push([a[2], a[1]], [b[2], b[1]], [c[2], c[1]]);
    }
  }
  // R5 (2b, PERF-LEAD 7 Dec; the user: "absolute garage responsiveness"): THE FACES BUCKETED. find() walked every flank
  // triangle for each of rectClear's 45 samples, over up to 6 561 candidates a clearSite search (the off-the-doors
  // fittings: 103 of the access layer's 165 ms on the Jodel's span release). A grid over the triangles' (z, y) boxes,
  // each cell keeping its triangles in the list's own order: the same triangles tested, in the same order, for any
  // point (a point outside a triangle's box was skipped anyway) - the same answer, ties included. Built at the first find
  const G = { n: 0 };
  const grid = () => {
    let Z0 = Infinity, Z1 = -Infinity, Y0 = Infinity, Y1 = -Infinity;
    for (const t of tris) { if (t.z0 < Z0) Z0 = t.z0; if (t.z1 > Z1) Z1 = t.z1; if (t.y0 < Y0) Y0 = t.y0; if (t.y1 > Y1) Y1 = t.y1; }
    const n = Math.max(1, Math.min(64, Math.round(Math.sqrt(tris.length / 2))));
    const dz = (Z1 - Z0) / n || 1, dy = (Y1 - Y0) / n || 1;
    const ci = (v, v0, d) => Math.max(0, Math.min(n - 1, Math.floor((v - v0) / d)));
    const cells = Array.from({ length: n * n }, () => []);
    for (const t of tris) {
      const a0 = ci(t.z0, Z0, dz), a1 = ci(t.z1, Z0, dz), b0 = ci(t.y0, Y0, dy), b1 = ci(t.y1, Y0, dy);
      for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) cells[a * n + b].push(t);
    }
    Object.assign(G, { n, Z0, Z1, Y0, Y1, dz, dy, ci, cells });
  };
  // the outermost face over (z, y): its point and normal
  const find = (z, y) => {
    if (!G.n) grid();
    if (z < G.Z0 || z > G.Z1 || y < G.Y0 || y > G.Y1) return null;
    let best = null;
    for (const t of G.cells[G.ci(z, G.Z0, G.dz) * G.n + G.ci(y, G.Y0, G.dy)]) {
      if (z < t.z0 || z > t.z1 || y < t.y0 || y > t.y1) continue;
      const { a, b, c } = t;
      const d = (b[2] - a[2]) * (c[1] - a[1]) - (c[2] - a[2]) * (b[1] - a[1]);
      if (Math.abs(d) < 1e-14) continue;
      const l1 = ((z - a[2]) * (c[1] - a[1]) - (c[2] - a[2]) * (y - a[1])) / d;
      const l2 = ((b[2] - a[2]) * (y - a[1]) - (z - a[2]) * (b[1] - a[1])) / d;
      if (l1 < -1e-9 || l2 < -1e-9 || l1 + l2 > 1 + 1e-9) continue;
      const x = a[0] + (b[0] - a[0]) * l1 + (c[0] - a[0]) * l2;
      if (!best || x * sgn > best.x * sgn) best = { x, t };
    }
    return best;
  };
  return { tris, glassV, find, sgn };
}
// does a rectangle centred (cz, cy), long axis `ax` (2-D unit, in z-y), half
// sizes hl x hh, lie wholly on faces `ok` accepts, off every glazed one?
function rectClear(FL, cz, cy, ax, hl, hh, ok) {
  const px = [-ax[1], ax[0]];
  for (let i = -4; i <= 4; i++) for (let j = -2; j <= 2; j++) {
    const z = cz + ax[0] * hl * i / 4 + px[0] * hh * j / 2, y = cy + ax[1] * hl * i / 4 + px[1] * hh * j / 2;
    const h = FL.find(z, y);
    if (!h || h.t.glass || !ok(h.t.f)) return false;
  }
  for (const g of FL.glassV) {
    const dz = g[0] - cz, dy = g[1] - cy;
    if (Math.abs(dz * ax[0] + dy * ax[1]) < hl && Math.abs(dz * px[0] + dy * px[1]) < hh) return false;
  }
  return true;
}
// the site at (z, y) on the flank: the face's point and its outward normal
// (the handle's long axis rides along, as a 3-D direction in the tangent plane)
function flankSite(FL, z, y, ax) {
  const h = FL.find(z, y);
  if (!h) return null;
  const n = h.t.n, a3 = [0, ax[1], ax[0]];
  const d = a3[0] * n[0] + a3[1] * n[1] + a3[2] * n[2];
  let al = [a3[0] - n[0] * d, a3[1] - n[1] * d, a3[2] - n[2] * d];
  const L = Math.hypot(al[0], al[1], al[2]) || 1;
  al = [al[0] / L, al[1] / L, al[2] / L];
  return { p: [h.x, y, z], n: n.slice(), along: al };
}
// PILLAR-ANCHORS (2026-11-02): A FITTING ON A PILLAR. The band z0..z1 (cage units, a pillar of PILLAR_SITE's
// record), the target height y, the footprint's half sizes (hl fore-aft, hh up-down - fore-aft held inside the
// band less 2 mm, a step's plate is wider than a 75 mm post and its centre column is what must stand on it): the
// nearest rectangle to (band middle, y) - walked up and down by 5 mm steps, `reach` either way - whose every sample
// is on skin that is NOT a door's (the pillar's own faces, the frame round it), off every pane. -> a site on the
// outermost skin there ({ p, n, along }, cage units) or null.
function pillarSite(mesh, sgn, z0, z1, y, hl, hh, o) {
  o = o || {};
  const U = +o.FS || 1, reach = (o.reach || 0.25) / U, step = 0.005 / U;
  const zc = 0.5 * (z0 + z1), hz = Math.max(0.002 / U, Math.min(hl, 0.5 * (z1 - z0) - 0.002 / U));
  const FL = flankOf(mesh, sgn, { z0: z0 - 0.2 / U, z1: z1 + 0.2 / U, y0: y - reach - 0.3 / U, y1: y + reach + 0.3 / U });
  const ok = f => !f.doorKey && f.dd == null && !FLANK_SKIP.has(f.m);   // (DRAWN DOORS: a drawn door's panel is a door's skin too)
  for (let k = 0; k * step <= reach; k++)
    for (const sg of k ? [1, -1] : [1]) {
      const yy = y + sg * k * step;
      if (o.avoid && o.avoid(zc, yy)) continue;
      if (rectClear(FL, zc, yy, [1, 0], hz, hh, ok)) {
        const st = flankSite(FL, zc, yy, [0, 1]);
        if (st) return st;
      }
    }
  return null;
}
// OFF A DOOR, ANYWHERE NEAR (PILLAR-ANCHORS): the nearest rectangle to (z, y) - 1 cm steps out to `reach`, a step
// along the body counting twice a step up or down and down before up (a plate that was on a door's bottom goes under
// its sill before it goes along to a post or up it) - whose
// samples are all on skin that is not a door's (or what `o.ok` accepts), off the glass, and that `avoid` does not
// refuse. -> a site or null.
// R5 (2b, PERF-LEAD 7 Dec): THE SAME SEARCH, ONCE. A release that kept the sheet (a wing row, a tail row) ran the
// access layer's off-the-doors searches again on the same skin for the same fittings: two thirds of the layer's task
// (the Jodel: 103 of 165 ms in five calls). The caller passes `o.memo`, a key it built for what its `avoid` and `ok`
// read (memoKey below: the sheet's stamp and the pillars' survey, once a layer run; then the plates it already
// placed on that flank); with the call's own numbers it finds the answer of a search already made. The answer is
// handed back as a copy. Off: ?sitememo=0, FIT_SITE.memoOn = false, or RELEASE_FAST_OFF (GATE INSTANT's long way).
const CLEAR_MEMO = new Map();
const strH = s => { s = String(s); let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1000003; return h; };
function memoKey(mesh, extra) {
  if (!memoOn() || !mesh || !mesh.V || !mesh.F) return null;
  let x; try { x = JSON.stringify(extra === undefined ? null : extra); } catch (e) { return null; }
  const V = mesh.V, F = mesh.F, SH = new Map(); let a = 0, b = 0;
  const sh = s => { if (s == null) return 0; let h = SH.get(s); if (h === undefined) SH.set(s, h = strH(s)); return h; };
  for (let i = 0; i < V.length; i++) { const p = V[i]; a += (p[0] + p[1] * 3.1 + p[2] * 7.3) * ((i % 13) + 1); }
  for (let i = 0; i < F.length; i++) { const f = F[i]; if (!f || !f.v) { b += 0.5; continue; }
    let s = f.v.length * 31 + sh(f.m) + sh(f.doorKey) * 3 + (f.win ? 17 : 0) + (f.shoulder ? 19 : 0) + (f.doorPanel ? 23 : 0) + sh(f.dd) * 5;
    for (let j = 0; j < f.v.length; j++) s += f.v[j] * (j + 2);
    b += s * ((i % 11) + 1); }
  return V.length + ':' + F.length + ':' + a + ':' + b + ':' + x.length + ':' + strH(x);
}
function memoOn() {
  const W = typeof window !== 'undefined' ? window : null;
  if (W && W.RELEASE_FAST_OFF) return false;
  if (API.memoOn === false) return false;
  return !/(^|[?&])sitememo=0(&|$)/.test((typeof location !== 'undefined' && location.search) || '');
}
const siteCopy = s => s && JSON.parse(JSON.stringify(s));
function clearSite(mesh, sgn, z, y, hl, hh, o) {
  o = o || {};
  if (o.memo && memoOn()) {
    const k = o.memo + '|' + [sgn, z, y, hl, hh, +o.FS || 1, o.reach || 0.4].join(',');
    if (CLEAR_MEMO.has(k)) { API.memoHits = (API.memoHits || 0) + 1; return siteCopy(CLEAR_MEMO.get(k)); }
    const r = clearSite(mesh, sgn, z, y, hl, hh, Object.assign({}, o, { memo: null }));
    if (CLEAR_MEMO.size > 400) CLEAR_MEMO.clear();
    CLEAR_MEMO.set(k, siteCopy(r));
    return r;
  }
  const U = +o.FS || 1, reach = (o.reach || 0.4) / U, step = 0.01 / U;
  const FL = flankOf(mesh, sgn, { z0: z - reach - hl - 0.1 / U, z1: z + reach + hl + 0.1 / U, y0: y - reach - hh - 0.1 / U, y1: y + reach + hh + 0.1 / U });
  const ok = o.ok || (f => !f.doorKey && f.dd == null && !FLANK_SKIP.has(f.m));
  const c = [];
  for (let dz = -reach; dz <= reach + 1e-9; dz += step)
    for (let dy = -reach; dy <= reach + 1e-9; dy += step)
      c.push({ z: z + dz, y: y + dy, s: 2 * Math.abs(dz) + Math.abs(dy) + (dy > 0 ? 0.5 * step : 0) });
  c.sort((a, b) => a.s - b.s);
  for (const q of c) {
    if (q.s > 2 * reach) break;
    if (o.avoid && o.avoid(q.z, q.y)) continue;
    if (rectClear(FL, q.z, q.y, [1, 0], hl, hh, ok)) { const st = flankSite(FL, q.z, q.y, [1, 0]); if (st) return st; }
  }
  return null;
}
// the run's z at height y (its polyline, ordered by y)
function runZAt(run, y) {
  const pts = (run.pts || [run.A, run.B]).slice().sort((p, q) => p[1] - q[1]);
  if (y <= pts[0][1]) return pts[0][2];
  for (let i = 1; i < pts.length; i++) if (y <= pts[i][1]) {
    const p = pts[i - 1], q = pts[i], u = (y - p[1]) / ((q[1] - p[1]) || 1e-9);
    return p[2] + (q[2] - p[2]) * u;
  }
  return pts[pts.length - 1][2];
}
// THE DOOR HANDLE ON THE DOOR'S SOLID SKIN. `o.mesh` the built sheet (cage
// units), `o.FS` metres a cage unit, `o.size` the form's own sizes (the
// table's doorHandle row: w the bar's length between its feet, r its rod;
// a foot is 2 r across). The handle lies ALONG THE CHORD (a pull, the way a
// Cub's or a Cessna's outside handle lies), on the edge opposite the hinges:
//   HEIGHT  a hand's - the waist rule G310 kept (0.62 of the door up), but
//           never above the window's sill less the handle's own half-height
//           and a clearance: on a door whose window comes down to the waist
//           the handle stands just under the sill. A gull (top-hinged) door
//           keeps its handle low (0.22), the old rule
//   REACH   its near foot `inset` in from the opposite edge (and the bar's
//           whole half-length at least), so the hand closes on the latch side
//   NUDGES  the builder's two rows (dSL along the chord, dLV up) move the
//           TARGET; the search then lands on the nearest clear spot, so no
//           nudge can put the handle on the glass
// The search walks out from that target (1 cm steps, nearest first) for the
// first footprint wholly on the door's own solid faces with every glazed
// face and glass corner `clr` clear. None on the door (a door that is all
// glass, a bubble) -> THE FRAME: the handle stands upright on the skin just
// outside the opposite edge (the pillar the door shuts against), off any
// glass there too. None there either -> no site (the row is reported
// unplaced, never drawn on the glass).
function doorHandleOnSkin(rec, o) {
  const U = +o.FS || 1, sz = o.size || {};
  const w = (+sz.w || 0.115) / U, r = (+sz.r || 0.007) / U, clr = 0.015 / U;
  const hl = w * 0.5 + 2 * r + clr, hh = 2 * r + clr;
  const e = Math.round(o.edge || 0);
  const opp = e === 2 ? rec.fwd : rec.aft, hin = e === 2 ? rec.aft : rec.fwd;
  if (!opp || !hin || !rec.top || !rec.bot) return null;
  const dir = e === 2 ? -1 : 1;                     // from the opposite edge INTO the door, in z
  const ys = [].concat(rec.top.pts || [rec.top.A, rec.top.B], rec.bot.pts || [rec.bot.A, rec.bot.B]).map(p => p[1]);
  const yBot = Math.min(...ys), yTop = Math.max(...ys), H = yTop - yBot;
  const zs = [].concat(opp.pts || [opp.A, opp.B], hin.pts || [hin.A, hin.B]).map(p => p[2]);
  const box = { z0: Math.min(...zs) - 0.35 / U, z1: Math.max(...zs) + 0.35 / U, y0: yBot - 0.2 / U, y1: yTop + 0.2 / U };
  const FL = flankOf(o.mesh, rec.sgn, box);
  let yT = yBot + (e === 1 ? 0.22 : 0.62) * H;
  if (e !== 1 && rec.winLo != null) yT = Math.min(yT, rec.winLo - hh - 0.004 / U);
  yT += +o.dLV || 0;
  const Wd = Math.abs(runZAt(hin, yT) - runZAt(opp, yT));
  const dz0 = Math.max(o.inset == null ? 0.06 / U : o.inset, hl) + (+o.dSL || 0);
  const step = 0.01 / U, base = { side: rec.sgn > 0 ? 'star' : 'port', doorKey: rec.doorKey, sL: 0, sC: 0, st: 0, lv: 0 };
  const search = (cands, ax, ok, extra) => {
    cands.sort((p, q) => p.s - q.s);
    for (const c of cands) if (rectClear(FL, c.z, c.y, ax, hl, hh, ok)) {
      const s = flankSite(FL, c.z, c.y, ax);
      if (s) return Object.assign(s, base, extra);
    }
    return null;
  };
  // on the door
  // (DRAWN DOORS: a drawn door's own panel is its dd faces, never a pane drawn in it)
  const onDoor = rec.drawn ? f => f.dd === rec.dd && f.m !== 'drawnPane' && !FLANK_SKIP.has(f.m)
                           : f => f.doorKey === rec.doorKey && !FLANK_SKIP.has(f.m);
  const cD = [];
  for (let dz = 0; dz <= 0.5 * Wd; dz += step)
    for (let dy = -0.6 / U; dy <= 0.3 / U + 1e-9; dy += step) {
      const y = yT + dy;
      if (y < yBot || y > yTop) continue;
      cD.push({ z: runZAt(opp, y) + dir * dz, y, s: Math.abs(dz - dz0) + Math.abs(dy) });
    }
  const sD = search(cD, [1, 0], onDoor, { mat: 'door', onFrame: false });
  if (sD) return sD;
  // on the frame, upright, just outside the opposite edge
  const offDoor = rec.drawn ? f => f.dd == null && !f.doorKey && !FLANK_SKIP.has(f.m) : f => !f.doorKey && !FLANK_SKIP.has(f.m);
  const cF = [];
  for (let dz = 0; dz <= 0.2 / U; dz += step)
    for (let dy = -0.5 / U; dy <= 0.5 / U + 1e-9; dy += step) {
      const y = yT + dy;
      cF.push({ z: runZAt(opp, y) - dir * (hh + 0.004 / U + dz), y, s: dz + Math.abs(dy) });
    }
  return search(cF, [0, 1], offDoor, { mat: 'body', onFrame: true });
}

// THE SAME RULE FOR ANY HANDLE ON THE FLANK (the grab handle on a ring, the
// pillar beside the door): a site whose footprint (`along` its long axis,
// hl x hh cage units) touches glass is walked to the nearest clear spot on
// the same side's skin, upright as it was, within `reach`; a site already
// clear comes back unmoved; null when nothing within reach is clear. Only
// for a site that faces the side (|n.x| > 0.7) - a roof or keel handle is
// not seen along x and is returned as it is.
function handleOffGlass(mesh, site, o) {
  const n = site.n || [0, 0, 0];
  if (!mesh || Math.abs(n[0]) < 0.7) return site;
  const U = +o.FS || 1, sgn = n[0] > 0 ? 1 : -1;
  const hl = o.hl, hh = o.hh, reach = (o.reach || 0.25) / U, step = 0.005 / U;
  const p = site.p;
  const FL = flankOf(mesh, sgn, { z0: p[2] - reach - 0.3 / U, z1: p[2] + reach + 0.3 / U, y0: p[1] - reach - 0.3 / U, y1: p[1] + reach + 0.3 / U });
  const a = o.along || [0, 1, 0], al = Math.hypot(a[1], a[2]) || 1, ax = [a[2] / al, a[1] / al];
  const ok = () => true;                        // any skin that is not glass: the pillar band is `joint`
  const c = [];
  for (let dz = -reach; dz <= reach + 1e-9; dz += step)
    for (let dy = -reach * 0.5; dy <= reach * 0.5 + 1e-9; dy += step)
      c.push({ z: p[2] + dz, y: p[1] + dy, s: Math.abs(dz) + 1.5 * Math.abs(dy) });
  c.sort((u, v) => u.s - v.s);
  for (const q of c) if (rectClear(FL, q.z, q.y, ax, hl, hh, ok)) {
    if (q.s === 0) return site;
    const s = flankSite(FL, q.z, q.y, ax);
    return s ? Object.assign({}, site, { p: s.p, n: s.n, offGlass: [q.z - p[2], q.y - p[1]] }) : null;
  }
  return null;
}

const API = { memoKey, accessSites, fieldHits, siteToAF, snapTo, sectionCY, frameAt, doorHandleSite, pillarSite, clearSite,
              doorHandleOnSkin, handleOffGlass, flankOf, rectClear,
              sectionArc, AX_RAIL, crownSite, crownRings, crownAtZ, geoMesh,
              NOT_SKIN, AX_METRIC, AX_STRUCT, fieldScan, fieldIndexQuery };

if (typeof module !== 'undefined' && module.exports) module.exports = API;
if (typeof window !== 'undefined') window.FIT_SITE = API;

})();
