// THE CARD CONTRACT, PHASE 1 (A0, 22 Dec; the user: "a strong contract for import export ... players are coming, at least
// beta testers"; the study flydiy-notes/plans/CARD-CONTRACT-2026-12-22.md). A plane FILE handed in by somebody else is
// read here, at ONE door, and never thrown on:
//   cardParse   the text: a size cap, JSON, the keys that rewire a prototype dropped (`__proto__`, `constructor`,
//               `prototype`), a depth, array and string cap (C6);
//   cardSpecOf  the spec an envelope holds, its version read as spec.v, else the envelope's own v (a hand-made file wrote
//               only the envelope's: it was read as current and skipped its migrators - the four files of the study);
//   cardClean   every value the file states where the default aeroplane holds a number must be a finite number (a numeric
//               string is read as its number, anything else falls back to the default and is REPORTED), a section where
//               a section stands, a list where a list stands; the cage's rows finite or dropped (C6);
//   cardUnknown the parts this game does not have (an engine, a material, a shape, a gear, a mount): what the resolve
//               would silently show instead, named (C5) - the list is clampSpec's own (it is run, not copied);
//   cardRead    all of it, plus a trial build: { ok, card, report } - report.refused says why a file was not opened;
//   cardNote    the report as the lines the garage shows (empty: nothing to say);
//   cardImportName  the slot an imported plane takes: never a career's tag (' @main', ' @c...'), never a name already
//               saved (" (2)", " (3)" ...) (C8).
// Pure (no DOM, no storage): GATES CARDFUZZ, CARDFUTURE and CARDNAME drive the very code the garage's import door runs.
// PHASE 2 (WS-464, 25 Dec; the user: "start and finish the import export stuff please"; the plan's section 8), below the door:
//   cardWrite   the ONE writer of the envelope (C1): the garage's saves and exports, a career purchase, the story's planes,
//               the bench page. GATE CARDWRITERS: no other shipped file writes the tag;
//   cardStamp   the provenance block of a file that leaves (C2): the game, its build, the physics, the format, the day, a
//               card id that is a hash of the design (never a user, a machine or a path);
//   cardExport  'share' (the design and its liveries) and 'backup' (everything) (C8b, C9); cardText: its JSON, a number that
//               is not finite LEFT OUT and named, never written as null;
//   cardCarry / cardKeep / cardUnkeep   what this game does not understand rides on: the file's own unknown keys, the newer
//               format number, a part shown as another with the name it had (C5b; GATE CARDFUTURE);
//   cardClaimPlaque / cardClaimLog   a file's tests and logbook are the sender's word (C7), never this bench's stamp
//               (GATE CARDTRUST);
//   cardDrift   what opening the file changed in the player's own rows (C4): kept, or named on the banner (GATE CARDTRIP).

// THE LIMITS (C6). A real card, measured 22 Dec over the 107 committed plane files: the biggest 85 KB, the deepest 8 levels,
// the longest list 188 entries (pc6_drafting), the longest string 1166 characters. Each cap is 4-25 x that, and far below what
// stalls a phone's main thread.
const CARD_LIMITS = { bytes: 2 * 1024 * 1024, depth: 32, array: 4096, str: 20000,
  // ...and the aeroplane's own lists (the corpus' most: 2 wings, 4 engines): what is past the cap is dropped and REPORTED
  lists: { wings: 6, engines: 12, 'energy.vessels': 32 },
  // ...one livery's content (measured 25 Dec over the 246 committed plane files: the biggest saved livery 2 388 characters,
  // the biggest worn paint + finish 3 091), how many of them, and what rides along unread (cardCarry): 20 x that and more
  livery: 64 * 1024, liveries: 24, carry: 64 * 1024 };
// THE CAREER'S TAG (a slot ' @main', ' @dev', ' @c<id>' is a career's airframe): 74_career.js CAREER_SLOT_TAG, which rides
// the career-only chunk (not loaded in a sandbox); GATE CARDNAME holds the two equal
const CARD_TAG = / @(main|dev|c[0-9a-z]{1,16})$/;
const CARD_BAD_KEY = k => k === '__proto__' || k === 'constructor' || k === 'prototype';
const CARD_NAME_MAX = 60;
const CARD_MOVED_MAX = 6;                // the rows one banner names before "and n more"

const cardGame = () => (typeof GAME_NAMES !== 'undefined' && GAME_NAMES && GAME_NAMES.game) || 'the game';
const cardIsObj = v => !!v && typeof v === 'object' && !Array.isArray(v);

// the caps over a parsed value (an object handed in, or JSON.parse's answer): the first breach, or null
function cardLimitsWhy(o) {
  const L = CARD_LIMITS, st = [[o, 1]];
  let n = 0;
  while (st.length) {
    const [v, d] = st.pop();
    if (++n > 2e6) return 'it holds too many values';
    if (typeof v === 'string') { if (v.length > L.str) return 'a text in it is ' + v.length + ' characters long (the limit is ' + L.str + ')'; continue; }
    if (!v || typeof v !== 'object') continue;
    if (d > L.depth) return 'it is nested more than ' + L.depth + ' levels deep';
    if (Array.isArray(v)) {
      if (v.length > L.array) return 'a list in it holds ' + v.length + ' entries (the limit is ' + L.array + ')';
      for (let i = 0; i < v.length; i++) st.push([v[i], d + 1]);
    } else for (const k of Object.keys(v)) st.push([v[k], d + 1]);
  }
  return null;
}
// a parsed value with the prototype keys taken out, at every depth (a copy; the count rides beside it)
function cardStripKeys(o, out) {
  if (Array.isArray(o)) return o.map(v => cardStripKeys(v, out));
  if (!o || typeof o !== 'object') return o;
  const r = {};
  for (const k of Object.keys(o)) { if (CARD_BAD_KEY(k)) { out.n++; continue; } r[k] = cardStripKeys(o[k], out); }
  return r;
}
function cardParse(text) {
  if (typeof text !== 'string') return { obj: null, dropped: 0, why: 'it is not text' };
  if (text.length > CARD_LIMITS.bytes)
    return { obj: null, dropped: 0, why: 'it is ' + (text.length / 1048576).toFixed(1) + ' MB (a plane file is at most ' + (CARD_LIMITS.bytes / 1048576) + ' MB)' };
  const out = { n: 0 };
  let obj;
  try { obj = JSON.parse(text, (k, v) => { if (CARD_BAD_KEY(k)) { out.n++; return undefined; } return v; }); }
  catch (e) { return { obj: null, dropped: 0, why: (e instanceof RangeError ? 'it is nested too deep' : 'it is not a JSON file') }; }
  const why = cardLimitsWhy(obj);
  return why ? { obj: null, dropped: out.n, why } : { obj, dropped: out.n, why: null };
}
// the version a file states: its spec's, else the envelope's (null: neither - a flat or hand-made spec)
function cardVersionOf(o) {
  if (!cardIsObj(o)) return null;
  const s = cardIsObj(o.spec) ? o.spec : o;
  if (typeof s.v === 'number' && isFinite(s.v)) return s.v;
  if (s !== o && typeof o.v === 'number' && isFinite(o.v)) return o.v;
  return null;
}
// the spec an envelope holds, with the envelope's v when the spec states none (a copy then; else the spec itself)
function cardSpecOf(o) {
  if (!cardIsObj(o) || !cardIsObj(o.spec)) return null;
  const s = o.spec;
  if (!(typeof s.v === 'number' && isFinite(s.v)) && typeof o.v === 'number' && isFinite(o.v) && genIsSectioned(s))
    return Object.assign({}, s, { v: o.v });
  return s;
}

// THE VALUES (C6), in place on the reader's own copy: the default aeroplane (GEN_DEFAULT) says what a row holds
//   cageD: the editor's own cage defaults (garage.js hands CAGE2.cageFromSpec's; the core holds none) - a row whose default is
//   a number and that holds a text, a list or a section falls back to its default, like every other row (null: derive)
function cardClean(spec, rep, cageD) {
  const adj = (path, got, now) => { if (rep.adjusted.length < 200) rep.adjusted.push({ path, got: String(got).slice(0, 40), now }); else rep.more++; };
  const leaf = (node, k, d, path) => {
    const v = node[k];
    if (typeof v === 'number') { if (!isFinite(v)) { delete node[k]; adj(path, v, 'the default'); } return; }
    if (typeof d === 'number') {
      if (v === null || typeof v === 'boolean') return;   // (null: derive; a flag where a number stands reads as 0/1)
      if (typeof v === 'string' && v.trim() !== '' && isFinite(+v)) { node[k] = +v; adj(path, JSON.stringify(v), String(+v)); return; }
      delete node[k]; adj(path, typeof v === 'string' ? JSON.stringify(v) : (Array.isArray(v) ? 'a list' : typeof v), 'the default');
      return;
    }
    if (cardIsObj(d) && v !== null && !cardIsObj(v)) { delete node[k]; adj(path, Array.isArray(v) ? 'a list' : typeof v, 'the default'); return; }
    if (Array.isArray(d) && v !== null && !Array.isArray(v)) { delete node[k]; adj(path, typeof v, 'the default'); return; }
    if (v && typeof v === 'object') walk(v, Array.isArray(v) ? (Array.isArray(d) ? d[0] : undefined) : d, path, Array.isArray(v));
  };
  const walk = (node, d, path, isList) => {
    if (isList) { for (let i = 0; i < node.length; i++) { const v = node[i];
      if (typeof v === 'number' && !isFinite(v)) { node[i] = null; adj(path + '[' + i + ']', v, 'empty'); }
      else if (v && typeof v === 'object') walk(v, Array.isArray(v) ? undefined : d, path + '[' + i + ']', Array.isArray(v)); }
      return; }
    for (const k of Object.keys(node)) leaf(node, k, cardIsObj(d) ? d[k] : undefined, path ? path + '.' + k : k);
  };
  for (const p of Object.keys(CARD_LIMITS.lists)) {
    const ks = p.split('.'), host = ks.length > 1 ? spec[ks[0]] : spec, k = ks[ks.length - 1], cap = CARD_LIMITS.lists[p];
    if (cardIsObj(host) && Array.isArray(host[k]) && host[k].length > cap) { adj(p, host[k].length + ' entries', 'the first ' + cap); host[k].length = cap; }
  }
  walk(spec, typeof GEN_DEFAULT !== 'undefined' ? GEN_DEFAULT : undefined, '', false);
  // the cage: its generator owns the ranges (clampSpec's note), so a row only has to be a usable value - a finite number
  // (a numeric string read as one), true/false, null, or a short list/section of those
  if (cardIsObj(spec.cage)) for (const k of Object.keys(spec.cage)) {
    const v = spec.cage[k];
    const d = cageD && Object.prototype.hasOwnProperty.call(cageD, k) ? cageD[k] : undefined;
    if (typeof v === 'string' && v.trim() !== '' && isFinite(+v) && typeof d !== 'string') { spec.cage[k] = +v; adj('cage.' + k, JSON.stringify(v), String(+v)); continue; }
    if (v == null || d == null || typeof d === 'function') continue;   // (no default known here: another layer's row, left as it is)
    const kind = x => (Array.isArray(x) ? 'a list' : cardIsObj(x) ? 'a section' : typeof x);
    if (kind(v) === kind(d) || (typeof d === 'number' && typeof v === 'boolean')) continue;
    delete spec.cage[k]; adj('cage.' + k, typeof v === 'string' ? JSON.stringify(v) : kind(v), 'the default');
  }
  return spec;
}

// THE PARTS THIS GAME LACKS (C5): what clampSpec does to each named part, on a copy - a value the file names that the
// resolve replaces is a substitution, named here (a legacy word the resolve TRANSLATES is not one: GEN_SURF_LEGACY)
function cardUnknown(spec) {
  const out = [];
  let N, R;
  try { N = genNormaliseSpec(JSON.parse(JSON.stringify(spec))); R = clampSpec(JSON.parse(JSON.stringify(N))); } catch (e) { return out; }
  const eng = k => (typeof POWERPLANTS !== 'undefined' && POWERPLANTS[k] && (POWERPLANTS[k].label || POWERPLANTS[k].name)) || k;
  const said = (what, path, got, shown) => out.push({ what, path, got: String(got).slice(0, 60), shown });
  const legacy = v => typeof GEN_SURF_LEGACY !== 'undefined' && GEN_SURF_LEGACY[v];
  (Array.isArray(N.engines) ? N.engines : []).forEach((e, i) => {
    const r = R.engines && R.engines[i];
    if (!e || !r) return;
    if (e.type != null && e.type !== r.type) said('engine', 'engines[' + i + '].type', e.type, eng(r.type));
    if (e.mount != null && e.mount !== r.mount) said('engine mount', 'engines[' + i + '].mount', e.mount, r.mount);
  });
  const fu = N.fuselage || {}, rf = R.fuselage || {};
  for (const [k, what] of [['material', 'material'], ['shape', 'fuselage shape'], ['covering', 'covering']])
    if (fu[k] != null && fu[k] !== rf[k]) said(what, 'fuselage.' + k, fu[k], rf[k]);
  if (N.gear && R.gear && N.gear.type != null && N.gear.type !== R.gear.type) said('landing gear', 'gear.type', N.gear.type, R.gear.type);
  (Array.isArray(N.wings) ? N.wings : []).forEach((w, i) => {
    const r = R.wings && R.wings[i];
    if (w && w.material != null && !legacy(w.material) && (!r || r.material !== w.material)) said('wing material', 'wings[' + i + '].material', w.material, (r && r.material) || 'the aeroplane\u2019s own');
  });
  for (const f of ['finMaterial', 'stabMaterial']) {
    const v = N.tail && N.tail[f], r = R.tail && R.tail[f];
    if (v != null && !legacy(v) && r !== v) said(f === 'finMaterial' ? 'fin material' : 'tailplane material', 'tail.' + f, v, r || 'the aeroplane\u2019s own');
  }
  return out;
}

// THE DOOR: text (a file, a paste) or a parsed value -> { ok, card, report }. Never throws.
//   opts.source  'file' | 'paste' | ... (the report says it)
//   opts.build   true: a trial build of the cleaned spec - a file the generator cannot build is refused here, before the
//                garage has touched anything (its stand, its slot, its autosave)
//   opts.cage    the editor's cage defaults (cardClean)
//   opts.game    the format this game reads (the gates' newer game; else GEN_SPEC_V)
// card.carry: what rides beside the spec to the next write (cardCarry), or null
function cardRead(input, opts) {
  const o0 = opts || {};
  const rep = { from: o0.source || 'file', v: null, newer: false, game: o0.game != null ? o0.game : (typeof GEN_SPEC_V === 'number' ? GEN_SPEC_V : null), by: null,
                unknown: [], adjusted: [], more: 0, dropped: 0, refused: null };
  const no = why => { rep.refused = why; return { ok: false, card: null, report: rep }; };
  try {
    let o;
    if (typeof input === 'string') { const p = cardParse(input); rep.dropped = p.dropped; if (p.why) return no(p.why); o = p.obj; }
    else { const why = cardLimitsWhy(input); if (why) return no(why); const c = { n: 0 }; o = cardStripKeys(input, c); rep.dropped = c.n; }
    if (cardIsObj(o) && o.what === 'flydiy-fleet') return no('it is an "export all" file of ' + (Array.isArray(o.builds) ? o.builds.length : 'several') + ' aeroplanes - import opens one build (export one from its slot)');
    let env;
    if (cardIsObj(o) && cardIsObj(o.spec)) env = o;
    else if (cardIsObj(o) && (o.wings || o.fuselage || o.cabin || o.cage)) env = { spec: o, name: null };
    else return no('it is not a ' + cardGame() + ' build');
    const spec = JSON.parse(JSON.stringify(cardSpecOf(env)));
    rep.v = cardVersionOf(env);
    rep.newer = rep.v != null && rep.game != null && rep.v > rep.game;
    const carry = cardCarry(env);
    rep.by = carry && carry.from ? cardBy(carry.from) : null;
    if (carry && carry.kept) carry.kept = cardUnkeep(spec, carry.kept, rep.game);
    cardClean(spec, rep, o0.cage);
    rep.unknown = cardUnknown(spec);
    // THE LIVERIES' CONTENT (C6): recipes of a few kB; one past the cap is left out and said
    const big = v => JSON.stringify(v == null ? null : v).length > CARD_LIMITS.livery;
    for (const k of ['paint', 'finish']) if (big(spec[k])) { delete spec[k]; rep.adjusted.push({ path: k, got: 'too big for a livery', now: 'the factory finish' }); }
    let livs = Array.isArray(env.liveries) ? env.liveries : null;
    if (livs) {
      const fit = livs.filter(l => !big(l)).slice(0, CARD_LIMITS.liveries);
      if (fit.length < livs.length) { rep.adjusted.push({ path: 'liveries', got: livs.length + ' of them, or one too big', now: 'the ' + fit.length + ' that fit' }); livs = fit; }
    }
    const objOr = v => (cardIsObj(v) ? v : null);
    const card = { name: typeof env.name === 'string' ? env.name : null, spec,
                   plaque: objOr(env.plaque), log: objOr(env.log),
                   liveries: livs, livery: (typeof env.livery === 'string' ? env.livery : null),
                   ref: objOr(env.ref), carry: carry && (carry.from || carry.kept || carry.extra) ? carry : null };
    if (o0.build) {
      try {
        const def = buildGen(genNormaliseSpec(JSON.parse(JSON.stringify(spec))));
        const m = def && def.params && def.params.gen ? def.params.gen.mass : null;
        if (m != null && !(typeof m === 'number' && isFinite(m))) return no('the plane it describes cannot be built here (its mass is not a number)');
      } catch (e) { return no('the plane it describes cannot be built here (' + String(e && e.message || e).slice(0, 120) + ')'); }
    }
    return { ok: true, card, report: rep };
  } catch (e) { return no('it could not be read (' + String(e && e.message || e).slice(0, 120) + ')'); }
}
// is there anything the player must be told? (a newer file, a part shown as another, a value reset)
const cardNeedsNote = rep => !!rep && (rep.newer || (rep.unknown && rep.unknown.length > 0) || (rep.adjusted && rep.adjusted.length > 0));
// ...and must Save ask first? (what is saved here differs from what the sender made)
const cardNeedsAsk = rep => !!rep && (rep.newer || (rep.unknown && rep.unknown.length > 0));
// the report as the garage's lines (plain text - the garage writes them with textContent)
function cardNote(rep) {
  if (!cardNeedsNote(rep)) return [];
  const G = cardGame(), L = [];
  if (rep.newer) L.push('This plane was made with a newer ' + G + ' (its file format ' + rep.v + ', this one reads ' + rep.game + ')' + (rep.by ? ': ' + rep.by : '') + '.');
  for (const u of rep.unknown) L.push('The ' + u.what + ' \u201c' + u.got + '\u201d is unknown here, shown as ' + u.shown + '.');
  // WS-464: what opening it changed in the player's own rows (cardDrift), apart from the values that could not be used
  const moved = rep.adjusted.filter(a => a.moved), bad = rep.adjusted.filter(a => !a.moved), rows = moved.filter(a => !a.text);
  for (const a of moved) if (a.text) L.push(a.text);
  if (rows.length) L.push('Changed as it was opened: ' + rows.slice(0, CARD_MOVED_MAX).map(a => a.label + ' ' + a.got + ' \u2192 ' + a.now + (a.why ? ' (' + a.why + ')' : '')).join('; ') +
    (rows.length > CARD_MOVED_MAX ? '; and ' + (rows.length - CARD_MOVED_MAX) + ' more' : '') + '.');
  if (bad.length) {
    const n = bad.length + rep.more;
    L.push(n + (n === 1 ? ' value in the file was' : ' values in the file were') + ' not usable and fell back to the default: ' +
      bad.slice(0, 3).map(a => a.path + ' (' + a.got + ')').join(', ') + (n > 3 ? ' ...' : '') + '.');
  }
  if (cardNeedsAsk(rep)) L.push('Saving here would store it as shown, not as it was made.');
  return L;
}
// a name without a career's tag (' @main' ...): the tag means nothing outside the career that wrote it
function cardNoTag(name) { let n = String(name == null ? '' : name); while (CARD_TAG.test(n)) n = n.replace(CARD_TAG, '').trim(); return n; }
// THE IMPORTED PLANE'S SLOT (C8): the file's name, without a career's tag, short, never one already taken
//   taken(name) -> true when a save under that name would write over something
function cardImportName(name, taken) {
  let n = (typeof name === 'string' ? name : '').replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim();
  n = cardNoTag(n).slice(0, CARD_NAME_MAX).trim() || 'Imported plane';
  if (typeof taken !== 'function' || !taken(n)) return n;
  for (let i = 2; i < 1000; i++) { const c = n + ' (' + i + ')'; if (!taken(c)) return c; }
  return n + ' (' + Date.now().toString(36) + ')';
}

// ===========================================================================
// THE WRITER (C1, C2; WS-464) - every door that writes a plane writes THIS object
// ===========================================================================
const cardNum = v => typeof v === 'number' && isFinite(v);
const cardNewLog = () => ({ built: null, tests: [], flights: [] });
// the envelope's own keys, and the ones that are never carried on: a career's slot record (`meta`: { name, career, of },
// app.js careerImportNow), the tools' (a birth's afters, a study's note)
const CARD_KEYS = ['what', 'v', 'card', 'name', 'spec', 'plaque', 'log', 'liveries', 'livery', 'ref', 'kept',
  'meta', 'slot', 'images', 'birth', 'afters', 'note', 'tutorial', 'frozen', 'stock', 'arch', 'design', 'from', 'errors'];
// cardWrite(o) -> the envelope. o: { name, spec, plaque, log, liveries, livery, ref, v, card, carry }.
//   v      the spec's own version (what the file means), else the caller's, else this game's - so a plane read from a newer
//          file and saved here keeps the newer number (C5b)
//   card   the provenance block (cardStamp): on a file that leaves; a save on this device carries only where the plane came
//          from, when it came from a file - a plane born here writes the bytes it always wrote
function cardWrite(o) {
  const s = o.spec, c = o.carry || null;
  const e = { what: 'flydiy-build',
              v: s && cardNum(s.v) ? s.v : cardNum(o.v) ? o.v : (typeof GEN_SPEC_V === 'number' ? GEN_SPEC_V : null) };
  const card = o.card || (c && c.from ? { from: c.from } : null);
  if (card) e.card = card;
  e.name = o.name || null; e.spec = s; e.plaque = o.plaque || null; e.log = o.log || cardNewLog();
  if (o.liveries) { e.liveries = o.liveries; e.livery = o.livery; }
  if (o.ref) e.ref = o.ref;
  if (c && c.kept) e.kept = c.kept;
  if (c && c.extra) for (const k of Object.keys(c.extra)) if (!(k in e) && CARD_KEYS.indexOf(k) < 0) e[k] = c.extra[k];
  return e;
}
// a text's 106-bit fingerprint (two cyrb53 rounds; no secret in it: it names a card and recognises this device's own file)
function cardHash(text) {
  const one = seed => {
    let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
    for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  };
  return one(1) + one(2);
}
// THE PROVENANCE (C2): which game wrote the file, never who. `id` = the design's own hash (the same design, the same id);
// `from` = the card it was opened from, when it was
function cardStamp(o) {
  const canon = v => (Array.isArray(v) ? '[' + v.map(canon).join() + ']' : v && typeof v === 'object'
    ? '{' + Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => JSON.stringify(k) + ':' + canon(v[k])).join() + '}' : JSON.stringify(v === undefined ? null : v));
  const c = { id: 'p' + cardHash(canon([o.spec || null, o.liveries || null])).slice(0, 14),
    game: o.game === 'lab' ? 'lab' : 'wingsmith', build: typeof o.build === 'string' && o.build ? o.build : null,
    physics: typeof PHYSICS_V === 'number' ? PHYSICS_V : null, format: typeof GEN_SPEC_V === 'number' ? GEN_SPEC_V : null,
    made: typeof o.made === 'string' ? o.made : null };
  if (o.from) c.from = o.from;
  return c;
}
// another file's card block as this one keeps it: known keys, short texts, finite numbers (null: nothing usable)
function cardFrom(c) {
  if (!cardIsObj(c)) return null;
  if (c.id == null && c.build == null && c.game == null && cardIsObj(c.from)) c = c.from;   // (a save on this device: only where it came from)
  const out = {};
  for (const k of ['id', 'game', 'build', 'made']) if (typeof c[k] === 'string') out[k] = c[k].slice(0, 40);
  for (const k of ['physics', 'format']) if (cardNum(c[k])) out[k] = c[k];
  return Object.keys(out).length ? out : null;
}
const cardBy = f => cardGame() + (f.game === 'lab' ? ' Lab' : '') + (f.build ? ' build ' + f.build : '') + (f.made ? ', ' + f.made : '');

// WHAT RIDES ALONG UNREAD (C5b): { from, kept, extra } or null
//   extra   the envelope's keys this game has no meaning for, as they were (past CARD_LIMITS.carry: not carried)
//   kept    { v, rows: [{ p, was, now }] }: spec rows an older game could not hold (cardKeep)
function cardCarry(o) {
  if (!cardIsObj(o)) return null;
  const from = cardFrom(o.card);
  let extra = null, kept = null;
  if (o.what === 'flydiy-build') for (const k of Object.keys(o)) if (CARD_KEYS.indexOf(k) < 0 && !CARD_BAD_KEY(k)) (extra = extra || {})[k] = o[k];
  if (extra && JSON.stringify(extra).length > CARD_LIMITS.carry) extra = null;
  if (cardIsObj(o.kept) && Array.isArray(o.kept.rows)) {
    const rows = o.kept.rows.filter(r => cardIsObj(r) && typeof r.p === 'string' && r.p.length <= 200 && r.was !== undefined).slice(0, 200);
    if (rows.length && JSON.stringify(rows).length <= CARD_LIMITS.carry) kept = { v: cardNum(o.kept.v) ? o.kept.v : null, rows };
  }
  return from || extra || kept ? { from, kept, extra } : null;
}
// a row by its path ('wings[0].warp'): read (undefined: not there), and written into sections that exist (false: no place)
const cardSteps = p => p.split(/[.[\]]+/).filter(Boolean);
function cardAt(o, p) { let h = o; for (const k of cardSteps(p)) { if (h == null || typeof h !== 'object' || !Object.prototype.hasOwnProperty.call(h, k)) return undefined; h = h[k]; } return h; }
function cardPut(o, p, v) {
  const ks = cardSteps(p), last = ks.pop();
  if (last === undefined || CARD_BAD_KEY(last)) return false;
  let h = o;
  for (const k of ks) { if (h == null || typeof h !== 'object' || CARD_BAD_KEY(k) || !Object.prototype.hasOwnProperty.call(h, k)) return false; h = h[k]; }
  if (h == null || typeof h !== 'object' || (Array.isArray(h) && !(+last < h.length))) return false;
  h[last] = JSON.parse(JSON.stringify(v)); return true;
}
// WHAT OPENING IT HERE LOSES, read off the file's spec and the one the garage holds after the load: a part this game shows as
// another ({ p, was, now }: the stand-in it wrote), and, in a file of a newer format, a row it has no name for and dropped
// ({ p, was }). `old` = what an earlier game kept already (carried until a game knows it). null: nothing lost
function cardKeep(file, landed, rep, old) {
  const rows = [], has = new Set();
  const add = r => { if (!has.has(r.p) && rows.length < 200) { has.add(r.p); rows.push(r); } };
  for (const u of (rep && rep.unknown) || []) {
    const was = cardAt(file, u.path), now = cardAt(landed, u.path);
    if (was !== undefined && now !== was) add(now === undefined ? { p: u.path, was } : { p: u.path, was, now });
  }
  if (rep && rep.newer) {
    const known = typeof GEN_JOIN_GEAR_WHEN_CHOSEN !== 'undefined' ? GEN_JOIN_GEAR_WHEN_CHOSEN : [];
    const walk = (a, b, d, p) => {
      for (const k of Object.keys(a)) {
        const v = a[k], q = Array.isArray(a) ? p + '[' + k + ']' : p ? p + '.' + k : k;
        if (v == null || (p === '' && (k === 'cage' || k === 'v')) || (p === 'gear' && known.indexOf(k) >= 0)) continue;   // (the cage keeps every row it does not know)
        const dv = Array.isArray(a) ? (Array.isArray(d) ? d[0] : undefined) : cardIsObj(d) ? d[k] : undefined;
        const bv = b == null || typeof b !== 'object' ? undefined : b[k];
        if (bv === undefined && dv === undefined && !Array.isArray(a)) add({ p: q, was: v });
        else if (typeof v === 'object' && bv && typeof bv === 'object') walk(v, bv, dv, q);
      }
    };
    walk(file, landed, typeof GEN_DEFAULT !== 'undefined' ? GEN_DEFAULT : undefined, '');
  }
  for (const r of (old && old.rows) || []) add(r);
  if (!rows.length || JSON.stringify(rows).length > CARD_LIMITS.carry) return null;
  return { v: Math.max((rep && rep.v) || 0, (old && old.v) || 0) || null, rows };
}
// ...AND PUT BACK by a game that knows it: a part whose stand-in is still there and that this game has; a dropped row still
// absent, in a game of that format or later. What stays unknown stays kept -> the rest, or null
function cardUnkeep(spec, kept, game) {
  const rest = [];
  for (const r of kept.rows) {
    const cur = cardAt(spec, r.p);
    let back = false;
    if (r.now !== undefined) {
      if (cur !== r.now) continue;                              // (changed since: the player's own choice stands, nothing to keep)
      const t = JSON.parse(JSON.stringify(spec));
      back = cardPut(t, r.p, r.was) && !cardUnknown(t).some(u => u.path === r.p);
    } else { if (cur !== undefined) continue; back = kept.v != null && game != null && game >= kept.v; }
    if (!back || !cardPut(spec, r.p, r.was)) rest.push(r);
  }
  return rest.length ? { v: kept.v, rows: rest } : null;
}

// ===========================================================================
// A FILE'S TESTS AND LOGBOOK ARE THE SENDER'S WORD (C7): a signature is no answer in a client. Measured again, not verified.
// ===========================================================================
const CARD_CLAIM = 'from the sender, not checked here';
const cardTxt = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').slice(0, n) : cardNum(v) ? String(v) : '');
// the plaque as this bench holds it: every row WITHDRAWN (bench.js: it counts for nothing - no certificate, no sticker, no
// fiche), its verdict kept to be read, and NO fingerprint, so no path of the bench can hold it as this aeroplane's: only a
// run here stamps it. The sheets, the grounding and the "certificate shown" mark are not taken from a file. null: no tests in it
function cardClaimPlaque(pq) {
  const R = cardIsObj(pq) && cardIsObj(pq.results) ? pq.results : null, out = {};
  for (const id of R ? Object.keys(R).slice(0, 40) : []) {
    const r = R[id];
    if (!cardIsObj(r) || r.running || id.length > 40) continue;
    out[id] = { stale: true, claimed: true, ok: false, was: cardTxt(r.verdict || r.was, 160), why: CARD_CLAIM, when: cardTxt(r.when, 10) || null };
  }
  return Object.keys(out).length ? { when: cardTxt(pq.when, 10) || null, trimUse: true, grounded: null, masterShown: false, claimed: true, results: out, sheets: null } : null;
}
// does a plaque hold a row of THIS device's bench? (a save whose rows are all the sender's is not "tested")
const cardOwnTests = pq => !!(pq && pq.results && Object.keys(pq.results).some(id => pq.results[id] && !pq.results[id].claimed));
const cardLogHas = l => cardIsObj(l) && !!(l.built || (Array.isArray(l.flights) && l.flights.length) || (Array.isArray(l.tests) && l.tests.length));
const cardLogRows = l => ({ built: cardTxt(l.built, 10) || null, tests: Array.isArray(l.tests) ? l.tests.filter(cardIsObj) : [], flights: Array.isArray(l.flights) ? l.flights.filter(cardIsObj) : [] });
// the logbook: a new one of the player's own, the sender's beside it under `sender` (shown, never counted, never flown on)
function cardClaimLog(lg) {
  const own = cardLogHas(lg) ? lg : cardIsObj(lg) && cardLogHas(lg.sender) ? lg.sender : null;
  return own ? Object.assign(cardNewLog(), { sender: cardLogRows(own) }) : null;
}
// the logbook of this device's own backup, coming home: whole
function cardOwnLog(lg) {
  if (!cardIsObj(lg)) return null;
  const out = Object.assign({}, lg, cardLogRows(lg));
  if (cardLogHas(out.sender)) out.sender = cardLogRows(out.sender); else delete out.sender;
  return out;
}

// ===========================================================================
// THE TWO FILES A PLAYER TAKES AWAY (C8b, C9)
//   'share'   the design and its liveries, for somebody else: no test result, no logbook, the reference without the
//             blueprint's file name, desk and history
//   'backup'  everything the save holds, for yourself
// Neither carries a career's slot tag or its slot record (the career's own document holds the airframe; an import always
// makes a new one); a backup keeps `log.factory`, the only copy of which design a bought airframe was.
// ===========================================================================
function cardRefShare(ref) {
  const drop = /^(desk|history|file|fileName|filename|path)$/;
  const cut = v => (Array.isArray(v) ? v.map(cut) : cardIsObj(v) ? Object.keys(v).reduce((o, k) => { if (!drop.test(k)) o[k] = cut(v[k]); return o; }, {}) : v);
  return cardIsObj(ref) ? cut(ref) : null;
}
// o: { name, spec, plaque, log, liveries, livery, ref, carry, game, build, made }
function cardExport(o, kind) {
  const share = kind !== 'backup';
  let log = share ? null : o.log;
  if (log && log.story !== undefined) { log = Object.assign({}, log); delete log.story; }
  return cardWrite({ name: cardNoTag(o.name) || null, spec: o.spec, plaque: share ? null : o.plaque, log,
    liveries: o.liveries, livery: o.livery, ref: share ? cardRefShare(o.ref) : o.ref, carry: o.carry,
    card: cardStamp({ spec: o.spec, liveries: o.liveries, game: o.game, build: o.build, made: o.made, from: o.carry && o.carry.from }) });
}
// the file's JSON: { text, lost }. A number that is not finite is LEFT OUT (the row then reads as its default) with its path
// in `lost` - JSON would write null, which means "derive"; in a list of numbers the whole list goes (its places count)
function cardText(env) {
  const lost = [], GONE = {};
  const walk = (v, p) => {
    if (typeof v === 'number') { if (isFinite(v)) return v; lost.push(p || '(root)'); return GONE; }
    if (Array.isArray(v)) { const out = v.map((x, i) => (x === undefined ? null : walk(x, p + '[' + i + ']'))); return out.indexOf(GONE) >= 0 ? GONE : out; }
    if (v && typeof v === 'object') {
      if (typeof v.toJSON === 'function') return v;
      const out = {};
      for (const k of Object.keys(v)) { const r = walk(v[k], p ? p + '.' + k : k); if (r !== GONE) out[k] = r; }
      return out;
    }
    return v;
  };
  const o = walk(env, '');
  return { text: JSON.stringify(o === GONE ? null : o), lost };
}

// ===========================================================================
// WHAT OPENING A FILE CHANGED (C4; the row-by-row trace: tools/cardtrip_trace.js, 107 files, 25 Dec)
// The game flies the aeroplane the garage DRAWS: the cage is the source, the join measures the wing, the tail, the gear, the
// seats and the tanks off it, and the merge writes them over the file's. Three kinds of move come of it:
//   noise     a row at its default left out, a row renamed (dum* -> pil*), the ring rows lifted into the frames' - silent;
//   measured  the outline of a fin, a firewall's section, a wheel's station - the drawing's own numbers, silent;
//   the player's own rows - KEPT, or NAMED here (the rule, A0 25 Dec: no silent change).
// cardDrift(file, landed, o) -> report.adjusted entries, each { path, got, now, moved: true, label, why } or, for a file whose
// two halves disagree, ONE { ..., text } line. Nothing here changes the aeroplane: it only says what the load did.
//   o.cage     the editor's CAGE2 (cageFromSpec / cageToSpec: both sides read by the editor's own code)
//   o.label    row key -> { name, dim, opts } off the editor's own panel, or null
//   o.unknown  the report's unknown parts (named already)
// GATE CARDTRIP holds it on every plane-list file and the validated set, with its own list of what counts as measured.
// ===========================================================================
// the rows that say which aeroplane it is: [path, name, unit, relative tolerance]
const CARD_IDENTITY = [
  ['wings[0].span', 'wing span', ' m', 0.02], ['wings[0].chord', 'wing chord', ' m', 0.02], ['engines[0].type', 'engine', '', 0],
  ['engines[0].mount', 'engine position', '', 0], ['wings[0].position', 'wing position', '', 0], ['bracing.type', 'wing bracing', '', 0],
  ['cabin.seats', 'seats', '', 0], ['prop.D', 'propeller', ' m', 0.02], ['prop.blades', 'propeller blades', '', 0], ['gear.type', 'landing gear', '', 0],
];
// the rows a file states beside the drawing, where the drawing is what flies: [path, name, why, { value: its word }]
const CARD_STATED = [
  ['tail.ctl', 'tailplane', 'as it is drawn', { stabilator: 'all-moving', null: 'fixed, with an elevator' }],
  ['gear.twMode', 'tail wheel', 'as it is drawn', { lock: 'lockable', skid: 'a skid', null: 'steerable' }],
  ['gear.suspension', 'main gear', 'read off the leg that is drawn', { spring: 'spring leg', oleo: 'oleo strut', bungee: 'bungee cord' }],
  ['fuselage.material', 'fuselage structure', 'as it is drawn', { tubeFabric: 'steel tube' }],
  ['fuselage.covering', 'fuselage covering', 'as it is drawn', { skin: 'covered' }],
];
const CARD_WHY = { wgFlapSpan: 'the flap ends short of the aileron', w2FlapSpan: 'the flap ends short of the aileron',
  wgChordTip: 'held to the root chord', w2ChordTip: 'held to the root chord', wgSpan: 'held to the root chord', w2Span: 'held to the root chord' };
// the cowl's rows that READ the firewall while the cowl is fitted to it (_cage_cowl.js FIT MODES: "fitted means the body wins")
const CARD_COWL_FIT = /^(eu\d+r?_)?cw_(aftW|aftH|waist|sqAftTop|sqAftBot|cowlLen|taperW|taperH)$/;
const CARD_SEAT_M = 0.05;                // seats that moved less than this are the measurement's own (the Cub: 3 cm)
const cardFmt = v => (typeof v === 'number' ? String(Math.abs(v) >= 100 ? Math.round(v) : +v.toPrecision(3)) : typeof v === 'string' ? v.slice(0, 40) : String(v));
const cardApart = (a, b, tol) => (cardNum(a) && cardNum(b) ? Math.abs(a - b) > Math.max(1e-9, (tol || 0) * Math.max(Math.abs(a), Math.abs(b))) : JSON.stringify(a) !== JSON.stringify(b));
function cardDrift(file, landed, o) {
  const out = [], opt = o || {};
  if (!cardIsObj(file) || !cardIsObj(landed)) return out;
  // (both sides at this game's format: a migrator that writes a row another way has not changed the plane)
  let base = file;
  try { base = genNormaliseSpec(JSON.parse(JSON.stringify(file))); } catch (e) {}
  const said = p => { const v = cardAt(file, p); return v != null && !((opt.unknown || []).some(u => u.path === p)); };
  const push = (path, label, got, now, why) => out.push({ path, got, now, moved: true, label, why: why || '' });
  // 1. TWO DESCRIPTIONS: the file's figures and its drawing are not the same aeroplane - said once, whatever follows from it
  const two = [];
  const eng = k => (typeof POWERPLANTS !== 'undefined' && POWERPLANTS[k] && (POWERPLANTS[k].label || POWERPLANTS[k].name)) || k;
  for (const [p, name, unit, tol] of CARD_IDENTITY) {
    if (!said(p)) continue;
    const a = cardAt(base, p), b = cardAt(landed, p);
    if (a == null || b == null || !cardApart(a, b, tol)) continue;
    const f = p === 'engines[0].type' ? eng : cardFmt;
    two.push(name + ' ' + f(a) + unit + ' / ' + f(b) + unit);
  }
  for (const [k, name] of [['wings', 'wings'], ['engines', 'engines']])
    if (Array.isArray(file[k]) && Array.isArray(landed[k]) && file[k].length !== landed[k].length) two.push(name + ' ' + file[k].length + ' / ' + landed[k].length);
  if (two.length) {
    const what = two.slice(0, 4).join(', ') + (two.length > 4 ? ' ...' : '');
    out.push({ path: 'spec', got: 'two descriptions', now: 'the drawing', moved: true, label: 'this aeroplane', why: '', text:
      (cardIsObj(file.cage) ? 'This file describes the aeroplane twice, and the two do not match (figures / drawing: ' + what + '). The drawing is the one used.'
        : 'This file has figures but no garage drawing, so the garage drew its own aeroplane (file / drawn: ' + what + ').') });
  }
  // 2. THE GARAGE'S OWN ROWS, both sides read by the editor's own loader (a default left out, a renamed or lifted row: the same)
  const G = opt.cage;
  if (G && typeof G.cageFromSpec === 'function' && typeof G.cageToSpec === 'function' && cardIsObj(file.cage)) {
    let F = null, A = null, D = null;
    const read = s => G.cageToSpec(G.cageFromSpec({ cage: JSON.parse(JSON.stringify(s.cage || {})), gear: s.gear })) || {};
    try { F = read(base); A = read(landed); D = G.cageFromSpec({ cage: {} }); } catch (e) { F = null; }
    const legacy = F && (G.CAGE_LEGACY_KEYS || []).some(k => file.cage[k] != null);
    const fit = Math.round(+(landed.cage || {}).fitNose || 0) > 0;
    if (F) for (const k of Object.keys(F)) {
      if (file.cage[k] == null && !(legacy && /^fr[A-Z]/.test(k))) continue;
      const a = F[k], b = A[k] !== undefined ? A[k] : D[k];
      if (a == null || !cardApart(a, b === undefined ? null : b, 1e-6)) continue;
      if ((k === 'hgFinish' && !(a >= 0)) || (fit && CARD_COWL_FIT.test(k))) continue;   // (-1: "not chosen yet"; a fitted cowl's read-outs)
      const L = (typeof opt.label === 'function' && opt.label(k)) || {};
      const w = v => (L.opts && cardNum(v) && L.opts[Math.round(v)] != null ? String(L.opts[Math.round(v)]) : cardFmt(v) + (L.dim && cardNum(v) ? ' ' + L.dim : ''));
      push('cage.' + k, L.name || k, w(a), b == null ? 'none' : w(b), CARD_WHY[k] || 'held to what this aeroplane can carry');
    }
    // (the one switch the game made for everybody: _cage_gen.js cageFromSpec (5), the user 25 Oct)
    if (file.cage.dashV == null && file.cage.dashStyle != null && Math.round(+file.cage.dashStyle) !== 1 && Math.round(+(landed.cage || {}).dashStyle) === 1)
      push('cage.dashStyle', 'instrument panel', 'box', 'arch', 'every plane made before the arched panel takes it');
  }
  if (two.length) return out;
  // 3. WHAT THE FILE STATES BESIDE THE DRAWING
  for (const [p, name, why, W] of CARD_STATED) {
    if (!said(p)) continue;
    const a = cardAt(base, p), b = cardAt(landed, p) == null ? null : cardAt(landed, p);
    if (a == null || a === b || (b == null && !('null' in W))) continue;
    const w = v => W[String(v)] || cardFmt(v);
    if (w(a) !== w(b)) push(p, name, w(a), w(b), why);
  }
  { // the seats: measured off the drawn ones, but where the people sit is the balance the player trimmed
    const a = cardAt(file, 'cabin.seatsX'), b = cardAt(landed, 'cabin.seatsX');
    let most = null;
    if (Array.isArray(a) && Array.isArray(b)) for (let i = 0; i < Math.min(a.length, b.length); i++)
      if (cardNum(a[i]) && cardNum(b[i]) && Math.abs(a[i] - b[i]) >= CARD_SEAT_M && (!most || Math.abs(a[i] - b[i]) > Math.abs(most[0] - most[1]))) most = [a[i], b[i]];
    if (most) push('cabin.seatsX', 'seats', cardFmt(most[0]) + ' m', cardFmt(most[1]) + ' m behind the firewall', 'measured where they are drawn');
  }
  for (const [p, name] of [['cabin.pilots', 'pilots aboard'], ['cabin.pax', 'passengers aboard']]) {
    const a = cardAt(file, p), b = cardAt(landed, p);
    if (cardNum(a) && cardNum(b) && a !== b) push(p, name, cardFmt(a), cardFmt(b), 'as the seats are filled in the drawing');
  }
  const fl = cardDriftFuel(file, landed);
  if (fl) out.push(fl);
  return out;
}
// the fuel apart: the tanks are fitted a moment AFTER the load (_cage_energy.js commitLater), so the garage asks again then
function cardDriftFuel(file, landed) {
  const a = cardAt(file, 'fuel.litres'), b = cardAt(landed, 'fuel.litres');
  return cardNum(a) && cardNum(b) && Math.abs(a - b) >= 0.5
    ? { path: 'fuel.litres', got: cardFmt(a) + ' L', now: cardFmt(b) + ' L', moved: true, label: 'fuel', why: 'what the tanks as drawn hold' } : null;
}
