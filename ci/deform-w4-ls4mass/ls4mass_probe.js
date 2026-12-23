// ls4mass_probe.js - deform-w4-ls4mass (probe only). Run from flyDiy/ of a BUILT worktree:
//   node <path>/ls4mass_probe.js <out.json> <build file> [<build file> ...]
// Each build: tools/_load_build.js loadBuild (the game's load door), C.buildGen(C.genMigrateSpec(spec)), C.genShakedown(def)
// (its `empty` / `payload` = the ledger's non-payload / payload rows, 64_gen_build.js; its Sw, span).
// THE CORE IS COMPILED IN MEMORY (tools/flight_core.js read, edited, Module._compile; nothing on disk changes) with hooks in
// 61_gen_frame.js's billing: (1) a MEMBER's mass (the `bill(2 * h, ...)` after "half to each end": section, class, its two end
// nodes' tags, length, kg), (2) a COVER panel (`bill(m, m * MB.price)` in cover(): section, area, kg), (3) a POINT mass
// (pt(i, m): section, node tag, kg); and a reset where the ledger is made (`const ledger = {};`), so the log is the last
// frame pass's (the gauge's pass 2). globalThis.GEN_MASS_TRACE = 1 also has the ledger keep each section's node kilos.
'use strict';
const path = require('path'), fs = require('fs'), Module = require('module');
const ROOT = process.cwd(), T = path.join(ROOT, 'tools');
const LB = require(path.join(T, '_load_build.js'));
let src = fs.readFileSync(path.join(T, 'flight_core.js'), 'utf8');
const EDITS = [
  ['  const ledger = {};', '  const ledger = {}; if (globalThis.__LMreset) globalThis.__LMreset();'],
  ['      bill(2 * h, 2 * h * MM.price);          // ...and priced as it (G179)',
   '      if (globalThis.__LM) globalThis.__LM({ t: "mem", sec: SEC, cls, ta: nodes[a].tag, tb: nodes[b].tag, dz: Math.abs(P[a][2] - P[b][2]), dx: Math.abs(P[a][0] - P[b][0]), dy: Math.abs(P[a][1] - P[b][1]), L, web: !!(opt && opt.web), strut: (opt && opt.strut) || null, m: 2 * h });\n      bill(2 * h, 2 * h * MM.price);          // ...and priced as it (G179)'],
  ['    for (const i of ids) nodes[i].m += per;\n    bill(m, m * MB.price);',
   '    for (const i of ids) nodes[i].m += per;\n    if (globalThis.__LM) globalThis.__LM({ t: "cover", sec: SEC, area, m });\n    bill(m, m * MB.price);'],
  ['  const pt = (i, m) => { nodes[i].m += m; bill(m, 0); };',
   '  const pt = (i, m) => { nodes[i].m += m; if (globalThis.__LM) globalThis.__LM({ t: "pt", sec: SEC, tag: nodes[i].tag, m, at: ((new Error().stack.split(\"\\n\")[2] || \"\").match(/:(\\d+):\\d+\\)?$/) || [])[1] }); bill(m, 0); };'],
];
for (const [o, n] of EDITS) { const k = src.split(o).length - 1; if (k !== 1) throw new Error('anchor found ' + k + ' times: ' + o.slice(0, 60)); src = src.replace(o, () => n); }
const fn = path.join(T, 'flight_core_ls4mass');
const m = new Module(fn, module); m.filename = fn; m.paths = Module._nodeModulePaths(T); m._compile(src, fn);
const C = m.exports;
globalThis.GEN_MASS_TRACE = 1;
const out = {};
const WT = new Set(['WF', 'WR', 'WB', 'WB2']);
for (const file of process.argv.slice(3)) {
  let log = [];
  globalThis.__LMreset = () => { log = []; };
  globalThis.__LM = e => log.push(e);
  const lb = LB.loadBuild(file);
  const def = C.buildGen(C.genMigrateSpec(lb.spec));
  const sh = C.genShakedown(def, { corners: false });
  const led = def.parts.ledger, R = { file, name: lb.name, loadErrors: lb.errors || null, spec: {} };
  R.empty = sh.empty; R.payload = sh.payload; R.mass = sh.mass != null ? sh.mass : null; R.Sw = sh.Sw; R.span = sh.span;
  R.nodeSum = def.nodes.reduce((a, n) => a + n.m, 0);
  R.ledger = {}; for (const k in led) R.ledger[k] = { mass: led[k].mass, payload: !!led[k].payload, nodeKg: (led[k].nodeM || []).reduce((a, x) => a + x[1], 0) };
  const sp = lb.spec; R.spec.meta = sp.meta || null; R.spec.material = sp.material || (sp.fuselage && sp.fuselage.material) || null;
  R.spec.wingMat = (sp.wings || []).map(w => w && (w.material || null)); R.spec.water = sp.water || sp.ballast || null;
  // strips: the wing area the solver flies (sum of 'wing' strips) and the span (max |z| of wing strips' ends, x2)
  let Sstr = 0, zmax = 0; for (const st of def.strips) if (st.kind === 'wing') { Sstr += st.area; for (const k of ['a', 'b', 'p0', 'p1']) if (st[k] && st[k].length === 3) zmax = Math.max(zmax, Math.abs(st[k][2])); }
  R.SwStrips = Sstr;
  // the billing log, per section
  const bySec = {};
  for (const e of log) {
    const S = bySec[e.sec] || (bySec[e.sec] = { mem: 0, cover: 0, coverA: 0, pt: 0, n: 0, memCls: {}, wing: {} });
    if (e.t === 'mem') { S.mem += e.m; S.memCls[e.cls] = (S.memCls[e.cls] || 0) + e.m;
      let c;
      if (e.strut) c = 'strut:' + e.strut;
      else if (WT.has(e.ta) && WT.has(e.tb)) c = (e.ta === e.tb && e.dz > Math.max(e.dx, e.dy)) ? 'spanwise ' + e.ta + '-' + e.tb + ' (spar caps)' : 'chordwise / web ' + [e.ta, e.tb].sort().join('-') + (e.web ? ' (web)' : '');
      else c = 'other member ' + [e.ta || '?', e.tb || '?'].sort().join('-') + (e.web ? ' (web)' : '');
      S.wing[c] = (S.wing[c] || 0) + e.m; }
    else if (e.t === 'cover') { S.cover += e.m; S.coverA += e.area; }
    else if (e.t === 'pt') { S.pt += e.m; const c = 'point ' + (e.tag || '?') + ' @' + e.at; S.wing[c] = (S.wing[c] || 0) + e.m; }
    S.n++;
  }
  R.bySec = bySec;
  out[file] = R;
  console.log(file, lb.name, 'empty', sh.empty.toFixed(2), 'payload', sh.payload.toFixed(2), 'wings', led.wings && led.wings.mass.toFixed(2), 'Sw', sh.Sw, 'span', sh.span);
}
// the compiled core's lines named by the pt() calls, for the reader
const lines = src.split('\n'), at = {}; for (const R of Object.values(out)) for (const S of Object.values(R.bySec)) for (const c of Object.keys(S.wing)) { const mm = c.match(/@(\d+)$/); if (mm) at[mm[1]] = lines[+mm[1] - 1].trim().slice(0, 200); }
for (const R of Object.values(out)) R.ptLines = at;
fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 1));
console.log('PROBE-END');
