#!/usr/bin/env node
// GATE FLEET - the full-screen Fleet (src/viewer/fleet_screen.js; the user 13 Nov: "load aircraft" full screen, a tile per
// aeroplane with its picture, Load and Fiche, ordered and filtered, the phone too).
//
// THE WIRING (source): the build carries the file beside new_plane.js; the page's render loop holds while it is open
// (app.js) and the fiche never draws under it (fiche_board.js standFree); garage.js keeps no popup (#gFleet) and hands
// the hangar over as data (GARAGE_SPEC.fleet / fleetDo); the screen asks no browser question (confirm / alert / prompt).
// THE FLOW (a DOM stub, garage and fiche doors stubbed - what the screen does with them):
//   - open holds the render, opens on Your hangar, reads the hangar once; closing releases the hold
//   - the tiles: the stand's plane says so (no Load), an aeroplane away is greyed, a broken one says it
//   - Load on an aeroplane away ASKS on the tile ("Fly from there?"); nothing loads before Yes; Yes loads it once behind
//     the spinner, then the screen closes and the hold is released
//   - Sell / Delete / Buy in ask on the tile; a refusal shows its reason on the tile; a done verb re-reads the hangar
//   - Fiche opens FICHE_BOARD with the plane's own key (a save's name; a list row's picture key or list:N); no fiche, the
//     button is disabled
//   - the filters and the search narrow the tiles and are remembered; All planes groups the list's classes in order,
//     the candidates last; a list tile loads through openListed, a candidate through openCandidate - nothing before Load
//   - Escape closes
//   node tools/_fleet_check.js [--selftest]   (--selftest: the flow on broken copies of the screen must go red)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const SELF = process.argv.includes('--selftest');
const strip = t => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/[^\n]*/g, '$1');

// ---- the wiring ---------------------------------------------------------------------------------------------------
function sourceRows(S) {
  const bad = [];
  const need = (k, re, what) => { if (!re.test(S[k])) bad.push(k + ': ' + what); };
  need('build', /'new_plane\.js', 'fleet_screen\.js',/, 'the build carries fleet_screen.js beside new_plane.js');
  need('app', /window\.FLEET_SCREEN && window\.FLEET_SCREEN\.isOpen\(\)\)\) \{/, 'the render loop holds while the Fleet is open');
  need('fiche', /W\.FLEET_SCREEN && W\.FLEET_SCREEN\.isOpen && W\.FLEET_SCREEN\.isOpen\(\)\) return false/, 'the fiche never draws under the Fleet');
  need('garage', /fleet: fleetModel, fleetDo: fleetVerbs,/, 'GARAGE_SPEC hands the hangar over (fleet, fleetDo)');
  need('garage', /\$\('gLoad'\)\.addEventListener\('click', \(\) => openFleet\('mine'\)\)/, 'LOAD opens the Fleet on Your hangar');
  if (/gFleet|gfRow|renderFleet/.test(strip(S.garage))) bad.push('garage: the old popup (#gFleet) is back');
  if (/\b(confirm|alert|prompt)\s*\(/.test(strip(S.fleet))) bad.push('fleet: a browser pop-up (confirm / alert / prompt) - the tile asks');
  need('css', /#flWrap \{ position:fixed; inset:0; z-index:62;/, 'the screen is full-screen, the chooser\'s layer');
  need('css', /html\.phone #flWrap \.flGrid \{ grid-template-columns:repeat\(2, minmax\(0,1fr\)\)/, 'the phone shows two tiles across');
  // (T2's NEW screen hides the tabs by the hidden attribute; .flSeg's display:flex beat it - REGROUP's 24 Dec still showed them)
  need('css', /\.flSeg\[hidden\] \{ display:none; \}/, 'a hidden tab row is not drawn (the NEW screen: no tabs)');
  // (REGROUP 24 Dec, A0: the bug pill floats bottom left over the phone list - the list keeps room under its last row; the pill itself stays where the user drags it)
  need('css', /html\.phone #flWrap \.flGrid \{ padding-bottom:calc\(56px \+ env\(safe-area-inset-bottom, 0px\)\); \}/, 'the phone list keeps room under its last row for the bug pill');
  need('css', /@media \(max-width:700px\) \{[^@]*#flWrap \.flGrid \{ padding-bottom:calc\(56px/, 'a narrow window too');
  return bad;
}

// ---- a DOM stub: enough for the screen's own calls (it draws by innerHTML; the gate reads that text) --------------
function makeDom() {
  const mkClass = () => { const s = new Set(); return { _s: s, add: c => s.add(c), remove: c => s.delete(c), contains: c => s.has(c), toggle: (c, on) => { if (on === undefined) on = !s.has(c); if (on) s.add(c); else s.delete(c); return on; } }; };
  const mk = tag => {
    const e = { tag, hidden: false, id: '', innerHTML: '', textContent: '', value: '', dataset: {}, classList: mkClass(), _q: {}, _qa: {}, on: {}, attrs: {},
      setAttribute(k, v) { this.attrs[k] = v; }, addEventListener(k, f) { (this.on[k] = this.on[k] || []).push(f); },
      querySelector(sel) { return this._q[sel] || (this._q[sel] = mk('q:' + sel)); },
      querySelectorAll(sel) {
        if (sel === '.flSeg button') return this._qa[sel] || (this._qa[sel] = ['mine', 'all', 'veh'].map(t => { const b = mk('button'); b.dataset.tab = t; return b; }));
        return [];
      } };
    return e;
  };
  const doc = { documentElement: { classList: mkClass() }, body: { children: [], appendChild(c) { this.children.push(c); return c; } }, createElement: mk };
  return doc;
}

async function flow(fleetSrc, opt) {
  // (REGROUP, 24 Dec: the candidate pool is the developer's page's - opt.dev false runs the player's page: Real and Fantasy only)
  const DEV = !(opt && opt.dev === false);
  const bad = [], t = (ok, what) => { if (!ok) bad.push(what); };
  const doc = makeDom(), store = new Map(), winOn = {};
  let extra = [], unsavedNow = false;
  const calls = { drawOpen: [], hold: [], fleet: 0, load: [], sell: [], del: [], home: [], buy: [], listed: [], cand: [], show: [], veh: [] };
  let sellAnswer = { ok: false, why: 'not today: the market is shut' };
  const MODEL = () => ({ stand: 'Cub', storage: true, bring: [{ slot: 'Sandy', name: 'Sandy', price: 5000, text: '5 000 $', thumb: 'mine:Sandy' }],
    rows: [
      { slot: 'Cub', name: 'Cub', reg: 'F-BCUB', cur: true, meta: 'on the stand', place: { text: 'in HOME', kind: 'in', aero: 'HOME', wear: 0 }, away: false, broken: false, cert: 'certified', flights: 3, hours: 1.2, flown: '2026-11-10', sale: null, home: false, thumb: 'mine:Cub', liveries: 0 },
      { slot: 'Jodel', name: 'Jodel', reg: 'F-PJDL', cur: false, meta: 'tested', place: { text: 'out at w3', kind: 'out', aero: 'w3', wear: 0 }, away: true, broken: false, cert: 'changed', flights: 1, hours: 0.4, flown: '2026-11-12', sale: { value: 30000, text: '30 000 $', why: '', cap: false, ok: true }, home: true, thumb: 'mine:Jodel', liveries: 3 },
      { slot: 'Twin', name: 'Twin', reg: 'F-FORE', cur: false, meta: '', place: null, away: false, broken: true, cert: 'grounded', flights: 0, hours: 0, flown: '', sale: null, home: false, thumb: 'mine:Twin', liveries: 0 },
      { slot: 'Roadster', name: 'Roadster', reg: '28', cur: false, meta: '', place: null, away: false, broken: false, cert: 'none', flights: 0, hours: 0, flown: '2026-11-13', sale: null, home: false, thumb: 'mine:Roadster', liveries: 0, kind: 'car' },
    ] });
  const LISTS = [{ n: 6, list: 'original', cls: 'fantasy', name: 'Twin busher floats 4b', reg: 'F-FORE', file: 'builds/candidates/Twin_busher_floats_4b.json', thumb: 'cand:Twin_busher_floats_4b.json' },
                 { n: 1, list: 'reproduction', cls: 'real', refToAdd: true, name: 'Piper Cub', reg: 'F-BCUB', file: 'builds/cub.json', thumb: 'design:cub' },
                 { n: 7, list: 'story', cls: 'fantasy', name: 'Rufus', reg: 'N47RF', file: 'builds/rufus.json' },
                 { n: 52, list: 'wip', name: 'Floats draft', reg: 'F-HCSF', file: 'builds/floats.json', rides: 'claude/cessna-final' }];
  const CANDS = [{ file: 'c.json', name: 'Cand C', note: 'a note', tip: 't' }];
  const FICHES = { 'design:cub': { name: 'Piper Cub', data: { seats: 2, gear: 'taildragger', dims: { span: 10.7 }, specs: { engine: 'Continental A-65', empty: 354.8, TORun: 157, Vmax: 39.404, rangeKm: 374.5, cost: 44446 }, price: 51100 } }, 'list:7': { name: 'Rufus', data: {} } };
  const W = {
    localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
    matchMedia: () => ({ matches: false }),
    addEventListener: (k, f) => { (winOn[k] = winOn[k] || []).push(f); },
    FLYDIY_UI_HOLD: on => calls.hold.push(on),
    PLANE_THUMB: { get: k => (k === 'design:cub' || k === 'mine:Cub' ? 'media/thumbs/' + k.replace(':', '_') + '.webp' : null), hero: k => (k === 'design:cub' ? 'media/heroes/design_cub.webp' : null) },
    PLANE_FICHE: { names: () => Promise.resolve(['Cub']) },
    FICHE_BOARD: { show: k => calls.show.push(k), drawOpen: k => calls.drawOpen.push(k) },
    GARAGE_SPEC: {
      fleet: () => { calls.fleet++; const m = MODEL(); m.rows = m.rows.concat(extra); return m; }, unsaved: () => unsavedNow,
      fleetDo: { load: n => calls.load.push(n), sell: n => { calls.sell.push(n); return sellAnswer; }, del: n => { calls.del.push(n); return { ok: true }; },
                 home: n => calls.home.push(n), buyIn: n => { calls.buy.push(n); return { ok: true }; }, candidate: c => calls.cand.push(c.file) },
      planeLists: () => Promise.resolve(LISTS), candidates: () => Promise.resolve(CANDS), isDev: () => DEV,
      openListed: p => calls.listed.push(p.n), openCandidate: c => calls.cand.push(c.file), openVehicle: v => calls.veh.push(v.file),
    },
  };
  const ctx = { window: W, document: doc, console, setTimeout, clearTimeout, Promise, JSON, Math, String, Set, Map, Object, Array,
    fetch: u => Promise.resolve({ ok: true, json: () => Promise.resolve(/fiches\/index\.json$/.test(u) ? { fiches: FICHES }
      : /vehicles\.json$/.test(u) ? { vehicles: [{ name: 'Boat-tail roadster (car)', file: 'builds/candidates/roadster_2026-11.json', thumb: 'cand:roadster_2026-11.json', kind: 'car' }] } : {}) }) };
  vm.createContext(ctx);
  vm.runInContext(fleetSrc, ctx, { filename: 'fleet_screen.js' });
  const F = W.FLEET_SCREEN;
  if (!F) return ['fleet: window.FLEET_SCREEN not published'];
  const tick = () => new Promise(r => setTimeout(r, 0));
  const settle = async () => { for (let i = 0; i < 100 && F._state().busy; i++) await new Promise(r => setTimeout(r, 5)); await tick(); };
  const names = () => F._tiles().map(x => x.name).join(',');
  // ---- THE PLAYER'S PAGE (REGROUP, the user 24 Dec: "reclassify them into Real ... and Fantasy ... We'll drop the WIP series and
  // all the other"): All planes in two groups, Real then Fantasy; no candidates, no other heading
  if (!DEV) {
    F.open({ tab: 'all' }); await tick(); await tick();
    const HP = F._html();
    t(!/Cand C/.test(names()) && names().indexOf('Piper Cub') === 0, "the player's All planes: no candidate, the Real one first: " + names());
    t(HP.indexOf('>Real<') >= 0 && HP.indexOf('>Real<') < HP.indexOf('>Fantasy<'), "the player's headings: Real, then Fantasy");
    t(!/>(Reproductions|Story|Originals|Work in progress|Boat lab)<|Candidates: built here/.test(HP), "the player's page: no other group (no Story, Originals, Work in progress, Boat lab or Candidates)");
    // (A0 25 Dec) the developer's "reference to add" stays on the developer's page: the player's peek names the class alone
    F._act('list:1', null); await tick();
    t(/Real · #1/.test(F._peek()) && !/reference to add/.test(F._peek()), "the player's peek: the class without the developer's note: " + ((F._peek().match(/<dt>Class<\/dt><dd>[^<]*/) || [''])[0]));
    return bad;
  }
  const tile = (k) => { const h = F._html(), i = h.indexOf('data-k="' + k + '"'); if (i < 0) return ''; const s = h.lastIndexOf('<div class="flTile', i), j = h.indexOf('<div class="flTile', i); return h.slice(s, j < 0 ? h.length : j); };

  // ---- open: Your hangar ----
  t(F.open() === true && F.isOpen() && calls.hold[calls.hold.length - 1] === true, 'open: full screen, the render loop held');
  await tick(); await tick();
  t(F._state().tab === 'mine' && calls.fleet === 1, 'open: Your hangar first, the hangar read once (' + calls.fleet + ')');
  t(names() === 'Jodel,Cub,Twin,Roadster,Sandy', 'Your hangar sorted by last flown, the cars after the planes, the bought-in shelf last: ' + names());
  t(/Drive<\/button>/.test(tile('mine:Roadster')) && !/Drive/.test(tile('mine:Jodel')), "a saved car's Load says Drive");
  F._facet('kind:car');
  t(!/Roadster/.test(names()) && /Jodel/.test(names()), 'the Kind filter puts the cars apart');
  F._facet('kind:car');
  t(/On the stand<\/button>/.test(tile('mine:Cub')) && /data-a="load" disabled/.test(tile('mine:Cub')), "the stand's plane says so and offers no Load");
  t(/flAway/.test(tile('mine:Jodel')) && /out at w3/.test(tile('mine:Jodel')) && /Changed since cert/.test(tile('mine:Jodel')), 'an aeroplane away: greyed, its place and its certificate on the tile');
  t(/3 liveries/.test(tile('mine:Jodel')), 'a plane with several liveries says how many (LIVERY MANAGER)');
  t(/flBroken/.test(tile('mine:Twin')) && /Broken, grounded/.test(tile('mine:Twin')), 'a broken aeroplane says it');
  t(/data-a="fiche"[^>]*disabled/.test(tile('mine:Jodel')) && !/data-a="fiche"[^>]*disabled/.test(tile('mine:Cub')), 'Fiche: live on a plane with one, disabled without');
  t(/media\/thumbs\/mine_Cub\.webp/.test(tile('mine:Cub')) && /flGlyph/.test(tile('mine:Twin')), 'the picture when there is one, the glyph when not');
  // fly from there?
  F._act('mine:Jodel', 'load');
  t(F._state().ask && /Fly from there\?/.test(F._state().ask.text) && !calls.load.length, 'Load on an aeroplane away asks on the tile ("Fly from there?"), nothing loads yet');
  t(/flAsk/.test(tile('mine:Jodel')) && /Fly from there<\/button>/.test(tile('mine:Jodel')), 'the question is drawn on the tile, Cancel or Yes');
  F._act('mine:Jodel', 'no');
  t(!F._state().ask && !calls.load.length, 'Cancel: nothing loaded');
  F._act('mine:Jodel', 'load'); F._act('mine:Jodel', 'yes');
  t(F._state().busy && !calls.load.length, 'Yes: the spinner first (painted before the load)');
  await settle();
  t(calls.load.join() === 'Jodel' && !F.isOpen() && calls.hold[calls.hold.length - 1] === false, 'then the load, once; the screen closed, the hold released');
  // Sell (refused), Delete, Buy in, Bring home
  F.open({ tab: 'mine' }); await tick();
  const reads = calls.fleet;
  F._act('mine:Jodel', 'more');
  t(/Sell · 30 000 \$/.test(tile('mine:Jodel')) && /data-a="home"/.test(tile('mine:Jodel')) && /data-a="del"/.test(tile('mine:Jodel')), 'the ⋯ menu: Bring home, Sell at its price, Delete');
  F._act('mine:Jodel', 'sell');
  t(F._state().ask && /Sell “Jodel” on the used market for 30 000 \$/.test(F._state().ask.text) && !calls.sell.length, 'Sell asks on the tile first');
  F._act('mine:Jodel', 'yes');
  t(calls.sell.join() === 'Jodel' && F._state().ask && /market is shut/.test(F._state().ask.text), 'a refused sale shows its reason on the tile');
  F._act('mine:Jodel', 'no');
  sellAnswer = { ok: true, value: 30000 };
  F._act('mine:Cub', 'del'); t(F._state().ask && /Delete the saved build “Cub”/.test(F._state().ask.text) && !calls.del.length, 'Delete asks first');
  F._act('mine:Cub', 'yes');
  t(calls.del.join() === 'Cub' && calls.fleet > reads, 'Delete: done, the hangar read again');
  F._act('bring:Sandy', 'buy'); F._act('bring:Sandy', 'yes');
  t(calls.buy.join() === 'Sandy', 'Buy in: asked, then bought');
  F._act('mine:Jodel', 'home');
  t(calls.home.join() === 'Jodel', 'Bring home');
  F._act('mine:Cub', 'fiche');
  await tick();
  t(calls.show.join() === 'Cub', "Fiche opens FICHE_BOARD with the save's name");
  // the filters and the search
  F._facet('grounded');
  t(!/Twin/.test(names()) && /"off":\["grounded"\]/.test(store.get('flydiy.fleet.ui') || ''), 'a certificate filter hides the grounded plane and is remembered');
  F._facet('grounded');
  F._query('jod');
  t(names() === 'Jodel', 'the search narrows to the name: ' + names());
  F._query('');
  // ---- All planes ----
  F._tab('all'); await tick(); await tick();
  // RE-PINNED (REGROUP, the user 24 Dec): the groups are the row's cls - Real, Fantasy - then the developer's candidates and a row
  // riding a branch (was: Reproductions, Story, Originals, Work in progress, the candidates last)
  t(names() === 'Piper Cub,Twin busher floats 4b,Rufus,Cand C,Floats draft', "All planes by group: Real, Fantasy, the developer's candidates, a row riding a branch: " + names());
  const H = F._html();
  t(H.indexOf('>Real<') >= 0 && H.indexOf('>Real<') < H.indexOf('>Fantasy<') && H.indexOf('>Fantasy<') < H.indexOf('Candidates: built here, not yet certified') && H.indexOf('Candidates: built here, not yet certified') < H.indexOf('>Waiting on a branch<'), 'the group headings, in order');
  t(/#1</.test(tile('list:1')) && /F-BCUB/.test(tile('list:1')) && /media\/thumbs\/design_cub\.webp/.test(tile('list:1')), 'a list tile: its number, its registration, its picture');
  t(!calls.listed.length && !calls.cand.length, 'nothing loaded before Load');
  // (the shape row that stood here, 55 Spitfire, was deleted - the user 24 Dec: "delete 55, 32 and 37, and keep 52"); a row
  // whose file rides an unlanded branch (WS-498, the dev's list: 52) is greyed, its branch named, no Load
  t(/flBlocked/.test(tile('list:52')) && /Waits on branch claude\/cessna-final: its file has not landed/.test(tile('list:52')) && /data-a="load" disabled/.test(tile('list:52')), 'a row riding a branch: greyed, its branch on the tile, no Load');
  t(!/shape only/.test(F._html()), 'no shape row greyed any more (the last one deleted)');
  F._act('list:52', 'load'); await settle();
  t(!calls.listed.length && F.isOpen(), 'a blocked row loads nothing');
  F._act('list:1', 'fiche'); F._act('list:7', 'fiche');
  t(calls.show.slice(-2).join() === 'design:cub,list:7', "Fiche opens FICHE_BOARD with the list's key (the picture key, else list:N): " + calls.show.slice(-2).join());
  t(/data-a="fiche"[^>]*disabled/.test(tile('cand:c.json')), 'no baked fiche: the button is disabled');
  F._act('list:1', null);
  t(/Continental A-65/.test(F._peek()) && /media\/heroes\/design_cub\.webp/.test(F._peek()) && /157 m/.test(F._peek()), "the peek: the hero and the numbers of the plane's fiche");
  t(/Real \(reference to add\) · #1/.test(F._peek()), 'the peek names the class, and "reference to add" on a Real row without its reference (REGROUP)');
  // REGROUP (the user 24 Dec through A0: "Add the price of the plane, its max speed and range in the details"): the fiche's figures
  t(/<dt>Price<\/dt><dd>51 100<\/dd>/.test(F._peek()) && /<dt>Max speed<\/dt><dd>142 km\/h<\/dd>/.test(F._peek()) && /<dt>Range<\/dt><dd>375 km<\/dd>/.test(F._peek()),
    "the peek: the fiche's price, top speed (km/h) and range (km): " + (F._peek().match(/<dt>(Price|Max speed|Range)<\/dt><dd>[^<]*/g) || []).join(' | '));
  F._act('list:7', null);
  t(/<dt>Price<\/dt><dd>not priced yet<\/dd>/.test(F._peek()) && /<dt>Max speed<\/dt><dd>not flown yet<\/dd>/.test(F._peek()) && /<dt>Range<\/dt><dd>not flown yet<\/dd>/.test(F._peek()),
    'a fiche without the figures: "not flown yet" / "not priced yet", no number made up');
  // FIGURES-1 (25 Dec): figures made, but none the core can give (the LS4: a sailplane) - said as such, not "not flown yet"
  { const keep = FICHES['list:7'].data; FICHES['list:7'].data = { specs: { engine: 'none (sailplane)', Vmax: null, rangeKm: null, cost: 39318 }, price: 45200 };
    F._act('list:1', null); F._act('list:7', null);
    t(/<dt>Max speed<\/dt><dd>none \(a glider\)<\/dd>/.test(F._peek()) && /<dt>Range<\/dt><dd>none \(a glider\)<\/dd>/.test(F._peek()) && /<dt>Price<\/dt><dd>45 200<\/dd>/.test(F._peek()),
      'a sailplane\'s fiche: top speed and range "none (a glider)", its price shown: ' + (F._peek().match(/<dt>(Price|Max speed|Range)<\/dt><dd>[^<]*/g) || []).join(' | '));
    FICHES['list:7'].data = keep; }
  F._act('list:1', null);
  F._facet('cand');
  t(!/Cand C/.test(names()), 'the class filter hides the candidates');
  F._facet('cand');
  F._act('list:6', 'load'); await settle();
  t(calls.listed.join() === '6' && !F.isOpen(), 'a list tile loads through openListed, once, and the screen closes');
  F.open({ tab: 'all' }); await tick();
  F._act('cand:c.json', 'load'); await settle();
  t(calls.cand.join() === 'c.json', 'a candidate loads through openCandidate');
  // ---- Vehicles ----
  F.open({ tab: 'veh' }); await tick(); await tick();
  t(names() === 'Boat-tail roadster (car)' && /Drive<\/button>/.test(tile('veh:builds/candidates/roadster_2026-11.json')), 'the Vehicles tab lists vehicles.json, Drive on the tile');
  F._tab('all'); await tick();
  t(!/roadster/i.test(names()), 'no car in All planes');
  F._tab('veh');
  const nListed = calls.listed.length;
  F._act('veh:builds/candidates/roadster_2026-11.json', 'load'); await settle();
  t(calls.listed.length === nListed && calls.veh.join() === 'builds/candidates/roadster_2026-11.json', 'a vehicle loads through the garage (openVehicle)');
  // ---- WS-550: a certified plane with no fiche on this device: a live Fiche that loads it and draws; over unsaved work it asks
  extra = [{ slot: 'Pipit', name: 'Pipit', reg: 'F-PIPT', cur: false, meta: '', place: { text: 'in HOME', kind: 'in', aero: 'HOME', wear: 0 }, away: false, broken: false, cert: 'certified', flights: 0, hours: 0, flown: '', sale: null, home: false, thumb: 'mine:Pipit', liveries: 0 }];
  F.open({ tab: 'mine' }); await tick(); await tick();
  t(!/data-a="fiche"[^>]*disabled/.test(tile('mine:Pipit')) && /data-a="fiche"[^>]*disabled[^>]*No airworthiness certificate/.test(tile('mine:Roadster')) && /data-a="fiche"[^>]*disabled[^>]*Changed since its certificate/.test(tile('mine:Jodel'))
    && /data-a="fiche"[^>]*disabled[^>]*Broken, grounded/.test(tile('mine:Twin')), 'WS-550 Fiche: live on a certified plane with no fiche here; greyed with its reason without a certificate, changed since it, or grounded');
  unsavedNow = false; const nl0 = calls.load.length;
  F._act('mine:Pipit', 'fiche'); await settle();
  t(calls.load.slice(nl0).join() === 'Pipit' && calls.drawOpen.join() === 'Pipit' && !F.isOpen(), 'WS-550 its Fiche loads it (once) and opens the drawing board, the screen closed');
  F.open({ tab: 'mine' }); await tick(); await tick();
  unsavedNow = true; const nl1 = calls.load.length;
  F._act('mine:Pipit', 'fiche'); await tick();
  t(F._state().ask && /replaces the changes to “Cub” since its last save/.test(F._state().ask.text) && /Draw now<\/button>/.test(tile('mine:Pipit')) && calls.load.length === nl1 && calls.drawOpen.length === 1, 'WS-550 over unsaved work on the stand it asks first; nothing loaded, nothing drawn');
  F._act('mine:Pipit', 'no');
  t(!F._state().ask && calls.load.length === nl1 && calls.drawOpen.length === 1, 'WS-550 Cancel: nothing loaded, nothing drawn');
  F._act('mine:Pipit', 'fiche'); F._act('mine:Pipit', 'yes'); await settle();
  t(calls.load.slice(nl1).join() === 'Pipit' && calls.drawOpen.length === 2, 'WS-550 Draw now: loaded and drawn');
  // ...and THE LOAD ITSELF (A0, 23 Dec: "losing a build silently is a bug"): the same question, Cancel / Load now
  F.open({ tab: 'mine' }); await tick(); await tick();
  unsavedNow = true; const nl2 = calls.load.length;
  F._act('mine:Pipit', 'load'); await tick();
  t(F._state().ask && /^Loading “Pipit” replaces the changes to “Cub” since its last save/.test(F._state().ask.text) && /Load now<\/button>/.test(tile('mine:Pipit')) && calls.load.length === nl2, 'NO BUILD LOST: Load over unsaved work asks first, nothing loaded');
  F._act('mine:Pipit', 'no');
  t(!F._state().ask && calls.load.length === nl2, 'NO BUILD LOST: Cancel loads nothing');
  F._act('mine:Pipit', 'load'); F._act('mine:Pipit', 'yes'); await settle();
  t(calls.load.slice(nl2).join() === 'Pipit', 'NO BUILD LOST: Load now loads it, once');
  F.open({ tab: 'all' }); await tick(); await tick();
  const nli = calls.listed.length; F._act('list:6', 'load'); await tick();
  t(F._state().ask && /^Loading “Twin busher floats 4b” replaces/.test(F._state().ask.text) && calls.listed.length === nli, 'NO BUILD LOST: a list row asks the same');
  F._act('list:6', 'no');
  F.open({ tab: 'mine' }); await tick(); await tick();
  F._act('mine:Jodel', 'load'); await tick();
  t(F._state().ask && /Fly from there\? That replaces the changes to “Cub”/.test(F._state().ask.text), 'NO BUILD LOST: the away question says it too, one question');
  F._act('mine:Jodel', 'no');
  unsavedNow = false; const nl3 = calls.load.length;
  F._act('mine:Pipit', 'load'); await settle();
  t(calls.load.slice(nl3).join() === 'Pipit' && !F._state().ask, 'NO BUILD LOST: nothing unsaved, no question - Load loads at once');
  extra = []; unsavedNow = false;
  // ---- THE NEW SCREEN (the user 24 Dec 2026: "on the new screen, we need to directly show the available planes, rather than a
  // button 'choose existing'"): open({ design: true }) = NEW AEROPLANE, no tabs, the design door first, the default list drawn
  {
    const wrap = () => doc.body.children.find(c => c.id === 'flWrap');
    const tabBefore = F._state().ui.tab;
    let designed = null; W.NEW_PLANE = { open: o => { designed = o; return true; } };
    t(F.open({ design: true }) === true && F.isOpen(), 'the NEW screen opens');
    await tick(); await tick();
    const HN = F._html(), iD = HN.indexOf('data-design="1"');
    t(F._state().mode === 'new' && F._state().tab === 'all' && F._state().ui.tab === tabBefore, 'the NEW screen: the default list (tab all), the remembered tab untouched');
    t(wrap().querySelector('.flTitle').textContent === 'NEW AEROPLANE' && wrap().querySelector('.flSeg').hidden === true, 'the NEW screen: titled NEW AEROPLANE, no tabs');
    t(iD >= 0 && iD < HN.indexOf('data-k="list:1"') && /Design a new aeroplane/.test(HN) && /data-a="design"/.test(HN), 'its first tile is the design door, the list after it');
    t(names() === 'Piper Cub,Twin busher floats 4b,Rufus,Cand C,Floats draft' && /media\/thumbs\/design_cub\.webp/.test(tile('list:1')) && /data-a="load"/.test(tile('list:1')) && /data-a="fiche"/.test(tile('list:1')),
      'the whole default list drawn on it directly: pictures, Load and Fiche - no button to a list');
    const nl = calls.listed.length; F._act('list:1', 'load'); await settle();
    t(calls.listed.slice(nl).join() === '1' && !F.isOpen(), 'a Load on the NEW screen loads that plane (openListed), the screen closes');
    F.open({ design: true }); await tick();
    const nb = calls.listed.length + calls.load.length; F._design();
    t(designed && designed.design === true && !F.isOpen() && calls.listed.length + calls.load.length === nb, 'the design door: the screen closes, NEW_PLANE opens at its choices ({ design: true }), nothing loaded');
    F.open({ tab: 'all' }); await tick();
    t(F._state().mode === null && wrap().querySelector('.flTitle').textContent === 'FLEET' && wrap().querySelector('.flSeg').hidden === false && F._html().indexOf('data-design') < 0,
      'the Fleet itself (LOAD): FLEET, its tabs, no design door');
    F.close(); delete W.NEW_PLANE;
  }
  // Escape
  F.open(); await tick();
  for (const f of winOn.keydown || []) f({ key: 'Escape', stopPropagation() {}, preventDefault() {} });
  t(!F.isOpen() && calls.hold[calls.hold.length - 1] === false, 'Escape closes, the hold released');
  return bad;
}

(async () => {
  const S = { fleet: read('src/viewer/fleet_screen.js'), garage: read('src/viewer/garage.js'), app: read('src/viewer/app.js'), fiche: read('src/viewer/fiche_board.js'),
    css: read('src/viewer/editor.css'), build: read('tools/build.js') };
  const bad = sourceRows(S).concat(await flow(S.fleet)).concat(await flow(S.fleet, { dev: false }));
  for (const b of bad) console.log('  FAIL ' + b);
  if (SELF) {
    const red = async (what, src, fn) => { const r = src ? await flow(src) : fn(); console.log('  selftest ' + what + ': ' + (r.length ? 'red (ok)' : 'GREEN')); if (!r.length) bad.push('selftest inert: ' + what); };
    await red('the render not held', S.fleet.replace('    hold(true);\n', '\n'));
    await red('a load over unsaved work without asking', S.fleet.replace('    if (!standUnsaved()) return go();\n', '    return go();\n'));
    await red('WS-550 a certified plane without a fiche greyed', S.fleet.replace("r.cert === 'certified' && !r.away ? r.slot : null", "false ? r.slot : null"));
    await red('Load away without asking', S.fleet.replace('if (t.r.away) return askOn(', 'if (false) return askOn('));
    await red('Sell without asking', S.fleet.replace("else if (a === 'sell') askOn(t,", "else if (a === 'sell') (() => result(t, GS().fleetDo.sell(t.r.slot)))(t,"));
    await red('no spinner before the load', S.fleet.replace('    if (typeof requestAnimationFrame === \'function\') requestAnimationFrame(() => requestAnimationFrame(go)); else go();', '    fn(); busy = false; sp.hidden = true; close();'));
    await red('the candidates first', S.fleet.replace("['fantasy', 'Fantasy'],\n    ['cand', 'Candidates'],", "['fantasy', 'Fantasy'],\n    ['cand0', 'Candidates'],"));
    await red('the figures computed in the page', S.fleet.replace("s2.Vmax != null ? Math.round(s2.Vmax * 3.6) + ' km/h' : nf", "Math.round((s2.Vmax || 30) * 3.6) + ' km/h'"));
    await red('a sailplane read as "not flown yet"', S.fleet.replace("const none = k => (k in s2", "const none = k => (false && k in s2"));
    // (REGROUP: the player's page)
    const pr = async (what, src) => { const r = await flow(src, { dev: false }); console.log('  selftest ' + what + ': ' + (r.length ? 'red (ok)' : 'GREEN')); if (!r.length) bad.push('selftest inert: ' + what); };
    await pr('"reference to add" on the player\'s page', S.fleet.replace("t.p.refToAdd && devPage() ?", "t.p.refToAdd ?"));
    await pr('the candidates back on the player\'s page', S.fleet.replace('if (g.candidates && g.isDev && g.isDev()) g.candidates()', 'if (g.candidates) g.candidates()'));
    await pr('a tile grouped by its list again (the old classes)', S.fleet.replace("cls: groupOf(p),", "cls: p.list,").replace("const CLASSES = [['real', 'Real'], ['fantasy', 'Fantasy'],", "const CLASSES = [['reproduction', 'Reproductions'], ['story', 'Story'], ['original', 'Originals'], ['real', 'Real'], ['fantasy', 'Fantasy'],"));
    await red('a confirm() back', null, () => sourceRows(Object.assign({}, S, { fleet: S.fleet + '\nconfirm("x");' })));
    await red('the old popup back', null, () => sourceRows(Object.assign({}, S, { garage: S.garage + "\nconst gFleet = 1;" })));
  }
  console.log('GATE FLEET: ' + (bad.length ? 'FAIL (' + bad.length + ')' : 'PASS'));
  process.exit(bad.length ? 1 : 0);
})();
