#!/usr/bin/env node
// editor_edit_node.js - WS-132 (30 Nov 2026): ONE SCENERY EDIT'S CPU STAGES, IN NODE, ON THE USER'S OWN FILE.
// The user (30 Nov): "Any action on a runway, any site building, any road is taking almost 30 seconds to update."
// The page in node (tools/_page_node.js, the house worker on a thread) booted on the user's scenery as the game's save
// slot (as tools/perf/editor_perf.js does in a browser), then the editor's commit replayed for one entry of each kind -
// a strip's end, a site, a road point, an area corner - by the calls premises_ui's dirty() and app.js onRebuilt make:
//   R.setRecord(rec); R.rebuild({ layer, bbox, pad: 2 })       the premises renderer (its steps: compose, patch, ...)
//   WORLD.refreshGround(worldBox); WORLD.repaintStrips(worldBox) the game's ground re-sample and the strips
//   TREE_FILL.vegChanged()                                       the cover's vegetation
// each timed on the machine's clock, the rebuild by its own steps, and under a V8 CPU profile (the top self functions).
// What node cannot see: the GPU - uploads, program links (an edit that re-keys a material re-links its programs): the
// browser run (editor_perf.js) is the proof of those. Node ms, not the box's: read ratios.
//   node --max-old-space-size=6144 tools/perf/editor_edit_node.js --file <scenery.json> [--reps 2] [--only strip,site,road,area]
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] !== undefined && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const FILE = opt('file', null), REPS = +opt('reps', 2), ONLY = opt('only', 'strip,site,road,area').split(','), QUERY = opt('query', '');
if (!FILE) { console.error('editor_edit_node: --file <scenery.json> is required'); process.exit(2); }
const TXT = fs.readFileSync(FILE, 'utf8');
const now = () => Number(process.hrtime.bigint()) / 1e6;

(async () => {
  const { openPage } = require('../_page_node.js');
  const inspector = require('inspector'); const session = new inspector.Session(); session.connect();
  const post = (m, p) => new Promise((res, rej) => session.post(m, p || {}, (e, r) => e ? rej(e) : res(r)));
  await post('Profiler.enable'); await post('Profiler.setSamplingInterval', { interval: 250 });
  const t0 = now();
  const P = await openPage({ quiet: true, query: QUERY, workers: /house_worker\.js/, idb: fs.mkdtempSync(path.join(os.tmpdir(), 'ee-idb-')), workerWaitMs: 900000,
    storage: { 'flydiy.premises.game.jolene': TXT, 'flydiy.premises.bootWip': '1' } });
  const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 3600000);
  console.log('booted in ' + ((now() - t0) / 1000).toFixed(1) + ' s (build ' + W.FLYDIY_BUILD + ')');
  const R = W.WORLD && W.WORLD.premises, PG = W.PREMISES_GEN;
  if (!R || !R.rebuild || !R.setRecord) { console.log('no premises renderer on WORLD.premises'); process.exit(1); }
  // THE EDITOR OPEN, as the game has it while the user edits: the renderer reads window.PREMISES_HOST_OPEN (its editing()),
  // which turns on the edit's box-limited paths (the patch's part build, the kept roads); R.editStart is the open's own
  // draw (outlines, handles, the strips' taxi patterns) on the record it stands. --closed: the editor shut (the old run).
  if (!argv.includes('--closed')) { W.PREMISES_HOST_OPEN = true; const te = now(); const fast = R.editStart ? R.editStart(R.record) : false; console.log('the editor open: editStart ' + fast + ' in ' + (now() - te).toFixed(0) + ' ms'); }
  const rec0 = JSON.parse(JSON.stringify(R.record));
  const L = rec0.layers;
  console.log('the record: ' + ['runways', 'roads', 'sites', 'areas', 'objects', 'zones'].map(k => k + ' ' + ((L[k] || []).length)).join(', '));
  // ---- one entry of each kind, and the edit the hand makes on it
  const ptsOf = e => e.pts || e.poly || (e.foot) || null;
  const boxOf = (e, pad) => { const p = ptsOf(e); if (p && p.length) { let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (const q of p) { const x = Array.isArray(q) ? q[0] : q.x, z = Array.isArray(q) ? q[1] : q.z; x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); } return { x0: x0 - pad, z0: z0 - pad, x1: x1 + pad, z1: z1 + pad }; }
    const c = Array.isArray(e.c) ? e.c : (e.at ? [e.at.x, e.at.z] : [e.x, e.z]), x = +c[0], z = +c[1], r = Math.max(+e.len || 0, +e.r || 0, 30) / 2 + pad; return isFinite(x) && isFinite(z) ? { x0: x - r, z0: z - r, x1: x + r, z1: z + r } : null; };
  const union = (a, b) => (!a ? b : !b ? a : { x0: Math.min(a.x0, b.x0), z0: Math.min(a.z0, b.z0), x1: Math.max(a.x1, b.x1), z1: Math.max(a.z1, b.z1) });
  const pickLast = (arr, ok) => { for (let i = arr.length - 1; i >= 0; i--) if (ok(arr[i])) return i; return -1; };
  const KINDS = {
    strip: { layer: 'runways', find: r => pickLast(r.layers.runways || [], e => Array.isArray(e.c) && e.len > 0), edit: e => { e.len = +e.len + 10; } },   // (a strip's end released: its length)
    site: { layer: 'sites', find: r => pickLast(r.layers.sites || [], e => Array.isArray(e.c) || isFinite(+e.x) || (e.at && isFinite(+e.at.x))), edit: e => { if (Array.isArray(e.c)) e.c[0] = +e.c[0] + 4; else if (isFinite(+e.x)) e.x = +e.x + 4; else e.at.x = +e.at.x + 4; } },
    road: { layer: 'roads', find: r => pickLast(r.layers.roads || [], e => e.pts && e.pts.length >= 3 && !e.runway), edit: e => { const q = e.pts[Math.floor(e.pts.length / 2)]; q[0] += 3; } },
    area: { layer: 'areas', find: r => pickLast(r.layers.areas || [], e => e.poly && e.poly.length >= 3), edit: e => { e.poly[0][0] += 3; } },
  };
  const out = {};
  for (const kind of ONLY) {
    const K = KINDS[kind]; if (!K) continue;
    for (let rep = 0; rep < REPS; rep++) {
      // an even rep makes the edit on the record as it stands; an odd one takes it back (the undo): both a real change
      const rec = JSON.parse(JSON.stringify(rec0));
      const i = K.find(rec); if (i < 0) { console.log(kind + ': no entry to edit'); break; }
      const e = rec.layers[K.layer][i], before = boxOf(e, 20);
      if (!before) { console.log(kind + ': no box for ' + JSON.stringify(e).slice(0, 200)); break; }
      if (rep % 2 === 0) K.edit(e); else { const e2 = JSON.parse(JSON.stringify(e)); K.edit(e2); Object.assign(before, union(before, boxOf(e2, 20))); }
      const bbox = union(before, boxOf(e, 20));
      await post('Profiler.start');
      const T = {}; let t = now();
      R.setRecord(rec); T.setRecord = now() - t; t = now();
      // the rebuild driven here, a step at a time, each filed under its own label (a strip's or a road's id folded to '*')
      let st = null; const S = {};
      if (R.rebuildSteps) { const g = R.rebuildSteps({ layer: K.layer, bbox, pad: 2 }); let k = 'compose', tk = now();
        for (;;) { const r = g.next(), n = now(); S[k] = (S[k] || 0) + n - tk; tk = n; if (r.done) { st = r.value; break; } k = String(r.value).replace(/ [^ ]*[0-9#][^ ]*.*$/, ' *'); } }
      else st = R.rebuild({ layer: K.layer, bbox, pad: 2 });
      T.rebuild = now() - t;
      const prof1 = (await post('Profiler.stop')).profile; await post('Profiler.start'); t = now();
      // app.js onRebuilt (layer, ground true, bb in the premises frame)
      const O = W.WORLD && W.FLIGHT_PROBE ? W.FLIGHT_PROBE.world().premises.overlay : null;
      let wb = null;
      if (O && O.frame) { const F = O.frame, c = [F.toWorld(bbox.x0, bbox.z0), F.toWorld(bbox.x1, bbox.z0), F.toWorld(bbox.x1, bbox.z1), F.toWorld(bbox.x0, bbox.z1)];
        wb = { x0: Math.min(...c.map(q => q[0])), z0: Math.min(...c.map(q => q[1])), x1: Math.max(...c.map(q => q[0])), z1: Math.max(...c.map(q => q[1])) }; }
      if (wb && W.WORLD.refreshGround) { W.WORLD.refreshGround(wb); } T.refreshGround = now() - t; t = now();
      if (wb && W.WORLD.repaintStrips) W.WORLD.repaintStrips(wb); T.repaintStrips = now() - t; t = now();
      const SI = W.FLYDIY_STRIPINC_STAT && W.FLYDIY_STRIPINC_STAT.last ? W.FLYDIY_STRIPINC_STAT.last : null;
      if (W.TREE_FILL && W.TREE_FILL.vegChanged) W.TREE_FILL.vegChanged(); T.vegChanged = now() - t; t = now();
      const prof2 = (await post('Profiler.stop')).profile;
      // a few frames' worth of the world's update after it (what the next frames pay: the stream, the fill, the strips)
      const tu = now(); for (let f = 0; f < 6; f++) { try { if (W.WORLD.worldUpdate) W.WORLD.worldUpdate([0, 0, 0]); } catch (er) {} } T.after6frames = now() - tu;
      // the profile's self time by function
      const topOf = profile => { const byId = new Map(); for (const n of profile.nodes) byId.set(n.id, n);
      const self = {}; for (let k = 0; k < profile.samples.length; k++) { const n = byId.get(profile.samples[k]); if (!n) continue; const cf = n.callFrame, u = (cf.url || '').replace(/\\/g, '/').split('/').pop();
        const key = (cf.functionName || '(anon)') + ' ' + u + ':' + (cf.lineNumber + 1); self[key] = (self[key] || 0) + (profile.timeDeltas[k] || 0) / 1000; }
      return Object.entries(self).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => k + ' ' + v.toFixed(0)); };
      const top = topOf(prof1), top2 = topOf(prof2);
      const total = Object.values(T).reduce((a, b) => a + b, 0) - T.after6frames;
      console.log('\n' + kind + ' (' + K.layer + ' ' + (e.id || i) + ') rep ' + rep + ': ' + total.toFixed(0) + ' ms - ' + Object.entries(T).map(([k, v]) => k + ' ' + v.toFixed(0)).join(' | '));
      if (SI) console.log('  the strips: ' + SI.stood + ' of ' + SI.of + ' stood again (incremental ' + W.FLYDIY_STRIPINC_STAT.n + ', full ' + W.FLYDIY_STRIPINC_STAT.full + ')');
      console.log('  the rebuild by step (driven here): ' + Object.entries(S).filter(([k, v]) => v >= 5).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + Math.round(v)).join(', ') + (st && st.composeMs ? ' (composeMs ' + Math.round(st.composeMs) + ')' : ''));
      console.log('  the rebuild, top self: ' + top.join(' | '));
      console.log('  the ground + strips + veg, top self: ' + top2.join(' | '));
      (out[kind] = out[kind] || []).push({ T, steps: S, top, top2 });
    }
  }
  const of = path.join(os.tmpdir(), 'editor_edit_node_' + Date.now() + '.json'); fs.writeFileSync(of, JSON.stringify(out, null, 1)); console.log('\nwrote ' + of);
  process.exit(0);
})().catch(e => { console.log('FAILED ' + (e && e.stack || e)); process.exit(1); });
