#!/usr/bin/env node
// floor-diag-8: + WHO CALLS buildGen in each phase (the stack's first frames below the wrapper) and WHAT it builds (a hash of
// the spec's JSON): does any build of the release already make the spec floorSettle builds (its 9th call, floor-diag-7)?
// floor_diag8.js (ci input floor-diag-8, WS-752, not for merging; read only): WHERE THE FLOOR SETTLE'S TIME GOES, per card,
// on the editor page, frames live, TIMED BY THE HOST'S CLOCK (floor-diag-6: the node page's performance.now() stands still in
// a synchronous task - every in-page ms read 0). The parts wrapped in the page, each call's hrtime summed: buildGen, makeSim,
// CAGE_JOIN.export, GARAGE_SPEC.preview, CAGE_UI.sitMoved, CAGE_ENERGY.mountMoved / relayout, the tank stat. floor-diag-5 timed the settle build's handler (CAGE_ON_BUILD) at 491-882 ms on the cure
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
    W.__hr = () => Number(process.hrtime.bigint()) / 1e6;
    run('(() => { const T = window.__T = {}; const wrap = (tag, f) => function () { const t0 = window.__hr(); try { return f.apply(this, arguments); } finally { const e = T[tag] || (T[tag] = [0, 0]); e[0] += window.__hr() - t0; e[1]++; } }; ' +
      'const hs = x => { let h = 0; for (let i = 0; i < x.length; i++) h = (h * 31 + x.charCodeAt(i)) | 0; return h; }; window.__CALLS = []; ' +
      'try { if (typeof buildGen === "function") { const b0 = buildGen; buildGen = function (sp) { let key = "?"; try { const j = JSON.stringify(sp); key = hs(j) + ":" + j.length; } catch (e) {} ' +
      'const st = String(new Error().stack || "").split(String.fromCharCode(10)).slice(2, 6).map(l => l.trim().slice(0, 140)); const t0 = window.__hr(); ' +
      'try { return b0.apply(this, arguments); } finally { const ms = window.__hr() - t0; const e = T.buildGen || (T.buildGen = [0, 0]); e[0] += ms; e[1]++; window.__CALLS.push({ ms: +ms.toFixed(1), key, st }); } }; } } catch (e) { T.buildGenWrap = String(e); } ' +
      'try { if (typeof makeSim === "function") makeSim = wrap("makeSim", makeSim); } catch (e) { T.makeSimWrap = String(e); } ' +
      'const o = [[window.CAGE_JOIN, "export"], [window.GARAGE_SPEC, "preview"], [window.CAGE_UI, "sitMoved"], [window.CAGE_ENERGY, "mountMoved"], [window.CAGE_ENERGY, "relayout"]]; ' +
      'for (const [x, k] of o) if (x && typeof x[k] === "function") x[k] = wrap(k, x[k]); })()');
    const orig = W.CAGE_ON_BUILD;
    if (typeof orig === 'function') W.CAGE_ON_BUILD = function () {
      const t0 = process.hrtime.bigint(); try { return orig.apply(this, arguments); }
      finally { T.push(Number(process.hrtime.bigint() - t0) / 1e6); } };
  };
  const wait = ms => P.until(() => false, ms);
  const res = (k, v) => console.log('RES ' + k + ' ' + JSON.stringify(v));
  const stat = () => { const r = JSON.parse(run('JSON.stringify({ floor: window.FLYDIY_FLOOR_STAT || null, T: window.__T, nose: window.TANK_NOSE_STAT || null, calls: window.__CALLS || null })')); run('for (const k in window.__T) if (Array.isArray(window.__T[k])) window.__T[k] = [0, 0]; window.__CALLS = []'); return r; };
  const hr = () => Number(process.hrtime.bigint()) / 1e6;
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
    { const b = [], x = [], m = [];
      for (let i = 0; i < 3; i++) { let t0 = hr(); run('buildGen(JSON.parse(JSON.stringify(window.GARAGE_SPEC.get())))'); b.push(+(hr() - t0).toFixed(1));
        t0 = hr(); run('window.GARAGE_SPEC.preview(window.CAGE_JOIN.export())'); x.push(+(hr() - t0).toFixed(1));
        t0 = hr(); run('(() => { const S = makeSim(buildGen(JSON.parse(JSON.stringify(window.GARAGE_SPEC.get()))), typeof world !== "undefined" ? world : undefined); S.reset(0); })()'); m.push(+(hr() - t0).toFixed(1)); }
      res('B.ms (buildGen alone)', b); res('X.ms (export + preview)', x); res('M.ms (buildGen + makeSim + reset)', m); }
    res('pre.stat', stat());
    const cowl = run('!!(window.CAGE_GEAR && window.CAGE_GEAR.noseCowl)');
    res('noseCowl', cowl);
    if (cowl) { T.length = 0; res('U.how', uiAnchor(1)); await wait(8000); res('U.ms', T.slice()); res('U.stat', stat()); await boot(txt); await wait(8000); }
    T.length = 0; res('G.how', uiRange(0.05)); await wait(8000); res('G.ms', T.slice()); res('G.stat', stat());
  } catch (e) { console.log('  THREW: ' + String(e && e.stack || e).split('\n').slice(0, 4).join(' | ')); process.exitCode = 1; }
  try { if (P) P.close(); } catch (e) {}
  console.log('DIAG-END');
  process.exit(process.exitCode || 0);
})();
