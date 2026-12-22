// GATE TAILCAP (WS-330, * Planes for A0, 13 Dec) - NO STRESSED-SKIN TAIL MEMBER OF A VALIDATED CARD IS CAPPED BY ITS OWN
// CERTIFICATE. certStamp sets each member's strength to min(max(1.5 F_limit m u, kappa x physics), physics): a member the
// certificate asks MORE of than its section holds is silently capped at its section, and the aeroplane flies a tail the
// certificate would refuse. That is how the metal Cessna passed with 112 of its 199 tail members asked up to 6.52x their
// section (a glass / carbon / alloy tail billed its members at tail.section 0.10 of a wing spar, the skin's part nowhere).
// Fixed by GEN_RULES.tailStrength 'one' (61_gen_frame: the tail skin's one volume in its members' strength section).
// Per card: the certificate (66_gen_cert genCertify, the floats' on the sea world), then every tail member of a stressed-
// skin row (GEN_SURF_MATERIALS with tail.section): ask over physics, tension (tu or ty x A; the fittings at uFit) and
// compression (cy x A). Judged ONLY on a certificate that refuses its unconverged static solves (Deform, WS-331: a solve
// pinned at the Newton step cap was billed as it stood - meganewtons on the LS4); a certificate without that list fails
// the row with that reason. PIN: the residual a conserved skin volume leaves, with its reason.
// ~2-4 min. node tools/_tailcap_check.js
'use strict';
const fs = require('fs'), path = require('path');
const L = require('./_treecrash_lib.js'), C = L.core(), LB = require('./_load_build.js'), DS = require('./_cage_design.js');
const ROOT = path.join(__dirname, '..'), K = C.GEN_CERT, CR = C.GEN_CRASH, SM = C.GEN_SURF_MATERIALS;
let fails = 0;
const row = (id, ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + id.padEnd(14) + ' ' + msg); if (!ok) fails++; };
// THE PINS (A0 13 Dec, read on Deform's certificate bundle cb5ff71ac: the twist hold, the tail strut's hold, every unsolved case
// refused and none billed). Every capped member is in COMPRESSION under the full elevator at V_D (elevUpD/elevDownD): the
// skin's one volume is conserved (the bill pays for nothing more) and these members buckle (cy) under that case's ask.
// - metal: three stab-root members, worst 395 at 1.09 (before the bundle: one, 1.09). A real 172R empennage is ~1.5 kg
//   heavier than billed (~23 kg against 16.1 skin + ~5.4 members): a mass change that would move every C172 flight, a later
//   decision of its own.
// - floats: the same metal tail on floats, two members, worst 284 at 1.00.
// - pc6: eleven members, worst 299 at 1.43, all solves converged once the tail strut held (before, 41 093x of billed
//   unsolved solves hid it). The WS-330 FOLLOW-UP: the PC-6 is a validated TCDS card, so whether its tail gets the mass
//   is the user's call (with the bundle summary); no rule change for one card.
// - petrel (22 Dec, Deform's certificate bundle, read by Planes): four members, worst 660 at 1.19, all in COMPRESSION under
//   elevUpDuL/rudLA at V_D. They were never asked before: those cases were REFUSED (unconverged, billed nothing) until
//   WS-332's boom twist hold converged five of the six (rudRA still refused). The members are the skin rule's, not drawn
//   tube by tube, so thickening them is a rule change for every card or the user's call on one validated card (as the
//   PC-6): the row records the Petrel's true reach as drawn, no padding - the certificate notes the tail as the first limit.
//   If rudRA converges and caps the mirror members, the count grows and this row goes red: read it again then.
// A pin is the residual as it stands: the count may not grow and the worst may not pass its bound.
const PIN = { metal: { n: 3, worst: 1.12 }, floats: { n: 2, worst: 1.05 }, pc6: { n: 11, worst: 1.45 }, petrel: { n: 4, worst: 1.20 } };
const CARDS = [
  ...Object.keys(LB.VALIDATED).map(k => ({ id: k, def: () => L.defOf(k), floats: k === 'floats' || k === 'twinFloats' })),
  { id: 'archaeopteryx', def: () => { const a = DS.ARCHETYPES.find(x => x.key === 'archaeopteryx'), s0 = DS.designBake(a.sel, a.over);
    return C.buildGen(C.genMigrateSpec(LB.gameSpecFull({ v: s0.v, birth: 1, spec: s0 }).spec)); } },
  { id: 'pc6', def: () => { const PL = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/plane_lists.json'), 'utf8')).planes, p = PL.find(q => q.n === 57);
    return C.buildGen(C.genMigrateSpec(LB.gameSpecFull(JSON.parse(fs.readFileSync(path.join(ROOT, p.file), 'utf8'))).spec)); } },
];
const skinMat = mk => Object.keys(SM).some(n => { const r = SM[n]; return r && r.tail && r.tail.section != null && r.phys && C.genPhysKey(r.phys) === mk; });
console.log('GATE TAILCAP: ' + CARDS.length + ' cards; GEN_RULES.tailStrength ' + JSON.stringify(C.GEN_RULES.tailStrength || null) + ', alpha ' + JSON.stringify(C.GEN_RULES.tailStrengthSmear == null ? null : C.GEN_RULES.tailStrengthSmear));
for (const cd of CARDS) {
  const def = cd.def();
  const tail = def.beams.map((b, bi) => bi).filter(bi => { const b = def.beams[bi]; return b.cls === 'tail' && b.A > 0 && CR[b.mat] && skinMat(b.mat); });
  if (!tail.length) { console.log('  --   ' + cd.id.padEnd(14) + ' no stressed-skin tail (fabric / wood / tube: not this rule)'); continue; }
  const c = C.genCertify(def, { world: def.parts && def.parts.floats ? C.makeWorld() : null });
  let capT = 0, capC = 0, mx = 0, mxb = -1;
  for (const bi of tail) { const b = def.beams[bi], R = CR[b.mat];
    const rT = 1.5 * K.m * c.Ft[bi] * (b.seam ? K.uFit : K.uMember) / ((R.tu || R.ty) * b.A), rC = b.tens ? 0 : 1.5 * K.m * c.Fc[bi] * K.uMember / (R.cy * b.A);
    if (rT > 1) capT++; if (rC > 1) capC++; const r = Math.max(rT, rC); if (r > mx) { mx = r; mxb = bi; } }
  const refused = Array.isArray(c.unsolved), pin = PIN[cd.id] || { n: 0, worst: 1 }, n = capT + capC;
  const gov = mxb >= 0 && c.names ? ' (' + mxb + ', ' + (c.names[Math.max((c.byT || [])[mxb] || 0, 0)] || '?') + '/' + (c.names[Math.max((c.byC || [])[mxb] || 0, 0)] || '?') + ')' : '';
  row(cd.id, refused && n <= pin.n && mx <= pin.worst,
    tail.length + ' stressed-skin tail members: capped ' + n + ' (tension ' + capT + ', compression ' + capC + '), worst ask ' + mx.toFixed(2) + 'x its section' + gov +
    (pin.n ? '; pinned ' + pin.n + ' at <= ' + pin.worst + ' (a conserved skin volume)' : '') +
    (refused ? '; unconverged solves refused: ' + c.unsolved.length + (c.unsolved.length ? ' (' + c.unsolved.slice(0, 6).join(', ') + (c.unsolved.length > 6 ? ', ...' : '') + ')' : '')
             : '; the certificate BILLS its unconverged solves (no refused list: WS-331) - not judged'));
}
console.log('GATE TAILCAP: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
