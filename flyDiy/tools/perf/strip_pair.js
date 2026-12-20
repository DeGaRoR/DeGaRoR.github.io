#!/usr/bin/env node
// strip_pair.js - ONE CUT OF THE PAVEMENT PROGRAM, OFF AND ON IN ONE PAGE (PERF-LEAD, 20 Dec 2026): ?pavcuts=live holds both, window.PAV_CUTS.<cut>
// switches them without a compile, so the two sides have the same world, the same trees and the same eye. Per view:
//   pictures  on, off, on again at a held frame: the pixels that differ by 1 / 2 / 8 of 255 and the largest (on against on again is the floor)
//   --time    (the card only) the 30 lock off, rounds of on / off (the order turned each round) and once a round the pavement plain white (PAVTEST t3u:
//             what its whole program costs there); the card's time by the flight log (?recgpu=pass), read by the script's own table
//   node tools/perf/strip_pair.js --out <dir> [--cut once] [--strips w15,w7,HOME] [--size 5120x1440] [--q gfx=gamer] [--time] [--rounds 4] [--secs 3] [--soft] [--cap 1500]
//        [--views low,orbit,edge]  (default: all; 'apron' is HOME's alone: round the stand)
//        [--arms]  (on the orbit views; with --time: what each part of the program costs - the sets, the passes, the relief, the small noises - taken out one at a time by a
//                  uniform of this rig's own; pictures of another strip, never a candidate)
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
const VIEWS = `(() => { const w = FLIGHT_PROBE.world(), out = []; const H = (x, z) => { let h = w.terrainH(x, z); try { const s = w.waterH(x, z); if (Number.isFinite(s)) h = Math.max(h, s); } catch (e) {} return h; };
  for (const id of ${JSON.stringify(opt('strips', 'w15,w7,HOME').split(','))}) { const B = w.aerodromes.find(a => a.id === id); if (!B) { out.push({ n: id, miss: 1 }); continue; } const c = Math.cos(B.hdg), s = Math.sin(B.hdg), L = B.len / 2;
    const P = (u, v) => [B.x + c * u - s * v, B.z + s * u + c * v], at = P(-L + 60, 0); const look = (n, a, up, b, tup) => { const ey = H(...a) + up, dx = b[0] - a[0], dz = b[1] - a[1]; out.push({ n: id + '_' + n, id, at: [at[0], H(...at) + 2, at[1]], hdg: B.hdg, e: [a[0], ey, a[1], Math.atan2(dx, -dz), Math.atan2(H(...b) + tup - ey, Math.hypot(dx, dz))] }); };
    look('low', P(-L + 40, 0), 2, P(50, 0), 0); look('orbit', P(-L + 52, 14), 4, P(-L + 66, 0), 1); look('orbit2', P(-L + 120, -10), 6, P(-L + 60, 2), 1); look('down', P(-L + 80, 0), 12, P(-L + 92, 1), 0); look('edge', P(0, B.wid / 2 + 5), 1.8, P(18, 0), 0); look('final', P(-L - 250, 0), 30, P(-L + 60, 0), 0); }
  { const g = FLIGHT_PROBE.sim().cgPos(), B = w.aerodromes.find(a => a.id === 'HOME'); if (B && window.__STAND === undefined) window.__STAND = [g[0], g[2]]; const q = window.__STAND; if (q && out.some(p => p.id === 'HOME')) { const a = [q[0] - 14, q[1] - 6], b = [q[0] + 20, q[1] + 10], ey = H(...a) + 3, dx = b[0] - a[0], dz = b[1] - a[1]; out.push({ n: 'HOME_apron', id: 'HOME apron', at: [q[0], H(...q) + 2, q[1]], hdg: 0, e: [a[0], ey, a[1], Math.atan2(dx, -dz), Math.atan2(H(...b) - ey, Math.hypot(dx, dz))] }); } }
  const V = ${JSON.stringify(opt('views', '').split(',').filter(Boolean))}; return V.length ? out.filter(p => p.miss || V.includes(p.n.replace(/^.*_/, ''))) : out; })()`;
(async () => {
  let code = 0, rig = null; const SET = v => `(() => { PAV_CUTS.${CUT}.set(${v}); return PAV_CUTS.${CUT}.stats; })()`, ev = (ph, c) => rig.J(`(() => { FLIGHT_REC.event('absweep', null, ${JSON.stringify(JSON.stringify({ phase: ph, cond: c }))}); return 1; })()`);
  try {
    const q = opt('q', 'gfx=gamer') + '&pavcuts=live&pave=new' + (TIME ? '&pace=1&recgpu=pass' : '');
    rig = await require('../page_rig.js').start({ cap: +opt('cap', 1500), boot: +opt('boot', 900), headed: !SOFT, soft: SOFT, needGpu: !SOFT, q, size: opt('size', '5120x1440'), page: 'index.html', name: 'strip_pair' });
    await rig.fly(); await rig.frames(60); await rig.pause(); await rig.ev("(() => { try { DAY_CLOCK.preset('afternoon'); DAY_CLOCK.rate(0); } catch (e) {} return 1; })()");
    log('switch', JSON.stringify(await rig.J(SET(true))), 'pave', JSON.stringify(await rig.J("({ detail: PAVEMENT.detail ? PAVEMENT.detail() : null, gfx: GFX.get() })")).slice(0, 700));
    if (TIME) await rig.J("(() => { const C = FLYDIY_PACE; if (C.steady) C.steady(false); C.set('off'); return 1; })()");
    if (ARMS.length) { const e = await rig.J(ARM); if (e) { log('NO PARTS TIMED: an anchor is gone: ' + e); ARMS.length = 0; } await rig.frames(60); log('arms in', JSON.stringify(await rig.J('window.__ARM.value'))); }
    let last = null;
    for (const p of await rig.J(VIEWS)) {
      if (p.miss) { log(p.n, 'NO SUCH STRIP'); code = 3; continue; }
      if (p.id !== last) { await rig.J(`(async () => { await FLIGHT_PROBE.place({ at: ${JSON.stringify(p.at)}, zeroV: true }); return 1; })()`); last = p.id; await rig.eye(...p.e); await sleep(SOFT ? 20000 : 9000); }
      await rig.eye(...p.e); await rig.frames(60);
      const G = {}; for (const [k, v] of [['on', true], ['off', false], ['on2', true]]) { await rig.J(SET(v)); await rig.frames(20); G[k] = await rig.grab(); }
      fs.writeFileSync(path.join(OUT, p.n + '_on.png'), G.on); fs.writeFileSync(path.join(OUT, p.n + '_off.png'), G.off);
      log(p.n, 'on/off', JSON.stringify(cmp(G.on, G.off)), '| on/on again', JSON.stringify(cmp(G.on, G.on2)));
      if (TIME) { const one = async (c, s) => { await sleep(700); await ev('start', p.n + ' | ' + c); await sleep(s * 1000); await ev('end', p.n + ' | ' + c); };
        for (let r = 0; r < ROUNDS; r++) { for (const v of r & 1 ? [false, true] : [true, false]) { await rig.J(SET(v)); await one((v ? 'on' : 'off') + ' ' + r, SECS); } for (const [i, a] of ARMS.entries()) if (r < 2 && /_orbit$/.test(p.n)) { await rig.J(SET(false)); await rig.J('window.__ARM.value = ' + (i + 1)); await one('-' + a + ' ' + r, SECS); await rig.J('window.__ARM.value = 0'); }
          if (r < 2) { await rig.J("(() => { PAVTEST('t3u'); return 1; })()"); await rig.frames(30); await one('white ' + r, SECS); await rig.J("(() => { PAVTEST('t0'); return 1; })()"); await rig.frames(30); } } }
    }
    if (ARMS.length) log('the programs say', JSON.stringify(await rig.J("(FLIGHT_PROBE.renderer().info.programs || []).filter(p => /pavement:T/.test(String(p.cacheKey))).map(p => ({ ok: p.diagnostics ? p.diagnostics.runnable : true, log: p.diagnostics ? String(p.diagnostics.fragmentShader && p.diagnostics.fragmentShader.log || p.diagnostics.programLog).slice(0, 300) : '' }))")));
    if (TIME) { const txt = await rig.J("(FLIGHT_REC.rec && FLIGHT_REC.rec.logParts ? FLIGHT_REC.rec.logParts().join('') : '')"); fs.writeFileSync(path.join(OUT, 'strip_pair.flightlog.json'), txt);
      const F = JSON.parse(txt), f = F.frames, E = F.events.filter(e => e[1] === 'absweep').map(e => [e[0], JSON.parse(e[3])]), qn = (a, k) => { a = a.filter(Number.isFinite).sort((x, y) => x - y); return a.length ? a[Math.floor((a.length - 1) * k)] : NaN; }, T = {};
      for (const s of E) if (s[1].phase === 'start') { const e = E.find(x => x[0] > s[0] && x[1].phase === 'end' && x[1].cond === s[1].cond), [v, c] = s[1].cond.split(' | '), a = []; if (!e) continue; for (let i = 0; i < f.t.length; i++) if (f.t[i] >= s[0] && f.t[i] <= e[0]) a.push(f.gpu[i]); ((T[v] = T[v] || {})[c.split(' ')[0]] = T[v][c.split(' ')[0]] || []).push([qn(a, .5), qn(a, .95)]); }
      for (const v in T) { const m = k => (T[v][k] || []).map(x => x[0].toFixed(1)).join(' '), md = k => qn((T[v][k] || []).map(x => x[0]), .5); log(v.padEnd(14), 'card ms, medians | off', m('off'), '| on', m('on'), '| white', m('white'), '|| off - on', (md('off') - md('on')).toFixed(2), 'whole program', (md('on') - md('white')).toFixed(2), ARMS.map(a => a + ' ' + (md('off') - md('-' + a)).toFixed(2)).join(' '), '| p95 off', (T[v].off || []).map(x => x[1].toFixed(1)).join(' '), 'on', (T[v].on || []).map(x => x[1].toFixed(1)).join(' ')); } }
    log('errors', JSON.stringify(rig.errors || []).slice(0, 800));
  } catch (e) { code = 1; log('FAILED', e && e.stack); }
  if (rig) await rig.close(); process.exit(code);
})();
