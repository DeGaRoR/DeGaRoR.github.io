#!/usr/bin/env node
// GATE CARDCORPUS - EVERY PLANE FILE EVER WRITTEN STILL LOADS (CARD CONTRACT C3, A0 22 Dec; the user: "a strong contract for
// import export ... players are coming, at least beta testers"; flydiy-notes/plans/CARD-CONTRACT-2026-12-22.md).
// Before it, "loads forever" stood on GATE BUILD's shelf of 2 files: CANON-CLEAN (ed4d8ddbd, 15 Nov) had deleted both v5
// files and moved v8/v9 out of its glob, so the v5->v6 lift had no real file left to test it.
//
// THE CORPUS: tools/fixtures/card_corpus/ - every plane file committed on master when it was founded (134 files: the
// lists, the candidates, the player cards, the test copies, the bug reports) and every one CANON-CLEAN deleted, restored
// from git; each stored as its own bytes (<name>.card), listed in manifest.json with its source, sha256 and a pinned
// fingerprint. APPEND ONLY: tools/card_corpus_add.js adds; nothing removes, renames or rewrites.
//
// THE CHECKS:
//   1. every listed file is there with its bytes (sha256), and every .card in the folder is listed;
//   2. nothing master's manifest lists is gone or changed here (append only; skipped with a note where there is no git);
//   3. the corpus holds a file of every format version from 5 to GEN_SPEC_V (a version never committed is named in ABSENT);
//   4. every file through the game's file door (66d_card.js cardRead) opens, and the door changes NO value of a real file
//      (report.adjusted empty: the cleaner is for hostile files, not for ours);
//   5. every file lands on GEN_SPEC_V and builds (genNormaliseSpec + buildGen), its mass finite, and keeps its pinned
//      fingerprint: the version landed, planes, engines (count and type), gear, fuselage material, span and wing area
//      (+-0.5 %), the rows the migrators write (wing 0's stations, the interior tile, no retired wgSweep), and the parts
//      it names that this game lacks (pinned too: a part that vanishes from the game turns red).
//      MASS IS NOT PINNED (only finite and > 0): the engines' and materials' rows change it on purpose (ENGINE ROWS), and
//      a corpus that went red on every honest physics change would be re-pinned until it meant nothing;
//   6. THE PAGE'S OWN CHAIN (tools/_load_build.js: the editor's layers, the join, the merge - the aeroplane the game flies)
//      on one file of each stated version: it loads, lands on GEN_SPEC_V and builds.
//
//   node tools/_cardcorpus_check.js            -> "GATE CARDCORPUS: PASS|FAIL"
//   node tools/_cardcorpus_check.js --selftest -> also: a migrator removed, a file deleted, a byte changed, an unlisted file
//                                                 and a dropped master entry must each go red
//   node tools/_cardcorpus_check.js --pin-new  -> pins the fingerprint of entries that have none (a new file)
//   node tools/_cardcorpus_check.js --repin <file> --why "<cause>"  -> re-pins ONE entry, the cause kept in its `repins`
//   --no-chain                                 -> skips check 6 (a quick local run; never the verdict)
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), cp = require('child_process');
const C = require('./flight_core.js');
const ROOT = path.join(__dirname, '..');
const DIR = path.join(__dirname, 'fixtures', 'card_corpus');
const MANF = path.join(DIR, 'manifest.json');
const REL = 'flyDiy/tools/fixtures/card_corpus/manifest.json';
const argv = process.argv.slice(2);
const SELF = argv.includes('--selftest'), PIN = argv.includes('--pin-new'), NOCHAIN = argv.includes('--no-chain');
const ri = argv.indexOf('--repin'), REPIN = ri >= 0 ? argv[ri + 1] : null;
const wi = argv.indexOf('--why'), WHY = wi >= 0 ? argv[wi + 1] : null;
// format versions no file of which was ever committed (searched master's history, 22 Dec)
const ABSENT = { 6: 'no v6 file was ever committed (master history searched 22 Dec): v6 lived one day, G140 -> G189' };
const TOL = 0.005;

let fails = 0;
const ok = (c, label) => { console.log((c ? '  ok     ' : '  FAIL   ') + label); if (!c) fails++; return !!c; };
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const clone = o => JSON.parse(JSON.stringify(o));
const r4 = x => (typeof x === 'number' && isFinite(x) ? +x.toFixed(4) : x);

// the fingerprint of one file (C = the core: the selftest hands in a sabotaged one)
function fingerprint(Cx, text) {
  const R = Cx.cardRead(text, { source: 'corpus' });
  if (!R.ok) return { err: 'refused: ' + R.report.refused };
  const N = Cx.genNormaliseSpec(clone(R.card.spec));
  const def = Cx.buildGen(N);
  const g = def.params.gen, S = def.spec || N, w0 = Array.isArray(N.wings) ? N.wings[0] : null;
  return {
    fp: { v: N.v, planes: g.planes, span: r4(g.span), Sw: r4(g.Sw), engines: (S.engines || []).map(e => e && e.type).join('+'),
          gear: S.gear && S.gear.type, material: S.fuselage && S.fuselage.material,
          unknown: R.report.unknown.map(u => u.path + '=' + u.got).join(' '),
          // THE ROWS THE MIGRATORS WRITE (5: the wing stations, 9: the interior tile) - a lift that changes no span or area
          // (the v5 sweep -> stations lift draws the same wing) must still show when it is lost
          rows: [w0 && w0.tipX, w0 && w0.crankX, w0 && w0.sweep, N.cage && N.cage.intCons, N.cage && ('wgSweep' in N.cage)].map(x => (x == null ? '-' : String(r4(x)))).join('/') },
    mass: g.mass, adjusted: R.report.adjusted, stated: R.report.v,
  };
}
const fpDiff = (a, b) => {
  const out = [];
  for (const k of ['v', 'planes', 'engines', 'gear', 'material', 'unknown', 'rows']) if (String(a[k]) !== String(b[k])) out.push(k + ' ' + b[k] + ' -> ' + a[k]);
  for (const k of ['span', 'Sw']) if (!(Math.abs(a[k] - b[k]) <= TOL * Math.max(1e-9, Math.abs(b[k])))) out.push(k + ' ' + b[k] + ' -> ' + a[k]);
  return out;
};

function checkFiles(man, dirList, readFile, masterMan, label) {
  const bad = [];
  for (const e of man.files) {
    const b = readFile(e.file);
    if (b == null) bad.push(e.file + ' is missing (the corpus only grows)');
    else if (sha(b) !== e.sha256) bad.push(e.file + ' changed (its sha256 is not the one it was added with)');
  }
  const listed = new Set(man.files.map(e => e.file));
  for (const f of dirList) if (/\.card$/.test(f) && !listed.has(f)) bad.push(f + ' is in the folder but not in the manifest (add files with tools/card_corpus_add.js)');
  if (masterMan) {
    const here = new Map(man.files.map(e => [e.file, e.sha256]));
    for (const e of masterMan.files) if (here.get(e.file) !== e.sha256) bad.push(e.file + ' is on master\u2019s manifest and not here (or not the same bytes): the corpus only grows');
  }
  return bad;
}

(function main() {
  const man = JSON.parse(fs.readFileSync(MANF, 'utf8'));
  const readFile = f => { try { return fs.readFileSync(path.join(DIR, f)); } catch (e) { return null; } };
  const dirList = fs.readdirSync(DIR);
  let masterMan = null, masterNote = '';
  try { masterMan = JSON.parse(cp.execFileSync('git', ['show', 'origin/master:' + REL], { cwd: path.join(ROOT, '..'), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })); }
  catch (e) { masterNote = 'master has no corpus manifest yet (this branch founds it) or there is no git: the append-only check vs master is skipped'; }

  // ---- --pin-new / --repin: write fingerprints, then stop -------------------------------------------------------------
  if (PIN || REPIN) {
    if (REPIN && !WHY) { console.error('--repin needs --why "<cause>"'); process.exit(2); }
    let n = 0;
    for (const e of man.files) {
      if (PIN && e.fp) continue;
      if (REPIN && e.file !== REPIN) continue;
      const r = fingerprint(C, readFile(e.file).toString('utf8'));
      if (r.err) { console.log('  cannot pin ' + e.file + ': ' + r.err); continue; }
      if (REPIN && e.fp) (e.repins = e.repins || []).push({ day: new Date().toISOString().slice(0, 10), was: e.fp, why: WHY });
      e.fp = r.fp; n++;
    }
    fs.writeFileSync(MANF, JSON.stringify(man, null, 1) + '\n');
    console.log(n + ' fingerprint(s) pinned');
    return;
  }

  console.log('GATE CARDCORPUS - ' + man.files.length + ' frozen plane files, format v' + C.GEN_SPEC_V);
  // 1-2. the files
  const bad = checkFiles(man, dirList, readFile, masterMan);
  ok(bad.length === 0, 'every listed file is there with its bytes, every .card is listed' + (masterMan ? ', nothing of master\u2019s manifest is gone' : '') + (bad.length ? ': ' + bad.slice(0, 4).join('; ') : ''));
  if (masterNote) console.log('  note   ' + masterNote);
  // 3. a file of every version
  const have = new Set(man.files.map(e => e.stated));
  const missing = [];
  for (let v = 5; v <= C.GEN_SPEC_V; v++) if (!have.has(v) && !ABSENT[v]) missing.push(v);
  ok(missing.length === 0, 'a frozen file of every format version 5..' + C.GEN_SPEC_V + (missing.length ? ': none of v' + missing.join(', v') : '') +
     ' (absent by record: ' + Object.keys(ABSENT).map(k => 'v' + k).join(', ') + '; unversioned/flat files: ' + man.files.filter(e => e.stated == null).length + ')');
  // 4-5. through the door, built, fingerprints
  const unpinned = [], refused = [], thrown = [], adjusted = [], moved = [], massBad = [];
  let worst = 0;
  for (const e of man.files) {
    const b = readFile(e.file); if (!b) continue;
    const t0 = Date.now();
    let r;
    try { r = fingerprint(C, b.toString('utf8')); } catch (er) { thrown.push(e.file + ': ' + String(er.message).slice(0, 80)); continue; }
    worst = Math.max(worst, Date.now() - t0);
    if (r.err) { refused.push(e.file + ' ' + r.err); continue; }
    if (r.adjusted.length) adjusted.push(e.file + ': ' + r.adjusted.slice(0, 2).map(a => a.path + ' ' + a.got).join(', '));
    if (!(typeof r.mass === 'number' && isFinite(r.mass) && r.mass > 0)) massBad.push(e.file + ' mass ' + r.mass);
    if (!e.fp) { unpinned.push(e.file); continue; }
    const d = fpDiff(r.fp, e.fp);
    if (d.length) moved.push(e.file + ': ' + d.join(', '));
  }
  ok(refused.length === 0, 'every file opens through the game\u2019s file door (cardRead)' + (refused.length ? ': ' + refused.slice(0, 3).join('; ') : ''));
  ok(adjusted.length === 0, 'the door changes no value of a real file (the cleaner is for hostile files)' + (adjusted.length ? ': ' + adjusted.slice(0, 3).join('; ') : ''));
  ok(thrown.length === 0, 'every file builds (genNormaliseSpec + buildGen) without a throw' + (thrown.length ? ': ' + thrown.slice(0, 3).join('; ') : ''));
  ok(massBad.length === 0, 'every built mass is a finite positive number' + (massBad.length ? ': ' + massBad.slice(0, 3).join('; ') : ''));
  ok(unpinned.length === 0, 'every file has a pinned fingerprint' + (unpinned.length ? ': ' + unpinned.length + ' not (node tools/_cardcorpus_check.js --pin-new)' : ''));
  ok(moved.length === 0, 'every file keeps its fingerprint (version landed, planes, engines, gear, material, span, area, the migrated rows, unknown parts)' +
     (moved.length ? ': ' + moved.length + ' moved - ' + moved.slice(0, 4).join('; ') : ''));
  console.log('  info   slowest file through door + build: ' + worst + ' ms');
  // 6. the page's own chain, one file per stated version
  if (!NOCHAIN) {
    const LB = require('./_load_build.js');
    const pick = new Map();
    for (const e of man.files) if (!pick.has(String(e.stated))) pick.set(String(e.stated), e);
    const chainBad = [];
    for (const [v, e] of pick) {
      try {
        const t0 = Date.now();
        const r = LB.loadBuild(path.join(DIR, e.file));
        const def = C.buildGen(clone(r.spec));
        const good = r.spec && r.spec.v === C.GEN_SPEC_V && isFinite(def.params.gen.mass);
        console.log('  chain  v' + v + ' ' + e.file + ': ' + (good ? 'loads, v' + r.spec.v + ', ' + Math.round(def.params.gen.mass) + ' kg' : 'BAD') + (r.cached ? ' (cached)' : ' (' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)'));
        if (!good) chainBad.push(e.file);
      } catch (er) { chainBad.push(e.file + ': ' + String(er.message).slice(0, 100)); }
    }
    ok(chainBad.length === 0, 'the page\u2019s own load chain (_load_build.js) opens one file of each stated version (' + pick.size + ')' + (chainBad.length ? ': ' + chainBad.join('; ') : ''));
  } else console.log('  note   --no-chain: the page chain was not run (never the verdict)');

  // ---- the selftest: each sabotage must go red ------------------------------------------------------------------------
  if (SELF) {
    const red = (what, hit) => { console.log('  selftest ' + what + ': ' + (hit ? 'red (ok)' : 'GREEN - the check is inert')); if (!hit) fails++; };
    // a migrator removed: the v5 lift (wing stations) - the v5 files' fingerprints must move
    const v5 = man.files.filter(e => e.stated === 5 && e.fp);
    const keep = C.GEN_MIGRATORS[5];
    let hit = false;
    try { C.GEN_MIGRATORS[5] = r => r; for (const e of v5) { try { const r = fingerprint(C, readFile(e.file).toString('utf8')); if (r.err || fpDiff(r.fp, e.fp).length) hit = true; } catch (er) { hit = true; } } }
    finally { C.GEN_MIGRATORS[5] = keep; }
    red('the v5 -> v6 migrator removed (' + v5.length + ' v5 files)', v5.length > 0 && hit);
    const m2 = clone(man);
    red('a listed file deleted', checkFiles(m2, dirList, f => (f === man.files[0].file ? null : readFile(f)), null).length > 0);
    red('a byte changed', checkFiles(m2, dirList, f => { const b = readFile(f); if (f === man.files[1].file && b) { const c = Buffer.from(b); c[c.length - 2] ^= 1; return c; } return b; }, null).length > 0);
    red('an unlisted file', checkFiles(m2, dirList.concat(['stray.card']), readFile, null).length > 0);
    const mm = clone(man); mm.files.push({ file: 'gone.card', sha256: '0' });
    red('an entry master lists, dropped here', checkFiles(man, dirList, readFile, mm).length > 0);
  }
  console.log('GATE CARDCORPUS: ' + (fails ? 'FAIL' : 'PASS'));
  process.exit(fails ? 1 : 0);
})();
