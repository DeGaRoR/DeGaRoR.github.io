#!/usr/bin/env node
// _tiprow_check.js - GATE TIPROW (WS-274 step 1, 12 Dec 2026): THE TIP ROW'S WRITE-BACK NEVER OUTDATES A CERTIFICATE.
// A tip row wider than its root flies, draws and is written back at the root (G3050, the user's rule of 8 Oct: the row is the wing
// that flies; GATE WINGROWS pins 1.75 -> 1.70). The editor wrote it back only when the resolved wing had changed, so a new player's
// Cub was signed at its card's 1.75 and read 1.70 after one reload: "outdated - the wing or the structure changed", nothing touched
// (proved on the bench page, claude/ci-results-garage-cert-reload). No key moves: a stamp also holds for the same aeroplane with
// that one row anywhere from its root to wider (66b certTipKeys); the bench (bench.js tipSet) and the career's save
// (76_procure procureOnSaveCert) read it. Held here, on every listed file:
//   - each card whose tip is wider than its root (the Piper Cub, the Client Cub, the mosquito, pusherLight): signed with the card's
//     tip, held with the row at the root, and the other way; a tip really cut under the root lapses; the tip AND the span lapse;
//     every wider row's key, hashed in full, is one the set holds (the set is the full hash, not a guess);
//   - a card with its tip at or under its root gains no such key (so nothing else is ever held);
//   - the key itself is computed as before (certMajor of every listed file, against a copy taken without the rows);
//   - the career: a bought Cub signed at 1.75 and saved at 1.70 is not MODIFIED and is not billed; at 1.60 it is.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), C = require('./flight_core.js');
let bad = 0; const ok = (c, s) => { console.log((c ? '  PASS ' : '  FAIL ') + s); if (!c) bad++; };
console.log('GATE TIPROW');
const L = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/plane_lists.json'), 'utf8')).planes;
const fileOf = p => [path.join(ROOT, 'builds', p.file || ''), path.join(ROOT, p.file || '')].find(f => p.file && fs.existsSync(f));
const clone = o => JSON.parse(JSON.stringify(o));
try {
  ok(typeof C.certTipKeys === 'function', 'the core holds certTipKeys (the keys of the same wing)');
  const wide = [];
  let narrow = 0, gained = 0;
  for (const p of L) {
    if (p.deleted) continue; const f = fileOf(p); if (!f) continue;
    let s; try { s = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { continue; }
    const S = s.spec || s; if (!S.cage) continue;
    if (+S.cage.wgChordTip > +S.cage.wgChord + 1e-9) { wide.push([p, S]); continue; }
    narrow++; if (C.certTipKeys(S).size && !(Math.abs(+S.cage.wgChordTip - +S.cage.wgChord) < 1e-9)) gained++;
  }
  ok(narrow > 30 && gained === 0, `a tip under its root gains no other key (${narrow} files)`);
  ok([1, 26, 18, 21].every(n => wide.some(([p]) => p.n === n)), 'the four listed cards with a tip wider than the root are found: ' + wide.map(([p]) => p.n).join(', '));
  for (const [p, S] of wide) {
    const c = +S.cage.wgChord, tip = +S.cage.wgChordTip, at = (v, more) => Object.assign({}, S, { cage: Object.assign({}, S.cage, { wgChordTip: v }, more || {}) });
    const fp = s => C.certMajor(s).fp, K = C.certTipKeys(at(c));
    let full = 0, N = 0; for (let n = Math.round(c * 100) + 1; n <= 600; n += 3) { N++; if (K.has(fp(at(n / 100)))) full++; }
    const lapse = +(c - 0.1).toFixed(2);
    ok(K.has(fp(at(tip))) && C.certTipKeys(at(tip)).has(fp(at(c))) && full === N && !K.has(fp(at(lapse))) && !K.has(fp(at(tip, { wgSpan: +S.cage.wgSpan + 0.1 }))),
       `${p.n} ${p.name}: signed at ${tip} held at ${c} and back; every wider row hashed in full held (${full}/${N}); ${lapse} lapses; the tip and the span lapse`);
  }
  // the career: a maker's Cub, signed on the aeroplane at its card's tip, saved with the row written back
  const cubP = L.find(p => p.n === 1), cub = JSON.parse(fs.readFileSync(fileOf(cubP), 'utf8')), S1 = clone(cub.spec || cub);
  const doc0 = C.procureBuyModel(C.careerNew({ id: 'tip', seed: 'dev' }), 'scout', {}, { slot: 'Scout 1', slotNames: [], fileSpec: cub,
                ledger: C.buildGen(C.genMigrateSpec(clone(S1))).parts.ledger }).doc;
  const an = C.procureAnchor(doc0, 'Scout 1', S1).doc;
  const at1 = v => Object.assign(clone(S1), { cage: Object.assign({}, S1.cage, { wgChordTip: v }) });
  const r = C.procureOnSave(an, 'Scout 1', at1(+S1.cage.wgChord), null), A = r.doc.career.airframes['Scout 1'];
  ok(!r.modified && !r.bill && A.factory && A.fp === C.procureFp(at1(+S1.cage.wgChord)), 'the career: a maker\'s Cub signed at ' + S1.cage.wgChordTip + ' and saved at ' + S1.cage.wgChord + ' keeps its certificate, unbilled, re-signed (' + r.why + ')');
  ok(C.procureOnSave(an, 'Scout 1', at1(1.6), null).modified, 'the career: the same Cub saved with its tip really cut to 1.60 is modified');
} catch (e) { ok(false, 'threw: ' + (e && e.stack || e)); }
console.log('GATE TIPROW: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS')); process.exit(bad ? 1 : 0);
