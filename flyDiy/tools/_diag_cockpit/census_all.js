// A0 fork COCKPIT study (22 Dec), diag only, never lands: node tools/_diag_cockpit/census_all.js [--jobs N]
// one child process per plane_lists card (the layers keep module state); prints one JSON line per card
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '..', '..');
const L = require(path.join(ROOT, 'builds', 'lists', 'plane_lists.json'));
const cards = L.planes.filter(r => r.file && fs.existsSync(path.join(ROOT, r.file)));
const J = +(process.argv[process.argv.indexOf('--jobs') + 1]) || 2;
let i = 0, live = 0;
const next = () => {
  while (live < J && i < cards.length) {
    const r = cards[i++]; live++;
    cp.execFile(process.execPath, ['--max-old-space-size=2048', path.join(__dirname, 'census_one.js'), ROOT, path.join(ROOT, r.file)],
      { cwd: ROOT, timeout: 300000, maxBuffer: 1 << 24 }, (e, so) => {
        const line = (so || '').trim().split('\n').pop();
        let o; try { o = JSON.parse(line); } catch (x) { o = { file: r.file, err: e ? String(e.message).slice(0, 160) : 'no output' }; }
        o.n = r.n; o.list = r.list; o.name = r.name;
        process.stdout.write('CENSUS ' + JSON.stringify(o) + '\n');
        live--; next();
      });
  }
  if (live === 0 && i >= cards.length) process.stdout.write('CENSUS-DONE ' + cards.length + '\n');
};
next();
