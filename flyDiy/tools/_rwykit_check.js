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
  let worstDir = 0, worstInst = 0, n = 0;
  for (const V of [8, 10, 14]) for (let k = 0; k < 12; k++) {
    const th = k / 12 * 2 * Math.PI, wx = V * Math.cos(th), wz = V * Math.sin(th), st = KIT.sockState([100, 50, -200], th + 1.2);
    for (let t = 0; t <= 12; t += 1 / 20) KIT.sockStep(st, wx, wz, t);
    // RESTATED 3 Dec (LOOK-1, THE USER 2 Dec: "the windsock has no flapping movement with the wind, feels very artificial"): the
    // fabric now FLAPS (the ripple, the tail's snap, the hunt), so its tail is off the wind at any one instant by design; the
    // row holds what it always meant - the STREAM, the tail's mean bearing over 4 s, within 2 deg of downwind - and bounds the
    // flap itself (no instant past 10 deg)
    let sx = 0, sz = 0, inst = 0;
    for (let t = 12; t <= 16; t += 1 / 20) { KIT.sockStep(st, wx, wz, t); KIT.fabricWrite(st, t, pos, nor, 0);
      const a = throatOf(), b = tailOf(), l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; sx += (b[0] - a[0]) / l; sz += (b[2] - a[2]) / l;
      let ei = Math.abs(Math.atan2(b[2] - a[2], b[0] - a[0]) - th) % (2 * Math.PI); if (ei > Math.PI) ei = 2 * Math.PI - ei; inst = Math.max(inst, ei / D); }
    let e = Math.abs(Math.atan2(sz, sx) - th) % (2 * Math.PI); if (e > Math.PI) e = 2 * Math.PI - e;
    worstDir = Math.max(worstDir, e / D); worstInst = Math.max(worstInst, inst); n++;
  }
  ok(worstDir < 2 && worstInst < 10, 'SOCK in a steady 8-14 m/s the fabric streams downwind (' + n + ' winds; the tail\'s mean bearing from the throat over 4 s), and flaps no instant past 10 deg',
     'worst ' + worstDir.toFixed(2) + ' deg, the flap ' + worstInst.toFixed(1) + ' deg');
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

// ---- AIDS --------------------------------------------------------------------------------------------------------------------
{
  const RW = rd(path.join(ROOT, 'src', 'viewer', 'render_world.js'));
  // the shader's lobe, transcribed (held to its text below): the eye's elevation over the lens -> white above the setting
  const band = +(/const RWY_AID_BAND = ([0-9.]+);/.exec(RW) || [])[1];
  ok(band > 0 && band < 0.002 && /float rwEl = atan\(rwE\.y, max\(length\(rwE\.xz\), 1e-3\)\);/.test(RW) && /float rwK = smoothstep\(rwyAid\.x - \$\{RWY_AID_BAND\.toFixed\(5\)\}, rwyAid\.x \+ \$\{RWY_AID_BAND\.toFixed\(5\)\}, rwEl\);/.test(RW)
    && /vColor\.rgb = mix\(vec3\(dot\(vColor\.rgb, vec3\(0\.2126, 0\.7152, 0\.0722\)\) \* \$\{\(0\.15 \/ 0\.2126\)\.toFixed\(5\)\}, 0\.0, 0\.0\), vColor\.rgb, rwK\);/.test(RW),
    'AIDS the lens\'s colour is the EYE\'s angle in the glow\'s vertex shader (white above its setting, red below, ' + (band / D * 60).toFixed(1) + '\' between)');
  // THE TYPES (the GPU slot, 1 Dec: the glow's program did not compile - "'dot' : no matching overloaded function" - and every
  // runway light went dark at night; no node gate compiles GLSL): the vendor's three declares vColor a vec4, so the glow's
  // vertex chunk reads and writes it only through .rgb (a vec3 swizzle on either type)
  { const V = rd(path.join(ROOT, 'vendor', 'three.min.js')), a = RW.indexOf('const RWY_GLOW_VS = `'), b = RW.indexOf('`;', a), vs = a > 0 ? RW.slice(a, b) : '';
    const bare = (vs.match(/vColor(?!\.rgb)/g) || []).length;
    ok(/varying vec4 vColor;/.test(V) && !/varying vec3 vColor;/.test(V) && vs.length > 0 && bare === 0 && /vColor\.rgb/.test(vs),
      'AIDS the glow\'s GLSL fits the vendor\'s types: vColor is a vec4 in three r186, touched only as vColor.rgb (the program compiles)', bare + ' bare uses'); }
  // 3 DEG EVERY END (A0 1 Dec, the user's expectation; WS-153 aligns the pilot): the record's kit.papiGs, else 3 - never the
  // runway model's raised slope (those ends are listed for the user)
  { const f = RW.slice(RW.indexOf('  function aidGsOf(a, e) {'), RW.indexOf('\n  }\n', RW.indexOf('  function aidGsOf(a, e) {')));
    ok(/const RWY_AID_GS = 3;/.test(RW) && /return said > 0 \? said : RWY_AID_GS;/.test(f) && !/siteRunwayModel/.test(f), 'AIDS every end\'s aids at 3 deg unless its record sets kit.papiGs (the runway model never raises them)'); }
  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const whiteK = (u, eye) => smooth(u.set - band, u.set + band, Math.atan2(eye[1] - u.y, Math.hypot(eye[0] - u.x, eye[2] - u.z)));
  // the shroud (the threshold's, one way): full within 10 deg of the axis, gone by 35; full to 7 deg up, gone by 14
  const shroud = (u, eye) => { const ex = eye[0] - u.x, ez = eye[2] - u.z, ey = eye[1] - u.y, L = Math.hypot(ex, ez) || 1, c = (ex * u.ax[0] + ez * u.ax[1]) / L;
    return smooth(Math.cos(35 * D), Math.cos(10 * D), c) * (1 - smooth(Math.sin(7 * D), Math.sin(14 * D), ey / Math.hypot(ex, ey, ez))); };
  ok(/const RWY_CONE = \[10, 35, 7, 14\];/.test(RW), 'AIDS the shroud is the threshold lights\' (10 / 35 deg about the approach, 7 / 14 deg up)');
  // a strip at an odd heading, 3 deg
  const a = { id: 'T', x: 1234, z: -567, hdg: 0.7, len: 1200, wid: 30, elev: 0 };
  const P = approachAidPlaces(a, 0, true, 3), A2 = approachAidPlaces(a, 1, 'apapi', 3), V = approachAidPlaces(a, 0, 'vasi', 3);
  const ux = Math.cos(a.hdg), uz = Math.sin(a.hdg), tx = a.x - ux * a.len / 2, tz = a.z - uz * a.len / 2;
  const sAlong = u => (u.x - tx) * ux + (u.z - tz) * uz, wLeft = u => (u.x - a.x) * uz - (u.z - a.z) * ux;
  ok(P.length === 4 && P.every(u => Math.abs(sAlong(u) - 15 / Math.tan(3 * D)) < 1e-6) && Math.abs(wLeft(P[0]) - (a.wid / 2 + 15)) < 1e-6 && Math.abs(wLeft(P[3]) - wLeft(P[0]) - 27) < 1e-6,
    'AIDS a PAPI: four units on the left, the nearest 15 m from the edge, 9 m apart, ' + (15 / Math.tan(3 * D)).toFixed(0) + ' m in (15 m over the threshold on the slope)');
  ok(P.map(u => +(u.set / D).toFixed(2)).join() === '3.5,3.17,2.83,2.5', 'AIDS its settings 3.5 / 3.17 / 2.83 / 2.5 deg, the highest nearest the runway', P.map(u => (u.set / D).toFixed(2)).join(' '));
  for (const u of P.concat(A2, V)) u.y = 0.62;
  const eyeAt = (U, d, deg, off) => { const u = U[0], ex = -u.ax[0], ez = -u.ax[1]; return [u.x - ex * d + ez * (off || 0), 0.62 + d * Math.tan(deg * D), u.z - ez * d - ex * (off || 0)]; };   // d metres out along the approach from the units
  const reading = (U, eye) => U.map(u => whiteK(u, eye) > 0.5 ? 'W' : 'R').join('');
  let bad = [];
  for (const d of [500, 1000, 3000, 5000]) for (const off of [-100, 0, 100]) {
    const want = [[1, 'RRRR'], [2.4, 'RRRR'], [2.7, 'RRRW'], [3.0, 'RRWW'], [3.3, 'RWWW'], [3.6, 'WWWW'], [5, 'WWWW']];
    for (const [deg, w] of want) { const r = reading(P, eyeAt(P, d, deg, off)); if (r !== w) bad.push(d + ' m ' + deg + ' deg ' + off + ': ' + r + ' (' + w + ')'); }
  }
  ok(!bad.length, 'AIDS the PAPI by the eye: all red under 2.5 deg, all white over 3.5, two and two on the slope, 3/1 and 1/3 between - at 0.5 / 1 / 3 / 5 km, 100 m either side', bad.slice(0, 3).join('; '));
  bad = [];
  for (const d of [800, 3000]) for (const [deg, w] of [[2.5, 'RR'], [3.0, 'RW'], [3.5, 'WW']]) { const r = reading(A2, eyeAt(A2, d, deg)); if (r !== w) bad.push(d + ' ' + deg + ': ' + r); }
  ok(!bad.length && A2.length === 2, 'AIDS an APAPI: one red and one white on the slope (red nearest the runway), both red low, both white high', bad.join('; '));
  bad = [];
  for (const [deg, w] of [[2.4, 'RRRR'], [3.0, 'WWRR'], [4.2, 'WWWW']]) { const r = reading(V, eyeAt(V, 1500, deg)); if (r !== w) bad.push(deg + ': ' + r); }
  ok(!bad.length && V.length === 4, 'AIDS a VASI: the near bar white and the far bar red on the slope (red over white), both white high, both red low', bad.join('; '));
  const u0 = P[0], sides = [eyeAt(P, 1000, 3), [u0.x + u0.ax[1] * 1000, 52, u0.z - u0.ax[0] * 1000], [u0.x - u0.ax[0] * 1000, 52, u0.z - u0.ax[1] * 1000], [u0.x + u0.ax[0] * 300, 300, u0.z + u0.ax[1] * 300]].map(e => shroud(u0, e));
  ok(sides[0] === 1 && sides[1] === 0 && sides[2] === 0 && sides[3] === 0, 'AIDS seen on the approach, dark from abeam, from behind and from overhead', sides.map(v => v.toFixed(2)).join(' '));
  // the size at 5 km: the glow's floor (rwMin = max(1.5, px / 360)) - a lens is never under 1.5 px
  ok(/float rwMin = max\(1\.5, uRwyPx \/ 360\.0\);/.test(RW), 'AIDS a lens is never under 1.5 px - it reads at 5 km and beyond');
  // (kit-5, the GPU slot: a fixed day level of 0.3 sat under the daylight sky - no PAPI by day) the day level is EXPOSURE-
  // relative: the lens's core at dayScreen on screen at 1 km, whatever the day's exposure; the night's law above it at night
  ok(/KSTAT\.U\.lvl\.value = lit \? Math\.max\(on \* 1\.2 \* k, RWY_AID\.dayScreen \/ \(Math\.sqrt\(RWY_AID\.cd\) \/ 3 \* Math\.max\(ex, 1e-6\)\)\) : 0;/.test(RW) && +(/dayScreen: ([0-9.]+), lensY/.exec(RW) || [])[1] >= 1, 'AIDS lit day and night (a day level of their own), muted with the runway lights');
  ok(/function rwyGlowCompile\(sh\)/.test(RW) && (RW.match(/onBeforeCompile = rwyGlowCompile/g) || []).length === 2 && !/m\.onBeforeCompile = sh => \{\n\s+sh\.uniforms\.uRwyL = RWY\.U\.lvl/.test(RW), 'AIDS the aids\' layer is a second material on the runway lights\' ONE glow program (one compile function, one cache key)');
  // every Jolene field with a PAPI / VASI stands them (the record's), not only the departure's
  const IN = require(path.join(T, 'island_node.js'));
  const world = C.makeWorld(0, { island: C.ISLAND_GEN.makeIsland(IN.islandBoot('jolene')), premises: rd(path.join(T, 'fixtures', 'island_jolene.json')) });
  let fields = 0, units = 0, miss = [];
  for (const f of world.aerodromes) { if (f.kind === 'water' || !Array.isArray(f.papi)) continue; const K = typeof runwayKitOf === 'function' ? runwayKitOf(f) : { papi: f.papi };
    for (const e of [0, 1]) { if (!K.papi[e]) continue; const U = approachAidPlaces(f, e, K.papi[e], 3); if (!U.length) miss.push(f.id + ':' + e); units += U.length; }
    if (K.papi.some(v => v)) fields++; }
  ok(fields >= 5 && !miss.length, 'AIDS Jolene: ' + fields + ' fields stand ' + units + ' aid units (HOME\'s VASI, w2 / w3 / w4 / w5\'s PAPI)', miss.join(' '));
  // WS-144 (the user 1 Dec: "the papi/vasi lights do not disappear when unselected") - the kit's version of GATE PAPIOFF's
  // rows: an end switched to none stands no unit (no housing, no lens - nothing in any pool, day or night); a strip whose
  // aids changed is stood again and the island's kit merged again at the repaint's end (the next frame); back when switched on
  ok(approachAidPlaces(a, 0, false, 3).length === 0 && approachAidPlaces(a, 0, 'none', 3).length === 0 && approachAidPlaces(a, 0, true, 3).length === 4,
    'AIDS (WS-144) an end switched to none stands nothing - no housing, no lens; switched on, four units again');
  ok((RW.match(/kitStaticBuild\(\); kitAidsBuild\(\);[^\n]*\/\/ \(WS-144/g) || []).length === 2 && /function standKit\(a\)[\s\S]*?kitStaticSet\(a\.id, P\); kitAidsSet\(a\.id, lobes\);/.test(RW) && /if \(o\.kitStrip\) \{ kitStaticSet\(o\.kitStrip, null\); kitAidsSet\(o\.kitStrip, null\);/.test(RW),
    'AIDS (WS-144) a strip taken down takes its housings and lenses out of the pools; the repaint (incremental or full) merges the island\'s kit again at its end - the next frame, by day (the static kit) and by night (the lenses)');
  ok(/stood\.push\(standKit\(a\)\);/.test(RW) && !/papiUpdate/.test(rd(path.join(ROOT, 'src', 'viewer', 'pattern_vis.js'))), 'AIDS every strip stands its kit; the pattern overlay carries no PAPI any more');
}

// ---- CLASS -------------------------------------------------------------------------------------------------------------------
{
  const RW = rd(path.join(ROOT, 'src', 'viewer', 'render_world.js'));
  const IN = require(path.join(T, 'island_node.js'));
  const world = C.makeWorld(0, { island: C.ISLAND_GEN.makeIsland(IN.islandBoot('jolene')), premises: rd(path.join(T, 'fixtures', 'island_jolene.json')) });
  const land = world.aerodromes.filter(f => f.len && f.wid && f.kind !== 'meadow' && f.kind !== 'water');
  // A0 30 Nov: no night job moves - every strip stood before the kit (its record never says) stays lit, its lights where they were
  const says = f => !!(f.kit && f.kit.lights !== undefined), quiet = land.filter(f => !says(f)), unlit = quiet.filter(f => !runwayKitOf(f).lights);
  ok(!unlit.length && quiet.length >= 13, 'CLASS every Jolene strip whose record never says (' + quiet.length + ' of ' + land.length + ') keeps its lights - no night job moves', unlit.map(f => f.id).join(' '));
  // (AFB39, 10 Dec: the user's AFB (39) save is the first to SAY - lights off on 02/20, East Point, Plateau Wild Strip and Pacific's gravel,
  //  auto on the Glider Field's grass, which is unlit. Those five by name, and no other; GATE CONTRACTS holds that no night job goes there)
  const dark = land.filter(f => says(f) && !runwayKitOf(f).lights).map(f => f.id).sort().join(' ');
  // (AFB41, map rev 40, 14 Dec: + w24 Deer's Bar - the user's AFB (41) save says 'auto' on its grass, which is unlit; CONTRACTS lists it lit: false)
  ok(dark === 'nv_strip w15 w2 w21 w23 w24', 'CLASS the strips the user switched to unlit are unlit, those six alone', dark);
  const F = id => world.aerodromes.find(f => f.id === id);
  // (AFB39: w2 is read by its class, its kit set aside - the user's record switches its lights off; as it ships, the row after)
  const KH = runwayKitOf(F('HOME')), K2 = runwayKitOf(Object.assign({}, F('w2'), { kit: undefined })), K2s = runwayKitOf(F('w2')), K20 = runwayKitOf(F('w20')), K3 = runwayKitOf(F('w3'));
  ok(KH.cls === 'paved' && KH.signs && KH.approach && KH.beacon && KH.sock === 2 && K2.cls === 'paved' && K2.approach && !K2.beacon && K2.sock === 2 && K3.cls === 'gravel' && K3.sock === 1 && !K3.signs && !K3.approach,
    'CLASS the AFB (HOME 2325 m concrete): signs, approach bars, the beacon, two socks; w2 (1758 m): bars, two socks, no beacon; w3 (gravel): one sock, none of them');
  ok(!K2s.lights && K2s.edge === 'tyres' && !K2s.approach && !K2s.signs && K2s.sock === 2 && K20.cls === 'paved' && K20.lights && K20.approach && K20.signs && K20.beacon && K20.sock === 2,
    'CLASS as the user set them (AFB (39)): w2 unlit, tyres at its edge, no bars, its two socks; Pacific Airfield (w20) lit, with bars, signs, the beacon and two socks', JSON.stringify([K2s, K20]));
  // 'auto' takes its class
  const mk = (o) => Object.assign({ id: 'X', x: 0, z: 0, hdg: 0.3, wid: 18, elev: 0, kit: { lights: 'auto' }, papi: ['auto', 'auto'] }, o);
  const cases = [
    [mk({ len: 1500, look: 'asphalt', surface: 5 }), { cls: 'paved', lights: true, edge: 'lights', papi: 'true,true', approach: true }],
    [mk({ len: 700, look: 'gravel', surface: 6 }), { cls: 'gravel', lights: true, edge: 'lights', papi: 'apapi,apapi', approach: false }],
    [mk({ len: 450, look: 'gravel', surface: 6 }), { cls: 'gravel', lights: false, edge: 'cones', papi: 'false,false' }],
    [mk({ len: 250, look: 'dirt', surface: 6 }), { cls: 'bush', lights: false, edge: 'tyres', papi: 'false,false' }],
    [mk({ len: 600, look: 'mud', surface: 11 }), { cls: 'bush', lights: false, edge: 'tyres' }],
    [mk({ len: 400, look: 'powder', surface: 9 }), { cls: 'snow', lights: false, edge: 'poles' }],
    [mk({ len: 600, look: 'grass', surface: 0 }), { cls: 'gravel', lights: false, edge: 'cones' }],
    [mk({ len: 1500, kind: 'water', surface: 4 }), { cls: 'water', lights: false, edge: 'none', sock: 0 }],
  ];
  const bad = [];
  for (const [a, want] of cases) { const K = runwayKitOf(a); for (const k of Object.keys(want)) { const v = k === 'papi' ? K.papi.join() : K[k]; if (String(v) !== String(want[k])) bad.push(a.look + ' ' + a.len + ' ' + k + ' ' + v + ' (' + want[k] + ')'); } }
  ok(!bad.length, 'CLASS a new strip (auto) takes its class: paved lights + PAPI + bars; gravel >= 500 m an APAPI and lit by it, shorter cones; bush tyres; mud tyres; snow poles; grass cones; water nothing', bad.join('; '));
  // the record's words win
  const Kr = runwayKitOf(mk({ len: 1500, look: 'asphalt', surface: 5, kit: { lights: 'off', edge: 'boards', sock: 'off', approach: 'on', beacon: 'on', signs: 'off', papiGs: [3.5, null] }, papi: ['vasi', false] }));
  ok(!Kr.lights && Kr.edge === 'boards' && Kr.sock === 0 && Kr.approach && Kr.beacon && !Kr.signs && Kr.papi.join() === 'vasi,false' && Kr.papiGs[0] === 3.5, 'CLASS the record\'s switches win over the class');
  ok(runwayKitOf(Object.assign(mk({ len: 1500, look: 'asphalt', surface: 5 }), { sock: false })).sock === 0, 'CLASS a stage\'s sock: false still takes the sock away');
  { const base = mk({ len: 1500, look: 'asphalt', surface: 5, papi: [true, 'vasi'] });
    const k1 = runwayKitOf(Object.assign({}, base, { approach: 1 })).papi, k0 = runwayKitOf(Object.assign({}, base, { landHdg: base.hdg })).papi, kb = runwayKitOf(base).papi;
    ok(k1.join() === 'false,vasi' && k0.join() === 'true,false' && kb.join() === 'true,vasi', 'CLASS a CLOSED approach stands no aid: a one-way strip (the record\'s approach / the aerodrome\'s landHdg) keeps the aid of its landed end alone', [k1, k0, kb].map(x => x.join('/')).join(' | ')); }
  // the edge markers stand on the lights' places at their pitch - none on another strip's pavement (the lights' own test)
  const f3 = F('w3'), L = runwayLightPoints(f3, world.aerodromes, null, { every: 50 }), L0 = runwayLightPoints(f3, world.aerodromes, null);
  ok(L.edge.length > L0.edge.length && runwayLightPoints(f3, world.aerodromes, null).edge.length === L0.edge.length, 'CLASS the markers\' places: the lights\' own, at their class\'s pitch (the lights\' default untouched)', L.edge.length + ' vs ' + L0.edge.length);
  // every piece's triangles face out (the outward normal and the winding agree) and its budget
  const pieceTris = {}, inward = [];
  for (const [name, args] of [['cone'], ['tyre'], ['pole'], ['board'], ['bar', [0.6]], ['beacon'], ['aid', [1.2]], ['aid', [1.6]], ['sign', ['13-31']]].map(q => [q[0], q[1] || []])) {
    const Pa = { pos: [], nor: [], col: [], uv: [], idx: [] }; KIT.PIECE[name](Pa, [0, 0, 0, 0.4], ...args);
    let n = 0, b = 0; for (let i = 0; i < Pa.idx.length; i += 3) { const v = [Pa.idx[i], Pa.idx[i + 1], Pa.idx[i + 2]].map(k => [Pa.pos[k * 3], Pa.pos[k * 3 + 1], Pa.pos[k * 3 + 2]]);
      const u = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], w = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
      const nx = u[1] * w[2] - u[2] * w[1], ny = u[2] * w[0] - u[0] * w[2], nz = u[0] * w[1] - u[1] * w[0]; if (Math.hypot(nx, ny, nz) < 1e-12) continue;
      const k = Pa.idx[i], d = nx * Pa.nor[k * 3] + ny * Pa.nor[k * 3 + 1] + nz * Pa.nor[k * 3 + 2]; n++; if (d < 0) b++; }
    pieceTris[name + (args.length ? args[0] : '')] = n; if (b) inward.push(name + ' ' + b + '/' + n);
    if (Pa.col.length !== Pa.pos.length || Pa.uv.length * 3 !== Pa.pos.length * 2) inward.push(name + ' attributes');
  }
  ok(!inward.length, 'CLASS every piece\'s triangles face out, its colour and surface on every vertex', inward.join(', '));
  const over = Object.entries(pieceTris).filter(([k, n]) => n > (k === 'beacon' ? 400 : k.startsWith('bar') ? 500 : k.startsWith('sign') ? 600 : 260));
  ok(!over.length, 'CLASS every piece within its triangle row', Object.entries(pieceTris).map(([k, n]) => k + ' ' + n).join(', '));
  // the hold sign READS from the hold (the user's contact sheet, 1 Dec: "13-31" came out "I E-EI", mirrored): seen from its
  // face (+z of its turn, the side toward the hold), the text runs left to right - the digit of "1-" stands to the EYE's
  // left of its dash. The white strokes are boxes of 24 vertices: the tall ones the 1, the flat one the dash; the eye's
  // right along the board is the piece's local +x turned by its yaw, (cos yaw, -sin yaw), the face's normal (sin yaw, cos yaw)
  { const bad = [];
    for (const yaw of [0, 0.4, 0.4 + Math.PI, -2.1]) {
      const Pa = { pos: [], nor: [], col: [], uv: [], idx: [] }; KIT.PIECE.sign(Pa, [0, 0, 0, yaw], '1-');
      const rx = Math.cos(yaw), rz = -Math.sin(yaw), fx = Math.sin(yaw), fz = Math.cos(yaw), W = KIT.KIT_COL.white;
      let one = [], dash = [], front = 0;
      for (let b = 0; b < Pa.pos.length / 3; b += 24) {
        if (Pa.col[b * 3] !== W[0] || Pa.col[b * 3 + 1] !== W[1]) continue;
        let cx = 0, cz = 0, y0 = Infinity, y1 = -Infinity;
        for (let k = 0; k < 24; k++) { const i = (b + k) * 3; cx += Pa.pos[i] / 24; cz += Pa.pos[i + 2] / 24; y0 = Math.min(y0, Pa.pos[i + 1]); y1 = Math.max(y1, Pa.pos[i + 1]); }
        const r = cx * rx + cz * rz; front += cx * fx + cz * fz > 0 ? 1 : 0;
        (y1 - y0 > 0.1 ? one : dash).push(r);
      }
      const m = a => a.reduce((s, v) => s + v, 0) / (a.length || 1);
      if (!(one.length === 2 && dash.length === 1 && m(one) < m(dash) && front === 3)) bad.push(yaw.toFixed(2) + ': 1 at ' + m(one).toFixed(3) + ', - at ' + m(dash).toFixed(3) + ', ' + front + ' on the face');
    }
    ok(!bad.length, 'CLASS the hold sign reads left to right from its face (the side toward the hold), at any turn - not mirrored', bad.join('; ')); }
  // the static kit is two meshes for the island on the fixtures' own program; the aids one layer; the bars' lamps the lights'
  ok(/KSTAT\.meshN = kitMergeMesh\(ids\.filter\(id => KSTAT\.near\.has\(id\)\), true\);/.test(RW) && /KSTAT\.meshF = kitMergeMesh\(ids\.filter\(id => !KSTAT\.near\.has\(id\)\), false\);/.test(RW) && /new THREE\.InstancedMesh\(g, rwyFixtureMat\(\), 1\)/.test(RW),
    'BUDGET the static kit: two meshes for the island (near the sun\'s map, cast; the rest), on the runway fixtures\' own material and program');
  ok(/KSTAT\.nightPts = mk\(all, 'kit:approach bars'\);/.test(RW) && /p = new THREE\.Points\(g, rwyGlowMat\(\)\);/.test(RW) && /if \(rwyAx\.z > 1\.5\) rwC = 1\.0;/.test(RW), 'BUDGET the approach bars\' lamps one layer for the island on the runway lights\' material (with them by night); the beacon all round, turning');
  ok(/if \(runwayKitOf\(a\)\.lights\) standRunwayLights\(a, keep\);/.test(RW), 'CLASS an unlit strip stands no edge lights (its class\'s markers)');
}

// ---- WS-144 (was GATE PAPIOFF, folded here with the PAPI's move out of the overlay) -------------------------------------
// The user (1 Dec): "the papi/vasi lights do not disappear when unselected". The kit's rows are in AIDS above (an end set to
// none stands nothing; the repaint merges the kit again at its end). Here the overlay's half: it carries no PAPI to leave
// behind, and the editor still hands it the aerodrome (the taxi pattern reads the record).
{
  const PV = rd(path.join(ROOT, 'src', 'viewer', 'pattern_vis.js')), RP = rd(path.join(ROOT, 'src', 'viewer', 'render_premises.js'));
  const { buildPatternVis } = require(path.join(ROOT, 'src', 'viewer', 'pattern_vis.js'));
  const world = C.makeWorld(), home = world.aerodromes.find(a => a.id === 'HOME') || world.aerodromes[0];
  const pat = C.sitePattern(home, C.siteOf(home.id)), gy = (x, z) => world.terrainH(x, z);
  let drawn = 0;
  for (const papi of [[true, true], ['vasi', 'vasi'], [false, false]]) { const pv = buildPatternVis(THREE, pat, gy, { patternPath: C.patternPath, aero: Object.assign({}, home, { papi }) }); pv.layers.papi.traverse(o => { if (o.isMesh) drawn++; }); pv.dispose(); }
  ok(!drawn && !/papiUpdate/.test(PV), 'WS-144 the taxi-pattern overlay stands no PAPI / VASI whatever the record says - nothing of it to linger');
  const calls = RP.match(/PATTERN_VIS\.buildPatternVis\([^;]*?\{[^}]*\}\)/g) || [];
  ok(calls.length >= 4 && calls.every(c => /aero: /.test(c)), 'WS-144 the editor\'s overlay is handed the aerodrome at every build (' + calls.length + ' calls)');
}

// ---- EDITOR --------------------------------------------------------------------------------------------------------------------
{
  const UI = rd(path.join(ROOT, 'src', 'viewer', 'premises_ui.js')), PR = rd(path.join(ROOT, 'src', 'core', '27_premises.js')), CT = rd(path.join(ROOT, 'src', 'core', '73_contracts.js'));
  const rowsOf = ['edge lights', 'edge markers', 'windsock', 'approach bars', 'hold signs', 'beacon'].filter(l => UI.includes("rows.pills(insp, '" + l + "'"));
  ok(rowsOf.length === 6 && /rows\.check\(insp, 'slope at end ' \+ k \+ ' set by hand'/.test(UI) && /rows\.slider\(insp, 'slope at end ' \+ k \+ ' \(deg\)', 2, 12, 0\.1/.test(UI) && /\['apapi', 'APAPI'/.test(UI) && /\['auto', 'auto', 'the strip\\'s class decides'\]\]/.test(UI) && /if \(!WATER\) kitRows\(insp, e, id, ed\);/.test(UI),
    'EDITOR every switch of the kit is a row of the runway inspector (' + rowsOf.join(', ') + ', the two slopes, the aids with APAPI and auto)');
  ok(/e\.kit = \{ lights: 'auto' \}; e\.papi = \['auto', 'auto'\];/.test(UI), 'EDITOR a new strip says auto (its class\'s kit); the strips stood before keep theirs');
  ok(/\.\.\.\(r\.kit \? \{ kit: JSON\.parse\(JSON\.stringify\(r\.kit\)\) \} : \{\}\)/.test(PR), 'EDITOR the record\'s kit rides into the aerodrome');
  // the validator: the words taken, a bad one named
  const base = JSON.parse(rd(path.join(T, 'fixtures', 'island_jolene.json')));
  const recOf = o => { const r = JSON.parse(JSON.stringify(base)); const rec = r.record || r; const L = rec.layers || (rec.premises && rec.premises.layers); const rw = L.runways.find(q => q.id === 'w3'); Object.assign(rw, o); return r; };
  const errs = o => { try { const r = recOf(o); return PREMISES_GEN.issues(r.record || r) || []; } catch (e) { return ['threw: ' + e.message]; } };
  const good = errs({ papi: ['apapi', 'auto'], kit: { lights: 'auto', edge: 'cones', sock: 2, approach: 'off', beacon: 'on', signs: 'auto', papiGs: [3.2, null] } }).filter(m => /w3/.test(m));
  const badK = errs({ kit: { lights: 'maybe' } }).filter(m => /w3/.test(m)), badN = errs({ kit: { cones: true } }).filter(m => /w3/.test(m)), badG = errs({ kit: { papiGs: [13, null] } }).filter(m => /w3/.test(m)), badG2 = errs({ kit: { papiGs: [1.5, null] } }).filter(m => /w3/.test(m)), badP = errs({ papi: ['pappi', true] }).filter(m => /w3/.test(m));
  ok(!good.length && badK.length && badN.length && badG.length && badG2.length && badP.length, 'EDITOR the validator takes the kit\'s words and names a bad switch, an unknown one, a wild slope (13 and 1.5 deg: WS-546 opened 2 to 12), a bad aid', [good.join('|'), badK[0], badN[0], badG[0], badG2[0], badP[0]].join(' / '));
  ok(/if \(KO && !KO\.lights\) row\.lit = false;/.test(CT) && /pp\.includes\('apapi'\)/.test(CT), 'EDITOR the night jobs read the kit: a strip switched unlit takes none, an APAPI is a glideslope (a record that never says: as before)');
}

console.log('  ' + nOk + ' ok, ' + fails + ' failed');
console.log('GATE RWYKIT: ' + (fails ? 'FAIL (' + fails + ' of ' + (nOk + fails) + ')' : 'PASS'));   // (the runner reads the PASS line bare)
process.exit(fails ? 1 : 0);
