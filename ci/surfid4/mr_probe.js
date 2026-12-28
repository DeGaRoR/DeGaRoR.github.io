// mr_probe.js <FD> <out.json>   (env FLYDIY_GROUND_RASTER=1; FLYDIY_MAXRECT=old for the old ceiling) - surfid-4
// (* Engines · heat, 28 Dec 2026): THE GROUND'S CEILING AGAINST THE GROUND IT BOUNDS. Seeded rectangles (the same in every
// run): ISL - the island alone (makeIsland: its hMaxRect over its own terrainH), 24 000 rectangles 0.5-24 m anywhere over
// Jolene's land, 2 000 of them a sliver (1 mm-5 cm across: a cell or leaf edge inside); WORLD - world.groundMaxRect over
// world.terrainH (the premises, the raster's tight lattice, the wear margin), 4 000 rectangles 0.5-20 m round HOME (+-400 m),
// w15, w3 and nv_strip (+-300 m). Each rectangle is read on a 0.25 m lattice (jittered inside), its edges every 2 cm and its
// four corners: the highest reading must not stand over the ceiling (a "bad" rectangle). out: per set the ceilings, the
// highest readings, the counts; out.mut = the core's marker. An error = exit 2.
const path = require('path'), fs = require('fs');
const [FDa, OUT] = process.argv.slice(2), FD = path.resolve(FDa), T = path.join(FD, 'tools');
const C = require(path.join(T, '_treecrash_lib.js')).core();
const IN = require(path.join(T, 'island_node.js'));
const out = { maxrect: process.env.FLYDIY_MAXRECT || 'default', mut: null, sets: {}, err: null };
try {
  const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
  const I = C.ISLAND_GEN.makeIsland(IN.islandBoot('jolene'));
  out.mut = globalThis.__SURF_MUT || null;
  if (!(I && I.hMaxRect && I.terrainH)) throw new Error('no island hMaxRect / terrainH');
  if (!W.groundMaxRect) throw new Error('no world.groundMaxRect');
  let seed = 20261228; const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const probe = (tag, N, place, size, H, G) => {
    const S = out.sets[tag] = { n: 0, inf: 0, reads: 0, bad: 0, worst: 0, B: [], mx: [], ex: [] };
    for (let r = 0; r < N; r++) {
      const [cx, cz] = place(r), [w, d] = size(r);
      const ax = cx - w / 2, bx = cx + w / 2, az = cz - d / 2, bz = cz + d / 2;
      const B = G(ax, az, bx, bz);
      // (the jitter is drawn whatever the ceiling says, so every run draws the same rectangles)
      const nx = Math.max(2, Math.ceil(w / 0.25)), nz = Math.max(2, Math.ceil(d / 0.25)), jit = [];
      for (let k = 0; k < (nx + 1) * (nz + 1); k++) jit.push(rnd());
      if (!Number.isFinite(B)) { S.inf++; S.B.push(null); S.mx.push(null); continue; }
      let mx = -Infinity; const rd = (x, z) => { const h = H(x, z); S.reads++; if (h > mx) mx = h; };
      for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
        const edge = j === 0 || j === nz || i === 0 || i === nx;
        rd(edge ? ax + w * i / nx : ax + w * (i + jit[j * (nx + 1) + i] - 0.5) / nx, az + d * j / nz);
      }
      const ne = Math.max(2, Math.ceil(Math.max(w, d) / 0.02));
      for (let t = 0; t <= ne; t++) { const f = t / ne; rd(ax + f * w, az); rd(ax + f * w, bz); rd(ax, az + f * d); rd(bx, az + f * d); }
      rd(ax, az); rd(bx, az); rd(ax, bz); rd(bx, bz);
      S.n++; S.B.push(B); S.mx.push(mx);
      if (mx > B) { S.bad++; if (mx - B > S.worst) S.worst = mx - B; if (S.ex.length < 10) S.ex.push([ax, az, bx, bz, B, mx]); }
    }
  };
  const land = () => { for (let k = 0; k < 10000; k++) { const x = -12000 + rnd() * 24000, z = -26000 + rnd() * 30000;
    if (Number.isFinite(I.hMaxRect(x - 30, z - 30, x + 30, z + 30)) && I.terrainH(x, z) > 0.5) return [x, z]; } throw new Error('no land found'); };
  probe('ISL', 24000, land, r => r < 22000 ? [0.5 + rnd() * 23.5, 0.5 + rnd() * 23.5] : (r & 1 ? [0.001 + rnd() * 0.05, 1 + rnd() * 20] : [1 + rnd() * 20, 0.001 + rnd() * 0.05]), I.terrainH, I.hMaxRect);
  const AE = ['HOME', 'w15', 'w3', 'nv_strip'].map(id => W.aerodromes.find(a => a.id === id)).filter(Boolean);
  if (AE.length < 4) throw new Error('aerodromes missing: ' + AE.map(a => a.id).join(','));
  probe('WORLD', 4000, r => { const a = AE[r % 4], R = a.id === 'HOME' ? 400 : 300; return [a.x - R + rnd() * 2 * R, a.z - R + rnd() * 2 * R]; },
    () => [0.5 + rnd() * 19.5, 0.5 + rnd() * 19.5], W.terrainH, W.groundMaxRect);
} catch (e) { out.err = String(e && e.stack || e).slice(0, 600); }
fs.writeFileSync(OUT, JSON.stringify(out));
const L = Object.entries(out.sets).map(([k, S]) => k + ' ' + S.n + ' rects (' + S.inf + ' inf) ' + S.reads + ' reads, bad ' + S.bad + (S.bad ? ' worst ' + S.worst.toExponential(2) + ' m' : '')).join(' | ');
console.log('mr_probe maxrect=' + out.maxrect + ' mut=' + out.mut + ' | ' + L + (out.err ? ' ERR ' + out.err.split('\n')[0] : ''));
process.exit(out.err ? 2 : 0);
