#!/usr/bin/env node
// _samebits_check.js - GATE SAMEBITS (WS-752, 29 Dec 2026): A SAVE GIVES BACK ITS OWN INPUT, AND A BUILD BUILDS ITSELF AGAIN.
// The Cherokee's new card (WS-751) saved, in a session where its nose leg was put on the cowl, a few last digits of the tail
// different from a fresh open of the same save, and a reopen moved them again (diag-2/3/4, W9): the join measures the tail
// through the mount's world matrix, and the garage floor (groundY) under it stayed the flown model's - 7.6 cm off a fresh
// open's - while the stance changed (app.js floorSettle: THE FLOOR FOLLOWS THE STANCE is the cure; nothing on screen moved).
// The cure is structural, never a tolerance; this gate holds it, per card of the plane list, on the editor page in node
// (tools/_page_node.js, animation frames live, every read to the bit):
//   BUILT    built twice at rest: the whole scene's fingerprint (tools/perf/garage_lag_same.js FP, the rotors zeroed), the
//            join's export and the floor (the mount's height, the gear's pitch and gy) the same
//            KNOWN (A0 29 Dec, WS-849 "a plane built a second time in the garage is the same as the first time"): a card
//            named in tools/samebits_known.json passes BUILT only while its difference is EXACTLY the one recorded there -
//            every scene object that differs (both fingerprints in full), every export field (from -> to), the floor, and
//            the crew's meshes by name and vertex count, drawn and in the ghost; any other difference is red, the same
//            difference on another card is red, and the difference VANISHING is red (the cure removes the line). Every
//            BUILT prints its full difference (BUILT-DIFF) and the crew's census at the boot and each build (CREW)
//   SAVED    the card's save s0 opened again saves s1 = s0, field by field to the bit (s1 = s0, never only s2 = s1: a card
//            that settles once is a red), and the reopened page's fingerprint and floor are the session's
//   ANCHOR   (a nose leg the anchor row applies to: CAGE_GEAR.noseCowl) the row put on the cowl by its own control
//            (#p_s2Anchor): the floor is a fresh open's (the card with s2Anchor 1), and the session's save opened again gives
//            itself back - floor and save. The session's save against a fresh open's (the card with s2Anchor 1: another input,
//            the card's own fields, not the save's) is a BOUNDED row (A0 29 Dec): it passes only while every difference is
//            one of the tail's history fields (TAIL_HIST, named) and no larger than 1e-12; any other field, or a larger
//            step, is red - a real drift with the anchor set does not hide behind "two inputs" (floor-diag-5, W9: the new
//            Cherokee card, 5 tail fields at 1e-14; the old card [])
//   FLOORWORKER  the floor of the session's save as the READOUTS' THREAD works it out (WS-752: floorSettle's floor off the
//            page) - the built tools/flight_core.js evaluated in a context of its own as the worker evaluates it (no window,
//            no module), genGarageFloorOf(spec, null) - is the page's own (the page's core, genGarageFloorOf(spec, null)) to
//            the bit, and the two run the same code by the fingerprint the thread sends with its answer (CAGE_ENERGY.floorFp):
//            a STALE CORE is red here, loudly, never a quiet fallback (A0 29 Dec)
//   THREAD   (where GEAR runs) the same drop release on a page WITH the readouts' thread (_page_node's real worker): the
//            floor was answered by the thread (FLYDIY_FLOOR_STAT.how 'thread', no stale core, no fallback), and it is the
//            floor that release's save stands on when opened (a page without a thread), the save giving itself back
//   GEAR     (the core cards, and every noseCowl card) the nose or tail station's drop (#p_s2Drop, else #p_s1Drop) +0.05 by
//            its own range: the floor is the one its save stands on when opened, and that save gives itself back
// --selftest: the Cherokee (list:109) with each mutant must go red on its row, and plain must pass:
//   tail   every export nudges tail.vHeight one ulp up             -> SAVED
//   cycle  odd boots nudge it up, even boots down (a two-point cycle) -> SAVED
//   stale  window.FLYDIY_FLOOR_STALE: floorSettle off (the floor of 29 Dec) -> ANCHOR / GEAR (the floor rows)
//   histbig  the anchor switched in session: every export moves tail.vHeight (one of the allowed history fields) by 1e-11,
//          just outside the bound                                   -> ANCHOR (the bounded row; A0 29 Dec)
//   other  the anchor switched in session: every export moves one field outside the tail (the first number of the first
//          other block) one ulp                                     -> ANCHOR (the bounded row)
//   stalecore  the thread's core text with genGarageFloor's skin 0.06 -> 0.0600001 (a core older than the page's)
//                                                                   -> FLOORWORKER
//   drift  (list:11, a KNOWN card) from the second build on every export moves one more field one ulp (another drift
//          beside the known one)                                    -> BUILT
//   vanish (list:11) the second build does not run: the page built twice the same, the known difference gone -> BUILT
// (The float CG's own rows stay GATE FLOATBITS' until it folds in here, WS-784.)
// The cards: the core four, in every battery (the Cherokee 109, the Cessna STOL 113, the Cessna 172 50, the Cub 1); --all every card
// of builds/lists/plane_lists.json with a file (one row per file, the first listed): ~10 h of work, run by hand in 36 shards
// (--all --shard=i/36) once before a card lands and after any change to the join - never in a release's count (A0, 29 Dec).
// One process a card (GATE DERIVED's fan-out: a page per process, its verdict line read back, an ended process a FAIL);
// sharded by tools/_shard.js (take() once a card). A card's row that fails prints its first differences.
// Usage: node --max-old-space-size=6144 tools/_samebits_check.js [--planes list:109,list:1 | --all] [--selftest]
// Ends with one line: GATE SAMEBITS: PASS|FAIL. No --help.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] !== undefined && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const GATE = 'SAMEBITS', CORE = [109, 113, 50, 1], SELF = 109, WAIT = 8000;
const LISTS = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/plane_lists.json'), 'utf8')).planes;
const has = p => p && p.file && !p.deleted && fs.existsSync(path.join(ROOT, p.file));
const num = s => +String(s).replace(/^list:/, '');
const ALL = (() => { const seen = new Set(), out = []; for (const p of LISTS) if (has(p) && !seen.has(p.file)) { seen.add(p.file); out.push(p); } return out; })();
const want = opt('planes', null) ? opt('planes').split(',').map(num) : (argv.includes('--all') ? null : CORE);   // (A0 29 Dec: the count runs the core cards; --all once before a card lands and after a join change)
const PLANES = want ? want.map(n => LISTS.find(p => p.n === n)).filter(has) : ALL;
const ONE = argv.includes('--one'), MUT = opt('mutant', ''), STANCE_ALL = argv.includes('--stance'), ONLY = opt('only', '');   // --only SAVED|STANCE|FLOORW: the selftest's rows
const log = s => console.log('  ' + s);
const KNOWN = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'samebits_known.json'), 'utf8')).cards || {}; } catch (e) { return {}; } })();
const FP = fs.readFileSync(path.join(__dirname, 'perf', 'garage_lag_same.js'), 'utf8').match(/const FP = `([\s\S]*?)`;\n/)[1];
const ROTOR = '(() => { const S = window.CAGE_SCENE; if (S) S.traverse(o => { if (/^liRotor/.test(o.name || "")) { o.rotation.set(0, 0, 0); o.updateMatrix(); o.updateMatrixWorld(true); } }); return 1; })()';

// ---- the list, a card a process (GATE DERIVED's fan-out) ------------------------------------------------------------------
const child = (p, mutant, only) => new Promise(res => {
  const { spawn } = require('child_process'), os = require('os');
  const nodeArgs = process.execArgv.some(a => /max-old-space-size/.test(a)) ? process.execArgv : [...process.execArgv, '--max-old-space-size=6144'];
  const extra = [...(mutant ? ['--mutant', mutant] : []), ...(only ? ['--only', only] : []), ...(STANCE_ALL || CORE.includes(p.n) ? ['--stance'] : [])];
  const out = path.join(os.tmpdir(), 'samebits_' + process.pid + '_' + p.n + '_' + (mutant || 'plain') + '.out'), fd = fs.openSync(out, 'w');
  const c = spawn(process.execPath, [...nodeArgs, __filename, '--planes', 'list:' + p.n, '--one', ...extra], { stdio: ['ignore', fd, 'inherit', 'ipc'] });
  const done = end => { try { fs.closeSync(fd); } catch (e) {} let txt = ''; try { txt = fs.readFileSync(out, 'utf8'); fs.unlinkSync(out); } catch (e) {}
    const v = (txt.match(new RegExp('^GATE ' + GATE + ': (PASS|FAIL)$', 'm')) || [])[1] || null;
    const rows = [...txt.matchAll(/^ {2}FAIL {2}(\w+)/mg)].map(m => m[1]);
    res({ v, rows, txt: txt.replace(/^GATE .*$/mg, '').trimEnd(), end }); };
  c.on('error', e => done({ code: null, signal: e.message })); c.on('exit', (code, signal) => done({ code, signal }));
});
async function fanOut() {
  const SH = require('./_shard.js');
  const fails = [], none = []; let mine = 0;
  log('GATE ' + GATE + SH.tag + ': ' + PLANES.length + ' cards, a process each');
  for (const p of PLANES) {
    if (!SH.take()) continue;
    mine++;
    const r = await child(p, '');
    console.log(r.txt);
    if (r.v === 'PASS' && r.end.code === 0) log('list:' + p.n + ' ' + p.name + ': ok');
    else if (r.v) { fails.push('list:' + p.n + ' (' + [...new Set(r.rows)].join(',') + ')'); log('FAIL list:' + p.n + ' ' + p.name); }
    else { none.push('list:' + p.n); log('FAIL list:' + p.n + ' ' + p.name + ': NO VERDICT, its process ended first (' + (r.end.signal ? 'signal ' + r.end.signal : 'exit code ' + r.end.code) + ')'); }
  }
  if (!mine && SH.first) { none.push('the list'); log('FAIL nothing was compared'); }
  log(mine + ' cards here: ' + (mine - fails.length - none.length) + ' give themselves back, ' + fails.length + ' do not' + (fails.length ? ' (' + fails.join(' ') + ')' : '') +
    ', ' + none.length + ' without a verdict' + (none.length ? ' (' + none.join(' ') + ')' : ''));
  console.log('GATE ' + GATE + ': ' + (fails.length || none.length ? 'FAIL' : 'PASS'));
  process.exit(fails.length || none.length ? 1 : 0);
}
// ---- the selftest: each mutant red on its own row, plain green ---------------------------------------------------------
async function selftest() {
  const p = LISTS.find(q => q.n === SELF);
  if (!has(p)) { log('FAIL selftest: list:' + SELF + ' has no file'); console.log('GATE ' + GATE + ': FAIL'); process.exit(1); }
  const SH = require('./_shard.js');
  const EXPECT = [['', null, ''], ['tail', ['SAVED'], 'SAVED'], ['cycle', ['SAVED'], 'SAVED'], ['stale', ['ANCHOR', 'GEAR'], 'STANCE'], ['histbig', ['ANCHOR'], 'STANCE'], ['other', ['ANCHOR'], 'STANCE'], ['stalecore', ['FLOORWORKER'], 'FLOORW'],
    ['drift', ['BUILT'], 'SAVED', 11], ['vanish', ['BUILT'], 'SAVED', 11]];
  let bad = 0;
  for (const [m, rows, only, on] of EXPECT) {
    if (!SH.take()) continue;   // (sharded: a mutant a shard)
    const pc = on ? LISTS.find(q => q.n === on) : p;
    if (!has(pc)) { bad++; log('FAIL  selftest ' + m + ': list:' + on + ' has no file'); continue; }
    const r = await child(pc, m, only), got = [...new Set(r.rows)];
    const okIt = rows === null ? (r.v === 'PASS' && r.end.code === 0) : (r.v === 'FAIL' && rows.some(x => got.includes(x)));
    if (!okIt) { bad++; console.log(r.txt); }
    log((okIt ? 'ok    ' : 'FAIL  ') + 'selftest ' + (m || 'plain') + (on ? ' (list:' + on + ')' : '') + ': ' + (r.v || 'no verdict') + (got.length ? ' on ' + got.join(',') : '') +
      (rows === null ? ' (must pass)' : ' (must fail on ' + rows.join(' or ') + ')'));
  }
  console.log('GATE ' + GATE + ': ' + (bad ? 'FAIL' : 'PASS'));
  process.exit(bad ? 1 : 0);
}

if (!ONE) (argv.includes('--selftest') ? selftest() : fanOut()).catch(e => { console.error('_samebits_check: ' + (e && e.stack || e)); console.log('GATE ' + GATE + ': FAIL'); process.exit(1); });
else (async () => {
  process.on('disconnect', () => process.exit(3));
  const { openPage } = require('./_page_node.js');
  const card = PLANES[0];
  let P = null, W = null, run = null, boots = 0, fails = 0;
  const ok = (c, row, label) => { if (!c) fails++; console.log((c ? '  ok    ' : '  FAIL  ') + row + ' ' + label); };
  // the mutants live in the page: installed after each boot, before the reads
  const mutate = () => {
    if (MUT === 'stale') run('window.FLYDIY_FLOOR_STALE = 1');
    // (the KNOWN line's two: the page's own explicit builds counted from the boot on)
    if (MUT === 'drift' || MUT === 'vanish') run('(() => { const UI = window.CAGE_UI, J = window.CAGE_JOIN; if (!UI || !J || UI.__sb) return; const b0 = UI.build; let n = 0; ' +
      'UI.build = function () { n++; ' + (MUT === 'vanish' ? 'if (n === 2) return;' : '') + ' return b0.apply(this, arguments); }; UI.__sb = 1; ' +
      (MUT === 'drift' ? 'const e0 = J.export, ulp = x => { const f = new Float64Array([x]), b = new BigInt64Array(f.buffer); b[0] += 1n; return f[0]; }; ' +
        'J.export = function () { const x = e0.apply(this, arguments); if (n < 2 || !x) return x; for (const k of Object.keys(x)) { const o = x[k]; ' +
        'if (k === "energy" || k === "tail" || !o || typeof o !== "object" || Array.isArray(o)) continue; const kk = Object.keys(o).find(q => typeof o[q] === "number" && Number.isFinite(o[q])); ' +
        'if (kk) { o[kk] = ulp(o[kk]); break; } } return x; };' : '') + ' })()');
    if (MUT === 'tail' || MUT === 'cycle') run('(() => { const J = window.CAGE_JOIN, up = ' + (MUT === 'tail' || boots % 2 ? 'true' : 'false') + '; if (!J || J.__sb) return; const e0 = J.export; ' +
      'const ulp = (x, u) => { const f = new Float64Array([x]), b = new BigInt64Array(f.buffer); b[0] += ((x > 0) === u ? 1n : -1n); return f[0]; }; ' +
      'J.export = function () { const x = e0.apply(this, arguments); if (x && x.tail && typeof x.tail.vHeight === "number") x.tail.vHeight = ulp(x.tail.vHeight, up); return x; }; J.__sb = 1; })()');
    // (the bounded row's two: only a page that switched the anchor itself - opened with it off, now on - drifts; a fresh
    // open with the anchor on, and the reopen of a save, export as they are)
    if (MUT === 'histbig' || MUT === 'other') run('(() => { const J = window.CAGE_JOIN, UI = window.CAGE_UI; if (!J || !UI || J.__sb) return; const e0 = J.export, a0 = +UI.P.s2Anchor || 0; ' +
      'const ulp = x => { const f = new Float64Array([x]), b = new BigInt64Array(f.buffer); b[0] += 1n; return f[0]; }; ' +
      'J.export = function () { const x = e0.apply(this, arguments); if (!x || a0 || !(+UI.P.s2Anchor)) return x; ' +
      (MUT === 'histbig' ? 'if (x.tail && typeof x.tail.vHeight === "number") x.tail.vHeight += 1e-11; ' :
        'for (const k of Object.keys(x)) { const o = x[k]; if (k === "tail" || !o || typeof o !== "object" || Array.isArray(o)) continue; ' +
        'const kk = Object.keys(o).find(q => typeof o[q] === "number" && Number.isFinite(o[q])); if (kk) { o[kk] = ulp(o[kk]); break; } } ') +
      'return x; }; J.__sb = 1; })()');
  };
  // (thread: the page gets the READOUTS' THREAD - _page_node's real Blob worker, its source matched - for THREAD's own
  // boot; every other boot has none and takes the page's own paths, as the game where no Worker can be made)
  const boot = async (wip, thread) => {
    if (P) { try { P.close(); } catch (e) {} }
    boots++;
    P = await openPage(Object.assign({ quiet: true, storage: { 'flydiy.wip': wip }, query: 'fleet=0' }, thread ? { workers: /garage \/ readouts|computeBal/ } : {}));
    W = P.win; run = c => vm.runInContext(c, P.ctx);
    await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
    await P.until(() => !!W.CAGE_UI, 60000);
    mutate();
    await P.until(() => false, WAIT);
  };
  const wait = ms => P.until(() => false, ms);
  const saved = () => JSON.parse(run('JSON.stringify(window.GARAGE_SPEC.get())'));
  const fp = () => { run(ROTOR); const x = run(FP); try { return JSON.stringify(JSON.parse(x).out); } catch (e) { return String(x); } };   // (ids: the materials' uuids, new every boot)
  const exportNow = () => run('JSON.stringify(window.CAGE_JOIN.export())');
  const FLOOR = () => JSON.parse(run('JSON.stringify((() => { let g = (window.CAGE_WING && window.CAGE_WING.group) || (window.CAGE_GEAR && window.CAGE_GEAR.group); ' +
    'while (g && g.parent && !g.parent.isScene && g.parent.parent && !g.parent.parent.isScene) g = g.parent; const sit = g && g.parent, G = window.CAGE_GEAR; ' +
    'return { sitY: sit ? sit.position.y : null, pitch: G ? G.pitch : null, gy: G ? G.gy : null }; })())'));
  const cdiff = (a, b, pre, out) => { const ks = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
    for (const k of ks) { const x = a ? a[k] : undefined, y = b ? b[k] : undefined;
      if (x && y && typeof x === 'object' && typeof y === 'object' && !Array.isArray(x)) cdiff(x, y, pre + k + '.', out);
      else if (JSON.stringify(x) !== JSON.stringify(y)) out.push(pre + k + ': ' + JSON.stringify(x) + ' -> ' + JSON.stringify(y)); } return out; };
  const fpDiff = (A, B) => { if (A === B) return ''; try { const a = JSON.parse(A), b = JSON.parse(B); if (a.length !== b.length) return a.length + ' / ' + b.length + ' objects';
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return 'object ' + i + ': ' + a[i].slice(0, 160) + ' || ' + b[i].slice(0, 160); } catch (e) {} return 'differs'; };
  const sameF = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  // the crew's meshes (WS-849): name (the nearest named ancestor, as the tank fit's crewPoints names them) and vertex count,
  // drawn (the crew layer on the scene) and in the ghost (CAGE_CREW.ghost, the tank fit's alone), sorted
  const CENSUS = () => JSON.parse(run('JSON.stringify((() => { const T = window.THREE, S = window.CAGE_SCENE; let crew = null; if (S) for (const ch of S.children) if ((ch.name || "") === "cageLayer:crew") crew = ch; ' +
    'const walk = (root, out) => { if (!root) return out; root.traverse(o => { if (!o.isMesh || o.isSkinnedMesh || !o.geometry) return; const pos = o.geometry.getAttribute("position"); if (!pos) return; ' +
    'let nm = (o.userData && o.userData.charPick) ? "pick" : ""; for (let q = o; q && !nm && q !== root; q = q.parent) if (q.name) nm = q.name; let job = false; for (let q = o; q && q !== root; q = q.parent) if (q.userData && q.userData.crewJob) job = true; ' +
    'out.push((nm || "-") + ":" + pos.count + (job ? ":job" : "")); }); return out; }; ' +
    'const C = window.CAGE_CREW; return { drawn: walk(crew, []).sort(), ghost: walk(C && C.ghost, []).sort() }; })())'));
  const bagDiff = (a, b) => { const m = new Map(); for (const x of a) m.set(x, (m.get(x) || 0) + 1); for (const x of b) m.set(x, (m.get(x) || 0) - 1);
    const lost = [], gained = []; for (const [k, v] of m) { for (let i = 0; i < v; i++) lost.push(k); for (let i = 0; i < -v; i++) gained.push(k); } return { lost: lost.sort(), gained: gained.sort() }; };
  const fpList = (A, B) => { if (A === B) return []; try { const a = JSON.parse(A), b = JSON.parse(B), out = []; if (a.length !== b.length) out.push(a.length + ' / ' + b.length + ' objects');
    for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) out.push(i + ': ' + a[i] + ' || ' + b[i]); return out; } catch (e) { return ['differs']; } };
  // BUILT's whole difference: empty when the build built itself again
  const builtDiff = (f1, f2, e1, e2, fl1, fl2, c1, c2) => {
    const d = {}, sc = fpList(f1, f2), ex = e1 === e2 ? [] : cdiff(JSON.parse(e1), JSON.parse(e2), '', []);
    if (sc.length) d.scene = sc; if (ex.length) d.export = ex; if (!sameF(fl1, fl2)) d.floor = [fl1, fl2];
    const cd = bagDiff(c1.drawn, c2.drawn), cg = bagDiff(c1.ghost, c2.ghost);
    if (cd.lost.length || cd.gained.length) d.crewDrawn = cd; if (cg.lost.length || cg.gained.length) d.crewGhost = cg;
    return d; };
  // the tail's history fields: the fin the join fits from the history it was opened with (the tail's (b), left alone by
  // A0 28 Dec) - the only fields ANCHOR's session-vs-fresh-open compare may differ in, by 1e-12 at most
  const TAIL_HIST = new Set(['tail.vSweep', 'tail.stabH', 'tail.vHeight', 'tail.vChord', 'tail.vX']), HIST_EPS = 1e-12;
  const ndiff = (a, b, pre, out) => { const ks = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
    for (const k of ks) { const x = a ? a[k] : undefined, y = b ? b[k] : undefined;
      if (x && y && typeof x === 'object' && typeof y === 'object' && !Array.isArray(x)) ndiff(x, y, pre + k + '.', out);
      else if (JSON.stringify(x) !== JSON.stringify(y)) out.push({ k: pre + k, x, y, txt: pre + k + ': ' + JSON.stringify(x) + ' -> ' + JSON.stringify(y) }); } return out; };
  const histOnly = d => d.filter(e => !(TAIL_HIST.has(e.k) && typeof e.x === 'number' && typeof e.y === 'number' && Math.abs(e.x - e.y) <= HIST_EPS));
  const ui = js => run('(() => { ' + js + ' })()');
  const anchorUi = () => ui('const el = document.getElementById("p_s2Anchor"); if (!el) return "NO p_s2Anchor"; if (el.type !== "checkbox") return "NOT A CHECKBOX " + el.type; ' +
    'el.checked = true; el.dispatchEvent(new Event("change", { bubbles: true })); return "the checkbox";');
  const dropUi = () => ui('const el = document.getElementById("p_s2Drop") || document.getElementById("p_s1Drop"); if (!el) return "NO drop row"; if (el.type !== "range") return "NOT A RANGE " + el.type; ' +
    'const v0 = +el.value, v = Math.min(+el.max, v0 + 0.05); el.dispatchEvent(new Event("pointerdown")); el.value = String(v); el.dispatchEvent(new Event("input", { bubbles: true })); ' +
    'el.dispatchEvent(new Event("change", { bubbles: true })); try { window.dispatchEvent(new Event("pointerup")); } catch (e) {} return el.id + " " + v0 + " -> " + el.value;');
  const first = (d, n = 6) => d.slice(0, n).join(' ; ') + (d.length > n ? ' (+' + (d.length - n) + ')' : '');
  const withSpec = (txt, sp) => { const c = JSON.parse(txt); c.spec = sp; return JSON.stringify(c); };
  try {
    if (!card) throw new Error('no card');
    console.log('== list:' + card.n + ' ' + card.name + ' (' + card.file + ')' + (MUT ? ' MUTANT ' + MUT : ''));
    const txt = fs.readFileSync(path.join(ROOT, card.file), 'utf8');
    // BUILT + the session's save
    if (ONLY !== 'STANCE' && ONLY !== 'FLOORW') {
    await boot(txt);
    const c0 = CENSUS();
    W.CAGE_UI.build(); await wait(WAIT); const f1 = fp(), e1 = exportNow(), fl1 = FLOOR(), c1 = CENSUS();
    W.CAGE_UI.build(); await wait(WAIT); const f2 = fp(), e2 = exportNow(), fl2 = FLOOR(), c2 = CENSUS();
    log('CREW drawn ' + c0.drawn.length + ' / ' + c1.drawn.length + ' / ' + c2.drawn.length + ', ghost ' + c0.ghost.length + ' / ' + c1.ghost.length + ' / ' + c2.ghost.length +
      ' (the boot / build 1 / build 2)' + ['drawn', 'ghost'].map(k => { const a = bagDiff(c0[k], c1[k]), b = bagDiff(c1[k], c2[k]);
        return (a.lost.length || a.gained.length ? ' | ' + k + ' boot->1 ' + JSON.stringify(a) : '') + (b.lost.length || b.gained.length ? ' | ' + k + ' 1->2 ' + JSON.stringify(b) : ''); }).join(''));
    const dB = builtDiff(f1, f2, e1, e2, fl1, fl2, c1, c2), K = KNOWN['list:' + card.n] && KNOWN['list:' + card.n].BUILT;
    if (Object.keys(dB).length) log('BUILT-DIFF list:' + card.n + ' ' + JSON.stringify(dB));
    if (K) {
      const kd = KNOWN['list:' + card.n], same = JSON.stringify(dB) === JSON.stringify(K);
      ok(same && Object.keys(dB).length > 0, 'BUILT', 'built twice: KNOWN ' + kd.ws + ' (' + kd.what + '), the difference exactly the recorded one' +
        (!Object.keys(dB).length ? ' | VANISHED: the page built itself again - the cure removes this card\'s line from tools/samebits_known.json' :
          same ? '' : ' | not the recorded difference (BUILT-DIFF above)'));
    } else {
      const crewOnly = !(f1 !== f2 || e1 !== e2 || !sameF(fl1, fl2)) && (dB.crewDrawn || dB.crewGhost);
      if (crewOnly) log('BUILT: the crew\'s census moved between the builds, the scene and the export did not (see CREW) - not a verdict');
      ok(f1 === f2 && e1 === e2 && sameF(fl1, fl2), 'BUILT', 'built twice: the scene, the export, the floor' + (f1 !== f2 ? ' | scene ' + fpDiff(f1, f2) : '') +
        (e1 !== e2 ? ' | export ' + first(cdiff(JSON.parse(e1), JSON.parse(e2), '', [])) : '') + (!sameF(fl1, fl2) ? ' | floor ' + JSON.stringify(fl1) + ' / ' + JSON.stringify(fl2) : ''));
    }
    const s0 = saved();
    // SAVED
    await boot(withSpec(txt, s0));
    const s1 = saved(), fR = fp(), flR = FLOOR(), dS = cdiff(s0, s1, '', []);
    ok(!dS.length, 'SAVED', 's1 = s0 (its save opened again saves itself)' + (dS.length ? ' | ' + first(dS) : ''));
    ok(fR === f2 && sameF(flR, fl2), 'SAVED', 'opened again: the scene and the floor the session\'s' + (fR !== f2 ? ' | scene ' + fpDiff(f2, fR) : '') + (!sameF(flR, fl2) ? ' | floor ' + JSON.stringify(fl2) + ' / ' + JSON.stringify(flR) : ''));
    }
    if (ONLY === 'SAVED') throw 0;
    // FLOORWORKER (the selftest's FLOORW: this row alone, on a fresh open)
    if (ONLY !== 'STANCE') {
      if (ONLY === 'FLOORW') await boot(txt);
      const sp = saved();
      const yP = JSON.parse(run('JSON.stringify((() => { try { return genGarageFloorOf(JSON.parse(JSON.stringify(window.GARAGE_SPEC.get())), null); } catch (e) { return String(e); } })())'));
      const fpP = run('(window.CAGE_ENERGY && window.CAGE_ENERGY.floorFp) ? window.CAGE_ENERGY.floorFp() : "no floorFp"');
      const fpSrc = run('(window.CAGE_ENERGY && window.CAGE_ENERGY.floorFp) ? String(window.CAGE_ENERGY.floorFp) : ""');
      let yW = null, fpW = null;
      try {
        let core = fs.readFileSync(path.join(__dirname, 'flight_core.js'), 'utf8');
        if (MUT === 'stalecore') { const i = core.indexOf('function genGarageFloor('), j = core.indexOf('const skin = 0.06;', i);
          if (i >= 0 && j > i) core = core.slice(0, j) + 'const skin = 0.0600001;' + core.slice(j + 'const skin = 0.06;'.length); }
        const C = vm.createContext({ console: { log() {}, warn() {}, error() {}, info() {} }, setTimeout, clearTimeout });
        C.self = C;
        vm.runInContext(core, C, { filename: 'flight_core.js (the readouts thread)' });
        yW = vm.runInContext('genGarageFloorOf(' + JSON.stringify(sp) + ', null)', C);
        fpW = fpSrc ? vm.runInContext('(' + fpSrc + ')()', C) : 'no floorFp';
      } catch (e) { yW = 'THREW ' + String(e && e.message || e).slice(0, 200); }
      ok(typeof yP === 'number' && yW === yP && fpW === fpP, 'FLOORWORKER', 'the thread\'s floor (the built core, as the worker runs it) the page\'s to the bit: ' + yP +
        (yW === yP ? '' : ' / ' + yW) + ' | fingerprint ' + fpP + (fpW === fpP ? '' : ' / ' + fpW) + ' | the page stands on ' + run('window.FLYDIY_FLOOR ? window.FLYDIY_FLOOR.groundY() : null'));
      if (ONLY === 'FLOORW') throw 0;
    }
    if (ONLY === 'STANCE') await boot(txt);
    const noseCowl = !!(W.CAGE_GEAR && W.CAGE_GEAR.noseCowl);
    // ANCHOR
    if (noseCowl) {
      await boot(txt); const how = anchorUi(); await wait(WAIT);
      const flU = FLOOR(), sU = saved();
      const cF = JSON.parse(txt); cF.spec.cage = Object.assign({}, cF.spec.cage, { s2Anchor: 1 });
      await boot(JSON.stringify(cF)); const flF = FLOOR(), dUF = ndiff(sU, saved(), '', []), bad = histOnly(dUF);
      ok(sameF(flU, flF), 'ANCHOR', 'on the cowl by ' + how + ': the floor a fresh open\'s ' + JSON.stringify(flU) + (sameF(flU, flF) ? '' : ' / ' + JSON.stringify(flF)));
      ok(!bad.length, 'ANCHOR', 'the save a fresh open\'s but the tail\'s history fields (<= ' + HIST_EPS + '): ' + (dUF.length - bad.length) + ' of those'
        + (bad.length ? ' | ' + bad.length + ' other: ' + bad.slice(0, 3).map(e => e.txt.slice(0, 200)).join(' ; ') : ''));
      await boot(withSpec(txt, sU)); const flR = FLOOR(), dR = cdiff(sU, saved(), '', []);
      ok(sameF(flU, flR), 'ANCHOR', 'the session\'s save opened again stands on the session\'s floor' + (sameF(flU, flR) ? '' : ' | ' + JSON.stringify(flU) + ' / ' + JSON.stringify(flR)));
      ok(!dR.length, 'ANCHOR', 'the session\'s save opened again gives itself back' + (dR.length ? ' | ' + first(dR) : ''));
    } else log('ANCHOR: no nose leg the anchor row applies to');
    // GEAR
    if (STANCE_ALL || noseCowl) {
      await boot(txt); const how = dropUi(); await wait(WAIT);
      if (/^NO |^NOT /.test(how)) log('GEAR: ' + how);
      else {
        const flG = FLOOR(), sG = saved();
        await boot(withSpec(txt, sG)); const flG2 = FLOOR(), dG = cdiff(sG, saved(), '', []);
        ok(sameF(flG, flG2), 'GEAR', how + ': the floor its save stands on when opened ' + JSON.stringify(flG) + (sameF(flG, flG2) ? '' : ' / ' + JSON.stringify(flG2)));
        ok(!dG.length, 'GEAR', 'that save opened again gives itself back' + (dG.length ? ' | ' + first(dG) : ''));
        // THREAD
        await boot(txt, true); const howT = dropUi(); await wait(WAIT);
        const st = JSON.parse(run('JSON.stringify(window.FLYDIY_FLOOR_STAT || null)')), flT = FLOOR(), sT = saved();
        ok(!!st && st.how === 'thread' && !st.coreMismatch && !st.fallback && !st.late, 'THREAD', howT + ' with the readouts\' thread: the floor answered there ' + JSON.stringify(st));
        ok(sameF(flT, flG), 'THREAD', 'the floor the page-only release found ' + JSON.stringify(flT) + (sameF(flT, flG) ? '' : ' / ' + JSON.stringify(flG)));
        const dT = cdiff(sG, sT, '', []);
        ok(!dT.length, 'THREAD', 'the save the page-only release saved' + (dT.length ? ' | ' + first(dT) : ''));
      }
    }
  } catch (e) { if (e !== 0) { fails++; console.log('  FAIL  THREW ' + String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')); } }
  try { if (P) P.close(); } catch (e) {}
  console.log('GATE ' + GATE + ': ' + (fails ? 'FAIL' : 'PASS'));
  process.exit(fails ? 1 : 0);
})();
