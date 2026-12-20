// ENGUNITS E1m: THE LAZAIR'S MOUNT OVER THE FLOWN FRAME'S SPAR - node lazair.js <out dir>: its build with the spar mount on, and the page
// probe that looks inside the covering and marks, where the FLIGHT MODEL has them, the front spar's nodes and the line
// between them (red) and the drawn bolts (yellow). The frame is built here from the spec the game's load chain gives
const fs = require('fs'), path = require('path'), R = path.resolve(__dirname, '../../flyDiy'), OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true });
const pr = path.join(OUT, 'mounts_probe.js'); fs.writeFileSync(pr, 'var E=window.CAGE_ENG;return {mounts:E.mounts||[],units:E.units.map(function(u){return {at:u.at}})};');
process.env.FLYDIY_JOIN_PROBE = path.resolve(pr);
const LB = require(R + '/tools/_load_build.js'), C = require(R + '/tools/flight_core.js');
const j = JSON.parse(fs.readFileSync(R + '/builds/player/lazair_2026-12-04.json', 'utf8')), sp = j.spec || j;
fs.writeFileSync(path.join(OUT, 'lazair_today.json'), JSON.stringify(j));
sp.cage = Object.assign({}, sp.cage, { engSparMount: 1 }); fs.writeFileSync(path.join(OUT, 'lazair_spar.json'), JSON.stringify(j));
const B = LB.loadBuild(j), def = C.buildGen(B.spec), e = B.spec.engines[0], at = B.probe.units[0].at;
const toLayer = p => [p[2], p[1] - e.y + at[1], e.x + at[2] - p[0]];
const side = s => def.nodes.filter(n => (n.tag || '') === 'WF' && s * n.p[2] > 0).map(n => toLayer(n.p)).sort((a, b) => Math.abs(a[0]) - Math.abs(b[0]));
const M = { spar: [side(1), side(-1)], bolts: B.probe.mounts.filter(m => m.role === 'leg').map(m => m.b) };
if (!M.spar[0].length || M.bolts.length !== 8) throw new Error('spar nodes ' + M.spar.map(s => s.length) + ', bolts ' + M.bolts.length);
console.log(JSON.stringify(M));
fs.writeFileSync(path.join(OUT, 'lazair_mark.js'), `(async () => { const M = ${JSON.stringify(M)};
  const c = document.getElementById('xray'); if (c && !c.checked) { c.checked = true; c.dispatchEvent(new Event('change')); }
  await new Promise(r => setTimeout(r, 15000));
  let g = null; window.CAGE_UI_SCENE.traverse(o => { if (!g && o.name === 'cageLayer:eng') g = o; }); if (!g) return { err: 'no engine layer' };
  const G = new THREE.Group(); G.name = 'e1mMarks';
  const mat = k => new THREE.MeshBasicMaterial({ color: k, depthTest: false, depthWrite: false, transparent: true, toneMapped: false });
  const ball = (p, r, k) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), mat(k)); m.position.fromArray(p); m.renderOrder = 999; G.add(m); };
  const line = (a, b, r, k) => { const A = new THREE.Vector3().fromArray(a), B = new THREE.Vector3().fromArray(b), d = B.clone().sub(A), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 8), mat(k));
    m.position.copy(A).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); m.renderOrder = 998; G.add(m); };
  for (const s of M.spar) { for (const p of s) ball(p, 0.014, 0xff2020); for (let i = 0; i + 1 < s.length; i++) line(s[i], s[i + 1], 0.004, 0xff2020); }
  for (const p of M.bolts) ball(p, 0.008, 0xffd000);
  g.parent.add(G); return { xray: !!(window.CAGE_VIEW && CAGE_VIEW.xray), marks: G.children.length, mounts: (window.CAGE_ENG && CAGE_ENG.mounts || []).length }; })()`);
