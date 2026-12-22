#!/usr/bin/env node
// (PERF-LEAD 22 Dec copy: --spawn <aerodrome id> = the route's v2 spawn, the perf rigs' start override; e.g. w15 Plateau Wild Strip)
// fly_pair.js - A FLYING LEG beside mem_pair.js's still scenes (PERF-LEAD 21 Dec; A0: "lighter pictures change how textures arrive -
// transcode at load and while streaming - and a still scene can't show a streaming hitch").
//
//   node tools/perf/fly_pair.js --side a|b --out <dir> [--q gfx=gamer] [--size 5120x1440] [--secs 180] [--build builds/cessna172r_2026-11-08.json] [--soft]  (a software browser, for a cloud dry run: no milliseconds)
//        [--cap 1500] [--boot 900] [--qb mem=1] [--qa mem=0]
//        [--repo <tree>]  (serve another checkout read-only: page_rig's repo; this file and the build card stay here)
//        [--fromgo]  (no pause: --secs counted from the flight's start, the planting included; a second window after the planting
//                     ends - TREE_FILL.stat polled each second - is printed beside it)
//
// One page: the metal Cessna (master_bench's 'metal') on HOME, the route HOME -> CIRCUIT, the autopilot flying (flManual 0), ?pace=1 (the
// rig's clock, no 30 lock). Side a = ?mem=0 (lighter pictures off), side b = ?mem=1 (on), whatever the preset's own row says.
//   1. Go until flying, then PAUSED at once: the forest round the aircraft planted to the end (TREE_FILL.prewarm until not busy and
//      still not busy 30 frames later) - A0 20 Dec: count only with the planting at 0.
//   2. Unpaused: the autopilot taxis and takes off; --secs of the flight recorder's rows are read from the unpause on.
//   3. Printed and saved (<out>/fly_<side>.json): frames, the frame interval's median / 95th / 99th, LATE % (over 34 ms: a 30 fps frame
//      missed), frames over 50 and 100 ms, the 8 longest frames with their phase, speed, height and the recorder's slots (which part of the
//      frame was long), the slots' medians over the window (fill and cover must read ~0), the phases flown and the highest height reached
//      (a leg that never left the ground says so).
// A FLYING leg is noisier than a still pair: run them in turn, a b b a, and read the late % and the longest frames, not 0.1 ms.
'use strict';
const fs = require('fs'), path = require('path');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const ROOT = path.join(__dirname, '..', '..');
const FROMGO = argv.includes('--fromgo'), SOFT = argv.includes('--soft'), SIDE = opt('side', 'a'), OUT = opt('out', null), SECS = +opt('secs', 180);
if (!OUT || !/^[ab]2?$/.test(SIDE)) { console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 20).map(l => l.replace(/^\/\/ ?/, '')).join('\n')); process.exit(1); }
const Q = [opt('q', 'gfx=gamer'), 'pace=1', SIDE[0] === 'a' ? opt('qa', 'mem=0') : opt('qb', 'mem=1')].filter(Boolean).join('&');
const BUILD = fs.readFileSync(path.join(ROOT, opt('build', 'builds/cessna172r_2026-11-08.json')), 'utf8');
const log = (...a) => console.log('[' + new Date().toTimeString().slice(0, 8) + '] fly_pair ' + SIDE + ':', ...a);

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const rig = await require('../page_rig.js').start({ cap: +opt('cap', 1500), boot: +opt('boot', 900), q: Q, size: opt('size', '5120x1440'), page: 'index.html', repo: opt('repo', undefined), soft: SOFT, needGpu: !SOFT, headed: !SOFT,
    seed: { 'flydiy.wip': BUILD, 'flydiy.route': JSON.stringify(opt('spawn', '') ? { v: 2, base: 'HOME', to: 'CIRCUIT', spawn: opt('spawn', '') } : { from: 'HOME', dest: 'CIRCUIT' }), 'flydiy.flManual': '0' } });
  const res = { side: SIDE, q: Q, gpu: rig.gpu, secs: SECS };
  try {
    const SL = ['script', 'solver', 'world', 'prem', 'cover', 'fill', 'scene', 'hud', 'mirror', 'render', 'shadow', 'shader', 'other'];
    const q = (a, p) => { const s = a.filter(x => x === x && x != null).sort((x, y) => x - y); return s.length ? +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(1) : null; };
    const read = (fa, fb) => rig.J(`(() => { const R = FLIGHT_REC.rec, out = []; for (let f = ${fa}; f < ${fb}; f++) { const o = R.row(f); if (o && o.dt === o.dt) { o.ph = R.names.phase[o.phase | 0] || ''; out.push(o); } } return out; })()`);
    const sum = rows => { const dt = rows.map(o => o.dt), g = rows.map(o => o.gpu).filter(x => x > 0), r = { frames: rows.length, secs: +(dt.reduce((a, b) => a + b, 0) / 1000).toFixed(0),
        dt: { p50: q(dt, .5), p95: q(dt, .95), p99: q(dt, .99), max: q(dt, 1) }, late: dt.filter(x => x > 34).length, gpu: { n: g.length, p50: q(g, .5), p95: q(g, .95) } };
      r.latePct = rows.length ? +(100 * r.late / rows.length).toFixed(1) : null; r.over50 = dt.filter(x => x > 50).length; r.over100 = dt.filter(x => x > 100).length; return r; };
    const line = (w, r) => log(w, '| late', r.latePct + ' %', '(' + r.late + ' in ' + r.frames + ' frames, ' + r.secs + ' s) | gpu', r.gpu.p50 + '/' + r.gpu.p95, '(' + r.gpu.n + ' timed) | interval p50', r.dt.p50, 'p95', r.dt.p95, 'p99', r.dt.p99, 'max', r.dt.max, '| >50', r.over50, '>100', r.over100);
    let rows, f0, f1;
    if (FROMGO) {
      // the flight as it comes: no pause, --secs from the flight's start; the planting's end noted on the way
      await rig.fly(); f0 = await rig.ev('FLIGHT_REC.rec.frame'); let fP = null; const tEnd = Date.now() + SECS * 1000;
      while (Date.now() < tEnd) { await new Promise(ok => setTimeout(ok, 1000)); if (fP === null) { const st = await rig.J('(() => { const s = window.TREE_FILL && TREE_FILL.stat ? TREE_FILL.stat() : null; return { busy: !!(s && s.busy), f: FLIGHT_REC.rec.frame }; })()'); if (!st.busy) fP = st.f; } }
      f1 = await rig.ev('FLIGHT_REC.rec.frame'); rows = await read(f0, f1);
      Object.assign(res, sum(rows)); res.window = 'from the flight start (planting included)'; line('FROM THE START', res);
      if (fP !== null && fP < f1) { res.afterPlanting = sum(await read(fP, f1)); res.afterPlanting.from = fP - f0; line('AFTER THE PLANTING (frame ' + (fP - f0) + ' on)', res.afterPlanting); } else log('the planting never ended inside the window');
    } else {
      await rig.fly(); await rig.pause();
      // 1. the planting to the end, paused
      const t0 = Date.now(); let k = 0, r = null;
      for (; k < 400; k++) {
        r = await rig.J('(() => { if (!window.TREE_FILL || !TREE_FILL.prewarm) return { busy: false, none: true }; const c = FLIGHT_PROBE.sim().cgPos(); return TREE_FILL.prewarm([c[0], c[1], c[2]], { budgetMs: 400 }); })()');
        if (!r.busy && r.trees !== 'pending') { await rig.frames(30); const s = await rig.J('window.TREE_FILL && TREE_FILL.stat ? TREE_FILL.stat() : null'); if (!s || !s.busy) break; } else await rig.frames(1);
      }
      res.planting = { s: Math.round((Date.now() - t0) / 100) / 10, slices: k, done: k < 400 };
      log('the planting', JSON.stringify(res.planting));
      // 2. unpaused: the flight from here
      f0 = await rig.ev("(() => { const b = document.getElementById('bPause'); if (b && !/pause/i.test(b.textContent)) b.click(); return FLIGHT_REC.rec.frame; })()");
      await new Promise(ok => setTimeout(ok, SECS * 1000));
      f1 = await rig.ev("FLIGHT_REC.rec.frame"); rows = await read(f0, f1);
      Object.assign(res, sum(rows)); res.window = 'after the planting (paused till done)'; line('AFTER THE PLANTING', res);
    }
    // 3. the reading
    res.slots = {}; for (const s of SL) res.slots[s] = q(rows.map(o => o[s]), .5);
    res.phases = [...new Set(rows.map(o => o.ph))]; res.aglMax = q(rows.map(o => o.agl), 1); res.spdMax = q(rows.map(o => o.spd), 1);
    res.longest = rows.slice().sort((a, b) => b.dt - a.dt).slice(0, 8).map(o => ({ dt: +o.dt.toFixed(1), ph: o.ph, spd: +(+o.spd).toFixed(1), agl: +(+o.agl).toFixed(0),
      top: SL.map(s => [s, +(+o[s] || 0).toFixed(1)]).sort((x, y) => y[1] - x[1]).slice(0, 3).map(x => x.join(' ')).join(', ') }));
    log('phases', res.phases.join(' > '), '| highest', res.aglMax, 'm | fastest', res.spdMax, 'm/s | slots p50', JSON.stringify(res.slots));
    for (const o of res.longest) log('  long', o.dt, 'ms', o.ph, o.spd + ' m/s', o.agl + ' m |', o.top);
    if (!(res.aglMax > 10)) log('NOTE: this leg never climbed past 10 m: read it as a taxi only');
    if (argv.includes('--census')) {
      // (22 Dec: the scene pass is 83 % of the 3080's frame at 5K with 19.6 M triangles - WHO draws them. potato_census.js's
      //  attribution, in the air where the window ended: every draw of 3 drawn frames, apart, by owner = the scene's top-level
      //  child and its child (depth 2), by program, by target. Counts only: a software browser (--soft) answers the same)
      res.census = [];
      for (let k = 0; k < 3; k++) {
        res.census.push(await rig.J(`(async () => {
          const R = FLIGHT_PROBE.renderer(), nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));
          const M = { o1: {}, o2: {}, prog: {}, tgt: {} }; let tgt = 'canvas';
          const chain = o => { const c = []; for (let p = o; p && p.parent; p = p.parent) c.unshift(p); return c; };
          const nm = o => o ? (o.name || (o.type + (o.material && !Array.isArray(o.material) ? ':' + (o.material.name || o.material.type) : ''))) : '-';
          const rbd = R.renderBufferDirect, rt0 = R.setRenderTarget;
          R.setRenderTarget = function (t) { tgt = t ? ((t.texture && t.texture.name) || 'rt') + ' ' + t.width + 'x' + t.height : 'canvas'; return rt0.apply(this, arguments); };
          R.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
            try { let n = geometry.index ? geometry.index.count : (geometry.attributes.position ? geometry.attributes.position.count : 0);
              if (group) n = Math.min(n, group.count); if (geometry.drawRange.count !== Infinity) n = Math.min(n, geometry.drawRange.count);
              let inst = object.isInstancedMesh || object.isBatchedMesh ? (object.count != null ? object.count : 1) : (geometry.isInstancedBufferGeometry ? geometry.instanceCount : 1); if (!(inst < Infinity)) inst = 1;
              const tris = material.wireframe || !object.isMesh ? 0 : n / 3 * inst, c = chain(object), a = nm(c[0]), b = a + ' > ' + nm(c[1]);
              const add = (T, key) => { const e = T[key] || (T[key] = { draws: 0, ktris: 0 }); e.draws++; e.ktris += tris / 1000; };
              add(M.o1, tgt === 'canvas' || /^rt/.test(tgt) ? a : '[' + tgt + '] ' + a); add(M.o2, b); add(M.prog, material.name || material.type); add(M.tgt, tgt); } catch (e) {}
            return rbd.apply(this, arguments); };
          let calls = 0, ktris = 0; R.info.autoReset = false;
          for (let t = 0; t < 8; t++) { R.info.reset(); for (const T of Object.values(M)) for (const x in T) delete T[x]; const d0 = window.__PC_DRAWN || 0; await nextFrame(); if (R.info.render.calls > 0) break; }
          calls = R.info.render.calls; ktris = +(R.info.render.triangles / 1000).toFixed(1);
          R.info.autoReset = true; R.renderBufferDirect = rbd; R.setRenderTarget = rt0;
          const top = (T, n) => Object.entries(T).sort((x, y) => y[1].ktris - x[1].ktris).slice(0, n).map(([k, v]) => [k, v.draws, +v.ktris.toFixed(1)]);
          return { calls, ktris, agl: FLIGHT_PROBE.agl ? +FLIGHT_PROBE.agl().toFixed(0) : null, o1: top(M.o1, 25), o2: top(M.o2, 40), prog: top(M.prog, 25), tgt: top(M.tgt, 12) };
        })()`));
        await new Promise(ok => setTimeout(ok, 4000));
      }
      for (const c of res.census) { log('census: calls', c.calls, 'ktris', c.ktris, 'agl', c.agl); for (const r of c.o1.slice(0, 12)) log('   ', r[2], 'k tris', r[1], 'draws', r[0]); }
    }
    if (argv.includes('--log')) {
      // (22 Dec, A0 "what the 41 ms p95 frames draw": the whole flight log - with ?recgpu=pass:N its gpuPasses table - for
      //  tools/gpu_passes.js; the window is read there with --from/--to; in pieces, one CDP answer of tens of MB is slow)
      const n = await rig.ev('(window.__LOGTXT = FLIGHT_REC.rec.logParts().join("")).length');
      const file = path.join(OUT, 'flightlog_' + SIDE + '.json'), fd = fs.openSync(file, 'w'); const STEP = 4000000;
      for (let a = 0; a < n; a += STEP) fs.writeSync(fd, await rig.ev('window.__LOGTXT.slice(' + a + ', ' + (a + STEP) + ')'));
      fs.closeSync(fd); await rig.ev('(window.__LOGTXT = null, 1)'); res.log = path.basename(file); log('the flight log', file, (n / 1048576).toFixed(1), 'MB');
    }
  } catch (e) { res.error = String(e && e.stack || e); log('FAILED', res.error); try { log(await rig.why()); } catch (x) {} }
  fs.writeFileSync(path.join(OUT, 'fly_' + SIDE + '.json'), JSON.stringify(res, null, 1));
  await rig.close();
  process.exit(res.error ? 2 : 0);
})();
