// [CLOUD] DEFORM eqvstep.js <listN> <raw|cert> <stand|tilt|crash> <out.jsonl>: ONE eqv2 row flown frame by frame (FLYDIY_CORE picks the core); every frame its
// yields, breaks and the sha1 of p and v - stepcmp.js then names the first differing frame against the first break (REDS 28 Dec).
// with the certificate: (stand) parked 240 frames; (tilt) rolled 4 deg (one wheel low) with brake on and 60 % throttle,
// 240 frames - power ends the grace at once; (crash) 25 m/s along the strip and 6 m/s down, 300 frames. Prints one JSON
// line per plane and mode: yields, breaks, the broken members, a sha1 of p and v. Run from flyDiy/ on each build.
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = process.cwd(), T = path.join(ROOT, 'tools');
const L = require(path.join(T, '_treecrash_lib.js')), SH = require(path.join(T, '_shard.js')), LB = require(path.join(T, '_load_build.js'));
const C = L.core();
const PLAYER = ['reproduction', 'story', 'original', 'wip'];
const LISTS = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/plane_lists.json'), 'utf8')).planes;
const seen = new Set();
const PLANES = LISTS.filter(p => PLAYER.includes(p.list) && !p.rides && p.file && fs.existsSync(path.join(ROOT, p.file)) && !seen.has(p.file) && seen.add(p.file));
const out = s => process.stdout.write(JSON.stringify(s) + '\n');
function place(d) {
  let W, strip, sim;
  if (d.parts && d.parts.floats) { W = C.makeWorld(); strip = W.aerodromes.find(a => a.id === 'SEA'); sim = C.makeSim(d, W); sim.reset(0); C.placeAtAerodrome(sim, strip); }
  else { const F = L.flatWorld(0); W = F.W; strip = Object.assign({}, F.strip, { elev: 0, spawnElev: 0 }); sim = C.makeSim(d, W); sim.reset(0); C.placeAtAerodrome(sim, strip); }
  return { sim, strip };
}
const h = sim => crypto.createHash('sha1').update(Buffer.from(new Float64Array(sim.p).buffer)).update(Buffer.from(new Float64Array(sim.v).buffer)).digest('hex').slice(0, 16);
const tag = (d, sim, i) => (d.nodes[sim.beams[i].a].tag || sim.beams[i].a) + '-' + (d.nodes[sim.beams[i].b].tag || sim.beams[i].b);
function run(d0, cert, mode) {
  const d = Object.assign({}, d0, { params: Object.assign({}, d0.params, { damage: true }) }); d.cert = cert;
  const { sim, strip } = place(d);
  let N = 240;
  if (mode === 'tilt') {
    let cx = 0, cy = 0, cz = 0; for (let i = 0; i < sim.n; i++) { cx += sim.p[i*3]; cy += sim.p[i*3+1]; cz += sim.p[i*3+2]; } cx /= sim.n; cy /= sim.n; cz /= sim.n;
    const ax = Math.cos(strip.hdg || 0), az = Math.sin(strip.hdg || 0), a = 4 * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    let y0 = 1e9, y1 = 1e9; for (let i = 0; i < sim.n; i++) y0 = Math.min(y0, sim.p[i*3+1]);
    for (let i = 0; i < sim.n; i++) { const x = sim.p[i*3] - cx, y = sim.p[i*3+1] - cy, z = sim.p[i*3+2] - cz;
      // Rodrigues about the horizontal axis (ax, 0, az)
      const dot = x * ax + z * az, kx = 0 * z - az * y, ky = az * x - ax * z, kz = ax * y - 0 * x;
      sim.p[i*3] = cx + x * c + kx * s + ax * dot * (1 - c); sim.p[i*3+1] = cy + y * c + ky * s; sim.p[i*3+2] = cz + z * c + kz * s + az * dot * (1 - c); }
    for (let i = 0; i < sim.n; i++) y1 = Math.min(y1, sim.p[i*3+1]);
    for (let i = 0; i < sim.n; i++) sim.p[i*3+1] += y0 - y1;   // (the low wheel where the level one stood, the other up)
    sim.ctl.brake = 1; sim.ctl.thr = 0.6;
  }
  if (mode === 'crash') { N = 300; const fx = Math.cos(strip.hdg || 0), fz = Math.sin(strip.hdg || 0); for (let i = 0; i < sim.n; i++) { sim.p[i*3+1] += 1.0; sim.v[i*3] = 25 * fx; sim.v[i*3+1] = -6; sim.v[i*3+2] = 25 * fz; } }
  const REC = [], H = () => crypto.createHash('sha1').update(Buffer.from(new Float64Array(sim.p).buffer)).update(Buffer.from(new Float64Array(sim.v).buffer)).digest('hex').slice(0, 16);
  const rec = f => { const D = sim.damage(); REC.push({ f, y: D.yields, b: D.breaks, cl: (D.cl || []).length, h: H() }); };
  for (let f = 0; f < N; f++) { sim.step(1 / 60); rec(f); }
  if (mode === 'crash') { sim.ctl.thr = 0; for (let f = N; f < N + 300; f++) { sim.step(1 / 60); rec(f); } }
  return REC;
  let x = {};
  if (mode === 'crash') { const a0 = sim.damage().armedN || 0; sim.ctl.thr = 0; let a1 = 0, lastA = -1, prev = a0;
    for (let f = 0; f < 300; f++) { sim.step(1 / 60); const an = sim.damage().armedN || 0; if (an > prev) lastA = f; if (f >= 180 && an > prev) a1++; prev = an; }
    const D2 = sim.damage(), cg = sim.cgPos(); let vm = 0; for (let i = 0; i < sim.n; i++) vm = Math.max(vm, Math.hypot(sim.v[i*3], sim.v[i*3+1], sim.v[i*3+2]));
    x = { gr: (D2.groups || []).map(g => typeof g === 'object' ? (g.key || g.tag || g.grp || JSON.stringify(g).slice(0, 30)) : g).slice(0, 30), cl: (D2.cl || []).map(c => c.tag + ':' + c.cut), occ: D2.occ ? JSON.stringify(D2.occ).slice(0, 160) : null,
      cg: Array.from(cg).map(v => +v.toFixed(2)), vmax: +vm.toFixed(3), sunk: D2.sunk || null, crashed: !!D2.crashed, reason: D2.reason || null, armRest: (D2.armedN || 0) - a0, armLast2s: a1, lastArmF: lastA }; }
  const D = sim.damage(), br = [];
  for (let i = 0; i < sim.beams.length; i++) if (sim.beams[i].broken) br.push(tag(d, sim, i));
  return { y: D.yields, b: D.breaks, br: br.length > 40 ? br.slice(0, 40).concat(['+' + (br.length - 40)]) : br, h: h(sim), fin: L.finite(sim), ...x };
}
const [wantN, wantC, wantM, outF] = process.argv.slice(2);
const P = PLANES.find(p => String(p.n) === String(wantN));
if (!P) { console.log('no plane ' + wantN); process.exit(2); }
const d0 = C.buildGen(LB.loadBuild(path.join(ROOT, P.file)).spec);
const cert = wantC === 'cert' ? C.genCertify(d0, { world: d0.parts && d0.parts.floats ? C.makeWorld() : null }) : null;
const R = run(d0, cert, wantM);
fs.writeFileSync(outF, R.map(r => JSON.stringify(r)).join('\n') + '\n');
console.log('STEP ' + P.file + ' ' + wantC + ' ' + wantM + ' frames ' + R.length + ' last b ' + R[R.length - 1].b);
