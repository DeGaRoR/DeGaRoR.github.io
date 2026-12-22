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
// (its mtime). The rig waits (FLYDIY_REMOTE_WAIT seconds, default 3600) and writes its own on take.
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

let held = null;
async function lock(owner, log) {
  const f = lockFile(), waitS = +(process.env.FLYDIY_REMOTE_WAIT || 3600), t0 = Date.now();
  let said = false;
  for (;;) {
    let st = null; try { st = fs.statSync(f); } catch (e) {}
    if (st && Date.now() - st.mtimeMs > STALE_MS) { (log || console.log)('remote: the lock ' + f + ' is older than 30 min: taken over (' + String(fs.readFileSync(f, 'utf8')).replace(/\s+/g, ' ').slice(0, 120) + ')'); try { fs.unlinkSync(f); } catch (e) {} st = null; }
    if (!st) {
      const body = 'owner=' + (owner || 'remote_chrome') + '\npid=' + process.pid + '\nstart=' + new Date().toISOString() + '\n';
      try { fs.writeFileSync(f, body, { flag: 'wx' }); held = { f, body }; process.on('exit', unlock); return f; } catch (e) { /* lost the race: wait again */ }
    } else if (!said) { said = true; (log || console.log)('remote: waiting for the lock ' + f + ' (' + String(fs.readFileSync(f, 'utf8')).replace(/\s+/g, ' ').slice(0, 120) + ')'); }
    if (Date.now() - t0 > waitS * 1000) throw new Error('remote: the lock ' + f + ' stayed held for ' + waitS + ' s');
    await sleep(10000);
  }
}
function unlock() {   // only our own file
  if (!held) return; try { if (fs.readFileSync(held.f, 'utf8') === held.body) fs.unlinkSync(held.f); } catch (e) {} held = null;
}

async function pages() { return (await (await fetch(base() + '/json/list')).json()).filter(t => t.type === 'page'); }
// a NEW tab of our own; its socket's address names the remote host (Chrome writes localhost/127.0.0.1 behind a portproxy)
async function openTarget() {
  const t = await (await fetch(base() + '/json/new?about:blank', { method: 'PUT' })).json();
  t.webSocketDebuggerUrl = t.webSocketDebuggerUrl.replace(/ws:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//, 'ws://' + REMOTE + '/');
  try { await fetch(base() + '/json/activate/' + t.id); } catch (e) {}   // in front: a background tab gets no rAF
  return t;
}
// close OUR tab - unless it is the remote's last page: then leave it on about:blank (a closed last tab quits that Chrome)
async function closeTarget(id, cmd) {
  try {
    const others = (await pages()).filter(t => t.id !== id);
    if (others.length) { await fetch(base() + '/json/close/' + id); return 'closed'; }
    if (cmd) { try { await Promise.race([cmd('Page.navigate', { url: 'about:blank' }), sleep(3000)]); } catch (e) {} }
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

module.exports = { enabled, REMOTE, LAN_HOST, PORT, lock, unlock, lockFile, openTarget, closeTarget, pages, pageBase, freshOrigin, asRig };
