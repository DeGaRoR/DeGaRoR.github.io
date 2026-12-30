#!/usr/bin/env node
// PHYS TABLE (Deform, 30 Dec; REDS + A0 for the user): the VALIDATED planes' figures on two trees, BEFORE and AFTER.
// The validated set is GATE REALBAND's live set (tools/_real_stamp.js liveKeys over tools/real_refs.js PLANES: the
// REAL-FIGURES planes + the Archaeopteryx + the PC-6). Each plane goes through its OWN tree's `real_check <key> --quick`
// (the airframe at MIN / TYP / MTOW, the shape, the empty mass; no flights, ~30 s a plane), the same numbers REALBAND
// compares. Both trees must be BUILT (their tools/flight_core.js fresh: the core refuses a stale one).
//
//   node phys_table.js --before=<flyDiy dir of tree A> --after=<flyDiy dir of tree B> [--jobs=2] [--md=t.md] [--json=t.json]
//
// Output: per plane one headline row (empty kg, MTOW mass, Vs / V75 (cruise at 75 % power) / Vmax / best climb rate at
// TYP and MTOW, CG % MAC and static margin at MTOW), BEFORE -> AFTER, then every figure that moved past REALBAND's own
// tolerance, and WHY it can move: the build file's blob changed (the aeroplane), or only the core (the physics).
// Vne and Vy are not in the quick band (Vne is the card's own limit; Vy needs the flown pass): the card's Vne is printed
// when the build file carries one. Exit 1 on any failed real_check (a failed plane is never left out silently).
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), { spawn } = require('child_process');
const args = process.argv.slice(2);
const opt = (k, d) => { const a = args.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const dirOf = p => { if (!p) return null; p = path.resolve(p); return fs.existsSync(path.join(p, 'tools', 'real_check.js')) ? p : fs.existsSync(path.join(p, 'flyDiy', 'tools', 'real_check.js')) ? path.join(p, 'flyDiy') : null; };
const A = dirOf(opt('before')), B = dirOf(opt('after')), JOBS = Math.max(1, +opt('jobs', 2));
if (!A || !B) { console.log('usage: node phys_table.js --before=<flyDiy dir> --after=<flyDiy dir> [--jobs=2] [--md=] [--json=]'); process.exit(2); }

// REALBAND's tolerances (tools/_realband_check.js, copied: a move inside them would not move a report figure)
const CASE_TOL = { mass: [0.002, 0.5], Vs: [0.01, 0], V75: [0.01, 0], Vmax: [0.01, 0], roc: [0.03, 0.05], LD: [0.02, 0],
                   TOgrass: [0.05, 3], cgMAC: [0, 0.5], sm: [0, 0.5] };
const DIM_TOL = [0.01, 0.01], FACT_TOL = { empty: [0.005, 0.5], fuelKg: [0.01, 0.2] }, OTHER_TOL = [0.01, 0.01];
const moved = (a, b, [rel, abs]) => {
  if (a == null && b == null) return false;
  if (a == null || b == null || !isFinite(a) !== !isFinite(b)) return true;
  return Math.abs(a - b) > Math.max(rel * Math.abs(b), abs);
};

function liveOf(dir) {
  const ST = require(path.join(dir, 'tools', '_real_stamp.js')), R = require(path.join(dir, 'tools', 'real_refs.js'));
  return { keys: ST.liveKeys(R.PLANES), PLANES: R.PLANES };
}
function vneOf(dir, P) {
  try { const o = JSON.parse(fs.readFileSync(path.join(dir, P.file), 'utf8')), s = o.spec || o;
        const v = (s.limits && (s.limits.vne || s.limits.Vne)) || s.vne || s.Vne || (s.perf && (s.perf.vne || s.perf.Vne));
        return v != null && isFinite(+v) ? +v : null; } catch (e) { return null; }
}
function slim(o) {   // every number real_check --quick gives per case, the facts, the dims, and the stamp
  const num = x => (typeof x === 'number' && isFinite(x) ? +x.toPrecision(6) : x == null ? null : undefined);
  const r = { stamp: { file: o.stamp && o.stamp.build && o.stamp.build.file, blob: o.stamp && o.stamp.build && o.stamp.build.blob, core: o.stamp && o.stamp.core },
              facts: {}, dims: {}, cases: {} };
  for (const [k, v] of Object.entries(o.facts || {})) if (num(v) !== undefined) r.facts[k] = num(v);
  for (const [k, v] of Object.entries((o.shape && o.shape.dims) || {})) if (num(v) !== undefined) r.dims[k] = num(v);
  for (const c of o.cases || []) { const q = {}; for (const [k, v] of Object.entries(c)) if (k !== 'id' && num(v) !== undefined) q[k] = num(v); r.cases[c.id] = q; }
  return r;
}
function runSide(dir, keys) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'physfig-'));
  return new Promise(resolve => {
    let i = 0, live = 0, done = 0; const out = {}, errs = {};
    const next = () => {
      if (done === keys.length) return resolve({ out, errs, tmp });
      while (live < JOBS && i < keys.length) {
        const k = keys[i++], j = path.join(tmp, k + '.json'); live++;
        const ch = spawn(process.execPath, [path.join(dir, 'tools', 'real_check.js'), k, '--quick', '--quiet', '--json=' + j], { cwd: dir, stdio: ['ignore', 'ignore', 'pipe'] });
        let err = ''; ch.stderr.on('data', d => { err += d; });
        ch.on('exit', code => {
          live--; done++;
          try { out[k] = slim(JSON.parse(fs.readFileSync(j, 'utf8'))); }
          catch (e) { errs[k] = 'real_check --quick exit ' + code + ': ' + err.trim().split('\n').slice(-3).join(' | '); }
          next();
        });
      }
    };
    next();
  });
}

(async () => {
  const t0 = Date.now(), LA = liveOf(A), LB = liveOf(B);
  const keys = [...new Set(LA.keys.concat(LB.keys))];
  const [ra, rb] = [await runSide(A, LA.keys), await runSide(B, LB.keys)];   // one side at a time: the same load on both
  const f = (x, d = 1) => (x == null ? '-' : typeof x === 'number' ? x.toFixed(d) : String(x));
  const pair = (a, b, d = 1) => (a == null && b == null ? '-' : f(a, d) === f(b, d) ? f(a, d) : f(a, d) + ' -> ' + f(b, d));
  const rows = [], md = [], J = { before: A, after: B, planes: {} };
  md.push('| plane | why it can move | empty kg | MTOW kg | Vs typ / mtow km/h | V75 typ / mtow | Vmax typ / mtow | climb m/s typ / mtow | CG %MAC mtow | SM mtow | Vne (card) |');
  md.push('|---|---|---|---|---|---|---|---|---|---|---|');
  let failed = 0;
  for (const k of keys) {
    const P = LB.PLANES[k] || LA.PLANES[k], a = ra.out[k], b = rb.out[k];
    const name = (P && (P.short || P.label)) || k;
    if (!a || !b) {
      failed++;
      const why = [!LA.keys.includes(k) ? 'not live BEFORE' : ra.errs[k] ? 'BEFORE ' + ra.errs[k] : null,
                   !LB.keys.includes(k) ? 'not live AFTER' : rb.errs[k] ? 'AFTER ' + rb.errs[k] : null].filter(Boolean).join('; ');
      md.push('| ' + name + ' (' + k + ') | ' + why + ' | | | | | | | | | |');
      J.planes[k] = { name, error: why };
      continue;
    }
    const why = a.stamp.blob !== b.stamp.blob ? 'build file changed (' + String(a.stamp.blob).slice(0, 9) + ' -> ' + String(b.stamp.blob).slice(0, 9) + ')'
              : a.stamp.core !== b.stamp.core ? 'core only (' + a.stamp.core + ' -> ' + b.stamp.core + ')' : 'build and core the same';
    const C = (s, id) => s.cases[id] || {};
    md.push('| ' + name + ' (' + k + ') | ' + why + ' | ' + pair(a.facts.empty, b.facts.empty) + ' | ' + pair(C(a, 'mtow').mass, C(b, 'mtow').mass)
      + ' | ' + pair(C(a, 'typ').Vs, C(b, 'typ').Vs) + ' / ' + pair(C(a, 'mtow').Vs, C(b, 'mtow').Vs)
      + ' | ' + pair(C(a, 'typ').V75, C(b, 'typ').V75) + ' / ' + pair(C(a, 'mtow').V75, C(b, 'mtow').V75)
      + ' | ' + pair(C(a, 'typ').Vmax, C(b, 'typ').Vmax) + ' / ' + pair(C(a, 'mtow').Vmax, C(b, 'mtow').Vmax)
      + ' | ' + pair(C(a, 'typ').roc, C(b, 'typ').roc, 2) + ' / ' + pair(C(a, 'mtow').roc, C(b, 'mtow').roc, 2)
      + ' | ' + pair(C(a, 'mtow').cgMAC, C(b, 'mtow').cgMAC) + ' | ' + pair(C(a, 'mtow').sm, C(b, 'mtow').sm)
      + ' | ' + pair(vneOf(A, LA.PLANES[k] || P), vneOf(B, P), 0) + ' |');
    const lines = [];
    for (const g of ['facts', 'dims']) for (const q of new Set(Object.keys(a[g]).concat(Object.keys(b[g]))))
      if (moved(b[g][q], a[g][q], g === 'facts' ? FACT_TOL[q] || OTHER_TOL : DIM_TOL)) lines.push(q + ' ' + a[g][q] + ' -> ' + b[g][q]);
    for (const id of new Set(Object.keys(a.cases).concat(Object.keys(b.cases)))) {
      const x = a.cases[id], y = b.cases[id];
      if (!x || !y) { lines.push(id + ' case ' + (y ? 'new' : 'gone')); continue; }
      for (const q of new Set(Object.keys(x).concat(Object.keys(y)))) if (moved(y[q], x[q], CASE_TOL[q] || OTHER_TOL)) lines.push(id + '.' + q + ' ' + x[q] + ' -> ' + y[q]);
    }
    rows.push({ k, name, why, lines });
    J.planes[k] = { name, why, before: a, after: b, moved: lines };
  }
  const txt = [];
  txt.push('PHYS TABLE: before ' + A + '  after ' + B + '  (' + keys.length + ' validated planes, ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s)');
  txt.push(''); txt.push(...md); txt.push('');
  txt.push('Every figure past REALBAND\'s tolerance, per plane:');
  for (const r of rows) txt.push('- ' + r.name + ' (' + r.k + ', ' + r.why + '): ' + (r.lines.length ? r.lines.join('; ') : 'nothing moved'));
  const out = txt.join('\n') + '\n';
  process.stdout.write(out);
  if (opt('md')) fs.writeFileSync(opt('md'), out);
  if (opt('json')) fs.writeFileSync(opt('json'), JSON.stringify(J, null, 1) + '\n');
  console.log('PHYS TABLE: ' + (failed ? 'FAIL (' + failed + ' plane(s) not measured on both trees)' : 'DONE') + ' (temp ' + ra.tmp + ', ' + rb.tmp + ')');
  process.exit(failed ? 1 : 0);
})();
