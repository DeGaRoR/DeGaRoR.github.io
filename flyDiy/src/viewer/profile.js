// profile.js - THE PROFILES: THE PHONE IS A PROFILE OF THE DESKTOP TRUNK (MOBILE-GARAGE 1, G2100-G2104)
//
// futureDesigns/MOBILE-GARAGE-2026-10-04.md §6 (the user's ruling, 4 Oct: "the mobile experience has to derive entirely
// from the desktop trunk, automatically at each release"). ONE page, ONE build: a profile is a set of switches over the
// trunk, and A PROFILE MAY ONLY SUBTRACT - it removes, defers or re-lays-out something the desktop has; it never adds a
// feature the desktop lacks. Code asks the profile (PROFILE.is('boot', 'garage')), never the device: the device is
// read in ONE place, welcome.js, which picks the profile the way it picks the preset.
//
// 'desktop' is the default and is EVERYTHING AS IT WAS: no class on <html>, every switch at the trunk's value, so a
// desktop's page, pixels and gates are the ones they were (UISMOKE / INSTANT / BUILD / ROUNDTRIP identical).
//
// 'phone' (slice 1, 6 Oct 2026 - the garage on a touch screen; the world and the flight are NOT in it):
//   boot    'garage'  the boot's world rows off (the study's §1.2 table: tree bins, world, town, parking, trees, ring,
//                     settle, the parked cook, the flown bake, images, upload, the world's compile and frames, the
//                     craft's programs, the recheck's re-plan, the sim worker's prewarm) and the island never fetched
//                     (FLYDIY_WORLD 'none', the analytic world, as ?world=none)
//   fly     'testfield' (G3790-G3794, PHONE-TESTFLIGHT; the user, 27 Oct: "On the phone, I think I'd still like a test
//                     flight ... 1 building, 1 runway, and some infinite thing. Only ability is to do a circuit"): the
//                     garage page still has no world (Roll out / Fly / the route pickers are not offered); the bench's
//                     Test flight row and the menu's line hand off to THE FLIGHT VARIANT below. 'none' = no test flight
//                     (the row and the line go): THE ONE SWITCH
//   ui      'touch'   html.phone: phone.css re-lays the workshop (the view over a sheet in portrait, beside it in
//                     landscape, a tab bar in the thumb zone) and phone.js gives the sliders a finger knob (R4-R13)
//   preset  'laptop'  the lightest picture (POTATO-DEEP's rung under potato), unless ?gfx= says otherwise
//   rail    the view rail's entries kept (the rest are a desktop's: controls, sound, the legend, the sky). G3725: the rail
//           is off the screen on every version now (its items are MENU pages); kept for the rigs
//   room    'studio' (G3726, PHONE-GARAGE; the user, 25 Oct: "no garage at all, just dark studio as we had said" - the M2
//           ruling of 4 Oct): the shed is never built; the aeroplane stands in a pool of light on black (studio.js)
//   benchOff the bench's tests that are not offered (bench.js usable): the test flight, the crosswind and the hydro test
//            need the world; the live sandbag rig runs seconds of a worker - its heat on a phone is measured first (v2).
//            The bench check (the shakedown) and the density altitude stay: pure computations, no world. (The test
//            flight's row follows `fly`: bench.js drops it while fly is 'none'.)
//
// THE FLIGHT VARIANT (G3791): a phone page booted with the test-flight intent (P.flyStart: sessionStorage
// 'flydiy.phone.fly', or ?testflight=1 for the rigs) is the same profile with FLIGHT's rows over its own - boot
// 'testfield': the world's boot rows run on the test field (build.js: FLYDIY_WORLD 'testfield', 20_world.js opts.flat -
// a few KB of world, never the island), the sim worker flies it, app.js rolls the aeroplane out on the pilot's circuit
// at the boot's end (no hand flying in v1). html.phfly marks the page (phone.css / phone.js stand the garage's layout
// down on it). The intent is taken at its read: a reload in flight (or Chrome killed under it) comes back to the
// garage, never into a loop. P.flyEnd (the way back to the shed) reloads the garage page.
//
// How a page becomes a phone: ?profile=phone (any device - the rigs, the S20's adb run, a desktop to look at it);
// welcome.js on a phone or tablet with WebGL2, at once with no card (PHONE-NO-GATE, the user 3 Nov); ?profile=desktop forces the trunk.
(function () {
  'use strict';
  const W = typeof window !== 'undefined' ? window : null;
  if (!W) return;
  const TABLE = {
    desktop: { boot: 'full', fly: 'roll', ui: 'desk', preset: null, rail: null, benchOff: null, room: 'shed', fx: 'full', scale: null },
    phone: { boot: 'garage', fly: 'testfield', ui: 'touch', preset: 'laptop', rail: ['camera', 'display', 'graphics'],   /* (EDITOR-WINS 1c: explode is in display) */
             benchOff: ['xwind', 'load', 'hydro'], room: 'studio', fx: 'few', scale: null, trip: 'reload' },
  };
  // WS-086 + WS-096 (MOBILE-LOOP 3, 29 Nov 2026; the user: "one loading sequence instead of two successive screens, with
  // near-instant later transitions after the first load. Consider retaining the test environment"): trip 'reload' = the
  // test flight on its own page (flyStart / flyEnd: two page loads a round trip, as since G3791); trip 'page' = the garage
  // page boots on the test field, built behind the garage (garage-first), and the test flight is the in-page roll-out and
  // roll-in - nothing reloads. ?phtrip=1 turns 'page' on for this page (?phtrip=0 'reload') until the S20 has timed it.
  // WS-091 (MOBILE-LOOP 2, 29 Nov 2026; the user: "Remove or substantially reduce unnecessary particle effects on phones.
  // Prefer slightly higher rendering resolution over particle effects, subject to mobile performance"):
  //   fx 'few' - the dust's smallest pool (dust.js TIERS.few), no rain streaks (the drops on the glass stay), the water's
  //   spray pools halved (app.js); 'full' - the preset's own. ?fx=full|few over the row, for this page.
  //   scale - the render scale over the preset's (laptop: 0.5), null = the preset's. ?pscale=<a scale row step> over it.
  //   It stays null until the S20 has timed a step (the user's "subject to mobile performance").
  const OVER = {};
  try {
    const s = (W.location && W.location.search) || '';
    const f = /[?&]fx=(full|few)(&|$)/.exec(s); if (f) OVER.fx = f[1];
    const k = /[?&]pscale=(0\.5|0\.67|0\.75|0\.85|1)(&|$)/.exec(s); if (k) OVER.scale = +k[1];
    const t = /[?&]phtrip=([01])(&|$)/.exec(s); if (t) OVER.trip = t[1] === '1' ? 'page' : 'reload';
  } catch (e) {}
  // G3791: THE FLIGHT VARIANT's rows over the profile's own (a profile with none has no test flight)
  const FLIGHT = { phone: { boot: 'testfield' } };
  const FKEY = 'flydiy.phone.fly';
  // LAB-TRIP (the user, 25 Dec: "the test flight, it pops the main menu in between and I need to reselect Lab"): the test flight
  // is two page loads (trip 'reload'), and the menu shows at every load since LAB-MENU. The trip is marked in this tab when it
  // starts; the flight page and the garage page after it (flyEnd, or a reload in flight) boot straight on, with no menu
  // (welcome.js decideMode reads P.inTrip). The garage page takes the mark: the next load is a start, with its menu
  const TKEY = 'flydiy.phone.trip';
  const ss = () => { try { return W.sessionStorage || null; } catch (e) { return null; } };
  // WS-831 (the user: the browser's "reload this site?" on the way to the test flight): THE GAME'S OWN RELOADS ASK NOTHING. back_guard.js
  // asks at an unload more than 3 s after the last tap; the trip's reload comes later (the bench's run first). Released before each
  const ownReload = () => { try { if (W.BACK_GUARD && W.BACK_GUARD.release) W.BACK_GUARD.release(); } catch (e) {} };
  // the intent, taken once (read and removed): { card } off the bench, or { url: true } off ?testflight=1
  let intent;
  const takeIntent = () => {
    if (intent !== undefined) return intent;
    intent = null;
    try { const S = ss(), t = S && S.getItem(FKEY); if (t) { S.removeItem(FKEY); intent = JSON.parse(t) || null; } } catch (e) { intent = null; }
    try { if (!intent && /[?&]testflight=1(&|$)/.test((W.location && W.location.search) || '')) intent = { url: true }; } catch (e) {}
    return intent;
  };
  const P = W.PROFILE = {
    TABLE, FLIGHT, name: 'desktop', why: 'the trunk', flight: null,
    get: k => { if (k in OVER) return OVER[k]; const f = P.flight && FLIGHT[P.name]; return f && k in f ? f[k] : TABLE[P.name][k]; },
    is: (k, v) => P.get(k) === v,
    // G3791: the garage's hand-off - the intent stored for the next load, the page reloaded on the test field (false when
    // the profile has no test flight). card: the bench's test card ({ alt, V }, the units app.js takes) or null
    flyStart: card => {
      if (P.flight || !FLIGHT[P.name] || P.is('fly', 'none')) return false;
      const S = ss(); if (!S) return false;
      try { S.setItem(FKEY, JSON.stringify({ card: card || null, at: Date.now() })); } catch (e) { return false; }
      try { S.setItem(TKEY, '1'); } catch (e) {}
      ownReload();
      try { W.location.reload(); } catch (e) { return false; }
      return true;
    },
    // WS-824 (A0 29 Dec): the graphics lost in a test flight - the player's own "Reload and fly again" stores this page's intent
    // again (its card), so the reload comes back on the test field and not in the garage. Only on that press: a reload on its
    // own still comes back to the garage (the intent is taken at its read, never a loop). false when this is no test flight
    flyAgain: () => {
      if (!P.flight) return false;
      const S = ss(); if (!S) return false;
      try { S.setItem(FKEY, JSON.stringify({ card: P.flight.card || null, at: Date.now(), again: true })); } catch (e) { return false; }
      try { S.setItem(TKEY, '1'); } catch (e) {}
      return true;
    },
    // WS-832 (the user: "I look things up in other tabs and apps, come back, and most of the time have to reload"): A TEST FLIGHT
    // THE BROWSER THREW AWAY WHILE HIDDEN FLIES AGAIN. The intent is stored again whenever the flight's page is hidden and taken
    // back when it is seen again, or when it unloads for real (a reload in flight still lands in the garage, as before): a page
    // discarded while away is reloaded on the test field, the trip kept (WS-824's "Reload and fly again", by itself)
    awayFly: hidden => {
      const S = ss(); if (!S || !P.flight) return;
      try { if (hidden) { S.setItem(FKEY, JSON.stringify(Object.assign({}, P.flight, { at: Date.now(), away: true }))); S.setItem(TKEY, '1'); } else S.removeItem(FKEY); } catch (e) {}
    },
    // LAB-TRIP: the trip is over, the next load is a start (the game's own Main menu, app.js gmMainMenu)
    tripEnd: () => { try { const S = ss(); if (S) S.removeItem(TKEY); } catch (e) {} },
    // ...and the way back: the garage page again (?testflight=1 dropped, so the rigs' door does not fly it twice)
    flyEnd: () => {
      try { const S = ss(); if (S) S.removeItem(FKEY); } catch (e) {}
      ownReload();
      try {
        const L = W.location, q = (L.search || '').replace(/([?&])testflight=1(&|$)/, (m, a, b) => (b ? a : '')).replace(/[?&]$/, '');
        if (q !== (L.search || '')) L.replace(L.pathname + q + (L.hash || '')); else L.reload();
      } catch (e) {}
    },
    // the switch, once, before the boot (welcome.js's gate resolves before the island loader and every script's promote)
    set: (name, why) => {
      if (!TABLE[name]) return false;
      P.name = name; P.why = why || name;
      const de = W.document && W.document.documentElement;
      if (de && de.classList) de.classList.toggle('phone', name === 'phone');
      // G3791: the flight variant - only where the profile has one and its switch is on
      P.flight = FLIGHT[name] && !P.is('fly', 'none') ? takeIntent() : null;
      if (de && de.classList) de.classList.toggle('phfly', !!P.flight);
      // THE KNOB'S RELEASE GOES FIRST (phone.js R13): a finger's last move may still wait for its frame when it lifts,
      // and it must reach the slider as a drag tick BEFORE _cage_ui.js's own window pointerup (the release build) runs.
      // A capture listener on window runs in the order it was added, and this one is added before any deferred script
      // is promoted - so it is first. The phone's alone: the desktop never registers it
      if (name === 'phone' && !P.upHooked && W.addEventListener) {
        P.upHooked = true;
        const up = e => { if (typeof P.onUp === 'function') try { P.onUp(e); } catch (x) {} };
        W.addEventListener('pointerup', up, true);
        W.addEventListener('pointercancel', up, true);
      }
      if (P.flight && !P.awayHooked && W.document && W.document.addEventListener) {   // WS-832: the flight's page, hidden / seen / gone
        P.awayHooked = true;
        W.document.addEventListener('visibilitychange', () => { if (!W.FLYDIY_AWAY_KEEP) P.awayFly(W.document.visibilityState === 'hidden'); });   // (the reload's intent stands through the unload)
        W.addEventListener('pagehide', e => { if (!(e && e.persisted) && !W.FLYDIY_AWAY_KEEP) P.awayFly(false); });
      }
      if (name === 'phone') P.land();
      if (name === 'phone' && P.wsStyle) P.wsStyle();   // WS-458: the Workshop's hidden controls
      return true;
    },
    // WS-097 LANDSCAPE IS THE PHONE'S WAY (the user, 29 Nov 20:35, on the loading pictures' phone cut: "orient them landscape
    // for the phone, will be better. The app works well like that too, and we should probably encourage it, it's actually
    // better ergonomy"). Encouraged, never forced:
    //   - the installed app asks for it (manifest.webmanifest "orientation": "landscape");
    //   - held in portrait, a small hint at the top - over the menu, the loading screen, the garage, the flight - that lets
    //     every tap through but its own x; it goes by itself when the phone turns, and an x keeps it away for the session;
    //   - the first tap locks landscape ONLY where the browser allows it without asking (installed, or already fullscreen);
    //     the page never asks for fullscreen, and a refused lock is silent.
    // State: PROFILE.landState() { hint (on screen), dismissed, locks (tried), lock ('ok' | the refusal | null) }.
    // ?phland=0: none of it (the hint, the lock) - the old phone page
    land: () => {
      if (P.landOn || !W.document || !W.matchMedia) return;
      try { if (/[?&]phland=0(&|$)/.test(W.location.search || '')) return; } catch (e) {}
      P.landOn = true;
      const D = W.document, KEY = 'flydiy.phLandHint', L = P.landS = { hint: false, dismissed: false, locks: 0, lock: null };
      try { L.dismissed = W.sessionStorage.getItem(KEY) === '1'; } catch (e) {}
      const portrait = () => { try { return W.matchMedia('(orientation: portrait)').matches; } catch (e) { return false; } };
      const app = () => { try { return W.matchMedia('(display-mode: standalone)').matches || W.matchMedia('(display-mode: fullscreen)').matches || !!D.fullscreenElement; } catch (e) { return false; } };
      let el = null;
      const show = () => {
        const on = portrait() && !L.dismissed && P.name === 'phone';
        if (on && !el && D.body) {
          el = D.createElement('div'); el.id = 'phLandHint'; el.setAttribute('role', 'status');
          el.style.cssText = 'position:fixed;left:50%;top:calc(env(safe-area-inset-top, 0px) + 8px);transform:translateX(-50%);z-index:2147483600;' +
            'display:flex;align-items:center;gap:8px;max-width:calc(100vw - 24px);padding:6px 6px 6px 12px;border-radius:18px;pointer-events:none;' +
            'background:rgba(20,18,16,.86);color:#f2e8d8;font:13px/1.3 system-ui,sans-serif;box-shadow:0 2px 10px rgba(0,0,0,.4)';
          const t = D.createElement('span'); t.textContent = '↻ Turn your phone sideways: Wingsmith is made for landscape';
          const x = D.createElement('button'); x.type = 'button'; x.id = 'phLandX'; x.setAttribute('aria-label', 'Hide this hint'); x.textContent = '×';
          x.style.cssText = 'pointer-events:auto;flex:none;width:32px;height:32px;border:0;border-radius:16px;background:rgba(255,255,255,.12);color:inherit;font-size:18px;line-height:32px;padding:0';
          x.addEventListener('click', e => { e.stopPropagation(); L.dismissed = true; try { W.sessionStorage.setItem(KEY, '1'); } catch (er) {} show(); });
          el.appendChild(t); el.appendChild(x); D.body.appendChild(el);
        }
        if (el) el.style.display = on ? 'flex' : 'none';
        L.hint = !!(el && on);
      };
      // (a refusal's reason: a DOMException's name - NotSupportedError, SecurityError - else the message)
      const why = e => String(e && (e.name && e.name !== 'Error' ? e.name : e.message) || e);
      const lock = () => {
        if (L.lock === 'ok' || !app()) return;
        const o = W.screen && W.screen.orientation;
        if (!o || typeof o.lock !== 'function') { L.lock = 'no screen.orientation.lock'; return; }
        L.locks++;
        try { Promise.resolve(o.lock('landscape')).then(() => { L.lock = 'ok'; show(); }, e => { L.lock = why(e); }); }
        catch (e) { L.lock = why(e); }
      };
      const tap = () => { lock(); };
      W.addEventListener('pointerdown', tap, { capture: true, passive: true });
      try { const mq = W.matchMedia('(orientation: portrait)'); if (mq.addEventListener) mq.addEventListener('change', show); else if (mq.addListener) mq.addListener(show); } catch (e) {}
      W.addEventListener('resize', show);
      if (D.body) show(); else D.addEventListener('DOMContentLoaded', show);
    },
    landState: () => {
      return Object.assign({}, P.landS || null);
    },
  };
  // WS-458 WORKSHOP_HIDE (the user, 22 Dec, on the Workshop - the phone profile, on a phone or a weak PC: "check the UI options in
  // that mode. Remove from the main interface everything that does not work"; the calls on each doubtful one, the same night: the
  // hangar switch out - "the phone experience should not care about where planes stand" -, Wear out, Main menu and Skip to line-up
  // kept, Effects and Colour kept, the minimap, the tower camera and the benchmark out). ONE TABLE, read by the menu (app.js gmRows),
  // the camera page (app.js FL_CAM pills), the graphics screen (gfx_settings.js pages) and one style for the screen's own buttons
  // (html.phone, both pages). Nothing of the full game is removed: it is hidden where the Workshop stands. Every key the Workshop
  // can show is in a 'keep' or a 'hide' list - GATE WORKSHOP is red on a new menu row, camera or graphics page placed in neither
  P.WORKSHOP = {
    menu: { hide: ['contracts', 'map', 'controls', 'dest', 'skipTut', 'dev', 'trailer', 'perfbench',
                   'engines'],   // (ENGUNITS E2's lever per engine, a hand control: the Workshop flies on the autopilot only)
            keep: ['resume', 'shed', 'graphics', 'sound', 'cards', 'main', 'testflight', 'restart', 'camera', 'display', 'log', 'updcheck',
                   'updclean', 'fullscreen', 'gCamera', 'gDisplay', 'gNight', 'gLegend', 'gStudio', 'drive'] },
    cam: { hide: ['tower', 'free'], keep: ['chase', 'cockpit', 'orbit', 'wing'] },   // (the user 22 Dec: the view icon stays - behind / inside)
    gfxPage: { hide: ['ground', 'trees', 'grass', 'plants', 'sky', 'water', 'town'], keep: ['display', 'effects', 'colour', 'ui'] },
    gfxRow: { hide: ['drawDist', 'cabinOut'], keep: [] },
    // the screen's own controls, by selector (why: what it would do, and why not here)
    // (#gStore, storage, left the table with its button: WS-551 parked storage and took the button out of body.html)
    dom: [['#edHangar', 'the hangar switch: where the planes stand'],
          ['#edTabWear', 'Wear: the simple material the Workshop draws has no weathering'],
          ['[data-q="time"]', 'the time of day: the studio and the test field have none'],
          ['#flRouteB', 'Route: there is no other strip'], ['#flCondB', 'Conditions: the test field is one fair day'],
          ['#bAP', 'the autopilot switch: the Workshop flies on the autopilot only'], ['#flMapB', 'the map and the contracts'],
          ['#flShotB', 'photo mode (the user 22 Dec: "you\'ve left photo mode, and deleted the view icon" - photo mode out, the view back)'], ['#flMmB', 'the minimap'], ['#mmp', 'the minimap'],
          ['.rd[data-i="de"]', 'the elevator, a hand control'], ['.rd[data-i="da"]', 'the aileron, a hand control'],
          ['.rd[data-i="dr"]', 'the rudder, a hand control'], ['#bBring', 'bring it home: the premises\' ledger'],
          ['#flBar', 'the top bar: with Route, Conditions and the autopilot switch gone only The shed was left (the user 22 Dec: "get rid of the top bar of the HUD"); The shed is a corner icon there (#flShedB)']]
  };
  P.workshop = () => P.name === 'phone';
  P.wsHide = (kind, k) => { if (!P.workshop()) return false; const L = P.WORKSHOP[kind]; return !!(L && L.hide.indexOf(k) >= 0); };
  P.wsStyle = () => {
    const D = W.document; if (!D || !D.createElement || (D.getElementById && D.getElementById('wsHide'))) return;
    const st = D.createElement('style'); st.id = 'wsHide';
    st.textContent = P.WORKSHOP.dom.map(d => 'html.phone ' + d[0]).join(',\n') + ' { display: none !important; }';
    try { (D.head || D.documentElement).appendChild(st); } catch (e) {}
  };
  // WS-455 THE EXPERIENCE (the user, 22 Dec: "offer the phone version on weak PCs, I agree" - "the phone experience is not a
  // graphic setting, but the whole experience. It needs update of the welcome screen, and an option in the menu for now, so
  // it can be switched back"): the phone profile on ANY device is the light experience (build planes in the garage, test-fly
  // them on the test field), the trunk the full game. THE NAMES LIVE HERE ONLY (EXP; "Workshop" is A0's proposal, waiting
  // for the user: a one-word change). The player's choice is remembered (flydiy.experience: 'phone' | 'desktop'); it is
  // offered by welcome.js on a machine below the full game's minimum, and switched either way from GRAPHICS (gfx_settings.js).
  // ?profile= still wins for the page; a stored 'phone' makes this page the phone profile before anything boots
  const EXP_KEY = 'flydiy.experience';
  P.EXP = { phone: 'Wingsmith Lab', desktop: 'Wingsmith' };   // (then, the same night: "Or just Wingsmith Lab VS Wingsmith" - proper names, used as they are; 'the builder's minimum' is the Lab's description on the welcome)   // the user 22 Dec: "let's call the minimum interface 'Builder's minimum'... Garage and world remains for the full PC version... reassuring for serious players who care little about graphics"
  P.EXP_WHY = { phone: 'build your planes and test-fly them on the test field, no world',
                desktop: 'the island and its airfields, the career, hand flying' };
  P.EXP_KEY = EXP_KEY;
  P.expGet = () => { try { const v = W.localStorage && W.localStorage.getItem(EXP_KEY); return v === 'phone' || v === 'desktop' ? v : null; } catch (e) { return null; } };
  P.expSet = name => { if (!TABLE[name]) return false; try { W.localStorage.setItem(EXP_KEY, name); return true; } catch (e) { return false; } };
  // the switch from the menu: remembered, and the page loaded again in it (a ?profile= dropped, or it would win)
  P.expSwitch = name => {
    if (!P.expSet(name)) return false;
    ownReload();   // WS-831
    // LAB-MENU: THE LAB'S OWN ADDRESS (lab/index.html, FLYDIY_LAB_SITE) is the Lab alone - the full game is the folder above it
    // (the page's <base> is ../, so './' is the game's index), opened there; the Lab's switch back is the game's menu
    if (W.FLYDIY_LAB_SITE && name !== 'phone') { try { W.location.assign(new URL('./', W.document.baseURI).href); } catch (e) { return false; } return true; }
    try {
      const L = W.location, q2 = (L.search || '').replace(/([?&])profile=(phone|desktop)(&|$)/, (x, a, b) => (b ? a : '')).replace(/[?&]$/, '');
      if (q2 !== (L.search || '')) L.replace(L.pathname + q2 + (L.hash || '')); else L.reload();
    } catch (e) { return false; }
    return true;
  };
  let q = '';
  try { q = (W.location && W.location.search) || ''; } catch (e) {}
  const m = /[?&]profile=(phone|desktop)(&|$)/.exec(q);
  // LAB-MENU: the Lab's own address (lab/index.html sets FLYDIY_LAB_SITE before this block) is the phone profile whatever was asked
  if (W.FLYDIY_LAB_SITE) P.set('phone', P.EXP.phone + '\'s own address (lab/)');
  else if (m) P.set(m[1], '?profile=' + m[1]);
  else if (P.expGet() === 'phone') P.set('phone', 'the player chose ' + P.EXP.phone + ' (' + EXP_KEY + ')');
  // LAB-TRIP: this load is a test flight's (out: P.flight) or the way back from one (the mark, taken here)
  P.inTrip = false;
  try {
    const S = ss(), on = !!S && S.getItem(TKEY) === '1';
    P.inTrip = on && P.name === 'phone';
    if (on && !P.flight) S.removeItem(TKEY);
  } catch (e) { P.inTrip = false; }
})();
