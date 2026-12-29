#!/usr/bin/env node
// floor_diag5.js (ci input floor-diag-5, WS-752, not for merging; read only): the proof of claude/planes-floor-1
// (app.js floorSettle: THE FLOOR FOLLOWS THE STANCE) on the editor page, frames live, per card and per tree:
//   A  the card opened (the nose leg on the fuselage): its floor and its save - compared ACROSS trees (fresh-open bits)
//   U  the anchor row switched to the cowl by its own control (#p_s2Anchor): the floor and the save
//   F  a fresh open of the card with s2Anchor 1: the floor and the save; U == F to the bit (floor and save) on the cure
//   R  U's save opened again: its save == its input
//   G  a gear row by its own range (#p_s2Drop, the nose leg's drop +0.05, input + change): the floor and the save; a fresh
//      open of that save: the same floor, the same save
//   T  every CAGE_ON_BUILD's wall time (process.hrtime) in U and G: the settle build's handler, before vs after
//   node --max-old-space-size=6144 floor_diag5.js <card.json> <tag>   -> RES lines
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(process.cwd());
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
  const savedSpec = () => JSON.parse(run('JSON.stringify(window.GARAGE_SPEC.get())'));
  const FLOOR = () => JSON.parse(run('JSON.stringify((() => { let g = (window.CAGE_WING && window.CAGE_WING.group) || (window.CAGE_GEAR && window.CAGE_GEAR.group); ' +
    'while (g && g.parent && !g.parent.isScene && g.parent.parent && !g.parent.parent.isScene) g = g.parent; const sit = g && g.parent, G = window.CAGE_GEAR; ' +
    'return { sitY: sit ? sit.position.y : null, gy: G ? G.gy : null, pitch: G ? G.pitch : null, groundY: sit && G ? sit.position.y + (+G.gy || 0) : null, ' +
    's2Anchor: window.CAGE_UI.P.s2Anchor || 0, s2Drop: window.CAGE_UI.P.s2Drop }; })())'));
  const cdiff = (a, b, pre, out) => { const ks = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
    for (const k of ks) { const x = a ? a[k] : undefined, y = b ? b[k] : undefined;
      if (x && y && typeof x === 'object' && typeof y === 'object' && !Array.isArray(x)) cdiff(x, y, pre + k + '.', out);
      else if (JSON.stringify(x) !== JSON.stringify(y)) out.push(pre + k + ': ' + JSON.stringify(x) + ' -> ' + JSON.stringify(y)); } return out; };
  const uiAnchor = v => run('(() => { const el = document.getElementById("p_s2Anchor"); if (!el) return "NO p_s2Anchor"; ' +
    'if (el.tagName === "INPUT" && el.type === "checkbox") { el.checked = !!' + v + '; el.dispatchEvent(new Event("change", { bubbles: true })); return "checkbox checked"; } ' +
    'return "NOT A CHECKBOX " + el.tagName + "/" + el.type; })()');
  const uiRange = (id, dv) => run('(() => { const el = document.getElementById("' + id + '"); if (!el) return "NO ' + id + '"; if (el.type !== "range") return "NOT A RANGE " + el.type; ' +
    'const v0 = +el.value, v = Math.min(+el.max, v0 + ' + dv + '); el.dispatchEvent(new Event("pointerdown")); el.value = String(v); ' +
    'el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); ' +
    'try { window.dispatchEvent(new Event("pointerup")); } catch (e) {} return "range " + v0 + " -> " + el.value; })()');
  const res = (k, v) => console.log('RES ' + k + ' ' + JSON.stringify(v));
  const file = process.argv[2], tag = process.argv[3] || '';
  try {
    const txt = fs.readFileSync(file, 'utf8');
    console.log('== CARD ' + tag + ' ' + file);
    // A + U
    await boot(txt); await wait(8000);
    res('A.floor', FLOOR()); const sA = savedSpec(); res('A.save', sA);
    T.length = 0; res('U.how', uiAnchor(1)); await wait(8000);
    res('U.floor', FLOOR()); const sU = savedSpec(); res('U.ms', T.slice());
    // F
    const cF = JSON.parse(txt); cF.spec.cage = Object.assign({}, cF.spec.cage, { s2Anchor: 1 });
    await boot(JSON.stringify(cF)); await wait(8000);
    res('F.floor', FLOOR()); const sF = savedSpec();
    res('UvsF.save', cdiff(sU, sF, '', []));
    // R
    const cR = JSON.parse(txt); cR.spec = sU; await boot(JSON.stringify(cR)); await wait(8000);
    res('R.floor', FLOOR()); res('RvsU.save', cdiff(sU, savedSpec(), '', []));
    // G
    await boot(txt); await wait(8000);
    T.length = 0; res('G.how', uiRange('p_s2Drop', 0.05)); await wait(8000);
    res('G.floor', FLOOR()); const sG = savedSpec(); res('G.ms', T.slice());
    const cG = JSON.parse(txt); cG.spec = sG; await boot(JSON.stringify(cG)); await wait(8000);
    res('G2.floor', FLOOR()); res('G2vsG.save', cdiff(sG, savedSpec(), '', []));
  } catch (e) { console.log('  THREW: ' + String(e && e.stack || e).split('\n').slice(0, 4).join(' | ')); }
  try { if (P) P.close(); } catch (e) {}
  console.log('DIAG-END');
  process.exit(0);
})();
