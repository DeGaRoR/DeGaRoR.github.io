// ---- * Pilot WS-565 probe (appended to the ref's own _arch_check.js loader head): the Caravan flown as GATE ARCHETYPES flies it
const key = process.argv[2] || 'caravan';
console.log('ROWCOLS t,phase,agl,V,VAppr,thr,thrust,drag,flap,de,pitch,xtrack(d.z),aboveSlope,toAim,bank,hdgErr(e),beta,da,dr,thrustPer0');
const a = D.ARCHETYPES.find(x => x.key === key);
let spec = D.designBake(a.sel, a.over);
try { const full = D.designFull(a.sel, a.over).full; const tb = TH.tailBuild(full, { level: 2 }); if (!tb.approx.length) { TH.tailApply(spec, TH.tailRows(tb)); console.log('TAIL drawn'); } else console.log('TAIL rule ' + tb.approx.join('; ')); } catch (e) { console.log('TAIL threw ' + e.message); }
const half = spec.fuel && spec.fuel.litres > 0 ? genSpecAtFuel(spec, spec.fuel.litres / 2) : spec;
const world = makeWorld(); const def = buildGen(half); const sim = makeSim(def, world); sim.reset(0);
for (let i = 0; i < 600; i++) sim.step(1 / 60);
const ap = makePilot(sim, def, world);
const P = def.params, pr = P.prop || {};
console.log('MASS ' + Math.round(P.mass || 0) + ' S ' + (P.S || P.wingArea || '') + ' A ' + JSON.stringify({ VAppr: ap.A && ap.A.VAppr, VCruise: ap.A && ap.A.VCruise, Tstatic: ap.A && ap.A.Tstatic, kV2: ap.A && ap.A.kV2 }));
console.log('PROP ' + JSON.stringify({ Tstatic: pr.Tstatic, kV2: pr.kV2, cs: pr.cs, Vtop: pr.Vtop, D: pr.D, powerW: pr.powerW, idle: pr.idleK, blades: pr.blades }));
if (typeof sim.thrustAt === 'function') { const tb = []; for (const V of [0, 20, 30, 35, 40, 50, 60, 75]) tb.push([V, Math.round(sim.thrustAt(V))]); console.log('THRUSTAT ' + JSON.stringify(tb)); }
let last = '', gas = 0;
const t0 = Date.now();
for (let s = 0; s < 760 * 60; s++) {
  ap.update(1 / 60); sim.step(1 / 60);
  const t = s / 60, d = ap.dbg || {}, c = sim.ctl, o = sim.out || {}, ph = ap.phase;
  const cd = (ap.status && ap.status.conds) || [];
  const g = k => { const q = cd.find(x => x.what === k); return q ? q.have : null; };
  if (ph !== last) { console.log('PHASE ' + t.toFixed(1) + ' ' + ph + ' agl ' + (d.agl != null ? d.agl.toFixed(0) : '') + ' V ' + (d.V != null ? d.V.toFixed(1) : '')); last = ph; }
  const R = ap.report || {};
  if ((R.goArounds || 0) !== gas) { gas = R.goArounds || 0; }
  if (s % 30 === 0 && ['DOWNWIND', 'BASE', 'FINAL', 'FLARE', 'GOAROUND', 'APPROACH', 'CIRCUIT'].includes(ph))
    console.log('ROW ' + [t.toFixed(1), ph, d.agl != null ? d.agl.toFixed(1) : '', d.V != null ? d.V.toFixed(1) : '', (ap.VAppr || 0).toFixed(1), c.thr.toFixed(3), Math.round(o.thrust || 0), Math.round(o.drag || o.D || 0), (c.flap || 0).toFixed(2), (c.de || 0).toFixed(3), (d.th != null ? (d.th * 57.3).toFixed(1) : ''), d.z != null ? d.z.toFixed(1) : '', g('above slope'), g('to the aim') ?? g('to the turn'), d.ph != null ? (d.ph * 57.3).toFixed(1) : '', d.e != null ? (d.e * 57.3).toFixed(1) : '', d.beta != null ? (d.beta * 57.3).toFixed(1) : '', (c.da || 0).toFixed(3), (c.dr || 0).toFixed(3), o.thrustPer && o.thrustPer.length ? Math.round(o.thrustPer[0]) : ''].join(','));
  if (ph === 'STOPPED' && ap.t > 5) break;
}
const R = ap.report || {};
console.log('END phase ' + ap.phase + ' t ' + ap.t.toFixed(0) + ' outcome ' + R.outcome + ' goArounds ' + R.goArounds + ' wall ' + Math.round((Date.now() - t0) / 1000) + ' s');
for (const v of (R.verdicts || [])) console.log('VERDICT ' + v.t + ' ' + v.code + ' ' + String(v.note).slice(0, 240));
