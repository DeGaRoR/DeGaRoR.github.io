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
//   10 DESK-PACED (A0 23 Dec, "paced drag only when a drag tick measures over 33 ms (fast machines unchanged)"): the
//      desktop with no budget asked paces a row over 33 ms (budgetHold run with a stub page: a 100 ms row builds at
//      +0 and +200 ms, held between); a 20 ms row is built every tick, as before
//   11 DESK-PACED is off in the Lab (its own rules), with ?dragbudget=<ms>, with CAGE_UI.dragBudgetMs and with the gates' force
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
function cutHold(src) {
  const a = src.indexOf('function budgetHold'), b = src.indexOf('function budgetPlan');
  if (a < 0 || b < 0 || b < a) throw new Error('budgetHold was not found in _cage_ui.js');
  return src.slice(a, b);
}
// budgetHold on a stub page: one row of cost o.hold.full, ticks at o.hold.times (ms); true = held
const HOLD_STUB = 'var GE = { key: "k" }, __now = 0, DRAG_LATE = false, DRAG_T = null; const geNow = () => __now; function budgetGuess(k) { BUDGET.full.set(k, __full); } function budgetRest() {} function busySpin() {} var setTimeout = () => 1, clearTimeout = () => {};';
function run(src, o) {
  const sb = { console, window: {}, location: { search: o.search || '' } };
  sb.window.PROFILE = { is: (k, v) => k === 'ui' && v === (o.lab ? 'touch' : 'desk') };
  sb.window.matchMedia = q => ({ matches: q === '(pointer: fine)' ? !!o.mouse : false });
  sb.window.CAGE_UI = o.cage || {};
  sb.window.FLIGHT_REC = o.work != null ? { stats: () => ({ n: 60, work: o.work }) } : null;
  vm.createContext(sb);
  vm.runInContext(cut(src) + '\n;budgetAuto(); this.__ms = budgetMs(); this.__desk = typeof budgetDesk === "function" ? budgetDesk() : null; this.__pace = typeof budgetPaced === "function" ? [budgetPaced(100, 1000), budgetPaced(100, 1100), budgetPaced(100, 1199), budgetPaced(100, 1200), budgetPaced(0, 5000)] : null;', sb, { filename: '_cage_ui.js (budget block)' });
  if (o.desk) return sb.__desk;
  if (o.hold) { sb.__full = o.hold.full; vm.runInContext(HOLD_STUB.replace('var GE', 'var GE') + cutHold(src) + '\n;this.__held = __times.map(t => { __now = t; return budgetHold(); });', Object.assign(sb, { __times: o.hold.times })); return sb.__held; }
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
      paceLab: run(src, { lab: true, mouse: true, pace: true }), pacePhone: run(src, { lab: true, mouse: false, pace: true }),
      deskOn: run(src, { lab: false, mouse: true, desk: true }), deskLab: run(src, { lab: true, mouse: true, desk: true }),
      deskUrl: run(src, { lab: false, mouse: true, search: '?dragbudget=40', desk: true }), deskCage: run(src, { lab: false, mouse: true, cage: { dragBudgetMs: 40 }, desk: true }),
      deskForce: run(src, { lab: false, mouse: true, cage: { dragBudgetForce: 'held' }, desk: true }),
      deskSlow: run(src, { lab: false, mouse: true, hold: { full: 100, times: [1000, 1050, 1100, 1199, 1200, 1250] } }),
      deskFast: run(src, { lab: false, mouse: true, hold: { full: 20, times: [1000, 1016, 1033, 1050] } }) };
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
  check(R.deskOn === true && JSON.stringify(R.deskSlow) === '[false,true,true,true,false,true]', '10 desk-paced: the desktop with no budget asked paces a 100 ms row (built at +0 and +200 ms, held between)');
  check(JSON.stringify(R.deskFast) === '[false,false,false,false]', '10 desk-paced: a 20 ms row (under 33 ms) is built every tick, as before');
  check(R.deskLab === false && R.deskUrl === false && R.deskCage === false && R.deskForce === false, "11 desk-paced is off in the Lab, with ?dragbudget=<ms>, CAGE_UI.dragBudgetMs and the gates' force");
  check(R.labWork === 34, '7 the Lab with a mouse, frame work 10 ms: 50 - 10 - 6 = 34 ms');
  return { out, fails };
}
if (SELFTEST) {
  const twins = [
    ['no Lab default', SRC.replace("if (!own && v === 0 && BUDGET.urlSet === false && labMouse()) v = 'auto';", '')],
    ['no pacing', SRC.replace('if (!(desk || labMouse()) || !(full > 0)) return false;', 'return false;')],
    ['desk-paced on fast rows', SRC.replace('if (!(full > DESK_PACE_MS)) return false;', 'if (!(full > 0)) return false;')],
    ['desk-paced in the Lab', SRC.replace("if (PF && PF.is && PF.is('ui', 'touch')) return false;\n    return true;", 'return true;')],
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
