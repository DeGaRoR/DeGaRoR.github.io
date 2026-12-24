#!/usr/bin/env node
// tools/perf/flybench/flybench.js - THE PERF BENCH'S FLYING RIG (Perf Lead 24 Dec; the Brutus-2 big benchmark's tool). A real Chrome (local or
// a remote machine's, tools/remote_chrome.js), one cold or warm load per release, then held VIEWS (standHOME, taxiHOME, lowHOME, lowW15,
// stripW15, cockpitW15): steady-30, dt p50/p95/p99, GPU, CPU work, draws, tris, physics, hitches, a screenshot, the flight log.
//
//   CPU_MASK=0x0C bash D:/Dev/flydiy-notes/cpu_token.sh run <WHO> --remote=1060 -- env FLYDIY_REMOTE_CHROME=1060 node tools/perf/flybench/flybench.js \
//     --rels XC=<built tree>,XU=<built tree> --build-for "XC=cessna172r_2026-11-08.json" \
//     --gfx-for XC=tools/perf/flybench/gfx_retro_R.json,XU=tools/perf/flybench/gfx_retro_R.json \
//     --views-for "XC:lowHOME+stripW15+lowW15,XU:lowHOME+stripW15+lowW15" --geo tools/perf/flybench/geo_fly2.json \
//     --toggles - --split 0 --ladder 0 --reps 1 --fpsoff 1 --frames 600 --shot 1 --out <dir> --cap 2600
//   (gfx_A_medium.json = the 3080's Gamer medium; a rel KEY is its own persistent Chrome profile: a key never used before = a cold load;
//    --query-for "K=&flag=0" adds a page flag to one key; crashwin.js <out dir> re-checks a run's windows against its flight logs)
//
// THE RIG FIX (24 Dec, before it every Plateau row of the Brutus-1 assessment measured a WRECK): each view starts from a FRESH aeroplane in
// the game's own start pose (FLIGHT_PROBE.place({ pose }) = placeAtAerodrome, nose along the view), the wheel height read off that pose on
// the ground (no forced 1.5 m floor), in the air the speed along the NOSE (a taildragger posed on its tail wheel and thrown level pulled
// ~6 g); the 1-s holds only translate an aeroplane already lined up. THE RIG CHECK: every window reads the page's broken members
// (sim.dmgState().br, what the flight recorder reads) - a window that saw any is flagged CRASH (not a finding), and the run ends with
// "RIG CHECK: PASS|FAIL" (exit 3 on FAIL). First clean run: the 1060 Plateau baseline, Brutus-1, Retro, Cessna + Cub (PERF-LEAD.md 24 Dec).
//
// (its history, flysplit2 -> flysplit -> flyparts -> flyremote -> flybench2, below)
// flysplit2.js = flysplit.js + --swap (Perf Lead 24 Dec). flysplit.js (FORK-SPLIT1060, 23 Dec) = flyparts.js + THE NAMED SPLIT after BASE at each view (on unless --split 0): a census of the
//   drawn scene (families with draw-range triangles, in-frustum counts, screen size r/d; the scenes rendered; the groups outside the
//   listed families), then NAMED HIDES, each NT frames then restored exactly, a BASE again every 4: a road:merged(+under) / its under
//   alone / pave:merged; b floor (all but the aircraft) / floor + sky / empty; c the top groups outside the listed families; d
//   scene.background / the sky dome / the in-scene cloud meshes / the sea and lakes; e shadows off through GFX (skipped when 'off');
//   then a CUMULATIVE LADDER (top-level families hidden one after another, kept hidden, all put back at the end). --ladder 0 skips it.
//   The tables: splittable.js <out dir> (pass split per window from the saved flightlog).
// flyparts.js - WHERE THE 1060's GPU TIME GOES (FORK-LOADBENCH 23 Dec): flyremote's held eyes, ?recgpu=pass (the GPU by pass, one frame in 4), then each part
//   switched off live (GFX.set on OUR tab's origin only, put back after), NT frames each, a base window again every 6 switches. Logs saved for the pass split.
// flyremote.js header:
//   CPU_MASK=0x0C cpu_token.sh run PERF-LEAD-1060 --remote=1060 -- env FLYDIY_REMOTE_CHROME=1060 node flyremote.js --rels A=..,D=..,S=.. --geo geo_fly2.json --reps 2 --out <dir>
// The remote's lock first, then sweepOwn (own dead tabs by id); 8126 refused if busy; each release served on the remote port in turn; a NEW tab of
// our own, its origin cleared (no release reads another's saves), the page at the remote's own SCREEN size (screen.width x height), no ?gfx
// (the 1060's own auto preset: retro) and ?pace=1; each view sampled only once the draws settle (streaming done); our tab closed by id.
// (flybench2's header below)
//   node flybench2.js --rels A=<tree>,AM=<tree>,D=<tree>,S=<tree> [--gfx-for AM=<flydiy.gfx json file>] --out <dir> [--frames 600] [--size 5120x1440]
//                     [--base-port 8761] [--udd-root D:/lbu] [--phase-file <f>] [--cool 60] [--cap 3000]
// One load per release (warm profile <udd-root>/<key>2, or <key>M for a --gfx-for key), the Cub, route HOME; ?gfx=gamer&pace=1, or the
// given saved graphics pref and ?pace=1 alone. Then FIVE VIEWS, the same on every release - the geometry is the FIRST release's (HOME's
// runway from its autopilot route, its stand from the aeroplane at world-up, w15 from its world list), borrowed by the others:
//   standHOME  the aeroplane on the stand, the free eye 15 m behind it (along the runway's heading), 4 m up, pitch -0.12
//   taxiHOME   the aeroplane on the threshold, the eye 12 m behind, 3 m up, pitch -0.12 (ab_sweep's 'stand' pose)
//   lowHOME    the aeroplane 200 m short of the threshold, 60 m up, 42 m/s; the eye 20 m behind, 5 m above, pitch -0.25
//   lowW15     the same short of w15's threshold
//   stripW15   the aeroplane on w15's threshold, the eye 12 m behind, 3 m up, pitch -0.12
// The sim RUNS (physics measured) and the aeroplane is PLACED AGAIN every second at the same point and speed (the pilot hands off), so the
// eye and the picture stay put. Per view: 6 s to settle, the first 12 s (freezes), then --frames frames: steady-30, dt, GPU, draws, tris,
// CPU work, physics (the worker's step 'wms' when the solver slot is 0), hitches.
'use strict';
const { spawn, execSync } = require('child_process');
const fs = require('fs'), path = require('path'), http = require('http');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] !== undefined && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const RELS = opt('rels', '').split(',').filter(Boolean).map(s => { const [k, t] = s.split('='); return { k, tree: path.resolve(t) }; });
const VIEWS = opt('views', 'home,plateau').split(','), REPS = +opt('reps', 1), OUT = path.resolve(opt('out', '.')), FRAMES = +opt('frames', 600);
const BASEP = +opt('base-port', 8731), UDDR = opt('udd-root', 'D:/lbu'), FALLBACK = opt('fallback', 'D:/Dev/DeGaRoR.github.io');
const PHASE = opt('phase-file', null); const phase = w => { if (PHASE) try { fs.writeFileSync(PHASE, w); } catch (e) {} };
const RC = require(path.join(path.resolve(opt('rc-tree', path.join(__dirname, '..', '..', '..', '..'))), 'flyDiy', 'tools', 'remote_chrome.js'));
const GEOFILE = opt('geo', null);
const QFOR = Object.fromEntries(opt('query-for', '').split(',').filter(Boolean).map(x => { const i = x.indexOf('='); return [x.slice(0, i), x.slice(i + 1)]; }));   // --query-for B=&stonelod=0,C=&stonereach=0: added to --query for that key
const GFXFOR = Object.fromEntries(opt('gfx-for', '').split(',').filter(Boolean).map(x => x.split('=')));
const SERVE = path.join(RELS[0].tree, 'flyDiy', 'tools', '_serve.js');
const CHROME = ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'].find(p => fs.existsSync(p));
fs.mkdirSync(OUT, { recursive: true });
const LOG = path.join(OUT, 'run.log'), JL = path.join(OUT, 'flights.jsonl'); const T00 = Date.now();
const log = s => { const l = '[' + new Date().toTimeString().slice(0, 8) + ' ' + ((Date.now() - T00) / 1000).toFixed(0).padStart(5) + ' s] ' + s; console.log(l); fs.appendFileSync(LOG, l + '\n'); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const getJSON = url => new Promise((res, rej) => { http.get(url, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => { try { res(JSON.parse(b)); } catch (e) { rej(e); } }); }).on('error', rej); });
const serveRoot = port => new Promise(res => { const rq = http.get('http://127.0.0.1:' + port + '/flyDiy/version.json', r => { let b = ''; r.on('data', d => b += d); r.on('end', () => res({ root: r.headers['x-serve-root'] ? decodeURIComponent(r.headers['x-serve-root']) : null, body: b })); }); rq.on('error', () => res(null)); rq.setTimeout(1500, () => { rq.destroy(); res(null); }); });
const pkgT = () => new Promise(res => { const rq = http.get('http://localhost:8085/data.json', r => { let b = ''; r.on('data', d => b += d); r.on('end', () => { const m = b.match(/"Text":"CPU Package","Min":"[^"]*","Value":"([0-9.]+)/g); res(m ? +m[m.length - 1].replace(/.*"Value":"/, '') : null); }); }); rq.on('error', () => res(null)); rq.setTimeout(3000, () => { rq.destroy(); res(null); }); });
async function coolWait() { return; const t0 = Date.now(); let t = await pkgT(); while (t != null && t > +opt('cool', 60) && Date.now() - t0 < 600000) { await sleep(10000); t = await pkgT(); } log('  package ' + t + ' C (cool wait ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s)'); }

function preScript(tree, gfxFile, key) {   // (--build-for "C=cessna172r_2026-11-08.json,...": another card than the Cub for that rel)
  const BF = Object.fromEntries(opt('build-for', '').split(',').filter(Boolean).map(x => x.split('=')));
  const txt = fs.readFileSync(path.join(tree, 'flyDiy', 'builds', (key && BF[key]) || 'cub_2026-09-20_corrected.json'), 'utf8');
  return ['try{localStorage.setItem("flydiy.wip",' + JSON.stringify(txt) + ')}catch(e){}', gfxFile ? 'try{localStorage.setItem("flydiy.gfx",' + JSON.stringify(fs.readFileSync(gfxFile, 'utf8').trim()) + ')}catch(e){}' : 'try{localStorage.removeItem("flydiy.gfx")}catch(e){}',
    'try{for(const k of Object.keys(localStorage))if(/^flydiy\\.(fl([A-Z]|$)|route$|world$)/.test(k))localStorage.removeItem(k)}catch(e){}',
    'try{localStorage.setItem("flydiy.route",' + JSON.stringify(JSON.stringify({ from: 'HOME', dest: 'CIRCUIT' })) + ');localStorage.setItem("flydiy.flManual","0");localStorage.removeItem("flydiy.premises.game.jolene")}catch(e){}'].join('\n');
}
const ROLL = "(() => { const g = document.getElementById('bGo'); const l = [...document.querySelectorAll('button')].filter(b => /roll out/i.test(b.textContent) && b.offsetParent);"
  + " const b = g && g.offsetParent && /roll out/i.test(g.textContent) ? g : (l[0] || (g && /roll out/i.test(g.textContent) ? g : null)); if (!b) return 'no button'; b.click(); return (b.id || 'button') + (b.offsetParent ? '' : ' (hidden)'); })()";
const RUN = "(() => { const b = document.getElementById('bGo'); if (b && b.offsetParent && !/roll out/i.test(b.textContent)) b.click(); const p = document.getElementById('bPause'); if (p && /run/i.test(p.textContent)) p.click(); return FLIGHT_PROBE.sim().t; })()";
const STATE = "JSON.stringify({ s: window.BOOT ? BOOT.state : 'none', n: (window.FLYDIY_TRIPS || []).length, t: (() => { const L = window.FLYDIY_TRIPS || []; const t = L[L.length - 1]; return t ? { kind: t.kind, done: !!t.done } : null; })() })";
const W15 = "JSON.stringify((FLIGHT_PROBE.world().aerodromes || []).filter(a => a.id === 'w15').map(a => ({ x: +a.x, z: +a.z, hdg: +a.hdg || 0, elev: +(a.spawnElev != null ? a.spawnElev : a.elev) || 0 }))[0] || null)";
const PLACE = p => "(async () => { const hx = Math.cos(" + p.hdg + "), hz = Math.sin(" + p.hdg + "); const W = FLIGHT_PROBE.world(), x = " + p.x + " - hx * 350, z = " + p.z + " - hz * 350;"
  + " const h = (W.terrainH ? W.terrainH(x, z) : " + p.elev + "); await FLIGHT_PROBE.place({ at: [x, Math.max(h, " + p.elev + ") + 60, z], zeroV: true, dv: [hx * 42, 0, hz * 42] });"
  + " FLIGHT_PROBE.setManual(true); FLIGHT_PROBE.setManual(false); return FLIGHT_PROBE.ap().phase; })()";
const ROWS = (a, b) => "JSON.stringify((() => { const R = FLIGHT_REC.rec, out = []; for (let f = " + a + "; f < " + b + "; f++) { const o = R.row(f); if (o && o.dt === o.dt) out.push([o.dt, o.gpu, o.calls, o.tris, (o.solver > 0 ? o.solver : (o.wms === o.wms ? o.wms : 0)), o.work, o.agl, o.spd, o.wms]); } return out; })())";
const q = (a, p) => { const s = a.filter(x => x === x && x != null).sort((x, y) => x - y); return s.length ? +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(1) : null; };
function sum(rows) {
  const dt = rows.map(r => r[0]), g = rows.map(r => r[1]).filter(x => x > 0);
  return { frames: rows.length, secs: +(dt.reduce((a, b) => a + b, 0) / 1000).toFixed(1), steady30: rows.length ? +(100 * dt.filter(x => x <= 34).length / rows.length).toFixed(1) : null,
    dt: { p50: q(dt, .5), p95: q(dt, .95), p99: q(dt, .99), max: q(dt, 1) }, over100: dt.filter(x => x > 100).length, over250: dt.filter(x => x > 250).length, over1s: dt.filter(x => x > 1000).length,
    gpu: { p50: q(g, .5), p95: q(g, .95), n: g.length }, draws: q(rows.map(r => r[2]), .5), tris: q(rows.map(r => r[3]), .5), phys: { p50: q(rows.map(r => r[4]), .5), p95: q(rows.map(r => r[4]), .95) },
    work: q(rows.map(r => r[5]), .5), aglMax: q(rows.map(r => r[6]), 1), spdMed: q(rows.map(r => r[7]), .5) };
}
async function connect(wsUrl) {
  const ws = new WebSocket(wsUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const waits = new Map(); const exc = [];
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && waits.has(m.id)) { waits.get(m.id)(m); waits.delete(m.id); }
    if (m.method === 'Page.javascriptDialogOpening') ws.send(JSON.stringify({ id: 900000 + (++id), method: 'Page.handleJavaScriptDialog', params: { accept: true } }));
    if (m.method === 'Runtime.exceptionThrown') exc.push(String((m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description) || m.params.exceptionDetails.text || '').split('\n')[0].slice(0, 200)); };
  const cmd = (method, params) => new Promise(r => { const i = ++id; waits.set(i, r); ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
  const ev = async (expr, ms) => { const p = cmd('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    const r = await (ms ? Promise.race([p, sleep(ms).then(() => ({ result: { result: { value: '__timeout' } } }))]) : p);
    const d = r.result; if (!d || d.exceptionDetails) return '__err'; return d.result.value; };
  return { ws, cmd, ev, exc };
}
let curClose = null;
const HOMEP = "JSON.stringify((FLIGHT_PROBE.world().aerodromes || []).filter(a => a.id === 'HOME').map(a => ({ x: +a.x, z: +a.z, hdg: +a.hdg || 0, elev: +(a.spawnElev != null ? a.spawnElev : a.elev) || 0 }))[0] || null)";
const ROLLIN = "(() => { const b = document.getElementById('bHangar2'); if (!b) return 'no button'; b.click(); return 'ok'; })()";
// ONE LOAD PER RELEASE, the views in turn on the same page (5120x1440 by default: the user's 3080 screen):
//   parked  - right after world-up, the pilot taken off the controls (manual, no input): the first 12 s (freezes) then --frames
//   taxi    - the autopilot back on: it taxis from the stand
//   lowHOME - placed 60 m over Jolene (HOME) at 42 m/s, the pilot re-engaged in the air (master_bench's low pass)
//   lowW15  - the same over the Plateau Wild Strip (w15's spot from the newest release: the older ones have no strip there)
//   taxiW15 - back to the shed, the route's spawn at w15, Roll out, the autopilot taxis (releases with FLYDIY_ROUTE.spawn and w15 only)
let GEO = GEOFILE ? JSON.parse(fs.readFileSync(GEOFILE, 'utf8')) : null;
const GEOX = "JSON.stringify((() => { const P = FLIGHT_PROBE, W = P.world(), ap = P.ap(), f = ap && ap.route && ap.route.from, s = P.sim(), c = s.cgPos ? s.cgPos() : null;"
  + " const w = (W.aerodromes || []).find(a => a.id === 'w15'); const H = (x, z) => W.terrainH(x, z);"
  + " return { home: f ? { x: +f.x, z: +f.z, hdg: +f.hdg, len: +(f.len || 800) } : null, stand: c ? [c[0], c[1] - H(c[0], c[2]), c[2]] : null,"
  + "   w15: w ? { x: +w.x, z: +w.z, hdg: +(w.hdg || 0), len: +(w.len || w.length || 600) } : null }; })())";
// the in-page hold: place again every second, the free eye set again with it. (Perf Lead 24 Dec: a ground view sits at THIS aeroplane's own
// cg height on its wheels (+3 cm), never dropped from 1.5 m - the rig's 39 drops a view broke the Cessna; v.cam: the probe's camera mode, no free eye)
const BRK = "(() => { try { const s = FLIGHT_PROBE.sim(); const d = s && s.dmgState ? s.dmgState() : null; return d && d.br ? d.br.length : 0; } catch (e) { return -1; } })()";
const RIGBAD = [];   // every measured window that saw broken members: the RIG CHECK at the end fails on any
const HOLD = (v) => "(async () => { const P = FLIGHT_PROBE, W = P.world(), H = (x, z) => W.terrainH(x, z); const v = " + JSON.stringify(v) + ";"
  + " if (window.__fbHold) clearInterval(window.__fbHold);"
  // RIG FIX (24 Dec): THE POSE. A rigid move kept whatever attitude the last view left (sideways on a strip, a wreck): thrown at 42 m/s
  // with a sideslip it broke its tail. A fresh aeroplane in the game's own start pose, nose along the view, wheels on the ground (or at
  // the view's height), then a short wait; the wheel height is read off it on the ground (never off a low view's hold)
  + " window.__fbPose = 'none'; if (P.place) { try { await P.place({ pose: { hdg: Math.atan2(v.uz, v.ux), x: v.x, z: v.z, y: H(v.x, v.z) + (v.ground || !v.agl ? 0.02 : v.agl) } }); window.__fbPose = 'ok'; } catch (e) { window.__fbPose = 'err ' + e.message; } }"
  + " await new Promise(r => setTimeout(r, 600));"
  + " if (v.ground) { try { const c = P.sim().cgPos(); const h = c[1] - H(c[0], c[2]); window.__fbAgl0 = h > 0.2 && h < 4 ? h : null; } catch (e) { window.__fbAgl0 = null; } }"   // (this aeroplane's own cg height on its wheels, read at the first hold: on the stand after world-up)
  + " const y = v.agl == null ? null : H(v.x, v.z) + (v.ground && window.__fbAgl0 ? window.__fbAgl0 + 0.03 : v.agl); const ey = H(v.ex, v.ez) + v.eagl; const yaw = Math.atan2(v.ux, -v.uz);"
  + " if (window.__fbHold) clearInterval(window.__fbHold); try { P.setManual(true); } catch (e) {}"
  + " const put = () => { P.place({ at: [v.x, y != null ? Math.max(y, H(v.x, v.z) + (v.ground ? (window.__fbAgl0 || 0.3) : (v.spd ? 1.5 : 0.3))) : null, v.z], zeroV: true, dv: v.spd ? (v.ground ? [v.ux * v.spd, 0, v.uz * v.spd] : (() => { try { const xA = P.sim().axes()[0], n = Math.hypot(xA[0], xA[1], xA[2]) || 1; return [-xA[0] / n * v.spd, -xA[1] / n * v.spd, -xA[2] / n * v.spd]; } catch (e) { return [v.ux * v.spd, 0, v.uz * v.spd]; } })()) : null });   /* RIG FIX: in the air the speed along the NOSE (-x): a taildragger posed on its tail wheel, thrown level, pulled ~6 g (the Cub at lowHOME, 29 broken) */ if (v.cam) { try { P.camMode(v.cam); } catch (e) {} } else P.devFree(v.ex, Math.max(ey, H(v.ex, v.ez) + 1.5), v.ez, yaw, v.pitch); };"
  + " await put(); window.__fbHold = setInterval(put, 1000); return (P.camMode ? 'held' : 'held (no camMode)') + ' pose ' + window.__fbPose + ' agl0 ' + window.__fbAgl0; })()";
function views(g) {
  const out = {}; const mk = (rw, name, kind) => { if (!rw) return; const ux = Math.cos(rw.hdg), uz = Math.sin(rw.hdg), thx = rw.x - ux * rw.len / 2, thz = rw.z - uz * rw.len / 2;
    if (kind === 'thr' || kind === 'cockpit') out[name] = { x: thx, z: thz, agl: 2, ground: true, spd: 0, cam: kind === 'cockpit' ? 'cockpit' : undefined, ux, uz, ex: thx - ux * 12, ez: thz - uz * 12, eagl: 3, pitch: -0.12 };
    if (kind === 'low') { const x = thx - ux * 200, z = thz - uz * 200; out[name] = { x, z, agl: 60, spd: 42, ux, uz, ex: x - ux * 20, ez: z - uz * 20, eagl: 65, pitch: -0.25 }; } };
  if (g.home && g.stand) { const ux = Math.cos(g.home.hdg), uz = Math.sin(g.home.hdg); out.standHOME = { x: g.stand[0], z: g.stand[2], agl: g.stand[1], spd: 0, ux, uz, ex: g.stand[0] - ux * 15, ez: g.stand[2] - uz * 15, eagl: 4, pitch: -0.12 }; }
  mk(g.home, 'taxiHOME', 'thr'); mk(g.home, 'lowHOME', 'low'); mk(g.w15, 'lowW15', 'low'); mk(g.w15, 'stripW15', 'thr'); mk(g.w15, 'cockpitW15', 'cockpit');
  return out;
}
async function oneRelease(rel, rep, base) {
  const gfxFile = GFXFOR[rel.k] || null;
  const R = { rel: rel.k, tree: rel.tree, rep, gfxFile, at: new Date().toISOString(), views: {} };
  const size = (opt('size', '5120x1440')).split('x').map(Number), udd = path.join(UDDR, rel.k + (gfxFile ? 'M' : '2')); let ch = null, c = null;
  try {
    const srvOk = await serveRoot(RC.PORT); if (srvOk) throw new Error('remote port ' + RC.PORT + ' busy: ' + JSON.stringify(srvOk).slice(0, 120));
    const srv = spawn(process.execPath, [SERVE, String(RC.PORT), rel.tree, '--fallback', FALLBACK], { stdio: 'ignore' }); servers.push(srv);
    let rr = null; for (let j = 0; j < 40 && !rr; j++) { await sleep(250); rr = await serveRoot(RC.PORT); }
    if (!rr || path.resolve(rr.root) !== rel.tree) throw new Error('server serves ' + (rr && rr.root)); R.build = rr.body.trim().slice(0, 60);
    const tgt = await RC.openTarget(); R.tab = tgt.id; c = await connect(tgt.webSocketDebuggerUrl);
    curClose = async () => { try { log('  remote tab ' + tgt.id + ': ' + await RC.closeTarget(tgt.id, c.cmd)); } catch (e) {} try { execSync('taskkill /PID ' + srv.pid + ' /T /F', { stdio: 'ignore' }); } catch (e) {} servers.splice(servers.indexOf(srv), 1); await sleep(1500); };
    await c.cmd('Page.enable'); await c.cmd('Runtime.enable');
    R.cleared = await RC.freshOrigin(c.cmd); R.rig = await RC.asRig(c.cmd); try { await fetch('http://' + RC.REMOTE + '/json/activate/' + tgt.id); } catch (e) {}
    const scr = JSON.parse(await c.ev('JSON.stringify([screen.width, screen.height, devicePixelRatio])', 10000)); R.screen = scr;
    await c.cmd('Emulation.setDeviceMetricsOverride', { width: scr[0], height: scr[1], deviceScaleFactor: scr[2] || 1, mobile: false });
    await c.cmd('Page.bringToFront'); await c.cmd('Page.addScriptToEvaluateOnNewDocument', { source: preScript(rel.tree, gfxFile, rel.k) });
    phase('build'); const t0 = Date.now(); await c.cmd('Page.navigate', { url: RC.pageBase() + '/flyDiy/index.html?pace=auto&pace=1&recgpu=pass' + opt('query', '') + (QFOR[rel.k] || '') }); R.query = opt('query', '') + (QFOR[rel.k] || '');
    let st = null, gUp = null;
    while (Date.now() - t0 < 900000) { await sleep(300); const raw = await c.ev(STATE, 15000); if (raw === '__timeout' || raw === '__err') continue; st = JSON.parse(raw);
      if (st.s === 'waiting') await c.ev("(()=>{const f=document.getElementById('bootFly');if(f&&!f.disabled)f.click();return 1;})()", 5000);
      if (st.s === 'gone') { gUp = Date.now() - t0; break; } }
    phase(''); if (gUp == null) throw new Error('garage never up'); R.garageS = +(gUp / 1000).toFixed(1);
    R.env = JSON.parse(await c.ev("JSON.stringify({ gfx: window.GFX && GFX.get ? GFX.get() : null, w: innerWidth, h: innerHeight })", 15000));
    await sleep(3000);
    { const n0 = JSON.parse(await c.ev(STATE, 15000)).n; phase('world'); const tw = Date.now(); await c.ev(ROLL, 15000); let lastP = Date.now(), ok = false;
      while (Date.now() - tw < 900000) { await sleep(250); const raw = await c.ev(STATE, 15000); if (raw === '__timeout' || raw === '__err') continue; const s2 = JSON.parse(raw);
        if (s2.n > n0 && s2.t && s2.t.kind === 'rollout' && s2.t.done && s2.s === 'gone') { ok = true; break; }
        if (!(s2.n > n0 && s2.t && s2.t.kind === 'rollout') && s2.s === 'gone' && Date.now() - lastP > 8000) { await c.ev(ROLL, 15000); lastP = Date.now(); } }
      phase(''); if (!ok) throw new Error('world never up'); R.worldS = +((Date.now() - tw) / 1000).toFixed(1); }
    log(rel.k + ': garage ' + R.garageS + ' s, world ' + R.worldS + ' s, preset ' + (R.env.gfx && R.env.gfx.preset) + ' ground ' + (R.env.gfx && R.env.gfx.ground) + ' ' + R.env.w + 'x' + R.env.h);
    await sleep(500); await c.ev(RUN, 10000); await sleep(1500);
    const g = JSON.parse(await c.ev(GEOX, 15000) || 'null'); R.ownGeo = g; if (!GEO) { GEO = g; log('  geometry (from ' + rel.k + '): ' + JSON.stringify(g)); }
    const V = views(GEO); R.geo = GEO;
    const fr = async () => +(await c.ev('FLIGHT_REC.rec.frame', 15000));
    try { log('  DEPTH (A0 24 Dec): ' + await c.ev("(() => { try { const r = window.FLYDIY_RENDERER_GL || (window.__fs && null); const cv = document.querySelector('canvas'); const gl = cv && (cv.getContext('webgl2') || cv.getContext('webgl')); const dbg = gl && gl.getExtension('WEBGL_debug_renderer_info'); return JSON.stringify({ depth: window.FLYDIY_DEPTH, clipControl: !!(gl && gl.getExtension('EXT_clip_control')), fragDepth: gl ? (gl.getSupportedExtensions() || []).filter(x => /clip|depth/i.test(x)) : null, gpu: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : null }); } catch (e) { return 'err ' + e.message; } })()", 15000)); } catch (e) { log('  DEPTH: ' + e.message); }
    const VIEWLIST = (Object.fromEntries(opt('views-for', '').split(',').filter(Boolean).map(x => x.split(':')))[rel.k] || opt('views', 'stripW15,lowW15,lowHOME,standHOME')).split(/[+,]/);
    const TOGFOR = Object.fromEntries(opt('toggles-for', '').split(';').filter(Boolean).map(x => [x.slice(0, x.indexOf(':')), x.slice(x.indexOf(':') + 1)]));   // Perf Lead 24 Dec: per-release toggle lists, K:a=b,c=d;K2:-
    const RELOADK = new Set(['pavdetail', 'farTrees', 'town', 'planeMat', 'bumps', 'rockTex', 'litePics', 'fmist', 'colour']);   // options that RELOAD the page: never live (the page goes back to the garage); run them as --gfx-for loads
    const TOG = (TOGFOR[rel.k] !== undefined ? TOGFOR[rel.k] : opt('toggles', 'ground=plain,bands=minimum,terrain=6,mist=off,fmist=off,clouds=off,aa=off,bloom=off,rays=off,glare=off,scenery=low,town=nearby,rails=off,pavdetail=min,pavlod=coarse,planeMat=simple,farTrees=512,scale=0.85')).split(',').filter(x => x && x !== '-').map(x => x.split('='));
    { const dropped = TOG.filter(t => RELOADK.has(t[0])).map(t => t.join('=')); if (dropped.length) { log('  RELOAD options refused as live toggles (use --gfx-for loads): ' + dropped.join(', ')); for (let i = TOG.length - 1; i >= 0; i--) if (RELOADK.has(TOG[i][0])) TOG.splice(i, 1); } }
    const NT = +opt('tframes', 300);
    const evJ = async (e, ms) => { for (let k = 0; k < 4; k++) { const x = await c.ev(e, ms); if (typeof x === 'string' && x[0] !== '_') { try { return JSON.parse(x); } catch (er) {} } await sleep(1500); } throw new Error('eval failed: ' + e.slice(0, 60)); };
    const progN = async () => +(await c.ev('(() => { try { return (FLYDIY_RENDERER.info.programs || []).length; } catch (e) { return -1; } })()', 10000));
    const progCalm = async () => { const t0 = Date.now(); await sleep(3000); let p = await progN(), same = 0; while (Date.now() - t0 < 90000 && same < 3) { await sleep(1000); const q = await progN(); if (q === p) same++; else { same = 0; p = q; } } return +((Date.now() - t0) / 1000).toFixed(0); };
    const meas = async (n) => { const bs = await c.ev('window.BOOT ? BOOT.state : "none"', 10000); if (bs !== 'gone' && bs !== 'none') throw new Error('page not in the world (BOOT ' + bs + '): reloaded?'); const fa = await fr(); const ta = await c.ev('performance.now()', 10000); let fb = fa; const t1 = Date.now(); while (fb - fa < n && Date.now() - t1 < 90000) { await sleep(700); fb = await fr(); if (fb < fa) throw new Error('frame counter went back: the page reloaded'); } const tb = await c.ev('performance.now()', 10000);
      const W = sum(await evJ(ROWS(fa, fa + n), 60000)); W.tA = ta; W.tB = tb;
      const bk = +(await c.ev(BRK, 10000)); W.breaks = bk; if (bk !== 0) { W.crash = true; RIGBAD.push(rel.k + ' ' + (meas.view || '?') + ' ' + bk + ' broken'); log('  CRASH: ' + rel.k + ' ' + (meas.view || '?') + ' - ' + bk + ' broken members in this window: NOT a finding'); }
      return W; };
    const base0 = R.env && R.env.gfx ? R.env.gfx : JSON.parse(await c.ev('JSON.stringify(GFX.get())', 10000));
    for (const name of VIEWLIST) { const v = V[name]; if (!v) continue;
      const hr = await c.ev(HOLD(v), 30000); await sleep(4000); meas.view = name; log('  ' + rel.k + ' ' + name + ' ' + hr + ' | broken ' + (await c.ev(BRK, 10000)));
      let prev = null, calm = 0; const ts = Date.now(); while (Date.now() - ts < 90000) { await sleep(2000); const fN = await fr(); let d = null; try { d = sum(await evJ(ROWS(fN - 30, fN), 30000)).draws; } catch (e) {}
        if (prev != null && d != null && Math.abs(d - prev) <= Math.max(3, 0.02 * prev)) { if (++calm >= 3) break; } else calm = 0; prev = d; }
      const VR = R.views[name] = { settleS: +((Date.now() - ts) / 1000).toFixed(0), base: [], tog: {} };
      const lg = (lab, W) => log('  ' + rel.k + ' ' + name.padEnd(9) + lab.padEnd(18) + W.frames + ' fr | steady30 ' + W.steady30 + ' | dt ' + W.dt.p50 + '/' + W.dt.p95 + ' | gpu ' + W.gpu.p50 + '/' + W.gpu.p95 + ' | work ' + W.work + ' | draws ' + W.draws + ' tris ' + W.tris + ' | >1s ' + W.over1s);
      // --fpsoff 1: the game's own frame cap lifted (GFX fps 'off' = every refresh) for the whole view, so a light window keeps the GPU
      // busy instead of idling to the 30 cap (an idle GPU clocks down and its timers stretch: the 23 Dec retro run's floor read 30 ms)
      if (opt('fpsoff', '0') === '1') { VR.fpsWas = await c.ev('(() => { try { const w = GFX.get().fps; GFX.set("fps", "off"); return String(w) + " -> " + String(GFX.get().fps); } catch (e) { return "err " + e.message; } })()', 15000); log('  fps cap: ' + VR.fpsWas); await sleep(4000); }
      { const EF = Object.fromEntries(opt('eval-for', '').split('|').filter(Boolean).map(x => { const i = x.indexOf('='); return [x.slice(0, i), x.slice(i + 1)]; })); if (EF[rel.k]) { try { const r = await c.ev('(async () => { try { const v = await (' + EF[rel.k] + '); return String(v); } catch (e) { return "ERR " + e.message; } })()', 20000); log('  eval-for ' + rel.k + ': ' + r); await sleep(3000); } catch (e) { log('  eval-for failed: ' + e.message); } } }   // --eval-for 'K=js|K2=js' (Perf Lead 23 Dec: MSAA cap per arm)
      if (opt('calm-first', '0') === '1') { const cs = await progCalm(); log('  programs calm before BASE: ' + cs + ' s'); }   // --calm-first 1: cold pavement links (?pavnoise, ?pavfields) settle before the first window
      let W = await meas(600); VR.base.push(W); lg('BASE', W);
      if (opt('shot', '0') === '1') { try { const sh = await c.cmd('Page.captureScreenshot', { format: 'png' }); const fn = path.join(OUT, rel.k + '_' + name + '.png'); fs.writeFileSync(fn, Buffer.from((sh.result || sh).data, 'base64')); log('  shot ' + fn); } catch (e) { log('  shot failed: ' + e.message); } }   // --shot 1 (Perf Lead 23 Dec: MSAA-plane stills)
      if (opt('probe', '')) { for (const pf of fs.readFileSync(opt('probe', ''), 'utf8').split(/\n=====\n/)) { try { const r = await c.ev(pf, 60000); log('  probe ' + rel.k + ' ' + name + ': ' + String(r).slice(0, 600)); } catch (e) { log('  probe failed: ' + e.message); } } }
      if (+opt('cpuprof', '0') > 0) { try { await c.cmd('Profiler.enable'); await c.cmd('Profiler.setSamplingInterval', { interval: 200 }); await c.cmd('Profiler.start'); await new Promise(r => setTimeout(r, 1000 * +opt('cpuprof', '0'))); const pr = await c.cmd('Profiler.stop'); const prof = (pr.result || pr).profile; const fn = path.join(OUT, rel.k + '_' + name + '.cpuprofile'); fs.writeFileSync(fn, JSON.stringify(prof)); log('  cpuprof ' + fn); } catch (e) { log('  cpuprof failed: ' + e.message); } }
      if (opt('families', null)) {
        const CENS = "JSON.stringify((() => { const sc = window.__fbScene, m = {}; sc.traverse(o => { if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return; let v = true; for (let p = o; p; p = p.parent) if (!p.visible) { v = false; break; } if (!v) return; const mt = Array.isArray(o.material) ? o.material[0] : o.material; const ow = mt && mt.userData && mt.userData.progOwner; const s = (Array.isArray(ow) ? ow[0] : ow) || '(unowned) ' + (o.name || o.type); const f = s.split(' / ').slice(0, 2).join(' / '); const g = o.geometry; const n = g ? (g.index ? g.index.count : (g.attributes.position ? g.attributes.position.count : 0)) / 3 : 0; const k = o.isInstancedMesh ? o.count : 1; const e = m[f] || (m[f] = [0, 0]); e[0]++; e[1] += Math.round(n * k); }); return Object.entries(m).sort((a, b) => b[1][1] - a[1][1]); })())";
        await c.ev("(() => { const R = FLYDIY_RENDERER; if (!R.__fbWrap) { const o = R.render.bind(R); window.__fbScenes = new Set(); R.render = (sc, cam) => { try { if (sc && sc.isScene) __fbScenes.add(sc); } catch (e) {} return o(sc, cam); }; R.__fbWrap = 1; } return 1; })()", 10000); await sleep(1500);
        await c.ev("(() => { let b = null, bn = -1; for (const sc of __fbScenes) { let n = 0; sc.traverse(() => n++); if (n > bn) { bn = n; b = sc; } } window.__fbScene = b; return bn; })()", 20000);
        const cen = await evJ(CENS, 30000); VR.census = cen; log('  census (family: objects, tris): ' + cen.slice(0, 16).map(x => x[0] + ' ' + x[1][0] + '/' + (x[1][1] / 1e6).toFixed(2) + 'M').join(' | '));
        const fams = cen.filter(x => x[1][0] >= 3 || x[1][1] >= 150000).slice(0, +opt('families', 12)).map(x => x[0]); VR.fam = {};
        for (const f of fams) {
          const HIDE = "(() => { const re = " + JSON.stringify(f) + "; window.__fbHid = []; window.__fbScene.traverse(o => { if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite) || !o.visible) return; const mt = Array.isArray(o.material) ? o.material[0] : o.material; const ow = mt && mt.userData && mt.userData.progOwner; const s = (Array.isArray(ow) ? ow[0] : ow) || '(unowned) ' + (o.name || o.type); if (s.split(' / ').slice(0, 2).join(' / ') === re) { o.visible = false; __fbHid.push(o); } }); return __fbHid.length; })()";
          try { const nh = await c.ev(HIDE, 15000); await sleep(2500); const T = await meas(NT); T.hidden = nh;
            await c.ev('(() => { (window.__fbHid || []).forEach(o => { o.visible = true; }); const n = (window.__fbHid || []).length; window.__fbHid = []; return n; })()', 15000); await sleep(2000);
            VR.fam[f] = T; lg('hide ' + f.slice(0, 40) + ' (' + nh + ')', T); } catch (e) { log('  hide ' + f + ': ' + e.message); try { await c.ev('(window.__fbHid || []).forEach(o => { o.visible = true; })', 10000); } catch (e2) {} } }
        const B = await meas(NT); VR.base.push(B); lg('BASE after hides', B);
      }
      if (opt('split', '1') !== '0') await splitView(c, VR, meas, lg, NT, progCalm, rel.k);
      for (let i = 0; i < TOG.length; i++) { const [k, val0] = TOG[i]; const val = isNaN(+val0) ? val0 : +val0; const was = base0[k];
        if (was === val) { VR.tog[k] = { skipped: 'already ' + val }; continue; }
        const got = await c.ev('(() => { try { GFX.set(' + JSON.stringify(k) + ', ' + JSON.stringify(val) + '); } catch (e) { return "err " + e.message; } return String(GFX.get()[' + JSON.stringify(k) + ']); })()', 15000);
        try { const calmS = await progCalm(); const T = await meas(NT); T.set = got; T.calmS = calmS;
          VR.tog[k] = { off: val, was, win: T }; lg(k + '=' + val + ' (' + got + ', calm ' + calmS + ' s)', T); } catch (e) { VR.tog[k] = { off: val, was, error: e.message }; log('  ' + k + ': ' + e.message); }
        await c.ev('(() => { try { GFX.set(' + JSON.stringify(k) + ', ' + JSON.stringify(was) + '); } catch (e) {} return 1; })()', 15000); await progCalm();
        if (i % 6 === 5) { const B = await meas(NT); VR.base.push(B); lg('BASE again', B); } }
      W = await meas(NT); VR.base.push(W); lg('BASE end', W);
    }
    VR_DONE: { R.gfxEnd = JSON.parse(await c.ev('JSON.stringify(GFX.get())', 10000)); }
    await c.ev('(() => { if (window.__fbHold) clearInterval(window.__fbHold); return 1; })()', 10000);
    try { const txt = await c.ev('(window.FLIGHT_REC && FLIGHT_REC.rec && FLIGHT_REC.rec.logParts) ? FLIGHT_REC.rec.logParts().join("") : "null"', 120000);
      const fl = path.join(OUT, rel.k + '_r' + rep + '.flightlog.json'); fs.writeFileSync(fl, txt); R.flightlog = fl; } catch (e) { R.flightlogErr = e.message; }
    R.exc = c.exc.slice(0, 5);
  } catch (e) { R.error = String(e.message || e); log(rel.k + ' r' + rep + ': ERROR ' + R.error); }
  finally { phase(''); if (curClose) { await curClose(); curClose = null; } fs.appendFileSync(JL, JSON.stringify(R) + '\n'); }
  return R;
}
// ---- THE NAMED SPLIT (FORK-SPLIT1060) ---------------------------------------------------------------------------------
// fsLib runs IN THE PAGE (sent as its source): window.__fs - the renderer's render wrapped to see every scene and its camera,
// the drawn scene (the one with the most nodes), a census, hide(pred) / restore() / still(), the background switch, the ladder's tops.
function fsLib(HARD) {
  if (window.__fs) return 'have';
  const R = FLYDIY_RENDERER;
  if (!R.__fsWrap) { const o = R.render.bind(R); window.__fsScenes = new Map();
    R.render = (sc, cam) => { try { if (sc && sc.isScene) { const e = __fsScenes.get(sc) || { n: 0, cams: new Map() }; e.n++; if (cam) e.cams.set(cam, (e.cams.get(cam) || 0) + 1); __fsScenes.set(sc, e); } } catch (e) {} return o(sc, cam); }; R.__fsWrap = 1; }
  const S = window.__fs = { hid: [], hidL: [], fns: [], sc: null, cam: null };
  S.mat = o => Array.isArray(o.material) ? o.material[0] : o.material;
  S.owner = o => { const mt = S.mat(o); const ow = mt && mt.userData && mt.userData.progOwner; return (Array.isArray(ow) ? ow[0] : ow) || null; };
  S.fam = o => { const s = S.owner(o); return s ? s.split(' / ').slice(0, 2).join(' / ') : '(unowned)'; };
  S.top = o => { const s = S.owner(o); return s ? s.split(' / ')[0] : '(unowned)'; };
  S.gkey = o => { const mt = S.mat(o); return S.fam(o) + ' | ' + (o.name || (o.type + ':' + (mt ? mt.type : '?'))); };
  S.drawable = o => !!(o.isMesh || o.isPoints || o.isLine || o.isSprite);
  S.shown = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  // triangles: the full index (as flyparts' census) and the DRAW RANGE (what is submitted), x instances
  S.tri = o => { const g = o.geometry; if (!g) return [0, 0];
    if (o.isBatchedMesh) { const II = o._instanceInfo || [], GI = o._geometryInfo || []; let n = 0; for (const ii of II) if (ii && ii.active !== false && ii.visible !== false) { const q = GI[ii.geometryIndex]; if (q) n += (g.index ? q.indexCount : q.vertexCount) || 0; } return [Math.round(n / 3), Math.round(n / 3)]; } const n0 = g.index ? g.index.count : (g.attributes && g.attributes.position ? g.attributes.position.count : 0);
    const dr = g.drawRange; const n = dr ? Math.max(0, Math.min(n0, dr.start + dr.count) - dr.start) : n0;
    const k = o.isInstancedMesh ? o.count : (g.isInstancedBufferGeometry ? (isFinite(g.instanceCount) ? g.instanceCount : 1) : 1);
    return [Math.round(n0 / 3 * k), Math.round(n / 3 * k)]; };
  // the bounding sphere in the world, its size on screen (r / distance, 1 when the eye is inside), in the eye's frustum?
  S.look = o => { try { let bs = null; if (o.isInstancedMesh && o.computeBoundingSphere) { if (!o.boundingSphere) o.computeBoundingSphere(); bs = o.boundingSphere; }
      else if (o.geometry) { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); bs = o.geometry.boundingSphere; }
      const cam = S.cam; if (!bs || !cam || !(bs.radius >= 0)) return { size: 0, inF: true };
      const e = o.matrixWorld.elements, sc = Math.sqrt(Math.max(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], e[4] * e[4] + e[5] * e[5] + e[6] * e[6], e[8] * e[8] + e[9] * e[9] + e[10] * e[10]));
      const r = bs.radius * sc, v = bs.center.clone().applyMatrix4(o.matrixWorld).applyMatrix4(cam.matrixWorldInverse), d = v.length(), size = r / Math.max(d, r, 1e-6);
      if (!o.frustumCulled) return { size, inF: true };
      if (!cam.isPerspectiveCamera) return { size, inF: true };
      const a = cam.fov * Math.PI / 360, b = Math.atan(Math.tan(a) * cam.aspect), ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      const inF = (-v.z >= cam.near - r) && (-v.z <= cam.far + r) && (-(v.y * ca + v.z * sa) >= -r) && ((v.y * ca - v.z * sa) >= -r) && (-(v.x * cb + v.z * sb) >= -r) && ((v.x * cb - v.z * sb) >= -r);
      return { size, inF }; } catch (err) { return { size: 0, inF: true, err: String(err).slice(0, 60) }; } };
  S.pick = () => { let b = null, bn = -1; for (const [sc] of __fsScenes) { let n = 0; sc.traverse(() => n++); if (n > bn) { bn = n; b = sc; } } S.sc = b; S.cam = null; if (b) { let cn = -1; for (const [cm, k] of __fsScenes.get(b).cams) if (k > cn) { cn = k; S.cam = cm; } } return bn; };
  S.census = (nFam, gfam) => {
    const scenes = []; for (const [sc, e] of __fsScenes) { let n = 0, d = 0; sc.traverse(o => { n++; if (S.drawable(o) && S.shown(o)) d++; }); scenes.push({ name: sc.name || '', nodes: n, drawn: d, renders: e.n, cam: [...e.cams.keys()].map(cm => cm.type + (cm === S.cam ? '*' : '')).join('+'), picked: sc === S.sc, bg: sc.background ? (sc.background.isColor ? 'colour #' + sc.background.getHexString() : (sc.background.isTexture ? 'texture' : typeof sc.background)) : null }); e.n = 0; }
    const F = {}, G = {}, LK = new Map();
    const add = (m, k, t, L) => { const x = m[k] || (m[k] = [0, 0, 0, 0, 0, 0, 0]); x[0]++; x[1] += t[1]; x[2] += t[0]; if (L.inF) { x[3]++; x[4] += t[1]; x[5] += L.size; x[6] = Math.max(x[6], L.size); } };
    S.sc.traverse(o => { if (!S.drawable(o) || !S.shown(o)) return; const t = S.tri(o), L = S.look(o); add(F, S.fam(o), t, L); LK.set(o, [t, L]); });
    // the families flyparts' --families hid (the same rule on the full-index counts): the rest are 'outside the listed'
    const fams = Object.entries(F).sort((p, q) => q[1][2] - p[1][2]);
    const listed = fams.filter(x => x[1][0] >= 3 || x[1][2] >= 150000).slice(0, nFam).map(x => x[0]);
    S.sc.traverse(o => { if (!S.drawable(o) || !S.shown(o) || listed.includes(S.fam(o))) return; const q = LK.get(o); add(G, S.gkey(o), q[0], q[1]); });
    const G2 = {}; if (gfam) { const re = new RegExp(gfam); S.sc.traverse(o => { if (!S.drawable(o) || !S.shown(o) || !re.test(S.fam(o))) return; const q = LK.get(o); if (q) add(G2, S.gkey(o).replace(/:[0-9a-f-]{8,}$/i, ''), q[0], q[1]); }); }
    const r3 = x => x.map((v, i) => i === 5 || i === 6 ? +v.toFixed(3) : v);
    return { scenes, listed, fams: fams.map(([k, v]) => [k, r3(v)]), groups: Object.entries(G).map(([k, v]) => [k, r3(v)]).sort((p, q) => q[1][5] - p[1][5]),
      inside: Object.entries(G2).map(([k, v]) => [k, r3(v)]).sort((p, q) => q[1][4] - p[1][4]), cols: 'objects, tris (draw range), tris (full index), objects in frustum, tris in frustum, screen size sum (r/d, in frustum), max' };
  };
  S.hide = pred => { let n = 0, t = 0; S.sc.traverse(o => { if (!S.drawable(o) || !o.visible) return; let y = false; try { y = !!pred(o); } catch (e) {} if (y) { o.visible = false; if (HARD) { S.hidL.push([o, o.layers.mask]); o.layers.mask = 0; } S.hid.push(o); n++; t += S.tri(o)[1]; } }); return { n, tris: t }; };
  S.restore = () => { let n = 0; for (const [o, m] of S.hidL) if (o.layers.mask === 0) o.layers.mask = m; S.hidL = []; for (const o of S.hid) if (!o.visible) { o.visible = true; n++; } const k = S.hid.length; S.hid = []; const f = S.fns; S.fns = []; for (let i = f.length - 1; i >= 0; i--) try { f[i](); } catch (e) {} return n + '/' + k + (f.length ? ' +' + f.length + ' fn' : ''); };
  S.still = () => S.hid.filter(o => !o.visible || o.layers.mask === 0).length;
  S.reshown = () => { const m = {}; for (const o of S.hid) if (o.visible) { const k = S.gkey(o); const e = m[k] || (m[k] = [0, 0]); e[0]++; e[1] += S.tri(o)[1]; } return Object.entries(m).sort((p, q) => q[1][1] - p[1][1]).slice(0, 12); };
  S.noBackground = () => { const sc = S.sc, b = sc.background; if (b == null) return { n: 0, tris: 0, note: 'no background' }; sc.background = null; S.fns.push(() => { sc.background = b; }); return { n: 1, tris: 0, note: b.isColor ? 'colour' : 'texture' }; };
  S.cover = async (name, alpha) => { const T = window.THREE, R = FLYDIY_RENDERER, sc = S.sc, cam = S.cam; if (!T || !R || !sc || !cam) return { err: 'no THREE/renderer/scene/camera' };
    const sz = R.getDrawingBufferSize ? R.getDrawingBufferSize(new T.Vector2()) : { x: 1920, y: 1080 }; const w = sz.x | 0, h = sz.y | 0;
    const rt = new T.WebGLRenderTarget(w, h, { depthBuffer: true }); const blk = new T.MeshBasicMaterial({ color: 0x000000, fog: false, toneMapped: false });
    let tgt = []; sc.traverse(o => { if (o.isMesh && o.name === name) tgt.push(o); }); if (!tgt.length) return { err: 'no mesh ' + name };
    const m0 = Array.isArray(tgt[0].material) ? tgt[0].material[0] : tgt[0].material;
    const wht = new T.MeshBasicMaterial({ color: 0xffffff, fog: false, toneMapped: false, depthWrite: false, polygonOffset: !!m0.polygonOffset, polygonOffsetFactor: m0.polygonOffsetFactor || 0, polygonOffsetUnits: m0.polygonOffsetUnits || 0, side: m0.side });
    const keep = []; const bg = sc.background, fog = sc.fog; sc.background = null; sc.fog = null;
    sc.traverse(o => { if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return; const mt = Array.isArray(o.material) ? o.material[0] : o.material; keep.push([o, o.material, o.visible, o.renderOrder]);
      if (tgt.includes(o)) { o.material = wht; o.renderOrder = 1e6; return; }
      if (!o.isMesh || !mt || mt.depthWrite === false || mt.colorWrite === false || (mt.transparent && !mt.depthWrite) || (o.userData && o.userData.paveUnder)) { o.visible = false; return; }
      if (o.isSkinnedMesh) { o.visible = false; return; } o.material = blk; });
    const prevT = R.getRenderTarget(), cc = R.getClearColor(new T.Color()), ca = R.getClearAlpha(), ac = R.autoClear; const px = new Uint8Array(w * h * 4); let cov = -1, proj = -1, err = null;
    const count = () => { let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] > 127) n++; return n; };
    let tries = 0;
    const pass = () => { R.autoClear = false; R.setRenderTarget(rt); R.setClearColor(0x000000, 1); R.clear(true, true, true); R.render(sc, cam); R.readRenderTargetPixels(rt, 0, 0, w, h, px); R.setRenderTarget(prevT); return count(); };
    try { for (; tries < 8; tries++) { if (R.compileAsync) { try { await R.compileAsync(sc, cam); } catch (e) {} } cov = pass(); if (cov > 0) break; await new Promise(r => setTimeout(r, 700)); }
      var mask = px.slice();
      const anc = new Set(); for (const t of tgt) for (let p = t.parent; p; p = p.parent) anc.add(p); const noCol = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false });
      for (const [o] of keep) if (!tgt.includes(o)) { if (anc.has(o)) { o.visible = true; o.material = noCol; } else o.visible = false; } wht.depthTest = false; for (let k = 0; k < 4; k++) { proj = pass(); if (proj > 0) break; await new Promise(r => setTimeout(r, 500)); }
    } catch (e) { err = String(e).slice(0, 120); }
    finally { for (const [o, m, v, ro] of keep) { o.material = m; o.visible = v; o.renderOrder = ro; } sc.background = bg; sc.fog = fog; R.setRenderTarget(prevT); R.setClearColor(cc, ca); R.autoClear = ac; blk.dispose(); wht.dispose(); }
    // airfields' alpha read (WS-579): PAVEMENT.debug(6) paints the strip's alpha in blue; one grab of the real scene, the blue inside the covered mask
    let al = null; if (alpha && mask && window.PAVEMENT && PAVEMENT.debug) { try { PAVEMENT.debug(6); await new Promise(r => setTimeout(r, 300)); R.autoClear = false; R.setRenderTarget(rt); R.setClearColor(0x000000, 1); R.clear(true, true, true); R.render(sc, cam); R.readRenderTargetPixels(rt, 0, 0, w, h, px); R.setRenderTarget(prevT); R.setClearColor(cc, ca); R.autoClear = ac;
        const hb = [0, 0, 0, 0, 0]; let n = 0; for (let i = 0; i < px.length; i += 4) if (mask[i] > 127) { n++; const b = px[i + 2]; hb[b === 0 ? 0 : b < 64 ? 1 : b < 192 ? 2 : b < 255 ? 3 : 4]++; } al = { covered: n, blue0: hb[0], blue1_63: hb[1], blue64_191: hb[2], blue192_254: hb[3], blue255: hb[4] }; } catch (e) { al = { err: String(e).slice(0, 100) }; } finally { try { PAVEMENT.debug(0); } catch (e) {} } }
    rt.dispose();
    return { ancestors: tgt[0] ? (() => { const a = []; for (let p = tgt[0].parent; p; p = p.parent) a.push((p.name || p.type) + (p.isMesh ? '(mesh)' : '')); return a.join('<'); })() : null, alpha: al, tries, w, h, covered: cov, projected: proj, share: +(cov / (w * h)).toFixed(4), shareProj: +(proj / (w * h)).toFixed(4), meshes: tgt.length, err }; };
  S.tops = () => { const m = {}; S.sc.traverse(o => { if (!S.drawable(o) || !S.shown(o)) return; const k = S.top(o); m[k] = (m[k] || 0) + S.tri(o)[1]; });
    const ks = Object.keys(m).filter(k => k !== 'sky' && k !== 'aircraft').sort((p, q) => m[q] - m[p]); if (m.sky != null) ks.push('sky'); if (m.aircraft != null) ks.push('aircraft'); return ks.map(k => [k, m[k]]); };
  return 'ok';
}
async function splitView(c, VR, meas, lg, NT, progCalm, key) {
  const evJ = async (e, ms) => { for (let k = 0; k < 4; k++) { const x = await c.ev(e, ms); if (typeof x === 'string' && x[0] !== '_') { try { return JSON.parse(x); } catch (er) {} } await sleep(1500); } throw new Error('eval failed: ' + e.slice(0, 80)); };
  const M = x => (x / 1e6).toFixed(2) + 'M';
  const HARD = opt('hard', '1') !== '0'; const lib = await c.ev('(' + fsLib.toString() + ')(' + HARD + ')', 15000); log('  split: hides ' + (HARD ? 'HARD (visible false + layers mask 0)' : 'soft (visible false)')); await sleep(1500);
  const np = await c.ev('__fs.pick()', 30000); log('  split: lib ' + lib + ', drawn scene ' + np + ' nodes');
  const C = await evJ('JSON.stringify(__fs.census(' + (+opt('families', 14)) + ', ' + JSON.stringify(opt('gfam', '')) + '))', 90000);
  const SP = VR.split = { census: C, hides: {}, order: [], ladder: [] };
  log('  scenes: ' + C.scenes.map(s => (s.picked ? '*' : '') + (s.name || '?') + ' ' + s.nodes + 'n/' + s.drawn + 'd x' + s.renders + (s.bg ? ' bg ' + s.bg : '')).join(' | '));
  log('  census [' + C.cols + ']: ' + C.fams.slice(0, 24).map(([k, v]) => k + ' ' + v[0] + '/' + M(v[1]) + ' (full ' + M(v[2]) + ', inF ' + v[3] + '/' + M(v[4]) + ', size ' + v[5] + '/' + v[6] + ')').join(' | '));
  log('  listed (flyparts hid): ' + C.listed.join(', '));
  log('  outside the listed, by screen size: ' + C.groups.slice(0, 16).map(([k, v]) => k + ' ' + v[0] + '/' + M(v[1]) + ' inF ' + v[3] + '/' + M(v[4]) + ' size ' + v[5] + '/' + v[6]).join(' | '));
  if (C.inside && C.inside.length) log('  inside ' + opt('gfam') + ' (by in-frustum tris): ' + C.inside.slice(0, 30).map(([k, v]) => k + ' ' + v[0] + '/' + M(v[1]) + ' inF ' + v[3] + '/' + M(v[4]) + ' size ' + v[5] + '/' + v[6]).join(' | '));
  const inKeys = f => (opt(f, '') || '').split(',').includes(key);
  if (opt('list-names', null)) { try { const re = opt('list-names'); SP.listed = await evJ("JSON.stringify((() => { const re = new RegExp(" + JSON.stringify(re) + "), out = []; __fs.sc.traverse(o => { if (!__fs.drawable(o) || !(re.test(o.name || '') || re.test(__fs.owner(o) || ''))) return; const mt = __fs.mat(o); out.push({ name: o.name, owner: __fs.owner(o), mat: mt ? mt.type + (mt.name ? ':' + mt.name : '') : null, transp: mt ? !!mt.transparent : null, dw: mt ? mt.depthWrite : null, key: mt && mt.customProgramCacheKey ? String(mt.customProgramCacheKey()).slice(0, 60) : null, tris: __fs.tri(o)[1], shown: __fs.shown(o), parent: o.parent ? o.parent.name : null }); }); return out.slice(0, 80); })())", 30000);
    log('  objects /' + re + '/ (' + SP.listed.length + '): ' + SP.listed.map(x => x.name + ' [' + x.owner + ' | ' + x.mat + (x.transp ? ' transp' : '') + (x.dw === false ? ' noDW' : '') + (x.key ? ' key ' + x.key : '') + ' | ' + (x.tris / 1e3).toFixed(0) + 'k' + (x.shown ? '' : ' hidden') + (x.parent ? ' <' + x.parent : '') + ']').join(' ; ')); } catch (e) { log('  list-names: ' + e.message); } }
  if (inKeys('paveunder-for')) { try { SP.paveUnder = await evJ("JSON.stringify((() => { const U = window.FLYDIY_PAVEUNDER; if (!U) return { none: 'no FLYDIY_PAVEUNDER' }; const a = [...U.meshes].map(m => ({ name: m.name, parent: m.parent ? m.parent.name : null, tris: m.geometry && m.geometry.index ? m.geometry.index.count / 3 : 0, visible: m.visible, shown: (() => { for (let p = m; p; p = p.parent) if (!p.visible) return false; return true; })() })); return { on: U.on, size: U.meshes.size, tris: U.tris, forW15: a.filter(x => /w15/.test(x.parent || '')), list: a }; })())", 20000);
    log('  PAVE-UNDER: on ' + SP.paveUnder.on + ', ' + SP.paveUnder.size + ' meshes, ' + SP.paveUnder.tris + ' tris; for w15: ' + JSON.stringify(SP.paveUnder.forW15) + ' | all: ' + (SP.paveUnder.list || []).map(x => x.name + '<' + x.parent + (x.shown ? '' : ' hidden')).join(', ')); } catch (e) { log('  PAVE-UNDER read: ' + e.message); } }
  const RL = async lab => { if (!inKeys('roadlod-for')) return; try { const v = await evJ("JSON.stringify((() => { const C = window.PAVEMENT && PAVEMENT.ROADLOD && PAVEMENT.ROADLOD.cull; if (!C) return { none: 1 }; const o = {}; for (const k of ['on', 'mode', 'cut', 'kept', 'live', 'ucut', 'fb', 'fbU', 'laySent']) o[k] = C[k]; o.draws = C.draws; o.tris = PAVEMENT.ROADLOD.tris; o.full = PAVEMENT.ROADLOD.full; return o; })())", 15000); (SP.roadlod = SP.roadlod || []).push([lab, v]); log('  ROADLOD.cull ' + lab + ': ' + JSON.stringify(v)); } catch (e) { log('  ROADLOD: ' + e.message); } };
  await RL('after BASE');
  const L = [];
  for (const [k] of (C.inside || []).filter(x => x[1][3] > 0).slice(0, +opt('ginside', 10))) L.push({ id: 'g ' + k, p: '__fs.gkey(o).replace(/:[0-9a-f-]{8,}$/i, "") === ' + JSON.stringify(k) });
  L.push({ id: 'a road:merged + under', p: "o.name === 'road:merged' || (o.parent && o.parent.name === 'road:merged')" });
  L.push({ id: 'a road:merged under only', p: "o.userData && o.userData.paveUnder && o.parent && o.parent.name === 'road:merged'" });
  L.push({ id: 'a pave:merged + under', p: "o.name === 'pave:merged' || (o.parent && o.parent.name === 'pave:merged')" });
  L.push({ id: 'b FLOOR all but aircraft', p: "__fs.top(o) !== 'aircraft'" });
  L.push({ id: 'b floor + sky kept', p: "__fs.top(o) !== 'aircraft' && __fs.top(o) !== 'sky'" });
  L.push({ id: 'b EMPTY every mesh', p: 'true' });
  const skip = k => /^(sky|aircraft) \/|^water \/ sea/.test(k);
  const gs = C.groups.filter(([k, v]) => v[3] > 0 && !skip(k)); const pick = [];
  const bySize = gs.slice().sort((p, q) => q[1][5] - p[1][5]), byTris = gs.slice().sort((p, q) => q[1][4] - p[1][4]);
  for (let i = 0; i < 8 && pick.length < +opt('groups', 10); i++) for (const s of [bySize[i], byTris[i]]) if (s && !pick.includes(s[0]) && pick.length < +opt('groups', 10)) pick.push(s[0]);
  for (const k of pick) L.push({ id: 'c ' + k, p: '__fs.gkey(o) === ' + JSON.stringify(k) });
  for (const nm of (opt('hname', '') || '').split(';').filter(Boolean)) L.push({ id: 'h ' + nm, p: 'o.name === ' + JSON.stringify(nm) + ' || (o.parent && o.parent.name === ' + JSON.stringify(nm) + ')' });
  for (const re of (opt('hfam', '') || '').split(';').filter(Boolean)) L.push({ id: 'f ' + re, p: 'new RegExp(' + JSON.stringify(re) + ').test(__fs.owner(o) || "")' });
  // flysplit2 (Perf Lead 24 Dec): --swap "id|ownerRegex;..." swaps the matching meshes' materials for ONE plain MeshBasicMaterial (same geometry, same draws: the fragment/shader share), undone by __fs.restore
  for (const sp of (opt('swap', '') || '').split(';').filter(Boolean)) { const [sid, sre] = sp.split('|');
    L.push({ id: 's ' + sid, js: "JSON.stringify((() => { const re = new RegExp(" + JSON.stringify(sre) + "), U = [], T3 = window.THREE; if (!T3) return { n: 0, note: 'no THREE' }; const bm = new T3.MeshBasicMaterial({ color: 0x8a8a8a }); bm.userData.progOwner = 'probe / swap basic'; let n = 0, tris = 0; __fs.sc.traverse(o => { if (!__fs.drawable(o) || !__fs.shown(o) || !re.test(__fs.owner(o) || '')) return; U.push([o, o.material]); o.material = Array.isArray(o.material) ? o.material.map(() => bm) : bm; n++; tris += __fs.tri(o)[1]; }); const R = __fs.restore; __fs.restore = function () { for (const [o, m] of U) o.material = m; __fs.restore = R; return R.apply(this, arguments); }; return { n, tris }; })())" }); }
  L.push({ id: 'd scene.background', js: 'JSON.stringify(__fs.noBackground())' });
  L.push({ id: 'd sky atmosphere/dome', p: "/^sky \\/ (atmosphere|dome)/.test(__fs.owner(o) || '')" });
  L.push({ id: 'd sky clouds (in-scene)', p: "/^sky \\/ clouds/.test(__fs.owner(o) || '')" });
  L.push({ id: 'd water sea + lakes', p: "/^water \\/ sea/.test(__fs.owner(o) || '') || o.name === 'water' || o.name === 'lakes'" });
  const ONLY = opt('only', null) ? new RegExp(opt('only')) : null; let k = 0;
  for (const h of L) { if (ONLY && !ONLY.test(h.id)) continue;
    try { const r = JSON.parse(await c.ev(h.js || ('JSON.stringify(__fs.hide(o => (' + h.p + ')))'), 30000));
      if (!r || !r.n) { SP.hides[h.id] = { skipped: (r && r.note) || 'nothing matched' }; log('  ' + h.id + ': skipped (' + SP.hides[h.id].skipped + ')'); await c.ev('__fs.restore()', 15000); continue; }
      await sleep(2500); const T = await meas(NT); T.hidden = r.n; T.hTris = r.tris; T.note = r.note; T.still = +(await c.ev('__fs.still()', 10000)); T.reshown = await evJ('JSON.stringify(__fs.reshown())', 15000); if (T.reshown.length) log('    re-shown by the game: ' + T.reshown.map(([k, v]) => k + ' ' + v[0] + '/' + M(v[1])).join(' | '));
      T.back = await c.ev('__fs.restore()', 15000); await sleep(2000);
      SP.hides[h.id] = T; SP.order.push(h.id); lg(h.id.slice(0, 48) + ' (' + r.n + ' obj, ' + M(r.tris) + ', still ' + T.still + ')', T);
    } catch (e) { log('  ' + h.id + ': ' + e.message); try { await c.ev('__fs.restore()', 15000); } catch (e2) {} }
    if (++k % 4 === 0) { try { const B = await meas(NT); VR.base.push(B); lg('BASE again', B); } catch (e) { log('  BASE again: ' + e.message); } }
  }
  await RL('after hides');
  // e: shadows off, through the game's own switch (GFX 'shadows'), only when they are on
  try { const sh = await c.ev('(() => { try { return String(GFX.get().shadows); } catch (e) { return "?"; } })()', 10000);
    if (opt('shadows', '1') === '0') { SP.hides['e shadows off (GFX)'] = { skipped: '--shadows 0' }; log('  e shadows: skipped (--shadows 0)'); }
    else if (sh === 'off' || sh === '?') { SP.hides['e shadows off (GFX)'] = { skipped: 'shadows ' + sh }; log('  e shadows: skipped (GFX shadows = ' + sh + ')'); }
    else { const got = await c.ev('(() => { try { GFX.set("shadows", "off"); } catch (e) { return "err " + e.message; } return String(GFX.get().shadows); })()', 15000);
      const calmS = await progCalm(); const T = await meas(NT); T.set = got; T.calmS = calmS; T.was = sh;
      await c.ev('(() => { try { GFX.set("shadows", ' + JSON.stringify(sh) + '); } catch (e) {} return 1; })()', 15000); await progCalm();
      SP.hides['e shadows off (GFX)'] = T; SP.order.push('e shadows off (GFX)'); lg('e shadows off (was ' + sh + ', calm ' + calmS + ' s)', T); } } catch (e) { log('  e shadows: ' + e.message); }
  { const B = await meas(NT); VR.base.push(B); lg('BASE before ladder', B); }
  if (opt('pavtest', null) && inKeys('pavtest-for')) { SP.pavtest = [];
    const PT = m => "(() => { try { const f = (window.PAVEMENT && PAVEMENT.pavtest) || window.PAVTEST; return f ? String(f(" + JSON.stringify(m) + ")) : 'no pavtest'; } catch (e) { return 'err ' + e.message; } })()";
    for (const m of opt('pavtest').split(',')) { try { const t0 = Date.now(); const said = await c.ev(PT(m), 20000); const heavy = /^(t1|t2|t5|t8|t0)$/.test(m);
        if (heavy) { await sleep(20000); await progCalm(); while (Date.now() - t0 < 60000) await sleep(2000); } else await sleep(4000);
        const T = await meas(NT); T.mode = m; T.said = said; T.waitS = +((Date.now() - t0) / 1000).toFixed(0); SP.pavtest.push(T); SP.hides['p pavtest ' + m] = T; SP.order.push('p pavtest ' + m);
        lg('pavtest ' + m + ' (wait ' + T.waitS + ' s)', T); log('    ' + String(said).slice(0, 160)); } catch (e) { log('  pavtest ' + m + ': ' + e.message); } }
    try { await c.ev(PT('t0'), 20000); } catch (e) {} await progCalm();
    { const B = await meas(NT); VR.base.push(B); lg('BASE after pavtest', B); } }

  if (opt('ladder', '1') !== '0') {
    try { const tops = await evJ('JSON.stringify(__fs.tops())', 30000); log('  ladder order: ' + tops.map(t => t[0] + ' ' + M(t[1])).join(', '));
      for (const [t] of tops) { const r = JSON.parse(await c.ev('JSON.stringify(__fs.hide(o => __fs.top(o) === ' + JSON.stringify(t) + '))', 30000));
        await sleep(2500); const T = await meas(NT); T.hidden = r.n; T.hTris = r.tris; T.still = +(await c.ev('__fs.still()', 10000)); T.reshown = await evJ('JSON.stringify(__fs.reshown())', 15000); if (T.reshown.length) log('    re-shown by the game (cum.): ' + T.reshown.slice(0, 6).map(([k, v]) => k + ' ' + v[0] + '/' + M(v[1])).join(' | '));
        SP.ladder.push([t, T]); lg('ladder -' + t + ' (' + r.n + ' obj, ' + M(r.tris) + ', still ' + T.still + ')', T); }
    } catch (e) { log('  ladder: ' + e.message); }
    try { log('  ladder put back: ' + await c.ev('__fs.restore()', 20000)); } catch (e) {} await sleep(2500);
    { const B = await meas(NT); VR.base.push(B); lg('BASE after ladder', B); }
  }
  // the cover runs LAST (16:15): in PD the world lost 2 M tris and 38 ms after it, so it never comes before a measured window; a BASE after it shows any harm
  if (opt('cover', null) && inKeys('cover-for')) { try { SP.cover = await evJ('(async () => JSON.stringify(await __fs.cover(' + JSON.stringify(opt('cover')) + ', ' + (inKeys('alpha-for') ? 'true' : 'false') + ')))()', 60000); log('  coverage of ' + opt('cover') + ': ' + JSON.stringify(SP.cover)); } catch (e) { log('  coverage: ' + e.message); } }
  if (opt('cover', null) && inKeys('cover-for')) { await sleep(2500); const B = await meas(NT); VR.base.push(B); lg('BASE after cover', B); }
}
const servers = [];
process.on('exit', () => { try { RC.unlock(); } catch (e) {} for (const s of servers) { try { execSync('taskkill /PID ' + s.pid + ' /T /F', { stdio: 'ignore' }); } catch (e) {} } });
const onSig = async () => { log('signal: closing'); if (curClose) { try { await Promise.race([curClose(), sleep(6000)]); } catch (e) {} } process.exit(130); };
process.on('SIGINT', onSig); process.on('SIGTERM', onSig); try { process.on('SIGBREAK', onSig); } catch (e) {}
setTimeout(async () => { log('HARD CAP reached'); if (curClose) { try { await Promise.race([curClose(), sleep(6000)]); } catch (e) {} } process.exit(3); }, +opt('cap', 4800) * 1000);
(async () => {
  log('flybench: rels ' + RELS.map(r => r.k + '=' + r.tree).join(' ') + ' reps ' + REPS + ' frames ' + FRAMES);
  await RC.lock('FORK-SPLIT1060', log); try { log('  sweepOwn: ' + await RC.sweepOwn(log)); } catch (e) {}
  const ports = {};
  for (let rep = 1; rep <= REPS; rep++) { const order = rep % 2 ? RELS : RELS.slice().reverse();
    for (const rel of order) { await coolWait(); await oneRelease(rel, rep, ports[rel.k]); await sleep(3000); } }
  log('RIG CHECK: ' + (RIGBAD.length ? 'FAIL (' + RIGBAD.length + ' windows with broken members: ' + RIGBAD.join(' | ') + ')' : 'PASS (no measured window saw a broken member)'));
  log('flybench: done'); process.exit(RIGBAD.length ? 3 : 0);
})().catch(e => { log('FATAL ' + (e.stack || e)); process.exit(1); });
