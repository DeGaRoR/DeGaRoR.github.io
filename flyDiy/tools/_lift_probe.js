#!/usr/bin/env node
// _lift_probe.js - IS THE SCENE WHOLE WHEN A LOADING SCREEN LIFTS? (A0 + Assist 16 Dec; GATE LINKFRAME row 11 runs it)
//
// The draw guards leave a draw out of a frame while its program links. This counts, frame by frame, how many draws were left
// out: before and after the boot's lift, after another aeroplane is opened, after the roll-out and after the way back.
// The page in node (tools/_page_node.js) with A DRIVER THAT TAKES TIME, on the page's virtual clock: a link takes --link ms on
// one of --threads threads, COMPLETION_STATUS answers false until then, and any other use of an unfinished program WAITS for
// it, as a real driver does (inside a render that wait is the frame freezing). So the times are the MODEL's - the same for
// both sides of a comparison, no measure of any card: --link=400 stands for an empty shader store, --link=5 for a filled one.
// --stuck: A SHADOW PROGRAM THAT NEVER FINISHES (a driver that fails), planted: a caster is put in the shed as its screen lands whose depth
//   program no other caster has (a displacement map, which three copies onto the depth material); that program's status stays false, and a frame that uses it all the same
//   waits 3 s, once (a driver giving up). --nolimit: the lift's own limit taken away (the control)
// --always: the shed's guard never stands down between two frames (GATE LINKFRAME 15's control)
//   node tools/_lift_probe.js [--link=400] [--threads=4] [--plane=172|cub] [--query=...] [--lift-only] [--preset=gamer]
'use strict';
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const DONE = 0x91B1;   // KHR_parallel_shader_compile COMPLETION_STATUS_KHR
async function lift(o) {
  o = Object.assign({ link: 400, threads: 4, plane: '172', query: '', liftOnly: false, stuck: false, nolimit: false, always: false, preset: 'gamer' }, o);
  const { openPage } = require('./_page_node.js'), LIST = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/plane_lists.json'), 'utf8')).planes;
  const CUB = LIST.find(p => p.n === 1), C172 = LIST.find(p => p.n === 50);
  const storage = { 'flydiy.wip': fs.readFileSync(path.join(ROOT, o.plane === 'cub' ? CUB.file : 'builds/cessna172r_2026-11-08.json'), 'utf8') };
  let page = null; const clk = () => page ? page.clock : { t: 0 };
  const free = new Array(o.threads).fill(0), at = new WeakMap(), waits = [], src = new WeakMap(), depthP = new WeakSet(); let inR = 0, links = 0, inFlush = false, stuckP = null, stuckUsed = 0;
  const wait = p => { const c = clk(); if (p && p === stuckP && !stuckUsed) { stuckUsed = c.t; at.set(p, c.t + 3000); }
    const r = at.get(p); if (r > c.t) { const ms = r - c.t; c.t = r; waits.push({ t: r, ms, inR: inR > 0 }); } };
  const glWrap = gl => { const W1 = (name, i) => { const f = gl[name]; return function () { wait(arguments[i || 0]); return f.apply(gl, arguments); }; };
    const own = { shaderSource: (s, t) => { src.set(s, /SHADER_NAME MeshDepthMaterial/.test(t)); return gl.shaderSource(s, t); }, attachShader: (p, s) => { if (src.get(s)) depthP.add(p); return gl.attachShader(p, s); },
      linkProgram: p => { const i = free.indexOf(Math.min(...free)), t = Math.max(free[i], clk().t) + o.link; free[i] = t; if (o.stuck && !stuckP && inFlush && depthP.has(p)) { stuckP = p; free[i] = t - o.link; at.set(p, Infinity); } else at.set(p, t); links++; return gl.linkProgram(p); },
      getProgramParameter: (p, q) => { if (q === DONE) return !(at.get(p) > clk().t); wait(p); return gl.getProgramParameter(p, q); },
      useProgram: p => { if (p) wait(p); return gl.useProgram(p); } };
    for (const n of ['getProgramInfoLog', 'getUniformLocation', 'getAttribLocation', 'getActiveUniform', 'getActiveAttrib']) own[n] = W1(n);
    return new Proxy(gl, { get: (t, k) => Object.prototype.hasOwnProperty.call(own, k) ? own[k] : t[k], set: (t, k, v) => { t[k] = v; return true; } }); };
  const hooks = { afterScript(name, P) { if (P && P.clock) page = P; if (/gfx_settings\.js$/.test(name) && P.win.GFX) P.win.GFX.set('preset', o.preset); } };
  const P = await openPage({ quiet: true, storage, hooks, glWrap, query: 'gfx=' + o.preset + '&town=0&fleet=0' + (o.query ? '&' + o.query : '') }), W = P.win; page = P;
  // a row per drawn frame: the guard's held draws as its flush finds them
  const rows = [], who = new Map(), baked = new Map(); let inFr = false;   // (inFr: between the app's begin() and its flush(), the frame on the screen) let tag = 'boot';
  // a held draw by name: its owner, its object and where it hangs, its material, and the pass (no scene = the shadow pass; an override = a bake)
  const nameOf = e => { const up = []; for (let q = e.o; q && up.length < 5; q = q.parent) if (q.name) up.push(q.name); const u = e.m.userData && e.m.userData.progOwner; return (u ? [].concat(u)[0] + ' / ' : '') + (up.join(' < ') || e.o.type) + ' / ' + (e.m.name || e.m.type) + (e.scene ? '' : ' (its shadow)') + (e.o.castShadow ? ' casts' : ''); };
  const tap = (G, where) => { if (!G || G.__tap) return; G.__tap = true; const f = G.flush; G.flush = function () { rows.push({ where, tag, t: P.clock.t, held: G.heldNow, linking: [...G.pend.values()].filter(e => !e.done).length, up: W.BOOT.state !== 'gone' }); if (G.heldNow && W.BOOT.state === 'gone') for (const e of G.pend.values()) if (e.now) { const n = nameOf(e), k = tag + ' ' + where + ' | ' + n, q = who.get(k) || { frames: 0, t0: P.clock.t }; q.frames++; q.t1 = P.clock.t; who.set(k, q); }
    inFlush = where === 'shed'; try { return f.apply(this, arguments); } finally { inFlush = false; } };
    // (a loading screen that waits asks for the rest of its programs through pump, not flush)
    if (where === 'shed') { if (o.always) Object.defineProperty(G, 'inFrame', { get: () => true, set() {} });
      const b0 = G.begin, f1 = G.flush; if (b0) G.begin = function () { inFr = true; return b0.apply(this, arguments); }; G.flush = function () { inFr = false; return f1.apply(this, arguments); }; }
    const p0 = G.pump; if (p0) G.pump = function () { inFlush = where === 'shed'; try { return p0.apply(this, arguments); } finally { inFlush = false; } }; };
  await P.until(() => { const L = W.FLYDIY_LINKFRAME; if (L && L.guard) tap(L.guard, 'shed'); if (o.nolimit && W.FLYDIY_LIFT) W.FLYDIY_LIFT.quiet = W.FLYDIY_LIFT.max = W.FLYDIY_LIFT.idleMax = Infinity; if (W.FLYDIY_GUARD) tap(W.FLYDIY_GUARD, 'world'); return !!W.FLYDIY_GUARD; }, 900000);
  await P.until(() => !!(W.FLIGHT_PROBE && W.FLIGHT_PROBE.renderer), 900000);
  { const R = W.FLIGHT_PROBE.renderer(), r0 = R.render; R.render = function (sc, cam) { const G = (W.FLYDIY_LINKFRAME || {}).guard, h = G ? G.stats.held : 0; inR++; try { return r0.apply(this, arguments); } finally { inR--;
      // a render that is NOT the frame on the screen (between two frames: a bake, kept as it comes out) and the draws the shed's guard left out of it
      if (G && !inFr && G.stats.held > h) { const t = R.getRenderTarget(), n = (sc.overrideMaterial ? sc.overrideMaterial.type + ' bake ' : '') + (t ? (t.texture && t.texture.name) || t.width + 'x' + t.height : 'the screen'), q = baked.get(n) || { renders: 0, held: 0 }; q.renders++; q.held += G.stats.held - h; baked.set(n, q); } } }; }
  // the roll-out's film, frame by frame (body.rollShot): the draws left out of it, all and the shadow pass's
  const film = []; { const G = W.FLYDIY_LINKFRAME && W.FLYDIY_LINKFRAME.guard; if (G) { const f = G.flush; G.flush = function () { if (W.document.body.classList.contains('rollShot')) film.push({ held: G.heldNow, sh: G.heldShadow | 0 }); return f.apply(this, arguments); }; } }
  const read = (name, t0, tLift, ups) => { const A = rows.filter(r => r.t >= tLift), B = rows.filter(r => r.t < tLift && r.t >= t0), bad = A.filter(r => r.held > 0), w = waits.filter(x => x.t >= t0 && x.inR);
    const R = { name, screenMs: ups ? Math.round(tLift - t0) : null, last3: B.slice(-3).map(r => r.held), first30: A.slice(0, 30).map(r => r.held), heldFrames: bad.length, wholeAfterMs: bad.length ? Math.round((A.find(r => r.t > bad[bad.length - 1].t) || bad[bad.length - 1]).t - tLift) : 0,
      maxHeld: Math.max(0, ...A.map(r => r.held)), frozenMs: Math.round(w.reduce((a, x) => a + x.ms, 0)), frozenAfterMs: Math.round(w.filter(x => x.t > tLift).reduce((a, x) => a + x.ms, 0)), frames: A.length, where: A.length ? A[0].where : '-' };
    console.log('   ' + JSON.stringify(R)); return R; };
  const out = { o, steps: [] };
  let put = false; const plant = () => { if (!o.stuck || put || W.BOOT.state !== 'landing') return; const T = W.THREE, S = W.FLIGHT_PROBE.hangarScene(); if (!T || !S) return; put = true;
    const t = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.needsUpdate = true; const m = new T.Mesh(new T.BoxGeometry(0.2, 0.2, 0.2), new T.MeshStandardMaterial({ displacementMap: t, displacementScale: 0.01 }));
    m.name = 'planted caster'; m.castShadow = true; m.position.set(0, 1, 0); S.add(m); };
  const okB = await P.until(() => { plant(); return W.BOOT && W.BOOT.state === 'gone'; }, 1800000), tL = P.clock.t;
  await P.until(() => false, 20000); out.boot = read('the boot', 0, tL, true); out.boot.ok = okB; out.steps.push(out.boot); out.lift = W.FLYDIY_LIFT ? W.FLYDIY_LIFT.last : null; out.stuck = o.stuck ? { planted: !!stuckP, usedAfterLiftMs: stuckUsed ? Math.round(stuckUsed - tL) : null } : null; out.links = links; out.baked = [...baked].map(([n, q]) => ({ n, renders: q.renders, held: q.held }));
  console.log('   links so far ' + links + ', the lift\'s wait ' + JSON.stringify(out.lift));
  if (!o.liftOnly) {
    await P.until(() => !!W.GARAGE_SPEC, 60000);
    { const t = P.clock.t; tag = 'open'; W.GARAGE_SPEC.openListed(o.plane === 'cub' ? C172 : CUB); await P.until(() => false, 60000); out.steps.push(read('another aeroplane opened', t, t, false)); }
    const trip = async (btn, kind, name) => { const t = P.clock.t, n = (W.FLYDIY_TRIPS || []).length; tag = kind; W.document.getElementById(btn).click();
      const ok = await P.until(() => { const T = W.FLYDIY_TRIPS || [], x = T[T.length - 1]; return T.length > n && x.kind === kind && x.done && W.BOOT.state === 'gone'; }, 1800000), tl = P.clock.t;
      await P.until(() => false, 20000); const r = read(name, t, tl, true); r.ok = ok; { const T = W.FLYDIY_TRIPS || [], x = T[T.length - 1] || {}; r.anim = x.anim; r.film = film.splice(0); console.log('   the film: ' + r.anim + ', frames ' + r.film.length + ', most draws left out of one ' + Math.max(0, ...r.film.map(q => q.held)) + ', the first ten ' + r.film.slice(0, 10).map(q => q.held + '/' + q.sh).join(' ')); } out.steps.push(r); };
    await trip('bGo', 'rollout', 'the roll-out'); await trip('bHangar2', 'rollin', 'the way back');
  }
  out.left = [...who].map(([k, q]) => ({ k, draws: q.frames }));
  out.who = [...who].map(([k, q]) => k + ' | ' + q.frames + ' frames, ' + Math.round(q.t0 - tL) + ' to ' + Math.round(q.t1 - tL) + ' ms after the boot\'s lift'); for (const l of out.who.slice(0, 60)) console.log('   left out: ' + l);
  try { P.close && P.close(); } catch (e) {}
  return out;
}
module.exports = { lift };
if (require.main === module) {
  const a = (k, d) => { const x = process.argv.find(v => v.startsWith('--' + k + '=')); return x ? x.slice(k.length + 3) : d; };
  lift({ link: +a('link', 400), threads: +a('threads', 4), plane: a('plane', '172'), query: a('query', ''), liftOnly: process.argv.includes('--lift-only'), stuck: process.argv.includes('--stuck'), nolimit: process.argv.includes('--nolimit'), always: process.argv.includes('--always'), preset: a('preset', 'gamer') })
    .then(r => { console.log('LIFT ' + JSON.stringify(r)); process.exit(0); }, e => { console.log('LIFT thrown ' + (e && e.stack || e)); process.exit(1); });
}
