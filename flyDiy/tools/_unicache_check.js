#!/usr/bin/env node
// GATE UNICACHE (PERF-LEAD 15 Dec 2026): src/viewer/uniform_cache.js, ?unicache=1 - an array uniform goes to the card only when it changed.
// The page itself in node (tools/_page_node.js) on a GL that keeps, for every program's every uniform, the last bytes it was handed.
//   node tools/_unicache_check.js              -> "GATE UNICACHE: PASS|FAIL"
//   node tools/_unicache_check.js --selftest   -> a cache that never hears a change must turn row 3 red
// THE ORACLE: at every set of an array uniform, sent or kept, what the program holds must be the bytes three would have sent (flattened here,
// with no regard to the cache). Rows: 1 the switch, off by default; 2 the calls saved; 3 the bytes held, over the taxi, a move, a change of the
// hour and a broken aeroplane; 4 the differ on its own cases; 5 page errors.
'use strict';
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..'), { openPage } = require('./_page_node.js');
const SELF = process.argv.includes('--selftest'), BUILD = 'builds/cessna172r_2026-11-08.json', FL = { 5126: 1, 35664: 2, 35665: 3, 35666: 4, 35674: 4, 35675: 9, 35676: 16 };
let bad = 0; const row = (id, ok, t) => { if (!ok) bad++; console.log('  ' + (ok ? 'ok   ' : 'FAIL ') + id + '  ' + t); };
const flat = v => { if (typeof v[0] === 'number') return Float32Array.from(v); const o = []; for (const q of v) { if (q.elements) o.push(...q.elements); else if (q.isColor) o.push(q.r, q.g, q.b); else { o.push(q.x, q.y); if (q.z !== undefined) o.push(q.z); if (q.w !== undefined) o.push(q.w); } } return Float32Array.from(o); };
(async () => {
  console.log('GATE UNICACHE - ?unicache=1: an array uniform only when it changed, every program holding what three would have sent (the page in node)');
  const held = new Map(); let sends = 0;
  const glWrap = gl => new Proxy(gl, { get(t, k) { const f = t[k]; if (typeof f !== 'function' || !/^uniform(Matrix)?\d?f?v?|^uniform/.test(String(k))) return f;
    return function (loc, a, b) { if (loc) { sends++; const v = /^uniformMatrix/.test(k) ? b : a; if (v && typeof v === 'object') { let h = held.get(loc); if (!h || h.length < v.length) { const n = new Float32Array(v.length).fill(NaN); if (h) n.set(h); held.set(loc, h = n); } h.set(v); } } return f.apply(t, arguments); }; } });
  const open = async query => openPage({ quiet: true, storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, BUILD), 'utf8') }, query, glWrap, hooks: { afterScript(n, P) { if (n === 'src/viewer/gfx_settings.js') P.win.GFX.set('preset', 'retro');
    // THE BUILT PAGE'S ORDER: the world's files run AFTER app.js has made its renderer (dev.html runs them before; the first browser run of
    // 15 Dec hooked nothing and read as 'no gain') - so the file is taken away before app.js and run again after it
    if (n === 'src/viewer/app.js') { const w = P.win; new Function('window', 'location', fs.readFileSync(path.join(ROOT, 'src/viewer/uniform_cache.js'), 'utf8'))(w, w.location); } },
    beforeScript(n, P) { if (n === 'src/viewer/app.js') P.win.UNI_CACHE = undefined; } } });
  const P = await open('unicache=1'), W = P.win, U = W.UNI_CACHE;
  // the oracle round every cached set: set on the instance after the module wrapped it
  const st = { n: 0, wrong: [], deaf: 0 }, R = W.FLYDIY_RENDERER; const hook = () => { for (const p of R.info.programs) { if (p.__oracle || !p.uniHeard || Object.prototype.hasOwnProperty.call(p, '__skip')) continue; const u = p.__u || null; if (!u) continue; } };
  const seen = new WeakSet(), name = new Map(); const arm = p => { if (seen.has(p)) return; seen.add(p); const g = p.getUniforms; p.getUniforms = function () { const u = g.call(p); if (!u || !u.seq) return u; const go = x => { if (x.seq) { x.seq.forEach(go); return; } if (!x.uniCache || x.__o) return; x.__o = true; const s = x.setValue, w = FL[x.type];
      let last = null; x.setValue = function (gl, v, t) { if (SELF && last) v = last; else if (SELF) last = v && v.length ? Array.from(v, q => q && q.clone ? q.clone() : q) : null; s.call(this, gl, v, t); st.n++; const want = flat(arguments[1]), h = held.get(this.addr); let ok = !!h; const m = Math.min(want.length, this.size * w); for (let i = 0; ok && i < m; i++) if (h[i] !== want[i] && !(h[i] !== h[i] && want[i] !== want[i])) ok = false; if (!ok && st.wrong.length < 400) st.wrong.push(this.id); }; }; go(u); p.getUniforms = g; return u; }; };
  for (const p of R.info.programs) arm(p); const L = R.info.programs, push0 = L.push; L.push = function (...a) { const r = push0.apply(this, a); a.forEach(arm); return r; };
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000); W.document.getElementById('bGo').click();
  await P.until(() => { const T = W.FLYDIY_TRIPS, t = T && T[T.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); }, 900000);
  await P.frames(200);
  const count = async () => { sends = 0; const k0 = U.stats.kept; await P.frames(20); return [Math.round(sends / 20), Math.round((U.stats.kept - k0) / 20)]; };
  row('1', U && U.stats.on && U.stats.arrays > 100, 'the switch on, the file run after the renderer is made: ' + (U && U.stats.arrays) + ' arrays in ' + (U && U.stats.seen) + ' programs');
  const on = await count(); U.set(false); const off = await count(); U.set(true); await P.frames(30); const on2 = await count();
  row('2', off[0] - on[0] > 500 && Math.abs(on2[0] - on[0]) < 0.05 * off[0], 'uniform calls a frame: ' + off[0] + ' off, ' + on[0] + ' and ' + on2[0] + ' on (' + on[1] + ' kept back)');
  const FP = W.FLIGHT_PROBE, w = FP.world(); await FP.place({ at: [600, w.terrainH(600, -300) + 60, -300] }); await P.frames(120);
  try { W.DAY_CLOCK.preset('evening'); } catch (e) {} await P.frames(90); try { W.DAY_CLOCK.preset('afternoon'); } catch (e) {} await P.frames(60);
  const sim = FP.sim && FP.sim(); let broke = false; try { if (sim && sim.damage && sim.breakAt) { sim.breakAt(0); broke = true; } } catch (e) {} await P.frames(60);
  const by = {}; for (const k of st.wrong) by[k] = (by[k] || 0) + 1;
  row('3', st.n > 5000 && !st.wrong.length, st.n + ' sets of cached arrays, each program holding what three would have sent' + (st.wrong.length ? ': WRONG ' + JSON.stringify(by).slice(0, 300) : '') + ' (the taxi, a move, two hours' + (broke ? ', a break' : '') + ')');
  { const d = U.differs, c = new Float32Array(8).fill(NaN), q = [{ x: 1, y: 2, z: 3, w: 4 }, { x: 5, y: 6, z: 7, w: 8 }]; const t = [d(c, q, 4), d(c, q, 4)]; q[1].w = 9; t.push(d(c, q, 4), d(c, q, 4)); t.push(d(c, [q[0]], 4), d(c, Float32Array.from([1, 2, 3, 4, 5, 6, 7, 9]), 4), d(c, Float32Array.from([1, 2, 3, 4, 5, 6, 7, 0.1]), 4), d(c, Float32Array.from([1, 2, 3, 4, 5, 6, 7, 0.1]), 4));
    row('4', t.join() === 'true,false,true,false,false,false,true,false', 'the differ: first, same, one float changed, same, a shorter array, numbers for vectors, 0.1 through a float: ' + t.join(' ')); }
  const E = (P.errors || []).map(e => String((e && e.message) || e)), other = E.filter(e => !/^impostor bake: .* sheet EMPTY/.test(e));   // (node's GL reads no pixels back: every impostor sheet is empty there, on any build)
  row('5', !other.length, 'page errors: ' + (other.length ? other.length + ' - ' + other.slice(0, 3).join(' ; ').slice(0, 300) : 'none') + ' (and ' + (E.length - other.length) + ' empty impostor sheets, the node page\'s own)');
  console.log('GATE UNICACHE: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS')); process.exit(SELF ? (bad ? 0 : 1) : bad ? 1 : 0);
})().catch(e => { console.log('GATE UNICACHE: FAIL ' + (e && e.stack)); process.exit(1); });
