// [CLOUD] DEFORM deform-cg5 (A0 25 Dec): every sized card's balance, the map FORCED on every build (genSizeMapSet, the
// shakedown's corners included) vs unsized: as-drawn margin, the worst corner (its loading named) and the aft corner; and
// where each card's added mass sits (by class, its centroid x against the empty CG) - the PC-6 first (Planes' card answer)
const fs = require('fs'), path = require('path'), R = process.cwd();
const C = require(path.join(R, 'tools/flight_core.js')), LB = require(path.join(R, 'tools/_load_build.js'));
const src = fs.readFileSync(path.join(R, 'tools/size_cards.js'), 'utf8'), CARDS = eval(src.match(/const CARDS = (\[[\s\S]*?\]);/)[1]);
const p1 = x => x == null || !isFinite(x) ? '-' : (100 * x).toFixed(1);
const cls = b => b.seam === 'fitting' ? 'fittings' : b.cls === 'tail' ? 'tail' : /^(wing|strut|interplane|cabane|wire|bracing)$/.test(b.cls || '') ? 'wing' : 'fuselage';
const out = [];
for (const f of CARDS) {
  const spec = LB.loadBuild(path.join(R, f)).spec, Z = spec.sizing; if (!Z || !Z.map) continue;
  const side = m => { C.genSizeMapSet(m); try { const d = C.buildGen(JSON.parse(JSON.stringify(spec))), sh = C.genShakedown(d), E = sh.envelope || {};
    return { d, sm: sh.staticMargin, worst: E.staticMarginAft, worstAt: E.worst && E.worst.label, aftPct: E.aft && E.aft.cgPct, aftAt: E.aft && E.aft.label, cgX: sh.cgX }; } finally { C.genSizeMapSet(undefined); } };
  const own = (() => { const d = C.buildGen(JSON.parse(JSON.stringify(spec))), sh = C.genShakedown(d), E = sh.envelope || {}; return { applied: !!(d.parts.sizing && d.parts.sizing.applied), worst: E.staticMarginAft }; })();
  const u = side(null), z = side(Z.map);
  // the added mass by class and its centroid (x: the frame's long axis), against the unsized empty CG
  let M = 0, MX = 0; const byC = {};
  u.d.beams.forEach((b, i) => { const k = C.genSizeKey(b); if (!(Z.map[k] > 1)) return; const c = cls(b); byC[c] = byC[c] || { kg: 0, mx: 0 }; });
  for (let i = 0; i < u.d.nodes.length; i++) { const dm = z.d.nodes[i].m - u.d.nodes[i].m; if (Math.abs(dm) < 1e-9) continue; M += dm; MX += dm * z.d.nodes[i].p[0]; }
  let m0 = 0, x0 = 0; for (const n of u.d.nodes) { m0 += n.m; x0 += n.m * n.p[0]; } x0 /= m0;
  const r = { card: path.basename(f, '.json'), applied_own_path: own.applied, own_worst: p1(own.worst), sm: [p1(u.sm), p1(z.sm)], worst: [p1(u.worst), p1(z.worst)], worstAt: z.worstAt, aft: [p1(u.aftPct), p1(z.aftPct)], aftAt: z.aftAt,
    added: +M.toFixed(2), addedX_minus_cg: +(MX / (M || 1) - x0).toFixed(3), flag: (z.worst < 0 ? 'BELOW ZERO ' : '') + (u.worst - z.worst > 0.01 ? 'worse by ' + p1(u.worst - z.worst) + ' % ' : '') };
  out.push(r);
  console.log(r.card.padEnd(38), 'margin', r.sm.join(' -> '), '| worst', r.worst.join(' -> '), '(' + r.worstAt + ') | aft', r.aft.join(' -> '), '% MAC (' + r.aftAt + ') | added', r.added, 'kg at', r.addedX_minus_cg, 'm from the empty CG |', 'own path worst', r.own_worst, r.applied_own_path ? 'applied' : 'NOT APPLIED', '|', r.flag);
}
// the PC-6's map member by member: class, ends, r, the added kg and where
{ const f = CARDS.find(x => /pc6/.test(x)), spec = LB.loadBuild(path.join(R, f)).spec, Z = spec.sizing;
  C.genSizeMapSet(null); const d0 = C.buildGen(JSON.parse(JSON.stringify(spec))); C.genSizeMapSet(undefined);
  let m0 = 0, x0 = 0; for (const n of d0.nodes) { m0 += n.m; x0 += n.m * n.p[0]; } x0 /= m0;
  // (Planes 25 Dec: the case that sized each member and its certificate forces - Seaplanes' list says 516 of 517 PC-6
  //  members carry absurd tensions (> 1000 kN) on brutus-3: if a driver here is such a case, the map itself is suspect)
  const cert = C.genCertify(d0, {}), R0 = {}; for (const x of C.genSizeRatios(d0, cert)) R0[x.key] = x;
  let nAbs = 0; d0.beams.forEach((b, i) => { if (cert.Ft[i] > 1e6) nAbs++; });
  console.log('\nPC-6 certificate on this head: ' + nAbs + ' of ' + d0.beams.length + ' members with Ft > 1000 kN (Seaplanes: 516 of 517 on brutus-3 61886294b)');
  const rows = [];
  d0.beams.forEach(b => { const k = C.genSizeKey(b), r = Z.map[k]; if (!(r > 1)) return;
    const one = {}; one[k] = r; C.genSizeMapSet(one); const d1 = C.buildGen(JSON.parse(JSON.stringify(spec))); C.genSizeMapSet(undefined);
    let dm = 0, dmx = 0; for (let i = 0; i < d0.nodes.length; i++) { const q = d1.nodes[i].m - d0.nodes[i].m; dm += q; dmx += q * d0.nodes[i].p[0]; }
    const i = d0.beams.indexOf(b), q = R0[k];
    rows.push({ m: i, tags: (d0.nodes[b.a].tag || b.a) + '-' + (d0.nodes[b.b].tag || b.b), cls: cls(b), r: +r.toFixed(2), r0: q ? +q.r.toFixed(2) : null, by: q ? q.by : '(grown by a neighbour or its mirror)', FtkN: +(cert.Ft[i] / 1000).toFixed(1), FckN: +(cert.Fc[i] / 1000).toFixed(1), kg: +dm.toFixed(3), x: +(dm ? dmx / dm - x0 : 0).toFixed(2) }); });
  rows.sort((a, b) => b.kg * Math.abs(b.x) - a.kg * Math.abs(a.x));
  console.log('\nPC-6 map, by moment about the empty CG (x - cg, m; negative = aft if the frame\'s x runs forward):');
  for (const r of rows.slice(0, 60)) console.log('  m' + r.m, r.tags.padEnd(16), r.cls.padEnd(9), 'r ' + r.r, '(unsized ' + r.r0 + ' by ' + r.by + ')', 'Ft ' + r.FtkN + ' / Fc ' + r.FckN + ' kN' + (r.FtkN > 1000 ? ' ABSURD' : ''), '+' + r.kg + ' kg at', r.x);
  console.log('PC-6 map, the largest factors first:'); for (const r of rows.slice().sort((a, b) => b.r - a.r).slice(0, 12)) console.log('  m' + r.m, r.tags.padEnd(16), r.cls.padEnd(9), 'r ' + r.r, '(unsized ' + r.r0 + ' by ' + r.by + ')', 'Ft ' + r.FtkN + ' / Fc ' + r.FckN + ' kN', '+' + r.kg + ' kg at', r.x);
  const byCase = {}; for (const r of rows) { byCase[r.by] = byCase[r.by] || { n: 0, kg: 0 }; byCase[r.by].n++; byCase[r.by].kg += r.kg; }
  console.log('PC-6 map by the case that sized it: ' + Object.entries(byCase).sort((a, b) => b[1].kg - a[1].kg).map(([k, v]) => k + ' ' + v.n + ' members ' + v.kg.toFixed(2) + ' kg').join(' | '));
  fs.writeFileSync(path.join(process.env.O || '.', 'pc6_members.json'), JSON.stringify(rows, null, 1));
}
fs.writeFileSync(path.join(process.env.O || '.', 'cg5.json'), JSON.stringify(out, null, 1));
