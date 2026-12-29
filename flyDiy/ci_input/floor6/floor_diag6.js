#!/usr/bin/env node
// floor_diag6.js (ci input floor-diag-6, WS-752, not for merging; read only): WHERE THE FLOOR SETTLE'S TIME GOES, per card,
// on the editor page, frames live. floor-diag-5 timed the settle build's handler (CAGE_ON_BUILD) at 491-882 ms on the cure
// against master's 31; this one splits it:
//   B  buildGen of the card's save, 5 times, alone (page context): ms each
//   X  CAGE_JOIN.export + GARAGE_SPEC.preview, 5 times: ms each
//   U  (a nose leg the anchor row applies to) the anchor by its checkbox: every CAGE_ON_BUILD's wall ms + FLYDIY_FLOOR_STAT
//   G  a gear drop by its range (+0.05; s2 else s1): the same
//   node --max-old-space-size=6144 floor_diag6.js <card.json> <tag>   -> RES lines
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = process.cwd();
(async () => {
  const { openPage } = require(path.join(ROOT, 'tools', '_page_node.js'));
  let P = null, W = null, run = null;
  const T = [];
  const boot = async wip => {
    if (P) { try { P.close(); } catch (e) {} }
    P = await openPage({ quiet: true, storage: { 'flydiy.wip': wip }, query: 'fleet=0' });
    W = P.win; run = c => vm.runInContext(c, P.ctx);
    await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
    await P.until(() => !!W.CAGE_UI, 60000);
    await P.until(() => false, 6000);
    const orig = W.CAGE_ON_BUILD;
    if (typeof orig === 'function') W.CAGE_ON_BUILD = function () {
      const t0 = process.hrtime.bigint(); try { return orig.apply(this, arguments); }
      finally { T.push(Number(process.hrtime.bigint() - t0) / 1e6); } };
  };
  const wait = ms => P.until(() => false, ms);
  const res = (k, v) => console.log('RES ' + k + ' ' + JSON.stringify(v));
  const stat = () => JSON.parse(run('JSON.stringify(window.FLYDIY_FLOOR_STAT || null)'));
  const uiAnchor = v => run('(() => { const el = document.getElementById("p_s2Anchor"); if (!el) return "NO p_s2Anchor"; ' +
    'if (el.tagName === "INPUT" && el.type === "checkbox") { el.checked = !!' + v + '; el.dispatchEvent(new Event("change", { bubbles: true })); return "checkbox checked"; } ' +
    'return "NOT A CHECKBOX " + el.tagName + "/" + el.type; })()');
  const uiRange = dv => run('(() => { const el = document.getElementById("p_s2Drop") || document.getElementById("p_s1Drop"); if (!el) return "NO drop row"; if (el.type !== "range") return "NOT A RANGE " + el.type; ' +
    'const v0 = +el.value, v = Math.min(+el.max, v0 + ' + dv + '); el.dispatchEvent(new Event("pointerdown")); el.value = String(v); ' +
    'el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); ' +
    'try { window.dispatchEvent(new Event("pointerup")); } catch (e) {} return el.id + " " + v0 + " -> " + el.value; })()');
  const file = process.argv[2], tag = process.argv[3] || '';
  try {
    const txt = fs.readFileSync(file, 'utf8');
    console.log('== CARD ' + tag + ' ' + file);
    await boot(txt); await wait(8000);
    res('B.ms', JSON.parse(run('JSON.stringify((() => { const out = []; if (typeof buildGen !== "function") return "no buildGen"; for (let i = 0; i < 5; i++) { ' +
      'const s = JSON.parse(JSON.stringify(window.GARAGE_SPEC.get())), t0 = performance.now(); buildGen(s); out.push(+(performance.now() - t0).toFixed(1)); } return out; })())')));
    res('X.ms', JSON.parse(run('JSON.stringify((() => { const out = [], J = window.CAGE_JOIN, GS = window.GARAGE_SPEC; if (!J || !J.export || !GS || !GS.preview) return "no export/preview"; ' +
      'for (let i = 0; i < 5; i++) { const t0 = performance.now(); GS.preview(J.export()); out.push(+(performance.now() - t0).toFixed(1)); } return out; })())')));
    const cowl = run('!!(window.CAGE_GEAR && window.CAGE_GEAR.noseCowl)');
    res('noseCowl', cowl);
    if (cowl) { T.length = 0; res('U.how', uiAnchor(1)); await wait(8000); res('U.ms', T.slice()); res('U.stat', stat()); await boot(txt); await wait(8000); }
    T.length = 0; res('G.how', uiRange(0.05)); await wait(8000); res('G.ms', T.slice()); res('G.stat', stat());
  } catch (e) { console.log('  THREW: ' + String(e && e.stack || e).split('\n').slice(0, 4).join(' | ')); process.exitCode = 1; }
  try { if (P) P.close(); } catch (e) {}
  console.log('DIAG-END');
  process.exit(process.exitCode || 0);
})();
