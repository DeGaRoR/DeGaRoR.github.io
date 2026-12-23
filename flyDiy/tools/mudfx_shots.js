#!/usr/bin/env node
// mudfx_shots.js - THE THROWN MUD AND DIRT IN THE GAME, before and after (WS-246, * World · mud fx, 7 Dec 2026)
// The user, 7 Dec: "The dirt and mud particles keep looking like sparks, pretty bad ... professional looking mud/dirt
// projections". Built on mud_shots.js (claude/dust-rig f67509720, DIRT-DUST 15 Nov: its proven mud set-up and run-frame
// eyes) over the shared harness tools/page_rig.js (RIG-PROCEDURE.md: the server, Chrome on the real GPU, HEADED, the boot
// wait, the grab after FLYDIY_AA.render, the hard cap, WHY on a miss).
//
//   node tools/mudfx_shots.js --out <dir> --tag after [--surface mud|dirt] [--repo <tree>] [--day noon|golden|...]
//        [--cap 900] [--build cub] [--q k=v]
//
// THE SURFACE (one boot each). HOME's own strip in the premises record is given the look and recomposed the world editor's
// way (WORLD.premises.setRecord + rebuild, WORLD.refreshGround over its extent, WORLD.repaintStrips):
//   mud   look 'softmud' (SURFACE 12): the wheels throw clods and drops, the splats land, the rooster tails
//   dirt  look 'dirt' and the ground forced DRY (world.setGround('dry'), the weather panel's own override): the dust cloud
//         and the grit - the user's golden-hour still (the "sparks") is this one, so --day golden for it
// Checked in the page: the dust's class at the strip's centre is the asked one, said in the JSON.
// THE RUN: the build through the garage, the roll-out, the game's own "Skip to line-up" (#bSkip), the pilot's own take-off.
// THE EYES (the game paused with #bPause - the clods hang where they are), in the run's own frame (d along the run, n beside
// it on the sun's side), each relative to the sim's CG:
//   mid-roll (IAS > 11): close (low, 3/4 rear, at the main wheel), rear34, front34 (the user's still's angle)
//   late roll (IAS > 16): rear34, front34
// Writes <out>/<tag>_<surface>_<eye>.png and <out>/<tag>_<surface>.json (base sha, GPU, the surface's check, every eye).
//
// --gpulog <file> (WS-246 cost, 8 Dec: the user wants the mud fx no dearer than the projections before): NO STILLS - the
// same boot, surface and take-off, run with ?recgpu=pass:2 (PERF-TRACE 9, the recorder's GPU time by pass) and the dust
// batch's OWN draw marked as a pass of its own ('dust': its mesh's onBeforeRender -> FLIGHT_REC.gpuMark('dust'),
// onAfterRender -> gpuMark('scene pass') - so the dust's GPU time is read directly, not as the difference of two noisy
// scene passes). The roll is marked 'seg:roll' (the pilot's ROLL to 4 s after lift-off) and the flight log is written to
// <file>; read it with: node tools/gpu_passes.js <file> --mark roll [--against <other> --label-a A --label-b B].
// --nobuild: the first boot's own aeroplane (the Cub), no garage set-up (a GPU turn's half minute).
'use strict';
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const PR = require(path.join(__dirname, 'page_rig.js'));
const LB = require(path.join(__dirname, '_load_build.js'));
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const OUT = opt('out', 'D:/Dev/_tmp/world/mudfx/stills');
const TAG = opt('tag', 'after'), SURF = opt('surface', 'mud'), DAY = opt('day', SURF === 'dirt' ? 'golden' : 'afternoon');
const CAP = +opt('cap', 900), REPO = opt('repo', null);
const LOOKN = SURF === 'mud' ? 'softmud' : 'dirt', CODE = SURF === 'mud' ? 12 : 6, CLS = SURF === 'mud' ? 'mud' : 'dirt';
const BUILD = (() => { const b = opt('build', 'cub'); return LB.VALIDATED[b] ? LB.VALIDATED[b].build : b; })();
const ROOT = path.join(__dirname, '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const T0 = Date.now();
const say = s => console.log('[' + new Date().toTimeString().slice(0, 8) + '] mudfx_shots ' + TAG + '/' + SURF + ': ' + s);

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const raw = JSON.parse(fs.readFileSync(path.isAbsolute(BUILD) ? BUILD : path.join(ROOT, BUILD), 'utf8')), spec = raw.spec || raw;
  const tree = REPO ? path.resolve(REPO) : path.resolve(ROOT, '..');
  let sha = null; try { sha = execSync('git rev-parse HEAD', { cwd: tree, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch (e) {}
  const name = TAG + '_' + SURF;
  const rec = { at: new Date().toISOString(), tag: TAG, surface: SURF, look: LOOKN, day: DAY, tree, base: sha, build: BUILD, eyes: {}, trace: [] };
  const save = () => fs.writeFileSync(path.join(OUT, name + '.json'), JSON.stringify(rec, null, 1));
  const GPULOG = opt('gpulog', null), NOBUILD = argv.includes('--nobuild');
  const q = ['day=' + DAY, GPULOG ? 'recgpu=pass:2' : '', opt('q', '')].filter(Boolean).join('&');
  if (GPULOG) rec.gpulog = GPULOG;
  const rig = await PR.start(Object.assign({ cap: CAP, page: 'index.html', size: opt('size', '1600x900'), q, name: 'mudfx_shots ' + name, headed: true },
    REPO ? { repo: path.resolve(REPO) } : {}));   // (--repo: the repo root holding flyDiy/, e.g. a worktree of master for the BEFORE set)
  rec.gpu = rig.gpu; rec.bootS = rig.bootS; rec.url = rig.url;
  const ev = rig.ev, J = rig.J;
  let misses = 0;
  try {
    // ---- the garage: the build, settled
    const ready = '(window.BOOT && BOOT.state === "gone" && !(typeof BOOT.busy === "function" && BOOT.busy()) && window.GARAGE_SPEC && window.FLIGHT_PROBE && !(window.CAGE_CREW_PENDING && CAGE_CREW_PENDING()))';
    for (let i = 0; i < 120; i++) { if (await ev(ready).catch(() => false)) break; await sleep(2000); }
    if (!NOBUILD) {
    await ev('(()=>{window.GARAGE_SPEC.set(' + JSON.stringify(spec) + ');return 1})()');
    { let last = null, same = 0;
      for (let i = 0; i < 150; i++) { await sleep(2000); const sx = await ev(ready + ' ? JSON.stringify(GARAGE_SPEC.get()) : null').catch(() => null);
        if (!sx) continue; if (sx === last) { if (++same >= 2) break; } else { last = sx; same = 0; } } }
    await ev("(()=>{[...document.querySelectorAll('button,a,div')].filter(b=>/keep the current build/i.test(b.textContent||'')&&b.children.length===0).forEach(x=>x.click());return 1})()");
    say('build set at ' + Math.round((Date.now() - T0) / 1000) + ' s');
    } else { rec.build = 'the first boot\'s own (--nobuild)'; say('no build set (--nobuild) at ' + Math.round((Date.now() - T0) / 1000) + ' s'); }

    // ---- THE SURFACE: HOME's strip in the premises record, recomposed the world editor's way
    rec.surf = await J(`(() => { const W = FLIGHT_PROBE.world(), o = {}, LOOK = ${JSON.stringify(LOOKN)}, CODE = ${CODE};
      const rec = W.premises && W.premises.rec, R = window.WORLD && WORLD.premises;
      // (8 Dec: the renderer WORLD.premises is lazy now - without it the game's own fallback, world.premises.set, as app.js stageCompose)
      if (!rec || !((R && R.setRecord && R.rebuild) || (W.premises && W.premises.set))) { o.A = 'no premises record, renderer or world.premises.set'; return o; }
      const rec2 = JSON.parse(JSON.stringify(rec)), rws = (rec2.layers && rec2.layers.runways) || [], rw = rws.find(r => r.id === 'HOME');
      if (!rw) { o.A = 'no HOME runway in the premises record'; o.runways = rws.map(r => r.id); return o; }
      o.was = { look: rw.look, surface: rw.surface }; rw.look = LOOK; rw.surface = CODE;
      const t0 = performance.now();
      try { if (R && R.setRecord && R.rebuild) { R.setRecord(rec2); R.rebuild(null); o.via = 'renderer'; } else { W.premises.set(rec2); o.via = 'world.premises.set'; }
        const ov = W.premises.overlay;
        if (ov && WORLD.refreshGround) { const F = ov.frame, e = ov.extent, c = [F.toWorld(e.x0, e.z0), F.toWorld(e.x1, e.z0), F.toWorld(e.x1, e.z1), F.toWorld(e.x0, e.z1)];
          WORLD.refreshGround({ x0: Math.min(...c.map(q => q[0])), z0: Math.min(...c.map(q => q[1])), x1: Math.max(...c.map(q => q[0])), z1: Math.max(...c.map(q => q[1])) }); }
        if (WORLD.repaintStrips) WORLD.repaintStrips();
        if (${SURF === 'dirt'} && W.setGround) { W.setGround('dry'); o.ground = 'dry'; }
      } catch (e) { o.err = String(e && e.message || e).slice(0, 300); }
      o.ms = Math.round(performance.now() - t0);
      const H = (W.aerodromes || []).find(a => a.id === 'HOME'), ov = W.premises.overlay;
      o.home = H ? { x: +H.x.toFixed(1), z: +H.z.toFixed(1), hdg: +H.hdg.toFixed(4), len: H.len } : null;
      if (H) { o.surfAt = W.surface(H.x, H.z); const q = ov && ov.pavedAt ? ov.pavedAt(H.x, H.z, 0) : null; o.paveAt = q ? q.cls : null; }
      return o; })()`).catch(e => ({ A: 'threw: ' + String(e.message || e).slice(0, 300) }));
    say('surface: ' + JSON.stringify(rec.surf).slice(0, 600)); save();

    // ---- THE ROLL-OUT (one click, the cover waited out)
    const coverGone = '(window.BOOT && BOOT.state === "gone" && !(typeof BOOT.busy === "function" && BOOT.busy()))';
    const isFlying = "(()=>{try{const ap=FLIGHT_PROBE.ap();return !!(ap&&ap.phase)}catch(e){return false}})()";
    let flying = false;
    for (let a = 0; a < 3 && !flying; a++) {
      await ev("(()=>{[...document.querySelectorAll('button')].filter(b=>/roll out/i.test(b.textContent)).forEach(x=>x.click());})()");
      await sleep(4000);
      for (let i = 0; i < 150; i++) { if (await ev(coverGone).catch(() => false)) break;
        await ev("(()=>{const f=document.getElementById('bootFly');if(window.BOOT&&BOOT.state==='waiting'&&f&&!f.disabled)f.click();return 1})()").catch(() => 0); await sleep(2000); }
      await sleep(3000); flying = await ev(isFlying).catch(() => false);
      say('roll-out click ' + (a + 1) + ': flying ' + flying + ' at ' + Math.round((Date.now() - T0) / 1000) + ' s');
    }
    if (!flying) { rec.why = await rig.why(); save(); throw new Error('the roll-out never happened'); }
    rig.flying = true;
    rec.sun = await J("(()=>{try{const d=window.DAY_CLOCK&&DAY_CLOCK.day&&DAY_CLOCK.day();return d&&d.sun?Array.from(d.sun).map(v=>+v.toFixed(3)):null}catch(e){return null}})()").catch(() => null);

    // ---- the game's own "Skip to line-up"
    // (8 Dec: syncSkip shows the button a frame or more after the roll-out - read once, it was 'hidden' and the pilot taxied
    // five minutes; wait for it up to 30 s)
    for (let i = 0; i < 30; i++) {
      rec.skip = await ev("(()=>{const b=document.getElementById('bSkip');if(!b)return 'none';if(b.hidden)return 'hidden';if(b.disabled)return 'disabled: '+b.title;b.click();return 'clicked'})()").catch(e => 'err ' + e.message);
      if (rec.skip === 'clicked' || rec.skip === 'none') break; await sleep(1000); }
    say('skip to line-up: ' + rec.skip);
    if (rec.skip === 'clicked') { await sleep(3000); for (let i = 0; i < 150; i++) { if (await ev(coverGone).catch(() => false)) break; await sleep(2000); } await rig.frames(30); }
    // the class the dust reads under the aeroplane (the throw's own query), once lined up
    rec.clsAt = await J(`(()=>{const F=window.DUST_FX&&DUST_FX.make&&DUST_FX.make();const s=FLIGHT_PROBE.sim();const c=s&&s.cgPos?s.cgPos():null;
      if(!F||!c)return null;const ci=F.env.cls(c[0],c[2]);return {ci,cls:window.DUST.CLASSES[ci],wet:F.env.wet(ci),surf:FLIGHT_PROBE.world().surface(c[0],c[2])}})()`).catch(e => ({ err: String(e.message || e) }));
    rec.surfOk = !!(rec.clsAt && rec.clsAt.cls === CLS);
    say('the dust reads ' + JSON.stringify(rec.clsAt) + (rec.surfOk ? ' (ok)' : ' (NOT ' + CLS + ')')); save();

    const PAUSE = async () => { await ev("(()=>{const b=document.getElementById('bPause');if(b&&/pause/i.test(b.textContent))b.click();return b&&b.textContent})()"); await rig.frames(3); };
    const RESUME = async () => { await ev("(()=>{const b=document.getElementById('bPause');if(b&&/resume|run/i.test(b.textContent))b.click();return b&&b.textContent})()"); await rig.frames(2);
      const t = await ev("(()=>{const b=document.getElementById('bPause');return b&&b.textContent})()"); if (!/pause/i.test(t || '')) throw new Error('RESUME failed: #bPause reads ' + t); };
    const where = () => J(`(() => { const s = FLIGHT_PROBE.sim(), W = FLIGHT_PROBE.world(); const c = Array.from(s.cgPos()), o = s.out || {};
      const F = window.DUST_FX && DUST_FX.fx;
      return { P: c.map(v => +(+v).toFixed(2)), g: +W.terrainH(c[0], c[2]).toFixed(2), surf: W.surface(c[0], c[2]), ias: o.ias != null ? +(+o.ias).toFixed(1) : null,
        puffs: F ? F.sys.P.live : null, thrown: F ? F.sys.G.live : null, splats: F && F.sys.S ? F.sys.S.live : null, fans: F && F.sys.FN ? Array.from(F.sys.FN.I).map(v => +v.toFixed(2)) : null, drawn: F ? F.draw.drawn : null }; })()`);
    const H = rec.surf && rec.surf.home;
    let D = null, N = null;
    const frameAt = w => {
      let d = H ? [Math.cos(H.hdg), Math.sin(H.hdg)] : [1, 0];
      if (H) { const far = [H.x + d[0] * H.len / 2, H.z + d[1] * H.len / 2], far2 = [H.x - d[0] * H.len / 2, H.z - d[1] * H.len / 2];
        if (Math.hypot(far2[0] - w.P[0], far2[1] - w.P[2]) > Math.hypot(far[0] - w.P[0], far[1] - w.P[2])) d = [-d[0], -d[1]]; }
      let n = [-d[1], d[0]];
      if (rec.sun && rec.sun[0] * n[0] + rec.sun[2] * n[1] < 0) n = [-n[0], -n[1]];
      return { d, n };
    };
    // an eye at P + a d + b n, h over the ground, looking at P + ta d + tb n (tdy over the CG)
    const shoot = async (eye, w, a, b, h, ta, tb, tdy) => {
      const P = w.P, ex = P[0] + D[0] * a + N[0] * b, ez = P[2] + D[1] * a + N[1] * b;
      const gy = await ev('FLIGHT_PROBE.world().terrainH(' + ex + ',' + ez + ')'), ey = gy + h;
      const tx = P[0] + D[0] * ta + N[0] * tb, tz = P[2] + D[1] * ta + N[1] * tb, ty = P[1] + tdy;
      const dx = tx - ex, dy = ty - ey, dz = tz - ez, yaw = Math.atan2(dx, -dz), pitch = Math.atan2(dy, Math.hypot(dx, dz));
      await rig.eye(ex, ey, ez, yaw, pitch); await rig.frames(20);
      const inF = await J(`(() => { const cam = FLIGHT_PROBE.camera(); if (!cam) return { ok: null }; cam.updateMatrixWorld(true);
        const v = cam.position.clone().set(${P[0]}, ${P[1]}, ${P[2]}), d = v.distanceTo(cam.position); v.project(cam);
        return { ok: v.z < 1 && Math.abs(v.x) < 0.98 && Math.abs(v.y) < 0.98, ndc: [+v.x.toFixed(3), +v.y.toFixed(3)], dist: +d.toFixed(1) }; })()`).catch(e => ({ ok: null, err: String(e.message || e) }));
      if (inF.ok === false) { misses++; rec.eyes[eye] = { why: 'the CG is not in the frame', inF }; say('MISS ' + eye + ' ' + JSON.stringify(inF)); save(); if (misses >= 2) throw new Error('two misses: stop (RIG-PROCEDURE 4)'); return; }
      try { const png = await rig.grab({ settle: 6 }); const f = path.join(OUT, name + '_' + eye + '.png'); fs.writeFileSync(f, png);
        rec.eyes[eye] = { eye: [ex, ey, ez].map(v => +v.toFixed(2)), yaw: +yaw.toFixed(3), pitch: +pitch.toFixed(3), at: w, info: png.info && { mean: png.info.mean, sd: png.info.sd, blank: png.info.blank }, inF };
        say('wrote ' + f + (png.info && png.info.blank ? ' (BLANK)' : ''));
        if (png.info && png.info.blank) { misses++; rec.eyes[eye].why = await rig.why(); }
      } catch (e) { misses++; rec.eyes[eye] = { err: String(e.message || e) }; say('MISS ' + eye + ': ' + e.message); }
      save(); if (misses >= 2) throw new Error('two misses: stop (RIG-PROCEDURE 4)');
    };

    // ---- --gpulog: the take-off timed, the dust's draw its own GPU pass, no stills
    if (GPULOG) {
      rec.hook = await J(`(() => { const F = window.DUST_FX && DUST_FX.make && DUST_FX.make(), R = window.FLIGHT_REC;
        if (!F || !F.draw || !F.draw.mesh) return 'no dust draw'; if (!R || !R.gpuMark) return 'no FLIGHT_REC.gpuMark';
        const m = F.draw.mesh, b0 = m.onBeforeRender, a0 = m.onAfterRender;
        m.onBeforeRender = function () { R.gpuMark('dust'); return b0.apply(this, arguments); };
        m.onAfterRender = function () { const r = a0.apply(this, arguments); R.gpuMark('scene pass'); return r; };
        return 'ok'; })()`).catch(e => 'threw: ' + String(e.message || e));
      say('the dust pass hook: ' + rec.hook); save();
      if (rec.hook !== 'ok' && !(/(^|&)dust=0(&|$)/.test(q) && rec.hook === 'no dust draw')) throw new Error('the dust pass hook: ' + rec.hook);   // (?dust=0: the floor run, no dust to hook)
      let last = null, marked = false, lift = 0;
      const tEnd = Date.now() + Math.max(60, CAP - (Date.now() - T0) / 1000 - 40) * 1000;
      while (Date.now() < tEnd) {
        const s = await J("(()=>{const ap=FLIGHT_PROBE.ap(),sim=FLIGHT_PROBE.sim();return {ph:ap.phase,ias:sim&&sim.out?(sim.out.ias!=null?sim.out.ias:sim.out.V):null}})()").catch(() => null);
        if (!s) { await sleep(200); continue; }
        if (s.ph !== last) { rec.trace.push([((Date.now() - T0) / 1000).toFixed(1), s.ph, s.ias]); last = s.ph; say(s.ph + ' ias=' + s.ias); save(); }
        if (!marked && s.ph === 'ROLL') { await ev("FLIGHT_REC.mark('seg:roll')"); marked = true; rec.rollAt = Date.now(); say('marked seg:roll'); }
        if (marked && !lift && /LIFT|CLIMB/.test(s.ph || '')) lift = Date.now();
        if (marked && ((lift && Date.now() - lift > 4000) || Date.now() - rec.rollAt > 60000)) break;
        await sleep(150);
      }
      rec.rollS = marked ? +((Date.now() - rec.rollAt) / 1000).toFixed(1) : null;
      if (!marked) throw new Error('no ROLL phase seen');
      await ev("FLIGHT_REC.mark('seg:after')");
      rec.drawn = await J('(()=>{const F=window.DUST_FX&&DUST_FX.fx;return F?{drawn:F.draw.drawn,puffs:F.sys.P.live,thrown:F.sys.G.live}:null})()').catch(() => null);
      await rig.frames(10);
      // the log the game's own save writes (FLIGHT_REC.save: a download) - its blob taken before the click downloads it
      const txt = await ev(`(async () => { const P = HTMLAnchorElement.prototype, click = P.click; let url = null;
        P.click = function () { if (this.download && /flightlog/.test(this.download)) { url = this.href; return; } return click.apply(this, arguments); };
        try { await FLIGHT_REC.save(); } finally { P.click = click; }
        return url ? await (await fetch(url)).text() : null; })()`, 120000);
      if (!txt) throw new Error('no flight log from FLIGHT_REC.save()');
      fs.writeFileSync(GPULOG, txt); rec.logBytes = txt.length; say('wrote ' + GPULOG + ' (' + Math.round(txt.length / 1024) + ' kB, the roll ' + rec.rollS + ' s)');
      rec.done = true; rec.ageS = Math.round((Date.now() - T0) / 1000); save();
      return;
    }
    // ---- the take-off, the pilot's own
    let last = null, midDone = false, lateDone = false;
    const tEnd = Date.now() + Math.max(60, CAP - (Date.now() - T0) / 1000 - 40) * 1000;
    while (Date.now() < tEnd && !lateDone) {
      const s = await J("(()=>{const ap=FLIGHT_PROBE.ap(),sim=FLIGHT_PROBE.sim();return {ph:ap.phase,ias:sim&&sim.out?(sim.out.ias!=null?sim.out.ias:sim.out.V):null}})()").catch(() => null);
      if (!s) { await sleep(200); continue; }
      if (s.ph !== last) { rec.trace.push([((Date.now() - T0) / 1000).toFixed(1), s.ph, s.ias]); last = s.ph; say(s.ph + ' ias=' + s.ias); save(); }
      if (!midDone && s.ias > 11 && s.ph === 'ROLL') { midDone = true; await PAUSE(); const w = await where(); ({ d: D, n: N } = frameAt(w)); rec.frame = { d: D, n: N }; say('mid ' + JSON.stringify(w));
        await shoot('close', w, -2.6, 2.4, 0.55, 0.3, 0.6, -0.9); await shoot('rear34', w, -7, 5, 0.9, 0, 0, -0.5); await shoot('front34', w, 7.5, 5.5, 0.8, 0, 0, -0.6); await RESUME(); continue; }
      if (midDone && !lateDone && s.ias > 16 && (s.ph === 'ROLL' || s.ph === 'ROTATE')) { lateDone = true; await PAUSE(); const w = await where(); say('late ' + JSON.stringify(w));
        await shoot('late_rear34', w, -7, 5, 0.9, 0, 0, -0.5); await shoot('late_front34', w, 7.5, 5.5, 0.8, 0, 0, -0.6); break; }
      if (/LIFT|CLIMB/.test(s.ph || '') && midDone) break;
      await sleep(80);
    }
    rec.done = true; rec.misses = misses; rec.ageS = Math.round((Date.now() - T0) / 1000); save();
    say('done: ' + Object.keys(rec.eyes).length + ' eyes, ' + misses + ' misses in ' + rec.ageS + ' s');
  } catch (e) { rec.error = String(e.message || e); save(); say('ERROR ' + rec.error); process.exitCode = 1; }
  finally { await rig.close(); }
})();
