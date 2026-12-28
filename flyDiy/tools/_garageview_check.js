#!/usr/bin/env node
// _garageview_check.js - GATE GARAGEVIEW (GARAGE-VIEW, 22 Nov 2026): THE COOKED WORLD OUT OF A HANGAR'S DOOR IS TODAY'S WORLD.
//
// The user, 22 Nov: "It will measure in the world what are the distances. It will recreate a scene that is exactly like
// this" - and "generalise this so we can update / re-use on other hangars automatically or semi automatically". A cooked
// scene (tools/garage_view/, media/garage_view/<pack>/) is a snapshot: it goes stale the day a hangar is moved or the
// world's record changes. This gate says so, by name, instead of the garage quietly showing yesterday's airfield.
//
//   1 every pack of src/core/garage_view_packs.json has its site file (tools/garage_view/sites/<pack>.json) and they agree
//   2 FRESH: each shed's place and yaw in the pack are the composed record's TODAY (1 cm, 0.001 rad), and the pack's
//     signature is the record's rev + those sheds' (site.js sigOf) - a miss names the pack and the command that re-cooks it
//   3 the scene is whole and light: every file scene.json names is there; its arrays fit scene.bin; under the budget
//     (BUDGET: triangles, scene.bin, pictures, meshes = draws)
//   4 the scene's frame: its origin stands within 300 m of every shed it serves; a shed's room frame (the door at local -x)
//     puts the scene's ground out of the door (the nearest ground vertex in front of the door is lower than the sill)
//   5 the page's seams: garage_view.js is in the build manifest after hangar.js's view, the room has gviewFrom and keeps the
//     hand-drawn outdoors down while a scene stands, the runtime places the scene by the shed's TRUE yaw (no siteToLocal)
// Usage: node tools/_garageview_check.js. Exit 1 on any FAIL. An empty pack list passes 1-4 (nothing cooked yet).
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let fails = 0;
const ok = (c, msg, detail) => { if (!c) fails++; console.log((c ? '  PASS ' : '  FAIL ') + msg + (detail ? '  [' + detail + ']' : '')); };
const BUDGET = { tris: 160000, bin: 6 * 1048576, textures: 24 * 1048576, meshes: 10, gpu: 96 * 1048576 };
const SITES = require(path.join(__dirname, 'garage_view', 'site.js'));
const PF = path.join(ROOT, 'src', 'core', 'garage_view_packs.json');
const PK = fs.existsSync(PF) ? JSON.parse(fs.readFileSync(PF, 'utf8')) : { v: 1, packs: [] };
console.log('GATE GARAGEVIEW: ' + PK.packs.length + ' pack' + (PK.packs.length === 1 ? '' : 's') + (PK.packs.length ? ' (' + PK.packs.map(p => p.id).join(', ') + ')' : ' (none cooked: the rooms keep their own outdoors)'));

const worlds = new Map();
const worldOf = (world, fixture) => { const k = world + '|' + fixture; if (!worlds.has(k)) { const C = require(path.join(__dirname, 'flight_core.js')), IN = require(path.join(__dirname, 'island_node.js'));
    const txt = fs.readFileSync(path.join(__dirname, 'fixtures', fixture), 'utf8'), W = IN.islandWorld(world, { premises: txt }); worlds.set(k, { C, W, rev: JSON.parse(txt).rev || null }); } return worlds.get(k); };
for (const P of PK.packs) {
  const redo = 'node tools/garage_view/measure.js --site ' + P.id + ' ... (tools/GARAGE_VIEW.md: survey, capture, build)';
  let S = null; try { S = SITES.read(P.id); } catch (e) {}
  ok(!!S && S.world === P.world && S.field === P.field && P.sheds.every(s => S.sheds.some(q => q.id === s.id)), '1 ' + P.id + ': its site file names the same world, field and sheds', S ? '' : 'no tools/garage_view/sites/' + P.id + '.json');
  if (!S) continue;
  // 2 fresh
  const { C, W, rev } = worldOf(S.world, S.fixture), site = W ? C.siteOf(S.field) : null, bad = [], now = [];
  for (const s of P.sheds) { const H = site ? ((s.id === S.field && site.hangar) ? site.hangar : (site.plots || []).find(p => p.id === s.id)) : null;
    if (!H) { bad.push(s.id + ': no such plot today'); continue; }
    const ry = H.ry !== undefined ? +H.ry : Math.PI - H.hdg; now.push({ id: s.id, x: H.x, z: H.z, ry });
    if (Math.hypot(H.x - s.x, H.z - s.z) > 0.01) bad.push(s.id + ' moved ' + Math.hypot(H.x - s.x, H.z - s.z).toFixed(2) + ' m');
    if (Math.abs(Math.atan2(Math.sin(ry - s.ry), Math.cos(ry - s.ry))) > 0.001) bad.push(s.id + ' turned ' + ((ry - s.ry) * 180 / Math.PI).toFixed(2) + ' deg'); }
  ok(!bad.length, '2a ' + P.id + ': every shed stands where the scene was cooked (' + P.sheds.map(s => s.id).join(', ') + ')', bad.length ? bad.join('; ') + ' -> STALE: ' + redo : '');
  ok(P.sig === SITES.sigOf(rev, now), '2b ' + P.id + ': cooked from today\'s record (rev ' + rev + ')', P.sig === SITES.sigOf(rev, now) ? '' : 'the pack was cooked from rev ' + P.rev + ' -> STALE: ' + redo);
  // 3 whole and light
  const dir = path.join(ROOT, P.base), jf = path.join(dir, 'scene.json');
  if (!fs.existsSync(jf)) { ok(false, '3 ' + P.id + ': ' + P.base + 'scene.json exists'); continue; }
  const J = JSON.parse(fs.readFileSync(jf, 'utf8')), TXS = Object.keys(J.textures || {}).map(k => J.textures[k]), names = TXS.map(t => t.file).concat(TXS.filter(t => t.ktx2).map(t => t.ktx2)), miss = ['scene.bin'].concat(names).filter(f => !fs.existsSync(path.join(dir, f)));
  ok(!miss.length, '3a ' + P.id + ': every file the scene names is there (' + (names.length + 1) + ')', miss.join(', '));
  if (miss.length) continue;
  const binN = fs.statSync(path.join(dir, 'scene.bin')).size, texN = TXS.reduce((a, t) => a + fs.statSync(path.join(dir, t.ktx2 || t.file)).size, 0), gpuN = TXS.reduce((a, t) => a + (t.ktx2Size ? t.ktx2Size[0] * t.ktx2Size[1] * 1.33 : (t.size ? t.size[0] * t.size[1] * 5.33 : 0)), 0), tris = J.meshes.reduce((a, m) => a + m.tris, 0), BYTES = { f32: 4, u32: 4, u16: 2, u8: 1, i8: 1 };
  const over = []; for (const m of J.meshes) for (const k of ['pos', 'nrm', 'uv', 'col', 'idx']) if (m[k] && m[k].at + m[k].n * BYTES[m[k].t] > binN) over.push(m.name + '.' + k);
  const untex = J.meshes.filter(m => m.kind !== 'ring' && !m.tex).map(m => m.name);
  ok(!over.length, '3b ' + P.id + ': every array lies inside scene.bin', over.join(', '));
  ok(!untex.length, '3c ' + P.id + ': every mesh but the far ring wears a picture (the look is whole)', untex.join(', '));
  ok(tris <= BUDGET.tris && binN <= BUDGET.bin && texN <= BUDGET.textures && J.meshes.length <= BUDGET.meshes && gpuN <= BUDGET.gpu, '3d ' + P.id + ': under the budget - ' + tris + ' triangles (' + BUDGET.tris + '), scene.bin ' + (binN / 1048576).toFixed(2) + ' MB (' + BUDGET.bin / 1048576 + '), pictures ' + (texN / 1048576).toFixed(2) + ' MB (' + BUDGET.textures / 1048576 + ') and about ' + (gpuN / 1048576).toFixed(0) + ' MB on the GPU (' + BUDGET.gpu / 1048576 + '), ' + J.meshes.length + ' meshes (' + BUDGET.meshes + ')');
  // 4 the frame
  const far = P.sheds.map(s => Math.hypot(J.origin[0] - s.x, J.origin[2] - s.z));
  ok(far.every(d => d < 300), '4a ' + P.id + ': the scene\'s origin within 300 m of every shed (' + far.map(d => d.toFixed(0)).join(', ') + ' m)');
  const B = fs.readFileSync(path.join(dir, 'scene.bin')), G = J.meshes.find(m => m.kind === 'ground');
  if (G) { const pos = new Float32Array(B.buffer.slice(B.byteOffset + G.pos.at, B.byteOffset + G.pos.at + G.pos.n * 4)), outOf = [];
    for (const s of P.sheds) { const c = Math.cos(s.ry), sn = Math.sin(s.ry), HD = (J.sheds.find(q => q.id === s.id) || {}).HD || 12.5; let best = null;
      for (let i = 0; i < pos.length; i += 3) { const dx = pos[i] + J.origin[0] - s.x, dz = pos[i + 2] + J.origin[2] - s.z, lx = dx * c - dz * sn, lz = dx * sn + dz * c; if (lx < -HD - 2 && lx > -HD - 12 && Math.abs(lz) < 4) { const y = pos[i + 1] + J.origin[1] - s.y; if (best === null || Math.abs(y) < Math.abs(best)) best = y; } }
      outOf.push(s.id + ' ' + (best === null ? 'no ground' : best.toFixed(2) + ' m')); if (best === null || Math.abs(best) > 0.6) fails++; }
    console.log('  ' + (outOf.every(t => !/no ground/.test(t)) ? 'INFO ' : 'FAIL ') + '4b ' + P.id + ': the ground 2-12 m out of each door against its sill: ' + outOf.join('; ')); }
  // 4c WS-055 (the user's register: "a sand texture shows through the large hangar"): NO GROUND THROUGH A ROOM'S FLOOR. The scene's
  // ground and decals are the game's terrain, which is not level under a 60 x 50 m hall (HOME.2: 0.20 m over the slab). As the page
  // stands the scene (GARAGE_VIEW.build: the room's frame, the sill's step, underFloor), every vertex of a ground or decal triangle
  // over the room's slab (the hall, and its gallery: SHELLS[shell].galleries.lean) is under the floor (y 0)
  { const GV = require(path.join(ROOT, 'src', 'viewer', 'garage_view.js')), SH = (worldOf(S.world, S.fixture).C || {}).SHELLS || {}, rep = []; let bad4c = 0;
    for (const s of P.sheds) { const js = J.sheds.find(q => q.id === s.id) || {}, ss = S.sheds.find(q => q.id === s.id) || {}, gal = SH[ss.shell] && SH[ss.shell].galleries;
      const F = { x0: -js.HD, x1: js.HD, z0: -js.HW, z1: js.HW + (gal ? +gal.lean || 0 : 0) };
      if (!(js.HD > 0 && js.HW > 0)) { rep.push(s.id + ': no dims in scene.json'); bad4c++; continue; }
      const c = Math.cos(s.ry), sn = Math.sin(s.ry), dx = J.origin[0] - s.x, dz = J.origin[2] - s.z, R = { c, s: sn, x: dx * c - dz * sn, y: J.origin[1] - s.y + GV.S.sill, z: dx * sn + dz * c };
      let raw = -1e9, fit = -1e9, held = 0;
      for (const M of J.meshes) { if (M.kind !== 'ground' && M.kind !== 'decal') continue;
        const pos = new Float32Array(B.buffer.slice(B.byteOffset + M.pos.at, B.byteOffset + M.pos.at + M.pos.n * 4)), BY = M.idx.t === 'u32' ? 4 : 2,
          ib = B.buffer.slice(B.byteOffset + M.idx.at, B.byteOffset + M.idx.at + M.idx.n * BY), idx = BY === 4 ? new Uint32Array(ib) : new Uint16Array(ib);
        // the page's own fit, when the page has one (master's did not: the pack's ground as cooked)
        const top = M.kind === 'decal' ? GV.S.sill / 2 : GV.S.sill, U = GV.underFloor ? GV.underFloor(pos, idx, R, F, top) : { pos, n: 0 }; held += U.n;
        for (let t = 0; t + 2 < idx.length; t += 3) { const v = [idx[t], idx[t + 1], idx[t + 2]], X = v.map(k => pos[3 * k] * c - pos[3 * k + 2] * sn + R.x), Z = v.map(k => pos[3 * k] * sn + pos[3 * k + 2] * c + R.z);
          if (Math.max(...X) < F.x0 || Math.min(...X) > F.x1 || Math.max(...Z) < F.z0 || Math.min(...Z) > F.z1) continue;
          for (const k of v) { raw = Math.max(raw, pos[3 * k + 1] + R.y); fit = Math.max(fit, U.pos[3 * k + 1] + R.y); } } }
      if (!(fit < 0)) bad4c++;
      rep.push(s.id + ' (' + (2 * js.HD) + ' x ' + (F.z1 - F.z0) + ' m): cooked ' + (raw > -1e8 ? (raw >= 0 ? '+' : '') + raw.toFixed(2) : 'none') + ' m, stood ' + (fit > -1e8 ? (fit >= 0 ? '+' : '') + fit.toFixed(2) : 'none') + ' m' + (held ? ' (' + held + ' held under)' : '')); }
    ok(!bad4c, '4c ' + P.id + ': no ground or decal over a room\'s slab rises through its floor, as the page stands the scene (WS-055)', rep.join('; ')); }
  // 4d THE SHED'S OWN SHADOW STAYS OUTDOORS (16 Dec 2026, the user: "the ground looks really dark here"). The sheet that shades the
  // apron multiplies whatever it is drawn over, and it was drawn over the room's floor too (4 mm under it, its polygonOffset wins):
  // the lamps' light went dark with the sun's. Measured on the shape the page draws, for suns all round and from 3 to 80 degrees:
  // no part of it over the room's floor, and outdoors not a square metre of the shadow lost.
  { const GV = require(path.join(ROOT, 'src', 'viewer', 'garage_view.js')), SH = (worldOf(S.world, S.fixture).C || {}).SHELLS || {}, rep = []; let in4d = 0, lost4d = 0, ctrl = 1e9;
    // the area of a triangle list inside a rectangle (each triangle clipped to it), and its whole area
    const area = (A, I, R) => { let a = 0; for (let t = 0; t < I.length; t += 3) { let Q = [0, 1, 2].map(k => [A[3 * I[t + k]], A[3 * I[t + k] + 2]]);
      if (R) for (const [k, v, s] of [[0, R.x0, -1], [0, R.x1, 1], [1, R.z0, -1], [1, R.z1, 1]]) { const N = []; for (let i = 0; i < Q.length; i++) { const p = Q[i], q = Q[(i + 1) % Q.length], f = s * (p[k] - v), g = s * (q[k] - v); if (f <= 0) N.push(p); if (f * g < 0) { const u = f / (f - g); N.push([p[0] + u * (q[0] - p[0]), p[1] + u * (q[1] - p[1])]); } } Q = N; }
      let b = 0; for (let i = 0; i < Q.length; i++) { const p = Q[i], q = Q[(i + 1) % Q.length]; b += p[0] * q[1] - q[0] * p[1]; } a += Math.abs(b) / 2; } return a; };
    for (const s of P.sheds) { const js = J.sheds.find(q => q.id === s.id) || {}, ss = S.sheds.find(q => q.id === s.id) || {}, gal = SH[ss.shell] && SH[ss.shell].galleries, D = { HD: js.HD, HW: js.HW, EAVE: js.EAVE || 6, RIDGE: js.RIDGE, lean: gal ? +gal.lean || 0 : 0 };
      if (!(js.HD > 0 && js.HW > 0) || !GV.shadowShape) { in4d = 1e9; rep.push(s.id + ': ' + (GV.shadowShape ? 'no dims' : 'the page has no such shape (shadowShape)')); continue; }
      const F = GV.roomFloor(D), I = GV.shadowIndex(); let hi = 0, lo = 0;
      for (const el of [3, 8, 20, 34, 55, 80]) for (let az = 0; az < 360; az += 15) { const e = el * Math.PI / 180, z = az * Math.PI / 180, d = [Math.cos(e) * Math.cos(z), Math.sin(e), Math.cos(e) * Math.sin(z)];
        const cutA = GV.shadowShape(d, D, F, 0), all = GV.shadowShape(d, D, null, 0), inside = area(cutA, I, F), was = area(all, I, F);
        hi = Math.max(hi, inside); lo = Math.max(lo, Math.abs(area(cutA, I) - (area(all, I) - was)) / Math.max(1, area(all, I))); ctrl = Math.min(ctrl, was); }
      in4d = Math.max(in4d, hi); lost4d = Math.max(lost4d, lo); rep.push(s.id + ': ' + hi.toFixed(3) + ' m2 over the floor, the shadow outdoors kept to ' + (100 * lo).toFixed(4) + ' %'); }
    ok(in4d < 0.01 && lost4d < 1e-4, '4d ' + P.id + ': the shed\'s outdoor shadow has no part over the room\'s floor, and keeps all of itself outdoors', rep.join('; '));
    ok(ctrl > 10 && ctrl < 1e9, '4d CONTROL ' + P.id + ': the same measure sees the uncut shadow over the floor', ctrl.toFixed(0) + ' m2 at the least');
    // 4e THE APRON'S NEAR PICTURE STAYS OUTDOORS (the same day, the same fault: 1 cm under the floor, its polygonOffset wins): every
    // decal as the page cuts it - nothing over the room's floor, the rest whole, each new corner's attributes the mix of its triangle's
    const rep2 = []; let in4e = 0, lost4e = 0, ctrl2 = 0, mix = 0;
    for (const s of P.sheds) { const js = J.sheds.find(q => q.id === s.id) || {}, ss = S.sheds.find(q => q.id === s.id) || {}, gal = SH[ss.shell] && SH[ss.shell].galleries, F = GV.roomFloor({ HD: js.HD, HW: js.HW, lean: gal ? +gal.lean || 0 : 0 });
      const c = Math.cos(s.ry), sn = Math.sin(s.ry), dx = J.origin[0] - s.x, dz = J.origin[2] - s.z, R = { c, s: sn, x: dx * c - dz * sn, y: 0, z: dx * sn + dz * c };
      if (!F || !GV.cutFloor) { in4e = 1e9; rep2.push(s.id + ': ' + (F ? 'the page has no such cut (cutFloor)' : 'no dims')); continue; }
      const toR = p => { const o = new Float64Array(p.length); for (let i = 0; i < p.length; i += 3) { o[i] = p[i] * c - p[i + 2] * sn + R.x; o[i + 2] = p[i] * sn + p[i + 2] * c + R.z; } return o; };
      for (const M of J.meshes) { if (M.kind !== 'decal') continue; const get = (a, T, n) => new T(B.buffer.slice(B.byteOffset + a.at, B.byteOffset + a.at + a.n * n));
        const pos = get(M.pos, Float32Array, 4), idx = M.idx.t === 'u32' ? get(M.idx, Uint32Array, 4) : get(M.idx, Uint16Array, 2);
        // (a second attribute made of the position itself: what the cut gives a new corner must be that corner's own place)
        const K = GV.cutFloor({ position: [pos, 3], mix: [Float32Array.from(pos), 3] }, idx, R, F), A0 = toR(pos), A1 = toR(K.A.position[0]), was = area(A0, idx, F), all = area(A0, idx), now = area(A1, K.I, F);
        K.A.mix[0].forEach((v, i) => { mix = Math.max(mix, Math.abs(v - K.A.position[0][i])); });
        in4e = Math.max(in4e, now); ctrl2 = Math.max(ctrl2, was); lost4e = Math.max(lost4e, Math.abs(area(A1, K.I) - (all - was)) / all); rep2.push(s.id + ' ' + M.name + ': ' + was.toFixed(0) + ' -> ' + now.toFixed(3) + ' m2 over the floor of ' + all.toFixed(0)); } }
    ok(in4e < 0.05 && lost4e < 1e-4 && mix < 1e-4, '4e ' + P.id + ': no part of the apron\'s near picture over the room\'s floor, all of it kept outdoors', rep2.join('; '));
    ok(ctrl2 > 10, '4e CONTROL ' + P.id + ': the same measure sees the cooked picture over the floor', ctrl2.toFixed(0) + ' m2'); }
}
// 5 the page's seams
{ const src = f => fs.readFileSync(path.join(ROOT, f), 'utf8'), build = src('tools/build.js'), han = src('src/viewer/hangar.js'), gv = src('src/viewer/garage_view.js'), app = src('src/viewer/app.js');
  ok(/'hangar_view\.js',[^\n]*\n\s*'garage_view\.js'/.test(build), '5a the build manifest carries garage_view.js after hangar_view.js');
  // (re-pinned 22 Nov WITH ITS REASON: gviewFrom gained `hold` - the scene is built held down while its programs link off the frame, PERF-LEAD's ask;
  //  the rule held here is unchanged: the room stands a scene by its shed's place in the world)
  ok(/gviewFrom: \(pack, hold\) =>/.test(han) && /GARAGE_VIEW\.build\(THREE, pack, \{ shed: SHED_W/.test(han), '5b the room stands a scene by its shed\'s place in the world (gviewFrom, SHED_W)');
  ok(/o\.visible = !viewOut && \(!GVIEW \|\| o === GVIEW\.group \|\| o === GVIEW\.shadow\)/.test(han) && /ROOM_PAD\.visible = !viewOut && !GVIEW/.test(han), '5c the hand-drawn outdoors stay down while a scene stands (outdoorsShow)');
  ok(/group\.rotation\.y = -sh\.ry/.test(gv) && !/siteToLocal/.test(gv), '5d the scene is placed by the shed\'s TRUE yaw (no siteToLocal quarter turn)');
  // (re-pinned 22 Nov WITH ITS REASON: GATE ASSETS AS4a wants every material made in matlib.js, so the unlit material is MATLIB's 'basic' shape -
  //  MeshBasicMaterial by matlib.js SHAPES; the rule held here is unchanged: unlit for three, never a Standard material)
  // (and 24 Nov, GATE PROGRAMS 7: both material sites carry MATLIB's owner argument - the scene's and the shed's shadow)
  ok(/fog: false/.test(gv) && /MATLIB\.make\(THREE, 'basic', Object\.assign\(\{ fog: false \}, p\), 'garage \/ door view \/ scene'\)/.test(gv) && /, 'garage \/ door view \/ shadow'\)\);/.test(gv) && !/MeshStandardMaterial/.test(gv) && !/'std'|'house'|'cut'|'glass'|'glow'/.test(gv) && /customProgramCacheKey = \(\) => 'gview-lit' \+ \(nrm \? '-n' : ''\)/.test(gv),
    '5e the scene\'s materials carry the WORLD\'s light themselves (unlit for three: no room lamp, no probe, no room fog), two program keys at most');
  ok(/A\.array\.set\(shadowShape\(d, D, FL, S\.sill \+ 0\.016\)\)/.test(gv), '5o the sheet the page draws is that shape, cut to the same floor the ground is held under (shadowShape, roomFloor)');
  ok(/if \(FL && M\.kind === 'decal'\) \{[^\n]*\n\s*const K = cutFloor\(A, idx, toRoom, FL\);/.test(gv), '5p the page cuts every decal of the scene by the room\'s floor (cutFloor)');
  ok(/GV_LAST = \[day, /.test(han) && /if \(GV_LAST && B\.update\) B\.update\(GV_LAST\[0\], GV_LAST\[1\]\)/.test(han), '5g a scene that lands takes the last day of the room at once (it stood black at the boot hour until the clock moved)');
  // THE DOOR VIEW AS THE GAME SHOWS IT (the user, 22 Nov: "why are we not just using the same method?")
  { const rw = src('src/viewer/render_world.js');
    ok(/lightFor: \(day, cT\) => \{/.test(rw) && /SKY_LIGHT\.applyDay\(day, \{ key: k, hemi: h, renderer: null, unit: LIGHT_UNIT,/.test(rw),
      '5h the world hands its light for a day on stand-in lights, with no renderer (WORLD_RIG.lightFor: nothing of the world moves)');
    ok(/const WL = \(GVIEW && [^\n]*WORLD_RIG\.lightFor\(day, cloudT\) : null;\n  const r = SKY_LIGHT\.applyDay\(day, \{ key, renderer, unit: 1,/.test(han),
      '5i the room asks the world\'s light BEFORE its own applyDay, and only while a scene stands (the dome\'s scale and the night grade are written back for the room)');
    ok(/aa\.setPre\(\(r, cam, rt, drawnScene\) => \{ if \(drawnScene === scene\) CLOUDS\.draw\(r, cam, rt, true\); else gviewCloudPre\(r, cam, rt, drawnScene\); \}\);/.test(app)
      && /if \(drawnScene !== hangarScene\) return;\n    const wc = hangar\.gviewCloudCam\(cam\); if \(!wc\) return;\n/.test(app) && /CLOUDS\.draw\(r, wc, rt, true\); hangar\.gviewCloudDone\(\);/.test(app),
      '5j the clouds through the door are the game\'s own pass, from the room\'s eye stood in the world (the world\'s branch of the hook unchanged)');
    ok(/if \(hangar\.gviewBake\) hangar\.gviewBake\(true\);/.test(app) && /if \(hangar\.gviewBake\) hangar\.gviewBake\(false\);/.test(app) && /GV_COMP\.userData\.sharedGeo = true/.test(han),
      '5k the room\'s probe is shot at the room\'s level and the frame\'s draw puts the day back; the game\'s composite material is never disposed with a room'); }
  ok(/GARAGE_VIEW\.prelink = \(\) =>/.test(app) && /H\.gviewFrom\(pack, true\)/.test(app) && /compileSliced\(B\.group, aa && aa\.target \? aa\.target\(\) : null, hangarScene\)/.test(app) && /H\.gviewShow\(\); GARAGE_VIEW\.ready = true;/.test(app),
    '5l the programs of a scene link OFF the frame (built held down, compileSliced, then shown), behind one entry point (GARAGE_VIEW.prelink, GARAGE_VIEW.ready)');
  ok(/const GVIEW_WAIT = (\d+);/.test(app) && +app.match(/const GVIEW_WAIT = (\d+);/)[1] >= 300 && /if \(\+\+gviewTicks < GVIEW_WAIT\) return;/.test(app) && /gviewTicks = GVIEW_WAIT; gviewTick\(\);/.test(app),
    '5m the first scene of a session waits for the garage to have run (never inside a boot step); the boot list may ask earlier through prelink()');
  // (24 Nov, A0 / L40N: ROUNDTRIP's roll-out 1 linked the scene's programs - the wait ran out inside the roll-out's shot)
  { const t = app.indexOf('if (++gviewTicks < GVIEW_WAIT) return;'), g = app.indexOf('ROLLANIM.busy && ROLLANIM.busy()) return;', t), f = app.indexOf('gviewFor = hangar;', t);
    ok(t > 0 && g > t && f > g, '5n the scene\'s first load never starts while a roll-out shot plays (its fetch, build and links wait for the shed)'); }
  ok(/gviewTick\(\)/.test(app) && /GARAGE_VIEW\.find\(window\.FLYDIY_WORLD, roomBase\(\), roomId\(\)\)/.test(app), '5f app.js asks for the room\'s scene by its world, field and shed, behind the room (gviewTick, GARAGE_VIEW.find)');
}
console.log(fails ? 'GATE GARAGEVIEW: FAIL (' + fails + ')' : 'GATE GARAGEVIEW: PASS');
process.exit(fails ? 1 : 0);
