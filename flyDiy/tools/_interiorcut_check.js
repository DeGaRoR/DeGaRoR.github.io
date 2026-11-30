// GATE INTERIORCUT — THE CABIN'S LINING MEETS EVERY DRAWN WINDOW ON ITS TRUE OUTLINE (WS-084, EDITOR-WINS 8, 30 Nov)
//
//   node tools/_interiorcut_check.js              -> "GATE INTERIORCUT: PASS|FAIL"
//   node tools/_interiorcut_check.js --selftest   -> prove the check goes red on a quad-only lining
//   node tools/_interiorcut_check.js --verbose    -> every window's numbers
//   node tools/_interiorcut_check.js --file <build.json>  -> the same checks on one build (any path; e.g. a user's card)
//
// The user, 30 Nov (the Cessna's back windows): "the issue with the coarse cut of the interior by the drawn windows
// remains, didn't we already fix that? Let's fix that once for good". The register's WS-084: "Window cutouts are clean
// on the exterior but very blocky on interior surfaces ... Fix the interior cutting algorithm generally, not just
// individual presets." The cause: the window knife leaves triangles and n-gons round every drawn window, and the
// metal, wood, cloth, door and headliner linings copied quads only (the composite shell alone took n-gons, LINER-NGON
// 17 Nov) - each lining stopped at the last whole quad, a stepped hole with the skin's bare back in it.
//
// THE CHECK, per drawn window and side, on the planes the user named (the Cessna list:50, the Velis-type Electric
// trainer list:61, the Chinook list:8, the shed's stock Chinook card): walk the pane's outline (its boundary edges, a
// sample every ~8 mm), step OFF it onto the skin by 3, 10 and 25 mm (in the skin's plane, away from the pane), and
// cast a ray inward through the skin there. Where the ray meets skin (not glass, not another opening), a LINING face
// must stand behind it within 8 cm. A quad-stepped lining leaves the fringe uncovered (a cage cell is 5-10 cm): those
// rays meet skin and no lining. PASS = every such ray finds the lining (0 misses) on every window.
// WS-125 rides here too: no padded headliner slab below the cabin's mid height (the ledge under the back windows).
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const BJ = require('./_bake_joined.js'), LB = require('./_load_build.js');
BJ.loadPanel();
const W = global.window, C2 = W.CAGE2;
const args = process.argv.slice(2), VERB = args.includes('--verbose'), SELF = args.includes('--selftest');

const LINM = new Set(['toele', 'plywood', 'cloth', 'composite', 'cabWall', 'headliner', 'doorPanel', 'woodFrame']);
const SKIN = /^(body|ceilingLoop|floorLoop|waistband|taper|reveal|pillar[A-Za-z]*)$/;
const GLASS = new Set(['windshield', 'pilotWindow', 'pasengerWindow', 'drawnPane', 'skyWindows']);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

function sheetOfSpec(spec) {
  const out = C2.cageSheet(spec.stock ? spec.cage : C2.cageFromSpec(spec));
  return out.mesh;
}
function specOfFile(rel) {
  const doc = JSON.parse(fs.readFileSync(path.resolve(ROOT, rel), 'utf8')); const s0 = doc.spec || doc;
  return LB.gameSpecFull({ v: s0.v, birth: 1, spec: s0 }).spec;
}
function specOfStock(name) {
  const P = W.CAGE_PAGE && W.CAGE_PAGE.presets && W.CAGE_PAGE.presets[name];
  if (!P) throw new Error('no stock preset ' + name);
  const base = P._base === 'template' ? C2.cageDefaults() : Object.assign({}, C2.CAGE_PARAMS || {}, (W.CAGE_PAGE && W.CAGE_PAGE.defaults) || {});
  const cage = Object.assign(base, P); delete cage._base;
  return { cage, stock: 1 };
}

// one triangle soup per class, with a coarse grid on (y, z) for the rays (they run along x, nearly)
function tris(sh, keep) {
  const T = [];
  for (const f of sh.F) {
    if (!f.v || f.v.length < 3 || !keep(f)) continue;   // (a door's faces too: its glass is the window, its skin is lined)
    const P = f.v.map(i => sh.V[i]);
    for (let k = 1; k + 1 < P.length; k++) T.push([P[0], P[k], P[k + 1]]);
  }
  return T;
}
function hitT(o, d, T, tMax) {
  let best = null;
  for (const [a, b, c] of T) {
    const e1 = sub(b, a), e2 = sub(c, a), p = crs(d, e2), det = dot(e1, p);
    if (Math.abs(det) < 1e-14) continue;
    const t0 = sub(o, a), u = dot(t0, p) / det; if (u < -1e-9 || u > 1 + 1e-9) continue;
    const q = crs(t0, e1), v = dot(d, q) / det; if (v < -1e-9 || u + v > 1 + 1e-9) continue;
    const t = dot(e2, q) / det; if (t >= 0 && t <= tMax && (best == null || t < best)) best = t;
  }
  return best;
}
function near(T, c, r) {
  return T.filter(([a, b, c2]) => {
    for (const p of [a, b, c2]) if (Math.abs(p[0] - c[0]) < r && Math.abs(p[1] - c[1]) < r && Math.abs(p[2] - c[2]) < r) return true;
    return false;
  });
}

// the drawn panes: knife glass, grouped by shared vertices; each group's boundary loop
function panes(sh) {
  const fs2 = sh.F.filter(f => f.knife && GLASS.has(f.m) && !f.cutOff && f.v.length >= 3);
  const byV = new Map(); fs2.forEach((f, i) => { for (const v of f.v) { if (!byV.has(v)) byV.set(v, []); byV.get(v).push(i); } });
  const seen = new Uint8Array(fs2.length), groups = [];
  for (let i = 0; i < fs2.length; i++) {
    if (seen[i]) continue; const g = [], q = [i]; seen[i] = 1;
    while (q.length) { const j = q.pop(); g.push(fs2[j]); for (const v of fs2[j].v) for (const k of byV.get(v)) if (!seen[k]) { seen[k] = 1; q.push(k); } }
    groups.push(g);
  }
  return groups.map(g => {
    const use = new Map();
    for (const f of g) for (let e = 0; e < f.v.length; e++) {
      const a = f.v[e], b = f.v[(e + 1) % f.v.length], k = a < b ? a + '|' + b : b + '|' + a;
      use.set(k, (use.get(k) || 0) + 1);
    }
    const edges = [...use].filter(([, n]) => n === 1).map(([k]) => k.split('|').map(Number));
    let n = [0, 0, 0], c = [0, 0, 0], cn = 0;
    for (const f of g) { const P = f.v.map(i => sh.V[i]);
      for (let k = 0; k < P.length; k++) { const a = P[k], b = P[(k + 1) % P.length];
        n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); }
      for (const p of P) { c = add(c, p); cn++; } }
    c = mul(c, 1 / cn); n = nrm(n);
    if (n[0] * Math.sign(c[0] || 1) < 0) n = mul(n, -1);   // outward: away from the centre line
    return { edges, n, c };
  });
}

const OFF = [0.004, 0.013, 0.034];     // cage units off the outline (~3, 10, 25 mm)
const DEPTH = 0.11;                    // a lining within ~8 cm behind the skin
function measure(sh) {
  // the SKIN: the shell's own sections (never the structure behind it - a frame tube, the dash, the firewall)
  const skinT = tris(sh, f => SKIN.test(f.m || '') && !f.lin && !f.back && !f.paneEdge);
  const glassT = tris(sh, f => GLASS.has(f.m));
  const linT = tris(sh, f => LINM.has(f.m));
  const res = [];
  for (const w of panes(sh)) {
    const R = 0.6;
    const sT = near(skinT, w.c, R), gT = near(glassT, w.c, R), lT = near(linT, w.c, R);
    let rays = 0, miss = 0; const at = [];
    for (const [ia, ib] of w.edges) {
      const A = sh.V[ia], B = sh.V[ib], L = Math.hypot(...sub(B, A)), k = Math.max(1, Math.round(L / 0.011));
      for (let s = 0; s < k; s++) {
        const p = add(A, mul(sub(B, A), (s + 0.5) / k));
        let out = sub(p, w.c); out = nrm(sub(out, mul(w.n, dot(out, w.n))));
        for (const off of OFF) {
          const q = add(p, mul(out, off)), o = add(q, mul(w.n, 0.06)), d = mul(w.n, -1);
          const tS = hitT(o, d, sT, 0.12); if (tS == null) continue;          // no skin there (an edge, another opening)
          const tG = hitT(o, d, gT, 0.12); if (tG != null && tG <= tS + 1e-4) continue;   // glass first: still the window
          rays++;
          const tL = hitT(o, d, lT, tS + DEPTH);
          if (tL == null || tL < tS - 0.002) { miss++; if (at.length < 3) at.push(q.map(x => x.toFixed(3)).join(',')); }
        }
      }
    }
    res.push({ c: w.c, rays, miss, at });
  }
  // WS-125: the padded headliner's slab (headliner, not a back copy) lowest centre vs the cabin's mid height
  return res;
}

const PLANES = [
  { key: 'list:50 Cessna 172', spec: () => specOfFile('builds/cessna172r_2026-11-08.json') },
  { key: 'list:61 Electric trainer (the Velis type)', spec: () => specOfFile('builds/candidates/electric_trainer.json') },
  { key: 'list:8 Chinook', spec: () => specOfFile('builds/chinook_2026-09-21_corrected.json') },
  { key: 'stock chinook', spec: () => specOfStock('chinook') },
];

const fi = args.indexOf('--file');
if (fi >= 0) { const f = args[fi + 1]; PLANES.length = 0; PLANES.push({ key: path.basename(f), spec: () => specOfFile(path.resolve(f)) }); }

let fail = 0;
function verdict(name, ok, msg) { console.log('  ' + (ok ? 'ok  ' : 'FAIL') + ' ' + name + (msg ? ' - ' + msg : '')); if (!ok) fail++; }

if (SELF) {
  // a quad-only lining (the master before WS-084) must go red: drop every lining copy of a non-quad skin face
  const spec = PLANES[0].spec(); const sh = sheetOfSpec(spec);
  const keep = sh.F.filter(f => !(LINM.has(f.m) && f.v.length !== 4));
  const r = measure(Object.assign({}, sh, { F: keep }));
  const miss = r.reduce((a, w) => a + w.miss, 0);
  verdict('selftest: a lining without the knife\'s polygons is caught', miss > 0, miss + ' rays met bare skin');
} else {
  for (const P of PLANES) {
    let spec; try { spec = P.spec(); } catch (e) { verdict(P.key, false, 'could not load: ' + e.message); continue; }
    const sh = sheetOfSpec(spec), r = measure(sh);
    const rays = r.reduce((a, w) => a + w.rays, 0), miss = r.reduce((a, w) => a + w.miss, 0);
    if (VERB) for (const w of r) console.log('    window at', w.c.map(x => x.toFixed(2)).join(','), 'rays', w.rays, 'miss', w.miss, w.at.join(' '));
    if (!r.length) { console.log('  --   ' + P.key + ': no drawn window'); continue; }
    verdict(P.key + ': the lining meets the drawn windows', miss === 0,
      r.length + ' window sides, ' + rays + ' rays through the skin round them, ' + miss + ' met bare skin');
    // WS-125: no padded headliner slab under the cabin's mid height (a ledge under the glass taken for ceiling)
    const cs = C2.cageSpec(spec.cage); const V = sh.V;
    let crown = -1e9, low = 1e9;
    for (const f of sh.F) if (f.m === 'headliner') for (const i of f.v) crown = Math.max(crown, V[i][1]);
    for (const f of sh.F) if (f.m === 'headliner' && !f.back && !f.lin) { const cy = f.v.reduce((a, i) => a + V[i][1], 0) / f.v.length; low = Math.min(low, cy); }
    if (crown > -1e8 && low < 1e8 && cs.bandY != null)
      verdict(P.key + ': no headliner slab under the glass (WS-125)', low >= (cs.bandY + crown) / 2 - 0.02,
        'lowest slab face ' + low.toFixed(3) + ', the cabin\'s mid height ' + ((cs.bandY + crown) / 2).toFixed(3));
  }
}
console.log('GATE INTERIORCUT: ' + (fail ? 'FAIL' : 'PASS'));
process.exitCode = fail ? 1 : 0;
