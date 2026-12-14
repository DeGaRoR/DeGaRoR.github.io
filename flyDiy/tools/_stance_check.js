// GATE STANCE (WS-335, * Planes for A0, 13 Dec) - EVERY AEROPLANE OPEN TO PLAYERS STANDS RIGHT ON ITS WHEELS AT REST.
// The mains station is the DRAWN gear's (the cage's s1Z, measured by _cage_join as gear.x), which bypasses the core's
// CG / rake placement rule on purpose ("noseOver is posted by the shakedown, the honest trade"). A card that never sets
// s1Z inherits its gear layout's default (taildragger 2.00, tricycle 0.95) whatever its CG: the Pitts-alike stood on
// its nose at every spawn (mains 0.19 m aft of its CG) and the Skymaster-alike sat on its tail (mains 0.36 m ahead).
// THE BANDS: HAZARDS ONLY (A0 14 Dec, after the fleet survey ci-results-planes-stance-1). D. P. Raymer ("Aircraft Design:
// A Conceptual Approach", AIAA, landing-gear chapter) gives a taildragger's CG 16-25 deg aft of the vertical through the
// main axle at three points and a tricycle's nosewheel 8-15 % of the weight - but those are DESIGN TARGETS for a LOADED
// aeroplane: as bands they failed 46 of 77 cards, the REF_MATCH Stearman (28), the drafting table's PC-6 (35.3) and the
// validated Cessna 172 (24 % on the nose, a real one's empty share) among them. Mains far ahead is a heavy tail to lift,
// not a fall. These rows catch what WS-335 is about, the NOSE-OVER and the TAIL-SIT:
//   a TAILDRAGGER fails under 12 deg (it noses over on the brakes: the Pitts-alike stood at minus) or over 45 (the tail
//   will not come up); 12-15 and 25-45 are LISTED (the validated Cub 24.8, Beaver 21.7);
//   a TRICYCLE fails under 5 % on its nosewheel (it sits on its tail: the Skymaster-alike); over 20 % is LISTED.
// Per card, the build as the game makes it (designBake -> gameSpecFull -> buildGen for an archetype, the card file for
// a plane-list card): the CG of the built nodes, the mains' and the third wheel's contact points (refs.mains / refs.tw),
// the angle or the share from them; then the sim's own rest: reset, stance (the game's placement step, app.js
// applyRoute), 240 frames braked - the pitch may move no more than 3 deg from the stance (it does not fall over).
// No third wheel (floats, hulls, a monowheel): not this row. A blocked or inactive archetype (a WIP, a car): not open
// to players, listed only. A plane-list row that is legacy, archive, or has no file on disk (deleted, gen, shape rows, a
// draft riding a branch) is skipped, as _livery_frame_check.js does. PIN: a card that fails today, by name, with its owner; a pinned card that passes FAILS
// (drop the pin with the fix). The cards that inherit the layout's default s1Z are LISTED (A0: who else is close).
// Pins: card 24 is the USER's own plane (A0 asks the user), card 58 a WIP. BY DESIGN: card 104, the user's Lazair, rests on its tail (USER 14 Dec). ~5-10 min. node tools/_stance_check.js
'use strict';
const fs = require('fs'), path = require('path');
const L = require('./_treecrash_lib.js'), C = L.core(), LB = require('./_load_build.js'), DS = require('./_cage_design.js');
const ROOT = path.join(__dirname, '..');
const TAIL = [12, 45], TAIL_NOTE = [15, 25], TRIKE = 0.05, TRIKE_NOTE = 0.20, DPITCH = 3;
// (a pin is a card that fails today, by name, with its owner - never a spec changed to pass: the user's own planes are theirs)
const PIN = {
  card24: 'WIP, the user\'s own export ("no work on it"): its mains 58 deg ahead, the tail will not lift - USER\'s call (A0 asks)',
  card58: 'WIP, the drafting table\'s PC-6 on Wiplines (* Planes, REAL-FIGURES pending): 4 % on the nose, rests 13.5 deg off its stance - WS-335',
};
// BY DESIGN: a card whose real stance is not the hazard the bands look for - the owner's word, not a fault. It passes while it
// rests as stated and FAILS if it ever stands otherwise (the word no longer matches the build: ask its owner). Never a spec
// changed: the user's own planes are theirs
const BY_DESIGN = {
  card104: 'the user\'s own Lazair - USER 14 Dec: "leave it flagged for now. Its real stance is lying on its tail." (via A0); its spec never touched',
};
const PL = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/plane_lists.json'), 'utf8')).planes;
const CARDS = [];
for (const a of DS.ARCHETYPES) {
  const oc = (a.over && a.over.cage) || {}, lc = (a.over && a.over.labCage) || {};
  const shut = a.blocked ? 'blocked' : (DS.archInactive && DS.archInactive(a)) ? 'inactive' : null;
  CARDS.push({ id: a.key, name: a.name, shut, dflt: oc.s1Z == null && lc.s1Z == null,
    def: () => { const s0 = DS.designBake(a.sel, a.over); return C.buildGen(C.genMigrateSpec(LB.gameSpecFull({ v: s0.v, birth: 1, spec: s0 }).spec)); } });
}
for (const p of PL) if (!(p.list === 'legacy' || p.list === 'archive' || !p.file || !fs.existsSync(path.join(ROOT, p.file)))) CARDS.push({ id: 'card' + p.n, name: p.name, shut: null, dflt: null,
  def: () => C.buildGen(C.genMigrateSpec(LB.gameSpecFull(JSON.parse(fs.readFileSync(path.join(ROOT, p.file), 'utf8'))).spec)) });
let fails = 0, n = 0;
const row = (ok, id, msg) => { console.log((ok === null ? '  -- ' : ok ? 'ok   ' : 'FAIL ') + id.padEnd(16) + ' ' + msg); if (ok === false) fails++; };
console.log('GATE STANCE: ' + CARDS.length + ' builds; hazards only - taildragger CG ' + TAIL.join('-') + ' deg aft of the axle at three points, ' +
            'tricycle nosewheel at least ' + TRIKE * 100 + ' %, rest pitch within ' + DPITCH + ' deg (Raymer\'s ' + TAIL_NOTE.join('-') + ' deg / under ' + TRIKE_NOTE * 100 + ' % listed)');
const dflt = [];
for (const cd of CARDS) {
  let def;
  try { def = cd.def(); } catch (e) { row(cd.shut ? null : false, cd.id, 'does not build: ' + e.message.slice(0, 80)); continue; }
  const M = (def.refs && def.refs.mains) || [], tw = def.refs ? def.refs.tw : null;
  if (!M.length || tw == null || tw < 0) { row(null, cd.id, 'no third wheel (floats, a hull, a monowheel): not this row'); continue; }
  let m = 0, cx = 0, cy = 0;
  for (const nd of def.nodes) { m += nd.m; cx += nd.p[0] * nd.m; cy += nd.p[1] * nd.m; }
  cx /= m; cy /= m;
  const mx = M.reduce((s, i) => s + def.nodes[i].p[0], 0) / M.length, my = M.reduce((s, i) => s + def.nodes[i].p[1] - def.nodes[i].r, 0) / M.length;
  const tx = def.nodes[tw].p[0], ty = def.nodes[tw].p[1] - def.nodes[tw].r, tail = tx > mx;
  let geoOk, geo;
  if (tail) {
    const ang = (Math.atan2(cx - mx, cy - my) - Math.atan2(my - ty, tx - mx)) * 180 / Math.PI;
    geoOk = ang >= TAIL[0] && ang <= TAIL[1];
    geo = 'taildragger: the CG ' + ang.toFixed(1) + ' deg aft of the axle at three points (CG ' + (cx - mx).toFixed(3) + ' m aft of the mains)' +
          (geoOk && (ang < TAIL_NOTE[0] || ang > TAIL_NOTE[1]) ? ' - outside Raymer\'s ' + TAIL_NOTE.join('-') + ' (listed)' : '');
  } else {
    const share = (mx - cx) / (mx - tx);
    geoOk = share >= TRIKE;
    geo = 'tricycle: the nosewheel carries ' + (share * 100).toFixed(1) + ' % (CG ' + (mx - cx).toFixed(3) + ' m ahead of the mains)' +
          (share > TRIKE_NOTE ? ' - over Raymer\'s ' + TRIKE_NOTE * 100 + ' % (listed)' : '');
  }
  let restOk = true, rest = '';
  try {
    const W = C.makeWorld(), s = C.makeSim(Object.assign({}, def, { params: Object.assign({}, def.params, { damage: true }) }), W);
    s.reset(0); if (s.stance) s.stance();
    const pitch = () => { const ax = s.axes(); return -Math.asin(ax[0][1]) * 180 / Math.PI; };
    const p0 = pitch();
    for (let i = 0; i < 240; i++) { s.ctl.brake = 1; s.step(1 / 60); }
    const p1 = pitch();
    restOk = Math.abs(p1 - p0) <= DPITCH;
    rest = '; at rest ' + p0.toFixed(1) + ' -> ' + p1.toFixed(1) + ' deg';
  } catch (e) { restOk = false; rest = '; the rest threw: ' + e.message.slice(0, 60); }
  const ok = geoOk && restOk, pin = PIN[cd.id], byd = BY_DESIGN[cd.id];
  if (cd.dflt) dflt.push(cd.id + (ok ? '' : ' (FAILS)'));
  const msg = geo + rest + (cd.dflt ? '; the layout\'s DEFAULT s1Z' : '');
  if (cd.shut) { row(null, cd.id, 'not open to players (' + cd.shut + '): ' + (ok ? 'stands' : 'would FAIL') + ' - ' + msg); continue; }
  n++;
  if (byd) row(!ok, cd.id, msg + (ok ? '; BY DESIGN it rests on its tail (' + byd + ') but it stands on its wheels now: ask its owner' : '; real stance by design, flagged, not a fault: ' + byd));
  else if (pin) row(!ok, cd.id, msg + (ok ? '; PINNED (' + pin + ') but it stands now: drop the pin' : '; pinned: ' + pin));
  else row(ok, cd.id, msg);
}
console.log('  the layout\'s default s1Z (archetypes that never set their mains station): ' + (dflt.length ? dflt.join(', ') : 'none'));
console.log('GATE STANCE: ' + (fails ? 'FAIL' : 'PASS') + ' (' + n + ' judged, ' + fails + ' failed)');
process.exit(fails ? 1 : 0);
