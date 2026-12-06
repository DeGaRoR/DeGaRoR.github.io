#version 300 es
#define varying in
layout(location = 0) out highp vec4 pc_fragColor;
#define gl_FragColor pc_fragColor
#define gl_FragDepthEXT gl_FragDepth
#define texture2D texture
#define textureCube texture
#define texture2DProj textureProj
#define texture2DLodEXT textureLod
#define texture2DProjLodEXT textureProjLod
#define textureCubeLodEXT textureLod
#define texture2DGradEXT textureGrad
#define texture2DProjGradEXT textureProjGrad
#define textureCubeGradEXT textureGrad
precision highp float;
	precision highp int;
	precision highp sampler2D;
	precision highp samplerCube;
	precision highp sampler3D;
	precision highp sampler2DArray;
	precision highp sampler2DShadow;
	precision highp samplerCubeShadow;
	precision highp sampler2DArrayShadow;
	precision highp isampler2D;
	precision highp isampler3D;
	precision highp isamplerCube;
	precision highp isampler2DArray;
	precision highp usampler2D;
	precision highp usampler3D;
	precision highp usamplerCube;
	precision highp usampler2DArray;
	
#define HIGH_PRECISION
#define SHADER_TYPE MeshStandardMaterial
#define SHADER_NAME pavement
#define STANDARD 
#define USE_FOG
#define USE_ENVMAP
#define ENVMAP_TYPE_CUBE_UV
#define ENVMAP_MODE_REFLECTION
#define ENVMAP_BLENDING_NONE
#define CUBEUV_TEXEL_WIDTH 0.0013020833333333333
#define CUBEUV_TEXEL_HEIGHT 0.0009765625
#define CUBEUV_MAX_MIP 8.0
#define USE_SHADOWMAP
#define SHADOWMAP_TYPE_PCF
#define USE_REVERSED_DEPTH_BUFFER
uniform mat4 viewMatrix;
uniform vec3 cameraPosition;
uniform bool isOrthographic;
vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}
vec4 linearToOutputTexel( vec4 value ) {
	return LinearTransferOETF( vec4( value.rgb * mat3( 1.0000,-0.0000,-0.0000,-0.0000,1.0000,0.0000,0.0000,0.0000,1.0000 ), value.a ) );
}
float luminance( const in vec3 rgb ) {
	const vec3 weights = vec3( 0.2126, 0.7152, 0.0722 );
	return dot( weights, rgb );
}


precision highp sampler2DArray;
uniform highp sampler2DArray uPavA, uPavN;
uniform float uPavOn, uPavDbg, uPavWet;
int uMarkN, uSegN;
uniform highp sampler2D uPavT;
int gPavRow; float gSegHW;
vec4 gGr, gTn;
#define PVT(i) texelFetch(uPavT, ivec2(i, gPavRow), 0)
#define uLayer PVT(0)
#define uLayer2 PVT(1)
#define uTile PVT(2)
#define uTile2 PVT(3)
#define uHex PVT(4)
#define uMacro PVT(5)
#define uLane PVT(6)
#define uLane2 PVT(7)
#define uCrack PVT(8)
#define uPatch PVT(9)
#define uMoss PVT(10)
#define uStain PVT(11)
#define uWet PVT(12)
#define uMark PVT(13)
#define uPaint0 PVT(14)
#define uPaint1 PVT(15)
#define uRubber PVT(16)
#define uRubber2 PVT(17)
#define uRut PVT(18)
#define uRut2 PVT(19)
#define uRoad PVT(20)
#define uEdge PVT(21)
#define uEdge2 PVT(22)
#define uDist PVT(23)
#define uSpec PVT(24)
#define uClass PVT(25)
#define uSoft PVT(26)
#define uSoft2 PVT(27)
#define uMean PVT(28)
#define uSide PVT(29)
#define uRoadEnd PVT(30)
#define uMicro PVT(31)
#define uMicro2 PVT(32)
#define uMicro3 PVT(33)
#define uLookS PVT(34)
#define uLookG PVT(35)
int uKeepN;
varying vec4 vPav; flat varying float vPavId; varying vec3 vPavW; varying vec3 vPavT; varying vec3 vPavNg; varying float vPavSh;
vec4 gMicH; vec3 gMicDbg; float gPavR; vec3 gPavN; float gPavA; vec3 gPavDbg; float gPlain; float gRot; float gHexSoft;
struct Smp { vec4 c; vec4 n; };
float pvHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec2 pvHash2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
float pvNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(pvHash(i), pvHash(i + vec2(1.0, 0.0)), f.x), mix(pvHash(i + vec2(0.0, 1.0)), pvHash(i + vec2(1.0, 1.0)), f.x), f.y); }
float pvFbm(vec2 p) { return pvNoise(p) * 0.5 + pvNoise(p * 2.03 + 17.1) * 0.3 + pvNoise(p * 4.11 + 41.7) * 0.2; }
vec3 pvHueTurn(vec3 c, float k) { vec3 w = vec3(0.2126, 0.7152, 0.0722); float l = dot(c, w); vec3 warm = vec3(1.08, 0.98, 0.86), cool = vec3(0.9, 0.98, 1.12);
  return c * mix(vec3(1.0), k > 0.0 ? warm : cool, abs(k)); }
vec3 pvHw3(float ha, float wa, float hb, float wb, float hc, float wc, float depth) {
  float ma = max(max(ha + wa, hb + wb), hc + wc) - depth;
  vec3 b = max(vec3(ha + wa, hb + wb, hc + wc) - ma, 0.0); return b / (b.x + b.y + b.z); }
vec2 pvHw2(float ha, float wa, float hb, float wb, float depth) {
  float ma = max(ha + wa, hb + wb) - depth; vec2 b = max(vec2(ha + wa, hb + wb) - ma, 0.0); return b / (b.x + b.y); }
float pvLayerOf(int slot) { return slot == 0 ? uLayer.x : slot == 1 ? uLayer.y : slot == 2 ? uLayer.z : slot == 3 ? uLayer.w : slot == 4 ? uLayer2.x : slot == 5 ? uLayer2.y : uLayer2.z; }
float pvTileOf(int slot) { return slot == 0 ? uTile.x : slot == 1 ? uTile.y : slot == 2 ? uTile.z : slot == 3 ? uTile.w : slot == 4 ? uTile2.x : slot == 5 ? uTile2.y : uTile2.z; }
Smp pvFetch(float layer, vec2 uv, vec2 cs, int slot) {
  Smp o;
  vec4 c = texture(uPavA, vec3(uv, layer));
  o.c = c;                                                            // linear already: the array is sRGB-typed
  vec4 nr = texture(uPavN, vec3(uv, layer));
  // GL green points UP the image (toward row 0); v runs DOWN it: flip, then turn back by the tile's rotation
  vec2 t = vec2(nr.x * 2.0 - 1.0, -(nr.y * 2.0 - 1.0));
  t = vec2(cs.x * t.x + cs.y * t.y, -cs.y * t.x + cs.x * t.y);
  o.n = vec4(t, nr.z * 2.0 - 1.0, nr.a);
  vec4 g = gGr;
  o.c.rgb *= g.x * gTn.rgb; float l = dot(o.c.rgb, vec3(0.2126, 0.7152, 0.0722)); o.c.rgb = mix(vec3(l), o.c.rgb, g.y);
  return o;
}
Smp pvTile(float layer, vec2 st, int slot) {
  if (uHex.y < 0.5 || gPlain > 0.999) return pvFetch(layer, st, vec2(1.0, 0.0), slot);
  vec2 sk = mat2(1.0, 0.0, -0.57735027, 1.15470054) * (st * uHex.z);
  vec2 base = floor(sk); vec3 t = vec3(fract(sk), 0.0); t.z = 1.0 - t.x - t.y;
  float s = step(0.0, -t.z), s2 = 2.0 * s - 1.0;
  vec3 w = vec3(-t.z * s2, s - t.y * s2, s - t.x * s2);
  vec2 v1 = base + vec2(s, s), v2 = base + vec2(s, 1.0 - s), v3 = base + vec2(1.0 - s, s);
  // EACH FETCH KEEPS ITS VERTEX ACROSS A TRIANGLE EDGE (B11-PAVEGRAIN G1030, landed here 2026-10-01 - the user: "1-pixel
  // lines ... colours feel scrambled ... they follow 3 directions and intersect forming triangles"). The three reads
  // were handed out by the triangle (v1 = the corner at base or base + 1): crossing the diagonal SWAPS v2 and v3,
  // crossing a cell edge moves all three, so a 2 x 2 quad astride an edge fed one texture() two different vertices'
  // coordinates - offsets 7.3 tiles apart - and its implicit derivative asked for the smallest mip (16x anisotropy
  // along a random axis): every triangle edge of the lattice drew a 1-2 px line of wrong-mip texels that crawled with
  // the camera. The lattice (edges (1,0), (0,1), (1,-1)) is three-coloured by (i - j) mod 3 - every triangle holds one
  // corner of each colour - so fetch k reads THE CORNER OF COLOUR k: across an edge the two shared corners stay in
  // their fetch and the third comes in at weight 0. Derivatives are the surface's again; a few selects. (Mikkelsen's
  // own answer passes the unrotated derivatives explicitly - explicit gradients on an array: an fxc internal error.) The rest
  // of B11's branch (claude/upbeat-hertz-3fa42a: the noises' and the relief's footprint fades) is not taken here.
  {
    float cb = base.x - base.y; cb -= 3.0 * floor((cb + 0.5) / 3.0);   // v1's colour, 0..2 (v2 is cb + s2, v3 cb - s2)
    float c2 = cb + s2; c2 -= 3.0 * floor((c2 + 0.5) / 3.0);
    vec3 cc = vec3(cb, c2, 3.0 - cb - c2);
    vec2 q0 = cc.x < 0.5 ? v1 : (cc.y < 0.5 ? v2 : v3), q1 = abs(cc.x - 1.0) < 0.5 ? v1 : (abs(cc.y - 1.0) < 0.5 ? v2 : v3), q2 = cc.x > 1.5 ? v1 : (cc.y > 1.5 ? v2 : v3);
    w = vec3(cc.x < 0.5 ? w.x : (cc.y < 0.5 ? w.y : w.z), abs(cc.x - 1.0) < 0.5 ? w.x : (abs(cc.y - 1.0) < 0.5 ? w.y : w.z), cc.x > 1.5 ? w.x : (cc.y > 1.5 ? w.y : w.z));
    v1 = q0; v2 = q1; v3 = q2;
  }
  vec2 r1 = pvHash2(v1), r2 = pvHash2(v2), r3 = pvHash2(v3);
  float a1 = (r1.x - 0.5) * 2.0 * gRot, a2 = (r2.x - 0.5) * 2.0 * gRot, a3 = (r3.x - 0.5) * 2.0 * gRot;
  mat2 R1 = mat2(cos(a1), sin(a1), -sin(a1), cos(a1)), R2 = mat2(cos(a2), sin(a2), -sin(a2), cos(a2)), R3 = mat2(cos(a3), sin(a3), -sin(a3), cos(a3));
  Smp s1 = pvFetch(layer, R1 * st + r1 * 7.3, vec2(cos(a1), sin(a1)), slot);
  Smp s2v = pvFetch(layer, R2 * st + r2 * 7.3, vec2(cos(a2), sin(a2)), slot);
  Smp s3 = pvFetch(layer, R3 * st + r3 * 7.3, vec2(cos(a3), sin(a3)), slot);
  // Mikkelsen's contrast ramp for every set - the weights sharpened and renormalised, no height
  // selection: a height blend picks the highest of the three samples and that favours the intact,
  // lighter aggregate over the pits, so the near composite ran 17-29 % brighter than the texture's
  // own mean (what the far tier is); the ramp has no such bias, and no cell border becomes a seam
  vec3 hw = pow(w, vec3(3.0)) / max(dot(pow(w, vec3(3.0)), vec3(1.0)), 1e-5);
  Smp o; o.c = s1.c * hw.x + s2v.c * hw.y + s3.c * hw.z; o.n = s1.n * hw.x + s2v.n * hw.y + s3.n * hw.z;
  // the far tier's plain fetch comes in over a band, not at one distance (G662: a hard step at 900 m swept
  // down the runway as the camera moved)
  if (gPlain > 0.001) { Smp pl = pvFetch(layer, st, vec2(1.0, 0.0), slot); o.c = mix(o.c, pl.c, gPlain); o.n = mix(o.n, pl.n, gPlain); }
  return o;
}
// THE OTHER PAVEMENTS' BOXES (G664): a strip's side does not lie over another strip's surface - exact per
// pixel (the per-vertex shoulder keep was 3 x 6 m coarse, and the game's strips never had it). A box is
// (centre x, z, the axis cos, sin) + (half length, half width); 0 inside, 1 two metres out
float pvKeep(vec2 p) {
  float k = 1.0;
  for (int i = 0; i < 4; i++) {
    if (i >= uKeepN) break;
    vec4 A = PVT(54 + i), B = PVT(58 + i); vec2 d = p - A.xy;
    vec2 q = vec2(abs(d.x * A.z + d.y * A.w) - B.x, abs(-d.x * A.w + d.y * A.z) - B.y);
    float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
    k = min(k, smoothstep(0.3, 2.0, sd));
  }
  return k;
}
// how deep p lies inside the deepest keep box (metres, <= 0 outside): a road's or an apron's own surface fades out
// just inside a strip's box (G981), so the strip's surface is the one seen at a junction
float pvInside(vec2 p) {
  float din = -1e3;
  for (int i = 0; i < 4; i++) {
    if (i >= uKeepN) break;
    vec4 A = PVT(54 + i), B = PVT(58 + i); vec2 d = p - A.xy;
    vec2 q = vec2(abs(d.x * A.z + d.y * A.w) - B.x, abs(-d.x * A.w + d.y * A.z) - B.y);
    din = max(din, -(length(max(q, 0.0)) + min(max(q.x, q.y), 0.0)));
  }
  return din;
}
// a slot's set at the pavement's (u, v): the paved slots turn a little (a brushed finish has a grain), the loose ones any way
Smp pvSet(int slot, vec2 uv) {
  float tile = max(pvTileOf(slot), 0.05);
  gRot = (slot == 0 || slot == 1 || slot == 5) ? uHex.w : (slot == 4 ? 0.0 : 1.5708);
  gGr = PVT(38 + slot); gTn = PVT(46 + slot);
  gHexSoft = uClass.x < 1.5 ? 1.0 : 3.0;                             // loose ground: a wide, soft cell blend
  return pvTile(pvLayerOf(slot), uv / tile, slot);
}
// a box's anti-aliased coverage at p, footprint fw
float pvBox(vec2 p, vec2 a, vec2 b, vec2 fw) {
  vec2 lo = smoothstep(a - fw, a + fw, p), hi = 1.0 - smoothstep(b - fw, b + fw, p);
  return lo.x * hi.x * lo.y * hi.y;
}
// the marks: the rects and rules -> (white, yellow, mown) coverage
vec3 pvMarks(vec2 p, vec2 fw) {
  vec3 m = vec3(0.0);
  for (int i = 0; i < uMarkN; i++) {
    vec4 Rr = PVT(78 + i);
    if (p.x < Rr.x - fw.x || p.x > Rr.y + fw.x || p.y < Rr.z - fw.y || p.y > Rr.w + fw.y) continue;
    vec4 K = PVT(118 + i);
    vec2 a = vec2(Rr.x, Rr.z), b = vec2(Rr.y, Rr.w), q = p;
    if (K.y > 0.0) {
      if (K.z < 0.5) { if (p.x < Rr.x - fw.x || p.x > Rr.y + fw.x) continue; q.x = Rr.x + mod(p.x - Rr.x, K.y); b.x = Rr.x + K.w; }
      else { if (p.y < Rr.z - fw.y || p.y > Rr.w + fw.y) continue; q.y = Rr.z + mod(p.y - Rr.z, K.y); b.y = Rr.z + K.w; }
    }
    float c = pvBox(q, a, b, fw);
    if (K.x < 0.5) m.x = max(m.x, c); else if (K.x < 1.5) m.y = max(m.y, c); else m.z = max(m.z, c);
  }
  for (int i = 0; i < uSegN; i++) {
    vec4 S = PVT(62 + i);
    vec2 a = S.xy, b = S.zw, ab = b - a; float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
    float d = distance(p, a + ab * t), f = max(fw.x, fw.y);
    if (d >= gSegHW + f) continue;
    vec4 K = PVT(70 + i); float hw = K.x * 0.5;
    float c = 1.0 - smoothstep(hw - f, hw + f, d);
    if (K.y < 0.5) m.x = max(m.x, c); else if (K.y < 1.5) m.y = max(m.y, c); else m.z = max(m.z, c);
  }
  return m;
}
// Voronoi edge distance (F2 - F1) at p, for the cracks
float pvVoro(vec2 p) {
  vec2 i = floor(p), f = fract(p); float f1 = 8.0, f2 = 8.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y)); vec2 o = pvHash2(i + g); vec2 r = g + o - f; float d = dot(r, r);
    if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
  }
  return sqrt(f2) - sqrt(f1);
}
// a rut pair across v at centre c: coverage (compaction) and the slope (d height / d v)
vec2 pvRuts(float v, float c, float halfTrack, float w, float depth) {
  float cov = 0.0, slope = 0.0;
  for (int k = 0; k < 2; k++) {
    float x = v - (c + (k == 0 ? -halfTrack : halfTrack));
    float g = exp(-x * x / (w * w));
    cov = max(cov, g); slope += depth * g * (2.0 * x / (w * w));
  }
  return vec2(cov, slope);
}
// THE RUTS WITH THEIR VARIATION (2026-09-22): each of the pair has its own width and depth along the
// track (a 3 m and a 5 m noise), a ragged edge (a half-metre noise on x), and the trough is flat-
// bottomed (a tyre, not a knife): returns (coverage, slope across, x from the nearer rut, its width)
vec4 pvRuts2(float u, float v, float c, float halfTrack, float w, float depth, float seed) {
  float cov = 0.0, slope = 0.0, xn = 9.0, wn = w;
  for (int k = 0; k < 2; k++) {
    float fk = float(k);
    float wk = w * (0.75 + 0.6 * pvNoise(vec2(u / 3.1 + fk * 7.0, seed + fk)));
    float dk = depth * (0.6 + 0.8 * pvNoise(vec2(u / 5.3 + fk * 3.0, seed + 2.0 + fk)));
    float x = v - (c + (k == 0 ? -halfTrack : halfTrack)) + 0.12 * wk * (pvNoise(vec2(u / 0.45 + fk * 11.0, seed + 5.0)) - 0.5);
    float q = x / wk;
    float g = exp(-pow(q * q, 1.6));                                  // flat-bottomed, steep-sided
    float ridge = exp(-pow((abs(q) - 1.5) / 0.45, 2.0)) * 0.35;         // the displaced ground beside it
    cov = max(cov, g); slope += dk * (g * 3.2 * q * q * q / wk * sign(q) - ridge * 2.0 * (abs(q) - 1.5) / (0.45 * wk) * sign(q) * 0.3);
    if (abs(x) < abs(xn)) { xn = x; wn = wk; }
  }
  return vec4(cov, slope, xn, wn);
}
// A TYRE'S IMPRINT: lugs along the track in three staggered columns across it, a lug missing now and
// then, pressed into the surface. x is the across offset from the rut's centre, w the rut's half
// width; the footprint rule keeps it from shimmering at a distance (the lug pitch is 16 cm)
float pvTread(float u, float x, float w, float seed) {
  float period = 0.16;
  float xs = (x / max(w, 0.05) + 1.0) * 1.5;                          // 0..3 across the rut
  float col = floor(xs), xc = fract(xs);
  float su = u / period + col * 0.5;
  float lug = floor(su), f = fract(su);
  float on = step(0.22, pvHash(vec2(lug, col + seed)));
  float blockU = smoothstep(0.12, 0.28, f) * (1.0 - smoothstep(0.66, 0.84, f));
  float blockX = smoothstep(0.1, 0.3, xc) * (1.0 - smoothstep(0.7, 0.9, xc));
  float inside = 1.0 - smoothstep(0.75, 1.05, abs(x) / max(w, 0.05));
  return blockU * blockX * on * inside;
}
// THE FLEET THAT WEARS A SOFT STRIP (DIRT-STRIP, 2026-11-09): per aeroplane (half-track m, tyre half-width m, 1 = a nose
// wheel / 0 = a tail wheel) - the validated builds' own axle nodes (the Cub 0.89, the Jodel 0.98, the Cessna 1.27); the
// mean half-track the lanes are worn at is the passes' mix of them (0.3 / 0.2 / 0.5)
const vec3 PV_FLEET0 = vec3(0.89, 0.10, 0.0);
const vec3 PV_FLEET1 = vec3(0.98, 0.09, 0.0);
const vec3 PV_FLEET2 = vec3(1.27, 0.085, 1.0);
const float PV_FLEET_MEAN = 1.098;
const float PV_MICRO_NRM = 1.5;   // (DIRT-STRIP) a bumpy strip's slope drawn per pixel, x this, on top of the rows' own
// ONE TYRE'S TRACK across x (from its centre), half-width w: the rut's own law at a tyre's size - a flat-bottomed trough
// and the ground it pushed up beside it; returns (coverage, slope across) as pvRuts2 does for each of its pair
vec2 pvTyre(float x, float w) {
  float q = x / w;
  float g = exp(-pow(q * q, 1.6));
  float rq = (abs(q) - 1.5) / 0.45, ridge = exp(-rq * rq) * 0.35;   // (a square, not pow(): pow of a negative base is undefined)
  return vec2(g, g * 3.2 * q * q * q / w * sign(q) - ridge * 2.0 * (abs(q) - 1.5) / (0.45 * w) * sign(q) * 0.3);
}
// THE PUDDLES' POTHOLES (DIRT-STRIP, 2026-11-09): 26b_strip_micro.js hole() and puddleAt, line for line - the same integer
// hash (uint arithmetic wraps as Math.imul does, the top 24 bits / 2^24 are exact in float32), the same cells (6 m along,
// two candidates a cell), the same placement (two in three in a wheel lane), the same cosine bowl and flat water.
// uMicro: x the field's seed, y the hole probability (float32, as the field's), z the hole depth (m), w puddles x the
// grade's own (0 on a strip steeper than 3 %). (u, v) the FIELD's frame: v = -the ribbon's (pavement N = -the field's n).
// -> (water depth m, the damp ring 0..1)
float pmH(int x, int y, int s) {
  uint h = (uint(x) * 0x27d4eb2du) ^ (uint(y) * 0x165667b1u) ^ (uint(s) * 0x2f6b4c13u);
  h = (h ^ (h >> 15u)) * 0x2c1b3c6du;
  h = (h ^ (h >> 12u)) * 0x297a2d39u;
  h = h ^ (h >> 15u);
  return float(h >> 8u) / 16777216.0;
}
// a value noise in [-1, 1] on the hash (26b vnoise)
float pmNoise(vec2 p, int s) {
  vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f);
  int ix = int(i.x), iy = int(i.y);
  float a = pmH(ix, iy, s), b = pmH(ix + 1, iy, s), c = pmH(ix, iy + 1, s), d = pmH(ix + 1, iy + 1, s);
  return 2.0 * ((a + (b - a) * f.x) + ((c + (d - c) * f.x) - (a + (b - a) * f.x)) * f.y) - 1.0;
}
// a hazard j (26b HZ): (u, v, R, h signed), R 0 when it does not fit. uMicro2: x the 1 m octave's amplitude, y the
// hazards, z their size (m), w 1 + the swell (m) on a bumpy strip (0 on a flat one)
vec4 pvHazard(int j, float halfW, float len, int sd) {
  float R = 1.5 + 1.5 * pmH(j, 0, sd + 32);
  float room = halfW - 0.5 - 0.3 - 2.0 * R;
  if (room < 0.0) R = (halfW - 0.8) / 2.0;
  if (R < 0.6) return vec4(0.0);
  float aH = 1.0 + 0.6 * pmH(j, 0, sd + 37);
  float hu = max(4.0 + aH * R, min(len - 4.0 - aH * R, len * (0.05 + 0.9 * (float(j) + 0.2 + 0.6 * pmH(j, 0, sd + 31)) / uMicro2.y)));
  float hv = (pmH(j, 0, sd + 35) < 0.5 ? -1.0 : 1.0) * (0.3 + R + max(0.0, room) * pmH(j, 0, sd + 36));
  float hh = uMicro2.z * (0.7 + 0.3 * pmH(j, 0, sd + 34)) * (pmH(j, 0, sd + 33) < 0.6 ? 1.0 : -1.0);
  return vec4(hu, hv, R, hh);
}
// the holes and the hazards at (u, v), the field's frame: (the holes' deepest bowl m, the water m, the damp ring 0..1,
// the hazards' height m signed)
vec4 pvHoles(float u, float v, float halfW, float len, float fill) {
  int sd = int(uMicro.x + 0.5);
  float sig = 0.35 + 0.05 * halfW, bowl = 0.0, d = 0.0, ring = 0.0, hz = 0.0;
  if (uMicro.y > 0.0) {
    int ic = int(floor(u / 6.0));
    for (int a = 0; a < 4; a++) {
      if (a == 3) break;
      int i = ic - 1 + a;
      for (int m = 0; m < 2; m++) {
        if (pmH(i, m, sd + 11) >= uMicro.y) continue;
        float R = 0.5 + 0.6 * pmH(i, m, sd + 12), hu = (float(i) + 0.15 + 0.7 * pmH(i, m, sd + 13)) * 6.0;
        // THE SHAPE (26b hole, holeRho): stretched along a turned axis, the outline pushed in by a noise
        float ea = 1.0 + 1.2 * pmH(i, m, sd + 18), th = (pmH(i, m, sd + 19) - 0.5) * 1.05, cth = cos(th), sth = sin(th);
        float eV = R * sqrt(ea * ea * sth * sth + cth * cth), eU = R * sqrt(ea * ea * cth * cth + sth * sth);
        float lim = halfW - 2.5 - eV;
        if (lim <= 0.0 || hu < 4.0 + eU || hu > len - 4.0 - eU) continue;
        float hv = pmH(i, m, sd + 14) < 0.667 ? (pmH(i, m, sd + 15) < 0.5 ? -1.0 : 1.0) * 1.098 + (pmH(i, m, sd + 16) - 0.5) * 2.0 * sig : (pmH(i, m, sd + 16) - 0.5) * 2.0 * lim;
        hv = clamp(hv, -lim, lim);
        float D = uMicro.z * (0.5 + 0.5 * pmH(i, m, sd + 17));
        vec2 dd = vec2(u - hu, v - hv);
        if (abs(dd.x) > eU + 1.1 || abs(dd.y) > eV + 1.1) continue;
        vec2 xy = vec2(dd.x * cth + dd.y * sth, -dd.x * sth + dd.y * cth);
        float r = length(vec2(xy.x / ea, xy.y)) * (1.0 + 0.32 * (0.5 + 0.5 * pmNoise(dd / R * 1.7 + vec2(float(i) * 7.3, float(m) * 3.1), sd + 21)));   // (rho x R)
        if (r < R) { float b = D * 0.5 * (1.0 + cos(3.14159265 * r / R)); bowl = max(bowl, b); d = max(d, b - (1.0 - fill) * D); }
        // the damp ring: the shore's wet soil, a hand's width to a stride past the water's edge (the water's radius off the bowl)
        float rw = R / 3.14159265 * acos(clamp(1.0 - 2.0 * fill, -1.0, 1.0));
        if (fill > 0.0) ring = max(ring, 1.0 - smoothstep(rw, rw + 0.12 + 0.3 * R * fill, r));
      }
    }
  }
  for (int j = 0; j < 4; j++) {
    if (float(j) >= uMicro2.y) break;
    vec4 H = pvHazard(j, halfW, len, sd);
    if (H.z <= 0.0) continue;
    vec2 dh = vec2(u - H.x, v - H.y);
    float r = length(vec2(dh.x / (1.0 + 0.6 * pmH(j, 0, sd + 37)), dh.y)) * (1.0 + 0.25 * (0.5 + 0.5 * pmNoise(dh / H.z * 1.4 + vec2(float(j) * 5.7, 11.0), sd + 38)));   // (THE SHAPE)
    if (r < H.z) { float b = H.w * 0.5 * (1.0 + cos(3.14159265 * r / H.z)); hz += b; if (H.w < 0.0) d = max(d, -b - (1.0 - fill) * -H.w); }
    if (H.w < 0.0 && fill > 0.0) { float rw = H.z / 3.14159265 * acos(clamp(1.0 - 2.0 * fill, -1.0, 1.0)); ring = max(ring, 1.0 - smoothstep(rw, rw + 0.15 + 0.3 * H.z * fill, r)); }
  }
  return vec4(bowl, d, ring, hz);
}
// THE RELIEF the eye reads (26b reliefUV): the roughness's octaves, minus the holes, plus the hazards, with their tapers
float pvRelief(float u, float v, float halfW, float len, vec4 holes) {
  if (u <= 0.0 || u >= len || abs(v) >= halfW) return 0.0;
  int sd = int(uMicro.x + 0.5);
  float eT = smoothstep(0.0, 4.0, u) * smoothstep(0.0, 4.0, len - u), dT = smoothstep(0.5, 2.5, halfW - abs(v)), r = 0.0;
  if (dT > 0.0) {
    for (int a = 0; a < 2; a++) for (int b = 0; b < 4; b++) {
      if (b == 3) break;
      int k = a * 3 + b; float lam = 32.0 / exp2(float(k));
      r += uMicro2.x * sqrt(lam) * pmNoise(vec2(u, v) / lam, sd + 101 + k);
    }
    float swA = uMicro2.w - 1.0;                                          // the swell (26b): 25 m and 12 m rolls
    if (swA > 0.0) r += swA * (0.7 * pmNoise(vec2(u, v) / 25.0, sd + 201) + 0.3 * pmNoise(vec2(u, v) / 12.0, sd + 202));
    if (uMicro3.y > 0.0) r += uMicro3.y * (0.65 * pmNoise(vec2(u, v) / 3.5, sd + 301) + 0.35 * pmNoise(vec2(u, v) / 1.8, sd + 302));   // the lumps (26b lumpsAt)
    r = dT * (r - holes.x);
  }
  return (r + smoothstep(0.0, 0.5, halfW - abs(v)) * holes.w) * eT;
}
// two neighbouring octaves of pvRelief's roughness (k0: 32 / 2^k0 m and its half), untapered - the shape's curvature
// and slope off its four neighbours (the map's THE SHAPE, READ)
float pvBand(vec2 q, int k0, int sd) {
  float r = 0.0;
  for (int b = 0; b < 2; b++) { int k = k0 + b; float lam = 32.0 / exp2(float(k)); r += uMicro2.x * sqrt(lam) * pmNoise(q / lam, sd + 101 + k); }
  if (uMicro3.y > 0.0) r += k0 == 4 ? uMicro3.y * 0.35 * pmNoise(q / 1.8, sd + 302) : uMicro3.y * 0.65 * pmNoise(q / 3.5, sd + 301);   // the lumps
  return r;
}
// THE WAYS (26b WAYS / waysAt, line for line; uMicro3 x the ruts m, z cart + 2 path): (dh m - the troughs down, the berms
// up; the deepest trough's share 0..1; its way: 0 the vehicles, 1 a cart's wheel, 1.5 its horse, 2 the path, -1 none; the
// point's place across that trough / its half-width). (u, v) the field's frame
vec4 pvWays(float u, float v, float halfW, int sd) {
  float rutsD = uMicro3.x;
  if (rutsD <= 0.0) return vec4(0.0, 0.0, -1.0, 9.0);
  float room = max(0.0, halfW - 2.5 - 0.9 - 0.4);
  float vc = (pmH(0, 0, sd + 401) - 0.5) * 2.0 * room * 0.35;
  int fl = int(uMicro3.z + 0.5);
  float cc = vc + (pmH(1, 1, sd + 401) - 0.5) * 0.4;
  float side = pmH(2, 1, sd + 401) < 0.5 ? -1.0 : 1.0, pv = max(0.0, halfW - 2.5 - 0.3 - 0.8 * pmH(2, 2, sd + 401));
  float dMax = 0.0, tMax = 0.0, bm = 0.0, kind = -1.0, xq = 9.0;
  for (int i = 0; i < 4; i++) {
    vec4 W = vec4(0.0); float c0 = 0.0, a1 = 0.0, a2 = 0.0; int key = 0;
    if (i == 0) { W = vec4(0.78 + 0.10 * pmH(0, 1, sd + 401), 0.15, rutsD, 0.35); c0 = vc; a1 = 0.30; a2 = 0.08; key = 0; }
    else if (i == 1) { if ((fl & 1) == 0) continue; W = vec4(0.68, 0.10, 0.35 * rutsD, 0.25); c0 = cc; a1 = 0.25; a2 = 0.06; key = 1; }
    else if (i == 2) { if ((fl & 1) == 0) continue; W = vec4(0.0, 0.18, 0.22 * rutsD, 0.0); c0 = cc; a1 = 0.25; a2 = 0.06; key = 1; }
    else { if ((fl & 2) == 0) continue; W = vec4(0.0, 0.17, 0.35 * rutsD, 0.2); c0 = side * pv; a1 = 0.30; a2 = 0.10; key = 2; }
    float c = c0 + a1 * pmNoise(vec2(u / 60.0, float(key)), sd + 411) + a2 * pmNoise(vec2(u / 15.0, float(key)), sd + 421);
    float dep = W.z * (0.75 + 0.25 * pmNoise(vec2(u / 9.0, float(key + 3)), sd + 431));
    for (int s = -1; s <= 1; s += 2) {
      if (W.x <= 0.0 && s < 0) continue;
      float x = v - c - float(s) * W.x + 0.03 * pmNoise(vec2(u / 0.7, float(key * 2 + s)), sd + 441), q = x / W.y, t = exp(-q * q * q * q);
      float bq = (abs(x) - 1.7 * W.y - 0.06) / (0.6 * W.y + 0.05);
      if (dep * t > dMax) { dMax = dep * t; kind = float(key) + (i == 2 ? 0.5 : 0.0); xq = q; }
      tMax = max(tMax, t);
      bm += W.w * dep * exp(-bq * bq);
    }
  }
  return vec4(-dMax + bm * (1.0 - tMax), tMax, kind, xq);
}
// THE ROCKS (26b rockIn, line for line; uMicro3.w the stones' chance): a stone in the point's own cell - (its offset from
// the stone / R, the field's frame; R m (0: none); the stone's hash)
vec4 pvRockIn(float u, float v, float halfW, bool big, int sd) {
  float M = big ? 1.2 : 0.3; int sk = sd + (big ? 501 : 511);
  int i = int(floor(u / M)), j = int(floor(v / M));
  float vC = (float(j) + 0.5) * M, edge = smoothstep(0.3, 0.9, abs(vC) / halfW);
  float p = big ? uMicro3.w * edge * edge : min(0.6, 0.1 + 0.9 * uMicro3.w) * (0.6 + 0.4 * edge);
  if (pmH(i, j, sk) >= p) return vec4(9.0, 9.0, 0.0, 0.0);
  float a = pmH(i, j, sk + 1), b = pmH(i, j, sk + 2), e = pmH(i, j, sk + 3);
  float R = big ? 0.07 + 0.2 * e * e : 0.015 + 0.05 * e * e;   // (pebbles 3-13 cm across: the user 12 Nov, the 9 Nov picture)
  vec2 C = vec2((float(i) + 0.25 + 0.5 * a) * M, (float(j) + 0.25 + 0.5 * b) * M);
  return vec4((vec2(u, v) - C) / R, R, pmH(i, j, sk + 4));
}
void pvLoad() {
  gPavRow = int(vPavId + 0.5);
  vec4 pvN = PVT(37); uMarkN = int(pvN.x + 0.5); uSegN = int(pvN.y + 0.5); uKeepN = int(pvN.z + 0.5); gSegHW = pvN.w;
}
#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_RETROREFLECTION
	uniform float retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
#define inverseTransformDirection transformDirectionByInverseViewMatrix
vec3 transformNormalByInverseViewMatrix( in vec3 normal, in mat4 viewMatrix ) {
	return normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
}
vec3 transformDirectionByInverseViewMatrix( in vec3 dir, in mat4 viewMatrix ) {
	return normalize( ( vec4( dir, 0.0 ) * viewMatrix ).xyz );
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated
#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif
#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#endif
#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif
#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif
#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif
#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif
#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif
#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif
#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif
#ifdef ENVMAP_TYPE_CUBE_UV
	#define cubeUV_minMipLevel 4.0
	#define cubeUV_minTileSize 16.0
	float getFace( vec3 direction ) {
		vec3 absDirection = abs( direction );
		float face = - 1.0;
		if ( absDirection.x > absDirection.z ) {
			if ( absDirection.x > absDirection.y )
				face = direction.x > 0.0 ? 0.0 : 3.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		} else {
			if ( absDirection.z > absDirection.y )
				face = direction.z > 0.0 ? 2.0 : 5.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		}
		return face;
	}
	vec2 getUV( vec3 direction, float face ) {
		vec2 uv;
		if ( face == 0.0 ) {
			uv = vec2( direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 1.0 ) {
			uv = vec2( - direction.x, - direction.z ) / abs( direction.y );
		} else if ( face == 2.0 ) {
			uv = vec2( - direction.x, direction.y ) / abs( direction.z );
		} else if ( face == 3.0 ) {
			uv = vec2( - direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 4.0 ) {
			uv = vec2( - direction.x, direction.z ) / abs( direction.y );
		} else {
			uv = vec2( direction.x, direction.y ) / abs( direction.z );
		}
		return 0.5 * ( uv + 1.0 );
	}
	vec3 bilinearCubeUV( sampler2D envMap, vec3 direction, float mipInt ) {
		float face = getFace( direction );
		float filterInt = max( cubeUV_minMipLevel - mipInt, 0.0 );
		mipInt = max( mipInt, cubeUV_minMipLevel );
		float faceSize = exp2( mipInt );
		highp vec2 uv = getUV( direction, face ) * ( faceSize - 2.0 ) + 1.0;
		if ( face > 2.0 ) {
			uv.y += faceSize;
			face -= 3.0;
		}
		uv.x += face * faceSize;
		uv.x += filterInt * 3.0 * cubeUV_minTileSize;
		uv.y += 4.0 * ( exp2( CUBEUV_MAX_MIP ) - faceSize );
		uv.x *= CUBEUV_TEXEL_WIDTH;
		uv.y *= CUBEUV_TEXEL_HEIGHT;
		#ifdef texture2DGradEXT
			return texture2DGradEXT( envMap, uv, vec2( 0.0 ), vec2( 0.0 ) ).rgb;
		#else
			return texture2D( envMap, uv ).rgb;
		#endif
	}
	#define cubeUV_r0 1.0
	#define cubeUV_m0 - 2.0
	#define cubeUV_r1 0.8
	#define cubeUV_m1 - 1.0
	#define cubeUV_r4 0.4
	#define cubeUV_m4 2.0
	#define cubeUV_r5 0.305
	#define cubeUV_m5 3.0
	#define cubeUV_r6 0.21
	#define cubeUV_m6 4.0
	float roughnessToMip( float roughness ) {
		float mip = 0.0;
		if ( roughness >= cubeUV_r1 ) {
			mip = ( cubeUV_r0 - roughness ) * ( cubeUV_m1 - cubeUV_m0 ) / ( cubeUV_r0 - cubeUV_r1 ) + cubeUV_m0;
		} else if ( roughness >= cubeUV_r4 ) {
			mip = ( cubeUV_r1 - roughness ) * ( cubeUV_m4 - cubeUV_m1 ) / ( cubeUV_r1 - cubeUV_r4 ) + cubeUV_m1;
		} else if ( roughness >= cubeUV_r5 ) {
			mip = ( cubeUV_r4 - roughness ) * ( cubeUV_m5 - cubeUV_m4 ) / ( cubeUV_r4 - cubeUV_r5 ) + cubeUV_m4;
		} else if ( roughness >= cubeUV_r6 ) {
			mip = ( cubeUV_r5 - roughness ) * ( cubeUV_m6 - cubeUV_m5 ) / ( cubeUV_r5 - cubeUV_r6 ) + cubeUV_m5;
		} else {
			mip = - 2.0 * log2( 1.16 * roughness );		}
		return mip;
	}
	vec4 textureCubeUV( sampler2D envMap, vec3 sampleDir, float roughness ) {
		float mip = clamp( roughnessToMip( roughness ), cubeUV_m0, CUBEUV_MAX_MIP );
		float mipF = fract( mip );
		float mipInt = floor( mip );
		vec3 color0 = bilinearCubeUV( envMap, sampleDir, mipInt );
		if ( mipF == 0.0 ) {
			return vec4( color0, 1.0 );
		} else {
			vec3 color1 = bilinearCubeUV( envMap, sampleDir, mipInt + 1.0 );
			return vec4( mix( color0, color1, mipF ), 1.0 );
		}
	}
#endif
#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform mat3 envMapRotation;
	#ifdef ENVMAP_TYPE_CUBE
		uniform samplerCube envMap;
	#else
		uniform sampler2D envMap;
	#endif
#endif
#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * worldNormal, 1.0 );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, pow4( roughness ) ) );
			reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_RETROREFLECTION
		vec3 getIBLRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
			#ifdef ENVMAP_TYPE_CUBE_UV
				vec3 retroVec = normalize( mix( viewDir, normal, pow4( roughness ) ) );
				retroVec = transformDirectionByInverseViewMatrix( retroVec, viewMatrix );
				vec4 envMapColor = textureCubeUV( envMap, envMapRotation * retroVec, roughness );
				return envMapColor.rgb * envMapIntensity;
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_CUBE_UV
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
		#ifdef USE_RETROREFLECTION
			vec3 getIBLAnisotropyRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
				#ifdef ENVMAP_TYPE_CUBE_UV
					vec3 bentNormal = cross( bitangent, viewDir );
					bentNormal = normalize( cross( bentNormal, bitangent ) );
					bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
					return getIBLRetroRadiance( viewDir, bentNormal, roughness );
				#else
					return vec3( 0.0 );
				#endif
			}
		#endif
	#endif
#endif
#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif
#ifdef USE_FOG

    varying vec3 vAtmoV;
    
    #ifndef ATMO_AP_SAMPLER
    #define ATMO_AP_SAMPLER
    uniform sampler2D uApAtlas;
    #endif
    uniform vec2 uApK;         // x: the aerial perspective's optical-depth scale (1 = the atlas as baked; LOOK-1 8 Nov); y: the sun hidden from the eye by terrain (LOOK-HALO, 0 = seen)
    uniform vec4 uAtmoAP;      // x: the radiance scale (K_SUN x unit), y: dmax (km), z: on/off, w: the tables' gain (A6: the night's stops)
    vec4 apSample(vec3 d, float dist) {
      float el = asin(clamp(d.y, -1.0, 1.0)), az = atan(d.x, -d.z);
      float v = 0.5 + 0.5 * sign(el) * sqrt(abs(el) / 1.57079632679);
      float u = az / 6.28318530718 + 0.5;
      float s = sqrt(clamp(dist / uAtmoAP.y, 0.0, 1.0)) * 32.0 - 0.5;
      float k0 = floor(s), f = s - k0;
      float k1 = min(k0 + 1.0, 32.0 - 1.0);
      float uu = clamp(u, 0.5 / 64.0, 1.0 - 0.5 / 64.0);
      v = clamp(v * 32.0, 0.5, 32.0 - 0.5) / 546.0;   // the AP rows of the shared atlas
      vec4 a = k0 < 0.0 ? vec4(0.0, 0.0, 0.0, 1.0) : texture2D(uApAtlas, vec2((k0 + uu) / 32.0, v));
      vec4 b = texture2D(uApAtlas, vec2((k1 + uu) / 32.0, v));
      vec4 r = mix(a, b, f); r.rgb /= max(1.0, uAtmoAP.w);   // the table's gain taken back out
      return r;
    }
    // THE HAZE FROM THE WEATHER (LOOK-1 8 Nov): uApK.x times the air along the same ray - T^k, and the in-scatter of
    // that one medium on the same path (Koschmieder: L = L_inf (1 - T), so L_k = L (1 - T^k) / (1 - T)). k = 1 is
    // the atlas exactly as baked. Every reader of apSample goes through this, or its haze disagrees with the rest.
    vec4 apScaled(vec4 ap) {
      float T = pow(max(ap.a, 1e-6), uApK.x);
      return vec4(ap.rgb * ((1.0 - T) / max(1.0 - ap.a, 1e-4)), T);
    }
    // THE MIST (SKY S7): an exponential height layer over the world - density rho0 (per metre)
    // below its top yTop, decaying over H above it - integrated in closed form along the ray
    // (piecewise at the top plane), lit by the day (uMist[1].rgb: sun x T + sky at the mist, on
    // the dome's scale) with a forward peak toward the sun. uMist[0] = (rho0, yTop, H, on),
    // uMist[1] = (colour rgb, forward strength), uMist[2] = (sun dir xyz, 0). World metres.
    // uMist[3] = (rhoC, base, top, 0): IN CLOUD (CLOUDS C4) - the layer the eye is in, as a uniform slab
    // between two heights (its density the field's at the eye); the white-out is the mist's own machinery
    //
    // F2 - THE MIST ON THE LAND. uMist[4] = (eye xyz, march steps N - 0 means the closed form),
    // uMist[5] = (field origin x, z, 1/field size, the band's CEILING in metres: the highest top
    // plus a few scale heights, above which the layer contributes nothing and the march is skipped),
    // uMist[6] = (drift x, z, 1/bank size, patchiness). With N <= 1 the
    // closed form below runs EXACTLY as it always has (a flat, world-wide slab, bit-identical);
    // with N > 1 the ray is MARCHED through a layer whose top and thickness come from a 2-D field
    // (the valley floors and the water, baked once per world) and whose density is modulated by a
    // drifting noise - so it pools in the hollows, the ridges stand out of it, and a bank has a
    // near face you fly into. The march is bounded to the slice of the ray that is actually inside
    // the layer's band, which is what keeps it affordable at 10 km.
    uniform vec4 uMist[13];
    float atmoFwdK = 1.0;   // LOOK-HALO: the mist's forward peak, x (1 - the sun hidden) in the land's splice only (the dome and the clouds keep 1)
    float slabLen(float y0, float dy, float D, float yb, float yt) {   // the length of [0, D] along the ray inside the slab
      if (abs(dy) < 1e-5) return (y0 >= yb && y0 <= yt) ? D : 0.0;
      float ta = (yb - y0) / dy, tb = (yt - y0) / dy;
      float t0 = max(0.0, min(ta, tb)), t1 = min(D, max(ta, tb));
      return max(0.0, t1 - t0);
    }
    float mistAbove(float ya, float dy, float ta, float tb, float H) {   // optical depth over [ta, tb] above the top, density exp(-(y - yTop)/H)
      if (abs(dy) < 1e-4) return (tb - ta) * exp(-ya / H);
      return (H / dy) * (exp(-(ya + dy * ta) / H) - exp(-(ya + dy * tb) / H));
    }
    float mistOD(float y0, float dy, float D) {
      float rho0 = uMist[0].x, yTop = uMist[0].y, H = max(1.0, uMist[0].z);
      float ya = y0 - yTop, y1 = ya + dy * D;
      if (ya <= 0.0 && y1 <= 0.0) return rho0 * D;
      if (ya > 0.0 && y1 > 0.0) return rho0 * mistAbove(ya, dy, 0.0, D, H);
      float ts = -ya / dy;                                    // the crossing of the top plane
      if (ya <= 0.0) return rho0 * (ts + mistAbove(ya, dy, ts, D, H));
      return rho0 * (mistAbove(ya, dy, 0.0, ts, H) + (D - ts));
    }
    // THE FIELD: (top, density x, H, -) at a world xz, from the atlas's own columns. Clamped half a
    // texel inside its region so the bilinear tap never bleeds into the clouds' tile beside it.
    // The sampler is declared by AP_SAMPLE_GLSL wherever the two travel together (the splice, the
    // cloud march); the dome carries this block ALONE, so it declares it there - #ifndef keeps the
    // one declaration rule in both cases.
    #ifndef ATMO_AP_SAMPLER
    #define ATMO_AP_SAMPLER
    uniform sampler2D uApAtlas;
    #endif
    vec4 mistField(vec2 xz) {
      vec2 uv = clamp((xz - uMist[5].xy) * uMist[5].z, 0.0, 1.0);
      vec2 t = vec2((512.0 + 0.5 + uv.x * 255.0) / 2048.0,
                    (34.0 + 0.5 + uv.y * 255.0) / 546.0);
      return texture2D(uApAtlas, t);
    }
    // THE PATCHES: analytic, not a texture - a tap costs a unit we do not have and the atlas does
    // not wrap, while two octaves of value noise cost ALU we measured to be free (FOG-MIST SS1c).
    float mistH21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
    float mistVN(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mistH21(i), mistH21(i + vec2(1.0, 0.0)), f.x),
                 mix(mistH21(i + vec2(0.0, 1.0)), mistH21(i + vec2(1.0, 1.0)), f.x), f.y);
    }
    float mistPatch(vec2 xz) {
      if (uMist[6].w <= 0.0) return 1.0;
      vec2 p = (xz - uMist[6].xy) * uMist[6].z;                  // drifted downwind, scaled to the bank size
      float n = 0.62 * mistVN(p) + 0.38 * mistVN(p * 2.7 + 11.3);
      // x2, not x1.7: smoothstep's mean over the noise is ~0.5, so this AVERAGES ONE and the
      // patches redistribute the day's fog instead of quietly thinning it. Patchiness must not
      // change how much mist the day has - that number is the day's own (Koschmieder, SS2a).
      return mix(1.0, smoothstep(0.15, 0.85, n) * 2.0, uMist[6].w);
    }

    // THE MARCH: the optical depth with a top and a density that vary over the ground. Only the
    // slice of the ray inside [ground, the field's highest top + 5H] is walked; outside it the
    // layer contributes nothing and a sample there is a sample wasted.
    float mistODField(vec3 o, vec3 d, float D) {
      float N = uMist[4].w;
      float yHi = uMist[5].w;                                    // the band's ceiling, baked with the field
      float t0 = 0.0, t1 = D;
      if (abs(d.y) > 1e-5) {                                     // clip the ray to y <= yHi (below it the ground stops us)
        float tc = (yHi - o.y) / d.y;
        if (d.y > 0.0) t1 = min(t1, max(0.0, tc)); else t0 = max(t0, max(0.0, tc));
      } else if (o.y > yHi) return 0.0;
      if (t1 <= t0) return 0.0;
      float od = 0.0, dt = (t1 - t0) / N;
      for (int i = 0; i < 16; i++) {
        if (float(i) >= N) break;
        vec3 p = o + d * (t0 + (float(i) + 0.5) * dt);
        vec4 f = mistField(p.xz);
        float H = max(1.0, f.z), h = p.y - f.x;
        float dens = uMist[0].x * f.y * (h <= 0.0 ? 1.0 : exp(-h / H));
        // the patches cost ~3x the field's tap (measured: 6 samples = +0.8 ms without them,
        // +3.3 ms with), and on a long ray MOST samples sit above the layer where the density is
        // already nothing. Buying the noise only where it can be seen is the whole optimisation.
        if (dens > 1e-6) od += dens * mistPatch(p.xz) * dt;
      }
      return od;
    }
    // col -> col through the mist along world dir d for D metres from the eye at y0
    vec3 mistApply(vec3 col, vec3 d, float D, float y0) {
      if (uMist[0].w < 0.5 || (uMist[0].x <= 0.0 && uMist[3].x <= 0.0 && uMist[8].w < 0.5)) return col;
      float od = uMist[0].x <= 0.0 ? 0.0
               // the eye's XZ is a uniform (the signature carries only y0, and every caller - the
               // splice, the dome, the cloud march - passes the same eye's height in it)
               : (uMist[4].w > 1.5 ? mistODField(vec3(uMist[4].x, y0, uMist[4].z), d, D)
                                   : mistOD(y0, d.y, D));
      if (uMist[3].x > 0.0) od += uMist[3].x * slabLen(y0, d.y, D, uMist[3].y, uMist[3].z);
      float T = exp(-od);
      float fwd = 1.0 + uMist[1].w * atmoFwdK * pow(max(0.0, dot(d, uMist[2].xyz)), 8.0);

      return col * T + uMist[1].rgb * fwd * (1.0 - T);
    }
    vec4 atmoAP() { return apSample(normalize((vec4(vAtmoV, 0.0) * viewMatrix).xyz), length(vAtmoV) * 0.001); }
#endif

uniform bool receiveShadow;
uniform vec3 ambientLightColor;
#if defined( USE_LIGHT_PROBES )
	uniform vec3 lightProbe[ 9 ];
#endif
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {
	float x = normal.x, y = normal.y, z = normal.z;
	vec3 result = shCoefficients[ 0 ] * 0.886227;
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );
	return result;
}
vec3 getLightProbeIrradiance( const in vec3 lightProbe[ 9 ], const in vec3 normal ) {
	vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec3 irradiance = shGetIrradianceAt( worldNormal, lightProbe );
	return irradiance;
}
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if 0 > 0
	struct SunLight {
		vec3 direction;
		vec3 color;
	};
	uniform SunLight sunLights[ 0 ];
	void getSunLightInfo( const in SunLight sunLight, out IncidentLight light ) {
		light.color = sunLight.color;
		light.direction = sunLight.direction;
		light.visible = true;
	}
#endif
#if 2 > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ 2 ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if 10 > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ 10 ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if 1 > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ 1 ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if 0 > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ 0 ];
#endif
#if 1 > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ 1 ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
#endif
#ifdef USE_LIGHT_PROBES_GRID
uniform highp sampler3D probesSH;
uniform vec3 probesMin;
uniform vec3 probesMax;
uniform vec3 probesResolution;
vec3 getLightProbeGridIrradiance( vec3 worldPos, vec3 worldNormal ) {
	vec3 res = probesResolution;
	vec3 gridRange = probesMax - probesMin;
	vec3 resMinusOne = res - 1.0;
	vec3 probeSpacing = gridRange / resMinusOne;
	vec3 samplePos = worldPos + worldNormal * probeSpacing * 0.5;
	vec3 uvw = clamp( ( samplePos - probesMin ) / gridRange, 0.0, 1.0 );
	uvw = uvw * resMinusOne / res + 0.5 / res;
	float nz          = res.z;
	float paddedSlices = nz + 2.0;
	float atlasDepth  = 7.0 * paddedSlices;
	float uvZBase     = uvw.z * nz + 1.0;
	vec4 s0 = texture( probesSH, vec3( uvw.xy, ( uvZBase                       ) / atlasDepth ) );
	vec4 s1 = texture( probesSH, vec3( uvw.xy, ( uvZBase +       paddedSlices   ) / atlasDepth ) );
	vec4 s2 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 2.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s3 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 3.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s4 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 4.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s5 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 5.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s6 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 6.0 * paddedSlices   ) / atlasDepth ) );
	vec3 c0 = s0.xyz;
	vec3 c1 = vec3( s0.w, s1.xy );
	vec3 c2 = vec3( s1.zw, s2.x );
	vec3 c3 = s2.yzw;
	vec3 c4 = s3.xyz;
	vec3 c5 = vec3( s3.w, s4.xy );
	vec3 c6 = vec3( s4.zw, s5.x );
	vec3 c7 = s5.yzw;
	vec3 c8 = s6.xyz;
	float x = worldNormal.x, y = worldNormal.y, z = worldNormal.z;
	vec3 result = c0 * 0.886227;
	result += c1 * 2.0 * 0.511664 * y;
	result += c2 * 2.0 * 0.511664 * z;
	result += c3 * 2.0 * 0.511664 * x;
	result += c4 * 2.0 * 0.429043 * x * y;
	result += c5 * 2.0 * 0.429043 * y * z;
	result += c6 * ( 0.743125 * z * z - 0.247708 );
	result += c7 * 2.0 * 0.429043 * x * z;
	result += c8 * 0.429043 * ( x * x - y * y );
	return max( result, vec3( 0.0 ) );
}
#endif

    #ifdef USE_FOG
    #define CLOUD_SHADOW 1
    uniform vec4 uCloudP[3];
    float cloudShadow() {
      if (uCloudP[0].w < 0.5) return 1.0;
      vec3 L = uCloudP[1].xyz; if (L.y < 0.04) return 1.0;
      vec3 wp = cameraPosition + (vec4(vAtmoV, 0.0) * viewMatrix).xyz;
      vec2 xz = wp.xz + L.xz * ((uCloudP[1].w - wp.y) / L.y);
      vec2 tuv = (xz + uCloudP[0].xy) / uCloudP[0].z;
      float T = texture2D(uApAtlas, vec2((0.5 + fract(tuv.x) * 511.0) / 2048.0, (34.0 + 0.5 + fract(tuv.y) * 511.0) / 546.0)).r;
      return mix(1.0, T, uCloudP[2].x);
    }
    #endif
#if defined( USE_SHADOWMAP ) && ( 2 > 1 )
uniform vec4 uNearP;
uniform vec4 uNearQ;
uniform mat4 uNearM1;
#endif

#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif
uniform sampler2D dfgLUT;
struct PhysicalMaterial {
	vec3 diffuseColor;
	vec3 diffuseContribution;
	vec3 specularColor;
	vec3 specularColorBlended;
	float roughness;
	float metalness;
	float specularF90;
	float dispersion;
	vec2 dfg;
	vec3 multiScatteringCompensation;
	#ifdef USE_RETROREFLECTION
		float retroreflectivity;
	#endif
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0Dielectric;
		vec3 iridescenceF0Metallic;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		return 0.5 / max( gv + gl, EPSILON );
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = material.clearcoatRoughness;
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColorBlended;
	float f90 = material.specularF90;
	float roughness = material.roughness;
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float V = V_GGX_SmithCorrelated_Anisotropic( material.alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( material.alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transpose( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float rInv = 1.0 / ( roughness + 0.1 );
	float a = -1.9362 + 1.0678 * roughness + 0.4573 * r2 - 0.8469 * rInv;
	float b = -0.6014 + 0.5538 * roughness - 0.4670 * r2 - 0.1255 * rInv;
	float DG = exp( a * dotNV + b );
	return saturate( DG );
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	vec2 fab = texture2D( dfgLUT, vec2( roughness, dotNV ) ).rg;
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec2 fab, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec2 fab, const in vec3 specularColor, const in float specularF90, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if 0 > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = texture2D( ltc_1, uv );
		vec4 t2 = texture2D( ltc_2, uv );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColorBlended * t2.x + ( material.specularF90 - material.specularColorBlended ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseContribution * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
		#ifdef USE_CLEARCOAT
			vec3 Ncc = geometryClearcoatNormal;
			vec2 uvClearcoat = LTC_Uv( Ncc, viewDir, material.clearcoatRoughness );
			vec4 t1Clearcoat = texture2D( ltc_1, uvClearcoat );
			vec4 t2Clearcoat = texture2D( ltc_2, uvClearcoat );
			mat3 mInvClearcoat = mat3(
				vec3( t1Clearcoat.x, 0, t1Clearcoat.y ),
				vec3(             0, 1,             0 ),
				vec3( t1Clearcoat.z, 0, t1Clearcoat.w )
			);
			vec3 fresnelClearcoat = material.clearcoatF0 * t2Clearcoat.x + ( material.clearcoatF90 - material.clearcoatF0 ) * t2Clearcoat.y;
			clearcoatSpecularDirect += lightColor * fresnelClearcoat * LTC_Evaluate( Ncc, viewDir, position, mInvClearcoat, rectCoords );
		#endif
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
 
 		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
 
 		float sheenAlbedoV = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
 		float sheenAlbedoL = IBLSheenBRDF( geometryNormal, directLight.direction, material.sheenRoughness );
 
 		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * max( sheenAlbedoV, sheenAlbedoL );
 
 		irradiance *= sheenEnergyComp;
 
 	#endif
	vec3 specularBRDF = BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	#ifdef USE_RETROREFLECTION
		vec3 retroViewDir = reflect( - geometryViewDir, geometryNormal );
		vec3 retroSpecularBRDF = BRDF_GGX( directLight.direction, retroViewDir, geometryNormal, material );
		specularBRDF = mix( specularBRDF, retroSpecularBRDF, saturate( material.retroreflectivity ) );
	#endif
	reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;
	vec3 halfDir = normalize( directLight.direction + geometryViewDir );
	float dotVH = saturate( dot( geometryViewDir, halfDir ) );
	vec3 F = F_Schlick( material.specularColor, material.specularF90, dotVH );
	#ifdef USE_RETROREFLECTION
		vec3 retroHalfDir = normalize( directLight.direction + retroViewDir );
		float dotRetroVH = saturate( dot( retroViewDir, retroHalfDir ) );
		vec3 retroF = F_Schlick( material.specularColor, material.specularF90, dotRetroVH );
		F = mix( F, retroF, saturate( material.retroreflectivity ) );
	#endif
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - F );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScattering, multiScattering );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScattering, multiScattering );
	#endif
	vec3 diffuse = irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - singleScattering - multiScattering );
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		sheenSpecularIndirect += irradiance * material.sheenColor * sheenAlbedo * RECIPROCAL_PI;
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		diffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectDiffuse += diffuse;
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularIndirect += irradiance * material.sheenColor * IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness ) * RECIPROCAL_PI;
 	#endif
	vec3 singleScatteringDielectric = vec3( 0.0 );
	vec3 multiScatteringDielectric = vec3( 0.0 );
	vec3 singleScatteringMetallic = vec3( 0.0 );
	vec3 multiScatteringMetallic = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscatteringIridescence( material.dfg, material.diffuseColor, material.specularF90, material.iridescence, material.iridescenceF0Metallic, singleScatteringMetallic, multiScatteringMetallic );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscattering( material.dfg, material.diffuseColor, material.specularF90, singleScatteringMetallic, multiScatteringMetallic );
	#endif
	vec3 singleScattering = mix( singleScatteringDielectric, singleScatteringMetallic, material.metalness );
	vec3 multiScattering = mix( multiScatteringDielectric, multiScatteringMetallic, material.metalness );
	vec3 totalScatteringDielectric = singleScatteringDielectric + multiScatteringDielectric;
	vec3 diffuse = material.diffuseContribution * ( 1.0 - totalScatteringDielectric );
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	vec3 indirectSpecular = radiance * singleScattering;
	indirectSpecular += multiScattering * cosineWeightedIrradiance;
	vec3 indirectDiffuse = diffuse * cosineWeightedIrradiance;
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		indirectSpecular *= sheenEnergyComp;
		indirectDiffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectSpecular += indirectSpecular;
	reflectedLight.indirectDiffuse += indirectDiffuse;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}
#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif
#if 0 > 0
	varying vec4 vSpotLightCoord[ 0 ];
#endif
#if 0 > 0
	uniform sampler2D spotLightMap[ 0 ];
#endif
#ifdef USE_SHADOWMAP
	#if 0 > 0
		#define SUN_LIGHT_CASCADES 2
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow sunShadowMap[ 0 ];
		#else
			uniform sampler2D sunShadowMap[ 0 ];
		#endif
		uniform mat4 sunShadowMatrix[ 0 * SUN_LIGHT_CASCADES ];
		uniform vec4 sunShadowCascade[ 0 * SUN_LIGHT_CASCADES ];
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
		struct SunLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SunLightShadow sunLightShadows[ 0 ];
	#endif
	#if 2 > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow directionalShadowMap[ 2 ];
		#else
			uniform sampler2D directionalShadowMap[ 2 ];
		#endif
		varying vec4 vDirectionalShadowCoord[ 2 ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ 2 ];
	#endif
	#if 0 > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow spotShadowMap[ 0 ];
		#else
			uniform sampler2D spotShadowMap[ 0 ];
		#endif
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ 0 ];
	#endif
	#if 0 > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform samplerCubeShadow pointShadowMap[ 0 ];
		#elif defined( SHADOWMAP_TYPE_BASIC )
			uniform samplerCube pointShadowMap[ 0 ];
		#endif
		varying vec4 vPointShadowCoord[ 0 ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ 0 ];
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float interleavedGradientNoise( vec2 position ) {
			return fract( 52.9829189 * fract( dot( position, vec2( 0.06711056, 0.00583715 ) ) ) );
		}
		vec2 vogelDiskSample( int sampleIndex, int samplesCount, float phi ) {
			const float goldenAngle = 2.399963229728653;
			float r = sqrt( ( float( sampleIndex ) + 0.5 ) / float( samplesCount ) );
			float theta = float( sampleIndex ) * goldenAngle + phi;
			return vec2( cos( theta ), sin( theta ) ) * r;
		}
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			
#ifdef USE_REVERSED_DEPTH_BUFFER
shadowCoord.z -= shadowBias;
#else
shadowCoord.z += shadowBias;
#endif

			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
				float radius = shadowRadius * texelSize.x;
				vec2 pcfR = radius * vec2( 1.0, texelSize.y / texelSize.x );
shadow = (
texture( shadowMap, vec3( shadowCoord.xy + vec2( -0.5, -0.5 ) * pcfR, shadowCoord.z ) ) +
texture( shadowMap, vec3( shadowCoord.xy + vec2( 0.5, -0.5 ) * pcfR, shadowCoord.z ) ) +
texture( shadowMap, vec3( shadowCoord.xy + vec2( -0.5, 0.5 ) * pcfR, shadowCoord.z ) ) +
texture( shadowMap, vec3( shadowCoord.xy + vec2( 0.5, 0.5 ) * pcfR, shadowCoord.z ) )
) * 0.25;
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#elif defined( SHADOWMAP_TYPE_VSM )
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 distribution = texture2D( shadowMap, shadowCoord.xy ).rg;
				float mean = distribution.x;
				float variance = distribution.y * distribution.y;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					float hard_shadow = step( mean, shadowCoord.z );
				#else
					float hard_shadow = step( shadowCoord.z, mean );
				#endif
				
				if ( hard_shadow == 1.0 ) {
					shadow = 1.0;
				} else {
					variance = max( variance, 0.0000001 );
					float d = shadowCoord.z - mean;
					float p_max = variance / ( variance + d * d );
					p_max = clamp( ( p_max - 0.3 ) / 0.65, 0.0, 1.0 );
					shadow = max( hard_shadow, p_max );
				}
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#else
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				float depth = texture2D( shadowMap, shadowCoord.xy ).r;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					shadow = step( depth, shadowCoord.z );
				#else
					shadow = step( shadowCoord.z, depth );
				#endif
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#endif
	#if 0 > 0
		float getSunShadow(
			#if defined( SHADOWMAP_TYPE_PCF )
				sampler2DShadow shadowMap,
			#else
				sampler2D shadowMap,
			#endif
			SunLightShadow sunLightShadow,
			int shadowIndex
		) {
			vec4 shadowWorldPosition = vec4( vSunShadowWorldPosition.xyz + vSunShadowWorldNormal * sunLightShadow.shadowNormalBias, 1.0 );
			float viewDepth = vSunShadowWorldPosition.w;
			int cascadeOffset = shadowIndex * SUN_LIGHT_CASCADES;
			float shadow = 1.0;
			for ( int i = SUN_LIGHT_CASCADES - 1; i >= 0; i -- ) {
				vec4 cascade = sunShadowCascade[ cascadeOffset + i ];
				if ( viewDepth >= cascade.x && viewDepth < cascade.y ) {
					float cascadeShadow = getShadow(
						shadowMap,
						sunLightShadow.shadowMapSize,
						sunLightShadow.shadowIntensity,
						sunLightShadow.shadowBias,
						sunLightShadow.shadowRadius,
						sunShadowMatrix[ cascadeOffset + i ] * shadowWorldPosition
					);
					shadow = mix( cascadeShadow, shadow, smoothstep( cascade.z, cascade.y, viewDepth ) );
				}
			}
			return shadow;
		}
	#endif
	#if 0 > 0
	#if defined( SHADOWMAP_TYPE_PCF )
	float getPointShadow( samplerCubeShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 bd3D = normalize( lightToPosition );
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			#ifdef USE_REVERSED_DEPTH_BUFFER
				float dp = ( shadowCameraNear * ( shadowCameraFar - viewSpaceZ ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
				dp -= shadowBias;
			#else
				float dp = ( shadowCameraFar * ( viewSpaceZ - shadowCameraNear ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
				dp += shadowBias;
			#endif
			float texelSize = shadowRadius / shadowMapSize.x;
			vec3 absDir = abs( bd3D );
			vec3 tangent = absDir.x > absDir.z ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 );
			tangent = normalize( cross( bd3D, tangent ) );
			vec3 bitangent = cross( bd3D, tangent );
			float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
			vec2 sample0 = vogelDiskSample( 0, 5, phi );
			vec2 sample1 = vogelDiskSample( 1, 5, phi );
			vec2 sample2 = vogelDiskSample( 2, 5, phi );
			vec2 sample3 = vogelDiskSample( 3, 5, phi );
			vec2 sample4 = vogelDiskSample( 4, 5, phi );
			shadow = (
				texture( shadowMap, vec4( bd3D + ( tangent * sample0.x + bitangent * sample0.y ) * texelSize, dp ) ) +
				texture( shadowMap, vec4( bd3D + ( tangent * sample1.x + bitangent * sample1.y ) * texelSize, dp ) ) +
				texture( shadowMap, vec4( bd3D + ( tangent * sample2.x + bitangent * sample2.y ) * texelSize, dp ) ) +
				texture( shadowMap, vec4( bd3D + ( tangent * sample3.x + bitangent * sample3.y ) * texelSize, dp ) ) +
				texture( shadowMap, vec4( bd3D + ( tangent * sample4.x + bitangent * sample4.y ) * texelSize, dp ) )
			) * 0.2;
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#elif defined( SHADOWMAP_TYPE_BASIC )
	float getPointShadow( samplerCube shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float dp = ( shadowCameraFar * ( viewSpaceZ - shadowCameraNear ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			float depth = textureCube( shadowMap, bd3D ).r;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				depth = 1.0 - depth;
			#endif
			shadow = step( dp, depth );
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#endif
	#endif
#endif
#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif
#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif
#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif
#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif
#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif
#if 0 > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ 0 ];
#endif
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
#if 0 > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		
		#if 0 < 0
			float unionClipOpacity = 1.0;
			
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		
		#if 0 < 0
			bool clipped = true;
			
			if ( clipped ) discard;
		#endif
	#endif
#endif
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif
#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif
  {
    float u = vPav.x, v = vPav.y, dE = vPav.z, shW = vPav.w;
    // THE SEED IS SNAPPED (G1046, the user's TEST 11): vPavK is constant per mesh, but a perspective-correct
    // varying is NOT returned bit-exact (a / w interpolated, then times w: an ulp or two off, varying with the view).
    // The slab hashes (pvHash = fract(sin(dot(p, (127.1, 311.7))) * 43758.5)) turn that ulp into a new random
    // number PER PIXEL: slab lengths, joints and slab tones flipped from pixel to pixel and crawled as the camera
    // moved - the runway's flicker. pavSeed is k / 37 (render_world, render_premises), so the snap is exact.
    pvLoad(); vec4 pvK = PVT(36);   // G925: the row (the table), cls/seed/halfW/halfL exact per part
    float cls = floor(pvK.x + 0.5), seed = floor(pvK.y * 37.0 + 0.5) / 37.0, halfW = pvK.z, halfL = pvK.w;
    vec2 P = vec2(u, v);
    gMicH = vec4(0.0);                                                  // (DIRT-STRIP) a flat strip has no holes
    gMicDbg = vec3(0.0);
    vec2 uvS = P + vec2(seed * 37.0, seed * 91.0);
    vec2 pdx = dFdx(P), pdy = dFdy(P);                              // one pair of derivatives for both footprints (G1047)
    vec2 fw = abs(pdx) + abs(pdy) + 1e-5;                              // = fwidth(P)
    float fwm = max(fw.x, fw.y);
    // THE FOOTPRINT PER AXIS (G1047): a line of constant v (a longitudinal joint) is crossed by v alone, so its
    // anti-alias width is v's footprint - the length of v's screen gradient - not the larger of the two: looking
    // down a runway u's footprint is metres, v's centimetres, and max() smeared every longitudinal joint by u's
    vec2 fwA = sqrt(pdx * pdx + pdy * pdy) + 1e-5;
    float dist = distance(vPavW, cameraPosition);
    float detail = 1.0 - smoothstep(uDist.x, uDist.y, dist);
    float nrmK = uSpec.y * (1.0 - smoothstep(uDist.z, uDist.w, dist));
    gPlain = smoothstep(uDist.y * 0.8, uDist.y * 1.1, dist);
    bool sideFade = uSide.x > 0.5;
    bool paved = cls < 1.5, concrete = cls < 0.5, grassy = cls > 4.5 && cls < 5.5, road = uClass.w > 0.5, isPoly = uClass.w > 1.5;
    // THE FOOTPRINT RULE: a thin feature (a joint, a crack, a paint edge) is anti-aliased by fwidth,
    // and once the pixel's footprint exceeds the feature's width its coverage must SHRINK to the
    // width's share of the footprint - or a 6 cm joint paints a half-dark band as wide as the pixel
    // down the whole far runway (the user's circled blur, 2026-09-22)
    #define PV_THIN(width) min(1.0, (width) / max(fwm, 1e-5))
    // ---- 1-2 the base, hex-tiled, and its macro variation
    Smp base = pvSet(0, uvS);
    vec3 col = base.c.rgb; float hgt = base.c.a; vec3 nT = base.n.xyz; float rough = base.n.a;
    float m1 = pvNoise(uvS / 8.0), m2 = pvNoise(uvS / 40.0 + 3.7), m3 = pvNoise(uvS / 200.0 + 9.1);
    float macroL = (m1 - 0.5) * 0.3 + (m2 - 0.5) * 0.5 + (m3 - 0.5) * 0.6;
    float macroK = paved ? 1.0 : 1.6;                                  // a soft surface varies more: the wet, the dry, the mown
    col *= 1.0 + macroL * uMacro.x * 2.0 * macroK; col = pvHueTurn(col, macroL * uMacro.y * 3.0 * macroK); rough += macroL * uMacro.z;
    // THE FAR TIER IS THE SAME SURFACE (the user, 2026-09-22: "their values are radically different"):
    // no second set at a distance, no pull toward a mean either - a mip-averaged hex sample IS the
    // set's mean, and the layers on it (the damage, the moss, the wear) stay what they are; only the
    // relief goes flat. The near and the far are one luminance by construction; the rig's gate
    // measures it (--gate: the unlit albedo from 200 m against 3000 m, per class, within 12 %)
    if (detail < 0.999) { nT = mix(vec3(0.0, 0.0, 1.0), nT, detail); }
    float damp = smoothstep(0.55, 0.85, m3 * 0.6 + m2 * 0.4) * uStain.x;
    float dampN = pvFbm(uvS / uStain.y);
    damp = max(damp, smoothstep(0.6, 0.8, dampN) * uStain.x * 0.8);
    // the rubber's band, read by the moss (nothing grows in the touchdown zone) and painted below;
    // on a soft strip the same band is where the tyres MARK the surface
    float rubberPre = 0.0;
    if (!road) {
      float s0 = u, s1 = 2.0 * halfL - u;
      float band = max(smoothstep(uRubber.x, uRubber.y, s0) * (1.0 - smoothstep(uRubber.y, uRubber.z, s0)), smoothstep(uRubber.x, uRubber.y, s1) * (1.0 - smoothstep(uRubber.y, uRubber.z, s1)));
      float x = (abs(v) - uRubber2.y) / max(uRubber.w, 0.1);
      rubberPre = band * exp(-x * x);
    }
    // ---- 3 the paving lanes and their joints (concrete)
    float joint = 0.0, laneTone = 0.0, spall = 0.0;
    if (uLane.x > 0.5 && concrete) {
      // a concrete ROAD is poured in two lanes: one joint down the middle, its dirt and spall a
      // fraction of a runway's (the same band that reads as a joint on 45 m reads as a split on 6)
      float laneW = (road && !isPoly) ? max(halfW, 1.5) : max(uLane.y, 0.5), lvv = v + halfW + laneW * 0.5;
      float roadK = (road && !isPoly) ? 0.45 : 1.0;
      float lane = floor(lvv / laneW), lv = lvv - lane * laneW;
      float slabL = max(uLane2.y, 1.0) * (0.8 + 0.5 * pvHash(vec2(lane, seed + 7.0))), su = u + pvHash(vec2(lane, seed)) * slabL, slab = floor(su / slabL), lu = su - slab * slabL;
      laneTone = (pvHash(vec2(lane, seed + 1.0)) - 0.5) * 2.0 * uLane2.x + (pvHash(vec2(lane * 3.0, slab + seed)) - 0.5) * uLane2.x;
      float chip = pvNoise(uvS * 2.7) * uLane2.z;
      float jw = uLane.z * (0.6 + chip);
      float sv = lv < laneW - lv ? lv : lv - laneW, su2 = lu < slabL - lu ? lu : lu - slabL;
      float dv = abs(sv), du = abs(su2);
      vec2 fj = mix(vec2(fwm), fwA, uEdge2.y);                         // G1047: each joint by the footprint across it
      float jv = (1.0 - smoothstep(jw - fj.y, jw + fj.y, dv)) * min(1.0, 2.0 * jw / fj.y), ju = (1.0 - smoothstep(jw * 0.6 - fj.x, jw * 0.6 + fj.x, du)) * 0.35 * min(1.0, 1.2 * jw / fj.x);
      joint = max(jv, ju);
      float kd = uLane.w * 0.8;
      nT.y += -jv * kd * (sv / max(jw, 1e-3)) * nrmK; nT.x += -ju * kd * (su2 / max(jw, 1e-3)) * nrmK;
      spall = (1.0 - smoothstep(0.02, 0.45 * roadK, min(dv, du))) * smoothstep(0.35, 0.7, pvNoise(uvS * 1.7 + 5.0)) * uLane2.w * roadK;
      col *= 1.0 - joint * uLane2.w * 0.9 * roadK - spall * 0.35; rough = mix(rough, 0.95, joint * 0.7);
      hgt -= joint * 0.3;
    }
    col *= 1.0 + laneTone;
    // ---- 4 the cracks, and the damage set where the cracks are (paved)
    float crack = 0.0, dmg = 0.0;
    if (uCrack.x > 0.001 && paved) {
      float dens = pvFbm(uvS / 40.0 + 11.0) * 0.75 + pvFbm(uvS / 9.0 + 4.0) * 0.25;
      float near = (1.0 - smoothstep(0.0, 2.5, dE)) * 0.18 + joint * 0.12;
      float thr = 0.72 - uCrack.x * 0.35;
      float field = smoothstep(thr, thr + 0.22, dens + near);
      dmg = smoothstep(thr + 0.06, thr + 0.3, dens + near) * uCrack.w;
      if (field > 0.01) {
        float cw = uCrack.y + fwm;
        vec2 wp = uvS + (vec2(pvNoise(uvS / 3.7), pvNoise(uvS / 3.1 + 9.0)) - 0.5) * uCrack.z * 0.9;
        float e = pvVoro(wp / uCrack.z + 3.0);
        float wob = pvNoise(uvS * 5.0) * 0.6 + 0.4;
        float gate = smoothstep(0.35, 0.6, pvNoise(wp / (uCrack.z * 1.7) + 21.0) * 0.6 + field * 0.5);
        crack = (1.0 - smoothstep(cw * wob * 0.5, cw * wob * 1.5 + fwm, e * uCrack.z)) * field * gate * detail * PV_THIN(2.0 * uCrack.y);
        float e2 = pvVoro((wp + vec2(0.02, 0.0)) / uCrack.z + 3.0), e3 = pvVoro((wp + vec2(0.0, 0.02)) / uCrack.z + 3.0);
        vec2 ge = vec2(e2 - e, e3 - e) / 0.02;
        nT.xy += ge * crack * 0.35 * nrmK;
      }
      if (dmg > 0.004) { Smp d = pvSet(1, uvS); vec2 w2 = pvHw2(hgt, 1.0 - dmg, d.c.a, dmg, uHex.x); col = col * w2.x + d.c.rgb * w2.y * (1.0 + laneTone); nT = nT * w2.x + d.n.xyz * w2.y; rough = rough * w2.x + d.n.a * w2.y; hgt = hgt * w2.x + d.c.a * w2.y; }
      col *= 1.0 - crack * 0.7; rough = mix(rough, 0.97, crack);
    }
    // ---- 4b THE SOFT SURFACE (gravel, dirt, sand, grass): a second ground in patches, coarse
    // stony patches toward the edges, the compacted wheel band, and - on a road - the two ruts
    // with the tyres' tread and the grass between; on a strip the aircraft's own tracks
    float mixW = 0.0, coarse = 0.0, wheel = 0.0, tread = 0.0;
    float rut = 0.0, grassStripe = 0.0; vec2 rr = vec2(0.0);
    float aE = abs(v) / max(halfW, 0.5);                                // 0 on the centreline, 1 at the edge
    if (!paved) {
      // the second ground, in 10-25 m patches (the drier / the wetter / the mown), torn by a 2 m noise
      float mx = pvFbm(uvS / vec2(22.0, 9.0) + 41.0) * 0.75 + pvNoise(uvS / vec2(3.0, 1.6) + 8.0) * 0.25;
      mixW = smoothstep(0.48, 0.7, mx) * uSoft.x * 0.6;
      if (mixW > 0.004) { Smp m = pvSet(5, uvS); vec2 w2 = pvHw2(hgt, 1.0 - mixW, m.c.a, mixW, uHex.x * 4.0); col = col * w2.x + m.c.rgb * w2.y; nT = nT * w2.x + m.n.xyz * w2.y; rough = rough * w2.x + m.n.a * w2.y; hgt = hgt * w2.x + m.c.a * w2.y; }
      // the coarse, stony patches: more toward the edges (the loose stuff the wheels push out), less in the wheel band
      float cx = pvFbm(uvS / vec2(11.0, 4.5) + 17.0) * 0.7 + pvNoise(uvS / vec2(1.4, 0.8) + 3.0) * 0.3 + aE * 0.1;
      coarse = smoothstep(0.6, 0.82, cx) * uSoft.y * 0.7;
      if (coarse > 0.004) { Smp d = pvSet(1, uvS); vec2 w2 = pvHw2(hgt, 1.0 - coarse, d.c.a, coarse, uHex.x * 2.5); col = col * w2.x + d.c.rgb * w2.y; nT = nT * w2.x + d.n.xyz * w2.y; rough = rough * w2.x + d.n.a * w2.y; hgt = hgt * w2.x + d.c.a * w2.y; }
      if (road && !isPoly && uRut2.z > 0.5) {
        // THE ROAD: the wheel pair about a wandering centre; a second, fainter pair where the
        // traffic went round (a 200 m noise says where); the tread set ORIENTED along the road.
        // IN PROPORTION: the track never wider than the road holds, the wander inside it
        // THE TRACK IS A VEHICLE'S, NOT THE ROAD'S (2026-09-23, the user: "do they represent a real
        // interaxle distance? They seem big"). uRut.x is the HALF-TRACK in metres: 0.85 is a 1.7 m
        // pickup, and a pair of ruts sits at its centre +- that. It used to be 1.55 and was clamped to
        // halfW * 0.5, so a 6 m road wore its ruts 3 m apart - a vehicle nobody builds.
        // A road wide enough for two to PASS carries a track per direction on the lane centres; a
        // narrower one carries the single shared track, with the fainter second pass where the
        // traffic went round (a 200 m noise says where).
        float ht = min(uRut.x, halfW * 0.5), rw = min(uRut.y, halfW * 0.22);
        float twin = step(ht * 2.0 + rw * 2.0 + 0.35, halfW);     // 1 when two tracks fit side by side (a road over ~5.3 m)
        float lane = halfW * 0.5;
        float wander = min(uRut.w, max(mix(halfW, lane, twin) - ht - rw * 1.5, 0.0));
        float wa = wander * (pvNoise(vec2(u / uRut2.x, seed)) - 0.5) * 2.0;
        float wb = wander * (pvNoise(vec2(u / uRut2.x + 31.0, seed + 3.0)) - 0.5) * 2.0;
        float c = mix(wa, -lane + wa, twin);
        float c2 = mix(c + (pvHash(vec2(seed, 5.0)) > 0.5 ? 1.0 : -1.0) * (0.6 + 0.8 * pvNoise(vec2(u / 37.0, seed + 2.0))), lane + wb, twin);
        float on2 = mix(smoothstep(0.5, 0.65, pvNoise(vec2(u / 200.0 + 9.0, seed))), 1.0, twin);
        float k2 = mix(0.6, 1.0, twin);                            // the second track is as worn as the first when it is the other direction
        vec4 r1 = pvRuts2(u, v, c, ht, rw, uRut.z, seed);
        rr = r1.xy; rut = r1.x;
        vec4 r2 = pvRuts2(u, v, c2, ht, rw * mix(1.2, 1.0, twin), uRut.z * mix(0.5, 0.9, twin), seed + 9.0);
        rr += r2.xy * on2 * k2; rut = max(rut, r2.x * on2 * mix(0.7, 1.0, twin));
        // THE IMPRINT: the tyres' lugs pressed into the trough - a mask with its own relief (the
        // mask's gradient), where the ground is soft enough to take it (dirt and sand fully, gravel
        // and grass faintly), fading with the footprint (a 16 cm lug) and the distance
        float imp = uSoft.w * detail * PV_THIN(0.16) * ((cls > 2.5 && cls < 4.5) || cls > 5.5 ? 1.0 : 0.35);
        if (imp > 0.01 && r1.x > 0.05) {
          float tx = r1.z, tw = r1.w;
          float t0 = pvTread(u, tx, tw, seed), tu = pvTread(u + 0.012, tx, tw, seed), tv = pvTread(u, tx + 0.012, tw, seed);
          float lugK = imp * r1.x;
          nT.xy += vec2(tu - t0, tv - t0) / 0.012 * 0.075 * lugK * nrmK;       // the lug's walls
          col *= 1.0 - t0 * lugK * 0.1; rough += t0 * lugK * 0.06;              // its floor: pressed, damper
          tread = max(tread, t0 * lugK);
        }
        // the compacted band is wider than the trough (the wheels wander a little every pass)
        float gx1 = (v - c) / max(ht, 0.3);
        float bw = grassy ? 0.6 : 0.32;                                   // worn grass spreads wider than a rut in dirt
        wheel = max(exp(-pow((abs(gx1) - 1.0) / bw, 2.0)), on2 * mix(0.7, 1.0, twin) * exp(-pow((abs((v - c2) / max(ht, 0.3)) - 1.0) / bw, 2.0)));
        wheel = min(wheel, 1.0) * uSoft.z;
        tread = max(tread, rut * uSoft.w * 0.5);
        // the grass down the middle: between the wheels of a single track, between the two TRACKS on a
        // road that carries one each way (which is where it really grows - nobody drives the crown)
        float gc = mix(c, 0.0, twin), gw = mix(ht * 0.55, max(lane - ht, 0.35), twin);
        float gx = (v - gc) / max(gw, 0.1);
        grassStripe = uRut2.y * exp(-gx * gx) * smoothstep(0.3, 0.6, pvNoise(uvS / 1.3 + 7.0) * 0.7 + pvNoise(uvS / 9.0 + 2.0) * 0.3) * (grassy ? 0.0 : 1.0);
      } else if (!road && !isPoly && uRoad.x > 0.5) {
        // THE STRIP'S TYRE MARKS (DIRT-STRIP, 2026-11-09; the user: "they look like these are huge tanks having done them,
        // so the half track is really wrong"). They were two wandering pairs at the PAVED runway's rubber half-track
        // (uRubber2.y = rubberTrack, 2.4 m: wheels 4.8 m apart, each rut 0.85 m wide) under a compacted band a third of the
        // width. Now the strip is worn by the aeroplanes that use it - the validated fleet's own axles (PV_FLEET) - in
        // uRoad.x PASSES (a strip is no road: its uRoad row is free), each hashed off the seed. EVERY TRACK GOES SOMEWHERE
        // (the user on the first plan view: "the rounds are bad, the dashed lines too, and all tyre marks have to go
        // somewhere, probably out of the picture frame"): a pass runs the whole strip and on past its ends, or turns off it
        // and curves out over a side (to a taxiway, a stand, the grass) - no track starts or stops on the strip, no circles,
        // no skips. Most passes hold near the centreline, some well off it, all wandering a little (a 60 m, a 17 m and a 4 m
        // noise); each draws its two mains and its nose or tail wheel as tyre-wide tracks with the rut's relief (the normal
        // the user likes), heavier and lighter along its length; the first uRoad.y are FRESH (sharp, the tread pressed in),
        // the rest older (fainter, softer, wider). Summed they wear two LANES at the fleet's mean track: uRoad.w draws them as
        // the compacted ground (the expected density), which is also what the far view reads - a track thinner than its
        // pixel's footprint hands over to them (PV_THIN). uRubber2.w: the run-up's prop-blast scour at each end.
        float L = 2.0 * halfL, sd = seed * 37.0;
        float imp = uSoft.w * detail * PV_THIN(0.16) * (grassy ? 0.0 : ((cls > 2.5 && cls < 4.5) || cls > 5.5 ? 1.0 : 0.35));   // (no lugs pressed in turf: DIRT-STRIP 10 Nov)
        // (16 passes at most, as 4 x 4: the loop rule's small constants - no texture read inside, uRoad.x the count)
        for (int ka = 0; ka < 4; ka++) for (int kb = 0; kb < 4; kb++) {
          float fk = float(ka * 4 + kb);
          if (fk >= uRoad.x) continue;
          vec4 h = vec4(pvHash(vec2(fk, sd + 1.0)), pvHash(vec2(fk + 0.37, sd + 2.0)), pvHash(vec2(fk + 0.61, sd + 3.0)), pvHash(vec2(fk + 0.13, sd + 4.0)));
          vec4 h2 = vec4(pvHash(vec2(fk + 0.83, sd + 5.0)), pvHash(vec2(fk + 0.29, sd + 6.0)), pvHash(vec2(fk + 0.71, sd + 7.0)), pvHash(vec2(fk + 0.47, sd + 8.0)));
          vec3 F = h2.z < 0.3 ? PV_FLEET0 : (h2.z < 0.5 ? PV_FLEET1 : PV_FLEET2);   // half taildraggers, half the Cessna
          float ht = F.x, lim = max(halfW - ht - F.y - 0.5, 0.0);
          // the line: where the pilot held it (most near the centreline), and its wander
          float c = (h.x - 0.5) * halfW * (h.y < 0.7 ? 0.35 : 0.8)
                  + 0.9 * (pvNoise(vec2(u / 61.0 + fk * 7.3, sd + fk)) - 0.5) + 0.35 * (pvNoise(vec2(u / 17.0 + fk * 3.1, sd + fk + 0.5)) - 0.5)
                  + 0.06 * (pvNoise(vec2(u / 4.0 + fk * 1.7, sd + fk + 0.25)) - 0.5);
          c = clamp(c, -lim, lim);
          // a pass that turned off: from ux on it curves out over a side (a 14-26 m radius), off the strip and out of sight
          if (h.z < 0.3) { float ux = L * (0.25 + 0.6 * h.w), du = (h2.x < 0.5 ? 1.0 : -1.0) * (u - ux);
            if (du > 0.0) c += (h2.y < 0.5 ? -1.0 : 1.0) * du * du / (2.0 * (14.0 + 12.0 * h2.y)); }
          if (abs(v - c) > ht + 1.0) continue;
          float fresh = fk < uRoad.y ? 1.0 : 0.0, age = fresh > 0.5 ? 1.0 : mix(0.18 + 0.32 * h2.w, 0.45 + 0.35 * h2.w, min(uLookG.z, 1.0));   // (MUD: an old pass holds in mud)
          float on = 0.55 + 0.45 * pvNoise(vec2(u / 45.0 + fk * 5.0, sd + fk + 2.0));          // heavier and lighter along it, never gone
          float w = F.y * (1.0 + (1.0 - age) * 1.6);                                           // an old track is wider and softer
          float k0 = on * age * PV_THIN(2.0 * w), dk = uRut.z * w / 0.42 * (1.0 + 0.8 * uLookG.z);   // (MUD: deeper)                      // a track's relief in proportion to its width
          for (int j = 0; j < 4; j++) {
            if (j == 3) break;
            // the mains (j 0, 1), and the third wheel: a nose wheel as a main on the centre, a tail wheel faint, narrow, swivelling
            float third = j == 2 ? 1.0 : 0.0, nose = F.z;
            float x = v - c + (j == 0 ? ht : (j == 1 ? -ht : 0.0)) + 0.05 * (pvNoise(vec2(u / 0.6 + fk, sd + float(j))) - 0.5)
                    + third * (1.0 - nose) * 0.12 * (pvNoise(vec2(u / 3.0 + fk, sd + 9.0)) - 0.5);
            float wj = third > 0.5 ? mix(0.045, w * 0.9, nose) : w, kj = k0 * (third > 0.5 ? mix(0.4, 0.9, nose) : 1.0);
            if (abs(x) > wj * 2.5) continue;
            vec2 t = pvTyre(x, wj);
            rr.y += t.y * dk * kj * 0.5; rut = max(rut, t.x * kj);
            col *= 1.0 - 0.14 * uLookG.z * t.x * kj; rough -= 0.22 * uLookG.z * t.x * kj * fresh;   // (MUD: a track in mud dark and wet, a fresh one glistens)
            // the imprint: a fresh pass's lugs
            if (imp > 0.01 && fresh > 0.5 && third < 0.5 && t.x * on > 0.05) {
              float sj = sd + fk + float(j) * 3.0;
              float t0 = pvTread(u, x, wj, sj), tu = pvTread(u + 0.012, x, wj, sj), tv = pvTread(u, x + 0.012, wj, sj);
              float lugK = imp * t.x * on * (1.0 + uLookG.z);   // (MUD: the lugs pressed harder)
              nT.xy += vec2(tu - t0, tv - t0) / 0.012 * 0.075 * lugK * nrmK;
              col *= 1.0 - t0 * lugK * 0.1; rough += t0 * lugK * 0.06;
              tread = max(tread, t0 * lugK);
            }
          }
        }
        // THE LANES: the ground the passes compacted - their expected density across (the fleet's mean half-track,
        // spread by the wander, and the centre wheel's lane), ragged
        float sig = 0.35 + 0.05 * halfW, mh = PV_FLEET_MEAN;
        float vv = abs(v) + (pvNoise(vec2(u / 11.0, seed + 4.0)) - 0.5) * 0.4;
        float l1 = (vv - mh) / sig, l2 = v / (sig * 0.8);
        float ln = max(exp(-l1 * l1), 0.55 * exp(-l2 * l2));
        wheel = ln * uSoft.z * uRoad.w * (0.75 + 0.25 * pvNoise(uvS / 3.0)) * (0.85 + 0.3 * pvNoise(uvS / vec2(4.0, 0.7) + 5.0));
        // THE RUN-UP'S SCOUR at each end: behind where the aeroplane ran up, facing down the strip, the blast blew the
        // loose stuff off the packed ground, in streaks along the strip
        if (uRubber2.w > 0.001) for (int e = 0; e < 2; e++) {
          float fe = float(e), se = e == 0 ? u : L - u;
          if (se > 26.0) continue;
          vec2 o = vec2(7.0 + 9.0 * pvHash(vec2(fe, sd + 21.0)), (pvHash(vec2(fe, sd + 22.0)) - 0.5) * max(halfW - 2.0, 0.0) * 0.3);
          float sq = (v - o.y) / (1.2 + 0.18 * max(o.x - se, 0.0));
          float sc = (1.0 - smoothstep(o.x - 9.0, o.x + 1.0, se)) * smoothstep(-0.5, 2.0, se) * exp(-sq * sq);
          float stk = smoothstep(0.35, 0.75, pvNoise(vec2(se / 2.5, (v - o.y) / 0.22) + fe * 9.0 + sd));
          col *= 1.0 - sc * uRubber2.w * (0.04 + 0.08 * stk); rough -= sc * uRubber2.w * 0.05;
        }
      } else if (!road || isPoly) {
        // THE STRIP: the aircraft roll down the middle - a compacted band a third of the width,
        // its edge ragged; in the touchdown zones the tyres mark it in streaks; and one or two
        // wandering wheel pairs (the aeroplanes do not all track the centreline)
        float wb = 1.0 - smoothstep(0.12, 0.52, aE + (pvNoise(vec2(u / 9.0, seed + 4.0)) - 0.5) * 0.2 + (pvNoise(uvS / 1.7) - 0.5) * 0.1);
        wheel = wb * uSoft.z * (0.75 + 0.25 * pvNoise(uvS / 3.0));
        float streak = pvFbm(vec2(u / 6.0, v / 0.35) + seed * 3.0);
        tread = rubberPre * smoothstep(0.42, 0.7, streak) * uSoft.w * 0.5;
        float imp = uSoft.w * detail * PV_THIN(0.16) * (grassy ? 0.0 : ((cls > 2.5 && cls < 4.5) || cls > 5.5 ? 1.0 : 0.35));   // (no lugs pressed in turf: DIRT-STRIP 10 Nov)
        for (int k = 0; k < 2; k++) {
          float fk = float(k);
          float c = (pvNoise(vec2(u / (uRut2.x * 2.5) + fk * 13.0, seed + fk)) - 0.5) * halfW * 0.5;
          float on = smoothstep(0.45, 0.6, pvNoise(vec2(u / 260.0 + fk * 7.0, seed + 3.0 + fk)));
          vec4 r2 = pvRuts2(u, v, c, uRubber2.y, uRut.y * 1.4, uRut.z * 0.35, seed + fk * 4.0);
          rr += r2.xy * on * 0.5; rut = max(rut, r2.x * on * 0.6);
          // the imprint along the pair (the same lugs a road's ruts carry)
          if (imp > 0.01 && r2.x * on > 0.05) {
            float t0 = pvTread(u, r2.z, r2.w, seed + fk), tu = pvTread(u + 0.012, r2.z, r2.w, seed + fk), tv = pvTread(u, r2.z + 0.012, r2.w, seed + fk);
            float lugK = imp * r2.x * on;
            nT.xy += vec2(tu - t0, tv - t0) / 0.012 * 0.075 * lugK * nrmK;
            col *= 1.0 - t0 * lugK * 0.1; rough += t0 * lugK * 0.06;
            tread = max(tread, t0 * lugK);
          }
        }
      }
      // the compacted band: the tracks set (finer, packed, a shade darker), its normal calmer
      if (wheel > 0.004) { Smp t = pvSet(4, uvS); vec2 w2 = pvHw2(hgt, 1.0 - wheel, t.c.a, wheel, uHex.x); col = col * w2.x + t.c.rgb * w2.y * 0.92; nT = nT * w2.x + t.n.xyz * w2.y * 0.7; rough = rough * w2.x + (t.n.a - 0.06) * w2.y; hgt = hgt * w2.x + t.c.a * w2.y; }
      // the tread is the lugs' own relief (above) and a compaction of the ground they pressed: a shade
      // darker, a little smoother - never a texture of its own (an oriented, stretched set drew the hex
      // lattice as triangles and moired into a flicker, 2026-09-22)
      if (tread > 0.004) { col *= 1.0 - tread * 0.08; rough -= tread * 0.05; }
      // the rut's relief: the trough's slope, in proportion to its width (a 30 cm rut is not a ditch)
      nT.y += -rr.y * uRut.y * 0.9 * nrmK;
      col *= 1.0 - rut * 0.06;
      // THE RELIEF, READ (DIRT-STRIP; the user, 9 Nov via A0: "the new bumpy dirt strips should also have some influence
      // on the texture and normal that allows to read that thing ... the main thing is that we have to be able to read the
      // relief"). The bumps are geometry, lit by their own normals (the ribbon's 0.25 m rows); on top, what a real strip's
      // relief does to its surface, read from the SAME field (pvRelief = 26b reliefUV): the crowns dry and lighter, the
      // hollows damp and darker with the loose gravel collected in them, grass on the untrafficked middle ridge, at the
      // edges and on the hazards' mounds - so a bump reads by its colour from the approach, before its shading does
      if (uMicro2.w > 0.5 && !grassy) {
        float fillM = uMicro.w > 0.0 ? clamp((uPavWet - 0.25) / 0.6, 0.0, 1.0) * uMicro.w : 0.0;
        gMicH = pvHoles(u, -v, halfW, 2.0 * halfL, fillM);
        float rel = pvRelief(u, -v, halfW, 2.0 * halfL, gMicH);
        float rs = uMicro2.x * 3.4 + 0.3 * (uMicro2.w - 1.0) + 0.4 * uMicro3.y + 0.02, rn = clamp(rel / rs, -1.5, 1.5), cueK = 1.0 - smoothstep(uDist.x, uDist.y * 0.7, dist);
        // THE SHAPE, READ (the user, 9 Nov 16:40: "I can't see any difference ... lightening the dry zones and the tops, and
        // darkening the bottoms, the micro valleys ... there is little pairing between topology and texture"). The height
        // alone (rn) shades the long rolls; the bumps themselves are read by their CURVATURE - the field minus the mean of
        // its four neighbours, the same octaves the wheels stand on (pvBand = pvRelief's): a convex crown is dry, its fines
        // blown and rolled off, the stones left (the coarse set, lighter, paler); a concave micro valley is where the fines
        // and the water collect (the compacted fine set, darker, browner, smoother, darker still when the soil is wet).
        // Two bands, each fading as the pixel's footprint outgrows it (no sparkle): the 1-2 m bumps (+-0.25 m) up close,
        // the 4-8 m ones (+-1 m) to short final; the rolls and the hazards past that. The same four neighbours give the
        // bumps' slope, drawn x uMicroNrm between the rows (PV_MICRO_NRM). The worn lanes' trough (26b ruts, the field's
        // own law) is read the same way: dark in its concave bottom, light on its convex shoulders.
        int sdM = int(uMicro.x + 0.5);
        float LM = 2.0 * halfL, tM = smoothstep(0.0, 4.0, u) * smoothstep(0.0, 4.0, LM - u) * smoothstep(0.5, 2.5, halfW - abs(v));
        float a1 = max(uMicro2.x, 1e-5), sK = clamp(a1 / 0.009, 0.3, 1.0);           // a little chaos reads a little
        float kF = (1.0 - smoothstep(0.10, 0.40, fwm)) * cueK * tM, kM = (1.0 - smoothstep(0.6, 2.5, fwm)) * cueK * tM;
        vec2 qM = vec2(u, -v); float cF = 0.0, cM = 0.0; vec2 gR = vec2(0.0);       // (qM: the field's frame, v = -the ribbon's)
        if (kF > 0.01) {
          float c0 = pvBand(qM, 4, sdM), xp = pvBand(qM + vec2(0.25, 0.0), 4, sdM), xm = pvBand(qM - vec2(0.25, 0.0), 4, sdM);
          float yp = pvBand(qM + vec2(0.0, 0.25), 4, sdM), ym = pvBand(qM - vec2(0.0, 0.25), 4, sdM);
          cF = (c0 - 0.25 * (xp + xm + yp + ym)) / (0.55 * a1 + 0.03 * uMicro3.y);
          gR += kF * vec2(xp - xm, -(yp - ym)) / 0.5;                                  // dh/du, dh/dv (the ribbon's v)
        }
        if (kM > 0.01) {
          float c0 = pvBand(qM, 2, sdM), xp = pvBand(qM + vec2(1.0, 0.0), 2, sdM), xm = pvBand(qM - vec2(1.0, 0.0), 2, sdM);
          float yp = pvBand(qM + vec2(0.0, 1.0), 2, sdM), ym = pvBand(qM - vec2(0.0, 1.0), 2, sdM);
          cM = (c0 - 0.25 * (xp + xm + yp + ym)) / (0.9 * a1 + 0.17 * uMicro3.y);
          gR += 0.5 * kM * vec2(xp - xm, -(yp - ym)) / 2.0;
        }
        // the aeroplanes' lanes: h = -rut x L(v), L the lanes' Gaussian (26b lanes; rut 4 chaos cm, chaos off a1: 26b's ISO law)
        float sigM = 0.35 + 0.05 * halfW, l1 = (abs(v) - PV_FLEET_MEAN) / sigM, l2 = v / (sigM * 0.8);
        float chM = clamp(log2(max(pow(a1 * 0.428, 2.0) / 0.00707 / 16e-6, 1.0)) / 10.0, 0.0, 1.0), rutM = 0.04 * chM;
        float e1 = exp(-l1 * l1), e2 = 0.55 * exp(-l2 * l2);
        float lc = e1 > e2 ? (2.0 - 4.0 * l1 * l1) * e1 / (sigM * sigM) : (2.0 - 4.0 * l2 * l2) * e2 / (sigM * sigM * 0.64);   // -L''
        float ld = e1 > e2 ? -2.0 * l1 / sigM * e1 * sign(v) : -2.0 * l2 / (sigM * 0.8) * e2;                                   // L'
        float kR = kM * clamp(rutM / 0.03, 0.0, 1.0);
        gR.y += kR * -rutM * ld;
        float cR = -kR * lc * sigM * sigM * 0.6;                                        // concave bottom < 0, convex shoulders > 0
        float sM = clamp(0.5 * kF * cF + 0.45 * kM * cM + 0.8 * cueK * rn + cR, -1.6, 1.6);
        float crown = smoothstep(0.05, 1.0, sM) * sK, hollow = smoothstep(0.05, 1.0, -sM) * sK;
        // (the user 15 Nov, a golden-hour shot: "things looking like rocks, but actually rendering in a glitchy way. Or maybe these
        //  are puddles? ... they look bad and need to go") a hazard's mound was painted dry and stony from a 3-10 cm contour: a 2-4 m
        //  pale flat sheet with a hard outline, the bump's own normals crumpling it. Now a faint dryness over its whole rise
        crown = max(crown, uLookS.x * smoothstep(0.02, 0.3, gMicH.w) * cueK);          // a hazard's mound: a little drier (sfMound)
        hollow = max(hollow, smoothstep(0.01, 0.05, gMicH.x) * cueK);                  // a pothole, a hazard's hole: mud
        hollow = max(hollow, smoothstep(0.03, 0.10, -gMicH.w) * cueK);
        // THE WAYS, READ (RUTS FIRST - the user, 9 Nov 17:00: "the main relief should come from the ruts themselves ... used by
        // the planes, but also by other vehicles, pedestrians, animals, carriages ... too clean"): pvWays = 26b waysAt. Its
        // berms are loose and dry (the crown's look); its troughs are their own look below; the slope across them per pixel
        // (two more reads, 2 cm apart, only near a way)
        vec4 wy = pvWays(u, -v, halfW, sdM); float tW = wy.y * tM, bermW = 0.0, gW = 0.0;
        if (uMicro3.x > 0.0 && (wy.y > 0.002 || wy.x > 0.0005)) {
          float wp = pvWays(u, -v + 0.02, halfW, sdM).x, wm = pvWays(u, -v - 0.02, halfW, sdM).x;
          gW = (wp - wm) / 0.04 * tM;                                                     // dh / dv, the field's v
          bermW = clamp(wy.x / (0.35 * uMicro3.x + 1e-4), 0.0, 1.0) * (1.0 - wy.y) * tM;
        }
        crown = max(crown, 0.9 * bermW * cueK); hollow *= 1.0 - tW;
        // THE RUTS' WATER (26b rutWater): the vehicles' rut deeper than (1 - 0.35 fill) of its depth, into the puddles' own
        // water and damp ring (11b draws it - the same muddy water)
        if (fillM > 0.0 && wy.z > -0.5 && wy.z < 0.25 && wy.y > 0.3) {
          gMicH.y = max(gMicH.y, tM * max(0.0, max(-wy.x, 0.0) - uMicro3.x * (1.0 - 0.35 * fillM)));
          gMicH.z = max(gMicH.z, smoothstep(0.3, 0.8, wy.y) * tM);
        }
        if (crown > 0.02) { Smp g = pvSet(1, uvS); float gk = 0.45 * crown; vec2 w2 = pvHw2(hgt, 1.0 - gk, g.c.a, gk, uHex.x * 2.5); col = col * w2.x + g.c.rgb * w2.y; nT = nT * w2.x + g.n.xyz * w2.y; rough = rough * w2.x + g.n.a * w2.y; hgt = hgt * w2.x + g.c.a * w2.y; }
        if (hollow > 0.02) { Smp g = pvSet(4, uvS); float gk = 0.55 * hollow; vec2 w2 = pvHw2(hgt, 1.0 - gk, g.c.a, gk, uHex.x * 2.5); col = col * w2.x + g.c.rgb * w2.y; nT = nT * w2.x + g.n.xyz * w2.y * 0.7; rough = rough * w2.x + g.n.a * w2.y; hgt = hgt * w2.x + g.c.a * w2.y; }
        float lumM = dot(col, vec3(0.299, 0.587, 0.114));
        // (15 Nov, the same shot) the crowns' lift was x 1.24 + 0.02: a low sun behind turned every convex patch into a pale sheet;
        // a crown now reads by its coarse set (above) and a faint lift, no paler than the ground round it by more than ~6 %
        col = mix(col, mix(col, vec3(lumM), 0.15) * (1.0 + uLookS.y) + vec3(0.067, 0.058, 0.05) * uLookS.y, crown); rough += 0.08 * crown;   // (sfCrownLift)
        col = mix(col, col * vec3(0.66, 0.58, 0.48) * (1.0 - 0.18 * clamp(uPavWet, 0.0, 1.0)), hollow); rough -= (0.10 + 0.15 * clamp(uPavWet, 0.0, 1.0)) * hollow;
        nT.xy -= gR * PV_MICRO_NRM * (1.0 + 0.8 * uLookG.w);                                                     // the bumps' slope between the rows (after the blends)
        nT.y += gW;                                                                     // the ways' walls (the ribbon's v = -the field's)
        gMicDbg = mix(mix(vec3(0.5), vec3(0.95, 0.72, 0.2), crown), vec3(0.2, 0.35, 0.95), hollow);
        // the troughs: packed fines, darker, smoother (wet: darker, glossy); a cart's grooves sharp and dark, the path pale
        // trodden; and the marks in them up close - a vehicle's tread on the rut's floor, the horse's hooves between the
        // cart's grooves, the walkers' and the animals' prints along the path
        if (tW > 0.01) {
          float wetW = clamp(uPavWet, 0.0, 1.0);
          bool cartW = wy.z > 0.75 && wy.z < 1.25, horse = wy.z > 1.25 && wy.z < 1.75, pathW = wy.z > 1.75;
          Smp tf = pvSet(4, uvS); float tk = tW * (cartW ? 0.4 : 0.75);
          vec2 w2 = pvHw2(hgt, 1.0 - tk, tf.c.a, tk, uHex.x); col = col * w2.x + tf.c.rgb * w2.y; nT = nT * w2.x + tf.n.xyz * w2.y * 0.5; rough = rough * w2.x + (tf.n.a - 0.08) * w2.y; hgt = hgt * w2.x + tf.c.a * w2.y;
          col *= 1.0 - tW * (cartW ? 0.42 : (pathW ? 0.12 : 0.26)) * (1.0 + 0.5 * wetW);
          rough -= tW * (0.06 + 0.3 * wetW);
          float pk = (1.0 - smoothstep(0.006, 0.025, fwm)) * cueK * tW;
          if (pk > 0.01) {
            if (wy.z < 0.25) { float tr = pvTread(u, wy.w * 0.15, 0.15, float(sdM) + 3.0) * pk; col *= 1.0 - 0.18 * tr; rough += 0.05 * tr; }
            else if (horse || pathW) {
              float per = horse ? 0.38 : 0.33, cu = floor(u / per), fu = fract(u / per), hs = pmH(int(cu), horse ? 7 : 8, sdM + 451);
              vec2 sz = horse ? vec2(0.065, 0.055) : (hs < 0.55 ? vec2(0.13, 0.05) : vec2(0.04, 0.035));   // a hoof; a boot; a paw
              vec2 hp = vec2((fu - 0.5) * per, wy.w * (horse ? 0.18 : 0.17) - (mod(cu, 2.0) - 0.5) * (horse ? 0.14 : 0.18) - (hs - 0.5) * 0.06);
              float pr = length(hp / sz), mk = (1.0 - smoothstep(0.7, 1.0, pr)) * step(horse ? 0.15 : 0.3, hs) * pk;
              col *= 1.0 - 0.32 * mk; rough += 0.04 * mk; nT.xy += vec2(hp.x, -hp.y) / sz * mk * 0.25;
            }
          }
          if (tW > 0.4) gMicDbg = wy.z < 0.25 ? vec3(0.85, 0.15, 0.15) : (cartW ? vec3(0.8, 0.15, 0.8) : (horse ? vec3(0.55, 0.3, 0.1) : vec3(0.15, 0.75, 0.25)));
        }
        // THE ROCKS (26b rockIn; the user, 9 Nov 17:05: "don't forget the little and medium rocks in there, they will also change
        // the looks. Not for the grass strip"): a stone, 7-27 cm, in a 1.2 m cell or a pebble, 1.5-6.5 cm, in a 0.3 m one, more
        // toward the edges, none in a trough; drawn per pixel - a dome's light, its own grey, the soil darkened round its foot -
        // and gone once smaller than the pixel. Drawn only: the rocks the wheels hit are their own work
        float rkK = uMicro3.w > 0.0 ? (1.0 - clamp(wy.y * 1.5, 0.0, 1.0)) * cueK * smoothstep(0.3, 0.6, halfW - abs(v)) : 0.0;
        if (rkK > 0.01) for (int bI = 1; bI < 2; bI++) {   // (bI 0, the 7-27 cm stones: the rock pack's meshes now, render_world standRocks)
          vec4 RK = pvRockIn(u, -v, halfW, bI == 0, sdM);
          if (RK.z <= 0.0) continue;
          float vis = rkK * smoothstep(0.5, 1.5, RK.z / max(fwm, 1e-4));
          if (vis < 0.01) continue;
          // not a disc (9 Nov 20:50 stills: pale coins): turned, flattened up to 1.7:1, a knobbly outline off the noise round it
          float ca = cos(RK.w * 6.283), sa = sin(RK.w * 6.283);
          vec2 q = vec2(ca * RK.x + sa * RK.y, -sa * RK.x + ca * RK.y) * vec2(1.0, 1.0 + 0.7 * fract(RK.w * 7.13));
          float r0 = length(q), r = r0 * (1.0 + 0.32 * (pvNoise(q / max(r0, 1e-3) * 1.4 + RK.w * 53.0) - 0.5));
          if (r < 1.0) {
            float top = sqrt(max(1.0 - r * r, 0.0));
            // the island's own rock, grey-brown, darker than the dry soil's crowns - and dusted with the soil it lies in, most at its foot
            // (the user 12 Nov, with the 9 Nov picture: "the small ones really gave dirt a more believable look") - the 9 Nov pale
            // grey and size back, a light dusting at the foot only; the turned, knobbly outline and the wet darkening kept
            vec3 sc = mix(vec3(0.44, 0.42, 0.39), vec3(0.63, 0.59, 0.53), RK.w) * (0.8 + 0.4 * pvNoise(uvS / 0.07 + RK.w * 37.0));
            sc = mix(sc, col, 0.04 + 0.16 * (1.0 - top));
            // WET (the user, 9 Nov 21:20: "they do not look wet"): a wet stone is darker and glossy - its own 0.6 gave it the dry
            // soil's matt where the wet soil around it shone
            float wetS = clamp(uPavWet, 0.0, 1.0);
            col = mix(col, sc * (0.78 + 0.3 * top) * (1.0 - 0.35 * wetS), vis); rough = mix(rough, mix(0.6, 0.15, wetS), vis);
            nT.xy += vec2(RK.x, -RK.y) / max(length(RK.xy), 1e-3) * (0.6 * r / max(top, 0.25)) * vis;
            gMicDbg = vec3(1.0);
          } else if (r < 1.35) col *= 1.0 - 0.3 * vis * (1.0 - smoothstep(1.0, 1.35, r));   // its foot: the soil it sits in
        }
        float worn = max(exp(-l1 * l1), 0.55 * exp(-l2 * l2));
        float wild = clamp(uMicro2.z / 0.26, 0.0, 1.0);                                // a rough strip is a less tended one
        // (the user 15 Nov, the same shot: "they look bad and need to go") the painted grass - a flat texture, its own normals
        // crumpling it - lay in hard-edged sheets on a hazard's mound (from a 3-10 cm contour) and along the edges, beige under a low
        // sun. Gone from the mounds and the edges (the grass field's blades grow beside the strip - LOOK-1's GRASS-ON-GREEN); a
        // faint, soft-edged share stays on the untrafficked middle ridge
        float grassK = (1.0 - clamp(worn * 1.4, 0.0, 1.0)) * uLookS.z * wild;   // (sfGrassK)
        grassK *= smoothstep(0.25, 0.85, pvNoise(uvS / 1.4 + 23.0) * 0.6 + pvNoise(uvS / 5.0 + 3.0) * 0.4) * cueK;
        if (grassK > 0.02) { Smp g = pvSet(3, uvS); vec2 w2 = pvHw2(hgt, 1.0 - grassK, g.c.a, grassK, uHex.x); col = col * w2.x + g.c.rgb * w2.y; nT = nT * w2.x + g.n.xyz * w2.y; rough = rough * w2.x + g.n.a * w2.y; hgt = hgt * w2.x + g.c.a * w2.y; }
      }
      // a grass strip is mown: stripes across, 3.5 m, a few per cent - the cut, not a colour
      if (grassy) { float mw = uSoft2.y * 0.05 * (mod(floor((v + halfW) / 3.5), 2.0) * 2.0 - 1.0) * smoothstep(0.0, 1.0, dE); col *= 1.0 + mw; }
    }
    // ---- 5 the patches (a repair over the old surface, paved), with a rim
    float pch = 0.0;
    if (uPatch.x > 0.001 && paved) {
      vec2 cell = vec2(uPatch.w, 6.0), ci = floor(uvS / cell); vec2 h = pvHash2(ci + seed);
      if (h.x < uPatch.x) {
        vec2 h2 = pvHash2(ci * 3.1 + 7.0), lo = ci * cell + h2 * cell * 0.4, hi = lo + cell * (0.35 + 0.5 * pvHash2(ci + 2.0));
        pch = pvBox(uvS, lo, hi, fw + 0.12);
        float pl = dot(col, vec3(0.2126, 0.7152, 0.0722));
        vec3 pc = mix(vec3(pl), col, 0.35) * (0.28 + 0.5 * uPatch.y) * (0.9 + 0.2 * pvNoise(uvS * 3.0));
        // the rim: the patch stands a little proud - its edge's gradient tilts the normal
        vec2 gp = vec2(pvBox(uvS + vec2(0.03, 0.0), lo, hi, fw + 0.12) - pch, pvBox(uvS + vec2(0.0, 0.03), lo, hi, fw + 0.12) - pch) / 0.03;
        nT.xy += gp * 0.06 * nrmK * detail;
        col = mix(col, pc, pch); rough = mix(rough, uPatch.z, pch); crack *= 1.0 - pch; joint *= 1.0 - pch; nT.xy *= 1.0 - pch * 0.7;
      }
    }
    // ---- 6 the moss and the stains (paved)
    float moss = 0.0;
    if (uMoss.x > 0.001 && paved) {
      float mn = pvFbm(uvS / uMoss.w + 23.0) * 0.7 + pvNoise(uvS / 0.45 + 3.0) * 0.3;
      float er = min(uMoss.y, halfW * 0.35);
      float reach = (1.0 - smoothstep(0.0, max(er, 0.3), dE)) * 0.45 + joint * uMoss.z * 0.6 + crack * 0.35 + spall * 0.3;
      moss = smoothstep(0.66, 0.84, mn + reach * 0.35) * uMoss.x * (1.0 - rubberPre);
      if (moss > 0.004) { Smp m = pvSet(5, uvS); vec2 w2 = pvHw2(hgt, 1.0 - moss, m.c.a, moss, uHex.x); col = col * w2.x + m.c.rgb * w2.y; nT = nT * w2.x + m.n.xyz * w2.y; rough = rough * w2.x + m.n.a * w2.y; }
    }
    col *= 1.0 - damp * 0.35; rough -= damp * uStain.z;
    // ---- 6b THE TRAFFIC'S POLISH (2026-09-23): a paved road wears in the WHEEL PATHS - two to a
    // lane, at the vehicle's own half-track from the lane's centre. The aggregate there is polished
    // smoother and a shade darker, and the paint that crosses them is scrubbed away. It needs no
    // special case for the centre line: that line lies between the wheels of both directions, which
    // is exactly why it outlives the edge lines on a real road.
    float polish = 0.0;
    if (paved && road && !isPoly && uRoad.x > 0.5 && uRoad.z > 0.001) {
      float lw = max(uRoad.y, 1.5);
      float lane = clamp(floor((v + halfW) / lw), 0.0, uRoad.x - 1.0);
      float lc = (lane + 0.5) * lw - halfW;
      float dmin = min(abs(v - (lc - uRut.x)), abs(v - (lc + uRut.x)));
      polish = exp(-pow(dmin / 0.42, 2.0)) * uRoad.z * (0.65 + 0.35 * pvNoise(vec2(u / 29.0, seed + 6.0)));
      col *= 1.0 - polish * 0.06;
      rough = mix(rough, rough * 0.70, polish);
    }
    // ---- 7 the markings (rects, rules, segments), weathered; the paint is a LAYER: it fills the
    // surface's grain, it has its own roughness, and its edge is a step the light catches
    vec3 mk = vec3(0.0); float paint = 0.0;
    if (uMarkN > 0 || uSegN > 0) {
      mk = pvMarks(P, fw);
      float wear = clamp((pvFbm(uvS / 0.45 + 51.0) * 0.7 + pvFbm(uvS / 3.0 + 8.0) * 0.3 - 0.15) / 0.7, 0.0, 1.0);
      float age = uMark.x;
      // ...and the traffic: paint under a wheel path is scrubbed, paint between them keeps
      float keep = smoothstep(age - 0.35, age + 0.15, wear) * (1.0 - crack * 0.8) * (1.0 - joint * 0.7) * (1.0 - spall * 0.6) * (1.0 - pch)
                 * (1.0 - polish * 0.8) * (1.0 - wheel * 0.5);
      float w = mk.x * keep, y = mk.y * keep;
      float mown = grassy ? mk.z * uMark.w : 0.0;
      vec3 pw = uPaint0.rgb, py = uPaint1.rgb;
      float chalk = uMark.z * age;
      col = mix(col, mix(pw, col, chalk * 0.7), w); col = mix(col, mix(py, col, chalk * 0.6), y);
      col = mix(col, col * 0.86, mown);
      paint = max(w, y);
      rough = mix(rough, uMark.y + chalk * 0.25, paint);
      nT.xy *= 1.0 - paint * 0.6;                                        // the paint fills the grain
      if (uSoft2.x > 0.001 && detail > 0.01 && paint > 0.002 && paint < 0.998) {
        // the edge: the coverage's gradient, two more reads of the rect list, only on the edge itself
        vec3 m1x = pvMarks(P + vec2(0.01, 0.0), fw), m1y = pvMarks(P + vec2(0.0, 0.01), fw);
        vec2 gm = vec2(max(m1x.x, m1x.y) - max(mk.x, mk.y), max(m1y.x, m1y.y) - max(mk.x, mk.y)) / 0.01;
        nT.xy -= gm * uSoft2.x * 0.004 * keep * nrmK;
      }
    }
    // ---- 8 the rubber in the touchdown zones (paved)
    float rubber = 0.0;
    if (rubberPre > 0.001 && uRubber2.x > 0.001) {
      float streak = pvFbm(vec2(u / 8.0, v / 0.3) + seed);
      rubber = uRubber2.x * rubberPre * smoothstep(0.35, 0.75, streak + uRubber2.z * 0.3 - 0.15);
      col *= 1.0 - rubber * 0.8; rough = mix(rough, 0.45, rubber); nT.xy *= 1.0 - rubber * 0.5;
    }
    // ---- 9 the shoulder's vehicle paths (any class with a band wide enough to drive on)
    if (dE < -0.5 && uRut2.w > 0.5 && uEdge.y > 4.0 && !sideFade) {
      float room = smoothstep(4.0, 9.0, uEdge.y);
      for (int k = 0; k < 4; k++) {
        if (float(k) >= uRut2.w) break;
        float fk = float(k) + (v < 0.0 ? 4.0 : 0.0);
        float mean = 2.5 + max(uEdge.y - 5.0, 0.5) * pvHash(vec2(fk, seed + 3.0));
        float wander = uRut.w * 6.0 * (pvNoise(vec2(u / uRut2.x + fk * 17.0, seed)) - 0.5) + uRut.w * 1.5 * (pvNoise(vec2(u / (uRut2.x * 0.23) + fk * 3.0, seed + 1.0)) - 0.5);
        float off = mean + wander;
        float on = room * smoothstep(0.42, 0.58, pvNoise(vec2(u / 140.0 + fk * 5.0, seed + fk))) * smoothstep(1.0, 2.5, off) * (1.0 - smoothstep(uEdge.y - 2.5, uEdge.y - 1.0, off));
        vec2 r2 = pvRuts(-dE, off, uRut.x, uRut.y, uRut.z);
        rr += r2 * on; rut = max(rut, r2.x * on);
      }
    }
    // ---- 10 the edge zone: the chipped edge, the gravel band, the grass creeping in, the fade.
    // A paved edge is a line chipped by a small noise; a SOFT edge is not a line at all - the
    // loose stuff spreads out over a couple of metres and the grass comes in through it
    float eEdge = dE + uEdge.x * (pvNoise(vec2(u / 1.5, seed + 9.0)) - 0.5) * 2.0;
    float wPav;
    if (paved) wPav = smoothstep(-fwm - 0.05, fwm + 0.05, eEdge);
    else {
      // a soft road has no edge: the loose stuff thins out through three octaves of noise (15 m, 4 m, 1 m) - islands of
      // dirt in the grass, tongues of grass in the dirt. G1391 (RUNWAY-LOOK, the user: "the grass runway is very thin at
      // the same dimensions as the dirt runway / path, which is very large"): the declared width is all surface (never
      // eaten deeper than edgeChip, a paved edge's chipping) and the blend is OUTSIDE it, over the side's reach tw. It
      // was centred 0.3 x edgeSoft outside the edge with +-2 x edgeSoft of noise either way: a dirt strip drew islands
      // ~8 m past its edge and was opaque only ~6 m inside it. G1395 (the user on the evidence: "the new side patch blend
      // a lot worse with the environment than before"): the first cut tore over 1.8 m with a hard 0.42-0.58 threshold -
      // a ruled line, and a second cut whose reach wandered too little read the same from the air. So the side IS the
      // old edge again, line for line - the loose stuff thinning out through three octaves (15 m bays, 4 m tongues, 1 m
      // crumbs) over the side's spread s (sfSideW / grSideW; -1 = edgeSoft, 2.6 m, at most 0.6 x halfW as before) - and
      // the declared width is FILLED under it: opaque from edgeChip in (a paved edge's chipping), never eaten deeper.
      float tc = max(uEdge.x, 0.1), soft = clamp(min(uSide.y, halfW * 0.6), 0.3, 6.0);
      float e2 = dE + soft * (0.9 * (pvNoise(vec2(u / 15.0, seed + 19.0)) - 0.5) * 2.0 + 0.7 * (pvFbm(uvS / 4.0 + 23.0) - 0.5) * 2.0 + 0.35 * (pvNoise(uvS / 1.0) - 0.5) * 2.0);
      wPav = max(smoothstep(-soft * 1.1, soft * 0.5, e2), smoothstep(-tc, tc, dE));
    }
    float bandW = uEdge.y;
    float bn = pvFbm(uvS / 2.5 + 31.0);
    float wBand = bandW > 0.01 ? (1.0 - smoothstep(bandW * (0.6 + uEdge2.x * bn), bandW * (1.4 + uEdge2.x * bn), -eEdge)) : 0.0;
    float gr = smoothstep(0.0, max(min(uEdge.z, shW), 0.5), -eEdge - bandW * 0.5);
    float wGrass = (1.0 - wPav) * smoothstep(0.35, 0.65, gr * 0.7 + pvFbm(uvS / 1.7 + 77.0) * 0.6 - 0.15);
    // a soft strip's border: the loose stuff and the grass mingle over the band, the coarse set among them
    if (!paved) { wBand *= 0.6; coarse = max(coarse, (1.0 - wPav) * wBand * 0.5); }
    wGrass = max(wGrass, grassStripe);
    if (sideFade) { wBand = 0.0; wGrass = 0.0; coarse = 0.0; }        // no band sets: the side is the surface fading out
    vec3 nS = nT; float rS = rough; vec3 cS = col; float hS = hgt;
    float outside = 1.0 - wPav;
    float wb = outside * wBand * (1.0 - wGrass), wg = wGrass, wp = 1.0 - wb - wg;
    if (wb > 0.004) { Smp s = pvSet(2, uvS); cS = s.c.rgb; nS = s.n.xyz; rS = s.n.a; hS = s.c.a; }
    Smp g; g.c = vec4(0.0); g.n = vec4(0.0, 0.0, 1.0, 0.9);
    if (wg > 0.004) g = pvSet(3, uvS);
    if (wb > 0.004 || wg > 0.004) {
      vec3 w3 = pvHw3(hgt, wp, hS, wb, g.c.a, wg, uHex.x * 2.0);
      col = col * w3.x + cS * w3.y + g.c.rgb * w3.z; nT = nT * w3.x + nS * w3.y + g.n.xyz * w3.z; rough = rough * w3.x + rS * w3.y + g.n.a * w3.z;
    }
    // the shoulder's paths press the ground: the tracks set, a shade darker, the trough's slope
    if (dE < -0.5 && rut > 0.004) { Smp t = pvSet(4, uvS); float rw = rut * 0.4; col = mix(col, t.c.rgb, rw); rough = mix(rough, t.n.a - 0.1, rw); nT = mix(nT, t.n.xyz, rw * 0.5); col *= 1.0 - rut * 0.14; nT.y += -rr.y * uRut.y * 0.9 * nrmK; }
    // ---- 10b THE RUNWAY LOOK (G1392): the surface's and the side's own colour multipliers (brightness x a tint whose
    // mean is 1; applyOne computes them per surface type), the side's where the surface has gone; the paint keeps its own
    col *= mix(mix(vec3(uEdge2.z, uEdge2.w, uSpec.w), uWet.yzw, wPav), vec3(1.0), paint);
    // ---- 11 the wet: a FILM, and nothing else. Grass does not shine; loose ground shines little
    float wetC = paved ? 1.0 : (grassy ? 0.12 : 0.25);
    float wet = uWet.x * mix(0.3, 1.0, wPav) * wetC;
    if (uLane.x > 0.5 && concrete && !road && wPav > 0.5) { float lvv2 = v + halfW + uLane.y * 0.5; float ln2 = floor(lvv2 / max(uLane.y, 0.5)); wet *= 0.55 + 0.9 * pvHash(vec2(ln2 * 2.0, seed + 11.0)) * smoothstep(0.3, 0.7, pvNoise(vec2(u / 60.0, ln2 + seed))); }
    float wetK = wet;
    col *= 1.0 - 0.38 * wetK; rough = mix(rough, 0.12, wet);
    if (!paved) rough = max(rough, uSoft2.w);                          // loose ground does not shine
    // ---- 11b THE PUDDLES (DIRT-STRIP, 2026-11-09; the user: "puddles, yes, if they look good. Ensure you use robust and
    // great looking techniques"). The puddles of 23 Sep were a shape painted on a slope ("they just look bad") - there was
    // no low spot for water to lie in. Now there is: a bumpy strip's potholes are real bowls in the ground the wheels and
    // this mesh stand on (26b_strip_micro.js), and the water in them is THAT field's water (pvPuddle = puddleAt, line for
    // line), filled by the soil's wetness (uPavWet: DIRT-DUST's SOIL_WET, shared by every pavement). What makes it read:
    // a LEVEL surface (the normal is the world's up, not the bowl's - the sky reflects flat, below), the bed darkened under
    // silty water and darker with depth, near-mirror roughness (the env map's sky and the sun's glint), a shoreline
    // anti-aliased by the depth's own footprint (no stair-step at any distance), and a damp ring of dark, smoother soil
    // round it. Soft strips only (gravel, dirt, sand); grass with the grass step.
    float pudA = 0.0;
    if (!road && !paved && !grassy && uMicro2.w > 0.5 && uMicro.w > 0.0 && uPavWet > 0.25) {
      float fill = clamp((uPavWet - 0.25) / 0.6, 0.0, 1.0) * uMicro.w;
      vec2 pw = gMicH.yz;                                                 // (the relief's pvHoles: the same water, the same ring)
      float ringK = pw.y * wPav * fill;
      col *= 1.0 - 0.3 * ringK; rough = mix(rough, 0.6, ringK);   // (the user 10 Nov: damp earth darkens, it does not shine - 0.4 mirrored the low sun)
      // THE SHORE, SOFT (the user, 9 Nov 17:20: "make sure the border is not too harsh. That should be muddy water"): the
      // water comes in over its first 8 mm of depth, the line broken by a 6 cm noise, after a band of wet, glossy mud
      float shore = pw.x + 0.003 * (pvNoise(P / 0.06 + seed * 5.0) - 0.5);
      float mudK = smoothstep(-0.004, 0.004, shore) * (1.0 - smoothstep(0.004, 0.012, shore)) * wPav;
      col *= 1.0 - 0.32 * mudK; rough = mix(rough, 0.5, mudK);    // (10 Nov: 0.18 made the wall above the water a bright wavy band - "water with bumps")
      // THE WATERLINE (10 Nov): a thin dark wet line on the earth side of the shore, 2 mm of depth wide - the edge reads as water meeting earth
      float wl = (1.0 - smoothstep(0.0, 0.002 + fwidth(shore), -shore)) * step(shore, 0.0) * wPav;
      col *= 1.0 - 0.35 * wl;
      pudA = smoothstep(0.0, max(fwidth(pw.x) * 1.5, 0.003), shore) * wPav;   // (10 Nov: a crisper edge, 8 -> 3 mm of depth)
      if (pudA > 0.0) {
        float dz = clamp(pw.x / 0.05, 0.0, 1.0);
        // WATER, NOT MUD (the user, 9 Nov 21:40: the puddles "do not look wet ... make them a little bit more reflective"): the
        // wet strip around already shines, so a puddle reads only by being what water is - dark under (the light goes in, the
        // silt swallows it: 0.16 read as wet earth) and a near-mirror, the sky's reflection its whole look
        vec3 murk = vec3(0.065, 0.05, 0.035);                                 // muddy water, deep: brown-black, the bed gone within 5 cm
        col = mix(col, mix(col * 0.35, murk, 0.55 + 0.45 * dz), pudA);
        // (11 Nov stills: a film under ~3 mm took the mirror with the ground's grain still in its normal - a glitter, neither wet earth
        //  nor flat water) the mirror and the level normal come in only as the water deepens: pudA cubed
        // (13 Nov stills: pale, hard-edged ribbons - the mirror began at 3 mm, a bright sky line at every film's edge) the mirror
        // comes in over 2-20 mm of depth, the shallow edge dark muddy water, and it is murky water's 0.05, not glass
        float pdk = pudA * pudA * pudA * smoothstep(0.1 * uLookS.w, uLookS.w, pw.x);   // (sfPudMirror)
        rough = mix(rough, 0.05, pdk);
      }
    }
    // ---- the normal into the world, the roughness, the alpha
    vec3 T = normalize(vPavT), Ng = normalize(vPavNg), Bv = normalize(cross(Ng, T));
    vec3 nTn = normalize(vec3(nT.xy * nrmK, max(nT.z, 0.2)));
    gPavN = normalize(T * nTn.x + Bv * nTn.y + Ng * nTn.z);
    // (11b) the water is LEVEL: its normal the world's up, a breath of ripple (a 25 cm and an 8 cm noise, 1-2 %) so the sky
    // it mirrors is not glass
    if (pudA > 0.0) {
      // (10 Nov, the user: "water is flat by definition, and yours is wavy": 3 % from a 25 and an 8 cm noise broke a low sun's
      //  mirror into streaks - now 0.4 % over 40 cm: still water, a breath of air)
      vec2 rp = vec2(pvNoise(P / 0.4 + seed * 13.0), pvNoise(P / 0.4 + seed * 13.0 + 7.3)) - 0.5;
      gPavN = normalize(mix(gPavN, normalize(vec3(rp.x * 0.004, 1.0, rp.y * 0.004)), pudA * pudA * pudA));
    }
    gPavR = clamp(rough, mix(0.03, 0.015, pudA * pudA * pudA), 1.0);   // (11b: the water smoother than any ground)
    // THE SPECULAR ANTI-ALIAS (G1047, the ground's: splat_ground uSFilt.y): the roughness floor grows with the
    // pixel's footprint (sqrt of metres a pixel), so a relief finer than the pixel cannot throw the sun's lobe about
    if (uSpec.z > 0.0) gPavR = max(gPavR, min(1.0, uSpec.z * sqrt(length(fw))));
    // THE FADE TO ALPHA (the user, three times): the mesh is the pavement and its band; past the band
    // it goes to nothing over fadeW metres - the ground under it is the world's, never this mesh's
    // grass - and the fade always fits inside the shoulder (a 3 m road shoulder fades over 2 m)
    float fade1 = shW, fade0 = clamp(min(bandW + 0.3, shW - max(uEdge.w, 0.6)), 0.0, shW - 0.3);
    gPavA = 1.0 - smoothstep(fade0, fade1, -dE);
    gPavA = mix(wPav, gPavA, clamp(vPavSh, 0.0, 1.0));
    if (sideFade) {
      // THE SIDE (G660): the surface's own colour going to alpha past the (chipped) edge; a soft edge is
      // already a torn fade and keeps it
      // G1392: every class's side starts at its surface type's alpha (the soft and grass default 0: the torn edge alone)
      float sideA = uSide.z * (1.0 - smoothstep(0.0, uSide.y, -eEdge));
      gPavA = max(wPav, sideA * clamp(vPavSh, 0.0, 1.0));
    }
    if (dE < 0.0 && uKeepN > 0) gPavA *= pvKeep(vPavW.xz);
    // THE JUNCTIONS (G981): a road or an apron over a strip hands over to it 0.8-2.5 m inside the strip's box (the
    // strip's chipped edge stays covered); a road END carried onto an apron fades over its last metres
    if (uSide.w > 0.5 && uKeepN > 0) gPavA *= 1.0 - smoothstep(0.8, 2.5, pvInside(vPavW.xz));
    if (road && !isPoly) {
      if (uRoadEnd.x > 0.0) gPavA *= smoothstep(0.0, uRoadEnd.x, u);
      if (uRoadEnd.y > 0.0) gPavA *= smoothstep(0.0, uRoadEnd.y, 2.0 * halfL - u);
    }
    // A GRASS ROAD IS THE WORLD'S GRASS WITH TRACKS IN IT: the mesh shows only where the wheels wore
    // it (the ruts, the compacted band, the tread). A grass STRIP is its own mown lawn over its whole declared width
    // (G1391: it kept 45 % of its lawn, over a ground of grass, so only the worn band a third of its width read - the
    // "very thin" grass runway); its colour against the island's grass is the runway look's (grBright / grTint)
    if (grassy && road) { float worn = clamp(rut * 1.3 + wheel + tread * 0.6, 0.0, 1.0); gPavA *= worn; }
    // G2570: A GRASS STRIP WEARS THE GROUND (pavement.js grMatch): its lawn gives way to the island's ground under it, the mesh keeping
    // its worn tracks (their own grass-with-soil colour) and a faint mown wash over its width - the strip's luminance, warmed
    // (lighter, yellower, less saturated) at uStain.w alpha. uMacro.w 0: the strip's own lawn, as before
    // A GRASS STRIP IS A TRAIL THROUGH THE TUNDRA (DIRT-STRIP; the user 10 Nov on Skyline Altiport: "green in the ruts, it makes no
    // sense ... wouldn't be plowed fully with tyre marks ... more like bare, with some rocks, and a little greenery", then with two
    // tundra photos: "a lot of little grassy plants ... the bicycle image is interesting because you see a dirt trail"): where the
    // wheels go the plants are worn away to the gravel - two bare tracks at the fleet's wheels (the compacted lanes), their edges
    // ragged where the plants creep back (a 35 cm and a 2.2 m noise); between and beside them the island's own ground. No lawn,
    // no mown wash; the coarse slot (gravelF) is the trail's grit
    if (grassy && !road && uMacro.w > 0.0) {
      float edgeN = pvNoise(uvS / 0.35 + 31.0) * 0.6 + pvNoise(uvS / 2.2 + 17.0) * 0.4;
      // (10 Nov 03:50 stills: the first trail read as a white road of many streaks with a dashed tail-wheel line) - only the
      // MAIN lanes (the fainter passes and the tail wheel stay under the threshold), and the gravel at the ground's own
      // brightness, grey-brown: the set's detail scaled to the luminance under it
      // (10 Nov, the user: "the ruts don't blend in nicely and they lack detail, readability and individuality") ALONG the strip the
      // worn lanes widen and narrow (a 45 m and a 140 m noise), run together into one bare patch where both are high (a turning
      // spot), go grassed-over for short stretches (a 9 m noise); ACROSS, a band of dark bare soil (the plants worn off) round the
      // packed gravel, so a track fades into the tundra instead of ending on a cut line; IN it small stones (2-5 cm, 0.22 m cells)
      float wv = pvNoise(vec2(u / 45.0, seed + 21.0)) * 0.65 + pvNoise(vec2(u / 140.0, seed + 23.0)) * 0.35;
      float gap = smoothstep(0.62, 0.8, pvNoise(vec2(u / 9.0, seed + 29.0)));
      float merge = smoothstep(0.62, 0.82, wv) * exp(-v * v / 3.2);
      // (13 Nov, Skyline up close: "too many even stripes" - each single pass's line crossed the thresholds) the trail is the worn
      // LANES (wheel: the passes' density across), the single passes a faint share
      float trS = clamp(wheel * 1.2 + rut * 0.3 + tread * 0.15, 0.0, 1.0) + 0.45 * (wv - 0.5) + 0.6 * merge - 0.35 * gap + 0.35 * (edgeN - 0.5);
      float soil = smoothstep(0.3, 0.58, trS), trail = smoothstep(0.55, 0.85, trS);
      // THE TUNDRA ROUND IT (the user 12 Nov, Skyline: "the transparent surrounding don't work. Nothing blends, it's really just
      // slapped there ... convincing surrounding in the greenery setting, but well done, not lawn grass, then integrate with the
      // ruts ... less bright, more earth color"): the strip no longer shows the island's lawn through a hole round a pale band -
      // it DRAWS its tundra over its whole width and fades it out over the torn side (a ragged, wide margin): a mosaic of the
      // ground's own green split into dark moss / crowberry, dry ochre sedge, rust bearberry, pale lichen specks and bare earth
      // scuffs (3-8 m patches, 0.4-1.2 m breakup), stronger toward the trail, so the tracks sit IN the tundra
      const vec3 LW = vec3(0.2126, 0.7152, 0.0722); float lum = dot(col, LW);
      // (06:10 stills: multiples of the lawn stayed lawn, and one octave through sharp steps drew squares) - an ABSOLUTE tundra
      // palette near the island's own grey-green, rotated fbm, soft steps
      const mat2 RT = mat2(0.8, -0.6, 0.6, 0.8); vec2 q = RT * uvS, q2 = RT * q;
      float m1 = pvFbm(q / 3.1 + seed * 1.7 + 41.0), m2 = pvFbm(q2 / 1.2 + 43.0), m3 = pvFbm(q / 0.45 + 47.0), m4 = pvFbm(q2 / 7.5 + seed + 53.0);
      float near = 1.0 - smoothstep(0.0, max(halfW, 4.0) + 0.6 * shW, abs(v) + 2.5 * (m4 - 0.5));   // the mosaic strongest at the trail
      vec3 tun = mix(vec3(0.072, 0.086, 0.046), vec3(0.165, 0.15, 0.085), smoothstep(0.4, 0.62, m1));   // moss / crowberry -> dry sedge
      tun = mix(tun, vec3(0.13, 0.075, 0.048), smoothstep(0.52, 0.66, m4) * 0.7);                         // rust bearberry
      tun = mix(tun, vec3(0.24, 0.245, 0.2), smoothstep(0.62, 0.74, m3) * 0.2);                           // lichen
      vec3 earthT = vec3(0.115, 0.09, 0.064) * (0.8 + 0.4 * m3);
      tun = mix(tun, earthT, smoothstep(0.56, 0.7, m2 * 0.6 + m3 * 0.4) * (0.2 + 0.5 * near));
      tun = mix(tun, col * 0.55, 0.12) * (0.8 + 0.4 * m3);
      float tunK = 0.85 + 0.15 * near;
      col = mix(col, tun, tunK); rough = max(rough, 0.85);
      if (soil > 0.004) {
        // the ruts IN EARTH, not paint: an absolute dark earth albedo, half the set's own contrast kept (the old per-pixel match to
        // the lawn's brightness made them pale and flat), the bare soil feathering into the plants through the 0.45 m breakup
        Smp f = pvSet(4, uvS); float sk = soil * (1.0 - trail) * smoothstep(0.15, 0.55, soil + 0.5 * (m3 - 0.5));
        vec3 dirt = f.c.rgb * sqrt(0.06 / max(dot(f.c.rgb, LW), 0.02)) * vec3(1.1, 0.93, 0.7);   // its lum = sqrt(0.105 x its own)
        col = mix(col, dirt, sk); nT = mix(nT, f.n.xyz, sk * 0.7); rough = mix(rough, f.n.a, sk);
        Smp g = pvSet(1, uvS);
        vec3 grit = g.c.rgb * sqrt(0.07 / max(dot(g.c.rgb, LW), 0.02)) * vec3(1.08, 0.94, 0.74) * (0.88 + 0.24 * edgeN);
        grit = mix(grit, dirt, 0.5);   // packed earth with grit in it, not a gravel road
        col = mix(col, grit, trail); nT = mix(nT, g.n.xyz, trail); rough = mix(rough, g.n.a, trail);
        vec2 pc = floor(uvS / 0.22), ph = pvHash2(pc + seed * 3.1);
        if (ph.x < 0.4 * trail) { vec2 pq = (pc + 0.25 + 0.5 * pvHash2(pc + seed * 5.7 + 11.0)) * 0.22 - uvS; float pr = 0.01 + 0.015 * ph.y;
          float pbV = (1.0 - smoothstep(0.7 * pr, pr, length(pq * vec2(1.0, 1.0 + 0.6 * ph.y)))) * smoothstep(0.5, 1.5, pr / max(fwidth(uvS.x), 1e-4));
          col = mix(col, vec3(0.3, 0.285, 0.26) * (0.7 + 0.6 * ph.x / 0.4) * min(lum / 0.18, 1.6), pbV * 0.9); }
      }
      // THE TRACK, NOT THE STRIP (the user 15 Nov, Skyline: "the track is too wide, and the sides have to do too heavy lifting ...
      // some blending of the sides with the texture around (and below), so the surrounding texture keep penetrating the sides until
      // the ruts? Or simply reducing the width of the track to only include a couple of meters of side track"): the drawn tundra
      // stands opaque only round the worn lanes (their half-track + 0.7 m) and fades over ~2 m into the island's ground under it,
      // its edge ragged (a 7.5 m and a 1.2 m noise) and wider where the lanes run together; past that the island's own ground (its
      // grass field) up to the trail. The strip's torn side still caps it (a short strip's ends). Was: opaque over the whole width
      float tReach = abs(v) - (PV_FLEET_MEAN + uLookG.x) + 1.6 * (m4 - 0.5) + 0.7 * (m2 - 0.5) - 0.8 * merge;   // (grTrackW)
      float trackA = 1.0 - smoothstep(0.0, uLookG.y, tReach);   // (grTrackFade)
      float sideA = smoothstep(-0.9 * shW, 0.2 * shW, dE + 1.6 * shW * (m4 - 0.5) + 0.8 * (m2 - 0.5));
      gPavA = mix(gPavA, max(soil, min(trackA, sideA)) * gPavA, uMacro.w);
    }
    diffuseColor.rgb = col; diffuseColor.a = gPavA;
    gPavDbg = uPavDbg < 1.5 ? gPavN * 0.5 + 0.5 : uPavDbg < 2.5 ? vec3(gPavR) : uPavDbg < 3.5 ? vec3(wetK, 0.0, 0.0) : uPavDbg < 4.5 ? mk
      : uPavDbg < 5.5 ? vec3(wp, wb, wg) : uPavDbg < 6.5 ? vec3(clamp(dE / 10.0, 0.0, 1.0), clamp(-dE / shW, 0.0, 1.0), gPavA) : uPavDbg < 7.5 ? vec3(fract(laneTone * 4.0), joint, spall)
      : uPavDbg < 8.5 ? vec3(crack, dmg, pch) : uPavDbg < 9.5 ? vec3(rut, grassStripe, moss) : uPavDbg < 10.5 ? vec3(rubber, paint, damp) : uPavDbg < 11.5 ? vec3(wheel, tread, coarse + mixW * 0.5)
      : uPavDbg < 12.5 ? (dot(gMicDbg, vec3(1.0)) > 0.0 ? gMicDbg : col * 0.35) : col;   // (12: DIRT-STRIP's false colour - crowns orange, hollows blue, the ways' troughs red / magenta / brown / green, the stones white)
  }
#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif
#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif
#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif
	  float roughnessFactor = gPavR;
float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif
float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#ifdef DOUBLE_SIDED
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#ifdef DOUBLE_SIDED
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;
#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#if defined( USE_PACKED_NORMALMAP )
		mapN = vec3( mapN.xy, sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) ) );
	#endif
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif
  normal = normalize((viewMatrix * vec4(gPavN, 0.0)).xyz);
#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif
#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif
PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.diffuseContribution = diffuseColor.rgb * ( 1.0 - metalnessFactor );
material.metalness = metalnessFactor;
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.0525 );material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor;
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = vec3( 0.04 );
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.0525 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_RETROREFLECTION
	material.retroreflectivity = retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.0001, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif

vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		vec3 iridescenceFresnelDielectric = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		vec3 iridescenceFresnelMetallic = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.diffuseColor );
		material.iridescenceFresnel = mix( iridescenceFresnelDielectric, iridescenceFresnelMetallic, material.metalness );
		material.iridescenceF0Dielectric = Schlick_to_F0( iridescenceFresnelDielectric, 1.0, dotNVi );
		material.iridescenceF0Metallic = Schlick_to_F0( iridescenceFresnelMetallic, 1.0, dotNVi );
	}
#endif
#ifdef STANDARD
	float dotNVms = saturate( dot( geometryNormal, geometryViewDir ) );
	material.dfg = texture2D( dfgLUT, vec2( material.roughness, dotNVms ) ).rg;
	#if ( 0 > 0 || 2 > 0 || 10 > 0 || 1 > 0 )
		float EssMs = material.dfg.x + material.dfg.y;
		material.multiScatteringCompensation = 1.0 + material.specularColorBlended * ( 1.0 / EssMs - 1.0 );
	#endif
#endif
IncidentLight directLight;
#if ( 10 > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && 0 > 0
	PointLightShadow pointLightShadow;
	#endif
	
		pointLight = pointLights[ 0 ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( 0 < 0 ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
		pointLightShadow = pointLightShadows[ 0 ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ 0 ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ 0 ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	
		pointLight = pointLights[ 1 ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( 1 < 0 ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
		pointLightShadow = pointLightShadows[ 1 ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ 1 ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ 1 ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	
		pointLight = pointLights[ 2 ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( 2 < 0 ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
		pointLightShadow = pointLightShadows[ 2 ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ 2 ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ 2 ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	
		pointLight = pointLights[ 3 ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( 3 < 0 ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
		pointLightShadow = pointLightShadows[ 3 ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ 3 ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ 3 ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	
		pointLight = pointLights[ 4 ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( 4 < 0 ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
		pointLightShadow = pointLightShadows[ 4 ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ 4 ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ 4 ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	
		pointLight = pointLights[ 5 ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( 5 < 0 ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
		pointLightShadow = pointLightShadows[ 5 ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ 5 ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ 5 ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	
		pointLight = pointLights[ 6 ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( 6 < 0 ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
		pointLightShadow = pointLightShadows[ 6 ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ 6 ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ 6 ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	
		pointLight = pointLights[ 7 ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( 7 < 0 ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
		pointLightShadow = pointLightShadows[ 7 ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ 7 ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ 7 ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	
		pointLight = pointLights[ 8 ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( 8 < 0 ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
		pointLightShadow = pointLightShadows[ 8 ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ 8 ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ 8 ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	
		pointLight = pointLights[ 9 ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( 9 < 0 ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
		pointLightShadow = pointLightShadows[ 9 ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ 9 ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ 9 ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	
#endif
#if ( 1 > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && 0 > 0
	SpotLightShadow spotLightShadow;
	#endif
	
		spotLight = spotLights[ 0 ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( 0 < 0 )
		#define SPOT_LIGHT_MAP_INDEX 0
		#elif ( 0 < 0 )
		#define SPOT_LIGHT_MAP_INDEX 0
		#else
		#define SPOT_LIGHT_MAP_INDEX ( 0 - 0 + 0 )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < 0 )
			spotLightCoord = vSpotLightCoord[ 0 ].xyz / vSpotLightCoord[ 0 ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( 0 < 0 )
		spotLightShadow = spotLightShadows[ 0 ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ 0 ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ 0 ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	
#endif
#if ( 0 > 0 ) && defined( RE_Direct )
	SunLight sunLight;
	#if defined( USE_SHADOWMAP ) && 0 > 0
	SunLightShadow sunLightShadow;
	#endif
	
#endif
#if ( 2 > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && 2 > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	
		directionalLight = directionalLights[ 0 ];
		getDirectionalLightInfo( directionalLight, directLight );
    #ifdef CLOUD_SHADOW
    directLight.color *= cloudShadow();
    #endif
		#if defined( USE_SHADOWMAP ) && ( 0 < 2 )
		directionalLightShadow = directionalLightShadows[ 0 ];
		
		#if ( 0 == 0 ) && ( 2 > 1 )
		if ( uNearP.x > 0.5 ) {
			float sFar = ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ 0 ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ 0 ] ) : 1.0;
			vec3 nc = vDirectionalShadowCoord[ 1 ].xyz / vDirectionalShadowCoord[ 1 ].w;
			bool in0 = nc.x > 0.505 && nc.x < 0.995 && nc.y > 0.01 && nc.y < 0.99 && nc.z > 0.0 && nc.z < 1.0;
			#ifdef CRAFT_NEAR_ONLY
			float nlS = clamp( dot( geometryNormal, directLight.direction ), 0.02, 1.0 );
			float gB = 1.0 + uNearQ.z * min( sqrt( 1.0 - nlS * nlS ) / nlS, 8.0 ), gN = 1.0 + uNearQ.w * ( 1.0 - nlS );
			#else
			float gB = 1.0, gN = 1.0;
			#endif
			vec4 nc1 = uNearM1 * vec4( cameraPosition + ( vec4( geometryPosition + geometryNormal * ( uNearP.w * gN ), 0.0 ) * viewMatrix ).xyz, 1.0 );
			bool in1 = nc1.x > 0.005 && nc1.x < 0.495 && nc1.y > 0.01 && nc1.y < 0.99 && nc1.z > uNearQ.x && nc1.z < uNearQ.y;
			bool inNear = in0 || in1;
			float sNear = ( inNear && receiveShadow ) ? getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize * vec2( 2.0, 1.0 ), directionalLightShadows[ 1 ].shadowIntensity, in1 ? uNearP.y * gB : directionalLightShadows[ 1 ].shadowBias, in1 ? uNearP.z : directionalLightShadows[ 1 ].shadowRadius, in1 ? nc1 : vDirectionalShadowCoord[ 1 ] ) : 1.0;
			#ifdef CRAFT_NEAR_ONLY
			directLight.color *= sNear;
			#else
			directLight.color *= inNear ? min( sNear, sFar ) : sFar;
			#endif
		} else {
			directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ 0 ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ 0 ] ) : 1.0;
		}
		#elif ( 0 == 1 ) && ( 2 > 1 )
		if ( uNearP.x < 0.5 ) {
			directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ 0 ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ 0 ] ) : 1.0;
		}
		#else
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ 0 ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ 0 ] ) : 1.0;
		#endif
		#endif
		#if !( ( 0 == 1 ) && ( 2 > 1 ) )
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
		#else
		if ( uNearP.x < 0.5 ) RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
		#endif
	
		directionalLight = directionalLights[ 1 ];
		getDirectionalLightInfo( directionalLight, directLight );
    #ifdef CLOUD_SHADOW
    directLight.color *= cloudShadow();
    #endif
		#if defined( USE_SHADOWMAP ) && ( 1 < 2 )
		directionalLightShadow = directionalLightShadows[ 1 ];
		
		#if ( 1 == 0 ) && ( 2 > 1 )
		if ( uNearP.x > 0.5 ) {
			float sFar = ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ 0 ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ 0 ] ) : 1.0;
			vec3 nc = vDirectionalShadowCoord[ 1 ].xyz / vDirectionalShadowCoord[ 1 ].w;
			bool in0 = nc.x > 0.505 && nc.x < 0.995 && nc.y > 0.01 && nc.y < 0.99 && nc.z > 0.0 && nc.z < 1.0;
			#ifdef CRAFT_NEAR_ONLY
			float nlS = clamp( dot( geometryNormal, directLight.direction ), 0.02, 1.0 );
			float gB = 1.0 + uNearQ.z * min( sqrt( 1.0 - nlS * nlS ) / nlS, 8.0 ), gN = 1.0 + uNearQ.w * ( 1.0 - nlS );
			#else
			float gB = 1.0, gN = 1.0;
			#endif
			vec4 nc1 = uNearM1 * vec4( cameraPosition + ( vec4( geometryPosition + geometryNormal * ( uNearP.w * gN ), 0.0 ) * viewMatrix ).xyz, 1.0 );
			bool in1 = nc1.x > 0.005 && nc1.x < 0.495 && nc1.y > 0.01 && nc1.y < 0.99 && nc1.z > uNearQ.x && nc1.z < uNearQ.y;
			bool inNear = in0 || in1;
			float sNear = ( inNear && receiveShadow ) ? getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize * vec2( 2.0, 1.0 ), directionalLightShadows[ 1 ].shadowIntensity, in1 ? uNearP.y * gB : directionalLightShadows[ 1 ].shadowBias, in1 ? uNearP.z : directionalLightShadows[ 1 ].shadowRadius, in1 ? nc1 : vDirectionalShadowCoord[ 1 ] ) : 1.0;
			#ifdef CRAFT_NEAR_ONLY
			directLight.color *= sNear;
			#else
			directLight.color *= inNear ? min( sNear, sFar ) : sFar;
			#endif
		} else {
			directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ 1 ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ 1 ] ) : 1.0;
		}
		#elif ( 1 == 1 ) && ( 2 > 1 )
		if ( uNearP.x < 0.5 ) {
			directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ 1 ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ 1 ] ) : 1.0;
		}
		#else
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ 1 ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ 1 ] ) : 1.0;
		#endif
		#endif
		#if !( ( 1 == 1 ) && ( 2 > 1 ) )
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
		#else
		if ( uNearP.x < 0.5 ) RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
		#endif
	
#endif
#if ( 0 > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	
#endif
#if defined( RE_IndirectDiffuse )
	vec3 iblIrradiance = vec3( 0.0 );
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if defined( USE_LIGHT_PROBES )
		irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );
	#endif
	#if ( 1 > 0 )
		
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ 0 ], geometryNormal );
		
	#endif
	#ifdef USE_LIGHT_PROBES_GRID
		vec3 probeWorldPos = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
		vec3 probeWorldNormal = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
		irradiance += getLightProbeGridIrradiance( probeWorldPos, probeWorldNormal );
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif
#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_CUBE_UV )
		#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )
			iblIrradiance += getIBLIrradiance( geometryNormal );
		#endif
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 iblRadiance = getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_RETROREFLECTION
		#ifdef USE_ANISOTROPY
			vec3 retroIBLRadiance = getIBLAnisotropyRetroRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
		#else
			vec3 retroIBLRadiance = getIBLRetroRadiance( geometryViewDir, geometryNormal, material.roughness );
		#endif
		iblRadiance = mix( iblRadiance, retroIBLRadiance, saturate( material.retroreflectivity ) );
	#endif
	radiance += iblRadiance;
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif
#if defined( RE_IndirectDiffuse )
	#if defined( LAMBERT ) || defined( PHONG )
		irradiance += iblIrradiance;
	#endif
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
  { float pvS = uSpec.x * smoothstep(0.85, 0.45, roughnessFactor); reflectedLight.directSpecular *= pvS; reflectedLight.indirectSpecular *= pvS; }
#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseContribution, material.specularColorBlended, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
 
		outgoingLight = outgoingLight + sheenSpecularDirect + sheenSpecularIndirect;
 
 	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );

    #ifdef USE_FOG
    if (uAtmoAP.z > 0.5) {
      vec4 ap = apScaled(atmoAP());
      // LOOK-HALO (the user 13 Nov on the golden lake: "the halo ... still feels like it's going through [the mountain]"): the atlas's
      // in-scatter knows the Earth's shadow, not the terrain's - so the Mie forward lobe of a sun behind the ridge lit the air in front of it,
      // the air that ridge shades. On the land, the sunward lobe (cos^8 round the sun) goes with the sun hidden from the eye (uApK.y, app.js);
      // the haze away from the sun, and the sky over the ridge (the dome), stay as they were
      if (uApK.y > 0.0) ap.rgb *= 1.0 - uApK.y * pow(max(0.0, dot(normalize((vec4(vAtmoV, 0.0) * viewMatrix).xyz), uMist[2].xyz)), 8.0);
      gl_FragColor.rgb = gl_FragColor.rgb * ap.a + ap.rgb * uAtmoAP.x * gl_FragColor.a;
    }
    atmoFwdK = 1.0 - uApK.y;
    gl_FragColor.rgb = mistApply(gl_FragColor.rgb, normalize((vec4(vAtmoV, 0.0) * viewMatrix).xyz), length(vAtmoV), cameraPosition.y);
    #endif
  
#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif
gl_FragColor = linearToOutputTexel( gl_FragColor );

#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif
#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif
  if (uPavDbg > 0.5) gl_FragColor = vec4(gPavDbg, 1.0);
}