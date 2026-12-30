#!/usr/bin/env node
// WS-524 THE SIZING, ON THE CARDS (USER 23 Dec, "Yes, ok" to the fleet table, W10 deform-table on b94549179b): writes each
// card's spec.sizing { v, of, map, kg, under, short, cut } - the members its certificate grows to hold their certified
// loads (61_gen_frame B(): section, k and billed mass x r), the frame it was cut on (66_gen_cert genSizeSig), the kg it
// adds by part, the members still short at the cap - so the game builds the sized aeroplane (64_gen_build buildGen) and
// says so on the integrity sheet (fiche_physics sizingRow). A card edited since flies unsized and says that instead.
//
//   node tools/size_cards.js --from=<dir>      the maps cut by the probe (map_<card>.json + sz_<card>.jsonl, as
//                                              tools/_size_probe.js --mapdir writes them): written into the cards
//   node tools/size_cards.js --check           every card's sizing applies on the game's own spec (tools/_load_build.js),
//                                              its kg is the build's, the LS4 carries none (GATE SIZING)
//   node tools/size_cards.js --list            the cards and what they carry
//   node tools/size_cards.js --index           src/core/sizing_index.json: the cards' maps by signature (the page's)
//   node tools/size_cards.js --into=<dir>      the cuts --cut wrote (sizing_<card>.json) written into the cards, each
//                                              refused unless its 'of' is the card's signature now (the fleet cut)
//   node tools/size_cards.js --resign          AFTER A MERGE (A0 25 Dec: trial-4 merged Brutus-3, the same tomorrow on its
//                                              published commit): every card whose map no longer matches its build (same
//                                              GEN_SIZE_V, the stamp moved by a change that is not this card's design) is
//                                              re-signed ONLY if the map still holds on the new frame: every mapped member
//                                              is there, and the certificate flown with the map leaves no more members short
//                                              than the card says; its kg re-read. Else refused: cut it again (--cut). Then
//                                              --index. The cards already matching are left byte for byte
//   node tools/size_cards.js --restamp         an old stamp (v3, v4, v5) -> the core's GEN_SIZE_V (A0 25 Dec): each card's
//                                              stamp PROVEN on its own design and frame (that version's key, frozen
//                                              below), then 'of' re-signed with the core's key and version - the map, kg, under and short byte for byte (no
//                                              re-cut: the key's change moves no load); refused on any mismatch
//   node tools/size_cards.js --cut=<card> --out=<file.json> [--rule=k=v ...] [--rounds=5] [--cap=8] [--capfit=N]
//                                              ONE card cut by the core's own pass (66_gen_cert genSize) on the game's
//                                              spec, written as its spec.sizing (with 'of', the frame + rating it fits)
//                                              and a report: empty kg and the empty CG (x, z) before/after, kg by class.
//                                              --rule sets C.GEN_RULES[k] (e.g. tailRootFrame=1) for the cut AND
//                                              the signature, so fly it with the same rule
//   ... --cut=<card> --out=<f> --trim=N         then N TRIMS (THE TRIM below: the Camel, A0 25 Dec), the recipe written
//                                              on the sizing (recipe), so a re-cut lands on the same map
//   node tools/size_cards.js --recheck=<card>   a trimmed card re-cut by its recipe: PASS within 1 kg of its map (--check
//                                              runs it on every card that carries a recipe)
//
// THE LS4 IS NOT SIZED (USER 23 Dec): its tail fittings are short at the x8 cap under the elevator case; it stays unsized
// until they are redesigned (the board's row). The kg by part are the probe's split (fittings = a seam 'fitting'; tail;
// wing = wing / strut / interplane / cabane / wire / bracing; else fuselage), measured here on the game's spec.
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname, ROOT = path.join(T, '..');
const C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js'));
const args = process.argv.slice(2), opt = (k, d) => { const a = args.find(x => x.startsWith('--' + k + '=')); return a ? a.split('=').slice(1).join('=') : d; };
const CUT = 'W10 deform-table 23 Dec (b94549179b): tol 1.02, 5 rounds, cap 8';
// the sized cards (the validated set, the LS4 and the Camel, the player builds, the PC-6: a card its map would make unstable carries HELD). BRUTUS-3's
// list (the user's own choice, 25 Dec) archived the touring prototype and made the 4 Dec Beaver F-PGAR and the Pipistrel
// test copies (tools/fixtures/test_copies/, not pickable: out of the cut and the index); it brought the Twin Otter v2, the
// Beaver C-IYUK and the race Jojo, cut here by the final recipe (--trim=4, A0 25 Dec)
const CARDS = ['builds/cub_2026-09-20_corrected.json', 'builds/jodel_2026-09-20_corrected.json', 'builds/cessna172r_2026-11-08.json',
  'builds/candidates/dc3_2026-10.json', 'builds/candidates/stearman_2026-10.json',
  'builds/candidates/tigermoth_2026-10.json',
  'builds/player/chinook_modified_2026-12-04.json', 'builds/player/chinook_stol_2026-12-04.json',
  'builds/player/christen_eagle_2026-12-04.json', 'builds/player/lazair_2026-12-04.json',
  'builds/player/minimax_2026-12-04.json', 'builds/player/pa28_cherokee_2026-12-04.json',
  'builds/player/risen_2026-12-04.json', 'builds/player/spitfire_wip_2026-12-04.json',
  'builds/candidates/camel_2026-10.json',
  'builds/player/twin_otter_v2_2026-12-24.json', 'builds/player/beaver_c-iyuk_2026-12-10.json', 'builds/player/race_jojo_2026-12-24.json',
  'builds/candidates/pc6_drafting_2026-11-11.json'];   // (the Camel back 25 Dec, its OWN commit: the TRIMMED map, --trim=4, A0's yes)
const UNSIZED = {
  // (empty since 25 Dec: STRENGTHENING NEVER MAKES A PLANE UNSTABLE, 66_gen_cert genSizeBalance - a card whose map would take
  //  its worst loading corner below zero is cut and carries HELD, which the index ships too; the PC-6 was the first, held out
  //  by hand the same morning; a hand list held only the untouched card, the rule holds every edit of it)
  // PHYSICS UPDATE (A0 30 Dec, the USER's rule: rows that move a plane away from its maker's figures stay out): two cards
  // fly as drawn until the whole fleet is cut once on the final solver (the real control travel + the fin's wash first)
  'builds/candidates/ls4_2026-11.json': "TV2b's card: gliders-2's rows out of the physics update (WS-870, Game's re-fit)",
  'builds/archaeopteryx_2026-11-10.json': "the Ruppert drive's rows out (its climb and roll past the maker's 2.5 m/s / 50 m; WS-870)",
};   // (the LS4 joined CARDS 25 Dec: USER 23 Dec's condition met - Game's redesigned tail fittings (gliders-size2) in its card, it cuts clean: +3.44 kg, 5 short <= 4 %)
const base = f => path.basename(f, '.json');
const classOf = b => b.seam === 'fitting' ? 'fittings' : b.cls === 'tail' ? 'tail'
  : /^(wing|strut|interplane|cabane|wire|bracing)$/.test(b.cls || '') ? 'wing' : 'fuselage';
const emptyOf = def => { const L = (def.parts && def.parts.ledger) || {}; let e = 0; for (const k in L) if (!L[k].payload) e += L[k].mass; return e; };
function build(spec, map) { C.genSizeMapSet(map); try { return C.buildGen(spec); } finally { C.genSizeMapSet(undefined); } }
function gameSpec(f) { const r = LB.loadBuild(path.join(ROOT, f)); if (!r || !r.spec) throw new Error(f + ': no game spec'); return r.spec; }
// the card's sizing, measured on the game's spec: the frame it fits, the kg by part
function sizingOf(spec, map, under, short) {
  const d0 = build(spec, null), e0 = emptyOf(d0), cls = {};
  d0.beams.forEach(b => { cls[C.genSizeKey(b)] = classOf(b); });
  const miss = Object.keys(map).filter(k => !(k in cls));
  if (miss.length) throw new Error('map keys not on the frame: ' + miss.slice(0, 5).join(' '));
  const kg = {};
  for (const c of ['fittings', 'tail', 'wing', 'fuselage']) {
    const m = {}; for (const k in map) if (cls[k] === c) m[k] = map[k];
    kg[c] = Object.keys(m).length ? +(emptyOf(build(spec, m)) - e0).toFixed(2) : 0;
  }
  const d1 = build(spec, map);
  kg.total = +(emptyOf(d1) - e0).toFixed(2);
  return { v: C.GEN_SIZE_V || 1, of: C.genSizeSig(d0.beams, spec, d0.spec.category), rating: d0.spec.category || 'normal', cut: CUT, user: 'USER 23 Dec', kg, short: short | 0, under, map };
}
function readCard(f) {
  const txt = fs.readFileSync(path.join(ROOT, f), 'utf8'), j = JSON.parse(txt), ind = /\n/.test(txt.trim()) ? 2 : 0;
  const re = s => JSON.stringify(s, null, ind) + (txt.endsWith('\n') ? '\n' : '');
  if (re(j) !== txt) throw new Error(f + ': the file does not round-trip through JSON (hand formatting): not written');
  return { j, re };
}
// the card's text with spec.sizing = Z: re-written through JSON when the file round-trips; a HAND-FORMATTED card (compact,
// 1-space, '0.0') unsized so far gets the one key inserted at the head of its spec, the rest of the file byte for byte
// (W10 deform-fleetcut: the Jodel, the Stearman and the PC-6 refused the re-write); either way read back and compared
function withSizing(f, Z) {
  const txt = fs.readFileSync(path.join(ROOT, f), 'utf8'), j = JSON.parse(txt), ind = /\n/.test(txt.trim()) ? 2 : 0;
  const re = o => JSON.stringify(o, null, ind) + (txt.endsWith('\n') ? '\n' : '');
  let out;
  if (re(j) === txt) { j.spec.sizing = Z; out = re(j); }
  else if (j.spec.sizing) {
    // FIN-KEEL re-cut (25 Dec): a hand-formatted card that carries a sizing already (the Jodel, the Stearman, the PC-6: the
    // one-key insert wrote it as one compact line) gets that line replaced, the rest byte for byte
    const old = JSON.stringify(j.spec.sizing), i = txt.indexOf(old);
    if (i < 0 || txt.indexOf(old, i + 1) >= 0) throw new Error(f + ': hand-formatted and its spec.sizing is not one inline line: not written');
    out = txt.slice(0, i) + JSON.stringify(Z) + txt.slice(i + old.length);
  }
  else {
    const m = txt.match(/"spec":(\s*)\{(\s*)/g);
    if (!m || m.length !== 1 || j.spec.sizing) throw new Error(f + ': hand-formatted and no single unsized "spec" to insert into: not written');
    out = txt.replace(/("spec":\s*\{)(\s*)/, (all, head, ws) => head + ws + '"sizing":' + (ws.includes('\n') ? ' ' : (/: /.test(txt.slice(0, 200)) ? ' ' : '')) + JSON.stringify(Z) + ',' + (ws || (/, /.test(txt.slice(0, 200)) ? ' ' : '')));
  }
  const back = JSON.parse(out);
  if (JSON.stringify(back.spec.sizing) !== JSON.stringify(Z)) throw new Error(f + ': the sizing did not read back: not written');
  const strip = o => { const c = JSON.parse(JSON.stringify(o)); delete c.spec.sizing; return JSON.stringify(c); };
  if (strip(back) !== strip(j)) throw new Error(f + ': the rest of the card moved: not written');
  return out;
}
// THE TRIM (A0 25 Dec, the Camel: the production pass landed on +37.22 kg and the trimmed map +0.12 kg holds every case
// - the pass is path-dependent on a wire-braced frame, a stiffer member draws load off its neighbours). The recipe, so a
// re-cut lands on the same map: the production pass (genSize); then N times: every mapped member its worst case asks
// less of (r < 0.98, the core's genSizeRatios with the slack members) is taken back to r x its factor (at most halved a
// step), a member back at 1 leaves the map, the mirror pairs take the larger, and the production pass grows again FROM
// that map (genSizeSteps start); stop after the pass of a trim that took no member back, or after N (4: deform-trim's run). Deterministic: --recheck re-cuts it
const TRIM_BELOW = 0.98, TRIM_FLOOR = 0.5;
function trimCut(spec, Z0, iters, log) {
  const d0 = build(spec, null), mirK = C.genCertMirrorAll(d0).map(([i, j]) => [C.genSizeKey(d0.beams[i]), C.genSizeKey(d0.beams[j])]);
  let Z = Z0;
  for (let it = 0; it < iters; it++) {
    const map = Object.assign({}, Z.map), d = build(spec, map), world = d.parts && d.parts.floats ? C.makeWorld() : null;
    const R = {}; for (const x of C.genSizeRatios(d, C.genCertify(d, { world }), true)) R[x.key] = x.r;
    let cut = 0;
    for (const k of Object.keys(map)) if (R[k] != null && R[k] < TRIM_BELOW) { map[k] = Math.max(1, map[k] * Math.max(TRIM_FLOOR, R[k])); cut++; }
    for (const k of Object.keys(map)) if (!(map[k] > 1.0001)) delete map[k];
    for (const [a, b] of mirK) { const r = Math.max(map[a] || 1, map[b] || 1); if (r > 1) { map[a] = r; map[b] = r; } }
    log.push('trim ' + it + ': ' + cut + ' members taken back');
    Z = C.genSize(spec, { start: map, balance: false });
    log.push('  the pass from it: ' + Object.keys(Z.map).length + ' members, +' + Z.kg.total + ' kg, short ' + Z.short + ', ' + Z.rounds + ' rounds');
    if (!cut) break;
  }
  return Z;
}
// a trimmed card re-cut by its own recipe (the production pass, then its trims): the same map within 1 kg (A0 25 Dec)
function recheckOf(f) {
  const spec = gameSpec(f), Zc = spec.sizing;
  if (!Zc || !Zc.recipe || !Zc.recipe.trim) return { ok: false, line: 'carries no trim recipe' };
  const log = [], Z0 = C.genSize(JSON.parse(JSON.stringify(spec)), { balance: false }), Zt = trimCut(JSON.parse(JSON.stringify(spec)), Z0, Zc.recipe.trim.n, log);
  const dk = Math.abs(Zt.kg.total - Zc.kg.total), same = JSON.stringify(Zt.map) === JSON.stringify(Zc.map);
  return { ok: dk <= 1, log, line: 're-cut by its recipe: the production pass +' + Z0.kg.total + ' kg, trimmed +' + Zt.kg.total + ' kg vs the card +' + Zc.kg.total + ' (' + (same ? 'the same map' : 'another map') + ', short ' + Zt.short + ')' };
}
if (args.includes('--list')) {
  for (const f of CARDS.concat(Object.keys(UNSIZED))) {
    const S = JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')).spec || {}, Z = S.sizing;
    console.log(base(f).padEnd(40), Z ? 'sized ' + Object.keys(Z.map || {}).length + ' members, +' + (Z.kg && Z.kg.total) + ' kg, ' + (Z.short | 0) + ' short' : (UNSIZED[f] ? 'unsized: ' + UNSIZED[f] : 'NO SIZING'));
  }
  process.exit(0);
}
if (opt('from')) {
  const dir = path.resolve(opt('from'));
  for (const f of CARDS) {
    const b = base(f), mf = path.join(dir, 'map_' + b + '.json'), sf = path.join(dir, 'sz_' + b + '.jsonl');
    const map = JSON.parse(fs.readFileSync(mf, 'utf8'));
    let under = [], short = 0;
    if (fs.existsSync(sf)) {
      const rec = JSON.parse(fs.readFileSync(sf, 'utf8').trim().split('\n').pop());
      short = rec.stillUnder | 0;
      const last = rec.rounds && rec.rounds[rec.rounds.length - 1], seen = new Set();
      for (const r of (rec.atCap || []).concat(last && last.worst || [])) { const k = r.join('|'); if (!seen.has(k)) { seen.add(k); under.push(r); } }
    }
    const spec = gameSpec(f), Z = sizingOf(spec, map, under, short), { j, re } = readCard(f);
    j.spec.sizing = Z;
    fs.writeFileSync(path.join(ROOT, f), re(j));
    console.log('sized', b.padEnd(40), Object.keys(map).length + ' members, +' + Z.kg.total + ' kg', JSON.stringify(Z.kg), short + ' short, of ' + Z.of);
  }
  process.exit(0);
}
// GEN_SIZE_V 4 (A0 25 Dec, GATE AUDIOENG section 8): the design key became the certificate's own (66_gen_cert genSizeSpecKey:
// certStrip less '_' keys and engines[].sound). No load moved, so no card is cut again: each card's v3 stamp is proven on
// this very spec and frame with the v3 key as it shipped (4117ae1b5b, frozen here: the short strip list and the version
// 3 prefix), and only then is 'of' re-signed. Anything else in spec.sizing stays byte for byte, read back and compared
const SIZE_V3_COSMETIC = ['paint', 'finish', 'meta', 'v'], SIZE_V3_CONDITION = ['aging'];
function sizeKeyV3(spec) {
  const c = JSON.parse(JSON.stringify(spec));
  delete c.sizing;
  for (const k of Object.keys(c)) if (k.charAt(0) === '_') delete c[k];
  for (const k of SIZE_V3_COSMETIC.concat(SIZE_V3_CONDITION)) delete c[k];
  if (c.cage && typeof c.cage === 'object') for (const k of Object.keys(c.cage)) if (C.CERT_STATE_ROWS.test(k)) delete c.cage[k];
  return C.certCanon(c);
}
function sizeSigV3(beams, spec, cat) {
  let h = 0x811c9dc5;
  const mix = s => { for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; };
  mix('size3:' + beams.length + ':' + (cat || 'normal') + ':' + sizeKeyV3(spec));
  mix(':cert' + C.GEN_CERT_V + JSON.stringify(C.GEN_CERT) + ':phys' + C.PHYSICS_V);
  for (const b of beams) mix('|' + b.a + ',' + b.b + ',' + (b.cls || '') + ',' + (b.mat || '') + ',' + (b.seam || ''));
  return h.toString(16);
}
// GEN_SIZE_V 5 (A0 25 Dec, DMGCERT / TOUR / STOL: one stamp for every way the same aeroplane is written down - the key
// read on what the builder reads, 66_gen_cert genSizeCanon). No load moved again: each card's v4 stamp is proven on this
// spec and frame with the v4 key as it shipped (62e82484c1, frozen here: certStrip of the spec as handed in, less sizing,
// cooling, the top '_' keys and engines[].sound), and only then re-signed
function sizeKeyV4(spec) {
  const c = C.certStrip(spec);
  delete c.sizing; delete c.cooling;
  for (const k of Object.keys(c)) if (k.charAt(0) === '_') delete c[k];
  if (Array.isArray(c.engines)) for (const e of c.engines) if (e && typeof e === 'object') delete e.sound;
  return C.certCanon(c);
}
function sizeSigV4(beams, spec, cat) {
  let h = 0x811c9dc5;
  const mix = s => { for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; };
  mix('size4:' + beams.length + ':' + (cat || 'normal') + ':' + sizeKeyV4(spec));
  mix(':cert' + C.GEN_CERT_V + JSON.stringify(C.GEN_CERT) + ':phys' + C.PHYSICS_V);
  for (const b of beams) mix('|' + b.a + ',' + b.b + ',' + (b.cls || '') + ',' + (b.mat || '') + ',' + (b.seam || ''));
  return h.toString(16);
}
// GEN_SIZE_V 6 (A0 25 Dec, Planes' W&B sweep): the player's loading out of the key (66_gen_cert genSizeLoadOut). No load
// moved: each card's v5 stamp is proven on this spec and frame with the v5 key as it shipped (437c381bcc, frozen here: the
// canon - the loading list, the 'auto' pitch read back, the resolve, the gear's inputs - then certStrip, less sizing,
// cooling, the engines' sound, the propeller's write-backs, tidied), and only then re-signed
const SIZE_V5_LOADING = ['fuel', 'cargo', 'systems', 'pod', 'sizing', 'cooling', 'paint', 'finish', 'meta', 'aging'];
const SIZE_V5_WRITEBACK = ['Vtop', 'Vd', 'etaD', 'V1', 'cs', 'maker', 'Pcap', 'pitchAuto', 'pitchAutoV'];
function sizeKeyV5(spec) {
  const c0 = JSON.parse(JSON.stringify(spec));
  for (const k of SIZE_V5_LOADING) delete c0[k];
  if (c0.prop && typeof c0.prop === 'object' && (c0.prop.autoPitch === true || (c0.prop.pitchAuto != null && c0.prop.pitch === c0.prop.pitchAuto))) c0.prop.pitch = 'auto';
  const S = C.resolveSpec(c0).spec, F = S._frame && typeof S._frame === 'object' ? S._frame.gearIn : null;
  if (F && typeof F === 'object' && S.gear) for (const q of ['x', 'track', 'twX', 'twY']) if (q in F) S.gear[q] = F[q];
  const c = C.certStrip(S); delete c.sizing; delete c.cooling;
  if (Array.isArray(c.engines)) for (const e of c.engines) if (e && typeof e === 'object') delete e.sound;
  if (c.prop && typeof c.prop === 'object') for (const k of SIZE_V5_WRITEBACK) delete c.prop[k];
  return C.certCanon(C.genSizeTidy(c));
}
function sizeSigV5(beams, spec, cat) {
  let h = 0x811c9dc5;
  const mix = s => { for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; };
  mix('size5:' + beams.length + ':' + (cat || 'normal') + ':' + sizeKeyV5(spec));
  mix(':cert' + C.GEN_CERT_V + JSON.stringify(C.GEN_CERT) + ':phys' + C.PHYSICS_V);
  for (const b of beams) mix('|' + b.a + ',' + b.b + ',' + (b.cls || '') + ',' + (b.mat || '') + ',' + (b.seam || ''));
  return h.toString(16);
}
if (args.includes('--resign')) {
  let bad = 0, n = 0;
  for (const f of CARDS) {
    try {
      const raw = JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')).spec || {}, Z = raw.sizing;
      if (!Z) { console.log('no map   ', base(f)); continue; }
      const spec = gameSpec(f), d0 = build(spec, null), sig = C.genSizeSig(d0.beams, spec, d0.spec.category);
      if (Z.of === sig && Z.v === C.GEN_SIZE_V) { console.log('matches  ', base(f).padEnd(40), Z.of); continue; }
      if (Z.v !== C.GEN_SIZE_V) { bad++; console.log('REFUSED  ', base(f).padEnd(40), 'v' + Z.v + ': an old version is --restamp\'s (it proves the old key)'); continue; }
      if (Z.held && !Z.map) {   // (a held answer: re-judged on the new frame - the pass's own balance, no map to prove)
        bad++; console.log('REFUSED  ', base(f).padEnd(40), 'HELD on ' + Z.of + ', the build is ' + sig + ': cut it again (--cut), the balance is re-judged'); continue; }
      const keys = new Set(d0.beams.map(b => C.genSizeKey(b))), miss = Object.keys(Z.map).filter(k => !keys.has(k));
      if (miss.length) { bad++; console.log('REFUSED  ', base(f).padEnd(40), miss.length + ' mapped members are not on the new frame (' + miss.slice(0, 4).join(' ') + '): cut it again'); continue; }
      const d1 = build(spec, Z.map), world = d1.parts && d1.parts.floats ? C.makeWorld() : null;
      const over = C.genSizeRatios(d1, C.genCertify(d1, { world })).filter(x => x.r > ((Z.pass && Z.pass.tol) || 1.02));
      if (over.length > (Z.short | 0)) { bad++; console.log('REFUSED  ', base(f).padEnd(40), 'the map no longer holds: ' + over.length + ' short on the new frame vs ' + (Z.short | 0) + ' on the card: cut it again'); continue; }
      const kg = +(emptyOf(d1) - emptyOf(d0)).toFixed(2), old = Z.of;
      const Z2 = Object.assign({}, Z, { of: sig, kg: Object.assign({}, Z.kg, { total: kg }), resigned: (Z.resigned || []).concat([{ from: old, at: new Date().toISOString().slice(0, 10), short: over.length }]) });
      fs.writeFileSync(path.join(ROOT, f), withSizing(f, Z2)); n++;
      console.log('re-signed', base(f).padEnd(40), old + ' -> ' + sig + ', ' + Object.keys(Z.map).length + ' members all present, ' + over.length + ' short (card ' + (Z.short | 0) + '), +' + kg + ' kg (card +' + Z.kg.total + ')');
    } catch (e) { bad++; console.log('ERR      ', base(f).padEnd(40), e.message.slice(0, 160)); }
  }
  console.log('RESIGN ' + n + ' re-signed, ' + bad + ' refused' + (n ? ' - now: node tools/size_cards.js --index' : ''));
  process.exit(bad ? 1 : 0);
}
if (args.includes('--restamp')) {
  let bad = 0;
  const refuse = (f, why) => { bad++; console.log('REFUSED', base(f).padEnd(40), why); };
  for (const f of CARDS) {
    try {
      const txt = fs.readFileSync(path.join(ROOT, f), 'utf8'), j = JSON.parse(txt), Z = j.spec && j.spec.sizing;
      if (!Z || !Z.map) { refuse(f, 'no spec.sizing'); continue; }
      if (Z.v === C.GEN_SIZE_V) { console.log('already', base(f).padEnd(40), 'v' + Z.v + ' of ' + Z.of); continue; }
      if (Z.v !== 3 && Z.v !== 4 && Z.v !== 5) { refuse(f, 'v' + Z.v + ': only a v3, v4 or v5 stamp is re-signed'); continue; }
      const spec = gameSpec(f), d0 = build(spec, null), cat = d0.spec.category;
      const vOld = (Z.v === 3 ? sizeSigV3 : Z.v === 4 ? sizeSigV4 : sizeSigV5)(d0.beams, spec, cat);
      if (vOld !== Z.of) { refuse(f, 'the v' + Z.v + ' stamp ' + Z.of + ' is not this design (v' + Z.v + ' key ' + vOld + '): cut it again'); continue; }
      const Z4 = Object.assign({}, Z, { v: C.GEN_SIZE_V, of: C.genSizeSig(d0.beams, spec, cat) });
      Z4.restamp = 'v' + Z.v + ' ' + Z.of + ' proven on this design, re-signed v' + C.GEN_SIZE_V + ' (A0 25 Dec: ' +
        (C.GEN_SIZE_V >= 6 ? 'the player\'s loading out of the key' : C.GEN_SIZE_V >= 5 ? 'the key read on what the builder reads' : 'the certificate\'s design key') + '; no re-cut)';
      const inline = JSON.stringify(Z);
      let out;
      if (txt.split(inline).length === 2) out = txt.replace(inline, () => JSON.stringify(Z4));   // (a hand-formatted card: the one key, in place)
      else { const ind = /\n/.test(txt.trim()) ? 2 : 0, re = o => JSON.stringify(o, null, ind) + (txt.endsWith('\n') ? '\n' : '');
        if (re(j) !== txt) { refuse(f, 'neither the inline sizing nor a JSON round trip'); continue; }
        j.spec.sizing = Z4; out = re(j); }
      const back = JSON.parse(out), B = back.spec.sizing;
      const rest = o => { const c = JSON.parse(JSON.stringify(o)); delete c.spec.sizing; return JSON.stringify(c); };
      const same = k => JSON.stringify(B[k]) === JSON.stringify(Z[k]);
      if (rest(back) !== rest(j)) { refuse(f, 'the rest of the card moved'); continue; }
      const moved = Object.keys(Z).filter(k => k !== 'v' && k !== 'of' && k !== 'restamp' && !same(k));   // (restamp: the note of the re-signing, rewritten)
      if (moved.length || B.v !== C.GEN_SIZE_V || B.of !== Z4.of) { refuse(f, 'did not read back (' + moved.join(',') + ')'); continue; }
      fs.writeFileSync(path.join(ROOT, f), out);
      console.log('restamped', base(f).padEnd(40), 'v' + Z.v + ' ' + Z.of + ' -> v' + C.GEN_SIZE_V + ' ' + Z4.of + ', ' + Object.keys(Z.map).length + ' members byte for byte');
    } catch (e) { refuse(f, 'ERR ' + e.message.slice(0, 160)); }
  }
  process.exit(bad ? 1 : 0);
}
if (opt('into')) {
  const dir = path.resolve(opt('into'));
  let bad = 0;
  for (const f of CARDS) {
    const b = base(f), zf = path.join(dir, 'sizing_' + b + '.json');
    if (!fs.existsSync(zf)) { bad++; console.log('MISSING', b, zf); continue; }
    const Z = JSON.parse(fs.readFileSync(zf, 'utf8')), spec = gameSpec(f), d0 = build(spec, null);
    const sig = C.genSizeSig(d0.beams, spec, d0.spec.category);
    if (Z.v !== C.GEN_SIZE_V || Z.of !== sig) { bad++; console.log('REFUSED', b, 'cut on', Z.v + '/' + Z.of, 'the card is', C.GEN_SIZE_V + '/' + sig); continue; }
    fs.writeFileSync(path.join(ROOT, f), withSizing(f, Z));
    console.log(Z.held ? 'HELD ' : 'sized', b.padEnd(40), (Z.map ? Object.keys(Z.map).length : 0) + ' members, +' + Z.kg.total + ' kg', JSON.stringify(Z.kg), (Z.short | 0) + ' short, of ' + Z.of);
  }
  process.exit(bad ? 1 : 0);
}
// SIZE-BG (A0 25 Dec): the shipped maps by signature, for the page (app.js sizeIndex): an untouched shipped or listed plane
// a player saved before its card was sized takes its map at once, no job
const INDEX = path.join(ROOT, 'src', 'core', 'sizing_index.json');
function indexOf() {
  const maps = {};
  for (const f of CARDS) { const Z = (JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')).spec || {}).sizing; if (Z && Z.of) maps[Z.of] = Z; }
  return JSON.stringify({ what: 'tools/size_cards.js --index: every sized card\'s spec.sizing by its signature (66_gen_cert genSizeSig); app.js sizeIndex', v: C.GEN_SIZE_V, maps }) + '\n';
}
if (args.includes('--index')) { fs.writeFileSync(INDEX, indexOf()); console.log('wrote', path.relative(ROOT, INDEX)); process.exit(0); }
if (args.includes('--check')) {
  let bad = 0;
  const fail = (f, why) => { bad++; console.log('FAIL', base(f).padEnd(40), why); };
  for (const f of CARDS) {
    try {
      const raw = JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')).spec || {}, Z = raw.sizing;
      if (Z && Z.held && !Z.map) {   // (A0 25 Dec: its map would make it unstable - the build must read HELD and fly as drawn)
        const P = C.buildGen(gameSpec(f)).parts.sizing;
        if (!P || !P.held) { fail(f, 'HELD on the card, but the build does not read it (' + (P ? JSON.stringify(P).slice(0, 80) : 'none') + ')'); continue; }
        console.log('PASS', base(f).padEnd(40), 'HELD: strengthening would make it unstable (' + Z.held.at + ': ' + Z.held.smDrawn + ' -> ' + Z.held.smSized + '), flies as drawn'); continue; }
      if (!Z || !Z.map) { fail(f, 'no spec.sizing (tools/size_cards.js --from)'); continue; }
      const spec = gameSpec(f);
      if (!spec.sizing || spec.sizing.of !== Z.of) { fail(f, 'the game\'s load path drops or changes spec.sizing'); continue; }
      const d1 = C.buildGen(spec), P = d1.parts.sizing;
      if (!P || !P.applied) { fail(f, P && P.stale ? 'STALE: the frame changed since the cut (of ' + Z.of + ', now ' + P.sig + '): cut it again (tools/_size_probe.js --mapdir, then --from)' : 'not applied'); continue; }
      const d0 = build(spec, null), dkg = emptyOf(d1) - emptyOf(d0);
      if (Math.abs(dkg - Z.kg.total) > 0.01) { fail(f, 'kg: the card says +' + Z.kg.total + ', the build adds +' + dkg.toFixed(2)); continue; }
      const hit = d1.beams.filter(b => Z.map[C.genSizeKey(b)] > 1).length;
      if (hit < Object.keys(Z.map).length) { fail(f, 'only ' + hit + ' of ' + Object.keys(Z.map).length + ' mapped members found'); continue; }
      if (Z.recipe && Z.recipe.trim) { const q = recheckOf(f); if (!q.ok) { fail(f, 'TRIM ' + q.line); continue; } console.log('     ', base(f).padEnd(40), q.line); }
      console.log('PASS', base(f).padEnd(40), hit + ' members, +' + dkg.toFixed(2) + ' kg, ' + (Z.short | 0) + ' short');
    } catch (e) { fail(f, 'ERR ' + e.message.slice(0, 160)); }
  }
  for (const f in UNSIZED) {
    const raw = JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')).spec || {};
    if (raw.sizing) fail(f, 'carries a sizing: ' + UNSIZED[f]); else console.log('PASS', base(f).padEnd(40), 'unsized (' + UNSIZED[f] + ')');
  }
  { let now = null; try { now = fs.readFileSync(INDEX, 'utf8'); } catch (e) {}
    if (now !== indexOf()) { bad++; console.log('FAIL', 'src/core/sizing_index.json'.padEnd(40), now == null ? 'missing' : 'not the cards\' maps: tools/size_cards.js --index'); }
    else console.log('PASS', 'src/core/sizing_index.json'.padEnd(40), 'the cards\' maps by signature'); }
  console.log(bad ? 'SIZING FAIL ' + bad : 'SIZING PASS ' + (CARDS.length + Object.keys(UNSIZED).length));
  console.log(bad ? 'GATE SIZING: FAIL (' + bad + ')' : 'GATE SIZING: PASS');   // (run_gates reads only a bare ^GATE SIZING: PASS$ - the count above was all it printed, so the battery read FAIL)
  process.exit(bad ? 1 : 0);
}
if (opt('cut')) {
  const f = opt('cut'), out = opt('out');
  if (!out) { console.log('--cut needs --out=<file.json>'); process.exit(2); }
  for (const a of args.filter(x => x.startsWith('--rule='))) { const [k, v] = a.slice(7).split('='); C.GEN_RULES[k] = +v; console.log('RULE', k, '=', +v); }
  const spec = gameSpec(f), t0 = Date.now();
  const o = { balance: false }; for (const k of ['rounds', 'cap', 'capfit', 'tol']) if (opt(k)) o[k] = +opt(k);
  const g = C.genSizeSteps(JSON.parse(JSON.stringify(spec)), o);
  let r = g.next();
  while (!r.done) { if (r.value && r.value.round != null) console.log('round', r.value.round + '/' + r.value.of, 'under', r.value.under, ((Date.now() - t0) / 1000).toFixed(0) + ' s'); r = g.next(); }
  let Z = Object.assign(r.value, { cut: 'size_cards --cut ' + new Date().toISOString().slice(0, 10) + (args.filter(x => x.startsWith('--rule=')).map(x => ' ' + x.slice(2)).join('')), user: 'USER 23 Dec' });
  if (opt('trim')) {   // (the trim's recipe rides on the card: --recheck re-cuts it)
    const n = +opt('trim'), log = [], Zt = trimCut(JSON.parse(JSON.stringify(spec)), Z, n, log);
    for (const l of log) console.log(l);
    Z = Object.assign(Zt, { cut: Z.cut + ' --trim=' + n, user: Z.user, recipe: { start: 'the production pass (genSize)', trim: { n, below: TRIM_BELOW, floor: TRIM_FLOOR }, then: 'the production pass from the trimmed map (genSizeSteps start)', from: Z.kg.total, log } });
  }
  // STRENGTHENING NEVER MAKES A PLANE UNSTABLE (A0 25 Dec, 66_gen_cert genSizeBalance): the final map judged once - a map that
  // takes the worst loading corner from >= 0 to < 0 is not written; the card carries HELD (its reason, the kg it would cost)
  { const B = C.genSizeBalance(JSON.parse(JSON.stringify(spec)), Z.map);
    console.log('BALANCE', base(f), 'worst corner as drawn ' + B.smDrawn + ', with the map ' + B.smSized + ' (' + B.at + ')' + (B.ok ? ': ok' : ': HELD - the map would make it unstable'));
    if (!B.ok) { Z.held = { why: 'balance', at: B.at, smDrawn: B.smDrawn, smSized: B.smSized }; Z.wouldMembers = Object.keys(Z.map).length; delete Z.map; } }
  // the empty CG: every node's mass, the payload's ledger rows taken off where the ledger says (else the node masses as built)
  const cg = d => { let m = 0, x = 0, z = 0; for (const n of d.nodes) { m += n.m; x += n.m * n.p[0]; z += n.m * n.p[1]; } return { m: +m.toFixed(2), x: +(x / m).toFixed(4), z: +(z / m).toFixed(4) }; };
  const d0 = build(spec, null), d1 = build(spec, Z.map || null);
  const rep = { card: f, of: Z.of, rating: Z.rating, held: Z.held || null, members: Z.map ? Object.keys(Z.map).length : 0, short: Z.short, under: Z.under, rounds: Z.rounds, kg: Z.kg,
    empty: [+emptyOf(d0).toFixed(2), +emptyOf(d1).toFixed(2)], nodeMassCG: { before: cg(d0), after: cg(d1) }, s: (Date.now() - t0) / 1000 };
  fs.writeFileSync(out, JSON.stringify(Z));
  fs.writeFileSync(out.replace(/\.json$/, '') + '.report.json', JSON.stringify(rep, null, 1));
  console.log(JSON.stringify(rep, null, 1));
  process.exit(0);
}
if (opt('recheck')) {   // a trimmed card re-cut by its own recipe: the same map within 1 kg (A0 25 Dec)
  const f = opt('recheck'), q = recheckOf(f);
  for (const l of q.log || []) console.log(l);
  console.log((q.ok ? 'RECHECK PASS ' : 'RECHECK FAIL ') + base(f) + ': ' + q.line);
  process.exit(q.ok ? 0 : 1);
}
console.log('usage: node tools/size_cards.js --from=<dir> | --into=<dir> | --check | --list | --cut=<card> --out=<f>');
process.exit(2);
