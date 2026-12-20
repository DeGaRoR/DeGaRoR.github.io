#!/usr/bin/env node
// strip_pair.js - ONE CUT OF THE PAVEMENT PROGRAM, OFF AND ON IN ONE PAGE (PERF-LEAD, 20 Dec 2026): ?pavcuts=live holds both, window.PAV_CUTS.<cut>
// switches them without a compile, so the two sides have the same world, the same trees and the same eye. Per view:
//   pictures  on, off, on again at a held frame: the pixels that differ by 1 / 2 / 8 of 255 and the largest (on against on again is the floor)
//   --time    (the card only) the 30 lock off, rounds of on / off (the order turned each round) and once a round the pavement plain white (PAVTEST t3u:
//             what its whole program costs there); the card's time by the flight log (?recgpu=pass), read by the script's own table
//   node tools/perf/strip_pair.js --out <dir> [--cut once] [--strips w15,w7,HOME] [--size 5120x1440] [--q gfx=gamer] [--time] [--rounds 4] [--secs 3] [--nopics] [--soft] [--cap 1500]
//        [--views low,orbit,edge]  (default: all; 'apron' is HOME's alone: round the stand)
//        [--arms]  (on the orbit views; with --time: what each part of the program costs - the sets, the passes, the relief, the small noises - taken out one at a time by a
//                  uniform of this rig's own; pictures of another strip, never a candidate)
//        [--lit]  (no cut: what the surface costs against what lies in its place - 'shipped'; 'flatlit' a plain colour still lit and shadowed; 'flat' plain white unlit;
//                  'ground' the island ground's own material on the strip's mesh; 'gone' the strip not drawn. Any build: it needs no PAV_CUTS)
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const OUT = path.resolve(opt('out', 'strip_pair')), SOFT = argv.includes('--soft'), TIME = argv.includes('--time'), CUT = opt('cut', 'once'), ROUNDS = +opt('rounds', 4), SECS = +opt('secs', 3);
fs.mkdirSync(OUT, { recursive: true }); const sleep = ms => new Promise(r => setTimeout(r, ms)), T0 = Date.now(), log = (...a) => console.log(((Date.now() - T0) / 1000).toFixed(0) + ' s', ...a);
// a PNG Buffer (8 bit RGB or RGBA, no interlace: what the rig writes) to its bytes
function png(b) {
  let p = 8, w = 0, h = 0, ch = 4; const id = [];
  while (p < b.length) { const n = b.readUInt32BE(p), t = b.toString('latin1', p + 4, p + 8), d = b.subarray(p + 8, p + 8 + n); if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); if (d[8] !== 8 || d[12]) throw new Error('png kind'); ch = { 2: 3, 6: 4 }[d[9]]; } if (t === 'IDAT') id.push(d); p += n + 12; }
  const r = zlib.inflateSync(Buffer.concat(id)), s = w * ch, o = Buffer.alloc(s * h);
  for (let y = 0; y < h; y++) { const f = r[y * (s + 1)], q = y * (s + 1) + 1; for (let i = 0; i < s; i++) { const a = i >= ch ? o[y * s + i - ch] : 0, u = y ? o[(y - 1) * s + i] : 0, c = y && i >= ch ? o[(y - 1) * s + i - ch] : 0; let v = r[q + i];
    if (f === 1) v += a; else if (f === 2) v += u; else if (f === 3) v += (a + u) >> 1; else if (f === 4) { const k = a + u - c, pa = Math.abs(k - a), pb = Math.abs(k - u), pc = Math.abs(k - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? u : c; } o[y * s + i] = v; } }
  return { w, h, ch, o };
}
const cmp = (A, B) => { const a = png(A), b = png(B); if (a.w !== b.w || a.h !== b.h) return 'sizes differ'; let n1 = 0, n2 = 0, n8 = 0, mx = 0; const N = a.w * a.h; for (let i = 0; i < N; i++) { let m = 0; for (let k = 0; k < 3; k++) m = Math.max(m, Math.abs(a.o[i * a.ch + k] - b.o[i * b.ch + k])); if (m) n1++; if (m > 2) n2++; if (m > 8) n8++; if (m > mx) mx = m; }
  return { over0: n1, over2: n2, over8: n8, max: mx, of: N }; };
// the parts, as a uniform in the table's program (one compile for all of them); an anchor that is gone is an error
const ARMS = argv.includes('--arms') ? ['sets', 'passes', 'relief', 'noise'] : [];
const ARM = `(async () => { const m = PAVEMENT.tableMat(THREE), U = window.__ARM = { value: 0 }, ob = m.onBeforeCompile, ck = m.customProgramCacheKey; let err = null;
  m.onBeforeCompile = function (sh, r) { ob.call(this, sh, r); let s = sh.fragmentShader; const E = (a, b) => { if (s.split(a).length !== 2) err = a; s = s.replace(a, b); };
    E('Smp pvSet(int slot, vec2 uv) {', 'Smp pvSet(int slot, vec2 uv) { if (uPavArm == 1.0) { Smp k; k.c = vec4(0.35, 0.3, 0.25, 0.5); k.n = vec4(0.0, 0.0, 0.0, 0.8); return k; }');
    E('if (fk >= uRoad.x) continue;', 'if (fk >= uRoad.x || uPavArm == 2.0) continue;');
    E('float pvRelief(float u, float v, float halfW, float len, vec4 holes) {', 'float pvRelief(float u, float v, float halfW, float len, vec4 holes) { if (uPavArm == 3.0) return 0.0;');
    E('float pvNoise(vec2 p) {', 'uniform float uPavArm;\\nfloat pvNoise(vec2 p) { if (uPavArm == 4.0) return 0.5;'); sh.fragmentShader = s; sh.uniforms.uPavArm = U; };
  m.customProgramCacheKey = function () { return ck.call(this) + ':arms'; }; m.needsUpdate = true; await new Promise(r => setTimeout(r, 1000)); return err; })()`;
// one view's windows, read in the page as soon as they are done (20 Dec: the first card run met its cap and lost every millisecond)
const READ = v => `(() => { const F = JSON.parse(FLIGHT_REC.rec.logParts().join('')), f = F.frames, E = F.events.filter(e => e[1] === 'absweep').map(e => [e[0], JSON.parse(e[3])]), out = {}, q = (a, k) => a.length ? +a[Math.floor((a.length - 1) * k)].toFixed(2) : null;
  for (const s of E) if (s[1].phase === 'start' && s[1].cond.indexOf('${v} | ') === 0) { const e = E.find(x => x[0] > s[0] && x[1].phase === 'end' && x[1].cond === s[1].cond); if (!e) continue; const g = [], d = [], w = []; for (let i = 0; i < f.t.length; i++) if (f.t[i] >= s[0] && f.t[i] <= e[0]) { if (Number.isFinite(f.gpu[i])) g.push(f.gpu[i]); d.push(f.dt[i]); w.push((f.fill ? f.fill[i] || 0 : 0) + (f.cover ? f.cover[i] || 0 : 0)); }
    const c = s[1].cond.split(' | ')[1].split(' ')[0]; g.sort((a, b) => a - b); d.sort((a, b) => a - b); (out[c] = out[c] || []).push([q(g, .5), q(g, .95), q(d, .5), g.length, +(w.reduce((a, b) => a + b, 0) / Math.max(1, w.length)).toFixed(2)]); } return out; })()`;
// --lit: each stand-in material made once (PAVTEST) and kept, so a round never compiles; LIT(name) puts it on every pavement mesh
const LITS = ['shipped', 'flatlit', 'flat', 'ground', 'gone'];
const LITUP = `(async () => { let S = FLIGHT_PROBE.model().grp; while (S.parent) S = S.parent; const of = m => String(m && m.userData && m.userData.progOwner || ''), K = window.__LIT = { by: {}, on: 'shipped' }, wait = ms => new Promise(r => setTimeout(r, ms));
  const before = new Map(); S.traverse(o => { if (o.isMesh) before.set(o, o.material); }); let meshes = null; const said = {};
  for (const [n, t] of [['flat', 't3u'], ['flatlit', 't3'], ['ground', 't2b']]) { PAVTEST(t); let L = []; for (let k = 0; k < 16 && !L.length; k++) { await wait(500); S.traverse(o => { if (o.isMesh && before.get(o) && o.material !== before.get(o)) L.push(o); }); } if (!L.length) return 'no mesh took ' + t + ' (PAVTEST says ' + PAVTEST(t) + ')'; K.by[n] = L[0].material; K.by[n].dispose = () => {}; if (!meshes) meshes = L; said[n] = L.length; await wait(1500); }
  PAVTEST('t0'); await wait(300); K.m = meshes.map(o => [o, o.material]); window.LIT = n => { for (const [o, m] of K.m) { o.material = K.by[n] || m; o.layers.mask = n === 'gone' ? 0 : 1; } K.on = n; return K.m.length; };
  return JSON.stringify(said) + ' masks ' + [...new Set(meshes.map(o => o.layers.mask))]; })()`;
// the forest round the eye whole before anything counts (A0 20 Dec: for 3-4 minutes after a load the planting takes 4 ms of EVERY frame, then none): prewarm does it at once, and it must then stay
// done over 30 drawn frames. What it had left to do is said; the windows carry the fill's own ms, so a window it worked in shows
const GROWN = async (rig, e) => { const t = Date.now(); let r = null, k = 0; for (; k < 400; k++) { r = await rig.J('(() => { if (!window.TREE_FILL || !TREE_FILL.prewarm) return { busy: false, none: true }; return TREE_FILL.prewarm([' + e.slice(0, 3).join(',') + '], { budgetMs: 400 }); })()'); if (!r.busy && r.trees !== 'pending') { await rig.frames(30); const s = await rig.J('window.TREE_FILL && TREE_FILL.stat ? TREE_FILL.stat() : null'); if (!s || !s.busy) break; } else await rig.frames(1); }
  return { slices: k, s: Math.round((Date.now() - t) / 100) / 10, queued: r && r.queued, done: k < 400 }; };
const VIEWS = `(() => { const w = FLIGHT_PROBE.world(), out = []; const H = (x, z) => { let h = w.terrainH(x, z); try { const s = w.waterH(x, z); if (Number.isFinite(s)) h = Math.max(h, s); } catch (e) {} return h; };
  for (const id of ${JSON.stringify(opt('strips', 'w15,w7,HOME').split(','))}) { const B = w.aerodromes.find(a => a.id === id); if (!B) { out.push({ n: id, miss: 1 }); continue; } const c = Math.cos(B.hdg), s = Math.sin(B.hdg), L = B.len / 2;
    const P = (u, v) => [B.x + c * u - s * v, B.z + s * u + c * v], at = P(-L + 60, 0); const look = (n, a, up, b, tup) => { const ey = H(...a) + up, dx = b[0] - a[0], dz = b[1] - a[1]; out.push({ n: id + '_' + n, id, at: [at[0], H(...at) + 2, at[1]], hdg: B.hdg, e: [a[0], ey, a[1], Math.atan2(dx, -dz), Math.atan2(H(...b) + tup - ey, Math.hypot(dx, dz))] }); };
    look('low', P(-L + 40, 0), 2, P(50, 0), 0); look('orbit', P(-L + 52, 14), 4, P(-L + 66, 0), 1); look('orbit2', P(-L + 120, -10), 6, P(-L + 60, 2), 1); look('down', P(-L + 80, 0), 12, P(-L + 92, 1), 0); look('edge', P(0, B.wid / 2 + 5), 1.8, P(18, 0), 0); look('final', P(-L - 250, 0), 30, P(-L + 60, 0), 0); }
  { const g = FLIGHT_PROBE.sim().cgPos(), B = w.aerodromes.find(a => a.id === 'HOME'); if (B && window.__STAND === undefined) window.__STAND = [g[0], g[2]]; const q = window.__STAND; if (q && out.some(p => p.id === 'HOME')) { const a = [q[0] - 14, q[1] - 6], b = [q[0] + 20, q[1] + 10], ey = H(...a) + 3, dx = b[0] - a[0], dz = b[1] - a[1]; out.push({ n: 'HOME_apron', id: 'HOME apron', at: [q[0], H(...q) + 2, q[1]], hdg: 0, e: [a[0], ey, a[1], Math.atan2(dx, -dz), Math.atan2(H(...b) - ey, Math.hypot(dx, dz))] }); } }
  const V = ${JSON.stringify(opt('views', '').split(',').filter(Boolean))}; return V.length ? out.filter(p => p.miss || V.includes(p.n.replace(/^.*_/, ''))) : out; })()`;
(async () => {
  let code = 0, rig = null; const SET = v => argv.includes('--lit') ? '1' : `(() => { PAV_CUTS.${CUT}.set(${v}); return PAV_CUTS.${CUT}.stats; })()`, ev = (ph, c) => rig.J(`(() => { FLIGHT_REC.event('absweep', null, ${JSON.stringify(JSON.stringify({ phase: ph, cond: c }))}); return 1; })()`);
  try {
    const LIT = argv.includes('--lit'); const q = opt('q', 'gfx=gamer') + (LIT ? '' : '&pavcuts=live&pave=new') + (TIME ? '&pace=1&recgpu=pass' : '');
    rig = await require('../page_rig.js').start({ cap: +opt('cap', 1500), boot: +opt('boot', 900), headed: !SOFT, soft: SOFT, needGpu: !SOFT, q, size: opt('size', '5120x1440'), page: 'index.html', name: 'strip_pair' });
    await rig.fly(); await rig.frames(60); await rig.pause(); await rig.ev("(() => { try { DAY_CLOCK.preset('afternoon'); DAY_CLOCK.rate(0); } catch (e) {} return 1; })()");
    log('switch', JSON.stringify(await rig.J(SET(true))), 'pave', JSON.stringify(await rig.J("({ detail: PAVEMENT.detail ? PAVEMENT.detail() : null, gfx: GFX.get() })")).slice(0, 700));
    if (TIME) await rig.J("(() => { const C = FLYDIY_PACE; if (C.steady) C.steady(false); C.set('off'); return 1; })()");
    if (ARMS.length) { const e = await rig.J(ARM); if (e) { log('NO PARTS TIMED: an anchor is gone: ' + e); ARMS.length = 0; } await rig.frames(60); log('arms in', JSON.stringify(await rig.J('window.__ARM.value'))); }
    if (LIT) { const su = await rig.J(LITUP); log('stand-ins', su); if (!/^\{/.test(String(su))) { log('FAILED: the stand-ins did not take'); await rig.close(); process.exit(4); } for (const n of LITS) { await rig.J("LIT('" + n + "')"); await rig.frames(60); if (!argv.includes('--nopics')) fs.writeFileSync(path.join(OUT, 'stand_' + n + '.png'), await rig.grab()); } await rig.J("LIT('shipped')"); }
    let last = null;
    const all = await rig.J(VIEWS); if (TIME) for (const p of all.filter(q => /_orbit$/.test(q.n) && ARMS.length)) all.push(Object.assign({}, p, { n: p.n + '_parts', parts: 1 }));   // (the parts last: the clock may cut them)
    for (const p of all) {
      if (p.miss) { log(p.n, 'NO SUCH STRIP'); code = 3; continue; }
      if (p.id !== last) { await rig.J(`(async () => { await FLIGHT_PROBE.place({ at: ${JSON.stringify(p.at)}, zeroV: true }); return 1; })()`); last = p.id; await rig.eye(...p.e); await sleep(SOFT ? 20000 : 9000); }
      await rig.eye(...p.e); await rig.frames(60); { const g = await GROWN(rig, p.e); log(p.n, 'the planting', JSON.stringify(g)); }
      if (!argv.includes('--nopics') && !p.parts) { const G = {}; for (const [k, v] of [['on', true], ['off', false], ['on2', true]]) { await rig.J(SET(v)); await rig.frames(20); G[k] = await rig.grab(); }
      fs.writeFileSync(path.join(OUT, p.n + '_on.png'), G.on); fs.writeFileSync(path.join(OUT, p.n + '_off.png'), G.off);
      log(p.n, 'on/off', JSON.stringify(cmp(G.on, G.off)), '| on/on again', JSON.stringify(cmp(G.on, G.on2))); }
      if (LIT) { const V = {}; if (!argv.includes('--nopics')) for (const n of LITS) { await rig.J("LIT('" + n + "')"); await rig.frames(20); fs.writeFileSync(path.join(OUT, p.n + '_' + n + '.png'), await rig.grab()); }
        for (let r = 0; r < (TIME ? ROUNDS : 0); r++) for (const n of r & 1 ? LITS.slice().reverse() : LITS) { await rig.J("LIT('" + n + "')"); await sleep(900); await ev('start', p.n + ' | ' + n + ' ' + r); await sleep(SECS * 1000); await ev('end', p.n + ' | ' + n + ' ' + r); }
        await rig.J("LIT('shipped')"); if (!TIME) { log(p.n, 'pictures'); continue; }
        await sleep(1500); const T = await rig.J(READ(p.n)); fs.appendFileSync(path.join(OUT, 'times.jsonl'), JSON.stringify({ view: p.n, T }) + '\n');
        const md = k => { const a = (T[k] || []).map(x => x[0]).filter(Number.isFinite).sort((x, y) => x - y); return a.length ? (a[(a.length - 1) >> 1] + a[a.length >> 1]) / 2 : NaN; };
        log(p.n.padEnd(12), 'card ms |', LITS.map(n => n + ' ' + (T[n] || []).map(x => x[0]).join(' ')).join(' | '), '|| its surface over flatlit', (md('shipped') - md('flatlit')).toFixed(2), '| light on flat', (md('flatlit') - md('flat')).toFixed(2), '| over the ground', (md('shipped') - md('ground')).toFixed(2), '| over nothing', (md('shipped') - md('gone')).toFixed(2), '| p95 shipped', (T.shipped || []).map(x => x[1]).join(' '), '| planting ms a frame, worst window', Math.max(0, ...Object.values(T).flat().map(x => x[4] || 0))); continue; }
      if (TIME) { const one = async (c, s) => { await sleep(700); await ev('start', p.n + ' | ' + c); await sleep(s * 1000); await ev('end', p.n + ' | ' + c); };
        for (let r = 0; r < ROUNDS; r++) { for (const v of r & 1 ? [false, true] : [true, false]) { if (p.parts && v) continue; await rig.J(SET(v)); await one((v ? 'on' : 'off') + ' ' + r, SECS); } for (const [i, a] of ARMS.entries()) if (p.parts) { await rig.J(SET(false)); await rig.J('window.__ARM.value = ' + (i + 1)); await one('-' + a + ' ' + r, SECS); await rig.J('window.__ARM.value = 0'); }
          if (r < 2 && !p.parts) { await rig.J("(() => { PAVTEST('t3u'); return 1; })()"); await rig.frames(30); await one('white ' + r, SECS); await rig.J("(() => { PAVTEST('t0'); return 1; })()"); await rig.frames(30); } }
        await sleep(1500); const T = await rig.J(READ(p.n)); fs.appendFileSync(path.join(OUT, 'times.jsonl'), JSON.stringify({ view: p.n, T }) + '\n');
        const m = k => (T[k] || []).map(x => x[0]).join(' '), md = k => { const a = (T[k] || []).map(x => x[0]).filter(Number.isFinite).sort((x, y) => x - y); return a.length ? (a[(a.length - 1) >> 1] + a[a.length >> 1]) / 2 : NaN; };
        log(p.n.padEnd(12), 'card ms | off', m('off'), '| on', m('on'), '| white', m('white'), '|| off - on', (md('off') - md('on')).toFixed(2), '| whole program', (md('off') - md('white')).toFixed(2), '|', ARMS.map(a => a + ' ' + (md('off') - md('-' + a)).toFixed(2)).join(' '), '| p95 off', (T.off || []).map(x => x[1]).join(' '), 'on', (T.on || []).map(x => x[1]).join(' '), '| frames a window', (T.on || []).map(x => x[3]).join(' ')); }
    }
    if (ARMS.length) log('the programs say', JSON.stringify(await rig.J("(FLIGHT_PROBE.renderer().info.programs || []).filter(p => /pavement:T/.test(String(p.cacheKey))).map(p => ({ ok: p.diagnostics ? p.diagnostics.runnable : true, log: p.diagnostics ? String(p.diagnostics.fragmentShader && p.diagnostics.fragmentShader.log || p.diagnostics.programLog).slice(0, 300) : '' }))")));
    log('errors', JSON.stringify(rig.errors || []).slice(0, 800));
  } catch (e) { code = 1; log('FAILED', e && e.stack); }
  if (rig) await rig.close(); process.exit(code);
})();
