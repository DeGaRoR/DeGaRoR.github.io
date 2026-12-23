#!/usr/bin/env node
// snd_read.js - SND-LOG (the user 22 Dec: "the logs should account for the sound as well, what's playing, what's been
// selected, what's been clicked"): THE SOUND, READ FROM A FLIGHT LOG (header.audio and the 'snd' events, audio.js SND-LOG).
//
//   node tools/snd_read.js <flydiy-flightlog-*.json[.gz]> [--all]     (--all: every level sample, not only the changes)
//
// Prints: the sound's state at its start (the context, the worklet and why not, every volume and switch, the music and the
// station) and at the save; then, in page time, every setting changed (old -> new, where, by what), every song started and
// by whom, the stations, the skips, Radio Jolene's breaks (the voice's volume), the engine voice (built, silent and why,
// cranking, running, stopped), the silences (hidden / paused / unfocused); and the buses' levels every 5 s (a line when
// the picture changes: a bus that goes silent or comes back). One line sums it: "sound: <state>, engine voice <..>, music
// <..>". analyze_log.js prints these lines; GATE FLIGHTREC reads a scripted session.
// The logs are private: never committed, never sent to the cloud.
'use strict';

const f3 = x => (x == null ? '-' : Math.round(x * 100) + ' %');
const ts = t => (t == null ? '?' : (t / 1000).toFixed(1) + ' s');
const VOL = ['master', 'engine', 'aircraft', 'environment', 'music', 'interface'];

function stateLine(s) {
  if (!s) return 'no state';
  const st = s.settings || {}, parts = [s.state + (s.ctx ? ' (context ' + s.ctx + ')' : '')];
  if (s.worklet === false) parts.push('NO WORKLET: ' + (s.noWorklet || '?') + ' - no engine, propeller or wind voices');
  if (s.state === 'off' && s.why) parts.push(s.why);
  if (Object.keys(st).length) {
    parts.push(VOL.filter(k => k in st).map(k => k + ' ' + f3(st[k])).join(', '));
    parts.push('music in flight ' + (st.musicFlight ? 'on' : 'off') + ', while loading ' + (st.musicLoading ? 'on' : 'off') + ', in the garage ' + (st.musicGarage ? 'on' : 'off') +
      ', mute unfocused ' + (st.muteUnfocused ? 'on' : 'off') + ', headset ' + (st.headset ? 'on' : 'off'));
  }
  if (s.music) parts.push('station ' + s.music.station + ', ' + (s.music.playing ? 'playing ' + s.music.playing + ' (' + s.music.context + ')' : 'no song') + (s.music.talk === false ? ', Jolene\'s talk off' : ''));
  if (s.where) parts.push('in the ' + s.where);
  if (s.silent) parts.push('SILENT (' + (s.hidden ? 'hidden' : s.held ? 'paused' : !s.focused ? 'unfocused' : '?') + ')');
  return parts.join('; ');
}

function read(log, opt) {
  opt = opt || {};
  const H = (log && log.header) || {}, A = H.audio || null, lines = [];
  const E = ((log && log.events) || []).filter(e => e && e[1] === 'snd' && e[3]).sort((a, b) => a[0] - b[0]);
  if (!A && !E.length) return { summary: null, lines: ['no sound in this log (SND-LOG: a build before 22 Dec, or ?rec=0)'], events: 0 };
  const se = E.find(e => e[3].what === 'start'), start = (A && A.start) || (se ? se[3].state : null);
  lines.push('at the start: ' + (start ? stateLine(start) : 'the sound never started (no click or key yet, or switched off)'));
  if (A && A.now) lines.push('at the save:  ' + stateLine(A.now));
  let engine = null, songs = 0, lastLv = null;
  const C = { set: 0, music: 0, station: 0, skip: 0, radio: 0, silent: 0, level: 0 };
  for (const e of E) {
    const d = e[3], w = d.what, t = ts(d.atMs != null ? d.atMs : e[0]);
    C[w] = (C[w] || 0) + 1;
    if (w === 'set') lines.push(t + '  set ' + d.k + ' ' + (VOL.indexOf(d.k) >= 0 ? f3(d.from) + ' -> ' + f3(d.to) : (d.from ? 'on' : 'off') + ' -> ' + (d.to ? 'on' : 'off')) +
      (d.where ? ' in the ' + d.where : '') + ' (' + (d.via || '?') + ')');
    else if (w === 'music') { songs++; lines.push(t + '  song ' + d.track + ' on ' + d.station + ' (' + d.context + ', ' + (d.by || '?') + ')'); }
    else if (w === 'station') lines.push(t + '  station ' + d.from + ' -> ' + d.to + ' (' + (d.by || '?') + ')');
    else if (w === 'skip') lines.push(t + '  skip (' + (d.by || '?') + ')');
    else if (w === 'radio') lines.push(t + '  Radio Jolene ' + (d.tuneIn ? 'tune-in' : 'break') + ', voice at ' + f3(d.voiceVol) + ' (master ' + f3(d.master) + ' x music ' + f3(d.music) + ')');
    else if (w === 'engine') { engine = d; lines.push(t + '  engine voice ' + d.voice + (d.why ? ': ' + d.why : '') + (d.engines ? ' - ' + d.engines.join(', ') : '') + (d.rpm != null ? ' at ' + d.rpm + ' rpm' : '')); }
    else if (w === 'silent') lines.push(t + '  ' + (d.on ? 'silent: ' + d.why : 'sound back'));
    else if (w === 'start') { if (d.state && d.state !== start) lines.push(t + '  sound started: ' + stateLine(d.state)); else lines.push(t + '  sound started' + (d.error ? ' - ' + d.error : '')); }
    else if (w === 'level') {
      // a line when the picture changes (a bus silent or back, the context's state, where) - or every one with --all
      const quiet = Object.keys(d.rms || {}).filter(b => d.rms[b] <= -90).sort().join(','), key = d.ctx + '|' + d.where + '|' + quiet + '|' + (Object.keys(d.rms || {}).length ? 1 : 0);
      if (opt.all || key !== lastLv) {
        const bs = Object.keys(d.gain || {});
        lines.push(t + '  levels (' + d.where + ', ' + d.ctx + '): ' + bs.map(b => b + ' x' + d.gain[b] + (d.rms && d.rms[b] != null ? ' ' + d.rms[b] + ' dB' : '')).join(', '));
        lastLv = key;
      }
    }
  }
  const st = start || (A && A.now);
  const summary = 'sound: ' + (st ? st.state + (st.worklet === false ? ', NO WORKLET (' + (st.noWorklet || '?') + ')' : '') : 'never started') +
    ', engine voice ' + (engine ? engine.voice + (engine.why ? ' (' + engine.why + ')' : '') : st && st.worklet === false ? 'silent' : 'no event') +
    ', ' + songs + ' song' + (songs === 1 ? '' : 's') + ', ' + C.set + ' setting change' + (C.set === 1 ? '' : 's') + ', ' + C.radio + ' radio break' + (C.radio === 1 ? '' : 's');
  return { summary, lines, events: E.length, counts: C };
}

if (require.main === module) {
  const fs = require('fs'), zlib = require('zlib');
  const argv = process.argv.slice(2), file = argv.find(a => !a.startsWith('--'));
  if (!file) { console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 13).map(l => l.replace(/^\/\/ ?/, '')).join('\n')); process.exit(1); }
  let buf = fs.readFileSync(file); if (/\.gz$/i.test(file)) buf = zlib.gunzipSync(buf);
  const R = read(JSON.parse(buf.toString('utf8')), { all: argv.includes('--all') });
  console.log(R.summary || '(no summary)'); for (const l of R.lines) console.log('  ' + l);
}
module.exports = { read, stateLine };
