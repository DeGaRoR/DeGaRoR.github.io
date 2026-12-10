// REDS 10 Dec, NOT FOR LANDING: the joined card's circuit with and without reds-quad's look-ahead (43_pilot.js l1T), calm and 8 kt / 250 deg.
// usage: node tools/reds_pair/sesqui_pair.js <outdir> [card]     (cwd flyDiy; the two cores are the tree's flight_core.js with the one line changed)
'use strict';
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const T = path.join(__dirname, '..'), OUT = path.resolve(process.argv[2] || 'pair_out'), KEY = process.argv[3] || 'sesqui';
fs.mkdirSync(OUT, { recursive: true });
const src = fs.readFileSync(path.join(T, 'flight_core.js'), 'utf8');
const one = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('not once: ' + a); return s.replace(a, () => b); };
let fix = one(src, 'const L1 = Math.max(60, 4.0 * Vg2);', 'const L1 = Math.max(60, l1T * Vg2);');
fix = one(fix, 'const lookC = A.lookCruise ?? 150, lookA = A.lookAppr ?? 100;', 'const lookC = A.lookCruise ?? 150, lookA = A.lookAppr ?? 100;\n  const l1T = Math.max(4.0, 3.5 * (2 * (A.bankLim ?? 0.30) / (A.bankSlew ?? 0.18)) / (Math.PI * Math.SQRT2));');
// beside the real core: it may read its neighbours by path
const cores = { base: path.join(T, 'flight_core_pair_base.js'), fix: path.join(T, 'flight_core_pair_fix.js') };
fs.writeFileSync(cores.base, src); fs.writeFileSync(cores.fix, fix);
const file = path.join(OUT, KEY + '_joined.json');
{ const C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js')), BJ = require(path.join(T, '_bake_joined.js')), { D } = BJ.loadPanel();
  const a = D.ARCHETYPES.find(x => x.key === KEY), r = BJ.bakeJoined(D.designBake(a.sel, a.over));
  fs.writeFileSync(file, JSON.stringify({ what: 'flydiy-build', name: KEY + ' joined', spec: r.spec }));
  const A = C.buildGen(LB.gameSpec(JSON.parse(fs.readFileSync(file, 'utf8')))).params.ap, tau = 2 * (A.bankLim ?? 0.30) / (A.bankSlew ?? 0.18);
  console.log('PLANE ' + KEY + ' joined: bankLim ' + A.bankLim + ' bankSlew ' + A.bankSlew + ' tau ' + tau.toFixed(3) + ' l1T ' + Math.max(4, 3.5 * tau / (Math.PI * Math.SQRT2)).toFixed(3)); }
const rms = a => a.length ? Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length) : NaN;
const revs = b => { let rev = 0, dir = 0, ext = b[0] || 0;   // pilot_trace's own count: bank swings over 2 deg
  for (const v of b) { const d = v - ext; if (!dir) { if (Math.abs(d) > 2) { dir = Math.sign(d); ext = v; } } else if (dir * d > 0) ext = v; else if (dir * d < -2) { rev++; dir = -dir; ext = v; } } return rev; };
// --stand: the game's start (the stand, the taxi out). Without it the tool starts at HOME's spawn and takes off across the runway (10 Dec: both wind flights rejected there).
const days = { calm: [], wind: ['--day-wind', '8,250'] }, profiles = { expert: [] };   // (no --profile = the expert, the game's autopilot)
for (const dn in days) for (const pn in profiles) { const row = {};
  for (const cn of ['base', 'fix']) { const tag = [KEY, dn, pn, cn].join('_'), csv = path.join(OUT, tag + '.csv');
    const r = spawnSync(process.execPath, ['--max-old-space-size=6144', path.join(T, 'pilot_trace.js'), file, '--world', 'jolene', '--stand', '--core', cores[cn], '--csv', csv, '--json', path.join(OUT, tag + '.json'), ...days[dn], ...profiles[pn]], { encoding: 'utf8', maxBuffer: 1 << 28 });
    fs.writeFileSync(path.join(OUT, tag + '.log'), (r.stdout || '') + (r.stderr || ''));
    let J; try { J = JSON.parse(r.stdout.trim().split('\n').pop()); } catch (e) { console.log('ERROR ' + tag + ' exit ' + r.status + ' ' + (r.stderr || r.stdout || '').slice(-400)); continue; }
    const m = { outcome: J.outcome, t: J.t, goArounds: J.goArounds };
    if (fs.existsSync(csv)) { const L = fs.readFileSync(csv, 'utf8').split('\n'), h = L[0].split(','), ip = h.indexOf('phase'), ix = h.indexOf('xt'), ib = h.indexOf('bank');
      for (const ph of ['DOWNWIND', 'BASE', 'FINAL']) { const q = L.slice(1).map(l => l.split(',')).filter(c => c[ip] === ph), xt = q.map(c => +c[ix]).filter(Number.isFinite), b = q.map(c => +c[ib]).filter(Number.isFinite);
        m[ph] = { s: +(q.length / 10).toFixed(1), xtRms: +rms(xt).toFixed(2), xtMax: +Math.max(0, ...xt.map(Math.abs)).toFixed(2), bankRev: revs(b), bankMax: +Math.max(0, ...b.map(Math.abs)).toFixed(1) }; } }
    m.track = J.track; m.landing = J.landing; m.legs = J.legs; row[cn] = m; }
  console.log('== ' + KEY + ' ' + dn + ' ' + pn); for (const cn in row) console.log(cn.padEnd(5) + JSON.stringify(row[cn])); }
for (const c of Object.values(cores)) fs.unlinkSync(c);
