#!/usr/bin/env node
// standpage-1 (* Engines · heat, 28 Dec 2026; WS-768, A0's ask): WHAT STANDS IN REACH OF THE PLANE ON ITS STAND, IN THE PAGE'S OWN
// WORKER WORLD (the obstacles render_premises / scenery_life send it, the trunks) - node's worlds have none of them.
//   node ci/standpage/page.js <FD> --start=<id> --out=<json> [--build=builds/cessna172r_2026-11-08.json] [--frames=1200]
// THE PAGE IN NODE (tools/_page_node.js, ?simw=1, the physics worker a real thread running sim_host.js), the C172R as the working
// build, the garage's start chooser (FLYDIY_START.go, the user's path) at <id>, then:
//   probe 1 on the stand, once flying (STAND-PROBE: FLYDIY_SIMW.probe([], 0, 'stand', { stand: true }) -> state().probe.facts.stand);
//   <frames> frames of the pilot's own run (the stand, the taxi), probe 2: the armed share of those steps = d armedN / d steps.
'use strict';
const fs = require('fs'), path = require('path');
const FD = path.resolve(process.argv[2]);
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const START = arg('start', 'w8'), OUT = arg('out'), BUILD = arg('build', 'builds/cessna172r_2026-11-08.json'), FRAMES = +arg('frames', 1200);
(async () => {
  const R = { start: START, build: BUILD, frames: FRAMES, errors: [] };
  const { openPage } = require(path.join(FD, 'tools', '_page_node.js'));
  const t0 = Date.now();
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': fs.readFileSync(path.join(FD, BUILD), 'utf8') }, query: 'simw=1', workers: /sim_host\.js/ });
  const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone' && W.FLYDIY_START, 600000);
  R.bootS = (Date.now() - t0) / 1000;
  let went; W.FLYDIY_START.go({ start: START }).then(() => { went = 'ok'; }, e => { went = 'ERR ' + (e && e.message); });
  await P.until(() => went !== undefined, 120000);
  R.go = went;
  const flying = () => { const b = W.document.body.classList; return b.contains('mode-fly') && !b.contains('rollShot') && W.BOOT.state === 'gone'; };
  await P.until(flying, 900000);
  const FP = W.FLIGHT_PROBE, RD = FP.renderer();
  RD.render = function () {}; if (RD.shadowMap) RD.shadowMap.render = function () {};
  const SW = W.FLYDIY_SIMW;
  if (!SW) throw new Error('no physics worker (FLYDIY_SIMW)');
  const probe = async tag => {
    SW.probe([], 0, tag, { stand: true });
    await P.settleWorkers(); await P.frames(2); await P.settleWorkers();
    const m = SW.state().probe;
    const s = FP.sim(), c = s.cgPos();
    return { tag, phase: FP.ap() && FP.ap().phase, cgPage: c.map(v => +v.toFixed(2)), stand: m && m.facts ? m.facts.stand : null, gotProbe: !!m };
  };
  await P.settleWorkers();
  R.p1 = await probe('stand');
  // obstarm-1 (Deform's rows, WS-768): a probe every 60 frames - the worker's steps, its sim's hash (FNV-1a over p, v: run.sh adds
  // it to the stand probe in each tree alike), the frame's records in the list (obstN) against in reach (obstNear), armed / yields /
  // breaks so far, and the nearest records
  R.ticks = [];
  for (let k = 60; k <= FRAMES; k += 60) {
    await P.frames(60); await P.settleWorkers();
    const p = await probe('t' + k), s = p.stand || {};
    R.ticks.push({ k, steps: s.steps, hash: s.hash, obstN: s.obstN, obstNear: s.obstNear, armedN: s.dmg && s.dmg.armedN, yields: s.dmg && s.dmg.yields,
      breaks: s.dmg && s.dmg.breaks, near: (s.obstacles || []).slice(0, 4).map(o => o.tag + '@' + o.d) });
  }
  R.p2 = await probe('taxi');
  const a = R.p1.stand, b = R.p2.stand;
  if (a && b && a.dmg && b.dmg) R.armedShare = +((b.dmg.armedN - a.dmg.armedN) / Math.max(1, b.steps - a.steps)).toFixed(3);
  const st = SW.state();
  R.simw = { phase: st.phase, reason: st.reason, live: st.flight && st.flight.live, inline: st.flight && st.flight.inline };
  R.errors = P.errors.filter(e => !/impostor bake/.test(e)).slice(0, 10);
  R.wallS = (Date.now() - t0) / 1000;
  fs.writeFileSync(OUT, JSON.stringify(R, null, 1));
  P.close();
  process.exit(0);
})().catch(e => { try { fs.writeFileSync(OUT, JSON.stringify({ start: START, fatal: String(e && e.stack || e) })); } catch (x) {} console.error(e && e.stack || e); process.exit(3); });
