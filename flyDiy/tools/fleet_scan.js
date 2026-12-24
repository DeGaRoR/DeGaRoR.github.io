#!/usr/bin/env node
// FLEET SCAN (PETREL-LS, 10 Nov 2026; a tool since 12 Nov): every build in the tree through the game's load path
// (LB.loadBuild -> buildGen -> genShakedown), one line each - mass, static margin, CG and neutral point, the tail's
// fitted taper and the post gap. Run it on the base tree and on the changed one, then diff: the fleet impact of a physics
// or join change, before it lands (FIT_AND_VALIDATE.md section 8; 43 builds, ~2 min a tree).
//
//   node tools/fleet_scan.js --json=<out.json> [--only=<substring>]   scan this tree (VALIDATED, builds/, builds/candidates/)
//   node tools/fleet_scan.js --diff=<base.json>,<new.json> [--sm=0.5]   the builds whose margin moved more than --sm points,
//                                                                       or whose mass moved more than 0.5 kg, or that fail
//   --full (PHYSICS TABLE, A0 for the user 24 Dec): also the stall (the shakedown's measured Vs), the climb rate at VClimb,
//     the best glide, and the CERTIFICATE (genCertAttach: limit / ultimate g, and what the card's spec.sizing added, kg) -
//     the certificate is ~10-60 s a build; --full-nocert leaves it out
//   --diff=... --md   the diff as a markdown table, one row per build that moved on ANY column (mass over 0.5 kg, margin
//     over --sm, the stall over 0.2 m/s, the climb over 0.1 m/s, the glide over 0.3, either load factor over 0.05 g,
//     the sizing's kg over 0.05), before -> after in every cell
// A base tree: a clean worktree at the base commit (`git worktree add <dir> <commit>`), built (node tools/build.js), and
// this file copied in if it is not there yet.
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname, ROOT = path.join(T, '..');
const args = process.argv.slice(2), opt = (k, d) => { const a = args.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const f2 = (v, d = 2) => (typeof v === 'number' && isFinite(v) ? v.toFixed(d) : '-');
if (opt('diff')) {
  const [a, b] = opt('diff').split(',').map(f => JSON.parse(fs.readFileSync(f, 'utf8')));
  const tol = +opt('sm', 0.5), rows = [];
  // (--full's columns, each with its own threshold; a column absent on both sides never moves)
  const MORE = [['Vs', 0.2, 'stall'], ['climb', 0.1, 'climb'], ['LD', 0.3, 'glide'], ['lim', 0.05, 'cert'], ['ult', 0.05, 'cert'], ['sizeKg', 0.05, 'sizing']];
  const moved = (x, y, c, t) => (typeof x[c] === 'number' || typeof y[c] === 'number') && !(Math.abs((y[c] || 0) - (x[c] || 0)) <= t);
  for (const k of new Set(Object.keys(a).concat(Object.keys(b)))) {
    const x = a[k] || {}, y = b[k] || {};
    const why = x.err !== y.err ? 'error: ' + (y.err || 'fixed (was ' + x.err + ')') : !a[k] ? 'new' : !b[k] ? 'gone'
      : Math.abs((y.sm || 0) - (x.sm || 0)) > tol ? 'margin' : Math.abs((y.mass || 0) - (x.mass || 0)) > 0.5 ? 'mass'
      : (MORE.find(([c, t]) => moved(x, y, c, t)) || [])[2] || null;
    if (why) rows.push([k, why, x, y]);
  }
  if (args.includes('--md')) {
    const ba = (x, y, c, d) => f2(x[c], d) === f2(y[c], d) ? f2(y[c], d) : f2(x[c], d) + ' -> ' + f2(y[c], d);
    console.log('| build | why | mass kg | margin % MAC | stall m/s | climb m/s | best glide | cert limit / ult g | sizing kg |');
    console.log('|---|---|---|---|---|---|---|---|---|');
    for (const [k, why, x, y] of rows) console.log('| ' + k.replace(/^builds\//, '') + ' | ' + why + ' | ' + ba(x, y, 'mass', 1) + ' | ' + ba(x, y, 'sm', 1) +
      ' | ' + ba(x, y, 'Vs', 1) + ' | ' + ba(x, y, 'climb', 2) + ' | ' + ba(x, y, 'LD', 1) + ' | ' + ba(x, y, 'lim', 2) + ' / ' + ba(x, y, 'ult', 2) +
      ' | ' + ba(x, y, 'sizeKg', 2) + (y.err ? ' ' + y.err : '') + ' |');
    console.log('\n' + rows.length + ' of ' + Object.keys(b).length + ' builds moved');
    process.exit(0);
  }
  rows.sort((p, q) => Math.abs((q[3].sm || 0) - (q[2].sm || 0)) - Math.abs((p[3].sm || 0) - (p[2].sm || 0)));
  for (const [k, why, x, y] of rows) console.log(k.padEnd(56) + ' ' + why.padEnd(8) + ' SM ' + f2(x.sm, 1).padStart(6) + ' -> ' + f2(y.sm, 1).padStart(6) +
    '  mass ' + f2(x.mass, 1) + ' -> ' + f2(y.mass, 1) + (y.err ? '  ' + y.err : ''));
  console.log(rows.length + ' of ' + Object.keys(b).length + ' builds moved (margin over ' + tol + ' pt, mass over 0.5 kg, or an error)');
  process.exit(0);
}
const C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js'));
const ls = d => fs.existsSync(path.join(ROOT, d)) ? fs.readdirSync(path.join(ROOT, d)).filter(f => f.endsWith('.json')).map(f => d + '/' + f) : [];
let files = [...new Set([...Object.values(LB.VALIDATED || {}).map(v => v.build).filter(Boolean), ...ls('builds'), ...ls('builds/candidates'),
  ...(args.includes('--full') || args.includes('--full-nocert') ? ls('builds/player') : [])])];   // (--full: the player cards too - the fleet cut sizes them)
if (opt('only')) files = files.filter(f => f.includes(opt('only')));
const out = {}, t0 = Date.now(), FULL = args.includes('--full') || args.includes('--full-nocert'), CERT = args.includes('--full');
for (const f of files) {
  try {
    const S = LB.loadBuild(f).spec, def = C.buildGen(S), sh = C.genShakedown(def, { slim: true }), t = S.tail || {};
    out[f] = { mass: def.nodes.reduce((a, n) => a + n.m, 0), sm: sh.staticMargin * 100, cgX: sh.cgX, npX: sh.npX,
               vTaper: t.vTaper, hTaper: t.hTaper, postGap: S.fuselage && S.fuselage.postGap };
    if (FULL) {   // (--full: the stall, the climb, the glide, the certificate)
      const o = out[f]; o.Vs = sh.Vs; o.climb = sh.climbRate; o.LD = sh.LDbest;
      if (CERT && typeof C.genCertAttach === 'function') { const CC = C.genCertAttach(def); if (CC) { o.lim = +CC.limit; o.ult = +CC.ult; } }
      const Z = def.parts && def.parts.sizing; if (Z) { o.sizeKg = Z.kg ? Object.values(Z.kg).reduce((p, q) => p + (+q || 0), 0) : 0; o.sizing = Z.applied ? 'applied' : Z.stale ? 'STALE' : '-'; }
    }
    const o = out[f];
    console.log(f.padEnd(56) + ' ' + f2(o.mass, 1).padStart(7) + ' kg  SM ' + f2(o.sm, 1).padStart(6) + '  cg ' + f2(o.cgX, 3) + ' np ' + f2(o.npX, 3) +
                '  vTaper ' + f2(o.vTaper) + ' hTaper ' + f2(o.hTaper) + ' postGap ' + f2(o.postGap) +
                (FULL ? '  Vs ' + f2(o.Vs, 1) + ' climb ' + f2(o.climb) + ' L/D ' + f2(o.LD, 1) + ' cert ' + f2(o.lim) + ' / ' + f2(o.ult) + (o.sizing ? ' sizing ' + o.sizing + ' ' + f2(o.sizeKg) + ' kg' : '') : ''));
  } catch (e) { out[f] = { err: String(e.message).slice(0, 120) }; console.log(f.padEnd(56) + ' ERR ' + out[f].err); }
}
if (opt('json')) fs.writeFileSync(opt('json'), JSON.stringify(out, null, 1));
console.log(files.length + ' builds in ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s');
