#!/usr/bin/env node
// GATE BETA - THE BETA TESTERS' GAME (3 Dec 2026, the user: "I have beta testers. I consider only sandbox to be reasonably
// ready. Can we have a test version with only sandbox accessible from the menu ... Keep the graphic setting option on menu
// though"; "I'd also want to author the plane list offered by default, and we need to hide the duplicate and WIP ones for
// that version"; "on first load, what's loading in the garage? Should be the Cub").
// BETA-TRIAGE (3 Dec, the user again): "The wrong Cub is loaded by default, we need the exact one from the plane list";
// "The beta version should not show the planes in progress"; "Petrel, Cessna, the Archaeopteryx, the Electric trainer and
// 2-3 others have no pictures; I've reported so many times there should be a bigger issue" (the bigger issue: the Fleet's
// and New Plane's list tiles asked p.thumb, set on 26 of 94 rows, while the bake keys a row 'list:<n>' - fleet_screen.js /
// new_plane.js THUMBS-KEY).
// The beta: beta.html -> index.html?beta=1, remembered as localStorage flydiy.beta (welcome.js's menu, garage.js isBeta).
// Boots of the real garage (tools/plane_shot.js, SwiftShader, a fresh profile each; plane_shot's page is a rig, so the
// first-load Cub is asked with ?firstcub=1):
//   BETA (?beta=1)   the mode menu is the normal one minus Story (USER 23 Dec; was Sandbox + Settings only), its below-minimum
//                    warning included; the plane list is EXACTLY builds/lists/official_planes.json's
//                    rows, in its order; every picker empty of the rest: no candidates, no official pool (New Plane's
//                    pools); the fresh profile opened the plane list's row 1 itself (its file); every beta row's thumbnail
//                    and hero resolve on the live paths; the plaque's Retake picture shoots the stand as the row's picture
//   NORMAL           not the beta; the mode menu keeps its other rows; the plane list is the player's classes as before, the
//                    candidates and the official pool are offered; the fresh profile opened the list's row 1 too
//   ?beta=0          the flag remembered, then left: the normal game, the flag cleared
// And on disk: every beta row's thumbnail and hero are baked after its build file's last change (git dates).
//   node tools/_beta_check.js [--verbose]
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { spawnSync, execFileSync } = require('child_process');
const T = __dirname, ROOT = path.join(T, '..');
const VERB = process.argv.includes('--verbose');
let fails = 0;
const ok = (c, msg, extra) => { console.log((c ? '  ok   ' : '  FAIL ') + msg + (extra !== undefined && extra !== '' ? '  (' + extra + ')' : '')); if (!c) fails++; return !!c; };

const PROBE = String.raw`(async () => {
  const W = ms => new Promise(r => setTimeout(r, ms));
  const out = {};
  const q0 = location.search || '';
  // (the ?beta=0 boot: the flag as beta.html left it, set before the reads, so planeLists' own read must clear it)
  if (/[?&]beta=0/.test(q0)) { try { localStorage.setItem('flydiy.beta', '1'); } catch (e) {} }
  const G = window.GARAGE_SPEC, WE = window.WELCOME, PT = window.PLANE_THUMB;
  try { out.beta = /[?&]beta=0(&|$)/.test(q0) ? false : (/[?&]beta=1(&|$)/.test(q0) || localStorage.getItem('flydiy.beta') === '1'); } catch (e) { out.beta = null; }
  try { const l = G && G.planeLists ? await G.planeLists() : null; out.list = l ? l.map(p => p.n) : null; out.lists = l ? [...new Set(l.map(p => p.list))] : null; out.extra = l ? l.filter(p => !p.official).map(p => [p.n, p.list]) : null; out.boats = l ? l.filter(p => p.list === 'boatlab').map(p => p.n) : null; } catch (e) { out.listErr = String(e); }
  try { const c = G && G.candidates ? await G.candidates() : null; out.cands = c ? c.length : null; } catch (e) { out.candErr = String(e); }
  try { const c = G && G.officialPool ? await G.officialPool() : null; out.pool = c ? c.length : null; } catch (e) { out.poolErr = String(e); }
  out.isBetaFn = !!(G && typeof G.isBeta === 'function');
  if (/[?&]beta=1(&|$)/.test(q0) && window.FLEET_SCREEN) {
    try {
      const fleet = window.FLEET_SCREEN;
      fleet.open({ tab: 'all' });
      for (let i = 0; i < 100 && fleet._tiles().length < (out.list || []).length; i++) await W(100);
      out.fleet = fleet._tiles().map(t => ({ key: t.k, cls: t.cls }));
      fleet.close();
    } catch (e) { out.fleetErr = String(e); }
  }
  try { const j = await (await fetch('/flyDiy/builds/lists/official_planes.json', { cache: 'no-store' })).json(); out.file = j.rows; } catch (e) { out.fileErr = String(e); }
  let rows = [];
  try { const j = await (await fetch('/flyDiy/builds/lists/plane_lists.json', { cache: 'no-store' })).json(); rows = j.planes;
    out.deleted = rows.filter(p => p.deleted).map(p => p.n); out.fileBoats = rows.filter(p => p.list === 'boatlab').map(p => p.n);
    const r1 = rows.find(p => p.n === 1); out.row1 = r1 ? { file: r1.file || null, key: r1.thumb || 'list:1' } : null; } catch (e) {}
  try { out.flagAfter = localStorage.getItem('flydiy.beta'); } catch (e) {}
  out.cub = window.GARAGE_FIRST_CUB || null;
  out.pqShot = !!document.getElementById('pqShot');
  // THE PICTURES: every beta row's thumbnail and hero through PLANE_THUMB (its indexes landed), each URL fetched
  if (/[?&]beta=1(&|$)/.test(q0) && PT) {
    try {
      PT.get('list:1'); PT.hero('list:1');
      for (let i = 0; i < 100 && (PT.baked == null || PT.heroes == null); i++) await W(100);
      const head = async u => { if (!u) return false; try { const r = await fetch(u, { method: 'HEAD', cache: 'no-store' }); return r.ok; } catch (e) { return false; } };
      out.pics = [];
      for (const n of out.file || []) {
        const p = rows.find(x => x.n === n); if (!p) { out.pics.push({ n, key: null }); continue; }
        const key = p.thumb || 'list:' + n, tu = PT.get(key), hu = PT.hero(key);
        out.pics.push({ n, key, thumb: await head(tu), hero: await head(hu), tu, hu });
      }
    } catch (e) { out.picsErr = String(e); }
    // THE RETAKE: row 1 onto the stand through the list's door, still, then the plaque's Retake picture (its button)
    try {
      const r1 = rows.find(p => p.n === 1);
      G.openListed(r1);
      for (let i = 0; i < 600 && !(G.shotKey && G.shotKey()); i++) await W(100);
      await W(3000);
      const key = G.shotKey ? G.shotKey() : null, b = document.getElementById('pqShot');
      out.retake = { key };
      if (b && key) {
        const before = PT.get(key);
        b.click();
        for (let i = 0; i < 600 && !(PT.own && PT.own(key)); i++) await W(100);
        const got = PT.get(key), hero = PT.hero(key);
        out.retake.data = /^data:image\//.test(got || ''); out.retake.hero = /^data:image\//.test(hero || '');
        out.retake.changed = got !== before; out.retake.bytes = (got || '').length;
        out.retake.note = (document.getElementById('pqShotNote') || {}).textContent || '';
        try { localStorage.removeItem('flydiy.thumb.own:' + key); } catch (e) {}
      }
    } catch (e) { out.retakeErr = String(e); }
  }
  try {
    if (WE && WE.menu) { WE.menu(); await W(400);
      out.menu = [...document.querySelectorAll('#welcome .wmode')].map(b => b.dataset.mode);
      const o = document.getElementById('welcome'); if (o) o.remove();
      // WS-574 / BETA-MENU (USER 23 Dec): a machine below the full game's minimum (decide's below: the HP's Intel, a base Mac)
      // sees the warning and the greyed rows on this page too - the menu opened once more on such a decision, then put back
      const was = WE.decision;
      try { WE.decision = Object.assign({}, was || {}, { below: 'Intel integrated graphics' }); WE.menu(); await W(400);
        out.lowWarn = !!document.querySelector('#welcome .wwarn'); out.lowDim = [...document.querySelectorAll('#welcome .wmode.wdim')].map(b => b.dataset.mode);
        const o2 = document.getElementById('welcome'); if (o2) o2.remove(); } finally { WE.decision = was; } }
  } catch (e) { out.menuErr = String(e); }
  try { localStorage.removeItem('flydiy.beta'); } catch (e) {}   // (the rig's profile left as the normal page)
  return out;
})()`;

const boot = query => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'beta_'));
  const pf = path.join(tmp, 'probe.js'); fs.writeFileSync(pf, PROBE);
  const args = [path.join(T, 'plane_shot.js'), '--build', 'builds/cub_2026-09-20_corrected.json', '--out', tmp, '--views', 's',
    '--probe', pf, '--probe-secs', '300', '--secs', '1140'];   // (WS-523: plane_shot's own stop, under the 1200 s kill below - it closes its remote tab itself)
  if (query) args.push('--query', query);
  const r = spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', timeout: 1200000, maxBuffer: 64 << 20 });
  const lines = String(r.stdout || '') + String(r.stderr || '');
  const m = lines.match(/PROBE \S+ (\{.*\})\s*$/m);
  let P = null; try { P = m ? JSON.parse(m[1]) : null; } catch (e) { P = null; }
  if (!P && VERB) console.log(lines.slice(-3000));
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) {}
  return { P, tail: lines.split('\n').filter(l => /FAIL|PROBE|rror/.test(l)).slice(-3).join(' | ') || 'exit ' + r.status };
};
// THE BOAT LAB (15 Dec, the user on the nine flying-boat prototypes: "I'll test them, and they should not appear in the beta"):
// rows 114-122 have a section of their own on the normal page, class 'boatlab' - not 'wip', and nothing else may take it
// (REGROUP, the user 24 Dec: list:122, the twin-boom pusher, dropped - the boat lab is 114-121, eight)
const BOATS = [114, 115, 116, 117, 118, 119, 120, 121], isBoat = n => BOATS.includes(n);
const firstCub = (P, who) => ok(P.cub && P.cub.n === 1 && P.row1 && P.cub.file === P.row1.file,
  who + ': a fresh profile stands the plane list\'s row 1 itself (its own file, through the list\'s door)', 'opened ' + JSON.stringify(P.cub) + ' / row 1 ' + JSON.stringify(P.row1 && P.row1.file));

// ON DISK: every beta row's pictures exist and are baked after the build file's last change
console.log('BETA the beta rows\' pictures on disk');
{
  const L = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds', 'lists', 'plane_lists.json'), 'utf8')).planes;
  const B = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds', 'lists', 'official_planes.json'), 'utf8')).rows;
  const TH = JSON.parse(fs.readFileSync(path.join(ROOT, 'media', 'thumbs', 'index.json'), 'utf8')).thumbs;
  const HE = JSON.parse(fs.readFileSync(path.join(ROOT, 'media', 'heroes', 'index.json'), 'utf8')).heroes;
  // BAKED-FROM (BETA-CONTENT, 24 Dec): the bake records the card file and its content (git hash-object) each list: picture was
  // drawn from (thumb_bake.js index.from). A picture whose record names this row's file with the file's content as it is now is
  // CURRENT whatever the dates say: a card change that does not touch the drawing (WS-553 Part A's layoutV insert, 23 Dec) re-bakes
  // byte for byte, and git then has no newer picture to date. No record, another file, or other content: the date rule as before.
  const TF = JSON.parse(fs.readFileSync(path.join(ROOT, 'media', 'thumbs', 'index.json'), 'utf8')).from || {};
  const HF = JSON.parse(fs.readFileSync(path.join(ROOT, 'media', 'heroes', 'index.json'), 'utf8')).from || {};
  const blobOf = f => { try { return execFileSync('git', ['hash-object', '--', f], { cwd: ROOT, encoding: 'utf8' }).trim(); } catch (e) { return ''; } };
  const sameAs = (R, key, f) => !!(R[key] && R[key].file === f && R[key].blob && R[key].blob === blobOf(f));
  // a file's date: its last commit, or (changed in the tree, not committed) its mtime
  const dirty = new Set(String(execFileSync('git', ['status', '--porcelain', '--', 'builds', 'media/thumbs', 'media/heroes'], { cwd: ROOT, encoding: 'utf8' }))
    .split('\n').filter(Boolean).map(l => l.slice(3).replace(/^"|"$/g, '').replace(/^flyDiy\//, '')));
  const when = f => { if (dirty.has(f)) { try { return fs.statSync(path.join(ROOT, f)).mtimeMs / 1000; } catch (e) { return 0; } }
    try { return +execFileSync('git', ['log', '-1', '--format=%ct', '--', f], { cwd: ROOT, encoding: 'utf8' }).trim() || 0; } catch (e) { return 0; } };
  const bad = [], old = [];
  for (const n of B) {
    const p = L.find(x => x.n === n); if (!p) { bad.push(n + ' (no row)'); continue; }
    const key = p.thumb || 'list:' + n, t = TH[key], h = HE[key];
    if (!t || !fs.existsSync(path.join(ROOT, 'media', 'thumbs', t)) || !h || !fs.existsSync(path.join(ROOT, 'media', 'heroes', h))) { bad.push(n + ' ' + key); continue; }
    if (p.file) { const b = when(p.file), tt = when('media/thumbs/' + t), hh = when('media/heroes/' + h);
      if ((tt < b && !sameAs(TF, key, p.file)) || (hh < b && !sameAs(HF, key, p.file))) old.push(n + ' ' + key + ' (build ' + new Date(b * 1000).toISOString().slice(0, 10) + ')'); }
  }
  ok(!bad.length, 'BETA: every beta row has a baked thumbnail and hero on disk (media/thumbs, media/heroes, its key)', bad.join(', ') || B.length + ' rows');
  ok(!old.length, 'BETA: every beta row\'s pictures are current (baked after its build file\'s last change)', old.join(', ') || B.length + ' rows');
}
console.log('BETA the beta boot (?beta=1)');
{
  const { P, tail } = boot('beta=1&firstcub=1');
  if (ok(P, 'BETA: the garage booted in beta and the probe ran', P ? '' : tail)) {
    ok(P.beta === true, 'BETA: the page is the beta (?beta=1 / flydiy.beta)');
    const menu = P.menu || [];
    // BETA-MENU (USER 23 Dec: "Hotfix the beta. The rule is that it's the normal menu minus the story button"; re-pinned from the
    // 3 Dec rule, "the mode menu holds only Sandbox and Settings"): Lab, Sandbox and Settings, no Story
    ok(menu.length === 3 && menu.includes('lab') && menu.includes('sandbox') && menu.includes('settings') && !menu.includes('story'),
      'BETA: the mode menu is the normal one minus Story (Lab, Sandbox, Settings; USER 23 Dec)', JSON.stringify(menu) + (P.menuErr ? ' ' + P.menuErr : ''));
    ok(P.lowWarn === true && (P.lowDim || []).join() === 'sandbox',
      'BETA: below the minimum the beta warns and greys Sandbox as the normal menu does (the Lab first; USER 23 Dec, WS-574)', 'warn ' + P.lowWarn + ', greyed ' + JSON.stringify(P.lowDim) + (P.menuErr ? ' ' + P.menuErr : ''));
    const want = (P.file || []).filter(n => !(P.deleted || []).includes(n));
    ok(Array.isArray(P.list) && JSON.stringify(P.list) === JSON.stringify(want),
      'BETA: the plane list (Fleet, New Plane\'s real planes) is exactly official_planes.json\'s rows, in its order', 'list ' + JSON.stringify(P.list) + ' / file ' + JSON.stringify(want));
    const fleet = P.fleet || [];
    ok(fleet.map(t => t.key).join() === want.map(n => 'list:' + n).join(),
      'BETA: the Fleet displays the authored order', P.fleetErr || fleet.map(t => t.key).join());
    // REGROUP (the user 24 Dec: "reclassify them into Real ... and Fantasy ... We'll drop the WIP series"): the Fleet groups a
    // player's plane by its cls, and the user classed Risen Real (row 111, its reference still to add) - shown with the Real planes
    ok(fleet.some(t => t.key === 'list:111' && t.cls === 'real'), 'BETA: Risen is displayed with the Real planes, its class (REGROUP: no WIP group)');
    ok(JSON.stringify(P.fileBoats) === JSON.stringify(BOATS) && (P.list || []).length > 0 && fleet.length > 0 && P.boats && !P.boats.length && !P.list.some(isBoat) &&
       !fleet.some(t => t.cls === 'boatlab' || isBoat(+String(t.key).replace('list:', ''))),
       'BETA: neither the plane list nor the Fleet holds a boat-lab row (plane_lists.json has the nine)', 'file ' + JSON.stringify(P.fileBoats) + ', list ' + JSON.stringify(P.boats) + ', Fleet ' + fleet.filter(t => t.cls === 'boatlab').length);
    ok(P.cands === 0, 'BETA: the candidates picker is empty (no planes in progress)', 'candidates ' + P.cands);
    ok(P.isBetaFn && P.pool === 0, 'BETA: New Plane\'s official pool is empty and New Plane can ask the flag (its pools and authored recreations hidden)', 'pool ' + P.pool + ', isBeta ' + P.isBetaFn);
    firstCub(P, 'BETA');
    const pics = P.pics || [];
    const miss = pics.filter(x => !x.thumb || !x.hero).map(x => x.n + ' ' + x.key + (x.thumb ? '' : ' thumb ' + x.tu) + (x.hero ? '' : ' hero ' + x.hu));
    ok(pics.length && pics.length === (P.file || []).length && !miss.length,
      'BETA: every beta row\'s thumbnail and hero resolve through PLANE_THUMB on the live paths (the lists\' own keys)', miss.join(', ') || pics.length + ' rows' + (P.picsErr ? ' ' + P.picsErr : ''));
    const R = P.retake || {};
    ok(P.pqShot && R.key === (P.row1 && P.row1.key) && R.data && R.hero && R.changed,
      'BETA: the plaque\'s Retake picture shoots the stand as the row\'s picture, read first by the lists (thumb and hero)', JSON.stringify(R) + (P.retakeErr ? ' ' + P.retakeErr : ''));
  }
}
console.log('BETA the normal page (no flag)');
{
  const { P, tail } = boot('firstcub=1');
  if (ok(P, 'BETA: the normal garage booted and the probe ran', P ? '' : tail)) {
    ok(P.beta === false, 'BETA: the normal page is not the beta');
    const menu = P.menu || [];
    ok(menu.includes('sandbox') && menu.includes('settings') && menu.length > 2, 'BETA: the normal mode menu keeps its other rows', JSON.stringify(menu));
    const L = new Set(P.lists || []);
    ok(L.has('reproduction') && L.has('original') && L.has('wip'), 'the full list includes reproductions, originals and WIP', JSON.stringify(P.lists));
    ok(Array.isArray(P.file) && JSON.stringify((P.list || []).slice(0, P.file.length)) === JSON.stringify(P.file) &&
       P.extra && P.extra.length > 0 && P.extra.every(row => row[1] === (isBoat(row[0]) ? 'boatlab' : 'wip')),
       'the full list starts with the same official roster and categorizes extra rows as WIP, the boat lab\'s eight as their own',
       (P.extra || []).filter(row => row[1] !== (isBoat(row[0]) ? 'boatlab' : 'wip')).map(row => row.join(' ')).join(', '));
    ok(JSON.stringify((P.boats || []).slice().sort((a, b) => a - b)) === JSON.stringify(BOATS), 'the boat lab is rows 114-121, all eight and no other row', JSON.stringify(P.boats));
    ok(P.cands > 0 && P.pool > 0, 'BETA: the normal page offers the candidates and the official pool', 'candidates ' + P.cands + ', pool ' + P.pool);
    firstCub(P, 'BETA (normal)');
  }
}
console.log('BETA leaving it (?beta=0, the flag remembered)');
{
  // the flag set as beta.html leaves it, then the page opened with ?beta=0: not the beta, the flag gone, the player's lists
  const { P, tail } = boot('beta=0');
  if (ok(P, 'BETA: the ?beta=0 garage booted and the probe ran', P ? '' : tail)) {
    ok(P.beta === false && P.flagAfter === null, 'BETA: ?beta=0 is the normal game and clears the remembered flag', 'beta ' + P.beta + ', flydiy.beta ' + JSON.stringify(P.flagAfter));
    const L = new Set(P.lists || []);
    ok(L.has('reproduction') && L.has('original') && L.has('wip') && P.cands > 0, 'BETA: ...with the player lists and the candidates', JSON.stringify(P.lists) + ', candidates ' + P.cands);
  }
}
console.log('GATE BETA: ' + (fails ? 'FAIL' : 'PASS'));
process.exitCode = fails ? 1 : 0;
