// remote_chrome_unit.js - THE REMOTE RIG'S OWN CHECKS, offline (WS-523, 22 Dec 2026). No real browser, no GPU, no LAN:
// a fake Chrome's /json endpoints on 127.0.0.1 and the pure import verdict. Runs in about a second:
//   node flyDiy/tools/remote_chrome_unit.js        (exit 0 = all ok, 1 = a check failed)
// What it holds:
//   VERDICT  the remote import's verdict (remote_chrome.importVerdict): the log's mark decides alone; without it the rows,
//            with the game's rewritten rows allowed - BETA's 22 Dec numbers on the 1060 ("0 of the 1", "17 of the 19") pass,
//            a page that kept its card fails;
//   TABS     the rig's tabs are recorded by id; a closed tab leaves the record; a dead run's recorded tab is closed by the
//            next run (sweepOwn) - by id, only a recorded one: the user's tab and another session's are never touched;
//            the last tab of that Chrome is never closed (a blank one is left in its place);
//   LOCK     the heartbeat (23 Dec): a lock held past 30 min by a live run is kept fresh and NOT taken by a second rig;
//            the beat leaves a file it no longer owns alone; a dead run's lock (30 min without a beat) IS taken; unlock
//            stops the beat and removes only its own file.
'use strict';
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path');

let bad = 0;
const ok = (c, what) => { console.log((c ? '  ok   ' : '  FAIL ') + what); if (!c) bad++; };

// ---- the fake Chrome: /json/list, /json/new, /json/close/<id>, /json/activate/<id>, /json/version ----------------------
const tabs = [];   // { id, type, url }
let seq = 0;
const srv = http.createServer((q, r) => {
  const u = q.url, send = o => { r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(o)); };
  if (u === '/json/list') return send(tabs.map(t => Object.assign({}, t)));
  if (u === '/json/version') return send({ Browser: 'Fake/1' });
  if (u.startsWith('/json/new')) { const t = { id: 'T' + (++seq), type: 'page', url: 'about:blank', webSocketDebuggerUrl: 'ws://localhost:1/devtools/page/T' + seq }; tabs.push(t); return send(t); }
  let m = /^\/json\/close\/(.+)$/.exec(u);
  if (m) { const i = tabs.findIndex(t => t.id === m[1]); if (i >= 0) tabs.splice(i, 1); return r.end(i >= 0 ? 'Target is closing' : 'No such target id'); }
  m = /^\/json\/activate\/(.+)$/.exec(u); if (m) return r.end('Target activated');
  r.statusCode = 404; r.end();
});

srv.listen(0, '127.0.0.1', async () => {
  const port = srv.address().port, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rc_unit_'));
  process.env.FLYDIY_REMOTE_CHROME = '127.0.0.1:' + port;
  process.env.FLYDIY_REMOTE_HOST = '127.0.0.1';
  process.env.FLYDIY_REMOTE_HOSTS = path.join(dir, 'no_hosts.json');   // never the real hosts file
  process.env.FLYDIY_REMOTE_LOCKDIR = dir;
  process.env.FLYDIY_REMOTE_HB_MS = '150'; process.env.FLYDIY_REMOTE_POLL_MS = '100';   // the LOCK rows on a short clock
  const RC = require('./remote_chrome.js');
  try {
    console.log('VERDICT the remote import');
    const want = {}, before = {}, keys = [];
    for (let i = 0; i < 892; i++) { const k = 'r' + i; keys.push(k); want[k] = i; before[k] = i; }
    const V = a => RC.importVerdict(Object.assign({ want, keys, share: 0.9 }, a));
    ok(V({ mark: 'm1', still: '' }).ok, 'the mark gone (the log replaced) = the load ran, whatever the rows');
    ok(!V({ mark: 'm1', still: 'm1' }).ok, 'the mark still there = the load never ran (a fail)');
    // BETA leg 1 (22 Dec): the page held the same Cub; the 1 row that differed is one the game rewrites to the old value
    let b1 = Object.assign({}, before, { r5: 99 }), g1 = Object.assign({}, before);
    ok(V({ before: b1, got: g1 }).ok, 'rows: "0 of the 1 rows moved" (a rewritten row) is not a failed import');
    // BETA leg 2: 19 rows differ, 17 took the file's value, 2 the game rewrote back to the previous card's
    const b2 = Object.assign({}, before), g2 = Object.assign({}, before);
    for (let i = 0; i < 19; i++) b2['r' + (100 + i)] = -1;
    g2.r117 = -1; g2.r118 = -1;
    ok(V({ before: b2, got: g2 }).ok, 'rows: "17 of the 19 moved" (2 rewritten rows) is not a failed import');
    // a page that KEPT its card while 19 rows differ
    ok(!V({ before: b2, got: Object.assign({}, b2) }).ok, 'rows: a page that kept its card (0 of the 19 moved) fails');
    // a rewritten row that moved to a clamped value (neither the old nor the file's) counts as moved
    const g3 = Object.assign({}, before); for (let i = 0; i < 19; i++) g3['r' + (100 + i)] = i < 10 ? 100 + i : 0.5;
    ok(V({ before: b2, got: g3 }).ok, 'rows: a row that changed to its clamped value counts as moved');
    ok(V({}).ok && V({}).how === 'none', 'no before (the box\'s own door): no verdict, the share check stands');

    console.log('TABS the rig\'s own, by id');
    let threw = ''; try { await RC.sweepOwn(() => {}); } catch (e) { threw = e.message; }
    ok(/needs this run to hold/.test(threw), 'sweepOwn refuses without the machine\'s lock (the 23 Dec guard)');
    await RC.lock('unitT');   // the rig holds the lock before it opens or sweeps a tab
    tabs.push({ id: 'USER', type: 'page', url: 'http://example.test/' }, { id: 'OTHER', type: 'page', url: 'http://x.test/airfields' });
    const a = await RC.openTarget();
    ok(RC._tabs.read().some(t => t.id === a.id && t.pid === process.pid), 'openTarget records its tab by id and pid');
    ok(/ws:\/\/127\.0\.0\.1:\d+\//.test(a.webSocketDebuggerUrl), 'its socket names the remote host');
    ok(/closed/.test(await RC.closeTarget(a.id)) && !tabs.some(t => t.id === a.id) && !RC._tabs.read().some(t => t.id === a.id), 'closeTarget closes it and drops the record');
    // a dead run: its recorded tab outlived it
    const d = await RC.openTarget();
    const rec = RC._tabs.read().map(t => t.id === d.id ? Object.assign({}, t, { pid: 999999 }) : t);
    rec.push({ id: 'GONE', pid: 999998, at: 'x' });   // a recorded tab already closed by hand
    fs.writeFileSync(RC.tabsFile(), JSON.stringify(rec));
    const n = await RC.sweepOwn(() => {});
    ok(n === 1 && !tabs.some(t => t.id === d.id), 'sweepOwn closes a dead run\'s recorded tab (by id)');
    ok(tabs.some(t => t.id === 'USER') && tabs.some(t => t.id === 'OTHER'), 'the user\'s tab and another session\'s are never touched');
    ok(!RC._tabs.read().length && !fs.existsSync(RC.tabsFile()), 'the record is empty after (a gone tab\'s line dropped too)');
    // our live tab is never swept by our own run
    const own = await RC.openTarget(); await RC.sweepOwn(() => {});
    ok(tabs.some(t => t.id === own.id), 'sweepOwn never closes the running process\'s own tab');
    await RC.closeTarget(own.id);
    // the last tab: never closed to zero
    tabs.splice(0, tabs.length);
    const last = await RC.openTarget();
    const r = await RC.closeTarget(last.id);
    ok(tabs.length === 1 && tabs[0].id !== last.id && tabs[0].url === 'about:blank', 'the last tab is never closed to none (a blank left in its place: ' + r + ')');
    const lastCmd = await RC.openTarget(); tabs.splice(0, tabs.length, tabs.find(t => t.id === lastCmd.id));
    const r2 = await RC.closeTarget(lastCmd.id, async () => ({}));
    ok(tabs.length === 1 && /about:blank/.test(r2), 'with its socket, the last tab is left on about:blank (' + r2 + ')');
    RC.unlock();

    console.log('LOCK the heartbeat');
    const sleep = ms => new Promise(r => setTimeout(r, ms)), lf = RC.lockFile(), ago = new Date(Date.now() - RC.STALE_MS - 60000);
    const age = () => Date.now() - fs.statSync(lf).mtimeMs;
    ok(await RC.lock('unitA') === lf && RC._held() && !!RC._held().hb, 'lock() takes the file and starts its heartbeat');
    fs.utimesSync(lf, ago, ago);                       // the run has held it past 30 min...
    await sleep(500);                                  // ...and its heartbeat runs
    ok(age() < 60000, 'a lock held past 30 min by a live run is kept fresh by its heartbeat (age ' + Math.round(age()) + ' ms)');
    delete require.cache[require.resolve('./remote_chrome.js')];
    const RC2 = require('./remote_chrome.js');       // a second rig (its own module: nothing held)
    process.env.FLYDIY_REMOTE_WAIT = '0.6';
    let took = null; try { await RC2.lock('unitB'); took = 'taken'; } catch (e) { took = String(e.message); }
    ok(/stayed held/.test(took) && /owner=unitA/.test(fs.readFileSync(lf, 'utf8')), 'a second rig does NOT take a live run\'s lock past 30 min (' + took.slice(0, 50) + ')');
    fs.writeFileSync(lf, 'owner=someone-else\n'); fs.utimesSync(lf, ago, ago);
    ok(RC._beat() === false && age() > RC.STALE_MS, 'the beat leaves a file it no longer owns alone');
    RC.unlock();
    ok(RC._held() === null && fs.existsSync(lf), 'unlock stops the beat and never removes a file that is not its own');
    process.env.FLYDIY_REMOTE_WAIT = '5';
    ok(await RC2.lock('unitB') === lf && /owner=unitB/.test(fs.readFileSync(lf, 'utf8')), 'a dead run\'s lock (30 min without a beat) IS taken over');
    RC2.unlock();
    ok(!fs.existsSync(lf), 'unlock removes its own file');
  } catch (e) { ok(false, 'threw: ' + (e && e.stack || e)); }
  srv.close();
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {}
  console.log(bad ? 'REMOTE_CHROME_UNIT: FAIL (' + bad + ')' : 'REMOTE_CHROME_UNIT: ok');
  process.exit(bad ? 1 : 0);
});
