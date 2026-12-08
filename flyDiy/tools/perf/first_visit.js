#!/usr/bin/env node
// first_visit.js - THE FIRST VISIT, AS THE USER LIVES IT (PERF-LEAD 8 Dec 2026; A0 for the user 18:20: "where are we on the
// polygonal tree issue and the profiling of first-time sessions leading to it?"). The 3 Dec beta path: a FRESH Chrome profile
// (page_rig's own mkdtemp user-data-dir: no HTTP cache, no IndexedDB, no GPU shader cache), headed, on the real GPU:
//   navigation -> the garage (the C172R seeded as the working build) -> Go at once -> flying (30 s) -> back to the shed
//   (#bHangar2) -> the Cub picked from the fleet (#gLoad, its Load) -> Go -> flying (30 s).
// Logs: time to the garage, time to the world (each Go to flying), every frame of 400 ms or more on any screen (with the
// screen it fell on), the shaderslow / freeze events, the programs and their churn (owners linked more than once), the
// impostor bake's 'tree' events (bake, verdicts, retries, held layers), and the tree census at each flight:
// TREE_FILL.coneStat() - ANY stand-in cone drawn is a FAIL (GATE NOCONES' rule). A still of each flight's first view (the
// chase eye on the strip: the runway and the far trees round HOME).
//
// Usage: node tools/perf/first_visit.js --repo <built tree> --out <dir> [--label x] [--size 1920x1080] [--cap 1500]
//          [--card builds/cessna172r_2026-11-08.json] [--hold 30] [--q k=v&..]
// Writes <out>/first_visit.json, <out>/flightlog.json, <out>/fly1.png, <out>/fly2.png; prints one VERDICT line. Exit 0 = ran.
'use strict';
const fs = require('fs'), path = require('path');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; };
const REPO = path.resolve(opt('repo', path.join(__dirname, '..', '..', '..'))), OUT = path.resolve(opt('out', 'first_visit'));
const SIZE = opt('size', '1920x1080'), LABEL = opt('label', path.basename(REPO)), CAP = +opt('cap', 1500), HOLD = +opt('hold', 30);
const CARD = path.resolve(path.join(__dirname, '..', '..'), opt('card', 'builds/cessna172r_2026-11-08.json'));
const log = s => console.log(new Date().toTimeString().slice(0, 8) + ' ' + s);
const sleep = ms => new Promise(r => setTimeout(r, ms));
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const res = { label: LABEL, repo: REPO, size: SIZE, when: new Date().toISOString(), marks: {}, census: {}, errors: [] };
  const rig = await require(path.join(__dirname, '..', 'page_rig.js')).start({ size: SIZE, cap: CAP, headed: true, needGpu: true,
    boot: Math.max(300, CAP - 120), repo: REPO, name: 'first-visit', q: opt('q', undefined), seed: { 'flydiy.wip': fs.readFileSync(CARD, 'utf8') } });
  res.gpu = rig.gpu;
  const now = () => rig.ev('performance.now()');
  const mark = async (k) => { const t = await now(); res.marks[k] = Math.round(t); log(k + ' at ' + (t / 1000).toFixed(1) + ' s'); return t; };
  const census = async (k) => {
    const c = await rig.J(`(() => { const o = {}; try { o.cones = window.TREE_FILL && TREE_FILL.coneStat ? TREE_FILL.coneStat() : null; } catch (e) { o.conesErr = String(e.message); }
      o.mode = document.body.className; o.boot = window.BOOT ? BOOT.state : null; return o; })()`);
    res.census[k] = c; log('census ' + k + ': ' + JSON.stringify(c.cones)); return c;
  };
  const still = async (k) => { try { const png = await rig.grab({ craft: false }); fs.writeFileSync(path.join(OUT, k + '.png'), png); res.census[k + '_still'] = png.info; }
    catch (e) { res.errors.push(k + ' still: ' + (e && e.message)); log('still ' + k + ': ' + (e && e.message)); } };
  const fly = async (k) => { const go = await mark(k + '_go'); let err = null;
    try { await rig.fly({ tries: 8, coverMs: 900000, timeoutMs: 900000 }); } catch (e) { err = String(e && e.message || e); res.errors.push(k + ': ' + err); }
    const at = await mark(k + '_flying'); res.marks[k + '_goToFlyMs'] = Math.round(at - go); return !err; };
  try {
    const gone = await rig.J(`(() => { const L = (window.BOOT && BOOT.log) || []; return L.filter(e => e.k === 'gone' || e.k === 'ready' || e.k === 'fail').map(e => [e.k, Math.round(e.t), e.reason || null]); })()`);
    const g = gone.find(e => e[0] === 'gone'); res.marks.garage = g ? g[1] : Math.round(await now()); res.boot = gone;
    log('the garage at ' + (res.marks.garage / 1000).toFixed(1) + ' s');
    // flight 1: Go at once
    if (await fly('fly1')) { await sleep(HOLD * 1000); await census('fly1'); await still('fly1'); }
    // back to the shed
    await mark('shed_asked');
    await rig.ev(`(() => { try { if (window.FLIGHT_PROBE && FLIGHT_PROBE.endFlight) FLIGHT_PROBE.endFlight(); } catch (e) {} const b = document.getElementById('bHangar2'); if (b) b.click(); return !!b; })()`);
    for (let i = 0; i < 600; i++) { const s = await rig.J(`({ ws: document.body.classList.contains('mode-ws'), boot: window.BOOT ? BOOT.state : null, busy: window.BOOT && BOOT.busy ? BOOT.busy() : false })`);
      if (s.ws && s.boot === 'gone' && !s.busy) break; await sleep(1000); }
    await mark('shed');
    // the Cub from the fleet
    // (8 Dec, fv_1/fv_2: the old #gFleet popup is gone - FLEET_SCREEN replaced it) the fleet screen, as a player: Load
    // aircraft -> a Cub tile (Your hangar first, else All planes) -> its Load (a "fly from there?" ask answered Yes)
    await rig.ev(`(() => { const b = document.getElementById('gLoad'); if (b) b.click(); else if (window.FLEET_SCREEN) FLEET_SCREEN.open(); return 1; })()`); await sleep(1500);
    const pickJs = tab => `(() => { const t = document.querySelector('.flSeg [data-tab="${tab}"]'); if (t && !t.hidden) t.click();
      const tile = [...document.querySelectorAll('.flTile')].find(e => /cub/i.test((e.querySelector('.flName') || e).textContent));
      if (!tile) return null; const b = tile.querySelector('[data-a="load"]'); if (!b || b.disabled) return 'no load: ' + (b ? b.title || b.textContent : '-');
      b.click(); return (tile.querySelector('.flName') || tile).textContent.trim().slice(0, 60); })()`;
    let picked = await rig.ev(pickJs('mine')); if (!picked) { await sleep(800); picked = await rig.ev(pickJs('all')); }
    await sleep(800); await rig.ev(`(() => { const y = document.querySelector('.flAsk [data-a="yes"]'); if (y) y.click(); return !!y; })()`);
    res.cub = picked; log('picked: ' + JSON.stringify(picked));
    for (let i = 0; i < 120; i++) { const s = await rig.J(`({ open: !!(window.FLEET_SCREEN && FLEET_SCREEN.isOpen()), boot: window.BOOT ? BOOT.state : null, busy: window.BOOT && BOOT.busy ? BOOT.busy() : false })`);
      if (!s.open && s.boot === 'gone' && !s.busy) break; await sleep(1000); }
    await rig.ev(`(() => { try { if (window.NEW_PLANE && NEW_PLANE.isOpen()) NEW_PLANE.close(); if (window.FLEET_SCREEN && FLEET_SCREEN.isOpen()) FLEET_SCREEN.close(); } catch (e) {} return 1; })()`);
    if (!picked || /^no load/.test(picked)) res.errors.push('the Cub not picked: ' + JSON.stringify(picked));
    await mark('cub');
    if (await fly('fly2')) { await sleep(HOLD * 1000); await census('fly2'); await still('fly2'); }
    await mark('end');
    // the flight log
    const n = await rig.ev("window.__FVLOG = FLIGHT_REC.rec.logParts().join(''); __FVLOG.length");
    const fd = fs.openSync(path.join(OUT, 'flightlog.json'), 'w');
    for (let a = 0; a < n; a += 4000000) fs.writeSync(fd, await rig.ev(`__FVLOG.slice(${a}, ${a + 4000000})`));
    fs.closeSync(fd);
    const L = JSON.parse(fs.readFileSync(path.join(OUT, 'flightlog.json'), 'utf8')), F = L.frames, FL = L.header.flags || {};
    const screen = i => (FL.garage && (F.flags[i] & FL.garage)) ? 'garage' : 'world';
    res.big = []; for (let i = 0; i < F.n; i++) if (F.dt[i] >= 400) res.big.push([Math.round(F.t[i]), Math.round(F.dt[i]), screen(i)]);
    const ev = k => L.events.filter(e => e[1] === k);
    res.shaderslow = { n: ev('shaderslow').length, ms: Math.round(ev('shaderslow').reduce((a, e) => a + (+e[2] || 0), 0)) };
    res.freeze = { n: ev('freeze').length, ms: Math.round(ev('freeze').reduce((a, e) => a + (+e[2] || 0), 0)) };
    const P = L.programs || [], own = p => [].concat(p.own).join('+'), seen = {};
    for (const p of P) seen[own(p)] = (seen[own(p)] || 0) + 1;
    const rep = Object.entries(seen).filter(([k, v]) => v > 1).sort((a, b) => b[1] - a[1]);
    const byPhase = m => P.filter(p => p.t <= m).length;
    res.programs = { total: P.length, toGarage: byPhase(res.marks.garage), toFly1: byPhase(res.marks.fly1_flying || 0), toFly2: byPhase(res.marks.fly2_flying || 0),
      blockedMs: Math.round(P.reduce((a, p) => a + (p.waitMs || 0), 0)), churn: rep.reduce((a, [k, v]) => a + v - 1, 0), churnTop: rep.slice(0, 15).map(([k, v]) => v + 'x ' + k.slice(0, 70)) };
    res.trees = ev('tree').map(e => [Math.round(e[0]), String(e[3] == null ? (e[2] == null ? '' : e[2]) : e[3]).slice(0, 160)]);   // (8 Dec: the text is the event's 4th field)
    // World b60e3d6c7 (claude/freezec): 'impostor sheet L.. GOOD|EMPTY|BLACK|UNJUDGED ... bake <ms> ms read <ms> ms try <n>' a verdict,
    // 'impostor atlas settled #n: ...' each time the verdicts drain - the bake's time and its verdicts on a first visit
    const sheets = res.trees.filter(t => /^impostor sheet /.test(t[1])), num = (s, re) => { const m = s.match(re); return m ? +m[1] : null; };
    res.impostor = { sheets: sheets.length, bad: sheets.filter(t => / (EMPTY|BLACK) /.test(t[1])).length, unjudged: sheets.filter(t => / UNJUDGED /.test(t[1])).length,
      bakeMs: Math.round(sheets.reduce((a, t) => a + (num(t[1], / bake ([0-9.]+) ms/) || 0), 0)), readMsMax: Math.round(Math.max(0, ...sheets.map(t => num(t[1], / read ([0-9.]+) ms/) || 0))),
      firstAt: sheets.length ? sheets[0][0] : null, lastAt: sheets.length ? sheets[sheets.length - 1][0] : null,
      settled: res.trees.filter(t => /^impostor atlas settled/.test(t[1])).map(t => t[0] + ' ' + t[1]) };
    const coneFail = ['fly1', 'fly2'].some(k => res.census[k] && res.census[k].cones && res.census[k].cones.drawn > 0);
    const held = res.trees.filter(t => /hidden|gave up|EMPTY|BLACK/i.test(t[1])).length;
    res.verdict = { cones: coneFail ? 'FAIL' : 'PASS', heldOrBadSheets: held, big: res.big.length, errors: res.errors.length };
    const s = k => res.marks[k] != null ? (res.marks[k] / 1000).toFixed(1) + ' s' : '-';
    log('VERDICT ' + LABEL + ': garage ' + s('garage') + ', fly1 flying ' + s('fly1_flying') + ' (Go->fly ' + ((res.marks.fly1_goToFlyMs || 0) / 1000).toFixed(1) + ' s), shed ' + s('shed') +
      ', fly2 flying ' + s('fly2_flying') + ' (Go->fly ' + ((res.marks.fly2_goToFlyMs || 0) / 1000).toFixed(1) + ' s); big frames ' + res.big.length + ' ' + JSON.stringify(res.big.slice(0, 12)) +
      '; shaderslow ' + JSON.stringify(res.shaderslow) + ' freeze ' + JSON.stringify(res.freeze) + '; programs ' + JSON.stringify({ total: res.programs.total, churn: res.programs.churn, blockedMs: res.programs.blockedMs }) +
      '; cones ' + res.verdict.cones + ' ' + JSON.stringify([res.census.fly1 && res.census.fly1.cones, res.census.fly2 && res.census.fly2.cones]) + '; tree events ' + res.trees.length + ' (held/bad ' + held + '); impostor ' + JSON.stringify({ sheets: res.impostor.sheets, bad: res.impostor.bad, bakeMs: res.impostor.bakeMs, readMsMax: res.impostor.readMsMax, settled: res.impostor.settled.length }) + (res.errors.length ? '; ERRORS ' + JSON.stringify(res.errors) : ''));
  } catch (e) { res.errors.push('run: ' + (e && e.stack || e)); log('ERROR ' + (e && e.message)); }
  fs.writeFileSync(path.join(OUT, 'first_visit.json'), JSON.stringify(res, null, 1));
  await rig.close();
})();
