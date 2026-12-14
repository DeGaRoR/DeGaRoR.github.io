// SCRATCH, never for master. A stock plane from the plane list, opened as a player opens it, the bench check PRESSED, the result read and photographed.
// node tools/_scratch_bench_still.js --rows 41,97,61 --out <dir> [--soft] [--headed] [--until HH:MM] [--cap 840]      (from flyDiy/)
'use strict';
const fs = require('fs'), path = require('path');
const A = process.argv.slice(2), opt = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; }, has = k => A.includes('--' + k);
const OUT = path.resolve(opt('out', 'bench_still')), ROWS = opt('rows', '41').split(',').map(Number), SOFT = has('soft');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let stop = Infinity; if (opt('until')) { const [h, m] = opt('until').split(':'); const d = new Date(); d.setHours(+h, +m, 0, 0); stop = +d; }
if (!process.env.CHROME && process.platform !== 'win32') for (const p of ['playwright', '/opt/node-tools/node_modules/playwright', 'playwright-core'])
  try { const e = require(p).chromium.executablePath(); if (fs.existsSync(e)) { process.env.CHROME = e; break; } } catch (e) {}
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const left = stop === Infinity ? 1e9 : Math.floor((stop - Date.now()) / 1000) - 10;
  if (left < 60) { console.log('no time left before ' + opt('until')); process.exit(2); }
  const rig = await require('./page_rig.js').start({ name: 'seaplanes bench check', size: opt('size', '1600x1000'), cap: Math.min(+opt('cap', SOFT ? 3000 : 840), left), boot: SOFT ? 1800 : 420,
    soft: SOFT, needGpu: !SOFT, headed: has('headed'), allowBootFailure: SOFT, args: process.platform === 'win32' ? [] : ['--no-sandbox'] });
  const all = [];
  const shot = async (name, clip) => { try {
    const r = await Promise.race([rig.cmd('Page.captureScreenshot', Object.assign({ format: 'png' }, clip ? { clip: Object.assign({ scale: 1 }, clip) } : {})), sleep(SOFT ? 240000 : 30000).then(() => null)]);
    if (r && r.result) { fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(r.result.data, 'base64')); rig.log('still ' + name); } else rig.log('NO STILL ' + name + ' ' + JSON.stringify(r && r.error)); } catch (e) { rig.log('NO STILL ' + name + ' ' + e.message); } };
  const until = async (js, s, what) => { const t = Date.now(); for (;;) { let v = null; try { v = await rig.ev(js); } catch (e) { rig.log('  ' + e.message.slice(0, 120)); } if (v) return v; if ((Date.now() - t) / 1000 > s) throw new Error('never: ' + what); await sleep(1000); } };
  for (const n of ROWS) {
    try {
      const row = await rig.J('GARAGE_SPEC.planeLists().then(l => { const p = l.find(q => q.n === ' + n + '); return p ? { n: p.n, name: p.name, file: p.file, official: p.official } : null; })');
      if (!row) { rig.log('row ' + n + ' is NOT offered to a player'); all.push({ n, offered: false }); continue; }
      rig.log('open ' + JSON.stringify(row));
      // the player's own door (the All planes screen calls it with the row), then the loading card gone and the page still for 5 s
      await rig.ev('window.__was = GARAGE_SPEC.get(); GARAGE_SPEC.planeLists().then(l => GARAGE_SPEC.openListed(l.find(q => q.n === ' + n + '))).then(() => 1)');
      await until("(() => { const w = document.getElementById('gLoadWait'); return GARAGE_SPEC.get() !== window.__was && (!w || w.hidden || !w.getClientRects().length) && !(window.BOOT && BOOT.busy && BOOT.busy()); })()", SOFT ? 900 : 120, 'the plane on the stand');
      await sleep(SOFT ? 20000 : 5000);
      const on = await rig.J('(() => { const s = GARAGE_SPEC.get(); return { name: s.meta && s.meta.name, reg: s.meta && s.meta.reg, fuselage: s.fuselage && s.fuselage.material, wings: (s.wings || []).map(w => [w.material == null ? null : w.material, w.span]), before: (document.getElementById("bTests") || {}).innerText }; })()');
      rig.log('on the stand ' + JSON.stringify(on).slice(0, 300));
      // the press: the bench check row's own button
      const pressed = await rig.ev("(() => { const b = document.querySelector('#bTests button[data-t=shake]'); if (!b) return 'no button'; if (b.disabled) return 'disabled'; b.click(); return 'pressed ' + b.textContent; })()");
      rig.log(pressed); if (!/^pressed/.test(pressed)) throw new Error(pressed);
      await until("(() => { const r = BENCH_STATE().results.shake; return r && !r.running && !r.stale && r.verdict; })()", SOFT ? 900 : 120, 'a verdict');
      await sleep(2000);
      const R = await rig.J("(() => { const S = BENCH_STATE(), r = S.results.shake; return { verdict: r.verdict, ok: r.ok, why: r.why, fix: r.fix, lines: r.lines, load: r.load, passed: S.passed, comm: S.comm, report: (document.getElementById('bReport') || {}).innerText, panel: document.getElementById('bTests').innerText }; })()");
      all.push({ n, row, on, R });
      rig.log('RESULT ' + row.name + ': ' + R.verdict + ' | ok ' + R.ok + ' | passed ' + R.passed + ' | wing: ' + JSON.stringify((R.lines || []).find(l => l.id === 'load')) + ' | commercial ' + JSON.stringify(R.comm));
      await shot('row' + n + '_result');
      // each tank's drawn fit, in the editor's own words, and the engine switch (a refusal over a propeller that is not there)
      try { const K = await rig.J("(() => { const E = window.CAGE_ENERGY, r = E && E.results ? E.results() : null, P = (window.CAGE_UI && CAGE_UI.params) || (GARAGE_SPEC.get() || {}).cage || {}; return { engOn: P.engOn, errors: CAGE_JOIN.errors(), tanks: (r || []).map(q => q && ({ ok: q.ok, unmounted: q.unmounted, bay: (q.bay && q.bay.name) || (q.v && q.v.bay), litres: q.v && q.v.capacity, why: q.why })) }; })()"); all[all.length - 1].fit = K; rig.log('FIT ' + JSON.stringify(K).slice(0, 1800)); } catch (e) { rig.log('no fit read: ' + e.message); }
      // fleet fixes' read: the stowed wheels' boxes beside the tanks' boxes (written whole to wells_row<n>.json)
      if (n === 41) try { const W = await rig.J("({ wells: CAGE_GEAR.wells, tanks: CAGE_ENERGY.results().map(r => ({ bay: r.v && r.v.bay, why: r.why, c: r.c, e: r.e, sides: (r.sides || []).map(s => ({ x0: s.x0, x1: s.x1, zF0: s.zF0, zF1: s.zF1, zR0: s.zR0, zR1: s.zR1, y: s.y, d: s.d })) })) })"); fs.writeFileSync(path.join(OUT, 'wells_row' + n + '.json'), JSON.stringify(W, null, 1)); rig.log('wells read'); } catch (e) { rig.log('no wells read: ' + e.message); }
      // --tailfix: the plane REFUSED for its drawn fin taper is pressed again with the page's own list corrected IN THIS PAGE ONLY (the core's
      // floor for a tail 'as drawn', 0.15, is what it flies): what the check would say once that line is right. Labelled, never the game as it is
      if (has('tailfix') && R.verdict === 'CANNOT MEASURE THIS BUILD' && /drawn vTaper/.test(R.panel)) {
        await shot('row' + n + '_certificate_rows_AS_IS');
        const was = await rig.ev("(() => { const E = GEN_TAIL_ENVELOPE, w = E.vTaper[0]; E.vTaper[0] = E.drawnTaperLo; return w + ' -> ' + E.vTaper[0]; })()");
        rig.log('TAILFIX in this page only: vTaper floor ' + was);
        rig.log(await rig.ev("(() => { const b = document.querySelector('#bTests button[data-t=shake]'); if (!b || b.disabled) return 'no second press'; window.__r0 = BENCH_STATE().results.shake; b.click(); return 'pressed ' + b.textContent; })()"));
        await until("(() => { const r = BENCH_STATE().results.shake; return r && r !== window.__r0 && !r.running && !r.stale && r.verdict; })()", SOFT ? 900 : 120, 'a second verdict');
        await sleep(2000);
        const Q = await rig.J("(() => { const S = BENCH_STATE(), r = S.results.shake; return { verdict: r.verdict, ok: r.ok, why: r.why, fix: r.fix, lines: r.lines, load: r.load, passed: S.passed, comm: S.comm, report: (document.getElementById('bReport') || {}).innerText, panel: document.getElementById('bTests').innerText }; })()");
        all[all.length - 1].withTailFix = Q;
        rig.log('RESULT WITH THE TAIL LINE CORRECTED ' + row.name + ': ' + Q.verdict + ' | ok ' + Q.ok + ' | passed ' + Q.passed + ' | wing: ' + JSON.stringify((Q.lines || []).find(l => l.id === 'load')) + ' | commercial ' + JSON.stringify(Q.comm));
        await shot('row' + n + '_result_TAILFIX');
        await rig.ev("GEN_TAIL_ENVELOPE.vTaper[0] = 0.35; 1");
      }
      // --force: any other REFUSED plane is pressed again with the refusal lines emptied IN THIS PAGE ONLY: what stands behind the refusal. Labelled, never the game as it is; its own try, so the plain result above is kept
      if (has('force') && R.verdict === 'CANNOT MEASURE THIS BUILD' && !all[all.length - 1].withTailFix) try {
        rig.log('FORCED in this page only: ' + await rig.ev("(() => { window.__errs = CAGE_JOIN.errors; const n = CAGE_JOIN.errors().length; CAGE_JOIN.errors = () => []; const b = document.querySelector('#bTests button[data-t=shake]'); if (!b || b.disabled) return 'no second press'; window.__r0 = BENCH_STATE().results.shake; b.click(); return n + ' refusal lines emptied, pressed ' + b.textContent; })()"));
        await until("(() => { const r = BENCH_STATE().results.shake; return r && r !== window.__r0 && !r.running && !r.stale && r.verdict; })()", SOFT ? 1200 : 120, 'a forced verdict');
        await sleep(2000);
        const Q = await rig.J("(() => { const S = BENCH_STATE(), r = S.results.shake; return { verdict: r.verdict, ok: r.ok, why: r.why, fix: r.fix, lines: r.lines, load: r.load, passed: S.passed, comm: S.comm, report: (document.getElementById('bReport') || {}).innerText, panel: document.getElementById('bTests').innerText }; })()");
        all[all.length - 1].forced = Q;
        rig.log('RESULT WITH THE REFUSALS EMPTIED ' + row.name + ': ' + Q.verdict + ' | ok ' + Q.ok + ' | wing: ' + JSON.stringify((Q.lines || []).find(l => l.id === 'load')) + ' | why ' + JSON.stringify(Q.why) + ' | commercial ' + JSON.stringify(Q.comm));
        await shot('row' + n + '_result_FORCED');
      } catch (e) { rig.log('!! forced press: ' + e.message); all[all.length - 1].forcedFailed = e.message; } finally { try { await rig.ev('if (window.__errs) { CAGE_JOIN.errors = window.__errs; window.__errs = null; } 1'); } catch (e) {} }
      const vis = await rig.J("(() => { const e = document.getElementById('bTests'); for (let p = e; p; p = p.parentElement) if (p.tagName === 'DETAILS') p.open = true; e.scrollIntoView({ block: 'start' }); const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, shown: e.getClientRects().length }; })()");
      rig.log('the bench panel ' + JSON.stringify(vis)); await sleep(1500);
      await shot('row' + n + '_certificate_rows');
    } catch (e) { rig.log('!! row ' + n + ': ' + e.message); all.push({ n, error: e.message }); try { rig.log('WHY ' + JSON.stringify(await rig.why()).slice(0, 900)); } catch (x) {} await shot('row' + n + '_failed'); }
    fs.writeFileSync(path.join(OUT, 'bench_still.json'), JSON.stringify(all, null, 1));
  }
  fs.writeFileSync(path.join(OUT, 'bench_still.json'), JSON.stringify(all, null, 1));
  console.log('JOB END benchstill'); await rig.close(); process.exit(0);
})().catch(e => { console.error('benchstill: ' + (e.stack || e)); process.exit(1); });
