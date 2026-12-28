#!/usr/bin/env node
// glare_cost.js - WHAT THE GLARE, THE SUN RAYS AND BLOOM COST, from the seat and outside (A0 28 Dec 21:30, the 3080 after the user plays).
//   Lined up at home (the game's Skip), PAUSED the whole time - never flying, never placed. The golden hour (DAY_CLOCK.preset, the sun
//   on screen from the chase view at that hold, as the 18:58 sheet). The GRAPHICS rows themselves (GFX.set) and SKY_GLARE.GS.on:
//   1 = THE LIVE GAME (GLARE-SEAT: no mesh ray from the seat, the quads not drawn there), 0 = the OLD way (?glareray=old: the rays walk
//   the cabin). Each comparison: 8 blocks of 4 s (1 s left out), ON/OFF in turn, the medians of the frame's GPU ms, CPU work and frame
//   interval (FLIGHT_REC) and of SKY_GLARE.update's own ms (the visibility test); ON minus OFF, the mean of 4 pairs.
//   Outside (chase): live vs without glare / without sun rays / without bloom / none; the glare quads drawn or not.
//   The seat (cockpit): live vs without glare / without sun rays / without bloom / none; the OLD way vs live (what GLARE-SEAT saves).
//   (the 18:49 1060 legs had gs 0/1 labelled the wrong way round: gs 0 is the old way, not the live game)
//   node glare_cost.js <flyDiy dir> <out dir> [--secs 900] [--soft] [--strings]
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
const PAGE = 'C', SECS = +arg('secs', 480), END = Date.now() + SECS * 1000, left = () => (STRINGS ? 9999 : (END - Date.now()) / 1000);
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
  const rig = STRINGS ? fakeRig() : await require(path.join(T, 'tools', 'page_rig.js')).start({ cap: 1500, boot: 700, size: '1920x1080', page: 'index.html', headed: !SOFT, soft: SOFT, needGpu: !SOFT, name: 'glare-cost', q: 'gfx=medium',
    seed: { 'flydiy.wip': fs.readFileSync(path.join(T, 'builds/cessna172r_2026-11-08.json'), 'utf8'), 'flydiy.route': JSON.stringify({ from: 'HOME', dest: 'CIRCUIT' }) } });
  const res = { gpu: rig.gpu, cost: {}, probes: {}, notes: [] };
  const J = js => rig.J(js), J0 = async js => { const v = await rig.J(js); return typeof v === 'string' && /^[[{]/.test(v) ? JSON.parse(v) : v; };
  const probe = async n => J0('(async () => JSON.stringify(await __OG.probe(' + (n || 40) + ')))()');
  const med = a => { const b = a.filter(v => v === v && v != null).sort((x, y) => x - y); return b.length ? +b[b.length >> 1].toFixed(3) : null; };
  const block = async (st, secs) => { await J('(__OG.set(' + JSON.stringify(st) + '), 1)'); await sleep(1000);
    await J('(__OG.um(true), 1)'); const f0 = +(await J('FLIGHT_REC.rec.frame')); await sleep((secs - 1) * 1000); const f1 = +(await J('FLIGHT_REC.rec.frame')); const um = await J0('JSON.stringify(__OG.um(false))');
    const rows = await J0('JSON.stringify((() => { const R = FLIGHT_REC.rec, o = []; for (let f = ' + f0 + '; f < ' + f1 + '; f++) { const r = R.row(f); if (r && r.dt === r.dt) o.push([r.dt, r.work, r.gpu]); } return o; })())');
    return { frames: rows.length, dt: med(rows.map(r => r[0])), work: med(rows.map(r => r[1])), gpu: med(rows.map(r => r[2]).filter(x => x > 0)), upd: med(um), updN: um.length }; };
  const leg = async (name, on, off, secs = 4) => { if (left() < secs * 8 + 10) { log('the clock: "' + name + '" not run'); res.notes.push('not run: ' + name); return null; }
    const B = []; for (let i = 0; i < 8; i++) { const isOn = i % 2 === 0, m = await block(isOn ? on : off, secs); m.on = isOn; B.push(m); }
    const dd = k => { const d = []; for (let i = 0; i < 8; i += 2) if (B[i][k] != null && B[i + 1][k] != null) d.push(B[i][k] - B[i + 1][k]); return d.length ? +(d.reduce((a, b) => a + b, 0) / d.length).toFixed(3) : null; };
    const r = { blocks: B, onMinusOff: { gpu: dd('gpu'), work: dd('work'), upd: dd('upd'), dt: dd('dt') } }; res.cost[name] = r;
    log('COST ' + name + ' | ON minus OFF (mean of 4 pairs): GPU ' + r.onMinusOff.gpu + ' ms, CPU work ' + r.onMinusOff.work + ' ms, of it the visibility test ' + r.onMinusOff.upd + ' ms, frame ' + r.onMinusOff.dt + ' ms | ON gpu ' + B.filter(b => b.on).map(b => b.gpu).join('/') + ', OFF gpu ' + B.filter(b => !b.on).map(b => b.gpu).join('/') + ' | frame ON ' + B.filter(b => b.on).map(b => b.dt).join('/') + ', OFF ' + B.filter(b => !b.on).map(b => b.dt).join('/'));
    return r; };
  const view = async m => { for (let i = 0; i < 4; i++) { await J("(FLIGHT_PROBE.camMode('" + m + "'), 1)"); await J('__OG.frames(40)'); if ((await J('FLIGHT_PROBE.camModeNow()')) === m) return true; } return STRINGS; };
  try {
    log('gpu', rig.gpu); await rig.fly(); await sleep(3000);
    if (!(await J('!!(window.SKY_GLARE && SKY_GLARE.GS && "raysVis" in SKY_GLARE && window.GFX && GFX.set)'))) throw new Error('this build lacks GLARESEAT-2 (raysVis) or GFX');
    const g0 = await J0('JSON.stringify(GFX.get())'); res.rows0 = { glare: g0.glare, bloom: g0.bloom, rays: g0.rays, preset: g0.preset, gs: await J('SKY_GLARE.GS.on') }; log('rows as booted', JSON.stringify(res.rows0));
    res.skip = STRINGS ? { ok: true } : await rig.skipToLineUp({ waitMs: 4000 }); if (!res.skip.ok) res.notes.push('THE SKIP: ' + res.skip.why);
    await J(PAUSE); log('hook', await J(HOOK));
    await J("(DAY_CLOCK.preset('golden'), 1)"); await J('__OG.frames(60)');
    const LIVE = { glare: 'on', bloom: res.rows0.bloom === 'off' ? 'soft' : res.rows0.bloom, rays: 'on', gs: 1, noq: false };
    const W = o => Object.assign({}, LIVE, o), NONE = W({ glare: 'off', bloom: 'off', rays: 'off' });
    // OUTSIDE
    if (!(await view('chase'))) res.notes.push('the chase view did not hold');
    res.probes.outside = await probe(60); log('outside probe', JSON.stringify(res.probes.outside)); if (!(res.probes.outside.ndc && res.probes.outside.ndc[2])) res.notes.push('OUTSIDE: the sun is not on the screen');
    await leg('outside: live vs without glare', LIVE, W({ glare: 'off' }));
    await leg('outside: live vs without sun rays', LIVE, W({ rays: 'off' }));
    await leg('outside: live vs without bloom', LIVE, W({ bloom: 'off' }));
    await leg('outside: live vs none of the three', LIVE, NONE);
    await leg('outside: the glare quads drawn vs not', LIVE, W({ noq: true }));
    // THE SEAT
    if (!(await view('cockpit'))) throw new Error('the cockpit view never held');
    res.probes.seat = await probe(60); log('seat probe', JSON.stringify(res.probes.seat)); if (!(res.probes.seat.ndc && res.probes.seat.ndc[2])) res.notes.push('THE SEAT: the sun is not on the screen');
    await leg('seat: live vs without glare', LIVE, W({ glare: 'off' }));
    await leg('seat: live vs without sun rays', LIVE, W({ rays: 'off' }));
    await leg('seat: live vs without bloom', LIVE, W({ bloom: 'off' }));
    await leg('seat: live vs none of the three', LIVE, NONE);
    await leg('seat: the OLD way (gs 0, rays walk the cabin) vs live', W({ gs: 0 }), LIVE);
    log('TABLE ' + JSON.stringify(Object.fromEntries(Object.entries(res.cost).map(([k, v]) => [k, v.onMinusOff]))));
  } catch (e) { log('FAIL', e && e.stack || e); try { log(JSON.stringify(await rig.why()).slice(0, 2000)); } catch (e2) {} process.exitCode = 1; }
  finally { try { if (res.rows0) await rig.J('(__OG.set(' + JSON.stringify({ glare: res.rows0.glare, bloom: res.rows0.bloom, rays: res.rows0.rays, gs: 1, noq: false }) + '), 1)'); } catch (e) {}
    fs.writeFileSync(path.join(OUT, 'glare_cost.json'), JSON.stringify(res, null, 1)); await rig.close(); }
})();
