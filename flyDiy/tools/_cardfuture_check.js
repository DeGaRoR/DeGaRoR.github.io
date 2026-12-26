#!/usr/bin/env node
// GATE CARDFUTURE - A FILE FROM A NEWER GAME, OR NAMING A PART THIS ONE LACKS, IS NEVER CHANGED SILENTLY (CARD CONTRACT C5,
// A0 22 Dec; flydiy-notes/plans/CARD-CONTRACT-2026-12-22.md). Wingsmith Lab (free, online, updated often) and Wingsmith
// (paid, packaged) read each other's files: the Lab will be AHEAD. Before it, a file of format 11 passed every migrator
// as "current", and an engine, material, shape or gear the game lacked fell back to the Cub's engine / tube-and-fabric /
// straight / taildragger without a word - and the first Save wrote the substitute over the player's design.
//
// THE CHECKS, through the garage's own import door (tools/_card_shelf.js boots garage.js):
//   1. a file of format GEN_SPEC_V+1 opens (never refused for its version), the banner says it was made with a newer game
//      and names both formats; Save ASKS first; refused, nothing is written; agreed, it is written and a second Save
//      does not ask again;
//   2. an unknown engine, fuselage material, fuselage shape, covering, gear, wing material, fin and tailplane material:
//      each opens, the banner names the part as the file wrote it AND what stands in its place; Save asks;
//   3. every substitute the banner names is the one the game really uses (clampSpec's answer): what is said is what is
//      shown;
//   4. a file of this game's own parts and format opens with NO banner and Save asks nothing (no false alarm: every
//      list plane, the corpus' current-format files);
//   5. the banner leaves with its plane: the next import of a clean file clears it, and its text is text (a part named
//      "<img src=x onerror=...>" lands as letters, never as markup);
//   6. WHAT IT DOES NOT UNDERSTAND IS KEPT (C5b, WS-464 25 Dec): a file of format GEN_SPEC_V+1 with an unknown key beside the
//      spec, an unknown section, an unknown wing key and an unknown cage row, saved here and exported (to share, and as a
//      backup), still says GEN_SPEC_V+1 and holds every one of them; a part or a row the garage's drawing replaced rides in
//      `kept`, survives another trip through this game, and is put back by the game that knows it - unless the player has
//      chosen another part since; the banner names the game and the build that wrote the file.
//
//   node tools/_cardfuture_check.js [--selftest]  -> "GATE CARDFUTURE: PASS|FAIL"
//   --selftest: the door booted WITHOUT the card contract (the door as it was) must fail checks 1 and 2, and a writer that keeps
//   nothing (cardKeep answering null) must fail 6.
'use strict';
const fs = require('fs'), path = require('path');
const C = require('./flight_core.js');
const { shelf } = require('./_card_shelf.js');
const SELF = process.argv.includes('--selftest');
const CUB = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'builds', 'cub_2026-09-20_corrected.json'), 'utf8'));
let fails = 0;
const ok = (c, label) => { console.log((c ? '  ok     ' : '  FAIL   ') + label); if (!c) fails++; return !!c; };
const clone = o => JSON.parse(JSON.stringify(o));
const env = (mut, name) => { const o = clone(CUB); o.name = name || 'Visitor'; mut(o); return JSON.stringify(o); };

// one import + the saves; returns what the player met
function meet(text, noCard, answer) {
  const S = shelf({ noCard, confirm: () => answer });
  const r = S.importText(text, 'visitor.json');
  const note = S.note();
  const s1 = S.save();
  const wrote1 = S.slots().length > 0;   // (the shelf starts with no saved plane)
  let s2 = null;
  if (answer) s2 = S.save();
  return { alerts: r.alerts, note, asked: s1.confirms, wrote: wrote1, askedAgain: s2 ? s2.confirms : [], S };
}

function checks(noCard) {
  const red = [];
  // 1. the newer format
  const V = C.GEN_SPEC_V + 1;
  {
    const t = env(o => { o.v = V; o.spec.v = V; });
    const no = meet(t, noCard, false), yes = meet(t, noCard, true);
    const said = no.note && no.note.join(' ');
    if (no.alerts.length) red.push('a format ' + V + ' file was refused: ' + no.alerts[0]);
    if (!said || !/newer/.test(said) || said.indexOf(String(V)) < 0 || said.indexOf(String(C.GEN_SPEC_V)) < 0) red.push('format ' + V + ': the banner does not say "newer" with both formats (' + (said || 'no banner') + ')');
    if (!no.asked.length) red.push('format ' + V + ': Save did not ask');
    if (no.asked.length && no.wrote) red.push('format ' + V + ': the ask was refused and the slot was written anyway');
    if (!yes.wrote) red.push('format ' + V + ': agreed, and nothing was written');
    if (yes.askedAgain.length) red.push('format ' + V + ': a second Save asked again');
  }
  // 2-3. unknown parts
  const PARTS = [
    ['engine', o => { o.spec.engines[0].type = 'rotax_9000_turbo'; }, 'rotax_9000_turbo'],
    ['fuselage material', o => { o.spec.fuselage.material = 'unobtainium'; }, 'unobtainium'],
    ['fuselage shape', o => { o.spec.fuselage.shape = 'zeppelin'; }, 'zeppelin'],
    ['covering', o => { o.spec.fuselage.covering = 'chainmail'; }, 'chainmail'],
    ['gear', o => { o.spec.gear = Object.assign(o.spec.gear || {}, { type: 'hovercraft' }); }, 'hovercraft'],
    ['wing material', o => { o.spec.wings[0].material = 'graphene'; }, 'graphene'],
    ['fin material', o => { o.spec.tail = Object.assign(o.spec.tail || {}, { finMaterial: 'graphene' }); }, 'graphene'],
    ['tailplane material', o => { o.spec.tail = Object.assign(o.spec.tail || {}, { stabMaterial: 'graphene' }); }, 'graphene'],
  ];
  for (const [what, mut, word] of PARTS) {
    const t = env(mut);
    const m = meet(t, noCard, false);
    const said = m.note ? m.note.join(' ') : '';
    if (m.alerts.length) { red.push(what + ': refused (' + m.alerts[0] + ')'); continue; }
    if (said.indexOf(word) < 0) { red.push(what + ': the banner does not name \u201c' + word + '\u201d (' + (said || 'no banner') + ')'); continue; }
    if (!m.asked.length) red.push(what + ': Save did not ask');
    // 3. what is said is what is shown
    if (!noCard) {
      const R = C.cardRead(t, { source: 'gate' });
      const u = R.report.unknown.find(x => x.got === word);
      const shown = C.clampSpec(C.genNormaliseSpec(clone(R.card.spec)));
      const real = u && u.path.split(/[.[\]]+/).filter(Boolean).reduce((h, k) => (h == null ? h : h[k]), shown);
      const named = u && u.shown;
      const eng = k => (C.POWERPLANTS && C.POWERPLANTS[k] && (C.POWERPLANTS[k].label || C.POWERPLANTS[k].name)) || k;
      if (!u) red.push(what + ': the report has no entry for it');
      else if (real != null ? (named !== real && named !== eng(real)) : !/own/.test(named)) red.push(what + ': the banner says "' + named + '", the game shows ' + real);
    }
  }
  return red;
}

console.log('GATE CARDFUTURE - format ' + C.GEN_SPEC_V + ' reading a format ' + (C.GEN_SPEC_V + 1) + ' file and 8 unknown parts');
const red = checks(false);
ok(red.filter(x => /format/.test(x)).length === 0, 'a file of format ' + (C.GEN_SPEC_V + 1) + ' opens with a banner naming both formats; Save asks; no = nothing written; yes = written, asked once' + (red.filter(x => /format/.test(x)).length ? ': ' + red.filter(x => /format/.test(x)).join('; ') : ''));
const pr = red.filter(x => !/format/.test(x));
ok(pr.length === 0, 'an unknown engine / material / shape / covering / gear / wing, fin, tailplane material: each opens, named with its stand-in (the game\u2019s real one), and Save asks' + (pr.length ? ': ' + pr.join('; ') : ''));
// 4. no false alarm: every list plane and the corpus' current-format files
{
  const DIR = path.join(__dirname, 'fixtures', 'card_corpus');
  const man = JSON.parse(fs.readFileSync(path.join(DIR, 'manifest.json'), 'utf8'));
  const loud = [];
  let n = 0;
  for (const e of man.files) {
    if (e.stated !== C.GEN_SPEC_V) continue;
    const R = C.cardRead(fs.readFileSync(path.join(DIR, e.file), 'utf8'), { source: 'gate' });
    n++;
    if (!R.ok || C.cardNeedsNote(R.report)) loud.push(e.file + ': ' + (R.ok ? C.cardNote(R.report).join(' ').slice(0, 120) : R.report.refused));
  }
  // and one through the door: the Cub, no banner, no ask
  const m = meet(JSON.stringify(CUB), false, false);
  if (m.note) loud.push('the Cub through the door: a banner (' + m.note.join(' ') + ')');
  if (m.asked.length) loud.push('the Cub through the door: Save asked');
  if (!m.wrote) loud.push('the Cub through the door: Save wrote nothing');
  ok(loud.length === 0, 'NO FALSE ALARM: ' + n + ' current-format files of the corpus raise no banner; the Cub through the door: no banner, Save asks nothing' + (loud.length ? ': ' + loud.slice(0, 4).join('; ') : ''));
}
// 5. the banner goes with its plane; text, never markup
{
  const S = shelf({ confirm: () => false });
  S.importText(env(o => { o.spec.engines[0].type = '<img src=x onerror=alert(1)>'; }), 'x.json');
  const n1 = S.note();
  const el = S.noteEl();
  const markup = !!(n1 && n1.some(l => /<img/.test(l))) && !!el && el.children.every(c => !c.innerHTML) && el.children.some(c => /<img/.test(c.textContent));
  S.importText(JSON.stringify(CUB), 'cub.json');
  const n2 = S.note();
  ok(!!n1 && markup && n2 == null, 'the banner leaves with its plane (a clean import clears it), and a part named as markup lands as letters (textContent)' +
     (!n1 ? ': no banner for the markup part' : n2 ? ': still showing after a clean import' : ''));
}
// 6. what it does not understand is kept
function kept(keep) {
  const red = [], V = C.GEN_SPEC_V + 1;
  const t = env(o => { o.v = o.spec.v = V; o.card = { id: 'pabc', game: 'lab', build: 'f00d', format: V, physics: 99, made: '2027-01-02' }; o.photos = { side: 'recipe' };
    o.spec.weather = { rain: 1 }; o.spec.wings[0].warp = 3; o.spec.cage.wgMorph = 2; });
  // through the garage (no editor behind it here: the spec lands as it is)
  const S = shelf({ confirm: () => true });
  S.importText(t, 'v.json');
  const said = (S.note() || []).join(' ');
  if (!/Lab build f00d, 2027-01-02/.test(said)) red.push('the banner does not name the writer (' + said + ')');
  S.save(); S.exports.length = 0; S.G.exportFile(); S.G.backupFile();
  for (const [w, txt] of [['the save', S.slot('Visitor')], ['the shared file', S.exports[0]], ['the backup', S.exports[1]]]) {
    const e = JSON.parse(txt || '{}'), sp = e.spec || {};
    if (e.v !== V || sp.v !== V) red.push(w + ' says v ' + e.v + ' / ' + sp.v);
    if (!e.photos || !sp.weather || !sp.wings || sp.wings[0].warp !== 3 || !sp.cage || sp.cage.wgMorph !== 2) red.push(w + ' lost an unknown key');
    if (!e.card || !e.card.from || e.card.from.build !== 'f00d') red.push(w + ' forgot where it came from');
  }
  // the same file where the drawing wrote over it: an engine it lacks shown as another, the wing's unknown key gone
  const f2 = JSON.parse(t); f2.spec.engines[0].type = 'rotax_9000_turbo';
  const R = C.cardRead(JSON.stringify(f2), { source: 'gate' }), land = C.genNormaliseSpec(clone(R.card.spec));
  land.engines = [Object.assign({}, land.engines[0], { type: C.clampSpec(clone(land)).engines[0].type })]; delete land.wings[0].warp; delete land.weather;
  const k = keep(R.card.spec, land, R.report, R.card.carry && R.card.carry.kept);
  const out = C.cardText(C.cardExport({ name: 'x', spec: land, carry: Object.assign({}, R.card.carry, { kept: k }) }, 'share')).text;
  const again = C.cardRead(out, { source: 'gate' }), rows = (((again.card || {}).carry || {}).kept || {}).rows || [];
  if (['engines[0].type', 'wings[0].warp', 'weather'].some(p => !rows.some(r => r.p === p))) red.push('this game, a second time: kept only ' + rows.map(r => r.p).join(', '));
  const nx = C.cardRead(out, { source: 'gate', game: V }), sp = nx.card.spec;
  if (sp.wings[0].warp !== 3 || !sp.weather || sp.weather.rain !== 1) red.push('the newer game did not get its rows back');
  if (!((nx.card.carry || {}).kept || { rows: [] }).rows.some(r => r.was === 'rotax_9000_turbo')) red.push('the engine nobody knows yet was dropped');
  // the game that knows the engine: put back; the player's later choice stands
  const known = Object.keys(C.POWERPLANTS).find(x => x !== land.engines[0].type);
  const file2 = now => { const s = clone(land); if (now) s.engines[0].type = now; return JSON.stringify(Object.assign(JSON.parse(out), { spec: s, kept: { v: V, rows: [{ p: 'engines[0].type', was: known, now: land.engines[0].type }] } })); };
  if (C.cardRead(file2(null), {}).card.spec.engines[0].type !== known) red.push('an engine this game knows was not put back');
  const other = Object.keys(C.POWERPLANTS).find(x => x !== land.engines[0].type && x !== known);
  { const q = C.cardRead(file2(other), {}).card; if (q.spec.engines[0].type !== other || (q.carry && q.carry.kept)) red.push('the engine the player chose since was replaced'); }
  return red;
}
{
  const red = kept(C.cardKeep);
  ok(!red.length, 'WHAT IT DOES NOT UNDERSTAND IS KEPT: the newer number, the unknown keys and rows, saved, shared and backed up; what the drawing replaced rides along and comes back in the game that knows it' + (red.length ? ': ' + red.join('; ') : ''));
}
if (SELF) {
  { const bad = kept(() => null); console.log('  selftest a writer that keeps nothing: ' + (bad.length ? 'red (ok) - e.g. ' + bad[0] : 'GREEN - inert')); if (!bad.length) fails++; }
  const old = checks(true);
  const hit = old.some(x => /format/.test(x)) && old.some(x => !/format/.test(x));
  console.log('  selftest the door without the card contract: ' + (hit ? 'red (ok) - e.g. ' + old.slice(0, 2).join('; ') : 'GREEN - the checks are inert'));
  if (!hit) fails++;
}
console.log('GATE CARDFUTURE: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
