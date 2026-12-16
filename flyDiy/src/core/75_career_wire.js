// ===========================================================================
// THE CAREER, WIRED TO THE PAGE (G2320 CAREER-WIRE) — the pure half of the
// wiring: the MAP's record built off the career document (careerMapRecord), a
// certificate's facts off a validated design or a saved build's shakedown, the
// stop record a flight's end hands to careerOnStop (careerStopRecord), the
// sites a flight passed over (careerOverflewAdd), ACCEPT's verdict as
// CONTRACT-MODEL's hook (careerAcceptHook), and the events as words for the
// arrival card (careerEventLines). futureDesigns/GAME-2026-10-06.md §R, §7.3,
// §8.3, §13.2; HANDOVER G2240 / G2250 / G2270 "OPEN / FOR THE COORDINATOR".
// ===========================================================================
// THE RECORD THE MAP READS (map_menu.js mapAdapt; the shape of tools/fixtures/contracts_sample.json, §7.3):
//   { what: 'flydiy-career-map', v, source: 'career',
//     providers: [ { id, name, short, colour, home, line, rep, track, client: { id, name, face, faceBig, bg } | null } ],
//                  (G3616 PEOPLE: the provider's face - 72_people.js peopleClientOf; face 128 / faceBig 256 px cuts; G3620 bg: the
//                  background the big portrait alone layers behind the head - the small face stays transparent)
//     contracts: [ the accepted (in order) then the offers: { id, provider, kind, title, brief (RESOLVED words),
//                  stages: [ { subs: [ {do, from?, to?, at?, load?, when?, crit?: [ {k, op, v, at?, words} ]} ] } ],
//                  pay: contractPay(rec) + { bonus }, rep, unlock?, followLine?, classes,
//                  mark: { ok, gear: {ok, why}, door: {ok, why, items} } | null (G2340: the ✓ / ✗, freightMark) } ],
//     career: { accepted, tracked, stage: {id: n}, live: {id: {stage, subs, picked}}, wallet, clock, done, voucher },
//     fleet: [ { slot, name, where: playerWhere, cert | null } ],    the player document's own airframes
//     board: [ { name, cert } ] }                                     (opts.board: designs not materialised)
// A certificate (`cert`, the map's facts): { seats, payloadKg, emptyKg, toRunM, gear, power, tasKmh, enduranceMin,
// spanM, cost, tankL, ult, from } — from the career's own airframe row (`career.airframes[slot].design`, a
// CONTRACT_DESIGNS id: the voucher's maker Cub, PROCURE's purchases), else the page's reading of the saved build's
// shakedown (opts.certs[slot], careerDesignOfShake's row), else null: "certificate not read yet".
//
// Pure: no DOM, no storage, no clock (the gate scans this file as it scans 72-74).
// ===========================================================================

// THE LOOK of the providers on the map (a UI colour per tab; the names are text keys)
const CAREER_MAP_LOOK = { field: '#d9a441', minedock: '#c2603e', resort: '#5f9fd0', survey: '#79a86a', clients: '#a98bc4' };
const CAREER_MAP_V = 1;
const cwClone = o => JSON.parse(JSON.stringify(o));

// ---- A CERTIFICATE'S FACTS --------------------------------------------------------------------------------
// a CONTRACT_DESIGNS-shaped row -> the facts the map's card states (the cabin's payload is CONTRACT-MODEL's own
// rule: the seats beside the pilot x the station mass + the baggage)
function careerDesignCert(D, from) {
  if (!D || typeof D !== 'object') return null;
  const seats = D.seats | 0;
  return {
    seats, payloadKg: Math.max(0, seats - 1) * CONTRACT_FIT.occKg + (D.bagKg || 0),
    emptyKg: D.emptyKg, toRunM: D.toM, gear: D.gear || 'wheels', power: D.power || 'fuel',
    tasKmh: D.cruiseKmh, enduranceMin: D.cruiseKmh > 0 ? Math.round(D.rangeKm / D.cruiseKmh * 60) : null,
    spanM: D.spanM, cost: D.cost, tankL: D.tankL, ult: contractCertUlt(), massKg: D.massKg, rangeKm: D.rangeKm,
    from: from || D.id || null,
  };
}
// a saved build's shakedown (genShakedown's object, as the page's memo keeps it) -> a CONTRACT_DESIGNS row,
// measured the way GATE CONTRACTS measures the five validated designs
function careerDesignOfShake(s, spec, label) {
  if (!s || !s.envelope) return null;
  const floats = s.gearType === 'floats' || (spec && typeof stripGear === 'function' && stripGear(spec) === 'floats');
  return { id: null, label: label || '', gear: floats ? 'floats' : 'wheels', seats: s.envelope.seats,
           bagKg: (spec && spec.cabin && spec.cabin.baggage) || 0, massKg: s.mass, emptyKg: s.empty, toM: s.TORun,
           cruiseKmh: s.VCruise * 3.6, rangeKm: s.rangeKm, spanM: s.span, cost: s.cost, tankL: s.energyL, power: s.energyKind };
}

// ---- THE MAP'S RECORD -----------------------------------------------------------------------------------------
function cwSub(u, F) {
  const s = cwClone(u);
  if (s.crit) s.crit = s.crit.map(c => Object.assign({}, c, { words: contractCritWords(c, F) }));
  return s;
}
function careerMapContract(doc, id, F, opts) {
  const rec = careerContract(doc, id);
  if (!rec) return null;
  const vars = contractVars(rec, F);
  const pay = Object.assign(contractPay(rec, F), { bonus: cwClone((rec.pay && rec.pay.bonus) || []) });
  const out = {
    id: rec.id, provider: rec.provider, kind: rec.kind,
    title: contractText(rec.title, vars), brief: contractText(rec.brief, vars),
    stages: rec.stages.map(st => ({ subs: st.subs.map(u => cwSub(u, F)) })),
    pay, rep: cwClone(rec.rep || null), classes: contractClasses(rec, F),
  };
  if (rec.unlock) out.unlock = cwClone(rec.unlock);
  if (rec.kind === 'build') out.followLine = contractFollowLine(rec);
  // (G2665 NIGHT-OPS) the window, the runways lit / unlit, the moon: the job line's facts (careerNightLine)
  const nl = careerNightLine(doc, rec, Object.assign({ fields: F }, opts || {}));
  if (nl) out.night = nl;
  // (MISSIONS-P1/P2) a mission's places as marker data (73c missionMarkers: what the map and the world draw), its
  // preferences and its delivery - only on a record that has them (today's contracts' map record is unchanged)
  const L = doc && doc.career && doc.career.contracts && doc.career.contracts.live && doc.career.contracts.live[id];
  if (typeof missionMarkers === 'function' && contractSubsOf(rec).some(s => s.place)) out.markers = missionMarkers(rec, L, { fields: F, spots: opts && opts.spots });
  if (Array.isArray(rec.prefs) && rec.prefs.length) out.prefs = cwClone(rec.prefs);
  if (rec.client) out.client = rec.client;
  if (rec.rules) out.rules = cwClone(rec.rules);
  return out;
}

// ---- THE NIGHT ON THE JOB LINE (G2665 NIGHT-OPS; §R.3: "the route line says lit / unlit", the job states the moon) -----
// A contract whose route has a time-of-day window -> the line's facts, or null (no window):
//   { when: 'after dusk', night: bool, open: bool (the window is open at the career's hour), opens: 'HH:MM',
//     date: the night's local date (the NEXT opening from the career's clock, or tonight's while it is open),
//     stops: [{ id, name, lit, glide }] (every runway of the route: 25_airfield's rule - land strips lit, water lanes
//     not; an unlit strip at night is the player's call, never a ✗), moon: 73_ contractMoonAt at the window's middle
//     | null (a day window), moonWords, pay: { night, dark } (the premiums the job's pay holds), line: the words }
// opts: { day: a DAY (the page's world.day; else the career's own instant on the default geo), cover: the day's cloud
// cover now (else the career's last seen), fields }
const cwBase = n => String(n || '').replace(/\s+\d{2}[LRC]?\/\d{2}[LRC]?$/, '');
const cwHhmm = h => { const m = Math.round((((h % 24) + 24) % 24) * 60) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
// the career's local date and hour (the page's day when handed, else a scratch day at the career's instant)
function careerLocalNow(doc, day) {
  let d = day;
  if (!d || !d.localDate) { const o = careerDay(doc); try { d = DAY.makeDay({ date: o.date, utc: o.utc }); } catch (e) { return null; } }
  return { date: d.localDate, hour: d.localSeconds / 3600 };
}
const cwDateAdd = (date, n) => dayFromAbs(dayAbs({ date, utc: 43200 }) + n * 86400).date;
// the night (its evening's local date) the window next stands open in, from the local date + hour: the current one while
// it is open, else the next to open. A night N's hours >= 12 are N's evening, < 12 the next morning's.
function careerWindowNight(w, now, cover) {
  let best = null;
  for (const k of [-1, 0, 1, 2]) {
    const N = cwDateAdd(now.date, k), sky = contractSky(N, cover);
    if (!sky) return null;
    const S = contractWhenSpan(w, sky.duskH, sky.dawnH);
    const at = h => k * 24 + (h >= 12 ? h : h + 24);            // hours from the start of today, local
    let t0 = at(S[0]), len = ((S[1] - S[0]) % 24 + 24) % 24;
    if (w.before === 'dusk') { t0 = k * 24; len = S[1]; }        // the day's window: midnight to dusk of that date
    const t1 = t0 + len, T = now.hour;
    if (T >= t0 && T < t1) return { N, sky, open: true, h0: S[0] };
    if (t0 > T && !best) best = { N, sky, open: false, h0: S[0] };
  }
  return best;
}
function careerNightLine(doc, rec, opts) {
  opts = opts || {};
  const F = opts.fields || CONTRACT_FIELDS;
  const subs = contractSubsOf(rec), u = subs.find(x => x.when && !contractWhenWhy(x.when));
  if (!u || typeof contractSky !== 'function') return null;
  const w = u.when, now = careerLocalNow(doc, opts.day);
  const cover = typeof opts.cover === 'number' ? opts.cover : +((doc && doc.career && doc.career.cover) || 0);
  const nt = now ? careerWindowNight(w, now, cover) : null;
  const sky = nt ? nt.sky : contractSky(CONTRACT_NIGHT.sky0, cover);
  const night = contractWhenNight(w, sky ? sky.duskH : null, sky ? sky.dawnH : null);
  const stops = [];
  for (const st of contractStops(rec)) {
    if (st.what === 'over' || stops.some(x => x.id === st.at)) continue;
    const f = F[st.at]; if (!f) continue;
    stops.push({ id: st.at, name: cwBase(f.name), lit: f.lit != null ? !!f.lit : f.surf !== 'water', glide: f.glide || null });
  }
  const moon = night && sky ? contractMoonAt(sky, contractWhenMid(w, sky.duskH, sky.dawnH)) : null;
  const P = contractPay(rec, F);
  const out = { when: contractWhenWords(w), night, open: !!(nt && nt.open), opens: nt ? cwHhmm(nt.h0) : '', date: nt ? nt.N : null,
                stops, moon, moonWords: contractMoonWords(moon), pay: { night: P.night || 0, dark: P.dark || 0 } };
  const parts = [out.when + (nt ? (nt.open ? ' · open now' : (w.arrive ? '' : ' · opens ' + out.opens)) : '')];
  if (night) {
    for (const x of stops) parts.push(x.name + (x.lit ? ' lit' + (x.glide ? ' (' + x.glide.toUpperCase() + ')' : '') : ' unlit'));
    if (out.moonWords) parts.push(out.moonWords);
    if (P.night) parts.push('night pay +' + CONTRACT_PAY.nightPct + ' %' + (P.dark ? ', moonless +' + CONTRACT_PAY.darkPct + ' %' : ''));
  }
  out.line = parts.join(' · ');
  return out;
}
// THE TRACKED CONTRACT'S WINDOW NOW (G2665): the first open sub of its current stage that carries a `when` -> { id, sub,
// when, words, to } or null - the route row's "until the window opens" wait and the night-shy pilot's leg read it
function careerTrackedWhen(doc) {
  const C = doc && doc.career && doc.career.contracts;
  if (!C || !C.tracked) return null;
  const rec = careerContract(doc, C.tracked), L = C.live[C.tracked] || { stage: 0, subs: [] };
  const st = rec && rec.stages[L.stage];
  if (!st) return null;
  const j = st.subs.findIndex((s, i) => !L.subs[i] && s.when && !contractWhenWhy(s.when));
  if (j < 0) return null;
  const s = st.subs[j];
  return { id: rec.id, sub: j, when: cwClone(s.when), words: contractWhenWords(s.when), to: s.to || null, from: s.from || null };
}
// the Wait "until the window opens" for the tracked contract at the page's day -> null (nothing tracked with a window,
// or the window is open now) | { target (DAY_CLOCK.wait's: 'dusk' or local hours), words: 'after dusk', h0, id }
function careerWaitWindow(doc, day) {
  const T = careerTrackedWhen(doc);
  if (!T) return null;
  const now = careerLocalNow(doc, day);
  if (!now) return null;
  const sky = contractSky(now.date, 0), dd = day && typeof dayDuskDawnH === 'function' ? dayDuskDawnH(day) : sky;
  const r = contractWhenWait(T.when, now.hour, dd.duskH, dd.dawnH);
  return r ? { target: r.target, h0: r.h0, words: T.words, id: T.id } : null;
}
// (G2340 FREIGHT) THE MARK (§R.2: ✓ / ✗ only for the hard no-no's - surface vs gear, and NO DOOR FITS: an item that
// passes no door of any of the player's planes; a build contract carries none). The fleet's designs: the career's
// airframe rows (CONTRACT_DESIGNS + their FREIGHT_CARDS), opts.certs' shakedown rows (no card: their doors are not
// known, so they never make a ✗), opts.cards[slot] (a card the page measured) -> freightMark's { ok, gear, door }
function careerMapMark(doc, id, fleet, F) {
  const rec = careerContract(doc, id);
  return rec && typeof freightMark === 'function' ? freightMark(rec, fleet, F) : null;
}
// THE SKY'S COVER FOR THE MOON (WEATHER-FIXES F7, 2026-11-03): the EFFECTIVE cover (07_day cloudCoverEff - a front's
// overcast hides the moon as a declared one does), else the declared, else undefined (no day: the job's own stamp)
function careerSkyCover(day) {
  if (!day) return undefined;
  if (typeof day.cloudCoverEff === 'number' && isFinite(day.cloudCoverEff)) return day.cloudCoverEff;
  return typeof day.cloudCover === 'number' ? day.cloudCover : undefined;
}
// careerMapRecord(careerDoc, world, opts) -> the record above. `world` names the fleet's places (playerPlace);
// opts: { certs: {slot: design row}, board: [{name, design}], fields, cards: {slot: freight card} }.
function careerMapRecord(doc, world, opts) {
  opts = opts || {};
  const F = opts.fields || CONTRACT_FIELDS;
  const c = doc && doc.career;
  if (!c) return { what: 'flydiy-career-map', v: CAREER_MAP_V, source: 'career', providers: [], contracts: [], fleet: [], board: [], career: {} };
  const C = c.contracts;
  const providers = Object.keys(CONTRACT_PROVIDERS).map(id => {
    const P = CONTRACT_PROVIDERS[id];
    const who = P.person || (typeof peopleClientOf === 'function' ? peopleClientOf(id) : null);   // (STORY-REVAMP: a pack's client names its person)
    return { id, name: contractText(P.name), short: contractText('prov.' + id + '.short'), colour: P.colour || CAREER_MAP_LOOK[id] || '#888',
             home: (P.fields && P.fields[0]) || null, line: contractText(P.desc),
             rep: (c.providers[id] || {}).rep || 0, track: (c.tracks || {})[P.track] || 0,
             client: who && typeof peopleName === 'function'
               ? { id: who, name: peopleName(who), face: peopleFace(who, 128), faceBig: peopleFace(who, 256), bg: peopleBg(who) } : null };
  });
  const offered = careerOfferIds(doc).filter(id => !C.accepted.includes(id));
  const nightOpts = { day: opts.day || (world && world.day) || null, cover: typeof opts.cover === 'number' ? opts.cover : careerSkyCover(world && world.day) };
  const contracts = C.accepted.concat(offered).map(id => careerMapContract(doc, id, F, nightOpts)).filter(Boolean);
  const stage = {}, live = {};
  for (const id of C.accepted) {
    const L = C.live[id] || { stage: 0, subs: [], picked: [] };
    stage[id] = L.stage | 0;
    live[id] = { stage: L.stage | 0, subs: (L.subs || []).slice(), picked: (L.picked || []).slice() };
  }
  const af = c.airframes || {}, certs = opts.certs || {};
  const certOf = n => {
    const A = af[n];
    // (G2280 PROCURE) a maker's or a used airframe carries its own certificate (the options' measured effects); a
    // MODIFIED one has none (withdrawn): its facts are the saved build's shakedown, if this browser read it
    if (A && A.modified) return certs[n] ? careerDesignCert(certs[n], 'the saved build\'s shakedown') : null;
    if (A && A.cert && typeof A.cert === 'object') return careerDesignCert(A.cert, A.design || null);
    if (A && A.design && CONTRACT_DESIGNS[A.design]) return careerDesignCert(CONTRACT_DESIGNS[A.design], A.design);
    if (certs[n]) return careerDesignCert(certs[n], 'the saved build\'s shakedown');
    return null;
  };
  const fleet = Object.keys(doc.fleet || {}).sort().map(n => {
    const W = typeof playerWhere === 'function' ? playerWhere(doc, n) : { kind: 'none', aero: null, hangar: null };
    // (CERT-GATES) the fleet card's certificate line (74_ careerCertLine: airworthy ✓ · commercial ✗ (doors))
    return { slot: n, name: n, where: { kind: W.kind, aero: W.aero, hangar: W.hangar }, cert: certOf(n),
             certLine: typeof careerCertLine === 'function' ? careerCertLine(af[n]) : '' };
  });
  // the designs the mark reads, per airframe: the career's design row (its card), else the shakedown's row
  const cards = opts.cards || {};
  const markFleet = Object.keys(doc.fleet || {}).sort().map(n => {
    const A = af[n];
    const design = (A && A.design && CONTRACT_DESIGNS[A.design]) || certs[n] || null;
    return { slot: n, design, card: cards[n] || (A && A.design && typeof freightCardOf === 'function' ? freightCardOf(CONTRACT_DESIGNS[A.design]) : null) };
  });
  for (const c of contracts) c.mark = careerMapMark(doc, c.id, markFleet, F);
  const board = (opts.board || []).map(b => ({ name: b.name, cert: careerDesignCert(b.design, b.name) }));
  return {
    what: 'flydiy-career-map', v: CAREER_MAP_V, source: 'career',
    providers, contracts,
    career: { accepted: C.accepted.slice(), tracked: C.tracked || null, stage, live, wallet: doc.wallet, clock: doc.clock || 0,
              done: C.done.length, voucher: cwClone(c.voucher || null) },
    fleet, board,
    // G2290 (PILOTS): the Pilots tab - the hired pilots and the 2-3 looking for work (76_pilots.js pilotsCard: text
    // resolved, the place by the fleet ledger)
    pilots: typeof pilotsCard === 'function' ? PILOTS_ORDER.map(id => pilotsCard(doc, id, world)).filter(p => p && (p.hired || p.onOffer)) : [],
  };
}

// ---- THE FLIGHT'S EVIDENCE: the sites it passed over, and the stop record ----------------------------------------
// the aerodromes within their field radius (38b_dest.js FLIGHT_FIELD_R, from the strip's rectangle) of (x, z),
// added to `set` (an array of ids, kept in the order first passed) -> set
function careerOverflewAdd(world, x, z, set) {
  const out = set || [];
  for (const a of ((world && world.aerodromes) || [])) {
    if (!a || !a.id || a.kind === 'meadow' || out.includes(a.id)) continue;
    if (flightStripGeom(a, x, z).d <= FLIGHT_FIELD_R) out.push(a.id);
  }
  return out;
}
// THE STOP RECORD (74_career.js contractOnStop's): o = { how, aero (flightWhere's id when flightCanDepart, else null),
// wrecked, slot, gear, occupants (everyone aboard, the pilot counted), cargoKg, items, row: {from, to, t}, overflew,
// hour, duskH?, dawnH?, structural } -> { how, aero, wrecked, structural: {damaged, why}, slot, gear, load: {kg, pax, items?},
// row, overflew, hour, duskH?, dawnH? }. (G2705) `structural` is Deform's sim.damage().structural as the page read it
// ({ damaged, broken, separated, why }; absent before train 41 = not damaged): an acceptance or a challenge flown bent fails
// (73_ contractSubOnStop). Only a STOP delivers:
// an ending that is not 'stopped' carries no aerodrome. (G2340 FREIGHT) THE LOAD IS THE LOADED ITEMS: with items
// aboard (FREIGHT-LOAD's accepted packing), `load.items` is them and `load.kg` their sum; with none, the typed
// cargo kg stands (the fallback).
function careerStopRecord(o) {
  o = o || {};
  const occ = Math.max(0, Math.round(+o.occupants || 0));
  const items = Array.isArray(o.items) && o.items.length && typeof freightItem === 'function' ? freightSplit(o.items) : null;
  const load = items ? { kg: freightKg(items), pax: Math.max(0, occ - 1), items }
                     : { kg: Math.max(0, Math.round(+o.cargoKg || 0)), pax: Math.max(0, occ - 1) };
  const out = {
    how: o.how || 'stopped',
    aero: (o.how === 'stopped' || o.how == null) && o.aero ? o.aero : null,
    wrecked: !!o.wrecked, slot: o.slot || null, gear: o.gear || null,
    structural: { damaged: !!(o.structural && o.structural.damaged), why: (o.structural && o.structural.why) || null },
    load,
    row: { from: (o.row && o.row.from) || null, to: (o.row && o.row.to) || null, t: Math.max(0, Math.round(+(o.row && o.row.t) || 0)) },
    overflew: Array.isArray(o.overflew) ? o.overflew.slice() : [],
    hour: (typeof o.hour === 'number' && isFinite(o.hour)) ? Math.round(o.hour * 100) / 100 : null,
  };
  // (G2650 SIM-CLOCK) the day's own dusk / dawn (07b_clock.js dayDuskDawnH), only when the page hands them in: a
  // time-of-day window is judged on them (73_ contractWhenOk), else on the constants as before
  for (const k of ['duskH', 'dawnH']) if (typeof o[k] === 'number' && isFinite(o[k])) out[k] = Math.round(o[k] * 100) / 100;
  // (MISSIONS-P1/P2) what a mission judges, only when the page hands it in (a stop without them is today's, to the byte):
  //   tracks     { <contract id>: 73c missionTrackEvidence } - the flight's points, gates and rings, its timers' laps
  //   spot       '<field>:<spot id>' the tie-down spot it stopped on (25_ fleetSpotDist <= 0)    (park)
  //   waitedMin  minutes waited there (the page's Wait)                                         (wait)
  //   spec       the delivered airframe's spec                                                  (an order's preferences)
  //   occ        [{ name, band }] the seats' injury bands (34_ genOccWire)                      (the rules: injury)
  //   freight    { harmed }                                                                     (the rules: freight)
  if (o.tracks && typeof o.tracks === 'object') out.tracks = JSON.parse(JSON.stringify(o.tracks));
  if (typeof o.spot === 'string' && o.spot) out.spot = o.spot;
  if (typeof o.waitedMin === 'number' && isFinite(o.waitedMin)) out.waitedMin = Math.max(0, Math.round(o.waitedMin));
  if (o.spec && typeof o.spec === 'object') out.spec = o.spec;
  if (Array.isArray(o.occ)) out.occ = o.occ.filter(x => x && typeof x === 'object').map(x => ({ name: x.name || null, band: Math.max(0, Math.min(4, Math.round(+x.band || 0))) }));
  if (o.freight && typeof o.freight === 'object') out.freight = { harmed: !!o.freight.harmed };
  // (CERT-GATES) the flying plane's certificates (74_ careerCertOf off its airframe and the roll-out's fingerprint): a job it
  // is not certified for moves nothing at this stop (contractOnStop)
  if (o.cert && typeof o.cert === 'object') out.cert = { safe: !!o.cert.safe, comm: !!o.cert.comm, why: String(o.cert.why || '') };
  // (MISSIONS-P3) who got on and off here ({ on: [person ids], off: [...] } - the crowd's boarding), the flight's local
  // departure hour (else the stop's hour less the flight)
  if (o.people && typeof o.people === 'object') out.people = { on: (Array.isArray(o.people.on) ? o.people.on : []).filter(x => typeof x === 'string'), off: (Array.isArray(o.people.off) ? o.people.off : []).filter(x => typeof x === 'string') };
  if (typeof o.departHour === 'number' && isFinite(o.departHour)) out.departHour = Math.round((((o.departHour % 24) + 24) % 24) * 100) / 100;
  // (G3464, BELLY-POD-2) THE BELLY POD TORN OFF TOOK ITS FREIGHT: the kilos of the items that rode in it (the damage
  // layer's verdict, sim.damage().structural.pod: freight 'lost') - only then a key (every other record as it was)
  if (o.structural && o.structural.podFreight === 'lost' && Array.isArray(o.items)) {
    const kg = o.items.filter(p => p && p.space === 'pod').reduce((a, p) => a + (+p.kg || 0), 0);
    if (kg > 0) out.structural.podLost = Math.round(kg * 1000) / 1000;
  }
  return out;
}
// (G2705 CAREER-DAMAGE, §R.4: "free repair everywhere, but after a crash you reset to your STARTING PLACE") A CRASH
// IN THE CAREER: the aeroplane is back where the flight departed from, repaired. Nothing moves in the document while
// it flies (71_ playerArrive), so the row normally stands there already; a departure aerodrome `from` it does not
// stand at puts it there through playerArrive (the hangar it left when it fits, else tied down). The damage record
// (D5's, a write-off too) is cleared and the wear reset - free, no ledger line; GQ5's recovery line at 0 says what
// happened. The clock is not touched (playerClock already took the flown time). The stop itself delivers nothing
// (contractOnStop: wrecked). (doc, slot, from) -> { ok, doc, why, where: playerWhere, line: { k: 'crash', ok: false, text } }
function careerCrashReset(doc, slot, from) {
  if (!doc || !doc.career) return { ok: false, doc, why: 'not a career' };
  if (!slot || !doc.fleet || !doc.fleet[slot]) return { ok: false, doc, why: (slot || 'no airframe') + ' is not in the fleet' };
  let d = doc;
  const W0 = playerWhere(d, slot);
  if (from && W0.aero !== from) { const r = playerArrive(d, slot, from, {}); if (r.ok) d = r.doc; }
  d = playerRecover(d, slot, {}).doc;                          // a clone: the free recovery line (GQ5, at 0)
  delete d.fleet[slot].damage;
  if (typeof playerWearReset === 'function') d = playerWearReset(d, slot).doc;
  const W = playerWhere(d, slot);
  const place = W.aero ? (CONTRACT_FIELDS[W.aero] ? CONTRACT_FIELDS[W.aero].name : fieldName(W.aero)) : 'its hangar';
  return { ok: true, doc: d, why: '', where: W, line: { k: 'crash', ok: false, text: contractText('ev.crash', { n: place }) } };
}
// the load the tracked contract asks for now (the plate's default cargo): the first open sub's load
function careerTrackedLoad(doc) {
  const C = doc && doc.career && doc.career.contracts;
  if (!C || !C.tracked) return null;
  const rec = careerContract(doc, C.tracked), L = C.live[C.tracked] || { stage: 0, subs: [] };
  const st = rec && rec.stages[L.stage];
  if (!st) return null;
  const j = st.subs.findIndex((s, i) => !L.subs[i] && s.load);
  if (j < 0) return null;
  const out = { kg: st.subs[j].load.kg || 0, pax: st.subs[j].load.pax || 0, sub: j };
  // (G2340 FREIGHT) the items the job's load is (what FREIGHT-LOAD packs and the stop record carries)
  if (typeof freightSubItems === 'function') { const it = freightSubItems(st.subs[j], rec); if (it.length) out.items = it; }
  return out;
}
// the tracked build contract's criteria that need the acceptance LEG (a cruise flown: tasKmh, enduranceMin,
// rangeKm) -> [crit] (empty when nothing tracked, not a build, or none flown)
function careerLegCrit(doc) {
  const C = doc && doc.career && doc.career.contracts;
  if (!C || !C.tracked) return [];
  const rec = careerContract(doc, C.tracked);
  if (!rec || rec.kind !== 'build') return [];
  return contractCrit(rec).filter(c => c.k === 'tasKmh' || c.k === 'enduranceMin' || c.k === 'rangeKm');
}

// ---- ACCEPT AS THE HOOK (G2270's acceptVerdict -> G2246's hooks.acceptVerdict) -------------------------------------
// verdictOf(crit[]) -> acceptVerdict's { rows, ok, needsFlight, needsTest } over the build that flew (the page:
// ACCEPT_REC.verdict). Every criterion met -> { ok: true, got: {k: measured} } (the margins feed the bonus);
// any criterion failed -> { ok: false, why }; otherwise pending (a flight or a test still to do) -> { ok: null, why }.
function careerAcceptHook(verdictOf) {
  return function (rec, sub, stop) {
    if (typeof verdictOf !== 'function') return { ok: null, why: 'no acceptance evidence on this page' };
    const crit = (sub && sub.crit) || [];
    if (!crit.length) return { ok: true, got: {} };
    let v;
    try { v = verdictOf(crit, stop); } catch (e) { return { ok: null, why: 'the verdict failed: ' + (e && e.message) }; }
    if (!v || !Array.isArray(v.rows)) return { ok: null, why: 'no verdict' };
    const got = {};
    for (const r of v.rows) if (r.ok && typeof r.value === 'number') got[r.k] = r.value;
    if (v.ok) return { ok: true, got };
    const bad = v.rows.filter(r => r.status === 'fail');
    if (bad.length) return { ok: false, why: bad.map(r => r.k + ' ' + (r.value != null ? r.value : '?') + ' (needs ' + (r.need || (r.op + ' ' + r.v)) + ')').join('; ') };
    const todo = v.rows.filter(r => r.status === 'needs-flight' || r.status === 'needs-test');
    return { ok: null, why: todo.map(r => r.k + ': ' + (r.status === 'needs-flight' ? 'needs a flight' : 'needs a test') + (r.source ? ' (' + r.source + ')' : '')).join('; ') };
  };
}

// ---- THE EVENTS AS WORDS (the arrival card) ----------------------------------------------------------------------
// events (careerOnStop's) -> [{ k, ok, text }]: a load taken on, a sub done, a stage done, the contract done and
// paid (a medal, a building unlocked, the follow-up offered), pending; then the wallet line.
function careerEventLines(res, before, after) {
  const out = [], T = contractText;
  const title = id => { const r = careerContract(after || before, id) || careerContract(before, id); return r ? T(r.title, contractVars(r)) : id; };
  const nm = id => (CONTRACT_FIELDS[id] ? CONTRACT_FIELDS[id].name : fieldName(id));
  const ev = (res && res.events) || [];
  // one line for what moved: a sub inside its finished stage says nothing more, a finished stage inside its finished
  // contract neither
  const has = (k, id, stage) => ev.some(x => x.k === k && x.id === id && (stage == null || x.stage === stage));
  for (const e of ev) {
    if ((e.k === 'sub' && has('stage', e.id, e.stage)) || (e.k === 'stage' && has('done', e.id))) continue;
    if (e.k === 'picked') out.push({ k: e.k, ok: true, text: T('ev.picked', { t: title(e.id), at: nm(e.at) }) });
    else if (e.k === 'sub') out.push({ k: e.k, ok: true, text: T('ev.sub', { t: title(e.id), n: e.stage + 1 }) });
    else if (e.k === 'stage') out.push({ k: e.k, ok: true, text: T('ev.stage', { t: title(e.id), n: e.stage + 1 }) });
    else if (e.k === 'done') {
      out.push({ k: e.k, ok: true, text: T('ev.done', { t: title(e.id), n: cwMoney(e.pay) }) + (e.medal ? ' · ' + T('medal.' + e.medal) : '') });
      if (e.unlock) {
        const m = /^(\w+):(\d+)$/.exec(e.unlock), tr = m && CONTRACT_TRACKS[m[1]];
        out.push({ k: 'unlock', ok: true, text: T('ev.unlock', { n: tr ? T(tr.stages[+m[2] - 1]) : e.unlock }) });
      }
      if (e.followUp) out.push({ k: 'follow', ok: true, text: T('ev.follow', { t: title(e.followUp) }) });
    } else if (e.k === 'pending') out.push({ k: e.k, ok: null, text: T('ev.pending', { t: title(e.id), n: e.why || '' }) });
    // (MISSIONS-P1/P2) a mission failed (and its restart), a lap timed, a line said
    else if (e.k === 'failed') out.push({ k: e.k, ok: false, text: T('ev.failed', { t: title(e.id), n: e.why || '' }) + (e.restart ? ' ' + T('ev.restart') : '') });
    else if (e.k === 'timer') out.push({ k: e.k, ok: true, text: T('ev.timer', { t: title(e.id), n: e.timer.s + ' s' + (e.timer.target != null ? ' / ' + e.timer.target + ' s' : '') }) + (e.timer.pen ? ' · ' + T('ev.strikes', { n: e.timer.strikes, s: e.timer.pen }) : '') + (e.medal ? ' · ' + T('medal.' + e.medal) : '') });
    else if (e.k === 'say' && e.say) out.push({ k: e.k, ok: true, text: (typeof peopleName === 'function' ? peopleName(e.say.who) : e.say.who) + ': ' + T(e.say.text) });
    else if (e.k === 'bonus') out.push({ k: e.k, ok: true, text: T('ev.bonus', { t: title(e.id), n: cwMoney(e.pay) }) });
    else if (e.k === 'site') out.push({ k: e.k, ok: true, text: T('ev.site.' + e.state, { n: e.site }) });
    if (e.k === 'done' && e.handover) {
      const H = e.handover, n = H.profit != null ? T('ev.profit', { n: cwMoney(e.pay), c: cwMoney(H.cost), p: (H.profit < 0 ? '−' : '') + cwMoney(Math.abs(H.profit)) }) : '';
      out.push({ k: 'handover', ok: true, text: T(H.client ? 'ev.handback' : 'ev.handover', { n: H.blueprint || H.slot }) + (n ? ' · ' + n : '') });
    }
    if (e.k === 'done' && e.assess) out.push({ k: 'assess', ok: !e.assess.damaged, text: T(e.assess.damaged ? 'ev.assess.bent' : 'ev.assess.ok', { n: e.assess.why || '' }) });
  }
  if (!out.length && res && res.untouched) {
    const C = before && before.career && before.career.contracts;
    const id = (C && C.tracked) || Object.keys(res.untouched)[0];
    if (id && res.untouched[id]) out.push({ k: 'none', ok: false, text: T('ev.none', { t: title(id), n: res.untouched[id] }) });
  }
  if (after && before && typeof after.wallet === 'number') {
    const d = after.wallet - (before.wallet || 0);
    out.push({ k: 'wallet', ok: d > 0 ? true : null, text: T('ev.wallet', { n: cwMoney(after.wallet) }) + (d ? ' (' + (d > 0 ? '+' : '−') + cwMoney(Math.abs(d)) + ')' : '') });
  }
  return out;
}
const cwMoney = n => String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
