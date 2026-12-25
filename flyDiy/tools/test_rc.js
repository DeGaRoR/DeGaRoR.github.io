// test_rc.js - the sweepOwn GUARD of remote_chrome.js (Housekeeping, 23 Dec) against a FAKE DevTools server on 127.0.0.1, never a real
// remote Chrome. Usage: node tools/test_rc.js [path to remote_chrome.js]; exit 0 = ALL OK.
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const mod = process.argv[2] || path.join(__dirname, 'remote_chrome.js');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rc-test-'));
let pages = ['T1', 'T2', 'T3', 'T4', 'KEEP'].map(id => ({ id, type: 'page' }));
const closed = [];
const srv = http.createServer((q, r) => {
  if (q.url === '/json/list') return r.end(JSON.stringify(pages));
  const m = q.url.match(/^\/json\/close\/(\w+)/); if (m) { closed.push(m[1]); pages = pages.filter(p => p.id !== m[1]); return r.end('Target is closing'); }
  r.end('{}');
});
srv.listen(0, '127.0.0.1', async () => {
  const port = srv.address().port;
  fs.writeFileSync(path.join(dir, 'hosts.json'), JSON.stringify({ box: '127.0.0.1', machines: { fake: { chrome: '127.0.0.1:' + port, port: 9 } } }));
  Object.assign(process.env, { FLYDIY_REMOTE_CHROME: 'fake', FLYDIY_REMOTE_HOSTS: path.join(dir, 'hosts.json'), FLYDIY_REMOTE_LOCKDIR: dir, FLYDIY_REMOTE_WAIT: '5' });
  const rc = require(path.resolve(mod));
  const alive = cp.spawn(process.execPath, ['-e', 'setTimeout(()=>{},60000)']);
  const tabs = [{ id: 'T1', pid: 999991, owner: 'OWNER-B', at: 'x' }, { id: 'T2', pid: 999992, at: 'x' },
                { id: 'T3', pid: alive.pid, owner: 'OWNER-A', at: 'x' }, { id: 'T4', pid: 999994, owner: 'OWNER-A', at: 'x' }];
  fs.writeFileSync(rc.tabsFile(), JSON.stringify(tabs));
  let ok = true;
  try { await rc.sweepOwn(() => {}); console.log('FAIL: sweepOwn ran without the lock'); ok = false; }
  catch (e) { console.log('1 no lock -> threw:', e.message.slice(0, 70), '| closed:', JSON.stringify(closed)); if (closed.length) ok = false; }
  await rc.lock('OWNER-A', () => {});
  const logs = []; const n = await rc.sweepOwn(m => logs.push(m));
  console.log('2 with the lock -> closed', n, JSON.stringify(closed)); logs.forEach(l => console.log('   ' + l));
  if (JSON.stringify(closed) !== '["T4"]') ok = false;
  fs.writeFileSync(rc.lockFile(), 'owner=SOMEONE\n');   // taken over
  try { await rc.sweepOwn(() => {}); console.log('FAIL: ran after the lock was taken over'); ok = false; } catch (e) { console.log('3 lock taken over -> threw'); }
  alive.kill(); srv.close(); console.log(ok ? 'ALL OK' : 'TEST FAILED'); process.exit(ok ? 0 : 1);
});
