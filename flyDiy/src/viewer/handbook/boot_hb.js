// boot_hb.js - THE BUILDER'S HANDBOOK ON THE LOADING SCREEN (BUILDERS-HANDBOOK-1, 2026-12-16)
//
// The user's brief: "Screens that could be shown during loading, explaining the basics of airplane design ... for
// people who try to get an airplane off the ground, rather than studying aerodynamics." It takes the place of the
// carousel's cards, hidden since G3589 ("we'll redo that properly at some point").
//
// Evaluated in its own inline block right after boot.js's (window.BOOT), so a fault here never touches the boot.
// window.HANDBOOK is the page kit (handbook.js), window.HANDBOOK_PAGES the chapters (page*.js, each pushes its own),
// each a stand-alone loop of CSS animations (transform and opacity only: the compositor plays them while a build
// step holds the main thread). What this file does:
//   - each time the screen comes up (BOOT.onShow; the page's first screen at once), it shows ONE chapter: a random
//     one this browser has not seen yet (flydiy.hb.seen; all seen -> the list starts over). A chapter counts as seen
//     once it was on screen for MIN_MS, or picked by hand;
//   - the picker (#bootHbPick, bottom right): the previous / next chapter, the chapter's number and topic;
//   - the screen lifts (BOOT.onHide): the chapter is taken out of the page, so nothing animates under the game;
//   - while a chapter shows, #boot carries .hbOn: the progress is ONE line (the user, 16 Dec: "keep only the global
//     bar, not the detailed bars. Ensure you keep showing progress when loading, feedback about activity is
//     important, but in a single line") - handbook.css hides #bootWhy, #bootTick, the shaders' block and the card.
// The pictures are media/handbook/<name>.webp (the pages name them bare); only the shown chapter's are fetched,
// when it is drawn. Not on the settings screen (a few seconds, the pictures of the scene stay).
// Off with ?handbook=0 (and in GATE UISMOKE's vm, which has no #bootHb).
(function () {
  'use strict';
  const W = typeof window !== 'undefined' ? window : null;
  const doc = typeof document !== 'undefined' ? document : null;
  const B = W && W.BOOT, K = W && W.HANDBOOK, PAGES = (W && Array.isArray(W.HANDBOOK_PAGES)) ? W.HANDBOOK_PAGES : [];
  const $ = id => (doc && doc.getElementById) ? doc.getElementById(id) : null;
  const host = $('bootHb'), boot = $('boot');
  let off = false; try { off = /[?&]handbook=0\b/.test(W.location.search); } catch (e) {}
  if (!B || !B.hasUI || !K || !host || !boot || !PAGES.length || off) return;

  const BASE = 'media/handbook/', SKEY = 'flydiy.hb.seen', MIN_MS = 8000;
  const now = () => ((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now());
  let store = null; try { store = W.localStorage; } catch (e) {}
  const seenList = () => { try { const v = JSON.parse((store && store.getItem(SKEY)) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
  const markSeen = id => { const s = seenList(); if (s.indexOf(id) < 0) { s.push(id); try { if (store) store.setItem(SKEY, JSON.stringify(s)); } catch (e) {} } };

  host.innerHTML = '<div class="bootHbPage"></div><div id="bootHbPick"><button type="button" class="hbPrev" aria-label="previous chapter">&#8249;</button>' +
    '<span class="hbWhich"><span class="hbTopic"></span><span class="hbN"></span></span><button type="button" class="hbNext" aria-label="next chapter">&#8250;</button></div>';
  const pageEl = host.firstElementChild, topic = host.querySelector('.hbTopic'), count = host.querySelector('.hbN');
  let cur = -1, shownAt = 0, manual = false;

  // the chapter on screen long enough (or picked by hand) is seen
  function settle() { if (cur >= 0 && (manual || now() - shownAt >= MIN_MS)) markSeen(PAGES[cur].id); }
  // a random chapter not seen yet; all seen: the list starts over (the one just shown is not dealt again)
  function pick() {
    const s = seenList();
    let pool = PAGES.map((p, i) => i).filter(i => s.indexOf(PAGES[i].id) < 0 && i !== cur);
    if (!pool.length) { try { if (store) store.setItem(SKEY, '[]'); } catch (e) {} pool = PAGES.map((p, i) => i).filter(i => i !== cur); }
    return pool.length ? pool[Math.floor(Math.random() * pool.length)] : 0;
  }
  function open(i, byHand) {
    settle();
    cur = ((i % PAGES.length) + PAGES.length) % PAGES.length; manual = !!byHand; shownAt = now();
    const p = PAGES[cur], im = {};
    for (const k in (p.images || {})) im[k] = BASE + p.images[k];
    try { K.render(pageEl, Object.assign({}, p, { images: im })); }
    catch (e) { if (typeof console !== 'undefined') console.error('handbook ' + p.id + ':', e); close(); return; }
    topic.textContent = p.num + ' \u00b7 ' + p.short; count.textContent = (cur + 1) + ' / ' + PAGES.length;
    host.hidden = false; boot.classList.add('hbOn');
    if (byHand) markSeen(p.id);
  }
  function close() {
    settle();
    pageEl.innerHTML = ''; host.hidden = true; boot.classList.remove('hbOn');
  }
  host.querySelector('.hbPrev').addEventListener('click', () => open(cur - 1, true));
  host.querySelector('.hbNext').addEventListener('click', () => open(cur + 1, true));

  B.onShow = set => { if (set === 'settings') close(); else open(pick(), false); };
  B.onHide = () => close();
  B.hb = { open, close, pages: PAGES, current: () => (host.hidden ? null : PAGES[cur].id) };
  // the page's first screen is up already (boot.js dealt it as it ran)
  if (!boot.hidden && !boot.classList.contains('gone')) open(pick(), false);
})();
