// the Petrel's flown visual WITH the energy layer (sceneBuild opts.whole + QS_VESSELS, the switch _scene_headless.js offers),
// then: the tank groups (mats.ves), the float group, the lower-wing skin; which cfg each takes in app.js and what binds
process.env.QS_VESSELS = '1';
const path = require('path'), T = path.join(process.cwd(), 'tools');
const SH = require(path.join(T, '_scene_headless.js')); const sb = SH.sceneBuild; let SC = null;
SH.sceneBuild = (s, o) => (SC = sb(s, Object.assign({}, o, { whole: true })));
const WL = require(path.join(T, '_dmg_wall_lib.js')), C = require(path.join(T, 'flight_core.js'));
const r = WL.snapshotOf(process.argv[2]); const snap = r.snap, def = r.def, curDef = def, data = snap;
const cageCfg = (kPl) => { const k = kPl | 0;
  const PLk = k && curDef.parts && curDef.parts.planes ? curDef.parts.planes[k] : null;
  const W2 = k ? (curDef.spec && curDef.spec.wings && curDef.spec.wings[k]) : (curDef.spec && curDef.spec.wing);
  const zR = ((PLk ? PLk.zRoot : (curDef.parts && curDef.parts.zRoot)) || 0.5) + 0.06;
  const offC = [(data.off && data.off[0]) || 0, (data.off && data.off[1]) || 0, 0];
  if (!W2 || W2.xLE == null) return { off: offC, tags: ['WF', 'WR'], zRoot: zR, xMax: 1.5, plane: k };
  const cg0b = C.defCG(curDef); const dx0 = cg0b[0] + offC[0], dy0 = cg0b[1] + offC[1];
  const sw = Math.max(Math.abs(+W2.tipX || 0), Math.abs(+W2.crankX || 0), Math.abs(Math.tan((W2.sweep || 0) * Math.PI / 180) * W2.span * 0.5)) * ((+W2.tipX || 0) < 0 || (W2.sweep || 0) < 0 ? -1 : 1);
  let yMin; try { const F = (PLk ? PLk.wf : curDef.parts.wf).R.F; yMin = Math.min(curDef.nodes[F[0]].p[1], def.nodes[F[F.length - 1]].p[1]) - 0.30 - dy0; } catch (e) { yMin = undefined; }
  return { off: offC, tags: ['WF', 'WR'], zRoot: zR, plane: k, xMin: W2.xLE - 0.15 + Math.min(0, sw) - dx0, xMax: W2.xLE + W2.chord + 0.25 + Math.max(0, sw) - dx0, yMin, dx0, dy0 };
};
const cfg = cageCfg(0), cfg2 = (curDef.parts && curDef.parts.planes && curDef.parts.planes[1]) ? cageCfg(1) : null;
const f3 = v => v == null ? 'undef' : (+v).toFixed(3);
const cs = c => 'zRoot ' + f3(c.zRoot) + ' xMin ' + f3(c.xMin) + ' xMax ' + f3(c.xMax) + ' yMin ' + f3(c.yMin) + ' (plane ' + c.plane + ')';
console.log('snap.off ' + JSON.stringify(snap.off) + '\ncageCfg(0) ' + cs(cfg) + '\ncageCfg(1) ' + (cfg2 ? cs(cfg2) : 'none'));
// the spar nodes of each plane, in the snapshot frame
for (const k of [0, 1]) { const W = def.nodes.filter(n => (n.tag === 'WF' || n.tag === 'WR') && (n.plane || 0) === k); if (!W.length) continue;
  const ys = W.map(n => n.p[1] - cfg.dy0), xs = W.map(n => n.p[0] - cfg.dx0), zs = W.map(n => Math.abs(n.p[2]));
  console.log('spar nodes plane ' + k + ': ' + W.length + ', x ' + f3(Math.min(...xs)) + '..' + f3(Math.max(...xs)) + ' y ' + f3(Math.min(...ys)) + '..' + f3(Math.max(...ys)) + ' |z| ' + f3(Math.min(...zs)) + '..' + f3(Math.max(...zs))); }
const isPlane2 = name => !!(cfg2 && data.mats && data.mats[name] && data.mats[name].plane === 2);
console.log('mats with plane: ' + (Object.keys(snap.mats).filter(k => snap.mats[k].plane != null).map(k => k + '=' + snap.mats[k].plane).join(', ') || 'NONE'));
console.log('mats with ves (the tanks): ' + (Object.keys(snap.mats).filter(k => snap.mats[k].ves).join(', ') || 'NONE'));
const rng = (p, sel) => { const n = p.length / 3, a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; let c = 0; for (let i = 0; i < n; i++) { if (sel && !sel(i)) continue; c++; for (let j = 0; j < 3; j++) { const v = j === 2 ? Math.abs(p[i*3+j]) : p[i*3+j]; a[j] = Math.min(a[j], v); b[j] = Math.max(b[j], v); } } return c ? 'x ' + f3(a[0]) + '..' + f3(b[0]) + ' y ' + f3(a[1]) + '..' + f3(b[1]) + ' |z| ' + f3(a[2]) + '..' + f3(b[2]) : 'none'; };
const yCut = (cfg.yMin + (cfg2 ? cfg2.yMin : 0)) / 2 + 0.25;   // between the planes
console.log('\nper static-merge group (only those reaching |z| > 0.7): the cfg app.js gives it, bound; and split at y ' + f3(yCut) + ' (lower plane below):');
for (const k of Object.keys(snap.groups)) { const p = snap.groups[k].pos, nv = p.length / 3, m = snap.mats[k] || {}; let zm = 0; for (let i = 0; i < nv; i++) zm = Math.max(zm, Math.abs(p[i*3+2])); if (zm < 0.7) continue;
  const c = isPlane2(k) ? cfg2 : cfg, b = C.makeSkinBinding(p, nv, def, c), B = new Uint8Array(nv); for (const i of b.bound) B[i] = 1;
  const lo = i => p[i*3+1] < yCut, nlo = [...Array(nv).keys()].filter(lo).length, blo = [...Array(nv).keys()].filter(i => lo(i) && B[i]).length;
  const b2 = cfg2 ? C.makeSkinBinding(p, nv, def, cfg2) : null, B2 = new Uint8Array(nv); if (b2) for (const i of b2.bound) B2[i] = 1; const b2lo = [...Array(nv).keys()].filter(i => lo(i) && B2[i]).length;
  console.log('  ' + k + (m.ves ? ' [TANK ves ' + JSON.stringify(m.ves).slice(0, 40) + ']' : '') + (m.plane ? ' [plane ' + m.plane + ']' : '') + ' nv ' + nv + ' ' + rng(p) + ' -> cfg plane ' + c.plane + ', bound ' + b.bound.length + '/' + nv +
    ' | lower part (y<cut): ' + nlo + ' vertices ' + rng(p, lo) + ', bound ' + blo + ' (with cageCfg(1) it would be ' + b2lo + ')'); }
// the scene: the energy layer's vessels and the float layer, with their join kinds; and the wing2 materials' aeroPlane
const PH = require(path.join(T, '_pose_headless.js')); const objs = PH.collect(SC, SH.context().THREE);
console.log('\nGATE CLIP collect (with the energy layer): vessels / floats / wing2:');
const g = new Map(); for (const o of objs) { if (!/^(energy|float|wing2|wing)$/.test(o.layer || '') && !/edVessel|edTipFloat/.test(o.name || '')) continue; const mats = [].concat(o.mesh.material || []); const ap = mats.map(mm => mm && mm.userData && mm.userData.aeroPlane).filter(v => v != null);
  const key = (o.layer || '-') + ' | ' + o.kind + (o.surf ? ':' + o.surf : '') + ' | ' + (o.name || '(unnamed)').replace(/_\d+_/, '_i_') + ' | aeroPlane ' + (ap.length ? [...new Set(ap)].join('/') : 'none'); const e = g.get(key) || { n: 0, v: 0 }; e.n++; e.v += o.base.length / 3; g.set(key, e); }
for (const [k, e] of [...g].sort()) console.log('  ' + k + ' : ' + e.n + ' meshes, ' + e.v + ' vertices');
console.log('\nTHE TANK GROUPS (mats.ves) and the floats (vertices at |z| 2.5..2.8, below the lower wing):');
for (const k of Object.keys(snap.groups)) { const p = snap.groups[k].pos, nv = p.length / 3, m = snap.mats[k] || {}; if (!m.ves) continue;
  const c = isPlane2(k) ? cfg2 : cfg, b = C.makeSkinBinding(p, nv, def, c), b2 = cfg2 ? C.makeSkinBinding(p, nv, def, cfg2) : null;
  console.log('  ' + k + ' ves ' + JSON.stringify(m.ves).slice(0, 30) + ' nv ' + nv + ' ' + rng(p) + ' -> cfg plane ' + c.plane + ': bound ' + b.bound.length + '/' + nv + (b2 ? ' (cageCfg(1) would bind ' + b2.bound.length + ')' : '')); }
for (const k of ['cf2ead3', 'cf2ead3P2']) { const p = snap.groups[k] && snap.groups[k].pos; if (p) { const nv = p.length / 3, fl = i => Math.abs(p[i*3+2]) > 2.45 && Math.abs(p[i*3+2]) < 2.85 && p[i*3+1] < 0.2;
  const b = C.makeSkinBinding(p, nv, def, isPlane2(k) ? cfg2 : cfg), B = new Uint8Array(nv); for (const i of b.bound) B[i] = 1; const b2 = C.makeSkinBinding(p, nv, def, cfg2), B2 = new Uint8Array(nv); for (const i of b2.bound) B2[i] = 1;
  const ids = [...Array(nv).keys()].filter(fl);
  console.log('  floats in ' + k + ': ' + ids.length + ' vertices ' + rng(p, fl) + ', bound under the cfg app.js gives this group (' + (isPlane2(k) ? 'cageCfg(1)' : 'cageCfg(0)') + '): ' + ids.filter(i => B[i]).length + '; under cageCfg(1): ' + ids.filter(i => B2[i]).length); } }
