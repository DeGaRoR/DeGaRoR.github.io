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
  window.__ws828specks = (V, shot) => new Promise(done => requestAnimationFrame(() => { const S = window.__ws828; if (!S.s) return done({ err: 'no scene with field:water' });
    const s = S.s, wm = s.getObjectByName('field:water'), keep = new Set(); for (let o = wm; o; o = o.parent) keep.add(o);
    // (ws828-4, REDS 29 Dec: the flight never framed the lane in the cloud) A VIEW OF THE LANE: the page's camera cloned and stood V.d m from the
    // lane's centre at V.az, V.h m over it, looking at the centre - the grazing views where two coplanar quads fight; no view = the page's own
    let c = S.c; if (V) { if (!wm.geometry.boundingBox) wm.geometry.computeBoundingBox(); const b = wm.geometry.boundingBox.clone().applyMatrix4(wm.matrixWorld);
      const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, cy = b.max.y; c = S.c.clone();
      c.position.set(cx + V.d * Math.cos(V.az), cy + V.h, cz + V.d * Math.sin(V.az)); c.up.set(0, 1, 0); c.lookAt(cx, cy, cz); c.updateMatrixWorld(true); }   // (the lens as cloned: no updateProjectionMatrix - the page may build its own, the reversed buffer)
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
    const p = window.FLYDIY_SIM && window.FLYDIY_SIM.cgPos ? window.FLYDIY_SIM.cgPos() : null; let png = null;
    if (shot) try { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'), im = g.createImageData(w, h);
      for (let yy = 0; yy < h; yy++) im.data.set(px.subarray((h - 1 - yy) * w * 4, (h - yy) * w * 4), yy * w * 4); g.putImageData(im, 0, 0); png = cv.toDataURL('image/png'); } catch (e) {}
    done({ w, h, lane: lv.length, med: Math.round(med), specks: sp, y: p ? +p[1].toFixed(1) : null, png }); }));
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
      A.summary = { n: sp.length, median: sp.length ? sp[sp.length >> 1] : null, max: sp.length ? sp[sp.length - 1] : null, framesWithSpecks: sp.filter(v => v > 0).length };
      ws.close();
    } catch (e) { A.notes.push('arm failed: ' + e.message); }
    try { ch.kill(); } catch (e) {} await sleep(1500);
    console.log('ws828_lane ' + arm + ' ' + JSON.stringify(A.summary || null) + ' fieldAt ' + A.fieldAt + ' notes ' + A.notes.length + (A.notes.length ? ' ' + JSON.stringify(A.notes.slice(0, 3)) : ''));
    for (const k in (A.views || {})) console.log('  ' + arm + ' ' + k + ' lane px ' + A.views[k].lane + ' specks ' + JSON.stringify(A.views[k].specks));
  }
  fs.writeFileSync(path.join(OUT, 'ws828.json'), JSON.stringify(res, null, 1)); srv.close();
  console.log('ws828_lane: wrote ' + path.join(OUT, 'ws828.json')); process.exit(0);
})().catch(e => { console.error('ws828_lane: ' + e.message); srv.close(); process.exit(1); });
