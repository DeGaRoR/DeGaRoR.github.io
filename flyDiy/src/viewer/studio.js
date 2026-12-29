// studio.js - THE BLACK STUDIO (G3726, PHONE-GARAGE; the user, 25 Oct 2026: "no garage at all, just dark studio as we
// had said ... Everything feels laggy as it is, including dragging the controls, scrolling through them, or rotating the
// plane, so I think we should just sacrifice the garage altogether" - the M2 ruling of MOBILE-GARAGE, 4 Oct: "the
// aeroplane in a pool of light on black, key / fill / rim without shadow maps, a procedural studio PMREM, nothing else").
//
// window.STUDIO.build(THREE, renderer, scene, y) dresses `scene` (app.js's hangarScene, the room the shed would have
// stood in) and returns { group, setY(y), dispose() }:
//   - THE BLACK: scene.background a near-black of the garage's own warm ink (the --ed-board family), no fog;
//   - THE LIGHT: three DirectionalLights, no shadow maps - a warm key high at the front left, a cool fill low at the
//     right, a rim from behind - and a faint hemisphere so a face turned from all three is dark, not void;
//   - THE POOL: one transparent quad on the floor, a radial fall-off drawn once into a 128 px canvas - the ground the
//     aeroplane stands on, without a floor to light;
//   - THE REFLECTIONS: one PMREM of a tiny scene (a dark dome and three soft boxes where the lights are), baked once at
//     build - the metals catch the boxes as a studio's would. Nothing is rendered again after the build.
//   - THE FILL (PHONE-1b; the user 2 Nov on the S20: "The studio environment needs some subtle light from the back, or a
//     global ambient one (but leaving the black background). The back of the wings for example is pitch black"): the
//     same four lights and the same bake, other numbers (LOOKS.fill) - the hemisphere's ground lifted to the pool's warm
//     floor, the rim moved behind and above the tail (the stand's nose is -x), and a dim floor disc under the dome so the
//     undersides catch a bounce. No light added, none re-keyed: uniforms and the one bake, the background untouched.
//     handle.look(L) re-dresses a standing studio with another look (the before/after stills; a tuning hand).
// The shed is never built where the studio stands (app.js getHangar asks PROFILE room 'studio'): no room, no moods, no
// shadow cache, no glass pass, no mobile kit - the frame is the aeroplane's own draws.
var STUDIO = (function () {
  'use strict';
  const BG = 0x0d0c0b, EXPOSURE = 1.0;
  // WS-052: the panes' own reflections' grey dome (linear) while the studio stands (build, below). The ladder 0 / 0.1 / 0.25 /
  // 0.5 on the box's card, 29 Nov (the Cub and the DC-3, D:/Dev/flydiy-notes/evidence/mobile-loop-2026-11-29/glass2): 0.25
  // a hint, 0.5 the first that reads as glass with the pilot still seen through it
  const GLASS_DOME = 0.5;
  // the numbers: v1 = G3726's (25 Oct), fill = PHONE-1b's (the default). hemi [sky, ground, intensity]; rim [x, y, z,
  // intensity]; dome the env's colour; floor the env floor disc's level (0 = none); rimBox the rim's soft strip in the env
  const LOOKS = {
    v1:   { hemi: [0x48433c, 0x0c0b0a, 0.5], rim: [2, 5, -7, 1.7], dome: 0x14120f, floor: 0, rimBox: [3, 6, -12] },
    fill: { hemi: [0x57514a, 0x3a352e, 0.9], rim: [7, 6, -3.5, 1.5], dome: 0x1b1915, floor: 0.16, rimBox: [12, 7, -5] },
  };
  function poolTexture(THREE) {
    const D = typeof document !== 'undefined' ? document : null;
    if (!D || !D.createElement || !THREE.CanvasTexture) return null;
    const c = D.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext && c.getContext('2d');
    if (!g) return null;
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(232,222,206,0.30)');
    r.addColorStop(0.45, 'rgba(200,190,176,0.14)');
    r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  // the reflections: a dark dome, three soft boxes, one PMREM (null when the renderer cannot)
  function bakeEnv(THREE, renderer, L) {
    if (!THREE.PMREMGenerator || !renderer || !renderer.setRenderTarget) return null;
    if (typeof window !== 'undefined' && window.PROFILE && window.PROFILE.flight) return null;   // WS-391: the phone's flight page never shows its studio
    const es = new THREE.Scene(), geos = [], mats = [];
    const mk = (geo, color, side) => { const m = (typeof MATLIB !== 'undefined' ? MATLIB : require('./matlib.js')).make(THREE, 'basic', { color, side: side || THREE.FrontSide }, 'garage / studio / reflection boxes'); geos.push(geo); mats.push(m); return new THREE.Mesh(geo, m); };
    es.add(mk(new THREE.SphereGeometry(20, 16, 8), L.dome, THREE.BackSide));
    if (L.floor > 0) {   // the floor's bounce: a dim disc under the aeroplane, seen by the undersides
      const fl = mk(new THREE.CircleGeometry ? new THREE.CircleGeometry(14, 24) : new THREE.PlaneGeometry(24, 24), new THREE.Color(L.floor, L.floor * 0.93, L.floor * 0.84), THREE.DoubleSide);
      fl.rotation.x = -Math.PI / 2; fl.position.y = -3; es.add(fl);
    }
    const box = (w, h, x, y, z, k) => { const b = mk(new THREE.PlaneGeometry(w, h), new THREE.Color(k, k, k), THREE.DoubleSide); b.position.set(x, y, z); b.lookAt(0, 0, 0); es.add(b); };
    box(8, 5, -8, 10, 7, 3.2);    // the key's soft box
    box(6, 3, 10, 3, 6, 1.1);     // the fill's
    box(10, 2, L.rimBox[0], L.rimBox[1], L.rimBox[2], 2.0);   // the rim's strip
    let rt = null;
    try { const pm = new THREE.PMREMGenerator(renderer); rt = pm.fromScene(es, 0.04); pm.dispose(); }
    catch (e) { if (typeof console !== 'undefined') console.warn('studio: no reflections -', e && e.message); }
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
    return rt;
  }
  function build(THREE, renderer, scene, y) {
    // the gates' stub THREE has none of these: no studio, quietly (as genHangarSupported keeps the shed unbuilt)
    if (!THREE || !THREE.Group || !THREE.DirectionalLight || !THREE.HemisphereLight || !THREE.Color || !THREE.Mesh || !THREE.PlaneGeometry) return null;
    const group = new THREE.Group(); group.name = 'studio';
    const key = new THREE.DirectionalLight(0xfff1de, 2.8); key.position.set(-5, 8, 4);
    const fill = new THREE.DirectionalLight(0xdbe4f0, 0.8); fill.position.set(6, 2.5, 4.5);
    const rim = new THREE.DirectionalLight(0xffffff, 1.7);
    for (const L of [key, fill, rim]) { L.castShadow = false; L.name = 'studio:' + (L === key ? 'key' : L === fill ? 'fill' : 'rim'); group.add(L); group.add(L.target); }
    const hemi = new THREE.HemisphereLight(0x48433c, 0x0c0b0a, 0.5); hemi.name = 'studio:hemi'; group.add(hemi);
    // the look's numbers on the standing lights (uniforms) and its env baked
    let rt = null, cur = null, grt = null;
    // WS-052: the panes' own reflections - the look's soft boxes in a GREY dome (gd, linear; 0 = none: the room's, as before)
    const AS = typeof AEROSKIN !== 'undefined' ? AEROSKIN : (typeof window !== 'undefined' ? window.AEROSKIN : null);
    let gd = GLASS_DOME;
    try { const m = /[?&]studioglass=([0-9.]+)(&|$)/.exec((typeof location !== 'undefined' && location.search) || ''); if (m) gd = +m[1]; } catch (e) {}
    function look(L) {
      cur = L;
      hemi.color.setHex(L.hemi[0]); hemi.groundColor.setHex(L.hemi[1]); hemi.intensity = L.hemi[2];
      rim.position.set(L.rim[0], L.rim[1], L.rim[2]); rim.intensity = L.rim[3];
      const nrt = bakeEnv(THREE, renderer, L);
      if (nrt) { scene.environment = nrt.texture; if (rt) rt.dispose(); rt = nrt; STUDIO.bakes++; }
      if (gd > 0 && AS && AS.aeroSetGlassRoom) {
        const g = bakeEnv(THREE, renderer, Object.assign({}, L, { dome: new THREE.Color(gd, gd * 0.97, gd * 0.93) }));
        if (g) { AS.aeroSetGlassRoom(1, g.texture, scene); if (grt) grt.dispose(); grt = g; }
      }
    }
    const tex = poolTexture(THREE);
    // WS-832: THE 2D WITNESS (the S20 session): does a phone's browser, putting the page away, clear the 2D canvases the pool and the
    // skins are drawn in? The pool's canvas counts its 2D context's losses and returns, and c2d() reads its centre (alpha ~76 drawn,
    // 0 cleared) - called on the way back only (flight_recorder.js's away rows, app.js's mark before welcome.js's reload)
    const pc = tex && tex.image;
    if (pc && pc.addEventListener) { pc.addEventListener('contextlost', () => { STUDIO.c2dLost++; }); pc.addEventListener('contextrestored', () => { STUDIO.c2dBack++; }); }
    STUDIO.c2d = () => { try { const g = pc && pc.getContext('2d'); if (!g) return null; const a = g.getImageData(64, 64, 1, 1).data[3];
      return { lost: typeof g.isContextLost === 'function' ? g.isContextLost() : null, alpha: a, blank: a === 0, losses: STUDIO.c2dLost, back: STUDIO.c2dBack }; }
      catch (e) { return { err: String(e && e.message || e).slice(0, 80) }; } };
    const poolMat = (typeof MATLIB !== 'undefined' ? MATLIB : require('./matlib.js')).make(THREE, 'basic', { color: 0xffffff, map: tex, transparent: true, depthWrite: false }, 'garage / studio / floor pool');
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), poolMat);
    pool.rotation.x = -Math.PI / 2; pool.position.y = 0.002; pool.name = 'studio:pool'; pool.renderOrder = -1;
    const floor = new THREE.Group(); floor.add(pool); floor.position.y = y || 0; group.add(floor);
    scene.add(group);
    const was = { bg: scene.background, fog: scene.fog, env: scene.environment };
    scene.background = new THREE.Color(BG);
    scene.fog = null;
    look(LOOKS.fill);
    // WS-051 (MOBILE-LOOP, 28 Nov 2026): A RESTORED CONTEXT GETS ITS REFLECTIONS BAKED AGAIN. On a phone a tab switch can
    // lose the WebGL context; three restores its state and re-uploads what it still holds the bytes of, but a render
    // target's pixels are gone - this env (one PMREM, baked once) came back empty, and every metal panel and every pane
    // of glass, which the studio lights through these reflections, went black until a manual reload (the user's S20).
    // The restore bakes the standing look again, after three has re-initialised (the next task).
    const cv = renderer && renderer.domElement;
    const onRestore = () => { setTimeout(() => { try { if (cur) look(cur); STUDIO.restores++; } catch (e) { if (typeof console !== 'undefined') console.warn('studio: the restore did not re-bake -', e && e.message); } }, 0); };
    if (cv && cv.addEventListener) cv.addEventListener('webglcontextrestored', onRestore);
    STUDIO.last = scene;   // (the scene the studio stands in: GATE CTXRESTORE reads its environment)
    // WS-052 (MOBILE-LOOP 2, 29 Nov 2026): THE GLASS SHOWS IN THE STUDIO. The user: "Glass is barely visible when using the
    // phone interface". A pane is seen by what it mirrors and what it darkens; on this black there is nothing behind to
    // darken and only the dark dome to mirror. So the panes (alone - the metals keep the PHONE-1b look) mirror their own
    // bake, a grey dome of GLASS_DOME (look(), above; aeroskin.js aeroSetGlassRoom); ?studioglass=<grey> tries another,
    // ?studioglass=0 the look before
    STUDIO.glassDome = grt ? gd : 0;
    return {
      group, EXPOSURE,
      look(L) { look(typeof L === 'string' ? LOOKS[L] : L); },
      setY(v) { floor.position.y = v || 0; },
      dispose() {
        if (cv && cv.removeEventListener) cv.removeEventListener('webglcontextrestored', onRestore);
        if (grt) { if (AS && AS.aeroSetGlassRoom) AS.aeroSetGlassRoom(1, null, scene); grt.dispose(); grt = null; }
        scene.remove(group);
        pool.geometry.dispose(); poolMat.dispose(); if (tex) tex.dispose();
        if (rt) { if (scene.environment === rt.texture) scene.environment = was.env || null; rt.dispose(); }
        scene.background = was.bg || null; scene.fog = was.fog || null;
      },
    };
  }
  return { build, BG, EXPOSURE, LOOKS, GLASS_DOME, restores: 0, bakes: 0, last: null, glassDome: 0, c2dLost: 0, c2dBack: 0, c2d: () => null };
})();
if (typeof window !== 'undefined') window.STUDIO = STUDIO;
