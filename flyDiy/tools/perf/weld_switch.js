#!/usr/bin/env node
// weld_switch.js - * WELD (24 Dec 2026): THE FREEZE AT THE FIRST DAMAGE, weld=0 against weld=1, on a real GPU (A0's pass
// condition, the user's question "doesn't that feel like a recipe for a freeze on crash?": no frame > 250 ms at the switch,
// aim under 50 ms over the frame budget; the 1060 Retro and the phone path; the Twin Otter and the Cessna).
//
// Per card and arm: page_rig.js boots the game on the card (seeded as the player's work in progress), flies, and records
// every requestAnimationFrame stamp. Then two stagings, each through FLIGHT_PROBE (the gates' own: DMGUPLOAD's):
//   SET    a firm drop: the aeroplane put 0.6 m up, 3.5 m/s down, 25 m/s forward (the first set / scrape - vF or a gear's vB)
//   BREAK  DMGUPLOAD's mild crash: 4 m up, 30 m/s, a 0.3 m trunk 40 m ahead in the wing's way (the first break)
// For each: the worst frame and the frames over 50 / 100 / 250 ms in the 3 s after the staging (the 3 s before, for the
// baseline), the damage state's vB / vF / breaks, and window.FLYDIY_WELD_STATS() (switches, MB a switch would send,
// re-slots, copy / check ms, the heap the weld adds), performance.memory's used JS heap before and after.
//   node tools/perf/weld_switch.js --card builds/cessna172r_2026-11-08.json [--card tools/perf/twinotter/v1.json]
//        [--arms base,weld,noprewarm] [--phone] [--q gfx=retro] [--out dir] [--cap 1500]
//   arms: base (no weld), weld (?weld=1), noprewarm (?weld=1&weldprewarm=0), verify (?weld=1&weldverify=1)
// A box / 1060 / HP run: through A0 and cpu_token.sh (FLYDIY_REMOTE_CHROME=1060|hp for the remote machines, page_rig.js
// honours it). Never on SwiftShader (needGpu true).
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..', '..');   // the repo (the cards and page_rig.js are under flyDiy/)
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; };
const all = k => argv.reduce((a, x, i) => (x === '--' + k && argv[i + 1] ? a.concat(argv[i + 1]) : a), []);
const CARDS = all('card').length ? all('card') : ['builds/cessna172r_2026-11-08.json'];
const ARMS = opt('arms', 'base,weld,noprewarm').split(',');
const PHONE = argv.includes('--phone'), QX = opt('q', ''), OUT = path.resolve(opt('out', path.join(ROOT, '..', '_weld_switch'))), CAP = +opt('cap', 1500);
const AQ = { base: '', weld: 'weld=1', noprewarm: 'weld=1&weldprewarm=0', verify: 'weld=1&weldverify=1' };
fs.mkdirSync(OUT, { recursive: true });

const REC = `(() => { if (window.__ws) return 1; const S = window.__ws = { t: [] }; const L = t => { S.t.push(t); requestAnimationFrame(L); }; requestAnimationFrame(L); return 1; })()`;
const STAGE = kind => `(async () => {
  const FP = window.FLIGHT_PROBE; window.FLYDIY_SKINBREAK = true; window.FLYDIY_WRECK = true; FP.setManual(true);
  const sim = FP.sim(), world = FP.world(), xA = sim.axes()[0], hl = Math.hypot(xA[0], xA[2]), fx = -xA[0] / hl, fz = -xA[2] / hl;
  const c = sim.cgPos(), g = world.terrainH(c[0], c[2]); let yMin = Infinity; for (let i = 1; i < sim.p.length; i += 3) yMin = Math.min(yMin, sim.p[i]);
  const agl = __KIND__ === 'set' ? 0.6 : 4, V = __KIND__ === 'set' ? 25 : 30, dvy = __KIND__ === 'set' ? -3.5 : 0;
  await FP.place({ at: [c[0], g + agl + (c[1] - yMin), c[2]], zeroV: true, dv: [V * fx, dvy, V * fz] });
  if (__KIND__ === 'break') { const c2 = sim.cgPos(), tx = c2[0] + fx * 40 - fz * 2.5, tz = c2[2] + fz * 40 + fx * 2.5, gt = world.terrainH(tx, tz);
    world.treeHits.set('fill:weld', [tx, tz, gt, 0.3, gt + 10]); }
  sim.ctl.thr = 0; window.__ws.at = window.__ws.t.length; window.__ws.kind = __KIND__; return 1; })()`.split('__KIND__').join(JSON.stringify(kind));
const READ = `(() => { const S = window.__ws, t = S.t, at = S.at, d = []; for (let i = 1; i < t.length; i++) d.push(t[i] - t[i - 1]);
  const win = (a, b) => d.slice(Math.max(0, a), Math.max(0, b)); const dt = t[at] || 0; let i3 = at; while (i3 < t.length && t[i3] - dt < 3000) i3++;
  let i0 = at; while (i0 > 0 && dt - t[i0] < 3000) i0--; const after = win(at - 1, i3), before = win(i0, at - 1);
  const st = a => { const s = a.slice().sort((x, y) => x - y); return { n: a.length, med: s[s.length >> 1] || 0, worst: s[s.length - 1] || 0, over50: a.filter(x => x > 50).length, over100: a.filter(x => x > 100).length, over250: a.filter(x => x > 250).length }; };
  const D = window.FLYDIY_DMG_STATE ? window.FLYDIY_DMG_STATE() : null, M = performance.memory;
  return JSON.stringify({ kind: S.kind, before: st(before), after: st(after), dmg: D ? { vB: D.vB, vF: D.vF, br: (D.br || []).length } : null,
    weld: window.FLYDIY_WELD_STATS ? window.FLYDIY_WELD_STATS() : null, heapMB: M ? Math.round(M.usedJSHeapSize / 1048576) : null }); })()`;

(async () => {
  const PR = require(path.join(ROOT, 'flyDiy', 'tools', 'page_rig.js'));
  const rows = [];
  for (const card of CARDS) for (const arm of ARMS) {
    const q = [PHONE ? 'profile=phone' : '', AQ[arm], QX].filter(Boolean).join('&');
    const seed = { 'flydiy.wip': fs.readFileSync(path.join(ROOT, 'flyDiy', card), 'utf8') };
    const row = { card, arm, q };
    let rig = null;
    try {
      rig = await PR.start({ cap: CAP, q, seed, size: PHONE ? '630x1167' : '1600x900', page: 'index.html', name: 'weld_switch' });
      await rig.fly();
      await rig.ev(REC);
      await rig.frames(300);
      const h0 = await rig.J(`JSON.stringify({ heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null, weld: window.FLYDIY_WELD_STATS ? window.FLYDIY_WELD_STATS() : null })`);
      row.intact = h0;
      for (const kind of ['set', 'break']) {
        await rig.ev(STAGE(kind));
        await rig.frames(240);
        row[kind] = await rig.J(READ);
        console.log('WELD_SWITCH ' + card + ' ' + arm + ' ' + kind + ': ' + JSON.stringify(row[kind]));
      }
    } catch (e) { row.err = String(e && e.message || e); console.log('WELD_SWITCH ' + card + ' ' + arm + ' ERROR ' + row.err); }
    finally { if (rig) try { await rig.close(); } catch (e) {} }
    rows.push(row);
    fs.writeFileSync(path.join(OUT, 'weld_switch.json'), JSON.stringify({ phone: PHONE, q: QX, rows }, null, 1));
  }
  console.log('WELD_SWITCH TABLE (worst frame ms in the 3 s after: set / break; > 250 ms frames; switches; MB):');
  for (const r of rows) console.log('  ' + r.card + ' ' + r.arm + ': ' + (r.err ? 'ERROR ' + r.err : ['set', 'break'].map(k => k + ' ' + Math.round(r[k].after.worst) + ' ms (before ' + Math.round(r[k].before.worst) + ', >250: ' + r[k].after.over250 + ')').join(' | ') +
    (r.break.weld && r.break.weld.on ? ' | switched ' + r.break.weld.switchedAfterDmg + ' (' + r.break.weld.switchMaxMB + ' MB worst frame), re-slots ' + r.break.weld.reslots + ', heap +' + r.break.weld.heapAddMB + ' MB' : '') + ' | heap ' + r.intact.heapMB + ' -> ' + r.break.heapMB + ' MB'));
  console.log('WELD_SWITCH_OK');
})().catch(e => { console.error(e && e.stack || e); process.exit(2); });
