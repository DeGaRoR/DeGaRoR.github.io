#!/usr/bin/env node
// GATE SIZEBAR (WS-585, the user 23 Dec: "the structure follows the rating" - one list, no sized / unsized state, no
// button) - THE GARAGE'S SIZING BAR AND ITS RATING LIST, node only, ~1 s. app.js (* Deform) sizes a settled design on the
// bench's thread and holds the roll-out until it lands (SIZE_STATE, the 'flydiy:size' event); the garage says so:
//   LIST   the cage's certCat row is the rating list: its labels are GEN_CATEGORY's names in GEN_CATEGORY_KEYS order
//          (the index a saved build carries), six of them, the g in each
//   WORDS  editor.js SIZE_BAR_WORDS on stand-in states: computing (round r/5, the rating's g from SIZE_STATE.nz - the
//          transport's own by its weight), the held roll-out (the verb says so), built (+kg, a few seconds, then quiet),
//          members still short and a design not sized (the warn colour, kept), settling (quiet), no state (quiet)
//   WIRED  the bar sits over the verbs (body.html #edSize in #edActs), the page feeds it from the event and a 1 s tick,
//          and SIZE_STATE hands the fields the words read
// Usage: node tools/_sizebar_check.js
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let fails = 0;
const row = (id, ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + id.padEnd(6) + ' ' + msg); if (!ok) fails++; };

// LIST: the row's labels, evaluated as the page does (the core's table in scope)
{
  const C = require('./flight_core.js');
  const P5 = rd('tools/_cage_page5.js');
  const m = P5.match(/const RATING_LABELS = ([\s\S]*?\];)\n/);
  let labels = null;
  if (m) labels = new Function('GEN_CATEGORY', 'GEN_CATEGORY_KEYS', 'return ' + m[1])(C.GEN_CATEGORY, C.GEN_CATEGORY_KEYS);
  const want = C.GEN_CATEGORY_KEYS.map(k => C.GEN_CATEGORY[k].name);
  const inRow = /\['certCat',\s*'rating', 0, 5, 1, RATING_LABELS,/.test(P5);
  const same = !!labels && labels.length === want.length && labels.every((l, i) => l === want[i]);
  const order = C.GEN_CATEGORY_KEYS.slice(0, 4).join(',') === 'normal,light,sailplane,aerobatic';
  row('LIST', inRow && same && order && want.length === 6 && want.every(l => / g$/.test(l)),
    'the rating row (certCat, 0..5) reads GEN_CATEGORY: ' + (labels ? labels.join(' | ') : 'NOT FOUND') + '; the old four at their indices: ' + (order ? 'yes' : 'NO'));
}

// WORDS: the pure words on stand-in states
{
  const ED = rd('src/viewer/editor.js');
  const m = ED.match(/const sizeBarWords = (\(S, sinceLand\) => \{[\s\S]*?\n    \};)/);
  const W = m ? new Function('return ' + m[1].replace(/;$/, ''))() : null;
  const res = [];
  const t = (name, S, since, test) => { const o = W ? W(S, since) : null; const ok = !!o && test(o); res.push([name, ok, o]); };
  const P = (round) => ({ round, of: 5, under: 3 });
  t('no state', null, 0, o => !o.text && !o.verb);
  t('settling', { pending: true, running: false, waiting: false, progress: null, last: null, nz: 3.8 }, 0, o => !o.text);
  t('computing', { pending: true, running: true, waiting: false, progress: P(2), last: null, nz: 3.8 }, 0,
    o => o.text === 'structure: computing for +3.8 g - round 2/5' && !o.verb && o.frac > 0.4 && o.frac < 0.6 && !o.warn);
  t('first round', { pending: true, running: true, waiting: false, progress: null, last: null, nz: 6 }, 0, o => /computing for \+6\.0 g - round 0\/5$/.test(o.text) && o.frac > 0);
  t('held Go', { pending: true, running: true, waiting: true, progress: P(3), last: null, nz: 4.4 }, 0,
    o => /round 3\/5 - the flight starts when it is done$/.test(o.text) && o.verb === 'Roll out - structure 3/5\u2026');
  t('transport', { pending: true, running: true, waiting: false, progress: P(1), last: null, nz: 2.87 }, 0, o => /for \+2\.9 g/.test(o.text));
  t('built', { pending: false, running: false, waiting: false, progress: null, last: { kg: { total: 6.24 }, short: 0 }, nz: 3.8 }, 1000,
    o => o.text === 'structure: built for +3.8 g - +6.2 kg' && !o.warn && !o.verb);
  t('built, later', { pending: false, running: false, waiting: false, progress: null, last: { kg: { total: 6.24 }, short: 0 }, nz: 3.8 }, 9000, o => !o.text);
  t('short', { pending: false, running: false, waiting: false, progress: null, last: { kg: { total: 9 }, short: 2 }, nz: 5.3 }, 60000,
    o => /2 members still short/.test(o.text) && o.warn);
  t('not sized', { pending: false, running: false, waiting: false, failed: true, progress: null, last: null, nz: 3.8 }, 0,
    o => o.text === 'structure: not sized for +3.8 g - it flies as drawn' && o.warn && !o.verb);
  const bad = res.filter(r => !r[1]);
  row('WORDS', !!W && !bad.length, (W ? res.length + ' states' : 'SIZE_BAR_WORDS NOT FOUND in editor.js') +
    (bad.length ? '; wrong: ' + bad.map(r => r[0] + ' -> ' + JSON.stringify(r[2])).join('; ') : '; computing "' + W({ running: true, pending: true, progress: P(2), nz: 3.8 }, 0).text + '", built "' +
      W({ pending: false, last: { kg: { total: 6.24 }, short: 0 }, nz: 3.8 }, 0).text + '", the held verb "' + W({ running: true, pending: true, waiting: true, progress: P(3), nz: 3.8 }, 0).verb + '"'));
}

// WIRED: the bar in the verbs, fed by the event and a tick; SIZE_STATE's fields
{
  const BODY = rd('src/viewer/body.html'), ED = rd('src/viewer/editor.js'), APP = rd('src/viewer/app.js');
  const acts = BODY.match(/<div id="edActs">([\s\S]*?)<\/div>\s*\n\s*<div id="edFly"/);
  const inActs = !!acts && /<div id="edSize" hidden>/.test(acts[1]) && acts[1].indexOf('edSize') < acts[1].indexOf('edRoll');
  const fed = /window\.addEventListener\('flydiy:size', paint\)/.test(ED) && /setInterval\(\(\) => \{ if \(!document\.hidden && document\.body\.classList\.contains\('mode-ws'\)\) paint\(\); \}, 1000\)/.test(ED);
  const back = /window\.BENCH_CHANGED\(\)/.test(ED.slice(ED.indexOf('const sizeBar = $(\'edSize\')')));
  const ss = APP.match(/window\.SIZE_STATE = \(\) => \{([\s\S]*?)\};\s*\n/);
  const fields = ['pending', 'running', 'progress', 'waiting', 'last', 'nz'].filter(f => !(ss && new RegExp('\\b' + f + ':').test(ss[1])));
  const failedF = !!(ss && /\bfailed:/.test(ss[1]));
  const css = /#edSize \{ position:absolute;/.test(rd('src/viewer/editor.css'));
  row('WIRED', inActs && fed && back && css && !fields.length && failedF, 'the bar over the verbs (#edSize in #edActs, before Roll out): ' + (inActs ? 'yes' : 'NO') +
    '; fed by flydiy:size + a 1 s tick in the garage: ' + (fed ? 'yes' : 'NO') + '; the bench\'s verb back after a hold: ' + (back ? 'yes' : 'NO') +
    '; styled: ' + (css ? 'yes' : 'NO') + '; SIZE_STATE hands ' + (fields.length ? 'NOT ' + fields.join(', ') : 'pending, running, progress, waiting, last, nz') +
    (failedF ? ', failed' : ' - NOT failed (a design the thread could not size would stay quiet)'));
}
console.log('GATE SIZEBAR: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
