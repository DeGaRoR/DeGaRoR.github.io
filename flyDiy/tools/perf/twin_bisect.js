#!/usr/bin/env node
// twin_bisect.js - TWIN-OTTER PERF (24 Dec 2026, the user's phone: Twin Otter v1 flies 30 fps near real time, v2 - drawn
// windows, a livery, a custom panel, passengers, a Fowler wing - flies ~20 fps at 50-70 % real time). A STUDY rig, nothing
// shipped: which change of the card costs what.
//
// The two cards (tools/perf/twinotter/v1.json, v2.json - the user's, not private) and HYBRIDS between them: v1 with one
// GROUP of v2's spec fields copied in ("v1+WIN"), and v2 with one group of v1's put back ("v2-WIN"). The game's own load
// chain (tools/_load_build.js gameSpecFull: the join re-derives what the cage drives) turns each into the flown spec.
//   --mode core   per variant: the solver's size (nodes, members, clusters), its substeps (params.substeps / substepsTrue),
//                 the members that set the step (omega and damping a substep, the top 6), and the step timed: the pilot
//                 flying the build over the flat world, 1/60 a step, the median / p90 ms of sim.step and of the pilot
//   --mode page   per variant: the page in node (tools/_page_node.js) on --preset (laptop: the phone's), the garage booted
//                 on the card, rolled out, the flight RUNNING (not paused) for --frames frames: the median ms of a whole
//                 page frame and of renderer.render (node's JS, a ceiling, no driver), draws and triangles by pass, the
//                 programs, the texture uploads a frame (calls, bytes) and the V8 profile's busiest files
//   node tools/perf/twin_bisect.js --mode core|page [--variants v1,v2,v1+WIN,...|all] [--steps 900] [--frames 240]
//        [--preset laptop] [--phone] [--query k=v] [--out dir]
// GROUPS: WIN LIV COCK PAX WING PROP PIL (the pillars' widths) SHAPE (the rest of the cage's shape, fuselage, gear).
'use strict';
const fs = require('fs'), path = require('path');
const T = path.join(__dirname, '..'), ROOT = path.join(T, '..');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; };
const MODE = opt('mode', 'core'), STEPS = +opt('steps', 900), FRAMES = +opt('frames', 240), PRESET = opt('preset', 'laptop');
const PHONE = argv.includes('--phone'), QX = opt('query', '');   // --phone: the phone profile (?profile=phone: its preset laptop, its own options, 630x1167 like the user's)
const OUT = path.resolve(opt('out', path.join(ROOT, '..', '_twin_out')));
const ms = () => Number(process.hrtime.bigint()) / 1e6;
const med = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
const pct = (a, q) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : NaN; };
const r2 = v => Math.round(v * 100) / 100;
const V1 = JSON.parse(fs.readFileSync(path.join(__dirname, 'twinotter', 'v1.json'), 'utf8'));
const V2 = JSON.parse(fs.readFileSync(path.join(__dirname, 'twinotter', 'v2.json'), 'utf8'));

// ---- the groups: spec paths (a cage key list, or a whole block) --------------------------------------------------------
const CG = ks => ks.map(k => 'cage.' + k);
// the decal keys of one layer (a prefix followed by an upper-case letter: 'm1' -> m1On, m1Pat ... never m10)
const DK = (a, b, pre) => [...new Set([...Object.keys(a.spec.finish.decals || {}), ...Object.keys(b.spec.finish.decals || {})])]
  .filter(k => k.startsWith(pre) && /^[A-Z]/.test(k.slice(pre.length))).map(k => 'finish.decals.' + k);
// FEATURE-OFF probes (a cost every plane pays, the same on v1 and v2): name -> [path, value] set on the base card
const PROBES = { TYRE: [['cage.whTex', 0]] };
const GROUPS = {
  WIN: CG(['paxWinN', 'paxWinShape', 'paxWinZ', 'paxWinPitch', 'paxWinY', 'paxWinW', 'win2N', 'win2Shape', 'win2Z', 'win2Y', 'doorOn']).concat(['cabin.glazedM2']),
  // the livery split as the user asked (24 Dec): the pattern layers (m1-m5) and the marker (vn1), the text (t1), the
  // registrations (fuselage + the wing's), the sections' tints / roughness
  LIVPAT: [1, 2, 3, 4, 5].flatMap(i => DK(V1, V2, 'm' + i)).concat(DK(V1, V2, 'vn1')),
  LIVTXT: DK(V1, V2, 't1'),
  LIVREG: DK(V1, V2, 'reg').concat(DK(V1, V2, 'wreg')),
  LIVSEC: ['finish.sections', 'paint'],
  COCK: ['systems'].concat(CG(['ctlStick', 'ctlThr', 'ctlPed', 'trimX', 'trimY', 'fselY', 'fselZ', 'thrX', 'thrY', 'thrZ', 'pedalZ', 'pedalH', 'dashBack', 'dashDepth', 'dashLegs', 'seatH'])),
  PAX: ['cabin.pax', 'cabin.occupied'].concat(CG(['paxOcc4'])),
  WING: ['wings', 'bracing', 'controls.flap', 'engines'].concat(CG(['wgDihedral', 'wgCentre', 'wgCrankAt', 'wgDx', 'wgStrutZ', 'wgStrutX', 'wgFlapType', 'wgFence', 'wgFowlerGrow', 'stY'])),
  PROP: ['prop'].concat(CG(['cw_bladeStation', 'cw_material'])),
  PIL: CG(['cabPillarW', 'pillarW']),
};
{ // SHAPE: every other cage key that differs, and the derived blocks the cage drives
  const used = new Set([].concat(...Object.values(GROUPS)));
  const ks = new Set([...Object.keys(V1.spec.cage), ...Object.keys(V2.spec.cage)]);
  GROUPS.SHAPE = [...ks].filter(k => JSON.stringify(V1.spec.cage[k]) !== JSON.stringify(V2.spec.cage[k]) && !used.has('cage.' + k)).map(k => 'cage.' + k)
    .concat(['fuselage', 'gear', 'controls.elevator', 'controls.rudder']);
}
const getP = (o, p) => p.split('.').reduce((a, k) => a == null ? a : a[k], o);
const setP = (o, p, v) => { const ks = p.split('.'), last = ks.pop(); const t = ks.reduce((a, k) => a[k] == null ? (a[k] = {}) : a[k], o); if (v === undefined) delete t[last]; else t[last] = JSON.parse(JSON.stringify(v)); };
function variant(name) {
  if (name === 'v1') return JSON.parse(JSON.stringify(V1));
  if (name === 'v2') return JSON.parse(JSON.stringify(V2));
  const m = /^(v1|v2)([+-])([A-Z+]+)$/.exec(name); if (!m) throw new Error('variant? ' + name);
  const base = JSON.parse(JSON.stringify(m[1] === 'v1' ? V1 : V2)), from = m[1] === 'v1' ? V2 : V1;
  for (const g of m[3].split('+')) {
    if (PROBES[g]) { for (const [p, x] of PROBES[g]) setP(base.spec, p, x); continue; }
    if (!GROUPS[g]) throw new Error('group? ' + g); for (const p of GROUPS[g]) setP(base.spec, p, getP(from.spec, p)); }
  base.name = name; return base;
}
const ALL = ['v1', 'v2'].concat(...Object.keys(GROUPS).map(g => ['v1+' + g, 'v2-' + g]), Object.keys(PROBES).map(g => 'v2-' + g));
const VARS = opt('variants', 'all') === 'all' ? ALL : opt('variants').split(',');
fs.mkdirSync(OUT, { recursive: true });
for (const v of VARS) fs.writeFileSync(path.join(OUT, 'card_' + v.replace(/[+]/g, 'P').replace(/-/g, 'M') + '.json'), JSON.stringify(variant(v)));
console.log('GROUPS ' + Object.entries(GROUPS).map(([g, ps]) => g + '(' + ps.length + ')').join(' ') + '\n  SHAPE = ' + GROUPS.SHAPE.join(' '));

// ---- core ---------------------------------------------------------------------------------------------------------------
function coreRun() {
  const C = require('../_treecrash_lib.js').core(), { loadBuild } = require('../_load_build.js');
  const rows = [];
  for (const v of VARS) {
    const t0 = ms(); const lb = loadBuild(variant(v)); const def = C.buildGen(C.genMigrateSpec(lb.spec)), tb = ms() - t0;
    const N = def.nodes, B = def.beams || def.members || [], P = def.params || {};
    const dry = i => ((N[i].mFuel || N[i].mWater) ? Math.max(0.5, N[i].m - (N[i].mFuel || 0) - (N[i].mWater || 0)) : N[i].m);
    const nm = b => (b.name || b.id || b.tag || ((N[b.a].name || N[b.a].id || b.a) + '~' + (N[b.b].name || N[b.b].id || b.b))) + (b.cls ? ' [' + b.cls + ']' : '');
    const W = B.map(b => { const inv = 1 / dry(b.a) + 1 / dry(b.b); return { b, w: Math.sqrt(b.k * inv) / (60 * 0.45), c: b.c * inv / (60 * 0.65), ma: dry(b.a), mb: dry(b.b) }; });
    const topW = W.slice().sort((x, y) => y.w - x.w).slice(0, 6).map(e => nm(e.b) + ' w' + Math.ceil(e.w) + ' (k ' + Math.round(e.b.k) + ', m ' + r2(e.ma) + '/' + r2(e.mb) + ')');
    const topC = W.slice().sort((x, y) => y.c - x.c).slice(0, 6).map(e => nm(e.b) + ' c' + Math.ceil(e.c) + ' (c ' + Math.round(e.b.c) + ', m ' + r2(e.ma) + '/' + r2(e.mb) + ')');
    // the step timed: the pilot flying over the flat world
    const Wd = C.makeWorld(0, { flat: true }), sim = C.makeSim(def, Wd); sim.reset(0);
    for (let i = 0; i < 120; i++) sim.step(1 / 60);
    const ap = C.makePilot(sim, def, Wd), st = [], pt = [];
    for (let i = 0; i < STEPS; i++) { let t = ms(); ap.update(1 / 60); pt.push(ms() - t); t = ms(); sim.step(1 / 60); st.push(ms() - t); }
    const o = sim.out || {};
    const row = { v, nodes: N.length, beams: B.length, clusters: (def.clusters || []).length, substeps: P.substeps, substepsTrue: P.substepsTrue || P.substeps, aeroStep: P.aeroStep,
      stepMed: r2(med(st.slice(200))), stepP90: r2(pct(st.slice(200), 0.9)), pilotMed: r2(med(pt.slice(200))), buildMs: Math.round(tb), mass: r2(N.reduce((s, n) => s + n.m, 0)),
      ias: r2(o.Veas || o.ias || 0), alt: r2(o.alt || o.y || 0), errors: (lb.errors || []).length, panels: (def.strips || def.panels || []).length };
    rows.push(row);
    console.log('CORE ' + v + ': nodes ' + row.nodes + ', members ' + row.beams + ', clusters ' + row.clusters + ', substeps ' + row.substeps + ' (true ' + row.substepsTrue + '), strips ' + row.panels +
      ', mass ' + row.mass + ' kg | step ' + row.stepMed + ' ms (p90 ' + row.stepP90 + '), pilot ' + row.pilotMed + ' ms | build ' + row.buildMs + ' ms, join errors ' + row.errors + ', ias ' + row.ias);
    console.log('   step set by omega: ' + topW.join(' | ')); console.log('   by damping: ' + topC.join(' | '));
    if (v === VARS[0]) console.log('   (a member\'s fields: ' + Object.keys(B[0] || {}).join(',') + '; a node\'s: ' + Object.keys(N[0] || {}).join(',') + ')');
  }
  console.log('\nCORE TABLE: variant | nodes | members | substeps | step ms | pilot ms | members x substeps');
  for (const r of rows) console.log('  ' + r.v.padEnd(10) + String(r.nodes).padStart(6) + String(r.beams).padStart(8) + String(r.substeps).padStart(6) + String(r.stepMed).padStart(8) + String(r.pilotMed).padStart(8) + String(r.beams * r.substeps).padStart(9));
  fs.writeFileSync(path.join(OUT, 'core.json'), JSON.stringify(rows, null, 1));
}

// ---- still: how often the skin is RE-POSED (app.js poseModel: every skin row and its upload re-run when a node in the BODY
// frame moved past tolS since the pose last applied - 0.3 mm; 3 mm on a wreck). Per card, the pilot flying from the flat
// field, a frame = 1/30 s (two 1/60 steps, the phone's 30 fps): the share of frames re-posed at each tolerance, on the ground
// and in the air, and the frame's largest node move against the last applied pose. --cards adds builds (repo paths).
function stillRun() {
  const C = require('../_treecrash_lib.js').core(), { loadBuild } = require('../_load_build.js');
  const TOL = [3e-4, 1e-3, 2e-3, 3e-3, 5e-3, 1e-2];
  const cards = VARS.map(v => [v, variant(v)]).concat(opt('cards', '').split(',').filter(Boolean).map(f => [path.basename(f), path.join(ROOT, f)]));
  for (const [name, card] of cards) {
    const def = C.buildGen(C.genMigrateSpec(loadBuild(card).spec)), Wd = C.makeWorld(0, { flat: true }), sim = C.makeSim(def, Wd); sim.reset(0);
    for (let i = 0; i < 120; i++) sim.step(1 / 60);
    const alt0 = (sim.out && sim.out.alt) || 0, ap = C.makePilot(sim, def, Wd), n3 = sim.n * 3, nb = new Float64Array(n3), prev = new Float64Array(n3);
    const last = TOL.map(() => null), cnt = { ground: TOL.map(() => 0), air: TOL.map(() => 0) }, fr = { ground: 0, air: 0 }, mv = { ground: [], air: [] };
    const FR = +opt('stillFrames', 1800);
    for (let f = 0; f < FR; f++) {
      for (let k = 0; k < 2; k++) { ap.update(1 / 60); sim.step(1 / 60); }
      C.genNodeBody(sim, nb);
      const o = sim.out || {}, ph = ((o.alt || 0) - alt0) > 3 ? 'air' : 'ground';
      fr[ph]++; let m = 0; if (f) for (let i = 0; i < n3; i++) { const d = Math.abs(nb[i] - prev[i]); if (d > m) m = d; } mv[ph].push(m); prev.set(nb);
      TOL.forEach((t, j) => { let re = !last[j]; if (!re) for (let i = 0; i < n3; i++) if (Math.abs(nb[i] - last[j][i]) > t) { re = true; break; } if (re) { cnt[ph][j]++; last[j] = Float64Array.from(nb); } });
    }
    const sh = ph => TOL.map((t, j) => (t * 1000) + ' mm ' + (fr[ph] ? Math.round(100 * cnt[ph][j] / fr[ph]) : '-') + ' %').join(', ');
    console.log('STILL ' + name + ': ' + sim.n + ' nodes; frames ground ' + fr.ground + ' / air ' + fr.air + ' | frame-to-frame largest node move (mm) ground p50 ' + r2(med(mv.ground) * 1000) + ' p90 ' + r2(pct(mv.ground, 0.9) * 1000) + ', air p50 ' + r2(med(mv.air) * 1000) + ' p90 ' + r2(pct(mv.air, 0.9) * 1000));
    console.log('   re-posed, GROUND: ' + sh('ground')); console.log('   re-posed, AIR:    ' + sh('air'));
  }
}

// ---- page ---------------------------------------------------------------------------------------------------------------
// --mode boot (24 Dec, the crew question): the PHONE TEST FLIGHT page (?profile=phone&testflight=1 + --query) booted per
// variant: wall seconds to BOOT gone, the design builds (CAGE_UI.build calls, ms each), the character fetches (ASSET_FETCH
// urls under chars/, bytes) and the KTX2 loads under chars, the flight log's gedit events (build ms, the crew layer ms)
async function bootRun() {
  const { openPage } = require('../_page_node.js');
  for (const v of VARS) {
    const t0 = ms(), F = [], K = [], B = [];
    const P = await openPage({ quiet: true, storage: { 'flydiy.wip': JSON.stringify(variant(v)) }, query: 'profile=phone&testflight=1' + (QX ? '&' + QX : ''), width: 630, height: 1167, hooks: {
      beforeScript(name, P) {
        if (name !== 'src/viewer/app.js') return;
        const W = P.win; let af = W.ASSET_FETCH;
        const wrapF = f => (typeof f !== 'function' || f.__tb) ? f : Object.assign(function (u) {
          const t = ms(); const p = f.apply(this, arguments);
          if (/chars\//.test(String(u))) Promise.resolve(p).then(b => F.push([String(u).split('/').pop(), Math.round(ms() - t), (b && b.byteLength) || 0]), () => F.push([String(u), -1, 0]));
          return p; }, { __tb: 1 });
        af = wrapF(af);
        Object.defineProperty(W, 'ASSET_FETCH', { configurable: true, get: () => af, set: x => { af = wrapF(x); } });
      } } });
    const W = P.win;
    const wrapLate = () => {
      const U = W.CAGE_UI, KT = W.KTX2;
      if (U && U.build && !U.build.__tb) { const b0 = U.build; U.build = function () { const t = ms(); try { return b0.apply(this, arguments); } finally { B.push(Math.round(ms() - t)); } }; U.build.__tb = 1; }
      if (KT && KT.load && !KT.load.__tb) { const k0 = KT.load; KT.load = function (u, w) { if (w === 'chars') K.push(String(u).split('/').pop()); return k0.apply(this, arguments); }; KT.load.__tb = 1; }
    };
    let err = null;
    try { await P.until(() => { wrapLate(); return W.BOOT && W.BOOT.state === 'gone'; }, 900000); } catch (e) { err = e.message; }
    const tb = ms();
    try { await P.frames(120); } catch (e) {}
    const ev = (W.FLIGHT_REC && W.FLIGHT_REC.rec && W.FLIGHT_REC.rec.events) || [];
    const ge = ev.filter(e => e[1] === 'gedit').map(e => e[3] && (Math.round(e[3].build) + ' ms [' + e[3].layers + ']'));
    console.log('BOOT ' + v + ' ' + (QX || '(base)') + ': to BOOT gone ' + r2((tb - t0) / 1000) + ' s' + (err ? ' ERROR ' + err : '') +
      ' | CAGE_UI.build x' + B.length + ' = ' + B.join('+') + ' ms | char fetches ' + F.length + ' (' + r2(F.reduce((q, f) => q + f[2], 0) / 1048576) + ' MB): ' + F.map(f => f[0]).join(' ') +
      ' | KTX2 chars ' + K.length + ': ' + K.join(' ') + ' | gedit: ' + ge.join(' ; ') + ' | PROFILE.flight ' + !!(W.PROFILE && W.PROFILE.flight));
    try { if (P.close) P.close(); } catch (e) {}
  }
}
async function pageRun() {
  const { openPage } = require('../_page_node.js'), { Session } = require('inspector');
  const rows = [];
  for (const v of VARS) {
    const t0 = ms(), rec = { on: false, t: 0, n: 0 }; let R = null;
    const P = await openPage({ quiet: true, storage: { 'flydiy.wip': JSON.stringify(variant(v)) }, query: PHONE ? 'profile=phone' + (QX ? '&' + QX : '') : 'gfx=' + PRESET + (QX ? '&' + QX : ''), width: 630, height: PHONE ? 1167 : 561, hooks: {
      afterScript(name, P) { const W = P.win; if (!PHONE && name === 'src/viewer/gfx_settings.js' && W.GFX) W.GFX.set('preset', PRESET); },
      beforeScript(name, P) { if (name !== 'src/viewer/app.js') return;
        Object.defineProperty(P.win, 'FLYDIY_RENDERER', { configurable: true, get: () => R, set: x => { R = x; if (!x || x.__tb) return; x.__tb = true; const r0 = x.render;
          x.render = function __timedRender(a, b) { if (a && a.children && a.children.length > 3 && (!rec.scene || a.children.length >= rec.scene.children.length)) rec.scene = a; if (!rec.on) return r0.call(this, a, b); const t = ms(); try { return r0.call(this, a, b); } finally { rec.t += ms() - t; rec.n++; } }; } }); } } });
    const W = P.win;
    await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
    const tg = ms(); W.document.getElementById('bGo').click();
    const done = () => { const Tr = W.FLYDIY_TRIPS, t = Tr && Tr[Tr.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
    await P.until(done, 900000);
    const tr = ms();
    await P.frames(300);   // the flight runs (not paused): the pilot on the stand, the panel ticking
    const frame = [], rend = [], draws = [], tris = [], up = [], upB = [], bufC = [], bufB = [];
    const snap = () => P.rec.snapshot();
    const sumK = (o, re) => Object.entries(o).filter(([k]) => re.test(k)).reduce((s, [, n]) => s + n, 0);
    const sess = new Session(); sess.connect(); const post = (m, p) => new Promise((ok, no) => sess.post(m, p, (e, r) => e ? no(e) : ok(r)));
    await post('Profiler.enable'); await post('Profiler.setSamplingInterval', { interval: 250 }); await post('Profiler.start');
    rec.on = true;
    for (let i = 0; i < FRAMES; i++) {
      const a = snap(); rec.t = 0; rec.n = 0; const t = ms(); await P.frames(1); frame.push(ms() - t); rend.push(rec.t); const b = snap();
      const d = {}; for (const k in b.draws) d[k] = b.draws[k] - (a.draws[k] || 0); draws.push(d); const tt = {}; for (const k in b.tris) tt[k] = b.tris[k] - (a.tris[k] || 0); tris.push(tt);
      up.push(sumK(b.calls, /^(compressedT|t)ex(Sub)?Image[23]D$/) - sumK(a.calls, /^(compressedT|t)ex(Sub)?Image[23]D$/));
      upB.push(sumK(b.bytes, /^(compressedT|t)ex(Sub)?Image[23]D$/) - sumK(a.bytes, /^(compressedT|t)ex(Sub)?Image[23]D$/));
      bufC.push(sumK(b.calls, /^buffer(Sub)?Data$/) - sumK(a.calls, /^buffer(Sub)?Data$/)); bufB.push(sumK(b.bytes, /^buffer(Sub)?Data$/) - sumK(a.bytes, /^buffer(Sub)?Data$/));
    }
    rec.on = false;
    const prof = (await post('Profiler.stop')).profile;
    // THE OWNER CENSUS (one frame): every draw by its material's owner - draws, triangles drawn, the geometry's vertices,
    // its bytes (attributes + index, counted once a geometry), indexed or not, and its attributes' names (the vertex format)
    const own = {}, upd = {}; { const rb = R.renderBufferDirect, seen = new Set();
      R.renderBufferDirect = function (cam, fog, geo, m, o, grp) {
        const k = [].concat((m && m.userData && m.userData.progOwner) || (o && o.userData && o.userData.censusOwner) || (m && m.type) || '?')[0];
        const e = own[k] || (own[k] = { draws: 0, tris: 0, verts: 0, geoKB: 0, nonIdx: 0, attrs: new Set(), side: new Set() });
        e.draws++; e.side.add(m && m.side);
        try { const idx = geo.index, pos = geo.attributes.position, n = grp ? grp.count : (idx ? idx.count : pos.count), inst = o && o.isInstancedMesh ? o.count : 1;
          e.tris += Math.floor(Math.min(n, idx ? idx.count : pos.count) / 3) * inst;
          if (!seen.has(geo)) { seen.add(geo); if (/^aircraft/.test(k)) (e.geos || (e.geos = [])).push(geo); e.verts += pos.count; if (!idx) e.nonIdx++; let b = idx ? idx.array.byteLength : 0;
            for (const an in geo.attributes) { const a = geo.attributes[an]; b += (a.array ? a.array.byteLength : 0); e.attrs.add(an + (a.itemSize ? a.itemSize : '')); } e.geoKB += b / 1024; } } catch (er) {}
        return rb.apply(this, arguments); };
      const ver = new Map(), ownOf = new Map(); if (rec.scene) rec.scene.traverse(o => { if (!o.isMesh || !o.geometry) return; const m = Array.isArray(o.material) ? o.material[0] : o.material;
        ownOf.set(o.geometry, [].concat((m && m.userData && m.userData.progOwner) || (o.userData && o.userData.censusOwner) || (m && m.type) || '?')[0]);
        for (const an in o.geometry.attributes) { const at = o.geometry.attributes[an]; ver.set(at, at.version); } if (o.geometry.index) ver.set(o.geometry.index, o.geometry.index.version); });
      await P.frames(1); R.renderBufferDirect = rb;
      if (rec.scene) { const done = new Set(); rec.scene.traverse(o => { if (!o.isMesh || !o.geometry || done.has(o.geometry)) return; done.add(o.geometry); const k = ownOf.get(o.geometry) || '(new) ' + ((o.material && o.material.userData && o.material.userData.progOwner) || o.name || o.type);
        const add = (an, at) => { if (!ver.has(at) || at.version === ver.get(at)) return; const e = upd[k] || (upd[k] = { attrs: new Set(), kb: 0, n: 0 }); e.n++; e.attrs.add(an);
          const r = at.updateRanges && at.updateRanges.length ? at.updateRanges.reduce((s, q) => s + q.count, 0) * (at.array.BYTES_PER_ELEMENT || 4) : at.array.byteLength; e.kb += r / 1024; };
        for (const an in o.geometry.attributes) add(an, o.geometry.attributes[an]); if (o.geometry.index) add('index', o.geometry.index); }); } }
    // THE WELD: the vertices an aircraft owner would keep if every vertex identical in ALL its attributes (bit for bit) were
    // shared - and in position + normal + uv alone, and in position alone (what the other attributes cost in sharing)
    const weld = geos => { const out = { all: 0, pnu: 0, p: 0 }; if (!geos) return out; for (const g of geos) { const A = g.attributes, n = A.position.count, names = Object.keys(A);
      const key = (list, i) => { let s = ''; for (const an of list) { const a = A[an]; if (!a || !a.array) continue; const it = a.itemSize; for (let c = 0; c < it; c++) s += a.array[i * it + c] + ','; } return s; };
      for (const [f, list] of [['all', names], ['pnu', ['position', 'normal', 'uv']], ['p', ['position']]]) { const S = new Set(); for (let i = 0; i < n; i++) S.add(key(list, i)); out[f] += S.size; } } return out; };
    const ownRows = Object.entries(own).sort((a, b) => b[1].tris - a[1].tris).map(([k, e]) => ({ k, draws: e.draws, tris: e.tris, verts: e.verts, geoKB: Math.round(e.geoKB), nonIdx: e.nonIdx, side: [...e.side].join('/'), attrs: [...e.attrs].join(','), weld: e.geos ? weld(e.geos) : null }));
    // the profile by file (self time), and the top functions
    const byFile = {}, byFn = {}; { const nodes = new Map(prof.nodes.map(n => [n.id, n])); const dts = prof.timeDeltas;
      for (let i = 0; i < prof.samples.length; i++) { const n = nodes.get(prof.samples[i]), cf = n.callFrame, f = (cf.url || '(v8)').replace(/^.*flyDiy[\\/]/, '').split('?')[0], dt = (dts[i + 1] || dts[i]) / 1000;
        if (cf.functionName === '(idle)' || cf.functionName === '(program)') continue; byFile[f] = (byFile[f] || 0) + dt; const k = (cf.functionName || '(anon)') + ' ' + f.split(/[\\/]/).pop() + ':' + (cf.lineNumber + 1); byFn[k] = (byFn[k] || 0) + dt; } }
    const passes = {}; for (const d of draws) for (const k in d) (passes[k] = passes[k] || []).push(d[k]);
    const tpass = {}; for (const d of tris) for (const k in d) (tpass[k] = tpass[k] || []).push(d[k]);
    const info = R && R.info ? R.info : null, progs = info && info.programs ? info.programs.length : null;
    const FP = W.FLIGHT_PROBE; let simInfo = null; try { const s = W.FLYDIY_SIM || (FP && FP.sim && FP.sim()); if (s && s.def) simInfo = { substeps: s.def.params.substeps, beams: s.def.beams.length }; } catch (e) {}
    const row = { v, frameMed: r2(med(frame)), frameP90: r2(pct(frame, 0.9)), renderMed: r2(med(rend)), draws: Object.fromEntries(Object.entries(passes).map(([k, a]) => [k, med(a)])),
      tris: Object.fromEntries(Object.entries(tpass).map(([k, a]) => [k, med(a)])), programs: progs, texUpFrames: up.filter(x => x > 0).length, texUpCalls: up.reduce((s, x) => s + x, 0), texUpMB: r2(upB.reduce((s, x) => s + x, 0) / 1048576),
      bootS: Math.round((tg - t0) / 1000), rollS: Math.round((tr - tg) / 1000), errors: P.errors.length, simInfo,
      files: Object.entries(byFile).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, x]) => [k, r2(x / FRAMES)]),
      fns: Object.entries(byFn).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, x]) => [k, r2(x / FRAMES)]), owners: ownRows, bufCalls: med(bufC), bufKB: Math.round(med(bufB) / 1024), updates: Object.entries(upd).sort((a, b) => b[1].kb - a[1].kb).map(([k, e]) => ({ k, kb: Math.round(e.kb), n: e.n, attrs: [...e.attrs].join(',') })) };
    // (* WELD 24 Dec, --query weld=1: the weld's own read-outs - spaces, twin / soup vertices, the JS heap it adds, the copy and the
    // check's ms a frame - and the isolate's heap after a GC, the A/B's memory side; the phone path with --phone)
    try { if (global.gc) global.gc(); } catch (e) {}
    row.heapMB = r2(process.memoryUsage().heapUsed / 1048576); row.weld = W.FLYDIY_WELD_STATS ? W.FLYDIY_WELD_STATS() : null;
    console.log('   HEAP ' + row.heapMB + ' MB (after a GC: run node --expose-gc)' + (row.weld && row.weld.on ? ' | WELD ' + JSON.stringify(row.weld) : ''));
    rows.push(row);
    console.log('PAGE ' + v + ' (' + (PHONE ? 'phone profile, ' + (W.GFX && W.GFX.get ? W.GFX.get('preset') + ' scale ' + W.GFX.get('scale') : '?') : PRESET) + '): frame ' + row.frameMed + ' ms (p90 ' + row.frameP90 + '), render ' + row.renderMed + ' | draws ' + JSON.stringify(row.draws) + ' | tris ' + JSON.stringify(row.tris) +
      ' | programs ' + progs + ' | tex uploads: ' + row.texUpCalls + ' calls on ' + row.texUpFrames + '/' + FRAMES + ' frames, ' + row.texUpMB + ' MB | boot ' + row.bootS + ' s, roll-out ' + row.rollS + ' s, page errors ' + row.errors);
    console.log('   by file (ms a frame): ' + row.files.map(([k, x]) => k + ' ' + x).join(' | '));
    console.log('   by function: ' + row.fns.map(([k, x]) => x + ' ' + k).join(' | '));
    console.log('   OWNERS (draws | tris | verts | geo KB | non-indexed geos | side | attributes):');
    for (const o of ownRows.filter((o, i) => i < 30 || o.weld)) console.log('     ' + String(o.draws).padStart(4) + String(o.tris).padStart(8) + String(o.verts).padStart(8) + String(o.geoKB).padStart(7) + String(o.nonIdx).padStart(4) + '  ' + o.side.padEnd(5) + ' ' + o.k + '  [' + o.attrs + ']' + (o.weld ? '  WELD all ' + o.weld.all + ' / pos+nrm+uv ' + o.weld.pnu + ' / pos ' + o.weld.p : ''));
    { const ac = ownRows.filter(o => o.weld); console.log('   AIRCRAFT WELD: verts ' + ac.reduce((q, o) => q + o.verts, 0) + ', unique by all attributes ' + ac.reduce((q, o) => q + o.weld.all, 0) + ', by pos+nrm+uv ' + ac.reduce((q, o) => q + o.weld.pnu, 0) + ', by pos ' + ac.reduce((q, o) => q + o.weld.p, 0) + '; tris ' + ac.reduce((q, o) => q + o.tris, 0) + ', geo MB ' + r2(ac.reduce((q, o) => q + o.geoKB, 0) / 1024)); }
    console.log('   OWNERS TOTAL: draws ' + ownRows.reduce((s, o) => s + o.draws, 0) + ', tris ' + ownRows.reduce((s, o) => s + o.tris, 0) + ', geo MB ' + r2(ownRows.reduce((s, o) => s + o.geoKB, 0) / 1024));
    console.log('   BUFFER UPLOADS a frame (median): ' + row.bufCalls + ' calls, ' + row.bufKB + ' KB; attributes updated on the census frame, by owner: ' + row.updates.slice(0, 20).map(u => u.k + ' ' + u.kb + ' KB (' + u.n + ': ' + u.attrs + ')').join(' | '));
    // --posewin (24 Dec, Perf Lead's review): the pose tolerance's windows on this page, 300 frames each - the autopilot
    // flying, the same with ?posetol=0's switch live (FLYDIY_POSE_TOL = 0), then BY HAND (manual; the stick, the ailerons
    // and the rudder moved a little every frame: a hand's noise) with the link-only pose, without it, and with posetol=0.
    // --posewin-wait N: frames flown first (the climb). Each: the shares skipped / link-only / full, why the floor held
    // (the read-outs of POSE_TOL.S), the eye distance, the buffer bytes a frame, the largest link move a frame.
    if (argv.includes('--posewin') && W.POSE_TOL) {
      const S = W.POSE_TOL.S, FP = W.FLIGHT_PROBE, I = FP && FP.input && FP.input();
      const wait = +opt('posewin-wait', 0); if (wait > 0) await P.frames(wait);
      const alt = () => { try { const s = FP.sim(), c = s.cgPos ? s.cgPos() : null; return c ? r2(c[1]) : null; } catch (e) { return null; } };
      const win = async (lab, set, hand) => {
        set(); const s0 = Object.assign({}, S), b0 = P.rec.snapshot(); let k = 0, lmax = 0, prevL = null; const why = {}, dd = [];
        for (let i = 0; i < 300; i++) {
          if (hand) { k++; const de = 0.06 * Math.sin(k * 0.37) + 0.03 * (Math.random() - 0.5), da = 0.05 * Math.sin(k * 0.23) + 0.03 * (Math.random() - 0.5), dr = 0.04 * Math.sin(k * 0.11);
            if (I && I.setAxis) { I.setAxis('pitch', de); I.setAxis('roll', da); I.setAxis('yaw', dr); }
            try { const c = FP.sim().ctl; c.de = de; c.da = da; c.dr = dr; } catch (e) {} }
          await P.frames(1);
          why[S.why] = (why[S.why] || 0) + 1; if (S.d != null) dd.push(S.d);
          try { const L = FP.model()._lastLink; if (L && prevL) for (const q in L) lmax = Math.max(lmax, Math.abs((L[q] || 0) - (prevL[q] || 0))); prevL = L ? Object.assign({}, L) : null; } catch (e) {}
        }
        const b1 = P.rec.snapshot(), sumK = (o, re) => Object.entries(o).filter(([q]) => re.test(q)).reduce((x, [, n]) => x + n, 0);
        const fr = S.frames - s0.frames, sk = S.skipped - s0.skipped, lo = (S.linkOnly || 0) - (s0.linkOnly || 0);
        dd.sort((a, b) => a - b);
        console.log('   POSEWIN ' + lab + ': frames ' + fr + ' | skipped ' + r2(sk / Math.max(1, fr)) + ' | link-only ' + r2(lo / Math.max(1, fr)) + ' | full ' + r2((fr - sk - lo) / Math.max(1, fr)) +
          ' | max skipped px ' + r2(S.maxSkipPx) + ' | tol mm (last) ' + r2(S.tol * 1000) + ' | why ' + JSON.stringify(why) + ' | eye-minus-R m p50 ' + (dd.length ? r2(dd[dd.length >> 1]) : '-') + ' (R ' + r2(S.R) + ', canvas h ' + S.h + ', cam ' + S.cm + ')' +
          ' | largest link move a frame ' + r2(lmax * 1e4) / 1e4 + ' | buffer KB a frame ' + Math.round((sumK(b1.bytes, /^buffer(Sub)?Data$/) - sumK(b0.bytes, /^buffer(Sub)?Data$/)) / 300 / 1024) + ' | alt ' + alt());
      };
      await win('AP, tolerance on', () => { W.FLYDIY_POSE_TOL = undefined; W.FLYDIY_POSE_LINKONLY = undefined; }, false);
      await win('AP, posetol=0', () => { W.FLYDIY_POSE_TOL = 0; }, false);
      try { FP.setManual(true, 'rig'); } catch (e) { console.log('   POSEWIN setManual: ' + e.message); }
      await win('HAND, tolerance + link-only', () => { W.FLYDIY_POSE_TOL = undefined; W.FLYDIY_POSE_LINKONLY = undefined; }, true);
      await win('HAND, tolerance, no link-only', () => { W.FLYDIY_POSE_LINKONLY = false; }, true);
      await win('HAND, posetol=0', () => { W.FLYDIY_POSE_TOL = 0; W.FLYDIY_POSE_LINKONLY = undefined; }, true);
      W.FLYDIY_POSE_TOL = undefined;
    }
    if (P.errors.length) console.log('   errors: ' + P.errors.slice(0, 3).join(' | ').slice(0, 500));
    fs.writeFileSync(path.join(OUT, 'page_' + v.replace(/[+]/g, 'P').replace(/-/g, 'M') + '.json'), JSON.stringify(row, null, 1));
    try { P.close && P.close(); } catch (e) {}
  }
  console.log('\nPAGE TABLE: variant | frame ms | render ms | main draws | main tris | programs | tex up calls');
  for (const r of rows) console.log('  ' + r.v.padEnd(10) + String(r.frameMed).padStart(8) + String(r.renderMed).padStart(8) + String(r.draws.main || 0).padStart(7) + String(r.tris.main || 0).padStart(9) + String(r.programs).padStart(6) + String(r.texUpCalls).padStart(6));
}

(MODE === 'cards' ? Promise.resolve() : MODE === 'still' ? Promise.resolve(stillRun()) : MODE === 'boot' ? bootRun() : MODE === 'page' ? pageRun() : Promise.resolve(coreRun())).then(() => { console.log('TWIN_BISECT_OK'); process.exit(0); }, e => { console.log('FAILED ' + (e && e.stack || e)); process.exit(1); });
