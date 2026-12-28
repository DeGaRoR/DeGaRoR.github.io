// wm.js <FD> <out.json> [--at=w8,w20,w1,HOME,w15] [--frames=900] [--card=builds/cessna172r_2026-11-08.json]   (env FLYDIY_GROUND_RASTER=1)
// wearmemo-1 (* Engines · heat, 28 Dec 2026; WS-768, A0): IS W8'S COST THE WEATHER STRIP'S UNMEMOISED GROUND? standpage-1 found the
// page's worker world at w8 / w20 (the set's two weather strips) with ~7 M wear reads and ~5 k memo hits, against ~300 / 350-690 k at
// ski, HOME, Plateau: inside a weather strip's box 20_world terrainH composes every read afresh (DEM, premises, lake, stones, wear).
// The opt-in ?terrainwearmemo=1 memoises the composed base and re-reads only the wear delta. Here: Jolene's world twice (the switch
// off, then on - it is read when the world is made, from location.search), per strip the C172 placed as the game places a start,
// idle, brake on, `frames` steps timed; ms median / mean / p95, the memo's hits / misses / wear reads a step, ground reads a step, and
// the end's hash (FNV-1a over p, v): the switch must give the same bits. wearmemo-1b (A0): + every other weather strip (found, not
// named: an aerodrome whose own ground answers a wear delta - the memo's wearReads move on a fresh read there), and three cases a
// strip: `stand` (idle, brake on, the day's ground), `stand-soft` (world.setGround('soft')) and `roll-soft` (soft, brake off, 45 %
// throttle: the wheels roll over the worn relief, where a memo could go wrong).
const path = require('path'), fs = require('fs'), { performance } = require('perf_hooks');
const [FDa, OUT, ...rest] = process.argv.slice(2), FD = path.resolve(FDa), T = path.join(FD, 'tools');
const arg = k => { const x = rest.find(s => s.startsWith('--' + k + '=')); return x ? x.slice(k.length + 3) : null; };
const AT = (arg('at') || 'w8,w20,w1,HOME,w15').split(','), CASES = (arg('cases') || 'stand,stand-soft,roll-soft').split(','), NF = +(arg('frames') || 900), CARD = arg('card') || 'builds/cessna172r_2026-11-08.json';
const q = (v, p) => { const s = v.slice().sort((x, y) => x - y); return s.length ? +s[Math.min(s.length - 1, Math.floor(s.length * p))].toFixed(3) : null; };
const fnv = arrs => { let h = 0x811c9dc5 >>> 0; for (const arr of arrs) { const u = new Uint8Array(new Float64Array(arr).buffer); for (let i = 0; i < u.length; i++) { h ^= u[i]; h = Math.imul(h, 0x01000193) >>> 0; } } return ('0000000' + h.toString(16)).slice(-8); };
const out = { card: CARD, frames: NF, rows: [], err: null };
try {
  const C = require(path.join(T, '_treecrash_lib.js')).core(), IN = require(path.join(T, 'island_node.js')), { loadBuild } = require(path.join(T, '_load_build.js'));
  const spec = loadBuild(path.join(FD, CARD)).spec, PREM = fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8');
  for (const memoOn of [false, true]) {
    globalThis.location = { search: memoOn ? '?terrainwearmemo=1' : '' };
    const t0 = performance.now();
    const W = IN.islandWorld('jolene', { premises: PREM });
    const worldMs = Math.round(performance.now() - t0), M = () => (W.terrainMemo ? W.terrainMemo() : {});
    if (!memoOn) { for (const a of W.aerodromes) { if (AT.includes(a.id)) continue; const w0 = M().wearReads || 0; W.terrainH(a.x + 0.123456789, a.z - 0.987654321); if ((M().wearReads || 0) > w0) AT.push(a.id); } out.at = AT.slice(); }
    for (const id of AT) for (const cs of CASES) {
      const row = { id, cs, memo: memoOn, wearBase: !!M().wearBase, worldMs, err: null };
      try {
        const a = W.aerodromes.find(x => x.id === id); if (!a) throw new Error('no aerodrome ' + id);
        const def = C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(spec))));
        const sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
        const st = C.siteOf(id); C.placeStart(sim, a, st && st.stand ? st.stand : null, W.terrainH, def.refs);
        if (W.setGround) W.setGround(cs === 'stand' ? null : 'soft');
        Object.assign(sim.ctl, cs === 'roll-soft' ? { thr: 0.45, brake: 0 } : { thr: 0, brake: 1 });
        if (sim.setEngine && sim.eng) for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'both', running: true });
        const ms = []; let gnd = 0; const m0 = M(), c0 = sim.cgPos().slice();
        for (let k = 0; k < NF; k++) { const t = performance.now(); sim.step(1 / 60); const d = performance.now() - t; if (k >= 120) { ms.push(d); gnd += (sim.out && sim.out.gndSampled) || 0; } }
        const m1 = M(), n = NF - 120, per = k => +(((m1[k] || 0) - (m0[k] || 0)) / NF).toFixed(1);
        Object.assign(row, { med: q(ms, 0.5), mean: +(ms.reduce((s, x) => s + x, 0) / ms.length).toFixed(3), p95: q(ms, 0.95),
          hits: per('hits'), misses: per('misses'), wearReads: per('wearReads'), cachedWearHits: per('cachedWearHits'), gnd: +(gnd / n).toFixed(1), hash: fnv([sim.p, sim.v]), moved: +Math.hypot(sim.cgPos()[0] - c0[0], sim.cgPos()[2] - c0[2]).toFixed(1) });
      } catch (e) { row.err = String(e && e.stack || e).slice(0, 400); }
      out.rows.push(row); console.log(JSON.stringify(row));
    }
    if (W.setGround) W.setGround(null);
  }
} catch (e) { out.err = String(e && e.stack || e); console.log('ERR ' + out.err); }
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
