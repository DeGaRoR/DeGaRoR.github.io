#!/usr/bin/env node
// SCRATCH (WS-739 diagnosis, never in a ready): the ground across and along each park, before and after the parks
//   node tools/_ws739_probe.js BEFORE.json AFTER.json [ids]
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname;
const C = require(path.join(T, 'flight_core.js'));
for (const k of Object.keys(C)) if (!(k in global)) global[k] = C[k];
const IN = require(path.join(T, 'island_node.js'));
const PG = C.PREMISES_GEN || global.PREMISES_GEN;
const [bF, aF, ids0] = process.argv.slice(2);
const tb = fs.readFileSync(bF, 'utf8'), ta = fs.readFileSync(aF, 'utf8');
const RA = JSON.parse(ta), NA = PG.normalise(JSON.parse(ta));
const WB = IN.islandWorld('jolene', { premises: tb }), FB = PG.frameOf(JSON.parse(tb), WB);
const HB = (x, z) => { const w = FB.toWorld(x, z); return WB.terrainH(w[0], w[1]); };
const WA = IN.islandWorld('jolene', { premises: ta }), FA = PG.frameOf(RA, WA);
const HA = (x, z) => { const w = FA.toWorld(x, z); return WA.terrainH(w[0], w[1]); };
const ids = ids0 ? ids0.split(',') : NA.layers.runways.filter(r => r && +r.surface !== 4).map(r => r.id);
const f2 = v => (v >= 0 ? ' ' : '') + v.toFixed(2);
for (const id of ids) {
  const r = NA.layers.runways.find(q => q.id === id), z = NA.layers.areas.find(a => a.id === 'zp_' + id);
  if (!r || !z || !z.rect || !z.props.terraform) { console.log('== ' + id + ': no park'); continue; }
  const E = PG.runwayEnds(r), d = E.d, n = E.n, T0 = z.props.terraform;
  const toUV = (x, q) => [(x - r.c[0]) * d[0] + (q - r.c[1]) * d[1], (x - r.c[0]) * n[0] + (q - r.c[1]) * n[1]];
  const toXZ = (u, v) => [r.c[0] + d[0] * u + n[0] * v, r.c[1] + d[1] * u + n[1] * v];
  const [uc, vc] = toUV(z.rect.c[0], z.rect.c[1]), sg = vc >= 0 ? 1 : -1;
  const target = u => T0.level + T0.slope * (u - uc);
  console.log('== ' + id + ' len ' + r.len + ' wid ' + r.wid + ' shoulder ' + (r.falloff !== null && r.falloff !== undefined ? r.falloff : Math.min(120, 40 + r.len * 0.06)) + ' park uc ' + uc.toFixed(1) + ' vc ' + vc.toFixed(1) + ' hw ' + z.rect.hw + ' hd ' + z.rect.hd + ' level ' + T0.level + ' slope ' + T0.slope + ' falloff ' + T0.falloff + ' stand ' + JSON.stringify(r.stand && { x: r.stand.x, z: r.stand.z, pad: r.stand.pad }));
  console.log('   ACROSS at uc (v from the centreline): v | before | after | ramp');
  for (let v = 0; v <= Math.abs(vc) + z.rect.hd + 20; v += 3) { const q = toXZ(uc, sg * v); console.log('   ' + v.toFixed(0).padStart(4) + ' |' + f2(HB(q[0], q[1])) + ' |' + f2(HA(q[0], q[1])) + ' |' + f2(target(uc))); }
  console.log('   ALONG at vc (u) | centreline before | park before | park after | ramp');
  for (let u = uc - z.rect.hw - 15; u <= uc + z.rect.hw + 15; u += 4) { const q = toXZ(u, vc), c0 = toXZ(u, 0); console.log('   ' + u.toFixed(0).padStart(5) + ' |' + f2(HB(c0[0], c0[1])) + ' |' + f2(HB(q[0], q[1])) + ' |' + f2(HA(q[0], q[1])) + ' |' + f2(target(u))); }
}
