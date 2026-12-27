// FLEET_SCREEN — the full-screen fleet (FLEET, the user 12-13 Nov 2026).
//
// "Load aircraft" should be FULL SCREEN, not pop-up menus on top of the main UI. Every aircraft is a TILE with a little
// picture, a LOAD button and a FICHE button. The list can be ORDERED and FILTERED ... even the phone should show tiles
// and have a full-screen picker where you can check the fiche. (The design page, 13 Nov: the user took every default.)
//
// TWO TABS: YOUR HANGAR (the saved builds - a career's own airframes - garage.js GARAGE_SPEC.fleet()) and ALL PLANES
// (the plane list's player classes, builds/lists/plane_lists.json through GARAGE_SPEC.planeLists, and the candidate
// pool). It replaces the LOAD popup (#gFleet) and the New-aeroplane screen's "all planes" page. VEHICLES (A0 13 Nov: cars put
// apart): a third tab lists builds/lists/vehicles.json (the car session's list; GARAGE_SPEC.vehicleLists when the garage reads
// it, else the file), shown only when there is one; a saved car (spec.kind 'car') is filtered apart in Your hangar; a car's
// Load says Drive.
// THE CONTRACT:
//   1 CHOOSING COSTS NOTHING. The screen is opaque and holds the garage's render loop (FLYDIY_UI_HOLD, as NEW_PLANE
//     does) for as long as it is up; a click selects, sorts or filters this screen's own DOM. Nothing is built or loaded
//     before Load.
//   2 ONE SOURCE EACH. Names, classes and registrations are the list's; pictures PLANE_THUMB's; the fiche FICHE_BOARD's
//     (AIRCRAFT-LOOKS': the board opens over this screen, never a second copy here); the hangar's rows and their verbs
//     garage.js's. This file declares no plane and no number.
//   3 NO BROWSER POP-UPS. "Fly from there?", Sell, Delete and Buy in ask on the tile itself, one line, Cancel or Yes.
//   4 A LOAD IS ONE PRESS, BEHIND A SPINNER (the user's rule: spinner + yield, never a freeze), then the screen closes.
// The desktop peek (the right column) shows the selected plane's hero on the fiche's cream sheet and its numbers from
// its baked fiche; the phone has no peek - its tile's Fiche opens the board. Filters and sort are remembered per tab on
// this device (flydiy.fleet.ui). GATE FLEET checks the screen and its doors (tools/_fleet_check.js).
// THE NEW SCREEN (the user 24 Dec 2026: "on the new screen, we need to directly show the available planes, rather than a
// button 'choose existing'. We have room there."): open({ design: true }) is the NEW button's screen - titled NEW AEROPLANE,
// no tabs, the default list ('all') drawn as here with the one door to a new design as its first tile (NEW_PLANE's
// fourteen choices, opened at its first step). The list, its pictures, Load and Fiche stay this screen's: no second copy.
'use strict';
(function () {
  const W = typeof window !== 'undefined' ? window : null;
  if (!W) return;
  const GS = () => W.GARAGE_SPEC || null;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const PREF = 'flydiy.fleet.ui';
  // the list's classes, in the list's order; next / legacy / archive reach the developer only (GARAGE_SPEC.planeLists filters)
  // (BOAT-LAB, the user 15 Dec: the boat lab's prototypes in their own section, the normal game's, never the beta's)
  // REGROUP (the user 24 Dec: "reclassify them into Real (built on blueprints with accurate numbers) and Fantasy (fantasy builds
  // without a blueprint nor reference figures). We'll drop the WIP series and all the other"): a player's row groups by its cls,
  // Real then Fantasy - no other group; the row's list stays an internal role (story = the career's fleet). The developer's rows
  // without a cls (next / legacy / archive) and the candidate pool keep their own groups, on the developer's page only.
  const CLASSES = [['real', 'Real'], ['fantasy', 'Fantasy'],
    ['cand', 'Candidates'], ['rides', 'Waiting on a branch'], ['next', 'Next versions'], ['legacy', 'Test planes'], ['archive', 'Archive']];
  const CLASS_WORD = { real: 'Real', fantasy: 'Fantasy', cand: 'Candidate', rides: 'Waiting on a branch',
    next: 'Next version', legacy: 'Test plane', archive: 'Archived' };
  const groupOf = p => (p.cls === 'real' || p.cls === 'fantasy' ? p.cls : p.rides ? 'rides' : p.list);
  const CERT = [['certified', 'Certified', 'ok'], ['changed', 'Changed since cert', 'warn'], ['tested', 'Tested', ''],
    ['none', 'No certificate', ''], ['grounded', 'Broken, grounded', 'bad']];
  const CERT_OF = {}; for (const c of CERT) CERT_OF[c[0]] = c;
  const SORTS = {
    mine: [['flown', 'Last flown'], ['name', 'Name'], ['place', 'Where it stands'], ['state', 'Certificate'], ['price', 'Price']],
    all: [['official', 'Official order'], ['class', 'By class'], ['name', 'Name'], ['number', 'List number']],
    veh: [['name', 'Name']],
  };
  const TABS = ['mine', 'all', 'veh'];
  const LOG = { opened: 0, renders: 0, loads: 0, asked: 0 };

  let el = null, tab = 'mine', sel = { mine: null, all: null }, busy = false, sheet = false;
  let mode = null;           // 'new': the NEW button's screen (open({ design: true })) - the list with the design door first
  let ask = null;            // { k, text, yes, go } - the one tile asking a question
  let menu = null;           // the key of the tile whose ⋯ is open
  let model = null;          // GARAGE_SPEC.fleet(), read on open and on refresh
  let lists = null, cands = null, vehicles = null, listsAsked = false;
  let fiches = null, ficheAsked = false, mineFiches = null;

  // ---- what is remembered (per device; a missing or blocked store is today's defaults) ----------------------------
  const ui = (() => {
    const d = { tab: 'mine', view: 'tiles', mine: { sort: 'flown', q: '', off: [] }, all: { sort: 'official', q: '', off: [], fiche: false }, veh: { sort: 'name', q: '', off: [] } };
    try { const j = JSON.parse(W.localStorage.getItem(PREF) || 'null'); if (j && typeof j === 'object') {
      if (j.view === 'list' || j.view === 'tiles') d.view = j.view;
      if (TABS.indexOf(j.tab) >= 0) d.tab = j.tab;
      for (const t of TABS) if (j[t]) {
        if (SORTS[t].some(s => s[0] === j[t].sort)) d[t].sort = j[t].sort;
        if (Array.isArray(j[t].off)) d[t].off = j[t].off.filter(x => typeof x === 'string');
        if (t === 'all') d.all.fiche = !!j.all.fiche;
      }
    } } catch (e) {}
    return d;
  })();
  const keep = () => { try { W.localStorage.setItem(PREF, JSON.stringify({ tab: ui.tab, view: ui.view,
    mine: { sort: ui.mine.sort, off: ui.mine.off }, all: { sort: ui.all.sort, off: ui.all.off, fiche: ui.all.fiche }, veh: { sort: ui.veh.sort, off: ui.veh.off } })); } catch (e) {} };
  const phone = () => { try { return document.documentElement.classList.contains('phone') || (W.matchMedia && W.matchMedia('(max-width: 700px)').matches); } catch (e) { return false; } };

  // ---- the data, as tiles ----------------------------------------------------------------------------------------
  function readModel() {
    try { model = GS() && GS().fleet ? GS().fleet() : null; } catch (e) { model = null; }
    if (!model) model = { rows: [], bring: [], stand: '', storage: false };
    return model;
  }
  // (A0 25 Dec: "reference to add" is the developer's note on a Real row still waiting for its figures - the player reads the class alone)
  const devPage = () => { const g = GS(); return !!(g && g.isDev && g.isDev()); };
  function askLists() {
    if (listsAsked) return; listsAsked = true;
    const g = GS(); if (!g) return;
    const redraw = () => { if (isOpen()) render(); };
    if (g.planeLists) g.planeLists().then(l => { lists = l || []; redraw(); }, () => { lists = []; redraw(); });
    else lists = [];
    // (REGROUP: the candidate pool is the developer's - its three player tiles were rows 13, 6 and 47 shown twice)
    if (g.candidates && g.isDev && g.isDev()) g.candidates().then(l => { cands = l || []; redraw(); }, () => { cands = []; redraw(); });
    else cands = [];
    // the vehicles: the garage's door when it has one, else the car session's file itself
    const vOk = l => (l || []).filter(v => v && typeof v.file === 'string');
    if (g.vehicleLists) g.vehicleLists().then(l => { vehicles = vOk(l); redraw(); }, () => { vehicles = []; redraw(); });
    else if (typeof fetch === 'function') fetch((window.PLANE_THUMB && window.PLANE_THUMB.addr ? window.PLANE_THUMB.addr('builds/lists/vehicles.json') : 'builds/lists/vehicles.json')).then(r => (r.ok ? r.json() : null))
      .then(j => { vehicles = vOk(j && j.vehicles); redraw(); }, () => { vehicles = []; redraw(); });
    else vehicles = [];
  }
  // the fiches: the official planes' baked index (media/fiches/index.json, keyed by the list's picture key or list:N;
  // a newer bake also names its row: listRow) and the player's own (PLANE_FICHE.names)
  function askFiches() {
    if (ficheAsked) return; ficheAsked = true;
    if (typeof fetch === 'function') fetch((window.PLANE_THUMB && window.PLANE_THUMB.addr ? window.PLANE_THUMB.addr('media/fiches/index.json') : 'media/fiches/index.json')).then(r => (r.ok ? r.json() : null)).then(j => { fiches = (j && j.fiches) || {}; if (isOpen()) render(); }, () => { fiches = {}; });
    try { if (W.PLANE_FICHE && W.PLANE_FICHE.names) W.PLANE_FICHE.names().then(a => { mineFiches = new Set(a || []); if (isOpen()) render(); }, () => {}); } catch (e) {}
  }
  const listKey = p => p.thumb || 'list:' + p.n;
  function bakedOf(key, n) {
    if (!fiches) return null;
    if (fiches[key]) return { key, rec: fiches[key] };
    if (n != null) for (const k in fiches) if (fiches[k] && fiches[k].listRow === n) return { key: k, rec: fiches[k] };
    return null;
  }
  function tilesMine() {
    const m = model || readModel(), out = [];
    for (const r of m.rows) out.push({ k: 'mine:' + r.slot, kind: 'mine', r, name: r.name, reg: r.reg, thumb: r.thumb, car: r.kind && r.kind !== 'plane',
      state: r.cert, fiche: mineFiches && mineFiches.has(r.slot) ? r.slot : null,
      // WS-550: certified, no fiche on THIS device (built or certified elsewhere, or before fiches): its first open draws it
      draw: mineFiches && !mineFiches.has(r.slot) && r.cert === 'certified' && !r.away ? r.slot : null });
    for (const b of m.bring) out.push({ k: 'bring:' + b.slot, kind: 'bring', r: b, name: b.name, reg: '', thumb: b.thumb, state: null, fiche: null });
    return out;
  }
  function tilesAll() {
    const out = [];
    for (const p of lists || []) {
      const fk = bakedOf(listKey(p), p.n);
      // WS-498: a row whose file rides another branch (the dev's list only) is greyed, its branch named (the shape rows that
      // were greyed here went with the archetypes: the last, 55 Spitfire, deleted - the user 24 Dec)
      let why = null;
      if (p.rides) why = 'Waits on branch ' + p.rides + ': its file has not landed';
      // (THUMBS-KEY, 3 Dec - the user: "Petrel, Cessna, the Archaeopteryx, the Electric trainer ... have no pictures; I've
      // reported so many times there should be a bigger issue": a row with no `thumb` of its own asked for NO picture, while
      // thumb_bake bakes it as 'list:<n>' (THUMBS-ROUND3) - the row's own key now)
      out.push({ k: 'list:' + p.n, kind: 'list', p, n: p.n, name: p.name, reg: p.reg || '', thumb: p.thumb || (p.n != null ? 'list:' + p.n : null), cls: groupOf(p), note: p.say || '',   // (BOAT-LAB: a row's `say` is its line for the player; its `note` stays the developer's)
        fiche: fk ? fk.key : null, baked: fk ? fk.rec : null, why: why || null });
    }
    for (const c of cands || []) {
      const key = 'cand:' + c.file, fk = bakedOf(key, null);
      out.push({ k: key, kind: 'cand', c, name: c.name || c.file, reg: '', thumb: key, cls: 'cand', note: c.note || '',
        fiche: fk ? fk.key : null, baked: fk ? fk.rec : null });
    }
    return out;
  }
  function tilesVeh() {
    return (vehicles || []).map(v => {
      const key = v.thumb || '', fk = key ? bakedOf(key, null) : null;
      return { k: 'veh:' + v.file, kind: 'veh', v, name: v.name || v.file, reg: v.reg || '', thumb: key || null, cls: (W.VEHICLE_KIND && W.VEHICLE_KIND.row ? W.VEHICLE_KIND.row(v) : v.kind) || 'car', car: true,
        note: v.note || '', fiche: fk ? fk.key : null, baked: fk ? fk.rec : null };
    });
  }
  const tilesOf = tb => (tb === 'mine' ? tilesMine() : tb === 'veh' ? tilesVeh() : tilesAll());
  const matchQ = (t, q) => !q || (t.name + ' ' + (t.reg || '') + ' ' + (t.r && t.r.slot || '')).toLowerCase().indexOf(q.toLowerCase()) >= 0;
  const facetOf = t => (tab === 'mine' ? (t.kind === 'bring' ? 'bring' : t.state) : t.cls);
  // Your hangar's second facet: planes and cars apart (a car is a saved build with spec.kind 'car')
  const kindOf = t => (t.car ? 'kind:car' : 'kind:plane');
  function shown() {
    const all = tilesOf(tab), U = ui[tab];
    return all.filter(t => matchQ(t, U.q) && U.off.indexOf(facetOf(t)) < 0 && (tab !== 'mine' || U.off.indexOf(kindOf(t)) < 0) &&
      (tab !== 'all' || !U.fiche || t.fiche));
  }
  const clsIdx = c => { const i = CLASSES.findIndex(x => x[0] === c); return i < 0 ? 99 : i; };
  const certIdx = c => { const i = CERT.findIndex(x => x[0] === c); return i < 0 ? 99 : i; };
  const byName = (a, b) => a.name.localeCompare(b.name);
  const betaOrder = () => tab === 'all' && !!(W.GARAGE_SPEC && W.GARAGE_SPEC.isBeta && W.GARAGE_SPEC.isBeta());
  const sortOf = () => {
    const sort = ui[tab].sort;
    return tab === 'all' && sort === 'official' && !(lists || []).some(p => p.official) ? 'class' : sort;
  };
  function sorted(ts) {
    const s = sortOf();
    if (betaOrder()) return ts;
    const a = ts.slice();
    // (REGROUP: the official order in its two groups - Real, then Fantasy - each in the official order: a stable sort by group)
    if (tab === 'all' && s === 'official') return a.sort((x, y) => clsIdx(x.cls) - clsIdx(y.cls));
    if (tab === 'mine') {
      // the bought-in shelf stays last whatever the sort
      const k = t => (t.kind === 'bring' ? 2 : t.car ? 1 : 0);
      if (s === 'flown') a.sort((x, y) => k(x) - k(y) || String(y.r.flown || '').localeCompare(String(x.r.flown || '')) || byName(x, y));
      else if (s === 'place') a.sort((x, y) => k(x) - k(y) || (x.r.away === y.r.away ? 0 : x.r.away ? 1 : -1) ||
        String(x.r.place ? x.r.place.text : '').localeCompare(String(y.r.place ? y.r.place.text : '')) || byName(x, y));
      else if (s === 'state') a.sort((x, y) => k(x) - k(y) || certIdx(x.state) - certIdx(y.state) || byName(x, y));
      else if (s === 'price') a.sort((x, y) => k(x) - k(y) || ((y.r.sale ? y.r.sale.value : -1) - (x.r.sale ? x.r.sale.value : -1)) || byName(x, y));
      else a.sort((x, y) => k(x) - k(y) || byName(x, y));
    } else if (tab === 'veh') {
      // the validated layer first, the candidates after, whatever the sort (its headings are the layers)
      const k = t => (t.v && t.v.layer === 'candidate' ? 1 : 0);
      a.sort((x, y) => k(x) - k(y) || byName(x, y));
    } else {
      if (s === 'name') a.sort(byName);
      else if (s === 'number') a.sort((x, y) => (x.n == null ? 1e9 : x.n) - (y.n == null ? 1e9 : y.n) || byName(x, y));
      else a.sort((x, y) => clsIdx(x.cls) - clsIdx(y.cls) || (x.n == null ? 1e9 : x.n) - (y.n == null ? 1e9 : y.n) || byName(x, y));
    }
    return a;
  }
  // the headings the sort draws: All planes by class -> one per class; Your hangar -> the bought-in shelf apart
  function headOf(t) {
    if (tab === 'mine') return t.kind === 'bring' ? 'From the sandbox: buy into this career' : t.car ? 'Your cars' : 'Your aeroplanes';
    // (A0 for the user, 15 Nov: the vehicles in two layers, each hidden by its switch in vehicles.json - the garage's
    // vehicleLists door hands each row its `layer`; a row without one, read off the file directly, is validated)
    if (tab === 'veh') return t.v && t.v.layer === 'candidate' ? 'Candidates: built here, not yet validated' : 'Validated';
    if (betaOrder() || (sortOf() !== 'class' && sortOf() !== 'official')) return '';   // (REGROUP: the official order is headed too)
    const c = CLASSES.find(x => x[0] === t.cls);
    return c ? (t.cls === 'cand' ? 'Candidates: built here, not yet certified' : c[1]) : '';
  }

  // ---- drawing ---------------------------------------------------------------------------------------------------
  function build() {
    el = document.createElement('div');
    el.id = 'flWrap';
    el.hidden = true;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Fleet');
    el.innerHTML =
      '<div class="flBar">' +
        '<span class="flTitle">FLEET</span>' +
        '<div class="flSeg" role="tablist"><button type="button" role="tab" data-tab="mine">Your hangar<b></b></button>' +
          '<button type="button" role="tab" data-tab="all">All planes<b></b></button>' +
          '<button type="button" role="tab" data-tab="veh" hidden>Vehicles<b></b></button></div>' +
        '<input class="flSearch" type="search" placeholder="Search name or registration" aria-label="Search the fleet">' +
        '<span class="flSp"></span>' +
        '<label class="flSortL"><span>Sort</span><select class="flSort" aria-label="Sort"></select></label>' +
        '<button type="button" class="flBtn flView" title="Tiles or list"></button>' +
        '<button type="button" class="flBtn flFilt">Filters</button>' +
        '<button type="button" class="flBtn flClose">Close</button>' +
      '</div>' +
      '<div class="flSub"></div>' +
      '<div class="flMain"><div class="flRail"></div><div class="flGridW"><div class="flGrid"></div></div><div class="flPeek"></div></div>' +
      '<div class="flSheet" hidden><div class="flSheetBox"><div class="flSheetBody"></div>' +
        '<div class="flSheetFoot"><button type="button" class="flBtn flClear">Clear</button><button type="button" class="flBtn flPri flShow">Show</button></div></div></div>' +
      '<div class="flSpin" hidden><div class="flSpinBox"><i></i><span>loading the aeroplane…</span></div></div>';
    el.querySelector('.flClose').addEventListener('click', close);
    for (const b of el.querySelectorAll('.flSeg button')) b.addEventListener('click', () => setTab(b.dataset.tab));
    const q = el.querySelector('.flSearch');
    q.addEventListener('input', () => { ui[tab].q = q.value; render(); });
    el.querySelector('.flSort').addEventListener('change', e => { ui[tab].sort = e.target.value; keep(); render(); });
    el.querySelector('.flView').addEventListener('click', () => { ui.view = ui.view === 'list' ? 'tiles' : 'list'; keep(); render(); });
    el.querySelector('.flFilt').addEventListener('click', () => { sheet = true; render(); });
    el.querySelector('.flShow').addEventListener('click', () => { sheet = false; render(); });
    el.querySelector('.flClear').addEventListener('click', () => { ui[tab].off = []; if (tab === 'all') ui.all.fiche = false; keep(); render(); });
    el.querySelector('.flSheet').addEventListener('click', e => { if (e.target.classList && e.target.classList.contains('flSheet')) { sheet = false; render(); } });
    // the grid's clicks, delegated: one listener, whatever the redraws
    el.querySelector('.flGrid').addEventListener('click', onGrid);
    el.querySelector('.flGrid').addEventListener('dblclick', e => { const t = tileOf(e.target); if (t && !e.target.closest('button')) primary(t); });
    el.querySelector('.flPeek').addEventListener('click', onGrid);
    el.querySelector('.flRail').addEventListener('click', onFacet);
    el.querySelector('.flSheetBody').addEventListener('click', onFacet);
    // Escape closes (a question first, then the sheet, then the screen); nothing behind it takes keys while it is up
    W.addEventListener('keydown', e => {
      if (!isOpen() || busy) return;
      if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); if (ask || menu) { ask = null; menu = null; render(); } else if (sheet) { sheet = false; render(); } else close(); }
    }, true);
    W.addEventListener('plane-thumb', () => { if (isOpen()) soon(); });
    // a fiche drawn (the certificate's award or WS-550's first open): its tile's button is a plain open from now on
    W.addEventListener('plane-fiche', e => { const n = e && e.detail && e.detail.name; if (n && mineFiches) mineFiches.add(n); if (isOpen()) soon(); });
    W.addEventListener('plane-fiche', () => { ficheAsked = false; if (isOpen()) { askFiches(); soon(); } });
    document.body.appendChild(el);
  }
  let soonT = 0;
  const soon = () => { if (soonT) return; soonT = setTimeout(() => { soonT = 0; if (isOpen()) render(); }, 120); };

  const tileOf = n => { const e = n && n.closest ? n.closest('[data-k]') : null; return e ? find(e.dataset.k) : null; };
  let last = [];
  const find = k => last.find(t => t.k === k) || null;

  function picUrl(t, hero) {
    let u = null;
    try { if (W.PLANE_THUMB && t.thumb) u = (hero && t.kind !== 'mine' && W.PLANE_THUMB.hero ? W.PLANE_THUMB.hero(t.thumb) : null) || W.PLANE_THUMB.get(t.thumb); } catch (e) { u = null; }
    return u;
  }
  function stateHtml(t) {
    if (t.kind === 'bring') return '<span class="flState">buy in · ' + esc(t.r.text) + '</span>';
    if (t.kind === 'veh') return '<span class="flCls">' + esc(t.cls === 'car' ? 'Car' : t.cls) + '</span>';
    if (t.kind === 'mine') { const c = CERT_OF[t.state] || CERT_OF.none; return '<span class="flState ' + (c[2] ? 'st-' + c[2] : '') + '">' + esc(c[1]) + '</span>'; }
    return '<span class="flCls">' + esc(CLASS_WORD[t.cls] || t.cls || '') + '</span>';
  }
  function tileHtml(t) {
    const r = t.r || {}, u = picUrl(t, false), selK = sel[tab];
    const cls = ['flTile', t.kind === 'cand' ? 'flCand' : '', r.cur ? 'cur' : '', r.away ? 'flAway' : '', r.broken ? 'flBroken' : '', t.why ? 'flBlocked' : '', selK === t.k ? 'sel' : ''].filter(Boolean).join(' ');
    let h = '<div class="' + cls + '" data-k="' + esc(t.k) + '">';
    h += '<div class="flPic">' + (u ? '<img alt="" src="' + esc(u) + '">' : '<span class="flGlyph">' + esc((t.name || '?').slice(0, 1)) + '</span>') +
      (t.n != null ? '<span class="flNo">#' + esc(t.n) + '</span>' : '') +
      (r.place ? '<span class="flPlace flPlace-' + esc(r.place.kind) + '"' + (r.place.wear >= 0.05 ? ' title="weathered outside: ' + Math.round(r.place.wear * 100) + ' %"' : '') + '>' + esc(r.place.text) + '</span>' : '') + '</div>';
    h += '<div class="flMeta"><b class="flName" title="' + esc(t.name) + '">' + esc(t.name) + '</b>' +
      '<div class="flRow2"><span class="flReg">' + esc(t.reg || '') + '</span>' + stateHtml(t) + '</div>' +
      (t.kind === 'mine' && (r.meta || r.liveries > 1) ? '<span class="flNote">' + esc([r.meta, r.liveries > 1 ? r.liveries + ' liveries' : ''].filter(Boolean).join(' · ')) + '</span>' : '') +
      ((t.kind === 'cand' || t.kind === 'veh' || t.kind === 'list') && t.note ? '<span class="flNote" title="' + esc(t.note) + '">' + esc(t.note) + '</span>' : '') +
      (t.kind === 'mine' && t.car ? '<span class="flNote">car</span>' : '') +
      (t.why ? '<span class="flNote flWhy">' + esc(t.why) + '</span>' : '') + '</div>';
    if (ask && ask.k === t.k) {
      h += '<div class="flAsk"><span>' + esc(ask.text) + '</span><div class="flActs">' +
        (ask.go ? '<button type="button" class="flBtn" data-a="no">Cancel</button><button type="button" class="flBtn flPri" data-a="yes">' + esc(ask.yes) + '</button>'
                : '<button type="button" class="flBtn flPri" data-a="no">OK</button>') + '</div></div>';
    } else if (menu === t.k) {
      h += '<div class="flMenu">' + moreRows(t).map(m => '<button type="button" class="flBtn" data-a="' + m.a + '"' + (m.off ? ' disabled title="' + esc(m.off) + '"' : '') + '>' + esc(m.label) + '</button>').join('') +
        '<button type="button" class="flBtn" data-a="shut">Back</button></div>';
    } else {
      const load = t.kind === 'bring' ? '<button type="button" class="flBtn flPri" data-a="buy"' + (r.price == null ? ' disabled' : '') + '>Buy in</button>'
        : r.cur ? '<button type="button" class="flBtn flPri" data-a="load" disabled>On the stand</button>'
        : t.why ? '<button type="button" class="flBtn flPri" data-a="load" disabled title="' + esc(t.why) + '">Load</button>'
        : '<button type="button" class="flBtn flPri" data-a="load"' + (r.away ? ' title="at ' + esc(r.place && (typeof placeWord === 'function' ? placeWord(r.place.aero) : r.place.aero)) + ': fly from there?"' : '')   /* (WS-232: the field's name) */ + '>' + (t.car ? 'Drive' : 'Load') + '</button>';
      h += '<div class="flActs">' + load +
        (t.kind === 'bring' ? '' : ficheBtn(t, 'Fiche')) +
        (moreRows(t).length ? '<button type="button" class="flBtn flMore" data-a="more" aria-label="More">⋯</button>' : '') + '</div>';
    }
    return h + '</div>';
  }
  // THE DESIGN DOOR (the NEW screen's first tile): a new aeroplane from NEW_PLANE's fourteen choices - nothing built here
  function designHtml() {
    return '<div class="flTile flDesign" data-design="1"><div class="flPic"><span class="flGlyph">✚</span></div>' +
      '<div class="flMeta"><b class="flName">Design a new aeroplane</b><span class="flNote">fourteen short choices, then one build</span></div>' +
      '<div class="flActs"><button type="button" class="flBtn flPri" data-a="design">Design</button></div></div>';
  }
  function design() {
    if (busy) return;
    close();
    if (W.NEW_PLANE && W.NEW_PLANE.open) W.NEW_PLANE.open({ design: true });
  }
  // THE FICHE'S BUTTON (WS-550): live with a fiche, or for a certified plane that has none here yet (drawn at its open);
  // greyed only when there is nothing to draw, saying why
  function ficheBtn(t, label) {
    let why = '';
    if (!t.fiche && !t.draw) {
      if (t.kind !== 'mine') why = 'No fiche yet';
      else if (!mineFiches) why = 'Reading the fiches…';
      else if (t.state === 'grounded') why = 'Broken, grounded: repaired and certified again, its fiche is drawn';
      else if (t.state === 'changed') why = 'Changed since its certificate: certified again, its fiche is drawn';
      else if (t.state === 'certified' && t.r && t.r.away) why = 'Away' + (t.r.place && t.r.place.text ? ' (' + t.r.place.text + ')' : '') + ': its fiche is drawn on the stand - bring it home or fly from there first';
      else why = 'No airworthiness certificate yet: the fiche is drawn at the certificate';
    }
    return '<button type="button" class="flBtn" data-a="fiche"' + (why ? ' disabled title="' + esc(why) + '"' : t.draw ? ' title="Draws its fiche now, on the stand (a few seconds)"' : '') + '>' + esc(label) + '</button>';
  }
  function moreRows(t) {
    if (t.kind !== 'mine') return [];
    const r = t.r, out = [];
    if (r.home) out.push({ a: 'home', label: 'Bring home' });
    if (r.sale) out.push({ a: 'sell', label: 'Sell · ' + r.sale.text, off: r.sale.ok ? '' : 'Not for sale now: ' + (r.sale.why || 'no price') });
    out.push({ a: 'del', label: 'Delete' });
    return out;
  }
  function facetsHtml() {
    const U = ui[tab], all = tilesOf(tab), cnt = {};
    for (const t of all) if (matchQ(t, U.q)) { const f = facetOf(t); cnt[f] = (cnt[f] || 0) + 1; }
    const ck = (key, label, n, on) => '<button type="button" class="flCk' + (on ? ' on' : '') + (n ? '' : ' none') + '" data-f="' + esc(key) + '"><i></i><span>' + esc(label) + '</span><em>' + (n || 0) + '</em></button>';
    let h = '';
    if (tab === 'mine') {
      h += '<div class="flGrp"><span class="flGh">Certificate</span>';
      for (const c of CERT) if (cnt[c[0]] || U.off.indexOf(c[0]) >= 0) h += ck(c[0], c[1], cnt[c[0]], U.off.indexOf(c[0]) < 0);
      h += '</div>';
      const nk = { plane: 0, car: 0 }; for (const x of all) if (x.kind === 'mine' && matchQ(x, U.q)) nk[x.car ? 'car' : 'plane']++;
      if (nk.car || U.off.indexOf('kind:car') >= 0) h += '<div class="flGrp"><span class="flGh">Kind</span>' + ck('kind:plane', 'Planes', nk.plane, U.off.indexOf('kind:plane') < 0) +
        ck('kind:car', 'Cars', nk.car, U.off.indexOf('kind:car') < 0) + '</div>';
      if (cnt.bring || U.off.indexOf('bring') >= 0) h += '<div class="flGrp"><span class="flGh">Owned</span>' + ck('bring', 'Sandbox builds to buy in', cnt.bring, U.off.indexOf('bring') < 0) + '</div>';
    } else if (tab === 'veh') {
      h += '';
    } else {
      h += '<div class="flGrp"><span class="flGh">Class</span>';
      for (const c of CLASSES) if (cnt[c[0]] || U.off.indexOf(c[0]) >= 0) h += ck(c[0], c[1], cnt[c[0]], U.off.indexOf(c[0]) < 0);
      h += '</div><div class="flGrp"><span class="flGh">Fiche</span>' + ck('#fiche', 'Has a fiche', all.filter(t => t.fiche && matchQ(t, U.q)).length, U.fiche) + '</div>';
    }
    if (tab === 'all' && phone()) h += '<div class="flGrp"><span class="flGh">Sort</span>' + SORTS.all.map(s => '<button type="button" class="flCk flSortCk' + (ui.all.sort === s[0] ? ' on' : '') + '" data-sort="' + s[0] + '"><i></i><span>' + esc(s[1]) + '</span></button>').join('') + '</div>';
    return h;
  }
  function onFacet(e) {
    const b = e.target.closest && e.target.closest('button'); if (!b) return;
    if (b.dataset.sort) { ui[tab].sort = b.dataset.sort; keep(); render(); return; }
    const f = b.dataset.f; if (!f) return;
    const U = ui[tab];
    if (f === '#fiche') U.fiche = !U.fiche;
    else { const i = U.off.indexOf(f); if (i >= 0) U.off.splice(i, 1); else U.off.push(f); }
    keep(); render();
  }
  const money = v => Math.round(+v || 0).toLocaleString('en-GB').replace(/,/g, ' ');   // (the garage's money: app.js ecFmt)
  function peekHtml() {
    const t = find(sel[tab]);
    if (!t || phone()) return '<div class="flPeekNone">Select a plane to see its fiche here.</div>';
    const u = picUrl(t, true), r = t.r || {}, d = (t.baked && t.baked.data) || null;
    let h = '<div class="flSheetPk' + (u ? '' : ' empty') + '"><div class="flSheetH"><span>' + esc(String(t.name).toUpperCase()) + '</span><span>' + esc(t.reg || '') + '</span></div>' +
      (u ? '<img alt="" src="' + esc(u) + '">' : '<span class="flGlyph">' + esc((t.name || '?').slice(0, 1)) + '</span>') + '</div>';
    const rows = [];
    if (t.kind === 'mine') {
      const c = CERT_OF[t.state] || CERT_OF.none;
      rows.push(['Certificate', c[1]]);
      if (r.place) rows.push(['Stands', r.place.text]);
      if (r.flights) rows.push(['Flown', r.flights + (r.flights === 1 ? ' flight' : ' flights') + (r.hours >= 0.005 ? ' · ' + r.hours.toFixed(1) + ' h' : '')]);
      if (r.flown) rows.push(['Last flight', r.flown]);
      if (r.sale) rows.push(['Used price', r.sale.text]);
    } else {
      rows.push(['Class', (CLASS_WORD[t.cls] || t.cls) + (t.p && t.p.refToAdd && devPage() ? ' (reference to add)' : '') + (t.n != null ? ' · #' + t.n : '')]);
      if (d) {
        const s = d.specs || {}, D = d.dims || {};
        if (s.engine || d.engine) rows.push(['Engine', s.engine || d.engine]);
        if (d.seats != null) rows.push(['Seats', d.seats + (d.gear ? ' · ' + d.gear : '')]);
        if (D.span) rows.push(['Span', (+D.span).toFixed(2) + ' m']);
        if (s.empty) rows.push(['Empty', Math.round(s.empty) + ' kg']);
        if (s.TORun != null) rows.push(['Take-off run', Math.round(s.TORun) + ' m' + (d.sea ? ' on water' : '')]);
      } else if ((t.kind === 'cand' || t.kind === 'list') && t.note) rows.push(['Note', t.note]);
      // REGROUP (the user 24 Dec through A0: "Add the price of the plane, its max speed and range in the details"): the plane's
      // baked fiche's figures (fiche_bake.js figuresOf: the Market's price by its own rule, the Performance page's top speed,
      // the bench's range), in the fiche's units; a plane with no figures on its fiche is "not flown yet" (its price "not priced yet") - nothing computed here
      // FIGURES-1 (25 Dec): a figure the bench WROTE as null is one the core cannot give (a sailplane has no top speed and no range
      // under power) - said as such, never "not flown yet", which stays for a fiche the figures never reached
      const s2 = (d && d.specs) || {}, nf = 'not flown yet';
      const none = k => (k in s2 && s2[k] == null ? (/^none/.test(String(s2.engine || '')) ? 'none (a glider)' : 'none given by the bench') : null);
      rows.push(['Price', d && d.price != null ? money(d.price) : 'not priced yet']);
      rows.push(['Max speed', none('Vmax') || (s2.Vmax != null ? Math.round(s2.Vmax * 3.6) + ' km/h' : nf)]);
      rows.push(['Range', none('rangeKm') || (s2.rangeKm != null ? Math.round(s2.rangeKm) + ' km' : nf)]);
    }
    h += '<dl class="flFacts">' + rows.map(x => '<dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd>').join('') + '</dl>';
    h += '<div class="flPeekActs" data-k="' + esc(t.k) + '">' + ficheBtn(t, 'Open fiche') +
      (t.kind === 'bring' ? '<button type="button" class="flBtn flPri" data-a="buy">Buy in</button>'
        : '<button type="button" class="flBtn flPri" data-a="load"' + (r.cur ? ' disabled' : '') + '>' + (r.cur ? 'On the stand' : t.car ? 'Drive' : 'Load') + '</button>') + '</div>';
    return h;
  }
  function render() {
    if (!el) return;
    LOG.renders++;
    readModelOnce();
    const ts = sorted(shown()); last = tilesOf(tab);
    if (sel[tab] && !last.some(t => t.k === sel[tab])) sel[tab] = null;
    if (!sel[tab] && ts.length && !phone()) sel[tab] = ts[0].k;
    // the bar (the NEW screen: its own title, no tabs - the default list only)
    el.classList.toggle('flNew', mode === 'new');
    el.querySelector('.flTitle').textContent = mode === 'new' ? 'NEW AEROPLANE' : 'FLEET';
    el.setAttribute('aria-label', mode === 'new' ? 'New aeroplane' : 'Fleet');
    el.querySelector('.flSeg').hidden = mode === 'new';
    for (const b of el.querySelectorAll('.flSeg button')) {
      const on = b.dataset.tab === tab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false');
      const n = b.dataset.tab === 'mine' ? (model ? model.rows.length : 0) : b.dataset.tab === 'veh' ? (vehicles ? vehicles.length : 0)
        : (lists ? lists.length + (cands ? cands.length : 0) : 0);
      if (b.dataset.tab === 'veh') b.hidden = !n && tab !== 'veh';
      b.querySelector('b').textContent = n ? String(n) : '';
    }
    const q = el.querySelector('.flSearch'); if (q.value !== ui[tab].q) q.value = ui[tab].q;
    const so = el.querySelector('.flSort');
    so.hidden = betaOrder();
    so.innerHTML = SORTS[tab].filter(s => tab !== 'mine' || s[0] !== 'price' || (model && model.rows.some(r => r.sale)))
      .map(s => '<option value="' + s[0] + '"' + (ui[tab].sort === s[0] ? ' selected' : '') + '>' + esc(s[1]) + '</option>').join('');
    el.querySelector('.flView').textContent = ui.view === 'list' ? '▤ List' : '▦ Tiles';
    const nOff = ui[tab].off.length + (tab === 'all' && ui.all.fiche ? 1 : 0);
    el.querySelector('.flFilt').textContent = 'Filters' + (nOff ? ' · ' + nOff : '');
    // the honesty line (the birth flow's): loading over an UNSAVED build is the destructive path, and it says so first
    const sub = el.querySelector('.flSub'), un = !(model && model.stand);
    sub.textContent = un ? 'Loading replaces the unsaved build on the stand' : 'Pick an aeroplane for the stand: “' + model.stand + '” keeps its slot';
    sub.classList.toggle('warn', un);
    // the rail, the grid, the peek
    el.querySelector('.flRail').innerHTML = facetsHtml();
    const grid = el.querySelector('.flGrid');
    grid.classList.toggle('flList', ui.view === 'list');
    let h = '', head = null;
    for (const t of ts) {
      const hd = headOf(t);
      if (hd && hd !== head) { h += '<div class="flGh flGroupH">' + esc(hd) + '</div>'; head = hd; }
      h += tileHtml(t);
    }
    if (!ts.length) h = '<div class="flEmpty">' + esc(emptyLine()) + '</div>';
    if (mode === 'new') h = designHtml() + h;
    grid.innerHTML = h;
    el.querySelector('.flPeek').innerHTML = peekHtml();
    const sh = el.querySelector('.flSheet'); sh.hidden = !sheet;
    if (sheet) { el.querySelector('.flSheetBody').innerHTML = facetsHtml(); el.querySelector('.flShow').textContent = 'Show ' + ts.length + (ts.length === 1 ? ' plane' : ' planes'); }
  }
  let modelFresh = false;
  const readModelOnce = () => { if (!modelFresh) { readModel(); modelFresh = true; } };
  function emptyLine() {
    if (tab === 'all' && !lists) return 'Reading the plane list…';
    if (tab === 'veh') return vehicles ? 'No vehicles listed.' : 'Reading the vehicles…';
    if (ui[tab].q || ui[tab].off.length || (tab === 'all' && ui.all.fiche)) return 'Nothing matches: clear the search or the filters.';
    if (tab === 'mine') return model && model.storage === false
      ? 'Browser storage is unavailable, so nothing can be saved. All planes still load.'
      : 'No saved aeroplanes yet. Save the build on the stand and it appears here.';
    return 'No planes listed.';
  }

  // ---- the verbs -------------------------------------------------------------------------------------------------
  function onGrid(e) {
    const b = e.target.closest && e.target.closest('button');
    const holder = e.target.closest && e.target.closest('[data-k]');
    if (e.target.closest && e.target.closest('[data-design]')) { if (!b || b.dataset.a === 'design') design(); return; }
    const t = holder ? find(holder.dataset.k) : null;
    if (!t) return;
    if (!b) {   // a click on the tile selects it (the peek follows); on the phone the picture opens the fiche
      if (phone()) { if (e.target.closest('.flPic') && t.fiche) fiche(t); return; }
      if (sel[tab] !== t.k) { sel[tab] = t.k; render(); }
      return;
    }
    if (b.disabled) return;
    const a = b.dataset.a;
    if (a === 'load') primary(t);
    else if (a === 'buy') buyIn(t);
    else if (a === 'fiche') fiche(t);
    else if (a === 'more') { menu = t.k; ask = null; render(); }
    else if (a === 'shut') { menu = null; render(); }
    else if (a === 'home') { menu = null; GS().fleetDo.home(t.r.slot); refresh(); }
    else if (a === 'sell') askOn(t, 'Sell “' + t.name + '” on the used market for ' + t.r.sale.text + '? It leaves your fleet for good.', 'Sell', () => result(t, GS().fleetDo.sell(t.r.slot)));
    else if (a === 'del') askOn(t, 'Delete the saved build “' + t.r.slot + '”? It cannot be undone.', 'Delete', () => result(t, GS().fleetDo.del(t.r.slot)));
    else if (a === 'no') { ask = null; render(); }
    else if (a === 'yes') { const go = ask && ask.go; ask = null; if (go) go(); else render(); }
  }
  const buyIn = t => askOn(t, 'Buy “' + t.name + '” into this career for ' + t.r.text + '?', 'Buy', () => result(t, GS().fleetDo.buyIn(t.r.slot)));
  function askOn(t, text, yes, go) { LOG.asked++; menu = null; ask = { k: t.k, text, yes, go }; if (sel[tab] !== t.k && !phone()) sel[tab] = t.k; render(); }
  function result(t, r) {
    if (r && r.ok === false) { ask = { k: t.k, text: r.why || 'Refused.', go: null }; render(); return; }
    refresh();
  }
  function primary(t) {
    const g = GS(); if (!g || busy) return;
    if (t.kind === 'bring') { if (t.r.price != null) buyIn(t); return; }
    if (t.kind === 'mine') {
      if (t.r.cur) return;
      if (t.r.away) return askOn(t, '“' + t.name + '” is ' + t.r.place.text + '. Fly from there?' + (standUnsaved() ? ' That replaces ' + lossText() + '.' : ''), 'Fly from there', () => loadNow(() => g.fleetDo.load(t.r.slot)));
      return guarded(t, 'Load', () => loadNow(() => g.fleetDo.load(t.r.slot)));
    }
    if (t.kind === 'cand') return guarded(t, 'Load', () => loadNow(() => (g.openCandidate ? g.openCandidate(t.c) : g.fleetDo.candidate(t.c))));
    if (t.kind === 'list') { if (t.why) return; return guarded(t, 'Load', () => loadNow(() => g.openListed(t.p))); }
    if (t.kind === 'veh') return guarded(t, 'Drive', () => loadNow(() => (g.openVehicle ? g.openVehicle(t.v) : g.openListed(t.v))));
  }
  // NO BUILD LOST SILENTLY (A0, 23 Dec: "losing a build silently is a bug"): every load onto the stand from this screen -
  // Load, Drive, and a fiche drawn on the stand (WS-550) - asks ONE question on the tile when the stand holds unsaved work
  // (garage.js GARAGE_SPEC.unsaved: no save yet, or changed since its last load / save): Cancel, or go on
  function standUnsaved() { try { const g = GS(); return !!(g && g.unsaved && g.unsaved()); } catch (e) { return false; } }
  function lossText() { const st = model && model.stand; return st ? 'the changes to “' + st + '” since its last save' : 'the unsaved build on the stand'; }
  function guarded(t, verb, go, lead) {
    if (!standUnsaved()) return go();
    return askOn(t, (lead || verb + 'ing “' + t.name + '”') + ' replaces ' + lossText() + '. Save it first, or go on?', verb + ' now', go);
  }
  // ONE PRESS, BEHIND A SPINNER: painted first (two frames), then the load, then the screen closes; the load's own
  // failures say so through their own doors (garage.js), and the screen closes either way
  function loadNow(fn) {
    if (busy) return;
    busy = true; LOG.loads++;
    const sp = el.querySelector('.flSpin'); sp.hidden = false;
    const go = () => setTimeout(() => {
      try { fn(); } catch (e) { console.warn('flyDiy (fleet): the load failed -', e && e.message); }
      busy = false; sp.hidden = true; close();
    }, 0);
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => requestAnimationFrame(go)); else go();
  }
  function fiche(t) {
    if (!W.FICHE_BOARD) return;
    if (t.fiche && W.FICHE_BOARD.show) { try { W.FICHE_BOARD.show(t.fiche); } catch (e) { console.warn('flyDiy (fleet): the fiche -', e && e.message); } return; }
    // WS-550: drawn at its first open - the plane onto the stand (the Load's own verb, as its Load button), the screen
    // closes, the full-screen board says "drawing" and shows the fiche once drawn (fiche_board.js drawOpen)
    if (t.draw && W.FICHE_BOARD.drawOpen) {
      const g = GS();
      const go = () => loadNow(() => { if (!t.r.cur && g && g.fleetDo) g.fleetDo.load(t.r.slot); W.FICHE_BOARD.drawOpen(t.r.slot); });
      // the draw needs the plane on the stand (the fiche is the stand's own picture - it cannot be drawn off it): the
      // plane already there loads nothing; another one asks over unsaved work (guarded, the Load's own question)
      if (t.r.cur) return go();
      return guarded(t, 'Draw', go, 'Drawing “' + t.name + '”’s fiche puts it on the stand: that');
    }
  }
  function setTab(t) {
    if (TABS.indexOf(t) < 0) return;
    tab = ui.tab = t; ask = null; menu = null; keep();
    if (t !== 'mine') askLists();
    render();
    try { el.querySelector('.flGridW').scrollTop = 0; } catch (e) {}
  }

  // ---- the doors -------------------------------------------------------------------------------------------------
  function hold(on) { try { if (W.FLYDIY_UI_HOLD) W.FLYDIY_UI_HOLD(!!on); } catch (e) {} }
  function open(opts) {
    if (!GS()) return false;
    if (!el) build();
    mode = opts && opts.design ? 'new' : null;
    const t = mode ? 'all' : opts && TABS.indexOf(opts.tab) >= 0 ? opts.tab : ui.tab;
    tab = t; if (!mode) ui.tab = t; ask = null; menu = null; sheet = false; busy = false; modelFresh = false;
    el.hidden = false;
    document.documentElement.classList.add('flOpen');
    LOG.opened++;
    hold(true);
    askLists(); askFiches();
    render();
    return true;
  }
  function close() {
    if (!el || el.hidden) return;
    el.hidden = true; ask = null; menu = null; sheet = false;
    document.documentElement.classList.remove('flOpen');
    hold(false);
  }
  const isOpen = () => !!(el && !el.hidden);
  // garage.js: a save, a delete, an import, a sale - the hangar is read again
  function refresh() { modelFresh = false; if (isOpen()) render(); }

  W.FLEET_SCREEN = { open, close, isOpen, refresh, LOG,
    _state: () => ({ mode, tab, sel: Object.assign({}, sel), ask: ask && { k: ask.k, text: ask.text }, menu, ui: JSON.parse(JSON.stringify(ui)), busy }),
    _tiles: () => sorted(shown()).map(t => ({ k: t.k, kind: t.kind, name: t.name, reg: t.reg, state: t.state || null, cls: t.cls || null, fiche: t.fiche || null, draw: t.draw || null })),
    // GATE FLEET's hands (tools/_fleet_check.js): a press on a tile's button (or on the tile: a = null), a filter, the tab, the search,
    // the sort - through the same handlers the clicks reach
    _act: (k, a, pic) => onGrid({ target: { closest: s => (s === 'button' ? (a ? { dataset: { a }, disabled: false } : null) : s === '[data-k]' ? { dataset: { k } } : s === '.flPic' ? (pic ? {} : null) : null) } }),
    _facet: f => onFacet({ target: { closest: () => ({ dataset: { f } }) } }),
    _design: () => design(),
    _tab: t => setTab(t), _query: q => { ui[tab].q = q; render(); }, _sort: s => { ui[tab].sort = s; keep(); render(); },
    _html: () => (el ? el.querySelector('.flGrid').innerHTML : ''), _peek: () => (el ? el.querySelector('.flPeek').innerHTML : '') };
})();
