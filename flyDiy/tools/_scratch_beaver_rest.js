// rest.js <flyDiy/tools> : the Beaver STOOD as Pilot's gate stands it (HOME, the B turns' first pose), no pilot: what yields, when, under which control.
// planes: bake (card:beaver as Pilot's gate reads it, not joined), card (the same card joined), file (the player build, read only)
// controls from 2 s (Pilot's hand-over): brake (still held), free (brakes off, idle), rudder (full rudder), power (0.5 throttle + full rudder)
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
const P = { bake: () => bake(), card: () => joined(), 'card hw0.25': () => joined(hw(0.25)), file: () => file(), 'file hw0.12': () => file(hw(0.12)), 'file hw0.25': () => file(hw(0.25)) };
const h = world().aerodromes.find(q => q.id === 'HOME'), a = strip('HOME', h.hdg), u = [Math.cos(a.hdg), Math.sin(a.hdg)], s0 = -0.25 * a.len;
for (const k in P) {
  let d; try { d = C.buildGen(P[k]()); } catch (e) { console.log('## ' + k + ' FAILED ' + e.message); continue; }
  const def = Object.assign({}, d, { params: Object.assign({}, d.params, { damage: true }) });
  const nm = i => d.nodes[i].tag || d.nodes[i].name || '#' + i;
  const bn = bi => { const b = d.beams[bi]; if (!b) return '?' + bi; const i = b.a ?? b.i, j = b.b ?? b.j; return bi + ' ' + nm(i) + '-' + nm(j) + ' ' + b.cls; };
  console.log('## ' + k + ': fuselage.tailW ' + (d.params.gen && d.params.gen.spec ? d.params.gen.spec.fuselage.tailW : '?') + ', ' + d.nodes.reduce((q, n) => q + n.m, 0).toFixed(0) + ' kg, ' + d.beams.length + ' members');
  for (const c of ['brake', 'free', 'rudder', 'power']) {
    const sim = stand(def, a, a.x + s0 * u[0], a.z + s0 * u[1], a.hdg + Math.PI - Math.PI / 180);
    let last = 0, row = [], y2 = 0, vmax = 0, p0 = sim.cgPos().slice();
    for (let i = 0; i < 360; i++) {
      const q = sim.ctl;
      if (i < 120 || c === 'brake') q.brake = 1; else { q.brake = 0; if (c !== 'free') q.dr = 1; if (c === 'power') q.thr = 0.5; }
      sim.step(1 / 60);
      const D = sim.damage(); if (i === 119) y2 = D.yields;
      if (D.yields !== last && row.length < 7) { row.push(((i + 1) / 60).toFixed(2) + 's:' + D.yields); last = D.yields; }
    }
    const D = sim.damage(), p = sim.cgPos();
    console.log('  ' + (k + ' ' + c).padEnd(20) + ' yields at 2 s ' + y2 + ', at 6 s ' + D.yields + ', breaks ' + D.breaks + ', moved ' + Math.hypot(p[0] - p0[0], p[2] - p0[2]).toFixed(2) + ' m' +
      (D.firstYield ? ' | first yield ' + bn(D.firstYield.beam) : '') + (D.firstBreak ? ' | first break ' + bn(D.firstBreak.beam) + ' ' + D.firstBreak.how : '') + (row.length ? ' | ' + row.join(' ') : ''));
  }
}
console.log('done');
