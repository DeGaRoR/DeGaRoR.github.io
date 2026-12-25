// hb_loader.js - THE HANDBOOK'S DOOR IN THE PAGE (HANDBOOK-5, 20 Dec; A0: index.html at 7.03 MiB gzipped against
// GATE MEDIA's 7, "move the lessons out of the page"; the user: include them "only if we confirm they don't make the
// loadings longer").
//
// The handbook (the kit handbook.js, the chapters page*.js, the hook boot_hb.js) is NOT in index.html: tools/build.js
// writes it beside the page as handbook.<h8>.js (h8: the sha of its bytes; sw.js keeps this build's name cache-first and
// sweeps the others), and this file, inlined right after boot.js, asks for it with an ASYNC script tag:
//   - nothing waits for it: the loading picture and the full progress are boot.js's, at once; the lesson comes in when
//     its file and its pictures are there (boot_hb.js joins the screen showing, or does nothing if none is). A file
//     that is slow, missing or offline leaves the normal screen: no error on screen, no wait;
//   - the lessons hidden (flydiy.hb.off = '1', HANDBOOK-4): NO REQUEST. This file holds the 'show lessons' button and
//     BOOT.hb.setOff (the graphics menu's 'lessons' row calls it) until one of them asks: then the file is fetched;
//   - ?handbook=0, a page without the boot screen's UI (GATE UISMOKE's vm) or without #bootHb: nothing.
// dev.html does not carry this file: it tags the handbook's sources one by one (they run in order, at once).
// window.FLYDIY_HB_SRC (the built file's name) is set by the build just ahead of this file.
(function () {
  'use strict';
  var W = typeof window !== 'undefined' ? window : null, doc = typeof document !== 'undefined' ? document : null;
  var B = W && W.BOOT, SRC = W && W.FLYDIY_HB_SRC;
  if (!B || !B.hasUI || !SRC || !doc || !doc.getElementById || !doc.createElement) return;
  try { if (/[?&]handbook=0\b/.test(W.location.search)) return; } catch (e) {}
  var host = doc.getElementById('bootHb'), boot = doc.getElementById('boot');
  if (!host || !boot) return;
  var OKEY = 'flydiy.hb.off', store = null, asked = false;
  try { store = W.localStorage; } catch (e) {}
  var hid = false; try { hid = !!store && store.getItem(OKEY) === '1'; } catch (e) {}

  // the one request: an async tag (it runs when it arrives, whatever the boot is doing); a failure is a console line
  function load() {
    if (asked || (B.hb && !B.hb.stub)) return;
    asked = true;
    var s = doc.createElement('script'); s.async = true; s.src = SRC;
    s.onload = function () {
      // sw.js keeps it for the next (offline) boot - the fetch rule caches it on the way through; this word covers a
      // page the worker did not control yet
      try { if (W.navigator.serviceWorker) W.navigator.serviceWorker.ready.then(function (r) { if (r.active) r.active.postMessage({ flydiy: 'handbook', src: SRC }); }); } catch (e) {}
    };
    s.onerror = function () { asked = false; try { console.warn('handbook: ' + SRC + ' did not load (the loading screen stays as it is)'); } catch (e) {} };
    (doc.head || doc.body || boot).appendChild(s);
  }
  W.FLYDIY_HB_LOAD = load;
  if (!hid) { load(); return; }

  // HIDDEN: the file is not asked for. The choice's two doors live here until it is: 'show lessons' on the loading
  // screen (boot_hb.js takes this same button over when its file runs) and BOOT.hb.setOff (the menu's row)
  var back = doc.createElement('button'); back.type = 'button'; back.id = 'bootHbShow'; back.textContent = 'show lessons'; back.hidden = true;
  if (host.after) host.after(back); else host.parentNode.insertBefore(back, host.nextSibling);
  var up = function () { return B.state !== 'gone' && !boot.hidden && !(boot.classList && boot.classList.contains('gone')); };
  B.onShow = function (set) { back.hidden = !hid || set === 'settings'; };
  B.onHide = function () { back.hidden = true; };
  function setOff(v, fromMenu) {
    v = !!v; if (v === hid) return hid;
    hid = v;
    try { if (store) { if (v) store.setItem(OKEY, '1'); else store.removeItem(OKEY); } } catch (e) {}
    back.hidden = !(v && up() && B.set !== 'settings');
    if (!v) load();   // shown again: the file now (its hook joins the screen if one is up)
    if (!fromMenu && W.GFX && W.GFX.set) { try { W.GFX.set('lessons', v ? 'off' : 'on'); } catch (e) {} }
    return hid;
  }
  back.addEventListener('click', function () { setOff(false); });
  B.hb = { stub: true, setOff: setOff, off: function () { return hid; }, load: load };
  if (up() && B.set !== 'settings') back.hidden = false;
})();
