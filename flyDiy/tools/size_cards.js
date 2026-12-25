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
//   node tools/size_cards.js --cut=<card> --out=<file.json> [--rule=k=v ...] [--rounds=5] [--cap=8] [--capfit=N]
//                                              ONE card cut by the core's own pass (66_gen_cert genSize) on the game's
//                                              spec, written as its spec.sizing (with 'of', the frame + rating it fits)
//                                              and a report: empty kg and the empty CG (x, z) before/after, kg by class.
//                                              --rule sets C.GEN_RULES[k] (e.g. tailRootFrame=1) for the cut AND
//                                              the signature, so fly it with the same rule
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
// the 20 sized cards (the 10 validated without the LS4, and the 11 player builds)
const CARDS = ['builds/cub_2026-09-20_corrected.json', 'builds/jodel_2026-09-20_corrected.json', 'builds/cessna172r_2026-11-08.json',
  'builds/candidates/dc3_2026-10.json', 'builds/candidates/stearman_2026-10.json', 'builds/candidates/camel_2026-10.json',
  'builds/candidates/tigermoth_2026-10.json', 'builds/archaeopteryx_2026-11-10.json', 'builds/candidates/pc6_drafting_2026-11-11.json',
  'builds/player/beaver_2026-12-04.json', 'builds/player/chinook_modified_2026-12-04.json', 'builds/player/chinook_stol_2026-12-04.json',
  'builds/player/christen_eagle_2026-12-04.json', 'builds/player/garage_touring_prototype_2026-12-04.json', 'builds/player/lazair_2026-12-04.json',
  'builds/player/minimax_2026-12-04.json', 'builds/player/pa28_cherokee_2026-12-04.json', 'builds/player/pipistrel_starter_2026-12-04.json',
  'builds/player/risen_2026-12-04.json', 'builds/player/spitfire_wip_2026-12-04.json', 'builds/candidates/ls4_2026-11.json'];
const UNSIZED = {};   // (the LS4 joined CARDS 25 Dec: USER 23 Dec's condition met - Game's redesigned tail fittings (gliders-size2) in its card, it cuts clean: +3.44 kg, 5 short <= 4 %)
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
    console.log('sized', b.padEnd(40), Object.keys(Z.map).length + ' members, +' + Z.kg.total + ' kg', JSON.stringify(Z.kg), (Z.short | 0) + ' short, of ' + Z.of);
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
      if (!Z || !Z.map) { fail(f, 'no spec.sizing (tools/size_cards.js --from)'); continue; }
      const spec = gameSpec(f);
      if (!spec.sizing || spec.sizing.of !== Z.of) { fail(f, 'the game\'s load path drops or changes spec.sizing'); continue; }
      const d1 = C.buildGen(spec), P = d1.parts.sizing;
      if (!P || !P.applied) { fail(f, P && P.stale ? 'STALE: the frame changed since the cut (of ' + Z.of + ', now ' + P.sig + '): cut it again (tools/_size_probe.js --mapdir, then --from)' : 'not applied'); continue; }
      const d0 = build(spec, null), dkg = emptyOf(d1) - emptyOf(d0);
      if (Math.abs(dkg - Z.kg.total) > 0.01) { fail(f, 'kg: the card says +' + Z.kg.total + ', the build adds +' + dkg.toFixed(2)); continue; }
      const hit = d1.beams.filter(b => Z.map[C.genSizeKey(b)] > 1).length;
      if (hit < Object.keys(Z.map).length) { fail(f, 'only ' + hit + ' of ' + Object.keys(Z.map).length + ' mapped members found'); continue; }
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
  process.exit(bad ? 1 : 0);
}
if (opt('cut')) {
  const f = opt('cut'), out = opt('out');
  if (!out) { console.log('--cut needs --out=<file.json>'); process.exit(2); }
  for (const a of args.filter(x => x.startsWith('--rule='))) { const [k, v] = a.slice(7).split('='); C.GEN_RULES[k] = +v; console.log('RULE', k, '=', +v); }
  const spec = gameSpec(f), t0 = Date.now();
  const o = {}; for (const k of ['rounds', 'cap', 'capfit', 'tol']) if (opt(k)) o[k] = +opt(k);
  const g = C.genSizeSteps(JSON.parse(JSON.stringify(spec)), o);
  let r = g.next();
  while (!r.done) { if (r.value && r.value.round != null) console.log('round', r.value.round + '/' + r.value.of, 'under', r.value.under, ((Date.now() - t0) / 1000).toFixed(0) + ' s'); r = g.next(); }
  const Z = Object.assign(r.value, { cut: 'size_cards --cut ' + new Date().toISOString().slice(0, 10) + (args.filter(x => x.startsWith('--rule=')).map(x => ' ' + x.slice(2)).join('')), user: 'USER 23 Dec' });
  // the empty CG: every node's mass, the payload's ledger rows taken off where the ledger says (else the node masses as built)
  const cg = d => { let m = 0, x = 0, z = 0; for (const n of d.nodes) { m += n.m; x += n.m * n.p[0]; z += n.m * n.p[1]; } return { m: +m.toFixed(2), x: +(x / m).toFixed(4), z: +(z / m).toFixed(4) }; };
  const d0 = build(spec, null), d1 = build(spec, Z.map);
  const rep = { card: f, of: Z.of, rating: Z.rating, members: Object.keys(Z.map).length, short: Z.short, under: Z.under, rounds: Z.rounds, kg: Z.kg,
    empty: [+emptyOf(d0).toFixed(2), +emptyOf(d1).toFixed(2)], nodeMassCG: { before: cg(d0), after: cg(d1) }, s: (Date.now() - t0) / 1000 };
  fs.writeFileSync(out, JSON.stringify(Z));
  fs.writeFileSync(out.replace(/\.json$/, '') + '.report.json', JSON.stringify(rep, null, 1));
  console.log(JSON.stringify(rep, null, 1));
  process.exit(0);
}
console.log('usage: node tools/size_cards.js --from=<dir> | --into=<dir> | --check | --list | --cut=<card> --out=<f>');
process.exit(2);
