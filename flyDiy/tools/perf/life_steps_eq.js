#!/usr/bin/env node
// LIFE STEPS = LIFE WHOLE (GARAGE-STALLS (c), 8 Dec): the scenery life's stand run in STEPS inside a loading settle slice
// (app.js worldAtRest's FLYDIY_SLICE, a slice spent after every step) stands the same items, in the same order, as the
// stand run whole (standNow) - on GATE LIFE's own synthetic premises (its setup is read from tools/_life_check.js, up to
// its first stand), over several life seeds and settings; and a stand owed again in the middle restarts it.
// node tools/perf/life_steps_eq.js
'use strict';
const fs = require('fs'), path = require('path'), Module = require('module');
const TOOLS = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(TOOLS, '_life_check.js'), 'utf8');
const cut = src.indexOf('const stand = cfg');
if (cut < 0) { console.log('FAIL the setup of _life_check.js not found'); process.exit(1); }
// a clock that moves 1 ms a read: a slice of 2 ms is spent after one step
const real = performance.now.bind(performance); let off = 0, tickClock = false;
const now = () => real() + off + (tickClock ? (off += 1, 0) : 0);
Object.defineProperty(globalThis, 'performance', { value: { now }, configurable: true, writable: true });
const log = console.log; console.log = () => {};
const env = new Function('require', '__dirname', 'process', src.slice(0, cut).replace(/^#!.*\n/, '') + '\n;return { L, SL, HOUSES };')(Module.createRequire(path.join(TOOLS, '_life_check.js')), TOOLS, process);
console.log = log;
const { L } = env;
let fails = 0; const verdict = (ok, line) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + line); };
const whole = cfg => { L.set(cfg || null); L.standNow(); return JSON.stringify(L.items()); };
// steps: owed again, then ticks with a slice that is spent after the first step of each call
const stepped = (cfg, restartAt) => {
  L.set(cfg || null); L.dirty(); off += 1000;
  let ticks = 0, restarted = false;
  tickClock = true;
  try {
    while (L.owedN() > 0 && ticks < 100000) {
      window.FLYDIY_SLICE = { until: now() + 2 };
      L.tick();
      window.FLYDIY_SLICE = null;
      ticks++;
      if (restartAt && !restarted && ticks === restartAt) { L.dirty(); off += 1000; restarted = true; }
    }
  } finally { tickClock = false; window.FLYDIY_SLICE = null; }
  return { items: JSON.stringify(L.items()), ticks, placeMs: L.stats.placeMs };
};
for (const cfg of [null, { seed: 2 }, { seed: 7, clutter: 2 }, { seed: 11, antennas: 1 }]) {
  const a = whole(cfg), s = stepped(cfg), b = whole(cfg);
  verdict(a === s.items && a === b, 'life ' + JSON.stringify(cfg) + ': ' + JSON.parse(a).length + ' items, stood whole = stood in ' + s.ticks + ' steps (a slice each)');
  verdict(s.ticks > 3, '   the stand took more than one slice (' + s.ticks + ' ticks)');
}
{
  const a = whole({ seed: 5 }), s = stepped({ seed: 5 }, 3);
  verdict(a === s.items, 'a stand owed again after 3 steps restarts and stands the same (' + s.ticks + ' ticks)');
}
{
  // out of a slice (flight): the tick stands whole in one call
  L.set({ seed: 9 }); L.dirty(); off += 1000; L.tick();
  verdict(L.owedN() === 0, 'out of a slice the stand is whole in one tick (owed ' + L.owedN() + ')');
  verdict(JSON.stringify(L.items()) === whole({ seed: 9 }), '   and the same items');
}
console.log(fails ? fails + ' FAIL' : 'ALL PASS');
process.exit(fails ? 1 : 0);
