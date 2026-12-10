// SCRATCH, never for master (* Planes, 10 Dec). DOES THE GAME ITSELF BREAK PLANE 102? The real page (index.html, headless Chromium on SwiftShader, ?beta=1): the Fleet's
// own tile and its Load, HOME, the game's "lined up" start, then BY HAND: brakes off, rudder centred, the throttle lever to full over 3 s of sim time, until it flies,
// breaks, or 40 s. Then node flies the same plane from the same pose in the same wind: rudder centred, and steered to hold its heading.
//   node tools/_scratch_page_power.js [--only 102,57] [--out <dir>] [--secs 3600 a plane]      simw=0: the solver on the page's own thread, so its record can be read whole
'use strict';
const fs = require('fs'), path = require('path'), net = require('net'), { spawn } = require('child_process');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] != null ? argv[i + 1] : d; };
const T = __dirname, REPO = path.join(T, '..', '..'), OUT = path.resolve(opt('out', 'page_power')), KEYS = opt('only', '102,57').split(','), SECS = +opt('secs', 3600);
const sleep = ms => new Promise(r => setTimeout(r, ms)), T0 = Date.now(), log = (...a) => console.log('[' + ((Date.now() - T0) / 1000).toFixed(0).padStart(6) + ' s]', ...a);
const freePort = () => new Promise((res, rej) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); s.on('error', rej); });
function pw() { for (const p of ['playwright', '/opt/node-tools/node_modules/playwright', 'playwright-core']) { try { return require(p); } catch (e) {} } throw new Error('no playwright'); }
let PORT = 0;

async function openPage(query, secs) {
  const browser = await pw().chromium.launch({ executablePath: process.env.CHROME || undefined, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--disable-dev-shm-usage'] });
  const page = await browser.newPage({ viewport: { width: 960, height: 600 }, deviceScaleFactor: 1 }), errs = [], t1 = Date.now(), left = () => Math.max(1000, secs * 1000 - (Date.now() - t1));
  page.setDefaultTimeout(0);
  page.on('pageerror', e => errs.push(String(e && e.message || e).split('\n')[0]));
  page.on('dialog', d => { log('  dialog:', d.message()); d.dismiss().catch(() => {}); });
  await page.addInitScript(() => { try { if (!sessionStorage.getItem('_s')) { localStorage.clear(); localStorage.setItem('flydiy.route', JSON.stringify({ from: 'HOME', dest: 'CIRCUIT' })); localStorage.setItem('flydiy.flStart', 'lineup'); sessionStorage.setItem('_s', '1'); } } catch (e) {} });
  await page.goto('http://localhost:' + PORT + '/flyDiy/index.html?' + query, { timeout: left() });
  await page.waitForFunction(() => !!(window.BOOT && BOOT.state === 'gone' && window.FLIGHT_PROBE && window.GARAGE_SPEC && window.NEW_PLANE && !(window.CAGE_CREW_PENDING && CAGE_CREW_PENDING())), null, { timeout: left(), polling: 2000 });
  return { browser, page, errs, left };
}
async function settle(page) {
  let last = null, same = 0;
  for (let i = 0; i < 400; i++) {
    await sleep(2000);
    const s = await page.evaluate(() => (BOOT.state === 'gone' && !(window.CAGE_CREW_PENDING && CAGE_CREW_PENDING()) && !(window.TANK_NOSE_PENDING && TANK_NOSE_PENDING())) ? JSON.stringify(GARAGE_SPEC.get()) : null).catch(() => null);
    if (!s) continue;
    if (s === last) { if (++same >= 3) return JSON.parse(s); } else { last = s; same = 0; }
  }
  throw new Error('the garage never settled');
}
async function still(page, file, l, a, u) {
  await page.evaluate(o => { const s = FLIGHT_PROBE.sim(), c = s.cgPos(), [xA] = s.axes(), h = Math.hypot(xA[0], xA[2]), fx = -xA[0] / h, fz = -xA[2] / h, D = window.DEV_CAM;
    const ex = c[0] + fz * o.l + fx * o.a, ez = c[2] - fx * o.l + fz * o.a, ey = Math.max(FLIGHT_PROBE.world().terrainH(ex, ez) + 0.4, c[1] + o.u);
    window.__eye = () => { D.pos.set(ex, ey, ez); const dx = c[0] - ex, dy = c[1] - 0.2 - ey, dz = c[2] - ez; D.yaw = Math.atan2(dx, -dz); D.pitch = Math.atan2(dy, Math.hypot(dx, dz)); }; window.__eye(); }, { l, a, u });
  for (let k = 0; k < 8; k++) { if (k === 5) await page.evaluate(() => { document.body.classList.add('shot'); if (window.SHOT_MODE) try { SHOT_MODE.enter(); } catch (e) {} }); await page.evaluate(() => new Promise(r => requestAnimationFrame(() => { window.__eye(); r(1); }))); }
  await page.screenshot({ path: file, timeout: 900000, animations: 'allow' }); log('  still', path.basename(file));
}

const FILES = { 102: 'builds/player/beaver_2026-12-04.json', 57: 'builds/candidates/pc6_drafting_2026-11-11.json' };
// the one recorder, page and node: 60 rows a second of sim, off the solver's own substep hook
function recorder(s, d, W) {
  const nm = i => d.nodes[i].tag || d.nodes[i].name || '#' + i, fin = d.nodes.map((n, i) => i).filter(i => /^(VF|VR|VX|FIN)/.test(nm(i))), F = s.damageCaps(), B = s.beams || d.beams;
  const root = B.map((b, i) => i).filter(i => { const b = B[i], x = fin.includes(b.a), y = fin.includes(b.b); return x !== y; }), hd = () => { const x = s.axes()[0]; return Math.atan2(-x[2], -x[0]); };
  const R = { rows: [], t0: s.t, worst: 0, name: i => i + ' ' + nm(B[i].a) + '-' + nm(B[i].b) + ' ' + B[i].cls }, h0 = hd(), c0 = s.cgPos().slice(); let hp = h0, hc = 0, tp = s.t, next = 0;
  R.sample = () => {
    const [X, , Z] = s.axes(), v = s.v, p = s.p, cv = s.cgVel(), c = s.cgPos(), h = hd(); let dh = h - hp; dh -= 2 * Math.PI * Math.round(dh / (2 * Math.PI)); hc += dh; const yr = s.t > tp ? dh / (s.t - tp) : 0; hp = h; tp = s.t;
    let fx = 0, fz = 0, fp = [0, 0, 0]; for (const i of fin) { const V = [v[i * 3], v[i * 3 + 1], v[i * 3 + 2]]; fx += -(V[0] * X[0] + V[1] * X[1] + V[2] * X[2]) / fin.length; fz += (V[0] * Z[0] + V[1] * Z[1] + V[2] * Z[2]) / fin.length; for (let k = 0; k < 3; k++) fp[k] += p[i * 3 + k] / fin.length; }
    const w = W && W.wind ? W.wind(fp[0], fp[1], fp[2], s.t) : [0, 0, 0]; let hi = 0, at = -1;
    for (const i of root) { const b = B[i]; if (b.broken) continue; const x = b.a * 3, y = b.b * 3, f = b.k * (Math.hypot(p[x] - p[y], p[x + 1] - p[y + 1], p[x + 2] - p[y + 2]) - b.L0), q = f > 0 ? f / F.FY[i] : -f / F.FC[i]; if (q > hi && isFinite(q)) { hi = q; at = i; } }
    const D = s.damage(), r = x => +(+x).toFixed(3);
    return { t: r(s.t - R.t0), thr: r(s.ctl.thr), dr: r(s.ctl.dr), de: r(s.ctl.de), brake: r(s.ctl.brake || 0), V: r(Math.hypot(cv[0], cv[2])), turned: r(hc * 57.3), yaw: r(yr * 57.3), slipMove: r(Math.atan2(fz, Math.max(0.5, fx)) * 57.3), finSide: r(fz), finAir: r(fz - (w[0] * Z[0] + w[1] * Z[1] + w[2] * Z[2])), m: r(Math.hypot(c[0] - c0[0], c[2] - c0[2])), up: r(c[1] - c0[1]), on: s.wheelsOnGround(),
      root: r(hi), tie: at < 0 ? null : R.name(at), members: D.members, yields: D.yields, breaks: D.breaks, strike: !!D.propStrike };
  };
  s.onSubstep = () => { if (s.t - R.t0 + 1e-9 < next || R.rows.length > 4000) return; next = s.t - R.t0 + 1 / 60; R.rows.push(R.sample()); };
  return R;
}
const brief = rows => { const b = rows.findIndex(r => r.breaks), y = rows.findIndex(r => r.yields), air = rows.findIndex(r => r.up > 3 && !r.on), k = [0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 15, 20].map(t => rows.find(r => r.t >= t)).filter(Boolean);
  return { firstYield: y < 0 ? null : rows[y], beforeBreak: b < 1 ? null : rows[b - 1], firstBreak: b < 0 ? null : rows[b], flies: air < 0 ? null : rows[air], highestRoot: rows.slice(0, b < 0 ? undefined : b).reduce((m, r) => (r.root > m.root ? r : m), { root: 0 }), strikes: rows.some(r => r.strike), every: k.map(r => [r.t, 'thr ' + r.thr, r.V + ' m/s', 'turned ' + r.turned, 'slip ' + r.slipMove, 'root ' + r.root, 'breaks ' + r.breaks].join(' ')) }; };
function nodeRun(n, pose, wind, steer, at, hand) {
  const C = require('./flight_core.js'), J = require('./_load_build.js'), IN = require('./island_node.js'), fx = path.join(T, 'fixtures', 'island_jolene.json');
  const W = nodeRun.W || (nodeRun.W = IN.islandWorld('jolene', { premises: fs.existsSync(fx) ? fs.readFileSync(fx, 'utf8') : null })); W.wind = wind ? () => wind : W.wind; 
  const d = nodeRun['d' + n] || (nodeRun['d' + n] = C.buildGen(J.loadBuild(FILES[n]).spec)), def = Object.assign({}, d, { params: Object.assign({}, d.params, { damage: true }) }), s = C.makeSim(def, W), a = W.aerodromes.find(q => q.id === (at || 'HOME')); let w = { x: pose.x, z: pose.z, hdg: pose.hdg };
  for (let k = 0; k < 2; k++) { s.reset(0); if (s.stance) s.stance(); C.placeAtLineup(s, a, w, W, def.refs); const c = s.cgPos(); w = { x: w.x + pose.x - c[0], z: w.z + pose.z - c[2], hdg: w.hdg }; } for (let i = 0; i < s.eng.length; i++) s.setEngine(i, { key: 'both', running: true });
  for (let i = 0; i < 120; i++) { s.ctl.brake = 1; s.step(1 / 60); } s.ctl.brake = 0;
  const R = recorder(s, def, W); let last = null, after = 0, pull = null, ped = 0;
  for (let i = 0; i < 40 * 60; i++) { const t = i / 60; s.ctl.thr = Math.min(1, t / (hand === 'quick' ? 0.4 : 3)); if (hand) { const q = R.rows, l = q[q.length - 1], o = q[q.length - 13]; if (l && pull == null && l.V > 24) pull = t; s.ctl.de = pull == null ? 0 : Math.min(0.35, 0.2 * (t - pull)); if (hand === 'steer' && o) { const g = Math.min(1, (14 / Math.max(1, l.V)) ** 2), w = Math.max(-1, Math.min(1, g * (0.08 * o.turned + 0.04 * o.yaw))); ped += Math.max(-4 / 60, Math.min(4 / 60, w - ped)); s.ctl.dr = ped; } } else if (steer) { const q = R.rows[R.rows.length - 1]; s.ctl.dr = q ? Math.max(-1, Math.min(1, steer * (0.08 * q.turned + 0.04 * q.yaw))) : 0; } s.step(1 / 60); const D = s.damage(); if (D.breaks && ++after > 30) break; last = R.rows[R.rows.length - 1]; if (last && last.up > 10 && !last.on) break; }
  const D = s.damage(); return Object.assign({ n, steer: steer || 0, kg: +d.nodes.reduce((x, q) => x + q.m, 0).toFixed(1), beams: d.beams.length, most: Math.max(...R.rows.map(r => Math.abs(r.turned))), breaks: D.breaks, broken: D.broken.slice(0, 20).map(R.name), firstBreakT: D.firstBreak ? +(D.firstBreak.t - R.t0).toFixed(3) : null }, brief(R.rows));
}

if (argv.includes('--hand')) { const IN = require('./island_node.js'), fx = path.join(T, 'fixtures', 'island_jolene.json'); const W = nodeRun.W = IN.islandWorld('jolene', { premises: fs.existsSync(fx) ? fs.readFileSync(fx, 'utf8') : null }), C = require('./flight_core.js');
  for (const at of ['HOME', 'w3']) for (const n of KEYS) for (const sw of [1, 0]) for (const hand of ['ease', 'quick', 'steer']) { C.PAR.propFx = sw ? {} : { swirl: 0 }; const a = W.aerodromes.find(q => q.id === at), k = -0.4 * a.len; try { console.log('NODE ' + at + ' ' + n + ' ' + hand + (sw ? '' : ' NO SWIRL') + ' ' + JSON.stringify(nodeRun(n, { x: a.x + k * Math.cos(a.hdg), z: a.z + k * Math.sin(a.hdg), hdg: a.hdg }, [0, 0, 0], 0, at, hand))); } catch (e) { console.log('NODE ' + at + ' ' + n + ' FAILED ' + String(e.stack || e).slice(0, 400)); process.exitCode = 1; } }
  console.log('done'); process.exit(process.exitCode || 0); }
if (argv.includes('--node')) { const IN = require('./island_node.js'), fx = path.join(T, 'fixtures', 'island_jolene.json'); const W = nodeRun.W = IN.islandWorld('jolene', { premises: fs.existsSync(fx) ? fs.readFileSync(fx, 'utf8') : null });
  for (const at of ['HOME', 'w3']) for (const n of KEYS) for (const steer of [0, 1, -1]) { const a = W.aerodromes.find(q => q.id === at), k = -0.4 * a.len; try { console.log('NODE ' + at + ' ' + n + ' steer ' + steer + ' ' + JSON.stringify(nodeRun(n, { x: a.x + k * Math.cos(a.hdg), z: a.z + k * Math.sin(a.hdg), hdg: a.hdg }, [0, 0, 0], steer, at))); } catch (e) { console.log('NODE ' + at + ' ' + n + ' FAILED ' + String(e.stack || e).slice(0, 400)); process.exitCode = 1; } }
  console.log('done'); process.exit(process.exitCode || 0); }
(async () => {
  fs.mkdirSync(OUT, { recursive: true }); PORT = await freePort();
  const srv = spawn(process.execPath, [path.join(T, '_serve.js'), String(PORT), REPO], { stdio: 'ignore' }); process.on('exit', () => { try { srv.kill(); } catch (e) {} }); await sleep(800);
  const all = {};
  for (const n of KEYS) { let P = null; const R = all[n] = {};
    try {
      log('## list:' + n); P = await openPage('gfx=laptop&intro=0&simw=0&beta=1', SECS); const { page, left } = P; log('  booted'); await settle(page);
      const before = await page.evaluate(() => JSON.stringify(GARAGE_SPEC.get()));
      await page.evaluate(() => { if (NEW_PLANE.isOpen()) NEW_PLANE.close(); FLEET_SCREEN.open({ tab: 'all' }); }); await sleep(8000);
      R.tile = await page.evaluate(k => { const e = document.querySelector('[data-k="list:' + k + '"]'); if (!e) return null; const t = e.textContent.trim().slice(0, 80); e.click(); return t; }, n); if (!R.tile) throw new Error('the Fleet shows no tile for list:' + n + ' in the beta'); await sleep(3000);
      R.load = await page.evaluate(k => { const b = [...document.querySelectorAll('[data-k="list:' + k + '"] button[data-a="load"], .flPeek button[data-a="load"]')].find(x => !x.disabled); if (!b) return null; b.click(); return b.textContent.trim(); }, n); if (!R.load) throw new Error('no Load button for list:' + n); log('  the Fleet: ' + R.tile + ' > ' + R.load);
      await sleep(8000); const spec = await settle(page); if (JSON.stringify(spec) === before) throw new Error('the aeroplane on the stand did not change');
      await page.evaluate(() => { if (FLEET_SCREEN.isOpen()) FLEET_SCREEN.close(); }); await sleep(3000);
      const n0 = await page.evaluate(() => (window.FLYDIY_TRIPS || []).length);
      // the hand is on the aeroplane from the first frame of the flight: the game's own manual toggle, its own throttle lever (the cockpit lever's door, INP.setAxis); nothing else touched
      await page.evaluate(src => { window.__rec = null; const recorder = eval('(' + src + ')'); let n1 = (window.FLYDIY_TRIPS || []).length, hold = null; window.__thr = 0;
        const f = () => { requestAnimationFrame(f); try { const L = window.FLYDIY_TRIPS || [], t = L[L.length - 1]; if (L.length <= n1 || !t.done || BOOT.state !== 'gone') return; const P = FLIGHT_PROBE, s = P.sim(); if (!P.manual()) P.setManual(true); const I = P.input();
          if (!window.__rec) { if (hold == null) hold = s.t; I.setAxis('throttle', 0); if (s.t - hold < 1) return; window.__rec = recorder(s, P.def(), P.world()); const X = s.axes()[0], c = s.cgPos();
            window.__start = { t: s.t, held: s.t - hold, pose: { x: c[0], z: c[2], hdg: Math.atan2(-X[2], -X[0]) }, at: window.FLYDIY_START_WHY ? window.FLYDIY_START_WHY() : null, wind: P.world().wind ? P.world().wind(c[0], c[1], c[2], s.t) : null, day: P.world().day && P.world().day.spec ? JSON.parse(JSON.stringify(P.world().day.spec())) : null, eng: s.eng.map(e => ({ running: e.running, seized: e.seized })), phase: P.ap().phase, manual: P.manual(), damage: s.damage().breaks, cert: !!(s.cert && s.cert()), kg: P.def().nodes.reduce((a, q) => a + q.m, 0), beams: P.def().beams.length, build: window.FLYDIY_BUILD || null }; }
          I.setAxis('throttle', Math.min(1, (s.t - window.__rec.t0) / 3)); } catch (e) { window.__err = String(e && e.stack || e).slice(0, 400); } }; f(); }, recorder.toString());
      R.pressed = await page.evaluate(() => { const v = document.getElementById('edRoll'), g = document.getElementById('bGo'), b = v && v.offsetParent ? v : g && g.offsetParent ? g : null; if (!b) return null; b.click(); const k = document.getElementById('edLaunch'); if (k && !k.hidden) { const p = k.querySelector('button.pri') || k.querySelector('button[data-k]'); if (p) p.click(); } return b.id + ': ' + b.textContent.trim(); }); if (!R.pressed) throw new Error('no Fly button'); log('  pressed ' + R.pressed);
      for (;;) { const q = await page.evaluate(() => ({ st: BOOT.state, rec: !!window.__rec, err: window.__err || null, t: FLIGHT_PROBE.sim() ? FLIGHT_PROBE.sim().t : null })); if (q.rec) break; if (q.err) throw new Error('the hand: ' + q.err); if (left() <= 1000) throw new Error('the flight never began ' + JSON.stringify(q)); await sleep(2000);
        await page.evaluate(() => { if (BOOT.state === 'waiting') { const f = document.getElementById('bootFly'); if (f && !f.disabled) f.click(); } [...document.querySelectorAll('button,a,div')].filter(x => /^(keep the current build|continue anyway|roll out anyway|fly anyway)/i.test((x.textContent || '').trim()) && x.children.length === 0 && x.offsetParent).forEach(x => x.click()); }); }
      R.start = await page.evaluate(() => window.__start); log('  start ' + JSON.stringify(R.start));
      let q = null, tl = -1, stuck = 0; for (;;) { await sleep(3000); q = await page.evaluate(() => { const r = window.__rec.rows; return { t: FLIGHT_PROBE.sim().t - window.__rec.t0, last: r[r.length - 1], err: window.__err || null, cert: !!(FLIGHT_PROBE.sim().cert && FLIGHT_PROBE.sim().cert()) }; }); if (q.err) throw new Error('the hand: ' + q.err); if (q.last && (q.last.breaks || (q.last.up > 10 && !q.last.on))) { await sleep(6000); break; } if (q.t >= 40 || left() <= 1000) break; stuck = q.t === tl ? stuck + 1 : 0; tl = q.t; if (stuck > 60) { R.stuck = 'the sim stood still for 3 min at ' + q.t; break; } }
      const rows = await page.evaluate(() => window.__rec.rows); fs.writeFileSync(path.join(OUT, n + '_page_rows.json'), JSON.stringify(rows));
      R.end = await page.evaluate(() => { const s = FLIGHT_PROBE.sim(), D = s.damage(), n = window.__rec.name; return { breaks: D.breaks, members: D.members, crashed: D.crashed, reason: D.reason, broken: D.broken.slice(0, 20).map(n), firstBreakT: D.firstBreak ? D.firstBreak.t - window.__rec.t0 : null, how: D.firstBreak, manual: FLIGHT_PROBE.manual() }; }); R.certAtEnd = q && q.cert; Object.assign(R, brief(rows)); R.errors = P.errs.slice(0, 6);
      console.log('PAGE ' + n + ' ' + JSON.stringify(R));
      await page.evaluate(() => { const b = document.getElementById('bPause'); if (b && /pause/i.test(b.textContent)) b.click(); FLIGHT_PROBE.camMode('free'); }); await still(page, path.join(OUT, n + '_side.png'), 12, -3, 1.5).catch(e => log('  still failed ' + e.message));
    } catch (e) { R.error = String(e && e.message || e).slice(0, 500); console.log('PAGE ' + n + ' FAILED ' + R.error); if (P) await P.page.screenshot({ path: path.join(OUT, n + '_failed.png'), timeout: 300000 }).catch(() => {}); process.exitCode = 1; }
    finally { if (P) await P.browser.close().catch(() => {}); fs.writeFileSync(path.join(OUT, 'power.json'), JSON.stringify(all, null, 1)); }
    if (R.start) { R.node = []; for (const st of [0, 1, -1]) try { const q = nodeRun(n, R.start.pose, R.start.wind, st); R.node.push(q); console.log('NODE ' + n + ' steer ' + st + ' ' + JSON.stringify(q)); } catch (e) { console.log('NODE ' + n + ' FAILED ' + String(e.stack || e).slice(0, 400)); } }
    fs.writeFileSync(path.join(OUT, 'power.json'), JSON.stringify(all, null, 1)); }
  console.log('wrote ' + OUT); process.exit(process.exitCode || 0);
})().catch(e => { console.error('Error: ' + (e && e.stack || e)); process.exit(1); });
