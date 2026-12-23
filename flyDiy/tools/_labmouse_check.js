// _labmouse_check.js - GATE LABMOUSE (WS-526, LAB-MOUSE; the user 23 Dec: "Garage lab should run at 30 for Jeremy, big
// priority"): THE LAB ON A LAPTOP DRAGS ON A BUDGET. _cage_ui.js's drag budget (PERF-SLIDERS, GATE INSTANT --budget proves a
// held / lite drag's release is the plain build) is ON by default in exactly one place: the Lab (the phone profile, ui 'touch')
// on a computer whose primary pointer is fine (a mouse), on the desktop's formula. Everywhere else it stays as it was.
// The budget's own code is read out of _cage_ui.js and run in node with a stub page, row by row:
//   1  the Lab with a mouse, no ?dragbudget: on, the desktop's auto (20 with no frame recorded; 8-40)
//   2  the Lab on a phone (a coarse pointer): off, as before
//   3  the desktop's trunk with a mouse: off, as before
//   4  the Lab with a mouse and ?dragbudget=0: off (the URL wins)
//   5  the Lab with a mouse and CAGE_UI.dragBudgetMs = 0: off
//   6  a phone with ?dragbudget=auto: 150 ms, as before (BUDGET_PHONE_MS)
//   7  the Lab with a mouse and a recorded frame work of 10 ms: 50 - 10 - 6 = 34
//   8  PACED: in the Lab with a mouse a held row still builds once its own cost has passed again (the plane follows)
//   9  PACED is never on a phone
//   node tools/_labmouse_check.js            -> "GATE LABMOUSE: PASS|FAIL"
//   node tools/_labmouse_check.js --selftest -> the checks against a broken twin (no Lab default; the phone's 150 on the Lab)
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
const SRC = fs.readFileSync(path.join(__dirname, '_cage_ui.js'), 'utf8');
const SELFTEST = process.argv.includes('--selftest');

function cut(src) {
  const a = src.indexOf('const BUDGET = {'), b = src.indexOf('function budgetForget');
  if (a < 0 || b < 0 || b < a) throw new Error('the drag budget block was not found in _cage_ui.js');
  return src.slice(a, b);
}
function run(src, o) {
  const sb = { console, window: {}, location: { search: o.search || '' } };
  sb.window.PROFILE = { is: (k, v) => k === 'ui' && v === (o.lab ? 'touch' : 'desk') };
  sb.window.matchMedia = q => ({ matches: q === '(pointer: fine)' ? !!o.mouse : false });
  sb.window.CAGE_UI = o.cage || {};
  sb.window.FLIGHT_REC = o.work != null ? { stats: () => ({ n: 60, work: o.work }) } : null;
  vm.createContext(sb);
  vm.runInContext(cut(src) + '\n;budgetAuto(); this.__ms = budgetMs(); this.__pace = typeof budgetPaced === "function" ? [budgetPaced(100, 1000), budgetPaced(100, 1100), budgetPaced(100, 1199), budgetPaced(100, 1200), budgetPaced(0, 5000)] : null;', sb, { filename: '_cage_ui.js (budget block)' });
  if (o.pace) return sb.__pace;
  return sb.__ms;
}
function verdicts(src) {
  const out = []; let fails = 0;
  const check = (ok, what) => { out.push((ok ? '  ok   ' : '  FAIL ') + what); if (!ok) fails++; };
  let R;
  try {
    R = {
      labMouse: run(src, { lab: true, mouse: true }), labPhone: run(src, { lab: true, mouse: false }), deskMouse: run(src, { lab: false, mouse: true }),
      labUrl0: run(src, { lab: true, mouse: true, search: '?dragbudget=0' }), labCage0: run(src, { lab: true, mouse: true, cage: { dragBudgetMs: 0 } }),
      phoneAuto: run(src, { lab: true, mouse: false, search: '?dragbudget=auto' }), labWork: run(src, { lab: true, mouse: true, work: 10 }),
      paceLab: run(src, { lab: true, mouse: true, pace: true }), pacePhone: run(src, { lab: true, mouse: false, pace: true }) };
  } catch (e) { out.push('  FAIL the budget block did not run: ' + e.message); return { out, fails: fails + 1 }; }
  out.push('  ' + JSON.stringify(R));
  check(R.labMouse === 20, '1 the Lab with a mouse: the budget on by default, the desktop auto (20 ms with no frame recorded)');
  check(R.labPhone === 0, '2 the Lab on a phone (coarse pointer): no budget, as before');
  check(R.deskMouse === 0, "3 the desktop's trunk with a mouse: no budget, as before");
  check(R.labUrl0 === 0, '4 the Lab with a mouse and ?dragbudget=0: off');
  check(R.labCage0 === 0, '5 the Lab with a mouse and CAGE_UI.dragBudgetMs = 0: off');
  check(R.phoneAuto === 150, '6 a phone with ?dragbudget=auto: 150 ms, as before');
  check(JSON.stringify(R.paceLab) === '[true,false,false,true,false]', '8 paced (the Lab with a mouse): a held row builds, then waits its own cost again (100 ms row: next at +200 ms), never on a 0 ms row');
  check(JSON.stringify(R.pacePhone) === '[false,false,false,false,false]', '9 paced is never on a phone (coarse pointer)');
  check(R.labWork === 34, '7 the Lab with a mouse, frame work 10 ms: 50 - 10 - 6 = 34 ms');
  return { out, fails };
}
if (SELFTEST) {
  const twins = [
    ['no Lab default', SRC.replace("if (!own && v === 0 && BUDGET.urlSet === false && labMouse()) v = 'auto';", '')],
    ['no pacing', SRC.replace('if (!labMouse() || !(full > 0)) return false;', 'return false;')],
    ["the phone's 150 on the Lab", SRC.replace("PF.is('ui', 'touch') && !labMouse()) {", "PF.is('ui', 'touch')) {")],
  ];
  let bad = 0;
  for (const [what, src] of twins) { const r = verdicts(src); console.log((r.fails ? 'caught ' : 'MISSED ') + what + ' (' + r.fails + ' checks failed)'); if (!r.fails) bad++; }
  console.log('GATE LABMOUSE SELFTEST: ' + (bad ? 'FAIL' : 'PASS'));
  process.exit(bad ? 1 : 0);
} else {
  const r = verdicts(SRC);
  console.log(r.out.join('\n'));
  console.log('GATE LABMOUSE: ' + (r.fails ? 'FAIL (' + r.fails + ')' : 'PASS'));
  process.exit(r.fails ? 1 : 0);
}
