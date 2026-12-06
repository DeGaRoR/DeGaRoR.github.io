#!/usr/bin/env node
// _rollreal_settings.js - WHAT A SETTINGS CHANGE BUILDS AFTER THE ROLL-OUT (G1119): dev.html in node, the Cub rolled out, 60
// flight frames at the stand, then the ratchet's settings probe (rollout_perf --settings: GFX.set + FLYDIY_SETTLE, one change
// at a time, each waited out): per change, the trip's steps that ran, the programs made (renderer.info.programs) and who
// wears them. Run it with and without the world roll (--q rollreal=0) and diff.
//   node tools/_rollreal_settings.js <out.json> [--q 'rollreal=0'] [--cooked] [--settings 'shadows=off,shadows=full,...']
'use strict';
const fs = require('fs');
const { openPage } = require('./_page_node.js');
const argv = process.argv.slice(2);
const OUT = argv[0];
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const SETS = arg('settings', 'shadows=off,shadows=full,preset=potato,preset=gamer').split(',').map(x => x.split('='));
(async () => {
  const COOKED = argv.includes('--cooked');
  const P = await openPage({ quiet: true, wip: 'default', query: [COOKED ? '' : 'parkcook=0', arg('q', '')].filter(Boolean).join('&') });
  const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
  await P.frames(30);
  const last = () => { const L = W.FLYDIY_TRIPS || []; return L[L.length - 1]; };
  let n0 = (W.FLYDIY_TRIPS || []).length;
  W.document.getElementById('bGo').click();
  await P.until(() => { const L = W.FLYDIY_TRIPS || []; const t = L[L.length - 1]; return L.length > n0 && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'; }, 900000);
  await P.frames(60);
  const R = W.FLYDIY_RENDERER, out = { q: arg('q', ''), anim: last().anim, changes: [] };
  const scenes = () => [['', W.WORLD.scene], ['far:', W.WORLD.far && W.WORLD.far.scene], ['cover:', W.WORLD.cover && W.WORLD.cover.scene]].filter(x => x[1] && x[1].traverse);
  for (const [k, v] of SETS) {
    const p0 = new Set(R.info.programs);
    n0 = (W.FLYDIY_TRIPS || []).length;
    const vv = /^-?[0-9.]+$/.test(v) ? +v : v;
    W.GFX.set(k, vv); if (typeof W.FLYDIY_SETTLE === 'function') W.FLYDIY_SETTLE(k);
    await P.until(() => W.BOOT.state === 'gone' && !(W.BOOT.busy && W.BOOT.busy()), 900000);
    await P.frames(20);
    const fresh = new Set(R.info.programs.filter(p => !p0.has(p))), who = {};
    for (const [tag, sc] of scenes()) sc.traverse(o => { for (const m of (o.material ? [].concat(o.material) : [])) { if (!m) continue; const pr = R.properties.get(m);
      const ps = [pr.currentProgram].concat(pr.programs ? [...pr.programs.values()] : []);
      if (ps.some(x => fresh.has(x))) { let n = o, path = []; while (n && path.length < 3) { if (n.name) path.push(n.name); n = n.parent; }
        const key = tag + (path.reverse().join('/') || o.type) + ' | ' + (m.name || m.type) + (o.visible ? '' : ' [hidden]'); who[key] = (who[key] || 0) + 1; } } });
    const L = W.FLYDIY_TRIPS || [], t = L.length > n0 ? L[L.length - 1] : null;
    const row = { change: k + '=' + v, trip: t ? t.kind : null, ran: t && t.steps ? t.steps.filter(s => s.ran).map(s => s.id) : [], programs: fresh.size,
      who: Object.entries(who).sort((a, b) => b[1] - a[1]).map(([k2, n]) => n + ' ' + k2) };
    out.changes.push(row);
    console.log('  ' + row.change.padEnd(16) + ' trip ' + row.trip + ' ran [' + row.ran.join(' ') + '] programs ' + row.programs);
  }
  fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
  console.log('ROLLREAL SETTINGS -> ' + OUT);
  process.exit(0);
})().catch(e => { console.log(e && e.stack); process.exit(1); });
