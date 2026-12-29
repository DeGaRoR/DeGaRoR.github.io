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
//   LOCK     (WS-817) a lock remote_chrome wrote whose pid is dead is taken over at once; a live pid, a hand-written or
//            foreign-format lock keeps the 30-min rule;
//   SHARED   (WS-817) a measured run refuses while another web page is open there, naming its owner; SHARE=1 goes on;
//   BEAT     (WS-817) the page's own watch blanks it 60 s after the driver's last beat, a busy page's late tick counts 7.5 s.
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
    tabs.push({ id: 'USER', type: 'page', url: 'http://example.test/' }, { id: 'OTHER', type: 'page', url: 'http://x.test/airfields' });
    const a = await RC.openTarget();
    ok(RC._tabs.read().some(t => t.id === a.id && t.pid === process.pid), 'openTarget records its tab by id and pid');
    ok(/ws:\/\/127\.0\.0\.1:\d+\//.test(a.webSocketDebuggerUrl), 'its socket names the remote host');
    ok(/closed/.test(await RC.closeTarget(a.id)) && !tabs.some(t => t.id === a.id) && !RC._tabs.read().some(t => t.id === a.id), 'closeTarget closes it and drops the record');
    // a dead run: its recorded tab outlived it
    const d = await RC.openTarget();
    const rec = RC._tabs.read().map(t => t.id === d.id ? Object.assign({}, t, { pid: 999999, owner: 'unit' }) : t);   // a dead run of the same owner as the lock below
    rec.push({ id: 'GONE', pid: 999998, at: 'x' });   // a recorded tab already closed by hand
    fs.writeFileSync(RC.tabsFile(), JSON.stringify(rec));
    let unheld = ''; try { await RC.sweepOwn(() => {}); } catch (e) { unheld = e.message; }
    ok(/call lock\(\) first/.test(unheld) && tabs.some(t => t.id === d.id), 'without the lock sweepOwn refuses and closes nothing (the 23 Dec guard)');
    await RC.lock('unit');   // the guard: a sweep runs only under the machine's lock (this row was red since 23 Dec, WS-817 28 Dec)
    const n = await RC.sweepOwn(() => {});
    ok(n === 1 && !tabs.some(t => t.id === d.id), 'sweepOwn closes a dead run\'s recorded tab (by id)');
    ok(tabs.some(t => t.id === 'USER') && tabs.some(t => t.id === 'OTHER'), 'the user\'s tab and another session\'s are never touched');
    ok(!RC._tabs.read().length && !fs.existsSync(RC.tabsFile()), 'the record is empty after (a gone tab\'s line dropped too)');
    // our live tab is never swept by our own run
    const own = await RC.openTarget(); await RC.sweepOwn(() => {});
    ok(tabs.some(t => t.id === own.id), 'sweepOwn never closes the running process\'s own tab');
    await RC.closeTarget(own.id); RC.unlock();
    // the last tab: never closed to zero
    tabs.splice(0, tabs.length);
    const last = await RC.openTarget();
    const r = await RC.closeTarget(last.id);
    ok(tabs.length === 1 && tabs[0].id !== last.id && tabs[0].url === 'about:blank', 'the last tab is never closed to none (a blank left in its place: ' + r + ')');
    const lastCmd = await RC.openTarget(); tabs.splice(0, tabs.length, tabs.find(t => t.id === lastCmd.id));
    const r2 = await RC.closeTarget(lastCmd.id, async () => ({}));
    ok(tabs.length === 1 && /about:blank/.test(r2), 'with its socket, the last tab is left on about:blank (' + r2 + ')');

    // ---- WS-817 (28 Dec: a rig that died hard left its page drawing on the 1060 for 40 min beside another run) -------------
    console.log('LOCK a dead run\'s lock is taken over at once');
    const dead = require('child_process').spawnSync(process.execPath, ['-e', '0']).pid, alive = pid => pid === process.pid;
    const ours = p => 'owner=x\npid=' + p + '\nstart=2026-12-28T20:00:00.000Z\nby=remote_chrome\n';
    ok(/dead/.test(RC.lockStale(ours(dead), 1000, alive)), 'our own lock, its pid dead, 1 s old: taken over (' + RC.lockStale(ours(dead), 1000, alive) + ')');
    ok(RC.lockStale(ours(process.pid), 1000, alive) === '', 'our own lock, its pid alive: held');
    ok(RC.lockStale('owner=by hand\n', 1000, alive) === '', 'a hand-written lock (no pid), 1 s old: held');
    ok(RC.lockStale('owner=x\npid=' + dead + '\n', 1000, alive) === '', 'a lock in another format (a shell\'s pid is not node\'s): its pid is not trusted, held');
    ok(/30 min/.test(RC.lockStale('owner=by hand\n', 31 * 60000, alive)), 'any lock older than 30 min: taken over, as before');
    fs.writeFileSync(RC.lockFile(), ours(dead));
    const tl = Date.now(), got = await RC.lock('unit');
    ok(got === RC.lockFile() && Date.now() - tl < 3000 && RC.holdsLock(), 'lock() takes a dead run\'s lock at once (' + (Date.now() - tl) + ' ms) and writes its own');
    ok(/\nby=remote_chrome\n$/.test(fs.readFileSync(RC.lockFile(), 'utf8')), 'the lock it writes carries its format line');
    RC.unlock(); ok(!fs.existsSync(RC.lockFile()), 'unlock() frees it');

    console.log('SHARED no measurement beside another page');
    const list = [{ id: 'A', url: 'http://10.0.0.2:8128/flyDiy/index.html' }, { id: 'B', url: 'about:blank' }, { id: 'C', url: 'chrome://newtab/' }, { id: 'D', url: 'https://example.org/' }, { id: 'M', url: 'http://10.0.0.2:8128/x' }];
    const oth = RC.othersFrom(list, [{ id: 'A', owner: 'rocks', pid: dead, at: '20:06' }], 'M');
    ok(oth.length === 2 && oth[0].id === 'A' && oth[1].id === 'D', 'the other web pages are A and D (blank, chrome:// and our own M do not count)');
    ok(/rocks/.test(oth[0].owner) && /dead/.test(oth[0].owner) && /not in the tab record/.test(oth[1].owner), 'each named by its owner: ' + oth.map(t => t.owner).join(' | '));
    const page = { id: 'P' + (++seq), type: 'page', url: 'http://127.0.0.1:9/flyDiy/index.html', webSocketDebuggerUrl: 'ws://x' }; tabs.push(page);
    let refused = ''; try { await RC.refuseIfShared(); } catch (e) { refused = e.message; }
    ok(/REFUSED/.test(refused) && refused.includes(page.id), 'with another game page open, the run is refused, naming it (' + refused.slice(0, 90) + ' ...)');
    process.env.FLYDIY_REMOTE_SHARE = '1'; let shared = 'ok'; try { await RC.refuseIfShared(); } catch (e) { shared = e.message; } delete process.env.FLYDIY_REMOTE_SHARE;
    ok(shared === 'ok', 'FLYDIY_REMOTE_SHARE=1 (a run that measures nothing) goes on');
    tabs.splice(tabs.indexOf(page), 1);
    let free = 'ok'; try { await RC.refuseIfShared(); } catch (e) { free = e.message; }
    ok(free === 'ok', 'with only blank pages, the run goes on');

    console.log('BEAT a page left behind blanks itself');
    let s = { last: 1, quiet: 0, t: 0 }, ticks = 0; while (!s.blank && ticks < 20) { ticks++; s = RC.beatStep(s, ticks * 5000, 1); }
    ok(ticks === 12, 'no beat: blank after 12 ticks of 5 s = 60 s (' + ticks + ')');
    s = RC.beatStep({ last: 1, quiet: 0, t: 0 }, 300000, 1);
    ok(!s.blank && s.quiet === 7500, 'a page busy for 5 min (one late tick) counts 7.5 s, not 300 (' + s.quiet + ')');
    s = RC.beatStep({ last: 1, quiet: 55000, t: 0 }, 5000, 2);
    ok(!s.blank && s.quiet === 0, 'a beat starts the count again');
    const vm = require('vm'), run = (proto, beats) => { let clock = 0, tick = null, to = null; const ctx = { window: {}, location: { protocol: proto, replace: u => { to = u; } }, Date: { now: () => clock },
      setInterval: f => { tick = f; return 1; }, clearInterval: () => { tick = null; }, console: { warn: () => {} } };
      vm.runInNewContext(RC.BEAT_SOURCE, ctx); for (let i = 1; i <= 20 && tick; i++) { clock = i * 5000; if (beats) ctx.window.__rigBeat = clock; tick(); } return to; };
    ok(run('http:', false) === 'about:blank', 'the page\'s own watch (BEAT_SOURCE) goes to about:blank when the beats stop');
    ok(run('http:', true) === null, 'with the beats coming, it never does');
    ok(run('about:', false) === null, 'an about:blank page watches nothing');
  } catch (e) { ok(false, 'threw: ' + (e && e.stack || e)); }
  srv.close();
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {}
  console.log(bad ? 'REMOTE_CHROME_UNIT: FAIL (' + bad + ')' : 'REMOTE_CHROME_UNIT: ok');
  process.exit(bad ? 1 : 0);
});
