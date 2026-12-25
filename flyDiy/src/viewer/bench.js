// ============================================================
// THE ENGINEERING BENCH (G64) — where a build earns its numbers.
// CERTIFIED (G208) — where it keeps them.
//
// The user's own framing, and the reason the plaque does not simply appear:
// "let's have a test section. We could run the test to get the plaque numbers,
// but also resurrect the wing loading... That's the engineering section before
// you try and roll out. Once the tests are passed the data gets filled."
//
// So the plaque starts EMPTY. It is a certificate, and a certificate you get
// for free is not one. Running a test fills it. And (G208, the user: "There
// needs to be more decorum around the process of doing this tests,
// certifications need to be awarded. The plane should keep its
// certifications, unless something changes in there") a certificate is now
// AWARDED, DATED, KEPT and WITHDRAWN:
//
//   AWARDED   a test that passes awards its certificate in a card over the
//             view — the stamp, the sticker it earns, the date. A test that
//             fails says what it found and what to turn, and awards nothing.
//   DATED     every result carries the day it was measured.
//   KEPT      every result carries a FINGERPRINT of the aeroplane it was
//             measured on — the join's spec with the cosmetic blocks (paint,
//             finish, meta) removed. A rebuild compares fingerprints and only
//             a build whose physics changed loses its certificates; a new
//             colour, a decal or a name never does. Before G208 every slider
//             pixel cleared the whole bench.
//   WITHDRAWN a certificate the build outgrew stays on the row, struck
//             through, with the reason, until the test is run again.
//   WORN      the awarded certificates are the stickers on the fuselage
//             (stickers.js reads BENCH_STATE().certs) — one roundel per
//             passed test, on both flanks, on the stand and in flight.
//
// AND THE TEST IS WATCHED. A live test freezes the interface (nothing else
// answers while the sim is being stepped) and reports as it goes: the phase
// strip, the clock, the live numbers, the circuit drawn in plan as it is
// flown with height against time under it, the pilot's verdicts as they
// arrive, and an abort. The user: "you may want to 'freeze' the interface
// and report on progress, with as much feedback as possible."
//
// THE TESTS ARE A DECLARED LIST, not a pair of buttons — a new test is a row
// in TESTS below plus whatever it needs on the bridge, and the UI, the
// staleness, the verdict line, the logbook entry, the seal and the sticker
// all follow from the row. Two kinds:
//   instant  a computation. It returns its verdict from `run`.
//   live     it steps the sim, so it starts, is polled, and ends. The bench
//            shows the physical aeroplane while it runs, because watching the
//            wing bend IS the test.
// Neither kind may invent a threshold: the verdicts below are the generator's
// own (`flyableCircuit`) and the rig's own (`state.verdict`). Nothing in this
// file is physics; G208 changed how the tests are run, shown and kept.
// ============================================================

// ---------------------------------------------------------------------------
// THE DECLARED TESTS.
// `needs` names the bridge calls a row uses, so a row that outruns the bridge
// says so instead of throwing halfway through a run. `steps` is the phase
// strip the run card shows for a live test; `stepOf` maps the sim's own
// phase name onto it.
// ---------------------------------------------------------------------------
// A STORED RESULT IS TEXT (GATE CARDESC): the copy of a result the panel draws - every word of it (the verdict, what it was,
// why, the days, the suspension's and the re-check's, the report's lines and rungs) escaped here, once, so the row below joins
// plain text to its markup whatever the save held. No result holds markup of its own (the award card and the report have
// always escaped them). The key issues, the design rows and the advice go through as they are: their own renderers escape
function benchText(r) {
  if (!r || typeof r !== 'object') return null;
  const own = { key: 1, design: 1, advice: 1, destroy: 1 };
  const say = v => (v == null || typeof v === 'number' || typeof v === 'boolean' ? v
    : String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'));
  const all = o => { const c = {}; for (const k of Object.keys(o)) c[k] = say(o[k]); return c; };
  const c = {};
  for (const k of Object.keys(r)) {
    const v = r[k];
    c[k] = own[k] ? v : k === 'lines' ? (Array.isArray(v) ? v.filter(l => l && typeof l === 'object').map(all) : null)
      : k === 'rungs' ? (Array.isArray(v) ? v.map(say) : null)
      : (k === 'suspended' || k === 'recheck') && v && typeof v === 'object' ? all(v) : say(v);
  }
  return c;
}

// G2640: THE DESIGN CHECK, rendered - one line a row, the level's mark, the
// value, and for a warn or a fail the reason and what to change. Pure (the
// rows are data: the core makes them, CERT-SLIM reads the same ones).
function benchDesignHtml(d) {
  if (!d || !d.rows || !d.rows.length) return '';
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const mark = { pass: '✓', warn: '!', fail: '✗' };
  const n = k => d.rows.filter(r => r.level === k).length;
  return '<div class="bDc"><span>design check · ' + n('pass') + ' pass · ' + n('warn') + ' warn · ' + n('fail') + ' fail</span>' +
    d.rows.map(r => '<div class="bDcR ' + esc(r.level) + '" title="' + esc(r.limit) + '">' +
      '<i>' + mark[r.level] + '</i><b>' + esc(r.label) + '</b><em>' +
      (r.value == null ? (r.level === 'pass' ? 'stable' : '—') : esc(r.value) + (r.unit ? ' ' + esc(r.unit) : '')) + '</em>' +
      (r.level !== 'pass' ? '<div>' + esc(r.why) + (r.fix ? '<br>→ ' + esc(r.fix) : '') + '</div>' : '') +
      benchAdviceHtml(r.advice, esc) +
      '</div>').join('') + '</div>';
}
// HEAT-NET ADVISORY (the user 23 Dec: "advisory only for now, with the new model"): the cooling row's second opinion, one
// line under it - the new air model's margin, its level, what limits and the hint. Shown, never the row's level: today's
// law still decides the certificate (62_gen_aero genHeatAdvice, GATE HEATNET ADVISORY)
function benchAdviceHtml(a, esc) {
  if (!a || a.margin == null) return '';
  const lim = { engine: 'the engine\'s fins limit', outlet: 'the way out limits', inlet: 'the inlets limit' }[a.limit] || '';
  return '<div class="bDcA ' + esc(a.level) + '">new air model (advisory): <em>' + esc(a.margin) + ' x</em> ' + esc(a.level) +
    (lim ? ' · ' + lim : '') + (a.hint ? ' — ' + esc(a.hint) : '') + '</div>';
}

// EDITOR-WINS 1b (the user 6 Dec): THE ROWS OUTSIDE THEIR TESTED RANGE - a typed value past a slider's end is accepted and
// the row turns amber; the bench check lists them here, read live off the editor (CAGE_UI.outOfRange), so the verdict
// above is read knowing the aeroplane stands where the sliders were never tested.
function benchRangeHtml() {
  let L = [];
  try { const C = typeof window !== 'undefined' && window.CAGE_UI; L = (C && C.outOfRange && C.outOfRange()) || []; } catch (e) { L = []; }
  if (!L.length) return '';
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const n = v => { const a = Math.abs(+v); return a >= 100 ? (+v).toFixed(0) : a >= 10 ? (+v).toFixed(1) : (+v).toFixed(3); };
  return '<div class="bRange"><span>outside the tested range · ' + L.length + (L.length === 1 ? ' row' : ' rows') + '</span>' +
    L.map(r => '<div class="bRangeR"><b>' + esc(r.label || r.k) + '</b> <em>' + n(r.v) + '</em> <i>tested ' + n(r.lo) + ' – ' + n(r.hi) + '</i></div>').join('') + '</div>';
}

// DESIGN-AIDS: THE KEY ISSUES, rendered - FIRST on a failed or warned bench check (the user: "crystal clear on what
// fails and what to do, without the need of scrolling through its full report. Only a number of key issues with
// remedial suggestions"): what fails in plain words with its number, the remedy sized from the model, and which
// certificate it belongs to. Pure (the rows are 64c genKeyIssues's).
function benchKeyHtml(r) {
  const K = r && r.key;
  if (!K || !K.length) return '';
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const rejects = k => k.tier === 'safe' && k.level === 'fail' && !k.proposed;
  const tag = k => rejects(k) ? 'not safe to fly' : k.tier === 'safe' ? (k.level === 'fail' ? 'safety · proposed: a warning for now' : 'safety · warning')
                                : 'commercial · robust and practical';
  return '<div class="bKey"><span>' + (K.some(rejects) ? 'key issues' : 'warnings') + (r.keyPending ? ' · sizing the remedies…' : '') + '</span>' +
    K.map(k => '<div class="bKeyR ' + (rejects(k) ? 'fail' : 'warn') + '">' +
      '<b>' + esc(k.title) + '</b>' + (k.value != null ? ' <em>' + esc(k.value) + (k.unit ? ' ' + esc(k.unit) : '') + '</em>' : '') +
      '<i>' + tag(k) + '</i>' +
      (k.what ? '<div>' + esc(k.what) + '</div>' : '') +
      (k.remedy ? '<div class="bKeyFix">→ ' + esc(k.remedy) + '</div>' : '') + '</div>').join('') + '</div>';
}
// WS-243 (the user 7 Dec: "a well designed pop up ... showing the failures on the bench and the suggestions ... crisp
// messaging", "at the top, so it does not hide the plane"; A0: the card a PRESSED bench check ends on had gone quiet with
// G3780). THE BENCH REPORT: the result read off the bench check's own result `r` - no verdict, no threshold, no number of
// its own. The fixes are what withholds the certificate (a safe-to-fly key issue that is not `proposed`, a gating line
// that failed: the wing and the structure, the water take-off); the notes are the rest of the key issues. Each item: the
// finding in plain words, the remedy as the hero (the first sized option; the stabiliser's first when the model sized
// one), the predicted result where the remedy states it ("- to a margin of 5 %"), the other options, and the editor part
// that holds the lever (the "Show me" button). Pure: GATE BENCHREPORT reads it.
const BENCH_REPORT_FOOT = ['Found on the bench, not in the air.', 'The bench caught it. Here is the fix.', 'Every fix measured on your aeroplane, not guessed.'];
const BENCH_REPORT_PARTS = [
  [/stabili[sz]er|elevator|tailplane/i, 'stab'], [/\bfin\b|rudder/i, 'fin'], [/lift strut|strut/i, 'struts'],
  [/propeller/i, 'prop'], [/engine|power(plant)?\b|thrust/i, 'engine'], [/tank|fuel/i, 'energy'], [/float|step/i, 'floats'],
  [/tail ?wheel|third wheel|nose (wheel|leg)/i, 'third'], [/gear|wheel|mains?\b|tyre/i, 'mains'],
  [/kg forward|ballast|\bCG\b|loading|seat/i, 'balance'], [/door|egress/i, 'access'], [/wing|span|construction|fixation/i, 'wings'],
];
const BENCH_REPORT_GROUPS = { pitch: 'stab', balance: 'balance', power: 'engine', ground: 'mains', water: 'floats', access: 'access',
                              structure: 'wings', wb: 'energy', ctl: 'fin' };
function benchReportPart(text, id) {
  for (const [re, k] of BENCH_REPORT_PARTS) if (re.test(String(text || ''))) return k;
  const g = String(id || '').split('.')[0];
  return BENCH_REPORT_GROUPS[g] || BENCH_REPORT_GROUPS[String(id || '').replace(/^aid\./, '')] || null;
}
// a remedy's words -> { hero, result, alts }: " - to a margin of 5 %" is the predicted result; ", or " and "; " the options
function benchReportRemedy(s) {
  let t = String(s || '').trim().replace(/\.$/, '');
  if (!t) return { hero: '', result: '', alts: [] };
  let result = '';
  const m = t.match(/\s+-\s+(to (?:a |an )?[^;]+)$/i);
  if (m) { result = m[1].replace(/^to (?:a |an )?/i, '').replace(/^margin of /i, 'margin '); t = t.slice(0, m.index); }
  // a margin the remedy reaches is named by the garage's own band (64b genMarginBand: 'stable' at 5 % and over)
  const mg = /^margin (-?[\d.]+) %$/.exec(result);
  if (mg && typeof genMarginBand === 'function') { const bd = genMarginBand(+mg[1] / 100); if (bd && bd.title) result = bd.title + ', ' + result; }
  const opts = t.split(/,\s+or\s+|;\s+/).map(x => x.trim()).filter(Boolean);
  // (the stabiliser first when the model sized it: the one a player reads at a glance)
  let i = opts.findIndex(o => /stabili[sz]er/i.test(o) && !/cannot/i.test(o));
  if (i < 0) i = opts.findIndex(o => !/cannot/i.test(o));
  if (i < 0) i = 0;
  const cap = x => x.charAt(0).toUpperCase() + x.slice(1);
  return { hero: cap(opts[i] || t), result, alts: opts.filter((o, j) => j !== i) };
}
// the finding, crisp: the issue's words to their first clause (the rest is the full report's, one tap away)
const benchReportFind = s => String(s || '').split(/\s+[-—]\s+|;\s+/)[0].trim();
// the advisor's measured lever (benchLeverLine: "lift struts (fixation): tip 4.1 % · 61 % of yield") -> its parts
function benchReportLever(x) {
  const m = /^(.*?)\s*\(([^)]*)\):\s*tip ([\d.]+) %/.exec(String(x || ''));
  if (!m) return null;
  return { label: m[1], row: m[2], tip: +m[3], held: +m[3] <= LOAD_TIP_CAP && !/BROKE|DIVERGED/.test(x) };
}
function benchReportModel(r, reg) {
  if (!r || r.running || r.stale) return null;
  const rejects = k => k.tier === 'safe' && k.level === 'fail' && !k.proposed;
  const fixes = [], notes = [];
  for (const k of r.key || []) {
    const R = benchReportRemedy(k.remedy);
    const item = { id: k.id, title: k.title || '', find: benchReportFind(k.what), full: k.what || '',
                   hero: R.hero, result: R.result, alts: R.alts, part: benchReportPart(R.hero, k.id) || benchReportPart(k.title, k.id) };
    (rejects(k) ? fixes : notes).push(item);
  }
  // a GATING line that failed (the wing and the structure, the water take-off) - its why, its fix, and the advisor's
  // measured levers as the options (the first lever that held - its tip within LOAD_TIP_CAP - is the hero)
  for (const l of r.lines || []) {
    if (l.ok || l.advisory) continue;
    const A = (l.id === 'load' && r.advice && r.advice.lines ? r.advice.lines : []).map(benchReportLever).filter(v => v && v.held);
    const cap = x => x.charAt(0).toUpperCase() + x.slice(1);
    const R = A.length ? { hero: cap(A[0].label), result: 'held, the tip bends ' + A[0].tip.toFixed(1) + ' %', alts: A.slice(1).map(v => v.label) }
                       : benchReportRemedy(l.fix);
    fixes.push({ id: 'line.' + l.id, title: l.name, find: benchReportFind(l.why || l.verdict), full: [l.why, l.note].filter(Boolean).join(' · '),
                 hero: R.hero, result: R.result, alts: R.alts.slice(0, 3),
                 part: l.id === 'hydro' ? 'floats' : l.id === 'load' ? 'wings' : null,   // (fixation, construction, span: the wing's rows)
                 pending: l.id === 'load' && !!(r.advice && !r.advice.done) });
  }
  if (!r.ok && !fixes.length) {
    const R = benchReportRemedy(r.fix);
    fixes.push({ id: 'verdict', title: String(r.verdict || 'not passed').toLowerCase().replace(/^./, c => c.toUpperCase()),
                 find: benchReportFind(r.why || r.note), full: r.why || r.note || '', hero: R.hero, result: R.result, alts: R.alts, part: benchReportPart(R.hero) });
  }
  const n = fixes.length;
  return {
    reg: reg || '', ok: !!r.ok && !n, fixes, notes,
    head: n ? n + (n === 1 ? ' fix' : ' fixes') + ' before first flight' : 'Ready for first flight',
    sub: n ? (notes.length ? 'then ' + notes.length + ' note' + (notes.length > 1 ? 's' : '') + ' worth a look' : '')
           : notes.length ? notes.length + ' note' + (notes.length > 1 ? 's' : '') + ' worth a look' : 'every check passed',
    pending: !!r.keyPending || fixes.some(f => f.pending),
    when: r.when || '',
  };
}
function benchReportHtml(M, foot) {
  if (!M) return '';
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const item = (f, kind) => '<div class="bxRow ' + kind + '"' + (f.full ? ' title="' + esc(f.full) + '"' : '') + '>' +
    '<i class="bxMark">' + (kind === 'fix' ? '✕' : '!') + '</i>' +
    '<div class="bxBody"><div class="bxFind"><b>' + esc(f.title) + '</b>' + (f.find ? ' <span>' + esc(f.find) + '</span>' : '') + '</div>' +
    (f.hero ? '<div class="bxFix"><b>' + esc(f.hero) + '</b>' + (f.result ? '<em>' + esc(f.result) + '</em>' : '') + '</div>'
            : f.pending ? '<div class="bxFix wait"><b>measuring what would help…</b></div>' : '') +
    (f.alts && f.alts.length ? '<div class="bxAlt">or ' + f.alts.map(esc).join(' · or ') + '</div>' : '') + '</div>' +
    (f.part ? '<button class="bxGo" data-part="' + esc(f.part) + '">Show me</button>' : '') + '</div>';
  // the fixes alone when there are any (the card is the plane's headroom: the notes are counted in the head and wait in
  // the bench panel); on a pass, the notes worth a look
  const rows = M.fixes.length ? M.fixes.slice(0, 4).map(f => item(f, 'fix')) : M.notes.slice(0, 4).map(f => item(f, 'note'));
  return '<div class="bxHead"><div class="bxKick">bench check' + (M.reg ? ' · <b>' + esc(M.reg) + '</b>' : '') +
      (M.pending ? '<span class="bxWait">sizing the fixes…</span>' : '') + '</div>' +
    '<div class="bxTitle"><i class="bxBig">' + (M.ok ? '✓' : M.fixes.length) + '</i><b>' + esc(M.ok ? M.head : M.head.replace(/^\d+\s+/, '')) + '</b>' +
      (M.sub ? '<span>' + esc(M.sub) + '</span>' : '') + '</div>' +
    '<button class="bxX" title="close (Esc)">✕</button></div>' +
    (rows.length ? '<div class="bxRows n' + Math.min(rows.length, 4) + '">' + rows.join('') + '</div>' : '') +
    '<div class="bxFoot"><b>' + esc(foot || (M.ok ? 'Checked on the bench before it ever leaves the ground.' : BENCH_REPORT_FOOT[0])) + '</b>' +
      '<span>' + (M.fixes.length ? 'every fix measured on this aeroplane' : 'the full report is in the bench panel') + '</span></div>';
}
// DESIGN-AIDS D5: "flies a circuit" - a climb of 0.3 m/s and a take-off within 1100 m (genShakedown's flyableCircuit);
// on FLOATS the take-off is the hydroplane test's (its own gating row), so only the climb is asked here. Pure.
function benchCircuit(s, floats) {
  const why = [];
  const climbs = (s && s.climbRate || 0) >= 0.3, runs = (s && s.TORun || 0) <= 1100;
  if (!climbs) why.push('it climbs ' + benchNum(s && s.climbRate, 2) + ' m/s');
  if (!runs && !floats) why.push('it needs ' + benchNum(s && s.TORun, 0) + ' m to take off');
  return { flies: floats ? climbs : (s ? !!s.flyableCircuit : false), why, floats: !!floats };
}
// the commercial certificate's one line
function benchCommLine(r) {
  const C = r && r.comm;
  if (!C) return '';
  return C.verdict === 'pass' ? 'commercial ✓ robust and practical'
       : C.verdict === 'warn' ? 'commercial ✓ with ' + C.warn + ' note' + (C.warn > 1 ? 's' : '')
       : 'commercial ✗ ' + C.n + ' issue' + (C.n > 1 ? 's' : '');
}
// TANK-FIT: the editor's tank verdicts as design-check rows (one FAIL a tank that does not fit; none when they all
// do, or when no editor is loaded - the core's own rows then stand alone)
function benchTankRows() {
  const E = typeof window !== 'undefined' ? window.CAGE_ENERGY : null;
  let rs = null;
  try { rs = E && E.results ? E.results() : null; } catch (e) { rs = null; }
  if (!Array.isArray(rs)) return [];
  const out = [];
  rs.forEach((r, i) => {
    if (!r || r.ok || r.unmounted) return;              // (an unmounted pod is the core's row, wb.tank<i>)
    // (tier 'safe': the AIRWORTHINESS certificate - DESIGN-AIDS' GEN_CERT_TIER reads r.tier first; an unfit tank is not
    //  safe to fly a mission in, the user 3 Nov; never `proposed`)
    out.push({ id: 'wb.tank' + i, group: 'wb', tier: 'safe', label: 'Tank ' + (i + 1) + ' fits (' + ((r.bay && r.bay.name) || (r.v && r.v.bay) || 'its bay') + ')',
               level: 'fail', value: Math.round((r.v && r.v.capacity) || 0), unit: 'L',
               limit: 'the drawn tank clears every drawn surface by 5 mm and the crew by 10 mm',
               why: (r.why || []).join('; ') || 'it does not fit',
               fix: 'move or resize the tank (the red bead marks the contact), or pick the nose bay\'s auto-fit' });
  });
  return out;
}

// WING-WORDS (the user, 21 Dec): the load test in shares of what is REQUIRED, 100 % = passes. STIFFNESS is the bend: the
// cap (LOAD_TIP_CAP, 15 % of the half-wing at the ultimate load) over the tip's bend there - 26.9 % bent reads "56 % of
// the stiffness it needs: it must be 1.8 times stiffer". STRENGTH is the break: the g it held over the ultimate it must
// hold (5.7 g) - "It broke at 4.2 g, 74 % of the 5.7 g it must hold: the left engine mount let go first". Whole %, the
// "times" to one decimal, "about" where the share is read off a coarse step (a dynamic lever run's breakAt)
function benchLoadWords(st) {
  const U = (st && st.ult) || 5.7, cap = (st && st.tipCap) || LOAD_TIP_CAP;
  const pct = v => Math.round(v), x1 = v => (Math.round(v * 10) / 10).toFixed(1);
  const out = { stiffPct: null, stiffness: '', stiffLine: '', strengthPct: null, strength: '', holdsLine: '' };
  if (st && st.ultPct != null && isFinite(st.ultPct) && st.ultPct > 0) {
    const s = 100 * cap / st.ultPct;
    out.stiffPct = pct(s);
    out.stiffLine = 'Stiffness: ' + out.stiffPct + ' % of what it needs (the tip bends ' + benchNum(st.ultPct, 1)
      + ' % of the half-wing at ' + benchNum(U, 1) + ' g; ' + cap + ' % at most)';
    out.stiffness = 'The wing reaches ' + out.stiffPct + ' % of the stiffness it needs: it must be ' + x1(st.ultPct / cap)
      + ' times stiffer';
  }
  if (st && st.verdict === 'BROKE UP' && st.breakAt != null && isFinite(st.breakAt)) {
    out.strengthPct = pct(100 * st.breakAt / U);
    const F = st.breakFirst || {};
    out.strength = 'It broke at ' + benchNum(st.breakAt, 1) + ' g, ' + out.strengthPct + ' % of the ' + benchNum(U, 1)
      + ' g it must hold: ' + (F.how === 'collapse' ? 'the whole wing gave way, bent past ' + cap + ' % of the half-wing'
        : (F.part || ('a ' + (F.cls || 'structure') + ' member')) + ' let go first');
  } else if (st && st.verdict === 'BROKE UP') {
    out.strength = 'A part let go before the ' + benchNum(U, 1) + ' g it must hold';
  } else if (st && st.verdict !== 'SIM DIVERGED') {
    out.holdsLine = 'Strength: holds the ' + benchNum(U, 1) + ' g it must';
  }
  return out;
}

// G3780: THE WING LOADING'S VERDICT, one function for the rig's last state - the quick run's (the bench's thread,
// unpaced) and the watched rig's (kept as a DEV tool)
function benchLoadVerdict(st) {
  if (!st) return { verdict: 'no wing to load', ok: false };
  // G1800: the rig's NaN / velocity-guard ending is 'SIM DIVERGED' (the numbers' fault, not a member); 'BROKE UP'
  // stays the structure's, for the damage layer's test to destruction (DMG-D2a)
  const diverged = st.verdict === 'SIM DIVERGED', broke = diverged || st.verdict === 'BROKE UP';
  const bent = st.ultPct != null && isFinite(st.ultPct) && st.ultPct > LOAD_TIP_CAP;
  const overYield = st.ultYield != null && isFinite(st.ultYield) && st.ultYield >= 100;
  const ok = !broke && !bent;
  // WING-WORDS (the user, 21 Dec: "the worst member 449 % of the yield [estimate] does not mean anything to me" / "It reaches
  // 80 % of required rigidity. Changing for composite gives 110 %, passing"): the two numbers that DECIDE, each as a share
  // of what is required, 100 % passing (benchLoadWords). The per-class yield estimate decides nothing and is off the plaque
  const W = benchLoadWords(st);
  const why = diverged ? 'the simulation diverged before the ultimate load (a numerical fault, not a member)'
            : [broke ? W.strength : '', bent ? W.stiffness : ''].filter(Boolean).join('; ');
  return {
    done: true,
    verdict: broke ? st.verdict : bent ? 'NOT STIFF ENOUGH — ' + W.stiffPct + ' %' : 'HELD',
    ok,
    note: diverged ? '' : [W.stiffLine, broke ? '' : W.holdsLine].filter(Boolean).join(' · '),
    why,
    warn: '',
    fix: ok ? '' : 'the levers below are measured on this wing: fixation (lift struts), '
       + 'construction (an aluminium or carbon wing), span.',
    // the advisor runs after a fail OR a warning
    advise: !ok || overYield,
    // G1832 (DMG-D2a): and with the damage layer on, the free test to destruction: LIMIT / ULTIMATE / BROKE-AT
    destroy: !diverged,
  };
}

// G3780: THE HYDROPLANE'S VERDICT, one function for the run's end - the quick run's (to the end, quietly: app.js
// hydroQuick) and the watched one's
function benchHydroVerdict(r) {
  if (!r) return { verdict: 'no run', ok: false };
  if (r.none) return { verdict: 'NO WATER TO RUN ON', ok: false, note: 'this world has no sea lane, or the build has no floats' };
  const A = r.adv, why = [], fix = [];
  const off = !!r.lift && !r.bad;
  if (r.bad) why.push('the simulation diverged on the water');   // G1800
  if (A && A.reserve < 1.8) { why.push('the floats are UNDERSIZED: the pair displaces ' + benchNum(A.reserve, 2) + ' x the weight (1.8 needed)'); fix.push('a bigger float — the catalogue puts ' + benchNum(A.grossKg, 0) + ' kg on the ' + A.recommend); }
  if (!off && r.hump.R >= 0.8 * r.TW) { why.push('the hump costs R/W ' + benchNum(r.hump.R, 2) + ' at ' + benchNum(r.hump.V * 3.6, 0) + ' km/h against ' + benchNum(r.TW, 2) + ' of thrust — no margin to climb it'); fix.push('more thrust or less weight over the hump: a finer propeller pitch (seaplane is the finest), a bigger engine, fuel off'); }
  if (!off && A && A.narrow) { why.push('the floats are NARROW for the weight (' + A.line.replace(/^.*NARROW: /, '') + ')'); fix.push('the catalogue' + String.fromCharCode(39) + 's row for ' + benchNum(A.grossKg, 0) + ' kg is the ' + A.recommend); }
  if (!off && r.ventMax < 0.5) { why.push('the step never ventilated (air ' + benchNum(r.airMax, 2) + '): the chine sits too deep'); fix.push('a wider or longer float, or less weight — the chine must ride within the step\'s height of the surface'); }
  if (!off && r.trimMax > 14) { why.push('the trim ran to ' + benchNum(r.trimMax, 0) + '° nose-up'); fix.push('the step further aft under the CG, or less back-stick'); }
  if (!off && !why.length) why.push('it reached ' + benchNum(r.Vmax * 3.6, 0) + ' km/h on the water and stayed there (' + String(r.phase).toLowerCase() + ')');
  return {
    done: true,
    verdict: off ? 'LIFTS OFF THE WATER' : r.bad ? 'SIM DIVERGED' : (r.ventMax < 0.5 || r.hump.R >= 0.8 * r.TW) ? 'STUCK AT THE HUMP' : 'STAYED ON THE WATER',
    ok: off,
    // FLAGSHIP 10 Nov (the Twin's fiche): the lift-off as numbers, not only inside the note - the fiche's water take-off
    lift: off ? { t: r.lift.t, dist: r.lift.dist, V: r.lift.V } : null,
    note: 'hump R/W ' + benchNum(r.hump.R, 2) + ' at ' + benchNum(r.hump.V * 3.6, 0) + ' km/h · T/W ' + benchNum(r.TW, 2)
        + ' · step air ' + benchNum(r.ventMax, 2) + ' · trim ' + benchNum(r.trimMin, 0) + '…' + benchNum(r.trimMax, 0) + '°'
        + (off ? ' · off at ' + benchNum(r.lift.t, 0) + ' s, ' + benchNum(r.lift.dist, 0) + ' m, ' + benchNum(r.lift.V * 3.6, 0) + ' km/h' : '')
        + (A ? ' · floats ' + benchNum(A.reserve, 2) + ' x the ' + benchNum(A.grossKg, 0) + ' kg (' + A.verdict + ')' : ''),
    why: why.join('; '),
    fix: fix.join('; '),
  };
}

// THE HOT DAY (G72; a line of the bench check since USER 6 Dec): the same take-off and climb, out of a hot mountain strip,
// against the generator's own flyableCircuit bar (0.3 m/s, 1100 m). ADVISORY (G107): "works hot and high" is a capability,
// not airworthiness - said, never withholding the certificate. Its verdict and messages are the retired row's, word for word.
function benchDaltVerdict(d) {
  if (!d) return { verdict: 'not measurable', ok: false };
  const hot = d.cases.filter(c => c.id === 'hot')[0];
  if (!hot) return { verdict: 'not measurable', ok: false };
  const climbs = (hot.climbRate || 0) >= 0.3 && (hot.TORun || 0) <= 1100;
  const why = [];
  if ((hot.climbRate || 0) < 0.3) why.push('climbs ' + benchNum(hot.climbRate, 2) + ' m/s');
  if ((hot.TORun || 0) > 1100) why.push('needs ' + benchNum(hot.TORun, 0) + ' m');
  return {
    verdict: climbs ? 'WORKS HOT AND HIGH' : 'SEA LEVEL ONLY — ' + why.join(', '),
    ok: climbs,
    note: benchNum(hot.densAlt, 0) + ' m density altitude: ' + benchNum(hot.TORun, 0) + ' m take-off, '
        + benchNum(hot.climbRate, 2) + ' m/s climb on ' + benchNum((hot.power || 1) * 100, 0) + '% power · service ceiling '
        + (d.serviceCeiling == null ? 'above ' + benchNum(d.ceilingCap, 0) + ' m, which is as far as this model will claim'
                                    : benchNum(d.serviceCeiling, 0) + ' m'),
    fix: climbs ? '' : 'thin air takes power and lift together: weight off first, then installed power; a turbocharged or '
       + 'electric powerplant holds its output with height.',
  };
}
// THE BENCH CHECK'S LINES (USER 6 Dec, bench-one-1): the rows that were their own tests, read into the one report - each
// { id, name, verdict, ok, advisory, note, why, fix, warn }. The wing and the structure GATE the certificate (as the wing
// loading row did); the hot day and the crosswind are said (advisory, as they were: the crosswind's number is the design
// check's own rudder row, the one the contracts read - 72_accept xwindKt). `r` is the bench check's result, changed in place.
function benchLines(api, r, Lin) {
  const lines = [];
  // THE WING AND THE STRUCTURE, SOLVED (genLoadStatic through app.js api.loadStatic): the rig's verdict rule on its numbers
  // (a caller with no solver - a tool's stub api - gets the report without the wing's line, never a fail it did not measure)
  const hasL = typeof api.loadStatic === 'function';
  let L = null;
  // (WS-513: Lin, the line computed off the page - the quick path's api.loadStaticAsync; otherwise the page computes it)
  if (Lin !== undefined) L = Lin;
  else { try { L = hasL ? api.loadStatic() : null; } catch (e) { L = { error: e.message }; } }
  const lv = !L ? { verdict: 'not measured', ok: false, note: 'no wing to load' }
    : L.error ? { verdict: 'not measured', ok: false, note: L.error }
    : L.verdict === 'NOT SOLVED' ? { verdict: 'NOT SOLVED', ok: false, why: L.why, fix: 'a member the wing needs is missing or slack: the wing page\'s fixation and construction' }
    : L.ok === false ? { verdict: 'not measured', ok: false, note: L.why || 'no wing to load' }
    : benchLoadVerdict(L);
  if (hasL) lines.push({ id: 'load', name: 'Wing and structure', verdict: lv.verdict, ok: !!lv.ok, note: lv.note || '', why: lv.why || '', fix: lv.fix || '', warn: lv.warn || '' });
  if (L && !L.error) r.load = { limitPct: L.limitPct, ultPct: L.ultPct, ultYield: L.ultYield, worstCls: L.worstCls, ms: L.ms, static: true,
                               breakAt: L.breakAt != null ? L.breakAt : null, part: L.breakFirst && L.breakFirst.part || null };
  // THE HOT DAY
  let D = null;
  try { D = typeof api.densAlt === 'function' ? api.densAlt() : null; } catch (e) { D = null; }
  const dv = benchDaltVerdict(D);
  lines.push({ id: 'dalt', name: 'Hot day', advisory: true, verdict: dv.verdict, ok: !!dv.ok, note: dv.note || '', fix: dv.fix || '' });
  // THE CROSSWIND (the design check's rudder row)
  const row = r.design && r.design.rows ? r.design.rows.filter(x => x.id === 'ctl.rudder')[0] : null;
  const kt = row && row.value != null ? +row.value : NaN, need = benchBound('crosswind limit') * 1.944;
  if (isFinite(kt)) lines.push({ id: 'xwind', name: 'Crosswind', advisory: true, ok: kt >= need,
    verdict: kt >= need ? 'HOLDS ' + benchNum(kt, 0) + ' KT ACROSS' : 'WEAK IN A CROSSWIND — ' + benchNum(kt, 0) + ' kt',
    note: 'the rudder holds ' + benchNum(kt, 0) + ' kt of crosswind (the bar: ' + benchNum(need, 0) + ' kt)',
    fix: kt >= need ? '' : benchWhyFix('crosswind limit') });
  r.lines = lines;
  // the wing gates: a fail withholds the certificate, its why and fix join the report's; a warning or a fail asks the advisor
  if (hasL && !lv.ok) {
    if (r.ok) r.verdict = 'FLIES, BUT THE WING FAILS';
    r.ok = false;
    r.why = [r.why, 'the wing and the structure: ' + (lv.why || lv.verdict)].filter(Boolean).join('; ');
    r.fix = [r.fix, lv.fix].filter(Boolean).join('; ');
  }
  if (hasL && lv.advise) r.advise = true;
  if (lv.destroy && L && !L.error && L.ok !== false) r.destroy = true;
  if (lv.warn) r.warn = [r.warn, lv.warn].filter(Boolean).join('; ');
  return r;
}
// ...and on a float build, the hydroplane's line (its short run's verdict, benchHydroVerdict): it gates, as its row did
function benchHydroLine(r, hv) {
  (r.lines || (r.lines = [])).push({ id: 'hydro', name: 'Water take-off', verdict: hv.verdict, ok: !!hv.ok, note: hv.note || '', why: hv.why || '', fix: hv.fix || '' });
  r.hydro = hv;   // (the fiche's water take-off reads it: plane_fiche via BENCH_STATE().results.hydro)
  if (!hv.ok) {
    if (r.ok) r.verdict = 'FLIES, BUT NOT OFF THE WATER';
    r.ok = false;
    r.why = [r.why, 'the water take-off: ' + (hv.why || hv.verdict)].filter(Boolean).join('; ');
    r.fix = [r.fix, hv.fix].filter(Boolean).join('; ');
  }
  return r;
}

const BENCH_TESTS = [
  {
    id: 'shake',
    name: 'Bench check',
    blurb: 'Trim, balance and field length; the wing and the structure at 3.8 g and 5.7 g; the hot day and the crosswind' +
           ' - and on floats, the water take-off. One press, one report.',
    // ONE BENCH CHECK (USER 6 Dec: "a single bench check, the hot day test wrapped into the main check, and a quick
    // calculation for the wings and the structure integrity, without simulation. The messages are good and clear. We can
    // keep the certifying flight. 2 stickers only: bench check and test flight"). The rows that were the wing loading,
    // the density altitude, the crosswind and the hydroplane are LINES of this report (benchLines: their own verdicts and
    // messages, as they were); the wing loading is SOLVED (66_gen_cert genLoadStatic: the bench's sandbag case as three
    // static equilibria, milliseconds) instead of stepped; the hydroplane stays its short run, on a float build only. A
    // float build waits for it (quick); every other build settles at once.
    kind: 'quick',
    needs: ['shake'],
    run(api) { const r = this.core(api); if (r && r.design !== undefined) benchLines(api, r); return r; },
    quick(api, done) {
      const self = this;
      const go = () => {
        let r;
        try { r = self.core(api); } catch (e) { r = { verdict: 'threw: ' + e.message, ok: false }; }
        if (!r || r.design === undefined) { done(r); return; }   // (not measurable: no lines to add)
        const rest = L => {
          try { benchLines(api, r, L); } catch (e) { r.lines = (r.lines || []).concat([{ id: 'lines', name: 'Report', verdict: 'threw: ' + e.message, ok: false }]); r.ok = false; }
          const floats = typeof api.hasFloats === 'function' && !!api.hasFloats();
          if (floats && typeof api.hydroQuick === 'function') {
            try { api.hydroQuick(h => { benchHydroLine(r, benchHydroVerdict(h)); done(r); }); }
            catch (e) { benchHydroLine(r, { verdict: 'not run', ok: false, note: e.message }); done(r); }
          } else done(r);
        };
        // WS-513: the wing line off the page when the page can (app.js api.loadStaticAsync: the bench worker), the row
        // "measuring" meanwhile; a tool's api without it computes the line in benchLines, as before
        if (typeof api.loadStaticAsync === 'function') {
          let got = false;
          try { api.loadStaticAsync(L => { if (got) return; got = true; rest(L === undefined ? null : L); }); }
          catch (e) { if (!got) { got = true; rest({ error: e.message }); } }
        } else rest(undefined);
      };
      if (typeof api.shakeReady === 'function') api.shakeReady(go); else go();
    },
    // genShakedown: a cruise trim probe for the neutral point, a second sim
    // settled on a flat plane for the stance, and the mass ledger. It has
    // measured all of this since G4; what it has never had is a reason to run.
    core(api) {
      const s = api.shake();
      if (!s) return { verdict: 'not measurable', ok: false };
      // DESIGN-AIDS D5 (the user 3 Nov): A FLOAT BUILD'S TAKE-OFF IS THE HYDROPLANE TEST'S (its own gating row: the
      // run from rest to lift-off on the sea lane), not the land take-off estimate - benchCircuit
      const floats = typeof api.hasFloats === 'function' && !!api.hasFloats();
      const CI = benchCircuit(s, floats);
      const why = CI.why.slice();
      // G2640 DESIGN-TRUST: THE DESIGN CHECK rides the bench check (the user:
      // "the first bench check should be able to detect something bad from the
      // numbers alone ... deterministic check with real pointers"). The rows
      // are the core's (64b_gen_design.js, genShakedown's `design`); a FAIL
      // row withholds the certificate and its fix is the card's fix; a WARN
      // row is said and certifies.
      const dsg = s.design && s.design.rows ? {
        verdict: s.design.verdict,
        rows: s.design.rows.map(r => ({ id: r.id, group: r.group, label: r.label, level: r.level,
                                        value: r.value, unit: r.unit, limit: r.limit, why: r.why, fix: r.fix })) } : null;
      // DESIGN-AIDS: the aids' rows join the design check's (the room draws the same numbers: app.js GARAGE_AIDS), the door
      // swing from the editor's own check when it has answered (PILLAR-ANCHORS: CAGE_DOORSWING), and THE TIERS decide
      // (64b GEN_CERT_TIER, the user 3 Nov: "Planes get certified when they're safe to fly, they get their commercial
      // certification when they're robust and practical"): only a safe-to-fly fail withholds this certificate; a
      // commercial fail is a warning on it (a row marked `proposed` - a new safe check awaiting the user's ruling - too)
      let A = null;
      try { A = typeof api.aids === 'function' ? api.aids() : null; } catch (e) { A = null; }
      const aidRows = (A && A.rows ? A.rows : []).slice();
      try {
        const DS = typeof window !== 'undefined' ? window.CAGE_DOORSWING : null, rep = DS && DS.last, PS = typeof window !== 'undefined' ? window.PILLAR_SITE : null;
        if (rep && rep.doors && rep.doors.length) {
          const red = rep.doors.filter(d => d.red);
          aidRows.push({ id: 'aid.doors', group: 'access', tier: 'comm', label: 'Doors open fully (egress)', level: red.length ? 'fail' : 'pass',
            value: red.length, unit: 'blocked', limit: 'every door swings 0-90 deg with ' + rep.redMM + ' mm clear of every part (the editor\'s door-swing check)',
            why: red.length ? red.map(d => PS && PS.swingLine ? PS.swingLine(d) : d.key).join('; ') : 'every door swings clear',
            fix: red.length ? 'move what the door meets (a strut root, the wing) or the door\'s hinge edge' : '' });
        }
      } catch (e) {}
      if (aidRows.length) {
        const keep = r => ({ id: r.id, group: r.group, label: r.label, level: r.level, value: r.value, unit: r.unit, limit: r.limit,
                             why: r.why, fix: r.fix, tier: r.tier, proposed: !!r.proposed, ...(r.advice ? { advice: r.advice } : {}) });
        if (dsg) dsg.rows = dsg.rows.concat(aidRows.map(keep));
      }
      // TANK-FIT (the user, 3 Nov: an unfit tank is "red warning and refusal of certification, but flies"): each tank
      // that does not fit is a SAFE-tier FAIL row (benchTankRows), so the tiers below withhold the airworthiness certificate
      if (dsg) for (const r of benchTankRows()) if (!dsg.rows.some(q => q.id === r.id)) dsg.rows.push(r);
      if (dsg && dsg.rows.some(r => r.level === 'fail')) dsg.verdict = 'fail';
      const allRows = dsg ? dsg.rows : [];
      const TI = typeof genCertTiers === 'function' ? genCertTiers(allRows) : null;
      const dFail = TI ? TI.safeFail : allRows.filter(r => r.level === 'fail');
      for (const r of dFail) why.push(r.label.toLowerCase() + ' fails (' + r.value + (r.unit ? ' ' + r.unit : '') + ')');
      const flies = CI.flies, sound = !dFail.length;
      // the key issues: the 3-5 rows that matter, in plain words, each with its sized remedy (64c genKeyIssues); the
      // static margin's levers are measured after (the bench's thread: startKey)
      let key = [];
      try { key = typeof api.keyIssues === 'function' ? api.keyIssues(s, A) : []; } catch (e) { key = []; }
      if (!flies) key.unshift({ id: 'shake.circuit', tier: 'safe', level: 'fail', title: 'Cannot fly a circuit',
        what: (CI.why.join('; ') || 'climb or field length') + (floats ? ' (the bar: a climb of 0.3 m/s or more; the take-off is the hydroplane test\'s)'
                                                                   : ' (the bar: a climb of 0.3 m/s or more, a take-off within 1100 m)'),
        remedy: 'power against weight: a bigger engine, a finer propeller pitch, less structure, or more wing area' });
      // THE COMMERCIAL CERTIFICATE's data (Game reads it through BENCH_STATE().comm, which adds the airworthiness): its
      // verdict over every row (a fail of either tier fails it; a circuit it cannot fly too), the counts, and the ids
      const comm = TI ? { verdict: !flies ? 'fail' : TI.comm, n: TI.commFail.length + (flies ? 0 : 1), warn: TI.warns.length,
                          fails: TI.commFail.map(r => r.id).concat(flies ? [] : ['shake.circuit']),
                          notes: TI.warns.filter(r => r.level === 'warn').map(r => r.id) } : null;
      return {
        verdict: !flies ? 'WILL NOT FLY A CIRCUIT' : !sound ? 'FLIES, BUT THE DESIGN FAILS' : 'FLIES A CIRCUIT',
        ok: flies && sound,
        design: dsg,
        key: key.slice(0, 5),
        keyLevers: key.some(k => k.id === 'pitch.sm' || k.id === 'aid.range'),
        comm,
        // the plaque is this test's real output; the line here is its headline
        note: benchNum(s.Vs * 3.6, 0) + ' km/h stall · ' +
              benchNum(s.climbRate, 2) + ' m/s climb · ' +
              (floats ? benchNum(s.TORun, 0) + ' m take-off (land estimate; on floats the hydroplane test decides)' : benchNum(s.TORun, 0) + ' m take-off'),
        why: why.join('; '),
        fix: !flies ? 'power against weight: a bigger engine, a finer '
           + 'propeller pitch, less structure, or more wing area. The plaque\'s rows say which.'
           : dFail.map(r => r.fix).filter(Boolean).join('; '),
        fills: 'plaque',
        // G208: THE TRIM ADVISOR's first reading — the tunnel's stabiliser
        // setting, in degrees; the elevator is neutral at cruise by its
        // construction (genTrim), so the advice is "start neutral"
        stabDeg: (s.stabTrim != null && isFinite(s.stabTrim)) ? s.stabTrim * 180 / Math.PI : null,
      };
    },
  },
  // (USER 6 Dec, bench-one-1: THE WING LOADING AND THE DENSITY ALTITUDE ROWS ARE RETIRED - lines of the one bench check:
  // benchLines; their verdicts and messages kept as they were - the wing loading's benchLoadVerdict on the solved case, the hot
  // day's benchDaltVerdict. Their stickers go with them: STICKER_ORDER is the two, the bench check and the test flight)
  {
    // A REAL FLIGHT (A9, the user: "the test flight is too long and not
    // cinematic enough — do the three first tests, award the global one
    // after the first actual successful flight"). G107 flew a hidden second
    // sim on the test pilot for 420 s, then the crosswind ladder, and nobody
    // could watch either. This row now HANDS OFF: it rolls the aeroplane
    // out, the pilot flies its own circuit on the real world with the camera
    // cutting to the phases, and the certificate is awarded when the
    // aeroplane ARRIVES — through app.js's logFlight → BENCH_FLIGHT_LOGGED,
    // which also fires for a flight you flew by hand: a landing is a
    // landing. The fingerprint is taken at roll-out (the arming), so an
    // edit made while the aeroplane is out is not what got certified.
    id: 'flight',
    name: 'Test flight',
    blurb: 'A circuit on the pilot, out on the field — awarded on arrival, yours or the pilot’s.',
    kind: 'flown',              // no freeze, no poll: the game is the test
    steps: ['taxi', 'take-off', 'climb', 'cruise', 'approach', 'landing'],
    // THE TEST CARD (G107.1): the two setpoints the game imposes on the
    // flight. Blank = the pilot's own circuit. The pilot clamps an unsafe ask
    // (never below its own approach speed or safe height) and SAYS so, and
    // the plaque prints asked-vs-flown. Units are the UI's; app.js converts.
    card: [{ k: 'alt', label: 'altitude', unit: 'm', ph: 'auto' },
           { k: 'V', label: 'speed', unit: 'km/h', ph: 'auto' }],
    needs: ['testFlight'],
    start(api, cv, fp) {
      const num = s => { const v = parseFloat(s); return isFinite(v) && v > 0 ? v : null; };
      const V = num(cv && cv.V);
      return api.testFlight({ alt: num(cv && cv.alt), V: V ? V / 3.6 : null, fp });
    },
    // the verdict, from what the flight brought back (BENCH_FLIGHT_LOGGED)
    judge(f) {
      const rep = f.report || { verdicts: [], outcome: null, landing: null };
      const L = rep.landing || null, T = f.td || null;
      const eventful = (rep.verdicts || []).length > 0;
      // WS-088 (28 Nov, the user's register: "Lazair and Chinook are certified despite flying extremely badly"): AN
      // ARRIVAL IS NOT ENOUGH. The pilot measures the flight as it flies it (43_pilot PILOT_FQ: the pitch, the wings and
      // the height held on the settled leg, the attitude, the speed over the stall, the controls on their stops) and a
      // FAIL there withholds the certificate - the aeroplane landed, but it flew badly. A flight flown by hand is the
      // person's flying, not the aeroplane's (its rule stays: a landing is a landing); a report from before the measure
      // (no rep.quality) keeps the arrival's rule
      const Q = rep.quality && Array.isArray(rep.quality.rows) ? rep.quality : null;
      const qBad = !!f.arrived && !f.manual && !!Q && Q.level === 'fail';
      const qFails = qBad ? Q.rows.filter(r => r.level === 'fail') : [];
      const ok = !!f.arrived && !qBad;
      // DMG-D4b (train 41): a damaged aeroplane is not certified, and the card says why in plain words (app.js flArrival)
      const dmg = !ok && f.damaged ? String(f.damaged) : null;
      return {
        verdict: ok ? (f.manual ? 'ARRIVED, BY HAND' : eventful ? 'FLEW THE CIRCUIT, WITH NOTES' : 'FLEW THE CIRCUIT')
                    : qBad ? 'ARRIVED, BUT FLEW BADLY'
                    : dmg ? 'NOT CERTIFIED'
                    : String(f.outcome || rep.outcome || 'no arrival').toUpperCase().replace(/-/g, ' '),
        damaged: dmg, wreck: !ok && !!f.wreck,
        ok,
        note: (L ? 'landing run ' + benchNum(L.run, 0) + ' m · touchdown '
                 + benchNum(L.sink, 2) + ' m/s · ' + benchNum(L.pastAim, 0) + ' m past the aim'
               : T ? 'touchdown ' + benchNum(T.sink, 2) + ' m/s at ' + benchNum(T.V * 3.6, 0) + ' km/h'
               : 'no landing')
          + (f.t ? ' · ' + benchNum(f.t / 60, 0) + ' min' : '')
          + (eventful ? ' · ' + rep.verdicts.map(v => v.code).join(', ') : '')
          + (qFails.length ? ' · flew badly: ' + qFails.map(r => r.label.toLowerCase() + ' ' + r.value + (r.unit ? ' ' + r.unit : '')).join(', ') : ''),
        quality: Q,
        fix: ok ? '' : qBad ? 'Not certified - it landed, but flew badly: ' + qFails.map(r => r.label.toLowerCase() + ' (' + r.value + (r.unit ? ' ' + r.unit : '') + '; ' + r.limit + ') - ' + r.why).join('; ') + '.'
           : dmg ? 'Not certified - the aeroplane was damaged: ' + dmg + '.'
           : 'the phase it stopped in names the problem: a rejected take-off is '
           + 'power or field, a climb that never came is power against weight, '
           + 'a broken circuit is control authority.',
        fills: 'plaque',
        // G208: THE TRIM ADVISOR's measured reading — the elevator the pilot
        // held on the settled downwind (43_pilot.js report.trimDe)
        trim: (!f.manual && rep.trimDe != null && isFinite(rep.trimDe)) ? rep.trimDe : null,
      };
    },
  },
  // (G3780: THE CROSSWIND LADDER IS GONE - the user 26 Oct: "No long tests that would need to re-run". Its number is
  // the design check's own rudder row, ctl.rudder, the one the contracts read (72_accept xwindKt); the crosswind
  // roundel follows it (benchInit xwindCert). 42_crosswind.js and app.js's xwind driver stay for DEV.)
  // (USER 6 Dec, bench-one-1: THE HYDROPLANE ROW IS RETIRED - a line of the one bench check on a float build, its short run
  // kept: the bench check's quick waits for api.hydroQuick, benchHydroVerdict's verdict and messages as they were)
  {
    // THE BELLY POD (G2410, BELLY-POD; FREIGHT-2026-10-07.md §4: "it needs a bench first"). A row for a build that
    // carries one (spec.pod.on), off the shakedown's own `pod` sheet (64_gen_build, 60d_gen_pod, 66_gen_cert): the
    // pod's lowest point against the ground or the water in each attitude, its drag area and what it costs the
    // cruise and the climb (measured on this aeroplane's probe), the CG with it full against the margin, and the
    // pod's mounts at the certificate's limit load. ADVISORY (the engineer's handbook: shown, not forbidden): a pod
    // that strikes reads its clearance and awards nothing, and it never withholds the airworthiness certificate.
    id: 'pod',
    name: 'Belly pod',
    blurb: 'The pod against the ground or the water, its drag, the CG with it full, its mounts at limit load.',
    kind: 'instant',
    advisory: true,
    // no roundel on the fuselage: it measures an option the build carries, it is not a rating the aeroplane wears
    // (stickers.js STICKER_ORDER stays the six; GATE BENCH holds every other row to its sticker)
    sticker: false,
    when: api => typeof api.hasPod === 'function' && api.hasPod(),
    needs: ['shake'],
    run(api) {
      const s = api.shake(), p = s && s.pod;
      if (!p || !p.clearance) return { verdict: 'not measurable', ok: false };
      const C = p.clearance, w = C.worst, b = p.balance || {}, c = p.cruise || {}, M = p.mountRows;
      const why = [], fix = [];
      if (!(w.clear > 0)) { why.push('it strikes ' + w.name + ' (' + benchNum(w.clear, 2) + ' m)');
                            fix.push('a shallower pod, longer gear legs, or the pod further forward'); }
      for (const l of C.legs || []) if (!l.ok) { why.push(l.name); fix.push('the pod clear of the ' + (l.id === 'nose' ? 'nose leg' : 'tailwheel') + ': shorter, or moved'); }
      if (b.staticMargin != null && b.staticMargin < (typeof GEN_MARGIN_BANDS !== 'undefined' ? GEN_MARGIN_BANDS.comfy : 0.05)) {
        why.push('full, its static margin is ' + benchNum(b.staticMargin, 2));
        fix.push('load it lighter, or move the pod forward');
      }
      const ok = !why.length;
      return {
        verdict: ok ? (C.warn ? 'POD FITS — CLOSE TO THE GROUND' : 'POD FITS') : 'POD REFUSED — ' + why[0],
        ok,
        note: C.rows.map(r => r.name + ' ' + benchNum(r.clear, 2) + ' m').join(' · ') +
              ' · ' + benchNum(p.cda, 3) + ' m² drag, ' + benchNum((c.dV || 0) * 3.6, 1) + ' km/h cruise, ' +
              benchNum(c.dClimb, 2) + ' m/s climb · full (' + benchNum(p.maxKg, 0) + ' kg) CG ' +
              (b.cgPct != null ? benchNum(b.cgPct * 100, 0) + '% MAC' : benchNum(b.cgX, 2) + ' m') +
              ', margin ' + benchNum(b.staticMargin, 2) +
              (M ? ' · mounts ' + benchNum(M.worstUp / 1000, 2) + ' kN a fitting at +' + benchNum(M.limit, 1) + ' g' : ''),
        why: why.join('; '),
        fix: fix.join('; '),
        clear: w.clear,
        fills: 'plaque',
      };
    },
  },
];

// USER 6 Dec (bench-one-1): the rows retired into the bench check's lines - their results leave a restored save
const BENCH_RETIRED = ['load', 'dalt', 'xwind', 'hydro'];
const benchNum = (v, d) => (v == null || !isFinite(v)) ? '—' : v.toFixed(d);
// the plaque's own thresholds and fixes (plaque.js), so a card and a row
// can never disagree about a number
const benchBound = label => {
  try { const B = (typeof window !== 'undefined' && window.PLAQUE && window.PLAQUE.BOUNDS) || null;
        return (B && B[label] && B[label].lo != null) ? B[label].lo : 4; } catch (e) { return 4; }
};
const benchWhyFix = label => {
  try { const W = (typeof window !== 'undefined' && window.PLAQUE && window.PLAQUE.WHY) || null;
        return (W && W[label] && W[label].fix) || ''; } catch (e) { return ''; }
};
// THE TIP CAP (A9): the deflection past which the wing loading certificate
// is not awarded, in % of the semispan at the ultimate load. GATE FLEX's
// reality figures (tools/test_flex.js): real aeroplanes bend ~0.3-1 % at
// 1 g, 2-4 % at the 3.8 g limit; 8 % at 1 g is its 'folds in bending' bar.
// Fifteen at 5.7 g is generous to every honest structure and still refuses
// a wing bending a sixth of its span.
const LOAD_TIP_CAP = 15;
// the advisor's line for one measured lever (bench_worker.js): "lift struts
// (fixation): tip 4.1 %" — a control that exists, and the number it buys
// G1832 (DMG-D2a): the free test to destruction's line on the wing loading's row and card (pure: GATE DMGCERT reads
// it): LIMIT / ULTIMATE / BROKE AT, and the part that came off first (its break group: "wing0R:strut" -> the right
// wing's strut)
const benchDestroyLine = D => {
  if (!D) return '';
  if (!D.done) return 'the test to destruction (free): running past the ultimate…';
  if (D.error) return 'the test to destruction did not run (' + D.error + ')';
  const side = c => (c === 'L' ? 'left ' : c === 'R' ? 'right ' : '');
  const part = D.key ? String(D.key).replace(/^wing(\d)([LR]?):/, (m, p, c) => 'the ' + side(c) + 'wing\'s ')
    .replace(/^eng([LR]?)(2|Aft)?:/, (m, c, o) => 'the ' + side(c) + (o === '2' ? 'outer ' : o === 'Aft' ? 'rear ' : '') + 'engine\'s ').replace(/^([a-z]+)([LR]?):/, (m, w, c) => 'the ' + side(c) + w + '\'s ') : '';
  return 'LIMIT ' + benchNum(D.limit, 1) + ' g · ULTIMATE ' + benchNum(D.ult, 1) + ' g · BROKE AT '
    + (D.brokeAt != null ? benchNum(D.brokeAt, 2) + ' g' + (part ? ' (' + part + (D.seam ? ', a ' + D.seam : '') + ', let go first)' : '')
                         : 'none (' + (D.verdict || 'held') + ')')
    + ' — the test to destruction, free';
};
const benchLeverLine = v => {
  if (!v) return '';
  // WING-WORDS: the lever's result as a share of what is required - "lift struts (fixation): 40 % of the stiffness it
  // needs" ... "carbon (construction): 110 %, passes"; a break as the g it held, "about" (the rig's ramp steps it)
  if (v.verdict === 'SIM DIVERGED') return v.label + ' (' + v.row + '): ' + v.verdict;   // G1800
  const U = v.ult || 5.7;
  if (v.verdict === 'BROKE UP') return v.label + ' (' + v.row + '): '
    + (v.breakAt != null && isFinite(v.breakAt) ? 'broke at about ' + benchNum(v.breakAt, 1) + ' g, about '
       + Math.round(100 * v.breakAt / U) + ' % of the ' + benchNum(U, 1) + ' g it must hold' : 'a part let go before ' + benchNum(U, 1) + ' g');
  if (!(v.ultPct != null && isFinite(v.ultPct) && v.ultPct > 0)) return v.label + ' (' + v.row + '): ' + (v.verdict || '—');
  const s = Math.round(100 * LOAD_TIP_CAP / v.ultPct);
  return v.label + ' (' + v.row + '): ' + s + ' % of the stiffness it needs' + (s >= 100 ? ', passes' : '');
};
// the trim the hand flies is clicks of TRIM_STEP (input.js, 0.02 of full
// elevator per click); the advisor speaks in the same units
const BENCH_TRIM_STEP = 0.02;
const benchTrimWords = de => {
  if (de == null || !isFinite(de)) return null;
  const k = Math.round(de / BENCH_TRIM_STEP);
  if (k === 0) return 'neutral';
  return Math.abs(k) + (Math.abs(k) === 1 ? ' click ' : ' clicks ') + (k > 0 ? 'nose up' : 'nose down');
};

// the test pilot's phase names onto the run card's seven steps
const BENCH_FLIGHT_STEPS = {
  TAXI: 0, LINEUP: 1, ROLL: 1, LIFTOFF: 1, ABORT: 1, CLIMB: 2, DEPART: 3,
  ENROUTE: 3, CRUISE: 3, HOLD: 3, TURNBACK: 3, INBOUND: 4, APPROACH: 4,
  GOAROUND: 4, FLARE: 5, PUTDOWN: 5, ROLLOUT: 5, STOP: 5, STOPPED: 5,
  // G1940 (PILOT-ONE): THE PILOT's own legs - the bench flies 43 only now
  DOWNWIND: 3, BOX: 3, BASE: 4, FINAL: 4, GLIDE: 4,
};
function benchFlightStep(phase) {
  if (!phase) return 0;
  const p = String(phase).toUpperCase();
  if (p.indexOf('CROSSWIND') === 0) return 3;    // the pilot's own crosswind leg is cruise
  const k = BENCH_FLIGHT_STEPS[p];
  return k == null ? 3 : k;
}

// ---------------------------------------------------------------------------
// THE FINGERPRINT (G208). The join's spec with what does not fly removed.
// `paint` is colour, `finish` is the material lab's look (sheen, tiling,
// wear — the covering's MASS is a cage row and stays), `meta` is the name
// and the registration. What is left is the aeroplane the tests measured.
// FNV-1a over the JSON: short, stable, and enough to say "this build" —
// a collision would keep a certificate on a different aeroplane, and at 32
// bits over a builder's own handful of edits that is not a real risk.
//
// THE SECOND SCHEME (A9, 2026-09-21, the user: "the certificates do not
// seem to be saved with the plane"; "liveries or paint colours should not
// lead to a re-certification"). They WERE saved — the plaque rides every
// save door — and lost at the next load, because the first scheme hashed
// the join's WHOLE export: since G377 that is every cage row (~700, the view
// toggles, the lights, the occupancy among them), the tanks' hue and tint,
// the panel's bezel. A panel row ADDED by any update (one landed between the
// playtest and this fix, `_viewLoops`) changed the hash of every saved
// aeroplane; a tank tint or "show loops" withdrew a live certificate. So:
//   DEVIATIONS  a cage row counts only when it differs from the default
//               aeroplane (`defaults`, the merged page defaults garage.js
//               seeds the design flow from) — a row a later version adds at
//               its default is not a change to this aeroplane;
//   LOOKS OUT   `energy.finish/hue/tint` (and per vessel), `systems.look`
//               weigh nothing (60_gen_spec.js "THE LOOK"); the cage's own
//               state and view rows (`_view*`, explodeD, the lights, who is
//               aboard, the reflector glow, the fastener density) are not
//               the aeroplane either — BENCH_LOOK and BENCH_STATE_ROWS;
//   CANONICAL   keys sorted before hashing, so the join's key order never
//               counts.
// PHYSICS_V stays the honesty handle (ruling (p) below): a certificate never
// loads valid over a plaque the physics moved. Without `defaults` (a
// core-only caller) every non-state cage row counts, as before.
// ---------------------------------------------------------------------------
// ENGINE-COOLING (12 Nov): `cooling` is the join's MEASUREMENT of the cowl's openings (66b CERT_MEASURED_BLOCKS), never
// the aeroplane: out of every hash here too, so an f2 stamped before the join measured it is still this body's
const BENCH_COSMETIC = ['paint', 'finish', 'meta', 'cooling'];
const BENCH_LOOK = { energy: ['finish', 'hue', 'tint'], vessel: ['finish', 'hue', 'tint'],
                     systems: ['look'] };
// G3449 (RUFUS-CERT, the user 22 Oct: "the cabin flood switched on at the story start; no change to Rufus's file"): a
// LIGHT SWITCH is a position, not the airframe - the lamps' levels (li_nav .. li_pax, the cockpit's switches and
// dimmers) are state like lightOn. What is FITTED (li_*Fit) and where (the bay, pod, tip rows) still counts.
// DOOR-HINGES (2026-10-27): the door hinges' axis tweaks (`hgDr*`) place display hardware - not the airframe either;
// absent from every file before them, so no certificate taken before moves.
// G3852 (the user: "a Tundra tyre with no pattern"): whSlick, a tundra's lugs or smooth, is drawing only (the
// physics reads the carcass, whProfile) - a look like the paint; whTread stays counted, as every file signed it.
const BENCH_STATE_ROWS = /^_view|^(explodeD|pilOn|cabOcc|paxOcc\d+|lightOn|li_reflect|li_beaconRpm|accDetail|accBeacon|whSlick|li_(?:nav|beacon|taxi|land|flood|instr|pedal|pax))$|^hgDr[A-Z]/;
function benchStripCosmetic(spec, defaults) {
  if (!spec || typeof spec !== 'object') return null;
  const c = JSON.parse(JSON.stringify(spec));
  for (const k of BENCH_COSMETIC) delete c[k];
  delete c.pod;                                        // G3780 CERT-POD: a bolt-on, outside the certificate (66b CERT_BOLT_ONS)
  delete c.aging;                                      // WEAR-PRICE: the condition, outside the certificate (66b CERT_CONDITION)
  if (c.energy && typeof c.energy === 'object') {
    for (const k of BENCH_LOOK.energy) delete c.energy[k];
    if (Array.isArray(c.energy.vessels))
      for (const v of c.energy.vessels) if (v && typeof v === 'object')
        for (const k of BENCH_LOOK.vessel) delete v[k];
  }
  if (c.systems && typeof c.systems === 'object')
    for (const k of BENCH_LOOK.systems) delete c.systems[k];
  // T2.2: the glazed area is MEASURED off rows the cage part of the hash
  // already carries (the windows, the glazing switch), and the material is
  // the cage's glazeMat row — neither is a second deviation to count
  if (c.cabin && typeof c.cabin === 'object') { delete c.cabin.glazedM2; delete c.cabin.glazingMat; }
  // G3451 (DASH-ARCH-SAVED): THE DASH IS A LOOK - the arch and the box weigh the same and sit at the same CG
  // (GATE DASH's physics rows) - and every saved build took the arch at the switch. A cage saved after it
  // (dashV) hashes the dash it was certified with: the file's dashWas / dashLegsWas when the switch moved it,
  // else the arch (1, the legs' 1) - never the dash on it now. So the switch withdraws nothing (a certificate,
  // a signed leg, a career airframe: the hash is the one stamped on the box) and a dash picked later keeps
  // the certificate. A cage from before the switch (no dashV: a slot never reopened) hashes as it is, as before.
  if (c.cage && typeof c.cage === 'object' && c.cage.dashV != null) {
    const cg = c.cage;
    cg.dashStyle = cg.dashWas != null ? Math.round(+cg.dashWas || 0) : 1;
    cg.dashLegs = cg.dashLegsWas != null ? Math.round(+cg.dashLegsWas) : 1;
    delete cg.dashWas; delete cg.dashLegsWas; delete cg.dashV;
  }
  // G2820: a wing's STOL record at "every device off" is the join STATING
  // the default (A3) - null hashes as the absent key every build before
  // the STOL wing carried, so no certificate is withdrawn for it
  if (Array.isArray(c.wings)) for (const w of c.wings) if (w && typeof w === 'object') { if (w.stol == null) delete w.stol; if (w.tipShape == null) delete w.tipShape; }   // (HULL-B26: the tip's own shape, null = the kind's - as stol)
  // PHYSICS-AUDIT step 2 (2026-11-22): the join STATES the flying wires' section and the tail's bracing in both states
  // (A3: null when the row is back at its default, so the garage's merge takes it off). A null is the absent key every
  // build before the rows carried - it hashes as absent, so no certificate is withdrawn for a row nobody touched
  // (found red: GATE BENCH, "the load door still builds the body that was stamped" on the shipped Rufus)
  if (c.bracing && typeof c.bracing === 'object' && c.bracing.wireSection == null) delete c.bracing.wireSection;
  if (c.tail && typeof c.tail === 'object' && c.tail.brace == null) delete c.tail.brace;
  // G2827: ...and the cage's STOL rows at "off" are the rows every build before them lacked - with the page's defaults
  // (the certificate) they drop anyway; with none (the parked fleet's bakes, parked.js fleetSig) they must drop here
  if (c.cage && typeof genStolCageOff === 'function') c.cage = genStolCageOff(c.cage);
  if (c.cage && typeof c.cage === 'object') {
    const D = (defaults && typeof defaults === 'object') ? defaults : null;
    const out = {};
    const fr = benchFrameRows(c.cage, D);
    const pn = benchPilotNames();
    for (const k in c.cage) {
      if (k === 'fpLegacy') continue;                  // below
      if (BENCH_STATE_ROWS.test(k)) continue;
      if (fr && (k in fr.skip)) continue;              // a frame row: see below
      const v = c.cage[k];
      if (D && (k in D) && benchSame(v, D[k])) continue;
      if (k === 'cabWho') { const w = Math.round(+v || 0); out.copWho = w >= 1 ? w + 1 : 0; continue; }
      out[pn[k] || k] = v;
    }
    const fl = c.cage.fpLegacy;
    if (fl && typeof fl === 'object')
      for (const k in fl) {
        if (D && benchSame(fl[k], benchLegacyDefault(k))) continue;
        out[k] = fl[k];
      }
    if (fr) Object.assign(out, fr.rows);
    c.cage = out;
  }
  return c;
}
// THE PILOT'S ROWS HASH AS THEY WERE SAVED (G3700). The rows
// were renamed (`pil<Row>`, _cage_gen.js CAGE_PILOT_OLD the name before) and
// the co-pilot's pick renumbered (`cabWho` 1.. = the old `copWho` 2..); the
// retired rows (the pilot pick, the statures, the eye markers) ride unread in
// `fpLegacy`. Each hashes under the name and the number a certificate was
// taken with, and a retired row at the default it had then counts for
// nothing, as it did - so no certificate is withdrawn by the rename (Rufus's
// shipped one is a77a11c0). Without the generator in scope the rows hash as
// they are.
function benchPilotNames() {
  const C2 = typeof window !== 'undefined' && window.CAGE2;
  const out = {};
  if (C2 && C2.CAGE_PILOT_ROWS && C2.CAGE_PILOT_OLD)
    for (const r of C2.CAGE_PILOT_ROWS) out['pil' + r] = C2.CAGE_PILOT_OLD(r);
  return out;
}
// the default a retired row had: the pilot pick's was the racer's place in the
// character list (+2: 0 was the mixed crew, 1 the retired figure), or 0 with no
// list; the others were 1
function benchLegacyDefault(k) {
  if (k !== 'pilotWho') return 1;
  const R = typeof CHAR_REG !== 'undefined' ? CHAR_REG : null;
  const W = typeof window !== 'undefined' ? window : null;
  const key = W && W.CAGE_CHAR && W.CAGE_CHAR.RACER;
  const i = R && key ? R.order.indexOf(key) : -1;
  return i >= 0 ? i + 2 : 0;
}
// THE FRAMES HASH AS DEVIATIONS (T2.1, 2026-09-21). A frame's height/width
// row is an ABSOLUTE metre value with null = follow (cageSpec derives it),
// and the ring editor's offsets it replaced (ringCabTop 0.005 ...) were
// lifted into those rows against each aeroplane's own derivation. Hashing
// the absolute value would withdraw every certificate once (the page's
// ringScrBot -0.015 seed lifts to a different number on every keel), and
// would count a row as a deviation for standing at what the reference
// section derives for it. So each frame row hashes as its DEVIATION from
// the derived default (S.frames[frame].d, published as CAGE_UI.frames)
// against the default aeroplane's own deviation — and under the RETIRED
// KEY where one row maps to one, with the value a file printed (9
// decimals), so an f2 certificate taken before this chantier still
// matches. The fore/aft rows (a lifted lean) hash under their own keys.
// Without the generator in scope (a core-only build) the rows hash as
// they are, as before.
const BENCH_FRAME_LEGACY = {
  frNoseTopY: 'ringNoseTop', frNoseBotY: 'ringNoseBot', frWinBotY: 'ringScrBot',
  frPostTopY: 'ringWinTop', frPostBotY: 'ringWinBot',
  frCabTopY: 'ringCabTop', frCabBotY: 'ringCabBot',
  frCabWaistW: 'ringCabW', frPostWaistW: 'ringWinW', frWinWaistW: 'ringScrW',
};
const BENCH_FRAME_TWIN = { frCabBotW: 'frCabWaistW', frPostBotW: 'frPostWaistW', frWinBotW: 'frWinWaistW' };
let benchFrameDefD = null;                       // the default aeroplane's table, once per defaults object
function benchFrameRows(cage, D) {
  const W = typeof window !== 'undefined' ? window : null;
  const C2 = W && W.CAGE2, UI = W && W.CAGE_UI;
  const FK = C2 && C2.CAGE_FRAME_KEYS;
  const FR = UI && UI.frames;
  if (!FK || !FR) return null;
  let FD = null;
  if (D) {
    if (!benchFrameDefD || benchFrameDefD.D !== D) {
      let t = null;
      try { t = C2.cageSpec(Object.assign({}, D)).frames; } catch (e) { t = null; }
      benchFrameDefD = { D, t };
    }
    FD = benchFrameDefD.t;
  }
  const r9 = v => +(+v).toFixed(9) + 0;
  const skip = {}, rows = {};
  const devOf = (T, fk, q) => (T && T[fk] && T[fk].d) ? +T[fk].d[q] || 0 : 0;
  for (const fk in FK)
    for (const q in FK[fk]) {
      const k = FK[fk][q];
      if (!/^fr/.test(k) || /Z$/.test(k)) continue;   // the frame's own rows and fore/aft hash as they are
      skip[k] = 1;
      if (k in BENCH_FRAME_TWIN) continue;             // the keel width rode the waist offset: one row
      let dev = devOf(FR, fk, q), dev0 = devOf(FD, fk, q);
      // the taper's width factor: the boom frame's three widths at one factor
      if (fk === 'boom' && q === 'waistW') {
        const def = FR.boom && FR.boom.def ? +FR.boom.def.waistW : 0;
        const w = def > 1e-9 ? r9(1 + dev / def) : 1;
        const def0 = FD && FD.boom && FD.boom.def ? +FD.boom.def.waistW : 0;
        const w0 = def0 > 1e-9 ? r9(1 + dev0 / def0) : 1;
        if (Math.abs(w - w0) > 1e-9) rows.taperW = w;
        continue;
      }
      if (fk === 'boom' && (q === 'topW' || q === 'botW')) continue;   // the factor above
      if (Math.abs(dev - dev0) <= 1e-9) continue;
      rows[BENCH_FRAME_LEGACY[k] || k] = r9(dev);
    }
  return { skip, rows };
}
// a row equals its default: numbers to 1e-9 (a slider's value is a number a
// file may have printed), else by value
function benchSame(a, b) {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
  if (a === b) return true;
  if (a == null || b == null || typeof a !== 'object' || typeof b !== 'object') return false;
  return benchCanon(a) === benchCanon(b);
}
// canonical JSON: the same object hashes the same whatever order its keys
// were written in
function benchCanon(v) {
  if (v === null || typeof v !== 'object') return JSON.stringify(v === undefined ? null : v);
  if (Array.isArray(v)) return '[' + v.map(benchCanon).join(',') + ']';
  const ks = Object.keys(v).filter(k => v[k] !== undefined).sort();
  return '{' + ks.map(k => JSON.stringify(k) + ':' + benchCanon(v[k])).join(',') + '}';
}
function benchHash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return ('0000000' + h.toString(16)).slice(-8);
}
// ...AND THE PHYSICS IT WAS MEASURED UNDER (TAIL CHANTIER 2 P5, ruling (p)):
// GEN_SPEC_V (what the file means) and PHYSICS_V (what the solver answers,
// 60_gen_spec.js) are folded in ahead of the spec, so a certificate earned
// under an older physics does not load VALID over a plaque that now says
// otherwise — it loads withdrawn, with the reason (BENCH_RESTORE).
// `f2` is the scheme above: a certificate hashed under the first scheme can
// never equal one hashed under this, so it loads withdrawn with its own
// reason (BENCH_RESTORE) instead of as a silent "the build changed".
// G3780 CERT-RULE (the user 26 Oct: "R1-R6 yes"): f2 is now only the OLD scheme, kept to recognise a certificate
// stamped under it (BENCH_RESTORE's migration M1). The live scheme is f3 below.
const BENCH_FP_F2 = 'f2';
function benchVersionTag(sv, pv) {
  if (sv == null) sv = (typeof GEN_SPEC_V !== 'undefined') ? GEN_SPEC_V : 0;
  if (pv == null) pv = (typeof PHYSICS_V !== 'undefined') ? PHYSICS_V : 0;
  return BENCH_FP_F2 + '|v' + sv + '|p' + pv + '|';
}
function benchFingerprintF2(spec, defaults) {
  const c = benchStripCosmetic(spec, defaults);
  return c ? benchHash(benchVersionTag() + benchCanon(c)) : null;
}
// THE MAJOR FINGERPRINT (G3780, CERT-REVIEW R1): the page's own deviation rules first (a cage row at the default
// aeroplane's value, the frames as deviations, the dash as certified: benchStripCosmetic), then the certificate's
// ONE list (66b_cert_rule.js certStrip: no minor block, no state row, no measured row) hashed per group and with
// NO version tag - a game update is not a change to the aeroplane (R3: it re-checks, BENCH_RESTORE). Returns
// { fp, groups }; the groups name what changed (R4).
const BENCH_FP_SCHEME = 'f3';
// the rule's functions: the page's core globals, else (node: the gates require this file) the built core's
let benchRuleCore = null;
function benchRule() {
  if (typeof certMajorOf === 'function' && typeof certStrip === 'function') return { certMajorOf, certStrip, certTipKeys: typeof certTipKeys === 'function' ? certTipKeys : null };
  if (benchRuleCore) return benchRuleCore;
  try {
    if (typeof require === 'function' && typeof __dirname === 'string') {
      const C = require(require('path').join(__dirname, '..', '..', 'tools', 'flight_core.js'));
      if (C && C.certMajorOf) benchRuleCore = { certMajorOf: C.certMajorOf, certStrip: C.certStrip, certTipKeys: C.certTipKeys || null };
    }
  } catch (e) {}
  return benchRuleCore;
}
function benchMajor(spec, defaults) {
  const c = benchStripCosmetic(spec, defaults);
  const R = c ? benchRule() : null;
  return R ? R.certMajorOf(R.certStrip(c)) : null;
}
function benchFingerprint(spec, defaults) {
  const M = benchMajor(spec, defaults);
  return M ? M.fp : null;
}
// M1: every f2 hash this same body could have carried, under any (GEN_SPEC_V, PHYSICS_V) the game ever had - a
// certificate whose f2 is one of them was measured on THIS aeroplane, whatever the version (CERT-REVIEW §6.1)
function benchF2Set(spec, defaults) {
  const c = benchStripCosmetic(spec, defaults);
  const out = new Set();
  if (!c) return out;
  const body = benchCanon(c);
  // CERT-POD: an f2 taken with a pod fitted hashed the pod in - its body WITH the pod is this aeroplane's too
  const podBody = (spec.pod && typeof spec.pod === 'object') ? benchCanon(Object.assign({}, c, { pod: spec.pod })) : null;
  const SV = Math.max(10, (typeof GEN_SPEC_V !== 'undefined') ? GEN_SPEC_V : 0);
  const PV = Math.max(6, (typeof PHYSICS_V !== 'undefined') ? PHYSICS_V : 0);
  for (let sv = 0; sv <= SV; sv++) for (let pv = 0; pv <= PV; pv++) {
    out.add(benchHash(benchVersionTag(sv, pv) + body));
    if (podBody) out.add(benchHash(benchVersionTag(sv, pv) + podBody));
  }
  return out;
}

// ---------------------------------------------------------------------------
// THE BENCH. `api` is the bridge app.js hands over — the same shape garage.js
// takes, plus the rig and the plaque.
// ---------------------------------------------------------------------------
function benchInit(api) {
  const $ = id => document.getElementById(id);
  const host = $('edBench');
  if (!host) return;                       // core-only build

  const rows = document.createElement('div');
  rows.id = 'bTests';
  host.insertBefore(rows, host.firstChild);

  let results = {};        // id -> the last result of that test (+when, fp)
  let live = null;         // { test, timer } while a live test runs
  let busy = false;        // suppress the dirty hook while WE are driving
  const cardVals = {};     // id -> { k: string } — the typed test card (G107.1);
                           // survives re-renders, deliberately NOT cleared by
                           // BENCH_DIRTY: the card is the ASK, not a result
  let trimUse = true;      // the advisor's trim accepted as the roll-out default
  let withdrawnNote = ''; // the header's line after a withdrawal
  let pressed = false, rep = null, repEl = null;   // WS-243: the report card (a press asked for it; what it reads; its box)

  // G2100 (MOBILE-GARAGE 1): THE PROFILE'S TESTS OFF (profile.js 'bench': the phone garage has no world - no test flight,
  // no crosswind, no water - and the live sandbag rig waits for the phone's heat to be measured); the desktop's is null
  // G3791 (PHONE-TESTFLIGHT): the test flight's row follows the profile's `fly` - off while it is 'none' (the phone's
  // switch: on, the row hands off to the test field, app.js startTestFlight)
  const benchOff = id => { const P = typeof window !== 'undefined' && window.PROFILE; const off = P && P.get ? P.get('benchOff') : null;
    if (id === 'flight' && P && P.is && P.is('fly', 'none')) return true;
    return !!(off && off.indexOf(id) >= 0); };
  // (B.2, WS-542: no test is usable on a car on the stand - nothing queues, the phone's Test flight says 'off')
  const usable = t => !!(t.run || t.start) && !(typeof api.isCar === 'function' && api.isCar()) &&
    (t.needs || []).every(k => typeof api[k] === 'function') &&
    (!t.when || t.when(api)) &&                       // S1 (G451.1): a row for this build only (the hydroplane test wants floats)
    !benchOff(t.id);                                  // G2100: a test the profile subtracts (the phone: the world's and the flight's)
  // the row buttons are dead while a flight is out (the bench cannot run
  // two things, and the aeroplane is not on the stand)
  const busyNow = () => !!live || !!flown;
  const today = () => new Date().toISOString().slice(0, 10);

  // ---- the fingerprint of the aeroplane on the stand ----------------------
  // Off the join's export — the same spec the tests measure — with the
  // cosmetic blocks removed. Null when there is no join (core-only build, or
  // the editor not up yet), which every caller treats as "cannot say".
  // ...against THE DEFAULT AEROPLANE (A9): the merged page defaults garage.js
  // publishes (GARAGE_SPEC.cageDefaults), so only a row the builder moved
  // counts. Without them (an older garage.js) every row counts, as before.
  // G3780: the export and the defaults, once per call; majorNow() the f3 { fp, groups } (R1), fpNow() its fp
  function liveSpec() {
    const J = window.CAGE_JOIN;
    if (!J || typeof J.export !== 'function') return null;
    const G = window.GARAGE_SPEC;
    let D = null;
    try { D = (G && typeof G.cageDefaults === 'function') ? G.cageDefaults() : null; } catch (e) { D = null; }
    if (!D && window.CAGE_PAGE && window.CAGE_PAGE.defaults) D = window.CAGE_PAGE.defaults;
    return { spec: J.export(), D };
  }
  function majorNow() {
    try { const L = liveSpec(); return L ? benchMajor(L.spec, L.D) : null; } catch (e) { return null; }
  }
  function fpNow() { const M = majorNow(); return M ? M.fp : null; }
  // TIP-ROW (WS-274): the keys this aeroplane also holds - the same wing with its tip row anywhere from the root to wider
  // (66b certTipKeys, through the page's own strip), memoised on the live key. A result stamped under one of them is THIS
  // aeroplane: re-stamped, never outdated
  let tipMemo = null;
  function tipSet(L, M) {
    if (!L || !M) return new Set();
    if (tipMemo && tipMemo.fp === M.fp) return tipMemo.set;
    let set = new Set();
    try {
      const R = benchRule(), D = L.D || null;
      if (R && R.certTipKeys) set = R.certTipKeys(L.spec, s => { const c = benchStripCosmetic(s, D); return c ? R.certStrip(c) : null; },
                                                  D ? [D.wgChordTip, D.w2ChordTip].filter(v => v != null) : []);
    } catch (e) { set = new Set(); }
    tipMemo = { fp: M.fp, set };
    return set;
  }
  const tipSame = (L, M, fp) => !!fp && !!M && fp !== M.fp && tipSet(L, M).has(fp);

  // ---- the certificate ---------------------------------------------------
  // `stale` is a result the build outgrew: it stays on its row, struck
  // through, with the reason, and counts for nothing. Withdrawal is the ONLY
  // way a result leaves the bench short of running the test again.
  //
  // AND IT PERSISTS (G107.3): the results — plus the two sheets only a test
  // run can produce — ride in the save envelope through
  // `GARAGE_SPEC.plaque(...)`, and come back through `BENCH_RESTORE` below.
  // A restored result that predates the fingerprint (a save from before
  // G208) is stamped with the loaded build's own, so it is kept exactly as
  // long as a fresh one would be.
  const settled = id => results[id] && !results[id].running && !results[id].stale;
  // G3780 R3: a certificate an update's re-check now fails is SUSPENDED - kept, with the row and the fix - and
  // counts for nothing until fixed
  const awarded = id => settled(id) && results[id].ok && !results[id].suspended;
  const anyRun = () => Object.keys(results).some(settled);
  const anyStale = () => Object.keys(results).some(id => results[id] && results[id].stale);
  const anySuspended = () => Object.keys(results).some(id => settled(id) && results[id].suspended);
  // ADVISORY rows (dalt) do not gate the certificate — measured-but-not-a-
  // bush-plane is information, not failure (G107).
  const gating = () => BENCH_TESTS.filter(t => usable(t) && !t.advisory);
  // G3780 R5: a damaged airframe is GROUNDED until it is repaired (Q3 (b): the repair alone returns it)
  let grounded = null;      // { why, when } | null
  // G3780 R6: the airworthiness card shows once per aeroplane, never again on a return
  let masterShown = false;
  const passed = () => !grounded && gating().every(t => awarded(t.id));
  // the stickers: every awarded row; and the CROSSWIND roundel off the design check's own rudder row (G3780: the
  // watched ladder is gone - its number was always this row, the one the contracts read: 72_accept xwindKt)
  const xwindCert = () => {
    const s = results.shake;
    if (!awarded('shake') || !s.design || !s.design.rows) return null;
    const row = s.design.rows.filter(x => x.id === 'ctl.rudder')[0];
    const kt = row && row.value != null ? +row.value : NaN;
    return isFinite(kt) && kt >= benchBound('crosswind limit') * 1.944 ? { id: 'xwind', when: s.when || null, kt } : null;
  };
  // (USER 6 Dec, bench-one-1: two stickers only - the bench check and the test flight; the crosswind roundel above is retired,
  //  a line of the bench check now - xwindCert stays for nothing but the old saves' reading)
  const certs = () => BENCH_TESTS.filter(t => t.sticker !== false && awarded(t.id))
    .map(t => ({ id: t.id, when: results[t.id].when || null }));
  const plaqueOn = () => BENCH_TESTS.some(t => settled(t.id) && results[t.id].fills === 'plaque');

  // G3780 R4: A MAJOR CHANGE SUPERSEDES, IT DOES NOT FORGET. The result keeps its numbers and its fingerprint,
  // struck through with the change named ("the wing or the structure changed"), so undoing the change restores it
  // (BENCH_DIRTY below) with no test. The TEST FLIGHT is never superseded (the user 26 Oct: "nothing that ever needs
  // re-flying"; R6: awarded once). `ids` limits it to the rows the change concerns (default: all but the flight).
  function supersede(reason, ids) {
    let n = 0;
    for (const id in results) {
      const r = results[id];
      if (!r || r.running || r.stale || id === 'flight') continue;
      if (ids && ids.indexOf(id) < 0) continue;
      results[id] = Object.assign({}, r, { stale: true, was: r.verdict || '', why: reason });
      n++;
    }
    if (!n) return 0;
    withdrawnNote = reason;
    api.plaque(plaqueOn());
    persist();
    stickersChanged();
    render();
    return n;
  }
  // the other way: a row whose own fingerprint is the live one again stands again
  // (TIP-ROW: the live plane the dirty hook read, for the tip row's aliases - set by the hook just before the call)
  let tipLive = null;
  function unsupersede(fp) {
    const L = tipLive && tipLive[0], M = tipLive && tipLive[1];
    let n = 0;
    for (const id in results) {
      const r = results[id];
      if (!r || !r.stale || !r.fp || (r.fp !== fp && !tipSame(L, M, r.fp))) continue;
      const k = Object.assign({}, r, r.fp !== fp && M ? { fp: M.fp, groups: M.groups } : {}); delete k.stale; delete k.was; delete k.why;
      results[id] = k; n++;
    }
    if (n && !anyStale()) withdrawnNote = '';
    return n;
  }
  // THE DIRTY HOOK, on a fingerprint (G208). A rebuild used to clear the
  // whole bench; now it asks whether the aeroplane changed. Debounced,
  // because a slider drag rebuilds per pixel and the join's export is not
  // free; a withdrawal 150 ms late is still a withdrawal. A dirty that
  // arrives with nothing settled on the bench does nothing, which is also
  // what keeps the load path's own storms off a restored certificate.
  // G3780: the change, named by the groups that moved (66b_cert_rule.js; a core-less page says it plainly)
  const changeLine = (a, b) => {
    const g = (typeof certGroupsChanged === 'function') ? certGroupsChanged(a, b) : null;
    return (typeof certChangeLine === 'function') ? certChangeLine(g) : 'the aeroplane changed';
  };
  // ...under R1 only a MAJOR change gets here (a passenger, a GPS, the crew, the cargo, a game update move nothing).
  // ON DEMAND ONLY (THE USER, 2 Dec: "I don't think the certification should auto compute, I said this before. Compute only
  // on demand, show when outdated, I was clear on that"): the change supersedes the rows it concerns and names itself, and
  // NOTHING re-runs - the player's press of the bench check is the only thing that runs it. (R4's quiet re-run is gone:
  // it was also the garage's rebuild storm after every edit on the phone - TANK-LOOP, perf-lead-26)
  let dirtyT = null;
  // G3780 (STORY g3 27 Oct): OUT OF THE GARAGE NOTHING IS FINGERPRINTED. A rebuild out in the world (the story's skip
  // onto the final) reads the join's export off a closed editor (G700) - not the aeroplane's number - and superseded
  // Rufus's certificate in flight ("the engine or the propeller changed"). Nothing about the design can change out there.
  const away = () => typeof api.inGarage === 'function' && !api.inGarage();
  // G3780 (A0 T-P1 21:31: the roll-out screen's worst task 1.0 -> 2.8 s): THE BENCH WORKS ONLY ON A GARAGE AT REST. The
  // page is "in the garage" until the roll-out screen has gone (rollOutStand), and a quiet re-check - an export, a
  // rebuild (sync), a sheet - started on the boot's or the roll-out's screen ran inside it. The page's own holds
  // (FLYDIY_HOLDS, parked.js garageIdle's rule): the garage, no screen held, no roll-out, the aeroplane home. No handle
  // (a gate's vm): at rest
  const idle = () => {
    let H = null; try { H = window.FLYDIY_HOLDS ? window.FLYDIY_HOLDS() : null; } catch (e) { H = null; }
    return !H || !!(H.inGarage && !H.holdRender && !H.rollHold && !H.craftAway);
  };
  window.BENCH_DIRTY = () => {
    if (busy || live || flown || away()) return;
    if (!anyRun() && !anyStale()) return;
    if (dirtyT) clearTimeout(dirtyT);
    const fire = () => { const FR = window.FLIGHT_REC; if (FR && FR.time) FR.time('bench dirty', fireIn); else fireIn(); };
    const fireIn = () => {
      dirtyT = null;
      if (busy || live || flown || away()) return;
      if (!idle()) { dirtyT = setTimeout(fire, 400); return; }   // a screen up: after it (the roll-out's own sync ends away)
      let L = null; try { L = liveSpec(); } catch (e) { L = null; }
      const M = L ? benchMajor(L.spec, L.D) : null;
      if (!M) return;                               // cannot say: keep
      tipLive = [L, M];
      const back = unsupersede(M.fp);               // the change undone: what was measured on it stands again
      // TIP-ROW: the tip row written back to the chord it flies (or asked wider again) is no change: re-stamped
      let re = 0;
      for (const id of Object.keys(results)) if (id !== 'flight' && settled(id) && tipSame(L, M, results[id].fp)) { results[id] = Object.assign({}, results[id], { fp: M.fp, groups: M.groups }); re++; }
      if (re && !back) persist();
      const moved = Object.keys(results).filter(id => id !== 'flight' && settled(id) && results[id].fp !== M.fp);
      if (moved.length) {
        supersede(changeLine(results[moved[0]].groups, M.groups), moved);   // (outdated, named: the press runs it - no re-run)
      } else if (back) { api.plaque(plaqueOn()); persist(); stickersChanged(); render(); changed(); }
    };
    dirtyT = setTimeout(fire, 150);
  };
  // ...and the other direction: every SETTLED result mirrors the bench into
  // the store, so the envelope always says what the bench would say.
  function persist() {
    try {
      const G = window.GARAGE_SPEC;
      if (!G || !G.plaque) return;
      if (!Object.keys(results).length && !grounded) { G.plaque(null); return; }
      G.plaque({ when: today(), trimUse, grounded, masterShown,
                 results: JSON.parse(JSON.stringify(results)),
                 sheets: (typeof api.sheets === 'function') ? api.sheets()
                                                            : null });
    } catch (e) {}
  }
  // the load path calls this LAST, after its own dirty storm (garage.js
  // loadSpec; app.js boot). Restoring is not running: no logbook rows, no
  // ceremony, and never over a live test.
  window.BENCH_RESTORE = pq => {
    if (live || flown) return;
    if (dirtyT) { clearTimeout(dirtyT); dirtyT = null; }
    if (!pq || ((!pq.results || !Object.keys(pq.results).length) && !pq.grounded)) {
      results = {}; withdrawnNote = ''; grounded = null; masterShown = false;
      api.plaque(false); stickersChanged(); render();
      return;
    }
    busy = true;
    results = JSON.parse(JSON.stringify(pq.results || {}));
    for (const id in results) if (results[id] && results[id].running) delete results[id];
    // (USER 6 Dec, bench-one-1: the retired rows - wing loading, density altitude, crosswind, hydroplane - leave an old save;
    //  its bench check and its test flight carry over as they were)
    for (const id of BENCH_RETIRED) delete results[id];
    trimUse = pq.trimUse !== false;
    grounded = pq.grounded || null;
    // (a save from before G3780 that was airworthy has seen its card: it is not shown again)
    masterShown = pq.masterShown != null ? !!pq.masterShown : Object.keys(results).length > 0;
    // THE RESTORE UNDER THE RULE (G3780, CERT-REVIEW R3 + §6.1). It compares the MAJOR fingerprint (f3, no version):
    //   - f3, the same aeroplane: HELD. Measured under another game version: HELD and SAID - the row reads "measured under
    //     an older version - run the bench check to confirm" (`older`); NOTHING runs on its own (THE USER, 2 Dec: "Compute
    //     only on demand, show when outdated") - the player's bench check re-stamps it, or fails it;
    //   - f3, a major change since: superseded, the change named, its numbers kept (undoing it restores it);
    //   - M1, f2: its hash is this same body's under SOME past (GEN_SPEC_V, PHYSICS_V) -> re-stamped f3 silently,
    //     its day kept, and marked `older` like the row above (the Rufus' story file stamped on PHYSICS_V 4 loads held);
    //   - M2, no fingerprint, or an f2 of another body: withdrawn, honestly - one run of the bench check restores it;
    //   - THE TEST FLIGHT is the airframe's (R6): an awarded flight stays awarded, re-stamped;
    //   - A ROW THAT CAME WITH A FILE (WS-464, C7: `claimed`, 66d_card.js cardClaimPlaque - the garage's import door marks
    //     them, never this device's own saves) is withdrawn and has no fingerprint: nothing below can hold it, only a run here.
    //     A save measured under a LATER version than this game says so (`newer`), never "older".
    const SV = (typeof GEN_SPEC_V !== 'undefined') ? GEN_SPEC_V : 0, PV = (typeof PHYSICS_V !== 'undefined') ? PHYSICS_V : 0;
    // (another version's stamp, older or newer - told by comparing, not by being different)
    const verOf = r => (r.sv > SV || r.pv > PV ? { newer: { sv: r.sv, pv: r.pv } } : { older: { sv: r.sv == null ? null : r.sv, pv: r.pv == null ? null : r.pv } });
    let L = null; try { L = liveSpec(); } catch (e) { L = null; }
    const M = L ? benchMajor(L.spec, L.D) : null;
    let F2 = null, F2now;
    if (M) {
      for (const id in results) {
        const r = results[id];
        if (!r) continue;
        if (r.stale) {                                  // a superseded row (f3) whose aeroplane is on the stand again
          if (r.fps === BENCH_FP_SCHEME && (r.fp === M.fp || tipSame(L, M, r.fp))) { const k = Object.assign({}, r, { fp: M.fp, groups: M.groups }); delete k.stale; delete k.was; delete k.why; results[id] = k; }
          continue;
        }
        if (r.fps === BENCH_FP_SCHEME && r.fp) {
          // (TIP-ROW: a stamp of this same wing with its tip row elsewhere from the root up is this aeroplane: re-stamped)
          if (r.fp === M.fp || tipSame(L, M, r.fp)) { const b = r.fp === M.fp ? r : Object.assign({}, r, { fp: M.fp, groups: M.groups, tipWas: r.fp });
            results[id] = r.sv !== SV || r.pv !== PV ? Object.assign({}, b, { older: undefined, newer: undefined }, verOf(r)) : b; continue; }
          if (id === 'flight') continue;
          results[id] = Object.assign({}, r, { stale: true, was: r.verdict || '', why: changeLine(r.groups, M.groups) });
          continue;
        }
        if (r.fp) {
          if (!F2) F2 = benchF2Set(L.spec, L.D);
          if (F2.has(r.fp)) {
            // (G3780, A0 T-P1: an f2 of THIS game version - every shipped stamp until the next bump - is this aeroplane
            // under this physics: re-stamped as it is; an older version's is marked `older`)
            if (F2now === undefined) { const cs = benchStripCosmetic(L.spec, L.D); F2now = cs ? benchHash(benchVersionTag(SV, PV) + benchCanon(cs)) : null; }
            const cur = r.fp === F2now;
            results[id] = Object.assign({}, r, { fp: M.fp, groups: M.groups, fps: BENCH_FP_SCHEME, sv: cur ? SV : null, pv: cur ? PV : null, f2: r.fp },
              cur ? {} : { older: { sv: null, pv: null } });   // (an older version's stamp: held and said, never re-run on its own)
            continue;
          }
        }
        if (id === 'flight' && r.ok) { results[id] = Object.assign({}, r, { fp: M.fp, groups: M.groups, fps: BENCH_FP_SCHEME, sv: SV, pv: PV }); continue; }
        results[id] = { stale: true, was: r.verdict || '', ok: false, when: r.when || null,
                        why: r.fp ? 'certified on another build or under an older fingerprint: one run of the bench check restores it'
                                  : 'certified before fingerprints: one run of the bench check restores it' };
      }
    }
    const st = Object.keys(results).map(id => results[id]).filter(r => r && r.stale);
    withdrawnNote = st.length ? (st[0].why || 'the aeroplane changed') : '';
    if (typeof api.restoreSheets === 'function')
      api.restoreSheets(pq.sheets || null);
    api.plaque(plaqueOn());
    busy = false;
    stickersChanged();
    render();
  };
  // R3 (ON DEMAND ONLY, the user 2 Dec): a game update no longer re-checks silently - the held rows say they were measured
  // under an older version (`older`, BENCH_RESTORE) and the player's bench check confirms them (its result is a new row: the
  // stamp, or the failure and the fix)
  // app.js labels ROLL OUT off BENCH_STATE, so it has to be told when that
  // changed rather than polling it every frame
  const changed = () => {
    if (typeof window.BENCH_CHANGED === 'function') window.BENCH_CHANGED();
  };
  const stickersChanged = () => {
    try { if (window.STICKERS && window.STICKERS.refresh) window.STICKERS.refresh(); }
    catch (e) {}
  };

  // app.js asks this to label ROLL OUT and to seed the hand's trim; the
  // stickers read `certs`. Never a lock — it is your aeroplane, and building
  // it wrong and learning why is content, not error.
  window.BENCH_STATE = () => {
    const f = results.flight;
    const sh0 = results.shake, res = (sh0 && sh0.hydro && !results.hydro) ? Object.assign({}, results, { hydro: Object.assign({ when: sh0.when, fp: sh0.fp }, sh0.hydro, sh0.stale ? { stale: true } : {}) }) : results;
    return { any: anyRun(), passed: passed(), results: res, certs: certs(),
             stale: anyStale(),
             // G3780: the states the HUD and the header speak (R3 suspended, R5 grounded); the change a superseded row names
             suspended: anySuspended(), grounded, change: anyStale() ? withdrawnNote : '',
             // DESIGN-AIDS: THE COMMERCIAL CERTIFICATE (D2: passengers for hire, paid contracts - Game's to wire). null until
             // a current bench check; { verdict 'pass'|'warn'|'fail', n, warn, fails: [row ids], notes: [row ids],
             // airworthy: the airworthiness certificate stands, ok: airworthy and the verdict is not 'fail' }
             comm: (() => { const r = results.shake; if (!r || r.stale || r.running || !r.comm) return null;
                            return Object.assign({}, r.comm, { airworthy: passed(), ok: passed() && r.comm.verdict !== 'fail' }); })(),
             trim: (trimUse && f && !f.stale && !f.running && f.ok
                    && f.trim != null && isFinite(f.trim)) ? f.trim : null };
  };

  // ---- running -----------------------------------------------------------
  // A test measures the aeroplane the JOIN builds, never the editor's meshes,
  // so the bench exports first. That is also what retires `build & fly`: the
  // export is a step inside testing and rolling out, not a button.
  // ...through app.js's own `syncBuild` (G65), which is also what rolling out
  // calls, so a test and a flight can never read different builds. It returns
  // the measurements that could not be taken: one that failed is a FAILED
  // test, not a quieter aeroplane — the join used to swallow it and hand back
  // a plausible generic build with the firewall, the cabin, the gear station,
  // the wing station and all eight tail rows silently absent.
  const sync = () => (typeof api.sync === 'function') ? api.sync() : [];

  // a result settles: stamped with the day and the aeroplane, noted in the
  // logbook, persisted, and — when the test was run rather than restored —
  // awarded in the card over the view. `after` runs when the card closes.
  // G3780: `quiet` (every test now, the user 26 Oct: "as fast as the bench check") settles without the test's own
  // card - the one card left is the airworthiness certificate's, ONCE per aeroplane (R6: masterShown)
  function settle(t, r, fp, after, quiet) {
    const wasPassed = passed();
    r.when = today();
    r.fp = fp;
    r.fps = BENCH_FP_SCHEME;      // which scheme hashed it (A9): the restore reads it
    // G3780: the groups (R4 names a later change) and the versions it was measured under (R3 re-checks on another)
    const M = majorNow();
    r.groups = (M && M.fp === fp) ? M.groups : null;
    r.sv = (typeof GEN_SPEC_V !== 'undefined') ? GEN_SPEC_V : 0;
    r.pv = (typeof PHYSICS_V !== 'undefined') ? PHYSICS_V : 0;
    results[t.id] = r;
    if (r.fills === 'plaque' && r.ok !== undefined) api.plaque(plaqueOn());
    if (!anyStale()) withdrawnNote = '';
    note(t, r);
    if (r.advise) startAdvice(t, r);
    if (r.destroy) startDestroy(t, r);
    if (r.keyLevers) startKey(t, r);
    persist();
    stickersChanged();
    render();
    changed();
    // THE MASTER'S MOMENT (A9): the last gating certificate lands, the whole
    // certificate is held — the airworthiness card follows the test's own
    // (G3780 R6: once per aeroplane; a re-check or a return never replays it)
    // (USER 6 Dec, bench-one-1: "2 stickers only" - the AIRWORTHY master roundel and its card are retired; awardMaster stays unused)
    const master = false;
    if (master) masterShown = true, persist();
    // WS-243: a bench check the PLAYER pressed ends on its report card (pass or fail); a re-check, a rig's run, anything
    // automatic stays quiet (the user: no automatic bench or cert, ever)
    if (t.id === 'shake' && pressed) { pressed = false; showReport(r); }
    if (quiet) { if (master) awardMaster(after); else if (after) after(); }
    else if (master) award(t, r, () => awardMaster(after));
    else award(t, r, after);
    // G2742 (STORY-PAGE): the page hears the airworthiness certificate land (app.js: the career's story; nobody else sets it)
    if (!wasPassed && passed() && typeof window.BENCH_CERTIFIED === 'function') { try { window.BENCH_CERTIFIED(); } catch (e) {} }
    // PLANE-RENDERS R3: ...and the fiche (fiche_board.js): awarded with the certificate, drawn once its card is closed
    if (!wasPassed && passed() && window.FICHE_BOARD) { try { window.FICHE_BOARD.certified(); } catch (e) {} }
  }
  // THE AIRWORTHINESS CERTIFICATE (A9, the user: "we need like a master
  // sticker"): one bigger roundel, the registration and the day, worn on
  // the rear fuselage (stickers.js STICKER_MASTER) for as long as every gating
  // certificate stands
  function awardMaster(after) {
    const U = ui();
    const done = () => {
      if (awardT) { clearTimeout(awardT); awardT = null; }
      if (U) { U.aw.hidden = true; U.aw.onclick = null; }
      if (after) after();
    };
    if (!U || !window.STICKERS || !window.STICKERS.MASTER) { done(); return; }
    const M = window.STICKERS.MASTER;
    const when = (window.STICKERS.masterDate && window.STICKERS.masterDate(window.BENCH_STATE())) || today();
    let reg = '';
    try { const sp = window.GARAGE_SPEC && window.GARAGE_SPEC.get(); reg = (sp && sp.meta && sp.meta.reg) || ''; } catch (e) {}
    const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    U.aw.className = 'master';
    U.aw.innerHTML =
      '<div class="bAk">airworthiness certificate</div>' +
      '<div class="bAn">' + esc(reg || 'this aeroplane') + '</div>' +
      '<canvas width="360" height="360"></canvas>' +
      '<div class="bAs">airworthy</div>' +
      '<div class="bAv">the bench check, the wing loading and the test flight are held</div>' +
      '<div class="bAd">' + esc(when) + ' · the master roundel is on the fuselage · click to close</div>';
    U.aw.hidden = false;
    U.aw.dataset.test = 'master';
    try {
      const g = U.aw.querySelector('canvas').getContext('2d');
      window.STICKERS.roundel(g, 180, 180, 172, { title: M.title, ring: M.ring, emblem: M.emblem, accent: M.accent, sub: reg, date: when });
    } catch (e) {}
    U.aw.onclick = done;
    awardT = setTimeout(done, 5000);
    awardCur = { r: null, done };
  }
  // THE ADVISOR (A9): a failed or warned wing loading asks the rig what the
  // wing page's levers would buy, and the answer lands line by line on the
  // award card and under the row — kept with the result, so a saved
  // aeroplane still carries what it was told.
  function startAdvice(t, r) {
    if (typeof api.loadAdvise !== 'function') return;
    r.advice = { lines: [], done: false, n: 0 };
    try {
      api.loadAdvise(job => {
        if (results[t.id] !== r) return;           // the result moved on
        r.advice = { lines: (job.results || []).map(benchLeverLine), done: !!job.done,
                     n: (job.variants || []).length };
        persist();
        render();
        awardAdvice(r);
        reportAgain(r);
      });
    } catch (e) { r.advice = { lines: [], done: true, n: 0 }; }
  }
  // DESIGN-AIDS: THE REMEDIES SIZED - the static margin's levers measured on the bench's thread (app.js api.levers:
  // the aeroplane rebuilt with the wing 0.1 m aft, the stabiliser 10 % bigger), then the key issues re-read with them
  function startKey(t, r) {
    delete r.keyLevers;
    if (typeof api.levers !== 'function' || typeof api.keyIssues !== 'function') return;
    r.keyPending = true;
    let s = null, A = null;
    try { s = api.shake(); A = typeof api.aids === 'function' ? api.aids() : null; } catch (e) {}
    try {
      api.levers(lv => {
        if (results[t.id] !== r) return;
        r.keyPending = false;
        if (lv && s) {
          try {
            const k2 = api.keyIssues(s, A, lv), head = (r.key || []).filter(k => k.id === 'shake.circuit');
            // the door swing's issue is the bench's own (not genKeyIssues's): kept where it was
            const doors = (r.key || []).filter(k => k.id === 'aid.doors');
            r.key = head.concat(k2, doors.filter(d => !k2.some(k => k.id === d.id))).slice(0, 5);
          } catch (e) {}
        }
        persist(); render(); awardKey(r); reportAgain(r);
      });
    } catch (e) { r.keyPending = false; }
  }
  function awardKey(r) {
    const U = ui();
    if (!U || U.aw.hidden || !awardCur || awardCur.r !== r) return;
    const old = U.aw.querySelector('.bKey');
    if (old) old.outerHTML = benchKeyHtml(r);
  }
  // G1832 (DMG-D2a): THE TEST TO DESTRUCTION (ruling dm6: free). With the damage layer on, after the wing loading the
  // bench's thread takes the certified airframe past its ultimate until the first break group lets go, and the row
  // and the card print the three numbers: LIMIT / ULTIMATE / BROKE-AT. The aeroplane on the stand is not touched.
  function startDestroy(t, r) {
    if (typeof api.loadDestroy !== 'function' || typeof api.damageOn !== 'function' || !api.damageOn()) { delete r.destroy; return; }
    r.destroy = { done: false };
    try {
      api.loadDestroy(m => {
        if (results[t.id] !== r) return;
        r.destroy = m && !m.error ? { done: true, brokeAt: m.brokeAt, key: m.brokeKey || null, seam: m.brokeSeam || null,
                                      yieldAt: m.yieldAt, limit: m.limit, ult: m.ult, verdict: m.verdict }
                                  : { done: true, error: (m && m.error) || 'not run' };
        persist(); render(); awardAdvice(r);
      });
    } catch (e) { r.destroy = { done: true, error: e.message }; }
  }
  const destroyHtml = r => {
    const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    return r && r.destroy ? '<div class="bAdvice bDestroy' + (r.destroy.done ? ' done' : '') + '"><span>' + esc(benchDestroyLine(r.destroy)) + '</span></div>' : '';
  };
  const adviceHtml = r => {
    const A = r.advice;
    if (!A) return '';
    const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const head = A.done ? (A.lines.length ? 'measured on this wing — what each lever buys:' : 'no lever to offer on this wing')
                        : 'measuring what would help… ' + A.lines.length + (A.n ? ' of ' + A.n : '');
    return '<div class="bAdvice' + (A.done ? ' done' : '') + '"><span>' + esc(head) + '</span>' +
           A.lines.map(l => '<div>' + esc(l) + '</div>').join('') + '</div>';
  };

  // G3780: opts.quiet - no card, no freeze, the result settles in its row (a re-check, a run-all, every row's button)
  function runOne(t, after, opts) {
    const quiet = !!(opts && opts.quiet);
    if (live || flown || !usable(t)) { if (after) after(); return; }
    busy = true;
    const errs = sync();
    const fp = fpNow();
    busy = false;
    if (errs && errs.length) {
      // AND THE CERTIFICATE GOES WITH IT. Leaving the last run's plaque up
      // while this run says the build cannot be measured is the same fault
      // G60 fixed for aircraft switching — a plaque reading someone else's
      // certificate — and here it would be reading one for an aeroplane that
      // was never successfully built.
      settle(t, { verdict: 'CANNOT MEASURE THIS BUILD', ok: false,
                  note: errs.join(' · ') }, fp, after, quiet);
      api.plaque(false);
      return render();
    }
    if (t.kind === 'flown') {
      // THE HAND-OFF (A9): the bench arms the flight with the fingerprint it
      // just took and the game takes it from here — no freeze, no poll; the
      // result arrives through BENCH_FLIGHT_LOGGED when the aeroplane does.
      // A run-all queue ends here: nothing runs while the aeroplane is out.
      results[t.id] = { running: 'rolled out — the pilot is flying', ok: false };
      flown = { test: t, fp, after };
      render();
      let went = false;
      try { went = !!t.start(api, cardVals[t.id] || {}, fp); } catch (e) { went = false; }
      if (!went) { delete results[t.id]; flown = null; render(); if (after) after(); }
      return;
    }
    if (t.kind === 'live') {
      if (!t.offscreen) api.showPhysical(true);   // the flight flies a 2nd sim
      t.start(api, cardVals[t.id] || {});
      live = { test: t, after, fp, t0: performance.now() };
      results[t.id] = { running: 'starting', ok: false };
      freeze(t);
      render();
      live.timer = setInterval(() => {
        let r;
        try { r = t.poll(api); }
        catch (e) { r = { done: true, verdict: 'threw: ' + e.message, ok: false }; }
        results[t.id] = r;
        if (r.done) endLive(t, r);
        else runCard(t, r);
      }, 120);
      return;
    }
    // G3780: A COMPUTED TEST OFF THE PAGE (the wing loading's rig unpaced on the bench's thread, the hydroplane's run
    // to its end in slices): the row says it is measuring, nothing is watched, the verdict settles when it lands
    if (t.kind === 'quick') {
      results[t.id] = { running: 'measuring', ok: false };
      render();
      let done = false;
      const fin = r => {
        if (done) return; done = true;
        if (!results[t.id] || !results[t.id].running) { if (after) after(); return; }   // overtaken (a new aeroplane)
        settle(t, r || { verdict: 'not measurable', ok: false }, fp, after, true);
      };
      try { t.quick(api, fin); } catch (e) { fin({ verdict: 'threw: ' + e.message, ok: false }); }
      return;
    }
    // an instant test still takes a moment (the tunnel). G3780 (the user 27 Oct: "For the checks taking more than a
    // second, ensure you handle the freeze elegantly, a proper cursor spinner for example. Avoid an actual freeze at all
    // costs"): NO FREEZE CARD and no page-thread shakedown - the row spins, the cursor says busy (render: body
    // .benchWorking), and the sheet (the tunnel's 0.5-3 s) is asked of its own thread first (app.js shakeReady); the
    // row then reads it from the memo in a moment. Only with no thread at all (file://, the node page) the page computes it.
    results[t.id] = { running: 'measuring', ok: false };
    render();
    const go = () => {
      if (!results[t.id] || !results[t.id].running) { if (after) after(); return; }   // overtaken (a new aeroplane)
      let r;
      try { r = t.run(api); }
      catch (e) { r = { verdict: 'threw: ' + e.message, ok: false }; }
      settle(t, r, fp, after, true);
    };
    const wantsSheet = (t.needs || []).indexOf('shake') >= 0 && typeof api.shakeReady === 'function';
    setTimeout(() => { if (wantsSheet) api.shakeReady(go); else go(); }, 30);   // (the spinner paints first)
  }

  function endLive(t, r) {
    clearInterval(live.timer);
    const L = live;
    live = null;
    // the result is read BEFORE the rig is taken down, because taking it down
    // rebuilds the aeroplane back onto its wheels
    busy = true;
    try { t.stop(api); } catch (e) {}
    if (!t.offscreen) api.showPhysical(false);
    busy = false;
    unfreeze();
    if (r && r.aborted) {
      delete results[t.id];
      render();
      if (L.after) L.after();
      return;
    }
    settle(t, r, L.fp, L.after);
  }

  function abortLive() {
    if (!live) return;
    endLive(live.test, { aborted: true, ok: false, verdict: 'ABORTED' });
  }
  // THE FLIGHT COMES BACK (A9). app.js's logFlight hands every logged
  // flight of the garage's build here: { report, arrived, outcome, t,
  // manual, landing, td, armed: { fp, when } | null }. An armed flight (the
  // bench's own) settles the row whatever it brought — an aeroplane that
  // could not fly comes back SAYING SO, a failed test with a reason. An
  // unarmed flight (you rolled out yourself) awards on an arrival and is
  // otherwise ignored: your crash is not a withdrawal, the fingerprint is.
  let flown = null;
  window.BENCH_FLIGHT_OFF = () => {
    if (!flown) return;
    const F = flown; flown = null;
    if (results.flight && results.flight.running) delete results.flight;
    render();
    if (F.after) F.after();
  };
  // G700: THE FIRST FLIGHT IS KEPT, AND AWARDED ONCE (the Jolene playtest: "the inaugural flight is detected,
  // but not kept - every time it tells me it's my first flight"). An UNARMED arrival (you rolled out and
  // flew) was fingerprinted by fpNow() at the arrival, out in the world - where the join's export reads an
  // editor that is closed (CAGE_UI.P, measure()) and answers null or not the garage's number. A null fp
  // settled an unstamped certificate, which the next restore (a reload) or dirty hook WITHDREW as
  // "certified before fingerprints"; a different one, as "the build changed". So the aeroplane is
  // fingerprinted where the bench fingerprints everything, IN THE GARAGE, as it rolls out (BENCH_ROLLOUT,
  // app.js rollOut) - the same moment an armed test flight takes its own - and the arrival reads that.
  // And an arrival of an aeroplane whose flight certificate already stands (settled, awarded, the same
  // fingerprint) changes nothing: the certificate keeps its first day and its card is not shown again.
  let outFp = null;
  window.BENCH_ROLLOUT = () => { outFp = fpNow(); closeReport(true); };
  // G3791 (PHONE-TESTFLIGHT): ONE ROW RUN FROM OUTSIDE - the phone menu's Test flight line runs the bench's own row (its
  // card, its arming, its running line); false when the row is not offered here or the bench is busy
  // PHONE-TESTFLIGHT-UX (24 Nov): ...AND WHY, for the page to say it (app.js phoneFlyAsk): BENCH_RUN.why after a false is
  // 'off' (the row is not offered here), 'busy' (a test or a flight is out), 'build' (the build could not be measured -
  // BENCH_RUN.note its errors) or 'refused' (a flown row whose start did not go: the hand-off said no; startTestFlight
  // says why on the phone). A flown row that did not go is false now (it was true with nothing flown)
  const benchRun = id => {
    const t = BENCH_TESTS.filter(x => x.id === id)[0];
    benchRun.why = ''; benchRun.note = '';
    if (!t || !usable(t)) { benchRun.why = 'off'; return false; }
    if (busyNow()) { benchRun.why = 'busy'; return false; }
    runOne(t, null);
    if (t.kind === 'flown' && !flown) {
      const r = results[t.id] || null;
      benchRun.why = r && r.verdict === 'CANNOT MEASURE THIS BUILD' ? 'build' : 'refused';
      benchRun.note = (r && r.note) || '';
      return false;
    }
    return true;
  };
  window.BENCH_RUN = benchRun;
  // G2273 (ACCEPT): the fingerprint the acceptance leg and the logbook row are signed with (the roll-out's), and the
  // live one the plaque's "proved in flight" row is withdrawn against
  window.BENCH_FP_OUT = () => outFp;
  window.BENCH_FP = () => fpNow();
  // G3780 M4: the live aeroplane's f2 hashes under every game version (memoised on the live f3): what a leg, a logbook
  // row or a certificate signed before the rule carries when it was measured on this same aeroplane
  let aliasMemo = null;
  window.BENCH_FP_ALIASES = () => {
    try {
      const L = liveSpec(); if (!L) return [];
      const M = benchMajor(L.spec, L.D); if (!M) return [];
      if (!aliasMemo || aliasMemo.fp !== M.fp) aliasMemo = { fp: M.fp, list: Array.from(benchF2Set(L.spec, L.D)).concat(Array.from(tipSet(L, M))) };   // (+ TIP-ROW's)
      return aliasMemo.list;
    } catch (e) { return []; }
  };
  // G3780 R6 (the user 26 Oct: "nothing that ever needs re-flying"): the flight is awarded ONCE - by the first arrival,
  // armed or not - and never asked again, never replayed: any later arrival of an aeroplane whose flight stands changes
  // nothing, whatever its fingerprint. (R5's grounding is the career's damage record: BENCH_GROUND below.)
  window.BENCH_FLIGHT_LOGGED = f => {
    const t = BENCH_TESTS.filter(x => x.id === 'flight')[0];
    if (!t || !f) return;
    const F = flown; flown = null;
    const fp = (f.armed && f.armed.fp) || (F && F.fp) || outFp || fpNow();
    if (results.flight && results.flight.running) delete results.flight;
    if (awarded('flight')) { render(); if (F && F.after) F.after(); return; }   // held: once, for good
    if (!F && !f.armed && !f.arrived) return;
    const r = t.judge(f);
    settle(t, r, fp, F ? F.after : null, true);
  };
  // R5: GROUNDED, AND THE REPAIR RETURNS IT (Q3 (b)). The career's damage record grounds (app.js, the flight's DMG
  // verdict / fleet[slot].damage); its repair (econRepair, careerCrashReset) calls BENCH_REPAIRED. The sandbox rolls a
  // fresh airframe out each time: nothing there stays damaged, so nothing grounds past the flight.
  window.BENCH_GROUND = why => {
    if (grounded && grounded.why === why) return;
    grounded = { why: String(why || 'damaged'), when: today() };
    persist(); stickersChanged(); render(); changed();
  };
  window.BENCH_REPAIRED = () => {
    if (!grounded) return;
    grounded = null;
    persist(); stickersChanged(); render(); changed();
  };

  // the logbook stub (G63's envelope): what was tested, and what it said
  function note(t, r) {
    try {
      if (window.GARAGE_SPEC && window.GARAGE_SPEC.note)
        window.GARAGE_SPEC.note({ id: t.id, verdict: r.verdict || '',
                                  ok: !!r.ok });
    } catch (e) {}
  }

  // G3780 (the user 26 Oct: "No long tests that would need to re-run. Everything should be as fast as the bench check
  // and the altitude check"): RUN THE TESTS = every computed row, quietly, one after the other (no card but the
  // airworthiness one, once). The test flight is not in it: the first arrival awards it (R6).
  // G3780 (A0 T-P1): between two rows the garage is asked again - a roll-out started meanwhile stops the queue (the
  // next row's sync would run under its screen) - the rows not reached stay as they were, for the next press
  function runQuiet(after) {
    const queue = BENCH_TESTS.filter(t => usable(t) && t.kind !== 'flown' && t.kind !== 'live');
    const next = () => {
      const t = queue.shift();
      if (!t) { if (after) after(); return; }
      if (!idle()) return;
      runOne(t, next, { quiet: true });
    };
    next();
  }
  function runAll() { runQuiet(null); }

  // ---- THE FREEZE AND THE RUN CARD (G208) --------------------------------
  // Built once, on the body, so they sit over the view and not inside the
  // scrolling panel. Guarded throughout: the smoke test's DOM is a stub.
  let UI = null;
  function ui() {
    if (UI) return UI;
    try {
      const body = document.body;
      if (!body || !body.appendChild) return null;
      const mk = (tag, cls, html) => {
        const e = document.createElement(tag);
        if (cls) e.className = cls;
        if (html != null) e.innerHTML = html;
        return e;
      };
      const freezeEl = mk('div'); freezeEl.id = 'bFreeze'; freezeEl.hidden = true;
      const run = mk('div'); run.id = 'bRun'; run.hidden = true;
      run.innerHTML =
        '<div class="bRh"><span class="bRk">testing</span><b class="bRn"></b>' +
        '<span class="bRt"></span><button class="bRx">abort</button></div>' +
        '<div class="bRph"></div><div class="bRbar"><i></i></div>' +
        '<div class="bRlive"></div><canvas class="bRtrace" width="760" height="380"></canvas>' +
        '<div class="bRnotes"></div>';
      const aw = mk('div'); aw.id = 'bAward'; aw.hidden = true;
      body.appendChild(freezeEl); body.appendChild(run); body.appendChild(aw);
      const q = s => run.querySelector(s);
      UI = { freeze: freezeEl, run, aw, name: q('.bRn'), clock: q('.bRt'),
             abort: q('.bRx'), ph: q('.bRph'), bar: q('.bRbar i'),
             liveEl: q('.bRlive'), trace: q('.bRtrace'), notes: q('.bRnotes') };
      UI.abort.onclick = abortLive;
      try {
        window.addEventListener('keydown', e => {
          if (e.key === 'Escape' && live) abortLive();
        });
      } catch (e) {}
      return UI;
    } catch (e) { return null; }
  }
  let trace = null;      // { pts, agl, t } for the flight's plan view
  function freeze(t, instant) {
    const U = ui();
    try { document.body.classList.add('benchBusy'); } catch (e) {}
    if (!U) return;
    U.freeze.hidden = false;
    U.run.hidden = false;
    U.name.textContent = t.name;
    U.clock.textContent = '';
    U.abort.hidden = !!instant;
    U.ph.innerHTML = (t.steps || []).map(s => '<span>' + s + '</span>').join('');
    U.bar.className = instant ? 'ind' : '';
    U.bar.style.width = instant ? '' : '0%';
    U.liveEl.innerHTML = instant ? 'in the tunnel: the trim probe, the stance, the mass ledger'
                                 : 'starting';
    U.trace.hidden = t.id !== 'flight' && t.id !== 'load';
    U.notes.innerHTML = '';
    trace = { pts: [], agl: [], t: [], notes: 0 };
    if (!U.trace.hidden) drawTrace(t, null);
  }
  function unfreeze() {
    try { document.body.classList.remove('benchBusy'); } catch (e) {}
    const U = ui();
    if (!U) return;
    U.freeze.hidden = true;
    U.run.hidden = true;
  }
  function runCard(t, r) {
    const U = ui();
    if (!U || U.run.hidden) return;
    const el = (r.t != null) ? r.t : (live ? (performance.now() - live.t0) / 1000 : 0);
    U.clock.textContent = (r.live && r.live.t != null)
      ? 't = ' + benchNum(r.live.t, 0) + ' s' : '';
    const k = r.step == null ? -1 : r.step;
    const spans = U.ph.children || [];
    for (let i = 0; i < spans.length; i++)
      spans[i].className = i < k ? 'done' : i === k ? 'now' : '';
    if (r.progress != null) {
      U.bar.className = '';
      U.bar.style.width = (Math.max(0, Math.min(1, r.progress)) * 100).toFixed(1) + '%';
    }
    const L = r.live || {};
    if (t.id === 'flight') {
      const V = L.V, agl = L.agl;
      U.liveEl.innerHTML =
        '<span>phase <b>' + String(L.phase || '').toLowerCase() + '</b></span>' +
        (V != null && isFinite(V) ? '<span>speed <b>' + benchNum(V * 3.6, 0) + '</b> km/h</span>' : '') +
        (agl != null && isFinite(agl) ? '<span>height <b>' + benchNum(agl, 0) + '</b> m</span>' : '') +
        (L.de != null && isFinite(L.de) ? '<span>elevator <b>' + benchNum(L.de * 100, 0) + '</b> %</span>' : '');
      if (L.pos && trace) {
        trace.pts.push([L.pos[0], L.pos[2]]);
        trace.agl.push(agl != null && isFinite(agl) ? agl : 0);
        trace.t.push(L.t || 0);
        if (L.path) trace.path = L.path;
      }
      const notes = L.notes || [];
      if (trace && notes.length > trace.notes) {
        for (let i = trace.notes; i < notes.length; i++) {
          const d = document.createElement('div');
          d.textContent = 't=' + notes[i].t + ' s · ' + notes[i].code +
            (notes[i].note ? ' — ' + notes[i].note : '');
          U.notes.appendChild(d);
        }
        trace.notes = notes.length;
      }
    } else if (t.id === 'xwind') {
      U.liveEl.innerHTML = '<span>' + (r.running || '') + '</span>';
      const rungs = L.rungs || [];
      if (trace && rungs.length > (trace.notes || 0)) {
        for (let i = trace.notes || 0; i < rungs.length; i++) {
          const d = document.createElement('div');
          d.textContent = rungs[i];
          U.notes.appendChild(d);
        }
        trace.notes = rungs.length;
      }
    } else if (t.id === 'load') {
      U.liveEl.innerHTML =
        '<span>load <b>' + benchNum(L.g, 2) + '</b> g of ' + benchNum(L.nTarget, 1) + '</span>' +
        '<span>tip <b>' + benchNum(L.tipPct, 2) + '</b> % of semispan</span>' +
        '<span>' + (L.phase === 'settle' ? 'settling on the trestles'
                   : L.phase === 'hold' ? 'holding at ultimate' : 'bags going on') + '</span>' +
        (L.thread ? '<span class="dim">' + L.thread +
          (L.rate != null && isFinite(L.rate) && L.rate < 0.85 ? ' · ' + benchNum(L.rate, 1) + '× real time' : '') + '</span>' : '');
    } else {
      U.liveEl.textContent = r.running || '';
    }
    if (!U.trace.hidden) drawTrace(t, L);
    void el;
  }
  // THE TRACE. Flight: the circuit in plan — the pattern the pilot laid out,
  // the track flown over it, the aeroplane's dot — with height against time
  // in a strip under it. Load: the g ramp with the limit and ultimate marks
  // and the tip deflection beside it.
  function drawTrace(t, L) {
    const U = ui();
    if (!U) return;
    let g;
    try { g = U.trace.getContext('2d'); } catch (e) { return; }
    if (!g) return;
    const W = U.trace.width, Hh = U.trace.height;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, Hh);
    g.font = '500 20px "IBM Plex Sans", sans-serif';
    if (t.id === 'load') {
      const gNow = (L && L.g) || 0, gT = (L && L.nTarget) || 5.7;
      const x0 = 60, x1 = W - 60, y = Hh * 0.42;
      const X = v => x0 + (x1 - x0) * Math.max(0, Math.min(1, v / gT));
      g.fillStyle = 'rgba(255,248,236,.10)'; g.fillRect(x0, y - 14, x1 - x0, 28);
      g.fillStyle = 'rgba(230,219,201,.75)'; g.fillRect(x0, y - 14, X(gNow) - x0, 28);
      g.fillStyle = 'rgba(244,239,230,.9)';
      const lim = (L && L.limit) || 3.8, ult = (L && L.ult) || 5.7;
      for (const [v, lab] of [[1, '1 g'], [lim, 'limit ' + lim + ' g'], [ult, 'ultimate ' + ult + ' g']]) {
        if (v > gT + 1e-6) continue;
        g.fillRect(X(v) - 1.5, y - 24, 3, 48);
        g.textAlign = v >= ult - 1e-6 ? 'right' : 'center';
        g.fillText(lab, X(v) + (v >= ult - 1e-6 ? 6 : 0), y + 54);
      }
      g.textAlign = 'left'; g.font = '600 26px "IBM Plex Mono", monospace';
      g.fillText(benchNum(gNow, 2) + ' g', x0, y - 40);
      g.textAlign = 'right'; g.font = '500 20px "IBM Plex Sans", sans-serif';
      g.fillText('tip ' + benchNum(L && L.tipPct, 2) + ' % of semispan', x1, y - 40);
      // the deflection as a bent line: the semispan, bending by tip %
      const s0 = 60, s1 = W - 60, yb = Hh * 0.82, tip = ((L && L.tipPct) || 0) / 100;
      g.strokeStyle = 'rgba(151,144,127,.6)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(s0, yb); g.lineTo(s1, yb); g.stroke();
      g.strokeStyle = 'rgba(244,239,230,.95)'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(s0, yb);
      for (let i = 1; i <= 24; i++) {
        const f = i / 24;
        g.lineTo(s0 + (s1 - s0) * f, yb - f * f * tip * (s1 - s0) * 0.5);
      }
      g.stroke();
      return;
    }
    // the flight
    const T = trace || { pts: [], agl: [], t: [] };
    const pts = T.pts, path = T.path;
    const planH = Hh * 0.68;
    // bounds over the path and the track
    let xa = Infinity, xb = -Infinity, za = Infinity, zb = -Infinity;
    const take = p => { if (!p) return; const x = p[0], z = p[1];
      if (!isFinite(x) || !isFinite(z)) return;
      xa = Math.min(xa, x); xb = Math.max(xb, x); za = Math.min(za, z); zb = Math.max(zb, z); };
    for (const p of pts) take(p);
    if (path && path.length) for (const p of path) take(Array.isArray(p) ? p : [p.x, p.z]);
    g.fillStyle = 'rgba(151,144,127,.9)'; g.textAlign = 'left';
    if (!isFinite(xa)) { g.fillText('the circuit, as it is flown', 16, 30); return; }
    // a square metre scale; at least 600 m across so a taxi does not zoom in
    const cx = (xa + xb) / 2, cz = (za + zb) / 2;
    const span = Math.max(600, xb - xa, zb - za) * 1.15;
    const sc = Math.min(W - 24, planH - 24) / span;
    const X = x => W / 2 + (x - cx) * sc, Z = z => planH / 2 - (z - cz) * sc;
    // the pattern the pilot laid out
    if (path && path.length > 1) {
      g.strokeStyle = 'rgba(151,144,127,.55)'; g.lineWidth = 2; g.setLineDash([8, 8]);
      g.beginPath();
      path.forEach((p, i) => { const q = Array.isArray(p) ? p : [p.x, p.z];
        if (i) g.lineTo(X(q[0]), Z(q[1])); else g.moveTo(X(q[0]), Z(q[1])); });
      g.stroke(); g.setLineDash([]);
    }
    // the track
    if (pts.length > 1) {
      g.strokeStyle = 'rgba(244,239,230,.95)'; g.lineWidth = 3;
      g.beginPath();
      pts.forEach((p, i) => { if (i) g.lineTo(X(p[0]), Z(p[1])); else g.moveTo(X(p[0]), Z(p[1])); });
      g.stroke();
    }
    if (pts.length) {
      const p = pts[pts.length - 1];
      g.fillStyle = '#e6dbc9';
      g.beginPath(); g.arc(X(p[0]), Z(p[1]), 6, 0, Math.PI * 2); g.fill();
      const p0 = pts[0];
      g.strokeStyle = 'rgba(230,219,201,.8)'; g.lineWidth = 2;
      g.beginPath(); g.arc(X(p0[0]), Z(p0[1]), 6, 0, Math.PI * 2); g.stroke();
    }
    g.fillStyle = 'rgba(151,144,127,.9)';
    g.fillText(Math.round(span / 1.15) + ' m across', 16, planH - 12);
    // the height strip
    const y0 = planH + 14, y1 = Hh - 8;
    g.fillStyle = 'rgba(255,248,236,.06)'; g.fillRect(12, y0, W - 24, y1 - y0);
    const n = T.agl.length;
    if (n > 1) {
      const aglMax = Math.max(30, ...T.agl), tMax = Math.max(60, T.t[n - 1]);
      g.strokeStyle = 'rgba(244,239,230,.9)'; g.lineWidth = 2;
      g.beginPath();
      for (let i = 0; i < n; i++) {
        const x = 12 + (W - 24) * T.t[i] / tMax, y = y1 - (y1 - y0) * T.agl[i] / aglMax;
        if (i) g.lineTo(x, y); else g.moveTo(x, y);
      }
      g.stroke();
      g.fillStyle = 'rgba(151,144,127,.9)'; g.textAlign = 'right';
      g.fillText('height ' + Math.round(T.agl[n - 1]) + ' m · ' + Math.round(T.t[n - 1]) + ' s', W - 16, y0 + 24);
    }
  }

  // ---- THE AWARD (G208) ------------------------------------------------
  // A passed test: the stamp, the roundel it earns, the date; it closes by
  // itself after a moment or on a click. A failed test: what it found and
  // what to turn, and it waits for the click (a fail is read, not glanced
  // at). `after` runs when the card closes — the run-all queue rides it.
  let awardT = null;
  function award(t, r, after) {
    const U = ui();
    const done = () => {
      if (awardT) { clearTimeout(awardT); awardT = null; }
      if (U) { U.aw.hidden = true; U.aw.onclick = null; }
      if (after) after();
    };
    if (!U || !r) { done(); return; }
    const M = (window.STICKERS && window.STICKERS.META && window.STICKERS.META[t.id]) || null;
    const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    U.aw.className = r.ok ? '' : r.wreck ? 'no wreck' : 'no';   // (DMG-D4b: a wreck's card in the corner, bench.css)
    U.aw.innerHTML =
      '<div class="bAk">' + (r.ok ? 'certificate awarded' : 'not awarded') + '</div>' +
      '<div class="bAn">' + esc(t.name) + '</div>' +
      (r.ok ? '<canvas width="300" height="300"></canvas>' : '') +
      '<div class="bAs">' + (r.ok ? 'certified' : 'failed') + '</div>' +
      '<div class="bAv"><b>' + esc(r.verdict) + '</b>' +
      (r.note ? '<br>' + esc(r.note) : '') + '</div>' +
      // DESIGN-AIDS: the key issues FIRST, the full report one tap away (the design check's rows folded under it)
      benchRangeHtml() + benchKeyHtml(r) + (benchCommLine(r) ? '<div class="bAc">' + esc(benchCommLine(r)) + '</div>' : '') +
      (!r.ok && (r.why || r.fix) && !(r.key && r.key.length) ? '<div class="bAf">' +
        (r.why ? esc(r.why) + '<br>' : '') + (r.fix ? '→ ' + esc(r.fix) : '') + '</div>' : '') +
      (r.warn ? '<div class="bAw">' + esc(r.warn) + '</div>' : '') +
      adviceHtml(r) + destroyHtml(r) +
      (r.key && r.key.length && r.design ? '<details class="bFull"><summary>full report</summary>' + benchDesignHtml(r.design) + '</details>' : benchDesignHtml(r.design)) +
      '<div class="bAd">' + esc(r.when || today()) + (r.ok ? ' · the sticker is on the fuselage' : '') +
      ' · click to close</div>';
    U.aw.hidden = false;
    U.aw.dataset.test = t.id;
    if (r.ok && M && window.STICKERS && window.STICKERS.roundel) {
      try {
        const cv = U.aw.querySelector('canvas');
        const g = cv.getContext('2d');
        window.STICKERS.roundel(g, 150, 150, 142, { title: M.title, emblem: M.emblem, date: r.when || today() });
      } catch (e) {}
    }
    U.aw.onclick = done;
    // DESIGN-AIDS: opening the full report is not a close, and it holds the card open
    try { U.aw.querySelectorAll('details').forEach(d => { d.onclick = e => { e.stopPropagation(); if (awardT) { clearTimeout(awardT); awardT = null; } }; }); } catch (e) {}
    // a card with the advisor on it waits for the measurements (awardAdvice
    // re-arms the close once they are in); a plain pass closes itself
    awardT = ((r.advice && !r.advice.done) || (r.destroy && !r.destroy.done)) ? null : setTimeout(done, r.ok && !(r.key && r.key.length) ? 2800 : r.key && r.key.length ? 20000 : 9000);
    awardCur = { r, done };
  }
  let awardCur = null;
  // the advisor's lines land on the open card; the close is armed when the
  // last one has
  function awardAdvice(r) {
    const U = ui();
    if (!U || U.aw.hidden || !awardCur || awardCur.r !== r) return;
    const old = U.aw.querySelector('.bAdvice:not(.bDestroy)');
    const html = adviceHtml(r);
    if (old) old.outerHTML = html;
    else if (html) { const d = U.aw.querySelector('.bAd'); if (d) d.insertAdjacentHTML('beforebegin', html); }
    const oldD = U.aw.querySelector('.bDestroy'), htmlD = destroyHtml(r);   // G1832
    if (oldD) oldD.outerHTML = htmlD;
    else if (htmlD) { const d = U.aw.querySelector('.bAd'); if (d) d.insertAdjacentHTML('beforebegin', htmlD); }
    if ((!r.advice || r.advice.done) && (!r.destroy || r.destroy.done) && !awardT) awardT = setTimeout(awardCur.done, r.ok ? 7000 : 12000);
  }

  // ---- WS-243: THE BENCH REPORT CARD ------------------------------------
  // Docked at the TOP of the view between the columns (the user 7 Dec: "at the top, so it does not hide the plane"), at
  // most ~30 % of its height; the camera frames the aeroplane in the room left under it (app.js GARAGE_VIEW_TOP: a view
  // offset, nothing rebuilt). Built on the first report, never at boot; it stays until closed (the button, Esc), until
  // the result it reads moves on (an edit, another aeroplane), or the roll-out. The phone keeps its own layout: its
  // bench sheet is the report there, so no card.
  const repFoot = () => { try { const n = +new URLSearchParams(location.search).get('benchfoot'); return BENCH_REPORT_FOOT[n - 1] || null; } catch (e) { return null; } };
  const isPhone = () => { try { return document.documentElement.classList.contains('phone'); } catch (e) { return false; } };
  const regNow = () => { try { const sp = window.GARAGE_SPEC && window.GARAGE_SPEC.get(); return (sp && sp.meta && (sp.meta.reg || sp.meta.name)) || ''; } catch (e) { return ''; } };
  function reportEl() {
    if (repEl) return repEl;
    try {
      repEl = document.createElement('div'); repEl.id = 'bReport'; repEl.hidden = true;
      repEl.setAttribute('role', 'dialog'); repEl.setAttribute('aria-label', 'bench check report');
      document.body.appendChild(repEl);
      window.addEventListener('keydown', e => { if (e.key === 'Escape' && rep) closeReport(); });
      // a click outside closes it (the user, 7 Dec); a drag (the orbit, a slider) is not a click
      let down = null;
      document.addEventListener('pointerdown', e => { down = rep ? [e.clientX, e.clientY] : null; }, true);
      document.addEventListener('click', e => {
        if (!rep || !repEl || repEl.hidden || repEl.contains(e.target)) return;
        if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
        closeReport();
      }, true);
    } catch (e) { repEl = null; }
    return repEl;
  }
  function reportTop() {
    if (typeof window.GARAGE_VIEW_TOP !== 'function') return;
    let px = 0;
    try { if (rep && repEl && !repEl.hidden) { const b = repEl.getBoundingClientRect(); px = b.bottom + 10; } } catch (e) { px = 0; }
    window.GARAGE_VIEW_TOP(px);
  }
  // Placed from the CANVAS's box, not from --ws-left/--ws-right: on the phone --ws-left stays 320 px while the view
  // starts at 0 (A0, 7 Dec; the build spinner and the loading card do the same). Under the view's top bar wherever it
  // ends. A ResizeObserver on the canvas (made with the card, never at boot) follows a folded column or a resize.
  let repRO = null;
  function placeReport() {
    const el = repEl;
    if (!el || !rep) return;
    try {
      const cv = document.getElementById('c'), c = cv && cv.getClientRects().length ? cv.getBoundingClientRect() : null;
      const W0 = window.innerWidth || 1280;
      if (c && c.width > 200) { el.style.setProperty('--bx-left', Math.round(c.left + 18) + 'px'); el.style.setProperty('--bx-right', Math.round(Math.max(0, W0 - c.right) + 18) + 'px'); }
      const tb = document.getElementById('edTopBar'), b = tb && tb.getClientRects().length ? tb.getBoundingClientRect() : null;
      el.style.setProperty('--bx-top', (b && b.bottom > 0 && b.bottom < 200 ? Math.round(b.bottom + 12) : Math.round((c ? c.top : 0) + 72)) + 'px');
      if (!repRO && cv && typeof ResizeObserver === 'function') { repRO = new ResizeObserver(() => { if (rep) { placeReport(); reportTop(); } }); repRO.observe(cv); }
    } catch (e) {}
  }
  function paintReport() {
    const el = repEl;
    if (!rep || !el) return;
    const M = benchReportModel(rep.r, rep.reg);
    if (!M) { closeReport(); return; }
    el.className = M.ok ? 'pass' : 'fail';
    placeReport();
    el.innerHTML = benchReportHtml(M, repFoot());
    const x = el.querySelector('.bxX'); if (x) x.onclick = closeReport;
    el.querySelectorAll('.bxGo[data-part]').forEach(b => {
      b.onclick = () => { try { if (window.EDITOR_SELECT) window.EDITOR_SELECT(b.dataset.part); } catch (e) {}
        el.querySelectorAll('.bxRow.on').forEach(q => q.classList.remove('on')); const row = b.closest('.bxRow'); if (row) row.classList.add('on'); };
    });
    reportTop();
  }
  function showReport(r) {
    if (isPhone() || !r) return;
    const el = reportEl();
    if (!el) return;
    rep = { r, reg: regNow() };
    el.hidden = false;
    paintReport();
  }
  function reportAgain(r) { if (rep && rep.r === r) paintReport(); }
  function closeReport(snap) {
    if (!rep) return;
    rep = null;
    if (repEl) repEl.hidden = true;
    if (typeof window.GARAGE_VIEW_TOP === 'function') window.GARAGE_VIEW_TOP(0, snap === true);
  }
  // THE SCREENSHOT PATH (WS-243, dev only: ?shot=bench): a real build with two real fails, staged on the aeroplane on the
  // stand - the wing 0.4 m forward of where it was drawn (the margin goes) and the wing cantilever (its struts off: the
  // wing bends past the cap) - then the bench check, pressed as a player would. Read nowhere without the flag.
  // ?shot=benchpass: the same press on the aeroplane as it stands (the pass card).
  window.BENCH_SHOT = pass => {
    const C = window.CAGE_UI;
    if (!C || !C.P) return false;
    const P = C.P;
    if (!pass) {
      P.wgDx = +P.wgDx + 0.4;
      if ('wgBrace' in P) P.wgBrace = 1;
      try { C.syncSliders(); C.build(); } catch (e) {}
    }
    setTimeout(() => { pressed = true; runOne(BENCH_TESTS[0], null, { quiet: true }); }, 1200);
    return true;
  };
  try {
    const devPage = /dev\.html$/.test(location.pathname);   // dev.html only: a host test is a device test (GATE GFX)
    if (devPage && /[?&]shot=bench(pass)?\b/.test(location.search)) {
      const pass = /[?&]shot=benchpass\b/.test(location.search);
      const t0 = Date.now(), wait = () => {
        const ok = window.CAGE_UI && window.CAGE_UI.P && api.inGarage && api.inGarage() && !busyNow() &&
                   !(window.CAGE_UI.dragging && window.CAGE_UI.dragging()) && (!window.BOOT || window.BOOT.state === 'gone');
        if (ok) setTimeout(() => window.BENCH_SHOT(pass), 1500); else if (Date.now() - t0 < 600000) setTimeout(wait, 1000);
      };
      setTimeout(wait, 1000);
    }
  } catch (e) {}

  // ---- the panel ---------------------------------------------------------
  function sealCanvas(id, on, size) {
    const M = window.STICKERS && window.STICKERS.META && window.STICKERS.META[id];
    return '<canvas class="' + (on ? '' : 'off') + '" data-seal="' + id + '" width="' + (size * 2) +
           '" height="' + (size * 2) + '" title="' + (M ? M.title.toLowerCase() : id) +
           (on ? ' · certified' : ' · not certified') + '"></canvas>';
  }
  function paintSeals() {
    let cvs;
    try { cvs = rows.querySelectorAll('canvas[data-seal]'); } catch (e) { return; }
    if (!cvs || !cvs.length || !window.STICKERS) return;
    cvs.forEach(cv => {
      const id = cv.dataset ? cv.dataset.seal : cv.getAttribute('data-seal');
      const M = window.STICKERS.META[id];
      if (!M) return;
      try {
        const g = cv.getContext('2d');
        const s = cv.width;
        g.clearRect(0, 0, s, s);
        window.STICKERS.roundel(g, s / 2, s / 2, s / 2 - 2,
          { title: M.title, emblem: M.emblem, small: s < 120,
            date: results[id] && results[id].when });
      } catch (e) {}
    });
  }
  const openFull = {};
  function render() {
    const bits = [];
    const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    // B.2 (WS-542; the user 23 Dec through A0: "no flight verdicts or wing lines on a car"): A CAR ON THE STAND earns no
    // flight certificate - no test row, no seal; one line, and its plaque is the car's own (app.js drawCarPlaque)
    if (typeof api.isCar === 'function' && api.isCar()) {
      rows.innerHTML = '<div class="bHead"><span>engineering bench</span><b class="dim">A CAR</b>' +
        '<div class="bSeals"><em>a car: no flight test and no flight certificate - its sheet is on the plaque; roll out to drive it</em></div></div>';
      if (rep) closeReport();
      changed();
      return;
    }
    const nCert = certs().length, nGate = gating().length;
    // G3780 (CERT-REVIEW §8): ONE line about the certificate - airworthy (and when it was re-checked), the change a
    // major edit made (and that the checks are re-running), suspended after an update (the row and the fix),
    // grounded (the damage, repair it)
    const running = Object.keys(results).some(id => results[id] && results[id].running);
    // G3780: the cursor's spinner while a check computes (the page answers all along: nothing is frozen)
    try { document.body.classList.toggle('benchWorking', Object.keys(results).some(id => results[id] && results[id].running && id !== 'flight')); } catch (e) {}
    const sh = results.shake, rc = sh && !sh.stale && sh.recheck ? sh.recheck : null;
    const firstWhen = (sh && sh.when) || null;
    const v = live ? '<b class="run">TESTING</b>'
      : flown ? '<b class="run">FLYING</b>'
      : grounded ? '<b class="bad">GROUNDED</b>'
      : anySuspended() ? '<b class="bad">SUSPENDED</b>'
      : running ? '<b class="run">CHECKING</b>'
      : anyRun()
      ? (passed() ? '<b class="cert">AIRWORTHY</b>'
                  : '<b class="bad">NOT PASSED</b>')
      : anyStale() ? (Object.keys(results).every(id => results[id] && results[id].claimed) ? '<b class="stale">NOT CHECKED</b>' : '<b class="stale">CHANGED</b>')
      : '<b class="dim">UNTESTED</b>';
    const susp = anySuspended() ? (results.shake && results.shake.suspended) || null : null;
    const line1 = grounded ? 'grounded · ' + grounded.why + ': repair it'
      : susp ? 'suspended after the update · ' + (susp.why || '') + (susp.fix ? ' → ' + susp.fix : '')
      : passed() ? 'airworthy' + (firstWhen ? ' · certified ' + firstWhen : '') + (rc ? ' · re-checked ' + rc.when : '')
      : anyStale() ? withdrawnNote + (running ? ' · re-checking' : ' · run the tests')
      : null;
    bits.push('<div class="bHead"><span>engineering bench</span>' + v +
      '<button id="bRunAll">run the tests</button>' +
      '<div class="bSeals">' +
      BENCH_TESTS.filter(usable).map(t => sealCanvas(t.id, awarded(t.id), 34)).join('') +
      '<em>' + (line1 != null ? esc(line1)
                      : nCert ? nCert + ' of ' + BENCH_TESTS.filter(usable).length + ' certificates'
                      : 'no certificate yet') + '</em>' +
      // DESIGN-AIDS: the commercial certificate (robust and practical) beside the airworthiness one - its line only
      (sh && !sh.stale && !sh.running && benchCommLine(sh) ? '<em class="bComm">' + esc(benchCommLine(sh)) + '</em>' : '') +
      '</div></div>');
    for (const t of BENCH_TESTS) {
      const r = benchText(results[t.id]);              // (what is drawn: its words escaped)
      const can = usable(t);
      if (!can && t.when) continue;                   // S1 (G451.1): a build-conditional row is absent, not dim
      const cls = !can ? 'dim'
        : !r ? ''
        : r.running ? 'run'
        : r.stale ? 'stale'
        : r.ok ? 'cert'
        : (t.advisory ? 'adv' : 'bad');
      let line;
      if (!can) line = 'not built yet';
      else if (!r) line = 'not run';
      else if (r.running) line = r.running;
      else if (r.claimed) line = (r.was || '') + '<i>from the sender, not checked here — ' + (t.kind === 'flown' ? 'fly it here' : 'run the bench check') + '</i>';   // (WS-464, C7)
      else if (r.stale) line = '<s>' + (r.was || '') + '</s><i>outdated — ' + (r.why || 'the aeroplane changed') + ' — run the bench check</i>';   // (ON DEMAND ONLY: the press runs it)
      else if (r.suspended) line = (r.verdict || '') + '<i>suspended after the update of ' + r.suspended.when + '</i>';
      else if (r.newer) line = (r.verdict || '') + '<i>measured under a newer version — run the bench check to confirm</i>';   // (WS-464)
      else if (r.older) line = (r.verdict || '') + '<i>measured under an older version — run the bench check to confirm</i>';   // (R3, on demand only)
      else line = (r.verdict || '') + (r.when ? '<i>' + (r.ok ? 'certified ' : '') + r.when + (r.recheck ? ' · re-checked ' + r.recheck.when : '') + '</i>' : '');
      // the advisor's line (G208): after the bench check, the tunnel's trim;
      // after the test flight, the trim the pilot held, and the offer to make
      // it the roll-out default
      let adv = '';
      if (r && !r.running && !r.stale) {
        if (t.id === 'shake' && r.stabDeg != null)
          adv = 'the tunnel set the stabiliser to <b>' + benchNum(r.stabDeg, 1) +
                '°</b> for cruise, elevator neutral — start with the trim at ' +
                '<b>neutral</b>; the test flight measures what the pilot actually holds.';
        if (t.id === 'flight' && r.ok && r.trim != null) {
          const w = benchTrimWords(r.trim);
          adv = 'on the cruise leg the pilot held <b>' + w + '</b> (elevator ' +
                benchNum(r.trim * 100, 0) + ' %). ' +
                '<label><input type="checkbox" id="bTrimUse"' + (trimUse ? ' checked' : '') +
                '> set it as the roll-out trim</label>';
        }
      }
      bits.push('<div class="bT ' + cls + '">' +
        '<div class="bT1">' + sealCanvas(t.id, awarded(t.id), 26) +
        '<span class="bN">' + t.name + '</span>' +
        // (G3780 R6: the flight is awarded once - its row has nothing to run again)
        (can && !(t.kind === 'flown' && awarded(t.id)) ? '<button data-t="' + t.id + '">' + (t.kind === 'flown' ? 'fly it now' : r && !r.running && !r.stale ? 'run again' : 'run') + '</button>' : '') +
        '<b>' + line + '</b></div>' +
        '<div class="bB">' + t.blurb + '</div>' +
        // the test card's own fields (G107.1) — values live in cardVals so a
        // re-render (every poll tick) puts back what was typed
        (t.card && can ? '<div class="bCard">' + t.card.map(cfg =>
          '<label>' + cfg.label + ' <input data-card="' + t.id + ':' + cfg.k +
          '" value="' + ((cardVals[t.id] || {})[cfg.k] || '') +
          '" placeholder="' + (cfg.ph || '') + '" inputmode="decimal"> ' +
          cfg.unit + '</label>').join('') + '</div>' : '') +
        (r && r.lines && r.lines.length && !r.stale && !r.running ? r.lines.map(l => '<div class="bW"><b>' + l.name + ':</b> ' + l.verdict + (l.note ? ' · ' + l.note : '') + '</div>' +
          (!l.ok && (l.why || l.fix) ? '<div class="' + (l.advisory ? 'bWarn' : 'bWhy') + '">' + (l.why ? l.why + (l.fix ? ' — ' : '') : '') + (l.fix || '') + '</div>' : '') +
          (l.warn ? '<div class="bWarn">' + l.warn + '</div>' : '')).join('') : '') +
        (r && r.rungs && r.rungs.length && !r.stale ? '<div class="bRungs">' + r.rungs.map(x => '<div>' + x + '</div>').join('') + '</div>'
          : r && r.note && !r.stale ? '<div class="bW">' + r.note + '</div>' : '') +
        // DESIGN-AIDS: a bench check with issues opens on its KEY ISSUES (3-5, each sized), the full report folded under
        (r && !r.stale && !r.running ? benchRangeHtml() + benchKeyHtml(r) : '') +
        (r && !r.ok && !r.stale && !r.running && (r.why || r.fix) && !(r.key && r.key.length)
          ? '<div class="bWhy">' + (r.why ? r.why + ' — ' : '') + (r.fix || '') + '</div>' : '') +
        (r && r.warn && !r.stale && !r.running ? '<div class="bWarn">' + r.warn + '</div>' : '') +
        (r && !r.stale && !r.running ? adviceHtml(r) + destroyHtml(r) +
          (r.key && r.key.length && r.design ? '<details class="bFull"' + (openFull[t.id] ? ' open' : '') + ' data-full="' + t.id + '"><summary>full report</summary>' + benchDesignHtml(r.design) + '</details>'
                                             : benchDesignHtml(r.design)) : '') +
        (adv ? '<div class="bAdv">' + adv + '</div>' : '') +
        '</div>');
    }
    // G2410 (BELLY-POD): fit or remove the pod from the bench (a spec option, off by default; its row above
    // appears with it). The fitting UI with its sizes is the freight sessions' (FREIGHT-LOAD); this is the door.
    if (typeof api.podToggle === 'function' && typeof api.hasPod === 'function') {
      const on = !!api.hasPod();
      bits.push('<div class="bT dim"><div class="bT1"><span class="bN">' + (on ? 'Belly pod fitted' : 'No belly pod') +
        '</span><button id="bPodFit">' + (on ? 'take it off' : 'fit one') + '</button><b>' +
        (on ? 'its row above measures it' : 'a cargo pod under the fuselage: freight outside the cabin, at a cost') +
        '</b></div></div>');
    }
    rows.innerHTML = bits.join('');
    paintSeals();
    const podB = $('bPodFit');
    if (podB) { podB.disabled = busyNow(); podB.onclick = () => { api.podToggle(!api.hasPod()); }; }
    const all = $('bRunAll');
    if (all) { all.disabled = busyNow(); all.onclick = () => { pressed = true; runAll(); }; }
    // WS-243: the report card reads one result - when that result moves on (an edit made it stale, a new run, another
    // aeroplane), the card goes
    if (rep && (results.shake !== rep.r || rep.r.stale)) closeReport();
    changed();
    rows.querySelectorAll('button[data-t]').forEach(b => {
      b.disabled = busyNow();
      b.onclick = () => {
        const t = BENCH_TESTS.filter(x => x.id === b.dataset.t)[0];
        if (t) { pressed = t.id === 'shake'; runOne(t, null, { quiet: true }); }
      };
    });
    rows.querySelectorAll('input[data-card]').forEach(inp => {
      inp.disabled = busyNow();
      inp.oninput = () => {
        const [id, k] = inp.dataset.card.split(':');
        (cardVals[id] || (cardVals[id] = {}))[k] = inp.value;
      };
    });
    rows.querySelectorAll('details[data-full]').forEach(d => { d.ontoggle = () => { openFull[d.dataset.full] = d.open; }; });
    const tu = $('bTrimUse');
    if (tu) tu.onchange = () => { trimUse = !!tu.checked; persist(); changed(); };
  }
  render();
}

if (typeof module !== 'undefined' && module.exports)
  module.exports = { BENCH_TESTS, BENCH_RETIRED, benchLines, benchDaltVerdict, benchHydroLine, benchLoadVerdict, benchHydroVerdict, BENCH_COSMETIC, BENCH_LOOK, BENCH_STATE_ROWS, BENCH_FP_SCHEME, BENCH_FP_F2,
                     benchMajor, benchFingerprintF2, benchF2Set, benchVersionTag,
                     benchStripCosmetic, benchCanon, benchSame, benchHash, LOAD_TIP_CAP, benchLeverLine, benchLoadWords, benchDestroyLine,
                     benchFingerprint, benchFlightStep, benchTrimWords, benchNum, benchDesignHtml, benchKeyHtml, benchCommLine, benchCircuit,
                     benchReportModel, benchReportHtml, benchReportRemedy, benchReportPart, BENCH_REPORT_FOOT };
