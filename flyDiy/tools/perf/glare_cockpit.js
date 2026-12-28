#!/usr/bin/env node
// glare_cockpit.js - THE SUN'S GLARE FROM THE SEAT, for the user's sheet (A0 28 Dec 19:30, made simpler 20:35): never an air launch.
//   The page boots with the autopilot flying (flydiy.flManual 0, the route HOME -> CIRCUIT), Go, the game's own Skip (rig.skipToLineUp:
//   lined up at the hold), PAUSED there for good - no take-off, no climb.
//   THE HOUR: DAY_CLOCK.set to the season's date/utc whose sun stands 7-10 deg up nearest the nose's heading (DAY.makeDay on a scratch
//   day; the grid azimuth = the world azimuth, checked against the live sun when it is up). THE HEAD, not the plane: the pilot's look
//   turned (the game's own right-drag in the cockpit view, as a player does) until the sun is within ndc x +-0.5 and the glare's own
//   visibility test reads over 0.5 (a few degrees more past a strut or pillar). Then four stills from the seat: as in the game (glare on,
//   the live seat rays GS 0, bloom at the row, sun rays on), without glare, without bloom, without sun rays. No still of a broken plane.
//   (20:33 run: the first form tied the azimuths with a second reading after sunset - the glare follows the MOON then - and aimed 38 deg
//   off; 18:58 run: glare_slot2 lacked the flManual seed and its C172 sat lined up.)
//   node glare_cockpit.js <flyDiy dir> <out dir> --page A|B [--secs 600] [--soft] [--strings]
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
const AZ = v => ((Math.atan2(v[0], -v[2]) * 57.29578) % 360 + 360) % 360, wrap = a => ((a + 540) % 360) - 180;
(async () => {
  const rig = STRINGS ? fakeRig() : await require(path.join(T, 'tools', 'page_rig.js')).start({ cap: 1500, boot: 700, size: '1920x1080', page: 'index.html', headed: !SOFT, soft: SOFT, needGpu: !SOFT, name: 'glare-cockpit-' + PAGE, q: 'gfx=medium',
    seed: { 'flydiy.wip': fs.readFileSync(path.join(T, BUILD), 'utf8'), 'flydiy.route': JSON.stringify({ from: 'HOME', dest: 'CIRCUIT' }), 'flydiy.flManual': '0' } });
  const res = { page: PAGE, plane: NAME, gpu: rig.gpu, stills: {}, diffs: {}, notes: [] };
  const J = js => rig.J(js), J0 = async js => { const v = await rig.J(js); return typeof v === 'string' && /^[[{]/.test(v) ? JSON.parse(v) : v; };
  const eyeL = () => J0("JSON.stringify((() => { const m = FLIGHT_PROBE.model(), c = FLIGHT_PROBE.camera(); m.grp.updateMatrixWorld(true); const l = m.grp.worldToLocal(c.position.clone()); return { mode: FLIGHT_PROBE.camModeNow(), l: [l.x, l.y, l.z] }; })())");
  const cockpit = async tag => { let e = null; for (let i = 0; i < 4; i++) { await J("(FLIGHT_PROBE.camMode('cockpit'), 1)"); await J('__OG.frames(40)'); e = await eyeL(); if (e.mode === 'cockpit') break; } log('cockpit (' + tag + ')', JSON.stringify(e)); return e; };
  const probe = async n => J0('(async () => JSON.stringify(await __OG.probe(' + (n || 40) + ')))()');
  const shot = async (tag, st) => { if (left() < 20) { log('the clock: ' + tag + ' not shot'); return null; }
    const brk = await J('(() => { const D = FLIGHT_PROBE.damage(); return D ? (D.breaks || 0) : -1; })()');
    if (+brk > 0) { log(tag, 'NOT SHOT: ' + brk + ' member(s) broken'); res.notes.push('NOT SHOT, A MEMBER BROKEN: ' + tag); return null; } if (+brk < 0) res.notes.push('no damage record before ' + tag + ' (no yield)');
    const q = await J0('(async () => JSON.stringify(await __OG.shot(' + JSON.stringify(tag) + ',' + JSON.stringify(st) + ', 90)))()');
    if (q.miss) { log(tag, 'MISS', q.miss); return null; } if (q.png) fs.writeFileSync(path.join(OUT, NAME + '_' + tag + '.png'), Buffer.from(q.png, 'base64')); delete q.png; res.stills[tag] = q; log('STILL ' + JSON.stringify(q)); return q; };
  const vs = async (a, b) => { const d = await J0('JSON.stringify(__OG.vs(' + JSON.stringify(a) + ',' + JSON.stringify(b) + '))'); res.diffs[a + ' vs ' + b] = d; log('DIFF ' + a + ' vs ' + b + ' ' + JSON.stringify(d)); return d; };
  const sunNow = () => J0('JSON.stringify((() => { const D0 = DAY_CLOCK.day(), f = FLIGHT_PROBE.camera().getWorldDirection(new THREE.Vector3()); return { date: D0.date, utc: D0.utc, el: D0.sunEl, azG: D0.sunAzGrid, d: __OG.last().dir, f: [f.x, f.y, f.z] }; })())');
  const setClock = async (date, utc) => { await J('(DAY_CLOCK.set(' + JSON.stringify({ date, utc }) + '), 1)'); await J('__OG.frames(60)'); };
  // the pilot's look: the game's right-drag on the canvas (the cockpit view's own mouse look); a paused page may need 0.4 s of play to move it
  const DRAG = "window.__HD = dx => { const c = document.getElementById('c'), o = { bubbles: true, pointerId: 7, isPrimary: true, clientX: 800, clientY: 450 }; c.dispatchEvent(new PointerEvent('pointerdown', Object.assign({}, o, { button: 2, buttons: 2 }))); window.dispatchEvent(new PointerEvent('pointermove', Object.assign({}, o, { button: -1, buttons: 2, clientX: 800 + dx }))); window.dispatchEvent(new PointerEvent('pointerup', Object.assign({}, o, { button: 2, buttons: 0, clientX: 800 + dx }))); return 1; }";
  const fwd = () => J0('JSON.stringify((() => { const f = FLIGHT_PROBE.camera().getWorldDirection(new THREE.Vector3()); return [f.x, f.y, f.z]; })())');
  const look = async dx => { const f0 = await fwd(); await J('__HD(' + Math.round(dx) + ')'); await J('__OG.frames(20)'); let f1 = await fwd();
    if (!STRINGS && Math.abs(wrap(AZ(f1) - AZ(f0))) < 0.5 && Math.abs(dx) > 5) { await J(PLAY); await sleep(400); await J(PAUSE); await J('__OG.frames(20)'); f1 = await fwd(); res.notes.push('the look needed 0.4 s of play'); }
    return +wrap(AZ(f1) - AZ(f0)).toFixed(1); };
  const FOUR = live => [['as_game', live], ['no_glare', Object.assign({}, live, { glare: 'off' })], ['no_bloom', Object.assign({}, live, { bloom: 'off' })], ['no_rays', Object.assign({}, live, { rays: 'off' })]];
  try {
    log('gpu', rig.gpu, 'page', PAGE, NAME); await rig.fly(); await sleep(3000);
    if (!(await J('!!(window.SKY_GLARE && SKY_GLARE.GS && "raysVis" in SKY_GLARE && window.GFX && GFX.set && typeof DAY !== "undefined" && DAY.makeDay && window.DAY_CLOCK && DAY_CLOCK.set)'))) throw new Error('this build lacks GLARESEAT-2 (raysVis), GFX, DAY.makeDay or DAY_CLOCK.set');
    const g0 = await J0('JSON.stringify(GFX.get())'); res.rows0 = { glare: g0.glare, bloom: g0.bloom, rays: g0.rays, preset: g0.preset }; log('rows as booted', JSON.stringify(res.rows0));
    res.skip = STRINGS ? { ok: true } : await rig.skipToLineUp({ waitMs: 4000 }); if (!res.skip.ok) res.notes.push('THE SKIP: ' + res.skip.why);
    await J(PAUSE); log('hook', await J(HOOK)); await J('(' + DRAG + ', 1)');
    const LIVE = { glare: 'on', bloom: res.rows0.bloom === 'off' ? 'soft' : res.rows0.bloom, rays: 'on', gs: 0, noq: false };
    await J('(__OG.set(' + JSON.stringify(LIVE) + '), 1)');
    const e0 = await cockpit('lined up'); if (e0.mode !== 'cockpit') throw new Error('the cockpit view never held at the line-up');
    // THE HOUR: the grid azimuth checked against the live sun (only while it is up: under the horizon the glare follows the moon)
    const a = await sunNow(), nose = AZ(a.f || [0, 0, -1]); res.sun0 = a;
    if (a.el > 1 && a.d) { const dz = wrap(AZ(a.d) - a.azG); res.gridVsWorld = +dz.toFixed(2); log('the live sun: grid az ' + (+a.azG).toFixed(1) + ', world az ' + AZ(a.d).toFixed(1) + ' (' + dz.toFixed(2) + ' deg apart)'); if (Math.abs(dz) > 3) res.notes.push('THE GRID AZIMUTH IS ' + dz.toFixed(1) + ' deg off the world\'s: the hour aims by the world reading'); }
    const gT = ((nose - (res.gridVsWorld != null && Math.abs(res.gridVsWorld) > 3 ? res.gridVsWorld : 0)) % 360 + 360) % 360; log('the nose az ' + nose.toFixed(1) + ', the grid az wanted ' + gT.toFixed(1));
    let cands = await J0(`JSON.stringify((() => { const D0 = DAY_CLOCK.day(), p = DAY.makeDay({ date: D0.date, utc: D0.utc }, D0.geo), out = [], y = D0.date.slice(0, 4), dates = [];
      for (let m = 5; m <= 9; m++) for (let dd = 1; dd <= 28; dd += 3) { const s = y + '-' + String(m).padStart(2, '0') + '-' + String(dd).padStart(2, '0'); if (s >= y + '-05-20' && s <= y + '-09-30') dates.push(s); }
      for (const date of dates) for (let utc = 0; utc < 86400; utc += 120) { p.set({ date, utc }); const el = p.sunEl, az = p.sunAzGrid; if (!(el >= 7 && el <= 10)) continue;
        out.push({ date, utc, el: +el.toFixed(2), az: +az.toFixed(1), dAz: +Math.abs(((az - ${gT} + 540) % 360) - 180).toFixed(1) }); }
      out.sort((x, y) => x.dAz - y.dAz); return out.slice(0, 8); })())`);
    if (!Array.isArray(cands)) cands = STRINGS ? [{ date: '2026-06-21', utc: 70000, el: 8, az: 0, dAz: 1 }] : [];
    res.cands = cands; log('HOURS nearest the nose: ' + JSON.stringify(cands.slice(0, 4)));
    if (!cands.length) throw new Error('no hour in the season puts the sun 7-10 deg up (target grid az ' + gT.toFixed(1) + ')');
    const c = cands[0]; await setClock(c.date, c.utc); await cockpit('the hour'); res.hour = c;
    const s1 = await sunNow(); log('THE HOUR ' + JSON.stringify(c) + ': the sun ' + (+s1.el).toFixed(1) + ' deg up, ' + wrap(AZ(s1.d || [0, 0, -1]) - nose).toFixed(1) + ' deg from the nose');
    // THE HEAD: turn the look until the sun is within ndc x +-0.5 and seen (vis > 0.5)
    let p = await probe(40), k = 160, turned = 0; log('HEAD start ' + JSON.stringify(p));
    for (let i = 0; i < 8; i++) {
      const x = p.ndc && p.ndc[2] ? p.ndc[0] : (p.ndc ? -Math.sign(p.ndc[0] || 1) * 1.5 : 1.5);
      if (Math.abs(x) <= 0.5 && p.vis > 0.5) break;
      const dx = Math.abs(x) <= 0.5 ? 30 * Math.sign(k * x || 1) : Math.max(-320, Math.min(320, x * k));
      const dAz = await look(dx); turned += dAz; const p2 = await probe(30); log('HEAD drag ' + Math.round(dx) + ' px -> the look ' + dAz + ' deg, ' + JSON.stringify(p2));
      if (p2.ndc && p2.ndc[2] && p.ndc && p.ndc[2] && Math.abs(p2.ndc[0] - p.ndc[0]) > 0.02) k = Math.max(-600, Math.min(600, dx / (p.ndc[0] - p2.ndc[0])));
      else if (p2.ndc && p.ndc && Math.abs(p2.ndc[0] || 0) > Math.abs(p.ndc[0] || 0)) k = -k;
      p = p2; }
    res.head = { turnedDeg: +turned.toFixed(1), probe: p }; const ok = p.ndc && p.ndc[2] && Math.abs(p.ndc[0]) <= 0.5 && p.vis > 0.5;
    log((ok ? 'HEAD SET: ' : 'HEAD NOT SET: ') + 'the look turned ' + turned.toFixed(1) + ' deg, the sun at ' + JSON.stringify(p));
    if (!ok) throw new Error('the sun is not within ndc x 0.5 with vis > 0.5 from the seat (' + JSON.stringify(p) + ') - no stills');
    const e1 = await eyeL(); res.eyeCm = +(Math.hypot(e1.l[0] - e0.l[0], e1.l[1] - e0.l[1], e1.l[2] - e0.l[2]) * 100).toFixed(1); log('the eye ' + res.eyeCm + ' cm from the lined-up seat eye, ' + e1.mode);
    for (const [t, s] of FOUR(LIVE)) await shot('seat_' + t, s); await J('(__OG.set(' + JSON.stringify(LIVE) + '), 1)');
    for (const [t] of FOUR(LIVE).slice(1)) await vs('seat_as_game', 'seat_' + t);
    log('FOUR STILLS: ' + Object.keys(res.stills).length + ' of 4');
  } catch (e) { log('FAIL', e && e.stack || e); try { log(JSON.stringify(await rig.why()).slice(0, 2000)); } catch (e2) {} process.exitCode = 1; }
  finally { try { if (res.rows0) await rig.J('(__OG.set(' + JSON.stringify({ glare: res.rows0.glare, bloom: res.rows0.bloom, rays: res.rows0.rays, gs: 1, noq: false }) + '), 1)'); } catch (e) {}
    fs.writeFileSync(path.join(OUT, 'glare_cockpit_' + PAGE + '.json'), JSON.stringify(res, null, 1)); await rig.close(); }
})();
