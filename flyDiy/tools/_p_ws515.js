// PROBE (never commit): WS-515 - the Rufus w1>w1 circuit with the page's obstacle put back in node: a 9.5 m top 25 m outside
// each end of the Cabin Strip (GATE PILOTPAGE cabin_expert's "needs 20.0 deg over the obstacle 25 m out (9 m)"), which node's world
// lacks (the viewer's trunks / houses). Usage: node tools/_p_ws515.js [--h 9.5] [--d 25] [--csv out.csv] [--flapless]  (--flapless: lands flapless as the page's Rufus did, G2034's landFlapless done
// by hand on the built aeroplane - the sheet is not re-measured)
const path = require('path');
const PT = require(path.join(__dirname, 'pilot_trace.js'));
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const H = +opt('h', 9.5), DD = +opt('d', 25), csv = opt('csv', null);
const o = PT.parseArgs(['builds/rufus_2026-10-18_certified.json', '--world', 'jolene', '--from', 'w1', '--to', 'w1', '--stand', '--day-wind', '1,131', '--max', '1500'].concat(csv ? ['--csv', csv] : []));
o.worldMod = (W) => {
  const a = W.aerodromes.find(x => x.id === 'w1');
  const c = Math.cos(a.hdg), s = Math.sin(a.hdg), half = a.len / 2 + DD;
  const P = [[a.x + c * half, a.z + s * half], [a.x - c * half, a.z - s * half]];
  console.log('probe: w1 len ' + a.len + ', obstacles ' + H + ' m at ' + P.map(p => p.map(Math.round).join(',')).join(' / '));
  const base = typeof W.canopyH === 'function' ? W.canopyH.bind(W) : () => 0;
  return Object.create(W, { canopyH: { value: (x, z, r) => {
    let h = base(x, z, r);
    for (const p of P) if (Math.hypot(x - p[0], z - p[1]) <= (r || 0) + 4) h = Math.max(h, H);
    return h;
  } } });
};
if (argv.includes('--flapless')) o.defMod = (def) => {
  const A = def.params.ap, g = def.params.gen, ldg = def.params.flaps && def.params.flaps.ldg;
  const rat = g.Vs / Math.max(1e-6, g.VsFlapAP || g.VsFlap);
  def.params.flaps.ldg = 0; A.VAppr *= rat; A.VApprShort *= rat; g.VsFlap = g.Vs; g.landsFlapless = true;
  if (g.VsFlapAP !== undefined) { delete g.VsFlapAP; delete g.VsHeld; }
  console.log('probe: flapless (ldg was ' + ldg + '), VAppr ' + A.VAppr.toFixed(1) + ', VApprShort ' + (A.VApprShort || 0).toFixed(1));
};
const out = PT.runTrace(o);
const r = out && out.summary ? out.summary : out;
console.log(JSON.stringify({ outcome: r && r.outcome, goArounds: r && r.goArounds, verdicts: r && r.verdicts, landing: r && r.landing, final: r && r.final }).slice(0, 4000));
