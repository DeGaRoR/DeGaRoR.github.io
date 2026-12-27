// fiche_board.js - PLANE-RENDERS R3: THE FICHE IN THE GAME (the user, 4 Nov: "the full fiche could be generated and awarded on
// passed certification"; 7 Nov: "we just do it once at the beginning ... and let's rather have an UPDATE BUTTON. The user will
// choose when he wants to pay the wait"; the share: one composed board picture through the device's share sheet).
// plane_fiche.js draws and keeps the pictures; this file is the moment, the board and the share.
//
//   THE AWARD   bench.js calls FICHE_BOARD.certified() where it calls BENCH_CERTIFIED (the story's slot stays the story's):
//               the plane on the stand just took its airworthiness certificate. Nothing is drawn then: the fiche waits until
//               the certificate's own card is closed, the stand is the garage's and still, and the plane has a save's name
//               (an unsaved plane's fiche waits for its first Save - garage.js calls saved(name)). Then ONE draw, under a
//               corner line ("Drawing the fiche - hero, 1 of 6"), and a corner note that opens the board.
//               Never at a save, never on a load: a fiche is drawn at its certificate or by its Update button.
//   THE BOARD   #pfBoard: cream, the hero on top, the cutaway where it fits (cutFit), a strip cycling side / front / top with
//               its dimension lines, the measured numbers (the plaque's call). FULL SCREEN since WS-550 (the user, 23 Dec):
//               Back in the header and Escape close it; the phone's pages a sideways strip of tabs and a swipe.
//               Out of date: "changed since its certificate" / "repainted since" - the fiche stays (the user: "a plane having
//               received one does not lose it"); Update redraws it when the plane on the stand holds its certificate now.
//   THE SHARE   one composed picture (2400 x 1600 PNG) through navigator.share (files); a browser without it saves the file.
//               Nothing is sent anywhere by the game.
//   THE ROUTE   the fleet's rows: a plane with a fiche carries a small "fiche" button (garage.js renderFleet -> rowButton).
//   THE OFFICIAL PLANES ship with their fiche (the user, 7 Nov: "a loading time that not everybody has, at the price of a few
//               pictures. That's acceptable"): media/fiches/index.json { fiches: { <list key>: { name, data, pics: { view:
//               file } } } } (tools/fiche_bake.js), read on the first ask; the All planes screen's official tiles carry the
//               door (new_plane.js -> tileDoor). A baked fiche has no Update: it is the game's.
//   COST        nothing until a certificate or a click: no timer runs without a pending award (a 1 s look while one is
//               pending) or an open board (the strip's 3 s cycle).
//   THE USER'S RULES (9 Nov, on the Cub's fiche):
//               - THE TITLE is the plane's own display name, never a file key: a plane loaded from an official file carries
//                 that file's internal name as its save's ("piperCub"); the baked index names each official file
//                 (fiche_bake.js: `file`), and titleOf() gives the list's name for it ("Piper Cub")
//               - THE CUTAWAY goes where it fits (the user 10 Nov): cutFit puts it where its pixels cover the fewest of
//                 the hero's (a near tie: right, then top; smaller when it must), on the board and in the shared picture
//               - THE SIGNATURE is the game's name (GAME_NAMES.game, 01_names.js - one place) + " · certified airworthy"
//               - A FRAME: a thin, quiet line with rounded corners round the whole sheet, in its own palette, on the board
//                 and in the shared picture
//   THE PAGES   (the user's fiche structure, 12 Nov) a strip of buttons under the header, in the user's names and order:
//               Main | Cutaway | Mass | Drag | Physics | Electrics | Integrity | Reference | Flight log. A page comes in through
//               FICHE_BOARD.pages.add({ id, label, mount(sheet, rec, ctx), compose?, hidden?, visible? }): the slot order
//               above (ids main, cutaway, mass, drag, physics, electrics, integrity, reference, log; an unknown id at the end),
//               the same id REPLACES the page, 'log' is hidden. Only a registered, visible page gets a button; visible(rec,
//               ctx) is asked per record (false or a throw: no button), and an open page that is no longer visible falls
//               back to Main. ctx goes WHOLE to every page: { spec (the stand's, for the plane on it), title, propOff
//               (genAidPropOff(CAGE_ENG)), listFile, listRow (the list row it was opened from), urlOf }. A page with its
//               own compose(rec, ctx) -> Promise<Blob> shares that picture; else the share is Main's.
//               Mine: Main (today's fiche), Cutaway (the baked cutaway, large), Mass (fiche_mass.js); PHYSICS-PAGES': Drag,
//               Physics, Electrics, Integrity, Reference; Flight log: a hidden place.
// GATE PLANEFICHE checks the wiring (tools/_plane_fiche_check.js).
'use strict';
(function () {
  const W = typeof window !== 'undefined' ? window : null;
  if (!W) return;
  const F = () => W.PLANE_FICHE || null;
  const $ = (h, c) => { const e = document.createElement(h); if (c) e.className = c; return e; };
  const CSS = `
#pfNote { position:fixed; right:14px; bottom:14px; z-index:63; display:flex; gap:10px; align-items:center;
  font:500 12px/1.3 'IBM Plex Sans', sans-serif; color:var(--ed-ink,#e8e6e1); background:var(--ed-panel,#1d1f22);
  border:1px solid var(--ed-border,rgba(255,255,255,.14)); border-radius:8px; padding:9px 12px; box-shadow:0 6px 24px rgba(0,0,0,.35); }
#pfNote[hidden], #pfBoard[hidden] { display:none; }
#pfNote button, #pfBoard .pfHead button { font:500 10px/1 'IBM Plex Sans', sans-serif; letter-spacing:.08em; text-transform:uppercase;
  color:var(--ed-ink,#e8e6e1); background:var(--ed-btn-bg,rgba(255,255,255,.06)); border:1px solid var(--ed-btn-bd,rgba(255,255,255,.18));
  border-radius:999px; padding:6px 10px; cursor:pointer; }
#pfNote button:hover, #pfBoard .pfHead button:hover { border-color:rgba(255,255,255,.35); }
#pfNote button:disabled, #pfBoard .pfHead button:disabled { opacity:.45; cursor:default; }
#pfBoard { position:fixed; inset:0; z-index:64; height:100%; height:100dvh;
  display:flex; flex-direction:column; background:var(--ed-panel,#1d1f22); font:400 12px/1.35 'IBM Plex Sans', sans-serif; color:var(--ed-ink,#e8e6e1); }
#pfBoard .pfHead { display:flex; gap:8px; align-items:center; padding:9px 14px; padding-top:max(9px, env(safe-area-inset-top)); border-bottom:1px solid var(--ed-hair,rgba(255,255,255,.08)); }
#pfBoard .pfHead b { font-weight:600; font-size:13px; letter-spacing:.02em; }
#pfBoard .pfHead .pfReg { color:var(--ed-dim,#9a978f); }
#pfBoard .pfHead .pfStale { color:var(--ed-warn,#e0a040); font-size:11px; }
#pfBoard .pfHead .pfSp { flex:1; }
#pfBoard .pfSheet { position:relative; overflow:auto; max-width:1480px; margin:12px auto; border-radius:6px; background:#f3ede0; color:#2b2924; padding:14px 16px 16px; }
#pfBoard .pfFrame { position:relative; border:1px solid #d8cdb8; border-radius:10px; padding:10px 12px 8px; }
#pfBoard .pfSig { text-align:right; font:400 10px/1 'IBM Plex Sans', sans-serif; color:#9a9283; margin-top:6px; }
#pfBoard .pfTop { position:relative; min-height:220px; }
#pfBoard .pfHero { display:block; width:76%; height:auto; }
#pfBoard .pfCut { position:absolute; right:0; top:28%; width:34%; height:auto; }
#pfBoard .pfLow { display:flex; gap:16px; align-items:flex-end; margin-top:10px; }
#pfBoard .pfStrip { position:relative; flex:1; min-height:120px; display:flex; align-items:center; justify-content:center; }
#pfBoard .pfStrip figure { position:relative; margin:0 26px 22px 0; }
#pfBoard .pfStrip img { display:block; max-width:100%; max-height:170px; }
#pfBoard .pfStrip svg { position:absolute; inset:0; overflow:visible; pointer-events:none; }
#pfBoard .pfStrip .pfDim { font:500 10px/1 'IBM Plex Sans', sans-serif; fill:#5a554b; }
#pfBoard .pfSpecs { width:220px; margin:0; display:grid; grid-template-columns:auto auto; gap:3px 12px; font-size:11.5px; }
#pfBoard .pfSpecs dt { color:#6d675b; } #pfBoard .pfSpecs dd { margin:0; text-align:right; font-weight:500; }
#pfBoard .pfName { font:600 15px/1.2 'IBM Plex Sans', sans-serif; letter-spacing:.02em; margin:0 0 4px; }
#pfBoard .pfMsg { padding:10px 14px; color:var(--ed-dim,#9a978f); }
#pfBoard .pfTabs { display:flex; flex-wrap:wrap; gap:6px; padding:8px 14px 0; }
#pfBoard .pfBody { flex:1; min-height:0; overflow:auto; -webkit-overflow-scrolling:touch; overscroll-behavior:contain; padding:0 12px 12px; padding-bottom:max(12px, env(safe-area-inset-bottom)); }
#pfBoard .pfHead .pfClose { font-size:12px; letter-spacing:.04em; padding:8px 14px; }
html.phone #pfBoard .pfHead { gap:6px; padding-left:10px; padding-right:10px; flex-wrap:wrap; }
html.phone #pfBoard .pfHead button { min-height:40px; padding:8px 12px; }
html.phone #pfBoard .pfTabs { flex-wrap:nowrap; overflow-x:auto; padding:8px 10px 6px; scrollbar-width:none; }
html.phone #pfBoard .pfTabs button { flex:0 0 auto; min-height:36px; }
html.phone #pfBoard .pfBody { padding:0 6px 6px; }
html.phone #pfBoard .pfSheet { margin:6px 0; padding:10px 10px 12px; }
html.phone #pfBoard .pfLow { flex-direction:column; align-items:stretch; }
html.phone #pfBoard .pfSpecs { width:auto; }
#pfBoard .pfTabs[hidden] { display:none; }
#pfBoard .pfTabs button { font:500 10px/1 'IBM Plex Sans', sans-serif; letter-spacing:.08em; text-transform:uppercase; color:var(--ed-dim,#9a978f);
  background:transparent; border:1px solid var(--ed-btn-bd,rgba(255,255,255,.18)); border-radius:999px; padding:6px 10px; cursor:pointer; }
#pfBoard .pfTabs button[aria-pressed="true"] { color:var(--ed-ink,#e8e6e1); background:var(--ed-btn-bg,rgba(255,255,255,.06)); border-color:rgba(255,255,255,.4); }
#pfBoard .pfCutBig { display:block; width:100%; height:auto; }
#pfBoard .pfMass svg { display:block; width:100%; height:auto; }
#pfBoard .pfMass .pfMassB { margin-top:12px; padding-top:6px; border-top:1px solid #d8cdb8; }
#pfBoard .pfSheet .pfMsg { color:#6d675b; }
.gfFiche { font:500 10px/1 'IBM Plex Sans', sans-serif; letter-spacing:.06em; text-transform:uppercase; }
.npFiche { position:absolute; right:6px; top:6px; font:500 9px/1 'IBM Plex Sans', sans-serif; letter-spacing:.08em; text-transform:uppercase;
  color:var(--ed-ink,#e8e6e1); background:rgba(0,0,0,.45); border:1px solid rgba(255,255,255,.25); border-radius:999px; padding:4px 7px; cursor:pointer; }
.npFiche:hover { border-color:rgba(255,255,255,.5); }`;
  let styled = false;
  const style = () => { if (styled) return; styled = true; const s = $('style'); s.textContent = CSS; document.head.appendChild(s); };
  // ---- the corner line: the waiting, then the result (the rule for a wait over a second) -------------------------------
  let noteEl = null;
  function note(text, btn, onBtn) {
    style();
    if (!noteEl) { noteEl = $('div'); noteEl.id = 'pfNote'; document.body.appendChild(noteEl); }
    noteEl.innerHTML = ''; const sp = $('span'); sp.textContent = text; noteEl.appendChild(sp);
    if (btn) { const b = $('button'); b.type = 'button'; b.textContent = btn; b.onclick = onBtn; noteEl.appendChild(b); }
    const x = $('button'); x.type = 'button'; x.textContent = '×'; x.title = 'close'; x.onclick = () => { noteEl.hidden = true; }; noteEl.appendChild(x);
    noteEl.hidden = false;
  }
  const noteOff = () => { if (noteEl) noteEl.hidden = true; };
  // ---- the award ------------------------------------------------------------------------------------------------------
  let pending = false, looking = null, drawing = false;
  // a career's slot carries its tag (app.js slotLabel's rule): the board says the design's name
  const label = n => { try { return typeof CAREER_SLOT_TAG !== 'undefined' && typeof n === 'string' ? n.replace(CAREER_SLOT_TAG, '') : n; } catch (e) { return n; } };
  // the game's name, from its one place (01_names.js), for the signature
  const SIG_TAIL = ' · certified airworthy';
  const sig = () => { let g = ''; try { g = typeof GAME_NAMES !== 'undefined' && GAME_NAMES.game ? String(GAME_NAMES.game) : ''; } catch (e) { g = ''; } return g ? g + SIG_TAIL : SIG_TAIL.slice(3); };
  // the title: an official file's internal name is never shown - the list's name for it (the baked index's `file`)
  function titleOf(n, B) {
    const k = label(n) || '';
    for (const key in B || {}) { const b = B[key]; if (b && b.file && b.file === k) return b.name || k; }
    return k;
  }
  // THE CUTAWAY WHERE IT FITS (the user 10 Nov: "let the fiche creator put the cutaway where it wants on the fiche"; it was
  // held under the hero's wing line). Pure, the gate's: hero = { w, h, a } the hero's alpha on a grid of cells over the
  // free area (row-major, 0..1), cut = { w, h, a } the cutaway's alpha on the same cells -> { x, y, over } in cells: the spot
  // where the cutaway's pixels cover the fewest of the hero's; a near tie goes to the right, then the top
  function cutSpot(hero, cut) {
    let best = null;
    for (let y = 0; y + cut.h <= hero.h; y++) for (let x = 0; x + cut.w <= hero.w; x++) {
      let o = 0;
      for (let j = 0; j < cut.h; j++) { const hr = (y + j) * hero.w + x, cr = j * cut.w; for (let i = 0; i < cut.w; i++) o += hero.a[hr + i] * cut.a[cr + i]; }
      const cost = o + 0.01 * ((hero.w - cut.w - x) + y);
      if (!best || cost < best.cost) best = { x, y, over: o, cost };
    }
    return best || { x: Math.max(0, hero.w - cut.w), y: 0, over: 0, cost: 0 };
  }
  // an image's alpha on cells: drawn at (x, y, w, h) inside an area areaW x areaH, the cell `cell` px -> { w, h, a }
  function alphaGrid(im, x, y, w, h, areaW, areaH, cell) {
    const gw = Math.max(1, Math.ceil(areaW / cell)), gh = Math.max(1, Math.ceil(areaH / cell));
    const cv = document.createElement('canvas'); cv.width = gw; cv.height = gh;
    const g = cv.getContext('2d', { willReadFrequently: true }); g.clearRect(0, 0, gw, gh);
    if (im) g.drawImage(im, x / cell, y / cell, w / cell, h / cell);
    const px = g.getImageData(0, 0, gw, gh).data, a = new Float32Array(gw * gh);
    for (let i = 0; i < a.length; i++) a[i] = px[i * 4 + 3] / 255;
    return { w: gw, h: gh, a };
  }
  // the cutaway's spot in an area (px): its size cw x ch, tried smaller (0.85, 0.72) when it would cover more than 3% of itself
  // with the hero -> { x, y, w, h } px
  function cutFit(heroIm, hr, cutIm, cw, ch, areaW, areaH, cell) {
    const H = alphaGrid(heroIm, hr.x, hr.y, hr.w, hr.h, areaW, areaH, cell);
    let best = null;
    for (const k of [1, 0.85, 0.72]) {
      const w = cw * k, h = ch * k, C = alphaGrid(cutIm, 0, 0, w, h, w, h, cell);
      const s = cutSpot(H, C), tot = C.a.reduce((p, v) => p + v, 0) || 1, r = { x: s.x * cell, y: s.y * cell, w, h, part: s.over / tot };
      if (!best || r.part < best.part - 0.005) best = r;
      if (r.part <= 0.03) break;
    }
    return best;
  }
  const standName = () => { try { return W.GARAGE_SPEC && W.GARAGE_SPEC.name ? W.GARAGE_SPEC.name() || '' : ''; } catch (e) { return ''; } };
  const certNow = () => { try { const s = W.BENCH_STATE ? W.BENCH_STATE() : null; return !!(s && s.passed); } catch (e) { return false; } };
  // the stand is the garage's, the plane on it, nothing over it, the certificate's card closed
  function standFree() {
    try {
      const H = W.FLYDIY_HOLDS ? W.FLYDIY_HOLDS() : null;
      if (H && (!H.inGarage || H.craftAway || H.holdRender || H.rollHold)) return false;
      if (W.NEW_PLANE && W.NEW_PLANE.isOpen && W.NEW_PLANE.isOpen()) return false;
      if (W.FLEET_SCREEN && W.FLEET_SCREEN.isOpen && W.FLEET_SCREEN.isOpen()) return false;   // (FLEET: the screen covers the stand)
      const aw = document.getElementById('bAward'); if (aw && !aw.hidden) return false;
      const sc = W.CAGE_UI_SCENE; if (!sc || !sc.parent) return false;
      return !document.hidden;
    } catch (e) { return false; }
  }
  function look() {
    looking = null;
    if (!pending || drawing) return;
    if (!certNow()) { pending = false; return; }       // the certificate went (a change on the bench) before it could be drawn
    const n = standName();
    if (!n || !standFree()) { looking = setTimeout(look, 1000); return; }
    pending = false;
    drawFor(n, 'award');
  }
  function certified() { pending = true; if (!looking) looking = setTimeout(look, 1200); }
  // garage.js: a Save (an unsaved plane's fiche waits for its name)
  function saved() { if (pending && !looking) looking = setTimeout(look, 600); }
  async function drawFor(name, why) {
    const P = F(); if (!P || drawing) return null;
    drawing = true;
    const title = titleOf(name, await baked().catch(() => ({})));
    const line = t => { note(t); if (waitFor === name) waitMsg(t); };   // (WS-550: the open board says it too)
    line('Drawing the fiche of ' + title + ' …');
    let out = null;
    try {
      const had = why === 'update' ? null : await P.get(name).catch(() => null);
      if (had && had.hash === P._hashOf(W.GARAGE_SPEC.get()) && had.fp === (W.BENCH_FP ? W.BENCH_FP() : null)) out = had;
      else out = await P.generate({ name, title, onStep: (v, i, n) => line('Drawing the fiche of ' + title + ' — ' + v + ', ' + (i + 1) + ' of ' + n) });
      has.add(name);
      try { W.dispatchEvent(new CustomEvent('plane-fiche', { detail: { name } })); } catch (e) {}
      if (waitFor === name) waitFor = null;
      if (board && !board.hidden && boardName === name) { noteOff(); show(name); }
      else note((why === 'update' ? 'The fiche of ' : 'Certified — the fiche of ') + title + ' is ready', 'open', () => { noteOff(); show(name); });
    } catch (e) {
      console.warn('flyDiy (fiche):', e && e.message);
      line('The fiche could not be drawn: ' + String(e && e.message || e).slice(0, 90));
      if (waitFor === name) waitFor = null;
    } finally { drawing = false; }
    return out;
  }
  // ---- WS-550: A CERTIFIED PLANE WITH NO FICHE ON THIS DEVICE (the user, 23 Dec: "On the phone, all my fiches are greyed
  // out. Why can't I get them for my planes?"): a fiche is drawn and kept per device (IndexedDB), at the certificate - a plane
  // built or certified on another device, or before fiches, had none here and its Fiche stayed grey. Now its first open draws
  // it: the board opens at once on a "drawing" line, the plane is put on the stand by the caller (fleet_screen.js loads it),
  // and the ONE draw runs as soon as the stand holds that plane with its certificate (drawFor: the award's own path, stored).
  // A stored fiche, out of date or not, is shown as it is: its Update stays the player's choice (the user, 7 Nov).
  // Closed before the draw starts: nothing is drawn. The certificate not holding on the stand: the board says so.
  let waitFor = null, waitTimer = null, waitT0 = 0, waitLine = '';
  const WAIT_MAX = 90000, WAIT_CERT = 4000;
  function waitMsg(text) {
    waitLine = text;
    if (board && !board.hidden) { const m = board.querySelector('.pfBody .pfMsg'); if (m) m.textContent = text; }
  }
  function drawOpen(name) {
    const P = F(); if (!P || !name) return false;
    if (waitTimer) { clearTimeout(waitTimer); waitTimer = null; }
    waitFor = name; waitT0 = Date.now(); waitLine = 'Opening the fiche of ' + titleOf(name, bakedIdx) + ' …';
    show(name);
    // ONE DOOR FOR "OPEN THIS PLANE'S FICHE": a stored one (current or out of date) is shown as it is - never redrawn here
    // (the 7 Nov rule: its Update is the player's); only a plane with none waits for the stand and draws
    const P0 = P;
    Promise.resolve(P0.get(name)).catch(() => null).then(had => {
      if (waitFor !== name) return;
      if (had) { waitFor = null; if (board && !board.hidden && boardName === name) show(name, had); return; }
      waitMsg(waitLine = 'Drawing the fiche of ' + titleOf(name, bakedIdx) + ' …');
      waitTimer = setTimeout(step, 300);
    });
    const step = () => {
      waitTimer = null;
      if (waitFor !== name) return;
      if (!board || board.hidden || boardName !== name) { waitFor = null; return; }   // closed (or another fiche opened) before the draw
      if (drawing) { waitTimer = setTimeout(step, 500); return; }                     // the award's own draw first
      const onStand = standName() === name, free = standFree(), cert = certNow(), t = Date.now() - waitT0;
      if (onStand && free && cert) { drawFor(name, 'open'); return; }
      if (onStand && free && !cert && t > WAIT_CERT) {
        waitFor = null; waitMsg('Its certificate does not hold on the stand now (the bench reads a change since): certify it again and its fiche is drawn.'); return;
      }
      if (t > WAIT_MAX) { waitFor = null; waitMsg('The stand did not come free to draw the fiche: open it again from the garage.'); return; }
      waitTimer = setTimeout(step, 400);
    };
    return true;
  }
  // ---- the fleet's door ----------------------------------------------------------------------------------------------
  const has = new Set(); let hasRead = null;
  const known = () => hasRead || (hasRead = (F() && F().names ? F().names() : Promise.resolve([])).then(a => { for (const n of a) has.add(n); return has; }).catch(() => has));
  function rowButton(row, name) {
    if (!row || !F()) return;
    known().then(() => {
      if (!has.has(name) || row.querySelector('.gfFiche')) return;
      style();
      const b = $('button', 'gfHome gfFiche'); b.type = 'button'; b.textContent = 'fiche'; b.title = 'The fiche of this aeroplane';
      b.addEventListener('click', e => { e.stopPropagation(); show(name); });
      row.appendChild(b);
    });
  }
  function forget(name) { has.delete(name); try { if (F()) F().forget(name); } catch (e) {} }
  // the official planes' fiches, baked (the list's keys: design:cub, list:5, cand:<file>, stock:<name>)
  const BAKED = 'media/fiches/';
  let bakedP = null, bakedIdx = {};
  const baked = () => bakedP || (bakedP = (typeof fetch === 'function' ? fetch((window.PLANE_THUMB && window.PLANE_THUMB.addr ? window.PLANE_THUMB.addr(BAKED + 'index.json') : BAKED + 'index.json')).then(r => (r.ok ? r.json() : null)) : Promise.resolve(null))
    .then(j => (bakedIdx = (j && j.fiches) || {}), () => ({})));
  const bakedRec = (key, B) => { const b = B[key]; if (!b) return null; const pics = {}; for (const v in b.pics || {}) pics[v] = (window.PLANE_THUMB && window.PLANE_THUMB.addr ? window.PLANE_THUMB.addr(BAKED + b.pics[v]) : BAKED + b.pics[v]);
    return Object.assign({ name: key, baked: true, data: b.data || { name: b.name }, pics, listRow: key, listFile: b.listFile || '' },
      b.physicsAt ? { physicsAt: BAKED + b.physicsAt } : {}); };   // (PHYSICS-AUDIT 1d: the same aeroplane's page, held once)
  // the All planes screen's tile: a small door in its corner (a span: a button cannot hold a button); a click opens the board, not the plane
  function tileDoor(tile, key) {
    if (!tile || !key) return;
    baked().then(B => {
      if (!B[key] || tile.querySelector('.npFiche')) return;
      style();
      const d = $('span', 'npFiche'); d.textContent = 'fiche'; d.title = 'The fiche of this aeroplane'; d.setAttribute('role', 'button'); d.tabIndex = 0;
      const go = e => { e.stopPropagation(); e.preventDefault(); show(key); };
      d.addEventListener('click', go); d.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') go(e); });
      if (tile.style && !tile.style.position) tile.style.position = 'relative';
      tile.appendChild(d);
    });
  }
  // ---- THE PAGES: the registry (the user's fiche structure, 12 Nov) ----------------------------------------------------
  const SLOTS = ['main', 'cutaway', 'mass', 'drag', 'physics', 'electrics', 'integrity', 'reference', 'log'];
  const PAGES = {};
  const pages = {
    add(p) {
      if (!p || typeof p.id !== 'string' || !p.id || typeof p.mount !== 'function') return false;
      PAGES[p.id] = { id: p.id, label: p.label || p.id, mount: p.mount, compose: typeof p.compose === 'function' ? p.compose : null,
                      hidden: p.hidden != null ? !!p.hidden : p.id === 'log', visible: typeof p.visible === 'function' ? p.visible : null };
      if (board && !board.hidden && boardName) show(boardName, boardRec);
      return true;
    },
    ids() { const k = Object.keys(PAGES); return SLOTS.filter(i => k.includes(i)).concat(k.filter(i => !SLOTS.includes(i))); },
    get(id) { return PAGES[id] || null; },
    // the pages a record shows: registered, not hidden, visible(rec, ctx) true (a throw = no button)
    shown(rec, ctx) { return pages.ids().filter(id => { const p = PAGES[id]; if (!p || p.hidden) return false; if (!p.visible) return true; try { return !!p.visible(rec, ctx); } catch (e) { return false; } }); },
  };
  // ---- the board -----------------------------------------------------------------------------------------------------
  let board = null, boardName = '', boardRec = null, pageId = 'main', cycle = null, urls = [], swipe = null;
  const freeUrls = () => { for (const u of urls) URL.revokeObjectURL(u); urls = []; };
  const urlOf = b => { if (!b) return ''; if (typeof b === 'string') return b; const u = URL.createObjectURL(b); urls.push(u); return u; };
  const kmh = v => (v != null && isFinite(v) ? Math.round(v * 3.6) + ' km/h' : '—');
  const num = (v, u, d) => (v != null && isFinite(v) ? (+v).toFixed(d || 0) + ' ' + u : '—');
  function specRows(d) {
    const s = d.specs || {}, D = d.dims || {};
    return [['span', num(D.span, 'm', 2)], ['length', num(D.length, 'm', 2)], ['height', num(D.height, 'm', 2)],
            ['empty', num(s.empty, 'kg')], ['all up', num(s.allUp, 'kg')], ['stall', kmh(s.Vs)], ['cruise', kmh(s.VCruise)],
            ['climb', num(s.climb, 'm/s', 1)], ['take-off run', s.TOWater ? 'on water: ' + s.TOWater : num(s.TORun, 'm') + (d.sea && s.TORun != null ? ' on water' : '')],
            ...(s.landing ? [['lands', s.landing]] : []), ...(s.trimFail ? [['approach trim', s.trimFail]] : []),
            ['engine', s.engine || d.engine || '—'], ['propeller', s.propD ? (+s.propD).toFixed(2) + ' m' + (s.propBlades ? ', ' + s.propBlades + ' blades' : '') : '—'],
            ['seats', d.seats != null ? String(d.seats) : '—']];
  }
  // the strip's three views, each with its two dimension lines (the picture is cropped to the silhouette: its box is the size)
  const STRIP = [['side', 'length', 'height'], ['front', 'span', 'height'], ['plan', 'span', 'length']];
  function dimSvg(w, h, a, b) {
    const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg');
    s.setAttribute('viewBox', '0 0 ' + w + ' ' + h); s.setAttribute('preserveAspectRatio', 'none');
    const k = Math.max(w, h) / 300, ln = (x1, y1, x2, y2) => { const l = document.createElementNS(ns, 'line'); l.setAttribute('x1', x1); l.setAttribute('y1', y1); l.setAttribute('x2', x2); l.setAttribute('y2', y2); l.setAttribute('stroke', '#7c766a'); l.setAttribute('stroke-width', k); s.appendChild(l); };
    const tx = (x, y, t, rot) => { const e = document.createElementNS(ns, 'text'); e.setAttribute('x', x); e.setAttribute('y', y); e.setAttribute('class', 'pfDim'); e.setAttribute('text-anchor', 'middle'); e.setAttribute('font-size', 10 * k); if (rot) e.setAttribute('transform', 'rotate(-90 ' + x + ' ' + y + ')'); e.textContent = t; s.appendChild(e); };
    const yb = h + 9 * k, xr = w + 9 * k, t = 3 * k;
    ln(0, yb, w, yb); ln(0, yb - t, 0, yb + t); ln(w, yb - t, w, yb + t); tx(w / 2, yb + 13 * k, a);
    ln(xr, 0, xr, h); ln(xr - t, 0, xr + t, 0); ln(xr - t, h, xr + t, h); tx(xr + 13 * k, h / 2, b, true);
    return s;
  }
  function show(name, rec) {
    const P = F(); if (!P) return;
    style();
    if (!board) {
      board = $('div'); board.id = 'pfBoard'; board.hidden = true;
      // WS-550 (the user, 23 Dec: "the fiche should be a full screen thing, not a tiny windowed thing"): the board covers the
      // whole screen, desktop and phone alike - Back first in its header (and Escape), the pages as tabs (on the phone a
      // strip that scrolls sideways, and a swipe across the sheet turns the page). No longer a card: card_drag.js leaves it.
      board.innerHTML = '<div class="pfHead"><button type="button" class="pfClose" aria-label="Back">‹ back</button><b></b><span class="pfReg"></span><span class="pfStale"></span><span class="pfSp"></span>' +
        '<button type="button" class="pfUpd">update</button><button type="button" class="pfShare">share</button></div>' +
        '<div class="pfTabs" hidden></div><div class="pfBody"></div>';
      board.querySelector('.pfClose').onclick = close;
      document.body.appendChild(board);
      W.addEventListener('keydown', e => { if (board && !board.hidden && e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(); } }, true);
      const bd = board.querySelector('.pfBody'); let t0 = null;
      bd.addEventListener('touchstart', e => { const t = e.touches && e.touches[0]; t0 = t && e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null; }, { passive: true });
      bd.addEventListener('touchend', e => {
        const t = e.changedTouches && e.changedTouches[0], a = t0; t0 = null; if (!t || !a || !swipe) return;
        const dx = t.clientX - a.x, dy = t.clientY - a.y; if (Math.abs(dx) < 60 || Math.abs(dx) < 2 * Math.abs(dy)) return;
        swipe(dx < 0 ? 1 : -1);
      }, { passive: true });
    }
    if (boardName !== name) pageId = 'main';
    boardName = name; boardRec = rec || null;
    const body = board.querySelector('.pfBody'), tabs = board.querySelector('.pfTabs');
    const paint = r => {
      freeUrls(); if (cycle) { clearInterval(cycle); cycle = null; }
      body.innerHTML = ''; tabs.innerHTML = ''; tabs.hidden = true; swipe = null;
      if (!r) {
        board.querySelector('.pfHead b').textContent = titleOf(name, bakedIdx); board.querySelector('.pfReg').textContent = ''; board.querySelector('.pfStale').textContent = '';
        board.querySelector('.pfUpd').disabled = true; board.querySelector('.pfShare').onclick = null;
        const m = $('div', 'pfMsg'); m.textContent = waitFor === name ? waitLine : 'No fiche yet: it is drawn when this aeroplane takes its airworthiness certificate.'; body.appendChild(m); return;
      }
      // the plane on the stand: its list row while it is the one opened from the list (garage.js listed())
      if (!r.baked && standName() === name && W.GARAGE_SPEC && W.GARAGE_SPEC.listed) { try { const l = W.GARAGE_SPEC.listed(); if (l) { r.listFile = l.file; r.listRow = l.row; } } catch (e) {} }
      const d = r.data || {}, st = P.stale && standName() === name ? P.stale(r) : null, nmS = titleOf(d.name || name, bakedIdx);
      board.querySelector('.pfHead b').textContent = nmS;
      board.querySelector('.pfReg').textContent = d.reg || '';
      board.querySelector('.pfStale').textContent = st && st.cert ? 'changed since its certificate' : st && st.paint ? 'repainted since' : '';
      const upd = board.querySelector('.pfUpd'), can = !r.baked && standName() === name && certNow() && !drawing;
      upd.disabled = !can; upd.title = can ? 'Draw the fiche again (a few seconds)' : r.baked ? 'An official aeroplane\'s fiche comes with the game' : standName() !== name ? 'Put this aeroplane on the stand to update its fiche' : 'Its certificate first: the fiche is the certified aeroplane\'s';
      upd.onclick = () => { if (!upd.disabled) drawFor(name, 'update'); };
      const ctx = ctxOf(name, r, nmS), ids = pages.shown(r, ctx);
      if (!ids.includes(pageId)) pageId = ids.includes('main') ? 'main' : ids[0] || 'main';
      board.querySelector('.pfShare').onclick = () => share(r, ctx);
      if (ids.length > 1) {
        tabs.hidden = false;
        for (const id of ids) { const b = $('button'); b.type = 'button'; b.textContent = PAGES[id].label; b.setAttribute('aria-pressed', id === pageId ? 'true' : 'false');
          b.onclick = () => { if (pageId !== id) { pageId = id; paint(r); } }; tabs.appendChild(b); }
        swipe = d => { const i = ids.indexOf(pageId) + d; if (i >= 0 && i < ids.length) { pageId = ids[i]; paint(r); } };
        const on = tabs.querySelector('[aria-pressed="true"]'); try { if (on && on.scrollIntoView && document.documentElement.classList.contains('phone')) on.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (e) {}
      }
      const sh = $('div', 'pfSheet'); body.appendChild(sh);
      const pg = PAGES[pageId];
      if (!pg) return;
      try { const p = pg.mount(sh, r, ctx); if (p && p.catch) p.catch(e => console.warn('flyDiy (fiche page ' + pageId + '):', e && e.message)); }
      catch (e) { console.warn('flyDiy (fiche page ' + pageId + '):', e && e.message); const m = $('div', 'pfMsg'); m.textContent = 'This page could not be drawn.'; sh.appendChild(m); }
    };
    board.hidden = false;
    if (rec) baked().then(() => paint(rec), () => paint(rec));
    else if (/^(design|list|cand|stock|arch):/.test(name)) baked().then(B => paint(bakedRec(name, B)), () => paint(null));
    else baked().catch(() => ({})).then(() => P.get(name)).then(paint, () => paint(null));
  }
  // what every page is handed, WHOLE (the registry's promise): the stand's spec for the plane on it, the title, the propeller's
  // offset, the list row and file the record carries, the board's url maker
  function ctxOf(name, r, title) {
    const onStand = !r.baked && standName() === name;
    let spec = null; try { spec = onStand && W.GARAGE_SPEC && W.GARAGE_SPEC.get ? W.GARAGE_SPEC.get() : null; } catch (e) { spec = null; }
    let propOff = null; try { propOff = onStand && typeof genAidPropOff === 'function' ? genAidPropOff(W.CAGE_ENG) : null; } catch (e) { propOff = null; }
    // WS-550: on the phone the pages get FICHE_KIT's phone layout (one column, w wide, as tall as it needs - fiche_kit.js);
    // the desktop's stays unset (its pages unchanged)
    let layout; try { if (document.documentElement.classList.contains('phone')) {
      const bw = board && board.querySelector('.pfBody') ? board.querySelector('.pfBody').clientWidth : 0;
      layout = { screen: 'phone', theme: 'cream', w: Math.max(320, Math.min(480, (bw || 360) - 32)), h: null }; } } catch (e) { layout = undefined; }
    return { spec, title, propOff, listFile: r.listFile || '', listRow: r.listRow || '', urlOf, layout };
  }
  // MAIN: today's fiche (the hero, the cutaway where it fits, the strip of views with their dimensions, the numbers)
  function mountMain(sh, r, ctx) {
    {
      const d = r.data || {}, nmS = ctx.title;
      const fr = $('div', 'pfFrame'), top = $('div', 'pfTop'), low = $('div', 'pfLow');
      const hero = $('img', 'pfHero'); hero.alt = ''; hero.src = urlOf(r.pics.hero); top.appendChild(hero);
      if (r.pics.cutaway) {
        const c = $('img', 'pfCut'); c.alt = ''; c.src = urlOf(r.pics.cutaway); top.appendChild(c);
        const fit = () => { if (!hero.naturalWidth || !c.naturalWidth || !top.clientWidth) return;
          c.style.width = ''; c.style.left = ''; c.style.right = ''; c.style.top = '';
          const aw = top.clientWidth, hh = hero.offsetHeight, cw = c.offsetWidth, ch = c.offsetHeight;
          const p = cutFit(hero, { x: 0, y: 0, w: hero.offsetWidth, h: hh }, c, cw, ch, aw, Math.max(hh, ch), Math.max(4, Math.round(aw / 80)));
          if (!p) return;
          c.style.right = 'auto'; c.style.left = Math.round(p.x) + 'px'; c.style.top = Math.round(p.y) + 'px'; c.style.width = Math.round(p.w) + 'px';
          top.style.minHeight = Math.round(Math.max(hh, p.y + p.h)) + 'px'; };
        hero.onload = c.onload = fit; fit();
      }
      const strip = $('div', 'pfStrip'), views = STRIP.filter(v => r.pics[v[0]]);
      let iv = 0;
      const one = () => {
        if (!views.length) return;
        const [v, a, b] = views[iv++ % views.length], D = d.dims || {};
        const fig = $('figure'), im = $('img'); im.alt = ''; im.src = urlOf(r.pics[v]);
        im.onload = () => fig.appendChild(dimSvg(im.naturalWidth, im.naturalHeight, num(D[a], 'm', 2), num(D[b], 'm', 2)));
        fig.appendChild(im); strip.innerHTML = ''; strip.appendChild(fig);
      };
      one(); if (views.length > 1) cycle = setInterval(() => { if (!board || board.hidden) return; one(); }, 3000);
      const side = $('div'), nm = $('div', 'pfName'); nm.textContent = nmS; side.appendChild(nm);
      const dl = $('dl', 'pfSpecs'); for (const [k, v] of specRows(d)) { const dt = $('dt'), dd = $('dd'); dt.textContent = k; dd.textContent = v; dl.appendChild(dt); dl.appendChild(dd); }
      side.appendChild(dl);
      low.appendChild(strip); low.appendChild(side);
      const sg = $('div', 'pfSig'); sg.textContent = sig();
      fr.appendChild(top); fr.appendChild(low); fr.appendChild(sg); sh.appendChild(fr);
    }
  }
  pages.add({ id: 'main', label: 'Main', mount: mountMain });
  // CUTAWAY: the baked cutaway at the sheet's width (no new bake)
  pages.add({ id: 'cutaway', label: 'Cutaway', visible: r => !!(r && r.pics && r.pics.cutaway),
    mount: (sh, r) => { const fr = $('div', 'pfFrame'), im = $('img', 'pfCutBig'); im.alt = ''; im.src = urlOf(r.pics.cutaway); fr.appendChild(im);
      const sg = $('div', 'pfSig'); sg.textContent = sig(); fr.appendChild(sg); sh.appendChild(fr); } });
  function close() { if (board) board.hidden = true; if (waitFor && !drawing) { waitFor = null; if (waitTimer) { clearTimeout(waitTimer); waitTimer = null; } } if (cycle) { clearInterval(cycle); cycle = null; } freeUrls(); boardRec = null; }
  // ---- the share: one composed picture ---------------------------------------------------------------------------------
  const bitmap = b => (typeof b === 'string' ? fetch(b).then(r => r.blob()) : Promise.resolve(b)).then(x => createImageBitmap(x));
  async function compose(r) {
    const Wd = 2400, Ht = 1600, c = document.createElement('canvas'); c.width = Wd; c.height = Ht;
    const g = c.getContext('2d'), d = r.data || {};
    g.fillStyle = '#f3ede0'; g.fillRect(0, 0, Wd, Ht);
    const fit = (im, x, y, w, h, top) => { const s = Math.min(w / im.width, h / im.height); const dw = im.width * s, dh = im.height * s;
      const r0 = { x: x + (w - dw) / 2, y: top ? y : y + (h - dh) / 2, w: dw, h: dh }; g.drawImage(im, r0.x, r0.y, dw, dh); return r0; };
    const P = r.pics;
    let hr = null, heroBm = null;
    if (P.hero) { heroBm = await bitmap(P.hero); hr = fit(heroBm, 60, 60, 1500, 1000); }
    if (P.cutaway) {   // where it fits (cutFit) in the top band, x 60..2340, y 60..1110, its box as large as before
      const im = await bitmap(P.cutaway), s = Math.min(780 / im.width, 620 / im.height), cw = im.width * s, ch = im.height * s;
      const p = cutFit(heroBm, hr ? { x: hr.x - 60, y: hr.y - 60, w: hr.w, h: hr.h } : { x: 0, y: 0, w: 0, h: 0 }, im, cw, ch, 2280, 1050, 20);
      if (p) g.drawImage(im, 60 + p.x, 60 + p.y, p.w, p.h);
    }
    const strip = ['side', 'front', 'plan'].filter(v => P[v]);
    for (let i = 0; i < strip.length; i++) fit(await bitmap(P[strip[i]]), 1000 + i * 460, 1130, 420, 400);
    g.fillStyle = '#2b2924'; g.font = '600 64px "IBM Plex Sans", sans-serif'; g.fillText(titleOf(d.name || r.name || '', bakedIdx), 70, 1180);
    g.fillStyle = '#6d675b'; g.font = '500 34px "IBM Plex Sans", sans-serif'; if (d.reg) g.fillText(d.reg, 70, 1232);
    g.font = '400 30px "IBM Plex Sans", sans-serif';
    const rows = specRows(d).filter(x => x[1] !== '—');
    // a value keeps to its column (ROWFIT, the 14:42 twin share 10 Nov: "on water: see the hydroplane test" ran over the
    // engine's row): smaller down to 22 px, then two lines inside the row's 44 px
    const rowFit = (v, x, y, maxW) => {
      let px = 30; g.font = '400 30px "IBM Plex Sans", sans-serif';
      const w0 = g.measureText(v).width; if (w0 <= maxW) { g.fillText(v, x, y); return; }
      px = Math.max(22, Math.floor(30 * maxW / w0)); g.font = '400 ' + px + 'px "IBM Plex Sans", sans-serif';
      if (g.measureText(v).width <= maxW) { g.fillText(v, x, y); g.font = '400 30px "IBM Plex Sans", sans-serif'; return; }
      px = 22; g.font = '400 22px "IBM Plex Sans", sans-serif';
      const ws = String(v).split(' '); let a = '', i = 0;
      for (; i < ws.length; i++) { const t = a ? a + ' ' + ws[i] : ws[i]; if (a && g.measureText(t).width > maxW) break; a = t; }
      g.fillText(a, x, y - 11, maxW); g.fillText(ws.slice(i).join(' '), x, y + 13, maxW);
      g.font = '400 30px "IBM Plex Sans", sans-serif';
    };
    rows.forEach(([k, v], i) => { const col = i % 2, rw = Math.floor(i / 2); g.fillStyle = '#6d675b'; g.fillText(k, 70 + col * 450, 1300 + rw * 44); g.fillStyle = '#2b2924'; rowFit(String(v), 270 + col * 450, 1300 + rw * 44, col ? 260 : 230); });
    g.fillStyle = '#9a9283'; g.font = '400 24px "IBM Plex Sans", sans-serif'; g.textAlign = 'right'; g.fillText(sig(), Wd - 70, 1556); g.textAlign = 'left';
    // the frame: a thin quiet line, rounded, round the whole sheet (the board's .pfFrame, at this size)
    g.strokeStyle = '#d8cdb8'; g.lineWidth = 3; g.beginPath();
    if (g.roundRect) g.roundRect(24, 24, Wd - 48, Ht - 48, 28); else g.rect(24, 24, Wd - 48, Ht - 48);
    g.stroke();
    return new Promise(res => c.toBlob(res, 'image/png'));
  }
  async function share(r, ctx) {
    const pg = PAGES[pageId];
    let blob = null; try { blob = pg && pg.compose ? await pg.compose(r, ctx) : await compose(r); } catch (e) { note('The picture could not be made: ' + String(e && e.message || e).slice(0, 80)); return; }
    if (!blob) return;
    const fname = String(titleOf((r.data && r.data.name) || r.name || 'aeroplane', bakedIdx)).replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '_') + '_fiche.png';
    const file = typeof File === 'function' ? new File([blob], fname, { type: 'image/png' }) : null;
    try {
      if (file && navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) { await navigator.share({ files: [file], title: (r.data && r.data.name) || 'aeroplane' }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    const a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = fname; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 4000);
  }
  W.FICHE_BOARD = { certified, saved, show, drawOpen, close, rowButton, tileDoor, forget, compose, drawFor, titleOf, cutSpot, sig, pages, bakedRec, get pending() { return pending; }, get drawing() { return drawing; }, get waiting() { return waitFor; } };
})();
