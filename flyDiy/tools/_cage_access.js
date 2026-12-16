// CAGE ACCESS LAYER (G83) — THE FITTINGS, ON THE LIVE CAGE.
//
// The third piece of GEN_ACCESS and the one you can see. The table
// (60_gen_spec.js) says WHAT this aeroplane needs and what each thing serves;
// _fit_site.js says WHERE each one goes; _fit_gen.js draws the shapes. This
// puts them together and hangs the result on the aeroplane.
//
// Load order: _cage_gen -> _gear_kit -> _gear_gen -> _fit_site -> _fit_gen ->
// _cage_gear -> THIS -> _cage_ui. It CHAINS PAGE.post (the crew layer assigns
// it directly, everything after chains) and appends one group to the panel.
//
// ---------------------------------------------------------------------------
// UNITS, AND THIS IS THE TRAP IN THIS FILE.
//
// The surface field is in CAGE UNITS, not metres — it is built inside
// buildCage2 from the cage's own coordinates, and metres only happen at
// display, where everything is multiplied by FS = CAGE_UNIT x planeScale.
// CAGE_UNIT is 1.0 and planeScale defaults to 1, so the two coincide on the
// stock build and a units error here would be invisible until somebody scaled
// an aeroplane.
//
// GEN_ACCESS is in METRES, because a filler cap is 75 mm on every aeroplane
// ever built. So the target is divided by FS going IN, and the site that comes
// back is multiplied by FS coming OUT. After that everything is metric and the
// group is NOT scaled — exactly what the gear layer does, and for the same
// stated reason: "the hardware is metric and never scales; the crew layer's
// rule, and the reason a wheel can be a ruler".
//
// ---------------------------------------------------------------------------
// THE FRAME COMES FROM THE SITE, NOT FROM THE AIRFRAME CONTRACT, and this is a
// considered departure from the plan this arc was written against.
//
// `fitFrame(AF, z, ang)` was the intended mount and it is a good one — it is
// what the whole undercarriage hangs off. But AF is a 96 x 72 ray-cast TABLE
// and its normal is a finite difference across that grid, while the site's
// normal comes from the actual triangle the fitting lands on. On a flat flank
// they agree; on the turtledeck's curvature and around the boom's taper the
// triangle is simply more accurate, and a filler cap that leans is the most
// obvious way a bolted-on part looks wrong.
//
// The second reason is availability: the gear layer only publishes AF when the
// aeroplane HAS gear (it returns before that), so mounting on AF would mean a
// gearless design silently loses every fitting.
//
// AF is still used where it is genuinely better — the conforming surface for a
// large plate — and the two derivations are still cross-checked against each
// other, in _fit_check.js, which is where a drifting frame convention gets
// caught rather than in the picture.
'use strict';
(() => {

const PAGE = window.CAGE_PAGE || (window.CAGE_PAGE = {});
const CG2 = window.CAGE2, GG = window.GEAR_GEN, K = window.GEAR_KIT;
let OPEN_BAND = { P: null, v: null };     // G3519: the open cockpits' crown band, once a build
const SITE = window.FIT_SITE, FG = window.FIT_GEN;
// the fittings that are ANCHORS (a hand or a foot or a rope pulls on them): on the pillars, these go to a pillar
const PIL_ANCHORS = new Set(['step', 'grabHandle']);
if (!SITE || !FG || !K) {
  console.error('cage access layer: fitting modules not loaded');
  return;
}

// ---- parameters -----------------------------------------------------------
// One switch for the layer and one per FAMILY, because "turn the aerials off"
// is a thing somebody wants and "turn the fuel drain off" is not — a fitting
// is either required or it is absent, and the table already decides that.
const accDef = {
  accOn: 1,
  accFluids: 1, accAccess: 1, accInstr: 1, accAerials: 1, accHandling: 1, accBeacon: 1,
  accDetail: 1,
};
PAGE.defaults = Object.assign(accDef, PAGE.defaults || {});

// THE NUDGES, GENERATED FROM THE DECLARED TABLE (user, 2026-08-31: "There
// should be options for fine tuning the position of accessories").
//
// Nothing about a fitting's placement was adjustable — GEN_ACCESS is 19 rows
// each carrying an `at(R)`, and the panel offered the five family switches and
// one fastener-density slider and nothing else. Two rows per fitting is 38
// rows, which is the honest answer and the one `eng_*` already lives with; the
// alternative designs (a picker plus two sliders, a per-family offset) each
// trade a real capability for a shorter list.
//
// They are GENERATED from GEN_ACCESS's own keys rather than typed out, so a
// row added to the table gets its nudges for free and a row removed cannot
// leave an orphan behind. They are EXPERT-level and grouped by family, so the
// panel is unchanged until somebody goes looking.
//
// THE UNITS ARE THE TABLE'S OWN, which is the whole reason this is cheap:
// `sL` is metres aft of the firewall and `lv` is a RAIL INDEX (0 keel, 2
// waist, 4 ceiling, 5 roof), so `along` is a length and `around` is a rail
// offset. The nudge is added BEFORE `snap` runs, which is what makes a nudge
// on a ring-snapped fitting step ring by ring instead of sliding off its frame.
const accFitKeys = () => {
  const T = (typeof GEN_ACCESS !== 'undefined') ? GEN_ACCESS : window.GEN_ACCESS;
  return T ? Object.keys(T) : [];
};
const ACC_KEYS = accFitKeys();
// FITTINGS-MANUAL: what the auto site was, per fitting, on the last build ({ kind, z, h }: z metres from the firewall
// along the table's tape, h percent of the local height on a flank - or the span / chord on a wing) - the follow rows
// read it, and unticking one writes it as the row's own, so a fitting taken by hand starts exactly where it stood.
// ABSENT ROWS ARE AUTO: the keys are not in the defaults, so no file written before them carries them.
let AUTO = {}, AUTO_BUILT = false;
const autoVal = (k, q) => (AUTO[k] && AUTO[k][q] != null ? AUTO[k][q] : null);
// (a fitting this aeroplane does not carry has no rows once a build has said so)
const handKind = k => (AUTO[k] ? AUTO[k].kind : (AUTO_BUILT ? 'none' : 'flank'));
const handVal = v => (v == null || v === '' || !isFinite(+v) ? null : +v);
for (const k of ACC_KEYS) { accDef['acc_' + k + '_sL'] = 0;
                            accDef['acc_' + k + '_lv'] = 0; }

const GROUP = ['9 · fittings', [
  ['accOn', 'access layer', 0, 1, 1, ['off', 'on']],
  ['families', [
    ['accFluids',   'fuel & oil',    0, 1, 1, ['off', 'on']],
    ['accAccess',   'inspection',    0, 1, 1, ['off', 'on']],
    ['accInstr',    'instruments',   0, 1, 1, ['off', 'on']],
    // COMMS-SECTION (8 Nov): the aerials are Communications' (the garage's part `comms`), the skin beacon is a light
    // (Lights) - two switches where one was; a file with no accBeacon takes accAerials' (_cage_gen.js, the load door)
    ['accAerials',  'aerials', 0, 1, 1, ['off', 'on']],
    ['accBeacon',   'anti-collision beacon', 0, 1, 1, ['off', 'on']],
    ['accHandling', 'steps & handles',  0, 1, 1, ['off', 'on']],
  ], 'open', { when: P => +P.accOn }],
  ['detail', [
    ['accDetail', 'fastener density', 0.4, 2, 0.05, { when: P => +P.accOn }],
  ], { when: P => +P.accOn }],
], 'open'];
// one subgroup per family, filled after FAMILY is declared (below) so the two
// tables cannot disagree about which fitting belongs where
// FITTINGS-MANUAL (the user, 27 Oct: "the auto place messes up; every fitting must be placeable BY HAND ... The move
// controls should NOT be hidden under expert rows"): the PLACEMENT subgroup, in the normal panel, one fore/aft and one
// height row per fitting - each follows the auto site until it is unticked (the frames' follow widget, T2.1)
GROUP[1].push(['placement', [], { when: P => +P.accOn }]);
GROUP[1].push(['fine placement', [], { when: P => +P.accOn, level: 'expert' }]);
(PAGE.groupsOverride || (PAGE.groups = PAGE.groups || [])).push(GROUP);

// which family a row belongs to — declared here rather than in the table,
// because it is a fact about the PANEL (what a person wants to switch off
// together), not about the aeroplane
const FAMILY = {
  doorHandle: 'accHandling',                                          // G310
  fuelCap: 'accFluids', fuelCapWing: 'accFluids', fuelDrain: 'accFluids',
  oilDoor: 'accFluids', staticDrain: 'accFluids',
  inspTail: 'accAccess', inspBelly: 'accAccess', inspAileron: 'accAccess',
  baggageDoor: 'accAccess',
  staticPort: 'accInstr', venturi: 'accInstr', oatProbe: 'accInstr',
  commAerial: 'accAerials', navAerial: 'accAerials', xpdrAerial: 'accAerials',
  gpsAerial: 'accAerials', eltAerial: 'accAerials',                 // COMMS-SECTION ready 2
  beacon: 'accBeacon',                                              // COMMS-SECTION: a light, not a radio
  step: 'accHandling', grabHandle: 'accHandling', tieDownTail: 'accHandling',
};

// ---- and now the nudge rows, one pair per declared fitting ----------------
// Built here because FAMILY is what decides the grouping and it is declared
// just above; the group itself was pushed with the rest of the panel so its
// position in the tree is not an accident of load order.
{
  const bin = {};
  for (const k of ACC_KEYS) (bin[FAMILY[k] || 'accOn'] || (bin[FAMILY[k] || 'accOn'] = [])).push(k);
  const NAME = { accFluids: 'fuel & oil', accAccess: 'inspection',
                 accInstr: 'instruments', accAerials: 'aerials', accBeacon: 'anti-collision beacon',
                 accHandling: 'steps & handles', accOn: 'unfamilied' };
  const host = GROUP[1][GROUP[1].length - 1][1];
  const hostHand = GROUP[1][GROUP[1].length - 2][1];
  const T = (typeof GEN_ACCESS !== 'undefined') ? GEN_ACCESS : window.GEN_ACCESS;
  for (const fam of Object.keys(bin)) {
    const hand = [];
    for (const k of bin[fam]) {
      const label = (T && T[k] && T[k].name) ? T[k].name : k;
      const on = T && T[k] ? T[k].on : null;
      if (on === 'cowl') continue;                 // the cowl draws its own oil door (G213)
      const wing = on === 'wing' || on === 'wing2';
      const opt = q => ({ follow: () => autoVal(k, q), followTitle: 'auto - the table places it; untick to place it ' +
        'by hand (tick again, or double-click the label: back to auto)' });
      hand.push(['acc_' + k + '_z', label + (wing ? ' — span' : ' — fore/aft'), wing ? 0 : -3, wing ? 9 : 12, 0.005,
                 Object.assign({ dim: 'm', when: P => handKind(k) !== 'none' }, opt('z'))]);
      hand.push(['acc_' + k + '_h', label + (wing ? ' — chord' : ' — height %'), 0, wing ? 1.7 : 100, wing ? 0.01 : 0.5,
                 Object.assign({ when: P => ['flank', 'wing'].includes(handKind(k)) }, opt('h'))]);
      // WS-231 (the user, 6 Dec, on the C172's nav aerial: "Move the antenna, and add a garage control for moving it
      // manually"): a centreline fitting (crown, keel) moves ACROSS too - metres off the centreline, starboard +, round
      // the section's own arc (handSites); auto is the centreline (0), and an absent row is 0: no file moves
      hand.push(['acc_' + k + '_x', label + ' — across', -0.6, 0.6, 0.005,
                 Object.assign({ dim: 'm', when: P => handKind(k) === 'spine' }, opt('x'))]);
    }
    if (hand.length)
      hostHand.push([NAME[fam] || fam, hand,
                     { when: P => +P.accOn && +(P[fam] === undefined ? 1 : P[fam]) }]);
    const rows = [];
    for (const k of bin[fam]) {
      const label = (T && T[k] && T[k].name) ? T[k].name : k;
      rows.push(['acc_' + k + '_sL', label + ' — along', -1.5, 1.5, 0.01,
                 { dim: 'm' }]);
      rows.push(['acc_' + k + '_lv', label + ' — around', -2, 2, 0.05]);
    }
    host.push([NAME[fam] || fam, rows,
               { when: P => +P.accOn && +(P[fam] === undefined ? 1 : P[fam]) }]);
  }
}

// the fastener pitch each construction actually uses, so a screwed panel on an
// alloy aeroplane carries alloy's own row rather than a chosen number. Read
// off GEN_BUILD_GRAMMAR when the core is present; the benches have no core.
function pitchFor(material) {
  const G = (typeof GEN_BUILD_GRAMMAR !== 'undefined') ? GEN_BUILD_GRAMMAR
          : (window.GEN_BUILD_GRAMMAR || null);
  const row = G && G[material];
  // a panel screw is not a skin rivet: it is a machine screw at 40-60 mm,
  // where a rivet row is at 24. Scaled off the row so the two stay related.
  if (row && row.fastener) return Math.max(0.030, row.fastener.pitch * 2.0);
  return 0.048;
}

// the mounting frame at a site lives in _fit_site.js, so the gate builds the
// same one the aeroplane does — see THE MOUNTING FRAME AT A SITE there.
const frameAt = SITE.frameAt;

// ---------------------------------------------------------------------------
// BY HAND (FITTINGS-MANUAL, 2026-10-27)
// ---------------------------------------------------------------------------
// The user: "the auto place messes up; every fitting must be placeable BY HAND". Two numbers a fitting, the table's
// own tape: FORE/AFT is metres from the firewall along the body (the field's sL - the same tape every row of
// GEN_ACCESS is written in), HEIGHT is percent of the section at that station on the flank (0 the keel, 100 the
// top), so a hand-placed handle keeps its place on the side when the fuselage is reshaped. No snap: the site is the
// skin's own point there (the field's exact barycentric lookup), and everything after the site - the frame, the
// sagitta lift, the clip, the bags - is today's. A centreline fitting (crown, keel) takes the fore/aft only, a wing
// fitting its span (m from the root) and chord (the field's lv), a rod or boom fitting its station; the cowl's oil
// door is the cowl's (G213) and has none.
function handKindOf(row, atLV) {
  const on = row.on;
  if (on === 'cowl') return 'none';
  if (on === 'rod' || on === 'boom') return on;
  if (on === 'wing' || on === 'wing2') return 'wing';
  if (on === 'door') return 'flank';
  return atLV === 'crown' || atLV === 'keel' ? 'spine' : 'flank';
}
// the section's keel and top at a station (the spine chains, interpolated - crownSite), and a height as a percent
const sectionYs = (mesh, sLc) => {
  const top = SITE.crownSite(mesh, sLc, 1), keel = SITE.crownSite(mesh, sLc, -1);
  return top && keel && top.p[1] > keel.p[1] + 1e-6 ? [keel.p[1], top.p[1]] : null;
};
// the field at a point of the skin (the door handle's auto site is walked along the door's edges, not looked up):
// the face under the point in the side view, on its flank, nearest in x, its corners' field interpolated
function fieldAt(mesh, p) {
  const V = mesh.V, A = mesh.A;
  if (!V || !A) return null;
  let best = null;
  for (const f of mesh.F) {
    const v = f.v;
    if (v.length < 3 || v.some(i => !A[i])) continue;
    for (let t = 1; t + 1 < v.length; t++) {
      const a = V[v[0]], b = V[v[t]], c = V[v[t + 1]];
      if ((a[0] + b[0] + c[0]) * p[0] <= 0) continue;
      const den = (b[1] - c[1]) * (a[2] - c[2]) + (c[2] - b[2]) * (a[1] - c[1]);
      if (Math.abs(den) < 1e-12) continue;
      const w0 = ((b[1] - c[1]) * (p[2] - c[2]) + (c[2] - b[2]) * (p[1] - c[1])) / den;
      const w1 = ((c[1] - a[1]) * (p[2] - c[2]) + (a[2] - c[2]) * (p[1] - c[1])) / den;
      const w2 = 1 - w0 - w1;
      if (w0 < -1e-6 || w1 < -1e-6 || w2 < -1e-6) continue;
      const dx = Math.abs(a[0] * w0 + b[0] * w1 + c[0] * w2 - p[0]);
      if (!best || dx < best.dx) {
        const fa = A[v[0]], fb = A[v[t]], fc = A[v[t + 1]];
        best = { dx, A: fa.map((x, i) => x * w0 + fb[i] * w1 + fc[i] * w2) };
      }
    }
  }
  return best && best.dx < 0.05 ? best.A : null;
}
const r4 = v => (v == null || !isFinite(v) ? null : Math.round(v * 1e4) / 1e4);
// THE AUTO SITE, as the two hand numbers (what the follow rows show, and where a fitting taken by hand starts)
function autoOf(row, kind, sites, atSL0, mesh, K2) {
  const out = { kind, z: null, h: null };
  if (kind === 'rod' || kind === 'boom') { out.z = r4(atSL0); return out; }
  if (!sites.length) return out;
  const s = sites.find(q => q.side === 'star') || sites[0];
  if (kind === 'wing') { out.z = r4(s.sL); out.h = r4(s.lv); return out; }
  if (kind === 'spine') out.x = 0;                // WS-231: the auto site is on the centreline
  let sLc = s.sL;
  if (s.mat === 'door' || sLc == null) { const f = fieldAt(mesh, s.p); sLc = f ? f[0] : null; }
  if (sLc == null) return out;
  out.z = r4(sLc * K2);
  if (kind === 'flank') {
    const ys = sectionYs(mesh, sLc);
    if (ys) out.h = r4((s.p[1] - ys[0]) / (ys[1] - ys[0]) * 100);
  }
  return out;
}
// WS-231 ACROSS THE SPINE: a crown (keel) fitting xC cage units off the centreline, starboard +. The rails run lv 0 at the
// keel to 5 at the crown, so from the centreline's rail down (up) the flank the point's |x| grows to the section's
// half-width at the waist: walked in 0.05 steps, bracketed, bisected. Past the half-width it CLAMPS there (the editor
// takes a typed value past the row's range; the section decides what is possible). Nothing found: the centre site.
function spineAcross(mesh, sLc, atLV, xC, want) {
  const sgn = xC < 0 ? -1 : 1, side = sgn > 0 ? 'star' : 'port', top = atLV !== 'keel';
  const xAt = lv => { let b = null;
    for (const h of SITE.fieldHits(mesh, SITE.AX_RAIL, sLc, lv)) if (h.p[0] * sgn > -1e-4 && (!b || h.p[0] * sgn > b.p[0] * sgn)) b = h;
    return b ? b.p[0] * sgn : null; };
  const want0 = Math.abs(xC), lv0 = top ? 5 : 0, d = top ? -0.05 : 0.05;
  let a = lv0, xa = xAt(lv0), b = null;
  if (xa == null) xa = 0;
  for (let k = 1; k <= 50; k++) {
    const lv = lv0 + d * k, x = xAt(lv);
    if (x == null) continue;
    if (x >= want0) { b = lv; break; }
    if (x < xa - 1e-6) break;                     // past the waist: the half-width is the last point
    a = lv; xa = x;
  }
  let lv = a;
  if (b != null) for (let i = 0; i < 30; i++) { const m = (a + b) / 2, x = xAt(m); if (x == null) break; if (x < want0) a = m; else b = m; lv = (a + b) / 2; }
  const got = SITE.accessSites(mesh, { sL: sLc, lv, snap: 'free', side });
  return got.length ? got : SITE.accessSites(mesh, { sL: sLc, lv: atLV, snap: 'free', side: want });
}
// THE HAND SITE: the skin's point at that station and height, on the asked flank(s)
function handSites(row, kind, zM, hV, atLV, want, mesh, K2, WF, xM) {
  if (kind === 'wing')
    return WF ? SITE.accessSites(WF, { sL: zM, lv: hV != null ? hV : row.at.lv, sC: row.at.sC, snap: 'free',
                                       side: row.side, allow: [row.on] }) : [];
  const sLc = zM / K2;
  if (kind === 'spine') return xM ? spineAcross(mesh, sLc, atLV, xM / K2, want) : SITE.accessSites(mesh, { sL: sLc, lv: atLV, snap: 'free', side: want });
  const ys = sectionYs(mesh, sLc);
  if (!ys) return [];
  const yT = ys[0] + Math.max(0, Math.min(100, hV != null ? hV : 50)) / 100 * (ys[1] - ys[0]);
  // the rail coordinate whose flank point stands at that height: lv runs keel (0) to roof (5) up the flank, so
  // its height is monotone and a bisection settles it
  const sgn = want === 'port' ? -1 : 1;
  const yAt = lv => {
    let b = null;
    for (const h of SITE.fieldHits(mesh, SITE.AX_RAIL, sLc, lv))
      if (h.p[0] * sgn > -1e-4 && (!b || h.p[0] * sgn > b.p[0] * sgn)) b = h;
    return b ? b.p[1] : null;
  };
  let lo = 0, hi = 5;
  const y0 = yAt(lo), y1 = yAt(hi);
  if (y0 == null || y1 == null) return [];
  let lv;
  if (yT <= y0) lv = lo; else if (yT >= y1) lv = hi;
  else {
    for (let i = 0; i < 40; i++) {
      const m = (lo + hi) / 2, ym = yAt(m);
      if (ym == null) break;
      if (ym < yT) lo = m; else hi = m;
    }
    lv = (lo + hi) / 2;
  }
  return SITE.accessSites(mesh, { sL: sLc, lv, snap: 'free', side: want, allow: row.on === 'door' ? ['door'] : [] });
}

// ---------------------------------------------------------------------------
// THE OTHER TWO SURFACES (G84)
// ---------------------------------------------------------------------------
// An aeroplane has three skins and they are three different kinds of thing.
// The fuselage cage is a mesh with a surface field, in CAGE UNITS. The wing is
// a mesh with the SAME FIELD MEANING SOMETHING ELSE, already in metres. The
// cowl is not a mesh at all — it is an analytic surface with a closed form.
// Pretending they were one would have meant giving two of them a coordinate
// they do not have.

// THE WING. Its meshes are built by _cage_wing.js with an `aStruct` attribute
// (its line 293) and added to the scene UNSCALED, so they are already in
// metres — unlike the cage, whose field is in cage units and whose targets
// must be divided by FS. Reading them out of the live group rather than off a
// published handle keeps this working while that layer is being reworked, and
// bakes each mesh's own placement in through `xf`.
function wingField(mount, plane) {
  // G185: the second plane's field is its own group's, named 'wing2'
  const W0 = window.CAGE_WING;
  const W = (plane && W0 && W0.planes && W0.planes[plane]) ? W0.planes[plane] : W0;
  const NAME = plane ? 'wing' + (plane + 1) : 'wing';
  if (!W || !W.group || !SITE.geoMesh) return null;
  const recs = [];
  W.group.updateMatrixWorld(true);
  const inv = mount ? new THREE.Matrix4().copy(mount.matrixWorld).invert()
                    : null;
  const tmp = new THREE.Matrix4(), v = new THREE.Vector3();
  W.group.traverse(o => {
    if (!o.isMesh || !o.visible || !o.geometry) return;
    if (!o.geometry.attributes || !o.geometry.attributes.aStruct) return;
    tmp.copy(o.matrixWorld);
    if (inv) tmp.premultiply(inv);
    recs.push({ geo: o.geometry, name: NAME,
                xf: q => { v.set(q[0], q[1], q[2]).applyMatrix4(tmp);
                           return [v.x, v.y, v.z]; } });
  });
  return recs.length ? SITE.geoMesh(recs) : null;
}

// THE COWL, evaluated rather than searched. `surfPoint(th, z)` is the shell's
// own closed form (_cowl_gen.js:311) and the cowl's origin is its firewall, so
// the whole placement is two evaluations and the group's offset. th is the
// section angle: 0 the starboard flank, pi/2 the crown, pi the port flank.
//
// The normal comes from two finite differences ON THE SURFACE ITSELF rather
// than from a mesh, which is the one case in this arc where the analytic
// answer is strictly better than the triangles.
function cowlSite(row, P) {
  const CW = window.COWL_GEN, CC = window.CAGE_COWL;
  if (!CW || !CC || !CC.face || !CW.surfPoint || !CW.zEnd) return null;
  const zEnd = CW.zEnd();
  if (!(zEnd > 1e-4)) return null;
  // ON A COWL the table speaks {frac, az} instead of {sL, lv} — a fraction
  // along the cowl and a section angle — so the same two nudges mean the same
  // two things in the units this surface uses: `along` shifts the fraction,
  // `around` the angle. 0.20 m and 20 deg per unit keeps the row's own range
  // sensible against a cowl that is under half a metre long.
  const dF = (+P['acc_' + row.key + '_sL'] || 0) / Math.max(0.05, zEnd);
  const dA = (+P['acc_' + row.key + '_lv'] || 0) * 20;
  const th = ((row.at.az == null ? 122 : row.at.az) + dA) * Math.PI / 180;
  const z = zEnd * Math.min(0.96, Math.max(0.04,
    (row.at.frac == null ? 0.45 : row.at.frac) + dF));
  const at3 = (t, zz) => {
    const q = CW.surfPoint(t, zz);
    return q && isFinite(q[0]) ? [q[0], q[1], zz] : null;
  };
  const c = at3(th, z);
  if (!c) return null;
  const dT = 0.06, dZ = Math.max(0.004, zEnd * 0.02);
  const a = at3(th + dT, z), b = at3(th, z + dZ);
  if (!a || !b) return null;
  const u = [a[0] - c[0], a[1] - c[1], a[2] - c[2]];
  const w = [b[0] - c[0], b[1] - c[1], b[2] - c[2]];
  let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2],
           u[0] * w[1] - u[1] * w[0]];
  const l = Math.hypot(n[0], n[1], n[2]) || 1;
  n = [n[0] / l, n[1] / l, n[2] / l];
  // OUTWARD is away from the section's own centre, the same test the fuselage
  // uses — the cross product's sign depends on which way th and z were walked
  // and is not worth reasoning about.
  const s0 = CW.sectionAtZ ? CW.sectionAtZ(z) : null;
  const cy = s0 && isFinite(s0.cy) ? s0.cy : 0;
  if (n[0] * c[0] + n[1] * (c[1] - cy) < 0) n = [-n[0], -n[1], -n[2]];
  // the group's own offset: the cowl's origin is its firewall, and the layer
  // moves it onto the nose aperture (_cage_cowl.js:488)
  // (FIREWALL RULE, _cage_cowl.js: the stand-off applies off the body only)
  const off = [0, CC.face.yc, CC.face.z + (CC.face.synthetic ? (P.cowlGap || 0) : 0)];
  return { p: [c[0] + off[0], c[1] + off[1], c[2] + off[2]], n,
           sL: 0, sC: 0, st: 0, lv: 0, mat: 'cowl',
           side: c[0] < 0 ? 'port' : 'star' };
}

// THE ROD (G189, the user: "the fittings should be adapted to rod boom"). A
// bare tube from the aft bulkhead to the tail: nothing is let INTO it — what
// lives on it is CLAMPED to it, a split collar round the tube with the row's
// own form on top (a tie-down ring under, an aerial or the beacon on the
// crown). The rod is read off the cage's own resolve (rodSpan, cage units),
// the station off the row in the table's tape metres from the requirement
// record's `rod.from` (the bulkhead) — the same tape tailArm is measured in.
// The collar goes straight into the metal bag here: it is the SITE's own
// hardware, not the form's, the way the cowl's placement is the cowl's.
function rodSite(row, P, needs, atSL, atLV, bags) {
  if (!CG2 || !CG2.cageSpec || !CG2.cageResolve || !needs || !needs.rod) return null;
  let S, R;
  try { S = CG2.cageSpec(Object.assign({}, P)); R = CG2.cageResolve(S); }
  catch (e) { return null; }
  if (!S.rod || S.rod.twin || S.rod.bare || !R || !R.rodSpan) return null;   // (CAR-1: no tube, nothing clamped to it)
  const FS = (CG2.CAGE_UNIT || 1) * (P.planeScale || 1);
  const sp = R.rodSpan, r = S.rod.r, y0 = S.rod.y;
  // the station: tape metres past the bulkhead, along the tube (z runs fwd)
  const zRaw = sp.zRoot - (atSL - needs.rod.from) / FS;
  const z = Math.max(sp.zTip + 0.06 / FS, Math.min(sp.zRoot - 0.06 / FS, zRaw));
  const under = atLV === 'keel';
  const sgn = under ? -1 : 1;
  // HULL-B37 (the user: "the fixation rings don't follow your rod rotation"): the tube climbs rodIncl aft of its root,
  // so the site rides the axis AT ITS STATION (it sat at the root's height, the ring hanging off an inclined rod) and the
  // collar is square to the tube: fa the axis forward, up square to it
  const tI = Math.tan(S.rod.incl || 0), yA = y0 + tI * ((sp.zAx != null ? sp.zAx : sp.zRoot) - z);   // (PETREL-LS: the axis's anchor)
  const cI = 1 / Math.hypot(1, tI), fa = [0, -tI * cI, cI], up = [0, cI, tI * cI];
  const p = [0, (yA + sgn * r * up[1]) * FS, (z + sgn * r * up[2]) * FS];
  const n = [0, sgn * up[1], sgn * up[2]];
  if (bags && bags.metal && K && K.revolve) {
    const rm = r * FS, ctr = [0, yA * FS, z * FS];
    // the split collar: a 24 mm wide band, 4 mm proud, and its two clamp
    // lugs standing off the flanks where the bolts go through
    K.revolve(bags.metal, [ctr[0], ctr[1] - 0.012 * fa[1], ctr[2] - 0.012 * fa[2]], fa,
      [[rm + 0.0008, 0], [rm + 0.0045, 0.0015], [rm + 0.0045, 0.0225],
       [rm + 0.0008, 0.024], [rm + 0.0008, 0]], 20, false);   // G307: no disc to the axis
    for (const s of [-1, 1])
      K.revolve(bags.metal, [s * (rm + 0.0030), ctr[1], ctr[2]], [s, 0, 0],
        [[0.0060, 0], [0.0060, 0.0090], [0.0035, 0.0110]], 10, true);
  }
  return { p, n, sL: atSL, sC: 0, st: 0, lv: 0, mat: 'boomTube', side: 'centre' };
}

// PETREL-LS: THE ROD'S SOCKET (the user, 10 Nov: "have the boom actually cut through that part. Then we enlarge the
// cut slightly and we extrude it in the direction of the boom. And then we bevel the edges. So it looks like ... a part
// specifically done so that you can stick this boom in it"). Where a single rod enters the body: lines parallel to its
// axis, a sleeve's radius off it, are cast forward from the tail onto the body's own skin (the cage mesh, the tube
// itself left out) - the first crossing is where the sleeve must reach aft to, the deepest where it is buried. The
// sleeve - the cut enlarged by `rodSocketGap`, a wall of a third of the rod's radius - runs from inside the deepest
// crossing to `rodSocketLen` aft of the first, its mouth bevelled inside and out, in the SKIN's own material (the face
// the axis meets): moulded with the body, not a fitting. Published (CAGE_ROD_SOCKET) with the tube's root it implies -
// a few diameters inside the deepest crossing - for the `rodRootAft` row.
function rodSocket(ctx, P, grp) {
  window.CAGE_ROD_SOCKET = null;
  const sockMode = Math.round(+P.rodSocket || 0);                       // 0 auto, 1 on, 2 off
  if (sockMode === 2 || !(+P.boomStyle === 1) || +P.boomTwin || !CG2 || !CG2.cageSpec || !CG2.cageResolve || !K || !K.revolve || !K.Bag) return;
  const mesh = ctx && ctx.mesh;
  if (!mesh || !mesh.V || !mesh.F) return;
  let S, R;
  try { S = CG2.cageSpec(Object.assign({}, P)); R = CG2.cageResolve(S); } catch (e) { return; }
  if (!S.rod || S.rod.twin || !R || !R.rodSpan) return;
  if (sockMode === 0 && !S.hullTaper) return;                           // auto: a rod rooted in a hull's float section
  const FS = (CG2.CAGE_UNIT || 1) * (P.planeScale || 1), sp = R.rodSpan;
  const zAx = sp.zAx != null ? sp.zAx : sp.zRoot, tI = Math.tan(S.rod.incl || 0);
  const axY = z => (S.rod.y + tI * (zAx - z)) * FS;                    // metres, z in cage units
  const cI = 1 / Math.hypot(1, tI), fa = [0, -tI * cI, cI];             // forward along the tube
  const e1 = [1, 0, 0], e2 = [0, cI, tI * cI];                          // square to it
  const rRod = S.rod.r * FS, gap = Math.max(0.002, +P.rodSocketGap > 0 ? +P.rodSocketGap : 0.012);
  const rIn = rRod + gap, wall = Math.max(0.004, (+P.rodSocketWall > 0 ? +P.rodSocketWall : 0.33) * rRod), rOut = rIn + wall, bev = 0.45 * wall;
  const L = +P.rodSocketLen >= 0 && P.rodSocketLen != null ? +P.rodSocketLen : 0.12;   // (0: flush with where the skin ends round the rod)
  // the body's skin, in metres (the tube's own faces out)
  const T = [], TM = [];
  for (const f of mesh.F) {
    if (!f || !f.v || f.v.length < 3 || f.m === 'boomTube') continue;
    const co = f.cutOff || [0, 0, 0];
    const q = f.v.map(i => [(mesh.V[i][0] - co[0]) * FS, (mesh.V[i][1] - co[1]) * FS, (mesh.V[i][2] - co[2]) * FS]);
    for (let t = 1; t + 1 < q.length; t++) { T.push(q[0], q[t], q[t + 1]); TM.push(f.m); }
  }
  const hit = (o, d) => {                                                // nearest crossing ahead, both faces
    let best = Infinity, bm = null;
    for (let i = 0; i < TM.length; i++) {
      const a = T[3 * i], b = T[3 * i + 1], c = T[3 * i + 2];
      const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const pv = [d[1] * ac[2] - d[2] * ac[1], d[2] * ac[0] - d[0] * ac[2], d[0] * ac[1] - d[1] * ac[0]];
      const det = ab[0] * pv[0] + ab[1] * pv[1] + ab[2] * pv[2];
      if (Math.abs(det) < 1e-12) continue;
      const tv = [o[0] - a[0], o[1] - a[1], o[2] - a[2]], u = (tv[0] * pv[0] + tv[1] * pv[1] + tv[2] * pv[2]) / det;
      if (u < 0 || u > 1) continue;
      const qv = [tv[1] * ab[2] - tv[2] * ab[1], tv[2] * ab[0] - tv[0] * ab[2], tv[0] * ab[1] - tv[1] * ab[0]];
      const v = (d[0] * qv[0] + d[1] * qv[1] + d[2] * qv[2]) / det;
      if (v < 0 || u + v > 1) continue;
      const s = (ac[0] * qv[0] + ac[1] * qv[1] + ac[2] * qv[2]) / det;
      if (s > 1e-4 && s < best) { best = s; bm = TM[i]; }
    }
    return isFinite(best) ? { s: best, m: bm } : null;
  };
  // from just aft of the tube's tip, forward
  const zT = sp.zTip - 0.02 / FS, O = [0, axY(zT), zT * FS];
  const at = (u, rad, th) => [O[0] + fa[0] * u + rad * (Math.cos(th) * e1[0] + Math.sin(th) * e2[0]),
                              O[1] + fa[1] * u + rad * (Math.cos(th) * e1[1] + Math.sin(th) * e2[1]),
                              O[2] + fa[2] * u + rad * (Math.cos(th) * e1[2] + Math.sin(th) * e2[2])];
  const h0 = hit(at(0, 0, 0), fa);
  if (!h0) return;
  let uMin = h0.s, uMax = h0.s;
  const seen = {}, RAIL = new Set(['ceilingLoop', 'floorLoop', 'waistband', 'joint', 'doorSeal', 'paneEdge']);
  if (h0.m && !RAIL.has(h0.m)) seen[h0.m] = 1;
  for (let k = 0; k < 16; k++) {
    const h = hit(at(0, rOut, 2 * Math.PI * k / 16), fa);
    if (h && h.s < h0.s + 3) { uMin = Math.min(uMin, h.s); uMax = Math.max(uMax, h.s); if (h.m && !RAIL.has(h.m)) seen[h.m] = (seen[h.m] || 0) + 1; }
  }
  const skinM = Object.keys(seen).sort((a, b) => seen[b] - seen[a])[0] || h0.m;   // the skin most crossed, not a rail
  const ins = 2 * rRod, uA = Math.max(0, uMin - L), uB = uMax + ins, H = uB - uA;
  const prof = [[rIn, H], [rIn, bev], [rIn + 0.6 * bev, 0], [rOut - bev, 0], [rOut, bev], [rOut, H]];
  const bag = K.Bag();
  K.revolve(bag, at(uA, 0, 0), fa, prof, 32, false);
  const MO = window.CAGE_MAT_OF;
  const mat = (MO && skinM && MO(skinM)) || (MO && MO('body')) || new THREE.MeshStandardMaterial({ userData: { progOwner: 'aircraft / rod boom socket / skin fallback' }, color: 0xd9a13b, roughness: 0.6 });
  const m = bag.mesh(grp, mat);
  if (m) { m.name = 'edRodSocket'; m.userData.edHw = 1; }
  // the tube's root it implies: a few diameters inside the deepest crossing (cage units aft of the bulkhead)
  const pDeep = at(uMax + 3 * 2 * rRod, 0, 0), zDeep = pDeep[2] / FS;
  window.CAGE_ROD_SOCKET = { zFirst: at(uMin, 0, 0)[2] / FS, zDeep: at(uMax, 0, 0)[2] / FS, mat: skinM,
                             rootAft: +Math.max(0, zAx - zDeep).toFixed(3), sleeve: { from: uA, to: uB, rIn, rOut } };
}

// THE TWIN BOOMS (G278, the user: "I'd still like for the accessories to
// also get onto the booms (inspection traps, possible lights, etc.)"). The
// wing layer publishes the drawn tubes (CAGE_BOOMS, scene metres: the track,
// the root and tip stations, the axis line and the half-sizes along it), and
// a row on them names a station in metres from the ROOT and a place round
// the tube — crown, keel or the outboard flank. 'both' is one fitting a
// boom, 'star' / 'port' the one side. A rod-style twin boom takes the rod's
// split collar; a lofted one is a skin and the form sits on it.
// A BOOM FITTING RIDES ITS BOOM (G300, the fitment study P1): on twin booms
// each boom is a part of its own in flight (G267.2), so a collar or an aerial
// drawn into the static bags parted from the tube under flex (GATE CLIP:
// 33 mm at a ±40 mm anchor throw). Each site names its boom (`host`, the
// join's part name `edBoomR` / `edBoomL`, the wing layer's own naming), the
// collar goes into that host's bags, and the layer tags the mesh `partOf`.
// WHERE THE FINS STAND ON THE BOOMS (G304, the fitment study P2): the fin
// layer roots one fin on each boom, over a band of stations the boom rows
// know nothing about — the comm aerial and the tail inspection ring were
// placed INSIDE the fin's root (22 mm, GATE CLIP). Each boom's fin band, in
// scene metres, read once a build off the scene's own fin groups (the ones
// off the centreline; the centreline fin is the crown rows' `finBand`).
let boomFins = null;
function boomFinBands(scene) {
  const out = { 1: null, '-1': null };
  if (!scene || !scene.children || !THREE.Matrix4) return out;
  scene.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(scene.matrixWorld).invert();
  const v = new THREE.Vector3();
  for (const ch of scene.children) {
    if ((ch.name || '').indexOf('cageLayer:fin') !== 0) continue;
    if (Math.abs(ch.position.x) <= 0.2) continue;            // the centreline fin
    let z0 = Infinity, z1 = -Infinity, xs = 0, n = 0;
    ch.traverse(o => {
      if (!o.isMesh || !o.geometry || /^edSurf_/.test(o.name || '')) return;
      const pos = o.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i++) {
        v.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(o.matrixWorld).applyMatrix4(inv);
        if (v.z < z0) z0 = v.z; if (v.z > z1) z1 = v.z; xs += v.x; n++;
      }
    });
    if (!n || !(z1 > z0)) continue;
    out[xs / n > 0 ? 1 : '-1'] = { z0, z1 };
  }
  return out;
}

function boomSites(row, P, needs, atSL, atLV, bagsFor, want) {
  const TB = (typeof window !== 'undefined') && window.CAGE_BOOMS;
  if (!TB || !needs || !needs.booms) return [];
  const from = needs.booms.from || 0;
  const zRaw = TB.zRoot - (atSL - from);
  const sides = want === 'both' ? [1, -1] : want === 'port' ? [-1] : [1];
  const out = [];
  for (const s of sides) {
    let z = Math.max(TB.zTip + 0.06, Math.min(TB.zRoot - 0.06, zRaw));
    // ...and not under the fin: a station inside this boom's fin band moves
    // FORWARD of the fin (toward the wing), with the fitting's own reach
    const fb = boomFins && boomFins[s > 0 ? 1 : '-1'];
    if (fb) {
      const reach = Math.max(+(row.size && row.size.w) || 0, +(row.size && row.size.d) || 0, 0.06) * 0.5 + 0.03;
      if (z > fb.z0 - reach && z < fb.z1 + reach)
        z = Math.min(TB.zRoot - 0.06, fb.z1 + reach);
    }
    const yA = TB.yAx(z), h = TB.hAt(z), r = TB.rAt(z);
    let p, n;
    const host = 'edBoom' + (s > 0 ? 'R' : 'L');
    const bags = bagsFor ? bagsFor(host) : null;
    if (atLV === 'keel') { p = [s * TB.x, yA - h, z]; n = [0, -1, 0]; }
    else if (atLV === 'flank') { p = [s * (TB.x + r), yA, z]; n = [s, 0, 0]; }
    else { p = [s * TB.x, yA + h, z]; n = [0, 1, 0]; }
    if (!TB.lofted && bags && bags.metal && K && K.revolve) {
      const ctr = [s * TB.x, yA, z];
      K.revolve(bags.metal, [ctr[0], ctr[1], ctr[2] - 0.012], [0, 0, 1],
        [[r + 0.0008, 0], [r + 0.0045, 0.0015], [r + 0.0045, 0.0225],
         [r + 0.0008, 0.024], [r + 0.0008, 0]], 20, false);   // G307: no disc to the axis
      for (const q of [-1, 1])
        K.revolve(bags.metal, [ctr[0] + q * (r + 0.0030), ctr[1], ctr[2]], [q, 0, 0],
          [[0.0060, 0], [0.0060, 0.0090], [0.0035, 0.0110]], 10, true);
    }
    out.push({ p, n, sL: atSL, sC: 0, st: 0, lv: 0, mat: TB.lofted ? 'boomSkin' : 'boomTube',
               side: s > 0 ? 'star' : 'port', host });
  }
  return out;
}

// THE DRAWN SKIN AS A CONTRACT (G304): `strutSkin` over the whole body, once
// per airframe object (the layer rebuilds AF on every cage build, so the key
// cannot go stale). The strut's own band call afterwards is its own.
function exactSkin(AF) {
  const GGm = (typeof window !== 'undefined') && window.GEAR_GEN;
  return (GGm && GGm.exactAirframe) ? GGm.exactAirframe(AF) : AF;
}

// ---- build ----------------------------------------------------------------
let group = null;
const dispose = o => {
  if (!o) return;
  o.traverse(c => { if (c.geometry) c.geometry.dispose(); });
  if (o.parent) o.parent.remove(o);
};

// the fallback palette, for the standalone benches and for the editor's
// material view switched off — the aeroHardMat contract's own three cases
const lam = (c, o) => new THREE.MeshLambertMaterial(
  Object.assign({ userData: { progOwner: 'aircraft / access fittings / plain fallback' }, color: c }, o || {}));
let FALLBACK = null;
const fallbackMats = () => (FALLBACK || (FALLBACK = {
  paint: lam(0xc8ccd2), metal: lam(0xb9c2cc), lens: lam(0xd14b3a),
}));
const TINT = { paint: 0xc8ccd2, metal: 0xb9c2cc, lens: 0xd14b3a };

function matFor(name) {
  // the PAINT bag is the builder's (phase C): one livery section for the
  // whole fitting set — trim by default, borrowing the fuselage's colour —
  // which keeps the three-not-fifteen draw-call economy intact while giving
  // the group the one tunable material the user asked of it. metal and lens
  // stay hardware (the lens is the emitter; it must never dim).
  if (name === 'paint' && window.CAGE_SECMAT) {
    const ms = window.CAGE_SECMAT('accPaint',
      { surf: 0, fieldM: 1, tint0: TINT.paint });
    if (ms) return ms;
  }
  const A = window.AEROSKIN;
  if (A && A.aeroHardMat) {
    const m = A.aeroHardMat(THREE, 'access', name, TINT[name], {});
    if (m) return m;
  }
  return fallbackMats()[name];
}

const prevPost = PAGE.post;
PAGE.post = ctx => {
  if (prevPost) prevPost(ctx);
  if (ctx.defer) { if (group) group.visible = false; return; }   // G1303: a drag tick - built when the hand stops
  const { scene, mesh, P, stat } = ctx;
  dispose(group); group = null;
  if (!Math.round(P.accOn === undefined ? 1 : P.accOn)) return;
  if (!mesh || !mesh.A) return;

  const FS = (CG2 && CG2.CAGE_UNIT || 1) * (P.planeScale || 1);
  boomFins = boomFinBands(scene);              // G304: the booms' fin bands, once

  // THE FACTS THE CAGE HAS NO KNOB FOR — the tank, the instrument fit, the
  // covering — live in the game spec and reach the editor through
  // GARAGE_SPEC. Absent (a bench page) means the front door's own defaults,
  // which it counts, so a fitting never appears because nobody measured.
  let extra = {};
  try {
    const GS = window.GARAGE_SPEC && window.GARAGE_SPEC.get
      ? window.GARAGE_SPEC.get() : null;
    if (GS) extra = {
      tank: GS.fuel && GS.fuel.litres > 0 ? (GS.fuel.tank || 'nose') : null,
      fuelL: (GS.fuel && GS.fuel.litres),
      systems: GS.systems && GS.systems.fit,
      // the panel arc, session 2: the radios the fit carries (the aerials'
      // `need`s read these); resolved by the core's one reader
      avionics: (typeof genSystemsResolve === 'function')
        ? (r => ({ com: r.avionics.com !== 'none', nav: r.avionics.nav !== 'none',
                   xpdr: r.avionics.xpdr !== 'none', gps: ['panel', 'glass', 'flat', 'flatPair'].includes(r.avionics.gps),
                   elt: r.avionics.elt === 'fitted' }))(genSystemsResolve(GS))
        : undefined,
      // G2808: the fitted dials and the suction (the static port, the venturi, the fuel sight's wire)
      items: (typeof genSystemsResolve === 'function') ? genSystemsResolve(GS).items : undefined,
      vac: (typeof genSystemsResolve === 'function') ? genSystemsResolve(GS).vac : undefined,
      // G2809: a beacon fitted as a lamp (the lights on, the beacon fitted, a battery to feed it)
      beaconLamp: !!(+P.lightOn && (P.li_beaconFit == null || +P.li_beaconFit) &&
        (typeof genSystemsResolve === 'function' ? genSystemsResolve(GS).hasBus : true)),
      material: GS.fuselage && GS.fuselage.material,
      cargo: GS.cargo && GS.cargo.len,
    };
  } catch (e) {}

  // THE SILL ABOVE THE GROUND LINE, measured rather than assumed — it is what
  // decides whether this aeroplane needs a step at all.
  //
  // TWO THINGS HAD TO BE RIGHT AND THE FIRST CUT HAD NEITHER. The gear layer
  // reports `gy` in its own PITCHED frame (it tilts the ground rather than the
  // aeroplane, so the editor's fuselage stays where you put it), so the keel
  // has to be rotated into that frame before the two can be subtracted — on a
  // 9.6 degree deck angle the raw difference is not a height at all. And it is
  // the keel AT THE CABIN that matters, not the lowest point anywhere: the
  // global minimum is under the nose or the tail depending on the design, and
  // neither is the doorway somebody climbs through.
  try {
    const GB = window.CAGE_GEAR;
    if (GB && isFinite(GB.gy)) {
      const cs = Math.cos(GB.pitch || 0), sn = Math.sin(GB.pitch || 0);
      // the cabin's own station, in the field's metres aft of the firewall
      const sLc = ((P.pilotLen || 1.6) * 0.5) / FS;
      let keel = Infinity;
      for (let i = 0; i < mesh.V.length; i++) {
        const a = mesh.A[i];
        if (!a || a[0] < sLc - 0.5 || a[0] > sLc + 0.5) continue;
        const y = mesh.V[i][1] * FS, z = mesh.V[i][2] * FS;
        const yg = y * cs - z * sn;              // into the ground's frame
        if (yg < keel) keel = yg;
      }
      if (isFinite(keel)) extra.sillH = keel - GB.gy;
    }
  } catch (e) {}

  const needs = (typeof genAccessNeedsCage !== 'undefined')
    ? genAccessNeedsCage : window.genAccessNeedsCage;
  const list = (typeof genAccessList !== 'undefined')
    ? genAccessList : window.genAccessList;
  if (!needs || !list) {
    if (stat) stat.textContent += '  ·  fittings: no GEN_ACCESS';
    return;
  }
  const R = needs(P, extra);
  const rows = list(R);
  // FITTINGS-MANUAL: EVERY FITTING OF THE TABLE HAS ITS PLACEMENT ROWS, and one this aeroplane's table does not fit
  // (the Cub's step: its sill is under the 0.62 m the table asks) is fitted once it is placed by hand - saying where
  // it goes is asking for it. Until then its would-be site is looked up and published, never drawn. The row is
  // resolved the way genAccessList resolves one (60_gen_spec.js).
  {
    const T0 = (typeof GEN_ACCESS !== 'undefined') ? GEN_ACCESS : window.GEN_ACCESS;
    for (const key of Object.keys(T0 || {})) {
      if (rows.some(r => r.key === key)) continue;
      const row = T0[key];
      let at = null;
      try { at = row.at(R); } catch (e) { at = null; }
      if (!at) continue;
      rows.push({ key, n: 1, at, absent: true, name: row.name, serves: row.serves,
        on: typeof row.on === 'function' ? (row.on(R) || 'body') : (row.on || 'body'),
        snap: row.snap || 'free',
        side: typeof row.side === 'function' ? row.side(R) : (row.side || 'both'),
        form: typeof row.form === 'function' ? row.form(R) : row.form, size: row.size });
    }
  }

  // AF is used only for the conforming surface under a large plate, so it is
  // optional by construction: no gear, no AF, and the plates lie on their own
  // tangent plane instead — which for anything under ~200 mm is the same
  // picture.
  let AF = null;
  try {
    const GB = window.CAGE_GEAR;
    AF = (GB && GB.AF) || (GG && GG.cageAirframe ? GG.cageAirframe(mesh, FS) : null);
  } catch (e) { AF = null; }

  // ONE SET OF BAGS PER HOST (G300): '' is the static merge; 'edBoomR' /
  // 'edBoomL' the twin booms' own parts — meshed apart and tagged `partOf`
  const bagsBy = {};
  const bagsFor = host => bagsBy[host || ''] ||
    (bagsBy[host || ''] = { paint: K.Bag(), metal: K.Bag(), lens: K.Bag() });
  const bags = bagsFor('');
  const pitch = pitchFor(R.material) / Math.max(0.4, +P.accDetail || 1);
  const placed = [], unplaced = [];
  let nFit = 0;

  // the wing's field, read once per build rather than once per fitting
  let wingF = null, wingTried = false;
  let wingF2 = null, wing2Tried = false;      // G185: the second plane's field

  // PILLAR-ANCHORS (2026-11-02, the user: "Pillars should really be the target for all fixation devices and
  // anchors"): with `pilSnap` on, the door handle is held to its latch strip by the
  // aft edge, and a body fitting whose site lands on a door's panel (measured on _4b: the boarding step and the belly
  // inspection plate on the pilot door) goes to the nearest pillar at its own height, off every door face
  const pilOn = Math.round(+P.pilSnap || 0) === 1;
  const PSm = window.PILLAR_SITE;
  let PSa = null;
  if (pilOn && PSm && CG2 && CG2.cageResolve && ctx.spec) {
    try { PSa = PSm.pillarsOf(mesh, CG2.cageResolve(ctx.spec), FS); } catch (e) { PSa = null; }
  }
  const pilMoved = [], pilTaken = [];
  // R5 (2b): the off-the-doors searches' memo key (_fit_site.js clearSite): the sheet and the pillars' survey, once a
  // run and a sheet; each call adds the plates already taken on its flank and its own `ok`
  const MKS = new Map();
  const memoOf = (m, sgn, tag) => {
    if (!SITE.memoKey) return null;
    if (!MKS.has(m)) MKS.set(m, SITE.memoKey(m, PSa));
    const k = MKS.get(m); if (!k) return null;
    try { return k + '|' + tag + '|' + JSON.stringify(pilTaken.filter(t => t.sgn === sgn)); } catch (e) { return null; }
  };
  AUTO = {}; AUTO_BUILT = true;
  // RETRACT GM1: the wheel wells' outlines (the gear layer's cuts, cage units: u = z, v = -x) - a site inside one is moved
  const CUTS = (window.CAGE_GEAR && Array.isArray(window.CAGE_GEAR.cuts) && window.CAGE_GEAR.cuts.length) ? window.CAGE_GEAR.cuts : null;
  const wellIn = CUTS ? q => CUTS.some(c => q.p[1] < c.ceil && c.outline.every((a, i) => {
    const b = c.outline[(i + 1) % c.outline.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return ((b[0] - a[0]) * (-q.p[0] - a[1]) - (b[1] - a[1]) * (q.p[2] - a[0])) / l > -0.05 / FS; })) : null;
  for (const row of rows) {
    const fam = FAMILY[row.key];
    const famV = P[fam] === undefined && fam === 'accBeacon' ? P.accAerials : P[fam];   // (COMMS-SECTION: absent = the aerials')
    if (fam && !Math.round(famV === undefined ? 1 : famV)) continue;
    // a surface with no placer is REPORTED, never dropped in silence — an
    // aeroplane quietly missing its wing filler cap is the acceptance test
    // failing quietly, and quietly is how this gap survived two chantiers
    if (!FG.FIT_SURFACES[row.on]) { if (!row.absent) unplaced.push(row); continue; }
    // THE COWL DRAWS ITS OWN OIL DOOR (G213: a disc let into the loft, in the
    // cowl's skin, with its gap and latch). This table's `oilDoor` was a
    // SECOND door beside it - a flat plate on the tangent plane at az 122,
    // in the fittings' trim colour, with a piano hinge of stacked leaves
    // (A7, 2026-09-21, the user of Screenshot 2026-09-17 192338: "the top
    // trap bay is not the cowl's colour, is pixelated and does not bend to
    // the cowl"). One door: the cowl's, whenever the cowl layer is drawn.
    if (row.key === 'oilDoor' && Math.round(P.cowlOn === undefined ? 1 : P.cowlOn)) continue;
    const form = FG.FORMS[row.form];
    if (!form) { if (!row.absent) unplaced.push(row); continue; }

    // ONLY THE CAGE IS IN CAGE UNITS. Its field and its vertices both scale by
    // FS; the wing's are already metres and the cowl is evaluated straight
    // into them. So the conversion is per SURFACE, and a single shared FS
    // would put every wing fitting on an aeroplane of the wrong size — which
    // on the default build, where planeScale is 1, looks exactly correct.
    const K2 = (row.on === 'body' || row.on === 'door') ? FS : 1;     // G310: the door is cage units too
    // THE USER'S OWN OFFSET, in the table's own units and applied BEFORE the
    // snap — so a nudge on a `ring`-snapped fitting steps ring by ring and a
    // nudge on a `rail`-snapped one steps rail by rail, instead of sliding it
    // off the structure the snap exists to put it on. Absent rows read 0.
    const dSL = +P['acc_' + row.key + '_sL'] || 0;
    const dLV = +P['acc_' + row.key + '_lv'] || 0;
    const atSL0 = row.at.sL + dSL;
    const atLV = (typeof row.at.lv === 'number') ? row.at.lv + dLV : row.at.lv;
    // FITTINGS-MANUAL: BY HAND. acc_<k>_z / acc_<k>_h set = the fitting stands exactly there (no snap); absent = the
    // auto site, unchanged. The rod and boom placers draw their collar as they place, so their station is replaced
    // BEFORE they run; every other surface is placed auto first (the follow rows read it) and then by hand.
    const kind = handKindOf(row, atLV);
    const hz = handVal(P['acc_' + row.key + '_z']), hh = handVal(P['acc_' + row.key + '_h']);
    const hx = kind === 'spine' ? handVal(P['acc_' + row.key + '_x']) || null : null;   // WS-231: 0 / absent = the centreline
    const byHand = kind !== 'none' && (hz != null || hh != null || hx != null);
    const atSL = byHand && (kind === 'rod' || kind === 'boom') && hz != null ? hz : atSL0;
    // a fitting the table does not fit here, not placed by hand: its site is published (the rows), nothing drawn -
    // and a rod or boom placer is not run at all (it draws its collar as it places)
    if (row.absent && !byHand && (kind === 'rod' || kind === 'boom')) { AUTO[row.key] = { kind, z: r4(atSL0), h: null }; continue; }
    let sites;
    if (row.on === 'cowl') {
      const one = cowlSite(row, P);
      sites = one ? [one] : [];
    } else if (row.on === 'rod') {
      const one = rodSite(row, P, R, atSL, atLV, bags);
      sites = one ? [one] : [];
    } else if (row.on === 'door') {
      // G310: one handle a door side, on the edge opposite the hinges (the
      // hinge layer's own row says which edge that is); the nudges walk it
      // along the chord (sL, metres) and up the panel (lv, cage units)
      const recs = (CG2 && CG2.cageDoorEdges) ? CG2.cageDoorEdges(mesh) : [];
      const edge = Math.round(+P.hgDoorEdge || 0);
      // DOOR-HINGES-2: on the door's SOLID skin (never its glass), lying
      // along the chord; the frame beside it when the door has no room
      // PILLAR-ANCHORS: THE HANDLE BY THE LATCH. On the pillars the handle is held to the latch strip: its near
      // foot 40 mm in from the edge the door shuts against the pillar on, at the waist, the two nudges HELD to the
      // strip - 0..0.10 m further in along the chord, +-0.15 up or down - so no nudge walks it into the middle of
      // the panel; the search under it still keeps it off the glass. (3 Nov: the latch lever it wore for a day is
      // gone - the user: "the old U style would even be better" - the U is the table's own, smoothed)
      const strip = pilOn;
      const dSLh = strip ? Math.max(0, Math.min(0.10, dSL)) : dSL, dLVh = strip ? Math.max(-0.15, Math.min(0.15, dLV)) : dLV;
      sites = recs.map(r => SITE.doorHandleSite(r, { edge, inset: (strip ? 0.04 : 0.06) / FS, dSL: dSLh / FS, dLV: dLVh,
                                                    mesh, FS, size: row.size })).filter(Boolean);
    } else if (row.on === 'boom') {
      const want = typeof row.side === 'function' ? row.side(R) : row.side;
      sites = boomSites(row, P, R, atSL, atLV, bagsFor, want || 'both');
    } else if (row.on === 'wing' || row.on === 'wing2') {
      // G185: the second plane's fittings land on the second plane's field
      const pl = row.on === 'wing2' ? 1 : 0;
      if (pl) { if (!wing2Tried) { wing2Tried = true; wingF2 = wingField(scene, 1); } }
      else if (!wingTried) { wingTried = true; wingF = wingField(scene); }
      const WF = pl ? wingF2 : wingF;
      // NOT ON THE CUT (G304, the fitment study P2). The wing's field runs
      // to the trailing edge (lv 1.7) whether or not the skin is still there:
      // at an aileron's station the loft is cut away behind the cove, and a
      // cover asked for at lv 1.25 landed ON the cove's lip — its forward
      // half inside the section, its aft half swept by the aileron at full
      // travel (GATE CLIP: 17-21 mm, 5 mm). A wing site that lies within a
      // surface's span and aft of its cove is walked FORWARD along the
      // chord (lv down by 0.1 a step) until the whole plate clears the cut.
      const half = Math.max(+(row.size && row.size.h) || 0, +(row.size && row.size.w) || 0) * 0.5 + 0.03;
      const inCut = s => {
        const WG = window.CAGE_WING, list = (WG && WG.surfs) || [];
        for (const sf of list) {
          if ((sf.plane || 1) !== pl + 1) continue;
          const x0 = Math.min(sf.line[0][0], sf.line[1][0]) - 0.02, x1 = Math.max(sf.line[0][0], sf.line[1][0]) + 0.02;
          if (s.p[0] < x0 || s.p[0] > x1) continue;
          // the cove's forward edge: the hinge line's z at this station plus
          // the nose radius, the gap and the plate's own reach
          const t = (s.p[0] - sf.line[0][0]) / ((sf.line[1][0] - sf.line[0][0]) || 1e-9);
          const zH = sf.line[0][2] + (sf.line[1][2] - sf.line[0][2]) * Math.max(0, Math.min(1, t));
          if (s.p[2] < zH + sf.r + 0.004 + half) return true;
        }
        return false;
      };
      sites = [];
      if (WF) {
        let lv = atLV;
        for (let step = 0; step < 8; step++) {
          const got = SITE.accessSites(WF, { sL: atSL, lv, sC: row.at.sC, snap: row.snap, side: row.side, allow: [row.on] });
          if (!got.length) break;
          if (typeof lv !== 'number' || !got.some(inCut)) { sites = got; break; }
          lv -= 0.1;
        }
      }
    } else {
      // `lv` is a RAIL INDEX and is not a length, so it is not scaled; sL is
      // metres and is. See UNITS at the top of this file.
      const siteAt = sl => SITE.accessSites(mesh, {
        sL: sl / K2,
        lv: atLV,
        sC: row.at.sC != null ? row.at.sC / K2 : undefined,
        snap: row.snap, side: row.side,
      });
      sites = siteAt(atSL);
      // RETRACT GM1: NOTHING IS BOLTED INTO A WHEEL WELL (the transponder aerial stood in the mains' well, the fuel
      // drain in the nose's): a site inside a well's outline (CAGE_GEAR.cuts, cage units, 50 mm round) and under its
      // ceiling slides along the body, aft then forward by 50 mm steps up to 1.2 m, to the first station clear of all
      if (wellIn && row.on === 'body' && sites.some(wellIn))
        for (let k = 1; k <= 24; k++) {
          const tryS = [siteAt(atSL - 0.05 * k), siteAt(atSL + 0.05 * k)].find(ss => ss.length && !ss.some(wellIn));
          if (tryS) { sites = tryS; break; }
        }
    }
    // G278: A CROWN FITTING LOOKS FOR THE TOP OF THE AEROPLANE (the user:
    // "these things should always look for the top of the airplane, by
    // default the cabin or passenger pillars, which are always there"). Its
    // own station had nothing to bolt to — a twin-boom pod's deck ends at
    // the bulkhead — so it takes the nearest crown RING aft of the
    // windscreen that is real skin and not already under another crown
    // fitting, the ask's own side of the cabin when there is one.
    // ...and NOT UNDER THE WING: on a high wing the roof between the root's
    // leading and trailing edges is inside the centre section, and an
    // aerial there is an aerial nobody can see (measured: the comm aerial
    // 0.38 m ahead of the trailing edge, under the carry-through)
    // (the wing's edges are read in the cage's own frame, as CAGE_BOOMS reads
    // them; a high or parasol wing is the one whose root sits over the roof)
    const blockedSet = r => { const b = new Set(SITE.NOT_SKIN); for (const m of (r.allow || [])) b.delete(m); return b; };
    const WG = (typeof window !== 'undefined') && window.CAGE_WING;
    const wingHigh = [0, 3].includes(Math.round(+P.wgPos || 0));
    // ...AND NOT INSIDE THE FIN (G297, the user: "a very longstanding issue
    // of the beacon not taking the dorsal fin into account ... positioned
    // inside it, major clipping"). The fin is a LAYER mesh the body placer
    // cannot see, and its dorsal runs forward along the spine over the very
    // stations the crown rows ask for. The centreline fin group's fore-aft
    // extent, in the cage's own frame, is a band no crown fitting may stand
    // in; a fin on a boom (off the centreline) blocks nothing.
    const finBand = (() => {
      if (!scene || !scene.children) return null;
      scene.updateMatrixWorld(true);
      const inv = new THREE.Matrix4().copy(scene.matrixWorld).invert();
      const v = new THREE.Vector3();
      let z0 = Infinity, z1 = -Infinity;
      for (const ch of scene.children) {
        if ((ch.name || '').indexOf('cageLayer:fin') !== 0) continue;
        if (Math.abs(ch.position.x) > 0.2) continue;              // a boom's fin
        ch.traverse(o => {
          if (!o.isMesh || !o.geometry) return;
          const pos = o.geometry.getAttribute('position');
          for (let i = 0; i < pos.count; i++) {
            v.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(o.matrixWorld).applyMatrix4(inv);
            if (Math.abs(v.x) > 0.25) continue;
            if (v.z < z0) z0 = v.z; if (v.z > z1) z1 = v.z;
          }
        });
      }
      return isFinite(z0) && z1 > z0 ? { z0, z1 } : null;
    })();
    // ...AND NOT IN FRONT OF A SEATED FACE (G3519, NEW-SHAPES-1): an open section's coaming rings (cpOpenA/B,
    // pax<i>OpenA/B) bound a band of the crown, the cockpits and the decking between them, where the comm aerial
    // stood before the rear occupant's face; a crown fitting goes to the turtle deck aft instead. Only a build
    // with a section open (S.open) has those rings.
    const openBand = OPEN_BAND.P === P ? OPEN_BAND.v : (OPEN_BAND = { P, v: (() => {
      if (!CG2 || !CG2.cageSpec || !CG2.cageResolve || !CG2.cageAnyOpen || !CG2.cageAnyOpen(P)) return null;
      let R; try { R = CG2.cageResolve(CG2.cageSpec(Object.assign({}, P))); } catch (e) { return null; }
      let z0 = Infinity, z1 = -Infinity;
      for (const r of (R && R.rings) || []) {
        if (!/^(cp|pax\d+)Open[AB]$/.test(r.name)) continue;
        const l = r.lv && (r.lv.waist || r.lv.keel); if (!l || !isFinite(l.z)) continue;
        z0 = Math.min(z0, l.z * FS); z1 = Math.max(z1, l.z * FS);
      }
      return isFinite(z0) && z1 > z0 ? { z0, z1 } : null;
    })() }).v;
    const shadowed = pm => {
      if (finBand && pm[2] > finBand.z0 - 0.06 && pm[2] < finBand.z1 + 0.06) return true;
      if (openBand && pm[2] > openBand.z0 - 0.10 && pm[2] < openBand.z1 + 0.10) return true;
      if (!wingHigh || !WG || !WG.leAt || !WG.teAt) return false;
      const le = WG.leAt(0), te = WG.teAt(0);
      if (!le || !te) return false;
      return pm[2] > te.z && pm[2] < le.z;
    };
    if (row.on === 'body' && atLV === 'crown')
      sites = sites.filter(s => !shadowed([s.p[0] * K2, s.p[1] * K2, s.p[2] * K2]));
    if (!sites.length && row.on === 'body' && atLV === 'crown' && SITE.crownRings) {
      const rings = SITE.crownRings(mesh, 1)
        .filter(h => h.sL * K2 > 0.05)
        .filter(h => !shadowed([h.p[0] * K2, h.p[1] * K2, h.p[2] * K2]))
        .filter(h => !placed.some(q => q.on === 'body' && q.n && q.n[1] > 0.7 &&
                                       Math.abs(q.p[2] - h.p[2] * K2) < 0.25));
      if (rings.length) {
        const ask = atSL / K2;
        let best = rings[0];
        for (const h of rings) if (Math.abs(h.sL - ask) < Math.abs(best.sL - ask)) best = h;
        sites = [Object.assign({}, best, { side: 'centre' })];
      }
      // ...and when every ring is spoken for or in a shadow — the stock
      // build: the cabin under the wing, the dorsal from the cabin's aft
      // pillar to the post — the crown JUST AHEAD OF THE FIN, stepping
      // forward a hand at a time past a fitting already there
      if (!sites.length && finBand && SITE.crownAtZ) {
        for (let k = 0; k < 4 && !sites.length; k++) {
          const zM = finBand.z1 + 0.10 + 0.30 * k;
          const h = SITE.crownAtZ(mesh, zM / K2, 1);
          if (!h || blockedSet(row).has(h.mat) || h.n[1] < 0.3) continue;
          const pm = [h.p[0] * K2, h.p[1] * K2, h.p[2] * K2];
          if (shadowed(pm)) continue;
          if (placed.some(q => q.on === 'body' && q.n && q.n[1] > 0.7 && Math.abs(q.p[2] - pm[2]) < 0.25)) continue;
          sites = [Object.assign({}, h, { side: 'centre' })];
        }
      }
    }
    // DOOR-HINGES-2: A HANDLE IS NEVER ON THE GLASS - a grab handle snapped to
    // a ring beside a window (the PA-18's, the STOL Cub's: its foot over the
    // door's glass) walks to the nearest clear skin on its side
    if (row.form === 'handleGrab' && row.on === 'body' && SITE.handleOffGlass) {
      const sz = row.size || {}, r = +sz.r || 0.009;
      const hl = ((+sz.w || 0.13) * 0.5 + 2 * r + 0.006) / K2, hh = (2 * r + 0.006) / K2;
      sites = sites.map(s => SITE.handleOffGlass(mesh, s, { FS: K2, hl, hh, along: [0, 1, 0] })).filter(Boolean);
    }
    // PILLAR-ANCHORS: OFF THE DOORS, ONTO THE PILLARS (above). The pillar nearest the site's station, at the
    // site's own height, its footprint's centre column wholly on skin that is not a door's; no pillar within reach
    // (0.8 m) or no clear skin on it: the site stays, and the door-swing check reports it
    if (PSa && row.on === 'body' && !byHand && SITE.pillarSite) {
      const sz = row.size || {};
      const hl = (Math.max(+sz.w || 0, (+sz.r || 0) * 2, 0.04) * 0.5) / K2;
      const hh = (Math.max(+sz.h || 0, (+sz.w || 0) * 0.5, (+sz.r || 0) * 2, 0.04) * 0.5) / K2;
      const anchor = PIL_ANCHORS.has(row.key) || /^tieDown|^strap|^grab/.test(row.key);
      sites = sites.map(s => {
        const pm = [s.p[0] * K2, s.p[1] * K2, s.p[2] * K2];
        // THE FOOTPRINT, not the centre: a hatch whose centre is on the door and whose edge is not straddles the
        // door's gap (measured on _4b: the belly plate across the pilot door's bottom edge, half of it swinging)
        const m = Math.max(hl, hh) * K2;
        const foot = [[0, 0], [m, m], [m, -m], [-m, m], [-m, -m]].map(([dy, dz]) => !!PSm.inDoor(PSa, [pm[0], pm[1] + dy, pm[2] + dz], 0.03, { panelOnly: true }));
        const onAny = foot.some(Boolean), onAll = foot.every(Boolean);
        if (!onAny) return s;
        const sgn = pm[0] >= 0 ? 1 : -1;
        // not on another fitting already moved there (cage units, this flank)
        // ...and never forward of the firewall (the sheet runs on under the cowling there)
        const zFwC = PSa.zFw != null ? (PSa.zFw - 0.05) / K2 : Infinity;
        const avoid = (z, y) => z + hl > zFwC ||
          pilTaken.some(t => t.sgn === sgn && Math.abs(t.z - z) < t.hl + hl + 0.01 / K2 && Math.abs(t.y - y) < t.hh + hh + 0.01 / K2) ||
          // ...and its footprint nowhere inside a door's outline (the skin there may not be the door's faces - a
          // reveal, a waistband - and the door still sweeps it: the DC-3's OAT probe, measured)
          [[0, 0], [hl, hh], [hl, -hh], [-hl, hh], [-hl, -hh]].some(([du, dv]) => PSm.inDoorZY(PSa, sgn, (z + du) * K2, (y + dv) * K2, 0.01));
        const take = (q, why) => { pilTaken.push({ sgn, z: q.p[2], y: q.p[1], hl, hh }); pilMoved.push(row.key + '>' + why); return Object.assign({}, s, { p: q.p, n: q.n, pillar: why }); };
        // AN ANCHOR (a step, a grab, a tie-down, a strap) goes to a PILLAR: the nearest by station with clear skin
        // at the site's own height. Anything else (an inspection plate, a port) only has to come OFF the door: the
        // nearest skin that is not a door's, under the sill first
        if (anchor) {
          const dz = pl => pm[2] < pl.z0 ? pl.z0 - pm[2] : pm[2] > pl.z1 ? pm[2] - pl.z1 : 0;
          for (const pl of PSa.pillars.filter(pl => dz(pl) <= 0.8).sort((a, b) => dz(a) - dz(b))) {
            // (on a post the footprint's centre column is what stands on it: tested, the width is the post's)
            const avoidP = (z, y) => pilTaken.some(t => t.sgn === sgn && Math.abs(t.z - z) < t.hl + hl + 0.01 / K2 && Math.abs(t.y - y) < t.hh + hh + 0.01 / K2) ||
              [[0, 0], [0, hh], [0, -hh]].some(([du, dv]) => PSm.inDoorZY(PSa, sgn, (z + du) * K2, (y + dv) * K2, 0));
            const q = SITE.pillarSite(mesh, sgn, pl.z0 / K2, pl.z1 / K2, pm[1] / K2, hl, hh, { FS: K2, avoid: avoidP });
            if (q) return take(q, pl.key);
          }
        }
        const q = SITE.clearSite && SITE.clearSite(mesh, sgn, pm[2] / K2, pm[1] / K2, hl, hh, { FS: K2, avoid, reach: 0.4, memo: memoOf(mesh, sgn, 'off') });
        if (q) return take(q, 'off');
        if (anchor || onAll) return s;
        // nowhere off the doors: then wholly ON the one it overlaps (a flush hatch on a door rides it), never across
        // its gap
        const dk = (() => { for (const d of PSa.doors) if (d.sgn === sgn && pm[2] > d.z0 - m && pm[2] < d.z1 + m) return d.doorKey; return null; })();
        const avoidT = (z, y) => pilTaken.some(t => t.sgn === sgn && Math.abs(t.z - z) < t.hl + hl + 0.01 / K2 && Math.abs(t.y - y) < t.hh + hh + 0.01 / K2);
        const q2 = dk && SITE.clearSite(mesh, sgn, pm[2] / K2, pm[1] / K2, hl, hh,
          { FS: K2, avoid: avoidT, reach: 0.25, memo: memoOf(mesh, sgn, 'door:' + dk), ok: f => f.doorKey === dk && !f.win && !['joint', 'doorSeal', 'paneEdge'].includes(f.m) });
        return q2 ? take(q2, 'door') : s;
      });
    }
    // FITTINGS-MANUAL: the auto site recorded, then the hand's
    AUTO[row.key] = autoOf(row, kind, sites, atSL0, mesh, K2);
    if (byHand && kind !== 'rod' && kind !== 'boom') {
      const au = AUTO[row.key];
      const zM = hz != null ? hz : au.z, hV = hh != null ? hh : au.h;
      const wantSide = typeof row.side === 'function' ? row.side(R) : row.side;
      const onSides = new Set(sites.map(q => q.side));
      sites = zM == null ? [] : handSites(row, kind, zM, hV, atLV, wantSide, mesh, K2, kind === 'wing'
        ? (row.on === 'wing2' ? wingF2 : wingF) : null, hx);
      // a hand site stays on the flanks the auto site found (a door handle stays on the door's side)
      if (onSides.size && sites.length > 1) sites = sites.filter(q => onSides.has(q.side) || q.side === 'centre');
    }
    if (row.absent && !byHand) continue;
    if (!sites.length) { unplaced.push(row); continue; }

    for (const s of sites) {
      const pm = [s.p[0] * K2, s.p[1] * K2, s.p[2] * K2];
      // G278: AN AERIAL STANDS VERTICAL (the user: "not even pointing straight
      // up"). A blade or a mast on a sloping deck follows the horizon, not
      // the skin — the base sits on the skin, the fitting points up (or down
      // under the keel); every other form keeps the surface's own normal.
      const upright = (atLV === 'crown' || atLV === 'keel') && /Aerial|Beacon/.test(String(row.form));
      let sunk = 0;                         // FITTINGS-MANUAL: how deep an upright fitting stands in the skin
      let F = frameAt(pm, upright ? [0, atLV === 'keel' ? -1 : 1, 0] : s.n);
      // DOOR-HINGES-2: a site that names its long axis (the door handle
      // along the chord, or upright on the frame) turns the form's `side`
      // onto it; fore = side x n keeps the frame's handedness
      if (s.along) {
        const n = F.n, a = s.along, d = a[0] * n[0] + a[1] * n[1] + a[2] * n[2];
        let sd = [a[0] - n[0] * d, a[1] - n[1] * d, a[2] - n[2] * d];
        const L = Math.hypot(sd[0], sd[1], sd[2]);
        if (L > 1e-6) {
          sd = [sd[0] / L, sd[1] / L, sd[2] / L];
          F = { p: F.p, n, side: sd, fore: [sd[1] * n[2] - sd[2] * n[1], sd[2] * n[0] - sd[0] * n[2], sd[0] * n[1] - sd[1] * n[0]] };
        }
      }
      // the conforming surface: ask the contract where the skin is a little
      // way off in each direction, so a big plate follows the section instead
      // of standing off at its corners
      let surf = null;
      // the airframe contract describes the FUSELAGE and nothing else, so a
      // wing or cowl plate lies on its own tangent plane instead
      if ((row.on === 'body' || row.on === 'door') && AF && AF.surf && AF.nrmAt) {
        // THE SKIN, EXACTLY (G304, the fitment study P2): the airframe
        // TABLE is ±3.5 mm off across a crease (the strut foot's lesson,
        // _strut_gen.js §3) against the 0.6 mm a plate stands proud by, so a
        // conforming plate asks the DRAWN mesh — `strutSkin`, the same
        // instrument, over the whole body once a build — and falls back to
        // the table on a page without the strut module. And a plate's arc
        // is BOUNDED (the G196 debt): u / halfW is an angle, and on a section
        // narrower than the plate it wrapped the plate round the aeroplane.
        const XS = exactSkin(AF);
        const base = SITE.siteToAF(XS, { p: pm });
        const angAt = (dz, u) => base.ang + Math.max(-1, Math.min(1, u / Math.max(0.05, XS.halfWAt(base.z + dz))));
        surf = (u, v) => {
          const dz = -v;                       // fore is aft, and z runs fwd
          const q = XS.surf(base.z + dz, angAt(dz, u));
          return (q && isFinite(q[0])) ? q : FG.at(F, u, v, 0);
        };
        surf.n = (u, v) => {
          const dz = -v;
          const q = XS.nrmAt(base.z + dz, angAt(dz, u));
          return (q && isFinite(q[0])) ? q : F.n;
        };
        // THE SAGITTA (G304): a form that does NOT conform — a tie-down's
        // ring, a cap's flange, an aerial's base, the beacon's dome — is
        // built on the site's tangent plane, and where the skin rises above
        // that plane inside the fitting's footprint (a concave patch, a
        // pillar band's step, an upright aerial's base on a sloping deck) its
        // rim was inside the skin (2-6.5 mm, GATE CLIP). The frame is lifted
        // along its normal by the highest such rise; a conforming plate under
        // it follows `surf` and is unmoved.
        const sz = row.size || {};
        const foot = Math.max(+sz.w || 0, +sz.h || 0, +sz.d || 0, (+sz.r || 0) * 2, 0.04);
        // G468: the grid reaches 0.65 of the footprint, not 0.5 - a proud
        // cap's flange is 0.62 d (capProud), and on the nose deck's crown
        // (the cowl profile's rings, item 73) the flange's rim was 3.4 mm in
        // where the ±0.5 d grid read the skin flat
        // ...and 9 x 9 (was 5 x 5): a venturi's legs land at 0.34 of its
        // 0.19 m length, between the coarse grid's samples, and its foot
        // sat at the gate's 1.5 mm on the cowl profile's flank
        // UPRIGHT-FOOT (8 Nov): an upright aerial or beacon reads the skin under its own BASE (FG.FIT_BASE), not
        // under its largest size - the comm blade's height took the search 150 mm off a 90 mm root and down a step
        const B0 = upright && FG.FIT_BASE && FG.FIT_BASE[String(row.form)] ? FG.FIT_BASE[String(row.form)](sz) : null;
        const su = B0 ? B0[0] / 4 : foot * 0.1625, sv = B0 ? B0[1] / 4 : foot * 0.1625;
        let lift = 0, low = 0;
        for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
          const q = surf(i * su, j * sv);
          const d = (q[0] - pm[0]) * F.n[0] + (q[1] - pm[1]) * F.n[1] + (q[2] - pm[2]) * F.n[2];
          if (d > lift) lift = d;
          if (d < low) low = d;
        }
        // AN UPRIGHT AERIAL OR BEACON IS SUNK, NEVER FLOATING (FITTINGS-MANUAL, the user on the Cub's comm blade, 27 Oct:
        // "I'd rather have it sunk than floating"): standing vertical on a sloping deck, the highest rise under its
        // base lifted the whole blade to the high side and its low side stood in the air. It stands at the LOWEST
        // skin point under its footprint instead, the high side entering the skin; the depth rides the record
        // (`sunk`), and GATE CLIP allows exactly that much for this fitting.
        if (upright) {
          // (UPRIGHT-FOOT: the depth is the whole rise under the base, lift - low, also where nothing lies below the site
          // point - on the pillar band the blade root's ends stood 4 mm in with the record at 0)
          if (low < -0.0003) F = frameAt([pm[0] + F.n[0] * low, pm[1] + F.n[1] * low, pm[2] + F.n[2] * low], F.n);
          if (lift - low > 0.0003) sunk = lift - low;
        } else if (lift > 0.0003) F = Object.assign({}, F, { p: [pm[0] + F.n[0] * (lift + 0.0003), pm[1] + F.n[1] * (lift + 0.0003), pm[2] + F.n[2] * (lift + 0.0003)] });   // (DOOR-HINGES-2: the frame keeps its along)
      }
      // GATE CLIP reads each fitting's own triangles back out of the
      // merged bags, so the range every form wrote is recorded with the site
      const B = bagsFor(s.host);
      const t0 = {}; for (const k of FG.FIT_BAGS) t0[k] = B[k].tris;
      try { form(B, F, row.size || {}, { surf, pitch }); }
      catch (e) { unplaced.push(row); continue; }
      nFit++;
      const tris = {}; for (const k of FG.FIT_BAGS) tris[k] = [t0[k], B[k].tris];
      // THE NORMAL RIDES ALONG in the record. It is what a diagnostic has to
      // look down to see whether a fitting is there at all — the first pixel
      // pass without it fell back to "up" for everything and reported seven
      // perfectly good fittings as invisible.
      placed.push({ key: row.key, name: row.name, serves: row.serves,
                    on: row.on, side: s.side, p: pm, n: F.n, along: F.side,
                    onFrame: !!s.onFrame,                          // DOOR-HINGES-2: the handle went to the frame
                    st: s.st, lv: s.lv, mat: s.mat, tris, host: s.host || '', ...(sunk > 0 ? { sunk } : {}) });
    }
  }

  group = new THREE.Group();
  // NAMED for the editor (G76/G77): the part table says which layer a part
  // lives in, and G79's raycast resolves a hit to a part through that.
  group.name = 'cageLayer:access';
  // NOT SCALED. The fittings were built in metres; scaling here would apply
  // planeScale twice and grow a 75 mm filler cap with the aeroplane.
  let tris = 0;
  for (const host in bagsBy) {
    for (const k of FG.FIT_BAGS) {
      const m = bagsBy[host][k].mesh(group, matFor(k));
      tris += bagsBy[host][k].tris;
      if (!m) continue;
      m.name = 'edAcc_' + (host || 'static') + '_' + k;
      m.userData.fitBag = k;                   // which bag: GATE CLIP's key
      m.userData.fitHost = host;
      if (host) m.userData.partOf = host;      // the join bakes it into that part
    }
  }
  try { rodSocket(ctx, P, group); } catch (e) { console.error('rod socket', e); }   // PETREL-LS
  scene.add(group);

  // (rows: what this aeroplane needs plus what a hand placed - the table rows only looked up are not in it)
  window.CAGE_ACCESS = { pilMoved: [...new Set(pilMoved)], needs: R, rows: rows.filter(r => !r.absent || placed.some(q => q.key === r.key)), placed, unplaced, tris, auto: AUTO };
  if (stat)
    stat.textContent += '  ·  fittings: ' + nFit + ' (' + tris + ' t)' +
      (unplaced.length ? ' · ' + unplaced.length + ' unplaced' : '') +
      (pilMoved.length ? ' · off the doors onto the pillars: ' + [...new Set(pilMoved)].join(', ') : '');
};
})();
