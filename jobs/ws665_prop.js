// ws665_prop.js (* Livery, 27 Dec, WS-665): for one card + over-JSON, where the propeller stands - the hub centre, the tip
// radius, the tip's clearance over the lowest wheel, and the spinner's offset from the cowl's front ring (so an engY move
// says how far the propeller drops and whether the spinner still sits in the cowl's nose). Read-only, headless.
//   node ws665_prop.js <flyDiy dir> <build.json> [overJSON]   -> one JSON line
'use strict';
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(process.argv[2]), SH = require(path.join(ROOT, 'tools', '_scene_headless.js'));
const raw = JSON.parse(fs.readFileSync(path.resolve(ROOT, process.argv[3]), 'utf8')), spec = raw.spec || raw;
const over = JSON.parse(process.argv[4] || '{}');
const S = SH.sceneBuild(spec, { garage: spec, over }); const THREE = SH.context().THREE; S.scene.updateMatrixWorld(true);
const v = new THREE.Vector3(), blade = [], spin = [], cowl = [], gear = [];
S.scene.traverse(o => {
  if (!o.isMesh || !o.geometry.attributes.position || o.visible === false) return;
  let lay = ''; for (let q = o; q; q = q.parent) if (/^cageLayer:/.test(q.name || '')) { lay = q.name.slice(10); break; }
  const nm = []; for (let q = o; q && q !== S.scene; q = q.parent) nm.push(q.name || ''); const N = nm.join('/');
  const into = lay === 'eng' && /blade|prop/i.test(N) && !/spinner|hub/i.test(N) ? blade : lay === 'eng' && /spinner/i.test(N) ? spin
             : lay === 'cowl' ? cowl : lay === 'gear' ? gear : null;
  if (!into) return;
  const pos = o.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); into.push([v.x, v.y, v.z]); }
});
const box = a => { const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const p of a) for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], p[k]); b[k + 3] = Math.max(b[k + 3], p[k]); } return b; };
const out = { over, nBlade: blade.length, nSpin: spin.length, nCowl: cowl.length, nGear: gear.length };
if (spin.length && blade.length) {
  const s = box(spin), cx = (s[0] + s[3]) / 2, cy = (s[1] + s[4]) / 2;
  let R = 0; for (const p of blade) R = Math.max(R, Math.hypot(p[0] - cx, p[1] - cy));
  out.hubY = +cy.toFixed(4); out.tipR = +R.toFixed(4);
  if (gear.length) { const g = box(gear); out.wheelBot = +g[1].toFixed(4); out.tipClear = +(cy - R - g[1]).toFixed(4); }
  if (cowl.length) {
    const c = box(cowl), zf = c[5], fr = cowl.filter(p => p[2] > zf - 0.02), b = box(fr);
    out.cowlFrontY = +((b[1] + b[4]) / 2).toFixed(4); out.spinOffCowl = +(cy - (b[1] + b[4]) / 2).toFixed(4);
    out.cowlZ = [+c[2].toFixed(3), +c[5].toFixed(3)]; out.cowlHalfWmax = +(Math.max(-c[0], c[3])).toFixed(4);
  }
}
console.log(JSON.stringify(out));
