// birdq-5 (FLIGHTQ base red, 31 Dec): WHICH TEST COPY TAKES OFF FIRMLY AND FLIES BADLY. The Birdman (birdq-4) now swings 80 deg
// on its take-off roll with the rudder at 0.9 and is rejected: a card on a knife edge since WS-068's 4 bearers (+1.9 kg, CG
// +3 mm). Every card given is flown through part 4's fly() exactly; one line each: the outcome, the quality and its pitch /
// bank / speed rows (the row FLIGHTQ wants all three 'fail'), the air time, and THE ROLL'S MARGIN: the most rudder (|dr|) and
// the most heading off the start while in ROLL - a copy for the gate must take off with room to spare, not on a knife edge.
//   node census.js <flyDiy dir> <card.json> ...
const path = require('path');
const FD = path.resolve(process.argv[2] || '.'), T = path.join(FD, 'tools');
try { require(path.join(T, 'pilot_trace.js')).loadPanel(); } catch (e) { /* no panel */ }
const C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js'));
const f = (x, n = 1) => (typeof x === 'number' && isFinite(x)) ? x.toFixed(n) : '-';
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
for (const file of process.argv.slice(3)) {
  const t0 = Date.now(); let line;
  try {
    const Bd = LB.loadBuild(path.resolve(file)), def = C.buildGen(Bd.spec), W = C.makeWorld(), sim = C.makeSim(def, W); sim.reset(0);
    for (let i = 0; i < 600; i++) sim.step(1 / 60);
    const ap = C.makePilot(sim, def, W); let stopN = 0, drMax = 0, hdg0 = null, hdgMax = 0;
    for (let s = 0; s < 600 * 60; s++) {
      ap.update(1 / 60); sim.step(1 / 60);
      if (ap.phase === 'ROLL') {
        const o = sim.out || {}, c = sim.ctl || {};
        if (hdg0 === null && Number.isFinite(o.hdg)) hdg0 = o.hdg;
        if (Number.isFinite(c.dr)) drMax = Math.max(drMax, Math.abs(c.dr));
        if (hdg0 !== null && Number.isFinite(o.hdg)) hdgMax = Math.max(hdgMax, Math.abs(wrap(o.hdg - hdg0)) * 180 / Math.PI);
      }
      if (sim.stats().bad) break; stopN = ap.phase === 'STOPPED' ? stopN + 1 : 0; if (stopN > 120) break;
    }
    const R = ap.report, Q = R.quality, lv = id => (Q && Q.rows.find(r => r.id === id) || {});
    const want = !!(Q && Q.level === 'fail' && lv('fq.pitch').level === 'fail' && lv('fq.bank').level === 'fail' && lv('fq.speed').level === 'fail');
    line = (want ? 'WANTED ' : 'no     ') + path.basename(file) + ' | ' + R.outcome + ' | quality ' + (Q ? Q.level : 'none') + ' air ' + f(Q && Q.airS) + ' s | ' +
      ['fq.pitch', 'fq.bank', 'fq.speed', 'fq.att', 'fq.vs'].map(id => id.slice(3) + ' ' + (lv(id).value != null ? lv(id).value : '-') + ' ' + (lv(id).level || '-')).join(', ') +
      ' | roll: rudder max ' + f(drMax, 2) + ', heading max ' + f(hdgMax) + ' deg | ' +
      ((R.verdicts || []).filter(v => /reject|gave-up|crash/.test(v.code)).map(v => v.t + ' ' + v.code + ': ' + (v.note || '')).join(' || ').slice(0, 200) || '-');
  } catch (e) { line = 'ERROR  ' + path.basename(file) + ' | ' + String(e && e.message || e).slice(0, 200); }
  console.log(line + ' | wall ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s');
}
