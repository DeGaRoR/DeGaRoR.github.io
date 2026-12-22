#!/usr/bin/env node
// ============================================================================
// GATE WS156 — A WIDE BUILD GOES TO THE LARGE HANGAR, THE WORLD STAYS AS BUILT
// ============================================================================
// The user, 1 Dec ~22:40 (master 23936eedb): "If I load the DC-3 from the club hangar, it updates to the large hangar,
// but also updates the OUTSIDE mesh rather than transferring me" - two large hangars side by side at HOME. G3507's
// sandboxWideRoom re-shelled HOME itself as the works (GARAGE_ENV.setShell('works')), and the world's shed followed.
// What this holds:
//   1 THE MOVE   71_player_bases.js playerWideHangar(doc, foot): the sandbox in the club with the DC-3's 29 m -> HOME.2
//                (the sandbox's own works); a Cub-sized build -> null (the club takes it); in HOME.2 already -> null; HOME.2
//                locked -> null; a span no door of yours takes -> null; the room's own aerodrome before another's
//   2 THE REPAIR playerSandboxHangars: a sandbox HOME re-shelled as the works beside HOME.2 comes back the club (its
//                dims the club's, its dress kept), idempotent; a career's works HOME is never touched; a sandbox club
//                HOME stays byte-identical
//   3 THE PAGE   app.js sandboxWideRoom (source-scanned): no setShell; playerWideHangar -> playerGoTo -> the floor
//                follows (storeFloorFollows) -> roomFollow; no other caller of setShell('works') in app.js
//   node tools/_ws156_check.js              -> "GATE WS156: PASS|FAIL" (a line of its own, run_gates' format)
//   node tools/_ws156_check.js --selftest   -> each rule doctored in turn must turn a check red
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const CORE = require('./flight_core.js');
const SRC70 = fs.readFileSync(path.join(ROOT, 'src', 'core', '70_player.js'), 'utf8');
const SRC71 = fs.readFileSync(path.join(ROOT, 'src', 'core', '71_player_bases.js'), 'utf8');
const SRC38B = fs.readFileSync(path.join(ROOT, 'src', 'core', '38b_dest.js'), 'utf8');
const APP = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'app.js'), 'utf8');
const NAMES = ['playerDefault', 'playerNormalise', 'playerMigrate', 'playerSandboxHangars', 'playerWideHangar', 'hangarDoorWhy', 'SHELLS'];

function load(mut) {
  let b = SRC71; if (mut && mut.src71) b = mut.src71(b);
  const ctx = vm.createContext(Object.assign({ console }, CORE));
  vm.runInContext(SRC38B + '\n' + SRC70 + '\n' + b + '\n;this.__R = { ' + NAMES.map(n => n + ': typeof ' + n + " !== 'undefined' ? " + n + ' : undefined').join(', ') + ' };', ctx, { filename: 'rules' });
  return Object.assign(ctx.__R, { __app: (mut && mut.app) ? mut.app(APP) : APP });
}

function run(R) {
  const fails = []; let checks = 0;
  const ok = (c, what) => { checks++; if (!c) fails.push(what); };
  const J = o => JSON.parse(JSON.stringify(o));
  if (typeof R.playerWideHangar !== 'function' || typeof R.playerSandboxHangars !== 'function') { fails.push('playerWideHangar / playerSandboxHangars missing'); return { fails, checks: 1 }; }
  // today's sandbox: the default document, normalised, given its hangars
  const sb = R.playerSandboxHangars(R.playerNormalise(R.playerMigrate(R.playerDefault())));
  ok(sb && sb.mode !== 'career' && sb.sheds.HOME && sb.sheds.HOME.shell === 'club' && sb.sheds['HOME.2'] && sb.sheds['HOME.2'].shell === 'works',
     '1 today\'s sandbox holds the club at HOME and the works at HOME.2: ' + JSON.stringify(sb && Object.keys(sb.sheds).map(k => k + ':' + sb.sheds[k].shell)));
  const DC3 = { half: 29.0 / 2 }, CUB = { half: 10.7 / 2 }, HUGE = { half: 60 / 2 };
  const inHome = Object.assign(J(sb), { here: 'HOME' });
  ok(R.hangarDoorWhy(inHome.sheds.HOME, DC3) !== '', '1 the club\'s door does not take the DC-3\'s 29 m (the case the user hit)');
  ok(R.playerWideHangar(inHome, DC3) === 'HOME.2', '1 the DC-3 in the club -> HOME.2: got ' + R.playerWideHangar(inHome, DC3));
  ok(R.playerWideHangar(inHome, CUB) === null, '1 a Cub-sized build in the club stays (null): got ' + R.playerWideHangar(inHome, CUB));
  ok(R.playerWideHangar(Object.assign(J(sb), { here: 'HOME.2' }), DC3) === null, '1 the DC-3 in HOME.2 already stays (null)');
  { const L = J(inHome); L.sheds['HOME.2'].locked = 'story'; ok(R.playerWideHangar(L, DC3) === null, '1 a locked HOME.2 is not gone to (null)'); }
  ok(R.playerWideHangar(inHome, HUGE) === null, '1 a span no door of yours takes -> null (nothing moves)');
  { // the room's own aerodrome first: a works at another field, id sorting before HOME.2, is passed over for HOME.2
    const D = J(inHome); D.sheds['A.1'] = Object.assign(J(D.sheds['HOME.2']), { base: 'ELSE' });
    ok(R.playerWideHangar(D, DC3) === 'HOME.2', '1 the room\'s own aerodrome before another\'s: got ' + R.playerWideHangar(D, DC3));
    delete D.sheds['HOME.2']; ok(R.playerWideHangar(D, DC3) === 'A.1', '1 with none at home, a held works elsewhere: got ' + R.playerWideHangar(D, DC3));
  }
  ok(R.playerWideHangar(inHome, DC3) === 'HOME.2' && JSON.stringify(inHome) === JSON.stringify(Object.assign(J(sb), { here: 'HOME' })), '1 pure: the document is not touched');
  // 2 THE REPAIR: the document G3507 left (HOME re-shelled as the works, the works' dims written, the dress kept)
  const hit = J(sb); hit.sheds.HOME.shell = 'works'; hit.sheds.HOME.dims = Object.assign({}, R.SHELLS.works.dims); hit.sheds.HOME.parts = { door: { mat: 3 } };
  const fixed = R.playerSandboxHangars(J(hit));
  ok(fixed.sheds.HOME.shell === 'club', '2 a sandbox HOME re-shelled as the works beside HOME.2 is the club again: ' + fixed.sheds.HOME.shell);
  ok(!fixed.sheds.HOME.dims, '2 its dims are the club\'s (the works\' written dims gone): ' + JSON.stringify(fixed.sheds.HOME.dims));
  ok(fixed.sheds.HOME.parts && fixed.sheds.HOME.parts.door && fixed.sheds.HOME.parts.door.mat === 3, '2 its dress is kept');
  ok(fixed.sheds['HOME.2'].shell === 'works' && JSON.stringify(fixed.sheds['HOME.2']) === JSON.stringify(hit.sheds['HOME.2']), '2 HOME.2 untouched');
  ok(JSON.stringify(R.playerSandboxHangars(J(fixed))) === JSON.stringify(fixed), '2 idempotent');
  ok(hit.sheds.HOME.shell === 'works', '2 pure: the handed document is not mutated');
  ok(JSON.stringify(R.playerSandboxHangars(J(sb))) === JSON.stringify(sb), '2 today\'s sandbox (a club HOME) byte-identical');
  { const car = J(hit); car.mode = 'career'; ok(R.playerSandboxHangars(J(car)).sheds.HOME.shell === 'works', '2 a career\'s works HOME is never touched'); }
  // 3 THE PAGE
  const A = R.__app, i0 = A.indexOf('function sandboxWideRoom()'), i1 = i0 < 0 ? -1 : A.indexOf('\n  }\n', i0);
  const body = i0 < 0 || i1 < 0 ? '' : A.slice(i0, i1);
  ok(!!body, '3 app.js has sandboxWideRoom');
  ok(!/setShell/.test(body), '3 sandboxWideRoom re-shells nothing (no setShell)');
  ok(/playerWideHangar\(/.test(body) && /playerGoTo\(/.test(body), '3 sandboxWideRoom goes to the hangar that takes it (playerWideHangar -> playerGoTo)');
  ok(/storeFloorFollows\(/.test(body) && /roomFollow\(\)/.test(body) && /playerSave\(\)/.test(body), '3 the build on its floor, the room follows, the document saved');
  ok(!/setShell\(\s*['"]works['"]\s*\)/.test(A), '3 nothing in app.js calls setShell(\'works\')');
  ok(/sandboxWideRoom\(\);/.test(A.slice(A.indexOf('function enterGarage()'), A.indexOf('function enterGarage()') + 4000)), '3 enterGarage still calls sandboxWideRoom');
  return { fails, checks };
}

if (process.argv.includes('--selftest')) {
  const M = [
    ['the move goes nowhere', { src71: s => s.replace("return ids.length ? ids[0] : null;", 'return null;') }],
    ['the move ignores the room\'s door', { src71: s => s.replace("!foot || !hangarDoorWhy(h, foot)) return null;", '!foot) return null;') }],
    ['the move ignores locks', { src71: s => s.replace("!S[id].locked && !hangarDoorWhy(S[id], foot)", '!hangarDoorWhy(S[id], foot)') }],
    ['the move ignores the aerodrome', { src71: s => s.replace("near(a) - near(b) || ", '') }],
    ['no repair', { src71: s => s.replace("d.sheds.HOME.shell = 'club';", '') }],
    ['the repair keeps the works dims', { src71: s => s.replace("delete d.sheds.HOME.dims;", '') }],
    ['the repair in a career', { src71: s => s.replace("if (!doc || doc.mode === 'career' || !doc.sheds", "if (!doc || !doc.sheds") }],
    ['the page re-shells again', { app: s => s.replace("const to = playerWideHangar(playerLoad(), { half: span / 2 });", "window.GARAGE_ENV.setShell('works'); const to = playerWideHangar(playerLoad(), { half: span / 2 });") }],
    ['the floor does not follow', { app: s => s.replace("if (n) storeFloorFollows(n);", '') }],
  ];
  let bad = 0;
  const base = run(load());
  if (base.fails.length) { console.log('selftest: the undoctored rules fail:\n  ' + base.fails.join('\n  ')); process.exit(1); }
  for (const [name, mut] of M) {
    const t = mut.src71 ? mut.src71(SRC71) : mut.app(APP), same = t === (mut.src71 ? SRC71 : APP);
    let r; try { r = run(load(mut)); } catch (e) { r = { fails: ['threw: ' + e.message], checks: 0 }; }
    const caught = !same && r.fails.length > 0;
    if (!caught) bad++;
    console.log((caught ? '  caught  ' : '  MISSED  ') + name + (same ? ' (the doctoring did not apply)' : '') + (caught ? ' - ' + r.fails[0].slice(0, 110) : ''));
  }
  console.log('GATE WS156 selftest: ' + (bad ? 'FAIL (' + bad + ' missed)' : 'PASS (' + M.length + ' of ' + M.length + ' caught)'));
  process.exit(bad ? 1 : 0);
}
const r = run(load());
for (const f of r.fails) console.log('  FAIL ' + f);
console.log('WS156: ' + (r.checks - r.fails.length) + ' of ' + r.checks + ' checks hold');
console.log('GATE WS156: ' + (r.fails.length ? 'FAIL' : 'PASS'));   // (run_gates reads the bare line)
process.exit(r.fails.length ? 1 : 0);
