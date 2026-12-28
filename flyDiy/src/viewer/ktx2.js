// ===========================================================================
// KTX2 / BASIS UNIVERSAL IN THE PAGE (G917, AS3) - futureDesigns/ASSETS-2026-09-27.md §5.3 M8
// ===========================================================================
// A KTX2 file is a Basis Universal texture (ETC1S or UASTC) with its mips inside. The page does not decode it: three's
// KTX2Loader (vendor/ktx2/ktx2_loader.js, three@0.186, tools/vendor_three.js) hands the bytes to the Basis TRANSCODER
// running in WEB WORKERS (vendor/ktx2/basis_transcoder.js + .wasm), which rewrites the blocks into the compressed
// format this GPU samples natively (BC7 on a desktop, ASTC / ETC2 on a phone, BC1-3 where BC7 is missing). What
// comes back is already GPU-ready: no Image decode, no RGBA copy, no mip generation on the main thread, and a
// quarter of the GPU memory of the RGBA8 texture it replaces (1 B/texel instead of 4 x 4/3 with mips).
//
// LAZY AND UP FRONT. Nothing here loads at page load: the first KTX2 asked for (the shed's props, in the garage's boot;
// the ground library in the roll-out's world step - both under the loading screen, which waits for them) appends the
// loader (FLYDIY_LAZY's map, build.js MANIFEST.lazy) and starts the workers, which fetch the transcoder. The transcodes
// run beside the main thread while the screen is up; the workers stay for a later grow (a road of a new class).
//
// THE FALLBACK. KTX2.off() names why the page will NOT take this path, and every caller then loads what it loaded
// before AS3 (the ground: the raw cooked layers): ?ktx2=0 in the URL (the A/B switch: the old images, for the eye),
// localStorage flydiy.ktx2 = '0', no Worker, no WebAssembly, no renderer yet, or a GPU with no compressed format three
// can target (a transcode to RGBA32 would cost more than the old path). A file that fails to fetch or transcode also
// sends its caller back to the old path (GROUND_LIB: the whole pack, never a half-compressed array).
//
// PER FAMILY, FOR THE EYE: ?ktx2=ground,pier takes the KTX2 path for those families only (the rest load their old
// images) - the look-check's A/B one family at a time (HANDOVER G919). The families: ground (the splat's and the
// pavement's arrays), pier, props (the shed kit), chars (AS6, G936: the characters' budget set - tools/_cage_char.js).
//
//   KTX2.off(family)      -> null, or the reason (a string); without a family: the page-wide reasons only
//   KTX2.parse(bytes, family) -> Promise<{ mipmaps: [{ data, width, height }], width, height, format, type }> (one
//                            layer; rejects on any failure; the bytes are transferred)
//   KTX2.load(url, family) -> the same, fetched (ASSET_FETCH) and transcoded ONCE per url for the page
//   KTX2.stats()          -> { files, bytes, failed, fallbacks, target, off, workers, skipped }
//   KTX2.skip()           -> the levels the budget drops off the top (0 or 1; GFX.budget().mipSkip, G1230)
//   KTX2.dim(w)           -> the width a w-wide file lands at under that skip (its callers size their arrays by it)
//
// THE TOP MIP SKIPPED (G1230, MEM-BUDGET): a preset whose budget says mipSkip (potato) keeps a file's chain from its
// SECOND level: a quarter of the bytes held (the transcodes are kept per url, the props' and MATLIB's pages read them)
// and uploaded. Only a file with a chain to give (>= 2 levels) and >= SKIP_MIN wide on its top level; dim() is the
// same rule, so MATLIB's pages and the ground library's planes are sized as their layers land.
'use strict';
const KTX2 = (() => {
  const stats = { files: 0, bytes: 0, failed: 0, fallbacks: 0, target: null, off: null, workers: 0, skipped: 0 };
  const SKIP_MIN = 128;
  function skip() {
    if (typeof window === 'undefined') return 0;
    const q = (typeof location !== 'undefined' && location.search) || '';
    const m = /[?&]mipskip=([01])(?:&|$)/.exec(q); if (m) return +m[1];   // the A/B
    const G = window.GFX; return G && typeof G.budget === 'function' ? (G.budget().mipSkip | 0) : 0;
  }
  const dim = (w, sk) => ((sk === undefined ? skip() : sk) && w >= SKIP_MIN ? w >> 1 : w);
  const EXTS = ['EXT_texture_compression_bptc', 'WEBGL_compressed_texture_s3tc', 'WEBGL_compressed_texture_astc', 'WEBGL_compressed_texture_etc'];
  let loader = null, pending = null;
  // the families that have twins only where the memory savings are on (PERF-MEM, MEM_TRIAL('tex')): the prop loader asks the table for every picture, so a new family would
  // go live by its rows alone
  const TRIAL = ['animals'];
  function off(family) {
    if (family && TRIAL.includes(family) && !(typeof MEM_TRIAL === 'function' && MEM_TRIAL('tex'))) return 'the memory savings are off (?mem=tex)';
    if (typeof window === 'undefined') return 'no window';
    const q = (typeof location !== 'undefined' && location.search) || '';
    if (/[?&]ktx2=0(?:&|$)/.test(q)) return 'ktx2=0';
    const only = /[?&]ktx2=([a-z,]+)(?:&|$)/.exec(q);
    if (only && family && only[1].split(',').indexOf(family) < 0) return 'ktx2=' + only[1] + ' (not ' + family + ')';
    try { if (localStorage.getItem('flydiy.ktx2') === '0') return 'flydiy.ktx2 = 0'; } catch (e) {}
    if (typeof Worker !== 'function') return 'no Worker';
    if (typeof WebAssembly !== 'object' || !WebAssembly) return 'no WebAssembly';
    const R = window.FLYDIY_RENDERER;
    if (!R || !R.extensions || typeof R.extensions.has !== 'function') return 'no renderer';
    if (!EXTS.some(e => R.extensions.has(e))) return 'no compressed texture format';
    return null;
  }
  const BASE = () => (typeof FLYDIY_ASSET_BASE !== 'undefined' ? FLYDIY_ASSET_BASE : '');
  // the loader's script, once: through the page's on-demand map when it has one (the versioned URL), else a tag
  function script() {
    if (typeof THREE !== 'undefined' && THREE.KTX2Loader) return Promise.resolve(true);
    if (typeof FLYDIY_LAZY === 'function' && typeof FLYDIY_LAZY_SRC !== 'undefined' && FLYDIY_LAZY_SRC.ktx2_loader) return FLYDIY_LAZY('ktx2_loader').then(r => !!r[0]);
    return new Promise(res => {
      const s = document.createElement('script'); s.async = false; s.setAttribute('data-lazy', 'ktx2_loader');
      s.onload = () => res(true); s.onerror = () => res(false);
      s.src = BASE() + 'vendor/ktx2/ktx2_loader.js'; s.setAttribute('src', s.src);
      (document.body || document.head).appendChild(s);
    });
  }
  function ready() {
    if (pending) return pending;
    pending = script().then(ok => {
      if (!ok || typeof THREE === 'undefined' || !THREE.KTX2Loader) throw new Error('ktx2: the loader did not load');
      const L = new THREE.KTX2Loader();
      L.setTranscoderPath(BASE() + 'vendor/ktx2/');
      stats.workers = Math.max(1, Math.min(4, ((typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 4) - 1));
      L.setWorkerLimit(stats.workers);
      L.detectSupport(window.FLYDIY_RENDERER);
      return (loader = L);
    });
    pending.catch(() => {});
    return pending;
  }
  // one file -> its transcoded mip chain. The bytes are TRANSFERRED to a worker (the caller's copy is gone after).
  function parse(bytes, family, sk) {
    if (sk === undefined) sk = skip();
    const why = off(family);
    if (why) { stats.off = why; return Promise.reject(new Error('ktx2 off: ' + why)); }
    return ready().then(L => new Promise((res, rej) => {
      const buf = bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength ? bytes.buffer : bytes.slice().buffer;
      const n = buf.byteLength;
      L.parse(buf, t => {
        if (!t || !t.mipmaps || !t.mipmaps.length || t.isCompressedArrayTexture || (t.image && t.image.depth > 1)) { stats.failed++; rej(new Error('ktx2: not a single-layer texture')); return; }
        stats.files++; stats.bytes += n;
        stats.target = stats.target || t.format;
        let mips = t.mipmaps, w = t.image.width, h = t.image.height;
        if (mips.length >= 2 && dim(w, sk) !== w) { mips = mips.slice(1); w = mips[0].width; h = mips[0].height; stats.skipped++; }   // G1230: the top level dropped
        res({ mipmaps: mips, width: w, height: h, format: t.format, type: t.type });
        t.mipmaps = []; t.dispose();
      }, e => { stats.failed++; rej(e instanceof Error ? e : new Error('ktx2: ' + e)); });
    }));
  }
  // ONE TRANSCODE PER URL for the page (two maps whose twins fold to one file - tools/ktx2_twins.js - ask for the same
  // url; the bytes are transferred to a worker, so a second parse of the same fetch would find them gone). A failure is
  // not kept: the next ask tries again.
  const LOADS = new Map();
  function load(url, family, sk0) {   // (sk0: the caller's own skip - PERF-MEM's swaps keep the picture's size on every preset)
    const sk = sk0 !== undefined ? sk0 : TRIAL.includes(family) ? 0 : skip(), key = sk ? url + '|skip' : url;   // (G1230: a budget changed in flight transcodes anew at its own size)
    let p = LOADS.get(key);
    if (p) return p;
    p = (typeof ASSET_FETCH === 'function' ? ASSET_FETCH(url) : Promise.reject(new Error('ktx2: no ASSET_FETCH'))).then(b => parse(b, family, sk));
    LOADS.set(key, p);
    p.catch(() => { if (LOADS.get(key) === p) LOADS.delete(key); });
    return p;
  }
  return { off, parse, load, ready, skip, dim, stats: () => Object.assign({}, stats, { off: off() }), _stats: stats };
})();
if (typeof window !== 'undefined') window.KTX2 = KTX2;

// PERF-MEM (19 Dec 2026; MEM_TRIAL('tex'), assets.js: by the preset, ?mem= the rig): THE BUILDINGS', THE SHEDS' AND THE TREES' SOLID PICTURES, COMPRESSED.
// Ten loaders make `new THREE.Texture(img)` and say needsUpdate when the picture lands; those pictures sit raw on the
// card (4 bytes a texel, 5.6 MB for a 1024). One place instead of ten: the needsUpdate door itself. A texture whose image is
// a shipped picture with a twin in a family of FAMS goes on as it always did - the raw picture is there at once, so no bake
// and no first frame ever meets an empty one - and when the twin has been transcoded (the workers) the texture is swapped
// to it: the same object, the raw copy freed. Most are swapped before they are drawn and never go up raw at all.
// - flipY: these textures keep three's default (the picture is turned over as it goes up), which a compressed one cannot:
//   their twins are encoded turned over ('|f' in the table, tools/ktx2_twins.js).
// - the picture stays reachable for who reads its texels (the town's stacks, the mean colours): TEX_IMAGE(t).
// - ONE COPY A PICTURE: every generator makes its own texture of the same Image, and three keeps one copy a SOURCE: the
//   textures of one picture share one (twin or raw). Same wrap, filter and anisotropy = one copy on the card.
// A twin that fails leaves the raw picture. ?mem=share: the sharing alone.
function TEX_IMAGE(t) { return (t && t.userData && t.userData.rawImage) || (t && t.image) || null; }
if (typeof window !== 'undefined') window.TEX_IMAGE = TEX_IMAGE;
(() => {
  if (typeof window === 'undefined' || typeof THREE === 'undefined' || !THREE.Texture || !THREE.Source || typeof MEM_TRIAL !== 'function' || typeof HTMLImageElement === 'undefined') return;
  const FAMS = ['house', 'walls', 'floor', 'trees', 'animals'];
  const P = THREE.Texture.prototype, D = Object.getOwnPropertyDescriptor(P, 'needsUpdate');
  const S = { swapped: 0, wereRaw: 0, waiting: 0, failed: 0, shared: 0, savedMB: 0, off: null, raw: {} };   // (raw: the pictures of 512 and over that stay raw, MB a piece)
  window.KTX2.mem = S;
  const RAW = new WeakMap(), TWIN = new Map(), MB = (w, h) => w * h * 16 / 3 / 1e6;
  const twinOf = t => {
    const src = t.image.currentSrc || t.image.src || '', i = src.indexOf('media/tex/'); if (i < 0 || typeof KTX2_TWINS !== 'function') return null;
    const rel = src.slice(i).split(/[?#]/)[0], f = t.flipY ? '|f' : '';
    for (const k of t.colorSpace === THREE.SRGBColorSpace ? ['color'] : ['normal', 'data']) { const r = KTX2_TWINS(rel, k + f); if (r && FAMS.includes(r.fam)) return r; }
    return null;
  };
  const raw = t => {   // the texture's own way, on the picture's one source
    const s = RAW.get(t.image);
    if (s && s !== t.source) { t.source = s; t.version++; S.shared++; } else { RAW.set(t.image, t.source); D.set.call(t, true); }
  };
  Object.defineProperty(P, 'needsUpdate', { configurable: true, enumerable: D.enumerable, get: D.get, set(v) {
    const img = this.image;
    if (v !== true || !(img instanceof HTMLImageElement) || !img.naturalWidth || (this.mipmaps && this.mipmaps.length)) return D.set.call(this, v);
    const twins = MEM_TRIAL('tex'); if (!twins && !MEM_TRIAL('share')) return D.set.call(this, v);   // (by the preset, known once gfx_settings.js ran)
    raw(this);
    if (!twins || this.userData.twinAsked) return;
    const tw = twinOf(this), why = tw ? KTX2.off(tw.fam) : null;
    if (!tw || why) { if (why) S.off = why; if (Math.max(img.naturalWidth, img.naturalHeight) >= 512) S.raw[(img.currentSrc || img.src).split('/').slice(-2).join('/') + (this.flipY ? '|f' : '')] = +MB(img.naturalWidth, img.naturalHeight).toFixed(1); return; }
    this.userData.twinAsked = true; S.waiting++;
    const B = window.BOOT; if (B && B.expect) B.expect('propTex', 1);
    const done = () => { S.waiting--; if (B && B.landed) B.landed('propTex', true); };
    KTX2.load(tw.url, tw.fam, 0).then(r => {
      if (this.image !== img) return done();   // (its owner gave it another picture meanwhile)
      let s = TWIN.get(tw.url); if (!s) { s = new THREE.Source({ width: r.width, height: r.height }); s.needsUpdate = true; TWIN.set(tw.url, s); S.savedMB += MB(r.width, r.height) * 0.75; } else S.shared++;
      this.dispose();   // the raw copy, if it went up (three counts who wears it)
      this.userData.rawImage = img; this.userData.ktx2 = tw.url;
      this.source = s; this.isCompressedTexture = true; this.mipmaps = r.mipmaps; this.format = r.format; this.type = r.type;
      this.generateMipmaps = false; this.minFilter = r.mipmaps.length > 1 ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
      this.version++; S.swapped++; done();
    }).catch(() => { S.failed++; done(); });
  } });
})();
