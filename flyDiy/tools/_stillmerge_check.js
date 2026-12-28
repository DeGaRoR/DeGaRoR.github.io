#!/usr/bin/env node
// _stillmerge_check.js - GATE STILLMERGE (WS-771 part 1, A0 28 Dec): THE STILL AIRFRAME IS ONE DRAW PER LOOK, AND STAYS SO.
// src/viewer/app.js scuffMat (SCUFF-POOL: one scuffed copy per source material and kind; ?scuffpool=0 the copy per bucket)
// and mergeStill (G576: the buckets nothing moves, one draw per material).
//
// WHY: AEROSKIN pools its materials on look, and G576 folds the still buckets of one material into one draw (craftStill). Since
// the damage went on by default (18 Oct) scuffMat made a copy PER BUCKET, every bucket its own uuid, and the fold folded nothing
// on the big aeroplanes: the DC-3-alike's 157 skin draws standing (Perf's draw_census, 28 Dec). Nothing said so. This gate does.
//
// HOW: the page in node (tools/_page_node.js: dev.html's scripts, the recording GL, the virtual clock), per build TWO pages
// run the same script - ON (the default) and OFF (?scuffpool=0: the copy per bucket, what master drew) - and their records are
// compared. Every draw three makes is caught at WebGLRenderer.renderBufferDirect; the aeroplane's are the ones under its group.
// The script: roll out, the chase settled, ONE frame counted; then a crash (a trunk at 30 m/s, CABINFAR's), 3 s watched, and
// one frame counted on the wreck.
//   M1 IT FOLDS: ON's still merge folds more buckets than OFF's (model.still: from - to), and at least one.
//   M2 THE DRAWS ARE THE FOLDS: at the chase OFF - ON aeroplane draws (the colour renders) is exactly the extra buckets ON
//      folded; nothing else changed.
//   M3 THE SAME PICTURE, WHOLE: every triangle the aeroplane draws, counted by its material's name and owner, ON = OFF.
//   M4 NO NEW PROGRAM: the renderer holds no program key ON that OFF does not.
//   M5 THE SAME PICTURE, BROKEN: the crash breaks the same members ON and OFF, the scuff layer makes the same records, and the
//      wreck's triangles by material are ON = OFF (a tear reaches a merged copy through its index mirror, G1864).
//   M6 THE GUARD BITES: OFF judged as if it were ON fails M1 (the copy per bucket would not pass unseen).
// Builds: the fleet's big three on the take-off test (A0 28 Dec): the DC-3-alike, the C172, the Twin Otter v2.
// Usage: node tools/_stillmerge_check.js [--build builds/x.json[,...]]   (one final `GATE STILLMERGE: PASS|FAIL`)
'use strict';
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..'), argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const BUILDS = opt('build', 'builds/candidates/dc3_2026-10.json,builds/cessna172r_2026-12-26.json,builds/player/twin_otter_v2_2026-12-24.json').split(',');
let FAIL = 0;
const check = (id, ok, what, got) => { if (!ok) FAIL++; console.log((ok ? 'ok   ' : 'FAIL ') + id + ': ' + what + (got != null ? ' - ' + got : '')); };

// ---- one page (a child process): --page <build> <on|off> <out.json>
async function page(build, mode, out) {
  const { openPage } = require('./_page_node.js');
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, build), 'utf8') }, query: 'simw=0&damage=1' + (mode === 'off' ? '&scuffpool=0' : '') });
  const W = P.win, rec = { mode };
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  W.document.getElementById('bGo').click();
  const tripDone = () => { const t = W.FLYDIY_TRIPS && W.FLYDIY_TRIPS[W.FLYDIY_TRIPS.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
  await P.until(() => W.FLYDIY_TRIPS ? tripDone() : (W.BOOT.state === 'gone' && W.BOOT.set === 'rollout'), 900000);
  await P.frames(40);
  const FP = W.FLIGHT_PROBE, R = W.FLYDIY_RENDERER, m = FP.model();
  FP.camSettle(); await P.frames(2);
  const G = m.grp, inCraft = o => { for (let q = o; q; q = q.parent) if (q === G) return true; return false; };
  let log = null;
  const orig = R.renderBufferDirect;
  R.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
    if (log && object && inCraft(object)) {
      const sh = !!(material && (material.isMeshDepthMaterial || material.isMeshDistanceMaterial || material === object.customDepthMaterial || material === object.customDistanceMaterial));
      if (sh) log.shadow++;
      else {
        log.main++;
        if (object.name === 'craftStill') log.still++;
        const own = String((material && material.userData && material.userData.progOwner) || '-'), g = geometry || {};
        const n = group ? group.count : g.index ? (g.drawRange && isFinite(g.drawRange.count) ? Math.min(g.drawRange.count, g.index.count) : g.index.count) : (g.attributes && g.attributes.position ? g.attributes.position.count : 0);
        const k = ((material && material.name) || (material && material.type) || '?') + ' | ' + own;
        log.tris[k] = (log.tris[k] || 0) + n;
      }
    }
    return orig.apply(this, arguments);
  };
  const frame = async () => { log = { main: 0, shadow: 0, still: 0, tris: {} }; await P.frames(1); const r = log; log = null; return r; };
  const S = m.still || null;
  rec.still = S ? { from: S.from, to: S.to, skip: S.skip } : null;
  rec.chase = await frame();
  rec.programs = (R.info.programs || []).map(p => p.cacheKey).sort();
  // the crash: CABINFAR's trunk at 30 m/s (C12)
  try {
    const sim = FP.sim(), world = FP.world();
    const low = () => { let y = Infinity; for (let i = 1; i < sim.p.length; i += 3) y = Math.min(y, sim.p[i]); return y; };
    const place = async o => { let ok = false; FP.place(o).then(() => { ok = true; }); await P.until(() => ok, 120000); };
    FP.setManual(true); sim.ctl.thr = 0; FP.camMode('chase'); await P.frames(5);
    const [xA] = sim.axes(), hl = Math.hypot(xA[0], xA[2]), fx = -xA[0] / hl, fz = -xA[2] / hl, c = sim.cgPos(), g = world.terrainH(c[0], c[2]);
    await place({ at: [c[0], g + 4 + c[1] - low(), c[2]], zeroV: true, dv: [30 * fx, 0, 30 * fz] });
    const c2 = sim.cgPos(), tx = c2[0] + fx * 40, tz = c2[2] + fz * 40, gt = world.terrainH(tx, tz); world.treeHits.set('fill:stillmerge', [tx, tz, gt, 0.3, gt + 10]);
    const t0 = sim.t; let n = 0; while (sim.t - t0 < 3 && n < 1200) { await P.frames(1); n++; }
    if (world.treeHits.drop) world.treeHits.drop('fill:stillmerge'); else if (world.treeHits.delete) world.treeHits.delete('fill:stillmerge');
    const D = W.FLYDIY_DMG_STATE ? W.FLYDIY_DMG_STATE() : null, at = FP.model().scuff;
    rec.crash = { br: D ? D.br.slice().sort() : null, recs: at && at.recs ? at.recs.length : null, any: at ? !!at.any : null, frame: await frame() };
  } catch (e) { rec.crashError = String(e && e.stack || e).slice(0, 400); }
  rec.errors = (P.errors || []).slice(0, 5).map(String);
  fs.writeFileSync(out, JSON.stringify(rec));
  process.exit(0);
}

const run = (build, mode, out) => new Promise(res => { const c = spawn(process.execPath, ['--max-old-space-size=6144', __filename, '--page', build, mode, out], { stdio: ['ignore', 'pipe', 'pipe'] }); let e = ''; c.stderr.on('data', d => e += d); c.stdout.on('data', () => {}); c.on('exit', code => res({ code, e })); });
const folds = r => r && r.still ? r.still.from - r.still.to : 0;
const sameTris = (x, y) => { const ks = [...new Set([...Object.keys(x), ...Object.keys(y)])], d = ks.filter(k => (x[k] || 0) !== (y[k] || 0)); return { ok: ks.length > 0 && !d.length, d: d.slice(0, 6).map(k => k + ' ' + (x[k] || 0) + '/' + (y[k] || 0)).join(', ') }; };
const m1 = (a, o) => folds(a) > folds(o) && folds(a) >= 1;

(async () => {
  if (argv[0] === '--page') return page(argv[1], argv[2], argv[3]);
  const app = fs.readFileSync(path.join(ROOT, 'src/viewer/app.js'), 'utf8');
  check('M0', /const SCUFF_POOL = LABQ\('scuffpool=0'\) \? null : new Map\(\);/.test(app) && /mt\.uuid \+ '\|' \+ o\.renderOrder/.test(app), 'the source: scuffMat keeps one copy per source material (?scuffpool=0 off), and G576 still keys on the material');
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'stillmerge-'));
  for (const b of BUILDS) {
    const tag = path.basename(b, '.json'), A = path.join(tmp, tag + '_on.json'), B = path.join(tmp, tag + '_off.json');
    const [ra, rb] = await Promise.all([run(b, 'on', A), run(b, 'off', B)]);
    if (ra.code || rb.code || !fs.existsSync(A) || !fs.existsSync(B)) { check('RUN ' + tag, false, 'the two pages ran', 'on exit ' + ra.code + ' ' + ra.e.slice(-300) + ' | off exit ' + rb.code + ' ' + rb.e.slice(-300)); continue; }
    const a = JSON.parse(fs.readFileSync(A, 'utf8')), o = JSON.parse(fs.readFileSync(B, 'utf8'));
    console.log('-- ' + tag + ': still merge ON ' + (a.still ? a.still.from + ' -> ' + a.still.to : 'none') + ' / OFF ' + (o.still ? o.still.from + ' -> ' + o.still.to : 'none') +
      '; aeroplane draws at the chase ON ' + a.chase.main + ' (' + a.chase.still + ' still) / OFF ' + o.chase.main + ' (' + o.chase.still + ' still), shadow ' + a.chase.shadow + ' / ' + o.chase.shadow +
      '; skipped ' + JSON.stringify(a.still && a.still.skip));
    check('M1 ' + tag, m1(a, o), 'the still merge folds more buckets ON than OFF, and one at least', 'ON ' + folds(a) + ', OFF ' + folds(o));
    check('M2 ' + tag, o.chase.main - a.chase.main === folds(a) - folds(o) && o.chase.main - a.chase.main > 0, 'the chase saves exactly the extra buckets folded', 'saved ' + (o.chase.main - a.chase.main) + ', folded ' + (folds(a) - folds(o)));
    { const t = sameTris(a.chase.tris, o.chase.tris); check('M3 ' + tag, t.ok, 'every triangle the aeroplane draws, by material and owner, ON = OFF', t.d || Object.keys(a.chase.tris).length + ' materials'); }
    { const offP = new Set(o.programs), extra = a.programs.filter(k => !offP.has(k)); check('M4 ' + tag, a.programs.length > 0 && !extra.length, 'no program ON that OFF does not hold', a.programs.length + ' / ' + o.programs.length + (extra.length ? ', extra: ' + extra.map(k => k.slice(0, 90)).join(' || ') : '')); }
    { const C = a.crash, D = o.crash, t = C && D ? sameTris(C.frame.tris, D.frame.tris) : { ok: false, d: '' };
      check('M5 ' + tag, !!C && !!D && !!C.br && C.br.length > 0 && JSON.stringify(C.br) === JSON.stringify(D.br) && C.recs === D.recs && C.any === D.any && t.ok,
        'the crash breaks the same members, the scuff layer the same records, the wreck the same triangles by material ON = OFF',
        a.crashError || o.crashError || (C && D ? 'broke ' + (C.br || []).length + '/' + (D.br || []).length + ', records ' + C.recs + '/' + D.recs + (t.d ? ', ' + t.d : '') : 'no crash')); }
    check('M6 ' + tag, !m1(o, o) && !m1(o, a), 'the guard bites: the copy per bucket judged as ON fails M1');
    if (a.errors.length || o.errors.length) console.log('   page errors: ON ' + JSON.stringify(a.errors).slice(0, 300) + ' | OFF ' + JSON.stringify(o.errors).slice(0, 300));
  }
  console.log('GATE STILLMERGE: ' + (FAIL ? 'FAIL (' + FAIL + ')' : 'PASS'));
  process.exit(FAIL ? 1 : 0);
})().catch(e => { console.log('FAIL thrown: ' + (e && e.stack || e)); console.log('GATE STILLMERGE: FAIL (thrown)'); process.exit(1); });
