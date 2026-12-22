#!/usr/bin/env node
// crew_read.js - CREW-LOG (A0 21 Dec): THE PILOT AND THE PASSENGERS, READ FROM A FLIGHT LOG'S 'crew' EVENTS (src/viewer/crew_log.js).
//
//   node tools/crew_read.js <flydiy-flightlog-*.json> [--all]     (--all: every crew event, not only each flight's last)
//
// Per flight (a 'start' event to its 'end', or to the log's last crew event): what the build expected (the spec's pilots and pax,
// the card's crew rows) and, per body, the share of the flight's frames the MAIN pass drew it - with the share while its seat was
// on screen (the pilot's leaves out the cockpit view, where it is hidden on purpose) - and, when it was not drawn, why the last
// event says so: not built, not in the scene, hidden (and by which object), off the camera's layer, its material, or adrift from
// its seat. One line sums the log: "pilot drawn N % of flight frames, passengers ...". analyze_log.js and perf/log_read.js print
// these lines; GATE FLIGHTREC 8 reads a planted hidden pilot as 0 %.
// The logs are private: never committed, never sent to the cloud.
'use strict';

const pct = (a, b) => b > 0 ? Math.round(100 * a / b) : null;
const P = v => v == null ? '-' : v + ' %';

// the flights: each run of crew events from a 'start'; its last event carries the whole flight's counters
function flights(events) {
  const C = (events || []).filter(e => e && e[1] === 'crew' && e[3] && Array.isArray(e[3].seats)).sort((a, b) => a[0] - b[0]);
  const out = [];
  let cur = null;
  for (const e of C) {
    if (!cur || e[3].why === 'start') { cur = { t0: e[0], t1: e[0], events: [] }; out.push(cur); }
    cur.events.push(e); cur.t1 = e[0];
    if (e[3].why === 'end') cur = null;
  }
  for (const f of out) f.last = f.events[f.events.length - 1][3];
  return out;
}

// why a body was not drawn, from one event's row
function why(r) {
  if (!r.built) return 'not built (no body landed)';
  if (!r.scene) return 'not in the scene';
  if (!r.vis) return 'hidden' + (r.hid ? ' (' + r.hid + ')' : '') + (r.job ? ', ' + r.job : '');
  if (r.layer === 0) return 'off the main camera\'s layer';
  if (r.mat && r.mat !== 'ok') return 'material: ' + r.mat;
  if (r.off != null && r.off > 0.5) return 'adrift ' + r.off + ' m from its seat';
  return null;
}
const who = r => (r.role === 'pilot' ? 'pilot' : r.role === 'cop' ? 'co-pilot' : 'passenger') + (r.s != null ? ' seat ' + r.s : '') + ' (' + r.kind + (r.key ? ' ' + r.key : '') + ')';

// -> { lines: [...], summary: 'pilot drawn ...', flights: [{ t0, t1, frames, exp, bodies: [...] }] }
function read(log, opt) {
  const F = flights(log && log.events), lines = [], res = [];
  if (!F.length) return { lines: ['no crew events in this log (CREW-LOG, crew_log.js; ?reccrew=0 turns them off)'], summary: null, flights: [] };
  let pilF = 0, pilD = 0, paxF = 0, paxD = 0, paxN = 0, exPil = 0, exPax = 0, pilBodies = 0;
  for (const f of F) {
    const L = f.last, e = L.exp || {}, bodies = L.seats || [];
    lines.push('flight at ' + (f.t0 / 1000).toFixed(0) + ' s - ' + (f.t1 / 1000).toFixed(0) + ' s (page time): ' + L.f + ' frames (' + (L.fCock || 0) + ' in the cockpit view), camera '
      + (L.mode || '-') + '; expected ' + (e.pilots != null ? e.pilots : '?') + ' pilot(s), ' + (e.pax != null ? e.pax : '?') + ' passenger(s)'
      + (e.pilOn != null ? ', card pilOn ' + e.pilOn : '') + (e.occupied ? ', seats ' + e.occupied.join('') : ''));
    if (e.pilots != null) exPil += e.pilots;
    if (e.pax != null) exPax += e.pax;
    const fb = [];
    for (const r of bodies) {
      const a = pct(r.nDr, r.n), s = pct(r.nDrScr, r.nScr), w = why(r);
      lines.push('  ' + who(r) + ': drawn ' + P(a) + ' of its ' + r.n + ' frames, ' + P(s) + ' of the ' + r.nScr + ' with its seat on screen'
        + (w ? ' - NOW ' + w : r.drawn ? '' : ' - not drawn in the last frame') + (r.cam != null ? ', ' + r.cam + ' m from the camera' : ''));
      fb.push({ who: who(r), role: r.role, drawnPct: a, onScreenPct: s, frames: r.n, why: w });
      if (r.role === 'pilot') { pilF += r.n; pilD += r.nDr; pilBodies++; } else { paxF += r.n; paxD += r.nDr; paxN++; }
    }
    if (e.pilots > 0 && !bodies.some(r => r.role === 'pilot')) { lines.push('  PILOT EXPECTED, NO BODY FOUND (none live, none baked under the pilot\'s key)'); pilF += L.f; }
    if (opt && opt.all) for (const x of f.events) lines.push('    ' + (x[0] / 1000).toFixed(1) + ' s ' + x[3].why + ': ' + (x[3].seats || []).map(r => (r.role || '?') + (r.s || '') + (r.drawn ? '+' : '-') + (r.vis ? '' : ' hidden')).join(' '));
    res.push({ t0: f.t0, t1: f.t1, frames: L.f, exp: e, bodies: fb });
  }
  const summary = 'pilot drawn ' + P(pct(pilD, pilF)) + ' of flight frames' + (exPil && !pilBodies ? ' (expected, never found)' : '')
    + ', passengers ' + (paxN ? P(pct(paxD, paxF)) + ' (' + paxN + ' bodies)' : exPax ? 'expected ' + exPax + ', none found' : 'none aboard');
  return { lines, summary, flights: res };
}

if (require.main === module) {
  const fs = require('fs'), zlib = require('zlib');
  const argv = process.argv.slice(2), file = argv.find(a => !a.startsWith('--'));
  if (!file) { console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 13).map(l => l.replace(/^\/\/ ?/, '')).join('\n')); process.exit(1); }
  let buf = fs.readFileSync(file); if (/\.gz$/i.test(file)) buf = zlib.gunzipSync(buf);
  const R = read(JSON.parse(buf.toString('utf8')), { all: argv.includes('--all') });
  console.log('## THE CREW: ' + (R.summary || 'no crew events'));
  for (const l of R.lines) console.log(l);
}
module.exports = { read, flights, why };
