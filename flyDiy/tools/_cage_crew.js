// CAGE CREW — the cockpit occupancy layer (G17; born on the _cage5 bench,
// now one layer of _cage8.html and the game's editor).
//
// Seats (since SEATS, 2026-11-02, every one is tools/_seat_gen.js's: the seat
// library, its presets and levels of detail; buildSeat below is the door),
// procedural CONTROLS (pedals, stick/yoke/side-stick, throttle
// as wall lever / dash push-pull / console quadrant, optional centre
// console) and the OCCUPANTS: a 19-joint skeleton with analytic two-bone
// IK, built to each character's own proportions and dressed by it
// (_cage_char.js), auto-laced to the controls: hands and feet find the grips
// from the CONTROL POSITIONS, so moving a slider re-poses the body.
// Percentile stature. THE PILOT IS THE RACER (ch20, G3700: the user, 25 Oct,
// "it will always be them by default").
//
// UNITS: the cage template is treated as METRES (cabin halfW 0.554 →
// 1.11 m side-by-side cabin; keel→roof ≈ 1.9 m — both plausible). The
// pilot is the calibration instrument: if the racer doesn't fit, the
// AEROPLANE is the thing to resize.
//
// Wiring: this file loads AFTER _cage_gen.js and BEFORE _cage_ui.js.
// It attaches window.CAGE_PAGE.post, which _cage_ui.js calls at the end
// of every build() with { scene, spec, P, stat }. Everything here is a
// disjoint THREE layer — the cage mesh, gates and OBJ export never see
// it. Crew params live in P like any cage param (sliders, presets, save
// and JSON export all work unchanged).
'use strict';
(() => {
const PAGE = window.CAGE_PAGE || (window.CAGE_PAGE = {});
const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ---- materials ------------------------------------------------------------
// Lambert is the fallback and was the whole story until G70. AEROSKIN now
// dresses the cabin from `AERO_HARD.crew`: the seat pans and their piping are
// leather, the lap belts are nylon webbing, the seat frames are 4130 tube and
// the knobs and joints are moulded plastic. It is the interior half of G70,
// and it matters more than its area suggests — the cabin is the ONE part of
// this aeroplane the camera goes inside.
//
// M IS A LIVE LOOKUP, not a table of objects, because the material view is a
// switch: `M.cushion` has to answer differently after it is thrown, and there
// are 45 call sites that must not each learn about it. The Lambert set stays
// underneath as MFALL and is what a bench with no AEROSKIN loaded still gets.
const lam = c => new THREE.MeshLambertMaterial({ userData: { progOwner: 'aircraft / cockpit seats and controls / plain fallback' }, color: c });
const MFALL = {
  dark:    lam(0x363b42),
  cushion: lam(0x7a4f33),
  pipe:    lam(0xd8cdb6),
  frame:   lam(0x6f7a86),
  belt:    lam(0x5a5d4c),
  metal:   lam(0x9aa4af),
  ctrl:    lam(0x262b33),
  knob:    lam(0x14171b),
  console: lam(0x2b3038),
  shellC:  lam(0x2f333a),      // moulded composite
  trim:    lam(0x8d949c),
  // THE PANEL (G94). An instrument is three things you can name from two
  // metres: the bezel it is clamped in, the dark face, and the needle.
  bezel:   lam(0x2a2d33),
  dial:    lam(0x0e1013),
  needle:  lam(0xe8e4d8),
  board:   lam(0x9a7b4e),      // floorboards
  // THE CONTROLS' OWN FINISHES (the panel arc, session 4e, the user: "proper
  // material, proper fitments and functions, proper mechanical detail"): a
  // moulded rubber grip and a bellows boot, plated fittings, cast-alloy
  // brackets, leather round a yoke's horns, a red push-to-talk
  grip:    lam(0x1c1e21),
  boot:    lam(0x202225),
  plated:  lam(0xdfe5ec),
  cast:    lam(0x8e949a),
  hide:    lam(0x3a2a1f),
  ptt:     lam(0xc0302a),
  brk:     lam(0x2f6fd0),      // AIRBRAKES: the sailplane's blue handle
  tow:     lam(0xe2b41c),      // WS-496: the tow release's yellow knob
  ball:    lam(0x1c1e22),      // a throttle's ball
  tread:   lam(0x202227),      // a pedal's rubber
  plateAl: lam(0xd0d4d8),      // a pedal's plate: the dash's own metal
  seatAlu: lam(0xb6bcc3),      // the seats' tube frame (G332: alloy, not 4130)
};
// FrontSide, matching the Lambert it replaces. A getter per name, so every
// `M.cushion` in the file below is now a question rather than a constant and
// not one of them had to change.
const M = {};
for (const nm of Object.keys(MFALL)) {
  Object.defineProperty(M, nm, { enumerable: true, get() {
    const A = (typeof window !== 'undefined' && window.AEROSKIN) || null;
    // THE SEATS ARE THE BUILDER'S (phase D): cushion and piping are one
    // livery section — leather by default, each keeping its own legacy
    // shade until a pick unifies them — asked here in the getter so not
    // one of the 45 call sites has to know.
    if ((nm === 'cushion' || nm === 'pipe') &&
        typeof window !== 'undefined' && window.CAGE_SECMAT) {
      const ms = window.CAGE_SECMAT('seatTrim',
        { surf: 0, fieldM: 1, side: THREE.FrontSide,
          tint0: MFALL[nm].color.getHex() });
      if (ms) return ms;
    }
    if (!A || !A.aeroHardMat) return MFALL[nm];
    return A.aeroHardMat(THREE, 'crew', nm, MFALL[nm].color.getHex(),
                         { side: THREE.FrontSide }) || MFALL[nm];
  } });
}

// ---- small builders -------------------------------------------------------
function tube(parent, mat, a, b, r, open) {
  const d = V3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = d.length();
  if (len < 1e-6) return null;
  const g = new THREE.CylinderGeometry(r, r, len, 8, 1, !!open);
  const m = new THREE.Mesh(g, mat);
  m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize());
  parent.add(m);
  return m;
}
function boxAt(parent, mat, c, s, rx) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(s[0], s[1], s[2]), mat);
  m.position.set(c[0], c[1], c[2]);
  if (rx) m.rotation.x = rx;
  parent.add(m);
  return m;
}
function ballAt(parent, mat, c, r) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), mat);
  m.position.set(c[0], c[1], c[2]);
  parent.add(m);
  return m;
}
// indexed quad bag for the sheet geometry (cushions, belts)
function Bag(mat) {
  const pos = [], idx = [];
  return {
    v: (x, y, z) => { pos.push(x, y, z); return pos.length / 3 - 1; },
    quad: (a, b, c, d) => { idx.push(a, b, c, a, c, d); },
    tri: (a, b, c) => { idx.push(a, b, c); },
    mesh: parent => {
      if (!idx.length) return null;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position',
        new THREE.BufferAttribute(new Float32Array(pos), 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat);
      m.material.side = THREE.DoubleSide;
      parent.add(m);
      return m;
    },
  };
}

// ---- the vector kit the controls use (the seats' welded-run tubing moved to tools/_seat_gen.js with them)
const _len3 = a => Math.hypot(a[0], a[1], a[2]);
const _nrm3 = a => { const l = _len3(a) || 1; return [a[0]/l, a[1]/l, a[2]/l]; };
const _off3 = (p, d, k) => [p[0] + d[0]*k, p[1] + d[1]*k, p[2] + d[2]*k];

// ---- THE SEATS ------------------------------------------------------------
// EVERY SEAT IS THE SEAT LIBRARY'S (SEATS, 2026-11-02): tools/_seat_gen.js draws them all - the tube & sling (0),
// the carbon bucket (1) and the vintage airliner (2) replaced the tube frame, the moulded shell and the airliner seat
// that were drawn here (the user: "replace both ... also replace the airliner existing seat with the dc3 passenger"),
// and 3-14 are its other presets. ONE interface either way: the numbers the controls and the occupant lace to
// (panY, floor, szc, hw, backH, rake), plus the seat's mass for the join (kg).
// SP = this seat's own {h, rake, tilt}: the second seat carries its own set, so a tandem back seat can sit lower or
// more upright than the front.
function seatGeom(A, P, sx, zBack, sbs, SP) {
  const szc = zBack + 0.20;                    // squab centre
  const floor = A.floorAt(szc);                // the DETECTED floor
  const panY = floor + SP.h;
  const rake = SP.rake * D2R;
  const tilt = (SP.tilt || 0) * D2R;           // squab recline, front up
  const hw = Math.min(0.24, sbs ? A.halfW * 0.42 : A.halfW * 0.60);
  const backH = Math.min(0.56, Math.max(0.34, (A.roofY - panY) * 0.5));
  return { szc, floor, panY, rake, tilt, hw, backH, sx };
}

// WS-030: are flaps FITTED - the wing's flap type (or the second plane's) other than 'none' (GEN_FLAPS' order, the
// wing layer's FLAP_KEYS). A page without the table, or a P without the row: fitted, as every build before
function crewFlapsFitted(P) {
  const K = typeof GEN_FLAPS !== 'undefined' ? Object.keys(GEN_FLAPS) : null;
  if (!K || !P || (P.wgFlapType == null && P.w2FlapType == null)) return true;
  const fit = v => v != null && isFinite(+v) && (K[Math.round(+v)] || 'none') !== 'none';
  if (P.wingOn != null && !+P.wingOn) return false;               // no wing, no flaps
  return fit(P.wgFlapType) || (+P.w2On > 0 && fit(P.w2FlapType));
}
if (typeof window !== 'undefined') window.CAGE_FLAPS_FITTED = crewFlapsFitted;
// WS-497: the garage rows' 'when' - a hand-lever brake drawn, the parking brake knob drawn
if (typeof window !== 'undefined') window.CAGE_CREW_HBRAKE = P => { const BK = crewBrake(P || {}); return !!(BK && BK.ctl === 2 && BK.kind !== 'sail'); };
if (typeof window !== 'undefined') window.CAGE_CREW_PARK = P => crewParkKnob(P || {});
// WS-496: which of the options' pull knobs this build carries (the controls rows' 'when'; crewPulls is hoisted)
if (typeof window !== 'undefined') window.CAGE_CREW_PULLS = P => crewPulls(P || {}).map(r => r[0]);
function buildSeat(parent, A, P, sx, zBack, sbs, SP, pl) {
  const g = seatGeom(A, P, sx, zBack, sbs, SP);
  const gSeat = Object.assign({}, g);                            // CABIN-FAR: the seat's own numbers, before the builder reads them
  const SG = typeof window !== 'undefined' ? window.SEAT_GEN : null;
  // THE PASSENGERS' OWN SEAT (the user: "maybe that should be a flag too, pilot and passenger seats"): `paxSeatType`
  // dresses every passenger bay's seat; absent or -1 = as the pilots', or the pilots' preset's own cabin seat
  // (`paxType`: the vintage crew seat's cabin is the vintage airliner's)
  const isPax = !!(pl && pl.section && !pl.pilot);
  if (isPax && SG) {
    const own = P.paxSeatType != null ? Math.round(+P.paxSeatType) : -1;
    const pre = SG.PRESET_OF(P.seatType || 0);
    const t = own >= 0 ? own : (pre && pre.paxType != null ? pre.paxType : -1);
    if (t >= 0 && t !== Math.round(P.seatType || 0)) P = ((typeof window !== 'undefined' && window.CAGE_CHAIN && window.CAGE_CHAIN.over) || ((p, o) => Object.assign({}, p, o)))(P, { seatType: t });   // (PERF-SLIDERS: CAGE_CHAIN.over, no copy of every row)
  }
  const r = SG ? SG.build(parent, A, P, g, Object.assign({}, SP, { pax: isPax }), sbs) : null;
  // THE LAP BELTS ARE GONE (2026-09-20, the user, on the 172) and with the seat library no seat carries a belt (the
  // user, 2 Nov: "drop the seat belts for all"); a saved `seatBelt` is read and ignored.
  // CABIN-FAR (WS-299): what built this seat, so the capture can build it once more at the low level (_cage_join.js seatFar)
  if (r) parent.userData.seatArgs = { A, P, g: gSeat, SP: Object.assign({}, SP, { pax: isPax }), sbs };
  if (r) return { panY: r.panY, floor: r.floor, szc: r.szc, hw: r.hw, backH: r.backH, rake: r.rake, kg: r.kg };
  // no library on the page (a bench that did not load it): the seat's numbers, nothing drawn, no mass
  return { panY: g.panY, floor: g.floor, szc: g.szc, hw: g.hw, backH: g.backH, rake: g.rake, kg: 0 };
}
// THE SEAT LIBRARY'S DOOR: the seat builder, for the seat bench (tools/_seats.html)
if (typeof window !== 'undefined')
  window.CAGE_CREW_SEAT = { buildSeat, seatGeom };

// ---- CONTROLS -------------------------------------------------------------
// each builder returns { obj (an anchor Object3D placed AT the grip,
// oriented as the hand/foot should sit), label }
//
// PLACEMENT (user 2026-08-19, "full 3d adjustment for these pieces"):
// every control is auto-laced to the seat and the cabin, then SHIFTED by
// its own 3-axis offset triple — `stickX/Y/Z`, `thrX/Y/Z`, all metres,
// all defaulting to 0, +x to the pilot's LEFT, +y up, +z toward the
// nose. Offsets rather than absolute stations because each style has a
// different natural home (a wall lever, a dash rod and a console
// quadrant do not share a datum), and this way the default lacing stays
// correct for every style while one slider set adjusts them all. The
// whole assembly rides a Group, so the grip anchor — and therefore the
// occupant's IK — follows automatically.
function ctlShift(g, P, kx, ky, kz) {
  const s = new THREE.Group();
  s.position.set(P[kx] || 0, P[ky] || 0, P[kz] || 0);
  s.userData.poseKeys = [kx, ky, kz];    // WS-554 A: the drag tick sets this group where the row says (_cage_ui.js poseTick)
  g.add(s);
  return s;
}
// WS-497 (the user 22 Dec: "all inside controls have basic options for moving and scaling"): A CONTROL'S OWN MOVE AND
// SIZE, round whatever its builder draws - the offsets (+x the pilot's left, +y up, +z forward) and a size about the
// foot of what it drew (its box's bottom centre), each row ABSENT at its default: at 0 / 1 the builder draws straight
// into the parent, exactly as before (no group, no key). The join takes the moving parts' pivots and vertices off
// matrixWorld, so a moved or sized lever still turns about its own pin in flight
function ctlWrap(parent, P, rows, fn) {
  const v = k => (k && P[k] != null && isFinite(+P[k]) ? +P[k] : null);
  const ox = v(rows.x) || 0, oy = v(rows.y) || 0, oz = v(rows.z) || 0, k0 = v(rows.s);
  const k = k0 != null && k0 > 0 ? k0 : 1;
  if (!ox && !oy && !oz && k === 1) return fn(parent);
  const s = new THREE.Group();
  s.name = 'edCtlFit';
  parent.add(s);
  const r = fn(s);
  if (k !== 1) {
    s.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(s);
    if (!b.isEmpty()) {
      b.applyMatrix4(new THREE.Matrix4().copy(s.matrixWorld).invert());
      const a = [(b.min.x + b.max.x) / 2, b.min.y, (b.min.z + b.max.z) / 2];
      s.scale.setScalar(k);
      s.position.set(a[0] * (1 - k), a[1] * (1 - k), a[2] * (1 - k));
    }
  }
  s.position.x += ox; s.position.y += oy; s.position.z += oz;
  return r;
}
// G240: A CONTROL THAT ANSWERS. The stick, the yoke and the pedals were
// drawn and dead — the one part of the control run at the pilot's end, and
// the only one a player looks straight at. Each moving piece goes into its
// own named sub-group with its PIVOT as the group's origin, so the join can
// publish it as a rigid part and the game can turn it by the same linkage
// that turns the surfaces at the other end of the cable.
//
// THE HAND FOLLOWS THE STICK (live crew, 2026-09-11): a seated occupant's hand
// is posed by IK at BUILD time against the grip where it then is — and the
// grip is a CHILD of the moving group, so in flight the pilot crosses the
// join as a SKELETON (markLive / CAGE_CREW.live), app.js turns the same
// group and re-runs solveGripJob against the grip where it now is. What
// stays baked (the passengers) keeps G210.2's frozen pose.
let CTL_MOVING = [], LIVE_CREW = [];
// WS-493: THE STATIC CONTROLS THE HAND TAKES - a control drawn into the cabin's own bags (no part, no new draw: the hand
// brake lever, WS-241) gets a SPOT, an empty Object3D at its grip in the frame its meshes are in; the join carries each
// spot's point and key, and the flight puts an unseen pick pad there (app.js). { key, obj }
let CTL_SPOTS = [];
function spotAt(parent, key, p) {
  const o = new THREE.Object3D();
  o.position.set(p[0], p[1], p[2]);
  o.name = 'edSpot_' + key;
  parent.add(o);
  CTL_SPOTS.push({ key, obj: o });
  return o;
}
// WS-554 A: each seated occupant's grips, re-solvable where the controls now stand (a pose row's drag tick: the build's own
// solver on the build's own jobs, the dress after it; the fists' and soles' fits wait for the release's build)
let REGRIP = [];
// a throttle lever's full travel (rad, forward from the drawn idle) and a
// push-pull rod's, as a fraction of its length
// (the wall and quadrant levers are DRAWN leaning ~45 deg forward already,
// so 25 deg more is a lever near flat at full — 35 was past it, measured)
const THR_ARC = 25 * D2R, THR_PUSH = 0.45;
// a ball's revolve profile: a sphere of radius R on a stem, sampled fine
// (session 4f, the user: "it should really look like a ball")
const ballProf = (R, neck) => {
  const o = [[neck, -0.004], [neck, R * 0.15]];
  for (let i = 1; i <= 18; i++) { const a = -Math.PI / 2 + Math.PI * (0.15 + 0.85 * i / 18); o.push([R * Math.cos(a) * (i === 18 ? 0 : 1), R + R * Math.sin(a)]); }
  return o;
};
function movingAt(parent, name, pivot, axis, drive, sgn, k, x2) {
  // TWO SEATS MEAN TWO STICKS, so the name carries an index when it has to.
  // The join matches parts BY NAME, and a duplicate would put both sticks on
  // one part record and leave the second unable to move.
  let nm = name, i = 1;
  while (CTL_MOVING.some(m => m.name === nm)) nm = name + '#' + (++i);
  const g = new THREE.Group();
  g.position.set(pivot[0], pivot[1], pivot[2]);
  g.name = nm;
  parent.add(g);
  CTL_MOVING.push(Object.assign({ name: nm, pivot, axis, drive, sgn, k }, x2 || {}));
  return g;
}
// ...and a point in the parent's frame, seen from inside a moving group
const inG = (g, p) => [p[0] - g.position.x, p[1] - g.position.y,
                       p[2] - g.position.z];

function anchorAt(parent, p, rx, ry) {
  const o = new THREE.Object3D();
  o.position.set(p[0], p[1], p[2]);
  if (rx) o.rotation.x = rx;
  if (ry) o.rotation.y = ry;
  parent.add(o);
  return o;
}
// A GRIP, not a pose (user 2026-08-19: "the orientation of the hands is
// quite wrong"). A hand closed round a grip does not point ALONG it —
// the palm width lies along the grip and the fingers curl AROUND it,
// away from the arm. So a grip anchor records only the grip's own AXIS,
// and the hand's basis is solved at IK time from that axis and the
// direction the arm arrives from: hand +x (its width) along the grip,
// hand -y (its length, wrist->fingertips) wrapping away from the
// shoulder. `fixed` anchors (the feet) keep the orientation as authored.
// `r` (G3700 HANDS): the grip's own radius where the hand closes - a control
// that declares it gets the fingers curled to that radius and the hollow of
// the hand (not the middle phalanges) put on the anchor, which is then the
// AXIS the hand wraps (fitFists)
function gripAt(parent, p, axis, r) {
  const o = anchorAt(parent, p);
  o.userData.grip = new THREE.Vector3(axis[0], axis[1], axis[2]).normalize();
  if (r) o.userData.gripR = r;
  return o;
}
const _gx = new THREE.Vector3(), _gy = new THREE.Vector3(),
      _gz = new THREE.Vector3(), _gm = new THREE.Matrix4(),
      _gv = new THREE.Vector3(), _gq = new THREE.Quaternion();
function gripQuat(anchor, from, out) {
  // axis in world (the control groups only translate, but be exact)
  _gx.copy(anchor.userData.grip)
     .applyQuaternion(anchor.getWorldQuaternion(_qw)).normalize();
  anchor.getWorldPosition(_v3);
  _gy.copy(_v3).sub(from);                       // arm -> grip
  _gy.addScaledVector(_gx, -_gy.dot(_gx));       // across the grip only
  if (_gy.lengthSq() < 1e-8) _gy.set(0, 0, 1).addScaledVector(_gx, -_gx.z);
  _gy.normalize().negate();                      // hand runs along -y
  _gz.crossVectors(_gx, _gy).normalize();
  _gm.makeBasis(_gx, _gy, _gz);
  return out.setFromRotationMatrix(_gm);
}
function buildStickCenter(g0, A, P, sx, seat) {
  const g = ctlShift(g0, P, 'stickX', 'stickY', 'stickZ');
  const zPiv = (seat ? seat.szc + 0.26 : A.zBack + 0.46);
  const y0 = A.floorAt(zPiv) + 0.03;
  const rk = 8 * D2R, L = P.stickLen != null ? P.stickLen : 0.44;
  // THE CRANK (session 4f, the user: "a double bend, so the handle can sit
  // closer to the pilot, while the base can sit farther"): the shaft rises
  // from the base, bends AFT by `stickCrank` between a third and a half of
  // its height, and rises again to the grip — the grip lands `stickCrank`
  // nearer the seat than the base's line
  const crank = P.stickCrank != null ? +P.stickCrank : 0;
  const top = [sx, y0 + L * Math.cos(rk), zPiv - L * Math.sin(rk) - crank];
  // THE FLOOR FITTING (session 4e): a cast bracket bolted to the floor — a
  // base plate and two lugs standing either side of the stick — and the
  // lateral pivot pin through them with its head and nut showing. It stays;
  // what moves is the fork on the pin and everything above it.
  {
    const K = window.GEAR_KIT;
    if (K) {
      const base = K.Bag(), pin = K.Bag();
      K.sweep(base, [[sx, y0 - 0.032, zPiv], [sx, y0 - 0.024, zPiv]],
        () => [[-0.062, -0.052], [0.062, -0.052], [0.068, -0.046], [0.068, 0.046], [0.062, 0.052], [-0.062, 0.052], [-0.068, 0.046], [-0.068, -0.046]], true, [0, 0, 1]);
      for (const sd of [-1, 1])
        K.lug(base, [sx + sd * 0.030, y0, zPiv], [1, 0, 0], [0, 1, 0], 0.016, 0.008, 0.032);
      for (const [dx, dz] of [[-0.05, -0.036], [0.05, -0.036], [-0.05, 0.036], [0.05, 0.036]])
        K.bolt(pin, [sx + dx, y0 - 0.024, zPiv + dz], [0, 1, 0], 0.0036, 0.004);
      K.bolt(pin, [sx + 0.036, y0, zPiv], [1, 0, 0], 0.005, 0.006);          // the pin's head
      K.revolve(pin, [sx - 0.036, y0, zPiv], [-1, 0, 0], [[0.0055, 0], [0.0055, 0.005], [0, 0.005]], 6, false);   // its nut
      base.mesh(g, M.cast); pin.mesh(g, M.plated);
    } else ballAt(g, M.dark, [sx, y0, zPiv], 0.030);
  }
  // G240: EVERYTHING ABOVE THE BALL MOVES, and it moves in TWO AXES at once:
  // pitch about the lateral one (stick aft = nose up) and roll about the
  // fore-aft one. ONE part, two drives — not two nested groups, because the
  // join bakes each part into its own flat rebased mesh and a nested pair
  // would leave the outer one with no geometry and no motion. The
  // ruddervator's `drive2` is the same idea, one file over.
  const gP = movingAt(g, 'edCtl_stick', [sx, y0, zPiv],
                      [1, 0, 0], 'de', -0.34, 1,
                      { axis2: [0, 0, 1], drive2: 'da', sgn2: -0.32, k2: 1 });
  const T = inG(gP, top);
  const up = [0, Math.cos(rk), -Math.sin(rk)];          // along the shaft, up
  const K2 = window.GEAR_KIT;
  if (K2) {
    // the fork on the pin (cast), the shaft (steel tube, 22 mm), the rubber
    // bellows over the root, and a moulded grip: finger grooves, a domed
    // head, a red push-to-talk under the thumb
    const fork = K2.Bag(), shaft = K2.Bag(), boot = K2.Bag(), gripB = K2.Bag(), ptt = K2.Bag();
    K2.revolve(fork, [0, 0, 0], [1, 0, 0], [[0.012, -0.024], [0.016, -0.020], [0.016, 0.020], [0.012, 0.024], [0, 0.024]], 14, true);
    K2.revolve(fork, [0, 0.008, 0], up, [[0.020, 0], [0.020, 0.030], [0.014, 0.036], [0, 0.036]], 16, false);
    if (crank > 0.001) {
      // the cranked shaft: a swept tube through two rounded bends
      const pth = [], hA = L * 0.34, hB = L * 0.50;
      const at = (h, z) => [up[0] * h, up[1] * h, up[2] * h + z];
      const pts = [at(0.030, 0), at(hA, 0), at(hB, -crank), at(L - 0.08, -crank)];
      for (const q of K2.bez(pts[0], pts[1], [(pts[1][0] + pts[2][0]) / 2, (pts[1][1] + pts[2][1]) / 2, (pts[1][2] + pts[2][2]) / 2], 8)) pth.push(q);
      for (const q of K2.bez([(pts[1][0] + pts[2][0]) / 2, (pts[1][1] + pts[2][1]) / 2, (pts[1][2] + pts[2][2]) / 2], pts[2], pts[3], 8).slice(1)) pth.push(q);
      K2.sweep(shaft, pth, () => K2.secRound(0.011, 20), false);
    } else
      K2.revolve(shaft, [0, 0.030, 0], up, [[0.011, 0], [0.011, L - 0.030 - 0.08]], 20, false);
    {
      const prof = [[0.026, 0.036]];
      for (let i = 0; i < 7; i++) { prof.push([0.019, 0.042 + i * 0.010]); prof.push([0.025, 0.047 + i * 0.010]); }
      prof.push([0.017, 0.112], [0.012, 0.114]);
      K2.revolve(boot, [0, 0, 0], up, prof, 24, false);
    }
    const g0 = L - 0.10;                                  // the grip's foot along the shaft
    K2.revolve(gripB, [0, 0, -crank], up,
      [[0.011, g0], [0.016, g0 + 0.004], [0.020, g0 + 0.010], [0.019, g0 + 0.020], [0.0215, g0 + 0.028], [0.019, g0 + 0.036], [0.0215, g0 + 0.044],
       [0.019, g0 + 0.052], [0.0215, g0 + 0.060], [0.019, g0 + 0.068], [0.021, g0 + 0.080], [0.023, g0 + 0.092], [0.020, g0 + 0.104], [0.012, g0 + 0.110], [0, g0 + 0.112]], 28, false);
    // the button: a small red dome on the grip's head, forward
    const bp = [0, 0, -crank]; const hp = _off3(bp, up, g0 + 0.100);
    K2.revolve(ptt, [hp[0], hp[1], hp[2] - 0.020], [0, 0, -1], [[0.0045, 0], [0.0045, 0.003], [0.0030, 0.0045], [0, 0.005]], 14, false);
    fork.mesh(gP, M.cast); shaft.mesh(gP, M.frame); boot.mesh(gP, M.boot); gripB.mesh(gP, M.grip); ptt.mesh(gP, M.ptt);
  } else {
    tube(gP, M.metal, [T[0], T[1] - L * Math.cos(rk), T[2] + L * Math.sin(rk)], T, 0.014);
    tube(gP, M.knob, [T[0], T[1] - 0.005, T[2]], [T[0], T[1] + 0.075, T[2] + 0.012], 0.020);
    ballAt(gP, M.knob, [T[0], T[1] + 0.085, T[2] + 0.014], 0.023);
  }
  // THE HAND IS ON THE GRIP (G279, the user: "it does not hold the stick
  // right anymore"): session 4e's moulded grip runs from L - 0.10 to
  // L + 0.012 along the shaft, and the anchor had stayed where the old
  // knob was — 35 mm ABOVE the shaft's top, so the palm closed on air over
  // the head. The fist closes round the grip's MIDDLE (fitFists puts the
  // hollow of the fingers on this point), the head and its button above
  // it under the thumb; the axis IS the shaft.
  const gc = K2 ? [T[0] - up[0] * 0.046, T[1] - up[1] * 0.046, T[2] - up[2] * 0.046]
                : [T[0], T[1] + 0.035, T[2] + 0.006];
  return { obj: gripAt(gP, gc, up, 0.020), label: 'stick' };
}
// the yoke's forward-most metal: the hub's face at +0.052 from its origin
// (the horns sweep to +0.036 behind it)
const YOKE_FRONT = 0.052;
function buildYoke(g0, A, P, sx) {
  const g = ctlShift(g0, P, 'stickX', 'stickY', 'stickZ');
  // WS-148 (the user, 1 Dec: "yoke position cannot be adjusted in height, the stick height setting lets the base in
  // its original position, move only the handle"): THE YOKE'S HEIGHT. `stick up` moves the wheel off the column's line
  // and the collar stays (G446.2, below); `yokeH` (the row 'yoke height', ABSENT = 0, today's yoke) slides the WHOLE
  // yoke up or down the panel - the collar on the plate at its new height (the plate's depth there, depthAt), the
  // column, the wheel and the grips with it, and the footprint kept out of the panel's layout follows
  const yY = A.waistY - 0.04 + (+P.yokeH || 0);
  // the column: a steel tube through a plated collar on the panel's face,
  // three screws round the collar (session 4e). G442.2 (the playtest: "the
  // yoke renders into the panel"): the collar sits at the PLATE'S OWN DEPTH
  // where the column meets it (A.face.depthAt, the throttle's rule) - at
  // A.zDash it stood inside a plate that is not at zDash there - and the
  // column's footprint is published (A.keepOut, below) so no dial and no
  // switch is placed where the boot is.
  const F = A.face || null;
  const zCol = F && F.depthAt ? F.depthAt(sx, yY) - 0.001 : A.zDash;
  // G446.2 (the user: "the yoke renders within the dash by default - proper
  // spacing relative to the dash face, editable, and the default must not
  // clip"): THE HUB STANDS OFF THE PLATE, not off the seat back. It sat at
  // zBack + 0.54, a station that lands inside the plate on a short cabin;
  // it is `yokeGap` (the row 'yoke off the dash', 0.16 m by default) from
  // the plate to the hub's face now, whatever the cabin. The stick offsets
  // (stickX/Y/Z) still move the wheel; the collar stays ON THE PLATE and the
  // column runs from it to wherever the wheel went, so no offset can pull
  // the boot off the panel.
  const gap = P.yokeGap != null ? Math.max(0.04, +P.yokeGap) : 0.16;
  const zHub = zCol - YOKE_FRONT - gap;
  const off = [P.stickX || 0, P.stickY || 0, P.stickZ || 0];
  {
    const K = window.GEAR_KIT;
    tube(g0, K ? M.frame : M.ctrl, [sx, yY, zCol + 0.05], [sx + off[0], yY + off[1], zHub + off[2]], 0.0125);
    if (K) {
      const col = K.Bag();
      K.revolve(col, [sx, yY, zCol], [0, 0, -1], [[0.034, 0], [0.034, 0.004], [0.022, 0.006], [0.022, 0.026], [0.018, 0.028], [0.0135, 0.028]], 32, false);
      for (let i = 0; i < 3; i++) { const a = i * 2 * Math.PI / 3 + 0.5; K.bolt(col, [sx + Math.cos(a) * 0.028, yY + Math.sin(a) * 0.028, zCol - 0.004], [0, 0, -1], 0.0025, 0.002); }
      const cm = col.mesh(g0, M.plated);
      if (cm) cm.userData.yokeCollar = 1;   // (WS-148: GATE GARAGEBUGS finds the collar by it - a tag, no name: an edCtl_ name would make it a moving part)
    }
  }
  if (Array.isArray(A.keepOut)) A.keepOut.push({ x0: sx - 0.048, x1: sx + 0.048, y0: yY - 0.048, y1: yY + 0.048, what: 'yoke' });
  // G240: A YOKE DOES NOT SWING, IT SLIDES AND SPINS. Pitch is the column
  // running in and out of the panel — a translation, which a rigid part can
  // carry as easily as a rotation once the contract allows one — and roll is
  // the wheel turning about that same column. One part, one axis, one slide.
  const gY = movingAt(g, 'edCtl_yoke', [sx, yY, zHub],
                      [0, 0, 1], 'da', -0.85, 1,
                      { slide: [0, 0, 0.055], slideDrive: 'de', slideSgn: -1 });
  const H = [0, 0, 0];
  const K = window.GEAR_KIT;
  if (K) {
    // the hub: a cast disc with chamfered rims and a plated cap; the horns:
    // one swept tube a side, out of the hub then curving up, painted to the
    // bend and leather-wrapped from there to the rounded end; a push-to-talk
    // on the left horn's thumb side
    const hub = K.Bag(), cap = K.Bag();
    K.revolve(hub, [0, 0, -0.005], [0, 0, 1], [[0, 0], [0.036, 0], [0.044, 0.008], [0.044, 0.044], [0.036, 0.052], [0, 0.052]], 36, false);
    K.revolve(cap, [0, 0, -0.008], [0, 0, 1], [[0, 0], [0.016, 0], [0.018, 0.002], [0.018, 0.004], [0, 0.004]], 24, false);
    hub.mesh(gY, M.cast); cap.mesh(gY, M.plated);
    for (const sd of [-1, 1]) {
      const path = [];
      for (let i = 0; i <= 18; i++) {
        const t = i / 18;
        path.push([sd * (0.030 + 0.125 * Math.sin(t * Math.PI / 2)), 0.004 + 0.100 * t * t, 0.022 + 0.014 * t]);
      }
      const horn = K.Bag(), wrap = K.Bag();
      K.sweep(horn, path.slice(0, 11), () => K.secRound(0.0125, 14), true);
      K.sweep(wrap, path.slice(9), t => K.secRound(t > 0.94 ? 0.0165 * (1 - (t - 0.94) / 0.06) + 0.002 : 0.0165, 14), true);
      horn.mesh(gY, M.trim); wrap.mesh(gY, M.hide);
    }
    const ptt = K.Bag();
    K.revolve(ptt, [0.118, 0.052, 0.022], [0, 0, -1], [[0.0045, 0.008], [0.0045, 0.011], [0.003, 0.0125], [0, 0.013]], 14, false);
    ptt.mesh(gY, M.ptt);
  } else boxAt(gY, M.ctrl, [H[0], H[1], H[2] + 0.02], [0.075, 0.05, 0.05]);
  const grips = {};
  for (const sd of [-1, 1]) {
    if (!K) {
      tube(gY, M.ctrl, [0, 0, 0.02], [sd * 0.105, 0.015, 0.025], 0.013);
      tube(gY, M.knob, [sd * 0.105, 0.015, 0.025], [sd * 0.150, 0.095, 0.035], 0.016);
    }
    // the horn IS the grip axis (out and up from the hub)
    grips[sd] = gripAt(gY, [sd * 0.132, 0.062, 0.030],
                       [sd * 0.045, 0.080, 0.010], 0.016);
  }
  return { objL: grips[1], objR: grips[-1], label: 'yoke' };
}
// CAR-3 (the user, 13 Nov: "let's also model a full wheel, we'll need it. Model something that could work for both the
// van and the roadster"): ctlStick 4 - A CAR'S STEERING WHEEL. The column leaves the dash through the yoke's own plated
// collar (at the plate's depth, its footprint kept out of the panel's layout) and RAKES UP toward the driver at
// steerRake degrees, steerReach metres to the hub; a column shroud over it, a column-shift lever under the wheel on
// the right with its black knob (static). The wheel turns about the column (G240's contract: one part, one axis; the
// roll input steers, ~2.2 rad over the travel): a cast hub dished behind the rim with a black horn button and a plated
// ring, three round spokes (at nine, three and six o'clock), the rim a black bakelite torus steerD across with its
// finger grips. The hands take the rim at a quarter to three (objL / objR, the grip axis the rim's own tangent).
function buildSteerWheel(g0, A, P, sx) {
  const g = ctlShift(g0, P, 'stickX', 'stickY', 'stickZ');
  const yY = A.waistY - 0.04;
  const F = A.face || null;
  const zCol = F && F.depthAt ? F.depthAt(sx, yY) - 0.001 : A.zDash;
  const rake = (P.steerRake != null ? +P.steerRake : 22) * D2R;
  const L = P.steerReach != null ? Math.max(0.08, +P.steerReach) : 0.34;
  const rW = (P.steerD != null ? Math.max(0.2, +P.steerD) : 0.42) / 2;
  const c = [0, Math.sin(rake), -Math.cos(rake)];             // the column, toward the driver and up
  const off = [P.stickX || 0, P.stickY || 0, P.stickZ || 0];
  const H = [sx + c[0] * L + off[0], yY + c[1] * L + off[1], zCol + c[2] * L + off[2]];
  const K = window.GEAR_KIT;
  // the column and its shroud, the collar on the plate
  tube(g0, M.ctrl, [sx, yY, zCol + 0.02], [H[0] - c[0] * 0.06, H[1] - c[1] * 0.06, H[2] - c[2] * 0.06], 0.016);
  tube(g0, M.console, [sx + c[0] * 0.02, yY + c[1] * 0.02, zCol + c[2] * 0.02], [sx + c[0] * L * 0.62, yY + c[1] * L * 0.62, zCol + c[2] * L * 0.62], 0.027);
  if (K) {
    const col = K.Bag();
    K.revolve(col, [sx, yY, zCol], [0, 0, -1], [[0.040, 0], [0.040, 0.004], [0.030, 0.008], [0.030, 0.024], [0.027, 0.026]], 32, false);
    for (let i = 0; i < 3; i++) { const a = i * 2 * Math.PI / 3 + 0.5; K.bolt(col, [sx + Math.cos(a) * 0.034, yY + Math.sin(a) * 0.034, zCol - 0.004], [0, 0, -1], 0.0025, 0.002); }
    col.mesh(g0, M.plated);
  }
  if (Array.isArray(A.keepOut)) A.keepOut.push({ x0: sx - 0.05, x1: sx + 0.05, y0: yY - 0.05, y1: yY + 0.05, what: 'steering column' });
  // the column-shift lever: a stalk from a boss under the wheel, out to the driver's right and down, a black knob
  { const b0 = [H[0] - c[0] * 0.13, H[1] - c[1] * 0.13 - 0.01, H[2] - c[2] * 0.13];
    const b1 = [b0[0] - 0.17, b0[1] - 0.05, b0[2] - 0.03];
    tube(g0, M.plated, b0, b1, 0.0055);
    if (K) { const kb = K.Bag(); K.revolve(kb, b1, [-1, -0.3, -0.18], [[0, -0.004], [0.014, 0], [0.016, 0.014], [0.012, 0.03], [0, 0.034]], 18, false); kb.mesh(g0, M.knob);
             const bs = K.Bag(); K.revolve(bs, b0, c, [[0.03, -0.02], [0.03, 0.02]], 20, true); bs.mesh(g0, M.ctrl); } }
  // THE WHEEL turns about the column
  const gW = movingAt(g, 'edCtl_wheel', H, c, 'da', -2.2, 1);
  const up = [0, 1, 0], ud = up[0] * c[0] + up[1] * c[1] + up[2] * c[2];
  let u = [up[0] - c[0] * ud, up[1] - c[1] * ud, up[2] - c[2] * ud]; const ul = Math.hypot(...u) || 1; u = u.map(v => v / ul);
  const e1 = [1, 0, 0];
  const onW = (th, r, h) => [r * (Math.sin(th) * e1[0] + Math.cos(th) * u[0]) + h * c[0],
                             r * (Math.sin(th) * e1[1] + Math.cos(th) * u[1]) + h * c[1],
                             r * (Math.sin(th) * e1[2] + Math.cos(th) * u[2]) + h * c[2]];
  const rt = Math.max(0.010, 0.032 * rW);                     // the rim's section radius
  if (K) {
    // the rim: a torus, its section a circle with a finger-grip scallop ring inside (12 shallow bumps)
    const rim = K.Bag(), prof = [];
    for (let k = 0; k <= 16; k++) { const a = 2 * Math.PI * k / 16; prof.push([rW + rt * Math.cos(a), rt * 1.08 * Math.sin(a)]); }
    K.revolve(rim, [0, 0, 0], c, prof, 64, false);
    rim.mesh(gW, M.knob);
    const sc = K.Bag();
    for (let k = 0; k < 24; k++) { const th = 2 * Math.PI * (k + 0.5) / 24; if (Math.abs(Math.cos(th)) < 0.2 && Math.sin(th) > 0) continue;
      K.revolve(sc, onW(th, rW - rt * 0.85, 0), [Math.sin(th) * e1[0] + Math.cos(th) * u[0], Math.sin(th) * e1[1] + Math.cos(th) * u[1], Math.sin(th) * e1[2] + Math.cos(th) * u[2]],
        [[0, -rt * 0.25], [rt * 0.42, -rt * 0.1], [rt * 0.42, rt * 0.1], [0, rt * 0.25]], 10, false); }
    sc.mesh(gW, M.knob);
    // the hub, dished 4 cm behind the rim, the horn button and its plated ring
    const hub = K.Bag(), btn = K.Bag(), ring = K.Bag();
    K.revolve(hub, [0, 0, 0], c, [[0, -0.075], [0.03, -0.075], [0.046, -0.06], [0.046, -0.04], [0.032, -0.028], [0, -0.028]], 32, false);
    K.revolve(ring, [0, 0, 0], c, [[0.036, -0.03], [0.036, -0.022], [0.031, -0.02], [0.031, -0.03]], 32, false);
    K.revolve(btn, [0, 0, 0], c, [[0, -0.008], [0.016, -0.011], [0.027, -0.018], [0.03, -0.024], [0, -0.024]], 28, false);
    hub.mesh(gW, M.cast); ring.mesh(gW, M.plated); btn.mesh(gW, M.knob);
  }
  // three spokes: nine, three and six o'clock, from the hub's rim up to the wheel's
  for (const th of [Math.PI / 2, -Math.PI / 2, Math.PI]) tube(gW, M.plated, onW(th, 0.042, -0.04), onW(th, rW - rt * 0.6, -0.004), 0.0065);
  const grip = th => gripAt(gW, onW(th, rW, 0), [Math.cos(th) * e1[0] - Math.sin(th) * u[0], Math.cos(th) * e1[1] - Math.sin(th) * u[1], Math.cos(th) * e1[2] - Math.sin(th) * u[2]], rt);
  return { objL: grip(1.30), objR: grip(-1.30), label: 'steering wheel', wheel: true };
}
function buildStickSide(g0, A, P, sx, seat) {
  const g = ctlShift(g0, P, 'stickX', 'stickY', 'stickZ');
  // right-hand side stick on an armrest ledge (pilot's right = -x)
  const xs = sx - Math.min(0.30, A.halfW - 0.08);
  const z0 = A.zBack + 0.42;
  const y0 = (seat ? seat.panY : A.floorAt(z0) + P.seatH) + 0.13;
  // a side stick is a SHORT lever: it takes its length from the same
  // slider, at the third a forearm-rest stick actually stands
  const sl = (P.stickLen != null ? P.stickLen : 0.44) * 0.33;
  boxAt(g, M.console, [xs, y0 - 0.05, z0], [0.11, 0.10, 0.24]);
  // G240: a side stick moves the same two ways a centre stick does, over a
  // third of the travel — it is a short lever and the wrist does the work
  const gS = movingAt(g, 'edCtl_sideStick', [xs, y0, z0],
                      [1, 0, 0], 'de', -0.26, 1,
                      { axis2: [0, 0, 1], drive2: 'da', sgn2: -0.24, k2: 1 });
  tube(gS, M.metal, [0, 0, 0], [0, sl, -sl * 0.15], 0.012);
  tube(gS, M.knob, [0, sl - 0.005, -sl * 0.15],
       [0, sl + 0.055, -sl * 0.15 - 0.010], 0.018);
  return { obj: gripAt(gS, [0, sl + 0.025, -sl * 0.15 - 0.004],
                       [0, 0.99, -0.15], 0.018),
           label: 'side stick' };
}
// THE RUDDER PEDALS (G331, the user: "The pedals are really crude. I think
// you'd better do super simple pedals, but do it well. Something like the
// piper cub again. A simple tube, on a straight piece of metal, and the
// proper central axle. But give this proper materials ... and some
// interesting detail. And maybe some generic lightweight ajoure aluminium
// pedals, as an option").
// A Cub's: ONE TORQUE TUBE across the floor on two pillow blocks (the
// central axle), and each pedal a flat steel bar rising off a collar
// clamped on it, a round tube welded across the bar's head for the foot.
// A cable horn hangs under each collar and its cable runs forward under a
// fairlead on the floor. `ctlPed` 2 keeps the axle, the collars and the
// bars, and puts a PIERCED ALLOY FOOTPLATE on each — a real extrusion with
// the holes in it (THREE.Shape + holes, a bevel on the rim), on two rivets.
// The finishes are the cabin's own (4130 tube, cast alloy, plated steel,
// bare alloy) — object-space triplanar, like every piece of hardware here.
// The plates FLOAT no more: what sits on the floor is bolted to it.
function buildPedals(g, A, P, sx, hb) {
  const K = window.GEAR_KIT;
  const kind = Math.max(1, Math.round(+P.ctlPed || 1));      // 1 tube on a bar, 2 pierced plate
  const zP = A.zBack + P.pedalZ;
  const yF = A.floorAt(zP), yP = yF + P.pedalH;
  // SPREAD (user): how far apart the two pedals stand — a narrow
  // footwell wants them close together
  const sp = P.pedalSpread != null ? P.pedalSpread : 0.10;
  const out = {};
  // The foot's RAMP: a foot with the leg extended forward rests at about
  // this angle, and the poser's own ankle limit is 30 degrees of
  // dorsiflexion, so a steeper plate could not be stood on.
  const PED_RAMP = (P.pedalAngle != null ? P.pedalAngle : 25) * D2R;
  const BRK = crewBrake(P);                    // WS-241: the brake's control as built (toe / heel), or null
  const c = Math.cos(PED_RAMP), s = Math.sin(PED_RAMP);
  // THE SOLE SITS ON THE PEDAL: the ankle is placed so that the mid-sole
  // (0.06 forward of the ankle, 0.0725 below it in bone space) lands on
  // the pedal's centre once the foot is ramped (+ a hair of clearance
  // along its normal, or the shoe sinks into the metal)
  const sole = (gp, cy, cz, cl) => {
    const sy = -0.0725, sz = 0.06;
    return anchorAt(gp, [0, cy - (sy * c + sz * s) + cl * c, cz - (-sy * s + sz * c) - cl * s], -PED_RAMP);
  };
  if (!K) {                                   // no kit (a headless list): two plates, as before
    for (const sd of [-1, 1]) {
      const pv = [sx + sd * sp, yP - 0.085, zP];
      const gp = movingAt(g, 'edCtl_pedal' + (sd > 0 ? 'L' : 'R'), pv, [1, 0, 0], 'dr', sd > 0 ? -0.30 : 0.30, 1);
      boxAt(gp, M.metal, [0, yP - pv[1], 0], [0.095, 0.014, 0.19], -PED_RAMP);
      out[sd] = sole(gp, yP - pv[1], 0, 0.010);
    }
    return { objL: out[1], objR: out[-1], label: 'pedals' };
  }
  const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
  // PEDALS IN A HULL (SEAPLANES 21 Nov, the user: "the pedals poke through the hull of the petrel whatever the
  // settings"): the floor line (floorAt) is the keel's, flat across - in a V-bottomed hull the skin rises off the keel
  // at 30 deg, so under a side-by-side pilot (the Super Petrel: 0.25 m off the centreline) the axle, the blocks, the
  // horns and the cables stood 8-13 cm under the drawn skin, and no pedal row moved them (pedalH only lengthens the
  // bars). The blocks, the horns and the cables rise out of the skin where the floor line is through it (liftOut).
  // the ground a part stands on at x: the floor line, or 4 mm over the skin where the floor line is out through it
  const groundAt = (x, z, hw) => liftOut(A, x, A.floorAt(z), z, hw);
  // ---- THE AXLE: a 22 mm torque tube 42 mm off the boards, on two cast
  // pillow blocks bolted down, a pinch bolt through each cap; in a hull each block stands on the skin at its own x
  // (the two posts unequal on the V) and the axle rides over the higher, the horns 4 cm under it clear of the skin
  const zA = zP, rA = 0.011;
  let x0 = sx - sp - 0.075, x1 = sx + sp + 0.075;
  // (16 Nov 2026, the LS4's narrow nose - the user: "ensure that the pedals ... do not poke through"): the axle and its
  // blocks stand 2 cm inside the walls at the boards' height - a round belly is narrow there, and the 0.33 m axle
  // stood 3 cm through the LS4's; never inside the pedals' own spread. (The walls are read at the axle's height off the
  // boards, yF + 0.042; the hull's per-block ground below then stands each block on the skin at its clamped x.)
  const wOf = (sd, y, z) => Math.abs((A.wallIn && A.wallIn(sd, y, z)) || (A.wallAt && A.wallAt(sd, y, z)) || 0);
  {
    const yA0 = yF + 0.042;
    const wL = Math.min(wOf(1, yF + 0.005, zA), wOf(1, yA0 + rA, zA)), wR = Math.min(wOf(-1, yF + 0.005, zA), wOf(-1, yA0 + rA, zA));
    if (wL > 0.05) x1 = Math.max(sx + sp + 0.03, Math.min(x1, wL - 0.02));
    if (wR > 0.05) x0 = Math.min(sx - sp - 0.03, Math.max(x0, -wR + 0.02));
  }
  const xBlk = [x0 + 0.022, x1 - 0.022];
  const yG = xBlk.map(xb => groundAt(xb, zA, 0.017));
  const yA = Math.max(yF + 0.042, yG[0] + 0.042, yG[1] + 0.042,
    ...[-1, 1].map(sd => liftOut(A, sx + sd * sp, yF + 0.001, zA + 0.02, 0.012) + 0.041));   // the horn's eye 3 cm under, its lug 7 mm round
  const steel0 = K.Bag(), cast0 = K.Bag(), pl0 = K.Bag();
  K.revolve(steel0, [x0, yA, zA], X, [[rA, 0], [rA, x1 - x0]], 24, true);
  for (let b = 0; b < 2; b++) {
    const xb = xBlk[b], yB = yG[b];
    K.boxIn(cast0, [xb, yB + 0.006, zA], [0.017, 0.006, 0.027], X, Y, Z);                          // the foot
    K.boxIn(cast0, [xb, (yB + 0.012 + yA) / 2, zA], [0.011, (yA - yB - 0.012) / 2 + 0.003, 0.013], X, Y, Z);   // the post
    K.revolve(cast0, [xb - 0.013, yA, zA], X, [[rA + 0.0055, 0], [rA + 0.0055, 0.026]], 20, true);   // the cap
    for (const dz of [-0.018, 0.018]) K.bolt(pl0, [xb, yB + 0.012, zA + dz], [0, -1, 0], 0.0035, 0.010);   // hold-downs
    K.bolt(pl0, [xb, yA + rA + 0.0055, zA], [0, -1, 0], 0.003, 0.012);                                 // the pinch bolt
  }
  // WS-241: the pilot's hand-lever brake in these bags (static, the same materials: no new draw)
  if (hb && !hb.done) {
    const B = { cast: cast0, frame: steel0, plated: pl0 };
    hb.done = drawHandBrake(A, P, hb.pilot, hb.sbs, B);
    if (hb.done && B.grip) spotAt(g, 'hbrake', B.grip);     // WS-493: its grip, a pick for the flight
  }
  steel0.mesh(g, M.frame); cast0.mesh(g, M.cast);            // (the plated bag closes after the cables)
  // ---- EACH PEDAL: G240, a pedal swings on the axle. Both hang off one
  // bar, so pushing one sends the other back — the two take the same drive
  // with opposite signs. `dr > 0` is nose LEFT (30_solver's own convention),
  // and the pilot's left foot is at +x (the cage's +x is the pilot's left).
  const LEAN = 14 * D2R;                       // the bar leans forward off the axle
  const H = Math.max(0.05, yP - yA);           // the foot's height above the axle
  const up = [0, Math.cos(LEAN), Math.sin(LEAN)];
  const top = [0, H, H * Math.tan(LEAN)];      // the bar's head, in the pedal's frame
  for (const sd of [-1, 1]) {
    const xp = sx + sd * sp;
    const pv = [xp, yA, zA];
    const gp = movingAt(g, 'edCtl_pedal' + (sd > 0 ? 'L' : 'R'), pv, X, 'dr', sd > 0 ? -0.30 : 0.30, 1);
    const bar = K.Bag(), pl = K.Bag(), alu = K.Bag();
    // the collar clamped on the axle: a ring with a split boss under it
    // and the pinch bolt across the boss
    K.revolve(bar, [-0.017, 0, 0], X, [[rA + 0.004, 0], [rA + 0.004, 0.034]], 20, true);
    K.boxIn(bar, [0, -(rA + 0.008), -0.005], [0.010, 0.006, 0.009], X, Y, Z);
    K.bolt(pl, [0.011, -(rA + 0.008), -0.005], [-1, 0, 0], 0.0028, 0.021);
    // the bar: flat steel (25 x 5) up from the collar to the head, its
    // thickness fore-and-aft; alloy (30 x 6) for the plate
    const bw = kind === 2 ? 0.015 : 0.0125, bt = kind === 2 ? 0.003 : 0.0025;
    K.sweep(kind === 2 ? alu : bar, [[0, 0, 0], top], () => [[-bt, -bw], [bt, -bw], [bt, bw], [-bt, bw]], true, [0, 0, 1]);
    // the cable horn: a lug under the collar, forward, a clevis pin through
    // its eye; the cable itself is drawn on the floor group below
    const eye = [0, -0.030, 0.020];
    K.lug(bar, eye, X, K.nrm(eye), 0.007, 0.005, 0.030);
    K.bolt(pl, [0.006, eye[1], eye[2]], [-1, 0, 0], 0.0025, 0.012);
    if (kind === 2) {
      // THE PIERCED PLATE: 95 x 160, 4 mm alloy, a 12 mm corner radius, a
      // grid of 9 mm holes, a bevelled rim (the extrusion's own), a toe lip;
      // sits on the bar's head, riveted twice
      const shape = new THREE.Shape();
      const W = 0.095, L = 0.160, R = 0.012;
      shape.moveTo(-W / 2 + R, -L / 2);
      shape.lineTo(W / 2 - R, -L / 2); shape.quadraticCurveTo(W / 2, -L / 2, W / 2, -L / 2 + R);
      shape.lineTo(W / 2, L / 2 - R); shape.quadraticCurveTo(W / 2, L / 2, W / 2 - R, L / 2);
      shape.lineTo(-W / 2 + R, L / 2); shape.quadraticCurveTo(-W / 2, L / 2, -W / 2, L / 2 - R);
      shape.lineTo(-W / 2, -L / 2 + R); shape.quadraticCurveTo(-W / 2, -L / 2, -W / 2 + R, -L / 2);
      for (let i = -2; i <= 2; i++) for (let j = -3; j <= 3; j++) {
        if (i === 0 && (j === -1 || j === 1)) continue;          // the rivets' seats
        const hole = new THREE.Path();
        hole.absarc(i * 0.018, j * 0.020, 0.0045, 0, Math.PI * 2, true);
        shape.holes.push(hole);
      }
      const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.0006,
                                                     bevelSize: 0.0006, bevelSegments: 1, curveSegments: 6 });
      // the plate's frame on the bar's head: local z its normal (up and
      // aft, toes up by the ramp), local +y the heel
      const pf = new THREE.Object3D();
      pf.position.set(top[0], top[1] + 0.006 * c, top[2] - 0.006 * s);
      pf.rotation.x = -(Math.PI / 2 + PED_RAMP);
      gp.add(pf);
      const plate = new THREE.Mesh(geo, M.plateAl); plate.position.z = -0.002; pf.add(plate);   // the dash's own roughed alloy (the user)
      // the gusset under it, the toe lip, the rivets
      const pb = K.Bag(), pr = K.Bag();
      K.boxIn(pb, [0, 0, -0.005], [bw, 0.024, 0.003], X, Y, Z);
      K.boxIn(pb, [0, -0.077, 0.006], [0.044, 0.002, 0.007], X, Y, Z);
      for (const yy of [-0.020, 0.020]) K.bolt(pr, [0, yy, 0.0025], [0, 0, -1], 0.0035, 0.010);
      pb.mesh(pf, M.plateAl); pr.mesh(pf, M.plated);
      out[sd] = sole(gp, top[1] + 0.006 * c, top[2] - 0.006 * s, 0.006);
    } else {
      // THE FOOT TUBE: 19 mm, 100 wide, welded across the bar's head — a
      // bead round the joint, a plated washer on each end
      const rT = 0.0095;
      K.revolve(bar, [-0.050, top[1], top[2]], X, [[rT, 0], [rT, 0.100]], 20, true);
      K.revolve(bar, [top[0] - up[0] * 0.006, top[1] - up[1] * 0.006, top[2] - up[2] * 0.006], up,
                [[0.0115, 0], [0.0145, 0.003], [0.0135, 0.006]], 16, true);
      for (const xe of [-0.050, 0.050]) K.revolve(pl, [xe - 0.0015, top[1], top[2]], X, [[rT + 0.0015, 0], [rT + 0.0015, 0.003]], 16, true);
      out[sd] = sole(gp, top[1] + rT * c, top[2] - rT * s, 0.003);
    }
    // WS-241: TOE BRAKES (the brake as built - GEAR_GEN.brakeModel: a disc's, or the brkCtl row's toe): a Cleveland 10-xx
    // class MASTER CYLINDER on each pedal, ahead of its bar - its body on a lug welded to the bar's front face, its rod up
    // to a toe lug under the foot (the tube's or the plate's front), its hose leaving the body's foot forward (the run to
    // the firewall is drawn on the floor below). In the pedal's own bags: it swings with the pedal, no new draw
    let hoseEnd = null;
    if (BRK && BRK.ctl === 0) {
      const nF = [0, -Math.sin(LEAN), Math.cos(LEAN)];                 // the bar's forward normal
      const barAt = f => [0, H * f, H * f * Math.tan(LEAN)];
      const A0 = K.add(barAt(0.28), K.mul(nF, 0.019));
      const B0 = K.add(K.add(top, K.mul(nF, 0.019)), K.mul(up, kind === 2 ? 0.004 : -0.002));
      const d = K.sub(B0, A0), Lc = K.len(d), dC = K.nrm(d), Lb = Math.max(0.012, 0.62 * Lc - 0.008);
      K.lug(bar, A0, X, nF, 0.0052, 0.0045, 0.017);
      K.lug(bar, B0, X, nF, 0.0048, 0.0040, 0.017);
      const b0 = K.add(A0, K.mul(dC, 0.007));
      K.revolve(pl, b0, dC, [[0, 0], [0.0062, 0], [0.0095, 0.004], [0.0095, Lb - 0.005], [0.0078, Lb],
                              [0.0042, Lb + 0.002], [0, Lb + 0.002]], 12);                    // the body
      K.revolve(pl, K.add(b0, K.mul(dC, Lb)), dC, [[0.0032, 0], [0.0032, Math.max(0.006, Lc - Lb - 0.012)]], 8, true);   // the rod
      K.revolve(pl, K.add(b0, K.mul(dC, Lb * 0.45)), nF, [[0.0058, 0.006], [0.0058, 0.0125], [0.0036, 0.0145], [0, 0.0145]], 10);   // the reservoir's cap
      const h0 = K.add(b0, K.mul(nF, -0.004)), h1 = K.add(h0, K.add(K.mul(nF, 0.016), [0, -0.014, 0])), h2 = K.add(h1, [0, -0.012, 0.020]);
      K.sweep(bar, K.bez(h0, h1, h2, 6), () => K.secRound(0.0026, 6), true);              // the hose's first bend
      hoseEnd = [xp + h2[0], yA + h2[1], zA + h2[2]];
    }
    bar.mesh(gp, M.frame); pl.mesh(gp, M.plated); alu.mesh(gp, M.metal);
    // the cable: from the horn's eye at rest, forward and down to a
    // fairlead on the boards 30 cm ahead (drawn still — the eye moves a
    // centimetre at full rudder; the other end is what keeps a real one
    // taut)
    // ON THE KEEL AT ITS OWN STATION (A7, 2026-09-21, the user of Screenshot
    // 2026-09-17 190717: "a control poking through under the cowl"). The
    // fairlead sat at the PEDALS' floor height 24 cm ahead - where a short
    // nose's belly has already risen, so the block and the cable's end hung
    // in the air under the skin ahead of the nosewheel. The keel line is
    // A.floorAt(z); the block sits on it at its own station.
    const cb = K.Bag(), fl = K.Bag();
    // G474: ...and on the DRAWN belly where that is higher than the keel
    // line (ahead of the cabin the smooth skin runs above the control
    // cage's keel; the block sat 7 mm under the aeroplane, the cable
    // through the skin - item 20 again, the second cause)
    // G2792 (the user's garage review, 18 Oct: "the pedal wires and their
    // little dark boxes: anchored on the firewall, not a fixed length"): the
    // fairlead stands on the firewall's aft face when the aeroplane has one
    // ahead of the pedals; with none (an aero nose), the old 24 cm run
    const onFire = A.zFire != null && A.zFire > zA + 0.08;
    const zC = onFire ? A.zFire - 0.008 : zA + 0.24;
    const belly = A.bellyAt ? A.bellyAt(xp, zC) : null;
    // 15.5 mm over the belly: the block's own half-height (14 mm) and a hairline (LINER-BACK 9 Nov: the liner is the
    // skin's back face now - the 4 mm it used to add lifted the block off the floor of the nose)
    let yC = Math.max(A.floorAt(zC), belly != null ? belly + 0.0155 : -Infinity);
    // (21 Nov, PEDALS IN A HULL: and over the skin's top across its footprint where a V rises over that - the belly's
    // lowest within 4 cm is the keel side of the block)
    yC = liftOut(A, xp, yC, zC, 0.011);
    const e0 = [xp + eye[0], yA + eye[1], zA + eye[2]], e1 = [xp, yC + 0.010, zC];
    // the cable follows the belly where the belly rises above its chord (a
    // convex-up run under the pedals to a fairlead at the nose): four legs,
    // each point lifted to 12 mm over the drawn skin
    const legs = [e0];
    for (let i = 1; i < 4; i++) {
      const s = i / 4;
      const q = [e0[0] + (e1[0] - e0[0]) * s, e0[1] + (e1[1] - e0[1]) * s, e0[2] + (e1[2] - e0[2]) * s];
      const bq = A.bellyAt ? A.bellyAt(q[0], q[2]) : null;
      if (bq != null && q[1] < bq + 0.012) q[1] = bq + 0.012;
      const tq = liftOut(A, q[0], q[1] - 0.008, q[2], 0.002);     // (21 Nov: out through a V's side: 12 mm over it)
      if (tq > q[1] - 0.008) q[1] = tq + 0.008;
      legs.push(q);
    }
    legs.push(e1);
    for (let i = 0; i < legs.length - 1; i++) K.tube(cb, legs[i], legs[i + 1], 0.0015, 6);
    if (onFire) {
      // the fairlead bolted to the firewall: a block standing on its face
      K.boxIn(fl, [xp, yC + 0.012, zC], [0.011, 0.012, 0.007], X, Y, Z);
      K.bolt(pl0, [xp, yC + 0.012, zC - 0.008], [0, 0, 1], 0.0025, 0.008);
    } else {
      K.boxIn(fl, [xp, yC + 0.007, zC], [0.011, 0.007, 0.012], X, Y, Z);
      K.bolt(pl0, [xp, yC + 0.014, zC - 0.015], [0, -1, 0], 0.0025, 0.008);
    }
    // WS-241: the brake's run forward beside the rudder cable, on the same lifted legs, to a union on the firewall (or
    // the fairlead's station): the toe brake's hose from its master cylinder; the heel brake's cable from its pedal
    const runBeside = (p0, dx, r) => {
      const pts = [p0].concat(legs.slice(1, -1).filter(q => q[2] > p0[2] + 0.02 && q[2] < zC - 0.02).map(q => [q[0] + dx, q[1] + 0.004, q[2]]),
                              [[xp + dx, yC + 0.016, zC]]);
      K.sweep(cb, pts, () => K.secRound(r, 6), true);
      K.revolve(fl, [xp + dx, yC + 0.016, zC - 0.010], [0, 0, 1], [[0.0055, 0], [0.0055, 0.009]], 6, true);   // the union
    };
    if (hoseEnd) runBeside(hoseEnd, 0.024, 0.0026);
    if (BRK && BRK.ctl === 1) {
      // HEEL BRAKES (a drum's, the J-3's; or the brkCtl row's heel): a small pedal under each heel, aft of the rudder
      // pedal - its bracket on the boards, its arm up and aft to a cast pad the heel pushes forward, a horn under the
      // pivot and the cable forward beside the rudder cable. Static (the heel pedal does not swing with the rudder)
      const heel = [xp, yA + top[1] - 0.13 * s - 0.010, zA + top[2] - 0.13 * c];
      const zB = heel[2] + 0.010, yG = groundAt(xp, zB, 0.02);
      const pad = [xp, Math.max(yG + 0.030, heel[1] - 0.030), heel[2] - 0.026];
      const piv = [xp, yG + 0.014, zB + 0.040];
      K.boxIn(fl, [xp, yG + 0.004, piv[2]], [0.013, 0.004, 0.018], X, Y, Z);                      // the bracket's foot
      for (const sx of [-1, 1]) K.boxIn(fl, [xp + sx * 0.0085, yG + 0.012, piv[2]], [0.0018, 0.009, 0.009], X, Y, Z);   // its cheeks
      K.revolve(pl0, [xp - 0.012, piv[1], piv[2]], X, [[0.0028, 0], [0.0028, 0.024]], 8, true);    // the pivot pin
      for (const dz of [-0.012, 0.012]) K.bolt(pl0, [xp, yG + 0.008, piv[2] + dz], [0, -1, 0], 0.0025, 0.008);
      K.sweep(cb, [piv, pad], () => [[-0.0025, -0.006], [0.0025, -0.006], [0.0025, 0.006], [-0.0025, 0.006]], true, [0, 1, 0]);   // the arm
      const pn = K.nrm(K.sub(heel, pad)), pt = K.nrm(K.sub(Y, K.mul(pn, K.dot(Y, pn))));
      K.boxIn(fl, pad, [0.026, 0.019, 0.004], X, pt, pn);                                           // the pad
      for (const k of [-2, -1, 0, 1, 2]) K.boxIn(fl, K.add(pad, K.add(K.mul(pt, k * 0.007), K.mul(pn, 0.0045))), [0.022, 0.0012, 0.0008], X, pt, pn);   // its tread
      const horn = [xp, piv[1] - 0.004, piv[2] + 0.012];
      K.lug(cb, horn, X, [0, 0, 1], 0.004, 0.004, 0.012);
      runBeside(horn, -0.024, 0.0016);
    }
    cb.mesh(g, M.frame); fl.mesh(g, M.cast);
  }
  pl0.mesh(g, M.plated);
  return { objL: out[1], objR: out[-1], label: 'pedals' };
}
// a twin: wing nacelles (engMount 3) with the engine on - two throttle levers
// ENGINE-CONFIGS-2 (G3494): ONE LEVER AN ENGINE - the push-pull's two (4), the three's three (5), the four's four (6),
// each on its own engine's drive (thr0..thr3, makeLinkage's own keys); the first two stay the twin's, the rest follow
// ENGUNITS E3: the count is the UNIT LIST's (_cage_parts.js engineCount: the tandem's two are two levers now), never the
// mount's. Above four engines: ONE LEVER A SIDE on the linkage's thrL / thrR (50_model_codec.js engSideLevers), one lever
// when a side has no engine. A unit off the centreline is a mirrored one, or one that says its side
// THE LEVERS STAND AS THE ENGINES DO, the leftmost lever the leftmost engine's (a pair is held starboard first: on the dash and
// the wall its two levers were crossed; a three reads left, nose, right). The answer is one word, the levers' engines from the
// left ('10' a twin, '201' a three, 'LR' the sides, '1' one lever), read as a DERIVED read (_cage_chain.js): the list reads the
// nacelles' stations and pylons too, and a drag of those rebuilds the crew only when the number of levers moves
const leverPlan = P => {
  const PT = window.CAGE_PARTS;
  if (!P || !+P.engOn || !PT || !PT.engUnitsOf) return '1';
  const U = PT.engUnitsOf(P), n = U.reduce((k, u) => k + PT.unitEngines(u), 0);
  if (n < 2) return '1';
  if (n > 4) return U.some(u => u.mirror || +u.side < 0) && U.some(u => u.mirror || +u.side > 0) ? 'LR' : '1';
  // (the frame's order: the nose first, then unit by unit, a pair starboard then port)
  const lat = [];
  for (const u of U.filter(u => u.kind === 'nose').concat(U.filter(u => u.kind !== 'nose'))) for (let k = 0, m = PT.unitEngines(u) / (u.mirror ? 2 : 1); k < m; k++)
    { const at = 1 + (u.at ? +u.at[Math.min(k, u.at.length - 1)] || 0 : 0); lat.push(...(u.mirror ? [-at, at] : [0])); }
  return lat.map((z, i) => [z, i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(q => q[1]).join('');
};
const leverCode = P => { const CH = window.CAGE_CHAIN; return P && CH && CH.derived ? CH.derived(P, 'crew:engineLevers', leverPlan) : leverPlan(P); };
const engLevers = P => leverCode(P).length;
const twinEngines = P => engLevers(P) > 1;
// (...the levers a builder made, [name, drive, dx], each on its engine's drive by where it stands: cage +x is the pilot's left)
const onEngines = (P, list) => { const c = leverCode(P); if (c.length > 1) list.slice().sort((a, b) => b[2] - a[2]).forEach((l, i) => { l[1] = 'thr' + c[i]; }); return list; };
const moreLevers = (P, dxOf) => { const o = []; for (let i = 2; i < engLevers(P); i++) o.push(['edCtl_throttle' + (i + 1), 'thr' + i, dxOf(i)]); return o; };
function buildThrottleWall(g0, A, P, sx, onFace, at) {
  const g = ctlShift(g0, P, 'thrX', 'thrY', 'thrZ');
  // `at` (THROTTLE-SHOULDER): the cage pass's own station and height for a lever on the shoulder's face (metres,
  // before the rows' shift); `at.noPlate`: a wall lever with the flange only (no shoulder where one was asked)
  const zT = at && at.z != null ? at.z : A.zBack + 0.40;
  const yT = at && at.y != null ? at.y : A.floorAt(zT) + 0.42;
  // on the wall itself (G318: 0.9 x halfW was 4 cm inboard of the door's skin)
  // — or ON THE SHOULDER'S FACE (G344, ctlThr 4): the cage pass measured the
  // leg's inboard face at this station and handed it over; the quadrant
  // plate seats on it and the lever clears the top leg by construction
  const wx = onFace != null ? onFace
    : A.wallAt ? A.wallAt(sx >= 0 ? 1 : -1, yT, zT) : (sx >= 0 ? 1 : -1) * Math.max(0.2, A.halfW * 0.90);
  const inb = wx > 0 ? -1 : 1;               // inboard direction
  const piv = [wx + inb * 0.03, yT - 0.01, zT - 0.04];
  // THE QUADRANT (session 4e): a cast plate on the wall with the lever's
  // arc cut through it, a friction knob on the pivot's outer side
  const KW = window.GEAR_KIT;
  if (KW) {
    const q = KW.Bag(), slot = KW.Bag(), fr = KW.Bag();
    if (onFace == null && !(at && at.noPlate)) {
      KW.sweep(q, [[wx, yT, zT], [wx + inb * 0.008, yT, zT]], () => [[-0.10, -0.065], [0.10, -0.065], [0.10, 0.045], [0.06, 0.065], [-0.06, 0.065], [-0.10, 0.045]], true, [0, 1, 0]);
      for (let i = 0; i < 9; i++) {
        const a = (i / 8) * THR_ARC * 1.15 - 0.05;
        const d = [0, Math.cos(a) * 0.11 - Math.sin(a) * 0.105, Math.sin(a) * 0.11 + Math.cos(a) * 0.105];
        const pp = _off3([wx + inb * 0.004, piv[1], piv[2]], _nrm3(d), 0.13);
        boxAt(g, M.dark, pp, [0.010, 0.012, 0.012]);
      }
    } else {
      // G374: ON THE SHOULDER'S LEG there is no cast plate and no stops — a
      // plated flange 40 mm across, 4 mm proud, screwed to the leg at four
      // points, carries the stub axle straight off the face
      KW.revolve(q, [wx, piv[1], piv[2]], [inb, 0, 0], [[0.020, 0], [0.020, 0.003], [0.017, 0.004], [0, 0.004]], 28, false);
      for (const [dy, dz] of [[0.014, 0.014], [-0.014, 0.014], [0.014, -0.014], [-0.014, -0.014]])
        KW.bolt(q, [wx + inb * 0.004, piv[1] + dy, piv[2] + dz], [inb, 0, 0], 0.0022, 0.0015);
    }
    // THE FITTING (4f, the user: "the fitting between the main body and the
    // round part next to the wall is poor"): a plated stub axle stands off
    // the quadrant plate to the lever's boss, with a knurled friction wheel
    // and a washer on it — nothing floats
    const ax = KW.Bag();
    KW.revolve(ax, [wx + inb * 0.006, piv[1], piv[2]], [inb, 0, 0], [[0.0065, 0], [0.0065, 0.032]], 20, true);
    KW.revolve(ax, [wx + inb * 0.008, piv[1], piv[2]], [inb, 0, 0], [[0.011, 0], [0.011, 0.003], [0, 0.003]], 20, false);   // the washer
    KW.revolve(fr, [wx + inb * 0.011, piv[1], piv[2]], [inb, 0, 0], [[0.006, 0], [0.013, 0.001], [0.0135, 0.004], [0.013, 0.007], [0.006, 0.008]], 32, true);
    q.mesh(g, onFace == null ? M.cast : M.plated); fr.mesh(g, M.ball); ax.mesh(g, M.plated);   // G374
  } else boxAt(g, M.ctrl, [wx, yT, zT], [0.028, 0.13, 0.20]);
  // the lever runs up and forward from its pivot, at the length the
  // slider asks for (user 2026-08-19)
  const LT = P.thrLen != null ? P.thrLen : 0.16;
  const ld = _nrm3([inb * 0.025, 0.11, 0.105]);
  const kn = _off3(piv, ld, LT);
  // THE THROTTLE ANSWERS TOO (live crew): the lever swings forward about
  // its lateral pivot, drawn at idle, THR_ARC at full — and the grip rides
  // inside the moving group, so the live pilot's hand goes with it
  // G442.3 (the user: "planes with 2 engines should have a double throttle"):
  // a twin (wing nacelles) gets TWO levers on the same axle, 28 mm apart
  // inboard, each on its own engine's drive (thr0 / thr1: the pilot's
  // throttle times that engine's lever, from the linkage) - the pilot's hand
  // holds the first; a single engine keeps the one lever on 'thr'
  const twin = twinEngines(P);
  const levers = twin ? [['edCtl_throttle', 'thr0', 0], ['edCtl_throttle2', 'thr1', inb * 0.028]] : [['edCtl_throttle', 'thr', 0]];
  levers.push(...moreLevers(P, i => inb * 0.028 * i)); onEngines(P, levers);
  let gT = null, K = null;
  for (const [nm, drv, dx] of levers) {
    const pv = [piv[0] + dx, piv[1], piv[2]];
    const gL = movingAt(g, nm, pv, [1, 0, 0], drv, 1, THR_ARC);
    const KL = inG(gL, [kn[0] + dx, kn[1], kn[2]]);
    if (KW) {
      // a flat steel lever from a plated pivot boss, a moulded knob on its end
      const lev = KW.Bag(), boss = KW.Bag(), kb = KW.Bag();
      KW.sweep(lev, [[0, 0, 0], KL], () => [[-0.010, -0.004], [0.010, -0.004], [0.010, 0.004], [-0.010, 0.004]], true, [inb, 0, 0]);
      KW.revolve(boss, [0, 0, 0], [inb, 0, 0], [[0.012, -0.006], [0.012, 0.007], [0, 0.007]], 16, true);
      KW.revolve(kb, KL, _nrm3([kn[0] - piv[0], kn[1] - piv[1], kn[2] - piv[2]]), ballProf(0.026, 0.012), 36, true);
      lev.mesh(gL, M.frame); boss.mesh(gL, M.plated); kb.mesh(gL, M.ball);
    } else { tube(gL, M.metal, [0, 0, 0], KL, 0.009); ballAt(gL, M.knob, KL, 0.026); }
    if (!gT) { gT = gL; K = KL; }
  }
  // THE HAND RESTS ON THE BALL (G279, the user: "the crooked position of
  // its wrist on the throttle"): the grip axis was the LEVER's, which laid
  // the hand's width along the lever and left its length to point down
  // the lever's far side — a chop from above, the palm facing the wall. A
  // ball knob on a quadrant lever is held from above and behind: the
  // fingers curl over it fore-and-aft, the thumb inboard, so the axis the
  // hand wraps is the PIVOT's (lateral), and the wrist then continues the
  // forearm with no twist. G3700 HANDS: the anchor is the ball's centre, the
  // axis the curled fingers wrap (it rode 12 mm above, where the palm had
  // landed when the middle phalanges were aimed at it).
  return { obj: gripAt(gT, [K[0], K[1], K[2]], [inb, 0, 0], 0.030),
           label: 'throttle (wall)' };
}
// THE THROTTLE THROUGH THE SHOULDER (G344, ctlThr 5): drawn off the cage
// pass's record (mesh.shoulder.lever, cage units x k) — the same lever the
// slot was cut for. A vertical pivot post in the pocket behind the leg, a
// flat arm out through the slot to a ball knob in the cabin, swinging
// about the post with the throttle (aft = idle, forward = full); a plated
// escutcheon frames the slot on the face. The hand holds the ball from
// above, the fingers fore-and-aft, as on the wall lever.
function buildThrottleSlot(g0, A, P, L) {
  const KW = window.GEAR_KIT;
  if (!KW || !L || !L.piv) return null;
  const k = A.k;
  const piv = L.piv.map(v => v * k), dir = L.dir, len = L.len * k, arc = L.arc || 0;
  const side = L.side || 1, inb = -side;
  const fx = L.face ? L.face.x * k : piv[0] + inb * 0.038;
  const g = new THREE.Group(); g0.add(g);
  // the post: a plated pin standing in the pocket, a cast foot on the skin
  // side (what it stands on is the pocket's floor, unseen — the pin is)
  const post = KW.Bag();
  const yTopL = L.face ? L.face.yTop * k : piv[1] + 0.05;
  const pH = Math.min(0.022, yTopL - 0.010 - piv[1]);          // never through the top leg
  KW.revolve(post, [piv[0], piv[1] - 0.022, piv[2]], [0, 1, 0], [[0.005, 0], [0.005, 0.022 + pH]], 14, true);
  post.mesh(g, M.plated);
  // the escutcheon round the slot on the face: a thin plated frame along
  // the arm's travel (its stem's sweep at the face, plus the clearance)
  {
    const zs = [];
    for (let i = 0; i <= 8; i++) {
      const th = arc * i / 8, c = Math.cos(th), s = Math.sin(th);
      const d = [dir[0] * c + dir[2] * s, 0, -dir[0] * s + dir[2] * c];     // about +y
      const t = (fx - piv[0]) / d[0];
      if (t > 0) zs.push(piv[2] + d[2] * t);
    }
    if (zs.length) {
      const zlo = Math.min(...zs) - 0.010, zhi = Math.max(...zs) + 0.010, ym = piv[1];
      const esc = KW.Bag(), X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
      const xe = fx + inb * 0.0007;
      KW.boxIn(esc, [xe, ym + 0.012, (zlo + zhi) / 2], [0.0007, 0.003, (zhi - zlo) / 2 + 0.006], X, Y, Z);
      KW.boxIn(esc, [xe, ym - 0.012, (zlo + zhi) / 2], [0.0007, 0.003, (zhi - zlo) / 2 + 0.006], X, Y, Z);
      KW.boxIn(esc, [xe, ym, zlo - 0.003], [0.0007, 0.015, 0.003], X, Y, Z);
      KW.boxIn(esc, [xe, ym, zhi + 0.003], [0.0007, 0.015, 0.003], X, Y, Z);
      esc.mesh(g, M.plated);
    }
  }
  // the arm on its pivot: the throttle turns it about the post — sgn so
  // that the knob goes FORWARD with the lever (aft is idle)
  const gT = movingAt(g, 'edCtl_throttle', piv, [0, 1, 0], 'thr', side > 0 ? 1 : -1, arc);
  const K = [dir[0] * len, dir[1] * len, dir[2] * len];       // the knob, in the pivot's frame
  const arm = KW.Bag(), boss = KW.Bag(), kb = KW.Bag();
  KW.sweep(arm, [[0, 0, 0], K], () => [[-0.006, -0.004], [0.006, -0.004], [0.006, 0.004], [-0.006, 0.004]], true, [0, 1, 0]);
  KW.revolve(boss, [0, -0.008, 0], [0, 1, 0], [[0.011, 0], [0.011, 0.016], [0, 0.016]], 16, true);
  KW.revolve(kb, K, _nrm3(K), ballProf(0.020, 0.010), 32, true);
  arm.mesh(gT, M.frame); boss.mesh(gT, M.plated); kb.mesh(gT, M.ball);
  return { obj: gripAt(gT, [K[0], K[1], K[2]], [inb, 0, 0], 0.020), label: 'throttle (shoulder)' };
}
function buildThrottleDash(g0, A, P, sx) {
  const g = ctlShift(g0, P, 'thrX', 'thrY', 'thrZ');
  // ON THE PLATE (4f, the user: "not well localized, it falls into the lip
  // of the dashboard"): when the dash's face plate was measured (A.face),
  // the throttle stands on it, low in the panel where a push-pull lives,
  // at the plate's own depth there; else the old station
  const F = A.face || null;
  const xT = sx + 0.16;
  const yT = F ? F.yBot + 0.060 : A.floorAt(A.zDash) + 0.42;
  const KD = window.GEAR_KIT;
  const LT = P.thrLen != null ? P.thrLen : 0.16;
  // G446 (A3): A TWIN GETS TWO RODS, 56 mm apart inboard (two 52 mm knobs
  // side by side), each on its engine's drive - the wall lever's rule
  // (twinEngines / thr0, thr1); a single engine keeps its one rod on 'thr'
  const inb = sx >= 0 ? -1 : 1;
  const rods = twinEngines(P) ? [['edCtl_throttle', 'thr0', 0], ['edCtl_throttle2', 'thr1', inb * 0.056]] : [['edCtl_throttle', 'thr', 0]];
  rods.push(...moreLevers(P, i => inb * 0.056 * i)); onEngines(P, rods);
  let first = null;
  for (const [nm, drv, dx] of rods) {
    const xR = xT + dx;
    const z0 = F && F.depthAt ? F.depthAt(xR, yT) - 0.001 : A.zDash + 0.005;
    if (KD) {
      // a plated collar with a hex lock nut on the panel's face (session 4e)
      const col = KD.Bag();
      KD.revolve(col, [xR, yT, z0], [0, 0, -1], [[0.020, 0], [0.020, 0.003], [0.011, 0.005], [0.011, 0.016], [0.0085, 0.017], [0, 0.017]], 24, false);
      KD.sweep(col, [[xR, yT, z0 - 0.005], [xR, yT, z0 - 0.011]], () => { const o = []; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; o.push([0.0135 * Math.cos(a), 0.0135 * Math.sin(a)]); } return o; }, true, [0, 1, 0]);
      col.mesh(g, M.plated);
      // its shadow on the plate (session 4h): the panel layer's soft disc
      if (window.CAGE_PANEL && window.CAGE_PANEL.material) {
        const ao = new THREE.Mesh(new THREE.PlaneGeometry(0.058, 0.058), window.CAGE_PANEL.material('ao'));
        ao.position.set(xR, yT, z0 - 0.0003); ao.rotation.y = Math.PI; ao.renderOrder = 2;
        g.add(ao);
      }
    } else {
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(0.020, 0.020, 0.012, 12), M.metal);
      m.position.set(xR, yT, z0 - 0.006); m.rotation.x = Math.PI / 2;
      g.add(m);
    }
    // a push-pull rod SLIDES (live crew): drawn pulled out at idle, it runs
    // into the panel by THR_PUSH x its length at full — a slide-only part,
    // the yoke's contract with a zero swing
    const kp = [xR, yT, z0 - LT * 0.72];
    const gT = movingAt(g, nm, kp, [0, 0, 1], drv, 0, 0,
                        { slide: [0, 0, LT * THR_PUSH], slideDrive: drv,
                          slideSgn: 1 });
    tube(gT, KD ? M.plated : M.metal, inG(gT, [xR, yT, z0]), inG(gT, [xR, yT, z0 - LT * 0.60]),
         0.006);
    if (KD) {
      // the vernier's knob: a plated ring behind a moulded head, the head
      // domed toward the hand
      const kb = KD.Bag(), ring = KD.Bag();
      KD.revolve(ring, [0, 0, 0.016], [0, 0, -1], [[0.008, 0], [0.014, 0.001], [0.014, 0.007], [0.010, 0.008]], 20, false);
      KD.revolve(kb, [0, 0, 0.008], [0, 0, -1], [[0.010, 0], [0.024, 0.004], [0.026, 0.014], [0.024, 0.026], [0.016, 0.032], [0, 0.034]], 24, false);
      kb.mesh(gT, M.knob); ring.mesh(gT, M.plated);
    } else {
      const k = new THREE.Mesh(
        new THREE.CylinderGeometry(0.026, 0.026, 0.030, 14), M.knob);
      k.rotation.x = Math.PI / 2;
      gT.add(k);
    }
    if (!first) first = gT;
  }
  // THE KNOB IS IN THE FIST (G279): the axis was the ROD's, which put the
  // hand's width along it and the fingers hanging down beside the knob,
  // palm to the side. A push-pull knob is taken from behind with the
  // fingers curled over its top and the thumb round its side — the axis
  // the hand wraps is lateral, the wrist continues the forearm, and the
  // knob's own centre (the head runs z +0.008 .. -0.026) sits in the palm.
  return { obj: gripAt(first, [0, 0.004, -0.008], [1, 0, 0], 0.015),
           label: 'throttle (push-pull)', twinDx: rods.length > 1 ? rods[1][2] : 0 };
}
// THE CONSOLE BOX IS A SIDE-BY-SIDE FITTING (user 2026-08-19): with one
// seat across the cabin there is nowhere for it to stand — a single or
// tandem cockpit gets the THROTTLE QUADRANT ALONE, on its own pedestal
// off the floor. `box` says which case this is.
// WS-497 (the user 22 Dec: "the central console is useless as it is, require sizing"): THE BOX'S SIZE. conFit 1 sizes
// it to the cabin - its width the gap between the two front seats' inner edges less 3 cm a side (12-45 cm), its top
// 55 % of the way from the squab up to the dash's lip, its length from the seat back to 2 cm short of the dash; conW /
// conH / conL (metres) set each outright, conZ moves it fore and aft. Every row ABSENT at 0: the 21 x 26 cm box of
// before, byte for byte. The size is left on the anchor (A.console) for the controls that stand on its top
function consoleDims(A, P, seats) {
  const W0 = 0.21, z00 = A.zBack + 0.04, L0 = Math.min(A.zDash - 0.02, z00 + 0.85) - z00, H0 = 0.26;
  const fit = !!Math.round(+P.conFit || 0);
  let w = W0, h = H0, z0 = z00, L = L0, gap = null;
  if (fit) {
    const pl = (seats || []).find(s2 => s2.pilot), fr = pl ? (seats || []).filter(s2 => s2 !== pl && Math.abs(s2.zBack - pl.zBack) < 0.15 && Math.sign(s2.x || 0) !== Math.sign(pl.x || 0)) : [];
    const inner = s2 => Math.abs(+s2.x || 0) - (+s2.hw || 0.23);
    if (pl && fr.length) { gap = inner(pl) + inner(fr[0]); w = Math.max(0.12, Math.min(0.45, gap - 0.06)); }
    const zm = (z00 + z00 + L0) / 2, yF = A.floorAt(zm), squab = pl && isFinite(pl.panY) ? pl.panY : yF + 0.30;
    if (A.dashLip != null && isFinite(A.dashLip)) h = Math.max(0.10, Math.min(0.60, squab + 0.55 * (A.dashLip - squab) - yF));
    z0 = pl && isFinite(pl.zBack) ? pl.zBack : A.zBack;
    L = Math.max(0.20, (A.zDash - 0.02) - z0);
  }
  if (+P.conW > 0) w = +P.conW;
  if (+P.conH > 0) h = +P.conH;
  if (+P.conL > 0) L = +P.conL;
  z0 += +P.conZ || 0;
  const sized = fit || +P.conW > 0 || +P.conH > 0 || +P.conL > 0 || !!(+P.conZ);
  if (!sized) return { w: W0, h: H0, z0: z00, z1: Math.min(A.zDash - 0.02, z00 + 0.85), sized };   // (the old numbers, exactly)
  // (A0 22 Dec: fitted between seats that nearly touch - a gap under 15 cm - the box would be a useless strip in the
  //  cushions: the fit leaves it OFF; a width set outright still draws it)
  const off = fit && gap != null && gap < 0.15 && !(+P.conW > 0);
  return { w, h, z0, z1: z0 + L, sized, gap, off };
}
function buildConsole(g0, A, P, cx, withQuadrant, box, seats) {
  const CD = consoleDims(A, P, seats);
  const z0 = CD.z0, z1 = CD.z1;
  const h = CD.h;
  const yF = A.floorAt((z0 + z1) / 2);
  // (the shell's half width and its insets, from the width: at 21 cm exactly the old 0.105 / 0.085 / 0.078 / 0.075 / 0.095)
  // (unsized: the old constants themselves, not a sum that rounds a bit off them)
  const chw = CD.sized ? CD.w / 2 : 0.105, i1 = CD.sized ? chw - 0.020 : 0.085, i2 = CD.sized ? chw - 0.027 : 0.078,
        i3 = CD.sized ? chw - 0.030 : 0.075, i4 = CD.sized ? chw - 0.010 : 0.095, i3b = CD.sized ? i3 - 0.015 : 0.060;
  const zTop = CD.sized ? Math.min(0.20, 0.25 * (z1 - z0)) : 0.20;
  A.conGap = CD.gap != null ? CD.gap : null;              // (the seats' gap the fit read, for the gate)
  if (CD.off) box = false;                                // (fitted between seats with no room: no box, the quadrant floats as without one)
  if (box) A.console = { cx, y: yF + h + 0.004, z0, z1, hw: chw };
  if (box) {
    const KC = window.GEAR_KIT;
    if (KC) {
      // THE PEDESTAL (4f, the user: "the central console remains very, very
      // basic"): a moulded shell swept along the tunnel with chamfered
      // shoulders, a brushed top plate in the dash's own metal let into it,
      // a leather-topped armrest pad at the aft end, a plated trim strip
      // along each shoulder
      const shell = KC.Bag(), top = KC.Bag(), pad = KC.Bag(), trim = KC.Bag();
      KC.sweep(shell, [[cx, yF, z0], [cx, yF, z1]],
        () => [[-chw, 0], [chw, 0], [chw, h - 0.030], [i1, h], [-i1, h], [-chw, h - 0.030]], true, [0, 1, 0]);
      KC.sweep(top, [[cx, yF + h + 0.002, z0 + zTop], [cx, yF + h + 0.002, z1 - 0.03]],
        () => [[-i2, -0.002], [i2, -0.002], [i2, 0.002], [-i2, 0.002]], true, [0, 1, 0]);
      KC.sweep(pad, [[cx, yF + h + 0.002, z0 + 0.02], [cx, yF + h + 0.002, z0 + (CD.sized ? zTop - 0.01 : 0.19)]],
        () => [[-i3, 0], [i3, 0], [i3, 0.030], [i3b, 0.038], [-i3b, 0.038], [-i3, 0.030]], true, [0, 1, 0]);
      for (const sd of [-1, 1])
        KC.sweep(trim, [[cx + sd * i4, yF + h - 0.015, z0], [cx + sd * i4, yF + h - 0.015, z1]], () => KC.secRound(0.004, 8), true);
      shell.mesh(g0, M.console); top.mesh(g0, M.plateAl); pad.mesh(g0, M.hide); trim.mesh(g0, M.plated);
    } else {
      boxAt(g0, M.console, [cx, yF + h / 2, (z0 + z1) / 2], [CD.sized ? 2 * chw - 0.02 : 0.19, h, z1 - z0]);
      boxAt(g0, M.dark, [cx, yF + h + 0.012, (z0 + z1) / 2], [CD.sized ? 2 * chw - 0.05 : 0.16, 0.024, (z1 - z0) * 0.9]);
    }
  }
  if (!withQuadrant) return null;
  const g = ctlShift(g0, P, 'thrX', 'thrY', 'thrZ');
  const zQ = CD.sized ? Math.min(z0 + 0.30, z1 - 0.09) : z0 + 0.30;
  // NO PEDESTAL (user 2026-08-19): without the console the quadrant and
  // its small box simply float — the mounting is not the point here
  const yQ = box ? yF + h + 0.02 : A.floorAt(zQ) + 0.30;
  const LT = P.thrLen != null ? P.thrLen : 0.16;
  const piv = [cx, yQ + 0.02, zQ - 0.02];
  const kn = _off3(piv, _nrm3([0, 0.17, 0.07]), LT);
  const KQ = window.GEAR_KIT;
  if (KQ) {
    // the quadrant box: two cast cheeks with the lever's arc between them
    const q = KQ.Bag();
    for (const sd of [-1, 1])
      KQ.sweep(q, [[cx + sd * 0.030, yQ, zQ], [cx + sd * 0.036, yQ, zQ]],
        () => [[-0.075, -0.010], [0.075, -0.010], [0.075, 0.050], [0.045, 0.068], [-0.045, 0.068], [-0.075, 0.050]], true, [0, 1, 0]);
    KQ.sweep(q, [[cx - 0.030, yQ, zQ], [cx + 0.030, yQ, zQ]], () => [[-0.075, -0.010], [0.075, -0.010], [0.075, 0.010], [-0.075, 0.010]], true, [0, 1, 0]);
    q.mesh(g, M.cast);
  } else boxAt(g, M.ctrl, [cx, yQ + 0.03, zQ], [0.075, 0.06, 0.15]);
  // the quadrant lever swings like the wall one (live crew)
  // G446 (A3): a twin gets two levers between the cheeks, 24 mm apart, each on its engine's
  // drive (the wall lever's rule); the boss is one across the box either way
  const twin = twinEngines(P);
  const levers = twin ? [['edCtl_throttle', 'thr0', -0.012], ['edCtl_throttle2', 'thr1', 0.012]] : [['edCtl_throttle', 'thr', 0]];
  levers.push(...moreLevers(P, i => i === 2 ? -0.034 : 0.034)); onEngines(P, levers);   // (the three's and the four's, outside the pair)
  const hw = twin ? 0.009 : 0.012;
  let gT = null, K = null;
  for (const [nm, drv, dx] of levers) {
    const pv = [piv[0] + dx, piv[1], piv[2]];
    const gL = movingAt(g, nm, pv, [1, 0, 0], drv, 1, THR_ARC);
    const KL = inG(gL, [kn[0] + dx, kn[1], kn[2]]);
    if (KQ) {
      const lev = KQ.Bag(), boss = KQ.Bag(), kb = KQ.Bag();
      KQ.sweep(lev, [[0, 0, 0], KL], () => [[-hw, -0.004], [hw, -0.004], [hw, 0.004], [-hw, 0.004]], true, [1, 0, 0]);
      if (!gT) KQ.revolve(boss, [-dx, 0, 0], [1, 0, 0], [[0.011, -0.038], [0.011, 0.038], [0, 0.038]], 16, true);
      KQ.revolve(kb, KL, _nrm3([kn[0] - piv[0], kn[1] - piv[1], kn[2] - piv[2]]), ballProf(twin ? 0.020 : 0.024, 0.011), 36, true);
      lev.mesh(gL, M.frame); boss.mesh(gL, M.plated); kb.mesh(gL, M.ball);
    } else { tube(gL, M.metal, [0, 0, 0], KL, 0.008); ballAt(gL, M.knob, KL, 0.024); }
    if (!gT) { gT = gL; K = KL; }
  }
  // held from above like the wall lever's ball (G279): the pivot's axis,
  // through the ball's centre (G3700 HANDS)
  return { obj: gripAt(gT, [K[0], K[1], K[2]], [1, 0, 0], twin ? 0.020 : 0.024),
           label: 'throttle (quadrant)' };
}

// ---------------------------------------------------------------------------
// FOUR MORE CONTROLS (G318, the user: "go ahead with the flap lever, brake
// and fuel selector and trim wheel. The trim wheel can be placed on the left
// side. Take references of a simple one, like on the piper cub"). Each is a
// moving part on the crew's `movingAt` contract, so the join carries it and
// the flight poses it off the linkage: the flap lever on `flap` (the input's
// notches), the brake on `brake` (a pull, so a slide), the fuel selector on
// `fuel` (the cockpit's own state, 0 OFF / 1 R / 2 L / 3 BOTH, the tape's
// order), the trim wheel on `trim` (the input's bias, -0.5 .. 0.5). The
// tapes the user drew for the flaps and the selector are stuck beside them
// through the panel layer's `tape` (CAGE_PANEL.tape), on the surface each
// stands on.
// ---------------------------------------------------------------------------
const tapeOn = (parent, name, w, p, ry) => {
  const PN = window.CAGE_PANEL;
  if (!PN || !PN.tape) return null;
  const m = PN.tape(name, w);
  if (!m) return null;
  m.position.set(p[0], p[1], p[2]);
  m.rotation.y = ry || 0;
  parent.add(m);
  return m;
};
// THE FLAP LEVER: a cast quadrant on the floor with a toothed arc, and a
// tube lever with a moulded grip and a release button on its head. Between
// the seats side by side, on the pilot's right otherwise; forward-and-up
// at flaps up, pulled aft as they come down.
function buildFlapLever(g0, A, P, sx, seat, sbs) {
  const K = window.GEAR_KIT;
  if (!K) return null;
  // T2.3 (18): the lever's two axes on the floor — the in/out and fore/aft
  // rows move its default spot; the height follows the floor at the new
  // station (a sloped keel), and the base plate stays inside the wall
  let x = (sbs ? 0 : sx - Math.sign(sx || 1) * 0.30) + (+P.flapX || 0);
  let z = (seat ? seat.szc : A.zBack + 0.20) + 0.30 + (+P.flapZ || 0);
  let y0 = A.floorAt(z) + 0.004;
  // WS-497: ON THE CONSOLE (flapCon 1, a side-by-side cabin with its box): its top, on the centre line, the fore / aft
  // row along it (ABSENT at 0: the floor, as before)
  const onCon = !!Math.round(+P.flapCon || 0) && A.console;
  if (onCon) {
    const C = A.console;
    x = C.cx + (+P.flapX || 0);
    z = Math.max(C.z0 + 0.06, Math.min(C.z1 - 0.06, (seat ? seat.szc : C.z0 + 0.20) + 0.30 + (+P.flapZ || 0)));
    y0 = C.y;
  }
  if (A.wallAt && !onCon) {
    const w = Math.abs(A.wallAt(Math.sign(x || 1), y0 + 0.05, z) || 0) - 0.05;
    if (w > 0.05) x = Math.max(-w, Math.min(w, x));
  }
  const piv = [x, y0 + 0.040, z];
  const cheek = K.Bag(), teeth = K.Bag();
  // the base plate and two cheeks, the arc cut as a row of teeth on the
  // pilot's side
  K.sweep(cheek, [[x, y0, z], [x, y0 + 0.006, z]],
    () => [[-0.045, -0.055], [0.045, -0.055], [0.045, 0.045], [-0.045, 0.045]], true, [0, 0, 1]);
  for (const sd of [-1, 1])
    K.sweep(cheek, [[x + sd * 0.014, y0, z], [x + sd * 0.019, y0, z]],
      () => [[0, -0.045], [0.062, -0.045], [0.078, 0.010], [0.062, 0.045], [0, 0.045]], true, [0, 1, 0]);   // (u up, v fore-aft)
  for (let i = 0; i < 4; i++) {
    const a = (-38 + i * 25) * D2R;
    const p = [x + Math.sign(sx || 1) * 0.021, piv[1] + 0.062 * Math.cos(a), piv[2] + 0.062 * Math.sin(a)];
    K.boxIn(teeth, p, [0.003, 0.004, 0.004], [1, 0, 0], [0, Math.cos(a), Math.sin(a)], [0, -Math.sin(a), Math.cos(a)]);
  }
  cheek.mesh(g0, M.cast); teeth.mesh(g0, M.plated);
  // the lever swings about the lateral pin: flaps up = up-and-forward
  const gL = movingAt(g0, 'edCtl_flap', piv, [1, 0, 0], 'flap', -1, 1.05);
  const lev = K.Bag(), grip = K.Bag(), btn = K.Bag(), pin = K.Bag();
  const up = _nrm3([0, Math.cos(38 * D2R), Math.sin(38 * D2R)]);
  K.revolve(pin, [-0.020, 0, 0], [1, 0, 0], [[0.006, 0], [0.006, 0.040], [0, 0.040]], 12, true);
  K.revolve(lev, [0, 0, 0], up, [[0.0055, 0], [0.0055, 0.26]], 14, true);
  K.revolve(grip, _off3([0, 0, 0], up, 0.25), up,
    [[0.0055, 0], [0.012, 0.006], [0.013, 0.030], [0.012, 0.060], [0.009, 0.072], [0, 0.076]], 20, false);
  K.revolve(btn, _off3([0, 0, 0], up, 0.322), up, [[0.005, 0], [0.005, 0.005], [0, 0.007]], 12, false);
  pin.mesh(gL, M.plated); lev.mesh(gL, M.frame); grip.mesh(gL, M.grip); btn.mesh(gL, M.ptt);
  // the tape on the cheek that faces the pilot
  const sd = Math.sign(sx || 1);
  tapeOn(g0, 'Flaps', 0.040, [x + sd * 0.0205, y0 + 0.030, z - 0.010], sd > 0 ? -Math.PI / 2 : Math.PI / 2);
  return { obj: gL, label: 'flap lever' };
}
// THE AIRBRAKE HANDLE (the user, 15 Nov, the LS4: "We can model airbrakes, along with their dashboard control"): a
// sailplane's blue handle on the LEFT wall by the pilot's knee - a tube on a pivot in a small bracket, a blue grip at
// its head, forward with the brakes in and pulled aft as they come out (ctl.airbrake 0..1, ~70 deg of swing). Only on
// a build with airbrakes (the wing's wgBrake row).
// `left` (16 Nov 2026, the LS4 - the user: "ensure that the pedals and the controls and all that stuff do not poke
// through"): a sailplane's handle is on the LEFT wall, under the pilot's left hand (the stick in the right) - the
// side when the build has no throttle there (the caller's); else the right wall, the throttle's hand kept free. The
// wall is read at the BRACKET's own heights (its foot 7 cm over the floor, where a round belly is narrowest - it was
// read at 12 cm and the bracket stood 16 mm through the LS4's skin), 3 cm inboard of the narrower
function buildAirbrakeHandle(g0, A, P, sx, seat, left) {
  const K = window.GEAR_KIT;
  if (!K || !+P.wgBrake) return null;
  const s = left ? 1 : -1;
  // (16 Nov 2026: 0.28 m ahead of the squab is an upright pilot's reach; a sailplane's back reclined 48 deg puts the
  //  shoulder ~0.3 m further aft and the LS4's knob stood 0.85 m from it - the reach shortens with the back's recline)
  const rake = (P.seatRake != null ? +P.seatRake : 13) * D2R;
  const z = (seat ? seat.szc : A.zBack + 0.20) + 0.28 - 0.40 * Math.sin(Math.max(0, rake));
  const y0 = A.floorAt(z) + 0.004;
  let x = s * (Math.abs(sx || 0) + 0.22);
  {
    const wOf = y => Math.abs((A.wallIn && A.wallIn(s, y, z)) || (A.wallAt && A.wallAt(s, y, z)) || 0);
    const w = Math.min(wOf(y0 + 0.07), wOf(y0 + 0.13)) - 0.03;
    if (w > 0.05) x = s * w;
  }
  const piv = [x, y0 + 0.10, z];
  const br = K.Bag();
  K.sweep(br, [[x, y0 + 0.07, z], [x, y0 + 0.13, z]],
    () => [[-0.012, -0.03], [0.012, -0.03], [0.012, 0.03], [-0.012, 0.03]], true, [0, 0, 1]);
  // WS-241: THE WHEEL BRAKE ON THE HANDLE'S END OF TRAVEL (the sailplane's drum, GEAR_GEN.brakeModel 'sail'): the cam
  // plate on the bracket's aft face the handle's heel bears on when pulled fully aft, the cable's stop under it, and the
  // cable down to the floor and aft along it to the wheel box's fairlead (the drum's lever is drawn on the wheel)
  const BRK = crewBrake(P);
  if (BRK && BRK.kind === 'sail') {
    const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
    K.boxIn(br, [x, y0 + 0.088, z - 0.016], [0.010, 0.016, 0.004], X, Y, Z);                 // the cam plate
    K.boxIn(br, [x, y0 + 0.064, z - 0.014], [0.006, 0.006, 0.006], X, Y, Z);                 // the cable's stop
    const xi = x - s * 0.02, zE = z - 0.42, fl0 = (xx, zz) => liftOut(A, xx, A.floorAt(zz), zz, 0.004) + 0.008;
    const pts = [[x, y0 + 0.058, z - 0.014], [x, y0 + 0.030, z - 0.030], [xi, fl0(xi, z - 0.08), z - 0.08],
                 [xi, fl0(xi, z - 0.25), z - 0.25], [xi, fl0(xi, zE), zE]];
    K.sweep(br, pts, () => K.secRound(0.0016, 6), true);                                       // (in the bracket's bag: no new draw)
    K.boxIn(br, [xi, fl0(xi, zE) - 0.002, zE - 0.008], [0.009, 0.007, 0.010], X, Y, Z);       // the fairlead
  }
  br.mesh(g0, M.cast);
  const gH = movingAt(g0, 'edCtl_airbrake', piv, [1, 0, 0], 'airbrake', -1, 1.2);
  const lev = K.Bag(), grip = K.Bag();
  const up = _nrm3([0, Math.cos(25 * D2R), Math.sin(25 * D2R)]);
  K.revolve(lev, [0, 0, 0], up, [[0.005, 0], [0.005, 0.20]], 12, true);
  K.revolve(grip, _off3([0, 0, 0], up, 0.19), up,
    [[0.005, 0], [0.013, 0.008], [0.014, 0.040], [0.012, 0.060], [0, 0.066]], 18, false);
  lev.mesh(gH, M.plated); grip.mesh(gH, M.brk);
  tapeOn(g0, 'Airbrakes', 0.040, [x - s * 0.016, y0 + 0.10, z - 0.04], -s * Math.PI / 2);
  // the knob, a grip the free hand can take (the knob's axis, its 13 mm radius - gripAt, G3700 HANDS)
  return { obj: gripAt(gH, _off3([0, 0, 0], up, 0.225), up, 0.013), label: 'airbrake handle', job: 'airbrake' };
}
// THE OVERHEAD CONSOLE (CABIN-INTERIOR G1, the user 2-3 Nov: the cabin's top half, "what you see through windows";
// the first cut, 3 Nov 08:40). A shallow moulded pod on the ceiling's centreline just forward of the front row's
// heads - the 172's and every light twin's: two eyeball vents forward, two reading-lamp seats aft, one each side.
// THE LAMPS LAND ON IT: its seats go out on the anchors (A.ohc) and the light layer's console rung puts the front
// row's lamps there (the flood on the pilot's side), so part 2's cabin lamp sits on a real fitting. The ceiling is
// the sheet's own (the lowest downward liner / headliner / roof face over the station). A closed cabin only, and
// never under glass: a skylight or a canopy over the station draws no console. Off by default (an absent row). The
// pod is the crew's dark moulding and its vents the same: buckets the cabin already has, no new draw call.
function buildOverheadConsole(gRoot, A, P, mesh, front) {
  A.ohc = null;
  if (!+P.ohConsoleOn || !front.length || Math.round(+P.canopy || 0) !== 0) return null;
  if (!mesh || !mesh.V || !mesh.F || !(A.roofY > A.waistY)) return null;
  const K = window.GEAR_KIT;
  if (!K) return null;
  const k = A.k, V = mesh.V;
  const zS = front.reduce((a, s) => a + s.zBack, 0) / front.length;
  const ROOF = new Set(['ceilingLoop', 'body', 'plywood', 'cloth', 'composite', 'toele', 'waistband', 'headliner']);
  const GL = new Set(['windshield', 'pilotWindow', 'pasengerWindow', 'drawnPane', 'skyWindows']);
  const mid = (A.waistY + A.roofY) / 2;
  // ITS FRONT IS THE WINDSCREEN'S HEADER: the pod starts 3 cm aft of the windscreen's aft-most edge on the centreline
  // (a raked screen reaches back over the front row's heads - the twin's by 30 cm), and never more than 47 cm ahead
  // of the seat backs
  let zWs = Infinity;
  for (const f of mesh.F) {
    if (f.m !== 'windshield') continue;
    for (const vi of f.v) { const q = V[vi]; if (q[1] * k > mid && Math.abs(q[0] * k) < 0.25) zWs = Math.min(zWs, q[2] * k); }
  }
  const LEN = 0.30, W = front.length > 1 ? 0.21 : 0.16, D = 0.045;
  const zc = Math.min(zS + 0.47, isFinite(zWs) ? zWs - 0.03 : Infinity) - LEN / 2;
  // THE CEILING UNDER EVERY POINT OF THE POD (CABIN-SHOTS, 3 Nov: one flat top at the lowest roof face's centroid,
  // on the twin's roof falling to its raked screen, put the pod's nose 1.0 cm out through the skin - a black slot on
  // the roof from outside - and left a 3.8 cm gap under the headliner aft; the Cub's nose 1.0 cm out too). A ray
  // straight up at (x, z) meets the sheet's roof faces: the lowest is the liner, the next the skin over it. The pod's
  // top sits 4 mm into the liner, never more than halfway to the skin (the twin's nose has 7 mm between them); with
  // no liner (the skin alone) it stops 2 mm under the skin.
  const tris = [];
  for (const f of mesh.F) {
    if (f.v.length < 3) continue;
    let cx = 0, cy = 0, cz = 0;
    for (const vi of f.v) { cx += V[vi][0]; cy += V[vi][1]; cz += V[vi][2]; }
    cx *= k / f.v.length; cy *= k / f.v.length; cz *= k / f.v.length;
    if (cy < mid) continue;
    if (GL.has(f.m)) {                                      // glass over the station: no console
      if (Math.abs(cx) < W / 2 + 0.06 && Math.abs(cz - zc) < LEN / 2 + 0.06) return null;
      continue;
    }
    if (!ROOF.has(f.m) || Math.abs(cx) > W / 2 + 0.10 || Math.abs(cz - zc) > LEN / 2 + 0.10) continue;
    const q = f.v.map(vi => [V[vi][0] * k, V[vi][1] * k, V[vi][2] * k]);
    for (let n = 1; n + 1 < q.length; n++) tris.push([q[0], q[n], q[n + 1]]);
  }
  const yTop = (x, z) => {
    const ys = [];
    for (const [a, b, c] of tris) {
      const dd = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
      if (Math.abs(dd) < 1e-12) continue;
      const l1 = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / dd;
      const l2 = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / dd;
      if (l1 < -1e-6 || l2 < -1e-6 || l1 + l2 > 1 + 1e-6) continue;
      const y = l1 * a[1] + l2 * b[1] + (1 - l1 - l2) * c[1];
      if (y > mid) ys.push(y);
    }
    if (!ys.length) return NaN;
    ys.sort((p, q) => p - q);
    const yIn = ys[0], yOut = ys.find(y => y > yIn + 0.0015);
    return yOut == null ? yIn - 0.002 : yIn + Math.min(0.004, 0.5 * (yOut - yIn));
  };
  // the pod: a rounded section lofted fore and aft, easing to the ceiling at both ends (a moulding, not a box);
  // every point of its top on the ceiling over it, so it is closed against the liner from every view
  const pod = K.Bag(), NS = 12, NU = 10, LAMP_R = 0.019;
  const ease = t => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * t - 1), 4)), 0.25);
  const zOf = i => zc + LEN / 2 - (i / NS) * LEN;
  const topC = [];
  for (let i = 0; i <= NS; i++) { const y = yTop(0, zOf(i)); if (!isFinite(y)) return null; topC.push(y); }
  const topAt = (x, z) => {                                 // the ceiling at (x, z), or the centreline's under a miss
    const y = yTop(x, z);
    if (isFinite(y)) return y;
    const u = Math.max(0, Math.min(NS, (zc + LEN / 2 - z) / LEN * NS)), i0 = Math.min(NS - 1, Math.floor(u));
    return topC[i0] + (topC[i0 + 1] - topC[i0]) * (u - i0);
  };
  const rows = [];
  for (let i = 0; i <= NS; i++) {
    const t = i / NS, e = ease(t), z = zOf(i), hw = (W / 2) * e, d = D * Math.sqrt(e);
    const r = [];
    for (let j = 0; j <= NU; j++) {
      const th = Math.PI * j / NU;                          // 0 at +x, PI at -x, through the bottom
      const cs = Math.cos(th), sn = Math.sin(th);
      const sx = Math.sign(cs) * Math.pow(Math.abs(cs), 0.6), sy = Math.pow(sn, 0.6);
      r.push(pod.v([hw * sx, topAt(hw * sx, z) - (d + 0.004) * sy, z]));
    }
    rows.push(r);
  }
  for (let i = 0; i < NS; i++) for (let j = 0; j < NU; j++)
    pod.quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]);
  // the top, closed against the liner along the centreline (one spine point a row)
  const spine = topC.map((y, i) => pod.v([0, y, zOf(i)]));
  for (let i = 0; i < NS; i++) {
    pod.quad(spine[i], spine[i + 1], rows[i + 1][0], rows[i][0]);
    pod.quad(spine[i + 1], spine[i], rows[i][NU], rows[i + 1][NU]);
  }
  // the pod's underside at (z, x): the section's own depth there (|x| across the half-width gives the angle)
  const bot = (z, x = 0) => {
    const e = ease((zc + LEN / 2 - z) / LEN), hw = (W / 2) * e;
    const ax = hw > 1e-6 ? Math.min(1, Math.abs(x) / hw) : 0;
    const cs = Math.pow(ax, 1 / 0.6), sy = Math.pow(Math.sqrt(Math.max(0, 1 - cs * cs)), 0.6);
    return topAt(x, z) - (D * Math.sqrt(e) + 0.004) * sy;
  };
  // the two eyeball vents forward (a bezel ring and the ball in it), the lamps' bezels aft
  const fit = K.Bag();
  const xs = front.length > 1 ? [0.052, -0.052] : [0];
  const ring = (x, z, r0, r1, h) => {
    const y = bot(z, x), N = 14, a = [], b = [];
    for (let n = 0; n < N; n++) {
      const t = 2 * Math.PI * n / N, cx = Math.cos(t), cz = Math.sin(t);
      a.push(fit.v([x + cx * r1, y + 0.002, z + cz * r1]));
      b.push(fit.v([x + cx * r0, y - h, z + cz * r0]));
    }
    for (let n = 0; n < N; n++) fit.quad(a[n], a[(n + 1) % N], b[(n + 1) % N], b[n]);
    const c = fit.v([x, y - h, z]);
    for (let n = 0; n < N; n++) fit.tri(b[n], b[(n + 1) % N], c);
  };
  for (const x of xs) ring(x, zc + 0.075, 0.016, 0.022, 0.012);    // the vents' bezels and balls
  for (const x of xs) ring(x, zc - 0.075, LAMP_R + 0.001, LAMP_R + 0.007, 0.003);  // the reading lamps' bezels (the lamp sits in it)
  const g = new THREE.Group();
  g.name = 'edOhConsole';
  gRoot.add(g);
  pod.mesh(g, M.dark); fit.mesh(g, M.dark);
  A.ohc = { zSeat: zS, r: LAMP_R,
            seats: xs.map(x => ({ sd: Math.abs(x) < 0.01 ? 0 : Math.sign(x), p: [x, bot(zc - 0.075, x) - 0.003, zc - 0.075] })) };
  return A.ohc;
}
// WS-241 (the user via A0, 7 Dec: "professional 3d models for the brake systems ... in the cockpit"): THE BRAKES'
// CONTROL as built - GEAR_GEN.brakeModel, the one reading of the rows (brkHold / whBrake, brkCtl, brkLine): toe brakes
// (a master cylinder on each rudder pedal, buildPedals), heel brakes (a heel pedal behind each, buildPedals), a hand
// lever (buildHandBrake), the sailplane's handle (buildAirbrakeHandle). Null: no brakes on the mains, a car's, or no
// gear module loaded
function crewBrake(P) {
  const GG = typeof window !== 'undefined' && window.GEAR_GEN;
  if (!GG || !GG.brakeModel) return null;
  const B = GG.brakeModel(P);
  return B.on && B.kind !== 'car' ? B : null;
}
// WS-494: THE PARKING BRAKE KNOB'S COUNTERPART - brakes on the mains (brakeModel on: the mains have wheels and
// brakes), not the sailplane's drum; without the gear module (the bench) the knob stays, as it always did
function crewParkKnob(P) {
  const GG = typeof window !== 'undefined' && window.GEAR_GEN;
  if (!GG || !GG.brakeModel) return true;
  const B = GG.brakeModel(P);
  return !!(B.on && B.kind !== 'sail');
}
// WS-494: THE FUEL SELECTOR'S COUNTERPART - fuel: the game's spec (GARAGE_SPEC) says what the energy is; a battery pack
// has no fuel valve (the pack's POWER key is its switch). No spec (the bench): fuel, as before
function crewBattery() {
  try {
    const S = window.GARAGE_SPEC && window.GARAGE_SPEC.get && window.GARAGE_SPEC.get();
    return !!(S && S.energy && S.energy.kind === 'battery');
  } catch (e) { return false; }
}
// THE HAND BRAKE LEVER (brkCtl 2 on a powered build: the Jodel's, a Champ's - both mains together, no differential): a
// cast quadrant on the floor - between the seats on a side-by-side, else at the pilot's left by the wall - its pawl
// sector, the lever leaning forward at rest with its grip and the release button, a horn under the pivot and its cable
// forward along the floor to the firewall. Static, in the controls' own cast / frame / plated: no new draw
// (WS-241 BRAKEDRAW "no new draw": drawn into the pilot's pedal bags - the same three materials, static - by buildPedals;
// its own three bags only for a cockpit with no pedals)
function buildHandBrake(g0, A, P, pilot, sbs) {
  const K = window.GEAR_KIT;
  if (!K) return null;
  const B = { cast: K.Bag(), frame: K.Bag(), plated: K.Bag() };
  if (!drawHandBrake(A, P, pilot, sbs, B)) return null;
  B.cast.mesh(g0, M.cast); B.frame.mesh(g0, M.frame); B.plated.mesh(g0, M.plated);
  if (B.grip) spotAt(g0, 'hbrake', B.grip);                 // WS-493: its grip, a pick for the flight
  return { obj: null, label: 'hand brake' };
}
function drawHandBrake(A, P, pilot, sbs, B) {
  const K = window.GEAR_KIT, BK = crewBrake(P);
  if (!K || !BK || BK.ctl !== 2 || BK.kind === 'sail') return false;
  const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
  const px = pilot ? +pilot.x || 0 : 0;
  const z = (pilot && pilot.szc != null ? pilot.szc : A.zBack + 0.20) + 0.12;
  let x = sbs && Math.abs(px) > 0.05 ? 0 : px + 0.25;
  if (x !== 0) {
    const sd = Math.sign(x), wOf = y => Math.abs((A.wallIn && A.wallIn(sd, y, z)) || (A.wallAt && A.wallAt(sd, y, z)) || 0);
    const w = Math.min(wOf(A.floorAt(z) + 0.05), wOf(A.floorAt(z) + 0.15)) - 0.035;
    if (w > 0.05 && Math.abs(x) > w) x = sd * w;
  }
  let yF = liftOut(A, x, A.floorAt(z), z, 0.02);
  // WS-497: the lever's own place - on the console's top (hbCon 1, where there is a box), and the three offsets (hbX /
  // hbY / hbZ: +x the pilot's left, +y up, +z forward), each ABSENT at 0: where it always stood
  let zz = z;
  if (Math.round(+P.hbCon || 0) && A.console) { x = A.console.cx; yF = A.console.y; zz = Math.max(A.console.z0 + 0.06, Math.min(A.console.z1 - 0.06, z)); }
  x += +P.hbX || 0; yF += +P.hbY || 0; zz += +P.hbZ || 0;
  return drawHandBrakeAt(A, P, B, x, yF, zz);
}
function drawHandBrakeAt(A, P, B, x, yF, z) {
  const K = window.GEAR_KIT;
  const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
  const { cast, frame, plated } = B;
  K.boxIn(cast, [x, yF + 0.004, z], [0.017, 0.004, 0.048], X, Y, Z);                                  // its foot
  for (const s of [-1, 1]) K.boxIn(cast, [x + s * 0.0095, yF + 0.032, z], [0.0025, 0.028, 0.032], X, Y, Z);   // the cheeks
  for (const dz of [-0.036, 0.036]) K.bolt(plated, [x, yF + 0.009, z + dz], [0, -1, 0], 0.0035, 0.010);
  const piv = [x, yF + 0.034, z];
  for (let k = 0; k < 7; k++) {                                                                         // the pawl's sector
    const a = (-25 + k * 9) * D2R;
    K.boxIn(cast, [x, piv[1] + 0.030 * Math.cos(a), piv[2] - 0.030 * Math.sin(a)], [0.006, 0.0025, 0.0018], X, Y, Z);
  }
  K.revolve(plated, [x - 0.014, piv[1], piv[2]], X, [[0.0042, 0], [0.0042, 0.028]], 8, true);          // the pivot pin
  const ang = 35 * D2R, Lh = 0.24, dir = [0, Math.cos(ang), Math.sin(ang)], tip = K.add(piv, K.mul(dir, Lh));
  K.revolve(frame, piv, dir, [[0.0085, -0.008], [0.0085, Lh - 0.085]], 12, true);                     // the lever
  K.revolve(plated, K.add(piv, K.mul(dir, Lh - 0.088)), dir, [[0.0095, 0], [0.0115, 0.010], [0.0115, 0.080],
                                                               [0.0085, 0.088], [0, 0.088]], 14);     // its grip
  K.revolve(plated, K.add(tip, K.mul(dir, -0.002)), dir, [[0.0055, 0], [0.0055, 0.008], [0, 0.009]], 10);   // the release
  B.grip = K.add(piv, K.mul(dir, Lh - 0.044));                                                         // (WS-493: the grip's middle)
  const horn = [x, piv[1] - 0.022, piv[2] + 0.010];
  K.lug(frame, horn, X, [0, -1, 0.4], 0.0042, 0.004, 0.020);
  const onFire = A.zFire != null && A.zFire > z + 0.10, zE = onFire ? A.zFire - 0.008 : z + 0.45;
  const fl0 = zz => { const b = A.bellyAt ? A.bellyAt(x, zz) : null;
    return liftOut(A, x, Math.max(A.floorAt(zz), b != null ? b + 0.012 : -Infinity), zz, 0.004) + 0.010; };
  const pts = [horn, [x, fl0(z + 0.06), z + 0.06]];
  for (let i = 1; i <= 4; i++) { const zz = z + 0.06 + (zE - z - 0.06) * i / 4; pts.push([x, fl0(zz), zz]); }
  K.sweep(frame, pts, () => K.secRound(0.0016, 6), true);
  K.boxIn(cast, [x, fl0(zE) + 0.002, zE], [0.010, 0.010, 0.006], X, Y, Z);                            // the fairlead
  return true;
}
// THE BRAKE: a pull knob under the dash on the pilot's left — a bracket
// hanging off the box, a bushing, the rod and a T handle; it slides aft.
function buildBrakeKnob(gRoot, A, P, sx) {
  return buildPullKnob(gRoot, A, P, sx, PULL_PARK);
}
// WS-496: THE PULL KNOB, the parking brake's own drawing made a kind: its rows (an offset each), its station's distance
// to the pilot's right, its part's name, drive and the T's material (the parking brake: exactly as it always was)
const PULL_PARK = { rows: ['parkX', 'parkY', 'parkZ'], dx: 0.09, name: 'edCtl_brake', drive: 'brake', mat: 'knob', label: 'brake' };
function buildPullKnob(gRoot, A, P, sx, o) {
  const K = window.GEAR_KIT;
  if (!K || A.dashLip == null || A.dashAftZ == null) return null;
  // G2791: its own place, an offset from the dash seat below (the trim
  // wheel's idiom; 0 = where it has always been)
  const g0 = ctlShift(gRoot, P, o.rows[0], o.rows[1], o.rows[2]);
  // G373: 9 cm to the pilot's RIGHT (cage −x) of the pedalier lamp's station
  // (the pilot's x), not 19 cm outboard — the dash's centre on a single seat
  const x = sx - o.dx;
  // UNDER THE DASH, ON ITS LOWER EDGE - ALWAYS (CABIN-CRAFT, the user 2 Nov: "I fear we still have the issue of the
  // handbrake placing itself in a ridiculous way. That thing always goes below the dash, attached to its lower edge").
  // The G373 net (the lowest `dash` vertex within 6 cm of x, 0-6 cm forward of the dash's aft-most point) still found
  // the ROLL's underside: the plate leans, so the aft-most point is the glareshield at the TOP, and every build hung
  // its knob 1-4 cm under the plate's top edge, among the dials (measured on the six validated builds, the C172, the
  // twin, the stock, the DC-3). The plate's own outline (A.face, the `dashFace` columns) gives its bottom edge at
  // this x and the plate's depth there: the bracket's foot is CENTRED on that edge (half under the box, half
  // behind the plate), and the knob hangs below it. Not further forward: the validated twin floatplane's header tank
  // stands 1-3 cm aft of its panel's bottom edge, and a foot 22 mm under the box stood in it (14 of the bracket's
  // 182 vertices; 6 centred - the tank's own intrusion, the energy layer's). No plate measured: the dash's lowest
  // line (dashLip - the arch's box-equivalent bottom).
  const col = A.face && A.face.at ? A.face.at(x) : null;
  const yU = col && isFinite(col.y0) ? col.y0 : A.dashLip;
  const zB = (col && isFinite(col.y0) && A.face.depthAt ? A.face.depthAt(x, col.y0) : A.dashAftZ);
  const y = yU - 0.030;
  const brk = K.Bag();
  K.sweep(brk, [[x, yU + 0.001, zB], [x, yU - 0.004, zB]],
    () => [[-0.024, -0.020], [0.024, -0.020], [0.024, 0.020], [-0.024, 0.020]], true, [0, 0, 1]);   // the foot, into the box
  K.sweep(brk, [[x, yU, zB - 0.017], [x, yU, zB - 0.023]],
    () => [[0, -0.024], [0, 0.024], [-0.052, 0.024], [-0.052, -0.024]], true, [0, 1, 0]);          // the hanging plate (u up, v lateral)
  K.revolve(brk, [x, y, zB - 0.023], [0, 0, -1], [[0.009, 0], [0.009, 0.006], [0.006, 0.008], [0, 0.008]], 16, false);   // the bushing
  brk.mesh(g0, M.cast);
  const gB = movingAt(g0, o.name, [x, y, zB - 0.023], [0, 0, 1], o.drive, 0, 0,
                      { slide: [0, 0, -0.035], slideDrive: o.drive, slideSgn: 1 });
  const rod = K.Bag(), tee = K.Bag();
  K.revolve(rod, [0, 0, 0.010], [0, 0, -1], [[0.004, 0], [0.004, 0.050]], 12, true);
  K.revolve(tee, [-0.020, 0, -0.040], [1, 0, 0], [[0.006, 0], [0.007, 0.003], [0.007, 0.037], [0.006, 0.040], [0, 0.040]], 14, true);
  rod.mesh(gB, M.plated); tee.mesh(gB, M[o.mat] || M.knob);
  return { obj: gB, label: o.label };
}
// WS-496 (the user 22 Dec: "all options requiring inside controls are modeled"): THE OPTIONS' OWN HANDLES - each a pull
// knob under the dash's lower edge, drawn ONLY with its option, a row of them to the parking brake's right (6.5 cm a
// station), each with its own three offset rows (ABSENT at 0: where the row puts it). The water rudders' (floats; blue,
// pulled = DOWN), the tailwheel lock's (a lockable tailwheel; black, pulled = OUT), the water dump's (water tanks; blue,
// pulled = OPEN), the gear's emergency extension (a retracting gear; red, pulled = blown down), the tow release (a tow
// hook; yellow). The click is the key's step (cockpit.js); the knob slides on its own reading (the linkage)
const PULLS = [
  ['wrud',    'wrDown',  'brk',  'water rudders',            (P, S) => +P.gearFloats > 0],
  ['twlock',  'twFree',  'knob', 'tailwheel lock',           (P, S) => !!(S && S.gear && (S.gear.twMode === 'lock' || (S.gear.twSwivel === true && S.gear.twMode == null)))],
  ['dump',    'dump',    'brk',  'water dump',               (P, S) => !!(S && S.water && Array.isArray(S.water.vessels) && S.water.vessels.some(v => +v.capacity > 0))],
  ['gearEmg', 'gearEmg', 'ptt',  'gear emergency extension', P => (window.CAGE_GEAR_RETRACTABLE ? !!window.CAGE_GEAR_RETRACTABLE(P) : !!(+P.gearRetract && !+P.gearFloats))],
  ['tow',     'tow',     'tow',  'tow release',              (P, S) => !!((S && S.gear && (S.gear.towHook === 'nose' || S.gear.towHook === 'cg')) || Math.round(+P.towHook || 0) > 0)],
];
function crewPulls(P) {
  let S = null;
  try { S = window.GARAGE_SPEC && window.GARAGE_SPEC.get && window.GARAGE_SPEC.get(); } catch (e) {}
  return PULLS.filter(r => { try { return !!r[4](P, S); } catch (e) { return false; } });
}
// (their stations: 6.5 cm apart, the parking brake's right first, then its left, then further out each side - only where
//  the plate's outline reaches (A.face.xMax), so a narrow sailplane panel never hangs one off its end; no outline: in order)
const PULL_DX = [0.155, -0.09, -0.155, 0.22, -0.22, 0.285, -0.285, 0.35, -0.35];
function buildPulls(gRoot, A, P, sx) {
  const out = [], rows = crewPulls(P);
  const onPlate = dx => !A.face || !isFinite(A.face.xMax) || Math.abs(sx - dx) <= A.face.xMax - 0.03;   // (the bracket's half width, 24 mm, and a little)
  const slots = PULL_DX.filter(onPlate).concat(PULL_DX.filter(dx => !onPlate(dx)));
  rows.forEach((r, i) => {
    const k = r[0];
    out.push(buildPullKnob(gRoot, A, P, sx, { rows: [k + 'X', k + 'Y', k + 'Z'], dx: slots[i], name: 'edCtl_' + k, drive: r[1], mat: r[2], label: r[3] }));
  });
  return out;
}
// THE SHOULDER'S FACE at a station (G375): the cage pass's stations for
// the side, the door's chain or the fixed one, interpolated at z — the flat
// part's x, top and bottom, in METRES; null where no shoulder runs
function shoulderFaceAt(mesh, sd, z, k, wantDoor) {
  const parts = (mesh && mesh.shoulder && mesh.shoulder.parts) || [];
  for (const p of parts) {
    if (p.side !== sd || !p.st || p.st.length < 2) continue;
    if (wantDoor != null && !!p.door !== wantDoor) continue;
    const zc = z / k, z0 = p.st[0].z, z1 = p.st[p.st.length - 1].z;
    if (zc < z0 || zc > z1) continue;
    let i = 0; while (i < p.st.length - 2 && p.st[i + 1].z < zc) i++;
    const a = p.st[i], b = p.st[i + 1], t = Math.max(0, Math.min(1, (zc - a.z) / Math.max(1e-9, b.z - a.z)));
    const F = s => s.face || { x: s.xo, yTop: s.yTop, yBot: s.yTop - s.Hc };
    const fa = F(a), fb = F(b), L = (u, v) => (u + (v - u) * t) * k;
    return { x: L(fa.x, fb.x), yTop: L(fa.yTop, fb.yTop), yBot: L(fa.yBot, fb.yBot), z0: z0 * k, z1: z1 * k, door: !!p.door };
  }
  return null;
}
function shoulderSpan(mesh, sd, wantDoor) {
  const parts = (mesh && mesh.shoulder && mesh.shoulder.parts) || [];
  const p = parts.find(q => q.side === sd && q.st && q.st.length >= 2 && (wantDoor == null || !!q.door === wantDoor));
  return p ? [p.st[0].z, p.st[p.st.length - 1].z] : null;
}
function buildShoulderFurniture(g0, A, P, mesh, pilot) {
  const K = window.GEAR_KIT;
  if (!K || !mesh || !mesh.shoulder) return;
  const k = A.k, out = [];
  const pilotSd = pilot && pilot.x < -1e-6 ? -1 : 1;
  for (const sd of [1, -1]) {
    const inb = -sd;
    // THE DOOR LEVER, on the door's own chain when the side has one (else
    // the fixed shoulder), at the chain's middle: a plated boss 28 mm across
    // on the face, a flat handle 100 mm long lying along the leg, forward
    const spanD = shoulderSpan(mesh, sd, true) || shoulderSpan(mesh, sd, null);
    if (!spanD) continue;
    const zL = (spanD[0] + spanD[1]) / 2 * k;
    const f = shoulderFaceAt(mesh, sd, zL, k, null);
    if (!f || f.yTop - f.yBot < 0.030) continue;
    const yL = (f.yTop + f.yBot) / 2;
    const boss = K.Bag();
    K.revolve(boss, [f.x, yL, zL], [inb, 0, 0], [[0.014, 0], [0.014, 0.004], [0.011, 0.006], [0, 0.006]], 24, false);
    boss.mesh(g0, M.plated);
    const gD = movingAt(g0, 'edCtl_door' + (sd > 0 ? 'L' : 'R'), [f.x + inb * 0.006, yL, zL], [inb, 0, 0], 'door', 1, 0);
    const hd = K.Bag();
    K.revolve(hd, [0, 0, 0], [inb, 0, 0], [[0.008, 0], [0.008, 0.006], [0, 0.006]], 16, true);            // the hub
    K.sweep(hd, [[inb * 0.003, 0, 0.010], [inb * 0.003, 0, 0.100]],
      () => [[-0.009, -0.0025], [0.009, -0.0025], [0.009, 0.0025], [-0.009, 0.0025]], true, [0, 1, 0]);   // the handle, forward
    K.revolve(hd, [inb * 0.003, 0, 0.100], [inb, 0, 0], [[0.009, -0.0025], [0.009, 0.0025], [0, 0.0025]], 12, true);   // its rounded end
    hd.mesh(gD, M.plated);
    out.push({ obj: gD, label: 'door lever' });
    if (sd !== pilotSd) continue;
    // THE JACKS AND THE INTERCOM, aft of the lever on the pilot's side —
    // where the face is tall enough (the leg is 10 cm since G355)
    const zJ = zL - 0.16, fj = shoulderFaceAt(mesh, sd, zJ, k, null);
    if (fj && fj.yTop - fj.yBot >= 0.034) {
      const yJ = (fj.yTop + fj.yBot) / 2;
      const pl = K.Bag(), nuts = K.Bag(), holes = K.Bag();
      K.sweep(pl, [[fj.x, yJ, zJ], [fj.x + inb * 0.002, yJ, zJ]],
        () => [[-0.030, -0.014], [0.030, -0.014], [0.030, 0.014], [-0.030, 0.014]], true, [0, 1, 0]);
      for (const dz of [-0.014, 0.014]) {
        K.revolve(nuts, [fj.x + inb * 0.002, yJ, zJ + dz], [inb, 0, 0], [[0.0062, 0], [0.0062, 0.0045], [0.0052, 0.0055], [0.0033, 0.0055], [0, 0.0055]], 6, false);
        K.revolve(holes, [fj.x + inb * 0.0056, yJ, zJ + dz], [inb, 0, 0], [[0.0032, 0], [0, 0]], 12, false);
      }
      pl.mesh(g0, M.plateAl); nuts.mesh(g0, M.plated); holes.mesh(g0, M.knob);
      for (const [dz, dy] of [[-0.024, 0.010], [0.024, 0.010], [-0.024, -0.010], [0.024, -0.010]])
        K.bolt(pl, [fj.x + inb * 0.002, yJ + dy, zJ + dz], [inb, 0, 0], 0.0018, 0.0012);
    }
    const zI = zL - 0.28, fi = shoulderFaceAt(mesh, sd, zI, k, null);
    if (fi && fi.yTop - fi.yBot >= 0.046) {
      const yI = (fi.yTop + fi.yBot) / 2;
      const box = K.Bag(), kn = K.Bag(), sl = K.Bag();
      K.sweep(box, [[fi.x, yI, zI], [fi.x + inb * 0.018, yI, zI]],
        t => [[-0.035, -0.020], [0.035, -0.020], [0.035, 0.020], [-0.035, 0.020]].map(p => [p[0] * (t > 0.95 ? 0.96 : 1), p[1] * (t > 0.95 ? 0.96 : 1)]), true, [0, 1, 0]);
      box.mesh(g0, M.console);
      K.revolve(kn, [fi.x + inb * 0.018, yI, zI - 0.016], [inb, 0, 0], [[0.008, 0], [0.008, 0.008], [0.006, 0.010], [0, 0.010]], 20, false);
      K.boxIn(kn, [fi.x + inb * 0.0285, yI + 0.004, zI - 0.016], [0.0006, 0.003, 0.0006], [0, 0, 1], [0, 1, 0], [-1, 0, 0]);   // the pointer
      kn.mesh(g0, M.knob);
      K.sweep(sl, [[fi.x + inb * 0.018, yI, zI + 0.014], [fi.x + inb * 0.024, yI, zI + 0.014]],
        () => [[-0.006, -0.004], [0.006, -0.004], [0.006, 0.004], [-0.006, 0.004]], true, [0, 1, 0]);
      sl.mesh(g0, M.plated);
      K.boxIn(sl, [fi.x + inb * 0.018, yI + 0.012, zI], [0.010, 0.0015, 0.0003], [0, 0, 1], [0, 1, 0], [-1, 0, 0]);   // the grille line
      sl.mesh(g0, M.dark);
    }
  }
  return out;
}
// THE FUEL SELECTOR: a round plate on the left wall ahead of the seat, four
// positions round it, a flat pointer handle on a hub — OFF aft, then R, L,
// BOTH forward, the order the user's tape reads.
// THE WALL UNDER A PLATE (THROTTLE-SHOULDER, the user 16 Nov, a dark corner circled on the Carbon Cub's cabin side): a flat
// plate seated on the wall at its centre stands out where the wall curves in under it (below the waist: the trim wheel's
// plate 1 mm proud of the skin, read as a black triangle). Seat it on the innermost wall over its footprint, 3 mm in.
function wallUnder(A, sd, y, z, dz, yb, yt) {
  if (!A.wallAt) return null;
  let m = Infinity;
  for (const [dy, dd] of [[0, 0], [yb, -dz], [yb, dz], [yt, -dz], [yt, dz], [yb, 0], [yt, 0]]) {
    const w = Math.abs(A.wallAt(sd, y + dy, z + dd) || 0);
    if (w > 0 && w < m) m = w;
  }
  return isFinite(m) ? sd * (m - 0.003) : null;
}
// A FOOTPRINT OUT THROUGH THE SKIN (SEAPLANES 21 Nov, PEDALS IN A HULL): a part's underside at y, its footprint x +- hw at
// station z - the height it must rise to (4 mm over the skin it came through, read at the footprint's edges and middle),
// or y itself where the skin is under all three (A.skinOver: no lift for a part inside, however the skin is shaped)
function liftOut(A, x, y, z, hw) {
  if (!A.skinOver) return y;
  let m = y;
  for (const d of [-hw, 0, hw]) { const o = A.skinOver(x + d, y, z); if (o != null && o + 0.004 > m) m = o + 0.004; }
  return m;
}
function buildFuelSelector(gRoot, A, P, sx, seat) {
  const K = window.GEAR_KIT;
  if (!K) return null;
  // G2791: its own place, an offset from the wall seat below
  const g0 = ctlShift(gRoot, P, 'fselX', 'fselY', 'fselZ');
  const sd = Math.sign(sx || 1), inb = -sd;
  let z = (seat ? seat.zBack : A.zBack) + 0.62, y = A.floorAt(z) + 0.26;
  // ...aft of the door's jamb (the plate and its tape want 8 cm), and
  // clear of the frame's tubes: step aft until both hold
  const jamb = A.doorFwdAt ? A.doorFwdAt(sd, y) : Infinity;
  if (isFinite(jamb) && z > jamb - 0.09) { z = jamb - 0.09; y = A.floorAt(z) + 0.26; }
  // (16 Nov 2026: the plate's own corners, -3..+5 cm high and +-4 cm long, on the exact wall - A.wallIn - where it is inboard of wallAt's
  //  coarse one: the LS4's trim plate stood 6 mm through its round flank)
  const wxAt = () => { const c = A.wallAt ? A.wallAt(sd, y, z) : sd * Math.max(0.2, A.halfW * 0.90);
    let w = Infinity; if (A.wallIn) for (const yy of [y - 0.03, y, y + 0.05]) for (const zz of [z - 0.04, z, z + 0.04]) { const q = A.wallIn(sd, yy, zz); if (q != null) w = Math.min(w, Math.abs(q)); }
    return w < Math.abs(c) ? sd * w : c; };
  let wx = wxAt();
  if (A.tubeDist) for (let i = 0; i < 6; i++) {
    if (Math.min(A.tubeDist([wx, y, z]), A.tubeDist([wx, y + 0.06, z])) > 0.05) break;
    z -= 0.06; y = A.floorAt(z) + 0.26; wx = wxAt();
  }
  { const wu = wallUnder(A, sd, y, z, 0.036, -0.036, 0.036); if (wu != null) wx = wu; }
  const c = [wx + inb * 0.010, y, z];
  const pl = K.Bag(), dots = K.Bag();
  K.revolve(pl, [wx + inb * 0.002, y, z], [inb, 0, 0], [[0.036, 0], [0.036, 0.006], [0.030, 0.008], [0, 0.008]], 32, false);
  for (let i = 0; i < 4; i++) {
    const a = (i / 3) * Math.PI;                              // OFF aft → BOTH forward
    K.bolt(dots, [wx + inb * 0.009, y + 0.028 * Math.sin(a), z - 0.028 * Math.cos(a)], [inb, 0, 0], 0.002, 0.002);
  }
  pl.mesh(g0, M.plateAl); dots.mesh(g0, M.knob);
  const gF = movingAt(g0, 'edCtl_fuel', c, [1, 0, 0], 'fuel', 1, Math.PI / 3);   // aft → up → forward, either wall
  const hub = K.Bag(), hand = K.Bag();
  K.revolve(hub, [0, 0, 0], [inb, 0, 0], [[0.009, 0], [0.009, 0.009], [0.006, 0.011], [0, 0.011]], 16, false);
  // the handle points AFT at rest (OFF), a flat bar with a rounded end
  K.sweep(hand, [[inb * 0.006, 0, 0], [inb * 0.006, 0, -0.046]],
    () => [[-0.006, -0.0025], [0.006, -0.0025], [0.006, 0.0025], [-0.006, 0.0025]], true, [0, 1, 0]);
  K.revolve(hand, [inb * 0.006, 0, -0.046], [inb, 0, 0], [[0.006, -0.0025], [0.006, 0.0025], [0, 0.0025]], 12, true);
  hub.mesh(gF, M.plated); hand.mesh(gF, M.knob);
  tapeOn(g0, 'OFF/R/L/BOTH', 0.060, [wx + inb * 0.004, y + 0.052, z], sd > 0 ? Math.PI / 2 : -Math.PI / 2);
  return { obj: gF, label: 'fuel selector' };
}
// THE TRIM WHEEL, a Cub's: a wheel on a stub axle off a bracket on the
// left wall by the pilot's hip, its rim knurled, a white mark on the rim
// and a fixed pointer over it; forward for nose down.
function buildTrimWheel(gRoot, A, P, sx, seat) {
  const K = window.GEAR_KIT;
  if (!K) return null;
  // G331: on its own three sliders (the user: "the trim needs to be able to
  // be moved. It needs its own positioning sliders") — the throttle's idiom
  const g0 = ctlShift(gRoot, P, 'trimX', 'trimY', 'trimZ');
  const sd = Math.sign(sx || 1), inb = -sd;
  let z = (seat ? seat.zBack : A.zBack) + 0.34;
  let y = (seat ? seat.panY : A.floorAt(z) + 0.08) + 0.13;
  const R = 0.046;
  // (16 Nov 2026: the plate's own corners, -3..+5 cm high and +-4 cm long, on the exact wall - A.wallIn - where it is inboard of wallAt's
  //  coarse one: the LS4's trim plate stood 6 mm through its round flank)
  const wxAt = () => { const c = A.wallAt ? A.wallAt(sd, y, z) : sd * Math.max(0.2, A.halfW * 0.90);
    let w = Infinity; if (A.wallIn) for (const yy of [y - 0.03, y, y + 0.05]) for (const zz of [z - 0.04, z, z + 0.04]) { const q = A.wallIn(sd, yy, zz); if (q != null) w = Math.min(w, Math.abs(q)); }
    return w < Math.abs(c) ? sd * w : c; };
  let wx = wxAt();
  if (A.tubeDist) for (let i = 0; i < 4 && A.tubeDist([wx, y, z]) < R + 0.02; i++) { z -= 0.06; wx = wxAt(); }   // off the frame
  // ON THE WALL, NOT THROUGH THE BOTTOM (SEAPLANES 21 Nov): by a hull's chine the wall at the hip's height is the V's
  // own side, and the wheel (46 mm) and its plate (30 mm under the axle) hung 7-12 cm under the Super Petrel's bottom.
  // Step it up the wall, 2 cm at a time, until the rim clears the skin's top under it by 5 mm.
  for (let i = 0; i < 12; i++) {
    const yb = y - R - 0.005;                                  // the rim's bottom, 5 mm to spare
    if (liftOut(A, wx + inb * 0.024, yb, z, 0.006) <= yb) break;   // (the wheel's own plane, clear of the wall's edge)
    y += 0.02; wx = wxAt();
  }
  { const wu = wallUnder(A, sd, y, z, 0.040, -0.030, 0.060); if (wu != null) wx = wu; }
  const br = K.Bag();
  K.sweep(br, [[wx, y, z], [wx + inb * 0.006, y, z]],
    () => [[-0.040, -0.030], [0.040, -0.030], [0.040, 0.060], [-0.040, 0.060]], true, [0, 1, 0]);          // the wall plate
  K.revolve(br, [wx + inb * 0.006, y, z], [inb, 0, 0], [[0.006, 0], [0.006, 0.026]], 12, true);        // the stub axle
  K.boxIn(br, [wx + inb * 0.024, y + R + 0.006, z], [0.0015, 0.010, 0.0012], [1, 0, 0], [0, 1, 0], [0, 0, 1]);   // the pointer
  br.mesh(g0, M.cast);
  const gT = movingAt(g0, 'edCtl_trim', [wx + inb * 0.024, y, z], [1, 0, 0], 'trim', -1, 2.2);   // nose up = the top rolls aft
  const wh = K.Bag(), mark = K.Bag(), kn = K.Bag();
  K.revolve(wh, [-inb * 0.007, 0, 0], [inb, 0, 0],
    [[0.008, 0], [0.020, 0.001], [0.020, 0.003], [R - 0.010, 0.003], [R, 0.005], [R, 0.009], [R - 0.010, 0.011], [0.020, 0.011], [0.020, 0.013], [0.008, 0.014], [0, 0.014]], 40, false);
  for (let i = 0; i < 28; i++) {
    const a = 2 * Math.PI * i / 28;
    K.bolt(kn, [0, R * Math.cos(a), R * Math.sin(a)], [0, Math.cos(a), Math.sin(a)], 0.0015, 0.0012);
  }
  K.boxIn(mark, [0, R - 0.004, 0], [0.0075, 0.004, 0.0012], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  wh.mesh(gT, M.knob); kn.mesh(gT, M.grip); mark.mesh(gT, M.needle);
  return { obj: gT, label: 'trim wheel' };
}

// ---------------------------------------------------------------------------
// THE INSTRUMENT PANEL (G94)
// ---------------------------------------------------------------------------
// THE PANEL SHOWS WHAT THE BUILD BOUGHT, and that is the whole design. The
// spec already carries `systems.fit` — minimal / basic / IFR — and GEN_SYSTEMS
// already bills it 6 / 12 / 26 kg and 700 / 2400 / 9500 credits. Until now
// nothing drew the instruments that mass and that money paid for: the cage
// built a `dash` shell and left it a blank sheet of metal, which is the one
// thing a cockpit cannot be.
//
// It is the rule GEN_ACCESS states for the fittings — "no tank means no fuel
// cap" — pointed at the panel: no gyros bought, no gyros on the panel.
//
// THE SIZES ARE THE REAL ONES. 3 1/8 in = 79.4 mm and 2 1/4 in = 57.2 mm are
// the two standard instrument cut-outs, and every panel ever drilled is a
// packing problem in those two numbers. So the layout is not authored: the
// instruments pack into rows across the panel's OWN usable width, biggest
// first, and a narrower cabin gets fewer per row.
const INSTR = {
  // the six primary flight instruments, all 80 mm
  ai:    { name: 'attitude',        d: 0.0794 },
  asi:   { name: 'airspeed',        d: 0.0794 },
  alt:   { name: 'altimeter',       d: 0.0794 },
  turn:  { name: 'turn & slip',     d: 0.0794 },
  dg:    { name: 'heading',         d: 0.0794 },
  vsi:   { name: 'vertical speed',  d: 0.0794 },
  // the tachometer is 80 mm on anything with a real engine, and it is the
  // instrument you actually look at; the rest of the engine group is 57
  tacho: { name: 'tachometer',      d: 0.0794 },
  oilP:  { name: 'oil pressure',    d: 0.0572 },
  oilT:  { name: 'oil temperature', d: 0.0572 },
  fuel:  { name: 'fuel',            d: 0.0572 },
  volts: { name: 'volts',           d: 0.0572 },
  // the panel arc, session 2: the catalogue's other dials (GEN_INSTR keys;
  // items with no dial — the sight gauge, the hour meter — are not drawn here)
  aiE:    { name: 'attitude (electric)', d: 0.0794 },
  gmeter: { name: 'accelerometer',  d: 0.0794 },
  clock:  { name: 'clock',          d: 0.0572 },
  // THE COMPASS IS NOT ON THE PANEL. It sits on the coaming, away from the
  // iron in everything else — which is also why it is the one instrument a
  // minimal panel cannot leave out.
  compass: { name: 'compass',       d: 0.0700, coaming: true },
};
// WHAT EACH FIT BUYS. Day VFR is what an engine and an airframe need to be
// flown; basic adds the two gyros and a fuel gauge; IFR is the full six-pack
// with an electrical system behind it.
const PANEL_FIT = {
  minimal: ['asi', 'alt', 'tacho', 'oilP', 'oilT', 'compass'],
  basic:   ['asi', 'alt', 'vsi', 'dg', 'tacho', 'oilP', 'oilT', 'fuel',
            'compass'],
  ifr:     ['ai', 'asi', 'alt', 'turn', 'dg', 'vsi', 'tacho', 'oilP', 'oilT',
            'fuel', 'volts', 'compass'],
};
// THE FIT IS A PURCHASE, NOT A VIEW SETTING, so it is read from the spec and
// never from a control on this panel. The bench has no game spec behind it and
// falls back to `basic`, which is what GEN_DEFAULT buys.
function panelFit() {
  try {
    const S = window.GARAGE_SPEC && window.GARAGE_SPEC.get();
    const f = S && S.systems && S.systems.fit;
    if (f && PANEL_FIT[f]) return f;
  } catch (e) {}
  return 'basic';
}
// THE FIT IS A LIST NOW (the panel arc, session 2): the core's one reader
// resolves the tier, the player's edits and what the electrics can feed
// (genSystemsResolve, 60_gen_spec.js). The bench with no game spec — or a
// headless load with no core — keeps PANEL_FIT's tier lists.
function panelItems() {
  try {
    if (typeof genSystemsResolve === 'function') {
      // the game's spec, else the bench panel's own answer (_cage_panel.js)
      const S = (window.GARAGE_SPEC && window.GARAGE_SPEC.get) ? window.GARAGE_SPEC.get()
              : (window.CAGE_PANEL && window.CAGE_PANEL.toSpec) ? { systems: window.CAGE_PANEL.toSpec() } : {};
      const r = genSystemsResolve(S || {});
      return { fit: r.tier, want: r.items.slice() };
    }
  } catch (e) {}
  const fit = panelFit();
  return { fit, want: (PANEL_FIT[fit] || PANEL_FIT.basic).slice() };
}

// a flat disc and an annular rim, into a bag. The panel faces AFT (-z), which
// is the direction the seats are.
function discInto(bag, cx, cy, cz, r, seg) {
  const c = bag.v(cx, cy, cz);
  const ring = [];
  for (let i = 0; i < seg; i++) {
    const a = 2 * Math.PI * i / seg;
    ring.push(bag.v(cx + Math.cos(a) * r, cy + Math.sin(a) * r, cz));
  }
  for (let i = 0; i < seg; i++) bag.tri(c, ring[(i + 1) % seg], ring[i]);
}
function rimInto(bag, cx, cy, cz, rIn, rOut, depth, seg) {
  const a0 = [], a1 = [], b0 = [], b1 = [];
  for (let i = 0; i < seg; i++) {
    const a = 2 * Math.PI * i / seg, c = Math.cos(a), s = Math.sin(a);
    a0.push(bag.v(cx + c * rIn, cy + s * rIn, cz));
    a1.push(bag.v(cx + c * rOut, cy + s * rOut, cz));
    b0.push(bag.v(cx + c * rIn, cy + s * rIn, cz + depth));
    b1.push(bag.v(cx + c * rOut, cy + s * rOut, cz + depth));
  }
  for (let i = 0; i < seg; i++) {
    const j = (i + 1) % seg;
    bag.quad(a0[i], a1[i], a1[j], a0[j]);     // the rim face, at the pilot
    bag.quad(b1[i], b1[j], a1[j], a1[i]);     // the outer wall
    bag.quad(b0[j], b0[i], a0[i], a0[j]);     // the cut-out wall
  }
}

// THE PANEL ITSELF. Built on the anchors the dash already has — the face
// station the push-pull throttle mounts through, and the dash shell's own
// vertical band — so the panel and the throttle cannot disagree about where
// the dash is, and the instruments are cut INTO the dash rather than hung
// under it.
function buildPanel(parent, A, P, pilotX) {
  const { fit, want } = panelItems();
  // ON THE DASH'S AFT FACE, a few millimetres proud of it toward the seats.
  // `A.zDash` is the station the THROTTLE mounts through — a datum inside the
  // shell — and it stays that, untouched, because the pedal lights and the
  // coaming lights read it. The dials need the face you can see.
  const zFace = (A.dashAftZ != null ? A.dashAftZ : A.zDash) - 0.004;
  // ON THE DASH FACE, not below it (user, 2026-08-31: "the instrument panel is
  // positionned incorrectly with regard to the dashboard... 30-40 cm too low").
  // G94 read the dash shell's LOWEST vertex and hung the panel 12 mm under it.
  // That vertex is the BOTTOM of the dash box — `min(base.y) - dashDepth` —
  // so the whole band was displaced by dashDepth, 0.35 m by default. The band
  // is the dash's OWN y-extent now, inset a bezel's edge distance at each end,
  // which is also what makes the panel FOLLOW the dash instead of being pushed
  // down by it: grow the dashboard and the instruments stay on its face.
  //
  // The fallback (no dash shell at all — a cabin with `intDash` off) keeps
  // G94's throttle-height guess and its 270 mm band, expressed the same way so
  // the two branches cannot disagree about what "the panel's top" means.
  const PAN_INSET = 0.012;              // bezel edge distance, top and bottom
  const hasDash = A.dashLip != null && A.dashTop != null;
  const yTop = hasDash ? A.dashTop - PAN_INSET
                       : A.floorAt(A.zDash) + 0.42 + 0.135;
  // a very shallow dash still has to carry SOMETHING: floor the band rather
  // than invert it, and let the overflow counter report what did not fit
  const yBot = hasDash ? Math.min(A.dashLip + PAN_INSET, yTop - 0.090)
                       : yTop - 0.270;
  const yMid = (yTop + yBot) / 2;
  // the usable band, stopping 50 mm short of the cabin wall on each side
  const H = (yTop - yBot) / 2, xLim = Math.max(0.16, A.halfW - 0.05);
  const bez = Bag(M.bezel), dial = Bag(M.dial), ned = Bag(M.needle);
  const placed = [];
  const onPanel = want.filter(k => INSTR[k] && !INSTR[k].coaming)
    .sort((a, b) => INSTR[b].d - INSTR[a].d);
  const GAP = 0.012;
  // ---- ROWS FIRST, THEN CENTRE EACH ROW ON THE PILOT ----------------------
  // The first cut packed left-to-right FROM the pilot's centreline and wrapped
  // to the far edge of the cabin, which scattered nine instruments across the
  // whole coaming — every one of them in a legal place and the panel looking
  // like nothing anybody would build. A panel is a BLOCK in front of the
  // person flying: fill rows to the usable width, then centre each row.
  const rows = [[]];
  let wide = 0;
  const room = Math.min(2 * xLim, 6 * 0.0794 + 5 * GAP);
  for (const k of onPanel) {
    const I = INSTR[k], row = rows[rows.length - 1];
    const w = row.reduce((t, q) => t + INSTR[q].d + GAP, 0);
    if (row.length && w + I.d > room) rows.push([k]); else row.push(k);
  }
  let rowY = yMid + H - 0.030, overflow = 0;
  for (const row of rows) {
    const wRow = row.reduce((t, q) => t + INSTR[q].d, 0) + (row.length - 1) * GAP;
    const hRow = Math.max(...row.map(q => INSTR[q].d));
    wide = Math.max(wide, wRow);
    let x = Math.max(-xLim, Math.min(xLim - wRow, pilotX - wRow / 2));
    const cy = rowY - hRow / 2;
    if (cy - hRow / 2 < yMid - H) { overflow += row.length; continue; }
    for (const k of row) {
      const r = INSTR[k].d / 2;
      placed.push({ k, cx: x + r, cy, r });
      x += INSTR[k].d + GAP;
    }
    rowY -= hRow + GAP;
  }
  // ---- NO PLATE. THE DASHBOARD IS THE PLATE. -------------------------------
  // G94 drew an M.console quad behind the dials, sized to the instrument bbox,
  // arguing that without it "the instruments read as dials stuck to the inside
  // of the fuselage". That was true only because the panel was hanging in the
  // open air below the dash. On the dash's own face there is already a sheet
  // behind every dial, and a second one is a black rectangle appearing from
  // nowhere — the user's ruling, 2026-08-31: "that should not add a black
  // panel out of nowhere, the dahsboard IS the supporting panel".
  // The dials sit 1 mm proud of A.zDash either way, so nothing else moves.
  for (const p of placed) {
    const seg = p.r > 0.035 ? 22 : 16;
    rimInto(bez, p.cx, p.cy, zFace, p.r * 0.86, p.r, 0.010, seg);
    discInto(dial, p.cx, p.cy, zFace - 0.004, p.r * 0.86, seg);
    // ONE NEEDLE, and a DIFFERENT angle on each: a panel of needles all at
    // twelve o'clock reads as a decal. The angle is a hash of the
    // instrument's own name, so it is stable across rebuilds — a random one
    // would twitch every time a slider moved.
    let h = 0;
    for (let i = 0; i < p.k.length; i++) h = (h * 31 + p.k.charCodeAt(i)) & 1023;
    const a = (h / 1024) * Math.PI * 2;
    const L = p.r * 0.78, w = p.r * 0.055;
    const ux = Math.cos(a), uy = Math.sin(a), z = zFace - 0.0055;
    ned.quad(
      ned.v(p.cx - uy * w, p.cy + ux * w, z),
      ned.v(p.cx + uy * w, p.cy - ux * w, z),
      ned.v(p.cx + ux * L + uy * w * 0.4, p.cy + uy * L - ux * w * 0.4, z),
      ned.v(p.cx + ux * L - uy * w * 0.4, p.cy + uy * L + ux * w * 0.4, z));
  }
  if (want.includes('compass')) {
    const r = INSTR.compass.d / 2;
    // ON THE PILOT'S OWN CENTRELINE, clamped inside the cabin — the same x the
    // rows are centred on. (It was reading a local the layout rewrite had
    // taken away, which is what a ReferenceError in a post hook looks like.)
    const x0 = Math.max(-xLim + r, Math.min(xLim - r, pilotX));
    const cy = yMid + H + r * 0.9;
    rimInto(bez, x0, cy, zFace - 0.02, r * 0.80, r, 0.030, 16);
    discInto(dial, x0, cy, zFace - 0.024, r * 0.80, 16);
    placed.push({ k: 'compass', cx: x0, cy, r });
  }
  bez.mesh(parent); dial.mesh(parent); ned.mesh(parent);
  // THE LAYER PUBLISHES ITS OWN MEASUREMENT, the way the gear and the engine
  // layers do: where the panel actually landed, so a station that is wrong can
  // be READ rather than hunted for in a screenshot.
  const ext = placed.length
    ? { x0: Math.min(...placed.map(q => q.cx - q.r)),
        x1: Math.max(...placed.map(q => q.cx + q.r)),
        y0: Math.min(...placed.map(q => q.cy - q.r)),
        y1: Math.max(...placed.map(q => q.cy + q.r)), z: zFace }
    : null;
  return { fit, n: placed.length, overflow, ext, yMid, zFace, xLim };
}

// (G94's floorboards were drawn here until G267 — see the call site; the
// floor is back as the cabin's own cut, G331, buildFloor above the occupants.)

// ---- THE FLOOR (G331) ------------------------------------------------------
// (the user: "A proper floor. But it needs to match exactly the geometry. I
// think it needs to be built based on the cabin geometry. Take a plane,
// intersect at the floor height (or the door sill ...) The plane should get
// an exact cut based on the intersection. Then the result should be given
// thickness upwards, a proper veneer texture, and appropriate bolts. If
// possible, this floor should be properly cut through if clipping with
// other objects happen, in particular structural elements, or controls.")
//
// THE OUTLINE IS THE CABIN'S OWN. The cage's faces are cut by the plane at
// the floor's height (the walking surface, where every seat, pedal and
// console stands — `floorAt`, the door sill plus `floorLift`); at every
// station along the cabin the floor's edge on each side is the INNERMOST
// wall surface the plane meets there (a lined pillar's liner, the door's
// skin, the belly's curve), so the board fits the cabin it is in — not a
// quad strip laid over it (G94's, removed by G267). Only WALL faces bound
// it: the dash, the firewall, the bulkheads and the frame's own metal are
// things the floor is cut round, not by. The plank runs from the firewall
// to a hand behind the last seat's back, and stops early where the
// fuselage's floor-height section pinches shut.
//
// THICKNESS: 12 mm of ply, the top face at the floor's height and the
// board hanging below it (what stands on the floor stands on its top,
// which is the number every builder already uses), the rim vertical.
//
// CUT ROUND: everything that breaks the plane inside the board — the
// metal construction's sheet frame, a published member, another layer's
// mesh (the wing's spar carry-through, a tank, a strut), a control that
// registers itself (`floorThru`). Within 30 cm of a wall it is a NOTCH in
// the edge (a slot 6 mm clear round the crossing, as deep as it reaches —
// the way a floorboard is notched round a frame); further in, crossings
// are clustered into boxes: a box across more than half the cabin is a
// SLOT that splits the floor into two boards (a spar box), a smaller one
// a rectangular hole framed by an alloy plate on four screws (the Cub's
// look round its stick and rudder tubes).
//
// LATE: the crew's post is the head of the layer chain, so the floor is
// built on a microtask after the whole chain — the other layers are in
// the scene by then. DRESSED: birch ply (the `board` finish, object-space
// so the veneer lies flat along the boards), a seam groove across ahead
// of each seat row, screws round the edge every 12 cm.
let FLOOR_BUILD = 0;                        // the build the deferred floor belongs to
// G1451 (RELEASE-FAST): THE FLOOR WITHOUT THE CREW. The floor is cut round every other layer's meshes (sceneCuts), on
// the late hook after the whole chain - so a release that keeps the crew (its inputs unmoved) but runs another layer
// takes the floor out for the chain (a whole build's chain never sees this build's floor: the crew group is new and
// floorless until the late hook) and cuts it again after, through the crew's own closure (the same group, anchors,
// seats, sheet and controls the crew's last run held); nothing ran, the same floor goes back.
let FLOOR_LAST = null;                      // { group, obj, run, detached } the crew's last floor
if (typeof window !== 'undefined') window.CAGE_CREW_FLOOR = {
  detach() { const F = FLOOR_LAST; if (!F || F.group !== group || !F.obj || F.obj.parent !== group) return false; group.remove(F.obj); F.detached = true; return true; },
  reattach() { const F = FLOOR_LAST; if (F && F.detached && F.group === group && F.obj) { group.add(F.obj); F.detached = false; } },
  rebuild() {
    const F = FLOOR_LAST; if (!F || F.group !== group) return false;
    if (F.obj) { F.obj.traverse(c => { if (c.geometry) c.geometry.dispose(); }); if (F.obj.parent) F.obj.parent.remove(F.obj); }
    if (window.CAGE_CREW) delete window.CAGE_CREW.floorWhy;
    F.run(); return true;
  },
  has() { return !!(FLOOR_LAST && FLOOR_LAST.group === group); },
  // would a cut now differ? - a mesh that reached the band on the last cut has left the scene, or one of the given
  // top-level groups (the layers a release re-ran) holds a mesh that reaches it. The crew group's frame is the one
  // the last cut was measured in (the release runs only while the sit stands).
  needs(tops) {
    const B = FLOOR_BAND;
    if (!B || !FLOOR_LAST || FLOOR_LAST.group !== group || B.crewGroup !== group) return true;
    for (const o of B.hits) { let a = o; while (a && a.parent) a = a.parent; if (a !== B.scene) return true; }
    const M = new THREE.Matrix4();
    group.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
    if (!inv.equals(B.inv)) return true;
    for (const top of tops || []) {
      if (!top || top === group || !/^cageLayer:/.test(top.name || '') || !top.visible || top.parent !== B.scene) continue;
      top.updateMatrixWorld(true);
      let hit = false;
      top.traverse(o => { if (!hit && floorReaches(o, inv, M, B.yLo, B.yHi, B.zA, B.zB)) hit = true; });
      if (hit) return true;
    }
    return false;
  },
};
const FLOOR_T = 0.012;
const FLOOR_MARGIN = 0.0015;                // the board's edge stands this far inside the wall (G354; LINER-BACK 9 Nov: was 4 mm,
                                            // buried in the 6-14 mm lining - the lining is now the skin's back face, so 4 mm
                                            // showed as a slot along both edges; 1.5 mm = the hairline every lining kept)
let FLOOR_THRU = [];                        // [{x, z, r}] a control passing through, metres
const floorThru = (x, z, r) => { FLOOR_THRU.push({ x, z, r }); };
// (16 Nov 2026, the LS4's floor 25 mm through its belly: a composite shell's inner face - the `composite` liner
//  _cage_gen extrudes inward off the skin on a carbon / glass body - is the wall its board meets, as the skin is)
const FLOOR_WALL = /^(body|floorLoop|waistband|ceilingLoop|pillar|composite)/;
const FLOOR_FRAME = /^(toele|aluminium)/;      // the metal construction's own sheet frame
const NOTCH_C = 0.006, NOTCH_MAX = 0.30;       // a notch's clearance, and how far in it may reach
// a triangle's cut by the plane y = yc, as a segment [[x, z], [x, z]] or null
function planeCut(a, b, c, yc) {
  const tri = [a, b, c], pts = [];
  for (let e = 0; e < 3; e++) {
    const p = tri[e], q = tri[(e + 1) % 3];
    if ((p[1] - yc) * (q[1] - yc) < 0) {
      const t = (yc - p[1]) / (q[1] - p[1]);
      pts.push([p[0] + (q[0] - p[0]) * t, p[2] + (q[2] - p[2]) * t]);
    }
  }
  return pts.length === 2 ? pts : null;
}
// THE OUTLINE: the walls' cut, walked station by station (metres); returns
// the two edges as functions of z, the run [z0, z1], and the notch events
// `yAt(z)` is the floor's height at a station (metres): the board is FLAT
// ACROSS and follows the keel fore-and-aft, as `floorAt` does — so what
// stands on the floor stands on the board, and the plane does not saw
// into the belly frames where the keel rises toward the nose. Each face
// is cut at its own station's height.
function floorWalls(mesh, k, yAt, zF, zA) {
  if (!mesh || !mesh.V || !mesh.F) return null;
  const V = mesh.V;
  // the WALL triangles (metres, with their y/z bounds — the loft's quads
  // are long, so each station casts its own ray across them); the FRAME's
  // cut at its faces' own station heights (its triangles are small)
  const wall = [], frame = [];
  for (const f of mesh.F) {
    const m = f.m || '';
    const isWall = FLOOR_WALL.test(m), isFrame = FLOOR_FRAME.test(m);
    if (!isWall && !isFrame) continue;
    const n = f.v.length;
    for (let i = 1; i + 1 < n; i++) {
      const a = V[f.v[0]], b = V[f.v[i]], c = V[f.v[i + 1]];
      if (isWall) {
        const t = [a, b, c].map(p => [p[0] * k, p[1] * k, p[2] * k]);
        wall.push({ t, y0: Math.min(t[0][1], t[1][1], t[2][1]), y1: Math.max(t[0][1], t[1][1], t[2][1]),
                    z0: Math.min(t[0][2], t[1][2], t[2][2]), z1: Math.max(t[0][2], t[1][2], t[2][2]) });
      } else {
        const yc = yAt((a[2] + b[2] + c[2]) / 3 * k) / k;
        const s = planeCut(a, b, c, yc);
        if (s) frame.push([[s[0][0] * k, s[0][1] * k], [s[1][0] * k, s[1][1] * k]]);
      }
    }
  }
  if (!wall.length) return null;
  // the innermost wall at a station, per side: a ray along x at (y, z)
  // through every triangle whose bounds hold it (barycentric in y-z; a
  // face lying along x — the belly's bottom — has no answer and is skipped)
  // ...over the board's whole thickness (G354): the top, the middle and
  // the bottom of the rim each cast their ray, the innermost wins, and the
  // edge stands FLOOR_MARGIN inside it — a belly curving inward under the
  // sill no longer shows the rim outside the skin
  // EDIT-LOCAL (22 Dec 2026, the DC-3's gear and tank edits on the user's HP: this ray was 0.2-0.75 s of a 3 s
  // freeze - every station asked every wall triangle): THE WALLS BUCKETED BY STATION. A triangle is listed in every
  // 5 cm bucket its [z0, z1] touches, in the list's own order, so a station walks the same triangles the full list
  // would let through its bounds test, in the same order - the same answer to the last bit. A triangle whose bounds
  // are not finite numbers is in every bucket (the full test decides, as before). Off: window.EDITLOCAL_OFF.
  const ZB = 0.05, zKey = z => Math.floor(z / ZB);
  let zLo = Infinity, zHi = -Infinity;
  for (const w of wall) if (Number.isFinite(w.z0) && Number.isFinite(w.z1)) { if (w.z0 < zLo) zLo = w.z0; if (w.z1 > zHi) zHi = w.z1; }
  const useIdx = !(typeof window !== 'undefined' && window.EDITLOCAL_OFF) && zLo <= zHi && (zKey(zHi) - zKey(zLo)) < 20000;
  const kLo = useIdx ? zKey(zLo) : 0, BK = useIdx ? Array.from({ length: zKey(zHi) - kLo + 1 }, () => []) : null, ODD = [];
  if (useIdx) for (const w of wall) {
    if (Number.isFinite(w.z0) && Number.isFinite(w.z1)) { for (let b = zKey(w.z0) - kLo, e = zKey(w.z1) - kLo; b <= e; b++) BK[b].push(w); }
    else { ODD.push(w); for (const L of BK) L.push(w); }
  }
  const wallsAt = zi => { if (!useIdx) return wall; const b = zKey(zi) - kLo; return b >= 0 && b < BK.length ? BK[b] : (Number.isFinite(zi) ? ODD : wall); };
  // EDIT-FAST: window.EDITFAST_CHECK = {} makes every ray walk the full list too and count any answer that is not the
  // bucket's own to the bit (ray / miss / first) - GATE EDITFAST's proof, on every ray a real build casts
  const rayAt = (yi, zi, sd) => {
    const r = rayOver(wallsAt(zi), yi, zi, sd), CK = typeof window !== 'undefined' && window.EDITFAST_CHECK;
    if (CK && useIdx) { const f = rayOver(wall, yi, zi, sd); CK.ray = (CK.ray || 0) + 1;
      if (!Object.is(r, f)) { CK.miss = (CK.miss || 0) + 1; if (!CK.first) CK.first = 'rayAt y ' + yi + ' z ' + zi + ' side ' + sd + ': ' + r + ' vs ' + f; } }
    return r;
  };
  function rayOver(L, yi, zi, sd) {
    let best = Infinity;
    for (const w of L) {
      if (yi < w.y0 || yi > w.y1 || zi < w.z0 || zi > w.z1) continue;
      const [a, b, c] = w.t;
      const d = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]);
      if (Math.abs(d) < 1e-9) continue;
      const u = ((yi - a[1]) * (c[2] - a[2]) - (zi - a[2]) * (c[1] - a[1])) / d;
      const v = ((b[1] - a[1]) * (zi - a[2]) - (b[2] - a[2]) * (yi - a[1])) / d;
      if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
      const x = (a[0] + (b[0] - a[0]) * u + (c[0] - a[0]) * v) * sd;
      if (x > 0.03 && x < best) best = x;
    }
    return best < Infinity ? best : null;
  }
  const edgeAt = (zi, sd) => {
    const y0 = yAt(zi);
    let best = null;
    for (const dy of [0, -FLOOR_T / 2, -FLOOR_T]) {
      const x = rayAt(y0 + dy, zi, sd);
      if (x != null && (best == null || x < best)) best = x;
    }
    // (16 Nov 2026, the LS4's nose: the board's TOP meets the wall but its BOTTOM finds none - the belly has risen
    //  through the board there; that station is the section pinching shut, as a station with no wall at all is: the
    //  run ends (it stood 18 mm through the LS4's nose under the panel). A door's sill - no wall at the top - is not this)
    if (best != null && rayAt(y0, zi, sd) != null && rayAt(y0 - FLOOR_T - 0.008, zi, sd) == null) return null;
    return best == null ? null : Math.max(0.03, best - FLOOR_MARGIN);
  };
  const STEP = 0.015, zs = [];
  for (let z = zF; z <= zA + 1e-9; z += STEP) zs.push(z);
  if (zs[zs.length - 1] < zA - 1e-6) zs.push(zA);
  // every station, both sides; a gap with wall on both sides of it is
  // bridged straight across — at the DOOR the plane runs along the sill
  // and there is no skin to meet, and the board reaches the sill's line
  // between the jambs; a gap at either end is the fuselage's section
  // pinching shut at this height (the nose; the tail rising past it)
  const raw = zs.map(z => [z, edgeAt(z, 1), edgeAt(z, -1)]);
  const rows = [];
  for (let s = 1; s <= 2; s++) {
    let i = 0;
    while (i < raw.length) {
      if (raw[i][s] != null) { i++; continue; }
      let j = i; while (j < raw.length && raw[j][s] == null) j++;
      if (i > 0 && j < raw.length) {
        const a = raw[i - 1], b = raw[j];
        for (let q = i; q < j; q++) raw[q][s] = a[s] + (b[s] - a[s]) * (raw[q][0] - a[0]) / (b[0] - a[0]);
      }
      i = j;
    }
  }
  for (const r of raw) if (r[1] != null && r[2] != null) rows.push(r);   // the run is where both sides are
  if (rows.length < 3) return null;
  // a light median across three stations takes single-station spikes out
  // without rounding a real corner
  const med = (a, b, c) => Math.max(Math.min(a, b), Math.min(Math.max(a, b), c));
  for (let s = 1; s <= 2; s++)
    for (let i = 1; i + 1 < rows.length; i++)
      rows[i][s] = med(rows[i - 1][s], rows[i][s], rows[i + 1][s]);
  const z0 = rows[0][0], z1 = rows[rows.length - 1][0];
  const wallAtZ = (z, sd) => {
    const s = sd > 0 ? 1 : 2;
    if (z <= z0) return rows[0][s]; if (z >= z1) return rows[rows.length - 1][s];
    for (let i = 0; i + 1 < rows.length; i++)
      if (z <= rows[i + 1][0]) { const t = (z - rows[i][0]) / Math.max(1e-9, rows[i + 1][0] - rows[i][0]); return rows[i][s] + (rows[i + 1][s] - rows[i][s]) * t; }
    return rows[rows.length - 1][s];
  };
  return { rows, z0, z1, wallAtZ, frame };
}
// WHAT ELSE CROSSES THE PLANE: every mesh of every other layer in the
// scene (the wing's spar carry-through, a tank, a strut, a bracket), in
// world metres — the crew's own group and the cage's skin are not asked
// `ys` are the planes asked (the board's top, middle and bottom: a spar
// that only enters the underside is still a spar in the board); every cut
// lands in the CREW group's own frame (the scene is the world's — the
// layers' meshes come through their matrixWorld and back through ours)
// G1451: the meshes that reached the board's band on the last cut, and the band - a release that re-ran other layers
// asks whether any of them left or any new one reaches it (else the floor it would cut is the floor standing)
let FLOOR_BAND = null;
// THE MESHES THAT CAN CUT THE BOARD: a visible, opaque, unskinned mesh of a cageLayer:* group (not the crew's own)
// whose box reaches the board's height band
// ...and whose box reaches the board's RUN along z: a cut piece is kept only when its middle lies inside
// [z0 + 1 cm, z1 - 1 cm] (buildFloor), and every piece of a mesh's cuts lies inside the mesh's z extent - a mesh wholly
// fore or aft of the run (by a micrometre) cuts nothing the board keeps (zA, zB: the run, optional)
function floorReaches(o, inv, M, yLo, yHi, zA, zB) {
  if (!o.isMesh || !o.visible || o.isSkinnedMesh || !o.geometry || !o.geometry.attributes.position) return false;
  const m0 = Array.isArray(o.material) ? o.material[0] : o.material;
  if (!m0 || m0.visible === false || m0.transparent) return false;
  const g = o.geometry;
  M.multiplyMatrices(inv, o.matrixWorld);
  // a cheap bound first: the mesh's box must reach into the board
  if (!g.boundingBox) g.computeBoundingBox();
  const bb = g.boundingBox.clone().applyMatrix4(M);
  if (bb.min.y > yHi || bb.max.y < yLo) return false;
  if (zA != null && (bb.max.z < zA - 1e-6 || bb.min.z > zB + 1e-6)) return false;
  return true;
}
function sceneCuts(scene, yAt, offs, crewGroup, zLo, zHi) {
  const out = [], v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  if (!scene || !crewGroup) return out;
  crewGroup.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(crewGroup.matrixWorld).invert(), M = new THREE.Matrix4();
  let yLo = Infinity, yHi = -Infinity;
  for (let z = zLo; z <= zHi + 1e-9; z += 0.05) { const y = yAt(z); yLo = Math.min(yLo, y + Math.min(...offs)); yHi = Math.max(yHi, y + Math.max(...offs)); }
  const hits = [], zA = zLo + 0.01, zB = zHi - 0.01;
  FLOOR_BAND = { scene, crewGroup, inv: inv.clone(), yLo, yHi, zA, zB, hits };
  for (const top of scene.children) {
    if (top === crewGroup || !/^cageLayer:/.test(top.name || '') || !top.visible) continue;
    top.updateMatrixWorld(true);
    top.traverse(o => {
      // (traverse walks into hidden children as well: the visible test is the mesh's own, as it always was)
      if (!floorReaches(o, inv, M, yLo, yHi, zA, zB)) return;
      hits.push(o);
      const g = o.geometry, p = g.attributes.position, idx = g.index;
      const n = idx ? idx.count : p.count;
      const tri = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
      for (let i = 0; i + 2 < n; i += 3) {
        for (let e = 0; e < 3; e++) {
          const vi = idx ? idx.getX(i + e) : i + e;
          v[e].fromBufferAttribute(p, vi).applyMatrix4(M);
          tri[e][0] = v[e].x; tri[e][1] = v[e].y; tri[e][2] = v[e].z;
        }
        const y0 = yAt((tri[0][2] + tri[1][2] + tri[2][2]) / 3);
        for (const off of offs) {
          const s = planeCut(tri[0], tri[1], tri[2], y0 + off);
          if (s) out.push([[s[0][0], s[0][1]], [s[1][0], s[1][1]]]);
        }
      }
    });
  }
  return out;
}
const polyInside = (poly, x, z) => {
  let inn = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) inn = !inn;
  }
  return inn;
};
const polyEdgeDist = (poly, x, z) => {
  let best = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[j], b = poly[i];
    const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz;
    const t = L2 > 1e-12 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2)) : 0;
    best = Math.min(best, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t));
  }
  return best;
};
// THE FLOOR, built once every layer has drawn (the crew's post is the head
// of the chain, so it defers itself a microtask — by then the wing, the
// tanks, the struts and the lights are in the scene to be cut round)
function buildFloor(g, A, P, mesh, seats, scene) {
  const K = window.GEAR_KIT;
  const fail = why => { if (window.CAGE_CREW) window.CAGE_CREW.floorWhy = why; return null; };   // the notes' reason
  if (!K || !mesh || !mesh.F) return fail('no kit or mesh');
  const k = A.k;
  const yAt = z => A.floorAt(z);                 // flat across, the keel's line fore-and-aft
  const zRef = seats.length ? seats[0].zBack + 0.25 : A.zBack + 0.25;
  const yTop = yAt(zRef);
  // the run: the firewall (its faces' aft-most station) to a hand behind
  // the last seat's back
  let zFire = -Infinity;
  for (const f of mesh.F) if (f.m === 'firewall') for (const vi of f.v) zFire = Math.max(zFire, mesh.V[vi][2] * k);
  const zF = isFinite(zFire) ? zFire - 0.004 : A.zDash + 0.55;
  const zA = seats.reduce((m, s) => Math.min(m, s.zBack), A.zBack) - 0.10;
  const W = floorWalls(mesh, k, yAt, zA, zF);
  if (!W) return fail('no wall at the floor height between ' + zA.toFixed(2) + ' and ' + zF.toFixed(2));
  const { rows, z0, z1, wallAtZ } = W;
  const widthAt = z => wallAtZ(z, 1) + wallAtZ(z, -1);
  // ---- everything that breaks the plane: the frame's sheet, the members,
  // the other layers' meshes, the registered controls
  const cuts = W.frame.slice();
  for (const m of (mesh.members || [])) {
    const a = m.a.map(v => v * k), b = m.b.map(v => v * k);
    const yM = yAt((a[2] + b[2]) / 2);
    if ((a[1] - yM) * (b[1] - yM) >= 0) continue;
    const t = (yM - a[1]) / (b[1] - a[1]);
    const x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t, r = (m.r || 0.008) * k;
    cuts.push([[x - r, z - r], [x + r, z + r]], [[x - r, z + r], [x + r, z - r]]);
  }
  for (const h of FLOOR_THRU) cuts.push([[h.x - h.r, h.z - h.r], [h.x + h.r, h.z + h.r]], [[h.x - h.r, h.z + h.r], [h.x + h.r, h.z - h.r]]);
  try { for (const s of sceneCuts(scene, yAt, [-0.001, -FLOOR_T / 2, -FLOOR_T + 0.001], g, z0, z1)) cuts.push(s); }
  catch (e) { console.warn('floor: scene cut', e); }
  // ...inside the run, and sorted: EDGE crossings (within NOTCH_MAX of a
  // wall) become notch events on that side; the rest are clustered
  // ...cut into pieces no longer than 4 cm first: a sheet crossing the
  // plane on a slant is a slanted slot, and pieces make a stair of it
  // (one long piece made a box the size of its whole diagonal)
  const pieces = [];
  for (const [p, q] of cuts) {
    const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.04));
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n;
      pieces.push([[p[0] + (q[0] - p[0]) * t0, p[1] + (q[1] - p[1]) * t0], [p[0] + (q[0] - p[0]) * t1, p[1] + (q[1] - p[1]) * t1]]);
    }
  }
  const events = { 1: [], [-1]: [] }, inner = [];
  for (const [p, q] of pieces) {
    const zm = (p[1] + q[1]) / 2;
    if (zm < z0 + 0.01 || zm > z1 - 0.01) continue;
    const xlo = Math.min(p[0], q[0]), xhi = Math.max(p[0], q[0]);
    if (xhi < -wallAtZ(zm, -1) || xlo > wallAtZ(zm, 1)) continue;       // outside the walls
    const wR = wallAtZ(zm, 1), wL = wallAtZ(zm, -1);
    const spansR = xhi > wR - NOTCH_MAX, spansL = xlo < -(wL - NOTCH_MAX);
    if (spansR && spansL) { inner.push([p, q]); continue; }             // across the board: a slot
    if (spansR) { events[1].push({ z: zm, depth: Math.min(NOTCH_MAX, wR - Math.max(0.02, xlo) + NOTCH_C), hw: Math.abs(q[1] - p[1]) / 2 + NOTCH_C }); continue; }
    if (spansL) { events[-1].push({ z: zm, depth: Math.min(NOTCH_MAX, wL - Math.max(0.02, -xhi) + NOTCH_C), hw: Math.abs(q[1] - p[1]) / 2 + NOTCH_C }); continue; }
    inner.push([p, q]);
  }
  // merged where they overlap in z — into ONE notch of the deeper depth
  // when the depths are alike, else kept as the deeper's stair; then the
  // merged list is cut into non-overlapping z-ranges (a stair of steps)
  const merged = { 1: [], [-1]: [] };
  for (const sd of [1, -1]) {
    const ev = events[sd].filter(e => e.depth > 0.002).sort((a, b) => a.z - b.z);
    const steps = [];
    // ONE crossing, one notch: pieces that overlap in z by more than half
    // of the shorter (a web's triangles, all at its own station) merge to
    // the deepest; pieces that only touch (a slanted sheet's stair) stay
    // their own steps
    for (const e of ev) {
      let hit = null;
      for (const s of steps) {
        const ov = Math.min(s.z + s.hw, e.z + e.hw) - Math.max(s.z - s.hw, e.z - e.hw);
        if ((ov > 0.5 * Math.min(2 * s.hw, 2 * e.hw) - 1e-9 && ov > 0) ||
            (ov > -0.004 && Math.abs(s.depth - e.depth) < 0.006)) { hit = s; break; }    // ...or a stringer's run, one depth
      }
      if (hit) {
        const lo = Math.min(hit.z - hit.hw, e.z - e.hw), hi = Math.max(hit.z + hit.hw, e.z + e.hw);
        hit.z = (lo + hi) / 2; hit.hw = (hi - lo) / 2; hit.depth = Math.max(hit.depth, e.depth);
      } else steps.push({ z: e.z, depth: e.depth, hw: e.hw });
    }
    // overlapping steps: the deeper wins over the overlap, the shallower
    // keeps what is left of its range on either side
    const cutz = [...new Set(steps.flatMap(s => [+(s.z - s.hw).toFixed(4), +(s.z + s.hw).toFixed(4)]))].sort((a, b) => a - b);
    for (let i = 0; i + 1 < cutz.length; i++) {
      const za = cutz[i], zb = cutz[i + 1], zm = (za + zb) / 2;
      let depth = 0;
      for (const s of steps) if (zm > s.z - s.hw && zm < s.z + s.hw) depth = Math.max(depth, s.depth);
      if (depth <= 0.002) continue;
      const last = merged[sd][merged[sd].length - 1];
      if (last && Math.abs(last.z + last.hw - za) < 1e-6 && Math.abs(last.depth - depth) < 1e-6) { last.hw = (zb - (last.z - last.hw)) / 2; last.z = zb - last.hw; }
      else merged[sd].push({ z: zm, hw: (zb - za) / 2, depth });
    }
  }
  // the inner crossings, clustered by nearness into boxes: a box wider
  // than half the cabin is a SLOT across the board (a spar carry-through:
  // the board is two boards); a smaller one a rectangular hole with a
  // plate round it
  const boxes = [];
  for (const [p, q] of inner) {
    const b = { x0: Math.min(p[0], q[0]) - NOTCH_C, x1: Math.max(p[0], q[0]) + NOTCH_C, z0: Math.min(p[1], q[1]) - NOTCH_C, z1: Math.max(p[1], q[1]) + NOTCH_C };
    let hit = null;
    for (const c of boxes) if (b.x0 <= c.x1 + 0.02 && b.x1 >= c.x0 - 0.02 && b.z0 <= c.z1 + 0.02 && b.z1 >= c.z0 - 0.02) { hit = c; break; }
    if (hit) { hit.x0 = Math.min(hit.x0, b.x0); hit.x1 = Math.max(hit.x1, b.x1); hit.z0 = Math.min(hit.z0, b.z0); hit.z1 = Math.max(hit.z1, b.z1); }
    else boxes.push(b);
  }
  // (a second pass merges chains)
  for (let pass = 0; pass < 3; pass++)
    for (let i = 0; i < boxes.length; i++) for (let j = boxes.length - 1; j > i; j--) {
      const a = boxes[i], b = boxes[j];
      if (b.x0 <= a.x1 + 0.02 && b.x1 >= a.x0 - 0.02 && b.z0 <= a.z1 + 0.02 && b.z1 >= a.z0 - 0.02) {
        a.x0 = Math.min(a.x0, b.x0); a.x1 = Math.max(a.x1, b.x1); a.z0 = Math.min(a.z0, b.z0); a.z1 = Math.max(a.z1, b.z1); boxes.splice(j, 1);
      }
    }
  const slots = [], holes = [];
  for (const b of boxes) {
    const zm = (b.z0 + b.z1) / 2;
    if (b.x1 - b.x0 > 0.5 * widthAt(zm)) slots.push([b.z0, b.z1]);
    else holes.push(b);
  }
  // ---- the boards: one side's edge with its notches, sliced by the slots
  const side = sd => {
    const s = sd > 0 ? 1 : 2, out = [];
    let ri = 0;
    for (const e of merged[sd]) {
      const za = e.z - e.hw, zb = e.z + e.hw;
      while (ri < rows.length && rows[ri][0] < za - 1e-9) { out.push([sd * rows[ri][s], rows[ri][0]]); ri++; }
      out.push([sd * wallAtZ(za, sd), za], [sd * (wallAtZ(za, sd) - e.depth), za],
               [sd * (wallAtZ(zb, sd) - e.depth), zb], [sd * wallAtZ(zb, sd), zb]);
      while (ri < rows.length && rows[ri][0] <= zb + 1e-9) ri++;
    }
    while (ri < rows.length) { out.push([sd * rows[ri][s], rows[ri][0]]); ri++; }
    return out;
  };
  const port = side(1), stbd = side(-1);
  const edgeXAt = (pts, z, sd) => {          // an edge's x at z (the notched edge)
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1];
      if ((a[1] - z) * (b[1] - z) <= 0 && Math.abs(b[1] - a[1]) > 1e-9) return a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]);
    }
    return sd * wallAtZ(z, sd);
  };
  // a board's outline between za and zb; a hole box that reaches the
  // front or the aft edge is a notch in that edge (a nose leg ahead of
  // the pedals), not a hole
  const edgeNotch = (h, za, zb) => (h.z1 > zb - 0.015 && h.z0 < zb) ? 'front' : (h.z0 < za + 0.015 && h.z1 > za) ? 'aft' : null;
  const slice = (za, zb) => {
    const P1 = [[edgeXAt(port, za, 1), za], ...port.filter(p => p[1] > za + 1e-6 && p[1] < zb - 1e-6), [edgeXAt(port, zb, 1), zb]];
    const S1 = [[edgeXAt(stbd, za, -1), za], ...stbd.filter(p => p[1] > za + 1e-6 && p[1] < zb - 1e-6), [edgeXAt(stbd, zb, -1), zb]];
    const front = holes.filter(h => edgeNotch(h, za, zb) === 'front').sort((a, b) => b.x1 - a.x1);
    for (const h of front) P1.push([h.x1, zb], [h.x1, Math.max(za + 0.02, h.z0)], [h.x0, Math.max(za + 0.02, h.z0)], [h.x0, zb]);
    const aft = holes.filter(h => edgeNotch(h, za, zb) === 'aft').sort((a, b) => a.x0 - b.x0);
    const A1 = [];
    for (const h of aft) A1.push([h.x0, za], [h.x0, Math.min(zb - 0.02, h.z1)], [h.x1, Math.min(zb - 0.02, h.z1)], [h.x1, za]);
    return P1.concat(S1.reverse(), A1);
  };
  const runs = [];
  {
    const cutsZ = slots.sort((a, b) => a[0] - b[0]);
    let za = z0;
    for (const [sa, sb] of cutsZ) { if (sa - za > 0.04) runs.push([za, sa]); za = Math.max(za, sb); }
    if (z1 - za > 0.04) runs.push([za, z1]);
  }
  const fg = new THREE.Group(); fg.name = 'edFloor'; g.add(fg);
  const grv = K.Bag(), scr = K.Bag();
  const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
  let nHoles = 0;
  for (const [za, zb] of runs) {
    const poly = slice(za, zb);
    if (poly.length < 6) continue;
    const shape = new THREE.Shape();
    poly.forEach(([x, z], i) => (i ? shape.lineTo(x, -z) : shape.moveTo(x, -z)));
    shape.closePath();
    const mine = holes.filter(h => !edgeNotch(h, za, zb) && [[h.x0, h.z0], [h.x1, h.z0], [h.x1, h.z1], [h.x0, h.z1]]
      .every(([x, z]) => polyInside(poly, x, z) && polyEdgeDist(poly, x, z) > 0.015));
    for (const h of mine) {
      const p = new THREE.Path();
      p.moveTo(h.x0, -h.z0); p.lineTo(h.x0, -h.z1); p.lineTo(h.x1, -h.z1); p.lineTo(h.x1, -h.z0); p.closePath();
      shape.holes.push(p);
    }
    nHoles += mine.length;
    const geo = new THREE.ExtrudeGeometry(shape, { depth: FLOOR_T, bevelEnabled: false });
    // the board follows the keel: every vertex lifted by its station's
    // floor height (local y is -z, local z is up)
    { const pa = geo.attributes.position;
      for (let i = 0; i < pa.count; i++) pa.setZ(i, pa.getZ(i) + yAt(-pa.getY(i)) - yTop);
      pa.needsUpdate = true; geo.computeVertexNormals();
      // G2795 (the user: "plus soft shading on it"): the faces are flat-shaded
      // (an extrusion is unindexed), and on a board bent along the keel the
      // top showed as bands of facets. The top and bottom caps take the
      // keel's own slope as their normal; the board's edges stay crisp.
      const na = geo.attributes.normal, e = 0.02;
      for (let i = 0; i < na.count; i++) {
        const nz = na.getZ(i);
        if (Math.abs(nz) < 0.7) continue;                 // a side face
        const y = pa.getY(i);
        const sl = (yAt(-(y + e)) - yAt(-(y - e))) / (2 * e);
        const sg = nz > 0 ? 1 : -1, l = Math.hypot(sl, 1);
        na.setXYZ(i, 0, -sg * sl / l, sg / l);
      }
      na.needsUpdate = true; }
    // G2795: the floor's own livery section (plywood by default; the FINISH
    // view's 'the cabin floor' row picks another), the seats' idiom
    const flMat = (window.CAGE_SECMAT && window.CAGE_SECMAT('cabFloor',
      { surf: 0, fieldM: 1, side: THREE.FrontSide, tint0: 0x9a7b4e })) || M.board;
    const board = new THREE.Mesh(geo, flMat);
    board.rotation.x = -Math.PI / 2;            // shape (x, -z) -> (x, z); extruded +local z = up
    board.position.y = yTop - FLOOR_T;          // the top face at the floor's height
    fg.add(board);
    // the through plates: alloy round each hole, screws in the corners
    for (const h of mine) {
      const m = 0.018, t = 0.0015;
      const ps = new THREE.Shape();
      ps.moveTo(h.x0 - m, -(h.z0 - m)); ps.lineTo(h.x1 + m, -(h.z0 - m)); ps.lineTo(h.x1 + m, -(h.z1 + m)); ps.lineTo(h.x0 - m, -(h.z1 + m)); ps.closePath();
      const pp = new THREE.Path(); pp.moveTo(h.x0, -h.z0); pp.lineTo(h.x0, -h.z1); pp.lineTo(h.x1, -h.z1); pp.lineTo(h.x1, -h.z0); pp.closePath();
      ps.holes.push(pp);
      const yH = yAt((h.z0 + h.z1) / 2);
      const pm = new THREE.Mesh(new THREE.ExtrudeGeometry(ps, { depth: t, bevelEnabled: false }), M.plateAl);
      pm.rotation.x = -Math.PI / 2; pm.position.y = yH; fg.add(pm);
      for (const sx of [h.x0 - m + 0.007, h.x1 + m - 0.007]) for (const sz of [h.z0 - m + 0.007, h.z1 + m - 0.007])
        K.bolt(scr, [sx, yH + t, sz], [0, -1, 0], 0.0028, 0.006);
    }
    // the screws round the edge every 12 cm, 15 mm in (not along a notch)
    let carry = 0;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-6) continue;
      if (L < 0.05) { carry = Math.max(0, carry - L); continue; }
      let d = carry;
      while (d < L) {
        const t = d / L, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
        const nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L;
        const sgn = polyInside(poly, x + nx * 0.02, z + nz * 0.02) ? 1 : -1;
        K.bolt(scr, [x + sgn * nx * 0.015, yAt(z), z + sgn * nz * 0.015], [0, -1, 0], 0.0028, 0.006);
        d += 0.12;
      }
      carry = d - L;
    }
    // the seams: a groove across the board ahead of each seat row
    for (const zs of [...new Set(seats.map(s => +(s.zBack + 0.32).toFixed(3)))]) {
      if (zs < za + 0.05 || zs > zb - 0.05) continue;
      let x0 = 0, x1 = 0;
      for (let x = 0; x < 1.5; x += 0.005) { if (polyInside(poly, x, zs)) x0 = x; else break; }
      for (let x = 0; x > -1.5; x -= 0.005) { if (polyInside(poly, x, zs)) x1 = x; else break; }
      K.boxIn(grv, [(x0 + x1) / 2, yAt(zs) - 0.0006, zs], [(x0 - x1) / 2 - 0.004, 0.0009, 0.0012], X, Y, Z);
    }
  }
  grv.mesh(fg, M.knob); scr.mesh(fg, M.plated);
  return { obj: fg, holes: nHoles, slots: slots.length, notches: merged[1].length + merged[-1].length, z: [+z0.toFixed(3), +z1.toFixed(3)],
           // the record (CAGE_CREW.floor): where the board was cut, for the notes and the gate
           cut: { notches: [1, -1].flatMap(sd => merged[sd].map(e => ({ side: sd, z: +e.z.toFixed(3), hw: +e.hw.toFixed(3), depth: +e.depth.toFixed(3) }))),
                  slots: slots.map(s => s.map(v => +v.toFixed(3))), holes: holes.map(h => ({ x: [+h.x0.toFixed(3), +h.x1.toFixed(3)], z: [+h.z0.toFixed(3), +h.z1.toFixed(3)] })) } };
}

// ---- THE BODY --------------------------------------------------------------
// Every occupant is a character's own SOLVER CHAIN (_cage_char.js rig(): the
// nineteen Mixamo joints Hips to the feet, at that character's own reference
// positions and at its own height - G3700: no stand-in body, no stature
// scaling). A seat whose character cannot be read (no registry, a node gate)
// is still billed by the join; it simply has no body to draw or pose.
const CHAINS = {
  armL: { root: 'LeftArm', mid: 'LeftForeArm', end: 'LeftHand', arm: true,
          side: 'L', label: 'L hand' },
  armR: { root: 'RightArm', mid: 'RightForeArm', end: 'RightHand', arm: true,
          side: 'R', label: 'R hand' },
  legL: { root: 'LeftUpLeg', mid: 'LeftLeg', end: 'LeftFoot', arm: false,
          side: 'L', label: 'L foot' },
  legR: { root: 'RightUpLeg', mid: 'RightLeg', end: 'RightFoot', arm: false,
          side: 'R', label: 'R foot' },
};

// THE BARE CHAIN (LIVE CREW): the fig and its joint tree, nothing drawn.
// `rig` (G204) is the CHARACTER's own (_cage_char.js rig()), so the IK lands
// that body's hands on the grips; the skinned mesh dresses it
// (CAGE_CHAR.dress). The flown pilot (app.js) re-solves its arms on one of
// these every frame, from the same rig offsets — the ONE pose engine of
// G204, on both sides of the join. No rig, no body: null.
function bareRig(parent, rig) {
  if (!rig) return null;
  const fig = new THREE.Group();
  parent.add(fig);
  const bones = {};
  rig.bones.forEach(([name, par, pos]) => {
    const b = new THREE.Object3D();
    b.name = name;
    b.position.set(pos[0], pos[1], pos[2]);
    (par ? bones[par] : fig).add(b);
    bones[name] = b;
  });
  return { fig, bones };
}
// pose = { joint: [x,y,z] degrees }; mirrored L→R with y/z negated
function seatedPose(reclineDeg, resting, tiltDeg) {
  const hip = -88 - (tiltDeg || 0);   // squab tilt raises the thighs
  const lumbar = 2, thorax = 0;
  // THE HEAD KEEPS LOOKING STRAIGHT (user 2026-08-19): a reclined pilot
  // does not stare at the roof — the neck and head take up the recline
  // so the eyes stay on the horizon. Counter-rotate everything upstream,
  // neck first (it has the range), head for the remainder, both clamped
  // to the neck's and the head's own ranges.
  const need = -(-reclineDeg + lumbar + thorax);
  const neck = clamp(need * 0.75, -40, 50);
  const head = clamp(need - neck, -25, 25);
  // resting = no controls to hold: arms drop, hands settle on the thighs
  const sym = resting ? {
    LeftUpLeg: [hip, 0, 6], LeftLeg: [88, 0, 0], LeftFoot: [-4, 0, 0],
    LeftArm: [-22, 0, 6], LeftForeArm: [-48, 14, 0], LeftHand: [-14, 0, 0],
  } : {
    LeftUpLeg: [hip, 0, 6], LeftLeg: [88, 0, 0], LeftFoot: [-4, 0, 0],
    LeftArm: [-14, 0, 7], LeftForeArm: [-72, 20, 0], LeftHand: [-6, 0, 0],
  };
  const pose = {};
  for (const n in sym) {
    pose[n] = sym[n].slice();
    pose['Right' + n.slice(4)] =
      [sym[n][0], -sym[n][1], -sym[n][2]];
  }
  pose.Hips = [-reclineDeg, 0, 0];
  pose.Spine = [lumbar, 0, 0];
  pose.Spine1 = [thorax, 0, 0];
  pose.Neck = [neck, 0, 0];
  pose.Head = [head, 0, 0];
  return pose;
}
function applyPose(bones, pose) {
  for (const n in pose)
    bones[n].rotation.set(pose[n][0] * D2R, pose[n][1] * D2R,
                          pose[n][2] * D2R);
}

// ---- analytic two-bone IK (solved ONCE per build) -------------------------
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(),
      _v3 = new THREE.Vector3(), _u = new THREE.Vector3(),
      _perp = new THREE.Vector3(), _n = new THREE.Vector3(),
      _X = new THREE.Vector3(), _Y = new THREE.Vector3(),
      _Z = new THREE.Vector3(), _mat = new THREE.Matrix4(),
      _qw = new THREE.Quaternion(), _qp = new THREE.Quaternion();
function boneWorldFromBasis(bone, dir, nrm) {
  _Y.copy(dir).negate();                    // bone local +Y opposes the segment
  _X.copy(nrm).addScaledVector(_Y, -nrm.dot(_Y));
  if (_X.lengthSq() < 1e-8) _X.set(1, 0, 0).addScaledVector(_Y, -_Y.x);
  _X.normalize();
  _Z.crossVectors(_X, _Y);
  _mat.makeBasis(_X, _Y, _Z);
  _qw.setFromRotationMatrix(_mat);
  bone.parent.getWorldQuaternion(_qp).invert();
  _qp.multiply(_qw);
  bone.quaternion.copy(_qp);
}
// target/pole are world-space Vector3s; returns the reach gap (m, >0 short)
function ikSolve(occ, chainKey, target, pole, alignQ) {
  const c = CHAINS[chainKey], bones = occ.bones;
  const sc = occ.fig.scale.x;
  const L1 = bones[c.mid].position.length() * sc;
  const L2 = bones[c.end].position.length() * sc;
  bones[c.root].getWorldPosition(_v1);
  _u.copy(target).sub(_v1);
  let d = _u.length();
  const gap = d - (L1 + L2);
  d = clamp(d, Math.abs(L1 - L2) + 1e-3, L1 + L2 - 1e-4);
  if (_u.lengthSq() < 1e-8) _u.set(0, -1, 0); else _u.normalize();
  _perp.copy(pole).sub(_v1);
  _perp.addScaledVector(_u, -_perp.dot(_u));
  if (_perp.lengthSq() < 1e-6) _perp.set(0, 0, c.arm ? -1 : 1);
  _perp.normalize();
  _n.crossVectors(c.arm ? _u : _perp, c.arm ? _perp : _u).normalize();
  const cosA = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
  const Aang = Math.acos(cosA);
  _v2.copy(_u).multiplyScalar(Math.cos(Aang))
     .addScaledVector(_perp, Math.sin(Aang)).normalize();
  boneWorldFromBasis(bones[c.root], _v2, _n);
  bones[c.root].updateMatrixWorld(true);
  bones[c.mid].getWorldPosition(_v3);
  _v2.copy(target).sub(_v3);
  if (_v2.lengthSq() < 1e-8) _v2.set(0, -1, 0); else _v2.normalize();
  boneWorldFromBasis(bones[c.mid], _v2, _n);
  bones[c.mid].updateMatrixWorld(true);
  if (alignQ) {
    bones[c.end].parent.getWorldQuaternion(_qp).invert();
    _qp.multiply(alignQ);
    bones[c.end].quaternion.copy(_qp);
    bones[c.end].updateMatrixWorld(true);
  }
  return gap;
}
// default pole from the CURRENT (FK-seated) bend
function ikDefaultPole(occ, chainKey, out) {
  const c = CHAINS[chainKey], bones = occ.bones;
  bones[c.root].getWorldPosition(_v1);
  bones[c.mid].getWorldPosition(_v2);
  bones[c.end].getWorldPosition(_v3);
  _u.copy(_v3).sub(_v1);
  const dl = _u.length() || 1e-4; _u.divideScalar(dl);
  if (!c.arm) {
    // A KNEE BENDS IN THE BODY'S OWN UPRIGHT PLANE (KNEE-FIX, the user 2 Nov,
    // the twin busher: "the left knee far too much out ... it goes through the
    // door ... Right leg is better somehow"). The pole was the knee's CURRENT
    // bend direction, and a leg reaching far pedals (pedalZ 0.9) starts nearly
    // straight, so that direction was the rig's few millimetres of incidental
    // bend - sideways on one leg, upward on the other, 38 cm out, which the
    // +-25 cm knees slider could not turn back. Now: up across the hip->foot
    // line in the fig's own frame (no sideways part), from the line's middle;
    // sideways is the slider's alone, the same for both knees.
    occ.fig.getWorldQuaternion(_qf);
    _n.set(1, 0, 0).applyQuaternion(_qf);                // the body's side axis
    _perp.crossVectors(_n, _u);
    if (_perp.lengthSq() < 1e-6) _perp.set(0, 0, 1).applyQuaternion(_qf);
    _perp.normalize();
    if (_perp.dot(_n.set(0, 1, 0).applyQuaternion(_qf)) < 0) _perp.negate();
    out.copy(_v1).add(_v3).multiplyScalar(0.5).addScaledVector(_perp, 0.38 * occ.fig.scale.x);
    return out;
  }
  _perp.copy(_v2).sub(_v1);
  _perp.addScaledVector(_u, -_perp.dot(_u));
  if (_perp.lengthSq() < 1e-6) _perp.set(0, 0, c.arm ? -1 : 1);
  _perp.normalize();
  out.copy(_v2).addScaledVector(_perp, 0.38 * occ.fig.scale.x);
  return out;
}

// world position + orientation of a grip anchor Object3D
const _aq = new THREE.Quaternion(), _ap = new THREE.Vector3();
const _hv = new THREE.Vector3(), _hf = new THREE.Vector3(), _qf = new THREE.Quaternion();
function anchorWorld(o) {
  o.updateWorldMatrix(true, false);
  return { p: o.getWorldPosition(new THREE.Vector3()),
           q: o.getWorldQuaternion(new THREE.Quaternion()) };
}
// ONE GRIP JOB, SOLVED (module scope since the live crew: seatOccupant solves
// it once at build, the flown pilot solves it again every frame against the
// grip where the stick now IS). `j` = { chain, a (the anchor), label };
// `ctx` = { s (stature scale), palm (m, already x s), elbows, knees (the
// pole sliders), base (the FK fallback pose, or null), notes (or null),
// poleFig (a frozen pole in the fig's frame, or null: derive it from the
// current bend as the editor does) }. Returns the reach gap.
const _pole = new THREE.Vector3();
// G2797: the fist options a dress() takes off P - one fist, or one per hand
// G3700 HANDS: a hand closed round a grip that declares its radius wears the
// curl fitFists solved for it (`occ.fistSolved`); the slider sets the others
function fistOpts(P, occ) {
  const f = P.pilFist == null ? 0.5 : +P.pilFist;
  const sv = occ && occ.fistSolved;
  if (!+P.pilHandsApart && !sv) return { fist: f };
  const apart = !!+P.pilHandsApart;
  const fL = apart && P.pilFistL != null ? +P.pilFistL : f,
        fR = apart && P.pilFistR != null ? +P.pilFistR : f;
  return { fist: f, fistL: sv && sv.L != null ? sv.L : fL,
           fistR: sv && sv.R != null ? sv.R : fR };
}
function solveGripJob(occ, j, ctx) {
  const c = CHAINS[j.chain], s = ctx.s;
  const pole = _pole;
  if (ctx.poleFig) {
    // the fig's world matrix is REFRESHED first: on a flying aeroplane it is
    // a frame stale here (the renderer updates the tree after the pose), and
    // a pole 33 cm behind the elbow bent the knee a centimetre off (measured)
    occ.fig.updateWorldMatrix(true, false);
    occ.fig.localToWorld(pole.copy(ctx.poleFig));
  } else {
    ikDefaultPole(occ, j.chain, pole);
    // KNEE-SYM (the user 23 Nov: "the pilot position is not symmetric, its right knee is more inside than its left"):
    // the offsets below were added along the WORLD's axes - in the shed the aeroplane lies along world x, so "out" was
    // fore/aft (opposite for the two sides) and "forward" was sideways (the SAME side for both knees): a mirrored pair
    // came out lopsided, and the pose hung on how the aeroplane was turned when it was built. They are the body's now:
    // up, forward and OUT in the fig's own frame (+y up, +z the pilot's forward), out = the side the chain's root is on.
    occ.fig.updateWorldMatrix(true, false);
    occ.fig.getWorldQuaternion(_qf);
    occ.bones[c.root].getWorldPosition(_hv);
    const out = occ.fig.worldToLocal(_hv).x >= 0 ? 1 : -1;
    if (c.arm) _hf.set(out * (0.03 + (ctx.elbows || 0)) * s, -0.22 * s, 0);   // elbows: down + in/out slider
    else _hf.set(out * (ctx.knees || 0) * s, 0.10 * s, 0.10 * s);           // knees: up-forward + in/out slider
    pole.add(_hf.applyQuaternion(_qf));
    // the pole the editor chose, in the fig's frame: what the join carries
    // so the flown solve bends the same elbow the same way
    j.poleFig = occ.fig.worldToLocal(pole.clone());
  }
  const aw = anchorWorld(j.a);
  // a GRIP solves its own hand orientation from the arm's approach;
  // a fixed anchor (the feet) uses the orientation as authored
  let alignQ = aw.q;
  if (j.a.userData.grip) {
    occ.bones[c.root].getWorldPosition(_gv);
    alignQ = gripQuat(j.a, _gv, _gq);
    // THE HAND HOLDS IT, NOT THE WRIST (user 2026-08-19): the IK end
    // effector is the wrist JOINT, so a grip placed there put the
    // control halfway up the forearm. Back the wrist off along the
    // hand's own axis (its -y) by the palm offset, scaled with
    // stature so a small pilot does not over-reach.
    _hv.set(0, -1, 0).applyQuaternion(alignQ);
    // G2797: each hand's own palm when the hands are set apart
    const palm = c.side === 'L' ? (ctx.palmL != null ? ctx.palmL : ctx.palm)
                                  : (ctx.palmR != null ? ctx.palmR : ctx.palm);
    aw.p.addScaledVector(_hv, -palm);
    // G3875: the stick hand fore/aft, along the pilot's own forward (the fig's +z, the frame the pole is kept in)
    if (ctx.stickFwd && /→(stick|yoke)/.test(j.label || '')) {   // the control column's hand (L/R→stick, →yoke)
      occ.fig.updateWorldMatrix(true, false);
      aw.p.addScaledVector(_hf.set(0, 0, 1).applyQuaternion(occ.fig.getWorldQuaternion(_qf)), ctx.stickFwd);
    }
    // THE FIST CLOSES ON THE GRIP (G279): `fixH` is where the dressed rig's
    // fist actually closed relative to the grip, in the hand's own frame,
    // measured by fitFists() below and carried into flight by the join —
    // the target moves by its negative, so the hollow of the fingers lands
    // on the grip whatever the rig's own hand and arm proportions are
    if (j.fixH) aw.p.add(_hv.copy(j.fixH).applyQuaternion(alignQ));
  } else if (j.fixF) {
    // G468: the SOLE lands on the pedal - fitSoles() measured where this
    // rig's shoe bottom sits against the reference sole, in the anchor's frame
    aw.p.add(_hv.copy(j.fixF).applyQuaternion(alignQ));
  }
  const gap = ikSolve(occ, j.chain, aw.p, pole, alignQ);
  // A NATURAL WRIST (G205, the user: 'natural wrist orientation'): the
  // grip basis above was solved from the SHOULDER's approach, which
  // twists the hand against the forearm the IK then placed. Solve it
  // again from the ELBOW, so the hand continues the forearm and wraps
  // the grip from where the arm really arrives.
  if (j.a.userData.grip && gap <= 0.12) {
    occ.bones[c.mid].getWorldPosition(_gv);
    const q2 = gripQuat(j.a, _gv, _gq);
    const wb = occ.bones[c.end];
    wb.parent.getWorldQuaternion(_qp).invert();
    wb.quaternion.copy(_qp.multiply(q2));
    wb.updateMatrixWorld(true);
  }
  if (!ctx.notes) return gap;
  // where the WRIST ended up against the grip it holds: the gap
  // between them IS the palm offset, i.e. the proof the HAND and
  // not the joint is on the control
  { const w = new THREE.Vector3();
    occ.bones[c.end].getWorldPosition(w);
    j.wrist = [+w.x.toFixed(3), +w.y.toFixed(3), +w.z.toFixed(3)]; }
  if (gap > 0.12) {
    // hopeless stretch reads as a defect — fall back to the rest
    // pose and let the readout carry the finding instead
    if (ctx.base) for (const bn of [c.root, c.mid, c.end]) if (ctx.base[bn])
      occ.bones[bn].rotation.set(ctx.base[bn][0] * D2R,
        ctx.base[bn][1] * D2R, ctx.base[bn][2] * D2R);
    occ.fig.updateMatrixWorld(true);
    ctx.notes.push(c.label + ' OUT OF REACH ' + (gap * 100).toFixed(0)
                   + 'cm (' + j.label + ')');
  } else if (gap > 0.005)
    ctx.notes.push(c.label + ' SHORT ' + (gap * 100).toFixed(1) + 'cm');
  return gap;
}

// ---- LAYOUT ---------------------------------------------------------------
// Everything the crew stands ON or reaches FOR comes from the resolved
// rings, times the unit and the design scale (the crew itself is metric
// and never scales). THE FLOOR IS DETECTED, not read off a level:
// the cage's `floorY` is the top of the floor LOOP — a wall rail, not a
// floor. THE REFERENCE IS THE DOOR SILL (user 2026-08-19): the bottom of
// the door cut is where you step in, so the floor = centreline keel +
// the measured sill height off the front-most door outline; fallback
// floorboard allowance when no door is cut.
const FLOOR_BOARDS = 0.035;              // fallback: boards over the belly, m
// (SEAPLANES 21 Nov) the faces that are not the outer skin, for skinOver: linings, glass, the cabin's own fittings
const SKIN_NOT = /liner|tube|cloth|dash|bulk|baggage|fire|shoulder|toele|plywood|floorBoard|seat|[Ww]in|glass|pane|reveal|composite|joint|seal/;
function anchors(spec, P, mesh) {
  // THE UNIT: metres = cage x CAGE_UNIT x planeScale (see _cage_gen.js).
  // The crew is built in metres and never scales — it is the ruler.
  const k = (window.CAGE2.CAGE_UNIT || 1) * (P.planeScale || 1);
  const R = window.CAGE2.cageResolve(spec);
  const rg = n => R.rings.find(r => r.name === n);
  const cabB = rg('pilCabB');
  const win = rg('ring');
  // G3511: an OPEN pilot section's panel stands under its fore coaming (the
  // opening's fore ring, cpOpenB) - not under the decking ahead of it, at the
  // windscreen ring a closed cabin's dash hangs from
  const wsF = rg('cpOpenB') || rg('wsFront') || rg('aeroWsA') || win;
  // centreline keel polyline, scaled to world (metres)
  const pts = R.rings.map(r => ({
    z: (r.lv.keel.zC != null ? r.lv.keel.zC : r.lv.keel.z) * k,
    y: (r.lv.keel.yC != null ? r.lv.keel.yC : r.lv.keel.y) * k,
  })).sort((a, b) => a.z - b.z);
  const mirZ = R.mirrorZ != null ? R.mirrorZ * k : null;
  const keelAt = z => {
    // mirrored pod: the resolve table stops at the arceau — sample the
    // reflected station instead
    if (mirZ != null && spec.config && spec.config.mirror && z < mirZ)
      z = 2 * mirZ - z;
    if (z <= pts[0].z) return pts[0].y;
    for (let i = 0; i < pts.length - 1; i++)
      if (z <= pts[i + 1].z) {
        const t = (z - pts[i].z) / Math.max(1e-9, pts[i + 1].z - pts[i].z);
        return pts[i].y + (pts[i + 1].y - pts[i].y) * t;
      }
    return pts[pts.length - 1].y;
  };
  // sill height: lowest point of the front-most door outline vs the
  // keel line at that station (outline pts are raw cage units). An
  // EXPLODED door part is measured at its as-built place — the part's
  // faces record their translation as cutOff.
  // G3570 (DC3-2): THE RAISED CABIN FLOOR (floorUp, metres; absent = 0) - the floor stands exactly that much over
  // the sill the door's own row gives; the door rose with it by whole rows (_cage_gen cageCut, mesh.doorRise), and
  // that rise is taken back out of the measured sill so the floor is not the row step
  const floorUp = (+P.floorUp > 0) ? +P.floorUp : 0;
  let sillOff = FLOOR_BOARDS + floorUp;
  const doors = ((mesh && mesh.outlines) || []).filter(o =>
    o.kind === 'door' && o.pts && o.pts.length);
  if (doors.length) {
    const meanZ = o => o.pts.reduce((s, p) => s + p[2], 0) / o.pts.length;
    const front = doors.reduce((a, b) => meanZ(a) > meanZ(b) ? a : b);
    let x0 = [0, 0, 0], dk = null;
    if (mesh.F && front.ids) {
      const idset = new Set(front.ids);
      for (const f of mesh.F)
        if (f.cutOff && f.doorKey && f.v.some(vi => idset.has(vi))) {
          x0 = f.cutOff; dk = f.doorKey; break;
        }
    }
    let off = 1e9;
    for (const p of front.pts)
      off = Math.min(off, (p[1] - x0[1]) * k - keelAt((p[2] - x0[2]) * k));
    if (floorUp > 0) off -= ((mesh.doorRise && dk && mesh.doorRise[dk]) || 0) * k;   // G3570
    if (off > -0.05 && off < 0.5) sillOff = Math.max(0, off) + floorUp;
  }
  // G331: `floorLift` is the builder's own number over the sill (0 = the
  // sill, where you step in) — the floor is drawn there and everything
  // that stands on the floor stands on it
  const floorAt = z => keelAt(z) + sillOff + (+P.floorLift || 0);
  let zBack = (cabB ? cabB.lv.waist.z : 0) * k + 0.05 + (P.seatZ || 0);
  let zDash = ((wsF ? wsF.lv.waist.z : (win ? win.lv.waist.z : 1) + 0.5)
              - (P.dashBack || 0.05)) * k - 0.02;
  // G3515 (NEW-SHAPES-1, the user: "have an option in the seat section to
  // designate back seat as pilot seat ... If the rear is designated as the
  // pilot, it gets the dashboard. The other gets nothing for now"): THE
  // PILOT'S STATION MOVES TO BAY 1 - the seat off bay 1's aft ring (the
  // cockpit's own rule: + 0.05 + the pilot's seatZ), the panel under its fore
  // coaming when it is open (pax<i>OpenB) or at its forward ring - and every
  // control that stands off the station (the pedals, the throttle, the stick,
  // the panel) follows it. The cockpit row keeps its own station
  // (zBackCockpit) for the second person, with nothing in front of them.
  const rear = crewPilotRear(P);
  const zBackCockpit = zBack;
  if (rear) {
    const i = rear.i;
    const rA = rg('pilPaxB' + (i || '')), rF = rg('pax' + i + 'OpenB') || rg(i > 0 ? 'pilPaxM' + (i - 1) : 'pilCabA');
    if (rA) zBack = rA.lv.waist.z * k + 0.05 + (P.seatZ || 0);
    if (rF) zDash = (rF.lv.waist.z - (P.dashBack || 0.05)) * k - 0.02;
  }
  // (overall plane dims now come from the displayed bounding box in the
  // viewer's dimensions pane — the honest measure, canopy included)
  // THE DASH SHELL'S OWN BAND, MEASURED (G94, corrected here). The first cut
  // put the panel at floor + 0.42, which is where the push-pull throttle
  // mounts and is most of a coaming's height too high: nine instruments were
  // built correctly and hidden behind the cowl deck. G94 moved it "to the
  // lip" and took the LOWEST `dash` vertex — which is not the lip, it is the
  // BOTTOM of the dash box (`yB = min(base.y) - dashDepth`, _cage_gen.js's
  // own construction). Hanging the panel below that displaced it by exactly
  // `dashDepth`, 0.35 m by default, and that was the user's "30-40 cm too
  // low": move the dashDepth slider and the error tracked it 1:1.
  //
  // So BOTH edges are measured and named for what they are. `dashLip` keeps
  // its name and its value because _cage_light.js reads it for the coaming
  // panel lights and that station is genuinely the bottom lip; `dashTop` is
  // the traced windscreen base line, and the two together are the face the
  // instruments are cut into. The dash IS the panel (user, 2026-08-31), so
  // nothing is drawn behind them.
  //
  // AND ITS AFT FACE, for the same reason. The dash is a BOX, not a plate —
  // `dashDepth` runs it 0.35 m FORWARD from the windscreen base — and the
  // panel's own station was `zDash + 0.005`, which lands 38 mm INSIDE it.
  // That never showed while the instruments hung below the box in open air;
  // the moment they moved onto its face it buried them. +z is forward here,
  // so the aft face is the MINIMUM z the `dash` material reaches.
  let dashLip = null, dashTop = null, dashAftZ = null;
  if (mesh && mesh.F && mesh.V) {
    let lo = 1e9, hi = -1e9, za = 1e9;
    for (const f of mesh.F) {
      // BOTH OF THE DASHBOARD'S MATERIALS (2026-09-04): the facia was split
      // off as `dashFace`, and this band is the dash's OWN extent — measuring
      // it off one of the two halves would make where the instruments sit
      // depend on which half a builder happens to be looking at.
      if (f.m !== 'dash' && f.m !== 'dashFace') continue;
      for (const vi of f.v) {
        const y = mesh.V[vi][1] * k, z = mesh.V[vi][2] * k;
        if (y < lo) lo = y;
        if (y > hi) hi = y;
        if (z < za) za = z;
      }
    }
    if (lo < 1e8) { dashLip = lo; dashTop = hi; dashAftZ = za; }
    // THE ARCH (G3340): its legs run down the walls to a rail or the floor,
    // so the lowest dash vertex is a foot, not the band's bottom. The cage
    // publishes the box-equivalent bottom (the plate's less its lip, where
    // the box's floor sat), so the panel's band is the one the box had.
    if (lo < 1e8 && mesh.dashArch && isFinite(mesh.dashArch.yB)) dashLip = mesh.dashArch.yB * k;
  }
  // THE FACE PLATE ITSELF (the panel arc, session 4b, the user: "get really
  // clear on the flat area available to you. It's the one with the metal
  // material"). The band above is the whole dash — glareshield, roll, lip and
  // plate together — and the panel laid out on it hung its dials 2 cm in
  // front of the recessed plate (zFace was the LIP's plane, the aft-most
  // point of either material) with their tops under the glareshield's roll.
  // This is the `dashFace` polygon on its own: its outline as columns 2 cm
  // apart across x (the lowest and highest y of the plate at that x), its
  // extreme x, and the PLANE it lies in — the plate is not vertical, the
  // cage draws it leaning (the top nearer the pilot than the bottom), so the
  // plane is the top-centre and bottom-centre z with the tilt between them.
  let face = null;
  if (mesh && mesh.F && mesh.V) {
    const BIN = 0.01, cols = new Map();
    let xMax = 0, yLo = 1e9, yHi = -1e9, n = 0;
    let zTopS = 0, nTop = 0, zBotS = 0, nBot = 0;
    const pts = [];
    // the outline is read off the plate's FACES, not its vertices: the
    // ladder that fills the plate has vertices only along its rim, so a
    // column between two rungs would see nothing. Every edge of every plate
    // face is cut by each column line it spans, and the column's range is
    // the lowest and highest cut (the faces are convex quads).
    const cut = (x, y0, y1, samples) => {
      const b = Math.round(x / BIN);
      const c = cols.get(b) || { x: b * BIN, y0: 1e9, y1: -1e9, yz: [] };
      if (y0 < c.y0) c.y0 = y0;
      if (y1 > c.y1) c.y1 = y1;
      for (const s of samples) c.yz.push(s);
      cols.set(b, c);
    };
    for (const f of mesh.F) {
      if (f.m !== 'dashFace') continue;
      const P = f.v.map(vi => [mesh.V[vi][0] * k, mesh.V[vi][1] * k, mesh.V[vi][2] * k]);
      for (const q of P) {
        pts.push(q); n++;
        if (Math.abs(q[0]) > xMax) xMax = Math.abs(q[0]);
        if (q[1] < yLo) yLo = q[1];
        if (q[1] > yHi) yHi = q[1];
      }
      let fx0 = 1e9, fx1 = -1e9;
      for (const q of P) { if (q[0] < fx0) fx0 = q[0]; if (q[0] > fx1) fx1 = q[0]; }
      for (let b = Math.ceil(fx0 / BIN); b * BIN <= fx1 + 1e-9; b++) {
        const x = b * BIN;
        let lo = 1e9, hi = -1e9;
        const samples = [];                                        // (y, z) where the plate crosses this column
        for (let i = 0; i < P.length; i++) {
          const a = P[i], c = P[(i + 1) % P.length];
          if ((a[0] - x) * (c[0] - x) > 0) continue;              // the edge does not span x
          const t = Math.abs(c[0] - a[0]) < 1e-9 ? 0 : (x - a[0]) / (c[0] - a[0]);
          const y = a[1] + (c[1] - a[1]) * t, z = a[2] + (c[2] - a[2]) * t;
          samples.push([y, z]);
          if (y < lo) lo = y;
          if (y > hi) hi = y;
        }
        if (lo <= hi) cut(x, lo, hi, samples);
      }
    }
    if (n) {
      // the plane: the aft-most z near the crown and near the bottom, on the
      // centreline's own column (the plate's curvature across x is the lip
      // path's, not a lean)
      for (const [x, y, z] of pts) {
        if (Math.abs(x) > 0.06) continue;
        if (y > yHi - 0.02) { zTopS += z; nTop++; }
        if (y < yLo + 0.02) { zBotS += z; nBot++; }
      }
      const zTop = nTop ? zTopS / nTop : dashAftZ, zBot = nBot ? zBotS / nBot : zTop;
      const tilt = Math.atan2(zBot - zTop, Math.max(0.05, yHi - yLo));
      const list = [...cols.values()].sort((a, b) => a.x - b.x);
      for (const c of list) c.yz.sort((p, q) => p[0] - q[0]);
      face = { yBot: yLo, yTop: yHi, zTop, zBot, tilt, xMax, cols: list,
               // the outline at x: the nearest column's floor and crown
               at(x) {
                 let best = null;
                 for (const c of list) if (!best || Math.abs(c.x - x) < Math.abs(best.x - x)) best = c;
                 return best;
               },
               // THE PLATE IS NOT A PLANE (session 4c): the ladder follows the
               // lip path's curve, so its depth varies across and up the plate
               // by millimetres — enough to swallow a face standing 4 mm proud
               // of the fitted plane. This is the plate's own z at (x, y): the
               // nearest column's crossings, interpolated in y.
               depthAt(x, y) {
                 const c = this.at(x);
                 if (!c || !c.yz.length) return this.zTop;
                 const S = c.yz;
                 if (y <= S[0][0]) return S[0][1];
                 for (let i = 1; i < S.length; i++)
                   if (y <= S[i][0]) {
                     const t = (y - S[i - 1][0]) / Math.max(1e-9, S[i][0] - S[i - 1][0]);
                     return S[i - 1][1] + (S[i][1] - S[i - 1][1]) * t;
                   }
                 return S[S.length - 1][1];
               } };
    }
  }
  // the glareshield's height at a place (the compass stands on it): the
  // highest dash vertex within dx of x and between z0 and z1, or dashTop
  const dashPts = [];
  if (mesh && mesh.F && mesh.V)
    for (const f of mesh.F) {
      if (f.m !== 'dash') continue;
      for (const vi of f.v) dashPts.push([mesh.V[vi][0] * k, mesh.V[vi][1] * k, mesh.V[vi][2] * k]);
    }
  const dashTopAt = (x, dx, z0, z1) => {
    let y = -1e9;
    for (const q of dashPts) if (Math.abs(q[0] - x) <= dx && q[2] >= z0 && q[2] <= z1 && q[1] > y) y = q[1];
    return y > -1e8 ? y : dashTop;
  };
  // ...and the box's UNDERSIDE at a place (G296: the pedalier lamp hangs
  // from it): the lowest dash vertex in the same window, or dashLip
  // ...and the dash's AFT face in a height band (G318: the registration
  // tape sits on the roll above the plate): the aft-most dash vertex there
  const dashAftAt = (x, dx, y0, y1) => {
    let z = 1e9;
    for (const q of dashPts) if (Math.abs(q[0] - x) <= dx && q[1] >= y0 && q[1] <= y1 && q[2] < z) z = q[2];
    return z < 1e8 ? z : dashAftZ;
  };
  // ...and THE GLASS OVER IT (16 Nov 2026, the user, the LS4: "ensure that the pedals and the controls and all that
  // stuff do not poke through"): the lowest canopy / windscreen vertex within dx of x, between z0 and z1 and above
  // yAbove - the ceiling a thing standing on the glareshield must stay under (the portable's cradle); null with none
  const glassPts = [];
  if (mesh && mesh.F && mesh.V)
    for (const f of mesh.F) {
      if (!/^(windshield|pilotWindow|drawnPane|skyWindows)$/.test(f.m)) continue;
      for (const vi of f.v) glassPts.push([mesh.V[vi][0] * k, mesh.V[vi][1] * k, mesh.V[vi][2] * k]);
    }
  const ceilAt = (x, dx, z0, z1, yAbove) => {
    let y = 1e9;
    for (const q of glassPts) if (Math.abs(q[0] - x) <= dx && q[2] >= z0 && q[2] <= z1 && q[1] > yAbove && q[1] < y) y = q[1];
    return y < 1e8 ? y : null;
  };
  const dashBotAt = (x, dx, z0, z1) => {
    let y = 1e9;
    for (const q of dashPts) if (Math.abs(q[0] - x) <= dx && q[2] >= z0 && q[2] <= z1 && q[1] < y) y = q[1];
    return y < 1e8 ? y : dashLip;
  };
  // THE FRAME'S TUBES (G318): the interior pass publishes every member it
  // draws (mesh.members, cage units); a control on the wall asks how far
  // the nearest tube's surface is from a point, and steps off it
  const MB = ((mesh && mesh.members) || []).map(m => ({ a: m.a.map(v => v * k), b: m.b.map(v => v * k), r: (m.r || 0) * k }));
  const tubeDist = p => {
    let best = Infinity;
    for (const m of MB) {
      const dx = m.b[0] - m.a[0], dy = m.b[1] - m.a[1], dz = m.b[2] - m.a[2];
      const L2 = dx * dx + dy * dy + dz * dz; if (L2 < 1e-9) continue;
      const t = Math.max(0, Math.min(1, ((p[0] - m.a[0]) * dx + (p[1] - m.a[1]) * dy + (p[2] - m.a[2]) * dz) / L2));
      const d = Math.hypot(p[0] - m.a[0] - dx * t, p[1] - m.a[1] - dy * t, p[2] - m.a[2] - dz * t) - m.r;
      if (d < best) best = d;
    }
    return best;
  };
  // THE WALL ITSELF (G318): a wall-mounted control sat at 0.9 x halfW,
  // which on this cabin is 4 cm inboard of the door's skin — a plate in
  // the air. The cage's own vertices say where the side is at a height
  // and a station: the outermost skin there, and the innermost surface
  // within 5 cm of it (a lined pillar's liner, else the skin itself).
  // Signed by side. And the door's forward edge at a height (the jamb),
  // so nothing is hung across it.
  const sidePts = [], shPts = [];
  if (mesh && mesh.F && mesh.V)
    for (const f of mesh.F) for (const vi of f.v) {
      const v = mesh.V[vi];
      // G3xx: the door inner panel is trim too — a second group, so the
      // range test below runs per solid (the panel's band and the leg's band
      // are neighbours, not one range)
      if (f.shoulder || f.doorPanel) { shPts.push([v[0] * k, v[1] * k, v[2] * k, f.doorPanel ? 1 : 0]); continue; }
      if (Math.abs(v[0]) * k > 0.15) sidePts.push([v[0] * k, v[1] * k, v[2] * k, f.door ? 1 : 0]);
    }
  // THE QUADRANT MOUNTS ON THE SHOULDER (G325, the user's ruling): where the
  // sill trim's vertical leg covers (y, z), the "wall" a control hangs on is
  // the leg's cabin face — its innermost x among the shoulder's own vertices
  // at that station — so the lever swings in the cabin and nothing needs a
  // slot. The leg is ONE quad tall (its face has vertices at the bend and at
  // the bottom edge and nowhere between), so "covers y" is a RANGE test over
  // the vertices near the station, not a nearest-vertex one — the first cut
  // asked for a vertex within 3 cm and found none in the middle of a 20 cm
  // leg. Below the leg (the stock wall throttle sits 0.30 m under the sill
  // and the leg drops 0.20) the wall is still the skin.
  const shoulderAt = (sd, y, z) => {
    let best = null;
    for (const grp of [0, 1]) {
      let xIn = 0, y0 = 1e9, y1 = -1e9, any = false;
      for (const q of shPts) {
        if ((q[3] || 0) !== grp) continue;
        const x = q[0] * sd;
        if (x <= 0 || Math.abs(q[2] - z) > 0.06) continue;
        if (q[1] < y0) y0 = q[1];
        if (q[1] > y1) y1 = q[1];
        if (!any || x < xIn) { xIn = x; any = true; }
      }
      if (any && y >= y0 - 0.01 && y <= y1 + 0.01 && (best == null || xIn < best)) best = xIn;
    }
    return best != null ? sd * best : null;
  };
  // THE WALL AT A HEIGHT, EXACTLY (16 Nov 2026, the LS4 - the user: "ensure that the pedals and the controls and all
  // that stuff do not poke through"): wallAt reads the widest side vertex within 8 cm of the height and only those
  // 15 cm off the centreline - low in a round belly there are none, and it answered 90 % of the cabin's half-width:
  // the pedals' axle, the airbrake's bracket stood 2-3 cm through the LS4's skin. wallIn casts a ray along x at
  // (y, z) through the wall faces the floor's board meets (FLOOR_WALL), the innermost hit (metres, signed), or null
  const wallTris = [];
  if (mesh && mesh.F && mesh.V)
    for (const f of mesh.F) {
      if (!FLOOR_WALL.test(f.m || '')) continue;
      for (let i = 1; i + 1 < f.v.length; i++) {
        const t = [f.v[0], f.v[i], f.v[i + 1]].map(vi => [mesh.V[vi][0] * k, mesh.V[vi][1] * k, mesh.V[vi][2] * k]);
        wallTris.push({ t, y0: Math.min(t[0][1], t[1][1], t[2][1]), y1: Math.max(t[0][1], t[1][1], t[2][1]),
                        z0: Math.min(t[0][2], t[1][2], t[2][2]), z1: Math.max(t[0][2], t[1][2], t[2][2]) });
      }
    }
  const wallIn = (sd, y, z) => {
    let best = Infinity;
    for (const w of wallTris) {
      if (y < w.y0 || y > w.y1 || z < w.z0 || z > w.z1) continue;
      const [a, b, c] = w.t;
      const d = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]);
      if (Math.abs(d) < 1e-9) continue;
      const u = ((y - a[1]) * (c[2] - a[2]) - (z - a[2]) * (c[1] - a[1])) / d;
      const v = ((b[1] - a[1]) * (z - a[2]) - (b[2] - a[2]) * (y - a[1])) / d;
      if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
      const x = (a[0] + (b[0] - a[0]) * u + (c[0] - a[0]) * v) * sd;
      if (x > 0.02 && x < best) best = x;
    }
    return best < Infinity ? sd * best : null;
  };
  const wallAt = (sd, y, z) => {
    const sh = shoulderAt(sd, y, z);
    if (sh != null) return sh;
    let xMax = 0;
    for (const q of sidePts) if (q[0] * sd > xMax && Math.abs(q[1] - y) < 0.08 && Math.abs(q[2] - z) < 0.10) xMax = q[0] * sd;
    if (!(xMax > 0)) return sd * spec.cabin.halfW * k * 0.90;
    let xIn = xMax;
    for (const q of sidePts) { const x = q[0] * sd; if (x > xMax - 0.05 && x < xIn && Math.abs(q[1] - y) < 0.08 && Math.abs(q[2] - z) < 0.10) xIn = x; }
    return sd * xIn;
  };
  const doorFwdAt = (sd, y) => {
    let zM = -Infinity;
    for (const q of sidePts) if (q[3] && q[0] * sd > 0 && Math.abs(q[1] - y) < 0.06 && q[2] > zM) zM = q[2];
    return zM;
  };
  // THE DRAWN BELLY AT A PLACE (G474, playtest item 20, the user of Screenshot
  // 2026-09-17 190717: "a control poking through under the cowl"). The keel
  // line above is the CONTROL cage's - a polyline through the rings' keel
  // points - and the drawn skin is the subdivision surface INSIDE that
  // polygon: ahead of the cabin, where the belly rises to the nose, the
  // smooth skin runs 7 mm above the keel line (measured, build (4)) and the
  // pedals' cable fairlead placed on `floorAt` hung under the aeroplane. This
  // reads the displayed mesh: the lowest skin vertex within 5 cm of (x, z),
  // in metres; null where the mesh has no skin (a headless list).
  const bellyPts = [], skinTris = [];
  if (mesh && mesh.F && mesh.V)
    for (const f of mesh.F) {
      if (!FLOOR_WALL.test(f.m || '') && !/^(plywood|cloth|aluminium|taper)/.test(f.m || '')) continue;
      for (const vi of f.v) {
        const v = mesh.V[vi];
        if (v[1] * k < (spec.waistY || 0) * k) bellyPts.push([v[0] * k, v[1] * k, v[2] * k]);
      }
    }
  // (21 Nov, for skinOver - is a point through the skin: the WHOLE outer skin as triangles, every material but the
  // cabin's own linings, glass and fittings; the belly's few materials alone missed a cowl's or a metal panel's bottom)
  if (mesh && mesh.F && mesh.V)
    for (const f of mesh.F) {
      if (!f.v || f.v.length < 3 || SKIN_NOT.test(f.m || '')) continue;
      for (let t = 1; t + 1 < f.v.length; t++)
        skinTris.push([f.v[0], f.v[t], f.v[t + 1]].map(vi => [mesh.V[vi][0] * k, mesh.V[vi][1] * k, mesh.V[vi][2] * k]));
    }
  // (the belly rises toward the nose, so the lowest vertex in a window is
  // its aft edge: the skin is the lowest vertex per centimetre of station,
  // interpolated at z between the nearest stations either side)
  const bellyAt = (x, z) => {
    const bins = new Map();
    for (const q of bellyPts) {
      if (Math.abs(q[0] - x) > 0.04 || Math.abs(q[2] - z) > 0.08) continue;
      const b = Math.round(q[2] * 100);
      if (!bins.has(b) || q[1] < bins.get(b)) bins.set(b, q[1]);
    }
    if (!bins.size) return null;
    let a = null, c = null;
    for (const [b, y] of bins) {
      const zb = b / 100;
      if (zb <= z && (!a || zb > a[0])) a = [zb, y];
      if (zb >= z && (!c || zb < c[0])) c = [zb, y];
    }
    if (a && c && c[0] > a[0]) return a[1] + (c[1] - a[1]) * (z - a[0]) / (c[0] - a[0]);
    return (a || c)[1];
  };
  // A POINT THROUGH THE SKIN (SEAPLANES 21 Nov, PEDALS IN A HULL): skinOver(x, y, z), metres - null while the drawn skin
  // has a face under the point (it is inside, whatever the shape: a V, a curved belly, a wall beside it, a nose over it),
  // else the lowest face over it: the skin the point came out through. The outer skin's faces (SKIN_NOT), as triangles;
  // null too off the skin's plan (no face either way: nothing to rest on), and null when the face over it is more than 20 cm
  // up: that is a deck or a top over an open part of the sheet (the nose a cowl layer draws), not a skin it came through
  // (a hull's V lifts a part 16 cm at most). (Reading "the skin under a point" as a height
  // instead lifted the C172's pedal axle 19 mm that was clear, walked the DC-3's trim wheel up its wall, and stood the
  // trainer's cable fairleads on its nose's top.)
  const skinOver = (x, y, z) => {
    let over = null;
    for (const [a, b, c] of skinTris) {
      const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
      if (Math.abs(d) < 1e-12) continue;
      const l1 = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d;
      const l2 = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d, l3 = 1 - l1 - l2;
      if (l1 < -1e-9 || l2 < -1e-9 || l3 < -1e-9) continue;
      const h = l1 * a[1] + l2 * b[1] + l3 * c[1];
      if (h <= y) return null;
      if (over == null || h < over) over = h;
    }
    return over != null && over - y <= 0.20 ? over : null;
  };
  // G2792: THE FIREWALL'S STATION (the aft-most vertex of its faces, metres) -
  // the floor's run ends there and the pedal cables are anchored on it
  let zFire = -Infinity;
  if (mesh && mesh.F) for (const f of mesh.F) if (f.m === 'firewall') for (const vi of f.v) zFire = Math.max(zFire, mesh.V[vi][2] * k);
  // (flexLayout, G3341: the arch dash is the new builds' — their panel takes
  // the flexible dial layout when the standard one leaves a dial off)
  // (G3515: the cockpit's dash shell is the FRONT seat's - a rear pilot's panel
  // stands on its own at the rear station, its height off the floor rule)
  if (rear) { dashLip = null; dashTop = null; dashAftZ = null; face = null; }
  return { k, dashLip, dashTop, dashAftZ, flexLayout: !!(mesh && mesh.dashArch) && !rear, face, dashTopAt, dashBotAt, dashAftAt, floorAt, bellyAt, skinOver, ceilAt, wallIn, tubeDist, wallAt, shoulderAt, doorFwdAt, halfW: spec.cabin.halfW * k,
           zFire: isFinite(zFire) ? zFire : null,
           roofY: spec.cabin.roofY * k, waistY: spec.waistY * k,
           zBack, zDash, zWin: win ? win.lv.waist.z * k : 0,
           zBackCockpit, pilotRear: !!rear,
           // G180: the resolved rings, so a passenger bay's seat row can be
           // placed off the bay's own aft ring the way the pilot's is off
           // the cockpit's
           rings: R.rings };
}
// A ROW PER SECTION (G180, 2026-09-04, the user: "every passenger bay should
// be able to hold as many seats as the cabin ... for each section, we can
// decide whether passengers are seated or not"). The cockpit seats one
// abreast or two (`seatLayout` 0 / 1) and EVERY passenger bay seats the same
// row, placed off the bay's own aft ring exactly as the pilot's seat is placed
// off the cockpit's — so the bays are the pitch, and the seats stay where the
// structure is whoever sits in them. The tandem layout is gone as a choice
// because it is this rule with one bay: `seatLayout 2` from an older build
// reads as one abreast (cageFromSpec migrates it to 0).
//
// WHO IS ABOARD is per section, never per seat count: `cabOcc` fills the
// cockpit's second seat, `paxOcc<n>` says how many sit in bay n, bays counted
// FRONT TO BACK from the cockpit (bay 1 is the one behind the pilot; the cage
// numbers its rings from the aft bulkhead, which is why the ring index is
// inverted below). A filled seat gets a body AND a mass; an empty one keeps
// its chair. Seat order out of here is the order the join and the frame bill
// in: pilot, the cockpit's other seat, then bay 1's row, bay 2's...
// G3515: the rear-pilot designation, when it can apply - a tandem cockpit (one
// seat abreast) with a bay behind it; null otherwise (every build before it)
function crewPilotRear(P) {
  if (!P || !(Math.round(+P.pilotRear || 0) > 0)) return null;
  const bays = Math.max(0, Math.round(+P.paxCount || 0));
  if (bays < 1 || Math.round(+P.seatLayout || 0) === 1 || +P.mirror) return null;
  return { i: bays - 1 };                        // bay 1, front to back, is cage bay (bays - 1)
}
function seatPlaces(A, P) {
  const lay = Math.round(P.seatLayout);
  const abreast = lay === 1 ? 2 : 1;
  // T2.3 (132): the bays' own abreast — 0 = as the cockpit (every build
  // before), 1 a single seat (tandem passengers behind a side-by-side
  // cockpit), 2 a pair, 3 a bench (x = 0, +-gap)
  const paxAb0 = Math.round(+P.paxAbreast || 0);
  const paxAb = paxAb0 >= 1 && paxAb0 <= 7 ? paxAb0 : abreast;
  const bays = Math.max(0, Math.round(P.paxCount || 0));
  // G3573 (DC3-2): AN AIRLINER'S ROW - paxAbreast 4-7 is two blocks either side of an aisle ([left, right]: 2 + 1, 2 + 2,
  // 3 + 2, 3 + 3), each seat `paxSeatW` wide, the aisle `paxAisle` (absent: 0.50, 0.45 m), drawn in from the walls
  // when the cabin is narrower than the row; and ROWS IN A BAY (`paxRows`, absent 1) at `paxPitch` (absent 0.86 m)
  // forward of the bay's first, a row whose back stands within 0.55 m of the bay's front ring not drawn. Seats fill
  // from the bay's first row (by its aft ring) forward, each row from the aisle out. Absent / 0-3: every build before, seat for seat
  const AISLE = { 4: [2, 1], 5: [2, 2], 6: [3, 2], 7: [3, 3] };
  const perRowOf = ab => AISLE[ab] ? AISLE[ab][0] + AISLE[ab][1] : ab;
  // WS-015 (the user's register, 27 Nov: "with a 2+1 arrangement ... the two-seat side is too close to the fuselage and
  // the single-seat side too far away. Center the full seating assembly using its outer left/right bounds, not the aisle
  // centerline"): the row is shifted by half the blocks' difference, so its outer edges stand equally far from the walls
  // (the aisle moves off the centreline toward the single side); an even row (2 + 2, 3 + 3) has no shift, seat for seat
  const aisleXs = (ab, halfW) => {
    const [nl, nr] = AISLE[ab], w = +P.paxSeatW > 0 ? +P.paxSeatW : 0.50, a = +P.paxAisle > 0 ? +P.paxAisle : 0.45;
    const sh = -(nl - nr) * w / 2;
    const at = i => a / 2 + w / 2 + i * w, room = Math.max(0.18, halfW - 0.25);
    const outer = Math.max(at(nl - 1) + sh, at(nr - 1) - sh);
    const k = outer > room ? room / outer : 1, xs = [];
    for (let i = 0; i < Math.max(nl, nr); i++) { if (i < nl) xs.push((at(i) + sh) * k); if (i < nr) xs.push((-at(i) + sh) * k); }
    return xs;
  };
  // the outer shoulder sits ~0.21 m outboard of the seat centre (the
  // skeleton's clavicle + joint), so the seat centre stays 0.25 m inside the
  // waist half-width (2026-09-04: the pilots stuck out of the sides)
  // (CAR-3, 13 Nov: paxGap - the passenger rows' own side-by-side gap; absent = the cockpit's seatGap, as before - so a
  // van's front pair can sit close while its benches of three keep their spread)
  const gapIn = (halfW, section) => Math.min(section && P.paxGap != null ? +P.paxGap : P.seatGap, Math.max(0.18, halfW - 0.25));
  const row = (zBack, halfW, section, filled, ab) => {
    const out = [];
    const n0 = ab || abreast, n = perRowOf(n0);
    const gp = n0 >= 2 && n0 <= 3 ? gapIn(halfW, section) : 0;
    // a pair sits +-gap; a bench of three adds the middle seat last (the
    // outer two fill first, the way a rear bench is used)
    const xs = AISLE[n0] ? aisleXs(n0, halfW) : n === 3 ? [gp, -gp, 0] : n === 2 ? [gp, -gp] : [0];
    for (let j = 0; j < n; j++)
      out.push({ x: xs[j], zBack, section,
                 pilot: section === 0 && j === 0,
                 filled: section === 0 && j === 0 ? true : j < filled });
    return out;
  };
  // G3515: with the pilot in bay 1 the cockpit row is the second person's
  // (bay 1's `seated` row says whether they are aboard) and the pilot's seat
  // leads the list (the order the join and the frame bill in: pilot first)
  const rear = A.pilotRear;
  const seats = rear ? [] : row(A.zBack, A.halfW, 0, 1 + (+P.cabOcc ? 1 : 0));
  const front = rear ? row(A.zBackCockpit, A.halfW, 0, Math.min(1, Math.round(+P.paxOcc1 || 0)))
                         .map(s => Object.assign(s, { pilot: false })) : null;
  const rings = A.rings || [];
  const rg = n => rings.find(r => r.name === n);
  for (let n = 1; n <= bays; n++) {
    // bay n front-to-back is cage bay (bays - n); its aft ring is
    // `pilPaxB<i>` (`pilPaxB` for i 0, the aft bulkhead's own ring)
    const i = bays - n;
    const r = rg('pilPaxB' + (i || ''));
    if (!r) continue;                          // a mirrored pod has no bays
    // CAR-3 (the user, 12 Nov: "the seats and then the well, the trunk"): only the first paxSeatBays bays from the front
    // carry seats - the rest is load space (a rear bay's reclined backs stood through the van's flat back wall); absent = all
    // DC3-USER (1 Dec): the first bay empty (a galley, the door's bay) - never the pilot's own row; the seated bays
    // then start behind it
    const skip1 = +P.paxBay1Empty && !rear ? 1 : 0;
    if (skip1 && n === 1) continue;
    if (P.paxSeatBays != null && n > skip1 + Math.max(0, Math.round(+P.paxSeatBays))) continue;
    const zBack = r.lv.waist.z * A.k + 0.05 + (P.paxSeatZ || 0);
    const halfW = (r.lv.waist.x != null ? r.lv.waist.x * A.k : A.halfW);
    const want = Math.max(0, Math.round(+P['paxOcc' + n] || 0));
    if (rear && n === 1) {
      // the pilot's row: the station seat (A.zBack), the pilot in its first
      // seat, the row's others empty; then the cockpit's second person
      const r1 = row(A.zBack, halfW, n, 0, paxAb);
      r1[0].pilot = true; r1[0].filled = true;
      seats.push(r1[0], ...front, ...r1.slice(1));
      continue;
    }
    const rows = Math.max(1, Math.round(+P.paxRows || 1));
    if (rows === 1) { seats.push(...row(zBack, halfW, n, Math.min(perRowOf(paxAb), want), paxAb)); continue; }
    // G3573: the bay's front ring (the next bay forward's aft ring, or the cockpit's back for the first bay)
    const fr = i + 1 < bays ? rg('pilPaxB' + (i + 1)) : rg('pilCabB');
    const zFront = fr ? fr.lv.waist.z * A.k : Infinity, pitch = +P.paxPitch > 0 ? +P.paxPitch : 0.86, per = perRowOf(paxAb);
    for (let q = 0; q < rows; q++) {
      const zb = zBack + q * pitch;
      if (q > 0 && zb + 0.55 > zFront) break;
      seats.push(...row(zb, halfW, n, Math.max(0, Math.min(per, want - q * per)), paxAb));
    }
  }
  return seats;
}

// ---- THE BUILD HOOK -------------------------------------------------------
let group = null;
// G2715 (CREW-SEATS): THE BUILD'S OWN CREW THE JOB LEFT OUT - a chair taken out, an occupant the job does not carry -
// built as ever and kept OFF the scene (never drawn, never in the join's snapshot), published as CAGE_CREW.ghost for
// the energy layer's tank fit alone, which clears the build's crew whatever the job (the spec is the build's)
let ghost = null;
const ghostOf = () => {
  if (!ghost) { ghost = new THREE.Group(); ghost.name = 'crewGhost'; ghost.matrixAutoUpdate = false; }
  return ghost;
};
// characters on the wire (G204): one fetch per key, the build re-runs on
// landing; a texture landing only needs a redraw (the bench draws on demand)
const CHAR_WAIT = {};
// CREW-LOAD-BACKOFF (GPS-STALL, 2 Nov): A FAILED CHARACTER RETRIES ON A CLOCK, NOT ON THE BUILD. G1985's rebuild after
// a failure re-ran this layer, whose charAt found the key still not ready and loaded it again: a key that keeps failing
// (an asset that will not come - measured in the game, ch20 on a rig profile that could not store it) rebuilt the whole
// aeroplane every ~280 ms for ever, in flight (a ~210 ms task each, 389 rebuilds in one roll-out). Now the FIRST failure
// rebuilds once (G1985's settle: the seat keeps its undressed chain, the energy layer settles on it); after it the key
// is out of charAt's hands until its retry, which loads it alone (no build) after 2, 4, 8 ... 60 s, and rebuilds only
// when it lands. key -> { n: failures so far, t: the retry's timer }
const CHAR_FAIL = {};
const CHAR_RETRY_MS = n => Math.min(60000, 2000 * Math.pow(2, n - 1));
const charRetry = key => {
  const f = CHAR_FAIL[key];
  if (!f || f.t) return;
  f.t = setTimeout(() => {
    f.t = 0;
    const C = window.CAGE_CHAR;
    if (!C) return;
    C.load(key).then(d => {
      if (d) { delete CHAR_FAIL[key]; if (window.CAGE_UI && window.CAGE_UI.build) charRebuild(); }
      else { f.n++; charRetry(key); }
    });
  }, CHAR_RETRY_MS(f.n));
};
// several characters landing in one breath rebuild ONCE
let charRebuildT = 0;
// G2290 (PILOTS): the career's door onto the pilot's seat (see crewKey below): a change rebuilds the crew, a repeat is free
window.CAGE_CREW_PILOT = key => {
  key = key || null;
  if ((window.FLYDIY_CREW_PILOT || null) === key) return false;
  window.FLYDIY_CREW_PILOT = key;
  charRebuild();
  return true;
};
// G2715 (CREW-SEATS): THE JOB'S DOOR ONTO THE SEATS (app.js's FREIGHT-STRAP block, an accepted load only) -
// { pax: [{ i, key }] the job's passengers (seat i, a body key, null = one off the cabin's cycle), empty: [i] the build's
// occupants the job leaves out, out: [i] the chairs the load took out }. The seats' list (seatsAt: filled, kg) stays the
// BUILD's: the join bills the build, FREIGHT-STRAP the job (78_ freightStrapAdds, the chairs by freightStrapChairKg).
// null = the build's own crew, exactly as before. `now`: the rebuild in this task (the roll-out's snapshot follows at
// once), else on the debounce. A change rebuilds, a repeat is free.
const crewJobOf = j => {
  if (!j || typeof j !== 'object') return null;
  const ints = a => [...new Set((Array.isArray(a) ? a : []).map(v => Math.round(+v)).filter(v => v >= 0))].sort((a, b) => a - b);
  const pax = [];
  for (const q of Array.isArray(j.pax) ? j.pax : []) {
    const i = Math.round(+(q && q.i));
    if (i >= 0 && !pax.some(p => p.i === i)) pax.push({ i, key: (q && typeof q.key === 'string' && q.key) || null });
  }
  pax.sort((a, b) => a.i - b.i);
  const out = { pax, empty: ints(j.empty).filter(i => !pax.some(p => p.i === i)), out: ints(j.out).filter(i => !pax.some(p => p.i === i)) };
  return (out.pax.length || out.empty.length || out.out.length) ? out : null;
};
window.CAGE_CREW_JOB = (job, now) => {
  const j = crewJobOf(job), k = j ? JSON.stringify(j) : null;
  const was = window.FLYDIY_CREW_JOB ? JSON.stringify(window.FLYDIY_CREW_JOB) : null;
  if (was === k) return false;
  window.FLYDIY_CREW_JOB = j;
  if (now) charRebuildNow(); else charRebuild();
  return true;
};
const charRebuild = () => {
  if (charRebuildT) clearTimeout(charRebuildT);
  else if (window.BOOT) window.BOOT.expect('crewBuild');   // the loading screen waits for the rebuild this arms
  charRebuildT = setTimeout(() => {
    charRebuildT = 0;
    try { if (window.CAGE_UI && window.CAGE_UI.build) window.CAGE_UI.build(); }
    finally { if (window.BOOT) window.BOOT.landed('crewBuild'); }
  }, 60);
};
// (G2715) the armed rebuild, now: the snapshot that follows reads this crew
const charRebuildNow = () => {
  if (charRebuildT) { clearTimeout(charRebuildT); charRebuildT = 0; if (window.BOOT) window.BOOT.landed('crewBuild'); }
  if (window.CAGE_UI && window.CAGE_UI.build) window.CAGE_UI.build();
};
// THE CREW IS PENDING while a character is on the wire or its rebuild is
// armed (G1985, JOIN-PARITY): the seat holds an undressed chain (or a
// half-dressed rig) in the meantime, and the energy layer must not SHAPE a tank to that
// stand-in - measured in the game on the user's Cub, a nose tank shaped at
// t = 18 s of the boot against the waiting crew (feet splayed 16 cm off the
// centreline, 3 cm low) was 29 L and kept, the same file loaded after the
// character landed 27 L. _cage_energy.js asks this before it writes a shape.
// (A page or harness with no fetch door can never land a character - _cage_char.js rejects at once: nothing is pending
// there, or a headless bench without ASSET_FETCH would never shape a tank again.)
if (typeof window !== 'undefined')
  window.CAGE_CREW_PENDING = () => (typeof window.ASSET_FETCH === 'function' || typeof window.ASSET_FETCH_FRESH === 'function') &&
    (!!charRebuildT || Object.keys(CHAR_WAIT).some(k => CHAR_WAIT[k]));
// KEY-BEFORE-BODY: a character's load as the crew layer knows it ('fail': it failed and waits for its retry, 'wait': on the wire)
if (typeof window !== 'undefined')
  window.CAGE_CREW_CHAR_STATE = k => (CHAR_FAIL[k] ? 'fail' : CHAR_WAIT[k] ? 'wait' : 'idle');
if (typeof window !== 'undefined')
  window.CHAR_TEX_LANDED = () => {
    if (window.CAGE_UI && window.CAGE_UI.draw) window.CAGE_UI.draw();
  };
// THE FOOTWELL (G272, the user: "fake ambient occlusion for the section
// below the dashboard ... everything would normally be very dark ... and
// maybe on the legs of the pilots too"). Live AO is out of reach in this
// renderer; what stands in for it is ONE box in the shader (aeroskin.js's
// AERO_CABIN_FS), measured here off the same anchors everything else in the
// cabin stands on: under the dash's BOTTOM lip (`dashLip`, the plate's
// lower edge — the plate and its dials face the pilot and stay lit),
// forward of the dash's AFT face (`dashAftZ`, the plate's station), between
// the cabin walls, down to the floor at that station. Published in CRAFT
// space — x lateral, y aft, z up, metres — which is this layer's own frame
// with z negated: the layer is built in metres on the mount, the mount is
// the craft root (G216), and cage +z is forward.
let FOOTWELL = null;
function footwellOf(A) {
  if (!A || A.dashLip == null || A.dashAftZ == null) return null;
  const zFloor = A.floorAt(A.dashAftZ);
  if (!(A.dashLip > zFloor + 0.10)) return null;
  return { xHalf: +(A.halfW + 0.05).toFixed(3), yLip: +(-A.dashAftZ).toFixed(3),
           zTop: +A.dashLip.toFixed(3), zFloor: +zFloor.toFixed(3) };
}
function footwellSet(fw) {
  if (typeof window !== 'undefined' && window.AEROSKIN && window.AEROSKIN.aeroSetFootwell)
    window.AEROSKIN.aeroSetFootwell(THREE, fw);
}
// THE HOLES IN THE PLATE (G279): the panel layer's cut-outs behind the
// attitude indicators, in this layer's frame, re-expressed in craft space
// like the footwell and handed to the facia's shader
let HOLES = [];
function holesOf(group) {
  const PN = typeof window !== 'undefined' && window.CAGE_PANEL;
  if (!group || !PN || !PN.holes) return [];
  try {
    return PN.holes(group).map(h => ({ x: h.x, y: +(-h.z).toFixed(4), z: h.y, r: h.r }));
  } catch (e) { return []; }
}
function holesSet(list) {
  if (typeof window !== 'undefined' && window.AEROSKIN && window.AEROSKIN.aeroSetHoles)
    window.AEROSKIN.aeroSetHoles(THREE, list);
}

PAGE.post = ({ scene, spec, mesh, P, stat }) => {
  CTL_MOVING = [];                     // G240: this build's moving controls
  CTL_SPOTS = [];                      // WS-493: ...and the static ones the hand takes
  LIVE_CREW = [];                      // live crew: this build's skeletons
  REGRIP = [];                         // WS-554 A: this build's occupants' grips
  if (window.CAGE_CHAR && window.CAGE_CHAR.clearAnims) window.CAGE_CHAR.clearAnims();
  if (group) {
    // a character's skinned geometry is SHARED across builds (_cage_char.js
    // uploads it once per page) — the crew's own bags go, the character stays
    group.traverse(c => { if (c.geometry && !c.isSkinnedMesh) c.geometry.dispose(); });
    scene.remove(group);
    group = null;
  }
  if (ghost) {                         // G2715: the build's own crew the last job left out, likewise
    ghost.traverse(c => { if (c.geometry && !c.isSkinnedMesh) c.geometry.dispose(); });
    ghost = null;
  }
  if (!P.crewOn) {
    if (typeof window !== 'undefined') window.CAGE_CREW_EYE = null;
    footwellSet(null);
    HOLES = []; holesSet(null);
    return;
  }
  group = new THREE.Group();
  // NAMED for the editor (G76/G77): the part table says which layer a
  // part lives in, and G79's raycast resolves a hit to a part through
  // that. One string, no behaviour.
  group.name = 'cageLayer:crew';
  scene.add(group);

  const A = anchors(spec, P, mesh);
  FOOTWELL = footwellOf(A);
  footwellSet(FOOTWELL);
  const places = seatPlaces(A, P);
  const sbs = Math.round(P.seatLayout) === 1;
  // per-seat settings: the second seat falls back to the first's when
  // its own control is at the sentinel (-1 = "same as the front seat")
  const sp1 = { h: P.seatH, rake: P.seatRake, tilt: P.seatTilt || 0 };
  const fb = (v, d) => (v == null || v < 0) ? d : v;
  const sp2 = { h: fb(P.seat2H, sp1.h), rake: fb(P.seat2Rake, sp1.rake),
                tilt: fb(P.seat2Tilt, sp1.tilt) };
  // NAMED for the editor (G113, closing the HIT_NAME gap): each seat under
  // its own identity wrapper, so clicking a cushion selects Seats rather
  // than the crew layer's first part. An identity group is transparent to
  // anchorWorld (it updates ancestors itself) and to every bag.
  // G180: the COCKPIT's seats (pilot and co-pilot) are the pilot seat rows'
  // and every PASSENGER BAY's seat is the passenger rows' — the user: "the
  // passenger seats have controls separate from the pilot seats"
  // G2715 (CREW-SEATS): the job's seats (CAGE_CREW_JOB), read once a build; null = the build's own crew. A CHAIR THE
  // LOAD TOOK OUT is built OFF the layer (its numbers - pan height, mass - are the seat's all the same: the list the join
  // reads stays the build's) and never joins it: not on the stand, not in the join's snapshot, so not in the flown mesh
  // - it stands in the ghost (above), where only the tank fit sees it
  const JOB = crewJobOf(window.FLYDIY_CREW_JOB);
  const seats = places.map((pl, i) => {
    const sg = new THREE.Group();
    sg.name = 'edSeat' + (i + 1);
    const out = !!(JOB && JOB.out.includes(i) && !pl.pilot);
    (out ? ghostOf() : group).add(sg);
    const SP = pl.section ? sp2 : sp1;
    return Object.assign({}, pl, { SP },
      buildSeat(sg, A, P, pl.x, pl.zBack, sbs, SP, pl));
  });
  const pilot = seats.find(s => s.pilot);
  // CABIN-INTERIOR G1: the overhead console, over the front row (the pilot's and the seats beside it)
  try {
    const front = pilot ? seats.filter(s => Math.abs(s.zBack - pilot.zBack) < 0.15) : [];
    buildOverheadConsole(group, A, P, mesh, front);
  } catch (e) { A.ohc = null; console.warn('overhead console:', e); }

  // ---- controls ----
  // A STATION PER SEAT. Side-by-side carries DUAL CONTROLS (user
  // 2026-08-19): a stick and a set of pedals in front of each seat.
  // The throttle stays single — one engine, one lever — and belongs to
  // the pilot's station.
  const stickMode = Math.round(P.ctlStick), thrMode = Math.round(P.ctlThr);
  A.keepOut = [];                                       // G442.1/.2: the controls' footprints on the plate, for the panel's layout
  const mkStation = seat => {
    // NAMED (G113): the station's stick and pedals under one wrapper, so a
    // control resolves to the Controls part when clicked
    const cg = new THREE.Group();
    cg.name = 'edCtl';
    group.add(cg);
    const o = { stick: null, pedals: null };
    if (stickMode === 0) o.stick = buildStickCenter(cg, A, P, seat.x, seat);
    if (stickMode === 1) o.stick = buildYoke(cg, A, P, seat.x);
    if (stickMode === 2) o.stick = buildStickSide(cg, A, P, seat.x, seat);
    if (stickMode === 4) o.stick = buildSteerWheel(cg, A, P, seat.x);
    if (P.ctlPed) o.pedals = buildPedals(cg, A, P, seat.x, seat === pilot ? hbReq : null);
    return o;
  };
  // dual controls in the COCKPIT only — a passenger bay's row has none (G180)
  // (CAR-3: a car has ONE wheel - with the steering wheel only the driver's seat gets a station, no dual controls)
  const hbReq = { pilot, sbs, done: false };            // WS-241: the hand brake rides the pilot's pedal bags
  const stn = seats.map(s2 => (s2.pilot || (sbs && !s2.section && stickMode !== 4)) ? mkStation(s2) : null);
  const st1 = stn[seats.indexOf(pilot)];
  let stick = st1.stick, thr = null;
  // the console BOX only exists side-by-side (user): with one seat
  // across the cabin there is nowhere for it to stand, so single and
  // tandem get the throttle quadrant alone
  // THE BOX IS THE SWITCH'S ALONE (G211, the user, having clicked the
  // horizontal bar across the cockpit: "the bar is the throttle console
  // box, remove it"). It was forced on whenever the throttle was the
  // console TYPE, so `centre console` off drew it anyway — a 0.26 m box
  // through the pilot's lap. A console throttle without the box floats on
  // its own small mount, which buildConsole has handled since 2026-08-19.
  const boxWanted = sbs && !!(+P.consoleOn);
  A.console = null; A.conGap = null;                    // WS-497: the box's top, for the controls that stand on it
  let consoleThr = null;
  if (boxWanted || thrMode === 2) {
    // sbs: between the seats. Otherwise on the throttle-hand side —
    // yoke flies left-handed (throttle right), sticks right-handed
    // (throttle left, +x)
    const cx = sbs ? 0 : pilot.x + (stickMode === 1 ? -0.28 : 0.28);
    const cog = new THREE.Group();
    cog.name = 'edConsole';                              // G113: named
    group.add(cog);
    consoleThr = buildConsole(cog, A, P, cx, thrMode === 2, boxWanted, seats);
  }
  const tg = new THREE.Group();
  tg.name = 'edCtl';                                     // G113: named
  group.add(tg);
  if (thrMode === 0) thr = buildThrottleWall(tg, A, P, pilot.x);
  if (thrMode === 1) thr = buildThrottleDash(tg, A, P, pilot.x);
  if (thrMode === 2) thr = consoleThr;
  // G344: on or through the shoulder — the cage pass's record; without a
  // shoulder at that station (off, or the run ends short) the wall lever
  if (thrMode === 4 || thrMode === 5) {
    const L = mesh && mesh.shoulder && mesh.shoulder.lever;
    if (L && L.mode === 'slot' && thrMode === 5) thr = buildThrottleSlot(tg, A, P, L);
    else if (L && L.mode === 'face' && thrMode === 4)
      thr = buildThrottleWall(tg, A, P, pilot.x, L.wall * A.k,
                              { y: L.plateY * A.k - (+P.thrY || 0), z: L.plateZ * A.k - (+P.thrZ || 0) });
    else {
      // (THROTTLE-SHOULDER) no shoulder at the throttle's station: the wall lever on its flange, never the 20 cm cast
      // plate that stood through the Cubs' skin
      if (typeof console !== 'undefined') console.warn('throttle: no shoulder at the throttle station - the wall lever on its flange');
      thr = buildThrottleWall(tg, A, P, pilot.x, null, { noPlate: true });
    }
  }
  st1.thr = thr;
  // G442.1 (A3, the playtest: "the throttle over the metal toggles"): THE
  // THROTTLE'S FOOTPRINT ON THE PLATE. The dash push-pull (ctlThr 1) stands
  // OUT of the plate - a 40 mm collar, the rod, a 52 mm knob - low in the
  // panel where the switch row runs, and the panel's layout never knew: on
  // the user's 2 kWh trainer the key sat under the knob. The footprint is
  // published on the anchor (cage frame, the plate's own x / y) and the
  // layout places no dial and no switch inside it. The wall and shoulder
  // throttles stand beside the seat, off the plate: nothing to keep out.
  // The knob stands 0.72 x thrLen out of the plate: seen from the pilot's
  // eye above, it covers the plate ABOVE its own height as well - the band
  // reaches up by half that stand-off (the eye's depression is ~30 deg).
  A.keepOut = A.keepOut || [];
  if (thrMode === 1 && thr && thr.obj && thr.obj.parent && thr.obj.parent.position) {
    const p = thr.obj.parent.position, m = 0.045;      // the moving group sits on the pivot: the collar's x / y
    const out = (P.thrLen != null ? P.thrLen : 0.16) * 0.72;
    const dx2 = thr.twinDx || 0;                         // G446: the twin's second rod, inboard
    A.keepOut.push({ x0: Math.min(p.x, p.x + dx2) - m, x1: Math.max(p.x, p.x + dx2) + m, y0: p.y - m, y1: p.y + m + out * 0.5, what: 'throttle' });
  }
  // GEAR-LEVER: WHERE THE THROTTLE IS, in the plate's x, for the gear selector's default place ("low, beside the
  // throttle"): the push-pull's collar, the console's centre line, else the wall the lever stands on (off the plate:
  // the layout takes the plate's nearest edge). Read only by _panel_gen placeGear, which only a retracting gear runs
  {
    const px = thr && thr.obj && thr.obj.parent && thr.obj.parent.position ? thr.obj.parent.position.x : null;
    A.thrX = thrMode === 1 && px != null ? px + (thr.twinDx || 0) / 2
           : thrMode === 2 ? (sbs ? 0 : pilot.x + (stickMode === 1 ? -0.28 : 0.28))
           : (pilot.x >= 0 ? 1 : -1) * (A.halfW || 0.5);
  }
  let pedals = st1.pedals;
  // G318: the flap lever, the brake, the fuel selector and the trim wheel —
  // the pilot's, drawn with the controls so the join carries them
  try {
    // WS-030 (the user's register, re-reported 24 Nov: "do not generate or show the flap lever when no flaps are
    // installed"): no lever on a wing with no flaps (either plane's)
    // (WS-497: its height and size rows round it - flapY / flapS)
    if (Math.round(+P.flapCtl || 0) !== 1 && crewFlapsFitted(P)) ctlWrap(tg, P, { y: 'flapY', s: 'flapS' }, g => buildFlapLever(g, A, P, pilot.x, pilot, sbs));   // G335: else the panel's switch
    // AIRBRAKES: the blue handle (a build with brakes only) - with no throttle, on the left wall, in the free hand
    const abH = ctlWrap(tg, P, { x: 'abrX', y: 'abrY', z: 'abrZ', s: 'abrS' }, g => buildAirbrakeHandle(g, A, P, pilot.x, pilot, !thr));   // (WS-497: its place and size)
    if (!thr && abH) st1.thr = abH;
    // WS-494 (the user 22 Dec: "all inside controls appear when their counterpart is selected only"): the parking brake
    // knob only where the mains have brakes to hold - none on a pure hull or plain floats (no wheels: brakeModel off),
    // none on the sailplane's drum (the blue handle's end of travel is its brake); no gear module (the bench): as before
    if (crewParkKnob(P)) ctlWrap(tg, P, { s: 'parkS' }, g => buildBrakeKnob(g, A, P, pilot.x));   // (WS-497: parkS, its size)
    if (!hbReq.done) buildHandBrake(tg, A, P, pilot, sbs);   // WS-241: a hand-lever brake's lever (brkCtl 2), when no pedals took it
    // WS-494: no fuel selector on a battery build (its OFF stopped the motor: a fuel valve on an electric aeroplane)
    if (!crewBattery()) ctlWrap(tg, P, { s: 'fselS' }, g => buildFuelSelector(g, A, P, pilot.x, pilot));   // (WS-497: fselS)
    buildPulls(tg, A, P, pilot.x);                            // WS-496: the options' own handles, each only with its option
    ctlWrap(tg, P, { s: 'trimS' }, g => buildTrimWheel(g, A, P, pilot.x, pilot));   // (WS-497: trimS)
    buildShoulderFurniture(tg, A, P, mesh, pilot);          // G375: the door levers, the jacks, the intercom
  } catch (e) { console.warn('controls (G318):', e); }

  // ---- THE PANEL AND THE FLOOR (G94) --------------------------------------
  // The panel shows the instruments the build bought, drawn after the
  // controls so the throttle's own rod reaches through it. THE FLOOR: G94
  // drew a plank floor between the dash and the seat backs — a flat quad
  // strip that never met the covering it was supposed to sit on — and G267
  // removed it ("it's just bad"). G331 draws it as the cabin's own cut, on
  // a microtask after every layer has drawn (buildFloor): the cage's faces
  // sliced at the floor's height, the innermost wall at every station,
  // ply, notched and holed round whatever breaks the plane.
  const floorN = +P.floorOn ? 1 : 0;
  FLOOR_THRU = [];
  FLOOR_LAST = null;
  if (floorN) {
    const myGroup = group, token = ++FLOOR_BUILD;
    let done = false;
    const floorRun = () => {
      FLOOR_LAST = { group: myGroup, obj: null, run: floorRun, detached: false };
      FLOOR_BAND = null;
      try {
        const fl = buildFloor(myGroup, A, P, mesh, places, scene);
        FLOOR_LAST.obj = fl ? fl.obj : null;
        if (window.CAGE_CREW) window.CAGE_CREW.floor = fl ? { holes: fl.holes, slots: fl.slots, notches: fl.notches, z: fl.z, cut: fl.cut } : null;
      } catch (e) { console.warn('floor (G331):', e); }
    };
    const late = () => {
      if (done || token !== FLOOR_BUILD || group !== myGroup) return;   // a newer build superseded this one
      done = true;
      floorRun();
    };
    // PAGE.late: _cage_ui drains it right after the post chain, in the same
    // task — so a join that follows the build in one breath sees the floor;
    // a page without the hook gets it on the microtask
    (PAGE.late = PAGE.late || []).push(late);
    Promise.resolve().then(late);
  }
  // THE PANEL LAYER DRAWS THE DIALS NOW (the panel arc, session 3): real
  // faces, hands on the moving contract, the switch row — into this group,
  // off these anchors, returning the record this layer always published.
  // buildPanel below stays as the fallback (a headless load, no layer).
  let panel = null;
  HOLES = [];
  if (window.CAGE_PANEL && window.CAGE_PANEL.build)
    try { panel = window.CAGE_PANEL.build(group, A, P, pilot.x); HOLES = holesOf(group); }
    catch (e) { console.error('panel:', e); panel = null; }
  if (!panel) panel = buildPanel(group, A, P, pilot.x);

  // ---- the occupants ----
  // TWO POSES, NOT ONE PER BODY (G180, the user: every passenger sits the
  // same way, and so does every pilot): the cockpit's occupants take the
  // pilot's recline, every bay's the passengers'. No stature: each character
  // sits at its own Mixamo height (G3700).
  const POSE_PILOT = { recline: P.pilRecline || 0 };
  const POSE_PAX = { recline: P.paxRecline || 0 };
  const notes = [];
  // EVERY OCCUPANT IS POSED THE SAME WAY (user 2026-08-19): the second
  // occupant is not a passenger ornament — give it a station and it flies
  // from it, by the identical rules. Without one it rests its hands.
  // WHO SITS WHERE (G204/G204.1; G3700). THE PILOT IS THE RACER, always
  // (CAGE_CHAR.RACER, ch20; the user, 25 Oct: "Our test guy is the racer
  // mixamo character [...] it will always be them by default"): no saved
  // build names its pilot any more (cageFromSpec drops `pilotWho`), and only
  // the career's hired pilot (below) takes the seat from them. `cabWho` picks
  // the co-pilot: 0 = mixed crew, 1.. = one declared character (tools/
  // chars_table.py order). MIXED CREW ROTATES: every seat that says 'mixed'
  // takes the next character off a cycle that starts at a hash of the
  // aeroplane's registration (the user: 'alternate between characters on
  // spawn, minimizing repetition') — so one aeroplane keeps its crew from
  // build to build, two aeroplanes get different faces, and nobody is seated
  // twice until the list runs out. Characters picked BY NAME for a seat are
  // left out of the cycle. The rig comes from the manifest alone, so the
  // proportions are right on the first build; each mesh is fetched once and
  // the build re-runs when it lands (a stature of 1.75 m means 1.75 m in
  // whichever body wears it).
  const CH_LIST = window.CAGE_CHAR ? window.CAGE_CHAR.list() : [];
  const whoOf = v => Math.round(+v || 0);
  // G2290 (PILOTS): THE CAREER'S PILOT WEARS THEIR BODY - window.CAGE_CREW_PILOT(key) (app.js, ?career=1 only) seats
  // that character (a chars_table key) in the pilot's seat in place of the racer; null hands the seat back.
  // The sandbox never sets it, so its pilot is the racer.
  const crewKey = window.FLYDIY_CREW_PILOT || null;
  const keyIdx = k => k ? CH_LIST.findIndex(c => c && c.key === k) : -1;
  const crewIdx = keyIdx(crewKey);
  const pilotIdx = crewIdx >= 0 ? crewIdx : keyIdx(window.CAGE_CHAR && window.CAGE_CHAR.RACER);
  const named = new Set([pilotIdx, P.cabOcc ? whoOf(P.cabWho) - 1 : -1].filter(i => i >= 0));
  const cycle = CH_LIST.map((c, i) => i).filter(i => !named.has(i));
  const S0 = window.GARAGE_SPEC && window.GARAGE_SPEC.get && window.GARAGE_SPEC.get();
  const regStr = String((S0 && (S0.reg || (S0.meta && S0.meta.reg))) || '');
  let cyc = 0;
  for (let i = 0; i < regStr.length; i++) cyc = (cyc * 31 + regStr.charCodeAt(i)) >>> 0;
  const charAt = i => charOf(CH_LIST[i]);
  // G2715 (CREW-SEATS): a body BY ITS KEY - the cabin's list, or a cast member in the registry without an order (the
  // crowd's, CHARACTERS G2970: the job's passengers are its people); the same rig, fetch and rebuild as by the list
  const charByKey = k => {
    if (!k) return null;
    const i = keyIdx(k);
    if (i >= 0) return charAt(i);
    let rig = null;   // (a key the registry does not know is never fetched: no failed load, no retry clock)
    try { rig = window.CAGE_CHAR ? window.CAGE_CHAR.rig(k) : null; } catch (e) { rig = null; }
    return rig ? charOf({ key: k, label: k }) : null;
  };
  function charOf(c) {
    const C = window.CAGE_CHAR;
    if (!C || !c) return null;
    let rig = null;
    try { rig = C.rig(c.key); } catch (e) { console.warn(e.message); return null; }
    const ready = !!C.ready(c.key);
    if (!ready && !CHAR_WAIT[c.key] && !CHAR_FAIL[c.key]) {   // (a failed key waits for its retry: CREW-LOAD-BACKOFF)
      CHAR_WAIT[c.key] = 1;
      if (window.BOOT) window.BOOT.expect('crew');   // the loading screen waits for the character
      C.load(c.key).then(d => {
        CHAR_WAIT[c.key] = 0;
        if (!d) { CHAR_FAIL[c.key] = { n: 1, t: 0 }; charRetry(c.key); }
        // G1985: a FAILED character rebuilds too - the seat keeps its undressed chain, and the layers that waited on the crew
        // (the energy layer's tank shape) settle on it now rather than on the next edit
        if (window.CAGE_UI && window.CAGE_UI.build) charRebuild();   // arms crewBuild before crew lands
        if (window.BOOT) window.BOOT.landed('crew', !!d, c.key);
      });
    }
    return { key: c.key, label: c.label, rig, ready };
  }
  // role: 'pilot' | 'cop' | 'pax' — the racer (or the hired pilot), the
  // co-pilot's select, or the cycle; null = no character (no registry, or
  // a mixed seat with the list run out): the seat is billed, no body drawn
  const charFor = role => {
    if (role === 'pilot') return pilotIdx >= 0 ? charAt(pilotIdx) : null;
    const v = role === 'cop' ? whoOf(P.cabWho) : 0;
    if (v >= 1) return charAt(v - 1);                  // one person, by name
    if (!cycle.length) return null;                    // mixed, nobody left
    const i = cycle[cyc % cycle.length]; cyc++;
    return charAt(i);
  };
  // G2715: a job's passenger - the body the job names, else one off the cycle at the seat's own offset (the cycle is
  // never advanced: the build's own occupants keep their faces whatever the job)
  const jobChar = (q, idx) => charByKey(q && q.key) || (cycle.length ? charAt(cycle[(cyc + idx) % cycle.length]) : null);
  const dressed = (occ, CH, role, idx) => {
    if (CH && CH.ready) {
      const inst = window.CAGE_CHAR.instance(CH.key);
      if (inst) {
        window.CAGE_CHAR.dress(inst, occ,
          fistOpts(P));
        occ.char = inst;
        // THE IDLE (G205): a passenger wears the sitting-idle clip on the
        // upper body (seat, recline and feet stay ours); a pilot only its
        // breathing and glances — the hands are the IK's. Phases differ per
        // seat so a cabin never moves in unison.
        const pax = role === 'pax';
        const amp = pax ? (P.paxIdle == null ? 1 : +P.paxIdle)
                        : (P.pilIdle == null ? 1 : +P.pilIdle);   // G2798: 1 when unset, as the defaults
        // the clip spec is kept on the occupant: a LIVE one wears the same
        // one in flight, stepped by the game loop instead of the ticker
        occ.animSpec = { key: 'sitidle', mode: pax ? 'body' : 'head', amp,
                         phase: (idx || 1) * 1.7 };
        if (window.CAGE_CHAR.animate && amp > 0)
          window.CAGE_CHAR.animate(inst, occ.animSpec);
      }
    }
    return occ;
  };
  // THE LIVE CREW: who crosses the join as a SKELETON instead of a bake.
  // Policy 'controls' (the default): whoever holds a moving control — the
  // pilot, a co-pilot with dual controls. 'all': everyone with a character.
  // 'none': the G210.2 bake for all. A dev flag, not a design row.
  const LIVE_POLICY = (typeof window !== 'undefined' && window.FLYDIY_CREW_LIVE)
    || 'controls';
  // THE FIST CLOSES ON THE GRIP (G279, the user: "it does not hold the
  // stick right anymore ... the crooked position of its wrist on the
  // throttle"). The grip solve aims the skeleton's WRIST at a point `palm` short
  // of the grip along the hand — and the drawn hand is the character's,
  // whose fingers close where ITS arm and hand lengths put them: measured
  // on the stock pilot, 5 cm up the stick from the palm point on the right
  // hand and 4 cm past it on both. So after the rig is dressed, each grip
  // job reads where the fist actually closed (CAGE_CHAR.fistAt), takes the
  // error in the hand's frame, and solves again with the target moved by
  // it; twice, since the arm's new angles shift the rig's wrist a little.
  // The correction rides the job (`fixH`) through the join, so the flown
  // solve — the same function, every frame — lands the same fist on the
  // same grip as the stick moves.
  // G3700 HANDS (the user: "a better grip on the yoke and throttle,
  // something real clean ... the normal in-game one is quite off by a few
  // cm"): a grip that declares its radius first gets each hand's curl
  // solved so the fingers' bone circle is the grip plus the finger's own
  // flesh (CAGE_CHAR.hollowAt), then the HOLLOW of that curl - the axis
  // the hand wraps - is what lands on the anchor; up to eight passes, to
  // 2 mm. A hand still over 20 cm out could not reach: the IK's finding,
  // recorded on occ.fistFit with the rest of the fit (curl, radius, error).
  // HANDS-2: the error is taken in the basis solveGripJob moves the target
  // in (the grip basis from the SHOULDER's approach) - it was read in the
  // hand bone's frame (the wrist solved from the ELBOW), and where those two
  // differ (the Cub's stick) every pass turned the correction, which grew
  // until the target passed the IK's 12 cm reach and the arm fell back to
  // its rest pose 33 cm off. Each job also keeps its best correction: a pass
  // that makes the error grow, or would put the hand out of reach, goes back
  // to the best and halves the step. Flesh 9 -> 18 mm: at 9 the finger pads
  // still sat 0.6-1.8 cm inside the grip.
  const FIST_FLESH = 0.018, FIST_TOL = 0.002, FIST_GIVEUP = 0.20, FIST_REACH = 0.12;
  const fitFists = (occ, CH, jobs, solveJob) => {
    if (!occ.char || !window.CAGE_CHAR.fistAt) return;
    const grips = jobs.filter(j => j.a.userData.grip && CHAINS[j.chain].arm);
    if (!grips.length) return;
    const CC = window.CAGE_CHAR, hollow = CC.hollowAt;
    const wantR = {};
    if (hollow) for (const j of grips) {
      const r = j.a.userData.gripR;
      if (r) wantR[CHAINS[j.chain].side] = r + FIST_FLESH;
    }
    // THE CURL: bisect each gripping hand's fist on its bone circle's
    // radius (a tighter curl draws a smaller circle over this range)
    const sides = Object.keys(wantR);
    if (sides.length) {
      const lo = {}, hi = {}, sv = occ.fistSolved = {};
      for (const sd of sides) { lo[sd] = 0.2; hi[sd] = 1.0; sv[sd] = 0.6; }
      for (let it = 0; it < 7; it++) {
        CC.dress(occ.char, occ, fistOpts(P, occ));
        for (const sd of sides) {
          const h = hollow(occ.char, sd);
          if (!h || h.r > wantR[sd]) lo[sd] = sv[sd]; else hi[sd] = sv[sd];
          sv[sd] = (lo[sd] + hi[sd]) / 2;
        }
      }
      CC.dress(occ.char, occ, fistOpts(P, occ));
    }
    const fit = occ.fistFit = {};
    const fp = new THREE.Vector3(), e = new THREE.Vector3(), q = new THREE.Quaternion(),
          rp = new THREE.Vector3();
    const st = new Map();
    // the fist's error against the grip, in the basis fixH is applied in
    const errOf = (j, out) => {
      const c = CHAINS[j.chain], side = c.side;
      let at = null, r = null;
      if (wantR[side]) { const h = hollow(occ.char, side, fp); if (h) { at = h.p; r = h.r; } }
      if (!at && CC.fistAt(occ.char, side, fp)) at = fp;
      if (!at) return null;
      occ.bones[c.root].getWorldPosition(rp);
      gripQuat(j.a, rp, q).invert();
      out.copy(at).sub(anchorWorld(j.a).p).applyQuaternion(q);
      return { r, err: out.length() };
    };
    for (let it = 0; it < 8; it++) {
      let moved = false;
      for (const j of grips) {
        const side = CHAINS[j.chain].side;
        const m = errOf(j, e);
        if (!m) continue;
        let s = st.get(j);
        if (!s) st.set(j, s = { best: Infinity, fix: null, e: new THREE.Vector3(), gain: 1, done: false });
        if (m.err < s.best) {
          s.best = m.err; s.fix = j.fixH ? j.fixH.clone() : null; s.e.copy(e);
        } else if (!s.done) {
          s.gain *= 0.5;                               // grew: back to the best, half the step
          if (s.gain < 0.1) s.done = true;
        }
        fit[side] = { label: j.label, fist: occ.fistSolved ? occ.fistSolved[side] : null,
                      r: m.r != null ? +m.r.toFixed(4) : null, err: +s.best.toFixed(4),
                      skip: s.best > FIST_GIVEUP, passes: it + 1 };
        // a hand that could not reach is the IK's finding, not the fit's
        if (s.done || s.best < FIST_TOL || s.best > FIST_GIVEUP) continue;
        j.fixH = (s.fix ? s.fix.clone() : new THREE.Vector3()).addScaledVector(s.e, -s.gain);
        if (solveJob(j) > FIST_REACH) {                // never push the hand out of reach
          j.fixH = s.fix ? s.fix.clone() : null;
          s.gain *= 0.5; if (s.gain < 0.1) s.done = true;
          solveJob(j);
        }
        moved = true;
      }
      if (!moved) break;
      CC.dress(occ.char, occ, fistOpts(P, occ));
    }
    // every hand ends on its best correction
    let back = false;
    for (const [j, s] of st) {
      const m = errOf(j, e);
      if (m && m.err > s.best + 1e-4) { j.fixH = s.fix ? s.fix.clone() : null; solveJob(j); back = true; }
    }
    if (back) CC.dress(occ.char, occ, fistOpts(P, occ));
  };
  // THE SOLES ON THE PEDALS (G468, item 25): fitFists' twin for the legs. A
  // leg job's target is the ANKLE, placed so the reference foot box has its
  // mid-sole (0.06 forward, 0.0725 below the ankle, bone frame) on the
  // pedal's centre. A dressed rig's shoe is another depth and length, so
  // its sole is read (CAGE_CHAR.soleAt, in the anchor's frame) and the
  // target moved by the difference: the contact patch of THIS shoe lands
  // where the reference sole would. Rides the job as `fixF` through the join.
  const fitSoles = (occ, CH, jobs, solveJob, s) => {
    if (!occ.char || !window.CAGE_CHAR.soleAt) return;
    const legs = jobs.filter(j => !j.a.userData.grip && !CHAINS[j.chain].arm);
    if (!legs.length) return;
    const sp = new THREE.Vector3(), e = new THREE.Vector3(), inv = new THREE.Matrix4();
    const refSole = new THREE.Vector3(0, -0.0725, 0.06);
    for (let it = 0; it < 2; it++) {
      let moved = false;
      group.updateMatrixWorld(true);
      for (const j of legs) {
        const side = CHAINS[j.chain].side;
        j.a.updateWorldMatrix(true, false);
        inv.copy(j.a.matrixWorld).invert();
        if (!window.CAGE_CHAR.soleAt(occ.char, side, inv, sp)) continue;
        // the anchor's frame is the ankle's (alignQ = the anchor's own
        // rotation for a fixed anchor), so the reference mid-sole is `refSole`
        // scaled by the stature; what is left after the last pass is the
        // residual (the target already carries fixF)
        e.copy(sp).addScaledVector(refSole, -(s || 1));
        if (e.lengthSq() < 1e-6 || e.length() > 0.20) continue;
        j.fixF = (j.fixF || new THREE.Vector3()).sub(e);
        solveJob(j);
        moved = true;
      }
      if (!moved) break;
      window.CAGE_CHAR.dress(occ.char, occ,
        fistOpts(P, occ));
    }
  };
  // G2715 (CREW-SEATS): A JOB'S PASSENGER IS ALWAYS LIVE (`job`): it crosses the join as a `people` record - never
  // baked, so the flown mesh and its bake are the build's whatever the job - and the flown side dresses it (a body
  // still on the wire here flies all the same: the record is the rig's pose, buildPeople fetches the body)
  const markLive = (occ, CH, role, idx, s, jobs, ctx, job) => {
    if (!job && (!occ.char || LIVE_POLICY === 'none')) return occ;
    if (!job && LIVE_POLICY !== 'all' && !jobs.some(j => j.ctl)) return occ;
    if (occ.char) for (const m of occ.char.meshes) m.userData.live = true;
    occ.live = { key: CH.key, role, idx: idx || 1, s, palm: ctx.palm, stickFwd: ctx.stickFwd || 0,
                 fist: P.pilFist == null ? 0.5 : +P.pilFist,
                 anim: occ.animSpec || (job ? { key: 'sitidle', mode: 'body', amp: P.paxIdle == null ? 1 : +P.paxIdle,
                                                phase: (idx || 1) * 1.7 } : null),   // (G2715: dressed's clip, body on the wire)
                 jobs: jobs.filter(j => j.ctl) };
    if (job) occ.live.job = true;
    // G2797: the two hands, only when set apart (one hand = the record as ever);
    // G3700 HANDS: or when a grip solved a hand's curl, which the flown dress wears
    if (+P.pilHandsApart || occ.fistSolved) {
      const fo = fistOpts(P, occ);
      Object.assign(occ.live, { fistL: fo.fistL, fistR: fo.fistR });
      if (+P.pilHandsApart) Object.assign(occ.live, { palmL: ctx.palmL, palmR: ctx.palmR });
    }
    LIVE_CREW.push(occ);
    return occ;
  };
  // job (G2715): a job's passenger { i, key } - the passenger's role and pose, no controls to hold, the job's body, live
  const seatOccupant = (seat, ST, idx, pose, job) => {
    const stick = ST && ST.stick, thr = ST && ST.thr, pedals = ST && ST.pedals;
    const role = job ? 'pax' : idx === 1 ? 'pilot' : seat.section ? 'pax' : 'cop';
    const CH = job ? jobChar(job, idx) : charFor(role);
    // no character, no body (the join still bills the seat); one is drawn
    // at its own height: the scale every seat number below multiplies is 1
    if (!CH) return null;
    const s = 1;
    const occ = bareRig(group, CH.rig);
    if (!occ) return null;
    occ.rig = CH.rig;
    occ.want = CH.key;   // KEY-BEFORE-BODY (app.js FLY_HAND.early): the character this seat wears once its body lands
    occ.fig.name = 'edCrew' + (idx || 1);
    occ.fig.scale.setScalar(s);
    const SP = seat.SP || sp1;
    const recline = clamp((SP.rake - 7) + (pose || POSE_PILOT).recline, -10, 55);
    applyPose(occ.bones,
              seatedPose(recline, !(stick || thr || pedals), SP.tilt));
    // SIT-OFFSET (the user 21 Nov: "additional controls to seat the pilot correctly in any seat, the position of his
    // bottom"): the bottom's fore/aft and up/down on the seat - the pilot's own pair, everyone else's (co-pilot,
    // passengers) the other; absent = 0, every saved build seats its crew where it did. The hands and feet IK onto the
    // controls after this, so they follow
    const sitZ = +(role === 'pilot' ? P.pilSitZ : P.paxSitZ) || 0, sitY = +(role === 'pilot' ? P.pilSitY : P.paxSitY) || 0;
    occ.fig.position.set(seat.x,
                         seat.panY + 0.03 + (0.085 + CH.rig.hipDrop) * s + sitY,
                         seat.zBack + 0.095 * s + 0.02 + sitZ);
    occ.fig.updateMatrixWorld(true);
    // FEET WITHOUT PEDALS (G205, the user: 'sliders for controlling the feet
    // position of the passengers. Something like the pedals for the pilots,
    // but without the actual pedals'): two fixed anchors on the floor of the
    // bay, fore-aft / height / spread from the sliders, the legs IK'd onto
    // them exactly as onto pedals — nothing is drawn.
    // TANDEM-FEET (the user, 4 Nov: the passengers' legs poke through on the Stearman and the Moth): with the pilot in bay 1
    // (G3515) the cockpit's second person sits in section 0 with no pedals, so `seat.section` left the legs in the frozen
    // pose and the shins hung through the belly. Anyone but the pilot, without pedals, stands on these anchors.
    const feet = (!pedals && (seat.section || !seat.pilot) && +P.paxFeetOn) ? (() => {
      const g = new THREE.Group(); group.add(g);
      const z = seat.zBack + (P.paxFeetZ == null ? 0.55 : +P.paxFeetZ);
      const y = A.floorAt(z) + (+P.paxFeetY || 0) + 0.072 * s;   // ankle over sole
      const hx = P.paxFeetX == null ? 0.14 : +P.paxFeetX;
      return { objL: anchorAt(g, [seat.x + hx, y, z]),
               objR: anchorAt(g, [seat.x - hx, y, z]) };
    })() : null;
    // (no early return any more: hands with nothing to hold REST ON THE
    // KNEES by IK below, so every occupant goes through the solver)
    // HANDS FOLLOW THE GEOMETRY (user 2026-08-19: the pilot crossed its
    // arms when the console moved from beside the seat to between the
    // seats). Each control is asked WHICH SIDE OF THIS SEAT it actually
    // sits on (+x is the occupant's left) and the near hand takes it; a
    // control on the centreline — a centre stick, a yoke — takes
    // whichever hand is left over. Nothing is hard-coded to a style.
    const sideOf = o => {
      if (!o) return null;
      // IN THE LAYER'S FRAME (G279): this compared the anchor's WORLD x with
      // the seat's layer-local x — the same number on a bench with the
      // layer at the origin, and 2.5 m apart in the game's shed, where the
      // mount sits off to one side. Every control then read as "right of
      // the seat", and a centre console was handed to the LEFT hand across
      // the pilot's lap — out of reach, and the fist fit blew up on it.
      const dx = group.worldToLocal(anchorWorld(o).p).x - seat.x;
      return dx > 0.06 ? 'L' : dx < -0.06 ? 'R' : null;
    };
    const other = h => h === 'L' ? 'R' : 'L';
    let hStick = stick && stickMode !== 1 && stickMode !== 4 ? sideOf(stick.obj) : null;
    let hThr = thr ? sideOf(thr.obj) : null;
    if (hStick && hThr && hStick === hThr) hThr = other(hStick);
    else if (hStick && !hThr) hThr = other(hStick);
    else if (hThr && !hStick) hStick = other(hThr);
    else if (!hStick && !hThr) { hStick = 'R'; hThr = 'L'; }
    const jobs = [];
    if (stick && stickMode === 4 && !thr) {
      // CAR-3: a steering wheel and no throttle lever - both hands on the rim
      jobs.push({ chain: 'armL', a: stick.objL, label: 'L→' + stick.label });
      jobs.push({ chain: 'armR', a: stick.objR, label: 'R→' + stick.label });
    } else if (stick) {
      const a = (stickMode === 1 || stickMode === 4)
        ? (hStick === 'L' ? stick.objL : stick.objR) : stick.obj;
      jobs.push({ chain: hStick === 'L' ? 'armL' : 'armR', a,
                  label: hStick + '→' + stick.label });
    }
    if (thr) jobs.push({ chain: hThr === 'L' ? 'armL' : 'armR', a: thr.obj,
                         label: hThr + '→' + (thr.job || 'throttle') });
    if (pedals) {
      jobs.push({ chain: 'legL', a: pedals.objL, label: 'L→pedal' });
      jobs.push({ chain: 'legR', a: pedals.objR, label: 'R→pedal' });
    } else if (feet) {
      jobs.push({ chain: 'legL', a: feet.objL, label: 'L→foot' });
      jobs.push({ chain: 'legR', a: feet.objR, label: 'R→foot' });
    }
    // debug record (the CAGE_DBG idiom): what went to which hand, and
    // where each grip actually sits relative to its own seat
    const rec = { seatX: +seat.x.toFixed(3), jobs: jobs.map(j => {
      const w = anchorWorld(j.a).p;
      return { chain: j.chain, label: j.label,
               get wrist() { return j.wrist; },
               dx: +(w.x - seat.x).toFixed(3),
               grip: [+w.x.toFixed(3), +w.y.toFixed(3), +w.z.toFixed(3)] };
    }) };
    DBG.stations.push(rec);
    const base = seatedPose(recline, false, SP.tilt);
    const ctx = { s, palm: (P.pilHandGrip != null ? P.pilHandGrip : 0.075) * s,
                  elbows: +P.pilElbows || 0, knees: +P.pilKnees || 0,
                  stickFwd: (+P.pilStickFwd || 0) * s,     // G3875
                  base, notes, poleFig: null };
    // G2797: each hand on its grip by its own amount when the hands are apart
    if (+P.pilHandsApart) {
      ctx.palmL = (P.pilGripL != null ? +P.pilGripL : ctx.palm / s) * s;
      ctx.palmR = (P.pilGripR != null ? +P.pilGripR : ctx.palm / s) * s;
    }
    const solveJob = j => {
      // WHICH MOVING PART HOLDS THE ANCHOR (live crew): the grip is authored
      // inside the control's own moving group (G240), so the first ancestor
      // the join knows as a ctlMove is the frame the flown hand follows
      let o = j.a.parent;
      while (o && !CTL_MOVING.some(m => m.name === o.name)) o = o.parent;
      j.ctl = o ? o.name : null; j.ctlObj = o || null;
      return solveGripJob(occ, j, ctx);
    };
    for (const j of jobs) solveJob(j);
    // HANDS ON THE KNEES (G205.2, the user: 'their hands are meant at
    // resting on their knees [...] they go through as we have made the feet
    // higher'). A hand with nothing to hold used to rest by FK, on a thigh
    // that the feet sliders have since lifted. Now it is a GRIP JOB like
    // any other, aimed at the knee the leg IK just placed: palm on the top
    // of the thigh just behind the knee, thumb inward and a little forward,
    // the wrist continuing the forearm — so the hands move with the knees
    // whatever the feet do. Second pass because it reads the solved knees.
    if (!stick && !thr) {
      const g = new THREE.Group(); group.add(g);
      group.updateWorldMatrix(true, false);
      const kneeJobs = [];
      for (const sd of ['L', 'R']) {
        const kw = occ.bones[sd === 'L' ? 'LeftLeg' : 'RightLeg'].getWorldPosition(new THREE.Vector3());
        const kl = group.worldToLocal(kw);
        kl.y += 0.05 * s; kl.z -= 0.03 * s;
        const a = gripAt(g, [kl.x, kl.y, kl.z], [sd === 'L' ? -1 : 1, 0, 0.35]);
        kneeJobs.push({ chain: 'arm' + sd, a, label: sd + '→knee' });
      }
      for (const j of kneeJobs) solveJob(j);
      rec.jobs.push(...kneeJobs.map(j => ({ chain: j.chain, label: j.label,
        get wrist() { return j.wrist; } })));
      jobs.push(...kneeJobs);
    }
    dressed(occ, CH, role, idx);
    fitFists(occ, CH, jobs, solveJob);
    fitSoles(occ, CH, jobs, solveJob, s);
    // THE BODY AS POSED (G3700): the click, the selection outline's pick and
    // the tank's crew clearance read the character's own skinned vertices
    if (occ.char && window.CAGE_CHAR.pickBody) window.CAGE_CHAR.pickBody(occ.char);
    REGRIP.push(() => {                // WS-554 A
      for (const j of jobs) solveGripJob(occ, j, ctx);
      if (occ.char && window.CAGE_CHAR && window.CAGE_CHAR.dress) window.CAGE_CHAR.dress(occ.char, occ, fistOpts(P, occ));
    });
    return markLive(occ, CH, role, idx, s, jobs, ctx, job);
  };
  // THE ANCHORS GO OUT WITH IT (G96). The lighting layer needs exactly what
  // this layer spent its life working out — where the floor is, where the
  // coaming lip is, how wide the cabin is at a station — and re-deriving them
  // over there would be a second description of the cabin.
  const DBG = window.CAGE_CREW = { stations: [], panel, floorN, A,
    // G272: the dark under the dash, for the join (craft space, see footwellOf)
    footwell: FOOTWELL,
    // G279: the plate's cut-outs behind the attitude indicators (craft space)
    holes: HOLES,
    // G240: the controls that ANSWER — name, pivot, axis, drive and travel,
    // for the join. Filled as they are drawn, so a station without a stick
    // publishes nothing rather than a part with no geometry.
    moving: CTL_MOVING,
    // WS-493: the static controls' grips (the hand brake lever), for the join: { key, obj }
    spots: CTL_SPOTS,
    // LIVE CREW: the occupants that fly as skeletons (see markLive), and the
    // solver the flown side runs on them — the editor's own, not a copy
    live: LIVE_CREW,
    regrip: REGRIP,                    // WS-554 A: the occupants' grips, solved again where the controls stand
    ik: { bareRig, solveGripJob, anchorWorld, CHAINS },
    // G180: `section` (0 the cockpit, n the n-th bay behind it) and `filled`
    // ride out with each seat — the join reads the capacity, the occupancy
    // and the loading numbers off this one list
    // SEATS: `kg`, the drawn seat's own mass (its preset's), so the join bills each seat as drawn
    // SEAT-CG (16 Nov 2026, the user: "Fix the balance" - the LS4's pilot lying back): `cgFwd`, how far ahead of the
    // seat's back its occupant's mass centre sits (the join's station). The join's rule was 0.20 m for every seat;
    // the drawn pilot's own mass centre (its posed bones, Winter's segment fractions) bears it out upright (0.19) but
    // a reclined back lays the torso aft: 0.127 m in the Archaeopteryx's 42 deg seat, 0.088 m in the LS4's 50. Fitted
    // on a sweep of the drawn body (13-61 deg, within 4 mm): the torso's shift goes as the sine of the back's
    // recline (the seat's rake, plus the pilot's own recline row on the pilot's seat), the legs' with the pedals'
    // distance - anchored on the old rule at the upright default (rake 13, recline 0, pedals 0.90). BLENDED IN between
    // 28 and 42 deg of back (a smoothstep): the conventional seats - the Cubs' and Jodels' 25-27 deg, the certified
    // Rufus - keep the old rule to the millimetre (it reads 2-4 cm forward of their drawn body: a fleet-wide re-baseline
    // that is A0's to call, not done here); the sailplanes' supine seats (34-56 deg) take the measured body. Seat
    // geometry only (no character needed): the same number headless and in the game
    seatsAt: seats.map(s2 => {
      const effD = Math.max(13, (+s2.SP.rake || 13) + (s2.pilot ? (+P.pilRecline || 0) : 0)), eff = effD * D2R;
      const pz = s2.pilot && P.pedalZ != null ? +P.pedalZ : 0.90;
      const body = 0.20 - 0.195 * (Math.sin(eff) - Math.sin(13 * D2R)) + 0.16 * (pz - 0.90);
      const t = Math.min(1, Math.max(0, (effD - 28) / 14)), wB = t * t * (3 - 2 * t);
      const cgFwd = 0.20 + wB * (body - 0.20);
      return { x: s2.x, zBack: s2.zBack, pilot: !!s2.pilot,
               panY: s2.panY, section: s2.section | 0,
               filled: !!s2.filled, kg: s2.kg, cgFwd: +cgFwd.toFixed(4) };
    }),
    seats: seats.map(s2 => ({ x: +s2.x.toFixed(3),
      panY: +s2.panY.toFixed(3), h: s2.SP.h, rake: s2.SP.rake,
      tilt: s2.SP.tilt })) };
  const occs = [];
  const pilotOcc = P.pilOn ? seatOccupant(pilot, st1, 1, POSE_PILOT) : null;
  if (pilotOcc) occs.push(pilotOcc);
  // A BODY IN EVERY FILLED SEAT (G180). A retired all-seats switch used to put
  // one in every seat that was not the pilot's; the sections say who is aboard now, and the
  // join bills exactly the bodies drawn here — what you see is what weighs.
  // The cockpit's second occupant flies from its own station in the pilot's
  // pose; a bay's occupants rest their hands in the passenger pose.
  // G2715 (CREW-SEATS): THE JOB'S PEOPLE. A seat the accepted load fills takes the job's passenger (its body, the
  // passenger's pose, hands resting, LIVE: flown by the join's `people`), whether the build seats someone there or not;
  // the build's occupant it replaces, or one the job does not carry, is seated as ever and goes to the ghost (the tank
  // fit's, never drawn nor flown). A job's passenger's meshes are tagged `crewJob`: the tank fit never clears them.
  const toGhost = o => {
    ghostOf().add(o.fig);
    const k = LIVE_CREW.indexOf(o);
    if (k >= 0) LIVE_CREW.splice(k, 1);
    if (o.char && window.CAGE_CHAR.unanimate) window.CAGE_CHAR.unanimate(o.char);
  };
  for (let si = 0; si < seats.length; si++) {
    if (seats[si] === pilot) continue;
    const jp = JOB ? JOB.pax.find(q => q.i === si) || null : null;
    if (seats[si].filled) {
      const o = seatOccupant(seats[si], stn[si], si + 1,
                             (seats[si].section || !stn[si]) ? POSE_PAX : POSE_PILOT);   // (G3515: no station, no stick to hold)
      if (o && JOB && (jp || JOB.empty.includes(si))) toGhost(o);
      else if (o) occs.push(o);
    }
    if (jp) {
      const o = seatOccupant(seats[si], null, si + 1, POSE_PAX, jp);
      if (o) { o.fig.userData.crewJob = true; occs.push(o); }
    }
  }
  DBG.ghost = ghost;
  DBG.job = JOB ? JSON.stringify(JOB) : null;
  // PILOT-SNAP (REDS, 21 Dec 2026, the user: "the pilot missing in most of my flights"): WHO IS DRAWN, AND IN WHICH BODY -
  // each occupant's figure and the character it wears ('-' while its body is still on the wire). The roll-out keys its
  // snapshot on it (app.js snapKey): a load's sync froze the flown aeroplane while the racer was still loading (an
  // undressed chain is neither live nor baked: no pilot), the body landed and dressed the shed's crew, and every
  // roll-out of the same build skipped the snapshot (TANK-LOOP, 2 Dec) and flew the frozen one without its pilot
  DBG.bodies = occs.map(o => o.fig.name + ':' + (o.char ? o.char.key : '-')).join(',');
  // KEY-BEFORE-BODY: ...and the character each figure WILL wear (DBG.bodies once every body has landed)
  DBG.wants = occs.map(o => o.fig.name + ':' + (o.want || '-')).join(',');
  {
    const aboard = seats.filter(s2 => s2.filled).length;
    notes.push('aboard ' + aboard + '/' + seats.length);
  }

  // ---- the eye point ----
  // WORLD -> THE GROUP'S OWN FRAME (G41.2, user: "the eyesight line of
  // the pilot has not been properly rotated like the rest of the
  // plane"). head.matrixWorld includes whatever transform the build is
  // mounted under — identity on the bench pages, the sit/yaw mount in
  // the game editor — so a world point added as a LOCAL child of
  // `group` was transformed twice (the floating line), and the world
  // heights fed cage-frame numbers (eye/head-clr read wrong under the
  // mount). Everything here now converts back through the group's own
  // world matrix: exact everywhere, a no-op standalone. The IK and
  // reach code above needs none of this — it is relative world math,
  // invariant under a rigid mount.
  // THE EYE POINT IS PUBLISHED (G107, the interior view): computed whenever
  // there IS a pilot, in WORLD space because that is the frame a camera lives
  // in. (Its ball and sight-line markers are retired, G3700.)
  //
  // THE HEADS RIDE ALONG. A camera at the eye point is inside the skull, and
  // the view has no business learning the skeleton to find it — so the layer
  // that built them hands them over.
  const eyeOff = pilotOcc && pilotOcc.rig.eye;
  if (eyeOff) {
    const head = pilotOcc.bones.Head;
    head.updateWorldMatrix(true, false);
    const eyeW = new THREE.Vector3().fromArray(eyeOff)
      .applyMatrix4(head.matrixWorld);
    const fwdW = new THREE.Vector3(0, 0, 1)
      .applyQuaternion(head.getWorldQuaternion(new THREE.Quaternion()));
    if (typeof window !== 'undefined')
      window.CAGE_CREW_EYE = { p: eyeW.toArray(), fwd: fwdW.toArray(),
                               // a character's head is part of ONE skinned
                               // body (G204): while you look out of it the
                               // whole body is what there is to hide — the
                               // PILOT's only; the co-pilot stays in view
                               heads: pilotOcc.char ? pilotOcc.char.meshes : [] };
  } else if (typeof window !== 'undefined') window.CAGE_CREW_EYE = null;
  // cabin height at the pilot station — the number the pilot judges
  {
    const fl = A.floorAt(pilot.zBack + 0.20);
    notes.unshift('cabin h ' + (A.roofY - fl).toFixed(2));
  }
  // THE PANEL REPORTS WHAT IT COULD NOT FIT, rather than quietly dropping it.
  // An aeroplane whose cabin is too narrow for the panel it bought is a design
  // problem, and the bench is where a design problem is supposed to show.
  if (panel) {
    notes.push('panel ' + panel.fit + ' ' + panel.n + ' instr' +
      (panel.overflow ? ' (' + panel.overflow + ' DID NOT FIT)' : ''));
    if (floorN) notes.push('floor');
  }
  if (stat && notes.length)
    stat.textContent += '  ·  crew: ' + notes.join(' · ');
};
})();
