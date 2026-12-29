#!/usr/bin/env node
// ws828_lane.js - WS-828 (a player's note on the live release, 29 Dec: "Flickering of the water lane"; iPhone 16e, laptop preset,
// render scale 0.5, no antialiasing, the Lab's test field, Cub, chase camera, ~8 s into the climb). A LOOK, not a gate.
// Headless Chrome over CDP (biplane_shot.js's rig) on a static server of this checkout; per arm the phone's test flight
// (?profile=phone&testflight=1: the pilot's circuit from the line-up) at a 560x931 canvas, and while it climbs:
//   - THE SPECKS: on a frame of its own the scene is drawn with ONLY the lane's sheet (field:water) by the page's own camera and
//     renderer, read back, and the dark band's pixels showing INSIDE the water counted (a pixel under 0.8 of the sheet's median
//     brightness with both neighbours 2 px left and right over 0.9 of it: a speck, not the edge band's own strip);
//   - a few screenshots of the page as the player sees it.
// Arms (each its own page load): phone_old (?labband=0, the sheet before WS-828's fix), phone_fix, desk_old / desk_fix (gfx=gamer,
// pscale=1). Usage: node tools/ws828_lane.js [--out dir] [--arms phone_old,phone_fix,desk_old,desk_fix] [--secs 14]
'use strict';
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path'), http = require('http');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const OUT = opt('out', 'ws828_out'), SECS = +opt('secs', 14), W = 560, H = 931;
const PH = 'profile=phone&testflight=1&gfx=laptop&pscale=0.5', DK = 'profile=phone&testflight=1&gfx=gamer&pscale=1';
const ARMS = { phone_old: PH + '&labband=0', phone_fix: PH, desk_old: DK + '&labband=0', desk_fix: DK };
const LIST = opt('arms', 'phone_old,phone_fix,desk_old,desk_fix').split(',').filter(a => ARMS[a]);
const ROOT = path.resolve(__dirname, '..', '..'), PORT = 8600 + (process.pid % 300), CDP = 9600 + (process.pid % 300);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
  fs.readFile(p, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(b); }); }).listen(PORT);
const CHROME = ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(p => fs.existsSync(p));
if (!CHROME) { console.error('ws828_lane: no Chrome'); process.exit(2); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const getJSON = url => new Promise((res, rej) => { http.get(url, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => { try { res(JSON.parse(b)); } catch (e) { rej(e); } }); }).on('error', rej); });
// the page's half: the specks of one frame (the sheet alone, the page's camera), and where the aeroplane is
const PAGE = `(() => { const R = window.FLYDIY_RENDERER; if (!R || window.__ws828) return !!R; window.__ws828 = { s: null, c: null };
  const r0 = R.render; R.render = function (s, c) { if (s && s.getObjectByName && s.getObjectByName('field:water')) { window.__ws828.s = s; window.__ws828.c = c; } return r0.apply(this, arguments); };
  window.__ws828specks = () => new Promise(done => requestAnimationFrame(() => { const S = window.__ws828; if (!S.s) return done({ err: 'no scene with field:water' });
    const s = S.s, c = S.c, wm = s.getObjectByName('field:water'), keep = new Set(); for (let o = wm; o; o = o.parent) keep.add(o);
    const was = []; s.traverse(o => { if (!keep.has(o) && o.parent && keep.has(o.parent) && o.visible) { o.visible = false; was.push(o); } });
    const bg = s.background, fog = s.fog, ac = R.autoClear, rt = R.getRenderTarget(); s.background = null; s.fog = null; R.autoClear = true; R.setRenderTarget(null);
    const cc = { r: 0, g: 0, b: 0, isColor: true, copy(k) { this.r = k.r; this.g = k.g; this.b = k.b; return this; } }; R.getClearColor(cc); const ca = R.getClearAlpha();
    R.setClearColor(0x000000, 1); let px = null, w = 0, h = 0;
    try { r0.call(R, s, c); const gl = R.getContext(); w = gl.drawingBufferWidth; h = gl.drawingBufferHeight; px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); }
    finally { for (const o of was) o.visible = true; s.background = bg; s.fog = fog; R.autoClear = ac; R.setRenderTarget(rt); R.setClearColor(cc, ca); }
    const L = new Float32Array(w * h), lv = []; for (let i = 0; i < w * h; i++) { const l = 0.3 * px[4 * i] + 0.59 * px[4 * i + 1] + 0.11 * px[4 * i + 2]; L[i] = l; if (l > 8) lv.push(l); }
    if (lv.length < 50) return done({ w, h, lane: lv.length, specks: 0 });
    lv.sort((a, b) => a - b); const med = lv[lv.length >> 1]; let sp = 0;
    for (let y = 0; y < h; y++) for (let x = 2; x < w - 2; x++) { const i = y * w + x; if (L[i] > 8 && L[i] < 0.8 * med && L[i - 2] > 0.9 * med && L[i + 2] > 0.9 * med) sp++; }
    const p = window.FLYDIY_SIM && window.FLYDIY_SIM.cgPos ? window.FLYDIY_SIM.cgPos() : null;
    done({ w, h, lane: lv.length, med: Math.round(med), specks: sp, y: p ? +p[1].toFixed(1) : null }); }));
  return true; })()`;
(async () => {
  fs.mkdirSync(OUT, { recursive: true }); const res = { when: new Date().toISOString(), size: [W, H], arms: {} };
  for (const arm of LIST) {
    const udd = path.join(require('os').tmpdir(), 'ws828_' + CDP + '_' + arm + '_' + Date.now());
    const ch = spawn(CHROME, ['--headless=new', '--remote-debugging-port=' + CDP, '--window-size=' + W + ',' + H, '--hide-scrollbars', '--no-first-run', '--no-sandbox',
      '--user-data-dir=' + udd, '--disable-gpu-sandbox', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', 'about:blank'], { stdio: 'ignore' });
    const A = res.arms[arm] = { q: ARMS[arm], samples: [], shots: [], notes: [] };
    try {
      let tgt = null; for (let i = 0; i < 50 && !tgt; i++) { await sleep(400); try { tgt = (await getJSON('http://127.0.0.1:' + CDP + '/json')).find(t => t.type === 'page'); } catch (e) {} }
      if (!tgt) throw new Error('no page');
      const ws = new WebSocket(tgt.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
      let id = 0; const waits = new Map(); ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && waits.has(m.id)) { waits.get(m.id)(m); waits.delete(m.id); }
        if (m.method === 'Runtime.exceptionThrown' && A.notes.length < 12) A.notes.push('exception: ' + String((m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description) || m.params.exceptionDetails.text).split('\n')[0].slice(0, 200)); };
      const cmd = (method, params) => new Promise(r => { const i = ++id; waits.set(i, r); ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
      const ev = async x => { const r = await cmd('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (!r.result || r.result.exceptionDetails) throw new Error('page: ' + JSON.stringify((r.result && r.result.exceptionDetails && r.result.exceptionDetails.text) || r.error).slice(0, 200)); return r.result.result.value; };
      await cmd('Page.enable'); await cmd('Runtime.enable');
      await cmd('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
      await cmd('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/flyDiy/dev.html?' + ARMS[arm] });
      const t0 = Date.now(); let hooked = false, y = null, up = null;
      // the flight: hooked once the renderer is up; the climb once the aeroplane is 10 m up (or 100 s after the load: the player's note was at t 86 s)
      while (Date.now() - t0 < 240000) { await sleep(1000); try { if (!hooked) hooked = await ev(PAGE); y = await ev('(() => { const s = window.FLYDIY_SIM; const p = s && s.cgPos ? s.cgPos() : null; return p ? p[1] : null; })()'); } catch (e) {}
        if (hooked && ((y != null && y > 10) || Date.now() - t0 > 100000)) { up = (Date.now() - t0) / 1000; break; } }
      A.climbAt = up; A.yAtStart = y; if (!hooked) throw new Error('the renderer never came up');
      const tS = Date.now(); let k = 0;
      while (Date.now() - tS < SECS * 1000) { try { A.samples.push(Object.assign({ t: +((Date.now() - tS) / 1000).toFixed(1) }, await ev('window.__ws828specks()'))); } catch (e) { A.notes.push(String(e.message).slice(0, 160)); }
        if (k++ % 8 === 0 && A.shots.length < 4) { const s = await cmd('Page.captureScreenshot', { format: 'png' }); const f = arm + '_' + A.shots.length + '.png'; fs.writeFileSync(path.join(OUT, f), Buffer.from(s.result.data, 'base64')); A.shots.push(f); }
        await sleep(250); }
      const sp = A.samples.filter(s => typeof s.specks === 'number').map(s => s.specks).sort((a, b) => a - b);
      A.summary = { n: sp.length, median: sp.length ? sp[sp.length >> 1] : null, max: sp.length ? sp[sp.length - 1] : null, framesWithSpecks: sp.filter(v => v > 0).length };
      ws.close();
    } catch (e) { A.notes.push('arm failed: ' + e.message); }
    try { ch.kill(); } catch (e) {} await sleep(1500);
    console.log('ws828_lane ' + arm + ' ' + JSON.stringify(A.summary || null) + ' climbAt ' + A.climbAt + ' notes ' + A.notes.length);
  }
  fs.writeFileSync(path.join(OUT, 'ws828.json'), JSON.stringify(res, null, 1)); srv.close();
  console.log('ws828_lane: wrote ' + path.join(OUT, 'ws828.json')); process.exit(0);
})().catch(e => { console.error('ws828_lane: ' + e.message); srv.close(); process.exit(1); });
