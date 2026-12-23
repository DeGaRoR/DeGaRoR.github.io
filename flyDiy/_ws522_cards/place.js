// node place.js <probe.log> <in card> <out card>: a side cut-out round the heads that stand proud (the probe's head tips, cowl frame)
const fs = require('fs'); const [lg, inp, out] = process.argv.slice(2);
const line = fs.readFileSync(lg, 'utf8').split('\n').find(l => /PROBE .*"pts"/.test(l)); if (!line) { console.log('no probe'); process.exit(3); }
const J = JSON.parse(line.slice(line.indexOf('{'))); const P = J.pts.filter(p => p.tip[0] > 0);   // the starboard heads
if (!P.length) { console.log('no starboard heads', JSON.stringify(J.pts)); process.exit(3); }
const hr = P[0].headR, zs = P.map(p => p.tip[2]), ys = P.map(p => p.tip[1]);
const z0 = Math.min(...zs) - hr, z1 = Math.max(...zs) + hr, y = ys.reduce((a, b) => a + b, 0) / ys.length;
const j = JSON.parse(fs.readFileSync(inp, 'utf8'));
Object.assign(j.spec.cage, { cw_holeN: 1, cw_holeShape: 0, cw_holeProj: 0, cw_holeZ: +((z0 + z1) / 2).toFixed(3), cw_holeY: +y.toFixed(3),
  cw_holeW: +(z1 - z0 + 0.03).toFixed(3), cw_holeH: +(2 * hr + 0.03).toFixed(3), cw_holeR: +Math.min(0.03, hr * 0.6).toFixed(3) });
j.name = 'Client Cub - cut-outs (slim cowl, heads proud through the cut-out)';
fs.writeFileSync(out, JSON.stringify(j, null, 1));
console.log('heads', JSON.stringify(P.map(p => p.tip)), 'hole', JSON.stringify(Object.fromEntries(Object.entries(j.spec.cage).filter(([k]) => /^cw_hole/.test(k)))));
console.log('AT ' + [P[0].tip[0].toFixed(3), y.toFixed(3), ((z0 + z1) / 2).toFixed(3)].join(' '));
