// _map_smoke.js - THE MAP SCREEN'S ROWS IN GATE UISMOKE / UISMOKE-PHONE (G2253 MAP-MENU; G2328 MAP-SIMPLE, the screen
// rebuilt to the approved mock, GAME-2026-10-06.md §R.2). Called by test_ui_smoke.js with the built artifact's text; throws
// on the first broken rule, returns the lines it proved.
//   THE SANDBOX STAYS TODAY'S GAME: the page's loader block, run in a vm, shows NO MAP entry without ?map=1 (nor with
//     ?map=10, nor in the sandbox mode) and one with ?map=1 or FLYDIY_MODE 'career'; the entry appends nothing until it
//     is pressed, then the pack and the screen, in that order (BOOT: nothing loaded before opening). The artifact
//     carries the two as LAZY names only - no static tag, no inlined body.
//   THE SCREEN'S ROWS (MAP-SIMPLE): map_menu.js's pure core over the fixture, the real record and the baked projection -
//     NO RIGHT PANEL and no Fleet / Pilots / Market on it; one row per contract (the TYPE's colour, the title, the pay,
//     the mark); the customers a filter whose rows sum to All, never a colour; the paragraph (who + what + pay, the
//     runways condensed, the ✗'s reason) and ONE button, Track (accept + track, a second tap untracks); ✓ / ✗ ONLY on
//     the surface-vs-gear no-no's against the fleet (a build: none; payload, seats, runs never judged); the place filter
//     (a place's rows are exactly the contracts involving it); the map's levels of detail (badges always, the hotspots
//     from the second zoom step, their rings and counts closer, the runways at true scale with the designators their
//     names carry); NO AUTO-ZOOM (opening a row never touches the view); the gear rule equal to 25_airfield.js's.
//   THE SWITCH (G2440 MAP-MERGE): Contracts · Fleet · Pilots · Market at the top of the same list, the contracts list
//     exactly the above; Fleet / Pilots / Market drawn the contracts' way (a row: an icon, the title, ONE number; ONE
//     paragraph when opened, at most two buttons; no right panel, no card wall); the paragraphs state what a player
//     decides on (price, seats, payload, gear, range); G2280 PROCURE's market (the makers' models, the used listings
//     where they stand, the drawing board; Buy in the career, Take free in the sandbox) and G2290 PILOTS' roster (Hire /
//     Flies next / Fire, live only in the career); each list's markers on the map in the badge style, sized to the zoom,
//     a tap filtering the list to its place; the place filter across the lists; no auto-zoom from a row or a marker.
//   THE INFRASTRUCTURE (G2435, MAP-INFRA): infraOf over the projection's `infra` by zoom band - the main roads, the
//     settlements and the tramway from the fit, every road from the middle zoom, the houses and site footprints closer;
//     the roads' simplification band by zoom; the labels (village, town, mill, cannery, tram) from the middle zoom, clear
//     of the badges, the town and the cannery named once; NOTHING of it takes a pointer (no tap target in its markup,
//     pointer-events none on its layer and labels); a pan moves its group, only a zoom step redraws it.
//   ONE LOOK (G2445, MAP-STYLE, §R.3): the garage's - the screen reads the `--ed-*` tokens declared ONCE in editor.css's
//     workshop block (`:is(#wsUI, #edView, #mapScreen)`), restates none and keeps no `--mm-*` palette; IBM Plex Sans upright
//     everywhere in map_menu.js (no serif face, no italic, no IM Fell / Georgia; every `font:` and `font-family` Plex);
//     the verbs, the selects, the switch and the zoom on the garage's control rules (.verb.pri / .verb, the rows' select,
//     the segmented control, the plate). What stays the map's (the TYPE colours, the edge, the badges' icons, INK) is
//     not CSS palette.
//   GROUPED, ORDERED, FILTERED (G2710, MAP-GROUP; the user, 11 Oct): MAP-SIMPLE's customer select folded into the
//     grouping by contractor and its filter (the contractor sections sum to All); every group-by x sort x filter view
//     (each filter at each value and every pair of them, with and without the place filter, on the fixture and the real
//     record) deterministic and independent of the record's order; the sections in the legend's / CONTRACT_PROVIDERS'
//     order; shown + hidden = the unfiltered count; each filter's "n hidden" the rows it hides alone, on its caption; the
//     order monotone inside a section, ties by id; the tracked row first in its section and never hidden ("outside the
//     filters" when a filter would); ✓ / ✗ unchanged; NIGHT-OPS' night jobs tagged and the window filter theirs; the
//     map's rings and badges following the filtered list; no auto-zoom from the new controls; the per-viewer memory
//     (grouping, order, folds, the panel) behind try / catch and never the filters.
//   THE PAINTING'S EDGE (G2730, MAP-EDGE; the user, 12 Oct): one canvas in the stage (the painting's transform; baked once
//     per painting in a worker from the same functions - byte for byte - never in place()); the ring is the band's mean
//     with the img's look; the fade's outer colour = the page's art.edge exactly; the seam continuous, the fade without
//     steps, the painting untouched inside the rim; no pointer.
//   NOHOVER (MOBILE-GARAGE R17/R18): no title=, no mouseenter / mouseover / pointerover, no :hover in map_menu.js or the
//     entry. R1: every interactive class >= 48 px. R20: the map touch-action none, the list / sheet pan-y, the handle
//     none. --phone: the bottom sheet's rules.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');

module.exports = function mapSmoke(html, phone) {
  const lines = [];
  const need = (c, what) => { if (!c) throw new Error('MAP: ' + what); };
  const say = s => lines.push(s);
  const menuSrc = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'map_menu.js'), 'utf8');
  const packSrc = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'map_pack.js'), 'utf8');

  // ---- the artifact: lazy names only --------------------------------------------------------------------------------
  const lazySrc = /var SRC = (\{[^\n]*?\}), got = \{\}/.exec(html);
  need(lazySrc, 'the page has no lazy loader table');
  const SRC = JSON.parse(lazySrc[1]);
  need(/^src\/viewer\/map_menu\.js\?v=/.test(SRC.map_menu || '') && /^src\/viewer\/map_pack\.js\?v=/.test(SRC.map_pack || ''), 'map_menu / map_pack are not lazy names of the page');
  need(!/<script[^>]*src="src\/viewer\/map_(menu|pack)\.js/.test(html), 'the page carries a static <script> for the map screen');
  need(!html.includes('THE MAP SCREEN (G2252') && !html.includes('window.MAP_PACK ='), 'the map screen or its pack is inlined in the page');
  say('the map screen and its pack are lazy names only (no static tag, nothing inlined)');

  // ---- the loader block in a vm: the entry's rule, and nothing loaded before the press ---------------------------------
  const blocks = [...html.matchAll(/<script(?: type="text\/x-flydiy")?>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  const loader = blocks.find(b => b.includes('FLYDIY_MAP_ENTRY'));
  need(loader, 'no loader block carries FLYDIY_MAP_ENTRY');
  const run = (search, mode) => {
    const els = {}, appended = [];
    const mk = tag => { const e = { tag, style: {}, attrs: {}, setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'src') this.src = v; }, getAttribute(k) { return this.attrs[k]; } }; return e; };
    const body = { appendChild(e) { if (e.tag === 'script') { appended.push(e.attrs['data-lazy']); setImmediate(() => e.onload && e.onload()); } else if (e.id) els[e.id] = e; return e; } };
    const box = { location: { search }, FLYDIY_MODE: mode, console, Promise, setImmediate,
      localStorage: { getItem: () => null }, addEventListener() {},
      document: { body, head: body, readyState: 'complete', createElement: mk, getElementById: id => els[id] || null, addEventListener() {} } };
    box.window = box; vm.createContext(box); vm.runInContext(loader, box, { filename: 'lazy_loader' });
    return { box, els, appended };
  };
  for (const [q, mode, want] of [['', 'sandbox', false], ['?map=10', 'sandbox', false], ['?scenery=1', 'sandbox', false], ['?map=1', 'sandbox', true], ['', 'career', true], ['?audio=0&map=1', undefined, true]]) {
    const r = run(q, mode), b = r.els.mapEntry;
    need(!!b === want, (want ? 'no MAP entry' : 'a MAP entry') + ' with search "' + q + '" in mode ' + mode);
    need(!r.appended.some(n => /^map_/.test(n || '')), 'the map screen was fetched before the entry was pressed (' + q + ')');
    if (b) {
      need(!b.title && !b.attrs.title, 'the MAP entry carries a title= (NOHOVER)');
      const mh = /min-height:(\d+)px/.exec(b.style.cssText || ''), mw = /min-width:(\d+)px/.exec(b.style.cssText || '');
      need(mh && +mh[1] >= 48 && mw && +mw[1] >= 48, 'the MAP entry is under 48 px');
      b.onclick();
      need(r.appended.join() === 'map_pack,map_menu', 'pressing the entry appended ' + r.appended.join() + ', not the pack then the screen');
    }
  }
  say('the MAP entry: none in the sandbox (no flag, ?map=10, ?scenery=1); one with ?map=1 or in the career mode; nothing of the screen fetched before the press, then the pack and the screen');

  // ---- the core over the fixture and the projection -------------------------------------------------------------------
  const C = require('./flight_core.js');
  const NN = C.GAME_NAMES, NF = NN.fields;   // (G3240 NAMES) the names the map shows are the table's
  const MM = require(path.join(ROOT, 'src', 'viewer', 'map_menu.js'));
  const pack = JSON.parse(/window\.MAP_PACK = (\{[\s\S]*\});\s*$/.exec(packSrc)[1]);
  const fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const escH = t => String(t).replace(/&/g, '&amp;').replace(/'/g, '&#39;').replace(/"/g, '&quot;');
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'fixtures', 'contracts_sample.json'), 'utf8'));
  const M = MM.mapAdapt(raw, pack, null);
  need(M.providers.map(p => p.id).join() === 'trust,minedock,resort,survey,clients', 'the five providers (§R G-PROV: the mine and the dock merged): ' + M.providers.map(p => p.id).join());
  need(M.contracts.length === raw.contracts.length && M.contracts.length >= 10, 'the adapter dropped contracts');
  for (const c of M.contracts) for (const st of c.stages) for (const u of st.subs) for (const id of [u.from, u.to].filter(Boolean))
    need(M.aeros[id], c.id + ' names an aerodrome the projection lacks: ' + id);
  // NO RIGHT PANEL, NO ASSET TABS: the list is the whole interface
  need(!/mmRight|cardHTML|tabsHTML|data-tab=|mmLayers/.test(menuSrc) && !MM.cardHTML && !MM.tabsHTML, 'the screen still carries a right panel, the provider tabs or the layer buttons');
  // (G2440) the switch at the top of the same list: Contracts · Fleet · Pilots · Market; the contracts list carries none of them
  const sw = MM.headHTML(M, {});
  need((sw.match(/data-act="list"/g) || []).length === 4 && ['contracts', 'fleet', 'pilots', 'market'].every(l => sw.includes('data-list="' + l + '"')) && /class="mmSwB on" data-act="list" data-list="contracts"/.test(sw),
    'the switch: Contracts · Fleet · Pilots · Market, the contracts first');
  need(!/Fleet|Pilots|Market|data-list=/.test(MM.listHTML(M, {})) && !/mmTypes|mmOrd|mmSort|mmFltB/.test(MM.headHTML(M, { list: 'fleet' })), 'the contracts list carries the other lists, or the other lists the contracts\' legend / grouping / order / filters');
  // (G2710 MAP-GROUP) the customers: MAP-SIMPLE's select folded into the grouping by contractor (and its filter) - the
  // contractor sections sum to All
  const st = { at: null, open: null, phone };
  const all = MM.rowsOf(M, st).length, per = MM.contractView(M, { group: 'prov' }).groups.map(g => g.rows.length);
  need(all === M.contracts.length && per.length === M.providers.length && per.reduce((a, b) => a + b, 0) === all && per.every(n => n >= 1), 'the contractor sections: All ' + all + ', per contractor ' + per.join('/'));
  const head = MM.headHTML(M, st);
  need(!/mmCust|<label class="mmFilter">Customer/.test(head + MM.listHTML(M, st)) && /<div class="mmOrd">/.test(head) && (head.match(/data-act="group"/g) || []).length === 2 && /<select class="mmSort mmSel"/.test(head) && /data-act="flt"/.test(head), 'the head: the customer select still there, or no grouping (Type · Contractor) / order / filters button');
  // one row per contract: the type's dot, the title, the pay, the mark; the colours are the TYPES', never a customer's
  const L = MM.listHTML(M, st);
  need((L.match(/class="mmRow"/g) || []).length === all && (L.match(/data-act="row" [^>]*><i class="mmDot"/g) || []).length === all && (L.match(/class="mmPay"/g) || []).length === all, 'the All list does not draw one row (dot, title, pay, mark) per contract');
  const typeCols = MM.TYPES.map(t => t[2]), provCols = raw.providers.map(p => p.colour);
  need((L.match(/background:(#[0-9a-f]{6})/gi) || []).every(m => typeCols.includes(m.slice(11))) && !provCols.some(c => L.includes(c)), 'a row is coloured by its customer, not its type');
  const types = {}; for (const c of M.contracts) types[MM.typeOf(c)] = (types[MM.typeOf(c)] || 0) + 1;
  need(MM.typeOf(M.contracts.find(c => c.id === 'clients.b.fast4')) === 'build' && MM.typeOf(M.contracts.find(c => c.id === 'resort.j.guests')) === 'pax' &&
       MM.typeOf(M.contracts.find(c => c.id === 'survey.j.count')) === 'survey' && MM.typeOf(M.contracts.find(c => c.id === 'minedock.j.parts')) === 'cargo', 'the contract types (build / passengers / survey / cargo)');
  say('the list is the whole interface (no right panel, no provider tabs; the switch Contracts · Fleet · Pilots · Market on top): ' + all + ' rows (type dot, title, pay, mark), the customers the contractor sections (' + per.join(' + ') + ' = ' + all + '), coloured by type ' + JSON.stringify(types));
  // the paragraph and its one button
  const para = (MX, c) => MM.paraHTML(MX, c);
  const checkPara = (MX, c, tag) => {
    const h = para(MX, c), P = MM.payOf(MX, c);
    need(h.includes(escH(MX.prov[c.provider].name)) && h.includes(escH(c.brief)) && h.includes('Pays ' + fmt(P.total) + '.'), tag + c.id + ': the paragraph lacks who, what or the pay');
    for (const u of MM.subsAll(c)) for (const id of [u.from, u.to].filter(Boolean)) {
      const a = MX.aeros[id], over = u.do === 'survey' && id === u.to;
      need(h.includes(escH(a.name)) && (over || h.includes(escH(MM.stripWord(a)))), tag + c.id + ': the runways line lacks ' + id + (over ? '' : ' or its strip (' + MM.stripWord(a) + ')'));
    }
    need((h.match(/<button /g) || []).length === 1 && /data-act="track"/.test(h) && !/Accept|disabled/.test(h), tag + c.id + ': not ONE button, Track');
    need(!/payload|certified|seats|take-off|<ul|<table/i.test(h), tag + c.id + ': the paragraph carries a per-plane table or a judgement past the hard no-no\'s');
    const K = MM.markOf(MX, c);
    need(['✓', '✗', ''].includes(K.mark) && (K.mark === '✗') === /class="mmWhy"/.test(h) && (c.kind !== 'build' || K.mark === ''), tag + c.id + ': the mark (' + K.mark + ') or its reason');
    return h;
  };
  for (const c of M.contracts) checkPara(M, c, '');
  const ph = para(M, M.contracts.find(c => c.id === 'minedock.j.parts'));
  need(ph.includes(NF.mn_strip + ' 250 × 18 m gravel, 347 m up → ' + NF.SEA + ' 1 500 m water lane · 14 km'), 'the runways condensed: ' + (/class="mmRw">([^<]*)/.exec(ph) || [])[1]);
  say('every paragraph (' + M.contracts.length + '): who + what + the pay, the runways condensed ("' + (/class="mmRw">([^<]*)/.exec(ph) || [])[1] + '"), the ✗\'s reason, ONE button (Track); no per-plane table');
  // ✓ / ✗ ONLY on the surface-vs-gear no-no's, against the fleet (wheels: Cub, Jodel, Voyager; floats: the C172)
  const mk = (MX, id) => MM.markOf(MX, MX.contracts.find(c => c.id === id));
  need(mk(M, 'minedock.j.parts').mark === '✗' && /water and land/.test(mk(M, 'minedock.j.parts').why) && mk(M, 'resort.j.guests').mark === '✓' && mk(M, 'trust.j.mail').mark === '✗' &&
       mk(M, 'clients.b.fast4').mark === '' && mk(M, 'resort.b.electric').mark === '', 'the marks on the fixture: parts ✗ (no plane both water and land), guests ✓, mail ✗, the builds none');
  const Mh = MM.mapAdapt(JSON.parse(JSON.stringify(raw)), pack, null); for (const f of Mh.fleet) if (f.cert) Object.assign(f.cert, { payloadKg: 0, seats: 1, toRunM: 9999, ldgRunM: 9999 });
  need(M.contracts.every(c => mk(Mh, c.id).mark === mk(M, c.id).mark), 'a mark moved with the payload, the seats or the runs (only the surface against the gear may judge)');
  const Ma = MM.mapAdapt(JSON.parse(JSON.stringify(raw)), pack, null); Ma.fleet[0].cert.gear = 'amphibian';
  need(mk(Ma, 'minedock.j.parts').mark === '✓' && mk(Ma, 'trust.j.mail').mark === '✓', 'an amphibian in the fleet does not clear the water and land jobs');
  const Mw = MM.mapAdapt(JSON.parse(JSON.stringify(raw)), pack, null); for (const f of Mw.fleet) if (f.cert) f.cert.gear = 'wheels';
  need(mk(Mw, 'trust.j.mail').mark === '✗' && /land on water/.test(mk(Mw, 'trust.j.mail').why) && mk(Mw, 'resort.j.guests').mark === '✓', 'a wheels-only fleet: the water job ✗ "cannot land on water"');
  const Mf = MM.mapAdapt(JSON.parse(JSON.stringify(raw)), pack, null); for (const f of Mf.fleet) if (f.cert) f.cert.gear = 'floats';
  need(mk(Mf, 'resort.j.guests').mark === '✗' && /floats/.test(mk(Mf, 'resort.j.guests').why), 'a floats-only fleet: the land job ✗ (floats only)');
  say('✓ / ✗ only on surface vs gear against the fleet: parts ✗ "' + mk(M, 'minedock.j.parts').why + '"; payload / seats / runs never move a mark; an amphibian clears them; wheels-only ✗ water, floats-only ✗ land; builds unmarked');
  // the place filter: a place's rows are exactly the contracts involving it
  for (const p of M.places) {
    const got = MM.rowsOf(M, { at: p.id }).map(c => c.id).sort(), want = M.contracts.filter(c => MM.subsAll(c).some(u => p.aeros.includes(u.from) || p.aeros.includes(u.to))).map(c => c.id).sort();
    need(got.join() === want.join(), 'the place filter at ' + p.id + ': ' + got.join() + ' vs ' + want.join());
    const A = MM.atHTML(M, { at: p.id });
    need(A.includes('At ' + escH(p.name)) && /data-act="atx"/.test(A), 'the "At ' + p.name + ' ✕" row');
  }
  need(!MM.atHTML(M, st) && /No contract involves/.test(MM.listHTML({ ...M, contracts: [] }, { at: 'nv_strip' })), 'the filter row without a place, or the empty place');
  need(M.places.map(p => p.name).join() === ['Jolene AFB', NF.w3, NF.SEA, NF.mk_sea, NF.mn_strip, NF.nv_strip, NF.tw_ski, NF.w5, NF.w6, NF.w7, NF.w4, NF.w8, 'Cabin Strip', NF.cb_sea, NF.mt_strip, NF.w9, NF.w10, NF.w11, NF.w12, NF.w13, NF.w14, NF.w15, NF.w16, NF.w17, NF.w18, NF.w19, NF.w20, NF.w21, NF.w22, NF.w23, NF.w24].join() &&
       M.places.map(p => p.kind).join() === 'airfield,strip,seaplane,seaplane,mine,clearing,altiport,strip,strip,strip,altiport,strip,strip,seaplane,altiport,strip,seaplane,altiport,strip,strip,airfield,strip,altiport,strip,strip,seaplane,airfield,strip,seaplane,strip,strip',   // (A0 16 Dec, hotfix 200: the user's AFB (41) save, map rev 40: + w24 Deer's Bar, and w11 Cabin Lake Meadow a strip -> an altiport)   // (REDS 13 Dec: + w20 Pacific Airfield, w21 its gravel, w22 Long Lake, w23 Glider Field - AFB39, 2709fe13f, hotfix 168, the user's Jolene AFB (39) save; that commit re-pinned four gates and missed this one; + w9 Cove Land airfield -> strip: the same save made it 1 565.8 m of gravel (base df0d6c5e9 526.8 m concrete, the user's aa351659f gravel), and the map calls a place with no concrete or asphalt runway a strip)   // (+ w16-w19: the user's AFB (30) export, merged on (24))   // (SCENERY-SHIP-23: + the user's AFB (23) strips w9-w14, the map's own kinds; + w15, the AFB (24) export)   // (OBSERVATORY-SITE, L40d: + Ardent Altiport, mt_strip)   // (CABIN-LAKE: + Cabin Lake)   // + the user's strips 10-12 (w5-w7, SCENERY-SHIP rev27); strip 9 (w4, an altiport) + strip 13 (w8) appended (G3020 rev28); the Cabin Strip (w1, G3097)
       'the places and their kinds: ' + M.places.map(p => p.name + ' (' + p.kind + ')').join(', '));
  say('the place filter: ' + M.places.length + ' places (' + M.places.map(p => p.name + ' ' + MM.rowsOf(M, { at: p.id }).length).join(', ') + '), each listing exactly the contracts involving it, under "At <place> ✕"');
  // Track: accept and track are one gesture, a second tap untracks
  const M2 = MM.mapAdapt(JSON.parse(JSON.stringify(raw)), pack, null);
  MM.act(M2, 'resort.j.guests');
  need(M2.career.tracked === 'resort.j.guests' && M2.career.accepted.includes('resort.j.guests'), 'Track did not accept and track in one gesture');
  MM.act(M2, 'resort.j.guests');
  need(M2.career.tracked === null && M2.career.accepted.includes('resort.j.guests'), 'a second Track did not untrack');
  need(/★/.test(MM.listHTML(M, st).split('data-id="minedock.reopen"')[2].split('</button>')[0]), 'the tracked row lacks its ★');
  say('Track: one gesture accepts and tracks, a second tap untracks; the tracked row starred');
  // THE MAP's levels of detail, over the projection (fit 0.3 of a 900 px tall view)
  const Mo = MM.mapAdapt(JSON.parse(JSON.stringify(raw)), pack, null); Mo.career.tracked = null;   // nothing tracked: the names keyed on the zoom alone
  const fit = 0.3, ov = (k, st2, at) => { const s = fit * k, c = at || { x: 2000, z: -8000 }; return MM.overlayOf(Mo, st2 || st, pack, { s, fit, tx: 800 - ((c.x - pack.x0) / pack.mpp) * s, ty: 450 - ((c.z - pack.z0) / pack.mpp) * s }); };
  const o1 = ov(1), o2 = ov(1.5), o3 = ov(3), o8 = ov(8, st, { x: 140, z: 60 });
  need(o1.n.badges === M.places.length && o1.n.hot === 0 && o1.n.pois === 0 && o1.n.names === 0, 'at the fit: a badge per place and nothing else named (' + JSON.stringify(o1.n) + ')');
  need(o2.n.hot === pack.hotspots.length && o2.n.rings === 0 && o2.n.counts === 0 && o2.n.names === M.places.length, 'the second zoom step: every hotspot and the names, no rings or counts yet (' + JSON.stringify(o2.n) + ')');
  need(o3.n.rings > 0 && o3.n.counts === pack.hotspots.length && o3.n.pois === pack.pois.length - pack.infra.labels.filter(l => l.poi).length && o3.n.labels > 0 && o3.n.facts === M.places.length, 'closer: the hotspots\' rings and counts, the places of interest (the town and the cannery by their labels, G2435), the runway facts (' + JSON.stringify(o3.n) + ')');
  need(o2.bs > o1.bs && o3.bs > o2.bs, 'the badges are not sized to the zoom (' + o1.bs + ' / ' + o2.bs + ' / ' + o3.bs + ' px)');
  need((o3.html.match(/class="mmHot sea"/g) || []).length === pack.hotspots.filter(h => h.kind === 'sea').length && pack.hotspots.some(h => h.kind === 'sea'), 'the sea hotspots are not blue');
  // close up at Jolene AFB: both runways at true scale with the designators their names carry
  const HOMEp = M.places.find(p => p.id === 'HOME');
  for (const id of HOMEp.aeros) {
    // (AFB-0220: a parallel strip's name carries its side - 'Jolene AFB 02R/20L' - as map_menu baseName reads it; the digits are
    //  its heading's all the same)
    const a = M.aeros[id], d = MM.designators(a).slice().sort().join('/'), mN = /(\d{2})[LRC]?\/(\d{2})[LRC]?$/.exec(a.name), named = mN ? [mN[1], mN[2]].sort().join('/') : '(none in "' + a.name + '")';
    need(d === named, a.id + '\'s designators ' + d + ' are not its name\'s ' + named);
    const g = (new RegExp('<g class="mmRwy" data-place="HOME" data-rwy="' + id + '"[\\s\\S]*?</g>').exec(o8.svg) || [''])[0];
    // (AFB-0220: Jolene's rough lane is firm mud - a soft strip draws its two dashed edge lines, as map_menu does every gravel /
    //  grass strip; a paved one its centreline and threshold bars)
    const paved = a.surface.key === 'concrete' || a.surface.key === 'asphalt', nL = (g.match(/<line /g) || []).length, nE = (g.match(/stroke-dasharray="2 7"/g) || []).length;
    need(g && MM.designators(a).every(n => g.includes('>' + n + '</text>')) && (paved ? nL >= 9 : nE === 2), id + ' is not drawn close up with its designators and ' + (paved ? 'its centreline and threshold bars' : 'its two edge lines (' + a.surface.key + ')'));
  }
  for (const a of Object.values(M.aeros)) if (/\d{2}\/\d{2}$/.test(a.name)) need(MM.designators(a).slice().sort().join('/') === /(\d{2}\/\d{2})$/.exec(a.name)[1], a.id + ' designators');
  const wet = MM.overlayOf(M, st, pack, { s: 2.4, fit, tx: 800 - ((360 - pack.x0) / 12) * 2.4, ty: 450 - ((-3661 - pack.z0) / 12) * 2.4 });
  need(/data-rwy="SEA"[\s\S]*?<circle[\s\S]*?<\/g>/.test(wet.svg) && (/data-rwy="SEA"[\s\S]*?<\/g>/.exec(wet.svg)[0].match(/<circle /g) || []).length >= 8, 'the water lane is not buoyed');
  need(/data-rwy="w3"[\s\S]*?stroke-dasharray="2 7"/.test(MM.overlayOf(M, st, pack, { s: 2.4, fit, tx: 800 - ((-800 - pack.x0) / 12) * 2.4, ty: 450 - ((-2400 - pack.z0) / 12) * 2.4 }).svg), 'the gravel strip has no edge markers');
  // every place is a tap: the badge, the name and the runway carry its id
  need(M.places.every(p => o3.html.includes('class="mmPl') && o3.html.includes('data-place="' + p.id + '"')) && /<button type="button" class="mmNm" data-place=/.test(o3.html) && /<g class="mmRwy" data-place="HOME"/.test(o8.svg), 'a place (badge, name or runway) is not a tap target');
  // the open / tracked contract's places ringed in its type's colour, named even at the fit; its route drawn
  const lit = ov(1, { at: null, open: 'minedock.j.parts' });
  need(/data-place="mn_strip" [^>]*><i style="box-shadow:0 0 0 3px #d99a3c/.test(lit.html) && /data-place="SEA" [^>]*><i style="box-shadow:0 0 0 3px #d99a3c/.test(lit.html) && lit.n.routes >= 1 && lit.n.names >= 2, 'the open contract\'s places are not ringed in its type colour, named, and joined');
  say('the map: a badge per place at the fit (' + o1.bs + ' px), names + ' + o2.n.hot + ' hotspots from the second step (' + o2.bs + ' px), rings + counts + places + runway facts closer (' + o3.bs + ' px), close up every runway at true scale (Jolene AFB 13/31 and 02/20 with their designators; the lane buoyed, the gravel edge-marked); the open contract ringed in its type colour');
  // (G2435) THE INFRASTRUCTURE by zoom band, over the projection's infra
  const IF = pack.infra, inf = k => MM.infraOf(pack, { s: fit * k, fit });
  need(IF && IF.roads.length === 138 &&   // (A0 16 Dec, hotfix 200: the user's AFB (41) save, map rev 40: +r63..r70, the eight roads to Deer's Bar and the meadow, 130 -> 138)   // (REDS 15 Dec: the user's AFB (39) save, scenery_user_jolene_afb39.json (147d20cd1), cooked into the pack by 5ed8649b2 / 47158fe1d and landed in hotfix 168: -mk_r_airport -mk_r_walden -tw_p_ridge -tw_p_launch -tw_p_lookout (the save drops the summit paths: scenery_ship_afb39.json exceptWhy) +r57..r62 (Pacific's taxiways), 129 -> 130)   // (+ r56, the user's AFB (30) export, merged on (24))   // SCENERY-SHIP-23 (30 Nov): the user's AFB (23) save's r48 r49 r50 (120 -> 123), its AFB (24) export r51-r55 (-> 128); A0 12 Oct: the re-baked map carries the road graph (train 47) + the user's rev27 roads (was 76); rev 28 (G3020): -r_airport -r_strip +r39..r45; JOLENE-FOLD (AFB 19, 25 Oct): +r46 +r47; SKYLINE-RESORT (13 Nov): +tw_p_ridge +tw_p_launch +tw_p_lookout (the summit's footpaths)
    IF.zones.length >= 10 && IF.links.length === 1, 'the projection carries no infra (roads, zones, the tram)');
  const mainN = IF.roads.filter(r => r.main).length, nH = IF.houses.split(' ').length;
  const i1 = inf(1), i2 = inf(2), i3 = inf(3), i8 = inf(8);
  need(i1.n.zones === IF.zones.length && i1.n.roads === mainN && i1.n.main === mainN && i1.n.links === 1 && i1.n.stations === 2 && !i1.n.houses && !i1.n.sites && i1.n.band === 0,
    'at the fit: the settlements, the main roads only and the tramway (' + JSON.stringify(i1.n) + ')');
  need(i2.n.roads === IF.roads.length && i2.n.tracks > 0 && !i2.n.houses && !i2.n.sites && i2.n.band === 1, 'from the middle zoom: every road, no buildings yet (' + JSON.stringify(i2.n) + ')');
  need(i3.n.houses === nH && i3.n.sites === IF.sites.length, 'closer: every house and site footprint (' + JSON.stringify(i3.n) + ')');
  need(i8.n.band === 2 && i8.svg.length > i3.svg.length * 0.8, 'close up: the finest band');
  for (const [k, F] of [[1, i1], [2, i2], [3, i3], [8, i8]]) need(!/data-place|data-act|role=|onclick|tabindex|<a |pointer-events="(auto|all|visible)/.test(F.svg), 'the infrastructure at ' + k + 'x carries a tap target');
  need(/<polygon class="mmInfZ residential" [^>]*fill="url\(#mmHz-residential\)"/.test(i1.svg) && /stroke-dasharray/.test(i2.svg.split('class="mmInfR"')[1] || '') && /class="mmInfL"/.test(i1.svg), 'the settlements hatched, the tracks dashed, the cable drawn');
  const lo = k => ov(k, st, { x: -2500, z: -8300 });
  const l15 = lo(1.5), l2 = lo(2), l3 = lo(3);
  need(l15.n.labels === 0 && l2.n.labels + l2.n.held === IF.labels.length && l2.n.labels > 0 && l3.n.labels >= 3, 'the labels from the middle zoom (1.5x ' + l15.n.labels + ', 2x ' + l2.n.labels + ' + ' + l2.n.held + ' held, 3x ' + l3.n.labels + ')');
  need(new RegExp('class="mmLbl town"[^>]*>' + NN.town + '<').test(l3.html) && !new RegExp('class="mmPoi"[^>]*>(' + NN.town + '|the cannery)<').test(l3.html), 'the town and the cannery are not named once, by their labels');
  const boxOf = (h, cls, w, hh) => [...h.matchAll(new RegExp('class="' + cls + (/"$/.test(cls) ? '' : '[^"]*"') + '[^>]*style="left:([-\\d.]+)px;top:([-\\d.]+)px[^"]*"[^>]*>([^<]*)<', 'g'))].map(m => ({ x: +m[1], y: +m[2], t: m[3], w: w(m[3]), h: hh }));
  for (const L of [l2, l3]) {
    const lb = boxOf(L.html, 'mmLbl', t => t.length * 7, 14), bd = boxOf(L.html, 'mmPl(?: water)?"', () => L.bs, L.bs).concat(boxOf(L.html, 'mmPlane', () => 24, 20));
    need(!lb.some(a => bd.some(b => Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2)), 'a label sits on a place badge or a plane');
  }
  const cssI = /const CSS = `([\s\S]*?)`;/.exec(menuSrc)[1];
  need(/\.mmInfra\{[^}]*pointer-events:none/.test(cssI) && /\.mmInfra \*\{pointer-events:none\}/.test(cssI) && /\.mmLbl\{[^}]*pointer-events:none/.test(cssI), 'the infrastructure layer or its labels take a pointer');
  need(/class="mmInfra"[^']*aria-hidden="true"/.test(menuSrc) && /infKey/.test(menuSrc) && /\$\.inf\.setAttribute\('transform'/.test(menuSrc), 'the infrastructure is not one group a pan moves (aria-hidden, redrawn per zoom step)');
  say('the infrastructure: at the fit ' + i1.n.zones + ' settlements, ' + i1.n.roads + ' main roads, the tramway (' + i1.n.stations + ' stations); from 2x all ' + i2.n.roads + ' roads (' + i2.n.tracks + ' tracks dashed); from 3x ' + i3.n.houses + ' houses + ' + i3.n.sites + ' site footprints; the bands 0 / 1 / 2 by zoom; the labels from the middle zoom clear of the badges (the town and the cannery named once); nothing of it a tap target, pointer-events none');
  // NO AUTO-ZOOM: opening a row (and a place filter) never touches the view
  const rowLine = /if \(a === 'row'\)[^\n]*/.exec(menuSrc), atLine = /function filterAt\([^\n]*/.exec(menuSrc);
  need(rowLine && atLine && !/zoom|fit\(|V\.|focus|place\(\)/.test(rowLine[0].replace(/renderList\(\)/, '')) && !/zoom|fit\(|V\.|focus/.test(atLine[0]) && !/function focus/.test(menuSrc), 'opening a row or filtering a place moves the map (no auto-zoom)');
  // (G2440) nor a row of the other lists, the switch, or a list's marker
  const more = ['if \\(a === \'item\'\\)', 'if \\(a === \'list\'\\)', 'if \\(t\\.dataset\\.key\\)'].map(r => new RegExp(r + '[^\\n]*').exec(menuSrc));
  need(more.every(l => l && !/zoom|fit\(|V\.|focus|place\(\)/.test(l[0].replace(/render(List)?\(\)/, ''))), 'a row of the other lists, the switch or a marker moves the map (no auto-zoom)');
  say('no auto-zoom: opening a row (any list), the switch, a marker or a place filter leaves the view as it was');
  // the gear rule: equal to 25_airfield.js's on every strip of the record
  const rec = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'fixtures', 'island_jolene.json'), 'utf8'));
  for (const r of rec.layers.runways) {
    const a = { id: r.id, kind: +r.surface === 4 ? 'water' : 'strip', surface: r.surface, look: r.look };
    for (const g of ['wheels', 'floats', 'amphibian', 'skis']) need(MM.allows(g, M.aeros[r.id]).ok === C.stripAllows(g, a).ok, 'the gear rule differs from stripAllows: ' + g + ' at ' + r.id);
  }
  say('the gear rule equals 25_airfield.js stripAllows on the 8 strips x 4 gears');

  // ---- NOHOVER, R1, R20 on the new UI's source ------------------------------------------------------------------------------
  const entry = loader.slice(loader.indexOf('G2252'), loader.indexOf('mapEntry();'));
  for (const [what, src] of [['map_menu.js', menuSrc], ['the MAP entry', entry]]) {
    const bad = (src.match(/title=|\.title\s*=|mouseenter|mouseover|pointerover|:hover|onmouse/g) || []);
    need(!bad.length, what + ' carries hover-only information: ' + bad.join(', '));
  }
  const css = /const CSS = `([\s\S]*?)`;/.exec(menuSrc)[1];
  for (const cls of ['mmRow', 'mmTrack', 'mmAtX', 'mmClose', 'mmNm', 'mmSwB', 'mmAct', 'mmOptSel', 'mmSegB', 'mmSel', 'mmFltB', 'mmChip', 'mmClr', 'mmGrp']) {
    const r = new RegExp('#mapScreen \\.' + cls + '\\{[^}]*?(?:min-height|height):(\\d+)px').exec(css);
    need(r && +r[1] >= 48, '.' + cls + ' is under 48 px (R1)');
  }
  need(/\.mmPl\{[^}]*width:48px;height:48px/.test(css) && /\.mmLm\{[^}]*width:48px;height:48px/.test(css) && /\.mmCtl button\{[^}]*min-width:48px;min-height:48px/.test(css) && /\.mmHandle\{[^}]*height:48px/.test(css), 'the place badges / the lists\' markers / map controls / the handle are under 48 px (R1)');
  // ONE LOOK (G2445 MAP-STYLE): the garage's tokens, its controls, IBM Plex Sans upright
  {
    const edCss = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'editor.css'), 'utf8');
    const TOK = ['panel', 'board', 'plate', 'ink', 'dim', 'faint', 'acc', 'acc-ink', 'acc-soft', 'hair', 'border', 'btn-bg', 'btn-bd', 'track', 'off', 'warn', 'bad'];
    const blk = /:is\(#wsUI, #edView, #mapScreen(?:, #\w+)*\) \{([^}]*)\}/.exec(edCss);   // (G2690: + #hsStore, the storage panel)
    need(blk && TOK.every(t => new RegExp('--ed-' + t + ':').test(blk[1])), 'editor.css\'s workshop token block does not declare the --ed-* tokens on #mapScreen');
    const code = menuSrc.replace(/\/\*[\s\S]*?\*\//g, '');
    const old = code.match(/(?<!sans-)serif|italic|oblique|IM Fell|Georgia|Times New Roman/gi) || [];
    need(!old.length, 'map_menu.js still names a serif face or an italic: ' + [...new Set(old)].join(', '));
    need(!/--mm-/.test(css), 'map_menu.js\'s CSS keeps a --mm-* palette');
    need(!/--ed-[a-z-]+\s*:/.test(css), 'map_menu.js\'s CSS restates an --ed-* token (a second copy of the values)');
    const used = new Set((css.match(/var\(--ed-([a-z-]+)\)/g) || []).map(v => v.slice(9, -1)));
    const want = ['panel', 'board', 'plate', 'ink', 'dim', 'faint', 'acc', 'acc-ink', 'acc-soft', 'hair', 'border', 'btn-bg', 'btn-bd', 'track', 'bad'];
    need(want.every(t => used.has(t)), 'the screen does not read the garage\'s tokens: missing ' + want.filter(t => !used.has(t)).join(', '));
    const fonts = (css.match(/font(?:-family)?:[^;}]*/g) || []).filter(f => !/^font:inherit$/.test(f) && !/^font-family:inherit$/.test(f));
    need(fonts.every(f => /'IBM Plex Sans'/.test(f)), 'a font in the screen\'s CSS is not IBM Plex Sans: ' + fonts.filter(f => !/'IBM Plex Sans'/.test(f)).join(' | '));
    need((menuSrc.match(/font-family="[^"]*"/g) || []).every(f => /^font-family="IBM Plex Sans/.test(f)), 'an SVG label on the map is not IBM Plex Sans');
    need(/#mapScreen\{[^}]*font:400 14px\/1\.5 'IBM Plex Sans'[^}]*font-style:normal/.test(css) && /#mapScreen em,#mapScreen i,#mapScreen small\{font-style:normal\}/.test(css), 'the screen is not Plex upright at its root (em / i / small upright)');
    const rule = sel => (new RegExp(sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\{([^}]*)\\}').exec(css) || [])[1] || '';
    for (const sel of ['#mapScreen .mmTrack', '#mapScreen .mmAct']) need(/background:var\(--ed-acc\)/.test(rule(sel)) && /color:var\(--ed-acc-ink\)/.test(rule(sel)), sel + ' is not the garage\'s primary verb (.verb.pri: the accent)');
    for (const sel of ['#mapScreen .mmTrack.on', '#mapScreen .mmAct.sec', '#mapScreen .mmSel', '#mapScreen .mmOptSel', '#mapScreen .mmFltB', '#mapScreen .mmChip', '#mapScreen .mmClr', '#mapScreen .mmClose', '#mapScreen .mmAtX'])
      need(/background:var\(--ed-btn-bg\)/.test(rule(sel)) && /var\(--ed-btn-bd\)/.test(rule(sel)), sel + ' is not on --ed-btn-bg / --ed-btn-bd (the garage\'s .verb / row select)');
    need(/background:var\(--ed-track\)/.test(rule('#mapScreen .mmSw')) && /background:var\(--ed-acc\)/.test(rule('#mapScreen .mmSwB.on')) && /color:var\(--ed-faint\)/.test(rule('#mapScreen .mmSwB')), 'the switch is not the garage\'s segmented control');
    need(/background:var\(--ed-plate\)/.test(rule('#mapScreen .mmCtl button')) && /background:var\(--ed-plate\)/.test(rule('#mapScreen .mmScale')), 'the zoom / the scale bar are not the garage\'s plate');
    for (const sel of ['#mapScreen .mmLbl', '#mapScreen .mmPoi', '#mapScreen .mmHotN']) need(/text-shadow:[^;]*var\(--ed-/.test(rule(sel)), sel + ': the halo is not in the garage\'s inks');
    const px = sel => +((/font:\d+ ([\d.]+)px/.exec(rule(sel)) || [])[1] || 0), wt = sel => +((/font:(\d+) /.exec(rule(sel)) || [])[1] || 0);
    need(px('#mapScreen .mmLbl.town') > px('#mapScreen .mmLbl.village') && px('#mapScreen .mmLbl.village') > px('#mapScreen .mmLbl') && wt('#mapScreen .mmLbl.town') > wt('#mapScreen .mmLbl.village') && wt('#mapScreen .mmLbl.village') > wt('#mapScreen .mmLbl'), 'the labels\' hierarchy is not by size and weight (town > village > a works)');
    say('ONE LOOK: the screen reads editor.css\'s ' + TOK.length + ' --ed-* tokens (' + used.size + ' used, none restated, no --mm-* left); IBM Plex Sans upright everywhere (' + fonts.length + ' font rules, no serif face / italic / IM Fell / Georgia); the verbs .verb.pri / .verb, the selects the rows\', the switch the segmented control, the zoom and scale the plate; the labels by size and weight (town ' + wt('#mapScreen .mmLbl.town') + ' ' + px('#mapScreen .mmLbl.town') + ' px > village ' + px('#mapScreen .mmLbl.village') + ' > works ' + px('#mapScreen .mmLbl') + ')');
  }
  need(/\.mmMap\{[^}]*touch-action:none/.test(css) && /\.mmList\{[^}]*touch-action:pan-y/.test(css) && /\.mmHandle\{[^}]*touch-action:none/.test(css), 'R20: the map and the sheet share a gesture');
  need(/\.mmMap\{[^}]*user-select:none/.test(css) && /dragstart/.test(menuSrc) && /selectstart/.test(menuSrc) && /draggable="false"/.test(menuSrc), 'the map lets the picture drag or the text select');
  need(/mmPhone \.mmSide\{[^}]*position:absolute;left:0;right:0;bottom:0/.test(css) && /mmPhone \.mmSide\.open\{/.test(css), 'the phone: the list is not a bottom sheet');
  need(!/navigator\.userAgent|userAgentData|location\.hostname|pointer:\s*coarse|innerWidth\s*</.test(menuSrc), 'map_menu.js tests the device (only welcome.js and the profile table may)');
  need(/map_art|art\.img|pack\.art/.test(menuSrc) && pack.art && /jolene_art\.[0-9a-f]{8}\.jpg$/.test(pack.art.img), 'the screen does not show the user\'s AI map (pack.art)');
  say('NOHOVER: no title= / hover in the map screen or its entry; R1: every target >= 48 px; R20: the map (none) and the list / sheet (pan-y) apart; no image drag or text selection; ' + (phone ? 'the phone\'s bottom sheet; ' : '') + 'the picture is the user\'s AI map (' + pack.art.img + ')');

  // ---- G2320 (CAREER-WIRE): THE SAME ROWS ON THE REAL RECORD - a new career (careerNew: every provider's first arc + 3
  // jobs) through 75_career_wire.js careerMapRecord; the fleet still empty, so the marks judge the voucher's aeroplane ----
  need(/careerMapRecord\(careerNew\(/.test(menuSrc) && /FLYDIY_CAREER\.record\(\)/.test(menuSrc) && /mapsrc=fixture/.test(menuSrc), 'MAP_SOURCE is not the real record (FLYDIY_CAREER / a new career; ?mapsrc=fixture keeps the fixture)');
  const doc0 = C.careerNew({ id: 'dev', seed: 'dev' });
  const RR = C.careerMapRecord(doc0, null, {}), MR = MM.mapAdapt(RR, pack, null, C.CONTRACT_DESIGNS);
  need(MR.source === 'career' && MR.providers.map(p => p.id).join() === Object.keys(C.CONTRACT_PROVIDERS).join(), 'the real record: the five providers ' + MR.providers.map(p => p.id).join());
  need(MR.contracts.length === doc0.career.contracts.offered.length && MR.contracts.length === 5 * 4, 'the real record: a new career\'s 20 offers (' + MR.contracts.length + ')');
  const allR = MM.rowsOf(MR, st).length, perR = MM.contractView(MR, { group: 'prov' }).groups.map(g => g.rows.length);
  need(allR === MR.contracts.length && perR.reduce((a, b) => a + b, 0) === allR && perR.every(n => n === 4), 'the real customers: All ' + allR + ', per customer ' + perR.join('/'));
  need((MM.listHTML(MR, st).match(/class="mmRow"/g) || []).length === allR, 'the real All list does not draw every row');
  for (const c of MR.contracts) {
    const h = checkPara(MR, c, 'the real record: ');
    const want = C.contractPay(C.careerContract(doc0, c.id)).total;
    need(MM.payOf(MR, c).total === want && h.includes('Pays ' + fmt(want) + '.'), c.id + ': the paragraph\'s pay is not contractPay\'s (' + MM.payOf(MR, c).total + ' vs ' + want + ')');
    need(!/\[(ct|job|prov|crit)\./.test(h) && !/\{(from|to|load|at)\}/.test(h), c.id + ': an unresolved text key or slot in the paragraph');
  }
  need(MR.voucher && MR.voucher.gear === 'wheels', 'the new career\'s voucher aeroplane (the maker Cub, wheels) is not what the marks judge by');
  const wetR = MR.contracts.filter(c => MM.subsAll(c).some(u => [u.from, u.do === 'survey' ? null : u.to].some(id => id && MR.aeros[id] && MR.aeros[id].surface.cls === 'water')));
  need(wetR.length >= 2 && wetR.every(c => MM.markOf(MR, c).mark === '✗' && /cannot land on water/.test(MM.markOf(MR, c).why)) && MR.contracts.filter(c => !wetR.includes(c)).every(c => MM.markOf(MR, c).mark === '✓'),
    'the real marks: the water jobs ✗ for the voucher\'s Cub, every other ✓');
  const M0 = MM.mapAdapt(RR, pack, null, {});
  need(M0.contracts.every(c => MM.markOf(M0, c).mark === ''), 'with no fleet and nothing to judge by, a mark was still drawn');
  say('the real record (a new career, careerNew + careerMapRecord): ' + allR + ' rows (' + perR.join(' + ') + '), every paragraph contractPay\'s pay, both ends, no unresolved key, ONE Track; the voucher\'s Cub (wheels) marks ' + wetR.length + ' water jobs ✗, the rest ✓');
  // the real fleet: the career's own airframes (the voucher's maker Cub: CONTRACT_DESIGNS' certificate; one not read yet)
  const doc1 = JSON.parse(JSON.stringify(doc0));
  doc1.fleet = { Cub: { aero: 'HOME' }, Kit: { aero: 'w3' } };
  doc1.career.airframes = { Cub: { design: 'cub' } };
  const M1 = MM.mapAdapt(C.careerMapRecord(doc1, null, {}), pack, null, C.CONTRACT_DESIGNS);
  need(M1.fleet.length === 2 && MM.fleetGears(M1).length === 1 && MM.fleetGears(M1)[0].gear === 'wheels', 'the real fleet\'s gears (the Cub\'s certificate; the kit not read yet, so not judged)');
  const o1R = MM.overlayOf(M1, st, pack, { s: 0.3, fit: 0.3, tx: 0, ty: 0 });
  need(o1R.n.planes === 2, 'your planes are not on the map where they stand (' + o1R.n.planes + ')');
  // the held-out contract never reaches the map
  const doc2 = JSON.parse(JSON.stringify(doc0));
  for (const id of ['clients.01', 'clients.02', 'clients.03', 'clients.04']) doc2.career.contracts.done.push({ id, at: 0, pay: 0 });
  doc2.career.providers.clients.rep = 5;
  need(!C.careerMapRecord(doc2, null, {}).contracts.some(c => c.id === 'clients.05'), 'the aerobatic box (+6 g, past the certificate) reached the map');
  say('the real fleet: the Cub judged by its certificate\'s gear, a kit not read yet left out; both drawn where they stand; the aerobatic box held out');
  // ---- G2665 (NIGHT-OPS): THE JOB LINE'S TIME OF DAY - a night job's paragraph states its window, each runway lit or
  // unlit and the moon at the window's hour (75_ careerNightLine); an unlit strip at night is never a ✗ (the mark is
  // surface vs gear only: a water job at night is ✓ for a fleet on floats) ----
  {
    let nN = 0, nWet = 0, sample = '';
    for (let k = 0; k < 60 && (nN < 6 || !nWet); k++) {
      const dk = C.careerNew({ id: 'dev', seed: 'night' + k });
      const MN = MM.mapAdapt(C.careerMapRecord(dk, null, {}), pack, null, C.CONTRACT_DESIGNS);
      for (const c of MN.contracts.filter(x => x.night && x.night.night)) {
        nN++;
        const h = MM.paraHTML(MN, c), rec = C.careerContract(dk, c.id), L = C.careerNightLine(dk, rec);
        need(h.includes('class="mmRw mmNight"') && h.includes(L.line.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')), c.id + ': the paragraph does not carry the night line (' + L.line + ')');
        need(L.stops.every(x => L.line.includes(x.name + (x.lit ? ' lit' : ' unlit'))) && /(full|gibbous|half|crescent) moon, (up|down)|no moon|overcast/.test(L.line), c.id + ': the night line lacks lit / unlit or the moon: ' + L.line);
        sample = sample || L.line;
        if (L.stops.some(x => !x.lit)) {
          const dw = JSON.parse(JSON.stringify(dk)); dw.fleet = { Floats: { aero: 'SEA' } }; dw.career.airframes = { Floats: { design: 'c172f' } };
          const MW = MM.mapAdapt(C.careerMapRecord(dw, null, {}), pack, null, C.CONTRACT_DESIGNS), cw = MW.contracts.find(x => x.id === c.id);
          const allWet = MM.subsAll(cw).every(u => [u.from, u.do === 'survey' ? null : u.to].every(id => !id || (MW.aeros[id] && MW.aeros[id].surface.cls === 'water')));
          if (allWet) { nWet++; need(MM.markOf(MW, cw).mark === '✓', c.id + ': an unlit water lane at night made a ✗ (' + MM.markOf(MW, cw).why + ')'); }
        }
      }
    }
    need(nN >= 6, 'the night work: only ' + nN + ' night jobs on 60 new careers\' maps');
    say('the night line (G2665): ' + nN + ' night jobs on new careers\' maps, each paragraph states its window, every runway lit / unlit and the moon ("' + sample + '"); ' + nWet + ' unlit water jobs at night ✓ for a fleet on floats (never a ✗)');
  }

  // ---- G2710 (MAP-GROUP): THE LIST GROUPED, ORDERED, FILTERED (the user, 11 Oct: "grouped either by type of mission, or
  // contractor ... an ordered list with sections according to the ordering type, and filtering on the key parameters").
  // On the fixture (minedock.reopen tracked) and the real record (a new career, one job tracked): EVERY group-by x sort x
  // filter combination (each filter alone at each of its values, and every pair of them) - deterministic (twice, and on
  // the contracts in reverse order: the same sections, the same rows in the same order); the sections in their stable
  // order (the legend's types, CONTRACT_PROVIDERS' contractors); the shown rows + what the filters hide = the unfiltered
  // count (and with no filter the sections sum to it); every shown row passes every filter set, every hidden row fails
  // one; each filter's "n hidden" is the rows it hides alone, stated on its caption; the order monotone inside a
  // section, ties by id; THE TRACKED ROW NEVER VANISHES (first in its section, marked when outside the filters); the
  // ✓ / ✗ unchanged by any of it; the map's rings and badges follow the filtered list ----
  {
    const MG = MM.mapAdapt(JSON.parse(JSON.stringify(raw)), pack, null);
    const docT = JSON.parse(JSON.stringify(doc0)); docT.career.contracts.tracked = docT.career.contracts.offered[5];
    if (docT.career.contracts.accepted && !docT.career.contracts.accepted.includes(docT.career.contracts.tracked)) docT.career.contracts.accepted.push(docT.career.contracts.tracked);
    const MT = MM.mapAdapt(C.careerMapRecord(docT, null, {}), pack, null, C.CONTRACT_DESIGNS);
    need(MG.career.tracked === 'minedock.reopen' && MT.career.tracked && MT.contracts.some(c => c.id === MT.career.tracked), 'the MAP-GROUP models: a tracked contract on each (' + MG.career.tracked + ', ' + MT.career.tracked + ')');
    need(['GROUPS', 'SORTS', 'FILTERS', 'contractView', 'fltOf', 'FLT0', 'stopsOf', 'loadOf', 'surfOf', 'winOf', 'kmOfC', 'filtersHTML', 'sectionHTML'].every(n => MM[n]), 'the pure MAP-GROUP exports');
    need(MM.GROUPS.map(g => g[0]).join() === 'type,prov' && MM.SORTS.map(s => s[0]).join() === 'pay,km,stops,load' && MM.SORTS[0][2] === -1 &&
         MM.FILTERS.map(f => f[0]).join() === 'type,prov,fits,surf,stops,win,payMin,kmMax,kgMax', 'the controls: group Type / Contractor; sort Pay (high first) / Distance / Stops / Load; the nine filters');
    // the defaults: grouped by type, ordered by pay, nothing filtered
    const V0 = MM.contractView(MG, {});
    need(V0.by === 'type' && V0.sort === 'pay' && !V0.active && V0.hiddenAll === 0, 'the defaults: by type, by pay, no filter');
    // each filter at each of its values; then every pair (two different filters)
    const sing = MX => {
      const pays = MX.contracts.map(c => MM.payOf(MX, c).total).sort((a, b) => a - b), kms = MX.contracts.map(c => MM.kmOfC(MX, c)).sort((a, b) => a - b), kgs = MX.contracts.map(c => MM.loadOf(c).all).sort((a, b) => a - b);
      const mid = A => A[Math.floor(A.length / 2)];
      const out = [];
      for (const t of MM.TYPES) out.push({ type: [t[0]] });
      out.push({ type: ['cargo', 'pax'] });
      for (const p of MX.providers) out.push({ prov: [p.id] });
      out.push({ prov: MX.providers.slice(0, 2).map(p => p.id) });
      out.push({ fits: true });
      for (const v of ['land', 'water', 'both']) out.push({ surf: v });
      for (const v of ['1', '2+']) out.push({ stops: v });
      for (const v of ['day', 'night']) out.push({ win: v });
      out.push({ payMin: mid(pays) }, { kmMax: Math.round(mid(kms)) }, { kgMax: mid(kgs) }, { kgMax: 0 });
      return out;
    };
    const ids = V => V.groups.map(g => g.key + ':' + g.rows.map(c => c.id).join(',')).join('|');
    let combos = 0, pinnedN = 0;
    for (const [tag, MX] of [['the fixture', MG], ['the real record', MT]]) {
      const tr = MX.career.tracked, MR2 = Object.assign({}, MX, { contracts: MX.contracts.slice().reverse() });
      const S1 = sing(MX), sets = [{}].concat(S1);
      for (let i = 0; i < S1.length; i++) for (let j = i + 1; j < S1.length; j++) { const a = Object.keys(S1[i])[0], b = Object.keys(S1[j])[0]; if (a !== b) sets.push(Object.assign({}, S1[i], S1[j])); }
      const marks0 = MX.contracts.map(c => MM.markOf(MX, c).mark).join('');
      for (const by of ['type', 'prov']) for (const so of ['pay', 'km', 'stops', 'load']) for (const flt of sets) for (const at of [null, 'HOME']) {
        const sx = { group: by, sort: so, flt, at };
        const V = MM.contractView(MX, sx), V2 = MM.contractView(MX, sx), V3 = MM.contractView(MR2, sx), what = tag + ' ' + by + '/' + so + ' ' + JSON.stringify(flt) + (at ? ' at ' + at : '');
        combos++;
        need(ids(V) === ids(V2) && ids(V) === ids(V3), what + ': not deterministic (or hangs on the record\'s order)');
        // the sections in their stable order, each holding its own
        const want = by === 'type' ? MM.TYPES.map(t => 't:' + t[0]) : MX.providers.map(p => 'p:' + p.id);
        need(V.groups.map(g => g.key).join() === want.filter(k => V.groups.some(g => g.key === k)).join(), what + ': the sections out of order (' + V.groups.map(g => g.key).join() + ')');
        for (const g of V.groups) for (const c of g.rows) need(by === 'type' ? 't:' + MM.typeOf(c) === g.key : 'p:' + c.provider === g.key, what + ': ' + c.id + ' in the wrong section ' + g.key);
        // the counts: shown + hidden = the unfiltered count; no filter: the sections sum to it
        const base = MX.contracts.filter(c => !at || MM.involves(MX, c, at)).length;
        need(V.base === base && V.rows.length === V.shown && V.shown + V.hiddenAll === base && V.groups.reduce((t, g) => t + g.total, 0) === base && V.groups.reduce((t, g) => t + g.rows.length + g.hidden, 0) === base,
          what + ': the sections (' + V.shown + ' shown + ' + V.hiddenAll + ' hidden) do not sum to the unfiltered ' + base);
        if (!V.active) need(V.shown === base, what + ': no filter, yet rows hidden');
        // each filter: the rows it hides alone; every shown row passes them all, every hidden row fails one
        const F = MM.fltOf(sx), on = MM.FILTERS.filter(f => f[2](F)), inBase = MX.contracts.filter(c => !at || MM.involves(MX, c, at));
        need(on.length === V.active, what + ': the active count');
        for (const f of MM.FILTERS) need(V.hidden[f[0]] === (f[2](F) ? inBase.filter(c => c.id !== tr && !f[3](MX, c, F)).length : 0), what + ': ' + f[0] + ' says ' + V.hidden[f[0]] + ' hidden');
        const shownIds = new Set(V.rows.map(c => c.id));
        for (const c of inBase) {
          const ok = on.every(f => f[3](MX, c, F));
          need(c.id === tr ? shownIds.has(c.id) : ok === shownIds.has(c.id), what + ': ' + c.id + (ok ? ' passes and is hidden' : ' fails and is shown'));
        }
        // THE TRACKED ROW NEVER VANISHES: in the list whenever the place keeps it, first in its section, marked outside
        if (inBase.some(c => c.id === tr)) {
          const g = V.groups.find(x => x.rows.some(c => c.id === tr));
          need(g && g.rows[0].id === tr, what + ': the tracked row vanished or is not first in its section');
          const out = !on.every(f => f[3](MX, MX.contracts.find(c => c.id === tr), F));
          need((V.pinned === tr) === out, what + ': the tracked row\'s "outside the filters" flag');
          if (out) pinnedN++;
        }
        // the order inside a section: monotone in its key, ties by id
        const S = MM.SORTS.find(s => s[0] === so);
        const key = c => so === 'pay' ? [MM.payOf(MX, c).total] : so === 'km' ? [MM.kmOfC(MX, c)] : so === 'stops' ? [MM.stopsOf(c)] : [MM.loadOf(c).all, MM.loadOf(c).pax];
        for (const g of V.groups) {
          const R = g.rows.filter(c => c.id !== tr);
          for (let k = 1; k < R.length; k++) {
            const A = key(R[k - 1]), B = key(R[k]); let d = 0;
            for (let q = 0; q < A.length && !d; q++) d = (B[q] - A[q]) * S[2];
            need(d > 0 || (d === 0 && R[k - 1].id < R[k].id), what + ': ' + R[k - 1].id + ' before ' + R[k].id + ' breaks the order');
          }
        }
      }
      // the marks: unchanged by the grouping, the order and the filters; the list draws each row's own
      need(MX.contracts.map(c => MM.markOf(MX, c).mark).join('') === marks0, tag + ': a mark moved under the filters');
      const LH = MM.listHTML(MX, { group: 'prov', sort: 'km', flt: { surf: 'land' } });
      for (const c of MM.rowsOf(MX, { group: 'prov', sort: 'km', flt: { surf: 'land' } })) {
        const seg = LH.split('data-id="' + c.id + '"')[2].split('</button>')[0], K = MM.markOf(MX, c);
        need(new RegExp('class="mmMark ' + (K.mark === '✓' ? 'ok' : K.mark === '✗' ? 'no' : '') + '"[^>]*>' + K.mark + '</span>').test(seg), tag + ': ' + c.id + '\'s row lost its mark ' + K.mark);
      }
      const VF = MM.contractView(MX, { flt: { fits: true } });
      need(VF.rows.every(c => c.id === tr || MM.markOf(MX, c).mark === '✓') && VF.shown + VF.hiddenAll === MX.contracts.length, tag + ': "fits my fleet" is not exactly the ✓ rows (+ the tracked)');
    }
    need(pinnedN > 10, 'the tracked row was outside the filters only ' + pinnedN + ' times: the pin is not exercised');
    // THE MARKUP: the sections' headers (the type's dot or the contractor's name, the count, "n hidden"), the rows (one
    // mmRow each, folded sections drawing none), the filters' captions with their hidden counts, Clear
    const sx = { group: 'type', sort: 'km', fltOpen: true, flt: { surf: 'land', stops: '1' } }, VX = MM.contractView(MG, sx), HX = MM.listHTML(MG, sx);
    need((HX.match(/class="mmRow"/g) || []).length === VX.rows.length && (HX.match(/<button type="button" class="mmGrp"/g) || []).length === VX.groups.filter(g => g.rows.length).length, 'the markup: one row per shown contract, one header per non-empty section');
    for (const g of VX.groups.filter(x => x.rows.length)) {
      const h = (new RegExp('<button type="button" class="mmGrp" data-act="fold" data-g="' + g.key + '"[^]*?</button>').exec(HX) || [''])[0];
      need(h.includes('<i class="mmDot" style="background:' + g.colour + '"></i>') && h.includes('>' + g.label + '<') && h.includes('<b class="mmGn">' + g.rows.length + '</b>') && (!g.hidden || h.includes(g.hidden + ' hidden')), 'the ' + g.label + ' header: ' + h);
    }
    for (const f of ['surf', 'stops']) need(VX.hidden[f] > 0 && new RegExp('data-f="' + f + '"').test(HX) && HX.includes('<small class="mmHid">' + VX.hidden[f] + ' hidden</small>'), 'the ' + f + ' filter does not state the ' + VX.hidden[f] + ' rows it hides');
    need(/data-act="fclear"/.test(HX) && HX.includes(VX.shown + ' of ' + VX.base) && HX.includes(VX.hiddenAll + ' hidden'), 'the summary (n of N, hidden) and Clear');
    need(!/data-act="fclear"/.test(MM.listHTML(MG, {})) && !/class="mmFlt"/.test(MM.listHTML(MG, {})), 'Clear without a filter, or the filters\' panel unasked');
    const VP = MM.contractView(MG, { group: 'prov' }), HP = MM.listHTML(MG, { group: 'prov' });
    need(VP.groups.every(g => HP.includes('<span class="mmGl">' + escH(g.label) + '</span><b class="mmGn">' + g.rows.length + '</b>')) && /mmTypes/.test(MM.headHTML(MG, { group: 'prov' })) && !/mmTypes/.test(MM.headHTML(MG, {})), 'the contractor headers (the name, the count), the legend with the contractor grouping only');
    const HF = MM.listHTML(MG, { fold: { 't:cargo': true } });
    need((HF.match(/class="mmRow"/g) || []).length === V0.rows.length - V0.groups.find(g => g.key === 't:cargo').rows.length && /data-g="t:cargo" aria-expanded="false"/.test(HF), 'a folded section still draws its rows');
    need(/<small class="mmTag pin">outside the filters<\/small>/.test(MM.listHTML(MG, { flt: { fits: true } }).split('data-id="minedock.reopen"')[2].split('</button>')[0]) && !/outside the filters/.test(MM.listHTML(MG, {})), 'the tracked row outside the filters is not marked so');
    // the chips' toggles: a type, a contractor, fits; the selects; the numbers - and what the head says (Filters n)
    const hd = MM.headHTML(MG, { flt: { type: ['cargo'], fits: true, kmMax: 10 } });
    need(/class="mmFltB set" data-act="flt" aria-expanded="false">Filters <b>3<\/b>/.test(hd), 'the filters\' button does not count the filters set');
    // (G2665) the night tag: a real night job carries it, and the window filter is NIGHT-OPS' own
    let nights = 0;
    for (let k = 0; k < 40 && nights < 3; k++) {
      const MN = MM.mapAdapt(C.careerMapRecord(C.careerNew({ id: 'dev', seed: 'night' + k }), null, {}), pack, null, C.CONTRACT_DESIGNS);
      const VN = MM.contractView(MN, { flt: { win: 'night' } });
      need(VN.rows.every(c => c.night && c.night.night) && MN.contracts.filter(c => c.night && c.night.night).length === VN.rows.length, 'the night window filter is not NIGHT-OPS\' night');
      const HN = MM.listHTML(MN, {});
      for (const c of VN.rows) { nights++; need(/<small class="mmTag night">night<\/small>/.test(HN.split('data-id="' + c.id + '"')[2].split('</button>')[0]), c.id + ': a night job\'s row lacks its night tag'); }
    }
    need(nights >= 3, 'no night job to tag (' + nights + ')');
    // the map follows the list: an open row the filters hide drops its ring and route; the places none of the shown rows
    // involves dimmed while a filter is set
    const Mo2 = MM.mapAdapt(JSON.parse(JSON.stringify(raw)), pack, null); Mo2.career.tracked = null;
    const view1 = { s: 0.3, fit: 0.3, tx: 0, ty: 0 };
    const oOpen = MM.overlayOf(Mo2, { open: 'minedock.j.parts' }, pack, view1), oHid = MM.overlayOf(Mo2, { open: 'minedock.j.parts', flt: { surf: 'land' } }, pack, view1);
    need(/data-place="SEA" [^>]*><i style="box-shadow:0 0 0 3px/.test(oOpen.html) && oOpen.n.routes >= 1 && !/box-shadow:0 0 0 3px/.test(oHid.html) && oHid.n.routes === 0, 'a hidden open row keeps its ring or its route on the map');
    const VW = MM.contractView(Mo2, { flt: { surf: 'water' } }), liveP = new Set(); for (const c of VW.rows) for (const q of MM.chainOf(c)) if (Mo2.placeOf[q.id]) liveP.add(Mo2.placeOf[q.id]);
    const oW = MM.overlayOf(Mo2, { flt: { surf: 'water' } }, pack, view1);
    need(oW.n.dim === Mo2.places.length - liveP.size && oW.n.dim > 0 && MM.overlayOf(Mo2, {}, pack, view1).n.dim === 0 && Mo2.places.filter(p => !liveP.has(p.id)).every(p => new RegExp('class="mmPl[^"]* dim" data-place="' + p.id + '"').test(oW.html)), 'the badges do not follow the filtered list (' + oW.n.dim + ' dimmed)');
    // NO AUTO-ZOOM from the new controls; the per-viewer memory: the grouping, the order, the folds, the panel - never
    // the filters, and storage behind try / catch
    for (const a of ['group', 'flt', 'fchip', 'fclear', 'fold']) {
      const l = new RegExp('if \\(a === \'' + a + '\'\\)[^\\n]*').exec(menuSrc);
      need(l && !/zoom|fit\(|V\.|focus|place\(\)/.test(l[0].replace(/render(List)?\(\)/g, '')), 'the ' + a + ' control moves the map (no auto-zoom)');
    }
    const prefSave = /const prefSave = [^\n]*/.exec(menuSrc), prefLoad = /function prefLoad\(\) \{[\s\S]*?\n  \}/.exec(menuSrc);
    need(prefSave && prefLoad && /try \{ W\.localStorage\.setItem/.test(prefSave[0]) && !/\bflt\b/.test(prefSave[0]) && /group: st\.group, sort: st\.sort, fold: st\.fold, fltOpen/.test(prefSave[0]) && /try \{ o = JSON\.parse\(W\.localStorage\.getItem/.test(prefLoad[0]) && !/\bflt\b/.test(prefLoad[0]),
      'the per-viewer memory: the grouping / order / folds / panel, behind try-catch, and never the filters');
    say('MAP-GROUP (G2710): ' + combos + ' group x sort x filter views (each filter at each value, every pair, with and without the place filter; the fixture and the real record) deterministic and order-proof; the sections in the legend\'s / CONTRACT_PROVIDERS\' order, shown + hidden = the unfiltered count, each filter\'s "n hidden" its own; the order monotone, ties by id; the tracked row first and never gone (' + pinnedN + ' times outside the filters, marked); ✓ / ✗ unchanged; ' + nights + ' night jobs tagged; the map\'s rings and badges follow the list (' + oW.n.dim + ' places dimmed by "water")');
  }

  // ---- G2730 (MAP-EDGE): THE PAINTING'S EDGE SAMPLED AND FADED INTO THE PAGE (the user, 12 Oct: "the borders of the map
  // not being exactly the blue of the background ... sample the colors at the edge of the map and softly blend them") -
  // ONE canvas in the stage (the painting's transform, nothing per frame), baked once from a downscaled copy; its outer
  // colour the page's EXACTLY; the seam continuous; the painting's inside untouched past the rim ----
  {
    for (const n of ['EDGE', 'ART_FILTER', 'hexRGB', 'lookOf', 'edgeRing', 'edgeBake']) need(MM[n] !== undefined, 'the pure export ' + n + ' is gone');
    const E0 = MM.EDGE, art = pack.art, page = MM.hexRGB(art.edge);
    need(page.join() === [0, 0x42, 0x79].join() && art.edge.toLowerCase() === '#004279', 'the page colour is not the painting\'s edge (' + art.edge + ')');
    // THE DOM: one canvas, a child of the stage after the painting; the stage's transform is the painting's; the bake
    // once per painting (keyed on its file), after load + decode, off the open's frame; place() never touches it
    need((menuSrc.match(/class="mmEdge"/g) || []).length === 1 && /<div class="mmStage"><img [^>]*><canvas class="mmEdge" aria-hidden="true"><\/canvas><\/div>/.test(menuSrc), 'the edge canvas: not exactly one, inside the stage after the painting');
    need(/\.mmStage \.mmEdge\{position:absolute;display:none;pointer-events:none\}/.test(menuSrc) && /\.mmStage\{position:absolute;left:0;top:0;transform-origin:0 0;will-change:transform\}/.test(menuSrc) && /\$\.mmStage\.style\.transform = 'translate\('/.test(menuSrc), 'the edge canvas takes a pointer, or the stage does not carry the painting\'s transform');
    const place = /function place\(\) \{[\s\S]*?\n  \}/.exec(menuSrc)[0], once = /function edgeOnce\(art\) \{[\s\S]*?\n  \}/.exec(menuSrc);
    need(!/edge/i.test(place), 'place() (every pan / zoom) touches the edge: per-frame work');
    need(once && /if \(edgeKey === art\.img\) return;/.test(once[0]) && (menuSrc.match(/edgeOnce\(art\)/g) || []).length === 2 && /\.then\(ok => \{ if \(ok\) edgeOnce\(art\); return ok; \}\)/.test(menuSrc), 'the bake is not once per painting, after its load');
    need(/inWorker\(\)\.catch\(\(\) => here\(\)\)/.test(once[0]) && /img\.decode \? img\.decode\(\)/.test(once[0]) && /W\.setTimeout\(/.test(once[0]) && !/phone/.test(once[0]), 'the bake: not in a worker (the page\'s fallback after the img\'s decode, off the open\'s frame), or by layout (desk and phone share one look)');
    need(/page: hexRGB\(art\.edge\)/.test(once[0]) && /\$\.mmMap\.style\.background = art\.edge;/.test(menuSrc) && (once[0].match(/edgeBake\(edgeRing\(g\.getImageData\(0, 0, job\.sw, job\.sh\)\), job\.w, job\.h, job\.page\)/g) || []).length === 1, 'the fade\'s end and the page background are not the same art.edge');
    need(/left: -E\.m \+ 'px', top: -E\.m \+ 'px', width: \(pack\.w \+ 2 \* E\.m\) \+ 'px', height: \(pack\.h \+ 2 \* E\.m\) \+ 'px'/.test(once[0]) && /sw: Math\.max\(8, Math\.round\(pack\.w \/ EDGE\.texel\)\)/.test(once[0]), 'the canvas does not span the painting and its margin in the painting\'s px');
    need(/\.mmStage img\{display:block;pointer-events:none;filter:\$\{ART_FILTER\}\}/.test(menuSrc) && MM.ART_FILTER === 'saturate(' + E0.look.sat + ') contrast(' + E0.look.con + ')', 'the painting\'s CSS filter is not the look the edge colours carry');
    need([[0, 66, 121], [12, 200, 40], [255, 0, 128]].every(c => MM.lookOf(c, { sat: 1, con: 1 }).every((v, k) => Math.abs(v - c[k]) < 1e-9)) && MM.lookOf([127.5, 127.5, 127.5], E0.look).every(v => Math.abs(v - 127.5) < 1e-9), 'lookOf is not the CSS saturate / contrast');
    // a SYNTHETIC painting at the DOM half's size (a texel's downscale): a sea whose colour wanders along every side, the
    // waves (+-8 per pixel), a land blob in the middle
    const sw = Math.round(pack.w / E0.texel), sh = Math.round(pack.h / E0.texel), px = new Uint8ClampedArray(sw * sh * 4);
    let sd = 7; const rn = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647 - 0.5; };
    const seaAt = (x, y) => [0, 70 + 16 * Math.sin(x / 23) + 10 * Math.cos(y / 31), 126 + 12 * Math.sin(x / 19 + y / 41)];
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
      const i = (y * sw + x) * 4, land = Math.hypot(x - sw / 2, y - sh / 2) < sw * 0.3, c = land ? [90, 120, 60] : seaAt(x, y), wv = land ? 0 : rn() * 16;
      px[i] = c[0] + wv; px[i + 1] = c[1] + wv; px[i + 2] = c[2] + wv; px[i + 3] = 255;
    }
    const R = MM.edgeRing({ data: px, width: sw, height: sh }), B = MM.edgeBake(R, pack.w, pack.h, page), B2 = MM.edgeBake(MM.edgeRing({ data: px, width: sw, height: sh }), pack.w, pack.h, page);
    need(['top', 'bottom', 'left', 'right'].every(k => R[k].length === E0.seg) && Buffer.compare(Buffer.from(B.data.buffer), Buffer.from(B2.data.buffer)) === 0, 'the ring is not EDGE.seg a side, or the bake is not deterministic');
    // THE WORKER bakes with these same functions: its source, run in a bare context (no page, no module), gives the
    // same texels byte for byte, and its message handler asks for the painting through fetch / ImageBitmap / OffscreenCanvas
    const WS = MM.edgeWorkerSrc(), box = { Math, Object, Uint8ClampedArray, Float64Array, JSON };
    vm.createContext(box); vm.runInContext(WS + '\n;globalThis.__E = edgeBake(edgeRing(__img), __w, __h, __page);', Object.assign(box, { __img: { data: px, width: sw, height: sh }, __w: pack.w, __h: pack.h, __page: page }));
    need(box.__E && Buffer.compare(Buffer.from(box.__E.data.buffer), Buffer.from(B.data.buffer)) === 0 && box.__E.m === B.m, 'the worker\'s bake is not the page\'s byte for byte');
    need(/await fetch\(url\)/.test(WS) && /createImageBitmap\(b, \{ resizeWidth: sw, resizeHeight: sh/.test(WS) && /new OffscreenCanvas\(sw, sh\)/.test(WS) && /o\.getContext\("2d", \{ willReadFrequently: true \}\)\.putImageData\(new ImageData\(E\.data, E\.cw, E\.ch\), 0, 0\)/.test(WS) && /postMessage\(\{ E, bmp, ms: [^}]*\}, \[bmp\]\)/.test(WS) && /transferFromImageBitmap\(r\.bmp\)/.test(once[0]) && !/terminate\(\)/.test(once[0]), 'the worker does not decode the painting off the page, paint the texels on a CPU-backed canvas and transfer the picture back (a bitmaprenderer shows it; never terminated)');
    // the ring follows the painting's edge (the sea's wander, the look applied), never the land, the waves averaged out
    const L = Math.max(sw, sh), d0 = Math.floor(E0.band[0] * L), d1 = Math.max(d0 + 1, Math.round(E0.band[1] * L));
    let ringErr = 0, waveErr = 0;
    for (let k = 0; k < E0.seg; k++) {
      const x0 = Math.floor(k * sw / E0.seg), x1 = Math.max(x0 + 1, Math.floor((k + 1) * sw / E0.seg)), s = [0, 0, 0]; let n = 0;
      for (let y = d0; y < d1; y++) for (let x = x0; x < x1; x++) { const i = (y * sw + x) * 4; s[0] += px[i]; s[1] += px[i + 1]; s[2] += px[i + 2]; n++; }
      const want = MM.lookOf(s.map(v => v / n), E0.look); ringErr = Math.max(ringErr, ...want.map((v, c) => Math.abs(v - R.top[k][c])));
      const calm = MM.lookOf(seaAt((x0 + x1) / 2, (d0 + d1) / 2), E0.look); waveErr = Math.max(waveErr, ...calm.map((v, c) => Math.abs(v - R.top[k][c])));
    }
    need(ringErr < 1e-6 && waveErr < 6 && R.top.every(c => c[0] < 1), 'the ring is not the band\'s mean on the painting\'s top edge (' + ringErr + '), does not follow the sea under the waves (' + waveErr.toFixed(2) + ') or saw the land');
    // the canvas: small, spanning the painting plus the fade; the fade 10-15 % of the map
    const { cw, ch, m, F, RIM, data } = B, Lp = Math.max(pack.w, pack.h);
    need(cw <= 512 && ch <= 512 && F >= 0.1 * Lp && F <= 0.15 * Lp && m > F && RIM > 0 && RIM < 0.03 * Lp, 'the canvas ' + cw + 'x' + ch + ' or the fade ' + Math.round(F) + ' px / rim ' + Math.round(RIM) + ' px of a ' + Lp + ' px map');
    const tx = (i, j) => { const p = (j * cw + i) * 4; return [data[p], data[p + 1], data[p + 2], data[p + 3]]; };
    const X = i => (i + 0.5) * (pack.w + 2 * m) / cw - m, Y = j => (j + 0.5) * (pack.h + 2 * m) / ch - m;
    // THE OUTER COLOUR = THE PAGE'S EXACTLY: the canvas's border texels and every texel past the fade
    let outerMax = 0, past = 0;
    for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
      const x = X(i), y = Y(j), dx = x - Math.max(0, Math.min(pack.w, x)), dy = y - Math.max(0, Math.min(pack.h, y));
      if (!(i === 0 || j === 0 || i === cw - 1 || j === ch - 1 || Math.hypot(dx, dy) >= F)) continue;
      const c = tx(i, j); past++; outerMax = Math.max(outerMax, Math.abs(c[0] - page[0]), Math.abs(c[1] - page[1]), Math.abs(c[2] - page[2]), 255 - c[3]);
    }
    need(outerMax === 0 && past > 2 * (cw + ch), 'the fade\'s outer colour is not the page\'s exactly (max ' + outerMax + ' over ' + past + ' texels)');
    // THE SEAM: along every side, the texel just outside and the texel just inside (the rim, opaque at the border) the
    // same colour; the fade soft (no texel-to-texel step over 3 levels on any outward line); inside the rim, nothing
    let seam = 0, seamN = 0, step = 0, inner = 0;
    const iIn = [], jIn = [];
    for (let i = 0; i < cw; i++) if (X(i) >= 0 && X(i) <= pack.w) iIn.push(i);
    for (let j = 0; j < ch; j++) if (Y(j) >= 0 && Y(j) <= pack.h) jIn.push(j);
    const i0 = iIn[0], i1 = iIn[iIn.length - 1], j0 = jIn[0], j1 = jIn[jIn.length - 1];
    const pair = (a, b) => { seam = Math.max(seam, ...[0, 1, 2].map(c => Math.abs(a[c] - b[c]))); seamN++; need(b[3] >= 0.85 * 255, 'the rim is not opaque at the painting\'s border (' + b[3] + ')'); };
    for (const i of iIn.slice(4, -4)) { pair(tx(i, j0 - 1), tx(i, j0)); pair(tx(i, j1 + 1), tx(i, j1)); }
    for (const j of jIn.slice(4, -4)) { pair(tx(i0 - 1, j), tx(i0, j)); pair(tx(i1 + 1, j), tx(i1, j)); }
    const line = (i, j, di, dj) => { let a = tx(i, j); for (let k = 1; i + di * k >= 0 && i + di * k < cw && j + dj * k >= 0 && j + dj * k < ch; k++) { const b = tx(i + di * k, j + dj * k); step = Math.max(step, ...[0, 1, 2].map(c => Math.abs(a[c] - b[c]))); a = b; } };
    for (const i of iIn) { line(i, j0 - 1, 0, -1); line(i, j1 + 1, 0, 1); }
    for (const j of jIn) { line(i0 - 1, j, -1, 0); line(i1 + 1, j, 1, 0); }
    line(i0 - 1, j0 - 1, -1, -1); line(i1 + 1, j1 + 1, 1, 1);
    for (const j of jIn) for (const i of iIn) { const x = X(i), y = Y(j); if (Math.min(x, y, pack.w - x, pack.h - y) >= RIM) inner = Math.max(inner, tx(i, j)[3]); }
    need(seam <= 2 && seamN > 2 * (iIn.length + jIn.length) - 40, 'the seam: ' + seam + ' levels between the texels either side of the painting\'s border');
    need(step <= 3, 'the fade steps ' + step + ' levels between neighbouring texels (banding)');
    need(inner === 0, 'the canvas covers the painting inside its rim (alpha ' + inner + ')');
    say('MAP-EDGE (G2730): the painting\'s edge sampled as a ring (' + E0.seg + ' segments a side, the outer ' + (E0.band[0] * 100).toFixed(1) + '-' + (E0.band[1] * 100).toFixed(1) + ' %, the img\'s look ' + MM.ART_FILTER + ' applied; the band\'s mean exactly, ' + waveErr.toFixed(1) + ' levels from the sea under the waves, the land unseen), ONE ' + cw + 'x' + ch + ' canvas in the stage (the painting\'s transform; baked once per painting in a worker - the same functions, byte for byte - or after the img\'s decode, never in place()), faded over ' + Math.round(F) + ' px (' + Math.round(E0.fade * 100) + ' %) with a ' + Math.round(RIM) + ' px rim over the painting; the outer colour = the page\'s ' + art.edge + ' exactly (max 0 over ' + past + ' texels); the seam <= ' + seam + ' levels, the fade\'s steps <= ' + step + ', the painting untouched inside the rim; no pointer');
  }

  // ---- G2440 (MAP-MERGE): THE THREE OTHER LISTS, the contracts' way - a row (an icon, the title, ONE number), ONE
  // paragraph when opened, at most two buttons; no card, no table; each list's markers on the map; a marker's tap filters ----
  for (const n of ['marketAdapt', 'marketListHTML', 'modelCardHTML', 'usedCardHTML', 'marketMarkers', 'certRows', 'pilotsListHTML', 'pilotCardHTML', 'fleetListHTML', 'listMarkers', 'switchHTML'])
    need(typeof MM[n] === 'function', 'the pure export ' + n + ' is gone');
  const bodyOf = (h, key) => { const i = h.indexOf('data-key="' + key + '"'); if (i < 0) return null; const j = Math.min(...['<div class="mmItem', '<h3 class="mmSect"', '<p class="mmEmpty"'].map(w => h.indexOf(w, i + 1)).filter(x => x > 0), h.length), seg = h.slice(i, j); const k = seg.indexOf('<div class="mmBody">'); return k < 0 ? '' : seg.slice(k); };
  const keysOf = h => [...h.matchAll(/<div class="mmItem[^"]*" data-key="([^"]+)"/g)].map(m => m[1]);
  // one row's rules: ONE paragraph, at most two buttons, no card wall, no unresolved key
  const checkItem = (MX, s, key, tag) => {
    const b = bodyOf(MM.listHTML(MX, Object.assign({}, s, { item: key })), key);
    need(b && (b.match(/<p>/g) || []).length === 1 && (b.match(/<button /g) || []).length <= 2 && !/<ul|<table|<h2|<h3|mmCard/.test(b), tag + key + ': not ONE paragraph and at most two buttons (' + (b && (b.match(/<button /g) || []).length) + ')');
    need(!/undefined|NaN|\[(mk|mdl|opt|used|pilot)\./.test(b), tag + key + ': an unresolved key or a number missing');
    need(!bodyOf(MM.listHTML(MX, s), key), tag + key + ': a closed row shows its paragraph');
    return b;
  };
  // FLEET: the real fleet (the voucher's Cub at HOME, a kit at w3): where each stands, seats, payload, gear, range
  const fl = { list: 'fleet', at: null, phone };
  const FH = MM.listHTML(M1, fl);
  need(keysOf(FH).join() === 'f:Cub,f:Kit' && (FH.match(/class="mmRow mmRowI"/g) || []).length === 2 && (FH.match(/class="mmIc"/g) || []).length === 2, 'the Fleet list: a row per aeroplane (' + keysOf(FH).join() + ')');
  const fb = checkItem(M1, fl, 'f:Cub', 'the Fleet: ');
  need(/in the HOME hangar|at Jolene AFB/.test(fb) && /2 seats/.test(fb) && /kg payload/.test(fb) && /on wheels/.test(fb) && /km range/.test(fb) && !/<button /.test(fb), 'the Cub\'s paragraph: where it stands, seats, payload, gear, range (no button): ' + fb.replace(/<[^>]+>/g, ' '));
  need(/not read yet/.test(checkItem(M1, fl, 'f:Kit', 'the Fleet: ')), 'the kit\'s paragraph does not say its certificate is not read yet');
  const homeAt = M1.placeOf.HOME, w3At = M1.placeOf.w3;
  need(keysOf(MM.listHTML(M1, Object.assign({}, fl, { at: homeAt }))).join() === 'f:Cub' && keysOf(MM.listHTML(M1, Object.assign({}, fl, { at: w3At }))).join() === 'f:Kit', 'the place filter on the Fleet');
  need(/No aeroplanes yet/.test(MM.listHTML(MR, fl)), 'an empty fleet\'s line');
  const oF = MM.overlayOf(M1, fl, pack, { s: 0.3, fit: 0.3, tx: 0, ty: 0 }), oF3 = MM.overlayOf(M1, fl, pack, { s: 0.9, fit: 0.3, tx: 0, ty: 0 });
  need(oF.n.marks === 2 && oF.n.planes === 0 && /<button type="button" class="mmLm fleet" data-place="HOME" data-key="f:Cub"/.test(oF.html), 'the Fleet\'s markers: your aeroplanes at their bases, a tap target each (' + JSON.stringify(oF.n) + ')');
  need(+/--ms:(\d+)px/.exec(oF3.html)[1] > +/--ms:(\d+)px/.exec(oF.html)[1], 'the Fleet\'s markers are not sized to the zoom');
  need(o1R.n.marks === 0 && o1R.n.planes === 2, 'the contracts list draws the other lists\' markers');
  say('the Fleet: ' + M1.fleet.length + ' rows (✈, the name, the payload), the paragraph "' + fb.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() + '", no button; the place filter; a marker per aeroplane at its base, sized to the zoom (' + /--ms:(\d+)px/.exec(oF.html)[1] + ' -> ' + /--ms:(\d+)px/.exec(oF3.html)[1] + ' px)');
  // PILOTS (G2290): the real record - brian hired, 2-3 looking for work; Hire / Flies next / Fire (disabled in the preview)
  const pst = { list: 'pilots', at: null, phone };
  const PL = MR.pilots || [], PH = MM.listHTML(MR, pst);
  need(PL.length >= 3 && PL.length <= 4 && PL.filter(p => p.hired).map(p => p.id).join() === 'brian' && PL.filter(p => !p.hired).every(p => p.onOffer), 'the real Pilots: brian hired, 2-3 looking for work (' + PL.map(p => p.id + (p.hired ? '*' : '')).join() + ')');
  need(keysOf(PH).length === PL.length && PH.indexOf('Your pilots') < PH.indexOf('data-key="p:brian"') && PH.indexOf('data-key="p:brian"') < PH.indexOf('Looking for work'), 'the Pilots list: a row per pilot, yours first');
  for (const p of PL) {
    const b = checkItem(MR, pst, 'p:' + p.id, 'the Pilots: ');
    need(b.includes(p.fliesLike.replace(/&/g, '&amp;').replace(/'/g, '&#39;')) && p.traits.every(t => b.includes(t.label.replace(/'/g, '&#39;'))), p.id + ': the paragraph lacks how they fly or a trait');
    need(p.hired ? /data-pa="fire"/.test(b) : b.includes('data-pa="hire" data-pid="' + p.id + '"') && b.includes('Hire · ' + fmt(p.signOn)), p.id + ': the paragraph lacks ' + (p.hired ? 'Fire' : 'Hire · its fee'));
    need(/data-act="pilot"[^>]*disabled/.test(b), p.id + ': the preview (no live career) lets Hire / Fire act');
  }
  need(MM.listMarkers(MR, pst).some(m => m.kind === 'pilot' && m.key === 'p:brian' && m.aero === 'HOME') && keysOf(MM.listHTML(MR, Object.assign({}, pst, { at: MR.placeOf.HOME }))).join() === 'p:brian', 'the hired pilot is not a marker at HOME, or the place filter keeps the others');
  need(/come with the career/.test(MM.listHTML(M, pst)), 'the fixture\'s Pilots (the sandbox ?map=1) do not say they come with the career');
  say('the Pilots (real record): ' + PL.map(p => p.name + (p.hired ? ' (hired)' : ' (' + p.signOn + ')')).join(', ') + '; a row each (initials, the name, flights / the fee), the paragraph (the line, flies like, the traits, the place), Hire or Flies next + Fire; kit a marker at HOME; the fixture: with the career');
  // MARKET (G2280): the makers' models (validated builds only), the used listings where they stand, the drawing board
  {
    const KC = MM.marketAdapt(C, doc0), KS = MM.marketAdapt(C, C.playerDefault());
    need(KC && KC.makers.length === 4 && KC.makers.every(m => m.models.length >= 1) && KC.mode === 'career' && KS.mode === 'sandbox', 'the market: four makers, a career and a sandbox');
    const ids = [].concat(...KC.makers.map(m => m.models));
    need(ids.every(id => Object.values(C.PROCURE_MODELS[id].designs).every(d => C.CONTRACT_DESIGNS[d] && C.CONTRACT_DESIGNS[d].build)), 'a catalogue model that is not a validated build');
    need(KC.used.length >= 1 && KC.used.length <= 4 && KC.used.every(L => MR.aeros[L.aero]), 'the used listings: 1-4, each at an aerodrome of the map (' + KC.used.length + ')');
    const MKc = Object.assign({}, MR, { market: KC }), MKs = Object.assign({}, MR, { market: KS });
    const mst = { list: 'market', at: null, phone };
    const lh = MM.listHTML(MKc, mst), ks = keysOf(lh);
    need(ks.filter(k => k.startsWith('m:')).length === ids.length && ks.filter(k => k.startsWith('u:')).length === KC.used.length && lh.indexOf('data-key="m:') < lh.indexOf('data-key="u:'), 'the Market list: the makers\' models, then the used listings');
    for (const id of ids) {
      const S = C.procureSheet(id, {}), b = checkItem(MKc, mst, 'm:' + id, 'the Market: ');
      need(b.includes(S.cert.seats + (S.cert.seats === 1 ? ' seat' : ' seats')) && /kg payload/.test(b) && /on (wheels|floats)/.test(b) && /km range/.test(b) && /data-act="buy"[^>]*>Buy · /.test(b), id + ': the paragraph lacks seats, payload, gear, range or Buy');
      need((b.match(/<button /g) || []).length === 1 && !/data-opt="[^"]*:(engine|tank|avionics|seats|finish)"/.test(b), id + ': more than the gear chosen here (the rest stays in the garage)');
      need(!S.rows.some(r => r.row === 'gear' && r.vals.length > 1) || /<select class="mmOptSel" data-opt="[^"]*:gear"/.test(b), id + ': its gear is not chosen in the paragraph');
      need(/data-act="buy"[^>]*>Take it · free in the sandbox/.test(checkItem(MKs, mst, 'm:' + id, 'the sandbox Market: ')), id + ': the sandbox does not Take it free');
    }
    need(/Your voucher pays/.test(bodyOf(MM.listHTML(MKc, Object.assign({}, mst, { item: 'm:scout' })), 'm:scout')) && /Buy · 0</.test(bodyOf(MM.listHTML(MKc, Object.assign({}, mst, { item: 'm:scout' })), 'm:scout')), 'the voucher does not pay for a stock Scout');
    for (const L of KC.used) {
      const b = checkItem(MKc, mst, 'u:' + L.id, 'the Market: '), a = MR.aeros[L.aero];
      need(b.includes('Stands at ' + escH(a.name)) && /kg payload/.test(b) && /km range/.test(b) && b.includes(fmt(L.price)) && /data-act="buy"[^>]*>Buy where it stands · /.test(b), L.id + ': the paragraph lacks where it stands, the facts, the price or Buy');
    }
    const mkU = MM.marketMarkers(MKc, mst);
    need(mkU.length === KC.used.length && mkU.every(m => m.key.startsWith('u:') && m.aero === KC.used.find(L => 'u:' + L.id === m.key).aero), 'the listings\' markers stand at their aerodromes');
    need(!MM.marketMarkers(MKc, st).length && !MM.listMarkers(MKc, st).length, 'the listings\' markers show outside the Market');
    const oM = MM.overlayOf(MKc, mst, pack, { s: 0.3, fit: 0.3, tx: 0, ty: 0 });
    need(oM.n.marks === mkU.filter(m => m.place).length && /class="mmLm used"/.test(oM.html), 'the Market\'s markers are not on the map (' + oM.n.marks + ')');
    const at0 = mkU[0].place, atRows = keysOf(MM.listHTML(MKc, Object.assign({}, mst, { at: at0 })));
    need(atRows.length && atRows.every(k => k.startsWith('u:') && MR.placeOf[KC.used.find(L => 'u:' + L.id === k).aero] === at0), 'a marker\'s place filters the Market to the listings standing there');
    // the drawing board: a design waits to be built, an airframe can be filed as a design; the sandbox: every slot is both
    const docB = JSON.parse(JSON.stringify(doc0)); docB.fleet = { Mine: { aero: 'HOME' } }; docB.career.airframes = { Mine: { from: 'board' } };
    const MB = Object.assign({}, MR, { market: MM.marketAdapt(C, docB, C.procureBoard(docB, ['Idea', 'Mine'])) });
    need(/data-board="build" data-slot="Idea"/.test(bodyOf(MM.listHTML(MB, Object.assign({}, mst, { item: 'b:Idea' })), 'b:Idea')) && /data-board="save" data-slot="Mine"/.test(bodyOf(MM.listHTML(MB, Object.assign({}, mst, { item: 'b:Mine' })), 'b:Mine')), 'the drawing board: Build this design (a design), Save as design (an airframe)');
    checkItem(MB, mst, 'b:Idea', 'the board: ');
    const hs = MM.listHTML(Object.assign({}, MR, { market: MM.marketAdapt(C, C.playerDefault(), C.procureBoard(C.playerDefault(), ['Idea'])) }), mst);
    need(/every saved design is also an aeroplane/.test(hs) && !/data-board=/.test(hs), 'the sandbox\'s drawing board: every slot is both, nothing to build');
    need(/needs the game/.test(MM.listHTML(M, mst)), 'a page without the core: the Market\'s line');
    need(MM.certRows(C.CONTRACT_DESIGNS.cub).length === 10, 'certRows');
    say('the Market: ' + ids.length + ' models of 4 makers (validated builds only; seats, payload, gear, range, the price, the gear chosen here, ONE Buy / Take free in the sandbox; the voucher pays a stock Scout), ' + KC.used.length + ' used listings (where they stand, the facts, the price, Buy where it stands), each a marker at its aerodrome; the drawing board rows');
  }
  return lines;
};
