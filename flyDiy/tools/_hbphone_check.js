#!/usr/bin/env node
// _hbphone_check.js - GATE HBPHONE: THE PHONE NEVER STAYS ON THE LOADING SCREEN, WITH OR WITHOUT THE HANDBOOK
// (HANDBOOK-7, 23 Dec 2026, * Planes · fleet fixes).
//
// The user, 18 Dec (HOTFIX 201 took the handbook off): "The loading screens aren't OK yet, and the phone interface is
// stuck on it." The handbook comes back (the user, 23 Dec: "The lab could also use the tutorial animations when
// loading"), so this boots the REAL phone garage (?profile=phone, the shared page rig tools/page_rig.js: its server, its
// Chrome by its own PID tree, a fresh profile, mobile metrics and a touch screen, SwiftShader - no timing here) and holds,
// per case, on a fresh page:
//   1. the loading screen LIFTS: BOOT.state 'gone' and the garage up within the cap (the rig throws "stuck" otherwise);
//   2. nothing of it stays over the garage: #boot and #bootHb hidden / out of the way, and at every point of a 5 x 7 grid
//      over the screen the topmost element is not inside #boot;
//   3. a REAL TOUCH (CDP Input.dispatchTouchEvent: the browser makes the pointer events and the click) on the garage's
//      Finish tab reaches it;
// and the handbook's own part:
//   on    the file arrives: a chapter shows over the loading screen BEFORE it lifts (else this proves nothing), a tap on
//         the picker's 'next' during the loading does not hold it, every chapter dealt on the phone is a 'build' one
//         (the Lab: FLYDIY_MODE 'garage'), and after the lift nothing of the handbook is left;
//   miss  the file 404s: no chapter, the screen lifts as without the handbook;
//   slow  the file is held 40 s (it lands after the loading): the screen lifts without waiting; when it lands, nothing
//         shows over the garage;
//   throw the file throws as it runs: the screen lifts, no chapter;
//   off   the lessons hidden (flydiy.hb.off = '1'): no request for the file, 'show lessons' shown while loading and gone
//         with the screen.
//
//   node tools/_hbphone_check.js [--cases on,miss,slow,throw,off] [--size 844x390] [--dpr 2] [--secs 900]
//        [--root <repo>] [--page index.html] [--json <file>]
//   --root: another checkout (e.g. an older build, to compare); its index.html is what is booted.
'use strict';
const fs = require('fs'), path = require('path');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] != null && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const FLY = path.resolve(__dirname, '..');
const ROOT = path.resolve(opt('root', path.join(FLY, '..')));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const T0 = Date.now(), T = () => ((Date.now() - T0) / 1000).toFixed(1);
const log = (...a) => console.log('[' + T() + 's]', ...a);
const SIZE = opt('size', '844x390').split('x').map(Number);   // a phone held sideways (the phone's way, WS-097)
const DPR = +opt('dpr', '2');
const SECS = +opt('secs', '900');
const CASES = opt('cases', 'on,miss,slow,throw,off').split(',');
const HOLD_MS = 40000;

// the handbook file's fate, set before the page's own scripts run (page_rig init = addScriptToEvaluateOnNewDocument):
// the build's inline `window.FLYDIY_HB_SRC = '...'` goes through this setter
const initFor = c => {
  const src = c === 'miss' ? "'handbook.missing0.js'" : c === 'throw' ? "'data:text/javascript,throw new Error(\"HBPHONE: the handbook file throws\")'" : 'v';
  return '(function(){var hb=null;try{Object.defineProperty(window,"FLYDIY_HB_SRC",{configurable:true,get:function(){return hb;},set:function(v){hb=' + src + ';}});}catch(e){}' +
    (c === 'slow' ? 'var ap=Node.prototype.appendChild;Node.prototype.appendChild=function(n){if(n&&n.tagName==="SCRIPT"&&/handbook\\./.test(n.src||"")){var self=this;window.__hbHeld=Date.now();setTimeout(function(){window.__hbLanded=Date.now();ap.call(self,n);},' + HOLD_MS + ');return n;}return ap.call(this,n);};' : '') +
    // what the loading screen did, for the record: every chapter shown (the host's page gets children), polled
    'window.__hb={seen:[],chap:0,stateAtChap:null};setInterval(function(){try{var h=document.getElementById("bootHb");var on=!!(h&&!h.hidden&&h.querySelector(".bootHbPage *"));' +
    'var id=window.BOOT&&BOOT.hb&&BOOT.hb.current&&BOOT.hb.current();if(on){window.__hb.chap++;if(window.__hb.stateAtChap==null)window.__hb.stateAtChap=BOOT.state;}' +
    'if(id&&window.__hb.seen.indexOf(id)<0)window.__hb.seen.push(id);}catch(e){}},250);' +
    'window.__hbClicks=[];document.addEventListener("click",function(e){var t=e.target,a=[];for(var x=t;x&&x.nodeType===1&&a.length<5;x=x.parentNode)a.push(x.id||x.className||x.nodeName);window.__hbClicks.push(a.join("<"));},true);' +
    '})();';
};

async function one(c, fail) {
  const O = { case: c, ok: true };
  const bad = why => { O.ok = false; fail(c, why); };
  const rig = await require('./page_rig.js').start({ name: 'HBPHONE ' + c, repo: ROOT, page: opt('page', 'index.html'),
    size: SIZE, q: 'profile=phone&day=afternoon&idle=0&update=1', needGpu: false, soft: true, cap: SECS, touch: true, boot: SECS - 60,
    metrics: { width: SIZE[0], height: SIZE[1], deviceScaleFactor: DPR, mobile: true },
    seed: c === 'off' ? { 'flydiy.hb.off': '1' } : undefined,
    init: initFor(c),
    // DURING THE LOADING (before the rig's own boot wait): the handbook's part, and a tap on its picker
    onNavigate: async r => {
      const t0 = Date.now(); let tapped = false;
      for (;;) {
        let s = null; try { s = await r.J('({b: window.BOOT ? BOOT.state : null, chap: window.__hb ? __hb.chap : 0, show: (function(){var b=document.getElementById("bootHbShow");return !!(b&&!b.hidden&&b.offsetWidth);})(), nx: (function(){var n=document.querySelector("#bootHbPick .hbNext");if(!n||!n.offsetWidth)return null;var q=n.getBoundingClientRect();return [q.left+q.width/2,q.top+q.height/2];})()})'); } catch (e) { s = null; }
        if (s) {
          if (s.show) O.showSeen = true;
          if (s.nx && !tapped && s.b !== 'gone') {   // the picker's next, by a finger: it must not hold the load
            tapped = true; O.tappedPicker = true;
            await r.cmd('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: s.nx[0], y: s.nx[1], id: 0, radiusX: 4, radiusY: 4, force: 1 }] });
            await r.cmd('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          }
          if (s.b === 'gone') break;
        }
        if (Date.now() - t0 > (SECS - 90) * 1000) break;   // the rig's own wait names it stuck
        await sleep(500);
      }
    },
    log: s => log(s) });
  const ev = (e, ms) => rig.ev(e, ms);
  const until = async (what, expr, cap, every = 1000) => {
    const t0 = Date.now();
    for (;;) { let v = null; try { v = await ev(expr, 60000); } catch (e) { v = null; } if (v) return true; if (Date.now() - t0 > cap * 1000) return false; await sleep(every); }
  };
  try {
    O.liftS = +T();
    const up = await until('the garage', '!!(window.BOOT && BOOT.state === "gone" && BOOT.set === "garage" && window.CAGE_UI && window.GARAGE_SPEC && document.getElementById("edTabFinish"))', 240, 2000);
    if (!up) { bad('the loading screen lifted but the garage never came up: ' + JSON.stringify(await rig.why().catch(() => null))); return O; }
    await ev('(() => { for (const x of document.querySelectorAll(".dfClose, .npCancel")) try { x.click(); } catch (e) {} return 1; })()');
    if (c === 'slow') {   // the file lands after the loading: wait for it, then the garage must be as before
      const landed = await until('the held file', '!!window.__hbLanded && (Date.now() - window.__hbLanded > 4000)', (HOLD_MS + 60000) / 1000, 1000);
      O.heldThenLanded = landed;
      if (!landed) bad('the held handbook file was never asked for or never landed (the case proves nothing)');
      else O.landedAfterLift = await ev('window.__hbLanded > 0 && BOOT.state === "gone"');
    }
    await rig.frames(10);
    // the lift ENDS with the boot's own fade: style.css #boot opacity .6 s, boot.js hide() sets hidden 700 ms after 'gone' - judged once that
    // fade had its time (up to 3 s), not inside it (REDS c1 on the 1060: "boot gone after 14 s" then "#boot still shows" in the same second);
    // a boot that stays up is red as before, with its class / hidden / opacity and the seconds since its lift
    O.fadeEnded = await until('the boot\'s fade', '(() => { const b = document.getElementById("boot"); if (!b || b.hidden || !b.isConnected) return true; const c = getComputedStyle(b); return c.display === "none" || c.visibility === "hidden" || +c.opacity === 0; })()', 3, 250);
    if (!O.fadeEnded) O.bootLeft = await ev('(() => { const b = document.getElementById("boot"), c = b && getComputedStyle(b); return b ? { cls: b.className, hidden: b.hidden, opacity: c.opacity, display: c.display, state: window.BOOT && BOOT.state } : null; })()').catch(() => null);
    const R = await rig.J(`(() => {
      const b = document.getElementById('boot'), h = document.getElementById('bootHb'), show = document.getElementById('bootHbShow');
      const gone = el => !el || el.hidden || !el.isConnected || getComputedStyle(el).display === 'none' || getComputedStyle(el).visibility === 'hidden' || +getComputedStyle(el).opacity === 0;
      const over = [];
      for (let i = 0; i < 5; i++) for (let j = 0; j < 7; j++) {
        const x = Math.round((j + 0.5) * innerWidth / 7), y = Math.round((i + 0.5) * innerHeight / 5), e = document.elementFromPoint(x, y);
        if (e && b && b.contains(e)) over.push([x, y, (e.id || e.className || e.nodeName) + '']);
      }
      const all = (window.BOOT && BOOT.hb && BOOT.hb.all) || window.HANDBOOK_PAGES || [], topic = {}; for (const p of all) topic[p.id] = p.topic;
      const ft = document.getElementById('edTabFinish'), q = ft && ft.getBoundingClientRect();
      return { boot: window.BOOT && BOOT.state, bootGone: gone(b), hbGone: gone(h), showGone: gone(show), over, hb: window.__hb,
        topics: (window.__hb.seen || []).map(id => id + ':' + topic[id]), inLab: !!(window.BOOT && BOOT.hb && BOOT.hb.inLab && BOOT.hb.inLab()),
        deck: window.BOOT && BOOT.hb && BOOT.hb.pages ? BOOT.hb.pages.map(p => p.topic).filter((v, i, a) => a.indexOf(v) === i) : null,
        hbReq: performance.getEntriesByType('resource').filter(r => /handbook\\.[0-9a-f]{8}\\.js/.test(r.name)).length, hbLoaded: !!window.HANDBOOK,
        finish: q && q.width ? [q.left + q.width / 2, q.top + q.height / 2] : null };
    })()`);
    O.state = R;
    if (!R.bootGone) bad('#boot still shows after the lift (and its fade) ' + JSON.stringify(O.bootLeft || null));
    if (!R.hbGone) bad('#bootHb still shows after the lift');
    if (!R.showGone) bad("'show lessons' still shows after the lift");
    if (R.over.length) bad('the loading screen still covers the garage at ' + R.over.length + ' of 35 points: ' + JSON.stringify(R.over.slice(0, 5)));
    // the real touch on the garage
    if (!R.finish) bad('no Finish tab to tap'); else {
      await ev('window.__hbClicks.length = 0, 1');
      await rig.cmd('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: R.finish[0], y: R.finish[1], id: 0, radiusX: 4, radiusY: 4, force: 1 }] });
      await rig.cmd('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await sleep(400);
      O.tap = await rig.J('window.__hbClicks');
      if (!(O.tap || []).some(s => /edTabFinish/.test(s))) bad('a touch on the garage\'s Finish tab did not reach it: ' + JSON.stringify(O.tap));
    }
    // the handbook's part
    if (c === 'on') {
      if (!(R.hb && R.hb.chap > 0)) bad('no chapter showed during the loading (the file arrived?' + (R.hbLoaded ? ' yes' : ' no') + ') - the case proves nothing');
      else if (R.hb.stateAtChap === 'gone') bad('the first chapter showed only after the screen lifted');
      if (!O.tappedPicker) bad("the picker's next never stood on the loading screen to be tapped");
      if (R.topics.some(t => !/:build$/.test(t))) bad('the phone (the Lab) was dealt a chapter that is not a building one: ' + R.topics.join(' '));
      if (!R.inLab || JSON.stringify(R.deck) !== '["build"]') bad('the phone is not dealt the Lab\'s deck (inLab ' + R.inLab + ', topics in the deck ' + JSON.stringify(R.deck) + ')');
    }
    if ((c === 'miss' || c === 'throw') && R.hb && R.hb.chap > 0) bad('a chapter showed although the handbook file ' + (c === 'miss' ? 'is missing' : 'throws'));
    if (c === 'slow' && R.hb && R.hb.chap > 0) bad('the late file put a chapter on screen (' + R.hb.chap + ' polls) - over the garage');
    if (c === 'off') {
      if (R.hbReq) bad('the handbook file was asked for although the lessons are hidden (' + R.hbReq + ' requests)');
      if (!O.showSeen) bad("'show lessons' never showed on the loading screen while the lessons were hidden");
      if (R.hb && R.hb.chap > 0) bad('a chapter showed although the lessons are hidden');
    }
    O.errors = rig.errors.filter(e => /^EXC /.test(e) && !/HBPHONE: the handbook file throws/.test(e)).slice(0, 5);
    if (O.errors.length) bad('page exceptions: ' + O.errors.join(' | ').slice(0, 300));
    log(c, O.ok ? 'ok' : 'FAIL', JSON.stringify({ chap: R.hb && R.hb.chap, seen: R.topics, over: R.over.length, tap: O.tap }));
  } finally { await rig.close(); }
  return O;
}

(async () => {
  const R = { size: SIZE, root: ROOT, cases: [], fails: [] };
  const fail = (c, why) => { R.fails.push(c + ': ' + why); log('FAIL', c + ':', why); };
  for (const c of CASES) {
    const o = await one(c, fail).catch(e => { fail(c, 'the run threw (a phone STUCK on the loading screen reads as the rig\'s boot timeout): ' + String(e && e.message || e).slice(0, 300)); return { case: c, error: String(e && e.message || e) }; });
    R.cases.push(o);
  }
  R.secs = +T();
  if (opt('json')) fs.writeFileSync(opt('json'), JSON.stringify(R, null, 1));
  console.log('HBPHONE ' + JSON.stringify(R.cases.map(o => ({ case: o.case, ok: o.ok, err: o.error }))));
  console.log('GATE HBPHONE: ' + (R.fails.length ? 'FAIL (' + R.fails.length + ')' : 'PASS'));
  process.exit(R.fails.length ? 1 : 0);
})();
