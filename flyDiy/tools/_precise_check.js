#!/usr/bin/env node
// GATE PRECISE - THE EDITOR'S PRECISE CONTROLS (EDITOR-WINS 1b, the user 6 Dec via A0: "Shift while dragging = a tenth of
// the speed. The arrow keys = one step. Click or tap the value to type a number. A typed value outside the slider range is
// ACCEPTED: the row turns amber, 'outside the tested range', and the bench check lists it. Hard limits only where a value is
// impossible (negative mass, zero span)"). One boot of the real garage (tools/plane_shot.js, SwiftShader, a fresh profile),
// a probe on the rows themselves (tools/_cage_ui.js mkRow):
//   THE DRAG     a mouse drag of 120 px moves the value by the track's share of the range; the same drag with Shift held
//                moves it a tenth as far (within a step)
//   THE ARROWS   ArrowUp in the typed value = one step up, through the row's own path (P moved)
//   OUT OF RANGE a typed value half a range past the end stands in P; the row is amber (.outRange, its title says
//                "outside the tested range"); CAGE_UI.outOfRange() and the bench's list (benchRangeHtml) name it; typed
//                back inside, the amber goes
//   HARD LIMITS  a row whose range starts at 0 never takes a negative value; one that starts above 0 never takes 0
//   node tools/_precise_check.js [--verbose]
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { spawnSync } = require('child_process');
const T = __dirname, ROOT = path.join(T, '..');
const VERB = process.argv.includes('--verbose');
let fails = 0;
const ok = (c, msg, extra) => { console.log((c ? '  ok   ' : '  FAIL ') + msg + (extra !== undefined && extra !== '' ? '  (' + extra + ')' : '')); if (!c) fails++; return !!c; };

const PROBE = String.raw`(async () => {
  const W = ms => new Promise(r => setTimeout(r, ms));
  const C = window.CAGE_UI, out = {};
  if (!C || !C.ROWMETA) return { err: 'no CAGE_UI' };
  const metas = C.ROWMETA.filter(m => m.kind === 'slider' && m.el && !m.el.disabled && m.vf && m.k !== 'planeScale' && C.P[m.k] != null && !m.opts.follow && !m.linkEl);
  const shown = m => { const r = m.el.getBoundingClientRect(); return r.width > 60 && r.height > 0; };
  // a wide, fine slider (at least 200 steps), its value near the middle
  const fine = metas.filter(m => shown(m) && (m.hi - m.lo) / (m.st || 1) >= 200).sort((a, b) => Math.abs((C.P[a.k] - a.lo) / (a.hi - a.lo) - 0.5) - Math.abs((C.P[b.k] - b.lo) / (b.hi - b.lo) - 0.5))[0];
  if (!fine) return { err: 'no wide slider on screen', n: metas.length };
  const m = fine, k = m.k, rng = m.el, vf = m.vf, P = C.P;
  out.row = { k, label: m.label, lo: m.lo, hi: m.hi, st: m.st };
  out.preOut = (C.outOfRange() || []).map(r => r.k + '=' + r.v);   // (the canon Cub as loaded: nothing out of range, no sentinel taken for a value)
  const typed = v => { vf.value = String(v); vf.dispatchEvent(new Event('change', { bubbles: true })); };
  const drag = async (dx, shift) => {
    const r = rng.getBoundingClientRect(), TH = 14, w = r.width - TH, x0 = r.left + TH / 2 + (+rng.value - +rng.min) / (+rng.max - +rng.min) * w, y = r.top + r.height / 2;
    const o = { bubbles: true, cancelable: true, pointerType: 'mouse', pointerId: 7, button: 0, buttons: 1, clientY: y };
    rng.dispatchEvent(new PointerEvent('pointerdown', Object.assign({}, o, { clientX: x0 })));
    for (let i = 1; i <= 6; i++) { rng.dispatchEvent(new PointerEvent('pointermove', Object.assign({}, o, { clientX: x0 + dx * i / 6, shiftKey: shift }))); await W(30); }
    rng.dispatchEvent(new PointerEvent('pointerup', Object.assign({}, o, { clientX: x0 + dx, buttons: 0 })));
    await W(1500);
  };
  const mid = (m.lo + m.hi) / 2;
  typed(mid); await W(1200);
  const a0 = P[k]; await drag(120, false); out.dPlain = P[k] - a0;
  typed(mid); await W(1200);
  const b0 = P[k]; await drag(120, true); out.dShift = P[k] - b0;
  // the arrow key in the typed value
  typed(mid); await W(1200);
  const c0 = P[k]; vf.focus(); vf.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true })); await W(1200);
  out.dArrow = P[k] - c0;
  // out of range: half a range past the end
  const far = m.hi + (m.hi - m.lo) / 2;
  typed(far); await W(1500);
  out.far = far; out.pFar = P[k];
  out.amber = m.row.classList.contains('outRange'); out.title = vf.title;
  try { out.listed = (C.outOfRange() || []).map(r => r.k); } catch (e) { out.listedErr = String(e); }
  try { out.bench = typeof benchRangeHtml === 'function' ? benchRangeHtml() : null; } catch (e) { out.benchErr = String(e); }
  typed(mid); await W(1500);
  out.amberAfter = m.row.classList.contains('outRange');
  out.listedAfter = (C.outOfRange() || []).map(r => r.k);
  // the hard limits: a row from 0, typed -5; a row from above 0, typed 0
  const VK = (window.CAGE2 && window.CAGE2.CAGE_VIEW_KEYS) || {};
  const z = metas.find(x => x.lo === 0 && x.hi > 0 && x !== m && !(x.k in VK)), p = metas.find(x => x.lo > 0 && x !== m && !(x.k in VK));
  if (z) { const tz = v => { z.vf.value = String(v); z.vf.dispatchEvent(new Event('change', { bubbles: true })); };
    const z0 = P[z.k]; tz(-5); await W(1200); out.zero = { k: z.k, v: P[z.k] }; tz(z0); await W(800); }
  if (p) { const tp = v => { p.vf.value = String(v); p.vf.dispatchEvent(new Event('change', { bubbles: true })); };
    const p0 = P[p.k]; tp(0); await W(1200); out.pos = { k: p.k, lo: p.lo, v: P[p.k] }; tp(p0); await W(800); }
  return out;
})()`;

const boot = () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'precise_'));
  const pf = path.join(tmp, 'probe.js'); fs.writeFileSync(pf, PROBE);
  const args = [path.join(T, 'plane_shot.js'), '--build', 'builds/cub_2026-09-20_corrected.json', '--out', tmp, '--views', 's',
    '--probe', pf, '--probe-secs', '200'];
  const r = spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', timeout: 900000, maxBuffer: 64 << 20 });
  const lines = String(r.stdout || '') + String(r.stderr || '');
  const m = lines.match(/PROBE \S+ (\{.*\})\s*$/m);
  let P = null; try { P = m ? JSON.parse(m[1]) : null; } catch (e) { P = null; }
  if (!P && VERB) console.log(lines.slice(-3000));
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) {}
  return { P, tail: lines.split('\n').filter(l => /FAIL|PROBE|rror/.test(l)).slice(-3).join(' | ') || 'exit ' + r.status };
};

console.log('PRECISE the rows of the real garage');
{
  const { P, tail } = boot();
  if (ok(P && !P.err, 'PRECISE: the garage booted and the probe found a wide slider', P ? (P.err || JSON.stringify(P.row)) : tail)) {
    const st = P.row.st || 0.001;
    ok(Array.isArray(P.preOut) && !P.preOut.length, 'PRECISE: the canon Cub as loaded has no row outside its range (a linked sentinel, a window corner -1 is not a value)', JSON.stringify(P.preOut));
    ok(Math.abs(P.dPlain) > 10 * st, 'PRECISE: a mouse drag of 120 px moves the value', 'moved ' + P.dPlain);
    ok(P.dPlain && Math.abs(P.dShift - P.dPlain / 10) <= st + 1e-9 && Math.abs(P.dShift) > 0,
      'PRECISE: the same drag with Shift moves it a tenth as far (within a step)', 'plain ' + P.dPlain + ', shift ' + P.dShift + ', step ' + st);
    ok(Math.abs(P.dArrow - st) < st * 0.01 + 1e-9, 'PRECISE: ArrowUp in the typed value = one step', 'moved ' + P.dArrow + ', step ' + st);
    ok(Math.abs(P.pFar - P.far) < 1e-6, 'PRECISE: a typed value half a range past the end is ACCEPTED (it stands in P)', 'typed ' + P.far + ', P ' + P.pFar);
    ok(P.amber && /outside the tested range/.test(P.title || ''), 'PRECISE: ...the row turns amber, "outside the tested range"', 'amber ' + P.amber + ', title ' + JSON.stringify(P.title));
    ok((P.listed || []).includes(P.row.k) && /outside the tested range/.test(P.bench || '') && (P.bench || '').includes(P.row.label),
      'PRECISE: ...and the bench check lists it (CAGE_UI.outOfRange, benchRangeHtml)', JSON.stringify(P.listed) + (P.benchErr ? ' ' + P.benchErr : '') + (P.bench == null ? ' (no benchRangeHtml)' : ''));
    ok(!P.amberAfter && !(P.listedAfter || []).includes(P.row.k), 'PRECISE: typed back inside, the amber and the listing go');
    ok(P.zero && P.zero.v === 0, 'PRECISE: HARD LIMIT - a row whose range starts at 0 never takes a negative value (typed -5)', JSON.stringify(P.zero));
    ok(P.pos && P.pos.v > 0, 'PRECISE: HARD LIMIT - a row whose range starts above 0 never takes 0 (a zero span)', JSON.stringify(P.pos));
  }
}
console.log('GATE PRECISE: ' + (fails ? 'FAIL' : 'PASS'));
process.exitCode = fails ? 1 : 0;
