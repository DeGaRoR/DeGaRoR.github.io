#!/usr/bin/env node
// craftshadow_frames.js - CRAFT-SHADOW (G1410): N CONSECUTIVE GAME FRAMES OF THE PARKED AEROPLANE, drawn by hand in headless
// Chrome on SwiftShader (deterministic software GL - the same inputs give the same pixels), so a frame-to-frame difference
// is the page's own doing. The game is rolled out to HOME's stand (?simw=0: the solver inline, stepped by the page's
// loop), then the page's requestAnimationFrame is HELD: each step calls the loop's queued callbacks once (one game frame,
// G586's rig clock: one solver step a call) and reads the canvas in the same task. The post stack is off (the graphics
// row POST_OFF) so a pixel is the scene's.
//   node tools/craftshadow_frames.js --out <dir> [--hour golden|noon] [--frames 8] [--every 15] [--cam az,el,dist]
//        [--size 800x450] [--js '<expr run before the strip>'] [--taxi 1] [--tag before] [--query 'cabinfold=0'] [--view cockpit]
// --query q: appended to the page's URL (a dial read at the roll-out, e.g. ?cabinfold=0: a --js would come too late).
// --view cockpit: the pilot's seat (FLIGHT_PROBE.camMode('cockpit'), the head at rest; --cam is not used), else the orbit.
// Each row carries fold: window.FLYDIY_SHADOW_FOLD (the folds as built, so an A/B strip proves which side it drew).
// --every k: k game frames between two captures (k / 60 s of game time at the rig clock); the strip is frames
// <tag>_<hour>_<i>.png, and <tag>_<hour>.json the per-capture inputs (the near light's sun, the cascade aim, drawn or not).
// THE PICTURE RIG (* Garage 28 Dec 2026, A0: the drawing cuts' identity on the 3080 itself, B2 / B3 / B4):
// --gpu: the machine's own GPU (ANGLE d3d11 on Windows, gl elsewhere) in place of SwiftShader; each row names the GL renderer
//   (gl), so a strip proves where it was drawn. Same inputs, same GPU, same driver: an ON/ON control pair shows it repeats.
// --card <builds/x.json>: that card seeded as the working build (flydiy.wip) before the page's scripts (perf_bench's own path).
// --views out,pit,taxi: several strips from ONE load (a dial is read at load, so one load per arm): out = the orbit (--cam,
//   --hour), parked; pit = the pilot's seat, parked; taxi = engines on (key both), the autopilot's taxi from the stand, in the
//   sun with the shadow in view (--taxicam az,el,dist, --taxihour, default noon). Files <tag>_<view>_<i>.png, <tag>_<view>.json;
//   each taxi row's moved (m from the first) says whether it rolled.
// THE WORLD CHECK, every frame: the frame drawn small onto a 2D canvas in the same task as the read; world = { std (luminance),
//   colours (12-bit), bytes (the PNG), ok }. ok needs std >= 10, colours >= 48 and the PNG over 100 KB at 800x450 (scaled by
//   area): a white, black or one-colour frame is NOT DRAWN.
// --compare <dirA> <dirB> [--control <dirC>]: every PNG of A against B's of the same name, byte for byte. Each pair counts only
//   if BOTH halves say world ok; a pair with a half NOT DRAWN is NO VERDICT, never identical. Prints one line a pair and
//   "RIG COMPARE: IDENTICAL | DIFFERENT | NO VERDICT" (exit 0 / 1 / 2). --control: A against C first, which must be IDENTICAL
//   (the run repeats) for A/B to mean anything.
// --compare-selftest: the compare's verdicts on made-up strips (drawn + same = IDENTICAL, drawn + one byte off = DIFFERENT, a
//   half NOT DRAWN = NO VERDICT, white = white = NO VERDICT, a control that does not repeat = NO VERDICT); exit 1 on any miss.
'use strict';
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const flag = k => argv.includes('--' + k);
const OUT = opt('out', path.join(__dirname, 'perf', 'craftshadow')), HOUR = opt('hour', 'golden'), N = +opt('frames', 8), EVERY = +opt('every', 15);
const CAM = opt('cam', '2.6,0.32,13').split(',').map(Number), SIZE = opt('size', '800x450').split('x').map(Number), TAG = opt('tag', 'run');
const PAGE = opt('page', 'index.html'), PORT = +opt('port', 8731), JS = opt('js', ''), TAXI = opt('taxi', '0') === '1';
const QUERY = opt('query', ''), VIEW = opt('view', 'orbit'), PIT = VIEW === 'cockpit';
const CAMSET = PIT ? '0' : 'FLIGHT_PROBE.camSet(' + CAM.join(',') + ')';
const GPU = flag('gpu'), CARD = opt('card', ''), VIEWS = opt('views', '') ? opt('views', '').split(',') : null;
const TAXICAM = opt('taxicam', '3.4,0.55,15').split(',').map(Number), TAXIHOUR = opt('taxihour', 'noon');
const MINB = 100000 * (SIZE[0] * SIZE[1]) / (800 * 450);
if (flag('compare-selftest')) {
  const os = require('os'), cp = require('child_process'), root = fs.mkdtempSync(path.join(os.tmpdir(), 'rigcmp-'));
  const mk = (name, rows, bytes) => { const d = path.join(root, name); fs.mkdirSync(d); fs.writeFileSync(path.join(d, 's_out.json'), JSON.stringify(rows.map(ok => ({ world: { ok } }))));
    rows.forEach((ok, k) => fs.writeFileSync(path.join(d, 's_out_' + k + '.png'), bytes(k))); return d; };
  const pic = k => Buffer.from('picture ' + k + ' '.repeat(64)), off = k => { const b = pic(k); if (k === 1) b[3] ^= 1; return b; }, white = () => Buffer.from('white');
  const A = mk('A', [true, true], pic), A2 = mk('A2', [true, true], pic), B = mk('B', [true, true], off), H = mk('H', [true, false], pic);
  const W1 = mk('W1', [false, false], white), W2 = mk('W2', [false, false], white);
  const T = [['drawn + the same', [A, A2], 0], ['drawn + one byte off', [A, B], 1], ['a half NOT DRAWN', [A, H], 2], ['white = white', [W1, W2], 2],
    ['a control that does not repeat', [A, A2, '--control', B], 2], ['a control that repeats', [A, A2, '--control', A2], 0]];
  let miss = 0;
  for (const [name, args, want] of T) { const r = cp.spawnSync(process.execPath, [__filename, '--compare', ...args], { encoding: 'utf8' });
    const got = r.status, line = (r.stdout.match(/RIG COMPARE: .*/) || ['?'])[0]; console.log((got === want ? '  ok   ' : '  FAIL ') + name + ': ' + line + ' (exit ' + got + ', want ' + want + ')'); if (got !== want) miss++; }
  fs.rmSync(root, { recursive: true, force: true });
  console.log(miss ? 'RIG COMPARE SELFTEST: FAIL (' + miss + ')' : 'RIG COMPARE SELFTEST: PASS'); process.exit(miss ? 1 : 0);
}
if (flag('compare')) {   // the compare, alone: no browser
  const i = argv.indexOf('--compare'), A = argv[i + 1], B = argv[i + 2], C = opt('control', '');
  const okOf = dir => { const m = {}; for (const j of fs.readdirSync(dir).filter(x => x.endsWith('.json'))) { let rows = []; try { rows = JSON.parse(fs.readFileSync(path.join(dir, j), 'utf8')); } catch (e) {}
    const base = j.replace(/\.json$/, ''); (Array.isArray(rows) ? rows : []).forEach((r, k) => { m[base + '_' + k + '.png'] = !!(r && r.world && r.world.ok); }); } return m; };
  const cmp = (X, Y, label) => { const oX = okOf(X), oY = okOf(Y), pngs = fs.readdirSync(X).filter(x => x.endsWith('.png')).sort(); let same = 0, diff = 0, nov = 0;
    if (!pngs.length) { console.log(label + ': no PNG in ' + X); return 'NO VERDICT'; }
    for (const p of pngs) { const q = path.join(Y, p); if (!fs.existsSync(q)) { console.log('  ' + p + ': missing in ' + Y + ' - NO VERDICT'); nov++; continue; }
      if (!oX[p] || !oY[p]) { console.log('  ' + p + ': world ' + (oX[p] ? 'drawn' : 'NOT DRAWN') + ' / ' + (oY[p] ? 'drawn' : 'NOT DRAWN') + ' - NO VERDICT'); nov++; continue; }
      const a = fs.readFileSync(path.join(X, p)), b = fs.readFileSync(q), eq = a.equals(b);
      console.log('  ' + p + ': ' + (eq ? 'identical' : 'DIFFERENT') + ' (' + a.length + ' / ' + b.length + ' bytes)'); if (eq) same++; else diff++; }
    const v = diff ? 'DIFFERENT' : nov ? 'NO VERDICT' : 'IDENTICAL'; console.log(label + ': ' + v + ' (' + same + ' identical, ' + diff + ' different, ' + nov + ' no verdict)'); return v; };
  const vc = C ? cmp(A, C, 'CONTROL ' + A + ' vs ' + C) : 'IDENTICAL';
  const vb = cmp(A, B, 'PAIR ' + A + ' vs ' + B);
  const v = vc !== 'IDENTICAL' ? 'NO VERDICT' : vb;   // a control that does not repeat (or is not drawn): the pair says nothing either way
  if (vc !== 'IDENTICAL') console.log('(the control is ' + vc + ': the pair says nothing)');
  console.log('RIG COMPARE: ' + v); process.exit(v === 'IDENTICAL' ? 0 : v === 'DIFFERENT' ? 1 : 2);
}
let pw; try { pw = require('playwright'); } catch (e) { pw = require(path.join(require('child_process').execSync('npm root -g').toString().trim(), 'playwright')); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = spawn(process.execPath, [path.join(__dirname, '_serve.js'), String(PORT), path.join(__dirname, '..', '..')], { stdio: 'ignore' });
  await sleep(800);
  const exe = ['/opt/pw-browsers/chromium-1194/chrome-linux/chrome', '/usr/bin/google-chrome', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'].find(p => fs.existsSync(p));   // (B2: the box's own Chrome too)
  const GL = GPU ? [process.platform === 'win32' ? '--use-angle=d3d11' : '--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
  const browser = await pw.chromium.launch({ executablePath: exe, headless: true, args: GL.concat(['--js-flags=--max-old-space-size=8192']) });
  const page = await browser.newPage({ viewport: { width: SIZE[0], height: SIZE[1] } });
  const t0 = Date.now(), el = () => Math.round((Date.now() - t0) / 1000) + ' s';
  page.on('pageerror', e => console.log('pageerror:', e.message.slice(0, 200)));
  page.on('console', m => { if (m.type() === 'error') console.log('console.error:', m.text().slice(0, 200)); });
  if (CARD) await page.addInitScript(txt => { try { if (!sessionStorage.getItem('rig.card')) { localStorage.setItem('flydiy.wip', txt); sessionStorage.setItem('rig.card', String(txt.length)); } } catch (e) {} },
    fs.readFileSync(path.isAbsolute(CARD) ? CARD : path.join(__dirname, '..', CARD), 'utf8'));
  await page.addInitScript(() => {
    try { localStorage.setItem('flydiy.gfx', JSON.stringify({ pv: 6, preset: 'custom', shadows: 'full', bloom: 'off', look: 'off', lens: 'off', rays: 'off', ao: 'off', eye: 'off', compositing: 'linear', fps: 30, scale: 1, aa: 'off' })); } catch (e) {}
    // THE HOLD: once the roll-out's trip is done, the page's frames are queued and drawn only by window.__step
    // every callback goes through __rafQ from the first script on; a pump on the real rAF runs the queue until the hold
    const raf = window.requestAnimationFrame.bind(window);
    window.__rafQ = []; window.__ts = 0; window.__held = false; let id = 1;
    const done = () => { const T = window.FLYDIY_TRIPS, t = T && T[T.length - 1]; return !!(t && t.kind === 'rollout' && t.done && window.BOOT && window.BOOT.state === 'gone'); };
    const dead = new Set();
    window.__reqs = {}; window.__cancels = [];
    window.requestAnimationFrame = cb => { const nm = cb.name || '?'; if (!window.__reqs[nm]) window.__reqs[nm] = { n: 0, st: new Error().stack.slice(0, 600) }; window.__reqs[nm].n++; cb.__id = id; window.__rafQ.push(cb); return id++; };
    window.cancelAnimationFrame = k => { dead.add(k); if (window.__cancels.length < 50) window.__cancels.push(k + ' ' + new Error().stack.split('\n')[2]); };
    window.__runs = {}; window.__errs = [];
    const run = (q, ts) => { for (const cb of q) { if (dead.has(cb.__id)) { dead.delete(cb.__id); continue; } const nm = cb.name || '?'; window.__runs[nm] = (window.__runs[nm] || 0) + 1;
      try { cb(ts); } catch (e) { window.__errs.push(nm + ': ' + (e && e.stack || e).toString().slice(0, 400)); if (window.__errs.length > 20) window.__errs.shift(); } } };
    const pump = ts => {
      if (!window.__held && window.__wantHold && done()) { window.__held = true; window.__ts = ts; }
      if (!window.__held) { const q = window.__rafQ; window.__rafQ = []; run(q, ts); }
      raf(pump);
    };
    raf(pump);
    window.__step = n => { for (let i = 0; i < n; i++) { const q = window.__rafQ; window.__rafQ = []; window.__ts += 1000 / 60; run(q, window.__ts); } return window.__rafQ.length; };
  });
  const ev = async (x, t) => { try { return await page.evaluate(x); } catch (e) { return 'ERR ' + e.message.split('\n')[0]; } };
  await page.goto('http://127.0.0.1:' + PORT + '/flyDiy/' + PAGE + '?simw=0' + (QUERY ? '&' + QUERY.replace(/^[?&]/, '') : ''), { waitUntil: 'load', timeout: 300000 });
  // the garage's boot is done when its first frame has run the page's loop (the overlay hides earlier: a roll-out pressed
  // before that deadlocks - the trip's first light waits on frames from a loop that is not started yet)
  for (let i = 0; i < 600; i++) { await sleep(2000); if (await ev("!!(window.BOOT && BOOT.state === 'gone' && document.getElementById('bGo') && window.__reqs && window.__reqs.loop && BOOT.log.some(e => e.k === 'step' && e.id === 'firstFrame'))") === true) break; }
  await sleep(5000);
  console.log('garage', el());
  await ev("(window.__wantHold = true, document.getElementById('bGo').click(), 1)");
  for (let i = 0; i < 600; i++) { await sleep(2000); if (await ev('window.__held') === true) break; if (i % 30 === 0) console.log('  rollout', el(), await ev("(()=>{const T=window.FLYDIY_TRIPS,t=T&&T[T.length-1];return t?t.kind+':'+t.done+' '+BOOT.state:'-'})()")); }
  console.log('held', el());
  if (opt('serve') && !flag('after')) {   // keep the page: POST /eval <expr> -> its value; GET /quit
    const http = require('http');
    await new Promise(res => http.createServer(async (q, r) => { let b = ''; q.on('data', d => b += d); q.on('end', async () => {
      if (q.url === '/quit') { r.end('bye'); res(); return; }
      const v = await ev(b); r.end(typeof v === 'string' ? v : JSON.stringify(v)); }); }).listen(+opt('serve')));
    await browser.close(); srv.kill(); process.exit(0);
  }
  const strip = async (V) => {   // V: { name, pit, cam, hour, taxi, file }
  const CAMSET = V.pit ? '0' : 'FLIGHT_PROBE.camSet(' + V.cam.join(',') + ')', HOUR = V.hour, TAXI = V.taxi, PIT = V.pit, CAM = V.cam, VIEW = V.name;
  // the view: the hour, the camera, the light's ease and the probe fade cut (a still, not a transition)
  // parked, engine off (the user's case): the hand on the controls (the AP would taxi on), the key off; unless --taxi
  if (!TAXI && !V.noPark) console.log('parked', await ev(`(() => { const FP = FLIGHT_PROBE, sim = FP.sim(); FP.setManual(true); (sim.eng || []).forEach((e, i) => sim.setEngine(i, { key: 'off' })); return JSON.stringify(sim.eng.map(e => e.key + ':' + e.running)); })()`));
  // --at pin: the aeroplane put on FRAMECOST's taxi pin (open taxiway, 420 m from the stand), as the line-up skip places it
  if (opt('at') === 'pin' && !V.noPin) console.log('placed', await ev(`(() => { const FP = FLIGHT_PROBE, sim = FP.sim(), ap = FP.ap(), def = FP.def(), world = FP.world(), from = ap && ap.route && ap.route.from;
    const pose = { x: 263.5, z: 727.6, hdg: 0.716 }; sim.reset(0); if (typeof sim.stance === 'function') sim.stance(); window.placeAtLineup(sim, from, pose, world, def.refs); return JSON.stringify(sim.cgPos()); })()`));
  console.log(await ev(`(() => { const CK = DAY_CLOCK; if (${/^[0-9.]+$/.test(HOUR) ? 1 : 0}) CK.set({ localHours: ${+HOUR || 0} }); else CK.preset(${JSON.stringify(HOUR)}); if (window.LIGHT_EASE) LIGHT_EASE.on = false; FLIGHT_PROBE.camMode && FLIGHT_PROBE.camMode(${JSON.stringify(PIT ? 'cockpit' : 'orbit')}); FLIGHT_PROBE.camSet(${CAM.join(',')}); return CK.label(); })()`));
  if (TAXI && V.wake) console.log('engines', await ev(`(() => { const FP = FLIGHT_PROBE, sim = FP.sim(); (sim.eng || []).forEach((e, i) => sim.setEngine(i, { key: 'both' })); FP.setManual(false); return JSON.stringify(sim.eng.map(e => e.key + ':' + e.running)); })()`));
  if (TAXI) await ev("(document.getElementById('bGo') && document.getElementById('bGo').click(), 1)");
  if (JS && !V.noJs) console.log('js', await ev(JS));
  for (let i = 0; i < +opt('settle', 12); i++) { await ev('(' + CAMSET + ', window.__step(5))'); }
  console.log('settled', el(), await ev('DAY_CLOCK.label()'));
  const rows = [];
  for (let i = 0; i < N; i++) {
    const r = await ev(`(() => { window.__step(${EVERY} - 1); ${CAMSET};
      const SN = SHADOW_NEAR, L = SN.AIM.L; let drawn = 0; const um = L.shadow.updateMatrices; L.shadow.updateMatrices = function () { drawn++; return um.apply(this, arguments); };
      window.__step(1); L.shadow.updateMatrices = um;
      const cv = FLIGHT_PROBE.renderer().domElement, png = cv.toDataURL('image/png');
      const world = (() => { const w = 64, h = 36, k = document.createElement('canvas'); k.width = w; k.height = h; const x = k.getContext('2d', { willReadFrequently: true }); x.drawImage(cv, 0, 0, w, h);
        const d = x.getImageData(0, 0, w, h).data, seen = new Set(); let sum = 0, sq = 0;
        for (let p = 0; p < d.length; p += 4) { const l = 0.2126 * d[p] + 0.7152 * d[p + 1] + 0.0722 * d[p + 2]; sum += l; sq += l * l; seen.add((d[p] >> 4) << 8 | (d[p + 1] >> 4) << 4 | (d[p + 2] >> 4)); }
        const n = w * h, m = sum / n; return { std: Math.round(Math.sqrt(Math.max(0, sq / n - m * m)) * 10) / 10, mean: Math.round(m), colours: seen.size, bytes: Math.round(png.length * 0.75) }; })();
      let gl = null; try { const c = cv.getContext('webgl2') || cv.getContext('webgl'), e = c && c.getExtension('WEBGL_debug_renderer_info'); gl = e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : null; } catch (e) {}
      const s = [L.position.x - L.target.position.x, L.position.y - L.target.position.y, L.position.z - L.target.position.z], n = Math.hypot(...s);
      const M1 = THREE.ShaderLib.standard.uniforms.uNearM1.value.elements;
      return JSON.stringify({ png, world, gl, sun: s.map(v => v / n), tgt: [SN.C1.tgt.x, SN.C1.tgt.y, SN.C1.tgt.z], H: SN.C1.H, m1: Array.from(M1).slice(0, 4), drawn, label: DAY_CLOCK.label(), cg: FLIGHT_PROBE.sim().cgPos(), fold: window.FLYDIY_SHADOW_FOLD || null, view: ${JSON.stringify(VIEW)}, cache: SN.CACHE ? Object.assign({}, SN.CACHE.stat) : null, bc: SN.BC ? { why: SN.BC.why, need: SN.BC.need, auto: SN.S.boxCraftAuto } : null }); })()`);
    let o; try { o = JSON.parse(r); } catch (e) { console.log('frame', i, r.slice(0, 300)); continue; }
    const buf = Buffer.from(o.png.split(',')[1], 'base64');
    o.world.bytes = buf.length; o.world.ok = o.world.std >= 10 && o.world.colours >= 48 && buf.length > MINB;
    if (rows.length && rows[0].cg && o.cg) o.moved = Math.round(Math.hypot(o.cg[0] - rows[0].cg[0], o.cg[2] - rows[0].cg[2]) * 100) / 100;
    fs.writeFileSync(path.join(OUT, `${V.file}_${i}.png`), buf);
    delete o.png; rows.push(o); console.log('frame', VIEW, i, el(), (o.world.ok ? 'WORLD DRAWN' : 'NOT DRAWN'), JSON.stringify(o.world), o.gl, o.moved != null ? 'moved ' + o.moved + ' m' : '', JSON.stringify(o).slice(0, 300));
  }
  fs.writeFileSync(path.join(OUT, `${V.file}.json`), JSON.stringify(rows, null, 1));
  const nd = rows.filter(r => !r.world.ok).length; console.log('strip', VIEW, rows.length + ' frames, ' + (nd ? nd + ' NOT DRAWN' : 'every one drawn'));
  };
  if (!VIEWS) await strip({ name: VIEW, pit: PIT, cam: CAM, hour: HOUR, taxi: TAXI, file: TAG + '_' + HOUR });
  else for (const v of VIEWS) {
    if (v === 'out') await strip({ name: 'out', pit: false, cam: CAM, hour: HOUR, taxi: false, file: TAG + '_out' });
    else if (v === 'pit') await strip({ name: 'pit', pit: true, cam: CAM, hour: HOUR, taxi: false, file: TAG + '_pit', noPin: true, noJs: true });
    else if (v === 'taxi') await strip({ name: 'taxi', pit: false, cam: TAXICAM, hour: TAXIHOUR, taxi: true, wake: true, file: TAG + '_taxi', noPin: true, noJs: true });
    else console.log('views: unknown "' + v + '" (out, pit, taxi)');
  }
  if (opt('serve') && flag('after')) {   // --serve P --after: the strip first, then the page kept for more
    const http = require('http');
    console.log('serving');
    await new Promise(res => http.createServer(async (q, r) => { let b = ''; q.on('data', d => b += d); q.on('end', async () => {
      if (q.url === '/quit') { r.end('bye'); res(); return; }
      const v = await ev(b); r.end(typeof v === 'string' ? v : JSON.stringify(v)); }); }).listen(+opt('serve')));
  }
  await browser.close(); srv.kill();
})().catch(e => { console.error('craftshadow_frames:', e.stack); process.exit(1); });
