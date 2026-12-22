// rwy_kit.js - THE RUNWAY KIT (WS-138, the user 30 Nov 2026: "we need a new, proper, professional and optimized, textures and
// weathered wind sock model, as well as the PAPI and VASI, and all accessories of runways"). The plan:
// D:/Dev/flydiy-notes/WS-138-RUNWAY-KIT-PLAN.md.
//
// ONE HOST for what a runway stands beside it - the windsock, the buoys of a sea lane (and, in the later steps, the PAPI's
// housings, the cones, the tyres, the signs) - so that the three hand-copies of the sock (render_world's strips, render_world's
// analytic HOME, hangar.js's door view) read ONE model, and so that the island's twenty-odd strips stop costing a draw a piece.
//
// STEP 1 (no look change): THE MERGED POOL. A pool is ONE mesh holding many copies of one template geometry, each copy a SLOT
// (a key, a place, a turn, a scale) written into the merged arrays on the CPU - the same transform the GPU applied to the
// mesh it replaces (position + quaternion x scale), so the pixels are the old ones within float noise, with the SAME material
// object (the same program: no instancing, no batching, no new define - GATE PROGRAMS, FRAMECOST's `programs`).
//   - a slot whose place did not change writes nothing (the paused frame, the calm day: no upload);
//   - a HIDDEN slot is collapsed to its anchor (zero area: nothing rasterised) without restructuring the arrays;
//   - the arrays are rebuilt only when a slot is added or removed (a strip stood or taken away: the load, an edit);
//   - the changed slots go up as ONE update range (min..max) per attribute per flush.
// A pool casts NO shadow (castShadow false - and so render_world's nearTag never puts it in the craft's map): what casts a
// shadow stays a plain mesh while it can reach the sun's map (render_world kitShadowNear) - see SOCKS below.
//
// THE SOCK (today's, unchanged in step 1): a 6 m pole (0.09 / 0.11 m) and an open 10-sided cone 0.75 -> 0.35 m, 2.6 m long, hung
// 0.5 m under the pole's top and 1.3 m out along the wind; the sag law W13 (render_world aimSock): mouth upwind, the droop
// 0.85 x (1 - V / 8 m/s) (level from 8 m/s = 15.5 kt), a calm sock hanging along (0.30, -0.92, 0.18).
(function () {
  'use strict';
  const SOCK = {
    poleR: [0.09, 0.11], poleH: 6,              // the pole: top and foot radius, height (m)
    mouthR: 0.75, tailR: 0.35, len: 2.6, sides: 10,   // the sock: an open cone
    pivot: 0.5, hang: 1.3,                      // the swivel under the pole's top; the sock's centre out from it along the wind
    off: 9,                                     // a strip's sock: this far outside its edge, abeam its centre
    poleCol: 0xd8d2c4, sockCol: 0xe4622e,
    calmV: 0.3, fullV: 8, sagMax: 0.85,         // the sag law (m/s)
    calmDir: [0.30, -0.92, 0.18],
  };
  // the direction from the swivel to the sock's centre (unit; the mouth faces the wind) - W13's law, verbatim
  function sockDir(wx, wz, out) {
    const o = out || [0, 0, 0], mag = Math.hypot(wx, wz);
    if (mag < SOCK.calmV) { const c = SOCK.calmDir, il = 1 / (Math.sqrt(c[0] * c[0] + c[1] * c[1] + c[2] * c[2]) || 1); o[0] = c[0] * il; o[1] = c[1] * il; o[2] = c[2] * il; return o; }   // (three's normalize, op for op)
    const sag = SOCK.sagMax * Math.max(0, 1 - mag / SOCK.fullV), k = Math.sqrt(1 - sag * sag);
    o[0] = wx / mag * k; o[1] = -sag; o[2] = wz / mag * k;
    return o;
  }
  // a strip's sock: the pole's foot (x, z) off the strip's edge, abeam its centre (render_world standStrip, G2300)
  function sockPlace(a) {
    return [a.x - Math.sin(a.hdg) * (a.wid / 2 + SOCK.off), a.z + Math.cos(a.hdg) * (a.wid / 2 + SOCK.off)];
  }
  const poleGeometry = (THREE, h) => new THREE.CylinderGeometry(SOCK.poleR[0], SOCK.poleR[1], h != null ? h : SOCK.poleH);
  const sockGeometry = THREE => new THREE.CylinderGeometry(SOCK.mouthR, SOCK.tailR, SOCK.len, SOCK.sides, 1, true);

  // ---- THE BUOYS of a sea lane (G396.2): their places, unchanged - orange every 100 m down both edges, a white trio across
  // each end (x 1.6), a green four at the touchdown target (x 1.6) -> [{ x, z, hex, r }]
  const BUOY = { R: 0.9, wSeg: 20, hSeg: 14, every: 100, edge: 0xff6a00, end: 0xf4f2ea, tdz: 0x35c46a, big: 1.6, bobBox: 900, lift: 0.15 };
  function buoyPlaces(a) {
    const out = [], ca = Math.cos(a.hdg), sa = Math.sin(a.hdg);
    const along = (s, w) => [a.x + s * ca - w * sa, a.z + s * sa + w * ca];
    const half = a.len / 2, hw = a.wid / 2;
    const put = (p, hex, r) => out.push({ x: p[0], z: p[1], hex, r: r || 0 });
    for (let s = -half; s <= half + 1e-6; s += BUOY.every) for (const w of [-hw, hw]) put(along(s, w), BUOY.edge);
    for (const s of [-half, half]) for (const w of [-hw * 0.5, 0, hw * 0.5]) put(along(s, w), BUOY.end, BUOY.big);
    if (a.tdz) for (const w of [-hw, -hw * 0.5, hw * 0.5, hw]) { const dx = a.tdz[0] - a.x, dz = a.tdz[1] - a.z; const st = dx * ca + dz * sa; put(along(st, w), BUOY.tdz, BUOY.big); }
    return out;
  }

  // ---- STEP 2: THE NEW SOCK (WS-138) -------------------------------------------------------------------------------------
  // A real one (ICAO Annex 14 5.1.1, FAA AC 150/5345-27): a truncated cone of fabric 3.6 m long, 0.9 m across the throat and
  // 0.45 m at the tail, FIVE bands orange / white / orange / white / orange (the user's "orange/white bands"), each band ~3 kt
  // of wind (full at 15 kt); the throat held open by a steel ring on a yoke that swivels on the mast's head; the mast 6 m, a
  // galvanised tube on a concrete pad with a tip-down hinge, a red obstruction lamp on the head (lit with the strip's lights).
  // THE SHAPE IS THE WIND'S, computed on the CPU (no new GLSL): sockShape(state) -> the fabric's world vertices and normals:
  //   - the inflated length: V / 15 kt of the sock (a band a 3 kt), the rest limp;
  //   - the centreline leaves the ring at the droop the inflated share holds (90 deg limp .. ~4 deg at full), the limp tail
  //     falls to hanging; a sock in no wind hangs from its last heading;
  //   - the heading SWINGS to the wind (a damped second-order: it overshoots and settles, it does not snap);
  //   - a travelling ripple down the fabric (flutter), its amplitude growing with the wind and the gust, its rate with V;
  //   - the cross-section: round where inflated, flattened and folded where limp.
  // Every number is a ROW of SOCK2 (the bench and the editor's sheet read it).
  const KT = 0.514444;   // m/s a knot
  const SOCK2 = {
    len: 3.6, mouthR: 0.45, tailR: 0.225, sides: 16, rings: 14,          // the fabric (m)
    bands: 5, fullKt: 15, hangKt: 1.5,                                    // the wind's reading
    droopFull: 4, droopLimp: 88,                                          // deg: the throat's droop full / limp
    swingHz: 0.6, swingDamp: 0.45,                                        // the heading's swing
    // THE FLAP (LOOK-1, THE USER 2 Dec: "the windsock has no flapping movement with the wind, feels very artificial"): the
    // ripple was 9 cm at the tail, x ~0.55 in a steady wind - 5 cm on a 0.9 m throat, nothing to see. A real sock in 10-20 kt
    // runs a ripple down the cloth, SNAPS its tail and hunts a few degrees about the wind, all of it harder in a gust:
    flutter: 0.26, flutterHz: 0.9, flutterHzPerMs: 0.11, flutterWave: 2.4, // m at the tail at full wind; Hz; Hz per m/s; m
    whip: 0.16, whipHz: 1.5, whipHzPerMs: 0.13,                           // the tail's snap over its last third: m (lateral; 0.6 of it up), Hz, Hz per m/s
    hunt: 0.035, huntHz: [0.29, 0.71],                                    // rad: the whole sock hunting about the wind (2 deg), two incommensurate rates
    gustK: 0.5,                                                           // the flap's gain in a gust: x (0.75 + gustK x gust)
    limpFlat: 0.28, folds: 5, foldDepth: 0.12,                            // a limp section: its thickness share, its folds
    mastH: 6.0, mastR: [0.045, 0.07], padW: 0.9, padH: 0.18, hingeH: 0.8,  // the mast (m)
    yoke: 0.32, ringTube: 0.022, headDrop: 0.18,                          // the ring's centre: out from the mast, down from the head
    lampR: 0.07,
    fade: 0.45, grime: 0.35, seed: 7,                                     // the fabric's weathering (the sheet)
    off: 9, twinMin: 1500, twinIn: 250,                                   // a strip's sock(s): off the edge; two on a strip >= twinMin, twinIn from each end
    orange: [226, 98, 42], white: [236, 232, 223], mast: 0xd8d2c4,
  };

  // THE SOCK'S SHEET (procedural, deterministic; the buoys' precedent, BUOY-LOOK): 512 x 256, u round the fabric (0 .. FAB_U),
  // v along it (0 the throat .. 1 the tail; the canvas is drawn with the throat at the BOTTOM - three's flipY). Five bands, the
  // nylon's sun fade (chalky, streaked where the folds kept the light off), grime and green-grey mildew gathering toward the
  // tail and in the seams, the stitched band seams and the long seam, the frayed tail. The last 26 px are the steel ring and
  // yoke's paint (galvanised, a little rust), so the ring is drawn in the fabric's own draw.
  const FAB_U = 0.94, STEEL_U = 0.97;
  function sockSheet(doc) {
    if (!doc || !doc.createElement) return null;
    const S = SOCK2, W = 512, H = 256, c = doc.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'); if (!g) return null;
    let sd = S.seed | 0 || 7;
    const rnd = () => { sd = (sd * 16807) % 2147483647; return (sd - 1) / 2147483646; };
    const FW = Math.round(W * FAB_U), Y = v => H - v * H;   // v -> canvas y (the throat at the bottom)
    const fadeC = (rgb, k) => { const gy = 0.3 * rgb[0] + 0.55 * rgb[1] + 0.15 * rgb[2]; return rgb.map(x => Math.round(x + (Math.min(255, gy * 1.12 + 18) - x) * k)); };
    for (let b = 0; b < S.bands; b++) {
      const rgb = fadeC(b % 2 ? S.white : S.orange, b % 2 ? S.fade * 0.25 : S.fade * 0.55);
      g.fillStyle = 'rgb(' + rgb.join(',') + ')';
      g.fillRect(0, Y((b + 1) / S.bands), FW, H / S.bands + 1);
    }
    // the sun's streaks along the length (the outer folds bleach, the inner keep their dye)
    for (let i = 0; i < 46; i++) {
      const x = rnd() * FW, w = 3 + 14 * rnd(), lite = rnd() > 0.45;
      g.fillStyle = lite ? 'rgba(255,248,236,' + (0.05 + 0.10 * S.fade * rnd()) + ')' : 'rgba(90,40,20,' + (0.03 + 0.06 * rnd()) + ')';
      g.fillRect(x, 0, w, H);
    }
    // grime: a wash darkening toward the tail, and runs down from the seams
    const gr = g.createLinearGradient(0, Y(0), 0, Y(1));
    gr.addColorStop(0, 'rgba(40,36,28,0)'); gr.addColorStop(0.55, 'rgba(46,40,30,' + (0.10 * S.grime) + ')'); gr.addColorStop(1, 'rgba(38,34,26,' + (0.42 * S.grime) + ')');
    g.fillStyle = gr; g.fillRect(0, 0, FW, H);
    for (let i = 0; i < 90; i++) {
      const x = rnd() * FW, y0 = Y(Math.floor(rnd() * S.bands) / S.bands + 0.01), l = 8 + 40 * rnd();
      g.strokeStyle = 'rgba(52,46,34,' + (0.06 + 0.16 * S.grime * rnd()) + ')'; g.lineWidth = 0.6 + 1.6 * rnd();
      g.beginPath(); g.moveTo(x, y0); g.lineTo(x + (rnd() - 0.5) * 3, y0 - l); g.stroke();
    }
    // mildew: grey-green blooms, most near the seams and the tail
    for (let i = 0; i < 140; i++) {
      const v = Math.min(0.999, Math.pow(rnd(), 0.55)), x = rnd() * FW, r = 1 + 5 * rnd();
      g.fillStyle = 'rgba(' + (70 + 20 * rnd() | 0) + ',' + (84 + 20 * rnd() | 0) + ',' + (62 + 10 * rnd() | 0) + ',' + (0.05 + 0.18 * S.grime * v) + ')';
      g.beginPath(); g.arc(x, Y(v), r, 0, 6.3); g.fill();
    }
    // the seams: the bands' stitched joins (a darker double line), the long seam at u 0
    g.strokeStyle = 'rgba(40,30,22,0.45)'; g.lineWidth = 1;
    for (let b = 1; b < S.bands; b++) for (const d of [-1.5, 1.5]) { g.beginPath(); g.moveTo(0, Y(b / S.bands) + d); g.lineTo(FW, Y(b / S.bands) + d); g.stroke(); }
    g.fillStyle = 'rgba(40,30,22,0.35)'; g.fillRect(0, 0, 2, H); g.fillRect(FW - 2, 0, 2, H);
    // the throat's hem (doubled cloth, a tape) and the frayed tail
    g.fillStyle = 'rgba(30,26,20,0.35)'; g.fillRect(0, Y(0.025), FW, H * 0.025);
    for (let x = 0; x < FW; x += 2) { const l = 1 + 7 * rnd(); g.fillStyle = 'rgba(28,24,18,' + (0.25 + 0.35 * rnd()) + ')'; g.fillRect(x, 0, 2, l); }
    // the steel: the ring and its yoke, galvanised, rust at the welds
    g.fillStyle = '#b9bab4'; g.fillRect(FW, 0, W - FW, H);
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(' + (120 + 30 * rnd() | 0) + ',70,40,' + (0.1 + 0.3 * rnd()) + ')'; g.fillRect(FW + rnd() * (W - FW), rnd() * H, 2 + 3 * rnd(), 2 + 6 * rnd()); }
    return c;
  }

  // a sock's state: { ring: [x, y, z] (the throat's centre), yaw (rad, the heading the fabric streams to: (cos, sin) in x, z),
  // yawV (its rate), last (the last calm-free heading) }; sockStep(st, wx, wz, t) moves it to time t; sockShape(st, V, gust, t,
  // pos, nor) writes the fabric's (sides + 1) x (rings + 1) vertices in the world
  const S2 = () => SOCK2;
  function sockState(head, yaw) { const st = { head: head.slice(), ring: null, yaw: yaw || 0, yawV: 0, t: null, V: 0, gust: 0 }; sockRing(st); return st; }
  const wrapPi = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  // the heading's swing toward the wind's (a calm sock keeps its heading); dt from the sim's clock (paused: no step)
  function sockStep(st, wx, wz, t) {
    const S = SOCK2, V = Math.hypot(wx, wz);
    const dt = st.t == null ? 0 : Math.max(0, Math.min(0.5, t - st.t)); st.t = t;
    // the gust: how fast the wind is changing, decaying on the clock (a paused clock: nothing moves, nothing is written)
    if (V !== st.V || dt > 0) st.gust = Math.min(1, Math.abs(V - st.V) * 2 + st.gust * Math.exp(-dt * 0.7));
    st.V = V;
    if (V < S.hangKt * KT * 0.5) { st.yawV *= Math.exp(-dt * 2); return st; }
    const target = Math.atan2(wz, wx);
    if (dt <= 0) { if (st.t0 == null) { st.yaw = target; st.t0 = t; } return st; }   // the first sight: on the wind
    const w = 2 * Math.PI * S.swingHz, z = S.swingDamp;
    // semi-implicit, sub-stepped at 1/60 s
    for (let n = Math.max(1, Math.ceil(dt * 60)), h = dt / n, i = 0; i < n; i++) {
      const e = wrapPi(st.yaw - target);
      st.yawV += (-w * w * e - 2 * z * w * st.yawV) * h;
      st.yaw = wrapPi(st.yaw + st.yawV * h);
    }
    return st;
  }
  // the inflated share of the length (0 .. 1): V / full, a band at a time read continuously
  const sockFill = V => { const S = SOCK2, kt = V / KT; return kt <= S.hangKt ? 0 : Math.min(1, (kt - S.hangKt) / (S.fullKt - S.hangKt)); };
  function sockShape(st, t, pos, nor, off) {
    const S = SOCK2, N = S.rings, M = S.sides, L = S.len, f = sockFill(st.V);
    const hx = Math.cos(st.yaw), hz = Math.sin(st.yaw);            // the heading (downwind)
    const px = -hz, pz = hx;                                       // across it, horizontal
    const d0 = (S.droopLimp + (S.droopFull - S.droopLimp) * Math.pow(f, 0.7)) * Math.PI / 180;
    // the flap's gain: any filled sock flaps (a limp one barely), harder in a gust; its phase is the MAST's place in the world
    // (st.head never moves - the ring swings with the heading), so a sock's flap is its own and continuous in time
    if (st.ph == null) { const hh = Math.sin(st.head[0] * 12.9898 + st.head[2] * 78.233) * 43758.5453; st.ph = (hh - Math.floor(hh)) * 2 * Math.PI; }
    const gk = f > 0 ? (0.35 + 0.65 * f) * (0.75 + S.gustK * Math.min(1, st.gust)) : 0;
    const amp = S.flutter * gk, fr = S.flutterHz + S.flutterHzPerMs * st.V;
    const wAmp = S.whip * gk, wr = S.whipHz + S.whipHzPerMs * st.V;
    const hunt = S.hunt * gk * Math.min(1, st.V / 8) * (Math.sin(2 * Math.PI * S.huntHz[0] * t + st.ph) + 0.6 * Math.sin(2 * Math.PI * S.huntHz[1] * t + 1.7 * st.ph));
    let cx = st.ring[0], cy = st.ring[1], cz = st.ring[2];
    const o = off || 0;
    for (let i = 0; i <= N; i++) {
      const u = i / N, s = u * L;
      // the droop at this station: the inflated share holds the throat's, the limp share falls toward hanging
      const limp = f >= 1 ? 0 : Math.min(1, Math.max(0, (u - f) / 0.3));
      const ph = d0 + (Math.PI / 2 - d0) * limp * limp * (3 - 2 * limp);
      let dx = hx * Math.cos(ph), dy = -Math.sin(ph), dz = hz * Math.cos(ph);
      if (i > 0) { const ds = L / N; cx += dx * ds; cy += dy * ds; cz += dz * ds; }
      else { dx = hx; dy = 0; dz = hz; }   // (the throat: square to the heading, held by the ring)
      // the ripple: across (and a third of it up), growing toward the tail; the hunt: the whole length swung about the ring
      // (s x the angle: the throat stays in its ring); the tail's snap over the last third, across and (0.6 of it) up
      const tl = u <= 0.6 ? 0 : (u - 0.6) / 0.4, tw = tl * tl * (3 - 2 * tl);
      const wv = amp * u * u * Math.sin(2 * Math.PI * (fr * t - s / S.flutterWave) + st.ph) + s * hunt
               + wAmp * tw * Math.sin(2 * Math.PI * wr * t - u * 3 + 1.3 * st.ph);
      const wu = wv * 0.33 + wAmp * 0.6 * tw * Math.sin(2 * Math.PI * wr * 1.13 * t + 2.1 * st.ph);
      const rx = cx + px * wv, ry = cy + wu * Math.cos(ph), rz = cz + pz * wv;
      // the section's frame: e1 across (horizontal), e2 = d x e1
      const e1x = px, e1y = 0, e1z = pz;
      const e2x = dy * e1z - dz * e1y, e2y = dz * e1x - dx * e1z, e2z = dx * e1y - dy * e1x;
      const R = S.mouthR + (S.tailR - S.mouthR) * u, infl = 1 - limp;
      const flat = i === 0 ? 1 : S.limpFlat + (1 - S.limpFlat) * infl;
      for (let j = 0; j <= M; j++) {
        const a = j / M * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        const fold = 1 + (i === 0 ? 0 : S.foldDepth * (1 - infl) * Math.sin(S.folds * a + u * 3));
        const ax = R * fold, ay = R * fold * flat;
        const k = (o + i * (M + 1) + j) * 3;
        pos[k] = rx + e1x * ca * ax + e2x * sa * ay; pos[k + 1] = ry + e1y * ca * ax + e2y * sa * ay; pos[k + 2] = rz + e1z * ca * ax + e2z * sa * ay;
        if (nor) {   // the ellipse's normal (its taper ignored: the sock is thin)
          let nx = e1x * ca * ay + e2x * sa * ax, ny = e1y * ca * ay + e2y * sa * ax, nz = e1z * ca * ay + e2z * sa * ax;
          const l = Math.hypot(nx, ny, nz) || 1; nor[k] = nx / l; nor[k + 1] = ny / l; nor[k + 2] = nz / l;
        }
      }
    }
    return { f, droop: d0 * 180 / Math.PI, tail: [cx, cy, cz] };
  }
  // the fabric's topology: uv (u round, v along), the index (open both ends)
  function sockTopology() {
    const S = SOCK2, N = S.rings, M = S.sides, uv = new Float32Array((N + 1) * (M + 1) * 2), idx = [];
    for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const k = (i * (M + 1) + j) * 2; uv[k] = j / M * FAB_U; uv[k + 1] = i / N; }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    return { nv: (N + 1) * (M + 1), uv, idx };
  }

  // THE MAST (static; its foot at the origin): a concrete pad, a galvanised tube tapering up, the tip-down hinge's collar and
  // plates, the head's swivel housing and the obstruction lamp's dome. ~330 triangles.
  function mastArrays() {
    const S = SOCK2, out = { pos: [], nor: [], idx: [], uv: [] };
    const lathe = (pts, sides) => {
      const v0 = out.pos.length / 3, n = pts.length;
      for (let i = 0; i < n; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
        let nr = b[1] - a[1], ny = -(b[0] - a[0]); const l = Math.hypot(nr, ny) || 1; nr /= l; ny /= l;
        for (let j = 0; j <= sides; j++) { const t = j / sides * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), [r, y] = pts[i];
          out.pos.push(r * c, y, -r * s); out.nor.push(nr * c, ny, -nr * s); out.uv.push(j / sides, y / S.mastH); }
      }
      for (let i = 0; i < n - 1; i++) for (let j = 0; j < sides; j++) { const p = v0 + i * (sides + 1) + j, q = p + sides + 1; out.idx.push(p, p + 1, q + 1, p, q + 1, q); }
    };
    const box = (cx, cy, cz, w, h, d) => {
      for (const n of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
        const v0 = out.pos.length / 3, a = n[0] ? [0, 1, 0] : [1, 0, 0], b = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]];
        for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          out.pos.push(cx + (n[0] + a[0] * s + b[0] * t) * w / 2, cy + (n[1] + a[1] * s + b[1] * t) * h / 2, cz + (n[2] + a[2] * s + b[2] * t) * d / 2);
          out.nor.push(n[0], n[1], n[2]); out.uv.push((s + 1) / 2, (t + 1) / 2);
        }
        out.idx.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3);
      }
    };
    box(0, S.padH / 2 - 0.05, 0, S.padW, S.padH, S.padW);                       // the pad (sunk 5 cm)
    const r0 = S.mastR[1], r1 = S.mastR[0], H = S.mastH, rh = r0 + (r1 - r0) * (S.hingeH / H);
    lathe([[r0 + 0.035, S.padH - 0.05], [r0 + 0.035, S.padH + 0.02], [r0, S.padH + 0.03], [r0, S.hingeH - 0.08]], 10);   // the foot flange, the lower tube
    lathe([[rh + 0.03, S.hingeH - 0.08], [rh + 0.03, S.hingeH + 0.08]], 10);                                           // the hinge collar
    for (const s of [-1, 1]) box(s * (rh + 0.045), S.hingeH, 0, 0.012, 0.22, 0.1);                                    // its two plates
    lathe([[rh, S.hingeH + 0.08], [r1, H - 0.2]], 10);                                                                 // the upper tube
    lathe([[r1 + 0.03, H - 0.2], [r1 + 0.03, H - 0.02], [S.lampR * 0.8, H], [S.lampR, H + 0.03], [S.lampR * 0.7, H + 0.1], [0, H + 0.12]], 10);   // the swivel housing, the lamp's dome
    return out;
  }
  const mastGeometry = THREE => arraysGeometry(THREE, mastArrays());
  function arraysGeometry(THREE, A) {
    const g = new THREE.BufferGeometry();
    if (!THREE.Float32BufferAttribute) return g;
    g.setAttribute('position', new THREE.Float32BufferAttribute(A.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(A.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(A.uv, 2));
    g.setIndex(A.idx);
    return g;
  }
  // THE FABRIC'S SLOT: the fabric ((rings + 1) x (sides + 1)) then the steel - the throat's ring (a torus about the sock's
  // axis, its centre the ring) and the yoke's two arms from the swivel - in the sock's frame (x downwind, y up, z across),
  // turned by the heading when written. uv: the fabric's 0 .. FAB_U round, the steel at STEEL_U on the sheet.
  function steelArrays() {
    const S = SOCK2, out = { pos: [], nor: [], idx: [], uv: [] }, R = S.mouthR + S.ringTube, r = S.ringTube, seg = 20, ts = 5;
    for (let i = 0; i <= seg; i++) for (let j = 0; j <= ts; j++) {
      const u = i / seg * Math.PI * 2, v = j / ts * Math.PI * 2;
      const cy = Math.cos(u) * R, cz = Math.sin(u) * R, ny = Math.cos(u) * Math.cos(v), nz = Math.sin(u) * Math.cos(v), nx = Math.sin(v);
      out.pos.push(nx * r, cy + ny * r, cz + nz * r); out.nor.push(nx, ny, nz); out.uv.push(STEEL_U, 0.5);
    }
    for (let i = 0; i < seg; i++) for (let j = 0; j < ts; j++) { const a = i * (ts + 1) + j, b = a + ts + 1; out.idx.push(a, a + 1, b, b, a + 1, b + 1); }
    // the yoke: from the swivel (x -yoke, y +headDrop) to the ring's two sides (z +-R), a square rod 3 cm
    for (const sz of [-1, 1]) {
      const A = [-S.yoke, S.headDrop, 0], B = [0, 0, sz * R], v0 = out.pos.length / 3, w = 0.015;
      const dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2], L = Math.hypot(dx, dy, dz), t = [dx / L, dy / L, dz / L];
      const e1 = [0, 1, 0], e2 = [t[1] * e1[2] - t[2] * e1[1], t[2] * e1[0] - t[0] * e1[2], t[0] * e1[1] - t[1] * e1[0]];
      const l2 = Math.hypot(...e2) || 1; e2[0] /= l2; e2[1] /= l2; e2[2] /= l2;
      const e3 = [t[1] * e2[2] - t[2] * e2[1], t[2] * e2[0] - t[0] * e2[2], t[0] * e2[1] - t[1] * e2[0]];
      for (const P of [A, B]) for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2 + Math.PI / 4, c = Math.cos(a), s = Math.sin(a), n = [e2[0] * c + e3[0] * s, e2[1] * c + e3[1] * s, e2[2] * c + e3[2] * s];
        out.pos.push(P[0] + n[0] * w, P[1] + n[1] * w, P[2] + n[2] * w); out.nor.push(n[0], n[1], n[2]); out.uv.push(STEEL_U, 0.5);
      }
      for (let k = 0; k < 4; k++) { const a = v0 + k, b = v0 + (k + 1) % 4, c = a + 4, d = b + 4; out.idx.push(a, c, b, b, c, d); }
    }
    return out;
  }
  let FAB = null;   // the slot's layout, made once: { nvF, nvS, steel, top }
  function fabricLayout() {
    if (FAB) return FAB;
    const T = sockTopology(), St = steelArrays();   // (made once: the rows are read at the first sock)
    const idx = T.idx.slice(); for (const k of St.idx) idx.push(k + T.nv);
    const uv = new Float32Array((T.nv + St.pos.length / 3) * 2); uv.set(T.uv, 0); uv.set(St.uv, T.nv * 2);
    return (FAB = { nvF: T.nv, nvS: St.pos.length / 3, steel: St, idx, uv });
  }
  // the fabric's template for a pool: the topology (positions zero - every slot is written by fabricWrite)
  function fabricGeometry(THREE) {
    const L = fabricLayout(), n = L.nvF + L.nvS, g = new THREE.BufferGeometry();
    if (!THREE.BufferAttribute) return g;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(L.uv, 2));
    g.setIndex(L.idx);
    return g;
  }
  // a fabric slot written: the shape at time t, then the steel turned by the heading about the ring (vertex offset o)
  function fabricWrite(st, t, pos, nor, o) {
    const L = fabricLayout();
    sockShape(st, t, pos, nor, o);
    const c = Math.cos(st.yaw), s = Math.sin(st.yaw), R = st.ring, P = L.steel.pos, N = L.steel.nor, b = (o + L.nvF) * 3;
    for (let i = 0; i < L.nvS; i++) {   // local x downwind (cos, sin), z across (-sin, cos)
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], k = b + i * 3;
      pos[k] = R[0] + x * c - z * s; pos[k + 1] = R[1] + y; pos[k + 2] = R[2] + x * s + z * c;
      if (nor) { const nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2]; nor[k] = nx * c - nz * s; nor[k + 1] = ny; nor[k + 2] = nx * s + nz * c; }
    }
  }

  function sockRing(st) {
    const S = SOCK2, h = st.head;
    st.ring = [h[0] + Math.cos(st.yaw) * S.yoke, h[1] - S.headDrop, h[2] + Math.sin(st.yaw) * S.yoke];
    return st.ring;
  }
  // a strip's socks: one off the edge abeam its centre (step 1's place), or two (a strip >= twinMin) off the same edge,
  // twinIn from each end -> [[x, z], ...]
  function sockPlaces(a, n) {
    const S = SOCK2, off = a.wid / 2 + S.off, ca = Math.cos(a.hdg), sa = Math.sin(a.hdg);
    if ((n || 1) < 2) return [sockPlace(a)];
    const s0 = a.len / 2 - S.twinIn;
    return [-s0, s0].map(s => [a.x + ca * s - Math.sin(a.hdg) * off, a.z + sa * s + Math.cos(a.hdg) * off]);
  }

  // ---- STEP 4: THE STATIC KIT'S PIECES (WS-138) -----------------------------------------------------------------------------
  // Every piece a strip stands that does not move - the cones, the tyres, the snow poles, the boards, the hold-position
  // signs, the approach bars' posts and lamps, the beacon's mast - is built here as plain arrays (position, normal, colour,
  // uv) and MERGED per strip into ONE geometry that the runway lights' own fixture material draws (render_world
  // rwyFixtureMat: vertex colours x the painted / glass surface map on two texels, uv.x 0.25 / 0.75) through an
  // InstancedMesh of one - the fixtures' own program, so the whole kit of a strip is one draw and no new program.
  // A lathe of creased bands, each band its colour: [[r, y], ...] -> parts
  function latheParts(bands, sides, out, M) {
    for (const [col, pts, glass] of bands) {
      const v0 = out.pos.length / 3, n = pts.length;
      for (let i = 0; i < n; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
        let nr = b[1] - a[1], ny = -(b[0] - a[0]); const l = Math.hypot(nr, ny) || 1; nr /= l; ny /= l;
        for (let j = 0; j <= sides; j++) {
          const t = (j / sides) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), [r, y] = pts[i];
          pushV(out, M, r * c, y, -r * s, nr * c, ny, -nr * s, col, glass);
        }
      }
      for (let i = 0; i < n - 1; i++) for (let j = 0; j < sides; j++) { const p = v0 + i * (sides + 1) + j, q = p + sides + 1; out.idx.push(p, p + 1, q + 1, p, q + 1, q); }
    }
    return out;
  }
  // a box (w x h x d about its centre) in one colour
  function boxParts(w, h, d, col, out, M, glass) {
    const F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    for (const n of F) {
      const v0 = out.pos.length / 3, a = n[0] ? [0, 1, 0] : [1, 0, 0], b = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]];
      for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const x = (n[0] + a[0] * s + b[0] * t) * w / 2, y = (n[1] + a[1] * s + b[1] * t) * h / 2, z = (n[2] + a[2] * s + b[2] * t) * d / 2;
        pushV(out, M, x, y, z, n[0], n[1], n[2], col, glass);
      }
      out.idx.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3);
    }
    return out;
  }
  // a torus (R about y's ring, r the tube) - a tyre stood on its tread, half sunk
  function torusParts(R, r, seg, tseg, col, out, M) {
    const v0 = out.pos.length / 3;
    for (let i = 0; i <= seg; i++) for (let j = 0; j <= tseg; j++) {
      const u = i / seg * Math.PI * 2, v = j / tseg * Math.PI * 2;
      const cx = Math.cos(u) * R, cy = Math.sin(u) * R, nx = Math.cos(u) * Math.cos(v), ny = Math.sin(u) * Math.cos(v), nz = Math.sin(v);
      pushV(out, M, cx + nx * r, cy + ny * r, nz * r, nx, ny, nz, col);
    }
    for (let i = 0; i < seg; i++) for (let j = 0; j < tseg; j++) { const a = v0 + i * (tseg + 1) + j, b = a + tseg + 1; out.idx.push(a, b, a + 1, b, b + 1, a + 1); }
    return out;
  }
  // one vertex through the piece's placement M = [x, y, z, yaw] (a turn about y, then the place)
  function pushV(out, M, x, y, z, nx, ny, nz, col, glass) {
    const c = M ? Math.cos(M[3] || 0) : 1, s = M ? Math.sin(M[3] || 0) : 0;
    out.pos.push((M ? M[0] : 0) + x * c + z * s, (M ? M[1] : 0) + y, (M ? M[2] : 0) - x * s + z * c);
    out.nor.push(nx * c + nz * s, ny, -nx * s + nz * c);
    out.col.push(col[0], col[1], col[2]); out.uv.push(glass ? 0.75 : 0.25, 0.5);
  }
  const KIT_COL = { orange: [0.86, 0.32, 0.08], white: [0.86, 0.85, 0.80], black: [0.05, 0.05, 0.05], tyre: [0.08, 0.08, 0.08], tyreW: [0.80, 0.79, 0.74],
    steel: [0.55, 0.55, 0.52], red: [0.62, 0.06, 0.05], glass: [0.55, 0.60, 0.58], post: [0.35, 0.33, 0.30], wood: [0.42, 0.33, 0.22], yellow: [0.85, 0.66, 0.10] };
  // the pieces, each at its placement (the ground's y read by the caller)
  const PIECE = {
    // a traffic cone, 0.7 m: a square foot, orange with two white reflective bands
    cone(out, M) {
      const K = KIT_COL; boxParts(0.38, 0.03, 0.38, K.orange, out, [M[0], M[1] + 0.015, M[2], M[3]]);
      return latheParts([[K.orange, [[0.15, 0.03], [0.12, 0.25]]], [K.white, [[0.12, 0.25], [0.105, 0.36]]], [K.orange, [[0.105, 0.36], [0.08, 0.47]]],
        [K.white, [[0.08, 0.47], [0.06, 0.56]]], [K.orange, [[0.06, 0.56], [0.025, 0.7], [0, 0.71]]]], 8, out, M);
    },
    // a tyre half sunk on its tread, painted white (worn: the rubber shows)
    tyre(out, M) { return torusParts(0.32, 0.11, 10, 6, KIT_COL.tyreW, out, [M[0], M[1] - 0.18, M[2], M[3]]); },
    // a snow stake: 2 m, orange and black bands
    pole(out, M) { const K = KIT_COL, b = []; for (let i = 0; i < 8; i++) b.push([i % 2 ? K.black : K.orange, [[0.025, i * 0.25], [0.025, (i + 1) * 0.25]]]); b.push([K.orange, [[0.025, 2.0], [0, 2.02]]]); return latheParts(b, 5, out, M); },
    // a threshold board: 1.5 x 0.3 white on two stakes
    board(out, M) { const K = KIT_COL; boxParts(1.5, 0.3, 0.04, K.white, out, [M[0], M[1] + 0.45, M[2], M[3]]);
      for (const sx of [-0.6, 0.6]) boxParts(0.05, 0.6, 0.05, K.wood, out, [M[0] + Math.cos(M[3]) * sx, M[1] + 0.3, M[2] - Math.sin(M[3]) * sx, M[3]]); return out; },
    // an approach barrette: a post to the crossbar, five lamps across 4 m
    bar(out, M, h) { const K = KIT_COL, H = Math.max(0.4, h || 0.6); boxParts(0.08, H, 0.08, K.post, out, [M[0], M[1] + H / 2, M[2], M[3]]);
      boxParts(4.2, 0.08, 0.08, K.steel, out, [M[0], M[1] + H, M[2], M[3]]);
      for (let i = 0; i < 5; i++) { const sx = -2 + i; latheParts([[K.steel, [[0.07, 0], [0.07, 0.06]]], [K.glass, [[0.07, 0.06], [0.05, 0.1], [0, 0.11]], true]], 6, out, [M[0] + Math.cos(M[3]) * sx, M[1] + H + 0.04, M[2] - Math.sin(M[3]) * sx, M[3]]); }
      return out; },
    // the beacon: a 9 m mast, a platform, the lamp's drum
    beacon(out, M) { const K = KIT_COL; latheParts([[K.steel, [[0.16, 0], [0.09, 9]]], [K.steel, [[0.5, 9], [0.5, 9.08]]], [K.red, [[0.22, 9.08], [0.22, 9.5]]], [K.glass, [[0.2, 9.5], [0.2, 9.75], [0, 9.8]], true]], 8, out, M); return out; },
    // a hold-position sign: a red board 0.6 m tall on two legs, the runway's designators in white seven-segment strokes on
    // the face toward the hold (local +z), its back plain
    sign(out, M, text) {
      const K = KIT_COL, t = String(text || ''), cw = 0.26, W = Math.max(1.0, t.length * cw + 0.3), y0 = M[1] + 0.75;
      boxParts(W, 0.6, 0.08, K.red, out, [M[0], y0, M[2], M[3]]);
      for (const sx of [-W * 0.38, W * 0.38]) boxParts(0.06, 0.45, 0.06, K.post, out, [M[0] + Math.cos(M[3]) * sx, M[1] + 0.225, M[2] - Math.sin(M[3]) * sx, M[3]]);
      const SEG = { a: [0, 1, 1, 0], b: [1, 0.5, 0, 1], c: [1, 0, 0, 1], d: [0, 0, 1, 0], e: [0, 0, 0, 1], f: [0, 0.5, 0, 1], g: [0, 0.5, 1, 0] };   // [x0, y0, horizontal?, vertical?] in a 1 x 1 cell
      const ON = { 0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g' };
      const dw = 0.18, dh = 0.34, st = 0.04, c = Math.cos(M[3]), s = Math.sin(M[3]);
      for (let i = 0; i < t.length; i++) for (const sgm of (ON[t[i]] || '')) {
        const [sx0, sy0, hz] = SEG[sgm], lx = -t.length * cw / 2 + i * cw + (cw - dw) / 2 + sx0 * dw + (hz ? dw / 2 : 0), ly = y0 - dh / 2 + sy0 * dh + (hz ? 0 : dh / 4);
        const w = hz ? dw : st, h = hz ? st : dh / 2;
        // (read from the face's side, +z, looking toward -z: the eye's right is the board's +x - the text runs along +x)
        boxParts(w, h, 0.012, K.white, out, [M[0] + c * lx + s * 0.045, ly, M[2] - s * lx + c * 0.045, M[3]]);
      }
      return out;
    },
    // the PAPI / APAPI / VASI unit's housing: 1.2 m (VASI 1.6), three lenses' dark face toward the approach, two legs
    aid(out, M, w) { const K = KIT_COL, W = w || 1.2; boxParts(W, 0.55, 0.9, [0.16, 0.15, 0.14], out, [M[0], M[1] + 0.62, M[2], M[3]]);
      for (const sx of [-W * 0.35, W * 0.35]) boxParts(0.08, 0.36, 0.08, K.steel, out, [M[0] + Math.cos(M[3]) * sx, M[1] + 0.18, M[2] - Math.sin(M[3]) * sx, M[3]]);
      for (let i = 0; i < 3; i++) { const sx = (i - 1) * W * 0.3; boxParts(0.22, 0.22, 0.02, K.glass, out, [M[0] + Math.cos(M[3]) * sx + Math.sin(M[3]) * 0.46, M[1] + 0.62, M[2] - Math.sin(M[3]) * sx + Math.cos(M[3]) * 0.46, M[3]], true); }
      return out; },
  };

  // the pieces' colours are authored in display (sRGB) values: to the linear the fixture material's vertex colours are read in
  function linearColours(Pa) { const c = Pa.col; for (let i = 0; i < c.length; i++) { const v = c[i]; c[i] = v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); } return Pa; }

  // ---- THE MERGED POOL ---------------------------------------------------------------------------------------------------
  // pool(THREE, geo, mat, { name, receiveShadow, slack, writer, sphereShown }) -> { mesh, add(key, p, q, s, hidden, data),
  // place(key, p, q, s), touch(key), hide(key, h), remove(key), has(key), flush(), stats(), slots() }. p [x, y, z] (the slot's
  // anchor); q [x, y, z, w] or null (no turn); s a uniform scale (1). A WRITER pool (step 2: the sock's fabric, whose shape is
  // the wind's) writes a slot through writer(slot, pos, nor | null, vertexOffset) - the template gives the topology only -
  // and `touch` says its shape changed. sphereShown: the sphere bounds the SHOWN slots alone (re-made when that set changes)
  // - a pool of the few things near the sun's map is culled as they are.
  function pool(THREE, geo, mat, opt) {
    const o = opt || {};
    const A = geo && geo.attributes ? geo.attributes : {}, TP = A.position && A.position.array, TN = A.normal && A.normal.array, TU = A.uv && A.uv.array;
    const TI = geo && geo.index && geo.index.array ? geo.index.array : null;
    const nv = TP ? TP.length / 3 : 0, ni = TI ? TI.length : nv;
    let tr = 0; for (let i = 0; i < nv; i++) tr = Math.max(tr, Math.hypot(TP[i * 3], TP[i * 3 + 1], TP[i * 3 + 2]));   // the template's reach about its origin
    const slots = new Map(), order = [];
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
    mesh.name = o.name || 'kit:pool'; mesh.castShadow = false; mesh.receiveShadow = !!o.receiveShadow;
    mesh.matrixAutoUpdate = false; mesh.visible = false; mesh.userData.kitPool = true;
    let struct = true, lo = Infinity, hi = -1, nlo = Infinity, nhi = -1, shown = 0;
    const slack = o.slack != null ? o.slack : 5;   // (m) a slot may move this far from where the last rebuild saw it and stay in the sphere
    const ST = { rebuilds: 0, writes: 0, uploads: 0 };
    const writer = typeof o.writer === 'function' ? o.writer : null;
    let visDirty = false;
    let pos = null, nor = null;
    // one slot's vertices: v' = p + q (s v), n' = q n; a hidden slot collapses to p
    function write(sl, withN) {
      const b = sl.i * nv * 3, p = sl.p, s = sl.s, q = sl.q, hid = sl.hidden;
      if (writer && !hid) { writer(sl, pos, withN ? nor : null, sl.i * nv); ST.writes++; return; }
      const qx = q ? q[0] : 0, qy = q ? q[1] : 0, qz = q ? q[2] : 0, qw = q ? q[3] : 1;
      for (let k = 0; k < nv; k++) {
        const j = k * 3, d = b + j;
        if (hid) { pos[d] = p[0]; pos[d + 1] = p[1]; pos[d + 2] = p[2]; continue; }
        if (writer) continue;
        let x = TP[j] * s, y = TP[j + 1] * s, z = TP[j + 2] * s;
        if (q) {   // three's Vector3.applyQuaternion
          const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
          x += qw * tx + qy * tz - qz * ty; y += qw * ty + qz * tx - qx * tz; z += qw * tz + qx * ty - qy * tx;
        }
        pos[d] = p[0] + x; pos[d + 1] = p[1] + y; pos[d + 2] = p[2] + z;
        if (withN && nor && TN) {
          let nx = TN[j], ny = TN[j + 1], nz = TN[j + 2];
          if (q) { const tx = 2 * (qy * nz - qz * ny), ty = 2 * (qz * nx - qx * nz), tz = 2 * (qx * ny - qy * nx);
            nx += qw * tx + qy * tz - qz * ty; ny += qw * ty + qz * tx - qx * tz; nz += qw * tz + qx * ty - qy * tx; }
          nor[d] = nx; nor[d + 1] = ny; nor[d + 2] = nz;
        }
      }
      ST.writes++;
    }
    function rebuild() {
      const n = order.length;
      const g = new THREE.BufferGeometry();
      pos = new Float32Array(n * nv * 3); nor = TN ? new Float32Array(n * nv * 3) : null;
      const uv = TU ? new Float32Array(n * nv * 2) : null;
      const big = n * nv > 65535, idx = big ? new Uint32Array(n * ni) : new Uint16Array(n * ni);
      shown = 0;
      order.forEach((key, i) => {
        const sl = slots.get(key); sl.i = i; write(sl, true); if (!sl.hidden) shown++;
        if (uv) uv.set(TU, i * nv * 2);
        for (let k = 0; k < ni; k++) idx[i * ni + k] = (TI ? TI[k] : k) + i * nv;
      });
      if (n && nv && THREE.BufferAttribute) {   // (the headless world test's THREE stub has no BufferAttribute: an empty pool there)
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        if (nor) g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
        if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        g.setIndex(new THREE.BufferAttribute(idx, 1));
      }
      const old = mesh.geometry; mesh.geometry = g; if (old && old.dispose) old.dispose();
      sphere();
      mesh.visible = shown > 0; struct = false; lo = Infinity; hi = -1; nlo = Infinity; nhi = -1; ST.rebuilds++;
    }
    // the sphere: the slots' anchors and the template's reach + slack - every slot (a hidden one can be shown without a
    // rebuild), or (sphereShown) the shown ones alone
    function sphere() {
      const g = mesh.geometry; if (!g || !order.length || !nv) return;
      let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity, rr = 0, n = 0;
      const use = sl => !o.sphereShown || !sl.hidden;
      for (const key of order) { const sl = slots.get(key), p = sl.p; if (!use(sl)) continue; n++; x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); z0 = Math.min(z0, p[2]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); z1 = Math.max(z1, p[2]); rr = Math.max(rr, tr * sl.s); }
      if (!n) { x0 = x1 = y0 = y1 = z0 = z1 = 0; }
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
      let R = 0; for (const key of order) { const sl = slots.get(key), p = sl.p; if (use(sl)) R = Math.max(R, Math.hypot(p[0] - cx, p[1] - cy, p[2] - cz)); }
      if (THREE.Sphere && THREE.Vector3) g.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, cy, cz), R + rr + slack);
      else if (g.computeBoundingSphere) g.computeBoundingSphere();
      visDirty = false;
    }
    const same = (a, b) => (a === b) || (!!a && !!b && a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && (a.length < 4 || a[3] === b[3]));
    // (a move alone leaves the normals: a buoy's bob writes and uploads its positions only)
    const mark = (sl, withN) => { if (struct) return; write(sl, withN); lo = Math.min(lo, sl.i); hi = Math.max(hi, sl.i); if (withN) { nlo = Math.min(nlo, sl.i); nhi = Math.max(nhi, sl.i); } };
    const api = {
      mesh, nv, stats: () => Object.assign({ slots: order.length, shown, verts: order.length * nv }, ST),
      has: key => slots.has(key),
      add(key, p, q, s, hidden, data) {
        if (slots.has(key)) api.remove(key);
        slots.set(key, { key, i: -1, p: p.slice(), q: q ? q.slice() : null, s: s || 1, hidden: !!hidden, data: data || null }); order.push(key); struct = true;
      },
      touch(key, p) { const sl = slots.get(key); if (!sl) return; if (p) sl.p = p.slice(); if (!sl.hidden) mark(sl, true); },
      remove(key) { if (!slots.has(key)) return; slots.delete(key); order.splice(order.indexOf(key), 1); struct = true; },
      place(key, p, q, s) {
        const sl = slots.get(key); if (!sl) return false;
        const sc = s || 1;
        const turn = !same(sl.q, q) || sl.s !== sc;
        if (!turn && same(sl.p, p)) return false;
        sl.p = p.slice(); sl.q = q ? q.slice() : null; sl.s = sc;
        if (!sl.hidden) mark(sl, turn);
        return true;
      },
      hide(key, h) {
        const sl = slots.get(key); if (!sl || sl.hidden === !!h) return;
        sl.hidden = !!h; shown += h ? -1 : 1; mark(sl, !h); visDirty = true;
        if (!struct) mesh.visible = shown > 0;
      },
      flush() {
        if (struct) { rebuild(); return; }
        if (visDirty && o.sphereShown) sphere();
        if (hi < 0) return;
        const g = mesh.geometry, P = g.attributes.position, N = g.attributes.normal;
        const up = (at, a, b) => { if (!at || b < 0) return; if (at.clearUpdateRanges) { at.clearUpdateRanges(); at.addUpdateRange(a * nv * 3, (b - a + 1) * nv * 3); } at.needsUpdate = true; };
        up(P, lo, hi); up(N, nlo, nhi);
        ST.uploads++; lo = Infinity; hi = -1; nlo = Infinity; nhi = -1;
      },
      // the slots' world vertices, read back for a digest (GATE RWYKIT, tools/_rwykit_digest.js)
      slots: () => order.map(key => { const sl = slots.get(key); return { key, p: sl.p.slice(), q: sl.q ? sl.q.slice() : null, s: sl.s, hidden: sl.hidden, i: sl.i }; }),
      verts(key) { const sl = slots.get(key); if (!sl || !pos || sl.i < 0) return null; return pos.subarray(sl.i * nv * 3, (sl.i + 1) * nv * 3); },
      dispose() { if (mesh.geometry && mesh.geometry.dispose) mesh.geometry.dispose(); if (mesh.parent) mesh.parent.remove(mesh); },
    };
    return api;
  }

  // THE BUOYS' PAINTED SHEET (BUOY-LOOK, the user 4 Nov: they "read as flat plain plastic while real buoys are nicely
  // textured"; moved here from render_world for WS-190, the user 8 Dec: the piers' own buoys should be weathered the same):
  // one small painted sheet, shared: chalked paint, rust and grime running down, scuffs, and the green-brown weed at the
  // waterline (v 0.445: the strip buoy rides 0.15 m over the level, so the line sits a little under its equator), dark
  // below. White, so each buoy's own colour tints it. Opaque. One per page (cached); null without a document.
  let SHEET;
  function buoySheet(THREE) {
    if (SHEET !== undefined) return SHEET;
    SHEET = (() => {
      if (typeof document === 'undefined' || !THREE.CanvasTexture) return null;
      const c = document.createElement('canvas'); c.width = 256; c.height = 128;
      const g = c.getContext('2d'); let sd = 7;
      const rnd = () => { sd = (sd * 16807) % 2147483647; return (sd - 1) / 2147483646; };
      g.fillStyle = '#e4e1da'; g.fillRect(0, 0, 256, 128);
      for (let i = 0; i < 260; i++) { const v = rnd() > 0.5 ? 255 : 150; g.fillStyle = 'rgba(' + v + ',' + v + ',' + (v - 6) + ',' + (0.03 + 0.08 * rnd()) + ')'; g.beginPath(); g.arc(rnd() * 256, rnd() * 128, 2 + 12 * rnd(), 0, 6.3); g.fill(); }
      for (let i = 0; i < 70; i++) { const x = rnd() * 256, y = rnd() * 40, l = 18 + 46 * rnd(); g.strokeStyle = (rnd() > 0.5 ? 'rgba(88,52,28,' : 'rgba(46,42,36,') + (0.1 + 0.28 * rnd()) + ')'; g.lineWidth = 0.6 + 1.8 * rnd(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 3, y + l); g.stroke(); }
      for (let i = 0; i < 46; i++) { g.strokeStyle = 'rgba(38,34,30,' + (0.2 + 0.4 * rnd()) + ')'; g.lineWidth = 0.5 + rnd(); const x = rnd() * 256, y = 8 + rnd() * 60; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3 + 10 * rnd(), y + (rnd() - 0.5) * 3); g.stroke(); }
      const line = 71;
      for (let x = 0; x < 256; x += 1) { const top = line - 3 - 7 * rnd() - 3 * Math.sin(x * 0.11) ; const w = g.createLinearGradient(0, top, 0, top + 12); w.addColorStop(0, 'rgba(58,66,40,0)'); w.addColorStop(1, 'rgba(46,56,34,0.88)'); g.fillStyle = w; g.fillRect(x, top, 1, 12); }
      g.fillStyle = 'rgba(30,36,26,0.92)'; g.fillRect(0, line + 8, 256, 128 - line - 8);
      const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace; return t;
    })();
    return SHEET;
  }
  // BUOY-DESAT (the user 5 Nov: "too saturated for the scene. Desaturate them a bit"): half way to their own grey
  const buoyDull = c => { const g = 0.3 * c.r + 0.5 * c.g + 0.2 * c.b; c.r += (g - c.r) * 0.5; c.g += (g - c.g) * 0.5; c.b += (g - c.b) * 0.5; return c; };

  const RWY_KIT = { SOCK, BUOY, buoySheet, buoyDull, sockDir, sockPlace, poleGeometry, sockGeometry, buoyPlaces, pool,
    PIECE, KIT_COL, latheParts, boxParts, torusParts, linearColours,
    SOCK2, KT, sockState, sockStep, sockFill, sockShape, sockRing, sockPlaces, sockSheet, sockTopology, mastArrays, mastGeometry, fabricLayout, fabricGeometry, fabricWrite, FAB_U, STEEL_U };
  if (typeof window !== 'undefined') window.RWY_KIT = RWY_KIT;
  if (typeof globalThis !== 'undefined') globalThis.RWY_KIT = RWY_KIT;
  if (typeof module !== 'undefined' && module.exports) module.exports = RWY_KIT;
})();
