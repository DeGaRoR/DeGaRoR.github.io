// trees.js — the ONE place the page turns the baked tree payload into geometry
// and materials. Mirrors props.js: warm the bytes, build once, hand out shared
// buffers. `render_world.js` is the only caller.
//
// WHY THIS EXISTS. The world drew a 14-triangle cone because there was nothing
// else to draw: the bench proved what a real tree costs but a bench cannot hand
// the game geometry. tools/tree_prep.py bakes the curated set; this reads it.
//
// TWO THINGS IT MUST DO THAT NO OTHER LOADER HERE DOES:
//
//   COVERAGE-PRESERVING MIPS. A leaf map is mostly transparent. Averaging it
//   down for the next level averages the ALPHA too, so a texel that was 1.0
//   beside three empty ones becomes 0.25 — and at the material's own cutoff it
//   now fails. Every level loses more of the leaf than the last, so a stand
//   does not soften with distance, it DISSOLVES. The fix (Castano 2010) is to
//   make each level carry the same COVERAGE as level 0 did, found by bisection
//   on an alpha scale. Measured in the bench on the same maps: a larch held
//   32% of its canopy at a 16-texel tile where the preserved chain held 111%.
//   The manifest flags which maps need it, because only the material knows the
//   CUTOFF the coverage has to be preserved against — and those cutoffs run
//   from 0.078 to 0.608 across four collections, so no constant will do.
//
//   THE AO CHANNEL. One byte a vertex, baked with the tree (see 53_tree_codec).
//   It rides an attribute into the shader through onBeforeCompile — this
//   project's own idiom (aeroskin.js does the same to the aeroplane's skin).
(() => {
  'use strict';
  const PACK = (typeof TREE_PACK !== 'undefined') ? TREE_PACK : null;
  // a species' materials are its FILE's, held once in PACK.materials (G454.12): joined here
  if (PACK && PACK.materials) for (const c of PACK.collections) if (!c.materials) c.materials = PACK.materials[c.file] || {};

  const BINS = new Map();          // collection name -> Uint8Array
  const TEX = new Map();           // url -> THREE.Texture
  const BUILT = new Map();         // subject key -> { parts, bb, h }
  const FETCHING = new Map();      // collection name -> in-flight Promise (G908: a bin fetched once, whoever asks)
  let WARM = null;

  const key = (c, s) => c.name + '|' + s.name;

  // THE REACHABLE CATALOGUE (AS1, G908). Every species the pack ships was fetched (39 bins), built rung by rung and
  // mapped at the roll-out, whether or not the map could ever plant it: on Jolene with Metlakatla off birch_autumn,
  // maple, ash and pine_lampi (trees) and grass_plates, grass_scan (cover) are named by no reachable mix - 1.55 MiB of
  // bins, ~8.5 MiB of maps, up to 62 MiB of GPU. treeReach(names) narrows the catalogue to the collections a map can
  // reach (treeReachOf below says which); treeList, treeWarm and treeReady then see those alone, so every consumer -
  // the woodland's pool, the fill's shapes, the settle's rungs, the cover ring, the cliffs - builds what can stand.
  // null (the analytic world, a bench, a harness that never asks) is the whole pack, as before. A later ask that
  // GROWS the set (an F8 biome or mix edit, a premises re-stamp: render_world reachRefresh) fetches the new bins.
  let WANT = null;
  const wanted = c => !WANT || WANT.has(c.name);
  // -> the names this call ADDED to a narrowed set (empty when nothing new: nothing to fetch)
  function treeReach(names) {
    if (!names) { const grew = WANT ? (PACK ? PACK.collections.filter(c => !WANT.has(c.name)).map(c => c.name) : []) : []; WANT = null; if (grew.length) WARM = null; return grew; }
    const next = new Set(names), grew = [];
    for (const n of next) if (!WANT || !WANT.has(n)) grew.push(n);
    const first = !WANT;
    if (WANT) for (const n of WANT) next.add(n);   // it only grows: what was reachable stays built
    WANT = next;
    if (grew.length && !first) WARM = null;
    return first ? [] : grew;
  }
  const treeWanted = name => !WANT || WANT.has(name);
  // WHAT A MAP CAN REACH: the mixes the terrain types name (the grid's codes AFTER the premises' stamps - the world
  // is composed, the town filter applied - and the three 28c_biomes derives: 6 -> 12 cliff, 8 -> 13 forest old,
  // 7 -> 14 scrub dense), every species those mixes list; the kinds no mix gates (every rock and debris - the strip
  // stones and the rock map's sprites take them all -, the cliffs cliffs.js stands by slope, grass_dry the cover
  // ring's lawn); and the premises' own trees (a forest zone's palette - the whole tree pool without one - and the
  // placed tree objects). null where no biome map applies (no island ttype): the whole pack plants there.
  // `bio` is the live BIOMES handle when there is one (F8 edits its map; the pack's is the shipped one).
  function treeReachOf(world, bio) {
    if (!PACK || !PACK.biomes || typeof BIOMES === 'undefined') return null;
    // G3790 (PHONE-TESTFLIGHT): the test field stands no tree - the cover ring's grass alone (the phone's heap)
    if (world && world.flat) return ['grass_dry'];
    const I = world && world.island;
    if (!I || !I.ttype) return null;
    const B = bio || BIOMES.make(PACK);
    const seen = new Uint8Array(256), T = I.ttype;
    for (let k = 0; k < T.length; k++) seen[T[k]] = 1;
    if (seen[6]) seen[12] = 1; if (seen[8]) seen[13] = 1; if (seen[7]) seen[14] = 1;
    if (seen[1]) seen[18] = 1;   // G3430: a lake's shore band is 18 LAKESHORE (28c_biomes SHORE; the cover ring's)
    // MOUNTAIN-VEG: heath, scrub and dense scrub above the height ramp are 19 SUBALPINE (28c_biomes subCode; off by ?subalpine=0)
    if (B.SUBALPINE && B.subOn !== false && (seen[2] || seen[7] || seen[14])) seen[B.SUBALPINE] = 1;
    const names = new Set(['grass_dry', 'grass_plates']);   // grass_plates: the lawn's cards (GRASS-CARDS, cover_ring layer 'lawn'; 1.3 KB + three 512x256 maps)
    for (let c = 0; c < 256; c++) { if (!seen[c]) continue;
      const m = B.mixAt(c), M = m && B.mixOf(m); if (M && M.species) for (const sp of Object.keys(M.species)) names.add(sp); }
    for (const c of PACK.collections) if (c.kind === 'rock' || c.kind === 'debris' || c.kind === 'cliff') names.add(c.name);
    // G1385: the cover polygons' own vegetation - a biome by name, or the polygon's own mix
    const PO = world.premises && world.premises.overlay;
    if (PO && PO.vegPolys) for (const v of PO.vegPolys) { const M = v.mix && (B.mixOf(v.mix) || (PO.vegMixes && PO.vegMixes[v.mix])); if (M && M.species) for (const sp of Object.keys(M.species)) names.add(sp); }
    const L = world.premises && world.premises.rec && world.premises.rec.layers;
    if (L) {
      const treeCols = PACK.collections.filter(c => c.kind === 'tree' || c.kind === 'shrub').map(c => c.name);
      for (const z of L.zones || []) if (z.kind === 'forest') {
        if (z.palette && z.palette.length) for (const k of z.palette) names.add(String(k).split('|')[0]);
        else for (const n of treeCols) names.add(n);
      }
      for (const ob of L.objects || []) if (ob.kind === 'tree' && ob.key) names.add(String(ob.key).split('|')[0]);
    }
    return [...names];
  }

  // THE KINDS (G454.12): the payload is per SPECIES since the biomes - tree, dead (a standing
  // dead tree, L0 alone), shrub, cover, rock, and a flower (`maps`, no geometry). treeList()
  // is THE TREES (tree + dead) as every caller before the biomes expects; treeList(kind) one
  // kind; treeList('all') everything with geometry.
  const isTree = c => !c.kind || c.kind === 'tree' || c.kind === 'dead';
  // WS-878 THE WHITE TRUNKS (the user 30 Dec 15:34: "we have a lot of white trunks still, the straight ones"): tools/tree_prep.py stick_for
  // makes the far rungs' stand-in stem (a 7-sided open cylinder, 16 vertices, 14 triangles) with u = i/7, v 0..1 - the WHOLE bark picture
  // round it, its pale patches (cut ends, the light twigs' corner) included, where the real trunk reads only its own patch. At load, a part
  // of that exact shape on a far rung is put on the UV box of the specimen's own largest part in the same material (L0's record: uvMin,
  // uvScl): the same texels as the trunk it stands for. No pack change, no hand number; a box of the whole picture changes nothing; the
  // sheets bake from these rungs, so the far cards' trunks follow. ?treelight=old = as before
  const stickBark = (d, p, sub) => {
    if (!d || d.pos.length !== 48 || d.idx.length !== 42 || !p.uvMin || !p.uvScl || p.uvMin[0] !== 0 || p.uvMin[1] !== 0 || p.uvScl[0] !== 1 || p.uvScl[1] !== 1) return false;
    const L0 = sub && sub.rungs && sub.rungs[0]; let src = null;
    for (const q of (L0 && L0.parts) || []) if (q !== p && q.mat === p.mat && q.uvMin && q.uvScl && (!src || (q.len || 0) > (src.len || 0))) src = q;
    if (!src) return false;
    const [u0, v0] = src.uvMin, [us, vs] = src.uvScl; if (u0 === 0 && v0 === 0 && us === 1 && vs === 1) return false;
    for (let i = 0; i < d.uv.length; i += 2) { d.uv[i] = u0 + d.uv[i] * us; d.uv[i + 1] = v0 + d.uv[i + 1] * vs; }
    return true;
  };
  // WS-878 THE INSIDE-OUT STICK (the user 30 Dec 16:5x: "It's lod1 and lod2 screwing up, between the full tree and its impostor"): stick_for
  // winds every triangle of the generated stem INWARD (idx a,c,d / a,d,b round i/7 - measured on the pack: 14 of 14 against their own
  // normals on every species' L1, the L0 trunks all agree). The bark is FrontSide, so the eye saw the stem's FAR wall from inside, its
  // normals pointing away: lit from behind - pale against a low sun, dark with the sun at the back - on L1 / L2 / the stands, and on the
  // cards' trunks, whose normal sheet bakes from the last rung. A small part (the stick: 14 triangles) whose triangles mostly face against
  // their normals is turned the right way out: computed, every species, a part already right is left alone. ?treelight=old = as before
  const stickWind = d => {
    const I = d && d.idx, P = d && d.pos, N = d && d.nrm; if (!I || I.length > 192) return false;
    let s = 0;
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
      s += Math.sign(fx * (N[a] + N[b] + N[c]) + fy * (N[a + 1] + N[b + 1] + N[c + 1]) + fz * (N[a + 2] + N[b + 2] + N[c + 2]));
    }
    if (s >= 0) return false;
    for (let t = 0; t < I.length; t += 3) { const k = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = k; }
    return true;
  };
  const treeTop = c => { let n = 0, t = 0; for (const s of c.subjects || []) { const h = s.bb ? s.bb[4] : (s.h || 0); if (h > 0) { n++; t += h; } } return n ? t / n : 0; };   // (TREELIGHT: 0 = no foot)
  const TREE_OWN = !(typeof location !== 'undefined' && /[?&]treeown=0(?:&|$)/.test(location.search || ''));
  const ownTop = f => { const m = TREE_OWN && !TREELIGHT_OLD && isTree(f.col) ? treeTop(f.col) : 0, h = f.sub.bb ? f.sub.bb[4] : (f.sub.h || 0); return m > 0 && h > 0 ? Math.max(1, Math.min(255, Math.round(64 * h / m))) : 0; };   // (WS-939: 64 = the mean)
  function treeList(kind) {
    if (!PACK) return [];
    const out = [];
    for (const c of PACK.collections) {
      if (!c.subjects || !c.subjects.length || !wanted(c)) continue;
      if (kind === 'all' ? false : kind ? c.kind !== kind : !isTree(c)) continue;
      for (const s of c.subjects) out.push({ key: key(c, s), col: c, sub: s });
    }
    return out;
  }
  const withBin = () => PACK ? PACK.collections.filter(c => c.bin && wanted(c)) : [];
  // G1330 (TREE-HITBOX): a subject's height (model metres) and its crown's half width over that height - what the
  // solver's trunk is made of (29_obstacles.js TREE_HITS.trunkOf, times the drawn scale). null for an unknown key
  const TRUNK = new Map();
  function treeTrunk(k) {
    if (TRUNK.has(k)) return TRUNK.get(k);
    if (!PACK) return null;
    let r = null;
    for (const c of PACK.collections) { if (!c.subjects) continue;
      for (const s of c.subjects) if (key(c, s) === k) { const bb = s.bb, h = s.h || (bb ? bb[4] - bb[1] : 0);
        if (h > 0) r = { h, wf: bb ? Math.max(bb[3] - bb[0], bb[5] - bb[2]) / 2 / h : 0.3 }; } }
    if (r) TRUNK.set(k, r);
    return r;
  }

  function treeReady() {
    return !!PACK && withBin().every(c => BINS.has(c.name));
  }

  // One fetch per collection, shared. A failure REJECTS and the world takes
  // its asset-absent path — the cone — exactly as props.js degrades.
  function treeWarm() {
    if (!PACK) return Promise.reject(new Error('trees: no TREE_PACK'));
    if (treeReady()) return Promise.resolve();
    if (WARM) return WARM;
    if (typeof window === 'undefined' || typeof window.ASSET_FETCH !== 'function')
      return Promise.reject(new Error('trees: no ASSET_FETCH here'));
    WARM = Promise.all(withBin().filter(c => !BINS.has(c.name)).map(c => {
      let f = FETCHING.get(c.name);
      if (!f) {
        if (window.BOOT) window.BOOT.expect('treeBin');
        f = window.ASSET_FETCH(c.bin).then(buf => { BINS.set(c.name, buf); FETCHING.delete(c.name); if (window.BOOT) window.BOOT.landed('treeBin'); },
                                           e => { if (window.BOOT) window.BOOT.landed('treeBin', false, c.name); throw e; });
        FETCHING.set(c.name, f);
      }
      return f;
    }));
    return WARM;
  }

  // ---- the alpha rescale, level by level --------------------------------
  function coverage(data, cut, scale) {
    let n = 0;
    for (let i = 3; i < data.length; i += 4)
      if (Math.min(255, data[i] * scale) >= cut) n++;
    return n / (data.length / 4);
  }

  function rescale(data, target, cut) {
    if (target <= 0) return;
    let lo = 0, hi = 64, best = 1;
    for (let it = 0; it < 12; it++) {
      const mid = (lo + hi) * 0.5;
      if (coverage(data, cut, mid) < target) lo = mid; else { hi = mid; best = mid; }
    }
    if (Math.abs(best - 1) < 0.02) return;
    for (let i = 3; i < data.length; i += 4) data[i] = Math.min(255, data[i] * best);
  }

  const pow2 = v => (v & (v - 1)) === 0 && v > 0;

  // THE SCATTERED ROCKS IN THE CLIFFS' TEXTURE (WS-218, the user 10 Dec: "rocks look good, get them in"; ?rockcliff=0 = the scans as they were). The same models on the same unwrap, each
  // with a second picture: the cliffs' own photo and colour correction painted on it (tools/rock_cliff_bake.py prints this table).
  // The far marks (rock_map.js) are baked from the material's map, so they follow
  // (the graphics menu's 'rock texture' row, 12 Dec: 'scans' keeps the old pictures; ?rockcliff=0 / 1 a rig over the row)
  const ROCK_CLIFF = typeof location !== 'undefined' && !/[?&]rockcliff=0/.test(location.search) && (/[?&]rockcliff=1/.test(location.search) || (() => {
    try { const g = JSON.parse(localStorage.getItem('flydiy.gfx') || 'null'); return !(g && g.rockTex === 'scans'); } catch (e) { return true; } })()) ? {
    coast_land_rocks_02: 'coast_land_rocks_02_cliff.4aa4848b.jpg',
    coast_land_rocks_03: 'coast_land_rocks_03_cliff.c25b1787.jpg',
    coast_land_rocks_04: 'coast_land_rocks_04_cliff.778bfe5a.jpg',
    coast_rocks_03: 'coast_rocks_03_cliff.fd9f4910.jpg',
    coast_rocks_05: 'coast_rocks_05_cliff.a3ebb3d3.jpg',
    rocks: 'rocks_cliff.0e12606d.jpg',
    sand_rocks_small_01: 'sand_rocks_small_01_cliff.8cf704e4.jpg',
  } : null;
  const rockCliff = col => { const u = ROCK_CLIFF && col.kind === 'rock' && ROCK_CLIFF[col.name];
    return u ? ((typeof FLYDIY_ASSET_BASE !== 'undefined') ? FLYDIY_ASSET_BASE : '') + 'media/tex/trees/' + u : null; };
  // THE WIDE GRASS CARD'S PICTURE (GRASS-TRIO, 15 Dec 2026; the user: "having another clump duplicated next to the original one in a single image,
  // not stretching them"): the reed's own five clumps side by side at their natural proportions, 3 a strip, or 7 (four more behind them).
  // tools/grass_wide.py composes it and prints these names; cover_ring.js wideTufts cuts its cards from the four strips
  const GRASS_WIDE = { 3: 'grass_patches_grass1_wide3.895a1051.png', 7: 'grass_patches_grass1_wide7.c9189c2a.png' };
  const L1_OFF_T = typeof location !== 'undefined' && /[?&]l1tree=0/.test(location.search);   // LOOK-1 step 3's A/B
  function coverageMips(THREE, tex, img, cut255) {
    const w0 = img.naturalWidth || img.width, h0 = img.naturalHeight || img.height;
    if (!pow2(w0) || !pow2(h0)) return false;      // the chain only halves cleanly on POT
    const cv = document.createElement('canvas');
    cv.width = w0; cv.height = h0;
    const g = cv.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    let cur = g.getImageData(0, 0, w0, h0);
    const target = coverage(cur.data, cut255, 1);
    const mips = [cur];
    let w = w0, h = h0;
    while (w > 1 || h > 1) {
      const nw = Math.max(1, w >> 1), nh = Math.max(1, h >> 1);
      const nd = new Uint8ClampedArray(nw * nh * 4);
      const sd = cur.data;
      for (let y = 0; y < nh; y++) {
        const y0 = Math.min(h - 1, y * 2), y1 = Math.min(h - 1, y * 2 + 1);
        for (let x = 0; x < nw; x++) {
          const x0 = Math.min(w - 1, x * 2), x1 = Math.min(w - 1, x * 2 + 1);
          const a = (y0 * w + x0) * 4, b = (y0 * w + x1) * 4,
                c = (y1 * w + x0) * 4, d = (y1 * w + x1) * 4, o = (y * nw + x) * 4;
          // a STRAIGHT box filter off one getImageData: a canvas stores
          // premultiplied colour, so repeated canvas draws bleed the
          // background into every leaf edge — the classic dark fringe
          // LOOK-1 D5 (the study's A1; TREES-FROM-TWIGS §3.3 named it): AND THE COLOUR IS WEIGHTED BY THE ALPHA. A canvas returns RGB 0 under alpha 0, so a straight box averaged that
          // black into every edge texel, and the coverage rescale kept them opaque: crowns 0.40-0.68x dark at range, their texel contrast 2-3x, frozen into the impostors by the bake.
          const wA = sd[a + 3], wB = sd[b + 3], wC = sd[c + 3], wD = sd[d + 3], wS = wA + wB + wC + wD;
          for (let k = 0; k < 3; k++)
            nd[o + k] = wS > 0 && !L1_OFF_T ? (sd[a + k] * wA + sd[b + k] * wB + sd[c + k] * wC + sd[d + k] * wD) / wS : (sd[a + k] + sd[b + k] + sd[c + k] + sd[d + k]) * 0.25;
          nd[o + 3] = wS * 0.25;
        }
      }
      rescale(nd, target, cut255);
      cur = new ImageData(nd, nw, nh);
      mips.push(cur);
      w = nw; h = nh;
    }
    // G1230 (MEM-BUDGET): a budget that skips the top mip (potato's; ktx2.js KTX2.dim) keeps the chain from its second
    // level - a quarter of the bytes held (these ImageData chains live as long as the textures: ~48 MB of leaf maps)
    if (mips.length > 1 && w0 >= 256 && typeof KTX2 !== 'undefined' && KTX2.dim && KTX2.dim(w0) !== w0) mips.shift();   // (tex.image stays the Image: three sizes the upload off mipmaps[0])
    tex.mipmaps = mips;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return true;
  }

  // THE MAPS LAND AFTER THE BYTES, and anything that BAKES from a tree has to
  // wait for both. treeWarm resolves on the geometry fetch; the textures load
  // here, one Image each, on their own wall-clock timers. An impostor atlas
  // baked between the two renders leaf cards with no map: no alpha cutout,
  // every card solid, and the far tier is a black silhouette of the whole card
  // cloud - the round black blobs the game showed on every hillside. This is
  // TREE-IMPORT.md §6 trap 2, met in the bench and fixed there with
  // texturesReady(); this is the same promise for the game.
  const PENDING = [];
  function texture(THREE, url, srgb, cut255) {
    let t = TEX.get(url);
    if (t) return t;
    t = new THREE.Texture();
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.flipY = false;                       // glTF uv origin is top-left
    // THREE TRIES (a map that fails once on a first visit left its species without a far sheet for the whole session:
    // the bake refuses a tree whose map never decoded). A map that is really missing still answers false, about 2 s later.
    PENDING.push(new Promise(res => {
      const load = n => {
        const img = new Image();
        img.onload = () => {
          t.image = img;
          if (cut255 === null || !coverageMips(THREE, t, img, cut255)) t.needsUpdate = true;
          res(true);
        };
        img.onerror = () => { if (n < 3) setTimeout(() => load(n + 1), 400 * n * n); else res(false); };   // a missing map is not a hung boot
        img.src = url;
      };
      load(1);
    }));
    TEX.set(url, t);
    return t;
  }
  // resolves when every map requested SO FAR has decoded (or failed). Build
  // the subjects first - that is what requests the maps - then wait on this.
  function treeMapsReady() { return Promise.all(PENDING.slice()); }

  // ================= THE LEAF SHADING, ported from the bench ==============
  //
  // WHY. The game's tree materials were MeshLambertMaterial with the AO folded
  // into the albedo: cheap, and wrong in exactly the place a forest is looked
  // at. A leaf card facing away from a 10-degree sun got nothing but a weak
  // hemisphere, and a closed canopy is MOSTLY cards facing away - the dense
  // stand at 4.6 m read as a wall of black silhouettes against the sky. The
  // bench never had that problem, because its foliage carries two terms a
  // plank does not (tools/_trees.html, LEAF_GLSL):
  //
  //   WRAP - a leaf is thin and its normal is a fiction, so the diffuse is
  //   wrapped past the terminator: the cheap stand-in for light bouncing
  //   around inside a canopy.
  //   TRANSLUCENCY - the sun coming THROUGH the leaf toward the eye. Real
  //   foliage glows when you look into the light through it, and no amount of
  //   ambient can do it, because it depends on where the SUN is relative to
  //   the VIEW and not on where the surface faces.
  //
  // Both need the lights per FRAGMENT, which Lambert does not have (it lights
  // per vertex), so the material is MeshStandardMaterial at roughness 1 - and
  // that buys the third thing the dark side was missing, irradiance from the
  // world's own environment map, which Standard reads and Lambert does not.
  //
  // THE AO is split the way the bench splits it: the full exponent on the
  // ambient, 0.35 of it on the sun, because a leaf is not shaded from the sun
  // by having a neighbour. The dials are the bench's committed view, and live
  // on window.TREE_LEAF so a stand can be judged in the game as it was judged
  // in the bench.
  // W0c.31: the user's dials, read off the F8 panel after the alps tuning
  // (were 0.76 / 0.72 / 3.0 / 2.0, the bench's committed view)
  const LEAF = { wrap: 0.80, sss: 1.12, sssp: 5.75, ao: 4.0 };
  const U_WRAP = { value: LEAF.wrap }, U_SSS = { value: LEAF.sss },
        U_SSSP = { value: LEAF.sssp }, U_AO = { value: LEAF.ao };
  // BARK-FILL (the user, 19 Dec, the trunks beside the runway against the sun: "really, really black ... like they get no bounce light at
  // all"): the bark wore the leaves' occlusion, the bake to the power 4 on the sky's light - a trunk's bake of 0.4 left it 3 % of the sky,
  // 0 of 255 on the screen. The bark has its own: x the power of the bake on the sky's light, y the least it leaves, z a gain (the light
  // the ground and the crowns round it send back). The leaves, the far trees' sheets (the albedo bake below) and the sun's share as before
  const BARK = { ao: 1, least: 0.5, gain: 1.6 };
  const U_BARK = { value: { x: BARK.ao, y: BARK.least, z: BARK.gain } };
  // THE ALBEDO PASS. An impostor must bake a G-BUFFER, not a photograph (the
  // bench's W0a.1, TREE-IMPORT.md §6 trap 0): with this at 1 the material
  // writes its surface colour and its baked AO and nothing the lights put in,
  // so the sheet can be lit at draw under any sun. The AO goes in at half the
  // exponent: the geometry splits its occlusion between ambient (full) and
  // sun (0.35) and one albedo cannot, so it takes the middle.
  const U_BAKEALB = { value: 0 };
  // the two leaf terms alone, shared with the impostor material, which lights
  // its sheet through the same words
  const LEAF_TERMS = [
    '#if NUM_DIR_LIGHTS > 0',
    'if (uLeaf > 0.5) {',
    '  vec3 _L = normalize(directionalLights[0].direction);',
    // W0.5a: the uniform carries the PHYSICAL intensity now (the row's number
    // times PI, render_world LIGHT_UNIT); the wrap and SSS terms were tuned
    // against the legacy one, so they take it back out
    '  vec3 _C = directionalLights[0].color * RECIPROCAL_PI;',
    // CLOUDS C2: the sun through the cloud layer (clouds.js's splice declares cloudShadow() for every fogged program)
    '#ifdef CLOUD_SHADOW',
    '  _C *= cloudShadow();',
    '#endif',
    '  float _ndl = dot(geometryNormal, _L);',
    '  float _w = max(0.0, (_ndl + uWrap) / (1.0 + uWrap)) - max(0.0, _ndl);',
    '  reflectedLight.directDiffuse += diffuseColor.rgb * _C * _w;',
    '  float _b = pow(max(0.0, dot(geometryViewDir, -_L)), uSSSP);',
    '  reflectedLight.directDiffuse += diffuseColor.rgb * _C * _b * uSSS;',
    '}',
    '#endif',
  ].join('\n');
  const LEAF_GLSL = [
    LEAF_TERMS,
    // the AO, on the lighting and not on the albedo
    'float _ao = uLeaf > 0.5 ? pow(clamp(vAoV, 0.0, 1.0), uAoBake) : uBark.z * max(uBark.y, pow(clamp(vAoV, 0.0, 1.0), uBark.x));',   // (BARK-FILL)
    'if (uBakeAlb > 0.5) {',
    // the mask is BINARY: the fragment passed its cutoff, so the sheet says it
    // is there in full. Written at the map's own alpha the sheet capped at
    // 0.53 and the draw's own cutoff threw half the tree away.
    '  diffuseColor.a = 1.0;',
    '  reflectedLight.directDiffuse = diffuseColor.rgb * pow(clamp(vAoV, 0.0, 1.0), uAoBake * 0.5);',
    '  reflectedLight.indirectDiffuse = vec3(0.0);',
    '  reflectedLight.directSpecular = vec3(0.0);',
    '  reflectedLight.indirectSpecular = vec3(0.0);',
    '} else {',
    '  reflectedLight.indirectDiffuse *= _ao;',
    '  reflectedLight.directDiffuse *= pow(clamp(vAoV, 0.0, 1.0), uAoBake * 0.35);',
    '}',
  ].join('\n');
  // ================= THE TINT AND THE EDGE, ported from the bench ==========
  //
  // The packs were photographed under different suns and sit on different
  // alpha scales, and the bench's whole W0a was bringing them to ONE place:
  // a hue / saturation / lightness per collection on the foliage (the bark
  // takes only its own lightness - tinting a trunk with its crown is how a
  // tree stops looking like a tree), measured against a reference pack and
  // committed in the payload as `tint`. The game drew the raw maps: the fir
  // pack at 1.3 of its lightness in the bench was at 1.0 here, the spruce
  // at 0.54 was at 1.0, and the stand was a different colour from the one
  // that had been judged. MASTER rides over all of them at once.
  // THE TREES NORMALISED TO THE FOREST CELLS (2026-09-22, with the ground's per-set normalisation): the
  // conifer sheets' mean albedo as baked (AO in, tint out) is 0.043 linear; the imagery's forest cells
  // read 0.026 (0.017/0.030/0.009 - a spruce canopy's real albedo). light 1.12 -> 0.6 puts the rendered
  // canopy on the imagery's level; sat 1.58 -> 1.2 (the imagery's green is moderate, g/r 1.75 against
  // the fir map's 1.85 - the boost was against the OLD bright ground). W0c.31 had 1.58 / 1.12 by eye.
  // light 0.6 -> 0.5 (G552, the user: "it needs to be a little darker still ... didn't we have a
  // control to get both the mesh and the impostor darker at once?"). This is that control: the master
  // tint over every collection, read straight by the near geometry's material and carried per layer
  // into the impostor table (IMPA.tbl row 1), so it moves BOTH tiers by the same amount - and it
  // scales the tree's own colour, so unlike G538's clamp the detail survives the darkening.
  // Measured off one frozen boot, forest only: 0.60 -> luma 0.0767 cv 0.425, 0.50 -> 0.0722 cv 0.450,
  // 0.42 -> 0.0687 cv 0.480. Smooth and monotonic, and the cv RISES as it darkens.
  //
  // 0.5 lasted one landing (G553): shown the three panels the user went straight to the darkest,
  // "go C", so this is 0.42 - about 10 % off where G548 left it. It lands on G538's brightness,
  // which they had called a little too dark WHEN IT WAS A SILHOUETTE; at the same luma with the
  // albedo intact it is the look that was wanted all along, which is the whole lesson of G548.
  // TREE_LEAF.tint({ light }) moves it live; TREE_LEAF.master() only READS it.
  const MASTER = { hue: 0.045, sat: 1.2, light: 0.42 * 1.38 * 0.85 };   // x 1.38: the user's F8 world look (2026-10-03, the environment albedo baked into the leaves' default); x 0.85: the user 17 Nov ("0,85 for trees looks OK" - the trees were brighter than the ground they stand on; models and stand-ins together)
  // THE GRASS AND THE BUSHES HAVE A MASTER EACH (G1385 EDITOR-VEG, the user: "We are missing coloration options for
  // the grass and bushes in the world editor"). A kind's master rides ON TOP of what that kind rode before - a SHRUB
  // on MASTER (the trees'), a COVER on the bench's committed COVER_BASE (sat 1.58, light 1.12, G551: the cover ring
  // set it after the hook; retint owns it now, so a later master or species move no longer drops the grass back
  // onto the conifers' 0.42) with MASTER's hue - hue added, saturation and lightness multiplied. Identity by
  // default: nothing moves until the world rail moves it (TREE_LEAF.kindTint; the world look's `kindTint`).
  const COVER_BASE = { sat: 1.58, light: 1.12 };
  // THE BIG BUSHES' LIGHT (VEG-LOOK, WS-393; the user 20 Dec, judged live in the game at midday on a page of sliders): the
  // leaves of the shrub kind (birch, holly, raspberry, sapling), on every level that draws them. round: the crown's share in the light (uCrownN, was
  // 1 by the ring, the trees' elsewhere); flat: the contrast, round the picture's OWN linear mean (pickShrub measures it; until the picture is there, 1);
  // light / sat: x the species' own, after the masters (retint)
  const SHRUB_PICK = { round: 0.76, flat: 2.21, light: 1.32, sat: 0.9 }, NO_PICK = { light: 1, sat: 1 };
  // THE TREES' BRIGHTNESS (VEG-LOOK; the user 20 Dec, on the same page): x 0.70 over MASTER on the trees, living and dead, leaves and bark - their far pictures
  // read the same number (uLight). Not on the bushes, the stones, the logs or the cliffs, which ride MASTER too and were judged where they are
  const TREE_LIGHT = 0.70, treeLight = kind => (!kind || kind === 'tree' || kind === 'dead' ? TREE_LIGHT : 1);
  const KIND_MASTER = { cover: { hue: 0, sat: 1, light: 1.3 }, shrub: { hue: -0.055, sat: 1, light: 1 }, flower: { hue: -0.04, sat: 0.96, light: 0.18 } };   // G2939: the user's look, 12 Oct; the shrubs' hue and the flowers' colour, the user's look of 24 Oct (WORLD-LOOK colours: bugReports/flydiy-world-look-2026-10-241657.json, kindTint)
  // THE FLOWERS' COLOUR (GRASS-DENSE G2566, the user 9-10 Oct: colour options for the flowers, "they stand out"): a flower is its
  // picture (no tint of its own, the ring's 'cut' material), so its kind master is a hook of its own - TINT_GLSL after the map with
  // these uniforms (no flattening: uFlat 1), identity by default. TREE_LEAF.kindTint('flower', { sat: 0.7 }) moves every flower
  const U_FLOWER = { uHue: { value: 0 }, uSat: { value: 1 }, uLight: { value: 1 }, uFlat: { value: 1 }, uFlatMean: { value: 0.5 } };
  const FLOWER_OWN = [];   // (VEG-LOOK: a flower material with a pick of its own - the water lilies - and the red bushes - reads its own five, the flowers' dials under them)
  const flowerSync = () => { const K = KIND_MASTER.flower; U_FLOWER.uHue.value = K.hue; U_FLOWER.uSat.value = K.sat; U_FLOWER.uLight.value = K.light; flowerOwn(); };
  // (over what the flowers READ, not their master: flowerSync runs only when that master is moved, so the game's flowers are their pictures as they are)
  const flowerOwn = () => { for (const o of FLOWER_OWN) { o.u.uHue.value = U_FLOWER.uHue.value + (o.p.hue || 0); o.u.uSat.value = U_FLOWER.uSat.value * (o.p.sat === undefined ? 1 : o.p.sat); o.u.uLight.value = U_FLOWER.uLight.value * o.p.light; } };
  // the kept texels' mean of a picture, linear luminance (a 64 px copy, alpha over a half); null while it is not there. Kept on the texture
  const pictureMean = map => { if (!map) return null; if (map.userData && map.userData.linMean) return map.userData.linMean;
    const im = map.image; if (!im || !im.width || typeof document === 'undefined') return null;
    try { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, 64, 64);
      const d = g.getImageData(0, 0, 64, 64).data, lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; let t = 0, n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) { t += 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]); n++; }
      if (!n) return null; (map.userData || (map.userData = {})).linMean = t / n; return t / n; } catch (e) { return null; } };
  function flowerHook(mat, pick) {
    let U = U_FLOWER;
    if (pick) { const o = { p: pick, u: { uHue: { value: 0 }, uSat: { value: 1 }, uLight: { value: 1 }, uFlat: { value: 1 }, uFlatMean: { value: 0.5 } } }; U = mat.userData.flowerU = o.u; FLOWER_OWN.push(o);
      o.u.contrast = () => { if (pick.flat === undefined) return true; const M = pictureMean(mat.map); if (M === null) return false; o.u.uFlatMean.value = M; o.u.uFlat.value = pick.flat; return true; }; o.u.contrast(); }   // (called again when its picture comes: cover_ring.js flowerMat)
    const prev = mat.onBeforeCompile;
    mat.onBeforeCompile = sh => { if (prev) prev(sh); for (const k of ['uHue', 'uSat', 'uLight', 'uFlat', 'uFlatMean']) sh.uniforms[k] = U[k];
      sh.fragmentShader = 'uniform float uHue, uSat, uLight, uFlat, uFlatMean;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n{\n' + TINT_GLSL + '\n}'); };
    const key = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
    mat.customProgramCacheKey = () => key + '-flower';
    mat.userData.kind = 'flower'; flowerOwn();
    return mat;
  }
  // G1975 (DEADWOOD-BRIGHT, the user's far-forest call 2026-10-07): THE SHADE COMPENSATION - a lightness factor over the
  // trees and the bushes (every kind riding on MASTER; not the grass) on BOTH tiers, set by the renderer when the world
  // casts tree shadows (render_world treeShadowed: x1.38 with uILit 0.9 there - the geometry darkens under its own crown,
  // the impostor does not). Not a dial and not saved: MASTER.light stays the user's
  const SHADE = { k: 1 };
  const TINT_GLSL = [
    // THE DIAL'S SIGN IS THE MEASUREMENT'S (2026-09-20): the YIQ rotation below turns the
    // OPPOSITE way to the HSL hue the colour pass measures, so every fitted hue (ref - mine)
    // pushed a species further from the reference - the holly went teal, not yellow-green.
    // Measured on one holly: uHue -0.097 rendered at hue 0.474, +0.097 at 0.253 (0.371 at 0).
    // Negated here; the eye-tuned master hue and the shipped payload's hues negated with it.
    'float _a = -uHue * 6.2831853;',
    'float _c = cos(_a), _s = sin(_a);',
    'mat3 _m = mat3(',
    '  0.299 + 0.701*_c + 0.168*_s, 0.587 - 0.587*_c + 0.330*_s, 0.114 - 0.114*_c - 0.497*_s,',
    '  0.299 - 0.299*_c - 0.328*_s, 0.587 + 0.413*_c + 0.035*_s, 0.114 - 0.114*_c + 0.292*_s,',
    '  0.299 - 0.300*_c + 1.250*_s, 0.587 - 0.588*_c - 1.050*_s, 0.114 + 0.886*_c - 0.203*_s);',
    'vec3 _rot = diffuseColor.rgb * _m;',
    // saturation toward luma, so pulling a stand back does not darken it
    'float _y = dot(_rot, vec3(0.2126, 0.7152, 0.0722));',
    // THE CONTRAST (G454.13, the bench's G454.9 calm field): the texel pulled toward the
    // map's own mean lightness by uFlat - a grass card is a soft silhouette of the ground's
    // colour, not a picture of straw. 1 on a tree (the texel as before); a cover's `contrast` dial (0.35).
    'vec3 _f = mix(vec3(uFlatMean), mix(vec3(_y), _rot, uSat), uFlat);',
    'diffuseColor.rgb = clamp(_f * uLight, 0.0, 1.0);',
  ].join('\n');
  // THE FADE (G454.13): a cover instance keeps by its distance to the eye - full to uFadeNear,
  // (1 - t)^(1 + 2 taper) to nothing at uFadeReach - and by the eye's height (uFadeAgl); the
  // instance's own aRand is its threshold, so the ring is planted once at full density and
  // thins in the vertex shader as the eye moves (the trees' uThin, the bench's taper)
  const U_FADE_NEAR = { value: 1e9 }, U_FADE_REACH = { value: 2e9 }, U_FADE_TAPER = { value: 0.5 }, U_FADE_AGL = { value: 1 };
  // THE GROW (G670, A2-FADES; the user: "transitions (fading or growing) for everything that appears or
  // disappears"). The threshold used to be a switch: an instance was whole while aRand < _fk and gone the frame
  // it was not, so every tuft popped at the reach, on the way up and on the way down. Now it SHRINKS through a
  // band of the threshold - whole while _fk (1 + band) >= aRand + band, nothing once _fk (1 + band) <= aRand -
  // toward its own origin (its foot), after the sway (the rule below: the shear before the shrink). At _fk = 1
  // every instance is still whole; at 0 every one is still gone. And a cell the ring has just planted GROWS in
  // over uFadeGrow s from its birth (aBorn, the ring's per-instance time; a mesh without one reads 0, i.e. born
  // long ago): the late cell at the eye's feet rises instead of appearing. Vertex work only - no blend, no sort.
  const U_FADE_BAND = { value: 0.25 }, U_FADE_NOW = { value: 0 }, U_FADE_GROW = { value: 0.8 };
  // THE DISTANCE BY SCREEN SIZE (GRASS-DENSE G2564, the study's sizeFade): the fade reads the distance over the instance's own
  // size against a reference (its scale, instanceMatrix[1]'s length, over uFadeHRef) - a lawn tuft a third a meadow's height fades
  // at a third of the distance, a verge's at 1.5x: per-ground-type distances fall out of the heights. uFadeSize 0 = the distance
  // alone (every material but the grass field's, whose set carries its own). Vertex work only.
  const U_FADE_SIZE = { value: 0 }, U_FADE_HREF = { value: 1 }, U_FADE_SMAX = { value: 1.5 };
  // A FADE SET (GRASS-DENSE G2563): the uniforms a faded material reads. The ring's materials share the global one; the grass
  // field (cover_ring.js, its own ring of small cells) hands its material a set of its own - its own near / reach / taper /
  // height term and size fade - through fadeHook(mat, set). The grow's clock and band stay shared.
  const FADE_GLOBAL = { near: U_FADE_NEAR, reach: U_FADE_REACH, taper: U_FADE_TAPER, agl: U_FADE_AGL, size: U_FADE_SIZE, href: U_FADE_HREF, smax: U_FADE_SMAX };
  const fadeSet = () => ({ near: { value: 1e9 }, reach: { value: 2e9 }, taper: { value: 0.5 }, agl: { value: 1 }, size: { value: 0 }, href: { value: 1 }, smax: { value: 1.5 }, wide: { value: [1e9, 2e9, 1] } });
  // FIELD-WIDE (WS-341 F1, the user 14 Dec: "fewer, wider clumps ... without looking more bare"): a set's wide = [from m, full by m, K] - beyond
  // `from` the instances kept fall to K of them (the same aRand threshold, x K) and each kept one widens by 1 / sqrt(K) across (x, z),
  // so the ground covered is the same; K 1 = none (every set but the field's)
  const U_WIDE_OFF = { value: [1e9, 2e9, 1] };
  const FADE_VS = [
    '#ifdef USE_INSTANCING',
    '  vec3 _fp = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz;',
    '#elif defined( USE_BATCHING )',
    '  vec3 _fp = (modelMatrix * vec4(batchingMatrix[3].xyz, 1.0)).xyz;',   // the cover ring's batches (G585): an instance's origin
    '#else',
    '  vec3 _fp = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;',
    '#endif',
    'float _fd = distance(_fp, cameraPosition);',
    '#ifdef USE_INSTANCING',
    'if (uFadeSize > 0.0) _fd /= mix(1.0, clamp(length(instanceMatrix[1].xyz) / uFadeHRef, 0.05, uFadeSizeMax), uFadeSize);',   // (a tall one reaches uFadeSizeMax x at most: the ring plants that far)
    '#endif',
    'float _ft = clamp((_fd - uFadeNear) / max(1.0, uFadeReach - uFadeNear), 0.0, 1.0);',
    'float _fk = pow(1.0 - _ft, 1.0 + 2.0 * uFadeTaper) * uFadeAgl;',
    'float _fw = uFadeWide.z < 1.0 ? mix(1.0, uFadeWide.z, smoothstep(uFadeWide.x, uFadeWide.y, distance(_fp, cameraPosition))) : 1.0;',   // FIELD-WIDE
    // (the share thins by the draw, aRand / _fw: the same tufts kept as _fk x _fw would, each at the height the distance alone gives it. Until
    //  15 Dec _fk itself was cut, and the shrink band, a fixed 0.25 of the draw, then took most of the kept ones: at K 0.1 none stood over half height)
    'float _fg = clamp((_fk * (1.0 + uFadeBand) - aRand / _fw) / max(1e-3, uFadeBand), 0.0, 1.0);',
    '#ifdef USE_INSTANCING',
    '_fg *= clamp((uFadeNow - aBorn) / max(1e-3, uFadeGrow), 0.0, 1.0);',
    '#endif',
    'transformed *= _fg;',
    'if (_fw < 1.0) transformed.xz *= inversesqrt(_fw);',   // FIELD-WIDE: the kept tuft wider across, the same height
  ].join('\n');
  // ...before <project_vertex>; after it, a nought instance is thrown off screen (no triangle set-up for it)
  const FADE_CUT_VS = 'if (_fg <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);';
  // THE GRASS SHADES AS THE GROUND (2026-09-22, the user: "its shading looks real harsh"): a tuft is
  // two or three crossed cards, and lit by their own normals half of every tuft faces away from
  // the sun - a field of light and dark halves, the harshness. The fix every grass renderer uses:
  // the card's shading normal is UP (the ground's), so a tuft takes the ground's light, and only
  // its texture and its tint vary. userData.uUp = 1 on a cover material (the ring sets it).
  // ---- THE WIND IN THE TREES (CLIMATE K4, 2026-09-22) -----------------------
  // ONE uniform, shared by every leaf, tuft and card: (wx, wz, phase, gain).
  // The climate's link fills it once a frame from the wind AT THE CAMERA, and
  // `phase` is INTEGRATED there (|w| x dt x k) rather than computed as t x rate,
  // because the rate itself changes with the wind and a product would jog the
  // whole forest the moment it did.
  //
  // FOUR RULES, the vegetation session's, and each one is a thing that breaks:
  //   1. UNIFORM ONLY, so the program cache key (G484's 'fade' / 'fade-leaf' /
  //      'fade-up' / 'fade-up-leaf') needs nothing: gain 0 is a zero bend in the
  //      same program, never a second variant of it.
  //   2. THE COVER SHADES WITH THE GROUND'S NORMAL (G484's uUp). Bend the
  //      POSITION only - touch objectNormal on those and the harsh light/dark
  //      tuft halves come back - and scale by HEIGHT, so a 0.12 m lawn tuft
  //      moves by nothing and a 2 m fern moves.
  //   3. THE IMPOSTOR IS SHEARED, NEVER ROTATED (the baked view direction has to
  //      stay valid), the shear goes in BEFORE the fade's shrink, and the
  //      collapse test stays last - a sheared card could otherwise un-collapse
  //      at the near edge. A tree's card leans by treeSway, the mesh's own law
  //      (SWAY_DECL below); only a STAND card (47 m for a 32 m stand) is still
  //      divided by its size, or it would wave like wheat.
  //   4. Nothing here calls replant(): the fill and the ring keep their own
  //      schedules.
  //
  // TWO LIMITATIONS, named rather than hidden: three's depth material does not
  // run a Standard material's onBeforeCompile, so the SHADOWS do not sway (at
  // these amplitudes, invisible); and an impostor's baked normal is fixed, so a
  // sheared card's shading does not follow its lean (acceptable at the 30 m+
  // where impostors start).
  const U_WIND = { value: (typeof THREE !== 'undefined' && THREE.Vector4) ? new THREE.Vector4(0, 0, 0, 0) : { x: 0, y: 0, z: 0, w: 0 } };
  // A RIGID THING DOES NOT SWAY (10 Dec 2026, the user on the sway live: "looks right now", but the rocks moved in the wind too). A rock,
  // a boulder, a coast scan, a stick, a log, a branch heap, a stump, a cliff reads THIS wind - gain 0, never written - where a plant
  // reads the climate's: the sway's branch (uWind.w > 0) is not taken. A uniform, not a variant: the same text, the same cache keys,
  // the same programs (a first visit compiles nothing more). By the kind at the loader's hook (hookLeaf: the pieces a premises places);
  // the cover ring's plain copies say it themselves (userData.still, before fadeHook). GATE SWAY 5, GATE COVER 6
  const RIGID_KINDS = ['rock', 'debris', 'cliff'];
  const U_WIND_STILL = { value: (typeof THREE !== 'undefined' && THREE.Vector4) ? new THREE.Vector4(0, 0, 0, 0) : { x: 0, y: 0, z: 0, w: 0 } };
  const windOf = mat => (mat && mat.userData.still ? U_WIND_STILL : U_WIND);
  // ONE SWAY LAW, IN THE WORLD (LOOK-1, THE USER 2 Dec: "the sway movement of the trees jumps. It is discontinuous at
  // some point, and it should synchronize with the impostor swaying, so no jump when LOD changes"). Three things made the
  // jumps, and the law below is the one place every tier now asks:
  //   1. THE PHASE WAS THE DRAW'S, NOT THE TREE'S: a leaf fluttered on gl_InstanceID x 1.7 (a batch on its indirect index),
  //      and the cover ring re-sorts a block's instances by aRand whenever it rebuilds it (G2561's count truncation), so a
  //      rebuilt block or a re-planted cell handed every tree another's phase - the forest jumped in time. The phase is now
  //      a hash of the tree's FOOT IN THE WORLD (its 0.25 m cell, integer arithmetic, so the mesh and its card agree bit for
  //      bit): the same tree, the same phase, whatever buffer, cell or tier draws it.
  //   2. THE MESH LEANED IN ITS OWN FRAME: the shear was added to the model's position before the instance matrix, which
  //      turned it by the tree's random yaw and stretched it by its scale - every tree leaned its own way, and the card
  //      (built in the world) leaned downwind. Now the lean is made in the WORLD (the wind's own direction, by the height
  //      above the foot in metres) and taken back into the model's frame through the matrix's orthogonal columns.
  //   3. THE CARD HAD ITS OWN LAW (0.010 x its card height / its size, 0.8 + 0.2 sin): at the LOD edge the lean changed
  //      under the eye. It calls treeSway too (render_world.js impostorMat), with the same foot and the same height.
  // And the clock wraps at ONE PERIOD (climate_link.js: the phase mod 2 pi; it wrapped at 1e6, which is not a multiple).
  const SWAY_DECL = [
    'uniform vec4 uWind;',
    '// TREE SWAY, ONE LAW (trees.js SWAY_DECL): every tier calls these - mesh trees, the cover, the impostor cards',
    'float treeSwayPh(vec2 footW) {',
    '  uvec2 q = uvec2(ivec2(floor(footW * 4.0)) + ivec2(1048576));',
    '  uint h = (q.x * 1664525u) ^ (q.y * 1013904223u);',
    '  h ^= h >> 16; h *= 0x7feb352du; h ^= h >> 15; h *= 0x846ca68bu; h ^= h >> 16;',
    '  return float(h >> 8) * (6.2831853 / 16777216.0);',
    '}',
    'vec2 treeSway(vec2 footW, float hW) {',
    '  return uWind.xy * (uWind.w * 0.012 * max(0.0, hW) * (0.6 + 0.4 * sin(uWind.z + treeSwayPh(footW))));',
    '}',
  ].join('\n');
  // BOTH HOOKS RUN ON ONE MATERIAL (2026-09-23, the water session: "uniform vec4 uWind is declared twice
  // ... CommonBark does not compile"): a leaf material that also carries userData.fade goes through
  // hookLeaf AND fadeInject, and each prepended its own `uniform vec4 uWind;` and spliced its own sway
  // block - two declarations of the uniform and of swayPh/swayAmp/swayF in one scope, so every trunk on
  // such a material failed to compile and drew nothing (and vanished from the water's mirror with it).
  // The sway is ONE injection now, BRACED so its locals cannot collide with whatever splices after it,
  // and every prologue line is added only if it is not already there. The phase is the tree's (its foot in the world).
  const SWAY_MARK = '// tree sway';
  const swayVS = () => [
    SWAY_MARK,
    'if (uWind.w > 0.0) {',   // the tier's gain 0 (sway off) pays nothing: a uniform branch, the same program
    '  mat4 _swM = modelMatrix;',   // the model's frame to the world's, as project_vertex will apply it
    '#ifdef USE_INSTANCING',
    '  _swM = _swM * instanceMatrix;',
    '#elif defined( USE_BATCHING )',
    '  _swM = _swM * batchingMatrix;',
    '#endif',
    '  float _swH = _swM[0].y * transformed.x + _swM[1].y * transformed.y + _swM[2].y * transformed.z;',   // metres above the foot
    '  vec2 _swD = treeSway(_swM[3].xz, _swH);',
    '  vec3 _swW = vec3(_swD.x, 0.0, _swD.y), _sc0 = _swM[0].xyz, _sc1 = _swM[1].xyz, _sc2 = _swM[2].xyz;',
    // back into the model's frame: a placement is a rotation times a scale (orthogonal columns), its inverse the columns
    // over their squared lengths - no inverse() per vertex
    '  transformed += vec3(dot(_sc0, _swW) / max(dot(_sc0, _sc0), 1e-12), dot(_sc1, _swW) / max(dot(_sc1, _sc1), 1e-12), dot(_sc2, _swW) / max(dot(_sc2, _sc2), 1e-12));',
    '}',
  ].join('\n');
  // a prologue line prepended once, and the sway spliced once, whichever hook gets there first
  const declOnce = (src, line) => src.indexOf(line) >= 0 ? src : line + '\n' + src;
  const swayOnce = src => src.indexOf(SWAY_MARK) >= 0 ? src
    : src.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + swayVS());
  const UP_VS = 'if (uUp > 0.5) { objectNormal = vec3(0.0, 1.0, 0.0); }';
  // A BATCH HAS NO PER-INSTANCE ATTRIBUTE (G585): the cover ring draws its rocks and debris as BatchedMeshes, one
  // draw per material across the ring, and an instance there carries a matrix and a colour only. So the fade's
  // threshold rides in the colour's ALPHA (the ring writes aRand's own value there) and is taken back here, right
  // after the colour is read, the alpha then set to 1 (an opaque material ignores it; nothing else reads it). The
  // same stream, the same thresholds: the thinning is the instanced draw's, instance for instance.
  const BATCH_RAND_VS = '#ifdef USE_BATCHING\n  float _bRand = 0.5;\n  #ifdef USE_BATCHING_COLOR\n  _bRand = vColor.a; vColor.a = 1.0;\n  #endif\n#endif';
  // THE FIELD BY COLOUR (VEG-ROOT, the user 11 Nov: "by colour per tuft"): uRoot.w > 0 is the texture mean's red-to-green; times the
  // tuft's own colour's (the ground's tint) it is the albedo's - green (~0.75) keeps the material's strength and share (MID), brown
  // or yellow (>= 1.05) takes HIGH (0.95, 1.3: the strong look); between, blended. After the colour, so vColor is the tuft's.
  const ROOT_KEY_HI = [0.95, 1.3], ROOT_KEY_RG = [0.85, 1.05];
  const ROOT_KEY_VS = '#if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )\n' +
    'if (uRoot.w > 0.0) { float _rk = smoothstep(' + ROOT_KEY_RG[0].toFixed(3) + ', ' + ROOT_KEY_RG[1].toFixed(3) + ', vColor.r / max(vColor.g, 1e-4) * uRoot.w);\n' +
    '  float _rx = mix(uRoot.x, ' + ROOT_KEY_HI[0].toFixed(3) + ', _rk), _ry = mix(uRoot.y, ' + ROOT_KEY_HI[1].toFixed(3) + ', _rk);\n' +
    '  vRoot = 1.0 - _rx + _rx * position.y / max(uRoot.z * _ry, 1e-4); }\n#endif';
  // THE ROOT GRADIENT (GRASS-DENSE G2571; the user, 12 Oct: "Apply a gradient from dark at the bottom to transparent at the top (or
  // black to white in multiply mode). That will greatly help anchor the grass"): a material's own uRoot (x strength 0..1, y the
  // height it fades out by as a share of the reference top, z that top in the model's units), after the tint: the diffuse
  // x mix(1 - x, 1, smoothstep(0, y, height / z)) - black at the root to white by y. The reed's material carries it (cover_ring.js:
  // the grass field's dials, the first ring's patches the same material); every other faded material reads U_ROOT_OFF. x 0: the
  // branch is not taken, the picture is today's to the byte. One uniform and one varying - no new program
  // VEG-ROOT (LOOK-1, 9 Nov 2026; the user: "apply it to every single grass in the game ... even the bushes ... even the flowers",
  // not the trees; "optimize the shader a lot from the start ... it has to cost us nothing"): the factor is the VERTEX's now -
  // vRoot = 1 - x + x * height / (top * share), linear in the model's height, so it interpolates exactly - and the fragment
  // does one min and one multiply, no branch, no smoothstep (x 0: vRoot is 1.0 exactly, today's picture to the byte). The same
  // uniform, the same programs (cache keys 'fade' / 'fade-leaf' / 'fade-rockcut'), no texture, no buffer: position.y is there.
  const U_ROOT_OFF = { value: (typeof THREE !== 'undefined' && THREE.Vector4) ? new THREE.Vector4(0, 0.4, 1, 0) : { x: 0, y: 0.4, z: 1, w: 0 } };
  const ROOT_FS = 'diffuseColor.rgb *= min(vRoot, 1.0);';
  // TREELIGHT (the user 30 Dec 15:16: "simply apply a dark gradient to the trees like we do with the grass, and this would emulate mutual
  // shadow quite reasonably"): THE TREES' FOOT on the 3D rungs, the far cards' own law (render_world uIRoot): the albedo x (1 - x (1 -
  // smoothstep(0, y, h))), h the point's height over its collection's mean top (the model's own units, before the instance's scale - a
  // tree material is its collection's, trees.js treeBuild). ONE pair for both: render_world's uIRoot IS this object, so TREE_LOD.imp({ root,
  // rootH }) moves the cards and the 3D trees at once. A material with no top (uTTop 0: every plant but the trees; ?treelight=old: the
  // trees too) takes 1.0 exactly - today's picture to the bit. One varying, the same programs
  // (1 Jan 2027, the user on the pictures: "your gradient is really like almost hard black at the bottom ... make this one less black": 0.84 -> 0.5)
  let TREELIGHT_OLD = false; try { TREELIGHT_OLD = /[?&]treelight=old(?:&|$)/.test(location.search || ''); } catch (e) {}
  // TREELIGHT-3 (the user 30 Dec 15:28 "84 and 100%"; 15:31 "the bottom of the gradient should be set too, or the middle point. In the forest,
  // trees are shaded high up. Could we have random variation per tree, just a little?"): FOUR values, x how dark, y0 dark up to here, y1 full
  // light from here, w the variation - each tree shifts y0 and y1 by +-w and x by +-w/2, from a hash of ITS FOOT in the world (treeSwayPh, the
  // sway's own: the card and its 3D tree read the same foot, so nothing jumps). factor = 1 - x' (1 - smoothstep(y0', y1', h)). ?treelight=old:
  // the cards' law of before (0.6, 0 .. 0.75, no variation) and no 3D foot. treeRootK: the 3D side's share of x (1 = the cards')
  const U_TROOT = { value: (typeof THREE !== 'undefined' && THREE.Vector4) ? (TREELIGHT_OLD ? new THREE.Vector4(0.6, 0, 0.75, 0) : new THREE.Vector4(0.5, 0, 1.0, 0.08)) : { x: 0.5, y: 0, z: 1.0, w: 0.08 } }, U_TTOP_OFF = { value: 0 }, U_TROOTK = { value: 1 };
  const TROOT_RND = rnd => '(vec2(treeSwayPh(' + rnd + ' + vec2(37.0, 11.0)), treeSwayPh(' + rnd + ' + vec2(-53.0, 71.0))) * 0.15915494)';   // (two numbers 0..1 from a foot; the cards' too, render_world)
  const TROOT_LAW = (U, h, r, k) => '{ vec2 _tr = ' + r + ' * 2.0 - 1.0; float _tx = clamp(' + U + '.x' + k + ' + 0.5 * ' + U + '.w * _tr.y, 0.0, 1.0), _t0 = ' + U + '.y + ' + U + '.w * _tr.x;\n'
    + '  diffuseColor.rgb *= 1.0 - _tx * (1.0 - smoothstep(_t0, max(' + U + '.z + ' + U + '.w * _tr.x, _t0 + 1e-3), ' + h + ')); }';   // (a material with no top: h 1e4, the factor 1.0 exactly)
  // WS-939 (the user 1 Jan 2027: "the small trees are completely swallowed in the darkening ... should be a percentage of the tree height"): h is the
  // point's share of ITS OWN tree's height. uTTop is the collection's mean top; tTop, a byte a vertex, this tree's top over it (x 64, 0 = the mean,
  // as before - a mesh without the attribute too). ?treeown=0 = the mean for all (the A/B)
  const TROOT_VS = 'vTH = uTTop > 0.0 ? position.y / (uTTop * (tTop > 0.5 ? tTop / 64.0 : 1.0)) : 1e4;\n{ mat4 _trM = modelMatrix;\n#ifdef USE_INSTANCING\n  _trM = _trM * instanceMatrix;\n#elif defined( USE_BATCHING )\n  _trM = _trM * batchingMatrix;\n#endif\n  vTR = ' + TROOT_RND('_trM[3].xz') + '; }';
  const TROOT_FS = 'if (uBakeAlb < 0.5) ' + TROOT_LAW('uTRoot', 'vTH', 'vTR', ' * uTRootK');   // (never in the sheets' bake: the card takes its own uIRoot - A0's catch, treelight-2)
  // WS-064 THE ROOT'S FLOOR (the user 30 Nov ~11:05: "If it's too dark, then don't darken it anymore ... it could very well be the dead
  // grass ... or maybe a very dark green grass already. But really there's a point it shouldn't cross, and I think that should be the key.
  // Pay attention not to implement something heavy"): after the tuft's own colour (color_fragment), the root may darken a fragment's
  // albedo (linear luminance) DOWN TO uRootFloor and never under it; one already under it before the root is not darkened at all. Where
  // the root is off (vRoot 1) nothing moves. One dot, one divide, one branch - no texture, no new program. VEG_ROOT.floor(v) live; 0 = before
  const U_ROOT_FLOOR = { value: 0.05 };
  const ROOT_FLOOR_FS = '{ float _rv = clamp(vRoot, 1e-3, 1.0); if (_rv < 1.0 && uRootFloor > 0.0) { float _rL = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)); float _rF = min(uRootFloor, _rL / _rv); if (_rL < _rF) diffuseColor.rgb *= _rF / max(_rL, 1e-5); } }';
  // (VEG-LOOK, 20 Dec: a material's own floor where it has one - userData.uRootFloor, cover_ring.js ROOT_FLOOR -, this shared one else)
  // THE GRASS HOLDS ITS OWN COLOUR (VEG-LOOK; the user 20 Dec, live: "resists the ground" 1.00, "green to yellow" 0.43): a tuft's albedo (its picture x
  // the ground's colour) pulled, at its own lightness, toward a green .. yellow (uGH.y) by uGH.x - all the way where it is not green, 0.35 of it
  // where it is. Only a material with userData.uGH compiles it (the field's two), a program of its own ('-gh')
  const GRASS_HOLD_FS = '{ float _gl = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)); vec3 _gt = mix(vec3(0.60, 1.0, 0.24), vec3(1.12, 1.0, 0.28), uGH.y); _gt *= _gl / dot(_gt, vec3(0.2126, 0.7152, 0.0722));\n' +
    '  float _gn = smoothstep(0.65, 1.0, max(diffuseColor.r, diffuseColor.b) / max(diffuseColor.g, 1e-4)); diffuseColor.rgb = mix(diffuseColor.rgb, _gt, uGH.x * mix(0.35, 1.0, _gn)); }';
  // WS-798 THE FOOT (the user 28 Dec: "The grass now seems a lot darker than the ground it stands on, especially during the day ... That should
  // somehow fade into the ground"): the field's grass (the materials with uGH) takes, at its root, uGFoot.x of the ground's own colour and light,
  // fading linearly to nothing at uGFoot.y of the tuft's top (uRoot.z). Its colour: the dark root (VEG-ROOT) and the hold toward green / yellow
  // (VEG-LOOK) are undone by that share - the tuft's albedo there is the texel x the ground's colour, the field's own match (cover_ring tintMean);
  // its light: the normal goes that share toward up, as the ground's. Above y, and everywhere at x 0 (the default), the picture is today's to
  // the byte (mix(a, b, 0) = a; x 1 = x). One varying, no texture, no pass. Live: TREE_LEAF.grassFoot (the plant desk's two foot dials)
  const FOOT_VS = 'vFoot = clamp(1.0 - position.y / max(uRoot.z * uGFoot.y, 1e-4), 0.0, 1.0) * uGFoot.x;';
  const FOOT_ROOT_FS = 'diffuseColor.rgb *= mix(min(vRoot, 1.0), 1.0, vFoot);';
  // the hold kept as it ships (GATE COVER 21b/21c read its own text), the foot taken back around it: mix(mix(c, t, k), c, f) = c + (t - c) k (1 - f),
  // the hold's share times 1 - the foot's, and f 0 returns the hold's own bytes (grassfoot-1 COVER 21b red, W6 28 Dec: the hold's text had been rewritten)
  const FOOT_HOLD_FS = '{ vec3 _preH = diffuseColor.rgb;\n' + GRASS_HOLD_FS + '\n  diffuseColor.rgb = mix(diffuseColor.rgb, _preH, vFoot); }';
  const FOOT_LIGHT_FS = 'if (vFoot > 0.0) { normal = normalize(mix(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), vFoot)); nonPerturbedNormal = normal; }';
  const fadeInject = (sh, set, mat) => {
    const F = set || FADE_GLOBAL;
    sh.uniforms.uRoot = (mat && mat.userData.uRoot) || U_ROOT_OFF;
    sh.uniforms.uRootFloor = (mat && mat.userData.uRootFloor) || U_ROOT_FLOOR;
    const gh = mat && mat.userData.uGH; if (gh) { sh.uniforms.uGH = gh; sh.uniforms.uGFoot = U_GFOOT; }
    { let fs = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + (gh ? FOOT_ROOT_FS : ROOT_FS)).replace('#include <color_fragment>', '#include <color_fragment>\n' + (gh ? FOOT_HOLD_FS + '\n' : '') + ROOT_FLOOR_FS);
      if (gh) { fs = fs.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + FOOT_LIGHT_FS); fs = declOnce(fs, 'uniform vec2 uGH;'); fs = declOnce(fs, 'uniform vec4 uGFoot; varying float vFoot;'); }
      fs = declOnce(fs, 'uniform float uRootFloor;');
      sh.fragmentShader = declOnce(fs, 'varying float vRoot;'); }
    sh.uniforms.uFadeNear = F.near; sh.uniforms.uFadeReach = F.reach; sh.uniforms.uFadeTaper = F.taper; sh.uniforms.uFadeAgl = F.agl;
    sh.uniforms.uFadeSize = F.size; sh.uniforms.uFadeHRef = F.href; sh.uniforms.uFadeSizeMax = F.smax; sh.uniforms.uFadeWide = F.wide || U_WIDE_OFF;
    sh.uniforms.uFadeBand = U_FADE_BAND; sh.uniforms.uFadeNow = U_FADE_NOW; sh.uniforms.uFadeGrow = U_FADE_GROW;
    sh.uniforms.uUp = sh.uniforms.uUp || { value: 0 };
    sh.uniforms.uWind = windOf(mat);
    let vs = sh.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoot = 1.0 - uRoot.x + uRoot.x * position.y / max(uRoot.z * uRoot.y, 1e-4);\n' + ROOT_KEY_VS)   // G2571: the model's height, before any bend (12 Nov: the field's key AFTER the law - three's color_vertex comes before begin_vertex, so placed at color_vertex the law overwrote it and the key changed nothing; vColor is set by then)
      .replace('#include <color_vertex>', '#include <color_vertex>\n' + BATCH_RAND_VS)
      .replace('#include <project_vertex>', FADE_VS + '\n#include <project_vertex>\n' + FADE_CUT_VS)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + UP_VS);
    // the tuft bends BY HEIGHT (a 0.12 m lawn tuft by ~nothing), on its foot's phase (the one law),
    // and its NORMAL is not touched (see UP_VS)
    vs = swayOnce(vs);
    vs = declOnce(vs, SWAY_DECL);
    vs = declOnce(vs, 'uniform vec4 uRoot; varying float vRoot;');
    if (gh) { vs = vs.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + FOOT_VS); vs = declOnce(vs, 'uniform vec4 uGFoot; varying float vFoot;'); }   // (WS-798 the foot)
    vs = declOnce(vs, 'uniform float uFadeNear, uFadeReach, uFadeTaper, uFadeAgl, uUp, uFadeBand, uFadeNow, uFadeGrow, uFadeSize, uFadeHRef, uFadeSizeMax;');
    vs = declOnce(vs, 'uniform vec3 uFadeWide;');
    vs = declOnce(vs, '#ifdef USE_INSTANCING\nattribute float aBorn;\n#endif');
    // in a batch `aRand` names the value taken from the colour's alpha (BATCH_RAND_VS), declared in main before its first read
    vs = declOnce(vs, '#ifdef USE_BATCHING\n#define aRand _bRand\n#endif');
    sh.vertexShader = declOnce(vs, 'attribute float aRand;');
  };
  // upHook(mat): the cover's material shades as the ground (see UP_VS); the uniform is the material's own
  function upHook(mat) {
    mat.userData.uUp = { value: 1 };
    const prev = mat.onBeforeCompile; mat.onBeforeCompile = sh => { if (prev) prev(sh); sh.uniforms.uUp = mat.userData.uUp; };
    mat.customProgramCacheKey = () => 'fade-up' + (mat.userData.uLeaf ? '-leaf' : '');   // a hooked leaf program and a plain one are not the same program
    return mat;
  }
  // fadeHook(mat): a material of the ring's - a hooked leaf material takes it at its own
  // compile (userData.fade), any other gets a hook of its own here
  function fadeHook(mat, set) {
    mat.userData.fade = true;
    // (the material's own set: the same program, its own uniforms; a material handed from one ring to the other recompiles)
    if ((mat.userData.fadeSet || null) !== (set || null)) { if (mat.userData.fadeSet !== undefined) mat.needsUpdate = true; mat.userData.fadeSet = set || null; }
    mat.customProgramCacheKey = () => 'fade' + (mat.userData.uLeaf ? '-leaf' : '') + (mat.userData.uGH ? '-gh' : '');
    if (!mat.userData.uLeaf) { const prev = mat.onBeforeCompile; mat.onBeforeCompile = sh => { if (prev) prev(sh); fadeInject(sh, mat.userData.fadeSet, mat); }; }
    return mat;
  }
  // THE TINT IS A DRAW-TIME TERM ON BOTH TIERS (W0c.20). The impostor sheet
  // used to be baked with the tint in it, so a dial that moved a
  // collection's lightness reached the near tier at once and the far tier
  // never - "some impostor trees far too bright" with no way to reach them.
  // The bake skips the tint; the impostor material applies these same words
  // with the collection's own uniforms, shared by reference with its leaf
  // material, so one dial moves the tree at every distance.
  const TINT_LIVE = 'if (uBakeAlb < 0.5) {\n' + TINT_GLSL + '\n}';
  // THE EDGE. Alpha-to-coverage makes coverage equal alpha, and a soft leaf
  // texture then renders every needle half see-through whatever the cutoff;
  // the bench's answer is to rescale alpha by its own screen-space rate of
  // change so coverage tracks the SILHOUETTE, and to drop the hard test to a
  // floor that kills only the empty texels. The game has the eight-sample
  // buffer this needs (the G144 resolve pass). The bake cannot sharpen -
  // fwidth at a 128 px tile puts every texel on 0.5 - so it takes the same
  // step as a HARD mask at the collection's own cutoff.
  const U_SHARP = { value: 0.4 };   // W0c.31: 0.9 by the user's eye; LOOK-1 7 Nov: 0.4, softer and less crawl (canopy flicker 34.8 vs 36.9, crown pan 16.6 vs 19.2)
  // FAR EDGES SOFTER (LOOK-1, 8 Nov 2026; the user: "not about removing the detail - blurring them, making them not so
  // sharp"). The sharpen above sets the silhouette's ramp to ONE pixel at every range, so a stand at 600 m is cut as
  // crisply as the tree beside the strip - the air never does that (its blur grows with the path: the aerosol and the
  // turbulence MTF, Kopeika's). TREE_SOFT widens that ramp with the view distance: x from (m), y fully by (m), z the
  // leaves' width there (1 = today), w the impostors' (render_world.js reads the same object). Same coverage, wider edge.
  const U_SOFT = { value: (typeof THREE !== 'undefined' && THREE.Vector4) ? new THREE.Vector4(150, 600, 5, 4) : { x: 150, y: 600, z: 5, w: 4 } };   // the user 8 Nov: "strong" (far trees must read, a little big)
  if (typeof window !== 'undefined') window.TREE_SOFT = U_SOFT;
  // LOOK-1 D3: THE CROWN'S NORMALS AT NIGHT, near geometry only (the user's hero: "golden light and specks on trees"). The moon lights a crown card by card, each on its own
  // normal, and at night nothing fills the rest (the study's §0): specks. Toward a cone round the tree's axis, the crown takes the moon as one shape. 0 by day, so nothing
  // moves there: dayApply sets it from the moon key. The impostors keep their baked normals (the study's pick2_forest_crown shows why). A leaf is double-sided, and three flips the
  // normal on a back face: with one shape's normal that flip would deal the specks back, so it is undone
  const U_CROWN = { value: 0 };
  // GRASS-GROUND (the user 26 Dec at the Plateau, w15: "under a certain sun angle, the grass becomes far too bright ... too dramatic a change
  // for grass, and it puts it at odds with the plain terrain further forward"): the cover's tufts wore the TREES' light - the leaf's wrap
  // past the terminator (0.80) and the sun through the leaf (1.12 x (view . -sun)^5.75) on crown normals tilted 29 deg off the horizontal - and
  // the ground under them wears plain Lambert on its up normal. Against a low sun the tuft drew up to 3.4 x its ground (sun 8 deg, looking
  // into it; 1.8 x from the side), alike in the cabin and outside. ONE DIAL, the share of the ground's light a cover plant takes: its lit normal
  // goes that share toward the ground's (up), its wrap and its glow keep (1 - share) of theirs. 0.95: within 12 % of its ground at every sun
  // (8 deg into the sun 1.12, 20 deg 1.05, past 45 deg 1.01), a 5 % glow kept. 0 = before. The trees, the bushes and the cards keep theirs
  const U_GGROUND = { value: 0.59 };   // (PLANT-DESK 26 Dec: 0, the grass's own normals; GRASSVALS 30 Dec: the user's 0.59 - the plant desk's copy of 11:39)
  const U_WRAP_COVER = { get value() { return U_WRAP.value * (U_GWRAPK.value >= 0 ? U_GWRAPK.value : 1 - U_GGROUND.value); } }, U_SSS_COVER = { get value() { return U_SSS.value * (U_GSSSK.value >= 0 ? U_GSSSK.value : U_GWRAPK.value >= 0 ? U_GWRAPK.value : 1 - U_GGROUND.value); } };
  const U_GZERO = { value: 0 };
  // GRASS-SPEC (the user 26 Dec, on the grass sheet: "still not happy ... this enormous brightening in all scenarios when the sun is right in front ... like we
  // need to change the specular"): the cover's own dials, live - grassSpec x its specular (direct and environment; the shaped cards have none since
  // CARD_LOOK), grassWrapK its wrap / sun-through-leaf share (< 0: 1 - grassGround, as GRASS-GROUND set it), grassBack a field seen against a low
  // sun shows its shaded side (its direct light x 1 - k x (view . -sun)^2, no read). Trees, bushes, cards: U_ONE / U_GZERO, as before
  // THE USER'S LOOK (PLANT-DESK, tuned live on the 3080 in the low sun, 26 Dec 21:31 - "start with this please"; the trees' shine "full off"):
  //   grass spec 0.05, glow 1.05, wrap 1.15, ground 0, bri 0.99, warm 0.01 | bushes spec 0.17, glow 0.69, wrap 1.24, bri 1.06 | trees spec 0 (compiled out,
  //   below), glow 0.88, wrap 1 | distant (render_world) spec 0.21, glow 0.68, bri 0.98. GATE COVER 24 holds these against plant_desk.js's table
  const U_GSPEC = { value: 0.05 }, U_GWRAPK = { value: 1.15 }, U_GBACK = { value: 0 }, U_ONE = { value: 1 };
  const U_GSSSK = { value: 1.05 };   // (the sun-through-leaf share on its own: < 0 follows grassWrapK - the glow is the term INTO the sun, the wrap the one beside and behind)
  // PLANT-SPEC (the user 26 Dec, on the grass run: "we need similar tests for the bushes and the trees too"): the same three dials for the bushes'
  // and the 3D trees' LEAF parts - spec (direct + environment), wrapK (x their wrap and sun-through-leaf), back (the low-sun shade); a trunk keeps its
  // own (isLeaf false: U_ONE / U_GZERO). 1 / 1 / 0 = as before. TREE_LEAF.plant.shrub / .tree
  const PLANT = { shrub: { spec: { value: 0.17 }, wrapK: { value: 1.22 }, sssK: { value: 0.54 }, back: { value: 0 } }, tree: { spec: { value: 0 }, wrapK: { value: 1 }, sssK: { value: 0.88 }, back: { value: 0 } } };   // (sssK < 0: follows wrapK)
  // PLANT-DESK tone (the user 26 Dec: "tune the shine ... and the individual darkness" live): x brightness, warmth (+ warmer, - cooler), saturation on the
  // leaf parts' diffuse light; (1, 0, 1, 0) = as before, bit for bit. TREE_LEAF.grassTone, plant.shrub.tone, plant.tree.tone (x y z = brightness, warmth, saturation)
  // PLANT-NOSPEC (A0 26 Dec, the user: "does shine off save anything?"): ONLY with ?plantspec=off the leaf parts' program has NO specular at all -
  // the direct term and the environment's left out of the light chunk (render_world's precedent, SC.lights_physical_pars_fragment), so the GPU
  // skips the BRDF and the radiance read; a uniform at 0 saves nothing. A measuring variant, never on by default.
  // THE 3D TREES' LEAVES HAVE NO SPECULAR AT ALL (the user 26 Dec: "Shine full off for the 3d trees"): compiled out, not a 0 - the BRDF and the
  // radiance read are skipped (what it saves: WORLD-ROCKS' on/off timing). Kept as a live dial ONLY on the tuning page (?plantdesk=1)
  const DESK = (() => { try { return new URLSearchParams(location.search).get('plantdesk') === '1'; } catch (e) { return false; } })();
  const NOSPEC = (() => { try { return new URLSearchParams(location.search).get('plantspec') === 'off'; } catch (e) { return false; } })();
  const noSpecFS = fs => { const SC = THREE.ShaderChunk; if (!SC || !SC.lights_physical_pars_fragment) return fs;
    const p = SC.lights_physical_pars_fragment.replace('reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;', '')
      .replace('reflectedLight.indirectSpecular += indirectSpecular;', '');
    if (p === SC.lights_physical_pars_fragment) console.warn('PLANT-NOSPEC: the light chunk did not match'); return fs.replace('#include <lights_physical_pars_fragment>', p); };
  // (THREE may be absent when this file loads, e.g. GATE TREES' node load: the file's guarded Vector4, with a set() of its own)
  const V4 = (x, y, z, w) => (typeof THREE !== 'undefined' && THREE.Vector4) ? new THREE.Vector4(x, y, z, w)
    : { x, y, z, w, set(a, b, c, d) { this.x = a; this.y = b; this.z = c; this.w = d; return this; } };
  const U_TONE1 = { value: V4(1, 0, 1, 0) }, U_GTONE = { value: V4(1.09, 0.51, 1, 0) };
  for (const k in PLANT) PLANT[k].tone = { value: V4(1, 0, 1, 0) };
  PLANT.shrub.tone.value.set(1.37, 0.59, 0.85, 0);   // (the user's look, above)
  PLANT.tree.tone.value.set(1, 0, 1, 0);   // (the 3D trees' tone, its own line for the plant desk's values - neutral = as before, bit for bit; GATE COVER 24 reads it)
  // WS-798 (above FOOT_VS): the foot - x the share of the ground's colour and light at the root (0 = today), y up to which share of the tuft's top
  const U_GFOOT = { value: V4(0, 0.36, 0, 0) };
  // WS-798 THE DAYLIGHT MATCH: the grass's diffuse light x (1 + U_GDAYK x w), w = smoothstep over the sun's elevation from DAY_EL[0] (nothing at or
  // under it: the low-sun look the user tuned, 26 Dec, untouched) to DAY_EL[1] (all of it) - the sun read from DAY_CLOCK four times a second.
  // 0 = today to the byte (x 1.0). Live: TREE_LEAF.grassDay (the plant desk's daylight dial); TREE_LEAF.grassDayW() the weight now
  const U_GDAYK = { value: 0.8 }, DAY_EL = [20, 50]; let dayAt = -1e9, dayW = 0;
  const dayWeight = () => { const t = performance.now(); if (t - dayAt > 250) { dayAt = t; let el = 0; try { el = window.DAY_CLOCK.day().sunEl; } catch (e) {}
    const x = Math.max(0, Math.min(1, (el - DAY_EL[0]) / (DAY_EL[1] - DAY_EL[0]))); dayW = x * x * (3 - 2 * x); } return dayW; };
  const U_GDAY = { get value() { return U_GDAYK.value !== 0 ? 1 + U_GDAYK.value * dayWeight() : 1; } };
  for (const k in PLANT) { const P = PLANT[k]; P.wrap = { get value() { return U_WRAP.value * P.wrapK.value; } }; P.sss = { get value() { return U_SSS.value * (P.sssK.value >= 0 ? P.sssK.value : P.wrapK.value); } }; }
  const GSPEC_FS = 'reflectedLight.directSpecular *= uGSpec; reflectedLight.indirectSpecular *= uGSpec;\n#if NUM_DIR_LIGHTS > 0\nif (uGBack > 0.0) { float _gb = max(0.0, dot(-geometryViewDir, normalize(directionalLights[0].direction))); reflectedLight.directDiffuse *= 1.0 - uGBack * _gb * _gb; }\n#endif\n' +
    '{ vec3 _tw = vec3(1.0 + 0.15 * uGTone.y, 1.0, 1.0 - 0.15 * uGTone.y) * (uGTone.x * uGDay); reflectedLight.directDiffuse *= _tw; reflectedLight.indirectDiffuse *= _tw;\n' +
    '  if (uGTone.z != 1.0) { const vec3 _lw = vec3(0.2126, 0.7152, 0.0722); reflectedLight.directDiffuse = mix(vec3(dot(reflectedLight.directDiffuse, _lw)), reflectedLight.directDiffuse, uGTone.z);\n' +
    '    reflectedLight.indirectDiffuse = mix(vec3(dot(reflectedLight.indirectDiffuse, _lw)), reflectedLight.indirectDiffuse, uGTone.z); } }';   // (PLANT-DESK tone)
  const GROUND_FS = 'if (uGround > 0.0) { normal = normalize(mix(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), uGround)); nonPerturbedNormal = normal; }';
  // A PLANT'S OWN SHARE (VEG-LOOK): a uniform of its own with its share by day; at night the moon's rise (CROWN_MOON) lifts it as it lifts the trees'. The
  // trees' own day share (render_world LEAFK.crown) no longer reaches the grass, the ferns or the lawn (it had, by accident, since 19 Dec)
  const CROWN_OWN = []; let CROWN_MOON = 0;
  const crownOwn = day => { const u = { day, value: Math.max(day, CROWN_MOON) }; CROWN_OWN.push(u); return u; };
  const CROWN_VS = 'if (uCrownN > 0.0) { vec3 _cn = normalize(vec3(position.x, length(position.xz) * 0.55 + 0.01, position.z)); objectNormal = normalize(mix(objectNormal, _cn, uCrownN)); }';
  // BY DAY, IN PART (the user 19 Dec: "try it for the full 3d models too. That might be the softness we've been missing all along"): a share of the
  // crown on a card whose back face three flips - the flip must turn the card's own half and leave the crown's: the crown goes to the fragment.
  // (undone whole over 0.5 as it was, or not at all under, the backs came out as pale blotches)
  const CROWN_V = '{ vec3 _cv = vec3(position.x, length(position.xz) * 0.55 + 0.01, position.z);\n#ifdef USE_BATCHING\n_cv = mat3(batchingMatrix) * _cv;\n#endif\n#ifdef USE_INSTANCING\n_cv = mat3(instanceMatrix) * _cv;\n#endif\nvCrownV = normalize(normalMatrix * _cv); }';
  const CROWN_FS = 'if (uCrownN > 0.0 && faceDirection < 0.0) { normal = normalize(normal + 2.0 * uCrownN * normalize(vCrownV)); nonPerturbedNormal = normal; }';
  const EDGE_GLSL = [
    'if (uBakeAlb > 0.5) {',
    '  diffuseColor.a = diffuseColor.a >= uCut ? 1.0 : 0.0;',
    '} else if (uSharp > 0.0) {',
    '  float _aw = max(fwidth(diffuseColor.a), 1e-5) * mix(1.0, uSoft.z, smoothstep(uSoft.x, uSoft.y, length(vViewPosition)));',
    '  diffuseColor.a = clamp((diffuseColor.a - uCut) / _aw * uSharp + 0.5, 0.0, 1.0);',
    '}',
  ].join('\n');
  const HOOKED = [];
  // `tint` is the collection's row; `cut` the part's own cutoff (foliage only)
  function hookLeaf(mat, isLeaf, tint, cut, kind) {
    mat.userData.uLeaf = { value: isLeaf ? 1 : 0 };
    mat.userData.still = RIGID_KINDS.includes(kind);
    mat.userData.kind = kind || 'tree';   // G1385: whose master (KIND_MASTER) it rides
    mat.userData.tint = tint || {};
    mat.userData.uHue = { value: 0 }; mat.userData.uSat = { value: 1 }; mat.userData.uLight = { value: 1 };
    mat.userData.uCut = { value: isLeaf ? (cut || 0.5) : 0 };
    mat.userData.uFlat = { value: 1 }; mat.userData.uFlatMean = { value: 0.4 };   // uFlat 1 = the texel as it is (the bench's dial: contrast 1 = no flattening)
    if (kind === 'shrub' && isLeaf) pickShrub(mat);
    retint(mat);
    HOOKED.push(mat);
    mat.onBeforeCompile = sh => {
      sh.uniforms.uLeaf = mat.userData.uLeaf;
      if (typeof ATMO !== 'undefined') ATMO.inject(sh);   // S4: the aerial-perspective sampler (a hook of its own loses the prototype's)
      { const cov = isLeaf && kind === 'cover';   // (GRASS-GROUND: a cover plant's own share of the ground's light)
        const PL = isLeaf && !cov ? PLANT[kind === 'shrub' ? 'shrub' : (kind || 'tree') === 'tree' ? 'tree' : ''] : null;   // (PLANT-SPEC)
        sh.uniforms.uWrap = cov ? U_WRAP_COVER : PL ? PL.wrap : U_WRAP; sh.uniforms.uSSS = cov ? U_SSS_COVER : PL ? PL.sss : U_SSS; sh.uniforms.uGround = cov ? U_GGROUND : U_GZERO;
        sh.uniforms.uGSpec = cov ? U_GSPEC : PL ? PL.spec : U_ONE; sh.uniforms.uGBack = cov ? U_GBACK : PL ? PL.back : U_GZERO; sh.uniforms.uGTone = cov ? U_GTONE : PL ? PL.tone : U_TONE1; sh.uniforms.uGDay = cov ? U_GDAY : U_ONE; }
      sh.uniforms.uSSSP = U_SSSP; sh.uniforms.uAoBake = U_AO; sh.uniforms.uBark = U_BARK;
      sh.uniforms.uBakeAlb = U_BAKEALB;
      sh.uniforms.uHue = mat.userData.uHue; sh.uniforms.uSat = mat.userData.uSat;
      sh.uniforms.uLight = mat.userData.uLight;
      sh.uniforms.uCut = mat.userData.uCut; sh.uniforms.uSharp = U_SHARP; sh.uniforms.uSoft = U_SOFT; sh.uniforms.uCrownN = mat.userData.uCrownN || U_CROWN;   // (a bush's own, cover_ring.js: round by day too)
      sh.uniforms.uFlat = mat.userData.uFlat; sh.uniforms.uFlatMean = mat.userData.uFlatMean;
      sh.uniforms.uWind = windOf(mat);
      sh.uniforms.uTRoot = U_TROOT; sh.uniforms.uTRootK = U_TROOTK; sh.uniforms.uTTop = mat.userData.uTTop || U_TTOP_OFF;   // (TREELIGHT: the trees' foot)
      { let vs = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAoV = aoV;\n' + TROOT_VS);
        vs = swayOnce(vs);   // a tree sways on its foot's phase (the one law; it was gl_InstanceID's, which a rebuilt block re-sorts)
        vs = declOnce(vs, SWAY_DECL);
        vs = declOnce(vs, 'varying float vAoV;');
        vs = declOnce(vs, 'attribute float tTop; uniform float uTTop; varying float vTH; varying vec2 vTR;');
        if (isLeaf) { vs = declOnce(vs, 'uniform float uCrownN;'); vs = vs.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + CROWN_VS).replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\n' + CROWN_V); vs = declOnce(vs, 'varying vec3 vCrownV;'); }
        sh.vertexShader = declOnce(vs, 'attribute float aoV;'); }
      if (mat.userData.fade) fadeInject(sh, mat.userData.fadeSet, mat);
      // A LEAF READS THE SHADOW MAP WITH FOUR TAPS, NOT SOFT. The renderer's
      // PCFSoft (the aeroplane's, kept) costs ~16 taps a fragment, and a
      // dense stand on the supersampled tier is the most fragments the frame
      // has: measured 117 ms with it, 54 with plain PCF, on a frame that was
      // 49 before the fill received at all (tools/tree_perf.js). The define
      // comes from the renderer's prefix; undefining it here, before the
      // chunk that reads it, is the material's own choice.
      sh.fragmentShader = '#ifdef SHADOWMAP_TYPE_PCF_SOFT\n#undef SHADOWMAP_TYPE_PCF_SOFT\n#define SHADOWMAP_TYPE_PCF\n#endif\n' +
        'uniform float uLeaf, uWrap, uSSS, uSSSP, uAoBake, uBakeAlb, uGround, uGSpec, uGBack, uGDay;\nuniform vec4 uGTone;\n' +
        'uniform float uHue, uSat, uLight, uCut, uSharp, uFlat, uFlatMean, uCrownN;\nuniform vec4 uSoft;\nuniform vec3 uBark;\nvarying float vAoV;\nuniform vec4 uTRoot;\nuniform float uTRootK;\nvarying float vTH;\nvarying vec2 vTR;\n' + (isLeaf ? 'varying vec3 vCrownV;\n' : '') +
        sh.fragmentShader
          .replace('#include <map_fragment>',
            '#include <map_fragment>\n' + TINT_LIVE + '\n' + TROOT_FS + (isLeaf ? '\n' + EDGE_GLSL : ''))
          .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (isLeaf ? CROWN_FS + '\n' + GROUND_FS : ''))
          .replace('#include <lights_fragment_end>',
            '#include <lights_fragment_end>\n' + LEAF_GLSL)
          .replace('#include <aomap_fragment>', GSPEC_FS + '\n#include <aomap_fragment>');   // (GRASS-SPEC)
      if (isLeaf && kind !== 'flower' && (NOSPEC || (!DESK && (kind || 'tree') === 'tree'))) sh.fragmentShader = noSpecFS(sh.fragmentShader);   // (PLANT-NOSPEC; the trees' leaves always)
    };
    return mat;
  }
  // the big bushes' pick on one leaf material: the contrast waits for the picture (its mean), with no timer - the maps' own promise
  function pickShrub(mat) {
    const U = mat.userData; U.pick = SHRUB_PICK; U.uBushR = U.uCrownN = crownOwn(SHRUB_PICK.round);
    const measure = () => { const M = pictureMean(mat.map); if (M === null) return false; U.uFlatMean.value = M; U.uFlat.value = SHRUB_PICK.flat; return true; };
    if (!measure()) treeMapsReady().then(measure);
  }
  function retint(mat) {
    const P = mat.userData.pick || NO_PICK;   // (VEG-LOOK: a plant's own light and colour, x everything before it)
    const t = mat.userData.tint, leaf = mat.userData.uLeaf.value > 0.5, kind = mat.userData.kind, K = KIND_MASTER[kind];
    mat.userData.uHue.value = leaf ? (t.hue || 0) + MASTER.hue + (K ? K.hue : 0) : 0;
    if (kind === 'cover') {   // the cover ring's rule (G551), every part: the species' sat and light on the bench's master
      mat.userData.uSat.value = (t.sat === undefined ? 1 : t.sat) * COVER_BASE.sat * K.sat * P.sat;
      mat.userData.uLight.value = (t.light === undefined ? 1 : t.light) * COVER_BASE.light * K.light * P.light;
      return;
    }
    mat.userData.uSat.value = leaf ? (t.sat === undefined ? 1 : t.sat) * MASTER.sat * (K ? K.sat : 1) * P.sat : 1;
    mat.userData.uLight.value = (leaf ? (t.light === undefined ? 1 : t.light)
                                      : (t.bark === undefined ? 1 : t.bark)) * MASTER.light * treeLight(kind) * (K ? K.light : 1) * SHADE.k * P.light;
  }
  // the sway's uniform, for the climate's link to fill (K4)
  if (typeof window !== 'undefined') window.TREE_WIND = U_WIND;
  const treeLeaf = {
    // the impostor material lights its sheet with the same terms and dials
    uniforms: { uWrap: U_WRAP, uSSS: U_SSS, uSSSP: U_SSSP, uAoBake: U_AO },
    terms: LEAF_TERMS,
    tintGlsl: TINT_GLSL,
    rigidKinds: RIGID_KINDS,   // the kinds that never sway (GATE SWAY 5)
    swayGlsl: SWAY_DECL,   // the one sway law (LOOK-1, 2 Dec): the impostor cards call treeSway with the same foot and height
    swayMark: SWAY_MARK,
    grassGround: U_GGROUND, grassSpec: U_GSPEC, grassWrapK: U_GWRAPK, grassBack: U_GBACK, grassSSSK: U_GSSSK, grassTone: U_GTONE, grassFoot: U_GFOOT, grassDay: U_GDAYK, grassDayW: dayWeight, plant: PLANT, noSpec: NOSPEC,   // GRASS-SPEC (above U_GSPEC)   // GRASS-GROUND's dial (live: TREE_LEAF.grassGround.value; 0 = the grass in the trees' light, as before)
    treeRoot: U_TROOT, treeRootK: U_TROOTK, treeLightOld: TREELIGHT_OLD, trootRnd: TROOT_RND, trootLaw: TROOT_LAW,   // TREELIGHT: the trees' foot, the cards' uIRoot (render_world) the same object
    rootFloor: U_ROOT_FLOOR, rootFloorFs: ROOT_FLOOR_FS,   // WS-064: the root's floor (live: TREE_LEAF.rootFloor.value; 0 = before)
    // the ring's fade (G454.13): the hook and the four dials, shared by every faded material
    wideMat: (THREE, base, n) => { const U = base.userData, url = ((typeof FLYDIY_ASSET_BASE !== 'undefined') ? FLYDIY_ASSET_BASE : '') + 'media/tex/trees/' + (GRASS_WIDE[n] || GRASS_WIDE[3]);
      const m = MATLIB.shared(THREE, 'cut', { map: texture(THREE, url, true, Math.round(255 * U.uCut.value)), side: THREE.DoubleSide, alphaTest: 0.01, alphaToCoverage: true, transparent: false, roughness: 1, metalness: 0 },
        'tree:grass_wide' + n, 'forest / tree library / leaves and bark');
      if (!m.userData.uLeaf) { hookLeaf(m, true, U.tint, U.uCut.value, U.kind); m.name = 'grass_wide' + n; }
      return m; },   // GRASS-TRIO: the reed's material on the wide picture
    fadeHook: fadeHook, upHook: upHook, hookLeaf: hookLeaf,   // hookLeaf: GATE COVER builds a leaf the way the loader does
    // what the loader holds (bytes): the decoded rungs and the coverage mip chains
    memory: () => { let geo = 0, mip = 0, n = 0; for (const b of BUILT.values()) for (const q of b.parts) { n++; for (const k in q.geo.attributes) geo += q.geo.attributes[k].array.byteLength; if (q.geo.index) geo += q.geo.index.array.byteLength; }
      for (const t of TEX.values()) if (t.mipmaps) for (const m of t.mipmaps) mip += m.data ? m.data.byteLength : 0; return { parts: n, geoMB: +(geo / 1048576).toFixed(1), mipMB: +(mip / 1048576).toFixed(1), textures: TEX.size }; },
    fade: (near, reach, taper, agl, set) => { const F = set || FADE_GLOBAL; if (near !== undefined) F.near.value = near; if (reach !== undefined) F.reach.value = reach;
      if (taper !== undefined) F.taper.value = taper; if (agl !== undefined) F.agl.value = agl; return [F.near.value, F.reach.value, F.taper.value, F.agl.value]; },
    // G2563 / G2564: a fade set of a material's own (fadeHook's second argument), and the size fade on a set (0 = off: distance alone)
    fadeSet, fadeOwn: (mat, set) => { if (mat && mat.userData.fade && (mat.userData.fadeSet || null) !== (set || null)) { mat.userData.fadeSet = set || null; mat.needsUpdate = true; } },
    fadeSize: (k, href, set, smax) => { const F = set || FADE_GLOBAL; if (k != null) F.size.value = k; if (href != null) F.href.value = href; if (smax != null) F.smax.value = smax; return [F.size.value, F.href.value, F.smax.value]; },
    // G670: the grow's clock (s; the ring's aBorn are on it), its band and its time; null leaves a term as it is
    grow: (now, band, secs) => { if (now != null) U_FADE_NOW.value = now; if (band != null) U_FADE_BAND.value = band; if (secs != null) U_FADE_GROW.value = secs;
      return [U_FADE_NOW.value, U_FADE_BAND.value, U_FADE_GROW.value]; },
    // a collection's own row, live on every material that wears it (the
    // rows are shared by reference with the payload's `tint`) and on its
    // impostors through tintGlsl; TREE_LEAF.collections() lists them
    collections: () => (PACK ? PACK.collections : []).map(c => ({ name: c.name, kind: c.kind || 'tree', tint: c.tint || (c.tint = {}) })),
    tintOf: (name, o) => {
      const c = (PACK ? PACK.collections : []).find(x => x.name === name);
      if (!c) return null;
      c.tint = c.tint || {};
      for (const k of ['hue', 'sat', 'light', 'bark']) if (o && o[k] !== undefined) c.tint[k] = +o[k];
      for (const m of HOOKED) if (m.userData.tint === c.tint) retint(m);
      return Object.assign({}, c.tint);
    },
    bake: U_BAKEALB,
    get: () => Object.assign({}, LEAF),
    set: o => { for (const k of ['wrap', 'sss', 'sssp', 'ao']) if (o[k] !== undefined) LEAF[k] = +o[k];
      U_WRAP.value = LEAF.wrap; U_SSS.value = LEAF.sss; U_SSSP.value = LEAF.sssp; U_AO.value = LEAF.ao;
      return Object.assign({}, LEAF); },
    // the master tint over every collection, and the edge sharpen:
    // TREE_LEAF.tint({ light: 1.2 }), TREE_LEAF.sharp(0) for the plain cutoff
    master: () => Object.assign({}, MASTER),
    // BARK-FILL (above): TREE_LEAF.bark({ ao, least, gain })
    bark: o => { for (const k in o || {}) if (k in BARK && isFinite(+o[k])) BARK[k] = +o[k]; U_BARK.value.x = BARK.ao; U_BARK.value.y = BARK.least; U_BARK.value.z = BARK.gain; return Object.assign({}, BARK); },
    // G1975: the shade compensation (see SHADE); returns it
    shadeK: k => { if (k !== undefined && isFinite(+k) && +k > 0 && +k !== SHADE.k) { SHADE.k = +k; for (const m of HOOKED) retint(m); } return SHADE.k; },
    tint: o => { for (const k of ['hue', 'sat', 'light']) if (o[k] !== undefined) MASTER[k] = +o[k];
      for (const m of HOOKED) retint(m); return Object.assign({}, MASTER); },
    // G1385: the grass's ('cover') and the bushes' ('shrub') own master over their kind - TREE_LEAF.kindTint('cover', { sat: 0.8 })
    kinds: () => Object.keys(KIND_MASTER),
    kindMaster: kind => (KIND_MASTER[kind] ? Object.assign({}, KIND_MASTER[kind]) : null),
    kindTint: (kind, o) => { const K = KIND_MASTER[kind]; if (!K) return null;
      for (const k of ['hue', 'sat', 'light']) if (o && o[k] !== undefined && isFinite(+o[k])) K[k] = +o[k];
      if (kind === 'flower') flowerSync();
      for (const m of HOOKED) if (m.userData.kind === kind) retint(m); return Object.assign({}, K); },
    flowerHook,   // G2566: a flower material takes the flowers' kind master (cover_ring.js flowerMat)
    retint: mat => { if (mat && mat.userData && mat.userData.uLeaf) retint(mat); },
    sharp: v => { if (v !== undefined) U_SHARP.value = +v; return U_SHARP.value; },
    // LOOK-1: TREE_LEAF.soft({ from: 200, to: 800, leaf: 3, imp: 2 }) - the far edges' width (1, 1 = today)
    soft: o => { const v = U_SOFT.value; if (o) { if (o.from !== undefined) v.x = +o.from; if (o.to !== undefined) v.y = +o.to;
      if (o.leaf !== undefined) v.z = Math.max(1, +o.leaf); if (o.imp !== undefined) v.w = Math.max(1, +o.imp); }
      return { from: v.x, to: v.y, leaf: v.z, imp: v.w }; },
  };

  // Build one subject's rung, ONCE. Later calls hand out the same buffers:
  // a forest of six hundred firs uploads one fir.
  //
  // `series` picks the ladder: 'rungs' (the specimen, furnished to the ground -
  // the default), 'stand' (the tree inside a wood: top third only, on a stick)
  // or 'snag' (the standing dead one). A series the payload does not carry
  // falls back to the specimen, so an older payload still builds.
  function treeBuild(THREE, k, lod, series) {
    const ser = series || 'rungs';
    const cacheKey = k + '#' + ser + '#' + (lod || 0);
    let built = BUILT.get(cacheKey);
    if (built) return built;
    const found = treeList('all').find(e => e.key === k);
    if (!found) throw new Error('trees: unknown subject ' + k);
    const bin = BINS.get(found.col.name);
    if (!bin) throw new Error('trees: ' + found.col.name + ' not warmed');
    const ladder = (found.sub[ser] && found.sub[ser].length) ? found.sub[ser] : found.sub.rungs;
    const rung = ladder[Math.min(lod || 0, ladder.length - 1)];
    const parts = [];
    for (const p of rung.parts) {
      const d = decodeTreePart(found.sub.bb, p, bin);
      if (!TREELIGHT_OLD) { stickBark(d, p, found.sub); if (d.mode !== 'MASK' && d.mode !== 'BLEND') stickWind(d); }   // WS-878: a generated stem (a far rung's, a stand's) wears its real trunk's patch of the bark
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(d.pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(d.nrm, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(d.uv, 2));
      g.setAttribute('aoV', new THREE.BufferAttribute(d.ao, 1));
      g.setAttribute('tTop', new THREE.BufferAttribute(new Uint8Array(d.ao.length).fill(ownTop(found)), 1));   // (WS-939)
      g.setIndex(new THREE.BufferAttribute(d.idx, 1));
      const M = (found.col.materials || {})[d.mat] || {};
      const cutout = M.mode && M.mode !== 'OPAQUE';
      // the bench's rule: the pack's own MASK cutoff is the floor, the
      // collection's `alpha` dial can only raise it
      const T = found.col.tint || {};
      const cut = cutout ? (Math.max(M.cutoff || 0, T.alpha || 0) || 0.5) : 0;
      // ONE MATERIAL PER RECORD (AS4a M2, G921). A part's material is its map, its cutout and its collection's tint
      // row - nothing of the subject, the series or the rung - so every subject and rung of a collection that wears
      // one map wears ONE material (MATLIB's, scoped to the collection: the tint and the cutoff are the collection's,
      // uniforms of the material). The kinds the cover ring dresses in place (its fade, its master, its contrast: a
      // cover, a shrub, debris, a rock) keep a material per series and rung as well, so the ring's rung never
      // dresses a rung a premises garden draws.
      const scope = 'tree:' + found.col.name + '|' + (cutout ? 'leaf' : 'bark') + '|' + cut + (isTree(found.col) ? '' : '|' + ser + '|' + (lod || 0));
      const params = {
        map: M.base ? texture(THREE, rockCliff(found.col) || M.base, true,
          cutout && M.coverageMips ? Math.round(255 * cut) : null) : null,
        side: cutout ? THREE.DoubleSide : THREE.FrontSide,
        // the sharpen owns the cutout (uCut); the hard test only kills the
        // empty texels, and the eight-sample buffer resolves the edge
        alphaTest: cutout ? 0.01 : 0, alphaToCoverage: !!cutout,
        transparent: false, roughness: 1, metalness: 0,
      };
      let mat = MATLIB.shared(THREE, cutout ? 'cut' : 'std', params, scope, 'forest / tree library / leaves and bark');
      if (!mat.userData.uLeaf) { if (!TREELIGHT_OLD && isTree(found.col)) mat.userData.uTTop = { value: treeTop(found.col) };   // (TREELIGHT: the collection's mean top)
        hookLeaf(mat, !!cutout, T, cut, found.col.kind || 'tree'); mat.name = d.mat; }
      parts.push({ geo: g, mat: mat, cutout: !!cutout });
    }
    if (isTree(found.col)) parts.rung = rung;   // IMP-SHARE: the record these parts were made from (a dead tree's stand and snag are its rungs)
    built = { parts: parts, bb: found.sub.bb, h: found.sub.h,
              tris: rung.tris, col: found.col, sub: found.sub, series: ser, lod: rung.lod,
              // the stand series is drawn STRETCHED - a dial, not geometry; see
              // tree_prep.py's gen_rung on why it cannot be baked
              scaleY: (ser === 'stand' && isTree(found.col) && found.col.kind !== 'dead' && found.col.place && found.col.place.crownH) || 1 };
    BUILT.set(cacheKey, built);
    return built;
  }

  if (typeof window !== 'undefined') {
    window.TREE_PACK_REG = PACK;
    window.treeWarm = treeWarm;
    window.treeReady = treeReady;
    window.treeReach = treeReach;
    window.treeReachOf = treeReachOf;
    window.treeWanted = treeWanted;
    window.treeList = treeList;
    window.treeTrunk = treeTrunk;
    window.treeBuild = treeBuild;
    window.treeMapsReady = treeMapsReady;
    // (moon: the night's share alone, for the plants with a day share of their own)
    treeLeaf.crownN = (k, moon) => { if (k !== undefined) { U_CROWN.value = k; CROWN_MOON = moon || 0; for (const u of CROWN_OWN) u.value = Math.max(u.day, CROWN_MOON); } return U_CROWN.value; };
    treeLeaf.grassHoldFs = GRASS_HOLD_FS; treeLeaf.crownOwn = crownOwn; treeLeaf.shrubPick = SHRUB_PICK;
    window.TREE_LEAF = treeLeaf;
  }
})();
