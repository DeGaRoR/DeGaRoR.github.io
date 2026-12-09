// map_menu.js - THE MAP SCREEN (G2324-G2329, MAP-SIMPLE; was G2252-G2256 MAP-MENU). The approved mock is the spec:
// futureDesigns/game/map-mock/contracts_mock.html, with GAME-2026-10-06.md §R.2 (the user's steer of 7 Oct, which
// supersedes §8.2-§8.3). One screen over the game, reduced to the minimum:
//
//   THE LIST IS THE WHOLE INTERFACE (no right panel). One row per contract: a dot in the contract TYPE's colour (cargo,
//     passengers, survey, build), the title, the pay, and a mark - ✓ / ✗ ONLY for the hard no-no's, surface against
//     gear (water vs wheels, land vs floats only), judged against the player's fleet; a build contract carries none.
//     A tap opens ONE short paragraph (who + what + pay; the runways condensed, "Jumbo Mine Street 250 × 18 m gravel →
//     Annette Dock 1 500 m water lane · 14 km"; the ✗'s reason) and ONE button, Track (accept and track are one gesture;
//     a second tap untracks). The customers are a FILTER, not colours; a place tapped on the map filters the list to the
//     contracts involving it ("At <place> ✕").
//   GROUPED, ORDERED, FILTERED (G2710 MAP-GROUP; the user, 11 Oct): the list in SECTIONS - by Type (the default) or by
//     Contractor, each header the type's dot or the contractor's name, a count, folded with a tap (remembered per
//     viewer); ordered inside by Pay (high first), Distance, Stops or Load, ties by id, the tracked contract first and
//     never hidden; filtered on the key parameters (type, contractor, fits my fleet, surface, stops, window, pay,
//     distance, load), each stating how many rows it hides, one Clear. MAP-SIMPLE's customer select is folded into the
//     contractor grouping and filter. The map's rings and badges follow the filtered list. Pure: contractView.
//   THE SWITCH (G2440 MAP-MERGE, the coordinator's default of 7 Oct): a small switch at the top of the same list -
//     Contracts · Fleet · Pilots · Market. The other three are drawn the contracts' way (a collapsible row: an icon, the
//     title, ONE number; ONE short paragraph when opened; at most two buttons; no right panel, no card wall): your
//     aeroplanes (where each stands, seats, payload, gear, range), your pilots and the ones looking for work (G2290
//     PILOTS: Hire / Flies next / Fire), the makers' models and the used aeroplanes where they stand (G2280 PROCURE: Buy
//     under ?career=1 - the wallet pays, ECONOMY's rules; Take, free, in the sandbox ?map=1) and the drawing board.
//     The map then shows that list's markers in the places' badge style, sized to the zoom; a tap filters the list.
//   THE MAP is the user's own AI painting of the island (map_bake.js ships it as media/map/jolene_art.<h8>.jpg, in the
//     projection's frame exactly), on its edge's sea colour, no border - the painting's own edge sampled and faded into
//     that colour around it (G2730 MAP-EDGE: one small canvas baked once in a worker, moving with the painting), so no
//     rectangle shows at any zoom. Pan by a left-button drag anywhere (no image
//     drag, no text selection; a click counts only if the pointer barely moved), zoom by the wheel at the cursor, a
//     pinch, + / − / fit; kept in bounds; NO AUTO-ZOOM when a contract opens.
//   THE GAME DRAWS EVERY SITE (the painting's own runways drift ~0.5-0.8 km): a badge per place (airfield, strip,
//     seaplane base, mine, clearing, altiport) sized to the zoom and ringed in the open / tracked contract's type colour;
//     mid zoom the names and the places of interest; closer the runway facts; close up every runway at true scale (the
//     cleared surround and the surface; centreline and threshold bars on concrete, edge markers on gravel / grass, a
//     buoyed lane on water; the designators at both ends) - all read from the projection's aerodromes and the island
//     record, never typed here. The wildlife hotspots (the record's animal objects, as the in-game minimap marks them)
//     are green badges (blue at sea) from the second zoom step, their zone ring and count closer in. A place (badge,
//     name or runway) is a tap that filters the list.
//   THE INFRASTRUCTURE (G2435, MAP-INFRA; the user, 7 Oct: "represent the game infrastructure in there, like the roads,
//     village, and so on"): the projection's `infra` (map_bake.js: the island record through compose) drawn in ink over
//     the painting and under the sites - the settlements as warm tinted areas (harbour, industry, parks their own tint),
//     the roads as cased lines (a light core over a darker edge; the main ones bold ochre, tracks dashed), the tramway as
//     a cable with its ticks and two stations, closer in every house and site footprint; the village, the town, the mill,
//     the cannery and the tram named from the middle zoom, kept clear of the badges. Partly transparent so the painting
//     keeps its life; nothing of it takes a pointer (infraOf, pure; the levels in LOD.infra*).
//
// THE SANDBOX STAYS TODAY'S GAME. This file is LAZY (build.js MANIFEST.lazy 'map_menu'): the page shows a MAP entry only
// with ?map=1 or in the career mode (?career=1), and fetches this file, map_pack.js, the painting and the contracts only
// when it is pressed.
//
// THE PHONE (GQ19, MOBILE-GARAGE R1-R24): the same list as a bottom sheet over the map (peek / open), every target
// >= 48 px, nothing hover-only, the map (touch-action none: one finger pans, two pinch) and the sheet (pan-y) never
// sharing a gesture (R20).
//
// THE CONTRACTS ARE READ THROUGH ONE FUNCTION (mapAdapt), from ONE SOURCE LINE (MAP_SOURCE): G2320 (CAREER-WIRE)'s real
// record, 75_career_wire.js careerMapRecord over the career document (?career=1: window.FLYDIY_CAREER; Track writes it
// through careerAct), else a NEW career's offers in memory; ?mapsrc=fixture keeps tools/fixtures/contracts_sample.json.
//
// Pure half (node: require('src/viewer/map_menu.js') -> the core; GATE UISMOKE runs it) and a DOM half (the page).
(function () {
  'use strict';
  const W = typeof window !== 'undefined' ? window : null;

  // ---- THE NUMBERS ------------------------------------------------------------------------------------------------
  // the contract TYPES and their colours (the mock's --cargo / --pax / --survey / --build)
  const TYPES = [['cargo', 'Cargo', '#d99a3c'], ['pax', 'Passengers', '#4f9fd6'], ['survey', 'Survey', '#6cbf8a'], ['build', 'Build', '#b58fd8']];
  const TYPE_COLOUR = {}; for (const t of TYPES) TYPE_COLOUR[t[0]] = t[2];
  // THE LEVELS OF DETAIL, keyed on zr = scale / the fit's scale (1 = the whole island): the place names and the runway
  // facts, the places of interest, the hotspots (from the second zoom step: one + press is 1.5) and their rings and
  // counts; a runway is drawn at true scale once it is longer than a badge, its designators once there is room
  const LOD = { names: 1.5, facts: 3, pois: 2.2, hot: 1.25, hotRing: 2.6, rwyPx: 34, desigPx: 120,
    // (G2435) the infrastructure: the main roads, the settlements and the tram from the fit; every road and the labels
    // from the middle zoom; the houses and the site footprints closer in; the roads' simplification band by zoom
    infra: 1, infraAll: 1.8, infraLbl: 1.8, infraBldg: 2.6, infraBand: [1.8, 4] };
  const layerSaid = {};                  // (G3523) a failing layer is said once
  const PLANES_ROW = 3;                 // (G3525) your planes side by side under a place's badge; more is one chip with the count
  const ZOOM_MAX = 8, ZOOM_ABS = 3;     // the deepest zoom: 8x the fit, and at least 3 screen px per picture px (4 m a px)

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const kmOf = (a, b) => (a && b) ? Math.hypot(a.x - b.x, a.z - b.z) / 1000 : 0;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ---- THE PLACES: the projection's aerodromes grouped by name (a field's runways are one place: "Jolene AFB 13/31"
  // and "Jolene AFB 02/20" are Jolene AFB); its kind read off the record (the surface, the altiport flag, the name) -----
  const baseName = n => String(n || '').replace(/\s+\d{2}[LRC]?\/\d{2}[LRC]?$/, '');
  function placeKind(as, name) {
    if (as.some(a => a.surface.cls === 'water')) return 'seaplane';
    if (as.some(a => a.altiport)) return 'altiport';
    if (as.some(a => a.surface.key === 'concrete' || a.surface.key === 'asphalt')) return 'airfield';
    if (/\bmine\b/i.test(name)) return 'mine';
    if (/clearing/i.test(name)) return 'clearing';
    return 'strip';
  }
  const KIND_WORD = { airfield: 'airfield', strip: 'strip', seaplane: 'seaplane base', mine: 'mine strip', clearing: 'clearing', altiport: 'altiport' };
  function placesOf(pack) {
    const by = {}, order = [];
    for (const a of ((pack && pack.aerodromes) || [])) { const n = baseName(a.name); if (!by[n]) { by[n] = []; order.push(n); } by[n].push(a); }
    return order.map(n => {
      const as = by[n].slice().sort((p, q) => q.len - p.len), main = as[0];
      return { id: main.id, name: n, kind: placeKind(as, n), aeros: as.map(a => a.id), x: main.x, z: main.z };
    });
  }
  // a runway's two designators, from its heading (x east, -z north): [the -u end's, the +u end's] - the number painted
  // at an end is the bearing you land on from it
  function designators(a) {
    const ux = Math.cos(a.hdg), uz = Math.sin(a.hdg);
    const num = s => { const b = (Math.atan2(-s * ux, s * uz) * 180 / Math.PI + 360) % 360; return String(Math.round(b / 10) || 36).padStart(2, '0'); };
    return [num(-1), num(1)];
  }
  // "250 × 18 m gravel", "1 500 m water lane", "380 × 18 m grass, 696 m up"
  const stripWord = a => !a ? '' : (a.surface.cls === 'water' ? fmt(a.len) + ' m water lane' : fmt(a.len) + ' × ' + fmt(a.wid) + ' m ' + a.surface.word) + (a.elev > 150 ? ', ' + fmt(a.elev) + ' m up' : '');

  // ---- THE ADAPTER: the only reader of the record's shape ----------------------------------------------------------
  // raw: { providers, contracts, career?, fleet?, board?, text? } (§7.3; careerMapRecord's); pack: MAP_PACK; live: the
  // player's document or null; designs: CONTRACT_DESIGNS (the voucher's aeroplane, when the fleet is still empty)
  function mapAdapt(raw, pack, live, designs) {
    raw = raw || {};
    const aeros = {};
    for (const a of ((pack && pack.aerodromes) || [])) aeros[a.id] = a;
    const places = placesOf(pack), placeOf = {};
    for (const p of places) for (const id of p.aeros) placeOf[id] = p.id;
    const text = raw.text || {};
    const say = k => (k && text[k]) || k || '';
    const providers = (raw.providers || []).map(p => ({ id: p.id, name: p.name, short: p.short || p.name, home: p.home || null,
      client: p.client && p.client.face ? { id: p.client.id, name: p.client.name, face: p.client.face, faceBig: p.client.faceBig || p.client.face, bg: p.client.bg || null } : null }));
    const prov = {}; for (const p of providers) prov[p.id] = p;
    const car = raw.career || {};
    const career = { accepted: (car.accepted || []).slice(), tracked: car.tracked || null, stage: Object.assign({}, car.stage || {}), wallet: car.wallet, clock: car.clock,
                     voucher: car.voucher || null };
    // (G2320) a survey names the site it flies over as `at` (drawn as its `to`, flagged as overflown)
    const subOf = u => { const o = Object.assign({}, u); if (o.do === 'survey' && o.at && !o.to) o.to = o.at; return o; };
    const contracts = (raw.contracts || []).map(c => ({ id: c.id, provider: c.provider, kind: c.kind || 'job', title: say(c.title), brief: say(c.brief),
      stages: (c.stages || []).map(s => ({ subs: (s.subs || []).map(subOf) })), pay: c.pay || {},
      // (G2665 NIGHT-OPS) the window, each runway lit / unlit, the moon (75_ careerNightLine's facts; null: no window)
      night: c.night && typeof c.night.line === 'string' ? { line: c.night.line, night: !!c.night.night, open: !!c.night.open, moon: c.night.moonWords || '' } : null,
      // (G2742 STORY-PAGE, Q1) held while the story runs: the row stands greyed, its Track off
      held: c.held === true,
      // (MISSIONS-LIVE) a mission's places (75_ careerMapContract's markers, 73c missionMarkers): drawn for the open and the
      // tracked contract (3d.)
      markers: Array.isArray(c.markers) ? c.markers.filter(m => m && typeof m === 'object').map(m => JSON.parse(JSON.stringify(m))) : [] })).filter(c => prov[c.provider]);
    let fleet = (raw.fleet || []).map(f => ({ slot: f.slot, name: f.name || f.slot, where: Object.assign({ kind: 'none', aero: null, hangar: null }, f.where || {}), cert: f.cert ? Object.assign({}, f.cert) : null,
                                              certLine: typeof f.certLine === 'string' ? f.certLine : '' }));
    if (live && live.fleet && Object.keys(live.fleet).length) {
      const certOf = {}, lineOf = {}; for (const f of fleet) { certOf[f.slot] = f.cert; lineOf[f.slot] = f.certLine; }
      fleet = Object.keys(live.fleet).sort().map(n => ({ slot: n, name: n, where: whereOf(live, n), cert: certOf[n] || null, certLine: lineOf[n] || '' }));
    }
    const DES = designs || (typeof CONTRACT_DESIGNS !== 'undefined' ? CONTRACT_DESIGNS : null);   // eslint-disable-line no-undef
    const v = career.voucher, vd = v && !v.used && DES && DES[v.model];
    const voucher = vd ? { name: 'the ' + (vd.label || v.model) + ' your voucher buys', gear: vd.gear || (vd.cert && vd.cert.gear) || 'wheels' } : null;
    // G2290 (PILOTS): the roster's cards as the record states them (76_pilots.js pilotsCard), copied
    const pilots = (raw.pilots || []).map(p => JSON.parse(JSON.stringify(p)));
    // G2742 (STORY-PAGE): the story's own goal while its rails hold the list (app.js storyRecord); null otherwise
    const story = raw.story && raw.story.title ? { title: String(raw.story.title), brief: raw.story.brief || '', held: raw.story.held || '',
      at: typeof raw.story.at === 'string' ? raw.story.at : null,
      rows: (raw.story.rows || []).map(r => ({ words: String(r.words), ok: !!r.ok })) } : null;
    // G3260 (ROUTES): the routes your planes fly (78b_routes.js routesMapOf, app.js careerRecord): the two ends, the plane
    // where it is on the line now (f: 0 at a, 1 at b), its pilot
    const routes = (raw.routes || []).filter(r => r && aeros[r.a] && aeros[r.b]).map(r => ({ id: String(r.id), plane: String(r.plane), pilot: r.pilot || null,
      pilotName: r.pilotName || r.pilot || '', a: r.a, b: r.b, f: Math.max(0, Math.min(1, +r.f || 0)), leg: r.leg || 'out', trips: r.trips | 0, pay: +r.pay || 0 }));
    return { providers, prov, contracts, career, fleet, voucher, pilots, story, routes, aeros, places, placeOf, hotspots: (pack && pack.hotspots) || [], pois: (pack && pack.pois) || [], source: raw.source || 'fixture' };
  }
  // 71_player_bases.js playerWhere's three kinds, read off the v2 document (the same rule; that file is the core's)
  function whereOf(doc, n) {
    const e = doc.fleet[n];
    if (!e) return { kind: 'none', aero: null, hangar: null };
    if (e.kind === 'route') return { kind: 'route', hangar: null, aero: e.aero || null, a: e.a || null, b: e.b || null };   // (G3260: on a route)
    // WS-232: + hw, the hangar's words (71_player_bases.js playerHangarWord: 'the medium hangar at Jolene AFB 13/31') - its id is no word
    if (e.hangar && doc.sheds && doc.sheds[e.hangar]) return { kind: 'in', hangar: e.hangar, aero: doc.sheds[e.hangar].base,
      hw: typeof playerHangarWord === 'function' ? playerHangarWord(doc, e.hangar) : null };
    const aero = e.aero || null, held = aero && doc.sheds && Object.keys(doc.sheds).some(k => doc.sheds[k] && doc.sheds[k].base === aero);
    return { kind: held ? 'out' : 'away', hangar: null, aero };
  }

  // ---- READING A CONTRACT -----------------------------------------------------------------------------------------
  const stageOf = (M, c) => Math.max(0, Math.min((c.stages.length || 1) - 1, M.career.stage[c.id] | 0));
  const subsNow = (M, c) => ((c.stages[stageOf(M, c)] || {}).subs) || [];
  const subsAll = c => c.stages.reduce((a, s) => a.concat(s.subs), []);
  // (WS-232: an aerodrome the baked map does not carry - the user's own strip - reads the table's or its id, never nothing)
  const aeroName = (M, id) => (M.aeros[id] && M.aeros[id].name) || (id && typeof placeWord === 'function' ? placeWord(id) : id) || '';
  // the contract's TYPE: build; survey (it flies over something); passengers (someone aboard); cargo (everything else)
  function typeOf(c) {
    if (c.kind === 'build') return 'build';
    const S = subsAll(c);
    if (c.kind === 'survey' || S.some(u => u.do === 'survey')) return 'survey';
    if (S.some(u => u.load && u.load.pax)) return 'pax';
    return 'cargo';
  }
  // THE PAY: the record's own (CONTRACT-MODEL's contractPay, `total`); the fixture's base + perKm x the stage's km
  function payOf(M, c) {
    const P = c.pay || {};
    if (typeof P.total === 'number') return { total: P.total, model: true };
    const km = subsNow(M, c).reduce((s, u) => s + kmOf(M.aeros[u.from], M.aeros[u.to]), 0);
    return { total: (P.base || 0) + (P.perKm || 0) * km, model: false };
  }
  // the places a contract names, in order (every stage): [{ id, over }] - a survey's site is flown over, not landed at
  function chainOf(c) {
    const out = [];
    const push = (id, over) => { if (!id) return; const L = out[out.length - 1]; if (L && L.id === id && L.over === over) return; out.push({ id, over }); };
    for (const u of subsAll(c)) { push(u.from, false); push(u.to, u.do === 'survey'); }
    return out;
  }
  const chainKm = (M, ch) => { let k = 0; for (let i = 1; i < ch.length; i++) k += kmOf(M.aeros[ch[i - 1].id], M.aeros[ch[i].id]); return k; };
  // THE RUNWAYS CONDENSED: "Jumbo Mine Street 250 × 18 m gravel → Annette Dock 1 500 m water lane · 14 km"
  function routeWord(M, c) {
    const ch = chainOf(c), km = chainKm(M, ch);
    return ch.map(p => p.over ? 'over ' + aeroName(M, p.id) : aeroName(M, p.id) + ' ' + stripWord(M.aeros[p.id])).join(' → ') +
      (km ? ' · ' + (km < 10 ? km.toFixed(1).replace(/\.0$/, '') : fmt(km)) + ' km' : '');
  }
  // does a contract involve a place (any stage: from, to, or the site flown over)
  const involves = (M, c, pid) => { const p = M.places.find(x => x.id === pid); return !!p && subsAll(c).some(u => p.aeros.includes(u.from) || p.aeros.includes(u.to)); };

  // the gear rule, on the surface the bake recorded (25_airfield.js stripAllows' rule; GATE UISMOKE holds the two equal)
  function allows(gear, a) {
    const cls = a && a.surface ? a.surface.cls : 'grass';
    if (gear === 'amphibian') return { ok: true, why: '' };
    if (gear === 'floats') return cls === 'water' ? { ok: true, why: '' } : { ok: false, why: 'floats land on water only' };
    if (gear === 'skis') return (cls === 'snow' || cls === 'grass') ? { ok: true, why: '' } : { ok: false, why: 'skis need snow or grass' };
    return cls === 'water' ? { ok: false, why: 'a water lane: wheels cannot land on it' } : { ok: true, why: '' };
  }
  // the fleet's gears: each airframe whose certificate says; else, a new career's voucher aeroplane; else nothing
  function fleetGears(M) {
    const g = M.fleet.filter(f => f.cert && f.cert.gear).map(f => ({ name: f.name, gear: f.cert.gear }));
    return g.length ? g : M.voucher ? [{ name: M.voucher.name, gear: M.voucher.gear }] : [];
  }
  // THE ONE CHECK MADE FOR THE PLAYER (§R.2): a hard no-no, surface against gear - is there one aeroplane of theirs that
  // can use every strip the contract lands at or leaves from? -> { mark: '✓' | '✗' | '', why } ('' for a build
  // contract, or a fleet with nothing to judge by). Nothing else is judged: the paragraph gives the runways, the player
  // decides.
  // the strips a contract lands at or leaves from (a survey's site is flown over, not landed at)
  function endsOf(M, c) {
    const ends = [];
    for (const u of subsAll(c)) for (const id of (u.do === 'survey' ? [u.from] : [u.from, u.to])) if (id && M.aeros[id] && !ends.includes(id)) ends.push(id);
    return ends;
  }
  function markOf(M, c) {
    if (c.kind === 'build') return { mark: '', why: '' };
    const G = fleetGears(M); if (!G.length) return { mark: '', why: '' };
    const ends = endsOf(M, c);
    if (G.some(g => ends.every(id => allows(g.gear, M.aeros[id]).ok))) return { mark: '✓', why: '' };
    const names = ids => ids.map(id => aeroName(M, id)).join(', ');
    const wet = ends.filter(id => M.aeros[id].surface.cls === 'water'), dry = ends.filter(id => !wet.includes(id));
    const can = ids => G.some(g => ids.every(id => allows(g.gear, M.aeros[id]).ok));
    const yours = G.length === 1 && M.voucher && !M.fleet.length ? G[0].name : 'your planes';
    let why;
    if (wet.length && !can(wet)) why = (G.length === 1 && yours !== 'your planes' ? 'The ' + yours.replace(/^the /, '') + ' cannot' : 'None of your planes can') + ' land on water (' + names(wet) + ').';
    else if (dry.length && !can(dry)) {
      const bad = dry.filter(id => !G.some(g => allows(g.gear, M.aeros[id]).ok));
      const r = allows(G[0].gear, M.aeros[bad[0] || dry[0]]).why;
      why = (r === 'floats land on water only' ? 'Your planes are on floats: none can land at ' : 'None of your planes can use ') + names(bad.length ? bad : dry) + (r && r !== 'floats land on water only' ? ' (' + r + ')' : '') + '.';
    } else why = 'No one plane of yours lands on both water and land (' + names(ends) + ').';
    return { mark: '✗', why };
  }

  // ---- THE LIST: GROUPED, ORDERED, FILTERED (G2710-G2714, MAP-GROUP; the user, 11 Oct: "the missions should be grouped
  // either by type of mission, or contractor, and generate a ordered list with sections according to the ordering type,
  // and filtering on the key parameters of the missions"). Pure: contractView decides, the DOM half only renders it.
  //   GROUP BY  Type (the default: Cargo, Passengers, Survey, Build - the legend's order; NIGHT-OPS gives night work no
  //             type of its own, so a night job carries a "night" tag) or Contractor (CONTRACT_PROVIDERS' order, the
  //             record's). A section per group that has contracts: its header (the type's dot or the contractor's
  //             name, the count, what the filters hide in it), collapsible.
  //   ORDER     inside a section: Pay (the default, high first), Distance (the route's km, short first), Stops (fewest
  //             first), Load (the heaviest leg: kg with a passenger at PAX_KG, then the passengers; heaviest first);
  //             ties by id. The tracked contract heads its section, ★, and stays when a filter would hide it.
  //   FILTERS   type and contractor (chips, several at once), fits my fleet (only ✓: the hard no-no, surface vs gear),
  //             surface (land / water / both: the strips it lands at), stops (1 / 2+), window (day / night: NIGHT-OPS'
  //             window), pay (a minimum), distance (a maximum km), load (a maximum kg). Each states how many rows it
  //             hides alone; one Clear resets them. The place filter (a tap on the map) narrows the base they act on
  //             and stays exact: the contracts involving that place.
  // THE KEY PARAMETERS, read off a contract (pure)
  const kmOfC = (M, c) => chainKm(M, chainOf(c));
  const stopsOf = c => Math.max(1, chainOf(c).slice(1).filter(p => !p.over).length);
  // the heaviest leg's load: { kg, pax, all: kg + pax x PAX_KG }
  function loadOf(c) {
    let o = { kg: 0, pax: 0, all: 0 };
    for (const u of subsAll(c)) {
      const L = u.load || {}, kg = +L.kg || 0, pax = +L.pax || 0, all = kg + pax * PAX_KG;
      if (all > o.all || (all === o.all && pax > o.pax)) o = { kg, pax, all };
    }
    return o;
  }
  // the strips it lands at / leaves from: all on land, all water, or both
  function surfOf(M, c) {
    const E = endsOf(M, c), wet = E.filter(id => M.aeros[id].surface.cls === 'water').length;
    return !wet ? 'land' : wet === E.length ? 'water' : 'both';
  }
  // the window: NIGHT-OPS' (75_ careerNightLine's `night`), else the record's `when` (after dusk / before dawn); else day
  const winOf = c => c.night ? (c.night.night ? 'night' : 'day') : subsAll(c).some(u => u.when && (u.when.after === 'dusk' || u.when.before === 'dawn')) ? 'night' : 'day';
  const kmWord = k => (k < 10 ? k.toFixed(1).replace(/\.0$/, '') : fmt(k)) + ' km';
  const loadWord = L => !L.all ? 'no load' : [L.kg ? fmt(L.kg) + ' kg' : '', L.pax ? L.pax + (L.pax === 1 ? ' passenger' : ' passengers') : ''].filter(Boolean).join(' + ');

  const GROUPS = [['type', 'Type'], ['prov', 'Contractor']];
  // [id, the control's word, the direction (-1: high first), the order's words]
  const SORTS = [['pay', 'Pay', -1, 'pay, high first'], ['km', 'Distance', 1, 'distance, short first'], ['stops', 'Stops', 1, 'stops, fewest first'], ['load', 'Load', -1, 'load, heaviest first']];
  const SORT_KEY = { pay: (M, c) => [payOf(M, c).total], km: (M, c) => [kmOfC(M, c)], stops: (M, c) => [stopsOf(c)], load: (M, c) => { const L = loadOf(c); return [L.all, L.pax]; } };
  const SURFS = [['any', 'Any'], ['land', 'Land'], ['water', 'Water'], ['both', 'Both']], STOPS = [['any', 'Any'], ['1', '1'], ['2+', '2 or more']], WINS = [['any', 'Any'], ['day', 'Day'], ['night', 'Night']];
  const FLT0 = () => ({ type: [], prov: [], fits: false, surf: 'any', stops: 'any', win: 'any', payMin: null, kmMax: null, kgMax: null });
  const numOf = v => (v === null || v === undefined || v === '' || !isFinite(+v) || +v < 0) ? null : +v;
  function fltOf(st) {
    const F = Object.assign(FLT0(), (st && st.flt) || {});
    F.type = (F.type || []).filter(t => TYPE_COLOUR[t]); F.prov = (F.prov || []).slice(); F.fits = !!F.fits;
    if (!SURFS.some(s => s[0] === F.surf)) F.surf = 'any'; if (!STOPS.some(s => s[0] === F.stops)) F.stops = 'any'; if (!WINS.some(s => s[0] === F.win)) F.win = 'any';
    for (const k of ['payMin', 'kmMax', 'kgMax']) F[k] = numOf(F[k]);
    return F;
  }
  // the filters: [id, its words, is it set, the test (true: the row passes)]
  const FILTERS = [
    ['type', 'Type', F => F.type.length > 0, (M, c, F) => F.type.includes(typeOf(c))],
    ['prov', 'Contractor', F => F.prov.length > 0, (M, c, F) => F.prov.includes(c.provider)],
    ['fits', 'Fits my fleet', F => F.fits, (M, c) => markOf(M, c).mark === '✓'],
    ['surf', 'Surface', F => F.surf !== 'any', (M, c, F) => surfOf(M, c) === F.surf],
    ['stops', 'Stops', F => F.stops !== 'any', (M, c, F) => F.stops === '1' ? stopsOf(c) === 1 : stopsOf(c) >= 2],
    ['win', 'Window', F => F.win !== 'any', (M, c, F) => winOf(c) === F.win],
    ['payMin', 'Pay at least', F => F.payMin != null, (M, c, F) => payOf(M, c).total >= F.payMin],
    ['kmMax', 'Distance at most', F => F.kmMax != null, (M, c, F) => kmOfC(M, c) <= F.kmMax],
    ['kgMax', 'Load at most', F => F.kgMax != null, (M, c, F) => loadOf(c).all <= F.kgMax],
  ];
  const groupOf = st => (st && GROUPS.some(g => g[0] === st.group)) ? st.group : 'type';
  const sortOf = st => (st && SORTS.some(s => s[0] === st.sort)) ? st.sort : 'pay';
  // the sections a grouping has, in their stable order: [{ key, label, colour, has(c) }]
  function sectionsOf(M, by) {
    if (by === 'prov') return M.providers.map(p => ({ key: 'p:' + p.id, label: p.name, colour: null, has: c => c.provider === p.id }));
    return TYPES.map(t => ({ key: 't:' + t[0], label: t[1], colour: t[2], has: c => typeOf(c) === t[0] }));
  }
  // THE VIEW: st { group, sort, flt, at } -> { groups: [{ key, label, colour, rows, total, hidden }], rows (in the list's
  // order), base (the contracts the place filter leaves), shown, hidden: { filter id: rows it hides alone }, hiddenAll,
  // active (filters set), pinned (the tracked id when a filter would hide it), by, sort, order }
  function contractView(M, st) {
    st = st || {};
    const F = fltOf(st), by = groupOf(st), so = sortOf(st), S = SORTS.find(s => s[0] === so), tr = M.career.tracked;
    const base = M.contracts.filter(c => !st.at || involves(M, c, st.at));
    const on = FILTERS.filter(f => f[2](F)), pass = c => on.every(f => f[3](M, c, F));
    const hidden = {}; for (const f of FILTERS) hidden[f[0]] = f[2](F) ? base.filter(c => c.id !== tr && !f[3](M, c, F)).length : 0;
    const kept = base.filter(c => c.id === tr || pass(c));
    const trC = kept.find(c => c.id === tr), pinned = trC && !pass(trC) ? tr : null;
    const key = {}; for (const c of kept) key[c.id] = SORT_KEY[so](M, c);
    const cmp = (a, b) => {
      if (a.id === tr || b.id === tr) return a.id === tr ? -1 : 1;
      const A = key[a.id], B = key[b.id];
      for (let i = 0; i < A.length; i++) if (A[i] !== B[i]) return (A[i] - B[i]) * S[2];
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    };
    const groups = [];
    for (const s of sectionsOf(M, by)) {
      const total = base.filter(s.has).length; if (!total) continue;
      const rows = kept.filter(s.has).sort(cmp);
      groups.push({ key: s.key, label: s.label, colour: s.colour, rows, total, hidden: total - rows.length });
    }
    return { groups, rows: groups.reduce((a, g) => a.concat(g.rows), []), base: base.length, shown: kept.length, hidden, hiddenAll: base.length - kept.length,
             active: on.length, pinned, by, sort: so, order: S[3] };
  }
  // the list's rows, in its order (every section's, folded or not)
  const rowsOf = (M, st) => contractView(M, st).rows;
  const placeName = (M, pid) => ((M.places.find(p => p.id === pid) || {}).name) || (pid && typeof placeWord === 'function' ? placeWord(pid) : pid) || '';   // (WS-232)
  // (G2665 NIGHT-OPS) THE JOB LINE'S TIME OF DAY: the window ("after dusk · opens 22:29", "arrive 00:00-01:00"), and at
  // night each runway lit or unlit and the moon at the window's hour ("full moon, up" / "half moon, down" / "no moon") -
  // the facts only: an unlit strip at night is the player's call, never a ✗
  const nightHTML = c => c.night && c.night.line ? '<span class="mmRw mmNight">' + esc(c.night.line) + '</span>' : '';
  // the paragraph: who + what + pay; the runways condensed; the window (G2665); the ✗'s reason - then the one button
  // G3616 (PEOPLE, the user 25 Oct: "use the client portraits in the map view next to their contracts", "display the
  // portraits in a generous format"): the provider's face - a round one on the row, a big one over the opened paragraph
  // with the client's name. Lazy: an <img> asks for the cut only when its row is drawn.
  const faceHTML = p => (p && p.client ? '<img class="mmFace" src="' + esc(p.client.face) + '" alt="" width="40" height="40" loading="lazy" decoding="async">' : '');
  // G3620: a LARGE portrait's background - the <img>'s own CSS background, drawn through the head's transparent pixels
  // (the head file untouched: every small face stays transparent)
  const bgCss = u => (u ? ' style="background:url(' + esc(u) + ') center/cover"' : '');   // (a media/people path: no space, no paren)
  const whoHTML = p => (p && p.client ? '<div class="mmWho"><img class="mmFaceBig" src="' + esc(p.client.faceBig) + '"' + bgCss(p.client.bg) + ' alt="' + esc(p.client.name) +
    '" width="120" height="120" loading="lazy" decoding="async"><span><b>' + esc(p.client.name) + '</b>' + esc(p.name) + '</span></div>' : '');
  function paraHTML(M, c) {
    const p = M.prov[c.provider], P = payOf(M, c), K = markOf(M, c), tr = M.career.tracked === c.id;
    return '<div class="mmBody">' + whoHTML(p) + '<p>' + esc(p.name) + ': ' + esc(c.brief) + ' Pays ' + fmt(P.total) + '.' +
      '<span class="mmRw">' + esc(routeWord(M, c)) + '</span>' + nightHTML(c) + (K.mark === '✗' ? '<span class="mmWhy">' + esc(K.why) + '</span>' : '') + '</p>' +
      (c.held ? '<button type="button" class="mmTrack" disabled>' + esc(M.story && M.story.held ? M.story.held : 'later') + '</button></div>'
       : '<button type="button" class="mmTrack' + (tr ? ' on' : '') + '" data-act="track" data-id="' + esc(c.id) + '" aria-pressed="' + tr + '">' + (tr ? 'Tracking ★' : 'Track') + '</button></div>');
  }
  // the order's own number under the title when the list is not ordered by pay (the pay is the row's number already)
  const keyWord = (M, c, so) => so === 'km' ? kmWord(kmOfC(M, c)) : so === 'stops' ? (stopsOf(c) === 1 ? '1 stop' : stopsOf(c) + ' stops') : so === 'load' ? loadWord(loadOf(c)) : '';
  function rowHTML(M, st, c, V) {
    const ty = typeOf(c), K = markOf(M, c), on = st.open === c.id, tr = M.career.tracked === c.id, acc = !tr && M.career.accepted.includes(c.id);
    const tags = [c.held ? '<small class="mmTag held">' + esc((M.story && M.story.held) || 'later') + '</small>' : '',
                  winOf(c) === 'night' ? '<small class="mmTag night">night</small>' : '', acc ? '<small class="mmTag">accepted</small>' : '',
                  V.pinned === c.id ? '<small class="mmTag pin">outside the filters</small>' : ''].join('');
    const kw = keyWord(M, c, V.sort);
    return '<div class="mmItem' + (on ? ' open' : '') + (tr ? ' trk' : '') + (c.held ? ' held' : '') + '" data-id="' + esc(c.id) + '">' +
      '<button type="button" class="mmRow" data-act="row" data-id="' + esc(c.id) + '" aria-expanded="' + on + '">' +
        '<i class="mmDot" style="background:' + TYPE_COLOUR[ty] + '" aria-label="' + esc(TYPES.find(t => t[0] === ty)[1]) + '"></i>' + faceHTML(M.prov[c.provider]) +
        '<span class="mmT">' + esc(c.title) + (tr ? ' <em>★</em>' : '') + (kw || tags ? '<span class="mmSub">' + (kw ? '<small class="mmKey">' + esc(kw) + '</small>' : '') + tags + '</span>' : '') + '</span>' +
        '<span class="mmPay">' + fmt(payOf(M, c).total) + '</span>' +
        '<span class="mmMark ' + (K.mark === '✓' ? 'ok' : K.mark === '✗' ? 'no' : '') + '" aria-label="' + (K.mark === '✓' ? 'nothing rules your fleet out' : K.mark === '✗' ? 'a hard no-no for your fleet' : '') + '">' + K.mark + '</span>' +
      '</button>' + (on ? paraHTML(M, c) : '') + '</div>';
  }
  const hidWord = n => n ? '<small class="mmHid">' + n + ' hidden</small>' : '';
  // a section's header: the type's dot or the contractor's name, the count, what the filters hide in it; a tap folds it
  function sectionHTML(M, st, g, V) {
    const fold = !!(st.fold && st.fold[g.key]);
    return '<section class="mmGs" data-g="' + esc(g.key) + '"><button type="button" class="mmGrp" data-act="fold" data-g="' + esc(g.key) + '" aria-expanded="' + !fold + '">' +
      (g.colour ? '<i class="mmDot" style="background:' + g.colour + '"></i>' : '') + '<span class="mmGl">' + esc(g.label) + '</span><b class="mmGn">' + g.rows.length + '</b>' + hidWord(g.hidden) +
      '<span class="mmChev" aria-hidden="true">' + (fold ? '▸' : '▾') + '</span></button>' + (fold ? '' : g.rows.map(c => rowHTML(M, st, c, V)).join('')) + '</section>';
  }
  // THE FILTERS (one panel at the head of the list, folded by its button): the chips, the three choices, the three numbers
  function chipHTML(f, v, on, inner, label) {
    return '<button type="button" class="mmChip' + (on ? ' on' : '') + '" data-act="fchip" data-f="' + f + '" data-v="' + esc(v) + '" aria-pressed="' + on + '"' + (label ? ' aria-label="' + esc(label) + '"' : '') + '>' + inner + '</button>';
  }
  const capHTML = (V, f, word) => '<span class="mmCap">' + esc(word) + hidWord(V.hidden[f]) + '</span>';
  function filtersHTML(M, st, V) {
    const F = fltOf(st);
    const sel = (f, opts) => '<select class="mmFsel mmSel" data-f="' + f + '" aria-label="' + esc(FILTERS.find(x => x[0] === f)[1]) + '">' +
      opts.map(([v, w]) => '<option value="' + v + '"' + (F[f] === v ? ' selected' : '') + '>' + esc(w) + '</option>').join('') + '</select>';
    const num = (f, unit) => '<input class="mmFnum mmSel" type="number" inputmode="numeric" min="0" step="' + (f === 'payMin' ? 500 : f === 'kmMax' ? 1 : 10) + '" data-f="' + f + '" value="' + (F[f] != null ? F[f] : '') +
      '" placeholder="any" aria-label="' + esc(FILTERS.find(x => x[0] === f)[1] + (unit ? ' (' + unit + ')' : '')) + '">';
    const cell = (f, word, ctl) => '<label class="mmFc">' + capHTML(V, f, word) + ctl + '</label>';
    return '<div class="mmFlt" role="group" aria-label="filters">' +
      '<div class="mmFr">' + capHTML(V, 'type', 'Type') + '<div class="mmChips">' + TYPES.map(t => chipHTML('type', t[0], F.type.includes(t[0]), '<i class="mmDot" style="background:' + t[2] + '"></i>' + esc(t[1]))).join('') + '</div></div>' +
      '<div class="mmFr">' + capHTML(V, 'prov', 'Contractor') + '<div class="mmChips">' + M.providers.map(p => chipHTML('prov', p.id, F.prov.includes(p.id), esc(p.short), p.name)).join('') + '</div></div>' +
      '<div class="mmFr">' + capHTML(V, 'fits', 'Fits my fleet') + '<div class="mmChips">' + chipHTML('fits', '1', F.fits, '<b class="ok">✓</b> only', 'only the contracts one of your planes can land at') + '</div></div>' +
      '<div class="mmFg">' + cell('surf', 'Surface', sel('surf', SURFS)) + cell('stops', 'Stops', sel('stops', STOPS)) + cell('win', 'Window', sel('win', WINS)) + '</div>' +
      '<div class="mmFg">' + cell('payMin', 'Pay ≥', num('payMin')) + cell('kmMax', 'Km ≤', num('kmMax', 'km')) + cell('kgMax', 'Kg ≤', num('kgMax', 'kg')) + '</div></div>';
  }
  // the line over the sections: how many, in what order; with filters set, how many they hide and Clear
  function sumHTML(M, st, V) {
    return '<div class="mmSum"><span>' + (V.active ? V.shown + ' of ' + V.base + ' · <b>' + V.hiddenAll + ' hidden</b>' : V.base + (V.base === 1 ? ' contract' : ' contracts')) + ' · by ' + esc(V.order) + '</span>' +
      (V.active ? '<button type="button" class="mmClr" data-act="fclear">Clear</button>' : '') + '</div>';
  }
  // G2742 (STORY-PAGE, Q1): THE STORY'S OWN GOAL heads the list while its rails hold the generated work
  function storyHTML(M) {
    const S = M.story;
    if (!S) return '';
    return '<div class="mmStory" role="note"><span class="mmTag">The story</span><b>' + esc(S.title) + '</b>' +
      '<p>' + esc(S.brief) + '</p>' + (S.rows.length ? '<ul>' + S.rows.map(r => '<li class="' + (r.ok ? 'ok' : '') + '">' + (r.ok ? '✓ ' : '· ') + esc(r.words) + '</li>').join('') + '</ul>' : '') +
      '<p class="mmFine">The rest of the work comes ' + esc(S.held || 'later') + '.</p></div>';
  }
  function contractsListHTML(M, st) {
    const V = contractView(M, st);
    const top = storyHTML(M) + (st.fltOpen ? filtersHTML(M, st, V) : '') + (V.base ? sumHTML(M, st, V) : '');
    if (!V.base) return top + '<p class="mmEmpty">' + (st.at ? 'No contract involves ' + esc(placeName(M, st.at)) + ' yet.' : 'No work on offer yet.') + '</p>';
    if (!V.rows.length) return top + '<p class="mmEmpty">No contract passes the filters: ' + V.hiddenAll + ' hidden.</p>';
    return top + V.groups.filter(g => g.rows.length).map(g => sectionHTML(M, st, g, V)).join('');   // a section the filters empty: the summary counts it
  }
  // the head: the switch (G2440); for the contracts, the grouping (Type · Contractor), the order and the filters' button
  // (how many are set); grouped by contractor, the types' legend (by type, the sections are the legend)
  function headHTML(M, st) {
    if (listOf(st) !== 'contracts') return switchHTML(st);
    const by = groupOf(st), so = sortOf(st), n = FILTERS.filter(f => f[2](fltOf(st))).length;
    return switchHTML(st) + '<div class="mmOrd">' +
      '<div class="mmSeg" role="group" aria-label="group by">' + GROUPS.map(([id, w]) => '<button type="button" class="mmSegB' + (by === id ? ' on' : '') + '" data-act="group" data-by="' + id + '" aria-pressed="' + (by === id) + '">' + w + '</button>').join('') + '</div>' +
      '<select class="mmSort mmSel" aria-label="order by">' + SORTS.map(s => '<option value="' + s[0] + '"' + (so === s[0] ? ' selected' : '') + '>' + s[1] + '</option>').join('') + '</select>' +
      '<button type="button" class="mmFltB' + (n ? ' set' : '') + '" data-act="flt" aria-expanded="' + !!st.fltOpen + '">Filters' + (n ? ' <b>' + n + '</b>' : '') + '</button></div>' +
      (by === 'prov' ? '<div class="mmTypes" aria-label="contract types">' + TYPES.map(t => '<span><i class="mmDot" style="background:' + t[2] + '"></i>' + t[1] + '</span>').join('') + '</div>' : '');
  }
  const atHTML = (M, st) => st.at ? '<div class="mmAt"><span>At ' + esc(placeName(M, st.at)) + '</span><button type="button" class="mmAtX" data-act="atx" aria-label="show every place">✕</button></div>' : '';
  function statusHTML(M) {
    const tr = M.contracts.find(x => x.id === M.career.tracked), ch = tr ? chainOf({ stages: [{ subs: subsNow(M, tr) }] }) : [];   // the stage now
    return '<span>Wallet <b>' + (M.career.wallet != null ? fmt(M.career.wallet) : '—') + '</b></span><span>Tracking <b>' +
      (tr ? esc(tr.title) + (ch.length ? ': ' + esc(ch.map(p => (p.over ? 'over ' : '') + placeName(M, M.placeOf[p.id] || p.id)).join(' → ')) : '') : 'nothing yet') + '</b></span>';
  }
  // Track: accept and track are one gesture; tapping the tracked one again untracks it (it stays accepted)
  function act(M, id) {
    const C = M.career;
    if (C.tracked === id) C.tracked = null; else { C.tracked = id; if (!C.accepted.includes(id)) C.accepted.push(id); }
    return C;
  }

  // ---- THE SWITCH AND THE OTHER THREE LISTS (G2440 MAP-MERGE) ------------------------------------------------------
  // Contracts · Fleet · Pilots · Market at the top of the same list; each list the contracts' way: a collapsible row
  // (an icon, the title, ONE number), ONE short paragraph when opened, at most two buttons. A place tapped (or a list's
  // marker) filters every list to what stands there. st: { list, item: 'f:<slot>' | 'p:<id>' | 'm:<model>' |
  // 'u:<listing>' | 'b:<slot>', at, msg, msgOk, msgList, mopts }
  const LISTS = [['contracts', 'Contracts'], ['fleet', 'Fleet'], ['pilots', 'Pilots'], ['market', 'Market']];
  const listOf = st => (st && LISTS.some(l => l[0] === st.list)) ? st.list : 'contracts';
  const PAX_KG = 80;     // a passenger and a bag, the yardstick a payload fact uses (the cabin's station mass)
  function switchHTML(st) {
    const L = listOf(st);
    return '<div class="mmSw" role="tablist" aria-label="the lists">' + LISTS.map(([id, w]) => '<button type="button" role="tab" class="mmSwB' + (L === id ? ' on' : '') +
      '" data-act="list" data-list="' + id + '" aria-selected="' + (L === id) + '">' + w + '</button>').join('') + '</div>';
  }
  function listHTML(M, st) {
    const L = listOf(st);
    const note = st.msg && st.msgList === L ? '<p class="mmMsg' + (st.msgOk ? ' ok' : '') + '" role="status">' + esc(st.msg) + '</p>' : '';
    if (L === 'fleet') return note + fleetListHTML(M, st);
    if (L === 'pilots') return note + pilotsListHTML(M, st);
    if (L === 'market') return note + marketListHTML(M, st);
    return contractsListHTML(M, st);
  }
  // how many rows the list draws, and the word for them (the phone's handle)
  function listCount(M, st) {
    const L = listOf(st);
    if (L === 'fleet') return [fleetRows(M, st).length, 'aeroplane'];
    if (L === 'pilots') return [pilotRows(M, st).length, 'pilot'];
    if (L === 'market') { const K = MK(M); return [K ? (st.at ? 0 : K.makers.reduce((t, m) => t + m.models.length, 0)) + usedRows(M, st).length : 0, 'for sale']; }
    return [rowsOf(M, st).length, 'contract'];
  }
  const placeOfAero = (M, id) => (id && M.placeOf[id]) || null;
  // one row: the icon, the title, the number (and a mark), and when it is open ONE paragraph and its buttons
  function itemHTML(st, key, ic, title, num, body) {
    const on = st.item === key;
    return '<div class="mmItem' + (on ? ' open' : '') + '" data-key="' + esc(key) + '">' +
      '<button type="button" class="mmRow mmRowI" data-act="item" data-id="' + esc(key) + '" aria-expanded="' + on + '">' + ic +
        '<span class="mmT">' + title + '</span><span class="mmPay">' + num + '</span></button>' +
      (on ? '<div class="mmBody">' + body + '</div>' : '') + '</div>';
  }
  const icHTML = (glyph, colour, label) => '<i class="mmIc" style="background:' + esc(colour) + '" aria-label="' + esc(label) + '">' + esc(glyph) + '</i>';
  // G3800 (PLANE_THUMB; the user 4 Nov): the side profile on the Fleet and Market rows, the cards' 120 x 60; none = the row's
  // glyph. Keys: 'mine:' + the slot as stored (the rack's); 'design:' + the CONTRACT_DESIGNS id a maker's or a used row sells
  const planeIc = (key, ic) => {
    let u = null; try { u = W && W.PLANE_THUMB && W.PLANE_THUMB.get(key); } catch (e) { u = null; }
    return u ? '<img class="mmThumb" src="' + esc(u) + '" alt="" width="120" height="60" loading="lazy" decoding="async">' : ic;
  };
  const sectHTML = t => '<h3 class="mmSect">' + esc(t) + '</h3>';
  const actHTML = (word, at, sec, off) => '<button type="button" class="mmAct' + (sec ? ' sec' : '') + '" ' + at + (off ? ' disabled' : '') + '>' + esc(word) + '</button>';
  // THE FACTS A PLAYER DECIDES ON, one line (the rest stays in the garage): seats, payload, gear, range - off either
  // certificate shape (the map's: payloadKg / tasKmh / enduranceMin; a CONTRACT_DESIGNS row: bagKg / cruiseKmh / rangeKm)
  const payKg = c => c.payloadKg != null ? c.payloadKg : Math.max(0, (c.seats || 1) - 1) * PAX_KG + (c.bagKg || 0);
  const rangeOf = c => c.rangeKm != null ? c.rangeKm : (c.tasKmh && c.enduranceMin ? c.tasKmh * c.enduranceMin / 60 : null);
  function factsWord(c) {
    if (!c) return '';
    const r = rangeOf(c);
    return [c.seats + (c.seats === 1 ? ' seat' : ' seats'), fmt(payKg(c)) + ' kg payload', c.gear === 'amphibian' ? 'amphibian' : 'on ' + (c.gear || 'wheels'),
            r ? fmt(r) + ' km range' : null].filter(Boolean).join(' · ');
  }
  // a certificate (a CONTRACT_DESIGNS-shaped row) as facts (G2280; the gates' row reader)
  function certRows(c) {
    if (!c) return [];
    return [['seats', c.seats], ['payload', fmt(payKg(c)) + ' kg'], ['empty', fmt(c.emptyKg) + ' kg'], ['take-off run', fmt(c.toM) + ' m'], ['gear', c.gear],
            ['cruise', fmt(c.cruiseKmh) + ' km/h'], ['range', fmt(c.rangeKm) + ' km'], ['tank', (+c.tankL).toFixed(1) + ' L'], ['span', c.spanM + ' m'], ['ledger', fmt(c.cost)]];
  }

  // ---- FLEET: your aeroplanes where they stand (71_player_bases.js playerWhere's kinds) ------------------------------
  function whereWord(M, w) {
    if (!w || w.kind === 'none') return 'nowhere yet';
    if (w.kind === 'route') return 'flying the route ' + aeroName(M, w.a) + ' – ' + aeroName(M, w.b) + ' (end it in Storage)';
    if (w.kind === 'in') return 'in ' + (w.hw || 'the hangar at ' + aeroName(M, w.aero));   // (WS-232: was 'in the HOME hangar', 'in the w1 hangar at ...')
    return (w.kind === 'out' ? 'tied down at ' : 'away at ') + aeroName(M, w.aero);
  }
  const fleetRows = (M, st) => M.fleet.filter(f => !st.at || placeOfAero(M, f.where && f.where.aero) === st.at);
  function fleetParaHTML(M, st, f) {
    const C = f.cert, w = whereWord(M, f.where);
    return '<p>' + esc(w.charAt(0).toUpperCase() + w.slice(1)) + '.' +
      '<span class="mmRw">' + (C ? esc(factsWord(C)) + (C.tasKmh ? ' · ' + fmt(C.tasKmh) + ' km/h' : '') : 'Its certificate is not read yet: open it in the garage.') + '</span>' +
      // CERT-GATES: what the bench signed (a mission needs it: 74_ contractCertNeed)
      (f.certLine ? '<span class="mmRw">' + esc(f.certLine) + '</span>' : '') + '</p>';
  }
  function fleetListHTML(M, st) {
    const rows = fleetRows(M, st);
    if (!rows.length) return '<p class="mmEmpty">' + (st.at ? 'None of your aeroplanes is at ' + esc(placeName(M, st.at)) + '.' :
      'No aeroplanes yet: save a build in the garage' + (M.market ? ', or buy one on the Market' : '') + '.') + '</p>';
    return rows.map(f => itemHTML(st, 'f:' + f.slot, planeIc('mine:' + f.slot, icHTML('✈', '#e9dcc0', 'your aeroplane')), esc(f.name), f.cert ? fmt(payKg(f.cert)) + ' kg' : '—', fleetParaHTML(M, st, f))).join('');
  }

  // ---- PILOTS (G2290; GAME-2026-10-06.md §9): your pilots, then the 2-3 looking for work. Every word comes off the
  // record (76_pilots.js pilotsCard); nothing here decides - the career does (FLYDIY_CAREER.pilots.act) --------------
  const PILOT_COLOUR = '#8fb5d6';
  const pilotWhere = (M, p) => p.hired ? (p.route ? 'flying the route with ' + (p.plane || 'a plane') :
    p.at ? 'at ' + (p.atName || aeroName(M, p.at)) + (p.plane ? ', with ' + p.plane : '') : 'not placed yet') : 'looking for work';
  const pilotsLive = M => !!(M.source === 'career' && W && W.FLYDIY_CAREER && W.FLYDIY_CAREER.pilots);
  const pilotRows = (M, st) => (M.pilots || []).filter(p => !st.at || (p.hired && placeOfAero(M, p.at) === st.at));
  // the paragraph: the line, how they fly, the traits, where they are; then at most two buttons - Hire; or Flies next
  // (the boat home once they fly next and stand away) and Fire
  function pilotCardHTML(M, st, p) {
    if (!p) return '';
    const live = pilotsLive(M), b = [];
    const btn = (what, word, sec) => actHTML(word, 'data-act="pilot" data-pa="' + what + '" data-pid="' + esc(p.id) + '"', sec, !live);
    if (!p.hired) b.push(btn('hire', 'Hire · ' + fmt(p.signOn)));
    else if (p.route) { /* (G3260) on a route: they fly it alone until it ends */ }
    else {
      if (!p.picked) b.push(btn('pick', 'Flies next'));
      else if (p.at && p.at !== 'HOME') b.push(btn('boat', 'Takes the boat home'));
      b.push(btn('fire', 'Fire', true));
    }
    return '<p>' + esc(p.tagline) + '<span class="mmRw">Flies like: ' + esc(p.fliesLike) + '</span>' +
      '<span class="mmRw">' + esc(p.traits.map(t => t.label).join(', ')) + ' · ' + esc(pilotWhere(M, p)) + (p.hired ? '' : ' · sign-on ' + fmt(p.signOn)) + (p.wage ? ' · wage ' + fmt(p.wage) + ' a day' : '')   /* G3618: the paycheck at each day's end */ + '</span></p>' +
      '<div class="mmActs">' + b.join('') + '</div>' + (live ? '' : '<p class="mmFine">Hiring and firing come with the career (?career=1).</p>');
  }
  function pilotsListHTML(M, st) {
    if (!(M.pilots || []).length) return '<p class="mmEmpty">Pilots come with the career: the four recruits and your hired pilots are listed under ?career=1.</p>';
    const rows = pilotRows(M, st);
    if (!rows.length) return '<p class="mmEmpty">None of your pilots is at ' + esc(placeName(M, st.at)) + '.</p>';
    // G3616 (PEOPLE): the pilot's own face in the row's icon place (the initials when a pilot has none)
    const ic = p => (p.portrait ? '<img class="mmIc mmIcF" src="' + esc(p.portrait) + '" alt="" aria-label="' + (p.hired ? 'your pilot' : 'looking for work') + '" width="24" height="24" loading="lazy" decoding="async">'
      : icHTML(p.initials, PILOT_COLOUR, p.hired ? 'your pilot' : 'looking for work'));
    const row = p => itemHTML(st, 'p:' + p.id, ic(p),
      esc(p.name) + (p.picked ? ' <em>flies next</em>' : ''), p.hired ? p.flights + (p.flights === 1 ? ' flight' : ' flights') : fmt(p.signOn), pilotCardHTML(M, st, p));
    const hired = rows.filter(p => p.hired), want = rows.filter(p => !p.hired);
    return sectHTML('Your pilots') + (hired.length ? hired.map(row).join('') : '<p class="mmEmpty">Nobody on the roster: you fly yourself.</p>') +
      (st.at ? '' : sectHTML('Looking for work') + (want.length ? want.map(row).join('') : '<p class="mmEmpty">Nobody else is looking right now: the market moves as you finish contracts.</p>'));
  }

  // ---- MARKET (G2280 PROCURE; GAME-2026-10-06.md §5.1-§5.4, §R GQ2) -------------------------------------------------
  // The makers' catalogues (76_procure.js: validated builds only, factory-certified), then the used listings (seeded, at
  // most four, each standing at an aerodrome it can fly from), then the drawing board. `P` is the core's procurement
  // namespace (the page: the core bundle's globals; node: flight_core.js), `doc` the player's document (the career's
  // under ?career=1: Buy, the wallet pays; the sandbox's under ?map=1: Take, free). The options sheet folds into the
  // paragraph: the gear is the one choice made here (it decides where the aeroplane can land); every other option stays
  // in the garage. Pure: strings, no DOM.
  const USED_GLYPH = '⚑';
  function marketAdapt(P, doc, board) {
    if (!P || typeof P.procureCatalogue !== 'function') return null;
    const career = !!(doc && doc.career);
    const makers = P.procureCatalogue(doc).map(m => { const K = P.PROCURE_MAKERS[m.maker];
      return { id: m.maker, name: P.procureText(K.name), line: P.procureText(K.line), colour: K.colour, models: m.models.slice() }; });
    const used = (doc ? P.procureMarketOf(doc) : []).map(L => Object.assign({}, L, { words: P.procureUsedWords(L), cert: P.procureUsedCert(L),
      name: P.procureText(P.PROCURE_MODELS[L.model].name), colour: P.PROCURE_MAKERS[P.PROCURE_MODELS[L.model].maker].colour }));
    const sheds = (doc && doc.sheds) || {};
    // (G2744) a hangar the story still holds back (HOME before T1: `locked`) is not the player's yet
    const hangars = Object.keys(sheds).filter(id => sheds[id] && typeof sheds[id] === 'object' && !sheds[id].locked).sort((a, b) => (a === 'HOME' ? -1 : b === 'HOME' ? 1 : a < b ? -1 : 1))
      .map(id => ({ id, base: sheds[id].base, main: id === 'HOME' }));
    return { P, mode: career ? 'career' : 'sandbox', makers, used, wallet: doc ? doc.wallet : null,
             voucher: career ? Object.assign({}, doc.career.voucher) : null, hangars, econ: P.procureEconSource(),
             board: board || null };
  }
  const MK = M => M.market;
  const optsOf = (st, id) => (st.mopts && st.mopts[id]) || {};
  const sheetOf = (M, st, id) => MK(M).P.procureSheet(id, optsOf(st, id));
  const money = n => (n < 0 ? '−' : '') + fmt(Math.abs(n));
  const usedRows = (M, st) => { const K = MK(M); return K ? K.used.filter(L => !st.at || placeOfAero(M, L.aero) === st.at) : []; };
  const voucherPays = (K, S) => !!(K.voucher && !K.voucher.used && K.voucher.model === S.design && S.rows.every(r => r.cosmetic || r.vals.find(v => v.on).price === 0));
  const buyWord = (K, price, where) => K.mode === 'career' ? 'Buy' + (where ? ' where it stands' : '') + ' · ' + fmt(price) : 'Take it' + (where ? ' where it stands' : '') + ' · free in the sandbox';
  // a maker's model: who + what, the facts, the price; the gear (its one choice here); ONE button
  function modelCardHTML(M, st, id) {
    const K = MK(M), S = sheetOf(M, st, id), vch = voucherPays(K, S), price = vch ? 0 : S.price.total;
    const G = S.rows.find(r => r.row === 'gear');
    const gear = G && G.vals.length > 1 ? '<label class="mmFilter">Gear <select class="mmOptSel" data-opt="' + esc(id + ':gear') + '" aria-label="gear">' +
      G.vals.map(v => '<option value="' + esc(v.val) + '"' + (v.on ? ' selected' : '') + '>' + esc(v.word) + (v.price ? ' (' + (v.price > 0 ? '+' : '') + money(v.price) + ')' : '') + '</option>').join('') + '</select></label>' : '';
    return '<p>' + esc(S.makerName) + ': ' + esc(S.line) + '<span class="mmRw">' + esc(factsWord(S.cert)) + ' · ' + fmt(S.cert.cruiseKmh) + ' km/h</span>' +
      '<span class="mmRw">' + (vch ? 'Your voucher pays for this one (a stock ' + esc(S.name) + ').' : 'Factory-certified, ' + fmt(price) + (K.econ === 'stub' ? ' (a stand-in price book)' : '') + '.') +
      ' Delivered to the main hangar; every other option in the garage.</span></p>' + gear +
      '<div class="mmActs">' + actHTML(buyWord(K, price), 'data-act="buy" data-id="' + esc('m:' + id) + '"') + '</div>';
  }
  // a used aeroplane: the seller's line, where it stands, the facts, the price; ONE button
  function usedCardHTML(M, st, id) {
    const K = MK(M), L = K.used.find(x => x.id === id);
    if (!L) return '<p>Sold: this aeroplane is no longer for sale.</p>';
    return '<p>' + esc(L.words.seller) + '<span class="mmRw">Stands at ' + esc(aeroName(M, L.aero) + ' ' + stripWord(M.aeros[L.aero])) + '</span>' +
      '<span class="mmRw">' + esc(factsWord(L.cert)) + ' · ' + fmt(L.price) + ' (' + fmt(L.catalogue) + ' new × ' + Math.round(L.condition * 100) + (L.occasion ? ' %: an occasion, offered once' : ' % for its condition') + ')</span></p>' +
      '<div class="mmActs">' + actHTML(buyWord(K, L.price, true), 'data-act="buy" data-id="' + esc('u:' + id) + '"') + '</div>';
  }
  // THE DRAWING BOARD (§5.4, G-DESIGN): the saved builds as designs (free, shared with the sandbox) and the career's
  // airframes. A design: "Build this design" (the ledger's price); an airframe: "Save as design" (free)
  function boardHTML(M, K, st) {
    const B = K.board;
    if (!B) return '';
    let h = sectHTML('Your drawing board');
    if (B.mode === 'sandbox') return h + '<p class="mmEmpty">In the sandbox every saved design is also an aeroplane (' + B.designs.length + ' on the shelf): nothing to build or pay.</p>';
    if (!B.designs.length) return h + '<p class="mmEmpty">No designs yet: save one in the garage, and it waits here until you build it.</p>';
    for (const d of B.designs) {
      const af = B.airframes.find(a => a.slot === d.name);
      const what = d.airframe ? (af && af.modified ? 'an airframe, modified' : af && af.factory ? 'an airframe, factory-certified' : 'an airframe') : 'a design';
      h += itemHTML(st, 'b:' + d.name, planeIc('mine:' + d.name, icHTML(d.airframe ? '✈' : '✎', '#e9dcc0', what)), esc(d.name), '',
        '<p>' + (d.airframe ? 'An airframe of yours: filing it as a design keeps a copy on the board (free).' : 'A design on your board: building it makes an airframe in the main hangar, at the ledger\'s price.') + '</p>' +
        '<div class="mmActs">' + actHTML(d.airframe ? 'Save as design' : 'Build this design', 'data-board="' + (d.airframe ? 'save' : 'build') + '" data-slot="' + esc(d.name) + '"') + '</div>');
    }
    return h;
  }
  function marketListHTML(M, st) {
    const K = MK(M);
    if (!K) return '<p class="mmEmpty">The Market needs the game\'s core: open the map from the game (?map=1 or ?career=1).</p>';
    let h = '';
    if (!st.at) {
      h += sectHTML('The makers · validated designs only');
      for (const mk of K.makers) for (const id of mk.models) {
        const S = sheetOf(M, st, id);
        h += itemHTML(st, 'm:' + id, planeIc('design:' + S.design, icHTML('◆', mk.colour, mk.name)), esc(S.name), fmt(voucherPays(K, S) ? 0 : S.price.total), modelCardHTML(M, st, id));
      }
    }
    const used = usedRows(M, st);
    h += sectHTML('Used, where they stand');
    if (!used.length) h += '<p class="mmEmpty">' + (st.at ? 'Nothing for sale at ' + esc(placeName(M, st.at)) + '.' : 'Nothing for sale right now: new listings come after three more contracts.') + '</p>';
    for (const L of used) h += itemHTML(st, 'u:' + L.id, planeIc('design:' + L.design, icHTML(USED_GLYPH, L.colour, 'used')), esc(L.words.title), fmt(L.price), usedCardHTML(M, st, L.id));
    return h + (st.at ? '' : boardHTML(M, K, st));
  }
  // the used listings on the map, at their aerodrome (with the Market list)
  function marketMarkers(M, st) {
    const K = MK(M), out = [];
    if (!K || listOf(st) !== 'market') return out;
    for (const L of K.used) { const a = M.aeros[L.aero]; if (!a) continue;
      out.push({ key: 'u:' + L.id, kind: 'used', aero: L.aero, place: placeOfAero(M, L.aero), x: a.x, z: a.z, label: L.words.title, colour: L.colour, glyph: USED_GLYPH }); }
    return out;
  }
  // THE LIST'S MARKERS: your aeroplanes at their bases (Fleet), your pilots where they are (Pilots), the used listings
  // where they stand (Market); the contracts keep MAP-SIMPLE's own (the places, your planes under them)
  function listMarkers(M, st) {
    const L = listOf(st), out = [];
    if (L === 'fleet') for (const f of M.fleet) { const a = M.aeros[f.where && f.where.aero]; if (a) out.push({ key: 'f:' + f.slot, kind: 'fleet', aero: a.id, place: placeOfAero(M, a.id), x: a.x, z: a.z, label: 'your ' + f.name, colour: '#e9dcc0', glyph: '✈' }); }
    if (L === 'pilots') for (const p of (M.pilots || [])) { const a = p.hired && M.aeros[p.at]; if (a) out.push({ key: 'p:' + p.id, kind: 'pilot', aero: a.id, place: placeOfAero(M, a.id), x: a.x, z: a.z, label: p.name, colour: PILOT_COLOUR, glyph: p.initials }); }
    if (L === 'market') for (const m of marketMarkers(M, st)) out.push(m);
    return out.filter(m => m.place);
  }

  // ---- THE MAP'S OVERLAY (pure: strings over a view; the DOM half sets them) ----------------------------------------
  // G3640: a hangar - the roof's arc over the doors (the garage's own tab glyph's shape, filled)
  const GAR_ICON = '<path d="M3 11.2 12 5l9 6.2V20h-3.2v-6.4H6.2V20H3Z"/><path d="M7.4 14.8h9.2v1.4H7.4Zm0 2.6h9.2V20H7.4Z" opacity=".55"/>';
  const ICON = {
    airfield: '<path d="M12 3.5c.9 0 1.4.7 1.4 1.6v4.6l6.6 3.6v2l-6.6-1.9v3.9l2 1.5v1.6l-3.4-.9-3.4.9v-1.6l2-1.5v-3.9L4 15.3v-2l6.6-3.6V5.1c0-.9.5-1.6 1.4-1.6z"/>',
    strip: '<path d="M10.2 3h3.6l1.2 18H9z"/><path d="M12 5v2M12 9v2M12 13v2M12 17v2" stroke="#e9dcc0" stroke-width="1.2"/>',
    seaplane: '<path d="M12 4c.8 0 1.2.6 1.2 1.4v3.8l6 3v1.8l-6-1.6v3.2l1.7 1.2v1.3l-2.9-.8-2.9.8v-1.3l1.7-1.2v-3.2l-6 1.6v-1.8l6-3V5.4C10.8 4.6 11.2 4 12 4z"/><path d="M5 20.5c1.2-1 2.3-1 3.5 0s2.3 1 3.5 0 2.3-1 3.5 0 2.3 1 3.5 0" fill="none" stroke="currentColor" stroke-width="1.4"/>',
    mine: '<path d="M4.5 9.5c3.5-4 11.5-4 15 0-3.4-1.6-11.6-1.6-15 0z"/><path d="M11.2 8.2h1.6v12.3h-1.6z"/>',
    clearing: '<path d="M12 3l5 7h-3l4 6h-5v4h-2v-4H6l4-6H7z"/>',
    altiport: '<path d="M2.5 19.5l6.5-11 3.5 5.5 3-4 6 9.5z"/><path d="M8.6 9.3l1.4 2.3 1.2-1.5z" fill="#e9dcc0"/>',
  };
  const HOTICON = {
    elk: '<path d="M7 4l1 3-2 1 1 1 2-1 1 3h4l1-3 2 1 1-1-2-1 1-3-2 2-1-1-1 2h-2l-1-2-1 1zM9 12h6l1 5-1 4h-1.5l-.5-3h-2l-.5 3H9l-1-4z"/>',
    doe: '<path d="M9 5l2 3h2l2-3-1 4 1 2-1 1h-4l-1-1 1-2zM9 12h6l1 5-1 4h-1.5l-.5-3h-2l-.5 3H9l-1-4z"/>',
    bear: '<circle cx="7.5" cy="7" r="2"/><circle cx="16.5" cy="7" r="2"/><path d="M12 6c4 0 6.5 3 6.5 6.5S16 19 12 19s-6.5-3-6.5-6.5S8 6 12 6z"/>',
    orca: '<path d="M3 13c3-4 9-5 14-3l2-4 .5 5c1.5 1 2.5 2 2.5 3-4 2-12 3-19-1z"/>',
    whale: '<path d="M3 12c2-3 8-4 13-2 2 .8 3 2 3 3.5 1-1 2-2.5 3-3-.3 2-1 3.5-2.5 4.5C17 18 8 18 3 12z"/>',
    bird: '<path d="M2 10c4-1 7 0 10 3 3-3 6-4 10-3-4 1-7 3-10 7-3-4-6-6-10-7z"/>',
  };
  const SURF = { concrete: '#56524d', asphalt: '#4a4744', gravel: '#9a7650', grass: '#6f9a4a', snow: '#e8eef2', dirt: '#8a6a48' };
  const n1 = v => v.toFixed(1);
  // view: { s, tx, ty, fit, w, h } (screen px per picture px, the offset, the fit's scale, the viewport) -> { html, svg, n }
  // layers (G3523, THE MAP'S LAYER HOOK): { id: draw } - the page's window.FLYDIY_MAP_LAYERS; see 3c
  function overlayOf(M, st, pack, view, layers) {
    const s = view.s, zr = s / view.fit, mpp = pack.mpp, near = s / mpp;   // screen px per metre
    const X = x => view.tx + ((x - pack.x0) / mpp) * s, Y = z => view.ty + ((z - pack.z0) / mpp) * s;
    const bs = Math.round(clamp(10 + 9 * zr, 16, 34)), hs = Math.round(clamp(6 + 7 * zr, 14, 26));
    const n = { badges: 0, names: 0, facts: 0, pois: 0, hot: 0, rings: 0, counts: 0, runways: 0, desig: 0, routes: 0, planes: 0, marks: 0, labels: 0, held: 0, dim: 0, rlines: 0, rplanes: 0, layers: 0, garages: 0 };   // marks (G2440), labels / held (G2435), dim (G2710), rlines / rplanes (G3260), layers (G3523)
    const contractsOn = listOf(st) === 'contracts';   // (G2440) the other lists keep the tracked contract, not an open one
    let html = '', svg = '';
    // the open and the tracked contracts' places -> their type colour (the badge takes a ring)
    // (G2710 MAP-GROUP) the markers follow the filtered list: an open row the filters hide drops its ring and route; with
    // a filter set, a place none of the shown contracts involves is dimmed
    const CV = contractsOn ? contractView(M, st) : null, shown = CV ? new Set(CV.rows.map(c => c.id)) : null;
    const lit = [contractsOn && shown.has(st.open) ? st.open : null, M.career.tracked].filter(Boolean).map(id => M.contracts.find(c => c.id === id)).filter(Boolean);
    const live = {};
    if (CV && CV.active) for (const c of CV.rows) for (const q of chainOf(c)) if (M.placeOf[q.id]) live[M.placeOf[q.id]] = 1;
    const dimmed = pid => !!(CV && CV.active && !live[pid]);
    const ring = {};
    for (const c of lit) for (const p of chainOf(c)) { const pid = M.placeOf[p.id]; if (pid && !ring[pid]) ring[pid] = TYPE_COLOUR[typeOf(c)]; }
    // 1. the hotspots (from the second zoom step; the zone ring and the count closer in)
    const boxes = [];   // the labels already placed (screen boxes), so the next keeps clear
    if (zr >= LOD.hot) for (const h of M.hotspots) {
      const x = X(h.x), y = Y(h.z), rr = h.r / mpp * s, sea = h.kind === 'sea';
      if (zr >= LOD.hotRing && rr > 18) { html += '<span class="mmZone" style="left:' + n1(x) + 'px;top:' + n1(y) + 'px;width:' + n1(2 * rr) + 'px;height:' + n1(2 * rr) + 'px"></span>'; n.rings++; }
      html += '<span class="mmHot' + (sea ? ' sea' : '') + '" style="left:' + n1(x) + 'px;top:' + n1(y) + 'px;--hs:' + hs + 'px" role="img" aria-label="' + esc(h.n + ' ' + h.label) + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + (HOTICON[h.key] || HOTICON.doe) + '</svg></span>';
      n.hot++;
      if (zr >= LOD.hotRing) {   // the count beside the badge: right, else left, else below - whichever keeps clear of the others
        const t = (h.n > 1 ? h.n + ' × ' : '') + h.label, w = t.length * 6.6, hh = 16;
        const sides = [[x + hs / 2 + 4, y - hh / 2, ''], [x - hs / 2 - 4 - w, y - hh / 2, ' l'], [x - w / 2, y + hs / 2 + 2, ' b']];
        const k = sides.find(([l, tp]) => !boxes.some(o => l < o[2] && l + w > o[0] && tp < o[3] && tp + hh > o[1])) || sides[0];
        boxes.push([k[0], k[1], k[0] + w, k[1] + hh]);
        html += '<span class="mmHotN' + k[2] + '" style="left:' + n1(x) + 'px;top:' + n1(y) + 'px;--hs:' + hs + 'px">' + esc(t) + '</span>'; n.counts++;
      }
    }
    // 2. the runways at true scale, once longer than a badge (the place's tap target too)
    for (const a of Object.values(M.aeros)) {
      const lpx = a.len * near, wpx = Math.max(a.wid * near, 2);
      if (lpx < LOD.rwyPx) continue;
      const cx = X(a.x), cy = Y(a.z), ux = Math.cos(a.hdg), uy = Math.sin(a.hdg);
      const P = (p, q, L, Wd) => [cx + ux * p * L / 2 - uy * q * Wd / 2, cy + uy * p * L / 2 + ux * q * Wd / 2];
      const poly = (L, Wd, at) => '<polygon points="' + [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([p, q]) => P(p, q, L, Wd).map(n1).join(',')).join(' ') + '" ' + at + '/>';
      const line = (p1, q1, p2, q2, at, L, Wd) => { const A = P(p1, q1, L || lpx, Wd || wpx), B = P(p2, q2, L || lpx, Wd || wpx); return '<line x1="' + n1(A[0]) + '" y1="' + n1(A[1]) + '" x2="' + n1(B[0]) + '" y2="' + n1(B[1]) + '" ' + at + '/>'; };
      let g = '';
      if (a.surface.cls === 'water') {
        g += poly(lpx, wpx, 'fill="rgba(233,220,192,.10)" stroke="none"');
        g += line(-1, 0, 1, 0, 'stroke="#e9dcc0" stroke-width="2" stroke-dasharray="8 6" opacity=".9"');
        // the buoys: down both edges of the lane (every ~250 m) once they stand apart, the ends' larger; far out, the
        // two ends only, sized to the lane
        const k = Math.max(1, Math.round(a.len / 250)), edge = lpx / k >= 18, rb = clamp(lpx / 40, 1.5, 4.5);
        for (let i = 0; i <= k; i++) for (const q of (edge ? [-1, 1] : [0])) { const end = i === 0 || i === k; if (!edge && !end) continue;
          const B = P(-1 + 2 * i / k, q, lpx, wpx);
          g += '<circle cx="' + n1(B[0]) + '" cy="' + n1(B[1]) + '" r="' + n1(end ? rb : rb * 0.7) + '" fill="#d9653b" stroke="#fff" stroke-width="' + (end ? 1.5 : 1) + '"/>'; }
      } else {
        const key = a.surface.key;
        g += poly(lpx + 14, wpx + 14, 'fill="' + (key === 'concrete' || key === 'asphalt' ? 'rgba(201,190,160,.75)' : 'rgba(150,170,100,.7)') + '" stroke="none"');
        g += poly(lpx, Math.max(wpx, 4), 'fill="' + (SURF[key] || SURF.gravel) + '" stroke="#2a2622" stroke-width="1"');
        if (key === 'concrete' || key === 'asphalt') {
          g += line(-0.86, 0, 0.86, 0, 'stroke="#f4efe6" stroke-width="' + n1(Math.max(1, wpx * 0.06)) + '" stroke-dasharray="7 6"');
          for (const p of [-1, 1]) for (const q of [-0.6, -0.3, 0.3, 0.6]) g += line(p * 0.985, q, p * 0.94, q, 'stroke="#f4efe6" stroke-width="' + n1(Math.max(1, wpx * 0.08)) + '"');
        } else for (const q of [-1, 1]) g += line(-1, q * 1.05, 1, q * 1.05, 'stroke="#f4efe6" stroke-width="1.4" stroke-dasharray="2 7"');
        if (lpx > LOD.desigPx) {
          const D = designators(a);
          [-1, 1].forEach((p, i) => { const Q = P(p, 0, lpx + 34, wpx);
            g += '<text x="' + n1(Q[0]) + '" y="' + n1(Q[1] + 4) + '" text-anchor="middle" font-size="12" font-weight="700" fill="#1c1a17" stroke="#f4efe6" stroke-width="3" paint-order="stroke" font-family="IBM Plex Sans,sans-serif">' + D[i] + '</text>'; });
          n.desig += 2;
        }
      }
      svg += '<g class="mmRwy" data-place="' + esc(M.placeOf[a.id]) + '" data-rwy="' + esc(a.id) + '" role="button" aria-label="' + esc(baseName(a.name) + ': show its contracts') + '">' + g + '</g>';
      n.runways++;
    }
    // 3. the routes: the open contract's (dashed), the tracked one's (dotted)
    for (const c of lit) {
      const ch = chainOf(c).filter(p => M.aeros[p.id]);
      for (let i = 1; i < ch.length; i++) {
        const a = M.aeros[ch[i - 1].id], b = M.aeros[ch[i].id]; if (a === b) continue;
        svg += '<line class="mmRoute" x1="' + n1(X(a.x)) + '" y1="' + n1(Y(a.z)) + '" x2="' + n1(X(b.x)) + '" y2="' + n1(Y(b.z)) + '" stroke="#3b2a1a" stroke-width="' + (c.id === st.open ? 2.5 : 2) + '" stroke-dasharray="' + (c.id === st.open ? '7 5' : '3 5') + '"/>';
        n.routes++;
      }
    }
    // 3b. (G3260 ROUTES) the routes your planes fly: a solid line between the two ends, the plane on it where it is now
    for (const r of M.routes || []) {
      const a = M.aeros[r.a], b = M.aeros[r.b];
      svg += '<line class="mmRtLine" x1="' + n1(X(a.x)) + '" y1="' + n1(Y(a.z)) + '" x2="' + n1(X(b.x)) + '" y2="' + n1(Y(b.z)) + '" stroke="#1f5f7a" stroke-width="3" stroke-linecap="round" opacity=".85"/>';
      const px = X(a.x + (b.x - a.x) * r.f), py = Y(a.z + (b.z - a.z) * r.f);
      boxes.push([px - 13, py - 11, px + 13, py + 11]);
      html += '<span class="mmRtPlane" style="left:' + n1(px) + 'px;top:' + n1(py) + 'px" role="img" aria-label="' + esc(r.plane + ' on its route ' + baseName(a.name) + ' – ' + baseName(b.name) + ', flown by ' + r.pilotName) + '">✈</span>';
      n.rlines++; n.rplanes++;
    }
    // 3b'. (MISSIONS-LIVE, 13 Nov) THE MISSION'S PLACES - the open and the tracked contract's markers (73c missionMarkers):
    //     a gate its two posts and the line between them, a ring a hoop across its heading, a point its circle (true radius,
    //     at least a dot), a tie-down spot a square, a site a diamond; numbered in mission order (a rally checkpoint's split
    //     beside it: "cp2 · 32 s" - never the rally's route); the next one bright, the later ones dim, the done ones grey
    for (const c of lit) for (const m of (c.markers || [])) {
      if (m.kind === 'field') continue;
      const pts = m.kind === 'gate' && Array.isArray(m.posts) ? m.posts : (typeof m.x === 'number' && typeof m.z === 'number' ? [[m.x, m.z]] : null);
      if (!pts) continue;
      const col = m.state === 'next' ? '#e0652a' : m.state === 'done' ? '#8a8378' : '#c98a5e', op = m.state === 'done' ? 0.45 : m.state === 'later' ? 0.7 : 1;
      let g = '';
      const cx = pts.reduce((a, p) => a + X(p[0]), 0) / pts.length, cy = pts.reduce((a, p) => a + Y(p[1]), 0) / pts.length;
      if (m.kind === 'gate') {
        const A = pts[0], B = pts[1];
        g += '<line x1="' + n1(X(A[0])) + '" y1="' + n1(Y(A[1])) + '" x2="' + n1(X(B[0])) + '" y2="' + n1(Y(B[1])) + '" stroke="' + col + '" stroke-width="2"/>';
        for (const P of pts) g += '<circle cx="' + n1(X(P[0])) + '" cy="' + n1(Y(P[1])) + '" r="3.5" fill="' + col + '" stroke="#fff" stroke-width="1"/>';
      } else if (m.kind === 'ring') {
        const rr = Math.max(4, (m.r || 8) * near), a = typeof m.dir === 'number' ? m.dir * Math.PI / 180 : 0;
        const ux = Math.cos(a), uy = Math.sin(a);   // across the heading (the hoop as seen from above)
        g += '<line x1="' + n1(cx - ux * rr) + '" y1="' + n1(cy - uy * rr) + '" x2="' + n1(cx + ux * rr) + '" y2="' + n1(cy + uy * rr) + '" stroke="' + col + '" stroke-width="3" stroke-linecap="round"/>';
        g += '<circle cx="' + n1(cx) + '" cy="' + n1(cy) + '" r="' + n1(rr) + '" fill="none" stroke="' + col + '" stroke-width="1" stroke-dasharray="2 3"/>';
      } else if (m.kind === 'pt') {
        const rr = Math.max(4, (m.r || 0) * near);
        g += '<circle cx="' + n1(cx) + '" cy="' + n1(cy) + '" r="' + n1(rr) + '" fill="' + col + '" fill-opacity=".14" stroke="' + col + '" stroke-width="1.5" stroke-dasharray="' + (m.do === 'photo' ? '1 3' : '5 3') + '"/>';
      } else if (m.kind === 'spot') g += '<rect x="' + n1(cx - 4) + '" y="' + n1(cy - 4) + '" width="8" height="8" fill="' + col + '" stroke="#fff" stroke-width="1"/>';
      else if (m.kind === 'site') g += '<path d="M' + n1(cx) + ' ' + n1(cy - 6) + 'L' + n1(cx + 6) + ' ' + n1(cy) + 'L' + n1(cx) + ' ' + n1(cy + 6) + 'L' + n1(cx - 6) + ' ' + n1(cy) + 'Z" fill="' + col + '" stroke="#fff" stroke-width="1"/>';
      svg += '<g class="mmMs ' + esc(m.state || '') + '" opacity="' + op + '">' + g + '</g>';
      const t = (m.n != null ? m.n : '') + (m.split != null ? ' · ' + m.label + ' · ' + m.split + ' s' : ''), lw = t.length * 6.6 + 8;
      boxes.push([cx + 7, cy - 18, cx + 7 + lw, cy - 2]);
      html += '<span class="mmMsN' + (m.state === 'next' ? ' next' : '') + '" style="left:' + n1(cx + 7) + 'px;top:' + n1(cy - 18) + 'px;opacity:' + op + '" role="img" aria-label="' + esc('mission place ' + m.n + ': ' + (m.label || m.kind)) + '">' + esc(t) + '</span>';
      n.msMarks = (n.msMarks || 0) + 1;
    }
    // 3c. (G3523) THE LAYERS: what another part of the game draws on this map (AP-HONEST G3560s: the autopilot's route),
    //     over the routes and under the places, so a badge stays a tap. Each is draw(ctx) -> { svg?, html?, boxes? } or
    //     nothing, with ctx = { X, Y (world x / z in metres -> screen px), zr (1 = the whole island), near (screen px per
    //     metre), aeros (id -> { x, z, len, wid, hdg, name }), place (an aerodrome id -> its place's badge id) }; its boxes
    //     ([x0, y0, x1, y1], screen px) keep the labels below clear of it. A layer that throws is skipped (said once).
    if (layers) for (const id of Object.keys(layers).sort()) {
      const draw = layers[id]; if (typeof draw !== 'function') continue;
      let o = null;
      try { o = draw({ X, Y, zr, near, aeros: M.aeros, place: aid => M.placeOf[aid] || null }); }
      catch (e) { if (!layerSaid[id]) { layerSaid[id] = 1; try { console.warn('flyDiy: the map layer ' + id + ' failed -', e && e.message); } catch (e2) {} } continue; }
      if (!o) continue;
      if (typeof o.svg === 'string') svg += o.svg;
      if (typeof o.html === 'string') html += o.html;
      if (Array.isArray(o.boxes)) for (const b of o.boxes) if (b && b.length === 4) boxes.push(b);
      n.layers++;
    }
    // 4. the places of interest (mid zoom)
    // (a place of interest beside a site's badge - the lodge at the altiport, the town at its float - stands below it)
    // (G2435: a place of interest the infrastructure names - the town, the cannery - is named once, by its label below)
    const lbls = (pack.infra && pack.infra.labels) || [], claimed = lbls.map(l => l.poi).filter(Boolean);
    if (zr >= LOD.pois) for (const q of M.pois) {
      if (zr >= LOD.infraLbl && claimed.includes(q.id)) continue;
      let x = X(q.x), y = Y(q.z);
      const near0 = M.places.find(p => Math.hypot(X(p.x) - x, Y(p.z) - y) < bs + 24);
      if (near0) y = Math.max(y, Y(near0.z) + bs / 2 + 26);
      const t = q.label + (q.elev ? ' ' + fmt(q.elev) + ' m' : ''), w = t.length * 6.8;
      boxes.push([x - w / 2, y - 9, x + w / 2, y + 9]);
      html += '<span class="mmPoi" style="left:' + n1(x) + 'px;top:' + n1(y) + 'px">' + esc(t) + '</span>'; n.pois++;
    }
    // 5. every place: a badge always (a tap filters the list); its name from mid zoom (or when lit / filtered), its runway
    //    facts closer; once its runway is drawn the badge steps aside, off the runway's side
    const at = {};   // each place's badge, where it stands on the screen (your planes stand under it)
    for (const p of M.places) {
      const main = M.aeros[p.id], drawn = main.len * near >= LOD.rwyPx;
      let x = X(p.x), y = Y(p.z);
      if (drawn) {   // off the runway's side - the side away from the place's other runways
        const ux = Math.cos(main.hdg), uy = Math.sin(main.hdg), off = main.wid * near / 2 + 7 + bs / 2 + 4;
        const side = p.aeros.slice(1).reduce((t, id) => t + (-uy * (M.aeros[id].x - main.x) + ux * (M.aeros[id].z - main.z)), 0) > 0 ? -1 : 1;
        x += -uy * off * side; y += ux * off * side;
      }
      at[p.id] = [x, y];
      const col = ring[p.id], on = st.at === p.id, dim = dimmed(p.id) && !on;
      if (dim) n.dim++;
      html += '<button type="button" class="mmPl' + (main.surface.cls === 'water' ? ' water' : '') + (on ? ' on' : '') + (dim ? ' dim' : '') + '" data-place="' + esc(p.id) + '" style="left:' + n1(x) + 'px;top:' + n1(y) + 'px;--bs:' + bs + 'px" aria-label="' + esc(p.name + ', ' + KIND_WORD[p.kind] + ': show its contracts') + '" aria-pressed="' + on + '">' +
        '<i' + (col ? ' style="box-shadow:0 0 0 3px ' + col + ',0 0 0 5px #1c1a17,0 1px 4px rgba(0,0,0,.5)"' : '') + '><svg viewBox="0 0 24 24" aria-hidden="true">' + ICON[p.kind] + '</svg></i></button>';
      n.badges++;
      if (zr < LOD.names && !col && !on) continue;
      const facts = zr >= LOD.facts ? p.aeros.map(id => { const a = M.aeros[id], d = p.aeros.length > 1 ? designators(a) : null; return (d ? d.join('/') + ' ' : '') + stripWord(a); }).join(' · ') : '';
      html += '<button type="button" class="mmNm' + (dim ? ' dim' : '') + '" data-place="' + esc(p.id) + '" style="left:' + n1(x + bs / 2 + 4) + 'px;top:' + n1(y) + 'px" aria-label="' + esc(p.name + ': show its contracts') + '"><span>' + esc(p.name) + (facts ? ' <small>' + esc(facts) + '</small>' : '') + '</span></button>';
      n.names++; if (facts) n.facts++;
    }
    // 5b. (G3640 TELEPORT, the user 25 Oct: "clicking on an owned garage allows to teleport there, with whatever plane is in
    //     there") YOUR GARAGES - M.garages, FLYDIY_PLAYER.garages() read by the DOM half (Game's G3613): a hangar beside its
    //     place's badge, on the left (your planes stand under it, the name on the right); the one you are in ringed, a
    //     story-held one dim. A tap asks first, in the confirm row (goHTML) - never a jump on a stray tap
    const gby = {};
    for (const g of (M.garages || [])) { const pid = M.placeOf[g.aero]; if (pid && at[pid]) (gby[pid] = gby[pid] || []).push(g); }
    for (const pid of Object.keys(gby)) gby[pid].forEach((g, i) => {
      const gs = Math.round(bs * 0.8), x = at[pid][0] - bs / 2 - gs / 2 - 8 - i * (gs + 6), y = at[pid][1];
      boxes.push([x - gs / 2, y - gs / 2, x + gs / 2, y + gs / 2]);
      html += '<button type="button" class="mmGar' + (g.here ? ' here' : '') + (g.locked ? ' locked' : '') + (st.gar === g.id ? ' on' : '') + '" data-act="gar" data-gid="' + esc(g.id) +
        '" style="left:' + n1(x) + 'px;top:' + n1(y) + 'px;--gs:' + gs + 'px" aria-label="' + esc(g.name + (g.here ? ': you are here' : g.locked ? ': ' + g.why : ': go there')) +
        '"><i><svg viewBox="0 0 24 24" aria-hidden="true">' + GAR_ICON + '</svg></i></button>';
      n.garages++;
    });
    // 6. your planes, where they stand (the contracts list); the other lists draw their own markers instead (7.)
    //    (G3525, the 24 Oct playtest: a career lifts every saved build into its fleet, so the Cabin Strip drew seventeen
    //    icons in a row across strip 13's name) - up to PLANES_ROW side by side under the badge, centred; more than that
    //    is ONE chip with the count, the Fleet list naming them
    const fan = {};
    if (contractsOn) for (const f of M.fleet) { if (f.where && f.where.kind === 'route') continue;   // (G3260: drawn on its route, 3b)
      const a = M.aeros[f.where && f.where.aero], pid = a && M.placeOf[a.id]; if (!pid || !at[pid]) continue; (fan[pid] = fan[pid] || []).push([f, a]); }
    for (const pid of Object.keys(fan)) {
      const g = fan[pid], py = at[pid][1] + bs / 2 + 14, many = g.length > PLANES_ROW;
      if (many) {
        const px = at[pid][0], w = 20 + 8 * String(g.length).length; boxes.push([px - w / 2, py - 11, px + w / 2, py + 11]);
        html += '<span class="mmPlane many" style="left:' + n1(px) + 'px;top:' + n1(py) + 'px" role="img" aria-label="' + esc(g.length + ' of your aeroplanes at ' + placeName(M, pid)) + '">✈<b>' + g.length + '</b></span>';
        n.planes += g.length; continue;
      }
      g.forEach(([f, a], i) => {
        const px = at[pid][0] + (i - (g.length - 1) / 2) * 24; boxes.push([px - 13, py - 11, px + 13, py + 11]);
        html += '<span class="mmPlane" style="left:' + n1(px) + 'px;top:' + n1(py) + 'px" role="img" aria-label="' + esc('your ' + f.name + ', at ' + a.name) + '">✈</span>'; n.planes++;
      });
    }
    // 7. (G2440) THE LIST'S MARKERS - the places' badge style, sized to the zoom, under their place's badge side by side;
    //    a tap filters the list to that place and opens the row
    if (!contractsOn) {
      const ms = Math.round(bs * 0.9), by = {};
      for (const m of listMarkers(M, st)) if (at[m.place]) (by[m.place] = by[m.place] || []).push(m);
      for (const pid of Object.keys(by)) by[pid].forEach((m, i, g) => {
        const x = at[pid][0] + (i - (g.length - 1) / 2) * (ms + 6), y = at[pid][1] + bs / 2 + ms / 2 + 6;
        html += '<button type="button" class="mmLm ' + m.kind + (st.item === m.key ? ' on' : '') + '" data-place="' + esc(pid) + '" data-key="' + esc(m.key) + '" style="left:' + n1(x) + 'px;top:' + n1(y) + 'px;--ms:' + ms + 'px" aria-label="' +
          esc(m.label + ', at ' + placeName(M, pid) + ': show it') + '"><i style="background:' + esc(m.colour) + '">' + esc(m.glyph) + '</i></button>';
        n.marks++;
      });
    }
    // 8. (G2435) the infrastructure's names - the village, the town, the mill, the cannery, the tram - from the middle zoom,
    //    each kept clear of the badges, the names, your planes and the labels already placed: on its spot, else below, above, right or
    //    left of it; with no clear spot it waits for a closer zoom (n.held)
    if (zr >= LOD.infraLbl) {
      for (const p of M.places) { const q = at[p.id]; if (!q) continue; boxes.push([q[0] - bs / 2 - 2, q[1] - bs / 2 - 2, q[0] + bs / 2 + 2, q[1] + bs / 2 + 2]);
        if (zr >= LOD.names || ring[p.id] || st.at === p.id) { const w = p.name.length * 7.4 + 10; boxes.push([q[0] + bs / 2 + 4, q[1] - 11, q[0] + bs / 2 + 4 + w, q[1] + 11]); } }
      const SZ = { town: [11.5, 22], village: [7.6, 18], work: [7, 16], tram: [7, 16] };
      for (const l of lbls) {
        const x0 = view.tx + l.x * s, y0 = view.ty + l.y * s, sz = SZ[l.style] || SZ.work, w = l.label.length * sz[0] + 8, hh = sz[1];
        const spots = l.style === 'tram' ? [[0, -hh / 2 - 6], [0, hh / 2 + 6], [w / 2 + 14, 0], [-w / 2 - 14, 0]]   // the cable stays readable
          : [[0, 0], [0, hh + 4], [0, -hh - 4], [w / 2 + 10, 0], [-w / 2 - 10, 0], [0, 2 * hh + 8], [0, -2 * hh - 8], [w / 2 + 10, hh + 4], [-w / 2 - 10, hh + 4], [w / 2 + 10, -hh - 4], [-w / 2 - 10, -hh - 4]];
        const k = spots.find(([dx, dy]) => { const L = x0 + dx - w / 2, T = y0 + dy - hh / 2; return !boxes.some(o => L < o[2] && L + w > o[0] && T < o[3] && T + hh > o[1]); });
        if (!k) { n.held++; continue; }
        const x = x0 + k[0], y = y0 + k[1];
        boxes.push([x - w / 2, y - hh / 2, x + w / 2, y + hh / 2]);
        html += '<span class="mmLbl ' + esc(l.style) + '" style="left:' + n1(x) + 'px;top:' + n1(y) + 'px">' + esc(l.label) + '</span>'; n.labels++;
      }
    }
    return { html, svg, n, zr, bs, hs };
  }


  // ---- (G2435) THE INFRASTRUCTURE (pure: the inner SVG of a group the DOM half places at translate(tx, ty) scale(s), so
  // it is in PICTURE px; a pan only moves the group, a zoom step rebuilds it). Widths are screen px divided by s. -------
  const INK = { zone: { residential: ['#ffc46b', '#b23a16', 0.42], commercial: ['#ff9a5c', '#9c2410', 0.46], harbour: ['#5cc3f0', '#0f4f70', 0.36],
                        industrial: ['#c7a2e8', '#4a2c6a', 0.4], park: ['#9be06a', '#2c6a1c', 0.4] },
                road: { main: ['#ffcf5a', '#4a280e'], paved: ['#fff4d8', '#5a3418'], gravel: ['#f3d29a', '#73502a'], track: ['#4a280e'] },
                house: ['#b8432a', '#922c1e', '#6a3a1e', '#5d4a72', '#3f7a2a'], bldg: '#7a2616', deck: '#e2bf7e', rock: '#8e877c', field: '#79c055',
                cable: '#24170c', paper: '#fff3da' };
  const HOUSE_M = [[11, 8], [15, 11], [13, 9], [18, 12], [12, 9]];   // a house's block (m) by its plot's kind: residential, commercial, harbour, industrial, park
  const pts = str => str.split(' ').map(q => q.split(',').map(Number));
  const n2 = v => String(Math.round(v * 100) / 100);
  // a rotated rectangle (centre, sides, degrees) as a path's subpath
  function rectPath(cx, cy, L, Wd, deg) {
    const a = deg * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a), hl = L / 2, hw = Wd / 2;
    const P = [[hl, hw], [hl, -hw], [-hl, -hw], [-hl, hw]].map(([p, q]) => n2(cx + ux * p - uy * q) + ' ' + n2(cy + uy * p + ux * q));
    return 'M' + P.join('L') + 'Z';
  }
  function infraOf(pack, view) {
    const I = pack && pack.infra, n = { zones: 0, roads: 0, main: 0, tracks: 0, houses: 0, sites: 0, links: 0, stations: 0, band: -1 };
    if (!I) return { svg: '', n };
    const s = view.s, zr = s / view.fit, u = 1 / s, mpp = pack.mpp;
    if (zr < LOD.infra) return { svg: '', n };
    let svg = '';
    // 1. the settlements and their kin: a tint, an inked edge (the village, the town warm; harbour, industry, parks their own)
    //    - a light wash of the kind's colour under a hand-drawn hatch of its ink (the old maps' built-up areas)
    let defs = '';
    for (const kind of Object.keys(INK.zone)) {
      const k = INK.zone[kind], g = 6 * u;
      defs += '<pattern id="mmHz-' + kind + '" patternUnits="userSpaceOnUse" width="' + n2(g) + '" height="' + n2(g) + '" patternTransform="rotate(' + (kind === 'harbour' ? -45 : 45) + ')">' +
        '<rect width="' + n2(g) + '" height="' + n2(g) + '" fill="' + k[0] + '" fill-opacity="' + k[2] + '"/><line x1="0" y1="0" x2="0" y2="' + n2(g) + '" stroke="' + k[1] + '" stroke-opacity=".5" stroke-width="' + n2(1.1 * u) + '"/></pattern>';
    }
    svg += '<defs>' + defs + '</defs>';
    for (const z of I.zones) {
      const k = INK.zone[z.kind]; if (!k) continue;
      svg += '<polygon class="mmInfZ ' + z.kind + '" points="' + z.p + '" fill="url(#mmHz-' + z.kind + ')" stroke="' + k[1] + '" stroke-opacity=".8" stroke-width="' + n2(1.4 * u) + '" stroke-dasharray="' + n2(6 * u) + ' ' + n2(3 * u) + '" stroke-linejoin="round"/>';
      n.zones++;
    }
    // 2. the roads: a cased line - the darker edge, then the light core over it - wide by class and zoom (and never
    //    thinner than the road itself once close); tracks a dashed ink line. The tracks first, the main roads on top.
    const band = zr < LOD.infraBand[0] ? 0 : zr < LOD.infraBand[1] ? 1 : 2; n.band = band;
    const rank = r => r.cls === 'track' ? 0 : r.cls === 'gravel' ? 1 : r.main ? 3 : 2;
    const roads = I.roads.filter(r => zr >= LOD.infraAll || r.main).sort((a, b) => rank(a) - rank(b));
    // the core's screen width: the main roads bold (ochre), the minor ones a thread that never fills a town's blocks
    const coreOf = r => r.main ? clamp(1.5 + 0.35 * zr, 2, 4.4) : clamp(0.7 + 0.2 * zr, 1, 2.2), edgeOf = r => clamp(0.4 + 0.1 * zr, 0.6, 1.1) * (r.main ? 1.2 : 1);
    let edges = '', cores = '';
    for (const r of roads) {
      const P = r.p[band], tru = r.w / mpp * s;
      if (r.cls === 'track') {
        const w = Math.max(clamp(1 + 0.15 * zr, 1.2, 2), tru);
        edges += '<polyline points="' + P + '" stroke="' + INK.road.track[0] + '" stroke-width="' + n2(w * u) + '" stroke-dasharray="' + n2(5 * u) + ' ' + n2(3.5 * u) + '"/>';
        n.tracks++; n.roads++; continue;
      }
      const k = r.main && r.cls === 'paved' ? INK.road.main : INK.road[r.cls] || INK.road.paved;
      const core = Math.max(coreOf(r), tru), edge = core + 2 * edgeOf(r);
      edges += '<polyline points="' + P + '" stroke="' + k[1] + '" stroke-width="' + n2(edge * u) + '"/>';
      cores += '<polyline points="' + P + '" stroke="' + k[0] + '" stroke-width="' + n2(core * u) + '"/>';
      n.roads++; if (r.main) n.main++;
    }
    svg += '<g class="mmInfR" fill="none" stroke-linecap="round" stroke-linejoin="round">' + edges + cores + '</g>';
    // 3. closer in: every house (a block on its plot, along its frontage; never under ~2.5 screen px) and every site's
    //    footprint (buildings in ink, decks and floats in plank, breakwaters in stone, the ball park in grass)
    if (zr >= LOD.infraBldg) {
      const hp = ['', '', '', '', ''], minPx = 4.2 * u;
      for (const h of I.houses ? I.houses.split(' ') : []) {
        const [x, y, a, k] = h.split(',').map(Number), m = HOUSE_M[k] || HOUSE_M[0];
        const L = Math.max(m[0] / mpp, minPx), Wd = Math.max(m[1] / mpp, minPx * 0.75);
        hp[k] += rectPath(x, y, L, Wd, a); n.houses++;
      }
      hp.forEach((d, k) => { if (d) svg += '<path class="mmInfH" d="' + d + '" fill="' + INK.house[k] + '" stroke="#3a1206" stroke-width="' + n2(0.7 * u) + '" stroke-linejoin="round"/>'; });
      const sp = { bldg: '', deck: '', rock: '', field: '' };
      for (const it of I.sites) {
        const [x, y, L, Wd, a] = it.r.split(',').map(Number);
        const cls = /^marine\/breakwater/.test(it.key) ? 'rock' : /^marine\//.test(it.key) ? 'deck' : /^sport\//.test(it.key) ? 'field' : 'bldg';
        sp[cls] += rectPath(x, y, Math.max(L / mpp, 3 * u), Math.max(Wd / mpp, 2 * u), a); n.sites++;
      }
      for (const c of ['field', 'deck', 'rock', 'bldg']) if (sp[c]) svg += '<path class="mmInfS ' + c + '" d="' + sp[c] + '" fill="' + INK[c] + '" stroke="' + (c === 'bldg' ? INK.paper : '#4a280e') + '" stroke-width="' + n2((c === 'bldg' ? 0.8 : 0.6) * u) + '" stroke-linejoin="round"/>';
    }
    // 4. the tramway: the cable in ink with its ticks across it (the old maps' aerial ropeway), its two stations
    for (const L of I.links || []) {
      const [A, B] = pts(L.p), S = pts(L.st), dx = B[0] - A[0], dy = B[1] - A[1], len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
      let d = 'M' + A[0] + ' ' + A[1] + 'L' + B[0] + ' ' + B[1];
      const step = 14 * u, k = Math.max(1, Math.floor(len / step)), t = 4 * u;
      for (let i = 1; i < k; i++) { const cx = A[0] + dx * i / k, cy = A[1] + dy * i / k; d += 'M' + n2(cx - uy * t) + ' ' + n2(cy + ux * t) + 'L' + n2(cx + uy * t) + ' ' + n2(cy - ux * t); }
      svg += '<path class="mmInfL" d="' + d + '" fill="none" stroke="' + INK.paper + '" stroke-width="' + n2(3.6 * u) + '" stroke-linecap="round" opacity=".7"/>' +
             '<path class="mmInfL" d="' + d + '" fill="none" stroke="' + INK.cable + '" stroke-width="' + n2(1.6 * u) + '" stroke-linecap="round"/>';
      const q = clamp(3 + 1.5 * zr, 6, 12) * u;
      for (const p of S) { svg += '<rect class="mmInfSt" x="' + n2(p[0] - q / 2) + '" y="' + n2(p[1] - q / 2) + '" width="' + n2(q) + '" height="' + n2(q) + '" fill="' + INK.cable + '" stroke="' + INK.paper + '" stroke-width="' + n2(1.2 * u) + '"/>'; n.stations++; }
      n.links++;
    }
    return { svg, n };
  }

  // ---- THE PAINTING'S EDGE (G2730-G2734, MAP-EDGE; the user, 12 Oct: "the borders of the map not being exactly the blue
  // of the background ... sample the colors at the edge of the map and softly blend them with the background") ----------
  // The painting's sea is not one blue along its sides, so on a flat background its rectangle showed. ONCE, when the
  // painting has loaded: a downscaled copy of it, its EDGE sampled as a ring (the outer ~0.3-1.5 %, EDGE.seg segments a
  // side, each corner the mean of its two sides' end segments), the segments joined linearly along each side; then ONE
  // small canvas (a texel = EDGE.texel picture px) that the stage carries with the painting (the same transform):
  //   OUTSIDE the painting: the edge clamped outward (a side's colour runs straight out, a corner's radially), fading
  //     into the page's background over EDGE.fade of the map's longer side by a smoothstep, a half-level dither through
  //     the ramp (none at its two ends): at the fade's end and beyond, the page's colour EXACTLY (art.edge) - no second
  //     seam; past the canvas the page itself, the same colour.
  //   OVER the painting's outer EDGE.rim: the same edge colours, opaque at the painting's border and transparent EDGE.rim
  //     in (a smoothstep), so the painting's own last waves dissolve into the band instead of meeting it at a line;
  //     inside that, nothing (the painting untouched).
  // The colours carry the painting's look (EDGE.look: the img's CSS filter, saturate then contrast in sRGB as the
  // filter functions are, so both sides of the border are the same colour on screen). Pure: edgeRing, edgeBake.
  const EDGE = { seg: 48, band: [0.003, 0.015], fade: 0.14, rim: 0.015, texel: 8, look: { sat: 1.08, con: 1.02 } };
  const ART_FILTER = 'saturate(' + EDGE.look.sat + ') contrast(' + EDGE.look.con + ')';
  const hexRGB = h => { const m = /^#?([0-9a-f]{6})$/i.exec(String(h || '').trim()); const v = m ? parseInt(m[1], 16) : 0x9db6c2; return [v >> 16 & 255, v >> 8 & 255, v & 255]; };
  // the img's filter on one colour (the CSS filter functions' matrices, each clamped)
  function lookOf(c, L) {
    const s = L.sat, k = L.con, cl = v => clamp(v, 0, 255), [r, g, b] = c;
    const sr = cl((0.213 + 0.787 * s) * r + (0.715 - 0.715 * s) * g + (0.072 - 0.072 * s) * b),
          sg = cl((0.213 - 0.213 * s) * r + (0.715 + 0.285 * s) * g + (0.072 - 0.072 * s) * b),
          sb = cl((0.213 - 0.213 * s) * r + (0.715 - 0.715 * s) * g + (0.072 + 0.928 * s) * b);
    return [sr, sg, sb].map(v => cl((v - 127.5) * k + 127.5));
  }
  // the ring: { top, bottom (left to right), left, right (top to bottom) } - EDGE.seg mean colours a side, the look applied
  function edgeRing(img, o) {
    o = Object.assign({}, EDGE, o || {});
    const { data, width: W0, height: H0 } = img, N = o.seg, L = Math.max(W0, H0);
    const d0 = Math.floor(o.band[0] * L), d1 = Math.max(d0 + 1, Math.round(o.band[1] * L));
    const mean = (x0, x1, y0, y1) => { const s = [0, 0, 0]; let n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * W0 + x) * 4; s[0] += data[i]; s[1] += data[i + 1]; s[2] += data[i + 2]; n++; } return lookOf(s.map(v => v / Math.max(1, n)), o.look); };
    const cut = (len, k) => [Math.floor(k * len / N), Math.max(Math.floor(k * len / N) + 1, Math.floor((k + 1) * len / N))];
    const R = { top: [], bottom: [], left: [], right: [] };
    for (let k = 0; k < N; k++) {
      const [a, b] = cut(W0, k), [c, e] = cut(H0, k);
      R.top.push(mean(a, b, d0, d1)); R.bottom.push(mean(a, b, H0 - d1, H0 - d0));
      R.left.push(mean(d0, d1, c, e)); R.right.push(mean(W0 - d1, W0 - d0, c, e));
    }
    return R;
  }
  // the canvas: w x h the painting (its px), page the background's colour; returns the texels (RGBA) and where they sit
  // (the canvas spans -m .. w + m, -m .. h + m in the painting's px)
  function edgeBake(R, w, h, page, o) {
    o = Object.assign({}, EDGE, o || {});
    const N = o.seg, F = o.fade * Math.max(w, h), RIM = o.rim * Math.max(w, h), m = F + 2 * o.texel;
    const cw = Math.round((w + 2 * m) / o.texel), ch = Math.round((h + 2 * m) / o.texel), sx = (w + 2 * m) / cw, sy = (h + 2 * m) / ch;
    const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const ss = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
    // each corner the mean of its two sides' end segments; a side's colour at u: through its ends' corners and the
    // segments' centres, linear between
    const tl = mix(R.top[0], R.left[0], 0.5), tr = mix(R.top[N - 1], R.right[0], 0.5), bl = mix(R.bottom[0], R.left[N - 1], 0.5), br = mix(R.bottom[N - 1], R.right[N - 1], 0.5);
    const side = (S, c0, c1, len) => u => {
      const f = u / len * N - 0.5;
      if (f <= 0) return mix(c0, S[0], clamp((f + 0.5) * 2, 0, 1));
      if (f >= N - 1) return mix(S[N - 1], c1, clamp((f - (N - 1)) * 2, 0, 1));
      const k = Math.floor(f); return mix(S[k], S[k + 1], f - k);
    };
    const B = { top: side(R.top, tl, tr, w), bottom: side(R.bottom, bl, br, w), left: side(R.left, tl, bl, h), right: side(R.right, tr, br, h) };
    // the four sides' colours per texel column / row (a texel outside the span clamps to the corner's)
    const X = new Float64Array(cw), Y = new Float64Array(ch), tab = (n, f, pos) => { const T = new Float64Array(n * 3); for (let i = 0; i < n; i++) T.set(f(pos[i]), i * 3); return T; };
    for (let i = 0; i < cw; i++) X[i] = (i + 0.5) * sx - m;
    for (let j = 0; j < ch; j++) Y[j] = (j + 0.5) * sy - m;
    const cx = X.map(x => clamp(x, 0, w)), cy = Y.map(y => clamp(y, 0, h));
    const T = { top: tab(cw, B.top, cx), bottom: tab(cw, B.bottom, cx), left: tab(ch, B.left, cy), right: tab(ch, B.right, cy) };
    const data = new Uint8ClampedArray(cw * ch * 4);
    let seed = 0x2730;
    const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296 - 0.5; };
    // the painting's inside past the rim stays clear: its rows jump from the left rim to the right one
    let iLo = 0, iHi = cw - 1;
    while (iLo < cw && X[iLo] < RIM) iLo++;
    while (iHi >= 0 && X[iHi] > w - RIM) iHi--;
    for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
      if (i === iLo && iHi >= iLo && Y[j] >= RIM && Y[j] <= h - RIM) i = iHi + 1;
      const x = X[i], y = Y[j], p = (j * cw + i) * 4;
      if (x < 0 || x > w || y < 0 || y > h) {
        // OUTSIDE: the nearest point of the painting's border, its colour, faded by the distance
        const ex = x - cx[i], ey = y - cy[j], t = ss(Math.sqrt(ex * ex + ey * ey) / F);
        data[p + 3] = 255;
        if (t >= 1) { data[p] = page[0]; data[p + 1] = page[1]; data[p + 2] = page[2]; continue; }
        const S = y < 0 ? T.top : y > h ? T.bottom : x < 0 ? T.left : T.right, k = (y < 0 || y > h ? i : j) * 3, dz = 4 * t * (1 - t);
        data[p] = S[k] + (page[0] - S[k]) * t + rnd() * dz;
        data[p + 1] = S[k + 1] + (page[1] - S[k + 1]) * t + rnd() * dz;
        data[p + 2] = S[k + 2] + (page[2] - S[k + 2]) * t + rnd() * dz;
        continue;
      }
      // OVER THE RIM: the sides within EDGE.rim weighted by their nearness, opaque at the border, clear EDGE.rim in
      const dmin = Math.min(y, h - y, x, w - x);
      if (dmin >= RIM) continue;
      const qT = y < RIM ? (1 - y / RIM) ** 2 : 0, qB = h - y < RIM ? (1 - (h - y) / RIM) ** 2 : 0, qL = x < RIM ? (1 - x / RIM) ** 2 : 0, qR = w - x < RIM ? (1 - (w - x) / RIM) ** 2 : 0;
      const sw = qT + qB + qL + qR, a3 = i * 3, b3 = j * 3;
      for (let c = 0; c < 3; c++) data[p + c] = (T.top[a3 + c] * qT + T.bottom[a3 + c] * qB + T.left[b3 + c] * qL + T.right[b3 + c] * qR) / sw;
      data[p + 3] = 255 * (1 - ss(dmin / RIM));
    }
    return { cw, ch, m, F, RIM, data, page: page.slice() };
  }

  // THE BAKE OFF THE MAIN THREAD: a worker built from these same functions (their own source, one file): it fetches the
  // painting (the cache the img just filled), decodes and downscales it (an ImageBitmap), reads the copy (an
  // OffscreenCanvas), rings and bakes, puts the texels on a canvas of its own and hands that picture back (an
  // ImageBitmap, transferred): the page only shows it (a bitmaprenderer: no raster work on the main thread)
  const edgeWorkerSrc = () => '"use strict";\nconst EDGE = ' + JSON.stringify(EDGE) + ';\nconst clamp = ' + clamp + ';\n' + lookOf + '\n' + edgeRing + '\n' + edgeBake + '\n' +
    'onmessage = async e => {\n  const { url, sw, sh, w, h, page } = e.data;\n  try {\n' +
    '    const t0 = performance.now(), b = await (await fetch(url)).blob();\n' +
    '    const bm = await createImageBitmap(b, { resizeWidth: sw, resizeHeight: sh, resizeQuality: "high" });\n' +
    '    const c = new OffscreenCanvas(sw, sh), g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(bm, 0, 0); bm.close();\n' +
    '    const E = edgeBake(edgeRing(g.getImageData(0, 0, sw, sh)), w, h, page);\n' +
    '    const o = new OffscreenCanvas(E.cw, E.ch); o.getContext("2d", { willReadFrequently: true }).putImageData(new ImageData(E.data, E.cw, E.ch), 0, 0);\n' +
    '    const bmp = o.transferToImageBitmap(); delete E.data;\n' +
    '    postMessage({ E, bmp, ms: performance.now() - t0 }, [bmp]);\n' +
    '  } catch (err) { postMessage({ err: String((err && err.message) || err) }); }\n};\n';

  const CORE = { TYPES, LOD, infraOf, mapAdapt, whereOf, placesOf, designators, stripWord, typeOf, payOf, chainOf, routeWord, involves, allows, fleetGears, markOf,
                 rowsOf, listHTML, paraHTML, headHTML, atHTML, statusHTML, act, overlayOf, subsNow, subsAll, ZOOM_MAX, ZOOM_ABS,
                 // G2440 (MAP-MERGE): the switch and the other three lists; G2280 (PROCURE) and G2290 (PILOTS)'s pure exports kept
                 LISTS, PAX_KG, listOf, switchHTML, contractsListHTML, listCount, listMarkers, factsWord, whereWord, fleetListHTML, fleetParaHTML,
                 marketAdapt, marketListHTML, modelCardHTML, usedCardHTML, marketMarkers, certRows, pilotsListHTML, pilotCardHTML,
                 // G2710 (MAP-GROUP): the grouping, the order, the filters - the view the list renders
                 GROUPS, SORTS, FILTERS, SURFS, STOPS, WINS, FLT0, fltOf, groupOf, sortOf, sectionsOf, contractView, endsOf, kmOfC, stopsOf, loadOf, surfOf, winOf,
                 filtersHTML, sectionHTML, sumHTML, rowHTML,
                 // G2730 (MAP-EDGE): the painting's edge, sampled and extended into the page's colour
                 EDGE, ART_FILTER, hexRGB, lookOf, edgeRing, edgeBake, edgeWorkerSrc };
  if (typeof module !== 'undefined' && module.exports) module.exports = CORE;
  if (!W || !W.document) return;

  // =================================================================================================================
  // THE DOM HALF
  // =================================================================================================================
  const D = W.document;
  // THE ONE SOURCE LINE (G2320): the real record - the page's dev career (?career=1: FLYDIY_CAREER.record(), the
  // career document through careerMapRecord), else a NEW career's offers in memory (careerNew; nothing is saved);
  // ?mapsrc=fixture (or a page without the career core) reads the fixture
  const fixture = () => fetch((W.FLYDIY_MAP_SRC && W.FLYDIY_MAP_SRC.fixture) || 'tools/fixtures/contracts_sample.json').then(r => r.json());
  const MAP_SOURCE = () => /[?&]mapsrc=fixture(&|$)/.test((W.location && W.location.search) || '') ? fixture()
    : W.FLYDIY_CAREER && W.FLYDIY_CAREER.record ? Promise.resolve().then(() => W.FLYDIY_CAREER.record())
    : (typeof careerMapRecord === 'function' && typeof careerNew === 'function') ? Promise.resolve().then(() => careerMapRecord(careerNew({ id: 'preview', seed: 'dev' }), null, {}))
    : fixture();

  // ONE LOOK: THE GARAGE'S (G2445 MAP-STYLE, GAME-2026-10-06.md §R.3; the user: "does the UI of the map take the same
  // styling as the sliders in the garage? They should", and the left menu's font on the map too). The palette is the
  // workshop's `--ed-*` tokens, declared ONCE in editor.css on `:is(#wsUI, #edView, #mapScreen)` - read here, never
  // restated. The controls are the garage's rules at touch size: the primary verb is `.verb.pri` (the accent), the
  // others `.verb` (--ed-btn-bg / --ed-btn-bd), the switch the DESIGN / SHAPE / FINISH segmented control (#edViewTabs),
  // the selects the rows' select. IBM Plex Sans UPRIGHT everywhere, the labels drawn on the map included: the hierarchy
  // by weight and size (the town over the village over a works), never by slant. What stays the map's own: the
  // contract TYPE colours (inline, TYPES), the painting's edge (pack.art.edge), the badges' icons and type rings, the
  // hotspots' greens and blues, MAP-INFRA's inks (INK) - they are the map, not the UI.
  const CSS = `
#mapScreen{position:fixed;inset:0;z-index:2147483000;display:grid;grid-template-columns:370px 1fr;grid-template-rows:1fr auto;background:var(--ed-board);color:var(--ed-ink);font:400 14px/1.5 'IBM Plex Sans',ui-sans-serif,system-ui,sans-serif;font-style:normal;font-variant-numeric:tabular-nums}
#mapScreen *{box-sizing:border-box}
#mapScreen em,#mapScreen i,#mapScreen small{font-style:normal}
#mapScreen button{font:inherit;color:inherit;background:none;border:0;margin:0;padding:0;border-radius:0;box-shadow:none;min-width:0;text-transform:none;letter-spacing:normal;backdrop-filter:none;-webkit-backdrop-filter:none;transition:none;transform:none;cursor:pointer;text-align:left}
#mapScreen button:focus-visible,#mapScreen select:focus-visible{outline:2px solid var(--ed-acc);outline-offset:-2px}
#mapScreen .mmSide{border-right:1px solid var(--ed-hair);background:var(--ed-panel);display:flex;flex-direction:column;min-height:0}
#mapScreen .mmHead{padding:6px 8px 12px 16px;display:grid;gap:10px;border-bottom:1px solid var(--ed-hair)}
#mapScreen .mmTitle{display:flex;align-items:center;justify-content:space-between}
#mapScreen .mmTitle h1{margin:0;font:600 12px/1 'IBM Plex Sans';letter-spacing:.16em;text-transform:uppercase;color:var(--ed-faint)}
#mapScreen .mmClose{min-width:48px;height:48px;border-radius:8px;text-align:center;font-size:18px;color:var(--ed-dim);background:var(--ed-btn-bg);border:1px solid var(--ed-btn-bd)}
#mapScreen .mmTypes{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:12.5px;color:var(--ed-dim)}
#mapScreen .mmTypes span{display:inline-flex;align-items:center;gap:6px}
#mapScreen .mmFilter{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--ed-dim)}
#mapScreen select option{background:var(--ed-panel);color:var(--ed-ink)}
#mapScreen .mmDot{width:9px;height:9px;border-radius:50%;display:inline-block;flex:none}
#mapScreen .mmAt{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 8px 0 16px;background:var(--ed-acc-soft);border-bottom:1px solid var(--ed-hair);font-size:13px}
#mapScreen .mmAtX{font-weight:500;font-size:15px;color:var(--ed-dim);background:var(--ed-btn-bg);border:1px solid var(--ed-btn-bd);border-radius:7px;min-width:48px;min-height:48px;text-align:center}
#mapScreen .mmList{overflow-y:auto;flex:1;touch-action:pan-y;overscroll-behavior:contain}
#mapScreen .mmEmpty{margin:0;padding:16px;color:var(--ed-dim)}
#mapScreen .mmItem{border-bottom:1px solid var(--ed-hair)}
#mapScreen .mmRow{width:100%;display:grid;grid-template-columns:10px 1fr auto 18px;gap:10px;align-items:center;padding:10px 16px 10px 14px;min-height:48px;border-left:2px solid transparent}
#mapScreen .mmItem.open .mmRow{background:var(--ed-acc-soft);border-left-color:var(--ed-acc)}
#mapScreen .mmRow:has(.mmFace){grid-template-columns:10px 40px 1fr auto 18px}
#mapScreen .mmFace{width:40px;height:40px;border-radius:50%;object-fit:cover;object-position:50% 25%;background:var(--ed-hair)}
#mapScreen .mmWho{display:flex;gap:14px;align-items:center}
#mapScreen .mmFaceBig{width:120px;height:120px;flex:none;border-radius:12px;object-fit:cover;object-position:50% 25%;background:var(--ed-hair)}
#mapScreen .mmWho span{display:grid;gap:2px;color:var(--ed-dim);font-size:13px}
#mapScreen .mmWho b{color:var(--ed-ink);font-size:16px;font-weight:600}
#mapScreen .mmT{font-weight:500;min-width:0}
#mapScreen .mmT em{color:var(--ed-acc)}
#mapScreen .mmPay{font-variant-numeric:tabular-nums}
#mapScreen .mmMark{text-align:center;font-weight:600}
#mapScreen .ok{color:var(--ed-acc)} #mapScreen .no{color:var(--ed-bad)}
#mapScreen .mmBody{display:grid;gap:12px;padding:2px 16px 16px 36px;background:var(--ed-acc-soft)}
#mapScreen .mmBody p{margin:0;max-width:42ch;font-size:13.5px;line-height:1.55}
#mapScreen .mmRw{display:block;margin-top:6px;font-size:12.5px;color:var(--ed-dim);font-variant-numeric:tabular-nums}
#mapScreen .mmWhy{display:block;margin-top:6px;color:var(--ed-bad)}
#mapScreen .mmTrack{justify-self:start;font:600 12px/1 'IBM Plex Sans';letter-spacing:.1em;text-transform:uppercase;color:var(--ed-acc-ink);background:var(--ed-acc);border:1px solid var(--ed-acc);border-radius:8px;padding:0 18px;min-height:48px;text-align:center}
#mapScreen .mmTrack.on{font-weight:500;color:var(--ed-ink);background:var(--ed-btn-bg);border-color:var(--ed-btn-bd)}
#mapScreen .mmMap{position:relative;overflow:hidden;touch-action:none;cursor:grab;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
#mapScreen .mmMap.drag{cursor:grabbing}
#mapScreen .mmMap img,#mapScreen .mmMap svg{-webkit-user-drag:none;user-select:none}
#mapScreen .mmStage{position:absolute;left:0;top:0;transform-origin:0 0;will-change:transform}
#mapScreen .mmStage img{display:block;pointer-events:none;filter:${ART_FILTER}}
#mapScreen .mmStage .mmEdge{position:absolute;display:none;pointer-events:none}
#mapScreen .mmOv{position:absolute;inset:0;pointer-events:none}
#mapScreen .mmOv>svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
#mapScreen .mmRwy{pointer-events:auto;cursor:pointer}
#mapScreen .mmPl{position:absolute;width:48px;height:48px;margin:-24px 0 0 -24px;pointer-events:auto;display:grid;place-items:center}
#mapScreen .mmPl i{width:var(--bs,30px);height:var(--bs,30px);border-radius:50%;display:grid;place-items:center;background:var(--ed-acc);color:var(--ed-acc-ink);border:1.5px solid var(--ed-acc-ink);box-shadow:0 1px 3px rgba(0,0,0,.45)}
#mapScreen .mmPl.water i{color:#1d5f86}
#mapScreen .mmPl.on i{box-shadow:0 0 0 3px var(--ed-acc),0 0 0 4.5px var(--ed-acc-ink),0 1px 3px rgba(0,0,0,.45) !important}
#mapScreen .mmPl svg{width:66%;height:66%;fill:currentColor;display:block}
#mapScreen .mmNm{position:absolute;min-height:48px;margin-top:-24px;display:flex;align-items:center;pointer-events:auto;white-space:nowrap}
#mapScreen .mmNm span{font:600 13px/1.2 'IBM Plex Sans';color:var(--ed-ink);background:var(--ed-plate);border:1px solid var(--ed-border);padding:2px 7px;border-radius:5px}
#mapScreen .mmNm small{font:400 11.5px 'IBM Plex Sans';color:var(--ed-dim)}
#mapScreen .mmPoi{position:absolute;transform:translate(-50%,-50%);font:500 12.5px/1.2 'IBM Plex Sans';color:var(--ed-acc-ink);text-shadow:0 0 3px var(--ed-ink),0 0 3px var(--ed-ink),0 0 1px var(--ed-ink);white-space:nowrap;pointer-events:none}
#mapScreen .mmInfra{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}
#mapScreen .mmInfra *{pointer-events:none}
#mapScreen .mmLbl{position:absolute;transform:translate(-50%,-50%);font:500 12.5px/1.2 'IBM Plex Sans';color:var(--ed-acc-ink);text-shadow:0 0 3px var(--ed-ink),0 0 3px var(--ed-ink),0 0 1px var(--ed-ink);white-space:nowrap;pointer-events:none}
#mapScreen .mmLbl.town{font:700 16px/1.2 'IBM Plex Sans';text-transform:uppercase;letter-spacing:.16em}
#mapScreen .mmLbl.village{font:600 14px/1.2 'IBM Plex Sans';letter-spacing:.04em}
#mapScreen .mmLbl.tram{font-size:12px}
#mapScreen .mmHot{position:absolute;transform:translate(-50%,-50%);width:var(--hs,22px);height:var(--hs,22px);border-radius:50%;display:grid;place-items:center;background:#e8f3df;color:#2d5a25;border:1.5px solid #2d5a25;box-shadow:0 1px 3px rgba(0,0,0,.45);pointer-events:none}
#mapScreen .mmHot svg{width:70%;height:70%;fill:currentColor;display:block}
#mapScreen .mmHot.sea{background:#dff0f7;color:#1d5f86;border-color:#1d5f86}
#mapScreen .mmHotN{position:absolute;transform:translate(calc(var(--hs,22px) / 2 + 4px),-50%);font:500 12px/1.2 'IBM Plex Sans';color:var(--ed-ink);text-shadow:0 0 3px var(--ed-acc-ink),0 0 2px var(--ed-acc-ink),0 0 1px var(--ed-acc-ink);white-space:nowrap;pointer-events:none}
#mapScreen .mmHotN.l{transform:translate(calc(-100% - var(--hs,22px) / 2 - 4px),-50%)}
#mapScreen .mmHotN.b{transform:translate(-50%,calc(var(--hs,22px) / 2 + 2px))}
#mapScreen .mmZone{position:absolute;transform:translate(-50%,-50%);border-radius:50%;border:1.5px dashed rgba(232,243,223,.7);pointer-events:none}
#mapScreen .mmRtPlane{position:absolute;transform:translate(-50%,-50%);font-size:14px;line-height:20px;padding:0 4px;border-radius:5px;background:#1f5f7a;color:#f4efe6;border:1px solid #0e2f3d;pointer-events:none}
#mapScreen .mmMsN{position:absolute;font:600 11px/16px 'IBM Plex Sans',ui-sans-serif,system-ui,sans-serif;padding:0 4px;border-radius:4px;background:rgba(30,27,24,.72);color:#f4efe6;white-space:nowrap;pointer-events:none}
#mapScreen .mmMsN.next{background:#e0652a;color:#221f1b}
#mapScreen .mmPlane{position:absolute;transform:translate(-50%,-50%);font-size:14px;line-height:20px;padding:0 4px;border-radius:5px;background:var(--ed-acc);color:var(--ed-acc-ink);border:1px solid var(--ed-acc-ink);pointer-events:none}
#mapScreen .mmPlane.many b{font:600 12px/20px 'IBM Plex Sans',sans-serif;margin-left:3px}
#mapScreen .mmGar{position:absolute;width:44px;height:44px;margin:-22px 0 0 -22px;pointer-events:auto;display:grid;place-items:center;padding:0;border:0;background:transparent;cursor:pointer}
#mapScreen .mmGar i{width:var(--gs,24px);height:var(--gs,24px);border-radius:6px;display:grid;place-items:center;background:var(--ed-plate);color:var(--ed-acc);border:1.5px solid var(--ed-acc);box-shadow:0 1px 3px rgba(0,0,0,.45)}
#mapScreen .mmGar svg{width:72%;height:72%;fill:currentColor;display:block}
#mapScreen .mmGar.here i{background:var(--ed-acc);color:var(--ed-acc-ink)}
#mapScreen .mmGar.locked i{opacity:.5;border-style:dashed}
#mapScreen .mmGar.on i,#mapScreen .mmGar:focus-visible i{box-shadow:0 0 0 3px var(--ed-acc),0 0 0 5px #1c1a17}
#mapScreen .mmGo{position:absolute;left:50%;top:14px;transform:translateX(-50%);display:flex;align-items:center;gap:10px;max-width:calc(100% - 28px);padding:8px 8px 8px 14px;border-radius:10px;background:var(--ed-plate);color:var(--ed-ink);border:1px solid var(--ed-border);box-shadow:0 6px 20px rgba(0,0,0,.4);font:400 13px/1.3 'IBM Plex Sans',sans-serif;pointer-events:auto}
#mapScreen .mmGo[hidden]{display:none}
#mapScreen .mmGo .mmGoT{min-width:0}
#mapScreen .mmGo .mmGoT small{display:block;color:var(--ed-faint);font-size:11.5px}
#mapScreen .mmGo button{flex:none;min-height:44px;padding:0 14px;border-radius:8px;border:1px solid var(--ed-border);background:transparent;color:var(--ed-ink);font:500 13px/1 'IBM Plex Sans',sans-serif;cursor:pointer}
#mapScreen .mmGo button.pri{background:var(--ed-acc);border-color:var(--ed-acc);color:var(--ed-acc-ink);font-weight:600}
#mapScreen .mmGo button:disabled{opacity:.5;cursor:default}
#mapScreen.mmPhone .mmGo{top:10px;left:10px;right:64px;transform:none;max-width:none}  /* STORY-HOME F8: clear of the ✕ (top 8, right 8, 48 px) */
#mapScreen .mmCtl{position:absolute;right:14px;bottom:14px;display:grid;gap:8px}
#mapScreen .mmCtl button{font:500 18px/1 'IBM Plex Sans';color:var(--ed-ink);background:var(--ed-plate);border:1px solid var(--ed-border);border-radius:8px;min-width:48px;min-height:48px;text-align:center;box-shadow:0 4px 14px rgba(0,0,0,.35)}
#mapScreen .mmRose{position:absolute;right:18px;top:16px;width:64px;height:64px;pointer-events:none}
#mapScreen .mmRose .rk{fill:none;stroke:var(--ed-acc-ink)}
#mapScreen .mmRose .rd{fill:var(--ed-acc-ink)}
#mapScreen .mmRose .rl{fill:var(--ed-acc);stroke:var(--ed-acc-ink)}
#mapScreen .mmRose text{font:700 9px 'IBM Plex Sans';fill:var(--ed-acc-ink);stroke:var(--ed-ink);stroke-width:2.5px;paint-order:stroke}
#mapScreen .mmScale{position:absolute;left:16px;bottom:16px;font:500 12px/1.4 'IBM Plex Sans';font-variant-numeric:tabular-nums;color:var(--ed-ink);background:var(--ed-plate);border:1px solid var(--ed-border);padding:3px 8px;border-radius:5px;pointer-events:none}
#mapScreen .mmScale i{display:inline-block;height:6px;border:1.5px solid currentColor;border-top:0;vertical-align:middle;margin-right:7px}
#mapScreen .mmFoot{grid-column:1/-1;border-top:1px solid var(--ed-hair);background:var(--ed-panel);padding:9px 16px;display:flex;gap:22px;flex-wrap:wrap;font-size:12.5px;color:var(--ed-dim)}
#mapScreen .mmFoot b{color:var(--ed-ink);font-weight:500}
#mapScreen .mmHandle{display:none}
/* THE SWITCH AND THE OTHER THREE LISTS (G2440 MAP-MERGE): the contracts' rows, an icon in place of the type's dot; the
   switch is the garage's segmented control (#edViewTabs / .edTab: a track, the accent on the one that is on) at 48 px */
#mapScreen .mmSw{display:grid;grid-template-columns:repeat(4,1fr);gap:2px;padding:2px;border-radius:7px;background:var(--ed-track)}
#mapScreen .mmSwB{min-height:48px;text-align:center;font:600 11px/1 'IBM Plex Sans';letter-spacing:.1em;text-transform:uppercase;color:var(--ed-faint);border-radius:5px}
#mapScreen .mmSwB.on{background:var(--ed-acc);color:var(--ed-acc-ink)}
#mapScreen .mmRowI{grid-template-columns:24px 1fr auto}
#mapScreen .mmRowI+.mmBody{padding-left:50px}
#mapScreen .mmRowI:has(.mmIcF){grid-template-columns:40px 1fr auto}
#mapScreen .mmRowI:has(.mmIcF)+.mmBody{padding-left:66px}
#mapScreen .mmRowI:has(.mmThumb){grid-template-columns:120px 1fr auto}
#mapScreen .mmRowI:has(.mmThumb)+.mmBody{padding-left:16px}
#mapScreen .mmThumb{width:120px;height:60px;object-fit:contain;display:block;border-radius:4px}
#mapScreen .mmIc{width:24px;height:24px;border-radius:50%;display:grid;place-items:center;font-size:11px;font-weight:600;line-height:1;color:var(--ed-acc-ink);border:1px solid var(--ed-acc-ink)}
#mapScreen .mmIcF{width:40px;height:40px;object-fit:cover;object-position:50% 25%;background:var(--ed-hair);border-color:var(--ed-hair)}
#mapScreen .mmSect{margin:0;padding:16px 16px 7px;font:600 10.5px/1 'IBM Plex Sans';letter-spacing:.2em;text-transform:uppercase;color:var(--ed-faint);border-bottom:1px solid var(--ed-hair)}
#mapScreen .mmActs{display:flex;flex-wrap:wrap;gap:8px}
#mapScreen .mmAct{font:600 12px/1 'IBM Plex Sans';letter-spacing:.1em;text-transform:uppercase;color:var(--ed-acc-ink);background:var(--ed-acc);border:1px solid var(--ed-acc);border-radius:8px;padding:0 18px;min-height:48px;text-align:center}
#mapScreen .mmAct.sec{font-weight:500;color:var(--ed-ink);background:var(--ed-btn-bg);border-color:var(--ed-btn-bd)}
#mapScreen .mmAct:disabled{opacity:.4;cursor:not-allowed}
#mapScreen .mmFine{margin:0;font-size:12px;color:var(--ed-faint)}
#mapScreen .mmMsg{margin:8px 16px;padding:10px 12px;border-radius:7px;border:1px solid var(--ed-hair);background:var(--ed-acc-soft);color:var(--ed-bad)}
#mapScreen .mmMsg.ok{color:var(--ed-acc)}
#mapScreen .mmOptSel{flex:1;max-width:240px;font:400 13px/1.2 'IBM Plex Sans';text-transform:none;letter-spacing:normal;color:var(--ed-ink);background:var(--ed-btn-bg);border:1px solid var(--ed-btn-bd);border-radius:7px;padding:0 10px;min-height:48px;color-scheme:dark}
#mapScreen .mmLm{position:absolute;width:48px;height:48px;margin:-24px 0 0 -24px;pointer-events:auto;display:grid;place-items:center}
#mapScreen .mmLm i{width:var(--ms,26px);height:var(--ms,26px);border-radius:50%;display:grid;place-items:center;font-weight:600;line-height:1;font-size:calc(var(--ms,26px) * .46);color:var(--ed-acc-ink);border:1.5px solid var(--ed-acc-ink);box-shadow:0 1px 3px rgba(0,0,0,.45)}
#mapScreen .mmLm.used i{border-radius:6px}
#mapScreen .mmLm.on i{box-shadow:0 0 0 3px var(--ed-acc),0 0 0 4.5px var(--ed-acc-ink),0 1px 3px rgba(0,0,0,.45)}
/* THE LIST GROUPED, ORDERED, FILTERED (G2710 MAP-GROUP): the grouping a segmented control (the switch's), the order the
   rows' select, the filters' button a .verb; the sections' headers the drawing board's section rule at 48 px; the chips
   the garage's toggles (the accent when on); the filters' selects and numbers the rows' select */
#mapScreen .mmOrd{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:6px;align-items:center}
#mapScreen .mmSeg{display:grid;grid-template-columns:auto auto;gap:2px;padding:2px;border-radius:7px;background:var(--ed-track)}
#mapScreen .mmSegB{min-height:48px;padding:0 10px;text-align:center;font:600 11px/1 'IBM Plex Sans';letter-spacing:.06em;text-transform:uppercase;color:var(--ed-faint);border-radius:5px}
#mapScreen .mmSegB.on{background:var(--ed-acc);color:var(--ed-acc-ink)}
#mapScreen .mmSel{width:100%;min-width:0;font:400 13px/1.2 'IBM Plex Sans';text-transform:none;letter-spacing:normal;color:var(--ed-ink);background:var(--ed-btn-bg);border:1px solid var(--ed-btn-bd);border-radius:7px;padding:0 8px;min-height:48px;color-scheme:dark}
#mapScreen .mmFltB{min-height:48px;padding:0 12px;text-align:center;font:600 11px/1 'IBM Plex Sans';letter-spacing:.06em;text-transform:uppercase;color:var(--ed-ink);background:var(--ed-btn-bg);border:1px solid var(--ed-btn-bd);border-radius:7px;white-space:nowrap}
#mapScreen .mmFltB b{display:inline-block;min-width:18px;margin-left:4px;padding:2px 5px;border-radius:9px;background:var(--ed-acc);color:var(--ed-acc-ink);font-weight:600}
#mapScreen .mmFltB[aria-expanded="true"]{border-color:var(--ed-acc)}
#mapScreen .mmFlt{display:grid;gap:10px;padding:12px 16px 14px;border-bottom:1px solid var(--ed-hair);background:var(--ed-board)}
#mapScreen .mmFr{display:grid;gap:4px}
#mapScreen .mmCap{display:flex;flex-wrap:wrap;gap:0 8px;align-items:baseline;font:600 10.5px/1.2 'IBM Plex Sans';letter-spacing:.14em;text-transform:uppercase;color:var(--ed-faint)}
#mapScreen .mmHid{white-space:nowrap;font:500 11.5px/1.2 'IBM Plex Sans';letter-spacing:normal;text-transform:none;color:var(--ed-warn)}
#mapScreen .mmChips{display:flex;flex-wrap:wrap;gap:6px}
#mapScreen .mmChip{display:inline-flex;align-items:center;gap:6px;min-height:48px;padding:0 11px;font:500 12.5px/1 'IBM Plex Sans';color:var(--ed-dim);background:var(--ed-btn-bg);border:1px solid var(--ed-btn-bd);border-radius:7px}
#mapScreen .mmChip.on{color:var(--ed-ink);background:var(--ed-acc-soft);border-color:var(--ed-acc)}
#mapScreen .mmChip .ok{font-weight:600}
#mapScreen .mmFg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
#mapScreen .mmFc{display:grid;gap:4px;min-width:0}
#mapScreen .mmSum{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:36px;padding:4px 8px 4px 16px;font-size:12px;color:var(--ed-dim);border-bottom:1px solid var(--ed-hair)}
#mapScreen .mmSum b{font-weight:500;color:var(--ed-warn)}
#mapScreen .mmClr{min-height:48px;padding:0 14px;text-align:center;font:600 11px/1 'IBM Plex Sans';letter-spacing:.08em;text-transform:uppercase;color:var(--ed-ink);background:var(--ed-btn-bg);border:1px solid var(--ed-btn-bd);border-radius:7px}
#mapScreen .mmGrp{width:100%;display:flex;align-items:center;gap:8px;min-height:48px;padding:12px 16px 6px;border-bottom:1px solid var(--ed-hair);font:600 10.5px/1 'IBM Plex Sans';letter-spacing:.16em;text-transform:uppercase;color:var(--ed-faint)}
#mapScreen .mmGl{color:var(--ed-dim)}
#mapScreen .mmGn{font-weight:600;letter-spacing:normal;color:var(--ed-ink)}
#mapScreen .mmChev{margin-left:auto;font-size:12px;letter-spacing:normal}
#mapScreen .mmSub{display:flex;flex-wrap:wrap;gap:2px 8px;margin-top:2px}
#mapScreen .mmKey{font:400 12px/1.3 'IBM Plex Sans';color:var(--ed-dim)}
#mapScreen .mmTag{font:500 10.5px/1.3 'IBM Plex Sans';letter-spacing:.06em;text-transform:uppercase;color:var(--ed-faint)}
#mapScreen .mmTag.night{color:var(--ed-acc)}
#mapScreen .mmTag.pin{color:var(--ed-warn)}
#mapScreen .mmItem.held{opacity:.48}
#mapScreen .mmTag.held{color:var(--ed-faint)}
#mapScreen .mmStory{margin:4px 0 10px;padding:10px 12px;border:1px solid var(--ed-border);border-radius:8px;background:var(--ed-acc-soft);font:400 12.5px/1.4 'IBM Plex Sans';font-style:normal;color:var(--ed-ink)}
#mapScreen .mmStory b{display:block;font:600 14px/1.3 'IBM Plex Sans';margin:2px 0 4px}
#mapScreen .mmStory p{margin:4px 0;color:var(--ed-dim)}
#mapScreen .mmStory ul{list-style:none;margin:6px 0;padding:0}
#mapScreen .mmStory li{color:var(--ed-dim)}
#mapScreen .mmStory li.ok{color:var(--ed-ink)}
#mapScreen .mmPl.dim i{opacity:.38;box-shadow:none}
#mapScreen .mmNm.dim span{opacity:.5}
/* THE PHONE (GQ19): the map full, the list a bottom sheet over it; the map and the sheet never share a gesture (R20) */
#mapScreen.mmPhone{display:block}
#mapScreen.mmPhone .mmMap{position:absolute;inset:0}
#mapScreen.mmPhone .mmFoot{display:none}
#mapScreen.mmPhone .mmRose{display:none}
#mapScreen.mmPhone .mmScale{left:8px;top:8px;bottom:auto}
#mapScreen.mmPhone .mmCtl{top:64px;bottom:auto;right:8px}
#mapScreen.mmPhone .mmSide{position:absolute;left:0;right:0;bottom:0;height:38%;border:0;border-top:1px solid var(--ed-border);border-radius:16px 16px 0 0;box-shadow:0 -6px 20px rgba(0,0,0,.35);z-index:3}
#mapScreen.mmPhone .mmSide.open{height:78%}
#mapScreen.mmPhone .mmHandle{flex:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;height:48px;width:100%;touch-action:none;text-align:center}
#mapScreen .mmHandle i{width:44px;height:5px;border-radius:3px;background:var(--ed-faint)}
#mapScreen .mmHandle span{font-size:11.5px;color:var(--ed-dim)}
#mapScreen.mmPhone .mmHead{padding-top:0}
#mapScreen.mmPhone .mmTitle{position:fixed;top:8px;right:8px;z-index:4}
#mapScreen.mmPhone .mmTitle h1{display:none}
#mapScreen.mmPhone .mmClose{background:var(--ed-plate);border-color:var(--ed-border)}
`;

  let root = null, M = null, pack = null, st = null, $ = {}, infKey = '';
  // (G2710 MAP-GROUP) REMEMBERED PER VIEWER: the grouping, the order, the folded sections, the filters' panel open - this
  // browser's own convenience (never the filters themselves: a new visit shows every contract)
  const PREF = 'flydiy.map.group.v1';
  function prefLoad() {
    let o = null; try { o = JSON.parse(W.localStorage.getItem(PREF) || 'null'); } catch (e) { o = null; }
    if (!o || typeof o !== 'object') return {};
    const fold = {}; if (o.fold && typeof o.fold === 'object') for (const k of Object.keys(o.fold)) if (o.fold[k] === true) fold[k] = true;
    return { group: groupOf(o), sort: sortOf(o), fold, fltOpen: o.fltOpen === true };
  }
  const prefSave = () => { try { W.localStorage.setItem(PREF, JSON.stringify({ group: st.group, sort: st.sort, fold: st.fold, fltOpen: !!st.fltOpen })); } catch (e) { /* storage off: this visit only */ } };
  const V = { s: 1, tx: 0, ty: 0, fit: 1 };
  // G2280 (PROCURE): the core's procurement functions are the page's globals (the core bundle); the page's doors to
  // the player's document and the slots are window.FLYDIY_PROCURE (app.js, only under ?map=1 / ?career=1)
  // (an explicit namespace: the core's top-level `const`s are global LEXICAL bindings - visible to this script, never
  // properties of the window)
  const marketCore = () => (typeof procureCatalogue === 'function' && typeof PROCURE_MODELS !== 'undefined' ? {   // eslint-disable-line no-undef
    procureCatalogue, procureText, procureSheet, procureMarketOf, procureUsedWords, procureUsedCert, procureEconSource,   // eslint-disable-line no-undef
    PROCURE_MAKERS, PROCURE_MODELS } : null);   // eslint-disable-line no-undef
  let lastRaw = null;
  const boardNow = () => { try { return W.FLYDIY_PROCURE && W.FLYDIY_PROCURE.board ? W.FLYDIY_PROCURE.board() : null; } catch (e) { return null; } };
  const liveDoc = () => { try { return W.FLYDIY_PLAYER && W.FLYDIY_PLAYER.doc ? W.FLYDIY_PLAYER.doc() : null; } catch (e) { return null; } };
  // the record read again (after Track, a hire, a purchase): the contracts' adapter, then the market's
  function reread(raw, live) {
    if (raw) lastRaw = raw;
    if (live === undefined) live = liveDoc();
    M = mapAdapt(lastRaw, pack, live);
    M.garages = garagesNow();   // G3640: every mode (the sandbox: HOME alone), the live list - not the contracts' source
    try { M.market = marketAdapt(marketCore(), live, boardNow()); } catch (e) { console.warn('flyDiy: the market did not build -', e && e.message); M.market = null; }
  }
  const garagesNow = () => { try { return W.FLYDIY_PLAYER && W.FLYDIY_PLAYER.garages ? W.FLYDIY_PLAYER.garages() || [] : []; } catch (e) { return []; } };
  // G3641: THE CONFIRM ROW - the tapped garage: where, what is in it, and Go; or why not (you are here, the story holds it,
  // the air: "land first" - gotoGarage's own words). Go leaves the map for the garage (the trip from a flight is the shed's)
  function goHTML() {
    const g = st.gar && (M.garages || []).find(x => x.id === st.gar);
    if (!g) return '';
    const what = g.stand ? 'with ' + g.stand + (g.planes.length > 1 ? ' and ' + (g.planes.length - 1) + ' more' : '') : 'empty';
    const shed = !!(D.body && D.body.classList.contains('mode-ws'));   // (from a flight, your own garage is the way back: the shed's trip)
    const why = st.goWhy || (g.here && shed ? 'you are here' : g.locked ? g.why : '');
    return '<span class="mmGoT">' + (why ? esc(g.name) : 'Go to <b>' + esc(g.name) + '</b>?') + '<small>' + esc(why || what) + '</small></span>' +
      (why ? '' : '<button type="button" class="pri" data-act="goyes"' + (st.going ? ' disabled' : '') + '>' + (st.going ? 'Going…' : 'Go there') + '</button>') +
      '<button type="button" data-act="gox" aria-label="close">' + (why ? 'OK' : 'Stay') + '</button>';
  }
  function goGarage() {
    const id = st.gar; if (!id || st.going || !W.FLYDIY_PLAYER || !W.FLYDIY_PLAYER.gotoGarage) return;
    st.going = true; place();
    Promise.resolve(W.FLYDIY_PLAYER.gotoGarage(id)).then(r => {
      st.going = false;
      if (r && r.ok) { st.gar = null; st.goWhy = ''; close(); return; }
      st.goWhy = (r && r.why) || 'not now'; reread(); place();
    }, e => { st.going = false; st.goWhy = (e && e.message) || 'not now'; place(); });
  }
  const isPhone = () => !!((D.documentElement.classList && D.documentElement.classList.contains('phone')) || (W.matchMedia && W.matchMedia('(max-width: 760px)').matches));

  function build() {
    if (!D.getElementById('mapScreenCss')) { const s = D.createElement('style'); s.id = 'mapScreenCss'; s.textContent = CSS; D.head.appendChild(s); }
    root = D.createElement('div'); root.id = 'mapScreen'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'the island map and the contracts');
    root.innerHTML =
      '<aside class="mmSide" aria-label="contracts"><button type="button" class="mmHandle" data-act="sheet" aria-label="the list: open or fold"><i></i><span></span></button>' +
        '<div class="mmHead"><div class="mmTitle"><h1>Contracts</h1><button type="button" class="mmClose" data-act="close" aria-label="close the map">✕</button></div><div class="mmHeadIn"></div></div>' +
        '<div class="mmAtHost"></div><div class="mmList"></div></aside>' +
      '<main class="mmMap" aria-label="the island map: drag to pan, wheel or pinch to zoom"><div class="mmStage"><img alt="the island" draggable="false"><canvas class="mmEdge" aria-hidden="true"></canvas></div>' +
        '<svg class="mmInfra" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><g></g></svg>' +
        '<div class="mmOv"><svg xmlns="http://www.w3.org/2000/svg" aria-hidden="false"></svg><div class="mmOvH"></div></div>' +
        '<svg class="mmRose" viewBox="-32 -32 64 64" aria-hidden="true"><circle class="rk" r="27" stroke-width="1"/><circle class="rk" r="22" stroke-width=".6"/>' +
          '<path class="rd" d="M0-30 L5-5 L0 0 L-5-5Z"/><path class="rl" d="M0 30 L5 5 L0 0 L-5 5Z" stroke-width=".8"/>' +
          '<path class="rl" d="M30 0 L5 5 L0 0 L5-5Z" stroke-width=".8"/><path class="rd" d="M-30 0 L-5 5 L0 0 L-5-5Z"/>' +
          '<text y="-15" text-anchor="middle">N</text></svg>' +
        '<div class="mmCtl"><button type="button" data-act="zin" aria-label="zoom in">+</button><button type="button" data-act="zout" aria-label="zoom out">−</button><button type="button" data-act="fit" aria-label="fit the island">⤢</button></div>' +
        '<div class="mmScale"></div><div class="mmGo" role="group" aria-label="go to a garage" hidden></div></main>' +
      '<footer class="mmFoot"></footer>';
    D.body.appendChild(root);
    for (const k of ['mmSide', 'mmHeadIn', 'mmAtHost', 'mmList', 'mmMap', 'mmStage', 'mmOvH', 'mmScale', 'mmFoot', 'mmHandle', 'mmGo'])
      $[k] = root.querySelector('.' + k);
    $.mmH1 = root.querySelector('.mmTitle h1');
    $.img = root.querySelector('.mmStage img'); $.svg = root.querySelector('.mmOv svg'); $.inf = root.querySelector('.mmInfra g');   // G2435
    $.edge = root.querySelector('.mmStage .mmEdge');   // G2730 (MAP-EDGE): the painting's edge, baked once
    root.addEventListener('click', onClick);
    // (G2710 MAP-GROUP) the order (the head's select); a filter's choice or number (the panel's) - read on change
    root.addEventListener('change', e => {
      const t = e.target; if (!t || !t.classList) return;
      if (t.classList.contains('mmSort')) { st.sort = t.value; prefSave(); return render(); }
      if (t.classList.contains('mmFsel')) { st.flt = Object.assign(fltOf(st), { [t.dataset.f]: t.value }); return render(); }
      if (t.classList.contains('mmFnum')) { st.flt = Object.assign(fltOf(st), { [t.dataset.f]: numOf(t.value) }); return render(); }
    });
    root.addEventListener('change', e => {   // G2280 (PROCURE): the gear chosen for a maker's model (its one option here)
      const t = e.target; if (!t || !t.classList.contains('mmOptSel')) return;
      const [id, row] = t.dataset.opt.split(':'); st.mopts = st.mopts || {}; st.mopts[id] = Object.assign({}, st.mopts[id] || {}, { [row]: t.value }); renderList();
    });
    wireMap();
    wireSheet();
  }

  // ---- RENDER ----
  function render() {
    root.classList.toggle('mmPhone', st.phone);
    $.mmHeadIn.innerHTML = headHTML(M, st);
    $.mmH1.textContent = LISTS.find(l => l[0] === listOf(st))[1];
    renderList();
    $.mmFoot.innerHTML = statusHTML(M);
  }
  function renderList() {
    $.mmSide.classList.toggle('open', st.sheet === 'open');
    $.mmAtHost.innerHTML = atHTML(M, st);
    $.mmList.innerHTML = listHTML(M, st);
    const [n, w] = listCount(M, st), tr = M.contracts.find(x => x.id === M.career.tracked);
    $.mmHandle.querySelector('span').textContent = n + ' ' + w + (n === 1 || w === 'for sale' ? '' : 's') + (tr ? ' · ★ ' + tr.title : '') + ' · ' + (st.sheet === 'open' ? 'fold' : 'open');
    place();
  }
  function place() {
    if (!pack || !M) return;
    clampView();
    $.mmStage.style.transform = 'translate(' + V.tx + 'px,' + V.ty + 'px) scale(' + V.s + ')';
    const r = view(), O = overlayOf(M, st, pack, { s: V.s, tx: V.tx, ty: V.ty, fit: V.fit, w: r.width, h: r.height }, W.FLYDIY_MAP_LAYERS || null);
    $.mmOvH.innerHTML = O.html; $.svg.innerHTML = O.svg;
    const go = goHTML(); if ($.mmGo.innerHTML !== go) $.mmGo.innerHTML = go; $.mmGo.hidden = !go;   // G3641 (a pan leaves it as it is)
    st.lastOverlay = O.n;
    // (G2435) the infrastructure: a pan moves its group; a zoom step (~5 %) redraws it at that zoom's widths and detail
    $.inf.setAttribute('transform', 'translate(' + V.tx + ' ' + V.ty + ') scale(' + V.s + ')');
    const key = Math.round(Math.log(V.s / V.fit) * 20) + '|' + V.fit.toFixed(4);
    if (key !== infKey) { infKey = key; const F = infraOf(pack, { s: V.s, fit: V.fit }); $.inf.innerHTML = F.svg; st.lastInfra = F.n; }
    // a round scale bar
    const m = 1000 * V.s / pack.mpp, km = [0.5, 1, 2, 5, 10].find(k => k * m >= 60) || 10;
    $.mmScale.innerHTML = '<i style="width:' + Math.round(km * m) + 'px"></i>' + (km < 1 ? '500 m' : km + ' km');
  }

  // ---- THE VIEW: fit, bounds, zoom at a point (no auto-zoom anywhere: only the player's gestures and buttons move it) ---
  // the phone's map is the part above the folded sheet: the fit and the bounds keep the island out from under it
  const view = () => { const r = $.mmMap.getBoundingClientRect(), b = st && st.phone ? Math.round(r.height * 0.38) : 0; return { left: r.left, top: r.top, width: r.width, height: r.height - b }; };
  const sMax = () => Math.max(V.fit * ZOOM_MAX, ZOOM_ABS);
  function clampView() {
    const v = view(); V.s = clamp(V.s, V.fit, sMax());
    const w = pack.w * V.s, h = pack.h * V.s;
    V.tx = w <= v.width ? (v.width - w) / 2 : Math.min(0, Math.max(v.width - w, V.tx));
    V.ty = h <= v.height ? (v.height - h) / 2 : Math.min(0, Math.max(v.height - h, V.ty));
  }
  function fit() { const v = view(); V.fit = Math.min(v.width / pack.w, v.height / pack.h) || 1; V.s = V.fit; V.tx = (v.width - pack.w * V.s) / 2; V.ty = (v.height - pack.h * V.s) / 2; place(); }
  // G2744 (the user: "the start of the game should really feel like you're in the middle of nowhere"): while the story
  // runs from the cabin (M.story.at, app.js storyRecord), the map opens 3x the fit, centred on that strip
  function storyFocus() {
    const at = M && M.story && M.story.at, A = at && pack && Array.isArray(pack.aerodromes) ? pack.aerodromes.find(a => a.id === at) : null;
    if (!A) return;
    const v = view(), px = (A.x - pack.x0) / pack.mpp, py = (A.z - pack.z0) / pack.mpp;
    V.s = clamp(V.fit * 3, V.fit, sMax()); V.tx = v.width / 2 - px * V.s; V.ty = v.height / 2 - py * V.s;
    clampView(); place();
  }
  function zoomAt(k, cx, cy) { const s2 = clamp(V.s * k, V.fit, sMax()); V.tx = cx - (cx - V.tx) * s2 / V.s; V.ty = cy - (cy - V.ty) * s2 / V.s; V.s = s2; place(); }
  // PAN BY A LEFT-BUTTON DRAG ANYWHERE (a badge included): no native image drag, no text selection; the capture is
  // taken once it IS a drag (4 px), and the click that ends a drag is swallowed, so a click counts only if the pointer
  // barely moved. Two fingers pinch; the wheel zooms at the cursor.
  function wireMap() {
    const el = $.mmMap, pts = new Map(); let last = null, pinch = null, down = null, moved = false;
    el.addEventListener('dragstart', e => e.preventDefault());
    el.addEventListener('selectstart', e => e.preventDefault());
    el.addEventListener('click', e => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
    el.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (e.target.closest && e.target.closest('.mmCtl')) return;
      e.preventDefault();
      if (!pts.size) { down = { x: e.clientX, y: e.clientY }; moved = false; }
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); last = { x: e.clientX, y: e.clientY };
      if (pts.size === 2) { const [p, q] = [...pts.values()]; pinch = { d: Math.hypot(p.x - q.x, p.y - q.y) || 1, s: V.s }; }
    });
    el.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const r = view();
      if (pts.size >= 2 && pinch) {
        const [p, q] = [...pts.values()], d = Math.hypot(p.x - q.x, p.y - q.y) || 1; moved = true;
        zoomAt((pinch.s * d / pinch.d) / V.s, (p.x + q.x) / 2 - r.left, (p.y + q.y) / 2 - r.top); return;
      }
      if (down && !moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4) { moved = true; el.classList.add('drag'); try { el.setPointerCapture(e.pointerId); } catch (err) { /* a synthetic pointer */ } }
      if (moved && last) { V.tx += e.clientX - last.x; V.ty += e.clientY - last.y; place(); }
      last = { x: e.clientX, y: e.clientY };
    });
    const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (!pts.size) { el.classList.remove('drag'); last = null; down = null; } else { const p = [...pts.values()][0]; last = { x: p.x, y: p.y }; } };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', e => { e.preventDefault(); const r = view(); zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  }
  // the sheet's handle (phone): a tap folds or opens it; a swipe on the handle does the same by its direction
  function wireSheet() {
    const h = $.mmHandle; let y0 = null;
    h.addEventListener('pointerdown', e => { y0 = e.clientY; try { h.setPointerCapture(e.pointerId); } catch (err) { /* a synthetic pointer */ } });
    h.addEventListener('pointerup', e => { if (y0 == null) return; const dy = e.clientY - y0; y0 = null; if (Math.abs(dy) > 24) { st.sheet = dy < 0 ? 'open' : 'peek'; h.dataset.swiped = '1'; renderList(); } });
  }

  function track(id) {
    // (G2320) the dev career: Track writes the career document (careerAct: accept + track, or untrack) and the screen
    // reads the record back; elsewhere it lives in the session's adapted record
    if (M.source === 'career' && W.FLYDIY_CAREER && W.FLYDIY_CAREER.act) {
      const raw = W.FLYDIY_CAREER.act(id, 'track');
      if (raw) reread(raw);   // (G2440) the market's model is read again with it
    } else act(M, id);
    render();
  }
  function filterAt(pid) { st.at = st.at === pid ? null : pid; if (st.phone && st.at) st.sheet = 'open'; renderList(); }
  // ---- G2440: THE OTHER LISTS' GESTURES - the switch, a row, a list's marker; Hire / Fire; Buy / Take; the board ----
  const say = (ok, msg) => { st.msg = msg; st.msgOk = ok; st.msgList = listOf(st); renderList(); };
  const careerRaw = () => (M.source === 'career' && W.FLYDIY_CAREER && W.FLYDIY_CAREER.record) ? W.FLYDIY_CAREER.record() : null;
  // G2290 (PILOTS): Hire / Fire / Flies next / the boat home - the career decides (FLYDIY_CAREER.pilots.act), the screen
  // reads the record back
  function pilotAct(what, id) {
    const P = pilotsLive(M) && W.FLYDIY_CAREER.pilots;
    if (!P) return;
    const r = P.act(what, id);
    reread(careerRaw());
    if (r && !r.ok) return say(false, r.why || 'not done');
    st.msg = ''; render();
  }
  // G2280 (PROCURE): BUY (the career: the wallet pays, ECONOMY's rules in 76_procure.js) / TAKE (the sandbox, free): the
  // page's door writes the slot and the document; the screen reads both back
  function marketBuy(key) {
    const Pg = W.FLYDIY_PROCURE, K = M && M.market;
    if (!K) return;
    if (!Pg) return say(false, 'Buying needs the game page: ?map=1 (the sandbox, free) or ?career=1 (the career).');
    const id = key.slice(2), isM = key.startsWith('m:'), L = isM ? null : K.used.find(x => x.id === id);
    const slot = Pg.freeName(isM ? K.P.procureText(K.P.PROCURE_MODELS[id].name) : (L ? L.name + ' ' + L.opts.reg : 'used'));
    const p = isM ? Pg.buyModel(id, optsOf(st, id), { slot, hangar: 'HOME' }) : Pg.buyUsed(id, { slot });
    const w0 = K.wallet;
    return Promise.resolve(p).then(r => {
      if (!r || !r.ok) return say(false, (r && r.why) || 'not bought');
      reread(careerRaw());
      try { if (W.FLYDIY_ECON && W.FLYDIY_ECON.sync) W.FLYDIY_ECON.sync(); } catch (e) { /* the wallet line is the page's */ }
      st.item = null; render();
      // what the wallet actually paid (the voucher's purchase books a credit and a debit: the wallet does not move)
      const paid = M.market && w0 != null && M.market.wallet != null ? w0 - M.market.wallet : 0;
      say(true, '"' + r.slot + '" is yours: ' + (r.where || 'in your hangar') + ' · ' + (K.mode === 'sandbox' || r.free ? 'taken free (the sandbox)' : paid > 0 ? 'paid ' + fmt(paid) : 'the voucher paid') + '. It is on the Fleet list.');
    }, e => say(false, (e && e.message) || 'not bought'));
  }
  function boardAct(what, slot) {
    const Pg = W.FLYDIY_PROCURE; if (!Pg || !slot) return;
    let r;
    if (what === 'build') r = Pg.buildDesign(slot);
    else { let n = slot + ' (design)', i = 2; const names = new Set(((M.market.board || {}).designs || []).map(d => d.name)); while (names.has(n)) n = slot + ' (design ' + i++ + ')'; r = Pg.saveDesign(slot, n); }
    reread(careerRaw());
    render();
    say(!!r.ok, r.ok ? (what === 'build' ? '"' + slot + '" built: an airframe in the main hangar' + (r.price ? ' (' + fmt(r.price) + ')' : '') : 'filed as the design "' + r.name + '"') : r.why);
  }
  function onClick(e) {
    const t = e.target.closest ? e.target.closest('[data-act],[data-place],[data-board]') : null; if (!t || !root.contains(t) || t.disabled) return;
    const a = t.dataset.act;
    if (a === 'close') return close();
    if (a === 'gar') { st.gar = st.gar === t.dataset.gid ? null : t.dataset.gid; st.goWhy = ''; reread(); return place(); }   // G3640
    if (a === 'goyes') return goGarage();
    if (a === 'gox') { st.gar = null; st.goWhy = ''; return place(); }
    if (a === 'zin' || a === 'zout') { const v = view(); return zoomAt(a === 'zin' ? 1.5 : 1 / 1.5, v.width / 2, v.height / 2); }
    if (a === 'fit') return fit();
    if (a === 'sheet') { if (t.dataset.swiped) { delete t.dataset.swiped; return; } st.sheet = st.sheet === 'open' ? 'peek' : 'open'; return renderList(); }
    if (a === 'atx') { st.at = null; return renderList(); }
    if (a === 'row') { st.open = st.open === t.dataset.id ? null : t.dataset.id; return renderList(); }   // NO AUTO-ZOOM: the view is untouched
    if (a === 'track') return track(t.dataset.id);
    // G2710 (MAP-GROUP): the grouping, the filters' panel, a chip, Clear, a section's fold - the list only, never the view
    if (a === 'group') { st.group = t.dataset.by; prefSave(); return render(); }
    if (a === 'flt') { st.fltOpen = !st.fltOpen; prefSave(); return render(); }
    if (a === 'fchip') { const F = fltOf(st), f = t.dataset.f, v = t.dataset.v; if (f === 'fits') F.fits = !F.fits; else F[f] = F[f].includes(v) ? F[f].filter(x => x !== v) : F[f].concat([v]); st.flt = F; return render(); }
    if (a === 'fclear') { st.flt = FLT0(); return render(); }
    if (a === 'fold') { st.fold = Object.assign({}, st.fold); if (st.fold[t.dataset.g]) delete st.fold[t.dataset.g]; else st.fold[t.dataset.g] = true; prefSave(); return renderList(); }
    // G2440: the switch (the place filter carries over), a row of the other lists, a list's marker (filters and opens)
    if (a === 'list') { st.list = t.dataset.list; st.msg = ''; return render(); }
    if (a === 'item') { st.item = st.item === t.dataset.id ? null : t.dataset.id; return renderList(); }   // NO AUTO-ZOOM either
    if (a === 'pilot') return pilotAct(t.dataset.pa, t.dataset.pid);
    if (a === 'buy') return marketBuy(t.dataset.id);
    if (t.dataset.board) return boardAct(t.dataset.board, t.dataset.slot);
    if (t.dataset.key) { st.at = t.dataset.place; st.item = t.dataset.key; if (st.phone) st.sheet = 'open'; return renderList(); }
    if (t.dataset.place) return filterAt(t.dataset.place);
  }
  const onKey = e => { if (e.key === 'Escape' && root && root.parentNode) { e.stopPropagation(); close(); } };
  const onResize = () => { if (!root || !root.parentNode) return; const ph = isPhone(); if (ph !== st.phone) { st.phone = ph; render(); } fit(); };

  function open(opts) {
    opts = opts || {};
    pack = W.MAP_PACK;
    if (!pack) { console.warn('flyDiy: the map pack is not loaded'); return Promise.resolve(false); }
    if (!root) build();
    if (!root.parentNode) D.body.appendChild(root);
    st = st || Object.assign({ list: 'contracts', item: null, at: null, open: null, sheet: 'peek', group: 'type', sort: 'pay', flt: FLT0(), fold: {}, fltOpen: false }, prefLoad());
    st.phone = isPhone(); st.gar = null; st.goWhy = ''; st.going = false;
    if (opts.list && LISTS.some(l => l[0] === opts.list)) st.list = opts.list;   // (G3521) CONTRACTS opens on its list; Tab keeps the last
    const art = pack.art || { img: pack.img, edge: '#9db6c2' };
    $.mmMap.style.background = art.edge;
    $.img.width = pack.w; $.img.height = pack.h; $.img.style.width = pack.w + 'px'; $.img.style.height = pack.h + 'px';
    if ($.img.getAttribute('src') !== art.img) $.img.src = art.img;
    W.addEventListener('keydown', onKey, true); W.addEventListener('resize', onResize);
    const live = opts.source === 'empty' ? null : liveDoc();
    const src = opts.source === 'empty' ? Promise.resolve({ providers: [], contracts: [], fleet: [] }) : MAP_SOURCE();
    return src.then(raw => {
      reread(raw, live);   // the contracts (MAP-SIMPLE's adapter) and the market (G2280)
      render(); fit();   // the layout first (the phone's has no columns), then the fit
      storyFocus();      // G2744: the story's opening reads remote - the map on the cabin, not the whole island
      return new Promise(res => { if ($.img.complete && $.img.naturalWidth) res(true); else { $.img.onload = () => res(true); $.img.onerror = () => res(false); } })
        .then(ok => { if (ok) edgeOnce(art); return ok; });   // G2730 (MAP-EDGE)
    }, err => { console.warn('flyDiy: the contracts did not load -', err && err.message); M = mapAdapt({}, pack, null); render(); fit(); return false; });
  }
  // G2730 (MAP-EDGE): the painting's edge, ONCE per painting - after it has loaded, off the open's own frame: a
  // downscaled copy (a texel's size), its ring, the one canvas the stage carries (a child of .mmStage: the painting's
  // transform, nothing per frame). The copy, the bake and its picture in a worker (edgeWorkerSrc); a page without workers,
  // OffscreenCanvas or fetch (a file:// page) does them here on the decoded img; one that cannot read the painting's
  // pixels at all keeps the plain edge colour.
  let edgeKey = '', edgeInfo = { ready: false };
  function edgeOnce(art) {
    if (edgeKey === art.img) return;
    edgeKey = art.img; edgeInfo = { ready: false };
    const img = $.img, t0 = W.performance.now();
    const job = { url: new W.URL(art.img, D.baseURI).href, sw: Math.max(8, Math.round(pack.w / EDGE.texel)), sh: Math.max(8, Math.round(pack.h / EDGE.texel)), w: pack.w, h: pack.h, page: hexRGB(art.edge) };
    const inWorker = () => new Promise((res, rej) => {
      if (!W.Worker || !W.OffscreenCanvas || !W.createImageBitmap || !W.fetch || !/^https?:/.test(job.url)) return rej(new Error('no worker'));
      // (the worker is left idle, never terminated: terminating it makes the page wait for its canvas's teardown)
      const u = W.URL.createObjectURL(new W.Blob([edgeWorkerSrc()], { type: 'text/javascript' })), wk = new W.Worker(u, { name: 'ui / map / paper edge' }), end = () => { wk.onmessage = wk.onerror = null; W.URL.revokeObjectURL(u); };
      wk.onmessage = e => { end(); if (e.data && e.data.E && e.data.bmp) res({ E: e.data.E, bmp: e.data.bmp, via: 'worker', msOff: e.data.ms }); else rej(new Error((e.data && e.data.err) || 'the worker failed')); };
      wk.onerror = e => { end(); rej(new Error((e && e.message) || 'the worker failed')); };
      wk.postMessage(job);
    });
    const here = () => (img.decode ? img.decode() : Promise.resolve()).catch(() => null).then(() => new Promise(res => W.setTimeout(() => {
      const c = D.createElement('canvas'); c.width = job.sw; c.height = job.sh;
      const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      g.drawImage(img, 0, 0, job.sw, job.sh);
      const t1 = W.performance.now(), E = edgeBake(edgeRing(g.getImageData(0, 0, job.sw, job.sh)), job.w, job.h, job.page);
      res({ E, via: 'page', msOff: 0, msHere: W.performance.now() - t1 });
    }, 0)));
    inWorker().catch(() => here()).then(r => {
      if (img.getAttribute('src') !== art.img) return;
      const t1 = W.performance.now(), E = r.E, cv = $.edge;
      cv.width = E.cw; cv.height = E.ch;
      if (r.bmp) cv.getContext('bitmaprenderer').transferFromImageBitmap(r.bmp);
      else cv.getContext('2d').putImageData(new W.ImageData(E.data, E.cw, E.ch), 0, 0);
      Object.assign(cv.style, { left: -E.m + 'px', top: -E.m + 'px', width: (pack.w + 2 * E.m) + 'px', height: (pack.h + 2 * E.m) + 'px', display: 'block' });
      edgeInfo = { ready: true, via: r.via, msTotal: +(W.performance.now() - t0).toFixed(1), msOff: +(+r.msOff).toFixed(1), msMain: +(W.performance.now() - t1 + (r.msHere || 0)).toFixed(1),
                   cw: E.cw, ch: E.ch, m: E.m, F: E.F, rim: E.RIM, page: art.edge };
    }).catch(e => { edgeInfo = { ready: false, err: e && e.message }; console.info('flyDiy: the map\'s edge stays the plain sea colour -', e && e.message); });
  }
  function close() {
    if (root && root.parentNode) root.parentNode.removeChild(root);
    W.removeEventListener('keydown', onKey, true); W.removeEventListener('resize', onResize);
    const b = D.getElementById('mapEntry'); if (b && b.focus) b.focus();
  }
  // G3800: a picture that lands while the list is up fills its row
  W.addEventListener('plane-thumb', () => { if (root && root.parentNode && M && (listOf(st) === 'fleet' || listOf(st) === 'market')) renderList(); });
  W.MAP_MENU = Object.assign({ open, close, isOpen: () => !!(root && root.parentNode), state: () => st, model: () => M,
                               view: () => Object.assign({}, V), set: o => { Object.assign(st, o || {}); render(); },
                               zoomTo: (x, z, k) => { const v = view(); V.s = clamp(V.fit * k, V.fit, sMax()); V.tx = v.width / 2 - ((x - pack.x0) / pack.mpp) * V.s; V.ty = v.height / 2 - ((z - pack.z0) / pack.mpp) * V.s; place(); },
                               fit: () => fit(), edge: () => Object.assign({}, edgeInfo) }, CORE);
})();
