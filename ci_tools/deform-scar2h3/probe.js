// deform-scar2h: DMGSCAR 2H's resting-wreck miss (Cub, 30 m/s into a trunk 2.5 m out): which node lies out of the hulls,
// its piece, its track and speed, the scar's seals / rests and when, the run's end - run from flyDiy/tools
const S = require('./_dmg_scar_lib.js'), C = require('./_treecrash_lib.js').core();
const key = process.argv[2] || 'cub', c = S.CASES.find(x => x.id === (process.argv[3] || 'fly25'));
const log = [], trk = {}; let lastRest = 'none', ev = [];
const r = S.runCase(key, c, { onFrame: (sim, f) => {
  const R = sim.damageScar && sim.damageScar(); if (!R) return;
  const st = (R.rest ? 'waiting' : 'null') + ' seals ' + R.seals + ' rests ' + (R.rests || 0);
  if (st !== lastRest) { ev.push(sim.t.toFixed(2) + ' ' + st); lastRest = st; }
  if (Math.round(sim.t * 60) % 15 === 0) { let vm = 0, im = -1; for (let i = 0; i < sim.n; i++) { const s = Math.hypot(sim.v[i * 3], sim.v[i * 3 + 1], sim.v[i * 3 + 2]); if (s > vm) { vm = s; im = i; } }
    log.push(sim.t.toFixed(2) + ' vmax ' + vm.toFixed(2) + ' @' + im);
    for (let i = 0; i < sim.n; i++) (trk[i] = trk[i] || []).push([+sim.t.toFixed(2), +sim.p[i * 3].toFixed(2), +sim.p[i * 3 + 1].toFixed(2), +sim.p[i * 3 + 2].toFixed(2), +Math.hypot(sim.v[i * 3], sim.v[i * 3 + 1], sim.v[i * 3 + 2]).toFixed(2)]); }
} });
const sim = r.sim, H = r.prims.filter(p => p.k === 'h');
console.log('case', key, c.id, 'secs end t', sim.t.toFixed(2), 'frames', r.frames, 'breaks', r.breaks, 'crashed', r.crashed, 'prims', r.prims.length, 'hulls', H.length, 'rec', JSON.stringify(r.rec));
console.log('scar rest states:', ev.join(' | '));
console.log('sim beams', sim.def ? sim.def.beams.length : '?', 'def beams', require('./_treecrash_lib.js').defOf(key).beams.length, 'broken', (sim.damage().broken || []).length);
{ const D = require('./_treecrash_lib.js').defOf(key); let vm = 0, im = -1; for (let i = 0; i < sim.n; i++) { const v = Math.hypot(sim.v[i * 3], sim.v[i * 3 + 1], sim.v[i * 3 + 2]); if (v > vm) { vm = v; im = i; } }
  const tg = i => (D.nodes[i] && (D.nodes[i].tag || D.nodes[i].id)) || '?';
  console.log('END fastest node', im, tg(im), 'v', vm.toFixed(3), '| node 45', tg(45), '| node 92', tg(92));
  const ks = (D.strips || []).map((st, si) => st.part === 'keel' ? si + ':' + st.w.map(w => tg(w[0]) + '#' + w[0] + '=' + w[1].toFixed(3)).join(',') : null).filter(Boolean); console.log('keel strips', ks.join(' ; ') || 'none'); }
let out = 0;
r.rest.pieces.forEach((pc, k) => { const bad = pc.pts.filter(q => !C.scarIn(r.prims, q[0], q[1], false));
  console.log('piece', k, pc.n, 'nodes', bad.length ? bad.length + ' OUT' : 'in');
  for (const q of bad) { out++; let bi = -1, bd = 1e9; for (let i = 0; i < sim.n; i++) { const d = Math.hypot(sim.p[i * 3] - q[0], sim.p[i * 3 + 2] - q[1]); if (d < bd) { bd = d; bi = i; } }
    const nd = require('./_treecrash_lib.js').defOf(key).nodes[bi] || {};
    let hd = 1e9; for (const h of H) for (let j = 0; j < h.p.length; j += 2) hd = Math.min(hd, Math.hypot(h.p[j] - q[0], h.p[j + 1] - q[1]));
    console.log('  OUT node', bi, nd.id || nd.name || '', 'm', sim.m ? sim.m[bi] : '?', 'at', q.map(v => v.toFixed(2)).join(','), 'nearest hull corner', hd.toFixed(2), 'm');
    console.log('  its track (t x y z |v|):', (trk[bi] || []).filter((_, j) => j % 2 === 0).map(a => a.join(' ')).join(' ; ')); } });
console.log('hulls:', H.map(h => (h.p.length / 2) + 'pts m' + h.m + ' first ' + h.p[0] + ',' + h.p[1]).join(' | '));
console.log('vmax log:', log.join(' ; '));
console.log(out ? 'RESULT 2H OUT ' + out : 'RESULT 2H in');
