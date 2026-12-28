#!/usr/bin/env node
// glare_slot.js - THE SUN'S GLARE FOR THE USER'S DECISION (A0 28 Dec, the 3080 slot on t28-7): pictures with the pixels read at the frame's
// very END (after SKY_GLARE.render, which draws the corona/flare quads onto the canvas AFTER FLYDIY_AA.render), and the cost in the same
// page, switching back and forth 4 times, split by cause. tools/page_rig.js, Gamer medium 1920x1080, the weather as it is, the golden hour,
// paused for everything (the same frame each time), the GRAPHICS rows themselves (GFX.set), the game's own cameras.
//   --page A (the C172): OUTSIDE (chase, 300 m, the sun ahead beside the plane): stills glare on / glare off (bloom and sun rays at the
//     preset), then glare on with bloom off, glare on with sun rays off. Costs outside: glare on/off; the glare's two halves (the quads
//     drawn or not, the visibility test's mesh rays kept: SKY_GLARE.render skipped); sun rays on/off; bloom on/off. THE SEAT (the cockpit,
//     the nose to the sun): the live game's glare (GS 0: the mesh rays from the seat and the quads) / off; its two halves; t28-7's glare
//     (GS 1: no ray from the seat) / off; sun rays on/off from the seat.
//   --page B (the Camel, the open cockpit): the seat in level flight, the eye = the fresh boot's seat eye within 5 cm: stills the live
//     game's glare forced on (GS 0) / glare off; costs the same / off and its halves.
//   Every cost block: 4 s, the first 1 s left out, ON/OFF x4 (8 blocks); per block the medians of the frame's CPU work and GPU ms
//   (FLIGHT_REC) and of SKY_GLARE.update's own time (the visibility test, CPU) - each comparison: ON minus OFF, the mean of 4 pairs.
//   node glare_slot.js <flyDiy dir> <out dir> --page A|B [--secs 480]
'use strict';
const fs = require('fs'), path = require('path');
const T = path.resolve(process.argv[2] || 'D:/Dev/_wt/hp2/flyDiy'), OUT = path.resolve(process.argv[3] || 'D:/Dev/_tmp/world/lane/glare/outside/slot'); fs.mkdirSync(OUT, { recursive: true });
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i >= 0 ? process.argv[i + 1] : d; };
// (glare_slot2, 28 Dec eve: the plane flies its CIRCUIT by the autopilot and is paused there - no place(), no turn; no picture of a broken
//  plane; every page string with an await inside an async wrapper; --soft = a software browser for a cloud dry run, no milliseconds)
const SOFT = process.argv.includes('--soft');
// --strings (A0 28 Dec eve): no browser - a stand-in rig COMPILES every page string the rig would send (as the page evaluates it: an
// expression, so a bare await is a SyntaxError here as there) and answers with stand-in values so every branch of the flow is walked;
// no sleep. The verdict line: GLARESTRINGS: PASS (n strings) | FAIL (the first string that does not compile)
const STRINGS = process.argv.includes('--strings');
const PAGE = arg('page', 'A'), SECS = +arg('secs', 480), END = Date.now() + SECS * 1000, left = () => (STRINGS ? 9999 : (END - Date.now()) / 1000);
const sleep = ms => (STRINGS ? Promise.resolve() : new Promise(r => setTimeout(r, ms))), log = (...a) => console.log('[' + new Date().toTimeString().slice(0, 8) + ']', ...a);
const BUILD = PAGE === 'B' ? 'builds/candidates/camel_2026-10.json' : 'builds/cessna172r_2026-11-08.json', NAME = PAGE === 'B' ? 'Camel' : 'C172';
const HOOK = `(() => {
  if (window.__OG) return 'again';
  const G = SKY_GLARE, R = window.FLYDIY_RENDERER, gl = R.getContext(); let want = null, last = { lum: 0, seen: 1, dir: null }, um = null;
  const u0 = G.update; G.update = function (c, d, o) { last = { lum: o && o.lum, seen: o && o.seen != null ? o.seen : 1, dir: d ? [d.x, d.y, d.z] : null, seat: !!(o && o.seat) };
    const t = performance.now(); const r = u0.apply(this, arguments); if (um) um.push(performance.now() - t); return r; };
  // the end of the frame: SKY_GLARE.render runs right after the world's AA.render (app.js); __OG.noq skips the quads, the visibility test kept
  const r0 = G.render; G.render = function () { const r = window.__OG.noq ? undefined : r0.apply(this, arguments);
    if (want) { const d = want; want = null; const c = R.domElement, w = c.width, h = c.height, px = new Uint8Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); d({ px, w, h, vis: G.visible, rays: G.raysVis, ndc: [G.ndc.x, G.ndc.y, G.ndc.ok], on: G.S.on, lum: last.lum, seen: last.seen, seat: last.seat }); }
    return r; };
  const read = () => Promise.race([new Promise(r => { want = r; }), new Promise(r => setTimeout(() => r(null), 5000))]);
  const frames = n => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
  const diff = (a, b) => { let px = 0, mx = 0; for (let i = 0; i < a.length; i += 4) { const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])); if (d > 2) { px++; if (d > mx) mx = d; } } return { px, mx }; };
  const png = q => { const { w, h, px } = q, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'), im = x.createImageData(w, h), D = im.data;
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const so = ((h - 1 - y) * w + i) * 4, dd = (y * w + i) * 4; D[dd] = px[so]; D[dd + 1] = px[so + 1]; D[dd + 2] = px[so + 2]; D[dd + 3] = 255; } x.putImageData(im, 0, 0); return cv; };
  const round = q => { if (!q.ndc[2]) return null; const cx = Math.round((q.ndc[0] * 0.5 + 0.5) * q.w), cy = Math.round((q.ndc[1] * 0.5 + 0.5) * q.h); let s = 0, n = 0;
    for (let y = Math.max(0, cy - 60); y < Math.min(q.h, cy + 60); y++) for (let x = Math.max(0, cx - 60); x < Math.min(q.w, cx + 60); x++) { const i = (y * q.w + x) * 4; s += (q.px[i] + q.px[i + 1] + q.px[i + 2]) / 3; n++; } return n ? +(s / n).toFixed(1) : null; };
  const keep = {};
  // a state: the GRAPHICS rows glare / bloom / rays, gs (SKY_GLARE.GS.on: 1 = t28-7's no ray from the seat, 0 = the live game's rays), noq
  const set = st => { const g = GFX.get(); for (const k of ['glare', 'bloom', 'rays']) if (st[k] && g[k] !== st[k]) GFX.set(k, st[k]); if (G.GS && st.gs != null) G.GS.on = st.gs; window.__OG.noq = !!st.noq; };
  window.__OG = { noq: false,
    last: () => last, frames, set,
    um: on => { if (on) um = []; else { const a = um || []; um = null; return a; } },
    async shot(tag, st, settle) { set(st); await frames(settle || 90); const A = await read(); await frames(2); const B = await read(); if (!A || !B) return { miss: 'no frame in 5 s' };
      keep[tag] = A; const c = diff(A.px, B.px);
      return { tag, st, vis: +A.vis.toFixed(3), rays: +(+A.rays).toFixed(3), I: +(A.on ? A.vis * Math.max(0, Math.min(1, A.seen)) * Math.pow(Math.max(0.03, Math.min(1, A.lum || 0)), 0.6) : 0).toFixed(3), lum: +(A.lum || 0).toFixed(3),
        ndc: [+A.ndc[0].toFixed(2), +A.ndc[1].toFixed(2), A.ndc[2]], glareOn: A.on, seat: A.seat, roundSun: round(A), control: c, png: png(A).toDataURL('image/png').split(',')[1] }; },
    vs(a, b) { const A = keep[a], B = keep[b]; if (!A || !B) return null; const d = diff(A.px, B.px), w = A.w, h = A.h, sun = A.ndc[2] ? [(A.ndc[0] * 0.5 + 0.5) * w, (A.ndc[1] * 0.5 + 0.5) * h] : null;
      let near = 0, x0 = w, x1 = -1, y0 = h, y1 = -1; for (let i = 0, p = 0; i < A.px.length; i += 4, p++) { const q = Math.max(Math.abs(A.px[i] - B.px[i]), Math.abs(A.px[i + 1] - B.px[i + 1]), Math.abs(A.px[i + 2] - B.px[i + 2])); if (q > 2) { const x = p % w, y = (p / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (sun && Math.hypot(x - sun[0], y - sun[1]) < 300) near++; } }
      return Object.assign(d, { share: +(d.px / (w * h)).toFixed(4), nearSun: sun && d.px ? +(near / d.px).toFixed(3) : null, box: d.px ? [x0, h - 1 - y1, x1, h - 1 - y0] : null, sun: sun ? [Math.round(sun[0]), Math.round(h - 1 - sun[1])] : null }); },
    probe: async n => { await frames(n || 60); return { vis: +SKY_GLARE.visible.toFixed(3), rays: +(+SKY_GLARE.raysVis).toFixed(3), ndc: [+SKY_GLARE.ndc.x.toFixed(2), +SKY_GLARE.ndc.y.toFixed(2), SKY_GLARE.ndc.ok], mode: FLIGHT_PROBE.camModeNow() }; },
    compose(tiles, cols, title, note) { const A = tiles.map(t => png(keep[t[0]])), w = A[0].width / 2, h = A[0].height / 2, rows = Math.ceil(A.length / cols), cv = document.createElement('canvas');
      cv.width = cols * w + (cols - 1) * 16; cv.height = 130 + rows * (h + 56); const x = cv.getContext('2d'); x.fillStyle = '#111'; x.fillRect(0, 0, cv.width, cv.height);
      x.fillStyle = '#fff'; x.font = 'bold 34px sans-serif'; x.fillText(title, 18, 44); x.fillStyle = '#bbb'; x.font = '24px sans-serif'; x.fillText(note, 18, 88);
      A.forEach((c, i) => { const cx = (i % cols) * (w + 16), cy = 130 + Math.floor(i / cols) * (h + 56); x.fillStyle = '#ffd54a'; x.font = 'bold 28px sans-serif'; x.fillText(tiles[i][1], cx + 12, cy + 38); x.drawImage(c, cx, cy + 52, w, h); });
      return cv.toDataURL('image/png').split(',')[1]; },
  };
  return 'ok';
})()`;
const PAUSE = "(() => { const b = document.getElementById('bPause'); if (b && /pause/i.test(b.textContent)) b.click(); return 1; })()";
const PLAY = "(() => { const b = document.getElementById('bPause'); if (b && !/pause/i.test(b.textContent)) b.click(); return 1; })()";
const fakeRig = () => { let n = 0;
  const FAKE = { mode: 'cockpit', l: [0, 0, 0], f: [0, 0, 1], agl: 120, bear: 0, sunUp: 8, breaks: 0, ndc: [0, 0, true], vis: 1, rays: 1, lum: 1, I: 1, roundSun: 200, control: { px: 0, mx: 0 },
    glare: 'on', bloom: 'soft', preset: 'gamer', px: 5000, mx: 9, share: 0.01, nearSun: 0.9, box: [0, 0, 1, 1], sun: [0, 0], png: '' };
  const J = async js => { try { new Function('return (' + js + ')'); } catch (e) { throw new Error('A PAGE STRING DOES NOT COMPILE: ' + e.message + ' | ' + String(js).slice(0, 200)); } n++;
    if (/FLIGHT_REC\.rec, o = \[\]|__OG\.um\(false\)/.test(js)) return '[]';
    if (/^JSON\.stringify|^\(async \(\) => JSON\.stringify/.test(js)) return JSON.stringify(FAKE);
    if (/__OG\.compose/.test(js)) return ''; if (/FLIGHT_REC\.rec\.frame/.test(js)) return 0; if (/FLIGHT_PROBE\.damage/.test(js)) return 0;
    return /^\(\(\) => \{ const d = __OG\.last\(\)\.dir/.test(js) ? 0 : 1; };
  return { gpu: 'stand-in', J, fly: async () => 1, why: async () => ({}), close: async () => { console.log(process.exitCode ? 'GLARESTRINGS: FAIL (page ' + PAGE + ', after ' + n + ' strings: the FAIL line above)' : 'GLARESTRINGS: PASS (' + n + ' strings compiled, page ' + PAGE + ')'); }, grab: async () => Buffer.alloc(0) }; };
(async () => {
  const rig = STRINGS ? fakeRig() : await require(path.join(T, 'tools', 'page_rig.js')).start({ cap: 1500, boot: 700, size: '1920x1080', page: 'index.html', headed: !SOFT, soft: SOFT, needGpu: !SOFT, name: 'glare-slot-' + PAGE, q: 'gfx=medium',
    seed: { 'flydiy.wip': fs.readFileSync(path.join(T, BUILD), 'utf8'), 'flydiy.route': JSON.stringify({ v: 2, base: 'HOME', to: 'CIRCUIT', spawn: 'w15' }) } });
  const res = { page: PAGE, plane: NAME, gpu: rig.gpu, stills: {}, diffs: {}, cost: {}, notes: [] }; const PNG = {};
  const J = js => rig.J(js), J0 = async js => { const v = await rig.J(js); return typeof v === 'string' && /^[[{]/.test(v) ? JSON.parse(v) : v; };
  const eyeL = () => J0("JSON.stringify((() => { const m = FLIGHT_PROBE.model(), c = FLIGHT_PROBE.camera(); m.grp.updateMatrixWorld(true); const l = m.grp.worldToLocal(c.position.clone()); return { mode: FLIGHT_PROBE.camModeNow(), l: [l.x, l.y, l.z] }; })())");
  const dl = (a, b) => Math.hypot(a.l[0] - b.l[0], a.l[1] - b.l[1], a.l[2] - b.l[2]);
  const bear = off => J(`(() => { const d = __OG.last().dir, f = FLIGHT_PROBE.camera().getWorldDirection(new THREE.Vector3()); if (!d) return 0; return Math.atan2(f.x * d[2] - f.z * d[0], f.x * d[0] + f.z * d[2]) - (${off}); })()`);
  const turnBy = async a => { await J('FLIGHT_PROBE.place({turn:' + a + '})'); await J(PLAY); await sleep(1500); await J(PAUSE); await J('__OG.frames(10)'); };   // (the chase view does not follow a paused turn: 1.5 s of flight lets it settle - 17:05)
  const aim = async off => { for (let i = 0; i < 3; i++) { const a0 = +(await bear(off)); if (Math.abs(a0) < 0.02) break; await turnBy(a0); let a1 = +(await bear(off)); if (Math.abs(a1) > Math.abs(a0) * 0.5) { await turnBy(-2 * a0); a1 = +(await bear(off)); } await J(PLAY); await sleep(300); await J(PAUSE); log('aim ' + off + ': ' + a0.toFixed(3) + ' -> ' + (+(await bear(off))).toFixed(3)); } };
  const cockpit = async tag => { let e = null; for (let i = 0; i < 4; i++) { await J("(FLIGHT_PROBE.camMode('cockpit'), 1)"); await J('__OG.frames(40)'); e = await eyeL(); if (e.mode === 'cockpit') break; } log('cockpit (' + tag + ')', JSON.stringify(e)); return e; };
  const shot = async (tag, st) => { if (left() < 20) { log('the clock: ' + tag + ' not shot'); return null; }
    const brk = await J('(() => { const D = FLIGHT_PROBE.damage(); return D ? (D.breaks || 0) : -1; })()');   // (no picture of a broken plane: A0 28 Dec)
    if (+brk > 0) { log(tag, 'NOT SHOT: ' + brk + ' member(s) broken'); res.notes.push('NOT SHOT, A MEMBER BROKEN: ' + tag); return null; } if (+brk < 0) res.notes.push('no damage record before ' + tag);
    const q = await J0('(async () => JSON.stringify(await __OG.shot(' + JSON.stringify(tag) + ',' + JSON.stringify(st) + ', 90)))()');
    if (q.miss) { log(tag, 'MISS', q.miss); return null; } PNG[tag] = 1; fs.writeFileSync(path.join(OUT, NAME + '_' + tag + '.png'), Buffer.from(q.png, 'base64')); delete q.png; res.stills[tag] = q; log('STILL ' + JSON.stringify(q)); return q; };
  const vs = async (a, b) => { const d = await J0('JSON.stringify(__OG.vs(' + JSON.stringify(a) + ',' + JSON.stringify(b) + '))'); res.diffs[a + ' vs ' + b] = d; log('DIFF ' + a + ' vs ' + b + ' ' + JSON.stringify(d)); return d; };
  const med = a => { const b = a.filter(v => v === v && v != null).sort((x, y) => x - y); return b.length ? +b[b.length >> 1].toFixed(3) : null; };
  const block = async (st, secs) => { await J('(__OG.set(' + JSON.stringify(st) + '), 1)'); await sleep(1000);
    await J('(__OG.um(true), 1)'); const f0 = +(await J('FLIGHT_REC.rec.frame')); await sleep((secs - 1) * 1000); const f1 = +(await J('FLIGHT_REC.rec.frame')); const um = await J0('JSON.stringify(__OG.um(false))');
    const rows = await J0('JSON.stringify((() => { const R = FLIGHT_REC.rec, o = []; for (let f = ' + f0 + '; f < ' + f1 + '; f++) { const r = R.row(f); if (r && r.dt === r.dt) o.push([r.dt, r.work, r.gpu]); } return o; })())');
    return { frames: rows.length, dt: med(rows.map(r => r[0])), work: med(rows.map(r => r[1])), gpu: med(rows.map(r => r[2]).filter(x => x > 0)), upd: med(um), updN: um.length }; };
  const leg = async (name, on, off, secs = 3) => { if (left() < secs * 8 + 8) { log('the clock: cost "' + name + '" not run'); res.notes.push('not run: ' + name); return null; }
    const B = []; for (let i = 0; i < 8; i++) { const isOn = i % 2 === 0, m = await block(isOn ? on : off, secs); m.on = isOn; B.push(m); }
    const dd = k => { const d = []; for (let i = 0; i < 8; i += 2) if (B[i][k] != null && B[i + 1][k] != null) d.push(B[i][k] - B[i + 1][k]); return d.length ? +(d.reduce((a, b) => a + b, 0) / d.length).toFixed(3) : null; };
    const r = { on, off, blocks: B, onMinusOff: { gpu: dd('gpu'), work: dd('work'), upd: dd('upd'), dt: dd('dt') }, updCalls: B.map(b => b.updN), updEveryBlock: B.every(b => b.updN > 0) }; res.cost[name] = r;
    if (!r.updEveryBlock) { r.onMinusOff.upd = null; res.notes.push('NO VERDICT on the visibility test\'s CPU share for "' + name + '": SKY_GLARE.update did not run in every block (' + r.updCalls.join('/') + ')'); }
    log('COST ' + name + ' | ON minus OFF (mean of 4 pairs): GPU ' + r.onMinusOff.gpu + ' ms, CPU work ' + r.onMinusOff.work + ' ms, of it the visibility test ' + r.onMinusOff.upd + ' ms, frame ' + r.onMinusOff.dt + ' ms | update calls per block ' + r.updCalls.join('/') + ' | ON gpu ' + B.filter(b => b.on).map(b => b.gpu).join('/') + ', OFF gpu ' + B.filter(b => !b.on).map(b => b.gpu).join('/'));
    return r; };
  try {
    log('gpu', rig.gpu, 'page', PAGE, NAME); await rig.fly(); await sleep(5000);
    if (!(await J('!!(window.SKY_GLARE && SKY_GLARE.GS && "raysVis" in SKY_GLARE && window.GFX && GFX.set)'))) throw new Error('this build lacks GLARESEAT-2 (raysVis) or GFX');
    const g0 = await J0('JSON.stringify(GFX.get())'); res.rows0 = { glare: g0.glare, bloom: g0.bloom, rays: g0.rays, preset: g0.preset }; log('rows as booted', JSON.stringify(res.rows0));
    await J(PAUSE); log('hook', await J(HOOK));
    const base = { glare: 'on', bloom: res.rows0.bloom === 'off' ? 'soft' : res.rows0.bloom, rays: 'on', gs: 1, noq: false };
    await J('(__OG.set(' + JSON.stringify(base) + '), 1)');
    let eA = null; if (PAGE === 'B') { eA = await cockpit('the fresh boot'); if (eA.mode !== 'cockpit') throw new Error('the cockpit never held on the fresh boot'); }
    await J("(DAY_CLOCK.preset('golden'), 1)"); await J('__OG.frames(30)');
    await J(PAGE === 'B' ? "(FLIGHT_PROBE.camMode('cockpit'), 1)" : "(FLIGHT_PROBE.camMode('chase'), 1)"); await J('__OG.frames(40)');
    // THE CIRCUIT (the user, 28 Dec: "prefer doing a circuit ... you keep breaking planes by launching them like hell"): no place(), no turn.
    // The autopilot (route HOME -> CIRCUIT) taxis, takes off and flies the circuit; the flight is paused the moment it is over 80 m with the
    // sun where the picture wants it (A: 0.28 rad beside the chase view's line, B: ahead of the seat). A circuit turns through every heading.
    const OFF = PAGE === 'B' ? 0 : 0.28, need = PAGE === 'A' ? 330 : 150;
    const st = () => J0(`JSON.stringify((() => { const d = __OG.last().dir, s = FLIGHT_PROBE.sim(), w = FLIGHT_PROBE.world(), cg = s.cgPos(), f = FLIGHT_PROBE.camera().getWorldDirection(new THREE.Vector3()), D = FLIGHT_PROBE.damage();
      return { agl: +(cg[1] - w.terrainH(cg[0], cg[2])).toFixed(1), bear: d ? +(Math.atan2(f.x * d[2] - f.z * d[0], f.x * d[0] + f.z * d[2]) - (${OFF})).toFixed(3) : null, sunUp: d ? +(Math.asin(d[1]) * 57.3).toFixed(1) : null,
        breaks: D ? (D.breaks || 0) : null, mode: FLIGHT_PROBE.camModeNow() }; })())`);
    await J(PLAY); let s0 = null, n = 0;
    for (;;) { s0 = await st(); if (n++ % 10 === 0) log('circuit', JSON.stringify(s0));
      if (s0.breaks) throw new Error('A MEMBER BROKE in the circuit (' + s0.breaks + ' breaks) - no picture from a broken plane');
      if (s0.agl > 80 && s0.bear != null && Math.abs(s0.bear) < 0.25) break;
      if (left() < need) { res.notes.push('THE CLOCK: paused before the sun came round (' + JSON.stringify(s0) + ')'); break; }
      await sleep(400); }
    await J(PAUSE); await J('__OG.frames(20)'); res.paused = await st(); log('paused in the circuit', JSON.stringify(res.paused));
    if (PAGE === 'A') {
      // ---- OUTSIDE
      let p = await J0('(async () => JSON.stringify(await __OG.probe(90)))()'); log('outside probe', JSON.stringify(p));
      res.outside = p; const inView = p.ndc[2] && Math.abs(p.ndc[0]) < 0.95 && Math.abs(p.ndc[1]) < 0.95; if (!inView) res.notes.push('OUTSIDE: THE SUN IS NOT IN THE CHASE PICTURE ' + JSON.stringify(p));
      await shot('out_glare', base); await shot('out_noglare', Object.assign({}, base, { glare: 'off' }));
      await shot('out_glare_nobloom', Object.assign({}, base, { bloom: 'off' })); await shot('out_glare_norays', Object.assign({}, base, { rays: 'off' }));
      await shot('out_plain', Object.assign({}, base, { glare: 'off', bloom: 'off', rays: 'off' }));
      await J('(__OG.set(' + JSON.stringify(base) + '), 1)');
      const ACT = 2000;   // a switch acts: over 2000 px (0.1 % of the frame) differ from "as the game" (A0: well above zero)
      for (const [a, b] of [['out_glare', 'out_noglare'], ['out_glare', 'out_glare_nobloom'], ['out_glare', 'out_glare_norays'], ['out_glare', 'out_plain']]) { const d = await vs(a, b); if (PNG[b]) res.stills[b].acts = !!(d && d.px > ACT); if (d && !(d.px > ACT)) res.notes.push('THE SWITCH DOES NOT ACT: ' + a + ' vs ' + b + ' ' + d.px + ' px'); }
      if (['out_glare', 'out_noglare', 'out_glare_nobloom', 'out_glare_norays'].every(t => PNG[t])) {
        const S = res.stills, D = res.diffs, dx = t => { const d = D['out_glare vs ' + t]; return d ? ', ' + d.px + ' px differ, ' + Math.round(100 * (d.nearSun || 0)) + ' % near the sun' : ''; }, L = (t, s) => s + '  (glow ' + S[t].vis + ', round the sun ' + S[t].roundSun + (t === 'out_glare' ? '' : dx(t)) + ')';
        const tiles = [['out_glare', L('out_glare', 'AS THE GAME: glare, bloom, sun rays on')], ['out_noglare', L('out_noglare', 'GLARE OFF')], ['out_glare_nobloom', L('out_glare_nobloom', 'BLOOM OFF')], ['out_glare_norays', L('out_glare_norays', 'SUN RAYS OFF')]]; if (PNG.out_plain) tiles.push(['out_plain', L('out_plain', 'ALL THREE OFF: the plain sun')]);
        const c = await J('__OG.compose(' + JSON.stringify(tiles) + ', ' + (tiles.length > 4 ? 3 : 2) + ', ' +
          JSON.stringify('C172 from outside (the game\'s chase view), in its circuit (the autopilot), the sun ahead beside the plane - one paused moment') + ', ' + JSON.stringify('Each OFF picture changes one setting alone (the last: all three), the others as the game. Pixels read at the end of the frame; the px figure = pixels that differ from AS THE GAME.') + ')');
        fs.writeFileSync(path.join(OUT, 'GLARE_outside_four.png'), Buffer.from(c, 'base64')); log('picture -> GLARE_outside_four.png'); }
      const OFFG = Object.assign({}, base, { glare: 'off' });
      await leg('outside: glare on / off', base, OFFG);
      await leg('outside: the glare quads (drawn / not, the visibility test kept)', base, Object.assign({}, base, { noq: true }));
      await leg('outside: sun rays on / off', base, Object.assign({}, base, { rays: 'off' }));
      await leg('outside: bloom on / off', base, Object.assign({}, base, { bloom: 'off' }));
      // ---- THE SEAT
      await cockpit('the seat'); const ps = await J0('(async () => JSON.stringify(await __OG.probe(60)))()'); log('seat probe', JSON.stringify(ps)); res.seat = ps;
      if (!ps.ndc[2]) res.notes.push('THE SEAT: THE SUN IS NOT ON THE SCREEN ' + JSON.stringify(ps));
      const LIVE = Object.assign({}, base, { gs: 0 });
      await leg('seat: the live game\'s glare (mesh rays + quads) / off', LIVE, OFFG);
      await leg('seat: the live game\'s glare quads (drawn / not, the mesh rays kept)', LIVE, Object.assign({}, LIVE, { noq: true }));
      await leg('seat: t28-7\'s glare (no ray from the seat) / off', base, OFFG);
      await leg('seat: sun rays on / off', base, Object.assign({}, base, { rays: 'off' }));
    } else {
      // ---- THE CAMEL'S SEAT
      const eB = await cockpit('in the air'), dB = eB.mode === 'cockpit' ? dl(eA, eB) : Infinity; res.eyeCm = +(dB * 100).toFixed(1); log('the eye ' + res.eyeCm + ' cm from the fresh boot\'s seat eye');
      if (!(dB < 0.05)) throw new Error('the eye is not the game\'s seat eye (' + res.eyeCm + ' cm, ' + eB.mode + ')');
      const ps = await J0('(async () => JSON.stringify(await __OG.probe(60)))()'); log('seat probe', JSON.stringify(ps)); res.seat = ps;
      if (!ps.ndc[2]) res.notes.push('THE SEAT: THE SUN IS NOT ON THE SCREEN ' + JSON.stringify(ps));
      const LIVE = Object.assign({}, base, { gs: 0 }), OFFG = Object.assign({}, base, { glare: 'off' });
      const a = await shot('seat_live', LIVE), b = await shot('seat_off', OFFG), e2 = await eyeL();
      if (a && b) { const d = await vs('seat_live', 'seat_off'), ok = dl(eA, e2) < 0.05 && e2.mode === 'cockpit'; res.pairActs = !!(d && d.px > 2000 && d.nearSun > 0.5);
        if (!res.pairActs) res.notes.push('THE CAMEL PAIR: the glare switch ' + (d && d.px > 2000 ? 'changes the picture away from the sun (' + Math.round(100 * (d.nearSun || 0)) + ' % near it)' : 'does not act (' + (d ? d.px : '?') + ' px)'));
        const c = await J('__OG.compose(' + JSON.stringify([['seat_live', 'THE LIVE GAME: glare on from the seat (glow ' + a.vis + ', light round the sun ' + a.roundSun + ')'], ['seat_off', 'GLARE OFF (glow ' + b.vis + ', round the sun ' + b.roundSun + (d ? '; ' + d.px + ' px differ, ' + Math.round(100 * (d.nearSun || 0)) + ' % within 300 px of the sun' : '') + ')']]) + ', 2, ' +
          JSON.stringify('Camel (open cockpit) - the pilot\'s seat in its circuit (the autopilot), the golden sun ahead') + ', ' + JSON.stringify('Bloom and sun rays on in both (separate effects). Pixels read at the end of the frame. Eye ' + (dl(eA, e2) * 100).toFixed(1) + ' cm from the game\'s seat eye' + (ok ? '' : ' - NOT THE SEAT')) + ')');
        fs.writeFileSync(path.join(OUT, 'GLARE_camel_seat_pair.png'), Buffer.from(c, 'base64')); log('picture -> GLARE_camel_seat_pair.png'); }
      await J('(__OG.set(' + JSON.stringify(base) + '), 1)');
      await leg('Camel seat: the live game\'s glare (mesh rays + quads) / off', LIVE, OFFG);
      await leg('Camel seat: the live game\'s glare quads (drawn / not, the mesh rays kept)', LIVE, Object.assign({}, LIVE, { noq: true }));
      await leg('Camel seat: t28-7\'s glare / off', base, OFFG);
    }
  } catch (e) { log('FAIL', e && e.stack || e); try { log(JSON.stringify(await rig.why()).slice(0, 2000)); } catch (e2) {} process.exitCode = 1; }
  finally { try { if (res.rows0) await rig.J('(__OG.set(' + JSON.stringify({ glare: res.rows0.glare, bloom: res.rows0.bloom, rays: res.rows0.rays, gs: 1, noq: false }) + '), 1)'); } catch (e) {}
    fs.writeFileSync(path.join(OUT, 'glare_slot_' + PAGE + '.json'), JSON.stringify(res, null, 1)); await rig.close(); }
})();
