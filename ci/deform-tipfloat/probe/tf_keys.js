// node tf_keys.js <build> [whole]: the snapshot's mats keys (sorted) with plane / ves, and each group's vertex count
if (process.argv[3] === 'whole') process.env.QS_VESSELS = '1';
const path = require('path'), T = path.join(process.cwd(), 'tools');
if (process.argv[3] === 'whole') { const SH = require(path.join(T, '_scene_headless.js')); const sb = SH.sceneBuild; SH.sceneBuild = (s, o) => sb(s, Object.assign({}, o, { whole: true })); }
const WL = require(path.join(T, '_dmg_wall_lib.js')); const r = WL.snapshotOf(process.argv[2]); const s = r.snap;
console.log('off ' + JSON.stringify(s.off));
for (const k of Object.keys(s.mats).sort()) console.log(k + ' plane=' + (s.mats[k].plane == null ? '-' : s.mats[k].plane) + ' nv=' + (s.groups[k] ? s.groups[k].pos.length / 3 : '-'));
console.log('parts ' + (s.parts || []).length + ': ' + (s.parts || []).map(p => p.kind + (p.surf ? ':' + p.surf : '')).join(','));
