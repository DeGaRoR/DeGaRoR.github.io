// SCRATCH, never for master. A PLANE WE OFFER, ROLLED OUT AND LEFT ALONE, in the real page (index.html, headless Chromium on SwiftShader):
// the new aeroplane screen's own tile (and Generate), the garage's Roll out, then 10 s of sim with nothing touched. Recorded: a prop strike (which
// engine, on what, when), seized engines, yielded MEMBERS (distinct) beside the yield events, breaks, how far it moved; two stills.
// Then node stands the page's own spec for 10 s: the same counts, each yielded member by name with its permanent set, and for the motorglider the same
// plane with a 5 L tank. Last: the tiles the BETA shows (?beta=1).
//   node tools/_scratch_page_stand.js [--only motorglider,skymaster,da62,twinBush,rv] [--out <dir>] [--secs 3600 a plane]
// simw=0: the solver on the page's own thread (the game's default is a worker running the same core), so its damage record can be read whole.
'use strict';
const fs = require('fs'), path = require('path'), net = require('net'), { spawn } = require('child_process');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] != null ? argv[i + 1] : d; };
const T = __dirname, REPO = path.join(T, '..', '..'), OUT = path.resolve(opt('out', 'page_stand')), KEYS = opt('only', 'da62,floatplane,beta:floatplane,rv').split(','), SECS = +opt('secs', 3600), STAND = 10;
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
  await page.addInitScript(() => { try { if (!sessionStorage.getItem('_s')) { localStorage.clear(); localStorage.setItem('flydiy.route', JSON.stringify({ from: 'HOME', dest: 'CIRCUIT' })); sessionStorage.setItem('_s', '1'); } } catch (e) {} });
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
// the start screen's tiles, each under its heading
const TILES = () => { const out = []; let head = ''; for (const n of document.querySelectorAll('.npSecH, button.npTile')) { if (n.classList.contains('npSecH')) { head = n.textContent.trim(); continue; }
  if (n.offsetParent !== null) out.push({ name: (n.querySelector('b') || {}).textContent, head, real: n.dataset.real || null, off: n.disabled }); } return out; };
async function pick(page, key) {
  const before = await page.evaluate(() => JSON.stringify(GARAGE_SPEC.get()));
  await page.evaluate(() => { if (!NEW_PLANE.isOpen()) NEW_PLANE.open(); }); await sleep(6000);
  const tiles = await page.evaluate(TILES), name = await page.evaluate(k => CAGE_DESIGN.ARCHETYPES.find(x => x.key === k).name, key), tile = tiles.find(t => t.name === name && !t.off);
  if (!tile) throw new Error('no tile for ' + name + ' among ' + tiles.map(t => t.name).join(', '));
  log('  tile', JSON.stringify(tile));
  await page.evaluate(n => { [...document.querySelectorAll('button.npTile')].find(b => b.offsetParent !== null && !b.disabled && (b.querySelector('b') || {}).textContent === n).click(); }, name);
  await sleep(3000);
  if (await page.evaluate(() => NEW_PLANE.isOpen() && NEW_PLANE._state().page === 'summary' && !NEW_PLANE._state().busy))
    await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(q => q.offsetParent !== null && !q.disabled && q.textContent.trim().toLowerCase().startsWith('generate')); if (!b) throw new Error('no Generate'); b.click(); });
  for (let i = 0; i < 300 && await page.evaluate(() => NEW_PLANE.isOpen() || NEW_PLANE._state().busy); i++) await sleep(1000);
  const spec = await settle(page);
  if (JSON.stringify(spec) === before) throw new Error('the aeroplane on the stand did not change');
  return { tile, spec };
}
async function still(page, file, l, a, u) {
  await page.evaluate(o => { const s = FLIGHT_PROBE.sim(), c = s.cgPos(), [xA] = s.axes(), h = Math.hypot(xA[0], xA[2]), fx = -xA[0] / h, fz = -xA[2] / h, D = window.DEV_CAM;
    const ex = c[0] + fz * o.l + fx * o.a, ez = c[2] - fx * o.l + fz * o.a, ey = Math.max(FLIGHT_PROBE.world().terrainH(ex, ez) + 0.4, c[1] + o.u);
    window.__eye = () => { D.pos.set(ex, ey, ez); const dx = c[0] - ex, dy = c[1] - 0.2 - ey, dz = c[2] - ez; D.yaw = Math.atan2(dx, -dz); D.pitch = Math.atan2(dy, Math.hypot(dx, dz)); }; window.__eye(); }, { l, a, u });
  for (let k = 0; k < 8; k++) { if (k === 5) await page.evaluate(() => { document.body.classList.add('shot'); if (window.SHOT_MODE) try { SHOT_MODE.enter(); } catch (e) {} }); await page.evaluate(() => new Promise(r => requestAnimationFrame(() => { window.__eye(); r(1); }))); }
  await page.screenshot({ path: file, timeout: 900000, animations: 'allow' }); log('  still', path.basename(file));
}
function nodeStand(spec, tag, mut) {
  const C = require('./flight_core.js'), s = JSON.parse(JSON.stringify(spec)); if (mut) mut(s);
  const def = C.buildGen(s), W = C.makeWorld(), sim = C.makeSim(def, W); sim.reset(0);
  // as the game places it (app.js applyRoute): stance and seat on land; water builds are not repeated here, the page is their test
  if (sim.hydro) return { tag, water: true };
  if (sim.stance) sim.stance(); C.seatOnGround(sim, (x, z) => W.terrainH(x, z), def.refs); for (let k = 0; k < sim.eng.length; k++) sim.setEngine(k, { key: 'both', running: true });
  for (let i = 0; i < 60 * STAND; i++) { sim.ctl.brake = 1; sim.step(1 / 60); }
  const q = sim.damage(), nm = i => (def.nodes[i].tag || def.nodes[i].name || '') + '#' + i, hit = [], B = sim.beams || def.beams;
  B.forEach((b, i) => { if (b.yielded) hit.push({ m: i + ' ' + nm(b.a ?? b.i) + '-' + nm(b.b ?? b.j) + ' ' + b.cls, setPct: +(100 * Math.abs(b.L0 - b.Lr) / b.Lr).toFixed(3) }); });
  return { tag, fuel: s.fuel, vessels: ((s.energy || {}).vessels || []).map(v => v.bay + ' ' + (+v.capacity).toFixed(1)), strike: !!q.propStrike, propAt: q.propAt, seized: sim.eng.filter(e => e.seized).length, yieldEvents: q.yields, members: q.members, setMaxPct: +(100 * (q.setMax || 0)).toFixed(3), breaks: q.breaks,
    propClear: C.genShakedown(def).propClear, membersListed: hit.length, worst: hit.sort((a, b) => b.setPct - a.setPct).slice(0, 12) };
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  PORT = await freePort();
  const srv = spawn(process.execPath, [path.join(T, '_serve.js'), String(PORT), REPO], { stdio: 'ignore' }); process.on('exit', () => { try { srv.kill(); } catch (e) {} });
  await sleep(800);
  const all = {};
  try { const P = await openPage('gfx=laptop&intro=0&beta=1', 1800); await P.page.evaluate(() => { if (!NEW_PLANE.isOpen()) NEW_PLANE.open(); }); await sleep(8000);
    all.betaTiles = await P.page.evaluate(TILES); console.log('BETA TILES ' + JSON.stringify(all.betaTiles.map(t => t.name + (t.real ? ' (real ' + t.real + ')' : '')))); await P.browser.close(); } catch (e) { console.log('BETA FAILED ' + e.message); }
  for (const K0 of KEYS) {
    const beta = K0.startsWith('beta:'), arch = beta ? K0.slice(5) : K0, key = K0.replace(':', '_');
    let P = null; const R = all[key] = {};
    try {
      log('## ' + key); P = await openPage('gfx=laptop&intro=0&simw=0' + (beta ? '&beta=1' : ''), SECS); const { page, left } = P; log('  booted');
      const g = await pick(page, arch); R.tile = g.tile; fs.writeFileSync(path.join(OUT, key + '_spec.json'), JSON.stringify(g.spec));
      const n0 = await page.evaluate(() => (window.FLYDIY_TRIPS || []).length);
      const how = await page.evaluate(() => { const v = document.getElementById('edRoll'), q = document.getElementById('bGo'), b = v && v.offsetParent ? v : q && q.offsetParent && /roll out/i.test(q.textContent) ? q : [...document.querySelectorAll('button')].find(x => /roll out/i.test(x.textContent) && x.offsetParent); if (!b) return null; b.click(); const k = document.getElementById('edLaunch'); if (k && !k.hidden) { const p = k.querySelector('button.pri') || k.querySelector('button[data-k]'); if (p) p.click(); } return b.textContent.trim(); });
      if (!how) throw new Error('no Roll out button'); log('  pressed', how);
      // recorded from the first frame the rolled-out sim runs
      await page.evaluate(() => { window.__rec = []; let last = '', c0 = null; const f = () => { try { const s = FLIGHT_PROBE.sim(), q = s && s.damage && s.damage(); if (q && (window.FLYDIY_TRIPS || []).length) { const c = s.cgPos(); c0 = c0 || c.slice();
        const k = [!!q.propStrike, s.eng.filter(e => e.seized).length, q.members, q.breaks].join(); if (k !== last && window.__rec.length < 400) { last = k; window.__rec.push({ t: +s.t.toFixed(2), strike: !!q.propStrike, propAt: q.propAt, seized: s.eng.filter(e => e.seized).length, members: q.members, yieldEvents: q.yields, breaks: q.breaks }); } } } catch (e) {} requestAnimationFrame(f); }; f(); });
      for (let i = 0; ; i++) { const ok = await page.evaluate(n => { const L = window.FLYDIY_TRIPS || [], t = L[L.length - 1]; return L.length > n && t && t.done && BOOT.state === 'gone'; }, n0); if (ok) break; if (left() <= 1000) throw new Error('the roll-out never finished'); await sleep(2000);
        const asked = await page.evaluate(() => { const b = [...document.querySelectorAll('button,a,div')].filter(x => /^(keep the current build|continue anyway|roll out anyway)/i.test((x.textContent || '').trim()) && x.children.length === 0 && x.offsetParent); b.forEach(x => x.click()); return b.map(x => x.textContent.trim()); }); if (asked.length) log('  answered', asked.join(' / ')); }
      const at = () => page.evaluate(() => { const s = FLIGHT_PROBE.sim(), q = s.damage(), a = FLIGHT_PROBE.ap(), B = [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => b.textContent.trim()).filter(Boolean).slice(0, 14);
        return { t: s.t, cg: s.cgPos(), thr: s.ctl.thr, brake: s.ctl.brake, phase: a && a.phase, running: s.eng.filter(e => e.running).length, engines: s.eng.length, strike: !!q.propStrike, propAt: q.propAt, noseAt: q.noseAt || null, seized: s.eng.filter(e => e.seized).length, members: q.members, yieldEvents: q.yields, setMaxPct: 100 * (q.setMax || 0), breaks: q.breaks, reason: q.reason, buttons: B }; });
      const s0 = await at(); log('  rolled out', JSON.stringify(s0)); R.rolledOut = s0;
      let s1 = s0, stuck = 0, tPrev = s0.t;
      while (s1.t - s0.t < STAND && left() > 1000) { await sleep(3000); s1 = await at(); if (s1.t === tPrev) stuck++; else stuck = 0; tPrev = s1.t; if (stuck >= 20) { R.waits = 'the sim stands still until the player acts'; log('  ' + R.waits); break; } }
      R.after = s1; R.trail = await page.evaluate(() => window.__rec); R.stoodSecs = +(s1.t - s0.t).toFixed(2); R.movedM = +Math.hypot(s1.cg[0] - s0.cg[0], s1.cg[2] - s0.cg[2]).toFixed(2);
      R.flown = await page.evaluate(() => { const d = FLIGHT_PROBE.def(); return { kg: +d.nodes.reduce((a, n) => a + n.m, 0).toFixed(1), fuel: d.spec && d.spec.fuel }; });
      await page.evaluate(() => { const b = document.getElementById('bPause'); if (b && /pause/i.test(b.textContent)) b.click(); FLIGHT_PROBE.camMode('free'); });
      await still(page, path.join(OUT, key + '_side.png'), 11, 1.5, 0.4); await still(page, path.join(OUT, key + '_front.png'), 5, 9, 0.6);
      R.errors = P.errs.slice(0, 6);
      console.log('STAND ' + key + ' ' + JSON.stringify(R));
    } catch (e) { R.error = String(e && e.message || e).slice(0, 500); console.log('STAND ' + key + ' FAILED ' + R.error); if (P) await P.page.screenshot({ path: path.join(OUT, key + '_failed.png'), timeout: 300000 }).catch(() => {}); process.exitCode = 1; }
    finally { if (P) await P.browser.close().catch(() => {}); }
    const sf = path.join(OUT, key + '_spec.json');
    if (fs.existsSync(sf)) try { const sp = JSON.parse(fs.readFileSync(sf, 'utf8'));
      R.node = [nodeStand(sp, "the page's spec")];
      if (key === 'motorglider') R.node.push(nodeStand(sp, 'the same with a 5 L tank', s => { for (const v of s.energy.vessels) { v.capacity = 5; v.dims = null; } s.fuel.litres = 5; }));
      for (const r of R.node) console.log('NODE ' + key + ' ' + JSON.stringify(r)); } catch (e) { console.log('NODE ' + key + ' FAILED ' + e.message); }
    fs.writeFileSync(path.join(OUT, 'stand.json'), JSON.stringify(all, null, 1));
  }
  fs.writeFileSync(path.join(OUT, 'stand.json'), JSON.stringify(all, null, 1));
  console.log('wrote ' + OUT); process.exit(process.exitCode || 0);
})().catch(e => { console.error('Error: ' + (e && e.stack || e)); process.exit(1); });
