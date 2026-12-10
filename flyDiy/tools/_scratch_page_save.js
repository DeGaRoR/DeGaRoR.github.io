// SCRATCH, never for master. WHAT A SAVED AEROPLANE HOLDS, and what an old save does once the fuel fix is in. The real page, headless.
//   MASTER page: press the card's tile and Generate -> NO save: reload on the autosave ('AUTO', unnamed) -> save 'OLD' -> open 'OLD'
//                every state the autosave passes through is recorded; 'EARLY' = one with litres and no tank list, if there is one (a tab
//                closed in the middle of a load would leave it): booted on both pages
//                the bare card set and saved in one go ('QUICK': no time for a late write-back)
//                'LITRES' = OLD with its tank list taken out and the card's declared litres: a save that holds only the litres
//   FIX page:    the same storage, _cage_ui.js served with the one argument changed (a second server over this tree, no file changed):
//                boot on AUTO, boot on EARLY, open OLD, QUICK and LITRES, and generate the card again
//   node tools/_scratch_page_save.js [--only caravan,rv] [--out <json>]
'use strict';
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] != null ? argv[i + 1] : d; };
const T = __dirname, REPO = path.join(T, '..', '..'), KEYS = opt('only', 'caravan,rv').split(','), OUT = path.resolve(opt('out', 'page_save.json'));
const CHROME = [process.env.CHROME, '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', '/usr/bin/google-chrome', '/usr/bin/chromium',
  'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => p && fs.existsSync(p));
if (!CHROME) { console.error('Error: no Chrome/Chromium (set CHROME)'); process.exit(2); }
const OLDCALL = 'fromSpec(spec && spec.energy, undefined, spec ?', NEWCALL = 'fromSpec(spec && spec.energy, spec, spec ?';
const ui = fs.readFileSync(path.join(T, '_cage_ui.js'), 'utf8');
if (ui.split(OLDCALL).length !== 2) { console.error('Error: the call is not there once'); process.exit(2); }
const FIXROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'fixroot_'));
fs.mkdirSync(path.join(FIXROOT, 'flyDiy', 'tools'), { recursive: true });
fs.writeFileSync(path.join(FIXROOT, 'flyDiy', 'tools', '_cage_ui.js'), ui.replace(OLDCALL, () => NEWCALL));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const text = url => new Promise((res, rej) => http.get(url, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => res(b)); }).on('error', rej));
const P0 = 8800 + (process.pid % 90), PORT = { master: P0, fix: P0 + 100 };
const kids = [spawn(process.execPath, [path.join(T, '_serve.js'), String(PORT.master), REPO], { stdio: 'ignore' }),
  spawn(process.execPath, [path.join(T, '_serve.js'), String(PORT.fix), FIXROOT, '--fallback', REPO], { stdio: 'ignore' })];
const killAll = () => { for (const k of kids) try { k.kill('SIGKILL'); } catch (e) {} };
process.on('exit', killAll); process.on('SIGINT', () => process.exit(1));
const SNAP = '(() => { const s = GARAGE_SPEC.get(), d = buildGen(JSON.parse(JSON.stringify(s))); return { fuel: s.fuel, vessels: (s.energy || {}).vessels || null, kg: +d.nodes.reduce((a, n) => a + n.m, 0).toFixed(1) }; })()';
const show = v => !v ? 'none' : 'litres ' + (v.fuel || {}).litres + ' tank ' + (v.fuel || {}).tank + ' | list ' + (v.vessels ? v.vessels.map(q => q.bay + ' ' + (+q.capacity).toFixed(1)).join(' + ') || '[]' : 'absent') + (v.kg != null ? ' | ' + v.kg + ' kg' : '');

async function page(side, store, n) {
  const dp = 9900 + (process.pid % 40) + n, udd = fs.mkdtempSync(path.join(os.tmpdir(), 'pgsave_'));
  const ch = spawn(CHROME, ['--headless=new', '--no-sandbox', '--remote-debugging-port=' + dp, '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--window-size=1280,800', '--no-first-run', '--user-data-dir=' + udd, 'about:blank'], { stdio: 'ignore' });
  kids.push(ch);
  let tgt = null;
  for (let i = 0; i < 60 && !tgt; i++) { await sleep(400); try { tgt = JSON.parse(await text('http://127.0.0.1:' + dp + '/json')).find(t => t.type === 'page'); } catch (e) {} }
  if (!tgt) throw new Error('no page target');
  const ws = new WebSocket(tgt.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  let id = 0; const waits = new Map(), said = [];
  const cmd = (method, params) => new Promise(r => { const i = ++id; waits.set(i, r); ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && waits.has(m.id)) { waits.get(m.id)(m); waits.delete(m.id); }
    if (m.method === 'Page.javascriptDialogOpening') { said.push(m.params.message); console.log('  dialog: ' + m.params.message); cmd('Page.handleJavaScriptDialog', { accept: true }); } };
  const ev = async x => { const r = await cmd('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }), d = r.result;
    if (!d || d.exceptionDetails) throw new Error('page: ' + JSON.stringify(d && d.exceptionDetails).slice(0, 300)); return d.result.value; };
  await cmd('Page.enable'); await cmd('Runtime.enable');
  // the storage is seeded ONCE (a reload keeps what the page itself wrote)
  await cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'try{if(!sessionStorage.getItem("_seeded")){localStorage.clear();const s=' + JSON.stringify(store || {}) + ';for(const k in s)localStorage.setItem(k,s[k]);sessionStorage.setItem("_seeded","1");}}catch(e){}window.__wip=[];(()=>{const P=Storage.prototype.setItem;let last=null;Storage.prototype.setItem=function(k,v){if(k==="flydiy.wip"){try{const s=JSON.parse(v).spec,t=JSON.stringify([s.fuel,(s.energy||{}).vessels||null]);if(t!==last){last=t;window.__wip.push(v);}}catch(e){}}return P.call(this,k,v);};})();' });
  const settle = async () => {
    let last = null, same = 0;
    for (let i = 0; i < 600; i++) {
      await sleep(2000); let s = null;
      try { s = await ev('(window.BOOT && BOOT.state === "gone" && window.GARAGE_SPEC && !(window.CAGE_CREW_PENDING && CAGE_CREW_PENDING()) && !(window.TANK_NOSE_PENDING && TANK_NOSE_PENDING())) ? JSON.stringify(GARAGE_SPEC.get()) : null'); } catch (e) {}
      if (!s) continue;
      if (s === last) { if (++same >= 3) return; } else { last = s; same = 0; }
    }
    throw new Error('the page never settled');
  };
  const go = async () => { await cmd('Page.navigate', { url: 'http://localhost:' + PORT[side] + '/flyDiy/dev.html' }); await sleep(4000); await settle(); };
  const open = async name => { await ev('(GARAGE_SPEC.open(' + JSON.stringify(name) + '), 1)'); await sleep(8000); await settle();
    const r = await ev(SNAP), now = await ev('JSON.parse(GARAGE_SPEC.json()).name'); if (now !== name) throw new Error('opened ' + name + ', the stand says ' + now); return r; };
  const press = async (what, js) => { let r = null; for (let i = 0; i < 30 && r !== 'ok'; i++) { r = await ev('(() => { const vis = b => b.offsetParent !== null && !b.disabled; ' + js + ' })()'); if (r !== 'ok') await sleep(1000); } if (r !== 'ok') throw new Error('could not press ' + what + ': ' + r); };
  const generate = async key => {
    const before = await ev('JSON.stringify(GARAGE_SPEC.get())');
    await ev('(NEW_PLANE.isOpen() || NEW_PLANE.open(), 1)');
    await press('the tile', 'const a = CAGE_DESIGN.ARCHETYPES.find(x => x.key === "' + key + '"); const b = [...document.querySelectorAll("button.npTile")].filter(vis).find(q => (q.querySelector("b") || {}).textContent === a.name); if (!b) return "no tile"; b.click(); return "ok";');
    await press('Generate', 'if (NEW_PLANE._state().page !== "summary") return "page " + NEW_PLANE._state().page; const b = [...document.querySelectorAll("button")].filter(vis).find(q => q.textContent.trim().toLowerCase().startsWith("generate")); if (!b) return "no button"; b.click(); return "ok";');
    for (let i = 0; i < 300 && await ev('NEW_PLANE.isOpen() || NEW_PLANE._state().busy'); i++) await sleep(1000);
    await settle();
    if ((await ev('JSON.stringify(GARAGE_SPEC.get())')) === before) throw new Error('the aeroplane on the stand did not change');
    return ev(SNAP);
  };
  const slot = async name => JSON.parse(await ev('localStorage.getItem("flydiy.build.' + name + '")'));
  return { ev, settle, go, open, generate, slot, said, end: () => { try { ws.close(); } catch (e) {} try { ch.kill('SIGKILL'); } catch (e) {} } };
}
const held = env => ({ fuel: env.spec.fuel, vessels: (env.spec.energy || {}).vessels || null });

(async () => {
  await sleep(800);
  // the two servers really differ in the one call
  for (const s of ['master', 'fix']) { const t = await text('http://localhost:' + PORT[s] + '/flyDiy/tools/_cage_ui.js'); console.log('SERVER ' + s + ': ' + (t.includes(NEWCALL) ? 'fixed call' : t.includes(OLDCALL) ? "master's call" : 'neither')); }
  const all = {}; let n = 0;
  for (const key of KEYS) {
    const R = all[key] = {}, say = (k, v) => { R[k] = v; console.log('SAVE ' + key + ' | ' + k + ' | ' + show(v)); };
    let A = null, B = null;
    try {
      A = await page('master', null, n++); await A.go();
      const decl = await A.ev('(() => { const a = CAGE_DESIGN.ARCHETYPES.find(x => x.key === "' + key + '"), s = CAGE_DESIGN.designBake(a.sel, a.over); return { fuel: s.fuel, vessels: (s.energy || {}).vessels || null }; })()');
      say('card declares', decl);
      await A.ev('(window.__wip.length = 0, 1)');
      say('master: generated', await A.generate(key));
      const trail = (await A.ev('window.__wip')).map(t => JSON.parse(t)), auto = await A.ev('localStorage.getItem("flydiy.wip")');
      trail.forEach((e, i) => say('master: autosave state ' + (i + 1) + ' of ' + trail.length, held(e)));
      if (JSON.parse(auto).name) throw new Error('the autosave has a name: ' + JSON.parse(auto).name);
      say('master: in the autosave AUTO, never saved', held(JSON.parse(auto)));
      const bare = trail.find(e => !((e.spec.energy || {}).vessels || []).length && e.spec.fuel && e.spec.fuel.litres === decl.fuel.litres), early = bare ? JSON.stringify(bare) : null;
      console.log('SAVE ' + key + ' | EARLY (litres, no list) was written: ' + (early ? 'yes' : 'no'));
      await A.ev('location.reload()'); await sleep(4000); await A.settle(); say('master: AUTO after a reload, never saved', await A.ev(SNAP));
      await A.ev('(GARAGE_SPEC.save("OLD"), 1)'); say('master: in the file OLD', held(await A.slot('OLD')));
      say('master: OLD opened', await A.open('OLD'));
      await A.ev('(() => { const a = CAGE_DESIGN.ARCHETYPES.find(x => x.key === "' + key + '"); GARAGE_SPEC.set(CAGE_DESIGN.designBake(a.sel, a.over)); GARAGE_SPEC.save("QUICK"); return 1; })()');
      say('master: in the file QUICK', held(await A.slot('QUICK'))); await A.settle();
      const lit = await A.slot('OLD'); lit.name = 'LITRES'; lit.spec.fuel = decl.fuel; delete lit.spec.energy.vessels;
      await A.ev('(localStorage.setItem("flydiy.build.LITRES", ' + JSON.stringify(JSON.stringify(lit)) + '), 1)');
      say('master: LITRES opened', await A.open('LITRES'));
      const store = await A.ev('(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return o; })()');
      store['flydiy.build.LITRES'] = JSON.stringify(lit); store['flydiy.wip'] = auto;
      A.end(); A = null;
      if (early) for (const side of ['master', 'fix']) { A = await page(side, { 'flydiy.wip': early }, n++); await A.go(); say(side + ': boot on EARLY', await A.ev(SNAP)); A.end(); A = null; }
      B = await page('fix', store, n++); await B.go();
      say('fix: boot on AUTO, never saved', await B.ev(SNAP));
      say('fix: OLD opened', await B.open('OLD'));
      say('fix: QUICK opened', await B.open('QUICK'));
      say('fix: LITRES opened', await B.open('LITRES'));
      say('fix: generated anew', await B.generate(key));
    } catch (e) { R.error = String(e.message); console.log('SAVE ' + key + ' FAILED ' + e.message); process.exitCode = 1; }
    finally { if (A) A.end(); if (B) B.end(); }
    fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(all, null, 1));
  }
  console.log('wrote ' + OUT);
  try { fs.rmSync(FIXROOT, { recursive: true, force: true }); } catch (e) {}
  killAll(); process.exit(process.exitCode || 0);
})();
