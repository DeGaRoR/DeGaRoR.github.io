#!/usr/bin/env node
// bernard_read.js - BERNARD's numbers out of a run directory (tools/perf/bernard.sh), and the side-by-side with another
// (Suzanne's, the same rows on her build, the same box, the same day). Every number is a MEDIAN over the reps (the user's rule).
// Usage: node tools/perf/bernard_read.js <run dir>                      one tree's rows (writes <run dir>/bernard.json)
//        node tools/perf/bernard_read.js --compare <dir A> <dir B> [--md out.md]   the table, A beside B
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const med = a => { const s = a.filter(v => v != null && isFinite(v)).sort((x, y) => x - y); return s.length ? s[(s.length - 1) >> 1] : null; };
function readRep(dir) {
  const r = { c: {}, b: {}, a: null, b3: {} };
  const js = fs.readdirSync(dir).filter(f => /^c_.*\.json$/.test(f) && !/flightlog/.test(f))[0];
  if (js) {   // (c) the cold first visit: boot_perf's row (load_matrix), Suzanne's B1 / B1w / B1p
    const J = JSON.parse(fs.readFileSync(path.join(dir, js), 'utf8')), E = (() => { try { return JSON.parse(J.evalOut || '{}'); } catch (e) { return {}; } })();
    const L = fs.existsSync(path.join(dir, 'summary.txt')) ? fs.readFileSync(path.join(dir, 'summary.txt'), 'utf8') : '';
    const m = L.match(/load ([0-9.]+) s/), p = L.match(/programs (\d+)/);
    r.c.garageS = m ? +m[1] : null;
    r.c.worldS = E.gf && E.gf.ms ? +(E.gf.ms / 1000).toFixed(1) : null;
    r.c.programs = p ? +p[1] : (J.rollout && J.rollout.programs0) || null;
    r.c.goToFlyS = J.rollout && J.rollout.flyMs ? +(J.rollout.flyMs / 1000).toFixed(1) : null;
    // (b) the garage while the world loads behind it: the load's own flight recorder, the garage's frames (not the boot's)
    const FLp = path.join(dir, js.replace(/\.json$/, '.flightlog.json'));
    if (fs.existsSync(FLp)) {
      const D = JSON.parse(fs.readFileSync(FLp, 'utf8')), F = D.frames, FLG = D.header.flags;
      const G = []; for (let i = 0; i < F.n; i++) if ((F.flags[i] & FLG.garage) && !(F.flags[i] & FLG.boot)) G.push(i);
      const dts = G.map(i => F.dt[i]).filter(v => v != null);
      const t0 = G.length ? F.t[G[0]] : 0, t1 = G.length ? F.t[G[G.length - 1]] : 0;
      const lt = (D.events || []).filter(e => e[1] === 'longtask' && e[0] >= t0 && e[0] <= t1).map(e => +e[2] || 0);
      Object.assign(r.b, { garageS: +((t1 - t0) / 1000).toFixed(1), over100: dts.filter(v => v > 104).length, over250: dts.filter(v => v > 250).length,
        worstMs: dts.length ? Math.max(...dts) : null, frameMs: med(dts), tasks200: lt.filter(v => v >= 200).length, worstTask: lt.length ? Math.max(...lt) : null });
    }
  }
  const ap = path.join(dir, 'approach.json');   // (a) the approach
  if (fs.existsSync(ap)) { const A = JSON.parse(fs.readFileSync(ap, 'utf8')); r.a = A.bands || null; if (A.error) r.aError = A.error.slice(0, 200); }
  const b3d = path.join(dir, 'b3');             // B3 the journey, read by user_log.py (Suzanne's own reader)
  const jl = fs.existsSync(b3d) ? fs.readdirSync(b3d).filter(f => /\.flightlog\.json$/.test(f)) : [];
  if (jl.length) {
    let out = ''; try { out = execFileSync('python', [path.join(__dirname, 'user_log.py'), path.join(b3d, jl[0])], { encoding: 'utf8', maxBuffer: 64 << 20 }); } catch (e) { out = String(e.stdout || ''); }
    const w = out.match(/- world : [^\n]*seconds with 29\+ frames ([0-9.]+) %/), fr = out.match(/- world : (\d+) frames over 100 ms(?:, the worst (\d+) ms)?/),
          g = out.match(/GPU ([0-9.]+) ms median, ([0-9.]+) at the 90th/);
    Object.assign(r.b3, { secs29: w ? +w[1] : null, over100: fr ? +fr[1] : null, worstMs: fr && fr[2] ? +fr[2] : null, gpuMs: g ? +g[1] : null, gpuP90: g ? +g[2] : null });
  }
  return r;
}
function readRun(dir) {
  const reps = fs.readdirSync(dir).filter(d => /^rep\d+$/.test(d)).map(d => readRep(path.join(dir, d)));
  const M = (get) => med(reps.map(get));
  const bandM = (b, k) => M(r => r.a && r.a[b] ? r.a[b][k] : null);
  const S = { dir, reps: reps.length,
    c: { garageS: M(r => r.c.garageS), worldS: M(r => r.c.worldS), programs: M(r => r.c.programs), goToFlyS: M(r => r.c.goToFlyS) },
    b: { over100: M(r => r.b.over100), over250: M(r => r.b.over250), worstMs: M(r => r.b.worstMs), tasks200: M(r => r.b.tasks200), worstTask: M(r => r.b.worstTask), garageS: M(r => r.b.garageS) },
    a: {}, b3: { secs29: M(r => r.b3.secs29), over100: M(r => r.b3.over100), worstMs: M(r => r.b3.worstMs), gpuMs: M(r => r.b3.gpuMs), gpuP90: M(r => r.b3.gpuP90) }, raw: reps };
  for (const b of ['30-60 m', '<30 m']) S.a[b] = { frameMs: bandM(b, 'frameMs'), frameP95: bandM(b, 'frameP95'), at30: bandM(b, 'at30'), gpuMs: bandM(b, 'gpuMs'), gpuP90: bandM(b, 'gpuP90'), workMs: bandM(b, 'workMs'), draws: bandM(b, 'draws'), tris: bandM(b, 'tris') };
  return S;
}
const argv = process.argv.slice(2);
if (argv[0] === '--compare') {   // (KEVIN, 14 Dec: any number of runs, one column each; --title names the table; --name dir=label)
  const mdi = argv.indexOf('--md'), ti = argv.indexOf('--title'), skip = new Set([mdi, mdi + 1, ti, ti + 1].filter(i => i > 0));
  const names = {}; argv.forEach((v, i) => { if (v === '--name') { const [d, l] = argv[i + 1].split('='); names[d] = l; skip.add(i); skip.add(i + 1); } });
  const dirs = argv.slice(1).filter((v, i) => !skip.has(i + 1));
  const R = dirs.map(readRun), N = dirs.map(d => names[d] || path.basename(d));
  const f = v => v == null ? '-' : (Math.abs(v) >= 1e5 ? (v / 1e6).toFixed(1) + ' M' : String(+(+v).toFixed(1)));
  const rows = [['(c) cold: page -> garage on screen (s)', A => A.c.garageS], ['(c) cold: the world ready behind it (s)', A => A.c.worldS],
    ['(c) programs linked', A => A.c.programs], ['(c) Go -> flying (s)', A => A.c.goToFlyS],
    ['(b) garage while the world loads: frames > 100 ms', A => A.b.over100], ['(b) ... frames > 250 ms', A => A.b.over250],
    ['(b) ... the worst frame (ms)', A => A.b.worstMs], ['(b) ... long tasks >= 200 ms', A => A.b.tasks200], ['(b) ... the worst task (ms)', A => A.b.worstTask]];
  for (const b of ['30-60 m', '<30 m']) for (const [k, l] of [['frameMs', 'frame ms median'], ['frameP95', 'frame ms p95'], ['at30', '% frames at 30 fps'], ['gpuMs', 'GPU ms median'], ['gpuP90', 'GPU ms p90'], ['workMs', 'CPU work ms median'], ['draws', 'draws'], ['tris', 'triangles']])
    rows.push(['(a) approach ' + b + ': ' + l, A => A.a[b][k]]);
  rows.push(['B3 journey: seconds at 29+ fps (%)', A => A.b3.secs29], ['B3 journey: frames > 100 ms', A => A.b3.over100],
            ['B3 journey: GPU ms median', A => A.b3.gpuMs], ['B3 journey: GPU ms p90', A => A.b3.gpuP90]);
  const title = ti > 0 ? argv[ti + 1] : N.join(' against ');
  const md = '# ' + title + ' (medians: ' + N.map((n, i) => n + ' ' + R[i].reps + ' reps').join(', ') + ')\n\n| Row | ' + N.join(' | ') + ' |\n|---|' + N.map(() => '---').join('|') + '|\n' +
    rows.map(r => '| ' + r[0] + ' | ' + R.map(A => f(r[1](A))).join(' | ') + ' |').join('\n') + '\n';
  console.log(md); if (mdi >= 0) fs.writeFileSync(argv[mdi + 1], md);
} else if (argv[0]) {
  const S = readRun(argv[0]); fs.writeFileSync(path.join(argv[0], 'bernard.json'), JSON.stringify(S, null, 1));
  console.log(JSON.stringify({ c: S.c, b: S.b, a: S.a, b3: S.b3 }, null, 1));
} else console.log('usage: bernard_read.js <run dir> | --compare <dir A> <dir B> [--md out.md]');
