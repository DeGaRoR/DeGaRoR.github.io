#!/usr/bin/env node
// GATE WORLDORIGIN (WS-794, Game, 28 Dec; A0: "a rule row so it cannot come back; the exception list may only shrink") -
// THE OUTSIDE VIEW HOLDS STILL WHEN THE PLANE DOES: no world-space vertex rounds on the GPU at the far strips.
// Why: the GPU computes modelView x position in f32. A mesh whose vertices (or instances) sit at world x/z, with the object at
// the origin, cancels a ~24 km vertex against a ~24 km view translation: one f32 step (1.95 mm past 16.4 km) that a 1 urad
// camera turn re-rounds - 0.5 px a picture on the runway 5 m ahead at Pacific (W7 camjit, 28 Dec), the sparkle rocks counted
// (WS-754: 1.2-1.5 % of the pixels live, 0.006 % with the camera frozen). A LOCAL mesh (vertices about its own centre,
// object.position = the centre) is exact: three.js makes its modelView in f64.
//   0. THE RULE, at w7 (the farthest land strip, 24.0 km): every visible drawn object in the world scene reaches at most
//      REACH_MAX m from its OWN origin (camjit_check.js --scan=1: the farthest vertex in object space + the farthest
//      instance / batch translation), grouped by the material's progOwner. A key over REACH_MAX that is not in EXCEPT
//      FAILS. EXCEPT is today's list (the census of 28 Dec) and MAY ONLY SHRINK: a key in it that no longer reaches over
//      REACH_MAX is printed "may leave the list" (remove it in the same commit as its fix).
//   1. THE WOBBLE, the C172 (the user's, 26 Dec) idling, parking brake on, chase view: res32 (the f32 step minus the f64
//      step of ground points 5 / 20 / 100 m ahead of the eye, px on a 1080-px screen) at HOME under the home bars, at w7
//      under the w7 bars (today's level: they come down with each fix, never up).
//   2. The same with the DC-3 (official row 12, builds/candidates/dc3_2026-10.json: the big radial, its idle buzz).
// The second path (shaders that do world-space maths in f32 on local meshes - trees' sway, ground lookups, vPavW, water;
// D:/Dev/flydiy-notes/plans/WS-794-WORLDSPACE-MESHES.md D) is NOT seen by row 0: rows 1-2 see vertex positions only.
//   node tools/_worldorigin_check.js [--shard=i/3]
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const SH = require('./_shard.js');
const argv = process.argv.slice(2), arg = (k, d) => { const a = argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const ROOT = path.resolve(arg('root', path.join(__dirname, '..'))), T = path.join(ROOT, 'tools');
const C172 = 'builds/cessna172r_2026-12-26.json', DC3 = 'builds/candidates/dc3_2026-10.json', FAR = 'w7';
const REACH_MAX = 2048;   // m: f32's step at 1024-2048 m = 0.12 mm -> <= 0.03 px at 5 m ahead
// THE EXCEPTIONS (progOwner keys over REACH_MAX on 28 Dec; MAY ONLY SHRINK) - filled from the census
const EXCEPT = [];
// THE BARS (px per picture, res32 max at 5 / 20 / 100 m; home = home's level x 3; w7 = today's level - comes down with each fix)
const BARS = { home: [0.05, 0.02, 0.01], [FAR]: [0.6, 0.15, 0.04] };
let checks = 0, fails = 0;
const yes = (c, what) => { checks++; if (!c) fails++; console.log('  ' + (c ? 'ok  ' : 'FAIL') + ' ' + what); };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'worldorigin-'));
function tool(args, name) {
  const out = path.join(tmp, name + '.json'), t0 = Date.now();
  const r = cp.spawnSync(process.execPath, [path.join(T, 'camjit_check.js'), '--root=' + ROOT, '--out=' + out].concat(args), { encoding: 'utf8', maxBuffer: 64 << 20 });
  let J = null; try { J = JSON.parse(fs.readFileSync(out, 'utf8')); } catch (e) { J = { fatal: 'no JSON: ' + e.message, stderr: String(r.stderr || '').slice(-600) }; }
  console.log('  (' + name + ': ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s, exit ' + r.status + ')');
  const S = J && J.sites && J.sites[0];
  return { J, S, ok: !!(S && !S.fatal && !J.fatal && S.live && S.rows > 0 && !(S.errors || []).length),
    why: J.fatal ? String(J.fatal).slice(0, 300) : S && S.fatal ? String(S.fatal).slice(0, 300) : S ? 'live ' + S.live + ', ' + S.rows + ' pictures, errors ' + JSON.stringify((S.errors || []).slice(0, 3)).slice(0, 200) : 'no site' };
}
function wobble(card, tag) {
  for (const at of ['home', FAR]) {
    const R = tool(['--at=' + at, '--build=' + card, '--n=600', '--obj=pavement:'], tag + '-' + at);
    yes(R.ok, tag + ' at ' + at + ': idling in the chase view, 600 pictures, no page error (' + R.why + (R.S ? ', ' + R.S.fromOrigin + ' m from the origin' : '') + ')');
    const W0 = R.S && R.S.wobble && R.S.wobble.stand, B = BARS[at], O = R.S && R.S.obj;
    if (!W0) { yes(false, tag + ' at ' + at + ': res32 measured'); continue; }
    // through the strip mesh under the eye (--obj=pavement:) when there is one, else the world-space model (no strip mesh: none drawn)
    console.log('    (' + tag + ' at ' + at + ': ' + (O ? 'through "' + O.name + '" at ' + O.pos.join(', ') + (O.identity ? ' (identity: world-space)' : '') + ', nearest vertex ' + O.gapM + ' m (-1: the spawn strip by name)' : 'no pavement mesh near the eye: the world-space model') + ')');
    W0.at.slice(0, 3).forEach((a, k) => { const w = O && a.res32obj ? a.res32obj : a.res32;
      yes(w.max != null && w.max <= B[k], tag + ' at ' + at + ', ' + a.d + ' m ahead: the f32 wobble ' + w.med + ' / ' + w.p95 + ' / ' + w.max
      + ' px (med / p95 / max) <= ' + B[k] + ' (a world-space mesh would give ' + a.res32.p95 + ' p95; the true step ' + a.step64.p95 + ' px p95)'); });
  }
}
(async () => {
  console.log('== GATE WORLDORIGIN: no world-space vertex rounds at the far strips (WS-794)' + SH.tag + ' ==');
  if (SH.take()) {
    const R = tool(['--at=' + FAR, '--n=60', '--scan=1'], 'cub-scan');
    yes(R.ok && R.S.reach && R.S.reach.rows.length > 0, 'the Cub at ' + FAR + ' (' + (R.S ? R.S.fromOrigin : '?') + ' m out): the world scene scanned (' + R.why
      + (R.S && R.S.reach ? ', ' + R.S.reach.rows.length + ' keys, ' + R.S.reach.ms + ' ms' : '') + ')');
    const rows = (R.S && R.S.reach && R.S.reach.rows) || [], over = rows.filter(r => r.reach > REACH_MAX);
    for (const r of over) console.log('    over ' + REACH_MAX + ' m: ' + r.reach + ' m  ' + r.kind + ' x' + r.objects + (r.items > r.objects ? ' (' + r.items + ' items)' : '') + '  "' + r.key + '"'
      + (EXCEPT.includes(r.key) ? '  [excepted]' : '') + (r.worst ? '  worst: ' + r.worst : ''));
    const news = over.filter(r => !EXCEPT.includes(r.key));
    yes(news.length === 0, 'every visible drawn object reaches <= ' + REACH_MAX + ' m from its own origin, but the listed exceptions (' + over.length + ' over, '
      + (over.length - news.length) + ' excepted' + (news.length ? '; NEW: ' + news.map(r => '"' + r.key + '" ' + r.reach + ' m').join(', ') : '') + ')');
    const gone = EXCEPT.filter(k => !over.some(r => r.key === k));
    if (gone.length) console.log('    may leave the list (no longer over ' + REACH_MAX + ' m, or not drawn here): ' + gone.map(k => '"' + k + '"').join(', '));
  }
  if (SH.take()) wobble(C172, 'the C172');
  if (SH.take()) wobble(DC3, 'the DC-3');
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) {}
  console.log('  ' + (checks - fails) + '/' + checks + ' checks');
  console.log('GATE WORLDORIGIN: ' + (fails ? 'FAIL' : 'PASS'));
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('  FAIL ' + (e && e.stack || e)); console.log('GATE WORLDORIGIN: FAIL'); process.exit(1); });
