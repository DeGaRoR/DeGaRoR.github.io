// deform-c172 (A0 25 Dec): the sized Cessna's bench breaks a wing member (alloy WF-WF, kink, 9.59 g) before its strut group
// (42.75 g). Why: the first member's own factor over its certified load (tension fu / 1.5 m Ft, compression fc0 / 1.5 m Fc)
// and the map's r on it; the first group's fittings' factors and r; the same bench unsized for the order before the map
const path = require('path'), R = path.join(__dirname, '..', '..', 'flyDiy');
const C = require(path.join(R, 'tools/flight_core.js')), LB = require(path.join(R, 'tools/_load_build.js'));
const f = process.argv[2] || 'builds/cessna172r_2026-11-08.json', raw = require(path.join(R, f)), Z = (raw.spec || raw).sizing || {}, spec = LB.loadBuild(path.join(R, f)).spec;
const m = C.GEN_CERT.m;
function run(map, lab) {
  C.genSizeMapSet(map); let def; try { def = C.buildGen(JSON.parse(JSON.stringify(spec))); } finally { C.genSizeMapSet(undefined); }
  const cert = C.genCertify(def, { world: null }), o = Object.assign({}, def, { params: Object.assign({}, def.params, { damage: true }), cert });
  const sim = C.makeSim(o, null); sim.reset(0);
  const fac = i => { const b = sim.beams[i]; return { t: cert.Ft[i] > 0 ? b.fu / (1.5 * m * cert.Ft[i]) : null, c: cert.Fc[i] > 0 && b.fc0 ? b.fc0 / (1.5 * m * cert.Fc[i]) : null }; };
  const tag = i => def.nodes[def.beams[i].a].tag + '-' + def.nodes[def.beams[i].b].tag, rOf = i => (Z.map || {})[C.genSizeKey(def.beams[i])] || 1;
  const desc = i => { const b = sim.beams[i], F = fac(i); return 'm' + i + ' ' + tag(i) + ' ' + b.cls + ' ' + b.mat + ' ' + (b.seam || 'member') + ' | factor tension ' + (F.t != null ? F.t.toFixed(3) : '-') + ', compression ' + (F.c != null ? F.c.toFixed(3) : '-') + ' | map r ' + rOf(i).toFixed(3) + (map ? '' : ' (not applied here)') + ' | Ft ' + (cert.Ft[i] / 1000).toFixed(2) + ' kN Fc ' + (cert.Fc[i] / 1000).toFixed(2) + ' kN fu ' + (b.fu / 1000).toFixed(2) + ' fc0 ' + ((b.fc0 || 0) / 1000).toFixed(2); };
  const rig = C.makeLoadTest(sim, o, { material: spec.fuselage && spec.fuselage.material, wingMaterial: C.genSurfKey(spec, 'wing', 0), surface: 'wing', ult: 60, rampS: 60 / 5.7 * 2 });
  let fb = null, nAtB = null, g0 = null, nAtG = null;
  for (let k = 0; k < 3600 && !rig.state.done; k++) { rig.step(1 / 60); const D = sim.damage(); if (!fb && D.firstBreak) { fb = D.firstBreak; nAtB = rig.state.n; } if (!g0 && D.groups.length) { g0 = D.groups[0]; nAtG = rig.state.n; } if (g0 && sim.t - g0.t > 0.5) break; }
  console.log('== ' + lab + ': first member at ' + (nAtB != null ? nAtB.toFixed(2) : '-') + ' g (' + (fb ? fb.how : '-') + '), first group ' + (g0 ? g0.key : 'none') + ' at ' + (nAtG != null ? nAtG.toFixed(2) : '-') + ' g');
  if (fb) console.log('   first member: ' + desc(fb.beam));
  const G = (def.parts.dmg.groups || []).find(x => g0 && x.key === g0.key);
  if (G) for (const i of G.t0) console.log('   group ' + G.key + ': ' + desc(i));
  // every fitting the certificate loads, its factor: the lowest five
  const fits = []; sim.beams.forEach((b, i) => { if (b.seam === 'fitting' && cert.Ft[i] > 0) fits.push([fac(i).t, i]); }); fits.sort((a, b) => a[0] - b[0]);
  console.log('   loaded fittings ' + fits.length + ', the lowest: ' + fits.slice(0, 5).map(([x, i]) => tag(i) + ' x' + x.toFixed(3)).join(', ') + '; the highest x' + (fits.length ? fits[fits.length - 1][0].toFixed(2) : '-'));
}
run(null, 'UNSIZED');
if (Z.map) run(undefined, 'SIZED (its map, ' + Object.keys(Z.map).length + ' members)');
