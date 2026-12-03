#!/usr/bin/env node
// GATE BETA - THE BETA TESTERS' GAME (3 Dec 2026, the user: "I have beta testers. I consider only sandbox to be reasonably
// ready. Can we have a test version with only sandbox accessible from the menu ... Keep the graphic setting option on menu
// though"; "I'd also want to author the plane list offered by default, and we need to hide the duplicate and WIP ones for
// that version"; "on first load, what's loading in the garage? Should be the Cub").
// The beta: beta.html -> index.html?beta=1, remembered as localStorage flydiy.beta (welcome.js's menu, garage.js isBeta).
// Two boots of the real garage (tools/plane_shot.js, SwiftShader, a fresh profile each):
//   BETA (?beta=1)   the mode menu holds only Sandbox and Settings; the plane list is EXACTLY builds/lists/beta_planes.json's
//                    rows, in its order; no candidates; the fresh profile opened the canon Cub (the list's row 1)
//   NORMAL           not the beta; the mode menu keeps its other rows; the plane list is the player's classes as before and
//                    the candidates are offered; no Cub load
//   node tools/_beta_check.js [--verbose]
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { spawnSync } = require('child_process');
const T = __dirname, ROOT = path.join(T, '..');
const VERB = process.argv.includes('--verbose');
let fails = 0;
const ok = (c, msg, extra) => { console.log((c ? '  ok   ' : '  FAIL ') + msg + (extra !== undefined && extra !== '' ? '  (' + extra + ')' : '')); if (!c) fails++; return !!c; };

const PROBE = String.raw`(async () => {
  const W = ms => new Promise(r => setTimeout(r, ms));
  const out = {};
  // (the ?beta=0 boot: the flag as beta.html left it, set before the reads, so planeLists' own read must clear it)
  if (/[?&]beta=0/.test(location.search || '')) { try { localStorage.setItem('flydiy.beta', '1'); } catch (e) {} }
  const G = window.GARAGE_SPEC, WE = window.WELCOME;
  try { const q = location.search || '';
    out.beta = /[?&]beta=0(&|$)/.test(q) ? false : (/[?&]beta=1(&|$)/.test(q) || localStorage.getItem('flydiy.beta') === '1'); } catch (e) { out.beta = null; }
  try { const l = G && G.planeLists ? await G.planeLists() : null; out.list = l ? l.map(p => p.n) : null; out.lists = l ? [...new Set(l.map(p => p.list))] : null; } catch (e) { out.listErr = String(e); }
  try { const c = G && G.candidates ? await G.candidates() : null; out.cands = c ? c.length : null; } catch (e) { out.candErr = String(e); }
  try { const j = await (await fetch('/flyDiy/builds/lists/beta_planes.json', { cache: 'no-store' })).json(); out.file = j.rows; } catch (e) { out.fileErr = String(e); }
  try { const j = await (await fetch('/flyDiy/builds/lists/plane_lists.json', { cache: 'no-store' })).json(); out.deleted = j.planes.filter(p => p.deleted).map(p => p.n); } catch (e) {}
  try { out.flagAfter = localStorage.getItem('flydiy.beta'); } catch (e) {}
  out.cub = window.GARAGE_BETA_CUB || null;
  try {
    if (WE && WE.menu) { WE.menu(); await W(400);
      out.menu = [...document.querySelectorAll('#welcome .wmode')].map(b => b.dataset.mode);
      const o = document.getElementById('welcome'); if (o) o.remove(); }
  } catch (e) { out.menuErr = String(e); }
  try { localStorage.removeItem('flydiy.beta'); } catch (e) {}   // (the rig's profile left as the normal page)
  return out;
})()`;

const boot = query => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'beta_'));
  const pf = path.join(tmp, 'probe.js'); fs.writeFileSync(pf, PROBE);
  const args = [path.join(T, 'plane_shot.js'), '--build', 'builds/cub_2026-09-20_corrected.json', '--out', tmp, '--views', 's',
    '--probe', pf, '--probe-secs', '200'];
  if (query) args.push('--query', query);
  const r = spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', timeout: 900000, maxBuffer: 64 << 20 });
  const lines = String(r.stdout || '') + String(r.stderr || '');
  const m = lines.match(/PROBE \S+ (\{.*\})\s*$/m);
  let P = null; try { P = m ? JSON.parse(m[1]) : null; } catch (e) { P = null; }
  if (!P && VERB) console.log(lines.slice(-3000));
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) {}
  return { P, tail: lines.split('\n').filter(l => /FAIL|PROBE|rror/.test(l)).slice(-3).join(' | ') || 'exit ' + r.status };
};

console.log('BETA the beta boot (?beta=1)');
{
  const { P, tail } = boot('beta=1');
  if (ok(P, 'BETA: the garage booted in beta and the probe ran', P ? '' : tail)) {
    ok(P.beta === true, 'BETA: the page is the beta (?beta=1 / flydiy.beta)');
    const menu = P.menu || [];
    ok(menu.length === 2 && menu.includes('sandbox') && menu.includes('settings'),
      'BETA: the mode menu holds only Sandbox and Settings (story, career, garage-only, mission editor hidden)', JSON.stringify(menu) + (P.menuErr ? ' ' + P.menuErr : ''));
    const want = (P.file || []).filter(n => !(P.deleted || []).includes(n));
    ok(Array.isArray(P.list) && JSON.stringify(P.list) === JSON.stringify(want),
      'BETA: the plane list is exactly beta_planes.json\'s rows, in its order', 'list ' + JSON.stringify(P.list) + ' / file ' + JSON.stringify(want));
    ok(P.cands === 0, 'BETA: no candidates offered', 'candidates ' + P.cands);
    ok(P.cub === 1, 'BETA: a fresh profile stands the canon Piper Cub (the list\'s row 1, through its own door)', 'opened row ' + P.cub);
  }
}
console.log('BETA the normal page (no flag)');
{
  const { P, tail } = boot('');
  if (ok(P, 'BETA: the normal garage booted and the probe ran', P ? '' : tail)) {
    ok(P.beta === false, 'BETA: the normal page is not the beta');
    const menu = P.menu || [];
    ok(menu.includes('sandbox') && menu.includes('settings') && menu.length > 2, 'BETA: the normal mode menu keeps its other rows', JSON.stringify(menu));
    const L = new Set(P.lists || []);
    ok(L.has('reproduction') && L.has('original') && L.has('wip'), 'BETA: the normal plane list is the player\'s classes, as before', JSON.stringify(P.lists));
    ok(P.cands > 0, 'BETA: the normal page offers the candidates', 'candidates ' + P.cands);
    ok(!P.cub, 'BETA: no Cub load outside the beta', 'opened ' + P.cub);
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
