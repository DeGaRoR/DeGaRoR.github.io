// WING-MOUNT RIG (WS-404, * Livery 22 Dec): every card with a wing-mounted engine, built twice - the statically
// determinate mount (GEN_RULES.mountDeterminate, today) and the old fans (false) - under the static load test
// (genLoadStatic) on the JOINED spec (the load door, as the game's bench): its verdict, limit / ultimate use, the first member to let go (how, class, its two nodes' tags, at
// what g), and whether that member belongs to an engine mount (a node tagged ENG / MNT / CGE).
//   node tools/_wingmount_rig.js [card.json ...]   (no argument: every builds/player card with a wing engine)
//   FLYDIY_STALE_OK=1 for a tree whose flight_core.js was built from other sources.
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname, ROOT = path.join(T, '..');
const C = require(path.join(T, 'flight_core.js'));
// THE GAME'S SPEC: the load door's join (tools/_load_build.js gameSpec), as app.js api.loadStatic reads genSpec. (22 Dec:
// on the Baron and the Lazair the joined and the raw file solve the same; the bench check's verdict is genLoadStatic's with
// the damage layer on (GEN_DAMAGE_DEFAULT) - BROKE UP at 2.2 g - while the fiche page's stepped rig (66c genFicheLoad,
// makeLoadTest, no member limits) reads HELD - over yield: two answers in the game, not a rig fault)
const LB = require(path.join(T, '_load_build.js'));
const R = C.GEN_RULES || (C.GEN && C.GEN.RULES);
const files = process.argv.slice(2).length ? process.argv.slice(2)
  : fs.readdirSync(path.join(ROOT, 'builds', 'player')).filter(f => f.endsWith('.json')).map(f => path.join(ROOT, 'builds', 'player', f));
const wingEng = s => Array.isArray(s.engines) && s.engines.some(e => e && (e.mount === 'wing' || e.at === 'wing' || e.kind === 'wing'));
const MOUNT = t => /^(ENG|MNT|CGE)/.test(String(t || ''));
const one = (spec, det) => {
  const keep = R ? R.mountDeterminate : undefined;
  if (R) R.mountDeterminate = det;
  try {
    const d = C.buildGen(JSON.parse(JSON.stringify(spec)));
    const L = C.genLoadStatic(d, { material: (spec.fuselage && spec.fuselage.material) || undefined,
      wingMaterial: typeof C.genSurfKey === 'function' ? C.genSurfKey(spec, 'wing', 0) : undefined });
    let first = '-', mount = false;
    if (L.breakFirst) {
      if (L.breakFirst.bi >= 0) {
        const b = d.beams[L.breakFirst.bi], A = d.nodes[b.a], B = d.nodes[b.b];
        mount = MOUNT(A.tag) || MOUNT(B.tag);
        first = L.breakFirst.how + ' ' + L.breakFirst.cls + ' ' + A.tag + '-' + B.tag + ' at ' + L.breakFirst.at.toFixed(1) + ' g' + (mount ? ' (A MOUNT)' : '');
      } else first = L.breakFirst.how + ' at ' + (L.breakFirst.at || 0).toFixed(1) + ' g';
    }
    return { v: L.verdict, lim: (L.limitPct || 0).toFixed(1), ult: (L.ultPct || 0).toFixed(1), first, mount, beams: d.beams.length };
  } finally { if (R) R.mountDeterminate = keep; }
};
if (!R || !('mountDeterminate' in R)) console.log('(this core has no GEN_RULES.mountDeterminate: both columns are the same build)');
let n = 0, mountFirstNew = 0;
for (const f of files) {
  let j; try { j = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { continue; }
  const raw = j.spec || j;
  if (!wingEng(raw)) continue;
  const s = LB.gameSpec(j);
  n++;
  const a = one(s, false), b = one(s, true);
  if (b.mount) mountFirstNew++;
  console.log(path.basename(f));
  console.log('   old fans    ', a.v, 'limit', a.lim + '%', 'ult', a.ult + '%', '| first:', a.first, '| beams', a.beams);
  console.log('   determinate ', b.v, 'limit', b.lim + '%', 'ult', b.ult + '%', '| first:', b.first, '| beams', b.beams);
}
console.log('WING-MOUNT RIG: ' + n + ' cards with a wing engine; a mount member first to let go (determinate): ' + mountFirstNew);
