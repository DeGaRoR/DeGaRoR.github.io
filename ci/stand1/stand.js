// stand.js <FD> <card> <out.json> [--at=all|id,id] [--modes=off,idle] [--frames=1200]   (env FLYDIY_GROUND_RASTER=1)
// stand-1 (* Engines · heat, 28 Dec 2026; A0: "what does w8 cost a standing plane?" - the 3080's airstrip test: the C172 at w8
// 0.86-0.90 physics for the ~35 s standing, the ski field / sea / Cabin Strip / Cove Land 1.00). THE STANDING STEP, EVERY STRIP:
// Jolene's world once (island_node, the premises fixture, the raster as the page has it), then per aerodrome a fresh sim of the
// card, placed as the game places a start (placeStart: the site's stand, else the strip's spawn; seated on world.terrainH, rolled),
// brake on, throttle 0; mode `off` = the engine stopped, `idle` = running at idle. `frames` steps of 1/60 s (sim.step alone), each
// timed, with per step: the terrain memo's misses, the raster tiles baked, sim.out.gndSampled, and the fastest node's speed.
// Per aerodrome x mode: the first 2 s apart (settling, first reads), then the rest: median / p95 / mean ms, the share over 16.7 ms,
// misses / tiles / gndSampled per step, the fastest node at the end (does it settle?), the end's hash (FNV-1a over p, v).
// A general sweep: no strip is named in the code; `--at` only narrows it (the profiler's run).
const path = require('path'), fs = require('fs'), { performance } = require('perf_hooks');
const [FDa, card, OUT, ...rest] = process.argv.slice(2), FD = path.resolve(FDa), T = path.join(FD, 'tools');
const arg = k => { const x = rest.find(s => s.startsWith('--' + k + '=')); return x ? x.slice(k.length + 3) : null; };
const AT = arg('at') || 'all', MODES = (arg('modes') || 'off,idle').split(','), NF = +(arg('frames') || 1200);
// stand-2 (A0 28 Dec: w8 is a weather strip; the node world has no day): `--grounds=none,dry,firm,soft` = world.setGround's dev
// override (the soil's water held for every reader; none = the weather's, here no day) - the weather strips' rung, so the ceiling's
// wear margin and the worn relief the wheels read
const GROUNDS = (arg('grounds') || 'none').split(',');
const out = { card, frames: NF, modes: MODES, rows: [], err: null, worldMs: null };
const q = (v, p) => { const s2 = v.slice().sort((x, y) => x - y); return s2.length ? +s2[Math.min(s2.length - 1, Math.floor(s2.length * p))].toFixed(2) : null; };
const fnv = arrs => { let h = 0x811c9dc5 >>> 0; for (const arr of arrs) { const u = new Uint8Array(new Float64Array(arr).buffer); for (let i = 0; i < u.length; i++) { h ^= u[i]; h = Math.imul(h, 0x01000193) >>> 0; } } return ('0000000' + h.toString(16)).slice(-8); };
try {
  const C = require(path.join(T, '_treecrash_lib.js')).core(), IN = require(path.join(T, 'island_node.js')), { loadBuild } = require(path.join(T, '_load_build.js'));
  const t0 = performance.now();
  const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
  out.worldMs = Math.round(performance.now() - t0);
  const def = C.buildGen(C.genMigrateSpec(loadBuild(path.join(FD, card)).spec));
  const memo = () => (typeof W.terrainMemo === 'function' ? W.terrainMemo().misses : 0);
  const tiles = () => { const R = W.premises && W.premises.raster; return R && R.on ? R.tiles : 0; };
  const list = AT === 'all' ? W.aerodromes : AT.split(',').map(id => W.aerodromes.find(a => a.id === id)).filter(Boolean);
  for (const a of list) for (const mode of MODES) for (const gr of GROUNDS) {
    const row = { id: a.id, mode, ground: gr, surf: (a.micro && a.micro.surface != null) ? a.micro.surface : a.surface, stand: false, err: null };
    try {
      if (typeof W.setGround === 'function') W.setGround(gr === 'none' ? null : gr);
      if (typeof W.groundMaxRect === 'function') { const c = 2, ceil = W.groundMaxRect(a.x - c, a.z - c, a.x + c, a.z + c); row.ceilOverGround = Number.isFinite(ceil) ? +(ceil - W.terrainH(a.x, a.z)).toFixed(3) : null; }
      const sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
      const st = typeof C.siteOf === 'function' ? C.siteOf(a.id) : null, stand = st && st.stand ? st.stand : null;
      row.stand = !!stand;
      C.placeStart(sim, a, stand, W.terrainH, def.refs);
      Object.assign(sim.ctl, { thr: 0, brake: 1 });
      if (mode === 'idle' && sim.setEngine && sim.eng) for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'both', running: true });
      const F = [];
      for (let k = 0; k < NF; k++) {
        const m0 = memo(), r0 = tiles();
        const t = performance.now(); sim.step(1 / 60); const ms = performance.now() - t;
        let vmax = 0; for (let i = 0; i < sim.n; i++) { const s = sim.v[i*3]*sim.v[i*3] + sim.v[i*3+1]*sim.v[i*3+1] + sim.v[i*3+2]*sim.v[i*3+2]; if (s > vmax) vmax = s; }
        F.push([ms, memo() - m0, tiles() - r0, (sim.out && sim.out.gndSampled) || 0, Math.sqrt(vmax)]);
      }
      // stand-2b (WS-791, A0 28 Dec: why does a standing plane read the ground on most of its nodes at w17 / w5 / w10 / w16?): THE
      // CEILING OVER THE PLANE'S OWN BOX, as the solver asks it at a frame's start (30_solver: the nodes' box + 0.5 m), and its parts:
      // the whole (world.groundMaxRect), the premises' alone (hMaxRect with B = -Infinity: its modifiers' targets + raises; Infinity =
      // a modifier with no bound), the worn relief's margin (wearBoundRect at the ladder's 0.35); against the nodes' heights
      { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        for (let i = 0; i < sim.n; i++) { const x = sim.p[i*3], y = sim.p[i*3+1], z = sim.p[i*3+2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        x0 -= 0.5; x1 += 0.5; z0 -= 0.5; z1 += 0.5;
        const g = W.terrainH((x0 + x1) / 2, (z0 + z1) / 2), PMx = W.premises || null, f3 = v => v == null ? null : Number.isFinite(v) ? +v.toFixed(3) : String(v);
        const Ht = typeof W.groundMaxRect === 'function' ? W.groundMaxRect(x0, z0, x1, z1) : null;
        const Hp = PMx && PMx.hMaxRect ? PMx.hMaxRect(x0, z0, x1, z1, -Infinity) : null;
        const Hw = PMx && PMx.wearBoundRect ? PMx.wearBoundRect(x0, z0, x1, z1, 0.35) : null;
        let under = 0; for (let i = 0; i < sim.n; i++) if (!(sim.p[i*3+1] > Ht + 0.03)) under++;
        row.ceil = { n: sim.n, under, total: f3(Ht == null ? null : Ht - g), prem: f3(Hp == null ? null : Hp - g), wear: f3(Hw), yMin: f3(y0 - g), yMax: f3(y1 - g), box: [+(x1 - x0).toFixed(1), +(z1 - z0).toFixed(1)] }; }
      const A = F.slice(0, 120), B = F.slice(120), ms = B.map(f => f[0]), mean = (L, j) => L.length ? +(L.reduce((p, f) => p + f[j], 0) / L.length).toFixed(2) : null;
      Object.assign(row, {
        first: { med: q(A.map(f => f[0]), 0.5), p95: q(A.map(f => f[0]), 0.95), max: +Math.max(...A.map(f => f[0])).toFixed(1), miss: mean(A, 1), tiles: A.reduce((p, f) => p + f[2], 0) },
        med: q(ms, 0.5), p95: q(ms, 0.95), mean: mean(B, 0), over16: +(100 * ms.filter(x => x > 16.7).length / Math.max(1, ms.length)).toFixed(1),
        miss: mean(B, 1), tiles: B.reduce((p, f) => p + f[2], 0), gnd: mean(B, 3), vEnd: +F[F.length - 1][4].toFixed(4), vMaxLate: +Math.max(...F.slice(-120).map(f => f[4])).toFixed(4),
        hash: fnv([sim.p, sim.v]), pos: [+sim.p[0].toFixed(1), +sim.p[2].toFixed(1)] });
    } catch (e) { row.err = String(e && e.stack || e).slice(0, 300); }
    out.rows.push(row);
    console.log(JSON.stringify(row));
  }
  if (typeof W.setGround === 'function') W.setGround(null);
} catch (e) { out.err = String(e && e.stack || e); }
fs.writeFileSync(OUT, JSON.stringify(out));
console.log('stand ' + card + (out.err ? ' ERROR ' + out.err.split('\n')[0] : ' | world ' + out.worldMs + ' ms | ' + out.rows.length + ' rows, ' + out.rows.filter(r => r.err).length + ' errors'));
process.exit(out.err ? 2 : 0);
