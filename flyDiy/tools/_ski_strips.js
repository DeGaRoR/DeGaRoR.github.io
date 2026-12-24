#!/usr/bin/env node
'use strict';
// PROBE (never to land) - A0's ski chain step 5, the STRIP-ACCEPTANCE LIST: which strips each ski aeroplane will go to.
// For every land aerodrome of the game's world (HOME excluded), each ski card and each snow (packed 8, powder 9, wet 10, laid
// over the strip and 600 m round it, as _skis_ardent lays Ardent's), the game's flight is begun HOME > the strip
// (_tour_lib gameHost, persona expert) and stepped 8 s: the planner either plans it or refuses it ('strip-too-short ...
// not going there', STOPPED). Prints one row per strip: its length, its grade end to end, and per plane x snow 'go' or the
// refusal's run ('no 227'). Run it on the tree before a planner change and after, and diff.
//   node tools/_ski_strips.js [--snow 8,9] [--max 900] [--persona expert] [--only id,id]
// --max: only strips up to this length (a long strip takes every ski plane); --only: these aerodrome ids.
const fs = require('fs'), path = require('path');
const T = __dirname, ROOT = path.join(T, '..');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] != null ? argv[i + 1] : d; };
const PT = require(path.join(T, 'pilot_trace.js'));
const C = require(path.join(T, 'flight_core.js'));
const IN = require(path.join(T, 'island_node.js'));
const TR = require(path.join(T, '_tour_lib.js'));
const PLANES = {
  pc6_skis: path.join(T, 'fixtures', 'test_copies', 'pc6_skis.json'),
  cub_skis: path.join(T, 'fixtures', 'test_copies', 'carbon_cub_ss_skis.json'),
};
const SNOWS = opt('snow', '8,9').split(',').map(Number);
const SNOW_NAMES = { 8: 'packed', 9: 'powder', 10: 'wet' };
const MAX = +opt('max', '900');
const persona = opt('persona', 'expert');
const only = opt('only', null);

const TW = TR.tourWorld(C, IN, fs);
const W = TW.W, surf0 = W.surface.bind(W);
const HOME = W.aerodromes.find(q => q.id === 'HOME');
const strips = W.aerodromes.filter(a => a && a.id !== 'HOME' && Number.isFinite(a.x) && a.len > 0 && a.surface !== 4 && !a.water &&
  a.len <= MAX && (!only || only.split(',').includes(a.id))).sort((a, b) => a.len - b.len);
const defs = {};
for (const k of Object.keys(PLANES)) defs[k] = TR.defOf(C, PT, PLANES[k]);

function grade(a) {
  const h = s => W.terrainH(a.x + Math.cos(a.hdg) * s, a.z + Math.sin(a.hdg) * s);
  return (h(a.len / 2) - h(-a.len / 2)) / a.len;
}
function judge(key, a, code) {
  W.surface = (x, z) => Math.hypot(x - a.x, z - a.z) < 600 ? code : surf0(x, z);
  try {
    const H = TR.gameHost(C, W, defs[key], HOME, a, { profile: persona });
    H.queueCmd({ cmd: 'start' });
    let note = null;
    for (let k = 0; k < 8 * 60; k++) {
      H.step();
      const vs = H.ap.report.verdicts || [];
      const v = vs.find(q => /not going there/.test(q.note || ''));
      if (v) { const m = /for an? (\d+) m landing run/.exec(v.note); note = 'no ' + (m ? m[1] : '?'); break; }
      if (H.ap.phase === 'STOPPED') { note = 'stopped'; break; }
    }
    return note || 'go';
  } catch (e) { return 'ERR ' + String(e.message).slice(0, 40); }
  finally { W.surface = surf0; }
}

const cols = [];
for (const k of Object.keys(PLANES)) for (const s of SNOWS) cols.push([k, s]);
console.log('| strip | len m | grade % | ' + cols.map(([k, s]) => k + ' ' + SNOW_NAMES[s]).join(' | ') + ' |');
console.log('|---|---|---|' + cols.map(() => '---').join('|') + '|');
const rows = [];
for (const a of strips) {
  const r = { id: a.id, name: a.name || a.id, len: Math.round(a.len), grade: +(grade(a) * 100).toFixed(1), altiport: !!a.altiport };
  for (const [k, s] of cols) r[k + '_' + s] = judge(k, a, s);
  rows.push(r);
  console.log(`| ${r.name} (${r.id})${r.altiport ? ' alti' : ''} | ${r.len} | ${r.grade} | ` + cols.map(([k, s]) => r[k + '_' + s]).join(' | ') + ' |');
}
for (const [k, s] of cols) console.log(`${k} ${SNOW_NAMES[s]}: goes to ${rows.filter(r => r[k + '_' + s] === 'go').length} of ${rows.length}`);
console.log('SKISTRIPS ' + JSON.stringify(rows));
