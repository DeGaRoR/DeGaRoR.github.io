#!/usr/bin/env node
// log_read.js - THE USER'S FLIGHT LOG, READ FOR THE PRESET PER CARD (WS-206, PERF-LEAD 12 Dec 2026).
//
//   node tools/perf/log_read.js <flydiy-flightlog-*.json> [--by state|preset|both] [--min N] [--json out.json]
//
// The user's goal (12 Dec): a steady 30 fps on every machine, ideally with Quick+ ground; the preset per card. A log
// says the SITUATION (where the plane was, which settings were on) and, since hotfix 164, WHO drew it:
//   1. THE SESSION: the card, the canvas, the settings as they changed ('gfx' events) and the render scale.
//   2. THE WORLD BY SITUATION x SETTINGS: frames, seconds, the frame interval's median / 95th percentile, the share over
//      34 ms (a 30 fps frame missed), the PACING (frames over 1.6 x the median of the 30 round them: the judder the user
//      calls "choppy" at an almost-30), the main thread's work and its render call, the GPU, the mirror, the shadows,
//      draws and triangles. Medians, never means (the user's rule). The situations: garage; on the ground stopped /
//      taxiing (< 12 m/s) / rolling; in the air below 150 m / above. '+water' when the water mirror drew that frame.
//   3. THE CENSUS ('census' events, every 10 s, flight_recorder.js LOG-CENSUS): per situation, the median over its
//      census frames of each owner's triangles and draws (per render target: the screen, the AA target, the mirror...),
//      the shadow pass apart, and the passes' sizes and MSAA. An owner that draws in some frames only (the mirror) also
//      shows how often and how much when it draws. The census keeps the top 30 owners by triangles a frame.
//   4. THE GRAPHICS MEMORY ('gpumem' events, every 10 s and at each setting change; Codex C19): live bytes by kind over
//      the session, the peak, and at the largest live total the owners and the 20 largest textures and targets.
//   5. THE GPU BY PASS (the log's gpuPasses table, under ?recgpu=pass): per situation, each pass's median ms.
//   6. THE FREEZES (over 1 s): how many, how long in all, the ten longest with their situation.
//   7. THE STEADY 20 ('pace' events, app.js STEADY-20): the time the fallback held the frame at an even 20 - A COST, never a
//      pass (the user, 14 Dec: "steady 30 remains our global objective"): the figure to drive to zero, per machine.
//   8. THE GRASS NOT THERE YET ('grass' events, rocks & ground's grass-trio, 15 Dec): per grass setting in force (k tufts, w far share, r reach; the
//      preset where an event has none) and speed, the share of the field's 16 m cells not
//      planted or not drawn yet, and how near the nearest one was. Ground not planted, not exactly bare grass: water and runway cells count too.
//   9. WHO FLEW ('simw' events, SIMW-LOG 15 Dec): the worker or the page's own solver (28-85 ms a frame on the 1660), and why.
//  10. THE LOADING SCREENS ('boot' events + the programs table; A0 15 Dec): each screen's length and the last three shader programs that came ready
//      under it - asked at, ready at, the wait - and the longest stretch in which none came ready, with the one that ended it. The 1660's pavement program: 84-112 s, alone at the end of every first roll-out.
// The later export of a session holds the earlier ones: read the last. The logs are private: never committed, never
// sent to the cloud. Frames flagged boot, away, held or not rendered are left out of 2, 3 and 5.
'use strict';
const fs = require('fs'), path = require('path');
const argv = process.argv.slice(2), file = argv.find(a => !a.startsWith('--') && /\.json$/i.test(a));
const opt = k => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : null; };
if (!file) { console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 26).map(l => l.replace(/^\/\/ ?/, '')).join('\n')); process.exit(1); }
const BY = opt('by') || 'both', MIN = +(opt('min') || 150), JSON_OUT = opt('json');

const log = JSON.parse(fs.readFileSync(file, 'utf8')), H = log.header || {}, Fr = log.frames || {}, N = (Fr.dt || []).length;
const FL = H.flags || { garage: 1, held: 4, away: 16, boot: 64, noRender: 256, notShown: 1024 };
const SKIP = (FL.held || 0) | (FL.away || 0) | (FL.boot || 0) | (FL.noRender || 0) | (FL.notShown || 0);
const col = k => Fr[k] || null, T = col('t'), DT = col('dt');
const q = (a, p) => { const b = a.filter(x => x === x && x != null); if (!b.length) return NaN; b.sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(p * b.length))]; };
const med = a => q(a, 0.5), r = (v, d) => v !== v || v == null ? null : +v.toFixed(d === undefined ? 1 : d);
const fmt = v => v !== v || v == null ? '-' : Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : Math.abs(v) >= 1e4 ? (v / 1e3).toFixed(0) + 'k' : v < 10 ? v.toFixed(1) : v.toFixed(0);
const events = (log.events || []).slice().sort((a, b) => a[0] - b[0]), out = { file: path.basename(file) };

// ---- 1. the session ----------------------------------------------------------------------------------------------
const gpuName = H.gpu ? String(H.gpu.unmaskedRenderer || H.gpu.renderer || '').replace(/^ANGLE \(|\)$/g, '').replace(/ Direct3D.*$/, '') : '?';
console.log('# ' + path.basename(file) + '\n  build ' + (H.build || '?') + ', ' + gpuName + ', canvas ' + (H.canvas ? H.canvas.w + 'x' + H.canvas.h + ' x' + H.canvas.pixelRatio : '?') +
  ', ' + N + ' frames, saved ' + (H.saved || '?') + '\n  settings at the save: ' + (H.gfx ? Object.entries(H.gfx).filter(([k]) => !/^(build|pv|fpsOwn)$/.test(k)).map(([k, v]) => k + ' ' + v).join(', ') : '?'));
// the settings as they changed: 'gfx' events ('preset = x', 'screen: k = v, ...'); the preset before the first is unknown
const urlPreset = (/[?&]gfx=([\w-]+)/.exec(H.url || '') || [])[1] || null;   // (opened with ?gfx=retro: the preset from the first frame)
const segs = [{ t: -Infinity, label: urlPreset ? urlPreset + ' (address)' : 'start', preset: urlPreset || '?' }];
for (const e of events) {
  if (e[1] === 'gfx' && typeof e[3] === 'string') {
    const s = e[3].replace(/^screen: /, ''), m = /(?:^|, )preset = ([\w-]+)/.exec(s), last = segs[segs.length - 1];
    const label = m && s.split(', ').length === 1 ? m[1] : (m ? m[1] + ' (' + s.replace(/,? ?preset = [\w-]+/, '').slice(0, 70) + ')' : last.preset + ' + ' + s.slice(0, 60));
    segs.push({ t: e[0], label, preset: m ? m[1] : last.preset });
  }
}
if (segs.length === 1 && H.gfx) segs[0].label = segs[0].preset = H.gfx.preset;
console.log('  settings over the session: ' + segs.map(s => (s.t === -Infinity ? '0' : Math.round(s.t / 1000)) + ' s ' + s.label).join(' | '));
const aas = events.filter(e => e[1] === 'aascale' && e[3]).map(e => Math.round(e[0] / 1000) + ' s x' + e[3].scale);
if (aas.length) console.log('  render scale: ' + aas.join(', '));
out.session = { build: H.build, gpu: gpuName, canvas: H.canvas, gfx: H.gfx, segments: segs.map(s => ({ t: s.t === -Infinity ? 0 : s.t, label: s.label })) };

// ---- 2. the world by situation x settings ------------------------------------------------------------------------
const segAt = t => { let k = 0; while (k + 1 < segs.length && segs[k + 1].t <= t) k++; return k; };
const AGL = col('agl'), SPD = col('spd'), MIR = col('mirror'), FLG = col('flags');
function stateOf(i) {
  const f = FLG ? FLG[i] : 0; if (f & SKIP) return null; if (f & (FL.garage || 1)) return 'garage';
  const a = AGL ? AGL[i] : NaN, s = SPD ? SPD[i] : NaN; let st;
  if (!(a === a)) st = 'world'; else if (a < 3) st = s < 1.5 ? 'ground stopped' : s < 12 ? 'ground taxi' : 'ground roll'; else st = a < 150 ? 'air < 150 m' : 'air';
  return MIR && MIR[i] > 0.5 ? st + ' +water' : st;
}
const groupOf = new Array(N), groups = new Map();
for (let i = 0; i < N; i++) {
  const st = stateOf(i); if (!st) continue; const sg = segs[segAt(T[i])].label;
  const key = BY === 'state' ? st : BY === 'preset' ? sg : st + ' | ' + sg; groupOf[i] = key;
  let g = groups.get(key); if (!g) groups.set(key, g = { key, st, sg, ix: [] }); g.ix.push(i);
}
const COLS = [['dt', 'dt'], ['work', 'work'], ['render', 'render'], ['gpu', 'gpu'], ['mirror', 'mirror'], ['shadow', 'shadow'], ['calls', 'draws'], ['tris', 'tris']];
const pacing = ix => { let j = 0, n = 0; for (const i of ix) { if (i < 15 || i + 15 >= N) continue; const w = []; for (let k = i - 15; k < i + 15; k++) w.push(DT[k]); n++; if (DT[i] > 1.6 * med(w)) j++; } return n ? 100 * j / n : NaN; };
console.log('\n## THE WORLD BY SITUATION' + (BY === 'state' ? '' : ' AND SETTINGS') + ' (medians; ms; groups under ' + MIN + ' frames left out)');
console.log('  ' + 'group'.padEnd(BY === 'state' ? 22 : 62) + 'frames'.padStart(7) + '    s' + '  p95' + ' >34ms' + ' pace' + COLS.map(c => c[1].padStart(7)).join(''));
out.groups = [];
for (const g of Array.from(groups.values()).sort((a, b) => (a.sg + '|' + a.st).localeCompare(b.sg + '|' + b.st))) {
  if (g.ix.length < MIN) continue;
  const dts = g.ix.map(i => DT[i]), secs = dts.reduce((s, v) => s + v, 0) / 1000, over = 100 * dts.filter(v => v > 34).length / dts.length, pace = pacing(g.ix);
  const m = {}; for (const [k] of COLS) m[k] = col(k) ? med(g.ix.map(i => Fr[k][i])) : NaN;
  console.log('  ' + g.key.slice(0, BY === 'state' ? 22 : 62).padEnd(BY === 'state' ? 22 : 62) + String(g.ix.length).padStart(7) + fmt(secs).padStart(5) + fmt(q(dts, 0.95)).padStart(5) + (over.toFixed(0) + '%').padStart(6) + (pace.toFixed(1) + '%').padStart(6) + COLS.map(([k]) => fmt(m[k]).padStart(7)).join(''));
  out.groups.push({ group: g.key, state: g.st, settings: g.sg, frames: g.ix.length, secs: r(secs), p95: r(q(dts, 0.95)), over34: r(over), pacing: r(pace), med: Object.fromEntries(COLS.map(([k, n]) => [n, r(m[k], 2)])) });
}

// the nearest frame of a moment, and its group
const frameAt = t => { let lo = 0, hi = N - 1; while (lo < hi) { const mid = (lo + hi) >> 1; if (T[mid] < t) lo = mid + 1; else hi = mid; } return lo; };
const groupAtT = t => { if (!N) return null; const i = frameAt(t); for (let d = 0; d < 30; d++) { if (groupOf[i + d]) return groupOf[i + d]; if (groupOf[i - d]) return groupOf[i - d]; } return null; };

// ---- 3. the census -------------------------------------------------------------------------------------------------
const census = events.filter(e => e[1] === 'census' && e[3] && e[3].main);
out.census = [];
if (!census.length) console.log('\n## THE CENSUS: none in this log (it came with hotfix 164, 12 Dec; ?reccensus=0 turns it off)');
else {
  console.log('\n## THE CENSUS: ' + census.length + ' frames counted (one every 10 s). Per group: the median over its census frames');
  // CENSUS-FIELD (A0 15 Dec): before the field's own label (cover_ring censusOwner), the grass field's and the lawn's tufts - tree-library
  // models - were counted in 'forest / tree library / leaves and bark': such a log's forest row is trees AND grass, never trees alone
  if (!census.some(c => (c.main || []).some(r => /^cover \/ (grass field|lawn) \//.test(r[1])))) console.log('  NOTE: no \'cover / grass field\' or \'cover / lawn\' row in this log: if it predates CENSUS-FIELD (15 Dec), its \'forest / tree library / leaves and bark\' row holds the grass field\'s tufts too (trees AND grass)');
  const byG = new Map(); for (const e of census) { const g = groupAtT(e[0]); if (!g) continue; (byG.get(g) || byG.set(g, []).get(g)).push(e[3]); }
  for (const [g, L] of byG) {
    if (L.length < 2) continue;
    const tot = k => med(L.map(c => c.tot ? c.tot[k] : NaN));
    console.log('\n  ' + g + ': ' + L.length + ' census frames | draws ' + fmt(tot('draws')) + ', triangles ' + fmt(tot('tris')) + ' | shadow pass ' + fmt(tot('shDraws')) + ' draws, ' + fmt(tot('shTris')) + ' triangles | geometry ' + fmt(tot('geoMB')) + ' MB, textures ' + fmt(tot('texMB')) + ' MB drawn | programs ' + fmt(med(L.map(c => c.progs))));
    // each owner's triangles and draws, per render target: the median over ALL the group's census frames (absent = 0)
    const own = new Map(); L.forEach((c, k) => { for (const row of c.main) { const key = row[0] + ' | ' + row[1]; let o = own.get(key); if (!o) own.set(key, o = { d: new Array(L.length).fill(0), t: new Array(L.length).fill(0), g: 0, x: 0 }); o.d[k] = row[2]; o.t[k] = row[3]; o.g = Math.max(o.g, row[4] || 0); o.x = Math.max(o.x, row[5] || 0); } });
    const rows = Array.from(own.entries()).map(([k, o]) => [k, med(o.t), med(o.d), o.g, o.x, o.t.filter(v => v > 0).length, med(o.t.filter(v => v > 0))]).sort((a, b) => b[1] - a[1] || b[6] - a[6]), tt = tot('tris');
    console.log('    ' + 'render target | owner'.padEnd(64) + 'triangles'.padStart(10) + '  share' + 'draws'.padStart(7) + ' geo KB'.padStart(8) + ' tex KB'.padStart(8) + '  when drawn: in N frames, triangles');
    for (const x of rows.slice(0, 15)) console.log('    ' + x[0].slice(0, 64).padEnd(64) + fmt(x[1]).padStart(10) + ((tt > 0 ? (100 * x[1] / tt).toFixed(0) : '-') + '%').padStart(7) + fmt(x[2]).padStart(7) + fmt(x[3]).padStart(8) + fmt(x[4]).padStart(8) + (x[5] < L.length ? '  ' + x[5] + ' of ' + L.length + ', ' + fmt(x[6]) : ''));
    const sh = new Map(); L.forEach((c, k) => { for (const row of c.shadow || []) { let o = sh.get(row[0]); if (!o) sh.set(row[0], o = { d: new Array(L.length).fill(0), t: new Array(L.length).fill(0) }); o.d[k] = row[1]; o.t[k] = row[2]; } });
    const shr = Array.from(sh.entries()).map(([k, o]) => [k, med(o.t), med(o.d)]).sort((a, b) => b[1] - a[1]).slice(0, 6);
    if (shr.length) console.log('    shadow pass: ' + shr.map(x => x[0].slice(0, 40) + ' ' + fmt(x[1]) + ' tris / ' + fmt(x[2]) + ' draws').join('; '));
    const ps = new Map(); for (const c of L) for (const [k, v] of Object.entries(c.passes || {})) (ps.get(k) || ps.set(k, []).get(k)).push(v);
    if (ps.size) console.log('    render targets: ' + Array.from(ps.entries()).map(([k, V]) => k + (V[0][2] ? ' ' + V[0][2] + 'x' + V[0][3] + (V[0][4] ? ' msaa' + V[0][4] : '') : '') + ' ' + fmt(med(V.map(v => v[1]))) + ' tris/' + fmt(med(V.map(v => v[0]))) + ' draws' + (V.length < L.length ? ' (in ' + V.length + ' of ' + L.length + ')' : '')).join('; '));
    out.census.push({ group: g, frames: L.length, tot: { draws: tot('draws'), tris: tot('tris'), shDraws: tot('shDraws'), shTris: tot('shTris'), geoMB: tot('geoMB'), texMB: tot('texMB') }, owners: rows.slice(0, 30), shadow: shr });
  }
}

// ---- 4. the graphics memory ----------------------------------------------------------------------------------------
const mem = events.filter(e => e[1] === 'gpumem' && e[3] && e[3].live);
const MB = b => b / 1048576, liveOf = s => (s.live.textures || 0) + (s.live.buffers || 0) + (s.live.targets || 0);
if (!mem.length) console.log('\n## THE GRAPHICS MEMORY: none in this log (Codex C19 came with hotfix 164, 12 Dec; ?recmem=0 turns it off)');
else {
  console.log('\n## THE GRAPHICS MEMORY: ' + mem.length + ' snapshots (MB live: textures + buffers + render targets; what the page asked of the driver, not what the driver holds)');
  const pick = [0]; let big = 0; mem.forEach((e, k) => { if (liveOf(e[3]) > liveOf(mem[big][3])) big = k; if (e[3].reason === 'setting') pick.push(k); });
  pick.push(big, mem.length - 1); const seen = new Set();
  for (const k of pick.sort((a, b) => a - b)) { if (seen.has(k)) continue; seen.add(k); const e = mem[k], s = e[3];
    console.log('  ' + (Math.round(e[0] / 1000) + ' s').padStart(7) + ' ' + String(s.reason).padEnd(9) + ' live ' + MB(liveOf(s)).toFixed(0).padStart(5) + ' (tex ' + MB(s.live.textures || 0).toFixed(0) + ', buf ' + MB(s.live.buffers || 0).toFixed(0) + ', rt ' + MB(s.live.targets || 0).toFixed(0) + '), peak so far ' + MB(s.peak || 0).toFixed(0) + (groupAtT(e[0]) ? '  [' + groupAtT(e[0]) + ']' : '') + (k === big ? '  <- the largest' : '')); }
  const s = mem[big][3];
  console.log('  at the largest (' + Math.round(mem[big][0] / 1000) + ' s), by owner: ' + Object.entries(s.owners || {}).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => k + ' ' + MB(v).toFixed(0)).join(', '));
  console.log('  the largest textures and targets: ' + (s.top || []).slice(0, 12).map(t => t.owner + ' ' + t.width + 'x' + t.height + (t.depth > 1 ? 'x' + t.depth : '') + ' ' + t.format + ' ' + MB(t.bytes).toFixed(0) + ' MB').join('; '));
  if (s.unknownLevels) console.log('  (' + s.unknownLevels + ' texture levels of an unknown format: their bytes are not counted)');
  const w = mem.filter(e => groupAtT(e[0]) && !/^garage/.test(groupAtT(e[0]).split(' | ').pop()));
  if (w.length > 6) { const a = w[0], b = w[w.length - 1], min = (b[0] - a[0]) / 60000; console.log('  in the world: ' + MB(liveOf(a[3])).toFixed(0) + ' -> ' + MB(liveOf(b[3])).toFixed(0) + ' MB over ' + min.toFixed(0) + ' min (' + (min > 0 ? ((MB(liveOf(b[3])) - MB(liveOf(a[3]))) / min).toFixed(1) : '-') + ' MB a minute)'); }
  out.memory = { snapshots: mem.length, largest: { t: mem[big][0], liveMB: r(MB(liveOf(s))), peakMB: r(MB(s.peak || 0)), owners: s.owners, top: s.top } };
}

// ---- 5. the GPU by pass --------------------------------------------------------------------------------------------
const GP = log.gpuPasses;
if (!GP || !GP.rows || !GP.rows.length) console.log('\n## THE GPU BY PASS: not in this log (the page needs ?recgpu=pass)');
else {
  const L = GP.labels, W = 2 + 3 * L.length, byG = new Map();
  for (const row of GP.rows) { const g = groupAtT(row[0]); if (!g) continue; (byG.get(g) || byG.set(g, []).get(g)).push(row); }
  console.log('\n## THE GPU BY PASS: ' + GP.rows.length + ' frames timed (one in ' + GP.every + ', ' + (GP.lost || 0) + ' lost). Median ms per pass, and the sum');
  console.log('  ' + 'group'.padEnd(46) + 'n'.padStart(5) + L.map(l => l.slice(0, 11).padStart(12)).join('') + '      sum');
  out.passes = [];
  for (const [g, R] of byG) { if (R.length < 8 || R[0].length < W) continue;
    const ms = L.map((l, k) => med(R.map(x => x[2 + k]))), sum = med(R.map(x => L.reduce((s, l, k) => s + (x[2 + k] || 0), 0)));
    console.log('  ' + g.slice(0, 46).padEnd(46) + String(R.length).padStart(5) + ms.map(v => fmt(v).padStart(12)).join('') + fmt(sum).padStart(9));
    out.passes.push({ group: g, frames: R.length, ms: Object.fromEntries(L.map((l, k) => [l, r(ms[k], 2)])), sum: r(sum, 2) }); }
}

// ---- 5b. THE A/B SWEEP (?absweep=garage|strip|lake, src/viewer/ab_sweep.js, 14 Dec): each marked segment's medians, paused
// frames kept (the strip and lake sweeps pause the flight; boot, away, not rendered and not shown still left out) ------------
const SW = events.filter(e => e[1] === 'absweep' && typeof e[3] === 'string').map(e => { try { return [e[0], JSON.parse(e[3])]; } catch (x) { return null; } }).filter(Boolean);
if (SW.length) {
  const SK2 = SKIP & ~(FL.held || 0), segsW = [];
  for (let k = 0; k < SW.length; k++) { const [t, d] = SW[k]; if (d.phase !== 'start') continue; const e = SW.slice(k + 1).find(x => x[1].phase === 'end' && x[1].cond === d.cond); if (e) { const u = SW.slice(k + 1).find(x => x[1].phase === 'undo' && x[1].cond === d.cond); segsW.push({ cond: d.cond, t0: t, t1: e[0], ok: d.ok, view: d.view, screen: d.screenMs, back: u ? u[1].screenMs : null }); } }
  const sweepK = (SW.find(x => x[1].phase === 'begin') || [0, {}])[1].cond || '?', done = SW.find(x => x[1].phase === 'done');
  console.log('\n## THE A/B SWEEP (' + sweepK + '): ' + segsW.length + ' segments' + (done ? ', ended "' + done[1].cond + '"' : ', NOT ENDED') + '. Medians; ms');
  console.log('  ' + 'condition'.padEnd(34) + 'frames'.padStart(7) + '  p95' + ' >34ms' + COLS.map(c => c[1].padStart(7)).join('') + ' render95' + '  screen s in/out' + (GP && GP.labels ? '   GPU by pass: ' + GP.labels.join(' / ') : ''));
  out.sweep = { kind: sweepK, segments: [] };
  for (const s of segsW) {
    const ix = []; for (let i = frameAt(s.t0); i < N && T[i] <= s.t1; i++) if (!(FLG && FLG[i] & SK2)) ix.push(i);
    if (!ix.length) { console.log('  ' + s.cond.slice(0, 34).padEnd(34) + '      0'); continue; }
    const dts = ix.map(i => DT[i]), m = {}; for (const [k] of COLS) m[k] = col(k) ? med(ix.map(i => Fr[k][i])) : NaN;
    const s95 = col('render') ? q(ix.map(i => Fr.render[i]), 0.95) : NaN;   // (p95 beside the median, A0 15 Dec)
    let pm = null; if (GP && GP.rows) { const R = GP.rows.filter(x => x[0] >= s.t0 && x[0] <= s.t1); if (R.length >= 3) pm = GP.labels.map((l, k) => med(R.map(x => x[2 + k]))); }
    console.log('  ' + (s.cond + (s.ok === false ? ' (FAILED)' : '')).slice(0, 34).padEnd(34) + String(ix.length).padStart(7) + fmt(q(dts, 0.95)).padStart(5) + ((100 * dts.filter(v => v > 34).length / dts.length).toFixed(0) + '%').padStart(6) +
      COLS.map(([k]) => fmt(m[k]).padStart(7)).join('') + fmt(s95).padStart(9) + ('  ' + (s.screen == null ? '-' : (s.screen / 1000).toFixed(1)) + ' / ' + (s.back == null ? '-' : (s.back / 1000).toFixed(1))).padEnd(17) + (pm ? '   ' + pm.map(v => fmt(v)).join(' / ') : ''));
    out.sweep.segments.push({ cond: s.cond, ok: s.ok, screenMs: s.screen == null ? null : s.screen, backMs: s.back == null ? null : s.back, frames: ix.length, view: s.view, p95: r(q(dts, 0.95)), render95: r(s95, 2), med: Object.fromEntries(COLS.map(([k, n]) => [n, r(m[k], 2)])), passes: pm && Object.fromEntries(GP.labels.map((l, k) => [l, r(pm[k], 2)])) });
  }
}

// ---- 6. the freezes ------------------------------------------------------------------------------------------------
const fz = events.filter(e => e[1] === 'freeze' && e[2] > 1000).sort((a, b) => b[2] - a[2]);
console.log('\n## THE FREEZES over 1 s: ' + fz.length + ', ' + (fz.reduce((s, e) => s + e[2], 0) / 1000).toFixed(0) + ' s in all');
for (const e of fz.slice(0, 10)) {
  const t0 = e[0] - e[2], near = new Map(); for (const x of events) { if (x[0] < t0 - 200) continue; if (x[0] > e[0] + 200) break; if (/^(freeze|longtask|loaf|census|gpumem)$/.test(x[1])) continue; near.set(x[1], (near.get(x[1]) || 0) + 1); }
  const i = N ? frameAt(t0) : -1, st = i >= 0 ? (stateOf(i) || (FLG && FLG[i] & (FL.boot || 64) ? 'loading' : 'held/hidden')) : '?';
  console.log('  ' + (Math.round(t0 / 1000) + ' s').padStart(7) + (e[2] / 1000).toFixed(1).padStart(6) + ' s  ' + st.padEnd(16) + ' ' + Array.from(near.entries()).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([k, n]) => k + (n > 1 ? ' x' + n : '')).join(', '));
}
out.freezes = { over1s: fz.length, secs: r(fz.reduce((s, e) => s + e[2], 0) / 1000), top: fz.slice(0, 10).map(e => [e[0], e[2]]) };
// ---- 7. THE STEADY 20 (app.js STEADY-20, 14 Dec): the fallback's time - a cost to drive to zero, never a pass ----------
{
  const pe = events.filter(e => e[1] === 'pace' && e[3] && (e[3].to === 20 || e[3].to === 30));
  const tEnd = T && T.length ? T[T.length - 1] : (events.length ? events[events.length - 1][0] : 0), tBeg = T && T.length ? T[0] : 0;
  let at = null, held = 0, spells = 0, trials = 0;
  for (const e of pe) { if (e[3].to === 20) { if (e[3].trial) trials++; if (at == null) { at = e[0]; spells++; } } else if (at != null) { held += e[0] - at; at = null; } }
  if (at != null) held += tEnd - at;
  const span = Math.max(1e-9, (tEnd - tBeg) / 1000);
  held /= 1000;   // events and frames on the page clock (ms)
  out.steady20 = { s: r(held, 0), share: r(held / span, 3), spells, failedTrials: trials };
  console.log('\n## THE STEADY 20 (the fallback: a COST, never a pass - the target stays a steady 30): ' + (pe.length
    ? (held).toFixed(0) + ' s at an even 20 (' + (100 * held / span).toFixed(1) + ' % of the session), ' + spells + ' spell(s), ' + trials + ' failed trial(s) of 30'
    : 'never engaged (or a log from before 14 Dec)'));
}

// ---- 8. the grass not there yet ('grass': c cells in reach, m not planted, l planted but not drawn, d m to the nearest of those, v m/s, h m) ----------
{
  const ge = events.filter(e => e[1] === 'grass' && e[3] && e[3].c > 0), G = new Map();
  const presetAt = t => { let p = segs[0].preset; for (const x of segs) { if (x.t > t) break; p = x.preset; } return p; };
  for (const e of ge) { const d = e[3], v = d.v, b = v < 12 ? '0 under 12' : v < 20 ? '1 12-20' : v < 30 ? '2 20-30' : '3 over 30', k = (d.k != null || d.r != null ? 'tufts ' + d.k + ', far ' + d.w + ', to ' + d.r + ' m' : presetAt(e[0])) + ' | ' + b; if (!G.has(k)) G.set(k, []); G.get(k).push(d); }
  console.log('\n## THE GRASS NOT THERE YET (share of its 16 m cells; water and runway cells count when not planted yet)');
  if (!ge.length) console.log('  no grass event: a build without it, the grass off, Retro, or never low enough - it does not mean nothing was missing');
  else {
    console.log('  ' + 'grass in force (or preset) | m/s'.padEnd(44) + 'events  missing p50 / p95   with a gap   nearest gap, m: least / p50');
    out.grass = {};
    for (const k of Array.from(G.keys()).sort()) { const R = G.get(k), sh = R.map(d => ((d.m || 0) + (d.l || 0)) / d.c), ds = R.map(d => d.d).filter(d => d != null && d === d), gap = sh.filter(x => x > 0).length;
      out.grass[k] = { n: R.length, p50: r(med(sh), 3), p95: r(q(sh, 0.95), 3), withGap: gap, nearest: ds.length ? r(Math.min(...ds)) : null, nearestP50: r(med(ds)) };
      console.log('  ' + k.replace(/\| \d /, '| ').padEnd(44) + String(R.length).padStart(6) + ((100 * med(sh)).toFixed(1) + ' % / ' + (100 * q(sh, 0.95)).toFixed(1) + ' %').padStart(20) + String(gap).padStart(13) + (ds.length ? Math.min(...ds).toFixed(0) + ' / ' + med(ds).toFixed(0) : '-').padStart(22)); }
  }
}
// ---- 9. who flew: the worker or the page's own solver ---------------------------------------------------------------------------------------------
{
  const se = events.filter(e => e[1] === 'simw' && e[3]);
  console.log('\n## WHO FLEW: ' + (se.length ? '' : 'no simw event (a build before it)'));
  for (const e of se) console.log('  ' + (Math.round(e[0] / 1000) + ' s').padStart(7) + (e[3].flown === 'worker' ? '  the worker' : '  THE PAGE ITSELF' + (e[3].wasLive ? ' (the worker had it and lost it)' : '') + ' - ' + e[3].reason));
  if (se.length) out.simw = se.map(e => [e[0], e[3]]);
}

// ---- 10. the loading screens, and the last programs each one waited for -------------------------------------------------------------------------------
{
  const be = events.filter(e => e[1] === 'boot' && typeof e[3] === 'string'), S = [], PR = (log.programs || []).filter(p => p && p.readyT != null); let cur = null;
  const tEnd = T && T.length ? T[T.length - 1] : (events.length ? events[events.length - 1][0] : 0);
  for (const e of be) { const [st, ...w] = e[3].split(' '), what = w.join(' ');
    // (the log's first word may come as late as the garage's first frames: that screen began with the page)
    if (!cur) { if (st === 'gone') { if (!S.length) S.push({ what, a: 0, b: e[0], first: true }); continue; } cur = { what, a: S.length ? e[0] : 0, b: null, first: !S.length }; S.push(cur); }
    if (st === 'landing') cur.land = e[0]; else cur.what = what; if (st === 'gone') { cur.b = e[0]; cur = null; } }
  const sec = v => (v / 1000).toFixed(1), nameOfP = p => ([].concat(p.own || [])[0] || p.name || p.type || '?') + (p.relink ? ' (again)' : '');
  console.log('\n## THE LOADING SCREENS (length; the programs made ready under it, and the last three: asked at -> ready at, the wait)');
  if (!S.length) console.log('  none in this log');
  out.screens = [];
  for (const x of S) { const b = x.b == null ? tEnd : x.b, R = PR.filter(p => p.readyT >= x.a && p.readyT <= b + 50).sort((p, q) => p.readyT - q.readyT), last = R.slice(-3).reverse();
    // the longest stretch with nothing coming ready, and the program that ended it: the one the screen waited for
    let alone = 0, ender = null, prev = x.a; for (const p of R) { if (p.readyT - prev > alone) { alone = p.readyT - prev; ender = p; } prev = p.readyT; }
    console.log('  ' + (Math.round(x.a / 1000) + ' s').padStart(7) + ' ' + x.what.padEnd(12) + (sec(b - x.a) + ' s').padStart(9) + (x.b == null ? ' (still up at the end of the log)' : '') + (x.first ? ' (from the page\'s start)' : '') + ', ' + R.length + ' programs' + (alone > 1000 ? '; longest stretch with none ready ' + sec(alone) + ' s, ended by ' + nameOfP(ender).slice(0, 60) + ' (asked ' + sec(ender.t) + ', waited ' + sec(ender.readyT - ender.t) + ' s)' : ''));
    for (const p of last) console.log('            ' + (sec(p.t) + ' -> ' + sec(p.readyT)).padEnd(18) + (sec(p.readyT - p.t) + ' s').padStart(8) + '  ' + nameOfP(p).slice(0, 80));
    out.screens.push({ what: x.what, t: r(x.a), s: r((b - x.a) / 1000), open: x.b == null, programs: R.length, longestGapS: r(alone / 1000), gapEndedBy: ender ? { own: nameOfP(ender), asked: r(ender.t), waitS: r((ender.readyT - ender.t) / 1000) } : null, last: last.map(p => ({ own: nameOfP(p), asked: r(p.t), ready: r(p.readyT), waitS: r((p.readyT - p.t) / 1000) })) }); }
}

if (JSON_OUT) { fs.writeFileSync(JSON_OUT, JSON.stringify(out, null, 1)); console.log('\n(written ' + JSON_OUT + ')'); }
