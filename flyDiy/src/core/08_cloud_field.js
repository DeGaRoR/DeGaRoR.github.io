// ============================================================
// THE CLOUD FIELD (CLOUDS C1, 2026-09-15) — the weather map, the height
// profiles, the layer, the column. Pure: no THREE, no Date, node-runnable.
//
// One field, every consumer derived (futureDesigns/CLOUDS-2026-09-15.md §3):
// the GPU march (clouds.js) samples THIS map as a texture and applies THIS
// profile in GLSL; the shadow (C3) integrates the column; the eye's white-out
// (C4) reads the density here. Everything is a pure function of (seed, the
// day's cover and type, the drift the wind and the clock give) so gates and
// screenshots reproduce.
//
// THE WEATHER MAP: N x N texels tiling over SPAN metres, RGBA =
//   R coverage   0..1 — the fraction of the column the cloud fills, 0 = clear
//   G height     0.5..1 — the column's own top as a fraction of the layer's
//   B lumpiness  0..1 — a second noise the GLSL uses to vary the profile
//   A rain       0..1 - the column's rain POTENTIAL (RAIN, 16 Nov 2026): where this deck rains when the day rains.
//                The day's d.rain multiplies it at use (CLOUD_FIELD.rainAt, the march's uniform), so the map stays a
//                pure function of (seed, cover, type): a dry day is bit-identical, a rain change never re-fits the map
// The coverage's threshold is the (1 − cover) QUANTILE of the noise, so the
// covered fraction of the map IS the day's cloudCover — exactly, not by eye
// (GATE CLOUD holds it within 5 % after the soft edge).
//
// THE PROFILE (Schneider 2015): a column fills between a rounded bottom and a
// top that the map's height channel sets; stratus flat and thin, cumulus
// tall with a domed top, cumulonimbus taller still. h is the height in the
// layer as a fraction of its thickness, hs the column's height scale.
// ============================================================
var CLOUD_FIELD = (function () {
  'use strict';
  const SPAN = 40000;                     // m, the map's tile
  const N_DEFAULT = 256;
  // the types: thickness (m), the profile's bottom / top fractions, the map's base frequency (cells per tile),
  // the map's soft edge (width), the columns' least height (hsMin), and - A6, 2026-09-20 - how much the
  // noise ERODES the column (erode: the worley fbm's share subtracted from the base noise - a stratus is a
  // sheet the noise barely touches, a cumulus is carved to half its column), the base noise's PERIOD (m: the
  // cells' size - a cumulus 1.5 km across, an altocumulus 600 m), and `alt`: the base an UPPER DECK takes when
  // none is given (the first layer's base is always the dewpoint's)
  const TYPES = Object.freeze({
    // top: where the column's fill starts to fall toward its own top (hs) - a cumulus keeps its density
    // to near the top (a domed, sharp cap, C2's eye); a stratus fades over half its depth
    st: Object.freeze({ label: 'stratus',       thick: 300,  bot: 0.05, top: 0.50, freq: 2,  width: 0.45, hsMin: 0.7, erode: 0.12, period: 9000,  alt: 400 }),
    sc: Object.freeze({ label: 'stratocumulus', thick: 700,  bot: 0.06, top: 0.70, freq: 4,  width: 0.35, hsMin: 0.6, erode: 0.30, period: 4000,  alt: 1500 }),
    cu: Object.freeze({ label: 'cumulus',       thick: 1500, bot: 0.08, top: 0.82, freq: 6,  width: 0.30, hsMin: 0.5, erode: 0.50, period: 6000,  alt: 1200 }),
    // FAIR-WEATHER CUMULUS (cumulus humilis, 2026-09-23, the user: "small, elegant summer clouds, well split, a great sky
    // for flying"): the cumulus' profile, but many small cells (16 a tile: ~2.5 km apart) and a shallow column
    cuh: Object.freeze({ label: 'fair-weather cumulus', thick: 800, bot: 0.10, top: 0.80, freq: 16, width: 0.30, hsMin: 0.55, erode: 0.45, period: 2500, alt: 1200 }),
    cb: Object.freeze({ label: 'cumulonimbus',  thick: 4000, bot: 0.06, top: 0.88, freq: 3,  width: 0.30, hsMin: 0.6, erode: 0.50, period: 8000,  alt: 1000 }),
    ac: Object.freeze({ label: 'altocumulus',   thick: 500,  bot: 0.10, top: 0.65, freq: 10, width: 0.40, hsMin: 0.7, erode: 0.35, period: 2500,  alt: 3500 }),
    as: Object.freeze({ label: 'altostratus',   thick: 1200, bot: 0.05, top: 0.55, freq: 2,  width: 0.50, hsMin: 0.7, erode: 0.10, period: 12000, alt: 4000 }),
  });
  const TYPE_ORDER = ['st', 'sc', 'cuh', 'cu', 'cb', 'ac', 'as'];
  const MAX_LAYERS = 3;                   // the low deck + two upper decks (the cirrus veil is the dome's, not a layer)
  const LAYER_GAP = 150;                  // m of clear air between one deck's top and the next one's base
  const typeOf = t => TYPES[t] ? t : 'cu';
  // RAIN (16 Nov 2026; the user: "a proper, very optimized job"; RAIN-STUDY-2026-11-16 section 3.0): which decks rain and how.
  //   'conv' (cu, cb): the dense, tall columns rain (Nubis: "high densities precipitate") - smoothstep(lo, hi, coverage x height)
  //   'strat' (st, sc, as): broad, even rain under the sheet - the coverage x k (st a drizzle, sc light)
  //   cuh (fair-weather cumulus) and ac never rain
  const RAIN_OF = Object.freeze({ st: { k: 0.6 }, sc: { k: 0.8 }, as: { k: 1 }, cu: { lo: 0.45, hi: 0.85 }, cb: { lo: 0.3, hi: 0.7 } });
  function rainPotential(type, c, h) {
    const R = RAIN_OF[type]; if (!R || !(c > 0)) return 0;
    return R.k != null ? R.k * c : smooth(R.lo, R.hi, c * h);
  }
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  // ---- a tileable value noise on an integer lattice, seeded --------------
  function hash(ix, iz, seed) {
    let h = (ix * 374761393 + iz * 668265263 + seed * 1274126177) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  // value noise at (u, v) in tile units [0,1) with F cells per tile (tiles by construction: the lattice wraps)
  function vnoise(u, v, F, seed) {
    const x = u * F, z = v * F, ix = Math.floor(x), iz = Math.floor(z);
    const fx = x - ix, fz = z - iz, sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
    const w = (a, b) => hash(((a % F) + F) % F, ((b % F) + F) % F, seed);
    const a = w(ix, iz), b = w(ix + 1, iz), c = w(ix, iz + 1), d = w(ix + 1, iz + 1);
    return (a + (b - a) * sx) + ((c + (d - c) * sx) - (a + (b - a) * sx)) * sz;
  }
  function fbm(u, v, F, seed, oct) {
    let s = 0, amp = 0.5, f = F, tot = 0;
    for (let i = 0; i < oct; i++) { s += amp * vnoise(u, v, f, seed + i * 7919); tot += amp; amp *= 0.5; f *= 2; }
    return s / tot;
  }

  // weatherMap({ seed, cover, type, N }) -> { N, span, data (Float32Array N*N*4), cover, type, seed, lo, hi }
  // o.cache: an object the caller keeps - the three noise fields and the sorted copy live there per (seed,
  // type, N), so a map at another COVER (the fit's six regenerations, A6) is a threshold pass, ~1 ms, not
  // the 17 ms of the noise; the output is the same to the bit (GATE CLOUD's determinism)
  // noiseRows(C, N, T, seed, j0, j1): the three noise fields' rows j0..j1-1 into C.n0 / h2 / l2 - the ONE text weatherMap and
  // weatherPrep both run, so a map from a prepared cache is the same to the bit as one made in a go
  function noiseRows(C, N, T, seed, j0, j1) {
    for (let j = j0; j < j1; j++) for (let i = 0; i < N; i++) { const k = j * N + i;
      C.n0[k] = fbm(i / N, j / N, T.freq, seed, 5); C.h2[k] = fbm(i / N, j / N, 3, seed + 101, 3); C.l2[k] = fbm(i / N, j / N, 8, seed + 202, 3); }
  }
  // weatherPrep({ seed, type, N, cache }, rows) -> true once o.cache holds the noise of (seed, type, N) (WS-635, Perf Lead's HP
  // profile 25 Dec: the three decks' noise was 3.6 s in ONE frame of the HP's loading). `rows` more rows per call, so a caller
  // slices it under the loading screen; the cache is filled only when whole (until then weatherMap makes its own, as before).
  // No clock here (GATE CLOUD): the caller times its slices
  function weatherPrep(o, rows) {
    o = o || {}; const C0 = o.cache; if (!C0) return true;
    const N = o.N || N_DEFAULT, seed = (o.seed | 0) || 1, type = typeOf(o.type), T = TYPES[type], ckey = seed + '|' + type + '|' + N;
    if (C0.key === ckey) return true;
    let P = C0.prep; if (!P || P.key !== ckey) P = C0.prep = { key: ckey, n0: new Float32Array(N * N), h2: new Float32Array(N * N), l2: new Float32Array(N * N), j: 0 };
    const j1 = Math.min(N, P.j + Math.max(1, rows | 0)); noiseRows(P, N, T, seed, P.j, j1); P.j = j1;
    if (j1 < N) return false;
    C0.prep = null;
    Object.assign(C0, { key: ckey, n0: P.n0, h2: P.h2, l2: P.l2, sorted: Float32Array.from(P.n0).sort() });
    return true;
  }
  function weatherMap(o) {
    o = o || {};
    const N = o.N || N_DEFAULT, seed = (o.seed | 0) || 1, cover = clamp(o.cover != null ? o.cover : 0.2, 0, 1), type = typeOf(o.type), T = TYPES[type];
    const data = new Float32Array(N * N * 4), ckey = seed + '|' + type + '|' + N;
    let C = o.cache && o.cache.key === ckey ? o.cache : null;
    if (!C) {
      C = { key: ckey, n0: new Float32Array(N * N), h2: new Float32Array(N * N), l2: new Float32Array(N * N) };
      noiseRows(C, N, T, seed, 0, N);
      C.sorted = Float32Array.from(C.n0).sort();
      if (o.cache) Object.assign(o.cache, C);
    }
    const n0 = C.n0, sorted = C.sorted;
    // the threshold: the (1 - cover) quantile of the noise - the covered fraction IS the cover
    const q = clamp(Math.round((1 - cover) * N * N), 0, N * N);
    const lo = cover <= 0 ? 2 : cover >= 1 ? -1 : sorted[Math.min(N * N - 1, q)];
    const hi = lo + T.width * (sorted[N * N - 1] - sorted[0]);
    for (let k = 0; k < N * N; k++) {
      const n = n0[k];
      const c = cover >= 1 ? 1 : cover <= 0 ? 0 : clamp((n - lo) / Math.max(1e-6, hi - lo), 0, 1);
      data[k * 4] = c;
      data[k * 4 + 1] = T.hsMin + (1 - T.hsMin) * clamp(0.6 * Math.sqrt(c) + 0.4 * C.h2[k], 0, 1);   // bigger columns stand taller
      data[k * 4 + 2] = C.l2[k];
      data[k * 4 + 3] = rainPotential(type, c, data[k * 4 + 1]);
    }
    return { N, span: SPAN, data, cover, type, seed, lo, hi };
  }
  // sample(map, x, z, [drift]) -> [coverage, height, lumpiness, wetness], bilinear, tiling; x z world metres
  function sample(map, x, z, drift, out) {
    const N = map.N, d = map.data, o = out || [0, 0, 0, 0];
    let u = (x + (drift ? drift[0] : 0)) / map.span, v = (z + (drift ? drift[1] : 0)) / map.span;
    u = (u - Math.floor(u)) * N - 0.5; v = (v - Math.floor(v)) * N - 0.5;
    const i0 = Math.floor(u), j0 = Math.floor(v), fu = u - i0, fv = v - j0;
    const ia = ((i0 % N) + N) % N, ib = (ia + 1) % N, ja = ((j0 % N) + N) % N, jb = (ja + 1) % N;
    for (let c = 0; c < 4; c++) {
      const a = d[(ja * N + ia) * 4 + c], b = d[(ja * N + ib) * 4 + c], e = d[(jb * N + ia) * 4 + c], f = d[(jb * N + ib) * 4 + c];
      o[c] = (a + (b - a) * fu) + ((e + (f - e) * fu) - (a + (b - a) * fu)) * fv;
    }
    return o;
  }
  // the covered fraction of the map (texels with any coverage)
  function coverFraction(map) { let n = 0; for (let k = 0; k < map.N * map.N; k++) if (map.data[k * 4] > 0) n++; return n / (map.N * map.N); }
  // profile(type, h, hs): the column's fill at height fraction h (0 the base, 1 the layer's top) for a column of height scale hs
  function profile(type, h, hs) {
    const T = TYPES[typeOf(type)], top = Math.max(0.05, hs || 1);
    if (h <= 0 || h >= top) return 0;
    return smooth(0, T.bot, h) * (1 - smooth(T.top * top, top, h));
  }
  // THE SKY YOU SEE IS THE EFFECTIVE ONE (WEATHER-FIXES F1, 2026-11-03). The low deck read the DECLARED cover and type,
  // so a front's overcast and its cumulonimbus (07_day cloudCoverEff / cloudTypeEff) reached the thermals, the breeze,
  // the mist's burn and the radio's words - and never the drawn sky. lowOf(day) is the low deck's { cover, type } as
  // the day has it NOW: the declared numbers when nothing moves them (bit-identical: a plain object or a day with no
  // front), else the effective ones, the cover in steps of LOW_EFF_STEP above the declared (the renderer re-thresholds
  // and re-fits its map on every cover change - clouds.js mapsFor - so a front's continuous ramp would re-fit every
  // few seconds; CLIMATE §10's "0.05 cover steps").
  const LOW_EFF_STEP = 0.05;
  function lowOf(day) {
    const decl = clamp(day && day.cloudCover != null ? +day.cloudCover : 0.2, 0, 1);
    const e = day && typeof day.cloudCoverEff === 'number' && isFinite(day.cloudCoverEff) ? clamp(day.cloudCoverEff, 0, 1) : decl;
    const cover = e === decl ? decl : clamp(decl + Math.round((e - decl) / LOW_EFF_STEP) * LOW_EFF_STEP, 0, 1);
    return { cover, type: typeOf(day && (day.cloudTypeEff || day.cloudType)) };
  }
  // layer(day) -> { base, thick, top, type }: the day's base (the dewpoint spread), the type's thickness
  function layer(day, override) {
    const type = lowOf(day).type, T = TYPES[type];
    let base = override && override.base != null ? override.base : (day && day.cloudBase != null ? day.cloudBase : 1000);
    base = clamp(base, 120, 5000);
    const thick = override && override.thick != null ? override.thick : T.thick;
    return { base, thick, top: base + thick, type };
  }
  // layers(day, override) -> [layer0, ...upper]: SEVERAL DECKS AT ONCE (A6, 2026-09-20 - the user: "generate several
  // cloud layers simultaneously, at different altitudes"). The first is layer(day) - the day's cover and type at the
  // dewpoint base; the others come from day.cloudUpper = [{ cover, type, base?, thick? }] (at most MAX_LAYERS - 1),
  // each base clamped ABOVE the deck below (LAYER_GAP of clear air - the march walks the decks in order along the
  // ray and never overlaps them) and under 12 km; a missing base is the type's `alt`. Every entry carries its
  // cover, its type and its index (the weather map and the drift are per deck).
  function layers(day, override) {
    const first = layer(day, override);
    first.cover = lowOf(day).cover; first.index = 0;
    const out = [first], up = (day && day.cloudUpper) || [];
    for (let i = 0; i < up.length && out.length < MAX_LAYERS; i++) {
      const u = up[i] || {}, type = typeOf(u.type), T = TYPES[type], prev = out[out.length - 1];
      let base = u.base != null && isFinite(+u.base) ? +u.base : T.alt;
      base = clamp(base, prev.top + LAYER_GAP, 12000);
      const thick = u.thick != null && +u.thick > 0 ? +u.thick : T.thick;
      out.push({ base, thick, top: base + thick, type, cover: clamp(u.cover != null ? +u.cover : 0, 0, 1), index: out.length });
    }
    return out;
  }
  // columnOD(map, x, z, layer, sigma): the column's optical depth straight down (the shadow's term, C3) -
  // coverage x the profile's mean fill x the column's height x sigma (per metre)
  const FILL = {};   // the profile's mean over h for hs = 1, per type (a constant of the type)
  for (const t of TYPE_ORDER) { let s = 0; for (let i = 0; i < 200; i++) s += profile(t, (i + 0.5) / 200, 1); FILL[t] = s / 200; }
  function columnOD(map, x, z, lay, sigma, drift) {
    const w = sample(map, x, z, drift);
    return w[0] * FILL[lay.type] * w[1] * lay.thick * (sigma != null ? sigma : SIGMA);
  }
  const SIGMA = 0.04;     // extinction per metre at full density (a fair-weather cumulus is 0.02-0.1)

  // upperWith(upper, i, patch): the day's cloudUpper with deck i (0 = the first upper deck) patched - a new array
  // for day.set({ cloudUpper }); a missing deck is born as a 0-cover altocumulus (the rails' rows share this)
  function upperWith(upper, i, patch) {
    const out = (Array.isArray(upper) ? upper : []).slice(0, MAX_LAYERS - 1).map(o => Object.assign({}, o));
    while (out.length <= i && out.length < MAX_LAYERS - 1) out.push({ cover: 0, type: 'ac' });
    if (out[i]) Object.assign(out[i], patch);
    return out;
  }
  // rainAt(map, lay, x, z, h, o) -> the rain rate 0..1 at a point (RAIN 16 Nov): o.rain (the day's d.rain; 0 or missing = 0,
  // nothing sampled), o.drift (the deck's), o.wind [wx, wz] m/s and o.vFall (m/s, default VFALL): below the base the rain left
  // the base (base - h) / vFall seconds ago, so it is read UP-WIND by wind x that time - the shafts slant. Inside the deck the
  // potential itself; above the deck's top none.
  const VFALL = 6.5;   // m/s - a 2 mm drop (Gunn & Kinzer 1949, read off the curve)
  const _r4 = [0, 0, 0, 0];
  function rainAt(map, lay, x, z, h, o) {
    const rain = o && +o.rain > 0 ? Math.min(1, +o.rain) : 0;
    if (!rain || !map || !lay || !RAIN_OF[lay.type] || h > lay.top) return 0;
    const t = Math.max(0, lay.base - h) / Math.max(0.5, o.vFall || VFALL), w = o.wind || null;
    const sx = w ? x - w[0] * t : x, sz = w ? z - w[1] * t : z;
    return rain * sample(map, sx, sz, o.drift, _r4)[3];
  }
  const API = { SPAN, RAIN_OF, VFALL, rainPotential, rainAt, TYPES, TYPE_ORDER, MAX_LAYERS, LAYER_GAP, SIGMA, FILL, LOW_EFF_STEP, typeOf, weatherMap, weatherPrep, sample, coverFraction, profile, lowOf, layer, layers, upperWith, columnOD, vnoise, fbm };
  return API;
})();
if (typeof module !== 'undefined' && module.exports && !module.exports.makeWorld) module.exports = CLOUD_FIELD;
