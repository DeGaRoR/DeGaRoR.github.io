#!/usr/bin/env node
// pose_roll_probe.js - WHAT THE AEROPLANE'S POSE REWRITES EACH PICTURE ON A TAKE-OFF ROLL, per plane (A0 28 Dec 2026, from
// the big-planes test on the 3080: 'scene' +2.7 ms (PC-6) to +9.5 ms (the big twin) on the roll against 0.6-1.1 ms standing -
// work that runs only when the aeroplane moves). A MEASURE, not a gate: no verdict, no row in run_gates.
//
// The page in node (tools/_page_node.js: the real three r186, the recording WebGL, a virtual clock - the same counts on every
// box), one child process per plane. Each plane: boot with its card as the autosave, Roll out, then
//   STAND  the stand, engine at idle, the controls still          (--stand frames, default 40)
//   ROLL   full throttle, brakes off, the controls still           (--roll frames, default 300)
// and per picture it counts:
//   gl      bufferSubData / bufferData bytes and calls, texSubImage2D / texImage2D bytes (a bone texture), uniformMatrix*
//           bytes, the draws by pass (the recorder's phases), the renders
//   three   BufferAttribute.needsUpdate = true (count, bytes: the update ranges, else the whole array), attributes flagged
//           twice in one picture, computeVertexNormals (calls, vertices), Object3D.updateMatrix / updateMatrixWorld calls,
//           Skeleton.update calls (the prototype's; the shadow fold's own update is seen as its bone texture upload)
//   pose    window.POSE_TOL.S's counters moved (frames asked, skipped, linkOnly, why) - does POSETOL / G731 keep the pose?
//   motion  the body origin's travel this picture (m) - the roll really rolls
// and, over the ROLL, every flagged attribute named by its owner: the model's rig list that holds it (model.<key>[i].posAttr
// and kin: rigs, strutRigs, surfParts, ...) or its mesh's name and ancestor, with flags and bytes - the biggest pieces.
// Medians over the ROLL's moving pictures (speed > 1 m/s), sums, the per-owner table; JSON per plane in --out.
//
// Usage: node tools/perf/pose_roll_probe.js --n 1,50,57,129,128,12 [--stand 40] [--roll 300] [--out DIR] [--query q]
//        (--n: plane list numbers, builds/lists/plane_lists.json; --file path for a card not on the list)
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const a = argv.find(x => x.startsWith('--' + k + '=')); if (a) return a.slice(k.length + 3); const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] !== undefined && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const OUT = arg('out', path.join(ROOT, '..', '..', '_tmp_pose_roll')), STAND = +arg('stand', 40), ROLL = +arg('roll', 300), QUERY = arg('query', '');
const med = a => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
const sum = a => a.reduce((x, y) => x + y, 0);

// ---- the parent: one child per plane ------------------------------------------------------------------------------------
if (!process.env.POSEROLL_CHILD) {
  fs.mkdirSync(OUT, { recursive: true });
  const lists = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds', 'lists', 'plane_lists.json'), 'utf8'));
  const rows = (lists.planes || lists).filter(Boolean);
  const want = [];
  for (const n of String(arg('n', '')).split(',').filter(Boolean)) { const r = rows.find(p => p && String(p.n) === n); if (!r || !r.file) { console.log('no list row ' + n + ' with a file'); continue; } want.push({ tag: 'n' + n, name: r.name, file: r.file }); }
  if (arg('file', '')) want.push({ tag: path.basename(arg('file')).replace(/\.json$/, ''), name: arg('file'), file: arg('file') });
  if (!want.length) { console.log('usage: --n 1,50,... (plane list numbers) or --file <card>'); process.exit(2); }
  const results = [];
  for (const w of want) {
    const t0 = Date.now();
    console.log('== ' + w.tag + ' ' + w.name + ' (' + w.file + ')');
    const r = require('child_process').spawnSync(process.execPath, ['--max-old-space-size=8192', __filename].concat(argv), { stdio: 'inherit',
      env: Object.assign({}, process.env, { POSEROLL_CHILD: '1', POSEROLL_FILE: w.file, POSEROLL_TAG: w.tag, POSEROLL_NAME: w.name }) });
    const jf = path.join(OUT, w.tag + '.json');
    const J = fs.existsSync(jf) ? JSON.parse(fs.readFileSync(jf, 'utf8')) : null;
    console.log('   exit ' + r.status + ', ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s');
    results.push({ w, J });
  }
  // the summary table: per plane, medians per picture on the roll against the stand
  const L = [];
  L.push('POSE-ROLL: per picture, median STAND -> ROLL (moving pictures); bytes in KB');
  L.push('plane | verts | attr flags | flag KB | bufferSubData KB (calls) | bufferData KB | tex KB | normals (verts) | updateMatrix | updateMatrixWorld | renders | draws main/shadow | pose kept/asked | m/pic');
  for (const { w, J } of results) {
    if (!J || J.error) { L.push(w.tag + ' ' + w.name + ' | NO RESULT ' + (J && J.error ? J.error : '')); continue; }
    const s = J.stand.med, r = J.roll.med, f = (a, b, d) => (+a).toFixed(d || 0) + ' -> ' + (+b).toFixed(d || 0);
    L.push(w.tag + ' ' + w.name + ' | ' + J.verts + ' | ' + f(s.flags, r.flags) + ' | ' + f(s.flagKB, r.flagKB, 1) + ' | ' + f(s.subKB, r.subKB, 1) + ' (' + f(s.subN, r.subN) + ') | ' + f(s.bdKB, r.bdKB, 1)
      + ' | ' + f(s.texKB, r.texKB, 1) + ' | ' + f(s.norm, r.norm) + ' (' + f(s.normV, r.normV) + ') | ' + f(s.upd, r.upd) + ' | ' + f(s.updW, r.updW) + ' | ' + f(s.renders, r.renders)
      + ' | ' + f(s.dMain, r.dMain) + '/' + f(s.dShadow, r.dShadow) + ' | ' + J.roll.poseKept + '/' + J.roll.poseAsked + ' (linkOnly ' + J.roll.poseLink + ', why ' + JSON.stringify(J.roll.why) + ') | ' + r.move.toFixed(3));
  }
  L.push('');
  for (const { w, J } of results) {
    if (!J || !J.owners) continue;
    L.push('-- ' + w.tag + ' ' + w.name + ': the biggest owners over the ROLL (' + J.roll.n + ' pictures, ' + J.roll.moving + ' moving): flags/picture, KB/picture, verts, twice-in-a-picture');
    for (const o of J.owners.slice(0, 25)) L.push('   ' + o.owner + ' | ' + o.perPic.toFixed(2) + ' | ' + o.kbPerPic.toFixed(1) + ' KB | ' + o.verts + ' | ' + o.twice);
  }
  for (const { w, J } of results) {
    const c = J && J.census; if (!c) continue;
    L.push('== DRAWS ' + w.tag + ' ' + w.name + ': ' + c.craftMain + ' craft draws in the colour renders, ' + c.craftShadow + ' in the shadow passes, ' + c.sceneMain + ' for the rest of the scene, ' + c.renders + ' renders');
    L.push('   by top part: ' + c.tops.map(t => t.k + ' ' + t.n).join(', '));
    L.push('   render:camera | top part | object | type | progOwner (Perf\'s class) | material | group or whole | draws | indices | userData keys');
    for (const r of c.rows.slice(0, 60)) L.push('   ' + r.k + ' | ' + r.n + ' | ' + r.idx + ' | ' + r.ud);
  }
  const txt = L.join('\n');
  fs.writeFileSync(path.join(OUT, 'summary.txt'), txt + '\n');
  console.log('\n' + txt);
  process.exit(results.every(x => x.J && !x.J.error) ? 0 : 1);
}

// ---- the child: one plane ------------------------------------------------------------------------------------------------
(async () => {
  const TAG = process.env.POSEROLL_TAG, FILE = process.env.POSEROLL_FILE;
  const jf = path.join(OUT, TAG + '.json');
  const fail = e => { fs.writeFileSync(jf, JSON.stringify({ error: String(e && e.stack || e) }, null, 1)); console.log('   ERROR ' + (e && e.stack || e)); process.exit(1); };
  try {
    const C = { hooked: false, on: false, frame: 0, attr: new Map(), fr: null };
    const zero = () => ({ flags: 0, flagBytes: 0, twice: 0, norm: 0, normV: 0, upd: 0, updW: 0, skel: 0, renders: 0 });
    C.fr = zero();
    const hookThree = W => {
      const T = W.THREE; if (C.hooked || !T || !T.BufferAttribute || !T.Object3D) return; C.hooked = true;
      let p = T.BufferAttribute.prototype, d = null;
      while (p && !(d = Object.getOwnPropertyDescriptor(p, 'needsUpdate'))) p = Object.getPrototypeOf(p);
      if (d && d.set) Object.defineProperty(T.BufferAttribute.prototype, 'needsUpdate', { configurable: true, get: d.get, set(v) {
        if (v === true && C.on) {
          let s = C.attr.get(this); if (!s) C.attr.set(this, s = { n: 0, b: 0, f: -1, per: 0, twice: 0 });
          if (s.f !== C.frame) { s.f = C.frame; s.per = 0; }
          if (++s.per === 2) { s.twice++; C.fr.twice++; }
          const r = this.updateRanges, k = this.array && this.array.BYTES_PER_ELEMENT || 4; let b = 0;
          if (r && r.length) for (const q of r) b += q.count * k; else b = this.array ? this.array.byteLength : 0;
          s.n++; s.b += b; C.fr.flags++; C.fr.flagBytes += b;
        }
        d.set.call(this, v); } });
      const wrap = (proto, name, f) => { const o = proto && proto[name]; if (typeof o !== 'function') return; proto[name] = function () { if (C.on) f(this, arguments); return o.apply(this, arguments); }; };
      wrap(T.BufferGeometry.prototype, 'computeVertexNormals', g => { C.fr.norm++; const a = g.attributes && g.attributes.position; C.fr.normV += a ? a.count : 0; });
      wrap(T.Object3D.prototype, 'updateMatrix', () => { C.fr.upd++; });
      wrap(T.Object3D.prototype, 'updateMatrixWorld', () => { C.fr.updW++; });
      if (T.Skeleton) wrap(T.Skeleton.prototype, 'update', () => { C.fr.skel++; });
      if (T.WebGLRenderer) wrap(T.WebGLRenderer.prototype, 'render', (r, a) => { C.fr.renders++; if (a[0] && a[0].isScene) C.scene = a[0];
        C.rIdx = (C.rIdx || 0) + 1; C.rCam = a[1] && (a[1].name || a[1].type);
        // THE DRAW CENSUS (A0 28 Dec, WS-771): every renderBufferDirect of one picture, its object, material and pass
        if (!r.__censusWrapped && typeof r.renderBufferDirect === 'function') { r.__censusWrapped = true; const o = r.renderBufferDirect;
          r.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
            if (C.census) C.draws.push({ object, material, group, geometry, r: C.rIdx, cam: C.rCam,
              shadow: !!(material && (material.isMeshDepthMaterial || material.isMeshDistanceMaterial || (object && (material === object.customDepthMaterial || material === object.customDistanceMaterial)))) });
            return o.apply(this, arguments); }; } });
    };
    const { openPage } = require('../_page_node.js');
    const hooks = { afterScript(name, P) { hookThree(P.win); } };
    const P = await openPage({ quiet: true, hooks, query: QUERY, storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, FILE), 'utf8') } });
    const W = P.win; hookThree(W);
    if (!C.hooked) throw new Error('THREE not hooked');
    await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
    await P.frames(30);
    const n0 = (W.FLYDIY_TRIPS || []).length; W.document.getElementById('bGo').click();
    const tripDone = () => { const T = W.FLYDIY_TRIPS || []; const t = T[T.length - 1]; return T.length > n0 && !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
    await P.until(tripDone, 900000);
    const FP = W.FLIGHT_PROBE; for (let i = 0; i < 600 && !(FP.sim() && !FP.over()); i++) await P.frames(1);
    await P.frames(20);
    const sim = FP.sim(), model = FP.model();
    if (FP.setManual) FP.setManual(true);
    // THE DRAW CENSUS at the stand, one picture: every draw of an object under the aeroplane's group, by render (main / mirror
    // ...), its top part under the group, its own name and type, its material and whether it draws a geometry group; the shadow
    // passes' draws counted apart; the rest of the scene's draws by top object, for scale
    const G = model && model.grp;
    const inCraft = o => { for (let q = o; q; q = q.parent) if (q === G) return true; return false; };
    const topOf = (o, root) => { let q = o; while (q && q.parent && q.parent !== root) q = q.parent; return q; };
    C.draws = []; C.census = true; C.rIdx = 0; await P.frames(1); C.census = false;
    const census = { all: C.draws.length, renders: C.rIdx, craftMain: 0, craftShadow: 0, sceneMain: 0, rows: [], scene: [] };
    { const agg = new Map(), sc = new Map();
      for (const d of C.draws) {
        if (!d.object) continue;
        const m = d.material || {}, v = d.group ? d.group.count : (d.geometry && d.geometry.index ? d.geometry.index.count : d.geometry && d.geometry.attributes && d.geometry.attributes.position ? d.geometry.attributes.position.count : 0);
        if (!inCraft(d.object)) { if (d.shadow) continue; census.sceneMain++; const t = topOf(d.object, C.scene); const k = 'r' + d.r + ' | ' + ((t && (t.name || t.type)) || '?'); sc.set(k, (sc.get(k) || 0) + 1); continue; }
        if (d.shadow) { census.craftShadow++; continue; }
        census.craftMain++;
        const t = topOf(d.object, G);
        const k = ['r' + d.r + ':' + d.cam, (t && (t.name || t.type)) || '?', d.object.name || '(no name)', d.object.type, String((m.userData && m.userData.progOwner) || '-').split(' / ').slice(0, 2).join(' / '), (m.name || m.type) + (m.transparent ? ' transparent' : ''), d.group ? 'group ' + (d.group.materialIndex != null ? d.group.materialIndex : '?') : 'whole'].join(' | ');
        const a = agg.get(k) || { k, n: 0, idx: 0, ud: Object.keys(d.object.userData || {}).slice(0, 10).join(',') }; a.n++; a.idx += v; agg.set(k, a);
      }
      census.rows = Array.from(agg.values()).sort((x, y) => y.n - x.n);
      census.scene = Array.from(sc.entries()).map(([k, n]) => ({ k, n })).sort((x, y) => y.n - x.n).slice(0, 25);
      // by top part under the group (the coarse table)
      const tops = new Map(); for (const r of census.rows) { const t = r.k.split(' | ')[1]; tops.set(t, (tops.get(t) || 0) + r.n); }
      census.tops = Array.from(tops.entries()).map(([k, n]) => ({ k, n })).sort((x, y) => y.n - x.n); }
    console.log('   census: ' + census.craftMain + ' craft draws (main + mirror), ' + census.craftShadow + ' craft shadow draws, ' + census.sceneMain + ' others, ' + census.renders + ' renders');
    // the owners: the model's rig lists (model.<key>[i] holding a BufferAttribute), else the mesh and its top ancestor
    const own = new Map();
    const isAttr = a => a && a.isBufferAttribute;
    if (model) for (const k of Object.keys(model)) {
      const v = model[k]; if (!Array.isArray(v)) continue;
      v.forEach((el, i) => { if (!el || typeof el !== 'object') return;
        for (const q of Object.keys(el)) { const a = el[q]; if (isAttr(a) && !own.has(a)) own.set(a, 'model.' + k + '.' + q); }
        const g = el.geometry || (el.obj && el.obj.geometry) || (el.mesh && el.mesh.geometry);
        if (g && g.attributes) for (const q of Object.keys(g.attributes)) if (!own.has(g.attributes[q])) own.set(g.attributes[q], 'model.' + k + ' (geometry.' + q + ')'); });
    }
    let verts = 0;
    if (model && model.grp) model.grp.traverse(o => { if (o.isMesh && o.geometry && o.geometry.attributes.position) verts += o.geometry.attributes.position.count; });
    const ctlZero = () => { for (const k of Object.keys(sim.ctl)) if (/brake/i.test(k) && typeof sim.ctl[k] === 'number') sim.ctl[k] = 0; };
    const rec = P.rec;
    const snap = () => ({ calls: Object.assign({}, rec.calls), bytes: Object.assign({}, rec.bytes), draws: Object.assign({}, rec.draws) });
    const dl = (a, b, k, f) => ((b[f][k] || 0) - (a[f][k] || 0));
    const posS = () => { const S = W.POSE_TOL && W.POSE_TOL.S; return S ? { frames: S.frames, skipped: S.skipped, linkOnly: S.linkOnly, why: S.why } : null; };
    const org = () => { const c = sim.bodyOrigin ? sim.bodyOrigin() : [0, 0, 0]; return [c[0], c[1], c[2]]; };
    const phase = async (n, setup) => {
      const rows = []; const why = {};
      for (let i = 0; i < n; i++) {
        setup();
        C.frame++; C.fr = zero(); C.on = true;
        const a = snap(), pa = posS(), oa = org();
        await P.frames(1);
        C.on = false;
        const b = snap(), pb = posS(), ob = org(), F = C.fr;
        const tex = dl(a, b, 'texSubImage2D', 'bytes') + dl(a, b, 'texImage2D', 'bytes');
        const um = Object.keys(b.bytes).filter(k => /^uniformMatrix/.test(k)).reduce((s, k) => s + dl(a, b, k, 'bytes'), 0);
        const dMain = Object.keys(b.draws).filter(k => !/shadow/i.test(k)).reduce((s, k) => s + dl(a, b, k, 'draws'), 0);
        const dShadow = Object.keys(b.draws).filter(k => /shadow/i.test(k)).reduce((s, k) => s + dl(a, b, k, 'draws'), 0);
        const asked = pa && pb ? pb.frames - pa.frames : 0, kept = pa && pb ? pb.skipped - pa.skipped : 0, link = pa && pb ? pb.linkOnly - pa.linkOnly : 0;
        if (pb && asked) why[String(pb.why)] = (why[String(pb.why)] || 0) + 1;
        rows.push({ flags: F.flags, flagKB: F.flagBytes / 1024, twice: F.twice, subKB: dl(a, b, 'bufferSubData', 'bytes') / 1024, subN: dl(a, b, 'bufferSubData', 'calls'), bdKB: dl(a, b, 'bufferData', 'bytes') / 1024,
          texKB: tex / 1024, umKB: um / 1024, norm: F.norm, normV: F.normV, upd: F.upd, updW: F.updW, skel: F.skel, renders: F.renders, dMain, dShadow, asked, kept, link,
          move: Math.hypot(ob[0] - oa[0], ob[1] - oa[1], ob[2] - oa[2]) });
      }
      return { rows, why };
    };
    const STATS = ['flags', 'flagKB', 'twice', 'subKB', 'subN', 'bdKB', 'texKB', 'umKB', 'norm', 'normV', 'upd', 'updW', 'skel', 'renders', 'dMain', 'dShadow', 'move'];
    const digest = (ph, rows) => { const m = {}; for (const k of STATS) m[k] = med(rows.map(r => r[k])); const t = {}; for (const k of STATS) t[k] = sum(rows.map(r => r[k]));
      return { n: ph.rows.length, moving: rows.length, med: m, sum: t, poseAsked: sum(rows.map(r => r.asked)), poseKept: sum(rows.map(r => r.kept)), poseLink: sum(rows.map(r => r.link)), why: ph.why }; };
    const st = await phase(STAND, () => { sim.ctl.thr = 0; });
    C.attr = new Map();   // the owners' table: the ROLL only
    const rl = await phase(ROLL, () => { sim.ctl.thr = 1; ctlZero(); });
    const fps = 30, moving = rl.rows.filter(r => r.move * fps > 1);
    const out = { tag: TAG, file: FILE, name: process.env.POSEROLL_NAME, verts, gfx: W.GFX && W.GFX.get ? W.GFX.get('preset') : null, cam: FP.camModeNow ? String(FP.camModeNow()) : null,
      stand: digest(st, st.rows), roll: digest(rl, moving.length ? moving : rl.rows), rows: { stand: st.rows, roll: rl.rows }, census };
    // the per-owner table over the roll (names for the rest: the mesh in the scene that holds it)
    const meshOf = new Map();
    const tr = (root) => root && root.traverse(o => { const g = o.geometry; if (!g || !g.attributes) return; let top = o; while (top.parent && top.parent.parent) top = top.parent;
      for (const q of Object.keys(g.attributes)) if (!meshOf.has(g.attributes[q])) meshOf.set(g.attributes[q], (o.name || o.type) + '.' + q + ' in ' + (top.name || top.type)); });
    if (model && model.grp) tr(model.grp); tr(C.scene);
    const N = Math.max(1, rl.rows.length), owners = new Map();
    for (const [a, s] of C.attr) {
      const k = own.get(a) || meshOf.get(a) || ('(unnamed ' + (a.itemSize || '?') + 'x' + (a.count || '?') + ')');
      const o = owners.get(k) || { owner: k, n: 0, b: 0, verts: 0, attrs: 0, twice: 0 }; o.n += s.n; o.b += s.b; o.verts += a.count || 0; o.attrs++; o.twice += s.twice; owners.set(k, o);
    }
    out.owners = Array.from(owners.values()).map(o => Object.assign(o, { perPic: o.n / N, kbPerPic: o.b / 1024 / N })).sort((x, y) => y.b - x.b);
    fs.writeFileSync(jf, JSON.stringify(out, null, 1));
    const r = out.roll.med, s = out.stand.med;
    console.log('   ' + TAG + ': verts ' + verts + ', flags ' + s.flags + ' -> ' + r.flags + ', bufferSubData ' + s.subKB.toFixed(1) + ' -> ' + r.subKB.toFixed(1) + ' KB, moving ' + out.roll.moving + '/' + out.roll.n + ', pose kept ' + out.roll.poseKept + '/' + out.roll.poseAsked);
    if (P.errors && P.errors.length) console.log('   page errors: ' + P.errors.slice(0, 5).join(' | '));
    process.exit(0);
  } catch (e) { fail(e); }
})();
