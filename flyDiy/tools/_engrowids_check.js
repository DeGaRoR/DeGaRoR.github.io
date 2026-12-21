// GATE ENGROWIDS - ONE ID A ROW in the garage page (A0, 21 Dec 2026).
//
// The engine page draws some keys in more than one engine family's group (the electric motor's rpm, gearbox, cables,
// tune and build beside the piston's; the mount's plumbing beside the motor's DC pair). Each drawn row had the same id,
// 'p_eng_<key>', so getElementById, a gate or a host read the FIRST copy - on a piston engine the electric motor's hidden
// "reduction ratio" stood in front of the gearbox ratio on screen (the enggarage-1 page check read it). Since the fix
// (_cage_eng.js opts.fam, _cage_ui.js rowIds) the copy of the family flown holds the id and the others carry '~n'.
//
// This boots the real page in node (tools/_page_node.js: dev.html's own scripts) on a piston aeroplane and on an
// electric one, and checks, on each:
//   1 no id is held by two elements anywhere in the document;
//   2 each engine key drawn twice: getElementById('p_eng_<key>') is the copy of the family flown (its row's label is
//     that family's), and exactly one copy of it is shown by its rule;
//   --selftest: a second element given an existing id is caught by 1 (the check can fail).
//
//   node tools/_engrowids_check.js [--selftest]   -> "GATE ENGROWIDS: PASS|FAIL"
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const T = __dirname, ROOT = path.join(T, '..');
const SELF = process.argv.includes('--selftest');
let bad = 0;
const check = (ok, label, why) => { console.log((ok ? '  PASS ' : '  FAIL ') + label + (ok || !why ? '' : '  (' + why + ')')); if (!ok) bad++; return ok; };

const PLANES = [
  ['piston (the Christen Eagle, Lycoming IO-360)', 'builds/player/christen_eagle_2026-12-04.json', 'piston'],
  ['electric (the Pipistrel starter)', 'builds/player/pipistrel_starter_2026-12-04.json', 'electric'],
];
const dupIds = D => { const n = {}; for (const e of D.querySelectorAll('[id]')) n[e.id] = (n[e.id] || 0) + 1; return Object.keys(n).filter(k => n[k] > 1); };

(async () => {
  const { openPage } = require('./_page_node.js');
  for (const [tag, file, fam] of PLANES) {
    let P = null;
    try {
      P = await openPage({ quiet: true, storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, file), 'utf8') }, query: 'fleet=0' });
      const W = P.win, D = W.document;
      await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
      await P.until(() => !!W.CAGE_UI, 60000);
      await P.until(() => false, 6000);
      const arch = vm.runInContext('(window.CAGE_UI && CAGE_UI.P) ? Math.round(CAGE_UI.P.engPower) : -1', P.ctx);
      check(arch === (fam === 'electric' ? 1 : 0), tag + ': the page flies the ' + fam + ' engine', 'engPower ' + arch);
      const d = dupIds(D);
      check(d.length === 0, tag + ': 1 no id is held by two elements in the page', d.slice(0, 12).join(', '));
      // 2: the keys drawn twice, as the editor drew them (the rows' meta: the family each copy belongs to)
      const rows = JSON.parse(vm.runInContext(`JSON.stringify((() => { const out = {}; const L = (window.CAGE_UI && CAGE_UI.rowMeta) ? CAGE_UI.rowMeta() : null; if (!L) return null;
        for (const m of L) if (m.el && m.opts && typeof m.opts.fam === 'function' && /^eng_/.test(m.k)) { let f = false; try { f = !!m.opts.fam(CAGE_UI.P); } catch (e) {} (out[m.k] = out[m.k] || []).push({ id: m.el.id, live: f, label: m.label }); }
        return out; })())`, P.ctx));
      if (!check(rows && Object.keys(rows).length >= 6, tag + ': the engine keys drawn twice are read off the editor (at least the six family pairs)', rows ? Object.keys(rows).join(',') : 'CAGE_UI.rowMeta missing')) continue;
      const wrong = [];
      for (const [k, L] of Object.entries(rows)) {
        const live = L.filter(q => q.live), el = D.getElementById('p_' + k);
        if (live.length !== 1) wrong.push(k + ': ' + live.length + ' copies of the family flown');
        else if (!el || el.id !== 'p_' + k || live[0].id !== 'p_' + k) wrong.push(k + ': the id is on ' + (L.find(q => q.id === 'p_' + k) || {}).label + ', not on ' + live[0].label);
      }
      check(!wrong.length, tag + ': 2 each key drawn twice gives its id to the copy of the family flown (' + Object.keys(rows).join(', ') + ')', wrong.join(' | '));
      if (SELF) {
        const x = D.createElement('div'); x.id = 'p_eng_rpm'; D.body.appendChild(x);
        check(dupIds(D).includes('p_eng_rpm'), tag + ': selftest - a second element with an existing id is caught by 1');
        x.remove();
      }
    } catch (e) { check(false, tag + ': the page booted', String(e && e.stack || e).split('\n').slice(0, 3).join(' / ')); }
    finally { try { P && P.close(); } catch (e) {} }
  }
  console.log('GATE ENGROWIDS: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS'));
  process.exit(bad ? 1 : 0);
})();
