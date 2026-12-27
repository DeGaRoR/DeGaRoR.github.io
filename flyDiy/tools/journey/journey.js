// THE RELEASE JOURNEY (A0 27 Dec: Brutus-4's, kept as the standard one; how-to in README.md beside this file). One page,
// ?pace=1 so the physics clock reads true (best on a remote machine: FLYDIY_REMOTE_CHROME=1060 through cpu_token --remote=1060).
// The Cessna 172 (T-RUEX) at the Plateau (w15):
//   S1 the stand        S2 a roll by hand input   S3 take-off (the player's AP)   S4 crash 1 (a dive into the ground, the cowl thrown)
//   S5 the crash camera + its stop by a mouse drag (only where the tree has one)   S6 Fly on (the button after a crash)
//   S7 crash 2 (the dive placed over the OPEN strip, so the physics figure is the wreck alone, no trees)   S7b Fly on again
//   S8 back to the shed   S9 rolled out again   S10 crash 3 (the placed dive alone)   S11 back to the shed and ANOTHER PLANE
//   onto the stand through the plane list's own door (--plane <n>, default 1 = the Piper Cub)   S12 the new plane rolled out
// At each station: the page's errors since the last; every part drawn as at the stand (propellers, spinners, wheels, the
// cowl's triangles; the new plane: every part of its own drawn, nothing cut or gone); the seat camera (the crew log's 'cam',
// seat point -> camera, 0.6-0.8) and the eye in the airframe's frame against the stand's; the physics speed (after crash 2,
// after the roll-outs); the parking brake's message (S1, S9, S12); pictures. Out: <out>/journey.json, <out>/summary.txt, the
// pictures. Exit 0 always when the page ran (the verdicts are data).
// Usage: node tools/journey/journey.js --out <dir> [--tag <name>] [--cap 2400] [--plane 1]
'use strict';
const fs = require('fs'), path = require('path');
const T = path.resolve(__dirname, '..'), REPO = path.resolve(T, '..');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const TAG = opt('tag', 'j'), OUT = opt('out', null), CAP = +opt('cap', 2400), PLANE = +opt('plane', 1);
if (!OUT) { console.error('usage: node tools/journey/journey.js --out <dir> [--tag <name>] [--cap 2400] [--plane 1]'); process.exit(2); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const HTML = fs.readFileSync(path.join(REPO, 'index.html'), 'utf8');
const HAS_CC = /function crashCamFrame\(/.test(HTML), HAS_B12 = /FLYDIY_B12_OLD/.test(HTML);

// ---- in the page, once: the census, the seat camera, the physics, the flying hand
const HELP = `(() => { if (window.__J) return 1;
  const J = window.__J = {};
  const FP = window.FLIGHT_PROBE;
  const shown = o => { for (let q = o; q; q = q.parent) if (q.visible === false) return false; o.updateWorldMatrix && o.updateWorldMatrix(true, false);
    const e = o.matrixWorld && o.matrixWorld.elements; if (!e) return true; return Math.hypot(e[0], e[1], e[2]) > 1e-3; };
  J.parts = () => { const m = FP.model(); if (!m) return null; const B = m.wreckBuild;
    const props = (m.props || []).map(p => p && (p.obj || p)).filter(Boolean), wheels = (m.wheelParts || []).map(w => w && (w.obj || w)).filter(Boolean);
    let spin = 0, spinOn = 0; if (B && m.grp) m.grp.traverse(o => { if (!o.isMesh) return; const k = B.keyOf && B.keyOf.get(o); if (k && m.mats[k] && m.mats[k].spin === 2) { spin++; if (shown(o)) spinOn++; } });
    const deb = ((m.data && m.data.debris) || []).filter(r => r[0] === 'cowl'); const cowl = { ranges: deb.length, tris: 0, cut: 0, recPoison: 0 };
    if (B) { const byIx = new Map(); for (const [, key, v0, v1] of deb) { const mh = B.meshes0[key]; if (!mh || !mh.geometry || !mh.geometry.index) continue;
        const ix = mh.geometry.index.array; let L = byIx.get(ix); if (!L) byIx.set(ix, L = []);
        for (let t = v0 / 3; t < v1 / 3; t++) { L.push(t); cowl.tris++; if (ix[t*3] === ix[t*3+1] && ix[t*3+1] === ix[t*3+2]) cowl.cut++; } }
      for (const R of new Set((m.brk && m.brk.allRecs) || [])) { const L = byIx.get(R.idx); if (!L || !R.idx0) continue; let p = 0; for (const t of L) { const a = R.idx0[t*3]; if (a === R.idx0[t*3+1] && a === R.idx0[t*3+2]) p++; } if (p) cowl.recPoison++; } }
    const WS = window.FLYDIY_WRECK_STATS ? FLYDIY_WRECK_STATS() : null;
    return { props: [props.length, props.filter(shown).length], spinners: [spin, spinOn], wheels: [wheels.length, wheels.filter(shown).length], cowl,
      gone: WS && WS.parts ? WS.parts.filter(p => p.gone).map(p => p.kind) : null }; };
  J.seat = () => { const m = FP.model(), cam = FP.camera(); if (!m || !cam) return null; m.grp.updateMatrixWorld(true); cam.updateMatrixWorld(true);
    const inv = m.grp.matrixWorld.clone().invert(), e = cam.getWorldPosition(new cam.position.constructor()).applyMatrix4(inv);
    const ev = (window.FLIGHT_REC && FLIGHT_REC.events ? FLIGHT_REC.events(600) || [] : []).filter(x => x[1] === 'crew').slice(-1)[0], d = (ev && ev[3]) || {};
    const pil = (d.seats || []).find(s => s.role === 'pilot') || (d.seats || [])[0] || null;
    return { mode: FP.camModeNow(), crewWhy: d.why || null, crewMode: d.mode || null, cam: pil ? pil.cam : null, off: pil ? pil.off : null, eye: [e.x, e.y, e.z].map(v => +v.toFixed(3)) }; };
  J.phys = () => { const P = window.FLYDIY_PACE && FLYDIY_PACE.state ? FLYDIY_PACE.state() : null, W = window.FLYDIY_SIMW && FLYDIY_SIMW.perf ? FLYDIY_SIMW.perf() : null;
    return { dil: P ? P.dilation : null, legacy: P ? P.legacy : null, mode: P ? P.mode : null, wdil: W ? W.dil : null, live: W ? W.live : null, stepMs: W ? W.stepMs : null }; };
  J.state = () => { const s = FP.sim(), W = FP.world(), c = s.cgPos(), v = s.cgVel ? s.cgVel() : [0, 0, 0], xA = s.axes()[0], D = FP.damage() || {};
    return { t: +s.t.toFixed(2), V: +Math.hypot(v[0], v[1], v[2]).toFixed(1), agl: +(c[1] - W.terrainH(c[0], c[2])).toFixed(1), pitch: +(Math.asin(Math.max(-1, Math.min(1, -xA[1]))) * 57.2958).toFixed(1),
      cg: c.map(q => +q.toFixed(1)), crashed: !!D.crashed, reason: D.reason || null, over: !!FP.over() }; };
  // THE HAND: throttle and stick through the game's own input (FLYDIY_INPUT), 20 Hz - roll, rotate at 28 m/s to 9 deg, climb,
  // then on J.dive a push to 35 deg nose down into the ground
  J.fly = { phase: 'off' };
  // (j856b 11:13: lined up on the centre line, the roll with the pedals still ran off into the bushes - the hand now holds the
  //  heading it was lined up on with the pedals, as a player does: compass heading as app.js's recorder reads it, right pedal +)
  J.hdg = () => { const xA = FP.sim().axes()[0]; return (Math.atan2(-xA[0], xA[2]) * 57.29578 + 360) % 360; };
  J.go = phase => { const I = window.FLYDIY_INPUT; J.fly.phase = phase; clearInterval(J.fly.h);
    if (phase === 'off') { I.setAxis('throttle', 0); I.setAxis('pitch', 0); I.setAxis('yaw', 0); return 1; }
    if (phase === 'roll' || phase === 'rotate') J.fly.h0 = J.hdg();
    if (phase !== 'roll') J.fly.half = 0;
    J.fly.h = setInterval(() => { try { const st = J.state(), ph = J.fly.phase; let tgt = null;
      if (ph === 'roll') { I.setAxis('throttle', J.fly.half ? 0.5 : 1); tgt = st.V >= 28 ? 9 : null; }
      else if (ph === 'rotate') { I.setAxis('throttle', 1); tgt = 10; }
      else if (ph === 'dive') { I.setAxis('throttle', 1); tgt = -35; }
      I.setAxis('pitch', tgt == null ? 0 : Math.max(-1, Math.min(0.8, 0.07 * (tgt - st.pitch))));
      if ((ph === 'roll' || ph === 'rotate') && J.fly.h0 != null) { let e = J.fly.h0 - J.hdg(); e = ((e + 540) % 360) - 180; I.setAxis('yaw', st.agl < 3 ? Math.max(-1, Math.min(1, 0.08 * Math.min(1, 10 / Math.max(st.V, 1)) * e)) : 0); }
      else I.setAxis('yaw', 0); } catch (e) {} }, 50); return 1; };
  // (A0 11:45: was the AP really in command - the harness's stick / throttle / pedals, the brake, the AP's phase; WS-681: the careful
  //  damage pass armed or not - DMG.armedN counts the armed frames)
  J.apDiag = () => { const I = window.FLYDIY_INPUT, CK = window.FLYDIY_COCKPIT_I, W = window.FLYDIY_APWHY; const st = J.state();
    let row = null, log = null; try { const R = W.rows(); row = R.length ? R[R.length - 1] : null; const L = W.log(); log = L.length ? L[L.length - 1] : null; } catch (e) {}
    const cut = o => o ? JSON.stringify(o).slice(0, 160) : null;
    let ctl = null; try { ctl = J.ctl(); } catch (e) { ctl = { err: e.message }; }
    return { t: st.t, V: st.V, agl: st.agl, pitch: st.pitch, cg: st.cg, ctl, ap: window.FLYDIY_AP ? FLYDIY_AP.autopilot() : null, park: CK ? !!CK.park : null,
      hand: I ? { thr: +(+I.axis('throttle')).toFixed(2), pitch: +(+I.axis('pitch')).toFixed(2), yaw: +(+I.axis('yaw')).toFixed(2) } : null, apRow: cut(row), apLog: cut(log) }; };
  // (A0 12:20: both sides the same and logged - weight, flaps, throttle + rpm, the AP's phase + pitch target, elevator, wind, lift-off)
  const num = v => typeof v === 'number' && isFinite(v) ? +v.toFixed(3) : (Array.isArray(v) && v.length <= 4 && v.every(x => typeof x === 'number') ? v.map(x => +x.toFixed(3)) : undefined);
  J.pick = (o, re) => { const r = {}; if (!o) return r; for (const k in o) { if (!re.test(k)) continue; let v; try { v = typeof o[k] === 'function' ? (o[k].length === 0 ? o[k]() : undefined) : o[k]; } catch (e) { v = undefined; } const n = num(v); if (n !== undefined) r[k] = n; else if (typeof v === 'string' && v.length < 24) r[k] = v; } return r; };
  J.setup = () => { const sm = FP.sim(), d = FP.def ? FP.def() : null, G = window.GARAGE_SPEC && GARAGE_SPEC.get ? GARAGE_SPEC.get() : null;
    return { preset: (window.FLYDIY_GFX && FLYDIY_GFX.preset) || (document.body.dataset && document.body.dataset.preset) || null, url: location.search, reg: G && G.meta ? G.meta.reg : null,
      simMass: J.pick(sm, /mass|weight|gross|fuel|kg/i), defMass: d && d.params ? J.pick(d.params, /mass|weight|gross|fuel|mtow|kg|pax|people/i) : null,
      wind: Object.assign(J.pick(FP, /wind/i), J.pick(FP.world(), /wind/i), J.pick(sm, /wind/i)) }; };
  J.ctl = () => { const sm = FP.sim(), c = sm.ctl || {}, o = sm.out || {}, A = FP.ap ? FP.ap() : null;
    return { thr: num(c.thr), flap: num(c.flap), de: num(c.de), brake: num(c.brake), rpm: o.rpm ? num(o.rpm[0]) : null,
      apPhase: A ? A.phase || null : null, apNum: A ? J.pick(A, /pitch|theta|tgt|target|rot|vr|climb|elev|de$|flap/i) : null }; };
  // (no damage-pass counter here: under the physics worker the page's own sim is never stepped, so sim.damage().armedN read in
  //  the page is void - 27 Dec)
  J.park = on => { const CK = window.FLYDIY_COCKPIT_I; if (!CK || !CK.setPark) return 'no FLYDIY_COCKPIT_I.setPark'; CK.setPark(!!on, 'key'); return 1; };
  J.parkMsg = () => { const n = document.getElementById('flNotice'), k = document.getElementById('flNoticeK'), v = document.getElementById('flNoticeV');
    const cs = n ? getComputedStyle(n) : null; return { park: window.FLYDIY_COCKPIT_I ? !!FLYDIY_COCKPIT_I.park : null, shown: !!(n && !n.hidden && cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0),
      k: k ? k.textContent.trim() : null, v: v ? v.textContent.trim().slice(0, 80) : null }; };
  // the dive's start: 'ahead' = 60 m ahead of the aircraft on its heading; 'strip' = over the Plateau strip's middle, along
  // the strip on the aircraft's own sense, so the wreck comes to rest on open grass (A0 27 Dec: the physics figure after a
  // crash must be the wreck alone, not wreck plus trees). 30 m up, 32 m/s, 6 m/s down.
  J.place = where => { const s = FP.sim(), W = FP.world(), c = s.cgPos(), x = s.axes()[0]; let f = [-x[0], -x[2]], n = Math.hypot(f[0], f[1]) || 1; f = [f[0] / n, f[1] / n];
    let X = c[0] + f[0] * 60, Z = c[2] + f[1] * 60;
    if (where === 'strip') { const A = (W.aerodromes || []).find(a => a.id === 'w15'); if (!A) return 'no w15';
      let u = [Math.cos(A.hdg), Math.sin(A.hdg)]; if (u[0] * f[0] + u[1] * f[1] < 0) u = [-u[0], -u[1]]; f = u; X = A.x - u[0] * 50; Z = A.z - u[1] * 50; }
    FP.place({ at: [X, W.terrainH(X, Z) + 30, Z], zeroV: true, dv: [f[0] * 32, -6, f[1] * 32] }); return 1; };
  return 1; })()`;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const rec = { tag: TAG, at: new Date().toISOString(), remote: process.env.FLYDIY_REMOTE_CHROME || null, build: { crashCam: HAS_CC, b12: HAS_B12 }, st: {} };
  const say = s => console.log('[jrn ' + TAG + ' ' + new Date().toTimeString().slice(0, 8) + '] ' + s);
  const card = fs.readFileSync(path.join(REPO, 'builds/cessna172r_2026-11-08.json'), 'utf8');
  const rig = await require(path.join(T, 'page_rig.js')).start({ cap: CAP, size: '1600x900', name: 'journey-' + TAG, q: 'pace=1',
    seed: { 'flydiy.wip': card, 'flydiy.route': JSON.stringify({ v: 2, base: 'HOME', to: 'CIRCUIT', spawn: 'w15' }) } });
  let errAt = 0; const errs = () => { const e = rig.errors.slice(errAt); errAt = rig.errors.length; return e; };
  const J = e => rig.J(e);
  const shot = async k => { try { const png = await rig.grab(); fs.writeFileSync(path.join(OUT, TAG + '_' + k + '.png'), png); return k; } catch (e) { say('grab ' + k + ' ' + e.message); return null; } };
  const view = async m => { await rig.ev(`(FLIGHT_PROBE.camMode('${m}'), 1)`); await sleep(1500); };
  const waitFor = async (expr, ms, step) => { const t0 = Date.now(); for (;;) { const v = await J(expr).catch(() => null); if (v) return v; if (Date.now() - t0 > ms) return null; await sleep(step || 500); } };
  const stand = () => J(`(() => { const W = FLIGHT_PROBE.world(), A = (W.aerodromes || []).find(a => a.id === 'w15'), c = FLIGHT_PROBE.sim().cgPos(); if (!A) return { ok: false, why: 'no w15' };
      const ux = Math.cos(A.hdg), uz = Math.sin(A.hdg), dx = c[0] - A.x, dz = c[2] - A.z, al = dx * ux + dz * uz, ac = -dx * uz + dz * ux;
      return { ok: Math.abs(al) <= A.len / 2 + 40 && Math.abs(ac) <= 60, along: +al.toFixed(1), across: +ac.toFixed(1), len: A.len }; })()`);
  // every part as at the stand: the same counts drawn, the cowl not cut (b12: and no poisoned record)
  // (shed: the flown model is put away while the shed draws its own - j856a 11:06 read 0 drawn of every part with the plane whole in
  //  the picture; there the counts and the cowl's index are compared, not the drawing)
  const sameParts = (p, p0, shed) => { if (!p || !p0) return ['no census']; const bad = [];
    for (const k of ['props', 'spinners', 'wheels']) if (p[k][0] !== p0[k][0] || (!shed && p[k][1] !== p0[k][1])) bad.push(k + ' ' + p[k].join('/') + ' (stand ' + p0[k].join('/') + ')');
    if (p.cowl.tris !== p0.cowl.tris || p.cowl.cut > 0) bad.push('cowl ' + p.cowl.cut + ' of ' + p.cowl.tris + ' triangles cut (stand ' + p0.cowl.cut + ' of ' + p0.cowl.tris + ')');
    if (p.cowl.recPoison > 0) bad.push('cowl: ' + p.cowl.recPoison + ' skin records keep the hole as built (b12)');
    return bad; };
  // a plane seen first after the change: every part it has is drawn, the cowl not cut, no skin record poisoned, nothing gone
  const wholeParts = p => { if (!p) return ['no census']; const bad = [];
    for (const k of ['props', 'spinners', 'wheels']) if (p[k][1] !== p[k][0]) bad.push(k + ' ' + p[k].join('/') + ' drawn/count');
    if (!(p.props[0] > 0) || !(p.wheels[0] > 0)) bad.push('census thin: ' + JSON.stringify(p));
    if (p.cowl.cut > 0) bad.push('cowl ' + p.cowl.cut + ' of ' + p.cowl.tris + ' triangles cut on a plane never crashed');
    if (p.cowl.recPoison > 0) bad.push('cowl: ' + p.cowl.recPoison + ' skin records keep a hole (b12)');
    if (p.gone && p.gone.length) bad.push('parts gone: ' + p.gone.join(','));
    return bad; };
  const seatOk = (s, s0) => { const bad = []; if (!s) return ['no seat reading'];
    if (s.mode !== 'cockpit') bad.push('view ' + s.mode);
    if (!(s.cam >= 0.6 && s.cam <= 0.8)) bad.push('cam ' + s.cam + ' (0.6-0.8)');
    if (s0 && s0.eye && s.eye) { const d = Math.hypot(s.eye[0] - s0.eye[0], s.eye[1] - s0.eye[1], s.eye[2] - s0.eye[2]); s.eyeMoved = +d.toFixed(3); if (d > 0.05) bad.push('eye ' + d.toFixed(3) + ' m from the stand\'s'); }
    return bad; };
  const physOk = ph => { if (!ph) return ['no physics reading']; const d = ph.wdil != null ? ph.wdil : ph.dil; const bad = [];
    if (ph.legacy) bad.push('legacy pacer (the rig clock, no reading)'); if (!(d >= 0.9)) bad.push('physics speed ' + d + ' (>= 0.9)'); return bad; };
  const physSample = async () => { const L = []; for (let i = 0; i < 5; i++) { L.push(await J('__J.phys()')); await sleep(1000); } const ds = L.map(x => x && (x.wdil != null ? x.wdil : x.dil)).filter(x => x != null).sort((a, b) => a - b);
    return Object.assign({}, L[L.length - 1], { median: ds.length ? ds[ds.length >> 1] : null, wdil: ds.length ? ds[ds.length >> 1] : null }); };
  const parkCheck = async k => { const r1 = await J('__J.park(true)'); await sleep(900); const m = await J('__J.parkMsg()'); const pic = await shot(k + '_park'); await J('__J.park(false)'); await sleep(400);
    const bad = []; if (r1 !== 1) bad.push(String(r1)); if (!m.park) bad.push('the brake did not set'); if (!m.shown || !/parking brake/i.test(m.k || '')) bad.push('no parking-brake message (' + JSON.stringify(m) + ')'); return { msg: m, pic, bad }; };
  const station = (k, o) => { const e = errs(); o.errors = e; if (e.length) o.bad = (o.bad || []).concat(e.length + ' page error(s): ' + e.slice(0, 2).join(' | ').slice(0, 200)); o.pass = !(o.bad && o.bad.length); rec.st[k] = o;
    say(k + ' ' + (o.pass ? 'PASS' : 'FAIL') + (o.bad && o.bad.length ? ' - ' + o.bad.join('; ') : '')); fs.writeFileSync(path.join(OUT, 'journey.json'), JSON.stringify(rec, null, 1)); };
  // a take-off and a dive into the ground, by the hand; the crash verdict and the cowl after
  const flyAndCrash = async (k, where) => {
    // (j856a 11:05: the Plateau's parked spawn sits by the strip's end - a roll straight on ran into the bushes; a player taxis
    //  out: the game's own Skip, lined up at the hold, then the roll)
    let lined = null; try { await rig.skipToLineUp(); await sleep(2500); lined = await stand(); } catch (e) { lined = { error: e.message }; }
    // (jm1 12:03, master: after the hand roll to 8 m/s the AP said 'could not line up in 60 s - take-off stopped' and crawled at
    //  4.5 m/s - it re-lines up when it finds the aircraft away from the hold. Now the hand rolls only a few metres at the hold
    //  (half throttle, ~2 s of flight), stops, and the AP takes off from the line-up with nobody else on the controls)
    const tA = await J('__J.state().t'); await J('__J.go("roll")'); await J('window.FLYDIY_INPUT.setAxis("throttle", 0.5), 1'); await view('cockpit');
    await J('(__J.fly.half = 1)');
    const r = await waitFor('(() => { const s = __J.state(); return s.t > ' + (tA + 2) + ' && s.V > 1 ? s : (s.t > ' + (tA + 6) + ' ? s : null); })()', 90000, 300);
    const pRoll = await shot(k + '_roll'); await J('__J.go("off")');
    await waitFor('(() => { const s = __J.state(); return s.V < 0.5 ? s : null; })()', 60000, 400);
    // (j856c 11:20: the hand on the pedals kept it on the strip to 24 m/s, then it veered off and broke the gear - the take-off
    //  itself is handed to the game's autopilot (the player's Expert AP, FLYDIY_AP.set(true)) after the hand roll; the hand takes
    //  back the stick for the dive)
    const setup = await J('__J.setup()').catch(x => ({ err: x.message }));
    await J('__J.go("off")'); await rig.ev('(window.FLYDIY_AP.set(true), 1)'); const apOn = await J('window.FLYDIY_AP.autopilot()');
    // (j856d 11:27: the AP held the centre line to 32 m/s but never rotated and ran off the end - at 26 m/s the hand takes the
    //  stick and rotates to 10 deg, the pedals on the heading it has)
    const apTrace = []; const vr = await (async () => { const t0 = Date.now(); let n = 0, last = ''; for (;;) { const d = await J('__J.apDiag()').catch(() => null);
        if (d && (n++ % 4 === 0 || d.apLog !== last || (d.agl > 1.6 && !apTrace.lift))) { if (d.agl > 1.6 && !apTrace.lift) apTrace.lift = d; apTrace.push(d); last = d.apLog; } if (d && (d.agl > 25 || (await J('__J.state().crashed')))) { apTrace.push(d); return d; } if (Date.now() - t0 > 240000) return null; await sleep(250); } })();
    const apWhy = await J('(() => { try { return window.FLYDIY_APWHY.rows().slice(-4); } catch (e) { return null; } })()').catch(() => null);
    const air = vr && vr.agl > 25 ? await J('__J.state()') : (vr ? await J('__J.state()') : null);
    await view('chase'); const pAir = await shot(k + '_air');
    await rig.ev("(FLIGHT_PROBE.setManual(true, 'rig'), 1)");
    // no take-off and no crash inside the cap: the crash is still needed for what follows - the aircraft put 30 m over the strip ahead
    // at 32 m/s on its heading, and the hand dives it (named 'crash by place' in the summary)
    let placed = false;
    // (A0 12:12: the same strike on every tree for the cowl - the placed dive always, unless the roll already crashed)
    if (!air || !air.crashed) { if (air && air.agl > 25) await rig.ev('(window.FLYDIY_AP.set(false), 1)'); await J('__J.go("off")');
      await J('__J.place(' + JSON.stringify(where || 'ahead') + ')');
      placed = true; await sleep(300); await J('__J.go("dive")');
      const hit = await waitFor('(() => { const s = __J.state(); return s.crashed || s.over ? s : null; })()', 120000, 300); await J('__J.go("off")');
      await sleep(2500); const pHit = await shot(k + '_crash'); const p = await J('__J.parts()'); const thrown = p && (p.cowl.cut > 0 || (p.gone || []).includes('cowl'));
      return { setup, lift: apTrace.lift || null, lined, apOn, vr, apWhy, apTrace, roll: r, air, hit, parts: p, placed, pics: [pRoll, pAir, pHit], noTakeoff: !(air && air.agl > 25), crashBy: 'place (' + (where || 'ahead') + '): 30 m up, 32 m/s, dived',
        bad: (air && air.agl > 25 ? [] : ['no take-off by the AP in 4 min (' + JSON.stringify(air) + ')']).concat(hit && hit.crashed ? [] : ['no crash verdict']).concat(thrown ? [] : ['the cowl was not thrown']) }; }
    if (!air || air.crashed) { await J('__J.go("off")'); void 0; await sleep(2500); const pHit = await shot(k + '_crash'); const p = await J('__J.parts()');
      const thrown = p && (p.cowl.cut > 0 || (p.gone || []).includes('cowl'));
      return { setup, lift: apTrace.lift || null, lined, apOn, vr, apWhy, apTrace, roll: r, air, hit: air, parts: p, pics: [pRoll, pAir, pHit], noTakeoff: true,
        bad: ['no take-off (the crash on the ground roll at ' + (air && air.V) + ' m/s)'].concat(thrown ? [] : ['the cowl was not thrown']) }; }
    await J('__J.go("dive")');
    const hit = await waitFor('(() => { const s = __J.state(); return s.crashed || s.over ? s : null; })()', 120000, 300);
    await J('__J.go("off")');
    await sleep(2500); const pHit = await shot(k + '_crash');
    const p = await J('__J.parts()');
    const thrown = p && (p.cowl.cut > 0 || (p.gone || []).includes('cowl'));
    const bad = []; if (!hit || !hit.crashed) bad.push('no crash verdict: ' + JSON.stringify(hit)); if (!thrown) bad.push('the cowl was not thrown (' + JSON.stringify(p && p.cowl) + ', gone ' + JSON.stringify(p && p.gone) + ')');
    return { setup, lift: apTrace.lift || null, lined, apOn, vr, apWhy, apTrace, roll: r, air, hit, parts: p, pics: [pRoll, pAir, pHit], bad };
  };
  // the placed dive alone over the open strip (S7, S10): no take-off - the AP's is S3's, and its old Plateau fault (it runs off
  // the uphill end at 34 m/s) put jt1's crash 2 in the trees, so its physics figure was wreck plus trees again (27 Dec)
  const placeCrash = async k => { await rig.ev("(FLIGHT_PROBE.setManual(true, 'rig'), 1)"); await rig.ev('(window.FLYDIY_AP && FLYDIY_AP.set(false), 1)'); await J('__J.go("off")');
    const pl = await J('__J.place("strip")'); await sleep(300); await J('__J.go("dive")');
    const hit = await waitFor('(() => { const s = __J.state(); return s.crashed || s.over ? s : null; })()', 120000, 300); await J('__J.go("off")');
    await sleep(2500); const pc = await shot(k + '_crash'); const p = await J('__J.parts()'); const thrown = p && (p.cowl.cut > 0 || (p.gone || []).includes('cowl'));
    return { hit, parts: p, thrown, pics: [pc], crashBy: 'place (strip): 30 m up, 32 m/s, dived', bad: [].concat(pl === 1 ? [] : ['place: ' + pl], hit && hit.crashed ? [] : ['no crash verdict: ' + JSON.stringify(hit)]) }; };
  try {
    rec.gpu = rig.gpu;
    await rig.fly(); await rig.ev(HELP); await sleep(3000);
    // S1 THE STAND
    { const sd = await stand(); const p0 = await J('__J.parts()'); await view('cockpit'); const s0 = await J('__J.seat()'); const pc = await shot('S1_cockpit'); await view('chase'); const po = await shot('S1_chase');
      const pk = await parkCheck('S1'); const ph = await J('__J.phys()');
      rec.p0 = p0; rec.s0 = s0;
      const bad = [].concat(sd.ok ? [] : ['not on w15: ' + JSON.stringify(sd)], p0 && p0.props[0] && p0.wheels[0] && p0.cowl.tris ? [] : ['census thin: ' + JSON.stringify(p0)], seatOk(s0, null), pk.bad);
      station('S1_stand', { stand: sd, parts: p0, seat: s0, park: pk.msg, phys: ph, pics: [pc, po, pk.pic], bad }); }
    await rig.ev("(FLIGHT_PROBE.setManual(true, 'rig'), 1)");
    // S2-S4 THE FIRST FLIGHT
    const f1 = await flyAndCrash('S2');
    station('S2_roll', { lined: f1.lined, st: f1.roll, pics: [f1.pics[0]], bad: f1.roll ? [] : ['the hand roll never moved'] });
    station('S3_takeoff', { setup: f1.setup, lift: f1.lift, apOn: f1.apOn, vr: f1.vr, apWhy: f1.apWhy, apTrace: f1.apTrace, st: f1.air, pics: [f1.pics[1]], bad: f1.air && !f1.air.crashed ? [] : ['no take-off'] });
    station('S4_crash1', { st: f1.hit, parts: f1.parts, pics: [f1.pics[2] || null], bad: f1.bad.filter(b => !/^no take-off/.test(b)), note: f1.crashBy || (f1.noTakeoff ? 'crash on the ground roll, no take-off' : null) });
    // S5 THE CRASH CAMERA + ITS STOP BY THE MOUSE
    if (!HAS_CC) station('S5_crashcam', { na: 'no crash camera in this tree', bad: [] });
    else { await view('chase'); await waitFor('(() => { const s = __J.state(); return s.V < 1 ? s : null; })()', 30000, 500);
      const az = async () => (await J('FLIGHT_PROBE.camGet()')).az;
      const a0 = await az(); await sleep(3000); const a1 = await az();
      // (jv1 12:14: a synthetic PointerEvent has no live pointer - setPointerCapture threw in the page and the drag barely turned the
      //  eye: a real mouse now, through CDP's Input.dispatchMouseEvent)
      { const R = await J("(() => { const r = document.getElementById('c').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()");
        const M = (type, x, b) => rig.cmd('Input.dispatchMouseEvent', { type, x, y: R.y, button: 'left', buttons: b, clickCount: type === 'mouseMoved' ? 0 : 1 });
        await M('mouseMoved', R.x, 0); await M('mousePressed', R.x, 1); for (let i = 1; i <= 12; i++) { await M('mouseMoved', R.x + 240 * i / 12, 1); await sleep(30); } await M('mouseReleased', R.x + 240, 0); } await sleep(400); const a2 = await az(); await sleep(3000); const a3 = await az();
      const pc = await shot('S5_crashcam');
      const before = Math.abs(a1 - a0) / 3, drag = Math.abs(a2 - a1), after = Math.abs(a3 - a2) / 3;
      const bad = []; if (drag < 0.05) bad.push('the drag did not turn the eye (' + drag.toFixed(3) + ' rad)'); if (after > 0.01) bad.push('the eye still turns after the drag (' + after.toFixed(4) + ' rad/s)');
      station('S5_crashcam', { azRateBefore: +before.toFixed(4), dragTurn: +drag.toFixed(3), azRateAfter: +after.toFixed(4), pics: [pc], bad }); }
    // S6 FLY ON (the button after a crash)
    const flyOn = async (k) => { await rig.ev("(() => { if (!FLIGHT_PROBE.over()) FLIGHT_PROBE.endFlight('crashed'); return 1; })()"); await sleep(800);
      const lab = await J("(() => { const b = document.getElementById('bGo'); return b ? b.textContent.trim() : null; })()");
      await rig.ev("(document.getElementById('bGo').click(), 1)");
      const fresh = await waitFor("(() => { const S = window.FLYDIY_SIMW && FLYDIY_SIMW.state(), D = window.FLYDIY_DMG_STATE && FLYDIY_DMG_STATE(); return !FLIGHT_PROBE.over() && (!S || (S.flight && S.flight.live)) && (!D || !D.br || D.br.length === 0) ? 1 : null; })()", 90000, 500);
      await sleep(3000); await rig.ev(HELP);
      const p = await J('__J.parts()'); await view('cockpit'); const s = await J('__J.seat()'); const pc = await shot(k + '_cockpit'); await view('chase'); const po = await shot(k + '_chase');
      const bad = [].concat(fresh ? [] : ['no fresh flight after ' + lab], sameParts(p, rec.p0), seatOk(s, rec.s0));
      station(k, { button: lab, parts: p, seat: s, pics: [pc, po], bad }); };
    await flyOn('S6_flyon');
    await rig.ev("(FLIGHT_PROBE.setManual(true, 'rig'), 1)");
    // S7 CRASH 2: the placed dive alone over the open strip
    // (the physics: right after the crash, and 10 s on with the wreck at rest - j856a: 0.54 at +2 s on the 1060, 23 ms a step;
    //  the verdict on the settled one, the early one reported beside it)
    { const f2 = await placeCrash('S7'); await sleep(2000); const ph0 = await physSample(); await sleep(10000); const ph = await physSample();
      station('S7_crash2', { crashBy: f2.crashBy, st: f2.hit, parts: f2.parts, physEarly: ph0, phys: ph, pics: f2.pics,
        bad: f2.bad.concat(f2.thrown ? [] : ['the cowl was not thrown'], physOk(ph)), note: 'physics right after the crash ' + ph0.median + ', 10 s on ' + ph.median }); }
    // S7b FLY ON AFTER THE SECOND CRASH (b12's place: deform-b12's probe saw every cowl range stay collapsed here and in the shed)
    await flyOn('S7b_flyon2');
    // S8 BACK TO THE SHED
    const toShed = async () => { await rig.ev("(() => { const b = document.getElementById('bHangar2'); if (b) b.click(); return 1; })()");
      return waitFor("(() => { const L = window.FLYDIY_TRIPS || [], t = L[L.length - 1]; return t && t.kind === 'rollin' && t.done && window.BOOT && BOOT.state === 'gone' && !document.body.classList.contains('mode-fly') ? 1 : null; })()", 240000, 1000); };
    { const inShed = await toShed();
      let p = null; for (let i = 0; i < 20; i++) { await sleep(1000); p = await J('__J.parts()'); if (p && p.props[1] > 0) break; }
      const pc = await shot('S8_shed'); const drawnHere = !!(p && p.props[1] > 0);
      const bad = [].concat(inShed ? [] : ['the shed never came (the roll-in trip)'], drawnHere ? sameParts(p, rec.p0) : []);
      station('S8_shed', { parts: p, census: drawnHere ? 'the shed model' : 'the probe still holds the flown wreck (not drawn): the parts verdict is S9 + the picture', pics: [pc], bad }); }
    // S9 ROLLED OUT AGAIN
    { rig.flying = false; await rig.fly(); await sleep(3000); await rig.ev(HELP);
      const sd = await stand(); const p = await J('__J.parts()'); await view('cockpit'); const s = await J('__J.seat()'); const pc = await shot('S9_cockpit'); await view('chase'); const po = await shot('S9_chase');
      const ph = await physSample(); const pk = await parkCheck('S9');
      const bad = [].concat(sd.ok ? [] : ['not on w15: ' + JSON.stringify(sd)], sameParts(p, rec.p0), seatOk(s, rec.s0), physOk(ph), pk.bad);
      station('S9_rollout', { stand: sd, parts: p, seat: s, phys: ph, park: pk.msg, pics: [pc, po, pk.pic], bad }); }
    // S10 CRASH 3: the placed dive alone over the open strip (no take-off: the change of plane wants a crash just before it)
    { const f3 = await placeCrash('S10'); station('S10_crash3', { crashBy: f3.crashBy, st: f3.hit, parts: f3.parts, pics: f3.pics, bad: f3.bad }); }
    // S11 BACK TO THE SHED, ANOTHER PLANE ONTO THE STAND (the plane list's own door, GARAGE_SPEC.openListed, as a list tile does)
    let regNew = null;
    { await rig.ev("(() => { if (!FLIGHT_PROBE.over()) FLIGHT_PROBE.endFlight('crashed'); return 1; })()"); await sleep(800);
      const inShed = await toShed(); const reg0 = await J('(() => { const G = window.GARAGE_SPEC.get(); window.__J.spec0 = JSON.stringify(G); return (G && G.meta && G.meta.reg) || null; })()').catch(() => null);
      const row = await J('(async () => { const L = await window.GARAGE_SPEC.planeLists(); const r = (L || []).find(p => p.n === ' + PLANE + '); if (!r) return null; window.GARAGE_SPEC.openListed(r); return { n: r.n, name: r.name || null, file: r.file || null }; })()').catch(e => ({ err: e.message }));
      // (loaded = the stand's spec is no longer the flown one's; the list row's file was fetched and loadSpec ran)
      const loaded = row && row.file ? await waitFor('(() => { const G = window.GARAGE_SPEC.get(), t = JSON.stringify(G); return t !== window.__J.spec0 ? { reg: (G && G.meta && G.meta.reg) || null } : null; })()', 120000, 500) : null;
      await sleep(3000); regNew = loaded && loaded.reg; const pc = await shot('S11_shed_newplane');
      const bad = [].concat(inShed ? [] : ['the shed never came (the roll-in trip)'], row && row.file ? [] : ['no plane ' + PLANE + ' in the list: ' + JSON.stringify(row)], loaded ? [] : ['plane ' + PLANE + ' never came onto the stand']);
      station('S11_shed_newplane', { from: reg0, row, loaded, pics: [pc], bad }); }
    // S12 THE NEW PLANE ROLLED OUT: every part of its own drawn, nothing cut or gone, the seat, the brake's message, the physics
    { rig.flying = false; await rig.fly(); await sleep(3000); await rig.ev(HELP);
      const sd = await stand(); const p = await J('__J.parts()'); await view('cockpit'); const s = await J('__J.seat()'); const pc = await shot('S12_cockpit'); await view('chase'); const po = await shot('S12_chase');
      const ph = await physSample(); const pk = await parkCheck('S12'); const reg = await J('(() => { const G = window.GARAGE_SPEC.get(); return (G && G.meta && G.meta.reg) || null; })()').catch(() => null);
      const bad = [].concat(sd.ok ? [] : ['not on w15: ' + JSON.stringify(sd)], wholeParts(p), seatOk(s, null), physOk(ph), pk.bad, reg && reg === 'T-RUEX' ? ['still the Cessna (T-RUEX) on the stand'] : []);
      station('S12_newplane_out', { reg, stand: sd, parts: p, seat: s, phys: ph, park: pk.msg, pics: [pc, po, pk.pic], bad }); }
  } catch (e) { rec.error = String(e.message || e); say('ERROR ' + rec.error); try { rec.why = await rig.why(); } catch (e2) {} }
  // the summary
  const K = ['S1_stand', 'S2_roll', 'S3_takeoff', 'S4_crash1', 'S5_crashcam', 'S6_flyon', 'S7_crash2', 'S7b_flyon2', 'S8_shed', 'S9_rollout', 'S10_crash3', 'S11_shed_newplane', 'S12_newplane_out'];
  const lines = ['RELEASE JOURNEY - ' + TAG + ' - ' + rec.at + ' - remote ' + rec.remote + ' - tree: crash camera ' + (HAS_CC ? 'yes' : 'NO') + ', b12 cowl cure ' + (HAS_B12 ? 'yes' : 'NO')];
  for (const k of K) { const o = rec.st[k]; lines.push((o ? (o.na ? 'N/A ' : o.pass ? 'PASS' : 'FAIL') : 'NOT RUN') + '  ' + k + (o && o.na ? ' - ' + o.na : '') + (o && o.bad && o.bad.length ? ' - ' + o.bad.join('; ') : '')); }
  if (rec.error) lines.push('ERROR ' + rec.error);
  fs.writeFileSync(path.join(OUT, 'summary.txt'), lines.join('\n') + '\n'); fs.writeFileSync(path.join(OUT, 'journey.json'), JSON.stringify(rec, null, 1));
  console.log(lines.join('\n'));
  await rig.close();
  process.exit(0);
})().catch(e => { console.error('journey: ' + e.message); process.exit(1); });
