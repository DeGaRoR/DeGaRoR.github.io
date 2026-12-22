// census_one.js <flyDiy root> <card.json>  -> one JSON line: the cockpit controls drawn + the options that imply them
// A0 fork COCKPIT study (22 Dec). The page's own layers (tools/_scene_headless.js) with the crew, panel and energy layers in.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = process.argv[2], FILE = process.argv[3];
const T = path.join(ROOT, 'tools');
const SH = require(path.join(T, '_scene_headless.js'));
for (const f of ['_bay_site.js', '_vessel_gen.js', '_vessel_mesh.js', '_cage_energy.js', '_cage_crew.js', '_panel_gen.js', '_cage_panel.js']) SH.EXCLUDE.delete(f);
const W = SH.context().ctx || SH.context().c || null;
SH.stubCanvas && SH.stubCanvas();
const cw = console.warn, ce = console.error, cl = console.log; console.warn = () => {}; console.error = () => {}; console.log = () => {};
let doc = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const spec = doc.spec && (doc.spec.cage || doc.spec.v) ? doc.spec : doc;
let S, err = null;
try { S = SH.sceneBuild(JSON.parse(JSON.stringify(spec)), { garage: spec, inGame: true }); } catch (e) { err = String(e && e.message || e).slice(0, 200); }
console.warn = cw; console.error = ce; console.log = cl;
const out = { file: path.relative(ROOT, FILE).replace(/\\/g, '/'), err };
if (S) {
  const P = S.P || {};
  const names = {};
  S.scene.traverse(o => {
    const n = o.name || '';
    const m = /^(edCtl_[A-Za-z]+\d*|edGauge_(?:gear|ski|flap)|edSwitch_[A-Za-z0-9]+|edConsole|edGear[A-Za-z]*)/.exec(n);
    if (!m) return;
    let vis = true; for (let q = o; q; q = q.parent) if (q.visible === false) { vis = false; break; }
    const k = m[1];
    names[k] = (names[k] || 0) + (vis ? 1 : 0);
  });
  // the panel switch row (the layout the panel layer published, if any)
  const PL = W && W.CAGE_PANEL && W.CAGE_PANEL.layout ? W.CAGE_PANEL.layout : null;
  const GG = W && W.GEAR_GEN && W.GEAR_GEN.brakeModel ? W.GEAR_GEN.brakeModel(P) : null;
  const flapsFitted = W && W.CAGE_FLAPS_FITTED ? !!W.CAGE_FLAPS_FITTED(P) : null;
  const retract = W && W.CAGE_GEAR_RETRACTABLE ? !!W.CAGE_GEAR_RETRACTABLE(P) : !!(+P.gearRetract);
  out.opt = {
    crewOn: +P.crewOn || 0, seatLayout: +P.seatLayout || 0, ctlStick: +P.ctlStick, ctlThr: +P.ctlThr, ctlPed: +P.ctlPed,
    flapsFitted, flapCtl: +P.flapCtl || 0, retract, gearSki: +P.gearSki || 0, gearFloats: +P.gearFloats || 0, fltAmph: +P.fltAmph || 0,
    hullOn: +P.hullOn || 0, wgBrake: +P.wgBrake || 0, engOn: +P.engOn || 0, engMount: +P.engMount || 0,
    brake: GG ? { on: !!GG.on, kind: GG.kind, ctl: GG.ctl } : null, consoleOn: +P.consoleOn || 0,
    twLock: (spec.gear && spec.gear.twMode === 'lock') || (S.spec && S.spec.gear && S.spec.gear.twMode === 'lock') ? 1 : 0,
    water: /"water"\s*:\s*true|"kind"\s*:\s*"water"/.test(JSON.stringify(spec.energy || spec.vessels || '')) ? 1 : 0,
    csProp: /"cs"\s*:\s*true|constant/.test(JSON.stringify((spec.engines || []).map(e => e.prop || e.propeller || {}))) ? 1 : 0,
    tow: /tow/i.test(Object.keys(P).filter(k => +P[k]).join(' ')) ? 1 : 0
  };
  out.drawn = names;
  const CR = W && W.CAGE_CREW;
  if (CR && CR.A) out.cab = { halfW: +(+CR.A.halfW || 0).toFixed(3), zBack: +(+CR.A.zBack || 0).toFixed(3), zDash: +(+CR.A.zDash || 0).toFixed(3), k: CR.A.k };
  const THREE = SH.context().THREE;
  const con = S.scene.getObjectByName('edConsole');
  if (con && THREE) { S.scene.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(con); if (isFinite(b.min.x)) {
    out.console = { w: +(b.max.x - b.min.x).toFixed(3), h: +(b.max.y - b.min.y).toFixed(3), l: +(b.max.z - b.min.z).toFixed(3) };
    // what stands INSIDE the console box (the flap lever and the hand brake sit on the centreline of a side-by-side)
    const inside = [];
    for (const nm of ['edCtl_flap', 'edCtl_brake', 'edCtl_fuel', 'edCtl_trim', 'edCtl_throttle']) {
      const o = S.scene.getObjectByName(nm); if (!o) continue;
      const c = new THREE.Box3().setFromObject(o); if (!isFinite(c.min.x)) continue;
      const ov = Math.max(0, Math.min(b.max.x, c.max.x) - Math.max(b.min.x, c.min.x)) * Math.max(0, Math.min(b.max.y, c.max.y) - Math.max(b.min.y, c.min.y)) * Math.max(0, Math.min(b.max.z, c.max.z) - Math.max(b.min.z, c.min.z));
      if (ov > 1e-6) inside.push(nm.replace('edCtl_', '') + ':' + (ov * 1e6).toFixed(0) + 'cm3');
    }
    out.console.inside = inside;
  } }
}
process.stdout.write(JSON.stringify(out) + '\n');
process.exit(0);
