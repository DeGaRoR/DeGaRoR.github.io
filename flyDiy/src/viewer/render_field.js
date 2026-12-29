// render_field.js - THE PHONE'S TEST FIELD, DRAWN (WS-391, PHONE-LIGHT).
//
// The user, 19 Dec 2026, on a phone's log (51 s from Go to flying, 163 shader programs, two freezes of 21 and 8 s): "Get rid of the
// hangar. Flat field, one runway as simple as possible no need for pbr, preferably paved. A little apron, a sky and that's it. And
// ensure we don't do anything beyond that."
//
// So this is the WHOLE world of that mode, in the place of render_world.js (whose buildWorldSceneSteps hands over on its first line):
//   the sky     one sphere, its colours at its vertices
//   the ground  one flat grid, one small drawn texture
//   the runway, the taxiway, the apron   three flat sheets, one drawn texture (the strip's marks), the plain asphalt for the two others
// five draws, two small unlit programs (three's MeshBasicMaterial: with fog, without), one sun and one sky light for the aeroplane, and
// its reflections baked once from that same sky. It never streams, never compiles and never uploads after it is built.
// The picture is one fair day whatever the conditions say (the wind is the physics'). Only on the phone's flight page (PROFILE.flight)
// over the flat world (20_world.js opts.flat); every other page keeps render_world.js.
const FIELD_VIEW = (() => {
  'use strict';
  const on = world => !!(world && world.flat && typeof window !== 'undefined' && window.PROFILE && window.PROFILE.flight);
  const LOOK = { zenith: [0.10, 0.26, 0.62], mid: [0.30, 0.52, 0.86], horizon: [0.66, 0.78, 0.90], glow: [1.0, 0.93, 0.78],
    sunDir: [0.46, 0.62, 0.64], sun: 3.2, sunHex: 0xfff3df, skyHex: 0xbcd4f2, groundHex: 0x6f7a4a, hemi: 1.1,
    fog: [900, 6200], span: 26000, cells: 52 };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  // a small seeded noise: the same field on every load
  const rng = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  function texOf(THREE, c, rx, ry, aniso) {
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry); t.anisotropy = aniso || 1; return t;
  }
  function grassTex() {
    const n = 256, c = canvas(n, n), g = c.getContext('2d'), R = rng(7);
    g.fillStyle = '#7f8d55'; g.fillRect(0, 0, n, n);
    for (let i = 0; i < 2600; i++) {
      const x = R() * n, y = R() * n, r = 1 + R() * 5, k = R();
      g.fillStyle = k < 0.5 ? 'rgba(96,112,58,0.22)' : k < 0.85 ? 'rgba(154,160,98,0.20)' : 'rgba(120,104,66,0.16)';
      for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) if (x + dx > -8 && x + dx < n + 8 && y + dy > -8 && y + dy < n + 8) g.fillRect(x + dx, y + dy, r, r * 0.7);
    }
    return c;
  }
  function asphalt(g, w, h, seed, n) {
    const R = rng(seed); g.fillStyle = '#5d6062'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) { g.fillStyle = R() < 0.5 ? 'rgba(40,42,44,0.10)' : 'rgba(128,130,130,0.10)'; g.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2); }
  }
  // the strip's sheet, drawn once over its length: the side lines, the centreline, the thresholds and the two numbers
  function runwayTex(a, nums) {
    // WS-456 (the user 22 Dec: "ways to add detail to the runway that cost zero? ... a more carefully crafted texture of the same size"): the same
    // one sheet, more care in it - paving lanes, patches, sealed cracks, rubber where the wheels meet it, and the markings of a real strip
    // (threshold bar, piano keys, numbers, aiming point, touchdown-zone bars, centreline, side lines), the paint a little worn. No pixel more
    const W = 256, H = 4096, c = canvas(W, H), g = c.getContext('2d'), py = H / a.len, px = W / a.wid, R = rng(11);   // pixels a metre, along and across
    asphalt(g, W, H, 11, 36000);
    // the paving lanes: the strip laid in lengthwise runs, each a shade apart, their joints a fine line
    const lanes = Math.max(2, Math.round(a.wid / 4.5)), lw = W / lanes;
    for (let i = 0; i < lanes; i++) { const k = (R() - 0.5) * 0.10; g.fillStyle = k > 0 ? 'rgba(150,152,150,' + k.toFixed(3) + ')' : 'rgba(20,22,24,' + (-k).toFixed(3) + ')'; g.fillRect(i * lw, 0, lw, H); }
    g.fillStyle = 'rgba(25,26,28,0.22)'; for (let i = 1; i < lanes; i++) g.fillRect(i * lw - 0.5, 0, 1, H);
    // patches: darker, newer squares of asphalt, and a few paler old ones
    for (let i = 0; i < Math.round(a.len / 40); i++) { const pw = (2 + R() * 4) * px, ph = (3 + R() * 10) * py, x = R() * (W - pw), y = R() * (H - ph);
      g.fillStyle = R() < 0.7 ? 'rgba(30,31,33,0.20)' : 'rgba(150,150,145,0.10)'; g.fillRect(x, y, pw, ph);
      g.strokeStyle = 'rgba(20,20,22,0.25)'; g.lineWidth = 1; g.strokeRect(x, y, pw, ph); }
    // sealed cracks: thin dark wandering lines, mostly across the strip
    g.strokeStyle = 'rgba(18,18,20,0.45)'; g.lineWidth = 1.2;
    for (let i = 0; i < Math.round(a.len / 12); i++) { let x = R() * W, y = R() * H; g.beginPath(); g.moveTo(x, y);
      const across = R() < 0.75, n = 4 + (R() * 8 | 0); for (let k = 0; k < n; k++) { x += across ? (R() * 14 - 4) : (R() - 0.5) * 6; y += across ? (R() - 0.5) * 5 : R() * 12; g.lineTo(x, y); } g.stroke(); }
    // rubber: the wheels' dark at both touchdowns, two smeared tracks each side of the centreline, fading down the strip
    const rubber = (y0, dir) => { for (let k = 0; k < 600; k++) { const t = R(), y = y0 + dir * t * 320 * py, side = R() < 0.5 ? -1 : 1, x = W / 2 + side * (0.6 + R() * 2.4) * px;
      g.fillStyle = 'rgba(14,14,15,' + (0.045 * (1 - t) + 0.01).toFixed(3) + ')'; g.fillRect(x - 1.5, y, 3 + R() * 3, (4 + R() * 14) * py); } };
    rubber(40 * py, 1); rubber(H - 40 * py, -1);
    // the paint, a touch off-white and worn: drawn, then speckled away
    const paint = '#e2e1da';
    const bar = (x, y, w, h) => { g.fillStyle = paint; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(93,96,98,0.55)'; for (let k = 0, n = Math.round(w * h / 18); k < n; k++) g.fillRect(x + R() * w, y + R() * h, 1, 1 + R() * 2); };
    bar(0.8 * px, 0, 0.6 * px, H); bar(W - 1.4 * px, 0, 0.6 * px, H);                                   // the side lines
    for (let m = 70; m < a.len - 70; m += 50) bar(W / 2 - 0.35 * px, m * py, 0.7 * px, 30 * py);        // the centreline: 30 m dashes, 20 m gaps
    const aim = Math.min(300, a.len * 0.18), tdz = [];                                                   // the aiming point, and the touchdown zone before and after it
    for (let d = 150; d < Math.min(600, a.len / 2 - 60); d += 150) if (Math.abs(d - aim) > 40) tdz.push(d);
    const end = num => {                                        // drawn for the end at the top of the sheet, read by an eye arriving over it
      bar(1.6 * px, 2 * py, W - 3.2 * px, 1.2 * py);                                                   // the threshold bar, across
      for (let i = 0; i < 8; i++) { const x = (2.6 + i * 1.7 + (i > 3 ? a.wid - 2 * 2.6 - 8 * 1.7 + 0.7 : 0)) * px; bar(x, 6 * py, 1.0 * px, 24 * py); }
      g.save(); g.translate(W / 2, 46 * py); g.rotate(Math.PI); g.scale(-9 * px / 100, 18 * py / 100); g.font = 'bold 120px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = paint; g.fillText(num, 0, 0); g.restore();   /* mirrored on the sheet so it reads right on the ground (the user 22 Dec) */
      const aw = Math.min(4, a.wid * 0.16) * px, ag = Math.min(3, a.wid * 0.1) * px;                    // the aiming point: two broad blocks either side of the centreline
      bar(W / 2 - ag - aw, aim * py, aw, Math.min(45, a.len * 0.05) * py); bar(W / 2 + ag, aim * py, aw, Math.min(45, a.len * 0.05) * py);
      for (const d of tdz) { const n = d < aim ? 3 : d < aim + 200 ? 2 : 1; for (let j = 0; j < n; j++) { const x = (j * 1.6 + 0.8) * px, w = 0.9 * px, l = Math.min(22, a.len * 0.025) * py;
        bar(W / 2 - ag - x - w, d * py, w, l); bar(W / 2 + ag + x, d * py, w, l); } }
    };
    end(nums[0]); g.save(); g.translate(W, H); g.rotate(Math.PI); end(nums[1]); g.restore();
    return c;
  }
  // a flat sheet: centre, half sizes along (u) and across (v) of a heading, the texture's v running along it
  function sheet(THREE, cx, cz, hl, hw, hdg, y, mat, rep) {
    const c = Math.cos(hdg), s = Math.sin(hdg), P = [], U = [], C = [], N = [];
    for (const [u, v] of [[-hl, -hw], [hl, -hw], [hl, hw], [-hl, hw]]) { P.push(cx + u * c - v * s, y, cz + u * s + v * c); N.push(0, 1, 0); C.push(1, 1, 1);
      U.push((v / hw + 1) / 2 * (rep ? rep[0] : 1), (1 - (u / hl + 1) / 2) * (rep ? rep[1] : 1)); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    g.setIndex([0, 2, 1, 0, 3, 2]);
    const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; m.castShadow = m.receiveShadow = false; return m;
  }
  function skyMesh(THREE, r) {
    const g = new THREE.SphereGeometry(r, 48, 48), p = g.attributes.position, C = new Float32Array(p.count * 3);
    const S = new THREE.Vector3(...LOOK.sunDir).normalize(), v = new THREE.Vector3(), mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize(); const h = Math.max(0, v.y);
      let c = h < 0.22 ? mix(LOOK.horizon, LOOK.mid, Math.pow(h / 0.22, 0.8)) : mix(LOOK.mid, LOOK.zenith, Math.pow((h - 0.22) / 0.78, 0.7));
      c = mix(c, LOOK.glow, 0.55 * Math.pow(Math.max(0, v.dot(S)), 14));
      // WS-456 (the user 22 Dec: "do the sky haze"): a milky band at the horizon, thickest where it meets the ground and warmer toward the sun,
      // ending in the fog's own colour so the grid's far edge melts into it with no seam
      const hz = Math.exp(-h / 0.045), warm = 0.35 * Math.pow(Math.max(0, v.dot(S) * 0.5 + 0.5), 3);
      c = mix(c, mix([0.80, 0.82, 0.83], [0.92, 0.86, 0.76], warm), 0.75 * hz); if (h < 0.004) c = mix(c, LOOK.horizon, 0.85);
      C.set(c, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.deleteAttribute('uv');
    const m = new THREE.Mesh(g, MATLIB.make(THREE, 'basic', { vertexColors: true, side: THREE.BackSide, fog: false, depthTest: false, depthWrite: false }, 'sky / phone field / dome')); m.name = 'field:sky'; m.renderOrder = -100; m.frustumCulled = false; return m;   // pre-ok: this field's own fixed day (P stays 1: no night here)
  }
  function build(scene, world, renderer) {
    const THREE = window.THREE, a = world.aerodromes[0], site = (typeof siteOf === 'function') ? siteOf(a.id) : null;
    const aniso = Math.min(8, renderer && renderer.capabilities && renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 1);
    const root = new THREE.Group(); root.name = 'field';
    // ---- the ground: patches at its vertices, so a height reads without a far texture
    // (a smoothed edge's pixel may ask for a colour and a distance past the sheet's own end - at the horizon that is anything at all, and
    // it drew a dashed line of black, white and blue there: both held to what they can be)
    // WS-456 FIELD-GRID (the user, 22 Dec: "make even clearer that the phone world version is only a demo version... simply having the
    // world as a grid, instead of faking greenery. It would also help visualizing movement, because the green looks uniform from the
    // plane... the grid lines should show, so they look right in flight, for the circuit"): THE GROUND IS A GRID - a green base, a line
    // every 10 m and a stronger one every 100 m, drawn from the ground's own place (no texture), each line held to about a pixel wide
    // by its derivative (fwidth: no shimmer, no moire), the 10 m lines fading out where they would crowd a pixel, the 100 m lines
    // where those would, then the fog as before. The SAME program as the paved sheets (one uniform says grid or picture): no program
    // more than the field had. ?fieldgrid=0: the grass picture as before (the measure's other arm)
    // the base, plain (the user 22 Dec: "for base color, try white, sand and greenery green, all plain"): ?fieldgrid=white|sand|green (green
    // by default), the lines darker of the same hue - the 100 m ones twice the 10 m ones
    const GQ = /[?&]fieldgrid=([a-z0-9]+)/.exec((window.location && window.location.search) || ''), GRID = !(GQ && GQ[1] === '0');
    const GDEF = [0.12, 0.25, 0.07], GBASE = { white: [0.80, 0.80, 0.78], sand: [0.55, 0.42, 0.22] }[GQ && GQ[1]] || GDEF;
    const GU = { uBase: { value: GQ && GBASE !== GDEF ? new THREE.Color(GBASE[0], GBASE[1], GBASE[2]) : new THREE.Color().set('#96956e') /* the user's pick, 22 Dec */ }, uMinor: { value: 10 }, uMajor: { value: 100 }, uK10: { value: 0.71 }, uK100: { value: 0.57 }, uLW: { value: 1.2 }, uFade: { value: 2.08 }, uFog: { value: 1.3 }, uKm: { value: 1000 }, uKmW: { value: 0.8 }, uKmCol: { value: new THREE.Color().set('#4c460b') }, uGridF: { value: new THREE.Vector4(0, 0, 1, 0) } };   // km line: the user's pick 22 Dec   // the user's panel values, 22 Dec 00:40
    if (typeof window !== 'undefined') window.FIELD_GRID = GU;   // live look tool (?gridtune=1 panel)
    if (typeof document !== 'undefined' && /[?&]gridtune=1/.test(window.location.search || '')) setTimeout(() => {   // WS-456 look tool, dev only: pick the base and the lines live
      const box = document.createElement('div'); box.id = 'gridTune';
      box.style.cssText = 'position:fixed;left:12px;top:120px;z-index:99999;background:rgba(20,22,24,0.88);color:#eee;font:12px sans-serif;padding:10px 12px;border-radius:8px;width:230px;pointer-events:auto';
      const hex = '#' + GU.uBase.value.getHexString(THREE.SRGBColorSpace);
      const rows = [['uMinor', 'minor every (m)', 2, 50, 1], ['uMajor', 'major every (m)', 20, 500, 10], ['uK10', 'minor line shade', 0.2, 1, 0.01], ['uK100', 'major line shade', 0.1, 1, 0.01], ['uLW', 'line width (px)', 0.5, 4, 0.1], ['uFade', 'line fade distance', 0.13, 3, 0.01], ['uFog', 'fog distance x', 0.5, 4, 0.1], ['uKm', 'km line every (m)', 200, 3000, 100], ['uKmW', 'km line width (px)', 0.5, 8, 0.1]];
      box.innerHTML = '<b>ground grid</b><br><label>base <input id="gtBase" type="color" value="' + hex + '"></label> <span id="gtHex">' + hex + '</span>' +
        '<br><label>km line <input id="gtKm" type="color" value="#' + GU.uKmCol.value.getHexString(THREE.SRGBColorSpace) + '"></label> <span id="gtKmHex">#' + GU.uKmCol.value.getHexString(THREE.SRGBColorSpace) + '</span>' +
        rows.map(([k, t, lo, hi, st]) => '<div style="margin-top:6px">' + t + ' <span id="gtv_' + k + '">' + GU[k].value + '</span><br><input id="gt_' + k + '" type="range" min="' + lo + '" max="' + hi + '" step="' + st + '" value="' + GU[k].value + '" style="width:100%"></div>').join('');
      document.body.appendChild(box);
      for (const ev of ['pointerdown', 'wheel', 'keydown']) box.addEventListener(ev, e => e.stopPropagation());
      box.querySelector('#gtKm').addEventListener('input', e => { GU.uKmCol.value.set(e.target.value); box.querySelector('#gtKmHex').textContent = e.target.value; });
      box.querySelector('#gtBase').addEventListener('input', e => { GU.uBase.value.set(e.target.value); box.querySelector('#gtHex').textContent = e.target.value; });
      for (const [k] of rows) box.querySelector('#gt_' + k).addEventListener('input', e => { GU[k].value = +e.target.value; box.querySelector('#gtv_' + k).textContent = e.target.value; });
    }, 0);
    const held = (sh, m) => {
      sh.uniforms.uGrid = { value: m.userData.grid === 2 ? 2 : (m.userData.grid ? 1 : 0) }; for (const k in GU) sh.uniforms[k] = GU[k];
      // (the user 22 Dec: "align the grid and the boards, probably all on an end of the runway"): the grid's frame is the strip's own - its lines run along and
      // across the runway, zero at its threshold (where the boards count from) and on its centreline, so the 100 m lines pass through the boards
      sh.vertexShader = 'uniform vec4 uGridF;\nvarying vec2 vGridXZ;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vec2 gd = ( modelMatrix * vec4( transformed, 1.0 ) ).xz - uGridF.xy; vGridXZ = vec2( dot( gd, uGridF.zw ), dot( gd, vec2( -uGridF.w, uGridF.z ) ) );');
      sh.fragmentShader = 'uniform float uGrid, uMinor, uMajor, uK10, uK100, uLW, uFade, uFog, uKm, uKmW;\nuniform vec3 uBase, uKmCol;\nvarying vec2 vGridXZ;\n' +
        'float fieldLineW( vec2 p, float s, float lw ) { vec2 q = p / s, w = fwidth( q ); vec2 d = abs( fract( q - 0.5 ) - 0.5 ) / max( w, 1e-5 ); float l = 1.0 - min( min( d.x, d.y ) / lw, 1.0 ); return l * ( 1.0 - smoothstep( 0.12, max( uFade, 0.13 ), max( w.x, w.y ) ) ); }\n' +
        'float fieldLine( vec2 p, float s ) { return fieldLineW( p, s, uLW ); }\n' +
        sh.fragmentShader
        .replace('#include <map_fragment>', '#include <map_fragment>\n  if ( uGrid > 0.5 && uGrid < 1.5 ) { float g10 = fieldLine( vGridXZ, uMinor ), g100 = fieldLine( vGridXZ, uMajor ); float gKm = fieldLineW( vGridXZ, uKm, uKmW ); diffuseColor.rgb = mix( mix( mix( uBase, uBase * uK10, g10 ), uBase * uK100, g100 ), uKmCol, gKm ); }')
        .replace('#include <color_fragment>', 'if ( uGrid < 0.5 ) diffuseColor.rgb *= clamp( vColor.rgb, 0.6, 1.4 ); else if ( uGrid > 1.5 ) diffuseColor.rgb *= vColor.rgb;')
        .replace('#include <fog_fragment>', 'gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, vFogDepth < 0.0 ? 1.0 : smoothstep( fogNear * ( uGrid > 0.5 ? uFog : 1.0 ), fogFar * ( uGrid > 0.5 ? uFog : 1.0 ), vFogDepth ) );'); };
    const mat = (map, grid) => { const m = MATLIB.make(THREE, 'basic', { map, vertexColors: true, depthWrite: false }, 'terrain / phone field / paved and grass sheets'); m.userData.grid = grid === 2 ? 2 : !!grid; m.onBeforeCompile = sh => held(sh, m); m.customProgramCacheKey = () => 'field'; return m; };   // pre-ok: this field's own fixed day (P stays 1: no night here)
    const G = new THREE.PlaneGeometry(LOOK.span, LOOK.span, LOOK.cells, LOOK.cells); G.rotateX(-Math.PI / 2);
    const R = rng(23), col = new Float32Array(G.attributes.position.count * 3);
    for (let i = 0; i < col.length; i += 3) { const k = 0.80 + 0.34 * R(), w = R() * 0.14; col[i] = k + w; col[i + 1] = k; col[i + 2] = k - w * 0.7; }
    G.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const ground = new THREE.Mesh(G, mat(texOf(THREE, GRID ? (() => { const c = canvas(4, 4), g = c.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, 4, 4); return c; })() : grassTex(), LOOK.span / 60, LOOK.span / 60, aniso), GRID)); ground.name = 'field:ground'; ground.renderOrder = -90; ground.position.set(a.x, 0, a.z); root.add(ground);   // (WS-456: the grid needs no picture - a 4 px one keeps the program's map)
    // ---- the paved sheets. Nothing writes the depth below the aeroplane, so the order alone stacks them: no fight at any height
    const nums = typeof runwayDesignators === 'function' ? runwayDesignators(a) : ['09', '27'];
    { const c = Math.cos(a.hdg), sn = Math.sin(a.hdg); GU.uGridF.value.set(a.x - a.len / 2 * c, a.z - a.len / 2 * sn, c, sn); }   // the grid on the threshold (u = -len/2), along the strip
    const strip = sheet(THREE, a.x, a.z, a.len / 2, a.wid / 2, a.hdg, 0, mat(texOf(THREE, runwayTex(a, nums), 1, 1, aniso))); strip.name = 'field:runway'; strip.renderOrder = -70;
    const pc = canvas(128, 128); asphalt(pc.getContext('2d'), 128, 128, 5, 2600);
    const plain = mat(texOf(THREE, pc, 1, 1, aniso));
    // WS-456 (the user 22 Dec: "anything else textured that just needs a little love?"): the apron and the taxiway each get their own painted
    // sheet (8 px a metre, capped) instead of the bare tiled asphalt - yellow centreline and edge lines, a hold-short line where the taxiway meets
    // the strip, oil stains on the apron. The same program, the same draws; a few hundred KB of picture. Canvas x runs with z, canvas y with x
    const paved = (b, kind) => {
      const lx = b.x1 - b.x0, lz = b.z1 - b.z0, k = Math.min(8, 1024 / Math.max(lx, lz)), W = Math.max(16, Math.round(lz * k)), H = Math.max(16, Math.round(lx * k));
      const cv = canvas(W, H), g = cv.getContext('2d'), R = rng(kind === 'apron' ? 31 : 37);
      asphalt(g, W, H, kind === 'apron' ? 5 : 9, Math.round(W * H / 6));
      g.strokeStyle = 'rgba(18,18,20,0.35)'; g.lineWidth = 1;                                          // a few sealed cracks
      for (let i = 0; i < Math.round((lx * lz) / 120); i++) { let x = R() * W, y = R() * H; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 5; j++) { x += (R() - 0.5) * 10; y += (R() - 0.5) * 10; g.lineTo(x, y); } g.stroke(); }
      const Y = '#c9a43a', line = (x, y, w, h) => { g.fillStyle = Y; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(93,96,98,0.5)'; for (let j = 0, n = Math.round(w * h / 14); j < n; j++) g.fillRect(x + R() * w, y + R() * h, 1, 1 + R()); };
      const t = 0.15 * k, e = 0.5 * k;                                                                  // a line 15 cm wide, edge lines half a metre in
      line(e, e, W - 2 * e, t); line(e, H - e - t, W - 2 * e, t); line(e, e, t, H - 2 * e); line(W - e - t, e, t, H - 2 * e);
      const alongX = kind === 'taxiway' ? Math.abs(Math.cos(a.hdg)) < 0.5 : lx >= lz;   // (a taxiway runs toward the strip whatever its box's shape)                                                                          // the long way: x (canvas down) or z (canvas across)
      if (kind === 'apron') { if (alongX) line(W / 2 - t / 2, e, t, H - 2 * e); else line(e, H / 2 - t / 2, W - 2 * e, t); }   // (the taxiway's centre is the guide line)       // the centreline
      if (kind === 'apron') for (let i = 0; i < 26; i++) { const r = (0.4 + R() * 1.2) * k; g.fillStyle = 'rgba(16,16,14,' + (0.08 + R() * 0.12).toFixed(2) + ')'; g.beginPath(); g.ellipse(R() * W, R() * H, r, r * (0.5 + R() * 0.5), R() * 3, 0, Math.PI * 2); g.fill(); }
      if (kind === 'taxiway') {                                                                         // the hold-short line at the end nearer the strip: two solid, two dashed
        const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, dx = Math.cos(a.hdg), dz = Math.sin(a.hdg);
        const off = (px, pz) => Math.abs((px - a.x) * dz - (pz - a.z) * dx);
        const e0 = alongX ? off(b.x0, cz) : off(cx, b.z0), e1 = alongX ? off(b.x1, cz) : off(cx, b.z1), near0 = e0 < e1;
        const L = alongX ? H : W, at = near0 ? 6 * k : L - 6 * k, sgn = near0 ? 1 : -1;
        for (let j = 0; j < 4; j++) { const p = at + sgn * j * 0.3 * k, dash = j < 2;   // (the DASHED pair on the runway's side, the solid pair on the taxiway's: crossed solid-first only when cleared - ICAO pattern A, the user 22 Dec 'the hold short marking')
          for (let q = e; q < (alongX ? W : H) - e; q += dash ? 1.8 * k : 1e9) { const len = dash ? 0.9 * k : (alongX ? W : H) - 2 * e;
            if (alongX) line(q, p, len, t); else line(p, q, t, len); } }
      }
      return cv;
    };
    const box = (b, name) => { const hx = (b.x1 - b.x0) / 2, hz = (b.z1 - b.z0) / 2, kind = name === 'field:apron' ? 'apron' : 'taxiway';
      const m = sheet(THREE, b.x0 + hx, b.z0 + hz, hx, hz, 0, 0, mat(texOf(THREE, paved(b, kind), 1, 1, aniso))); m.name = name; m.renderOrder = -80; root.add(m); };
    if (site && site.apron) box(site.apron, 'field:apron');
    if (site && site.taxiway) box(site.taxiway, 'field:taxiway');
    // THE NAME ON THE GROUND (the user 22 Dec: "paint ... next to the runway" - "Or just Wingsmith Lab VS Wingsmith"): WINGSMITH LAB in big worn
    // letters on the grass beside the strip near the threshold the boards count from, the way real fields paint their name - it reads from the
    // circuit and in every picture of the Lab, and says what it is. On the side away from the apron; one sheet, the field's program (plain x texel)
    try {
      const c = Math.cos(a.hdg), sn = Math.sin(a.hdg), ap = site && site.apron;
      const apV = ap ? (((ap.x0 + ap.x1) / 2 - a.x) * -sn + ((ap.z0 + ap.z1) / 2 - a.z) * c) : 1, side = apV > 0 ? -1 : 1;
      const LEN = Math.min(1000, a.len - 220), DEP = Math.min(110, LEN * 0.05),   /* (then: "Actually, have them over 1 km") */ U0 = -a.len / 2 + 110, V0 = side * (a.wid / 2 + 40 + DEP / 2);   // (the user: "far too small... span almost the full runway")
      const CW = 256, CH = 4096, cv = canvas(CW, CH), g = cv.getContext('2d'), R = rng(53);
      g.clearRect(0, 0, CW, CH); g.save(); g.translate(CW / 2, CH / 2); g.rotate(side > 0 ? Math.PI / 2 : -Math.PI / 2);   /* (the user: "rotate 180 degrees for the letters facing the other way") */ g.scale(side > 0 ? -1 : 1, 1);
      g.font = 'bold 200px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(226,224,214,0.92)';
      const txt = 'WINGSMITH LAB', tw = g.measureText(txt).width; g.scale((CH * 0.94) / tw, (CW * 0.86) / 200); g.fillText(txt, 0, 8); g.restore();
      g.globalCompositeOperation = 'destination-out';                                  // the years: worn patches and chips, grass showing through
      for (let i = 0; i < 160; i++) { const r = 6 + R() * 30; g.fillStyle = 'rgba(0,0,0,' + (0.15 + R() * 0.35).toFixed(2) + ')'; g.beginPath(); g.ellipse(R() * CW, R() * CH, r * 0.6, r, 0, 0, Math.PI * 2); g.fill(); }
      for (let i = 0; i < 5200; i++) { g.fillStyle = 'rgba(0,0,0,0.8)'; g.fillRect(R() * CW, R() * CH, 1 + R() * 2.5, 1 + R() * 2.5); }
      g.globalCompositeOperation = 'source-over';
      const nm = mat(texOf(THREE, cv, 1, 1, aniso), 2); nm.transparent = true; const t = nm.map; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
      const m = sheet(THREE, a.x + (U0 + LEN / 2) * c - V0 * sn, a.z + (U0 + LEN / 2) * sn + V0 * c, LEN / 2, DEP / 2, a.hdg, 0.02, nm);
      m.name = 'field:name'; m.renderOrder = -75; root.add(m);
    } catch (e) {}
    root.add(strip);
    // WS-456 the runway's MARKERS (the user, 22 Dec: "anything that would cost us nothing we can place alongside the runway to help with the
    // perception of distance? Markers of any kind, preferably 3D" / "add the distance numbers" / "a little more muted colors"): edge markers
    // every 50 m on both sides, muted orange and off-white in turn, and a board every 100 m giving the distance LEFT in hundreds of metres to
    // the end an eye rolling that way is heading for (one number on each face). ONE merged mesh (one draw), the field's own program (uGrid 2 =
    // texel x vertex colour: no program added), the numbers in one small atlas, the faces shaded into the colours so they read as solids
    {
      const P = [], N = [], C = [], U = [], c = Math.cos(a.hdg), sn = Math.sin(a.hdg), col = h => new THREE.Color().set(h);
      const SH = { top: 1.0, px: 0.82, nx: 0.62, pz: 0.9, nz: 0.7 };
      const labels = []; for (let m = -a.len / 2 + 100; m < a.len / 2 - 1; m += 100) labels.push(Math.round((a.len / 2 - m) / 100), Math.round((m + a.len / 2) / 100));
      // WS-476: the Lab's water lane (20_world.js LABW, its SEA record) carries the same boards: its numbers in the same atlas
      const sea = (world.aerodromes || []).find(w => w && w.kind === 'water' && Number.isFinite(w.len) && Number.isFinite(w.hdg)) || null;
      if (sea) for (let m = -sea.len / 2 + 100; m < sea.len / 2 - 1; m += 100) labels.push(Math.round((sea.len / 2 - m) / 100), Math.round((m + sea.len / 2) / 100));
      const uniq = [...new Set(labels)], CW = 160, CH = 96, atlas = canvas(CW * (uniq.length + 1), CH), ag = atlas.getContext('2d');
      ag.fillStyle = '#ffffff'; ag.fillRect(0, 0, CW, CH);                                   // cell 0: plain white (the solids' colour is their vertex colour)
      const AR = rng(41);
      // cell 0 weathered too (white x the solid's colour): the edge markers and the posts get grime run down from the top and chipped spots
      for (let j = 0; j < 30; j++) { const x = AR() * CW, l = 20 + AR() * 70, gr = ag.createLinearGradient(0, 0, 0, l); gr.addColorStop(0, 'rgba(60,54,44,' + (0.10 + AR() * 0.2).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(60,54,44,0)'); ag.fillStyle = gr; ag.fillRect(x, 0, 1 + AR() * 3, l); }
      for (let j = 0; j < 160; j++) { ag.fillStyle = 'rgba(70,66,58,' + (0.15 + AR() * 0.3).toFixed(2) + ')'; ag.fillRect(AR() * CW, AR() * CH, 1 + AR() * 2, 1 + AR() * 1.5); }
      { const gr = ag.createLinearGradient(0, CH * 0.7, 0, CH); gr.addColorStop(0, 'rgba(70,62,46,0)'); gr.addColorStop(1, 'rgba(70,62,46,0.35)'); ag.fillStyle = gr; ag.fillRect(0, 0, CW, CH); }   // the splash line at the foot
      ag.textAlign = 'center'; ag.textBaseline = 'middle'; ag.font = 'bold 78px Arial, sans-serif';
      uniq.forEach((n, k) => { const x0 = CW * (k + 1);
        // (the user 22 Dec: "good weathering on top of the numbers, and a softer black"): a charcoal face, a thin off-white frame, the number,
        // then the years over all of it - sun-faded patches, grime streaks run down from the top, chipped paint, a little rust from the bolts
        ag.fillStyle = '#3b3a37'; ag.fillRect(x0, 0, CW, CH);
        ag.strokeStyle = '#cfccc0'; ag.lineWidth = 3; ag.strokeRect(x0 + 5, 5, CW - 10, CH - 10);
        ag.fillStyle = '#d8d5c8'; ag.fillText(String(n), x0 + CW / 2, CH / 2 + 4);
        for (let j = 0; j < 7; j++) { const r = 10 + AR() * 26; ag.fillStyle = 'rgba(150,146,132,' + (0.05 + AR() * 0.08).toFixed(3) + ')'; ag.beginPath(); ag.ellipse(x0 + AR() * CW, AR() * CH, r, r * 0.6, AR() * 3, 0, Math.PI * 2); ag.fill(); }
        for (let j = 0; j < 46; j++) { const x = x0 + 4 + AR() * (CW - 8), y = AR() * 10, l = 12 + AR() * 70; const gr = ag.createLinearGradient(0, y, 0, y + l);
          gr.addColorStop(0, 'rgba(34,30,24,' + (0.10 + AR() * 0.18).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(34,30,24,0)'); ag.fillStyle = gr; ag.fillRect(x, y, 1 + AR() * 2.5, l); }
        for (let j = 0; j < 220; j++) { ag.fillStyle = AR() < 0.55 ? 'rgba(59,58,55,0.85)' : 'rgba(110,106,96,0.5)'; ag.fillRect(x0 + AR() * CW, AR() * CH, 1 + AR() * 2.2, 1 + AR() * 1.6); }
        for (const [bx, by] of [[12, 12], [CW - 12, 12], [12, CH - 12], [CW - 12, CH - 12]]) { ag.fillStyle = '#6d6a62'; ag.fillRect(x0 + bx - 2, by - 2, 4, 4);
          const gr = ag.createLinearGradient(0, by, 0, by + 22); gr.addColorStop(0, 'rgba(120,64,30,0.45)'); gr.addColorStop(1, 'rgba(120,64,30,0)'); ag.fillStyle = gr; ag.fillRect(x0 + bx - 1.5, by, 3, 22); }
      });
      const AW = atlas.width, WT = [[2 / AW, 0.02], [(CW - 2) / AW, 0.02], [(CW - 2) / AW, 0.98], [2 / AW, 0.98]];   // cell 0, whole: the weathered white
      const cell = n => { const k = uniq.indexOf(n) + 1, u0 = (k * CW + 4) / AW, u1 = ((k + 1) * CW - 4) / AW; return [[u1, 0.04], [u0, 0.04], [u0, 0.96], [u1, 0.96]]; };   // (the user 22 Dec: 'the normals of your boxes are inside out' - the faces were wound inward, so the far inner face showed, its number mirrored; wound outward now, the corners as first drawn)
      const FA = { x: a.x, z: a.z, c, sn };
      const boxAt = (u, v, du, dv, y0, y1, k, fm, fp, F) => {   // a solid along (u) and across (v) the strip (or the frame F), y0..y1, colour k; fm / fp = the number on the face toward -u / +u
        const f = F || FA, W = (uu, vv) => [f.x + uu * f.c - vv * f.sn, f.z + uu * f.sn + vv * f.c];
        const q = [[u - du, v - dv], [u + du, v - dv], [u + du, v + dv], [u - du, v + dv]].map(([uu, vv]) => W(uu, vv));
        const quad = (p0, p1, p2, p3, sh, uv, kk) => { const kc = kk || k, t = uv || WT, pts = [p0, p1, p2, p3]; for (const j of [0, 2, 1, 0, 3, 2]) { const p = pts[j]; P.push(p[0], p[1], p[2]); N.push(0, 1, 0); C.push(kc.r * sh, kc.g * sh, kc.b * sh); U.push(t[j][0], t[j][1]); } };
        const lo = q.map(([x, z]) => [x, y0, z]), hi = q.map(([x, z]) => [x, y1, z]), WHITE = { r: 1, g: 1, b: 1 };
        quad(hi[0], hi[1], hi[2], hi[3], SH.top);   // (WS-476, seen from the Lab's top view: the top was wound downward - every box open from above, the circuit's view)
        quad(lo[0], lo[1], hi[1], hi[0], SH.nz); quad(lo[2], lo[3], hi[3], hi[2], SH.pz);
        quad(lo[1], lo[2], hi[2], hi[1], fp != null ? 1 : SH.px, fp != null ? cell(fp) : null, fp != null ? WHITE : null);    // the face toward +u (read rolling -u)
        quad(lo[3], lo[0], hi[0], hi[3], fm != null ? 1 : SH.nx, fm != null ? cell(fm) : null, fm != null ? WHITE : null);    // the face toward -u (read rolling +u)
      };
      const OR = col('#b8693a'), WH = col('#d6d3c8'), DK = col('#3b3a37');   // (a softer black, the user 22 Dec)
      let i = 0;
      for (let m = -a.len / 2; m <= a.len / 2 + 0.01; m += 50, i++) for (const side of [-1, 1]) boxAt(m, side * (a.wid / 2 + 2.5), 0.35, 0.35, 0, 0.55, i % 2 ? WH : OR);
      for (let m = -a.len / 2 + 100; m < a.len / 2 - 1; m += 100) for (const side of [-1, 1]) {
        const v = side * (a.wid / 2 + 9);
        boxAt(m, v, 0.08, 0.08, 0, 1.0, DK);                                                              // the post
        boxAt(m, v, 0.1, 1.0, 1.0, 2.2, DK, Math.round((a.len / 2 - m) / 100), Math.round((m + a.len / 2) / 100));   // the board: what is left either way
      }
      // WS-476 THE WATER LANE'S MARKERS, in the strip's style and in the same mesh (no draw added): buoys every 50 m along both edges of the lane
      // (muted orange and off-white in turn; nothing is drawn under the surface: the sheet writes no depth), a numbered board every 100 m on a post standing in the water 3 m
      // outside each edge (the distance left either way), a row of yellow buoys across each end (the start and the end of the lane), and a
      // plank dock beside the spawn at the near end (the start spot: the roll-out puts a float build 35 m in from that end)
      if (sea) {
        const F = { x: sea.x, z: sea.z, c: Math.cos(sea.hdg), sn: Math.sin(sea.hdg) }, YL = col('#c9a43a'), WD = col('#7a6248');
        let j = 0;
        for (let m = -sea.len / 2; m <= sea.len / 2 + 0.01; m += 50, j++) for (const side of [-1, 1]) boxAt(m, side * sea.wid / 2, 0.3, 0.3, 0.03, 0.45, j % 2 ? WH : OR, null, null, F);
        for (let m = -sea.len / 2 + 100; m < sea.len / 2 - 1; m += 100) for (const side of [-1, 1]) {
          const v = side * (sea.wid / 2 + 3);
          boxAt(m, v, 0.08, 0.08, 0.03, 1.0, DK, null, null, F);
          boxAt(m, v, 0.1, 1.0, 1.0, 2.2, DK, Math.round((sea.len / 2 - m) / 100), Math.round((m + sea.len / 2) / 100), F);
        }
        for (const m of [-sea.len / 2, sea.len / 2]) for (let v = -sea.wid / 2 + 20; v < sea.wid / 2 - 1; v += 20) boxAt(m, v, 0.45, 0.45, 0.03, 0.7, YL, null, null, F);
        const sp = sea.spawn || [sea.x, sea.z], spU = (sp[0] - sea.x) * F.c + (sp[1] - sea.z) * F.sn, eU = -sea.len / 2 - 20;   // the spawn along the lane; the near bank
        boxAt((eU + spU - 6) / 2, 16, (spU - 6 - eU) / 2, 1.5, 0.25, 0.55, WD, null, null, F);                                  // the dock's deck, from the bank to beside the spawn
        for (let u = eU + 4; u <= spU - 6; u += 6) for (const dv of [-1.4, 1.4]) boxAt(u, 16 + dv, 0.12, 0.12, 0.03, 0.75, WD, null, null, F);   // its piles
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
      const at = texOf(THREE, atlas, 1, 1, aniso); at.wrapS = at.wrapT = THREE.ClampToEdgeWrapping;
      const mm = mat(at, 2); mm.depthWrite = true;
      const marks = new THREE.Mesh(g, mm); marks.name = 'field:markers'; marks.renderOrder = -60; root.add(marks);
    }
    // THE TAXI LINE (the user 22 Dec: "trace the taxi way" - "the yellow line to follow from/to parking"): one yellow guide line from the parking
    // spot on the apron, down the taxiway's middle, curving onto the strip's centreline the way a take-off goes - a ribbon 15 cm wide just above the
    // paving, smooth curves (quadratic, sampled), the field's program (plain x a white texel); a short bar marks the stand
    try {
      const ap = site && site.apron, tw = site && site.taxiway;
      if (ap && tw) {
        const c = Math.cos(a.hdg), sn = Math.sin(a.hdg), tcx = (tw.x0 + tw.x1) / 2, tcz = (tw.z0 + tw.z1) / 2;
        const toU = (x, z) => (x - a.x) * c + (z - a.z) * sn, toV = (x, z) => -(x - a.x) * sn + (z - a.z) * c;
        const W = (u, v) => [a.x + u * c - v * sn, a.z + u * sn + v * c];
        const tu = toU(tcx, tcz), tv0 = Math.sign(toV(tcx, tcz)) || 1;                        // the taxiway's place along the strip, and its side
        const apNear = tv0 * (a.wid / 2), farV = toV((ap.x0 + ap.x1) / 2, (ap.z0 + ap.z1) / 2);
        const apU0 = toU(ap.x0, (ap.z0 + ap.z1) / 2), apU1 = toU(ap.x1, (ap.z0 + ap.z1) / 2), standU = (apU0 + apU1) / 2 + (Math.max(apU0, apU1) - (apU0 + apU1) / 2) * 0.45;
        const R = 9, dir = 1;                                                                   // the take-off runs toward +u (along hdg, away from the apron's end); R the curves' radius
        const P = [], q = (p0, p1, p2, k) => { for (let i = 1; i <= k; i++) { const t = i / k, m = 1 - t; P.push([m * m * p0[0] + 2 * m * t * p1[0] + t * t * p2[0], m * m * p0[1] + 2 * m * t * p1[1] + t * t * p2[1]]); } };
        // in (u, v): the stand -> along the apron's middle -> the turn into the taxiway -> down its middle -> the turn onto the centreline -> along it
        const st = [standU, farV], tIn = [tu, farV];
        P.push(st); P.push([tu + Math.sign(standU - tu) * R, farV]); q([tu + Math.sign(standU - tu) * R, farV], tIn, [tu, farV - tv0 * R], 10);
        P.push([tu, tv0 * R]); q([tu, tv0 * R], [tu, 0], [tu + dir * R, 0], 10); P.push([tu + dir * 60, 0]);
        const pos = [], col = [], uv = [], hw = 0.075, y = 0.03, Y = new THREE.Color().set('#c9a43a');
        const pushQ = (A, B, Cc, D) => { for (const p of [A, Cc, B, A, D, Cc]) { pos.push(p[0], y, p[1]); col.push(Y.r, Y.g, Y.b); uv.push(0.5, 0.5); } };
        for (let i = 1; i < P.length; i++) {
          const [u0, v0] = P[i - 1], [u1, v1] = P[i], du = u1 - u0, dv = v1 - v0, L = Math.hypot(du, dv) || 1, nu = -dv / L * hw, nv = du / L * hw;
          pushQ(W(u0 + nu, v0 + nv), W(u1 + nu, v1 + nv), W(u1 - nu, v1 - nv), W(u0 - nu, v0 - nv));
        }
        { const bu = 1.2, bv = 1.5, [u0, v0] = st; pushQ(W(u0 - 0.15, v0 - bv), W(u0 + 0.15, v0 - bv), W(u0 + 0.15, v0 + bv), W(u0 - 0.15, v0 + bv)); void bu; }   // the stand's bar, across
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(pos.length).fill(0).map((x, i) => i % 3 === 1 ? 1 : 0), 3));
        const wc = canvas(4, 4), wg = wc.getContext('2d'); wg.fillStyle = '#ffffff'; wg.fillRect(0, 0, 4, 4);
        const lm = mat(texOf(THREE, wc, 1, 1, 1), 2); lm.side = THREE.DoubleSide; const m = new THREE.Mesh(g, lm); m.name = 'field:taxiline'; m.renderOrder = -55; root.add(m);   // (both faces: its quads' winding follows the path's turns)
      }
    } catch (e) {}
    // THE RUNWAY HOLDS (the user 22 Dec: "the hold short marking ... on the runway, the one where plane stop before the take off roll"): where the
    // pilot holds lined up before its roll - the core's hold nodes, GP_HOLD_IN 110 m in from each end (25_airfield.js; kIn shortens it under 380 m,
    // mirrored here) - a hold-short bar across the strip between its side lines, 4 m ahead of the hold point: the solid pair on the side the
    // aeroplane waits, the dashed pair beyond it (ICAO pattern A: lines and gaps 15 cm, dashes 1 m). Its own little sheet: the strip's texture is
    // 1.8 px a metre along, too coarse for 15 cm lines
    try {
      const lenR = a.len, kIn = lenR < 300 ? Math.max(0.3, 0.25 * lenR / 110) : Math.min(1, (0.3 * lenR - 4) / 110), IN = 110 * kIn, AHEAD = 4;
      const D = 1.05, hw = a.wid / 2 - 1.6, CW = 512, CH = 64, cv = canvas(CW, CH), g = cv.getContext('2d'), R = rng(53), ppm = CH / D, ppx = CW / (2 * hw);
      g.clearRect(0, 0, CW, CH);
      const Y = '#c9a43a', lineAt = (y0, dash) => { for (let x = 0; x < CW; x += dash ? 2 * ppx : CW) { g.fillStyle = Y; g.fillRect(x, y0, dash ? ppx : CW, 0.15 * ppm); } };
      lineAt(0, false); lineAt(0.3 * ppm, false); lineAt(0.6 * ppm, true); lineAt(0.9 * ppm, true);          // canvas top = the waiting side
      g.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 900; k++) { g.fillStyle = 'rgba(0,0,0,' + (0.25 + R() * 0.5).toFixed(2) + ')'; g.fillRect(R() * CW, R() * CH, 1 + R() * 2, 1); }
      g.globalCompositeOperation = 'source-over';
      const tex = texOf(THREE, cv, 1, 1, aniso), hm = mat(tex, 2); hm.transparent = true;
      const c = Math.cos(a.hdg), sn = Math.sin(a.hdg);
      for (const T of [0, 1]) {                                                                         // T 0: from the -len/2 end, rolling toward +u; T 1 the other way
        const sg = T === 0 ? 1 : -1, u = sg * (-a.len / 2 + IN + AHEAD + D / 2);
        const m = sheet(THREE, a.x + u * c, a.z + u * sn, D / 2, hw, a.hdg + (T === 0 ? 0 : Math.PI), 0.02, hm); m.name = 'field:hold' + T; m.renderOrder = -65; root.add(m);
      }
    } catch (e) {}
    // WS-476 THE WATER (the user 22 Dec: "a simple blue surface and markers"): the Lab's water lane's body (20_world.js LABW: the lane's box with
    // its 20 m ends and 6 m sides, where waterH answers 0) as ONE flat sheet at the surface - a muted blue, a faint ripple drawn once and
    // repeated every 30 m, a darker band along its edge (the outer quad, drawn first in the same draw) - the field's own program (uGrid 2 =
    // texel x vertex colour): no program added, one draw. No reflection, no wave: the water the floats feel is flat on this field (no sea state)
    try {
      const sea = (world.aerodromes || []).find(w => w && w.kind === 'water' && Number.isFinite(w.len) && Number.isFinite(w.hdg));
      if (sea) {
        const N = 256, cv = canvas(N, N), g = cv.getContext('2d'), R = rng(61);
        g.fillStyle = '#4a7590'; g.fillRect(0, 0, N, N);
        for (let k = 0; k < 900; k++) { const x = R() * N, y = R() * N, l = 4 + R() * 18, lt = R() < 0.55;
          g.fillStyle = lt ? 'rgba(214,232,240,' + (0.05 + R() * 0.07).toFixed(3) + ')' : 'rgba(22,44,62,' + (0.05 + R() * 0.07).toFixed(3) + ')';
          for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) g.fillRect(x + dx, y + dy, l, 1 + R()); }
        const tex = texOf(THREE, cv, 1, 1, aniso), wm = mat(tex, 2);
        // LAB-WATER (the user 26 Dec, INTAKE 3: "the submerged part of the float must disappear under the Lab's water surface, phone and PC,
        // no extra pass"): the field's sheets write no depth (they lie on the ground in draw order); the water writes it, so what stands
        // below its surface - a float's keel, a hull - is hidden by it. Its own material, the same program (the threshold's mm, above)
        wm.depthWrite = true;
        const c = Math.cos(sea.hdg), sn = Math.sin(sea.hdg), hl = sea.len / 2 + 20, hw = sea.wid / 2 + 6, REP = 30, P = [], C = [], U = [], N3 = [], I = [];
        const quad = (l, w, k) => { const b = P.length / 3;
          for (const [u, v] of [[-l, -w], [l, -w], [l, w], [-l, w]]) { const x = sea.x + u * c - v * sn, z = sea.z + u * sn + v * c; P.push(x, 0.03, z); N3.push(0, 1, 0); C.push(k, k, k * 1.02); U.push(x / REP, z / REP); }
          I.push(b, b + 2, b + 1, b, b + 3, b + 2); };
        // WS-828 (a player's note 29 Dec, "flickering of the water lane", iPhone 16e, laptop preset, scale 0.5, no antialiasing): the dark band was a
        // WHOLE quad under the water quad, both at 0.03 in one draw - since LAB-WATER the sheet writes depth, and two triangles built from different
        // corners do not give one pixel bit-equal depths, so the band won here and there and the patches moved with the eye. The band is now a FRAME
        // round the water: its inner corners the water quad's own (the same sums, so the edges meet without a crack), nothing under the water.
        // ?labband=0 = before
        const BAND_OLD = typeof location !== 'undefined' && /[?&]labband=0(?:&|$)/.test(location.search || '');
        const ring = (l1, w1, l0, w0, k) => { const b = P.length / 3, S = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
          for (const L of [[l1, w1], [l0, w0]]) for (const [su, sv] of S) { const u = su * L[0], v = sv * L[1], x = sea.x + u * c - v * sn, z = sea.z + u * sn + v * c;
            P.push(x, 0.03, z); N3.push(0, 1, 0); C.push(k, k, k * 1.02); U.push(x / REP, z / REP); }
          for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; I.push(b + i, b + 4 + j, b + j, b + i, b + 4 + i, b + 4 + j); } };   // (the outer side, then the inner: quad's winding)
        if (BAND_OLD) quad(hl + 1.5, hw + 1.5, 0.62); else ring(hl + 1.5, hw + 1.5, hl - 3, hw - 3, 0.62);   // the dark edge band
        quad(hl - 3, hw - 3, 1.0);                                                                            // the water
        const wg = new THREE.BufferGeometry();
        wg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); wg.setAttribute('normal', new THREE.Float32BufferAttribute(N3, 3));
        wg.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); wg.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); wg.setIndex(I);
        const wmesh = new THREE.Mesh(wg, wm); wmesh.matrixAutoUpdate = false; wmesh.castShadow = wmesh.receiveShadow = false;
        wmesh.name = 'field:water'; wmesh.renderOrder = -78; root.add(wmesh);
      }
    } catch (e) { console.warn('field: the water lane', e && e.message); }
    // ---- the sky, the sun and the aeroplane's reflections (baked once, off this sky over this ground)
    const sky = skyMesh(THREE, 900); root.add(sky);
    const SUN = new THREE.Vector3(...LOOK.sunDir).normalize();
    const sun = new THREE.DirectionalLight(LOOK.sunHex, LOOK.sun); sun.position.copy(SUN).multiplyScalar(500); sun.castShadow = false;   // pre-ok: this field's own fixed day
    const hemi = new THREE.HemisphereLight(LOOK.skyHex, LOOK.groundHex, LOOK.hemi);                                                        // pre-ok: this field's own fixed day
    root.add(sun, hemi, sun.target);
    scene.fog = new THREE.Fog(new THREE.Color().setRGB(...LOOK.horizon), LOOK.fog[0], LOOK.fog[1]);
    scene.background = null;
    if (THREE.PMREMGenerator && renderer && renderer.setRenderTarget) try {
      const es = new THREE.Scene(), s2 = skyMesh(THREE, 20), gd = new THREE.Mesh(new THREE.CircleGeometry(19, 24).rotateX(-Math.PI / 2), MATLIB.make(THREE, 'basic', { color: LOOK.groundHex, fog: false }, 'sky / phone field / reflections ground'));   // pre-ok: this field's own fixed day (P stays 1: no night here)
      gd.position.y = -1.5; gd.renderOrder = -50; es.add(s2, gd);
      const pg = new THREE.PMREMGenerator(renderer), rt = pg.fromScene(es, 0, 0.1, 100);
      scene.environment = rt.texture; pg.dispose(); s2.geometry.dispose(); s2.material.dispose(); gd.geometry.dispose(); gd.material.dispose();
    } catch (e) { console.warn('field: the reflections', e && e.message); }
    scene.add(root);
    const cam = new THREE.Vector3();
    sky.onBeforeRender = (r, s, c) => { c.getWorldPosition(cam); sky.matrixWorld.makeTranslation(cam.x, cam.y, cam.z); sky.modelViewMatrix.multiplyMatrices(c.matrixWorldInverse, sky.matrixWorld); };
    const box0 = { x0: a.x - 2000, z0: a.z - 2000, size: 4000 };
    // the minimap's picture: the field from above, the strip on it
    let mini = null; try { mini = canvas(256, 256); const g = mini.getContext('2d'); g.fillStyle = '#7f8d55'; g.fillRect(0, 0, 256, 256); g.translate(128, 128); g.rotate(a.hdg); g.fillStyle = '#5d6062';
      g.fillRect(-a.len / 2 * 256 / 4000, -2, a.len * 256 / 4000, 4); } catch (e) { mini = null; }
    const none = () => null, idle = { phase: 'done', done: true, built: 0, near: 0 };
    return { field: true, scene, root, sun, hemi, SUN, SUN_SKY: SUN, KEY_SKY: SUN, skyDome: sky, worldUpdate: () => {}, relight: () => {}, visM: () => 30000, premises: null,
      minimap: mini, minimapBox: box0, setWindVis: () => {}, prewarm: () => idle, premisesPrewarm: () => idle, ringReady: () => true, ringStat: none, settleStat: () => ({}), treeSettled: () => Promise.resolve(),
      coverPlant: () => ({ built: 0, done: true, ms: 0 }), setShedDims: () => {}, setPlayerSheds: () => {}, playerSheds: () => [], setLampsPrep: () => {}, lampsWant: () => false, lampsArm: () => false,
      waterDrawY: none, overWaterDraw: () => false, lightSwitches: [], lightOn: () => true, setLight: none, setLights: none, claimed: () => new Set([sun, hemi, sky.material]), renderer };
  }
  return { on, build, LOOK };
})();
if (typeof window !== 'undefined') window.FIELD_VIEW = FIELD_VIEW;
