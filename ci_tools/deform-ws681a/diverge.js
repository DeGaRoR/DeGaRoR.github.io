// ws681/diverge.js (Perf Lead 27 Dec; A0: the REFEREE for both WS-681 candidates - Astra's arming rule (codex/ws681) and Perf Lead's
// "hold N frames" - against live, on trunk25, trunk0 and the metal Cessna's nose-in). Two steps, so each run may fly its own core:
//
//   node diverge.js dump <tree> <case> <out.bin> [param=value ...]     (FLYDIY_CORE=<file> flies another core, as the DMG gates do)
//   node diverge.js cmp  <ref.bin> <cand.bin>                          -> RESULT json: the first differing step, its members, the arming
//
// <case>: <key>/<id>[/<seed>] - id trunk25 | trunk0 (TREECRASH's ensemble member: L.member, certificate stamped, the seed's 1 mm nudge;
//   seed 0 = the run as it is), or nosein (DMGSKINGPU's / DMGINTEGRITY's severe nose-in on the ground: 50 m/s, 10 m/s sink, 60 deg,
//   4 s; certificate on the Cub only, as there), or flex (GATE FLEX's soft-shell cantilever: <key> = the material, softShell; 180 settle
//   + 600 loaded steps; the summary carries its bend %). Params land on def.params just before makeSim (the solver reads P_ there):
//   armOld=true is live's rule on the WS-681 branch; any other knob a candidate has (holdN=6 ...) the same way.
// Each step dumps: the armed flag (DMG.armedN's step), yields / breaks, every member's state (broken / yielded / kink) and its numbers
// (L0 ep ec dk ks fyM k c), and the positions. cmp reports the first step where positions or members differ, the arming and the most
// loaded member (Fs against FY = min(fyM, mp/dk) or FC = min(fc0, mp/dk), as kinkCaps) for the 8 steps before it, the members that
// differ (both runs, this step and the one before: load ratio, fyM against fy0 = hardened or not) and every member over 0.4 of its cap
// on the step before - Deform's guess to test: a step the old rule armed through a yield where the load pass misses a member under 0.5
// whose fy is not yet hardened. Prints IDENTICAL when no step differs (the verdict the DMG gates then confirm in the cloud).
const path = require('path'), fs = require('fs');
const F = ['L0', 'ep', 'ec', 'dk', 'ks', 'fyM', 'k', 'c'], NF = F.length;
const hyp = (a, b, c) => Math.sqrt(a * a + b * b + c * c);
const [mode] = process.argv.slice(2);
if (mode === 'dump') dump(); else if (mode === 'cmp') cmp(); else { console.log('usage: dump <tree> <key/id[/seed]> <out.bin> [k=v ...] | cmp <ref.bin> <cand.bin>'); process.exit(2); }

function dump() {
  const [, tree, cs, outF, ...kv] = process.argv.slice(2);
  const [key, id, seedS] = cs.split('/'), seed = +(seedS || 0), extra = {};
  for (const s of kv) { const [k, v] = s.split('='); extra[k] = v === 'true' ? true : v === 'false' ? false : isNaN(+v) ? v : +v; }
  const L = require(path.join(tree, 'flyDiy', 'tools', '_treecrash_lib.js')), C = L.core(), mk0 = C.makeSim;
  C.makeSim = function (def) { Object.assign(def.params, extra); return mk0.apply(this, arguments); };
  const steps = []; let armPrev = 0, meta = null;
  const readFull = (sim, f) => {
    const D = sim.damage(), armed = (D.armedN || 0) - armPrev; armPrev = D.armedN || 0;
    const nb = sim.beams.length, num = new Float64Array(nb * (NF + 1));
    for (let i = 0; i < nb; i++) { const b = sim.beams[i]; for (let j = 0; j < NF; j++) num[i * (NF + 1) + j] = +b[F[j]] || 0; num[i * (NF + 1) + NF] = (b.broken ? 4 : 0) | (b.yielded ? 2 : 0) | (b.kink ? 1 : 0); }
    if (!meta) meta = sim.beams.map(b => ({ a: b.a, b: b.b, mp: b.mp, fc0: b.fc0, fy0: b.fy0, cls: b.cls || b.kind || b.grp || '' }));
    steps.push({ f, armed, yields: D.yields || 0, breaks: D.breaks || 0, num, p: Float64Array.from(sim.p) });
  };
  // DV_TIME=1 (27 Dec, A0: judge by the step time): no dump, only each step's wall time (between two onFrame calls = the step) and its arm flag
  let tPrev = null, firstY = -1; const tms = [], tarm = [];
  const readTime = (sim, f) => { const t = process.hrtime.bigint(), D = sim.damage(), a = (D.armedN || 0) - armPrev; armPrev = D.armedN || 0;
    if (tPrev != null) { tms.push(Number(t - tPrev) / 1e6); tarm.push(a); } if (firstY < 0 && (D.yields || 0) + (D.breaks || 0) > 0) firstY = tms.length; tPrev = process.hrtime.bigint(); };
  const read = process.env.DV_TIME ? readTime : readFull;
  const t0 = Date.now(); let summary = {};
  if (id === 'nosein') {
    const o = { V: 50, sink: 10, pitch: 60, secs: 4 }, d0 = L.defOf(key, { cert: key === 'cub' }), def = Object.assign({}, d0, { params: Object.assign({}, d0.params, { damage: true }) });
    const { W } = L.flatWorld(0), sim = C.makeSim(def, W); sim.reset(0);
    const n = sim.n, p = sim.p, v = sim.v, [xA, , zR] = sim.axes(), c0 = sim.cgPos();
    const th = -o.pitch * Math.PI / 180, kk = zR, co = Math.cos(th), sn = Math.sin(th);
    for (let i = 0; i < n; i++) { const d = [p[i*3] - c0[0], p[i*3+1] - c0[1], p[i*3+2] - c0[2]], kd = kk[0]*d[0] + kk[1]*d[1] + kk[2]*d[2];
      const cr = [kk[1]*d[2] - kk[2]*d[1], kk[2]*d[0] - kk[0]*d[2], kk[0]*d[1] - kk[1]*d[0]]; for (let j = 0; j < 3; j++) p[i*3+j] = c0[j] + d[j] * co + cr[j] * sn + kk[j] * kd * (1 - co); }
    let yMin = Infinity; for (let i = 0; i < n; i++) yMin = Math.min(yMin, p[i*3+1] - def.nodes[i].r);
    const hl = Math.hypot(xA[0], xA[2]);
    for (let i = 0; i < n; i++) { p[i*3+1] += 0.3 - yMin; v[i*3] = -o.V * xA[0] / hl; v[i*3+1] = -o.sink; v[i*3+2] = -o.V * xA[2] / hl; }
    sim.ctl.thr = 0;
    for (let s = 1; s <= o.secs * 60; s++) { sim.step(1 / 60); read(sim, s); }
    const rest = +(process.env.DV_REST || 0); for (let s = o.secs * 60 + 1; s <= (o.secs + rest) * 60; s++) { sim.step(1 / 60); read(sim, s); }   // DV_REST=<s>: the wreck lying on after the crash (the CPU profile)
    const D = sim.damage(); summary = { hash: L.stateHash(sim), broken: D.breaks, yields: D.yields };
  } else if (id === 'land') {
    // THE LANDING / DROP CASES (A0 27 Dec: "the user's case: a hard landing, then flying on"), the worker's ws681-2 timing scenarios as
    // its table states them: <key> = c172 (builds/cessna172r_2026-11-08.json, Vso 21.84, sink 4.5) | cub (cub_2026-09-20.json, Vso 14.38,
    // sink 4.25) | dc3 (candidates/dc3_2026-10.json, Vso 30.67, sink 4.25); <seed> = a (sink at Vso forward) | b (7 m/s down, 18 forward) |
    // c (flat drop 7 m/s, no forward speed; the cub: a 1.5 m drop). Level as reset() stands it, lowest point 0.3 m up (c cub: 1.5 m),
    // throttle 0, flat world, damage on, no certificate; 61 s flown. (The worker's own ws.js stayed in its scratch: same scenarios, my code.)
    const CARDS = { c172: ['builds/cessna172r_2026-11-08.json', 21.84, 4.5], cub: ['builds/cub_2026-09-20.json', 14.38, 4.25], dc3: ['builds/candidates/dc3_2026-10.json', 30.67, 4.25] };
    const [card, vso, sink] = CARDS[key], sc = seedS || 'a';
    const j = JSON.parse(fs.readFileSync(path.join(tree, 'flyDiy', card), 'utf8')), spec = C.genMigrateSpec ? C.genMigrateSpec(j.spec || j) : (j.spec || j);
    const d0 = C.buildGen(spec), def = Object.assign({}, d0, { params: Object.assign({}, d0.params, { damage: true }) });
    const { W } = L.flatWorld(0), sim = C.makeSim(def, W); sim.reset(0);
    const n = sim.n, p = sim.p, v = sim.v, [xA] = sim.axes(), hl = Math.hypot(xA[0], xA[2]);
    const up = sc === 'c' && key === 'cub' ? 1.5 : 0.3, fwd = sc === 'a' ? vso : sc === 'b' ? 18 : 0, down = sc === 'a' ? sink : sc === 'b' ? 7 : (key === 'cub' ? 0 : 7);
    let yMin = Infinity; for (let i = 0; i < n; i++) yMin = Math.min(yMin, p[i*3+1] - def.nodes[i].r);
    for (let i = 0; i < n; i++) { p[i*3+1] += up - yMin; v[i*3] = -fwd * xA[0] / hl; v[i*3+1] = -down; v[i*3+2] = -fwd * xA[2] / hl; }
    sim.ctl.thr = 0;
    for (let s = 1; s <= +(process.env.DV_LANDSECS || 61) * 60; s++) { sim.step(1 / 60); read(sim, s); }
    const D = sim.damage(), cg = sim.cgPos(), cv = sim.cgVel ? sim.cgVel() : [0, 0, 0];
    summary = { hash: L.stateHash(sim), scen: key + '/' + sc, broken: D.breaks, yields: D.yields, crashed: !!(sim.out && sim.out.crashed), V: +Math.hypot(cv[0], cv[1], cv[2]).toFixed(2), cgY: +cg[1].toFixed(2) };
  } else if (id === 'flex') {
    // GATE FLEX's soft-shell cantilever (test_flex.js: the matrix row `softShell cantilever` = GEN_DEFAULT, chord 1.6, fuselage
    // material softShell, bracing cantilever, span 13 m; statBend(def, 2000, 0): reset, trueBox, settle 180 steps, then 600 steps with
    // 2 kN spread over the outer stations (front/rear, mirrored) and taken down at the root, through sim.impulse). A0 27 Dec: the
    // spawn grace held off its first yields (39.4 % bend live, 5.8 % then) - the same rule WS-681 touches. <key> names the material.
    const mat = key && key !== '-' && C.GEN_MATERIALS[key] ? key : 'softShell';
    const sp = JSON.parse(JSON.stringify(C.GEN_DEFAULT)); sp.wings[0].chord = 1.6; sp.fuselage.material = mat; sp.bracing.type = 'cantilever'; sp.wings[0].span = 13;
    const def = C.buildGen(sp), sim = C.makeSim(def, null); sim.reset(0); sim.trueBox();
    const wf = [], wr = []; def.nodes.forEach((n, i) => { if (n.p[2] <= 0 || (n.plane || 0) !== 0) return; if (n.tag === 'WF') wf.push(i); if (n.tag === 'WR') wr.push(i); });
    wf.sort((a, b) => def.nodes[a].p[2] - def.nodes[b].p[2]);
    const st = wf.map(f => { const z = def.nodes[f].p[2]; let best = -1, bd = Infinity; for (const r of wr) { const d = Math.abs(def.nodes[r].p[2] - z); if (d < bd) { bd = d; best = r; } } return { f, r: best }; }).filter(s => s.r >= 0);
    const mir = i => { const n = def.nodes[i]; let best = -1, bd = Infinity; def.nodes.forEach((o, j) => { if (o.tag !== n.tag || o.p[2] >= 0 || (o.plane || 0) !== (n.plane || 0)) return;
      const d = Math.abs(o.p[2] + n.p[2]) + Math.abs(o.p[0] - n.p[0]) + Math.abs(o.p[1] - n.p[1]); if (d < bd) { bd = d; best = j; } }); return best; };
    const load = 2000, root = st[0], tip = st[st.length - 1], outer = st.slice(1), per = load / (2 * outer.length), pts = [];
    for (const s of outer) for (const i of [s.f, s.r]) pts.push([i, per / 2], [mir(i), per / 2]);
    for (const i of [root.f, root.r]) pts.push([i, -load / 2], [mir(i), -load / 2]);
    if (pts.some(q => q[0] < 0)) throw new Error('flex: a station has no mirror');
    const rise = () => sim.p[tip.f * 3 + 1] - sim.p[root.f * 3 + 1], dt = 1 / 60;
    let k = 0; for (let s = 0; s < 180; s++) { sim.step(dt); read(sim, ++k); }
    const b0 = rise();
    for (let s = 0; s < 600; s++) { for (const [i, f] of pts) sim.impulse(i, 0, f * dt, 0); sim.step(dt); read(sim, ++k); }
    const D = sim.damage(); summary = { hash: L.stateHash(sim), material: mat, bendPct: +(100 * (rise() - b0) / def.nodes[tip.f].p[2]).toFixed(2), broken: D.breaks, yields: D.yields, damageOn: !!def.params.damage };
  } else {
    const r = L.member(key, id, seed, { onFrame: read });
    summary = { hash: r.hash, broken: r.broken, work: r.work, pieces: r.pieces };
  }
  // the dump: one JSON head line, then the steps' arrays (num then p) back to back as float64
  const head = { key, id, seed, extra, core: process.env.FLYDIY_CORE || path.join(tree, 'flyDiy', 'tools', 'flight_core.js'), ms: Date.now() - t0, summary, meta,
    steps: steps.map(s => ({ f: s.f, armed: s.armed, yields: s.yields, breaks: s.breaks, nn: s.num.length, np: s.p.length })) };
  if (process.env.DV_TIME) { const med = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? +b[b.length >> 1].toFixed(3) : null; }, after = firstY < 0 ? [] : tms.slice(firstY);
    console.log('TIME ' + JSON.stringify({ case: cs, extra, steps: tms.length, totalMs: +tms.reduce((x, y) => x + y, 0).toFixed(1), medAll: med(tms), medAfter: med(after), afterN: after.length, armed: tarm.reduce((x, y) => x + y, 0), summary })); return; }
  const bufs = [Buffer.from(JSON.stringify(head) + '\n')]; for (const s of steps) { bufs.push(Buffer.from(s.num.buffer)); bufs.push(Buffer.from(s.p.buffer)); }
  fs.writeFileSync(outF, Buffer.concat(bufs));
  console.log('DUMP ' + JSON.stringify({ out: outF, steps: steps.length, ms: head.ms, armed: steps.reduce((a, s) => a + s.armed, 0), summary }));
}

function load(f) {
  const B = fs.readFileSync(f), nl = B.indexOf(10), head = JSON.parse(B.slice(0, nl).toString()); let off = nl + 1;
  const ab = new ArrayBuffer(B.length - off); new Uint8Array(ab).set(B.subarray(off)); off = 0;
  for (const s of head.steps) { s.num = new Float64Array(ab, off, s.nn); off += s.nn * 8; s.p = new Float64Array(ab, off, s.np); off += s.np * 8; }
  return head;
}
function cmp() {
  const [, rf, cf] = process.argv.slice(2), R = load(rf), K = load(cf), meta = R.meta, W = NF + 1;
  const ratio = (s, i) => { const m = meta[i], a3 = m.a * 3, b3 = m.b * 3, p = s.p, L0 = s.num[i * W], dk = s.num[i * W + 3], fyM = s.num[i * W + 5], k = s.num[i * W + 6];
    const Fs = k * (hyp(p[b3] - p[a3], p[b3 + 1] - p[a3 + 1], p[b3 + 2] - p[a3 + 2]) - L0), fk = dk > 1e-6 ? m.mp / dk : Infinity, FY = Math.min(fyM, fk), FC = Math.min(m.fc0, fk);
    return { st: s.num[i * W + NF], Fs: +Fs.toFixed(1), FY: +FY.toFixed(1), FC: +FC.toFixed(1), r: +(Fs >= 0 ? Fs / (FY || 1e-30) : -Fs / (FC || 1e-30)).toFixed(4), fyM: +fyM.toFixed(1), fy0: m.fy0, hardened: fyM !== m.fy0, dk: +dk.toExponential(3) }; };
  const top = s => { let t = null; for (let i = 0; i < meta.length; i++) { if (s.num[i * W + NF] & 4) continue; const q = ratio(s, i); if (!t || q.r > t.r) t = { bi: i, cls: meta[i].cls, r: q.r }; } return t; };
  const n = Math.min(R.steps.length, K.steps.length);
  let fd = -1;
  for (let s = 0; s < n && fd < 0; s++) { const a = R.steps[s], b = K.steps[s];
    if (a.num.length !== b.num.length) { fd = s; break; }
    for (let i = 0; i < a.num.length; i++) if (a.num[i] !== b.num[i]) { fd = s; break; }
    if (fd < 0) for (let i = 0; i < a.p.length; i++) if (a.p[i] !== b.p[i]) { fd = s; break; } }
  const sumArm = H => H.steps.reduce((x, s) => x + s.armed, 0);
  const out = { ref: { file: rf, extra: R.extra, core: R.core, summary: R.summary, armed: sumArm(R), ms: R.ms }, cand: { file: cf, extra: K.extra, core: K.core, summary: K.summary, armed: sumArm(K), ms: K.ms },
    steps: n, lengthsDiffer: R.steps.length !== K.steps.length, verdict: fd < 0 && R.steps.length === K.steps.length && R.summary.hash === K.summary.hash ? 'IDENTICAL' : 'DIFFERS', firstDiff: fd };
  if (fd >= 0) {
    const a = R.steps[fd], b = K.steps[fd], pv = Math.max(0, fd - 1);
    let posOnly = true; for (let i = 0; i < a.num.length; i++) if (a.num[i] !== b.num[i]) { posOnly = false; break; }
    let dMax = 0; for (let i = 0; i < a.p.length; i++) dMax = Math.max(dMax, Math.abs(a.p[i] - b.p[i]));
    out.at = { step: a.f, positionsOnly: posOnly, maxPosDiff: dMax, yields: [a.yields, b.yields], breaks: [a.breaks, b.breaks] };
    out.before = []; for (let s = Math.max(0, fd - 8); s <= fd; s++) out.before.push({ step: R.steps[s].f, armed: [R.steps[s].armed, K.steps[s].armed], yields: [R.steps[s].yields, K.steps[s].yields], top: [top(R.steps[s]), top(K.steps[s])] });
    out.members = [];
    for (let i = 0; i < meta.length && out.members.length < 12; i++) { let d = false; for (let j = 0; j < W && !d; j++) if (a.num[i * W + j] !== b.num[i * W + j]) d = true;
      if (d) out.members.push({ bi: i, cls: meta[i].cls, fields: F.concat(['state']).filter((_, j) => a.num[i * W + j] !== b.num[i * W + j]), ref: ratio(a, i), cand: ratio(b, i), refBefore: ratio(R.steps[pv], i), candBefore: ratio(K.steps[pv], i) }); }
    out.overHalfBefore = []; for (let i = 0; i < meta.length; i++) { if (R.steps[pv].num[i * W + NF] & 4) continue; const q = ratio(R.steps[pv], i); if (q.r > 0.4) out.overHalfBefore.push({ bi: i, cls: meta[i].cls, r: q.r, hardened: q.hardened, st: q.st }); }
    out.overHalfBefore.sort((x, y) => y.r - x.r); out.overHalfBefore = out.overHalfBefore.slice(0, 10);
  }
  console.log((out.verdict === 'IDENTICAL' ? 'IDENTICAL' : 'DIFFERS at step ' + (out.at ? out.at.step : '?')) + '  armed ref ' + out.ref.armed + ' / cand ' + out.cand.armed + '  ms ' + out.ref.ms + ' / ' + out.cand.ms);
  console.log('RESULT ' + JSON.stringify(out));
}
