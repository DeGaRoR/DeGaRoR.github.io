#!/usr/bin/env node
// GATE CARDNAME - AN IMPORTED FILE NEVER WRITES OVER A PLANE ALREADY HERE (CARD CONTRACT C8, A0 22 Dec;
// flydiy-notes/plans/CARD-CONTRACT-2026-12-22.md). Before it the import took the file's own name as the stand's slot, and
// the next Save wrote over whatever plane of that name the player had - without a word. Worse (the study's open
// question, confirmed by reading): a file NAMED like a career's airframe - "Cub @main", or a story slot such as "Rufus" -
// imported and saved replaced that airframe's design: in the sandbox for free (the tagged slot is written directly), in a
// career as a re-save of an airframe it owns (econSaveWhy charges only a NEW airframe). A shared file could swap a
// career's paid aeroplane.
//
// THE CHECKS, through the garage's own import door (tools/_card_shelf.js) with the career's REAL naming code
// (74_career.js careerSaveKey / careerCopyName / careerSlotTag, read from the source):
//   1. the card door's career tag is the career's own (CARD_TAG == CAREER_SLOT_TAG, character for character);
//   2. THE SANDBOX: a file named like a saved plane lands as "<name> (2)" (then (3)), the banner says so, and Save writes
//      the new slot - the old one keeps its bytes;
//   3. THE SANDBOX: a file named "<x> @main" (or @dev, @c<id>, twice over) loses the tag: Save never writes a career's slot;
//   4. A CAREER: a file named like a story airframe ("Rufus") or a career's copy ("Cub @main") is saved as a NEW airframe
//      of that career (the page's canSave is asked with isNew = true: a purchase), the owned airframe keeps its bytes;
//   5. names are bounded: control characters gone, at most 60 characters, an empty name is "Imported plane".
//
//   node tools/_cardname_check.js [--selftest]  -> "GATE CARDNAME: PASS|FAIL"
//   --selftest: the door booted WITHOUT the card contract (the door as it was) must fail checks 2-4.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const C = require('./flight_core.js');
const { shelf } = require('./_card_shelf.js');
const SELF = process.argv.includes('--selftest');
const CUB = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'builds', 'cub_2026-09-20_corrected.json'), 'utf8'));
let fails = 0;
const ok = (c, label) => { console.log((c ? '  ok     ' : '  FAIL   ') + label); if (!c) fails++; return !!c; };
const clone = o => JSON.parse(JSON.stringify(o));

// the career's naming code, from its source (the career chunk is not in the core the node tools load)
const CAR = (() => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'core', '74_career.js'), 'utf8');
  const grab = re => { const m = re.exec(src); if (!m) throw new Error('74_career.js: ' + re + ' not found'); return m[0]; };
  const code = [grab(/const CAREER_SLOT_TAG = .*;/), grab(/const careerSlotTag = .*;/),
                grab(/function careerCopyName\([\s\S]*?\n}/), grab(/function careerSaveKey\([\s\S]*?\n}/)].join('\n');
  const box = {}; vm.createContext(box);
  vm.runInContext(code + '\nthis.CAREER_SLOT_TAG = CAREER_SLOT_TAG; this.careerSaveKey = careerSaveKey; this.careerSlotTag = careerSlotTag;', box);
  return box;
})();

const file = (name, mut) => { const o = clone(CUB); o.name = name; if (mut) mut(o); return JSON.stringify(o); };
const mine = (name, mark) => { const o = clone(CUB); o.name = name; o.spec.meta = Object.assign({}, o.spec.meta, { name, mark }); return JSON.stringify(o); };

function sandbox(noCard) {
  const red = [];
  // 2. the same name
  {
    const was = mine('Cub', 'the player\u2019s own');
    const S = shelf({ noCard, seed: [['flydiy.build.Cub', was]] });
    S.importText(file('Cub'), 'Cub.json');
    const n1 = S.name(), note = S.note();
    S.save();
    if (S.slot('Cub') !== was) red.push('same name: Save wrote over the player\u2019s "Cub"');
    if (n1 !== 'Cub (2)') red.push('same name: the stand\u2019s slot is "' + n1 + '", not "Cub (2)"');
    if (!S.slot('Cub (2)')) red.push('same name: "Cub (2)" was not written');
    if (!note || !note.join(' ').match(/Cub \(2\)/)) red.push('same name: the banner does not say "Cub (2)"');
    S.importText(file('Cub'), 'Cub.json');
    if (S.name() !== 'Cub (3)') red.push('same name, again: "' + S.name() + '", not "Cub (3)"');
  }
  // 3. a career's tag
  for (const nm of ['Cub @main', 'Cub @dev', 'Cub @c1a2b3', 'Cub @dev @main']) {
    const was = mine(nm, 'a career\u2019s airframe');
    const S = shelf({ noCard, seed: [['flydiy.build.' + nm, was]] });
    S.importText(file(nm), 'x.json');
    S.save();
    if (S.slot(nm) !== was) red.push('"' + nm + '" (sandbox): Save wrote over the career\u2019s airframe');
    const tagged = S.slots().filter(k => CAR.careerSlotTag(k) && k !== nm);
    if (tagged.length) red.push('"' + nm + '" (sandbox): Save wrote a career slot ' + tagged.join(', '));
    if (CAR.careerSlotTag(S.name() || '')) red.push('"' + nm + '" (sandbox): the stand\u2019s slot keeps a career tag ("' + S.name() + '")');
  }
  return red;
}

function career(noCard) {
  const red = [];
  const doc = { mode: 'career', career: { id: 'main', airframes: { Rufus: { how: 'story' }, 'Cub @main': { how: 'import' } } }, fleet: {} };
  for (const nm of ['Rufus', 'Cub @main']) {
    const was = mine(nm, 'owned');
    const seed = [['flydiy.build.Rufus', mine('Rufus', 'owned')], ['flydiy.build.Cub @main', mine('Cub @main', 'owned')]];
    const asks = [];
    let S;
    const api = {
      slotKey: n => CAR.careerSaveKey(doc, n, S ? S.slots() : seed.map(x => x[0].slice(13))),
      canSave: (n, isNew) => { asks.push({ n, isNew }); return ''; },
    };
    S = shelf({ noCard, seed, api });
    S.importText(file(nm), 'x.json');
    S.save();
    if (S.slot(nm) !== was) red.push('"' + nm + '" (career): Save wrote over the owned airframe');
    const a = asks[asks.length - 1];
    if (!a || !a.isNew) red.push('"' + nm + '" (career): saved as a re-save of an owned airframe (canSave isNew ' + (a && a.isNew) + ', slot ' + (a && a.n) + '), not as a new one (a purchase)');
  }
  return red;
}

console.log('GATE CARDNAME - the import\u2019s slot name, sandbox and career');
ok(C.CARD_TAG.source === CAR.CAREER_SLOT_TAG.source, 'the card door\u2019s career tag is the career\u2019s own (' + C.CARD_TAG.source + ' vs 74_career.js ' + CAR.CAREER_SLOT_TAG.source + ')');
const sb = sandbox(false);
ok(sb.filter(x => /same name/.test(x)).length === 0, 'THE SANDBOX, a name already saved: imported as "Cub (2)" then "(3)", the banner says so, Save writes the new slot, the old keeps its bytes' + (sb.filter(x => /same name/.test(x)).length ? ': ' + sb.filter(x => /same name/.test(x)).join('; ') : ''));
ok(sb.filter(x => !/same name/.test(x)).length === 0, 'THE SANDBOX, "@main / @dev / @c<id>" names: the tag goes, Save never writes a career\u2019s slot' + (sb.filter(x => !/same name/.test(x)).length ? ': ' + sb.filter(x => !/same name/.test(x)).join('; ') : ''));
const ca = career(false);
ok(ca.length === 0, 'A CAREER: a file named like its story airframe ("Rufus") or its copy ("Cub @main") is saved as a NEW airframe (a purchase), the owned one keeps its bytes' + (ca.length ? ': ' + ca.join('; ') : ''));
{
  const bad = [];
  const t = C.cardImportName('A\u0000b\u0007c\n d', () => false); if (t !== 'A b c d') bad.push('control characters: "' + t + '"');
  const l = C.cardImportName('x'.repeat(500), () => false); if (l.length > 60) bad.push('length ' + l.length);
  for (const e of ['', '   ', null, 42, '\u0000']) { const r = C.cardImportName(e, () => false); if (r !== 'Imported plane') bad.push(JSON.stringify(e) + ' -> "' + r + '"'); }
  const g = C.cardImportName('Plane @c9 @main', () => false); if (g !== 'Plane') bad.push('tags: "' + g + '"');
  const taken = new Set(['P', 'P (2)']); const d = C.cardImportName('P', n => taken.has(n)); if (d !== 'P (3)') bad.push('dedupe: "' + d + '"');
  ok(bad.length === 0, 'names are bounded: control characters gone, 60 characters at most, an empty name is "Imported plane", the count goes on past (2)' + (bad.length ? ': ' + bad.join('; ') : ''));
}
if (SELF) {
  const o1 = sandbox(true), o2 = career(true);
  const hit = o1.some(x => /same name/.test(x)) && o1.some(x => !/same name/.test(x)) && o2.length > 0;
  console.log('  selftest the door without the card contract: ' + (hit ? 'red (ok) - e.g. ' + o1.concat(o2).slice(0, 3).join('; ') : 'GREEN - the checks are inert (' + o1.concat(o2).join('; ') + ')'));
  if (!hit) fails++;
}
console.log('GATE CARDNAME: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
