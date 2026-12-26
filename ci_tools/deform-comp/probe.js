// deform-sp probe (A0 25 Dec): every composite plane on the official list (a carbon or glass member) - the bench to
// destruction with the CERTIFICATE stamped, as DMGCERT flies it: the first break against its own ultimate (1.5 x the limit),
// unsized and, where the card carries a map, sized. Plus DMGCERT's own Super Petrel fixture (V4_1). One line each.
const fs = require('fs'), path = require('path'), R = process.env.PROBE_ROOT || path.join(__dirname, '..', '..', 'flyDiy');
const C = require(path.join(R, 'tools/flight_core.js')), LB = require(path.join(R, 'tools/_load_build.js'));
const O = JSON.parse(fs.readFileSync(path.join(R, 'builds/lists/official_planes.json'), 'utf8'));
const LS = JSON.parse(fs.readFileSync(path.join(R, 'builds/lists/plane_lists.json'), 'utf8')), byN = {}; for (const p of LS.planes) byN[p.n] = p;
const extra = (process.argv[2] || '').split(',').filter(Boolean), withMap = process.argv[3];   // (argv[3]: card=map.json - that card benched with the map too, before it is written in)
function bench(spec, map) {
  const SM = typeof C.genSizeMapSet === 'function' ? C.genSizeMapSet : () => {};   // (live master has no sizing: no map to set)
  SM(map); let def; try { def = C.buildGen(JSON.parse(JSON.stringify(spec))); } finally { SM(undefined); }
  const world = def.parts && (def.parts.floats || def.parts.hull) ? C.makeWorld() : null;
  const cert = C.genCertify(def, { world });
  const o = Object.assign({}, def, { params: Object.assign({}, def.params, { damage: true }), cert });
  const sim = C.makeSim(o, null); sim.reset(0);
  const rig = C.makeLoadTest(sim, o, { material: spec.fuselage && spec.fuselage.material, wingMaterial: C.genSurfKey(spec, 'wing', 0), surface: 'wing', ult: 60, rampS: 60 / 5.7 * 2 });
  let fb = null, nAtB = null, g0 = null, nAtG = null;
  for (let f = 0; f < 3600 && !rig.state.done; f++) { rig.step(1 / 60); const D = sim.damage();
    if (!fb && D.firstBreak) { fb = D.firstBreak; nAtB = rig.state.n; } if (!g0 && D.groups.length) { g0 = D.groups[0]; nAtG = rig.state.n; } if (g0 && sim.t - g0.t > 0.5) break; }
  const lim = (typeof C.genCertLim === 'function' && C.genCertLim(def)) || (typeof C.genCatNz === 'function' && C.genCatNz(def.spec)) || null, b = fb ? sim.beams[fb.beam] : null;
  return { lim, ult: lim ? 1.5 * lim : null, nAtB, nAtG, fb: fb ? (b.cls + ' ' + b.mat + ' ' + (fb.seam || 'member') + ' ' + fb.how + ' ' + def.nodes[b.a].tag + '-' + def.nodes[b.b].tag) : 'none', g0: g0 ? g0.key : 'none', sized: !!(def.parts.sizing && def.parts.sizing.applied) };
}
const line = (nm, r) => nm + ' | ' + (r.sized ? 'SIZED  ' : 'unsized') + ' | first break ' + (r.nAtB != null ? r.nAtB.toFixed(2) : '-') + ' g vs ultimate ' + (r.ult ? r.ult.toFixed(2) : '-') + (r.nAtB != null && r.ult ? ' (' + (r.nAtB >= r.ult ? 'holds, +' : 'UNDER, ') + (100 * (r.nAtB / r.ult - 1)).toFixed(1) + ' %)' : '') + ' | ' + r.fb + ' | first group ' + r.g0 + (r.nAtG != null ? ' at ' + r.nAtG.toFixed(2) + ' g' : '');
const files = [];
for (const row of O.rows) { const p = byN[row]; if (p && p.file && fs.existsSync(path.join(R, p.file))) files.push([String(row).padStart(3) + ' ' + String(p.name).slice(0, 22).padEnd(22), p.file]); }
if (withMap && !extra.length) files.splice(0, files.length, ...files.filter(x => x[1] === withMap.split('=')[0]));   // (the map run: that card alone)
for (const f of extra) files.push(['  - ' + path.basename(f).slice(0, 22).padEnd(22), f]);
for (const [nm, f] of files) {
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(R, f), 'utf8')), spec = LB.loadBuild(path.join(R, f)).spec;
    const d = C.buildGen(JSON.parse(JSON.stringify(spec))), mats = new Set(d.beams.map(b => b.mat));
    if (!mats.has('carbon') && !mats.has('glass')) continue;
    const Z = (raw.spec || raw).sizing, t0 = Date.now();
    console.log(line(nm + ' [' + [...mats].filter(m => m === 'carbon' || m === 'glass').join('+') + ']', bench(spec, null)));
    if (Z && Z.map) console.log(line(nm + ' [its map]', bench(spec, undefined)));
    if (withMap && withMap.split('=')[0] === f) { const W = JSON.parse(fs.readFileSync(withMap.split('=')[1], 'utf8')); console.log(line(nm + ' [the NEW cut' + (W.map ? ', ' + Object.keys(W.map).length + ' members +' + W.kg.total + ' kg' : ': HELD') + ']', W.map ? bench(spec, W.map) : { sized: false, nAtB: null })); }
    console.error(nm + ' ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s');
  } catch (e) { console.log(nm + ' ERR ' + e.message.slice(0, 160)); }
}
