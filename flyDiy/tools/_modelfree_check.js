#!/usr/bin/env node
// _modelfree_check.js - GATE MODELFREE (WS-761, A0 28 Dec): NO WHOLE OLD AEROPLANE STAYS ALIVE AFTER LEAVING THE GARAGE.
//
// Why: memory a game does not give back is what comes back unseen (A0). DISCFREE (WS-761) found PROP_DISC's LIVE holding up to
// 16 old aeroplanes whole (634 MB on the 1060), and the user's own complaint stands: a long session with many planes gets slow
// (~330 MB more per reopened plane on the 1060's route after DISCFREE). This gate counts WHOLE planes, not bytes: a plane is held
// when anything holds any part of it (a blade, a disc, a mesh), since every part reaches its root by .parent.
//
// How: app.js's model swap (setAircraft, after buildModel) notes each model it puts up by a WeakRef, ONLY when the page was given
// window.FLYDIY_MODEL_WEAK = [] before it ran (play: no array, no cost). The page (dev.html, sandbox, headless Chrome, software GL
// - a CPU run, no GPU bench, NEVER on the box in a measured turn) walks the player's own doors, the same as memroute:
//   open A (the garage's list) -> Fly (#bGo) -> the shed (#bHangar2) -> open B -> Fly -> the shed [count 2] -> open C -> Fly -> the shed [count 3]
// and after the 2nd and 3rd return: Chrome's own GC twice (HeapProfiler.collectGarbage), then each noted GENERATED model ('gen':
// rebuilt per spec, never cached) is asked whether it is still alive. Models of other keys sit in app.js's modelCache by design
// ("decodes once and is kept forever"): printed, not judged.
//   1  the hook noted the route's models (>= 3 generated ones): a gate that sees nothing cannot pass
//   2  every door of the route ran (each open loaded and settled, each trip done)
//   3  after the 2nd return: 0 old generated planes alive (the one on the stand is the only one)
//   4  after the 3rd return: the same
// On red it names each held plane: its build number, its key, and the route step that built it.
//
// --selftest: the same route on three mutants of app.js (served by the debug port's Fetch, the file on disk untouched), each
// must be RED, none INERT (its text unchanged, or app.js never fetched through the intercept):
//   a  DISCFREE's swap call gone (PROP_DISC.drop): the discs hold the old models again      -> more old planes alive than the real run
//   b  a planted holder in the swap (window.__MODELFREE_KEEP.push(model))                   -> more old planes alive than the real run
//   c  the hook gone                                                                           -> check 1 red ("no models noted")
// (a, b judge against the REAL run's count, not against 0: while master is red, "red" alone would prove nothing.)
//
// A0 28 Dec: if master is red on its first run, each holder it names becomes a story of its own; the gate lands strict once they are
// cured (REDS keeps it on its own list until then, not a new red of a release). No count is pinned.
//
//   node tools/_modelfree_check.js [--selftest] [--cap=<s per route, 1800>] [--rows=<n,n,n>]   -> "GATE MODELFREE: PASS|FAIL|SKIP"
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const { spawn, execSync } = require('child_process');
const T = __dirname, FLY = path.join(T, '..'), REPO = path.join(FLY, '..'), APP = path.join(FLY, 'src', 'viewer', 'app.js');
const argv = process.argv.slice(2), opt = (k, d) => { const a = argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const SELFTEST = argv.includes('--selftest'), CAP = +opt('cap', 1800) * 1000, ROWS = opt('rows', '') ? opt('rows').split(',').map(Number) : null;
const CHROME = [process.env.CHROME, 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']
  .find(p => p && fs.existsSync(p));
if (!CHROME) { console.log('GATE MODELFREE: SKIP (no Chrome / Chromium on this machine)'); process.exit(0); }
if (typeof WebSocket === 'undefined') { console.log('GATE MODELFREE: SKIP (no WebSocket in this node - 22+ has it)'); process.exit(0); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const getJSON = url => new Promise((res, rej) => { http.get(url, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => { try { res(JSON.parse(b)); } catch (e) { rej(e); } }); }).on('error', rej); });
let fails = 0, checks = 0;
const ok = (c, m, why) => { checks++; if (!c) fails++; console.log((c ? '  ok     ' : '  FAIL   ') + m + (why ? '\n           ' + why : '')); return c; };
const t00 = Date.now(), log = s => console.log('  [+' + Math.round((Date.now() - t00) / 1000) + 's] ' + s);
// Chrome goes by its whole process tree (its renderer and GPU children with it), never by name
const killTree = p => { if (!p || p.exitCode != null) return;
  try { if (process.platform === 'win32') execSync('taskkill /PID ' + p.pid + ' /T /F', { stdio: 'ignore' }); else process.kill(-p.pid, 'SIGKILL'); }
  catch (e) { try { p.kill('SIGKILL'); } catch (e2) {} } };

// ---- the mutants (the served app.js only) ------------------------------------------------------------------------------------
const MUTANTS = [
  ['a', "DISCFREE's swap call gone (PROP_DISC.drop)", s => s.replace(/^      if \(typeof PROP_DISC !== 'undefined' && PROP_DISC\.drop[^\n]*\n/m, ''), 'more'],
  ['b', 'a planted holder in the swap (window.__MODELFREE_KEEP)', s => s.replace(/^      craft\.remove\(model\.grp\);\n/m,
    '      (window.__MODELFREE_KEEP || (window.__MODELFREE_KEEP = [])).push(model);\n      craft.remove(model.grp);\n'), 'more'],
  ['c', 'the hook gone', s => s.replace("if (typeof window !== 'undefined' && window.FLYDIY_MODEL_WEAK && model", 'if (false && model'), 'nohook'],
];

// ---- the page half: the player's doors, and the count -------------------------------------------------------------------------
const PAGE = `(() => {
  const W = window, sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms, step) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { let v = false; try { v = fn(); } catch (e) {} if (v) return true; await sleep(step || 250); } return false; };
  const lastTrip = () => { const T = W.FLYDIY_TRIPS; return T && T.length ? T[T.length - 1] : null; };
  const trip = async (kind, press, ms) => { const before = lastTrip(), t0 = Date.now(); press();
    const got = await until(() => { const t = lastTrip(); return t && t !== before && t.kind === kind && t.done && W.BOOT && W.BOOT.state === 'gone'; }, ms, 300);
    return { ok: got, ms: Date.now() - t0 }; };
  // a load seen: garage.js loadSpec ends with EDIT_HISTORY.loaded() - observed, the call itself untouched
  let loads = 0;
  if (W.EDIT_HISTORY && !W.EDIT_HISTORY.__mf) { const f0 = W.EDIT_HISTORY.loaded; W.EDIT_HISTORY.loaded = function () { loads++; return f0.apply(this, arguments); }; W.EDIT_HISTORY.__mf = 1; }
  const sig = () => { try { return JSON.stringify(W.GARAGE_SPEC.get()).length + ':' + (W.CAGE_JOIN ? W.CAGE_JOIN.errors().length : '-'); } catch (e) { return '?'; } };
  let rowsP = null; const list = () => rowsP || (rowsP = W.GARAGE_SPEC.planeLists());
  const steps = [];   // [label, noted-so-far] at the start of each door: which step built a held model
  const mark = label => steps.push([label, (W.FLYDIY_MODEL_WEAK || []).length]);
  W.__MF = {
    rows: async () => (await list()).map(p => ({ n: p.n, name: p.name })),
    open: async (n, ms) => { const p = (await list()).find(r => r.n === n); if (!p) return { ok: false, err: 'no row ' + n };
      mark('open ' + n + ' ' + p.name); const t0 = Date.now(), l0 = loads; W.GARAGE_SPEC.openListed(p);
      if (!await until(() => loads > l0, ms, 300)) return { ok: false, err: 'never loaded', ms: Date.now() - t0 };
      let last = null, same = 0;
      for (let i = 0; i < 80 && same < 2; i++) { await sleep(1500);
        if ((W.CAGE_CREW_PENDING && W.CAGE_CREW_PENDING()) || (W.TANK_NOSE_PENDING && W.TANK_NOSE_PENDING())) { same = 0; last = null; continue; }
        const s = sig(); if (s === last) same++; else { last = s; same = 0; } }
      return { ok: same >= 2, err: same >= 2 ? '' : 'never settled', ms: Date.now() - t0, name: p.name }; },
    out: async ms => { const b = document.getElementById('bGo'); if (!b) return { ok: false, err: 'no #bGo' }; mark('fly');
      const r = await trip('rollout', () => b.click(), ms); await sleep(8000); return r; },
    back: async ms => { const b = document.getElementById('bHangar2'); if (!b) return { ok: false, err: 'no #bHangar2' }; mark('shed');
      const r = await trip('rollin', () => b.click(), ms); await sleep(4000); return r; },
    count: () => { const L = W.FLYDIY_MODEL_WEAK; if (!L || !L.push) return { noArray: true };
      const M = W.FLIGHT_PROBE && W.FLIGHT_PROBE.model && W.FLIGHT_PROBE.model(), cur = M && M.grp;
      const stepOf = n => { let s = 'boot'; for (const [l, k] of steps) if (n >= k) s = l; return s; };
      let gen = 0, genAlive = 0, cached = 0, cachedAlive = 0; const old = [];
      for (const r of L) { const g = r.ref && r.ref.deref ? r.ref.deref() : null;
        if (r.gen) { gen++; if (g) { genAlive++; if (g !== cur) old.push('#' + r.n + ' ' + r.key + ' (built at: ' + stepOf(r.n) + ')'); } }
        else { cached++; if (g) cachedAlive++; } }
      return { noted: L.length, gen, genAlive, old, cached, cachedAlive, onStand: !!cur, standNoted: L.some(r => r.ref && r.ref.deref && r.ref.deref() === cur) }; },
  };
  return 'page half ready';
})()`;

// ---- one route in one fresh Chrome: the real app.js, or a mutant served in its place -----------------------------------------
async function route(tag, appText, upTo) {
  const R = { tag, counts: {}, doors: [], intercepts: 0, err: '' };
  let fallback = '';
  try { fallback = path.dirname(execSync('git rev-parse --path-format=absolute --git-common-dir', { cwd: FLY }).toString().trim()); } catch (e) {}
  const srvPort = 8300 + ((process.pid + tag.charCodeAt(tag.length - 1) * 7) % 250), dbg = 9300 + ((process.pid + tag.charCodeAt(tag.length - 1) * 7) % 250);
  const srv = spawn(process.execPath, [path.join(T, '_serve.js'), String(srvPort), REPO].concat(fallback && fallback !== REPO ? ['--fallback', fallback] : []), { stdio: 'ignore' });
  const udd = fs.mkdtempSync(path.join(os.tmpdir(), 'cdp_modelfree_'));
  const ch = spawn(CHROME, ['--headless=new', '--disable-gpu', '--enable-unsafe-swiftshader', '--no-first-run', '--no-default-browser-check',
    '--mute-audio', '--window-size=1280,800', '--remote-debugging-port=' + dbg, '--user-data-dir=' + udd]
    .concat(process.getuid && process.getuid() === 0 ? ['--no-sandbox'] : []).concat(['about:blank']), { stdio: 'ignore', detached: process.platform !== 'win32' });
  const tEnd = Date.now() + CAP, left = () => Math.max(1000, tEnd - Date.now());
  let ws = null;
  try {
    for (let i = 0; i < 40; i++) { try { await new Promise((res, rej) => http.get('http://127.0.0.1:' + srvPort + '/flyDiy/dev.html', r => { r.resume(); r.statusCode === 200 ? res() : rej(); }).on('error', rej)); break; } catch (e) { await sleep(500); } }
    let tgt = null; for (let i = 0; i < 60 && !tgt; i++) { await sleep(250); try { tgt = (await getJSON('http://127.0.0.1:' + dbg + '/json')).find(t => t.type === 'page'); } catch (e) {} }
    if (!tgt) throw new Error('no page target from Chrome');
    ws = new WebSocket(tgt.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('CDP socket')); });
    let id = 0; const waits = new Map(), on = {};
    const cmd = (method, params) => new Promise(r => { const i = ++id; waits.set(i, r); ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && waits.has(m.id)) { waits.get(m.id)(m); waits.delete(m.id); } else if (m.method && on[m.method]) on[m.method](m.params); };
    const ev = async expr => { const r = await cmd('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
      if (!r.result || r.result.exceptionDetails) throw new Error('page: ' + String(JSON.stringify(r.result && r.result.exceptionDetails && (r.result.exceptionDetails.exception || r.result.exceptionDetails.text))).slice(0, 300));
      return r.result.result.value; };
    await cmd('Page.enable'); await cmd('Runtime.enable'); await cmd('HeapProfiler.enable');
    await cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'window.FLYDIY_MODEL_WEAK = [];' });
    if (appText != null) {   // the mutant: app.js served from the debug port, the file on disk untouched
      on['Fetch.requestPaused'] = p => { R.intercepts++; cmd('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 200,
        responseHeaders: [{ name: 'Content-Type', value: 'application/javascript; charset=utf-8' }, { name: 'Cache-Control', value: 'no-store' }],
        body: Buffer.from(appText, 'utf8').toString('base64') }); };
      await cmd('Fetch.enable', { patterns: [{ urlPattern: '*/src/viewer/app.js*', requestStage: 'Request' }] });
    }
    await cmd('Page.navigate', { url: 'http://127.0.0.1:' + srvPort + '/flyDiy/dev.html?mode=sandbox&audio=0' });
    const tB = Date.now(); let up = false;
    while (!up && Date.now() < tEnd) { await sleep(1000);
      try { await ev('(() => { const b = document.querySelector("#welcome .wplay"); if (b && !b.disabled && b.offsetParent !== null) { b.click(); return 1; } return 0; })()');   // a first visit\'s Welcome card (the graphics pick): its play button, as a player would
        up = await ev('!!(window.BOOT && BOOT.state === "gone" && window.GARAGE_SPEC && window.FLIGHT_PROBE && document.getElementById("bGo"))'); } catch (e) {} }
    if (!up) throw new Error('the garage never showed (' + Math.round((Date.now() - tB) / 1000) + ' s)');
    log(tag + ': the garage after ' + Math.round((Date.now() - tB) / 1000) + ' s');
    await sleep(10000);
    await ev(PAGE);
    const rows = await ev('__MF.rows()');
    let pick = ROWS;
    if (!pick) { const by = re => (rows.find(r => re.test(r.name || '')) || {}).n;   // the Cub, the 172, the Petrel - else the list's first three
      pick = [by(/cub/i), by(/172/), by(/petrel/i)]; if (pick.some(n => n == null)) pick = rows.slice(0, 3).map(r => r.n); }
    R.rows = pick.map(n => n + ' ' + ((rows.find(r => r.n === n) || {}).name || '?'));
    log(tag + ': route ' + R.rows.join(', '));
    const gc = async () => { await cmd('HeapProfiler.collectGarbage'); await sleep(1000); await cmd('HeapProfiler.collectGarbage'); await sleep(500); };
    const door = async (label, js) => { const r = await ev(js); R.doors.push([label, r]); log(tag + ': ' + label + ' ' + (r.ok ? 'ok' : 'NOT DONE ' + (r.err || '')) + ' (' + Math.round((r.ms || 0) / 1000) + ' s)'); return r.ok; };
    for (let k = 0; k < upTo; k++) {
      const n = pick[k];
      if (!await door('open ' + R.rows[k], '__MF.open(' + n + ', ' + Math.min(180000, left()) + ')')) break;
      if (!await door('fly', '__MF.out(' + Math.min(600000, left()) + ')')) break;
      if (!await door('shed', '__MF.back(' + Math.min(600000, left()) + ')')) break;
      if (k >= 1) { await gc(); R.counts[k + 1] = await ev('__MF.count()'); const c = R.counts[k + 1];
        log(tag + ': return ' + (k + 1) + ': ' + (c.noArray ? 'NO ARRAY' : c.noted + ' noted, ' + c.gen + ' generated (' + c.genAlive + ' alive, ' + c.old.length + ' old), ' + c.cached + ' cached (' + c.cachedAlive + ' alive)')); }
    }
  } catch (e) { R.err = String(e.message || e).slice(0, 300); log(tag + ': ERROR ' + R.err); }
  finally { try { ws && ws.close(); } catch (e) {} killTree(ch); killTree(srv); await sleep(1500); try { fs.rmSync(udd, { recursive: true, force: true }); } catch (e) {} }
  return R;
}

(async () => {
  console.log('THE ROUTE (the real app.js): open A, Fly, the shed; open B, Fly, the shed [count]; open C, Fly, the shed [count]');
  const real = await route('real', null, 3);
  const doorsOk = !real.err && real.doors.length === 9 && real.doors.every(([, r]) => r.ok);
  const c2 = real.counts[2], c3 = real.counts[3], seen = c3 || c2;
  ok(!!(seen && !seen.noArray && seen.gen >= 3), '1 the hook noted the route\'s models (>= 3 generated)',
    seen ? (seen.noArray ? 'no FLYDIY_MODEL_WEAK array in the page' : seen.noted + ' noted, ' + seen.gen + ' generated') : 'no count taken' + (real.err ? ': ' + real.err : ''));
  ok(doorsOk, '2 every door of the route ran (3 opens loaded and settled, 6 trips done)',
    doorsOk ? '' : (real.err || real.doors.filter(([, r]) => !r.ok).map(([l, r]) => l + ': ' + (r.err || 'not done')).join('; ') || real.doors.length + ' of 9 doors'));
  for (const [k, c] of [[2, c2], [3, c3]]) ok(!!(c && !c.noArray && c.old.length === 0 && c.onStand),
    (k + 1) + ' after the ' + (k === 2 ? '2nd' : '3rd') + ' return: 0 old generated planes alive (only the one on the stand)',
    !c ? 'no count' : c.noArray ? 'no array' : (c.old.length ? c.old.length + ' held: ' + c.old.join(' | ') : '') + (c.onStand ? '' : ' (no plane on the stand?)') +
      ' [' + c.genAlive + ' of ' + c.gen + ' generated alive; cached keys ' + c.cachedAlive + ' of ' + c.cached + ' alive, by design]');
  if (SELFTEST) {
    console.log('SELFTEST: three mutants of app.js, each RED, none INERT (the route up to the 2nd return)');
    const src = fs.readFileSync(APP, 'utf8'), base = c2 && !c2.noArray ? c2.old.length : null;
    for (const [k, name, fn, want] of MUTANTS) {
      const m = fn(src);
      if (m === src) { ok(false, 'selftest ' + k + ': ' + name + ' is red', 'INERT: the mutant changed nothing in app.js'); continue; }
      const r = await route('mutant ' + k, m, 2), c = r.counts[2];
      if (!r.intercepts) { ok(false, 'selftest ' + k + ': ' + name + ' is red', 'INERT: app.js was never fetched through the intercept'); continue; }
      if (want === 'nohook') ok(!!(c && (c.noArray || c.noted === 0)), 'selftest ' + k + ': ' + name + ' is red (check 1: no models noted)',
        c ? (c.noArray ? 'no array' : c.noted + ' noted') : 'no count: ' + (r.err || 'the route stopped early'));
      else ok(!!(c && !c.noArray && base != null && c.old.length > base), 'selftest ' + k + ': ' + name + ' is red (more old planes alive than the real run: ' + (base == null ? '?' : base) + ')',
        c ? (c.noArray ? 'no array' : c.old.length + ' old alive' + (c.old.length ? ': ' + c.old.join(' | ') : '')) : 'no count: ' + (r.err || 'the route stopped early'));
    }
  }
  console.log(checks + ' checks, ' + fails + ' failed (' + Math.round((Date.now() - t00) / 1000) + ' s)');
  console.log('GATE MODELFREE: ' + (fails ? 'FAIL' : 'PASS'));
  process.exit(fails ? 1 : 0);
})();
