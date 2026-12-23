#!/usr/bin/env node
// road_cull_ab.js (ROAD-CULL, Perf Lead 23 Dec; * World . airfields' review points 4 and 5): THE CUT DRAWS WHAT THE OLD LAYOUT DREW.
// The game's own page (page_rig), paused; each view drawn with the cut ON, ON again (the noise floor: clouds, water, a temporal AA
// may move between two grabs of the same scene), then OFF (PAVEMENT.ROADLOD.cull.on = false, set in the page: the next tick composes
// the old layout at once) - and compared pixel for pixel. A view passes when diff(ON, OFF) <= diff(ON, ON2) + slack.
//   HOME     the stand: on the ground (two headings), 300 m up, 1 km up
//   TOWN     the densest road kilometre of the island (read off the road chunks): the ground, 300 m, 1 km
//   FAR      2.5 km over the island, level and 45 deg down (review point 5: no holes)
//   WHIP     at TOWN 300 m: composed, then the road tick held (PAVEMENT.roadLodTick a no-op) and the eye turned 180 deg - every draw
//            from there is a camera the cut was not composed for: the guard must give the FULL index (ROADLOD.cull.fb rises) and the
//            picture must equal the same view drawn with the full index on purpose (the tick forced to 'full')
// Writes <out>/<view>_{on,off,diff}.png (diff only when pixels differ) and <out>/road_cull_ab.json; exit 0 = every view passes,
// the cut cut something somewhere, and the whip fell back.
//   node tools/perf/road_cull_ab.js [--soft] [--size 640x360] [--cap 2400] [--out DIR] [--q world=jolene]
//   --soft: SwiftShader (a cloud worker, or a CPU token on the box); without it the real GPU (A0's booked slot only)
'use strict';
const path = require('path'), fs = require('fs');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] != null ? argv[i + 1] : d; };
const SOFT = argv.includes('--soft'), OUT = path.resolve(opt('out', 'road_cull_ab_out')), Q = opt('q', 'world=jolene');
const PNG = require(path.join(__dirname, '..', 'garage_view', 'png.js'));
const sleep = ms => new Promise(r => setTimeout(r, ms));

// pixels that differ: any channel by more than `tol`
function diff(a, b, tol) {
  const A = PNG.decode(a), B = PNG.decode(b);
  if (A.w !== B.w || A.h !== B.h) return { n: -1, img: null };
  const ch = A.ch, cb = B.ch, n0 = A.w * A.h, img = new Uint8Array(n0 * 3); let n = 0, mx = 0;
  for (let i = 0; i < n0; i++) { let d = 0; for (let k = 0; k < 3; k++) d = Math.max(d, Math.abs(A.data[i * ch + k] - B.data[i * cb + k]));
    if (d > mx) mx = d; const g = (A.data[i * ch] + A.data[i * ch + 1] + A.data[i * ch + 2]) / 9;
    if (d > tol) { n++; img[i * 3] = 255; img[i * 3 + 1] = 0; img[i * 3 + 2] = 0; } else { img[i * 3] = img[i * 3 + 1] = img[i * 3 + 2] = g; } }
  return { n, max: mx, px: n0, w: A.w, h: A.h, img };
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const rig = await require(path.join(__dirname, '..', 'page_rig.js')).start({ soft: SOFT, needGpu: !SOFT, cap: +opt('cap', 2400), size: opt('size', '640x360'), q: Q, boot: 900 });
  const res = { when: new Date().toISOString(), q: Q, soft: SOFT, gpu: rig.gpu, views: [], ok: false };
  const save = () => fs.writeFileSync(path.join(OUT, 'road_cull_ab.json'), JSON.stringify(res, null, 1));
  const say = s => { console.log(s); };
  const stat = () => rig.J(`(() => { const R = PAVEMENT.ROADLOD, C = R.cull; return { on: C.on, mode: C.mode, cut: Math.round(C.cut), kept: Math.round(C.kept), live: Math.round(C.live), ucut: Math.round(C.ucut), fb: C.fb, fbU: C.fbU, tris: Math.round(R.tris), sets: R.set.size, err: R.err || null, pavlod: window.GFX && GFX.get ? GFX.get().pavlod : null }; })()`);
  const setCull = async on => { await rig.ev(`PAVEMENT.ROADLOD.cull.on = ${!!on}`); await rig.frames(6); };
  const SLACK = px => Math.max(150, Math.round(px * 0.0008));
  let bad = 0;
  const ab = async (name, x, y, z, yaw, pitch) => {
    await setCull(true); await rig.eye(x, y, z, yaw, pitch); await rig.frames(12);
    const s0 = await stat(), a = await rig.grab({ settle: 6 }), a2 = await rig.grab({ settle: 6 }), s1 = await stat();
    await setCull(false); const b = await rig.grab({ settle: 6 }), s2 = await stat(); await setCull(true);
    const nAA = diff(a, a2, 12), nAB = diff(a, b, 12), ok = nAB.n >= 0 && nAB.n <= nAA.n + SLACK(nAB.px) && s2.on === false;
    fs.writeFileSync(path.join(OUT, name + '_on.png'), a); fs.writeFileSync(path.join(OUT, name + '_off.png'), b);
    if (nAB.n > 0) fs.writeFileSync(path.join(OUT, name + '_diff.png'), PNG.encode(nAB.w, nAB.h, 3, nAB.img));
    const v = { name, eye: [x, y, z, yaw, pitch].map(q => +(+q).toFixed(2)), cullOn: s0, afterGrabs: s1, cullOff: s2, noise: nAA.n, diffOnOff: nAB.n, maxDiff: nAB.max, slack: SLACK(nAB.px), ok };
    res.views.push(v); save(); if (!ok) bad++;
    say((ok ? 'PASS ' : 'FAIL ') + name + ': ON vs OFF ' + nAB.n + ' px differ (noise ON vs ON ' + nAA.n + ', slack ' + SLACK(nAB.px) + '); cut ' + s0.cut + ' / kept ' + s0.kept + ' far triangles, live ' + s0.live + ', under cut ' + s0.ucut + ', fallbacks ' + s0.fb + ' -> ' + s1.fb);
    return v;
  };
  try {
    await rig.fly(); await sleep(3000); await rig.pause(); await rig.anchor();
    const st = await stat(); say('ROADLOD at the stand: ' + JSON.stringify(st)); res.stand = st;
    if (!st.sets) throw new Error('no merged road registered (PAVEMENT.ROADLOD.set empty): not the island, or the roads not merged');
    const H = rig.plane.target;
    await ab('home_ground_a', H[0], H[1] + 3, H[2], 0, -0.05);
    await ab('home_ground_b', H[0], H[1] + 3, H[2], Math.PI, -0.05);
    await ab('home_300', H[0], H[1] + 300, H[2], 0.7, -0.35);
    await ab('home_1km', H[0], H[1] + 1000, H[2], 2.2, -0.5);
    // the densest road kilometre: a town
    const T = await rig.J(`(() => { const m = new Map(); for (const L of PAVEMENT.ROADLOD.set) for (const c of (L.ch || [])) { const k = Math.floor(c.x / 1000) + ',' + Math.floor(c.z / 1000); m.set(k, (m.get(k) || 0) + 1); }
      let best = null, n = 0; for (const [k, v] of m) if (v > n) { n = v; best = k; } if (!best) return null; const [i, j] = best.split(',').map(Number); return { x: i * 1000 + 500, z: j * 1000 + 500, chunks: n }; })()`);
    say('the densest road kilometre: ' + JSON.stringify(T)); res.town = T;
    if (T) {
      await rig.place(T.x, T.z, 3); const P = rig.plane.target;
      await ab('town_ground', P[0], P[1] + 3, P[2], 0.4, -0.05);
      await ab('town_300', P[0], P[1] + 300, P[2], 1.9, -0.35);
      await ab('town_1km', P[0], P[1] + 1000, P[2], 3.6, -0.5);
      await ab('far_2500_level', P[0], P[1] + 2500, P[2], 0.9, 0);
      await ab('far_2500_down45', P[0], P[1] + 2500, P[2], 4.4, -0.785);
      // THE WHIP: composed at town 300 m looking 1.9 rad; the tick held; the eye turned 180 deg; drawn - against the same view on the full index
      await setCull(true); await rig.eye(P[0], P[1] + 300, P[2], 1.9, -0.35); await rig.frames(12);
      const w0 = await stat();
      await rig.ev(`(() => { PAVEMENT.__rlt = PAVEMENT.__rlt || PAVEMENT.roadLodTick; PAVEMENT.roadLodTick = () => {}; })()`);
      await rig.eye(P[0], P[1] + 300, P[2], 1.9 + Math.PI, -0.35);
      const wa = await rig.grab({ settle: 4 }), w1 = await stat();
      await rig.ev(`(() => { const t = PAVEMENT.__rlt; PAVEMENT.roadLodTick = (e, on, d, c) => t(e, false, d, c); })()`); await rig.frames(8);
      const wb = await rig.grab({ settle: 4 }), wb2 = await rig.grab({ settle: 4 });
      await rig.ev(`(() => { PAVEMENT.roadLodTick = PAVEMENT.__rlt; delete PAVEMENT.__rlt; })()`); await rig.frames(8);
      const wc = await rig.grab({ settle: 4 }), w2 = await stat();
      const nW = diff(wa, wb, 12), nN = diff(wb, wb2, 12);   // nN: the noise floor (the full index grabbed twice)
      fs.writeFileSync(path.join(OUT, 'whip_guard.png'), wa); fs.writeFileSync(path.join(OUT, 'whip_full.png'), wb); fs.writeFileSync(path.join(OUT, 'whip_after.png'), wc);
      if (nW.n > 0) fs.writeFileSync(path.join(OUT, 'whip_diff.png'), PNG.encode(nW.w, nW.h, 3, nW.img));
      const okW = w1.fb > w0.fb && w0.cut > 0 && nW.n >= 0 && nW.n <= Math.max(0, nN.n) + SLACK(nW.px);
      res.whip = { composed: w0, held: w1, after: w2, diffGuardFull: nW.n, noise: nN.n, maxDiff: nW.max, slack: SLACK(nW.px), ok: okW }; save(); if (!okW) bad++;
      say((okW ? 'PASS ' : 'FAIL ') + 'whip: the tick held, the eye turned 180 deg: fallbacks ' + w0.fb + ' -> ' + w1.fb + ' (the guard gave the full index), against the full index on purpose ' + nW.n + ' px differ (slack ' + SLACK(nW.px) + '); the cut before the turn ' + w0.cut + ' far triangles; after the tick is back: cut ' + w2.cut);
    } else { bad++; say('FAIL no road chunks to find a town by'); }
    const anyCut = res.views.some(v => v.cullOn.cut > 0);
    if (!anyCut) { bad++; say('FAIL the cut cut nothing in any view (pavlod ' + st.pavlod + '): nothing proven'); }
    res.ok = bad === 0; save();
    say('ROAD-CULL A/B: ' + (res.ok ? 'PASS' : 'FAIL (' + bad + ')') + ' - ' + OUT);
  } catch (e) { say('ERROR ' + (e && e.stack || e)); try { say(JSON.stringify(await rig.why())); } catch (x) {} res.error = String(e && e.message || e); save(); bad++; }
  finally { await rig.close(); }
  process.exit(bad ? 1 : 0);
})();
