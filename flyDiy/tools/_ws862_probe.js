#!/usr/bin/env node
// WS-862 PROBE (Engines, 30 Dec, A0: measure before keeping the cure) - NOT a gate, never merged: on the shipped island
// (Jolene, its premises, as GATE SUNHZ builds it), the ms of the ONE world-wide ceiling call (groundMaxRect over the world's
// bounds, sky_glare hzCap's question once per ground version), cold and warm, beside a 256 m cell and a 300 m box, and the
// ground version before and after (what raises it: only a premises set). Also the parts: the island's raster ceiling alone,
// so a cost is named. Prints one PROBE line per measure.
//   node flyDiy/tools/_ws862_probe.js
'use strict';
const fs = require('fs'), path = require('path');
const TOOLS = __dirname;
const C = require(path.join(TOOLS, 'flight_core.js')), IN = require(path.join(TOOLS, 'island_node.js'));
const txt = fs.readFileSync(path.join(TOOLS, 'fixtures', 'island_jolene.json'), 'utf8');
const t0 = process.hrtime.bigint();
const W = IN.islandWorld('jolene', { premises: txt });
const ms = (a) => Number(process.hrtime.bigint() - a) / 1e6;
console.log('PROBE world built ' + ms(t0).toFixed(0) + ' ms; bounds ' + JSON.stringify(W.bounds) + '; groundVer ' + (W.groundVer ? W.groundVer() : 'n/a'));
const B = W.bounds;
const time = (nm, f, k) => { const r = []; let v; for (let i = 0; i < k; i++) { const a = process.hrtime.bigint(); v = f(); r.push(ms(a)); }
  const s = r.slice().sort((x, y) => x - y);
  console.log('PROBE ' + nm + ': first ' + r[0].toFixed(3) + ' ms, median ' + s[s.length >> 1].toFixed(3) + ' ms, max ' + s[s.length - 1].toFixed(3) + ' ms over ' + k + '; answer ' + v); return v; };
time('world-wide groundMaxRect (hzCap)', () => W.groundMaxRect(B.x0, B.z0, B.x1, B.z1), 9);
const cx = (B.x0 + B.x1) / 2, cz = (B.z0 + B.z1) / 2;
time('one 256 m cell', () => W.groundMaxRect(cx, cz, cx + 256, cz + 256), 50);
time('a 300 m box', () => W.groundMaxRect(cx, cz, cx + 300, cz + 300), 50);
time('a 301 m box (past the span)', () => W.groundMaxRect(cx, cz, cx + 301, cz + 301), 50);
console.log('PROBE groundVer after the calls ' + (W.groundVer ? W.groundVer() : 'n/a') + ' (the calls never raise it)');
console.log('PROBE done');
