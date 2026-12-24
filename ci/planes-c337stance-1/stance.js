// WORKER-9 probe for planes-c337stance-1: the game's own load + sim, settled; usage: node stance.js <flyDiy dir> <card.json>
'use strict';
const path = require('path'), T = path.join(process.argv[2], 'tools');
const G = require(path.join(process.argv[2], '..', '..', 'c3', '_gg_panel.js'))(T);   // loadPanel copied from _geargap.js (991ae3bd0)
const LB = require(path.join(T, '_load_build.js'));
const card = process.argv[3];
const spec0 = LB.loadBuild(card).spec;
const f = (v, n) => v == null || !isFinite(v) ? '?' : (+v).toFixed(n == null ? 3 : n);
function settle(spec, label, mode) {
  const def = buildGen(spec);
  const world = mode === 'home' ? makeWorld() : null;
  let rm = 0, rx = 0; for (const nd of def.nodes) { rm += nd.m; rx += nd.m * nd.p[0]; }
  const st = makeSim(def, world);
  st.reset(0);
  const hadStance = typeof st.stance === 'function';
  if (mode === 'home' && hadStance) st.stance();
  if (st.setEngine) for (let i = 0; i < st.eng.length; i++) st.setEngine(i, { key: 'off' });
  const N = mode === 'flat' ? 150 : 600;
  for (let i = 0; i < N; i++) st.step(1 / 60);
  const gh = i => world ? world.terrainH(st.p[i * 3], st.p[i * 3 + 2]) : 0;
  const clr = i => st.p[i * 3 + 1] - st.r[i] - gh(i);
  const cg = st.cgPos(), ax = st.axes(), xAft = ax[0];
  const pitch = -Math.asin(Math.max(-1, Math.min(1, xAft[1]))) * 180 / Math.PI;   // nose up = +
  const mains = def.refs.mains, tw = def.refs.tw;
  const tag = i => (def.nodes[i] && (def.nodes[i].tag || def.nodes[i].name)) || ('#' + i);
  const touch = [];
  for (let i = 0; i < def.nodes.length; i++) { const c = clr(i); if (c < 0.03) touch.push(tag(i) + '#' + i + ' ' + f(c * 1000, 0) + 'mm x ' + f(st.p[i * 3]) + ' z ' + f(st.p[i * 3 + 2], 2)); }
  const mx = mains.reduce((s, i) => s + st.p[i * 3], 0) / mains.length, nx = tw >= 0 ? st.p[tw * 3] : NaN;
  const W = st.totalM * 9.80665, nShare = (mx - cg[0]) / (mx - nx);   // statics, 3 points: the nose's share (x grows aft)
  const mzL = st.p[mains[0] * 3 + 2], mzR = st.p[mains[1] * 3 + 2];
  const mainsN = W * (1 - nShare), rShare = (cg[2] - mzL) / (mzR - mzL);
  return { label, restCgX: f(rx / rm), restMainsX: f(def.nodes[def.refs.mains[0]].p[0]), restNoseX: def.refs.tw >= 0 ? f(def.nodes[def.refs.tw].p[0]) : '?', restMass: f(rm, 1),
    mode: mode === 'flat600' ? 'flat (world null), reset(0), 600 x 1/60 s, engines off' : mode === 'home' ? 'HOME, makeWorld(), reset(0)' + (hadStance ? ' + stance()' : '') + ', 600 x 1/60 s, engines off' : 'flat (world null), reset(0), 150 x 1/60 s, engines off (= _geargap)',
    mass: f(st.totalM, 1), pitchDeg: f(pitch, 2), cgX: f(cg[0]), cgY: f(cg[1]), mainsX: mains.map(i => tag(i) + ' ' + f(st.p[i * 3])).join(', '), noseX: tw >= 0 ? tag(tw) + ' ' + f(nx) : 'none',
    clearanceMm: [...mains, tw].filter(i => i >= 0).map(i => tag(i) + ' ' + f(clr(i) * 1000, 0)).join(', '),
    touching: touch.join('; ') || 'none',
    staticLoadsN_computed: 'nose ' + f(W * nShare, 0) + ' (' + f(100 * nShare, 1) + ' %), main L ' + f(mainsN * (1 - rShare), 0) + ', main R ' + f(mainsN * rShare, 0) + ' (from the CG and the three wheel contacts, not a sim force)',
    cgAheadOfMains_m: f(mx - cg[0]),
    rearContacts: (() => { const R = []; for (let i = 0; i < def.nodes.length; i++) if (!mains.includes(i) && i !== tw && clr(i) <= 0.0005 && st.p[i * 3] > mx) R.push(i);
      if (!R.length) return 'none';
      const xr = R.reduce((s, i) => s + st.p[i * 3], 0) / R.length, sh = (cg[0] - mx) / (xr - mx);
      return R.map(tag).join(',') + ' at mean x ' + f(xr) + ': computed static share on them ' + f(100 * sh, 1) + ' % (' + f(W * sh, 0) + ' N), mains ' + f(W * (1 - sh), 0) + ' N (two support lines, mains vs these; from the CG, not a sim force)'; })() };
}
const S = buildGen(spec0).spec;
const litresFull = (S.fuel && S.fuel.litres > 0) ? S.fuel.litres : 0, litresRes = litresFull > 10 ? Math.max(4, 0.15 * litresFull) : litresFull, seats = Math.max(1, S.seats | 0);
const corner = (occ, L) => { const cs = genSpecAtFuel(S, L); cs.cabin.pilots = 1; cs.cabin.pax = Math.max(0, occ - 1); cs.cabin.occupied = null; return cs; };
const L = [['the card as loaded', () => spec0], ['half tanks as loaded', () => litresFull > 0 ? genSpecAtFuel(spec0, litresFull / 2) : spec0],
  ['solo · full fuel', () => corner(1, litresFull)], ['solo · reserves', () => corner(1, litresRes)],
  ['full cabin · full fuel', () => corner(seats, litresFull)], ['full cabin · reserves', () => corner(seats, litresRes)]];
const def0 = buildGen(spec0);
console.log(JSON.stringify({ restMains: def0.refs.mains.map(i => [def0.nodes[i].tag, def0.nodes[i].p]), restNose: def0.refs.tw >= 0 ? [def0.nodes[def0.refs.tw].tag, def0.nodes[def0.refs.tw].p] : null, gear: S.gear && S.gear.type, seats, litresFull }));
for (const mode of ['home', 'flat', 'flat600']) for (const [lab, fn] of L) { try { console.log(JSON.stringify(settle(fn(), lab, mode))); } catch (e) { console.log(JSON.stringify({ label: lab, mode, err: String(e && e.stack || e).slice(0, 300) })); } }
