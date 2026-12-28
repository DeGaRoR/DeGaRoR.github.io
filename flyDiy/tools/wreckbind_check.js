// WS-734 C3 check (Game; run by GATE DMGWRECKBIND, tools/_dmg_wreckbind_check.js): THE INHERITED BINDING'S SEARCH, SHELL SCAN vs CUBE SCAN. The DMGPAGEW crash (the
// page in node, the worker, the user's Cub; or --card), flown until the wall's binding is done; then, from the host's own clock
// (the page's performance.now is the harness's virtual one), the whole binding made again over the game's own list (K.inhL)
// with SKIN_BREAK.OPT.shell false (the scan as it was) and true (C3: the shell's cells alone, the back faces searched to
// BACK_D), twice each, in the order F T T F: the time of each, and a hash of everything it writes (every record's wi / ww,
// the walls' on / ob, the back faces' tw, the looks' mem / mt, the counts) - the two must be equal bit for bit.
//   node tools/wreckbind_check.js --out=<json> [--card=builds/...json] [--bindw=1] [--root=<flyDiy>]
// --bindw=1 (WS-734 C4): the binding on its own thread (the page in node gives the page the Blob worker running skin_break.js);
// default --bindw=0: on the page (?bindw=0). R.gameHash is the binding as it stood the picture it was done: the two runs equal
'use strict';
const fs = require('fs'), path = require('path');
const argv = process.argv.slice(2), arg = (k, d) => { const a = argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const ROOT = arg('root', path.join(__dirname, '..')), OUT = arg('out'), CARD = arg('card', 'builds/cub_2026-09-20_corrected.json'), BINDW = arg('bindw', '0') !== '0';
const hrms = () => Number(process.hrtime.bigint()) / 1e6;
function fnv(h, arr) { if (!arr) return Math.imul(h ^ 0x9e37, 16777619) >>> 0; const b = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
  for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 16777619) >>> 0; return h; }
(async () => {
  const { openPage } = require(path.join(ROOT, 'tools/_page_node.js'));
  const GATE_DAY = { cloudCover: 0.25, cloudType: 'cu', cloudUpper: null, wind: { kts: 1, dirDeg: 131, gust: 0, refH: 10 }, oatC: 22, qnhPa: 101800, dewC: 8,
    diurnalC: 8, lapse: 'mixed', mixH: 1900, inversion: { dT: 3, thick: 200 }, turbidity: 2.8 };
  const storage = { 'flydiy.wip': fs.readFileSync(path.join(ROOT, CARD), 'utf8'), 'flydiy.day.v3': JSON.stringify(GATE_DAY) };
  const R = { card: CARD, runs: [], errors: [] };
  const P = await openPage({ quiet: true, storage, query: 'simw=1&damage=1&day=2026-06-21T17:00' + (BINDW ? '' : '&bindw=0'), workers: BINDW ? /sim_host\.js|skin_break\.js/ : /sim_host\.js/ });
  const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  W.document.getElementById('bGo').click();
  const tripDone = () => { const T = W.FLYDIY_TRIPS; const t = T && T[T.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
  await P.until(() => (W.FLYDIY_TRIPS ? tripDone() : (W.BOOT.state === 'gone' && W.BOOT.set === 'rollout')), 900000);
  const FP = W.FLIGHT_PROBE, SW = W.FLYDIY_SIMW || null, RD = FP.renderer();
  RD.render = function () {}; if (RD.shadowMap) RD.shadowMap.render = function () {};
  const live = () => { const s = SW && SW.state(); return !!(s && s.phase === 'live' && s.flight && s.flight.live); };
  for (let i = 0; i < 600 && !live(); i++) await P.frames(1);
  if (!live()) { R.errors = ['not live'].concat(P.errors.slice(0, 10)); fs.writeFileSync(OUT, JSON.stringify(R)); P.close(); process.exit(0); }
  W.FLYDIY_WRECK = true; W.FLYDIY_SKINBREAK = true; W.FLYDIY_WRECK_FAST = true;
  FP.setManual(true);
  const sim = FP.sim(), world = FP.world();
  const [xA] = sim.axes(), hl = Math.hypot(xA[0], xA[2]), fx = -xA[0] / hl, fz = -xA[2] / hl, V = 30, D = 40;
  const c = sim.cgPos(), g = world.terrainH(c[0], c[2]); let yMin = Infinity; for (let i = 1; i < sim.p.length; i += 3) yMin = Math.min(yMin, sim.p[i]);
  let placed = false; FP.place({ at: [c[0], g + 4 + (c[1] - yMin), c[2]], zeroV: true, dv: [V * fx, 0, V * fz] }).then(() => { placed = true; });
  await P.until(() => placed, 60000);
  const c2 = sim.cgPos(), tx = c2[0] + fx * D, tz = c2[2] + fz * D, gt = world.terrainH(tx, tz);
  world.treeHits.set('fill:wreckbind', [tx, tz, gt, 0.3, gt + 10]); sim.ctl.thr = 0;
  const K = () => FP.model() && FP.model().brk;
  let f = 0; for (; f < 60 * 60 && !(K() && K().inhSt && K().inhSt.done); f++) await P.frames(1);
  const k = K(); R.frames = f; R.done = !!(k && k.inhSt && k.inhSt.done); R.game = k && k.inhSt ? Object.assign({}, k.inhSt) : null; R.bindw = { asked: BINDW, stats: W.FLYDIY_BINDW_STATS ? W.FLYDIY_BINDW_STATS() : null };
  if (!R.done) { R.errors = ['binding not done'].concat(P.errors.slice(0, 10)); fs.writeFileSync(OUT, JSON.stringify(R)); P.close(); process.exit(0); }
  const SB = W.SKIN_BREAK, L = k.inhL;
  R.list = { records: L.length, nv: L.reduce((a, E) => a + E.R.nv, 0) };
  const hashOf = () => { let h = 2166136261; for (const E of L) { const Rr = E.R; h = fnv(h, Rr.wi); h = fnv(h, Rr.g.bound); h = fnv(h, Rr.ww); h = fnv(h, E.on); h = fnv(h, E.ob); h = fnv(h, E.tw); h = fnv(h, Rr.mem); h = fnv(h, Rr.mt); h = fnv(h, Rr.rep); } return h >>> 0; };
  R.gameHash = hashOf();
  for (const shell of [false, true, true, false]) {
    SB.OPT.shell = shell; const t0 = hrms(); const st = SB.bindInherit(L, k.T, k.rest); const ms = hrms() - t0;
    R.runs.push({ shell, ms: +ms.toFixed(1), hash: hashOf(), st: Object.assign({}, st) });
  }
  SB.OPT.shell = true;
  const hs = new Set(R.runs.map(r => r.hash));   // (the game's own hash beside: events since may have moved weights - wallSync, a cut)
  const ms = s => R.runs.filter(r => r.shell === s).map(r => r.ms);
  R.verdict = { sameBits: hs.size === 1, gameSame: R.runs[0].hash === R.gameHash, cubeMs: ms(false), shellMs: ms(true) };
  R.errors = P.errors.filter(e => !/impostor bake/.test(e)).slice(0, 20);
  console.log('WRECKBIND ' + JSON.stringify(Object.assign({ card: CARD, bindw: R.bindw, frames: R.frames, gameHash: R.gameHash, list: R.list }, R.verdict)));
  fs.writeFileSync(OUT, JSON.stringify(R, null, 1)); P.close(); process.exit(0);
})().catch(e => { try { fs.writeFileSync(OUT, JSON.stringify({ fatal: String(e && e.stack || e) })); } catch (e2) {} console.log('WRECKBIND FATAL ' + (e && e.message)); process.exit(1); });
