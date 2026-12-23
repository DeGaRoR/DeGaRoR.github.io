#!/usr/bin/env node
// FINAL PROBE (WS-109, the user 29 Nov: "the final approach is almost always too short, there's a sharp turn right before
// landing ... the pilot does not accept to sink much more than -2.5/3 m/s ... adds throttle in the last turn before final,
// which puts it systematically on top of its trajectory ... misses and goes around again and again"; the Chinook on 02/20
// "lands on 3rd try, far away from the touchdown point, with almost no flaring").
//
//   node tools/final_probe.js [--set fleet|chinook|all] [--cells k:to:profile,...] [--core file] [--out dir] [--json file]
//
// Each cell is one pilot_trace.js flight (its own process, one at a time) on Jolene; its 0.1 s CSV is read per APPROACH
// (each FINAL): the base-to-final turn (the bank run before the wings stay level 5 s), the ROLL-OUT (the straight final:
// metres and seconds to the aim, the height), the turn's bank peak and its power against the 10 s before it, the most
// sink flown and commanded on the final, the height over the slope at the roll-out / the 300 ft gate / its worst, and how
// the approach ended (landed, gone round). The flight: go-arounds, the touchdown past the aim, the sink at the touch.
'use strict';
const path = require('path'), fs = require('fs'), os = require('os');
const { spawnSync } = require('child_process');
const T = __dirname, B = path.join(T, '..', 'builds');
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };

const PLANES = {
  cub: path.join(B, 'cub_2026-09-20_corrected.json'),
  c172: path.join(B, 'cessna172r_2026-11-08.json'),
  jodel: path.join(B, 'jodel_2026-09-20_corrected.json'),
  pc6: path.join(B, 'candidates', 'pc6_drafting_2026-11-11.json'),
  chinook: path.join(B, 'chinook_2026-09-21_corrected.json'),
  lazair: path.join(T, 'fixtures', 'test_copies', 'lazair_user_2026-11-24.json'),
  pa18f: path.join(B, 'pa18_floats_2026-10-23.json'),
  rufus: path.join(B, 'rufus_2026-10-18_certified.json'),
};
const SETS = {
  // the user's case (29 Nov): the Chinook AP-routed onto 02/20 (w2), from the village (w3) and the cabin strip (w1). (Off HOME
  // it does not take off on the base core: 0.23 m/s2 on HOME's roll, a rejected take-off - not this chantier's, said to A0)
  chinook: ['chinook:w2:student:w3', 'chinook:w2:expert:w3', 'chinook:w2:student:w1', 'chinook:w2:expert:w1'],
  slope: ['jodel:w4:student', 'jodel:w4:expert'],   // WS-112: the user's Jodel onto Mountainside Strip
  slopeForced: ['jodel:w4:expert:HOME:cap0.12'],      // WS-112's forced case: the roll's power capped - it must stop braked, never roll back
  // the user's case flown as the game flies it: the Chinook AP-routed HOME > 02/20 (w2) (on master's physics until L40R's
  // take-off is explained - A0 29 Nov); ...and on the game's default day, the light breeze the user's page flew (FLAGSHIP 29 Nov:
  // in calm node air the same card lands first time; the page went round twice from finals begun 142-144 m up)
  accept: ['chinook:w2:student:HOME', 'chinook:w2:expert:HOME'],
  acceptBreeze: ['chinook:w2:student:HOME:breeze', 'chinook:w2:expert:HOME:breeze', 'chinook:HOME:expert:HOME:breeze', 'chinook:HOME:student:HOME:breeze'],
  fleet: ['cub:HOME:student', 'cub:HOME:expert', 'c172:HOME:student', 'c172:HOME:expert', 'jodel:HOME:student', 'jodel:HOME:expert',
    'pc6:HOME:student', 'pc6:HOME:expert', 'chinook:w2:student:w2', 'chinook:w2:expert:w2', 'lazair:HOME:student', 'lazair:HOME:expert',
    'pa18f:SEA:student:SEA', 'pa18f:SEA:expert:SEA'],   // (the floatplane: Greywater Dock's circuit)
};
SETS.all = SETS.chinook.concat(SETS.fleet);

const COLS = ['t', 'ph', 'agl', 'aglT', 'V', 'vs', 'pitch', 'bank', 'e', 'xt', 's', 'thr', 'de', 'dr', 'flap', 'off', 'above', 'rem', 'onG', 'x', 'z', 'hdotC', 'Vc', 'wK', 'thC'];
const num = v => (v === '' || v == null ? null : +v);
const r1 = v => v == null || !isFinite(v) ? null : Math.round(v * 10) / 10;
const r0 = v => v == null || !isFinite(v) ? null : Math.round(v);

function readCsv(f) {
  const L = fs.readFileSync(f, 'utf8').trim().split(/\r?\n/);
  const rows = [];
  for (const l of L) {
    const a = l.split(','); if (a.length < 20 || isNaN(+a[0])) continue;
    const o = {}; COLS.forEach((k, i) => { o[k] = k === 'ph' ? a[i] : num(a[i]); }); rows.push(o);
  }
  return rows;
}

// one approach: rows[i0..i1) the FINAL phase; the turn is read back from the roll-out
function approach(rows, i0, i1) {
  const LEVEL = 5, HOLD = 50;   // |bank| under 5 deg for 5 s (50 rows of 0.1 s) = rolled out
  let iR = -1;
  for (let i = Math.max(0, i0 - 600); i < i1; i++) {
    if (Math.abs(rows[i].bank) >= LEVEL) continue;
    let ok = true; for (let j = i; j < Math.min(i1, i + HOLD); j++) if (Math.abs(rows[j].bank) >= LEVEL) { ok = false; break; }
    if (ok && i + HOLD <= i1 && i >= i0 - 5) { iR = i; break; }     // (rolled out at or after the FINAL's start)
  }
  const end = rows[i1] ? rows[i1].ph : 'END';
  const A = { t0: r1(rows[i0].t), how: end };
  // the turn: the bank run before the roll-out (or before the end if never rolled out)
  const iE = iR >= 0 ? iR : i1 - 1;
  let iT = iE; while (iT > 0 && (Math.abs(rows[iT - 1].bank) >= LEVEL || iE - iT < 10) && iE - iT < 900) iT--;
  let bk = 0, thrS = 0, n = 0, thrMax = 0;
  for (let i = iT; i <= iE; i++) { bk = Math.max(bk, Math.abs(rows[i].bank)); thrS += rows[i].thr; thrMax = Math.max(thrMax, rows[i].thr); n++; }
  let thrB = 0, nB = 0; for (let i = Math.max(0, iT - 100); i < iT; i++) { thrB += rows[i].thr; nB++; }
  A.turn = { s: r1(rows[iE].t - rows[iT].t), bank: r0(bk), thr: n ? +(thrS / n).toFixed(2) : null, thrMax: +thrMax.toFixed(2), thrBefore: nB ? +(thrB / nB).toFixed(2) : null,
    dh: r1(rows[iE].agl - rows[iT].agl), aboveIn: r1(rows[iT].above), aboveOut: r1(rows[iE].above) };
  if (iR >= 0) {
    const R = rows[iR], V = R.V || 1;
    A.rollout = { m: r0(R.rem), s: r1(R.rem / V), agl: r0(R.agl), above: r1(R.above) };
  } else A.rollout = null;
  // the final from the roll-out: the sink flown / commanded, the height over the slope
  let vsMin = 0, cmdMin = 0, abMax = -1e9, gate = null;
  for (let i = iR >= 0 ? iR : i0; i < i1; i++) {
    const r = rows[i]; if (r.onG) break;
    vsMin = Math.min(vsMin, r.vs); if (r.hdotC != null) cmdMin = Math.min(cmdMin, r.hdotC);
    if (r.above != null) abMax = Math.max(abMax, r.above);
    if (gate == null && r.agl < 91.4 && r.above != null) gate = r.above;
  }
  A.final = { vsMin: r1(vsMin), cmdMin: r1(cmdMin), aboveMax: abMax > -1e8 ? r1(abMax) : null, aboveGate: r1(gate) };
  return A;
}

function analyse(rows) {
  const out = [];
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].ph !== 'FINAL' || (i > 0 && rows[i - 1].ph === 'FINAL')) continue;
    let j = i; while (j < rows.length && rows[j].ph === 'FINAL') j++;
    out.push(approach(rows, i, j));
  }
  return out;
}

// WS-112: THE LANDING ROLL - from the first ROLLOUT row, the track along the roll's own direction (its first 20 m): how far
// it went, where it ended, and the most it ever rolled BACK from its furthest point (metres; the CSV's x / z are whole metres)
function rollOf(rows) {
  const i0 = rows.findIndex(r => r.ph === 'ROLLOUT'); if (i0 < 0) return null;
  const p0 = [rows[i0].x, rows[i0].z]; let dir = null, best = 0, back = 0, thrMax = 0, end = 0;
  for (let i = i0; i < rows.length; i++) {
    const r = rows[i]; if (r.x == null) continue;
    const dx = r.x - p0[0], dz = r.z - p0[1];
    if (!dir) { const l = Math.hypot(dx, dz); if (l < 20) continue; dir = [dx / l, dz / l]; }
    const a = dx * dir[0] + dz * dir[1]; end = a;
    if (a > best) best = a; back = Math.max(back, best - a); thrMax = Math.max(thrMax, r.thr);
  }
  return { far: r0(best), end: r0(end), back: r0(back), thrMax: +thrMax.toFixed(2) };
}

function runCell(cell, core, dir) {
  // key:to:profile[:from[:opt]] - opt capX: the landing roll's throttle capped at X (WS-112's forced case); breeze: the game's
  // default day ('Standard, light breeze' - pilot_matrix's `breeze`, G700), as the user's page flew the Chinook (FLAGSHIP 29 Nov)
  const [key, to, profile, from = 'HOME', opt = ''] = cell.split(':');
  const file = PLANES[key] || key, csv = path.join(dir, cell.replace(/[:/\\]/g, '_') + '.csv');
  const a = [path.join(T, 'pilot_trace.js'), file, '--world', 'jolene', '--from', from, '--to', to, '--profile', profile, '--csv', csv, '--quiet', '--max', '1500', '--hold', '30'];   // (30 s past the stop: WS-112's roll-back)
  // (opts joined by '+'; WS-515: flapless - lands flapless as the page's Rufus; obstH[xD] - an H m canopy D m (25) before each end of
  //  the destination, the page's obstacle node lacks; stand - starts on the site's stand; day - the page's day of 22 Dec, 1 kt from 131 deg)
  for (const op of opt.split('+').filter(Boolean)) {
    if (/^cap/.test(op)) a.push('--roll-thr-cap', op.slice(3));
    else if (op === 'breeze') a.push('--day-wind', '8,250,0.15,1');
    else if (op === 'flapless') a.push('--flapless');
    else if (/^obst/.test(op)) { const [h, d] = op.slice(4).split('x'); a.push('--end-obst', h + ',' + (d || 25)); }
    else if (op === 'stand') a.push('--stand');
    else if (op === 'day') a.push('--day-wind', '1,131');
  }
  const env = Object.assign({}, process.env); if (core) env.PILOT_CORE = path.resolve(core);
  const r = spawnSync(process.execPath, ['--max-old-space-size=3000'].concat(a), { env, encoding: 'utf8', timeout: 1800 * 1000, maxBuffer: 64 << 20 });
  const last = (r.stdout || '').trim().split(/\r?\n/).pop();
  let J = null; try { J = JSON.parse(last); } catch (e) { return { cell, error: (r.stderr || r.stdout || '').slice(-400) }; }
  if (J && J.error) return { cell, error: 'pilot_trace: ' + J.error };   // (a planner/world throw: say it, never an empty row)
  const rows = fs.existsSync(csv) ? readCsv(csv) : [], apps = analyse(rows);
  const Lg = J.landing || {};
  return { cell, outcome: J.outcome, t: r0(J.t), goArounds: J.goArounds, apps,
    landing: { pastAim: r0(Lg.pastAim), sink: Lg.sink != null ? +(+Lg.sink).toFixed(2) : null, V: r1(Lg.V) }, flare: J.flare || null,
    roll: rollOf(rows), slopeRoll: J.slopeRoll || null, damage: J.damage || null, says: (J.verdicts || []).slice(0, 6) };
}

function table(R) {
  const L = [];
  L.push('cell                      outcome   GA  | each approach: rollout m / s / agl, turn bank / thr (before) / s, above at rollout / gate / max, sink flown / cmd, how | touch past aim, sink');
  for (const c of R) {
    if (c.error) { L.push(c.cell.padEnd(26) + 'ERROR ' + c.error.replace(/\s+/g, ' ').slice(-160)); continue; }
    const ap = c.apps.map(a => (a.rollout ? a.rollout.m + 'm/' + a.rollout.s + 's/' + a.rollout.agl + 'm' : 'NO ROLLOUT') + ' ' + a.turn.bank + 'deg/' + a.turn.thr + '(' + a.turn.thrBefore + ')/' + a.turn.s + 's ' +
      (a.rollout ? a.rollout.above : '-') + '/' + a.final.aboveGate + '/' + a.final.aboveMax + ' ' + a.final.vsMin + '/' + a.final.cmdMin + ' ' + a.how).join(' ; ');
    L.push(c.cell.padEnd(26) + String(c.outcome).padEnd(10) + String(c.goArounds).padStart(2) + '  | ' + ap + ' | ' + c.landing.pastAim + ' m, ' + c.landing.sink + ' m/s' +
      (c.roll ? ' | roll ' + c.roll.far + ' m, end ' + c.roll.end + ', back ' + c.roll.back + ' m, thr<=' + c.roll.thrMax : '') + (c.slopeRoll ? ' ' + JSON.stringify(c.slopeRoll) : ''));
  }
  return L.join('\n');
}

if (require.main === module) {
  const cells = arg('cells') ? arg('cells').split(',') : SETS[arg('set', 'all')];
  const dir = arg('out', path.join(os.tmpdir(), 'final_probe')); fs.mkdirSync(dir, { recursive: true });
  const R = [];
  for (const c of cells) { const t0 = Date.now(); const r = runCell(c, arg('core'), dir); R.push(r); console.log(c + ' done ' + Math.round((Date.now() - t0) / 1000) + ' s: ' + (r.error ? 'ERROR' : r.outcome + ', ' + r.goArounds + ' GA')); }
  console.log(table(R));
  if (arg('json')) fs.writeFileSync(arg('json'), JSON.stringify(R, null, 1));
}
module.exports = { analyse, readCsv, runCell, PLANES, SETS };
