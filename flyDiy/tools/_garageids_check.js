// GATE GARAGEIDS - ONE ID, ONE NAME, in EVERY garage page (A0 + the user, 21 Dec 2026; WS-417 + WS-447).
//
// Two faults of one family:
//   - ONE ID A ROW: eight engine keys were drawn in more than one engine family's group, each copy 'p_eng_<key>', so
//     getElementById, a gate or a host read the hidden copy (the electric motor's "reduction ratio" in front of the
//     piston's gearbox ratio). Since the fix (_cage_eng.js opts.fam, _cage_ui.js rowIds) the copy of the family flown
//     holds the id, the others carry '~n'.
//   - ONE NAME A SECTION: the Finish page drew "livery" twice (the whole aeroplane's and the marking kit's), and the
//     fold is keyed on the section's name, so opening one opened the other. The kit is "livery layers" now.
//
// This boots the real page in node (tools/_page_node.js: dev.html's own scripts) on a piston aeroplane and on an
// electric one and walks EVERY garage page: the four views (shape, finish, design, wear) with every part of the
// aeroplane selected. On each it checks:
//   1 no id is held by two elements anywhere in the document;
//   2 no two shared sections on screen carry the same fold key (part + section, the heading's data-sec: two parts may
//     both have a 'position', one part may not have two);
//   3 at the root, in each view: pressing a section's heading folds THAT section and no other;
//   4 each engine key drawn twice gives its id to the copy of the family flown, exactly one copy of the family flown;
//   --selftest: a planted duplicate id is caught by 1, a planted duplicate section by 2 (the checks can fail).
//
//   node tools/_garageids_check.js [--selftest] [--shard=i/2]   -> "GATE GARAGEIDS: PASS|FAIL" (a shard walks its aeroplane)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const T = __dirname, ROOT = path.join(T, '..');
const SELF = process.argv.includes('--selftest');
// one aeroplane a shard (run_gates shards: 2; tools/_shard.js): each walk is ~200 pages + ~280 fold presses in node, 20+ min on the box
const SHD = require(path.join(T, '_shard.js'));
let bad = 0;
const check = (ok, label, why) => { console.log((ok ? '  PASS ' : '  FAIL ') + label + (ok || !why ? '' : '  (' + why + ')')); if (!ok) bad++; return ok; };

const PLANES = [
  ['piston (the Christen Eagle, Lycoming IO-360)', 'builds/player/christen_eagle_2026-12-04.json', 'piston'],
  ['electric (the Pipistrel starter)', 'tools/fixtures/test_copies/pipistrel_starter_2026-12-04.json', 'electric'],
];
const VIEWS = ['shape', 'finish', 'design', 'wear'];
const dupIds = D => { const n = {}; for (const e of D.querySelectorAll('[id]')) if (e.id) n[e.id] = (n[e.id] || 0) + 1; return Object.keys(n).filter(k => n[k] > 1); };
// the shared sections on screen (a part's own block is headed by the part's name and keyed on the part: edHP)
const heads = D => { const r = D.getElementById('edRows'); return r ? Array.from(r.querySelectorAll('.edH')).filter(h => !h.classList.contains('hide') && h.style.display !== 'none') : []; };
// (the fold's key when the heading carries it - part + section - else its name)
const sharedName = h => !h.classList.contains('edHP') && h.children[0] ? (h.dataset.sec || h.children[0].textContent) : null;
const dupHeads = D => { const n = {}; for (const h of heads(D)) { const t = sharedName(h); if (t) n[t] = (n[t] || 0) + 1; } return Object.keys(n).filter(k => n[k] > 1); };

(async () => {
  const { openPage } = require('./_page_node.js');
  for (const [tag, file, fam] of PLANES) {
    if (!SHD.take()) continue;
    let P = null;
    try {
      P = await openPage({ quiet: true, storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, file), 'utf8') }, query: 'fleet=0' });
      const W = P.win, D = W.document;
      const settle = () => P.until(() => false, 300);
      await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
      await P.until(() => !!W.CAGE_UI && !!W.EDITOR_SET_VIEW && !!W.EDITOR_SELECT, 60000);
      await P.until(() => false, 6000);
      const arch = vm.runInContext('(window.CAGE_UI && CAGE_UI.P) ? Math.round(CAGE_UI.P.engPower) : -1', P.ctx);
      check(arch === (fam === 'electric' ? 1 : 0), tag + ': the page flies the ' + fam + ' engine', 'engPower ' + arch);

      // 1 + 2: every view, every part
      const PB = (W.CAGE_PARTS && W.CAGE_PARTS.partByKey) || {};
      const root = Object.keys(PB).find(k => PB[k] && PB[k].root);
      const keys = [root].concat(Object.keys(PB).filter(k => k !== root));
      const idBad = [], nameBad = []; let pages = 0;
      for (const v of VIEWS) {
        W.EDITOR_SET_VIEW(v); await settle();
        for (const k of keys) {
          try { W.EDITOR_SELECT(k); } catch (e) { continue; }
          await settle();
          if (W.EDITOR_SELECTED && W.EDITOR_SELECTED() !== k) continue;   // a part this aeroplane does not have
          pages++;
          const d = dupIds(D); if (d.length) idBad.push(v + '/' + k + ': ' + d.slice(0, 6).join(','));
          const h = dupHeads(D); if (h.length) nameBad.push(v + '/' + k + ': ' + h.join(','));
        }
      }
      check(pages >= 4 * 8, tag + ': the walk reached the garage pages (' + pages + ' view x part pages)', 'only ' + pages);
      check(!idBad.length, tag + ': 1 no id is held by two elements, on any of the ' + pages + ' pages', idBad.slice(0, 6).join(' | '));
      check(!nameBad.length, tag + ': 2 no two shared sections on screen share a fold key, on any page', nameBad.slice(0, 6).join(' | '));

      // 3: at the root, each view: one heading pressed folds one section
      const foldBad = []; let presses = 0;
      for (const v of VIEWS) {
        W.EDITOR_SET_VIEW(v); await settle(); W.EDITOR_SELECT(root); await settle();
        const L = heads(D).filter(h => h.classList.contains('edHC'));
        for (let i = 0; i < L.length; i++) {
          const H = heads(D).filter(h => h.classList.contains('edHC'));
          const h = H[i]; if (!h) break;
          const before = H.map(x => x.classList.contains('shut'));
          h.onclick && h.onclick(); await settle();
          const H2 = heads(D).filter(x => x.classList.contains('edHC'));
          const moved = H2.filter((x, j) => x.classList.contains('shut') !== before[j]).length;
          presses++;
          if (moved !== 1) foldBad.push(v + ': "' + (h.children[0] ? h.children[0].textContent : '?') + '" folded ' + moved);
          h.onclick && h.onclick(); await settle();                    // put it back
        }
      }
      check(presses >= 4 && !foldBad.length, tag + ': 3 at the root, each of ' + presses + ' section headings folds its own section only', foldBad.slice(0, 6).join(' | ') || (presses + ' presses'));

      // 4: the engine keys drawn twice, as the editor drew them
      W.EDITOR_SET_VIEW('shape'); await settle();
      const rows = JSON.parse(vm.runInContext(`JSON.stringify((() => { const out = {}; const L = (window.CAGE_UI && CAGE_UI.rowMeta) ? CAGE_UI.rowMeta() : null; if (!L) return null;
        if (CAGE_UI.syncSliders) CAGE_UI.syncSliders();
        for (const m of L) if (m.el && m.opts && typeof m.opts.fam === 'function' && /^eng_/.test(m.k)) { let f = false; try { f = !!m.opts.fam(CAGE_UI.P); } catch (e) {} (out[m.k] = out[m.k] || []).push({ id: m.el.id, live: f, label: m.label }); }
        return out; })())`, P.ctx));
      if (check(rows && Object.keys(rows).length >= 6, tag + ': the engine keys drawn twice are read off the editor (at least six)', rows ? Object.keys(rows).join(',') : 'CAGE_UI.rowMeta missing')) {
        const wrong = [];
        for (const [k, L] of Object.entries(rows)) {
          const live = L.filter(q => q.live), el = D.getElementById('p_' + k);
          if (live.length !== 1) wrong.push(k + ': ' + live.length + ' copies of the family flown');
          else if (!el || live[0].id !== 'p_' + k) wrong.push(k + ': the id is not on the copy of the family flown');
        }
        check(!wrong.length, tag + ': 4 each engine key drawn twice gives its id to the family flown (' + Object.keys(rows).join(', ') + ')', wrong.join(' | '));
      }

      if (SELF) {
        const x = D.createElement('div'); x.id = 'edRows'; D.body.appendChild(x);
        check(dupIds(D).includes('edRows'), tag + ': selftest - a planted duplicate id is caught by 1');
        x.remove();
        W.EDITOR_SET_VIEW('finish'); await settle(); W.EDITOR_SELECT(root); await settle();
        const h0 = heads(D).find(h => sharedName(h));
        if (check(!!h0, tag + ': selftest - a shared section is on screen to copy')) {
          const c = h0.cloneNode(true); h0.parentNode.appendChild(c);
          check(dupHeads(D).includes(sharedName(h0)), tag + ': selftest - a planted duplicate section ("' + sharedName(h0) + '") is caught by 2');
          c.remove();
        }
      }
    } catch (e) { check(false, tag + ': the page booted and was walked', String(e && e.stack || e).split('\n').slice(0, 3).join(' / ')); }
    finally { try { P && P.close(); } catch (e) {} }
  }
  console.log('GATE GARAGEIDS: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS'));
  process.exit(bad ? 1 : 0);
})();
