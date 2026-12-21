// ws395_rig.js - WS-395, THE FIRST REFLECTION'S 10 s FREEZE (the user's log 3kqf, 19 Dec, 2591 s): one boot, the plane hung over the sea, the
// reflection OFF between arms. An arm: every material of the scene gets a define of its own (new shader text: no program, binary or driver cache has
// seen it), its programs are built the game's way (compileAsync), the main pass draws them for `mainS` seconds (the user flying over land), then
// `warm` (none / mirror = a 4x4 target of the reflection's own kind, the whole scene, culling off / aa = a 4x4 target of the screen's kind), then
// the reflection on: the first capture's frame (dt, the mirror slot, the card) is the measure.
// --timeline [--gapS 720] [--hi 1200] [--route x,z;x,z] [--end x,z] [--endAgl 285]: the user's path (see the block); --soft [--gfx retro] = a SwiftShader smoke (cloud only)
// node ws395_rig.js --tree T --out D [--arms none,mirror,aa,none,mirror] [--at -131,-5523] [--agl 150] [--mainS 60] [--size 2041x1125]
const fs = require('fs'), path = require('path'), argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const TREE = path.resolve(opt('tree')), OUT = path.resolve(opt('out')); fs.mkdirSync(OUT, { recursive: true });
const log = s => console.log(new Date().toTimeString().slice(0, 8) + ' ' + s), res = { when: new Date().toISOString(), arms: [] }, save = () => fs.writeFileSync(path.join(OUT, 'ws395.json'), JSON.stringify(res, null, 1));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const { execFile, spawn } = require('child_process'), SMI_Q = '--query-gpu=timestamp,memory.used,memory.total,clocks.gr,clocks.mem,temperature.gpu,utilization.gpu,pstate';
const smi = { rows: [], fast: null, slow: null, start() { const one = () => execFile('nvidia-smi', [SMI_Q, '--format=csv,noheader,nounits'], { timeout: 8000 }, (e, o) => { if (!e && o) smi.rows.push(['30s', o.trim()]); }); one(); smi.slow = setInterval(one, 30000); },
  burst() { try { const p = spawn('nvidia-smi', [SMI_Q, '--format=csv,noheader,nounits', '-lms', '250']); smi.fast = p; p.stdout.on('data', d => { for (const l of String(d).split('\n')) if (l.trim()) smi.rows.push(['fast', l.trim()]); }); p.on('error', () => {}); } catch (e) {} },
  stopBurst() { if (smi.fast) { try { smi.fast.kill(); } catch (e) {} smi.fast = null; } }, stop() { clearInterval(smi.slow); smi.stopBurst(); } };
const PAGE = `(() => { const W = WATER, M = W.mirror, R = FLYDIY_RENDERER; let S = null, T = null, CAM = null;
  const o = W.mirrorRender; W.mirrorRender = function (THREE, renderer, scene, camera) { T = THREE; S = scene; CAM = camera; return o.apply(this, arguments); };
  const WT = { calls: 0, made: [] }; if (W.warmTargets) { const w0 = W.warmTargets; W.warmTargets = function () { const r = w0.apply(this, arguments); WT.calls++; WT.made.push(r.map(t => t.samples)); ev('warmTargets ' + JSON.stringify(r.map(t => t.samples))); return r; }; }
  const raf = () => new Promise(r => requestAnimationFrame(r));
  const ev = (what, x) => { const F = window.FLIGHT_REC; if (F && F.event) F.event('marknote', null, { mark: 'ws395', note: what, x: x || null }); };
  const mats = () => { const m = new Set(); S.traverse(ob => { const a = ob.material; if (Array.isArray(a)) a.forEach(q => q && m.add(q)); else if (a) m.add(a); }); return [...m]; };
  const target = (kind, smp) => { const rev = R.capabilities && R.capabilities.reversedDepthBuffer;
    if (kind === 'aa') return new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, format: T.RGBAFormat, depthBuffer: true, stencilBuffer: true, generateMipmaps: false });
    const rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, depthBuffer: true, stencilBuffer: true, samples: smp,
      depthTexture: new T.DepthTexture(4, 4, rev ? T.FloatType : T.UnsignedInt248Type) }); rt.depthTexture.format = T.DepthStencilFormat; rt.resolveStencilBuffer = false; return rt; };
  // warm: the whole scene, culling off, into each target of the kind, with the mirror's own camera (its reversed depth) when it has one
  const warm = (kind) => { if (kind === 'none') return { ms: 0 }; const t0 = performance.now(), cam = M.cam || CAM, culled = [], prev = R.getRenderTarget(), sm = R.shadowMap.autoUpdate, ac = R.autoClear;
    S.traverse(ob => { if (ob.frustumCulled) { ob.frustumCulled = false; culled.push(ob); } }); R.shadowMap.autoUpdate = false; R.autoClear = true;
    const smps = kind === 'aa' ? [0] : [...new Set([M.ringSamples | 0, 2])]; const out = [];
    try { for (const s of smps) { const rt = target(kind, s); R.setRenderTarget(rt); R.render(S, cam); out.push(s); rt.dispose(); } }
    finally { for (const ob of culled) ob.frustumCulled = true; R.setRenderTarget(prev); R.shadowMap.autoUpdate = sm; R.autoClear = ac; }
    return { ms: +(performance.now() - t0).toFixed(1), samples: out, culledOff: culled.length }; };
  const HK = ['maxAgl', 'fadeFrom', 'ringH0', 'ringH1']; let held = null;
  window.WS395 = { raf, ev, warm, mats, WT,
    // hold: no capture at this height, the mode left on 'auto' (the warm-up's condition) - the limits lowered; release puts them back
    hold() { held = {}; for (const k of HK) held[k] = M[k]; Object.assign(M, { maxAgl: 2, fadeFrom: 1, ringH0: 1, ringH1: 2 }); return held; },
    release() { if (held) Object.assign(M, held); held = null; },
    caps: () => M.captures,
    ready: () => !!(S && T),
    // fresh: every material a define of its own -> new programs; built the game's way while the reflection is off
    async fresh(n) { const L = mats(); for (const m of L) { m.defines = Object.assign({}, m.defines || {}, { WS395_ARM: n }); m.needsUpdate = true; }
      const t0 = performance.now(); let how = 'draw'; if (R.compileAsync && CAM) { try { await R.compileAsync(S, CAM); how = 'compileAsync'; } catch (e) { how = 'compileAsync failed ' + e.message; } }
      return { mats: L.length, ms: +(performance.now() - t0).toFixed(0), how, programs: R.info.programs ? R.info.programs.length : null }; },
    // the reflection on, frames read until it has captured and 40 frames more (or 600 frames)
    async first(tag) { const c0 = M.captures, fr = []; ev('on ' + tag); W.set({ mirror: 'auto' }); let t = performance.now(), got = -1;
      for (let i = 0; i < 600; i++) { await raf(); const n = performance.now(); fr.push([+(n - t).toFixed(1), M.captures - c0, +(M.ms || 0).toFixed(1)]); t = n; if (got < 0 && M.captures > c0) got = i; if (got >= 0 && i > got + 40) break; }
      ev('done ' + tag); const lead = fr.slice(Math.max(0, got - 2), got + 6); const worst = fr.reduce((a, f) => Math.max(a, f[0]), 0);
      return { got, worst, lead, captures: M.captures - c0, rt: M.rt ? [M.rt.width, M.rt.height, M.rt.samples] : null, mode: M.mode }; },
    // settings: a graphics row through the menu's own call; resolves once its screen is gone (the screen's time)
    async settings(k, v) { const t0 = performance.now(); ev('settings ' + k + '=' + v); GFX.set(k, v); if (typeof window.FLYDIY_SETTLE === 'function') window.FLYDIY_SETTLE(k);   // as the menu's Apply: setMany, then the settings screen in the same task for (let i = 0; i < 4; i++) await raf();
      while (!(BOOT.state === 'gone' && !(BOOT.busy && BOOT.busy()))) await new Promise(r => setTimeout(r, 100)); const B = (window.FLIGHT_REC && FLIGHT_REC.rec && FLIGHT_REC.rec.events || []).filter(e => e[1] === 'boot' && e[0] >= t0 - 50).map(e => e[3]); return { ms: Math.round(performance.now() - t0), now: GFX.get()[k], boot: B }; },
    async firstAt(at, tag) { const c0 = M.captures, fr = []; ev('back ' + tag); await FLIGHT_PROBE.place({ at, zeroV: true }); let t = performance.now(), got = -1;
      for (let i = 0; i < 900; i++) { await raf(); const n = performance.now(); fr.push([+(n - t).toFixed(1), M.captures - c0, +(M.ms || 0).toFixed(1)]); t = n; if (got < 0 && M.captures > c0) got = i; if (got >= 0 && i > got + 40) break; }
      const lead = fr.slice(Math.max(0, got - 2), got + 6), mirWorst = fr.reduce((a, f) => Math.max(a, f[2]), 0);
      return { got, worst: fr.reduce((a, f) => Math.max(a, f[0]), 0), mirWorst, lead, captures: M.captures - c0, mode: M.mode }; },
    // snap / since: what the gap made - (a) programs born (their owners), (b) the uploads, the renderer's counts, the card memory record
    snap() { const G = window.__ws395G = new WeakSet(); S.traverse(ob => { if (ob.geometry) G.add(ob.geometry); }); window.__ws395RT = M.rt; const E = (window.FLIGHT_REC && FLIGHT_REC.rec && FLIGHT_REC.rec.events) || []; return { t: performance.now(), progs: R.info.programs ? R.info.programs.length : null, mem: Object.assign({}, R.info.memory), caps: M.captures, n: E.length }; },
    since(s) { const E = ((window.FLIGHT_REC && FLIGHT_REC.rec && FLIGHT_REC.rec.events) || []).filter(e => e[0] >= s.t), own = {}, kinds = {}, up = { n: 0, texNew: 0, tex: [0, 0, 0, 0], buf: [0, 0, 0], sub: [0, 0], geo: 0 };
      for (const e of E) { kinds[e[1]] = (kinds[e[1]] || 0) + 1; const d = e[3];
        if (e[1] === 'prog') { const k = String(d && d.own || d && d.type || '?').split(' | ')[0]; own[k] = (own[k] || 0) + 1; }
        if (e[1] === 'gpuup' && d) { up.n++; up.texNew += d.texNew || 0; up.geo += d.geo || 0; for (const [k, L] of [['tex', 4], ['buf', 3], ['sub', 2]]) if (Array.isArray(d[k])) for (let i = 0; i < L; i++) up[k][i] += +d[k][i] || 0; } }
      for (const k of ['tex', 'buf', 'sub']) up[k] = up[k].map(v => +v.toFixed(1)); const gm = E.filter(e => e[1] === 'gpumem').pop();
      return { sinceS: Math.round((performance.now() - s.t) / 1000), programsBorn: kinds.prog || 0, rendererPrograms: [s.progs, R.info.programs ? R.info.programs.length : null], owners: Object.entries(own).sort((a, b) => b[1] - a[1]).slice(0, 60),
        uploads: up, rendererMem: [s.mem, Object.assign({}, R.info.memory)], gpumemLive: gm ? gm[3].live : null, capturesInGap: M.captures - s.caps, keep: W.mirrorKeep ? { on: W.mirrorKeep.on, n: W.mirrorKeep.n, ms: W.mirrorKeep.ms, msMax: W.mirrorKeep.msMax, after: W.mirrorKeep.after } : 'absent', kinds }; },
    // born: the meshes whose geometry is new since snap() (count, bytes), split by the main camera's frustum now (in view = the screen drew them
    // already; out of view = never drawn anywhere, the capture may be their first draw); the reflection target: the same object as at the baseline?
    born() { const G = window.__ws395G, seen = new Set(), fr = new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(CAM.projectionMatrix, CAM.matrixWorldInverse));
      const bytesOf = g => { let b = g.index && g.index.array ? g.index.array.byteLength : 0; for (const k in g.attributes) { const a = g.attributes[k]; b += a.array ? a.array.byteLength : (a.data && a.data.array ? a.data.array.byteLength : 0); } return b; };
      const out = { inView: [0, 0], outOfView: [0, 0], hidden: [0, 0], owners: {} }, vis = ob => { for (let o = ob; o; o = o.parent) if (!o.visible) return false; return true; };
      const NB = window.__ws395NB = { list: [], first: new Map() };
      S.traverse(ob => { const g = ob.geometry; if (!g || !G || G.has(g) || !(ob.isMesh || ob.isPoints || ob.isLine)) return; const first = !seen.has(g); seen.add(g); const b = first ? bytesOf(g) : 0;
        let k = 'hidden'; if (vis(ob)) { let inV = true; try { inV = !ob.frustumCulled || fr.intersectsObject(ob); } catch (e) {} k = inV ? 'inView' : 'outOfView'; }
        if (k !== 'hidden') { NB.list.push({ ob, b: bytesOf(g), k }); const f0 = ob.onBeforeRender; ob.onBeforeRender = function () { if (!NB.first.has(ob)) NB.first.set(ob, M.capturing ? 'cap' : 'main'); return f0 && f0.apply(this, arguments); }; }
        out[k][0]++; out[k][1] += b; if (k === 'outOfView') { let n = ob, nm = ''; for (let i = 0; i < 3 && n; i++, n = n.parent) nm = (n.name || n.type) + (nm ? '/' + nm : ''); out.owners[nm] = (out.owners[nm] || 0) + 1; } });
      for (const k of ['inView', 'outOfView', 'hidden']) out[k][1] = +(out[k][1] / 1e6).toFixed(1);
      out.owners = Object.entries(out.owners).sort((a, b) => b[1] - a[1]).slice(0, 15); out.sameTarget = !!M.rt && M.rt === window.__ws395RT; out.rt = M.rt ? [M.rt.width, M.rt.height, M.rt.samples] : null; return out; },
    rtSame: () => !!M.rt && M.rt === window.__ws395RT,
    nb() { const NB = window.__ws395NB; if (!NB) return null; const o = { tracked: NB.list.length, firstByCapture: [0, 0], firstByScreen: [0, 0], notYet: [0, 0], byKind: {} };
      for (const e of NB.list) { const w = NB.first.get(e.ob), k = w === 'cap' ? 'firstByCapture' : w === 'main' ? 'firstByScreen' : 'notYet'; o[k][0]++; o[k][1] += e.b; const bk = e.k + ':' + k; o.byKind[bk] = (o.byKind[bk] || 0) + 1; }
      for (const k of ['firstByCapture', 'firstByScreen', 'notYet']) o[k][1] = +(o[k][1] / 1e6).toFixed(1); o.captureCalls = M.calls; return o; },
    // glide: the user's attitude at the spot - turned to hdg, the speed along it and the sink, the sim running (it settles nose-down as theirs did)
    async glide(x, z, agl, hdg, spd, vs) { const Wd = FLIGHT_PROBE.world(); let g = Wd && Wd.terrainH ? Wd.terrainH(x, z) : 0; if (Wd && Wd.waterH) { const w = Wd.waterH(x, z); if (Number.isFinite(w) && w > g) g = w; }
      let h0 = 81.81; try { const F = FLIGHT_REC.rec.frames; const a = F && F.hdg; if (a && a.length && Number.isFinite(a[a.length - 1])) h0 = a[a.length - 1]; } catch (e) {}
      const t = (h0 - hdg) * Math.PI / 180, r = hdg * Math.PI / 180;   // (sim_host place: the new heading = h0 - turn)
      await FLIGHT_PROBE.place({ turn: t }); await FLIGHT_PROBE.place({ at: [x, g + agl, z], zeroV: true, dv: [Math.sin(r) * spd, vs, -Math.cos(r) * spd] });
      const b = document.getElementById('bPause'); if (b && !/pause/i.test(b.textContent)) b.click(); return { h0, turnDeg: +(h0 - hdg).toFixed(2), ground: +g.toFixed(1) }; },
    pauseNow() { const b = document.getElementById('bPause'); if (b && /pause/i.test(b.textContent)) b.click(); return b ? b.textContent : null; },
    // down: from above the ceiling straight down to agl over (x, z) (the ground or the water, as page_rig's place); frames read until the capture + 40
    async down(x, z, agl, tag) { const Wd = FLIGHT_PROBE.world(); let g = Wd && Wd.terrainH ? Wd.terrainH(x, z) : 0; if (Wd && Wd.waterH) { const w = Wd.waterH(x, z); if (Number.isFinite(w) && w > g) g = w; }
      const c0 = M.captures, fr = []; ev('down ' + tag); let gl = null; if (window.__ws395Glide) gl = await WS395.glide(x, z, agl, ...window.__ws395Glide); else await FLIGHT_PROBE.place({ at: [x, g + agl, z], zeroV: true }); let t = performance.now(), got = -1, tGot = null;
      for (let i = 0; i < 900; i++) { await raf(); const n = performance.now(); fr.push([+(n - t).toFixed(1), M.captures - c0, +(M.ms || 0).toFixed(1)]); t = n; if (got < 0 && M.captures > c0) { got = i; tGot = n; } if (got >= 0 && i > got + 40) break; }
      if (gl) WS395.pauseNow(); ev('down done ' + tag); return { glide: gl, nb: WS395.nb(), captureCalls: got >= 0 ? M.calls : null, got, tGot, worst: fr.reduce((a, f) => Math.max(a, f[0]), 0), mirWorst: fr.reduce((a, f) => Math.max(a, f[2]), 0), lead: fr.slice(Math.max(0, got - 2), got + 6), captures: M.captures - c0, mode: M.mode, ground: +g.toFixed(1), rt: M.rt ? [M.rt.width, M.rt.height, M.rt.samples] : null }; },
    off() { W.set({ mirror: 'off' }); }, mode: () => M.mode, frames: async n => { let w = 0; for (let i = 0; i < n; i++) { const t = performance.now(); await raf(); w = Math.max(w, performance.now() - t); } return +w.toFixed(1); } };
  return { mode: M.mode, ring: M.ringSamples, res: M.res }; })()`;
(async () => {
  let rig = null, bad = 0;
  try {
    rig = await require(path.join(TREE, 'flyDiy/tools/page_rig.js')).start({ size: opt('size', '2041x1125'), cap: +opt('cap', 1500), headed: !argv.includes('--soft'), needGpu: !argv.includes('--soft'), soft: argv.includes('--soft'), repo: TREE, q: 'gfx=' + opt('gfx', 'gamer') + '&recgpu=pass' + (opt('q') ? '&' + opt('q') : ''), name: 'ws395' });
    await rig.fly({ coverMs: 360000 }); await rig.pause();
    const P = await rig.J(PAGE); res.page = P; log('page ' + JSON.stringify(P));
    const at = opt('at', '-131,-5523').split(',').map(Number), agl = +opt('agl', 150);
    await rig.ev('WS395.off()'); await rig.place(at[0], at[1], agl); await rig.settleLoad();
    for (let i = 0; i < 20 && !(await rig.J('WS395.ready()')); i++) await rig.frames(5);
    res.arms.push(Object.assign({ arm: 'session-first' }, await rig.J("WS395.first('session-first')"))); log('session-first ' + JSON.stringify(res.arms[0])); save();
    if (opt('real')) { // the user's own path: the reflection off, shadows off through the menu (the settings screen), the main pass for mainS, then the first capture
      const mainS = +opt('mainS', 60); await rig.J('WS395.hold()'); await rig.frames(30); const c1 = await rig.J('WS395.caps()'); await rig.frames(60); const c2 = await rig.J('WS395.caps()'); log('held: captures ' + c1 + ' -> ' + c2 + ', mode ' + await rig.J('WATER.mirror.mode'));
      if (c2 !== c1) throw new Error('the hold did not stop the captures');
      const st = await rig.J("WS395.settings('shadows', 'off')"); st.warm = await rig.J('WS395.WT'); log('settings ' + JSON.stringify(st));
      const t0 = Date.now(); let worstMain = 0; while (Date.now() - t0 < mainS * 1000) worstMain = Math.max(worstMain, await rig.J('WS395.frames(30)'));
      const c3 = await rig.J('WS395.caps()'); if (c3 !== c2) log('WARNING: captures during the hold ' + c2 + ' -> ' + c3);
      await rig.ev('WS395.release()'); const r = await rig.J("WS395.first('after-settings')"); r.arm = 'after-settings ' + opt('real'); r.settings = st; r.worstMain = worstMain; res.arms.push(r); log('AFTER SETTINGS ' + JSON.stringify({ got: r.got, worst: r.worst, lead: r.lead, settingsMs: st.ms })); save(); }
    if (opt('timeline')) { // the user's path (3kqf / e39b / e1dw): a capture, a long gap with NO capture (above maxAgl) across regions the first capture never saw,
      // shadows off / full / off through the settings screen as 3kqf, then down to the user's height over the coast; the gap's books + a GPU-process trace on the descent
      const gapS = +opt('gapS', 720), hi = +opt('hi', 1200), endAgl = +opt('endAgl', 285), end = opt('end', '881,-20803').split(',').map(Number);
      const route = opt('route', '-5200,-13341;-4400,-14200;-3868,-15773;-3700,-17000;-3528,-18945;-2000,-19700;-250,-20326').split(';').map(p => p.split(',').map(Number));
      const scr = { 1: 'off', 3: 'full', 4: 'off' }; res.timeline = { gapS, hi, endAgl, end, route, wps: [] };
      await rig.place(at[0], at[1], hi); await rig.frames(30); const c0 = await rig.J('WS395.caps()'); await rig.frames(60); const c1 = await rig.J('WS395.caps()');
      log('above the ceiling (' + hi + ' m): captures ' + c0 + ' -> ' + c1 + ', mode ' + await rig.J('WATER.mirror.mode')); if (c1 !== c0) throw new Error('captures above maxAgl');
      smi.start(); const s0 = await rig.J('WS395.snap()'); const per = gapS * 1000 / route.length;
      for (let k = 0; k < route.length; k++) { const [x, z] = route[k], t0 = Date.now(); await rig.place(x, z, hi); const wp = { k, x, z, placeMs: Date.now() - t0 };
        if (scr[k]) { wp.settings = await rig.J("WS395.settings('shadows', '" + scr[k] + "')"); }
        let worst = 0; while (Date.now() - t0 < per) worst = Math.max(worst, await rig.J('WS395.frames(30)'));
        wp.worst = worst; wp.caps = (await rig.J('WS395.caps()')) - c1; res.timeline.wps.push(wp); save();
        log('wp ' + k + ' ' + x + ',' + z + ': ' + Math.round((Date.now() - t0) / 1000) + ' s, worst frame ' + worst + ' ms' + (wp.settings ? ', shadows ' + scr[k] + ' screen ' + wp.settings.ms + ' ms ' + JSON.stringify(wp.settings.boot) : '') + (wp.caps ? ' WARNING captures ' + wp.caps : '')); }
      await rig.place(end[0], end[1], hi); await rig.frames(150);
      let born = null; try { born = await rig.J('WS395.born()'); } catch (e) { born = { failed: String(e && e.message || e).slice(0, 300), inView: null, outOfView: null, hidden: null, sameTarget: null, rt: null, owners: [] }; } res.timeline.born = born; log('NEVER DRAWN? meshes born in the gap: in view ' + JSON.stringify(born.inView) + ', out of view ' + JSON.stringify(born.outOfView) + ', hidden ' + JSON.stringify(born.hidden) + ' ([count, MB]); reflection target the baseline one: ' + born.sameTarget + ' ' + JSON.stringify(born.rt) + '; out-of-view owners ' + JSON.stringify(born.owners.slice(0, 8)));
      const gap = await rig.J('WS395.since(' + JSON.stringify(s0) + ')'); res.timeline.gap = gap; save();
      log('GAP (a) programs born ' + gap.programsBorn + ', renderer programs ' + JSON.stringify(gap.rendererPrograms) + ', owners ' + JSON.stringify(gap.owners.slice(0, 12)));
      log('GAP (b) uploads ' + JSON.stringify(gap.uploads) + ', renderer mem ' + JSON.stringify(gap.rendererMem) + ', card live ' + JSON.stringify(gap.gpumemLive) + ', captures in the gap ' + gap.capturesInGap + '; PLAN B keep ' + JSON.stringify(gap.keep));
      // (c) the GPU-process trace round the descent's first capture
      const TR = []; let trDone = null; const trEnd = new Promise(r => { trDone = r; });
      rig.onEvent = m => { if (m.method === 'Tracing.dataCollected') for (const v of m.params.value) TR.push(v); else if (m.method === 'Tracing.tracingComplete') trDone(); };
      const cats = ['toplevel', 'gpu', 'gpu.angle', 'gpu.service', 'gpu.capture', 'viz', 'disabled-by-default-gpu.service', 'disabled-by-default-gpu.device', 'disabled-by-default-gpu.angle', 'disabled-by-default-devtools.timeline', 'v8.execute'];
      let ts = {}; try { ts = await rig.cmd('Tracing.start', { traceConfig: { includedCategories: cats, recordMode: 'recordContinuously' }, transferMode: 'ReportEvents' }); } catch (e) { ts = { error: String(e && e.message || e) }; } if (ts.error) log('trace start: ' + JSON.stringify(ts.error));
      smi.burst(); await rig.frames(5); const att = opt('att', '67,36.3,-3.5').split(',').map(Number); await rig.ev('window.__ws395Glide = ' + JSON.stringify(att)); let r = await rig.J('WS395.down(' + end[0] + ', ' + end[1] + ', ' + endAgl + ", 'timeline')"); r.at = end.slice();
      // (22:20 run: the user's spot read no water in view with the rig's nose-up pose - no capture in 900 frames) the same height 500 m out over the sea
      if (r.got < 0) { const sea = opt('sea', end[0] + ',' + (end[1] - 500)).split(',').map(Number); log('no capture at the spot (' + r.worst + ' ms worst): over the sea at ' + sea); const r0 = r; await rig.ev('window.__ws395Glide = null'); r = await rig.J('WS395.down(' + sea[0] + ', ' + sea[1] + ', ' + endAgl + ", 'timeline-sea')"); r.at = sea; r.atSpot = r0; } await rig.frames(10);
      r.rtSameAfter = await rig.J('WS395.rtSame()'); await sleep(1500); smi.stopBurst(); if (!ts.error) { try { await Promise.race([rig.cmd('Tracing.end'), sleep(20000)]); await Promise.race([trEnd, sleep(60000)]); } catch (e) { log('trace end: ' + (e && e.message)); } } rig.onEvent = null;
      fs.writeFileSync(path.join(OUT, 'ws395.trace.json'), JSON.stringify({ traceEvents: TR }));
      const pn = {}; for (const e of TR) if (e.ph === 'M' && e.name === 'process_name') pn[e.pid] = e.args && e.args.name;
      const top = TR.filter(e => e.ph === 'X' && e.dur > 20000).sort((a, b) => b.dur - a.dur).slice(0, 30).map(e => [(pn[e.pid] || e.pid) + '', e.cat, e.name, +(e.dur / 1000).toFixed(1)]);
      r.trace = { events: TR.length, top }; r.arm = 'timeline'; res.arms.push(r); save();
      log('TIMELINE FIRST CAPTURE ' + JSON.stringify({ at: r.at, glide: r.glide, captureCalls: r.captureCalls, neverDrawn: r.nb, got: r.got, worst: r.worst, mirWorst: r.mirWorst, lead: r.lead, ground: r.ground, rt: r.rt }));
      smi.stop(); res.timeline.smi = smi.rows; save(); const mu = smi.rows.map(x => +x[1].split(',')[1]).filter(Number.isFinite);
      log('CARD MEMORY (nvidia-smi, MiB used): ' + (mu.length ? 'min ' + Math.min(...mu) + ' max ' + Math.max(...mu) + ' of ' + smi.rows[0][1].split(',')[2] + ', ' + smi.rows.length + ' rows; last 3 ' + JSON.stringify(smi.rows.slice(-3)) : 'none (no nvidia-smi)') + '; the target after the capture is the baseline one: ' + r.rtSameAfter);
      log('TRACE ' + TR.length + ' events; longest: ' + JSON.stringify(top.slice(0, 12))); }
    const arms = opt('arms', 'none,mirror,aa,none,mirror') === '-' ? [] : opt('arms', 'none,mirror,aa,none,mirror').split(','), mainS = +opt('mainS', 60);
    for (let k = 0; k < arms.length; k++) { const a = arms[k], tag = (k + 1) + ':' + a; try {
      await rig.ev('WS395.off()'); await rig.frames(10);
      const f = await rig.J(`WS395.fresh(${k + 1})`); log(tag + ' fresh ' + JSON.stringify(f));
      const t0 = Date.now(); let worstMain = 0; while (Date.now() - t0 < mainS * 1000) worstMain = Math.max(worstMain, await rig.J('WS395.frames(30)'));
      const w = await rig.J(`WS395.warm('${a}')`); log(tag + ' warm ' + JSON.stringify(w)); await rig.frames(20);
      const r = await rig.J(`WS395.first('${tag}')`); r.arm = a; r.fresh = f; r.warm = w; r.worstMain = worstMain; res.arms.push(r); log(tag + ' FIRST CAPTURE ' + JSON.stringify({ got: r.got, worst: r.worst, lead: r.lead, rt: r.rt })); save();
    } catch (e) { bad++; log('FAILED ' + tag + ' ' + (e && e.stack || e)); } }
    const txt = await rig.J("(typeof FLIGHT_REC !== 'undefined' && FLIGHT_REC.rec && typeof FLIGHT_REC.rec.logParts === 'function' ? FLIGHT_REC.rec.logParts().join('') : '')");
    fs.writeFileSync(path.join(OUT, 'ws395.flightlog.json'), txt || ''); log('log ' + (txt ? (txt.length / 1e6).toFixed(1) + ' MB' : 'EMPTY'));
  } catch (e) { bad++; log('FAILED ' + (e && e.stack || e)); try { if (rig) log(JSON.stringify(await rig.why()).slice(0, 900)); } catch (e2) {} }
  finally { if (rig) try { log('errors ' + JSON.stringify((rig.errors || []).slice(0, 5)).slice(0, 500)); await rig.close(); } catch (e3) {} }
  save(); log(bad ? 'WS395_ERRORS ' + bad : 'WS395_OK'); process.exit(bad ? 1 : 0);
})();
