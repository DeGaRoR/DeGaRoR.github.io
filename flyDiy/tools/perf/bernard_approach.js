#!/usr/bin/env node
// bernard_approach.js - BERNARD's part (a), THE APPROACH (WS-214; the user's "FPS overall and especially on approach"; the
// definition is tools/perf/bernard.sh's header - change nothing here without changing it there and starting a new series).
// One headed boot through page_rig at 5120x1440 of <repo> (a BUILT tree), the Cessna 172R T-RUEX seeded as the working build,
// the preset 'gamer'; Go until flying; the aircraft placed at HOME's runway threshold (paused); then the free eye flown along the
// runway axis from 900 m out to the threshold, 60 -> 5 m AGL (the last 20 % of the path at 5 m), 1.33 m a frame (40 m/s at
// 30 fps), 700 frames, one eye a frame. Read from the game's own flight recorder (FLIGHT_REC.rec.val): dt, work, gpu, calls, tris.
// Out: JSON { label, gpu, bands: { '30-60 m': {...}, '<30 m': {...} } } - each band: frame ms median / p95, the share at
// 30 fps (dt < 40 ms), the GPU ms median / p90, the CPU work median, draws, triangles.
// Usage: node tools/perf/bernard_approach.js --repo <built tree> --out <file.json> [--label name] [--cap 900] [--smoke]
'use strict';
const fs = require('fs'), path = require('path');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const REPO = path.resolve(opt('repo', path.join(__dirname, '..', '..', '..'))), OUT = opt('out', 'bernard_approach.json');
const AA = opt('aa', null);   // (--aa <off|msaa4|msaa|full>: the anti-aliasing row over the preset's - a CONFIRM pass only, labelled apart; Bernard proper leaves it unset)
const LABEL = opt('label', path.basename(REPO)), CAP = +opt('cap', 900), SMOKE = argv.includes('--smoke');   // (--smoke: headless, software GL, 60 frames - the script proved before a slot, never a number)
const CARD = path.join(__dirname, '..', '..', 'builds', 'cessna172r_2026-11-08.json');   // (this tree's copy: byte-identical on Suzanne)
const log = s => console.log(new Date().toTimeString().slice(0, 8) + ' ' + s);
(async () => {
  const rig = await require(path.join(__dirname, '..', 'page_rig.js')).start({ size: SMOKE ? '1280x720' : '5120x1440', cap: CAP, headed: !SMOKE, needGpu: !SMOKE,
    repo: REPO, name: 'bernard-a', seed: { 'flydiy.wip': fs.readFileSync(CARD, 'utf8') } });
  const res = { label: LABEL, repo: REPO, when: new Date().toISOString(), gpu: rig.gpu, bands: null };
  try {
    await rig.fly(); log('flying; ' + JSON.stringify(rig.gpu));
    res.preset = await rig.J(`(() => { try { if (window.GFX && GFX.set) GFX.set('preset', '${SMOKE ? 'potato' : 'gamer'}'); return window.GFX && GFX.get ? GFX.get().preset : null; } catch (e) { return 'err ' + e.message; } })()`);
    if (AA) res.aa = await rig.J(`(() => { try { GFX.set('aa', '${AA}'); return GFX.get().aa; } catch (e) { return 'err ' + e.message; } })()`);
    await rig.frames(SMOKE ? 4 : 120);
    const rw = await rig.J('(() => { const ap = FLIGHT_PROBE.ap(), f = ap && ap.route && ap.route.from; return f ? { x: f.x, z: f.z, hdg: f.hdg, len: f.len || 800 } : null; })()');
    if (!rw) throw new Error('no runway');
    const ux = Math.cos(rw.hdg), uz = Math.sin(rw.hdg), thx = rw.x - ux * rw.len / 2, thz = rw.z - uz * rw.len / 2;
    await rig.pause(); await rig.place(thx, thz, 2);
    const N = SMOKE ? 60 : 700, step = 40 / 30, x0 = thx - ux * 900, z0 = thz - uz * 900, yaw = Math.atan2(ux, -uz);
    await rig.eye(x0, 0, z0, yaw, -0.08);
    await rig.ev(`(() => { const W = FLIGHT_PROBE.world(); FLIGHT_PROBE.devFree(${x0}, W.terrainH(${x0}, ${z0}) + 60, ${z0}, ${yaw}, -0.08); })()`);
    await rig.frames(SMOKE ? 4 : 90); if (!SMOKE) await rig.settleLoad();
    const r = await rig.J(`(async () => {
      const R = FLIGHT_REC.rec, W = FLIGHT_PROBE.world(), C = R.COLS, f0 = R.frame, agls = [];
      for (let i = 0; i < ${N}; i++) { const x = ${x0} + ${ux} * ${step} * i, z = ${z0} + ${uz} * ${step} * i, a = 60 - 55 * Math.min(1, i / (${N} * 0.8));
        FLIGHT_PROBE.devFree(x, W.terrainH(x, z) + a, z, ${yaw}, -0.08); agls.push([R.frame, a]); await new Promise(r => requestAnimationFrame(r)); }
      const f1 = R.frame, out = { f0, frames: f1 - f0, cols: {}, aglAt: agls, view: [innerWidth, innerHeight, devicePixelRatio] };
      for (const k of ['dt', 'work', 'gpu', 'calls', 'tris']) { const c = C.indexOf(k); out.cols[k] = []; if (c < 0) continue; for (let f = f0; f < f1; f++) out.cols[k].push(R.val(f, c)); }
      return out; })()`);
    const A = r.aglAt; let j = 0; const agl = [];
    for (let f = r.f0; f < r.f0 + r.frames; f++) { while (j + 1 < A.length && A[j + 1][0] <= f) j++; agl.push(A[j] ? A[j][1] : 60); }
    const q = (a, p) => { const s = a.filter(v => v != null && isFinite(v)).sort((x, y) => x - y); return s.length ? +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(2) : null; };
    const band = (lo, hi) => { const I = agl.map((a, i) => (a >= lo && a < hi ? i : -1)).filter(i => i >= 0), c = k => I.map(i => r.cols[k][i]);
      const dt = c('dt').filter(v => v != null);
      return { n: I.length, frameMs: q(dt, 0.5), frameP95: q(dt, 0.95), at30: dt.length ? +(100 * dt.filter(v => v < 40).length / dt.length).toFixed(1) : null,
               gpuMs: q(c('gpu'), 0.5), gpuP90: q(c('gpu'), 0.9), workMs: q(c('work'), 0.5), draws: q(c('calls'), 0.5), tris: q(c('tris'), 0.5) }; };
    res.view = r.view; res.frames = r.frames;
    res.bands = { '30-60 m': band(30, 61), '<30 m': band(0, 30) };
    log(JSON.stringify(res.bands));
  } catch (e) { res.error = String(e && e.stack || e); log('FAILED ' + res.error); try { res.why = await rig.why(); } catch (e2) {} }
  finally { fs.writeFileSync(OUT, JSON.stringify(res, null, 1)); await rig.close(); }
})();
