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
    const W = 256, H = 4096, c = canvas(W, H), g = c.getContext('2d'), py = H / a.len, px = W / a.wid;   // pixels a metre, along and across
    asphalt(g, W, H, 11, 36000);
    g.fillStyle = 'rgba(30,31,33,0.20)'; for (const y0 of [60 * py, H - 260 * py]) g.fillRect(W * 0.3, y0, W * 0.4, 200 * py);   // the tyres' dark at both touchdowns
    g.fillStyle = '#e6e6e0';
    g.fillRect(0.8 * px, 0, 0.6 * px, H); g.fillRect(W - 1.4 * px, 0, 0.6 * px, H);
    for (let m = 70; m < a.len - 70; m += 50) g.fillRect(W / 2 - 0.35 * px, m * py, 0.7 * px, 30 * py);
    const end = num => {                                        // drawn for the end at the top of the sheet, read by an eye arriving over it
      for (let i = 0; i < 8; i++) { const x = (2.6 + i * 1.7 + (i > 3 ? a.wid - 2 * 2.6 - 8 * 1.7 + 0.7 : 0)) * px; g.fillRect(x, 6 * py, 1.0 * px, 24 * py); }
      g.save(); g.translate(W / 2, 46 * py); g.rotate(Math.PI); g.scale(9 * px / 100, 18 * py / 100); g.font = 'bold 120px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(num, 0, 0); g.restore();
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
    const g = new THREE.SphereGeometry(r, 32, 24), p = g.attributes.position, C = new Float32Array(p.count * 3);
    const S = new THREE.Vector3(...LOOK.sunDir).normalize(), v = new THREE.Vector3(), mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize(); const h = Math.max(0, v.y);
      let c = h < 0.22 ? mix(LOOK.horizon, LOOK.mid, Math.pow(h / 0.22, 0.8)) : mix(LOOK.mid, LOOK.zenith, Math.pow((h - 0.22) / 0.78, 0.7));
      c = mix(c, LOOK.glow, 0.55 * Math.pow(Math.max(0, v.dot(S)), 14));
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
    const GU = { uBase: { value: GQ && GBASE !== GDEF ? new THREE.Color(GBASE[0], GBASE[1], GBASE[2]) : new THREE.Color().set('#96956e') /* the user's pick, 22 Dec */ }, uMinor: { value: 10 }, uMajor: { value: 100 }, uK10: { value: 0.71 }, uK100: { value: 0.57 }, uLW: { value: 1.2 }, uFade: { value: 2.08 }, uFog: { value: 1.3 } };   // the user's panel values, 22 Dec 00:40
    if (typeof window !== 'undefined') window.FIELD_GRID = GU;   // live look tool (?gridtune=1 panel)
    if (typeof document !== 'undefined' && /[?&]gridtune=1/.test(window.location.search || '')) setTimeout(() => {   // WS-456 look tool, dev only: pick the base and the lines live
      const box = document.createElement('div'); box.id = 'gridTune';
      box.style.cssText = 'position:fixed;left:12px;top:120px;z-index:99999;background:rgba(20,22,24,0.88);color:#eee;font:12px sans-serif;padding:10px 12px;border-radius:8px;width:230px;pointer-events:auto';
      const hex = '#' + GU.uBase.value.getHexString(THREE.SRGBColorSpace);
      const rows = [['uMinor', 'minor every (m)', 2, 50, 1], ['uMajor', 'major every (m)', 20, 500, 10], ['uK10', 'minor line shade', 0.2, 1, 0.01], ['uK100', 'major line shade', 0.1, 1, 0.01], ['uLW', 'line width (px)', 0.5, 4, 0.1], ['uFade', 'line fade distance', 0.13, 3, 0.01], ['uFog', 'fog distance x', 0.5, 4, 0.1]];
      box.innerHTML = '<b>ground grid</b><br><label>base <input id="gtBase" type="color" value="' + hex + '"></label> <span id="gtHex">' + hex + '</span>' +
        rows.map(([k, t, lo, hi, st]) => '<div style="margin-top:6px">' + t + ' <span id="gtv_' + k + '">' + GU[k].value + '</span><br><input id="gt_' + k + '" type="range" min="' + lo + '" max="' + hi + '" step="' + st + '" value="' + GU[k].value + '" style="width:100%"></div>').join('');
      document.body.appendChild(box);
      for (const ev of ['pointerdown', 'wheel', 'keydown']) box.addEventListener(ev, e => e.stopPropagation());
      box.querySelector('#gtBase').addEventListener('input', e => { GU.uBase.value.set(e.target.value); box.querySelector('#gtHex').textContent = e.target.value; });
      for (const [k] of rows) box.querySelector('#gt_' + k).addEventListener('input', e => { GU[k].value = +e.target.value; box.querySelector('#gtv_' + k).textContent = e.target.value; });
    }, 0);
    const held = (sh, m) => {
      sh.uniforms.uGrid = { value: m.userData.grid === 2 ? 2 : (m.userData.grid ? 1 : 0) }; for (const k in GU) sh.uniforms[k] = GU[k];
      sh.vertexShader = 'varying vec2 vGridXZ;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vGridXZ = ( modelMatrix * vec4( transformed, 1.0 ) ).xz;');
      sh.fragmentShader = 'uniform float uGrid, uMinor, uMajor, uK10, uK100, uLW, uFade, uFog;\nuniform vec3 uBase;\nvarying vec2 vGridXZ;\n' +
        'float fieldLine( vec2 p, float s ) { vec2 q = p / s, w = fwidth( q ); vec2 d = abs( fract( q - 0.5 ) - 0.5 ) / max( w, 1e-5 ); float l = 1.0 - min( min( d.x, d.y ) / uLW, 1.0 ); return l * ( 1.0 - smoothstep( 0.12, max( uFade, 0.13 ), max( w.x, w.y ) ) ); }\n' +
        sh.fragmentShader
        .replace('#include <map_fragment>', '#include <map_fragment>\n  if ( uGrid > 0.5 && uGrid < 1.5 ) { float g10 = fieldLine( vGridXZ, uMinor ), g100 = fieldLine( vGridXZ, uMajor ); diffuseColor.rgb = mix( mix( uBase, uBase * uK10, g10 ), uBase * uK100, g100 ); }')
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
    const strip = sheet(THREE, a.x, a.z, a.len / 2, a.wid / 2, a.hdg, 0, mat(texOf(THREE, runwayTex(a, nums), 1, 1, aniso))); strip.name = 'field:runway'; strip.renderOrder = -70;
    const pc = canvas(128, 128); asphalt(pc.getContext('2d'), 128, 128, 5, 2600);
    const plain = mat(texOf(THREE, pc, 1, 1, aniso));
    const box = (b, name) => { const hx = (b.x1 - b.x0) / 2, hz = (b.z1 - b.z0) / 2, m = sheet(THREE, b.x0 + hx, b.z0 + hz, hx, hz, 0, 0, plain, [hz / 3, hx / 3]); m.name = name; m.renderOrder = -80; root.add(m); };
    if (site && site.apron) box(site.apron, 'field:apron');
    if (site && site.taxiway) box(site.taxiway, 'field:taxiway');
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
      const uniq = [...new Set(labels)], CW = 160, CH = 96, atlas = canvas(CW * (uniq.length + 1), CH), ag = atlas.getContext('2d');
      ag.fillStyle = '#ffffff'; ag.fillRect(0, 0, CW, CH);                                   // cell 0: plain white (the solids' colour is their vertex colour)
      ag.textAlign = 'center'; ag.textBaseline = 'middle'; ag.font = 'bold 78px Arial, sans-serif';
      uniq.forEach((n, k) => { const x0 = CW * (k + 1); ag.fillStyle = '#1c1c1c'; ag.fillRect(x0, 0, CW, CH); ag.fillStyle = '#dcdad0'; ag.fillText(String(n), x0 + CW / 2, CH / 2 + 4); });
      const AW = atlas.width, WT = [[0.5 * CW / AW, 0.5], [0.5 * CW / AW, 0.5], [0.5 * CW / AW, 0.5], [0.5 * CW / AW, 0.5]];
      const cell = n => { const k = uniq.indexOf(n) + 1, u0 = (k * CW + 4) / AW, u1 = ((k + 1) * CW - 4) / AW; return [[u1, 0.04], [u0, 0.04], [u0, 0.96], [u1, 0.96]]; };   // bottom-right, bottom-left, top-left, top-right
      const boxAt = (u, v, du, dv, y0, y1, k, fm, fp) => {   // a solid along (u) and across (v) the strip, y0..y1, colour k; fm / fp = the number on the face toward -u / +u
        const W = (uu, vv) => [a.x + uu * c - vv * sn, a.z + uu * sn + vv * c];
        const q = [[u - du, v - dv], [u + du, v - dv], [u + du, v + dv], [u - du, v + dv]].map(([uu, vv]) => W(uu, vv));
        const quad = (p0, p1, p2, p3, sh, uv, kk) => { const kc = kk || k, t = uv || WT, pts = [p0, p1, p2, p3]; for (const j of [0, 1, 2, 0, 2, 3]) { const p = pts[j]; P.push(p[0], p[1], p[2]); N.push(0, 1, 0); C.push(kc.r * sh, kc.g * sh, kc.b * sh); U.push(t[j][0], t[j][1]); } };
        const lo = q.map(([x, z]) => [x, y0, z]), hi = q.map(([x, z]) => [x, y1, z]), WHITE = { r: 1, g: 1, b: 1 };
        quad(hi[0], hi[3], hi[2], hi[1], SH.top);
        quad(lo[0], lo[1], hi[1], hi[0], SH.nz); quad(lo[2], lo[3], hi[3], hi[2], SH.pz);
        quad(lo[1], lo[2], hi[2], hi[1], fp != null ? 1 : SH.px, fp != null ? cell(fp) : null, fp != null ? WHITE : null);    // the face toward +u (read rolling -u)
        quad(lo[3], lo[0], hi[0], hi[3], fm != null ? 1 : SH.nx, fm != null ? cell(fm) : null, fm != null ? WHITE : null);    // the face toward -u (read rolling +u)
      };
      const OR = col('#b8693a'), WH = col('#d6d3c8'), DK = col('#2a2a2a');
      let i = 0;
      for (let m = -a.len / 2; m <= a.len / 2 + 0.01; m += 50, i++) for (const side of [-1, 1]) boxAt(m, side * (a.wid / 2 + 2.5), 0.35, 0.35, 0, 0.55, i % 2 ? WH : OR);
      for (let m = -a.len / 2 + 100; m < a.len / 2 - 1; m += 100) for (const side of [-1, 1]) {
        const v = side * (a.wid / 2 + 9);
        boxAt(m, v, 0.08, 0.08, 0, 1.0, DK);                                                              // the post
        boxAt(m, v, 0.1, 1.0, 1.0, 2.2, DK, Math.round((a.len / 2 - m) / 100), Math.round((m + a.len / 2) / 100));   // the board: what is left either way
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
      const at = texOf(THREE, atlas, 1, 1, aniso); at.wrapS = at.wrapT = THREE.ClampToEdgeWrapping;
      const mm = mat(at, 2); mm.depthWrite = true;
      const marks = new THREE.Mesh(g, mm); marks.name = 'field:markers'; marks.renderOrder = -60; root.add(marks);
    }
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
