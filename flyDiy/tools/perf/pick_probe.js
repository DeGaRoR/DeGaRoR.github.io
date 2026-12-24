#!/usr/bin/env node
// pick_probe.js - WS-556 (the user, 23 Dec: "wherever you click/select, you select the retractable wheels. Their mouse hit
// target is far too large, and even seem to ignore elements in front"). The garage's click is app.js pickAt: ONE ray into
// the stand, the hits nearest first, the first visible one that is not the highlight answers. This probe casts the same
// ray over a grid of the garage's screen (the page in node, tools/_page_node.js) and says, for every point, which object
// answers first and what kind it is (Mesh / Line / LineSegments / Points), and what would answer if lines and points were
// not clickable. A Line's ray test takes three.js's params.Line.threshold, 1 m by default: a wireframe overlay answers
// a click up to a metre off it, and its hit distance is the ray's point nearest the line, so it can come before the skin.
//   node tools/perf/pick_probe.js --build builds/candidates/dc3_2026-10.json [--grid 48x28] [--out probe.json]
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const BUILD = opt('build', 'builds/candidates/dc3_2026-10.json'), OUT = opt('out', 'pick_probe.json');
const [GX, GY] = opt('grid', '48x28').split('x').map(Number);
(async () => {
  const { openPage } = require('../_page_node.js');
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, BUILD), 'utf8') }, query: opt('query', 'fleet=0') });
  const W = P.win, T = W.THREE;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
  await P.until(() => !!W.CAGE_UI && !!W.FLIGHT_PROBE, 60000);
  await P.until(() => false, 8000);
  const FP = W.FLIGHT_PROBE, cam = typeof FP.camera === 'function' ? FP.camera() : FP.camera, G = FP.garage();   // (app.js: camera: () => camera)
  // the stand: the group the pick casts into is app.js's edSitP; found here as the parent of the cage's layers
  let stand = null; const all = [];
  G.scene.traverse(o => { all.push(o); if (!stand && /^cageLayer:/.test(o.name || '')) stand = o.parent; });
  if (!stand) { console.log('no cage layer in the scene'); process.exit(2); }
  cam.updateMatrixWorld(true); stand.updateMatrixWorld(true);
  const kinds = {}; stand.traverse(o => { const k = o.isMesh ? 'Mesh' : o.isLineSegments ? 'LineSegments' : o.isLine ? 'Line' : o.isPoints ? 'Points' : null; if (k) kinds[k] = (kinds[k] || 0) + 1; });
  const chain = o => { let p = o, name = '', layer = ''; while (p && p !== stand) { const n = p.name || ''; if (/^cageLayer:/.test(n)) layer = n.slice(10); else if (!name && n) name = n; p = p.parent; } return { name, layer }; };
  const owner = o => { const m = Array.isArray(o.material) ? o.material[0] : o.material; return (m && m.userData && m.userData.progOwner) || ''; };
  const kind = o => o.isMesh ? 'Mesh' : o.isLineSegments ? 'LineSegments' : o.isLine ? 'Line' : o.isPoints ? 'Points' : o.type;
  const shown = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  const rc = new T.Raycaster(); const ndc = new T.Vector2();
  // the page's own pick (app.js pickAt through FLIGHT_PROBE), on the same grid: what a click really answers
  const cv = [...W.document.querySelectorAll('canvas')].map(c => [c, c.getBoundingClientRect()]).find(x => x[1].width > 0);
  const gearMesh = o => { const c = chain(o); return /gear/i.test(c.layer) || /^ed(Leg|Wheel|Strut|Door|Well|Lv|Brace|Act)/.test(c.name); };
  const PK = { canvas: cv ? [cv[1].width, cv[1].height] : null, answered: 0, gear: 0, gearWhereSurfaceIsNot: 0, gearOnEmpty: 0, partOnEmpty: 0, examples: [] };
  const R = { build: BUILD, grid: [GX, GY], lineThreshold: rc.params.Line.threshold, kinds, cells: 0, lineFirst: 0, hiddenFirst: 0, byOwner: {}, examples: [] };
  for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) {
    ndc.set(-1 + (2 * i + 1) / GX, 1 - (2 * j + 1) / GY);
    rc.setFromCamera(ndc, cam);
    if (cv && FP.pickAt) {
      const a = FP.pickAt(cv[1].left + (ndc.x + 1) / 2 * cv[1].width, cv[1].top + (1 - ndc.y) / 2 * cv[1].height);
      const meshes = rc.intersectObject(stand, true).filter(h => h.object.isMesh && shown(h.object) && !(h.object.userData && h.object.userData.edHi));
      const isGear = a && (a.layer && /gear/i.test(a.layer) || /^ed(Leg|Wheel|Strut|Door|Well|Lv|Brace|Act)/.test(a.name || ''));
      if (a && (a.layer || a.section)) PK.answered++;
      if (isGear) { PK.gear++;
        if (!meshes.length) PK.gearOnEmpty++; else if (!gearMesh(meshes[0].object)) PK.gearWhereSurfaceIsNot++;
        if (PK.examples.length < 10 && (!meshes.length || !gearMesh(meshes[0].object))) PK.examples.push({ ndc: [+ndc.x.toFixed(3), +ndc.y.toFixed(3)], answered: a.layer + '/' + a.name,
          drawnFirst: meshes.length ? chain(meshes[0].object).layer + '/' + chain(meshes[0].object).name : 'nothing' }); }
      else if (a && (a.layer || a.section) && !meshes.length) PK.partOnEmpty++;
    }
    const hits = rc.intersectObject(stand, true).filter(h => h.object.visible && !(h.object.userData && h.object.userData.edHi));
    if (!hits.length) continue;
    R.cells++;
    const first = hits[0], o = first.object;
    const surf = hits.find(h => h.object.isMesh && shown(h.object));
    if (!o.isMesh) {
      R.lineFirst++;
      const key = kind(o) + ' | ' + (owner(o) || '?') + ' | ' + chain(o).layer + '/' + chain(o).name;
      const b = R.byOwner[key] = R.byOwner[key] || { n: 0, inFront: 0, empty: 0 };
      b.n++;
      if (!surf) b.empty++; else if (first.distance < surf.distance) b.inFront++;
      if (R.examples.length < 12 && (!surf || first.distance < surf.distance)) R.examples.push({ ndc: [+ndc.x.toFixed(3), +ndc.y.toFixed(3)], first: key, at: +first.distance.toFixed(3),
        instead: surf ? kind(surf.object) + ' ' + chain(surf.object).layer + '/' + chain(surf.object).name + ' at ' + surf.distance.toFixed(3) : 'nothing (empty space)' });
    } else if (!shown(o)) {
      R.hiddenFirst++;
      const key = 'hidden Mesh | ' + (owner(o) || '?') + ' | ' + chain(o).layer + '/' + chain(o).name;
      R.byOwner[key] = R.byOwner[key] || { n: 0 }; R.byOwner[key].n++;
    }
  }
  R.pickAt = PK;
  console.log(JSON.stringify(R, null, 1));
  fs.writeFileSync(OUT, JSON.stringify(R, null, 1));
  process.exit(0);
})().catch(e => { console.error('pick_probe:', e && e.stack || e); process.exit(1); });
