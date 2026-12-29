// remote_chrome.js - A BROWSER GATE'S CHROME ON ANOTHER MACHINE OF THE LAN (A0, 22 Dec 2026; the user: "you now have a second GPU
// available with the 1060. Not great, but better than the cloud boxes or waiting for hours for the big box").
//
// Behind ONE switch, FLYDIY_REMOTE_CHROME=<name | host:port>: a machine named in the hosts file ('1060', 'hp'), or a Chrome's
// debugging address (started by the user with --remote-debugging-port and its own profile). Unset: nothing here runs and
// page_rig.js / plane_shot.js are unchanged. Set: the rig does NOT spawn a Chrome. It serves the repo on this box with _serve.js
// (every interface) on the machine's own port, opens ITS OWN tab on the remote (/json/new), drives it, and at the end closes ONLY
// that tab - and never the last one (closing a Chrome's last tab quits it: the user would have to relaunch it, 22 Dec on the HP).
// Never Browser.close, never a kill. A "Leave site?" dialog on that tab is accepted (the remote tab holds only the rig's own page).
//
// THE HOSTS FILE (untracked - home addresses never go in the repo): FLYDIY_REMOTE_HOSTS, default D:/Dev/flydiy-notes/remote_hosts.json:
//   { "box": "<this box's LAN address>", "machines": { "<name>": { "chrome": "<host:port>", "port": <serving port> }, ... } }
// A name needs it; a host:port finds its machine there by "chrome" (else port 8128). FLYDIY_REMOTE_HOST / FLYDIY_REMOTE_PORT
// override the box address / the port. Without the file and without those: a clear error, never a guess.
//
// THE LOCK: one remote run at a time per remote machine: <lockdir>/remote_gpu_<name>.lock (the machine's name, else its host).
// Any existing file holds it - a hand-written one too (owner text, maybe no pid) - until it is removed or is older than 30 min
// (its mtime). The rig waits (FLYDIY_REMOTE_WAIT seconds, default 3600) and writes its own on take. A lock this file wrote
// whose run (pid) is dead is taken over at once (WS-817, below).
// LEFT-BEHIND PAGES (WS-817): a measured run refuses while any other web page is open on that Chrome, naming its owner; and
// a rig's page blanks itself 60 s after its driver's last beat (a rig killed outright runs no handler).
//
// THE ORIGIN: the page loads from http://<box>:<port>. A LAN http origin is not a secure context unless the remote Chrome was
// started with --unsafely-treat-insecure-origin-as-secure naming it; the rig says which it got (isSecureContext) in its log.
// Numbers from a remote machine compare only with that machine.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');

const ASKED = (process.env.FLYDIY_REMOTE_CHROME || '').trim();
const HOSTS_FILE = process.env.FLYDIY_REMOTE_HOSTS || 'D:/Dev/flydiy-notes/remote_hosts.json';
// resolved only when the switch is on: { remote: 'host:port', name, box, port }
function resolve(asked) {
  let H = null;
  try { H = JSON.parse(fs.readFileSync(HOSTS_FILE, 'utf8')); } catch (e) { H = null; }
  const M = (H && H.machines) || {};
  const isAddr = /^[^:\s]+:\d+$/.test(asked);
  let name = null, m = null;
  if (!isAddr) { if (!H) throw new Error('remote_chrome: FLYDIY_REMOTE_CHROME=' + asked + ' is a name, and the hosts file ' + HOSTS_FILE + ' is missing or unreadable (see the top of tools/remote_chrome.js)'); m = M[asked]; name = asked;
    if (!m || !m.chrome) throw new Error('remote_chrome: no machine "' + asked + '" in ' + HOSTS_FILE + ' (it has: ' + Object.keys(M).join(', ') + ')'); }
  else { name = Object.keys(M).find(k => M[k] && M[k].chrome === asked) || null; m = name ? M[name] : null; }
  const box = (process.env.FLYDIY_REMOTE_HOST || (H && H.box) || '').trim();
  if (!box) throw new Error('remote_chrome: the box\'s LAN address is unknown: set "box" in ' + HOSTS_FILE + ' or FLYDIY_REMOTE_HOST');
  const port = +(process.env.FLYDIY_REMOTE_PORT || (m && m.port) || 8128);
  const remote = m ? m.chrome : asked;
  return { remote, name: name || remote.split(':')[0].replace(/[^\w.-]/g, '_'), box, port };
}
const CFG = ASKED ? resolve(ASKED) : { remote: '', name: '', box: '', port: 0 };
const REMOTE = CFG.remote, LAN_HOST = CFG.box, PORT = CFG.port;
const STALE_MS = 30 * 60 * 1000;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const enabled = () => !!REMOTE;
const base = () => 'http://' + REMOTE;
const lockDir = () => process.env.FLYDIY_REMOTE_LOCKDIR || (fs.existsSync('D:/Dev/flydiy-notes') ? 'D:/Dev/flydiy-notes' : os.tmpdir());
const lockFile = () => path.join(lockDir(), 'remote_gpu_' + CFG.name + '.lock');

// WS-817 (A0 28 Dec: a rocks page drew on the 1060 from 20:06 to 20:45 beside World's glare legs; its rig was stopped through
// Git Bash, node ended hard, no handler ran, and its lock and tab record stayed): A LOCK WHOSE RUN IS DEAD IS TAKEN OVER AT ONCE.
// Only a lock this file wrote counts by its pid (its own lines, 'by=remote_chrome' last: the pid is node's, a Windows pid);
// any other lock - hand-written, an older format, a shell's pid - keeps the 30-min rule. A live pid keeps it too.
// pure (remote_chrome_unit.js): '' = still held, else why it is stale
function lockStale(text, ageMs, alive) {
  const m = /^owner=[^\n]*\npid=(\d+)\nstart=[^\n]*\nby=remote_chrome\n?$/.exec(String(text || ''));
  if (m && !alive(+m[1])) return 'its run (pid ' + m[1] + ') is dead';
  return ageMs > STALE_MS ? 'it is older than 30 min' : '';
}
let held = null;
async function lock(owner, log) {
  const f = lockFile(), waitS = +(process.env.FLYDIY_REMOTE_WAIT || 3600), t0 = Date.now();
  let said = false;
  for (;;) {
    let st = null; try { st = fs.statSync(f); } catch (e) {}
    if (st) { let txt = ''; try { txt = fs.readFileSync(f, 'utf8'); } catch (e) {}
      const why = lockStale(txt, Date.now() - st.mtimeMs, pidAlive);
      if (why) { (log || console.log)('remote: the lock ' + f + ' is taken over: ' + why + ' (' + txt.replace(/\s+/g, ' ').slice(0, 120) + ')'); try { fs.unlinkSync(f); } catch (e) {} st = null; } }
    if (!st) {
      const body = 'owner=' + (owner || 'remote_chrome') + '\npid=' + process.pid + '\nstart=' + new Date().toISOString() + '\nby=remote_chrome\n';
      try { fs.writeFileSync(f, body, { flag: 'wx' }); held = { f, body, owner: owner || 'remote_chrome' }; process.on('exit', unlock); return f; } catch (e) { /* lost the race: wait again */ }
    } else if (!said) { said = true; (log || console.log)('remote: waiting for the lock ' + f + ' (' + String(fs.readFileSync(f, 'utf8')).replace(/\s+/g, ' ').slice(0, 120) + ')'); }
    if (Date.now() - t0 > waitS * 1000) throw new Error('remote: the lock ' + f + ' stayed held for ' + waitS + ' s');
    await sleep(10000);
  }
}
function unlock() {   // only our own file
  if (!held) return; try { if (fs.readFileSync(held.f, 'utf8') === held.body) fs.unlinkSync(held.f); } catch (e) {} held = null;
}

// THE TAB RECORD (WS-523, 22 Dec: a BETA leg killed by its runner left its beta page drawing on the 1060, and the next run's
// numbers shared that GPU): every tab the rig opens is written, by id, to <lockdir>/remote_gpu_<name>.tabs, and taken off
// when the rig closes it. A run killed outright (taskkill /F: no handler runs) leaves its id there; the NEXT rig run on that
// machine, once it holds the lock (so no other rig run is live there), closes those recorded ids - its own rig's tabs, by id,
// never a tab it did not open, never the last one (closeTarget's rule).
const tabsFile = () => path.join(lockDir(), 'remote_gpu_' + CFG.name + '.tabs');
function tabsRead() { try { const a = JSON.parse(fs.readFileSync(tabsFile(), 'utf8')); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
function tabsWrite(a) { try { if (a.length) fs.writeFileSync(tabsFile(), JSON.stringify(a)); else fs.unlinkSync(tabsFile()); } catch (e) {} }
const myOwner = () => (held && held.owner) || process.env.FLYDIY_REMOTE_OWNER || '';   // GUARD (23 Dec): who this run's tabs belong to
function tabAdd(id) { const a = tabsRead().filter(t => t && t.id !== id); a.push({ id, pid: process.pid, owner: myOwner(), at: new Date().toISOString() }); tabsWrite(a); }
// GUARD (Housekeeping, 23 Dec; A0: at 03:54 a sweepOwn() run WITHOUT the 1060's lock closed World's live tab):
// holdsLock() = this process wrote the machine's lock file and it still holds our body (taken over = not ours any more).
function holdsLock() { if (!held) return false; try { return fs.readFileSync(held.f, 'utf8') === held.body; } catch (e) { return false; } }
function pidAlive(pid) { if (!pid) return false; try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } }
function tabDrop(id) { tabsWrite(tabsRead().filter(t => t && t.id !== id)); }
// after lock(): the recorded tabs of a dead run, closed by id (a live run cannot hold them: the lock is ours)
// GUARD: sweepOwn THROWS unless this process holds the machine's lock (lock() first). It closes only a tab recorded by the SAME owner
// (the lock's owner text) whose pid is dead; a record of another owner, one with no owner (older records), or of a live pid is
// never closed - only its stale record is dropped once its tab is gone.
async function sweepOwn(log) {
  if (!holdsLock()) throw new Error('remote: sweepOwn() needs this run to hold ' + lockFile() + ' (call lock() first); nothing was closed');
  const me = myOwner();
  const rec = tabsRead(); if (!rec.length) return 0;
  let live = []; try { live = (await pages()).map(t => t.id); } catch (e) { return 0; }
  let n = 0;
  for (const t of rec) {
    if (!t || !t.id || t.pid === process.pid) continue;
    if (live.includes(t.id) && (!t.owner || t.owner !== me || pidAlive(t.pid))) { (log || console.log)('remote: tab ' + t.id + ' left open (owner ' + (t.owner || 'unrecorded') + (pidAlive(t.pid) ? ', pid ' + t.pid + ' alive' : '') + '; ours: ' + (me || 'none') + ')'); continue; }
    if (live.includes(t.id)) { const r = await closeTarget(t.id); n++; (log || console.log)('remote: a dead run\'s tab ' + t.id + ' (pid ' + t.pid + ', ' + t.at + '): ' + r); }
    else tabDrop(t.id);
  }
  return n;
}

// WS-817: NO MEASUREMENT BESIDE ANOTHER PAGE. Before a measured run opens its tab, every other web page on that Chrome (http/https:
// a rig's, a remote_calc's, a player's) means a shared GPU: the run refuses and names each page's owner from the tab record.
// about:blank, chrome:// and devtools pages do not count. FLYDIY_REMOTE_SHARE=1 lets a run that measures nothing go on.
// pure (remote_chrome_unit.js): the other pages, each with its owner
function othersFrom(list, rec, mine) {
  return (list || []).filter(t => t && t.id !== mine && /^https?:/i.test(t.url || '')).map(t => { const r = (rec || []).find(x => x && x.id === t.id);
    return { id: t.id, url: String(t.url).slice(0, 100), owner: r ? (r.owner || 'an older rig (no owner recorded)') + ' (pid ' + r.pid + (pidAlive(r.pid) ? ', alive' : ', dead') + ', since ' + r.at + ')' : 'not in the tab record (the player or another tool)' }; });
}
async function refuseIfShared(log) {
  if (process.env.FLYDIY_REMOTE_SHARE === '1') return [];
  let o = []; try { o = othersFrom(await pages(), tabsRead(), null); } catch (e) { unlock(); throw new Error('remote: the remote Chrome\'s page list could not be read (' + e.message + '): no measurement without it'); }
  if (!o.length) return [];
  unlock();
  throw new Error('remote: REFUSED - ' + o.length + ' other page' + (o.length > 1 ? 's are' : ' is') + ' open on ' + REMOTE + ', a measurement would share its GPU: '
    + o.map(t => t.id + ' ' + t.url + ' - owner: ' + t.owner).join('; ') + '. Its owner closes it (a dead run\'s: /json/close/<id>, then drop it from ' + tabsFile() + '), then run again.');
}
// WS-817: A PAGE LEFT BEHIND BLANKS ITSELF. The driver beats every 10 s (window.__rigBeat); the page's own watch counts the time
// it was awake without a beat (a page busy for minutes - a shader link, a boot - is not counted: each tick adds at most 7.5 s),
// and after 60 s of it goes to about:blank: the rig is gone, nothing should draw. The beat's state step is pure (the unit runs it).
function beatStep(s, now, beat) {   // s = { last, quiet, t } -> the same, plus blank: true when the page must go
  if (beat !== s.last) return { last: beat, quiet: 0, t: now, blank: false };
  const quiet = s.quiet + Math.min(Math.max(0, now - s.t), 7500);
  return { last: s.last, quiet, t: now, blank: quiet >= 60000 };
}
const BEAT_MS = 10000;
const BEAT_SOURCE = '(() => { if (window.__rigWatch || location.protocol === "about:") return; window.__rigWatch = 1;\n'
  + '  const beatStep = ' + beatStep.toString() + ';\n'
  + '  if (!window.__rigBeat) window.__rigBeat = Date.now();\n'
  + '  let s = { last: window.__rigBeat, quiet: 0, t: Date.now() };\n'
  + '  const iv = setInterval(() => { s = beatStep(s, Date.now(), window.__rigBeat); if (s.blank) { clearInterval(iv); window.__rigWatch = 2;\n'
  + '    console.warn("rig watch: no word from the driver for 60 s: this page goes blank (WS-817)"); try { location.replace("about:blank"); } catch (e) {} } }, 5000);\n'
  + '})();';
// the driver's half: a beat into OUR tab every 10 s, sent without waiting for an answer; stop() at every end
function startBeat(send) { const iv = setInterval(() => { try { send('window.__rigBeat = Date.now()'); } catch (e) {} }, BEAT_MS); if (iv.unref) iv.unref(); return () => clearInterval(iv); }

async function pages() { return (await (await fetch(base() + '/json/list')).json()).filter(t => t.type === 'page'); }
// a NEW tab of our own; its socket's address names the remote host (Chrome writes localhost/127.0.0.1 behind a portproxy)
async function openTarget() {
  const t = await (await fetch(base() + '/json/new?about:blank', { method: 'PUT' })).json();
  t.webSocketDebuggerUrl = t.webSocketDebuggerUrl.replace(/ws:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//, 'ws://' + REMOTE + '/');
  tabAdd(t.id);
  try { await fetch(base() + '/json/activate/' + t.id); } catch (e) {}   // in front: a background tab gets no rAF
  return t;
}
// close OUR tab - unless it is the remote's last page: then leave it on about:blank (a closed last tab quits that Chrome)
async function closeTarget(id, cmd) {
  try {
    const others = (await pages()).filter(t => t.id !== id);
    if (others.length) { await fetch(base() + '/json/close/' + id); tabDrop(id); return 'closed'; }
    if (cmd) { try { await Promise.race([cmd('Page.navigate', { url: 'about:blank' }), sleep(3000)]); } catch (e) {} }
    else { try { await fetch(base() + '/json/new?about:blank', { method: 'PUT' }); await fetch(base() + '/json/close/' + id); tabDrop(id); return 'closed (an about:blank tab left in its place: the last tab)'; } catch (e) {} }
    tabDrop(id);
    return 'left on about:blank (the last tab)';
  } catch (e) { return 'close failed: ' + e.message; }
}
// the page's address as the remote sees it
const pageBase = () => 'http://' + LAN_HOST + ':' + PORT;
// a FRESH PROFILE for our origin only: the remote Chrome's profile lives on, so the last run's localStorage, IndexedDB,
// caches and service worker on this origin would be read as the player's (BETA's "a fresh profile stands row 1" saw the
// previous boot's plane, 22 Dec). Only this origin is touched, never the user's other sites or the game on 8125.
async function freshOrigin(cmd) { const r = await cmd('Storage.clearDataForOrigin', { origin: pageBase(), storageTypes: 'all' }); return !(r && r.error); }
// A RIG, as the game sees one: welcome.js skips the Welcome card and the mode menu for a rig (navigator.webdriver /
// HeadlessChrome) or for localhost. The box's rigs are both. The remote page is neither (a LAN address, a headed Chrome,
// webdriver off), so PAGERIG waited 420 s on the Welcome card at 22 % (22 Dec). navigator.webdriver = true on OUR tab only.
async function asRig(cmd) { const r = await cmd('Emulation.setAutomationOverride', { enabled: true }); return !(r && r.error); }

// THE REMOTE IMPORT'S VERDICT (WS-523; pure, tools/remote_chrome_unit.js runs it). The remote import goes through the page's
// own file door (a File on #gFile), so plane_shot checks the load really ran. 22 Dec, BETA on the 1060: "0 of the 1 rows that
// differ moved" and "17 of the 19" on REAL imports - the row test compared the file's rows with the page's after the load, and
// the rows the game REWRITES on every load (clampSpec, migrations: the 2 of 892 that are never equal, cageSame 890) were
// exactly the rows left "differing" when the page already held the same or a near card. The box never ran that test.
//   mark:  a token put on the page's build log before the import (non-enumerable, never saved); still: the token read after
//          the wait ('' = the log was replaced = the load ran; null = no such door). With a mark, the mark decides alone.
//   else:  the rows: a row that differed from the page's previous card counts as MOVED when it now equals the file's OR it
//          changed from the previous card's (a rewritten row moves to its clamped value); the rows left unmoved may be the
//          game's rewrites, so up to max(2, (1 - share) x the differing rows) of them are allowed (BETA's 0 of 1 and 17 of 19
//          pass; a page that kept its card while 3 or more rows differ fails).
function importVerdict({ mark, still, before, got, want, keys, share }) {
  if (mark) return still === mark ? { ok: false, how: 'mark', why: 'the page\'s build was never reloaded: its log is the one from before the import' }
                                  : { ok: true, how: 'mark', detail: { mark: 'replaced' } };
  if (!before || !keys || !keys.length) return { ok: true, how: 'none' };
  const eq = (x, y) => typeof x === 'number' && typeof y === 'number' && Math.abs(x - y) <= 1e-6 * Math.max(1, Math.abs(y));
  const diff = keys.filter(k => !eq(before[k], want[k]));
  const moved = diff.filter(k => eq(got[k], want[k]) || (typeof got[k] === 'number' && !eq(got[k], before[k]))).length;
  const detail = { differing: diff.length, taken: moved };
  if (diff.length - moved > Math.max(2, (1 - (share || 0.9)) * diff.length)) return { ok: false, how: 'rows', detail, why: moved + ' of the ' + diff.length + ' rows that differ from the page\'s previous card moved' };
  return { ok: true, how: 'rows', detail };
}

module.exports = { enabled, importVerdict, REMOTE, LAN_HOST, PORT, lock, unlock, lockFile, openTarget, closeTarget, pages, pageBase, freshOrigin, asRig,
                   sweepOwn, holdsLock, tabsFile, _tabs: { read: tabsRead, add: tabAdd, drop: tabDrop },
                   lockStale, othersFrom, refuseIfShared, beatStep, BEAT_SOURCE, BEAT_MS, startBeat };
