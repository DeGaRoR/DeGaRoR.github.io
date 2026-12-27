// ws665_ap.js (* Livery, 27 Dec, WS-665, A0's question after the pictures): does the cowl's front opening still sit
// round the spinner after engY moved? For one card + over-JSON: the spinner's centre height (hubY, world) and, on the
// cowl's front (its last 3 cm), the opening's edge on the centreline right above and right below the spinner
// (|x| < 1.5 cm): gapTop = edge above - hubY, gapBot = hubY - edge below. Plus what COWL_GEN says of the opening
// (aperture centres, cowl frame) and of the axis. Read-only, headless.
//   node ws665_ap.js <flyDiy dir> <build.json> [overJSON]   -> one JSON line
'use strict';
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(process.argv[2]), SH = require(path.join(ROOT, 'tools', '_scene_headless.js'));
const raw = JSON.parse(fs.readFileSync(path.resolve(ROOT, process.argv[3]), 'utf8')), spec = raw.spec || raw;
const over = JSON.parse(process.argv[4] || '{}');
const S = SH.sceneBuild(spec, { garage: spec, over }); const C = SH.context(), THREE = C.THREE; S.scene.updateMatrixWorld(true);
const v = new THREE.Vector3(), spin = [], cowl = [];
S.scene.traverse(o => {
  if (!o.isMesh || !o.geometry.attributes.position || o.visible === false) return;
  let lay = ''; for (let q = o; q; q = q.parent) if (/^cageLayer:/.test(q.name || '')) { lay = q.name.slice(10); break; }
  const nm = []; for (let q = o; q && q !== S.scene; q = q.parent) nm.push(q.name || ''); const N = nm.join('/');
  const into = lay === 'eng' && /spinner/i.test(N) ? spin : lay === 'cowl' ? cowl : null;
  if (!into) return;
  const pos = o.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); into.push([v.x, v.y, v.z]); }
});
const box = a => { const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const p of a) for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], p[k]); b[k + 3] = Math.max(b[k + 3], p[k]); } return b; };
const out = { over, nSpin: spin.length, nCowl: cowl.length };
if (spin.length && cowl.length) {
  const s = box(spin), cx = (s[0] + s[3]) / 2, cy = (s[1] + s[4]) / 2, c = box(cowl), zf = c[5];
  const fr = cowl.filter(p => p[2] > zf - 0.03 && Math.abs(p[0] - cx) < 0.015);
  let up = 1e9, dn = -1e9; for (const p of fr) { if (p[1] > cy && p[1] < up) up = p[1]; if (p[1] < cy && p[1] > dn) dn = p[1]; }
  out.hubY = +cy.toFixed(4); out.spinR = +((s[4] - s[1]) / 2).toFixed(4); out.cowlFrontZ = +zf.toFixed(3);
  out.gapTop = up < 1e9 ? +(up - cy).toFixed(4) : null; out.gapBot = dn > -1e9 ? +(cy - dn).toFixed(4) : null;
}
try {
  const G = (C.ctx || {}).COWL_GEN;
  if (G) { const ax = G.axisXY(); out.axisY = +ax.y.toFixed(4); out.apOffY = G.P.apOffY; out.apMode = G.P.apMode;
    out.ap = G.apertureList().map(o => [+o.cx.toFixed(4), +o.cy.toFixed(4), +o.w.toFixed(4), +o.h.toFixed(4)]); }
} catch (e) { out.genErr = String(e.message || e).slice(0, 120); }
console.log(JSON.stringify(out));
