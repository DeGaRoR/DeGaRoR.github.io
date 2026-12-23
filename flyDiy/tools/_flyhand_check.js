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
// AND PERF-FLYLOAD (c) (app.js seatFresh): the snapshot waited for the pilot's body froze the export read BEFORE the wait; the
// body's crew build shaped the Cub's nose tank (dims null -> its box) and the next look at the keys (the boot's recheck here,
// the roll-out on the HP) took the snapshot, spec and craft again. Now the export is read again after the wait:
//   - both on: one visual set, the boot's recheck runs nothing; (c) alone (the hand-over's flag off): the same
//   - the page of before (both flags off, 'flydiy.flyhand' and 'flydiy.seatfresh' = '0'): its re-run printed
//   - IDENTITY across the three arms: the LAST visual set (the one that flies), the spec, CG, mass, bench, plaque, trip keys
// AND KEY-BEFORE-BODY (app.js FLY_HAND.early, A0 23 Dec): the record taken before the pilot's body lands - no seat wait, the
// body landing after moves no key; its flag off = the hit after the wait; the visual byte-identical across the three;
// another character on the garage's seat misses; a character fetch failing at once or late ends as the page of before.
// Every page prints its trips (which keyed step ran, and why; a re-run on a moved key with the first place it moved).
// Usage: node --max-old-space-size=8192 tools/_flyhand_check.js     (five boots of the page in node, ~6-15 min)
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

// ---- where two visuals differ: every leaf compared. Structure (a type, a key, a length, a string, a boolean) apart, a number's
// step is counted in ULPS (units in the last place: of a float32 in a Float32Array, of a double elsewhere): a step of 1-4 ulps
// is the rounding of one operation in another order, not another shape. Returns the totals and the leaves sorted by ulps, and
// over: how many numbers moved past THE BOUND (A0 23 Dec, from the evidence with margin): per value the stricter of 1e-12
// (absolute; metres for a position) and 1024 ulps of the value in its own type (float32 in a Float32Array, else double)
const F32 = new Float32Array(1), I32 = new Int32Array(F32.buffer), F64 = new Float64Array(1), I64 = new BigInt64Array(F64.buffer);
const ord32 = v => { F32[0] = v; const k = I32[0]; return k < 0 ? -2147483648 - k : k; };
const ord64 = v => { F64[0] = v; const k = I64[0]; return k < 0n ? -9223372036854775808n - k : k; };
const ulps32 = (a, b) => Math.abs(ord32(a) - ord32(b));
const ulps64 = (a, b) => { const d = ord64(a) - ord64(b); const n = d < 0n ? -d : d; return n > 9007199254740991n ? Infinity : Number(n); };
// one ulp of |v| in its type: the gap to the next representable number up
const ulpOf = (v, t32) => { const a = Math.abs(v); if (!isFinite(a)) return Infinity;
  if (t32) { F32[0] = a; const k = I32[0]; I32[0] = k + 1; const up = F32[0]; F32[0] = a; return up - F32[0]; }
  F64[0] = a; const k = I64[0]; I64[0] = k + 1n; const up = F64[0]; F64[0] = a; return up - F64[0]; };
const BOUND_ABS = 1e-12, BOUND_ULPS = 1024;
const boundOf = (x, y, t32) => Math.min(BOUND_ABS, BOUND_ULPS * ulpOf(Math.max(Math.abs(x), Math.abs(y)), t32));
function vdiff(a, b, max) {
  max = max || 24;
  const R = { nStruct: 0, nNum: 0, maxUlps: 0, maxAbs: 0, over: 0, overAt: [], struct: [], top: [] };
  const chk = (p, x, y, t32) => { if (!(Math.abs(x - y) <= boundOf(x, y, t32))) { R.over++; if (R.overAt.length < 8) R.overAt.push(p + ': ' + x + ' -> ' + y + ' (step ' + Math.abs(x - y) + ', bound ' + boundOf(x, y, t32) + ')'); } };
  const num = (p, x, y, u) => { R.nNum++; chk(p, x, y, false); const ab = Math.abs(x - y); if (u > R.maxUlps) R.maxUlps = u; if (ab > R.maxAbs) R.maxAbs = ab; R.top.push([u, p + ': ' + x + ' -> ' + y + ' (' + u + ' ulp, step ' + ab + ')']); if (R.top.length > 4 * max) { R.top.sort((m, n) => n[0] - m[0]); R.top.length = max; } };
  const st = (p, m) => { R.nStruct++; if (R.struct.length < max) R.struct.push(p + ': ' + m); };
  const walk = (x, y, p) => {
    if (x === y) return;
    const tx = typeof x, ty = typeof y;
    if (tx === 'number' && ty === 'number') { if (!Object.is(x, y)) num(p, x, y, ulps64(x, y)); return; }
    if (tx !== ty || x === null || y === null || tx !== 'object') { st(p, JSON.stringify(x === undefined ? 'undef' : x).slice(0, 80) + ' -> ' + JSON.stringify(y === undefined ? 'undef' : y).slice(0, 80)); return; }
    if (ArrayBuffer.isView(x) || ArrayBuffer.isView(y)) {
      if (!ArrayBuffer.isView(x) || !ArrayBuffer.isView(y) || x.length !== y.length || x.constructor.name !== y.constructor.name) { st(p, (x && x.constructor && x.constructor.name) + '[' + (x && x.length) + '] -> ' + (y && y.constructor && y.constructor.name) + '[' + (y && y.length) + ']'); return; }
      const fl = x.constructor.name === 'Float32Array' ? 32 : x.constructor.name === 'Float64Array' ? 64 : 0;
      let n = 0, mu = 0, mab = 0, i0 = -1;
      for (let k = 0; k < x.length; k++) if (!Object.is(x[k], y[k])) {
        if (!fl) { st(p + '[' + k + ']', x[k] + ' -> ' + y[k]); continue; }
        const u = fl === 32 ? ulps32(x[k], y[k]) : ulps64(x[k], y[k]), ab = Math.abs(x[k] - y[k]);
        n++; chk(p + '[' + k + ']', x[k], y[k], fl === 32); if (u > mu) { mu = u; i0 = k; } if (ab > mab) mab = ab; }
      if (n) { R.nNum += n; if (mu > R.maxUlps) R.maxUlps = mu; if (mab > R.maxAbs) R.maxAbs = mab; R.top.push([mu, p + ': ' + x.constructor.name + '[' + x.length + '] ' + n + ' values differ, the most at ' + i0 + ' (' + x[i0] + ' -> ' + y[i0] + ', ' + mu + ' ulp), largest step ' + mab]); }
      return; }
    if (Array.isArray(x) !== Array.isArray(y)) { st(p, 'array vs object'); return; }
    if (Array.isArray(x) && x.length !== y.length) st(p, 'length ' + x.length + ' -> ' + y.length);
    const kx = Object.keys(x), ky = Object.keys(y);
    if (kx.join() !== ky.join()) st(p, 'keys ' + kx.length + ' -> ' + ky.length);
    for (const k of new Set(kx.concat(ky))) { const nm = x[k] && typeof x[k] === 'object' && (x[k].name || x[k].id || x[k].key); walk(x[k], y[k], p + '.' + k + (typeof nm === 'string' ? '{' + nm + '}' : '')); }
  };
  walk(a, b, 'v');
  R.top.sort((m, n) => n[0] - m[0]); R.top = R.top.slice(0, max).map(t => t[1]);
  return R;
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
const HANG_MS = 6 * 60000;
const record = () => { const st = DBS.get('flydiy.flyhand'); const b = st && st.get('snap') && st.get('snap').get('last'); return b ? v8.deserialize(b) : null; };

// ---- a page: the Cub as its work in progress, the gate's IndexedDB, the session's keys set before any script ---------------
async function load(o) {
  const { openPage } = require('./_page_node.js');
  const vis = [];   // every visual window.CAGE_VISUAL is set to: [digest, the page's clock]
  const box = { last: null, mw: null, mwE: null };   // ...and the last one as it was set (v8, for a diff where two arms differ)
  let set = false, wall0 = Date.now();
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': o.wip || WIP }, query: o.query || 'profile=phone&fleet=0',
    hooks: { beforeScript(name, P) {
      if (set) return; set = true;
      installIDB(P);
      // (KEY-BEFORE-BODY rows: o.charFail - every character file's fetch (media/chars/) fails: 'fast' at once, 'slow' once this
      // page's snapshot is taken or handed (FLYDIY_FLYHAND.hit / capturedOwn), the page's own clock polled; 8 s of that clock at
      // most - pl-fly-10: something in the boot before the snapshot waited on a character file and the page never came up)
      if (o.charFail) for (const nm of ['ASSET_FETCH', 'ASSET_FETCH_FRESH']) { let fn;
        Object.defineProperty(P.win, nm, { configurable: true, enumerable: true, get: () => fn, set: v => {
          fn = typeof v !== 'function' ? v : function (url) {
            if (!/\/chars\//.test(String(url))) return v.apply(this, arguments);
            const PR = P.win.Promise, err = () => new P.win.Error('FLYHAND: the character fetch made to fail (' + o.charFail + ')');
            if (o.charFail === 'fast') return PR.reject(err());
            const t0 = P.clock.t; return new PR((res, rej) => { const tick = () => { const F = P.win.FLYDIY_FLYHAND; if (F && (F.hit > 0 || F.capturedOwn > 0)) { (o.failAt = o.failAt || []).push(Math.round(P.clock.t)); rej(err()); } else if (P.clock.t - t0 > 8000) { (o.failAt = o.failAt || []).push('rescue ' + Math.round(P.clock.t)); rej(err()); } else P.win.setTimeout(tick, 50); }; tick(); });
          }; } }); }
      for (const [k, v] of Object.entries(o.session || {})) P.win.sessionStorage.setItem(k, v);
      // THE BEACON'S MIRROR AT REST FOR THE CAPTURE (harness only): it turns with the page's clock (_cage_light.js driveRotor) and
      // a snapshot bakes whatever angle it had - two captures of one build differ there and nowhere else (pl-fly-2's census:
      // liRotor_beacon, 1 object of 697). snapshotAt's first act is CAGE_UI.sliceFlush: the rotors are put at rest right after
      // it, on every page and arm alike, so the digests compare the build (GATE DERIVED and _draw_hash_probe.js do the same)
      let ui;
      Object.defineProperty(P.win, 'CAGE_UI', { configurable: true, enumerable: true, get: () => ui, set: v => { ui = v;
        if (v && typeof v.sliceFlush === 'function' && !v.__fhRotor) { const f0 = v.sliceFlush; v.__fhRotor = true;
          v.sliceFlush = function () { const r = f0.apply(this, arguments); const S = P.win.CAGE_UI_SCENE;
            try { if (S && S.parent) { const e = Array.from(S.parent.matrixWorld.elements).concat(S.position.toArray(), S.quaternion.toArray(), S.scale.toArray()); box.mw = digest(e); box.mwE = e; } } catch (e) {}
            if (S && S.traverse) S.traverse(o => { if (/^liRotor/.test(o.name || '')) { o.rotation.set(0, 0, 0); o.updateMatrix(); } }); return r; }; } } });
      let cur;
      Object.defineProperty(P.win, 'CAGE_VISUAL', { configurable: true, enumerable: true, get: () => cur,
        set: v => { cur = v; if (v && v.cage) { vis.push([digest(v), Math.round(P.clock.t), box.mw || null]); try { box.last = v8.serialize(v); } catch (e) { box.last = null; } } } });
    } } });
  const W = P.win, R = { reload: 0, replace: 0 };
  try { W.location.reload = () => { R.reload++; }; W.location.replace = () => { R.replace++; }; } catch (e) {}
  const fly = !!(o.session && o.session['flydiy.phone.fly']);
  // (a page that never comes up: cut after HANG_MS of wall time, its state printed - the arm's rows then fail on it)
  const dl = Date.now() + HANG_MS; let hung = null;
  const cut = (c, where) => () => { if (c()) return true; if (Date.now() > dl) { hung = where; return true; } return false; };
  await P.until(cut(() => W.BOOT && W.BOOT.state === 'gone' && (!fly || !!W.FLYDIY_PHONE_FLY), 'the boot'), 900000);
  if (fly && !hung) await P.until(cut(() => (W.FLYDIY_TRIPS || []).some(t => t.kind === 'rollout' && t.done) && W.BOOT.state === 'gone', 'the roll-out'), 600000);
  if (hung) {
    const j = x => { try { return JSON.stringify(x); } catch (e) { return 'x'; } };
    console.log('  HUNG in ' + hung + ' after ' + Math.round(HANG_MS / 1000) + ' s wall, page clock ' + Math.round(P.clock.t) + ' ms: boot ' + (W.BOOT && W.BOOT.state) + ', pending ' + j(W.BOOT && W.BOOT.pending ? W.BOOT.pending() : null) + ', failed ' + j(W.BOOT && W.BOOT.failed));
    try { console.log('  HUNG boot log tail ' + j((W.BOOT.log || []).slice(-12))); } catch (e) {}
    for (const t of W.FLYDIY_TRIPS || []) console.log('  HUNG trip ' + t.kind + (t.done ? ' done' : ' OPEN') + ': ' + t.steps.map(q => q.id + (q.ran ? '(' + q.why + ')' : '') + (q.ms != null ? q.ms : '') + (q.done === false ? '!' : '')).join(' '));
    console.log('  HUNG crew ' + (W.CAGE_CREW && W.CAGE_CREW.bodies) + ', pending ' + (typeof W.CAGE_CREW_PENDING === 'function' && W.CAGE_CREW_PENDING()) + ', wait ' + j(W.FLYDIY_CREW_WAIT) + ', hand ' + j(W.FLYDIY_FLYHAND && { hit: W.FLYDIY_FLYHAND.hit, early: W.FLYDIY_FLYHAND.early, earlyWhy: W.FLYDIY_FLYHAND.earlyWhy, own: W.FLYDIY_FLYHAND.capturedOwn, why: W.FLYDIY_FLYHAND.why }) + ', phone fly ' + j(W.FLYDIY_PHONE_FLY) + ', char fails at ' + j(o.failAt || null));
  }
  await P.until(() => false, 3000);
  return { P, W, R, vis, box, wall: Date.now() - wall0, hung };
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

// ---- --desktop (GATE FLYHAND-DESKTOP): (c) in the FULL game (A0 23 Dec: "check the double craft build in the full game too") -
// the desktop page (?world=none: the analytic world, the boot's crew and snapshot as on any world), the Cub, seatFresh on and
// off: the boot's snapshot, its recheck and the first roll-out (#bGo, the in-page roll-out) - on: one visual, the recheck
// and the roll-out snapshot nothing; IDENTITY of the visual that flies, the spec, CG, mass, bench, plaque and trip keys
async function desktop() {
  const run = async (label, flags) => {
    const o = await load({ query: 'fleet=0&world=none', session: flags });
    const W = o.W, boot = { vis: o.vis.slice(), recheck: ((W.FLYDIY_TRIPS || []).find(t => t.kind === 'recheck') || { steps: [] }).steps.filter(s => s.ran).map(s => s.id) };
    console.log('  desktop (' + label + ') booted in ' + o.wall + ' ms wall; visuals ' + JSON.stringify(boot.vis) + '; recheck ran ' + (boot.recheck.join(',') || 'nothing') + '; seat wait ' + JSON.stringify(W.FLYDIY_CREW_WAIT || null));
    trips(W, 'desktop ' + label + ' (boot)');
    const n0 = (W.FLYDIY_TRIPS || []).length;
    const go = W.document.getElementById('bGo'); if (go) go.click();
    await o.P.until(() => { const L = W.FLYDIY_TRIPS || [], t = L[L.length - 1]; return L.length > n0 && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'; }, 900000);
    const ro = (W.FLYDIY_TRIPS || []).slice(n0).find(t => t.kind === 'rollout');
    const roRan = ro ? ro.steps.filter(s => s.ran && s.part !== 'world').map(s => s.id).filter(id => ['snapshot', 'bake', 'spec', 'craft'].includes(id)) : null;
    await o.P.until(() => false, 2000);
    const r = { boot, ro: roRan, vis: o.vis.slice(), st: state(W), wait: W.FLYDIY_CREW_WAIT || null };
    console.log('  desktop (' + label + ') roll-out: ' + (ro ? 'aircraft steps run ' + (roRan.join(',') || 'none') + ', ' + ro.ms + ' ms' : 'NO ROLL-OUT TRIP') + '; visuals in all ' + r.vis.length);
    trips(W, 'desktop ' + label + ' (after Go)');
    try { o.P.close(); } catch (e) {}
    return r;
  };
  const N = await run('seatFresh on', {}), O = await run('seatFresh off', { 'flydiy.seatfresh': '0' });
  const AC = ['snapshot', 'bake', 'spec', 'craft'], ac = L => L.filter(id => AC.includes(id));
  ok(N.boot.vis.length === 1 && ac(N.boot.recheck).length === 0, '(c) full game: one snapshot at the boot, its recheck builds no aircraft step (' + N.boot.vis.length + ' visual(s), recheck ' + (N.boot.recheck.join(',') || 'nothing') + '; before: ' + O.boot.vis.length + ', recheck ' + (O.boot.recheck.join(',') || 'nothing') + '; seat wait ' + JSON.stringify(N.wait) + ' / ' + JSON.stringify(O.wait) + ')');
  ok(!!N.ro && N.ro.length === 0, '(c) full game: the first roll-out builds no aircraft step again (' + (N.ro ? N.ro.join(',') || 'none' : 'no trip') + '; before: ' + (O.ro ? O.ro.join(',') || 'none' : 'no trip') + ')');
  const last = r => r.vis.length ? r.vis[r.vis.length - 1][0] : null;
  ok(!!last(N) && last(N) === last(O), 'IDENTITY (full game): the visual that flies after Go is byte-identical with and without seatFresh (' + last(N) + ' / ' + last(O) + ')');
  for (const k of Object.keys(O.st)) ok(N.st[k] === O.st[k], 'IDENTITY (full game): ' + k + ' the same (' + N.st[k] + ' / ' + O.st[k] + ')');
}
(async () => {
  if (process.argv.includes('--desktop')) { await desktop(); console.log('GATE FLYHAND-DESKTOP: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS')); process.exit(bad ? 1 : 0); }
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
  console.log('  the garage\'s seat wait ' + JSON.stringify(W.FLYDIY_CREW_WAIT || null) + '; its captures kept ' + JSON.stringify(G.writes || null));
  W.PHONE_FLY_UX.ask();
  await P.until(() => R.reload > 0, 30000);
  let intent = null; try { intent = W.sessionStorage.getItem('flydiy.phone.fly'); } catch (e) {}
  // (the work in progress the garage committed at Fly: what the real reload restores - the KBB rows' field pages carry it)
  let gWip = null; try { gWip = W.localStorage.getItem('flydiy.wip'); } catch (e) {}
  ok(R.reload === 1 && !!intent, 'its Fly stores the intent and reloads after the record landed (reload ' + R.reload + ', intent ' + !!intent + ')');
  try { P.close(); } catch (e) {}
  if (!intent) intent = JSON.stringify({ card: null, at: 0 });
  // the field page's arms: [label, session flags]
  const recheckRan = W => { const t = (W.FLYDIY_TRIPS || []).find(t => t.kind === 'recheck'); return t ? t.steps.filter(s => s.ran).map(s => s.id) : []; };
  const arm = async (label, flags, more) => {
    const o = await load(Object.assign({ session: Object.assign({ 'flydiy.phone.fly': intent }, flags) }, more || {}));
    const F = fh(o.W), r = { hung: o.hung, F: JSON.parse(JSON.stringify(F)), st: state(o.W), vis: o.vis.slice(), recheck: recheckRan(o.W), bodies: String(o.W.CAGE_CREW && o.W.CAGE_CREW.bodies || ''), last: o.box.last, wait: o.W.FLYDIY_CREW_WAIT || null, flight: !!(o.W.PROFILE && o.W.PROFILE.flight) };
    console.log('  the field page (' + label + ') in ' + o.wall + ' ms wall; visuals set ' + JSON.stringify(r.vis) + '; the boot\'s recheck ran ' + (r.recheck.join(',') || 'nothing') + '; seat wait ' + JSON.stringify(r.wait));
    if (more && more.charFail) console.log('  ' + label + ': the character fetches made to fail at ' + JSON.stringify(more.failAt || []));
    if (F.censusDiff) console.log('  ' + label + ': the census differs - garage only ' + JSON.stringify(F.censusDiff.garage) + ' / field only ' + JSON.stringify(F.censusDiff.field) + ' (objects ' + F.censusDiff.n + ')');
    trips(o.W, label);
    try { o.P.close(); } catch (e) {}
    return r;
  };
  // 2. BOTH FIXES ON
  const A = await arm('both on', {});
  ok(A.flight && A.F.role === 'read' && A.F.on === true && A.F.read === 'found', 'the field page reads the record (role ' + A.F.role + ', read ' + A.F.read + ')');
  ok(A.F.hit === 1 && A.F.why === 'hit', '(b) its boot snapshot is the garage\'s (hit ' + A.F.hit + ', ' + A.F.why + (A.F.parts && A.F.parts.length ? ', parts that differ: ' + A.F.parts.join(',') : '') + ')');
  ok(A.vis.length === 1 && A.recheck.length === 0, '(c) one visual, the boot\'s recheck runs nothing (' + A.vis.length + ' set, recheck ' + (A.recheck.join(',') || 'nothing') + ')');
  // 3. (c) ALONE: the hand-over off (the A/B's flag), the settled snapshot on
  const H = await arm('hand-over off', { 'flydiy.flyhand': '0' });
  ok(H.F.on === false && H.F.off === true && !H.F.read && !H.F.hit, '(b) the flag turns the hand-over off (on ' + H.F.on + ', read ' + H.F.read + ', hit ' + H.F.hit + ')');
  ok(H.vis.length === 1 && H.recheck.length === 0, '(c) alone: one visual, the recheck runs nothing (' + H.vis.length + ' set, recheck ' + (H.recheck.join(',') || 'nothing') + ', the export moved during the seat wait: ' + !!(H.wait && H.wait.fresh) + ')');
  // 4. THE PAGE OF BEFORE: both flags off
  const O = await arm('both off', { 'flydiy.flyhand': '0', 'flydiy.seatfresh': '0' });
  ok(!O.F.on && O.vis.length >= A.vis.length, 'the page of before (both flags off): ' + O.vis.length + ' visual(s) set, its recheck ran ' + (O.recheck.join(',') || 'nothing'));
  // 5. IDENTITY
  const last = r => r.vis.length ? r.vis[r.vis.length - 1][0] : null;
  // (c)'s identity against the page of before: its LAST visual came from a capture taken later in the boot (the recheck, after
  // the compile and the first frames), the fixed page's at the boot on the settled export. snapshotAt takes every object to
  // the mount's frame through the WORLD (inv(mount.matrixWorld) x object.matrixWorld): with the mount's parents placed
  // elsewhere at the two moments, the same build rounds differently on that round trip. The row prints whether the mount's
  // frame (its parent's world matrix and its own pose, recorded at snapshotAt) differed between the two captures.
  // THE BOUND (A0 23 Dec, from pl-fly-6's evidence - 754 doubles of part pivots and the pilot's hand targets, at most 64 ulp,
  // the largest step 8.9e-16 m - with margin): the same structure, and per value no step past the STRICTER of 1e-12 and
  // 1024 ulps of the value in its own type. (A float32-precision bound was refused: ~1e-7 relative, it would hide real
  // drift.) A mutant keeps it honest: a 1e-9 m error on one pivot must turn the row red. The hand-over's own identity (both
  // on vs off, the record vs the field page's own capture) stays BYTE-identical above
  const dv = (x, y, lx, ly) => { if (last(x) === last(y)) return { same: true }; if (!x.last || !y.last) return null; const R = vdiff(v8.deserialize(x.last), v8.deserialize(y.last));
    console.log('  where the visual that flies differs, ' + lx + ' -> ' + ly + ': structure ' + R.nStruct + ' leaves, numbers ' + R.nNum + ' values, the most ' + R.maxUlps + ' ulp, the largest step ' + R.maxAbs + ', past the bound ' + R.over);
    for (const l of R.struct) console.log('    STRUCTURE ' + l); for (const l of R.overAt) console.log('    PAST THE BOUND ' + l); for (const l of R.top) console.log('    ' + l); return R; };
  dv(A, H, 'both on', 'hand-over off'); const RO = dv(H, O, 'hand-over off', 'both off');
  ok(!!last(A) && last(A) === last(H), '(b) IDENTITY: the visual the field page flies is byte-identical with and without the hand-over (' + last(A) + ' / ' + last(H) + ')');
  const mwH = H.vis.length ? H.vis[H.vis.length - 1][2] : null, mwO = O.vis.length ? O.vis[O.vis.length - 1][2] : null;
  const cause = mwH && mwO ? (mwH === mwO ? 'the mount\'s frame was the SAME at both captures (' + mwH + '): the rounding is not the world round trip' : 'cause: the capture moment - the mount\'s frame differed (' + mwH + ' at the boot on the settled export / ' + mwO + ' at the old page\'s recheck after the compile and first frames), and snapshotAt takes every object through the world (inv(mount.matrixWorld) x matrixWorld), not a summation order in the pose or pivot code') : 'the mount\'s frame not recorded';
  console.log('  (c) ' + cause);
  ok(!!RO && (RO.same || (RO.nStruct === 0 && RO.over === 0)), '(c) IDENTITY: the visual the fixed page flies is the page of before\'s last one, ' + (RO && RO.same ? 'byte-identical' : RO ? 'the same structure (' + RO.nStruct + ' leaves differ), ' + RO.nNum + ' numbers rounded differently, ' + RO.over + ' past the bound (per value the stricter of ' + BOUND_ABS + ' and ' + BOUND_ULPS + ' ulps), the most ' + RO.maxUlps + ' ulp, the largest step ' + RO.maxAbs + '; ' + cause : 'no copy') + ' (' + last(H) + ' / ' + last(O) + ')');
  // THE MUTANT: the page of before's visual with ONE pivot moved by 1e-9 m must fail the same row (and the unmoved copy pass)
  if (H.last && O.last) {
    const mH = v8.deserialize(H.last), mO = v8.deserialize(O.last);
    const pi = (mO.parts || []).findIndex(p => p && Array.isArray(p.pivot) && p.pivot.length >= 1);
    if (pi >= 0) mO.parts[pi].pivot[0] += 1e-9;
    const RM = vdiff(mH, mO);
    ok(pi >= 0 && RM.nStruct === 0 && RM.over >= 1, '(c) SELFTEST: a 1e-9 m error on one pivot (parts.' + pi + '.pivot.0) turns the row red (' + RM.over + ' past the bound: ' + (RM.overAt[0] || 'none') + ')');
    const R0 = vdiff(v8.deserialize(H.last), v8.deserialize(H.last));
    ok(R0.nNum === 0 && R0.nStruct === 0 && R0.over === 0, '(c) SELFTEST: a visual against its own copy has nothing past the bound (' + R0.nNum + ' / ' + R0.nStruct + ')');
  } else ok(false, '(c) SELFTEST: the copies to mutate exist');
  ok(!!recVis && H.vis[0] && recVis === H.vis[0][0], 'IDENTITY: the garage\'s record is the field page\'s own capture (' + recVis + ' / ' + (H.vis[0] && H.vis[0][0]) + ')');
  for (const k of Object.keys(O.st)) ok(A.st[k] === O.st[k] && H.st[k] === O.st[k], 'IDENTITY: ' + k + ' the same (' + [A.st[k], H.st[k], O.st[k]].join(' / ') + ')');
  // 5b. KEY-BEFORE-BODY (FLY_HAND.early; A0 23 Dec): the record taken before the pilot's body lands
  const recBodies = rec && rec.parts ? String(rec.parts.snap).replace(/^.*\|bodies /, '') : null;
  // ON THE SEED (the arms above restore the Cub file, not what the garage committed): its body tank is fitted only once the
  // body lands - before that the aeroplane differs, the early compare must refuse and the old path (the wait, then the take) fly
  ok(A.F.keyFirst === true && !A.F.early && /flown/.test(A.F.earlyWhy || '') && A.F.hit === 1 && !!A.wait && A.wait.waited > 0, 'KBB: on a work in progress whose tank fits only with the body, the early compare REFUSES (the aeroplane differs before the body) and the hit comes after the wait (early ' + A.F.early + ', why ' + A.F.earlyWhy + ', hit ' + A.F.hit + ', wait ' + JSON.stringify(A.wait) + ')');
  const K = await arm('key-first off', { 'flydiy.keyfirst': '0' });
  ok(K.F.on && K.F.keyFirst === false && !K.F.early && K.F.hit === 1, 'KBB: its flag turns it off - the hit comes after the wait, as before (keyFirst ' + K.F.keyFirst + ', early ' + K.F.early + ', hit ' + K.F.hit + ')');
  ok(last(A) === last(K) && last(K) === last(H), 'KBB IDENTITY (seed): the visual that flies is byte-identical - key first / key-first off / the page\'s own capture (' + [last(A), last(K), last(H)].join(' / ') + ')');
  // THE PHONE'S OWN CASE: the field page restores the work in progress the garage committed at Fly
  ok(!!gWip, 'KBB: the garage committed its work in progress at Fly (' + (gWip ? gWip.length + ' chars, ' + (gWip === WIP ? 'the same as the seed' : 'not the seed') : 'none') + ')');
  const CW = { wip: gWip || WIP };
  // what the garage's commit changed in the work in progress (paths, the seed's value -> the committed one)
  if (gWip && gWip !== WIP) { try {
    const out = [], walk = (a, b, p) => { if (out.length > 40) return;
      if (a && b && typeof a === 'object' && typeof b === 'object') { for (const k of new Set(Object.keys(a).concat(Object.keys(b)))) walk(a[k], b[k], p + '.' + k); return; }
      if (JSON.stringify(a) !== JSON.stringify(b)) out.push(p + ': ' + String(JSON.stringify(a)).slice(0, 80) + ' -> ' + String(JSON.stringify(b)).slice(0, 80)); };
    walk(JSON.parse(WIP), JSON.parse(gWip), '');
    console.log('  the garage\'s committed work in progress against the seed: ' + out.length + ' paths differ' + (out.length ? '\n    ' + out.join('\n    ') : ''));
  } catch (e) { console.log('  (the work in progress diff: ' + e.message + ')'); } }
  const CA = await arm('carried, both on', {}, CW), CK = await arm('carried, key-first off', { 'flydiy.keyfirst': '0' }, CW), CH = await arm('carried, hand-over off', { 'flydiy.flyhand': '0' }, CW);
  ok(CA.F.early === true && !!CA.wait && CA.wait.early === true && CA.wait.waited === 0, 'KBB: both on, the hit came BEFORE the body - no seat wait (early ' + CA.F.early + ', ' + (CA.F.earlyWhy || '') + ', compared in ' + CA.F.earlyMs + ' ms, wait ' + JSON.stringify(CA.wait) + ')');
  ok(CA.bodies === recBodies && CA.recheck.length === 0 && CA.vis.length === 1, 'KBB: the body landed after, wears the garage\'s character, and moved no key (bodies ' + CA.bodies + ' / the record ' + recBodies + ', recheck ' + (CA.recheck.join(',') || 'nothing') + ', ' + CA.vis.length + ' visual)');
  ok(CK.F.keyFirst === false && !CK.F.early && CK.F.hit === 1, 'KBB: its flag off on the same page - the hit after the wait, as before (keyFirst ' + CK.F.keyFirst + ', early ' + CK.F.early + ', hit ' + CK.F.hit + ', ' + (CK.F.parts || []).join(',') + ')');
  ok(last(CA) === last(CK) && last(CK) === last(CH), 'KBB IDENTITY: the visual that flies is byte-identical - before the body / after the wait / the page\'s own capture (' + [last(CA), last(CK), last(CH)].join(' / ') + ')');
  for (const k of Object.keys(CH.st)) ok(CA.st[k] === CH.st[k] && CK.st[k] === CH.st[k], 'KBB IDENTITY: ' + k + ' the same (' + [CA.st[k], CK.st[k], CH.st[k]].join(' / ') + ')');
  // another character on the garage's seat (the record's bodies and asset rewritten): a miss, the page's own capture
  { const st = DBS.get('flydiy.flyhand') && DBS.get('flydiy.flyhand').get('snap'), b0 = st && st.get('last');
    let X = null;
    if (b0) { const r = v8.deserialize(b0), ch = recBodies && recBodies.split(',')[0].split(':')[1];
      if (ch) { const other = ch + 'x'; r.parts.snap = r.parts.snap.replace(new RegExp(':' + ch + '(,|$)'), ':' + other + '$1');
        r.parts.crewAssets = String(r.parts.crewAssets).replace(new RegExp('(^|,)' + ch + '='), '$1' + other + '=');
        st.set('last', v8.serialize(r)); X = await arm('carried, another character', {}, CW); } st.set('last', b0); }
    ok(!!X && X.F.hit === 0 && !X.F.early && /snap or bodies/.test(X.F.earlyWhy || '') && X.F.capturedOwn >= 1 && last(X) === last(CH), 'KBB: another character on the garage\'s seat is a MISS - the page captures its own, the same as the hand-over off (' + (X ? 'hit ' + X.F.hit + ', early ' + X.F.early + ', why ' + X.F.earlyWhy + ', own ' + X.F.capturedOwn + ', ' + last(X) + ' / ' + last(CH) : 'no record to rewrite') + ')'); }
  // a character fetch that FAILS at once: no early take (the seat is not on the wire), a miss after, as the page of before
  const FF = await arm('carried, fetch fails at once', {}, Object.assign({ charFail: 'fast', failAt: [] }, CW)), FO = await arm('carried, fetch fails at once, hand-over off', { 'flydiy.flyhand': '0' }, Object.assign({ charFail: 'fast', failAt: [] }, CW));
  // (a retry of the failed file may put the seat back on the wire before the snapshot step: then the early take happens and the
  // second failure leaves the seat undressed - the recheck's own capture, as in the slow case. Either way the end is a miss)
  ok(FF.F.capturedOwn >= 1 && /:-(,|$)/.test(FF.bodies) && (FF.F.hit === 0 || FF.recheck.indexOf('snapshot') >= 0), 'KBB: a fetch that fails at once ends as a MISS - the undressed seat captured on the page (hit ' + FF.F.hit + ', early ' + FF.F.early + ' ' + (FF.F.earlyWhy || '') + ', own ' + FF.F.capturedOwn + ', bodies ' + FF.bodies + ', recheck ' + (FF.recheck.join(',') || 'nothing') + ')');
  const RF = dv(FO, FF, 'failure at once, hand-over off', 'failure at once, key first');
  ok(!!RF && (RF.same || (RF.nStruct === 0 && RF.over === 0)), 'KBB: ...and flies what the page of before flies with that fetch failing, ' + (RF && RF.same ? 'byte-identical' : RF ? RF.nNum + ' numbers rounded differently, ' + RF.over + ' past the bound, the largest step ' + RF.maxAbs + ', structure ' + RF.nStruct : 'no copy') + ' (' + last(FO) + ' / ' + last(FF) + ')');
  // a SLOW fetch that fails after the early take: the seat stays undressed, the key differs from the garage's, the boot's
  // recheck captures the page's own - the page of before's undressed result (its capture taken later: the (c) bound)
  const SF = await arm('carried, fetch fails late', {}, Object.assign({ charFail: 'slow', failAt: [] }, CW)), SO = await arm('carried, fetch fails late, hand-over off', { 'flydiy.flyhand': '0' }, Object.assign({ charFail: 'slow', failAt: [] }, CW));
  ok(SF.F.early === true && SF.F.capturedOwn >= 1 && /-/.test(SF.bodies) && SF.recheck.indexOf('snapshot') >= 0, 'KBB: a fetch that fails AFTER the early take ends as a miss - the recheck takes the page\'s own (early ' + SF.F.early + ', own ' + SF.F.capturedOwn + ', bodies ' + SF.bodies + ', recheck ' + (SF.recheck.join(',') || 'nothing') + ')');
  const RS = dv(SO, SF, 'late failure, hand-over off', 'late failure, key first');
  ok(!!RS && (RS.same || (RS.nStruct === 0 && RS.over === 0)), 'KBB: ...and flies the page of before\'s undressed aeroplane, ' + (RS && RS.same ? 'byte-identical' : RS ? RS.nNum + ' numbers rounded differently, ' + RS.over + ' past the bound, the largest step ' + RS.maxAbs + ', structure ' + RS.nStruct : 'no copy') + ' (' + last(SO) + ' / ' + last(SF) + ')');
  // 6. A CHANGED BUILD meets the garage's record
  const j = JSON.parse(WIP); j.spec.meta = Object.assign({}, j.spec.meta, { reg: 'F-BCUC' });
  ({ P, W, R, vis, wall } = await load({ wip: JSON.stringify(j), session: { 'flydiy.phone.fly': intent } }));
  const C = fh(W);
  console.log('  the changed build: where its inputs first differ ' + JSON.stringify(C.diffAt || null).slice(0, 1200) + '; the garage\'s captures ' + JSON.stringify(C.recWrites || null));
  ok(Array.isArray(C.diffAt) && C.diffAt.some(d => d.p === 'snap' && d.at > 0) && Array.isArray(C.recWrites) && C.recWrites.length >= 1, 'a miss says where its inputs differ and which garage capture it met (diffAt ' + (C.diffAt || []).map(d => d.p + '@' + d.at).join(',') + ', the garage\'s captures ' + (C.recWrites || []).length + ')');
  ok(C.on && C.read === 'found' && C.hit === 0 && C.why === 'inputs differ' && (C.parts || []).indexOf('snap') >= 0, 'a changed build rebuilds (hit ' + C.hit + ', ' + C.why + ', parts ' + (C.parts || []).join(',') + ')');
  // (its visual is its OWN capture: the snapshot ran on the page, not the record - a registration lives in the decal atlas, not
  // in CAGE_VISUAL's geometry, so the digest itself may well equal the record's: pl-fly-3, 9f456d95 both)
  ok(vis.length >= 1 && C.hit === 0 && C.capturedOwn >= 1, 'its visual is its own capture, not the record (' + vis.length + ' set, hit ' + C.hit + ', own captures ' + C.capturedOwn + '; digest ' + (vis.length && vis[vis.length - 1][0]) + ' / the record ' + recVis + ')');
  trips(W, 'field changed');
  try { P.close(); } catch (e) {}
  console.log('GATE FLYHAND: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS'));
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error('_flyhand_check: ' + (e && e.stack || e)); console.log('GATE FLYHAND' + (process.argv.includes('--desktop') ? '-DESKTOP' : '') + ': FAIL (threw)'); process.exit(1); });
