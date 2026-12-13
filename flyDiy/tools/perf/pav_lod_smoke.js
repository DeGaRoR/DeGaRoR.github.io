#!/usr/bin/env node
// pav_lod_smoke.js (PAV-FAR-LOD, * World . airfields, 9 Dec): Graphics > terrain > 'far strips' on the game's own page.
// The aircraft placed on a strip (default w15, the bench's heavy strip), then: 'full' draws every strip refined; 'coarse'
// swaps every strip whose box is past FLYDIY_STRIPLOD.far metres to its coarse form once its refined form is on the GPU (coarse > 0, none refused, no error);
// back to 'full', every strip on its refined form again. Prints each strip's triangles refined / coarse and its distance,
// and the sum in view of the frustum - so the near strip's own share of the pavement's triangles is read off the page.
//   node tools/perf/pav_lod_smoke.js [--soft] [--strip w15] [--size 960x540] [--cap 1500] [--out file.json]
//   --soft: SwiftShader (a CPU-token draft, the E-cores: cpu_token pins it); without it the real GPU (a booked slot, --headed
//   comes from the rig's own default).
'use strict';
const path = require('path'), fs = require('fs');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const SOFT = argv.includes('--soft'), STRIP = opt('strip', 'w15'), OUT = opt('out', null);
(async () => {
  const rig = await require(path.join(__dirname, '..', 'page_rig.js')).start({ soft: SOFT, needGpu: !SOFT, cap: +opt('cap', 1500), size: opt('size', '960x540') });
  const res = { strip: STRIP, soft: SOFT, gpu: rig.gpu, steps: [], ok: false };
  const say = s => { console.log(s); res.steps.push(s); };
  try {
    await rig.fly();
    const a = await rig.J(`(() => { const w = FLIGHT_PROBE && FLIGHT_PROBE.world ? FLIGHT_PROBE.world() : (window.FLYDIY_WORLD || null);
      const A = (w && w.aerodromes || []).find(q => q.id === ${JSON.stringify(STRIP)}); return A ? { x: A.x, z: A.z, hdg: A.hdg, len: A.len, wid: A.wid } : null; })()`);
    if (!a) throw new Error('strip ' + STRIP + ' not found on world.aerodromes');
    // the aircraft at the strip's end a, 30 m in, on the ground (the bench's taxi)
    const u = a.len / 2 - 30, x = a.x + Math.cos(a.hdg || 0) * u, z = a.z + Math.sin(a.hdg || 0) * u;
    await rig.place(x, z, 0);
    await rig.frames(20);
    const state = () => rig.J(`(() => { const L = window.FLYDIY_STRIPLOD; if (!L) return null; const cam = FLIGHT_PROBE.camGet ? FLIGHT_PROBE.camGet() : null;
      const e = (window.FLYDIY_CAMERA || (FLIGHT_PROBE.camera && FLIGHT_PROBE.camera())) || null, ep = e && e.position ? e.position : (cam && cam.pos ? { x: cam.pos[0], z: cam.pos[2] } : { x: ${x}, z: ${z} });
      const tri = g => g ? Math.round((g.index ? g.index.count : g.attributes.position.count) / 3) : 0, rows = [];
      for (const pm of L.meshes) { const S = pm.userData.stripLod, A = S.a, c = Math.cos(A.hdg || 0), s = Math.sin(A.hdg || 0), dx = ep.x - A.x, dz = ep.z - A.z;
        const d = Math.hypot(Math.max(0, Math.abs(dx * c + dz * s) - A.len / 2), Math.max(0, Math.abs(dx * s - dz * c) - A.wid / 2));
        rows.push({ id: A.id, d: Math.round(d), near: tri(S.near), far: S.far ? tri(S.far) : null, up: !!S.up, on: pm.geometry === S.far ? 'coarse' : 'refined', live: !!pm.parent }); }
      rows.sort((p, q) => p.d - q.d);
      return { mode: L.mode, coarse: L.coarse, built: L.built, refused: L.refused, swaps: L.swaps, err: L.err || null, far: L.far, gfx: window.GFX.get().pavlod, rows }; })()`);
    // the frame's median over n rAF frames (the page's clock; the aircraft paused, the world drawn): a GPU slot's comparison, a draft on --soft
    const NF = SOFT ? 6 : 120, ft = () => rig.J(`new Promise(res => { const t = []; let p = performance.now(); const f = () => { const q = performance.now(); t.push(q - p); p = q; if (t.length < ${NF}) requestAnimationFrame(f); else { t.shift(); t.sort((a, b) => a - b); res({ med: +t[t.length >> 1].toFixed(2), p90: +t[Math.floor(t.length * 0.9)].toFixed(2), n: t.length }); } }; requestAnimationFrame(f); })`);
    await rig.ev(`window.GFX.set('pavlod', 'full')`); await rig.frames(30);   // (AFB39 10 Dec: the row's default is 'auto' now, some strips may stand coarse)
    const s0 = await state(), f0 = await ft();
    say(`frame (full): median ${f0.med} ms, p90 ${f0.p90} ms over ${f0.n}`); res.f0 = f0;
    if (!s0) throw new Error('window.FLYDIY_STRIPLOD missing (not this build?)');
    say(`full: gfx ${s0.gfx}, ${s0.rows.length} strips registered, coarse ${s0.coarse}, built ${s0.built}, swaps ${s0.swaps}, err ${s0.err}`);
    for (const r of s0.rows) say(`  ${r.id.padEnd(10)} ${String(r.d).padStart(6)} m  refined ${String(r.near).padStart(8)} tris`);
    const sum = s0.rows.reduce((t, r) => t + r.near, 0), own = (s0.rows.find(r => r.id === STRIP) || { near: 0 }).near;
    say(`all strips refined: ${sum} tris; ${STRIP} (the near strip) ${own} = ${(100 * own / Math.max(1, sum)).toFixed(0)} %`);
    const okFull0 = s0.gfx === 'full' && s0.coarse === 0 && s0.rows.every(r => r.on === 'refined') && !s0.err;
    await rig.ev(`window.GFX.set('pavlod', 'coarse')`); await rig.frames(30);
    const s1 = await state(), f1 = await ft();
    say(`frame (coarse): median ${f1.med} ms, p90 ${f1.p90} ms over ${f1.n}`); res.f1 = f1;
    say(`coarse: coarse ${s1.coarse}, built ${s1.built}, refused ${s1.refused}, swaps ${s1.swaps}, err ${s1.err}`);
    for (const r of s1.rows) say(`  ${r.id.padEnd(10)} ${String(r.d).padStart(6)} m  ${r.on.padEnd(8)} ${String(r.on === 'coarse' ? r.far : r.near).padStart(8)} tris`);
    const drawn = s1.rows.reduce((t, r) => t + (r.on === 'coarse' ? r.far : r.near), 0);
    say(`all strips as drawn now: ${drawn} tris (from ${sum})`);
    const nearStill = s1.rows.filter(r => r.d <= s1.far - 80).every(r => r.on === 'refined'), farAll = s1.rows.filter(r => r.d > s1.far && r.up).every(r => r.on === 'coarse');
    const okCoarse = s1.coarse > 0 && s1.refused === 0 && !s1.err && nearStill && farAll;
    await rig.ev(`window.GFX.set('pavlod', 'full')`); await rig.frames(30);
    const s2 = await state();
    say(`back to full: coarse ${s2.coarse}, err ${s2.err}, every strip refined ${s2.rows.every(r => r.on === 'refined')}`);
    const okFull1 = s2.coarse === 0 && !s2.err && s2.rows.every(r => r.on === 'refined');
    const errs = rig.errors && rig.errors.length ? rig.errors : [];
    if (errs.length) say('page errors: ' + errs.slice(0, 5).join(' | '));
    res.ok = okFull0 && okCoarse && okFull1 && !errs.length; res.s0 = s0; res.s1 = s1; res.s2 = s2;
    say(`PAVLOD SMOKE: ${res.ok ? 'PASS' : 'FAIL'} (full swaps nothing ${okFull0}; coarse far, near refined ${okCoarse}; back to full ${okFull1}; page errors ${errs.length})`);
  } catch (e) { say('PAVLOD SMOKE: THROW ' + (e && e.stack || e)); try { say(await rig.why()); } catch (e2) {} }
  if (OUT) fs.writeFileSync(OUT, JSON.stringify(res, null, 1));
  await rig.close();
  process.exit(res.ok ? 0 : 1);
})();
