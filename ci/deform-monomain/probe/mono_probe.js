// node ls4b.js <build file> [label]  (from a master worktree's flyDiy/): cageCfg(0), the wing's vertex ranges at |z| 1,3,5,7, and
// per group / part: vertices, how many makeSkinBinding binds, bound vs unbound by chord fraction at those stations
const path = require('path'), T = path.join(process.cwd(), 'tools');
const WL = require(path.join(T, '_dmg_wall_lib.js')), C = require(path.join(T, 'flight_core.js'));
const file = process.argv[2], label = process.argv[3] || file;
const errs = []; const ce = console.error; console.error = (...a) => errs.push(a.map(String).join(' ').split('\n')[0]);
const r = WL.snapshotOf(file); console.error = ce;
const snap = r.snap, def = r.def, curDef = def, data = snap;
const cageCfg = (kPl) => { const k = kPl | 0;
  const PLk = k && curDef.parts && curDef.parts.planes ? curDef.parts.planes[k] : null;
  const W2 = k ? (curDef.spec && curDef.spec.wings && curDef.spec.wings[k]) : (curDef.spec && curDef.spec.wing);
  const zR = ((PLk ? PLk.zRoot : (curDef.parts && curDef.parts.zRoot)) || 0.5) + 0.06;
  const offC = [(data.off && data.off[0]) || 0, (data.off && data.off[1]) || 0, 0];
  if (!W2 || W2.xLE == null) return { off: offC, tags: ['WF', 'WR'], zRoot: zR, xMax: 1.5, plane: k };
  const cg0b = C.defCG(curDef); const dx0 = cg0b[0] + offC[0], dy0 = cg0b[1] + offC[1];
  const sw = Math.max(Math.abs(+W2.tipX || 0), Math.abs(+W2.crankX || 0), Math.abs(Math.tan((W2.sweep || 0) * Math.PI / 180) * W2.span * 0.5)) * ((+W2.tipX || 0) < 0 || (W2.sweep || 0) < 0 ? -1 : 1);
  let yMin; try { const F = (PLk ? PLk.wf : curDef.parts.wf).R.F; yMin = Math.min(curDef.nodes[F[0]].p[1], def.nodes[F[F.length - 1]].p[1]) - 0.30 - dy0; } catch (e) { yMin = undefined; }
  return { off: offC, tags: ['WF', 'WR'], zRoot: zR, plane: k, xMin: W2.xLE - 0.15 + Math.min(0, sw) - dx0, xMax: W2.xLE + W2.chord + 0.25 + Math.max(0, sw) - dx0, yMin,
    _: { dx0: +dx0.toFixed(3), dy0: +dy0.toFixed(3), xLE: W2.xLE, chord: W2.chord, sw, tipX: W2.tipX, span: W2.span, cg0: C.defCG(curDef).map(v => +v.toFixed(3)) } };
};
const cfg = cageCfg(0), f3 = v => v == null ? 'undef' : (+v).toFixed(3);
console.log('### ' + label + '  (' + file + ')');
if (errs.length) console.log('  (the snapshot logged: ' + errs[0] + ')');
console.log('  cageCfg(0): off [' + cfg.off.map(f3) + '], zRoot ' + f3(cfg.zRoot) + ', xMin ' + f3(cfg.xMin) + ', xMax ' + f3(cfg.xMax) + ', yMin ' + f3(cfg.yMin) + '   (design: ' + JSON.stringify(cfg._) + '; snap.off ' + JSON.stringify(snap.off) + ')');
// the meshes: groups (the static merge) + parts' groups
const meshes = [];
for (const k of Object.keys(snap.groups)) meshes.push({ name: k, kind: 'static merge (data.groups)', pos: snap.groups[k].pos, mat: snap.mats[k] || {} });
for (const p of snap.parts || []) for (const k of Object.keys(p.groups || {})) { const g = p.groups[k].pos; if (!g) continue; const pv = p.pivot || [0, 0, 0], d = new Float32Array(g.length);
  for (let i = 0; i < g.length; i += 3) { d[i] = g[i] + pv[0]; d[i+1] = g[i+1] + pv[1]; d[i+2] = g[i+2] + pv[2]; }
  meshes.push({ name: (p.name || p.kind || '?') + '/' + k, kind: 'part ' + (p.kind || '?') + (p.surf ? ' surf=' + p.surf : ''), pos: d, mat: {}, part: p }); }
const HS = ((def.spec && def.spec.wing && def.spec.wing.span) || 14) / 2; const ST = [0.25, 0.45, 0.65, 0.85].map(f => +(f * HS).toFixed(2)), BAND = 0.1;   // (monomain: 25/45/65/85 % of the half span, clear of the stab)
{ const W = def.nodes.map((n, i) => [n, i]).filter(([n]) => (n.tag === 'WF' || n.tag === 'WR') && (n.plane || 0) === 0);
  const dx0 = cfg._ ? cfg._.dx0 : 0, dy0 = cfg._ ? cfg._.dy0 : 0, byz = {};
  for (const [n] of W) { const k = Math.abs(n.p[2]).toFixed(2); (byz[k] = byz[k] || []).push(n); }
  console.log('  the spar nodes (WF, WR; plane 0) by |z| station, design x - dx0 and y - dy0 (the snapshot-local frame cageCfg uses): ' + Object.keys(byz).map(Number).sort((a, b) => a - b).map(z => z.toFixed(2) + ' [' + byz[z.toFixed(2)].map(n => n.tag + ' x ' + (n.p[0] - dx0).toFixed(2) + ' y ' + (n.p[1] - dy0).toFixed(2)).join(', ') + ']').join('; ')); }
// the wing at each station: LE / TE from every vertex of the static merge and the wing parts in the band that lies in the wing's x and y reach
const inWingXY = (x, y) => true;
const WM = () => meshes.filter(m => m.kind.startsWith('static') || /surf=(ail|flap|brk)/.test(m.kind));
const ringsZ = new Set(); for (const m of WM()) { const p = m.pos; for (let i = 0; i < p.length / 3; i++) if (Math.abs(p[i*3+2]) > cfg.zRoot + 0.3) ringsZ.add(+Math.abs(p[i*3+2]).toFixed(2)); }
const RZ = [...ringsZ].sort((a, b) => a - b);
const spanAt = z => { let a = 1e9, b = -1e9; for (const m of WM()) { const p = m.pos; for (let i = 0; i < p.length / 3; i++) { if (Math.abs(Math.abs(p[i*3+2]) - z) > 0.03) continue; a = Math.min(a, p[i*3]); b = Math.max(b, p[i*3]); } } return b - a; };
// the station: of the vertex rings within 0.6 m, the one with the widest chord (the skin's own ring, not a fitting's)
const pick = want => { const near = RZ.filter(z => Math.abs(z - want) <= 0.6); if (!near.length) return null; let best = null, bs = -1; for (const z of near) { const sp = spanAt(z); if (sp > bs + 1e-6) { bs = sp; best = z; } } return best; };
const sta0 = ST.map(want => { const z = pick(want); return { want, z }; });
const sta = sta0.map(({ want, z: z0 }) => { const z = z0 == null ? want : z0; let xa = 1e9, xb = -1e9, ya = 1e9, yb = -1e9, n = 0;
  for (const m of WM()) { const p = m.pos; if (!p) continue; for (let i = 0; i < p.length / 3; i++) { const az = Math.abs(p[i*3+2]); if (Math.abs(az - z) > 0.03) continue; const x = p[i*3], y = p[i*3+1]; if (!inWingXY(x, y)) continue; n++; if (x < xa) xa = x; if (x > xb) xb = x; if (y < ya) ya = y; if (y > yb) yb = y; } }
  return { want, z, xa, xb, ya, yb, n: z0 == null ? 0 : n }; });
console.log('  the wing at |z| = ' + ST.join(', ') + ' m (25/45/65/85 % of the half span): the widest-chord vertex ring within 0.6 m (+-0.03 m) of the static merge and the wing control surfaces (parts surf_ail/flap/brk at their pivots; legs, struts and links left out of the LE/TE):');
for (const s of sta) console.log('    |z| ' + s.want + (s.n ? ' (ring at ' + s.z + ')' : '') + ': ' + (s.n ? 'x ' + f3(s.xa) + ' .. ' + f3(s.xb) + ', y ' + f3(s.ya) + ' .. ' + f3(s.yb) + '  (' + s.n + ' vertices)' : 'no vertex (no ring within 0.6 m)'));
console.log('  per mesh: vertices, bound by makeSkinBinding(cageCfg(0)); then at each station bound/total by chord fraction 0-.25 .25-.5 .5-.75 .75-1 (from the station LE/TE above)');
let tb = 0, tn = 0;
for (const m of meshes) { const p = m.pos; if (!p) continue; const nv = p.length / 3;
  let b; try { b = C.makeSkinBinding(p, nv, def, cfg); } catch (e) { console.log('    ' + m.name + ': binding threw ' + e.message); continue; }
  const isB = new Uint8Array(nv); for (const i of b.bound) isB[i] = 1;
  // only meshes with vertices at the stations or any bound vertex are listed
  const rows = []; let any = false;
  for (const s of sta) { if (!s.n) { rows.push('-'); continue; } const h = [[0,0],[0,0],[0,0],[0,0]]; let has = 0;
    for (let i = 0; i < nv; i++) { const az = Math.abs(p[i*3+2]); if (Math.abs(az - s.z) > 0.03) continue; const x = p[i*3], y = p[i*3+1]; if (!inWingXY(x, y)) continue; has++;
      const fr = Math.min(0.9999, Math.max(0, (x - s.xa) / Math.max(1e-6, s.xb - s.xa))); const q = Math.floor(fr * 4); h[q][1]++; if (isB[i]) h[q][0]++; }
    if (has) any = true; rows.push(has ? h.map(([a, c]) => a + '/' + c).join(' ') : '-'); }
  if (!any && !b.bound.length) continue;
  tb += b.bound.length; tn += nv;
  console.log('    ' + m.name + ' [' + m.kind + (m.mat.sec ? ', sec ' + m.mat.sec : '') + ']: ' + nv + ' vertices, ' + b.bound.length + ' bound | ' + ST.map((z, k) => '|z|' + z + ': ' + rows[k]).join(' | '));
}
console.log('  (the control surfaces, parts surf_*, take their own binding in app.js (~4885) with this same cfg - shown as the part rows above)');
// ---- deform-monomain additions: the wing's total bound share per chord quarter per station; THE PLACEMENT (snapshot frame:
// a lattice node sits at design p - (cg0 + off), the frame cageCfg uses)
{ const tot = sta.map(() => [[0,0],[0,0],[0,0],[0,0]]);
  for (const m of WM()) { const p = m.pos, nv = p.length / 3; const c = (m.part && /2$/.test(m.part.surf || '')) ? cfg : cfg; let b; try { b = C.makeSkinBinding(p, nv, def, c); } catch (e) { continue; }
    const isB = new Uint8Array(nv); for (const i of b.bound) isB[i] = 1;
    sta.forEach((s, k) => { if (!s.n) return; for (let i = 0; i < nv; i++) { if (Math.abs(Math.abs(p[i*3+2]) - s.z) > 0.03) continue; const fr = Math.min(0.9999, Math.max(0, (p[i*3] - s.xa) / Math.max(1e-6, s.xb - s.xa))); const q = Math.floor(fr * 4); tot[k][q][1]++; if (isB[i]) tot[k][q][0]++; } }); }
  console.log('  WING TOTAL (static merge + wing surfaces) bound share per chord quarter LE->TE: ' + sta.map((s, k) => '|z|' + s.want + ': ' + (s.n ? tot[k].map(([a, c]) => c ? Math.round(100 * a / c) + '%' : '-').join(' ') : '-')).join(' | ')); }
{ const cg0 = C.defCG(def), off = [cfg.off[0], cfg.off[1]], L = i => { const n = def.nodes[i]; return [n.p[0] - cg0[0] - off[0], n.p[1] - cg0[1] - off[1], n.p[2]]; };
  const v3 = a => '[' + a.map(f3).join(', ') + ']', dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  console.log('  PLACEMENT (snapshot frame, at rest; lattice node = design p - (cg0 + off), cg0 ' + v3(cg0) + ', off ' + v3(off) + '):');
  const mains = def.refs.mains || [], tw = def.refs.tw;
  const wheelParts = (snap.parts || []).filter(pt => /^(mains|tw|wheel|main)/i.test(pt.kind || ''));
  for (const pt of wheelParts) { const pv = pt.pivot || [0, 0, 0];
    const isTw = /^tw/i.test(pt.kind), cands = isTw ? (tw != null ? [tw] : []) : mains;
    let best = null; for (const i of cands) { const d = dist(pv, L(i)); if (!best || d < best.d) best = { i, d }; }
    console.log('    drawn ' + pt.kind + ' axle (part pivot) ' + v3(pv) + (best ? ' vs lattice ' + (isTw ? 'refs.tw ' : 'main ') + best.i + ' (' + (def.nodes[best.i].tag || '') + ') ' + v3(L(best.i)) + ' -> off by ' + v3([pv[0] - L(best.i)[0], pv[1] - L(best.i)[1], pv[2] - L(best.i)[2]]) + ' |d| ' + f3(best.d) : ' (no lattice node of that kind)')); }
  if (!wheelParts.length) console.log('    no wheel part in snap.parts (kinds: ' + [...new Set((snap.parts || []).map(p => p.kind))].join(',') + ')');
  const W = def.nodes.map((n, i) => [n, i]).filter(([n]) => (n.tag === 'WF' || n.tag === 'WR') && (n.plane || 0) === 0);
  const spar = t => W.filter(([n]) => n.tag === t && n.p[2] > 0).map(([n, i]) => ({ i, z: n.p[2], q: L(i) })).sort((a, b) => a.z - b.z);
  const at = (S, z) => { if (!S.length) return null; let a = S[0], b = S[S.length - 1]; for (let k = 0; k + 1 < S.length; k++) if (S[k].z <= z && S[k + 1].z >= z) { a = S[k]; b = S[k + 1]; break; } const t = b.z > a.z ? Math.max(0, Math.min(1, (z - a.z) / (b.z - a.z))) : 0; return { x: a.q[0] + t * (b.q[0] - a.q[0]), y: a.q[1] + t * (b.q[1] - a.q[1]), a: a.i, b: b.i, ext: z < S[0].z || z > S[S.length - 1].z }; };
  const SF = spar('WF'), SR = spar('WR');
  for (const s of [sta[1], sta[3]].filter(s => s && s.n)) { const F = at(SF, s.z), R = at(SR, s.z); if (!F || !R) continue; const ch = s.xb - s.xa;
    console.log('    wing at |z| ' + s.z + ': drawn LE x ' + f3(s.xa) + ' TE x ' + f3(s.xb) + ' (chord ' + f3(ch) + ', y ' + f3(s.ya) + '..' + f3(s.yb) + '); lattice WF (between ' + F.a + '-' + F.b + (F.ext ? ', OUTSIDE its span' : '') + ') x ' + f3(F.x) + ' y ' + f3(F.y) + ' = ' + Math.round(100 * (F.x - s.xa) / ch) + '% chord; WR (' + R.a + '-' + R.b + ') x ' + f3(R.x) + ' y ' + f3(R.y) + ' = ' + Math.round(100 * (R.x - s.xa) / ch) + '% chord' + ((F.x < s.xa || R.x > s.xb) ? '  <- A SPAR OUTSIDE THE DRAWN CHORD' : '')); } }
