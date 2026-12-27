// ws665_sweep.js (* Livery, 27 Dec, WS-665, A0's order for the 28 Dec release): the Cherokee with the two bulges gone
// (cw_lobeN 0) - which EXISTING garage row, by how many cm, brings GATE COWLCLIP's reader to 0 engine vertices outside
// the cowl. The card on disk is never touched: every value goes to the reader as its over-JSON.
//   1) the cowl a little wider at the cylinders: cw_waist (the widest line's height), cw_waistSweep, cw_aftW, cw_taperW;
//      cw_sqAftTop only as a figure to compare (the user, 21 Dec: not squarer shoulders);
//   2) the engine stand fore / aft (eng_mountGap);
//   3) engY alone (the engine, the propeller and the thrust line together) - with the propeller's drop and tip clearance;
//   4) the smallest mixes: engY a little down with each of the best cowl / stand steps.
// No engShaftDy (a gearbox case on a direct-drive Lycoming), no cheek.
//   node ws665_sweep.js <flyDiy dir> <reader.js> <prop.js> <card>   -> one line per run, then the table
'use strict';
const cp = require('child_process'), path = require('path');
const [ROOT, READER, PROP, CARD] = process.argv.slice(2).map((a, i) => i < 3 ? path.resolve(a) : a);
const card = require(path.resolve(ROOT, CARD)), C = (card.spec || card).cage;
const B = { cw_lobeN: 0 };
const r4 = x => +(+x).toFixed(4);
const runs = [];
function clip(over) {
  const o = Object.assign({}, B, over);
  const r = cp.spawnSync(process.execPath, ['--max-old-space-size=4096', READER, '--clip', CARD, JSON.stringify(o)],
                         { cwd: ROOT, encoding: 'utf8', timeout: 600000, maxBuffer: 64 << 20 });
  const s = (r.stdout || '') + (r.stderr || '');
  const m = /engine verts outside the cowl: (\d+)\s+worst mm: (\S+)? ?(@z[\d.]+ [-\d]+deg)?/.exec(s);
  const st = (/by station[^\n]*/.exec(s) || [''])[0];
  const z = (/^cowl z[^\n]*/m.exec(s) || [''])[0];
  const res = { over: o, n: m ? +m[1] : null, worst: m && m[2] ? +m[2] : 0, at: m && m[3] || '', st, z, err: m ? '' : s.split('\n').slice(-3).join(' / ').slice(0, 300) };
  runs.push(res); console.log('RUN ' + JSON.stringify(over) + ' -> ' + (res.n == null ? 'ERR ' + res.err : res.n + ' out, worst ' + res.worst + ' mm ' + res.at) + (st ? '  ' + st.slice(0, 220) : ''));
  return res;
}
function prop(over) {
  const o = Object.assign({}, B, over);
  const r = cp.spawnSync(process.execPath, ['--max-old-space-size=4096', PROP, ROOT, CARD, JSON.stringify(o)], { cwd: ROOT, encoding: 'utf8', timeout: 600000, maxBuffer: 64 << 20 });
  const line = (r.stdout || '').trim().split('\n').pop() || '';
  console.log('PROP ' + JSON.stringify(over) + ' -> ' + (line || ((r.stderr || '').slice(-300))));
  try { return JSON.parse(line); } catch (e) { return null; }
}
console.log('card: engMount ' + C.engMount + ' engY ' + C.engY + ' eng_mountGap ' + C.eng_mountGap + ' cw_lobeN ' + C.cw_lobeN + ' cw_waist ' + C.cw_waist +
            ' cw_waistSweep ' + C.cw_waistSweep + ' cw_aftW ' + C.cw_aftW + ' cw_taperW ' + C.cw_taperW + ' cw_sqAftTop ' + C.cw_sqAftTop + ' cw_inheritStub ' + C.cw_inheritStub + ' cw_stubWaist ' + C.cw_stubWaist);
const base = clip({ cw_lobeN: +C.cw_lobeN });   // the card as it is (the cheeks on)
const b0 = clip({});                              // the cheeks gone
const p0 = prop({});
// ---- 1) the cowl
const steps = {};
const sweep = (row, vals) => { steps[row] = vals.map(v => ({ v: r4(v), r: clip({ [row]: r4(v) }) })); };
const w0 = +C.cw_waist, ws0 = +C.cw_waistSweep, aw0 = +C.cw_aftW, tw0 = +C.cw_taperW, sq0 = +C.cw_sqAftTop, g0 = +C.eng_mountGap, y0 = +C.engY;
sweep('cw_waist', [w0 - 0.1, w0 - 0.2, w0 - 0.3, w0 - 0.4, w0 + 0.05].filter(v => v > -0.85 && v < 0.85 + 1e-9));
sweep('cw_waistSweep', [0, 0.5, 0.8].filter(v => Math.abs(v - ws0) > 1e-3));
sweep('cw_aftW', [1.02, 1.04, 1.06, 1.08, 1.10].map(k => aw0 * k));
sweep('cw_taperW', [tw0 + 0.05, tw0 + 0.10, tw0 + 0.15]);
sweep('cw_sqAftTop', [sq0 + 0.1, sq0 + 0.2]);
// ---- 2) the stand
sweep('eng_mountGap', [g0 - 0.2, g0 - 0.4, g0 - 0.6, g0 + 0.2, g0 + 0.4, g0 + 0.6].filter(v => v > 0));
// ---- 3) engY alone, with the propeller
const props = {};
sweep('engY', [y0 - 0.02, y0 - 0.04, y0 - 0.06, y0 - 0.08, y0 - 0.10, y0 - 0.12, y0 + 0.02, y0 + 0.04]);
for (const s of steps.engY) props[s.v] = prop({ engY: s.v });
// ---- 4) mixes: engY 2-6 cm down with each other row's two smallest steps that cut the count most
const best = row => (steps[row] || []).filter(s => s.r.n != null && s.r.n < b0.n).sort((a, b) => a.r.n - b.r.n || Math.abs(a.v) - Math.abs(b.v)).slice(0, 2);
const mixes = [];
for (const row of ['cw_waist', 'cw_aftW', 'cw_taperW', 'eng_mountGap']) for (const s of best(row)) for (const dy of [0.02, 0.04, 0.06]) {
  const o = { engY: r4(y0 - dy), [row]: s.v }; mixes.push({ o, r: clip(o) });
}
for (const row of ['cw_waist', 'eng_mountGap']) for (const s of best(row)) for (const t of best('cw_aftW')) {
  const o = { [row]: s.v, cw_aftW: t.v }; mixes.push({ o, r: clip(o) });
}
// ---- the table
const cm = (row, v) => row === 'cw_aftW' ? ' (half width ' + ((v - aw0) * 100).toFixed(1) + ' cm)' : row === 'engY' ? ' (' + ((v - y0) * 100).toFixed(0) + ' cm)' : '';
console.log('\n==== TABLE (cw_lobeN 0; base with the cheeks ' + base.n + ' out / ' + base.worst + ' mm; cheeks gone ' + b0.n + ' out / ' + b0.worst + ' mm ' + b0.at + ')');
console.log('propeller as the card stands: ' + JSON.stringify(p0));
for (const row of Object.keys(steps)) for (const s of steps[row])
  console.log(row + ' ' + s.v + cm(row, s.v) + ' -> ' + s.r.n + ' out, worst ' + s.r.worst + ' mm ' + s.r.at + (row === 'engY' && props[s.v] ? '  prop hubY ' + props[s.v].hubY + ' tipClear(stance ' + props[s.v].stanceDeg + ' deg) ' + props[s.v].tipClear + ' (frame ' + props[s.v].tipClearFrame + ')' + ' spinOffCowl ' + props[s.v].spinOffCowl : ''));
for (const m of mixes) console.log('MIX ' + JSON.stringify(m.o) + ' -> ' + m.r.n + ' out, worst ' + m.r.worst + ' mm ' + m.r.at);
console.log('ws665 sweep DONE ' + runs.length + ' runs');
