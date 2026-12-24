// _beacon_tie_fleet.js (WS-554 D diag, not for merging) - which cards' lamp sites the top slice's tie rule moves on a
// fresh build: every plane-list row with a file (not deleted) and every builds/player card, each booted in the node page
// (the INSTANT way: the card as the page's wip, fleet off), the instrumented light layer recording, per top slice, the
// bins whose point the tie rule moved from where the old strict '>' left it. One line a card.
//   node tools/_beacon_tie_fleet.js [--only a,b]   (from flyDiy/)
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const argv = process.argv.slice(2), oi = argv.indexOf('--only'), ONLY = oi >= 0 ? argv[oi + 1].split(',') : null;
const L = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/plane_lists.json'), 'utf8')).planes;
const cards = [];
for (const r of L) if (r.file && !r.deleted && fs.existsSync(path.join(ROOT, r.file)) && !cards.some(c => c.file === r.file)) cards.push({ name: 'list:' + r.n + ' ' + r.name, file: r.file });
for (const f of fs.readdirSync(path.join(ROOT, 'builds/player')).filter(f => f.endsWith('.json')).sort()) {
  const file = 'builds/player/' + f; if (!cards.some(c => c.file === file)) cards.push({ name: 'player ' + f, file });
}
const ONE = argv.indexOf('--one') >= 0 ? argv[argv.indexOf('--one') + 1] : null;
if (!ONE) {   // each card in its own process (a node page a process: nothing carries over, nothing piles up)
  const { spawnSync } = require('child_process'); let moved = 0, failed = 0;
  console.log('cards ' + cards.length);
  for (const c of cards) { if (ONLY && !ONLY.some(o => c.file.includes(o) || c.name.includes(o))) continue;
    const r = spawnSync(process.execPath, ['--max-old-space-size=4096', __filename, '--one', c.file, '--name', c.name], { cwd: ROOT, encoding: 'utf8', timeout: 900000 });
    const line = ((r.stdout || '').split('\n').filter(l => /^(MOVED|same|FAILED) /.test(l))[0]) || ('FAILED ' + c.name + '  (' + c.file + ')  exit ' + r.status + ' ' + String(r.stderr || '').trim().split('\n').slice(-1)[0]);
    if (/^MOVED/.test(line)) moved++; if (/^FAILED/.test(line)) failed++; console.log(line); }
  console.log('TIEFLEET: ' + moved + ' card(s) moved, ' + failed + ' failed'); process.exit(0);
}
(async () => {
  const { openPage } = require('./_page_node.js');
  let moved = 0, failed = 0;
  const ni = argv.indexOf('--name');
  for (const c of [{ file: ONE, name: ni >= 0 ? argv[ni + 1] : ONE }]) {
    const t0 = Date.now();
    try {
      const P = await openPage({ quiet: true, storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, c.file), 'utf8') }, query: 'fleet=0',
        hooks: { afterScript(name, Pg) { if (!Pg.win.__TIE_DBG) Pg.win.__TIE_DBG = []; } } });
      const W = P.win;
      await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
      await P.until(() => !!W.CAGE_UI, 60000);
      await P.until(() => false, 6000);
      await P.until(() => !(W.TANK_NOSE_PENDING && W.TANK_NOSE_PENDING()) && !(W.TANK_COMMIT_PENDING && W.TANK_COMMIT_PENDING()), 60000).catch(() => {});
      await P.until(() => false, 1500);
      const R = (W.__TIE_DBG || []).slice(), hosts = {};
      let calls = 0; for (const r of R) { calls++; if (r.ch.length) (hosts[r.host] = hosts[r.host] || []).push(JSON.stringify(r.ch)); }
      let lamps = 0; try { W.CAGE_SCENE.traverse(o => { if (/^edLamp_/.test(o.name || '')) lamps++; }); } catch (e) {}
      const hk = Object.keys(hosts);
      if (hk.length) moved++;
      console.log((hk.length ? 'MOVED  ' : 'same   ') + c.name + '  (' + c.file + ')  slices ' + calls + '  lamps ' + lamps +
        (hk.length ? '  ' + hk.map(h => h + ' ' + [...new Set(hosts[h])].join(' ')).join(' | ') : '') + '  ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s');
      try { P.close && P.close(); } catch (e) {}
    } catch (e) { failed++; console.log('FAILED ' + c.name + '  (' + c.file + ')  ' + (e && e.message)); }
  }
  process.exit(0);
})();
