#!/usr/bin/env node
// WATER CHECK — GATE WATER (H6, G460): the one water material, headless.
//
// What a headless node can hold about a shader:
//   1. PARITY — the felt band the GPU evaluates is world.waterH(x, z, t), the
//      function the floats are pushed by (ruling ap). water.js ships its
//      Gerstner GLSL in a scalar subset and TRANSPILES that exact string to
//      the JS the buoys and the bench read (gerstnerFromGLSL); this gate holds
//      that JS against waterH at 3000 random (x, z, t) to 1e-9, at t up to
//      1e5 s (the reduced phases), on the analytic world's own trains. And one
//      GOLDEN: the FNV of what setWind([3, 0, 4]) draws, the climate session's
//      recipe verbatim, so the two gates pin one number (see the rule for the
//      edge it has - re-pin it in the same commit as any change to seaFrom).
//   2. THE RULES — one hook in water.js, ATMO.inject its first line, nothing
//      per body interpolated into the GLSL (the cache key is the hook's
//      source); the uniform arrays hold 8 trains and seaFrom never makes more;
//      render_world.js no longer lifts the patch on the CPU, no longer sinks
//      the far plane 0.4 m, no longer keeps its own clock; build.js lists
//      water.js before render_world.js; the solver publishes t.
//   3. THE LAWS — the presets finite and a row per body; the slope variance
//      monotone in the footprint and in the wind, inside Cox-Munk's bounds;
//      the roughness inside [three's floor, 1].
//   4. THE TILE — periodic to the byte (the bake is a sum of integer waves),
//      a zero-mean slope, deterministic, no NaN.
//   6. THE SPRAY (H7.1) — spray.js loads, its kinds' laws are sane, the sprite
//      shader carries the log-depth / tone-mapping chunks, app.js draws through it.
//   5. THE FIELD (H7) — the interaction field's step is stable (CFL), damped,
//      rimmed; a stamp displaces h and h_prev together; the derive/decode pair
//      agree; app.js emits press/ring/foam from the hydro and steps the field.
//
// node tools/_water_check.js [--verbose]
'use strict';
const fs = require('fs');
const path = require('path');
const VERB = process.argv.includes('--verbose');
let fails = 0;
const verdict = (ok, line) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + line); };
const f = (v, n = 3) => (typeof v === 'number' && Number.isFinite(v)) ? v.toFixed(n) : String(v);
const src = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

const W = require('../src/viewer/water.js');
const CORE = require('./flight_core.js');

// ---- 1. PARITY --------------------------------------------------------------
console.log('1. PARITY - the shipped GLSL against world.waterH');
{
  const world = CORE.makeWorld(0);
  verdict(typeof world.setSea === 'function' && world.sea, 'the world exports sea / setSea');
  world.setSea({ A: 0.4, L: 12, dir: 0.7 });
  const S = world.sea;
  verdict(S.W.length >= 2 && S.W.length <= W.NTR, `setSea made ${S.W.length} trains (the uniform array holds ${W.NTR})`);
  // waterH answers 0 (the still level) without t on the sea: the gate needs a sea point
  // the SEA lane (20_world.js: x 0, z 2000, 1.5 km of open sea) first, a seeded search after it - never Math.random (a red once in four runs)
  let sea = world.waterH(0, 2000) === 0 ? [0, 2000] : null;
  let seed0 = 777; const rnd0 = () => { seed0 = (seed0 * 1664525 + 1013904223) >>> 0; return seed0 / 4294967296; };
  for (let i = 0; i < 4000 && !sea; i++) { const x = (rnd0() - 0.5) * 6000, z = (rnd0() - 0.5) * 6000; if (world.waterH(x, z) === 0) sea = [x, z]; }
  verdict(!!sea, 'a sea point found on the analytic world');
  let seed = 12345; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  let dmax = 0, n = 0, dmaxT = 0;
  for (let i = 0; i < 3000 && sea; i++) {
    const x = sea[0] + (rnd() - 0.5) * 400, z = sea[1] + (rnd() - 0.5) * 400, t = rnd() * 1e5;
    if (world.waterH(x, z) !== 0) continue;
    const a = world.waterH(x, z, t), b = W.gerstnerJS(x, z, t, S.W);
    const d = Math.abs(a - b); if (d > dmax) { dmax = d; dmaxT = t; } n++;
  }
  verdict(n > 2000 && dmax < 1e-9, `${n} samples, t up to 1e5 s: max |waterH - gerstnerJS| = ${dmax.toExponential(2)} m (at t ${f(dmaxT, 0)})`);
  // the mirror is the transpiled shader text, not a hand copy
  let fromGLSL = null; try { fromGLSL = W.gerstnerFromGLSL(W.GLSL.gerstner); } catch (e) { fromGLSL = null; }
  verdict(typeof fromGLSL === 'function', 'the Gerstner GLSL stays inside the transpiler\'s subset');
  verdict(/float wGerstnerH\(float x, float z\)/.test(W.GLSL.gerstner) && /uWTrA\[i\]\.z/.test(W.GLSL.gerstner), 'the GLSL is the reduced-phase form (cos(k d - phase), phase = mod(om t - ph, 2 pi))');
  // the same string is what the hook splices (no second copy of the felt band)
  const hookSrc = W.hook.toString();
  verdict(/GLSL_GERSTNER/.test(hookSrc) && (src('src/viewer/water.js').match(/float wGerstnerH\(/g) || []).length === 1, 'one wGerstnerH in water.js, spliced into both stages from the one string');
  // the sim clock
  // the sim clock (the solver is built by app.js; the getter is held by its source)
  verdict(/get t\(\) \{ return simT; \}/.test(src('src/core/30_solver.js')), '30_solver.js publishes its clock (get t)');
  // G1100 (POSE-SMOOTH): the solver's clock after the step - and, where the pose is drawn between the last two steps, the
  // drawn pose's time (the worker's view's drawnT; inline, sim.t less the drawn pose's share of the last 60th)
  { const a = src('src/viewer/app.js');
    verdict(/WATER\.setTime\(sw && sw\.drawnT != null \? sw\.drawnT : sim\.t\)/.test(a) && /WATER\.setTime\(sim\.t - \(1 - POSE_LERP\.alpha\) \* simRate \/ 60\)/.test(a),
      'app.js hands the solver\'s clock to WATER.setTime after the step (sim.t, or the drawn pose\'s time: G1100)'); }
  // 0 wind: no trains, the JS mirror answers 0
  verdict(W.gerstnerJS(10, 20, 5, []) === 0, 'no trains: 0');
  // THE FELT BAND (G460.6): the floats feel the trains of L >= 0.45 L, the short wind sea is a slope only
  { const nf = S.W.filter(w => w.felt).length, ns = S.W.filter(w => !w.felt).length;
    verdict(nf === 8 && ns === 24 && S.W.every(w => w.felt === (2 * Math.PI / w.k >= 0.75 * S.L - 1e-9)), `the felt band: ${nf} trains felt (the swell band, L >= 0.75 L), ${ns} drawn as slope only`);
    const t = 3.3, x = sea[0] + 7, z = sea[1] - 4; let all = 0; for (const w of S.W) all += w.A * Math.cos(w.k * (w.dx * x + w.dz * z) - w.om * t + w.ph);
    verdict(Math.abs(all - world.waterH(x, z, t)) > 1e-4, 'waterH is the felt band, not the sum of all 32 (the two differ)');
    world.setSea({ A: 0.4, L: 12, dir: 0.7, n: 2 }); verdict(world.sea.W.every(w => w.felt), 'the two-train sea is felt whole'); world.setSea({ A: 0.4, L: 12, dir: 0.7 }); }
  // THE GOLDEN (G460.11.10, placed at the climate session's request after their K0 - G504 - moved the wind
  // field under seaFrom without touching a line of its arithmetic): one hash of what a named wind DRAWS, so
  // that a future session cannot quietly re-decide the sea the floats are pushed by. GATE CLIMATE 12 holds
  // the band's SHAPE (8 felt of 32 at every wind from 2 to 25 m/s); this holds its NUMBERS, and the two are
  // complementary. The recipe is theirs verbatim so the two gates quote one value: FNV-1a 32-bit over
  // JSON.stringify of the RAW train array - full double precision, every key in its own insertion order,
  // `felt` as a real boolean. THE SHARP EDGE, and it is why this comment is long: hashing the stringified
  // OBJECTS makes the golden sensitive to ADDING A KEY to a train, not only to changing a number. Give a
  // train a new field and this goes red although the water is identical. That is a useful tripwire and a
  // confusing one at two in the morning - so, as on their side: pinned from the unchanged seaFrom, and
  // RE-PINNED IN THE SAME COMMIT as any intentional change to it, never in a commit of its own.
  { const gw = CORE.makeWorld(0); gw.setWind({ base: [3, 0, 4] });
    const fnvStr = str => { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16).padStart(8, '0'); };
    const got = fnvStr(JSON.stringify(gw.sea.W));
    verdict(got === '63eccad3', `the golden: setWind([3,0,4]) draws ${gw.sea.W.length} trains, A ${f(gw.sea.A, 4)} L ${f(gw.sea.L, 3)}, FNV ${got} (pinned 63eccad3)`); }
}

// ---- 2. THE RULES -----------------------------------------------------------
console.log('\n2. THE RULES');
{
  const w = src('src/viewer/water.js'), rw = src('src/viewer/render_world.js');
  const hooks = (w.match(/onBeforeCompile\s*=/g) || []).length;
  verdict(hooks === 1, `one onBeforeCompile assignment in water.js (${hooks})`);
  const body = W.hook.toString();
  verdict(/^\s*function hook\(sh\) \{\s*if \(typeof ATMO !== 'undefined'\) ATMO\.inject\(sh\);/.test(body), 'ATMO.inject(sh) is the hook\'s first statement');
  verdict(!/\$\{/.test(body), 'nothing interpolated into the hook\'s GLSL (the cache key is the hook\'s source)');
  verdict(/uniform vec4 uWTrA\[32\]/.test(W.GLSL.frag) && W.NTR === 32, 'the uniform arrays hold 32 trains');
  // seaFrom at a gale never exceeds the array
  const world = CORE.makeWorld(0); world.setWind({ base: [30, 0, 0] });
  verdict(world.sea.W.length <= W.NTR, `seaFrom at 30 m/s: ${world.sea.W.length} trains <= ${W.NTR}`);
  verdict(!/pa\.setY\(i, waves \? world\.waterH[^\n]*\n(?![^\n]*else)/.test(rw) || /if \(WSH\) WSH\.setNear/.test(rw), 'render_world.js lifts the patch on the GPU (the CPU loop is the no-shader path only)');
  // (G1563, REVIEW B25: the stock tier's -0.4 is gone too - the floats ride waterH = 0 on every tier; without the shader the
  // plane steps under the wavy patch's troughs only while the patch is up)
  verdict(/seaPlaneY = 0\.0;/.test(rw) && !/WSH \? 0\.0 : -0\.4/.test(rw) && /water\.position\.y = seaPlaneY - reach/.test(rw),
    'the far plane is at the level on every tier (the stock tier steps under the wavy patch only while it is up)');
  verdict(/const seaTime = \(\) => WSH \? WSH\.time\(\) : seaT/.test(rw), 'the buoys and the patch read the shader\'s clock (the solver\'s)');
  verdict(/WSH\.make\(THREE\)/.test(rw) && /wtag\(farGeo, 0, false\)/.test(rw) && /wtag\(seaGeo, 0, true\)/.test(rw) && /wtag\(g, 1, false\)/.test(rw), 'the sea, the patch and the lakes take the one material with their body attribute');
  verdict(/WATER\.setSDF\(gU\.uGPackA\.value, gU\.uGGrid\.value\)/.test(rw), 'the coast and lake fields reach the water');
  verdict(/WATER\.setWind\(mag/.test(rw), 'the wind reaches the water (setWindVis)');
  const b = src('tools/build.js'); const iw = b.indexOf("'water.js'"), ir = b.indexOf("'render_world.js'");
  verdict(iw > 0 && ir > iw, 'build.js lists water.js before render_world.js');
  const dev = fs.existsSync(path.join(__dirname, '..', 'dev.html')) ? src('dev.html') : '';
  verdict(!dev || /water\.js/.test(dev), 'dev.html carries water.js');
  // the samplers the hook declares: the detail tile, the fields, the interaction slot, the mirror, the shelter - no more
  // (BAY-MIRROR, 2026-11-03: + uWCalm, the sea's shelter - 100 m cells, so it could not ride the 10 m ground pack whose four
  // channels are all taken; the program's units are counted off the GL program by tools/perf/bay_stage.js, G424's rule)
  const samplers = (W.GLSL.frag.replace(/#ifdef W_HULL[\s\S]*?#endif/g, '').match(/sampler2D\s+\w+/g) || []).map(s => s.split(/\s+/)[1]);   // (G2831: the hull's sampler only under #ifdef W_HULL - counted by its own row)
  verdict(samplers.length === 5 && samplers.includes('uWDetail') && samplers.includes('uWSdf') && samplers.includes('uWInter') && samplers.includes('uWMirror') && samplers.includes('uWCalm'), `five samplers of its own: ${samplers.join(', ')}`);
  verdict(typeof W.setInteraction === 'function' && /uWInterBox/.test(W.GLSL.frag), 'the interaction slot (setInteraction) exists and the shader reads it');
}

// ---- 3. THE LAWS ------------------------------------------------------------
console.log('\n3. THE LAWS');
{
  for (const k of W.BODIES) {
    const p = W.PRESETS[k];
    const ok = p && [p.abs[0], p.abs[1], p.abs[2], p.opa, p.sct[0], p.sct[1], p.sct[2], p.wave, p.detail, p.foam, p.depth].every(v => Number.isFinite(v)) && p.abs.every(v => v > 0) && p.opa > 0;
    verdict(ok, `preset ${k}: abs ${p.abs.map(v => f(v, 2)).join('/')} opa ${f(p.opa, 2)} sct ${p.sct.map(v => f(v, 3)).join('/')} wave ${p.wave} detail ${p.detail} depth ${p.depth} m`);
  }
  // THE OPTICS (G460.11): the colours come from the constituents (Morel-Prieur), never painted - pure water is
  // blue, CDOM browns it, chlorophyll greens it, sediment whitens it; the sea is dark (upwelling under 2 %), a
  // muskeg lake near-black, and the sea's blue is not above its green (a lagoon's is)
  { const o = k => W.bodyOptics(k);
    const clear = o({ cdom: 0.01, chl: 0.1, sed: 0.05 }), bog = o({ cdom: 3, chl: 2, sed: 0.3 }), bloom = o({ cdom: 0.1, chl: 10, sed: 0.5 }), silt = o({ cdom: 0.2, chl: 0.5, sed: 20 });
    verdict(clear.sct[2] > clear.sct[1] && clear.sct[1] > clear.sct[0], `clear water is blue (${clear.sct.map(v => f(v, 4)).join('/')})`);
    verdict(bog.sct[2] < clear.sct[2] * 0.1 && Math.max(...bog.sct) < 0.004, `a muskeg lake is near-black (${bog.sct.map(v => f(v, 4)).join('/')})`);
    verdict(bloom.sct[1] > bloom.sct[2] && bloom.sct[1] > bloom.sct[0], `a bloom is green (${bloom.sct.map(v => f(v, 4)).join('/')})`);
    verdict(Math.min(...silt.sct) > 0.05, `a silted river is milky (${silt.sct.map(v => f(v, 4)).join('/')})`);
    const sea = W.PRESETS.sea; verdict(sea.sct[1] >= sea.sct[2] * 0.95 && Math.max(...sea.sct) < 0.02, `the sea upwells under 2 %, green over blue - no lagoon (${sea.sct.map(v => f(v, 4)).join('/')})`);
    verdict(W.WATER_TYPES && ['sea', 'lake', 'river', 'premises'].every(k => W.WATER_TYPES[k] && ['cdom', 'chl', 'sed'].every(q => Number.isFinite(W.WATER_TYPES[k][q]))), 'every body is three constituents (cdom, chl, sed)'); }
  // THE MIRROR (G460.11): the shader reads the capture where the point projects, keeps the probe's sky where the
  // capture is empty; the pass hides the water's own material, reuses the shadow maps, restores the target
  { verdict(/uniform sampler2D uWMirror; uniform mat4 uWMirrorVP;/.test(W.GLSL.frag) && /vec3 mcol = mr\.rgb \/ max\(mr\.a, 0\.02\);/.test(src('src/viewer/water.js')) && /iblRadiance = mix\(iblRadiance, mcol, mmask \* edge \* mPlane \* uWMirror4\.x\);/.test(src('src/viewer/water.js')), 'the mirror replaces the IBL only where the capture has something, its colour un-premultiplied (alphaToCoverage resolves to a partial alpha)');
  verdict((/samples: 2,/.test(src('src/viewer/water.js')) || (/const smp = RG \? MIR\.ringSamples : 2;/.test(src('src/viewer/water.js')) && /samples: smp,/.test(src('src/viewer/water.js')))) && /depthTexture: THREE\.DepthTexture \? new THREE\.DepthTexture\(w, h, [^)]*THREE\.UnsignedInt248Type\)/.test(src('src/viewer/water.js')), "the capture is multisampled (its depth texture a resolve: the clouds' composite samples it while drawing into it)");
    const w = src('src/viewer/water.js'), mp = w.slice(w.indexOf('function mirrorRender('), w.indexOf('function mirrorOff('));
    verdict(/mat\.visible = false/.test(mp) && /renderer\.shadowMap\.autoUpdate = false/.test(mp) && /renderer\.setRenderTarget\(prevT\)/.test(mp) && /scene\.background = null/.test(mp), 'the capture hides the water, reuses the shadow maps, restores the target and the background');
    // THE SKY IS IN THE CAPTURE (G460.11.3): without it the clear sky was alpha 0 and the water took the PROBE's sky
    // there - the reflection changed source at every cloud's edge, a hard line across the water
    verdict(/if \(opts\.sky(?: && \(!RG \|\| MIR\.ringSky\))?\) \{/.test(mp) && /MIR\.skyScene\.add\(sky\);/.test(mp) && /sky\.position\.copy\(mc\.position\);/.test(mp) && /skyPar\.add\(sky\);/.test(mp), 'the capture draws the sky dome at the mirrored eye first (and hands it back to its parent)');
    verdict(/sky: WF\.skyDome/.test(src('src/viewer/app.js')), "app.js hands the world's sky dome to the capture");
    // AND IT IS VISIBLE WHILE IT IS DRAWN (G460.11.8): the dome is in opts.hide (it must be out of the SCENE
    // draw, where it rides the main camera) and the hide loop runs FIRST - so for six landings the sky pass
    // rendered an invisible dome, the capture's clear sky stayed alpha 0 and the water read the probe there:
    // one sky in the cloudy parts of the reflection and another in the clear ones, which is what the user saw
    // ("the cloud reflections look really strange ... my brain does not reconcile it as being the mirrored sky")
    { const sk = mp.slice(mp.search(/if \(opts\.sky(?: && \(!RG \|\| MIR\.ringSky\))?\) \{/), mp.search(/if \(opts\.clouds(?: && \(!RG \|\| MIR\.ringSky\))?\)/));
      verdict(/const skyVis = sky\.visible;\s*\n\s*sky\.visible = true;/.test(sk) && sk.indexOf('sky.visible = true;') < sk.indexOf('renderer.render(MIR.skyScene, mc);') && /sky\.visible = skyVis;/.test(sk),
        'the sky pass makes the dome VISIBLE for its own draw (opts.hide had already silenced it) and puts it back'); }
    // the mean Fresnel rides the MIRROR too: with the sky in the capture the mirror supplies the whole
    // reflection, and a dim that rode only the probe would leave the grazing sea a hard mirror again
    verdict(/float wMeanF = mix\(1\.0, clamp\(wFm \/ max\(wF5, 1\.0e-4\), 0\.0, 1\.0\), smoothstep\(0\.55, 0\.15, wC\)\);/.test(w) && w.indexOf('float wMeanF =') < w.indexOf('iblRadiance = mix(iblRadiance, mcol, mmask * edge * mPlane * uWMirror4.x);') && /iblRadiance \*= wMeanF; \}`\)/.test(w),
      "Bruneton's mean Fresnel is applied AFTER the mirror's mix (the probe and the capture dim alike)");
    verdict(typeof W.mirrorRender === 'function' && W.mirror && W.mirror.mode === 'off' && W.mirror.maxAgl > 10, `the mirror API, '${W.mirror.mode}' by default (the GRAPHICS row hands its own: G2830)`);
    // THE CADENCE (G460.11.4): the clock is real seconds (a call-counted clock ran at a fifth of the wall clock under
    // the rig: a stale capture from 1500 m away, the reflection stretched), the eye's motion re-captures, a jump at once
    verdict(/const now = \(typeof performance !== 'undefined' \? performance\.now\(\) : Date\.now\(\)\) \/ 1000;/.test(mp) && /MIR\.t = now;/.test(mp), "the mirror's clock is real seconds (never a count of calls)");
    // the capture is projected from the STILL surface: through the displaced (faceted) position it creases along
    // every facet edge of the near patch's 3.75 m grid (G460.11.6)
    verdict(/vec4 mp = uWMirrorVP \* vec4\(vWP0 \+ mD, 1\.0\);/.test(w), 'the mirror is projected from the undisplaced position (never the faceted one)');
    // THE SLOPE MOVES THE POINT, NOT THE UV (G460.11.9): the walk is R = reflect(V, n) followed from the
    // MIRRORED EYE back to the water plane, Q = E' + R (h / R.y) - metres on the water, in the reflection's
    // own direction, so no frame is assumed (the old uv push added a WORLD vector to a CAPTURE uv whose x
    // axis is the negative of the world's). The four lines are asserted here and their arithmetic is proved
    // below, scalar-wise: Q IS the point itself when the surface is flat, the walk stays on the plane, and
    // the cap holds (a facet at grazing has R.y near zero and h / R.y near infinity).
    verdict(/vec3 mR = reflect\(normalize\(vWP0 - mEye\), wNw\);/.test(w) &&
            /float mH = mEye\.y - uWMirror4\.w, mL = max\(distance\(vWP0, mEye\), 1\.0e-3\);/.test(w) &&
            /float mT = mH \/ max\(mR\.y, min\(mH \/ mL, 0\.02\)\);/.test(w) &&
            /vec3 mD = vec3\(mEye\.x \+ mR\.x \* mT, vWP0\.y, mEye\.z \+ mR\.z \* mT\) - vWP0;/.test(w) &&
            /mD \*= min\(1\.0, mLim \/ max\(length\(mD\), 1\.0e-4\)\);/.test(w) &&
            !/muv = mp\.xy \/ mp\.w \* 0\.5 \+ 0\.5 \+ /.test(w),
      "the slope walks the POINT on the water (the mirrored eye's reflected ray back to the plane), never the capture's uv");
    verdict(/U\.uWMirror4\.value\.set\(wK, MIR\.perturb, MIR\.lod, P\.last\.wy\);/.test(w) && /wy: waterY, margin \}/.test(w) && W.mirror.perturb > 0 && W.mirror.perturb <= 0.25,
      `the mirror's plane rides uWMirror4.w (the walk needs it) and the walk is capped at ${(W.mirror.perturb * 100).toFixed(0)} % of the view distance`);
    // THE CEILING IS A FADE, NOT A CLIFF (G522): the weight rides uWMirror4.x and the shader MIXES by it, so
    // the hand-over to the probe dissolves; and the move threshold scales with the eye's height, or raising
    // the ceiling would fire a capture almost every frame at cruise (the nearest thing a mirrored eye at
    // height h reflects is about h away, so 3 m at the dock and 3 m at 500 m are not the same error).
    verdict(/const mirW = !\(eyeAgl > 0\.1\) \? 0\s*\n\s*: always \|\| eyeAgl <= MIR\.fadeFrom \? 1/.test(mp) && /MIR\.maxAgl - MIR\.fadeFrom/.test(mp) &&
            W.mirror.fadeFrom > 60 && W.mirror.maxAgl > W.mirror.fadeFrom,
      `a 'periodic' mirror fades out with altitude (full to ${W.mirror.fadeFrom} m, gone by ${W.mirror.maxAgl} m) - never a cliff; an ON (live) one has no ceiling, an AUTO one fades like master (G2830)`);
    verdict(/const moveLim = Math\.max\(MIR\.moveM, eyeAgl \* MIR\.moveAgl\);/.test(mp) && /moved > moveLim/.test(mp) && W.mirror.moveAgl > 0,
      `the re-capture distance scales with the eye's height (${W.mirror.moveM} m at the dock, ${(W.mirror.moveAgl * 100).toFixed(0)} % of the altitude above it)`);
    { // the shader's arithmetic, scalar-wise (the lines above are asserted verbatim, so the two cannot drift
      // silently): flat water must give back the point, the walk must stay on the plane, the cap must hold
      const K = W.mirror.perturb;
      const walk = (ex, ey, ez, px, pz, py, nx, ny, nz) => {
        const vx = px - ex, vy = py - ey, vz = pz - ez, vl = Math.hypot(vx, vy, vz);
        const ux = vx / vl, uy = vy / vl, uz = vz / vl;
        const nl = Math.hypot(nx, ny, nz), mx = nx / nl, my = ny / nl, mz = nz / nl;
        const d = ux * mx + uy * my + uz * mz;
        const rx = ux - 2 * d * mx, ry = uy - 2 * d * my, rz = uz - 2 * d * mz;
        const t = (ey - py) / Math.max(ry, Math.min((ey - py) / Math.max(vl, 1e-3), 0.02));
        let dx = ex + rx * t - px, dy = 0, dz = ez + rz * t - pz;
        const k = Math.min(1, K * vl / Math.max(Math.hypot(dx, dy, dz), 1e-4));
        return [dx * k, dy * k, dz * k, vl];
      };
      let flat = 0, cap = 0, plane = 0;
      let r = 12345; const rnd = () => (r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
      for (let i = 0; i < 2000; i++) {
        const py = (rnd() - 0.5) * 80;                                  // the water's level, anywhere
        const ex = (rnd() - 0.5) * 2000, ez = (rnd() - 0.5) * 2000, ey = py + 0.2 + rnd() * 400;
        const px = ex + (rnd() - 0.5) * 4000, pz = ez + (rnd() - 0.5) * 4000;
        const f = walk(ex, ey, ez, px, pz, py, 0, 1, 0);
        if (Math.hypot(f[0], f[1], f[2]) > 1e-9) flat++;
        const n = walk(ex, ey, ez, px, pz, py, (rnd() - 0.5) * 1.2, 1, (rnd() - 0.5) * 1.2);
        if (Math.abs(n[1]) > 1e-12) plane++;
        if (Math.hypot(n[0], n[1], n[2]) > K * n[3] + 1e-6) cap++;
      }
      verdict(flat === 0 && plane === 0 && cap === 0,
        `the walk over 2000 eyes: flat water gives back the point (${flat} misses), it stays on the plane (${plane}), it never exceeds the cap (${cap})`); }
    verdict(W.mirror.moveM <= 4 && W.mirror.turnDeg <= 4 && W.mirror.jumpM > 0 && /due = jump \|\|/.test(mp), `the eye re-captures at ${W.mirror.moveM} m / ${W.mirror.turnDeg} deg, a jump (${W.mirror.jumpM} m / ${W.mirror.jumpDeg} deg) at once`);
    const gfx = src('src/viewer/gfx_settings.js'); verdict(/k: 'mirror'/.test(gfx) && /W\.WATER\.set\(\{ mirror: S\.mirror \}\)/.test(gfx), 'GRAPHICS has the reflections row and hands it to the water');
    // WATER-STEADY (G2830, the user 10 Oct: "the water model switching from simple to reflective is really annoying ... It changes the
    // values of the scene fundamentally"): the mirror is a PRESET's (live on gamer and ultra, off below) and nothing in the game
    // switches it - no shore drops it, no altitude fades it, a new plane is reached by a slide and a body off the plane keeps the probe
    { const g = src('src/viewer/gfx_settings.js'), r = k => (new RegExp('^\\s*' + k + ':.*mirror: \'(\\w+)\'', 'm').exec(g) || [])[1];
      const gp = { laptop: r('laptop'), potato: r('potato'), retro: r('retro'), current: r('current'), gamer: r('gamer'), ultra: r('ultra') };
      // RE-PINNED 6 Dec (* World · water, confirmed by * Perf Lead), "USER 4 Dec: the new base of the ladder": the user's ladder of 4 Dec ("lean ground and mirror water from Current",
      // CODEX-LADDER-2026-12-04.md) put Current on 'auto' in 4f176f1f8 (2026-12-04 16:21); that ladder re-pinned GATE GFX only.
      // Was: auto on gamer and ultra, off on current and below (the user's default, 13 Oct)
      verdict(['current', 'gamer', 'ultra'].every(k => gp[k] === 'auto') && ['laptop', 'potato', 'retro'].every(k => gp[k] === 'off'), `the mirror is AUTO on current, gamer and ultra (the user's ladder, 4 Dec, 4f176f1f8), off on laptop, potato and retro (${JSON.stringify(gp)})`);
      verdict(/\{ v: 'off',[^\n]*\n[\s\S]{0,900}\{ v: 'auto',[^\n]*\n\s*\{ v: 'live',\s*label: 'on'/.test(g), "the reflections row: sky only / auto / on (three ways, the menu's ON is 'live')");
      const m0 = W.mirror.mode; W.set({ mirror: 'periodic' }); const p1 = W.mirror.mode; W.set({ mirror: 'banana' }); const p2 = W.mirror.mode; W.set({ mirror: 'live' }); const p3 = W.mirror.mode; W.set({ mirror: 'auto' }); const p4 = W.mirror.mode; W.set({ mirror: m0 });
      verdict(p1 === 'periodic' && p2 === 'off' && p3 === 'live' && p4 === 'auto', `an unknown reflections value is 'off', never 'periodic' (${p1}/${p2}/${p3}/${p4})`);
      // AUTO IS THE RING (G2839, the user 22 Oct): no switch over land - the plane kept (mirrorPlane), the inland factor dissolving it;
      // ?wrefl=legacy keeps master's old AUTO (off over land, the plane the water under the eye) for a rig's A/B; the ceiling's fade
      verdict(/const RING = PROTO\.ring && MIR\.mode === 'auto';/.test(mp) && /if \(auto && !RING && !hasUnder\) \{ if \(MIR\.on \|\| MIR\.last\) mirrorOff\(\); MIR\.w = 0; return false; \}/.test(mp) && /const waterY = auto && !RING \? under : mirrorPlane\(/.test(mp) && /: always \|\| eyeAgl <= MIR\.fadeFrom \? 1/.test(mp),
        "AUTO is the ring: no switch over land (the plane kept, the inland dissolve), faded out from fadeFrom to maxAgl; ?wrefl=legacy = master's old AUTO; ON (live): the sticky sliding plane, no ceiling");
      const app = src('src/viewer/app.js'), cs = app.slice(app.indexOf('if (window.WATER && WATER.mirrorRender && !inGarage && WF) {'), app.indexOf('if (FR) FR.lap(FR.S.mirror);'));
      verdict(cs.length > 100 && !/WATER\.mirrorOff\(/.test(cs) && /WATER\.mirrorRender\(THREE, renderer, scene, camera, Number\.isFinite\(wl\) \? wl : null,/.test(cs),
        'app.js hands the water under the eye (null over land) every frame and never switches the mirror off at a shore'); }
    { // the plane's rule, flown: over the sea, over land, low over a lake, high over a pond, under a kept plane, a cut
      const M = W.mirror, keep = { plane: M.plane, planeT: M.planeT, eyePrev: M.eyePrev };
      M.plane = M.planeT = null; M.eyePrev = null;
      let x = 0; const step = (under, y, n) => { let p; for (let i = 0; i < (n || 1); i++) { x += 0.5; p = W.mirrorPlane(under, { x, y, z: 0 }, 1 / 60); } return p; };
      const sea = step(0, 40, 10), land = step(null, 40, 600), first = step(38.2, 60, 1), mid = step(38.2, 60, 20), lake = step(38.2, 60, 400);
      const pond = step(12.5, 520, 60), under = step(null, 30, 600); x += 500; const cutP = step(5.5, 30, 1);
      Object.assign(M, keep);
      verdict(sea === 0 && land === 0 && first > 0 && first < 2 && mid > first && mid < 38.2 && lake === 38.2 && pond === 38.2 && under === 0 && cutP === 5.5,
        `the plane: sea ${sea}, over land 10 s later ${land} (kept), a lake 22 m below slides ${first.toFixed(2)} -> ${mid.toFixed(1)} -> ${lake} (never a jump), a pond 507 m below leaves it ${pond}, an eye under the kept lake level takes the sea's ${under}, a cut snaps ${cutP}`); }
    verdict(/float mPlane = 1\.0 - smoothstep\(1\.0, 3\.0, abs\(vWP0\.y - uWMirror4\.w\)\);/.test(w), "a water body off the capture's plane keeps the probe (one plane, one body; the slide makes the hand-over a dissolve)");
    { // THE WATER SEEN: a fake context answers the hooks' occlusion queries two polls late; a view with no water skips the capture
      let ans = true;
      const gl = { ANY_SAMPLES_PASSED_CONSERVATIVE: 0x8D6A, QUERY_RESULT_AVAILABLE: 0x8867, QUERY_RESULT: 0x8866,
        createQuery: () => ({ polls: 0, r: ans }), beginQuery: () => {}, endQuery: () => {}, deleteQuery: () => {},
        getQueryParameter: (q, k) => k === 0x8867 ? (++q.polls >= 2) : (q.r ? 1 : 0), getExtension: () => null };
      const mesh = {}; W.watch(mesh, { getContext: () => gl });
      const m0 = W.mirror.mode; W.set({ mirror: 'live' });
      const S = W.seen; S.ok = null; S.frame = 0; S.pending = []; S.issued = {}; S.any = {}; S.base = 0; S.lastAnswered = 0; S.lastTrue = -1;
      const fr = draws => { const v = W.waterSeen(); for (let i = 0; i < draws; i++) { mesh.onBeforeRender(); mesh.onAfterRender(); } return v; };
      const a = [fr(2), fr(2), fr(2), fr(2)];                       // the sea drawn and seen
      ans = false; const b = [fr(2), fr(2), fr(2), fr(2), fr(2)];   // drawn, every pixel hidden (behind a hangar)
      ans = true; const c = [fr(0), fr(0), fr(0), fr(0)];           // nothing drawn (out of the frustum)
      const d = [fr(1), fr(1), fr(1), fr(1)];                       // back in view
      W.set({ mirror: m0 });
      verdict(a.every(v => v) && b.slice(-2).every(v => !v) && c.slice(-2).every(v => !v) && d[d.length - 1] === true && W.seen.pending.length === 0,
        `THE WATER SEEN: seen ${a.map(Number).join('')}, hidden ${b.map(Number).join('')}, out of view ${c.map(Number).join('')}, back ${d.map(Number).join('')} (the answers land two polls late; the capture runs on 1); the queries are freed on leaving live`);
      verdict(/if \(live && MIR\.last && !vis\) \{ MIR\.skipped\+\+; return false; \}/.test(mp), 'a live capture is skipped while the newest answered frame drew no water pixel (the last capture stays bound)');
      // the node harness's recording GL has no queries: the capture always runs there (and FRAMECOST counts it)
      S.ok = false; const v = W.waterSeen(); S.ok = null;
      verdict(v === true, 'a context with no occlusion queries answers seen (the capture runs)');
      // WS-395: no capture looks above the ceiling or far from the sea, so nothing reads the queries there - the water's draws must not pile
      // them up (12-26 min of them = the first capture's 10-19 s freeze): asked only while read (a poll in the last second), never past the cap
      { let made = 0; const cq = gl.createQuery; gl.createQuery = () => { made++; return cq(); }; let why = '';
        try {
          W.set({ mirror: 'live' }); S.ok = null; S.frame = 0; S.pending = []; S.issued = {}; S.any = {}; S.base = 0; S.lastAnswered = 0; S.lastTrue = -1;
          fr(2); fr(2); fr(2);
          S.pollT = performance.now() - 5000; made = 0; for (let i = 0; i < 3000; i++) { mesh.onBeforeRender(); mesh.onAfterRender(); }
          const gap = made, gapPend = S.pending.length;
          S.pollT = performance.now(); for (let i = 0; i < 3000; i++) { mesh.onBeforeRender(); mesh.onAfterRender(); }
          const capped = S.pending.length;
          fr(0); fr(0); fr(0); const drained = S.pending.length; const back = [fr(2), fr(2), fr(2), fr(2)];
          why = 'asked in the gap ' + gap + ' (pending ' + gapPend + '), pending at most ' + capped + ', after 3 polls ' + drained + ', back ' + back.map(Number).join('');
          if (!(gap === 0 && gapPend <= 4 && capped <= 512 && capped >= 400 && drained === 0 && back[3] === true)) why = 'FAIL ' + why;
        } catch (e) { why = 'FAIL ' + String(e && e.message); }
        finally { W.set({ mirror: m0 }); gl.createQuery = cq; }
        verdict(!/^FAIL/.test(why) && /performance\.now\(\) - seen\.pollT < SEEN_FRESH_MS/.test(w) && /const SEEN_CAP = 512, SEEN_FRESH_MS = 1000;/.test(w) && /keep = \[\]; seen\.pollT = performance\.now\(\);/.test(w),
          "WS-395: the water's draws ask a query only while a capture reads them (a poll in the last second) and never past 512 pending - no pile-up for the first capture after a long stretch without one (" + why + ')'); } }
    // THE PROTOTYPES (G2831-G2833, ?wrefl=b|c|bc - the redesign's P0 look): without the switch NOTHING of them is in the page -
    // no hull sampler in the water program (its sampler budget, G424), no shader block, the switch's flags all off
    { verdict(W.proto && W.proto.mode === null && W.proto.hull && W.proto.shadow && W.proto.ring && !W.proto.seaOff && !W.proto.legacy && /#ifdef W_HULL\s*\n\s*uniform sampler2D uWHull;/.test(W.GLSL.frag),
        "G2839 SHIPPED: without ?wrefl the ring, the hull's reflection and the shadow are the water (?wrefl=legacy / b / c / bc for the rigs); the hull's uniforms under #ifdef W_HULL");
      verdict(/#ifdef W_HULL\s*\n\s*\/\/ THE AIRCRAFT'S OWN REFLECTION/.test(w) && /if \(PROTO\.hull\) mat\.defines = Object\.assign\(mat\.defines \|\| \{\}, \{ W_HULL: '' \}\);/.test(w) && !/\$\{PROTO/.test(w) && /PROTO = \(\(\) => \{ const q = \(typeof location !== 'undefined' && location\.search && \(\/\[\?&\]wrefl=\(b\|c\|bc\|ring\|legacy\)/.test(w),
        "the hull's sampler and block live under #ifdef W_HULL, defined on the material with the hull (the default; not under ?wrefl=legacy / c) - nothing interpolated");
      const app = src('src/viewer/app.js'), rw = src('src/viewer/render_world.js');
      // THE RING STUDY (G2836, ?wrefl=ring - the user, 18 Oct: the full mirror within 1 km of land and 300 m over the water, the fades
      // outside them, one sky for both models): absent without the switch; its capture holds no sky and no clouds
      { const M = W.mirror, mp2 = w.slice(w.indexOf('function mirrorRender('), w.indexOf('function obliqueClip('));
        verdict(W.proto.ring && M.ringD0 === 1000 && M.ringD1 === 1300 && M.ringH0 === 300 && M.ringH1 === 400 && M.ringD1 > M.ringD0 && M.ringH1 > M.ringH0,
          `the ring: full to ${M.ringD0} m from land and ${M.ringH0} m up, gone by ${M.ringD1} / ${M.ringH1} m (the fades outside the user's numbers); AUTO's, the default (?wrefl=legacy: none)`);
        verdict(W.mirror.ringSky === true && /if \(opts\.sky && \(!RG \|\| MIR\.ringSky\)\)/.test(mp2) && /if \(opts\.clouds && \(!RG \|\| MIR\.ringSky\)\)/.test(mp2) && /const inland = 1 - sstep\(0, lake \? MIR\.lakeIn : MIR\.ringIn, MIR\.waterD\);/.test(mp2) && /const sea = \(1 - sstep\(MIR\.ringH0, MIR\.ringH1, eyeAgl\)\) \* \(1 - sstep\(MIR\.ringD0, MIR\.ringD1, ld\)\);/.test(mp2) && /ringW = lake \? inland : \(bay > 0 \? sea \+ \(1 - sea\) \* bay : sea\) \* inland;/.test(mp2) && W.mirror.ringIn > 0,
          'the ring keeps the sky and the clouds in its capture (MIR.ringSky, G2839 (b): one sky within the ring; false = the probe through alpha 0), weighted by height x distance to land'); }
      // MIRROR EVERY N (WS-575, the user's question, 23 Dec): the capture every Nth frame, the frames between show the last one. Perf Lead's timing found it never
      // engaged PARKED on the water: the split capture's parts ran first, a part every frame. The count comes before the parts, which wait; a jump captures at once
      { const M = W.mirror, mp4 = w.slice(w.indexOf('function mirrorRender('), w.indexOf('function obliqueClip(')), sv = {};
        for (const k of ['everyN', 'everyC', 'everyKept', 'last', 'shown', 'rt']) sv[k] = M[k];
        const flat = () => 0, run = (n, frames, step) => { M.everyN = n; M.everyC = 0; M.everyKept = 0; M.last = { x: 0, y: 2, z: 0, wy: 0, margin: 0.4 }; M.shown = {}; M.rt = {};
          let caps = 0; for (let i = 0; i < frames; i++) if (!W.mirrorEveryKeep({ x: i * step, y: 2, z: 0 }, flat, 0)) { caps++; M.last.x = i * step; } return caps; };
        const parked1 = run(1, 30, 0), parked2 = run(2, 30, 0), parked3 = run(3, 30, 0), kept3 = M.everyKept, rolling3 = run(3, 30, 0.7);
        M.everyN = 3; M.everyC = 0; M.last = { x: 0, y: 2, z: 0, wy: 0, margin: 0.4 }; const jump = W.mirrorEveryKeep({ x: M.jumpM + 1, y: 2, z: 0 }, flat, 0), turn = W.mirrorEveryKeep({ x: 0, y: 2, z: 0 }, () => 1, 0);
        for (const k in sv) M[k] = sv[k];
        const iK = mp4.indexOf('if (live && mirrorEveryKeep(pos, turnOf, waterY)) {'), iP = mp4.indexOf('if (part && halves && part.n === calls0 - 1)');
        verdict(M.everyN === 1 && parked1 === 30 && parked2 === 15 && parked3 === 10 && kept3 === 20 && rolling3 === 10 && jump === false && turn === false && iK > 0 && iP > iK && /if \(part\) \{ part\.n = calls0; MIR\.part = part; \}/.test(mp4),
          `mirror every N: 30 frames parked capture ${parked1} / ${parked2} / ${parked3} times at N = 1 / 2 / 3 (${kept3} kept), ${rolling3} rolling at N = 3; a jump or a turn captures at once; the count comes BEFORE the split capture's parts, which wait (Perf Lead's parked finding, 23 Dec); N = 1 by default (the user tried N3 in flight, 23 Dec: "quite noticeable"; ?mirrorevery=3 = that try)`); }
      // MIRROR FLAT LIST (WS-575, 24 Dec; Perf Lead's probe v2: three's walk of the scene and its sort ~5 ms of each capture's 11-12): ON by default since the 1060's A/B (A0, 24 Dec), ?mirflat=0 = before.
      // The cull's walk visits what traverseVisible visits, in its order, and lists the outermost things three starts a draw at - a mesh on the mirror's layers
      // once the cull had its say (a culled one is no entry: its children are), a light, an LOD, a group with its own renderOrder, each whole; the capture's draw
      // walks that list (scene.children swapped, back in the finally; an add during the draw kept). The node page's ABBA proof: tools/_mirflat_probe.js (scratch)
      { const M = W.mirror, mp5 = w.slice(w.indexOf('function mirrorRender('), w.indexOf('function obliqueClip(')), cu = w.slice(w.indexOf('function mirrorCull('), w.indexOf('function mirrorUncull('));
        const on = { test: c => c === 1 }, off = { test: () => false }, N = (n, o, k) => { const x = Object.assign({ n, visible: true, renderOrder: 0, layers: on, parent: null }, o, { children: k || [] }); for (const c of x.children) c.parent = x; return x; };
        const m9 = N('m9', { isMesh: true }), m8 = N('m8', { isMesh: true }, [m9]);
        const G0 = N('G0', { isGroup: true }, [N('m1', { isMesh: true }), N('G1', { isGroup: true, renderOrder: 2 }, [N('m2', { isMesh: true })]), N('H', { visible: false }, [N('m3', { isMesh: true })]),
          N('m4', { isMesh: true, layers: off }, [N('m5', { isMesh: true })]), N('O', {}, [N('Lt', { isLight: true }, [N('m6', { isMesh: true })])]), N('LOD', { isLOD: true }, [N('m7', { isMesh: true })]), m8]);
        const scene = N('scene', { isScene: true }, [G0]), seen = [];
        const list = W.mirrorFlatList(scene, o => { seen.push(o.n); if (o === m8) o.layers = off; }, 1).map(o => o.n);   // (the visit culls m8: its child is an entry)
        const tv = []; (function walk(o) { if (o.visible === false) return; tv.push(o.n); for (const c of o.children) walk(c); })(scene);   // (the scene itself: a second N() round G0 would make it G0's parent)
        const kids = scene.children, L2 = W.mirrorFlatList(scene, () => {}, 1), n0 = L2.length; scene.children = L2; const z = N('z', { isMesh: true }); z.parent = scene; L2.push(z); W.mirrorUnflat(scene, kids, n0);
        const backOk = scene.children === kids && kids.includes(z) && kids.includes(G0);
        verdict(M.flat === true && /MIR\.flat = !\/\[\?&\]mirflat=0\(\?:&\|\$\)\/\.test\(S\);/.test(w)
          && seen.join() === tv.join() && list.join() === 'm1,G1,m5,Lt,LOD,m9' && backOk
          && /if \(MIR\.flat && MIR\.matOnce\) MIR\.flatE = mirrorFlatList\(scene, visit, mc\.layers\)\.length;/.test(cu) && /else scene\.traverseVisible\(visit\);/.test(cu)
          && /const kids = once && MIR\.flat && MIR_FL\.length \? scene\.children : null, n0 = MIR_FL\.length; if \(kids\) \{ scene\.children = MIR_FL; MIR\.flatN\+\+; \}/.test(mp5)
          && /try \{ renderer\.render\(scene, mc\); \} finally \{ if \(kids\) mirrorUnflat\(scene, kids, n0\);/.test(mp5),
          'mirror flat list: ON by default (?mirflat=0 = before); the walk visits what traverseVisible visits (' + seen.length + ' nodes, same order) and lists ' + list.join(' ') + ' (a culled mesh gives way to its child, a light / an LOD / a renderOrder group whole, a hidden subtree skipped); the capture draws from it under MATRIX ONCE and the scene gets its children back in the finally (an add during the draw kept)'); }
      // HULL-WALK (A0 27 Dec): the capture walks the aeroplane only when the scene is not already held - app.js MATONCE walks the world once, after the
      // writers, right before WATER.mirrorRender, and nothing between that walk and the capture's draw moves the aeroplane (no write to it in mirrorRender)
      { const mp6 = w.slice(w.indexOf('function mirrorRender('), w.indexOf('function obliqueClip(')), app = src('src/viewer/app.js');
        const hold = app.indexOf('if (!inGarage) matOnceHold(scene, true);'), call = app.indexOf('WATER.mirrorRender(THREE, renderer, scene, camera,', hold);
        const between = hold >= 0 && call > hold ? app.slice(hold, call) : '';
        const pre = mp6.slice(0, mp6.indexOf('const mwa = scene.matrixWorldAutoUpdate, once = MIR.matOnce && MIR.cull;'));
        verdict(W.mirror.craftWalk === false && /MIR\.craftWalk = \/\[\?&\]mirwalk=1\(\?:&\|\$\)\/\.test\(S\);/.test(w)
          && /if \(once\) \{ if \(mwa \|\| MIR\.craftWalk\) for \(const c of scene\.children\) if \(\/\^craft\/\.test\(c\.name \|\| ''\)\) c\.updateMatrixWorld\(true\); scene\.matrixWorldAutoUpdate = false; \}/.test(mp6)
          && /function matOnceHold\(S, walk\) \{[^]*?if \(walk\) \{ S\.updateMatrixWorld\(\); MAT1\.walks\+\+; \}[^]*?S\.matrixWorldAutoUpdate = false;/.test(app)
          && between.length > 0 && between.length < 8000 && !/craft[A-Za-z]*\.(position|quaternion|rotation|scale|matrix)\b|updateMatrixWorld|matOnceRelease/.test(between)
          && pre.length > 0 && !/craft|updateMatrixWorld\(/.test(pre.replace(/(mc|sky|cq)\.updateMatrixWorld\(true\)/g, '')),
          'hull-walk: the capture skips its walk of the aeroplane when the scene comes in held (MATONCE walked it after the writers, ' + between.length + ' chars before the capture, no write to the aeroplane there or in mirrorRender before the draw) - the same matrices; a scene that walks itself still walks it; ?mirwalk=1 = before'); }
      // THE KEPT LIST (cut (a), A0 28 Dec; the census at SEA: the cull 2.4 ms of a 6.5 ms capture, ~1 100 meshes walked each capture): the tree laid out once
      // in flatWalk's order and walked as a list - the same visits in the same order and the same entries as the walk, a hidden subtree skipped by index; an add
      // anywhere (Object3D add / remove) builds it again; a top-level 'craft' child's meshes carry the aeroplane's mark. ON by default, ?mirkeep=0 = before,
      // ?mirkeep=check runs the walk after the list each capture and counts a difference (keepBad)
      { const M = W.mirror, cu = w.slice(w.indexOf('function mirrorCull('), w.indexOf('function mirrorUncull('));
        const P0 = { add(c) { c.parent = this; this.children.push(c); return this; }, remove(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); c.parent = null; return this; } };
        const on = { test: c => c === 1 }, off = { test: () => false };
        const N = (n, o, k) => { const x = Object.assign(Object.create(P0), { n, name: n, visible: true, renderOrder: 0, layers: on, parent: null, userData: {} }, o, { children: k || [] }); for (const c of x.children) c.parent = x; return x; };
        const m9 = N('m9', { isMesh: true }), m8 = N('m8', { isMesh: true }, [m9]);
        const G0 = N('G0', { isGroup: true }, [N('m1', { isMesh: true }), N('G1', { isGroup: true, renderOrder: 2 }, [N('m2', { isMesh: true })]), N('H', { visible: false }, [N('m3', { isMesh: true })]),
          N('m4', { isMesh: true, layers: off }, [N('m5', { isMesh: true })]), N('O', {}, [N('Lt', { isLight: true }, [N('m6', { isMesh: true })])]), N('LOD', { isLOD: true }, [N('m7', { isMesh: true })]), m8]);
        const C0 = N('craft:body', { isGroup: true }, [N('wing', { isMesh: true }, [N('flap', { isMesh: true })])]);
        const scene = N('scene', { isScene: true }, [G0, C0]);
        const run = how => { m8.layers = on; const seen = []; const v = o => { seen.push(o.n); if (o === m8) o.layers = off; };
          const L = how === 'walk' ? W.mirrorFlatList(scene, v, 1) : W.keepWalk(scene, W.keepList(scene), v, 1, true); return { seen: seen.join(), list: L.map(o => o.n).join() }; };
        const b0 = M.keepB, a = run('walk'), k = run('keep'), b1 = M.keepB, k2 = run('keep'), b2 = M.keepB;
        const KS = W.keepState, own = KS.o.filter((o, i) => KS.own[i] === 1).map(o => o.n).join();
        const v0 = W.keepVer.v; G0.add(N('m10', { isMesh: true })); const v1 = W.keepVer.v, a3 = run('walk'), k3 = run('keep'), b3 = M.keepB;
        H_hide: { G0.children[2].visible = true; } const a4 = run('walk'), k4 = run('keep'); G0.children[2].visible = false;
        verdict(M.keep === true && M.keepCheck === false && /MIR\.keep = !\/\[\?&\]mirkeep=0\(\?:&\|\$\)\/\.test\(S\);/.test(w)
          && a.seen === k.seen && a.list === k.list && a.list === 'm1,G1,m5,Lt,LOD,m9,wing' && b1 === b0 + 1 && k2.list === a.list && b2 === b1
          && own === 'wing,flap' && v1 > v0 && a3.list === k3.list && /m10/.test(k3.list) && b3 === b2 + 1 && a4.seen === k4.seen && a4.list === k4.list && /m3/.test(k4.seen)
          && /if \(KP\) \{ MIR\.flatE = keepWalk\(scene, KP, visit, mc\.layers, craftOn\)\.length;/.test(cu) && /const CRAFT = craftOn && \(!KP \|\| MIR\.keepCheck\) \? new Set\(\) : null;/.test(cu)
          && /else if \(MIR\.flat && MIR\.matOnce\) MIR\.flatE = mirrorFlatList\(scene, visit, mc\.layers\)\.length;/.test(cu),
          'mirror kept list: ON by default (?mirkeep=0 = before, ?mirkeep=check = the walk after it, counted); the list visits ' + k.seen.split(',').length + ' nodes in the walk\'s order and lists ' + k.list.replace(/,/g, ' ') + ' as the walk does (a culled mesh gives way to its child, a hidden subtree skipped, shown again: read live); built once (' + (b1 - b0) + '), kept (' + (b2 - b1) + ' build on the next capture), built again after an add (m10 listed); the aeroplane\'s meshes marked (' + own + ')'); }
      // WS-730 THE HULL WHERE WATER IS DRAWN (A0 28 Dec): over a lake the aeroplane's own capture is cut to the lakes at its level on the screen (the mirror's
      // lakesRect + the ripples' margin) and not taken with none in view; the shader reads the target only inside it (huv in 0..1). ?hullclip=0 = before;
      // ?hullseen=1 (off): no capture after 3 answered frames whose water queries saw none of its body. A camera at the origin looking down -z, fov 90:
      // a pond 10 m below from 10 to 30 m ahead lies in the frame's lower middle
      { const H = W.hull, hr = w.slice(w.indexOf('function hullRender('), w.indexOf('function hullRender(') + 9000);
        const t = 1, n = 0.1, fa = 1000, P = [t, 0, 0, 0, 0, t, 0, 0, 0, 0, -(fa + n) / (fa - n), -1, 0, 0, -2 * fa * n / (fa - n), 0];
        const cam = { aspect: 1, projectionMatrix: { elements: P }, matrixWorldInverse: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] } }, sz = { x: 1000, y: 1000 };
        const q0 = W.own.quads; W.own.quads = [{ x0: -5, x1: 5, z0: -30, z1: -10, y: -10 }];
        const full = W.hullClip(cam, -10, sz, [0, 0, 1000, 1000]), top = W.hullClip(cam, -10, sz, [0, 0, 1000, 100]), other = W.hullClip(cam, -30, sz, [0, 0, 1000, 1000]), part = W.hullClip(cam, -10, sz, [400, 700, 600, 800]);
        W.own.quads = q0;
        verdict(H.clip === true && H.seenSkip === false && full && full[0] > 150 && full[0] < 250 && full[2] > 750 && full[2] < 850 && full[1] > 550 && full[1] < 666 && full[3] === 1000
          && top === null && other === null && part && part.join() === '400,700,600,800'
          && /if \(HULL\.clip && OWN\.quads && Math\.abs\(waterY - MIR\.seaY\) >= OWN_M\) \{/.test(hr) && /HULL\.nolake\+\+; if \(HULL\.on\) hullOff\(\); HULL\.why = 'nolake'; return false;/.test(hr)
          && /if \(HULL\.seenSkip && hullUnseen\(waterY\)\)/.test(hr) && hr.indexOf('hullClip(camera, waterY, size') < hr.indexOf('mc.setViewOffset(size.x, size.y, x0, y0, x1 - x0, y1 - y0)')
          && /if \(huv\.x > 0\.0 && huv\.x < 1\.0 && huv\.y > 0\.0 && huv\.y < 1\.0\)/.test(w),
          'hull where water is drawn (WS-730): ON by default (?hullclip=0 = before; ?hullseen=1 off); a full-frame rectangle over a pond below is cut to ' + JSON.stringify(full) + ' (the pond + the ripples\' margin), one above the horizon and one at another level get none (no capture), one inside the pond stays whole; the cut comes before the view offset and the target; the shader reads it only inside'); }
      // THE MIRROR'S PLAIN GROUND (A0 27-28 Dec, the user: "plain ground first ... the existing plain ground shader"): each drawn ground material has a
      // twin made with it (render_world mirTwin: the same hook with the splat and the inspection out = the plain text, keyed as the plain state keys it,
      // never in the scene, linked at load with the world's lights: app.js compileDepthVariants), swapped in for the capture only (mirrorCull's visit,
      // unshadowed) and put back in mirrorUncull (the capture's finally). OFF by default until the user has seen the pictures (A0 28 Dec): ?mirplain=1 = on
      { const rw = src('src/viewer/render_world.js'), ap = src('src/viewer/app.js'), mp = w.slice(w.indexOf('function mirrorRender('), w.indexOf('function mirrorOff('));
        const twins = (rw.match(/mirTwin\((gMat|FINE\.mat|oMat|m), '(island-ring|island-fine|island-outer)'/g) || []).length;
        verdict(W.mirror.plainG === false && /MIR\.plainG = \/\[\?&\]mirplain=1\(\?:&\|\$\)\/\.test\(S\)/.test(w)
          && /const GP = MIR\.plainG && scene\.userData && typeof scene\.userData\.groundMirPlain === 'function' \? scene\.userData\.groundMirPlain : null;/.test(w)
          && /if \(GP && !Array\.isArray\(o\.material\)\) \{ const tw = GP\(o\.material\); if \(tw\) \{ SWAPPED\.push\(o, o\.material, o\.receiveShadow\); o\.material = tw; o\.receiveShadow = false;/.test(w)
          && /for \(let i = 0; i < SWAPPED\.length; i \+= 3\) \{ SWAPPED\[i\]\.material = SWAPPED\[i \+ 1\]; SWAPPED\[i\]\.receiveShadow = SWAPPED\[i \+ 2\]; \} SWAPPED\.length = 0;/.test(w)
          && /finally \{[^}]*mirrorUncull\(\);/.test(mp)
          && /const SP = SPL && !mir && !SPL\.api\.plain\(\) \? SPL : null;/.test(rw) && /const full = !mir && groundFull\(\);/.test(rw)
          && /groundMirKey = base => \(\) => \(GROUND_DISC_SHARED && \(base === 'island-ring' \|\| base === 'island-fine'\) \? 'island-disc-shared' : base\) \+ ':plain' \+ \(SPL && SPL\.api\.stripKey \? SPL\.api\.stripKey\(\) : ''\);/.test(rw)
          && twins === 5 && /if \(attrs\) groundWarm\(base \+ ':mir', \(\) => c, attrs, false\)/.test(rw) && /m\.receiveShadow = e\.rs;/.test(rw)
          && /c\.groundCacheRole = 'mirror-plain'/.test(rw) && /MIR_PLAIN_ON = typeof location !== 'undefined' && \/\[\?&\]mirplain=1\(\?:&\|\$\)\/\.test\(location\.search \|\| ''\);/.test(rw) && /const mirTwin = \(m, base, hook, attrs\) => \{ if \(!MIR_PLAIN_ON \|\| !hook \|\| !m\) return null;/.test(rw) && /scene\.userData\.groundMirPlain = groundMirPlain;/.test(rw)
          && /filter\(e => \/:mir\$\/\.test\(e\.name\)\)/.test(ap) && /jobs\.push\(D\(\(\) => pass\(g, aa && aa\.target \? aa\.target\(\) : PLAIN_RT\(\), sc, false\)\)/.test(ap),
          'the mirror\'s plain ground: OFF until the user has seen the pictures (?mirplain=1 = on; off, no twin is made, linked or listed: the load as before); ' + twins + ' twins made with their ground materials (the ring, the fine tiles and their tier, the outer ring twice), the plain text keyed as the plain state keys it, linked at load unshadowed with the world\'s lights; a ground mesh wears its twin for the capture alone and gets its own back in the capture\'s finally'); }
      // MIRROR CUT (WS-575, A0 24 Dec; Perf Lead: the mirror at 15-22 ms CPU a frame on the 3080, Cessna floats taxiing; the mirror stays every frame): a LOOK CHANGE,
      // ON BY DEFAULT (THE USER, 25 Dec 00:1x: 'get rid of the plant\'s reflections for now, behind an option in the UI ... priority to smoothness'). ?mircut=1: the small things (animals, life drums, buoys, poles, prop instances, contact blobs, runway lights), the cover
      // ring and the grass, anything under cutPx and the aeroplane's parts under cutCraftPx out of the capture; ?mircut=2 keeps the cover and the grass (= the menu's
      // 'plants in lake reflections: on', gfx_settings mirPlants, live; a URL's ?mircut= wins over it), ?mircut=0 = before. The far LODs and the big shapes stay. Off, the cull is as before (each line under MIR.cut). The node A/B: tools/_mircut_ab.js (scratch)
      { const M = W.mirror, mp6 = w.slice(w.indexOf('function mirrorRender('), w.indexOf('function obliqueClip(')), cu = w.slice(w.indexOf('function mirrorCull('), w.indexOf('function mirrorUncull('));
        const R = (/MIR_CUT = (\/\^\([^)]*\)\/)/.exec(w) || [])[1], CUT = R ? eval(R) : null;
        const names = ['animal:bird:x', 'animalFar:elk_l2', 'life:drum_steel#0', 'kit:buoys SEA:1', 'propInst:pole_b_l2#0', 'contact:blobs', 'poles:r39:cable0'], kept = ['premises:patchfar', 'houses:far', 'rocks:HOME', 'roads:batch', 'treeRung', 'cover:shrub'];
        const c0 = M.cutCover, q0 = M.cutQ; W.set({ mirPlants: 'on' }); const on = M.cutCover; W.set({ mirPlants: 'off' }); const off = M.cutCover; W.set({ mirror: M.mode }); const keep = M.cutCover;
        M.cutQ = true; W.set({ mirPlants: 'on' }); const named = M.cutCover; M.cutQ = q0; M.cutCover = c0;
        verdict(M.cut === true && c0 === true && q0 === false && on === false && off === true && keep === true && named === true && M.cutPx === 6 && M.cutCraftPx === 2 && M.culled.length === 5
          && /\{ const c = \(\/\[\?&\]mircut=\(\[012\]\)\(\?:&\|\$\)\/\.exec\(S\) \|\| \[\]\)\[1\]; MIR\.cutQ = c != null; MIR\.cut = c !== '0'; MIR\.cutCover = c !== '2'; \}/.test(w)
          && /if \('mirPlants' in o && !MIR\.cutQ\) MIR\.cutCover = o\.mirPlants !== 'on';/.test(w)
          && !!CUT && names.every(n => CUT.test(n)) && !kept.some(n => CUT.test(n))
          && /if \(MIR\.cut && MIR\.cutCover && !skipLean && !\(RG && MIR\.ringSkip\)\) for \(const o of scene\.children\) if \(o\.visible && \/\^\(coverRing\|patternVis\|grassField\|grass\)\/\.test\(o\.name \|\| ''\)\) \{ o\.visible = false; skipped\.push\(o\); \}/.test(mp6)
          && /function mirKindOf\(o\) \{ return \{ n: o\.name, flat: MIR_FLAT\.test\(o\.name\), thin: MIR_THIN\.test\(o\.name\), cut: MIR_CUT\.test\(o\.name\) \|\| !!o\.userData\.rwyLight \}; \}/.test(w) && /if \(!K\) K = mirKind\(o\); else if \(K\.n !== o\.name\) Object\.assign\(K, mirKindOf\(o\)\);/.test(cu) && /if \(MIR\.cut && K\.cut\) return out\(o, 4\);/.test(cu)
          && /const craftOn = !!\(\(L && MIR\.perLake\) \|\| MIR\.cut\)/.test(cu)
          && /if \(!o\.frustumCulled\) \{ if \(own && MIR\.cut\) \{ [^}]*MIR\.cutCraftPx \* [^}]*out\(o, 4\); \} return; \}/.test(cu)
          && /\(MIR\.cut \? Math\.max\(MIR\.smallPx, MIR\.cutPx\) : MIR\.smallPx\)/.test(cu),
          'mirror cut: ON by default (?mircut=1 = the small things, the cover and the grass, under 6 px, the aeroplane\'s parts under 2 px out of the capture; ?mircut=2 keeps the cover and the grass, ?mircut=0 = before); the menu\'s plants row moves the cover alone, live, and leaves a URL\'s ?mircut= alone; the list cuts ' + names.length + ' small kinds and keeps ' + kept.length + ' big ones; each line of the cull and the skip under MIR.cut');
      }
      // PLANE EVERY FRAME (A0 26 Dec; the user: the reflection 'choppy at times', and the rule: the mirror every frame at full resolution): the aeroplane is
      // NEVER in the mirror while the hull is in the build (PROTO.hull) - mirrorCull culls its meshes (the CRAFT set) before any other test, so the hull's
      // capture is the aeroplane's only reflection (SOFT STRENGTH, the user 26 Dec 'Go with left on the water': x (1 - roughness)^2, as the prototype - one
      // source, one weight: no step at 30 m, dry to wet or the eye turning); the hull's capture at the frame's resolution (res 1, maxPx 2048); ?mirhullcraft=0 the kill switch (both as before)
      { const mc9 = w.slice(w.indexOf('function mirrorCull('), w.indexOf('function mirrorCull(') + 6000), H = W.hull;
        verdict(W.mirror.craftHull === true && H && H.res === 1 && H.maxPx === 2048
          && /const own = own0 === undefined \? CRAFT && CRAFT\.has\(o\) : own0; if \(own && MIR\.craftHull && PROTO\.hull\) return out\(o, 4\);/.test(mc9)
          && mc9.indexOf('MIR.craftHull && PROTO.hull') < mc9.indexOf('if (!o.frustumCulled && !own) return;')
          && /if \(\/\[\?&\]mirhullcraft=0\(\?:&\|\$\)\/\.test\(S\)\) MIR\.craftHull = false;/.test(w)
          && /if \(!MIR\.craftHull\) \{ HULL\.res = 0\.5; HULL\.maxPx = 1024; \}/.test(w)
          && w.indexOf('float hk = smoothstep(0.06, 0.35, hr.a) * (1.0 - smoothstep(1.0, 3.0, abs(vWP0.y - uWHull4.w))) * (1.0 - material.roughness) * (1.0 - material.roughness) * uWHull4.x;') >= 0,   // (SOFT STRENGTH: the prototype's weight, the user's pick)
          'plane every frame + soft strength: the aeroplane never in the mirror while the hull is built (its only reflection, one weight: x (1 - roughness)^2, the user\'s pick), the hull at res 1 / 2048 px; ?mirhullcraft=0 = before'); }
      // MIRROR PARTS OFF (A0 26 Dec, the user's rule: the mirror every frame at full resolution): no capture is shown twice while the water is in view and the
      // eye moves - the parts (split) are off by default and only ?mirsplit=1 turns them on; MIRROR EVERY N keeps 1; the ring's nth 1. (MIRROR PACE, the real
      // page's default, keeps a capture only while the eye has not moved past paceK of its height - a still eye's picture, unchanged)
      { const M = W.mirror;
        verdict(M.split === false && M.everyN === 1 && M.nth === 1
          && /MIR\.split = \/\[\?&\]mirsplit=1\(\?:&\|\$\)\/\.test\(S\);/.test(w) && !/mirsplit=0/.test(w.replace(/\/\/[^\n]*/g, '')),
          'mirror parts off: no capture shown twice while the eye moves over the water - split false (?mirsplit=1 = on), every N 1, the ring\'s nth 1'); }
      // THE YIELD (tree 2, A0 28 Dec): a refresh due on a busy picture (FRAME_BUSY.any, or the big sun map this picture) waits, at most 2 pictures, ONLY where
      // pace keeps (the eye within 2 x pace's own limit, inside the guard band, on the same water); moving, the mirror refreshes every picture (the user's rule):
      // the moving variant (?miryield=2) is off, ?miryield=0 = before
      { const M = W.mirror;
        verdict(M.yield === true && M.yieldMove === false && M.yieldMax === 2 && M.yieldK === 2
          && w.indexOf('&& moved <= (MIR.yieldMove ? MIR.jumpM : MIR.yieldK * eyeAgl * MIR.paceK) && mirrorBusy()) { MIR.yieldN++; MIR.yielded++; U.uWMirror4.value.x = wK; return false; }') >= 0
          && w.indexOf('if (MIR.yield && MIR.yieldN < (MIR.yieldMove ? 1 : MIR.yieldMax) && turned <= 0.8 * (L.margin || 0) && Math.abs(waterY - L.wy) <= 0.05') >= 0
          && /MIR\.captures\+\+; MIR\.paceN = 0; MIR\.yieldN = 0;/.test(w)
          && /const FB = W\.FRAME_BUSY; if \(FB && typeof FB\.any === 'boolean'\) return FB\.any;/.test(w) && /sun\.shadow\.needsUpdate\);/.test(w),
          'the yield: a refresh on a busy picture (FRAME_BUSY.any / the sun map) waits <= 2 pictures, only where pace keeps; moving = every picture (?miryield=2 off, ?miryield=0 = before)'); }
      // FLAT PARTS OUT (tree 2, A0 29 Dec): off by default; on, the airfield's four flat groups hidden in both capture paths and every road / pavement mesh FLAT
      { const M = W.mirror, rp = src('src/viewer/render_premises.js'), p0 = M.premFlat, n0 = M.premN;
        // THE ON PATH, run: the flag on, a premises root with a marked group and a plain one, a non-premises group marked - only the first is hidden;
        // the road and pavement kinds flip with the flag (merged ones are FLAT either way)
        const g1 = { name: 'premises:ground', userData: { mirFlatOut: true }, visible: true }, g2 = { name: 'premises:houses', userData: {}, visible: true },
          g3 = { name: 'x:ground', userData: { mirFlatOut: true }, visible: true }, sc = { children: [{ name: 'premises', children: [g1, g2] }, { name: 'other', children: [g3] }] }, hid = [];
        let run = false;
        try { M.premFlat = true; W.mirrorPremFlat(sc, hid);
          const onK = ['road:12', 'pave:3', 'road:merged', 'pavement:merged', 'rail:1'].map(n => W.mirrorKind({ name: n, userData: {} }).flat);
          M.premFlat = false; const offK = ['road:12', 'pave:3', 'road:merged', 'pavement:merged', 'rail:1'].map(n => W.mirrorKind({ name: n, userData: {} }).flat);
          run = hid.length === 1 && hid[0] === g1 && g1.visible === false && g2.visible === true && g3.visible === true && M.premN === n0 + 1
            && onK.join() === 'true,true,true,true,false' && offK.join() === 'false,false,true,true,false';
        } finally { M.premFlat = p0; M.premN = n0; W.mirrorKind({ name: 'road:0', userData: {} }); }
        verdict(run && p0 === true && typeof M.premN === 'number'
          && /MIR\.premFlat = !\/\[\?&\]mirprem=0\(\?:&\|\$\)\/\.test\(S\);/.test(w) && w.indexOf('premFlat: true, premN: 0') >= 0
          && (w.match(/if \(MIR\.premFlat\) mirrorPremFlat\(scene, hiddenObj\);/g) || []).length === 2
          && w.indexOf("const MIR_FLAT1 = /^(road:|pave:|pavement:)/; let MIR_FLAT = MIR_FLAT0, MIR_KIND = new WeakMap();") >= 0
          && w.indexOf('MIR_FLAT0 = /^(road:merged|pave:merged|pavement:)/') >= 0
          && w.indexOf('function mirrorFlatKinds() { const f = MIR.premFlat ? MIR_FLAT1 : MIR_FLAT0; if (f !== MIR_FLAT) { MIR_FLAT = f; MIR_KIND = new WeakMap(); KEEP.v = -1; } }') >= 0
          && w.indexOf('CULLED.length = 0; mirrorFlatKinds();') >= 0
          && w.indexOf("if (r.name !== 'premises') continue;") >= 0 && w.indexOf('if (o.userData.mirFlatOut && o.visible) { o.visible = false; list.push(o); MIR.premN++; }') >= 0
          && rp.indexOf("for (const k of ['ground', 'lots', 'roads', 'traffic']) G[k].userData.mirFlatOut = true;") >= 0,
          'flat parts out: ON by default (?mirprem=0 = off); on, the airfield\'s ground, lots, roads and traffic groups are hidden in both capture paths and every road / pavement mesh, merged or not, is FLAT'); }
      // SUN-MIRROR (the user 26 Dec: 'pixel thing unacceptable' - the craft's shadow map cut the sun glint in squares): the directional lights' specular is lit
      // UNSHADOWED and dimmed by what the mirror sees on the reflected ray (the capture's scene against its sky, the hull's aeroplane), falling back to the
      // shadow by the mirror's weight (wCapK 0 = exactly the shadowed glint of before); the column's diffuse keeps the shadow; ON by default, ?sunmir=0 = before
      { const has = t => w.indexOf(t) >= 0;
        verdict(/const SUNMIR = \(typeof location !== 'undefined' && \/\[\?&\]sunmir=0\(\?:&\|\$\)\/\.test\(location\.search \|\| ''\)\) \? 0 : 1;/.test(w)
          && has('uWSunMir: { value: SUNMIR }') && has('uniform float uWSunMir;')
          && has('wDirF = 1.0; wSunC0 = directLight.color;')
          && has('if (wSM) { wS = dot(wCS, vec3(1.0)) / max(dot(wSunC0, vec3(1.0)), 1.0e-6); directLight.color = wSunC0; }')
          && has('if (wSM) { wSunSp += wDd; wSunShd += wDd * (1.0 - wS); directLight.color = wCS; }')
          && has('reflectedLight.directDiffuse += directLight.color * saturate(dot(wUpN, directLight.direction)) * BRDF_Lambert(wDiff);')
          && has('wCapO = mmask * clamp(2.0 - mr.a, 0.0, 1.0);') && has('wCapK = edge * mPlane * uWMirror4.x;')
          && has('wCapO = max(wCapO, smoothstep(0.06, 0.35, hr.a)')
          && has('if (uWSunMir > 0.5) reflectedLight.directSpecular -= mix(wSunShd, wSunSp * wCapO, clamp(wCapK, 0.0, 1.0));'),
          'sun-mirror: the glint unshadowed, dimmed by the mirror\'s scene and the hull\'s aeroplane on the reflected ray, the shadow by the mirror\'s missing weight; the column keeps its shadow; ?sunmir=0 = before'); }
      // HULL-SHORE (A0 27 Dec: the PC-6 on floats, dry to wet - 34 frames with no reflection where it already lay on the water): neither the centre nor the eye over the
      // drawn water, the hull asks the level where the reflection lies (the ring at its radius, the eye-to-aircraft line), as hullWet asks for the water; ?hullshore=0 = before
      { const app = src('src/viewer/app.js'), i0 = w.indexOf('const hullShoreC'), i1 = w.indexOf('function hullOff('); let fn = false;
        try { const mk = new Function('HULL', w.slice(i0, i1 > i0 ? w.indexOf('\n  }\n', w.indexOf('function hullShore(')) + 4 : i0) + ' return hullShore;'), H = { shoreN: 0 }, hs = mk(H);
          const lake = (x, z) => x > 10 ? 12.5 : null, e = { x: -40, z: 0 };   // the water east of x = 10 at 12.5 m; the aircraft's centre at x = 4 (dry), radius 7
          const y1 = hs(lake, e, { x: 4, z: 0 }, 7, 0), y2 = hs(lake, e, { x: 4.5, z: 0 }, 7, 100), n2 = H.shoreN, y3 = hs(lake, e, { x: -30, z: 0 }, 7, 400);
          fn = y1 === 12.5 && y2 === 12.5 && n2 === 1 && y3 === null; } catch (er) { fn = false; }
        verdict(fn && w.indexOf('if (!finY(waterY)) { waterY = hullShore(opts.levelAt, camera.position, C, HULL.r, t0);') >= 0
          && w.indexOf("(!finY(waterY) && !(HULL.shore && typeof opts.levelAt === 'function'))") >= 0 && /\[\?&\]hullshore=0/.test(w)
          && app.indexOf('levelAt: WF.waterDrawY || null') >= 0,
          'hull-shore: no level under the centre or the eye - the hull asks it where its reflection lies (ring + eye line), kept under 2 m / 0.25 s; dry far from the water stays off; ?hullshore=0 = before'); }
      // LAKE-REACH (the user, 20 Dec: "105 m ok for now. Have an option in the UI"): the menu's row moves the lake's inland fade alone, live
      { const M = W.mirror, l0 = M.lakeIn, r0 = M.ringIn; W.set({ lakeReach: 'far' }); const far = M.lakeIn; W.set({ lakeReach: 'near' }); const near = M.lakeIn;
        W.set({ mirror: M.mode }); const kept = M.lakeIn; M.lakeInQ = true; W.set({ lakeReach: 'far' }); const named = M.lakeIn; M.lakeInQ = false;
        verdict(l0 === 105 && near === 105 && far === 150 && M.ringIn === r0 && kept === 105 && named === 105,
          `the lake's mirror is gone by ${near} m from its shore, by ${far} m with 'lake reflections: far'; the sea's ${r0} m stays, and ?mirlakein= is left alone`); M.lakeIn = l0; }
      // BLACK SKY (25 Dec; the user saw the sky flicker blue-black in the test windows, black while the camera moved): the capture's sky pass walks the dome at the
      // MIRRORED eye, and under MATONCE (app.js: one walk a frame, before the capture) the main pass never walks it back - the dome and the cloud quad must be walked
      // back under their own parents in mirrorRender, right where they are given back
      { const mp7 = w.slice(w.indexOf('function mirrorRender('), w.indexOf('function obliqueClip('));
        verdict(/if \(skyPar\) \{ const sky = opts\.sky; sky\.position\.set\(0, 0, 0\); skyPar\.add\(sky\); sky\.updateMatrixWorld\(true\); \}/.test(mp7) && /par\.add\(cq\); cq\.updateMatrixWorld\(true\);/.test(mp7)
          && mp7.indexOf('skyPar.add(sky); sky.updateMatrixWorld(true)') < mp7.indexOf('renderer.render(scene, mc)'),
          'the mirror gives the sky dome and the cloud quad back WALKED (their matrixWorld under their own parents), before the scene\'s capture and the main pass: no black sky on a frame that captures');
      }
      // LAKES KEEP THE FULL MIRROR (the user, 20 Oct) and the hull's reflection is off with the mirror (A0, 22 Oct: OFF = the sky only)
      { const mp3 = w.slice(w.indexOf('function mirrorRender('), w.indexOf('function obliqueClip('));
        verdict(/let ringW = 1; const lake = Math\.abs\(waterY - MIR\.seaY\) > 0\.5, RG = RING && !lake;/.test(mp3) && /const skipList = RG && MIR\.ringSkip \?/.test(mp3) && /mc\.far = Math\.min\(camera\.far, RG \? MIR\.ringFar : MIR\.far\);/.test(mp3),
          "lakes keep today's full mirror: a plane over the sea's level is a lake - today's height fade and capture (grass and cover in it), the inland dissolve only");
        verdict(/if \(!PROTO\.hull \|\| MIR\.mode === 'off' \|\|/.test(w), "the aircraft's own reflection only while the mirror is not OFF (OFF = the sky; the shadow stays everywhere)"); }
      // THE RING READS THE COAST FIELD (G2839, FRAMECOST 23 Oct: the probe search's terrainH / waterDrawY streamed the ground raster at
      // the taxi): the distances from the island's own coast and lake bytes on the CPU; the probe search only without them
      verdict(typeof W.setCoast === 'function' && /if \(CO\.G && CO\.coast\) return ringFromField\(eye, planeY\);/.test(w) && /WATER\.setCoast\(ISLA\.grid, ISLA\.coast, lakeR\)/.test(rw),
        "the ring's distances to land and water come from the coast and lake fields on the CPU (no terrain queries, no streaming)");
      // G2839 ONE SKY: the probe's lookup lobe scaled under the mirror's weight (MIR.skyK, 1 = today's lobe: nothing changes without it)
      verdict(W.mirror.skyK === 1 && /uniform vec4 uWSky;/.test(W.GLSL.frag) && /getIBLRadiance\( geometryViewDir, nn, material\.roughness \* mix\(1\.0, uWSky\.x, uWMirror4\.x\) \)/.test(w) && /if \(U\) \{ U\.uWSky\.value\.x = MIR\.skyK;/.test(w) && /iblRadiance \*= mix\(1\.0, uWSky\.y, uWMirror4\.x\);/.test(w) && W.mirror.skyGain === 0 && /U\.uWSky\.value\.y = MIR\.skyGain > 0 \? MIR\.skyGain : PROTO\.ring && MIR\.mode === 'auto' && !MIR\.ringSky \? 1 \/ Math\.max\(0\.05, \(scene && scene\.environmentIntensity\) \|\| 1\) : 1;/.test(w),
        `one sky: under the mirror's weight the probe's lobe scales by MIR.skyK (${W.mirror.skyK}: today's lobe by default) and its level rises to the capture's (1 / the scene's environmentIntensity under the ring; 1 elsewhere)`);
      verdict(/if \(WATER\.proto && WATER\.proto\.seaOff && Number\.isFinite\(wl\) && Math\.abs\(wl\) < 0\.05\) wl = null;/.test(app) && /WATER\.proto && WATER\.proto\.hull && WATER\.hullRender/.test(app) && /if \(WSH && WSH\.proto && WSH\.proto\.shadow\) water\.receiveShadow = true;/.test(rw),
        "the switch: the sea's mirror off (lakes kept), the hull capture under b, the sea receiving the shadow under c");
      // perspBounds with a view offset is the frustum PerspectiveCamera.updateProjectionMatrix makes (the hull's oblique clip bends THAT one)
      const cam = (view) => ({ near: 0.5, fov: 60, zoom: 1, aspect: 16 / 9, view });
      const full = W.perspBounds(cam(null)), all = W.perspBounds(cam({ enabled: true, fullWidth: 1920, fullHeight: 1080, offsetX: 0, offsetY: 0, width: 1920, height: 1080 }));
      const right = W.perspBounds(cam({ enabled: true, fullWidth: 1920, fullHeight: 1080, offsetX: 960, offsetY: 540, width: 960, height: 540 }));
      const close = (a, b) => Math.abs(a - b) < 1e-9;
      verdict(full.every((v, i) => close(v, all[i])) && close(full[0], -full[1]) && close(right[0], 0) && close(right[1], full[1]) && close(right[2], 0) && close(right[3], full[3]),
        `perspBounds: no offset = the symmetric frustum, a whole-frame offset the same, the lower-right quarter [0, ${right[1].toFixed(3)}] x [0, ${right[3].toFixed(3)}]`); }
  }
  // WATER-FX-FIX (G2834-G2835, objective 5 - the user saw no spray and no wake on float landings, gamer, the worker live):
  // the float's water level crosses the worker (the spray's y was NaN without it) and the wake's foam is drawn on every tier
  { const sh = src('src/viewer/sim_host.js'), sl = src('src/viewer/sim_link.js'), app = src('src/viewer/app.js'), w = src('src/viewer/water.js');
    verdict(/floats: HY\.floats\.map\(fx => \(\{ side: fx\.side, wet: fx\.wet, h: fx\.h,/.test(sh) && /a\.wet = b\.wet; if \(Number\.isFinite\(b\.h\)\) a\.h = b\.h;/.test(sl),
      "the worker's snapshot carries each float's water level and the page takes it (the spray's y)");
    verdict(/if \(!Number\.isFinite\(fx\.h\)\) fx\.h = world\.waterH \? world\.waterH\(eK\[0\], eK\[2\]\) : 0;/.test(app),
      'the spray never throws from a missing level (the drawn water under the keel)');
    const fb = w.slice(w.indexOf('if (uWMisc.w > 0.5) {'), w.indexOf('vec3 wV = normalize(vViewPosition);'));
    const gateEnd = fb.indexOf('wFoam = clamp(crest + lap, 0.0, 1.0);');
    verdict(gateEnd > 0 && fb.indexOf('float fieldFoam =') > gateEnd && /if \(wIn\.z > 0\.001\) \{/.test(fb) && /wFoam = clamp\(wFoam \+ fieldFoam, 0\.0, 1\.0\);/.test(fb),
      "the wake's foam (the field's) is drawn on every tier; the whitecaps and the shore's lap stay the full tier's"); }
  let mono = true, bounded = true, prev = -1;
  for (const U10 of [0, 2, 5, 10, 20, 30]) {
    prev = -1;
    for (const fp of [0.001, 0.01, 0.05, 0.2, 1, 5, 20, 100, 1000]) {
      const s2 = W.sigma2JS(fp, U10, 12);
      if (s2 < prev - 1e-12) mono = false; prev = s2;
      if (s2 < 0 || s2 > 0.003 + 0.00512 * U10 + 1e-12) bounded = false;
      const r = W.roughJS(s2); if (r < 0.05 || r > 1) bounded = false;
    }
  }
  verdict(mono, 'sigma^2 grows with the footprint');
  let monoU = true; for (const fp of [0.01, 1, 100]) { let p = -1; for (const U of [0, 5, 10, 20]) { const s = W.sigma2JS(fp, U, 12); if (s < p - 1e-12) monoU = false; p = s; } }
  verdict(monoU, 'sigma^2 grows with the wind');
  verdict(bounded, 'sigma^2 inside Cox-Munk\'s total, roughness inside [0.05, 1]');
  const far = W.sigma2JS(1000, 7, 12), near = W.sigma2JS(0.002, 7, 12);
  verdict(far > 0.9 * (0.003 + 0.00512 * 7) && near < 0.1 * (0.003 + 0.00512 * 7), `at 7 m/s: the horizon's sigma^2 ${f(far, 4)} (roughness ${f(W.roughJS(far), 2)}), the dock's ${f(near, 5)} (roughness ${f(W.roughJS(near), 2)})`);
}

// ---- 4. THE TILE ------------------------------------------------------------
console.log('\n4. THE TILE');
{
  const a = W.bakeTile(64, 12345), b = W.bakeTile(64, 12345);
  const N = a.N; let same = true, nan = false;
  for (let i = 0; i < a.data.length; i++) { if (a.data[i] !== b.data[i]) same = false; if (Number.isNaN(a.data[i])) nan = true; }
  verdict(same && !nan, `deterministic (${N}x${N}, two bakes byte-equal), no NaN`);
  // (PERF-WORLDBUILD, 23 Nov 2026) the bake in steps - a yield wherever a host could ask for one - is the one-task bake
  if (!W.bakeTileSteps) verdict(false, 'WATER.bakeTileSteps is missing (the tile in steps)');
  else { const g = W.bakeTileSteps(64, 12345, () => true); let ny = 0, r; for (;;) { r = g.next(); if (r.done) break; ny++; }
    const c = r.value; let eq = c.data.length === a.data.length && c.hmax === a.hmax; for (let i = 0; eq && i < a.data.length; i++) if (a.data[i] !== c.data[i]) eq = false;
    verdict(eq && ny >= N, `the bake in steps is the one-task bake byte for byte (${ny} yields: every row)`); }
  // periodic: the bake is a sum of integer waves, so the analytic slope at u = 0 and u = 1 is the same
  // sample - the texel grid never reaches u = 1 (texel N would be texel 0). Check the wrap by re-baking
  // the first row's analytic form against the last row's continuation: the row-to-row step at the seam
  // must be no larger than the typical step inside.
  let inner = 0, seam = 0;
  for (let i = 0; i < N; i++) {
    for (let j = 1; j < N; j++) inner += Math.abs(a.data[(j * N + i) * 4] - a.data[((j - 1) * N + i) * 4]);
    seam += Math.abs(a.data[i * 4] - a.data[((N - 1) * N + i) * 4]);
  }
  inner /= N * (N - 1); seam /= N;
  verdict(seam < 2.5 * inner + 1, `periodic across the seam: mean step ${f(seam, 2)} at the wrap vs ${f(inner, 2)} inside`);
  let mx = 0, mz = 0; for (let p = 0; p < N * N; p++) { mx += a.data[p * 4] / 255 * 2 - 1; mz += a.data[p * 4 + 1] / 255 * 2 - 1; }
  mx /= N * N; mz /= N * N;
  verdict(Math.abs(mx) < 0.02 && Math.abs(mz) < 0.02, `zero-mean slope (${f(mx, 3)}, ${f(mz, 3)})`);
}

// ---- 5. THE FIELD (H7, G460.8) ----------------------------------------------
console.log('\n5. THE FIELD');
{
  const w = src('src/viewer/water.js'), app = src('src/viewer/app.js');
  verdict(typeof W.stamp === 'function' && typeof W.fieldStep === 'function' && typeof W.fieldOn === 'function' && W.field && W.FIELD_N === 384 && W.FIELD_M === 192, `the field's API (stamp / fieldStep / fieldOn), ${W.FIELD_N}^2 texels over ${W.FIELD_M} m`);
  // THE DISPERSIVE STEP (G460.10): the kernel's response to a plane wave is |k| in its band, never negative
  // (a negative response is an exponentially growing mode), sums to zero (no DC restoring force), and the
  // fine level's highest mode is far from the leapfrog's limit
  { const P = W.KERN_P, K = W.fieldKernel(P), gain = W.fieldKernelGain(K, P);
    let mn = 1e9, mx = 0; for (let k = 0.05; k <= 3.15; k += 0.05) { const r = W.kernelResponse(K, P, k) * gain; mn = Math.min(mn, r); mx = Math.max(mx, r); }
    let mnD = 1e9; for (let k = 0.1; k <= 3.15; k += 0.1) { let r = 0; for (let i = -P; i <= P; i++) for (let j = -P; j <= P; j++) r += K[Math.abs(i) * (P + 1) + Math.abs(j)] * Math.cos(k * (i + j) / Math.SQRT2); mnD = Math.min(mnD, r * gain); }
    verdict(mn >= 0 && mnD >= 0, `the kernel's response is never negative (min ${f(mn, 4)} on the axis, ${f(mnD, 4)} on the diagonal)`);
    verdict(Math.abs(W.kernelSum(K, P)) < 1e-6, `the kernel sums to zero (${W.kernelSum(K, P).toExponential(1)})`);
    const r02 = W.kernelResponse(K, P, 0.2) * gain / 0.2, r05 = W.kernelResponse(K, P, 0.5) * gain / 0.5, r10 = W.kernelResponse(K, P, 1.0) * gain / 1.0;
    verdict(Math.abs(r05 - 1) < 1e-6 && r10 > 0.85 && r10 < 1.2 && r02 > 0.4, `the response is |k| over the band: ${f(r02, 2)} |k| at lambda 31 texels, ${f(r05, 2)} at 12.6, ${f(r10, 2)} at 6.3`);
    const dx0 = W.FIELD_M / W.FIELD_LEVELS[0].N, wdt = Math.sqrt(9.81 / dx0 * mx) / 30;
    verdict(wdt < 0.5, `the fine level's highest mode: omega dt = ${f(wdt, 3)} at the 1/30 s clamp (< 0.5)`);
    verdict(W.FIELD_LEVELS.length === 2 && W.FIELD_LEVELS[1].N * 4 === W.FIELD_LEVELS[0].N && W.field.nu > 0, `two levels over ${W.FIELD_M} m (${W.FIELD_LEVELS.map(l => l.N).join(' / ')}: ${f(dx0, 2)} / ${f(W.FIELD_M / W.FIELD_LEVELS[1].N, 1)} m texels), viscosity ${W.field.nu}`);
    verdict(/vec2 sl = vec2\(hx, hz\) \/ \(2\.0 \* uDx\) \+ vec2\(hx1, hz1\) \/ \(2\.0 \* uDx1\);/.test(w), "the derive pass sums both levels' slopes"); }
  verdict(W.field.tau > 2 && W.field.tau < 30 && W.field.foamTau > 0.5 && W.field.foamTau < 10 && /Math\.exp\(-dtc \/ F\.tau\), Math\.exp\(-dtc \/ F\.foamTau\)/.test(w), `damping per SECOND: a wave's e-fold ${W.field.tau} s, the foam's ${W.field.foamTau} s (never per frame)`);
  // a stamp must displace h AND h_prev (a change of h alone is read by the leapfrog as a velocity: the crater deepens)
  verdict(/gl_FragColor = vec4\(hn \+ ds, h \+ ds, clamp\(fn, 0\.0, 1\.0\), 1\.0\);/.test(w), 'a stamp displaces h and h_prev together (never a velocity)');
  verdict(/float rim = smoothstep\(0\.0, uK\.w, e\);/.test(w) && W.field.rim >= 0.02, `the absorbing rim (${W.field.rim} of the box)`);
  verdict(/gl_FragColor = vec4\(clamp\(sl \/ 4\.0 \+ 0\.5, 0\.0, 1\.0\), foam, 1\.0\);/.test(w) && /\(t\.rg \* 2\.0 - 1\.0\) \* 2\.0/.test(W.GLSL.frag), 'the derive pass writes the slot\'s encode (slope over [-2, 2]) and the shader decodes the same');
  verdict(/renderer\.setClearColor\(0x000000, 0\)/.test(w), 'the state is cleared to 0 on first use (not the scene\'s sky colour)');
  verdict(/F\.out = mk\(FIELD_N, THREE\.HalfFloatType\);/.test(w), 'the slot is half float (a byte slot cannot hold a zero slope: 127.5 rounds to a tilt over the whole box)');
  // the caller's render target is read BEFORE the first-use clears and restored after the passes (read after
  // them, the first step handed app.js the state target and the canvas froze: h7l/h7m)
  { const fs = w.slice(w.indexOf('function fieldStep('), w.indexOf('function fieldOn('));
    const iP = fs.indexOf('const prevT = renderer.getRenderTarget()'), iC = fs.indexOf('if (!F.ready)'), iR = fs.indexOf('renderer.setRenderTarget(prevT)');
    verdict(iP > 0 && iC > iP && iR > iC, 'fieldStep reads the caller\'s target before its clears and restores it after its passes'); }
  // the emitters in app.js: the press under a wet hull, the ring on touchdown, the foam on the chine; the ribbons retired
  verdict(/WT\.stamp\([^\n]*'press'\)/.test(app) && /WT\.stamp\([^\n]*'ring'\)/.test(app) && /WT\.stamp\([^\n]*'foam'\)/.test(app), 'app.js stamps press / ring / foam from the hydro\'s own numbers');
  verdict(/const ribbons = \[\];/.test(app) && !/rb\.trail\.push/.test(app), 'the wake ribbons are retired (the field carries the wake)');
  verdict(/WATER\.fieldStep\(THREE, renderer, cgF\[0\], cgF\[2\], running \? fdt : 0, cv\[0\], cv\[2\]\)/.test(app) && /WATER\.fieldOn\(want\)/.test(app), 'app.js steps the field at the CG (with its velocity) every frame while a floatplane is over water, on the frame\'s own dt (G586)');
  // THE THIRD WAY IN (2026-09-22, G498): a surfaced whale within 150 m of the eye sets
  // WATER.field.ask, so a LANDPLANE low over a pod gets the wake and the splash too (the user:
  // "at close range, the whales should trigger the water surface effects, just like the planes").
  // The rule this line has always held is UNCHANGED in substance - the field does not run for
  // nothing - so the ask is checked to EXPIRE: a flag nobody clears would be a field that never
  // stops. GATE ANIMALS rule 9 holds the other end (who sets it, and that the premises host is
  // the only thing that does).
  // THE FOURTH (G2090, WATER-LOOK): a landplane's WET BODY in contact (its belly, a tyre, a wing tip: the solver's
  // wetFx records) asks for it too, and that ask EXPIRES as well - 10 s past the last contact read, set only where a
  // read found contacts
  verdict(/WATER\.fieldStep && !inGarage && \(sim\.hydro \|\| WATER\.field\.force \|\| wAsk \|\| wWet\)/.test(app) &&
    /const wWet = waterFx && waterFx\.wetUntil > performance\.now\(\)/.test(app) &&
    /if \(!n\) \{[^\n]*return false; \}\n\s*W\.any = true; waterFx\.wetUntil = performance\.now\(\) \+ 10000;/.test(app),
    'without hydro the field runs only when the dev panel forces it, something ASKS for it, or the wet body is in contact (each ask expires)');
  verdict(/const wAsk = window\.WATER && WATER\.field && WATER\.field\.ask && performance\.now\(\) - WATER\.field\.ask < 500/.test(app),
    'the ask EXPIRES (half a second) and is read off window.WATER (a bare WATER throws where the layer is absent - GATE UISMOKE caught exactly that)');
}

// ---- 6. THE SPRAY (H7.1, G460.9) ---------------------------------------------
console.log('\n6. THE SPRAY');
{
  const SP = require('../src/viewer/spray.js'); const app = src('src/viewer/app.js'), b = src('tools/build.js');
  verdict(typeof SP.make === 'function' && SP.KIND && SP.KIND.droplet && SP.KIND.puff, 'spray.js loads headless: make + the two kinds');
  // G2838: kind 1 ('puff') is the HEAVY DROP - ballistic, never growing - and a faint mist (kind 2) rides with a quarter of them
  verdict(SP.KIND.puff.gravity === 1 && SP.KIND.puff.grow === 1 && SP.KIND.puff.drag < 1 && SP.KIND.puff.size[1] < 0.1 && SP.KIND.mist && SP.KIND.mist.id === 2 && /kind < 1\.5/.test(SP.GLSL.frag) && /iA\.w < 1\.5/.test(SP.GLSL.vert) && /WTi\.stamp\(D\.p\[q \* 3\], D\.p\[q \* 3 \+ 2\], 0\.2 \+ 3 \* D\.size\[q\], -0\.01, 0\.5, 'ring'\)/.test(app),
    `the puff is a heavy drop (gravity ${SP.KIND.puff.gravity}, grow ${SP.KIND.puff.grow}, ${SP.KIND.puff.size.join('-')} m), streaked, ringing the water where it lands; a faint mist beside`);
  for (const k of ['droplet', 'puff', 'mist']) { const K = SP.KIND[k];
    verdict(K.life[0] > 0 && K.life[1] >= K.life[0] && K.size[0] > 0 && K.size[1] >= K.size[0] && K.grow >= 1 && K.drag >= 0 && K.gravity >= 0 && K.gravity <= 1, `${k}: life ${K.life.join('-')} s, size ${K.size.join('-')} m, grow ${K.grow}, drag ${K.drag}, gravity ${K.gravity}`); }
  // the log-depth chunks: the renderer runs a logarithmic depth buffer and a ShaderMaterial without them fails every depth test (h7t: nothing drew)
  verdict(/#include <logdepthbuf_pars_vertex>/.test(SP.GLSL.vert) && /#include <logdepthbuf_vertex>/.test(SP.GLSL.vert) && /#include <logdepthbuf_pars_fragment>/.test(SP.GLSL.frag) && /#include <logdepthbuf_fragment>/.test(SP.GLSL.frag), 'the sprite shader splices the log-depth chunks (both stages)');
  verdict(/#include <tonemapping_fragment>/.test(SP.GLSL.frag) && /#include <colorspace_fragment>/.test(SP.GLSL.frag), 'the sprite shader ends in three\'s tone-mapping and colour-space chunks');
  verdict(/attribute vec3 iVel/.test(SP.GLSL.vert) && /uStretch/.test(SP.GLSL.vert), 'the sprite is stretched along its velocity');
  verdict(/uSunV/.test(SP.GLSL.frag) && /uSkyCol/.test(SP.GLSL.frag) && !/AdditiveBlending/.test(src('src/viewer/spray.js')), 'the sprite is lit by the sun and the sky, alpha-blended (never additive)');
  verdict(/SPRAY\.make\(THREE, NP\)/.test(app) && /sprayEmit\(D, 1,/.test(app) && /sprayEmit\(D, 0,/.test(app) && /S\.light\(/.test(app), 'app.js draws the spray through spray.js (both kinds emitted, lit each frame)');
  verdict(/'water\.js', 'spray\.js'/.test(b), 'build.js lists spray.js beside water.js');
  verdict(/F\.sta\[0\]\.K/.test(app) && /'press'\); \}/.test(app), 'the bow wave: a press ahead of the stem while under way');
  // THE CHINE SHEETS (G460.10): a parametric surface per chine off the spray-root stations, the droplets off its edge
  verdict(typeof SP.makeSheets === 'function' && /#include <logdepthbuf_vertex>/.test(SP.GLSL.sheetVert) && /#include <logdepthbuf_fragment>/.test(SP.GLSL.sheetFrag) && /#include <tonemapping_fragment>/.test(SP.GLSL.sheetFrag), 'spray.js makes the chine sheets (log-depth + tone-mapping chunks)');
  // THE SHEETS REFINED (G2837, the user 18 Oct: "too low poly model, too flat, not transparent enough"): three layers, a smooth
  // resample of the roots, a thin film's alpha (clear face-on, denser at grazing), soft at the waterline, the translucent sun
  // THE SPRAY, VIOLENT (G2837b / G2838b, the user 22 Oct: "much too calm ... static 'wings' ... the round droplets much too big - small,
  // but heavy"): the drops 3-12 mm and never under ~1 px (their alpha takes the rest), streaked by a frame's motion; the sheet's shape
  // gusts per root and in time and is shaken out of its arc, its holes travel, and it sheds chunks in bursts
  { const S3 = require('../src/viewer/spray.js');
    verdict(S3.KIND.droplet.size[1] <= 0.01 && S3.KIND.puff.size[1] <= 0.015 && /uniform float uStretch; uniform float uMinNdc;/.test(S3.GLSL.vert) && /if \(ndc < uMinNdc && ndc > 0\.0\)/.test(S3.GLSL.vert) && /\* vK;/.test(S3.GLSL.frag)
      && /float holes = smoothstep\(0\.50, 0\.66, fbm\(/.test(S3.GLSL.sheetFrag) && /set\(i, roots, out, up, uo, uu, strength, t, gust\)/.test(src('src/viewer/spray.js')) && /const burst = 1 \+ 0\.6 \* gust/.test(src('src/viewer/spray.js'))
      && /SHED CHUNKS/.test(app) && /const SPRAY_N = 1400,/.test(app) && /const SPRAY_K = 0\.77, uo = 0\.45 \* V \* SPRAY_K, uu = Math\.min\(2\.6, 0\.22 \* V\) \* SPRAY_K;/.test(app),
      `the spray, violent: drops ${S3.KIND.droplet.size.join('-')} / ${S3.KIND.puff.size.join('-')} m held at ~1 px and streaked; the sheets gust, shake, tear in travelling holes and shed chunks`); }
  { const S2 = require('../src/viewer/spray.js'), fr = S2.GLSL.sheetFrag, vt = S2.GLSL.sheetVert;
    verdict(/attribute float aL;/.test(vt) && /varying vec3 vVP;/.test(vt) && /float graze = pow\(1\.0 - abs\(dot\(N, Vd\)\), 1\.3\);/.test(fr) && /float root = smoothstep\(0\.0, 0\.07, v\);/.test(fr) && /float through = pow\(max\(0\.0, dot\(-Vd, uSunV\)\), 5\.0\);/.test(fr) && /float speck = /.test(fr),
      'the chine sheets: three layers, a thin film (clear face-on, dense at grazing), soft at the waterline, torn into speckle, the sun through them'); }
  verdict(/SPRAY\.makeSheets\(THREE, nF \* 2, 24, 14\)/.test(app) && /F\._chineSta/.test(app) && /SH\.set\(si, roots, \[ox, 0, oz\], \[0, 1, 0\], uo, uu, strength, waterFx\.t \+ si \* 7\.3, gust\)/.test(app) && /D\.sheets\.commit\(waterFx\.t\)/.test(app), 'app.js builds two sheets per float off the wet chine stations and commits them each frame');
  verdict(/uu - 9\.81 \* t \+ (?:0\.3|1\.2|0\.8) \* Math\.random\(\)/.test(app), "the droplets peel off the sheet's far edge with its velocity (G2838b: a wider spread)");
  // THE FLOAT TRUSS REACHES THE GAME (G460.10, the user: "the cessna does not draw its float support structure")
  const join = src('tools/_cage_join.js');
  verdict(/pt\.kind === 'floatStrut';\s*\/\/ G460\.10/.test(join), "the join lists floatStrut among the truss kinds (its members exported for app.js's two-end follow)");
}

// ---- 7. THE BAYS (BAY-MIRROR, 2026-11-03) ------------------------------------
// The user: "we would need to treat the bays as lakes for the reflections I think, especially the main south bay, where the
// cannery and the hydroplants are". The island's shelter (28_island.js: the wind's fetch traced upwind along 16 headings,
// averaged, smoothstep 0.15 -> 0.40) scales the sea's felt trains in waterH and, from the same bytes, the shader's swell, its
// ripple row (toward the lake's), its whitecaps and the mirror ring's weight. Held here: the field on Jolene (the bays calm,
// the open sea exactly 1, the mouth smooth), waterH byte-identical on open water and k x the sum in between, the water's CPU
// copy equal to the core's (one source), the shader's terms, and the analytic world untouched.
console.log('\n7. THE BAYS');
{
  const w = src('src/viewer/water.js');
  // the analytic world: no shelter, waterH as it was
  { const A = CORE.makeWorld(0); A.setSea({ A: 0.09, L: 10, dir: 0.4 });
    verdict(A.calmField() === null && A.calmAt(123, 456) === 1, 'the analytic world has no shelter (calmField null, calmAt 1): its sea is as it was'); }
  let IW = null; try { IW = require('./island_node.js').islandWorld('jolene'); } catch (e) { IW = null; }
  verdict(!!IW, 'Jolene composes in node (the shelter is read on the shipped island)');
  if (IW) {
    const t0 = Date.now(), F = IW.calmField(), ms = Date.now() - t0;
    verdict(F && F.cell === 100 && F.calm instanceof Uint8Array && F.calm.length === F.w * F.h && F.w > 100 && F.h > 100,
      `the shelter: ${F && F.w} x ${F && F.h} cells of ${F && F.cell} m, built once on first use in ${ms} ms`);
    let n = 0, one = 0; for (let q = 0; q < F.calm.length; q++) if (!F.land[q]) { n++; if (F.calm[q] === 255) one++; }
    verdict(one / n > 0.95, `the open sea untouched: ${(100 * one / n).toFixed(1)} % of the sea's cells at calm 1 exactly`);
    // the named places (game metres): the main south bay (the fjord: Purple Lake's powerhouse at its head, the canneries) and
    // Port Chester (Metlakatla's bay) calm; the fjord's mouth, the open west sea, the far sea at exactly 1
    const P = { 'the south fjord, its head': [-500, -5800, 0], 'the south fjord, mid': [300, -3600, 0], 'Port Chester, its head': [-1350, -8550, 0],
                'the south fjord, its mouth': [2500, 1300, 1], 'the open west sea': [-10500, -9000, 1], 'the far sea': [20000, -10000, 1] };
    for (const k in P) { const [x, z, want] = P[k], c = IW.calmAt(x, z), sea = IW.waterH(x, z) === 0;
      verdict(sea && (want ? c === 1 : c < 0.05), `${k} (${x}, ${z}): calm ${f(c)} (${want ? 'open: 1 exactly' : 'sheltered: under 0.05'})`); }
    // the mouth is a dissolve: from the fjord's head down to the open sea the calm never steps more than 0.25 in 100 m
    { let prev = null, worst = 0; for (let s = 0; s <= 90; s++) { const x = -500 + (3500 + 500) * s / 90, z = -5800 + (3000 + 5800) * s / 90;
        if (IW.waterH(x, z) !== 0) { prev = null; continue; } const c = IW.calmAt(x, z); if (prev !== null) worst = Math.max(worst, Math.abs(c - prev)); prev = c; }
      verdict(worst <= 0.25, `the fjord's mouth is a dissolve: the steepest step along the fjord ${f(worst)} per ~98 m (<= 0.25)`); }
    // waterH: the felt sum x waveK (ripple + (1 - ripple) x calm) - the same doubles on open water (k 1 is never multiplied),
    // the wind's ripple in a calm bay (A0, 3 Nov: "CALMER, not dead glassy whatever the wind"), glassy only in calm air
    IW.setSea({ A: 0.09, L: 10, dir: 0.4 });
    const RIP = F.dials.ripple;
    verdict(RIP > 0 && RIP < 1 && IW.waveK(-500, -5800) === RIP && IW.waveK(-10500, -9000) === 1,
      `the wind's ripple kept in a bay: waveK ${f(IW.waveK(-500, -5800), 2)} at the fjord's head (the dial ${RIP}), 1 on the open sea`);
    const raw = (x, z, t) => { let y = 0; for (const tr of IW.sea.W) if (tr.felt !== false) y += tr.A * CORE.CORE_MATH.cos(tr.k * (tr.dx * x + tr.dz * z) - tr.om * t + tr.ph); return y; };
    let same = 0, ratio = 0, bayN = 0, nm = 0, seed = 7; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < 4000; i++) { const x = -14000 + 32000 * rnd(), z = -30000 + 40000 * rnd(), t = 1e4 * rnd(); if (IW.waterH(x, z) !== 0) continue;
      const k = IW.waveK(x, z), h = IW.waterH(x, z, t), r = raw(x, z, t); nm++;
      if (k === 1 && h === r) same++; else if (k < 1 && Math.abs(h - k * r) < 1e-12) { ratio++; if (IW.calmAt(x, z) === 0) bayN++; } }
    verdict(same + ratio === nm && same > 0 && ratio > 0 && bayN > 0, `waterH(x, z, t) on ${nm} sea points: ${same} open (the unscaled sum to the bit), ${ratio} waveK x the sum (${bayN} of them deep in a bay: the ripple)`);
    { let mx = 0; for (let t = 0; t < 30; t += 0.37) mx = Math.max(mx, Math.abs(IW.waterH(300, -3600, t)));
      IW.setSea({ A: 0, L: 3, dir: 0 }); const calm = IW.waterH(300, -3600, 5);
      verdict(mx > 0.01 && calm === 0, `the bay at the SEA base (300, -3600): ${f(mx, 3)} m of ripple at a 5 m/s sea, 0 in calm air (glassy only when the wind is)`);
      IW.setSea({ A: 0.09, L: 10, dir: 0.4 }); }
    // ONE SOURCE: the water's CPU copy (the ring's) reads the core's bytes the same way the core does
    W.setCalm(null, F);
    let worst = 0; for (let i = 0; i < 3000; i++) { const x = -14000 + 32000 * rnd(), z = -30000 + 40000 * rnd(); worst = Math.max(worst, Math.abs(W.calmAt(x, z) - IW.calmAt(x, z))); }
    let worstK = 0; for (let i = 0; i < 3000; i++) { const x = -14000 + 32000 * rnd(), z = -30000 + 40000 * rnd(); worstK = Math.max(worstK, Math.abs(W.waveK(x, z) - IW.waveK(x, z))); }
    verdict(worst < 1e-12 && worstK < 1e-12, `one source: WATER.calmAt / waveK (the ring, the shader's bytes and ripple) against the world's at 3000 points each, worst ${worst.toExponential(1)} / ${worstK.toExponential(1)}`);
    W.setCalm(null, null);
    verdict(W.calmAt(-500, -5800) === 1, 'no field set: the water reads calm 1 everywhere (the analytic world, the flat field)');
  }
  // the shader: the sea's body only; the row toward the lake's; the whitecaps thinned; the near patch lifted by the same factor
  verdict(/float wK = wB == 0 \? wCalm\(vWP0\.xz\) : 1\.0;/.test(w) && /vec4 wRow = wB == 0 \? mix\(uWBody\[1\], uWBody\[0\], wK\) : uWBody\[wB\];/.test(w)
    && /vec3 wS = wGerstnerS\(vWP\.xz, wFp\) \* wRow\.x;/.test(w) && /wDet\.xy \*= wRow\.y;/.test(w) && /float cv = uWFoam\.y \* \(uWBody\[wB\]\.z < 1\.5 \? 1\.0 : 0\.0\) \* wK;/.test(w),
    "the shader: on the sea's body the shelter blends the swell's slopes and the ripple row toward the lake's and thins the whitecaps; a lake / river / premises row untouched");
  verdict(/if \(uWCalmOn > 0\.5\) \{ float wc = texture2D\(uWCalm, \(wp0\.xz - uWCalmG\.xy\) \* uWCalmG\.zw\)\.r; wh \*= wc >= 1\.0 \? 1\.0 : uWRipple \+ \(1\.0 - uWRipple\) \* wc; \}/.test(w)
    && /return c >= 1\.0 \? 1\.0 : uWRipple \+ \(1\.0 - uWRipple\) \* c;/.test(w) && /U\.uWRipple\.value = F \? calmRipple\(\) : 1;/.test(w),
    'the near patch is lifted by the same factor the floats feel (waterH x waveK, the field\'s ripple dial) - the hull sits in the wave it is drawn in');
  verdict(/WATER\.setCalm\(THREE, world\.calmField\(\)\)/.test(src('src/viewer/render_world.js')), "render_world hands the world's own field to the water (no second shelter)");
  verdict(/const bay = lake \? 0 : 1 - calmAtCPU\(camera\.position\.x, camera\.position\.z\);/.test(w) && w.indexOf("if (MIR.mode === 'off')") < w.indexOf('const bay = lake'),
    "the ring over a bay takes the lake's rule by the bay's weight - after the 'off' return (the reflections off still pay nothing)");
}

console.log('\nGATE WATER: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
process.exit(fails ? 1 : 0);
