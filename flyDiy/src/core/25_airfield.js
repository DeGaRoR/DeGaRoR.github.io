// ===========================================================================
// THE SITE — the base aerodrome as a place, declared once.
// ===========================================================================
// THE RUNWAY IS NOT HERE. It is world.aerodromes[0] — the 'HOME' record in
// 20_world.js — and this file READS it. That record's own comment has said
// since it was written that "the h0 runway carve box / renderer decals are not
// yet driven from these records", and until now they were not: render_world.js
// restated -520 / 1100 / 30 by hand and hangar.js invented a third, unrelated
// strip off the garage door. Three copies of one runway, and the garage's copy
// pointed the wrong way.
//
// What IS here is the half the registry has no field for — where the buildings,
// the paving and the furniture stand — plus the ONE frame conversion between
// the world and the shed's own local frame. Both scenes read this file, so
// there is one place to change the aerodrome and no way for them to disagree.
//
// FRAMES. The world is x/z with the runway along x at z = 0. The shed is drawn
// in its own frame: long axis x, doors at -x, HD deep and HW wide (hangar.js).
// Standing it beside the strip near the +x threshold with its doors facing the
// runway is position (42, 62) and rotation.y = -PI/2, which gives
//
//     local -> world :  W = ( Hx - pz ,  py ,  Hz + px )
//     world -> local :  px = Wz - Hz ,   pz = Hx - Wx
//
// so local -x (out of the door) is world -z, straight at the strip, and the
// shed's 30 m frontage lies ALONG the runway. That is the whole reason the
// garage's outdoors now shows the strip crossing the view instead of pointing
// down it: the hangar was always meant to be beside the runway, not on it.
//
// EVERYTHING HERE MUST LIE INSIDE THE FLAT PAD — x in [-1180, 130], |z| < 90 —
// where 20_world.js's h0 multiplies terrain by exactly zero. Every y = 0 in
// both scenes depends on it, and GATE SITE asserts it, because an item nudged
// past |z| = 90 does not fail: it floats, slightly, forever.
// THE REGISTRY (HANGARS S5). One site per AUTHORED aerodrome, keyed by the
// registry id. HOME is the record this file always held, verbatim and
// unmoved; a meadow has no site — that is what a meadow is — and granting
// one later (P6) is a value landing in a slot, not a schema change. The
// generated A-strips never key a site: their ids are seed-dependent, and a
// site keyed on one would silently detach under a different seed (gated).
const AIRFIELD_SITES = {
  HOME: {

    // THE SHED. dims mirror hangar.js's own defaults (HW 15, HD 12.5, EAVE 7.0);
    // the exterior build is handed these so the world's building and the room you
    // stand in are the same size by construction, not by coincidence.
    hangar: { x: 42, z: 62, ry: -Math.PI / 2, HW: 15, HD: 12.5, EAVE: 7.0 },

    // THE APRON, re-declared. The old decal was 66 x 24 centred at (44, 48),
    // which was fine under a 15 x 10 box and wrong under the real shed: the shed
    // occupies z 49.5..74.5, so ten metres of that apron ran UNDER the building.
    // It now stops at the door line and reaches west far enough to feed the
    // taxiway. z1 laps 0.5 m into the doorway so there is no seam at the sill.
    apron: { x0: 8, x1: 66, z0: 30, z1: 50 },

    // THE TAXIWAY, which in the old layout did not touch the runway: it sat at
    // x 32.5..47.5, fifteen metres BEYOND the threshold at x = 30, joined to
    // nothing. It now runs from the apron's west end down to the strip and meets
    // it inside its own length, which is what a backtrack entry looks like.
    taxiway: { x0: 8, x1: 24, z0: 15, z1: 30 },

    // THE BOUNDARY, with the gate the taxiway needs — the old fence ran straight
    // across it. Two runs, posts every `step`, either side of the opening.
    fence: { z: 26, h: 1.1, step: 6, runs: [[-80, 4], [28, 60]] },

    windsock: { x: -30, z: 20, h: 6 },

    // THE NEIGHBOURS ARE GONE (2026-09-20, the user: "when selecting the works hangar, another
    // polygon is poking through, just remove these old assets"): the two placeholder boxes (a
    // clubhouse at x 16 and a second shed at x 60..72) cleared the CLUB's footprint only - the
    // works (HW 20: x 22..62) stood through the second one. The list stays, empty, for the
    // island's sites and the gate's rules.
    buildings: [],

    // the windbreak behind the sheds. Pulled in from z 88..91 to 84: the old line
    // sat ON the pad's 90 m edge, where the terrain is not quite zero any more.
    trees: { z: 84, x0: 4, x1: 96, step: 8.5, r: 1.5, h: 6.2 },

    clutter: {
      drums: [[28, 44.5], [28.8, 45.4], [29.6, 44.2]],
      drumDown: [30.6, 45.6],
      crates: [[60, 52, 0], [61.2, 52.4, 0.4]],
      crateTop: [60.2, 52.1, 0.2],
      // straw, off the west end. Also pulled inside |z| < 90.
      bales: [[-40, 82, 0.3], [-35, 85, 1.1], [-46, 86, 2.0], [-30, 80, 0.7]],
      // tie-downs, all three ON the apron. One of the old three was at (43, 52),
      // which is inside the real shed — a ring in the floor of the building.
      rings: [[34, 42], [50, 42], [42, 36]],
    },

    // WHERE AN AEROPLANE STANDS when it is wheeled out of the shed: on the apron,
    // nose out, quartered to the strip. **WIRED AT G151** — the roll-out places
    // here now. HOME.spawn is untouched and still means what it always meant:
    // it is the W10 spawn identity every flying gate departs from, and moving it
    // would move every take-off measurement in the battery. The taxi below ENDS
    // on the centreline, so the datum keeps its meaning.
    // hdg is the direction the aeroplane FACES, in the aerodrome convention
    // (nose = (cos hdg, sin hdg) — HOME's own pi gives the -x runway heading).
    // IT NOW FACES THE WAY OUT, and that is a fix, not a preference. The old
    // `Math.PI - 0.62` pointed the nose at (-0.81, +0.58) — up the apron
    // TOWARDS THE SHED at z 62 — so the first thing the aeroplane had to do
    // was turn 67 degrees from a standstill. Measured, it could not: the
    // rudder sat pinned at its -0.45 clamp for the whole taxi while the
    // aeroplane scrubbed round at 0.15 m/s, taking 228 s to cover 108 m and
    // arriving through the fence. A tyre being dragged sideways eats the whole
    // thrust margin, and turn rate needs the speed the scrub is preventing.
    // Aeroplanes are parked pointing the way they will leave; this one now is.
    // GATE SITE asserts this heading still points at taxiOut[0], so the two
    // cannot drift apart.
    stand: { x: 42, z: 40, hdg: -2.5361 },

    // THE WAY OUT, DECLARED — because it is a property of THIS PLACE and the
    // autopilot cannot see any of it. A straight line from the stand to the
    // centreline crosses the boundary fence: the fence stands at z 26 with runs
    // x -80..4 and x 28..60, so the ONLY way through is the gate between them,
    // which is what the taxiway (x 8..24) exists to use. Measured on the first
    // attempt, an invented straight line crossed z 26 at x = -7 — through the
    // wire, at every lead value that also gave LINEUP a shallow enough
    // intercept to work with.
    // So the points are stated, in order, from the stand to the centreline:
    // west along the apron and south through the gate, then a long shallow
    // entry that puts the aeroplane inside LINEUP's own 8 m gate when it
    // arrives (measured 4.9 m) with 990 m of strip left in front of it.
    // A site with no `taxiOut` falls back to the pilot's computed entry, which
    // is correct wherever there is nothing to drive around.
    taxiOut: [[16, 22], [-80, 0]],
  },
  M1: null,
  M2: null,
  M3: null,
};

// a registry with a default is a rename, not a migration (HANGARS §6)
function siteOf(id) { return AIRFIELD_SITES[id || 'HOME'] || null; }

// THE DEFAULT SITE, kept forever: this one line keeps every `|| ...hangar`
// fallback below byte-identical and any console muscle-memory working. New
// code says siteOf(id); GATE SITE asserts this identity cannot drift.
const AIRFIELD_SITE = AIRFIELD_SITES.HOME;

// THE FLAT PAD, quoted from 20_world.js's h0 so the gate can assert against the
// same numbers the terrain actually uses. Inside this box terrain is exactly 0.
const AIRFIELD_PAD = { x0: -1180, x1: 130, zAbs: 90 };

// ---- the frame conversion, both ways --------------------------------------
// One rotation, written out rather than composed, because a THREE.js matrix is
// not available to the core and a sign error here puts the runway behind the
// shed. Verified by round-trip in GATE SITE.
function siteToLocal(x, z, H) {
  const h = H || AIRFIELD_SITE.hangar;
  return { x: z - h.z, z: h.x - x };
}
function siteToWorld(px, pz, H) {
  const h = H || AIRFIELD_SITE.hangar;
  return { x: h.x - pz, z: h.z + px };
}

// ---- the runway, DERIVED from the registry record -------------------------
// Everything a scene needs to draw the strip and its markings, computed from
// {x, z, hdg, len, wid} so that no consumer restates them. `end0` is the end
// the take-off run STARTS from (hdg points down the run), which for HOME is the
// +x end — the one the hangar stands beside.
function siteRunway(home) {
  const dx = CORE_MATH.cos(home.hdg), dz = CORE_MATH.sin(home.hdg);
  const hl = home.len / 2, hw = home.wid / 2;
  // the threshold bars, and a quarter of the distance between them
  const R0x = home.x - dx * (hl - 5), R0z = home.z - dz * (hl - 5);
  const R1x = home.x + dx * (hl - 5), R1z = home.z + dz * (hl - 5);
  const aimIn = (home.len - 10) / 4;
  return {
    cx: home.x, cz: home.z, hdg: home.hdg, len: home.len, wid: home.wid,
    dx: dx, dz: dz,
    nx: -dz, nz: dx,                                  // across the strip
    end0: { x: home.x - dx * hl, z: home.z - dz * hl },
    end1: { x: home.x + dx * hl, z: home.z + dz * hl },
    // the painted threshold bars sit 5 m inside each end, as they were drawn
    thr0: { x: R0x, z: R0z },
    thr1: { x: R1x, z: R1z },
    // THE PAINTED AIMING POINTS AND THE REGISTRY'S tdz ARE TWO DIFFERENT
    // THINGS, and the old comment at render_world.js:1184-1188 said they were
    // one ("the registry's tdz is exactly this point"). They are not: the
    // paint sits a quarter of the THRESHOLD-TO-THRESHOLD distance in from each
    // bar — 1090 / 4 = 272.5, so 25 - 272.5 = -247.5 — while HOME.tdz is
    // [-450, 0], the autopilot's landing-frame origin (40_autopilot.js:58-65,
    // "origin places tdz at s = -450"), hand-tuned and not on the len/4 rule
    // at all. Deriving them from one number would move the aiming point 200 m
    // or move every fiche's tuned approach. So both are carried, named apart.
    aim0: { x: R0x + dx * aimIn, z: R0z + dz * aimIn },
    aim1: { x: R1x - dx * aimIn, z: R1z - dz * aimIn },
    tdz: { x: home.tdz ? home.tdz[0] : home.x, z: home.tdz ? home.tdz[1] : home.z },
    // THE TWO TOUCHDOWN TARGETS THE PILOT FLIES TO (G202): td0 is the
    // record's own tdz (landing along -hdg, over thr1); td1 mirrors it off
    // the other bar (landing along +hdg, over thr0). sitePattern's two
    // approaches read these, and the strip's paint marks THESE now — the
    // user: "there are markers on the runway, but they don't correspond to
    // the actual markers used by the autopilot". aim0/aim1 above stay as
    // the derived quarter-points GATE SITE checks; they are no longer painted.
    td0: { x: home.tdz ? home.tdz[0] : home.x, z: home.tdz ? home.tdz[1] : home.z },
    td1: (() => {
      const tx = home.tdz ? home.tdz[0] : home.x, tz = home.tdz ? home.tdz[1] : home.z;
      const D = Math.abs((tx - R1x) * dx + (tz - R1z) * dz);
      return { x: R0x + dx * D, z: R0z + dz * D };
    })(),
    holdIn: 110,                  // the hold-short line, in from each end (GP_HOLD_IN)
    half: hw,
    markerOff: hw + 0.5,          // edge boards, just outside the mown edge
    markerStep: 70,
  };
}

// the edge marker boards, as world positions — one pair every markerStep from
// end0 toward end1, sized off the record rather than counted out by hand.
function siteMarkers(home) {
  const R = siteRunway(home), out = [];
  for (let t = 5; t <= R.len - 5; t += R.markerStep)
    for (const s of [1, -1])
      out.push({ x: R.end0.x + R.dx * t + R.nx * s * R.markerOff,
                 z: R.end0.z + R.dz * t + R.nz * s * R.markerOff });
  return out;
}

// ---- THE RUNWAY LIGHTS' PLACES (G443; G1066, POLISH-1) ---------------------
// White edge lights every ~60 m at (half width + 1.5 m) down both sides, six green ones across each end 2 m out
// (render_world.js standRunwayLights stands them). The user, 2026-09-29: "floating black balls at runway intersections" -
// where two runways cross, one runway's edge row ran straight across the other's concrete, and the threshold rows stood
// on the turn pads. A real aerodrome puts an INSET (flush) light wherever an aeroplane may roll, and an elevated one
// only off the pavement. So a light that falls ON pavement - another land strip's box (any surface: a grass runway is
// rolled on too) or, when the world carries premises, any of their pavement that is not grass (a taxiway's throat, a
// turn pad, an apron, a road: `paved` = the overlay's pavedNear(x, z, margin, skipId), the strip's own id skipped) - is
// kept FLUSH ([x, z, 1]); one that stands off the pavement but within `clear` metres of its edge is LEFT OUT (an
// elevated light in a wingtip's way, and no inset light on grass); the rest stand elevated ([x, z]).
// -> { edge: [[x, z(, 1)]], thr: [...], inset: [{ x, z, why }], cut: [{ x, z, why }] }
const RWY_LIGHTS = { edgeOff: 1.5, every: 60, thrOff: 2, thrN: 6, clear: 3 };
function runwayLightStrips(aerodromes) {
  return (aerodromes || []).filter(b => b && b.len && b.wid && b.kind !== 'meadow' && b.kind !== 'water');
}
// what the ground is at (x, z) for a light of strip `a`: null (clear: it stands elevated) | { on, why } - on: on the
// pavement (it goes flush), else within `clear` of it (it is left out)
function runwayLightSite(x, z, a, strips, paved, clear) {
  const m = clear != null ? clear : RWY_LIGHTS.clear;
  const hard = q => q && (q.kind === 'strip' || q.cls !== 'grass');
  const name = q => q.kind + ' ' + (q.id != null ? q.id : '') + (q.cls ? ' (' + q.cls + ')' : '');
  let near = null;
  for (const b of strips) {
    if (b === a || (a && b.id != null && b.id === a.id)) continue;
    const cb = CORE_MATH.cos(b.hdg), sb = CORE_MATH.sin(b.hdg), dx = x - b.x, dz = z - b.z;
    const s = Math.abs(dx * cb + dz * sb) - b.len / 2, w = Math.abs(-dx * sb + dz * cb) - b.wid / 2;
    if (s <= 0 && w <= 0) return { on: true, why: 'strip ' + b.id };
    if (!near && s <= m && w <= m) near = { on: false, why: 'strip ' + b.id };
  }
  if (typeof paved === 'function') {
    const q0 = paved(x, z, 0, a ? a.id : null);
    if (hard(q0) && q0.d >= 0) return { on: true, why: name(q0) };
    if (!near) { const q = paved(x, z, m, a ? a.id : null); if (hard(q)) near = { on: false, why: name(q) }; }
  }
  return near;
}
// (WS-138: `opts` { every, edgeOff } - the runway kit's edge markers stand on the lights' own places at their class's pitch)
function runwayLightPoints(a, aerodromes, paved, opts) {
  const L = opts ? Object.assign({}, RWY_LIGHTS, opts) : RWY_LIGHTS, strips = runwayLightStrips(aerodromes);
  const ca = CORE_MATH.cos(a.hdg), sa = CORE_MATH.sin(a.hdg);
  const along = (s, w) => [a.x + s * ca - w * sa, a.z + s * sa + w * ca];   // the sea lane's frame (G396.2)
  const half = a.len / 2, hw = a.wid / 2, out = { edge: [], thr: [], inset: [], cut: [] };
  const put = (list, p) => {
    const q = runwayLightSite(p[0], p[1], a, strips, paved);
    if (!q) list.push(p);
    else if (q.on) { list.push([p[0], p[1], 1]); out.inset.push({ x: p[0], z: p[1], why: q.why }); }
    else out.cut.push({ x: p[0], z: p[1], why: q.why });
  };
  const nE = Math.max(2, Math.round(a.len / L.every));
  for (let i = 0; i <= nE; i++) { const s = -half + (a.len * i) / nE; for (const w of [-(hw + L.edgeOff), hw + L.edgeOff]) put(out.edge, along(s, w)); }
  for (const s of [-half - L.thrOff, half + L.thrOff]) for (let k = 0; k < L.thrN; k++) put(out.thr, along(s, -hw + (a.wid * (k + 0.5)) / L.thrN));
  return out;
}


// ---- THE RUNWAY KIT, RESOLVED (WS-138; D:/Dev/flydiy-notes/WS-138-RUNWAY-KIT-PLAN.md) ------------------------------------
// What a strip stands beside it, by its class, each piece a switch on the record (`kit`, the world editor's rows). The
// record's word wins; 'auto' (or a NEW strip's: the editor writes kit.lights 'auto') takes the class; a record that never
// says (every strip stood before WS-138, the player's saved islands) keeps TODAY'S: lit, its edge lights, its record's papi.
//   lights    'on' | 'off' | 'auto'       the edge / threshold / end lights (auto: a paved strip, or one with a PAPI or a VASI)
//   edge      'auto' | 'lights' | 'cones' | 'tyres' | 'poles' | 'boards' | 'none'   the edge markers of an UNLIT strip (auto by
//             class: gravel / dirt / mud cones, a bush strip (< 300 m, or a bumpy one) tyres, snow poles)
//   sock      'auto' | 1 | 2 | 'off'      (the stage's `sock: false` still wins) auto: two on a strip >= RWY_KIT_DEF.twinMin
//   approach  'auto' | 'on' | 'off'       the approach bars (auto: a lit paved strip >= RWY_KIT_DEF.approachMin)
//   beacon    'auto' | 'on' | 'off'       the aerodrome beacon (auto: a lit paved strip >= RWY_KIT_DEF.beaconMin - Jolene AFB)
//   signs     'auto' | 'on' | 'off'       the hold-position signs at the two holds (auto: a lit paved strip)
//   papiGs    [deg | null, deg | null]    each end's approach-aid slope (null: auto - the runway model's, >= 3 deg)
// The approach aids themselves are the record's `papi` [end 0, end 1]: true (a PAPI), 'apapi', 'vasi', false, or 'auto'
// (a paved strip a PAPI, a gravel one >= RWY_KIT_DEF.apapiMin an APAPI, else none).
const RWY_KIT_DEF = { twinMin: 1500, approachMin: 1200, beaconMin: 2000, apapiMin: 500, bushMax: 300, gsMin: 3.0, gsMax: 6.0 };
function runwayKitClass(a) {
  const S = typeof stripSurface === 'function' ? stripSurface(a) : null, key = S ? S.key : 'grass';
  if (key === 'water') return 'water';
  if (key === 'asphalt' || key === 'concrete' || key === 'paved') return 'paved';
  if (key === 'snow') return 'snow';
  if ((a.len || 0) < RWY_KIT_DEF.bushMax || key === 'mud') return 'bush';   // (a bumpy strip is not a bush strip: every new strip is born bumpy)
  return 'gravel';
}
function runwayKitOf(a) {
  const K = (a && a.kit) || {}, cls = runwayKitClass(a), said = v => v !== undefined && v !== null && v !== 'auto';
  const grass = typeof stripSurface === 'function' && stripSurface(a).key === 'grass';   // (a grass field: markers, no APAPI)
  // (kit-5) a CLOSED approach stands no aid: a one-way strip (the record's `approach`: 0 = landed over end 0; the aerodrome's
  // landHdg) is landed over its one end alone - the scenery clean-up closes the tree-walled approaches that way (A0 1 Dec:
  // w5 end 0, w4 end 0, w2 end 1)
  const land = a.landHdg != null && Number.isFinite(+a.landHdg) ? (CORE_MATH.cos(a.landHdg - a.hdg) > 0 ? 0 : 1) : (a.approach === 0 || a.approach === 1 ? a.approach : null);
  const papi = (Array.isArray(a.papi) ? a.papi : [true, true]).map(v => v === 'auto'
    ? (cls === 'paved' ? true : cls === 'gravel' && !grass && a.len >= RWY_KIT_DEF.apapiMin ? 'apapi' : false) : v)
    .map((v, e) => land != null && e !== land ? false : v);
  const aid = papi.some(v => v);
  const lights = K.lights === undefined ? cls !== 'water' : said(K.lights) ? K.lights === 'on' : (cls === 'paved' || (aid && cls !== 'water'));
  const edge = cls === 'water' ? 'none' : lights ? 'lights' : said(K.edge) ? K.edge : cls === 'snow' ? 'poles' : cls === 'bush' ? 'tyres' : cls === 'paved' ? 'none' : 'cones';
  const sockN = a.sock === false || K.sock === 'off' ? 0 : said(K.sock) ? Math.max(0, Math.min(2, +K.sock | 0)) : cls === 'water' ? 0 : (a.len >= RWY_KIT_DEF.twinMin ? 2 : 1);
  const lp = lights && cls === 'paved';
  const flag = (v, auto) => said(v) ? v === 'on' : auto;
  return { cls, lights, edge, sock: sockN, papi, approach: flag(K.approach, lp && a.len >= RWY_KIT_DEF.approachMin),
    beacon: flag(K.beacon, lp && a.len >= RWY_KIT_DEF.beaconMin), signs: flag(K.signs, lp),
    papiGs: Array.isArray(K.papiGs) ? K.papiGs.slice(0, 2) : [null, null] };
}
// a runway's two designators, from its heading (x east, -z north): [end 0's, end 1's] - the number painted at an end is the
// bearing you land on from it (map_menu.js designators, the same formula)
function runwayDesignators(a) {
  const ux = CORE_MATH.cos(a.hdg), uz = CORE_MATH.sin(a.hdg);
  const num = s => { const b = (Math.atan2(-s * ux, s * uz) * 180 / Math.PI + 360) % 360; return String(Math.round(b / 10) || 36).padStart(2, '0'); };
  return [num(-1), num(1)];
}


// ---- THE APPROACH AIDS' PLACES (WS-138 step 3: PAPI, APAPI, VASI on every field that has one) ----------------------------
// ICAO Annex 14 5.3.5: on the LEFT of the landing direction, square to the runway; a PAPI's four units 9 m apart (an
// APAPI's two 6 m), the unit NEAREST the runway 15 m from its edge (a narrow strip: never inside wid/2 + 10 m); along, the
// distance that puts the eye on the slope 15 m over the threshold (TCH: d = 15 / tan gs), held inside the strip's first
// third and 60 m from the threshold. The SETTINGS: a PAPI's nearest unit gs + 0.5 deg, then + 0.17, - 0.17, - 0.5 (the
// standard 3 deg: 3 deg 30', 3 deg 10', 2 deg 50', 2 deg 30' - two red nearest the runway and two white on the slope); an
// APAPI gs +- 0.25 deg; a VASI (two bars of two, G434's): the downwind bar at the PAPI's place set gs - 0.25 deg, the
// upwind bar 210 m on set gs + 0.25 deg (red over white on the slope). A unit shows WHITE above its setting, RED below,
// seen from inside +-10 deg (gone by 35) of its axis, the approach's - the colour is the EYE's angle, in the glow's shader.
// end e (0 | 1): the threshold at that end, landed over toward the other (`papi[e]`; e = 1 serves pattern approach k = 0)
// -> [{ x, z, y?, set (rad), ax: [x, z] (toward the approach), kind, end, unit }]
const RWY_AIDS = { tch: 15, inner: 15, innerMin: 10, step: 9, stepA: 6, stepV: 4, vasiGap: 210, minIn: 60, spread: [0.5, 0.17], spreadA: 0.25, spreadV: 0.25 };
function approachAidPlaces(a, e, kind, gsDeg) {
  const A = RWY_AIDS, out = [];
  if (!kind || kind === 'none') return out;
  const k = kind === true ? 'papi' : kind;
  const ca = CORE_MATH.cos(a.hdg), sa = CORE_MATH.sin(a.hdg), sg = e === 1 ? -1 : 1;   // landing direction: end 0 lands along +hdg
  const ux = sg * ca, uz = sg * sa, lx = uz, lz = -ux;                                  // pattern_vis's left of the landing direction
  const tx = a.x - ux * a.len / 2, tz = a.z - uz * a.len / 2;                           // the threshold landed over
  const gs = Math.max(0.5, +gsDeg || 3) * Math.PI / 180;
  const d = Math.max(A.minIn, Math.min(a.len / 3, A.tch / Math.tan(gs)));
  const w0 = Math.max(a.wid / 2 + A.innerMin, a.wid / 2 + A.inner);
  const put = (dd, w, set, unit) => out.push({ x: tx + ux * dd + lx * w, z: tz + uz * dd + lz * w, set, ax: [-ux, -uz], kind: k, end: e, unit });
  const D = Math.PI / 180;
  if (k === 'vasi') {
    for (let i = 0; i < 2; i++) put(d, w0 + i * A.stepV, gs - A.spreadV * D, i);
    for (let i = 0; i < 2; i++) put(Math.min(a.len - A.minIn, d + A.vasiGap), w0 + i * A.stepV, gs + A.spreadV * D, 2 + i);
  } else if (k === 'apapi') {
    put(d, w0, gs + A.spreadA * D, 0); put(d, w0 + A.stepA, gs - A.spreadA * D, 1);
  } else {
    const s = [A.spread[0], A.spread[1], -A.spread[1], -A.spread[0]];
    for (let i = 0; i < 4; i++) put(d, w0 + i * A.step, gs + s[i] * D, i);
  }
  return out;
}


// ---- THE RUNWAY MODEL (P1.A, PILOT-ROADMAP-2026-09-14.md) ------------------
// What the pilot reads a runway FROM, with the world around it: the strip's
// profile off the terrain, and for each of its two landing directions the
// approach the obstacles allow and the climb the departure needs. Pure —
// the world is passed in (its terrainH / waterH / surface), nothing is
// drawn, nothing is tuned: every number is a geometry the planner scores
// (principle 10: decisions are scored, not branched).
//
//   ground(x, z)   the surface the aeroplane must clear: the terrain or the
//                  water over it, plus the CANOPY (world.canopyH — the
//                  tallest tree within 20 m; where a world has none, 18 m
//                  over the forest-floor class stands in)
//   floor(x, z)    the same without the canopy (the terrain or the water)
//   hAt(s)         the strip's height along it (s from end0, metres)
//   grade          the strip's mean gradient end0 -> end1
//   dir[k]         k = 0 lands along -hdg over thr1 (sitePattern's approach
//                  0), k = 1 along +hdg over thr0:
//       reqGs      the slope the approach needs to clear every obstacle in
//                  the cone by `clear` (15 m) when it crosses the threshold
//                  at the SCREEN height (15 m, the 50 ft of every field
//                  length) — 0 when the ground is below the threshold all
//                  the way out; the pilot flies max(its own slope, reqGs)
//       obst       the obstacle that sets it { d (m from the threshold), h }
//       reqClimb   the gradient a go-around / departure needs to clear the
//                  ground past the far end by `clear`, leaving the far end
//                  at the screen height — the same cone, the other way, out
//                  to `climbReach` (1500 m): past that the departure has
//                  turned away (the crosswind turn) and the hill beyond is
//                  the route's business, not the runway's. THREE tracks are
//                  scored — straight, and 30 deg left / right from 300 m
//                  past the end (a turning departure is how a strip in a
//                  valley is flown; the first 300 m are straight for every
//                  track: the aeroplane is 25 m up and cannot bank before)
//                  — and the easiest is kept: `climbTurn` is its sense (0
//                  straight, -1 / +1 the rotation's sense about +y)
//       grade      the strip's gradient IN THE LANDING DIRECTION (+ = uphill)
//       thrH, farH the ground height at the landing threshold and the far end
// The cone: `reach` (6 km) out from the threshold along the approach, 25 m
// steps over the first 600 m (a tree line stands a few tens of metres out)
// then `step` (100 m), the width of the strip plus a 25 m shoulder either
// side (the pilot holds the centreline within a few metres; a wing spans
// ten) — a hill beside the approach is not an obstacle, a ridge across it
// is. The canopy is read within 20 m of each sample.
// G3910 (PILOT-1 P1, the user 2 Nov: "I can't remember one, this is open"): ...AND A HILL BESIDE IT IS READ AS ONE. The
// cone took the highest ground over the centreline and the two shoulders (+-34 m on an 18 m strip): Copperhead Mine
// Street is cut across a sidehill - +0.1 m on the centreline 25 m out, +6.8 m on the uphill shoulder - and that
// shoulder became 'the obstacle 25 m out (7 m)', a 15.2 deg approach and an aim 111 m into 250 m. Each sample across
// the cone now stands under a LATERAL SURFACE: level out to the wingtip line (the strip's half width + `halfSpan`,
// 6 m), rising 1:5 (`trans`, ICAO's transitional surface) past it - the uphill shoulder 34 m out is 3.8 m lower to
// the cone; a ridge across the approach (high on the centreline too) is read as before
function siteRunwayModel(aero, world, opts) {
  opts = opts || {};
  const R = siteRunway(aero);
  const clear = opts.clear ?? 15, screen = opts.screen ?? 15, reach = opts.reach ?? 6000, climbReach = opts.climbReach ?? 1500, step = opts.step ?? 100, canopy = opts.canopy ?? 18;
  const halfSpan = opts.halfSpan ?? 6, trans = opts.trans ?? 0.2;
  const hasT = world && typeof world.terrainH === 'function';
  const floor = (x, z) => {                              // the terrain or the water over it
    if (!hasT) return aero.elev || 0;
    return srmFloor(world, x, z);
  };
  // DEPART-COST (28 Dec): THE BARE GROUND, READ BEFORE GO. The scan's 1500-odd floor reads out to 6 km were ~37 of the 42 ms
  // this model cost the pilot's DEPART step on the 1060 (the trees and houses, obstAbove, ~5). siteRunwayGround below reads
  // them earlier (before go, or a slice a frame while the aeroplane stands) at the very points the scan asks, in its order;
  // the scan takes each one back only where the point is the same to the bit, the ground's version is the same and the
  // read touched no weather strip's relief and no build scope (those it reads again here) - every height is the one it
  // would have read. `pointsOnly` is that pre-pass's walk: the points, no read (the scan's geometry never reads a height)
  const P = opts.pointsOnly || null;
  const G = !P && hasT && opts.floors && opts.floors.ver === srmGroundVer(world) ? opts.floors : null;
  let gi = 0;
  const floorScan = P ? ((x, z) => { P.X.push(x); P.Z.push(z); return 0; })
    : G ? ((x, z) => { const i = gi++; return i < G.done && G.ok[i] && G.X[i] === x && G.Z[i] === z ? G.H[i] : floor(x, z); })
    : floor;
  const groundOf = fl => (x, z) => {
    let h = fl(x, z);
    // the canopy: the world's own trees when it has them (canopyH), else the
    // forest-floor class as an 18 m stand-in
    if (!hasT || P) return h;
    if (typeof world.canopyH === 'function') h += world.canopyH(x, z, 20);
    else if (typeof world.surface === 'function' && world.surface(x, z) === 3) h += canopy;
    return h;
  };
  const ground = groundOf(floor), groundScan = groundOf(floorScan);
  const hAt = s => floor(R.end0.x + R.dx * s, R.end0.z + R.dz * s);   // the strip itself: no canopy
  const grade = (hAt(R.len) - hAt(0)) / R.len;
  const half = R.wid / 2 + 25, tip = R.wid / 2 + halfSpan;
  // G3910: the samples across the cone (the centreline, the wingtip lines, the shoulders) and the ground each stands
  // under the lateral surface - the highest of them at (x0, z0) + v * d, c to the side
  const across = (x0, z0, v, d) => {
    let h = -Infinity;
    for (const c of [-half, -tip, 0, tip, half]) {
      const x = x0 + v[0] * d - v[1] * c, z = z0 + v[1] * d + v[0] * c;
      h = Math.max(h, groundScan(x, z) - trans * Math.max(0, Math.abs(c) - tip));
    }
    return h;
  };
  const ds = []; for (let d = 25; d < 600; d += 25) ds.push(d); for (let d = 600; d <= reach; d += step) ds.push(d);
  const dir = [], scans = [];
  for (const k of [0, 1]) {
    const sg = k === 0 ? -1 : 1;
    const u = [R.dx * sg, R.dz * sg];                 // the landing direction
    const thr = k === 0 ? R.thr1 : R.thr0, td = k === 0 ? R.td0 : R.td1;
    const far = k === 0 ? R.end0 : R.end1;
    const aim = { x: td.x - u[0] * 70, z: td.z - u[1] * 70 };
    const thrH = floor(thr.x, thr.z), farH = floor(far.x, far.z);
    let reqGs = 0, obst = null;
    const line = []; scans.push(line);
    for (const d of ds) {
      // the highest ground across the corridor at this distance (G3910: under the lateral surface)
      const h = across(thr.x, thr.z, [-u[0], -u[1]], d);
      const g = (h + clear - screen - thrH) / d;
      line.push([d, g, h]);
      if (g > reqGs) { reqGs = g; obst = { d, h: Math.round(h * 10) / 10 }; }
    }
    let reqClimb = Infinity, climbObst = null, climbTurn = 0;
    const dTurn = 300;
    // DEPART-COST: the straight leg (d <= dTurn) is the same for the three tracks - read once, the same bits
    const straightH = [];
    for (const turn of [0, -1, 1]) {
      const a = turn * 0.5236, ca = CORE_MATH.cos(a), sa = CORE_MATH.sin(a);
      const ut = [u[0] * ca - u[1] * sa, u[0] * sa + u[1] * ca];   // the track, turned
      const P0 = [far.x + u[0] * dTurn, far.z + u[1] * dTurn];     // where the turn begins
      let req = 0, ob = null;
      for (const d of ds) {
        if (d > climbReach) break;
        const straight = d <= dTurn;
        const v = straight ? u : ut, o = straight ? [far.x, far.z] : P0, dd = straight ? d : d - dTurn;
        const h = straight && turn !== 0 ? straightH[d] : across(o[0], o[1], v, dd);
        if (straight && turn === 0) straightH[d] = h;
        const g = (h + clear - screen - farH) / d;
        if (g > req) { req = g; ob = { d, h: Math.round(h * 10) / 10 }; }
      }
      // straight wins a tie (a turn costs height too); a turn only when it clearly pays
      if (req < reqClimb - (turn ? 0.005 : 0)) { reqClimb = req; climbObst = ob; climbTurn = turn; }
    }
    dir.push({ k, u, thr: [thr.x, thr.z], td: [td.x, td.z], aim: [aim.x, aim.z],
               reqGs: Math.round(reqGs * 1e4) / 1e4, obst, reqClimb: Math.round(reqClimb * 1e4) / 1e4, climbObst, climbTurn,
               grade: Math.round(grade * sg * 1e4) / 1e4, thrH: Math.round(thrH * 10) / 10, farH: Math.round(farH * 10) / 10 });
  }
  // G3914 (PILOT-1 P3): THE SLOPE OVER THE FINAL THAT IS FLOWN. reqGs reads 6 km of ground, and a straight line from the threshold
  // over all of it: East Point's 721 m hill 5.2 km out asked 7.7 deg of a final that begins 2 km from the strip (a circuit
  // height clears that hill long before the final begins). The same scan, out to `dMax`
  const reqTo = (k, dMax) => {
    let reqGs = 0, obst = null;
    for (const [d, g, h] of scans[k]) { if (d > dMax) break; if (g > reqGs) { reqGs = g; obst = { d, h: Math.round(h * 10) / 10 }; } }
    return { reqGs: Math.round(reqGs * 1e4) / 1e4, obst };
  };
  return { R, hAt, grade, dir, ground, floor, reqTo };
}
// DEPART-COST (28 Dec): the model's bare-ground read - the terrain, or the water over it (the one floor() above reads)
function srmFloor(world, x, z) {
  const t = world.terrainH(x, z);
  const w = (typeof world.waterH === 'function') ? world.waterH(x, z) : -Infinity;
  return w > t ? w : t;
}
const srmGroundVer = world => (world && typeof world.groundVer === 'function') ? world.groundVer() : 0;
// THE BARE GROUND OF A RUNWAY MODEL, READ AHEAD (DEPART-COST): the points siteRunwayModel's scan will read (its own walk,
// `pointsOnly`), then their floors, `step(ms)` at a time - `done` of them so far. A read is KEPT (ok) only when the world can
// say it was plain: terrainH's memo counted every terrain read it made (none went the build scope's way, G1436) and none
// read a weather strip's worn relief (the rung moves with the soil, 15 Nov LADDER). Without terrainMemo nothing is kept,
// and the model reads every point itself - as it always did
function siteRunwayGround(aero, world, opts) {
  const P = { X: [], Z: [] };
  siteRunwayModel(aero, world, Object.assign({}, opts || {}, { pointsOnly: P, floors: null }));
  const n = P.X.length, X = Float64Array.from(P.X), Z = Float64Array.from(P.Z), H = new Float64Array(n), ok = new Uint8Array(n);
  const memo = typeof world.terrainMemo === 'function', reads = 1 + (typeof world.waterH === 'function' ? 1 : 0);
  const now = (typeof performance === 'object' && performance && performance.now) ? () => performance.now() : () => Date.now();
  const G = { n, X, Z, H, ok, done: 0, ver: srmGroundVer(world) };
  G.step = (ms) => {
    const t0 = ms > 0 ? now() : 0;
    while (G.done < n) {
      const i = G.done, s0 = memo ? world.terrainMemo() : null;
      H[i] = srmFloor(world, X[i], Z[i]);
      if (s0) { const s1 = world.terrainMemo(); ok[i] = (s1.hits + s1.misses - s0.hits - s0.misses === reads && s1.wearReads === s0.wearReads) ? 1 : 0; }
      G.done++;
      if (ms > 0 && (G.done & 15) === 0 && now() - t0 >= ms) break;
    }
    return G.done >= n;
  };
  return G;
}
// THE WORLD'S READ-AHEAD GROUNDS, one per aerodrome (the pilot's siteModelOf takes it at DEPART, 43_pilot.js). The game, or a
// job, calls siteRunwayWarm(aero, world, ms) before go or each frame the aeroplane stands; true once every point is read.
// Kept on the world itself (a field nothing else reads), so a new world starts empty
function siteRunwayWarm(aero, world, ms) {
  if (!aero || !world || typeof world.terrainH !== 'function') return false;
  const k = aero.id || (aero.x + ',' + aero.z);
  const M = world.__srmGround || (world.__srmGround = {});
  let G = M[k];
  if (!G || G.ver !== srmGroundVer(world)) G = M[k] = siteRunwayGround(aero, world);
  return G.step(ms == null ? 0 : ms);
}
const siteRunwayGroundOf = (aero, world) => {
  if (!aero || !world || !world.__srmGround) return null;
  const G = world.__srmGround[aero.id || (aero.x + ',' + aero.z)];
  return G && G.done > 0 ? G : null;
};
// THE DIRECTION, SCORED. One number per direction over the model, a wind
// and the aeroplane's limits (`lim`: gs, gsMax, gammaClimb, LDGrun, TORun,
// mode 'land' or 'takeoff'): the headwind component earns (3 per m/s; a tailwind past
// 2.5 m/s costs 30 per m/s beyond), a downhill landing
// or an uphill take-off costs (60 per unit grade — 1 m/s of wind per 5 %),
// an approach steeper than the aeroplane's own slope costs the FRACTION of
// its margin to gsMax it uses (100 at the limit; past it 2000 and more, graded), a
// go-around / climb-out gradient past half the climb costs the fraction of
// the other half it uses (100 at the limit; more is refused) — the two
// margins are spent in the same coin — and a preference (the direction it is arriving on,
// the nose, or a one-way strip's) breaks ties — `oneWay` makes the
// preference a rule (-500 the other way: a one-way strip is landed one way
// whatever the wind). Returns { k, score[], why[] }.
function siteScoreDirections(model, wind, lim, pref, oneWay) {
  const gsNom = lim.gs ?? 0.057, gsMax = lim.gsMax ?? 0.105, climb = lim.gammaClimb ?? 0.08, land = lim.mode !== 'takeoff';
  const out = [];
  for (const D of model.dir) {
    const why = [];
    let sc = 0;
    const reqGs = lim.finalReach && model.reqTo ? model.reqTo(D.k, lim.finalReach).reqGs : D.reqGs;   // G3914: over the final flown
    if (wind) {
      const hw = -(wind[0] * D.u[0] + wind[1] * D.u[1]); sc += 3 * hw; why.push('wind ' + hw.toFixed(1));
      // a tailwind past 2.5 m/s (the 5 kt of every POH) costs 30 per m/s more: 5 m/s down the strip weighs as much as an approach at its limit
      if (hw < -2.5) { sc -= 30 * (-2.5 - hw); why.push('tailwind'); }
    }
    // UPHILL (the user, 17 Nov: on a sloped strip land uphill, leave downhill; DIRT-STRIP's bump matrix: the Cub landed w6 downhill and ran
    // 124 m past the end, the Carbon Cub uphill stopped in 72 m): past 1 % the slope outweighs the wind - 1500 a unit of grade (2 %: 30
    // points, 10 m/s of headwind at 3 a m/s); only a real tailwind (its own 30 a m/s past 2.5) turns the landing round. Under 1 % as before
    if (land && D.grade < 0) { sc -= (-D.grade > 0.01 ? 1500 : 60) * -D.grade; why.push('downhill ' + (D.grade * 100).toFixed(1) + '%'); }
    // B.6: never downhill into a strip under 1.5 x the landing run; the strip itself shorter than the run is said either way
    if (land && lim.LDGrun && D.grade < -0.005 && model.R.len < 1.5 * lim.LDGrun) { sc -= 1000; why.push('downhill on a short strip'); }
    if (land && lim.LDGrun && model.R.len < 1.15 * lim.LDGrun) why.push('strip ' + Math.round(model.R.len) + ' m for a ' + Math.round(lim.LDGrun) + ' m run');
    if (!land && lim.TORun && model.R.len < 1.15 * lim.TORun) why.push('strip ' + Math.round(model.R.len) + ' m for a ' + Math.round(lim.TORun) + ' m take-off');
    if (!land && D.grade > 0) { sc -= (D.grade > 0.01 ? 1500 : 60) * D.grade; why.push('uphill ' + (D.grade * 100).toFixed(1) + '%'); }   // UPHILL: and left downhill, the same weight
    // APPROACH-LEAST (A0 16 Dec, the w11 hill): ...AND AN APPROACH PAST THE AEROPLANE'S COSTS TWICE A GO-AROUND IT CANNOT CLIMB, AND IS GRADED
    // as the take-off's way out is (PILOT-UNIFY, below): the final is flown every time, the go-around only sometimes. At the same flat -1000
    // the wind or a 1500-a-unit grade chose: at Hiking Strip (w8) the clear way was left for one 55 m under the ground, and at Barely A
    // Strip (w17) the Cub took the way that asks 30.8 deg over the one that asks 12.5. 400 more per limit's worth past the limit
    // ...and, like its go-around (ONE-WAY-LAND, below), the steep approach of a one-way strip's named way is said and not charged: the 2000 sent
    // the user's Cub, in from East Point, over Jolene AFB's closed end (GATE TOUR, w2: it left without turning round)
    const inWay = land && oneWay && pref && D.u[0] * pref[0] + D.u[1] * pref[1] > 0;
    if (inWay && reqGs > gsMax) why.push('the one way in, its approach needs ' + (Math.atan(reqGs) * 57.3).toFixed(1) + ' deg');
    else if (land && reqGs > gsMax) { sc -= 2000 + 400 * Math.min(50, (reqGs - gsMax) / Math.max(1e-3, gsMax)); why.push('approach needs ' + (Math.atan(reqGs) * 57.3).toFixed(1) + ' deg'); }
    else if (land && reqGs > gsNom) { sc -= 100 * (reqGs - gsNom) / Math.max(1e-3, gsMax - gsNom); why.push('steeper approach ' + (Math.atan(reqGs) * 57.3).toFixed(1) + ' deg'); }
    // PILOT-UNIFY (the user, 13 Nov: the Jodel must take off from Jumbo Mine): A CLIMB-OUT PAST THE AEROPLANE'S IS GRADED. Both of
    // Jumbo Mine's ways out failed the Jodel's 8 % - the valley's by 9.3 %, the mountain's by 207 % - and at a flat -1000 each the
    // one-way's -500 sent it at the mountain (capsized 300 m past the end; the Cub, whose climb makes 9.3, took the valley). Past
    // the limit a take-off's way costs 100 more per climb's worth over it: of two ways out the aeroplane cannot climb, the
    // one that asks least. A landing's go-around, and every way within the limit, as before
    // ONE-WAY-LAND (15 Dec, the user's rule of 14 Dec: "only over end 0 ... we approach over end 0"): THE ONE WAY IN IS NOT REFUSED FOR ITS
    // GO-AROUND. A one-way strip is one because a hill stands past it; the cone's -1000 there outweighed the one-way's -500 and the
    // aeroplane landed the closed way: the C172 and the Jodel at Jolene AFB, the Cub at w4 DOWN 21 %, four at Jumbo Mine (14 of 160
    // cases, GATE ONEWAYLAND). It lands the named way and says what the go-around lacks; a strip with two ways is scored as before
    if (inWay) { if (D.reqClimb > climb) why.push('the one way in, its go-around needs ' + (D.reqClimb * 100).toFixed(1) + '% climb'); }
    // BOWL-LAND: where the approach itself is past the aeroplane's the final is the short one from inside the hills, committed: no go-around to weigh
    // (Rufus took w11's other way for its climb-out - the way where no circle fits)
    else if (land && reqGs > gsMax && D.reqClimb > climb) why.push('go-around needs ' + (D.reqClimb * 100).toFixed(1) + '% climb, not weighed');
    else if (D.reqClimb > climb) { sc -= 1000 + (land ? 0 : 100 * Math.min(50, (D.reqClimb - climb) / Math.max(1e-3, climb))); why.push((land ? 'go-around' : 'climb-out') + ' needs ' + (D.reqClimb * 100).toFixed(1) + '% climb'); }
    else if (D.reqClimb > 0.5 * climb) { sc -= 100 * (D.reqClimb - 0.5 * climb) / climb; why.push('climb-out ' + (D.reqClimb * 100).toFixed(1) + '%' + (D.climbTurn ? (D.climbTurn > 0 ? ' turning right' : ' turning left') : '')); }
    if (pref) { const pl = Math.hypot(pref[0], pref[1]) || 1, p = (D.u[0] * pref[0] + D.u[1] * pref[1]) / pl; sc += 0.5 * p; if (oneWay && p < 0) { sc -= 500; why.push('one-way'); } }
    out.push({ k: D.k, score: Math.round(sc * 100) / 100, why });
  }
  const best = out[0].score >= out[1].score ? 0 : 1;
  return { k: best, score: out.map(o => o.score), why: out.map(o => o.why.join(', ')) };
}

// ---- the strip's markings, painted once for both scenes --------------------
// A 2D context and the runway record; no THREE, no DOM beyond the context's own
// methods, so this stays in core beside the numbers it is drawing.
//
// It lives here rather than in either renderer because the two scenes now show
// the SAME strip: the world lays this canvas over 1100 m of it, and the garage
// sees the first 300 m of it through a hangar door forty metres away. A second
// copy of the recipe would drift the moment either one was touched, which is
// the whole failure this file exists to end.
//
// The layout is in the RUNWAY's own frame — `t` along it from end1, `a` across
// it — so a strip of another length or heading paints itself correctly.
// `marks` paints ONLY the paint - transparent everywhere else - so the strip
// can be a scanned grass surface with its markings laid over it instead of a
// picture of grass with markings drawn into it. The mowing stripes go translucent
// in that mode: they are a difference in cut, not a difference in colour.
function sitePaintStrip(q, R, RW, RH, marks) {
  const U = t => t / R.len * RW, V = a => (a + R.wid / 2) / R.wid * RH;
  const UW = w => w / R.len * RW, VW = w => w / R.wid * RH;
  const sOf = P => (P.x - R.end1.x) * -R.dx + (P.z - R.end1.z) * -R.dz;
  if (marks) q.clearRect(0, 0, RW, RH);
  else { q.fillStyle = '#6b7a36'; q.fillRect(0, 0, RW, RH); }
  q.globalAlpha = marks ? 0.20 : 1;
  for (let i = 0; i < 7; i++) {                      // mowing stripes
    q.fillStyle = i % 2 ? '#77873b' : '#5f6f2c';
    q.fillRect(0, V(-10.5 + i * 3.5 - 1.7), RW, VW(3.4));
  }
  q.globalAlpha = 1;
  q.fillStyle = '#8e9a55';                           // edge lines
  for (const sg of [1, -1]) q.fillRect(0, V(sg * (R.half - 2.5) - 0.45), RW, VW(0.9));
  q.fillStyle = '#e9e4d6';                           // threshold bars
  for (const T of [R.thr0, R.thr1]) for (let k = 0; k < 5; k++)
    q.fillRect(U(sOf(T) - 4.5), V(-8 + k * 4 - 0.75), UW(9), VW(1.5));
  q.fillStyle = '#d9d3c0';                           // centre dashes
  for (let t = 25.5; t < R.len - 25; t += 29)
    q.fillRect(U(t - 5.5), V(-0.3), UW(11), VW(0.6));
  // TOUCHDOWN MARKERS (G107, moved G202): the pilot's own two targets, one
  // per landing direction — td0/td1 above, the points 43_pilot.js lands on —
  // a pair of bold bars astride the centreline with a chevron pointing the
  // way that landing runs. The quarter-point aim0/aim1 are not painted any
  // more: a marker the pilot does not fly to is a lie on the ground.
  q.fillStyle = '#efe9da';
  for (const [A, sg] of [[R.td0, -1], [R.td1, 1]]) {
    for (const zz of [-6.5, 4]) q.fillRect(U(sOf(A) - 9), V(zz), UW(18), VW(2.5));
    // the chevron: two strokes meeting on the centreline, pointing the way
    // the landing runs (td0 is landed along -hdg, i.e. toward end0 = increasing t)
    const s0 = sOf(A), dir = sg < 0 ? 1 : -1;
    q.beginPath();
    q.moveTo(U(s0 + dir * 4), V(-6.5)); q.lineTo(U(s0 + dir * 12), V(0)); q.lineTo(U(s0 + dir * 4), V(6.5));
    q.lineWidth = Math.max(1, VW(1.2)); q.strokeStyle = '#efe9da'; q.stroke();
  }
  // THE HOLD-SHORT LINES (G202): one bar across the strip at each hold, the
  // point the pilot STOPS on lined up before the roll (25_airfield.js
  // GP_HOLD_IN, 110 m in from each end)
  q.fillStyle = '#e6c35c';
  for (const t of [R.holdIn, R.len - R.holdIn]) {
    q.fillRect(U(t - 0.5), V(-(R.half - 2.5)), UW(1.0), VW(2 * (R.half - 2.5)));
    for (let a = -(R.half - 2.5); a < R.half - 2.5; a += 3.0) q.fillRect(U(t + 1.5), V(a), UW(1.0), VW(1.5));
  }
}

// is (x, z) on the flat pad, where y = 0 is exact?
// the shallowest cap a pad may set: a DC-3 (its tail 17.6 m aft of the stand at the hall's centre) with 2 m behind it
const SITE_HD_MIN = 20;
// the deepest shed (HD) a site's hangar plot holds on the flat pad: HOME's (the pad is HOME's alone; another site: no cap)
function siteMaxHD(site) {
  const s = typeof site === 'string' ? siteOf(site) : site, h = s && s.hangar;
  if (!h || s !== AIRFIELD_SITES.HOME) return Infinity;
  // (only where the pad frames the plot: the user 9 Nov caught a 24 m hall with a DC-3 through its back wall - the page's
  // HOME record is not the static one, the cap came out under the shell's floor and the room clamped to its shortest.
  // A cap that would leave less than SITE_HD_MIN is not this pad's: no cap)
  const c = Math.floor(AIRFIELD_PAD.zAbs - Math.abs(h.z));
  return c >= SITE_HD_MIN ? c : Infinity;
}
function siteOnPad(x, z) {
  return x >= AIRFIELD_PAD.x0 && x <= AIRFIELD_PAD.x1 &&
         Math.abs(z) <= AIRFIELD_PAD.zAbs;
}

// ---- the flat ground, PER AERODROME (HANGARS S5) --------------------------
// HOME sits on the h0 pad (the box above). A meadow is exactly its own
// height inside 0.45 of its radius — quoted from 20_world.js's blendM,
// `sstep(m.r * 0.45, m.r, d)`, the same way AIRFIELD_PAD quotes h0 — so a
// granted meadow site's buildings must stand inside that circle or they
// float, slightly, forever. The A-strips are graded by AERO with their own
// feather; a site never keys one (seed-dependent ids), so no branch for
// them is pretended here.
function siteOnFlat(aero, x, z) {
  if (!aero) return false;
  // a premises strip knows its own flat: the record the editor composes carries flat(x, z)
  // (the graded box), so its pattern walks on graded ground, not on HOME's pad
  if (typeof aero.flat === 'function') return aero.flat(x, z);
  if (aero.kind === 'meadow')
    return Math.hypot(x - aero.x, z - aero.z) <= aero.r * 0.45;
  return siteOnPad(x, z);
}

// the shed's footprint in the world, from its own dims — used by the gate to
// prove nothing is paved under the building, and by the world scene to keep
// the neighbours clear of it.
function siteHangarBox(H) {
  const h = H || AIRFIELD_SITE.hangar;
  return { x0: h.x - h.HW, x1: h.x + h.HW, z0: h.z - h.HD, z1: h.z + h.HD };
}
// THE STAND FOLLOWS THE DOOR (2026-09-20, the user: "selecting a different hangar preset ends up
// with the plane spawning into the largest hangar (the works)"). A site's `stand` is authored for
// the declared shell (the club's HD 12.5: HOME's stand sits 9.5 m off the door line at z 49.5); the
// player's shell is composed over it at the roll-out (playerShedDims - the works is HD 20), so the
// door line moved 7.5 m toward the stand and the aeroplane stood in the doorway. standFor(site,
// dims) returns the stand walked OUT along the door's facing by the extra depth - hangar.js draws
// the door at local -x, so under rotation.y = ry that facing is (-cos ry, sin ry): HOME's -pi/2
// gives (0, -1), the island's runwaySite the same rule through its own ry. The walk is held to
// the apron when the site declares one (HOME's z0 30 - the fence stands at z 26): a deck deeper
// than the apron allows is the sliders' extreme, not a preset, and noted. The heading is kept:
// the aeroplane still points at taxiOut[0] within a degree at these shifts.
// G700: ...AND IT STANDS ON ITS OWN GROUND. The walked stand carried no `elev`, so placeAtStand fell
// back to the RUNWAY's elevation (40_autopilot.js) - on Jolene HOME's stand ground is 30.60 m and the
// strip's centre 31.68, and every roll-out from a deeper shell dropped the aeroplane 1.08 m onto the
// apron. `groundAt(x, z)` (the world's terrainH, when the caller has one) reads the ground under the
// walked point; without it the declared stand's own elev is kept (the apron is graded flat).
function standFor(site, dims, groundAt) {
  if (!site || !site.stand) return site ? site.stand : null;
  const h = site.hangar, st = site.stand;
  const lz = (dims && Number.isFinite(+dims.doorZ)) ? +dims.doorZ : 0;   // DERELICT-HANGAR: the door off the axis (the large hangar)
  if (!h || !dims || (!(dims.HD > h.HD) && !lz)) return st;
  const dx = -CORE_MATH.cos(h.ry), dz = CORE_MATH.sin(h.ry);
  let d = Math.max(0, dims.HD - h.HD);
  if (site.apron) {   // stay 2 m inside the apron's far edge along the walk
    const ap = site.apron, EDGE = 2;
    const lim = dx < -1e-6 ? (st.x - (ap.x0 + EDGE)) / -dx : dx > 1e-6 ? ((ap.x1 - EDGE) - st.x) / dx : Infinity;
    const limz = dz < -1e-6 ? (st.z - (ap.z0 + EDGE)) / -dz : dz > 1e-6 ? ((ap.z1 - EDGE) - st.z) / dz : Infinity;
    d = Math.max(0, Math.min(d, lim, limz));
  }
  // the door's line: the shed's local z (its width) is (sin ry, cos ry) in the world
  const x = +(st.x + dx * d + CORE_MATH.sin(h.ry) * lz).toFixed(3), z = +(st.z + dz * d + CORE_MATH.cos(h.ry) * lz).toFixed(3);
  const g = typeof groundAt === 'function' ? +groundAt(x, z) : NaN;
  const elev = Number.isFinite(g) ? +g.toFixed(2) : st.elev;
  return elev !== undefined ? { x, z, hdg: st.hdg, walked: +d.toFixed(3), elev } : { x, z, hdg: st.hdg, walked: +d.toFixed(3) };
}

// ---- THE PATTERN (G193): the ground graph and the two approaches ---------
// The user, 2026-09-05: "notion of taxi pattern and approach pattern to the
// airport ... a glide slope, a touchdown target (warning, there should be 2
// touchdown for both directions), and a taxi pattern ... mostly 90° turns
// (smoothed out), and complete a graph dot-arc and try to follow that. We
// need the notion of stop point, where the plane lines up and completely
// stops before taking off. Ultimately, these should be part of the editor."
//
// DECLARED, NOT INVENTED IN THE PILOT — the same ruling `taxiOut` landed
// under at G151, widened: every obstacle on the ground belongs to the PLACE,
// and so does the way round it. `sitePattern` builds the graph from the
// datums this file already declares (stand, apron, taxiway, fence gate, the
// runway ends) for HOME, and a minimal one (spawn → hold → run) for every
// generated strip — same shape either way, so the editor that will one day
// write `site.pattern` by hand writes what this function returns. A site
// that carries an authored `pattern` is returned verbatim.
//
// THE SHAPE. Nodes are the dots (`kind`: stand | apron | gate | entry | taxi |
// hold; a corner may carry its own fillet `r`, a hold its lined-up `hdg`);
// arcs the drawn edges; `routes.out[T]` the way from the stand to the hold
// for take-off direction T (0 = along the record's hdg, from end0; 1 = the
// reverse, from end1), `routes.back[T]` the lane-and-U-turn from anywhere on
// the strip to the same hold. 39_ground_path.js samples a route into the
// path the pilots follow.
//
// TWO TOUCHDOWN TARGETS, one per landing direction k (0 = landing along
// -hdg, the record's own `tdz`, so every calm gate keeps its number to the
// bit; 1 = landing along +hdg, the mirror off the other threshold). `aimAP`
// is the point the autopilot actually flies to (70 m past the target, which
// is what A.xAim's -520 against the frame's -450 has always meant); the
// painted aim0/aim1 stay the different thing siteRunway says they are. `gs`
// null = the aircraft's own slope; a number is the editor's future
// declaration, flown if shallower than the aircraft's.
const GP_FILLET = 12, GP_HOLD_IN = 110, GP_LANE = 12, GP_UTURN_R = 12, GP_ALTI_R = 6;   // GP_ALTI_R: ALTI-TOP, an altiport's turn onto its centreline at the top (sitePattern)
const GP_LANE_ROUGH = 1.0;   // STRIP-LANE: a rough strip's backtrack lane, m off its centreline (sitePattern)

// ---- THE PARKED AEROPLANES, AND THE WAY OUT ROUND THEM (G710) ----------------
// The Jolene playtest: "the autopilot gets a collision with the wing of the cub when getting out of the
// hangar". HOME's stand is at (-154, 712), its first taxi point at (-135, 655), and the Cub o1 is parked
// at (-150, 670) nose to the hangar: the straight line between the two passes 9.5 m from the Cub's
// centre, and a 10 m span over a 10.7 m one overlapped by 0.76 m (flown, the stock build). The pilot's
// TAXI never read an obstacle, and should not: the way round a parked aeroplane is the PLACE's, like
// every other obstacle on the ground (the ruling above), so the site's declared way out is BENT here,
// when the pattern is built, until the path the pilot follows keeps the taxiing wingtip GP_CLEAR clear
// of every parked footprint.
// A FOOTPRINT is the parked aeroplane's plan-view box in its own frame (parked.js: nose +x, right +z,
// the record's yaw is rotation.y; origin the engine mount): half the span across, the nose (and the
// propeller) ahead of the origin, the tail behind it, per default-list card ('list:<n>', GP_PARKED_FOOT) - the
// numbers are the card's own nodes as the game loads it, rounded UP (GATE TAXICLEAR holds the table against them,
// so it cannot drift); any other key ('stock:', 'mine:') gets the default, an 12 m-span single. The world's obstacle registry holds
// the real meshes in the browser only; the core plans from these.
const GP_CLEAR = 1.5, GP_HALF_DEFAULT = 6.0;
// (ENGINE-CONFIGS-2: the Skymaster-alike's rear pusher, then its wing and booms 0.5 m aft (25 Oct) - 6.16 m: 6.2)
// (ENGINE-CONFIGS-2, 27 Oct: the three layout starters - the Push-pull starter 0.79 / 6.12 m, the Trimotor 0.76 /
// 5.93, the Four-engine starter 0.51 / 6.01; all inside the table's envelope, so FLEET_SPOT_FOOT does not move)
// (the Archaeopteryx to 6.5 (L40c, 15 Nov): its 13 m wing since the weight path - 6.50 m drawn; inside the table's
// envelope, FLEET_SPOT_FOOT does not move)
// (ARCHETYPES RETIRED, 24 Dec: this was the footprint table, a row per archetype from designBake's nodes. It is FROZEN here as
//  the set of footprints the tie-down spots were cooked and censused against - fleetSpots' flatness test reads it, GATE
//  TAXICLEAR 10 the same - so no spot moves; the parked footprints are GP_PARKED_FOOT below, a row per default-list card)
const FLEET_SPOT_FEET = {   // [half-span, nose + prop ahead of the mount, tail behind it], metres
  cub: [5.4, 1.3, 5.5], pietenpol: [4.4, 0.9, 5.6], tigermoth: [4.5, 0.9, 5.6], stearman: [4.9, 1.0, 5.5], pittsAlike: [3.3, 0.9, 4.4],
  sesqui: [5.0, 0.9, 5.6], jodel: [4.2, 1.4, 4.5], c172: [5.5, 1.5, 6.1], chinook: [4.9, 0.4, 5.2], caravan: [7.0, 2.1, 6.6],
  rv: [4.9, 0.9, 5.7], savannah: [4.6, 0.9, 5.4], ul1: [4.7, 0.9, 5.4], floatplane: [5.9, 1.2, 5.8], pusherPod: [4.6, 0.6, 5.7],
  motorglider: [6.5, 0.9, 5.0], radial: [5.5, 0.9, 5.8], etrainer: [4.5, 0.9, 5.6], ttail: [5.5, 0.9, 5.8], vtail: [5.5, 0.9, 5.9],
  mw5: [4.7, 0.6, 5.6], archaeopteryx: [6.5, 0.6, 5.5], da62: [7.0, 0.7, 6.1], twinBush: [8.0, 0.7, 7.1], skymaster: [5.5, 0.9, 6.2],
  p38: [5.5, 0.7, 5.6], beaver: [7.3, 1.0, 5.9], pushPull: [5.5, 0.9, 6.2], trimotor: [5.5, 0.8, 6.0], fourEngine: [5.5, 0.6, 6.1],
  ls4: [7.5, 0.9, 5.1],        // L40L (A0): the LS4 archetype (LS4-ARCH, in L40K) had no row - TAXICLEAR 1; its nodes: half 7.50, nose 0.74, tail 5.01
  camel: [4.3, 0.9, 5.1],      // NEW-SHAPES-1 (the Stearman's tail to 5.5: its re-matched boom, 5.45 m)
  ls4: [7.5, 0.8, 5.1],        // (MASTER-GREEN 23 Nov: the LS4-alike, L40K - its designBake nodes 7.50 / 0.74 / 5.01 m; inside the envelope)
};
// THE PARKED FOOTPRINTS (ARCHETYPES RETIRED, 24 Dec): a row per default-list card, 'list:<n>', off the card's own nodes AS THE GAME
// LOADS IT (tools/parked_feet.js: loadBuild, then buildGen; half-span, nose + 0.3 m of propeller, tail; each rounded UP to
// 0.1 m). GATE TAXICLEAR 1 holds it against the same numbers, so it cannot drift; any other key ('stock:', 'mine:') gets the
// default, a 12 m-span single. The key is the card's own fixed row id n (never renumbered, never reused; the parked records
// and the save alias below share it), not its place in the list. The block below is WRITTEN by `node tools/parked_feet.js
// --write`, never typed: when a card joins or leaves the shown set, re-run it and name the card in the commit.
const GP_PARKED_FOOT = {
  'list:1': [5.4, 1.2, 5.5], 'list:2': [4.2, 1.3, 4.4], 'list:6': [5.4, 0.8, 6.4], 'list:7': [4.9, 1.1, 5.3],
  'list:8': [5.3, 0.3, 5.5], 'list:9': [4.9, 1.3, 6.3], 'list:10': [4.5, 1.4, 5.7], 'list:11': [4.3, 1.0, 4.7],
  'list:12': [14.5, 0.3, 17.2], 'list:13': [5.4, 1.2, 5.5], 'list:17': [4.0, 1.4, 4.5], 'list:18': [4.7, 1.1, 5.1],
  'list:21': [4.6, 0.6, 5.5], 'list:22': [4.5, 1.1, 5.0], 'list:23': [4.9, 1.3, 4.7], 'list:25': [5.4, 2.1, 5.4],
  'list:26': [5.4, 1.2, 5.5], 'list:27': [5.9, 1.5, 5.3], 'list:41': [4.5, 1.1, 5.3], 'list:47': [5.3, 1.3, 5.5],
  'list:50': [5.5, 1.0, 6.4], 'list:53': [4.4, 1.2, 4.5], 'list:54': [4.4, 1.3, 4.5], 'list:56': [5.5, 1.3, 5.6],
  'list:57': [8.0, 3.0, 7.5], 'list:58': [8.0, 3.7, 7.5], 'list:61': [5.4, 1.2, 5.0], 'list:85': [6.5, 0.4, 5.8],
  'list:97': [7.5, 0.8, 6.1], 'list:103': [3.3, 1.7, 3.1], 'list:104': [5.6, 0.3, 4.0], 'list:105': [3.9, 0.9, 4.0],
  'list:106': [5.7, 2.8, 5.6], 'list:107': [5.3, 0.3, 5.5], 'list:109': [4.5, 1.7, 5.3], 'list:111': [4.5, 1.2, 6.3],
  'list:113': [5.5, 1.1, 6.3], 'list:114': [5.5, 1.1, 6.4], 'list:115': [5.5, 1.0, 6.5], 'list:116': [5.5, 1.6, 6.4],
  'list:117': [5.5, 1.1, 6.4], 'list:118': [5.5, 1.1, 6.4], 'list:119': [5.5, 1.1, 7.1], 'list:120': [5.5, 1.1, 6.4],
  'list:121': [5.5, 1.6, 6.4], 'list:123': [4.7, 0.5, 6.0], 'list:124': [5.0, 0.5, 6.2], 'list:125': [3.3, 1.2, 3.3],
  'list:126': [4.5, 1.2, 6.1], 'list:128': [9.9, 1.3, 12.1], 'list:129': [7.4, 1.3, 8.0], 'list:131': [4.2, 1.5, 4.6],
};
const GP_PARKED_DEFAULT = [6.0, 1.6, 6.6];
// ARCHETYPES RETIRED (the user 24 Dec 2026: "only new plane, or pick a plane from the default list. Nothing in between"):
// a parked aeroplane's key is 'list:<n>', a row of the default list (the garage's list file under builds/lists/ - rows are only ever
// added, so n is stable), and the table above is keyed by it. THE LEGACY ALIAS, ON READ ONLY: a record written before
// (the user's saves keep their archetype keys, never rewritten) reads as the row that IS that aeroplane - the four
// Jolene parks (cub, c172, jodel, chinook), then each archetype's `alike` row as the list named it on 24 Dec - and any
// other old key as the Cub's row (the table's bare prefix entry), with a note. ARCH_TO_LIST is the one place an archetype's
// key survives in the product (GATE DESIGN's PRODUCT row excepts it by name); parkedKey reads the old prefix off it.
const ARCH_TO_LIST = { 'arch:cub': 'list:1', 'arch:c172': 'list:50', 'arch:jodel': 'list:2', 'arch:chinook': 'list:8',
  'arch:archaeopteryx': 'list:85', 'arch:camel': 'list:11', 'arch:floatplane': 'list:27', 'arch:ls4': 'list:97',
  'arch:stearman': 'list:9', 'arch:tigermoth': 'list:10', 'arch:': 'list:1' };
const PARKED_OLD = Object.keys(ARCH_TO_LIST).find(k => k.slice(-1) === ':');
const parkedNoted = {};
function parkedKey(key) {
  if (typeof key !== 'string' || key.indexOf(PARKED_OLD) !== 0) return key;
  if (ARCH_TO_LIST[key] && key !== PARKED_OLD) return ARCH_TO_LIST[key];
  if (!parkedNoted[key] && typeof console !== 'undefined') { parkedNoted[key] = 1; console.log('parked: ' + key + ' (a retired archetype with no list row) stands as ' + ARCH_TO_LIST[PARKED_OLD] + ', the Piper Cub'); }
  return ARCH_TO_LIST[PARKED_OLD];
}
function parkedFoot(p) {
  const d = GP_PARKED_FOOT[parkedKey((p && p.key) || '')] || GP_PARKED_DEFAULT;
  return { half: d[0], fwd: d[1], aft: d[2] };
}
// the signed distance from (x, z) to a parked record's footprint (negative inside), and the way out of it
function gpParkedDist(p, x, z) {
  const f = p.foot || (p.foot = parkedFoot(p));
  const c = CORE_MATH.cos(p.ry || 0), s = CORE_MATH.sin(p.ry || 0), dx = x - p.x, dz = z - p.z;
  const ox = dx * c - dz * s, oz = dx * s + dz * c;          // along the nose, along the right wing
  const ex = Math.max(-f.aft - ox, ox - f.fwd, 0), ez = Math.max(Math.abs(oz) - f.half, 0);
  if (ex || ez) return Math.hypot(ex, ez);
  return -Math.min(f.fwd - ox, ox + f.aft, f.half - Math.abs(oz));
}
function gpParkedOut(p, x, z) {
  const f = p.foot || (p.foot = parkedFoot(p));
  const c = CORE_MATH.cos(p.ry || 0), s = CORE_MATH.sin(p.ry || 0), dx = x - p.x, dz = z - p.z;
  const ox = dx * c - dz * s, oz = dx * s + dz * c;
  // the nearest point of the box (inside: the nearest face), then the local offset back to the world
  let qx = Math.max(-f.aft, Math.min(f.fwd, ox)), qz = Math.max(-f.half, Math.min(f.half, oz));
  let lx = ox - qx, lz = oz - qz;
  if (!lx && !lz) { const m = [f.fwd - ox, ox + f.aft, f.half - oz, oz + f.half], k = m.indexOf(Math.min(...m)); lx = [1, -1, 0, 0][k]; lz = [0, 0, 1, -1][k]; }
  const L = Math.hypot(lx, lz) || 1;
  lx /= L; lz /= L;
  return [lx * c + lz * s, -lx * s + lz * c];                 // local (nose, right) back to world (x, z)
}
// the samples of a route closer to a parked footprint than `need` (the worst first), or null
function gpParkedWorst(pts, parked, need) {
  let w = null;
  for (let i = 0; i < pts.length; i++) {
    const q = pts[i];
    for (const p of parked) {
      if (Math.abs(q.x - p.x) > need + 20 || Math.abs(q.z - p.z) > need + 20) continue;
      const d = gpParkedDist(p, q.x, q.z) - need;
      if (d < 0 && (!w || d < w.d)) w = { d, i, x: q.x, z: q.z, p };
    }
  }
  return w;
}
// THE BEND. The way out (stand, the declared points, the entry) is sampled the way the pilot's path is
// (patternPath, fillets and all, when the core is whole; the straight legs otherwise) and while a sample
// comes within `need` of a footprint the route is pushed away from it there: a declared point within 6 m
// of that sample moves, else a new corner ('k<n>', kind 'taxi', the site's fillet) is put in at the
// sample, pushed out by the shortfall and half a metre. The stand and the entry never move. At most 24
// rounds; what is left is reported (pattern.clearance), never hidden - GATE TAXICLEAR fails on it.
function gpClearWay(nodes, ids, parked, need, pre) {   // pre (G772): the new corners' id prefix, 'k' by default
  const byId = {}; for (const n of nodes) byId[n.id] = n;
  let added = 0, moved = 0;
  const sample = () => {
    if (typeof patternPath === 'function') return patternPath({ nodes, fillet: GP_FILLET }, ids, 1.0).pts;
    const pts = [];
    for (let k = 0; k + 1 < ids.length; k++) {
      const A = byId[ids[k]], B = byId[ids[k + 1]], n = Math.max(1, Math.ceil(Math.hypot(B.x - A.x, B.z - A.z)));
      for (let i = 0; i <= n; i++) pts.push({ x: A.x + (B.x - A.x) * i / n, z: A.z + (B.z - A.z) * i / n });
    }
    return pts;
  };
  let w = null;
  for (let it = 0; it < 24; it++) {
    w = gpParkedWorst(sample(), parked, need);
    if (!w) break;
    const dir = gpParkedOut(w.p, w.x, w.z), push = -w.d + 0.5;
    // the leg of the declared polyline the sample lies on
    let kB = 0, dB = Infinity;
    for (let k = 0; k + 1 < ids.length; k++) {
      const A = byId[ids[k]], B = byId[ids[k + 1]], vx = B.x - A.x, vz = B.z - A.z, l2 = vx * vx + vz * vz || 1e-9;
      const t = Math.max(0, Math.min(1, ((w.x - A.x) * vx + (w.z - A.z) * vz) / l2));
      const d = Math.hypot(A.x + vx * t - w.x, A.z + vz * t - w.z);
      if (d < dB) { dB = d; kB = k; }
    }
    let j = -1, dj = 6;
    for (const k of [kB, kB + 1]) {
      if (k <= 0 || k >= ids.length - 1) continue;
      const n = byId[ids[k]], d = Math.hypot(n.x - w.x, n.z - w.z);
      if (d < dj) { dj = d; j = k; }
    }
    if (j >= 0) { const n = byId[ids[j]]; n.x = +(n.x + dir[0] * push).toFixed(3); n.z = +(n.z + dir[1] * push).toFixed(3); n.clear = w.p.id || true; moved++; }
    else {
      const id = (pre || 'k') + added++;
      const n = { id, x: +(w.x + dir[0] * push).toFixed(3), z: +(w.z + dir[1] * push).toFixed(3), kind: 'taxi', r: GP_FILLET, clear: w.p.id || true };
      nodes.push(n); byId[id] = n; ids.splice(kB + 1, 0, id);
    }
  }
  return { ok: !w, added, moved, need, worst: w ? { d: +w.d.toFixed(2), x: +w.x.toFixed(1), z: +w.z.toFixed(1), id: w.p.id || null } : null };
}

// opts (G710): { half } - the taxiing aeroplane's half-span, for the way round the site's parked
// aeroplanes (GP_HALF_DEFAULT when absent); a pattern of a site with none is the same whatever it says
function sitePattern(aero, site, opts) {
  if (site && site.pattern) return site.pattern;
  const R = siteRunway(aero);
  const d = [R.dx, R.dz], n = [R.nx, R.nz];
  const at = (px, pz, a, k) => [px + a[0] * k, pz + a[1] * k];
  const nodes = [], arcs = [], routes = { out: [null, null], back: [null, null] };
  const add = (id, p, kind, extra) => {
    nodes.push(Object.assign({ id, x: +p[0].toFixed(3), z: +p[1].toFixed(3), kind }, extra || {}));
    return id;
  };
  const link = (a, b) => arcs.push([a, b]);
  let clearance = null;                      // G710: the way out round the parked aeroplanes, as built
  // the taxiway side, so the backtrack lane keeps AWAY from it
  let laneSg = 1;
  if (site && site.taxiway) {
    const tz = 0.5 * (site.taxiway.z0 + site.taxiway.z1), tx = 0.5 * (site.taxiway.x0 + site.taxiway.x1);
    const side = (tx - R.cx) * n[0] + (tz - R.cz) * n[1];
    laneSg = side > 0 ? -1 : 1;
  }
  // STRIP-LANE (Pilot, 10 Nov; the DIRT-STRIP re-vet): A ROUGH STRIP IS BACKTRACKED DOWN ITS MIDDLE. half - 2.5 m keeps a
  // runway's lane clear of its edge lights; on a bush strip the edge is where the stones are (DIRT-STRIP 26b_strip_micro:
  // rocks x edge^2, the rolled centre band kept clear) - the Jodel's w3 backtrack at v 6.5 m (2.5 m from the edge, ~8 m/s)
  // struck one with its propeller. A strip whose aerodrome carries `micro` (chaos > 0) gets the lane GP_LANE_ROUGH off the
  // centreline and its U-turn made there, inside the band (the follower pivots what the wheels cannot steer, as at HOME);
  // a strip without - every strip but the bumpy ones - keeps its lane to the bit
  const rough = !!(aero && aero.micro && +aero.micro.chaos > 0) && !(aero && aero.altiport);   // ALTI-ROUGH (17 Nov): an altiport keeps its own way out (43_pilot stripRoughOf)
  const lane = rough ? Math.min(GP_LANE_ROUGH, R.half - 2.5) : Math.min(GP_LANE, R.half - 2.5);
  const ends = [R.end0, R.end1];
  // A SHORT STRIP'S NODES (G527): the hold 110 m in and the U-turn 27-90 m in are a long runway's - on a
  // 150 m bush strip hold0 stood 35 m PAST the middle, 40 m of run ahead, and the pilot replanned the
  // departure three times and gave up on the ground. Under 300 m they close in on the threshold (the hold a
  // quarter in) so 75 % of the strip is ahead - the pilot asks 70 % of a short field (43_pilot: need);
  // every strip of 300 m and more keeps its numbers to the bit
  const lenR = Math.hypot(R.end1.x - R.end0.x, R.end1.z - R.end0.z);
  // SHORT-HOLD (Pilot, 10 Nov SET2): ...AND FROM 300 m TO 380 m THE HOLD LEAVES THE PILOT'S 70 % + 4 m AHEAD. The generic
  // hold 110 m in left w6 (311.5 m) 201.5 m ahead against the hold's 0.7 x 311.5 = 218 m: the Cub and the Jodel replanned
  // three times and gave up on the ground (w5, 310 m, the same). Strips of 380 m and more keep 110 m to the bit
  const kIn = lenR < 300 ? Math.max(0.3, 0.25 * lenR / GP_HOLD_IN) : Math.min(1, (0.3 * lenR - 4) / GP_HOLD_IN);
  const holds = [];
  for (const T of [0, 1]) {
    const dir = T === 0 ? d : [-d[0], -d[1]];
    const E = [ends[T].x, ends[T].z];
    const hdg = Math.atan2(dir[1], dir[0]);
    const hold = add('hold' + T, at(E[0], E[1], dir, GP_HOLD_IN * kIn), 'hold', { hdg });
    holds.push(hold);
    // the lane-and-U-turn back to this hold from anywhere on the strip
    const la = add('l' + T + 'a', at(...at(E[0], E[1], dir, 27 * kIn), n, laneSg * lane), 'taxi', { r: GP_UTURN_R });
    const lb = add('l' + T + 'b', at(...at(E[0], E[1], dir, 27 * kIn), n, -laneSg * lane), 'taxi', { r: GP_UTURN_R });
    const lc = add('l' + T + 'c', at(...at(E[0], E[1], dir, 51 * kIn), n, -laneSg * lane), 'taxi', { r: GP_FILLET });
    const dg = add('d' + T, at(E[0], E[1], dir, 90 * kIn), 'taxi', { r: GP_FILLET });
    link(la, lb); link(lb, lc); link(lc, dg); link(dg, hold);
    routes.back[T] = [la, lb, lc, dg, hold];
  }
  if (site && site.stand && site.taxiway && site.apron) {
    // HOME: stand -> the apron row's west end -> the gate -> the strip's
    // edge -> a corner onto the centreline -> the hold, for direction 0; the
    // lane corner and the generic U-turn for direction 1
    const tx = 0.5 * (site.taxiway.x0 + site.taxiway.x1);
    const st = add('stand', [site.stand.x, site.stand.z], 'stand', { hdg: site.stand.hdg });
    const ap = add('apronW', [tx, site.stand.z], 'apron', { r: GP_FILLET });
    const ga = add('gate', [tx, site.fence ? site.fence.z : Math.min(site.taxiway.z0, site.taxiway.z1)], 'gate');
    const ed = add('edge', [tx, R.cz + R.half * Math.sign(site.taxiway.z0 - R.cz || 1)], 'entry');
    const c0 = add('c0', [tx, R.cz], 'taxi', { r: GP_FILLET });
    link(st, ap); link(ap, ga); link(ga, ed); link(ed, c0); link(c0, holds[0]);
    routes.out[0] = [st, ap, ga, ed, c0, holds[0]];
    const c1 = add('c1', at(tx, R.cz, n, laneSg * lane), 'taxi', { r: GP_FILLET });
    link(ed, c1); link(c1, 'l1a');
    routes.out[1] = [st, ap, ga, ed, c1].concat(routes.back[1]);
  } else if (site && site.stand && site.taxiOut && site.taxiOut.length) {
    // A DECLARED STAND WITH ITS WAY OUT and no apron row (a premises strip,
    // the editor's - G379): the taxi points are stated in order from the
    // stand to the centreline, the last one AT it (projected onto it here,
    // so the entry keeps its meaning); out[0] turns onto the centreline and
    // taxis to hold0, out[1] steps onto the lane and takes the generic
    // U-turn. Nothing else is invented: no gate, no fence, no apron.
    const st = add('stand', [site.stand.x, site.stand.z], 'stand', { hdg: site.stand.hdg });
    const tx = site.taxiOut, ids = [];
    for (let i = 0; i + 1 < tx.length; i++) ids.push(add('tx' + i, tx[i], 'taxi', { r: GP_FILLET }));
    const last = tx[tx.length - 1];
    const along = (last[0] - R.cx) * d[0] + (last[1] - R.cz) * d[1];
    const ex = R.cx + d[0] * along, ez = R.cz + d[1] * along;
    const c0 = add('c0', [ex, ez], 'taxi', { r: GP_FILLET });
    // G710: round the parked aeroplanes (the declared points bend; new corners go into `ids`)
    if (site.parked && site.parked.length) {
      const half = (opts && opts.half > 0) ? opts.half : GP_HALF_DEFAULT;
      const way = [st].concat(ids, [c0]);
      clearance = gpClearWay(nodes, way, site.parked, half + GP_CLEAR);
      ids.length = 0; for (let k = 1; k < way.length - 1; k++) ids.push(way[k]);
    }
    let prev = st;
    for (const id of ids) { link(prev, id); prev = id; }
    link(prev, c0); link(c0, holds[0]);
    // A SHORT STRIP'S WAY OUT HOLDS WHERE IT JOINS (G527.2, the pilot session's G531 measure: the cub off
    // East Point lifted at 104 m of the 112 ahead - the declared way out met the centreline 8 m from the
    // threshold and the route then rolled FORWARD 29 m to the generic hold a quarter in). Under 300 m, an
    // entry nearer the threshold than that hold holds one fillet past the entry instead (the turn onto the
    // centreline needs its radius of straight); longer strips and later entries keep hold0 to the bit
    const inEntry = along + lenR / 2, inHold = GP_HOLD_IN * kIn;
    if (lenR < 300 && inEntry + GP_FILLET < inHold) {
      const hs = add('hold0s', at(ex, ez, d, GP_FILLET), 'hold', { hdg: Math.atan2(d[1], d[0]) });
      link(c0, hs);
      routes.out[0] = [st].concat(ids, [c0, hs]);
    } else if (inEntry > inHold + GP_FILLET) {
      // PILOT-REDS (22 Dec, GATE DESTTO 'store:cub outside: took off (30 m up)', 300 s): AN ENTRY PAST THE HOLD BACKTRACKS
      // TO THE END'S U-TURN. HOME's declared way out meets the centreline 1.39 km in from end0, past hold0 (110 m in): out[0]
      // ran from there straight to hold0 and stopped on it facing end0, the wrong way - the user's Cub, stored on the apron,
      // then turned on the 45 m runway in a 57 s dance (a circle begun, a pivot 13 m off, a 110 m walk past the hold to the
      // centreline, two holds) and rolled at 281 s (still air, end0 the way out: a 0.4 % downhill run and a 2.7 % climb-out
      // against 6.3 %). Such an entry now goes on along the runway to back[0] - the lane U-turn at the end, then lined up
      // on hold0 - as out[1] always did by back[1]. An entry short of the hold (or within a fillet of it) keeps the route to the bit
      link(c0, 'l0a');
      routes.out[0] = [st].concat(ids, [c0]).concat(routes.back[0]);
    } else {
      routes.out[0] = [st].concat(ids, [c0, holds[0]]);
    }
    // G772: A SECOND WAY OUT, TOWARD END1. Jolene's apron has two taxiways (the painted V): the one toward
    // the strip's middle (taxiOut) and the one toward the south-east end (taxiOut1) - a departure along -hdg
    // leaves by the second and backtracks 387 m less of the runway (750 -> 363 m). Direction 1 then walks taxiOut1 to its
    // own entry and steps onto the lane there; without one, the single way out serves both, as before
    let prev1 = prev, e1 = [ex, ez], ids1 = ids;
    if (site.taxiOut1 && site.taxiOut1.length) {
      const ty = site.taxiOut1;
      ids1 = []; prev1 = st;
      for (let i = 0; i + 1 < ty.length; i++) { const id = add('ty' + i, ty[i], 'taxi', { r: GP_FILLET }); link(prev1, id); ids1.push(id); prev1 = id; }
      const l1 = ty[ty.length - 1], al1 = (l1[0] - R.cx) * d[0] + (l1[1] - R.cz) * d[1];
      e1 = [R.cx + d[0] * al1, R.cz + d[1] * al1];
    }
    const c1 = add('c1', at(e1[0], e1[1], n, laneSg * lane), 'taxi', { r: GP_FILLET });
    // ...round the parked aeroplanes too (G710's bend, on this way: the stand and the lane point never move);
    // the pattern reports the worse of the two ways
    if (site.taxiOut1 && site.taxiOut1.length && site.parked && site.parked.length) {
      const half = (opts && opts.half > 0) ? opts.half : GP_HALF_DEFAULT;
      const way1 = [st].concat(ids1, [c1]);
      const c1r = gpClearWay(nodes, way1, site.parked, half + GP_CLEAR, 'j');
      const fresh = way1.slice(1, -1).filter(id => ids1.indexOf(id) < 0);
      ids1 = way1.slice(1, -1);
      prev1 = ids1.length ? ids1[ids1.length - 1] : st;
      for (const id of fresh) { const k = ids1.indexOf(id); link(k > 0 ? ids1[k - 1] : st, id); }
      if (!clearance || (clearance.ok && !c1r.ok) || (!c1r.ok && c1r.worst && clearance.worst && c1r.worst.d < clearance.worst.d))
        clearance = Object.assign({}, c1r, { added: c1r.added + (clearance ? clearance.added : 0), moved: c1r.moved + (clearance ? clearance.moved : 0) });
      else clearance = Object.assign({}, clearance, { added: clearance.added + c1r.added, moved: clearance.moved + c1r.moved });
    }
    link(prev1, c1); link(c1, 'l1a');
    routes.out[1] = [st].concat(ids1, [c1]).concat(routes.back[1]);
    // ALTI-TOP (the user via A0, 17 Nov: "you roll up top, you park over there, you maneuver ... you come at the border of the
    // steep hill, and then you go" - every gear): AN ALTIPORT'S WAY OUT ENDS WHERE ITS RECORD ENDS IT, LINED UP DOWNHILL. Its
    // declared taxiOut runs to the top (tw_ski, SKYLINE-RESORT 9160acf21: the stand -> up the apron -> the reversal ON THE
    // APRON -> the line-up 8 m below the top end); the downhill direction's route went on into the generic lane U-turn near
    // the top and the hold a quarter-ish in (110 x kIn: 70 m down on 280 m) - the reversal on the 6 m strip, and the run
    // begun on the slope (the C172 ran out and crashed). When the way out meets the centreline within 40 m of the top end,
    // the downhill route is the record's apron points, a corner ON the centreline (up to 4 m above the record's line-up
    // point, never within 2 m of the end) turned on a 6 m radius (GP_ALTI_R: the C172's wheels steer it), and the hold
    // 3 m past where that turn meets the centreline - the line-up ~10 m below the top end
    if (aero && aero.altiport && typeof aero.landHdg === 'number') {
      const upV = [CORE_MATH.cos(aero.landHdg), CORE_MATH.sin(aero.landHdg)];
      const Td = (d[0] * -upV[0] + d[1] * -upV[1]) >= 0 ? 0 : 1, dn = Td === 0 ? d : [-d[0], -d[1]], Et = ends[Td];
      const sTop = (ex - Et.x) * dn[0] + (ez - Et.z) * dn[1];
      if (sTop > 0 && sTop < 40) {
        const sV = Math.max(2, sTop - 4), V = at(Et.x, Et.z, dn, sV);
        const Pl = nodes.find(q => q.id === (ids.length ? ids[ids.length - 1] : st));
        const vx = V[0] - Pl.x, vz = V[1] - Pl.z, vl = Math.hypot(vx, vz) || 1e-9;
        const th = Math.acos(Math.max(-1, Math.min(1, (vx * dn[0] + vz * dn[1]) / vl)));
        const sH = sV + GP_ALTI_R * Math.tan(Math.min(1.4, th / 2)) + 3;
        const tv = add('topV', V, 'taxi', { r: GP_ALTI_R });
        const th2 = add('holdT', at(Et.x, Et.z, dn, sH), 'hold', { hdg: Math.atan2(dn[1], dn[0]) });
        link(prev, tv); link(tv, th2);
        routes.out[Td] = [st].concat(ids, [tv, th2]);
      }
    }
  } else if (aero.spawn) {
    // a generated strip: the spawn identity is 35 m in from end0
    const sp = add('spawn', [aero.spawn[0], aero.spawn[1]], 'stand',
                   { hdg: Math.atan2(d[1], d[0]) });
    link(sp, holds[0]);
    routes.out[0] = [sp, holds[0]];
    routes.out[1] = routes.back[1];
  }
  // the two approaches — the targets are siteRunway's td0/td1 (G202: one
  // keeper, and the strip's paint reads the same two). aimAP is where the
  // pilots' slope meets the ground: 70 m SHORT of the target along the
  // landing direction (A.xAim -520 against the frame's -450), the flare
  // carrying the aeroplane the rest of the way; it read 70 m past before.
  // G381: with the target 20 % in from the threshold, a 340 m strip puts
  // 70 m short of it 2 m outside the bar — the aim keeps 40 m inside the
  // threshold, the same clamp the pilot's own planArrival applies (sThr + 40)
  const mk = (k, u, thr, td) => {
    const dT = Math.hypot(td[0] - thr.x, td[1] - thr.z);
    const back = Math.min(70, Math.max(0, dT - 40));
    return {
      k, u: [u[0], u[1]], thr: [thr.x, thr.z], td: [td[0], td[1]],
      aimAP: [+(td[0] - u[0] * back).toFixed(3), +(td[1] - u[1] * back).toFixed(3)],
      gs: null, ga: { hdg: Math.atan2(u[1], u[0]) },
    };
  };
  const approaches = [
    mk(0, [-d[0], -d[1]], R.thr1, [R.td0.x, R.td0.z]),
    mk(1, [d[0], d[1]], R.thr0, [R.td1.x, R.td1.z]),
  ];
  return { id: aero.id || 'HOME', elev: aero.elev || 0, fillet: GP_FILLET,
           nodes, arcs, routes, stops: holds, clearance,
           runway: { c0: { x: R.end0.x, z: R.end0.z }, c1: { x: R.end1.x, z: R.end1.z },
                     hdg: R.hdg, wid: R.wid, len: R.len },
           approaches };
}

// THE VALIDATOR, and the future editor's too: every claim a pattern makes
// about the ground, as a list of complaints (empty = sound). `Rmin` is the
// tightest turn the aeroplane it is being checked for can taxi
// (groundRmin); `path` is 39_ground_path.js's sampler, passed in so this file
// stays free of it in node.
function sitePatternIssues(pat, aero, site, Rmin, patternPath) {
  const out = [];
  if (!pat || !pat.nodes || !pat.routes) return ['no pattern'];
  const R = siteRunway(aero);
  const byId = {}; for (const nd of pat.nodes) byId[nd.id] = nd;
  const box = site && site.hangar ? siteHangarBox(site.hangar) : null;
  const inBox = (x, z) => box && x > box.x0 && x < box.x1 && z > box.z0 && z < box.z1;
  const onStrip = (x, z) => {
    const a = (x - R.end0.x) * R.dx + (z - R.end0.z) * R.dz;
    const c = Math.abs((x - R.cx) * R.nx + (z - R.cz) * R.nz);
    return a >= -0.01 && a <= R.len + 0.01 && c <= R.half + 0.01;
  };
  for (const h of pat.stops || []) {
    const nd = byId[h];
    if (!nd) { out.push('hold ' + h + ' is not a node'); continue; }
    const c = Math.abs((nd.x - R.cx) * R.nx + (nd.z - R.cz) * R.nz);
    if (c > 0.01) out.push('hold ' + h + ' is ' + c.toFixed(2) + ' m off the centreline');
    const ux = CORE_MATH.cos(nd.hdg), uz = CORE_MATH.sin(nd.hdg);
    if (Math.abs(Math.abs(ux * R.dx + uz * R.dz) - 1) > 1e-6)
      out.push('hold ' + h + ' is not lined up with the strip');
    const along = (nd.x - R.end0.x) * R.dx + (nd.z - R.end0.z) * R.dz;
    const ahead = (ux * R.dx + uz * R.dz) > 0 ? R.len - along : along;
    const want = Math.min(500, R.len - 150);
    if (ahead < want) out.push('hold ' + h + ' leaves ' + ahead.toFixed(0) + ' m of run, under ' + want);
  }
  const walk = (ids, what) => {
    if (!ids) return;
    let P;
    try { P = patternPath ? patternPath(pat, ids, 1.0) : null; } catch (e) { out.push(what + ': ' + e.message); return; }
    if (!P) return;
    if (P.pts.length < 2) out.push(what + ' samples to nothing');
    // a strip too narrow to turn this aeroplane round inside its own width
    // cannot be blamed for its U-turn: the lane is the strip's, the follower
    // slows for the bend it gets, and only a site's own corners are held to
    // the radius
    // ... and a ROUGH strip (aero.micro, chaos > 0) turns round on purpose inside its rolled band, GP_LANE_ROUGH off the
    // centreline (STRIP-LANE, sitePattern): the follower pivots that U-turn as at HOME, so its corner is the strip's too
    // (DIRT-STRIP 12 Nov: w3 with its micro read back[0] 2.0 m under the 6.0 m - STAGES / TAXICLEAR / WORLD, held out of L38c)
    // THE PILOT'S CALL (12 Nov, its yes in writing): nobody steers that U-turn - a taildragger pivots on the centreline
    // (STRIP-LANE 2), a tricycle turns in the turnaround pad and rejoins inside it (planDeparture trikePad, '@u0'); the 1 m
    // lane is what cured the Jodel's w3 stone strike, so the U-turn is not reshaped
    const rough = !!(aero && aero.micro && +aero.micro.chaos > 0) && !(aero && aero.altiport);   // ALTI-ROUGH: as sitePattern
    const wideEnough = R.half - 2.5 >= Rmin && !rough;
    if (Rmin > 0 && wideEnough && P.rMin < 1.05 * Rmin)
      out.push(what + ' has a ' + P.rMin.toFixed(1) + ' m corner, under the aeroplane’s ' + Rmin.toFixed(1) + ' m');
    for (const q of P.pts) {
      if (site && typeof siteOnFlat === 'function' && !siteOnFlat(aero, q.x, q.z)) {
        out.push(what + ' leaves the flat ground at (' + q.x.toFixed(0) + ', ' + q.z.toFixed(0) + ')'); break;
      }
      if (inBox(q.x, q.z)) { out.push(what + ' passes under the hangar'); break; }
    }
    // a crossing of the fence line only through the gate, 6 m clear of each run
    if (site && site.fence) {
      const F = site.fence;
      for (let i = 1; i < P.pts.length; i++) {
        const a = P.pts[i - 1], b = P.pts[i];
        if ((a.z - F.z) * (b.z - F.z) < 0) {
          const t = (F.z - a.z) / (b.z - a.z), xc = a.x + t * (b.x - a.x);
          for (const [r0, r1] of F.runs)
            if (xc > Math.min(r0, r1) - 6 && xc < Math.max(r0, r1) + 6)
              out.push(what + ' crosses the fence at x ' + xc.toFixed(1) + ', inside or within 6 m of the run ' + r0 + '..' + r1);
        }
      }
    }
  };
  for (const T of [0, 1]) { walk(pat.routes.out[T], 'route out[' + T + ']'); walk(pat.routes.back[T], 'route back[' + T + ']'); }
  // G710: a way out that could not be bent clear of a parked aeroplane
  if (pat.clearance && !pat.clearance.ok && pat.clearance.worst)
    out.push('the way out passes ' + (-pat.clearance.worst.d).toFixed(1) + ' m inside the clearance of the parked ' + (pat.clearance.worst.id || 'aeroplane') + ' at (' + pat.clearance.worst.x + ', ' + pat.clearance.worst.z + ')');
  const A = pat.approaches || [];
  if (A.length !== 2) out.push('a pattern has two approaches, one per direction');
  for (const ap of A) {
    if (!onStrip(ap.td[0], ap.td[1])) out.push('approach ' + ap.k + ' touchdown target is off the strip');
    if (!onStrip(ap.aimAP[0], ap.aimAP[1])) out.push('approach ' + ap.k + ' aim point is off the strip');
    if (ap.gs != null && !(ap.gs >= 0.035 && ap.gs <= 0.10)) out.push('approach ' + ap.k + ' slope ' + ap.gs + ' is outside 2..5.7 deg');
    if (ap.k === 0 && aero.tdz && (Math.abs(ap.td[0] - aero.tdz[0]) > 1e-6 || Math.abs(ap.td[1] - aero.tdz[1]) > 1e-6))
      out.push('approach 0 does not land on the record’s own tdz');
  }
  return out;
}

// ===========================================================================
// THE STRIP'S SURFACE, AND WHO MAY LAND ON IT (G1375 STRIP-SURFACE, the user 2026-10-03: "We need to indicate the
// strip surface: water, dirt, concrete, grass, etc. And disallow the water runways for the wheel planes, and the
// ground runways for the seaplanes.")
// ===========================================================================
// DERIVED, NOT LISTED: every aerodrome record already says what it is - `kind: 'water'` / `water` (a sea lane),
// the SURFACE enum (20_world's SURFACE, 27_premises' copy: the analytic strips and the generated ones), and on a
// premises strip the runway's LOOK (27_premises RUNWAY_LOOKS: concrete, old concrete, asphalt, gravel, dirt, sand,
// grass), which names the pavement finer than the friction enum does (dirt rides GRAVEL's row there). The look
// wins where it names something; the enum otherwise. `snow` is in the vocabulary for a record that says so
// (`snow: true` or `look: 'snow'`); SNOW-MUD (13 Nov) gave it friction rows (SURFACE 8-10) and added `mud` (11-12).
// -> { key, word, cls } - cls is what the gear rule reads: 'water' | 'snow' | 'grass' | 'hard'
const STRIP_SURFACES = {
  asphalt:  { word: 'asphalt',  cls: 'hard' },
  concrete: { word: 'concrete', cls: 'hard' },
  paved:    { word: 'paved',    cls: 'hard' },
  gravel:   { word: 'gravel',   cls: 'hard' },
  dirt:     { word: 'dirt',     cls: 'hard' },
  sand:     { word: 'sand',     cls: 'hard' },
  grass:    { word: 'grass',    cls: 'grass' },
  snow:     { word: 'snow',     cls: 'snow' },
  // SNOW-MUD (13 Nov): mud is a land surface wheels use (soft: GROUND_SOFT 11/12) and no ski belongs on - its own class,
  // which the gear rule below reads as 'not snow, not grass, not water'
  mud:      { word: 'mud',      cls: 'mud' },
  water:    { word: 'water',    cls: 'water' },
};
const STRIP_LOOK_SURF = { asphalt: 'asphalt', concrete: 'concrete', worn: 'concrete', gravel: 'gravel', dirt: 'dirt', sand: 'sand', grass: 'grass', snow: 'snow',
                          powder: 'snow', slush: 'snow', mud: 'mud', softmud: 'mud',
                          wetgrass: 'grass', wetsand: 'sand', dirtwx: 'dirt', grasswx: 'grass', sandwx: 'sand' };   // (SNOW-MUD LADDER)
// the SURFACE enum's index -> the vocabulary (GRASS 0, ROCK 1, SCREE 2, FOREST_FLOOR 3, WATER 4, PAVED 5, GRAVEL 6, SAND 7;
// SNOW-MUD: SNOW_PACKED 8, SNOW_POWDER 9, SNOW_WET 10, MUD_FIRM 11, MUD_SOFT 12)
const STRIP_ENUM_SURF = ['grass', 'gravel', 'gravel', 'dirt', 'water', 'paved', 'gravel', 'sand', 'snow', 'snow', 'snow', 'mud', 'mud', 'grass', 'sand'];   // (LADDER: 13 wet grass, 14 wet sand)
STRIP_ENUM_SURF[20] = 'dirt'; STRIP_ENUM_SURF[21] = 'grass'; STRIP_ENUM_SURF[22] = 'sand';   // (the weather codes: their class)
function stripSurface(a) {
  const mk = key => Object.assign({ key }, STRIP_SURFACES[key]);
  if (!a) return mk('grass');
  if (a.kind === 'water' || a.water || +a.surface === 4) return mk('water');
  if (a.snow || a.look === 'snow') return mk('snow');
  if (typeof a.look === 'string' && STRIP_LOOK_SURF[a.look]) return mk(STRIP_LOOK_SURF[a.look]);
  const e = STRIP_ENUM_SURF[+a.surface];
  return mk(e || 'grass');
}
// THE GEAR, as the rule reads it: 'wheels' | 'floats' | 'amphibian' | 'skis'. Asked of a spec (gear.type), a built
// def (def.spec), or a running sim (sim.hydro: the solver carries floats). The spec's normaliser knows taildragger /
// tricycle / floats today; `amphibian` (or floats with `amphibian: true`) and `skis` are read where a record says
// so, so the rule below is whole the day the garage builds one
function stripGear(x) {
  if (!x) return 'wheels';
  if (typeof x === 'string') return x;
  const g = (x.gear && typeof x.gear === 'object') ? x.gear : (x.spec && x.spec.gear) || null;
  if (g) {
    const t = String(g.type || '');
    if (t === 'amphibian' || (g.floats && g.floats.amphibian === true)) return 'amphibian';
    if (t === 'floats' && g.floats && g.floats.amph && typeof g.floats.amph === 'object' && g.retract) return 'amphibian';   // AMPH-FLOATS (GEAR-LEVER): floats with their wheels
    if (t === 'skis' || g.skis === true) return 'skis';
    if (t === 'floats') return 'floats';
    if (t === 'tricycle' && g.hull && Array.isArray(g.hull.sta)) return 'amphibian';   // HULL-B55: a boat hull on retracting wheels
    if (t === 'hull') return 'floats';    // HULL-B1: a flying boat is water-only, as floats are (amphibian wheels: S4)
    return 'wheels';
  }
  return x.hydro ? 'floats' : 'wheels';
}
// THE RULE: wheels - anywhere but water; floats - water only; amphibians - both; skis - snow, and grass.
// -> { ok, why } - `why` is the sentence a disabled choice shows
function stripAllows(gear, a) {
  const G = stripGear(gear), S = stripSurface(a);
  if (G === 'amphibian') return { ok: true, why: '' };
  if (G === 'floats') return S.cls === 'water' ? { ok: true, why: '' } : { ok: false, why: 'floats land on water only' };
  if (G === 'skis') return (S.cls === 'snow' || S.cls === 'grass') ? { ok: true, why: '' } : { ok: false, why: 'skis need snow or grass' };
  return S.cls === 'water' ? { ok: false, why: 'a water lane: wheels cannot land on it' } : { ok: true, why: '' };
}
// THE GRACEFUL FALLBACK: `want` if this gear may use it, else HOME, else SEA, else the first aerodrome it may
// (meadows aside: they are no route's end) - null when the world has none for it
function stripFallback(gear, aerodromes, want) {
  const L = aerodromes || [];
  if (want && stripAllows(gear, want).ok) return want;
  const ok = a => a && a.kind !== 'meadow' && stripAllows(gear, a).ok;
  return L.find(a => a.id === 'HOME' && ok(a)) || L.find(a => a.id === 'SEA' && ok(a)) || L.find(ok) || null;
}
// THE PILOTS' GUARD (40_autopilot, 41_test_pilot, 43_pilot setRoute / departFrom): a destination this gear may not
// land on is never planned - the circuit at `from` when it may, else the fallback above; `why` is the verdict
// line (empty when nothing changed, or when the world offers nothing better)
function stripLandable(gear, aerodromes, from, to) {
  if (!to || stripAllows(gear, to).ok) return { to, why: '' };
  const alt = stripFallback(gear, aerodromes, from);
  if (!alt || alt === to) return { to, why: '' };
  return { to: alt, why: (to.name || to.id) + ' is ' + stripSurface(to).word + ' (' + stripAllows(gear, to).why + ') - landing at ' + (alt.name || alt.id) + ' instead' };
}

// ---- G2223 THE FLEET'S TIE-DOWN SPOTS (FLEET-PROPS A; GAME-2026-10-06 §4.2 point 3) ---------------------------------
// Where the player's own aeroplanes stand as props at an aerodrome: an ORDERED list of spots, the fleet taking them in
// airframe order, so the same fleet always stands the same way. PURE: the aerodrome, its site, and what the caller
// knows of the ground -> the same list every call. First the record's painted STANDS (premises v1.21: a material
// polygon's `stands`, n lead-in lines `pitch` m apart, the nose stop at the far end - PAVEMENT.standMarks' own frame);
// then the APRON RING computed off the runway's site: rings round the site's stand (where the player rolls out), the
// nose toward it, nearest first; then ROWS along the runway on its two sides (the stand's side first), the nose toward
// the strip, the first row FLEET_SPOT.rwyClr past a paved runway's edge (rwyNarrow past a narrow strip's; on water
// waterClr off the lane's centreline), ordered by the distance from the stand.
// EVERY SPOT IS CLEAR BY MILL-TAXI's RULES (G1925, tools/_taxiclear_lib.js): its box keeps MARGIN (3 m) off every solid
// thing the caller names (opts.solid: (x, z, reach) -> the plan distance to the nearest one) and off the site's hangar,
// and every route the site's pattern hands the pilot (out[0], out[1], back[0], back[1], sampled as THE PILOT's path)
// keeps the widest validated build's half-span + MARGIN (5.5 + 3 m) off the box; it stands inside the field
// (fleetField), on flat ground (opts.ground: the box's corners within flatTol), dry on land and afloat on water
// (opts.wet), and no two spots' boxes come within `gap` of each other. A spot's box is its CAPACITY ({half, fwd, aft}):
// a footprint (GP_PARKED_FOOT's rule: half-span, nose + prop ahead of the mount, tail behind) that fits in it may stand
// there - every spot's is every archetype's envelope (FLEET_SPOT_FOOT). A spot: { id, kind: 'stand' | 'apron' | 'ring',
// x, z, ry (rotation.y, the record's yaw: the nose along (cos ry, -sin ry)), half, fwd, aft }.
//   opts: { pave: [{ id, poly: [[x, z]...] world, yaw: world, stands }], solid, ground, wet, pattern, taxiHalf, max }
const FLEET_SPOT = { margin: 3.0, taxiHalf: 5.5, gap: 1.5, rwyClr: 25, rwyNarrow: 8, waterClr: 40, across: 110, standR: 150, endIn: 30, rowGap: 4, rows: 2, flatTol: 0.6, max: 12, step: 0.25,
                     apronR: [22, 34, 46, 58, 70], apronStep: 15 };
// (ARCHETYPES RETIRED, 24 Dec: HELD at the archetype table's envelope as it stood - the Twin busher's half-span 8.0 and
//  tail 7.1, the Caravan's nose 2.1 - a constant, so no tie-down spot moves; GATE TAXICLEAR holds every default-list card
//  inside it)
const FLEET_SPOT_FOOT = { half: 8.0, fwd: 2.1, aft: 7.1 };
// the signed plan distance from (x, z) to a spot's box (negative inside) - gpParkedDist's frame
function fleetSpotDist(sp, x, z) {
  const c = CORE_MATH.cos(sp.ry), s = CORE_MATH.sin(sp.ry), dx = x - sp.x, dz = z - sp.z;
  const ox = dx * c - dz * s, oz = dx * s + dz * c;
  const ex = Math.max(-sp.aft - ox, ox - sp.fwd, 0), ez = Math.max(Math.abs(oz) - sp.half, 0);
  if (ex || ez) return Math.hypot(ex, ez);
  return -Math.min(sp.fwd - ox, ox + sp.aft, sp.half - Math.abs(oz));
}
// a box's outline every `step` m (and its inside every 2 m: a small thing wholly inside is still found), world (x, z)
function fleetSpotPts(sp, step, inner) {
  const c = CORE_MATH.cos(sp.ry), s = CORE_MATH.sin(sp.ry), out = [];
  const at = (u, v) => out.push([sp.x + u * c + v * s, sp.z - u * s + v * c]);   // nose u (along (c, -s)), right v
  const C = [[sp.fwd, -sp.half], [sp.fwd, sp.half], [-sp.aft, sp.half], [-sp.aft, -sp.half]];
  for (let k = 0; k < 4; k++) {
    const A = C[k], B = C[(k + 1) % 4], n = Math.max(1, Math.ceil(Math.hypot(B[0] - A[0], B[1] - A[1]) / (step || 0.25)));
    for (let i = 0; i < n; i++) at(A[0] + (B[0] - A[0]) * i / n, A[1] + (B[1] - A[1]) * i / n);
  }
  if (inner) for (let u = -sp.aft + 1; u < sp.fwd; u += 2) for (let v = -sp.half + 1; v < sp.half; v += 2) at(u, v);
  return out;
}
// THE FIELD: the strip's zone (along its length, out to `across` past the paved edge; on water the lane's rectangle),
// the site's stand and its apron (within standR of the stand), and the stand polygons the record paints near it
function fleetField(aero, site, pave) {
  const R = siteRunway(aero), water = !!aero.water;
  const st = site && site.stand ? site.stand : null;
  const inPoly = (poly, x, z) => { let ins = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) ins = !ins; } return ins; };
  const base = (x, z) => {
    const dx = x - R.cx, dz = z - R.cz, a = dx * R.dx + dz * R.dz, c = dx * R.nx + dz * R.nz;
    if (Math.abs(a) <= R.len / 2 && Math.abs(c) <= R.wid / 2 + (water ? 0 : FLEET_SPOT.across)) return true;
    if (st && Math.hypot(x - st.x, z - st.z) <= FLEET_SPOT.standR) return true;
    if (site && site.apron && x >= site.apron.x0 && x <= site.apron.x1 && z >= site.apron.z0 && z <= site.apron.z1) return true;
    return false;
  };
  // a stand polygon belongs to this field when its centre does
  const polys = (pave || []).filter(p => p && p.poly && (p.stands || p.parking) && base(...fleetPolyCentre(p.poly)));   // (PARKING-AREA: an area the fleet fills, as a painted stand row)
  const f = (x, z) => base(x, z) || polys.some(p => inPoly(p.poly, x, z));
  f.polys = polys;
  return f;
}
const fleetInPoly = (poly, x, z) => { let ins = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) ins = !ins; } return ins; };
const fleetPolyCentre = poly => { let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (const q of poly) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); } return [(x0 + x1) / 2, (z0 + z1) / 2]; };
function fleetSpots(aero, site, opts) {
  // G2300 (STAGES, contract v1.33): a field whose stage says `ties: false` has no tie-down spots yet (East Point before
  // the survey's first stage) - the sandbox's fields never say it
  if (aero && aero.ties === false) return { spots: [], why: { stage: 1 }, foot: (opts && opts.foot) || FLEET_SPOT_FOOT, ref: { x: aero.x, z: aero.z } };
  const o = opts || {}, F = FLEET_SPOT, R = siteRunway(aero), water = !!aero.water;
  const env = o.foot || FLEET_SPOT_FOOT, margin = F.margin, need = (o.taxiHalf || F.taxiHalf) + margin;
  const solid = typeof o.solid === 'function' ? o.solid : null;
  const P = o.pattern || sitePattern(aero, site || null, { half: o.taxiHalf || F.taxiHalf });
  // the routes, as THE PILOT samples them
  const routes = [];
  if (P && P.routes && typeof patternPath === 'function')
    for (const k of ['out', 'back']) for (const T of [0, 1]) { const ids = P.routes[k] && P.routes[k][T]; if (ids && ids.length >= 2) for (const q of patternPath(P, ids, 1.0).pts) routes.push(q); }
  const stNode = P && P.nodes ? P.nodes.find(n => n.kind === 'stand') : null;
  const ref = (site && site.stand) || stNode || { x: R.cx, z: R.cz };
  const field = fleetField(aero, site, o.pave);
  // the site's hangar (the garage's shed), as the circle round its box: whatever way it is turned
  const hang = site && site.hangar && site.hangar.HW ? site.hangar : null;
  const hangarD = (x, z) => (hang ? Math.hypot(x - hang.x, z - hang.z) - Math.hypot(hang.HW, hang.HD) : Infinity);
  // G3097 (the Cabin Strip, L19b): THE SITE'S PLOTS - a building's place (the shed you may buy there) keeps the spots `gap` off
  // its footprint (the offer's widest shell, GATE TAXICLEAR 12's box); a plot without an offer is not held
  const plotBoxes = [];
  if (site && Array.isArray(site.plots) && typeof BASE_OFFERS !== 'undefined' && BASE_OFFERS[aero.id] && typeof SHELLS !== 'undefined')
    for (const p of site.plots) {
      const P = !p.main && BASE_OFFERS[aero.id].plots[p.id]; if (!P) continue;
      let HW = 0, HD = 0; for (const sh of P.shells) { const d = (P.dims && P.dims[sh]) || (SHELLS[sh] && SHELLS[sh].dims); if (d) { HW = Math.max(HW, d.HW); HD = Math.max(HD, d.HD); } }
      if (HW > 0 && HD > 0) plotBoxes.push({ x: p.x, z: p.z, c: CORE_MATH.cos(p.hdg || 0), s: CORE_MATH.sin(p.hdg || 0), HW, HD });
    }
  const plotD = (x, z) => { let m = Infinity; for (const b of plotBoxes) { const dx = x - b.x, dz = z - b.z, u = dx * b.c + dz * b.s, v = -dx * b.s + dz * b.c;
    m = Math.min(m, Math.hypot(Math.max(Math.abs(u) - b.HD, 0), Math.max(Math.abs(v) - b.HW, 0))); } return m; };
  const why = { field: 0, runway: 0, solid: 0, route: 0, flat: 0, water: 0, overlap: 0, plot: 0 };
  const no = (sp, w, d) => { why[w]++; if (o.trace) o.trace.push({ id: sp.id, why: w, d: d === undefined ? null : +(+d).toFixed(2) }); return false; };
  // the runway's keep-out: a paved runway's strip (rwyClr past its edge); a narrow strip's own edge + rwyNarrow (an 11 m span
  // rolling on its centreline clears a spot there by its half-span and more); on water, off the lane's centreline
  const keep = water ? F.waterClr : R.wid / 2 + (R.wid >= 30 ? F.rwyClr : F.rwyNarrow);
  const ok = [];
  const test = sp => {
    const C = fleetSpotPts(Object.assign({}, sp, {}), 1e9);      // the four corners
    if (!C.every(q => field(q[0], q[1]))) return no(sp, 'field');
    const cs = C.map(q => (q[0] - R.cx) * R.nx + (q[1] - R.cz) * R.nz), as = C.map(q => (q[0] - R.cx) * R.dx + (q[1] - R.cz) * R.dz);
    const along = as.some(a => Math.abs(a) <= R.len / 2 + margin);
    if (along && !(cs.every(c => c >= keep) || cs.every(c => c <= -keep))) return no(sp, 'runway');
    if (o.wet) { const w = C.map(q => !!o.wet(q[0], q[1])); if (water ? !w.every(Boolean) : w.some(Boolean)) return no(sp, 'water'); }
    // (map rev 40, 14 Dec: the box's corners alone missed a bump INSIDE it - Cabin Lake Meadow's apron:22:180, its corners 0.54 m apart on
    //  the altiport's bumpy grass, a Cub's footprint inside it 0.81 m: GATE TAXICLEAR 10 tests every archetype footprint that fits the spot,
    //  its corners and the mount - so does the cook now, the same points, and a spot it stands is flat for every one of them)
    if (o.ground && !water) { const P = C.concat([[sp.x, sp.z]]);
      for (const ft of Object.values(FLEET_SPOT_FEET).concat([GP_PARKED_DEFAULT])) if (ft[0] <= sp.half + 1e-9 && ft[1] <= sp.fwd + 1e-9 && ft[2] <= sp.aft + 1e-9)
        for (const q of fleetSpotPts({ x: sp.x, z: sp.z, ry: sp.ry, half: ft[0], fwd: ft[1], aft: ft[2] }, 1e9)) P.push(q);
      const h = P.map(q => o.ground(q[0], q[1])); const d = Math.max(...h) - Math.min(...h); if (d > F.flatTol) return no(sp, 'flat', d); }
    const pts = fleetSpotPts(sp, F.step, true);
    for (const q of pts) { const d = Math.min(hangarD(q[0], q[1]), solid ? solid(q[0], q[1], margin + 1) : Infinity); if (d < margin) return no(sp, 'solid', d); }
    if (plotBoxes.length) for (const q of pts) { const d = plotD(q[0], q[1]); if (d < F.gap + 0.05) return no(sp, 'plot', d); }
    const rr = Math.max(sp.half, sp.fwd, sp.aft) + need + 2;
    for (const q of routes) if (Math.abs(q.x - sp.x) < rr && Math.abs(q.z - sp.z) < rr) { const d = fleetSpotDist(sp, q.x, q.z); if (d < need) return no(sp, 'route', d); }
    for (const b of ok) {
      if (Math.hypot(b.x - sp.x, b.z - sp.z) > Math.hypot(b.half, Math.max(b.fwd, b.aft)) + Math.hypot(sp.half, Math.max(sp.fwd, sp.aft)) + F.gap) continue;
      if (fleetSpotPts(sp, 0.5).some(q => fleetSpotDist(b, q[0], q[1]) < F.gap) || fleetSpotPts(b, 0.5).some(q => fleetSpotDist(sp, q[0], q[1]) < F.gap)) return no(sp, 'overlap');
    }
    return true;
  };
  const r3 = v => +v.toFixed(3);
  const max = o.max || F.max;
  // 1 THE PAINTED STANDS of this field, in their order: the nose at the stop, the box the envelope's (a stand whose
  // neighbour is taken - by a spot before it, or by a thing the record parks there - is refused by the rules above)
  const near = field.polys.slice().sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  // 0 THE PARKING AREAS (PARKING-AREA, the user 13 Nov: "parking = an area, a polygon or a circle, sized in the editor; the
  // parked planes fill it"): a grid over the area in its own lanes' frame (its yaw), the nose along the lanes, across them
  // a span and a gap apart, the rows a length and a row gap apart; tried nearest the field's stand first, each through the
  // rules above (inside the area by its four corners, flat, clear, off the runway and the routes, no overlap)
  for (const p of near) {
    if (!p.parking) continue;
    const pk = p.parking, ctr = fleetPolyCentre(p.poly), c = CORE_MATH.cos(p.yaw || 0), s = CORE_MATH.sin(p.yaw || 0);
    const pitchV = 2 * env.half + (+pk.gap > 0 ? +pk.gap : F.gap), pitchU = env.fwd + env.aft + (+pk.rowGap > 0 ? +pk.rowGap : F.rowGap);
    let u0 = Infinity, u1 = -Infinity, w0 = Infinity, w1 = -Infinity;
    for (const q of p.poly) { const dx = q[0] - ctr[0], dz = q[1] - ctr[1], u = dx * c + dz * s, w = -dx * s + dz * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); w0 = Math.min(w0, w); w1 = Math.max(w1, w); }
    const cand = [];
    // the grid centred in the area, 0.25 m in from its edges (a corner ON an edge is neither in nor out); a circle clips it
    const nU = Math.max(0, Math.floor((u1 - u0 - env.fwd - env.aft - 0.5) / pitchU) + 1), nW = Math.max(0, Math.floor((w1 - w0 - 2 * env.half - 0.5) / pitchV) + 1);
    const uMid = (u0 + u1) / 2 - (env.fwd - env.aft) / 2, wMid = (w0 + w1) / 2;
    for (let i = 0; i < nU; i++) for (let j = 0; j < nW; j++) {
      const u = uMid + (i - (nU - 1) / 2) * pitchU, w = wMid + (j - (nW - 1) / 2) * pitchV;
      const x = ctr[0] + u * c - w * s, z = ctr[1] + u * s + w * c;
      const sp = { id: 'park:' + p.id + ':' + cand.length, kind: 'park', x: r3(x), z: r3(z), ry: r3(-(p.yaw || 0)), half: env.half, fwd: env.fwd, aft: env.aft, _d: Math.hypot(x - ref.x, z - ref.z) };
      // inside ITS area by all four corners (the field's own test is looser: anything near the stand is the field)
      if (fleetSpotPts(sp, 1e9).every(q => fleetInPoly(p.poly, q[0], q[1]))) cand.push(sp); else why.field++;
    }
    cand.sort((a, b) => a._d - b._d || (a.id < b.id ? -1 : 1));
    const cap = Math.min(max, ok.length + (+pk.max > 0 ? +pk.max | 0 : max));
    for (const sp of cand) { if (ok.length >= cap) break; delete sp._d; if (test(sp)) ok.push(sp); }
  }
  for (const p of near) {
    if (!p.stands) continue;
    const so = p.stands, n = Math.max(1, Math.min(24, (so.n | 0) || 6)), pitch = +so.pitch > 0 ? +so.pitch : 11, lead = +so.lead > 0 ? +so.lead : 9;
    const v0 = -(n - 1) * pitch / 2 + (+so.vOff || 0), uStop = (so.u0 === undefined ? -lead / 2 : +so.u0) + lead, ctr = fleetPolyCentre(p.poly);
    const c = CORE_MATH.cos(p.yaw || 0), s = CORE_MATH.sin(p.yaw || 0);
    for (let i = 0; i < n && ok.length < max; i++) {
      const v = v0 + i * pitch, u = uStop - env.fwd;
      const sp = { id: 'stand:' + p.id + ':' + i, kind: 'stand', x: r3(ctr[0] + u * c - v * s), z: r3(ctr[1] + u * s + v * c), ry: r3(-(p.yaw || 0)), half: env.half, fwd: env.fwd, aft: env.aft };
      if (test(sp)) ok.push(sp);
    }
  }
  // 2 THE APRON round the site's stand (where the player rolls out): rings of spots, the nose toward the stand, nearest
  // first, then by bearing from the runway's heading
  const st0 = (site && site.stand) || stNode;
  if (st0 && !water) {
    const cand = [];
    for (const rad of F.apronR) for (let b = 0; b < 360; b += F.apronStep) {
      const th = R.hdg + b * Math.PI / 180, x = st0.x + CORE_MATH.cos(th) * rad, z = st0.z + CORE_MATH.sin(th) * rad;
      const hx = st0.x - x, hz = st0.z - z;                                          // the nose toward the stand
      cand.push({ id: 'apron:' + rad + ':' + b, kind: 'apron', x: r3(x), z: r3(z), ry: r3(Math.atan2(-hz, hx)), half: env.half, fwd: env.fwd, aft: env.aft });
    }
    for (const sp of cand) { if (ok.length >= max) break; if (test(sp)) ok.push(sp); }
  }
  // 3 THE ROWS along the runway: both sides (the stand's first), rows outward, along the strip
  const sgRef = (ref.x - R.cx) * R.nx + (ref.z - R.cz) * R.nz >= 0 ? 1 : -1;
  const ring = [];
  const pitchA = 2 * env.half + F.gap;
  for (const sg of [sgRef, -sgRef]) for (let row = 0; row < F.rows; row++) {
    const d = keep + env.fwd + 0.5 + row * (env.fwd + env.aft + F.rowGap + 2 * margin);
    const nAlong = Math.floor((R.len - 2 * F.endIn) / pitchA);
    for (let j = 0; j <= nAlong; j++) {
      const a = -R.len / 2 + F.endIn + env.half + j * pitchA;
      if (a > R.len / 2 - F.endIn - env.half) break;
      const x = R.cx + R.dx * a + R.nx * d * sg, z = R.cz + R.dz * a + R.nz * d * sg;
      const hx = -R.nx * sg, hz = -R.nz * sg;                  // the nose toward the runway
      ring.push({ id: 'ring:' + (sg > 0 ? 'L' : 'R') + row + ':' + j, kind: 'ring', x: r3(x), z: r3(z), ry: r3(Math.atan2(-hz, hx)), half: env.half, fwd: env.fwd, aft: env.aft,
                  _d: Math.hypot(x - ref.x, z - ref.z) + (sg === sgRef ? 0 : 1e5) + row * 1e4 });
    }
  }
  ring.sort((p, q) => p._d - q._d || (p.id < q.id ? -1 : 1));
  for (const sp of ring) { if (ok.length >= max) break; delete sp._d; if (test(sp)) ok.push(sp); }
  return { spots: ok, why, foot: env, ref: { x: r3(ref.x), z: r3(ref.z) } };
}
