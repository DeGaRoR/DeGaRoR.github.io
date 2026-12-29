#!/usr/bin/env node
// PROBE (never a gate) DMG-EQV (WS-681, Deform 28 Dec; A0: "the hard crashes in the eqv set for good") - IS A CHANGE TO THE DAMAGE
// CORE THE SAME BITS AS ITS BASE? One build flies, the other flies, the two outputs compared row by row.
//   node tools/_dmg_eqv.js [--shard=i/n] [--modes=stand,tilt,crash,dive] > <build>.jsonl     (run from flyDiy/, on a freshly built core)
//   node tools/_dmg_eqv.js --compare <base>.jsonl <cand>.jsonl [--rows=N]                    -> "EQV: IDENTICAL|DIFFER|ROWS" + the rows
// Every player-list plane (reproduction / story / original / wip, not a ride), raw and with its certificate:
//   stand  parked 240 frames                                tilt   rolled 4 deg, one wheel low, brake on and 60 % throttle, 240 frames
//   crash  1 m up, 25 m/s along the strip, 6 m/s down, 300 frames
// and THE HARD CRASHES (A0 28 Dec, after Engines' crash-2: the 264 rows above never held a wreck lying still): the C172R, the DC-3 and
// the Twin Otter v2, list or not, with the certificate -
//   dive   placed and settled, 30 m up, 60 m/s along, 25 m/s down, then 30 s (the wreck slides and lies still)
// and, asked by name only (--modes=...), THE OBSTACLES (WS-768, 28 Dec: an obstacle arms the frame only when it is in reach):
//   nearcar  every list plane parked as in stand, a car (4.5 x 1.8 x 1.6 m) abeam of its CG, in the solver's list, AT THE EDGE OF REACH:
//            the helper's car stands with its 4.5 m length ACROSS the heading (29_obstacles box: local x the 1.8 m width, along
//            (fx, fz)), so its end is 2.25 m nearer than its centre - in the frame box's 1 m margin for a half-width over ~4.75 m,
//            out of it under that (WS-768 round 1: the C172, the DC-3, the Spitfire stay armed; the Ruckus is not)
//            (its half-width + 2.4 m, at least 8 m) - 240 frames, raw and cert
//   crashcar the crash, a car 12 m ahead of the CG, its 4.5 m length along the strip (the helper turned by (-fz, fx)) - raw and cert
//   divecar  the dive past a row of cars 12 m to the side, one every 20 m from 20 to 260 m ahead (the DC-3's and Twin Otter's
//            wings reach them, the C172R's not) - cert
// A row: yields, breaks, the first 40 broken members by their tags, a sha1 of p and v, finite; a: the frames armed over the run;
// fb / hb: the frame of the first break and the sha1 there. A row is IDENTICAL when its hash, yields and breaks are; a row that
// differs says whether it was the same up to its first break (hb). A missing row, a crashed shard or fewer rows than --rows is red, never identical. History: the scratch eqv.js of
// SPAWN-GRACE (23 Dec), WS-681's 264 / 264 (28 Dec); crash-2e (W6, 28 Dec) is the dive's first reading.
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const arg = k => { const a = process.argv.find(s => s.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
if (process.argv.includes('--compare')) {
  const i = process.argv.indexOf('--compare'), fa = process.argv[i + 1], fb = process.argv[i + 2], want = +(arg('rows') || 0);
  const rd = f => { const m = new Map(); let bad = 0; for (const l of fs.readFileSync(f, 'utf8').split('\n')) { if (!l.trim()) continue; let o; try { o = JSON.parse(l); } catch (e) { bad++; continue; }
    if (o.done) continue; if (o.err) { bad++; console.log('  ERR ' + path.basename(f) + ' ' + l.slice(0, 200)); continue; } m.set([o.f, o.c, o.m].join(' '), o); } return { m, bad }; };
  const A = rd(fa), B = rd(fb), AR = new Map(); let same = 0, diff = 0;
  for (const [k, a] of A.m) { const b = B.m.get(k); if (!b) { diff++; console.log('  MISSING in ' + path.basename(fb) + ': ' + k); continue; }
    if (a.a != null && b.a != null) { const s = AR.get(a.m) || [0, 0, 0]; s[0] += a.a; s[1] += b.a; s[2]++; AR.set(a.m, s); }
    if (a.h === b.h && a.y === b.y && a.b === b.b) { same++; continue; }
    const upTo = a.hb == null && b.hb == null ? '' : a.hb === b.hb && a.fb === b.fb ? ` | same up to the first break (f ${a.fb})` : ` | NOT the same up to the first break (f ${a.fb} / ${b.fb})`;
    diff++; console.log(`  DIFFER ${k}: y ${a.y} / ${b.y}, b ${a.b} / ${b.b}, h ${a.h} / ${b.h}` + (a.br.join() !== b.br.join() ? ` | broken ${a.br.slice(0, 6).join(',')} / ${b.br.slice(0, 6).join(',')}` : '') + upTo); }
  for (const k of B.m.keys()) if (!A.m.has(k)) { diff++; console.log('  MISSING in ' + path.basename(fa) + ': ' + k); }
  for (const [m, s] of AR) console.log(`  armed ${m}: ${s[0]} / ${s[1]} frames over ${s[2]} rows`);
  const short = want > 0 && (A.m.size < want || B.m.size < want);
  console.log(`rows ${A.m.size} / ${B.m.size}${want ? ' of ' + want : ''}, identical ${same}, differ ${diff}, errors ${A.bad + B.bad}`);
  console.log('EQV: ' + (short || A.bad + B.bad ? 'ROWS' : diff ? 'DIFFER' : 'IDENTICAL'));
  process.exit(diff || short || A.bad + B.bad ? 1 : 0);
}
const ROOT = process.cwd(), T = path.join(ROOT, 'tools');
const L = require(path.join(T, '_treecrash_lib.js')), LB = require(path.join(T, '_load_build.js'));
const C = L.core();
const sh = arg('shard'), [SI, SN] = sh ? sh.split('/').map(Number) : [0, 1]; let slot = 0; const take = () => (slot++ % SN) === SI;
const MODES = (arg('modes') || 'stand,tilt,crash,dive').split(',');
// --params=a,b: those solver params set true on every flight (a control: params.obstArmOld flies WS-768's old rule on its own core)
const PX = {}; for (const k of (arg('params') || '').split(',')) if (k) PX[k] = true;
const PLAYER = ['reproduction', 'story', 'original', 'wip'];
const LISTS = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/plane_lists.json'), 'utf8')).planes;
const seen = new Set();
const PLANES = LISTS.filter(p => PLAYER.includes(p.list) && !p.rides && p.file && fs.existsSync(path.join(ROOT, p.file)) && !seen.has(p.file) && seen.add(p.file));
const DIVE = ['builds/cessna172r_2026-11-08.json', 'builds/candidates/dc3_2026-10.json', 'builds/player/twin_otter_v2_2026-12-24.json'];
const out = s => process.stdout.write(JSON.stringify(s) + '\n');
function place(d) {
  let W, strip, sim;
  if (d.parts && d.parts.floats) { W = C.makeWorld(); strip = W.aerodromes.find(a => a.id === 'SEA'); sim = C.makeSim(d, W); sim.reset(0); C.placeAtAerodrome(sim, strip); }
  else { const F = L.flatWorld(0); W = F.W; W.flatCars = true; strip = Object.assign({}, F.strip, { elev: 0, spawnElev: 0 }); sim = C.makeSim(d, W); sim.reset(0); C.placeAtAerodrome(sim, strip); }
  return { sim, strip, W };
}
// a car (the scenery's box, 29_obstacles' vehicle cell) standing at x, z, its length along the heading (fx, fz) (yaw: three's
// rotation.y, local x -> (cos, -sin))
// (a floatplane flies on the lake's world: no car there - its row is its stand / crash / dive again)
const car = (W, x, z, fx, fz) => W.flatCars && W.obstacles.add({ x, z, yaw: -Math.atan2(fz, fx), y0: W.terrainH(x, z), shape: C.OBSTACLES.box(4.5, 1.8, 1.6, C.OBSTACLES.VEHICLE_CELL), tag: 'car' });
const cgOf = sim => { if (sim.cgPos) return sim.cgPos(); let x = 0, y = 0, z = 0, t = 0; for (let i = 0; i < sim.n; i++) { const w = sim.m ? sim.m[i] : 1; x += w * sim.p[i*3]; y += w * sim.p[i*3+1]; z += w * sim.p[i*3+2]; t += w; } return [x / t, y / t, z / t]; };
const h = sim => crypto.createHash('sha1').update(Buffer.from(new Float64Array(sim.p).buffer)).update(Buffer.from(new Float64Array(sim.v).buffer)).digest('hex').slice(0, 16);
const tag = (d, sim, i) => (d.nodes[sim.beams[i].a].tag || sim.beams[i].a) + '-' + (d.nodes[sim.beams[i].b].tag || sim.beams[i].b);
function run(d0, cert, mode) {
  const d = Object.assign({}, d0, { params: Object.assign({}, d0.params, { damage: true }, PX) }); d.cert = cert;
  const { sim, strip, W } = place(d);
  const fx = Math.cos(strip.hdg || 0), fz = Math.sin(strip.hdg || 0);
  let N = 240;
  if (mode === 'nearcar') {   // abeam: its widest node's offset across + 2.4 m, at least 8 m, to the car's centre (its end 2.25 m nearer: see the head)
    const g = cgOf(sim); let w = 0; for (let i = 0; i < sim.n; i++) w = Math.max(w, Math.abs((sim.p[i*3] - g[0]) * -fz + (sim.p[i*3+2] - g[2]) * fx));
    const dd = Math.max(8, w + 2.4); car(W, g[0] - fz * dd, g[2] + fx * dd, fx, fz);
  }
  if (mode === 'crashcar') { const g = cgOf(sim); car(W, g[0] + fx * 12, g[2] + fz * 12, -fz, fx); }
  if (mode === 'tilt') {
    let cx = 0, cy = 0, cz = 0; for (let i = 0; i < sim.n; i++) { cx += sim.p[i*3]; cy += sim.p[i*3+1]; cz += sim.p[i*3+2]; } cx /= sim.n; cy /= sim.n; cz /= sim.n;
    const a = 4 * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    let y0 = 1e9, y1 = 1e9; for (let i = 0; i < sim.n; i++) y0 = Math.min(y0, sim.p[i*3+1]);
    for (let i = 0; i < sim.n; i++) { const x = sim.p[i*3] - cx, y = sim.p[i*3+1] - cy, z = sim.p[i*3+2] - cz;
      const dot = x * fx + z * fz, kx = -fz * y, ky = fz * x - fx * z, kz = fx * y;   // Rodrigues about the horizontal axis (fx, 0, fz)
      sim.p[i*3] = cx + x * c + kx * s + fx * dot * (1 - c); sim.p[i*3+1] = cy + y * c + ky * s; sim.p[i*3+2] = cz + z * c + kz * s + fz * dot * (1 - c); }
    for (let i = 0; i < sim.n; i++) y1 = Math.min(y1, sim.p[i*3+1]);
    for (let i = 0; i < sim.n; i++) sim.p[i*3+1] += y0 - y1;   // (the low wheel where the level one stood, the other up)
    sim.ctl.brake = 1; sim.ctl.thr = 0.6;
  }
  if (mode === 'crash' || mode === 'crashcar') { N = 300; for (let i = 0; i < sim.n; i++) { sim.p[i*3+1] += 1.0; sim.v[i*3] = 25 * fx; sim.v[i*3+1] = -6; sim.v[i*3+2] = 25 * fz; } }
  if (mode === 'dive' || mode === 'divecar') { if (sim.stance) sim.stance(); for (let f = 0; f < 240; f++) sim.step(1 / 60);
    if (mode === 'divecar') { const g = cgOf(sim); for (let a = 20; a <= 260; a += 20) car(W, g[0] + fx * a - fz * 12, g[2] + fz * a + fx * 12, fx, fz); }
    for (let i = 0; i < sim.n; i++) { sim.p[i*3+1] += 30; sim.v[i*3] = 60 * fx; sim.v[i*3+1] = -25; sim.v[i*3+2] = 60 * fz; } Object.assign(sim.ctl, { thr: 0, brake: 0 }); N = 2400; }
  const a0 = sim.damage().armedN || 0; let fb = null, hb = null;
  for (let f = 0; f < N; f++) { sim.step(1 / 60); if (fb === null && sim.damage().breaks > 0) { fb = f; hb = h(sim); } }
  const D = sim.damage(), br = [];
  for (let i = 0; i < sim.beams.length; i++) if (sim.beams[i].broken) br.push(tag(d, sim, i));
  return { y: D.yields, b: D.breaks, br: br.length > 40 ? br.slice(0, 40).concat(['+' + (br.length - 40)]) : br, h: h(sim), fin: L.finite(sim), a: (D.armedN || 0) - a0, fb, hb };
}
// one job per card (a shard takes a whole card: its certificate computed once), the list's planes then the dives
const DM = MODES.filter(m => m === 'dive' || m === 'divecar'), jobs = [], LM = MODES.filter(m => !DM.includes(m));
if (LM.length) for (const p of PLANES) jobs.push({ n: p.n, file: p.file, modes: LM, cms: ['raw', 'cert'] });
if (DM.length) for (const f of DIVE) if (fs.existsSync(path.join(ROOT, f))) jobs.push({ n: 'dive', file: f, modes: DM, cms: ['cert'] }); else out({ n: 'dive', f: path.basename(f), err: 'no such card' });
for (const j of jobs) {
  if (!take()) continue;
  const E = {};
  try { E.d0 = C.buildGen(LB.loadBuild(path.join(ROOT, j.file)).spec); } catch (e) { E.err = 'load ' + String(e.message).slice(0, 100); }
  if (E.d0) try { E.cert = C.genCertify(E.d0, { world: E.d0.parts && E.d0.parts.floats ? C.makeWorld() : null }); } catch (e) { E.cert = null; E.certErr = 'cert ' + String(e.message).slice(0, 100); }
  if (E.err) { out({ n: j.n, f: path.basename(j.file), err: E.err }); continue; }
  for (const cm of j.cms) {
    if (cm === 'cert' && !E.cert) { if (j.n === 'dive') out({ n: j.n, f: path.basename(j.file), c: cm, m: 'dive', err: E.certErr || 'no certificate' }); continue; }
    for (const mode of j.modes) {
      try { out(Object.assign({ n: j.n, f: path.basename(j.file), c: cm, m: mode }, run(E.d0, cm === 'cert' ? E.cert : null, mode))); }
      catch (e) { out({ n: j.n, f: path.basename(j.file), c: cm, m: mode, err: String(e && e.stack || e).split('\n').slice(0, 2).join(' | ').slice(0, 200) }); }
    }
  }
}
out({ done: true, shard: sh || '' });
