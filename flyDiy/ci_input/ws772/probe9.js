// WS-772 PROBE 9 (read-only): ws772-8 - the page's loop breaks be103's root sponson tie 591 at frame 13 WITH THE PILOT'S UPDATE
// OFF (B), and the page's own sim stepped by hand (E) does not, the two the same to 3 decimals through frame 12 (cg, buoyancy,
// armedN, gPeak). The solver breaks differently only if something touches the sim between the steps. What does the page call?
// One node page per mode (_page_node.js, virtual clock, no Chrome), the water start's roll-out end, then 16 frames/steps:
//   B  the page's loop, the pilot's update a no-op; every method on the sim object wrapped: each call the page makes, per frame
//   E  by hand: sim.step(1/60) only, the same wrapping (the reference)
// Each frame: member 591's caps (damageCaps FY / FC), its ends, the calls (name x count, the first call's args cut), the world's
// methods called on the sim's world object by the page between steps (wrapped too), cg, buoyancy, breaks.
// Usage: node probe9.js [--build a.json] [--modes B,E]      (from flyDiy/; each mode in its own process)
'use strict';
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const ROOT = process.cwd(), argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const BUILD = opt('build', 'builds/boatlab/be103.json'), MODES = opt('modes', 'B,E').split(','), BEAM = 591;
const r3 = v => v == null ? null : Math.round(v * 1000) / 1000;
const argCut = a => { try { return JSON.stringify(Array.from(a).map(x => typeof x === 'function' ? 'fn' : (x && typeof x === 'object' ? (Array.isArray(x) || ArrayBuffer.isView(x) ? '[' + x.length + ']' : '{' + Object.keys(x).slice(0, 6).join(',') + '}') : x))).slice(0, 160); } catch (e) { return 'err'; } };
async function run(mode) {
  const { openPage } = require(path.join(ROOT, 'tools', '_page_node.js'));
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, BUILD), 'utf8') }, query: 'simw=0' });
  const W = P.win, rec = { mode, build: BUILD };
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  W.document.getElementById('bGo').click(); await P.frames(10);
  const ld = W.document.getElementById('edLaunch'); if (ld && !ld.hidden) { const b = ld.querySelector('button[data-k=water]'); rec.launch = b ? 'water' : 'no water button'; if (b) b.click(); }
  const tripDone = () => { const t = W.FLYDIY_TRIPS && W.FLYDIY_TRIPS[W.FLYDIY_TRIPS.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
  await P.until(() => W.FLYDIY_TRIPS ? tripDone() : (W.BOOT.state === 'gone' && W.BOOT.set === 'rollout'), 900000);
  const FP = W.FLIGHT_PROBE, s = FP.sim(), pDef = FP.def(), pW = FP.world(), ap = FP.ap();
  const bm = pDef.beams[BEAM]; rec.beam = { i: BEAM, a: pDef.nodes[bm.a].tag, b: pDef.nodes[bm.b].tag, cls: bm.cls, fy0: r3(bm.fy0), fc0: r3(bm.fc0) };
  if (mode === 'B') ap.update = function (dt) { ap.t += dt; };
  // wrap every function property on the sim and on its world (own and prototype-less objects: the solver returns a plain object)
  let calls = null; const wrapped = { sim: [], world: [] };
  const wrapAll = (obj, tag) => { for (const k of Object.keys(obj)) { const d = Object.getOwnPropertyDescriptor(obj, k); if (!d || typeof d.value !== 'function' || !d.writable) continue;
    const f = d.value; obj[k] = function () { if (calls) { const key = tag + '.' + k; const c = calls[key] || (calls[key] = { n: 0, a0: argCut(arguments) }); c.n++; } return f.apply(this, arguments); }; wrapped[tag].push(k); } };
  wrapAll(s, 'sim'); if (pW && typeof pW === 'object') wrapAll(pW, 'world');
  rec.wrapped = { sim: wrapped.sim.length, world: wrapped.world.length };
  const caps = () => { try { const C = s.damageCaps(); return { FY: r3(C.FY[BEAM]), FC: r3(C.FC[BEAM]) }; } catch (e) { return 'err ' + e.message; } };
  const buoy = () => { try { return r3(s.hydro.floats.reduce((a, x) => a + x.out.F[1], 0) / 9.81); } catch (e) { return null; } };
  rec.at0 = { caps: caps(), cg: r3(s.cgPos()[1]), buoyKg: buoy(), t: r3(s.t) };
  const T = [];
  for (let f = 0; f < 16; f++) {
    calls = {};
    if (mode === 'B') await P.frames(1); else s.step(1 / 60);
    const got = calls; calls = null;
    const D = s.damage ? s.damage() : {};
    T.push({ f, t: r3(s.t), cg: r3(s.cgPos()[1]), buoyKg: buoy(), b: D.breaks || 0, y: D.yields || 0, armedN: D.armedN, caps: caps(), calls: got });
  }
  rec.frames = T;
  return rec;
}
(async () => {
  if (argv[0] === '--run') { try { console.log('P9 ' + JSON.stringify(await run(argv[1]))); process.exit(0); } catch (e) { console.error(e && e.stack || e); process.exit(1); } }
  for (const m of MODES) await new Promise(res => { const c = spawn(process.execPath, ['--max-old-space-size=6144', __filename, '--run', m, '--build', BUILD], { stdio: ['ignore', 'inherit', 'inherit'], cwd: ROOT }); c.on('exit', code => { console.log('MODE ' + m + ' exit ' + code); res(); }); });
})();
