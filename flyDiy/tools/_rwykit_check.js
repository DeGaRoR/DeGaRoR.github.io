#!/usr/bin/env node
// _rwykit_check.js - GATE RWYKIT (WS-138, the user 30 Nov 2026: "a new, proper, professional and optimized, textures and
// weathered wind sock model, as well as the PAPI and VASI, and all accessories of runways"; the plan and its log:
// D:/Dev/flydiy-notes/WS-138-RUNWAY-KIT-PLAN.md). Node only: the real vendor three (r186), rwy_kit.js, the core, Jolene's
// shipped island (its premises fixture) and the procedural world.
//
//   SOCK    the model's rows (ICAO Annex 14 5.1.1: >= 3.6 m long, >= 0.9 m across the throat; five bands; a 6 m mast); THE
//           RESPONSE: the fill monotone in the wind, hanging under hangKt, full at fullKt, a band a 3 kt; the fabric streams
//           downwind (the tail's bearing from the throat within 2 deg of the wind's at 8+ m/s once the swing has settled);
//           the swing settles (a 45 deg shift: overshoot under 20 deg, inside 2 deg by 4 s); a calm sock hangs (the tail
//           > 2.5 m under the throat) on its last heading; the same state and time give the same vertices; a paused clock
//           moves nothing (no write); the throat stays on the ring; the sheet is drawn and deterministic
//   AIDS    (step 3) the places (left of the landing, 15 m out, 9 m apart, the TCH's distance; settings 3.5 / 3.17 / 2.83 /
//           2.5 at 3 deg) and THE COLOUR BY THE EYE: the shader's lobe transcribed and held to its text, the eye swept
//           1-5 deg at 0.5 / 1 / 3 / 5 km: all white above 3.5, all red below 2.5, two and two on the slope, 3/1 and 1/3
//           between; an APAPI one and one; a VASI red over white; dark from behind and past the azimuth; the lens >= 1.5 px
//           at 5 km; a day level > 0; every Jolene field with a PAPI / VASI stands them (not only the departure's)
//   CLASS   (step 4) the kit by class: a record that never says is LIT (no night job moves - A0 30 Nov) with today's
//           lights; 'auto' takes its class (paved: lights, PAPI, signs, bars >= 1200 m, a beacon >= 2 km; gravel: cones,
//           an APAPI >= 500 m; bush: tyres; snow: poles; water: nothing on the water); every piece's triangles face out;
//           nothing elevated on a pavement or another strip; the strips >= 1500 m stand two socks
//   EDITOR  (step 5) every switch of the kit is a row of the runway inspector, the validator takes the words and names a
//           bad one, a new strip says 'auto', the record's kit rides into the aerodrome
//   BUDGET  the pools: the socks are four meshes for the island whatever their count, the static kit two, the aids one
//           layer; the kit's triangles per piece within their rows
//
//   node tools/_rwykit_check.js [--verbose]  -> "GATE RWYKIT: PASS|FAIL"
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname, ROOT = path.join(T, '..');
const VERBOSE = process.argv.includes('--verbose');
const THREE = require(path.join(ROOT, 'vendor', 'three.min.js'));
const C = require(path.join(T, 'flight_core.js'));
for (const k of Object.keys(C)) global[k] = C[k];
const KIT = require(path.join(ROOT, 'src', 'viewer', 'rwy_kit.js'));
const rd = p => fs.readFileSync(p, 'utf8');
let fails = 0, nOk = 0;
const ok = (c, label, extra) => { if (!c || VERBOSE) console.log((c ? '  ok     ' : '  FAIL   ') + label + (extra !== undefined ? '  (' + extra + ')' : '')); if (c) nOk++; else fails++; return c; };
const D = Math.PI / 180, KT = KIT.KT;
console.log('GATE RWYKIT - the runway kit (WS-138)');

// ---- SOCK ------------------------------------------------------------------------------------------------------------------
{
  const S = KIT.SOCK2;
  ok(S.len >= 3.6 && 2 * S.mouthR >= 0.9 && S.tailR < S.mouthR && S.bands === 5 && S.mastH >= 4.5 && S.mastH <= 6.5 && S.fullKt === 15,
    'SOCK the model: ' + S.len + ' m long, ' + (2 * S.mouthR) + ' m across the throat, five bands, full at 15 kt, a ' + S.mastH + ' m mast (ICAO 5.1.1)');
  // the fill: monotone, hanging under hangKt, full at fullKt, a band (a fifth) every 3 kt
  let mono = true, last = -1;
  for (let kt = 0; kt <= 25; kt += 0.25) { const f = KIT.sockFill(kt * KT); if (f < last - 1e-12) mono = false; last = f; }
  const bandAt = kt => Math.round(KIT.sockFill(kt * KT) * 5);
  ok(mono && KIT.sockFill((S.hangKt - 0.01) * KT) === 0 && KIT.sockFill(S.fullKt * KT) === 1 && KIT.sockFill(14 * KT) < 1 && Math.abs(bandAt(7.5) - 2) <= 1 && Math.abs(bandAt(10.5) - 3) <= 1,
    'SOCK the fill: monotone, limp under ' + S.hangKt + ' kt, full at 15 kt, about a band a 3 kt', [3, 6, 9, 12, 15].map(k => k + 'kt ' + KIT.sockFill(k * KT).toFixed(2)).join(' '));
  // a sock in a steady wind: the swing settles on it, the fabric streams downwind
  const L = KIT.fabricLayout(), nv = L.nvF + L.nvS, pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3);
  const tailOf = () => { const N = S.rings, M = S.sides; let x = 0, y = 0, z = 0; for (let j = 0; j < M; j++) { const k = (N * (M + 1) + j) * 3; x += pos[k] / M; y += pos[k + 1] / M; z += pos[k + 2] / M; } return [x, y, z]; };
  const throatOf = () => { const M = S.sides; let x = 0, y = 0, z = 0; for (let j = 0; j < M; j++) { x += pos[j * 3] / M; y += pos[j * 3 + 1] / M; z += pos[j * 3 + 2] / M; } return [x, y, z]; };
  let worstDir = 0, n = 0;
  for (const V of [8, 10, 14]) for (let k = 0; k < 12; k++) {
    const th = k / 12 * 2 * Math.PI, wx = V * Math.cos(th), wz = V * Math.sin(th), st = KIT.sockState([100, 50, -200], th + 1.2);
    for (let t = 0; t <= 12; t += 1 / 20) KIT.sockStep(st, wx, wz, t);
    KIT.fabricWrite(st, 12, pos, nor, 0);
    const a = throatOf(), b = tailOf(), dirT = Math.atan2(b[2] - a[2], b[0] - a[0]);
    let e = Math.abs(dirT - th) % (2 * Math.PI); if (e > Math.PI) e = 2 * Math.PI - e;
    worstDir = Math.max(worstDir, e / D); n++;
  }
  ok(worstDir < 2, 'SOCK in a steady 8-14 m/s the fabric streams downwind (' + n + ' winds; the tail\'s bearing from the throat)', 'worst ' + worstDir.toFixed(2) + ' deg');
  // the swing: a 45 deg shift settles without a wild overshoot
  { const st = KIT.sockState([0, 6, 0], 0); KIT.sockStep(st, 8, 0, 0); let over = 0, at4 = null;
    for (let t = 0; t <= 8.0001; t += 1 / 20) { KIT.sockStep(st, 8 * Math.cos(45 * D), 8 * Math.sin(45 * D), t + 0.05); const dev = (st.yaw - 45 * D) / D; over = Math.max(over, dev); if (Math.abs(t - 4) < 1e-6) at4 = dev; }
    ok(over < 20 && Math.abs(at4) < 2, 'SOCK a 45 deg shift: it swings over by ' + over.toFixed(1) + ' deg and is within 2 deg by 4 s', at4 !== null ? at4.toFixed(2) + ' deg at 4 s' : 'n/a'); }
  // calm: it hangs on its last heading, the tail well under the throat
  { const st = KIT.sockState([0, 6, 0], 0); KIT.sockStep(st, 0, 8, 0); const yaw = st.yaw; KIT.sockStep(st, 0, 0, 1); KIT.sockStep(st, 0, 0, 5);
    KIT.fabricWrite(st, 5, pos, nor, 0); const a = throatOf(), b = tailOf();
    ok(Math.abs(st.yaw - yaw) < 1e-9 && a[1] - b[1] > 2.5, 'SOCK in a calm it hangs (the tail ' + (a[1] - b[1]).toFixed(2) + ' m under the throat) on its last heading'); }
  // the throat on the ring: the fabric's first section is the ring's circle
  { const st = KIT.sockState([10, 20, 30], 0.7); KIT.sockStep(st, 3, 4, 0); KIT.fabricWrite(st, 0, pos, nor, 0);
    const R = st.ring; let worst = 0; for (let j = 0; j < S.sides; j++) { const r = Math.hypot(pos[j * 3] - R[0], pos[j * 3 + 1] - R[1], pos[j * 3 + 2] - R[2]); worst = Math.max(worst, Math.abs(r - S.mouthR)); }
    const h = st.head, dr = Math.hypot(R[0] - h[0], R[2] - h[2]);
    ok(worst < 1e-3 && Math.abs(dr - S.yoke) < 1e-9 && Math.abs(h[1] - R[1] - S.headDrop) < 1e-9, 'SOCK the throat is the ring (radius ' + S.mouthR + ' m), held ' + S.yoke + ' m out on the yoke', worst.toExponential(1)); }
  // determinism, and a paused clock writes nothing
  { const a1 = KIT.sockState([5, 6, 7], 0.3), a2 = KIT.sockState([5, 6, 7], 0.3);
    for (let t = 0; t < 3; t += 0.05) { KIT.sockStep(a1, 6, 2, t); KIT.sockStep(a2, 6, 2, t); }
    const p1 = new Float32Array(nv * 3), p2 = new Float32Array(nv * 3); KIT.fabricWrite(a1, 3, p1, null, 0); KIT.fabricWrite(a2, 3, p2, null, 0);
    const y0 = a1.yaw, g0 = a1.gust; KIT.sockStep(a1, 6, 2, a1.t); KIT.sockStep(a1, 6, 2, a1.t);
    ok(Buffer.compare(Buffer.from(p1.buffer), Buffer.from(p2.buffer)) === 0 && a1.yaw === y0 && a1.gust === g0, 'SOCK deterministic; a paused clock (the same t) moves nothing'); }
  // the sheet: drawn, five bands, deterministic (the canvas is the page's: a recording 2D context stands in)
  { const calls = []; const ctx = new Proxy({}, { get: (t, k) => k in t ? t[k] : (k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : (...a) => calls.push([k, a.map(x => typeof x === 'number' ? +x.toFixed(3) : x)])), set: (t, k, v) => { t[k] = v; calls.push(['=' + k, v]); return true; } });
    const doc = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
    const c1 = KIT.sockSheet(doc), n1 = calls.length, j1 = JSON.stringify(calls); calls.length = 0; KIT.sockSheet(doc);
    const fills = j1.match(/"=fillStyle","rgb\(/g) || [];
    ok(!!c1 && c1.width === 512 && c1.height === 256 && fills.length === 5 && JSON.stringify(calls) === j1, 'SOCK the sheet: 512 x 256, five bands, weathered (' + n1 + ' strokes), the same every boot'); }
  // the mast: a pad, a tube, the hinge, the head - its triangles face out
  { const A = KIT.mastArrays(); let bad = 0, tri = A.idx.length / 3;
    for (let i = 0; i < A.idx.length; i += 3) { const [a, b, c] = [A.idx[i], A.idx[i + 1], A.idx[i + 2]].map(k => [A.pos[k * 3], A.pos[k * 3 + 1], A.pos[k * 3 + 2]]);
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0];
      const k = A.idx[i]; if (Math.hypot(nx, ny, nz) > 1e-9 && nx * A.nor[k * 3] + ny * A.nor[k * 3 + 1] + nz * A.nor[k * 3 + 2] < 0) bad++; }
    let top = 0; for (let i = 1; i < A.pos.length; i += 3) top = Math.max(top, A.pos[i]);
    ok(!bad && tri < 600 && Math.abs(top - S.mastH - 0.12) < 0.02, 'SOCK the mast: ' + tri + ' triangles facing out, ' + top.toFixed(2) + ' m to the lamp', bad + ' inward'); }
  // the slot: fabric + ring + yoke, its triangles' budget
  ok((L.idx.length / 3) < 900 && L.nvF === (S.rings + 1) * (S.sides + 1), 'SOCK the fabric\'s slot: ' + (L.idx.length / 3) + ' triangles (the fabric, the ring, the yoke)');
}
// ---- BUDGET (the socks) - render_world's pools by source: four for the island, written only when they changed -------------
{
  const RW = rd(path.join(ROOT, 'src', 'viewer', 'render_world.js'));
  ok(/mastNear: P\(mastGeo, mastMat, 'kit:sock masts \(near\)', true\), mastFar: P\(mastGeo, mastMat, 'kit:sock masts', false\)/.test(RW) && /fabNear: P\(fabGeo, fabMat, 'kit:sock fabrics \(near\)', true, fw\), fabFar: P\(fabGeo, fabMat, 'kit:sock fabrics', false, fw\)/.test(RW),
    'BUDGET the island\'s socks are four pools (masts and fabrics, near the sun\'s map with their shadow, and the rest)');
  ok(/if \(!moved && st\.tw != null\) return;/.test(RW) && /\(st\.V > 0 && st\.tw !== KSOCK\.t\)/.test(RW), 'BUDGET a sock is written only when its heading, its wind or (with a wind) the clock moved');
  // the pool on the real three: twenty more socks, the same mesh
  const L = KIT.fabricLayout(), mat = new THREE.MeshLambertMaterial(), fw = (sl, pos, nor, o) => KIT.fabricWrite(sl.data, 0, pos, nor, o);
  const pool = KIT.pool(THREE, KIT.fabricGeometry(THREE), mat, { writer: fw, sphereShown: true, slack: 6 });
  for (let i = 0; i < 24; i++) { const st = KIT.sockState([i * 900, 30, -i * 400], 0); KIT.sockStep(st, 5, 1, 0); pool.add('s' + i, st.ring, null, 1, i % 3 === 0, st); }
  pool.flush(); const m0 = pool.mesh;
  for (let i = 24; i < 44; i++) { const st = KIT.sockState([i * 900, 30, -i * 400], 0); pool.add('s' + i, st.ring, null, 1, true, st); }
  pool.flush();
  const P0 = pool.mesh.geometry.attributes.position;
  ok(pool.mesh === m0 && P0.count === 44 * (L.nvF + L.nvS) && pool.stats().shown === 16, 'BUDGET 24 then 44 socks: the same one mesh (' + P0.count + ' vertices, ' + pool.stats().shown + ' shown)');
  const sp = pool.mesh.geometry.boundingSphere; let inside = true;
  for (const s of pool.slots()) if (!s.hidden && Math.hypot(s.p[0] - sp.center.x, s.p[1] - sp.center.y, s.p[2] - sp.center.z) > sp.radius) inside = false;
  ok(inside, 'BUDGET a near pool\'s sphere bounds its SHOWN socks (it is culled as they are)', 'r ' + sp.radius.toFixed(0) + ' m');
}

console.log('  ' + nOk + ' ok, ' + fails + ' failed');
console.log('GATE RWYKIT: ' + (fails ? 'FAIL (' + fails + ' of ' + (nOk + fails) + ')' : 'PASS'));   // (the runner reads the PASS line bare)
process.exit(fails ? 1 : 0);
