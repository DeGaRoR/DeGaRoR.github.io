#!/usr/bin/env node
// ============================================================================
// GATE BLDLIGHT - the buildings take the light (WS-140, the user 30 Nov: "the meteo station is too dark, especially
// compared with the snowy terrain, and we may need to put some snow on top of this too").
// ============================================================================
// Pure node, the REAL three (vendor/three.min.js: linear colours, as the page multiplies them) and the house texture
// library's own table (src/viewer/house_tex.js: which sets ship a paint map, a diff map, a flat colour).
//
//   1  THE ALBEDO FLOOR. Every premises generator's every preset (HOUSE, BIG, SHED, SPORT, MARINE, HANGAR, TOWER, NAVAID,
//      METEO), its finish made and applied as the page does (makeFinish, applyFinish): no opaque bag's estimated albedo
//      under FLOOR. The estimate is the colour the page multiplies the map by (material.color, linear, its luminance)
//      times the map's own mean - THE PAGE'S TABLE (src/viewer/tex_means.js, TEX_MEANS: every shipped albedo map's sRGB
//      mean, what render_premises' far town reads), decoded to linear; a flat map is its [r, g, b]; no map, the colour.
//      (WS-140b: a paint was estimated at the paint map's 0.78 and a scanned DIFF map skipped - so charcoal on the
//      concrete scan, whose mean is sRGB 79/67/54, ~6 % linear, read as nothing: the meteo station's tower core at 0.2 %
//      on master and 1.1 % with WS-140's tone, black in the game.) --list prints the 40 darkest bags. The houses' and
//      sheds' bags it found dark on 1 Dec are a named WARN ledger (LEDGER below: WS-150, the user to rule); METEO is a
//      hard floor.
//   2  THE SNOW SIGNAL. world.snowAt (20_world.js) on the shipped island: the ground round the meteo station on Mount
//      Ardent's summit is snow (the rings render_premises snowRound reads: > 70 %), the ground round HOME is not (0).
//   3  THE SNOW TERM. The house hook (shadeHouse) declares uSnowK on its own line (house_tarr keeps it a uniform), its
//      block is a uniform branch after the normal map, every finish's uniform set carries it at 0, and the town on
//      texture arrays leaves a snowy building on its own draw (its program fills uSnowK with 0: GATE TARR 1c/1d/1r).
//
//   node tools/_bldlight_check.js            -> "GATE BLDLIGHT: PASS|FAIL (n)"
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const TOOLS = __dirname, ROOT = path.join(TOOLS, '..');
const FLOOR = 0.02;
let fails = [], checks = 0;
const ok = (c, msg) => { checks++; if (!c) fails.push(msg); return !!c; };

// ---- the library's table: per set, which maps it ships (a path or a flat [r, g, b])
function library() {
  const src = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'house_tex.js'), 'utf8');
  const out = {}, re = /^\s{4}(\w+): \{ kind: '(\w+)', name: '([^']*)', tile: ([\d.]+), px: (\d+), metal: ([\d.]+)/gm;
  const starts = []; let m; while ((m = re.exec(src))) starts.push({ i: m.index, k: m[1], metal: +m[6], tile: +m[4], px: +m[5], kind: m[2], name: m[3] });
  starts.forEach((s, j) => {
    const body = src.slice(s.i, j + 1 < starts.length ? starts[j + 1].i : src.length);
    const map = n => { const g = new RegExp('get ' + n + "\\(\\) \\{ return mk\\('([^']+)'").exec(body); if (g) return g[1]; const f = new RegExp('\\b' + n + ': \\[(\\d+), (\\d+), (\\d+)\\]').exec(body); return f ? [+f[1], +f[2], +f[3]] : null; };
    out[s.k] = { kind: s.kind, name: s.name, tile: s.tile, px: s.px, metal: s.metal, ribbed: false, diff: map('diff'), nor: map('nor'), rough: map('rough'), paint: map('paint') };
  });
  return out;
}
const THREE = require(path.join(ROOT, 'vendor', 'three.min.js'));
const win = {}, quiet = { log() {}, warn() {}, info() {}, error() {} };
const ctx = { window: win, THREE, console: quiet, Math, JSON, Float32Array, Uint8Array, Uint16Array, Uint32Array, Object, Array, Set, Map, Number, String, isFinite, parseInt, parseFloat, HOUSE_TEX_SETS: library() };
ctx.TEX_FLAT = (rgb, cs) => { const t = new THREE.Texture(rgb); if (cs) t.colorSpace = cs; return t; };   // (assets.js's shared 1x1: its image is the [r, g, b])
ctx.globalThis = ctx;
vm.createContext(ctx);
const GENS = ['_house_kit.js', '_house_gen.js', '../src/viewer/sign_tex.js', '_big_gen.js', '_sport_gen.js', '_marine_gen.js', '_shed_gen.js', '_hangar_gen.js', '_tower_gen.js', '_navaid_gen.js', '_meteo_gen.js'];
for (const f of GENS) {
  try { vm.runInContext(fs.readFileSync(path.join(TOOLS, f), 'utf8'), ctx, { filename: f }); }
  catch (e) { ok(false, '1 ' + f + ' loads on the real three (' + e.message + ')'); }
}

// ---- 1 the albedo floor
const lum = c => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
const SKIP = /^(glass|pane|h_pane|smoke|aoskirt|lamp|lit|glow|sign)$/;
const imgOf = t => t && t.image;
// the page's own map means (tools/tex_means.py): "media/...": [r, g, b] sRGB bytes -> a linear luminance
const MEANS = {};
{ const t = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'tex_means.js'), 'utf8'), re = /"([^"]+)": \[([\d.]+), ([\d.]+), ([\d.]+)\]/g; let q;
  while ((q = re.exec(t))) MEANS[q[1]] = lum(new THREE.Color().setRGB(+q[2] / 255, +q[3] / 255, +q[4] / 255, THREE.SRGBColorSpace)); }
const meanOf = img => typeof img === 'string' ? (MEANS[img] != null ? MEANS[img] : null)
  : Array.isArray(img) ? lum(new THREE.Color().setRGB(img[0] / 255, img[1] / 255, img[2] / 255, THREE.SRGBColorSpace)) : null;
const LIST = process.argv.includes('--list'), all = [];
// THE WS-150 LEDGER (A0, 1 Dec 2026): the bags the stricter TEX_MEANS reading found under the floor in the houses and sheds
// on the day it came in - never checked before. A paint multiplied onto a dark SCAN (a deck's, a shed's siding, the dark
// metal): the rule that would lift them changes many houses' look, so it waits for the user (WS-150, "stills first, then
// the user chooses"). Each is a WARN, named; a bag NOT on this list still FAILS, METEO_GEN is never on it (a hard floor),
// and an entry that is no longer dark FAILS until it is taken off (the ledger only shrinks). Format: GEN|preset|bag.
const LEDGER = new Set([
  ...['shore cabin', 'bear tours', 'garage', 'woodshed', 'saltbox farmhouse', 'gambrel barn', 'tram top station', 'tram base station', 'log cabin'].map(p => 'HOUSE_GEN|' + p + '|deck'),
  ...['wood shed', 'tool shed', 'trapper cabin', 'lean-to'].map(p => 'SHED_GEN|' + p + '|siding'),
  ...['modern dark', 'lighthouse', 'lighthouse octagon', 'school', 'police', 'control tower', 'flight service', 'vet clinic'].map(p => 'HOUSE_GEN|' + p + '|metal'),
  ...['siding', 'siding2', 'siding3'].map(b => 'HOUSE_GEN|gambrel barn|' + b),
]);
const ledgerSeen = new Set(), warns = [];
let est = 0, darkest = null;
for (const name of ['HOUSE_GEN', 'BIG_GEN', 'SHED_GEN', 'SPORT_GEN', 'MARINE_GEN', 'HANGAR_GEN', 'TOWER_GEN', 'NAVAID_GEN', 'METEO_GEN']) {
  const G = win[name];
  if (!ok(!!G && typeof G.makeFinish === 'function' && typeof G.applyFinish === 'function', '1 ' + name + ' loads with makeFinish / applyFinish')) continue;
  const presets = G.PRESETS && Object.keys(G.PRESETS).length ? Object.keys(G.PRESETS) : [null];
  for (const pre of presets) {
    const P = Object.assign({}, G.DEF || {}, pre ? G.PRESETS[pre] : {});
    let F = null;
    try { F = G.makeFinish(); G.applyFinish(P, F); } catch (e) { ok(false, '1 ' + name + ' ' + pre + ': the finish applies (' + e.message + ')'); continue; }
    const low = [];
    for (const k of Object.keys(F.MAT || {})) {
      const m = F.MAT[k];
      if (SKIP.test(k) || !m || !m.color || m.transparent || !(m.isMeshStandardMaterial || m.isMeshLambertMaterial)) continue;
      if (m.emissive && m.emissiveIntensity > 0 && lum(m.emissive) > 0) continue;
      const img = imgOf(m.map);
      let a = null;
      if (!m.map) a = lum(m.color);
      else { const mm = meanOf(img); if (mm != null) a = lum(m.color) * mm; }
      if (a === null) continue;
      if (LIST) all.push([a, name + ' ' + (pre || '-') + ' ' + k]);
      est++;
      if (!darkest || a < darkest.a) darkest = { a, at: name + ' ' + (pre || '-') + ' ' + k };
      if (a < FLOOR) { const id = name + '|' + pre + '|' + k;
        if (name !== 'METEO_GEN' && LEDGER.has(id)) { ledgerSeen.add(id); warns.push(id + ' ' + (a * 100).toFixed(2) + ' %'); }
        else low.push(k + ' ' + (a * 100).toFixed(1) + ' %'); }
    }
    ok(!low.length, '1 ' + name + ' "' + pre + '": no bag under ' + FLOOR * 100 + ' % of the light: ' + low.join(', '));
  }
}
// the ledger kept honest: an entry that is no longer dark (fixed) or no longer exists comes off it
{ const stale = [...LEDGER].filter(id => !ledgerSeen.has(id));
  ok(!stale.length, '1 the WS-150 ledger names only bags still under the floor (take off: ' + stale.join(', ') + ')');
  if (warns.length) console.log('  WARN 1 (WS-150, 1 Dec 2026, the user to rule: QUESTIONS-FOR-USER-2026-12-01 q10): ' + warns.length + ' bags under ' + FLOOR * 100 + ' % - ' + warns.join('; ')); }
ok(est > 100, '1 the floor estimated enough bags (' + est + ')');
if (LIST) for (const [a, at] of all.sort((x, y) => x[0] - y[0]).slice(0, 40)) console.log('    ' + (a * 100).toFixed(2).padStart(6) + ' %  ' + at);
console.log('  1: ' + est + ' bags estimated; the darkest ' + (darkest ? (darkest.a * 100).toFixed(2) + ' % (' + darkest.at + ')' : '-'));

// ---- 2 the snow signal (the shipped island)
{
  let C = null, IN = null;
  try { C = require(path.join(TOOLS, 'flight_core.js')); IN = require(path.join(TOOLS, 'island_node.js')); } catch (e) { ok(false, '2 the core loads (' + String(e.message).slice(0, 160) + ')'); }
  const txt = fs.readFileSync(path.join(TOOLS, 'fixtures', 'island_jolene.json'), 'utf8'), REC = JSON.parse(txt);
  let W = null; if (IN) try { W = IN.islandWorld('jolene', { premises: txt }); } catch (e) { ok(false, '2 the island builds (' + e.message + ')'); }
  if (W && ok(typeof W.snowAt === 'function', '2 the world answers snowAt')) {
    const F = W.premises.overlay.frame;
    const at = id => { const s = (REC.layers.sites || []).find(q => q.id === id); return s ? F.toWorld(s.at.x, s.at.z) : null; };
    const ring = (w, r) => { let n = 0, s = 0; for (const rr of [r + 4, (r + 4) * 1.6]) for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; n++; s += W.snowAt(w[0] + rr * Math.cos(a), w[1] + rr * Math.sin(a)); } return s / n; };
    const met = at('mt_s_meteo');
    if (ok(!!met, '2 the meteo station site (mt_s_meteo) is on the island')) { const f = ring(met, 22); ok(f > 0.7, '2 the ground round the meteo station is snow (' + (f * 100).toFixed(0) + ' %)'); console.log('  2: meteo ' + (f * 100).toFixed(0) + ' % snow'); }
    const home = C.siteOf ? (() => { try { return C.siteOf('HOME'); } catch (e) { return null; } })() : null;
    const hw = home && home.hangar ? [home.hangar.x, home.hangar.z] : null;
    if (ok(!!hw, '2 HOME\'s hangar is found')) { const f = ring(hw, 30); ok(f === 0, '2 the ground round HOME is not snow (' + (f * 100).toFixed(0) + ' %)'); console.log('  2: HOME ' + (f * 100).toFixed(0) + ' % snow'); }
  }
}

// ---- 3 the snow term
{
  const HG = win.HOUSE_GEN;
  const m = new THREE.MeshStandardMaterial(), SU = HG.makeShadeU();
  ok(SU.uSnowK && SU.uSnowK.value === 0, '3 every finish\'s uniform set carries uSnowK at 0');
  HG.shadeHouse(m, SU);
  const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader };
  m.onBeforeCompile(sh);
  const fsrc = sh.fragmentShader, i0 = fsrc.indexOf('#include <normal_fragment_maps>'), i1 = fsrc.indexOf('if (uSnowK > 0.0)'), i2 = fsrc.indexOf('#include <lights_physical_fragment>');
  ok(/\nuniform float uSnowK;\n/.test(fsrc) && sh.uniforms.uSnowK === SU.uSnowK, '3 the hook declares uSnowK on its own line and binds the finish\'s');
  ok(i0 >= 0 && i1 > i0 && (i2 < 0 || i1 < i2), '3 the snow block is a uniform branch after the normal map, before the light');
  const tarr = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'house_tarr.js'), 'utf8');
  ok(/ud\.houseU\.uSnowK && ud\.houseU\.uSnowK\.value > 0\) return null/.test(tarr), '3 the town on texture arrays leaves a snowy building on its own draw');
  const rp = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'render_premises.js'), 'utf8');
  ok(/F\.SHADE_U\.uSnowK\.value = snowRound\(/.test(rp), '3 render_premises sets each placed building\'s snow from the ground round it');
}

for (const f of fails) console.log('  - ' + f);
console.log(checks + ' checks');
console.log('GATE BLDLIGHT: ' + (fails.length ? 'FAIL (' + fails.length + ')' : 'PASS'));
process.exit(fails.length ? 1 : 0);
