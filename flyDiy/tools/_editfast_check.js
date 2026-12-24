// GATE EDITFAST - the garage's edits and frames without work nobody sees (EDIT-FAST, Perf Lead fork FORK-EDIT, 23 Dec).
//
// 1. THE FLIGHT SCREEN IS NOT MEASURED IN THE SHED. app.js's loop called flLayout every 0.1 s, in the garage too: it
//    reads the boxes of the map, the top bar's children, the trace and the rail (getBoundingClientRect), and a read after
//    the frame's DOM writes forces a layout of the whole page, the editor's columns included, in the middle of the frame
//    (2-17 ms every 0.1 s on the HP laptop in the DC-3's garage; 0.37 s of the 4.7 s after an edit, hp_d3_prof 22 Dec).
//    1a the loop's 0.1 s tick lays the flight screen out only outside the garage
//    1b the roll-out (where inGarage turns false) lays it out at once, so the flight's first frame has it placed
//    1c what flLayout places is not seen in the shed: #flTop, #mmp, #telp and #flRail sit in #ui, and the shed hides #ui
//       by visibility (editor.css, body.mode-ws #ui) - the reason 1a changes nothing on screen
//
// Usage: node tools/_editfast_check.js   (reads the sources only; no page, no build)
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let bad = 0;
const row = (id, ok, what, why) => { console.log('  ' + (ok ? 'ok  ' : 'FAIL') + ' ' + id + ' ' + what + (ok || !why ? '' : '  <- ' + why)); if (!ok) bad++; };

const app = rd('src/viewer/app.js');
// 1a: the loop's HUD tick (hudAcc >= 5.999 ... hud(); ...) - flLayout only behind !inGarage
{
  const m = app.match(/if \(hudAcc >= 5\.999\) \{([\s\S]*?)\n    \}/);
  const blk = m ? m[1] : '';
  const calls = blk.match(/[^\n]*flLayout\(\)[^\n]*/g) || [];
  // the call alone behind the guard, or first in the guard's block (WS-469's form on master: if (!inGarage) { flLayout(); drawMap... })
  const guarded = calls.length === 1 && (/if \(!inGarage\) flLayout\(\);/.test(calls[0]) || /if \(!inGarage\) \{\s*flLayout\(\);/.test(blk));
  row('1a', !!m && /\bhud\(\);/.test(blk) && guarded, "the loop's 0.1 s tick lays the flight screen out only outside the garage",
    !m ? "the loop's HUD tick (hudAcc >= 5.999) was not found" : 'its flLayout calls: ' + (calls.map(s => s.trim()).join(' | ') || 'none'));
}
// 1b: the roll-out lays it out at once
{
  const i = app.indexOf('inGarage = false; rolledOut = true;');
  const after = i >= 0 ? app.slice(i, i + 400).split('\n').slice(0, 3).join('\n') : '';
  row('1b', i >= 0 && /flLayout\(\)/.test(after), 'the roll-out lays the flight screen out as the garage is left',
    i < 0 ? "the roll-out's 'inGarage = false; rolledOut = true;' was not found" : 'no flLayout() in the two lines after it');
}
// 1c: what it places is not seen in the shed
{
  const body = rd('src/viewer/body.html'), css = rd('src/viewer/editor.css');
  const want = ['flTop', 'mmp', 'telp', 'flRail'], inUi = {};
  const re = /<(\/?)(div|section|nav|aside|header|footer|main)\b([^>]*)>/g; const st = []; let m;
  while ((m = re.exec(body))) {
    if (m[1]) { st.pop(); continue; }
    const id = (m[3].match(/id="([^"]+)"/) || [])[1] || '';
    st.push(id);
    if (want.includes(id)) inUi[id] = st.slice(0, -1).includes('ui');
  }
  const out = want.filter(k => !inUi[k]);
  const hid = /body\.mode-ws #ui\s*\{[^}]*visibility\s*:\s*hidden/.test(css);
  row('1c', !out.length && hid, 'the panels flLayout places sit in #ui, and the shed hides #ui (body.mode-ws #ui visibility:hidden)',
    (out.length ? 'not in #ui: ' + out.join(', ') + '. ' : '') + (hid ? '' : 'editor.css no longer hides #ui in the shed'));
}

// 2. THE STATION BUCKETS keep their switch (window.EDITLOCAL_OFF: the full walks) and their proof (window.EDITFAST_CHECK:
//    every bucketed call walks the full list too and counts a difference - GATE EDITFASTEQ runs it on every slider)
{
  const crew = rd('tools/_cage_crew.js'), wing = rd('tools/_cage_wing.js');
  row('2a', /window\.EDITLOCAL_OFF/.test(crew) && /const rayAt = \(yi, zi, sd\) => \{\s*const r = rayOver\(wallsAt\(zi\)/.test(crew) && /EDITFAST_CHECK/.test(crew),
    "the floor's rays walk the station's bucket, with the switch back to the full walk and the full-walk check", 'floorWalls/rayAt changed shape');
  row('2b', /function wfIndex\(mesh\) \{\s*if \(typeof window !== 'undefined' && window\.EDITLOCAL_OFF\) return null;/.test(wing) && /EDITFAST_CHECK/.test(wing) && /wfSection\(mesh, FS, [^)]*, IX\)/.test(wing),
    "the fillet's sections walk the station's bucket (wfDraw passes its index), with the switch and the full-walk check", 'wfIndex/wfSection changed shape');
}

console.log('GATE EDITFAST: ' + (bad ? 'FAIL (' + bad + ' row' + (bad > 1 ? 's' : '') + ')' : 'PASS'));
process.exitCode = bad ? 1 : 0;
