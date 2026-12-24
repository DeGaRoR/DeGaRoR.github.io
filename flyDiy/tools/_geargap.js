// _geargap.js - the CG against the WHEELS, per loading corner (REDS probe for Planes, 24 Dec; never to land as is)
//
// WS-582 showed the static margin does not decide whether a card flies its circuit (the DA62's birth SM +0.059
// capsizes, the Twin bush with its stations restored flies at SM -0.082): the failures are on the ground (capsize,
// "nose will not come up", float). This prints, settled on a flat plane exactly as genShakedown's stance row settles
// (engines off, 150 steps), at the four weight-and-balance corners (the shakedown's own: solo / full cabin x full
// fuel / reserves) plus "half tanks as loaded" (the fuel ARCHETYPES flies):
//   cg-mains  = cgX - main axle x (m; x grows AFT, so > 0 = the CG behind the mains)
//   tw-cg     = third wheel x - cgX (m; the tail wheel on a taildragger, the nose wheel on a tricycle)
//   twShare   = the static share of the weight on the third wheel = (cgX - mainX) / (twX - mainX)
//   noseOver  = genShakedown's own nose-over angle (deg, CG vs the main axle, its formula to the letter)
//   tipBack   = for a TRICYCLE, the angle the CG sits ahead of the mains seen from the axle (deg; <= 0 = sits on its tail)
//
// usage (from flyDiy/tools):
//   node _geargap.js --file=<card or save .json>      the game's load (_load_build.loadBuild: the joined spec)
//   node _geargap.js --spec=<spec .json>              a spec as is (e.g. an ARCH_DUMP file)
//   node _geargap.js --validated=<key>                one of _load_build's VALIDATED
//   node _geargap.js --arch=<key>[:design|:game]      an archetype (retired as a player path; tools fixture only)
//   any number of each; --json prints the rows as JSON
// from code: require('./_geargap.js').rows(spec) -> [{ corner, cgX, mainX, twX, ... }] (the core must be loaded)
'use strict';
const path = require('path');
const T = __dirname;

function loadPanel() {
  const CORE = require(path.join(T, 'flight_core.js'));
  for (const k of Object.keys(CORE)) global[k] = CORE[k];
  const noop = function () { return this; };
  class Obj {
    constructor() { this.children = []; this.position = { set: noop }; this.rotation = {}; this.scale = { set: noop, setScalar: noop }; }
    add() { return this; } remove() {} traverse() {}
  }
  global.THREE = new Proxy({}, { get: (t, k) => k === 'Vector3' ? function () { return { set: noop, x: 0, y: 0, z: 0 }; } : class extends Obj {} });
  global.window = { THREE: global.THREE };
  for (const f of ['_cage_parts.js', '_cage_page5.js', '_cage_gen.js',
    '_cage_crew.js', '_gear_kit.js', '_gear_gen.js', '_gear_page.js',
    '_cage_gear.js', '_float_gen.js', '_cage_float.js', '_fit_site.js', '_fit_gen.js',
    '_eng_gen.js', '_eng_mesh.js', '_eng_page.js',
    '_cowl_gen.js', '_cowl_rows.js', '_cage_cowl.js', '_cage_eng.js',
    '_strut_gen.js', '_boom_gen.js', '_cage_wing.js', '_cage_brace.js', '_fin_gen.js', '_cage_fin.js',
    '_cage_stab.js', '_cage_access.js', '_cage_light.js'])
    require(path.join(T, f));
}

// one settled stance, genShakedown's way
function stance(spec) {
  const def = buildGen(spec);
  const st = makeSim(def, null);
  st.reset(0);
  if (st.setEngine) for (let i = 0; i < st.eng.length; i++) st.setEngine(i, { key: 'off' });
  for (let i = 0; i < 150; i++) st.step(1 / 60);
  const idOf = t => def.nodes.findIndex(n => n.tag === t);
  const iAx = idOf('AXLER') >= 0 ? idOf('AXLER') : idOf('AXLEC'), iTw = def.refs && def.refs.tw;
  const aglOf = i => st.p[i * 3 + 1] - st.r[i];
  const cg = st.cgPos();
  const mainX = iAx >= 0 ? st.p[iAx * 3] : NaN, axY = iAx >= 0 ? aglOf(iAx) : NaN;
  const twX = iTw != null && iTw >= 0 ? st.p[iTw * 3] : NaN;
  const noseOver = Math.atan2(cg[0] - mainX, Math.max(0.05, cg[1] - axY)) * 180 / Math.PI;
  const tri = def.spec && def.spec.gear && def.spec.gear.type === 'tricycle';
  return {
    gear: def.spec && def.spec.gear ? def.spec.gear.type : '?', mass: st.totalM,
    cgX: cg[0], cgY: cg[1], mainX, twX,
    cgMains: cg[0] - mainX, twCg: twX - cg[0], twShare: (cg[0] - mainX) / (twX - mainX),
    noseOver, tipBack: tri ? -noseOver : null,
    onWheels: iAx >= 0 && Math.abs(aglOf(iAx)) < 0.06 && iTw >= 0 && Math.abs(aglOf(iTw)) < 0.06,
  };
}

// the shakedown's four corners + half tanks as loaded
function rows(spec) {
  const S = buildGen(spec).spec;
  const out = [];
  const litresFull = (S.fuel && S.fuel.litres > 0) ? S.fuel.litres : 0;
  const litresRes = litresFull > 10 ? Math.max(4, 0.15 * litresFull) : litresFull;
  const seats = Math.max(1, S.seats | 0);
  const at = (label, fn) => { try { out.push(Object.assign({ corner: label }, stance(fn()))); } catch (e) { out.push({ corner: label, err: e.message }); } };
  at('half tanks as loaded', () => litresFull > 0 ? genSpecAtFuel(spec, litresFull / 2) : spec);
  if (S.cabin) {
    const corner = (occ, L) => () => { const cs = genSpecAtFuel(S, L); cs.cabin.pilots = 1; cs.cabin.pax = Math.max(0, occ - 1); cs.cabin.occupied = null; return cs; };
    at('solo \u00b7 full fuel', corner(1, litresFull));
    at('solo \u00b7 reserves', corner(1, litresRes));
    at('full cabin \u00b7 full fuel', corner(seats, litresFull));
    at('full cabin \u00b7 reserves', corner(seats, litresRes));
  }
  return out;
}

function line(label, r) {
  const f = (v, n) => v == null || !isFinite(v) ? '?' : (+v).toFixed(n == null ? 3 : n);
  if (r.err) return '  ' + label + ' | ' + r.corner + ' | threw: ' + r.err;
  return '  ' + label + ' | ' + r.corner.padEnd(24) + ' | ' + r.gear + ' m ' + f(r.mass, 0) + ' | cgX ' + f(r.cgX) + ' mainX ' + f(r.mainX) +
    ' twX ' + f(r.twX) + ' | cg-mains ' + f(r.cgMains) + ' tw-cg ' + f(r.twCg) + ' twShare ' + f(r.twShare) +
    ' | noseOver ' + f(r.noseOver, 1) + (r.tipBack != null ? ' tipBack ' + f(r.tipBack, 1) : '') + (r.onWheels ? '' : ' | NOT ON ITS WHEELS');
}

module.exports = { rows, stance, line };

if (require.main === module) {
  loadPanel();
  const LB = require(path.join(T, '_load_build.js'));
  const fs = require('fs');
  const json = process.argv.includes('--json'), all = [];
  for (const a of process.argv.slice(2)) {
    const m = /^--(file|spec|validated|arch)=(.+)$/.exec(a);
    if (!m) continue;
    let label = m[2], spec;
    try {
      if (m[1] === 'file') spec = LB.loadBuild(m[2]).spec;
      else if (m[1] === 'spec') spec = JSON.parse(fs.readFileSync(m[2], 'utf8'));
      else if (m[1] === 'validated') spec = LB.loadValidated(m[2]).spec;
      else {
        const D = require(path.join(T, '_cage_design.js'));
        const [key, mode] = m[2].split(':');
        const A = D.ARCHETYPES.find(x => x.key === key);
        if (!A) throw new Error('no archetype ' + key);
        spec = D.designBake(A.sel, A.over);
        if (mode === 'game') spec = LB.gameSpecFull({ v: spec.v, birth: 1, spec }).spec;
      }
    } catch (e) { console.log('  ' + label + ' | load threw: ' + e.message); continue; }
    const rs = rows(spec);
    if (json) all.push({ label, rows: rs });
    else for (const r of rs) console.log(line(label, r));
  }
  if (json) console.log(JSON.stringify(all, null, 1));
}
