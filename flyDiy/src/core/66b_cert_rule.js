// ===========================================================================
// THE CERTIFICATE'S RULE (G3780 CERT-RULE; the user 26 Oct: "R1-R6 yes, 3b"; CERT-REVIEW-2026-10.md §6).
// ONE LIST, three readers - the bench (src/viewer/bench.js), the career's factory certificate (76_procure.js procureFp)
// and the acceptance legs (72_accept.js, signed with the bench's fingerprint) - so the copies cannot drift apart again
// (the G3449 light switches were state on the bench and a MODIFIED, billed airframe in the career).
//
// R1  THE CERTIFICATE BELONGS TO THE DESIGN'S MAJOR ROWS. `f3` hashes what the player designed, grouped:
//       structure  the fuselage (the cage's rows), the wing, the bracing, the cowl
//       engine     the engines and the propeller
//       gear       the landing gear (type, geometry, floats)
//       tail       the tail and the control surfaces
//       wb         the tanks (bay, capacity, form, station), the seats' CAPACITY
//     and nothing else: no version tag (a game update is not a change to the aeroplane - R3), no cosmetics, no
//     MINOR rows (avionics and instruments, lamps and switches, who sits and whether the crew is shown, the cargo,
//     the fuel aboard - R2), and no row the join MEASURES off the others (the floats' station follows the CG, the
//     glazed area follows the windows, the seats' stations and occupancy follow the cabin: CERT-REVIEW T3/T4),
//     and no BOLT-ON: the belly pod (the user 27 Oct: "Belly pod should indeed be excluded from certificates").
// R2  minor changes and loading never withdraw: they move the weight & balance; a loading outside the certified
//     envelope is an operating limit (the flight notice), not a withdrawal.
// R4  a change of a MAJOR group names itself (certGroupsChanged) and the instant checks re-run.
// Pure: no window, no DOM. The page's own deviation rules (a cage row at the default aeroplane's value, the frames
// as deviations, the dash as certified) are bench.js's, applied BEFORE this (benchStripCosmetic); a core caller with
// no defaults hashes every non-minor row as written, as procureFp always did.
// ===========================================================================
const CERT_FP_SCHEME = 'f3';
// what is not the aeroplane at all (as BENCH_COSMETIC + the procure's readouts; `v` is the file's version)
const CERT_COSMETIC = ['paint', 'finish', 'meta', 'v'];
// the LOOK of a block: weighs nothing (60_gen_spec "THE LOOK")
const CERT_LOOK = { energy: ['finish', 'hue', 'tint'], vessel: ['finish', 'hue', 'tint'] };
// MINOR blocks (R2): the avionics, instruments and electrics (a logbook entry and a W&B update in the real world),
// the cargo aboard, the fuel aboard (the tanks' DESIGN is energy.vessels)
const CERT_MINOR_BLOCKS = ['systems', 'cargo', 'fuel'];
// BOLT-ONS (G3780 CERT-POD, the user 27 Oct): outside the certificate altogether - fitting, resizing or removing the
// belly pod never withdraws, re-checks or re-stamps it (the pod is billed as its own ledger line; the bench's pod row
// is advice, not a test). Stripped here, so no group holds it (an unnamed block would count with the structure)
const CERT_BOLT_ONS = ['pod'];
// THE CONDITION (WEAR-PRICE, the user 5 Nov: age withdraws no certificate - "No"): the airframe's years and its engine's
// hours since overhaul (spec.aging, 60_ GEN_AGING) are its CONDITION, not its design: a type's certificate is not voided
// by age (the annual inspection keeps an aeroplane airworthy). Ageing, an overhaul, a restore never withdraw. Before
// this, `aging` hashed with the structure group (an unnamed block): procureOnSaveCert re-signs those (WEAR-PRICE M4)
const CERT_CONDITION = ['aging'];
// MEASURED BLOCKS (ENGINE-COOLING, 12 Nov): a whole block the join measures off the drawing - the cowl's cooling openings
// (spec.cooling, off the cowl rows the structure group already hashes). Dropped whole: a certificate signed before the
// join measured them hashes the same (R3: a game update is not a change to the aeroplane)
// ...and THE SIZING (WS-524, USER 23 Dec: spec.sizing, 64_gen_build): the members the certificate grows to hold their
// certified loads are computed off the design by the game (tools/size_cards.js), not chosen by the player - R3 again: a
// card sized by a game update hashes as it did. (A design edited since is flown unsized: its own rows already changed)
const CERT_MEASURED_BLOCKS = ['cooling', 'sizing'];
// the cage's STATE and MINOR rows - views, the explode, who is aboard and whether the crew is shown, the lamps'
// switches and dimmers, the lamps FITTED (li_*Fit: minor, a W&B update), the reflector glow, the fastener density
// (BENCH_STATE_ROWS and PROCURE_STATE_ROWS, now one).
// The crew's names: pilotWho / copWho / cabWho / crewOn (master), pilOn after G3700 (the racer; the load migration renames
// the older row); the tyres' whSlick and the hangar doors' hgDr* are state too (bench.js / 76_procure, L28b).
const CERT_STATE_ROWS = /^_view|^(explodeD|pilOn|whSlick|crewOn|pilotWho|copWho|cabWho|cabOcc|paxOcc\d+|lightOn|li_reflect|li_beaconRpm|accDetail|accBeacon|li_(?:nav|beacon|taxi|land|flood|instr|pedal|pax)|li_[a-z]+Fit)$|^hgDr[A-Z]/;
// rows the JOIN MEASURES off the design (never the player's): a block -> its measured keys
const CERT_MEASURED = {
  cabin: ['glazedM2', 'glazingMat', 'seatsX', 'occupied', 'pilots', 'pax'],
  gear: [],                         // the floats' station: gear.floats.{x, y} (below)
};
// the groups, in the order the bench names them
const CERT_GROUPS = {
  structure: { label: 'the wing or the structure', blocks: ['cage', 'wings', 'bracing', 'fuselage', 'cowl'] },
  engine:    { label: 'the engine or the propeller', blocks: ['engines', 'prop'] },
  gear:      { label: 'the landing gear', blocks: ['gear'] },
  tail:      { label: 'the tail or the controls', blocks: ['tail', 'controls'] },
  wb:        { label: 'the tanks or the seats', blocks: ['energy', 'cabin', 'outfit'] },
};
const CERT_GROUP_KEYS = Object.keys(CERT_GROUPS);
function certCanon(v) {
  if (v === null || typeof v !== 'object') return JSON.stringify(v === undefined ? null : v);
  if (Array.isArray(v)) return '[' + v.map(certCanon).join(',') + ']';
  const ks = Object.keys(v).filter(k => v[k] !== undefined).sort();
  return '{' + ks.map(k => JSON.stringify(k) + ':' + certCanon(v[k])).join(',') + '}';
}
function certHashOn(h, str) { for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h; }
const certHex = h => ('0000000' + h.toString(16)).slice(-8);
function certHash(str) { return certHex(certHashOn(0x811c9dc5, str)); }
// the spec -> the design's major rows only (a clone; the caller's spec untouched). o.condition: keep the condition
// (the hash before WEAR-PRICE: only the re-signing of an airframe signed then asks for it)
function certStrip(spec, o) {
  if (!spec || typeof spec !== 'object') return null;
  const c = JSON.parse(JSON.stringify(spec));
  for (const k of CERT_COSMETIC.concat(CERT_MINOR_BLOCKS, CERT_BOLT_ONS, CERT_MEASURED_BLOCKS, o && o.condition ? [] : CERT_CONDITION)) delete c[k];
  if (c.energy && typeof c.energy === 'object') {
    for (const k of CERT_LOOK.energy) delete c.energy[k];
    if (Array.isArray(c.energy.vessels)) for (const v of c.energy.vessels) if (v && typeof v === 'object') for (const k of CERT_LOOK.vessel) delete v[k];
  }
  for (const b in CERT_MEASURED) if (c[b] && typeof c[b] === 'object') for (const k of CERT_MEASURED[b]) delete c[b][k];
  if (c.gear && c.gear.floats && typeof c.gear.floats === 'object') { delete c.gear.floats.x; delete c.gear.floats.y; }
  if (c.cage && typeof c.cage === 'object') for (const k of Object.keys(c.cage)) if (CERT_STATE_ROWS.test(k)) delete c.cage[k];
  // G3451 (DASH-ARCH-SAVED) on the core's path too: the dash is a LOOK - a cage saved after the switch (dashV) hashes the
  // dash it was certified with (dashWas / dashLegsWas, else the arch), never the one shown now, as bench.js
  // benchStripCosmetic does before this - so procureFp (certMajor straight off the spec) is the bench's f3 on such a
  // cage, and a dash picked later never withdraws the maker's certificate
  // G2820 / G2827 (STOL-WING, L28b) on the core's path too: a STOL record at "every device off" is the absent key, as
  // bench.js benchStripCosmetic and procureFpP1 have it
  if (Array.isArray(c.wings)) for (const w of c.wings) if (w && typeof w === 'object') { if (w.stol == null) delete w.stol; if (w.tipShape == null) delete w.tipShape; }   // (HULL-B26: the tip's own shape, null = the kind's - as stol)
  // PHYSICS-AUDIT step 2 (2026-11-22): the join STATES the flying wires' section and the tail's bracing in both states
  // (A3: null when the row is back at its default, so the garage's merge takes it off). A null is the absent key every
  // build before the rows carried - it hashes as absent, so no certificate is withdrawn for a row nobody touched
  // (found red: GATE BENCH, "the load door still builds the body that was stamped" on the shipped Rufus)
  if (c.bracing && typeof c.bracing === 'object' && c.bracing.wireSection == null) delete c.bracing.wireSection;
  if (c.tail && typeof c.tail === 'object' && c.tail.brace == null) delete c.tail.brace;
  // FIN-KEEL (21 Dec) the same way: the join writes tail.keel null where no keel tab is drawn - absent, as every card
  // before it (found 25 Dec, Deform's keel re-cut: without it every keel-less card's key moved)
  if (c.tail && typeof c.tail === 'object' && c.tail.keel == null) delete c.tail.keel;
  if (c.cage && typeof genStolCageOff === 'function') c.cage = genStolCageOff(c.cage);
  if (c.cage && typeof c.cage === 'object' && c.cage.dashV != null) {
    const cg = c.cage;
    cg.dashStyle = cg.dashWas != null ? Math.round(+cg.dashWas || 0) : 1;
    cg.dashLegs = cg.dashLegsWas != null ? Math.round(+cg.dashLegsWas) : 1;
    delete cg.dashWas; delete cg.dashLegsWas; delete cg.dashV;
  }
  return c;
}
// a stripped spec -> { fp, groups: { structure: h, ... } }. A block no group names counts with the structure: an
// unknown row is a change to the aeroplane until someone lists it as minor.
function certMajorOf(stripped) { const P = certMajorParts(stripped); return P && { fp: P.fp, groups: P.groups }; }
function certMajorParts(stripped) {
  if (!stripped) return null;
  const by = {}; for (const g of CERT_GROUP_KEYS) by[g] = {};
  const owner = {}; for (const g of CERT_GROUP_KEYS) for (const b of CERT_GROUPS[g].blocks) owner[b] = g;
  for (const k of Object.keys(stripped)) by[owner[k] || 'structure'][k] = stripped[k];
  const groups = {}, canon = {}; for (const g of CERT_GROUP_KEYS) { canon[g] = certCanon(by[g]); groups[g] = certHash(g + '|' + canon[g]); }
  return { fp: certHash(CERT_FP_SCHEME + '|' + CERT_GROUP_KEYS.map(g => groups[g]).join('|')), groups, canon };
}
function certMajor(spec) { return certMajorOf(certStrip(spec)); }
// TIP-ROW (WS-274, 12 Dec; A0: no valid certificate reads as outdated): A TIP ROW WIDER THAN ITS ROOT FLIES AT THE ROOT. The wing
// draws and flies such a tip at the root chord, and the editor writes the row back to it (G3050, the user's rule: the row is the
// wing that flies) - so a new player's Cub, signed with its card's 1.75 m tip on its 1.70 m chord, read "outdated - the wing or
// the structure changed" after one reload, nothing touched. No key moves: a stamp also holds for THIS aeroplane with that one
// row anywhere from its root to wider (0.01 m steps up to the row's 6 m), every other row to the bit. A tip under its root
// (1.60 on 1.70) is another wing: no such keys. STRIP: the caller's own (the bench's, with the page's defaults; certStrip
// by default); EXACT: row values the caller's strip may treat apart (the page's default row: absent from its key), hashed
// whole. -> Set of fps
const CERT_TIPS = [['wgChordTip', 'wgChord', 0, g => g.wingOn == null || !!+g.wingOn], ['w2ChordTip', 'w2Chord', 1, g => !!+g.w2On]];
function certTipKeys(spec, strip, exact) {
  const out = new Set();
  if (!spec || !spec.cage || typeof spec.cage !== 'object') return out;
  strip = strip || certStrip;
  const g = spec.cage, EX = new Set((exact || []).map(Number));
  for (const t of CERT_TIPS) {
    const w = Array.isArray(spec.wings) ? spec.wings[t[2]] : null, c = g[t[1]] != null ? +g[t[1]] : w ? +w.chord : NaN;
    if (!(c > 0) || !t[3](g) || g[t[0]] == null || !(+g[t[0]] >= c - 1e-9)) continue;
    const at = v => strip(Object.assign({}, spec, { cage: Object.assign({}, g, { [t[0]]: v }) }));
    const MARK = 987654.25, P = certMajorParts(at(MARK)), mark = JSON.stringify(t[0]) + ':' + JSON.stringify(MARK);
    const k = P && CERT_GROUP_KEYS.find(q => P.canon[q].indexOf(mark) >= 0);
    if (!k) continue;
    const i = P.canon[k].indexOf(mark), z = P.canon[k].slice(i + mark.length), h0 = certHashOn(0x811c9dc5, k + '|' + P.canon[k].slice(0, i));
    if (z.indexOf(mark) >= 0) continue;
    const vals = [c]; for (let n = Math.floor(c * 100 + 1e-6) + 1; n <= 600; n++) vals.push(n / 100);
    for (const v of vals) {
      if (v === c || EX.has(v)) { const M = certMajorOf(at(v)); if (M) out.add(M.fp); continue; }
      const h = certHex(certHashOn(h0, JSON.stringify(t[0]) + ':' + JSON.stringify(v) + z));
      out.add(certHash(CERT_FP_SCHEME + '|' + CERT_GROUP_KEYS.map(q => q === k ? h : P.groups[q]).join('|')));
    }
  }
  return out;
}
// which groups moved between two stamps (both carry `groups`); null when either cannot say
function certGroupsChanged(a, b) {
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return null;
  return CERT_GROUP_KEYS.filter(g => a[g] !== b[g]);
}
// the bench's one line naming a change: "the wing or the structure changed"
function certChangeLine(keys) {
  if (!keys || !keys.length) return 'the aeroplane changed';
  const L = keys.map(k => (CERT_GROUPS[k] || {}).label || k);
  return (L.length > 1 ? L.slice(0, -1).join(', ') + ' and ' + L[L.length - 1] : L[0]) + ' changed';
}
