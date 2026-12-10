// GATE DMGSTRENGTH (* Deform, 10 Dec 2026): the seeded draw of a member's strength is for CRASHES (60_gen_spec GEN_STRENGTH.undrawn)
//   1. a crash with no certificate: every limit the same bits with the switch on and off
//   2. the certificate stores loads: the same bits on and off (so the switch needs no new certificate)
//   3. a certified member holds at least its certificate (its certified ultimate, or its undrawn physics where that is less), in
//      tension and compression; drawn high it is as it was, to the bit; none is weaker than before
//   4. a load test (sim.undraw: makeLoadTest, genLoadStatic) reads the same limits whatever the draw: the nodes moved by 2
//      micrometres - another seed, the same aeroplane - and no drawn member's limit moves; the probe reads the same
//   5. the next reset is the aeroplane as it crashes: every limit back to the bit
// THE CONTROL is the draw as it was (the switch off), in the same run: 3 and 4 must each FAIL there on some build, or the
// gate would pass on a draw that never mattered. --selftest: the whole gate with the switch stuck off must go RED.
// Run: node tools/_dmg_strength_check.js [--selftest]   (one final `GATE DMGSTRENGTH: PASS|FAIL`)
'use strict';
const { L } = require('./_dmg_composite_lib.js');
const self = process.argv.includes('--selftest'), C = L.core(), K = C.GEN_CERT;
let checks = 0, fails = 0;
const yes = (ok, msg) => { checks++; if (!ok) fails++; console.log('  ' + (ok ? 'ok  ' : 'FAIL') + '  ' + msg); };
const sw = on => { C.GEN_STRENGTH.undrawn = on && !self; };
const same = (a, b) => a.length === b.length && a.every((x, i) => Object.is(x, b[i]));
const ctl = { low: 0, redraw: 0 };
for (const k of ['compositeC', 'composite', 'jodel']) {
  sw(false);
  const d0 = L.defOf(k), def = Object.assign({}, d0, { cert: null, params: Object.assign({}, d0.params, { damage: true }) }), nb = def.beams.length;
  const mk = (on, o) => { sw(on); o = o || {}; const s = C.makeSim(Object.assign({}, def, { cert: o.cert || null, nodes: o.nodes || def.nodes,
    params: Object.assign({}, def.params, o.probe ? { damageProbe: true } : {}) }), null); s.reset(0); return s; };
  const lim = s => { const q = s.damageCaps(); return { FY: Array.from(q.FY), FC: Array.from(q.FC), PHY: Array.from(q.PHY), fu: s.beams.map(b => b.fu), mp: s.beams.map(b => b.mp) }; };
  const all = (a, b) => ['FY', 'FC', 'PHY', 'fu', 'mp'].every(x => same(a[x], b[x]));
  const off = lim(mk(false)), on = lim(mk(true));
  // the drawn members and their own strength: GEN_CRASH x section (spruce with no joint, in tension; a laminate with no joint)
  const drawn = [];
  def.beams.forEach((b, i) => { const R = b.mat && b.A > 0 ? C.GEN_CRASH[b.mat] : null; if (!R || !R.ty || b.seam) return;
    if (b.mat === 'wood' ? !(R.etu > 0) : R.scat > 0 && b.cls !== 'gear') drawn.push({ i, t: R.ty * b.A, c: R.cy * b.A, s: off.PHY[i * 4] / (R.ty * b.A) }); });
  console.log(k + ': ' + nb + ' members, ' + drawn.length + ' drawn (' + Math.min(...drawn.map(x => x.s)).toFixed(3) + '-' + Math.max(...drawn.map(x => x.s)).toFixed(3) + ' of their strength)');
  yes(drawn.length > 50, 'the build has drawn members to judge');
  yes(all(off, on), 'a crash with no certificate: every limit the same bits');
  sw(false); const c0 = C.genCertify(def, {}); sw(true); const c1 = C.genCertify(def, {});
  yes(same(Array.from(c0.Ft), Array.from(c1.Ft)) && same(Array.from(c0.Fc), Array.from(c1.Fc)), 'the certificate\'s loads: the same bits');
  const co = lim(mk(false, { cert: c0 })), cn = lim(mk(true, { cert: c0 }));
  // at least its certificate: 1.5 m F uMember, or its undrawn physics
  const under = q => drawn.filter(x => def.beams[x.i].cls !== 'gear').filter(x => { const b = def.beams[x.i], w = (F, ph) => Math.min(1.5 * K.m * F * K.uMember, ph) * (1 - 1e-9);
    return q.fu[x.i] < w(c0.Ft[x.i], x.t) || (!b.tens && q.FC[x.i] < w(c0.Fc[x.i], x.c)); }).length;
  ctl.low += under(co);
  yes(under(cn) === 0, 'certified: ' + under(cn) + ' members under their certificate (with the draw as it was: ' + under(co) + ')');
  const isD = new Map(drawn.map(x => [x.i, x])); let kept = 0, moved = 0, weaker = 0;
  for (let i = 0; i < nb; i++) { const eq = ['FY', 'FC', 'fu'].every(x => Object.is(co[x][i], cn[x][i])), D = isD.get(i);
    if (!D || D.s >= 1) { if (!eq) moved++; else kept++; } if (['FY', 'FC', 'fu'].some(x => cn[x][i] < co[x][i])) weaker++; }
  yes(moved === 0 && weaker === 0, 'certified: the ' + kept + ' members not drawn low as they were, to the bit (' + moved + ' moved); ' + weaker + ' weaker than before');
  // the load test: another seed, the same aeroplane
  const nodes2 = def.nodes.map(nd => Object.assign({}, nd, { p: [nd.p[0] + 2e-6, nd.p[1], nd.p[2]] }));
  for (const cert of [null, c0]) {
    const t = (o, nodes, probe) => { const s = mk(o, { cert, nodes, probe }), n = s.undraw(); return { n, q: lim(s), P: probe ? s.beams.map(b => [b.fyP, b.fcP]) : null }; };
    const diff = (a, b) => drawn.filter(x => ['FY', 'FC', 'fu'].some(y => !Object.is(a[y][x.i], b[y][x.i]))).length;
    const a = t(true), b = t(true, nodes2), p = t(true, null, true), w = diff(t(false).q, t(false, nodes2).q), nm = cert ? 'certified' : 'no certificate';
    ctl.redraw += w;
    yes(a.n >= drawn.length && diff(a.q, b.q) === 0, 'a load test, ' + nm + ': another draw moves ' + diff(a.q, b.q) + ' of the drawn members\' limits (as it was: ' + w + ')');
    if (!cert) yes(drawn.every(x => a.q.FY[x.i] === x.t && a.q.FC[x.i] === x.c), 'a load test, no certificate: every drawn member at its own strength');
    yes(drawn.every(x => p.P[x.i][0] === a.q.FY[x.i] && p.P[x.i][1] === a.q.FC[x.i]), 'a load test, ' + nm + ': the probe reads the same limits');
    const s = mk(true, { cert }), was = lim(s); s.undraw(); const un = lim(s); s.reset(0);
    yes(!all(was, un) && all(was, lim(s)), 'a load test, ' + nm + ': the next reset puts every limit back, to the bit');
  }
}
yes(ctl.low > 0, 'THE CONTROL: with the draw as it was ' + ctl.low + ' certified members are under their certificate');
yes(ctl.redraw > 0, 'THE CONTROL: with the draw as it was another draw moves ' + ctl.redraw + ' of the load tests\' limits');
console.log('  ' + (checks - fails) + '/' + checks + ' checks');
if (self) { console.log(fails ? 'SELFTEST: RED as it must be (the switch stuck off)' : 'SELFTEST: STAYED GREEN'); process.exit(fails ? 0 : 1); }
console.log('GATE DMGSTRENGTH: ' + (fails ? 'FAIL' : 'PASS')); process.exit(fails ? 1 : 0);
