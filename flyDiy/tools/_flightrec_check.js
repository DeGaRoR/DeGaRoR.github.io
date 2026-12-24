#!/usr/bin/env node
// GATE FLIGHTREC (G620) - the flight recorder (src/viewer/flight_recorder.js) and its reader (tools/analyze_log.js).
// The module as it ships, on a fake page (a window, a document that can hide, a renderer whose render() calls its
// shadow map's, a WebGL2 context with the timer extension that THROWS if two TIME_ELAPSED queries nest):
//   1. THE ROW: a scripted clock drives frames through the loop's own hooks (begin / push / pop / lap / end) -
//      every CPU slot gets exactly the time its section took, the nested pushes (the premises inside the world, the
//      shadow pass inside the render, a shader link) come out of the enclosing section, the split sums to the work;
//      the wall interval, the steps owed and taken, the draws and triangles summed over the frame's renders, the
//      aeroplane's numbers from the probe, the phase and camera codes.
//   2. FREEZES COUNT: a 400 ms interval is kept, flagged and an event; a gap spent HIDDEN is flagged away, not a
//      freeze; a frame the loop abandoned (a throw) is closed by the next begin.
//   3. THE WRAPPERS CHANGE NOTHING: render / shadow / linkProgram / getProgramParameter return what the originals
//      return with the arguments they were given; the GPU query yields to another module's (theirs works, no
//      nesting), stays off while theirs runs, and times the frame (the fake's 5 ms) otherwise.
//   4. THE RING AND THE STORE'S CHUNKS: past the ring's length the rows wrap, a full chunk is handed on with its
//      own rows, the log's JSON parses and carries the ring's last rows.
//   5. THE READER: analyze_log.js on two scripted sessions - a clean one (every ROLLOUT target PASS) and one with a
//      150 ms freeze, a 4 s stretch at 20 fps in the climb, a 40 fps taxi and a 1.2 s task (the four FAIL, the stand
//      PASS), the phases from the autopilot and from the aeroplane under the hand, the worst frame's events.
//   6. THE COST: 100 000 frames of the loop's real hook sequence on the real clock - the recorder's own time a frame
//      (budget 0.2 ms; asserted under 0.02 ms here, node's clock being faster than a browser's) and its ALLOCATION
//      a frame measured in a child node with a 128 MB young generation (asserted under 8 bytes a frame over the
//      same clock calls done bare).
//   7. THE WIRING: the hooks where the loop needs them (app.js, render_world.js), the module in the build before
//      app.js, the graphics rows, the F8 panel's and the flyout's frame rates reading rendered frames.
//   G3322 (FLIGHTREC-DETAIL, format v2): the flight's columns land in the row as the probe gave them (1); the header
//      says v2 with its units (4); a scripted take-off with a 'flight' event reads back through the analyzer - the
//      roll's reference heading, the rudder's reversals, the tail coming up, the lift-off, the veer after it, the
//      cross wind - and the same log stripped to v1 still reads, off the track (5b); the cost and allocation runs
//      (6) fill every new field.
//   SND-LOG (the user 22 Dec): the sound in the log - audio.js on a page that is not secure, with a fake recorder: the settings
//      old -> new (kept before the recorder), the start's whole state, the 5 s bus sample, the engine voice silent and why,
//      snd_read.js reading it back, and the wiring (the header, the sampler, music.js's facts and who made them, the readers).
//   node tools/_flightrec_check.js        -> "GATE FLIGHTREC: PASS|FAIL"
'use strict';
const fs = require('fs'), path = require('path'), v8 = require('v8');
const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'src', 'viewer', 'flight_recorder.js');
// G3322: the flight's fields as a probe fills them (app.js: sim.out / sim.ctl / ap.profile) - every number exact in a Float32
const FLIGHT_FIELDS = { hdg: 271.5, pitch: 11.25, bank: -3.5, beta: 1.5, ias: 22.5, ail: 0.25, elev: -0.125, rud: -0.375, thr: 1, brake: 0, brd: 0.5, flap: 0.25, pilot: 'club', wspd: 4.5, wdir: 250 };
function flightFields(P) { P.hdg = 271.5; P.pitch = 11.25; P.bank = -3.5; P.beta = 1.5; P.ias = 22.5; P.ail = 0.25; P.elev = -0.125; P.rud = -0.375; P.thr = 1; P.brake = 0; P.brd = 0.5; P.flap = 0.25; P.pilot = 'club'; P.wspd = 4.5; P.wdir = 250; }

// ---- the child: the allocation measurement ------------------------------------------------------------------------
if (process.argv.includes('--alloc')) {
  global.window = { location: { search: '' }, localStorage: { getItem: () => null, setItem() {} } };
  const FR = require(SRC);
  // A CLOCK THAT ALLOCATES NOTHING: integer-valued (V8 never boxes a small integer). A double-valued clock - node's
  // performance.now(), or a typed array's cell - comes back as a fresh heap number from every call V8 does not inline
  // (16-32 bytes; measured), which is the clock read's cost in any caller, not the recorder's; the same for a double
  // passed across a call (the frame's timestamp)
  let CI = 1000, TI = 1000;
  const R = FR.make({ frames: 65536, now: () => (CI += 13) });
  const rend = fakeRenderer(null, { nolog: true }).renderer;
  R.attach(rend, { frame(P, cg) { P.garage = false; P.running = true; P.held = false; P.manual = false; P.cam = 'chase'; P.phase = 'CLIMB'; P.spd = 40.5; P.vs = 2.5; P.agl = 120.5; flightFields(P); } });
  const cg = [1.5, 2.5, 3.5], pc = { steps: 2 };
  const frameRec = () => { TI += 33; hookFrame(R, rend, TI, pc, cg); };
  const newUsed = () => v8.getHeapSpaceStatistics().find(s => s.space_name === 'new_space').space_used_size;
  for (let i = 0; i < 300000; i++) frameRec();   // warm: the JIT settles
  const M = 20000, per = [];
  for (let rep = 0; rep < 3; rep++) { global.gc(); const a = newUsed(); for (let i = 0; i < M; i++) frameRec(); per.push((newUsed() - a) / M); }
  process.stdout.write(JSON.stringify({ bytes: Math.min(...per), reps: per }));
  process.exit(0);
}

let fails = 0;
const verdict = (ok, line) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + line); };
const near = (a, b, e) => Math.abs(a - b) <= (e == null ? 1e-3 : e);

// ---- the fakes ------------------------------------------------------------------------------------------------------
// a renderer whose render() takes `renderMs` on the clock, calls the shadow map (which takes `shadowMs`), and leaves
// info.render as three's autoReset does: this call's own draws
function fakeRenderer(clock, o) {
  o = o || {};
  const log = [];
  const renderer = {
    info: { render: { calls: 0, triangles: 0 }, autoReset: true },
    shadowMap: { render(lights, scene, cam) { if (!o.nolog) log.push(['shadow', lights, scene, cam]); if (clock) clock.t += o.shadowMs || 0; return 'shadow-ret'; } },
    render(scene, cam) {
      if (!o.nolog) log.push(['render', scene, cam]);
      this.info.render.calls = 0; this.info.render.triangles = 0;
      this.shadowMap.render('L', scene, cam);
      if (clock) clock.t += o.renderMs || 0;
      this.info.render.calls = o.calls || 7; this.info.render.triangles = o.tris || 1000;
      return 'render-ret';
    },
    getContext: () => o.gl || null, domElement: { width: 1920, height: 1080, clientWidth: 1920, clientHeight: 1080 },
  };
  return { renderer, log };
}
// a WebGL2 context with EXT_disjoint_timer_query_webgl2: a result lands 2 frames after its query ends; two open
// TIME_ELAPSED queries THROW (the real GL's INVALID_OPERATION, made loud)
function fakeGL(clock) {
  const TE = 0x88BF, AVAIL = 0x8867, RESULT = 0x8866, DISJ = 0x8FBB, LINK = 0x8B82;
  const S = { active: null, frame: 0, nested: 0, links: 0, begins: [] };
  const gl = {
    QUERY_RESULT_AVAILABLE: AVAIL, QUERY_RESULT: RESULT, LINK_STATUS: LINK, VENDOR: 1, RENDERER: 2, VERSION: 3, MAX_TEXTURE_SIZE: 4,
    getExtension: n => n === 'EXT_disjoint_timer_query_webgl2' ? { TIME_ELAPSED_EXT: TE, GPU_DISJOINT_EXT: DISJ } : null,
    createQuery: () => ({ done: -1 }),
    beginQuery(t, q) { if (t === TE) { if (S.active) { S.nested++; throw new Error('INVALID_OPERATION: a TIME_ELAPSED query is already active'); } S.active = q; S.begins.push(q); } },
    endQuery(t) { if (t === TE) { if (!S.active) throw new Error('INVALID_OPERATION: no active query'); S.active.done = S.frame; S.active = null; } },
    getQueryParameter: (q, p) => p === AVAIL ? (q.done >= 0 && S.frame - q.done >= 2) : 5e6,
    getParameter: p => p === DISJ ? false : 'fake',
    linkProgram(p) { S.links++; p.linked = true; if (clock) clock.t += 2; return 'link-ret'; },
    getProgramInfoLog(p) { if (clock) clock.t += 3; return 'log-of-' + p.id; },
    getProgramParameter(p, pn) { return pn === LINK ? !!p.linked : 'other-' + pn; },
  };
  return { gl, S };
}
// the loop's hook sequence, as app.js runs it (two solver steps; the world with its premises, fill and cover; the
// render with its shadow pass; three renders a frame: a probe, the mirror, the main)
function hookFrame(R, rend, ts, pc, cg) {
  R.begin(ts, pc);
  for (let k = 0; k < pc.steps; k++) { R.push(0); R.pop(); R.push(1); R.pop(); }
  R.lap(12);
  R.push(3); R.pop(); R.push(5); R.pop(); R.push(4); R.pop();
  rend.render(null, null);
  R.lap(2); R.lap(6); R.lap(7);
  rend.render(null, null);
  R.lap(8);
  rend.render(null, null);
  R.lap(9);
  R.end(true, cg);
}

// ---- the page ---------------------------------------------------------------------------------------------------------
const clock = { t: 1000 };
const visHandlers = [];
const visHandler = () => visHandlers.forEach(f => f());
const doc = { hidden: false, readyState: 'complete', body: null, addEventListener: (k, f) => { if (k === 'visibilitychange') visHandlers.push(f); } };
global.window = { location: { search: '' }, localStorage: { getItem: () => null, setItem() {} }, document: doc, BOOT: { state: 'loading', set: 'rollout' } };
const FR = require(SRC);
const An = require(path.join(__dirname, 'analyze_log.js'));
const FDl = require(path.join(__dirname, 'frame_dist.js')).line;
const W = global.window;

// GPU memory accounting uses only the allocator's inputs. The fake deliberately has no resource queries.
{
  const { gl } = fakeGL();
  for (const key of ['bindTexture', 'texImage2D', 'compressedTexImage2D', 'deleteTexture', 'generateMipmap',
    'bindBuffer', 'bufferData', 'deleteBuffer', 'bindRenderbuffer', 'renderbufferStorageMultisample',
    'deleteRenderbuffer', 'framebufferTexture2D']) gl[key] = () => {};
  for (const key of ['createTexture', 'createBuffer', 'createRenderbuffer']) gl[key] = () => ({});
  const r = FR.make({ frames: 32, now: () => 10 });
  r.attach(fakeRenderer(null, { gl }).renderer);
  const snap = () => {
    r.event('gfx', null, null, 'test');
    const row = r.eventsSince().find(x => x[1] === 'gpumem');
    return row ? row[3] : { live: {}, owners: {}, top: [] };
  };
  const tx = gl.createTexture(), tex = 0x0DE1, rgba = 0x8058;
  gl.bindTexture(tex, tx);
  gl.texImage2D(tex, 0, rgba, 8, 8, 0, 0x1908, 0x1401, null);
  verdict(snap().live.textures === 256, 'gpu memory: texture upload allocates');
  gl.texImage2D(tex, 0, rgba, 4, 4, 0, 0x1908, 0x1401, null);
  verdict(snap().live.textures === 64, 'gpu memory: re-upload replaces a level');
  gl.generateMipmap(tex);
  verdict(snap().live.textures === 84, 'gpu memory: mipmaps count each level once');
  gl.framebufferTexture2D(0x8D40, 0x8CE0, tex, tx, 0);
  const tgt = snap();
  verdict(tgt.live.textures === 0 && tgt.live.targets === 84 && tgt.top[0].kind === 'targets',
    'gpu memory: framebuffer texture moves to the target column');
  gl.deleteTexture(tx);
  verdict(snap().live.targets === 0, 'gpu memory: texture deletion frees target storage');
  gl.bindTexture(tex, gl.createTexture());
  gl.compressedTexImage2D(tex, 0, 0x83F3, 8, 4, 0, new Uint8Array(64), 16, 32);
  verdict(snap().live.textures === 32, 'gpu memory: compressed upload uses its specified byte count');
  const buffer = gl.createBuffer();
  gl.bindBuffer(0x8892, buffer);
  gl.bufferData(0x8892, new Float32Array(32), 0x88E4, 4, 8);
  verdict(snap().live.buffers === 32, 'gpu memory: buffer upload counts the element range');
  gl.deleteBuffer(buffer);
  verdict(snap().live.buffers === 0, 'gpu memory: buffer deletion frees storage');
  const rb = gl.createRenderbuffer();
  gl.bindRenderbuffer(0x8D41, rb);
  gl.renderbufferStorageMultisample(0x8D41, 4, rgba, 16, 8);
  const msaa = snap();
  verdict(msaa.live.targets === 2048 && msaa.peak === 2080 && msaa.owners.unowned === 2080,
    'gpu memory: MSAA allocates per sample and updates the peak and unowned bytes');
  gl.deleteRenderbuffer(rb);
  verdict(snap().live.targets === 0 && snap().peak === 2080, 'gpu memory: renderbuffer deletion preserves the peak');
}
verdict(W.FLIGHT_REC === FR && typeof FR.make === 'function', 'the module publishes window.FLIGHT_REC');
const S = FR.rec.S, SL = FR.SLOTS;

// ---- 1. the row -------------------------------------------------------------------------------------------------------
{
  const R = FR.make({ now: () => clock.t, frames: 1024, chunk: 256 });
  const { gl, S: G } = fakeGL(clock);
  const { renderer, log } = fakeRenderer(clock, { renderMs: 3, shadowMs: 1.5, calls: 9, tris: 2500, gl });
  const probe = { frame(P, cg) { P.garage = false; P.running = true; P.held = false; P.manual = false; P.cam = 'chase'; P.phase = 'CLIMB'; P.spd = 41; P.vs = 2.5; P.agl = cg ? cg[1] - 10 : NaN; flightFields(P); } };
  R.attach(renderer, probe);
  const adv = ms => { clock.t += ms; };
  let ts = 5000;
  const oneFrame = (steps, extra) => {
    ts += 33.3; clock.t = ts + 0.5;
    R.begin(ts, { steps });
    for (let k = 0; k < steps; k++) { R.push(0); adv(0.2); R.pop(); R.push(1); adv(1.0); R.pop(); }
    adv(0.3); R.lap(S.other);
    adv(0.4); R.push(S.prem); adv(0.5); R.pop(); adv(0.6); R.push(S.cover); adv(0.25); R.pop(); adv(0.5); R.lap(S.world);
    adv(0.4); R.lap(S.scene); adv(0.1); R.lap(S.hud); R.lap(S.mirror);
    if (extra) extra();
    renderer.render('scene', 'cam'); R.lap(S.render);
    adv(0.2); R.end(true, [3, 110, 4]);
  };
  for (let i = 0; i < 4; i++) oneFrame(2);
  const r = R.row(R.frame - 1);
  const want = { script: 0.4, solver: 2.0, other: 0.5, prem: 0.5, cover: 0.25, world: 1.5, scene: 0.4, hud: 0.1, mirror: 0, render: 3.0, shadow: 1.5, shader: 0, fill: 0 };
  let sum = 0; for (const k of SL) sum += r[k];
  const bad = Object.keys(want).filter(k => !near(r[k], want[k], 1e-3));
  verdict(!bad.length, `1 each slot has its section's time (script ${r.script.toFixed(2)}, solver ${r.solver.toFixed(2)}, world ${r.world.toFixed(2)} with prem ${r.prem.toFixed(2)} / cover ${r.cover.toFixed(2)} out, render ${r.render.toFixed(2)} with shadow ${r.shadow.toFixed(2)} out)` + (bad.length ? ' - wrong: ' + bad.map(k => k + ' ' + r[k].toFixed(3) + ' != ' + want[k]).join(', ') : ''));
  verdict(near(sum, r.work, 1e-3) && near(r.work, 10.15, 1e-3), `  the split sums to the work (${sum.toFixed(3)} = ${r.work.toFixed(3)} ms)`);
  verdict(near(r.dt, 33.3, 1e-3) && r.owed === 2 && r.taken === 2, `  the wall interval ${r.dt.toFixed(1)} ms, steps owed ${r.owed} / taken ${r.taken}`);
  verdict(r.calls === 9 && r.tris === 2500, `  draws ${r.calls} and triangles ${r.tris} (renderer.info after each render, summed)`);
  verdict(near(r.agl, 100, 1e-4) && near(r.spd, 41, 1e-4) && near(r.x, 3) && FR.rec.S && R.names.phase[r.phase] === 'CLIMB' && R.names.cam[r.cam] === 'chase' && (r.flags & FR.F.running),
    `  the probe: agl ${r.agl}, speed ${r.spd}, phase ${R.names.phase[r.phase]}, camera ${R.names.cam[r.cam]}, flags ${r.flags}`);
  // G3322: the flight's columns, as the probe gave them (every value exact in a Float32), the pilot a code
  { const want = FLIGHT_FIELDS, bad = Object.keys(want).filter(k => k !== 'pilot' && r[k] !== want[k]);
    verdict(!bad.length && R.names.pilot[r.pilot] === want.pilot && FR.COLS.length === 52,
      `  G3322 the flight's columns: hdg ${r.hdg}, pitch ${r.pitch}, bank ${r.bank}, beta ${r.beta}, ias ${r.ias}, ail ${r.ail} elev ${r.elev} rud ${r.rud} thr ${r.thr} brake ${r.brake} brd ${r.brd} flap ${r.flap}, pilot ${R.names.pilot[r.pilot]}, wind ${r.wspd} m/s from ${r.wdir}; ${FR.COLS.length} columns` + (bad.length ? ' - wrong: ' + bad.join(', ') : '')); }
  // a shader link inside the render: its time is the shader slot's, an event, and the page held by the first status read
  oneFrame(1, () => { const p = { id: 7 }; const a = gl.linkProgram(p); const lg = gl.getProgramInfoLog(p); const st = gl.getProgramParameter(p, gl.LINK_STATUS); const o2 = gl.getProgramParameter(p, 35); oneFrame.ret = [a, lg, st, o2]; });
  const r2 = R.row(R.frame - 1);
  const evL = R.events.filter(e => e[1] === 'link' || e[1] === 'linkwait');
  verdict(near(r2.shader, 5, 1e-3) && near(r2.render, 3.0, 1e-3) && evL.length === 2 && evL[1][2] === 3,
    `  a link in the frame: shader ${r2.shader.toFixed(2)} ms (link 2 + the status wait 3), render still ${r2.render.toFixed(2)}, events ${evL.map(e => e[1] + ' ' + e[2]).join(', ')}`);
  verdict(JSON.stringify(oneFrame.ret) === JSON.stringify(['link-ret', 'log-of-7', true, 'other-35']) && G.links === 1,
    `3 the GL wrappers return what the GL returns (${oneFrame.ret.join(', ')}), the link made once`);
  const rl = log.filter(x => x[0] === 'render'), sl = log.filter(x => x[0] === 'shadow');
  verdict(rl.every(x => x[1] === 'scene' && x[2] === 'cam') && sl.every(x => x[1] === 'L' && x[2] === 'scene' && x[3] === 'cam') && renderer.render('a', 'b') === 'render-ret' && renderer.shadowMap.render(1, 2, 3) === 'shadow-ret',
    `  render() and the shadow map's render() pass their arguments and return their values (${rl.length} renders, ${sl.length} shadow passes)`);
  // the GPU: the fake's 5 ms lands on its frame two frames on
  for (let i = 0; i < 12; i++) { G.frame++; oneFrame(1); }
  const withGpu = [];
  for (let f = R.frame - 12; f < R.frame; f++) { const g = R.row(f).gpu; if (g === g) withGpu.push(g); }
  // (PERF-1 P1: the recorder times 3 frames in 4 - the 4th is the subsystems' - so 12 frames give 9 queries, ~6 landed by now)
  verdict(withGpu.length >= 4 && withGpu.every(g => near(g, 5, 1e-4)) && G.nested === 0, `  the GPU time of the frame: ${withGpu.length} of 12 frames timed so far (3 in 4 are the recorder's; read in batches every 4th frame), ${withGpu[0]} ms each, never nested`);
  // another module opens its own TIME_ELAPSED query mid-frame WITHOUT ASKING, on one of the recorder's frames: ours ends
  // first, theirs works, we stay off for 120 frames
  const TE = gl.getExtension('EXT_disjoint_timer_query_webgl2').TIME_ELAPSED_EXT;
  let theirs = 'none', fForeign = null;
  for (let k = 0; k < 8 && theirs === 'none'; k++) {
    G.frame++;
    oneFrame(1, () => { if (!R.rec.gpu.active) return; const q = gl.createQuery(); try { gl.beginQuery(TE, q); gl.endQuery(TE); theirs = 'ok'; } catch (e) { theirs = e.message; } });
    if (theirs !== 'none') fForeign = R.row(R.frame - 1);
  }
  const beginsAt = G.begins.length;
  for (let i = 0; i < 30; i++) { G.frame++; oneFrame(1); }
  verdict(theirs === 'ok' && fForeign && G.nested === 0 && (fForeign.flags & FR.F.gpuForeign) && !(fForeign.gpu === fForeign.gpu) && G.begins.length === beginsAt && R.rec.gpu.rogue === 1,
    `  another module's timer mid-frame, unasked: theirs ${theirs}, ours yielded (frame flagged, no GPU time, rogue ${R.rec.gpu.rogue}) and stays off (${G.begins.length - beginsAt} of ours in the next 30 frames)`);
  // PERF-1 P1, ONE OWNER: a module that ASKS (FLIGHT_REC.gpuMay) times on the subsystems' frames only - every 4th - and the
  // recorder keeps the other three: both measured, nothing nested, no frame spoiled (the clouds' timer used to black the
  // recorder out for good: 0 timed frames in the owner's 11 Oct log)
  for (let i = 0; i < 100; i++) { G.frame++; oneFrame(1); }   // (past the 120 frames the unasked timer cost)
  let coop = 0, refused = 0; const ok0 = R.rec.gpu.ok, req0 = R.rec.gpu.req;
  for (let i = 0; i < 32; i++) { G.frame++; oneFrame(1, () => { if (!R.gpuMay()) { refused++; return; } const q = gl.createQuery(); try { gl.beginQuery(TE, q); gl.endQuery(TE); coop++; } catch (e) { coop = -1e9; } }); }
  for (let i = 0; i < 8; i++) { G.frame++; oneFrame(1); }   // (the last results land)
  const okN = R.rec.gpu.ok - ok0, reqN = R.rec.gpu.req - req0;
  verdict(coop === 8 && refused === 24 && G.nested === 0 && R.rec.gpu.rogue === 1 && reqN >= 30 && okN >= reqN - 3,
    `  a timer that asks: it timed ${coop} of 32 frames (refused ${refused}), the recorder ${okN} of ${reqN} it asked for, nested ${G.nested}, rogue still ${R.rec.gpu.rogue}`);
}

// ---- 2. freezes, the hidden gap, the abandoned frame ------------------------------------------------------------------------
{
  const R = FR.make({ now: () => clock.t, frames: 1024, chunk: 256 });
  let ts = 10000;
  const f = (gap, work) => { ts += gap; clock.t = ts; R.begin(ts, { steps: 1 }); clock.t += work || 1; R.end(true, null); };
  f(16.7); f(16.7); f(400); f(16.7);
  const fr = R.row(R.frame - 2);
  const evF = R.events.filter(e => e[1] === 'freeze');
  verdict(near(fr.dt, 400) && (fr.flags & FR.F.freeze) && evF.length === 1 && evF[0][2] === 400 && R.freezes === 1,
    `2 a 400 ms interval is KEPT: dt ${fr.dt}, flagged freeze, an event (${evF.length}), counted (${R.freezes})`);
  const st = R.stats(2000);
  verdict(near(st.max, 400) && st.fps < 10, `  the meter counts it: max ${st.max.toFixed(0)} ms, ${st.fps.toFixed(1)} fps over the window`);
  // hidden in the gap: away, not a freeze
  ts += 5; doc.hidden = true; clock.t = ts; visHandler(); doc.hidden = false;
  f(3000); f(16.7);
  const fa = R.row(R.frame - 2);
  verdict((fa.flags & FR.F.away) && !(fa.flags & FR.F.freeze) && R.freezes === 1, `  a 3 s gap with the page hidden: flagged away (${fa.flags}), not a freeze (still ${R.freezes})`);
  const st2 = R.stats(2000);
  verdict(st2.max < 20, `  ...and the meter leaves it out (max ${st2.max.toFixed(1)} ms)`);
  // a frame the loop abandoned (a throw between begin and end): the next begin closes it
  ts += 16.7; clock.t = ts; R.begin(ts, { steps: 1 }); clock.t += 4; R.lap(S.world);
  const before = R.frame;
  f(16.7);
  verdict(R.frame === before + 2 && near(R.row(before).world, 4) && !R.open, `  a frame abandoned mid-loop is closed by the next begin (its world ${R.row(before).world} ms kept)`);
  // a held frame (the boot's hold: no render) is a row flagged noRender
  ts += 16.7; clock.t = ts; R.begin(ts, { steps: 1 }); R.end(false, null);
  verdict(R.row(R.frame - 1).flags & FR.F.noRender, '  a held frame (the loading screen\'s) is a row flagged noRender');
}

// ---- 4. the ring and the chunks ----------------------------------------------------------------------------------------------
{
  const R = FR.make({ now: () => clock.t, frames: 1024, chunk: 256 });
  const sunk = [];
  R.chunkSink = k => sunk.push(R.chunkRec(k));
  let ts = 0;
  for (let i = 0; i < 3000; i++) { ts += 16; clock.t = ts; R.begin(ts, { steps: 1 }); clock.t += (i % 7); R.lap(S.world); R.end(true, [i, 0, 0]); }
  const ks = sunk.map(c => c.k);
  const okK = ks.length === 11 && ks.every((k, i) => k === i);
  const c5 = sunk[5], NC = FR.COLS.length, cx = FR.COLS.indexOf('x');
  const okRows = c5 && c5.n === 256 && c5.first === 1280 && c5.f[0 * NC + cx] === 1280 && c5.f[255 * NC + cx] === 1535 && c5.t[0] === 1281 * 16;
  verdict(okK && okRows, `4 3000 frames through a 1024 ring: chunks ${ks.join(',')} handed on as they fill, chunk 5 holds frames 1280-1535 (x ${c5 && c5.f[cx]}..${c5 && c5.f[255 * NC + cx]})`);
  const L = JSON.parse(R.logParts().join(''));
  verdict(L.frames.n === 1024 && L.frames.first === 3000 - 1024 && L.frames.x[0] === 1976 && L.frames.x[1023] === 2999 && L.header.format === 'flydiy-flightlog' && L.header.cols.length === NC,
    `  the log's JSON parses: the ring's last ${L.frames.n} frames (x ${L.frames.x[0]}..${L.frames.x[1023]}), the header's ${L.header.cols.length} columns`);
  verdict(L.header.v === 2 && L.header.units && Object.keys(FLIGHT_FIELDS).every(k => L.header.cols.indexOf(k) >= 0 && L.header.units[k]) && L.header.codes.pilot[0] === '' && L.header.flights === 0,
    `  G3322 the header: format v${L.header.v}, the flight's ${Object.keys(FLIGHT_FIELDS).length} columns with their units, the pilot's codes, ${L.header.flights} flights`);
}

// ---- 5. the reader on two scripted sessions ------------------------------------------------------------------------------
function session(script) {
  const R = FR.make({ now: () => clock.t, frames: 65536 });
  const st = { garage: false, running: true, held: false, manual: false, phase: 'DEPART', cam: 'chase', spd: 0, vs: 0, agl: 1.2 };
  R.attach(null, { frame(P) { Object.assign(P, st); } });
  const B = W.BOOT; B.state = 'loading'; B.set = 'rollout';
  let ts = 0;
  const run = (secs, dtMs, set, each) => { Object.assign(st, set || {}); const n = Math.round(secs * 1000 / dtMs); for (let i = 0; i < n; i++) { ts += dtMs; clock.t = ts; R.begin(ts, { steps: 1 }); if (each) each(i); clock.t += 2; R.lap(S.world); R.end(true, [0, 0, 0]); } };
  st.held = true; run(3, 16.7);                              // the roll-out screen, held
  st.held = false; run(1, 16.7);                             // the last frames under the screen
  B.state = 'gone';
  script(run, st, R, () => ts);
  return JSON.parse(R.logParts().join(''));
}
{
  const clean = session(run => {
    run(10, 16.7, { phase: 'DEPART', spd: 0 });           // the stand at 60
    run(10, 18, { phase: 'TAXI', spd: 6 });                // the taxi at 55
    run(5, 16.7, { phase: 'ROLL', spd: 25 });
    run(10, 25, { phase: 'CLIMB', spd: 40, agl: 200, vs: 3 });
    run(5, 30, { phase: 'CRUISE', spd: 50, agl: 400, vs: 0 });
  });
  const A = An.analyze(clean);
  const ph = Object.fromEntries(A.phases.map(p => [p.phase, p]));
  verdict(A.revealT != null && ph.boot && ph.stand && ph.taxi && ph['take-off'] && ph.climb && ph.cruise && near(ph.stand.fpsP50, 1000 / 16.7, 0.1) && near(ph.taxi.fpsP50, 1000 / 18, 0.1),
    `5 a clean session: the phases ${A.phases.map(p => p.phase + ' ' + p.fpsP50.toFixed(0)).join(', ')} fps; the reveal found`);
  verdict(A.targets.every(g => g.ok), '  every ROLLOUT target PASS on it: ' + A.targets.map(g => g.id + ' ' + (g.ok ? 'PASS' : 'FAIL ' + g.got)).join(', '));
  const bad = session((run, st, R, now) => {
    run(10, 16.7, { phase: 'DEPART', spd: 0 });
    run(0.2, 150, { phase: 'DEPART', spd: 0 }, i => { R.event('longtask', clock.t - 140, 145, 'self'); R.event('link', clock.t - 120, 80, 3); });   // a 150 ms freeze (one frame)
    run(3, 16.7, { phase: 'DEPART', spd: 0 });
    run(10, 25, { phase: 'TAXI', spd: 6 });                // the taxi at 40
    run(4, 50, { phase: 'CLIMB', spd: 40, agl: 200, vs: 3 });   // 4 s at 20 fps
    run(3, 16.7, { phase: 'CRUISE', spd: 50, agl: 400, vs: 0 });
    R.event('longtask', now() - 2000, 1200, 'self');
  });
  const B2 = An.analyze(bad), T = Object.fromEntries(B2.targets.map(g => [g.id, g]));
  verdict(!T.frame100.ok && !T.slow3s.ok && T.stand50.ok && !T.taxi50.ok && !T.task1s.ok,
    '  a session with a 150 ms freeze, 4 s at 20 fps climbing, a 40 fps taxi, a 1.2 s task: ' + B2.targets.map(g => g.id + ' ' + (g.ok ? 'PASS' : 'FAIL')).join(', '));
  const w0 = B2.worst[0];
  verdict(w0 && near(w0.dt, 150, 0.01) && w0.phase === 'stand' && w0.events.some(e => e.kind === 'longtask') && w0.events.some(e => e.kind === 'link') && w0.before && w0.before.work > 0,
    `  the worst frame: ${w0 && w0.dt} ms at the stand, with the long task and the link in its interval and the frame before's split`);
  verdict(near(B2.stretches[0].ms, 4000, 60) && B2.stretches[0].phase === 'climb', `  the longest stretch below 30 fps: ${(B2.stretches[0].ms / 1000).toFixed(2)} s in the climb`);
  // G1360: the frame-length distribution over the scored frames - every frame in one bucket, the 150 ms freeze in 100-250,
  // the 4 s at 20 fps (50 ms) in 40-60, the 40 fps taxi (25 ms) in 20-40; over 1.5x / 3x the cap (60 Hz here: no cap)
  {
    const D = B2.dist, Bk = Object.fromEntries((D && D.buckets || []).map(b => [b.k, b.n])), sum = D ? D.buckets.reduce((a, b) => a + b.n, 0) : -1;
    const tx = B2.phases.find(p => p.phase === 'taxi');
    verdict(D && D.n === B2.scopeFrames && sum === D.n && Bk['100-250'] === 1 && D.over100 === 1 && D.over1s === 0 && near(Bk['40-60'], 80, 2) && near(Bk['20-40'], 400, 2)
      && D.over15.n >= 81 && D.over3x.n >= 1 && D.p50 < 20 && near(D.worst, 150, 0.01) && tx && tx.dist && near(tx.dist.p50, 25, 0.01) && /FRAME-LENGTH DISTRIBUTION/.test(An.report(B2)),
      `  the frame-length distribution: ${D ? FDl(D) : 'none'}`);
  }
  // under the hand: the phases from the aeroplane itself
  const hand = session(run => {
    run(2, 16.7, { manual: true, phase: 'CLIMB', spd: 0, agl: 1.2, vs: 0 });
    run(2, 16.7, { manual: true, spd: 5 });
    run(2, 16.7, { manual: true, spd: 20 });
    run(2, 16.7, { manual: true, spd: 35, agl: 50, vs: 4 });
    run(2, 16.7, { manual: true, spd: 45, agl: 300, vs: 0.3 });
    run(2, 16.7, { manual: true, spd: 45, agl: 300, vs: -3 });
  });
  const H2 = An.analyze(hand);
  verdict(['stand', 'taxi', 'take-off', 'climb', 'cruise', 'descent'].every(p => H2.phases.some(x => x.phase === p && x.frames > 100)),
    '  under the hand (the autopilot\'s phase ignored): ' + H2.phases.map(p => p.phase + ' ' + p.frames).join(', '));
  // a roll-out screen that gave up early (its hard timeout) and lifted again later: the FIRST reveal counts, and a
  // stall in between is in plain sight
  const two = session((run, st, R) => {
    run(3, 16.7, { phase: 'TAXI', spd: 4 });
    W.BOOT.state = 'landing'; run(0.2, 200, { phase: 'TAXI', spd: 4 });   // (flagged boot again: not scored)
    W.BOOT.state = 'gone'; run(2, 16.7, { phase: 'TAXI', spd: 4 });
  });
  const T2 = An.analyze(two);
  verdict(T2.reveals.length === 2 && T2.revealT === T2.reveals[0] && T2.scopeFrames > 250, `  two reveals (a screen lifted by its timeout, then for good): scored from the first (${T2.reveals.length} reveals, ${T2.scopeFrames} frames scored)`);
  const txt = An.report(B2);
  verdict(/THE ROLLOUT TARGETS/.test(txt) && /ROLLOUT: FAIL/.test(txt) && /THE WORST/.test(txt), '  the report prints (' + txt.split('\n').length + ' lines)');
}

// ---- 5b. G3322: a take-off, read back --------------------------------------------------------------------------------------
// The user's 18 Oct log (the pilot veering at lift-off) is what the flight's columns are for: a scripted HOLD -> ROLL ->
// LIFTOFF -> CLIMB heading east (+x) in a wind from the north, the rudder +0.3 / -0.3 / +0.3 on the roll (two reversals),
// the nose drifting 1 deg a second (5.7 off the roll's first 0.5 s at the LIFTOFF), the tail up at 3 s (the pitch
// 12 -> 8), the LIFTOFF at 6 s, then a veer of 10 deg a second for 3 s. The analyzer must read all of it back - and the
// same log stripped to v1 must still find the take-off (off the track)
{
  const R = FR.make({ now: () => clock.t, frames: 65536 });
  const st = { garage: false, running: true, held: false, manual: false, phase: 'HOLD', cam: 'chase', spd: 0, vs: 0, agl: 1.2,
    hdg: 90, pitch: 12, bank: 0, beta: 0, ias: 0, ail: 0, elev: 0, rud: 0, thr: 0, brake: 0, brd: 0, flap: 0, pilot: 'club', wspd: 4, wdir: 0, newFlight: false };
  let asked = 0;
  R.attach(null, { frame(P) { Object.assign(P, st); },
    flight: () => { asked++; return { route: { from: 'HOME', to: 'w3', base: 'HOME' }, pilot: { style: 'normal', profile: 'club', persona: 'club' },
      damage: { on: true, param: null, url: true, dflt: false }, build: { name: 'T', hash: '0badf00d', chars: 9 },
      day: { date: '2026-06-21', utc: 3600, wind: { kts: 8, dirDeg: 0, gust: 0.15 } }, world: 'jolene' }; } });
  W.BOOT.state = 'gone';
  let ts = 0;
  const pos = [0, 1.2, 0];
  const run = (secs, set, each) => { Object.assign(st, set || {}); const n = Math.round(secs * 60);
    for (let i = 0; i < n; i++) { if (each) each(i / 60, i); ts += 1000 / 60; clock.t = ts; pos[0] += st.spd / 60; R.begin(ts, { steps: 1 }); clock.t += 2; R.lap(S.world); R.end(true, pos); } };
  run(1, { phase: 'HOLD' }, (t, i) => { st.newFlight = i === 0; });
  run(6, { phase: 'ROLL', thr: 1 }, t => { st.spd = 2.5 * t; st.ias = 2.5 * t; st.hdg = 90 + t; st.rud = t < 2 ? 0.3 : t < 4 ? -0.3 : 0.3; st.pitch = t < 3 ? 12 : 8; });
  run(3, { phase: 'LIFTOFF', spd: 16, ias: 16, rud: -0.5 }, t => { st.agl = 1.2 + 3 * t; st.hdg = 96 + 10 * t; st.bank = 5 * t; });
  run(2, { phase: 'CLIMB', agl: 20 });
  const log = JSON.parse(R.logParts().join(''));
  const A = An.analyze(log), o = A.takeoffs[0] || null;
  verdict(asked === 1 && A.flight.flights.length === 1 && A.flight.flights[0].route.to === 'w3' && A.flight.flights[0].n === 1 && log.header.flight && log.header.flight.route.from === 'HOME' && log.header.flights === 1,
    `5b G3322 one 'flight' event at the flight's start (asked ${asked}x): ${A.flight.flights.map(f => f.route.from + ' > ' + f.route.to + ', ' + f.pilot.profile + ', damage ' + f.damage.on).join('; ')}; the header's flight is it`);
  verdict(A.takeoffs.length === 1 && o.from === 'HOLD' && near(o.ref, 90.25, 0.3) && o.haveHdg && o.roll.ctl.rud && o.roll.ctl.rud.rev === 2 && near(o.roll.ctl.rud.min, -0.3, 1e-4) && near(o.roll.dh.v, 5.74, 0.05),
    `  the take-off: from ${o && o.from}, the reference heading ${o && o.ref.toFixed(2)} (the nose), the roll's rudder ${o && o.roll.ctl.rud ? o.roll.ctl.rud.min.toFixed(2) + '..' + o.roll.ctl.rud.max.toFixed(2) + ' with ' + o.roll.ctl.rud.rev + ' reversals' : '-'}, its heading most off ${o && o.roll.dh ? o.roll.dh.v.toFixed(1) : '-'} deg`);
  verdict(o && o.tail && !o.tail.level && o.tail.up && near(o.tail.up.T, 3, 0.05) && o.liftoffPilot && near(o.liftoffPilot.T, 6, 0.05) && o.wheelsOff && o.air && o.air.dh.v > 30 && o.air.ctl.rud.min === -0.5 && o.end.after === 'CLIMB',
    `  the tail up at ${o && o.tail && o.tail.up ? o.tail.up.T.toFixed(2) : '-'} s, the LIFTOFF at ${o && o.liftoffPilot ? o.liftoffPilot.T.toFixed(2) : '-'} s, the veer after it ${o && o.air ? o.air.dh.v.toFixed(1) : '-'} deg, then ${o && o.end.after}`);
  verdict(o && o.wind && near(o.wind.cross, -4, 0.05) && near(o.wind.head, 0, 0.1), `  the wind at the start: ${o && o.wind ? o.wind.spd + ' m/s from ' + o.wind.dir.toFixed(0) + ', cross ' + o.wind.cross.toFixed(2) + ' (from the left), head ' + o.wind.head.toFixed(2) : '-'}`);
  const txt = An.report(A, { takeoff: 1 });
  verdict(/THE TAKE-OFFS: 1/.test(txt) && /the tail: up at 3\.0 s/.test(txt) && /frame by frame/.test(txt) && /flight 1 at/.test(txt), '  the report prints the flight and the take-off (' + txt.split('\n').length + ' lines)');
  // the same log as a v1 log: no flight columns, no flight / wind events
  const v1 = JSON.parse(JSON.stringify(log)), NEWC = Object.keys(FLIGHT_FIELDS);
  for (const k of NEWC) delete v1.frames[k];
  v1.header.cols = v1.header.cols.filter(c => NEWC.indexOf(c) < 0); v1.header.v = 1; delete v1.header.units; delete v1.header.flight; delete v1.header.flights; delete v1.header.codes.pilot;
  v1.events = v1.events.filter(e => e[1] !== 'flight' && e[1] !== 'wind');
  const A1 = An.analyze(v1), o1 = A1.takeoffs[0] || null;
  let t1 = ''; try { t1 = An.report(A1, { takeoff: 1 }); } catch (e) { t1 = 'THREW ' + e.message; }
  verdict(A1.takeoffs.length === 1 && near(o1.ref, 90, 1e-3) && !o1.haveHdg && o1.tail === null && o1.roll.ctl.rud === null && o1.liftoffPilot && near(o1.liftoffPilot.T, 6, 0.05) && /no flight record/.test(t1) && /THE TAKE-OFFS: 1/.test(t1),
    `  the same log as v1: the take-off found off the track (reference ${o1 && o1.ref != null ? o1.ref.toFixed(1) : '-'}, ${o1 && o1.refHow}), no tail, no controls, the report prints`);
}

// ---- 6. the cost ----------------------------------------------------------------------------------------------------------
{
  const R = FR.make({ frames: 65536 });
  const rend = fakeRenderer(null, { nolog: true }).renderer;
  R.attach(rend, { frame(P, cg) { P.garage = false; P.running = true; P.held = false; P.manual = false; P.cam = 'chase'; P.phase = 'CLIMB'; P.spd = 40; P.vs = 2; P.agl = 120; flightFields(P); } });
  const cg = [1, 2, 3], pc = { steps: 2 };
  let ts = 1000;
  for (let i = 0; i < 30000; i++) { ts += 33.3; hookFrame(R, rend, ts, pc, cg); }   // warm
  // the same sequence without the recorder (its hooks no-ops, the fake renderer's own calls kept): the control
  const Z = { begin() {}, end() {}, lap() {}, push() {}, pop() {} };
  const rend0 = fakeRenderer(null, { nolog: true }).renderer;
  for (let i = 0; i < 30000; i++) hookFrame(Z, rend0, i, pc, cg);
  const M = 100000;
  let t = performance.now();
  for (let i = 0; i < M; i++) hookFrame(Z, rend0, i, pc, cg);
  const ctl = (performance.now() - t) / M;
  t = performance.now();
  for (let i = 0; i < M; i++) { ts += 33.3; hookFrame(R, rend, ts, pc, cg); }
  const rec = (performance.now() - t) / M;
  const own = (rec - ctl) * 1000;
  verdict(own < 20, `6 the recorder's own time: ${own.toFixed(2)} us a frame over ${M} frames of the loop's hook sequence (2 steps, 3 renders, 6 laps; budget 200 us, asserted < 20 us in node); its end() self-timed ${R.self().usMean.toFixed(2)} us`);
  // the allocation, in a child with a young generation big enough that no scavenge interrupts the count
  const { execFileSync } = require('child_process');
  let al = null;
  try { al = JSON.parse(execFileSync(process.execPath, ['--expose-gc', '--max-semi-space-size=128', __filename, '--alloc'], { encoding: 'utf8', timeout: 120000 })); } catch (e) { al = { err: String(e.message || e).slice(0, 200) }; }
  verdict(al && !al.err && al.bytes < 4, al && !al.err ? `  its allocation: ${al.bytes.toFixed(2)} bytes a frame over 20 000 frames (the whole hook sequence with its sampled self-timing, a clock that cannot box): the frame's path allocates nothing` : '  the allocation child failed: ' + (al && al.err));
}

// ---- 7. the wiring -----------------------------------------------------------------------------------------------------------
{
  const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
  const app = rd('src/viewer/app.js'), rw = rd('src/viewer/render_world.js'), gfx = rd('src/viewer/gfx_settings.js'), dev = rd('src/viewer/dev_panel.js');
  const { MANIFEST } = require('./build.js');
  const sc = MANIFEST.viewer.scripts;
  verdict(sc.indexOf('flight_recorder.js') >= 0 && sc.indexOf('flight_recorder.js') < sc.indexOf('gfx_settings.js') && sc.indexOf('flight_recorder.js') < sc.indexOf('app.js') && sc.indexOf('flight_recorder.js') < sc.indexOf('render_world.js'),
    `7 the build's MANIFEST loads flight_recorder.js (at ${sc.indexOf('flight_recorder.js')}) before render_world, gfx_settings and app`);
  const L0 = app.indexOf('  function loop(ts) {'), L1 = app.indexOf('\n  }\n', L0), loop = app.slice(L0, L1);
  // RE-PINNED 24 Dec 2026 (A0's ruling, the exact new literal): car-5 passes the recorder the FR-frame CG - the drawn frame's end
  // was `if (FR) FR.end(true, cg);` and is `if (FR) FR.end(true, frCg(cg));` (garage-car-5 e248fe0e2a, B.1: frCg gives the car's
  // place while driving, else cg). The recorder's order - begin after PACE.frame, end before PACE.end - is unchanged.
  const iB = loop.indexOf('if (FR) FR.begin(ts, pc);'), iP = loop.indexOf('const pc = PACE.frame(ts);'), iE = loop.indexOf('if (FR) FR.end(true, frCg(cg));'), iPE = loop.lastIndexOf('PACE.end(');   // (REVEAL: the drawn frame's - a held frame reports earlier, flagged)
  // RE-PINNED 22 Nov 2026 (PERF-TRACE; red since NEW-PLANE a586da804 on master, on claude/perf-codex and every branch of it): the
  // loop's hold was `if (holdRender) {` and is now `if (holdRender || uiHold || <the new-plane chooser open> || <the fleet screen
  // open>) {` - MORE frames are held, and the held frame's body is the same to the character (FR.end(false, cg); POSE_LERP.back();
  // PACE.end(.., true)). What these two checks protect - a held frame ends the recorder's frame unrendered and tells the pace it was
  // held - is unchanged; only the literal of the condition moved. The pattern takes `holdRender` FIRST and any further `|| ...` terms;
  // the body is asserted as before.
  const HOLD = 'if \\(holdRender(?: \\|\\| [^{};]+)?\\) \\{ if \\(FR\\) FR\\.end\\(false, cg\\);';
  verdict(iP >= 0 && iB > iP && iE > 0 && iE < iPE && new RegExp(HOLD).test(loop),
    '  app.js: begin after the frame clock says the frame is ours, end before PACE.end, end(false) on the boot\'s hold');
  verdict(new RegExp(HOLD + ' POSE_LERP\\.back\\(\\); PACE\\.end\\([^;]*, true\\);').test(loop) && /function end\(workMs, physMs, steps, now, ran, held\) \{\s+if \(P\.legacy \|\| held\) return;/.test(app),
    '  app.js: a held frame (holdRender) reports itself to PACE.end flagged held, and the pace counts nothing of it (REVEAL)');
  // GARAGE-LINK (A0 24 Oct; HWCOV): the session header asks the GL nothing - the GPU's name is asked once, when the context is
  // wrapped (a getParameter is a call the page waits on: one header() held the garage boot's end 2.2 s, the GPU linking)
  { const fr = rd('src/viewer/flight_recorder.js'), hd = (fr.match(/function header\(\) \{[\s\S]*?\n    \}\n/) || [''])[0], wg = (fr.match(/function wrapGL\(gl\) \{[\s\S]*?\n    \}\n/) || [''])[0];
    verdict(hd.length > 0 && !/getParameter|getExtension/.test(hd) && /H\.gpu = Object\.assign\(\{\}, rec\.gpuInfo\)/.test(hd) && /rec\.gpuInfo = \{ vendor: gl\.getParameter\(gl\.VENDOR\)/.test(wg),
      '  flight_recorder: header() makes no GL call (the GPU named once in wrapGL, rec.gpuInfo) - GARAGE-LINK'); }
  // GATE-SCREEN (A0 22 Oct): what a loading screen holds after the reveal is the screen's - the rig splits its frames and tasks by
  // the spans BOOT.state was not 'gone' (bootSpans), and the ratchet holds them on their own rows
  { const RT = require('./rollout_ratchet.js'), rp = rd('tools/rollout_perf.js');
    const fr = [[1000, 33, 9, 0, 2, 0, 30, 'GARAGE'], [1133, 133, 42, 0, 2, 90, 30, 'HOLDING'], [1250, 117, 30, 0, 2, 21, 30, 'HOLDING'], [1283, 33, 20, 0, 2, 5, 30, 'HOLDING'], [1450, 167, 20, 0, 2, 140, 30, 'HOLDING']];
    const j = { frames: fr, longTasks: [[-2000, 1010], [1100, 60], [1300, 140]], bootSpans: [[1010, 1240]], gates: { over100ms: { n: 1 }, screen: { over100: 2, worst: 133 } } };
    const m = RT.metrics(j), m0 = RT.metrics(Object.assign({}, j, { bootSpans: undefined, gates: { over100ms: { n: 1 } } }));
    const j2 = Object.assign({}, j, { longTasks: [[-2000, 300], [1100, 1060]] }), m2 = RT.metrics(j2);
    verdict(m.taskWorst === 1010 && m.tasks1s === 1 && m2.tasks1s === 1 && m2.taskWorst === 300 && m2.screenTaskWorst === 1060 && m.screenTaskWorst === 60 && m.screenOver100 === 2 && m.screenWorst === 133 && m0.screenTaskWorst === null && m0.taskWorst === 1010
      && ['screenOver100', 'screenWorst', 'screenTaskWorst'].every(k => RT.RULES[k] && !RT.RULES[k].info),
      '  the ratchet: a task under a screen span leaves taskWorst for screenTaskWorst (' + m.screenTaskWorst + '), but a 1 s task under a screen still counts in tasks1s (batch A: no task over 1 s in any load); the screen\'s rows gated on their own; a run without spans reads as before (GATE-SCREEN)');
    verdict(/R\.bs = \[\]; var bsL = null;/.test(rp) && /const frScr = fr\.filter\(r => scr\(r\[0\] - r\[1\], r\[0\]\)\)/.test(rp) && /const over100 = frFree\.filter/.test(rp) && /const lt = ltAll\.filter\(x => !scr\(/.test(rp) && /const lt1s = ltAll\.filter\(x => x\[1\] > 1000\)/.test(rp)
      && /screen: \{ frames: frScr\.length, over100: over100S\.length/.test(rp) && /bootSpans: SPANS\.map/.test(rp),
      '  rollout_perf: BOOT.state from the first frame; a frame overlapping a screen leaves over100, a task the worst task (the 1 s count keeps every task), for gates.screen; the JSON carries the spans (GATE-SCREEN)'); }
  { const pg = (app.match(/function worldPrelinkGfx\(\) \{[\s\S]*?\n  \}\n/) || [''])[0], ss = (app.match(/function settleScreen\(what\) \{[\s\S]*?\n  \}\n/) || [''])[0];
    verdict(/TRIP_BY\.worldCompile/.test(pg) && /k === tripKeys\.worldCompile/.test(pg) && /compileSliced\(scene,[^\n]*dress\)/.test(pg) && /compileDepthVariants\(scene, true, dress\)/.test(pg) && !/holdRender/.test(pg)
      // (RE-PINNED 22 Nov 2026, PERF-TRACE; red since BOOT-LOOP-GUARD 199708760: the settle screen's done() is now wrapped,
      //  `done: loopDone(() => { ... })` - loopDone runs the same function and then starts the loop whatever it did. The line this
      //  check protects, `if (garage) setTimeout(worldPrelinkGfx, 0);` inside that done(), is there as before: the wrapper is accepted.)
      && /done: (?:loopDone\()?\(\) => \{[^\n]*if \(garage\) setTimeout\(worldPrelinkGfx, 0\);/.test(ss),
      '  app.js: a world setting changed in the shed starts the world\'s link from the shed (worldPrelinkGfx: re-keyed only, per-task dress, no hold) - the roll-out\'s worldCompile finds it linked (REVEAL)'); }
  // THE SHED'S SCREEN WAITS FOR THE SHED (PERF-LEAD 14 Dec: a second shadows click in the shed held its screen 24 s on the world's
  // links, started behind it by REVEAL's worldPrelinkGfx): in the shed both of the screen's program waits read the shed scene's own
  // materials (programsReadyIn), never every program the renderer holds; the world's screen keeps programsReady
  { const ss = (app.match(/function settleScreen\(what\) \{[\s\S]*?\n  \}\n/) || [''])[0], pr = (app.match(/const programsReadyIn = [\s\S]*?\n    \}\);\n/) || [''])[0];
    verdict((ss.match(/garage \? programsReadyIn\(sc, 20000\) : programsReady\(20000\)/g) || []).length === 2 && !/[^n]programsReady\(20000\)\)?\s*$/m.test(ss.replace(/garage \? programsReadyIn\(sc, 20000\) : programsReady\(20000\)/g, ''))
      && /sc\.traverse\(/.test(pr) && /renderer\.properties\.get\(m\)/.test(pr) && /pp\.programs\.values\(\)/.test(pr) && /pp\.currentProgram/.test(pr) && !/renderer\.info\.programs/.test(pr),
      '  app.js: in the shed the settings screen waits for the shed\'s own programs (programsReadyIn over the shed scene\'s materials, every key) - not the world\'s links REVEAL started behind it (the 24 s screen, 14 Dec)'); }
  verdict(/if \(FR\) FR\.push\(0\); script\(1 \/ 60\); if \(FR\) FR\.pop\(\);/.test(loop) && /if \(FR\) FR\.push\(1\); sim\.step\(1 \/ 60\); if \(FR\) FR\.pop\(\);/.test(loop) && FR.SLOTS[0] === 'script' && FR.SLOTS[1] === 'solver',
    '  app.js: the pilot\'s script and each solver step pushed (slots 0 and 1 are script and solver)');
  const laps = ['other', 'world', 'scene', 'hud', 'mirror', 'render'].filter(k => loop.indexOf('FR.lap(FR.S.' + k + ')') < 0);
  verdict(!laps.length, '  app.js: the six laps in the loop' + (laps.length ? ' - missing ' + laps.join(', ') : ''));
  verdict(/FRw\.push\(FRw\.S\.prem\)/.test(rw) && /FRw\.push\(FRw\.S\.cover\)/.test(rw) && /FRw\.push\(FRw\.S\.fill\)/.test(rw) && /FRw\.event\('prem'/.test(rw),
    '  render_world.js: the premises step, the cover ring and the fill pushed; a build is an event');
  verdict(/FLIGHT_REC\.mount\(body, H\)/.test(gfx) && /FLIGHT_REC\.event\('gfx'/.test(gfx) && /PC\.freezes/.test(gfx), '  gfx_settings.js: the meter and the log\'s rows mounted, a setting an event, the freezes in the readout');
  verdict(/FLIGHT_REC\.stats\(2000\)/.test(dev) && /function flFpsText\(\)/.test(app) && !/flFps\.n\+\+/.test(app),
    '  the F8 panel and the flyout\'s `frame rate` read rendered frames (no count of hud() calls or rAF callbacks)');
}

// ---- LOG-CENSUS (A0 12 Dec): every 10 s one frame's draws per owner, the shadow pass apart, bytes counted once ----------
{
  const R = FR.make({ now: () => clock.t, frames: 1024, chunk: 256 });
  const tex = { isTexture: true, image: { width: 256, height: 256 }, generateMipmaps: false };
  const geo = n => ({ index: null, attributes: { position: { count: n, array: new Float32Array(n * 3) } }, drawRange: { start: 0, count: Infinity } });
  const gA = geo(3000), gB = geo(300), mA = { map: tex }, mB = {};
  const oA = { isMesh: true, name: 'runway', parent: null }, oB = { isMesh: true, isInstancedMesh: true, count: 10, name: 'house7', parent: { name: 'town', parent: null } };
  let RT = null;
  const rend = { getRenderTarget: () => RT, info: { render: { calls: 0, triangles: 0 }, memory: { geometries: 2, textures: 1 }, programs: [] }, getContext: () => null,
    renderBufferDirect() {}, shadowMap: { render() { rend.renderBufferDirect(null, null, gB, mB, oB, null); } },
    render() { this.shadowMap.render(); this.renderBufferDirect(null, null, gA, mA, oA, null); this.renderBufferDirect(null, null, gA, mA, oA, null); RT = { width: 512, height: 256, samples: 0, texture: { name: 'water mirror' } }; this.renderBufferDirect(null, null, gB, mB, oB, null); RT = null; } };
  R.attach(rend, { frame(P) { P.garage = false; P.running = true; P.held = false; P.manual = false; P.cam = 'chase'; P.phase = 'CLIMB'; P.spd = 40; P.vs = 0; P.agl = 100; flightFields(P); } });
  let ts = 90000;
  for (let i = 0; i < 4; i++) { ts += (i === 1 ? 2000 : 11000); clock.t = ts; R.begin(ts, { steps: 1 }); rend.render('scene', 'cam'); clock.t += 1; R.end(true, null); }
  const C = R.events.filter(e => e[1] === 'census');
  const d = C.length ? C[0][3] : null, run = d && d.main.find(r => r[0] === 'screen' && r[1] === 'runway'), town = d && d.main.find(r => r[0] === 'water mirror' && r[1] === 'town/house'), sh = d && d.shadow.find(r => r[0] === 'town/house');
  verdict(C.length === 2, `CENSUS one event per 10 s, not per frame (${C.length} for 4 frames over 35 s, two within 2 s)`);
  verdict(!!run && run[2] === 2 && run[3] === 2000 && run[4] === 35 && run[5] === 256,
    `CENSUS the owner's draws, triangles, geometry and texture KB, each buffer counted once (runway ${JSON.stringify(run)}; want 2 draws, 2000 tris, 35 KB, 256 KB)`);
  verdict(!!town && town[3] === 1000 && d.passes['water mirror'] && d.passes['water mirror'][0] === 1 && d.passes['water mirror'][2] === 512 && d.passes.screen[0] === 2 && !!sh && sh[1] === 1 && sh[2] === 1000 && d.tot.draws === 3 && d.tot.shDraws === 1,
    `CENSUS instances multiply the triangles; the shadow pass apart, each render target its own pass (passes ${d && JSON.stringify(d.passes)}, town ${JSON.stringify(town)}, shadow ${JSON.stringify(sh)}, tot ${d && JSON.stringify(d.tot)})`);
}

// FR-POSE (A0 14 Dec: the w6 spawn's log kept w3's heading through the load): the pose is NaN from a sim's reset until a solver step ran
{ const app = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'app.js'), 'utf8');
  verdict(/sim\.reset = function \(\) \{ frStepped = false; return r0\.apply\(this, arguments\); \}/.test(app) && /if \(o && !inGarage && frStepped\) \{\n\s+R\.hdg = /.test(app) && /ran = sw \? sw\.ran : nStep; if \(ran > 0\) frStepped = true;/.test(app)
    && app.indexOf('let frStepped = false;') >= 0 && app.indexOf('let frStepped = false;') < app.indexOf('const FR = (window.FLIGHT_REC && window.FLIGHT_REC.attach)'),
    "FR-POSE: the recorder's heading, pitch, bank ... are NaN from a sim's reset (wrapped once by the probe) until this flight's first solver step - never the last flight's pose through a load"); }

// CENSUS-FIELD (A0 15 Dec: the grass field's tufts were counted in the forest's row, 'cover' read 0.57 M where the field is 13 M): a mesh's
// own userData.censusOwner names its draws before its material's owner, and cover_ring labels the field's and the lawn's meshes
{ const fr = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'flight_recorder.js'), 'utf8'), cr = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'cover_ring.js'), 'utf8');
  verdict(/const ow = \(object\.userData && object\.userData\.censusOwner\) \|\| \(OWN && material && OWN\(material\)\[0\]\) \|\| nameOf\(object\);/.test(fr)
    && /m = new THREE\.InstancedMesh\(part\.geo, part\.mat, 0\);\s*\n\s*m\.instanceMatrix = ia\(16, 16\);[^\n]*\n[\s\S]{0,400}if \(FIELD\) m\.userData\.censusOwner = LAWN \? 'cover \/ lawn \/ tufts' : 'cover \/ grass field \/ tufts';/.test(cr),
    "CENSUS-FIELD: the census names a mesh by its own censusOwner first; the grass field's and the lawn's tufts are 'cover / grass field / tufts' and 'cover / lawn / tufts', never the forest's row"); }

// SIMW-LOG (PERF-LEAD 15 Dec, A0's ask): the user's 1660 flew an evening on the page's own solver and the log held no word of it. sim_link says who flies, and why not the
// worker, in one 'simw' event a flight: run here on a flight the worker may not take; the drop of a live flight and the go-live are read in the source
{ const was = global.window, seen = []; global.window = { FLIGHT_REC: { event: (k, t, d) => seen.push([k, d]) } };
  let err = null; try { const f = path.join(__dirname, '..', 'src', 'viewer', 'sim_link.js'); delete require.cache[require.resolve(f)]; const { SIM_LINK } = require(f), S = { world: {}, curKey: 'jodel', ap: {}, sim: {} };
    const L = SIM_LINK.make({ get: () => S, rig: () => false, premises: () => null }); L.frame(1, 1, 0); L.frame(1, 1, 16); } catch (e) { err = e; }
  if (was === undefined) delete global.window; else global.window = was;
  const sl = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'sim_link.js'), 'utf8');
  verdict(!err && seen.length === 1 && seen[0][0] === 'simw' && seen[0][1].flown === 'page' && /not the garage aeroplane/.test(seen[0][1].reason),
    'SIMW-LOG: a flight the worker does not take writes one simw event with the reason, not one a frame (' + (err ? err.message : JSON.stringify(seen)) + ')');
  verdict(/const wasLive = !!flight\.live;\n\s+detach\(\);\n\s+if \(why\) \{ tell\(/.test(sl) && /st\.phase = 'live'; tell\(\{ flown: 'worker'/.test(sl), 'SIMW-LOG: a dropped flight says whether it was live, and the worker taking one is written too'); }

// CREW-LOG (A0 21 Dec; the user, 02:40: "the log should be able to tell if the pilot is rendered, and the passengers"): crew_log.js on a
// real three scene - a live pilot (its seat figure 'flCrew1', a body whose Hips sit on it) and a baked passenger (a bucket under its
// character key), drawn each frame by the main camera and by a mirror camera (each mesh's onBeforeRender called, as three does; the log
// must not hang a callback of its own on a crew mesh - GATE FRAMECOST counts them - so it redoes three's test for the main camera). The
// clean flight reads 100 % for both; the PLANTED FAULT - the pilot's seat hidden - reads 0 % and says by what; the main camera looking
// away while the mirror sees the crew reads 0 % (only the main pass counts). Then the wiring: the build, app.js's hook, the readers
{ const THREE = require(path.join(ROOT, 'vendor', 'three.min.js')), CL = require(path.join(ROOT, 'src', 'viewer', 'crew_log.js')), CR = require(path.join(ROOT, 'tools', 'crew_read.js'));
  const run = (o) => {
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(46, 1.6, 0.5, 7000), mirror = new THREE.PerspectiveCamera(46, 1, 0.5, 7000);
    camera.position.set(0, 2, 12); camera.lookAt(0, o.away ? 2 : 1, o.away ? 40 : 0); camera.updateMatrixWorld();
    mirror.position.set(0, 2, 12); mirror.lookAt(0, 1, 0); mirror.updateMatrixWorld();
    const grp = new THREE.Group(), frame = new THREE.Group(), fig = new THREE.Group(), hips = new THREE.Bone(); scene.add(grp); grp.add(frame);
    fig.name = 'flCrew1'; fig.position.set(0, 1, 0); frame.add(fig); hips.name = 'mixamorig:Hips'; fig.add(hips);
    const m1 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.9, 0.3), new THREE.MeshBasicMaterial()), m2 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), new THREE.MeshBasicMaterial());
    hips.add(m1); hips.add(m2);
    const bake = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.9, 0.3).translate(0, 1, -1.2), new THREE.MeshBasicMaterial()); grp.add(bake);
    const model = { grp, people: [{ key: 'ch01', crew: { fig }, inst: { meshes: [m1, m2], skeleton: { bones: [hips] } } }], meshes: { b1: bake }, mats: { b1: { char: 'ch20' } },
                    data: { people: [{ idx: 1, role: 'pilot', key: 'ch01' }] } };
    if (o.hide) fig.visible = false;
    const seen = []; let mode = 'orbit', t = 0, flying = true;
    const C = CL.make({ THREE, model: () => model, camera: () => camera, mode: () => mode, scene: () => scene, flying: () => flying, now: () => t,
      spec: () => ({ cabin: { seats: 2, occupied: [1, 1], pilots: 1, pax: 1 }, cage: { pilOn: 1 } }), params: () => ({}), event: d => seen.push([t, 'crew', null, d]) });
    const draw = cam => { scene.updateMatrixWorld(); const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      scene.traverseVisible(x => { if (x.isMesh && (!x.frustumCulled || fr.intersectsObject(x))) x.onBeforeRender(null, scene, cam, x.geometry, x.material, null); }); };
    for (let i = 0; i < 400; i++) { t += 33; C.tick(); draw(camera); draw(mirror); if (i === 350) mode = 'chase'; }
    flying = false; C.tick();
    return { seen, R: CR.read({ events: seen }), own: [m1, m2, bake].some(m => Object.prototype.hasOwnProperty.call(m, 'onBeforeRender')) };
  };
  let A = null, B = null, M = null, err = null;
  try { A = run({}); B = run({ hide: true }); M = run({ away: true }); } catch (e) { err = e; }
  const whys = A ? A.seen.map(e => e[3].why).join(',') : '';
  verdict(!err && A.R.summary === 'pilot drawn 100 % of flight frames, passengers 100 % (1 bodies)' && whys === 'start,every 10 s,camera,end'
    && A.seen[A.seen.length - 1][3].seats.every(r => r.built === 1 && r.vis === 1 && r.mat === 'ok' && r.layer === 1) && A.seen[0][3].seats[0].off === 0 && A.seen[0][3].exp.pilOn === 1 && !A.own,
    'CREW-LOG: a clean flight reads the pilot and the baked passenger drawn 100 %, the events at the start, every 10 s, the camera change and the end, and no crew mesh wears a callback of the log\'s (' + (err ? err.stack : (A && A.R.summary) + ' / ' + whys + (A.own ? ' / OWN onBeforeRender on a crew mesh' : '')) + ')');
  verdict(!err && B.R.summary === 'pilot drawn 0 % of flight frames, passengers 100 % (1 bodies)' && B.R.lines.some(l => /pilot seat 1 \(live ch01\): drawn 0 %.* - NOW hidden \(flCrew1\)/.test(l)),
    'CREW-LOG (the planted fault): the pilot\'s seat hidden reads 0 % and says it is hidden by flCrew1 (' + (B ? B.R.summary + ' | ' + B.R.lines.join(' | ') : '') + ')');
  verdict(!err && M.R.summary === 'pilot drawn 0 % of flight frames, passengers 0 % (1 bodies)',
    'CREW-LOG: the main camera looking away while the mirror sees the crew counts nothing - only the main pass draws count (' + (M && M.R.summary) + ')');
  const bj = fs.readFileSync(path.join(ROOT, 'tools', 'build.js'), 'utf8'), app = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'app.js'), 'utf8');
  verdict(/'flight_recorder\.js', 'crew_log\.js',/.test(bj) && /\n      if \(CREWL\) CREWL\.tick\(\);/.test(app) && /CREWL = window\.CREW_LOG\.make\(\{[\s\S]{0,700}event: d => window\.FLIGHT_REC\.event\('crew', null, d\) \}\);/.test(app)
    && /require\('\.\/crew_read\.js'\)\.read\(log\)/.test(fs.readFileSync(path.join(ROOT, 'tools', 'analyze_log.js'), 'utf8')) && /require\('\.\.\/crew_read\.js'\)\.read\(log\)/.test(fs.readFileSync(path.join(ROOT, 'tools', 'perf', 'log_read.js'), 'utf8')),
    'CREW-LOG: wired - crew_log.js in the build after the recorder, its tick in the recorder\'s frame hook, its events as \'crew\', both log readers print the crew');
}

// SND-LOG (the user 22 Dec: "the logs should account for the sound as well, what's playing, what's been selected, what's been
// clicked"; WS-467: no engine in the lab, the music's volume in the world). audio.js as it ships on a fake page that is NOT SECURE
// (no AudioWorklet: the HP over the home network) with a fake recorder: a setting changed before the recorder exists is kept and
// handed on, the gesture's start carries the whole state (the worklet missing and why), a change logs old -> new, where and by
// what, an unchanged one nothing; the 5 s sample reads every bus's gain and level; the engine source says its voice is silent and
// why; snd_read.js reads it back. Then the wiring: the recorder's header and its 5 s sampler, music.js's facts and who made them,
// both log readers print the sound
{ const vm = require('vm'), seen = [], store = {}, L = {};
  const param = v => ({ value: v, setTargetAtTime(x) { this.value = x; }, setValueAtTime(x) { this.value = x; }, linearRampToValueAtTime(x) { this.value = x; }, cancelScheduledValues() {} });
  const node = () => ({ connect() {}, disconnect() {} });
  let an = 0;
  class AC { constructor() { this.currentTime = 0; this.sampleRate = 48000; this.destination = {}; this.state = 'running'; }
    createGain() { return Object.assign(node(), { gain: param(1) }); }
    createDynamicsCompressor() { return Object.assign(node(), { threshold: param(0), knee: param(0), ratio: param(0), attack: param(0), release: param(0) }); }
    createAnalyser() { an++; return Object.assign(node(), { fftSize: 0, getFloatTimeDomainData(b) { for (let i = 0; i < b.length; i++) b[i] = i % 2 ? 0.1 : -0.1; } }); }
    resume() { return Promise.resolve(); } suspend() { return Promise.resolve(); } close() { return Promise.resolve(); } }
  const doc = { hidden: false, hasFocus: () => true, addEventListener() {}, removeEventListener() {} };
  const win = { location: { search: '' }, isSecureContext: false, document: doc, AudioContext: AC, performance: { now: () => 1234 },
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
    addEventListener: (t, f) => { (L[t] = L[t] || []).push(f); }, removeEventListener() {} };
  const cx = { window: win, document: doc, console: { warn() {}, log() {}, error() {}, info() {} }, URLSearchParams, setTimeout: () => 0, clearTimeout() {} };
  let err = null, A = null, S = null, eng = [], R = null;
  try {
    vm.createContext(cx);
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'audio', 'audio.js'), 'utf8'), cx, { filename: 'audio.js' });
    A = win.AUDIO;
    A.set('music', 0.3, 'panel');                                   // before the recorder: kept
    win.FLIGHT_REC = { event: (k, ms, d) => seen.push([k, d]) };
    for (const f of (L.pointerdown || []).slice()) f({ type: 'pointerdown' });   // the gesture: the context, the 'start' event
    A.set('musicFlight', 1);                                         // by code
    A.set('music', 0.3, 'panel');                                    // unchanged: nothing
    S = A.logSample();
    // the engine source on the same page, its module answered at once (a synchronous thenable): no worklet -> silent, and why
    const ecx = { window: { AUDIO: { enabled: true, voices: {}, onEvent() {}, addSource: (n, src) => { ecx.src = src; } } }, console: cx.console };
    ecx.globalThis = ecx.window; vm.createContext(ecx);
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'audio', 'src_engine.js'), 'utf8'), ecx, { filename: 'src_engine.js' });
    ecx.window.isSecureContext = false;
    ecx.src.connect({}, { bus: () => node(), module: () => ({ then(f) { f(false); return this; } }), log: (w, d) => eng.push([w, d]) });
    R = require(path.join(ROOT, 'tools', 'snd_read.js')).read({ header: { audio: { start: A.logStart, now: A.logState() } },
      events: seen.concat(eng.map(e => ['snd', Object.assign({ what: e[0] }, e[1])])).map((e, i) => [i * 100, e[0], null, e[1]]) });
  } catch (e) { err = e; }
  const W0 = seen.map(e => e[1] && e[1].what).join(','), s0 = seen[0] && seen[0][1], st = seen[1] && seen[1][1] && seen[1][1].state, s2 = seen[2] && seen[2][1];
  verdict(!err && seen.every(e => e[0] === 'snd') && W0 === 'set,start,set' && s0.k === 'music' && s0.from === 0.6 && s0.to === 0.3 && s0.via === 'panel' && s0.where === 'world' && s0.atMs === 1234
    && st && st.worklet === false && /not a secure page/.test(st.noWorklet) && st.settings.music === 0.3 && st.settings.musicFlight === 0 && st.state === 'running'
    && s2.k === 'musicFlight' && s2.from === 0 && s2.to === 1 && s2.via === 'code' && A.logStart === st,
    'SND-LOG: a setting changed before the recorder is kept and handed on (old -> new, where, by what), the gesture logs the whole state at the start (the worklet missing: not a secure page), an unchanged setting logs nothing (' + (err ? err.message : W0 + ' ' + JSON.stringify(seen).slice(0, 300)) + ')');
  verdict(!err && S && S.what === 'level' && Object.keys(S.gain).length === 7 && S.gain.music === 0.3 && an === 7 && S.rms.master === -20 && S.peak.master === -20,
    'SND-LOG: the 5 s sample reads the seven buses\' gains and their levels (an analyser each, made once: ' + an + '; ' + JSON.stringify(S) + ')');
  verdict(!err && eng.length === 1 && eng[0][0] === 'engine' && eng[0][1].voice === 'silent' && /not a secure page/.test(eng[0][1].why),
    'SND-LOG: the engine source logs its voice silent and why (no AudioWorklet: not a secure page) (' + JSON.stringify(eng) + ')');
  verdict(!err && R && /^sound: running, NO WORKLET \(not a secure page/.test(R.summary) && /engine voice silent/.test(R.summary) && R.lines.some(l => /set music 60 % -> 30 % in the world \(panel\)/.test(l))
    && R.lines.some(l => /set musicFlight off -> on in the world \(code\)/.test(l)),
    'SND-LOG: snd_read.js reads the sound back - the summary says no worklet and the engine silent, the settings old -> new (' + (R ? R.summary + ' | ' + R.lines.slice(0, 4).join(' | ') : '') + ')');
  const fr = fs.readFileSync(SRC, 'utf8'), mu = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'audio', 'music.js'), 'utf8'), au = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'audio', 'audio.js'), 'utf8');
  verdict(/audio: \(\(\) => \{ try \{ const A = W\.AUDIO; return A && A\.logState \? \{ start: A\.logStart \|\| null, now: A\.logState\(\) \}/.test(fr)
    && /setInterval\(\(\) => \{ try \{ const A = W\.AUDIO, s = A && A\.logSample \? A\.logSample\(\) : null; if \(s\) ev\('snd', null, null, s\); \} catch \(e\) \{\} \}, 5000\)/.test(fr)
    && /slog\('music', \{ track: [^\n]*by: BY \}\)/.test(mu) && /slog\('station', \{ from: station, to: s, by: BY \}\)/.test(mu) && /slog\('skip', \{ by: who \}\)/.test(mu) && /slog\('radio', \{ tuneIn: [^\n]*voiceVol/.test(mu)
    && /byDo\(e\.code === 'BracketRight' \? 'key \]' : 'key \['/.test(mu) && /api\.set\(k, v \/ 100, 'panel'\)/.test(au) && /slog\('silent', \{ on: want/.test(au)
    && /require\('\.\/snd_read\.js'\)\.read\(log\)/.test(fs.readFileSync(path.join(ROOT, 'tools', 'analyze_log.js'), 'utf8')) && /require\('\.\.\/snd_read\.js'\)\.read\(log\)/.test(fs.readFileSync(path.join(ROOT, 'tools', 'perf', 'log_read.js'), 'utf8')),
    'SND-LOG: wired - the recorder\'s header carries the sound at its start and now, its 5 s sampler reads the buses; music.js logs the songs, stations, skips and radio breaks with who made them (the keys [ ], the panel, the boombox); the panel\'s settings say so; both log readers print the sound');
}

// WSLICE + WGUARD (PERF-LEAD 21 Dec, WS-380; A0: the guard is accepted for the second cut, NOT THE FIX). The user's log of 200: the
// 'town' step's tick (premisesPrewarm, a 40 ms budget) ran 0.25 then 1.5-3.5 s a call behind the garage, the heap 2.9 -> 11.9 GB, the tab
// lost, no step named. WSLICE: a background task over 250 ms writes 'wslice' with the step and the heap, from the world's, the town's
// and the forest's ticks. WGUARD: wguardStep, run here on four sequences - it trips on the user's runaway, never on a healthy cold
// load (its long tasks one at a time, the heap +2.5 GB), never on a slow machine whose heap holds, and on a page with no heap figure
// only after five; the town's and the forest's ticks park their next task on a trip, and Go (gfJoin) sends it on
{ const app = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'app.js'), 'utf8').replace(/\r\n/g, '\n');
  const wl = /\n  function wsliceLog\(step, ms, d\) \{\n    if \(!\(ms > 250\)\) return;[\s\S]*?FLIGHT_REC\.event\('wslice', Math\.round\(ms\), Object\.assign\(\{ step, gf: LAB\.gfS\.step, heapMB: pm \? Math\.round\(pm\.usedJSHeapSize/.test(app);
  const calls = ["wsliceLog('world', performance.now() - t0, { lab:", "wsliceLog('town', tms, {", "wsliceLog('ring', tms, { ticks })"].filter(k => app.indexOf(k) < 0);
  verdict(wl && !calls.length, "WSLICE: a background build's task over 250 ms is logged with its step and the heap, from the world's, the town's and the forest's ticks (WS-380)" + (calls.length ? ' - missing: ' + calls.join(' | ') : ''));
  const m = /\n  function wguardStep\(S, ms, heapMB\) \{\n([\s\S]*?)\n  \}\n/.exec(app);
  let step = null; try { step = m ? new Function('S', 'ms', 'heapMB', m[1]) : null; } catch (e) { step = null; }
  const run = (seq) => { const S = {}; for (let i = 0; i < seq.length; i++) if (step(S, seq[i][0], seq[i][1])) return i; return -1; };
  // the user's 200 (l5w0): 0.25-0.4 s tasks, then 1.6, 2.35, 2.57, 2.38, 2.52 s ... while the heap 2918 -> 4044 -> 5789 MB
  const runaway = [[300, 2918], [270, 3622], [400, 4044], [350, 4044], [1600, 5789], [2351, 5789], [2568, 5789], [2384, 5789], [2518, 5789]];
  // a healthy cold load (the 1660 at 1080p, 21 Dec): one task over 1 s, the rest short, the heap 1450 -> 4022 MB over the run
  const healthy = [[120, 1450], [1045, 1800], [521, 2300], [416, 2900], [396, 3300], [1031, 3700], [266, 3900], [248, 4022], [1125, 4022], [300, 4022]];
  // a slow machine: long tasks in a row, the heap holding (+0.5 GB)
  const slow = [[1200, 1500], [1300, 1700], [1400, 1800], [1500, 1900], [1250, 2000], [1100, 2000]];
  // a page with no heap figure (Firefox) on the same runaway
  const noheap = runaway.map(x => [x[0], null]);
  const r = step ? [run(runaway), run(healthy), run(slow), run(noheap)] : null;
  verdict(!!step && r[0] === 6 && r[1] === -1 && r[2] === -1 && r[3] === 8,
    'WGUARD: trips on the runaway (task 7: three over 1 s, heap +2.9 GB), never on a healthy cold load nor on a slow machine whose heap holds, and with no heap figure after five (' + JSON.stringify(r) + ', want [6,-1,-1,8])');
  const town = /if \(r\.done\) res\(\); else if \(wguardHold\('town', tms, tick\)\) return; else if \(r\.wait\)/.test(app), ring = /else if \(wguardHold\('ring', tms, tick\)\) return; else setTimeout\(tick, 0\);/.test(app);
  const hold = /function wguardHold\(step, ms, go\) \{\n    const G = LAB\.gfS; if \(!gfLive\(\) \|\| G\.wgOff\) return false;/.test(app) && /G\.wgPaused = step; G\.wgResume = go;/.test(app) && /FLIGHT_REC\.event\('wguard'/.test(app);
  const go = /G\.joinStep = G\.step;\n    wguardGo\(\);/.test(app) && /function wguardGo\(\) \{ const G = LAB\.gfS, go = G\.wgResume; G\.wgResume = null; G\.wgPaused = null; if \(typeof go === 'function'\) setTimeout\(go, 0\); \}/.test(app);
  verdict(town && ring && hold && go, 'WGUARD: only behind the live garage; the town and forest ticks park their next task on a trip (logged as wguard), and Go sends it on under the screen (' + JSON.stringify({ town, ring, hold, go }) + ')'); }

console.log('GATE FLIGHTREC: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
