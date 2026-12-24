// defmap_probe.js (* Livery, 24 Dec; run from flyDiy/ of a built tree): WHICH MATERIALS GOT ?defmap=1's WHITE MAP on a
// build's flown model - in the garage (after the boot) and after the roll-out. A0's question: did the skin take it (its
// hook not yet set at the cut fold, or set on a copy)? Prints one row per distinct material: got-white | its map (other) |
// none, the type, name, progOwner, the own hook's first characters and the AEROSKIN defines. Never writes into the tree.
//   node defmap_probe.js <build.json relative to flyDiy/> <out.json>
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = process.cwd();
(async () => {
  const [build, out] = process.argv.slice(2);
  const { openPage } = require(path.join(ROOT, 'tools/_page_node.js'));
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, build), 'utf8') }, query: 'simw=0&damage=1&defmap=1' });
  const W = P.win, res = {};
  const own = m => Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile') ? m.onBeforeCompile : (m._atmoHook || null);
  const table = (label) => {
    const FP = W.FLIGHT_PROBE, M = FP && FP.model && FP.model(), g = M && M.grp;
    if (!g) { res[label] = 'no flown model'; return; }
    const seen = new Set(), rows = [];
    g.traverse(o => { if (!o.isMesh || !o.material) return; for (const m of [].concat(o.material)) { if (!m || seen.has(m)) continue; seen.add(m);
      const h = own(m), ud = m.userData || {};
      rows.push({ got: m.map ? (m.map.name === 'defmap:white' ? 'WHITE' : 'own map') : '-', type: m.type, name: m.name || '', owner: [].concat(ud.progOwner || '').join(' | '),
        hook: h ? String(h.toString()).replace(/\s+/g, ' ').slice(0, 60) : null, aeroskin: !!(m.defines && Object.keys(m.defines).some(k => /AERO/.test(k))) || /aircraft \/ skin/.test(String(ud.progOwner || '')),
        mesh: o.name || '' }); } });
    const n = { WHITE: 0, own: 0, none: 0 }; for (const r of rows) n[r.got === 'WHITE' ? 'WHITE' : r.got === '-' ? 'none' : 'own']++;
    const skinWhite = rows.filter(r => r.got === 'WHITE' && r.aeroskin);
    res[label] = { counts: n, skinWhite: skinWhite.length, white: rows.filter(r => r.got === 'WHITE'), all: rows.length };
    console.log(label + ': ' + rows.length + ' materials, WHITE ' + n.WHITE + ', own map ' + n.own + ', none ' + n.none + '; SKIN with WHITE: ' + skinWhite.length);
    for (const r of rows.filter(r => r.got === 'WHITE')) console.log('  WHITE ' + r.type + ' "' + r.name + '" [' + r.owner + '] hook=' + r.hook + ' mesh=' + r.mesh);
  };
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  table('garage');
  W.document.getElementById('bGo').click();
  const tripDone = () => { const t = W.FLYDIY_TRIPS && W.FLYDIY_TRIPS[W.FLYDIY_TRIPS.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
  await P.until(() => W.FLYDIY_TRIPS ? tripDone() : (W.BOOT.state === 'gone' && W.BOOT.set === 'rollout'), 900000);
  await P.frames(20);
  table('rollout');
  res.defmap = W.FLYDIY_DEFMAP ? W.FLYDIY_DEFMAP() : null;
  fs.writeFileSync(out, JSON.stringify(res, null, 1));
  console.log('defmap_probe DONE');
  process.exit(0);
})().catch(e => { console.error('defmap_probe FAILED', e && e.stack || e); process.exit(1); });
