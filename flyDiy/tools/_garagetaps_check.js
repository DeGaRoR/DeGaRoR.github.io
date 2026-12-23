#!/usr/bin/env node
// GATE GARAGETAPS - EVERY KIND OF GARAGE CONTROL ACTS WHEN TAPPED (WS-239, the user 6 Dec via A0: "the button issue is the
// case for all garage UI" - on the phone the Finish and Wear tabs showed the tap and did nothing. Cause: EDITOR-WINS 1c's
// camera door was a second `function setView` in editorInit and the later declaration won the hoisting; no gate tapped a
// tab, so it shipped). Two boots of the real garage (tools/plane_shot.js, SwiftShader, a fresh profile): the phone
// (?profile=phone, 915x412, touch pointer events) and the desktop (1600x900). The probe (tools/garage_taps_probe.js) taps
// each control at its centre - pointerdown / mousedown / pointerup / mouseup / click on whatever is really under the
// finger - and asserts that it ACTS, with every page error a handler throws:
//   THE SWEEP    every visible control of the editor (#edWrap, the top bar, the rail, the flyout) is what is under its own
//                centre (no layer eats the tap)
//   THE TABS     Finish / Wear / Shape switch the view
//   THE TREE     a tapped part is picked
//   THE ROWS     a slider, a select and a check move their key; the bar's undo and redo take it back and forth
//   THE BAR      every top-bar button changes something, without an error; sound opens and shuts its card
//   THE RAIL     every rail button opens its flyout; the Display flyout's side pill frames the side
//   node tools/_garagetaps_check.js [--verbose] [--only=phone|desktop]
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { spawnSync } = require('child_process');
const T = __dirname, ROOT = path.join(T, '..');
const VERB = process.argv.includes('--verbose');
const ONLY = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7);
let fails = 0;
const ok = (c, m, d) => { console.log((c ? '  ok   ' : '  FAIL ') + m + (c || d == null ? '' : '  (' + d + ')')); if (!c) fails++; return c; };

const boot = (size, query) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gtaps_'));
  const args = [path.join(T, 'plane_shot.js'), '--build', 'builds/cub_2026-09-20_corrected.json', '--out', tmp, '--views', 's',
    '--size', size, '--keep-ui', '--probe', path.join(T, 'garage_taps_probe.js'), '--probe-secs', '200'].concat(query ? ['--query', query] : []);
  const r = spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', timeout: 900000, maxBuffer: 64 << 20 });
  const lines = String(r.stdout || '') + String(r.stderr || '');
  const m = lines.match(/PROBE \S+ (\{.*\})\s*$/m);
  let P = null; try { P = m ? JSON.parse(m[1]) : null; } catch (e) { P = null; }
  if (!P && VERB) console.log(lines.slice(-3000));
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) {}
  return { P, tail: lines.split('\n').filter(l => /FAIL|PROBE|rror/.test(l)).slice(-3).join(' | ') || 'exit ' + r.status };
};

// the Workshop's hidden controls (profile.js PROFILE.WORKSHOP.dom, by selector): its block, read as text
const PRSRC = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'profile.js'), 'utf8'), w0 = PRSRC.indexOf('P.WORKSHOP = {'), WSDOM = w0 >= 0 ? PRSRC.slice(PRSRC.indexOf('dom: [', w0), PRSRC.indexOf('\n  };', w0)) : '';
for (const [nm, size, query] of [['phone', '915x412', null], ['desktop', '1600x900', 'profile=desktop']]) {
  if (ONLY && ONLY !== nm) continue;
  console.log('GARAGETAPS the ' + nm + ' (' + size + ')');
  const { P, tail } = boot(size, query);
  if (!ok(P && !P.err, 'GARAGETAPS ' + nm + ': the garage booted and the probe ran', P ? P.err : tail)) continue;
  if (VERB) console.log('  ' + JSON.stringify(P));
  ok(P.sweep && P.sweep.controls >= 10 && !P.sweep.covered, 'GARAGETAPS ' + nm + ': THE SWEEP - every visible control (' + (P.sweep && P.sweep.controls) + ') is under its own centre',
    P.sweep && JSON.stringify(P.sweep.first));
  for (const [k, v] of Object.entries(P.acts || {})) {
    if (v === 'hidden' || /^none/.test(v)) { console.log('  --   GARAGETAPS ' + nm + ': ' + k + ' (' + v + ')'); continue; }
    ok(v === 'ok', 'GARAGETAPS ' + nm + ': ' + k + ' acts', v);
  }
  // (the phone profile is the Workshop: a tab its one table hides there - WS-458 PROFILE.WORKSHOP.dom, the user 22 Dec: 'Wear out' -
  // must BE hidden on the phone; every other tab is there to tap)
  const wsHid = k => nm === 'phone' && WSDOM.includes("['#" + k + "'");
  const TABS = ['edTabFinish', 'edTabWear', 'edTabShape'];
  ok(TABS.every(k => P.acts && (wsHid(k) ? P.acts[k] === 'hidden' : (P.acts[k] && P.acts[k] !== 'hidden'))), 'GARAGETAPS ' + nm + ': the tabs are there to tap (' + TABS.filter(k => !wsHid(k)).join(', ') + ')' + (TABS.some(wsHid) ? ', the Workshop\'s hidden (' + TABS.filter(wsHid).join(', ') + ')' : ''), JSON.stringify(P.acts));
  // (the phone's editor shows no parts tree and no rail beside its rows: those two are asked of the desktop)
  ok((P.bar || []).length >= 4 && P.rows >= 3 && (nm === 'phone' || ((P.rail || []).length >= 2 && P.treeNodes >= 2)),
    'GARAGETAPS ' + nm + ': the probe found the bar, the rail, the tree and the rows', 'bar ' + JSON.stringify(P.bar) + ', rail ' + JSON.stringify(P.rail) + ', tree ' + P.treeNodes + ', rows ' + P.rows);
  ok(!(P.fails || []).length, 'GARAGETAPS ' + nm + ': no control failed', JSON.stringify(P.fails));
  ok(!(P.errs || []).length, 'GARAGETAPS ' + nm + ': no page error while tapping', JSON.stringify((P.errs || []).slice(0, 3)));
}
console.log('GATE GARAGETAPS: ' + (fails ? 'FAIL' : 'PASS'));
process.exitCode = fails ? 1 : 0;
