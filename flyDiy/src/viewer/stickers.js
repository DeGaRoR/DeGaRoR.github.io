// ============================================================
// THE CERTIFICATION STICKERS (G208) — what an approved aeroplane wears.
//
// The user, 2026-09-07: "We'll put a small circular sticker on approved
// plane's fuselage, I let you design it ... possibly 1 small sticker per
// passed test."
//
// ONE ROUNDEL PER CERTIFICATE, 120 mm, in a row under the cockpit's side
// window on both flanks — where a real aeroplane wears its fuel grade, its
// "experimental" placard and its inspection seals. Cream vinyl, a dark
// navy rim carrying the test's name round the top and the certifying
// bench round the bottom, an emblem for the test in the middle and the
// date it was awarded under it. Four tests, four cells, in the bench's own
// order; a cell whose certificate was never awarded, or was withdrawn, is
// blank vinyl-less skin — so the strip reads left to right as the record.
//
// DRAWN, NOT STORED. The stickers are a picture of the certificate the
// bench holds (BENCH_STATE().certs), never a field in the spec and never a
// pixel in the save: a withdrawn certificate peels its sticker off by
// itself, and a loaded build wears exactly what its envelope's certificate
// says. They reach the skin through aeroskin's AERO_EXTRA_DECALS hook as
// ONE decal — atlas page 6, a strip 0.57 m by 0.12 m in the field frame —
// so the flown aeroplane and the one on the stand read the same list.
//
// THE PAGE IS DRAWN IN METRES. A page maps its full width to the decal's
// width and its full height to the decal's height, independently, so a
// circle in metres is an ellipse in page pixels; the canvas transform does
// that arithmetic (setTransform P/w, P/h) and the roundel is written once,
// in metres, for the atlas and for the panel's thumbnails alike.
//
// THE MASTER (A9, 2026-09-21, the user: "we need like a master sticker").
// One larger roundel — AIRWORTHY round the top, WINGSMITH · CERTIFIED (the game's name, GAME_NAMES.game) round
// the bottom, a pair of wings, the registration and the day the last
// gating certificate landed — worn when the whole certificate is held
// (BENCH_STATE().passed: the bench check, the wing loading and the test
// flight; the density altitude and the crosswind are ratings and never
// gate it). Its own page (7), its own place and size (`mst*` in the decal
// block, the rear fuselage under the registration by default, 250 mm — the
// nose behind the cowl was tried and lay under the D.112's cowl), peeled off with the
// first withdrawal like the small ones. The strip grew a fifth cell for the
// crosswind card, and a sixth (S1, G451.1) for the hydroplane's.
// ============================================================

// USER 6 Dec ("2 stickers only: bench check and test flight"; PERF-LEAD bench-one-1): the strip is the two - the wing
// loading, the density altitude, the crosswind and the hydroplane are lines of the one bench check now, and the AIRWORTHY
// master (STICKER_MASTER_ON below) is retired. Their META rows stay (an old save's ids, read nowhere else).
const STICKER_ORDER = ['shake', 'flight'];
const STICKER_MASTER_ON = false;
const STICKER_META = {
  shake:  { title: 'BENCH CHECK',      emblem: 'balance' },
  load:   { title: 'WING LOADING',     emblem: 'sandbags' },
  dalt:   { title: 'DENSITY ALTITUDE', emblem: 'mountain' },
  flight: { title: 'TEST FLIGHT',      emblem: 'circuit' },
  xwind:  { title: 'CROSSWIND',        emblem: 'windsock' },
  hydro:  { title: 'HYDROPLANE',       emblem: 'float' },      // S1 (G451.1): the seaplane's own
};
// WINGSMITH (9 Nov): the ring carries the game's name (01_names.js GAME_NAMES.game), upper case
// WS-071 (the user, 30 Nov: "the large one is pretty large, it's too large. I think it should be the same size as the
// other ones, but maybe with a bit of color ... a little colored logo inside it so that we can clearly see the
// difference"): the master is a cell's size (120 mm, was 250) and its wings are drawn in `accent`, the one coloured logo
const STICKER_MASTER = { title: 'AIRWORTHY', ring: (typeof GAME_NAMES !== 'undefined' && GAME_NAMES.game ? String(GAME_NAMES.game).toUpperCase() + ' · ' : '') + 'CERTIFIED', emblem: 'wings', d: 0.12, accent: '#c4861c' };
const STICKER_MASTER_PAGE = 7;
const STICKER_INK = '#1f3552', STICKER_GROUND = '#f1e7d0', STICKER_RIM = '#d9c9a5';
// the strip on the fuselage: field frame, metres aft of the firewall and
// above the waist; `d` the roundel's diameter, `gap` between two.
// AFT OF THE DOOR, UNDER THE REGISTRATION (measured 2026-09-07): the first
// placement, under the cockpit's side window at 0.95 m, drew nothing — the
// cut door is its own section and refuses the box projection (G207,
// markings on paintwork only), and the flank forward of ~1.6 m on the
// stock build is door. The rear fuselage under the registration's letters
// takes it, which is also where a real aeroplane wears its placard line.
// WS-071 (the user: "they have too much spacing between them"): the gap 15 mm (was a quarter of a roundel, 30 mm);
// the decal block's stkGap sets it
const STICKER_PLACE = { sL: 1.70, sC: -0.16, d: 0.12, gap: 0.015 };
const STICKER_PAGE = 6;          // 0 reg, 1-2 images, 3-5 the marking kit
// THE PLACES (G208.2, the user: "we should be able to choose where
// certification stickers are applied, and maybe move them manually a little
// (like the fuel tanks, default section + manual fine tuning)"). A place is
// a named default — station, height, which surfaces, which projection — and
// the decal block's `stkL`/`stkC` fine-tune off it in metres, the way a tank
// takes a bay and then an offset. The defaults are the stock build's; a
// long fuselage or a tall fin is what the fine tuning is for. `sL` is the
// strip's LEADING edge in the field frame (metres aft of the firewall; on
// the wing, metres from the centreline in plan) and `sC` its centre height
// (metres from the waist; on the wing, metres fore and aft in plan).
//
// THE FUSELAGE PLACES ARE IN THE FIELD FRAME (metres aft of the firewall,
// above the waist — the frame a fuselage marking wraps in). THE FIN AND THE
// WING ARE NOT: the field on a flying surface is that surface's own rib and
// spar metres, so those two places use the BOX projections (`side`: along
// and up in the craft frame; `plan`: lateral and along) and take their
// station from LANDMARKS measured off the aeroplane on the stand — the fin's
// top, the wing's upper surface near the root — so the default lands on the
// surface for a long fuselage as much as for the stock one (measured
// 2026-09-07: fixed stations put the fin's strip in the air). Without a
// scene to measure (a core-only build) the stock build's numbers stand in.
const STICKER_PLACES = [
  { id: 'aft',  name: 'rear fuselage, under the registration',
    sL: 1.70, sC: -0.16, on: { body: 1 }, mode: 'field' },
  { id: 'cab',  name: 'cabin side, under the window',
    sL: 0.95, sC: -0.13, on: { body: 1 }, mode: 'field' },
  { id: 'nose', name: 'the nose, behind the cowl',
    sL: 0.15, sC: 0.10, on: { body: 1 }, mode: 'field' },
  { id: 'fin',  name: 'the fin',
    land: 'fin', sL: 5.20, sC: 1.20, on: { tail: 1 }, mode: 'side' },
  { id: 'wing', name: 'the wing, near the root',
    land: 'wing', sL: 0.90, sC: 0.30, on: { wing: 1 }, mode: 'plan' },
];
// THE MASTER'S PLACES (WS-071): the five, and a sixth - IN THE STICKER ROW, its first cell (the default): the master is a
// sticker like the others, told apart by its coloured wings, and it goes where the row goes (one fit, never clipped)
const STICKER_MASTER_PLACES = STICKER_PLACES.concat([
  { id: 'row', name: 'in the sticker row, first', row: 1, sL: 0, sC: 0, on: { tail: 1 }, mode: 'side' }]);
const STICKER_MASTER_ROW = STICKER_MASTER_PLACES.length - 1;
// THE BLOCK (WS-071): n cells in `rows` rows (cols = ceil(n / rows)), a cell `d`, `gap` between two
function stickerLayout(n, d, gap, rows) {
  n = Math.max(1, n | 0); rows = Math.max(1, Math.min(3, rows | 0 || 1));
  const cols = Math.ceil(n / rows); rows = Math.ceil(n / cols);
  return { n, rows, cols, w: cols * d + (cols - 1) * gap, h: rows * d + (rows - 1) * gap };
}
const stickerStripW = (d, n, gap) => { d = d || STICKER_PLACE.d;
  return stickerLayout(n || STICKER_ORDER.length, d, gap != null ? gap : d * STICKER_PLACE.gap / STICKER_PLACE.d, 1).w; };
// the two vinyls' keys in the decal block: the strip's and the master's
const STICKER_KEYS = {
  strip:  { on: 'stkOn', place: 'stkPlace', L: 'stkL', C: 'stkC', size: 'stkSize', rot: 'stkRot', gap: 'stkGap', rows: 'stkRows',
            d: STICKER_PLACE.d, max: 0.5, places: STICKER_PLACES },
  master: { on: 'mstOn', place: 'mstPlace', L: 'mstL', C: 'mstC', size: 'mstSize', rot: 'mstRot',
            d: STICKER_MASTER.d, max: 0.6, places: STICKER_MASTER_PLACES },
};

// THE LANDMARKS, off the fielded skin mesh the editor's scene holds (the
// same mesh decReframe reads), in the craft frame: along runs aft (-z), up
// is y, lateral is x. Cached per mesh; a rebuild makes a new mesh.
let stickerLandCache = null;
function stickerLandmarks() {
  try {
    const S = (typeof window !== 'undefined') && window.CAGE_UI_SCENE;
    const T3 = (typeof THREE !== 'undefined') ? THREE : (typeof window !== 'undefined' && window.THREE);
    if (!S || !T3 || !T3.Matrix4) return null;
    // EVERY fielded mesh — the skin is several (the fuselage, each wing, the
    // tail), and the first one alone told the fin it stood 0.32 m tall
    const meshes = [];
    S.traverse(o => { if (o.isMesh && o.geometry && o.geometry.attributes
                          && o.geometry.attributes.aStruct) meshes.push(o); });
    if (!meshes.length) return null;
    const key = meshes.map(m => m.uuid + ':' + m.geometry.attributes.position.count).join('|');
    if (stickerLandCache && stickerLandCache.key === key) return stickerLandCache;
    S.updateWorldMatrix(true, false);
    const inv = new T3.Matrix4().copy(S.matrixWorld).invert();
    const v = new T3.Vector3();
    let n = 0;
    for (const m of meshes) n += m.geometry.attributes.position.count;
    const X = new Float32Array(n), Y = new Float32Array(n), A = new Float32Array(n);
    let alongMax = -Infinity, k = 0;
    for (const m of meshes) {
      m.updateWorldMatrix(true, false);
      const toCraft = new T3.Matrix4().copy(inv).multiply(m.matrixWorld);
      const P = m.geometry.attributes.position;
      for (let i = 0; i < P.count; i++, k++) {
        v.fromBufferAttribute(P, i).applyMatrix4(toCraft);
        X[k] = v.x; Y[k] = v.y; A[k] = -v.z;
        if (A[k] > alongMax) alongMax = A[k];
      }
    }
    // the fin: the highest point in the last 1.2 m of the aeroplane, and the
    // fin's CHORD at the strip's own height (0.35 m under the top, ±0.08):
    // the leading edge sweeps, so the top's station is the tip's leading
    // corner and a strip hung off it sat in the air ahead of the fin
    // (measured: strip 1.10-1.67 along, fin 1.81-2.53 at that height)
    let finTop = -Infinity, finAlong = alongMax;
    for (let i = 0; i < n; i++) if (A[i] > alongMax - 1.2 && Y[i] > finTop) { finTop = Y[i]; finAlong = A[i]; }
    const yStrip = finTop - 0.35;
    let fa = Infinity, fb = -Infinity;
    for (let i = 0; i < n; i++)
      if (A[i] > alongMax - 1.6 && Y[i] > finTop - 0.6 && Math.abs(Y[i] - yStrip) < 0.08) {
        if (A[i] < fa) fa = A[i]; if (A[i] > fb) fb = A[i]; }
    const finBand = (fb > fa) ? [fa, fb] : null;
    // the wing: the upper surface where |lateral| is about 0.9 m — its
    // height, and the mean station of that surface
    let wingTop = -Infinity;
    for (let i = 0; i < n; i++) if (Math.abs(Math.abs(X[i]) - 0.9) < 0.1 && Y[i] > wingTop) wingTop = Y[i];
    let wa = 0, m = 0;
    for (let i = 0; i < n; i++)
      if (Math.abs(Math.abs(X[i]) - 0.9) < 0.1 && Y[i] > wingTop - 0.06) { wa += A[i]; m++; }
    stickerLandCache = Object.assign({ key, alongMax, finTop, finAlong, finBand,
                         wingTop, wingAlong: m ? wa / m : null }, stickerFinFaces(S, T3, inv, alongMax));
    return stickerLandCache;
  } catch (e) { return null; }
}

// THE FIN THAT TAKES A MARKING (WS-071, the user: "the leftmost one ... is clipped"; measured 30 Nov on the Chinook: the
// six-cell strip, 0.87 m, hung on a chord of 0.81 m, its first cell half past the leading edge; the Cessna's chord came
// out 6 mm wide - the vertices within 8 cm of one height, on a coarse fin, are the two ends of one rib). The faces a fin
// marking lands on: a material of the tail class (aeroskin's userData.aeroWing 2; headless userData.sec.cls) that takes
// markings (not aeroNoDec; headless sec.decOk), in the craft frame. chord(y) = where those faces' EDGES cross the height
// y, first and last along (null where no face reaches); top / bot = the faces' highest and lowest points; vis / run =
// what shows from the strip's side (stickerRaster, below).
function stickerMatTail(m) {
  const u = (m && m.userData) || {};
  if (u.sec) return +u.sec.cls === 2 && +u.sec.decOk > 0.25;
  return u.aeroskin === 1 && +u.aeroWing === 2 && !u.aeroNoDec;
}
// WHAT SHOWS FROM THE STRIP'S SIDE (the second cut, 30 Nov: a fuselage top read as a floor was wrong on 30 of 31 cards -
// the rudder is the body's class on most of them and stands above the fin, and a fin face inside the fuselage shows
// nothing): a raster of the +x side (the strip is painted one side, `one`), 1 cm pixels over the fin's box, where the
// FRONT surface (the largest x) wins - a pixel is the fin's when a fin marking face is the surface seen there, not the
// rudder, the fuselage, a hinge or a lamp in front of it. vis(along, up) answers it; covers = every other opaque face.
const STICKER_PX = 0.01;
function stickerRaster(fin, cover) {
  let a0 = Infinity, a1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const t of fin) for (let j = 0; j < 3; j++) { a0 = Math.min(a0, t[3 * j]); a1 = Math.max(a1, t[3 * j]); y0 = Math.min(y0, t[3 * j + 1]); y1 = Math.max(y1, t[3 * j + 1]); }
  a0 -= 0.05; a1 += 0.05; y0 -= 0.05; y1 += 0.05;
  const W = Math.max(1, Math.ceil((a1 - a0) / STICKER_PX)), H = Math.max(1, Math.ceil((y1 - y0) / STICKER_PX));
  const depth = new Float32Array(W * H).fill(-Infinity), own = new Uint8Array(W * H);
  const draw = (t, isFin) => {
    const ax = (t[0] - a0) / STICKER_PX, ay = (t[1] - y0) / STICKER_PX, bx = (t[3] - a0) / STICKER_PX, by = (t[4] - y0) / STICKER_PX, cx = (t[6] - a0) / STICKER_PX, cy = (t[7] - y0) / STICKER_PX;
    const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (Math.abs(den) < 1e-12) return;
    const i0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), i1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx)));
    const j0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), j1 = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy)));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = i + 0.5, py = j + 0.5;
      const w0 = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / den, w1 = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / den, w2 = 1 - w0 - w1;
      if (w0 < -1e-6 || w1 < -1e-6 || w2 < -1e-6) continue;
      const x = w0 * t[2] + w1 * t[5] + w2 * t[8], k = j * W + i;
      if (isFin ? x >= depth[k] - 1e-4 : x > depth[k]) { depth[k] = x; own[k] = isFin ? 1 : 0; }   // (a tie is the fin's: a face flush with it)
    }
  };
  for (const t of cover) draw(t, false);
  for (const t of fin) draw(t, true);
  const at = (i, j) => i >= 0 && j >= 0 && i < W && j < H && own[j * W + i] === 1;
  const vis = (a, y) => at(Math.floor((a - a0) / STICKER_PX), Math.floor((y - y0) / STICKER_PX));
  // ...and with its eight neighbours: a point a pixel's rounding cannot put off the fin
  const vis3 = (a, y) => { const i = Math.floor((a - a0) / STICKER_PX), j = Math.floor((y - y0) / STICKER_PX);
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (!at(i + di, j + dj)) return false; return true; };
  // the longest run of the fin's pixels on the row at height y: [first, last] along, or null
  const run = y => { const j = Math.floor((y - y0) / STICKER_PX); if (j < 0 || j >= H) return null;
    let best = null, s = -1;
    for (let i = 0; i <= W; i++) { const on = i < W && own[j * W + i] === 1;
      if (on && s < 0) s = i; if (!on && s >= 0) { if (!best || i - s > best[1] - best[0]) best = [s, i]; s = -1; } }
    return best ? [a0 + best[0] * STICKER_PX, a0 + best[1] * STICKER_PX] : null; };
  return { vis, vis3, run, y0, y1 };
}
function stickerFinFaces(S, T3, inv, alongMax) {
  const fin = [], other = [], v = new T3.Vector3();
  S.traverse(o => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    for (let q = o; q; q = q.parent) if (q.visible === false) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const tail = mats.map(stickerMatTail), opaque = mats.map(m => !!m && m.visible !== false && !(m.transparent && (m.opacity == null || m.opacity < 0.5)));
    if (!opaque.some(Boolean)) return;
    o.updateWorldMatrix(true, false);
    const M = new T3.Matrix4().copy(inv).multiply(o.matrixWorld), P = o.geometry.attributes.position, I = o.geometry.index;
    const N = I ? I.count : P.count;
    const groups = Array.isArray(o.material) && o.geometry.groups && o.geometry.groups.length ? o.geometry.groups : [{ start: 0, count: N, materialIndex: 0 }];
    for (const g of groups) {
      const mi = g.materialIndex || 0;
      if (!opaque[mi]) continue;
      for (let k = g.start; k + 2 < Math.min(N, g.start + g.count); k += 3) {
        const t = [];
        for (let j = 0; j < 3; j++) { v.fromBufferAttribute(P, I ? I.getX(k + j) : k + j).applyMatrix4(M); t.push(-v.z, v.y, v.x); }
        if (tail[mi]) fin.push(t);
        else if (Math.max(t[0], t[3], t[6]) > alongMax - 3) other.push(t);   // (the tail's neighbourhood: a cover)
      }
    }
  });
  if (!fin.length) return { finFaces: 0 };
  let top = -Infinity, bot = Infinity;
  for (const t of fin) for (let j = 0; j < 3; j++) { if (t[3 * j + 1] > top) top = t[3 * j + 1]; if (t[3 * j + 1] < bot) bot = t[3 * j + 1]; }
  const ras = stickerRaster(fin, other);
  const chord = y => {
    let a = Infinity, b = -Infinity;
    for (const t of fin) for (let j = 0; j < 3; j++) {
      const p = 3 * j, q = 3 * ((j + 1) % 3), y0 = t[p + 1], y1 = t[q + 1];
      if ((y0 - y) * (y1 - y) > 0 || y0 === y1) continue;
      const s = (y - y0) / (y1 - y0), al = t[p] + (t[q] - t[p]) * s;
      if (al < a) a = al; if (al > b) b = al;
    }
    return b > a ? [a, b] : null;
  };
  return { finFaces: fin.length, finTris: fin, coverTris: other, finTop2: top, finBot2: bot, chord, vis: ras.vis, vis3: ras.vis3, run: ras.run };
}
// the cells' centres of a block centred at (ca, cy) - rows from the top, a short last row centred (as the page draws)
function stickerCells(lay, d, gap, ca, cy) {
  const out = [];
  for (let j = 0; j < lay.n; j++) {
    const row = Math.floor(j / lay.cols), col = j % lay.cols, inRow = Math.min(lay.cols, lay.n - row * lay.cols);
    out.push([ca - lay.w / 2 + d / 2 + col * (d + gap) + (lay.cols - inRow) * (d + gap) / 2, cy + lay.h / 2 - d / 2 - row * (d + gap)]);
  }
  return out;
}
// THE MARKINGS ALREADY ON THE FIN (WS-071, the after-stills: the Chinook's registration C-ICHK is painted on its fin, and
// the first fitted block sat across its letters): every side-projected marking that lands on the tail - the
// registration, a text piece - as a box in the side frame (its turned rectangle's bounds); a cell keeps 2 cm clear of each
function stickerAvoid(fixed) {
  const out = [];
  for (const p of fixed || []) {
    // (letters and stuck-on marks only - sdf 1 the registration / a text piece, 2 a LIVERY-STICKERS mark; a kit layer is
    // paint, a sweep or a band the length of the aeroplane, and a sticker sits on paint)
    if (!p || p.mode !== 'side' || !p.on || !(p.on.tail || p.on.stab) || !(p.sdf === 1 || p.sdf === true || p.sdf === 2)) continue;
    if (p.page === STICKER_PAGE || p.page === STICKER_MASTER_PAGE) continue;
    // (THE INK, not the page - STICKERFIT 7 Dec: a registration's page is its glyph box over the share the glyphs fill, so
    // the Christen Eagle's 0.54 x 0.11 m letters read as a 0.77 m square over the whole fin and no cell was ever clear)
    const iw = p.ink ? p.ink[0] : p.w, ih = p.ink ? p.ink[1] : p.h;
    const c = Math.abs(Math.cos(p.rot || 0)), s = Math.abs(Math.sin(p.rot || 0)), hw = (iw || 0) / 2, hh = (ih || 0) / 2;
    const ex = hw * c + hh * s, ey = hw * s + hh * c;
    if (ex > 0 && ey > 0) out.push([(p.sL || 0) - ex, (p.sL || 0) + ex, (p.sC || 0) - ey, (p.sC || 0) + ey]);
  }
  return out;
}
// every cell clear on the fin's own pixels: the roundel's centre and three rings of twelve inside it (at 0.35, 0.7 and
// 0.95 of its radius), each with its neighbours (vis3), and a ring 1 cm past its edge (the vinyl's bleed); and 2 cm
// clear of every marking box in `avoid`
function stickerClear(L, cells, d, avoid) {
  const r = d / 2, V3 = L.vis3 || L.vis;
  for (const [a, y] of cells) {
    for (const b of avoid || []) {
      const qx = Math.max(b[0], Math.min(a, b[1])), qy = Math.max(b[2], Math.min(y, b[3]));
      if (Math.hypot(a - qx, y - qy) < r + 0.02) return false;
    }
    if (!V3(a, y)) return false;
    for (let i = 0; i < 12; i++) {
      const c = Math.cos(2 * Math.PI * i / 12), s = Math.sin(2 * Math.PI * i / 12);
      for (const k of [0.35, 0.7, 0.95]) if (!V3(a + k * r * c, y + k * r * s)) return false;
      if (!L.vis(a + (r + 0.01) * c, y + (r + 0.01) * s)) return false;
    }
  }
  return true;
}

// THE FIT (WS-071): the block of n cells on the fin - the highest height where the chord, read at the block's top, middle
// and bottom, holds it with a margin either side (a third of a cell); one row first, then two, then three (unless the
// decal block asks a number of rows); full size first, and smaller only when no layout fits at all. null: no fin faces
// With the raster (a measured scene): the block's centre row tried from the top down, centred on the longest run of fin
// pixels there, and taken when every cell is clear on the fin's pixels. Without it (a fin given as a chord alone), the
// chord read at the block's top, middle and bottom
function stickerFit(L, n, d, gap, rowsWant, avoid) {
  if (!L || typeof L.chord !== 'function' || !isFinite(L.finTop2)) return null;
  const tries = rowsWant ? [rowsWant] : [1, 2, 3];
  for (let s = 1; s > 0.5; s -= 0.1) {
    const dd = d * s, gg = gap * s, M = dd / 3;
    for (const r of tries) {
      const lay = stickerLayout(n, dd, gg, r);
      if (typeof L.vis === 'function') {
        for (let y = L.finTop2 - lay.h / 2; y - lay.h / 2 >= L.finBot2; y -= 0.01) {
          const ru = L.run(y);
          if (!ru || ru[1] - ru[0] < lay.w) continue;
          for (const off of [0, -0.03, 0.03, -0.06, 0.06]) {
            const ca = (ru[0] + ru[1]) / 2 + off;
            if (stickerClear(L, stickerCells(lay, dd, gg, ca, y), dd, avoid)) return Object.assign(lay, { d: dd, gap: gg, sL: ca, sC: y, scale: s });
          }
        }
        continue;
      }
      for (let y = L.finTop2 - M - lay.h / 2; y - lay.h / 2 >= L.finBot2 + M; y -= 0.01) {
        const c0 = L.chord(y + lay.h / 2), c1 = L.chord(y), c2 = L.chord(y - lay.h / 2);
        if (!c0 || !c1 || !c2) continue;
        const a = Math.max(c0[0], c1[0], c2[0]), b = Math.min(c0[1], c1[1], c2[1]);
        if (b - a >= lay.w + 2 * M) return Object.assign(lay, { d: dd, gap: gg, sL: (a + b) / 2, sC: y, scale: s });
      }
    }
  }
  return null;
}

// the placement the decal block asks for: the place's own station and
// height (measured when a landmark is available), the fine tuning, the size,
// the turn — resolved in one place so the editor's live DEC and the flown
// spec's merged decals read the same
// `kind` (A9): 'strip' (the default) or 'master' — the same arithmetic on
// the master's own keys, a single roundel wide
// `n` (WS-071): the cells the strip holds - only the stickers worn, packed (an empty cell no longer holds a place, so
// the first worn sticker is never pushed off the fin by a test not yet passed); default all six. The block: stkRows
// rows (0 = the fit's choice), stkGap between two. A master in the row resolves to { row: true } (drawn as the row's
// first cell, stickerStripPlacements)
function stickerResolve(D, L, kind, n, avoid) {
  D = D || {};
  const K = STICKER_KEYS[kind || 'strip'] || STICKER_KEYS.strip, master = K === STICKER_KEYS.master;
  if (D[K.on] != null && !D[K.on]) return null;
  const pi = Math.max(0, Math.min(K.places.length - 1, Math.round(D[K.place] != null && isFinite(+D[K.place]) ? +D[K.place] : (master ? STICKER_MASTER_ROW : 0))));
  let p = K.places[pi];
  if (p.row) return { row: true, place: p.id };
  // NO FIN TO HOLD IT (STICKERFIT 7 Dec: the Lazair's V hung down, the Risen's V - a measured scene with no fin faces): the
  // fin's strip goes on the rear fuselage, under the registration, never hung in the air off a fin that is not there
  if (p.land === 'fin' && L && L.finFaces === 0) p = K.places.find(q => q.id === 'aft') || p;
  let d = Math.max(0.03, Math.min(K.max, +D[K.size] || K.d));
  const cells = master ? 1 : Math.max(1, n || STICKER_ORDER.length);
  let gap = master ? 0 : Math.max(0, Math.min(0.1, D[K.gap] != null && isFinite(+D[K.gap]) ? +D[K.gap] : d * STICKER_PLACE.gap / STICKER_PLACE.d));
  const rowsWant = master ? 1 : Math.max(0, Math.min(3, Math.round(+D[K.rows] || 0)));
  let lay = stickerLayout(cells, d, gap, rowsWant || 1);
  // THE FIN, MEASURED (WS-071): the block fitted on the faces that take the marking
  const fit = p.land === 'fin' && L ? stickerFit(L, cells, d, gap, rowsWant, avoid) : null;
  if (fit) {
    d = fit.d; gap = fit.gap; lay = fit;
    return { d, gap, rows: lay.rows, cols: lay.cols, n: cells, w: lay.w, h: lay.h, fit: true, scale: fit.scale,
             sL: fit.sL + (+D[K.L] || 0), sC: fit.sC + (+D[K.C] || 0),
             rot: +D[K.rot] || 0, on: p.on, mode: p.mode, place: p.id };
  }
  const w = lay.w;
  let sL = p.sL, sC = p.sC;
  if (p.land === 'fin' && L && isFinite(L.finTop)) {
    // centred on the fin's chord at the strip's height, 0.35 m under the
    // top; without a measured chord, hung 0.45 m short of the top's station
    sC = L.finTop - 0.35;
    sL = (L.finBand && L.finBand[1] > L.finBand[0])
       ? (L.finBand[0] + L.finBand[1]) / 2 - w / 2
       : L.finAlong - 0.45 - w;
  } else if (p.land === 'wing' && L && L.wingAlong != null) {
    // across the span from 0.9 m out, on the wing's chord station
    sL = 0.90; sC = L.wingAlong;
  }
  return { d, gap, rows: lay.rows, cols: lay.cols, n: cells, w, h: lay.h, fit: false,
           sL: sL + (+D[K.L] || 0) + w / 2, sC: sC + (+D[K.C] || 0),
           rot: +D[K.rot] || 0, on: p.on, mode: p.mode, place: p.id };
}

// ---- ONE ROUNDEL ------------------------------------------------------
// g: a 2d context already transformed so that (cx, cy, r) are in the units
// the caller wants (metres on the atlas, pixels on a thumbnail). `o.small`
// drops the lettering, for a thumbnail too small to carry it. Everything
// here is guarded for the smoke test's stub context (no measureText).
function stickerRoundel(g, cx, cy, r, o) {
  o = o || {};
  const ink = o.ink || STICKER_INK, ground = o.ground || STICKER_GROUND;
  g.save();
  g.translate(cx, cy);
  // the vinyl: cream disc with a soft rim shadow, a dark ring, a hairline
  g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2);
  g.fillStyle = ground; g.fill();
  g.lineWidth = r * 0.035; g.strokeStyle = STICKER_RIM; g.stroke();
  g.beginPath(); g.arc(0, 0, r * 0.90, 0, Math.PI * 2);
  g.lineWidth = r * 0.09; g.strokeStyle = ink; g.stroke();
  g.beginPath(); g.arc(0, 0, r * 0.64, 0, Math.PI * 2);
  g.lineWidth = r * 0.02; g.strokeStyle = ink; g.stroke();
  if (o.dim) { g.globalAlpha = 0.35; }
  // the emblem, in a unit box of r * 0.48
  g.save();
  g.scale(r * 0.48, r * 0.48);
  // WS-071: the master's one coloured logo (o.accent), every other emblem in the ink
  g.lineWidth = 0.09; g.strokeStyle = o.accent || ink; g.fillStyle = o.accent || ink;
  g.lineCap = 'round'; g.lineJoin = 'round';
  stickerEmblem(g, o.emblem || 'balance');
  g.restore();
  if (!o.small) {
    // lettering round the rim: the test round the top, the bench round the
    // bottom, the date under the emblem
    const fs = r * 0.155;
    g.fillStyle = ink;
    g.font = '700 ' + fs + 'px "IBM Plex Sans", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    stickerArcText(g, String(o.title || ''), r * 0.77, -Math.PI / 2, fs, true);
    g.font = '500 ' + (fs * 0.82) + 'px "IBM Plex Sans", sans-serif';
    stickerArcText(g, String(o.ring || ((typeof GAME_NAMES !== 'undefined' && GAME_NAMES.game ? String(GAME_NAMES.game).toUpperCase() + ' · ' : '') + 'ENGINEERING BENCH')), r * 0.77, Math.PI / 2, fs * 0.82, false);
    if (o.sub) {
      // the master's registration, above the date
      g.font = '700 ' + (r * 0.15) + 'px "IBM Plex Mono", monospace';
      g.fillText(String(o.sub), 0, r * 0.40);
    }
    if (o.date) {
      g.font = '600 ' + (r * 0.13) + 'px "IBM Plex Mono", monospace';
      g.fillText(String(o.date), 0, o.sub ? r * 0.56 : r * 0.50);
    }
  }
  g.restore();
}

// text along an arc of radius R centred on angle `at` (radians, -PI/2 is
// the top). `up` = the glyphs stand on the arc (read clockwise round the
// top); false = they hang under it (read round the bottom, still upright).
function stickerArcText(g, text, R, at, fs, up) {
  let widths = [];
  let total = 0;
  for (const ch of text) {
    let w = fs * 0.6;
    try { const m = g.measureText(ch); if (m && isFinite(m.width)) w = m.width; } catch (e) {}
    widths.push(w); total += w;
  }
  const gap = fs * 0.12;
  total += gap * Math.max(0, text.length - 1);
  // angle per unit length on the arc
  const k = 1 / Math.max(1e-6, R);
  let a = at - (up ? 1 : -1) * total * k / 2;
  let i = 0;
  for (const ch of text) {
    const w = widths[i++];
    const mid = a + (up ? 1 : -1) * w * k / 2;
    // rotate to the glyph's bearing, step out to the arc, then turn the
    // glyph upright: +90° when it stands on the arc (the top), -90° when it
    // hangs under it (the bottom) — both read left to right on screen
    g.save();
    g.rotate(mid);
    g.translate(R, 0);
    g.rotate(up ? Math.PI / 2 : -Math.PI / 2);
    g.fillText(ch, 0, 0);
    g.restore();
    a += (up ? 1 : -1) * (w + gap) * k;
  }
}

// the emblems, each in a box from -1 to 1
function stickerEmblem(g, kind) {
  const P = () => g.beginPath();
  if (kind === 'balance') {
    // a beam on a fulcrum, two pans: the trim and the CG
    P(); g.moveTo(-0.95, -0.15); g.lineTo(0.95, -0.15); g.stroke();
    P(); g.moveTo(-0.22, 0.75); g.lineTo(0, -0.15); g.lineTo(0.22, 0.75); g.closePath(); g.fill();
    P(); g.moveTo(-0.75, -0.15); g.lineTo(-0.9, 0.25); g.lineTo(-0.6, 0.25); g.closePath(); g.stroke();
    P(); g.moveTo(0.75, -0.15); g.lineTo(0.6, 0.25); g.lineTo(0.9, 0.25); g.closePath(); g.stroke();
    P(); g.arc(0, -0.15, 0.09, 0, Math.PI * 2); g.fill();
  } else if (kind === 'sandbags') {
    // an aerofoil with three bags on it: the wing under load
    P(); g.moveTo(-0.95, 0.35); g.quadraticCurveTo(-0.3, -0.35, 0.95, 0.2);
    g.quadraticCurveTo(0.2, 0.45, -0.95, 0.35); g.closePath(); g.stroke();
    const bag = (x, y, w) => { P(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w, y - 0.32, x, y - 0.34);
      g.quadraticCurveTo(x + w, y - 0.32, x + w, y); g.closePath(); g.fill(); };
    bag(-0.42, -0.02, 0.2); bag(0.02, -0.16, 0.2); bag(0.46, -0.06, 0.2);
    // the arrow of the load
    P(); g.moveTo(0, -0.95); g.lineTo(0, -0.6); g.stroke();
    P(); g.moveTo(-0.14, -0.72); g.lineTo(0, -0.55); g.lineTo(0.14, -0.72); g.stroke();
  } else if (kind === 'mountain') {
    // two peaks and a sun: hot and high
    P(); g.moveTo(-1, 0.75); g.lineTo(-0.35, -0.35); g.lineTo(0.0, 0.2);
    g.lineTo(0.35, -0.6); g.lineTo(1, 0.75); g.closePath(); g.fill();
    P(); g.arc(-0.55, -0.55, 0.2, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      P(); g.moveTo(-0.55 + Math.cos(a) * 0.3, -0.55 + Math.sin(a) * 0.3);
      g.lineTo(-0.55 + Math.cos(a) * 0.42, -0.55 + Math.sin(a) * 0.42); g.stroke();
    }
  } else if (kind === 'float') {
    // a float in profile, bow to the left, on the step over two waves
    P(); g.moveTo(-0.95, -0.35); g.quadraticCurveTo(-0.6, -0.55, 0.2, -0.5); g.lineTo(0.9, -0.42);
    g.lineTo(0.9, -0.15); g.lineTo(0.1, -0.02); g.lineTo(0.1, 0.12); g.lineTo(-0.4, 0.12);
    g.quadraticCurveTo(-0.85, 0.1, -0.95, -0.35); g.closePath(); g.fill();
    // the strut up to the aeroplane
    P(); g.moveTo(-0.2, -0.5); g.lineTo(-0.2, -0.9); g.stroke();
    P(); g.moveTo(-0.55, -0.9); g.lineTo(0.55, -0.9); g.stroke();
    // the water: two waves under the step
    const wave = y => { P(); g.moveTo(-1, y); for (let x = -1; x <= 1.001; x += 0.25) g.quadraticCurveTo(x + 0.125, y - 0.12, x + 0.25, y); g.stroke(); };
    wave(0.45); wave(0.72);
  } else if (kind === 'circuit') {
    // the rectangular pattern, flown clockwise, with the aeroplane on the
    // downwind leg
    const r = 0.18;
    P(); g.moveTo(-0.85 + r, -0.55); g.lineTo(0.85 - r, -0.55); g.arcTo(0.85, -0.55, 0.85, -0.55 + r, r);
    g.lineTo(0.85, 0.55 - r); g.arcTo(0.85, 0.55, 0.85 - r, 0.55, r);
    g.lineTo(-0.85 + r, 0.55); g.arcTo(-0.85, 0.55, -0.85, 0.55 - r, r);
    g.lineTo(-0.85, -0.55 + r); g.arcTo(-0.85, -0.55, -0.85 + r, -0.55, r);
    g.closePath(); g.stroke();
    // the runway on the bottom leg
    g.lineWidth = 0.2; P(); g.moveTo(-0.45, 0.55); g.lineTo(0.45, 0.55); g.stroke();
    g.lineWidth = 0.09;
    // the arrow head on the top leg
    P(); g.moveTo(0.1, -0.72); g.lineTo(0.32, -0.55); g.lineTo(0.1, -0.38); g.closePath(); g.fill();
    // a small aeroplane in the middle: fuselage, wing, tail
    P(); g.moveTo(0, -0.2); g.lineTo(0, 0.28); g.stroke();
    P(); g.moveTo(-0.34, -0.02); g.lineTo(0.34, -0.02); g.stroke();
    P(); g.moveTo(-0.13, 0.24); g.lineTo(0.13, 0.24); g.stroke();
  } else if (kind === 'windsock') {
    // a mast with the sock streaming to the right: the crosswind card
    P(); g.moveTo(-0.75, 0.95); g.lineTo(-0.75, -0.75); g.stroke();
    P(); g.moveTo(-0.75, -0.75); g.lineTo(0.85, -0.45); g.lineTo(0.85, -0.05); g.lineTo(-0.75, -0.25); g.closePath(); g.fill();
    // the stripes, cut out of the sock
    g.save(); g.globalCompositeOperation = 'destination-out';
    for (const x of [-0.35, 0.2]) { P(); g.moveTo(x, -0.75 + (x + 0.75) * 0.1875 - 0.02); g.lineTo(x + 0.2, -0.75 + (x + 0.95) * 0.1875 - 0.02);
      g.lineTo(x + 0.2, -0.25 + (x + 0.95) * 0.1875 - 0.03); g.lineTo(x, -0.25 + (x + 0.75) * 0.1875 - 0.03); g.closePath(); g.fill(); }
    g.restore();
    // the wind
    for (const y of [0.35, 0.6]) { P(); g.moveTo(-0.3, y); g.lineTo(0.6, y); g.stroke(); }
  } else if (kind === 'wings') {
    // a pair of wings about a hub: the master's emblem
    P(); g.arc(0, 0.05, 0.16, 0, Math.PI * 2); g.fill();
    for (const sgn of [-1, 1]) {
      P(); g.moveTo(sgn * 0.18, -0.02);
      g.quadraticCurveTo(sgn * 0.55, -0.55, sgn * 0.98, -0.30);
      g.quadraticCurveTo(sgn * 0.75, -0.05, sgn * 0.62, 0.02);
      g.quadraticCurveTo(sgn * 0.78, 0.12, sgn * 0.85, 0.18);
      g.quadraticCurveTo(sgn * 0.55, 0.22, sgn * 0.45, 0.16);
      g.quadraticCurveTo(sgn * 0.5, 0.3, sgn * 0.52, 0.36);
      g.quadraticCurveTo(sgn * 0.3, 0.3, sgn * 0.18, 0.12); g.closePath(); g.fill();
    }
    P(); g.moveTo(-0.16, 0.36); g.lineTo(0.16, 0.36); g.lineTo(0, 0.7); g.closePath(); g.fill();
  }
}

// ---- THE STRIP ON THE ATLAS -------------------------------------------
// `certs`: [{id, when}] awarded, in any order. Draws page 6 when the recipe
// changed and returns the ONE placement, or [] when nothing is awarded.
let stickerSig = null, stickerPlacement = null;
// `D` is the decal block (the editor's live DEC, or the flown spec's merged
// decals) — the place, the fine tuning, the size and the turn come from it.
// Returns the strip's placement and, when the whole certificate is held,
// the master's (A9) — two vinyls, two pages, one list.
function stickerPlacements(THREE, D, fixed) {
  const out = stickerStripPlacements(THREE, D, fixed);
  const m = stickerMasterPlacement(THREE, D);
  return m ? out.concat([m]) : out;
}
function stickerStripPlacements(THREE, D, fixed) {
  const A = (typeof window !== 'undefined') ? window.AEROSKIN : null;
  const st = (typeof window !== 'undefined' && typeof window.BENCH_STATE === 'function')
           ? window.BENCH_STATE() : null;
  const certs = (st && st.certs) || [];
  const by = {};
  for (const c of certs) if (c && c.id) by[c.id] = c;
  // WS-071: THE CELLS ARE THE STICKERS WORN, PACKED, in the bench's order - and the master first when it rides in the row
  // (its default place: the whole certificate held, the master shown)
  const ids = STICKER_ORDER.filter(id => by[id]);
  const Rm = STICKER_MASTER_ON && st && st.passed ? stickerResolve(D, null, 'master') : null;
  const masterIn = !!(Rm && Rm.row);
  const reg = masterIn ? ((D && D.reg) || stickerReg()) : '', mWhen = masterIn ? stickerMasterDate(st) : '';
  const list = (masterIn ? ['master'] : []).concat(ids);
  if (!ids.length && !masterIn) { stickerSig = null; return []; }
  const R = stickerResolve(D, stickerLandmarks(), 'strip', list.length, stickerAvoid(fixed));
  if (!R) { stickerSig = null; return []; }
  const cells = list.map(id => id === 'master' ? 'master@' + reg + '@' + mWhen : id + '@' + (by[id].when || ''));
  // the page's drawing depends on the cells and the block (drawn in metres);
  // the placement is cheap and rebuilt every call
  const sig = cells.join('|') + '|' + [R.d, R.gap, R.rows, R.cols].join(',');
  const w = R.w, h = R.h;
  // ONE SIDE, AND ONE BOOM (2026-09-11): a certification strip is a vinyl
  // applied once, not a projection through the aeroplane. `one` is the
  // shader's own gate (position picks the boom, normal picks the face) and
  // costs nothing on a place that is already single-sided by geometry.
  const place = { page: STICKER_PAGE, sL: R.sL, sC: R.sC, w, h, rot: R.rot,
                  rough: -0.08, on: R.on, mode: R.mode, one: 1 };
  if (sig === stickerSig && stickerPlacement) { stickerPlacement = place; return [place]; }
  if (!A || !A.aeroAtlas) return [];
  try {
    const t = A.aeroAtlas(THREE), cv = t.image;
    const N = A.AERO_ATLAS_N || 4, PX = cv.width || 4096, P = PX / N;
    const px = (STICKER_PAGE % N) * P, py = Math.floor(STICKER_PAGE / N) * P;
    const g = cv.getContext('2d');
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(px, py, P, P);
    g.beginPath(); g.rect(px, py, P, P); g.clip();
    // metres on the page: x from 0 (left, forward) to w, y from 0 (top) to h
    g.setTransform(P / w, 0, 0, P / h, px, py);
    // the block: row by row, a short last row centred
    list.forEach((id, j) => {
      const row = Math.floor(j / R.cols), col = j % R.cols, inRow = Math.min(R.cols, list.length - row * R.cols);
      const cx = R.d / 2 + col * (R.d + R.gap) + (R.cols - inRow) * (R.d + R.gap) / 2, cy = R.d / 2 + row * (R.d + R.gap);
      if (id === 'master')
        stickerRoundel(g, cx, cy, R.d / 2 * 0.98, { title: STICKER_MASTER.title, ring: STICKER_MASTER.ring, emblem: STICKER_MASTER.emblem,
          accent: STICKER_MASTER.accent, sub: reg || '', date: mWhen || '' });
      else { const M = STICKER_META[id]; stickerRoundel(g, cx, cy, R.d / 2 * 0.98, { title: M.title, emblem: M.emblem, date: by[id].when || '' }); }
    });
    g.restore();
    // the bleed scales with the page like the kit's (3 px at the 256 px
    // reference page, 12 at today's 1024): a fixed 3 px on a 4096 atlas is a
    // hairline the mip chain averages against black
    stickerDilate(g, px, py, P, P, Math.max(3, Math.round(3 * P / 256)));
    t.needsUpdate = true;
  } catch (e) {
    console.error('stickers:', e);
    return [];
  }
  stickerSig = sig; stickerPlacement = place;
  return [place];
}

// THE MASTER'S PAGE (A9). The recipe is the registration, the date of the
// last gating certificate and the size; drawn on page 7 when it changed.
let masterSig = null;
function stickerMasterDate(st) {
  const gate = { shake: 1, load: 1, flight: 1 };
  let d = '';
  for (const c of (st && st.certs) || []) if (c && gate[c.id] && c.when && c.when > d) d = c.when;
  return d;
}
function stickerMasterPlacement(THREE, D) {
  const A = (typeof window !== 'undefined') ? window.AEROSKIN : null;
  const st = (typeof window !== 'undefined' && typeof window.BENCH_STATE === 'function')
           ? window.BENCH_STATE() : null;
  if (!STICKER_MASTER_ON || !st || !st.passed) { masterSig = null; return null; }   // (USER 6 Dec: the master retired)
  const R = stickerResolve(D, stickerLandmarks(), 'master');
  if (!R || R.row) { masterSig = null; return null; }   // (WS-071: in the row, the strip draws it)
  const reg = (D && D.reg) || stickerReg();
  const when = stickerMasterDate(st);
  const sig = reg + '|' + when + '|' + R.d;
  const place = { page: STICKER_MASTER_PAGE, sL: R.sL, sC: R.sC, w: R.w, h: R.h, rot: R.rot,
                  rough: -0.08, on: R.on, mode: R.mode, one: 1 };
  if (sig === masterSig) return place;
  if (!A || !A.aeroAtlas) return null;
  try {
    const t = A.aeroAtlas(THREE), cv = t.image;
    const N = A.AERO_ATLAS_N || 4, PX = cv.width || 4096, P = PX / N;
    const px = (STICKER_MASTER_PAGE % N) * P, py = Math.floor(STICKER_MASTER_PAGE / N) * P;
    const g = cv.getContext('2d');
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(px, py, P, P);
    g.beginPath(); g.rect(px, py, P, P); g.clip();
    g.setTransform(P / R.w, 0, 0, P / R.h, px, py);
    stickerRoundel(g, R.d / 2, R.d / 2, R.d / 2 * 0.98,
      { title: STICKER_MASTER.title, ring: STICKER_MASTER.ring, emblem: STICKER_MASTER.emblem, accent: STICKER_MASTER.accent,
        sub: reg || '', date: when || '' });
    g.restore();
    stickerDilate(g, px, py, P, P, Math.max(3, Math.round(3 * P / 256)));
    t.needsUpdate = true;
  } catch (e) {
    console.error('master sticker:', e);
    return null;
  }
  masterSig = sig;
  return place;
}
// the registration the master carries: the spec's own meta (aeroskin's
// decal block carries it as `reg` once built; the shelf spec always does)
function stickerReg() {
  try {
    const G = (typeof window !== 'undefined') && window.GARAGE_SPEC;
    const sp = G && typeof G.get === 'function' ? G.get() : null;
    return (sp && sp.meta && sp.meta.reg) || '';
  } catch (e) { return ''; }
}

// bleed the opaque pixels' colour into their transparent neighbours, so the
// bilinear sample at a roundel's edge never mixes in the atlas's black
function stickerDilate(g, x, y, w, h, rounds) {
  let im;
  try { im = g.getImageData(x, y, w, h); } catch (e) { return; }
  const d = im.data, W = w;
  for (let r = 0; r < rounds; r++) {
    const src = new Uint8ClampedArray(d);
    for (let j = 1; j < h - 1; j++) for (let i = 1; i < W - 1; i++) {
      const o = (j * W + i) * 4;
      if (src[o + 3] !== 0) continue;
      for (const q of [o - 4, o + 4, o - W * 4, o + W * 4]) {
        if (src[q + 3] !== 0) { d[o] = src[q]; d[o + 1] = src[q + 1]; d[o + 2] = src[q + 2]; break; }
      }
    }
  }
  g.putImageData(im, x, y);
}

// the bench calls this when a certificate is awarded or withdrawn: the strip
// is rebuilt on the next decal pass, which the editor is asked for now
// TANK-LOOP (PERF-LEAD 2 Dec, the user's DC-3 on the phone: "the plane recomputes CONSTANTLY"): ONLY A STRIP THAT CHANGED
// IS DRAWN AGAIN. The bench calls this on every result it settles or supersedes - a quiet re-check settles each of its
// checks - and redecal is the editor's decal pass AND its draw: CAGE_ON_BUILD each time (BENCH_DIRTY, a garage commit).
// One drag after a bench run: 6 of the 9 builds that followed with no hand were these, the stickers the same before and
// after. What the vinyls say - each certificate's id and date in the strip's order, the master's date and the
// registration - is the refresh's key; the same key: nothing to draw
let refreshKey = null;
function stickerKeyNow() {
  try {
    const st = (typeof window !== 'undefined' && typeof window.BENCH_STATE === 'function') ? window.BENCH_STATE() : null;
    const by = {}; for (const c of (st && st.certs) || []) if (c && c.id) by[c.id] = c;
    return STICKER_ORDER.map(id => by[id] ? (id + '@' + (by[id].when || '')) : '-').join('|') +
      '#' + (STICKER_MASTER_ON && st && st.passed ? stickerMasterDate(st) + '|' + stickerReg() : '-');
  } catch (e) { return null; }
}
function stickerRefresh() {
  const k = stickerKeyNow();
  if (k != null && k === refreshKey) return;
  refreshKey = k;
  stickerSig = null; masterSig = null;
  try {
    if (typeof window !== 'undefined' && window.CAGE_UI && window.CAGE_UI.redecal)
      window.CAGE_UI.redecal();
  } catch (e) {}
}

if (typeof window !== 'undefined') {
  window.STICKERS = { ORDER: STICKER_ORDER, META: STICKER_META, PLACE: STICKER_PLACE,
                      PLACES: STICKER_PLACES, PAGE: STICKER_PAGE, roundel: stickerRoundel,
                      MASTER: STICKER_MASTER, MASTER_PAGE: STICKER_MASTER_PAGE,
                      masterDate: stickerMasterDate,
                      placements: stickerPlacements, resolve: stickerResolve,
                      landmarks: stickerLandmarks, MASTER_PLACES: STICKER_MASTER_PLACES, layout: stickerLayout, fit: stickerFit,
                      refresh: stickerRefresh, stripW: stickerStripW };
  window.AERO_EXTRA_DECALS = (THREE, D, fixed) => stickerPlacements(THREE, D, fixed);
}
if (typeof module !== 'undefined' && module.exports)
  module.exports = { STICKER_ORDER, STICKER_META, STICKER_PLACE, STICKER_PLACES,
                     STICKER_PAGE, STICKER_MASTER, STICKER_MASTER_PAGE, STICKER_KEYS,
                     stickerRoundel, stickerArcText, stickerEmblem, stickerMasterDate,
                     stickerStripW, stickerResolve, stickerPlacements, stickerDilate,
                     STICKER_MASTER_PLACES, STICKER_MASTER_ROW, stickerLayout, stickerFit, stickerLandmarks, stickerFinFaces, stickerAvoid };
