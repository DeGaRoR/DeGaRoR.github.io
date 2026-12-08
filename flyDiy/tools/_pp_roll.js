// Pilot probe (scratch): a game flight From > To traced at 10 Hz from the FLARE to the stop - the strip frame (s along, c across),
// the nose's error off the strip's axis, V, rudder / brake / throttle / thrust, the tail wheel's state - and the plan (appr)
//   node tools/_pp_roll.js <build.json> <from> <to> [profile|expert] [snowCode]
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname, ROOT = path.join(T, '..');
const [bf, fromId, toId, prof0, snow0] = process.argv.slice(2);
const prof = !prof0 || prof0 === 'expert' ? undefined : prof0, snow = snow0 ? +snow0 : null;
const PT = require(path.join(T, 'pilot_trace.js')); PT.loadPanel();
const C = require(path.join(T, 'flight_core.js')); const IN = require(path.join(T, 'island_node.js')); const TR = require(path.join(T, '_tour_lib.js'));
const W = TR.tourWorld(C, IN, fs).W, A = id => W.aerodromes.find(q => q.id === id);
const FROM = A(fromId), TO = A(toId);
const along = (x, z) => (x - TO.x) * Math.cos(TO.hdg) + (z - TO.z) * Math.sin(TO.hdg);
const across = (x, z) => -(x - TO.x) * Math.sin(TO.hdg) + (z - TO.z) * Math.cos(TO.hdg);
if (snow != null) {   // (SKISARDENT's snow: the summit's snowfield over 960 m within 600 m of the strip)
  const surf0 = W.surface.bind(W), onStrip = (x, z) => Math.abs(along(x, z)) <= TO.len / 2 + 10 && Math.abs(across(x, z)) <= (TO.wid || 12) / 2 + 3;
  W.surface = (x, z) => { const r = surf0(x, z); if (!(Math.hypot(x - TO.x, z - TO.z) < 600 && W.terrainH(x, z) > 960)) return r; return r >= 8 && !onStrip(x, z) ? r : snow; };
}
const def = TR.defOf(C, PT, path.isAbsolute(bf) ? bf : path.join(ROOT, bf));
const H = TR.gameHost(C, W, def, FROM, TO, { profile: prof, lineup: true });
const sim = H.sim; H.queueCmd({ cmd: 'start' });
const S = H.ap && H.ap.sheet ? H.ap.sheet : null;
console.log('TO', JSON.stringify({ id: TO.id, len: TO.len, wid: TO.wid, hdg: TO.hdg, ends: [-TO.len / 2, TO.len / 2].map(s => +W.terrainH(TO.x + Math.cos(TO.hdg) * s, TO.z + Math.sin(TO.hdg) * s).toFixed(1)) }));
const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const R = def.refs || {};
const nose = () => { const m = R.mains || []; if (R.tw == null || !m.length) return NaN; let mx = 0, mz = 0; for (const i of m) { mx += sim.p[i * 3]; mz += sim.p[i * 3 + 2]; } mx /= m.length; mz /= m.length; return Math.atan2(mz - sim.p[R.tw * 3 + 2], mx - sim.p[R.tw * 3]); };
let t = 0, lastSay = 0, ph0 = null, fin = false, said = false;
for (let k = 0; k < 1500 * 60; k++) {
  H.step(); t += 1 / 60;
  const ap = H.ap, ph = ap.phase, vs = ap.report.verdicts;
  while (lastSay < vs.length) { const v = vs[lastSay++]; console.log('SAY', t.toFixed(1), v.code, (v.note || '').slice(0, 200)); }
  if (ph !== ph0) { console.log('PH', t.toFixed(1), ph0, '->', ph); ph0 = ph; }
  if (ph === 'FINAL' && !said) { said = true; const Sh = ap.sheet || S; console.log('APPR', JSON.stringify(ap.report.appr || null)); if (Sh) console.log('SHEET', JSON.stringify({ Vs: Sh.Vs, Vs0: Sh.Vs0, Vref: Sh.Vref, Vtd: Sh.Vtd })); }
  if (ph === 'FLARE' || ph === 'ROLLOUT') fin = true;
  const cg = sim.cgPos(), v = sim.cgVel(), Vg = Math.hypot(v[0], v[2]);
  if ((fin || ph === 'FINAL') && k % (fin ? 6 : 60) === 0) {
    const n = nose(), e = wrap(n - TO.hdg), o = sim.out || {}, c = sim.ctl || {};
    console.log('T', t.toFixed(1), ph, 's', along(cg[0], cg[2]).toFixed(1), 'c', across(cg[0], cg[2]).toFixed(2), 'err', (e * 57.3).toFixed(1), 'hag', (cg[1] - W.terrainH(cg[0], cg[2])).toFixed(1),
      'V', Vg.toFixed(1), 'ias', (o.ias != null ? (+o.ias).toFixed(1) : '-'), 'thr', (c.thr != null ? (+c.thr).toFixed(2) : '-'), 'T', (o.thrust != null ? (+o.thrust).toFixed(0) : '-'),
      'dr', (c.dr != null ? (+c.dr).toFixed(2) : '-'), 'br', (c.brake != null ? (+c.brake).toFixed(2) : '-'), 'brD', (c.brakeD != null ? (+c.brakeD).toFixed(2) : '-'), 'de', (c.de != null ? (+c.de).toFixed(2) : '-'),
      'tw', JSON.stringify(o.twState || null), 'twA', o.twAng ? (o.twAng[0] * 57.3).toFixed(0) : '-', 'ski', o.ski != null ? o.ski : '-', 'st', JSON.stringify(ap.status || '').slice(0, 80));
  }
  const D = sim.damage ? sim.damage() : null;
  if (D && D.over) { console.log('OVER', t.toFixed(1), D.reason); break; }
  if (ph === 'STOPPED' && fin) { console.log('STOPPED at s', along(cg[0], cg[2]).toFixed(1), 'c', across(cg[0], cg[2]).toFixed(2)); break; }
}
