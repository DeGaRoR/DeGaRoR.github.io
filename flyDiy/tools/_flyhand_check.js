#!/usr/bin/env node
// _flyhand_check.js - GATE FLYHAND (PERF-FLYLOAD (b), Perf Lead 23 Dec 2026; the user on the HP laptop: "I want the weak spots
// fixed, not acknowledged"): THE GARAGE'S SNAPSHOT HANDED TO THE TEST FIELD (app.js FLY_HAND, profile.js flyStart's `before`).
// The phone's Fly reloads the page onto the test field, and that page took again the snapshot the garage had just taken. The
// garage keeps each snapshot in IndexedDB under its exact inputs; the field page takes it only on the same inputs. Held here in
// the page in node (tools/_page_node.js, the real page: the editor, the seed, the snapshot), the Cub (the validated build), an
// IndexedDB of the gate's own (in memory, the browser's structured clone = v8.serialize, read back into the page's realm):
//   1 THE GARAGE (?profile=phone) writes: FLYDIY_FLYHAND role 'write', one record or more, no write error, the record's
//     parts (build, eye, snap, flown, census); its Fly stores the intent and reloads AFTER the record has landed
//   2 THE FIELD PAGE, hand-over ON: role 'read', the record found, a HIT on its boot snapshot (no capture ran)
//   3 THE FIELD PAGE, hand-over OFF (sessionStorage 'flydiy.flyhand' = '0', the A/B's flag): nothing read, the capture ran
//   4 IDENTITY, 2 vs 3: the visual the spec was applied on (window.CAGE_VISUAL as it is set: every object's type, every key
//     in order, every typed array's bytes), the record's own visual, the spec applied (GARAGE_SPEC.get), the flown CG and
//     mass (FLYDIY_CG_MODEL / FLYDIY_MASS_MODEL), the bench's state and plaque, the trip keys - all byte-identical
//   5 A CHANGED BUILD (the same Cub, another registration) with the garage's record: a miss on 'snap', the capture ran, its
//     visual is not the record's
// Every field page also prints its trips (which keyed step ran, and why) - a snapshot re-run on a moved key is shown with
// the first place its key moved (PERF-FLYLOAD (c)).
// Usage: node --max-old-space-size=8192 tools/_flyhand_check.js     (four boots of the page in node, ~10-15 min)
'use strict';
const fs = require('fs'), path = require('path'), v8 = require('v8'), vm = require('vm'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
const FILE = require('./_load_build.js').VALIDATED.cub.build;
const WIP = fs.readFileSync(path.join(ROOT, FILE), 'utf8');
let bad = 0;
const ok = (c, s) => { console.log((c ? 'PASS ' : 'FAIL ') + s); if (!c) bad++; };

// ---- the digest: every object's type, every key in its order, every value's bits (a shared object counted once) ----------
function digest(v) {
  const h = crypto.createHash('sha1'), seen = new Map();
  const w = s => h.update(String(s));
  const f64 = Buffer.alloc(8);
  const walk = x => {
    if (x === null) return w('N');
    const t = typeof x;
    if (t === 'undefined') return w('U');
    if (t === 'boolean') return w(x ? 'T' : 'F');
    if (t === 'number') { f64.writeDoubleLE(x); h.update('n'); return h.update(f64); }
    if (t === 'string') return w('s' + x.length + ':' + x);
    if (t === 'bigint') return w('b' + x);
    if (t === 'function') return w('f' + x.name);
    if (seen.has(x)) return w('@' + seen.get(x));
    seen.set(x, seen.size);
    if (ArrayBuffer.isView(x)) { w('v' + x.constructor.name + ':' + x.length + ':'); return h.update(Buffer.from(x.buffer, x.byteOffset, x.byteLength)); }
    if (x instanceof ArrayBuffer || Object.prototype.toString.call(x) === '[object ArrayBuffer]') { w('B' + x.byteLength); return h.update(Buffer.from(x)); }
    if (Array.isArray(x)) { w('A' + x.length); for (let i = 0; i < x.length; i++) walk(x[i]); return; }
    const pr = Object.getPrototypeOf(x), cn = pr === null ? 'null' : (pr.constructor && pr.constructor.name) || '?';
    if (cn === 'Map') { w('M' + x.size); for (const [k, y] of x) { walk(k); walk(y); } return; }
    if (cn === 'Set') { w('S' + x.size); for (const y of x) walk(y); return; }
    const ks = Object.keys(x); w('O' + cn + ':' + ks.length);
    for (const k of ks) { w('k' + k); walk(x[k]); }
  };
  walk(v);
  return h.digest('hex').slice(0, 20);
}

// ---- the gate's IndexedDB: one in-memory store per database, values as the browser clones them ---------------------------
// (only 'flydiy.flyhand' opens: every other database of the page fails to open, as a refused IndexedDB - the page's
// no-such-thing paths, the same in every arm)
const DBS = new Map();   // name -> Map(store -> Map(key -> Buffer))
function installIDB(P) {
  const W = P.win;
  // back into the PAGE's realm (a browser's get builds the value in the page): the page's own constructors
  const realm = vm.runInContext(`(function realm(v, memo) {
    if (v === null || typeof v !== 'object') return v;
    if (memo.has(v)) return memo.get(v);
    let o;
    if (ArrayBuffer.isView(v)) o = new globalThis[v.constructor.name](v);
    else if (Array.isArray(v)) { o = new Array(v.length); memo.set(v, o); for (let i = 0; i < v.length; i++) o[i] = realm(v[i], memo); return o; }
    else if (Object.prototype.toString.call(v) === '[object Map]') { o = new Map(); memo.set(v, o); for (const [k, y] of v) o.set(realm(k, memo), realm(y, memo)); return o; }
    else if (Object.prototype.toString.call(v) === '[object Set]') { o = new Set(); memo.set(v, o); for (const y of v) o.add(realm(y, memo)); return o; }
    else { o = {}; memo.set(v, o); for (const k of Object.keys(v)) o[k] = realm(v[k], memo); return o; }
    memo.set(v, o); return o;
  })`, P.ctx);
  const later = fn => W.setTimeout(fn, 0);
  const open = (name) => {
    const rq = { result: null, error: null, onsuccess: null, onerror: null, onupgradeneeded: null, onblocked: null };
    later(() => {
      if (name !== 'flydiy.flyhand') { rq.error = new Error('IndexedDB refused (the gate opens only flydiy.flyhand)'); if (rq.onerror) rq.onerror({ target: rq }); return; }
      const fresh = !DBS.has(name); if (fresh) DBS.set(name, new Map());
      const stores = DBS.get(name);
      const db = { name, version: 1, close() {},
        objectStoreNames: { contains: n => stores.has(n) },
        createObjectStore: n => { stores.set(n, new Map()); return {}; },
        transaction: (n, mode) => {
          const tx = { error: null, oncomplete: null, onerror: null, onabort: null, n: 0 };
          const done = () => later(() => { if (tx.oncomplete) tx.oncomplete({ target: tx }); });
          tx.objectStore = sn => { const st = stores.get(sn); if (!st) throw new Error('no store ' + sn);
            return {
              get: k => { const q = { result: undefined, onsuccess: null, onerror: null };
                later(() => { const b = st.get(k); q.result = b ? realm(v8.deserialize(b), new Map()) : undefined; if (q.onsuccess) q.onsuccess({ target: q }); done(); }); return q; },
              put: (v, k) => { if (mode !== 'readwrite') throw new Error('readonly transaction');
                const b = v8.serialize(v);   // (the structured clone, synchronous at the put, as a browser's - a DataCloneError throws here)
                const q = { result: k, onsuccess: null, onerror: null };
                later(() => { st.set(k, b); if (q.onsuccess) q.onsuccess({ target: q }); done(); }); return q; },
            }; };
          return tx;
        } };
      rq.result = db;
      if (fresh && rq.onupgradeneeded) rq.onupgradeneeded({ target: rq, oldVersion: 0 });
      if (rq.onsuccess) rq.onsuccess({ target: rq });
    });
    return rq;
  };
  W.indexedDB = { open };
}
const record = () => { const st = DBS.get('flydiy.flyhand'); const b = st && st.get('snap') && st.get('snap').get('last'); return b ? v8.deserialize(b) : null; };

// ---- a page: the Cub as its work in progress, the gate's IndexedDB, the session's keys set before any script ---------------
async function load(o) {
  const { openPage } = require('./_page_node.js');
  const vis = [];   // every visual window.CAGE_VISUAL is set to: [digest, the page's clock]
  let set = false, wall0 = Date.now();
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': o.wip || WIP }, query: o.query || 'profile=phone&fleet=0',
    hooks: { beforeScript(name, P) {
      if (set) return; set = true;
      installIDB(P);
      for (const [k, v] of Object.entries(o.session || {})) P.win.sessionStorage.setItem(k, v);
      let cur;
      Object.defineProperty(P.win, 'CAGE_VISUAL', { configurable: true, enumerable: true, get: () => cur,
        set: v => { cur = v; if (v && v.cage) vis.push([digest(v), Math.round(P.clock.t)]); } });
    } } });
  const W = P.win, R = { reload: 0, replace: 0 };
  try { W.location.reload = () => { R.reload++; }; W.location.replace = () => { R.replace++; }; } catch (e) {}
  const fly = !!(o.session && o.session['flydiy.phone.fly']);
  await P.until(() => W.BOOT && W.BOOT.state === 'gone' && (!fly || !!W.FLYDIY_PHONE_FLY), 900000);
  if (fly) await P.until(() => (W.FLYDIY_TRIPS || []).some(t => t.kind === 'rollout' && t.done) && W.BOOT.state === 'gone', 600000);
  await P.until(() => false, 3000);
  return { P, W, R, vis, wall: Date.now() - wall0 };
}
// what the field page flies with, besides the visual: the spec applied, the flown CG / mass, the bench, the trip keys
function state(W) {
  // (a clock's stamp is the page's virtual time, which the work done moves: at / when / time / date stamps are left out)
  const j = x => { try { return JSON.stringify(x, (k, v) => /^(at|when|time|date|ts|t0|stamp|stamped)$/i.test(k) ? undefined : v); } catch (e) { return 'x:' + (e && e.message); } };
  const tk = W.FLYDIY_TRIP_KEYS || {};
  return {
    spec: digest(JSON.parse(j(W.GARAGE_SPEC && W.GARAGE_SPEC.get ? W.GARAGE_SPEC.get() : null))),
    cg: j(W.FLYDIY_CG_MODEL), mass: j(W.FLYDIY_MASS_MODEL),
    bench: digest(JSON.parse(j(typeof W.BENCH_STATE === 'function' ? W.BENCH_STATE() : null) || 'null')),
    plaque: digest(JSON.parse(j(W.GARAGE_SPEC && W.GARAGE_SPEC.plaque ? W.GARAGE_SPEC.plaque() : null) || 'null')),
    keys: digest({ snapshot: tk.snapshot, spec: tk.spec }),
    sim: j(W.FLYDIY_SIM ? { n: W.FLYDIY_SIM.n, m: W.FLYDIY_SIM.totalM, beams: W.FLYDIY_SIM.beams && W.FLYDIY_SIM.beams.length } : null),
  };
}
// the trips: which keyed step ran and why; a moved key - where it first moved
function trips(W, label) {
  for (const t of W.FLYDIY_TRIPS || []) {
    const ran = t.steps.filter(s => s.ran).map(s => s.id + '(' + s.why + ')');
    console.log('  ' + label + ' trip ' + t.kind + (t.done ? ' ' + t.ms + ' ms' : ' (open)') + ': ' + (ran.join(', ') || 'nothing ran'));
    for (const s of t.steps) if (s.ran && s.why === 'key' && typeof s.was === 'string' && typeof s.key === 'string') {
      let i = 0; while (i < s.was.length && s.was[i] === s.key[i]) i++;
      console.log('    ' + s.id + ': the key moved at char ' + i + ' of ' + s.was.length + ' -> ' + s.key.length + ': was "...' + s.was.slice(Math.max(0, i - 80), i + 120) + '..." now "...' + s.key.slice(Math.max(0, i - 80), i + 120) + '..."');
    }
  }
  const C = W.CAGE_CREW; console.log('  ' + label + ' crew bodies ' + (C && C.bodies) + ', pending ' + (typeof W.CAGE_CREW_PENDING === 'function' && W.CAGE_CREW_PENDING()) + ', seat wait ' + JSON.stringify(W.FLYDIY_CREW_WAIT || null));
  const B = (W.BOOT && W.BOOT.log || []).filter(e => e.k === 'step').map(e => e.id);
  console.log('  ' + label + ' boot steps ' + B.join(','));
}
const fh = W => W.FLYDIY_FLYHAND || {};

(async () => {
  // 1. THE GARAGE
  let { P, W, R, vis, wall } = await load({});
  const G = fh(W);
  ok(G.role === 'write' && G.on === true, 'the phone garage is the writer (role ' + G.role + ', on ' + G.on + ')');
  const rec = record();
  ok(G.wrote >= 1 && !G.writeErr && !!rec && rec.v === 'fh1' && !!rec.visual && !!rec.parts, 'it keeps its snapshot (' + G.wrote + ' written, the last put ' + G.writeMs + ' ms, error ' + G.writeErr + ', record ' + !!rec + ')');
  if (rec) console.log('  the record\'s parts: build ' + rec.parts.build + ', eye ' + rec.parts.eye + ', census ' + rec.parts.census + ', snap ' + String(rec.parts.snap).length + ' chars, flown ' + String(rec.parts.flown).length + ' chars');
  const recVis = rec ? digest(rec.visual) : null;
  console.log('  the garage page in ' + wall + ' ms wall; visuals set ' + JSON.stringify(vis));
  trips(W, 'garage');
  W.PHONE_FLY_UX.ask();
  await P.until(() => R.reload > 0, 30000);
  let intent = null; try { intent = W.sessionStorage.getItem('flydiy.phone.fly'); } catch (e) {}
  ok(R.reload === 1 && !!intent, 'its Fly stores the intent and reloads after the record landed (reload ' + R.reload + ', intent ' + !!intent + ')');
  try { P.close(); } catch (e) {}
  if (!intent) intent = JSON.stringify({ card: null, at: 0 });
  // 2. THE FIELD PAGE, hand-over ON
  ({ P, W, R, vis, wall } = await load({ session: { 'flydiy.phone.fly': intent } }));
  const A = fh(W), stA = state(W), visA = vis.slice();
  ok(W.PROFILE && W.PROFILE.flight && A.role === 'read' && A.on === true && A.read === 'found', 'the field page reads the record (role ' + A.role + ', read ' + A.read + ')');
  ok(A.hit === 1 && A.why === 'hit', 'its boot snapshot is the garage\'s (hit ' + A.hit + ', ' + A.why + (A.parts && A.parts.length ? ', parts that differ: ' + A.parts.join(',') : '') + ')');
  console.log('  the field page (hand-over on) in ' + wall + ' ms wall; visuals set ' + JSON.stringify(visA));
  trips(W, 'field on');
  try { P.close(); } catch (e) {}
  // 3. THE FIELD PAGE, hand-over OFF (the A/B's flag)
  ({ P, W, R, vis, wall } = await load({ session: { 'flydiy.phone.fly': intent, 'flydiy.flyhand': '0' } }));
  const B = fh(W), stB = state(W), visB = vis.slice();
  ok(B.on === false && B.off === true && !B.read && !B.hit, 'the flag turns it off on the field page (on ' + B.on + ', read ' + B.read + ', hit ' + B.hit + ')');
  console.log('  the field page (hand-over off) in ' + wall + ' ms wall; visuals set ' + JSON.stringify(visB));
  trips(W, 'field off');
  try { P.close(); } catch (e) {}
  // 4. IDENTITY
  ok(visA.length >= 1 && visB.length >= 1 && visA[0][0] === visB[0][0], 'IDENTITY: the visual the field page flies is byte-identical with and without the hand-over (' + (visA[0] && visA[0][0]) + ' / ' + (visB[0] && visB[0][0]) + ')');
  ok(recVis && visB[0] && recVis === visB[0][0], 'IDENTITY: the garage\'s record is the field page\'s own capture (' + recVis + ' / ' + (visB[0] && visB[0][0]) + ')');
  ok(visA.map(x => x[0]).join() === visB.map(x => x[0]).join(), 'IDENTITY: every later visual the same too (' + visA.length + ' / ' + visB.length + ')');
  for (const k of Object.keys(stB)) ok(stA[k] === stB[k], 'IDENTITY: ' + k + ' the same (' + stA[k] + ' / ' + stB[k] + ')');
  // 5. A CHANGED BUILD meets the garage's record
  const j = JSON.parse(WIP); j.spec.meta = Object.assign({}, j.spec.meta, { reg: 'F-BCUC' });
  ({ P, W, R, vis, wall } = await load({ wip: JSON.stringify(j), session: { 'flydiy.phone.fly': intent } }));
  const C = fh(W);
  ok(C.on && C.read === 'found' && C.hit === 0 && C.why === 'inputs differ' && (C.parts || []).indexOf('snap') >= 0, 'a changed build rebuilds (hit ' + C.hit + ', ' + C.why + ', parts ' + (C.parts || []).join(',') + ')');
  ok(vis.length >= 1 && vis[0][0] !== recVis, 'its visual is its own, not the record\'s (' + (vis[0] && vis[0][0]) + ' / ' + recVis + ')');
  trips(W, 'field changed');
  try { P.close(); } catch (e) {}
  console.log('GATE FLYHAND: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS'));
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error('_flyhand_check: ' + (e && e.stack || e)); console.log('GATE FLYHAND: FAIL (threw)'); process.exit(1); });
