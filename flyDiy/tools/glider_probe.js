// GLIDERS (WS-524) repro probe: the game's own glider files (the plane list's, through _load_build's game chain), each
// launch the page offers, the pilot to the Glider Field (w23). Mirrors app.js towTick / pushTick / winch and GATE TOW / WINCH.
// node tools/glider_probe.js <ls4|archae> <cartow|winch|push|self> [to=w23] [--T=900] [--trace] [--build=<file.json>] [--sizemap=<file.json>] [--rule=<key>=<v>,..] [--watch=<beam,..>@<t0>] [--beams=<i,..>] [--watch-dt=<s>]
'use strict';
const path = require('path'), fs = require('fs');
const ROOT = path.join(__dirname, '..'), T = __dirname;
const C = require(path.join(T, 'flight_core.js')), IN = require(path.join(T, 'island_node.js')), LB = require(path.join(T, '_load_build.js'));
const V = require(path.join(ROOT, 'src/vehicle/vehicle.js')), Dr = require(path.join(ROOT, 'src/vehicle/vehicle_drive.js'));
const VI = require(path.join(ROOT, 'src/vehicle/vehicle_island.js')), TW = require(path.join(ROOT, 'src/vehicle/tow.js')), WI = require(path.join(ROOT, 'src/vehicle/winch.js'));
const [plane, mode, toId0] = process.argv.slice(2).filter(a => !a.startsWith('--'));
const arg = k => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.split('=')[1] : null; };
const TRACE = process.argv.includes('--trace'), TRACE_DT = Math.max(1 / 60, +(arg('dt') || 5)), TMAX = +(arg('T') || 900), toId = toId0 || 'w23';
const FILES = { ls4: 'builds/candidates/ls4_2026-11.json', archae: 'builds/archaeopteryx_2026-11-10.json' };
const f = (x, n = 1) => (x == null || !isFinite(x)) ? '-' : (+x).toFixed(n);

const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
const aero = id => W.aerodromes.find(a => a.id === id);
const aH = aero('HOME'), aTo = aero(toId);
// (where on a strip: along / across its own axis - the world's hdg is radians from +x toward +z; * Deform asked whether the LS4's
//  02/20 roll-out was on the centre line)
const onStrip = p => { const a = W.aerodromes.map(q => ({ q, d: Math.hypot(p[0] - q.x, p[2] - q.z) })).sort((u, v) => u.d - v.d)[0].q, ux = Math.cos(+a.hdg || 0), uz = Math.sin(+a.hdg || 0), rx = p[0] - a.x, rz = p[2] - a.z;
  return a.id + ' along ' + (rx * ux + rz * uz).toFixed(1) + ' m, across ' + (-rx * uz + rz * ux).toFixed(1) + ' m (half-width ' + ((+a.wid || 0) / 2).toFixed(1) + ')'; };
if (!aTo) throw new Error('no aerodrome ' + toId + ' in the jolene world');
// (--cage=key:value[,..] and --nolw are applied to the FILE's cage BEFORE the load chain's join - after it, the joined spec
//  had already taken the card's rows: the 1.17 m trials flew 0.95 m, gliders-prop1)
// (--build=<file.json> (* Planes 24 Dec, an option table of the Archaeopteryx's margin fixes): the card flown is that file -
//  a build file, absolute or under flyDiy/ - in place of FILES[plane]; <plane> still picks the launch's kit. A sized map cut on the
//  card then fails its frame check (the design is in the signature): --sizemap-force flies it marked, the matched count says
//  whether the node numbering held)
const CARD = arg('build') ? (path.isAbsolute(arg('build')) ? arg('build') : path.join(ROOT, arg('build'))) : path.join(ROOT, FILES[plane]);
const RAW = JSON.parse(fs.readFileSync(CARD, 'utf8')), RS = RAW.spec || RAW;
if (arg('build')) console.log('BUILD ' + arg('build') + ' (in place of ' + FILES[plane] + ')');
if (arg('cage')) { RS.cage = Object.assign({}, RS.cage); for (const kv of arg('cage').split(',')) { const [k, v] = kv.split(':'); RS.cage[k] = +v; } }
if (process.argv.includes('--nolw')) RS.cage = Object.assign({}, RS.cage, { s2LaunchWheel: 0 });
// (--preset=<engine page name>: the Engine model tile's own write before the build - the load chain's 'engPreset:' door)
if (arg('preset')) RAW.afters = ['engPreset:' + arg('preset')];
const lb = LB.loadBuild(RAW);
// (A4 isolation: --hook=N overrides the card's tow hook row, 0 none / 1 nose / 2 CG, the line force row cleared with it; --noline: the lineup and the hands, no line and no car)
if (arg('hook') != null) { const hk = +arg('hook'); lb.spec.gear = Object.assign({}, lb.spec.gear); delete lb.spec.gear.towLineDaN; if (hk > 0) lb.spec.gear.towHook = ['nose', 'cg'][hk - 1]; else delete lb.spec.gear.towHook; if (lb.spec.cage) { lb.spec.cage = Object.assign({}, lb.spec.cage, { towHook: hk, towLine: 0 }); } console.log('OVERRIDE towHook ' + hk + ' (line force row cleared)'); }
const NOLINE = process.argv.includes('--noline');
// (--cage=key:value[,key:value]: a cage row overridden for the run - the propeller's diameter trials, A0 23 Dec)

// (--nolw: the launch wheel's row off - the skid alone, the maker's hard-surface take-off; A0 23 Dec: the run on concrete and on grass + wheel)
if (process.argv.includes('--nolw') && lb.spec.gear) { lb.spec.gear = Object.assign({}, lb.spec.gear); delete lb.spec.gear.launchWheel; }
console.log('SPEC engines ' + JSON.stringify(lb.spec.engines) + ' prop ' + JSON.stringify(lb.spec.prop || null) + ' cage engPreset ' + (lb.spec.cage && lb.spec.cage.engPreset) + ' engModel ' + (lb.spec.cage && lb.spec.cage.engModel) + ' cw_propD ' + (lb.spec.cage && lb.spec.cage.cw_propD));
// --rule=<key>=<value>[,..] (* Deform 23 Dec: GEN_RULES rows for a trial, e.g. tailRootFrame=1 - WS-536's tail frame) set
// before the def is built; a key the core's GEN_RULES does not carry refuses the flight
if (arg('rule')) { const GR = C.GEN_RULES; if (!GR) { console.error('--rule: this core exports no GEN_RULES'); process.exit(2); }
  for (const kv of arg('rule').split(',')) { const [k, v] = kv.split('='); if (!(k in GR)) { console.error('--rule: GEN_RULES has no ' + k); process.exit(2); } const was = GR[k]; GR[k] = isNaN(+v) ? v : +v; console.log('RULE ' + k + ' ' + JSON.stringify(was) + ' -> ' + JSON.stringify(GR[k])); } }
// --sizemap=<file.json> (* Deform 23 Dec): a sized member map ({'a,b': r}) set by the core's genSizeMapSet BEFORE the def is
// built - a trial flight of Deform's sizing pass (the core must carry genSizeMapSet: deform-sizing-wip and on)
if (arg('sizemap')) { if (typeof C.genSizeMapSet !== 'function') { console.error('--sizemap: this core has no genSizeMapSet (build on deform-sizing-wip or later)'); process.exit(2); }
  const SM0 = JSON.parse(fs.readFileSync(arg('sizemap'), 'utf8')), SM = SM0.map || SM0;   // (a bare map, or spec.sizing's { v, of, map, kg })
  global.__SIZEHITS = new Set();
  const r = C.genSizeMapSet(new Proxy(SM, { get: (t, k) => { if (typeof k === 'string' && Object.prototype.hasOwnProperty.call(t, k)) global.__SIZEHITS.add(k); return t[k]; } }));
  // (the proxy: the members the frame looked up AND found - the map's matched count, printed after the build)
  console.log('SIZEMAP ' + arg('sizemap') + ': ' + Object.keys(SM).length + ' entries set' + (r != null ? ' (' + JSON.stringify(r).slice(0, 120) + ')' : '')); }
const SPEC_IN = C.genMigrateSpec(lb.spec);
const def = C.buildGen(SPEC_IN);
// --beams=<i,..> (* Deform 24 Dec: the members' ends, class, material and seam - the skid wires' question) printed after the build
if (arg('beams')) for (const s of String(arg('beams')).split(',')) { const i = +s, bm = def.beams[i]; if (!bm) { console.log('BEAM ' + s + ' none (the build has ' + def.beams.length + ')'); continue; }
  const A = bm.a ?? bm[0], B = bm.b ?? bm[1], na = def.nodes[A], nb = def.nodes[B], P = n => n && n.p ? n.p.map(v => +v.toFixed(3)) : null;
  console.log('BEAM ' + i + ' ' + A + ' ' + (na && na.tag) + ' ' + JSON.stringify(P(na)) + ' - ' + B + ' ' + (nb && nb.tag) + ' ' + JSON.stringify(P(nb)) + ' cls ' + bm.cls + ' mat ' + (bm.mat || '-') + ' seam ' + (bm.seam || '-') + ' L ' + (+(bm.L || 0)).toFixed(3) + ' k ' + Math.round(bm.k || 0)); }
// THE MAP'S FRAME (* Deform 23 Dec: a map is keyed by node INDEX pairs - on a card that numbers its nodes differently the
// matched keys land on OTHER members, silently; gliders-size1's LS4 took +42 kg so): the map's signature 'of' (spec.sizing's,
// tools/size_cards.js) against genSizeSig over THIS build's members with the map undone - a mismatch refuses the flight
// (--sizemap-force flies it anyway, marked); a bare map without 'of' flies UNCHECKED, said so
if (global.__SIZEHITS) { const SZ0 = JSON.parse(fs.readFileSync(arg('sizemap'), 'utf8')), mapOnly = SZ0.map || SZ0;
  // (GEN_SIZE_V 2, * Deform 23 Dec: the signature names the DESIGN - the raw spec handed to buildGen, less paint, wear, '_'
  // keys and the sizing - plus the frame's topology and the rating; the map is no argument. A v1 core named the sized
  // sections, so a sized build refused its own map: a core under v2 is UNCHECKED, never refused. Deform's cutter hands
  // loadBuild's spec, the probe the migrated one: either matching is the same design)
  const SV = C.GEN_SIZE_V | 0;
  if (SZ0.of && typeof C.genSizeSig === 'function' && SV < 2) console.log('SIZEMAP frame UNCHECKED: this core signs v' + SV + ' (sections, a sized build refuses its own map) - v2 needed');
  else if (SZ0.of && typeof C.genSizeSig === 'function') { const cat = def.spec && def.spec.category, sigM = C.genSizeSig(def.beams, SPEC_IN, cat), sigL = C.genSizeSig(def.beams, lb.spec, cat), sig = sigL === SZ0.of ? sigL : sigM;
    if (sig !== SZ0.of) { console.log('SIZEMAP FRAME MISMATCH: the map was cut on ' + SZ0.of + ', this build is ' + sig + (process.argv.includes('--sizemap-force') ? ' - flown anyway (--sizemap-force)' : ' - refused (a map keyed by node index lands on other members on another frame; --sizemap-force to fly it marked)')); if (!process.argv.includes('--sizemap-force')) process.exit(3); }
    else console.log('SIZEMAP frame checked: ' + sig + ' (v' + SV + ', rating ' + (SZ0.rating || '?') + ', on ' + (sig === sigM ? 'the migrated spec' : 'the loaded spec') + ')'); }
  else console.log('SIZEMAP frame UNCHECKED: ' + (SZ0.of ? 'this core has no genSizeSig' : 'the map carries no signature (of) - its keys may land on other members if the card numbers its nodes differently'));
}
if (global.__SIZEHITS) { const SZ1 = JSON.parse(fs.readFileSync(arg('sizemap'), 'utf8')), SMk = Object.keys(SZ1.map || SZ1); const miss = SMk.filter(k => !global.__SIZEHITS.has(k)); console.log('SIZEMAP matched ' + global.__SIZEHITS.size + ' of ' + SMk.length + (miss.length ? ' - not found: ' + miss.slice(0, 20).join(' ') : '')); }
console.log('DEF powerplant ' + (def.params && def.params.powerplant) + ' spec.prop ' + JSON.stringify(def.spec && def.spec.prop ? { pitch: def.spec.prop.pitch, pitchUsed: def.spec.prop.pitchUsed, D: def.spec.prop.D, powerW: def.spec.prop.powerW } : null));
// (the build's certificate attached as the game does - app.js certKick / bench_worker 'cert': without it every member broke at its
//  bare material cap, beam 46's compression 0.35 kN against 0.61-0.78 certified - * Deform, 23 Dec; --nocert the old way)
if (!process.argv.includes('--nocert') && typeof C.genCertAttach === 'function') { const t0c = Date.now(); const CC = C.genCertAttach(def); console.log('CERT ' + (CC ? 'attached, limit ' + (+CC.limit).toFixed(2) + ' g, ult ' + (+CC.ult).toFixed(2) + ' g, ' + (Date.now() - t0c) + ' ms' : 'none')); }
// (--propfx=torque:0,gyro:0,pfactor:0,swirl:0: the propeller's four moments switched off one by one (30_solver PAR.propFx) - which
//  of them feeds the Archaeopteryx's 9 Hz tail ringing under power, gliders-watch2)
// (--thrlpa=<a>: PAR.thrLPa, a scratch solver switch on claude/gliders-scratch-xaft only - the thrust lines on a low-passed axis)
if (arg('thrlpa') && C.PAR) { C.PAR.thrLPa = +arg('thrlpa'); console.log('THRLPA ' + C.PAR.thrLPa); }
if (arg('propfx') && C.PAR) { C.PAR.propFx = Object.assign({}, C.PAR.propFx || {}); for (const kv of arg('propfx').split(',')) { const [k, v] = kv.split(':'); C.PAR.propFx[k] = +v; } console.log('PROPFX ' + JSON.stringify(C.PAR.propFx)); }
// (--attAft=<station>: the body frame's aft reference off that station's box ring (refs.attAft, WS-068's rigid read) instead of the
//  tail post - a hung pod has none (61_gen_frame WS-134); * Deform's suspect for the 9 Hz ringing: the thrust line and the AP
//  turn with a wagging tail post. --attAft=list prints the stations)
if (arg('attAft')) { const st = {}; def.nodes.forEach((n, i) => { const m = /^(S\d+)(BL|BR|TL|TR)$/.exec(n.tag || ''); if (m) (st[m[1]] = st[m[1]] || {})[m[2]] = i; });
  console.log('STATIONS ' + Object.entries(st).map(([k, v]) => k + '@' + (def.nodes[v.BL] ? def.nodes[v.BL].p[0].toFixed(2) : '?')).join(' '));
  const S0 = st[arg('attAft')]; if (S0 && S0.BL != null && S0.BR != null && S0.TL != null && S0.TR != null) { def.refs.attAft = [S0.BL, S0.BR, S0.TL, S0.TR]; console.log('ATTAFT ' + arg('attAft') + ' ' + JSON.stringify(def.refs.attAft)); } }
const sim = C.makeSim(def, W); sim.reset(0);
const sheet = C.machineSheet(def);
{ const PRp = def.params && def.params.prop, Sp = def.spec && def.spec.prop, Tv = v => PRp ? Math.max(0, PRp.Tstatic - PRp.kV2 * v * v) : 0;
  console.log('PROP ' + (Sp ? (Sp.pitchUsed || Sp.pitch) + ' D ' + f(Sp.D, 2) + ' P ' + f((Sp.powerW || 0) / 1000) + ' kW' : '-') + (PRp ? ': Tstatic ' + f(PRp.Tstatic, 0) + ' N, kV2 ' + f(PRp.kV2, 4) + (PRp.V1 ? ' V1 ' + f(PRp.V1) : '') + '; T at 10 / 15 / 20.8 m/s ' + [10, 15, 20.83].map(v => f(Tv(v), 0)).join(' / ') + ' N' : '') + (Sp && Sp.maker ? ' (maker: law ' + f(Sp.maker.Tlaw, 0) + ', momentum ' + f(Sp.maker.Tmom, 0) + ')' : '') + '; launch wheel ' + (def.params && def.params.launchWheel ? 'fitted' : 'none')); }
// (the user 22 Dec on the LS4's tow: 'a far too high AoA'): the WING's angle of attack (the body's + the wing's incidence) against its stall
const PW = def.params && def.params.polarWing, INC = ((def.spec.wing && def.spec.wing.incidence) || 0) * Math.PI / 180, A_ST = PW ? PW.aStall : null;
const aW = () => (sim.out.alpha || 0) + INC;
console.log('WING stall AoA ' + (A_ST != null ? (A_ST * 57.3).toFixed(1) : '-') + ' deg (incidence ' + (INC * 57.3).toFixed(1) + ' deg), Vs ' + (sheet.Vs || 0).toFixed(1) + ' m/s');
console.log('PLANE ' + plane + ' ' + (arg('build') || FILES[plane]) + ' mass ' + f(sim.totalM, 0) + ' kg, Vs ' + f(sheet.Vs) + ' m/s, engines ' + (sim.eng ? sim.eng.length : 0) + ', damage ' + (sim.damage ? 'on' : 'n/a') + '; to ' + toId + ' ' + aTo.name + ' (' + aTo.len + ' m ' + (aTo.surf || '') + ', elev ' + f(aTo.elev, 0) + ')');

// the place and the direction (as the page: placeAtLineup on the start field)
function lineUp(a, x, z, hdg) { sim.reset(0); C.placeAtLineup(sim, a, { x, z, hdg }, W, def.refs); for (let i = 0; i < 120; i++) sim.step(1 / 60); if (typeof watchRest === "function") watchRest(); yldRest(); tkuRest(); }
const FRZ = arg('freeze') ? arg('freeze').split('-').map(Number) : null, THR = arg('thr') ? arg('thr').split('@').map(Number) : null;
const WATCH = arg('watch') ? (() => { const [bs, t0] = arg('watch').split('@'); return { b: bs.split(',').map(Number), t0: +t0 || 0, L0: {}, ev: arg('watch-dt') ? Math.max(1, Math.round(+arg('watch-dt') * 60)) : 0 }; })() : null;
// (--watch-dt=<s>: the W lines every s seconds in place of every frame, * Deform 24 Dec)
// (--yields=<n>: which members yield, * Deform 23 Dec - the solver counts yields but names none: each frame every member's
//  elastic force k (L - L_lineup) against its live cap (damageCaps FY tension / FC compression); a member at >= 0.98 of its cap
//  counts a frame, and a frame in which DMG.yields grew counts for every member >= 0.90 of its cap; the top n at the end)
const YLD = arg('yields') ? { n: +arg('yields') || 15, L0: null, at: null, inY: null, pk: null, pkF: null, y0: 0 } : null;
const yldRest = () => { if (!YLD) return; const B = def.beams, n = B.length; YLD.L0 = new Float64Array(n); YLD.at = new Int32Array(n); YLD.inY = new Int32Array(n); YLD.pk = new Float64Array(n); YLD.pkF = new Float64Array(n); YLD.t98 = new Float64Array(n).fill(-1); YLD.tY = new Float64Array(n).fill(-1);
  for (let i = 0; i < n; i++) { const A = B[i].a ?? B[i][0], Bb = B[i].b ?? B[i][1]; YLD.L0[i] = Math.hypot(sim.p[A*3]-sim.p[Bb*3], sim.p[A*3+1]-sim.p[Bb*3+1], sim.p[A*3+2]-sim.p[Bb*3+2]); } YLD.y0 = (sim.damage && sim.damage().yields) || 0; };
const yldTick = (t) => { if (!YLD || !YLD.L0 || !sim.damageCaps) return; const cp = sim.damageCaps(), B = def.beams, y = (sim.damage && sim.damage().yields) || 0, grew = y > YLD.y0; YLD.y0 = y;
  for (let i = 0; i < B.length; i++) { const A = B[i].a ?? B[i][0], Bb = B[i].b ?? B[i][1], L = Math.hypot(sim.p[A*3]-sim.p[Bb*3], sim.p[A*3+1]-sim.p[Bb*3+1], sim.p[A*3+2]-sim.p[Bb*3+2]), F = (B[i].k || 0) * (L - YLD.L0[i]);
    const cap = F > 0 ? (cp.FY ? cp.FY[i] : Infinity) : (cp.FC ? cp.FC[i] : Infinity); if (!(cap > 0) || !isFinite(cap)) continue; const r = Math.abs(F) / cap;
    if (r > YLD.pk[i]) { YLD.pk[i] = r; YLD.pkF[i] = F; } if (r >= 0.98) { YLD.at[i]++; if (YLD.t98[i] < 0) YLD.t98[i] = t; } if (grew && r >= 0.90) { YLD.inY[i]++; if (YLD.tY[i] < 0) YLD.tY[i] = t; } } };
// (the onsets, * Deform 24 Dec: t98 = the first frame at >= 0.98 of the cap, tY = the first frame a new yield came with the member
//  at >= 0.90 - printed on the Y and W rows as 'first cap t / first yield t'; -1 = never)
// (--takeup[=<dt>]: the ground roll, finely (* Deform 23 Dec, TOW TAKEUP's 4.4 -> 6.6 deg with the stab tie): every dt
//  (default 0.1 s) to the lift-off - bank and pitch to 0.1 deg, the line, the roll rate, each wingtip's height above the
//  ground (the nodes farthest left / right at the lineup) - and the gate's own read at the end: the worst |bank| and the
//  nose's dip under its rest while V < 10 m/s (_tow_check.js TAKEUP), the lift-off)
const TKU = process.argv.some(a => a === '--takeup' || a.startsWith('--takeup=')) ? { dt: +(arg('takeup') || 0.1) || 0.1, tips: null, bank: 0, down: 0, p0: null, done: false } : null;
const tkuRest = () => { if (!TKU) return; const zR = sim.axes()[2], c = sim.cgPos(); let lo = Infinity, hi = -Infinity, iL = -1, iR = -1;
  for (let i = 0; i < sim.n; i++) { const sx = (sim.p[i*3]-c[0])*zR[0] + (sim.p[i*3+1]-c[1])*zR[1] + (sim.p[i*3+2]-c[2])*zR[2]; if (sx < lo) { lo = sx; iL = i; } if (sx > hi) { hi = sx; iR = i; } } TKU.tips = [iL, iR]; };
const tkuTick = (t, Vg, fr) => { if (!TKU || TKU.done || !TKU.tips) return; const xR = sim.axes()[0], zR = sim.axes()[2], pi = -Math.asin(Math.max(-1, Math.min(1, xR[1]))) * 57.3, bk = Math.asin(Math.max(-1, Math.min(1, zR[1]))) * 57.3;
  if (TKU.p0 == null) TKU.p0 = pi; const base = Math.min(TKU.p0, 0); if (Vg < 10) { TKU.bank = Math.max(TKU.bank, Math.abs(bk)); TKU.down = Math.max(TKU.down, base - pi); }
  if (fr % Math.max(1, Math.round(TKU.dt * 60)) === 0) { const th = i => sim.p[i*3+1] - W.terrainH(sim.p[i*3], sim.p[i*3+2]);
    console.log('TK ' + f(t, 2) + ' V ' + f(Vg, 2) + ' bank ' + f(bk, 1) + ' pitch ' + f(pi, 1) + ' roll ' + f(TKU.bPrev == null ? 0 : (bk - TKU.bPrev) / (t - TKU.tPrev || 1), 1) + ' deg/s line ' + (line ? (line.on ? f((line.T || 0) / 1000, 3) : 'off') : '-') + ' kN tipL ' + f(th(TKU.tips[0]), 3) + ' tipR ' + f(th(TKU.tips[1]), 3) + ' m' + (start ? (() => { const c = sim.cgPos(), ux = Math.cos(+start.hdg || 0), uz = Math.sin(+start.hdg || 0), rx = c[0] - start.x, rz = c[2] - start.z, fw = sim.axes()[0], hd = Math.atan2(-fw[2], -fw[0]); let dh = (hd - Math.atan2(uz, ux)) * 57.3; dh = ((dh % 360) + 540) % 360 - 180; return ' along ' + f(rx * ux + rz * uz, 1) + ' across ' + f(-rx * uz + rz * ux, 2) + ' (' + start.id + ') nose ' + f(dh, 1) + ' deg off its axis dr ' + f(sim.ctl.dr || 0, 2); })() : '')); TKU.bPrev = bk; TKU.tPrev = t; }
  if (!sim.wheelsOnGround() && t > 1) { TKU.done = true; console.log('TAKEUP (the gate\'s read, V < 10 m/s): worst bank ' + f(TKU.bank, 2) + ' deg, nose ' + f(TKU.down, 2) + ' deg under its rest (' + f(TKU.p0, 1) + '); lift-off ' + f(t, 2) + ' s at ' + f(Vg, 2) + ' m/s'); } };
// (THE LINE'S PEAK, * Deform 23 Dec - the certificate's launch-hook cases checked against flown numbers: on a tow or a winch,
//  the tension's peak and where it pulled - its angle under the body's forward axis (+ = below it, in the plane of symmetry),
//  sideways (+ = to the right), and above the horizon - with V, the height and the time; printed at the end as LINEPEAK, and
//  the same for each launch phase: on the ground / under 10 m / the climb)
const LPK = { hk: null, hw: null, end: null, pk: {}, set(h, w, e) { this.hk = h; this.hw = w; this.end = e; },
  tick(t, agl, Vg) { if (!line || !line.on || !this.hk || !(line.T > 0)) return; const ph = sim.wheelsOnGround() ? 'ground' : agl < 10 ? 'low' : 'climb', P = this.pk[ph];
    if (P && P.T >= line.T) return; const H = [0, 0, 0]; this.hk.forEach((i, k) => { const w = this.hw ? this.hw[k] : 1 / this.hk.length; H[0] += sim.p[i*3] * w; H[1] += sim.p[i*3+1] * w; H[2] += sim.p[i*3+2] * w; });
    const E = this.end(), d = [E[0]-H[0], E[1]-H[1], E[2]-H[2]], l = Math.hypot(...d) || 1, A = sim.axes(), fw = [-A[0][0], -A[0][1], -A[0][2]], up = A[1], rt = A[2];
    const a = (d[0]*fw[0]+d[1]*fw[1]+d[2]*fw[2]) / l, u = (d[0]*up[0]+d[1]*up[1]+d[2]*up[2]) / l, r = (d[0]*rt[0]+d[1]*rt[1]+d[2]*rt[2]) / l;
    this.pk[ph] = { T: line.T, t, agl, V: Vg, below: Math.atan2(-u, a) * 57.3, side: Math.atan2(r, Math.hypot(a, u)) * 57.3, horiz: Math.asin(Math.max(-1, Math.min(1, d[1] / l))) * 57.3, W: line.T / (sim.totalM * 9.81) }; },
  report() { const ks = Object.keys(this.pk); if (!ks.length) return; for (const k of ks) { const P = this.pk[k]; console.log('LINEPEAK ' + k.padEnd(6) + ' ' + f(P.T / 1000, 2) + ' kN (' + f(P.W, 2) + ' W) at t ' + f(P.t, 1) + ' s, V ' + f(P.V, 1) + ' m/s, h ' + f(P.agl, 1) + ' m; the line ' + f(P.below, 1) + ' deg under the forward axis, ' + f(P.side, 1) + ' deg to the right, ' + f(P.horiz, 1) + ' deg above the horizon'); } } };
const watchRest = () => { if (WATCH) for (const bi of WATCH.b) { const bm = def.beams[bi], A = bm.a ?? bm[0], B = bm.b ?? bm[1]; WATCH.L0[bi] = Math.hypot(sim.p[A*3]-sim.p[B*3], sim.p[A*3+1]-sim.p[B*3+1], sim.p[A*3+2]-sim.p[B*3+2]); } };
// (the machine sheet handed as pilot_trace and the page do: without it the glider's field choice took a 15:1 stand-in and
//  found the Glider Field out of reach - * Pilot, 23 Dec)
let shk = null;
const ap = C.makePilot(sim, def, W, { shakedown: () => shk || (shk = C.genShakedown(def, { corners: false })) });
let line = null, car = null, D = null, drv = null, hands = null, pushF = null, start = null, x0 = 0, z0 = 0;
const engOff = () => { if (sim.setEngine && sim.eng) for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'off' }); };
if (mode === 'self') {
  start = aTo; ap.setRoute(aTo, aTo);
  // the game's lineup pose (the pilot's own) on the Glider Field
  const lp = C.lineupPose ? C.lineupPose(aTo, W) : null;
  if (lp) lineUp(aTo, lp.x, lp.z, lp.hdg); else { const ux = Math.cos(aTo.hdg), uz = Math.sin(aTo.hdg); lineUp(aTo, aTo.x - ux * (aTo.len / 2 - 15), aTo.z - uz * (aTo.len / 2 - 15), aTo.hdg); }
  { const c0 = sim.cgPos(); x0 = c0[0]; z0 = c0[2]; }   // (the run measured from the lineup - it was from the world's origin)
} else if (mode === 'push') {
  const alt = aero('tw_ski'); start = alt;
  const ux = Math.cos(alt.hdg), uz = Math.sin(alt.hdg); x0 = alt.x + ux * (alt.len / 2 - 120); z0 = alt.z + uz * (alt.len / 2 - 120);
  lineUp(alt, x0, z0, alt.hdg + Math.PI); engOff();
  pushF = [-ux, -uz]; hands = TW.makeTowHands(sim, { ground: alt.elev, axis: { x: x0, z: z0, ux: -ux, uz: -uz }, vRot: sheet.Vs > 0 ? 1.15 * sheet.Vs : undefined }); ap.setRoute(alt, aTo);   // (app.js pushTick's, GLIDERS 23 Dec)
} else {
  start = aH;
  const G = Dr.vehRoadGraph(VI.vehIslandFromWorld(W, { siteOf: C.siteOf, fieldName: C.fieldName, town: null, from: [C.siteOf('HOME').stand.x, C.siteOf('HOME').stand.z] }).spec);
  const P0 = G.places['rwy:HOME:0'], P1 = G.places['rwy:HOME:1'], dl = Math.hypot(P1.x - P0.x, P1.z - P0.z), dx = (P1.x - P0.x) / dl, dz = (P1.z - P0.z) / dl;
  x0 = P0.x; z0 = P0.z;
  let hdg = Math.atan2(dz, dx); lineUp(aH, P0.x, P0.z, hdg);
  let xA = sim.axes()[0]; if (-xA[0] * dx - xA[2] * dz < 0) { hdg += Math.PI; lineUp(aH, P0.x, P0.z, hdg); }
  engOff(); ap.setRoute(aH, aTo);
  if (mode === 'cartow' && NOLINE) { hands = TW.makeTowHands(sim, { ground: W.terrainH(x0, z0) }); console.log('NOLINE: the lineup and the hands, no line, no car'); }
  else if (mode === 'cartow') {
    const plan = TW.towPlan(def, sheet.Vs, sim.totalM);   // (drive_mode.js towStart: the glider's own line force when its card gives one)
    const hook = TW.towHookNodes(sim), hp = [0, 0]; for (const i of hook) { hp[0] += sim.p[i * 3] / hook.length; hp[1] += sim.p[i * 3 + 2] / hook.length; }
    const SHEET = require(path.join(ROOT, 'src/cars/car_conquer.json'));
    car = V.makeVehicle(V.vehicleDef(SHEET), W); const rear = car.def.foot.rear, L0 = 400;
    car.place(hp[0] + dx * (L0 - 2 + rear), hp[1] + dz * (L0 - 2 + rear), Math.atan2(dz, dx)); for (let i = 0; i < 30; i++) car.step(1 / 60);
    D = Dr.makeDriver(car, G, { vCruise: plan.v }); D.setDest('rwy:HOME:1');
    line = TW.makeTowLine(sim, car, { L0, hook, weak: plan.weak, groundAt: (x, z) => W.terrainH(x, z) }); LPK.set(hook, null, () => line.carP); drv = TW.makeTowDriver(D, line, plan, sim);
    hands = TW.makeTowHands(sim, { ground: W.terrainH(hp[0], hp[1]), maxPitch: plan.maxPitch, pull: plan.pull });
    console.log('TOW plan v ' + f(plan.v) + ' m/s, pull ' + f(plan.pull, 2) + ' x W' + (plan.lineN ? ' (the card\'s ' + f(plan.lineN / 10, 0) + ' daN)' : '') + ', weak ' + f(line.weak / 1000, 1) + ' kN, hook nodes ' + hook.length);
  } else if (mode === 'winch') {
    const hook = WI.winchHookNodes(sim); let hx = 0, hz = 0; hook.nodes.forEach((i, k) => { hx += sim.p[i * 3] * hook.w[k]; hz += sim.p[i * 3 + 2] * hook.w[k]; });
    const L = 1000, ax = hx + dx * L, az = hz + dz * L, anchor = [ax, W.terrainH(ax, az) + WI.WINCH_FAIRLEAD.y, az];
    const WL = WI.winchLimits ? WI.winchLimits(def) : {};   // (winch_mode.js winchStart)
    const vT = Math.max(1.6 * sheet.Vs, def.params.ap.VClimb * 1.15), wn = WI.makeWinch({ anchor, Fmax: WL.Fmax });
    line = WI.makeWinchLine(sim, wn, { hook, vTarget: vT, weak: WL.weak, groundAt: (x, z) => W.terrainH(x, z) }); LPK.set(hook.nodes, hook.w, () => anchor);
    hands = WI.makeWinchHands(sim, { ground: W.terrainH(hx, hz), vMin: 1.25 * sheet.Vs });
    console.log('WINCH vT ' + f(vT) + ' m/s, weak ' + f(line.weak / 1000, 1) + ' kN, hook nodes ' + hook.nodes.length);
  }
}
const g0 = W.terrainH(sim.cgPos()[0], sim.cgPos()[2]);
// THE GEAR vs THE GROUND at rest: the lowest node and each wheel/skid contact against the terrain under it
{ let lo = Infinity, li = -1; for (let i = 0; i < sim.n; i++) { const h = sim.p[i * 3 + 1] - W.terrainH(sim.p[i * 3], sim.p[i * 3 + 2]); if (h < lo) { lo = h; li = i; } }
  console.log('REST lowest node ' + li + ' at ' + f(lo, 3) + ' m above the ground; wheels on ground ' + sim.wheelsOnGround() + '; pitch ' + f(-Math.asin(sim.axes()[0][1]) * 57.3) + ' deg'); }

const dt = 1 / 60, R = { lift: null, rel: null, handed: null, bad: false, maxH: 0, lineMax: 0, gPk: 0, still: 0 };
let lastPh = null, brk0 = 0;
for (let fr = 0; fr < TMAX * 60; fr++) {
  const t = fr * dt;
  if (line) line.before();
  if (mode === 'self') ap.update(dt);   // (as pilot_trace: the pilot takes off on its own from the lineup - a reEngage to TAKEOFF put it in ROLLOUT with no touchdown, and its landing report threw)
  else {
    if (!R.handed) {
      const cg = sim.cgPos(), agl = cg[1] - W.terrainH(cg[0], cg[2]);
      if (mode === 'push' ? (R.lift && agl > 30) : (line && !line.on && R.rel && t - R.rel.t > 2)) { R.handed = { t, agl }; ap.reEngage({ phase: 'CLIMB' }); }
    }
    if (R.handed) ap.update(dt);
    else if (mode === 'push') { if (t < 4) { const J = 400 / sim.totalM * dt; for (let i = 0; i < sim.n; i++) sim.impulse(i, pushF[0] * J * sim.m[i], 0, pushF[1] * J * sim.m[i]); } hands(null, dt); }
    else hands(line, dt);
  }
  // (--freeze=<t0>-<t1>: the controls held at their values at t0 (hands fixed) - does a ringing die without the pilot's loop?
  //  --thr=<x>@<t0>: the throttle capped from t0 - does it scale with the drive's power? Deform's three feeds, 23 Dec)
  if (FRZ && t >= FRZ[0] && t < FRZ[1]) { if (!FRZ.c) FRZ.c = Object.assign({}, sim.ctl); for (const k in FRZ.c) if (typeof FRZ.c[k] === 'number') sim.ctl[k] = FRZ.c[k]; }
  if (THR && t >= THR[1] && sim.ctl && typeof sim.ctl.thr === 'number') sim.ctl.thr = Math.min(sim.ctl.thr, THR[0]);
  sim.step(dt);
  // (--watch=<beam>[,<beam>..][@t0]: each member's axial load k (L - L at the lineup) and the controls, every frame from t0 -
  //  a break's history for Deform: a steady load, a gust, or a ringing)
  yldTick(t);
  if (WATCH && t >= WATCH.t0 && (!WATCH.ev || fr % WATCH.ev === 0) && !(sim.damage && sim.damage().breaks > 0 && t > (WATCH.tEnd ??= t + 0.3))) { const c = sim.ctl || {}; console.log('W ' + f(t, 2) + ' ' + WATCH.b.map(bi => { const bm = def.beams[bi], A = bm.a ?? bm[0], B = bm.b ?? bm[1]; const L = Math.hypot(sim.p[A*3]-sim.p[B*3], sim.p[A*3+1]-sim.p[B*3+1], sim.p[A*3+2]-sim.p[B*3+2]); return bi + ':' + f((bm.k || 0) * (L - WATCH.L0[bi]) / 1000, 3) + 'kN'; }).join(' ') + ' | da ' + f(c.da || 0, 2) + ' de ' + f(c.de || 0, 2) + ' dr ' + f(c.dr || 0, 2) + ' p ' + f(sim.omega ? sim.omega()[0] : 0, 2)); }
  if (line) line.after(dt);
  if (drv) drv.step(dt);
  if (D) { D.step(dt); car.step(dt); }
  if (sim.stats().bad) { R.bad = true; console.log('SIM BAD at ' + f(t) + ' s'); break; }
  const cg = sim.cgPos(), cv = sim.cgVel(), agl = cg[1] - W.terrainH(cg[0], cg[2]), Vg = Math.hypot(...cv);
  tkuTick(t, Vg, fr); LPK.tick(t, agl, Vg);
  R.maxH = Math.max(R.maxH, agl);
  if (line && line.Tmax) R.lineMax = Math.max(R.lineMax, line.Tmax);
  if (!R.lift && t > 1 && !sim.wheelsOnGround()) { R.lift = { t, V: Vg, x: Math.hypot(cg[0] - x0, cg[2] - z0) }; console.log(f(t).padStart(6) + ' LIFT-OFF ' + f(Vg) + ' m/s, ' + f(R.lift.x, 0) + ' m from the start'); }
  if (line && !line.on && !R.rel) { R.rel = { t, agl, why: line.released }; console.log(f(t).padStart(6) + ' RELEASED ' + f(agl, 0) + ' m (' + line.released + '), line max ' + f(R.lineMax / 1000, 2) + ' kN'); }
  if (A_ST && line && line.on && Vg > 0.8 * (sheet.Vs || 0)) { const q = aW() / A_ST; if (!R.aPk || q > R.aPk.q) R.aPk = { q, t, agl, V: Vg, pitch: -Math.asin(sim.axes()[0][1]) * 57.3, T: line.T }; }   // (the peak wing AoA on the line)
  const Dm = sim.damage ? sim.damage() : null;
  if (Dm && Dm.breaks > brk0) console.log('        at ' + onStrip(sim.cgPos()));
  if (Dm && Dm.breaks > brk0) { console.log(f(t).padStart(6) + ' BREAK x' + (Dm.breaks - brk0) + ' (total ' + Dm.breaks + ') agl ' + f(agl, 1) + ' V ' + f(Vg) + ' gPeak ' + f(Dm.gPeak, 1) + ' first ' + JSON.stringify(Dm.firstBreak).slice(0, 200)); brk0 = Dm.breaks; }
  if (ap.phase !== lastPh && (R.handed || mode === 'self')) { console.log(f(t).padStart(6) + ' PHASE ' + ap.phase + ' agl ' + f(agl, 0) + ' V ' + f(Vg) + (sim.out.waterKg != null ? ' water ' + f(sim.out.waterKg, 1) + ' kg' + (sim.out.waterFlow > 0 ? ' (dumping ' + f(sim.out.waterFlow, 2) + ' kg/s)' : '') : '')); lastPh = ap.phase; }
  const pNow = -Math.asin(sim.axes()[0][1]) * 57.3, qNow = R.p0 == null ? 0 : (pNow - R.p0) / dt; R.p0 = pNow;   // (the pitch rate, deg/s, frame to frame)
  if (TRACE && fr % Math.max(1, Math.round(TRACE_DT * 60)) === 0) console.log(f(t).padStart(6) + '   h ' + f(agl, 0) + ' V ' + f(Vg) + ' vs ' + f(cv[1]) + ' pitch ' + f(-Math.asin(sim.axes()[0][1]) * 57.3, 0) + ' bank ' + f(Math.asin(sim.axes()[2][1]) * 57.3, 0) + ' aoa ' + f(aW() * 57.3, 1) + (A_ST ? ' (' + f(100 * aW() / A_ST, 0) + '% of stall)' : '') + ' V/Vs ' + f(Vg / (sheet.Vs || 1), 2) + (line ? ' line ' + (line.on ? 'on ' + f((line.T || 0) / 1000, 2) + ' kN' : 'off') : '') + ' q ' + f(qNow, 1) + ' nz ' + f(sim.out && sim.out.nz, 2) + ' de ' + f(sim.ctl.de, 2) + ' thr ' + f(sim.ctl.thr || 0, 2) + (R.handed ? ' ' + ap.phase : '') + ' to ' + f(Math.hypot(cg[0] - aTo.x, cg[2] - aTo.z), 0) + ' m');
  if (TRACE && Dm && Dm.breaks && !R.capShown && sim.damageCaps) { R.capShown = true; const K = sim.damageCaps(), b = Dm.firstBreak.beam; console.log('       first break beam ' + b + ' cap tension ' + f(K.FY[b] / 1000, 2) + ' kN, compression ' + f(K.FC[b] / 1000, 2) + ' kN'); const bm = def.beams && def.beams[b]; if (bm) { const na = def.nodes[bm.a || bm[0]], nb = def.nodes[bm.b || bm[1]]; console.log('       its ends ' + JSON.stringify([bm.a ?? bm[0], na && na.tag, na && na.p.map(v => +v.toFixed(2)), bm.b ?? bm[1], nb && nb.tag, nb && nb.p.map(v => +v.toFixed(2))]) + ' cls ' + bm.cls + ' L ' + f(bm.L, 3)); } }
  if (Dm && Dm.crashed) { console.log(f(t).padStart(6) + ' CRASHED: ' + Dm.reason + ' at ' + JSON.stringify(Dm.at)); break; }
  if (ap.phase === 'STOPPED' && (R.handed || mode === 'self')) break;
  if (t > 10 && sim.wheelsOnGround() && Vg < 0.3) { if (++R.still > 600) { console.log(f(t).padStart(6) + ' STOPPED STILL on its wheels, ' + f(Math.hypot(cg[0] - x0, cg[2] - z0), 0) + ' m from the start'); break; } } else R.still = 0;
}
const cg = sim.cgPos(), near = W.aerodromes.map(a => ({ id: a.id, d: Math.hypot(cg[0] - a.x, cg[2] - a.z) })).sort((a, b) => a.d - b.d)[0];
const surf = W.surface ? W.surface(cg[0], cg[2]) : null, Dm = sim.damage ? sim.damage() : {};
const Ld = ap.report.landing, Gd = ap.report.glider;
if (R.aPk) console.log('AOA PEAK on the line: ' + f(100 * R.aPk.q, 0) + '% of the stall AoA at t ' + f(R.aPk.t) + ' s, agl ' + f(R.aPk.agl, 0) + ' m, V ' + f(R.aPk.V) + ' m/s (' + f(R.aPk.V / (sheet.Vs || 1), 2) + ' Vs), pitch ' + f(R.aPk.pitch, 0) + ' deg, line ' + f(R.aPk.T / 1000, 2) + ' kN');
console.log('END ' + plane + ' ' + mode + ': phase ' + ap.phase + ', outcome ' + ap.report.outcome + '; at ' + near.id + ' (' + f(near.d, 0) + ' m from its centre), surface ' + surf + ', wet ' + (sim.hydro && sim.hydro.wet ? sim.hydro.wet() : '?') +
  '; breaks ' + (Dm.breaks || 0) + ', yields ' + (Dm.yields || 0) + ', crashed ' + !!Dm.crashed + (Dm.reason ? ' (' + Dm.reason + ')' : '') + ', gPeak ' + f(Dm.gPeak, 1) +
  '; glider ' + (Gd ? Gd.field + ' ' + Gd.stages.map(q => q.stage).join('>') : '-') + '; landing ' + (Ld ? (Ld.onStrip ? 'ON ' : 'OFF ') + (Ld.field || '') + ' sink ' + f(Ld.sink, 2) : '-') +
  '; phases ' + (ap.report.phases || []).map(q => q.phase).join('>'));
console.log('WHERE ' + onStrip(sim.cgPos())); LPK.report();
if (YLD && YLD.L0) { const N = def.nodes, ord = [...YLD.at.keys()].filter(i => YLD.at[i] > 0 || YLD.inY[i] > 0).sort((p, q) => (YLD.inY[q] - YLD.inY[p]) || (YLD.at[q] - YLD.at[p])).slice(0, YLD.n);
  console.log('YIELDS (elastic estimate vs the live cap; frames at >= 0.98 of the cap, frames with a new yield at >= 0.90): ' + ord.length + ' members');
  for (const i of ord) { const b = def.beams[i], A = b.a ?? b[0], Bb = b.b ?? b[1]; console.log('  Y ' + i + ' ' + (N[A].tag || A) + '-' + (N[Bb].tag || Bb) + ' ' + b.cls + ' atCap ' + YLD.at[i] + ' inYield ' + YLD.inY[i] + ' first cap t ' + f(YLD.t98[i], 2) + ' first yield t ' + f(YLD.tY[i], 2) + ' peak ' + f(YLD.pk[i], 2) + 'x cap (' + f(YLD.pkF[i] / 1000, 3) + ' kN)'); } }
// --watch-tags=<pat,..> (* Deform 23 Dec, the LS4 tail-frame redesign renumbers the members after the tail): every member whose
// node-tag pair contains a pattern (either order), its peak against the cap whatever its rank - the before / after table (needs --yields)
if (YLD && YLD.L0 && arg('watch-tags')) { const N = def.nodes, pats = arg('watch-tags').split(','), rows = [];
  def.beams.forEach((b, i) => { const A = b.a ?? b[0], Bb = b.b ?? b[1], ta = N[A].tag || A, tb = N[Bb].tag || Bb, k1 = ta + '-' + tb, k2 = tb + '-' + ta; if (pats.some(p => k1.includes(p) || k2.includes(p))) rows.push([i, k1, b.cls]); });
  console.log('WATCH ' + rows.length + ' members on ' + arg('watch-tags'));
  for (const [i, k, c] of rows) console.log('  W ' + i + ' ' + k + ' ' + c + ' peak ' + f(YLD.pk[i], 2) + 'x cap (' + f(YLD.pkF[i] / 1000, 3) + ' kN) atCap ' + YLD.at[i] + ' inYield ' + YLD.inY[i] + ' first cap t ' + f(YLD.t98[i], 2) + ' first yield t ' + f(YLD.tY[i], 2)); }
if (sim.out.waterKg != null) console.log('WATER at the end ' + f(sim.out.waterKg, 1) + ' kg (A0 23 Dec: a local circuit dumps before downwind)');
// (the pilot's own account, * Pilot 23 Dec: the verdict list and the glider's stage log)
try { console.log('VERDICTS ' + JSON.stringify(ap.report.verdicts || null).slice(0, 2000)); console.log('GLIDER ' + JSON.stringify(ap.report.glider || null).slice(0, 2000)); } catch (e) { console.log('VERDICTS ? ' + e.message); }
