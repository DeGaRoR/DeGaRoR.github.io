// SCRATCH, never for master (* Planes, 10 Dec). CAN A TAILDRAGGER STILL START A TURN FROM STANDSTILL?
//   node tools/_scratch_fin_turn.js [list nos]     default: every official plane whose third contact stands aft of the mains
// The plane stands at HOME, calm air, tailwheel straight, 2 s on the brakes. Then, by hand, no autopilot: full rudder, the stick back (0.6), the throttle to full in 0.5 s, held to 3 s, closed in 0.5 s; watched to 6 s.
// HANDS: L / R = full left / right rudder, no brake; Lb / Rb = the same with the inner brake fully on; none = the same burst with the rudder centred (what the engine alone does).
// COLUMNS: today; place = the rudder's low part (measure.areaKeel) taken off the fin's strips and flown on the tail post at its drawn height; + narrow = the jet full to 0.604 R, nothing beyond 0.904 R;
// + fade = 1 - (d / 1.12 R)^2, both on the jet's SPEED, d from the nearest jet's centre, the tail-down drift of the jet included, each step.
// The core is untouched: only the strips' list and their own wash are changed. Full own strength, no certificate (a break is reported).
'use strict';
const fs = require('fs'), path = require('path'), T = __dirname, G = 180 / Math.PI, r = (x, n) => (x == null || !isFinite(x) ? '-' : (+x).toFixed(n == null ? 1 : n));
process.env.FLYDIY_JOIN_PROBE = path.join(T, '_scratch_fin_probe.js');
const C = require('./flight_core.js'), J = require('./_load_build.js'); process.chdir(path.join(T, '..'));
const L = JSON.parse(fs.readFileSync('builds/lists/plane_lists.json', 'utf8')), rows = L.planes || L.rows || Object.values(L).find(Array.isArray), off = JSON.parse(fs.readFileSync('builds/lists/official_planes.json', 'utf8')).rows;
const IN = require('./island_node.js'), fx = path.join(T, 'fixtures', 'island_jolene.json'), W = IN.islandWorld('jolene', { premises: fs.existsSync(fx) ? fs.readFileSync(fx, 'utf8') : null }); W.wind = () => [0, 0, 0];
const yAt = (d, i) => d.nodes[i].p[1], tagOf = q => q.tag || q.name || '', KIND = { 0: 'none (not a steered tail contact)', 1: 'steered by the rudder, breaks out to swivel', 2: 'lockable: flown UNLOCKED, free', 3: 'fixed straight', 4: 'skid' };

// each engine's axis: the mean of its own nodes
function axes(d) { const E = d.refs.engine || [], O = d.refs.engineOf || E.map(() => 0), m = {}; E.forEach((i, j) => { const q = m[O[j]] = m[O[j]] || [0, 0, 0, 0], p = d.nodes[i].p; q[0] += p[0]; q[1] += p[1]; q[2] += p[2]; q[3]++; }); return Object.values(m).map(q => [q[0] / q[3], q[1] / q[3], q[2] / q[3]]); }
// the fin's strips cut in 12, each with its height
function pieces(d, col, low) {
  const N = 12, out = [], fin = d.strips.filter(s => s.kind === 'fin'), tot = fin.reduce((a, s) => a + s.area, 0), K = col === 'today' || !low ? 0 : low.K;
  for (const s of d.strips) { if (s.kind !== 'fin') { out.push(s); continue; } if (!s.w || s.w.length !== 4) throw new Error('a fin strip of ' + (s.w && s.w.length) + ' nodes');
    const [a, b, c, e] = s.w, lo = (yAt(d, a[0]) * a[1] + yAt(d, c[0]) * c[1]) / (a[1] + c[1]), hi = (yAt(d, b[0]) * b[1] + yAt(d, e[0]) * e[1]) / (b[1] + e[1]);
    for (let j = 0; j < N; j++) { const u = (j + 0.5) / N, y = lo + (hi - lo) * u, w = [[a[0], 2 * a[1] * (1 - u)], [b[0], 2 * b[1] * u], [c[0], 2 * c[1] * (1 - u)], [e[0], 2 * e[1] * u]]; out.push(Object.assign({}, s, { area: s.area / N * (1 - K / tot), w, __fin: 1, __y: y, __z: w.reduce((q, [i, g]) => q + d.nodes[i].p[2] * g, 0), __x: w.reduce((q, [i, g]) => q + d.nodes[i].p[0] * g, 0), __w0: s.wash })); } }
  if (K > 0) { const yT = yAt(d, low.T), yB = yAt(d, low.B), u = (low.y - yB) / (yT - yB); out.push({ kind: 'fin', side: 1, t: 0.5, area: K, chord: fin[0].chord, wash: fin[0].wash, w: [[low.T, u], [low.B, 1 - u]], __fin: 1, __y: low.y, __z: 0, __x: d.nodes[low.T].p[0], __w0: fin[0].wash }); }
  const sum = out.filter(s => s.__fin).reduce((a, s) => a + s.area, 0); if (Math.abs(sum - tot) > 1e-6 * tot) throw new Error('the fin\'s area moved: ' + sum + ' against ' + tot);
  return out;
}
function turn(d, col, hand, low) {
  const strips = pieces(d, col, low), F = strips.filter(s => s.__fin), AX = axes(d), R = d.params.prop.D / 2, def = Object.assign({}, d, { strips, params: Object.assign({}, d.params, { damage: true }) }), s = C.makeSim(def, W), a = W.aerodromes.find(q => q.id === 'HOME'), k = -0.2 * a.len;
  s.reset(0); if (s.stance) s.stance(); C.placeAtLineup(s, a, { x: a.x + k * Math.cos(a.hdg), z: a.z + k * Math.sin(a.hdg), hdg: a.hdg }, W, def.refs);
  for (let i = 0; i < s.eng.length; i++) s.setEngine(i, { key: 'both', running: true });
  const free = (d.params.twMode || 1) === 2; for (let i = 0; i < 120; i++) { s.ctl.brake = 1; s.step(1 / 60); } s.ctl.brake = 0; if (free) s.ctl.twLock = 0;
  const sg = /^L/.test(hand) ? 1 : /^R/.test(hand) ? -1 : 0, hdg = () => { const X = s.axes()[0]; return Math.atan2(-X[2], -X[0]); }, h0 = hdg(), c0 = Array.from(s.cgPos()); let hp = h0, tu = 0, at3 = null, ten = null, seen = 0, vmax = 0, breakAt = null;
  for (let i = 0; i < 360; i++) { const t = i / 60, X = s.axes()[0], v = s.cgVel(), V = Math.max(0, -(v[0] * X[0] + v[1] * X[1] + v[2] * X[2])), w = Math.max(0, (s.out && s.out.wash) || 0), sp = -X[1];
    s.ctl.thr = t < 0.5 ? t / 0.5 : t < 3 ? 1 : Math.max(0, 1 - (t - 3) / 0.5); s.ctl.dr = sg * Math.min(1, t / 0.25); s.ctl.de = 0.6; s.ctl.brakeD = /b$/.test(hand) ? sg : 0;   // brakeD > 0 = the wheel at +z = the left one (forward is -x, y up)
    if (col === 'narrow' || col === 'fade') for (const q of F) { let f = 0; for (const e of AX) { const up = Math.abs(q.__x - e[0]) * V * sp / (V * Math.sqrt(Math.max(0, 1 - sp * sp)) + w + 1e-6), D = Math.hypot(q.__y - e[1] - up, q.__z - e[2]) / R; f = Math.max(f, col === 'fade' ? Math.max(0, 1 - (D / 1.12) ** 2) : Math.max(0, Math.min(1, 1 - (D - 0.6036) / 0.3))); } q.wash = q.__w0 * f; }
    s.step(1 / 60); let h = hdg(), dh = h - hp; dh -= 2 * Math.PI * Math.round(dh / (2 * Math.PI)); tu += dh; hp = h; vmax = Math.max(vmax, V); if (ten == null && Math.abs(tu) * G >= 10) ten = t; if (i === 179) at3 = tu; seen = t; if (breakAt == null && s.damage().breaks) breakAt = t; }
  const c = s.cgPos(), D = s.damage(), X1 = s.axes()[0]; return { at3: at3 * G, at6: tu * G, ten, vmax, m: Math.hypot(c[0] - c0[0], c[2] - c0[2]), breakAt, bent: D.members || 0, strike: !!D.propStrike, up: -X1[1] * G, seen };
}
// the heading atan2(fz, fx) falls in a left turn (y up), so -1 makes left positive: the L and R columns are printed as turned TOWARDS THE RUDDER
const TURN = -1;
const list = process.argv[2] ? process.argv[2].split(',').map(Number) : off; let n1 = 0;
console.log('turned = degrees; for L / R towards the rudder (+) or against it (-), for none + = left. 3 s / 6 s, (seconds to 10 deg), distance m');
for (const n of list) { const q = rows.find(x => x.n === n); try {
    const LB = J.loadBuild(q.file), d = C.buildGen(LB.spec), g = d.refs, M = g.mains || [], mx = M.reduce((a, i) => a + d.nodes[i].p[0], 0) / (M.length || 1); if (!(g.tw >= 0) || !M.length || d.nodes[g.tw].p[0] < mx) { console.log('-- ' + n + ' ' + q.name + ': no tail contact, left out'); continue; }
    if (!d.strips.some(s => s.kind === 'fin' && s.wash > 0) || !d.params.prop || !(d.params.prop.Tstatic > 0)) { console.log('-- ' + n + ' ' + q.name + ': no propeller jet on its fin, left out'); continue; }
    const ti = d.nodes.findIndex(x => tagOf(x) === 'TPT'), bi = d.nodes.findIndex(x => tagOf(x) === 'TPB'), f = d.strips.filter(s => s.kind === 'fin'), ys = f.flatMap(s => s.w.map(([i]) => yAt(d, i))), tY = Math.max(...ys), root = Math.min(...ys); let P = null, low = null; try { P = JSON.parse(LB.probe); } catch (e) {}
    const K = P && P.measure ? P.measure.areaKeel || 0 : 0; if (K > 1e-4 && ti >= 0 && bi >= 0 && !d.nodes.some((x, i) => i > bi && tagOf(x) === 'TPB')) { let A = 0, S = 0; P.hist.forEach((x, i) => { const y = tY - (i + 0.5) * P.h; if (y < root) { A += x; S += x * y; } }); low = { K, T: ti, B: bi, y: A > 1e-6 ? S / A : root }; }
    n1++; const kind = d.params.twSteer > 0 || d.params.twMode === 4 ? d.params.twMode || 1 : 0; console.log('\n## ' + n + ' ' + q.name + ' | ' + r(d.nodes.reduce((a, x) => a + x.m, 0), 0) + ' kg | static thrust ' + r(d.params.prop.Tstatic, 0) + ' N | engines ' + axes(d).length + ' | tail contact: ' + (KIND[kind] || kind) + ', ' + r((d.params.twSteer || 0) * G, 0) + ' deg at full pedal | low part ' + (low ? r(K, 3) + ' m2' : P && P.measure ? 'none' : 'NOT MEASURED ' + String(LB.probe).slice(0, 80)));
    const day = {}; for (const col of low ? ['today', 'place', 'narrow', 'fade'] : ['today', 'narrow', 'fade']) { const o = [], got = {}; for (const hand of ['L', 'R', 'Lb', 'Rb', 'none']) { const x = got[hand] = turn(d, col, hand, low), sg = /^R/.test(hand) ? -1 : 1, w = v => r(v * sg * TURN, 0);
        o.push(hand + ' ' + w(x.at3) + ' / ' + w(x.at6) + ' (' + r(x.ten) + ') ' + r(x.m) + ' m' + (hand !== 'none' && x.at6 * sg * TURN < 10 ? ' under 10' + (col !== 'today' && day[hand] >= 10 ? ': LOST, today ' + r(day[hand], 0) : col !== 'today' ? ', today too (' + r(day[hand], 0) + ')' : '') : '') + (x.breakAt != null ? ' BREAKS at ' + r(x.breakAt) + ' s' : '') + (x.strike ? ' PROP STRIKE' : '') + (x.up < -3 ? ' NOSE DOWN ' + r(-x.up, 0) : '')); }
      console.log((col === 'today' ? 'today' : col === 'place' ? 'in place' : (low ? 'in place + ' : '+ ') + col).padEnd(18) + o.join(' | '));
      // THE RUDDER'S OWN SHARE (* Planes): each turn minus the centred run of the same column, towards the rudder; with the brake it is rudder + brake. The harder side is the one against the engine's swing
      const N3 = got.none.at3 * TURN, N6 = got.none.at6 * TURN, hard = N6 > 0 ? 'R' : 'L', own = h => { const g1 = /^R/.test(h) ? -1 : 1; return h + ' ' + r(g1 * (got[h].at3 * TURN - N3), 0) + ' / ' + r(g1 * (got[h].at6 * TURN - N6), 0); };
      console.log('   own share'.padEnd(18) + ['L', 'R', 'Lb', 'Rb'].map(own).join(' | ') + ' | the engine swings ' + (N6 > 0 ? 'left' : 'right') + ', the harder side is ' + hard + ': ' + r(got[hard].at3 * (hard === 'R' ? -1 : 1) * TURN, 0) + ' / ' + r(got[hard].at6 * (hard === 'R' ? -1 : 1) * TURN, 0));
      if (col === 'today') for (const h of ['L', 'R', 'Lb', 'Rb']) day[h] = got[h].at6 * (/^R/.test(h) ? -1 : 1) * TURN; }
  } catch (e) { console.log('## ' + n + ' ' + (q && q.name) + ' FAILED ' + String(e.stack || e).slice(0, 400)); } }
console.log('done ' + n1 + ' planes');
