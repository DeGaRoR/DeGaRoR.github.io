// REDS probe (never to land), 24 Dec: per archetype, designBake vs the game birth - the mains station (gear.x: the
// join's measured G52 value vs the frame's CG/rake rule solved on the same spec with gear.x removed), the third
// wheel, and the SEATS (declared, measured, resolved) behind the heavy full-cabin corners. node _gearseat_probe.js k1 k2 ..
'use strict';
const path = require('path'), T = __dirname;
const AC = require('fs').readFileSync(path.join(T, '_geargap.js'), 'utf8');   // (loadPanel lives there; not exported)
const CORE = require(path.join(T, 'flight_core.js')); for (const k of Object.keys(CORE)) global[k] = CORE[k];
const noop = function () { return this; };
class Obj { constructor() { this.children = []; this.position = { set: noop }; this.rotation = {}; this.scale = { set: noop, setScalar: noop }; } add() { return this; } remove() {} traverse() {} }
global.THREE = new Proxy({}, { get: (t, k) => k === 'Vector3' ? function () { return { set: noop, x: 0, y: 0, z: 0 }; } : class extends Obj {} });
global.window = { THREE: global.THREE };
for (const f of ['_cage_parts.js', '_cage_page5.js', '_cage_gen.js', '_cage_crew.js', '_gear_kit.js', '_gear_gen.js', '_gear_page.js',
  '_cage_gear.js', '_float_gen.js', '_cage_float.js', '_fit_site.js', '_fit_gen.js', '_eng_gen.js', '_eng_mesh.js', '_eng_page.js',
  '_cowl_gen.js', '_cowl_rows.js', '_cage_cowl.js', '_cage_eng.js', '_strut_gen.js', '_boom_gen.js', '_cage_wing.js', '_cage_brace.js',
  '_fin_gen.js', '_cage_fin.js', '_cage_stab.js', '_cage_access.js', '_cage_light.js']) require(path.join(T, f));
const D = require(path.join(T, '_cage_design.js')), LB = require(path.join(T, '_load_build.js'));
const f3 = v => v == null || !isFinite(v) ? String(v) : (+v).toFixed(3);
const gxOf = def => def && def.frameKeep && def.frameKeep.gx != null ? def.frameKeep.gx : (def && def.parts && def.parts.gx);
for (const key of process.argv.slice(2)) {
  const A = D.ARCHETYPES.find(x => x.key === key); if (!A) { console.log(key + ': no archetype'); continue; }
  try {
    const sp = D.designBake(A.sel, A.over);
    const P = Object.assign({}, D.designCage ? {} : {}, A.over || {});
    const g = LB.gameSpecFull({ v: sp.v, birth: 1, spec: JSON.parse(JSON.stringify(sp)) }).spec;
    const noGx = JSON.parse(JSON.stringify(g)); delete noGx.gear.x;
    const dD = buildGen(sp), dG = buildGen(g), dR = buildGen(noGx);
    const row = (lb, s, d) => console.log('  ' + key.padEnd(11) + lb.padEnd(26) + '| gear.x ' + f3(s.gear && s.gear.x) + ' frame gx ' + f3(gxOf(d)) +
      ' twX ' + f3(s.gear && s.gear.twX) + ' type ' + (s.gear && s.gear.type) +
      ' | cabin.seats ' + (s.cabin && s.cabin.seats) + ' pilots ' + (s.cabin && s.cabin.pilots) + ' pax ' + (s.cabin && s.cabin.pax) +
      ' seatsX ' + (s.cabin && Array.isArray(s.cabin.seatsX) ? s.cabin.seatsX.length : '-') + ' seating ' + (s.cabin && s.cabin.seating) +
      ' | resolved seats ' + (d.spec && d.spec.seats) + ' occupants ' + (d.spec && d.spec.occupants) + ' cab.seats ' + (d.spec && d.spec.cab && d.spec.cab.seats));
    row('designBake', sp, dD); row('game birth (joined)', g, dG); row('joined, gear.x removed', noGx, dR);
    console.log('  ' + key.padEnd(11) + 'cage s1Z ' + f3(A.over && A.over.s1Z) + ' (the starter: trike 0.95, tail 2.00 unless the card sets it) | gearLayout ' + (A.sel && A.sel.gearLayout));
  } catch (e) { console.log('  ' + key + ': threw ' + e.message); }
}
