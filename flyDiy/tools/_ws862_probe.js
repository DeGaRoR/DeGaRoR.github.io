#!/usr/bin/env node
// WS-862 PROBE 2 (Engines, 30 Dec, REDS' two cost questions on ws862-2) - NOT a gate, never merged: on the shipped island (Jolene,
// its premises, as GATE SUNHZ builds it), the world-wide ceiling's parts in ms:
//   the first ask (island + premises walks), the island's part alone, the premises' part alone (what a roll-out's set adds),
//   a kept ask (what every later ask costs: the worn relief live + the max), the worn relief alone, and a premises set with
//   and without the kept answer wanted (the set's own ms beside its walk). Prints one PROBE line per measure.
//   node flyDiy/tools/_ws862_probe.js
'use strict';
const fs = require('fs'), path = require('path');
const TOOLS = __dirname;
const IN = require(path.join(TOOLS, 'island_node.js'));
const txt = fs.readFileSync(path.join(TOOLS, 'fixtures', 'island_jolene.json'), 'utf8');
const ms = (a) => Number(process.hrtime.bigint() - a) / 1e6;
const t0 = process.hrtime.bigint();
const W = IN.islandWorld('jolene', { premises: txt });
console.log('PROBE world built ' + ms(t0).toFixed(0) + ' ms; bounds ' + JSON.stringify(W.bounds));
const B = W.bounds, K = W.groundMaxRect.world, O = () => W.premises.overlay;
const ask = () => W.groundMaxRect(B.x0, B.z0, B.x1, B.z1);
const once = (nm, f) => { const a = process.hrtime.bigint(); const v = f(); const t = ms(a); console.log('PROBE ' + nm + ': ' + t.toFixed(3) + ' ms; walks ' + K.walks + ', asks ' + K.asks + (v !== undefined ? '; answer ' + v : '')); return t; };
const many = (nm, f, k) => { const r = []; let v; for (let i = 0; i < k; i++) { const a = process.hrtime.bigint(); v = f(); r.push(ms(a)); }
  const s = r.slice().sort((x, y) => x - y);
  console.log('PROBE ' + nm + ': median ' + s[s.length >> 1].toFixed(4) + ' ms, p95 ' + s[Math.floor(k * 0.95)].toFixed(4) + ' ms, max ' + s[k - 1].toFixed(4) + ' ms over ' + k + '; walks ' + K.walks + (v !== undefined ? '; answer ' + v : '')); };
once('first ask (island + premises, cold)', ask);
many('a kept ask (every later one)', ask, 1000);
const o = O();
many('the worn relief alone (wearBoundRect over the world)', () => (o.wearBoundRect ? o.wearBoundRect(B.x0, B.z0, B.x1, B.z1, 0.35) : 0), 1000);
many('the premises part alone (hMaxRect over the world, warm)', () => o.hMaxRect(B.x0, B.z0, B.x1, B.z1, K.isl), 9);
K.isl = NaN; once('the island part alone (again, warm caches)', ask);
K.want = false; once('a premises set, the kept answer NOT wanted', () => { W.premises.set(txt); });
K.want = true; once('a premises set, wanted (its premises walk inside)', () => { W.premises.set(txt); });
once('the next ask after the set', ask);
console.log('PROBE done');
