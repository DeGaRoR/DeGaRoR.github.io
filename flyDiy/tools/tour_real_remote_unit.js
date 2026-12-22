// tour_real_remote_unit.js - TOUR_REAL'S REMOTE PATH, offline (A0 22 Dec 2026, beside remote_chrome_unit.js). No real
// browser, no GPU, no LAN: a fake Chrome on 127.0.0.1 (its /json endpoints and a CDP page socket, a hand-rolled WebSocket)
// and tools/tour_real.js run against it with FLYDIY_REMOTE_CHROME set. Two runs side by side, about 6 s:
//   node flyDiy/tools/tour_real_remote_unit.js        (exit 0 = all ok, 1 = a check failed)
// What it holds:
//   ERROR    a page that throws mid-run: the rig's own tab is closed by id, the user's tab untouched, never Browser.close,
//            no Chrome spawned here, the lock released, the tab record empty; the page came from the box's served origin
//            (pageBase, the machine's port), its storage cleared and the tab made a rig (navigator.webdriver) first;
//   CAP      a page that never finishes booting: --secs-cap ends the run and still closes only the rig's tab.
'use strict';
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), net = require('net'), crypto = require('crypto');
const { spawn } = require('child_process');

let bad = 0;
const ok = (c, what) => { console.log((c ? '  ok   ' : '  FAIL ') + what); if (!c) bad++; };
const freePort = () => new Promise(r => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });

// ---- one fake Chrome: /json/*, and a CDP socket per page that answers as `page(method, params)` says --------------------
function fakeChrome(page) {
  const tabs = [{ id: 'USER', type: 'page', url: 'http://example.test/' }], seen = [];
  let seq = 0;
  const srv = http.createServer((q, r) => {
    const u = q.url, send = o => { r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(o)); };
    if (u === '/json/list' || u === '/json') return send(tabs.map(t => Object.assign({}, t)));
    if (u === '/json/version') return send({ Browser: 'Fake/1' });
    if (u.startsWith('/json/new')) { const t = { id: 'T' + (++seq), type: 'page', url: 'about:blank', webSocketDebuggerUrl: 'ws://localhost:1/devtools/page/T' + seq }; tabs.push(t); return send(t); }
    let m = /^\/json\/close\/(.+)$/.exec(u);
    if (m) { const i = tabs.findIndex(t => t.id === m[1]); if (i >= 0) tabs.splice(i, 1); seen.push({ method: '(close)', id: m[1] }); return r.end(i >= 0 ? 'Target is closing' : 'No such target id'); }
    m = /^\/json\/activate\/(.+)$/.exec(u); if (m) return r.end('Target activated');
    r.statusCode = 404; r.end();
  });
  // the WebSocket: the handshake, then text frames (the client's masked, ours plain)
  srv.on('upgrade', (q, sock) => {
    const acc = crypto.createHash('sha1').update(q.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
    sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + acc + '\r\n\r\n');
    const out = o => { const b = Buffer.from(JSON.stringify(o)); const h = b.length < 126 ? Buffer.from([0x81, b.length]) : b.length < 65536 ? Buffer.from([0x81, 126, b.length >> 8, b.length & 255]) : (() => { const x = Buffer.alloc(10); x[0] = 0x81; x[1] = 127; x.writeBigUInt64BE(BigInt(b.length), 2); return x; })(); try { sock.write(Buffer.concat([h, b])); } catch (e) {} };
    let buf = Buffer.alloc(0);
    sock.on('data', d => {
      buf = Buffer.concat([buf, d]);
      for (;;) {
        if (buf.length < 2) return;
        const op = buf[0] & 15, masked = buf[1] & 128; let len = buf[1] & 127, o = 2;
        if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); o = 4; } else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); o = 10; }
        const mk = masked ? buf.slice(o, o + 4) : null; if (masked) o += 4;
        if (buf.length < o + len) return;
        const p = Buffer.from(buf.slice(o, o + len)); buf = buf.slice(o + len);
        if (mk) for (let i = 0; i < p.length; i++) p[i] ^= mk[i & 3];
        if (op === 8) { try { sock.end(); } catch (e) {} return; }
        if (op !== 1) continue;
        const m = JSON.parse(p.toString('utf8')); seen.push(m);
        const res = page(m.method, m.params || {});
        if (res !== undefined) out({ id: m.id, result: res });
      }
    });
    sock.on('error', () => {});
  });
  return { srv, tabs, seen };
}
const val = v => ({ result: { type: typeof v, value: v } });
const thrown = t => ({ exceptionDetails: { text: t } });

function runTour(name, page, extra) {
  return new Promise(async res => {
    const F = fakeChrome(page);
    await new Promise(r => F.srv.listen(0, '127.0.0.1', r));
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tr_remote_unit_'));
    const servePort = await freePort();
    const env = Object.assign({}, process.env, {
      FLYDIY_REMOTE_CHROME: '127.0.0.1:' + F.srv.address().port, FLYDIY_REMOTE_HOST: '127.0.0.1', FLYDIY_REMOTE_PORT: String(servePort),
      FLYDIY_REMOTE_HOSTS: path.join(dir, 'no_hosts.json'), FLYDIY_REMOTE_LOCKDIR: dir, FLYDIY_REMOTE_WAIT: '5' });
    const ch = spawn(process.execPath, [path.join(__dirname, 'tour_real.js'), '--out', path.join(dir, 'out'), '--order', 'HOME,w3'].concat(extra || []), { env, stdio: ['ignore', 'pipe', 'pipe'] });
    let txt = ''; ch.stdout.on('data', d => txt += d); ch.stderr.on('data', d => txt += d);
    const kill = setTimeout(() => { try { ch.kill(); } catch (e) {} }, 20000);
    ch.on('exit', code => { clearTimeout(kill); F.srv.close(); res({ name, code, txt, F, dir, servePort }); });
  });
}

(async () => {
  const t0 = Date.now();
  // ERROR: the boot ends at once, then the first unguarded evaluate throws (the rig's catch path)
  const errPage = (method, p) => {
    if (method !== 'Runtime.evaluate') return {};
    if (/BOOT\.state/.test(p.expression)) return val('gone');
    if (/button\.wplay/.test(p.expression)) return val('');
    return thrown('the fake page throws');
  };
  // CAP: the boot never ends; --secs-cap 4 ends the run
  const capPage = (method, p) => (method !== 'Runtime.evaluate' ? {} : /BOOT\.state/.test(p.expression) ? val('loading') : val(''));
  const [E, C] = await Promise.all([runTour('ERROR', errPage), runTour('CAP', capPage, ['--secs-cap', '4'])]);
  for (const R of [E, C]) {
    console.log(R.name + ' (exit ' + R.code + ')');
    const own = R.F.seen.filter(m => m.method === '(close)').map(m => m.id);
    const methods = R.F.seen.map(m => m.method);
    const nav = R.F.seen.find(m => m.method === 'Page.navigate');
    ok(R.code === 3, 'the run ends with exit 3 (' + R.code + ')');
    ok(own.length === 1 && /^T\d+$/.test(own[0]) && !R.F.tabs.some(t => t.id === own[0]), 'its own tab closed by id (' + own.join(',') + ')');
    ok(R.F.tabs.some(t => t.id === 'USER') && !own.includes('USER'), 'the user\'s tab never touched');
    ok(!methods.includes('Browser.close'), 'never Browser.close on the remote');
    ok(!/chrome pid/.test(R.txt), 'no Chrome spawned on this machine');
    ok(nav && nav.params.url.split('?')[0] === 'http://127.0.0.1:' + R.servePort + '/flyDiy/index.html','the page from the box\'s served origin (' + (nav && nav.params.url) + ')');
    const iClr = methods.indexOf('Storage.clearDataForOrigin'), iRig = methods.indexOf('Emulation.setAutomationOverride'), iNav = methods.indexOf('Page.navigate');
    ok(iClr >= 0 && iRig >= 0 && iClr < iNav && iRig < iNav, 'its origin cleared and the tab made a rig before the page');
    ok(!fs.readdirSync(R.dir).some(f => /^remote_gpu_.*\.lock$/.test(f)), 'the lock released');
    ok(!fs.readdirSync(R.dir).some(f => /\.tabs$/.test(f)) || !JSON.parse(fs.readFileSync(path.join(R.dir, fs.readdirSync(R.dir).find(f => /\.tabs$/.test(f))), 'utf8')).length, 'the tab record empty');
    if (R.name === 'CAP') ok(/--secs-cap 4 s reached/.test(R.txt), 'the cap ended it');
    if (bad) console.log(R.txt.split('\n').slice(-12).join('\n'));
    try { fs.rmSync(R.dir, { recursive: true, force: true }); } catch (e) {}
  }
  console.log((bad ? 'TOUR_REAL_REMOTE_UNIT: FAIL (' + bad + ')' : 'TOUR_REAL_REMOTE_UNIT: ok') + ' · ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  process.exit(bad ? 1 : 0);
})();
