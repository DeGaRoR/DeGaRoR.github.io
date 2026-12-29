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
// pscale=1). Usage: node tools/ws828_lane.js [--out dir] [--arms phone_old,phone_fix,desk_old,desk_fix] [--reps 4]
// (ws828-4, REDS 29 Dec: the flight never framed the lane in the cloud - the specks are now counted from FIXED VIEWS of the lane, the page's
// camera cloned and stood over it: 15 views, grazing far to near, each sampled --reps times; a picture of each view's sheet-alone frame)
'use strict';
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path'), http = require('http');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const OUT = opt('out', 'ws828_out'), REPS = +opt('reps', 4), W = 560, H = 931;
// (ws828-4) the views of the lane (its own camera, the page's lens): d m from the centre, h m over the sheet, az radians - grazing far to near
const VIEWS = [];
for (const az of [0.3, 1.9, 3.6]) for (const [d, h] of [[600, 3], [300, 2], [150, 1.5], [80, 6], [40, 25]]) VIEWS.push({ d, h, az });
// (the key of a view; the page's own camera is not a view here: in the cloud it taxis far from the lane)
const PH = 'profile=phone&testflight=1&gfx=laptop&pscale=0.5', DK = 'profile=phone&testflight=1&gfx=gamer&pscale=1';
const ARMS = { phone_old: PH + '&labband=0', phone_fix: PH, desk_old: DK + '&labband=0', desk_fix: DK };
for (const k in ARMS) ARMS[k] += '&keepframe=1';   // (ws828-5: the canvas keeps the frame we read)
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
// (ws828-5, REDS 29 Dec: ws828-3l and -4l read 0 lane pixels in EVERY sample - the sheet drawn by hand onto the canvas and read back with
// gl.readPixels never reached what was read) THE SHEET ALONE THROUGH THE PAGE'S OWN FRAME: the hook swaps, for ONE frame of the page, the
// scene pass's camera for a view's (the page's camera cloned and stood over the lane; no view = the page's own) and hides everything but the
// lane's chain; the page draws and presents that frame itself (its AA, its depth: reversed or logarithmic), and the canvas - kept by
// ?keepframe=1 (preserveDrawingBuffer) - is read after it through a 2D canvas. A view that shows under 50 lane pixels gives no verdict.
const PAGE = `(() => { const R = window.FLYDIY_RENDERER; if (!R || window.__ws828) return !!R; const S = window.__ws828 = { s: null, c: null, want: null, got: 0 };
  const r0 = R.render; R.render = function (s, c) { const isF = s && s.getObjectByName && s.getObjectByName('field:water'); if (isF) { S.s = s; S.c = c; }
    if (!isF || !S.want || S.want.done) return r0.apply(this, arguments);
    const W8 = S.want, wm = s.getObjectByName('field:water'), keep = new Set(); for (let o = wm; o; o = o.parent) keep.add(o);
    let cam = c; if (W8.V) { if (!wm.geometry.boundingBox) wm.geometry.computeBoundingBox(); const b = wm.geometry.boundingBox.clone().applyMatrix4(wm.matrixWorld);
      const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, cy = b.max.y, V = W8.V; cam = c.clone();
      cam.position.set(cx + V.d * Math.cos(V.az), cy + V.h, cz + V.d * Math.sin(V.az)); cam.up.set(0, 1, 0); cam.lookAt(cx, cy, cz); cam.updateMatrixWorld(true); }
    const was = []; s.traverse(o => { if (!keep.has(o) && o.parent && keep.has(o.parent) && o.visible) { o.visible = false; was.push(o); } });
    const bg = s.background, fog = s.fog; s.background = null; s.fog = null;
    const cc = { r: 0, g: 0, b: 0, isColor: true, copy(k) { this.r = k.r; this.g = k.g; this.b = k.b; return this; } }; R.getClearColor(cc); const ca = R.getClearAlpha(); R.setClearColor(0x000000, 1);
    try { return r0.call(this, s, cam); } finally { for (const o of was) o.visible = true; s.background = bg; s.fog = fog; R.setClearColor(cc, ca); W8.done = true; S.got++; } };
  const raf = () => new Promise(r => requestAnimationFrame(() => r()));
  window.__ws828specks = async (V, shot) => { if (!S.s) return { err: 'no scene with field:water' };
    S.want = { V, done: false }; for (let k = 0; k < 60 && !S.want.done; k++) await raf();   // the page's next frame of the field, drawn our way
    if (!S.want.done) { S.want = null; return { err: 'no field frame in 60 refreshes' }; }
    await raf();   // (presented: the canvas holds it, preserveDrawingBuffer)
    const cv = R.domElement, w = cv.width, h = cv.height, c2 = document.createElement('canvas'); c2.width = w; c2.height = h;
    const g = c2.getContext('2d', { willReadFrequently: true }); g.drawImage(cv, 0, 0); const px = g.getImageData(0, 0, w, h).data; S.want = null;
    const L = new Float32Array(w * h), lv = []; for (let i = 0; i < w * h; i++) { const l = 0.3 * px[4 * i] + 0.59 * px[4 * i + 1] + 0.11 * px[4 * i + 2]; L[i] = l; if (l > 8) lv.push(l); }
    const png = shot ? c2.toDataURL('image/png') : null;
    if (lv.length < 50) return { w, h, lane: lv.length, specks: null, png, why: 'under 50 lane pixels: no verdict from this view' };
    lv.sort((a, b) => a - b); const med = lv[lv.length >> 1]; let sp = 0;
    for (let y = 0; y < h; y++) for (let x = 2; x < w - 2; x++) { const i = y * w + x; if (L[i] > 8 && L[i] < 0.8 * med && L[i - 2] > 0.9 * med && L[i + 2] > 0.9 * med) sp++; }
    return { w, h, lane: lv.length, med: Math.round(med), specks: sp, png }; };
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
      // (ws828-4) the field up: hooked once the renderer is up, then until a frame with the lane's sheet was drawn (the flight is not waited for:
      // in the cloud's SwiftShader the Cub still taxied at 100 s, the lane a line on the horizon - ws828-3l)
      while (Date.now() - t0 < 180000) { await sleep(1000); try { if (!hooked) hooked = await ev(PAGE); y = hooked ? await ev('!!(window.__ws828 && window.__ws828.s)') : false; } catch (e) {}
        if (hooked && y) { up = (Date.now() - t0) / 1000; break; } }
      A.fieldAt = up; if (!hooked) throw new Error('the renderer never came up'); if (!up) throw new Error('no frame drew field:water in 180 s');
      await sleep(3000);   // (a few frames more: the textures in)
      // THE VIEWS: grazing and far (the player's chase eye in the climb sees the lane long and low), three headings; each view sampled REPS times
      for (const V of VIEWS) { const key = 'd' + V.d + 'h' + V.h + 'a' + V.az; const L = []; let shot = null;
        for (let r = 0; r < REPS; r++) { try { const o = await ev('window.__ws828specks(' + JSON.stringify(V) + ', ' + (r === 0) + ')'); if (o.png) { shot = o.png; delete o.png; } L.push(o.specks); if (r === 0) A.samples.push(Object.assign({ view: key }, o)); } catch (e) { A.notes.push(String(e.message).slice(0, 160)); } await sleep(150); }
        A.views = A.views || {}; A.views[key] = { specks: L, lane: (A.samples[A.samples.length - 1] || {}).lane };
        if (shot && A.shots.length < 9) { const f = arm + '_' + key.replace(/\./g, '_') + '.png'; fs.writeFileSync(path.join(OUT, f), Buffer.from(shot.split(',')[1], 'base64')); A.shots.push(f); } }
      { const s = await cmd('Page.captureScreenshot', { format: 'png' }); const f = arm + '_page.png'; fs.writeFileSync(path.join(OUT, f), Buffer.from(s.result.data, 'base64')); A.shots.push(f); }
      const sp = Object.values(A.views || {}).flatMap(v => v.specks).filter(v => typeof v === 'number').sort((a, b) => a - b);
      const seen = Object.values(A.views || {}).filter(v => v.lane >= 50).length;
      A.summary = { n: sp.length, median: sp.length ? sp[sp.length >> 1] : null, max: sp.length ? sp[sp.length - 1] : null, framesWithSpecks: sp.filter(v => v > 0).length, viewsWithLane: seen, views: Object.keys(A.views || {}).length };
      if (!seen) A.notes.push('NO VIEW DREW THE LANE: this arm says nothing');
      ws.close();
    } catch (e) { A.notes.push('arm failed: ' + e.message); }
    try { ch.kill(); } catch (e) {} await sleep(1500);
    console.log('ws828_lane ' + arm + ' ' + JSON.stringify(A.summary || null) + ' fieldAt ' + A.fieldAt + ' notes ' + A.notes.length + (A.notes.length ? ' ' + JSON.stringify(A.notes.slice(0, 3)) : ''));
    for (const k in (A.views || {})) console.log('  ' + arm + ' ' + k + ' lane px ' + A.views[k].lane + ' specks ' + JSON.stringify(A.views[k].specks));
  }
  fs.writeFileSync(path.join(OUT, 'ws828.json'), JSON.stringify(res, null, 1)); srv.close();
  const blind = LIST.filter(a => !(res.arms[a].summary && res.arms[a].summary.viewsWithLane > 0));
  console.log('ws828_lane: wrote ' + path.join(OUT, 'ws828.json') + (blind.length ? ' - BLIND ARMS (no view drew the lane: no verdict): ' + blind.join(',') : ''));
  process.exit(blind.length ? 3 : 0);
})().catch(e => { console.error('ws828_lane: ' + e.message); srv.close(); process.exit(1); });
