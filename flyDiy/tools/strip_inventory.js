#!/usr/bin/env node
// strip_inventory.js - WHAT STANDS ON A STRIP, COUNTED (WS-389, the user 19 Dec 2026 of Jolene AFB: "That strip has been built not
// using the editor, so it may have exotic setup that is costly, let's check"): every group of strips side by side - the pavement
// meshes by kind as the page builds them (tools/ground_drawn.js MESHES: the full form, bumps x1), the record's polygons, ground
// modifiers, wheel zones and planting, the bumps and the strip stones, the buildings, props, trees, parked aeroplanes and animals,
// the roads and the traffic graph's lanes, within --m metres (300) of the strips' own boxes. Counts only; the frame's draws and
// triangles are FRAMECOST's (FRAMECOST_EYES on the same strips).
//   node tools/strip_inventory.js [--m 300] [--groups 'AFB=HOME,w2,xw_rough;w12;w9;w3;w5;w20'] [--json out.json]
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const T = __dirname, ROOT = path.join(T, '..'), argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const M = +opt('m', 300), OUT = opt('json', '');
const GROUPS = String(opt('groups', 'AFB=HOME,w2,xw_rough;w12;w9;w3;w5;w20')).split(';').map(s => { const q = s.split('='); return { name: q[0], ids: (q[1] || q[0]).split(',') }; });
process.argv = [process.argv[0], process.argv[1], '--none'];
const GD = require('./ground_drawn.js'), C = require('./flight_core.js'), VI = require('../src/vehicle/vehicle_island.js');
const W = GD.W, REC = JSON.parse(fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8')), L = REC.layers, SM = C.STRIP_MICRO;
// the baked props' triangles
const REG = {};
{ const sb = { registerPropPack: p => Object.assign(REG, p.props), console }; vm.createContext(sb);
  for (const d of fs.readdirSync(path.join(ROOT, 'src'))) { const mf = path.join(ROOT, 'src', d, d + '_packs.json'); if (!fs.existsSync(mf)) continue;
    for (const f of JSON.parse(fs.readFileSync(mf, 'utf8'))) { const g = path.join(ROOT, 'src', d, typeof f === 'string' ? f : f[0]); if (fs.existsSync(g)) try { vm.runInContext(fs.readFileSync(g, 'utf8'), sb); } catch (e) { /* another kind of pack */ } } } }
const SPOTS = (() => { const t = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'fleet_spots_pack.js'), 'utf8'); return JSON.parse(t.slice(t.indexOf('{', t.indexOf('FLEET_SPOTS_PACK')), t.lastIndexOf('}') + 1)); })();
const lanes = VI.vehIslandFromWorld(W, { siteOf: C.siteOf, fieldName: C.fieldName, town: null });
const boxes = ids => ids.map(id => { const a = W.aerodromes.find(q => q.id === id); if (!a) throw new Error('no strip ' + id); return { c: Math.cos(a.hdg), s: Math.sin(a.hdg), x: a.x, z: a.z, hl: a.len / 2 + M, hw: a.wid / 2 + M, a }; });
const inside = (B, x, z) => B.some(b => { const dx = x - b.x, dz = z - b.z; return Math.abs(dx * b.c + dz * b.s) <= b.hl && Math.abs(-dx * b.s + dz * b.c) <= b.hw; });
const anyIn = (B, pts) => pts.some(p => inside(B, p[0], p[1])) || inside(B, pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length);
const bump = (o, k, n) => { o[k] = (o[k] || 0) + (n === undefined ? 1 : n); };
const lenIn = (B, pts) => { let s = 0; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]), n = Math.max(1, Math.ceil(d / 10)); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; if (inside(B, pts[i - 1][0] + t * (pts[i][0] - pts[i - 1][0]), pts[i - 1][1] + t * (pts[i][1] - pts[i - 1][1]))) s += d / n; } } return s; };
const ORIGIN = id => /^xw_winch/.test(id) ? 'winch' : /^xw_/.test(id) ? 'script (afb0220.py)' : /^(af_|s_|m_|y_|r_|e_|z_|t_|cab_|w3_)/.test(id) ? 'hand record' : 'editor';
const rows = GROUPS.map(G => {
  const B = boxes(G.ids), R = { name: G.name, strips: B.map(b => ({ id: b.a.id, name: b.a.name, len: b.a.len, wid: b.a.wid, look: (L.runways.find(r => r.id === b.a.id) || {}).look, micro: (L.runways.find(r => r.id === b.a.id) || {}).micro || null })),
    pavement: {}, pavementTris: {}, areas: {}, origin: {}, objects: {}, props: {}, propTris: 0, sites: {}, stones: {}, roadsM: {}, lanesM: 0, lanes: 0, top: [] };
  for (const m of GD.MESHES) { let n = 0; const P = m.pos, I = m.idx, box = m.box;
    if (!B.some(b => { const r = b.hl + b.hw; return box[0] < b.x + r && box[2] > b.x - r && box[1] < b.z + r && box[3] > b.z - r; })) continue;
    for (let t = 0; t < I.length; t += 3) if (inside(B, (P[I[t] * 3] + P[I[t + 1] * 3] + P[I[t + 2] * 3]) / 3, (P[I[t] * 3 + 2] + P[I[t + 1] * 3 + 2] + P[I[t + 2] * 3 + 2]) / 3)) n++;
    if (!n) continue; const kd = m.kind; bump(R.pavement, kd); bump(R.pavementTris, kd, n); R.top.push([m.name, n]); }
  R.top.sort((a, b) => b[1] - a[1]);
  for (const a of L.areas) if (a.poly && a.poly.length && anyIn(B, a.poly)) { for (const k of Object.keys(a.props || {})) bump(R.areas, k); bump(R.origin, 'areas: ' + ORIGIN(a.id)); }
  for (const k of ['terrain', 'surface', 'material', 'exclude']) for (const a of L[k]) if (a.poly && anyIn(B, a.poly)) { bump(R.areas, 'old layer ' + k); bump(R.origin, k + ': ' + ORIGIN(a.id)); }
  for (const z of L.zones || []) if (z.poly && anyIn(B, z.poly)) bump(R.areas, 'zone ' + z.kind);
  for (const o of L.objects) if (inside(B, o.x, o.z)) { bump(R.objects, o.kind, o.kind === 'animal' ? (o.n || 1) : 1); bump(R.origin, o.kind + ': ' + ORIGIN(o.id)); if (o.kind === 'prop') { bump(R.props, o.key); R.propTris += REG[o.key] ? REG[o.key].nt : 0; } }
  for (const s of L.sites || []) for (const i of s.items || []) { const y = s.at.yaw || 0, x = s.at.x + i.x * Math.cos(y) + i.z * Math.sin(y), z = s.at.z - i.x * Math.sin(y) + i.z * Math.cos(y); if (inside(B, x, z)) bump(R.sites, i.key); }
  for (const b of B) R.stones[b.a.id] = SM && SM.has(b.a.id) ? SM.rocksOf(b.a.id).length : 0;
  const LP = B.filter(b => ((L.runways.find(r => r.id === b.a.id) || {}).kit || {}).lights !== 'off').map(b => C.runwayLightPoints(b.a, W.aerodromes, W.premises.overlay.pavedNear)); R.lights = LP.reduce((n, l) => n + l.edge.length + l.thr.length, 0);
  R.spots = B.reduce((n, b) => n + ((SPOTS.aero[b.a.id]) || []).length, 0);
  for (const r of L.roads) { const m = lenIn(B, r.pts); if (m > 1) bump(R.roadsM, r.look || r.cls, Math.round(m)); }
  for (const r of (lanes && (lanes.roads || (lanes.spec && lanes.spec.roads))) || []) { const m = lenIn(B, r.pts); if (m > 1) { R.lanes++; R.lanesM += Math.round(m); } }
  return R; });
for (const R of rows) { console.log('\n== ' + R.name + '  ' + R.strips.map(s => s.id + ' ' + s.name + ' ' + s.len + ' x ' + s.wid + ' ' + s.look + ' chaos ' + (s.micro ? s.micro.chaos : '-')).join(' | '));
  const sum = o => Object.values(o).reduce((a, b) => a + b, 0), f = o => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + v).join(', ') || 'none';
  console.log('  pavement meshes ' + sum(R.pavement) + ': ' + f(R.pavement)); console.log('  pavement triangles ' + sum(R.pavementTris) + ': ' + f(R.pavementTris));
  console.log('  heaviest: ' + R.top.slice(0, 6).map(q => q[0] + ' ' + q[1]).join(', '));
  console.log('  areas / layers: ' + f(R.areas)); console.log('  made by: ' + f(R.origin)); console.log('  strip stones (field): ' + f(R.stones) + '; runway lights placed ' + R.lights + '; tie-down spots ' + R.spots);
  console.log('  objects: ' + f(R.objects) + '; props ' + f(R.props) + ' (' + R.propTris + ' tris at full detail)'); console.log('  buildings ' + sum(R.sites) + ': ' + f(R.sites));
  console.log('  roads m: ' + f(R.roadsM) + '; traffic lanes ' + R.lanes + ' (' + R.lanesM + ' m)'); }
if (OUT) fs.writeFileSync(OUT, JSON.stringify(rows, null, 1));
