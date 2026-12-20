// home_sweep.js (PERF-LEAD 19 Dec, A0: why HOME is slow). Goes in as src/viewer/ab_sweep.js of a scratch tree, ?absweep=ladder&abset=home|arms.
// home: 6 strips x 4 poses (stand; taxi = the eye going 10 m/s down the strip; final = 60 m up, 30 m/s, the last 400 m; far = 2 km out, 250 m up,
//       30 m/s), shadows off (a window, then 4 s with every draw timed and named: 'owners'), then shadows on. The aeroplane parked at the stand or the threshold.
// arms: HOME, then w9, shadows off: the biggest owners of the page's draw time hidden one at a time (object layers: no walk change), twice each, bases between
(function () {
  'use strict';
  const W = window, Q = W.location.search, SET = (/[?&]abset=(\w+)/.exec(Q) || [])[1] || 'home', KIND = 'ladder';
  const raf = () => new Promise(r => requestAnimationFrame(r)), wait = s => new Promise(r => setTimeout(r, s * 1000));
  const P = () => W.FLIGHT_PROBE, ev = (phase, cond, x) => { const R = W.FLIGHT_REC; if (R && R.event) R.event('absweep', null, JSON.stringify(Object.assign({ sweep: KIND, phase, cond }, x || {}))); };
  const gget = () => Object.assign({}, W.GFX.get());
  const settled = async k => { if (typeof W.FLYDIY_SETTLE === 'function') try { W.FLYDIY_SETTLE(k); } catch (e) {} const t0 = performance.now(); await raf(); await raf(); let still = 0;
    for (;;) { const B = W.BOOT, idle = !B || (B.state === 'gone' && !(typeof B.busy === 'function' && B.busy())); still = idle ? still + 1 : 0; if (still >= 8 || performance.now() - t0 > 180000) break; await wait(0.1); } return Math.round(performance.now() - t0); };
  const setRow = async (k, v) => { if (gget()[k] === v) return 0; W.GFX.set(k, v); return settled(k); };
  // id, x, z, hdg, len (the record), the stand (x, z, nose hdg; null: 14 m aside of the strip, 60 m in)
  const ST = { HOME: [-301, 221, 0.7156 + Math.PI, 2325, null], HOME13: [-301, 221, 0.7156, 2325, null], w2: [599, -130, 1.9908, 1758, null], w12: [-3868, -15815, -1.5651, 324, null], w9: [4044, -20553, -2.715, 1566, [4721.3, -20277.7, 1.474]], w3: [-811, -2397, 2.88, 543, [-702.3, -2375.5, -0.262]],
    w20: [-8390, -19056, -2.1027, 1335, [-8427.8, -19246.4, -2.103]], w15: [782, -9000, -0.1843, 746, [804.6, -9054.3, 1.386]] };
  const H = (x, z) => { const w = P().world(), t = w.terrainH(x, z); let s = NaN; try { s = w.waterH ? w.waterH(x, z) : NaN; } catch (e) {} return Number.isFinite(s) ? Math.max(s, t) : t; };
  const yawOf = h => Math.atan2(Math.cos(h), -Math.sin(h)), free = (x, y, z, h, pi) => P().devFree(x, y, z, yawOf(h), pi);
  let move = null; const tick = () => { if (move) move((performance.now() - move.t0) / 1000); requestAnimationFrame(tick); }; tick();
  const go = f => { if (f) f.t0 = performance.now(); move = f; };
  const nose = () => { const q = P().sim().axes()[0]; return Math.atan2(-q[2], -q[0]); };
  const put = async (x, z, h) => { let turn = 0; try { turn = nose() - h; } catch (e) {} await P().place({ at: [x, H(x, z) + 2, z], zeroV: true, turn }); };
  const own = o => { const u = o.userData || {}, m = [].concat(o.material)[0]; if (u.censusOwner) return String(u.censusOwner); try { const a = W.PROGRAMS && W.PROGRAMS.ownersOf && m && W.PROGRAMS.ownersOf(m); if (a && a[0]) return String(a[0]); } catch (e) {}
    let s = '', p = o, d = 0; while (p && d++ < 4) { if (p.name) s = s ? p.name + '/' + s : p.name; p = p.parent; } return 'named ' + (s || o.type).replace(/[#_ :.-]?\d+(?=\/|$)/g, ''); };
  // the owners of one window: every renderBufferDirect timed, by pass and owner; program changes; what the walk holds
  async function owners(cond, secs) {
    const R = P().renderer(), f0 = R.renderBufferDirect, r0 = R.render, sm = R.shadowMap, s0 = sm.render, M = new Map(), keys = new WeakMap(); let sh = 0, last = null, n0 = R.info.render.frame, frames = 0, live = true, rt = 0, depth = 0, st = 0, sample = null, names = new Map(), parts = [];
    let fresh = false; const cnt = () => { if (!live) return; fresh = true; requestAnimationFrame(cnt); };
    R.renderBufferDirect = function (c, s, g, m, o, gr) { if (fresh) { fresh = false; frames++; } const t = performance.now(), r = f0.apply(this, arguments), d = performance.now() - t; let k = keys.get(o); if (!k) keys.set(o, k = own(o));
      const tg = R.getRenderTarget(), pn = sh ? 'shadow' : !tg ? 'screen' : (tg.texture && tg.texture.name) || tg.width + 'x' + tg.height, kk = pn + '|' + k; let e = M.get(kk); if (!e) M.set(kk, e = [0, 0, 0, 0, 0]);
      let n = g.index ? g.index.count : g.attributes.position ? g.attributes.position.count : 0; if (gr) n = Math.min(n, gr.count); if (g.drawRange) n = Math.min(n, g.drawRange.count); const inst = o.isInstancedMesh ? o.count : g.isInstancedBufferGeometry && isFinite(g.instanceCount) ? g.instanceCount : 1;
      e[0]++; e[1] += d; if (o.isMesh) e[2] += n / 3 * inst; let pr = null; try { pr = R.properties.get(m).currentProgram; } catch (x) {} if (pr !== last) { e[3]++; last = pr; } if (inst > 1) e[4]++;
      if (frames === 31 && !sh && parts.length < 900 && /^(town|props|terrain \/ premises|scenery)/.test(k)) { let q = null; try { if (!g.boundingSphere) g.computeBoundingSphere(); const b = (o.boundingSphere || g.boundingSphere).clone().applyMatrix4(o.matrixWorld); q = [Math.round(b.center.x), Math.round(b.center.z), Math.round(b.radius)]; } catch (x) {} let nm = [], p = o; for (let i = 0; p && i < 4; i++, p = p.parent) nm.push(p.name || p.type); parts.push([k, nm.join(' < '), m.uuid.slice(0, 6), q, Math.round(n / 3 * inst), inst]); }
      if (frames === 30) { const q = kk + '|' + (o.name || (o.parent && o.parent.name) || '?').replace(/\d+/g, '#').slice(0, 40); names.set(q, (names.get(q) || 0) + 1); } return r; };
    sm.render = function () { sh++; const t = performance.now(); try { return s0.apply(this, arguments); } finally { sh--; st += performance.now() - t; } };
    R.render = function () { depth++; const t = performance.now(); try { return r0.apply(this, arguments); } finally { if (!--depth) rt += performance.now() - t; } };
    cnt(); await wait(secs); live = false; R.renderBufferDirect = f0; sm.render = s0; R.render = r0;
    const roots = {}; try { let S = P().model().grp; while (S && S.parent) S = S.parent; let all = 0, vis = 0, mesh = 0, auto = 0; S.traverse(o => { all++; if (o.matrixAutoUpdate) auto++; }); S.traverseVisible(o => { vis++; if (o.isMesh) mesh++; }); roots.all = all; roots.auto = auto; roots.vis = vis; roots.mesh = mesh; roots.lights = 0; S.traverseVisible(o => { if (o.isLight) roots.lights++; });
      roots.top = S.children.map(c => { let n = 0; c.traverse(() => n++); return [c.name || c.type, n, c.visible]; }).sort((a, b) => b[1] - a[1]).slice(0, 25); } catch (e) { roots.err = String(e); }
    const f = Math.max(1, frames); ev('owners', cond, { frames, rafShare: +((R.info.render.frame - n0) / f).toFixed(2), renderMs: +(rt / f).toFixed(2), shadowMs: +(st / f).toFixed(2), drawMs: +([...M.values()].reduce((a, e) => a + e[1], 0) / f).toFixed(2), rows: [...M].map(([k, e]) => [k, +(e[0] / f).toFixed(1), +(e[1] / f).toFixed(3), Math.round(e[2] / f), +(e[3] / f).toFixed(1), +(e[4] / f).toFixed(1)]).sort((a, b) => b[2] - a[2]).slice(0, 90), names: [...names].sort((a, b) => b[1] - a[1]).slice(0, 50), roots, parts: / \| (stand|final) \| off/.test(cond) ? parts : parts.length }); return M; }
  async function win(cond, secs, x) { ev('start', cond, Object.assign({ view: [innerWidth, innerHeight, devicePixelRatio], shadows: gget().shadows, pace: pst() }, x || {})); await wait(secs); ev('end', cond); }
  let home = null;
  // A0, 20 Dec: under the 30 lock the card's time sticks near 33 ms and shows nothing. Off everywhere, but for the windows that ask whether 30 HOLDS (steady 20 off there)
  const lock = v => { const C = W.FLYDIY_PACE; if (C && C.set) { if (C.steady) C.steady(false); C.set(v); } };
  const pst = () => { try { const s = W.FLYDIY_PACE.state(); return { mode: s.mode, cap: s.cap, legacy: s.legacy }; } catch (e) { return null; } };
  const poses = id => { const [x, z, h, len, s0] = ST[id], c = Math.cos(h), n = Math.sin(h), tx = x - c * len / 2, tz = z - n * len / 2, HT = H(tx, tz), s = id === 'HOME' ? home : s0 || [tx + c * 60 - n * 14, tz + n * 60 + c * 14, h];
    const onStrip = [tx + c * 15, tz + n * 15, h];
    const high = (px, pz, up) => Math.max(HT + up, H(px, pz) + up * 0.6);
    return [['stand', s, () => { const C = Math.cos(s[2]), N = Math.sin(s[2]); free(s[0] - 12 * C + 1.5 * N, H(s[0], s[1]) + 3.6, s[1] - 12 * N - 1.5 * C, s[2], -0.1); }],
      ['taxi', onStrip, t => { const d = 25 + 10 * t, X = tx + c * d, Z = tz + n * d; free(X, H(X, Z) + 3.2, Z, h, -0.06); }],
      ['final', onStrip, t => { const d = -400 + 30 * t, X = tx + c * d, Z = tz + n * d; free(X, high(X, Z, 60), Z, h, -0.16); }],
      ['far', onStrip, t => { const d = -2000 + 30 * t, X = tx + c * d, Z = tz + n * d; free(X, high(X, Z, 250), Z, h, -0.12); }]]; };
  async function begin() {
    for (;;) { const p = P(), s = p && p.sim && p.sim(); if (s && p.ap && p.ap() && !(document.getElementById('bPause') || {}).hidden && typeof p.devFree === 'function') break; await wait(1); }
    lock('off'); const g = P().sim().cgPos(); home = [g[0], g[2], nose()]; await wait(6); const b = document.getElementById('bPause'); if (b && /pause/i.test(b.textContent)) b.click(); await wait(2);
    try { W.DAY_CLOCK.preset('afternoon'); W.DAY_CLOCK.rate(0); } catch (e) {} const w = P().world(); ev('home', 'stand', { home: home.map(v => +v.toFixed(2)), isolated: !!W.crossOriginIsolated, gfx: gget(), runways: ((w.island && w.island.runways) || []).length, pace: W.FLYDIY_PACE && W.FLYDIY_PACE.state && W.FLYDIY_PACE.state() }); }
  const posed = async (q, s) => { go(null); await put(...q[1]); go(q[2]); await wait(s); };
  // the user's question (19 Dec): does Gamer hold 30 at HOME on the high ground (far1), shadows full; medium (v2c) the second arm. Far, medium, medium, far;
  // each arm says what the ground's programs really are
  const gstate = () => { try { const g = W.WORLD && W.WORLD.ground, sp = g && g.splat && (typeof g.splat === 'function' ? g.splat() : g.splat); return { row: gget().ground, strip: sp && sp.strip ? sp.strip() : null, plain: sp && sp.plain ? sp.plain() : null }; } catch (e) { return { row: gget().ground, err: String(e).slice(0, 80) }; } };
  async function grounds() {
    const ps = [...poses('HOME').slice(0, 3), ...poses('HOME13').slice(1, 3).map(q => ['13 ' + q[0], q[1], q[2]])]; await setRow('shadows', 'full'); await posed(ps[0], 34); let n = 0;
    for (const v of ['far1', 'v2c', 'v2c', 'far1']) { n++; const ms = await setRow('ground', v); await posed(ps[0], 8);
      for (const q of ps) { await posed(q, 3); await win('ground | ' + q[0] + ' | ' + v + ' ' + (n > 2 ? 2 : 1), 8, { settleMs: ms, ground: gstate() }); lock(30); go(q[2]); await wait(1.5); await win('ground | ' + q[0] + ' | ' + v + ' ' + (n > 2 ? 2 : 1) + ' | locked 30', 6); lock('off'); } }
    await setRow('ground', 'far1');
  }
  async function homeRun() {
    const ORDER = (/[?&]abstrips=([\w,]+)/.exec(Q) || [])[1] ? /[?&]abstrips=([\w,]+)/.exec(Q)[1].split(',') : ['HOME', 'w12', 'w9', 'w3', 'w20', 'HOME13', 'HOME'];
    if (ORDER.includes('HOME')) await grounds();
    let nth = 0; for (const id of ORDER) { const tag = id + (nth++ && id === 'HOME' ? ' again' : ''), extra = id === 'HOME13' || id === 'w2', ps = extra ? poses(id).slice(1) : / again/.test(tag) ? poses(id).slice(0, 2) : poses(id);
      const ms = await setRow('shadows', 'off'); await posed(ps[0], 4); ev('at', tag, { shadowsOffMs: ms }); await wait(34);
      for (const q of ps) { if (q !== ps[0]) await posed(q, 7); if (q[0] !== 'stand') { go(q[2]); await wait(1); } await win(tag + ' | ' + q[0] + ' | off', 11); await owners(tag + ' | ' + q[0] + ' | off', 4); }
      if (extra) continue; if (/again/.test(tag)) break;
      // (two processor profiles by the rig: it starts its profiler on 'start prof' and stops on 'end')
      if (id === 'HOME' || id === 'w12') for (const q of [ps[1], ps[2]]) { await posed(q, 4); await win('prof ' + tag + ' | ' + q[0], 9); }
      await setRow('shadows', 'full'); for (const q of ps) { await posed(q, 6); await win(tag + ' | ' + q[0] + ' | on', 8); if (id === 'HOME' || q[0] === 'stand' || q[0] === 'final') await owners(tag + ' | ' + q[0] + ' | on', 3); } }
  }
  const grp = k => k.split(' / ').slice(0, 2).join(' / ');
  async function arms() {
    await setRow('ground', 'far1'); ev('ground', 'arms', gstate());
    { const ps = poses('HOME'); await posed(ps[0], 34); let n = 0; for (const v of ['off', 'full', 'near', 'near', 'full', 'off']) { n++; const ms = await setRow('shadows', v); for (const q of ps.slice(0, 3)) { await posed(q, 3); await win('pair | ' + q[0] + ' | shadows ' + v + ' ' + (n > 3 ? 2 : 1), 8, { settleMs: ms }); if (v !== 'off' && n < 4) await owners('pair | ' + q[0] + ' | shadows ' + v, 2); } } }
    await setRow('shadows', 'full'); let root = P().model().grp; while (root.parent) root = root.parent;
    const hide = g => { let L = [], k = null; const sw = () => root.traverse(o => { if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite) || o.layers.mask === 0) return; let q = o.__ow; if (!q) q = o.__ow = own(o); if (g(q, o)) { L.push([o, o.layers.mask]); o.layers.mask = 0; } });
      return { on: () => { sw(); k = setInterval(sw, 1000); }, off: () => { clearInterval(k); const n = L.length; for (const [o, m] of L) o.layers.mask = m; L = []; return n; } }; };
    for (const id of ['HOME']) { const ps = poses(id); await posed(ps[0], 34);
      for (const pn of id === 'HOME' ? ['stand', 'taxi', 'final'] : ['stand']) { const q = ps.find(a => a[0] === pn); await posed(q, 6); const M = await owners(id + ' | ' + pn + ' | pick', 3), G = {};
        for (const [k, e] of M) { const o = k.split('|')[1]; const a = G[grp(o)] = G[grp(o)] || [0, 0]; a[0] += e[0]; a[1] += e[1]; }
        const top = Object.entries(G).sort((a, b) => b[1][1] - a[1][1]).slice(0, 9).map(a => a[0]); ev('pick', id + ' | ' + pn, { top, G });
        const A = [['all above', k => top.slice(0, 9).includes(grp(k))], ...top.map(n => [n, k => grp(k) === n])];
        let b = 0; const base = async () => { go(q[2]); await wait(2); await win(id + ' | ' + pn + ' | base ' + ++b, 7); }; await base();
        for (const L of [A.slice(1).concat(A.slice(0, 1)), A.slice(1).reverse()]) for (let i = 0; i < L.length; i++) { const h = hide(L[i][1]); h.on(); go(q[2]); await wait(2); await win(id + ' | ' + pn + ' | no ' + L[i][0], 7); ev('hid', L[i][0], { n: h.off() }); await raf(); if (i % 2) await base(); } } }
  }
  (async () => { try { ev('begin', KIND); await begin(); await (SET === 'arms' ? arms() : homeRun()); ev('done', KIND); } catch (e) { ev('done', 'error: ' + String(e && e.stack || e).slice(0, 400)); } })();
})();
