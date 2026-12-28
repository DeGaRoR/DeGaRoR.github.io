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
// modelfree-2 (A0 28 Dec, WS-813/814): a float or hull build's Fly opens the launch card (#edLaunch, "On the water" / "From the
// trailer"): the gate presses its highlighted choice, as a player does. --detail: for each held plane, WHAT holds it (the shortest
// strong path from the GC root in a heap snapshot, streamed to a file: no 512-MB string) and what it KEEPS (its own geometry and
// textures, those not shared with the plane on the stand: bytes in the page, and still uploaded = in video memory while three's
// dispose listener is on them), plus the JS heap after each return. --route=<re,re,re>: the route by plane names (e.g. 172,dc-?3,cub).
//   node tools/_modelfree_check.js [--selftest] [--detail] [--cap=<s per route, 1800>] [--rows=<n,n,n>] [--route=<re,re,re>]   -> "GATE MODELFREE: PASS|FAIL|SKIP"
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const { spawn, execSync } = require('child_process');
const T = __dirname, FLY = path.join(T, '..'), REPO = path.join(FLY, '..'), APP = path.join(FLY, 'src', 'viewer', 'app.js');
const argv = process.argv.slice(2), opt = (k, d) => { const a = argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const DETAIL = argv.includes('--detail'), ROUTE = opt('route', '') ? opt('route').split(',').map(x => new RegExp(x, 'i')) : null;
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
      // a float or hull build asks where to start (#edLaunch): its highlighted choice, pressed as a player does, once it shows
      let asked = '';
      const press = () => { b.click(); (async () => { for (let i = 0; i < 20 && !asked; i++) { await sleep(500); const L = document.getElementById('edLaunch');
        if (L && !L.hidden && L.offsetParent !== null) { const c = L.querySelector('button[data-k].pri') || L.querySelector('button[data-k]'); if (c) { asked = c.dataset.k; c.click(); } } } })(); };
      const r = await trip('rollout', press, ms); await sleep(8000); if (asked) r.launch = asked; return r; },
    back: async ms => { const b = document.getElementById('bHangar2'); if (!b) return { ok: false, err: 'no #bHangar2' }; mark('shed');
      const r = await trip('rollin', () => b.click(), ms); await sleep(4000); return r; },
    heldObjs: () => { const L = W.FLYDIY_MODEL_WEAK || [], M = W.FLIGHT_PROBE && W.FLIGHT_PROBE.model && W.FLIGHT_PROBE.model(), cur = M && M.grp;
      return L.filter(r => r.gen).map(r => r.ref.deref()).filter(g => g && g !== cur); },
    sizes: () => { const L = W.FLYDIY_MODEL_WEAK || [], M = W.FLIGHT_PROBE && W.FLIGHT_PROBE.model && W.FLIGHT_PROBE.model(), cur = M && M.grp;
      const own = new Set(); if (cur) cur.traverse(o => { if (o.geometry) own.add(o.geometry); const ms = o.material ? [].concat(o.material) : [];
        for (const m of ms) for (const k in m) { const t = m[k]; if (t && t.isTexture) own.add(t); } });
      const up = x => !!(x && x._listeners && x._listeners.dispose && x._listeners.dispose.length);   // three's WebGLGeometries / WebGLTextures listen until dispose
      const geoB = g => { let b = 0; for (const k in g.attributes) { const a = g.attributes[k]; b += (a.array && a.array.byteLength) || (a.data && a.data.array && a.data.array.byteLength) || 0; }
        if (g.morphAttributes) for (const k in g.morphAttributes) for (const a of g.morphAttributes[k]) b += (a.array && a.array.byteLength) || 0;
        if (g.index && g.index.array) b += g.index.array.byteLength; return b; };
      const texB = t => { const im = t.image || (t.source && t.source.data); const w = (im && (im.width || im.videoWidth)) || 0, h = (im && (im.height || im.videoHeight)) || 0;
        return Math.round(w * h * 4 * (t.generateMipmaps !== false && !t.isDataTexture ? 4 / 3 : 1)); };
      const out = [];
      for (const r of L) { if (!r.gen) continue; const g = r.ref.deref(); if (!g || g === cur) continue;
        const seenG = new Set(), seenT = new Set(); let meshes = 0, gB = 0, gUp = 0, tB = 0, tUp = 0, shared = 0;
        g.traverse(o => { if (o.isMesh || o.isLine || o.isPoints) meshes++;
          if (o.geometry && !seenG.has(o.geometry)) { seenG.add(o.geometry); if (own.has(o.geometry)) shared++; else { const b = geoB(o.geometry); gB += b; if (up(o.geometry)) gUp += b; } }
          const ms = o.material ? [].concat(o.material) : [];
          for (const m of ms) for (const k in m) { const t = m[k]; if (t && t.isTexture && !seenT.has(t)) { seenT.add(t); if (own.has(t)) shared++; else { const b = texB(t); tB += b; if (up(t)) tUp += b; } } } });
        out.push({ n: r.n, key: r.key, meshes, geometries: seenG.size, textures: seenT.size, shared, geoMB: +(gB / 1048576).toFixed(1), geoGpuMB: +(gUp / 1048576).toFixed(1),
          texMB: +(tB / 1048576).toFixed(1), texGpuMB: +(tUp / 1048576).toFixed(1) }); }
      const info = (W.FLIGHT_PROBE && W.FLIGHT_PROBE.renderer && W.FLIGHT_PROBE.renderer()) || W.renderer || null;
      return { held: out, gl: info && info.info ? { geometries: info.info.memory.geometries, textures: info.info.memory.textures, programs: (info.info.programs || []).length } : null }; },
    // A0 28 Dec (cheaper than a snapshot): is the held group still HUNG somewhere (its .parent chain), and which window global
    // reaches any object of it (own properties, Map / Set entries, arrays; no getters, no DOM, no typed arrays; closures are not
    // seen - the snapshot covers those). Up to 6 paths, 3 M objects, 60 s
    reach: () => { const held = __MF.heldObjs(); if (!held.length) return { held: 0 };
      const T = new Map(); held.forEach((g, i) => g.traverse(o => { if (!T.has(o)) T.set(o, i); }));
      const chains = held.map(g => { const c = []; for (let q = g.parent, k = 0; q && k < 12; q = q.parent, k++) c.push((q.name || q.type || '?') + (q.isScene ? ' (a Scene)' : ''));
        return c.length ? c.join(' < ') : 'no parent'; });
      const seen = new Set(), from = new Map(), q = [], paths = [], t0 = Date.now(), SKIP = new Set(['__MF', 'FLYDIY_MODEL_WEAK', 'window', 'self', 'top', 'parent', 'frames', 'globalThis', 'document']);
      const isNode = v => typeof Node !== 'undefined' && v instanceof Node;
      for (const k of Object.getOwnPropertyNames(window)) { if (SKIP.has(k)) continue; let v; try { const d = Object.getOwnPropertyDescriptor(window, k); v = d && d.value; } catch (e) { continue; }
        if (v && (typeof v === 'object' || typeof v === 'function') && !seen.has(v) && !isNode(v)) { seen.add(v); from.set(v, [null, k]); q.push(v); } }
      const label = v => { const p = []; for (let x = v, k = 0; x && k < 40; k++) { const f = from.get(x); if (!f) break; p.unshift(f[1]); x = f[0]; } return p.join(''); };
      const visit = (par, edge, v) => { if (!v || (typeof v !== 'object' && typeof v !== 'function') || seen.has(v) || isNode(v) || ArrayBuffer.isView(v) || v instanceof ArrayBuffer) return;
        seen.add(v); from.set(v, [par, edge]);
        if (T.has(v)) { if (paths.length < 6) paths.push('plane ' + T.get(v) + ' (' + (v.name || v.type || '?') + '): ' + label(v)); return; }
        q.push(v); };
      for (let h = 0; h < q.length && paths.length < 6 && seen.size < 3e6 && Date.now() - t0 < 60000; h++) { const o = q[h];
        if (T.has(o)) continue;
        try {
          if (o instanceof Map) { let i = 0; for (const [k, v] of o) { visit(o, '.get(' + (typeof k === 'string' ? k.slice(0, 24) : '#' + i) + ')', v); visit(o, '.key#' + i, k); i++; } continue; }
          if (o instanceof Set) { let i = 0; for (const v of o) visit(o, '.set#' + i++, v); continue; }
          if (Array.isArray(o)) { for (let i = 0; i < o.length; i++) visit(o, '[' + i + ']', o[i]); continue; }
          for (const k of Object.getOwnPropertyNames(o)) { if (k === 'parent' && o.isObject3D) continue;   // upward is not a holder
            let d; try { d = Object.getOwnPropertyDescriptor(o, k); } catch (e) { continue; } if (d && 'value' in d) visit(o, (/^[A-Za-z_$][\w$]*$/.test(k) ? '.' + k : '[' + JSON.stringify(k).slice(0, 30) + ']'), d.value); }
        } catch (e) {} }
      return { held: held.length, chains, paths, seen: seen.size, ms: Date.now() - t0 }; },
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

// ---- --detail: what each held plane keeps, and what holds it ------------------------------------------------------------------
// The held planes' heap ids come from the inspector (getHeapObjectId: stable across snapshots), the inspector's own handles are
// released, then ONE snapshot is streamed to a file and parsed number by number (nodes, edges), a BFS from the root over the strong
// edges (weak edges skipped) gives each held plane's shortest path; only the strings on those paths are kept.
async function detail(cmd, ev, on, tag, c) {
  const sz = await ev('__MF.sizes()');
  for (const h of sz.held) log(tag + ': HELD #' + h.n + ' ' + h.key + ': ' + h.meshes + ' meshes, ' + h.geometries + ' geometries, ' + h.textures + ' textures (' + h.shared + ' shared with the stand)' +
    ' | geometry ' + h.geoMB + ' MB in the page, ' + h.geoGpuMB + ' MB still uploaded | textures ' + h.texMB + ' MB, ' + h.texGpuMB + ' MB still uploaded');
  if (sz.gl) log(tag + ': renderer memory: ' + sz.gl.geometries + ' geometries, ' + sz.gl.textures + ' textures, ' + sz.gl.programs + ' programs');
  try { const rc = await ev('__MF.reach()'); if (rc.held) { rc.chains.forEach((c, i) => log(tag + ': plane ' + i + ' hangs on: ' + c));
      log(tag + ': reach from window (' + rc.seen + ' objects, ' + rc.ms + ' ms): ' + (rc.paths.length ? '' : 'no path through globals (a closure holds it)'));
      for (const p of rc.paths) log(tag + ':   ' + p); } } catch (e) { log(tag + ': reach failed: ' + String(e.message || e).slice(0, 200)); }
  const arr = await cmd('Runtime.evaluate', { expression: '__MF.heldObjs()', objectGroup: 'mf', returnByValue: false });
  const ids = [];
  try { const props = await cmd('Runtime.getProperties', { objectId: arr.result.result.objectId, ownProperties: true });
    for (const p of (props.result.result || [])) if (/^\d+$/.test(p.name) && p.value && p.value.objectId) {
      const h = await cmd('HeapProfiler.getHeapObjectId', { objectId: p.value.objectId }); if (h.result && h.result.heapSnapshotObjectId) ids.push(+h.result.heapSnapshotObjectId); } }
  finally { await cmd('Runtime.releaseObjectGroup', { objectGroup: 'mf' }); }
  if (!ids.length) { log(tag + ': no heap ids for the held planes'); return; }
  await cmd('HeapProfiler.collectGarbage');
  const file = path.join(os.tmpdir(), 'mf_snap_' + process.pid + '_' + Date.now() + '.heapsnapshot'), fd = fs.openSync(file, 'w');
  on['HeapProfiler.addHeapSnapshotChunk'] = p => fs.writeSync(fd, p.chunk);
  // modelfree-2's reading: all three routes stopped here (Chrome gone or the snapshot endless): progress logged, a 15-min cap, and
  // a dead Chrome now FAILS the step by name (cmd answers {error} on the socket's close) - the route goes on to its counts
  let pct = -1; on['HeapProfiler.reportHeapSnapshotProgress'] = p => { const q = p.total ? Math.floor(4 * p.done / p.total) : 0; if (q > pct || p.finished) { pct = q; log(tag + ': snapshot ' + (p.finished ? 'done' : q * 25 + ' %') + ' (' + p.done + '/' + p.total + ')'); } };
  const t0 = Date.now(); let cap = null;
  const r = await Promise.race([cmd('HeapProfiler.takeHeapSnapshot', { reportProgress: true, captureNumericValue: false }), new Promise(res => { cap = setTimeout(() => res({ error: { message: 'no snapshot in 900 s' } }), 900000); })]);
  clearTimeout(cap); fs.closeSync(fd); delete on['HeapProfiler.addHeapSnapshotChunk']; delete on['HeapProfiler.reportHeapSnapshotProgress'];
  if (r && r.error) { log(tag + ': heap snapshot FAILED: ' + r.error.message + ' after ' + Math.round((Date.now() - t0) / 1000) + ' s'); try { fs.unlinkSync(file); } catch (e) {} return; }
  log(tag + ': heap snapshot ' + Math.round(fs.statSync(file).size / 1048576) + ' MB in ' + Math.round((Date.now() - t0) / 1000) + ' s');
  try { for (const line of holders(file, ids)) log(tag + ': ' + line); }
  catch (e) { log(tag + ': snapshot not read: ' + String(e.message || e).slice(0, 200)); }
  finally { try { fs.unlinkSync(file); } catch (e) {} }
}
function holders(file, ids) {
  const fd = fs.openSync(file, 'r'), BUF = 1 << 24, buf = Buffer.alloc(BUF); let len = 0, pos = 0, fpos = 0;
  const fill = () => { if (pos < len) return true; len = fs.readSync(fd, buf, 0, BUF, fpos); fpos += len; pos = 0; return len > 0; };
  const find = lit => { const L = Buffer.from(lit); let m = 0; while (fill()) { while (pos < len) { if (buf[pos++] === L[m]) { if (++m === L.length) return true; } else m = buf[pos - 1] === L[0] ? 1 : 0; } } return false; };
  // the header: everything up to "nodes":[
  let head = ''; { const L = Buffer.from('"nodes":['); let m = 0, done = false; while (!done && fill()) { const st = pos;
      while (pos < len) { const ch = buf[pos++]; if (ch === L[m]) { if (++m === L.length) { done = true; break; } } else m = ch === L[0] ? 1 : 0; }
      head += buf.toString('latin1', st, pos); if (head.length > 1 << 22) throw new Error('no nodes array'); } }
  const meta = JSON.parse(head.slice(0, head.lastIndexOf('"nodes":[')).replace(/,\s*$/, '') + '}').snapshot;
  const NF = meta.meta.node_fields, EF = meta.meta.edge_fields, nf = NF.length, ef = EF.length;
  const readInts = n => { const a = new Uint32Array(n); let i = 0, v = 0, inNum = false;
    while (i < n && fill()) { while (pos < len) { const ch = buf[pos++]; if (ch >= 48 && ch <= 57) { v = v * 10 + ch - 48; inNum = true; } else { if (inNum) { a[i++] = v; v = 0; inNum = false; if (i === n) break; } if (ch === 93) break; } } }
    if (inNum && i < n) a[i++] = v; return a; };
  const nodes = readInts(meta.node_count * nf); if (!find('"edges":[')) throw new Error('no edges array');
  const edges = readInts(meta.edge_count * ef);
  const iT = NF.indexOf('type'), iN = NF.indexOf('name'), iI = NF.indexOf('id'), iC = NF.indexOf('edge_count');
  const eT = EF.indexOf('type'), eN = EF.indexOf('name_or_index'), eTo = EF.indexOf('to_node');
  const nodeTypes = meta.meta.node_types[iT], edgeTypes = meta.meta.edge_types[eT];
  const WEAK = edgeTypes.indexOf('weak'), N = meta.node_count;
  const first = new Uint32Array(N + 1); for (let i = 0, e = 0; i < N; i++) { first[i] = e; e += nodes[i * nf + iC]; } first[N] = meta.edge_count;
  const want = new Map(); for (let i = 0; i < N; i++) { const id = nodes[i * nf + iI]; if (ids.includes(id)) want.set(i, id); }
  // BFS from the root (node 0) over strong edges
  const par = new Int32Array(N).fill(-1), pe = new Int32Array(N).fill(-1), q = new Uint32Array(N); let qh = 0, qt = 0; q[qt++] = 0; par[0] = 0;
  let found = 0;
  while (qh < qt && found < want.size) { const u = q[qh++];
    for (let e = first[u]; e < first[u + 1]; e++) { const t = edges[e * ef + eT]; if (t === WEAK) continue;
      const v = edges[e * ef + eTo] / nf; if (par[v] !== -1) continue; par[v] = u; pe[v] = e; q[qt++] = v; if (want.has(v)) found++; } }
  // the paths, then only their strings
  const need = new Set(), paths = [];
  for (const [v] of want) { if (par[v] === -1) { paths.push({ v, steps: null }); continue; }
    const steps = []; for (let x = v; x !== 0; x = par[x]) { const e = pe[x]; steps.unshift({ node: x, e }); need.add(nodes[x * nf + iN]);
      if (edgeTypes[edges[e * ef + eT]] !== 'element' && edgeTypes[edges[e * ef + eT]] !== 'hidden') need.add(edges[e * ef + eN]); }
    paths.push({ v, steps }); }
  const str = new Map(); if (find('"strings":[')) { let idx = 0, cur = null, esc = false;
    while (fill() && str.size < need.size) { while (pos < len) { const ch = buf[pos++];
        if (cur === null) { if (ch === 34) cur = []; else if (ch === 93) { pos = len; break; } continue; }
        if (esc) { cur.push(ch); esc = false; continue; } if (ch === 92) { cur.push(ch); esc = true; continue; }
        if (ch === 34) { if (need.has(idx)) { try { str.set(idx, JSON.parse('"' + Buffer.from(cur).toString('utf8') + '"')); } catch (e) { str.set(idx, '?'); } } idx++; cur = null; continue; }
        if (need.has(idx) && cur.length < 400) cur.push(ch); } } }
  fs.closeSync(fd);
  const nm = x => { const t = nodeTypes[nodes[x * nf + iT]], s = String(str.get(nodes[x * nf + iN]) || '').slice(0, 60); return (t === 'object' || t === 'closure' ? s || t : t + (s ? ' ' + s : '')); };
  const out = [];
  for (const p of paths) { const id = want.get(p.v);
    if (!p.steps) { out.push('HOLDER of @' + id + ': not reached from the root over strong edges (only weak holders left?)'); continue; }
    out.push('HOLDER of @' + id + ' (' + p.steps.length + ' steps): ' + p.steps.map(({ node, e }) => { const t = edgeTypes[edges[e * ef + eT]], n = edges[e * ef + eN];
      const lab = t === 'element' || t === 'hidden' ? '[' + n + ']' : (t === 'context' ? 'ctx:' : t === 'internal' ? 'int:' : '.') + String(str.get(n) || n).slice(0, 40);
      return lab + ' -> ' + nm(node); }).join(' ')); }
  return out;
}

// ---- one route in one fresh Chrome: the real app.js, or a mutant served in its place -----------------------------------------
async function route(tag, appText, upTo) {
  const R = { tag, counts: {}, doors: [], intercepts: 0, err: '' };
  let fallback = '';
  try { fallback = path.dirname(execSync('git rev-parse --path-format=absolute --git-common-dir', { cwd: FLY }).toString().trim()); } catch (e) {}
  const srvPort = 8300 + ((process.pid + tag.charCodeAt(tag.length - 1) * 7) % 250), dbg = 9300 + ((process.pid + tag.charCodeAt(tag.length - 1) * 7) % 250);
  const srv = spawn(process.execPath, [path.join(T, '_serve.js'), String(srvPort), REPO].concat(fallback && fallback !== REPO ? ['--fallback', fallback] : []), { stdio: 'ignore' });
  const udd = fs.mkdtempSync(path.join(os.tmpdir(), 'cdp_modelfree_')), errFile = udd + '.chrome.txt', errFd = fs.openSync(errFile, 'w');   // Chrome's own stderr: its tail on a crash
  const ch = spawn(CHROME, ['--headless=new', '--disable-gpu', '--enable-unsafe-swiftshader', '--no-first-run', '--no-default-browser-check',
    '--mute-audio', '--window-size=1280,800', '--remote-debugging-port=' + dbg, '--user-data-dir=' + udd]
    .concat(process.getuid && process.getuid() === 0 ? ['--no-sandbox'] : []).concat(['about:blank']), { stdio: ['ignore', 'ignore', errFd], detached: process.platform !== 'win32' });
  const tEnd = Date.now() + CAP, left = () => Math.max(1000, tEnd - Date.now());
  let ws = null;
  try {
    for (let i = 0; i < 40; i++) { try { await new Promise((res, rej) => http.get('http://127.0.0.1:' + srvPort + '/flyDiy/dev.html', r => { r.resume(); r.statusCode === 200 ? res() : rej(); }).on('error', rej)); break; } catch (e) { await sleep(500); } }
    let tgt = null; for (let i = 0; i < 60 && !tgt; i++) { await sleep(250); try { tgt = (await getJSON('http://127.0.0.1:' + dbg + '/json')).find(t => t.type === 'page'); } catch (e) {} }
    if (!tgt) throw new Error('no page target from Chrome');
    ws = new WebSocket(tgt.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('CDP socket')); });
    let id = 0; const waits = new Map(), on = {};
    const cmd = (method, params) => new Promise(r => { if (R.chromeGone) return r({ error: { message: 'Chrome gone (the CDP socket closed)' } }); const i = ++id; waits.set(i, r); ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
    ws.onclose = () => { R.chromeGone = true; for (const [i, r] of waits) r({ id: i, error: { message: 'Chrome gone (the CDP socket closed)' } }); waits.clear(); };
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
    if (!pick && ROUTE) { pick = ROUTE.map(re => (rows.find(r => re.test(r.name || '')) || {}).n); if (pick.some(n => n == null)) throw new Error('--route: no row for ' + ROUTE.filter((re, i) => pick[i] == null).join(', ')); }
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
      if (DETAIL || k >= 1) await gc();
      if (DETAIL) { const hu = await cmd('Runtime.getHeapUsage'); log(tag + ': return ' + (k + 1) + ': JS heap ' + Math.round(((hu.result || {}).usedSize || 0) / 1048576) + ' MB'); }
      if (k >= 1) { R.counts[k + 1] = await ev('__MF.count()'); const c = R.counts[k + 1];
        log(tag + ': return ' + (k + 1) + ': ' + (c.noArray ? 'NO ARRAY' : c.noted + ' noted, ' + c.gen + ' generated (' + c.genAlive + ' alive, ' + c.old.length + ' old), ' + c.cached + ' cached (' + c.cachedAlive + ' alive)'));
        if (DETAIL && c.old && c.old.length) await detail(cmd, ev, on, tag + ' return ' + (k + 1), c); }
    }
  } catch (e) { R.err = String(e.message || e).slice(0, 300); log(tag + ': ERROR ' + R.err); }
  finally { const gone = R.chromeGone; try { ws && (ws.onclose = null, ws.close()); } catch (e) {} killTree(ch); killTree(srv); await sleep(1500); try { fs.rmSync(udd, { recursive: true, force: true }); } catch (e) {}
    try { fs.closeSync(errFd); if (gone || R.err) { const t = fs.readFileSync(errFile, 'utf8').trim().split('\n').slice(-8).join('\n           '); if (t) log(tag + ': Chrome\'s last words:\n           ' + t); } fs.unlinkSync(errFile); } catch (e) {} }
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
