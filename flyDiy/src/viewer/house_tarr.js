// house_tarr.js — THE TOWN ON TEXTURE ARRAYS (G574, the user: "performance optimization using texture arrays ...
// handling texture arrays and single material"). G566 merged a cell's house bags per DISTINCT material and still
// drew ~2 300 times over Jolene: a house finish is a material each (its paint, its dirt, its weather), so 929 of them
// stayed distinct. Here every finish (clapboard, shingle, trim, ...) is a LAYER of a stack, and what made two
// materials differ travels with the vertex: ONE float, the SLOT, an index into a small float table that carries the
// finish's colour, roughness, metalness, normal scale, its layers and uv transform, its paint and blend mode, its
// dirt, its age, the house's own dirt line / punch / noise and the weather clouds. A cell of the town is then a
// handful of draws: the plain bags on one material, the glass (and the lit windows) on another.
//
//   HOUSE_TARR.make(THREE, opts) -> T                      opts: { px (the layer size, 512), onReady(), bc7() (HOUSE-BC7: can the card sample it) }
//     T.classify(mesh)   -> null | { kind: 'plain' | 'glass', key }   (can this bag ride the arrays - and on what)
//     T.begin()          the slot registry and the layer wish list start over (a rebake)
//     T.merge(list, kind, side) -> BufferGeometry                      world space, the sag baked, aSlot per vertex
//     T.end()            the table uploaded; returns false (and builds the arrays, then calls onReady) when a layer
//                        the bake asked for is not in the stack yet - the caller keeps its G566 bake until then
//     T.material(kind, side, dith, bare, far)   the shared town materials (MATLIB's `house` shape, C3b); far: the lod-1
//                        far town's band (opts.lod.far, G1395) instead of the near rung's
//     T.classifyMat(m) / T.slot(m, litBase) / T.hook(kind)   (C3b, G855: the town kit) a finish's kind and its slot
//                        without a mesh; the town program's text (the generator's hook + the edits + the uniforms)
//                        opts.lod = { U, decl, glsl } (G801, render_premises' LOD band): the host's uniforms, their
//                        declaration and a fragment block run first in main - the near rung's dithered exit at the lod-1
//                        edge; a program of its own (the cache key says so). G1395: + vdecl / vert (the vertex stage,
//                        after project_vertex: the house's radius per vertex) and far = { glsl, vdecl, vert } (the far rung's)
//     T.lit              { value }: the lamps' factor for the lit panes (render_premises' LAMPS drives it)
//     T.stats            { layers, nrLayers, slots, mb, builds, where (worker | page), packMs, check }   (G845)
//
// THE LOOK IS THE HOUSE'S OWN SHADER, NOT A COPY. The town material's hook is the house generator's (shadeHouse +
// cloudWeather, or shadeGlass) run on the program as it is, then four edits: the finish's uniforms become globals
// filled from the slot at the top of main; the map / roughness / metalness / normal-map chunks sample the arrays; the
// material colour is the slot's; the ridge sag (a vertex-shader bend in the house's own frame) is 0 because the merge
// bakes it into the positions. G581 mended three dials the house shader had never drawn, and the town follows: the
// map's scale (uUvK) is folded into the slot's uv transform and the courses' wander (uWander) rides the slot's spare
// .w, added to the array uv exactly as wanderUV adds it to the house's; the house's world height (uDirtY0) is folded
// into the slot's dirt line; the glass's own envMapIntensity (uGlassEnvK) rides its slot. So the dirt line, the punch,
// the paint blends, the noise, the clouds, the curtains and the lit panes are the very GLSL the house draws with;
// GATE TARR holds the edits.
//
// WHAT RIDES AND WHAT DOES NOT (classify): a MeshStandardMaterial hooked by the house generator ONLY (its raw hook
// is the one shadeHouse / cloudWeather / shadeGlass left - a steel mix, a lot patch or any other hook wrapped over
// it fails the identity), opaque, no vertex colours, no emissive (the glass's own lit term aside), no map beyond
// map / normalMap / roughnessMap, the three sharing one uv transform, their images decoded. Everything else stays on
// G566's per-material merge, unchanged.
//
// THE ARRAYS are built on the CPU (splat_ground.js's recipe and its two rules, learned on ANGLE/D3D: an sRGB array
// upload came back GL_INVALID_VALUE, so the colour layers are linear bytes and the shader decodes; implicit
// texture() only, and here outside any branch). A layer is px x px: 1024 sets are halved, 256 sets doubled. The
// rows are flipped on the canvas (three uploads a plain texture with flipY; an array cannot), so uv means what it
// meant. Colour: diff / paint. Normal + rough: the normal map's rgb, the rough map's green in alpha (what three
// reads). ~1.3 MB a layer at 512 with its mips.
'use strict';
const HOUSE_TARR = (() => {
  const NS = 9, TW = 1024;   // texels a slot; the table's width

  // the house generator's hooks, raw: the game's ATMO serves every hook wrapped (atmo.js: the prototype accessor keeps
  // the material's own in _atmoHook); a bench without ATMO has it as an own property
  const rawHook = m => Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile') ? m.onBeforeCompile : (m._atmoHook || null);
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

  // THE PASS (the arrays' bytes): A = the colour layers (an image, or [r, g, b] for a flat one), N = the normal + rough
  // pairs [n, r] (either may be null). packDrawer + packStack are SELF-CONTAINED - their text is the G845 worker's
  // source too (`doc` makes the canvas: the page's document, or the worker's OffscreenCanvas), so the page and the
  // worker draw the same bytes. A map may come DRAWN already (a Uint8ClampedArray: the page's own draw, G845) - and a
  // bitmap smaller than the layer is drawn 'low': Chrome scales an <img> UP bilinear even at 'high' (measured: an
  // ImageBitmap at 'low' is the <img>'s bytes; at 'high' it is bicubic, up to 8 levels off)
  function packDrawer(px, doc) {
    const S = px * px * 4;
    const cnv = doc.createElement('canvas'); cnv.width = cnv.height = px;
    const ctx = cnv.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingEnabled = true;
    return img => {
      if (Array.isArray(img)) { const d = new Uint8ClampedArray(S); for (let j = 0; j < S; j += 4) { d[j] = img[0]; d[j + 1] = img[1]; d[j + 2] = img[2]; d[j + 3] = 255; } return d; }
      if (ArrayBuffer.isView(img)) return img;
      ctx.imageSmoothingQuality = (typeof img.close === 'function' && (img.width < px || img.height < px)) ? 'low' : 'high';
      ctx.setTransform(1, 0, 0, -1, 0, px); ctx.clearRect(0, 0, px, px); ctx.drawImage(img, 0, 0, px, px); return ctx.getImageData(0, 0, px, px).data;
    };
  }
  function packStack(px, doc, A, N) {
    const S = px * px * 4, draw = packDrawer(px, doc);
    const dA = new Uint8Array(S * Math.max(1, A.length));
    A.forEach((img, i) => { dA.set(draw(img), i * S); for (let k = 3; k < S; k += 4) dA[i * S + k] = 255; });
    const dN = new Uint8Array(S * Math.max(1, N.length));
    N.forEach(([n, r], i) => {
      const o0 = i * S;
      if (n) dN.set(draw(n), o0); else for (let j = 0; j < S; j += 4) { dN[o0 + j] = 128; dN[o0 + j + 1] = 128; dN[o0 + j + 2] = 255; }
      if (r) { const rd = draw(r); for (let j = 0; j < S; j += 4) dN[o0 + j + 3] = rd[j + 1]; } else for (let j = 3; j < S; j += 4) dN[o0 + j] = 255;
    });
    return { dA, dN };
  }
  // the worker's source: the two functions' own text and one message - a map as its file's bytes (a Blob, decoded HERE),
  // a bitmap, or drawn already - the stacks back transferred, the bitmaps closed
  // HOUSE-BC7 (Perf Lead 16 Dec, the 3 GB card): with m.bc7 the COLOUR stack goes back as BC7 blocks with their mips, a quarter
  // of the raw bytes on the card (bc7_enc.js, its text pasted in as well); the same maps, no new file. The normals stay raw:
  // compressed they came back 2-5 degrees off
  const bc7Src = () => { const B = (typeof window !== 'undefined' && window.BC7) || (typeof BC7 !== 'undefined' ? BC7 : null); return B ? B.bc7Encode.toString() + '\n' + B.bc7Chain.toString() + '\n' : ''; };
  // the layers' chains as the array texture wants them: one buffer a mip, the layers one after the other
  function packBc7(px, d, n, chain) {
    const S = px * px * 4, out = [];
    for (let i = 0; i < n; i++) chain(d.subarray(i * S, (i + 1) * S), px, px).levels.forEach((L, l) => {
      if (!out[l]) out[l] = { data: new Uint8Array(L.data.length * n), width: L.width, height: L.height };
      out[l].data.set(L.data, i * L.data.length); });
    return out;
  }
  const PACK_WORKER_SRC = () => 'const packDrawer = ' + packDrawer.toString() + ';\nconst packStack = ' + packStack.toString() + ';\nconst packBc7 = ' + packBc7.toString() + ';\n' + bc7Src() + PACK_WORKER;
  const PACK_WORKER = `onmessage = async e => {
  const m = e.data, doc = { createElement: () => new OffscreenCanvas(1, 1) }, made = [];
  const own = x => (typeof Blob !== 'undefined' && x instanceof Blob) ? createImageBitmap(x).then(b => (made.push(b), b)) : x;
  try {
    const A = await Promise.all(m.A.map(own)), N = await Promise.all(m.N.map(p => Promise.all(p.map(own))));
    const r = packStack(m.px, doc, A, N);
    if (m.bc7) { const t0 = performance.now(), cA = packBc7(m.px, r.dA, Math.max(1, A.length), bc7Chain);
      postMessage({ dA: { mips: cA }, dN: r.dN, bc7Ms: Math.round(performance.now() - t0) }, cA.map(l => l.data.buffer).concat(r.dN.buffer)); }
    else postMessage({ dA: r.dA, dN: r.dN }, [r.dA.buffer, r.dN.buffer]);
  } catch (err) { postMessage({ err: String(err && err.message || err) }); }
  for (const b of made.concat(m.A, ...m.N)) if (b && typeof b.close === 'function') b.close();
};`;

  // THE EDITS, pure text (GATE TARR runs them on r186's own ShaderLib): `sh` after the house generator's hook
  const PLAIN_U = ['uDirtTop', 'uDirtY0', 'uDirtH', 'uDirtK', 'uSat', 'uCon', 'uAOd', 'uNoiseK', 'uNoiseS', 'uDirtCol', 'uDirtOwn', 'uPaintCol',
                   'uPaintMode', 'uDirtGain', 'uAgeDesat', 'uAgeDark', 'uWander', 'uUvK', 'uCloudK', 'uCloudMode', 'uSnowK'];
  const GLASS_U = ['uGlassWave', 'uGlassRough', 'uGlassFres', 'uLitK', 'uGlassEnvK'];
  const SAG_DECL = 'uniform float uSag, uSagL, uSagY0, uSagY1;';
  const SAG_ZERO = 'const float uSag = 0.0, uSagL = 1.0, uSagY0 = 0.0, uSagY1 = 1.0;';
  function globals(src, names, miss) {
    const seen = new Set();
    const out = src.replace(/uniform\s+(float|vec3)\s+([\w\s,]+);/g, (all, ty, list) => {
      const ns = list.split(',').map(s => s.trim());
      if (!ns.every(n => names.includes(n))) return all;
      ns.forEach(n => seen.add(n));
      return ty + ' ' + ns.join(', ') + ';';
    });
    for (const n of names) if (!seen.has(n)) miss.push(n);
    return out;
  }
  function rep(src, a, b, miss) { if (src.indexOf(a) < 0) { miss.push(a); return src; } return src.replace(a, () => b); }
  const FETCH = `
uniform highp sampler2D tTab;
flat varying float vSlot;
vec4 tFetch(int i) { int t = int(vSlot + 0.5) * ${NS} + i; return texelFetch(tTab, ivec2(t % ${TW}, t / ${TW}), 0); }
vec3 tCol; float tRough, tMetal;
`;
  // tLoad sits right above main: it assigns the hook's globals and the inlined envmap chunk's, declared below the head
  const PLAIN_LOAD = `
void tLoad() {
  vec4 a = tFetch(0), b = tFetch(1), c = tFetch(2), d = tFetch(3), e = tFetch(4), g = tFetch(5), h = tFetch(6), k = tFetch(7), l = tFetch(8);
  tCol = a.rgb; tRough = a.a; tMetal = b.x; tNS = b.yz; tAlbL = b.w; tNRL = c.x;
  tUvT = vec2(dot(c.yzw, vec3(vTUv, 1.0)), dot(d.xyz, vec3(vTUv, 1.0)));
  uPaintMode = d.w; uPaintCol = e.rgb; uDirtGain = e.a; uDirtOwn = g.rgb; uAgeDesat = g.a;
  uAgeDark = h.x; uDirtTop = h.y; uDirtH = h.z; uDirtK = h.w; uSat = k.x; uCon = k.y; uAOd = k.z; uNoiseK = k.w;
  uNoiseS = l.x; uCloudK = l.y; uCloudMode = l.z; uDirtCol = vec3(0.0); uDirtY0 = 0.0; uWander = l.w; uUvK = 1.0;
  uSnowK = 0.0;   // WS-140: a snowy building never rides the arrays (classifyMat): the town's snow is none
  // wanderUV's own offset (the scale is in the transform already)
  tUvT.y += uWander * (hNoise(vec3(vHouseP.x * 0.45, vHouseP.z * 0.45, vHouseP.y * 0.2 + 1.7)) * 2.0 - 1.0)
          + uWander * 0.35 * (hNoise(vec3(vHouseP.x * 2.1, vHouseP.z * 2.1, 3.3)) * 2.0 - 1.0);
}
`;
  const GLASS_LOAD = `
void tLoad() {
  vec4 a = tFetch(0), b = tFetch(1), c = tFetch(2);
  tCol = a.rgb; tRough = a.a; tMetal = b.x; uGlassWave = b.y; uGlassRough = b.z; uGlassFres = b.w; uLitK = c.x * tLit; uGlassEnvK = c.y;
}
`;
  const VERT_HEAD = 'attribute float aSlot;\nflat varying float vSlot;\nvarying vec2 vTUv;\n';
  function editPlain(sh, miss, SC) {
    sh.vertexShader = rep(VERT_HEAD + sh.vertexShader, SAG_DECL, SAG_ZERO, miss);
    sh.vertexShader = rep(sh.vertexShader, '#include <begin_vertex>', '#include <begin_vertex>\n  vSlot = aSlot; vTUv = uv;', miss);
    let f = globals(sh.fragmentShader, PLAIN_U, miss);
    f = 'uniform highp sampler2DArray tAlb, tNR;\nvarying vec2 vTUv;\n' + FETCH + `
float tAlbL, tNRL; vec2 tNS, tUvT;
vec3 tDecode(vec3 c) { return mix(pow(c * 0.9478672986 + vec3(0.0521327014), vec3(2.4)), c * 0.0773993808, vec3(lessThanEqual(c, vec3(0.04045)))); }
mat3 tFrame(vec3 eye_pos, vec3 surf_norm, vec2 uv) {
  vec3 q0 = dFdx(eye_pos.xyz), q1 = dFdy(eye_pos.xyz);
  vec2 st0 = dFdx(uv.st), st1 = dFdy(uv.st);
  vec3 N = surf_norm, q1perp = cross(q1, N), q0perp = cross(N, q0);
  vec3 T = q1perp * st0.x + q0perp * st1.x, B = q1perp * st0.y + q0perp * st1.y;
  float det = max(dot(T, T), dot(B, B)), scale = (det == 0.0) ? 0.0 : inversesqrt(det);
  return mat3(T * scale, B * scale, N);
}
` + f;
    f = rep(f, 'void main() {', PLAIN_LOAD + 'void main() {\n  tLoad();', miss);
    f = rep(f, 'vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( tCol, opacity );', miss);
    // both arrays sampled once each, in uniform control flow (the derivatives), and used by the slot's say-so
    f = rep(f, '#include <map_fragment>', '  vec4 tA = texture(tAlb, vec3(tUvT, max(tAlbL, 0.0)));\n  if (tAlbL >= 0.0) diffuseColor *= vec4(tDecode(tA.rgb), tA.a);', miss);
    f = rep(f, '#include <roughnessmap_fragment>', '  vec4 tN = texture(tNR, vec3(tUvT, max(tNRL, 0.0)));\n  float roughnessFactor = tRough;\n  if (tNRL >= 0.0) roughnessFactor *= tN.a;', miss);
    f = rep(f, '#include <metalnessmap_fragment>', '  float metalnessFactor = tMetal;', miss);
    f = rep(f, '#include <normal_fragment_maps>', '  mat3 ttbn = tFrame(-vViewPosition, normal, tUvT);\n' +
      '  #ifdef DOUBLE_SIDED\n  ttbn[0] *= faceDirection; ttbn[1] *= faceDirection;\n  #endif\n' +
      '  if (tNRL >= 0.0) { vec3 mapN = tN.xyz * 2.0 - 1.0; mapN.xy *= tNS; normal = normalize(ttbn * mapN); }', miss);
    sh.fragmentShader = f;
    return sh;
  }
  function editGlass(sh, miss, SC) {
    sh.vertexShader = rep(VERT_HEAD + sh.vertexShader, SAG_DECL, SAG_ZERO, miss);
    sh.vertexShader = rep(sh.vertexShader, '#include <begin_vertex>', '#include <begin_vertex>\n  vSlot = aSlot; vTUv = uv;', miss);
    let f = globals(sh.fragmentShader, GLASS_U, miss);
    f = 'uniform float tLit;\n' + FETCH + `
` + f;
    f = rep(f, 'void main() {', GLASS_LOAD + 'void main() {\n  tLoad();', miss);
    f = rep(f, 'vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( tCol, opacity );', miss);
    f = rep(f, '#include <roughnessmap_fragment>', '  float roughnessFactor = tRough;', miss);
    f = rep(f, '#include <metalnessmap_fragment>', '  float metalnessFactor = tMetal;', miss);
    sh.fragmentShader = f;
    return sh;
  }

  // HOUSE-BC7, THE LAYERS ONCE: the stack is packed again whole each time a bake wishes for a map it lacks (4 or 5 times a loading), and
  // compressing is 46-59 ms a layer: the last pack came 4 s after the world was shown (16 Dec, Retro, 1920 x 1080). So the compressed
  // layers are kept by their image while the loading goes on, the worker gets the new ones alone, and the stack is put together here.
  // joinBc7(A, keep, fresh, mips): mips = the fresh layers' [{ data, width, height }], a level an entry, the layers end to end
  function joinBc7(A, keep, fresh, mips) {
    const n = fresh.length;
    fresh.forEach((x, j) => keep.set(x, mips.map(m => { const z = m.data.length / n; return { data: m.data.subarray(j * z, (j + 1) * z), width: m.width, height: m.height }; })));
    if (n === A.length) return mips;   // (the first pack: as it came)
    const L = keep.get(A[0]);
    return L.map((l, k) => { const z = l.data.length, d = new Uint8Array(z * A.length); A.forEach((x, i) => d.set(keep.get(x)[k].data, i * z)); return { data: d, width: l.width, height: l.height }; });
  }
  function make(THREE, opts) {
    const o = Object.assign({ px: 512, onReady: null, HG: null }, opts || {});
    const HG = () => o.HG || (typeof window !== 'undefined' && window.HOUSE_GEN) || null;
    const stats = { layers: 0, nrLayers: 0, slots: 0, mb: 0, builds: 0, missing: [] };
    const U = { tAlb: { value: null }, tNR: { value: null }, tTab: { value: null }, tLit: { value: 1 } };
    // the stack: what is IN it (image -> layer) and what the bake wished for
    let ALB = new Map(), NR = new Map();
    let wantA = new Map(), wantN = new Map();
    let building = false;
    // G903: a FLAT map (assets.js TEX_FLAT, a shared 1x1 DataTexture) stands in the stack as its constant: its
    // userData.flat [r, g, b] is the "image" (one array per colour, so one layer per colour), ready at once, and
    // its layer is that colour - the texel the material samples; its uv transform is moot (a constant)
    const flatOf = t => (t && t.userData && t.userData.flat) || null;
    const ready = img => !!img && (Array.isArray(img) || (img.complete && img.naturalWidth > 0) || (!('complete' in img) && img.width > 0));
    const rawOf = t => (t && t.userData && t.userData.rawImage) || null;   // (PERF-MEM, ktx2.js: a swapped texture's own picture)
    const imgOf = t => flatOf(t) || rawOf(t) || (t && t.image) || null;
    const nrKey = (n, r) => n + '|' + r;
    const ids = new WeakMap(); let nid = 0;
    const idOf = x => { if (!x) return 0; let i = ids.get(x); if (!i) ids.set(x, i = ++nid); return i; };

    // ---- classify ------------------------------------------------------------------------------------------
    const STD_OK = m => m && m.isMeshStandardMaterial && !m.isMeshPhysicalMaterial && !m.transparent && !(m.alphaTest > 0) && m.opacity === 1 &&
      !m.vertexColors && !m.flatShading && !m.wireframe && !m.polygonOffset && m.depthWrite && m.depthTest && m.colorWrite &&
      m.blending === THREE.NormalBlending && m.fog !== false && m.toneMapped !== false && !m.envMap &&
      !m.aoMap && !m.lightMap && !m.metalnessMap && !m.alphaMap && !m.bumpMap && !m.displacementMap && !m.emissiveMap &&
      !(m.emissive && (m.emissive.r || m.emissive.g || m.emissive.b)) && m.side !== THREE.BackSide && !(m.clippingPlanes && m.clippingPlanes.length) &&
      Object.keys(m.defines || {}).every(k => k === 'STANDARD') && !Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey');
    const GEO_OK = (g, need) => g && g.index && !g.morphAttributes.position && need.every(k => g.attributes[k] && !g.attributes[k].isInterleavedBufferAttribute);
    function xform(t) { if (t.matrixAutoUpdate) t.updateMatrix(); const e = t.matrix.elements; return [e[0], e[3], e[6], e[1], e[4], e[7]]; }
    // the FINISH alone (C3b: the town kit reads a look's finish off materials no mesh wears), then the mesh's own
    function classifyMat(m) {
      const ud = m && m.userData;
      if (!ud || !STD_OK(m)) return null;
      if (ud.hangarShell) return null;   // G3531: a hangar shell's clone wears the house's hook over hangar.js's sheets (its sides, its canvas maps): it keeps its own draw
      const hook = rawHook(m), side = m.side === THREE.DoubleSide ? 2 : 0, dith = m.dithering ? 1 : 0;
      if (ud.glassShaded && hook === ud.hookGlass && ud.glassU && ud.houseU) {
        if (m.map || m.normalMap || m.roughnessMap) return null;
        return { kind: 'glass', side, dith, key: 'glass:' + side + ':' + dith };
      }
      if (!ud.houseShaded || !ud.houseU || !ud.paint || !ud.dirt) return null;
      // WS-140: a building with snow on top keeps its own draw (the slot table has no room for uSnowK; the town's
      // program reads it as 0) - a handful of houses on the snow, never a town
      if (ud.houseU.uSnowK && ud.houseU.uSnowK.value > 0) return null;
      if (hook !== (ud.clouded ? ud.hookCloud : ud.hookHouse)) return null;
      const ts = [m.map, m.normalMap, m.roughnessMap].filter(Boolean);
      for (const t of ts) if (t.channel || (!flatOf(t) && (!ready(imgOf(t)) || t.isDataTexture || (t.isCompressedTexture && !rawOf(t))))) return null;
      const tx = ts.filter(t => !flatOf(t));
      if (tx.length > 1) { const x0 = xform(tx[0]); if (tx.some(t => xform(t).some((v, i) => Math.abs(v - x0[i]) > 1e-7))) return null; }
      return { kind: 'plain', side, dith, key: 'plain:' + side + ':' + dith };
    }
    function classify(mesh) {
      if (!mesh || !mesh.isMesh || mesh.isInstancedMesh || mesh.isSkinnedMesh || mesh.isBatchedMesh || Array.isArray(mesh.material)) return null;
      const c = classifyMat(mesh.material);
      if (!c) return null;
      if (!GEO_OK(mesh.geometry, c.kind === 'glass' ? ['position', 'normal', 'uv', 'aHouseLit', 'aHouseWin'] : ['position', 'normal', 'uv', 'aHouseAO'])) return null;
      return { kind: c.kind, side: c.side, key: c.key };
    }

    // ---- the slots -----------------------------------------------------------------------------------------
    let SLOT = new Map(), ROWS = [];
    // (WS-866 part 2: a layer not in the stack yet - its maps drawn into the keep now, while the flight is not seen: predraw)
    function layerA(img) { if (!img) return -1; wantA.set(img, true); if (ALB.has(img)) return ALB.get(img); predraw(o.px, img); return -2; }
    function layerN(n, r) { if (!n && !r) return -1; const k = nrKey(idOf(n), idOf(r)); wantN.set(k, [n, r]); if (NR.has(k)) return NR.get(k); predraw(o.px, n); predraw(o.px, r); return -2; }
    function slotPlain(m) {
      const ud = m.userData, S = ud.houseU, P = ud.paint, D = ud.dirt;
      // the scale and the wander are wanderUV's: they apply where the material has a map (hUv exists only then)
      const uk = m.map ? D.uUvK.value : 1, wd = m.map ? D.uWander.value : 0;
      const t0 = [m.map, m.normalMap, m.roughnessMap].find(t => t && !flatOf(t)), X = (t0 ? xform(t0) : [1, 0, 0, 0, 1, 0]).map(x => x * uk);
      const la = layerA(imgOf(m.map)), ln = layerN(imgOf(m.normalMap), imgOf(m.roughnessMap));
      const ns = m.normalMap ? m.normalScale : { x: 0, y: 0 };
      const v = [m.color.r, m.color.g, m.color.b, m.roughness,
        m.metalness, ns.x, ns.y, la,
        ln, X[0], X[1], X[2],
        X[3], X[4], X[5], P.uPaintMode.value,
        P.uPaintCol.value.r, P.uPaintCol.value.g, P.uPaintCol.value.b, D.uDirtGain.value,
        D.uDirtOwn.value.r, D.uDirtOwn.value.g, D.uDirtOwn.value.b, D.uAgeDesat.value,
        D.uAgeDark.value, S.uDirtTop.value + (S.uDirtY0 ? S.uDirtY0.value : 0), S.uDirtH.value, S.uDirtK.value,
        S.uSat.value, S.uCon.value, S.uAOd.value, S.uNoiseK.value,
        S.uNoiseS.value, ud.clouded ? ud.uCloudK.value : 0, ud.clouded ? ud.uCloudMode.value : 0, wd];
      return (la === -2 || ln === -2) ? -1 : slotOf(v);
    }
    function slotGlass(m, litBase) {
      const G = m.userData.glassU;
      return slotOf([m.color.r, m.color.g, m.color.b, m.roughness, m.metalness, G.uGlassWave.value, G.uGlassRough.value, G.uGlassFres.value,
                     litBase(G.uLitK), m.envMap ? 1 : m.envMapIntensity, 0, 0]);
    }
    function slotOf(v) {
      const k = v.map(x => Math.fround(+x || 0)).join(',');
      let s = SLOT.get(k); if (s === undefined) { s = ROWS.length; SLOT.set(k, s); ROWS.push(v); }
      return s;
    }

    // ---- the merge -----------------------------------------------------------------------------------------
    // world space (the house's matrixWorld), the ridge sag first (hSag, in the house's own frame: the vertex shader's
    // bend, done once), normals through the normal matrix, the slot per vertex
    function merge(list, kind, litBase) {
      const names = kind === 'glass' ? ['position', 'normal', 'uv', 'aHouseLit', 'aHouseWin'] : ['position', 'normal', 'uv', 'aHouseAO'];
      const slots = list.map(m => kind === 'glass' ? slotGlass(m.material, litBase || (u => u.value)) : slotPlain(m.material));
      let nV = 0, nI = 0;
      list.forEach((m, j) => { if (slots[j] >= 0) { nV += m.geometry.attributes.position.count; nI += m.geometry.index.count; } });
      if (!nV) return { geo: null, used: [] };
      const A = {}; for (const k of names) A[k] = new Float32Array(nV * list.find(m => m.geometry.attributes[k]).geometry.attributes[k].itemSize);
      const S = new Float32Array(nV), I = nV > 65535 ? new Uint32Array(nI) : new Uint16Array(nI), nm = new THREE.Matrix3(), used = [];
      let vo = 0, io = 0;
      list.forEach((m, j) => {
        if (slots[j] < 0) return;
        used.push(m);
        const g = m.geometry, n = g.attributes.position.count, SU = m.material.userData.houseU;
        const sag = SU.uSag.value, L2 = Math.max(SU.uSagL.value * SU.uSagL.value, 0.01), y0 = SU.uSagY0.value, dy = Math.max(SU.uSagY1.value - y0, 0.01);
        m.updateWorldMatrix(true, false);
        nm.getNormalMatrix(m.matrixWorld);
        const e = m.matrixWorld.elements, q = nm.elements;
        for (const k of names) {
          const a = g.attributes[k], s = a.itemSize, src = a.array, dst = A[k];
          if (k === 'position') for (let i = 0; i < n; i++) {
            const x = src[i * 3], z = src[i * 3 + 2]; let y = src[i * 3 + 1];
            if (sag) { const bx = Math.max(0, 1 - x * x / L2), ky = Math.min(1, Math.max(0, (y - y0) / dy)); y -= sag * bx * ky * ky; }
            const o3 = (vo + i) * 3;
            dst[o3] = e[0] * x + e[4] * y + e[8] * z + e[12]; dst[o3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; dst[o3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
          } else if (k === 'normal') for (let i = 0; i < n; i++) {
            const x = src[i * 3], y = src[i * 3 + 1], z = src[i * 3 + 2], o3 = (vo + i) * 3;
            const X = q[0] * x + q[3] * y + q[6] * z, Y = q[1] * x + q[4] * y + q[7] * z, Z = q[2] * x + q[5] * y + q[8] * z, l = Math.hypot(X, Y, Z) || 1;
            dst[o3] = X / l; dst[o3 + 1] = Y / l; dst[o3 + 2] = Z / l;
          } else dst.set(src.subarray(0, n * s), vo * s);
        }
        S.fill(slots[j], vo, vo + n);
        const ix = g.index.array; for (let i = 0; i < g.index.count; i++) I[io + i] = ix[i] + vo;
        vo += n; io += g.index.count;
      });
      const geo = new THREE.BufferGeometry();
      for (const k of names) geo.setAttribute(k, new THREE.BufferAttribute(A[k], k === 'aHouseWin' || k === 'position' || k === 'normal' ? 3 : k === 'uv' ? 2 : 1));
      geo.setAttribute('aSlot', new THREE.BufferAttribute(S, 1));
      geo.setIndex(new THREE.BufferAttribute(I, 1));
      geo.computeBoundingSphere(); geo.computeBoundingBox();
      // G1200: drawn only (a rebake merges the sources again, into a new geometry): the CPU copy goes once uploaded
      if (typeof GPU_ONLY_GEO === 'function') GPU_ONLY_GEO(geo);
      return { geo, used };
    }

    // ---- the table and the arrays --------------------------------------------------------------------------
    function begin() { SLOT = new Map(); ROWS = []; wantA = new Map(); wantN = new Map(); }
    function end() {
      const H = Math.max(1, Math.ceil(ROWS.length * NS / TW)), data = new Float32Array(TW * H * 4);
      ROWS.forEach((v, s) => data.set(v, s * NS * 4));
      if (U.tTab.value) U.tTab.value.dispose();
      const t = new THREE.DataTexture(data, TW, H, THREE.RGBAFormat, THREE.FloatType);
      t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
      U.tTab.value = t; stats.slots = ROWS.length;
      const complete = [...wantA.keys()].every(i => ALB.has(i)) && [...wantN.keys()].every(k => NR.has(k));
      if (!complete && !building) build();
      return complete;
    }
    // the stack is rebuilt WHOLE with the union of what it had and what the bake wished for (the layers keep no
    // order worth keeping: every slot is re-numbered by the rebake the ready signal asks for)
    function build() {
      if (typeof document === 'undefined') return;
      building = true; stats.builds++; stats.bc7Want = !!(o.bc7 && o.bc7() && bc7Src());   // HOUSE-BC7: the colours compressed by the worker
      const imgsA = [...new Set([...ALB.keys(), ...wantA.keys()])];
      const pairs = new Map([...[...NR.keys()].map(k => [k, NRsrc.get(k)]), ...wantN.entries()]);
      const px = o.px, S = px * px * 4;
      // decoded or broken (complete either way), or a canvas (a baked sheet: no load to wait for), is settled: a broken map is left out of the stack, its bags stay G566's
      const dec = img => (ready(img) || !('complete' in img) || img.complete) ? Promise.resolve() : new Promise(r => { img.addEventListener('load', r, { once: true }); img.addEventListener('error', r, { once: true }); });
      const all = imgsA.concat([...pairs.values()].flat().filter(Boolean));
      // G1075: drawn in a task of its own - with every map already decoded the promise settled in the caller's task
      // (a microtask), and the stack's draws landed on top of the bake that asked for them (the loading's settle slice,
      // a flight frame)
      Promise.all(all.map(dec)).then(() => new Promise(r => setTimeout(r, 0))).then(() => {
        const okA = imgsA.filter(ready), mA = new Map();
        okA.forEach((img, i) => mA.set(img, i));
        const okN = [...pairs.entries()].filter(([, p]) => p.every(x => !x || ready(x))), mN = new Map(), src = new Map();
        okN.forEach(([k, [n, r]], i) => { mN.set(k, i); src.set(k, [n, r]); });
        // G845: the pass in a WORKER when the page can (OffscreenCanvas on ImageBitmaps: the same packStack, the same
        // texels, off the main thread); else - or on any failure - here, in a task of its own, as before
        return packOff(px, okA, okN.map(([, p]) => p)).then(D => finish(D, okA, okN, mA, mN, src));
      });
      const finish = ({ dA, dN }, okA, okN, mA, mN, src) => {
        const mk = (d, n) => { const z = d && d.mips, t = z ? new THREE.CompressedArrayTexture(z, px, px, Math.max(1, n), THREE.RGBA_BPTC_Format, THREE.UnsignedByteType) : new THREE.DataArrayTexture(d, px, px, Math.max(1, n));
          if (!z) { t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; } t.wrapS = t.wrapT = THREE.RepeatWrapping;
          t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = !z; t.anisotropy = 8;
          t.onUpdate = () => { if (z) for (const l of t.mipmaps) l.data = null; else t.image.data = null; };   // uploaded once: the bytes are the GPU's now (~1 MB a layer)
          t.needsUpdate = true; return t; };
        if (U.tAlb.value) U.tAlb.value.dispose(); if (U.tNR.value) U.tNR.value.dispose();
        U.tAlb.value = mk(dA, okA.length); U.tNR.value = mk(dN, okN.length);
        ALB = mA; NR = mN; NRsrc = src;
        stats.layers = okA.length; stats.nrLayers = okN.length; stats.bc7 = !!(dA && dA.mips); stats.mb = +((okA.length / (stats.bc7 ? 4 : 1) + okN.length) * S * 4 / 3 / 1048576).toFixed(1);
        building = false;
        if (o.onReady) o.onReady();
      };
    }
    let NRsrc = new Map();
    const KEEP = new Map(); let keepT = 0;   // HOUSE-BC7 (joinBc7): let go two minutes after the last pack
    // ---- THE PASS, OFF THE MAIN THREAD (G845, C2c follow-up; G840's cooked layers were withdrawn for their bytes) ----
    // The maps go to a Blob worker whose source IS packDrawer + packStack - an OffscreenCanvas there, the same
    // willReadFrequently 2D canvas, the same draws - as their files (decoded there) or drawn here (the maps the layer
    // shrinks: see bm), and the two stacks come back transferred. Measured on the house maps: the page's main thread sees
    // no task of 50 ms (the pass was one task of ~0.26 s). ?tarrw=0 (or no Worker / OffscreenCanvas /
    // createImageBitmap, or any failure): packStack on this thread, as before. ?tarrcheck=1: the worker's stacks are
    // compared with this thread's, byte for byte (stats.check, the differing layers listed).
    function packOff(px, A, N) {
      const local = () => { const t = now(); const D = packStack(px, document, A, N); stats.where = 'page'; stats.packMs = Math.round(now() - t); return D; };
      const W = typeof window !== 'undefined' ? window : {};
      const off = /[?&]tarrw=0/.test((W.location && W.location.search) || '') || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined' ||
        typeof createImageBitmap !== 'function' || typeof Blob === 'undefined' || typeof URL === 'undefined';
      if (off) return Promise.resolve(local());
      const CHECK = /[?&]tarrcheck=1/.test((W.location && W.location.search) || '');
      const t0 = now();
      // a map at most the layer's size goes as its FILE (the page's own JPEG, fetched again from the media cache - sw.js
      // serves media/ cache-first: no byte on the wire), decoded and drawn in the worker. A map the layer SHRINKS (the 1k
      // sets), a canvas, or a failed fetch is drawn HERE, a task each (a few ms): Chrome decodes an <img> it draws
      // smaller at the smaller size, and no bitmap draw in a worker gives those bytes (measured, every resize quality)
      const pd = packDrawer(px, document), mk = stats.marks = {};
      const here = x => new Promise(r => tarrPace(() => { const t = now(); r(pd(x)); const d = now() - t; mk.hereMs = (mk.hereMs || 0) + d; mk.hereMax = Math.max(mk.hereMax || 0, d); mk.here = (mk.here || 0) + 1; }, mk));
      // WS-866 part 2 (A0 30 Dec, work before the flight, not in it): A MAP THE LAYER SHRINKS IS DRAWN ONCE. The stack is packed
      // again whole 4-5 times a loading and whenever a town wishes for a layer, and each pack drew the same 1k maps again (40
      // draws of 6-15 ms for 19 maps). An <img>'s picture never changes while its src and size stay, so its drawn bytes are kept
      // for the page (window.__tarrDrawn, every packer's, keyed by the image with its src, size and the layer's px - a new src
      // is drawn again) and every later pack sends a copy (the worker's transfer would empty the kept one). The same function's
      // bytes (pd), drawn once. A canvas (a baked sheet: its picture may change) or a map at most the layer's size (its file goes
      // to the worker) is as before. predraw (below) draws a wished map before the flight is seen.
      const keepD = x => { const k = tarrKey(px, x), e = k && tarrDrawn(W).get(x); return e && e.k === k ? e.d : null; };
      const file = x => typeof x.src === 'string' && x.src && x.naturalWidth > 0 && x.naturalWidth <= px && x.naturalHeight <= px && typeof fetch === 'function';
      // A normal/rough map may feed several layer pairs. Prepare each input once
      // per pack, preserving the page's exact resize bytes (a shrunk <img>'s draw is kept across packs: keepD, WS-866 part 2).
      // HOUSE-BC7: the layers not compressed yet (all of them on the first pack). The kept ones are taken HERE, as the pack
      // starts: the last pack's two-minute timer may empty KEEP while this one is in the worker (a slow card, a pack just under
      // 2 min after the last; Perf Lead 21 Dec, soft Chrome: joinBc7 threw on keep.get(A[0]) undefined), and the join uses these
      const zip = !!stats.bc7Want && !CHECK, kept = new Map();
      if (zip) A.forEach(x => { const v = KEEP.get(x); if (v) kept.set(x, v); });
      const freshA = zip ? A.filter(x => !kept.has(x)) : A;
      const prepared = new Map();
      const bm = x => {
        if (!x || Array.isArray(x)) return Promise.resolve(x || null);
        if (prepared.has(x)) { mk.shared = (mk.shared || 0) + 1; return prepared.get(x); }
        const kd = keepD(x);   // (WS-866 part 2: drawn by an earlier pack or the pre-draw - a copy, no draw)
        if (kd) { mk.kept = (mk.kept || 0) + 1; const j = Promise.resolve(kd.slice()); prepared.set(x, j); return j; }
        if (!file(x) && W.FLYDIY_FLIGHT_SEEN === true) stats.hereFlight = (stats.hereFlight || 0) + 1;   // (a draw asked while the flight is seen)
        const job0 = file(x) ? fetch(x.src).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); }).catch(() => here(x)) : here(x);
        const k = tarrKey(px, x), job = k ? job0.then(v => { tarrDrawn(W).set(x, { k, d: v.slice() }); return v; }) : job0;   // (kept: a shrunk <img> only)
        prepared.set(x, job); return job;
      };
      return Promise.all([Promise.all(freshA.map(bm)), Promise.all(N.map(p => Promise.all([bm(p[0]), bm(p[1])])))]).then(([BA, BN]) => new Promise((res, rej) => {
        mk.inputs = Math.round(now() - t0); if (mk.here) { mk.hereMs = Math.round(mk.hereMs); mk.hereMax = +mk.hereMax.toFixed(1); }
        const url = URL.createObjectURL(new Blob([PACK_WORKER_SRC()], { type: 'text/javascript' }));
        const w = new Worker(url, { name: 'town / houses / texture array pack' });
        const done = () => { try { w.terminate(); } catch (e) {} URL.revokeObjectURL(url); };
        w.onmessage = e => { mk.recv = Math.round(now() - t0); done(); if (e.data && e.data.bc7Ms != null) mk.bc7Ms = e.data.bc7Ms; if (e.data && e.data.dA) res(e.data); else rej(new Error(e.data && e.data.err || 'no stacks')); };
        w.onerror = e => { done(); rej(new Error(e && e.message || 'worker error')); };
        const tr = [...new Set([...BA, ...BN.flat()].filter(b => b && (typeof b.close === 'function' || ArrayBuffer.isView(b))).map(b => ArrayBuffer.isView(b) ? b.buffer : b))];
        w.postMessage({ px, A: BA, N: BN, bc7: zip }, tr);   // (build(): HOUSE-BC7) ?tarrcheck=1 compares the raw stacks
        mk.posted = Math.round(now() - t0);
      })).then(D => {
        stats.where = 'worker'; stats.packMs = Math.round(now() - t0);   // (the wall: the worker's draws, not the page's time)
        mk.t0 = Math.round(t0);
        if (zip && D.dA.mips) { mk.bc7New = freshA.length; mk.bc7Kept = A.length - freshA.length; D.dA.mips = joinBc7(A, kept, freshA, D.dA.mips); kept.forEach((v, x) => KEEP.set(x, v)); if (keepT) clearTimeout(keepT); keepT = setTimeout(() => { keepT = 0; KEEP.clear(); }, 120000); if (keepT && keepT.unref) keepT.unref(); }
        if (CHECK) {
          const L = local(), S = px * px * 4, wh = x => Array.isArray(x) ? 'flat' : x ? (x.naturalWidth || x.width) + ' ' + String(x.src || '').split('/').pop() : '-';
          const diff = (a, b, src) => { let n = 0; const lay = []; for (let o = 0; o < a.length; o += S) { let c = 0, mx = 0; for (let i = o; i < o + S; i++) { const v = Math.abs(a[i] - b[i]); if (v) { c++; if (v > mx) mx = v; } } n += c; if (c) lay.push([o / S, c, mx, src(o / S)]); } return { n, lay }; };
          const a = diff(L.dA, D.dA, i => wh(A[i])), b = diff(L.dN, D.dN, i => wh(N[i][0]) + ' | ' + wh(N[i][1]));
          stats.where = 'worker'; stats.check = { colour: a.n, normal: b.n, bytes: L.dA.length + L.dN.length, layers: a.lay.concat(b.lay.map(l => ['n' + l[0], l[1], l[2], l[3]])) };
        }
        return D;
      }, err => { console.warn('house_tarr: the worker pass failed (' + (err && err.message) + ') - drawn here'); stats.workerErr = String(err && err.message); return local(); });
    }
    // WS-866 (Game 30 Dec, the off-page hitch: the 3080 trace at a town's edge - every "here" draw above was a setTimeout(0) queued
    // AT ONCE, 6-15 ms each, run back to back: no picture got in until Chrome's own ~100 ms starvation guard, three pictures of
    // 117-134 ms in a row, with the frame's work at 25 ms). WHILE THE PLAYER SEES THE FLIGHT (window.FLYDIY_FLIGHT_SEEN === true,
    // app.js's flRevealStart; the page visible; requestAnimationFrame there) the draws go ONE PER FRAME: queued in their order,
    // each run in a task just after a frame (rAF, then setTimeout 0). Anything else - a loading or trip screen, the garage, a
    // hidden page, no rAF - is today's: each its own setTimeout(0), all at once; a queue that stops being paced (the screen comes
    // up, the page hides, PACE.flush() from a caller that needs the town now) hands what is left to setTimeout(0) in the same
    // order, so nothing is stranded and the promises resolve in the order they were asked. The same function's bytes (pd), the
    // same order: only the time between the draws changes. One queue for the page (window.__tarrPace): every packer shares it.
    // GATE TARRPACE (paced: one draw a frame, the order; unpaced and flushed: today's, nothing left) - GATE PACKINPUTS (bytes).
    function tarrPace(fn, mk) {
      const W = typeof window !== 'undefined' ? window : {};
      const P = W.__tarrPace || (W.__tarrPace = { q: [], armed: 0, frames: 0, paced: 0, flushed: 0, maxQ: 0, flush: null });
      const on = () => W.FLYDIY_FLIGHT_SEEN === true && typeof requestAnimationFrame === 'function' && !(typeof document !== 'undefined' && document.hidden);
      if (!P.flush) P.flush = () => { const L = P.q.splice(0); P.armed++; P.armedNow = false; clearTimeout(P.wd); if (L.length) P.flushed += L.length; for (const f of L) setTimeout(f, 0); };
      const arm = () => {
        if (P.armedNow || !P.q.length) return;
        if (!on()) { P.flush(); return; }
        const tok = ++P.armed; P.armedNow = true;
        const go = viaFrame => { if (tok !== P.armed) return; P.armed++; P.armedNow = false; clearTimeout(P.wd);
          const step = () => { if (!P.q.length) return; if (!on()) { P.flush(); return; } const f = P.q.shift(); P.frames++; f(); arm(); };
          if (viaFrame) setTimeout(step, 0); else step(); };
        requestAnimationFrame(() => go(true)); P.wd = setTimeout(() => go(false), 500);   // (a frame that never comes - the page hid meanwhile: the watchdog)
      };
      if (!P.q.length && !on()) { setTimeout(fn, 0); return; }   // (today's)
      P.q.push(fn); P.paced++; if (mk) mk.paced = (mk.paced || 0) + 1; if (P.q.length > P.maxQ) P.maxQ = P.q.length;
      arm();
    }
    // WS-866 part 2: the kept draws (packOff's keepD). Only an <img> the layer SHRINKS is kept: its key is its src, its size and the px
    function tarrDrawn(W) { return W.__tarrDrawn || (W.__tarrDrawn = new WeakMap()); }
    function tarrKey(px, x) { return x && typeof x.src === 'string' && x.src && x.naturalWidth > 0 && (x.naturalWidth > px || x.naturalHeight > px) ? x.src + '|' + x.naturalWidth + 'x' + x.naturalHeight + '|' + px : null; }
    // THE PRE-DRAW: a map the bake wishes for (layerA / layerN) while the flight is not seen yet (the loading, the garage) is drawn
    // into the keep at once, a task of its own (today's timing before the reveal: the pack would draw it then too), so a pack
    // after the reveal finds it kept. Not decoded yet: on its load. The flight seen: nothing (the pack draws it, paced). The
    // same function (packDrawer, the layer's px), the same bytes. stats.pre: { drawn, ms }
    function predraw(px, x) {
      const W = typeof window !== 'undefined' ? window : {};
      if (!x || typeof x.src !== 'string' || !x.src || typeof document === 'undefined' || W.FLYDIY_FLIGHT_SEEN === true) return;
      if (!(x.naturalWidth > 0)) {
        const S = W.__tarrPreWait || (W.__tarrPreWait = new WeakSet());
        if (!S.has(x) && typeof x.addEventListener === 'function') { S.add(x); x.addEventListener('load', () => { S.delete(x); predraw(px, x); }, { once: true }); }
        return;
      }
      const k = tarrKey(px, x); if (!k) return;
      const e = tarrDrawn(W).get(x); if (e && e.k === k) return;
      const Q = W.__tarrPreQ || (W.__tarrPreQ = new WeakSet()); if (Q.has(x)) return; Q.add(x);   // (one task a map: the bake asks for it bag after bag)
      setTimeout(() => {
        Q.delete(x);
        if (W.FLYDIY_FLIGHT_SEEN === true) return;
        const e2 = tarrDrawn(W).get(x); if ((e2 && e2.k === k) || tarrKey(px, x) !== k) return;
        const PD = W.__tarrPD || (W.__tarrPD = {}), t = now(), d = (PD[px] || (PD[px] = packDrawer(px, document)))(x);
        tarrDrawn(W).set(x, { k, d });
        const P = stats.pre || (stats.pre = { drawn: 0, ms: 0 }); P.drawn++; P.ms = Math.round(P.ms + now() - t);
      }, 0);
    }

    // ---- the materials -------------------------------------------------------------------------------------
    // made by MATLIB (C3b, G855): the `house` shape - the town's material is a shape of the one library, its hook this
    // file's, its rows the slot table's
    const ML = () => (typeof MATLIB !== 'undefined' ? MATLIB : (typeof window !== 'undefined' && window.MATLIB) || require('./matlib.js'));
    const MATS = new Map();
    let baseHooks = null;
    function hooks() {
      if (baseHooks) return baseHooks;
      const H = HG(); if (!H || !H.shadeHouse || !H.cloudWeather) return null;
      const dp = ML().make(THREE, 'house', {}, 'town / houses / hook probe (never drawn)'); H.shadeHouse(dp, H.makeShadeU()); H.cloudWeather(dp, 0, 0);
      const F = H.makeFinish(); H.applyFinish(Object.assign({}, H.DEF), F);
      baseHooks = { plain: rawHook(dp), glass: rawHook(F.MAT.glass) };
      return baseHooks;
    }
    // the town program's text, whoever draws it: the house generator's hook, the edits, the stack's uniforms (C3b: the
    // town kit runs this, then its own edits - the role x finish-set slot, the stance stretch, its LOD band)
    function hook(kind) {
      const B = hooks(); if (!B) return null;
      const base = B[kind];
      return sh => {
        base(sh);
        const miss = [];
        (kind === 'glass' ? editGlass : editPlain)(sh, miss, THREE.ShaderChunk);
        if (miss.length) { stats.missing = miss; console.warn('house_tarr: the', kind, 'edits missed', miss); }
        sh.uniforms.tTab = U.tTab;
        if (kind === 'glass') sh.uniforms.tLit = U.tLit; else { sh.uniforms.tAlb = U.tAlb; sh.uniforms.tNR = U.tNR; }
        return miss;
      };
    }
    // a finish's slot (C3b: a look of the town kit is a finish no mesh wears): its row in the table, -1 while a layer it
    // needs is not in the stack yet (wished for: end() builds it), null when the finish cannot ride the stack
    function slot(m, litBase) {
      const c = classifyMat(m);
      if (!c) return null;
      return { kind: c.kind, side: c.side, dith: c.dith, slot: c.kind === 'glass' ? slotGlass(m, litBase || (u => u.value)) : slotPlain(m) };
    }
    // far: the FAR rung (G1395, render_premises' lod-1 far town on the town's own shader) wears o.lod.far's blocks
    // ({ glsl, vert }) instead of the near rung's; a `vert` block goes after project_vertex, o.lod.vdecl declaring it
    function material(kind, side, dith, bare, far) {   // bare: without the band even when made with one (G801: an item's bags)
      const band = !!o.lod && !bare, fr = band && !!far && !!o.lod.far, k = kind + ':' + side + ':' + (dith ? 1 : 0) + (band ? (fr ? ':lodfar' : ':lod') : '');
      if (MATS.has(k)) return MATS.get(k);
      const H = hook(kind); if (!H) return null;
      const m = ML().make(THREE, 'house', { side: side === 2 ? THREE.DoubleSide : THREE.FrontSide, dithering: !!dith }, 'town / houses / texture-array walls');
      m.onBeforeCompile = sh => {
        H(sh);
        if (band) {
          const L = fr ? o.lod.far : o.lod;
          Object.assign(sh.uniforms, o.lod.U);
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + o.lod.decl)
            .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + L.glsl);
          if (L.vert) sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + (L.vdecl || o.lod.vdecl || o.lod.decl))
            .replace('#include <project_vertex>', '#include <project_vertex>\n' + L.vert);
        }
      };
      m.customProgramCacheKey = () => 'house_tarr:' + k;
      m.userData.tarr = kind;
      MATS.set(k, m);
      return m;
    }

    // pack(A, N): the pass alone (tools/tarr_worker_check.js: the worker vs the page on the real maps)
    return { classify, classifyMat, slot, hook, begin, merge, end, material, lit: U.tLit, U, stats, pack: (A, N) => packOff(o.px, A, N), get ready() { return !!U.tAlb.value && !building; } };
  }

  const api = { make, editPlain, editGlass, rawHook, packDrawer, packStack, PACK_WORKER, PACK_WORKER_SRC, packBc7, joinBc7, NS, TW };
  if (typeof window !== 'undefined') window.HOUSE_TARR = api;
  return api;
})();
if (typeof module !== 'undefined' && module.exports) module.exports = HOUSE_TARR;
