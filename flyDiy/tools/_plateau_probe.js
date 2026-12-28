#!/usr/bin/env node
// _plateau_probe.js - THE PLATEAU C172 IN THE PAGE (WS-811, A0 28 Dec; not a gate row). Perf's 3080 records since Brutus-4: the C172's
// own departure from Plateau Wild Strip (w15) on GAMER taxis ~325 s (370 m west down the strip before its line-up), then rolls into a
// crash at 34 m/s, 0-240 m past the east end; on RETRO (1060, 1660) the same build taxis ~49 s and flies the circuit. This flies that
// departure in the page - the game's own: the C172 seeded as the working build (Perf's seed_c172.js path), FLYDIY_ROUTE.spawn('w15')
// before the press, Go, the autopilot from the stand - and writes every second what the pilot did and why.
//
//   node tools/_plateau_probe.js --gfx=gamer|retro --out=<file.json> [--cap=1500] [--max=480] [--soft] [--size=800x450] [--boot=900] [--page=dev.html]
//     --gfx    the graphics preset (?gfx=): the difference under test
//     --soft   SwiftShader (a CPU worker, no GPU slot): the pilot's choices do not depend on the GPU, its timing may
//     --max    seconds of flight sampled (from the press)
//
// Per second: the phase, the status line, the CG (x, z, h over the ground), V, the take-off direction, the taxi target, the path's
// length and index, the backtrack / pivot spot, the strip left ahead. Once: the stand, the parked fleet (FLEET_DRAW cap and the drawn
// rows near w15), the pilot's verdicts (code + note), the route, the plan at the roll (dep.plan), and at the end the damage record
// (crashed, breaks, broken members) and FLIGHT_REC's events. Printed: one PROBE line per 10 s and a summary; the JSON has every second.
'use strict';
const fs = require('fs'), path = require('path');
const arg = (k, d) => { const a = process.argv.find(s => s.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const PJ = v => (typeof v === 'string' ? JSON.parse(v) : v);   // (rig.J may hand the string back)
const GFXFILE = arg('gfxfile', null), GSET = arg('set', null);   // a saved graphics pref (flydiy.gfx) and dials over it: --set=density=160,cover=full
const GFX = arg('gfx', 'gamer'), OUT = arg('out', null), CAP = +arg('cap', 900), MAX = +arg('max', 480), SOFT = process.argv.includes('--soft');
if (!OUT) { console.error('usage: node tools/_plateau_probe.js --gfx=gamer|retro --out=<file.json> [--cap=900] [--max=480] [--soft]'); process.exit(2); }
// the C172 as the working build, once per tab (camp/seed_c172.js, Perf Lead 25 Dec)
const SEED = "(function () { try { if (sessionStorage.getItem('pl.c172seed')) return; var x = new XMLHttpRequest(); x.open('GET', '/flyDiy/builds/cessna172r_2026-11-08.json', false); x.send(null);" +
             " if (x.status === 200 && x.responseText.length > 1000) { localStorage.setItem('flydiy.wip', x.responseText); sessionStorage.setItem('pl.c172seed', String(x.responseText.length)); } } catch (e) {} })();";
// one second's sample, in the page (every read guarded: the probe reports what is there)
const SAMPLE = `(() => { const P = window.FLIGHT_PROBE, o = {}; try {
  const ap = P.ap(), sim = P.sim(); o.ph = ap && ap.phase; try { o.st = String((ap.status && (ap.status.text || ap.status.msg)) || ap.statusText || '').slice(0, 140); } catch (e) {}
  const c = sim.cgPos(), v = sim.cgVel ? sim.cgVel() : [0, 0, 0]; o.x = +c[0].toFixed(1); o.z = +c[2].toFixed(1); o.y = +c[1].toFixed(2); o.V = +Math.hypot(v[0], v[1], v[2]).toFixed(2);
  try { const W = P.world ? P.world() : null; if (W && W.terrainH) o.agl = +(c[1] - W.terrainH(c[0], c[2])).toFixed(2); } catch (e) {}
  if (ap.takeoffDir) o.tD = ap.takeoffDir.map(q => +q.toFixed(3)); if (ap.taxiTgt) o.tgt = ap.taxiTgt.map(q => +q.toFixed(1));
  if (ap.path) { o.pL = ap.path.len != null ? Math.round(ap.path.len) : null; o.pI = ap.pathI; }
  if (ap.pivSpot) o.piv = ap.pivSpot; if (ap.holdBack) o.back = true; if (ap.stopAfterLineup) o.sal = true;
  try { if (ap.runwayLeft) o.left = Math.round(ap.runwayLeft()); } catch (e) {}
  try { const d = sim.damage ? sim.damage() : null; if (d) { o.crash = !!d.crashed; o.breaks = d.breaks || 0; o.nBroken = (d.broken || []).length; } } catch (e) {}
  o.t = sim.t != null ? +(+sim.t).toFixed(1) : null; } catch (e) { o.err = String(e.message || e).slice(0, 120); } return o; })()`;
const ONCE = `(() => { const P = window.FLIGHT_PROBE, o = {}; try {
  const ap = P.ap(), sim = P.sim();
  try { o.route = window.FLYDIY_ROUTE && FLYDIY_ROUTE.get ? FLYDIY_ROUTE.get() : null; } catch (e) {}
  try { o.verdicts = ((ap.report && ap.report.verdicts) || []).map(q => ({ t: q.t != null ? +(+q.t).toFixed(1) : null, code: q.code, note: String(q.note || q.text || '').slice(0, 300) })); } catch (e) {}
  try { o.outcome = ap.report && ap.report.outcome; } catch (e) {}
  try { const dep = ap.dep || null; o.plan = dep && dep.plan ? dep.plan : null; o.technique = dep && dep.technique; } catch (e) {}
  try { const d = sim.damage ? sim.damage() : null; if (d) o.damage = { crashed: !!d.crashed, breaks: d.breaks || 0, broken: (d.broken || []).slice(0, 40).map(b => typeof b === 'object' ? (b.name || b.id || JSON.stringify(b).slice(0, 80)) : b) }; } catch (e) {}
  try { const PK = window.PARKED; o.fleetCap = PK && PK.fleetCap ? PK.fleetCap() : null; } catch (e) {}
  try { const G = window.GFX && GFX.get ? GFX.get() : null; o.gfx = G ? { preset: G.preset, build: G.build, scenery: G.scenery, cover: G.cover, town: G.town, bumps: G.bumps, density: G.density } : null; } catch (e) {}
  try { const F = window.FLEET_SPOTS_PACK; o.spots = F && F.aero ? F.aero.w15 : null; } catch (e) {}
  try { const PK = window.PARKED; if (PK && PK.drawn) { const L = PK.drawn(); o.parked = (Array.isArray(L) ? L : []).map(q => ({ key: q.key || q.id, x: q.x != null ? +(+q.x).toFixed(1) : null, z: q.z != null ? +(+q.z).toFixed(1) : null })).filter(q => q.x == null || Math.hypot(q.x - 782, q.z + 9000) < 900).slice(0, 20); } } catch (e) {}
  try { const EV = window.FLIGHT_REC && FLIGHT_REC.events ? (typeof FLIGHT_REC.events === 'function' ? FLIGHT_REC.events() : FLIGHT_REC.events) : null; if (Array.isArray(EV)) o.events = EV.slice(-120); } catch (e) {}
  } catch (e) { o.err = String(e.message || e).slice(0, 160); } return o; })()`;

(async () => {
  const t0 = Date.now(), R = { gfx: GFX, soft: SOFT, max: MAX, rows: [], notes: [] };
  const save = () => { try { fs.mkdirSync(path.dirname(path.resolve(OUT)), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(R, null, 1)); } catch (e) { console.error('write: ' + e.message); } };
  let rig = null;
  try {
    let seed = null, qG = 'gfx=' + GFX + '&';
    if (GFXFILE) { const G = JSON.parse(fs.readFileSync(GFXFILE, 'utf8')); if (GSET) for (const kv of GSET.split(',')) { const [k, v] = kv.split('='); G[k] = isFinite(+v) && v !== '' ? +v : v; } seed = { 'flydiy.gfx': JSON.stringify(G) }; qG = ''; R.gfxSeed = G; }
    rig = await require('./page_rig.js').start({ cap: CAP, q: qG + 'pace=1', seed, size: arg('size', SOFT ? '800x450' : '1600x900'), boot: +arg('boot', 900), init: SEED, soft: SOFT, needGpu: !SOFT, page: arg('page', 'index.html') });
    R.gpu = rig.gpu;
    R.spawn = await rig.ev("(() => { try { return String(FLYDIY_ROUTE.spawn('w15')); } catch (e) { return 'spawn: ' + e.message; } })()");
    console.log('PROBE spawn w15 -> ' + R.spawn + ' (gfx ' + GFX + (SOFT ? ', SwiftShader' : '') + ')');
    await rig.fly();
    R.start = PJ(await rig.J('JSON.stringify(' + ONCE + ')'));
    console.log('PROBE at the press: fleetCap ' + R.start.fleetCap + ', gfx ' + JSON.stringify(R.start.gfx) + ', parked near w15 ' + JSON.stringify(R.start.parked || null));
    let rollRow = null, lastPh = null;
    for (let s = 0; s < MAX; s++) {
      await new Promise(r => setTimeout(r, 1000));
      const o = PJ(await rig.J('JSON.stringify(' + SAMPLE + ')')); o.s = s; R.rows.push(o);
      if (o.tD && !R.way) { R.way = o.tD; console.log("PROBE WAY at s " + s + ": take-off direction " + JSON.stringify(o.tD) + (o.tD[0] < 0 ? " (WEST, -hdg)" : " (EAST, +hdg)")); }
      if (o.ph !== lastPh) { console.log('PROBE s ' + s + ' phase ' + lastPh + ' -> ' + o.ph + ' at (' + o.x + ', ' + o.z + ') V ' + o.V + (o.left != null ? ' left ' + o.left : '') + (o.st ? ' | ' + o.st : '')); lastPh = o.ph; }
      else if (s % 10 === 0) console.log('PROBE s ' + s + ' ' + o.ph + ' (' + o.x + ', ' + o.z + ') V ' + o.V + ' agl ' + o.agl + (o.pL != null ? ' path ' + o.pL + ' m i ' + o.pI : '') + (o.st ? ' | ' + o.st : ''));
      if (o.ph === 'ROLL' && !rollRow) { rollRow = o; R.roll = PJ(await rig.J('JSON.stringify(' + ONCE + ')')); }
      if (o.crash || o.breaks > 0 || o.nBroken > 0) { R.notes.push('broken at s ' + s); console.log('PROBE BROKEN at s ' + s + ': ' + JSON.stringify(o)); break; }
      if (rollRow && s > rollRow.s + 40) { R.notes.push('40 s past the roll: the way is known'); break; }
      if (/STOPPED|LANDED|PARKED/.test(String(o.ph)) && s > 30) { R.notes.push('ended ' + o.ph + ' at s ' + s); break; }
      if (s % 30 === 0) save();
    }
    R.end = PJ(await rig.J('JSON.stringify(' + ONCE + ')'));
    R.why = await rig.why().catch(e => 'why: ' + e.message);
  } catch (e) { R.notes.push('ERROR ' + (e.stack || e.message || e)); console.log('PROBE ERROR ' + (e.message || e)); }
  finally {
    save();
    const taxi = R.rows.find(o => o.ph === 'ROLL' || o.ph === 'LINEUP'), first = R.rows.find(o => o.ph === 'ROLL');
    console.log('PROBE SUMMARY gfx ' + (GFXFILE ? 'file ' + path.basename(GFXFILE) + (GSET ? ' + ' + GSET : '') : GFX) + ': way ' + JSON.stringify(R.way || null) + ', first line-up / roll at s ' + (taxi ? taxi.s : '-') + ', roll at s ' + (first ? first.s + ' from (' + first.x + ', ' + first.z + ') left ' + first.left + ' heading ' + JSON.stringify(first.tD) : '-') +
                ', verdicts ' + JSON.stringify(((R.end || {}).verdicts || []).map(q => q.code + '@' + q.t)) + ', damage ' + JSON.stringify((R.end || {}).damage || null) + ', notes ' + JSON.stringify(R.notes) + ' (' + Math.round((Date.now() - t0) / 1000) + ' s)');
    if (rig) await rig.close().catch(() => {});
    process.exit(R.notes.some(n => /^ERROR/.test(n)) ? 1 : 0);
  }
})();
