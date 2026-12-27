// GATE STANDYIELD (A0 + the user's demo, 26 Dec: "no plane may yield or break by standing") - EVERY LISTED PLANE, parked
// 12 s from its spawn and then one normal landing, ZERO yields and zero breaks. Brutus-3 shipped five taildraggers whose
// tail-wheel fittings yield at the spawn touchdown (DC-3, Beaver, STOL Cub, Carbon Cub, Cessna STOL) and a Twin Otter whose
// engine mount yields parked; 533 gates missed it because the damage gates fly the VALIDATED five only (TREECRASH,
// DMGGEAR) and those gates were already red for other rows. This gate flies the whole list, where the fault is: at rest.
//   node tools/_standyield_check.js [--planes 12,47] [--shard=i/N]   -> "GATE STANDYIELD: PASS|FAIL (n)"
// THE LIST: builds/lists/plane_lists.json's player lists (reproduction, story, original, wip) and the boat lab's (A0 27 Dec:
//   the Be-103's engine legs yielded parked and no standing gate flew the boat lab), the file present, not a ride, each file
//   once. A row counts that every listed plane was flown (none dropped).
// PER PLANE, loaded the game's way (tools/_load_build.js loadBuild: the join, the kits), damage ON, in two modes - RAW
//   physics and with its CERTIFICATE stamped (66_gen_cert, as the garage's bench hands the flight):
//   (1) PARKED: placed on a flat strip (a floatplane on the SEA lane), placed at the spawn as the game places it (placeAtAerodrome, its spawn touchdown included: the fault of 26 Dec was there; STANDYIELD_STANCE=1 stands it first), 720
//       frames at 1/60 s from the spawn - zero yields, zero breaks;
//   (2) ONE NORMAL LANDING: from there, lifted 2 cm and dropped at the normal sink, 1.0 m/s (DMGGEAR's ordinary touchdown),
//       with its V_S0 along the strip, 180 frames - zero NEW yields, zero breaks.
// ITS NEG, every run (never only under --selftest): the first plane of the shard, its certificate as stamped, parked the
//   same way, and at frame 240 (any spawn grace over, the plane at rest) every node made NEG_K = 8 times its mass
//   (sim.setNodeMass): a STATIC load eight times its weight on members certified for its limit load factor. The row must
//   count yields AFTER frame 240 (a probe that cannot see a plane overloaded at rest is red). (Deform + REDS 27 Dec: the old
//   NEG, the certificate cut to 1 % from the spawn, only ever saw the spawn's drop - certStamp floors a cut member at what
//   carries the plane's own weight - so a spawn grace that removes the drop turned it to 0 without hiding anything.)
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname, ROOT = path.join(T, '..');
const L = require('./_treecrash_lib.js'), SH = require('./_shard.js');
const C = L.core(), LB = require('./_load_build.js');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const PLAYER = ['reproduction', 'story', 'original', 'wip', 'boatlab'];
const LISTS = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/plane_lists.json'), 'utf8')).planes;
const has = p => p && p.file && fs.existsSync(path.join(ROOT, p.file));
const want = opt('planes', null) ? opt('planes').split(',').map(s => +String(s).replace(/^list:/, '')) : null;
const seenF = new Set();
const PLANES = (want ? want.map(n => LISTS.find(p => p.n === n)) : LISTS.filter(p => PLAYER.includes(p.list) && !p.rides))
  .filter(p => has(p) && !seenF.has(p.file) && seenF.add(p.file));
let fails = 0;
// (A0 26 Dec, after settle.js's crashes were read as zero yields: a crash prints its own line and is RED, never zero)
process.on('uncaughtException', e => { console.log('  FAIL   CRASHED (a crash is red, never zero): ' + String(e && e.stack || e).split('\n').slice(0, 3).join(' | ').slice(0, 300)); console.log('GATE STANDYIELD: FAIL (crash)'); process.exit(1); });
const yes = (ok, s) => { console.log((ok ? '  ok     ' : '  FAIL   ') + s); if (!ok) fails++; };
const f2 = x => (Number.isFinite(x) ? x.toFixed(2) : String(x));

function defOfFile(file) {
  const spec = LB.loadBuild(path.join(ROOT, file)).spec;
  return C.buildGen(spec);
}
function place(d) {
  let W, strip, sim;
  const hydro = !!(d.parts && d.parts.floats);
  if (hydro) { W = C.makeWorld(); strip = W.aerodromes.find(a => a.id === 'SEA'); sim = C.makeSim(d, W); sim.reset(0); C.placeAtAerodrome(sim, strip); }
  else { const F = L.flatWorld(0); W = F.W; strip = Object.assign({}, F.strip, { elev: 0, spawnElev: 0 }); sim = C.makeSim(d, W); sim.reset(0); if (process.env.STANDYIELD_STANCE === '1' && sim.stance) sim.stance(); C.placeAtAerodrome(sim, strip); }
  return { sim, strip, hydro };
}
const tagOf = (d, sim, i) => (d.nodes[sim.beams[i].a].tag || sim.beams[i].a) + '-' + (d.nodes[sim.beams[i].b].tag || sim.beams[i].b);
function firstYield(d, sim) { for (let i = 0; i < sim.beams.length; i++) { const b = sim.beams[i]; if (b.yielded || b.ep || b.ec) return tagOf(d, sim, i) + ' (' + b.cls + (b.seam ? ', ' + b.seam : '') + ')'; } return '-'; }
// one mode: parked 720 frames, then the normal landing
function fly(d0, cert, doctor, doctorAt) {
  const d = Object.assign({}, d0, { params: Object.assign({}, d0.params, { damage: true }) }); d.cert = cert;
  const { sim, strip } = place(d);
  const at = doctorAt || 0;
  if (doctor && !at) doctor(sim);
  let parkFirst = null, yPrev = 0, yAt = 0, after = null;
  for (let f = 0; f < 720; f++) {
    if (doctor && at && f === at) { doctor(sim); yAt = sim.damage().yields; }
    sim.step(1 / 60); const D = sim.damage();
    if (D.yields > yPrev && !parkFirst) parkFirst = { t: +sim.t.toFixed(2), at: firstYield(d, sim) };
    if (at && f >= at && D.yields > yAt && !after) after = { f: f + 1, at: firstYield(d, sim) };
    yPrev = D.yields;
  }
  const P = sim.damage(), park = { yields: P.yields, breaks: P.breaks, first: parkFirst, after: at ? { yields: P.yields - yAt, first: after } : null };
  const g = d0.params.gen || {}, vso = g.VsFlap || g.Vs || 0;
  for (let i = 0; i < sim.n; i++) { sim.p[i * 3 + 1] += 0.02; sim.v[i * 3] = 0; sim.v[i * 3 + 1] = -1.0; sim.v[i * 3 + 2] = 0; }
  if (vso > 0) { const fx = Math.cos(strip.hdg), fz = Math.sin(strip.hdg); for (let i = 0; i < sim.n; i++) { sim.v[i * 3] = vso * fx; sim.v[i * 3 + 2] = vso * fz; } }
  let landFirst = null; yPrev = P.yields;
  for (let f = 0; f < 180; f++) { sim.step(1 / 60); const D = sim.damage(); if (D.yields > yPrev && !landFirst) landFirst = { t: +sim.t.toFixed(2), at: firstYield(d, sim) }; yPrev = D.yields; }
  const Q = sim.damage();
  return { park, land: { yields: Q.yields - P.yields, breaks: Q.breaks - P.breaks, first: landFirst, vso }, finite: L.finite(sim) };
}

console.log('STANDYIELD: ' + PLANES.length + ' listed planes (the player lists, files present, not rides)' + SH.tag);
let flown = 0, mine = 0, negDone = false;
for (const p of PLANES) {
  if (!SH.take()) continue;
  mine++;
  let d0;
  try { d0 = defOfFile(p.file); } catch (e) { yes(false, 'list:' + p.n + ' ' + p.file + ': loads (' + String(e && e.message || e).slice(0, 160) + ')'); continue; }
  const hydro = !!(d0.parts && d0.parts.floats);
  let cert = null;
  let certErr = '';
  try { cert = C.genCertify(d0, { world: hydro ? C.makeWorld() : null }); } catch (e) { cert = null; certErr = String(e && e.message || e).slice(0, 160); }
  for (const [mode, ce] of [['raw', null], ['certificate', cert]]) {
    if (mode === 'certificate' && !ce) { yes(false, 'list:' + p.n + ' ' + path.basename(p.file) + ': the certificate computes' + (certErr ? ' (CRASHED: ' + certErr + ')' : '')); continue; }
    let r;
    try { r = fly(d0, ce, null); } catch (e) { yes(false, 'list:' + p.n + ' ' + path.basename(p.file) + ' [' + mode + ']: CRASHED (a crash is red, never zero) - ' + String(e && e.stack || e).split('\n').slice(0, 2).join(' | ').slice(0, 220)); continue; }
    const w = 'list:' + p.n + ' ' + path.basename(p.file) + ' [' + mode + ']';
    yes(r.finite && r.park.yields === 0 && r.park.breaks === 0, w + ': parked 12 s from its spawn - ' + r.park.yields + ' yields, ' + r.park.breaks + ' breaks' + (r.park.first ? ' (first ' + r.park.first.at + ' at ' + r.park.first.t + ' s)' : ''));
    yes(r.finite && r.land.yields === 0 && r.land.breaks === 0, w + ': a normal landing (1.0 m/s sink at V_S0 ' + f2(r.land.vso) + ' m/s) - ' + r.land.yields + ' yields, ' + r.land.breaks + ' breaks' + (r.land.first ? ' (first ' + r.land.first.at + ' at ' + r.land.first.t + ' s)' : ''));
  }
  flown++;
  if (!negDone) {
    negDone = true;
    // (a static overload at rest: every node NEG_K x its mass at frame NEG_AT, the certificate as stamped - the plane must
    //  yield AFTER NEG_AT, where no spawn drop and no grace can be the cause)
    const NEG_K = 8, NEG_AT = 240;
    let r = null, negErr = '';
    try { r = cert ? fly(d0, cert, sim => { for (let i = 0; i < sim.n; i++) sim.setNodeMass(i, sim.m[i] * NEG_K); }, NEG_AT) : null; } catch (e) { negErr = String(e && e.message || e).slice(0, 160); }
    const A = r && r.park.after;
    yes(!!(A && A.yields > 0 && A.first && A.first.f > NEG_AT), 'NEG list:' + p.n + ' with every node ' + NEG_K + 'x its mass from frame ' + NEG_AT + ' (its certificate as stamped): the row sees it overloaded at rest ('
      + (A ? A.yields + ' yields after frame ' + NEG_AT + (A.first ? ', first at frame ' + A.first.f + ' ' + A.first.at : '') : cert ? 'CRASHED: ' + negErr : 'no certificate') + ')');
  }
}
yes(flown === mine && mine > 0, 'every listed plane of this run was flown: ' + flown + ' of ' + mine + SH.tag);
console.log(fails ? 'GATE STANDYIELD: FAIL (' + fails + ')' : 'GATE STANDYIELD: PASS');
process.exitCode = fails ? 1 : 0;
