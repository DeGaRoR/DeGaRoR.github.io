// shelf_shot.js — the bench's SHELF view of the grass assets, AS AUTHORED.
// tree_shot.js shoots the FOREST view, which is where the biome tint lands (contrast 0.35,
// sat 0.15) — the flattened look. The shelf shows the texel as shipped, which is the
// reference the user is asking to go back to.
//
//   node shelf_shot.js --url <bench url> --files a.glb,b.glb --out <dir>
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const http = require('http');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const URL = opt('url', 'http://localhost:8493/flyDiy/tools/_trees.html');
const KINDSEL = opt('kind', 'cover');
const FILES = opt('files', 'realtime_grass.glb,dry_grass.glb,grass_patches.glb,simple_grass_chunks.glb').split(',');
const OUT = opt('out', 'screenshots/grass_shelf');
const PORT = 9800 + (process.pid % 90);
const CHROME = ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe', '/usr/bin/google-chrome'].find(p => fs.existsSync(p));
if (!CHROME) { console.error('shelf_shot: no Chrome'); process.exit(2); }
const udd = path.join(require('os').tmpdir(), 'cdp_shelf_' + PORT + '_' + Date.now());
const ch = spawn(CHROME, ['--headless=new', '--remote-debugging-port=' + PORT, '--window-size=1920,1080', '--hide-scrollbars',
  '--no-first-run', '--user-data-dir=' + udd, '--disable-gpu-sandbox', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const getJSON = u => new Promise((res, rej) => { http.get(u, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => res(JSON.parse(b))); }).on('error', rej); });
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  let tgt = null;
  for (let i = 0; i < 40 && !tgt; i++) { await sleep(400); try { tgt = (await getJSON('http://127.0.0.1:' + PORT + '/json')).find(t => t.type === 'page'); } catch (e) {} }
  if (!tgt) throw new Error('no page');
  const ws = new WebSocket(tgt.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  let id = 0; const waits = new Map();
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && waits.has(m.id)) { waits.get(m.id)(m); waits.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') console.error('page exception: ' + String((m.params.exceptionDetails.exception || {}).description || m.params.exceptionDetails.text).split('\n')[0]); };
  const cmd = (method, params) => new Promise(r => { const i = ++id; waits.set(i, r); ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
  const ev = async expr => { const r = await cmd('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (!r.result || r.result.exceptionDetails) throw new Error('page: ' + JSON.stringify(r.result && r.result.exceptionDetails && ((r.result.exceptionDetails.exception || {}).description || r.result.exceptionDetails.text)));
    return r.result.result.value; };
  await cmd('Page.enable'); await cmd('Runtime.enable');
  await cmd('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  await cmd('Page.navigate', { url: URL });
  for (let i = 0; i < 60; i++) { await sleep(1000); try { if (await ev("typeof SPECIES !== 'undefined' && SPECIES.length > 0")) break; } catch (e) {} }
  console.log('bench up: ' + await ev('INDEX.assets.length') + ' assets');
  for (const f of FILES) {
    const r0 = await ev(`(async () => {
      const KINDSEL = ${JSON.stringify(KINDSEL)};
      const a = INDEX.assets.find(x => x.name === ${JSON.stringify(f)} || x.file === ${JSON.stringify(f)});
      if (!a) return 'no such asset';
      setMode('shelf');
      $('kind').value = KINDSEL; $('kind').onchange({ target: $('kind') });
      await new Promise(r => setTimeout(r, 300));
      await load(a, true);
      for (let i = 0; i < 900; i++) { if ($('msg').textContent === '') break; await new Promise(r => setTimeout(r, 100)); }
      if (typeof texturesReady === 'function') await texturesReady();
      render();
      const mats = []; stage.traverse(o => { const m = o.material; if (m && m.userData && m.userData.uFlat) mats.push([+m.userData.uFlat.value.toFixed(2), +m.userData.uSat.value.toFixed(2), +m.userData.uLight.value.toFixed(2)]); });
      return JSON.stringify({ asset: a.name, uFlat_uSat_uLight: mats.slice(0, 3) });
    })()`);
    console.log('  ' + f.padEnd(26) + r0);
    if (String(r0).indexOf('no such asset') >= 0) continue;
    await sleep(3500);
    await ev('render(), 1');
    const shot = await cmd('Page.captureScreenshot', { format: 'png' });
    const o = path.join(OUT, f.replace(/\.glb$/, '') + '_shelf.png');
    fs.writeFileSync(o, Buffer.from(shot.result.data, 'base64'));
    console.log('    wrote ' + o);
  }
  ws.close(); ch.kill();
  try { fs.rmSync(udd, { recursive: true, force: true }); } catch (e) {}
})().catch(e => { console.error('shelf_shot: ' + e.message); ch.kill(); process.exit(1); });
