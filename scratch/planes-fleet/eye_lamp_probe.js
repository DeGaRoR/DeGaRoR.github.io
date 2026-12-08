// eye_lamp_probe.js (WS-157, * Planes · fleet fixes, 8 Dec) - A FUNCTION BODY run in the page context by
// tools/_load_build.js (FLYDIY_JOIN_PROBE). For every cabin lamp the light layer placed: the clearance of its flange's
// rim (12 points, the light layer's own R and sink) under the LEVEL-2 sheet it was placed against (CAGE_UI.MS) and
// under the EYE SHEET the flight draws (cageSheet with eye variant 3, the default). Negative = the rim stands out.
const L = window.CAGE_LIGHT, UI = window.CAGE_UI, G2 = window.CAGE2;
if (!L || !L.sites) return { err: 'no light layer' };
const MS = UI && UI.MS;
if (!MS || !MS.V || !MS.F) return { err: 'no cage mesh' };
const k = (G2 ? G2.CAGE_UNIT : 1) * ((UI.P && UI.P.planeScale) || 1);
const GLASS = G2 && G2.CAGE_GLASS_MATS ? G2.CAGE_GLASS_MATS
  : new Set(['windshield', 'pilotWindow', 'pasengerWindow', 'drawnPane', 'skyWindows']);
// the level the page built MS at: the one whose plain sheet has MS's vertex count
let lvl = null, eye = null, tried = [];
for (const lv of [2, 1, 3]) {
  for (const step of ['crease', 1, 2]) {
    try {
      const m = G2.cageSheet(UI.P, { step, level: lv }).mesh;
      tried.push(lv + '/' + step + ':' + m.V.length);
      if (m.V.length === MS.V.length) { lvl = { lv, step }; break; }
    } catch (e) { tried.push(lv + '/' + step + ' threw ' + String(e.message).slice(0, 60)); }
  }
  if (lvl) break;
}
if (!lvl) return { err: 'no level matches MS (' + MS.V.length + ')', tried };
eye = G2.cageSheet(UI.P, { step: lvl.step, level: lvl.lv, eye: { variant: 3 } }).mesh;
const trisOf = M => {
  const T = [];
  for (const f of M.F) {
    if (f.v.length < 3 || GLASS.has(f.m)) continue;
    const pts = f.v.map(vi => [M.V[vi][0] * k, M.V[vi][1] * k, M.V[vi][2] * k]);
    for (let n = 1; n + 1 < pts.length; n++) T.push([pts[0], pts[n], pts[n + 1], f.m]);
  }
  return T;
};
const T2 = trisOf(MS), TE = trisOf(eye);
// the nearest surface over a point, straight up: the lowest face height above y - 5 cm whose xz triangle holds it
const over = (T, x, y, z) => {
  let best = null, mat = null;
  for (const [a, b, d, m] of T) {
    if (Math.max(a[1], b[1], d[1]) < y - 0.05 || Math.min(a[1], b[1], d[1]) > y + 0.4) continue;
    const dd = (b[2] - d[2]) * (a[0] - d[0]) + (d[0] - b[0]) * (a[2] - d[2]);
    if (Math.abs(dd) < 1e-12) continue;
    const l1 = ((b[2] - d[2]) * (x - d[0]) + (d[0] - b[0]) * (z - d[2])) / dd;
    const l2 = ((d[2] - a[2]) * (x - d[0]) + (a[0] - d[0]) * (z - d[2])) / dd;
    if (l1 < -1e-6 || l2 < -1e-6 || l1 + l2 > 1 + 1e-6) continue;
    const h = l1 * a[1] + l2 * b[1] + (1 - l1 - l2) * d[1] - y;
    if (h > -0.05 && (best === null || h < best)) { best = h; mat = m; }
  }
  return best === null ? null : { h: best, m: mat };
};
const nrm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const sizeK = Math.max(0.2, +UI.P.li_lampSize || 1);
const survey = (s, kind) => {
  const ax = nrm(s.ax || [0, -1, 0]), w = (L.LIGHTS && L.LIGHTS[kind] && L.LIGHTS[kind].w) || 0.06;
  const R = 1.34 * (w / 2) * sizeK, sink = 0.62 * (w / 2) * sizeK - 0.001;
  const q = [s.p[0] - ax[0] * sink, s.p[1] - ax[1] * sink, s.p[2] - ax[2] * sink];   // the flange's plane
  const u0 = Math.abs(ax[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = nrm([ax[1] * u0[2] - ax[2] * u0[1], ax[2] * u0[0] - ax[0] * u0[2], ax[0] * u0[1] - ax[1] * u0[0]]);
  const v = [ax[1] * u[2] - ax[2] * u[1], ax[2] * u[0] - ax[0] * u[2], ax[0] * u[1] - ax[1] * u[0]];
  let m2 = Infinity, mE = Infinity, miss2 = 0, missE = 0, on = null;
  for (let n = 0; n < 12; n++) {
    const t = 2 * Math.PI * n / 12, c = Math.cos(t) * R, sn = Math.sin(t) * R;
    const x = q[0] + u[0] * c + v[0] * sn, y = q[1] + u[1] * c + v[1] * sn, z = q[2] + u[2] * c + v[2] * sn;
    const a = over(T2, x, y, z), b = over(TE, x, y, z);
    if (a) { m2 = Math.min(m2, a.h); on = on || a.m; } else miss2++;
    if (b) mE = Math.min(mE, b.h); else missE++;
  }
  // the lens's own crown: the fitting's face point
  const f2 = over(T2, s.p[0], s.p[1], s.p[2]), fE = over(TE, s.p[0], s.p[1], s.p[2]);
  return { kind, rung: s.rung || null, p: s.p.map(x => +x.toFixed(3)), on, R: +R.toFixed(3),
           rimL2mm: isFinite(m2) ? +(m2 * 1000).toFixed(1) : null, rimEyeMm: isFinite(mE) ? +(mE * 1000).toFixed(1) : null,
           miss2, missE, faceL2mm: f2 ? +(f2.h * 1000).toFixed(1) : null, faceEyeMm: fE ? +(fE.h * 1000).toFixed(1) : null };
};
const S = L.sites, out = { level: lvl, nMS: MS.V.length, nEye: eye.V.length, lamps: [] };
if (S.flood) out.lamps.push(survey(S.flood, 'flood'));
for (const s of (S.pax || [])) out.lamps.push(survey(s, 'pax'));
return out;
