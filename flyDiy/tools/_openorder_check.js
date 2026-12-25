#!/usr/bin/env node
// _openorder_check.js - GATE OPENORDER (REDS for seaplanes' find, 10 Dec 2026): AN AEROPLANE IS THE SAME WHATEVER WAS OPEN BEFORE IT.
//
// The LS4-alike (no engine) opened after a powered aeroplane in the same page was refused: "prop: through the body" - the
// engine layer returned for engOn 0 before it cleared its record (window.CAGE_ENG), so the join read the LAST aeroplane's
// engine: its propeller's clearance, and its stations, which it wrote into the sailplane's own spec. The drawing layers keep
// their records on window from build to build; a layer that returns early without clearing its own hands the next aeroplane
// a piece of the last one. Node's loader cannot see it (tools/_load_build.js: one build, one process, on purpose).
//
// The page in node (tools/_page_node.js), the player's own door (GARAGE_SPEC.openListed): the rows opened in order, then
// in REVERSE, in ONE page - so each is opened after two different aeroplanes (the last one after itself). Once it has
// settled (the crew's characters in, the nose tank shaped, nothing moving for two reads) each visit is read: the spec the
// game flies (GARAGE_SPEC.get), the join's errors and its notes, and WHAT IS DRAWN: each layer's meshes, their vertices and
// their extent in the aeroplane's frame (0.1 mm) - a hinge left over from the last aeroplane's fin moves no spec. The two
// visits must agree.
//
//   node --max-old-space-size=8192 tools/_openorder_check.js [--rows 1,23,50] [--shard=i/N] [--mutant]
//   --rows    the list rows by number, in that order (default ROWS below)
//   --mutant  the engine layer's clearing taken out again: the gate must FAIL (exit 0 when it does)
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] != null ? argv[i + 1] : d; };
const SHD = require('./_shard.js');
const MUT = argv.includes('--mutant');
const LISTS = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/plane_lists.json'), 'utf8')).planes;
const OFFICIAL = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/official_planes.json'), 'utf8')).rows;
const byN = new Map(LISTS.map(p => [p.n, p]));
// every official row that is a file, in the list's own order (the engineless LS4 between the Archaeopteryx and a twin)
const NS = opt('rows') ? opt('rows').split(',').map(Number) : OFFICIAL;
const ROWS = NS.map(n => byN.get(n)).filter(p => p && p.file && !p.deleted && !p.shape && !p.stock && !p.gen);

// OPENORDER-STRUT (25 Dec, regroup-1 S3): a card that states no strut pillar - no bracing.strutAt, no wgStrutPil A/B/C - flies
// none, whatever was open before it (the wing layer kept the last aeroplane's pick, CAGE_WING.strutPil, and the join wrote
// its station: Baron, The Bee, the Darts, Risen, PA-28 after the Twin Otter v2; the Christen Eagle after the PC-6 on Wiplines)
const picks = p => { try { const t = JSON.parse(fs.readFileSync(path.join(ROOT, p.file), 'utf8')), s = t.spec || t, o = p.over || {};
  const br = Object.assign({}, s.bracing, o.bracing), cg = Object.assign({}, s.cage, o.cage), k = Math.round(+cg.wgStrutPil || 0);
  return br.strutAt != null || (k >= 1 && k <= 3); } catch (e) { return true; } };
const short = v => { const s = JSON.stringify(v); return s === undefined ? 'absent' : s.length > 90 ? s.slice(0, 87) + '...' : s; };
function diff(a, b, at, out) {
  if (out.length > 400 || a === b) return out;
  if (a && b && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b)) {
    for (const k of new Set(Object.keys(a).concat(Object.keys(b)))) diff(a[k], b[k], at ? at + '.' + k : k, out);
  } else if (JSON.stringify(a) !== JSON.stringify(b)) out.push(at + ': ' + short(a) + ' | ' + short(b));
  return out;
}

(async () => {
  let bad = 0; const t0 = Date.now(), log = s => console.log(s);
  const ok = (c, s) => { log((c ? '  PASS ' : '  FAIL ') + s); if (!c) bad++; };
  // a shard is a run of neighbours in its own page (each still opened after two others)
  const n = SHD.S ? SHD.S.n : 1, chunks = Array.from({ length: n }, (_, i) => ROWS.slice(Math.floor(i * ROWS.length / n), Math.floor((i + 1) * ROWS.length / n)));
  log('GATE OPENORDER' + SHD.tag + ': ' + ROWS.length + ' rows' + (MUT ? ' (the engine layer\'s clearing taken out)' : ''));
  const { openPage } = require('./_page_node.js');
  for (const rows of chunks) {
    if (!SHD.take()) continue;
    if (rows.length < 2) { ok(false, 'a page needs two aeroplanes at least'); continue; }
    const P = await openPage({ quiet: true, storage: {}, query: 'fleet=0' }), W = P.win;
    await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
    await P.until(() => !!(W.CAGE_UI && W.GARAGE_SPEC && W.CAGE_JOIN), 60000);
    await P.until(() => false, 3000);
    log('  the page up, ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s');
    if (MUT) { let keep = W.CAGE_ENG; Object.defineProperty(W, 'CAGE_ENG', { configurable: true, get: () => keep, set: v => { if (v) keep = v; } }); }
    // the load itself, seen: loadSpec tells the reference desk
    let loads = 0; { const R = W.REF_BLOCK || (W.REF_BLOCK = {}), f = R.loaded; R.loaded = function () { loads++; return f ? f.apply(this, arguments) : undefined; }; }
    // the drawn aeroplane by layer: the meshes shown, their vertices (an instance counts as drawn), the extent in the scene's own frame
    const drawn = () => { const S = W.CAGE_UI_SCENE, T = W.THREE, out = {}; if (!S) return out; S.updateMatrixWorld(true);
      const inv = new T.Matrix4().copy(S.matrixWorld).invert(), m = new T.Matrix4(), b = new T.Box3(), r4 = v => Math.round(v * 1e4) / 1e4;
      const walk = (o, layer) => { if (!o.visible) return; if (/^cageLayer:/.test(o.name || '')) layer = o.name.slice(10);
        if (o.isMesh && o.geometry && o.geometry.attributes && o.geometry.attributes.position) {
          const g = o.geometry, L = out[layer] || (out[layer] = { meshes: 0, verts: 0, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] }), n = o.isInstancedMesh ? o.count : 1;
          L.meshes++; L.verts += g.attributes.position.count * n;
          if (!g.boundingBox) g.computeBoundingBox();
          if (!o.isSkinnedMesh && !o.isInstancedMesh && g.attributes.position.count) { b.copy(g.boundingBox).applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld));
            ['x', 'y', 'z'].forEach((k, i) => { L.lo[i] = Math.min(L.lo[i], r4(b.min[k])); L.hi[i] = Math.max(L.hi[i], r4(b.max[k])); }); } }
        for (const c of o.children) walk(c, layer); };
      walk(S, 'sheet'); return out; };
    const read = () => JSON.stringify({ spec: W.GARAGE_SPEC.get(), errors: W.CAGE_JOIN.errors(), notes: W.CAGE_JOIN.notes(), drawn: drawn() });
    const open = async p => {
      const l0 = loads, t = Date.now(); W.GARAGE_SPEC.openListed(p);
      if (!await P.until(() => loads > l0, 120000)) return { err: 'never loaded' };
      let last = null, same = 0;
      for (let i = 0; i < 60 && same < 2; i++) {
        await P.until(() => false, 1500);
        if ((W.CAGE_CREW_PENDING && W.CAGE_CREW_PENDING()) || (W.TANK_NOSE_PENDING && W.TANK_NOSE_PENDING())) { same = 0; last = null; continue; }
        const s = read(); if (s === last) same++; else { last = s; same = 0; }
      }
      return same < 2 ? { err: 'never settled' } : { at: JSON.parse(last), ms: Date.now() - t };
    };
    const first = new Map(); let before = 'the page\'s own', strutSeen = 0; const strutBad = [];
    const strutRead = (p, r, after) => { if (r.err || picks(p)) return; strutSeen++; const v = r.at.spec && r.at.spec.bracing && r.at.spec.bracing.strutAt;
      if (v != null) strutBad.push(p.n + ' ' + p.name + ' after ' + after + ': strutAt ' + v); };
    for (const p of rows) { const r = await open(p); first.set(p.n, Object.assign(r, { after: before })); strutRead(p, r, before); before = p.name;
      log('    ' + String(p.n).padStart(3) + ' ' + p.name + ' after ' + r.after + (r.err ? ': ' + r.err : ': ' + (r.ms / 1000).toFixed(0) + ' s, ' + r.at.errors.length + ' errors, ' + Object.keys(r.at.drawn).length + ' layers drawn')); }
    for (const p of rows.slice().reverse()) {
      const a = first.get(p.n), after = before, b = await open(p); strutRead(p, b, after); before = p.name;
      if (a.err || b.err) { ok(false, p.n + ' ' + p.name + ': ' + (a.err || b.err)); continue; }
      const D = diff(a.at.spec, b.at.spec, 'spec', []), E = diff(a.at.errors, b.at.errors, 'errors', []), N = diff(a.at.notes, b.at.notes, 'notes', []), G = diff(a.at.drawn, b.at.drawn, 'drawn', []), all = E.concat(N, G, D);
      ok(!all.length, p.n + ' ' + p.name + ': the same after ' + a.after + ' and after ' + after + (all.length ? ' - spec ' + D.length + ', errors ' + E.length + ', notes ' + N.length + ', drawn ' + G.length + ' differ' : ''));
      for (const l of all.slice(0, argv.includes('--verbose') ? 60 : 8)) log('         ' + l);
    }
    ok(!strutBad.length, 'a card that states no strut pillar flies no bracing.strutAt, whatever was open before (' + strutSeen + ' visits)' + (strutBad.length ? ' - ' + strutBad.join('; ') : ''));
  }
  log('  ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s');
  if (MUT) { log('MUTANT ' + (bad ? 'caught (' + bad + ' rows)' : 'NOT SEEN')); process.exit(bad ? 0 : 1); }
  log('GATE OPENORDER: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS')); process.exit(bad ? 1 : 0);
})().catch(e => { console.log(e && e.stack || e); console.log('GATE OPENORDER: FAIL (threw)'); process.exit(1); });
