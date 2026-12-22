#!/usr/bin/env node
// PROBES ONLY (Deform, WS-513): THE BENCH CHECK'S WING LINE IN A BROWSER - on the page vs in the bench worker.
// Headless Chromium, a page with the built core and bench_worker.js (no WebGL, no world: dmg_certcost_shot.js's page),
// a requestAnimationFrame loop on the main thread logging frame intervals and long tasks (PerformanceObserver), then per
// card: MAIN = genLoadStatic on the page (master's way, app.js api.loadStatic), WORKER = the bench worker's 'static' job
// (WS-513, app.js loadStaticOff). Wall time from ask to answer, the page's longest frame and its long tasks meanwhile,
// and both verdicts (they must agree). Run from the checkout's flyDiy/, after tools/build.js:
//   NODE_PATH=$(npm root -g) node tools/_bw_shot.js <build json>... [--n=3]
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = process.cwd();
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) {
  ({ chromium } = require(path.join(require('child_process').execSync('npm root -g').toString().trim(), 'playwright')));
}
const N = +((process.argv.find(a => a.startsWith('--n=')) || '--n=3').slice(4));
const FILES = process.argv.slice(2).filter(a => !a.startsWith('--'));
process.env.FLYDIY_STALE_OK = '1';
const C = require(path.join(ROOT, 'tools', 'flight_core.js')), LB = require(path.join(ROOT, 'tools', '_load_build.js'));
const PAGE = '<!doctype html><meta charset="utf-8"><title>bench worker</title><script src="tools/flight_core.js"></script>' +
             '<script src="src/viewer/bench_worker.js"></script>';
const MIME = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/__bw.html') { r.writeHead(200, { 'content-type': 'text/html' }); r.end(PAGE); return; }
  const f = path.join(ROOT, u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
const med = a => { const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
(async () => {
  await new Promise(res => srv.listen(0, res));
  const br = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  const pg = await (await br.newContext()).newPage();
  pg.on('console', m => { if (m.type() === 'error') console.log('  page:', m.text()); });
  await pg.goto('http://localhost:' + srv.address().port + '/__bw.html');
  await pg.evaluate(() => {
    const S = window.__S = { run: false, dt: [], lt: [], last: 0 };
    try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (S.run) S.lt.push(e.duration); }).observe({ entryTypes: ['longtask'] }); } catch (e) {}
    const tick = ts => { if (S.run) { if (S.last) S.dt.push(ts - S.last); S.last = ts; } requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
  const on = () => pg.evaluate(() => { const S = window.__S; S.dt = []; S.lt = []; S.last = 0; S.run = true; });
  const off = () => pg.evaluate(() => { const S = window.__S; S.run = false; return { dt: S.dt, lt: S.lt }; });
  const main = (spec, cfg) => pg.evaluate(([spec, cfg]) => new Promise(res => setTimeout(() => {
    const t0 = performance.now(), d = buildGen(spec);
    d.params = Object.assign({}, d.params, { damage: true });
    const L = genLoadStatic(d, cfg);
    const ms = performance.now() - t0;
    setTimeout(() => res({ ms, v: L.verdict, at: L.breakAt }), 100);
  }, 100)), [spec, cfg]);
  const worker = (spec, cfg) => pg.evaluate(([spec, cfg]) => new Promise(res => setTimeout(() => {
    const t0 = performance.now();
    const w = window.BENCH_WORKER.start(m => { if (!m || (m.kind !== 'static' && !m.error)) return; const ms = performance.now() - t0; w.kill();
      setTimeout(() => res(m.error || !m.L ? { error: String(m.error || 'no answer').slice(0, 300) } : { ms, v: m.L.verdict, at: m.L.breakAt }), 100); },
      why => res({ error: 'worker: ' + why }));
    if (!w) { res({ error: 'no worker' }); return; }
    w.post({ kind: 'static', seq: 1, spec, cfg, damage: true });
  }, 100)), [spec, cfg]);
  for (const f of FILES) {
    if (!fs.existsSync(f)) { console.log(f + ': not in this tree'); continue; }
    const spec = LB.loadBuild(f).spec, S = C.buildGen(JSON.parse(JSON.stringify(spec))).spec || {};
    const cfg = { material: (S.fuselage && S.fuselage.material) || undefined, wingMaterial: C.genSurfKey(S, 'wing', 0) };
    for (const [name, fn] of [['MAIN  ', main], ['WORKER', worker]]) {
      const ms = [], gap = [], lt = []; let v = null;
      for (let i = 0; i < N; i++) {
        await on(); const r = await fn(JSON.parse(JSON.stringify(spec)), cfg); const p = await off();
        if (r.error) { v = 'ERROR ' + r.error; break; }
        ms.push(r.ms); gap.push(p.dt.length ? Math.max(...p.dt) : 0); lt.push(p.lt.length ? Math.max(...p.lt) : 0);
        v = r.v + (r.at != null ? ' at ' + r.at + ' g' : '');
      }
      console.log('SHOT ' + path.basename(f).padEnd(30) + ' ' + name + (ms.length ? ' answer ' + med(ms).toFixed(0) + ' ms, page\'s longest frame ' + med(gap).toFixed(0) +
        ' ms, longest task ' + med(lt).toFixed(0) + ' ms (medians of ' + ms.length + ')' : '') + ' | ' + v);
    }
  }
  await br.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
