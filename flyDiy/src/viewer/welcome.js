// welcome.js - THE WELCOME SCREEN AND THE DEVICE GATE (Friendly Welcome, G1210-G1219)
//
// Evaluated in the BOOT slot right after boot.js, BEFORE the vendor and before the island's ~35 MB: the page's
// island loader (build.js ISLAND_LOADER) chains window.FLYDIY_WELCOME into FLYDIY_BOOT, so nothing heavy is fetched
// or run until the player has pressed Play. The contract is futureDesigns/FRIENDLY-WELCOME-BUDGETS.md §3 layer 1:
//
// - TWO DETECTED AXES, THE LOWER WINS. The GPU class from the card's name (a throwaway WebGL2 context's
//   WEBGL_debug_renderer_info, the GPU table below) and the memory class (the mobile flag, navigator.deviceMemory);
//   the suggested preset is the lower of the two.
// - ONCE PER GRAPHICS CARD. The choice is remembered under the card's name (localStorage flydiy.welcome); a new card
//   asks again, the graphics menu's "re-check my computer" row asks again in place. ?gfx=<preset> skips it (the preset
//   is already chosen), and so does a choice already saved in the menu (flydiy.gfx): THE PLAYER'S CHOICE ALWAYS WINS.
// - A PHONE OR A TABLET (userAgentData.mobile, or a coarse pointer on a small screen) with WebGL2 LOADS THE PHONE PROFILE,
//   no card and no choice (the user 3 Nov, via A0: "we should get rid of the message 'try anyway' and 'build on phone'
//   for now, we support phone properly, so just load"); ?profile=desktop still forces the trunk.
// - THE DEVICE GATE. A browser without WebGL2 gets a polite page instead: what was detected, flyDiy needs WebGL2, and a
//   "try anyway (experimental)" link that continues on potato.
// - THE LOST CONTEXT. A canvas of the game that loses its WebGL context (the GTX 660 drew 0 frames on gamer) gets a
//   clear message offering potato, never a blank screen.
// - THE RIGS NEVER SEE ANY OF IT (gfx_settings.js's RIG: navigator.webdriver or HeadlessChrome; ?welcome=1 /
//   ?devgate=1 force a screen for a rig that wants to look at one).
//
// - THE MODE MENU (G2210, WELCOME-MODES; futureDesigns/GAME-2026-10-06.md §14, the user 6 Oct: "a welcome screen, the
//   current game under a sandbox option"). Continue (only when a career exists: none yet, so never shown), New career
//   (shown, disabled, "coming"), Sandbox (today's game, exactly), Garage only (disabled until MOBILE-GARAGE M1 gives
//   the boot a world-free path), Settings (the graphics card above). At EVERY load on a real host, before the island is
//   fetched or a script promoted; a first run (or a new card) takes the graphics card first, then the menu.
//   ?mode=sandbox|career|garage picks the mode and skips the menu (a mode not built yet boots the sandbox, said in the
//   console); the rigs and localhost skip it as they skip the card (implicitly the sandbox); ?welcome=1 / ?devgate=1
//   force it there. THE CHOSEN MODE IS ONE PAGE GLOBAL, window.FLYDIY_MODE ('sandbox' | 'career' | 'garage'; null while
//   the menu is up), written here alone. The sandbox reads nothing of it: it is today's page.
// - THE CAREERS (G3360, CAREERS): every career its own document flydiy.career.<id>, an index flydiy.careers = { ids, last }.
//   'main' (G2740's one slot) is migrated in place as the first entry (its key kept: no save moves); new ids are 'c' +
//   base36 time; the dev career (?career=1, flydiy.career.dev) is never listed. Continue = the last played; New career = a
//   NEW id, never over another; Careers... = the list (Continue / Rename inline / Delete, confirmed inside the menu). A
//   broken document is skipped, never a crash. THE CAREER CHOSEN IS window.FLYDIY_CAREER_ID (+ FLYDIY_CAREER_NAME for a
//   new one), written here alone before app.js runs, like FLYDIY_MODE.
//
// - LAB-MENU (A0 22 Dec; the user: "have the lab under the main menu ... All devices launch the menu, we can select lab, sandbox
//   or story. Remove the rest"): the menu is Lab (the phone profile on any device: the garage and the test field), Sandbox,
//   Story (its own screen: Continue, New career, New career with no tutorial, Careers...) and Settings (the graphics card, and
//   a developer line: the Mission editor). Every device sees it, the phone too; below the full game's minimum (or on the 0
//   rung) Story and Sandbox are greyed - still buttons, a warning card first -, on the 1 Laptop rung a warning line. The
//   one-time offer card is gone (the menu is the choice). THE LAB'S OWN ADDRESS, lab/index.html (build.js: the shipped page
//   under <base href="../">, window.FLYDIY_LAB_SITE set): the Lab at once, no card and no menu, its own manifest and worker.
// The pick reaches the graphics menu as WELCOME.pick: gfx_settings.js takes it the way it takes ?gfx= (the preset's
// options, saved), so a later choice in the menu still wins. GATE GFX tests the pure half (gpuClass, memClass, mobile,
// decide) in a vm with stubbed navigators.
(function () {
  'use strict';
  const W = typeof window !== 'undefined' ? window : null;
  if (!W) return;
  const KEY = 'flydiy.welcome';
  const ORDER = ['laptop', 'potato', 'retro', 'current', 'gamer', 'ultra'];   // GATE GFX holds it to Object.keys(GFX.PRESETS)
  const LABEL = { laptop: '0 phone', potato: '1 laptop', retro: '2 retro', current: '3 current', gamer: '4 gamer', ultra: '5 ultra' };   // THE LADDER 0-5 (the user 9 Dec: "Phone is 0, Laptop is 1, Retro is 2, Current is 3, Gamer is 4, Ultra is 5"; the ids stay)
  const WHY = {
    laptop: 'integrated graphics (Intel HD / UHD, AMD Radeon Graphics), a phone: the lightest picture',
    potato: 'an older or entry-level card (GTX 600-900, GT / MX), Intel Iris Xe: the light picture',
    retro: 'a card that was good five years ago (GTX 1060 class)',
    current: 'a current mid-range card (RTX 3060 class)',
    gamer: 'a strong card (RTX 3080 class): the reference',
    ultra: 'the dearest picture, for screenshots and the cards above a 3080',
  };
  const rank = p => ORDER.indexOf(p);
  const lower = (a, b) => (rank(a) <= rank(b) ? a : b);
  const search = () => (W.location && W.location.search) || '';
  // THE RIGS (gfx_settings.js G528, the same test): a headless or driven browser measures a fixed frame and sees no screen
  const isRig = nav => !!(nav && (nav.webdriver || /HeadlessChrome/.test(nav.userAgent || '')));
  const force = (k, q) => new RegExp('[?&]' + k + '=1').test(q);
  // WS-455: THE FULL GAME'S MINIMUM (the user 21 Dec: "min ~1060"; A0 22 Dec: "HD 620-class / 2 cores") - an integrated or a
  // phone graphics part (the GPU table's 'laptop' class), or two threads or fewer. The answer says why, for the card
  const EXP_KEY = 'flydiy.experience';   // (profile.js EXP_KEY: the same key, read here before the profile is asked)
  const belowMin = (env, g) => g && g.cls === 'laptop' ? (g.why || 'integrated graphics') : env && env.threads > 0 && env.threads <= 2 ? env.threads + ' processor threads' : '';

  // ---- THE GPU TABLE: the card's name -> its class --------------------------------------------------------------
  // The browser's name for a card is ANGLE's on Windows ("ANGLE (NVIDIA, NVIDIA GeForce RTX 3080 (0x00002206)
  // Direct3D11 vs_5_0 ps_5_0, D3D11)"), the driver's elsewhere. cleanGpu() keeps the model, which is both what the
  // screen shows and the key the choice is remembered under (a driver update must not ask again).
  // FIREFOX-NAME (WS-382, the user 18 Dec on a tester's RTX 5060 Ti): FIREFOX HIDES THE CARD. It names a whole family by one old
  // model and ends with ", or similar" ("ANGLE (NVIDIA, NVIDIA GeForce GTX 980 Direct3D11 vs_5_0 ps_5_0), or similar" is any
  // GeForce from the 900 series to an RTX 50): the name says the maker and little else, so the table must not read its number
  const HIDDEN = /,\s*or similar\s*$/i;
  const gpuHidden = raw => HIDDEN.test(String(raw || ''));
  const cleanGpu = s => {
    s = String(s || '').trim();
    if (HIDDEN.test(s)) return cleanGpu(s.replace(HIDDEN, '')) + ', or similar';   // (its own key: who was given the old answer is asked once more)
    const m = /^ANGLE \((.*)\)$/.exec(s);
    if (m) { const parts = m[1].split(', '); s = parts.length >= 2 ? parts[1] : parts[0]; }
    // WS-574 (MAC-GPU): Chrome / Edge on a Mac name the chip inside ANGLE's Metal label - "ANGLE (Apple, ANGLE Metal Renderer:
    // Apple M1 Pro, Unspecified Version)" - and the API strip below took " Metal Renderer: Apple M1 Pro" with it ('ANGLE')
    s = s.replace(/^ANGLE \w+ Renderer:\s*/i, '');
    return s.replace(/\s*\(0x[0-9a-f]+\)/ig, '').replace(/\s+(Direct3D|D3D1|OpenGL|Vulkan|Metal)\S*.*$/i, '').replace(/\s+/g, ' ').trim();
  };
  // -> { cls, why }. Ordered: the software renderers and the integrated parts first, then the families by number;
  // a name the table does not know is 'current' (the middle: never the dearest on a guess, never the poorest)
  // G1460 (SOFT-GPU): a software renderer - no graphics card in use (SwiftShader: every cloud session's headless Chromium;
  // llvmpipe / softpipe: Mesa's; Microsoft's Basic Render Driver). The game's 'software' rung keys on this answer
  // (gfx_settings.js SOFT); on any other name it is false and nothing of the rung exists
  const isSoftware = raw => /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(String(raw || ''));
  // LADDER-1 (the user 9 Dec ~02:00, via A0: "Ok with the default suggestions" on PERF-LEAD's ladder page): A LAPTOP PART ONE
  // RUNG LOWER than its desktop name - NVIDIA calls it "... Laptop GPU" (an RTX 4070 Laptop is power-limited, well below a
  // desktop 3080: current, not gamer). The integrated rung is the floor; a software renderer is left as the table says
  const gpuClass = raw => {
    const t = gpuTable(raw);
    if (!isSoftware(raw) && /\bLaptop GPU\b/i.test(cleanGpu(raw)) && rank(t.cls) > 0) return { cls: ORDER[rank(t.cls) - 1], why: t.why + ', a laptop part: one rung lower', table: t.cls };
    return t;
  };
  const gpuTable = raw => {
    const s = cleanGpu(raw);
    let m;
    if (!s) return { cls: 'current', why: 'the card did not say its name' };
    if (isSoftware(s)) return { cls: 'potato', why: 'a software renderer (no graphics card in use)' };
    // FIREFOX-NAME: the two newest families it names hold everything from ten years ago to today - the middle, and the player
    // picks. Its other names (an Intel HD, a GTX 480, a Radeon HD) are old or integrated parts, read below as they stand
    if (gpuHidden(s) && /GTX 9\d\d|\bR9\b/i.test(s)) return { cls: 'current', why: 'this browser hides the real name: a middle choice', hidden: true };
    if (gpuHidden(s) && /GTX [4-8]\d\d|GeForce 8800|Radeon HD/i.test(s)) return { cls: 'potato', why: 'an older card' };
    // G1524 (POTATO-DEEP): the integrated parts and the phones take the LAPTOP rung (the user's EliteBook: an Intel HD 620, ~1/3
    // of the GTX 660 potato was cut for); Intel's Iris Xe (96 EU, about a GTX 660) stays potato
    // WS-574b (the user testing on phones, 23 Dec): Samsung's Xclipse and ARM's Immortalis are phone parts too - a big Android
    // tablet (no "Mobile" in its name, a screen over 1100 px) is found by its graphics part alone
    if (/Mali|Adreno|PowerVR|Apple A\d|Videocore|Xclipse|Immortalis/i.test(s)) return { cls: 'laptop', why: 'a phone or tablet graphics part' };
    if (/Intel/i.test(s) && /\bIris\b/i.test(s) && /\bXe\b/i.test(s)) return { cls: 'potato', why: 'Intel Iris Xe graphics' };
    if (/Intel/i.test(s) && /\b(HD|UHD|Iris)\b/i.test(s)) return { cls: 'laptop', why: 'Intel integrated graphics' };
    if (/Radeon\(TM\) Graphics|Radeon Graphics|Radeon Vega \d+ Graphics|Vega \d+ Graphics/i.test(s)) return { cls: 'laptop', why: 'AMD integrated graphics' };
    // WS-574 (MAC-GPU, A0 23 Dec with the user: "I was expecting the game to steer him directly, like it does my HP laptop"):
    // APPLE SILICON. Safari names every Mac "Apple GPU" and Firefox every one "Apple M1, or similar": unknowable, so the safe
    // class. The base M1 / M2 / M3 take the integrated rung as the HP's Intel does (the Lab first, Story / Sandbox greyed); the
    // M4 base (3DMark Wild Life Extreme ~9,100, an M3's ~8,300 + 10 %) the 1 Laptop rung; the Pro, Max and Ultra by their
    // published scores against the table's own anchors (an M4 Pro ~ an RTX 4070 Laptop GPU: current). A later number reads
    // as the newest row known. Intel Macs: the Iris / UHD fall to the Intel rows above, the Radeon Pro parts below
    if (/^Apple GPU$/i.test(s) || (gpuHidden(s) && /^Apple\b/i.test(s))) return { cls: 'laptop', why: 'this browser hides the Apple chip\'s name: the safe choice' };
    if ((m = /^Apple M(\d+)(?:\s+(Pro|Max|Ultra))?\b/i.exec(s))) {
      const gen = +m[1], kind = (m[2] || '').toLowerCase();
      if (!kind) return gen <= 3 ? { cls: 'laptop', why: 'an Apple M' + gen + ' (the base chip): integrated graphics' } : { cls: 'potato', why: 'an Apple M' + gen + ' (the base chip)' };
      if (kind === 'pro') return gen <= 3 ? { cls: 'retro', why: 'an Apple M' + gen + ' Pro (GTX 1650-1660 class)' } : { cls: 'current', why: 'an Apple M' + gen + ' Pro (RTX 4070 Laptop class)' };
      if (kind === 'max') return { cls: 'current', why: 'an Apple M' + gen + ' Max' };
      return gen <= 1 ? { cls: 'current', why: 'an Apple M1 Ultra' } : { cls: 'gamer', why: 'an Apple M' + gen + ' Ultra (RTX 3080 class or stronger)' };
    }
    // the Intel Macs' AMD parts ("AMD Radeon Pro 5500M"): the 5300M-5600M and the iMacs' 5300-5500 XT, 570X-580X and Vega 48-64
    // are the GTX 1650 / RX 580 class (retro); the 5700 and the Mac Pro's W5700X current, a W6800X and up gamer; the older
    // 450-560X and the Vega 16 / 20 the entry class (potato)
    if ((m = /Radeon Pro\s+W?(\d{3,4})/i.exec(s))) {
      const n = +m[1];
      if (n >= 6800 && n < 8000) return { cls: 'gamer', why: 'a Radeon Pro W6800 or stronger' };
      if (n >= 5700 && n < 8000) return { cls: 'current', why: 'a Radeon Pro 5700 / W5700X / W6600' };
      if (n >= 5000 && n < 5700) return { cls: 'retro', why: 'a Radeon Pro 5000 (GTX 1650 class)' };
      if (n >= 570 && n <= 580) return { cls: 'retro', why: 'a Radeon Pro 570-580 (RX 580 class)' };
      if (n >= 400 && n < 570) return { cls: 'potato', why: 'an older Radeon Pro (the entry class)' };
    }
    if ((m = /Radeon Pro\s+Vega\s*(\d+)/i.exec(s))) return +m[1] >= 48 ? { cls: 'retro', why: 'a Radeon Pro Vega 48-64' } : { cls: 'potato', why: 'a Radeon Pro Vega 16 / 20' };
    if ((m = /RTX\s*(\d{2})(\d{2})/i.exec(s))) {
      const series = +m[1], tier = +m[2];
      if (series === 20) return { cls: 'current', why: 'an RTX 20 series card' };
      if (series >= 30) return tier >= 70 ? { cls: 'gamer', why: 'an RTX ' + series + '70 or stronger' } : { cls: 'current', why: 'an RTX ' + series + 'xx below a ' + series + '70' };
    }
    if ((m = /GTX\s*(\d{3,4})/i.exec(s))) {
      const n = +m[1];
      if (n >= 600 && n < 1000) return { cls: 'potato', why: 'a GTX 600-900 series card' };
      if (n >= 1000 && n < 1100) return { cls: 'retro', why: 'a GTX 10 series card' };
      if (n >= 1600 && n < 1700) return { cls: 'retro', why: 'a GTX 16 series card' };
    }
    if (/GeForce\s+(GT|MX)\s*\d{3}/i.test(s) || /\bGT\s*\d{3}\b/.test(s)) return { cls: 'potato', why: 'an entry-level GeForce' };
    if ((m = /RX\s*(\d{3,4})/i.exec(s))) {
      const n = +m[1];
      if (n >= 400 && n < 600) return { cls: 'retro', why: 'a Radeon RX 400 / 500' };
      if (n >= 5000 && n < 6000) return { cls: 'current', why: 'a Radeon RX 5000' };
      if (n >= 6000 && n < 7000) return n >= 6800 ? { cls: 'gamer', why: 'a Radeon RX 6800 or stronger' } : { cls: 'current', why: 'a Radeon RX 6000 below a 6800' };
      if (n >= 7000 && n < 8000) return n >= 7800 ? { cls: 'gamer', why: 'a Radeon RX 7800 or stronger' } : { cls: 'current', why: 'a Radeon RX 7000 below a 7800' };
      if (n >= 9000 && n < 10000) return n >= 9070 ? { cls: 'gamer', why: 'a Radeon RX 9070 or stronger' } : { cls: 'current', why: 'a Radeon RX 9000' };
    }
    if (/RX\s*Vega/i.test(s)) return { cls: 'retro', why: 'a Radeon RX Vega' };
    if (/\bR[79]\s*\d{3}/i.test(s)) return { cls: 'potato', why: 'a Radeon R7 / R9' };
    return { cls: 'current', why: 'a card the table does not know' };
  };

  // ---- THE MEMORY CLASS: the cap the device's memory puts on the preset ------------------------------------------
  // env { mobile, mem } -> { cls, why }. deviceMemory is rounded and capped at 8 by the browsers; absent (Firefox,
  // Safari) it says nothing, and a desktop is not capped on nothing
  // LADDER-1 (A0 9 Dec, the 1060 bench): THE CARD'S OWN MEMORY where its name says it ("GeForce GTX 1060 3GB") - the browser
  // gives no VRAM figure. Housekeeping's census: retro's textures ~2.1 GB at most, laptop / potato ~1.1 GB, so 2 GB or less caps
  // at potato and 3 GB at retro; 4 GB or more, or a name without it, caps nothing. env.gpu is the raw name (decide's env)
  const vramGB = raw => { const m = /\b(\d{1,2})\s?GB\b/i.exec(cleanGpu(raw)); return m ? +m[1] : 0; };
  const memClass = env => {
    if (env.mobile) return { cls: 'potato', why: 'a phone or tablet: a few hundred MB a tab' };
    if (env.mem > 0 && env.mem <= 4) return { cls: 'potato', why: env.mem + ' GB of memory or less' };
    const v = vramGB(env.gpu);
    if (v > 0 && v <= 2) return { cls: 'potato', why: 'the card has ' + v + ' GB of its own memory' };
    if (v === 3) return { cls: 'retro', why: 'the card has 3 GB of its own memory' };
    return { cls: 'gamer', why: env.mem > 0 ? (env.mem >= 8 ? '8 GB of memory or more' : env.mem + ' GB of memory') : 'the browser does not say its memory' };
  };

  // ---- THE PHONE / TABLET TEST --------------------------------------------------------------------------------
  // env { uaMobile (userAgentData.mobile, or undefined), ua, coarse (primary pointer coarse), fine (any fine pointer),
  // minSide (the screen's shorter side, CSS px) } -> the reason, or '' for a computer. A touch laptop has a fine pointer
  // too; an iPad says it is a Mac, so the coarse pointer on a screen of 1100 px or less is what finds it
  const mobileWhy = env => {
    if (env.uaMobile === true) return 'the browser says it is a phone or tablet';
    if (env.uaMobile === undefined && /Android|iPhone|iPad|iPod|Mobile/i.test(env.ua || '')) return 'the browser names a phone or tablet';
    if (env.coarse && !env.fine && env.minSide > 0 && env.minSide <= 1100) return 'a touch screen of ' + env.minSide + ' px with no mouse';
    return '';
  };

  // ---- WHAT THIS DEVICE IS: read once, from the browser -------------------------------------------------------
  const probe = () => {
    const nav = W.navigator || {}, scr = W.screen || {};
    const mq = q => { try { return !!(W.matchMedia && W.matchMedia(q).matches); } catch (e) { return false; } };
    const env = {
      ua: nav.userAgent || '',
      uaMobile: nav.userAgentData && typeof nav.userAgentData.mobile === 'boolean' ? nav.userAgentData.mobile : undefined,
      coarse: mq('(pointer: coarse)'), fine: mq('(any-pointer: fine)'),
      minSide: Math.min(scr.width || 0, scr.height || 0),
      screen: (scr.width || 0) + ' × ' + (scr.height || 0) + (W.devicePixelRatio && W.devicePixelRatio !== 1 ? ' at ' + (+W.devicePixelRatio.toFixed(2)) + 'x' : ''),
      threads: nav.hardwareConcurrency || 0, mem: nav.deviceMemory || 0,
      webgl2: false, gpu: '',
    };
    // the throwaway context: a detached canvas (no listener of the page sees its loss), let go at once
    try {
      const c = W.document.createElement('canvas');
      const gl = c.getContext('webgl2', { failIfMajorPerformanceCaveat: false, powerPreference: 'high-performance' });   // (G1997b: the card the game will use)
      if (gl) {
        env.webgl2 = true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        env.gpu = String((ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || '');
        const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
      }
    } catch (e) {}
    env.mobile = !!mobileWhy(env);
    return env;
  };

  // ---- THE DECISION: pure, tested in GATE GFX ------------------------------------------------------------------
  // (env, store {getItem}, query, nav) -> { screen: 'none' | 'welcome' | 'gate', why, suggest, gpu, mem, gpuName }
  const read = (store, k) => { try { return store.getItem(k); } catch (e) { return null; } };
  // host (A0, 2026-10-03): the box's rigs drive a headed Chrome with webdriver OFF and load from localhost - the welcome
  // held every boot of train 27's gate ("boot timeout"); a player loads from Pages. localhost skips it unless ?welcome=1 / ?devgate=1
  const isLocal = h => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(h || '');
  const decide = (env, store, q, nav, host) => {
    const gpuName = cleanGpu(env.gpu);
    const g = gpuClass(env.gpu), m = memClass(env);
    const out = { screen: 'none', why: '', suggest: lower(g.cls, m.cls), gpu: g, mem: m, gpuName, mobile: mobileWhy(env) };
    if (isRig(nav) && !force('welcome', q) && !force('devgate', q)) { out.why = 'a rig'; return out; }
    if (isLocal(host) && !force('welcome', q) && !force('devgate', q)) { out.why = 'localhost (a rig or a dev server)'; return out; }
    if (/[?&]gfx=[a-z]/.test(q) && !force('welcome', q) && !force('devgate', q)) { out.why = '?gfx= chose the preset'; return out; }
    let rec = null; try { rec = JSON.parse(read(store, KEY) || 'null'); } catch (e) {}
    // WS-455 (the user 22 Dec): THE EXPERIENCE - the player's own choice (profile.js flydiy.experience) is kept; a phone or a
    // tablet stays the phone profile unless the player chose the full game. LAB-MENU (the user, the same night: "All devices
    // launch the menu, we can select lab, sandbox or story"): the one-time offer card is gone - the menu IS the choice -, and
    // a machine BELOW THE FULL GAME'S MINIMUM (out.below) greys the menu's Story and Sandbox (still clickable, a warning first)
    const exp = read(store, EXP_KEY), bw = belowMin(env, g);
    if (bw) out.below = bw;
    // THE LAB'S OWN ADDRESS (lab/index.html sets FLYDIY_LAB_SITE): the Lab at once - no graphics card, no menu (the device gate only)
    if (W.FLYDIY_LAB_SITE) {
      if (!env.webgl2 && !(rec && rec.tried)) { out.screen = 'gate'; out.why = 'no WebGL2'; return out; }
      out.profile = 'phone'; out.why = 'the Lab\'s own address'; return out;
    }
    // PHONE-NO-GATE (the user 3 Nov): a phone or a tablet with WebGL2 is the phone profile at once - no card, whatever an
    // older visit chose there ("try anyway" or "Build on this phone"); ?profile=desktop (profile.js) keeps the trunk
    if (out.mobile && env.webgl2 && !force('devgate', q)) {
      if (!/[?&]profile=desktop(&|$)/.test(q || '') && exp !== 'desktop') out.profile = 'phone';   // (WS-455: the player's full game kept)
      out.why = 'a phone or tablet (' + out.mobile + '): the phone garage'; return out;
    }
    if (force('devgate', q) || (!env.webgl2 && !(rec && rec.tried))) {
      out.screen = 'gate'; out.why = !env.webgl2 ? 'no WebGL2' : '?devgate=1'; return out;
    }
    if (force('welcome', q)) { out.screen = 'welcome'; out.why = '?welcome=1'; return out; }
    if (rec && rec.exp === 'phone' && exp === 'desktop' && env.webgl2) { out.screen = 'welcome'; out.why = 'the full game, chosen after the light experience: its graphics asked once'; return out; }   // WS-455
    if (rec && rec.gpu === gpuName) { out.why = 'this card was seen (' + rec.preset + ')'; return out; }
    // PRESET-PICK (Perf Lead 24 Dec, A0's go for the user's rule of 9 Dec: "the preset auto-picked to match the card, smooth and not
    // too degraded"): a choice saved before the welcome existed (October: those saves hold the old default, gamer) was adopted
    // silently - the user's own GTX 1060 and HD 620 loaded on gamer. A saved preset ABOVE this card's suggestion shows the welcome
    // ONCE for this card (remember() then records it), the saved one a button away (out.saved: the screen's start); a saved preset
    // at or below the suggestion, or a custom mix, is adopted as before
    if (!rec && read(store, 'flydiy.gfx')) {
      let sp = null; try { sp = JSON.parse(read(store, 'flydiy.gfx')).preset; } catch (e) {}
      if (rank(sp) >= 0 && rank(out.suggest) >= 0 && rank(sp) > rank(out.suggest)) { out.screen = 'welcome'; out.saved = sp; out.why = 'a suggestion for this card (the saved choice, ' + sp + ', is above it)'; return out; }
      out.why = 'a choice saved in the menu'; out.adopt = true; return out;
    }
    out.screen = 'welcome'; out.why = rec ? 'a new graphics card' : 'the first visit';
    return out;
  };
  const remember = (store, d, preset, extra) => {
    try { store.setItem(KEY, JSON.stringify(Object.assign({ gpu: d.gpuName, preset, suggested: d.suggest, at: new Date().toISOString().slice(0, 10) }, extra || {}))); } catch (e) {}
  };

  // ---- THE SCREENS ------------------------------------------------------------------------------------------------
  const BACKDROP = 'image-1793954989710_1';   // the float plane under the northern lights, the user's pick 29 Nov (media/tex/shots, shots_pack.json row 0)
  const CSS = `
#welcome { position:fixed; inset:0; z-index:90; display:flex; padding:16px; overflow:auto;
  background:#1a1815 center / cover no-repeat; color:#f4efe6; font:400 14px/1.45 'IBM Plex Sans', ui-sans-serif, system-ui, sans-serif; }
/* WS-833 (the user, an iPhone 16e: the main menu cut at the top, half a button, no scrolling to it): centred by its own auto margins,
   not by the box's align-items: a card taller than the screen then starts at the top and scrolls, never above the scroll origin */
#welcome > * { margin:auto; flex-shrink:0; }
#welcome .wcard { width:min(520px, 100%); background:rgba(26,24,21,.86); border:1px solid rgba(255,255,255,.10); border-radius:10px;
  padding:22px 24px 20px; box-shadow:0 10px 40px rgba(0,0,0,.4); }
#welcome .wbrand { font-size:11px; font-weight:600; letter-spacing:.18em; text-transform:uppercase; color:#97907f; }
#welcome h1 { margin:6px 0 14px; font-size:20px; font-weight:500; }
#welcome .wsec { margin:14px 0 6px; font:600 10px/1 'IBM Plex Sans', sans-serif; letter-spacing:.2em; text-transform:uppercase; color:#97907f; }
#welcome dl { display:grid; grid-template-columns:110px 1fr; gap:5px 12px; margin:0; }
#welcome dt { color:#a59d8f; } #welcome dd { margin:0; color:#d8d1c4; overflow-wrap:anywhere; }
#welcome dd i { font-style:normal; color:#7d766a; }
#welcome .wsug { margin-top:16px; padding:12px 14px; border-radius:8px; background:rgba(230,161,90,.08); border:1px solid rgba(230,161,90,.30); }
#welcome .wsug b { color:#e6a15a; font-weight:600; }
#welcome .wsug small { display:block; margin-top:4px; color:#a59d8f; font-size:12px; }
#welcome .wpills { display:flex; flex-wrap:wrap; gap:6px; margin-top:10px; }
#welcome .wpills[hidden] { display:none; }
#welcome .pill { font:500 12px/1 'IBM Plex Sans', sans-serif; padding:7px 11px; border-radius:12px; cursor:pointer;
  color:#d8d1c4; background:rgba(255,255,255,.05); border:1px solid rgba(255,255,255,.14); }
#welcome .pill.on { color:#1a1815; background:#e6a15a; border-color:#e6a15a; }
#welcome .wfoot { display:flex; align-items:center; gap:14px; margin-top:18px; }
#welcome .wplay { font:600 14px/1 'IBM Plex Sans', sans-serif; letter-spacing:.06em; padding:11px 24px; border-radius:7px; cursor:pointer;
  color:#1a1815; background:#e6a15a; border:1px solid #e6a15a; }
#welcome .wlink { background:none; border:0; padding:0; color:#a59d8f; text-decoration:underline; cursor:pointer; font:inherit; font-size:13px; }
#welcome .wnote { margin-top:12px; color:#7d766a; font-size:12px; }
#welcome .wdev { margin-top:14px; } #welcome .wdev small { color:#7d766a; font-size:12px; font-weight:400; }
#welcome .wbuild { margin-top:10px; padding-top:8px; border-top:1px solid rgba(255,255,255,.08); color:#7d766a; font-size:11px; letter-spacing:.04em; }
#welcome p { margin:8px 0; color:#d8d1c4; }
#welcome button { transition:none; backdrop-filter:none; -webkit-backdrop-filter:none; }
/* G2210 THE MODE MENU: IBM Plex Sans, three greys (ink, mid, dim) and the one accent; every row a 56 px target, 8 px
   apart (MOBILE-GARAGE R1/R3), and what a row would say on hover is written on it (R17: nothing hover-only) */
/* G3360 (CAREERS): the menu wears the garage's look - the --ed-* tokens (editor.css's one token root names #welcome) */
#welcome .wcard.wmenu { width:min(440px, 100%); }
#welcome .wmusic { display:flex; flex-wrap:wrap; align-items:center; gap:8px; margin-top:12px; }
#welcome .wmusicbtn { font:inherit; font-size:12px; padding:4px 10px; border-radius:12px; cursor:pointer; color:#e9e6de;
  background:transparent; border:1px solid rgba(255,255,255,.22); }
#welcome .wmusicbtn.on { color:#1a1815; background:#e6a15a; border-color:#e6a15a; }
#welcome .wmusicsel { font:inherit; font-size:12px; max-width:100%; min-width:0; flex:1 1 140px; color:#e9e6de;
  background:rgba(255,255,255,.06); border:1px solid rgba(255,255,255,.16); border-radius:6px; padding:3px 6px; }
#welcome .wmusicsel option, #welcome .wmusicsel optgroup { color:#1a1815; }
#welcome .wmusicnow { flex-basis:100%; color:#97907f; font-size:11px; min-height:1em; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
#welcome .wmodes { display:flex; flex-direction:column; gap:8px; margin:14px 0 4px; }
#welcome .wmode { display:grid; grid-template-columns:28px 1fr auto; align-items:center; column-gap:12px; min-height:56px; width:100%;
  padding:9px 14px; border-radius:8px; text-align:left; cursor:pointer; color:var(--ed-ink); background:var(--ed-btn-bg);
  border:1px solid var(--ed-btn-bd); font:500 15px/1.25 'IBM Plex Sans', ui-sans-serif, system-ui, sans-serif; font-style:normal;
  letter-spacing:normal; text-transform:none; }   /* the page's buttons are small capitals (style.css): a menu row is a sentence */
#welcome .wmode:hover:not([disabled]) { background:var(--ed-acc-soft); }
/* LAB-MENU (the user 22 Dec): below the full game's minimum Story and Sandbox are greyed - still a button, a warning first */
#welcome .wmode.wdim { opacity:.5; }
#welcome .wwarn { margin:10px 0 2px; padding:8px 12px; border-radius:8px; border:1px solid rgba(230,161,90,.45); color:#e9d9c2;
  background:rgba(230,161,90,.08); font:400 12.5px/1.4 'IBM Plex Sans', sans-serif; }
#welcome .wmode:active { transform:none; }
#welcome .wmode .wico { font-size:17px; line-height:1; text-align:center; color:var(--ed-dim); }
#welcome .wmode small { display:block; margin-top:2px; font:400 12px/1.35 'IBM Plex Sans', sans-serif; color:var(--ed-dim); }
#welcome .wmode .wtag { font:600 10px/1 'IBM Plex Sans', sans-serif; letter-spacing:.16em; text-transform:uppercase; color:var(--ed-faint);
  border:1px solid currentColor; border-radius:10px; padding:4px 8px; }
#welcome .wmode.wgo { border-color:var(--ed-acc); background:var(--ed-acc-soft); }
#welcome .wmode.wgo .wico { color:var(--ed-acc); }
#welcome .wmode:focus-visible { outline:2px solid var(--ed-acc); outline-offset:2px; }
#welcome .wmode[disabled] { cursor:default; color:var(--ed-faint); background:transparent; border-style:dashed; border-color:var(--ed-hair); }
#welcome .wmode[disabled] .wico, #welcome .wmode[disabled] small { color:var(--ed-faint); }
#welcome .wmenu .wnote { color:var(--ed-faint); }
#welcome .wmenu h1 { font:500 18px/1.3 'IBM Plex Sans', sans-serif; color:var(--ed-ink); }
/* G3360 THE CAREERS LIST: a row per career (min 56 px), its three verbs written on it (nothing hover-only), the rename an
   inline field, the delete asked inside the row */
#welcome .wcars { display:flex; flex-direction:column; gap:8px; margin:14px 0 4px; }
#welcome .wcar { display:flex; flex-wrap:wrap; align-items:center; gap:8px 10px; min-height:56px; padding:8px 10px 8px 14px; border-radius:8px;
  box-sizing:border-box; color:var(--ed-ink); background:var(--ed-btn-bg); border:1px solid var(--ed-btn-bd); }
#welcome .wcar .wcn { flex:1 1 160px; min-width:0; font:500 15px/1.25 'IBM Plex Sans', sans-serif; overflow-wrap:anywhere; }
#welcome .wcar .wcn small { display:block; margin-top:2px; font:400 12px/1.35 'IBM Plex Sans', sans-serif; color:var(--ed-dim); }
#welcome .wcar .wca { display:flex; flex-wrap:wrap; gap:6px; }
#welcome .wbtn { min-height:40px; padding:0 12px; border-radius:6px; cursor:pointer; font:500 13px/1 'IBM Plex Sans', sans-serif; font-style:normal;
  letter-spacing:normal; text-transform:none; color:var(--ed-ink); background:var(--ed-btn-bg); border:1px solid var(--ed-btn-bd); }
#welcome .wbtn.wpri { color:var(--ed-acc-ink); background:var(--ed-acc); border-color:var(--ed-acc); }
#welcome .wbtn.wbad { color:var(--ed-acc-ink); background:var(--ed-bad); border-color:var(--ed-bad); }
#welcome .wbtn:focus-visible, #welcome .wname:focus-visible { outline:2px solid var(--ed-acc); outline-offset:2px; }
#welcome .wname { flex:1 1 160px; min-width:0; min-height:40px; padding:0 10px; box-sizing:border-box; border-radius:6px; font:400 14px/1 'IBM Plex Sans', sans-serif;
  font-style:normal; color:var(--ed-ink); background:var(--ed-track); border:1px solid var(--ed-border); }
#welcome .wask { flex:1 1 100%; color:var(--ed-warn); font-size:13px; }
#welcome .wmenu .wlink { color:var(--ed-dim); }
/* the graphics card's own targets on a touch screen (R1/R3); a mouse sees the card as it was */
@media (pointer: coarse) {
  #welcome .wpills { gap:8px; } #welcome .pill { min-height:48px; padding:0 14px; }
  #welcome .wplay { min-height:48px; } #welcome .wlink { min-height:48px; padding:0 4px; }
  #welcome .wbtn, #welcome .wname { min-height:48px; }
}
`;
  const el = (tag, cls, text) => { const e = W.document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const sheet = () => {
    if (W.document.getElementById('welcomeCss')) return;
    const s = el('style'); s.id = 'welcomeCss'; s.textContent = CSS; (W.document.head || W.document.body).appendChild(s);
  };
  const open = () => {
    sheet();
    let o = W.document.getElementById('welcome');
    if (o) o.remove();
    o = el('div'); o.id = 'welcome'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true');
    // THE BACKDROP (A0, the user 2026-10-03: "pick a nice screenshot to put behind - we'll update all these later"): the
    // boot deck's own picture (29 Nov, the user's pick: the float plane under the northern lights), read off its
    // <figure> in #bootShots (the build hashes the file name, so it is found, not spelled), darkened under the card.
    // No picture (a rig, a trimmed deck): the plain. The picture is a whole 32:9 frame under `cover`: a narrower screen
    // sees a cut centred on the figure's data-fx (the aeroplane's x in %), as the boot overlay does.
    try {
      const host = W.document.getElementById('bootShots'), imgs = host ? host.getElementsByTagName('img') : [];
      for (let i = 0; i < imgs.length; i++) { const u = imgs[i].getAttribute('src') || imgs[i].getAttribute('data-src') || '';
        if (u.indexOf(BACKDROP) >= 0) {
          o.style.backgroundImage = 'linear-gradient(rgba(20,18,15,.58), rgba(20,18,15,.72)), url("' + u + '")';
          const fig = imgs[i].parentNode, fx = fig && fig.getAttribute ? parseFloat(fig.getAttribute('data-fx')) : NaN;
          if (isFinite(fx)) o.style.backgroundPosition = 'center, ' + fx + '% 50%';
          break; } }
    } catch (e) {}
    const card = el('div', 'wcard'); o.appendChild(card);
    card.appendChild(el('div', 'wbrand', ((typeof GAME_NAMES !== 'undefined' && GAME_NAMES.game) || 'the game')));   // WINGSMITH: the game's name (01_names.js)
    // WS-947 (the user 1 Jan 2027: "it's not supported in Firefox right now"): measured on a 3080, 14 pictures a second against Chrome's 33 (no
    // multi-draw there). A computer's Firefox only: on an iPhone every browser is Apple's engine; the Lab runs well in it and has no menu
    if (badBrowser(W.navigator)) { const p = el('p', 'wff', 'Firefox isn’t supported right now: the game runs less than half as fast there. Please open it in Chrome or Edge.'); p.style.cssText = 'margin:10px 0 12px;padding:9px 12px;border:1px solid #ffb257;border-radius:8px;color:#ffb257;font-size:14px;line-height:1.45'; card.appendChild(p); }
    (W.document.body || W.document.documentElement).appendChild(o);
    return { o, card };
  };
  // G1535 (UPDATE-NOW): the card's footer says which build this page is ('build 1a2b3c4d · 4 Oct 2026'), last
  const stampFoot = card => {
    const U = W.UPDATE_NOW;
    const t = U && U.stamp ? U.stamp() : (W.FLYDIY_BUILD ? 'build ' + String(W.FLYDIY_BUILD).slice(0, 8) : '');
    if (t) card.appendChild(el('div', 'wbuild', t));
  };
  const facts = (card, env, d) => {
    card.appendChild(el('div', 'wsec', 'Your computer'));
    const dl = el('dl');
    const row = (k, v, note) => { dl.appendChild(el('dt', null, k)); const dd = el('dd', null, v); if (note) { dd.appendChild(W.document.createTextNode(' ')); dd.appendChild(el('i', null, note)); } dl.appendChild(dd); };
    if (d.gpu.hidden) row('graphics', (/NVIDIA|GeForce/i.test(d.gpuName) ? 'an NVIDIA card' : 'an AMD card'), '→ this browser hides its real name (it says "' + d.gpuName.replace(/^(NVIDIA|AMD) /, '') + '")');   // FIREFOX-NAME
    else row('graphics', d.gpuName || (env.webgl2 ? 'not named by the browser' : 'no WebGL2'), env.webgl2 ? '→ ' + LABEL[d.gpu.cls] + ' (' + d.gpu.why + ')' : '');
    row('processor', env.threads ? env.threads + ' threads' : 'not said');
    row('memory', env.mem ? (env.mem >= 8 ? '8 GB or more' : env.mem + ' GB') : 'not said', '→ ' + (d.mem.cls === 'gamer' ? 'no cap' : LABEL[d.mem.cls] + ' at most'));
    row('screen', env.screen || 'not said', d.mobile ? '(' + d.mobile + ')' : '');
    card.appendChild(dl);
  };
  // THE WELCOME: resolves with the preset the player plays on
  const showWelcome = (env, d, opt) => new Promise(res => {
    const { o, card } = open();
    card.appendChild(el('h1', null, opt && opt.recheck ? 'Your computer, checked again' : opt && opt.back ? 'Settings' : 'Welcome'));
    facts(card, env, d);
    let pick = opt && opt.start && ORDER.indexOf(opt.start) >= 0 ? opt.start : d.suggest;
    if (pick === 'laptop' && !(opt && opt.start) && !(W.PROFILE && W.PROFILE.name === 'phone')) pick = 'potato';   // WS-455: the full game's lightest rung is 1 Laptop
    const sug = el('div', 'wsug');
    const sugT = el('div'); sug.appendChild(sugT);
    const sugW = el('small'); sug.appendChild(sugW);
    const pills = el('div', 'wpills'); pills.hidden = !d.gpu.hidden;   // (FIREFOX-NAME: the choice is open when the name is hidden)
    const play = el('button', 'wplay'); play.type = 'button';
    const paint = () => {
      sugT.textContent = ''; sugT.appendChild(W.document.createTextNode(pick === d.suggest ? 'Suggested: ' : 'Chosen: '));
      sugT.appendChild(el('b', null, LABEL[pick]));
      sugW.textContent = pick === d.suggest && d.gpu.hidden ? 'a middle choice, because the card\'s real name is hidden. Pick the one that fits your card: ' + (/NVIDIA|GeForce/i.test(d.gpuName) ?
        LABEL.potato + ' for a GTX 900, ' + LABEL.retro + ' for a GTX 10 or 16, ' + LABEL.current + ' for an RTX up to a 5060, ' + LABEL.gamer + ' for an RTX 3070, 4070, 5070 or better' :
        LABEL.retro + ' for an RX 400 or 500, ' + LABEL.current + ' for an RX 5000, 6600, 7600 or 9060, ' + LABEL.gamer + ' for an RX 6800, 7800, 9070 or better')
        : pick === d.suggest ? 'the lower of the graphics card (' + LABEL[d.gpu.cls] + ') and the memory (' + (d.mem.cls === 'gamer' ? 'no cap' : LABEL[d.mem.cls]) + ') - ' + WHY[pick] : WHY[pick];
      for (const b of pills.children) b.classList.toggle('on', b.dataset.p === pick);
      // G2210: the card that leads to the menu (a first run, or the menu's Settings) uses the preset; the last screen plays
      play.textContent = (opt && (opt.next || opt.back) ? 'Use ' : 'Play on ') + LABEL[pick];
    };
    for (const p of ORDER) {
      if (p === 'laptop' && pick !== 'laptop' && !(W.PROFILE && W.PROFILE.name === 'phone')) continue;   // WS-455: the phone rung is the experience's, not the full game's list
      const b = el('button', 'pill', LABEL[p]); b.type = 'button'; b.dataset.p = p; b.title = WHY[p];
      b.onclick = () => { pick = p; paint(); };
      pills.appendChild(b);
    }
    sug.appendChild(pills);
    card.appendChild(sug);
    const foot = el('div', 'wfoot');
    const other = el('button', 'wlink', 'choose another'); other.type = 'button';
    other.onclick = () => { pills.hidden = !pills.hidden; };
    foot.appendChild(play); foot.appendChild(other);
    // PRESET-PICK: an old save above the suggestion (decide's out.saved) - the suggestion is offered, the saved preset one click away
    if (d.saved && LABEL[d.saved] && !(opt && (opt.back || opt.recheck))) { const keep = el('button', 'wlink', 'keep ' + LABEL[d.saved]); keep.type = 'button'; keep.dataset.act = 'keep'; keep.title = 'the preset this browser had saved'; keep.onclick = () => { o.remove(); res(d.saved); }; foot.appendChild(keep); }
    // G2210: the menu's Settings can be left as it was (resolves null: nothing chosen)
    if (opt && opt.back) { const back = el('button', 'wlink', 'back'); back.type = 'button'; back.onclick = () => { o.remove(); res(null); }; foot.appendChild(back); }
    card.appendChild(foot);
    // LAB-MENU (the user 22 Dec: "Put the mission editor under the dev tab in the menu options for now"): the menu's Settings
    // carries the developer's line - the Mission editor, a light page of its own (the game is left, not loaded), as its old
    // menu row did; in a flight it is the options' DEV tab (app.js, the editors' section)
    if (opt && opt.back) {
      const dev = el('div', 'wdev'); dev.appendChild(el('div', 'wsec', 'Developer'));
      const me = el('button', 'wlink', 'Mission editor'); me.type = 'button'; me.dataset.act = 'missions';
      me.onclick = () => { try { location.href = 'tools/mission_editor.html'; } catch (e) {} };
      dev.appendChild(me); dev.appendChild(el('small', null, ' write the game: contracts, projects, club events - then try them'));
      card.appendChild(dev);
    }
    card.appendChild(el('div', 'wnote', 'Asked once for this graphics card. Every option can be changed later in GRAPHICS, where "re-check my computer" asks again.'));
    stampFoot(card);
    play.onclick = () => { o.remove(); res(pick); };
    paint();
    try { play.focus(); } catch (e) {}
  });
  // THE DEVICE GATE: resolves 'potato' when the player tries anyway (it never resolves otherwise: nothing loads). Only a
  // browser without WebGL2 sees it (or ?devgate=1): a phone with WebGL2 boots the phone profile and never gets here
  // (PHONE-NO-GATE, the user 3 Nov - the "Build on this phone" choice and its card are gone)
  const showGate = (env, d) => new Promise(res => {
    const { card } = open();
    card.appendChild(el('h1', null, ((typeof GAME_NAMES !== 'undefined' && GAME_NAMES.game) || 'the game') + ' needs WebGL2'));
    card.appendChild(el('p', null, 'This browser has no WebGL2, which the game draws with. A recent Chrome, Edge, Firefox or Safari has it, on a computer or a phone.'));
    facts(card, env, d);
    const foot = el('div', 'wfoot');
    const go = el('button', 'wlink', 'try anyway (experimental)'); go.type = 'button';
    go.onclick = () => { W.document.getElementById('welcome').remove(); res('potato'); };
    foot.appendChild(go);
    card.appendChild(foot);
    stampFoot(card);
  });

  // ---- THE MODES (G2210, WELCOME-MODES; GAME-2026-10-06 §14) ---------------------------------------------------------
  // READY: what a mode needs before it can be offered. The career: CAREER-START (§15 row 13). Garage only: the boot's
  // world-free path (MOBILE-GARAGE M1; today the garage-only boot exists only as the rig's ten source transforms of app.js,
  // tools/perf/mobile_garage_node.js), so it is shown, disabled, and ?mode=garage boots the sandbox
  const MODES = ['sandbox', 'career', 'garage'];
  // G2740 (CAREER-ON, the user 13 Oct: "Let's push career tonight"): the career is READY - New career and Continue are live
  const READY = { sandbox: true, career: true, garage: false };
  // ---- THE CAREERS (G3360, CAREERS): the index and the documents, read here before the core loads ---------------------
  // A career is a player document under flydiy.career.<id> (74_career.js careerKey: the core's CAREER_KEY + id). The index
  // flydiy.careers = { ids: [...], last: id } lists the player's; 'main' (G2740's one slot) is migrated in place as the first
  // entry (its key kept: no save moves); a new id is 'c' + base36 time; 'dev' (?career=1) is never listed. A document that
  // does not parse (or is no career) is skipped, kept on its key; an id whose document never came (a New career closed
  // before app.js wrote it) leaves the index. G2740's fresh flag and .prev backup retire: a New career never overwrites one.
  const CAREERS_KEY = 'flydiy.careers', CAREER_PRE = 'flydiy.career.', CAREER_FRESH_KEY = 'flydiy.career.fresh';
  const CAREER_NAME = 'your career', CAREER_NAME_MAX = 40;
  const STORY_OF = 8;                      // the story's beats T0-T7 (79_story.js STORY_BEATS; GATE STORY holds the count)
  const careerIdOk = id => typeof id === 'string' && /^(main|c[0-9a-z]{1,16})$/.test(id);
  const write = (store, k, v) => { try { store.setItem(k, v); return true; } catch (e) { return false; } };
  const drop = (store, k) => { try { store.removeItem(k); } catch (e) {} };
  const careerDoc = (store, id) => {
    try { const d = JSON.parse(read(store, CAREER_PRE + id) || 'null'); return d && typeof d === 'object' && d.mode === 'career' && d.career && typeof d.career === 'object' ? d : null; }
    catch (e) { return null; }
  };
  // one career as the menu shows it -> { id, name, line } or null (a broken document: skipped)
  const careerRow = (store, id) => {
    const d = careerIdOk(id) ? careerDoc(store, id) : null;
    if (!d) return null;
    const c = d.career, s = c.story && typeof c.story === 'object' ? c.story : null, m = s && /^T(\d)$/.exec(s.beat || '');
    const line = s && (s.open || s.beat === 'open') ? 'the story done, the island open'
      : m ? 'the story · ' + (+m[1] + 1) + ' of ' + STORY_OF
      : c.started ? 'started ' + c.started : 'a career';
    return { id, name: (typeof c.name === 'string' && c.name.trim()) || CAREER_NAME, line };
  };
  const careersWrite = (store, X) => write(store, CAREERS_KEY, JSON.stringify({ ids: X.ids.slice(), last: X.last }));
  // the index as it stands, migrated: { ids, last } (written back when the read changed it)
  const careersRead = store => {
    let x = null; try { x = JSON.parse(read(store, CAREERS_KEY) || 'null'); } catch (e) {}
    const was = x && Array.isArray(x.ids) ? x.ids : [], ids = [];
    for (const id of was) if (careerIdOk(id) && ids.indexOf(id) < 0 && read(store, CAREER_PRE + id) != null) ids.push(id);
    if (ids.indexOf('main') < 0 && careerDoc(store, 'main')) ids.unshift('main');
    const live = ids.filter(id => careerRow(store, id));
    const last = x && live.indexOf(x.last) >= 0 ? x.last : (live.length ? live[live.length - 1] : null);
    const X = { ids, last };
    if (!x || JSON.stringify(was) !== JSON.stringify(ids) || x.last !== last) careersWrite(store, X);
    if (read(store, CAREER_FRESH_KEY) != null) drop(store, CAREER_FRESH_KEY);
    return X;
  };
  // the careers the menu lists, in the index's order (broken documents skipped)
  const careersList = store => careersRead(store).ids.map(id => careerRow(store, id)).filter(Boolean);
  const careersLast = store => { const X = careersRead(store); return X.last ? careerRow(store, X.last) : null; };
  // A NEW CAREER: a new id beside the others (never one in use), its default name ("your career", "your career 2", ...);
  // listed and made the last at once - app.js writes its document (careerNew) under that id
  const careersNew = (store, now) => {
    let raw = [];                            // the ids as written (one not started yet is no id to take either)
    try { const x = JSON.parse(read(store, CAREERS_KEY) || 'null'); if (x && Array.isArray(x.ids)) raw = x.ids; } catch (e) {}
    const X = careersRead(store);
    let t = Math.max(1, Math.floor(+now || 0)), id;
    do { id = 'c' + (t++).toString(36); } while (X.ids.indexOf(id) >= 0 || raw.indexOf(id) >= 0 || read(store, CAREER_PRE + id) != null);
    const names = X.ids.map(i => careerRow(store, i)).filter(Boolean).map(r => r.name);
    let name = CAREER_NAME, n = 2;
    while (names.indexOf(name) >= 0) name = CAREER_NAME + ' ' + n++;
    X.ids.push(id); X.last = id; careersWrite(store, X);
    return { id, name };
  };
  const careersPick = (store, id) => { const X = careersRead(store); if (!careerRow(store, id)) return false; X.last = id; careersWrite(store, X); return true; };
  // RENAME: the document's own career.name (the rest of it untouched) -> the name kept, or null (refused: empty, broken)
  const careersRename = (store, id, name) => {
    const nm = String(name == null ? '' : name).replace(/\s+/g, ' ').trim().slice(0, CAREER_NAME_MAX);
    const d = careerIdOk(id) ? careerDoc(store, id) : null;
    if (!nm || !d) return null;
    d.career.name = nm;
    return write(store, CAREER_PRE + id, JSON.stringify(d)) ? nm : null;
  };
  // DELETE (confirmed by the menu first): the document and its index entry; the last moves to the newest left
  const careersDelete = (store, id) => {
    if (!careerIdOk(id)) return false;
    const X = careersRead(store);
    drop(store, CAREER_PRE + id);
    X.ids = X.ids.filter(i => i !== id);
    const live = X.ids.filter(i => careerRow(store, i));
    if (X.last === id || live.indexOf(X.last) < 0) X.last = live.length ? live[live.length - 1] : null;
    careersWrite(store, X);
    return read(store, CAREER_PRE + id) == null;
  };
  const badBrowser = nav => { const u = String((nav && nav.userAgent) || ''); return /Firefox\/\d/.test(u) && !/Seamonkey|Android|Mobile|Tablet|FxiOS/i.test(u) && !W.FLYDIY_LAB_SITE; };   // (WS-947)
  // the career a load plays: the page globals app.js reads (welcome.js writes them alone, like FLYDIY_MODE)
  const careerChoose = (id, name) => { W.FLYDIY_CAREER_ID = id; W.FLYDIY_CAREER_NAME = name || null; };
  // (query, navigator, host) -> { mode: a MODES entry, or null for the menu; why; asked: what ?mode= said }. Pure, GATE GFX
  const decideMode = (q, nav, host) => {
    const m = /[?&]mode=([a-z]+)/.exec(q || ''), asked = m ? m[1] : null;
    if (W.FLYDIY_LAB_SITE) return { mode: 'garage', why: 'the Lab\'s own address (lab/)', asked, lab: true };
    // G2320 (CAREER-WIRE): ?career=1 is THE DEV CAREER (app.js: flydiy.career.dev) - the career mode for the page's
    // game code, on any host and on the rigs. (G2740: the menu's career - New career / Continue - is flydiy.career.main)
    if (/[?&]career=1(&|$)/.test(q || '')) return { mode: 'career', why: '?career=1: the dev career', asked, dev: true };
    if (asked && MODES.indexOf(asked) >= 0) return READY[asked] ? { mode: asked, why: '?mode=' + asked, asked }
      : { mode: 'sandbox', why: '?mode=' + asked + ' is not built yet: the sandbox', asked };
    if (force('welcome', q) || force('devgate', q)) return { mode: null, why: 'forced (?welcome=1 / ?devgate=1)', asked };
    // WS-832: the browser threw the page away while the player was in another tab or app - it opens where they were, no menu
    { const a = W.FLYDIY_AWAY; if (a && a.mode && (MODES.indexOf(a.mode) >= 0 || a.mode === 'garage')) return { mode: a.mode, why: 'back from another tab: the browser had thrown the page away', asked, away: true }; }
    if (isRig(nav)) return { mode: 'sandbox', why: 'a rig (implicitly the sandbox)', asked };
    if (isLocal(host)) return { mode: 'sandbox', why: 'localhost (a rig or a dev server; implicitly the sandbox)', asked };
    // LAB-TRIP (the user 25 Dec): the Lab's test flight, out and back, is one visit - its page loads show no menu (profile.js inTrip)
    if (W.PROFILE && W.PROFILE.inTrip) return { mode: 'garage', why: 'the Lab\'s test flight, there and back', asked };
    return { mode: null, why: 'the menu, at every load', asked };
  };
  // the preset the page will load on, for the Settings row: the link's ?gfx=, the pick made on this screen, the saved one
  const presetNow = (store, q, pick) => {
    const g = /[?&]gfx=([a-z]+)/.exec(q || '');
    if (g && LABEL[g[1]]) return g[1];
    if (pick) return pick;
    try { const v = JSON.parse(read(store, 'flydiy.gfx') || 'null'); if (v && v.preset) return v.preset; } catch (e) {}
    try { const r = JSON.parse(read(store, KEY) || 'null'); if (r && LABEL[r.preset]) return r.preset; } catch (e) {}   // the card's, before a load saved it
    return '';
  };
  // THE CAREERS LIST (G3360): resolves 'career' (a career continued: FLYDIY_CAREER_ID set) or null (back to the menu).
  // Each row: Continue, Rename (an inline field: Enter or Save keeps it, Escape or Cancel leaves it), Delete (asked inside
  // the row - the page cannot show a confirm() - then the document and its index entry go)
  const showCareers = store => new Promise(res => {
    const { o, card } = open();
    card.classList.add('wmenu');
    card.appendChild(el('h1', null, 'Careers'));
    const list = el('div', 'wcars'); list.setAttribute('role', 'list');
    card.appendChild(list);
    const btn = (label, act, cls, on) => { const b = el('button', 'wbtn' + (cls ? ' ' + cls : ''), label); b.type = 'button'; b.dataset.act = act; b.onclick = on; return b; };
    let edit = null, ask = null;                    // the row being renamed / asked about
    const paint = () => {
      list.textContent = '';
      let rows = [];
      try { rows = careersList(store); } catch (e) { rows = []; }
      if (!rows.length) list.appendChild(el('div', 'wnote', 'No career saved. New career, in the menu, starts one.'));
      for (const r of rows) {
        const it = el('div', 'wcar'); it.dataset.id = r.id; it.setAttribute('role', 'listitem');
        const acts = el('div', 'wca');
        if (edit === r.id) {
          const inp = el('input', 'wname'); inp.type = 'text'; inp.value = r.name; inp.maxLength = CAREER_NAME_MAX;
          inp.setAttribute('aria-label', 'the career’s name');
          const keep = () => { careersRename(store, r.id, inp.value); edit = null; paint(); };
          inp.onkeydown = e => { if (e && e.key === 'Enter') keep(); else if (e && e.key === 'Escape') { edit = null; paint(); } };
          it.appendChild(inp);
          acts.appendChild(btn('Save', 'save', 'wpri', keep));
          acts.appendChild(btn('Cancel', 'cancel', '', () => { edit = null; paint(); }));
          it.appendChild(acts); list.appendChild(it);
          try { inp.focus(); } catch (e) {}
          continue;
        }
        const nm = el('span', 'wcn', r.name); nm.appendChild(el('small', null, r.line)); it.appendChild(nm);
        if (ask === r.id) {
          it.appendChild(el('span', 'wask', 'Delete “' + r.name + '”? Its contracts, money and fleet go for good. The saved builds stay.'));
          acts.appendChild(btn('Delete', 'confirm', 'wbad', () => { careersDelete(store, r.id); ask = null; paint(); }));
          acts.appendChild(btn('Keep it', 'keep', '', () => { ask = null; paint(); }));
        } else {
          acts.appendChild(btn('Continue', 'continue', 'wpri', () => { careersPick(store, r.id); careerChoose(r.id); o.remove(); res('career'); }));
          acts.appendChild(btn('Rename', 'rename', '', () => { edit = r.id; ask = null; paint(); }));
          acts.appendChild(btn('Delete', 'delete', '', () => { ask = r.id; edit = null; paint(); }));
        }
        it.appendChild(acts); list.appendChild(it);
      }
    };
    paint();
    const foot = el('div', 'wfoot');
    const back = el('button', 'wlink', 'back'); back.type = 'button'; back.onclick = () => { o.remove(); res(null); };
    foot.appendChild(back); card.appendChild(foot);
    stampFoot(card);
  });
  // THE MENU: resolves with the mode chosen. Settings opens the graphics card in place and comes back here.
  // LAB-MENU (the user, 22 Dec ~02:10: "have the lab under the main menu ... All devices launch the menu, we can select lab,
  // sandbox or story. Remove the rest. Story would then show a list of saves or a new carreer, so we keep the menu clean.
  // Anyone can access anything (for now) ... If minimal settings have been selected, buttons career and sandbox are greyed
  // out. You can still click them, but there is a warning message before. Under the laptop settings, there is a warning, but
  // the buttons aren't greyed out"; then "keep the options under the main menu pls"; the Mission editor "under the dev tab in
  // the menu options"). Four rows: the Lab (the phone profile, any device), Sandbox, Story (the careers, a screen of its own),
  // Settings. Garage only went (the Lab is it); the Mission editor is in Settings' developer line and the options' DEV tab.
  // The names are profile.js's (EXP), never spelt here (GATE EXPERIENCE 2c)
  const NAMES = () => (W.PROFILE && W.PROFILE.EXP) || { phone: 'the light experience', desktop: 'the full game' };
  // the row maker, shared by the menu and the Story screen (one look, one data-mode per row: the gates press them by it)
  const rowMaker = (list, BETA) => (k, ico, label, sub, tag, on) => {
    // BETA-MENU (the user 23 Dec: "Hotfix the beta. The rule is that it's the normal menu minus the story button"; was the 3 Dec
    // Sandbox + Settings only): the beta hides the Story row alone (its careers' screen is only reached through it)
    if (BETA && k === 'story') return el('button', 'wmode');
    const b = el('button', 'wmode'); b.type = 'button'; b.dataset.mode = k; b.setAttribute('role', 'menuitem');
    b.appendChild(el('span', 'wico', ico));
    const t = el('span', null, label); if (sub) t.appendChild(el('small', null, sub)); b.appendChild(t);
    b.appendChild(tag ? el('span', 'wtag', tag) : el('span'));
    if (on) b.onclick = on; else { b.disabled = true; b.setAttribute('aria-disabled', 'true'); }
    list.appendChild(b);
    return b;
  };
  // how far below the full game this machine (or its chosen rung) stands: 'below' (greyed, a warning card first: under the
  // minimum - an integrated or phone graphics part, 2 threads, a phone - or the 0 rung chosen), 'light' (a warning line: the
  // 1 Laptop class or rung), '' (nothing said). why: the reason, in the player's words
  const fullFit = (d, pre) => {
    if (d && (d.below || d.mobile)) return { level: 'below', why: d.below || d.mobile };
    if (pre === 'laptop') return { level: 'below', why: 'the graphics are set to ' + (LABEL.laptop || 'the lightest rung') };
    if (pre === 'potato' || (d && d.suggest === 'potato')) return { level: 'light', why: pre === 'potato' ? 'the graphics are set to ' + LABEL.potato : 'a light graphics card' };
    return { level: '', why: '' };
  };
  // THE WARNING CARD (a greyed row pressed): resolves true (go on) or false (back to the menu)
  const showWarn = (what, fit) => new Promise(res => {
    const N = NAMES();
    const { o, card } = open();
    card.classList.add('wmenu');
    card.appendChild(el('h1', null, what + ' needs more than this computer has'));
    card.appendChild(el('p', null, 'This computer is below ' + N.desktop + '\'s minimum (' + fit.why + '). The island can take many minutes to load and fly slowly here; ' +
      N.phone + ' is made for it: the garage and the test field, in seconds.'));
    const foot = el('div', 'wfoot');
    const go = el('button', 'wplay', 'Open ' + what + ' anyway'); go.type = 'button'; go.dataset.act = 'proceed';
    const back = el('button', 'wlink', 'back'); back.type = 'button'; back.dataset.act = 'back';
    go.onclick = () => { o.remove(); res(true); };
    back.onclick = () => { o.remove(); res(false); };
    foot.appendChild(go); foot.appendChild(back); card.appendChild(foot);
    stampFoot(card);
    try { back.focus(); } catch (e) {}
  });
  // the experience a row leads to: the Lab = the phone profile, Sandbox / Story = the trunk; remembered (profile.js
  // flydiy.experience: the GRAPHICS switch and the next boot's profile follow it); switched here, before the island loader
  // reads anything (the offer card did the same, G2100's device gate before it)
  const takeExp = x => {
    const P = W.PROFILE; if (!P) return;
    try { if (P.expSet) P.expSet(x); } catch (e) {}
    if (P.name !== x && P.set) P.set(x, 'the player chose ' + NAMES()[x] + ' in the menu');
  };
  const showMenu = (env, d, store) => new Promise(res => {
    const { o, card } = open();
    card.classList.add('wmenu');
    const list = el('div', 'wmodes'); list.setAttribute('role', 'menu');
    // BETA (the user 3 Dec: 'a test version with only sandbox accessible from the menu ... keep the graphic setting option'):
    // beta.html (or ?beta=1) showed Sandbox and Settings only; since the user's 23 Dec ruling it is the normal menu minus Story
    // (rowMaker), the below-minimum warning and greying included
    let BETA = false;
    // (?beta=0 leaves it: the remembered flag cleared - a browser that opened beta.html once is the game again)
    // (the user 4 Dec, 'stuck in beta test mode': the address alone - ?beta=1 - makes the beta; the old remembered flag is cleared)
    try { localStorage.removeItem('flydiy.beta'); BETA = /[?&]beta=1(&|$)/.test(location.search || ''); } catch (e) {}
    const row = rowMaker(list, BETA);
    const done = m => { o.remove(); res(m); };
    const N = NAMES(), XW = (W.PROFILE && W.PROFILE.EXP_WHY) || {};
    const pre = presetNow(store, search(), API.pick), fit = fullFit(d, pre);
    // a greyed row: still a button, the warning card first (back = this menu again)
    const full = (what, then) => () => {
      if (fit.level !== 'below') { then(); return; }
      o.remove();
      showWarn(what, fit).then(go => (go ? then() : showMenu(env, d, store).then(res)));
    };
    const lab = row('lab', '⚒', N.phone, (XW.phone || 'build your planes and test-fly them') + ' - the builder\'s minimum, any computer or phone', '',
      () => { takeExp('phone'); done('garage'); });
    const go = row('sandbox', '◇', 'Sandbox', 'everything free: the garage, the island, every aeroplane', '', full('Sandbox', () => { takeExp('desktop'); done('sandbox'); }));
    go.classList.add('wgo');
    const story = row('story', '▶', 'Story', 'your careers, or a new one: contracts, money, your own fleet', READY.career ? '' : 'coming',
      READY.career ? full('Story', () => {
        o.remove();
        showStory(store).then(m => { if (m) { takeExp('desktop'); res(m); } else showMenu(env, d, store).then(res); });
      }) : null);
    if (fit.level === 'below') { go.classList.add('wdim'); story.classList.add('wdim'); }
    row('settings', '⚙', 'Settings', 'graphics: ' + (LABEL[pre] || pre || 'not chosen yet'), '', () => {
      o.remove();
      const saved = presetNow(store, '', null);
      showWelcome(env, d, { back: true, start: API.pick || (LABEL[saved] ? saved : d.suggest) }).then(p => {
        // a preset chosen here is taken like the first run's (gfx_settings.js reads WELCOME.pick); the same preset as the
        // saved one is no choice, so a custom mix made in GRAPHICS is kept
        if (p && (p !== saved || API.pick)) { API.pick = p; remember(store, d, p); }
        showMenu(env, d, store).then(res);
      });
    });
    card.appendChild(list);
    if (fit.level) card.appendChild(el('div', 'wwarn', fit.level === 'below'
      ? 'Below ' + N.desktop + '\'s minimum here (' + fit.why + '): ' + N.phone + ' is the one made for this computer. Story and Sandbox still open, after a warning.'
      : 'A light computer for ' + N.desktop + ' (' + fit.why + '): the island loads slowly and flies on the lightest pictures. ' + N.phone + ' is quick here.'));
    // AUDIO-ROBUST 5 (the user 22 Nov): the music, on by default from the menu on - its switch and what plays (a station,
    // Random, Radio Jolene, or one song): audio/menu_music.js, in the BOOT slot ahead of this file
    try { if (W.MENU_MUSIC && W.MENU_MUSIC.mount) W.MENU_MUSIC.mount(card); } catch (e) {}
    card.appendChild(el('div', 'wnote', 'Shown at every start. The sandbox is the game as it has always been.'));
    stampFoot(card);
    try { (fit.level === 'below' ? lab : go).focus(); } catch (e) {}
  });
  // STORY (LAB-MENU): the careers' own screen - Continue (the last played), New career, New career without the tutorial,
  // Careers... (the list: continue / rename / delete). Resolves 'career' (FLYDIY_CAREER_ID set) or null (back to the menu)
  const showStory = store => new Promise(res => {
    const { o, card } = open();
    card.classList.add('wmenu');
    card.appendChild(el('h1', null, 'Story'));
    const list = el('div', 'wmodes'); list.setAttribute('role', 'menu');
    const row = rowMaker(list, false);
    const done = m => { o.remove(); res(m); };
    // G3360 (CAREERS): Continue = the last played (its name and a line); New career = a NEW id beside the others;
    // Careers... = the list (shown once there is one)
    let all = [], c = null;
    try { all = careersList(store); c = careersLast(store); } catch (e) { all = []; c = null; }
    const cont = c ? row('continue', '▶', 'Continue', '“' + c.name + '” · ' + c.line, '', () => { careersPick(store, c.id); careerChoose(c.id); done('career'); }) : null;
    const nw = row('career', '✚', 'New career', all.length ? 'a new career beside your ' + (all.length === 1 ? 'other one' : all.length + ' others') : 'contracts, money, your own fleet', '',
      () => { const n = careersNew(store, Date.now()); careerChoose(n.id, n.name); done('career'); });
    // TUTORIAL-LOCK (the user 13 Nov: "skip tutorial = a choice at the start, later a menu item"): a new career that starts
    // where the tutorial ends - the one checkpoint (79_story.js storySkip): Rufus, the cabin and the WWII field, day 3
    row('careerSkip', '⏭', 'New career, no tutorial', 'start where the tutorial ends: your ultralight, the cabin and the field, day 3', '',
      () => { const n = careersNew(store, Date.now()); careerChoose(n.id, n.name); W.FLYDIY_CAREER_SKIP = true; done('career'); });
    if (all.length) row('careers', '☰', 'Careers…', all.length + (all.length === 1 ? ' career' : ' careers') + ': continue, rename or delete', '', () => {
      o.remove();
      showCareers(store).then(m => (m ? res(m) : showStory(store).then(res)));
    });
    card.appendChild(list);
    const foot = el('div', 'wfoot');
    const back = el('button', 'wlink', 'back'); back.type = 'button'; back.onclick = () => { o.remove(); res(null); };
    foot.appendChild(back); card.appendChild(foot);
    stampFoot(card);
    try { (cont || nw).focus(); } catch (e) {}
  });

  // ---- THE LOST CONTEXT -----------------------------------------------------------------------------------------
  // GL-LOSS (10 Dec, map reds): A RESTORED CONTEXT DOES NOT BRING THE WORLD BACK. The browser gives the context back after a moment
  // and three uploads what it still holds, but the world gave its CPU copies back once uploaded (assets.js GPU_ONLY_GEO,
  // house_tarr.js, the bakes drawn once): no near ground, no clouds, buildings without walls - and this message used to go away
  // over it. It STAYS now, the flight held and the broken world not drawn under it, until the player reloads. One page is made
  // whole: the phone's garage, the studio with no world behind it (GATE CTXRESTORE, WS-051) - there it goes as before.
  const glComesBack = () => { try { return !!(W.PROFILE && W.PROFILE.is('room', 'studio') && !W.WORLD); } catch (e) { return false; } };
  const inFlight = () => { try { const h = W.FLYDIY_HOLDS && W.FLYDIY_HOLDS(); return !!(h && !h.inGarage); } catch (e) { return false; } };
  const loading = () => { try { return !!(W.BOOT && W.BOOT.state !== 'gone'); } catch (e) { return false; } };
  // A SECOND LOSS SOON AFTER THE RELOAD (A0): the same reload again would only go round, so the lighter preset is then the button.
  // The tab remembers its last loss (sessionStorage outlives a reload), read once here: two losses of one page are not a reload
  const GLAGAIN = 'flydiy.gl.at', AGAIN_MS = 15 * 60e3;
  let lostAt0 = 0; try { lostAt0 = +W.sessionStorage.getItem(GLAGAIN) || 0; } catch (e) {}
  let holdT = null;
  // the flight held as the player's own Pause holds it (back_guard.js's way): nothing flies on, or crashes, under the message
  const holdGame = () => {
    try { const b = W.document.getElementById('bPause'); if (b && !b.hidden && !b.classList.contains('on')) b.click(); } catch (e) {}
    try { if (W.FLYDIY_UI_HOLD) W.FLYDIY_UI_HOLD(true); } catch (e) {}
  };
  // the reload keeps the aeroplane on the bench, saved or not (garage.js's autosave, written now: the Update pill's own door)
  const reloadGame = (preset, again) => {
    try { if (W.UPDATE_NOW && W.UPDATE_NOW.saveAll) W.UPDATE_NOW.saveAll(); } catch (e) {}
    if (again) { try { W.PROFILE.flyAgain(); } catch (e) {} }   // WS-824: the test flight's intent stored again (profile.js)
    try { if (W.BACK_GUARD && W.BACK_GUARD.release) W.BACK_GUARD.release(); } catch (e) {}   // the game's own reload: no "leave site?" (WS-831)
    if (preset) { try { const u = new URL(W.location.href); u.searchParams.set('gfx', preset); W.location.href = u.toString(); return; } catch (e) {} }
    W.location.reload();
  };
  // WS-832 (the user 29 Dec: "I look things up in other tabs and apps, come back, and most of the time have to reload the game"):
  // A LOSS WHILE THE PAGE WAS AWAY IS THE GAME'S TO MEND, NOT THE PLAYER'S. Lost while hidden, or within AWAY_MS of being seen
  // again (the browser tells late), the game comes back by itself: a short plain message (never the page's bare blue), then
  //   - every page given back, the phone's garage included (its 2D canvases may come back blank: below): the reload, at once;
  //   - a context NEVER given back: the reload after NEVER_MS seen;
  // the reload saves the work, marks where the player is (app.js FLYDIY_AWAY_MARK: the next load opens there, no menu, the eye kept;
  // a test flight flies again, profile.js awayFly) and asks no "leave site?". A second loss within AGAIN_MS is the card below,
  // the player's choice, the lighter preset offered: never a loop. A loss in view (the card's memory ran out in play) is the card.
  const AWAY_MS = 3000, NEVER_MS = 8000;
  let shownAt = -1e12;
  try { if (W.document && W.document.addEventListener) W.document.addEventListener('visibilitychange', () => { if (W.document.visibilityState !== 'hidden') shownAt = Date.now(); }); } catch (e) {}
  const lostAway = () => { try { const D = W.document; return !!D && (D.visibilityState === 'hidden' || Date.now() - shownAt < AWAY_MS); } catch (e) { return false; } };
  const AUTO = { on: false, seenMs: 0, t: null, reloads: 0 };
  const autoReload = () => {
    if (AUTO.reloads++) return;
    try { if (W.UPDATE_NOW && W.UPDATE_NOW.saveAll) W.UPDATE_NOW.saveAll(); } catch (e) {}
    try { if (W.FLYDIY_AWAY_MARK) W.FLYDIY_AWAY_MARK(); W.FLYDIY_AWAY_KEEP = true; } catch (e) {}
    try { if (W.PROFILE && W.PROFILE.flight && W.PROFILE.awayFly) W.PROFILE.awayFly(true); } catch (e) {}
    try { if (W.BACK_GUARD && W.BACK_GUARD.release) W.BACK_GUARD.release(); } catch (e) {}
    try { W.location.reload(); } catch (e) {}
  };
  const autoMsg = back => {
    AUTO.on = true;
    if (!back) { holdGame(); if (!holdT && W.setInterval) holdT = W.setInterval(holdGame, 500); }
    if (!(W.document.getElementById('welcome') && !W.FLIGHT_PROBE)) {
      const { card } = open();
      try { W.document.getElementById('welcome').style.zIndex = '2147483647'; } catch (e) {}
      card.appendChild(el('h1', null, 'The game is coming back'));
      card.appendChild(el('p', null, 'The browser put the graphics away while the game was in the background. One moment: your aeroplane is saved.'));
    }
    // a context never given back: the reload, once the page has been seen NEVER_MS (hidden, the browser may yet give it back)
    if (W.setInterval && !AUTO.t) AUTO.t = W.setInterval(() => {
      try { if (W.document.visibilityState !== 'hidden') AUTO.seenMs += 500; } catch (e) {}
      if (AUTO.seenMs >= NEVER_MS) { W.clearInterval(AUTO.t); AUTO.t = null; autoReload(); }
    }, 500);
  };
  W.FLYDIY_GL_AUTO = () => ({ on: AUTO.on, seenMs: AUTO.seenMs, reloads: AUTO.reloads });
  const lostMsg = () => {
    const back = glComesBack();
    const again2 = lostAt0 > 0 && Date.now() - lostAt0 < AGAIN_MS;
    try { W.sessionStorage.setItem(GLAGAIN, String(Date.now())); } catch (e) {}
    if (!again2 && lostAway()) return autoMsg(back);   // WS-832
    // held again twice a second: lost while the world loads, the flight begins later, under the message
    if (!back) { holdGame(); if (!holdT && W.setInterval) holdT = W.setInterval(holdGame, 500); }
    if (W.document.getElementById('welcome') && !W.FLIGHT_PROBE) return;   // a start screen, nothing built yet
    const { card } = open();
    // over EVERY layer: Tim's band, the Contracts pill and the HUD's round buttons (2147482xxx) stood on it and took the press
    try { W.document.getElementById('welcome').style.zIndex = '2147483647'; } catch (e) {}
    const g = (W.GFX && W.GFX.get && W.GFX.get()) || {}, at = ORDER.indexOf(ORDER.indexOf(g.preset) >= 0 ? g.preset : g.build), lighter = at > 0 ? ORDER[at - 1] : null;
    card.appendChild(el('h1', null, 'The graphics card stopped drawing'));
    card.appendChild(el('p', null, 'The browser took the graphics card away from the game. This can happen when its memory runs out. The world cannot be drawn any more: reload the game to go on.'));
    // WS-824 (A0 29 Dec, a weak phone lost its graphics in a test flight): a phone's test flight offers to fly again - the reload
    // comes back on the test field with the same aeroplane (the working build, saved), the flight from its start: no resume
    let again = false; try { again = !!(W.PROFILE && W.PROFILE.flight && W.PROFILE.flyAgain); } catch (e) {}
    card.appendChild(el('p', null, again ? 'Your aeroplane and your progress are saved. This flight ends here. Reload and fly again.'
      : inFlight() && !loading() ? 'Your aeroplane and your progress are saved. This flight is not: it ends here.' : 'Your aeroplane and your progress are saved.'));
    if (again2 && lighter) card.appendChild(el('p', null, 'It happened again soon after a reload. Lighter graphics (' + (LABEL[lighter] || lighter) + ') use less of the card’s memory.'));
    const foot = el('div', 'wfoot');
    foot.style.flexWrap = 'wrap';   // each button's words on one line; a narrow screen puts the link under the button
    const button = (cls, text, preset) => { const b = el('button', cls, text); b.type = 'button'; b.style.whiteSpace = 'nowrap'; b.onclick = () => reloadGame(preset, again); foot.appendChild(b); return b; };
    const main = again2 && lighter ? button('wplay', again ? 'Fly again on lighter graphics' : 'Reload on lighter graphics', lighter) : button('wplay', again ? 'Reload and fly again' : 'Reload the game', null);
    main.id = 'glReload';
    if (lighter) { if (again2) button('wlink', 'reload as it is', null); else button('wlink', 'reload on lighter graphics', lighter); }
    // the flight log of this session, now: the message covers the bug button. It is in the browser's store too (written at the
    // loss): after the reload the graphics panel's "flight log", "previous session" saves the same one
    if (W.FLIGHT_REC && W.FLIGHT_REC.save) {
      const s = button('wlink wlog', 'save the log', null), bad = () => { s.textContent = 'the log could not be saved'; };
      s.onclick = () => { try { W.FLIGHT_REC.save().then(r => { if (r) s.textContent = 'log saved'; else bad(); }, bad); } catch (e) { bad(); } };
    }
    card.appendChild(foot);
    try { main.focus(); } catch (e) {}
  };
  const isGameCanvas = t => !!(t && t.isConnected && (t.id === 'c' || (W.FLYDIY_RENDERER && W.FLYDIY_RENDERER.domElement === t)));

  // ---- THE RUN ----------------------------------------------------------------------------------------------------
  const nav = W.navigator || {};
  const API = W.WELCOME = {
    ORDER, LABEL, KEY, cleanGpu, gpuHidden, gpuClass, isSoftware, memClass, vramGB, mobileWhy, decide, isRig, probe,
    MODES, READY, decideMode, mode: null,   // G2210: mode = decideMode's answer for this load
    // (GATE BETA's door: the mode menu itself, opened on this page as at a start - the gate reads its rows and removes it)
    menu: () => showMenu(API.env || probe(), API.decision || {}, W.localStorage),
    // G3360 (CAREERS): the index's pure half (a store with getItem / setItem / removeItem), for the gates and the console
    careers: { KEY: CAREERS_KEY, STORY_OF, idOk: careerIdOk, read: careersRead, list: careersList, last: careersLast, row: careerRow,
               create: careersNew, pick: careersPick, rename: careersRename, remove: careersDelete },
    RIG: isRig(nav), SOFT: false, pick: null, decision: null, env: null,   // SOFT (G1460): the probe's card is a software renderer
    // the graphics menu's "re-check my computer": the welcome again, in place; resolves with the preset picked
    recheck: () => {
      const env = probe(), d = decide(env, { getItem: () => null }, '', {});
      API.env = env; API.decision = d;
      return showWelcome(env, d, { recheck: true }).then(p => { remember(W.localStorage, d, p); return p; });
    },
  };
  if (W.addEventListener) {
    // WS-832: while the graphics are lost the page under the canvas is the dark of the loading screen, not its light blue
    const under = on => { try { for (const n of [W.document.documentElement, W.document.body]) if (n && n.style) n.style.background = on ? '#1a1815' : ''; } catch (e) {} };
    W.addEventListener('webglcontextlost', e => { if (isGameCanvas(e.target)) under(true); }, true);
    W.addEventListener('webglcontextrestored', e => { if (isGameCanvas(e.target)) under(false); }, true);
    W.addEventListener('webglcontextlost', e => { if ((!API.RIG || /[?&]glaway=1(&|$)/.test(search())) && isGameCanvas(e.target)) lostMsg(); }, true);
    W.addEventListener('webglcontextrestored', e => {
      if (AUTO.on && isGameCanvas(e.target)) {   // WS-832: the page away mended - reloaded, the studio too
        if (AUTO.t) { W.clearInterval(AUTO.t); AUTO.t = null; }
        // the phone's garage too (ctxloss-3, 29 Dec: the rig's restore of the studio is whole, 0 % changed - and the user's S20
        // comes back with the shading wrong and no floor pool): a phone's browser, putting a page away, may clear its 2D
        // canvases with the graphics (Chrome on Android frees their memory too), and the pool and the skins are drawn once into
        // 2D canvases - three re-uploads them blank. A reload draws them again; it is the only mend the rig can prove
        autoReload(); return;
      }
      if (!isGameCanvas(e.target) || !glComesBack()) return;   // GL-LOSS: the world is not whole again, the message stays
      const o = W.document.getElementById('welcome'); if (o && /stopped drawing/.test(o.textContent)) o.remove();
    }, true);
  }
  // WS-827 / WS-833 (the user, an iPhone 16e, Chrome on iOS: in flight the top cut down to the autopilot steps, under the address
  // bar, and no swipe or pinch brought it back; the main menu cut at the top): THE PAGE NEVER SCROLLS. html / body are 100 % and
  // overflow:hidden, and every surface is a touch-action:none canvas - but a field taking the keyboard (the bug note) lets iOS
  // scroll the document to show it, and it may stay scrolled when the keyboard goes: the top under the bar, the fixed overlays
  // moved with it, and nothing a player can swipe brings it back. The page goes back to the top whenever it scrolls with no field
  // focused, and when a field lets the keyboard go (twice: the keyboard's own close animation). W.FLYDIY_PIN() = { n, last }
  // for the flight log's header (flight_recorder.js) and GATE PAGEPIN
  { const PIN = { n: 0, last: null };
    const isField = e => !!(e && (e.tagName === 'TEXTAREA' || e.tagName === 'SELECT' || e.isContentEditable ||
      (e.tagName === 'INPUT' && !/^(range|checkbox|radio|button|submit|reset|color|file|image|hidden)$/i.test(e.type || ''))));
    const pin = () => {
      try {
        const D = W.document; if (!D || isField(D.activeElement)) return;
        const se = D.scrollingElement || D.documentElement, y = W.scrollY || W.pageYOffset || (se && se.scrollTop) || 0, x = W.scrollX || W.pageXOffset || 0;
        if (!y && !x) return;
        PIN.n++; PIN.last = { y: Math.round(y), x: Math.round(x), t: Math.round(W.performance ? W.performance.now() : 0) };
        if (W.scrollTo) W.scrollTo(0, 0);
        if (se) { se.scrollTop = 0; se.scrollLeft = 0; } if (D.body) { D.body.scrollTop = 0; D.body.scrollLeft = 0; }
      } catch (e) {}
    };
    // phones and touch screens alone (A0 29 Dec, the freeze: the desktop's page untouched) - a phone or tablet's browser, a coarse
    // pointer with touch, or the phone's profile asked by the address
    const touch = (() => { try { const n = W.navigator || {}, q = (W.location && W.location.search) || '';
      return /Android|iPhone|iPad|iPod|Mobile/i.test(n.userAgent || '') || /[?&]profile=phone(&|$)/.test(q)
        || (n.maxTouchPoints > 0 && !!W.matchMedia && W.matchMedia('(pointer: coarse)').matches); } catch (e) { return false; } })();
    W.FLYDIY_PIN = () => ({ n: PIN.n, last: PIN.last, on: touch });
    if (touch && W.addEventListener) {
      W.addEventListener('scroll', pin, { passive: true });
      W.addEventListener('focusout', () => { if (W.setTimeout) { W.setTimeout(pin, 60); W.setTimeout(pin, 400); } }, true);
      try { if (W.visualViewport && W.visualViewport.addEventListener) W.visualViewport.addEventListener('resize', () => { if (W.setTimeout) W.setTimeout(pin, 60); }); } catch (e) {}
    }
  }
  // G2210: THE MODE, decided before anything else can fail: a rig, localhost and ?mode= know it now, the menu later
  const host = W.location && W.location.hostname;
  // WS-832: THE MARK OF A PAGE AWAY (app.js writes it at hide, takes it back when seen or unloaded): still there, this load replaces
  // a page the browser threw away. Taken once (read and removed), for a day at most; W.FLYDIY_AWAY for decideMode, app.js's eye
  // (garageCamera) and the flight log's header (back)
  try { const S = W.sessionStorage, t = S && S.getItem('flydiy.away'); if (t) { S.removeItem('flydiy.away'); const a = JSON.parse(t); if (a && a.at && Date.now() - a.at < 864e5) W.FLYDIY_AWAY = a; } } catch (e) {}
  let md;
  try { md = API.mode = decideMode(search(), nav, host); } catch (e) { md = API.mode = { mode: 'sandbox', why: 'the decision failed' }; }
  W.FLYDIY_MODE = md.mode;
  // G3360 (CAREERS): ?mode=career (no menu) plays the last career, or a new one when there is none; ?career=1 is the dev
  // career (app.js: flydiy.career.dev, never listed) and chooses nothing here
  if (md.mode === 'career' && !md.dev) {
    try { const st = W.localStorage, c = careersLast(st); if (c) careerChoose(c.id); else { const n = careersNew(st, Date.now()); careerChoose(n.id, n.name); } }
    catch (e) { /* no storage: app.js plays G2740's 'main' */ }
  }
  if (md.asked && MODES.indexOf(md.asked) >= 0 && md.mode !== md.asked) { try { console.warn('flyDiy: ?mode=' + md.asked + ' is not built yet - the sandbox boots'); } catch (e) {} }
  if (!W.document || !W.document.createElement) { if (!W.FLYDIY_MODE) W.FLYDIY_MODE = 'sandbox'; return; }
  let d;
  try { const env = probe(); API.env = env; API.SOFT = isSoftware(env.gpu); d = API.decision = decide(env, W.localStorage, search(), nav, host); }
  catch (e) { if (!W.FLYDIY_MODE) W.FLYDIY_MODE = 'sandbox'; return; }   // a welcome that cannot decide is no welcome: the game loads as it did
  // G2100: the phone garage, remembered (no screen: the profile at once, before the island loader reads the world)
  if (d.profile === 'phone' && W.PROFILE && W.PROFILE.name === 'desktop') W.PROFILE.set('phone', d.why);
  if (d.adopt) { let pr = 'menu'; try { pr = JSON.parse(W.localStorage.getItem('flydiy.gfx')).preset || pr; } catch (e) {} remember(W.localStorage, d, pr); }
  if (d.screen === 'none' && md.mode) return;   // today's skip, byte for byte: nothing shown, nothing held (the Lab's address too)
  const t0 = Date.now();
  // the graphics card (or the device gate) first, as today; then the menu unless the mode is known (LAB-MENU: the one-time
  // offer card is gone, the menu's Lab row is the choice)
  const first = d.screen === 'gate' ? showGate(API.env, d).then(p => { remember(W.localStorage, d, p, { tried: true }); return p; })
    : d.screen === 'welcome' ? showWelcome(API.env, d, md.mode ? null : { next: 'menu' }).then(p => { remember(W.localStorage, d, p); return p; })
    : Promise.resolve(null);
  W.FLYDIY_WELCOME = first
    .then(p => {
      if (p) API.pick = p;
      // LAB-MENU (the user 22 Dec: "All devices launch the menu"): the phone too - its Lab row is the phone garage (G2203's
      // garage-only mode), Sandbox and Story the trunk
      return md.mode ? md.mode : showMenu(API.env, d, W.localStorage);
    })
    .then(m => {
      W.FLYDIY_MODE = m;
      // the loading screen's clock did not run while the player read (boot.js: the scripts' share is measured from T0)
      try { if (W.BOOT && W.BOOT.shift) W.BOOT.shift(Date.now() - t0); } catch (e) {}
      return API.pick;
    });
})();
