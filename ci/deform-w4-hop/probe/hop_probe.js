#!/usr/bin/env node
// READ-ONLY PROBE (job deform-w4-hop; not committed to the game). Runs DMGSCAR's own hop case for one build exactly as
// tools/_dmg_scar_check.js section "4 + 5" does (S.runCase(k, S.CASES[3]) - '30 m/s into a trunk, 2.5 m out' - with the
// same onFrame: SH.simDmgHop(sim, hopW, core) v8-round-tripped, the LV first / seal / firstHit bookkeeping copied verbatim)
// and prints a timeline read from the solver's own state after every frame (onFrame runs after the frame's step):
//   - the scar record R = sim.damageScar(): R.ev (open, t0, tLast, armed, E), R.seals, R.out.v, R.live (n, pub, cut),
//     each new slide track R.segs (node, t0) and its work growth (Wf friction, imp approach), each prop strike R.strikes;
//   - sim.damage(): crashed, at, reason, over, breaks, brokeUp, firstBreak;
//   - the seal's reason, as 34_scar.js scarFrame decides it: (D.over && !R.overSealed) -> 'DMG.over', else t - E.tLast >
//     SCAR.quiet -> 'quiet' (read from R.overSealed flipping on the seal frame and the frame's E.tLast);
//   - the first live stroke's ring slot (kind 0 slide step, 1 blow dab, 2 prop slot);
//   - every 5 frames over 0-2 s: the nose wheel (refs.tw) height over the ground (y - 300 - r) and vy, the pitch
//     (atan2 of noseFrame mean y - tailMid mean y over their horizontal distance, nose up +), crashed, breaks.
// Run from flyDiy/: node <path>/hop_probe.js [key=metal]
'use strict';
const path = require('path'), v8 = require('v8');
const FD = process.cwd();
process.chdir(FD);
const L = require(path.join(FD, 'tools/_treecrash_lib.js')), S = require(path.join(FD, 'tools/_dmg_scar_lib.js'));
const SH = require(path.join(FD, 'src', 'viewer', 'sim_host.js')), SV = require(path.join(FD, 'src', 'viewer', 'sim_view.js'));
const k = process.argv[2] || 'metal';
const C = L.core(), d0 = L.defOf(k), c = S.CASES[3], core = d0.refs.noseFrame[0];
const SCARc = C.SCAR || (typeof SCAR !== 'undefined' ? SCAR : null);
const stW = SV.simViewDmgState(d0.nodes.length, d0.beams.length), hopW = SH.simDmgHop0();
const LV = { first: null, seal: null, strokes: 0, maxFrame: 0, firstHit: null, pageQ: 0, cleared: 0 };
const R6 = d0.refs, tw = R6.tw, nf = R6.noseFrame, tm = R6.tailMid, ELEV = c.elev;
const tagOf = i => i < d0.nodes.length ? (d0.nodes[i].tag || 'node ' + i) : 'engine ' + (i - d0.nodes.length) + ' nose';
const out = [];
const P = s => out.push(s);
P('build ' + k + ', case "' + c.label + '" (S.CASES[3], elev ' + ELEV + '); nose wheel refs.tw = ' + tw + ' ' + tagOf(tw) + '; SCAR.quiet ' + (SCARc ? SCARc.quiet : '?') + ' s, eQuiet ' + (SCARc ? SCARc.eQuiet : '?') + ', eArm ' + (SCARc ? SCARc.eArm : '?'));
let prev = null, seenSeg = new Map(), seenStrike = 0, tEnd = Infinity, frame = 0, firstStrokeDone = false, lastD = null, overT = null, crashT = null;
const fx = (x, n) => (x == null ? '-' : (+x).toFixed(n == null ? 3 : n));
S.runCase(k, c, { onFrame: sim => {
  frame++;
  const t = sim.t;
  // ---- the check's own bookkeeping, verbatim ----
  const PW = SH.simDmgHop(sim, hopW, core);
  { const R0 = sim.damageScar ? sim.damageScar() : null; if (LV.firstHit === null && R0 && R0.hits > 0) LV.firstHit = sim.t; }
  let strokesNow = 0;
  if (PW) { const Pp = v8.deserialize(v8.serialize(PW)); SV.simViewDmgApply(stW, Pp);
    if (Pp.ls && Pp.ls.length) { const kk = Pp.ls.length / 8; strokesNow = kk; LV.strokes += kk; if (kk > LV.maxFrame) LV.maxFrame = kk; if (LV.first === null) { LV.first = sim.t;
        P(`t ${fx(t)} [f${frame}] FIRST LIVE STROKE on the page (hop ls): kind ${Pp.ls[6]} (${['slide step', 'blow dab', 'prop slot'][Pp.ls[6]] || '?'}), (${fx(Pp.ls[0], 2)}, ${fx(Pp.ls[1], 2)}) -> (${fx(Pp.ls[2], 2)}, ${fx(Pp.ls[3], 2)}), w ${fx(Pp.ls[4], 2)}, ground class ${Pp.ls[5]}; ${kk} stroke(s) this frame`); } }
    if (Pp.sc && Pp.sc.length && LV.seal === null) { LV.seal = sim.t; P(`t ${fx(t)} [f${frame}] FIRST SEAL on the page (hop sc: ${Pp.sc.length} prims)`); }
    if (stW.liveClr) { LV.cleared++; stW.liveClr = false; } LV.pageQ += stW.liveQ.length; stW.liveQ.length = 0; }
  // ---- the solver's state ----
  const R = sim.damageScar(), D = sim.damage(), E = R.ev;
  const cur = { open: E.open, t0: E.t0, tLast: E.tLast, armed: E.armed, EE: E.E, seals: R.seals, v: R.out.v, overSealed: R.overSealed, crashed: D.crashed, over: D.over, breaks: D.breaks, hits: R.hits, ln: R.live.n, lpub: R.live.pub, lcut: R.live.cut };
  if (D.crashed && crashT === null) { crashT = t; P(`t ${fx(t)} [f${frame}] DMG.crashed (DMG.at ${fx(D.at)}): ${D.reason}`); }
  if (D.over && overT === null) { overT = t; P(`t ${fx(t)} [f${frame}] DMG.over set (DMG.at ${fx(D.at)}, t - DMG.at ${fx(t - D.at)}); brokeUp ${D.brokeUp ? JSON.stringify(D.brokeUp) : 'null'}; reason: ${D.reason}`); }
  if (prev) {
    if (cur.hits > 0 && prev.hits === 0) P(`t ${fx(t)} [f${frame}] FIRST CONTACT recorded (R.hits ${prev.hits} -> ${cur.hits})`);
    if (cur.breaks !== prev.breaks) { const nb = D.broken.slice(prev.breaks).map(bi => bi + ' ' + d0.beams[bi].cls + ' ' + tagOf(d0.beams[bi].a) + '-' + tagOf(d0.beams[bi].b)); P(`t ${fx(t)} [f${frame}] breaks ${prev.breaks} -> ${cur.breaks}: ${nb.slice(0, 12).join('; ')}${nb.length > 12 ? ' ...(+' + (nb.length - 12) + ')' : ''}`); }
    if (cur.open && !prev.open) P(`t ${fx(t)} [f${frame}] SCAR EVENT OPENS (E.t0 ${fx(E.t0)}, E.tLast ${fx(E.tLast)}, E.E ${fx(E.E, 1)} J, armed ${E.armed})`);
    if (cur.armed && !prev.armed) P(`t ${fx(t)} [f${frame}] event ARMED (breaks ${D.breaks}, crashed ${D.crashed}, E.E ${fx(E.E, 1)} J)`);
    if (cur.seals !== prev.seals || (prev.open && !cur.open)) {
      const why = (cur.overSealed && !prev.overSealed) ? 'DMG.over (the wreck: D.over && !R.overSealed)' : (prev.open ? (t - prev.tLast > (SCARc ? SCARc.quiet : 1) ? 'quiet (t - E.tLast ' + fx(t - prev.tLast) + ' > SCAR.quiet)' : 'UNEXPLAINED') : 'a rest re-seal (scarRest: hulls)');
      P(`t ${fx(t)} [f${frame}] SEAL: R.seals ${prev.seals} -> ${cur.seals}, R.out.v ${prev.v} -> ${cur.v}, event ${prev.open ? 'open since ' + fx(prev.t0) + ' (last work ' + fx(prev.tLast) + ', E ' + fx(prev.EE, 1) + ' J, armed ' + prev.armed + ')' : 'not open'} -> ${cur.open ? 'open' : 'closed'}; reason: ${why}; DMG.over ${D.over}${overT !== null ? ' (since ' + fx(overT) + ')' : ''}; live n ${cur.ln} cut ${cur.lcut}`);
      if (tEnd === Infinity && cur.seals > 0) tEnd = t + 1;
    }
  }
  // the contacts: new tracks, and work growth of existing ones (Wf friction work, imp approach work over impS)
  for (const T of R.segs) {
    const s0 = seenSeg.get(T);
    if (!s0) { seenSeg.set(T, { Wf: T.Wf, imp: T.imp }); if (t <= tEnd) P(`t ${fx(t)} [f${frame}]   contact opens: ${tagOf(T.i)} (slot ${T.i}) track t0 ${fx(T.t0)}, Wf ${fx(T.Wf, 1)} J, imp ${fx(T.imp, 1)} J, v ${fx(T.v, 2)} m/s, at (${fx(T.pts[0], 2)}, ${fx(T.pts[1], 2)})`); }
    else if ((T.Wf - s0.Wf > 1 || T.imp - s0.imp > 1) && t <= tEnd) { P(`t ${fx(t)} [f${frame}]   contact feeds: ${tagOf(T.i)} +Wf ${fx(T.Wf - s0.Wf, 1)} J, +imp ${fx(T.imp - s0.imp, 1)} J (totals ${fx(T.Wf, 1)} / ${fx(T.imp, 1)})`); s0.Wf = T.Wf; s0.imp = T.imp; }
  }
  if (R.strikes.length > seenStrike) { for (const s of R.strikes.slice(seenStrike)) P(`t ${fx(t)} [f${frame}]   PROP STRIKE slot: engine ${s.k} at (${fx(s.x, 2)}, ${fx(s.z, 2)}), bite ${fx(s.b, 3)} m, chord ${fx(s.c, 2)} m (scarStrike: opens / arms the event, publishes its stroke at once)`); seenStrike = R.strikes.length; }
  else if (R.strikes.length < seenStrike) seenStrike = R.strikes.length;
  if (frame % 5 === 0 && t <= 2.0001) {
    const y = i => sim.p[i * 3 + 1], mean = (A, j) => A.reduce((a, i) => a + sim.p[i * 3 + j], 0) / A.length;
    const dx = mean(nf, 0) - mean(tm, 0), dz = mean(nf, 2) - mean(tm, 2), dy = mean(nf, 1) - mean(tm, 1);
    const pitch = Math.atan2(dy, Math.hypot(dx, dz)) * 180 / Math.PI;
    P(`t ${fx(t)} [f${frame}] STATE nose wheel ${tagOf(tw)} h ${fx(y(tw) - ELEV - sim.r[tw])} m, vy ${fx(sim.v[tw * 3 + 1], 2)} m/s; pitch ${fx(pitch, 2)} deg; crashed ${D.crashed}; breaks ${D.breaks}; event ${E.open ? 'open' : 'closed'}; R.hits ${R.hits}`);
  }
  prev = cur;
} });
P(`LV (the check's own fields): first ${LV.first}, seal ${LV.seal}, firstHit ${LV.firstHit}, strokes ${LV.strokes}, maxFrame ${LV.maxFrame}, pageQ ${LV.pageQ} (= strokes*8: ${LV.pageQ === LV.strokes * 8})`);
P(`4L as the check prints it: '4L the live trail: strokes on the page from ${LV.first} s, the seal at ${LV.seal} s (the first contact ${LV.firstHit} s); ${LV.strokes} strokes, at most ${LV.maxFrame} a frame (cap 64), every one queued for the page'`);
P(`4L verdict by the check's own test (strokes > 0, first < seal - 0.5, maxFrame <= 64, pageQ = strokes*8): ${LV.strokes > 0 && LV.first !== null && LV.seal !== null && LV.first < LV.seal - 0.5 && LV.maxFrame <= 64 && LV.pageQ === LV.strokes * 8 ? 'ok' : 'FAIL'}`);
console.log(out.join('\n'));
