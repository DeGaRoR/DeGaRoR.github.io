#!/usr/bin/env node
// PROBE ONLY (* World airfields, 24 Dec; never a ready): GATE HOUSEWORKER's local + cold children with per-object detail on the
// card's default day (the showcase evening), then WHERE the differing entries part: per entry, the first differing parts
// (index, both sides' digests, any name/type the part carries). usage: cd flyDiy && node tools/_hw_diff_probe.js
'use strict';
const { spawnSync } = require('child_process'), fs = require('fs'), path = require('path'), os = require('os');
const keep = path.join(os.tmpdir(), 'hw_probe_' + process.pid + '.json');
const r = spawnSync(process.execPath, [path.join(__dirname, '_hw_probe_gate.js'), '--only', 'local,cold', '--keep', keep],
  { stdio: ['ignore', 'inherit', 'inherit'], env: Object.assign({}, process.env, { HOUSEWORKER_DETAIL: '1' }) });
console.log('PROBE: the gate exited ' + r.status);
if (!fs.existsSync(keep)) { console.log('PROBE: no kept file'); process.exit(1); }
const R = JSON.parse(fs.readFileSync(keep, 'utf8')), L = R.local, C = R.cold;
if (!L || !C) { console.log('PROBE: a child is missing'); process.exit(1); }
const short = v => { const s = typeof v === 'string' ? v : JSON.stringify(v); return s && s.length > 400 ? s.slice(0, 400) + '...' : s; };
let n = 0;
for (const id of Object.keys(L.entries)) {
  const a = L.entries[id], b = C.entries[id];
  if (!b) { console.log('PROBE ' + id + ': not in cold'); continue; }
  if (a.d === b.d) continue;
  n++;
  const pa = a.parts || [], pb = b.parts || [];
  console.log('PROBE ENTRY ' + id + ' (' + a.kind + '): parts ' + pa.length + ' / ' + pb.length);
  let shown = 0;
  for (let i = 0; i < Math.max(pa.length, pb.length) && shown < 6; i++) {
    if (JSON.stringify(pa[i]) === JSON.stringify(pb[i])) continue;
    shown++;
    const ms = s => { const k = String(s).indexOf(' M{'); return k < 0 ? [] : String(s).slice(k + 3, -1).split(';;'); };
    const A = ms(pa[i]), B = ms(pb[i]), SB = new Set(B), SA = new Set(A);
    console.log('  part ' + i + ' ' + String(pa[i]).split(' [')[0] + '\n    only local: ' + A.filter(x => !SB.has(x)).join(' | ').slice(0, 900) + '\n    only cold:  ' + B.filter(x => !SA.has(x)).join(' | ').slice(0, 900));
    // a part with keyed fields: name the fields that differ
    if (pa[i] && pb[i] && typeof pa[i] === 'object' && typeof pb[i] === 'object') {
      const ks = new Set(Object.keys(pa[i]).concat(Object.keys(pb[i])));
      const dk = [...ks].filter(k => JSON.stringify(pa[i][k]) !== JSON.stringify(pb[i][k]));
      console.log('    fields that differ: ' + dk.join(', '));
      for (const k of dk.slice(0, 4)) console.log('      ' + k + ': ' + short(pa[i][k]) + '  vs  ' + short(pb[i][k]));
    }
  }
}
console.log('PROBE: ' + n + ' entries differ');
