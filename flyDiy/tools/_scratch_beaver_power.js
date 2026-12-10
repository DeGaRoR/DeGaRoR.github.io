// rest.js <flyDiy/tools> : the Beaver STOOD as Pilot's gate stands it (HOME, the B turns' first pose), no pilot: what yields, when, under which control.
// planes: bake (card:beaver as Pilot's gate reads it, not joined), card (the same card joined), file (the player build, read only)
// controls see V below: brake (still held), free (brakes off, idle), rudder (full rudder), power (0.5 throttle + full rudder)
'use strict';
const fs = require('fs'), path = require('path'), T = __dirname;
const src = fs.readFileSync(path.join(__dirname, '_scratch_tdline.js'), 'utf8');
const a0 = src.indexOf("'use strict';"), a1 = src.indexOf('for (const [k, f] of PLANES) {');
let pre = src.slice(a0, a1);
const st = 'for (let i = 0; i < 120; i++) { sim.ctl.brake = 1; sim.step(1 / 60); }';
if (a0 < 0 || a1 < 0 || pre.split(st).length !== 2) throw new Error('tdline.js: anchors');
pre = pre.replace(st, () => '');
const req = require('module').createRequire(path.join(T, 'x.js'));
const { C, J, world, strip, stand, specOf } = new Function('require', '__dirname', pre + '\nreturn { C, J, world, strip, stand, specOf };')(req, T);
const bake = () => specOf('beaver', 'card:beaver');
const joined = p => { const s = bake(); if (p) p(s); return J.gameSpecFull({ v: s.v, birth: 1, spec: s }).spec; };
const file = p => J.loadBuild('builds/player/beaver_2026-12-04.json', p ? { patch: j => { p(j.spec); return j; } } : undefined).spec;
const hw = w => s => { s.cage.tailHalfW = w; };
const P = { file: () => file(), 'file hw0.25': () => file(hw(0.25)), stearman: () => J.loadBuild('builds/candidates/stearman_2026-10.json').spec, pc6: () => J.loadBuild('builds/candidates/pc6_drafting_2026-11-11.json').spec, cub: () => J.loadBuild('builds/cub_2026-09-20_corrected.json').spec };
// from 2 s: [throttle wanted, seconds to reach it, rudder, seconds to reach it, brakes held]
const V = { 'thr0.5 step': [0.5, 0, 0, 0, 0], 'thr0.5 step, braked': [0.5, 0, 0, 0, 1], 'rudder step': [0, 0, 1, 0, 0], 'both step': [0.5, 0, 1, 0, 0], 'both step, braked': [0.5, 0, 1, 0, 1], 'both, other side': [0.5, 0, -1, 0, 0],
  'thr 3 s + rudder step': [0.5, 3, 1, 0, 0], 'thr 3 s + rudder 1 s': [0.5, 3, 1, 1, 0], 'thr step + rudder 0.15': [0.5, 0, 0.15, 0, 0], 'full thr step': [1, 0, 0, 0, 0], 'full thr 3 s': [1, 3, 0, 0, 0] };
for (const at of ['HOME', 'w3']) {
  const h = world().aerodromes.find(q => q.id === at), a = strip(at, h.hdg), u = [Math.cos(a.hdg), Math.sin(a.hdg)], s0 = -0.25 * a.len;
  for (const k in P) {
    let d; try { d = C.buildGen(P[k]()); } catch (e) { console.log('## ' + k + ' FAILED ' + e.message); continue; }
    const def = Object.assign({}, d, { params: Object.assign({}, d.params, { damage: true }) }), nm = i => d.nodes[i].tag || d.nodes[i].name || '#' + i;
    const bn = bi => { const b = d.beams[bi]; return b ? bi + ' ' + nm(b.a ?? b.i) + '-' + nm(b.b ?? b.j) : '?' + bi; };
    console.log('## ' + at + ' ' + k);
    for (const c in V) {
      const [T1, tT, R1, tR, br] = V[c], sim = stand(def, a, a.x + s0 * u[0], a.z + s0 * u[1], a.hdg + Math.PI - Math.PI / 180), p0 = [];
      let mv = null, spd = null, pit = null, tb = null, ty = null;
      for (let i = 0; i < 480; i++) {
        const q = sim.ctl, t = (i - 120) / 60;
        if (i < 120) q.brake = 1; else { q.brake = br; q.thr = T1 * (tT ? Math.min(1, t / tT) : 1); q.dr = R1 * (tR ? Math.min(1, t / tR) : 1); }
        sim.step(1 / 60); if (i === 119) p0.push(...sim.cgPos());
        const D = sim.damage(); if (ty == null && D.yields) ty = t;
        if (tb == null && D.breaks) { tb = t; const g = sim.cgPos(); mv = Math.hypot(g[0] - p0[0], g[2] - p0[2]); spd = { thr: +(+q.thr).toFixed(2), dr: q.dr, rpm: (sim.out.rpm || []).map(x => Math.round(x)) }; }
      }
      const D = sim.damage(), g = sim.cgPos();
      console.log('  ' + (at + ' ' + k + ' | ' + c).padEnd(42) + ' members ' + D.members + ' breaks ' + D.breaks + ' moved ' + Math.hypot(g[0] - p0[0], g[2] - p0[2]).toFixed(1) + ' m' + (ty != null ? ' | yield ' + ty.toFixed(2) + ' s ' + (D.firstYield ? bn(D.firstYield.beam) : '') : '') +
        (tb != null ? ' | BREAK ' + tb.toFixed(2) + ' s ' + (D.firstBreak ? bn(D.firstBreak.beam) + ' ' + D.firstBreak.how : '') + ' after ' + mv.toFixed(2) + ' m ' + JSON.stringify(spd) : ''));
    }
  }
}
console.log('done');
