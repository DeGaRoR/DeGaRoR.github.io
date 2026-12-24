// census.js (Perf Lead 24 Dec, CRAFTMERGE): the flown craft's draw objects after the roll-out, classified. Page in node (tools/_page_node.js).
//   node tools/_craftmerge_census.js <cub|cessna>   (a probe, not a gate: run on a cloud worker)
const path = require('path'), fs = require('fs');
const TREE = path.resolve(__dirname, '..', '..'), BUILD = process.argv[2] || 'cessna';
const BUILDS = { cub: null, cessna: 'builds/cessna172r_2026-11-08.json' };
(async () => {
  const { openPage } = require('./_page_node.js');
  const storage = {}; if (BUILDS[BUILD]) storage['flydiy.wip'] = fs.readFileSync(path.join(TREE, 'flyDiy', BUILDS[BUILD]), 'utf8');
  const P = await openPage({ quiet: true, storage, query: 'town=0' }); const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  W.document.getElementById('bGo').click();
  const tripDone = () => { const T = W.FLYDIY_TRIPS; const t = T && T[T.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
  await P.until(() => W.FLYDIY_TRIPS ? tripDone() : (W.BOOT.state === 'gone' && W.BOOT.set === 'rollout'), 900000);
  await P.frames(30);
  const m = W.FLIGHT_PROBE.model(), grp = m.grp, rigSet = new Set((m.rigs || []).map(r => r.mesh || r.obj || r).filter(Boolean));
  const keyOf = new Map(); for (const [k, v] of Object.entries(m.meshes || {})) if (v) keyOf.set(v, k);
  const out = []; const matKey = mt => { if (!mt) return '-'; const u = mt.userData || {}; return [mt.type, mt.color ? mt.color.getHexString() : '', mt.roughness, mt.metalness, mt.map ? mt.map.uuid.slice(0, 6) : '', mt.transparent ? 'T' : '', mt.side, mt.vertexColors ? 'vc' : '', mt.emissive ? mt.emissive.getHexString() : '', mt.customProgramCacheKey ? String(mt.customProgramCacheKey()).slice(0, 40) : '', Object.keys(u).sort().join('+')].join('|'); };
  grp.traverse(o => { if (!(o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || o.isLine || o.isPoints)) return;
    const chain = []; let p = o.parent; while (p && p !== grp) { chain.push(p.name || p.type); p = p.parent; }
    const g = o.geometry, mt = Array.isArray(o.material) ? o.material[0] : o.material;
    out.push({ n: o.name, key: keyOf.get(o) || null, chain: chain.join('<'), type: o.type, vis: o.visible, cs: o.castShadow, ro: o.renderOrder, lay: o.layers.mask,
      ud: Object.keys(o.userData || {}).sort().join(','), mat: mt ? mt.uuid.slice(0, 8) : null, mk: matKey(mt), mname: mt ? mt.name : null, tris: g && g.index ? g.index.count / 3 : g && g.attributes.position ? g.attributes.position.count / 3 : 0,
      attrs: g ? Object.keys(g.attributes).sort().join(',') : '', idx: !!(g && g.index), groups: g && g.groups ? g.groups.length : 0, morph: !!(g && g.morphAttributes && Object.keys(g.morphAttributes).length), rig: rigSet.has(o), obr: o.onBeforeRender && o.onBeforeRender.toString().length > 30 });
  });
  process.stdout.write(JSON.stringify({ build: BUILD, n: out.length, rigs: (m.rigs || []).length, list: out }));
  process.exit(0);
})().catch(e => { console.error(e && e.stack || e); process.exit(1); });
