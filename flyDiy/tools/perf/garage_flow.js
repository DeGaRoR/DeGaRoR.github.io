#!/usr/bin/env node
// garage_flow.js - THE GARAGE CONTRACT (GARAGE-STALLS R0, PERF-LEAD 7 Dec 2026). The user, after the beta tester's GTX 1060
// log: "I much prefer seeing my plane interactively than a loading screen ... the freezes and the lags are not [fine]. Can't
// we just properly separate these tracks and keep absolute garage responsiveness?" and "We should determine the minimum for
// loading, and it might be almost only the plane, then background loading everything, without lags."
//
// One boot of <repo> through page_rig, the Cessna 172R T-RUEX seeded as the working build. From the moment the boot's screen
// lifts (the garage's first interactive frame) to the end of the background load (FLYDIY_LAB.gfS done) plus --tail s, the
// hand of a player runs every frame: the camera orbited (pointer drags on the canvas, one way then back) and a slider dragged
// (the wing span: an input a frame for 1.5 s, then its release), a drag every few seconds. Then the game's own flight log is
// read (FLIGHT_REC: frames, programs, events) and judged:
//   interactiveMs   the screen lifted, ms after the page's start (the CRITICAL PATH: lower is better)
//   frames          in the window: count, median, p90, worst, over 100 ms (the 104 ms rule), the cap
//   firstDrawLinks  programs linked AT THEIR FIRST DRAW in the window (ctx not 'compile', blocked > 20 ms): the contract says 0
//   repeats         owners linked more than once in the whole boot + window (a late variant: the env map, the lights, the tier)
//   bgDoneMs        the background load's end, ms after the page's start
// THE CONTRACT (the definition of done): no frame over 100 ms in the window, the median under the cap, firstDrawLinks 0.
//
// Usage: node tools/perf/garage_flow.js --repo <built tree> --out <dir> [--soft] [--size 960x540] [--q k=v&..] [--label x]
//          [--cap 2400] [--secs 900] [--tail 10] [--row p_wgSpan] [--card builds/cessna172r_2026-11-08.json] [--skip S] [--profile S]
//          [--fly now|after]
//   --fly    TIME TO THE WORLD (the user 8 Dec: "how much time did we need to actually get to the world is what matters"): Go
//            pressed (rig.fly: the cover waited for, never pressed through) - now: at the garage's lift, no hand (the player who
//            goes straight out); after: when the hand ends (the background done + tail). res.fly = { goAt, flyingAt, goToFlyMs }
//   res.big  every frame of 400 ms or more in the whole log (any screen): the BIG FREEZES the user ranks first (8 Dec)
//   --skip S the boot's own Skip button pressed S s after the load (a player's path; the beta tester's watchdog lift, 45.8 s, is the
//            same lift): the chain then finishes UNDER the garage on screen, the case the contract must hold
//   --soft   software GL (SwiftShader, headless): no GPU slot, a CPU token. Its compiles run in the GPU process on the CPU,
//            the slow-compile case (the 1060's D3D11). Its FRAMES are slow on their own (every pixel on the CPU): read the
//            counters (firstDrawLinks, repeats, interactiveMs) there; the frame contract wants a real GPU (a slot, headed).
// Writes <out>/flightlog.json and <out>/garage_flow.json; prints one verdict line. Exit 0 = ran (the verdict is in the JSON).
'use strict';
const fs = require('fs'), path = require('path');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; };
const REPO = path.resolve(opt('repo', path.join(__dirname, '..', '..', '..'))), OUT = path.resolve(opt('out', 'garage_flow'));
const SOFT = argv.includes('--soft'), SIZE = opt('size', SOFT ? '960x540' : '1920x1080'), LABEL = opt('label', path.basename(REPO));
const SKIP = +opt('skip', 0), CAP = +opt('cap', 2400), SECS = +opt('secs', 900), TAIL = +opt('tail', 10), ROW = opt('row', 'p_wgSpan');
const CARD = path.resolve(path.join(__dirname, '..', '..'), opt('card', 'builds/cessna172r_2026-11-08.json'));
const PROF = +opt('profile', 0), FLY = opt('fly', '');   // page seconds: V8's sampling profiler from then to the hand's end (0 = none)
const log = s => console.log(new Date().toTimeString().slice(0, 8) + ' ' + s);
fs.mkdirSync(OUT, { recursive: true });

// THE HAND, in the page: a frame loop (rAF) until the background load is done (+ tail) or the time is up
const HAND = (secs, tail, row) => `(async () => {
  const LAB = window.FLYDIY_LAB, cv = document.getElementById('c'), T0 = performance.now(), H = { orbit: 0, ticks: 0, drags: 0, releases: 0, row: null, err: null, bgDoneAt: null, end: null };
  const r = cv.getBoundingClientRect(), cx = r.left + r.width * 0.5, cy = r.top + r.height * 0.45;
  const pe = (el, type, x, y, b) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'mouse', isPrimary: true, clientX: x, clientY: y, button: 0, buttons: b }));
  const raf = () => new Promise(res => requestAnimationFrame(res));
  const slider = () => { const all = [...document.querySelectorAll('input[type=range]#' + ${JSON.stringify(row)} + ', input[type=range][id="' + ${JSON.stringify(row)} + '"]')]; return all.find(e => e.offsetParent !== null) || all[0] || null; };
  let f = 0, ox = 0, dir = 1, drag = null, nextDrag = 2000, tailFrom = null;
  try {
    pe(cv, 'pointerdown', cx, cy, 1);
    for (;;) {
      await raf(); f++;
      const t = performance.now() - T0;
      const bgDone = !LAB || !LAB.gfS || (LAB.gfS.done && !LAB.gfS.running);
      if (bgDone && H.bgDoneAt == null) { H.bgDoneAt = performance.now(); tailFrom = t; }
      if ((tailFrom != null && t - tailFrom > ${tail} * 1000) || t > ${secs} * 1000) break;
      // the orbit: 3 px a frame, 80 frames one way then back (a pointer held down, as a hand turns the view)
      ox += 3 * dir; if (Math.abs(ox) > 240) { dir = -dir; } pe(window, 'pointermove', cx + ox, cy, 1); pe(cv, 'pointermove', cx + ox, cy, 1); H.orbit++;
      // the slider: a drag of 45 frames every few seconds, an input a frame, then its release
      if (!drag && t > nextDrag) { const el = slider(); if (el) { H.row = el.id; drag = { el, x0: +el.value, k: 0, sg: (H.drags % 2 ? -1 : 1) }; pe(el, 'pointerdown', 0, 0, 1); H.drags++; } nextDrag = t + 4000; }
      if (drag) { const el = drag.el, lo = +el.min, hi = +el.max, span = (hi - lo) * 0.12;
        drag.k++; el.value = String(Math.min(hi, Math.max(lo, drag.x0 + drag.sg * span * (0.5 * drag.k / 45 + 0.5 * Math.sin(Math.PI * drag.k / 45)))));
        el.dispatchEvent(new Event('input', { bubbles: true })); H.ticks++;
        if (drag.k >= 45) { el.value = String(Math.min(hi, Math.max(lo, drag.x0 + drag.sg * span * 0.5)));   // (released AWAY from the start, +/- in turn: the release rebuilds the detail layers - the slices - and the value never drifts; * Garage 7 Dec)
          el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
          pe(window, 'pointerup', 0, 0, 0); H.releases++; drag = null; } }
    }
  } catch (e) { H.err = String(e && e.message || e); }
  try { pe(window, 'pointerup', cx + ox, cy, 0); pe(cv, 'pointerup', cx + ox, cy, 0); } catch (e) {}
  H.end = performance.now(); H.frames = f; H.gf = LAB && LAB.gfS ? { done: LAB.gfS.done, running: LAB.gfS.running, why: LAB.gfS.why || null, err: LAB.gfS.err || null } : null;
  return JSON.stringify(H); })()`;

function judge(L, H, gone) {
  const f = L.frames, FL = L.header.flags, P = L.programs || [];
  const t0 = gone, t1 = H.end;
  const idx = []; for (let i = 0; i < f.n; i++) { const t = f.t[i]; if (t > t0 && t <= t1 && (f.flags[i] & FL.garage)) idx.push(i); }
  const dts = idx.map(i => f.dt[i]).filter(v => v != null).sort((a, b) => a - b);
  const q = p => dts.length ? +dts[Math.min(dts.length - 1, Math.floor(p * dts.length))].toFixed(1) : null;
  const over = idx.filter(i => f.dt[i] > 104).map(i => [Math.round(f.t[i]), Math.round(f.dt[i])]);
  const own = p => [].concat(p.own).join('+');
  const fdl = P.filter(p => p.t > t0 && p.t <= t1 && p.ctx !== 'compile' && (p.waitMs || 0) > 20).map(p => [Math.round(p.t), Math.round(p.waitMs), own(p).slice(0, 80), p.step]);
  const seen = {}; for (const p of P) { if (p.t > t1) continue; seen[own(p)] = (seen[own(p)] || 0) + 1; }
  const rep = Object.entries(seen).filter(([k, v]) => v > 1);
  const blockAll = Math.round(P.filter(p => p.t <= t1).reduce((a, p) => a + (p.waitMs || 0), 0));
  const capMs = 1000 / 30;
  return { window: { fromMs: Math.round(t0), toMs: Math.round(t1), frames: idx.length },
    frames: { median: q(0.5), p90: q(0.9), worst: dts.length ? Math.round(dts[dts.length - 1]) : null, over100: over.length, over100At: over.slice(0, 30) },
    firstDrawLinks: fdl.length, firstDrawList: fdl.slice(0, 40), programs: P.filter(p => p.t <= t1).length, blockedMsAll: blockAll,
    repeats: rep.reduce((a, [k, v]) => a + v - 1, 0), ownersRepeated: rep.length, worstRepeats: rep.sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => v + 'x ' + k.slice(0, 60)),
    contract: { noFrameOver100: over.length === 0, medianUnderCap: q(0.5) != null && q(0.5) <= capMs + 1.5, noFirstDrawLinks: fdl.length === 0 } };
}

(async () => {
  const rig = await require(path.join(__dirname, '..', 'page_rig.js')).start({ size: SIZE, cap: CAP, headed: !SOFT, needGpu: !SOFT, soft: SOFT,
    boot: Math.max(300, CAP - 120), repo: REPO, name: 'garage-flow', allowBootFailure: SKIP > 0 /* a press of Skip is the boot's fail('skipped by the user'): the player's own path, a healthy start here */, q: opt('q', undefined), init: SKIP > 0 ? `setTimeout(function () { try { if (window.BOOT && BOOT.state === 'loading') { var b = document.getElementById('bootSkip'); if (b) b.click(); } } catch (e) {} }, ${SKIP * 1000});` : undefined, seed: { 'flydiy.wip': fs.readFileSync(CARD, 'utf8') } });
  const res = { label: LABEL, repo: REPO, soft: SOFT, size: SIZE, when: new Date().toISOString(), gpu: rig.gpu };
  try {
    const gone = await rig.J(`(() => { const L = (window.BOOT && BOOT.log) || []; const g = L.filter(e => e.k === 'gone' || e.k === 'ready' || e.k === 'fail'); return { now: performance.now(), log: g.map(e => [e.k, Math.round(e.t), e.reason || null]) }; })()`);
    res.boot = gone; const goneT = (gone.log.find(e => e[0] === 'gone') || [null, gone.now])[1];
    res.interactiveMs = goneT; log('screen gone at ' + (goneT / 1000).toFixed(1) + ' s ' + JSON.stringify(gone.log));
    // --profile <s> (PERF-LEAD 8 Dec): V8's sampling profiler from page second s to the hand's end (1 ms samples, ~1-3 % CPU),
    // <out>/profile.cpuprofile (DevTools reads it) + profile_at.json (the page's performance.now() when it started: the
    // samples' clock is another base) - names the functions inside the world build's long tasks behind the garage
    let profOn = null;
    if (PROF > 0) { const now0 = await rig.ev('performance.now()');
      profOn = new Promise(r => setTimeout(r, Math.max(0, PROF * 1000 - now0))).then(async () => {
        await rig.cmd('Profiler.enable'); await rig.cmd('Profiler.setSamplingInterval', { interval: 1000 });
        await rig.cmd('Profiler.start'); const at = await rig.ev('performance.now()'); log('profiler on at ' + (at / 1000).toFixed(1) + ' s'); return at; })
        .catch(e => { log('profiler: ' + (e && e.message)); return null; }); }
    const H = FLY === 'now' ? { end: await rig.ev('performance.now()'), bgDoneAt: null, skipped: 'fly now: no hand' } : JSON.parse(await rig.ev(HAND(SECS, TAIL, ROW), (SECS + TAIL + 120) * 1000));
    if (profOn) { const at = await profOn;
      if (at != null) { try { const p = await rig.cmd('Profiler.stop'); const prof = p && (p.profile || (p.result && p.result.profile));
        if (prof) { fs.writeFileSync(path.join(OUT, 'profile.cpuprofile'), JSON.stringify(prof)); fs.writeFileSync(path.join(OUT, 'profile_at.json'), JSON.stringify({ pageMs: at, startTime: prof.startTime })); res.profile = { pageMs: Math.round(at), samples: (prof.samples || []).length }; }
        else res.profile = { error: 'no profile in ' + JSON.stringify(p).slice(0, 200) }; } catch (e) { res.profile = { error: String(e && e.message) }; } } }
    res.hand = H; res.bgDoneMs = H.bgDoneAt != null ? Math.round(H.bgDoneAt) : null;
    if (FLY) { const goAt = await rig.ev('performance.now()'); let err = null;
      try { await rig.fly({ tries: 8, coverMs: 900000, timeoutMs: 900000 }); } catch (e) { err = String(e && e.message || e); }
      const flyAt = await rig.ev('performance.now()');
      res.fly = { mode: FLY, goAt: Math.round(goAt), flyingAt: Math.round(flyAt), goToFlyMs: Math.round(flyAt - goAt), ok: !!rig.flying && !err, err };
      log('FLY ' + FLY + ': Go at ' + (goAt / 1000).toFixed(1) + ' s, flying at ' + (flyAt / 1000).toFixed(1) + ' s (' + ((flyAt - goAt) / 1000).toFixed(1) + ' s)' + (err ? ' ERR ' + err : '')); }
    log('hand: ' + JSON.stringify(H));
    const n = await rig.ev("window.__GFLOG = FLIGHT_REC.rec.logParts().join(''); __GFLOG.length");
    const fd = fs.openSync(path.join(OUT, 'flightlog.json'), 'w');
    for (let a = 0; a < n; a += 4000000) fs.writeSync(fd, await rig.ev(`__GFLOG.slice(${a}, ${a + 4000000})`));
    fs.closeSync(fd);
    const L = JSON.parse(fs.readFileSync(path.join(OUT, 'flightlog.json'), 'utf8'));
    Object.assign(res, judge(L, H, goneT));
    { const f = L.frames, big = []; for (let i = 0; i < f.n; i++) if (f.dt[i] >= 400) big.push([Math.round(f.t[i]), Math.round(f.dt[i])]); res.big = big; log('big frames (>= 400 ms): ' + big.length + ' ' + JSON.stringify(big.slice(0, 20))); }
    const C = res.contract;
    log('VERDICT ' + LABEL + ': interactive at ' + (res.interactiveMs / 1000).toFixed(1) + ' s, background done at ' + (res.bgDoneMs != null ? (res.bgDoneMs / 1000).toFixed(1) + ' s' : '-') +
      '; frames ' + res.window.frames + ' median ' + res.frames.median + ' p90 ' + res.frames.p90 + ' worst ' + res.frames.worst + ' over100 ' + res.frames.over100 +
      '; first-draw links ' + res.firstDrawLinks + '; programs ' + res.programs + ' (repeats ' + res.repeats + ', blocked ' + res.blockedMsAll + ' ms)' +
      ' | contract ' + (C.noFrameOver100 && C.medianUnderCap && C.noFirstDrawLinks ? 'MET' : 'NOT MET ' + JSON.stringify(C)));
  } catch (e) { res.error = String(e && e.stack || e); log('FAILED ' + res.error); try { res.why = await rig.why(); } catch (e2) {} }
  finally { fs.writeFileSync(path.join(OUT, 'garage_flow.json'), JSON.stringify(res, null, 1)); await rig.close(); }
})();
