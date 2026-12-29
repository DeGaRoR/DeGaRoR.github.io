// surf_traj.js <FD> <scenario> <out.json>   (env FLYDIY_GROUND_RASTER=1)   [surfid-4: + the soil modes, the ground pass's counts]
// SURF-COST proof: one flight, every frame's state (node positions + velocities, Float64 bytes) chained into a SHA-1, with a
// checkpoint every 60 frames (to name the first frame two cores part) and the ms of ap.update + sim.step per frame.
// Scenarios (jolene + the premises fixture, the page's raster):
//   home:<card>    HOME's stand: 900 frames parked (the parked start), the pilot's departure and circuit back to HOME,
//                  landing, roll-out and the taxi in (cap 30 000 frames)
//   shed:<card>    parked in the shed (the site's hangar spot), 1800 frames, brakes on
//   dep:<id>:<card> a departure from aerodrome <id>'s stand to the end of the crosswind leg
//   off:<card>     a touch-down OFF the strip: 3 m up, 16 m/s, over the grass beside HOME, 1200 frames, throttle idle
//   float:<card>   on the water at the first water aerodrome (its centre, surfid-5), throttle 0.45 down its lane, 3000 frames
//   burst:<card>   surfid-4's 'float': placed at the world's origin, under the forest floor - the airframe bursts (a crash case)
// SOIL MODES (surfid-4, A0 28 Dec: 'a flight where the soil changes under the plane'), a suffix on the kind:
//   home+soil:<card>  the HOME flight with the dev override world.setGround cycling dry, firm, soft, firm every 240 frames
//                     from frame 300 (the real path: soilNow -> GROUND_WX.state(code).wear, as rain / a thaw moves it)
//   home+wear:<card>  the HOME flight with the worn-relief scales held to a new value EVERY frame (world.setWearScales)
// out.gnd = per window the ground pass's nodes read / let go a frame (INFO: the ceiling's skip), out.mut = the core's marker
const path = require('path'), fs = require('fs'), crypto = require('crypto'), { performance } = require('perf_hooks');
const [FDa, SC, OUT] = process.argv.slice(2), FD = path.resolve(FDa), T = path.join(FD, 'tools');
const C = require(path.join(T, '_treecrash_lib.js')).core();
const { loadBuild } = require(path.join(T, '_load_build.js')), IN = require(path.join(T, 'island_node.js'));
const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
const parts = SC.split(':'), kind = parts[0].split('+')[0], soil = parts[0].split('+')[1] || null, card = parts[parts.length - 1];
// (surfid-4c: SURF_GMTIME=1 times every world.groundMaxRect call - its .of kept, so the solver still takes it)
const GMT = { n: 0, ms: 0, area: 0 };
if (process.env.SURF_GMTIME === '1' && W.groundMaxRect) { const g0 = W.groundMaxRect, g = function (ax, az, bx, bz) { const t = performance.now(); const r = g0(ax, az, bx, bz); GMT.ms += performance.now() - t; GMT.n++; GMT.area += (bx - ax) * (bz - az); return r; }; g.of = g0.of; W.groundMaxRect = g; }
const def = C.buildGen(C.genMigrateSpec(loadBuild(path.join(FD, card)).spec));
const sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
const out = { scenario: SC, core: process.env.FLYDIY_CORE || 'tools/flight_core.js', frames: 0, ck: [], ms: {}, phases: [], err: null };
const H = crypto.createHash('sha1');
const feed = () => { H.update(Buffer.from(new Float64Array(sim.p).buffer)); if (sim.v) H.update(Buffer.from(new Float64Array(sim.v).buffer)); };
const gOf = {};
const msOf = {}; const addMs = (w, ms) => { (msOf[w] || (msOf[w] = [])).push(ms); };
let ap = null;
try {
  const aOf = id => W.aerodromes.find(a => a.id === id);
  let N = 0, win = () => 'run', stop = () => false;
  if (kind === 'home' || kind === 'dep') {
    const id = kind === 'home' ? 'HOME' : parts[1], a = aOf(id), site = C.siteOf(id);
    if (!a) throw new Error('no aerodrome ' + id); if (!site || !site.stand) throw new Error('no stand at ' + id);
    C.placeAtStand(sim, a, site.stand);
    N = kind === 'home' ? 30900 : 20900; let airSeen = false, prev = null;
    win = k => k < 900 ? 'parked' : String(ap.phase);
    stop = k => { const ph = ap ? String(ap.phase) : ''; if (/^(CLIMB|CROSSWIND|DOWNWIND)/.test(ph)) airSeen = true;
      if (kind === 'dep' && airSeen && /CROSSWIND/.test(prev || '') && !/CROSSWIND/.test(ph)) return true;
      if (kind === 'home' && airSeen && /^(PARKED|DONE|SHUTDOWN|STAND)$/.test(ph)) return true; prev = ph; return false; };
    out.start = Array.from(sim.cgPos());
    var hook = k => { if (k === 900) { ap = C.makePilot(sim, def, W, { style: 'normal' }); ap.setRoute(a, a); ap.departFrom(a, a, site); } };
  } else if (kind === 'shed') {
    const a = aOf('HOME'), site = C.siteOf('HOME'), hg = site.hangar; C.placeAtStand(sim, a, { x: hg.x, z: hg.z, hdg: site.stand.hdg });
    sim.ctl.brake = 1; N = 1800; win = () => 'shed'; var hook = () => {};
  } else if (kind === 'off') {
    const a = aOf('HOME');
    // beside HOME's strip: 70 m off its centreline, mid-length, 3 m up on the strip's heading, at 16 m/s along the nose
    const c = Math.cos(a.hdg), s = Math.sin(a.hdg), px = a.x - 70 * s, pz = a.z + 70 * c;
    C.placeAtAerodrome(sim, { hdg: a.hdg, spawn: [px, pz], elev: W.terrainH(px, pz) + 3 });
    let iN = 0, iT = 0; def.nodes.forEach((n, i) => { if (n.x < def.nodes[iN].x) iN = i; if (n.x > def.nodes[iT].x) iT = i; });   // (design x is aft)
    let fx = sim.p[iN * 3] - sim.p[iT * 3], fz = sim.p[iN * 3 + 2] - sim.p[iT * 3 + 2]; const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
    for (let i = 0; i < sim.n; i++) { sim.v[i * 3] = 16 * fx; sim.v[i * 3 + 1] = -0.5; sim.v[i * 3 + 2] = 16 * fz; }
    sim.ctl.thr = 0; N = 1200; win = k => k < 120 ? 'glide' : 'ground'; var hook = () => {};
    out.start = Array.from(sim.cgPos());
  } else if (kind === 'float' || kind === 'burst') {
    // (surfid-5: 'float' ON the water lane - its centre, its hdg, the water's level; 'burst' = surfid-4's float: a site with no
    //  stand sent it to the world's origin, 34 m UNDER the forest floor - the airframe bursts, its parts km apart: a crash case)
    const a = W.aerodromes.find(q => q.kind === 'water'); if (!a) throw new Error('no water aerodrome');
    const site = C.siteOf(a.id); C.placeAtStand(sim, a, site && site.stand ? site.stand : kind === 'float' ? { x: a.x, z: a.z, hdg: a.hdg, elev: 0 } : { x: 0, z: 0, hdg: 0 });
    out.startGround = W.terrainH(sim.cgPos()[0], sim.cgPos()[2]);
    N = 3000; win = k => k < 300 ? 'afloat' : 'taxi'; var hook = k => { if (k === 300) sim.ctl.thr = 0.45; };
    out.start = Array.from(sim.cgPos()); out.water = a.id;
  } else throw new Error('scenario ' + SC);
  const LV = ['dry', 'firm', 'soft', 'firm'];
  const soilHook = k => {
    if (soil === 'soil' && k >= 300 && (k - 300) % 240 === 0) W.setGround(LV[((k - 300) / 240) % 4]);
    if (soil === 'wear') { const t = k / 60; W.setWearScales({ 20: 1 + 0.9 * Math.sin(t * 1.3), 21: 1 + 0.7 * Math.sin(t * 0.7 + 1), 22: 0.6 + 0.5 * Math.cos(t * 2.1) }); }
  };
  if (soil && !/^(soil|wear)$/.test(soil)) throw new Error('soil mode ' + soil);
  if (soil && !(W.setGround && W.setWearScales)) throw new Error('no world.setGround / setWearScales');
  for (let k = 0; k < N; k++) {
    hook(k); if (soil) soilHook(k); const w = win(k);
    const t0 = performance.now(); if (ap) ap.update(1 / 60); sim.step(1 / 60); addMs(w, performance.now() - t0);
    { const g = gOf[w] || (gOf[w] = [0, 0, 0]); g[0] += sim.out.gndSampled || 0; g[1] += sim.out.gndSkipped || 0; g[2]++; }
    feed(); out.frames = k + 1;
    if ((k + 1) % 60 === 0) out.ck.push(H.copy().digest('hex').slice(0, 16));
    if (!out.phases.length || out.phases[out.phases.length - 1][0] !== w) out.phases.push([w, k]);
    if (stop(k)) break;
  }
} catch (e) { out.err = String(e && e.stack || e).slice(0, 600); }
out.hash = H.digest('hex'); out.end = Array.from(sim.cgPos());
out.gm = GMT.n ? { calls: GMT.n, usPerCall: +(GMT.ms * 1000 / GMT.n).toFixed(2), msTotal: +GMT.ms.toFixed(1), areaM2: +(GMT.area / GMT.n).toFixed(1) } : null;
out.mut = globalThis.__SURF_MUT || null; out.heapMB = +(process.memoryUsage().heapUsed / 1048576).toFixed(1);
const med = v => { const s = v.slice().sort((p, q) => p - q); return s[Math.floor(s.length / 2)]; };
out.gnd = {}; for (const w of Object.keys(gOf)) out.gnd[w] = { sampled: Math.round(gOf[w][0] / gOf[w][2]), skipped: Math.round(gOf[w][1] / gOf[w][2]) };
for (const w of Object.keys(msOf)) out.ms[w] = { n: msOf[w].length, med: +med(msOf[w]).toFixed(3) };
fs.writeFileSync(OUT, JSON.stringify(out));
console.log('traj', SC, 'frames', out.frames, 'hash', out.hash.slice(0, 16), out.err ? 'ERR ' + out.err.split('\n')[0] : '', JSON.stringify(out.ms), 'gnd', JSON.stringify(out.gnd), 'gm', JSON.stringify(out.gm), 'mut', out.mut);
