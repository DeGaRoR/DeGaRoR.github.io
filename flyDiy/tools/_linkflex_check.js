#!/usr/bin/env node
// _linkflex_check.js - GATE LINKFLEX (WS-124, 30 Nov 2026): A CONTROL ROD ON THE WING STAYS ON THE WING.
// The user, on the T-RUEX in cruise: "a small piece in the wing does not move with the wing on the cessna, showing
// clearly with the high wing deformation". It was the aileron push rod (edLink_ailR / ailL): app.js posed every link
// by its hinge only ("structural flex is deliberately not in it"), while the aileron it drives took the wing's flex
// added (G59.3) - so the rod stood at its jig place under a bent wing. Now a link whose surface is on the wing
// (50_model_codec linkRidesWingFlex) is bound to the surfaces' box and takes the flex added after its hinge travel.
// THE PAGE IN NODE (tools/_page_node.js: dev.html's own scripts, deterministic), the T-RUEX through the page's own
// load (flydiy.wip), rolled out, and then its wing loaded: every solver step carries 2 M g of lift on the spar
// stations and one more M g of weight on every node (net zero: the aeroplane floats in a 2 g equilibrium on the stand),
// so the wing bends as it does in a pull. Then, from the page's own drawn buffers:
//   1 every wing link has a flex binding (bound vertices) - the rule names it
//   2 THE WING BENT: the aileron's vertices by the rod's horn moved >= 2 cm (else the test measured nothing)
//   3 THE ROD STAYED ON IT: the rod's horn end moved as the aileron there did, within 1 cm (vector)
//   NEGATIVE CONTROL: the same page with the links' bindings taken away (the old pose) must part the rod from the
//   aileron by more than 1 cm - the comparison can see the defect
// Usage: node tools/_linkflex_check.js (re-runs itself with a 6 GB heap) -> "GATE LINKFLEX: PASS|FAIL"
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const BUILD = 'builds/cessna172r_2026-11-08.json';
if (require('v8').getHeapStatistics().heap_size_limit < 5e9 && !process.env.LINKFLEX_CHILD) {
  const r = require('child_process').spawnSync(process.execPath, ['--max-old-space-size=6144', __filename].concat(process.argv.slice(2)), { stdio: 'inherit', env: Object.assign({}, process.env, { LINKFLEX_CHILD: '1' }) });
  process.exit(r.status == null ? 1 : r.status);
}
let fails = 0;
const ok = (c, msg, detail) => { if (!c) fails++; console.log((c ? '  PASS ' : '  FAIL ') + msg + (detail ? '  [' + detail + ']' : '')); };

// the rod's horn end against the surface it drives: mean displacement of the rod's vertices near its tip (w >= 0.85)
// and of the nearest surface part's vertices within 8 cm of that end (both in the model group's frame)
function gaps(m, ref) {
  const out = [];
  for (const r of m.linkRigs || []) {
    if (!r.surf || !r.posAttr || !r.w) continue;
    const b = r.base, p = r.posAttr.array, W = r.w, b0 = (ref && ref.get(r.posAttr)) || b;
    let n = 0; const e = [0, 0, 0], dl = [0, 0, 0];
    for (let i = 0; i < W.length; i++) if (W[i] >= 0.85) { n++; for (let k = 0; k < 3; k++) { e[k] += b[i * 3 + k]; dl[k] += p[i * 3 + k] - b0[i * 3 + k]; } }
    if (!n) continue;
    for (let k = 0; k < 3; k++) { e[k] /= n; dl[k] /= n; }
    let best = null, bd = Infinity;
    for (const s of m.surfParts || []) {
      const sb = s.base, pv = s.pivot || [0, 0, 0];
      for (let i = 0; i < sb.length; i += 3) { const d = Math.hypot(sb[i] + pv[0] - e[0], sb[i + 1] + pv[1] - e[1], sb[i + 2] + pv[2] - e[2]); if (d < bd) { bd = d; best = s; } }
    }
    if (!best || bd > 0.25) { out.push({ surf: r.surf, err: 'no surface within 25 cm of the rod\'s horn end (' + bd.toFixed(3) + ' m)' }); continue; }
    const sb = best.base, sp = best.posAttr.array, pv = best.pivot || [0, 0, 0], s0 = (ref && ref.get(best.posAttr)) || sb;
    let ns = 0; const ds = [0, 0, 0];
    for (let i = 0; i < sb.length; i += 3) if (Math.hypot(sb[i] + pv[0] - e[0], sb[i + 1] + pv[1] - e[1], sb[i + 2] + pv[2] - e[2]) <= Math.max(0.08, bd + 0.03)) {
      ns++; for (let k = 0; k < 3; k++) ds[k] += sp[i + k] - s0[i + k]; }
    for (let k = 0; k < 3; k++) ds[k] /= ns || 1;
    out.push({ surf: r.surf, bound: r.bind && r.bind.bound ? r.bind.bound.length : 0, nv: W.length, ds, dl,
               gap: Math.hypot(dl[0] - ds[0], dl[1] - ds[1], dl[2] - ds[2]), bend: Math.hypot(ds[0], ds[1], ds[2]) });
  }
  return out;
}

(async () => {
  console.log('GATE LINKFLEX - the wing\'s control rods ride the wing\'s flex (the T-RUEX, the page in node, a 2 g wing on the stand)');
  const { openPage } = require('./_page_node.js');
  const hooks = { afterScript(name, P) { if (/gfx_settings\.js/.test(name) && P.win.GFX) P.win.GFX.set('preset', 'retro'); } };
  const P = await openPage({ quiet: true, hooks, query: 'gfx=retro', storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, BUILD), 'utf8') } });
  const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
  W.document.getElementById('bGo').click();
  const tripDone = () => { const T = W.FLYDIY_TRIPS; const t = T && T[T.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
  await P.until(() => W.FLYDIY_TRIPS ? tripDone() : (W.BOOT.state === 'gone' && W.BOOT.set === 'rollout'), 900000);
  await P.frames(30);
  const FP = W.FLIGHT_PROBE, sim = FP.sim(), def = FP.def(), m = FP.model();
  ok(!!(sim && def && m && m.linkRigs), 'the T-RUEX is rolled out with its drawn links', m && m.linkRigs ? m.linkRigs.length + ' link rigs' : 'none');
  if (!(sim && def && m && m.linkRigs)) { console.log('GATE LINKFLEX: FAIL'); process.exitCode = 1; return; }
  const wing = m.linkRigs.filter(r => W.linkRidesWingFlex(r.surf));
  ok(wing.length >= 2, 'the rule names the wing\'s rods (ail / flap / brk)', m.linkRigs.map(r => r.surf).join(' '));
  ok(wing.every(r => r.bind && r.bind.bound && r.bind.bound.length > 0), '1 every wing rod has a flex binding', wing.map(r => r.surf + ':' + (r.bind && r.bind.bound ? r.bind.bound.length : 0)).join(' '));
  // the 2 g wing: lift on the spar stations by strip width, the extra weight on every node, every step the page takes
  const N = def.nodes, Mt = N.reduce((s, n) => s + n.m, 0), g = 9.81, nG = 2;
  const spar = N.map((n, i) => (n.tag === 'WF' || n.tag === 'WR') ? i : -1).filter(i => i >= 0);
  const zs = [...new Set(spar.map(i => +Math.abs(N[i].p[2]).toFixed(3)))].sort((a, b) => a - b);
  const strip = z => { const k = zs.indexOf(z); return (k > 0 ? (z - zs[k - 1]) / 2 : z) + (k < zs.length - 1 ? (zs[k + 1] - z) / 2 : 0.15); };
  let wSum = 0; const lp = spar.map(i => { const w = strip(+Math.abs(N[i].p[2]).toFixed(3)); wSum += w; return [i, w]; });
  // THE REFERENCE: the parked pose once the stand's control check is over (the surfaces still) - the bend is read
  // AGAINST it, so a control's own travel (the same in both) cancels; the stand does not step the solver, so the
  // gate steps it (the load on every step, the page's own steps too) and then lets the page pose a frame
  await P.frames(600);
  const posed = () => { m._poseNG = null; return P.frames(2); };
  await posed();
  const ref = new Map();
  for (const r of m.linkRigs) if (r.posAttr) ref.set(r.posAttr, Float32Array.from(r.posAttr.array));
  for (const s of m.surfParts || []) if (s.posAttr) ref.set(s.posAttr, Float32Array.from(s.posAttr.array));
  const ctl0 = { da: +(sim.ctl.da || 0).toFixed(4), flap: +(sim.ctl.flap || 0).toFixed(4) };
  const step0 = sim.step.bind(sim);
  sim.step = function (dt) {
    for (const [i, w] of lp) sim.impulse(i, 0, nG * Mt * g * (w / wSum) * dt, 0);
    for (let i = 0; i < N.length; i++) sim.impulse(i, 0, -(nG - 1) * N[i].m * g * dt, 0);
    return step0(dt);
  };
  for (let k = 0; k < 480; k++) sim.step(1 / 60);
  await posed();
  console.log('    controls at the reference ' + JSON.stringify(ctl0) + ', now ' + JSON.stringify({ da: +(sim.ctl.da || 0).toFixed(4), flap: +(sim.ctl.flap || 0).toFixed(4) }));
  const G = gaps(m, ref).filter(q => W.linkRidesWingFlex(q.surf));
  for (const q of G) console.log('    ' + q.surf + (q.err ? ': ' + q.err : `: the aileron by the horn moved ${(q.bend * 100).toFixed(1)} cm, the rod's end ${(Math.hypot(...q.dl) * 100).toFixed(1)} cm, apart ${(q.gap * 100).toFixed(2)} cm`));
  const ail = q => /^ail/.test(q.surf);
  ok(G.filter(ail).length >= 2 && G.filter(ail).every(q => !q.err && q.bend >= 0.02), '2 the wing bent: each aileron by its rod\'s horn moved >= 2 cm (the flaps sit inboard, by the strut)', G.map(q => q.surf + ' ' + (q.bend ? (q.bend * 100).toFixed(1) : '?')).join(' '));
  ok(G.length >= 2 && G.every(q => !q.err && q.gap <= 0.01), '3 every rod\'s horn end moved with its surface, within 1 cm', G.map(q => q.surf + ' ' + (q.gap != null ? (q.gap * 100).toFixed(2) : '?') + ' cm').join(' '));
  // NEGATIVE CONTROL: the old pose (no flex on a link) on the same bent wing
  for (const r of wing) r.bind = null;
  for (let k = 0; k < 4; k++) sim.step(1 / 60);       // (still in its 2 g)
  await posed();
  const Gn = gaps(m, ref).filter(q => W.linkRidesWingFlex(q.surf));
  ok(Gn.filter(ail).length >= 2 && Gn.filter(ail).every(q => !q.err && q.gap > 0.01), 'NEGATIVE CONTROL: without the binding the aileron rods part from the bent wing by > 1 cm', Gn.map(q => q.surf + ' ' + (q.gap != null ? (q.gap * 100).toFixed(1) : '?') + ' cm').join(' '));
  const errs = P.errors.filter(e => !/impostor bake/.test(e));
  ok(errs.length === 0, 'no page error', errs.slice(0, 2).join(' | '));
  console.log('GATE LINKFLEX: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
  process.exitCode = fails ? 1 : 0;
})().catch(e => { console.log('  FAIL threw: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e)); console.log('GATE LINKFLEX: FAIL'); process.exitCode = 1; });
