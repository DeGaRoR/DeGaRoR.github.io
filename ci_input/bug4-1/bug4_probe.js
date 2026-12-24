// WS-016 / 017 / 032 / 077 probe (* Garage, 24 Dec, for A0's tracker pass): the 30 Nov bug batch's four garage bugs, looked at in
// the real garage (a headless Chrome on SwiftShader, a cloud worker - NOT the box).
//   node bug4_probe.js <repo root> <out.json>
// For each card (list:12 DC-3-alike, side4 seating + retractable gear; list:126 Baron, retractable gear):
//   WS-016: the passenger seats as the build says them (S.seating, cabin seatsKg, crew layer seatsAt, the fiche's Seats line)
//   WS-017: every editor control whose label names rows or seats: its min, max, value, step, and whether it is disabled
//   WS-032 / 077: THE PICK SWEEP - every named part on the stand ('ed...' layer objects, the cage's sections), sampled at up to
//     12 of its own vertices from 4 views (the garage's own, below, left side, front); a sample counts when the garage's own
//     picker (FLIGHT_PROBE.pickAt, the click's door) answers that part's name. A part with samples on screen and NO own answer
//     from any view is listed with what answered in its place (the part in front, the cage, nothing).
'use strict';
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path'), net = require('net');
const ROOT = process.argv[2], OUT = process.argv[3];
if (!ROOT || !OUT) { console.log('usage: node bug4_probe.js <repo root> <out.json>'); process.exit(2); }
const CHROME = [process.env.CHROME, 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', '/usr/bin/google-chrome',
  '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(p => p && fs.existsSync(p));
if (!CHROME) { console.log('PROBE: no Chrome'); process.exit(2); }
const CARDS = [12, 126];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const T0 = Date.now(), log = (...a) => console.log('[' + ((Date.now() - T0) / 1000).toFixed(1) + ' s]', ...a);
const freePort = () => new Promise((res, rej) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); s.on('error', rej); });

// runs in the page: the four looks at the card on the stand
const LOOK = `(async () => {
  const P = window.FLIGHT_PROBE, G = window.GARAGE_SPEC, S = G.get();
  const out = { name: S.name || '', seating: S.seating || null };
  // WS-016: the seats, four ways
  const cb = S.cabin || {};
  out.seats = { seating: S.seating || null, seatsKg: Array.isArray(cb.seatsKg) ? cb.seatsKg.length : null,
    crewSeatsAt: window.CAGE_CREW && window.CAGE_CREW.seatsAt ? window.CAGE_CREW.seatsAt.length : null,
    pax: S.pax != null ? S.pax : (cb.pax != null ? cb.pax : null) };
  const sections = (S.cage && S.cage.sections) || S.sections || [];
  out.seats.sections = sections.map(x => ({ kind: x.kind || x.type || x.role || '', name: x.name || x.id || '', rows: x.rows != null ? x.rows : (x.seatRows != null ? x.seatRows : null),
    abreast: x.paxAbreast != null ? x.paxAbreast : (x.abreast != null ? x.abreast : null), len: x.len != null ? x.len : (x.length != null ? x.length : null) }));
  const txt = document.body.innerText || '';
  const sm = txt.match(/Seats\\s*\\n?\\s*([^\\n]{1,40})/); out.seats.ficheLine = sm ? sm[1] : null;
  // WS-017: the rows / seats controls as the editor shows them
  out.controls = [...document.querySelectorAll('input, select')].filter(el => {
    const lab = (el.closest('label, .row, .edRow, [data-k]') || el.parentElement || {}).innerText || '';
    return /row|seat|passeng|cabin|bay/i.test((el.id || '') + ' ' + (el.name || '') + ' ' + lab);
  }).slice(0, 40).map(el => ({ id: el.id || '', name: el.name || '', type: el.type || el.tagName, min: el.min || '', max: el.max || '', step: el.step || '',
    value: el.value, disabled: !!el.disabled, shown: !!(el.offsetWidth || el.offsetHeight),
    label: (((el.closest('label, .row, .edRow, [data-k]') || el.parentElement || {}).innerText) || '').replace(/\\s+/g, ' ').slice(0, 80) }));
  // WS-032 / 077: the pick sweep
  const cam = P.camera, canvas = document.querySelector('canvas'), r = canvas.getBoundingClientRect();
  // the editor's stand (app.js edSit > edSitP, the picker's root) is not exposed: find it in the garage's scene as the group that
  // holds the 'cageLayer:' groups
  const g = P.garage(); let root = null;
  let sc = g.scene || null; if (!sc && g.room) { sc = g.room; while (sc.parent) sc = sc.parent; }
  let lay = null; if (sc) sc.traverse(o => { if (!lay && /^cageLayer:/.test(o.name || '')) lay = o; });
  if (lay) { root = lay; while (root.parent && root.parent !== sc) root = root.parent; }   // edSit, the stand's mount
  if (!root) { out.err = 'no stand (no cageLayer: group in the garage scene)'; return out; }
  const parts = new Map();
  root.updateMatrixWorld(true);
  root.traverse(o => {
    if (!o.isMesh && !o.isLine && !o.isLineSegments) return;
    if (!o.visible || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
    let name = '', layer = '', hidden = false;
    for (let q = o; q && q !== root.parent; q = q.parent) {
      if (!q.visible) hidden = true;
      const n = q.name || '';
      if (n.indexOf('cageLayer:') === 0) layer = n.slice(10); else if (!name && /^ed/.test(n)) name = n;
    }
    if (hidden || !name) return;
    const e = parts.get(name) || { name, layer, objs: [] }; e.objs.push(o); parts.set(name, e);
  });
  const V = new cam.position.constructor();
  const saved = { p: cam.position.clone(), q: cam.quaternion.clone(), up: cam.up.clone() };
  const box = new (Object.getPrototypeOf(root.position).constructor)(); // a Vector3, for the centre
  const c = new V.constructor(); let n = 0;
  root.traverse(o => { if (o.isMesh && o.visible) { o.geometry.computeBoundingSphere && o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere) { const s = o.geometry.boundingSphere.center.clone().applyMatrix4(o.matrixWorld); c.add(s); n++; } } });
  if (n) c.multiplyScalar(1 / n);
  const dist = saved.p.distanceTo(c) || 12;
  const views = { garage: null, below: [0, -1, 0.0001], left: [0, 0, 1], front: [1, 0, 0] };
  const res = {}; for (const k of parts.keys()) res[k] = { layer: parts.get(k).layer, onScreen: 0, own: 0, byView: {}, instead: {} };
  for (const [vk, dir] of Object.entries(views)) {
    if (dir) { cam.position.set(c.x + dir[0] * dist, c.y + dir[1] * dist, c.z + dir[2] * dist); cam.up.set(0, dir[1] ? 0 : 1, dir[1] ? 1 : 0); cam.lookAt(c); }
    else { cam.position.copy(saved.p); cam.quaternion.copy(saved.q); cam.up.copy(saved.up); }
    cam.updateMatrixWorld(true); if (cam.updateProjectionMatrix) cam.updateProjectionMatrix();
    for (const [k, e] of parts) {
      const R = res[k]; let own = 0, on = 0;
      for (const o of e.objs) {
        const pos = o.geometry.attributes.position, step = Math.max(1, Math.floor(pos.count / 12));
        for (let i = 0; i < pos.count && on < 24; i += step) {
          V.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).project(cam);
          if (V.z > 1 || Math.abs(V.x) > 0.98 || Math.abs(V.y) > 0.98) continue;
          on++;
          const h = P.pickAt(r.left + (V.x + 1) / 2 * r.width, r.top + (1 - V.y) / 2 * r.height);
          const who = h ? (h.name || h.section || h.layer || '?') : '(nothing)';
          if (who === k) own++; else R.instead[who] = (R.instead[who] || 0) + 1;
        }
      }
      R.onScreen += on; R.own += own; R.byView[vk] = on + ':' + own;
    }
  }
  cam.position.copy(saved.p); cam.quaternion.copy(saved.q); cam.up.copy(saved.up); cam.updateMatrixWorld(true);
  out.parts = parts.size;
  out.neverPicked = Object.entries(res).filter(([k, R]) => R.onScreen > 0 && R.own === 0)
    .map(([k, R]) => ({ name: k, layer: R.layer, samples: R.onScreen, byView: R.byView,
      instead: Object.entries(R.instead).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([w, m]) => w + ' x' + m).join(', ') }));
  out.offScreen = Object.entries(res).filter(([k, R]) => R.onScreen === 0).map(([k]) => k);
  out.pickedOk = Object.entries(res).filter(([k, R]) => R.own > 0).length;
  return out;
})()`;

(async () => {
  const sp = await freePort(), cp = await freePort();
  const serve = spawn(process.execPath, [path.join(ROOT, 'flyDiy', 'tools', '_serve.js'), String(sp), ROOT], { stdio: 'ignore' });
  const udd = fs.mkdtempSync(path.join(os.tmpdir(), 'bug4_'));
  const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--enable-unsafe-swiftshader', '--remote-debugging-port=' + cp, '--user-data-dir=' + udd,
    '--no-first-run', '--no-default-browser-check', '--window-size=1280,800', '--no-sandbox', 'about:blank'], { stdio: 'ignore' });
  const done = code => { try { chrome.kill(); } catch (e) {} try { serve.kill(); } catch (e) {} setTimeout(() => process.exit(code), 800); };
  const result = { at: new Date().toISOString(), cards: {} };
  try {
    let ok = false;
    for (let i = 0; i < 60 && !ok; i++) { try { await (await fetch('http://127.0.0.1:' + cp + '/json/version')).json(); ok = true; } catch (e) { await sleep(500); } }
    if (!ok) throw new Error('no devtools port');
    const tab = await (await fetch('http://127.0.0.1:' + cp + '/json/new?about:blank', { method: 'PUT' })).json();
    const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
    let id = 0; const waits = new Map(); const exc = [];
    const cmd = (method, params) => new Promise(r => { const i = ++id; waits.set(i, r); ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
    ws.onmessage = e => { const m = JSON.parse(e.data);
      if (m.id && waits.has(m.id)) { waits.get(m.id)(m); waits.delete(m.id); }
      if (m.method === 'Runtime.exceptionThrown') exc.push(((m.params.exceptionDetails.exception || {}).description || m.params.exceptionDetails.text || '').split('\n')[0]);
      if (m.method === 'Page.javascriptDialogOpening') cmd('Page.handleJavaScriptDialog', { accept: true }); };
    const ev = async x => { const r = await cmd('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true });
      if (r.result && r.result.exceptionDetails) return { evalError: (r.result.exceptionDetails.exception || {}).description || r.result.exceptionDetails.text };
      return r.result && r.result.result ? r.result.result.value : undefined; };
    for (const d of ['Page.enable', 'Runtime.enable']) await cmd(d);
    await cmd('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
    const url = 'http://localhost:' + sp + '/flyDiy/index.html?day=2026-06-21T17:00&intro=0&audio=0&handbook=0';
    await cmd('Page.navigate', { url }); log('open', url);
    let up = false;
    for (let i = 0; i < 600 && !up; i++) {
      up = await ev('(() => { const L = document.getElementById("boot"); return !!(window.GARAGE_SPEC && window.FLIGHT_PROBE && window.FLIGHT_PROBE.pickAt && L && (L.hidden || L.classList.contains("gone"))); })()');
      if (!up) await sleep(1000);
    }
    log('garage up', up); result.garageUp = up;
    if (!up) throw new Error('the garage never came up');
    for (const n of CARDS) {
      const loaded = await ev(`(async () => { const s = await window.GARAGE_SPEC.listSpec(${n}); if (!s) return 'no spec'; window.GARAGE_SPEC.set(s); return s.name || true; })()`);
      log('list:' + n, 'loaded', JSON.stringify(loaded));
      await sleep(8000);   // the stand's layers draw over a few frames (crew, gear, fittings)
      const look = await ev(LOOK);
      result.cards['list:' + n] = { loaded, look };
      log('list:' + n, look && look.err ? look.err : ('parts ' + (look && look.parts) + ', never picked ' + (look && look.neverPicked ? look.neverPicked.length : '?')));
    }
    result.exceptions = exc.slice(0, 20);
    fs.writeFileSync(OUT, JSON.stringify(result, null, 1));
    log('wrote', OUT, 'exceptions', exc.length);
    done(0);
  } catch (e) { result.fail = e.message; try { fs.writeFileSync(OUT, JSON.stringify(result, null, 1)); } catch (x) {} log('FAIL', e.message); done(1); }
})();
