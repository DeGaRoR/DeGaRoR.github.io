// boot_hb.js - THE BUILDER'S HANDBOOK ON THE LOADING SCREEN (BUILDERS-HANDBOOK-1, 2026-12-16)
//
// The user's brief: "Screens that could be shown during loading, explaining the basics of airplane design ... for
// people who try to get an airplane off the ground, rather than studying aerodynamics." It takes the place of the
// carousel's cards, hidden since G3589 ("we'll redo that properly at some point").
//
// HANDBOOK-5 (20 Dec): this file is the last of handbook.<h8>.js, the handbook's own file beside the page, asked for by
// hb_loader.js with an ASYNC tag (index.html carries none of it: GATE MEDIA's 7 MiB). It may therefore run after the
// first screen came up, or after the loading is over: it joins the screen showing (not the settings one) and does
// nothing when none is; the lessons hidden, the file is not fetched until 'show lessons' (this file then takes the
// loader's button over). In dev.html the sources are tagged one by one, right after boot.js. A fault here never touches the boot.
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
// The pictures are media/handbook/<name>.webp (the pages name them bare): the shown chapter's, loaded and decoded before
// it shows (prepare), and the next one's behind it. A changed picture takes a NEW NAME (sw.js keeps media/ by name). Not on the settings screen (a few seconds, the pictures of the scene stay).
// HANDBOOK-4 (the user, 20 Dec: "an option for not showing the tutorial, that would be remembered during the loading screens. In this
// case, we go back to the backgrounds"): 'hide lessons' by the picker, 'show lessons' in its place afterwards, and the same choice on the
// graphics menu's Interface page; kept in flydiy.hb.off. Hidden, the loading screen is the one without the handbook, its full progress too.
// Off with ?handbook=0 (and in GATE UISMOKE's vm, which has no #bootHb).
(function () {
  'use strict';
  const W = typeof window !== 'undefined' ? window : null;
  const doc = typeof document !== 'undefined' ? document : null;
  const B = W && W.BOOT, K = W && W.HANDBOOK, ALL = (W && Array.isArray(W.HANDBOOK_PAGES)) ? W.HANDBOOK_PAGES : [];
  // HANDBOOK-7 (the user, 23 Dec: "The tuto for the labs should only concern building, not piloting"): every chapter says
  // its topic (page*.js: topic 'build' | 'fly'); in the Lab - the garage-only boots, FLYDIY_MODE 'garage' (the welcome's
  // "Garage only", the phone always) or the profile's garage boot - the deck is the 'build' chapters alone. Read at each
  // screen (deck()): the mode is chosen after this file may have run
  const lab = () => { try { return W.FLYDIY_MODE === 'garage' || !!(W.PROFILE && W.PROFILE.is && W.PROFILE.is('boot', 'garage')); } catch (e) { return false; } };
  const deckOf = inLab => (inLab ? ALL.filter(p => p.topic === 'build') : ALL);
  let PAGES = deckOf(lab());
  const $ = id => (doc && doc.getElementById) ? doc.getElementById(id) : null;
  const host = $('bootHb'), boot = $('boot');
  let off = false; try { off = /[?&]handbook=0\b/.test(W.location.search); } catch (e) {}
  if (!B || !B.hasUI || !K || !host || !boot || !ALL.length || off) return;

  const BASE = 'media/handbook/', SKEY = 'flydiy.hb.seen', OKEY = 'flydiy.hb.off', MIN_MS = 8000;
  const now = () => ((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now());
  let store = null; try { store = W.localStorage; } catch (e) {}
  const seenList = () => { try { const v = JSON.parse((store && store.getItem(SKEY)) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
  const markSeen = id => { const s = seenList(); if (s.indexOf(id) < 0) { s.push(id); try { if (store) store.setItem(SKEY, JSON.stringify(s)); } catch (e) {} } };

  host.innerHTML = '<div class="bootHbPage"></div><div id="bootHbPick"><button type="button" class="hbPrev" aria-label="previous chapter">&#8249;</button>' +
    '<span class="hbWhich"><span class="hbTopic"></span><span class="hbN"></span></span><button type="button" class="hbNext" aria-label="next chapter">&#8250;</button><button type="button" class="hbHide">hide lessons</button></div>';
  // the 'show lessons' button: hb_loader.js's when the lessons were hidden at boot (HANDBOOK-5), else made here
  let back = $('bootHbShow');
  if (!back) { back = doc.createElement('button'); back.type = 'button'; back.id = 'bootHbShow'; back.textContent = 'show lessons'; back.hidden = true; host.after(back); }
  let hid = false; try { hid = !!store && store.getItem(OKEY) === '1'; } catch (e) {}
  // WS-775 (A0 28 Dec, the HP at 1280 x 593): the chapter keeps clear of the progress panel by its MEASURED height - the
  // panel grows (the shaders' count, two ticker lines, the music, CONTINUE ANYWAY) and a fixed 112 px let the legend
  // ("mains first ... nose first") fall on its lines. #boot's --hbPanelH: the panel's top to the screen's bottom, in px
  // (handbook.css reads it, desktop only); kept by a ResizeObserver and the window's resize
  { const panel = $('bootPanel');
    const fit = () => { try { const b = boot.getBoundingClientRect(), p = panel.getBoundingClientRect(); const h = Math.round(b.bottom - p.top);
      if (h > 0 && h < b.height) boot.style.setProperty('--hbPanelH', h + 'px'); } catch (e) {} };
    if (panel) { try { if (typeof ResizeObserver === 'function') new ResizeObserver(fit).observe(panel); } catch (e) {}
      if (W.addEventListener) W.addEventListener('resize', fit); fit(); } }
  let pageEl = host.firstElementChild; const topic = host.querySelector('.hbTopic'), count = host.querySelector('.hbN');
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
  const wrap = i => ((i % PAGES.length) + PAGES.length) % PAGES.length;

  // A CHAPTER IS BUILT OUTSIDE THE PAGE AND SHOWN WHOLE (HANDBOOK-2, the user, 18 Dec: "the picture of the plane is not yet
  // loaded when the animation beginning, with an empty plane"): render() into an element that is not in the document (its
  // ids and keyframes are the same from one chapter to the next, so two never stand in the page together), every picture
  // of it loaded and decoded, and only then does it take the page's place: its animations start at that moment, at 0.
  const isIn = m => m.complete && m.naturalWidth > 0;
  const loaded = m => (m.decode ? m.decode().then(() => true, () => isIn(m)) : new Promise(r => { if (isIn(m)) r(true); else { m.onload = () => r(true); m.onerror = () => r(false); } }));
  function prepare(i, low) {
    const p = PAGES[i], im = {}, el = doc.createElement('div'), c = { i, el, ready: false, dead: false };
    el.className = 'bootHbPage';
    for (const k in (p.images || {})) im[k] = (window.FLYDIY_ADDR ? window.FLYDIY_ADDR(BASE + p.images[k]) : BASE + p.images[k]);   // (PICADDR: the one address)
    // each file once, first and by itself: the masks are css (no <img> of their own), and the priority is said here
    const first = Object.keys(im).map(k => { const m = new W.Image(); m.decoding = 'async'; try { m.fetchPriority = low ? 'low' : 'high'; } catch (e) {} m.src = im[k]; return m; });
    c.keep = first;
    c.done = Promise.all(first.map(loaded)).then(ok => {
      if (ok.some(x => !x)) throw new Error('a picture did not load');
      K.render(el, Object.assign({}, p, { images: im }));
      const all = Array.from(el.querySelectorAll('img'));
      all.forEach(m => { m.decoding = 'sync'; });   // painted with the rest of the chapter, never a frame later
      return Promise.all(all.map(loaded));
    }).then(ok => { if (ok.some(x => !x)) throw new Error('a picture did not load'); c.ready = true; return c; })
      .catch(e => { c.dead = true; if (typeof console !== 'undefined') console.warn('handbook ' + p.id + ': ' + (e && e.message)); return c; });
    return c;
  }
  let up = false, want = null, next = null, tries = 0, nextT = 0, upAt = 0;
  // FROM THE PICTURE TO THE PICTURE WITH A CHAPTER OVER IT (the user, 19 Dec: "first show the normal image, as before, waiting
  // for everything to have loaded, then transition into it, ensuring that the background picture is the same"): the loading
  // picture first, on its own for PIC_MS at least; the carousel stands still from then on (boot.js _cardHold), so the picture the chapter
  // fades in over is the one that was there; handbook.css fades the dark and the chapter in (.hbIn)
  const PIC_MS = 1500, PIC_MAX = 6000;
  const pic = () => { const f = B._shotWant, m = f && f.firstElementChild; return m && m.getAttribute && m.getAttribute('src') ? m : null; };
  function pictureFirst() {
    const t0 = now();
    return new Promise(res => { (function look() {
      if (!up) return res();
      const m = pic(), t = now();
      if (t - upAt >= PIC_MS && (!m || isIn(m) || t - t0 > PIC_MAX)) { B._cardHold = true; return res(); }
      setTimeout(look, 100);
    })(); });
  }
  function show(c, byHand) {
    settle();
    want = null; tries = 0; cur = c.i; manual = !!byHand; shownAt = now();
    c.el.classList.add(host.hidden ? 'hbIn' : 'hbSwap');
    pageEl.replaceWith(c.el); pageEl = c.el;
    const p = PAGES[cur];
    topic.textContent = p.num + ' \u00b7 ' + p.short; count.textContent = (cur + 1) + ' / ' + PAGES.length;
    host.hidden = false; boot.classList.add('hbOn');
    if (byHand) markSeen(p.id);
    // the one after it, ahead of time (low priority, two or three small files): the next screen, or the picker's next
    clearTimeout(nextT); nextT = setTimeout(() => { if (!next) next = prepare(byHand ? wrap(cur + 1) : pick(), true); }, 1500);
  }
  // until the chapter is whole the screen stays as it is: the loading picture, or the chapter before it
  function open(i, byHand) {
    i = wrap(i);
    if (!up) { up = true; upAt = now(); boot.classList.add('hbLine'); }
    const c = next && next.i === i && !next.dead ? next : prepare(i, false);
    next = null; want = c;
    const over = host.hidden ? Promise.all([c.done, pictureFirst()]) : c.done;   // a chapter after another one: at once
    if (c.ready && !host.hidden) { show(c, byHand); return; }
    over.then(() => {
      if (want !== c || !up) return;   // another chapter was asked for, or the screen has lifted
      if (c.ready) show(c, byHand);
      else if (++tries < 3) open(pick(), false);   // a picture is missing: another chapter, never this one without its plane
      else { want = null; B._cardHold = false; boot.classList.remove('hbLine'); }   // none to be had: the loading screen as it was
    });
  }
  function close() {
    settle(); up = false; want = null; cur = host.hidden ? cur : -1; clearTimeout(nextT);
    pageEl.innerHTML = ''; host.hidden = true; boot.classList.remove('hbOn', 'hbLine'); B._cardHold = false;
  }
  const step = d => open((want ? want.i : cur) + d, true);
  host.querySelector('.hbPrev').addEventListener('click', () => step(-1));
  host.querySelector('.hbNext').addEventListener('click', () => step(1));

  // the chapter made ready under the last screen, if there is one
  // the deck for this screen (HANDBOOK-7): the Lab's or the whole; a change of deck drops the indices of the old one
  function deck() { const d = deckOf(lab()); if (d.length && (d.length !== PAGES.length || d.some((p, i) => p !== PAGES[i]))) { if (!host.hidden) close(); PAGES = d; cur = -1; next = null; want = null; } }
  const deal = () => { deck(); back.hidden = !hid; if (hid || !PAGES.length) close(); else open(next && !next.dead ? next.i : pick(), false); };
  let screen = null;   // the set on screen: null = none up
  B.onShow = set => { screen = set || 'boot'; if (set === 'settings') { close(); back.hidden = true; } else deal(); };
  B.onHide = () => { screen = null; back.hidden = true; close(); };
  // the one door of the choice: the two buttons and the menu's row (gfx_settings 'lessons') both end here
  function setOff(v, fromMenu) {
    v = !!v; if (v === hid) return hid;
    hid = v; try { if (store) { if (v) store.setItem(OKEY, '1'); else store.removeItem(OKEY); } } catch (e) {}
    if (screen && screen !== 'settings') deal();
    if (!fromMenu && W.GFX && W.GFX.set) { try { W.GFX.set('lessons', v ? 'off' : 'on'); } catch (e) {} }
    return hid;
  }
  host.querySelector('.hbHide').addEventListener('click', () => setOff(true));
  back.addEventListener('click', () => setOff(false));
  B.hb = { setOff, off: () => hid, open, close, prepare, get pages() { return PAGES; }, all: ALL, inLab: lab, current: () => (host.hidden || cur < 0 ? null : PAGES[cur].id) };
  // A SCREEN ALREADY UP (HANDBOOK-5: the file arrives when it arrives): the page's first screen, or any later one - join
  // it (the settings screen shows no lesson); none up: nothing, the next BOOT.show deals
  if (B.state !== 'gone' && !boot.hidden && !boot.classList.contains('gone')) {
    screen = B.set || 'boot';
    if (screen === 'settings') back.hidden = true; else deal();
  } else back.hidden = true;
})();
