#!/usr/bin/env node
// _stripinc_check.js - GATE STRIPINC (WS-132, 30 Nov 2026): AFTER A SCENERY EDIT, THE STRIPS STOOD AGAIN ONE BY ONE ARE THE
// STRIPS A FULL REPAINT STANDS.
//
// The user (30 Nov): "Any action on a runway, any site building, any road is taking almost 30 seconds to update." 20 s of
// it (node, the user's AFB (23), 23 strips) was render_world's repaintStrips standing EVERY premises strip again because
// one was concerned. Now (stripIncOn) only the concerned strips are taken down and stood again - a strip whose composed
// record changed, a new or a gone one, one the edit's box reaches, and their neighbours within 60 m - and the strips are
// no longer merged at load (stripMergeOn: ?stripmerge=1 for the old merge), so the first edit is incremental too.
// The page in node (tools/_page_node.js, the house worker on a thread; the geometry's arrays kept for the digest), booted
// on the shipped island, the scenery editor open (window.PREMISES_HOST_OPEN), then for each edit - a site near a strip,
// a strip's length, a road point near a strip:
//   the editor's commit (R.setRecord, R.rebuild with the edit's box, the game's refreshGround + repaintStrips(box)) with
//   the incremental repaint, the strips' DIGEST (every object each strip stands: its name, renderOrder, position, scale,
//   visibility, every geometry attribute's bytes and the index) - then a FULL repaint of the same world
//   (window.FLYDIY_STRIPINC = false; repaintStrips()) and its digest: THE SAME, strip by strip.
//   Read apart, because they are not the repaint's and differ between ANY two stands of the same strip (shown on the load
//   against a full repaint, 30 Nov): the pavement table's ROW NUMBER (aPavId: build order - the row's content, its
//   material's uniforms, is hashed in its place), the SOCK's place (the wind sets it every frame: its shape is read) and the
//   strip's ROCKS (stood a promise later by standRocks).
// CHECKS: the strips are unmerged at load; each edit took the incremental path (FLYDIY_STRIPINC_STAT.n grew) and stood
// fewer strips than there are; the per-strip digests equal the full repaint's, and the same set of strips stands.
// 2 THE MATERIAL MAP KEPT (WS-132 step 2, render_premises matKept): after every edit's rebuild the map's bytes equal a full
//   paint made then (R.materialFresh), and an edit that moves no material polygon kept them (R.materialSkip().n grew) while
//   one that moves a polygon painted them again (.painted grew).
// REPORT (node ms, never ratcheted): the incremental repaint and the full one.
//   node tools/_stripinc_check.js
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const now = () => Number(process.hrtime.bigint()) / 1e6;
const bad = [];
(async () => {
  const { openPage } = require('./_page_node.js');
  const hooks = { afterScript(n, P) { const W = P.win;
    if (typeof W.GPU_ONLY_GEO === 'function' && !W.GPU_ONLY_GEO.__keep) { W.GPU_ONLY_GEO = function () {}; W.GPU_ONLY_GEO.__keep = true; } } };   // the arrays kept for the digest
  const P = await openPage({ quiet: true, hooks, workers: /house_worker\.js/, idb: fs.mkdtempSync(path.join(os.tmpdir(), 'si-idb-')), workerWaitMs: 900000 });
  const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 3600000);
  const R = W.WORLD && W.WORLD.premises, world = W.FLIGHT_PROBE.world();
  if (!R || !W.WORLD.repaintStrips || !W.WORLD.refreshGround) { console.log('  FAIL no premises renderer / repaintStrips on the world'); console.log('GATE STRIPINC: FAIL'); process.exit(1); }
  // ---- the strips' digest: the scene's objects of each premises strip, by the id their pavement / patch / lights carry
  const strips = () => world.aerodromes.filter(a => a.premises && a.kind !== 'meadow' && a.kind !== 'water');
  const digest = () => {
    const out = {}, det = {}, scene = W.WORLD.scene;   // (det: each strip's objects line by line - a difference is named)
    for (const a of strips()) { out[a.id] = crypto.createHash('sha256'); det[a.id] = []; }
    const hx = b => crypto.createHash('sha256').update(b).digest('hex').slice(0, 10);
    const add = (h, o, D) => { const ln = { head: String(o.name || o.type) + ' ro ' + o.renderOrder + ' vis ' + o.visible + ' at ' + (o.userData.stripSock ? 'sock' : o.position.toArray().map(v => v.toFixed(2)).join(',')) }; D.push(ln);
      h.update(String(o.name || '') + '|' + o.renderOrder + '|' + o.visible + '|' + (o.userData.stripSock ? 'sock' : o.position.toArray().map(v => v.toFixed(4))) + '|' + o.scale.toArray().join(','));
      const g = o.geometry; if (!g) return;
      // (aPavId is the pavement table's ROW NUMBER - allocated in build order, so it differs between two repaints of the same
      //  strip; the row's CONTENT is its material's uniforms, hashed in its place)
      for (const k of Object.keys(g.attributes).sort()) { if (k === 'aPavId' || (k === 'aPavT' && g.attributes[k].itemSize === 4)) { if (k === 'aPavT') { const t = g.attributes[k].array; if (t && t.length) { const c = t.slice(); for (let i = 3; i < c.length; i += 4) c[i] = 0; h.update(Buffer.from(c.buffer, c.byteOffset, c.byteLength)); ln.aPavT = c.length + ':' + hx(Buffer.from(c.buffer, c.byteOffset, c.byteLength)); } }   // (POINTS36: the row is aPavT's fourth number, left out of the hash)
        const rc = rowContent(g.userData && g.userData.pavRow); h.update('row:' + rc.sum); ln.row = rc.keys; continue; }
        const ar = g.attributes[k].array; h.update(k); if (ar && ar.buffer) { const b = Buffer.from(ar.buffer, ar.byteOffset, ar.byteLength); h.update(b); ln[k] = ar.length + ':' + hx(b); } else { h.update(':freed'); ln[k] = 'freed'; } }
      if (g.index && g.index.array) { const ar = g.index.array; h.update(Buffer.from(ar.buffer, ar.byteOffset, ar.byteLength)); } };
    let n = 0, all = 0;
    // every object a strip stands carries its id (standStrip's keep: userData.stripId), in the scene's order
    // (two things a strip stands are not the repaint's to decide, and are read apart: its ROCKS - stood a promise later by
    //  standRocks, the tree maps' turn - and the SOCK's place, which the wind sets every frame: its shape is read, not its place)
    for (const o of scene.children) { const id = o.userData && o.userData.stripId; if (!id || !out[id]) continue; if (o.userData.rockBatches || /^rocks:/.test(o.name || '')) continue; add(out[id], o, det[id]); all++; if (/^pavement:/.test(o.name || '')) n++; }
    // (WS-138 step 1) a strip's windsock is the RUNWAY KIT's now (rwy_kit.js: its two meshes carry no strip id, a far one is a
    //  slot of the island's pools): its record - the strip it stands for, the pole's foot, the swivel - is hashed in its place
    //  (its pose is still the wind's, read apart as before)
    for (const s of (W.WORLD.rwyKit ? W.WORLD.rwyKit.socks() : [])) { if (!s.strip || !out[s.strip]) continue;
      const f = (s.foot || []).map(v => v.toFixed(4)).join(','), p = s.pole.map(v => v.toFixed(4)).join(',');
      det[s.strip].push({ head: 'kitsock at ' + f + ' swivel ' + p }); out[s.strip].update('kitsock|' + f + '|' + p); all++; }
    const r = {}; for (const id of Object.keys(out)) r[id] = out[id].digest('hex').slice(0, 16);
    return { per: r, det, meshes: n, objects: all, merged: scene.children.filter(o => o.name === 'pavement:merged').length };
  };
  const val = v => (v === null || v === undefined) ? null : (typeof v === 'number' || typeof v === 'boolean' || typeof v === 'string') ? v
    : v.isTexture ? 'tex:' + (v.name || '') + ':' + (v.image ? (v.image.width | 0) + 'x' + (v.image.height | 0) : '') : typeof v.toArray === 'function' ? v.toArray()
    : (Array.isArray(v) || ArrayBuffer.isView(v)) ? Array.from(v, val) : typeof v;
  const rowContent = m => { if (!m || !m.uniforms) return { sum: 'none', keys: {} }; const o = {}, keys = {}; for (const k of Object.keys(m.uniforms).sort()) { o[k] = val(m.uniforms[k] && m.uniforms[k].value); keys[k] = crypto.createHash('sha256').update(JSON.stringify(o[k])).digest('hex').slice(0, 8); }
    return { sum: crypto.createHash('sha256').update(JSON.stringify(o)).digest('hex').slice(0, 16), keys }; };
  // the first lines of a strip that differ between two digests: which object, which attribute or uniform
  const whyDiff = (A, B, id) => { const a = A.det[id] || [], b = B.det[id] || [], out = []; if (a.length !== b.length) out.push(a.length + ' / ' + b.length + ' objects');
    for (let i = 0; i < Math.min(a.length, b.length) && out.length < 4; i++) { const x = a[i], y = b[i]; const ks = new Set([...Object.keys(x), ...Object.keys(y)]);
      for (const k of ks) { if (k === 'row') { for (const u of new Set([...Object.keys(x.row || {}), ...Object.keys(y.row || {})])) if ((x.row || {})[u] !== (y.row || {})[u]) out.push('#' + i + ' ' + x.head.split(' ')[0] + ' row uniform ' + u); }
        else if (x[k] !== y[k]) out.push('#' + i + ' ' + k + ': ' + String(x[k]).slice(0, 70) + ' / ' + String(y[k]).slice(0, 70)); } }
    return out.slice(0, 6).join(' | '); };
  const STAT = () => Object.assign({}, W.FLYDIY_STRIPINC_STAT || {});
  // THE DAY'S TICK after a repaint, before its digest: a weather strip's pavement row carries the soil's rung as it was when the
  // strip was stood, and the world re-applies the current rung at its next day tick (render_world wxGroundFrame, from dayApply) -
  // two stands minutes apart differ there until then (shown 30 Nov: w6 / w8's uWet, puddle depth, ruts' knobs)
  const dayTick = () => { try { if (W.WORLD.relight) W.WORLD.relight(); const a = world.aerodromes.find(q => q.id === 'HOME') || { x: 0, z: 0 }; W.WORLD.worldUpdate([a.x, 30, a.z]); } catch (e) { bad.push('the day tick threw: ' + (e && e.message)); } };
  const d0 = digest();
  console.log('GATE STRIPINC - build ' + W.FLYDIY_BUILD + '; ' + strips().length + ' premises strips, ' + d0.meshes + ' pavement meshes, ' + d0.objects + ' objects the strips stand, ' + d0.merged + ' merged at load');
  if (d0.merged) bad.push('the strips are merged at load (' + d0.merged + ' merged meshes): the first edit could not be incremental');
  if (!d0.meshes) bad.push('no strip pavement mesh found: the gate compared nothing');
  if (!(W.WORLD.rwyKit && W.WORLD.rwyKit.socks().some(s => s.strip))) bad.push('no strip windsock found in the runway kit (WS-138): the socks were compared to nothing');
  // ---- the editor open, and its commits
  W.PREMISES_HOST_OPEN = true;
  const O = () => world.premises.overlay;
  const toWorldBox = b => { const F = O().frame, c = [F.toWorld(b.x0, b.z0), F.toWorld(b.x1, b.z0), F.toWorld(b.x1, b.z1), F.toWorld(b.x0, b.z1)];
    return { x0: Math.min(...c.map(q => q[0])), z0: Math.min(...c.map(q => q[1])), x1: Math.max(...c.map(q => q[0])), z1: Math.max(...c.map(q => q[1])) }; };
  const near = (x, z, pad) => world.aerodromes.some(a => a.premises && Math.hypot(a.x - x, a.z - z) < (+a.len || 0) / 2 + pad);
  const rec0 = JSON.parse(JSON.stringify(R.record)), L = rec0.layers;
  const F = O().frame;
  const EDITS = [];
  { const i = (L.sites || []).findIndex(s => Array.isArray(s.c) && (() => { const w = F.toWorld(s.c[0], s.c[1]); return near(w[0], w[1], 140); })());
    if (i >= 0) EDITS.push({ what: 'a site near a strip (' + L.sites[i].id + ')', layer: 'sites', i, edit: e => { e.c[0] += 4; }, box: e => ({ x0: e.c[0] - 30, z0: e.c[1] - 30, x1: e.c[0] + 34, z1: e.c[1] + 30 }) }); }
  { const i = (L.runways || []).findIndex(r => Array.isArray(r.c) && r.len > 300);
    if (i >= 0) EDITS.push({ what: 'a strip\'s length (' + L.runways[i].id + ')', layer: 'runways', i, edit: e => { e.len += 10; }, box: e => { const h = e.len / 2 + 30; return { x0: e.c[0] - h, z0: e.c[1] - h, x1: e.c[0] + h, z1: e.c[1] + h }; } }); }
  { const i = (L.roads || []).findIndex(r => r.pts && r.pts.length >= 3 && !r.runway && (() => { const q = r.pts[Math.floor(r.pts.length / 2)], w = F.toWorld(q[0], q[1]); return near(w[0], w[1], 140); })());
    if (i >= 0) EDITS.push({ what: 'a road point near a strip (' + L.roads[i].id + ')', layer: 'roads', i, edit: e => { e.pts[Math.floor(e.pts.length / 2)][0] += 3; }, box: e => { const q = e.pts[Math.floor(e.pts.length / 2)]; return { x0: q[0] - 25, z0: q[1] - 25, x1: q[0] + 28, z1: q[1] + 25 }; } }); }
  { const i = (L.material || []).findIndex(m => m.poly && m.poly.length >= 3 && m.set && !m.look);
    if (i >= 0) EDITS.push({ what: 'a material polygon corner (' + L.material[i].id + ')', layer: 'material', i, mat: true, edit: e => { e.poly[0][0] += 3; },
      box: e => { let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (const q of e.poly) { x0 = Math.min(x0, q[0]); z0 = Math.min(z0, q[1]); x1 = Math.max(x1, q[0]); z1 = Math.max(z1, q[1]); } return { x0: x0 - 10, z0: z0 - 10, x1: x1 + 10, z1: z1 + 10 }; } }); }
  if (EDITS.length < 2) bad.push('only ' + EDITS.length + ' edits found near a strip on the shipped island: the gate compared too little');
  // THE EYE ORIGIN'S CONVENTION (WS-812, A0 28 Dec): every pavement-program mesh at whole metres, or an eye mesh at the tag - at load
  // and after every player edit below (pavement.js eyeAudit; the island's roads and aprons must be eye meshes)
  const eyeAudit = (when, need) => { const PV = W.PAVEMENT, A = PV && PV.eyeAudit ? PV.eyeAudit(W.WORLD.scene) : null;
    if (!A) { bad.push(when + ': no PAVEMENT.eyeAudit'); return; }
    console.log('  the eye origin, ' + when + ': ' + A.n + ' pavement meshes, ' + A.eye + ' at the eye, ' + A.whole + ' at whole metres' + (A.bad.length ? ', ' + A.bad.length + ' RED' : ''));
    for (const x of A.bad.slice(0, 6)) bad.push(when + ': ' + x);
    if (need && PV.EYE.on && !A.eye) bad.push(when + ': no road or apron stands at the eye'); };
  W.WORLD.worldUpdate([0, 30, 0]); eyeAudit('at load', true);
  let rec = rec0;
  for (const E of EDITS) {
    rec = JSON.parse(JSON.stringify(rec));
    const e = rec.layers[E.layer][E.i], b0 = E.box(e); E.edit(e); const b1 = E.box(e);
    const bbox = { x0: Math.min(b0.x0, b1.x0), z0: Math.min(b0.z0, b1.z0), x1: Math.max(b0.x1, b1.x1), z1: Math.max(b0.z1, b1.z1) };
    const m0 = R.materialSkip ? R.materialSkip() : null;
    R.setRecord(rec); R.rebuild({ layer: E.layer, bbox, pad: 2 });
    { const m1 = R.materialSkip ? R.materialSkip() : null, fr = R.materialFresh ? R.materialFresh() : null;
      if (!m1 || !fr) bad.push(E.what + ': no materialSkip / materialFresh on the renderer');
      else { const kept = m1.n > m0.n, painted = m1.painted > m0.painted;
        console.log('  ' + E.what + ': the material map ' + (kept ? 'kept' : painted ? 'painted' : '?') + ', ' + (fr.same ? 'the same as a full paint' : 'DIFFERS from a full paint'));
        if (!fr.same) bad.push(E.what + ': the material map differs from a full paint after the edit');
        if (E.mat && !painted) bad.push(E.what + ': a material polygon moved and the map was not painted again');
        if (!E.mat && !kept) bad.push(E.what + ': no material moved and the map was painted again (the skip did not take)'); } }
    const wb = toWorldBox(bbox);
    W.WORLD.refreshGround(wb);
    const s0 = STAT(), t0 = now();
    W.FLYDIY_STRIPINC = undefined; const rp = W.WORLD.repaintStrips(wb);
    const tInc = now() - t0, s1 = STAT(); dayTick(); const dInc = digest();
    const t1 = now(); W.FLYDIY_STRIPINC = false; W.WORLD.repaintStrips(); W.FLYDIY_STRIPINC = undefined;
    const tFull = now() - t1; dayTick(); const dFull = digest();
    const inc = (s1.n || 0) > (s0.n || 0), stood = s1.last ? s1.last.stood : null, of = s1.last ? s1.last.of : strips().length;
    const ids = [...new Set([...Object.keys(dInc.per), ...Object.keys(dFull.per)])], diff = ids.filter(id => dInc.per[id] !== dFull.per[id]);
    console.log('  ' + E.what + ': ' + (rp === false ? 'no strip concerned (none stood); ' : '') + 'incremental ' + (inc ? 'yes, ' + stood + ' of ' + of + ' strips stood' : 'NO') + ' in ' + tInc.toFixed(0) + ' ms; the full repaint ' + tFull.toFixed(0) + ' ms; ' + (ids.length - diff.length) + ' of ' + ids.length + ' strips the same' + (diff.length ? ' - DIFFER: ' + diff.join(', ') : ''));
    // (a strip's own edit takes the incremental way too since the safe line was lifted - E.full is for ?stripinc=safe's line)
    if (rp === false) { if (!E.mat) bad.push(E.what + ': the edit near a strip concerned no strip'); }
    else if (E.full) { if (inc) bad.push(E.what + ': a strip record moved and the repaint was incremental (the safe line says full)'); }
    else if (!inc) bad.push(E.what + ': the repaint was not incremental');
    else if (!E.full && !(stood < of)) bad.push(E.what + ': the incremental repaint stood every strip (' + stood + ' of ' + of + ')');
    if (dInc.meshes !== dFull.meshes || dInc.objects !== dFull.objects) bad.push(E.what + ': ' + dInc.objects + ' objects (' + dInc.meshes + ' pavement) after the incremental repaint, ' + dFull.objects + ' (' + dFull.meshes + ') after the full one');
    for (const id of diff) bad.push(E.what + ': strip ' + id + ' differs from the full repaint (' + dInc.per[id] + ' / ' + dFull.per[id] + ') - ' + whyDiff(dInc, dFull, id));
    if (dFull.merged) bad.push(E.what + ': the full repaint merged the strips (' + dFull.merged + ')');
    eyeAudit('after ' + E.what, false);
  }
  for (const b of bad) console.log('  FAIL ' + b);
  console.log('GATE STRIPINC: ' + (bad.length ? 'FAIL' : 'PASS'));
  process.exit(bad.length ? 1 : 0);
})().catch(e => { console.log('  FAIL ' + (e && e.stack || e)); console.log('GATE STRIPINC: FAIL'); process.exit(1); });
