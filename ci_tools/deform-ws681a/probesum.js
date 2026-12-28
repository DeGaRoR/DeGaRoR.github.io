// [CLOUD] DEFORM probesum.js <probe.jsonl>: the arm-term probe read short - per case the careful frames of its last 2 s (or,
// for careful.js's cases, of the last armed second) by term, and the top member / cut / node behind them
'use strict';
const fs = require('fs');
const L = fs.readFileSync(process.argv[2], 'utf8').split('\n').filter(Boolean).map(JSON.parse);
const tot = {}; let rows = 0;
for (const r of L) {
  if (r.done) continue; rows++;
  const name = r.src === 'careful' ? r.plane + ' ' + r.case : 'list:' + r.n + ' ' + r.c + ' ' + r.f;
  if (r.err) { console.log('ERR  ' + name + ': ' + r.err); continue; }
  const w = r.src === 'careful' ? r.lastArmedSecond : r.last2s, W = w || { armed: 0, frames: 0, by: {}, top: [] };
  const by = Object.entries(W.by || {}).filter(([k, v]) => k !== 'none' && v > 0).map(([k, v]) => k + ' ' + v).join(', ');
  console.log(name + ': y ' + r.y + ' b ' + r.b + ' vmax ' + r.vmax + ', last armed at ' + r.lastArmedS + ' s; ' + (r.src === 'careful' ? 'its last armed second' : 'the last 2 s') + ' armed ' + W.armed + '/' + W.frames + (by ? ' (' + by + ')' : ''));
  for (const t of (W.top || []).slice(0, 3)) {
    let s = '    ' + t.term + ' ' + t.frames + ' fr, ratio ' + t.ratio.join('..');
    if (t.term === 'load') s += ': ' + t.member + ' [' + (t.cls || '?') + ']' + (t.broken ? ' BROKEN' : '') + (t.bent ? ' bent dk ' + t.dk : ' straight') + ', ep ' + t.ep + ', fy0 ' + t.fy0 + ' fyM ' + t.fyM + (t.capKink != null ? ' kink cap ' + t.capKink : '') + (t.lowered ? ' (cap LOWERED by its bend)' : '');
    else if (t.term === 'cut') s += ': ' + t.cut; else s += ': node ' + t.node;
    console.log(s);
    tot[t.term] = (tot[t.term] || 0) + 1;
  }
}
console.log('rows ' + rows + '; the leading term in the top-3 lists: ' + JSON.stringify(tot));
