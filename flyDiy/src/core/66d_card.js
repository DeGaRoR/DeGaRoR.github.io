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
// Phase 2 (C1 one writer/reader everywhere, C4 the first-load drift, C7 plaques as claims, C9 share vs backup) is listed
// in the study's plan file.

// THE LIMITS (C6). A real card, measured 22 Dec over the 107 committed plane files: the biggest 85 KB, the deepest 8 levels,
// the longest list 188 entries (pc6_drafting), the longest string 1166 characters. Each cap is 4-25 x that, and far below what
// stalls a phone's main thread.
const CARD_LIMITS = { bytes: 2 * 1024 * 1024, depth: 32, array: 4096, str: 20000,
  // ...and the aeroplane's own lists (the corpus' most: 2 wings, 4 engines): what is past the cap is dropped and REPORTED
  lists: { wings: 6, engines: 12, 'energy.vessels': 32 } };
// THE CAREER'S TAG (a slot ' @main', ' @dev', ' @c<id>' is a career's airframe): 74_career.js CAREER_SLOT_TAG, which rides
// the career-only chunk (not loaded in a sandbox); GATE CARDNAME holds the two equal
const CARD_TAG = / @(main|dev|c[0-9a-z]{1,16})$/;
const CARD_BAD_KEY = k => k === '__proto__' || k === 'constructor' || k === 'prototype';
const CARD_NAME_MAX = 60;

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
function cardClean(spec, rep) {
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
    if (typeof v === 'string' && v.trim() !== '' && isFinite(+v)) { spec.cage[k] = +v; adj('cage.' + k, JSON.stringify(v), String(+v)); }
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
function cardRead(input, opts) {
  const o0 = opts || {};
  const rep = { from: o0.source || 'file', v: null, newer: false, game: (typeof GEN_SPEC_V === 'number' ? GEN_SPEC_V : null),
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
    cardClean(spec, rep);
    rep.unknown = cardUnknown(spec);
    const objOr = v => (cardIsObj(v) ? v : null);
    const card = { name: typeof env.name === 'string' ? env.name : null, spec,
                   plaque: objOr(env.plaque), log: objOr(env.log),
                   liveries: Array.isArray(env.liveries) ? env.liveries : null, livery: (typeof env.livery === 'string' ? env.livery : null),
                   ref: objOr(env.ref) };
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
  if (rep.newer) L.push('This plane was made with a newer ' + G + ' (its file format ' + rep.v + ', this one reads ' + rep.game + ').');
  for (const u of rep.unknown) L.push('The ' + u.what + ' \u201c' + u.got + '\u201d is unknown here, shown as ' + u.shown + '.');
  if (rep.adjusted.length) {
    const n = rep.adjusted.length + rep.more;
    L.push(n + (n === 1 ? ' value in the file was' : ' values in the file were') + ' not usable and fell back to the default: ' +
      rep.adjusted.slice(0, 3).map(a => a.path + ' (' + a.got + ')').join(', ') + (n > 3 ? ' ...' : '') + '.');
  }
  if (cardNeedsAsk(rep)) L.push('Saving here would store it as shown, not as it was made.');
  return L;
}
// THE IMPORTED PLANE'S SLOT (C8): the file's name, without a career's tag, short, never one already taken
//   taken(name) -> true when a save under that name would write over something
function cardImportName(name, taken) {
  let n = (typeof name === 'string' ? name : '').replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim();
  while (CARD_TAG.test(n)) n = n.replace(CARD_TAG, '').trim();
  n = n.slice(0, CARD_NAME_MAX).trim() || 'Imported plane';
  if (typeof taken !== 'function' || !taken(n)) return n;
  for (let i = 2; i < 1000; i++) { const c = n + ' (' + i + ')'; if (!taken(c)) return c; }
  return n + ' (' + Date.now().toString(36) + ')';
}
