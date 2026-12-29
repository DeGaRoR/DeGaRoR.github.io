#!/usr/bin/env node
// mirtris.js - WHAT THE MIRROR DRAWS, BY FAMILY (A0 29 Dec: Perf's pass split - the DC-3's roll at home, the mirror pass 220-264 draws,
// 3.6-4.4 M triangles, 6.3-7.6 ms on the 3080 - "name the 4 M triangles by family"). A COUNT, not a gate, not a timing: headless Chrome over CDP
// (ws828_lane.js's rig) on a static server of this checkout, the DC-3-alike (builds/candidates/dc3_2026-10.json) seeded as the working build,
// the home page, rolled out from the line-up; while it rolls every mesh three draws INSIDE a capture (WATER.mirror.capturing) is tallied
// (onBeforeRender on the prototype: triangles = its group / draw range / index / positions over 3, x its instances) by family -
// craft, trees, rocks, cover, houses, ground, water, other - from its own and its ancestors' names (tree3d marks a 3D tree), with the top
// 20 objects by triangles. Arms in one page: base, then ?mirprem's flag live (WATER.mirror.premFlat = true: the flat parts out).
// Usage: node tools/mirtris.js [--out dir] [--caps 12] [--size 2560x720] [--q 'extra=1']
'use strict';
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path'), http = require('http');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const OUT = opt('out', 'mirtris_out'), CAPS = +opt('caps', 12), [W, H] = opt('size', '2560x720').split('x').map(Number), XQ = opt('q', '');
const ROOT = path.resolve(__dirname, '..', '..'), PORT = 8600 + (process.pid % 300), CDP = 9600 + (process.pid % 300);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
  fs.readFile(p, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(b); }); }).listen(PORT);
const CHROME = ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(p => fs.existsSync(p));
if (!CHROME) { console.error('mirtris: no Chrome'); process.exit(2); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const getJSON = url => new Promise((res, rej) => { http.get(url, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => { try { res(JSON.parse(b)); } catch (e) { rej(e); } }); }).on('error', rej); });
const SEED = `(function () { try { if (sessionStorage.getItem('mt.seed')) return; var x = new XMLHttpRequest(); x.open('GET', '/flyDiy/builds/candidates/dc3_2026-10.json', false); x.send(null);
  if (x.status === 200 && x.responseText.length > 1000) { localStorage.setItem('flydiy.wip', x.responseText); sessionStorage.setItem('mt.seed', '1'); } } catch (e) {} })();`;
const ROLL = `(() => { const l = [...document.querySelectorAll('button')].filter(b => /roll out|test flight/i.test(b.textContent) && b.offsetParent); if (l[0]) { l[0].click(); return l[0].textContent.trim().slice(0, 30); } return null; })()`;
// the page's half: the tally, armed once; __mtTake(n) waits for n captures and gives the families' triangles and draws per capture
const PAGE = `(() => { if (window.__mt) return true; const M = window.WATER && WATER.mirror; if (!M) return false; let mesh = null;
  const S = window.__mt = { on: false, fam: {}, top: new Map(), caps0: 0, kind: new WeakMap() };
  const RX = [['trees', /tree|impost|wood|forest|conifer|broadleaf|^fill|:fill/i], ['rocks', /rock|stone|boulder|cliff|scree/i], ['cover', /cover|grass|plant|reed|bush|shrub|flower|lily|pattern/i],
    ['houses', /bld|house|town|shed|hangar|build|roof|kit:|premises:houses|parked/i], ['water', /water|lake|sea|river/i], ['ground', /ground|terrain|tile|chunk|patch|field|lots|road|pave|runway|apron|scar/i]];
  const famOf = o => { let f = S.kind.get(o); if (f) return f; let names = [], craft = false, tree = !!(o.userData && o.userData.tree3d);
    for (let p = o; p; p = p.parent) { names.push(p.name || ''); if (p.parent && !p.parent.parent && /^craft/.test(p.name || '')) craft = true; }
    const n = names.join('/'); f = craft ? 'craft' : tree ? 'trees' : ((RX.find(r => r[1].test(n)) || ['other'])[0]); S.kind.set(o, f = [f, names.slice(0, 3).join('<')]); return f; };
  window.__mtArm = (m) => { if (S.armed) return true; mesh = m; let p = Object.getPrototypeOf(m); while (p && !Object.prototype.hasOwnProperty.call(p, 'onBeforeRender')) p = Object.getPrototypeOf(p); if (!p) return false;
    const f0 = p.onBeforeRender; p.onBeforeRender = function (r, sc, cam, geo, mat, grp) { if (S.on && M.capturing && geo) { const ix = geo.index, pos = geo.attributes && geo.attributes.position;
        let n = grp && grp.count != null ? grp.count : ix ? ix.count : pos ? pos.count : 0; if (geo.drawRange && Number.isFinite(geo.drawRange.count)) n = Math.min(n, geo.drawRange.count);
        const inst = this.isInstancedMesh ? this.count : geo.isInstancedBufferGeometry && Number.isFinite(geo.instanceCount) ? geo.instanceCount : 1, t = n / 3 * inst, k = famOf(this);
        const F = S.fam[k[0]] || (S.fam[k[0]] = { tris: 0, draws: 0 }); F.tris += t; F.draws++; S.top.set(k[1], (S.top.get(k[1]) || 0) + t); }
      return f0.apply(this, arguments); }; S.armed = true; return true; };
  window.__mtTake = (n, prem) => new Promise(done => { M.premFlat = !!prem; S.fam = {}; S.top = new Map(); S.on = true; const c0 = M.captures, t0 = performance.now();
    const tick = () => { const c = M.captures - c0; if (c >= n || performance.now() - t0 > 90000) { S.on = false; M.premFlat = false; const per = {}; let tot = 0, dr = 0;
        for (const k in S.fam) { per[k] = { tris: Math.round(S.fam[k].tris / Math.max(1, c)), draws: +(S.fam[k].draws / Math.max(1, c)).toFixed(1) }; tot += per[k].tris; dr += per[k].draws; }
        const top = [...S.top.entries()].sort((a, b) => b[1] - a[1]).slice(0, 20).map(e => [e[0].slice(0, 90), Math.round(e[1] / Math.max(1, c))]);
        const sim = window.FLYDIY_SIM, v = sim && sim.cgVel ? sim.cgVel() : null, p = sim && sim.cgPos ? sim.cgPos() : null;
        return done({ caps: c, tris: tot, draws: +dr.toFixed(1), calls: M.calls, per, top, speed: v ? +Math.hypot(v[0], v[2]).toFixed(1) : null, pos: p ? p.map(x => +x.toFixed(0)) : null, premN: M.premN }); }
      requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
  return true; })()`;
(async () => {
  fs.mkdirSync(OUT, { recursive: true }); const res = { when: new Date().toISOString(), size: [W, H], notes: [] };
  const udd = path.join(require('os').tmpdir(), 'mirtris_' + CDP + '_' + Date.now());
  const ch = spawn(CHROME, ['--headless=new', '--remote-debugging-port=' + CDP, '--window-size=' + W + ',' + H, '--hide-scrollbars', '--no-first-run', '--no-sandbox',
    '--user-data-dir=' + udd, '--disable-gpu-sandbox', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', 'about:blank'], { stdio: 'ignore' });
  try {
    let tgt = null; for (let i = 0; i < 50 && !tgt; i++) { await sleep(400); try { tgt = (await getJSON('http://127.0.0.1:' + CDP + '/json')).find(t => t.type === 'page'); } catch (e) {} }
    if (!tgt) throw new Error('no page');
    const ws = new WebSocket(tgt.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
    let id = 0; const waits = new Map(); ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && waits.has(m.id)) { waits.get(m.id)(m); waits.delete(m.id); }
      if (m.method === 'Runtime.exceptionThrown' && res.notes.length < 20) res.notes.push('exception: ' + String((m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description) || m.params.exceptionDetails.text).split('\n')[0].slice(0, 200)); };
    const cmd = (method, params) => new Promise(r => { const i = ++id; waits.set(i, r); ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
    const ev = async x => { const r = await cmd('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (!r.result || r.result.exceptionDetails) throw new Error('page: ' + JSON.stringify((r.result && r.result.exceptionDetails && r.result.exceptionDetails.text) || r.error).slice(0, 200)); return r.result.result.value; };
    await cmd('Page.enable'); await cmd('Runtime.enable'); await cmd('Page.addScriptToEvaluateOnNewDocument', { source: SEED });
    await cmd('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
    await cmd('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/flyDiy/dev.html?profile=desktop' + (XQ ? '&' + XQ : '') });
    const t0 = Date.now(), el = () => +((Date.now() - t0) / 1000).toFixed(0); let ok = false, pressed = null, sp = 0;
    // the page up (the mirror's module and a roll-out button), the roll pressed until the aeroplane moves; 15 min cap (software WebGL boots slowly)
    while (Date.now() - t0 < 900000) { await sleep(3000);
      try { if (!ok) ok = await ev(PAGE); if (ok && !pressed) { pressed = await ev(ROLL); if (pressed) res.notes.push(el() + ' s pressed ' + pressed); }
        sp = await ev('(() => { const s = window.FLYDIY_SIM, v = s && s.cgVel ? s.cgVel() : null; return v ? Math.hypot(v[0], v[2]) : 0; })()'); } catch (e) {}
      if (pressed && sp > 3) break; if (pressed && el() % 60 < 3) { const again = await ev(ROLL).catch(() => null); if (again) res.notes.push(el() + ' s pressed again ' + again); } }
    res.rollAt = el(); res.speedAtStart = +sp.toFixed(1);
    if (!(sp > 3)) throw new Error('the aeroplane never rolled (speed ' + sp + ')');
    // a mesh for the prototype: the renderer's last scene (hooked once on its render)
    await ev(`(() => { const R = window.FLYDIY_RENDERER, r0 = R.render; R.render = function (s, c) { if (!window.__mtScene && s && s.isScene && s.children.length > 5) window.__mtScene = s; return r0.apply(this, arguments); }; return true; })()`);
    for (let i = 0; i < 20; i++) { await sleep(500); if (await ev('!!window.__mtScene').catch(() => false)) break; }
    const arm = await ev(`(() => { let m = null; (function f(o) { if (m || !o) return; if (o.isMesh) { m = o; return; } for (const c of o.children || []) f(c); })(window.__mtScene); return m ? window.__mtArm(m) : false; })()`);
    res.armed = arm; if (!arm) throw new Error('no mesh to arm the tally on');
    for (const [name, prem] of [['base', false], ['prem', true], ['base_b', false], ['prem_b', true]]) {
      const r = await ev('window.__mtTake(' + CAPS + ', ' + prem + ')'); res[name] = r;
      console.log('mirtris ' + name + ': caps ' + r.caps + ' tris ' + r.tris + ' draws ' + r.draws + ' calls ' + r.calls + ' speed ' + r.speed + ' ' + JSON.stringify(r.per)); }
    const s = await cmd('Page.captureScreenshot', { format: 'jpeg', quality: 70 }); fs.writeFileSync(path.join(OUT, 'mirtris_view.jpg'), Buffer.from(s.result.data, 'base64'));
    ws.close();
  } catch (e) { res.notes.push('failed: ' + e.message); console.error('mirtris: ' + e.message); }
  try { ch.kill(); } catch (e) {}
  fs.writeFileSync(path.join(OUT, 'mirtris.json'), JSON.stringify(res, null, 1)); srv.close(); console.log('mirtris: wrote ' + path.join(OUT, 'mirtris.json')); process.exit(0);
})().catch(e => { console.error('mirtris: ' + e.message); srv.close(); process.exit(1); });
