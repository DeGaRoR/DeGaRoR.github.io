#!/usr/bin/env node
// _phonetap_check.js - GATE PHONETAP: THE PHONE GARAGE'S TAPS DO SOMETHING (* Garage · phone UI, WS-239, 6 Dec 2026)
//
// The user, 6 Dec, on the phone: "the current phone version does not allow me to click on finish or wear when editing
// the cessna true x. There is a feedback about the click, but no action." (hotfix 58 declared a second `setView` in
// editorInit; the Shape / Finish / Design / Wear tabs called the camera door's.) A tap with a pressed look and no action
// is invisible to every node gate: this one boots the real phone garage (?profile=phone, SwiftShader, mobile emulation,
// a touch screen) and TAPS with real touch events (CDP Input.dispatchTouchEvent - the browser makes the pointer events
// and the click a finger makes), then reads whether anything happened.
//
//   node flyDiy/tools/_phonetap_check.js [--builds builds/a.json,builds/b.json] [--size 375x812] [--dpr 2]
//        [--root <repo>] [--page index.html] [--secs 1500] [--per 8] [--sweep] [--only cards] [--no-cards]
//        [--json <file>]
//   default builds: the Cessna T-RUEX (plane_lists row 50) and the canon Cub (stock, a fresh profile)
//   --sweep: every visible control of every view (the report), not only the asserted ones; never fails on a sweep row
//
// A TAP IS ALIVE when, within ~1 s, the editor's object (CAGE_UI.P) changed, or the page's DOM changed outside the nodes
// that also change while idle (a MutationObserver, its idle baseline taken first). A dead tap is then pressed the
// desktop's way (el.click()) to tell the two causes apart:
//   swallowed  the click never reached the element (something took the touch: a preventDefault, a capture, a cover)
//   covered    another element is on top at the tap point (elementFromPoint), named
//   dead       the click arrived and still nothing happened (the handler: desktop is broken too)
//
// THE ASSERTS (GATE PHONETAP: FAIL on any):
//   tabs     each of the sheet's tabs (Parts / Edit / Plaque) switches the sheet
//   views    each of Shape / Finish / Design / Wear switches the editor's view (its tab lit, the panel's class)
//            (a tab the build keeps hidden - Design outside the new-plane flow - is reported, not tapped)
//   chips    in Finish, a tapped control changes the aeroplane: the editor (CAGE_UI.P), the spec (GARAGE_SPEC.get(): the
//            livery lives there) or its own lit state - WS-239's own words. Controls are re-found by their label at each
//            tap (a tap may rebuild the panel)
//   knob     a finger dragged on a slider's knob moves its value and the editor, in Wear (its controls are sliders) and Shape
//   setview  EDITOR_SET_VIEW(v) - the door design_flow, new_plane, ref_wizard and the bench use - switches every view
//   bar      every top-bar (#edQuick) button reacts (undo / redo may be still)
//   cards    portrait and landscape: the bench's run / award cards in the sheet, the music line (#musicNow) and the update
//            pill (#updNow) and the bug pill (#bugPill) in the view (#c's box), none over the tab bar (A0 7 Dec: --ws-left is
//            the desktop's 320 px on a phone; 9 Dec: the bug pill sat on the Parts tab), no card on another in the view
//   errors   no page exception
//   shaders  no shader program fails to compile (three.js logs it, never throws: the lite tier's glass, 8 Dec)
// A tap's DOM changes alone never pass a chip: the panel's part name rewrites hundreds of nodes on any tap.
// The box: the COMMON RIG (tools/page_rig.js: its server, its Chrome by its own PID tree, the wipe + seed, the phone's
// metrics and touch), headless on SwiftShader (no GPU slot: no timing here); a browser run = 2 CPU tokens:
//   bash D:/Dev/flydiy-notes/cpu_token.sh run <NAME> -- node flyDiy/tools/_phonetap_check.js
'use strict';
const fs = require('fs');
const path = require('path');

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] != null && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const flag = k => argv.includes('--' + k);
const FLY = path.resolve(__dirname, '..');
const ROOT = path.resolve(opt('root', path.join(FLY, '..')));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const T0 = Date.now(), T = () => ((Date.now() - T0) / 1000).toFixed(1);
const log = (...a) => console.log('[' + T() + 's]', ...a);
const SIZE = opt('size', '375x812').split('x').map(Number);
const DPR = +opt('dpr', '2');
const SECS = +opt('secs', '1500');
const PER = +opt('per', '8');
const SWEEP = flag('sweep');
const ONLY = opt('only', '');   // 'cards': only step 6 (the floating cards' places), for a quick look
const CARDS = !flag('no-cards');
const BUILDS = opt('builds', 'builds/cessna172r_2026-11-08.json,default').split(',');
// the controls a sweep never presses: they leave the garage, open the file picker, or throw work away
const SKIP = /\b(fly|delete|remove|new plane|new|reset|export|import|save|load|retake|bench|cert|quit|exit|menu|share|download|history|clear|roll|rename|copy from|back to)\b/i;   // leave-the-garage, destructive and dialog-opening controls, the panel chrome (roll up, rename, copy from), and resets (a no-op on an unchanged part)


// ---- in the page: the watcher (the idle baseline, the per-tap reading) and the control finder ------------------------
const PAGE_LIB = `(() => {
  if (window.__tap) return 1;
  const hashOf = o => { try { const s = JSON.stringify(o) || ''; let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; } catch (e) { return 0; } };
  const hashS = () => hashOf(window.GARAGE_SPEC && GARAGE_SPEC.get && GARAGE_SPEC.get());
  const lit = el => !!el && (el.classList.contains('on') || el.classList.contains('sel') || el.getAttribute('aria-pressed') === 'true' || el.checked === true);
  const hashP = () => { try { const s = JSON.stringify(window.CAGE_UI && CAGE_UI.P); let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; } catch (e) { return 0; } };
  const W = { noisy: new Set(), muts: 0, mutList: [], clicks: [], learning: false };
  const pathOf = n => { const a = []; for (let x = n; x && x !== document.body && a.length < 6; x = x.parentNode) a.push((x.id ? '#' + x.id : x.nodeName) + (x.className && typeof x.className === 'string' ? '.' + x.className.split(' ')[0] : '')); return a.reverse().join('>'); };
  new MutationObserver(list => { for (const m of list) {
    const t = m.target.nodeType === 1 ? m.target : m.target.parentNode, k = pathOf(t) + '|' + (m.attributeName || m.type);
    if (W.learning) { W.noisy.add(k); continue; }
    if (W.noisy.has(k)) continue;
    W.muts++; if (W.mutList.length < 6) W.mutList.push(k);
  } }).observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
  document.addEventListener('click', e => { W.clicks.push(e.target); }, true);
  const vis = el => { if (!el || !el.isConnected || el.disabled || el.hidden) return false; if (el.checkVisibility && !el.checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true })) return false; { const d = el.closest('details'); if (d && !d.open && !el.closest('summary')) return false; }   // a CLOSED <details> keeps its rows laid out (getBoundingClientRect says yes) while nothing is drawn: never a target const r = el.getBoundingClientRect(); if (r.width < 4 || r.height < 4) return false;
    const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0 || cs.pointerEvents === 'none') return false;
    for (let x = el; x; x = x.parentElement) if (getComputedStyle(x).display === 'none') return false; return true; };
  const label = el => ((el.getAttribute('aria-label') || el.title ||
    (el.nodeName === 'INPUT' ? 'switch ' + (((el.closest('.r') || el.parentElement).querySelector('.k') || el.parentElement).textContent || '') : '') || el.textContent || el.dataset.q || el.dataset.v || el.dataset.t || el.className || el.nodeName) + '').trim().replace(/\\s+/g, ' ').slice(0, 40);
  window.__tap = {
    W, hashP, hashS, lit, vis, label,
    learn: async ms => { W.learning = true; await new Promise(r => setTimeout(r, ms)); W.learning = false; return W.noisy.size; },
    arm: el => { W.muts = 0; W.mutList = []; W.clicks = []; W.p0 = hashP(); W.s0 = hashS(); W.l0 = lit(el); return 1; },
    read: el => ({ muts: W.muts, mutList: W.mutList.slice(), pChanged: hashP() !== W.p0, sChanged: hashS() !== W.s0, litChanged: lit(el) !== W.l0, clicked: W.clicks.some(t => el && (t === el || el.contains(t) || t.contains(el))), clicks: W.clicks.length }),
    // a control on screen: scrolled into its scroller's middle, its centre, and what the finger would land on there
    aim: el => { try { el.scrollIntoView({ block: 'center', inline: 'center' }); } catch (e) {}
      // still off its scroller's box: scroll the scroller itself, as a finger's swipe does (scrollTop), and keep what it took
      let swipe = null; const sc = (() => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const cs = getComputedStyle(p); if (/auto|scroll/.test(cs.overflowY) && p.scrollHeight > p.clientHeight + 4) return p; } return null; })();
      if (sc) { const pr = sc.getBoundingClientRect(), er = el.getBoundingClientRect();
        if (er.top < pr.top || er.bottom > pr.bottom) { const want = Math.round(sc.scrollTop + er.top - pr.top - (pr.height - er.height) / 2); const t0 = sc.scrollTop; sc.scrollTop = want; swipe = { from: Math.round(t0), want, got: Math.round(sc.scrollTop) }; } }
      if (window.PHONE_UI && PHONE_UI.placeAll) try { PHONE_UI.placeAll(); } catch (e) {}
      if (swipe && sc) swipe.afterPlace = Math.round(sc.scrollTop);
      const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      const on = document.elementFromPoint(x, y); const ok = !!on && (on === el || el.contains(on) || on.contains(el));
      const inView = x > 0 && y > 0 && x < innerWidth && y < innerHeight; let scroller = null;
      if (!inView) { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const cs = getComputedStyle(p); if (p.scrollHeight > p.clientHeight + 4 || /auto|scroll/.test(cs.overflowY)) { scroller = (p.id ? '#' + p.id : p.nodeName + '.' + (p.className + '').split(' ')[0]) + ' oy:' + cs.overflowY + ' sh:' + p.scrollHeight + ' ch:' + p.clientHeight + ' st:' + Math.round(p.scrollTop); break; } } scroller = (scroller || 'none') + ' body:' + [...document.body.classList].filter(c => /^ph-/.test(c)).join(','); }
      if (swipe) scroller = (scroller || '') + ' swipe:' + JSON.stringify(swipe);
      return { x, y, inView, scroller, cover: ok ? null : on ? (on.id ? '#' + on.id : on.nodeName + '.' + (on.className + '').split(' ')[0]) : 'nothing' }; },
    pick: (root, n, skip) => { const host = typeof root === 'string' ? document.querySelector(root) : root; if (!host) return [];
      const els = [...host.querySelectorAll('button, .pill, .tile, .chip, [role=button], [role=switch], .edTile, .swatch, label.ck, input[type=checkbox]')].filter(vis)
        .filter(el => !el.classList.contains('edTab') && !el.closest('.phSlider .phStep, .phKnob, #phTabs, #edQuick') && !(skip && new RegExp(skip, 'i').test(label(el))));
      const seen = new Set(), out = []; for (const el of els) { const k = label(el); if (seen.has(k)) continue; seen.add(k); out.push(el); if (out.length >= n) break; }
      window.__tap.list = out; return out.map((el, i) => ({ i, label: label(el), on: el.classList.contains('on') || el.getAttribute('aria-pressed') === 'true' })); },
    find: (root, want, skip) => { const host = document.querySelector(root); if (!host) return null;
      return [...host.querySelectorAll('button, .pill, .tile, .chip, [role=button], [role=switch], .edTile, .swatch, label.ck, input[type=checkbox]')].filter(vis).find(el => label(el) === want) || null; },
  };
  return 1;
})()`;

async function main() {
  const R = { size: SIZE, dpr: DPR, builds: [], fails: [] };
  const fail = (b, why) => { R.fails.push(b + ': ' + why); log('FAIL', b + ':', why); };
  for (const build of BUILDS) {
    const out = await one(build, fail).catch(e => { fail(build, 'the run threw: ' + String(e.message || e).slice(0, 200)); return { build, error: String(e.message || e) }; });
    R.builds.push(out);
  }
  R.secs = +T();
  if (opt('json')) fs.writeFileSync(opt('json'), JSON.stringify(R, null, 1));
  console.log('PHONETAP ' + JSON.stringify(R));
  console.log('GATE PHONETAP: ' + (R.fails.length ? 'FAIL' : 'PASS') + (R.fails.length ? ' (' + R.fails.length + ')' : ''));
  process.exit(R.fails.length ? 1 : 0);
}

async function one(build, fail) {
  const name = build === 'default' ? 'stock' : path.basename(build, '.json');
  const O = { build: name, tabs: [], views: [], chips: {}, knob: null, bar: [], dead: [], errors: [] };
  // THE COMMON RIG (tools/page_rig.js; RIG-PROCEDURE.md): its server, its Chrome (killed by its own PID tree), the flydiy.*
  // wipe once per tab and the seed, the phone's metrics and touch before the load, the boot waited for and its health read.
  // SwiftShader is fine here (needGpu false): no timing, only taps
  const rig = await require('./page_rig.js').start({ name: 'PHONETAP ' + name, repo: ROOT, page: opt('page', 'index.html'),
    size: SIZE, q: 'profile=phone&day=afternoon&idle=0&update=1',   // update=1: the update pill hides itself on a headless browser (update_now.js RIG); step 6 shows it needGpu: false, cap: SECS, touch: true,
    metrics: { width: SIZE[0], height: SIZE[1], deviceScaleFactor: DPR, mobile: true },
    seed: build === 'default' ? undefined : { 'flydiy.wip': fs.readFileSync(path.resolve(FLY, build), 'utf8') },
    init: 'window.__tapFrames=0;(function t(){window.__tapFrames++;requestAnimationFrame(t)})();' +
      'document.addEventListener("DOMContentLoaded",()=>{const s=document.createElement("style");s.textContent="*{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}";document.head.appendChild(s);});',
    log: s2 => log(s2) });
  const exc = () => rig.errors.filter(e => /^EXC /.test(e));
  const C = { cmd: rig.cmd, ev: (e, ms) => rig.ev(e, ms) };
  const until = async (what, expr, every = 1000) => {
    for (;;) {
      let v = null; try { v = await C.ev(expr, 60000); } catch (e) { v = null; }
      if (v) return v;
      if ((Date.now() - T0) / 1000 > SECS) throw new Error('timed out waiting for ' + what);
      await sleep(every);
    }
  };
  const frames = async n => { const f0 = await C.ev('window.__tapFrames || 0'); await until(n + ' frames', '(window.__tapFrames || 0) >= ' + (f0 + n), 200); };
  try {
    log(name, 'page', rig.url);
    await until('the garage', '!!(window.BOOT && BOOT.state === "gone" && BOOT.set === "garage" && BOOT.stepI >= (BOOT.steps || []).length && !BOOT.current && window.CAGE_UI && window.GARAGE_SPEC && document.getElementById("edTabFinish"))', 2000);
    log(name, 'garage up');
    await C.ev('(() => { for (const x of document.querySelectorAll(".dfClose, .npCancel")) try { x.click(); } catch (e) {} return 1; })()');
    await frames(3);
    O.reg = await C.ev('(() => { const s = GARAGE_SPEC.get(); return s && (s.reg || (s.meta && s.meta.reg) || s.name) || null; })()').catch(() => null);
    await C.ev(PAGE_LIB);
    O.noisy = await C.ev('__tap.learn(1500)');

    const touch = (type, pts) => C.cmd('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p[0], y: p[1], id: i, radiusX: 4, radiusY: 4, force: 1 })) });
    const tap = async (x, y) => { await touch('touchStart', [[x, y]]); await sleep(60); await touch('touchEnd', []); };
    // one control (an expression giving the element): aim, tap with a finger, read; a dead one pressed the desktop's way
    const press = async (expr, what, settle = 900) => {
      const aim = await C.ev('(() => { const el = ' + expr + '; window.__tap.el = el; return el ? __tap.aim(el) : null; })()');
      if (!aim) return { what, missing: true, alive: false };
      await frames(1);
      const aim2 = await C.ev('__tap.aim(__tap.el)');
      await C.ev('__tap.arm(__tap.el)');
      await tap(aim2.x, aim2.y);
      await sleep(settle); await frames(2);
      const rd = await C.ev('__tap.read(__tap.el)');
      const out = { what, x: Math.round(aim2.x), y: Math.round(aim2.y), cover: aim2.cover, inView: aim2.inView, scroller: aim2.scroller, clicked: rd.clicked, pChanged: rd.pChanged, sChanged: rd.sChanged, litChanged: rd.litChanged, muts: rd.muts, mutList: rd.mutList };
      out.state = rd.pChanged || rd.sChanged || rd.litChanged;
      out.alive = out.state || rd.muts > 0;
      if (!out.alive) {
        await C.ev('(__tap.arm(__tap.el), __tap.el && __tap.el.click(), 1)');
        await sleep(settle); await frames(2);
        const r2 = await C.ev('__tap.read(__tap.el)');
        out.byClick = r2.pChanged || r2.sChanged || r2.litChanged || r2.muts > 0;
        out.cause = !aim2.inView ? 'off screen (' + aim2.scroller + ')' : aim2.cover ? 'covered by ' + aim2.cover : !rd.clicked ? (out.byClick ? 'swallowed (no click reached it; el.click() works)' : 'swallowed and dead')
          : out.byClick ? 'the tap\'s click arrived but did nothing (el.click() works: a touch-path difference)' : 'dead (the click arrives, nothing happens: the handler)';
      }
      log(name, out.alive ? 'alive' : 'DEAD ', what, out.alive ? ((out.pChanged ? 'P ' : '') + (out.sChanged ? 'spec ' : '') + (out.litChanged ? 'lit ' : '') + (out.state ? '' : 'DOM only: ') + out.muts + ' DOM changes ' + (out.mutList[0] || '')) : out.cause);
      if (!out.alive) O.dead.push(out);
      return out;
    };

    if (ONLY !== 'cards') {
    // 1 the sheet's tabs
    const phTabs = await C.ev('[...document.querySelectorAll("#phTabs button")].map(b => b.dataset.t)');
    for (const t of phTabs.concat(['props'])) {
      const r = await press('document.querySelector("#phTabs button[data-t=' + t + ']")', 'sheet tab ' + t);
      r.ok = await C.ev('document.body.classList.contains("ph-' + t + '")');
      O.tabs.push(r);
      if (!r.ok) fail(name, 'the sheet tab ' + t + ' did not switch the sheet' + (r.cause ? ' (' + r.cause + ')' : ''));
    }
    // 1b LAB-SWAP (the user 26 Dec: "swap plaque and history in the lab UI"): the History tab shows the editor's history view, Edit's
    // plaque view shows the information panel under Edit's view bar, structure leaves it, and the test flight beside the tabs follows
    // the plaque's own row
    if (phTabs.includes('hist')) {
      const rh = await press('document.querySelector("#phTabs button[data-t=hist]")', 'sheet tab hist (the history view)');
      rh.ok = await C.ev('document.getElementById("edWrap").classList.contains("his") && __tap.vis(document.getElementById("edHistView"))');
      O.tabs.push(rh); if (!rh.ok) fail(name, 'the History tab did not show the history view' + (rh.cause ? ' (' + rh.cause + ')' : ''));
      const rp = await press('document.querySelector("#phTabs button[data-t=props]")', 'sheet tab props (back from history)');
      rp.ok = await C.ev('!document.getElementById("edWrap").classList.contains("his") && document.body.classList.contains("ph-props")');
      O.tabs.push(rp); if (!rp.ok) fail(name, 'Edit did not leave the history view' + (rp.cause ? ' (' + rp.cause + ')' : ''));
      const rq = await press('document.getElementById("edTabPlaque")', 'view plaque');
      rq.ok = await C.ev('document.body.classList.contains("ph-plq") && __tap.vis(document.getElementById("edInfo")) && __tap.vis(document.getElementById("edViewTabs")) && document.getElementById("edTabPlaque").classList.contains("on")');
      O.tabs.push(rq); if (!rq.ok) fail(name, 'the plaque view did not show the information panel under the view bar' + (rq.cause ? ' (' + rq.cause + ')' : ''));
      const fly = await C.ev('(() => { const r = document.getElementById("pqFlyRow"), b = document.getElementById("phFly"); return { row: !!r && !r.hidden, btn: !!b && __tap.vis(b) }; })()');
      if (fly.row !== fly.btn) fail(name, 'the test flight beside the tabs does not follow the plaque\'s row (row ' + fly.row + ', button ' + fly.btn + ')');
      const rs = await press('document.getElementById("edTabShape")', 'view structure (out of the plaque)');
      rs.ok = await C.ev('!document.body.classList.contains("ph-plq") && document.getElementById("edTabShape").classList.contains("on")');
      O.tabs.push(rs); if (!rs.ok) fail(name, 'structure did not leave the plaque' + (rs.cause ? ' (' + rs.cause + ')' : ''));
    }
    // 2 the editor's views, and 3 each view's controls
    // (LAB-HIST, the user 24 Dec: the history view in the hidden Wear tab's place - its tab switches it; its lines are not tapped
    // here, a tap jumps the design back)
    const VIEWS = [['shape', 'edTabShape', ''], ['finish', 'edTabFinish', 'fin'], ['design', 'edTabDesign', 'des'], ['wear', 'edTabWear', 'wea'], ['history', 'edTabHist', 'his']];
    const order = [VIEWS[1], VIEWS[3], VIEWS[4], VIEWS[2], VIEWS[0]];   // away from the view the build opened on first
    for (const [v, id, cls] of order) {
      if (!(await C.ev('__tap.vis(document.getElementById("' + id + '"))'))) { O.views.push({ what: 'view ' + v, hidden: true }); log(name, 'hidden', 'view ' + v); continue; }
      const r = await press('document.getElementById("' + id + '")', 'view ' + v);
      r.ok = await C.ev('(() => { const t = document.getElementById("' + id + '"), w = document.getElementById("edWrap"); if (!t || !w || !t.classList.contains("on")) return false;' +
        ' return ["fin", "wea", "des", "his"].every(c => w.classList.contains(c) === (c === ' + JSON.stringify(cls) + ')); })()');
      O.views.push(r);
      if (!r.ok) fail(name, 'the view tab ' + v + ' did not switch the view' + (r.cause ? ' (' + r.cause + ')' : ''));
      // the view's controls
      if (!r.ok && !SWEEP) continue;
      if (v === 'history') { O.chips[v] = []; continue; }
      const list = await C.ev('__tap.pick("#edProps", ' + (SWEEP ? 40 : PER) + ', ' + JSON.stringify(SKIP.source) + ')');
      const res = [];
      for (const c of list) {
        if (c.on) { res.push({ what: c.label, skipped: 'already on' }); continue; }
        if (!(await C.ev('!!__tap.find("#edProps", ' + JSON.stringify(c.label) + ')'))) { res.push({ what: c.label, skipped: 'gone (an earlier tap rebuilt the panel)' }); continue; }
        const rr = await press('__tap.find("#edProps", ' + JSON.stringify(c.label) + ')', v + ' · ' + c.label);
        res.push(rr);
        if (!SWEEP && res.filter(x => x.state).length >= 2) break;
      }
      O.chips[v] = res;
      if (v === 'finish' && r.ok && !res.some(x => x.state))
        fail(name, 'no tapped control in ' + v + ' changed the aeroplane (' + res.length + ' tried' + (res.length ? ': ' + res.map(x => x.what + (x.cause ? ' [' + x.cause + ']' : '')).join(', ') : '') + ')');
    }
    // 3b the doors that switch the view by themselves (design_flow, new_plane, ref_wizard, the bench: window.EDITOR_SET_VIEW)
    O.setView = await C.ev('(() => { const w = document.getElementById("edWrap"), out = {}; if (typeof window.EDITOR_SET_VIEW !== "function") return { missing: true };' +
      ' for (const [v, id, cls] of ' + JSON.stringify(VIEWS) + ') { let threw = null; try { window.EDITOR_SET_VIEW(v); } catch (e) { threw = String(e.message || e); }' +
      ' const t = document.getElementById(id); out[v] = { threw, ok: !threw && !!t && t.classList.contains("on") && ["fin", "wea", "des", "his"].every(c => w.classList.contains(c) === (c === cls)) }; } return out; })()');
    log(name, 'EDITOR_SET_VIEW', JSON.stringify(O.setView));
    if (O.setView.missing) fail(name, 'window.EDITOR_SET_VIEW is gone');
    else for (const v in O.setView) if (!O.setView[v].ok) fail(name, 'EDITOR_SET_VIEW(' + v + ') did not switch the view' + (O.setView[v].threw ? ' (threw ' + O.setView[v].threw + ')' : ''));
    // 4 a slider's knob, in Wear (its controls are sliders) and in Shape: a finger dragged right moves the value
    O.knob = {};
    for (const [v, id] of [['wear', 'edTabWear'], ['shape', 'edTabShape']]) {
      // (LAB-HIST 2: the Workshop hides the Wear tab - a tap on it does nothing. Before LAB-HIST the row passed only because the
      // EDITOR_SET_VIEW loop above ended on wear; it now ends on history. A hidden tab's view opens by the door its own path uses
      // (EDITOR_SET_VIEW: the broken airframe's repair opens Wear so), and the row checks it did)
      if (await C.ev('__tap.vis(document.getElementById("' + id + '"))')) await press('document.getElementById("' + id + '")', 'view ' + v + ' (for its knob)');
      else {
        const cls = { wear: 'wea', shape: '' }[v];
        const ok = await C.ev('(() => { if (typeof window.EDITOR_SET_VIEW !== "function") return false; window.EDITOR_SET_VIEW(' + JSON.stringify(v) + '); const w = document.getElementById("edWrap");' +
          ' return !!w && ["fin", "wea", "des", "his"].every(c => w.classList.contains(c) === (c === ' + JSON.stringify(cls) + ')); })()');
        log(name, ok ? 'opened' : 'NOT OPENED', 'view ' + v + ' by EDITOR_SET_VIEW (its tab is hidden here)');
        if (!ok) { O.knob[v] = { missing: true, hiddenTab: true }; fail(name, 'the view ' + v + ' (its tab hidden) did not open by EDITOR_SET_VIEW'); continue; }
        await frames(2);
      }
      const k = await C.ev('(() => { const rows = [...document.querySelectorAll("#edRows .r.phSlider")].filter(r => { const g = r.querySelector("input[type=range]"), k = r.querySelector(".phKnob"); return g && k && !k.hidden && !g.disabled && __tap.vis(k); });' +
        ' const fr = r => { const g = r.querySelector("input[type=range]"); return (g.value - g.min) / (g.max - g.min); };' +
        ' const r = rows.find(r => fr(r) > 0.2 && fr(r) < 0.8) || rows.find(r => fr(r) < 0.8);' +
        ' if (!r) return null; __tap.el = r.querySelector(".phKnob"); const a = __tap.aim(__tap.el); const g = r.querySelector("input[type=range]"); __tap.range = g; return Object.assign(a, { key: g.id ? g.id.replace(/^p_/, "") : (r.querySelector(".k") || r).textContent.trim().slice(0, 30), v: +g.value }); })()');
      if (!k) { O.knob[v] = { missing: true }; fail(name, 'no slider knob on screen in ' + v); continue; }
      await frames(1);
      const a = await C.ev('__tap.aim(__tap.el)');
      await C.ev('__tap.arm(__tap.el)');
      const t0 = Date.now() / 1000;
      await C.cmd('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a.x, y: a.y, id: 0 }], timestamp: t0 });
      for (let i = 1; i <= 8; i++) { await C.cmd('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a.x + 6 * i, y: a.y, id: 0 }], timestamp: t0 + 0.04 * i }); await sleep(40); }
      await C.cmd('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [], timestamp: t0 + 0.4 });
      await sleep(900); await frames(2);
      const v1 = await C.ev('(() => { const g = __tap.range; return g && g.isConnected ? +g.value : null; })()');
      const rd = await C.ev('__tap.read(__tap.el)');
      O.knob[v] = { key: k.key, v0: k.v, v1, pChanged: rd.pChanged, sChanged: rd.sChanged, cover: a.cover, ok: v1 != null && v1 !== k.v && (rd.pChanged || rd.sChanged) };
      log(name, O.knob[v].ok ? 'alive' : 'DEAD ', v + ' knob ' + k.key, k.v, '->', v1, rd.pChanged ? 'P changed' : rd.sChanged ? 'spec changed' : 'P and spec same', a.cover ? 'covered by ' + a.cover : '');
      if (!O.knob[v].ok) fail(name, 'a finger on the knob of ' + k.key + ' (' + v + ') did not move it' + (rd.pChanged || rd.sChanged ? '' : ' into the aeroplane') + (a.cover ? ' (covered by ' + a.cover + ')' : ''));
    }
    // 5 the top bar: every button reacts (a second tap puts a flyout away again)
    const bar = await C.ev('[...document.querySelectorAll("#edQuick > *")].map((b, i) => ({ i, q: b.dataset.q || "", label: __tap.label(b), vis: __tap.vis(b) }))');
    for (const b of bar) {
      if (!b.vis) { O.bar.push({ what: 'bar ' + (b.q || b.label), hidden: true }); continue; }
      if (SKIP.test(b.q) && !/^(undo|redo)$/.test(b.q)) { O.bar.push({ what: 'bar ' + (b.q || b.label), skipped: 'leaves the garage / file' }); continue; }
      const r = await press('document.querySelectorAll("#edQuick > *")[' + b.i + ']', 'bar ' + (b.q || b.label));
      O.bar.push(r);
      // undo / redo with nothing to undo are allowed to be still; every other entry must answer
      if (!r.alive && !/^(undo|redo)$/.test(b.q)) fail(name, 'the top bar\'s ' + (b.q || b.label) + ' did nothing (' + r.cause + ')');
      if (r.alive) {   // put away what it opened (a flyout, a card): Escape, then any close
        await C.cmd('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
        await C.cmd('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
        await C.ev('(() => { for (const x of document.querySelectorAll(".dfClose, .npCancel, #edPopCard .x, .bbClose")) try { if (__tap.vis(x)) x.click(); } catch (e) {} return 1; })()');
        await sleep(300);
      }
    }
    }
    // 6 THE FLOATING CARDS sit where a finger is not (A0 / * Garage, 7 Dec: on the phone --ws-left stays at the desktop's
    //   320 px while the view starts at x = 0, so a card at calc(var(--ws-left) + N) lands on the sheet and its tab bar).
    //   In portrait and in landscape: the bench's run and award cards in the SHEET (G3060), the music's now-playing line
    //   the update pill and the bug pill in the VIEW (#c's box); none of them over the tab bar (#phTabs), none on another
    if (CARDS) O.cards = await cards(C, frames, fail, name);
    O.errors = exc().slice(0, 10);
    if (exc().length) fail(name, exc().length + ' page error(s): ' + exc()[0]);
    // the phone's programs compile (8 Dec: the glass's rain block read aeroRainD on the lite tier, where the weather prelude
    // that declares it is not injected - no glass drawn on a phone; three.js logs it as a console error, never a throw)
    O.shaders = rig.errors.filter(e => /^ERR /.test(e) && /Shader Error|not compiled|Program Info Log|undeclared identifier|ERROR: \d+:\d+/.test(e)).map(e => e.slice(0, 300));
    if (O.shaders.length) fail(name, O.shaders.length + ' shader program(s) did not compile: ' + (O.shaders[0].match(/ERROR: \d+:\d+:[^\n]*/) || [O.shaders[0].slice(0, 160)])[0]);
  } finally {
    await rig.close();
  }
  return O;
}

// the floating cards' places, in both orientations (step 6 above)
async function cards(C, frames, fail, name) {
  const out = {};
  // make every card exist and show: the bench's own two (bench.js builds them hidden), the music's line through its own
  // door (a station switch), the update pill through its own render (a newer build on the server)
  await C.ev(`(() => {
    for (const id of ['bRun', 'bAward']) { const e = document.getElementById(id); if (e) { e.hidden = false; if (!e.textContent.trim()) e.textContent = 'probe'; } }
    try { const m = window.AUDIO_MUSIC; if (m && m.setStation) m.setStation(m.station === 'jazz' ? 'lofi' : 'jazz'); } catch (e) {}
    try { const u = window.UPDATE_NOW; if (u) { u.state.build = u.state.build || 'a'; u.state.server = 'zz-probe'; u.render(); } } catch (e) {}
    return 1; })()`);
  for (const [o, w, h] of [['portrait', SIZE[0], SIZE[1]], ['landscape', SIZE[1], SIZE[0]]]) {
    await C.cmd('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: DPR, mobile: true,
      screenOrientation: o === 'portrait' ? { type: 'portraitPrimary', angle: 0 } : { type: 'landscapePrimary', angle: 90 } });
    await sleep(700); await frames(3);
    const r = await C.ev(`(() => {
      const R = e => { const b = e.getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom) }; };
      const V = R(document.getElementById('c')), tb = document.getElementById('phTabs'), TB = tb ? R(tb) : null;
      const land = innerWidth > innerHeight;
      // the sheet: under the view in portrait, beside it in landscape
      const S = land ? { l: V.r, t: 0, r: innerWidth, b: innerHeight } : { l: 0, t: V.b, r: innerWidth, b: innerHeight };
      const inside = (a, z) => a.l >= z.l - 2 && a.t >= z.t - 2 && a.r <= z.r + 2 && a.b <= z.b + 2;
      const meets = (a, z) => !!z && a.l < z.r - 1 && a.r > z.l + 1 && a.t < z.b - 1 && a.b > z.t + 1;
      const o = { view: V, tabs: TB, cards: {} };
      for (const [id, zone] of [['bRun', 'sheet'], ['bAward', 'sheet'], ['musicNow', 'view'], ['updNow', 'view'], ['bugPill', 'view']]) {
        const e = document.getElementById(id);
        if (!e) { o.cards[id] = { absent: true }; continue; }
        const cs = getComputedStyle(e);
        if (e.hidden || cs.display === 'none') { o.cards[id] = { hidden: true }; continue; }
        const a = R(e), Z = zone === 'view' ? V : S;
        o.cards[id] = { zone, rect: a, inZone: inside(a, Z), overTabs: meets(a, TB), onScreen: a.l >= -1 && a.r <= innerWidth + 1 && a.t >= -1 && a.b <= innerHeight + 1 };
      }
      // no card on another in the view (the bug pill stays up the whole time: a tap on one would land on the other)
      const VC = ['musicNow', 'updNow', 'bugPill'].filter(k => o.cards[k] && o.cards[k].rect);
      for (const k of VC) o.cards[k].under = VC.filter(j => j !== k && VC.indexOf(j) > VC.indexOf(k) && meets(o.cards[k].rect, o.cards[j].rect));
      return o; })()`);
    out[o] = r;
    for (const id in r.cards) {
      const c = r.cards[id];
      if (c.absent || c.hidden) { log(name, o, id, c.absent ? 'absent' : 'hidden'); continue; }
      const bad = [!c.inZone && 'outside the ' + c.zone, c.overTabs && 'over the tab bar', !c.onScreen && 'off the screen',
        c.under && c.under.length && 'under #' + c.under.join(', #')].filter(Boolean);
      log(name, o, id, JSON.stringify(c.rect), bad.length ? 'BAD ' + bad.join(', ') : 'in the ' + c.zone);
      if (bad.length) fail(name, o + ': the card #' + id + ' sits ' + bad.join(', ') + ' (' + JSON.stringify(c.rect) + '; view ' + JSON.stringify(r.view) + ')');
    }
  }
  await C.cmd('Emulation.setDeviceMetricsOverride', { width: SIZE[0], height: SIZE[1], deviceScaleFactor: DPR, mobile: true });
  await C.ev(`(() => { for (const id of ['bRun', 'bAward']) { const e = document.getElementById(id); if (e) e.hidden = true; } return 1; })()`);
  return out;
}

main().catch(e => { console.log('FAIL ' + (e && e.stack || e)); console.log('GATE PHONETAP: FAIL'); process.exit(1); });
