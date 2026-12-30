#!/usr/bin/env node
// _gdslice_check.js - GATE GDSLICE (WS-859, Game 30 Dec): THE DIRT GRID MADE IN SLICES, NOT IN ONE STANDING PICTURE
//
// A0's row 4 (SMOOTH-BRUTUS-5): 0.55-0.73 s in ONE picture at the start of every flight, the plane standing - gdFrame's
// gdBuild (the 3080, 30 Dec: 698 ms at home, 735 ms at w14; gdGather's walk of every vertex and the voxels). After a garage
// boot the roll-out has no screen to hide it behind (tripPhase's plan is empty), so the grid is made in SLICES: gdFrame's own
// moment begins it (parked 0.5 s, or 1.5 s on mud), each picture gives it the room it has left (PACE's workAvg against the
// picture's length, 0.5-4 ms), and the grid is the one of its first slice's moment, to the byte.
// ws859-1's lesson (its gate read the text of a place no flight reaches): this gate RUNS the starts.
//
//   N  node, every run: GROUND_DEPOSIT.makeSteps against make() on a real-size aeroplane of triangles - the same grid to
//      the byte, and makeSteps truly yields (a slice is a few triangles); app.js's wiring by its text (gdFrame begins the
//      job at the park and steps it every picture, the first slice inside FLOWN_BAKE.withKept, the room 0.5-4 ms from PACE,
//      ?gdslice=0 the one-slice build, the one-shot gdBuild kept for the tools); SIX BREAKS of the sources run in EVERY run
//      and each must be caught (a break that no longer applies to the source is a FAIL - REDS 30 Dec)
//   P  the page (tools/_page_node.js: dev.html's own scripts, the virtual clock), three children, one page each:
//      home   a garage boot, Go: the roll-out lands, the plane stands - the grid made in >= 10 slices, none past 4.5 ms of
//             the page's clock, and the same bytes as the one-shot grid of the job's OWN moment (?gdcheck=1: gdJobStart takes a
//             one-shot gather in the same task as the first slice; a one-shot made later is another moment - the propeller
//             turns, the gear settles: the first door run, 30 Dec, 272 / 104 cells - printed as INFO with both origins and counts)
//      w14    the same from Forest Air Club (FLYDIY_ROUTE.spawn('w14') pressed in the shed, as the camp does)
//      neg    THE PLANTED NEGATIVE: home with ?gdslice=0 - one slice (the old one-picture build): the rule above must call
//             it red, or the gate is blind
//
//   node tools/_gdslice_check.js              the gate (N, then the three children one after the other; dev.html must be built)
//   node tools/_gdslice_check.js --no-page    N only
//   node tools/_gdslice_check.js --child home|w14|neg   one child, its JSON on stdout's last line
'use strict';
const fs = require('fs'), path = require('path');
const { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..');
const APP = path.join(ROOT, 'src', 'viewer', 'app.js'), GDP = path.join(ROOT, 'src', 'viewer', 'ground_deposit.js');
const opt = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true); };

// ---- N: the node part --------------------------------------------------------------------------------------------------
const loadGD = src => { const m = { exports: {} }; new Function('module', src)(m); return m.exports; };
// a real-size aeroplane in craft space (x lateral, y aft, z up): a fuselage tube, a wing slab, a tail, two tyres (part 2)
function plane() {
  const T = [], part = [], tri = (a, b, c, p) => { T.push(...a, ...b, ...c); part.push(p); };
  const R = 0.6, L = 7, nS = 64, nL = 80;
  for (let i = 0; i < nL; i++) for (let j = 0; j < nS; j++) {
    const y0 = -2 + L * i / nL, y1 = -2 + L * (i + 1) / nL, a0 = 2 * Math.PI * j / nS, a1 = 2 * Math.PI * (j + 1) / nS;
    const p = (y, a) => [R * Math.cos(a), y, 0.4 + R * Math.sin(a)];
    tri(p(y0, a0), p(y1, a0), p(y1, a1), 1); tri(p(y0, a0), p(y1, a1), p(y0, a1), 1);
  }
  for (const z of [1.1, 1.22]) for (let i = 0; i < 110; i++) for (let j = 0; j < 15; j++) {
    const x0 = -5.5 + 0.1 * i, y0 = -0.2 + 0.1 * j;
    tri([x0, y0, z], [x0 + 0.1, y0, z], [x0 + 0.1, y0 + 0.1, z], 1); tri([x0, y0, z], [x0 + 0.1, y0 + 0.1, z], [x0, y0 + 0.1, z], 1);
  }
  for (let i = 0; i < 30; i++) for (let j = 0; j < 10; j++) { const x0 = -1.5 + 0.1 * i, y0 = 4.4 + 0.06 * j;
    tri([x0, y0, 0.9], [x0 + 0.1, y0, 0.9], [x0, y0 + 0.06, 0.9], 1); tri([0, y0, 0.9 + 0.05 * i], [0, y0 + 0.06, 0.9 + 0.05 * i], [0, y0, 0.95 + 0.05 * i], 1); }
  for (const xw of [-1.2, 1.2]) for (let j = 0; j < 48; j++) { const a0 = 2 * Math.PI * j / 48, a1 = 2 * Math.PI * (j + 1) / 48, r = 0.25;
    for (const dx of [-0.08, 0.08]) tri([xw + dx, 0, -0.95], [xw + dx, r * Math.cos(a0), -0.95 + r * Math.sin(a0)], [xw + dx, r * Math.cos(a1), -0.95 + r * Math.sin(a1)], 2); }
  tri([-5.5, 0, 1.1], [5.5, 0.3, 1.1], [0, 6.5, 0.5], 1);   // (one long triangle: its lattice alone is thousands of marks)
  return { tris: Float32Array.from(T), part: Uint8Array.from(part) };
}
function nodePart(appSrc, gdSrc) {
  const out = [], yes = (ok, s) => { out.push((ok ? 'PASS ' : 'FAIL ') + s); return ok; };
  let GD = null; try { GD = loadGD(gdSrc); } catch (e) { yes(false, 'N0 ground_deposit.js loads (' + e.message + ')'); }
  if (GD) {
    const pl = plane(), o = { h: GD.DEF.h, zLow: -1.2 }, nT = pl.part.length;
    const A = GD.make(pl.tris, pl.part, o);
    let ok1 = !!(A && typeof GD.makeSteps === 'function'), ys = 0, B = null;
    if (ok1) { const g = GD.makeSteps(pl.tris, pl.part, o); let r; while (!(r = g.next()).done) ys++; B = r.value; }
    const same = ok1 && B && A.nx === B.nx && A.ny === B.ny && A.nz === B.nz && A.o.join() === B.o.join() && A.occupied === B.occupied && Buffer.compare(Buffer.from(A.occ), Buffer.from(B.occ)) === 0;
    yes(same, 'N1 makeSteps drained = make(): the same grid to the byte (' + (A ? A.nx + 'x' + A.ny + 'x' + A.nz + ', ' + A.occupied + ' airframe cells, ' + nT + ' triangles' : 'no grid') + ')');
    yes(ok1 && ys >= Math.floor(nT / 16) - 1, 'N2 makeSteps yields every 16 triangles (' + ys + ' yields for ' + nT + ' triangles)');
  }
  const has = (re, s) => yes(re.test(appSrc), s);
  has(/if \(GDX\.parkT > 0\.5 \|\| GDX\.mudT > 1\.5\) \{ GDX\.parkT = GDX\.mudT = -1e9; gdJobStart\(\); \}/, 'N3 gdFrame begins the job at its own moment (parked 0.5 s, or 1.5 s on mud) - not the one-picture gdBuild');
  has(/\n    if \(GDX\.job\) gdJobRun\(\);\n    if \(!GDX\.G && !GDX\.job && dt > 0 && model && gdCell\(\) > 0\) \{/, 'N4 gdFrame steps the job every picture, and never begins a second one while it runs');
  has(/const FBk = J\.n === 0 && window\.FLOWN_BAKE && window\.FLOWN_BAKE\.withKept, t0 = performance\.now\(\), end = t0 \+ gdRoom\(\);\n    let r;\n    try \{\n      r = FBk \? FBk\(\(\) => J\.g\.next\(\)\) : J\.g\.next\(\);\n      while \(!r\.done && performance\.now\(\) < end\) r = J\.g\.next\(\);/,
    'N5 the first slice runs inside FLOWN_BAKE.withKept (the parked meshes and their craft matrices taken there, as gdBuild); a slice ends at its room');
  has(/const GD_ROOM = \{ min: 0\.5, max: 4, share: 0\.9 \};/.test(appSrc) && /if \(typeof location !== 'undefined' && \/\[\?&\]gdslice=0\(&\|\$\)\/\.test\(location\.search\)\) return Infinity;\n    const PC = window\.FLYDIY_PACE, w = PC && PC\.workAvg \? PC\.workAvg\(\) : 0, f = PC && PC\.frameMs \? PC\.frameMs\(\) : 0;\n    if \(!\(w > 0\) \|\| !\(f > 0\)\) return GD_ROOM\.min;[^\n]*\n    return Math\.max\(GD_ROOM\.min, Math\.min\(GD_ROOM\.max, GD_ROOM\.share \* f - w\)\);/.test(appSrc) ? /./ : /$^/,
    'N6 the room: PACE\'s workAvg against the picture\'s length, 0.5-4 ms (the least before an average); ?gdslice=0 the one-slice build');
  has(/gat = yield\* gdGatherSteps\(U\);/.test(appSrc) && /const G = yield\* GROUND_DEPOSIT\.makeSteps\(gat\.tris, gat\.part, \{ h, zLow: gat\.zLow \}\);/.test(appSrc) && /\n    yield 0;\n/.test(appSrc) && /if \(\(t & 63\) === 63\) yield t;/.test(appSrc) ? /./ : /$^/,
    'N7 the build is the gather then the voxels, each a generator (the meshes taken in the first step, then 64 triangles a step)');
  has(/gat = FBk \? FBk\(\(\) => gdGather\(U\)\) : gdGather\(U\);/.test(appSrc) && /function gdGather\(U\) \{ const g = gdGatherSteps\(U\); let r; while \(!\(r = g\.next\(\)\)\.done\); return r\.value; \}/.test(appSrc) ? /./ : /$^/,
    'N8 the one-shot gdBuild kept (FLYDIY_GD.build, gdRoll, the tools) - the same gather, drained in one call');
  has(/L\.push\(\{ n, name: [^\n]*?, ix: gdSnap\(g\.index\), P: gdSnap\(g\.attributes\.position\), R: gdSnap\(g\.attributes\.aRest\), M4: /.test(appSrc) && /const M4 = e\.M4, P = e\.P, R = e\.R, ix = e\.ix, n = e\.n;/.test(appSrc) ? /./ : /$^/,
    "N9 the first step COPIES every mesh's index, position and rest arrays, and the walk reads only the copies (ws859-3's door run: the live arrays, read in later slices, gave 9-14 cells fewer)");
  return { out, fails: out.filter(l => l.startsWith('FAIL')).length };
}
function breaks(appSrc, gdSrc) {
  const B = [
    ['the park builds in one picture again', a => a.replace('GDX.parkT = GDX.mudT = -1e9; gdJobStart(); }', 'GDX.parkT = GDX.mudT = -1e9; gdBuild(); }'), g => g],
    ['the job never stepped', a => a.replace('    if (GDX.job) gdJobRun();\n', ''), g => g],
    ['the first slice outside withKept', a => a.replace('r = FBk ? FBk(() => J.g.next()) : J.g.next();', 'r = J.g.next();'), g => g],
    ['the room up to 40 ms', a => a.replace('const GD_ROOM = { min: 0.5, max: 4, share: 0.9 };', 'const GD_ROOM = { min: 0.5, max: 40, share: 0.9 };'), g => g],
    ['the voxels never yield', a => a, g => g.replace('      if ((t & 15) === 15) yield t;\n', '')],
    ['the walk reads a live array', a => a.replace('P: gdSnap(g.attributes.position)', 'P: g.attributes.position'), g => g],
  ];
  const out = []; let bad = 0;
  for (const [n, fa, fg] of B) {
    const a = fa(appSrc), g = fg(gdSrc), applied = a !== appSrc || g !== gdSrc, r = applied ? nodePart(a, g) : { fails: 0 };
    const caught = applied && r.fails > 0; if (!caught) bad++;
    out.push((caught ? 'PASS ' : 'FAIL ') + 'break: ' + n + (applied ? ' caught by ' + r.fails + ' check(s)' : ' (the break no longer applies to the source)'));
  }
  return { out, bad };
}

// ---- P: the page ---------------------------------------------------------------------------------------------------------
const PAGES = { home: { q: 'simw=0&gdcheck=1' }, w14: { q: 'simw=0&gdcheck=1', spawn: 'w14' }, neg: { q: 'simw=0&gdslice=0&gdcheck=1' } };   // (?gdcheck=1: the job holds its grid to a one-shot gather of its OWN moment - 30 Dec, the first door run: a one-shot made ~27 s later differed by 272 / 104 cells, another moment's propeller and gear)
const sameNow = r => !!(r.slice && r.slice.check && r.slice.check.same);
const okSlices = r => !!(r.slice && r.slice.slices >= 10 && r.slice.maxMs <= 4.5 && sameNow(r));
async function child(k) {
  const C = PAGES[k], out = { k, errors: [] };
  const { openPage } = require('./_page_node.js');
  const P = await openPage({ quiet: true, gfx: { preset: 'gamer' }, query: C.q });
  const W = P.win;
  out.boot = await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  if (C.spawn) { try { W.FLYDIY_ROUTE.spawn(C.spawn); out.spawned = true; } catch (e) { out.errors.push('spawn: ' + e.message); } await P.frames(5); }
  W.document.getElementById('bGo').click(); await P.frames(10);
  { const ld = W.document.getElementById('edLaunch'), b = ld && !ld.hidden && ld.querySelector('button[data-k=water]'); if (b) b.click(); }
  const tripDone = () => { const t = W.FLYDIY_TRIPS && W.FLYDIY_TRIPS[W.FLYDIY_TRIPS.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
  out.rolled = await P.until(() => W.FLYDIY_TRIPS ? tripDone() : (W.BOOT.state === 'gone' && W.BOOT.set === 'rollout'), 900000);
  const X = () => W.FLYDIY_GD.get();
  out.built = await P.until(() => !!X().G && !X().job, 300000);
  const G = X().G;
  out.slice = X().slice || null;
  if (G) {
    out.grid = [G.nx, G.ny, G.nz]; const occ = Buffer.from(G.occ), o = G.o.join(); out.occ = G.occupied; out.o = G.o.map(x => Math.round(x * 1000) / 1000);
    const G2 = W.FLYDIY_GD.build();
    out.same = !!(G2 && G2.nx === G.nx && G2.ny === G.ny && G2.nz === G.nz && G2.o.join() === o && Buffer.compare(Buffer.from(G2.occ), occ) === 0);
    if (G2 && !out.same) { let d = 0; const n = Math.min(G2.occ.length, occ.length); for (let i = 0; i < n; i++) if (G2.occ[i] !== occ[i]) d++; out.diffCells = d; out.grid2 = [G2.nx, G2.ny, G2.nz]; out.occ2 = G2.occupied; out.o2 = G2.o.map(x => Math.round(x * 1000) / 1000); }
  }
  out.errors.push(...(P.errors || []).slice(0, 3).map(e => String(e).slice(0, 200)));
  return out;
}
function verdict(r) {
  const lines = [], bad = [], yes = (ok, s) => { lines.push('  ' + (ok ? 'PASS ' : 'FAIL ') + s); if (!ok) bad.push(s); };
  const sl = r.slice ? r.slice.slices + ' slices, the largest ' + r.slice.maxMs + ' ms, ' + r.slice.sumMs + ' ms in all over ' + r.slice.wallMs + ' ms' + (r.slice.snap ? '; the first step (copies) ' + r.slice.snap.ms + ' ms, ' + r.slice.snap.mb + ' MB, ' + r.slice.snap.meshes + ' meshes, ' + r.slice.snap.tris + ' triangles' : '') : 'no slice record';
  yes(r.boot && r.rolled && r.built, r.k + ': the garage boot, the roll-out landed, the grid built (' + (r.grid ? r.grid.join('x') : 'none') + ')');
  if (r.k === 'neg') yes(!okSlices(r) && r.slice && r.slice.slices === 1, 'neg: ?gdslice=0 builds in ONE slice and the slice rule calls it red (' + sl + ') - the rule is not blind');
  else {
    yes(r.slice && r.slice.slices >= 10 && r.slice.maxMs <= 4.5, r.k + ': made in slices, none past 4.5 ms of the page\'s clock (' + sl + ')');
    const C = r.slice && r.slice.check;
    yes(sameNow(r), r.k + ': the sliced grid = the one-shot grid of the SAME moment (?gdcheck=1), to the byte' + (C ? ' (' + C.diff + ' cells differ; occupied ' + C.occ.join(' / ') + '; origin ' + JSON.stringify(C.o) + (C.meshes ? '; in the meshes ' + JSON.stringify(C.meshes) : '') + ')' : ' (no check record)'));
  }
  if (r.grid) lines.push('  INFO ' + r.k + ': a one-shot FLYDIY_GD.build() made after the job (another moment: the propeller, the gear) - ' + (r.same ? 'the same bytes' : (r.diffCells != null ? r.diffCells + ' cells differ' : 'no grid')) + '; occupied ' + r.occ + (r.occ2 != null ? ' / ' + r.occ2 : '') + ', origin ' + JSON.stringify(r.o) + (r.o2 ? ' / ' + JSON.stringify(r.o2) : ''));
  if (r.k === 'w14') yes(!!r.spawned, 'w14: FLYDIY_ROUTE.spawn(\'w14\') pressed in the shed');
  return { lines, bad };
}

(async () => {
  const ch = opt('child', null);
  if (ch) { const r = await child(ch); console.log(JSON.stringify(r)); process.exit(0); }
  const appSrc = fs.readFileSync(APP, 'utf8'), gdSrc = fs.readFileSync(GDP, 'utf8');
  const N = nodePart(appSrc, gdSrc); for (const l of N.out) console.log(l);
  const Bk = breaks(appSrc, gdSrc); for (const l of Bk.out) console.log(l);
  let pBad = 0;
  if (!opt('no-page', false)) {
    for (const k of ['home', 'w14', 'neg']) {
      const t0 = Date.now();
      const r = await new Promise(res => {
        const p = spawn(process.execPath, ['--max-old-space-size=6144', __filename, '--child', k], { cwd: ROOT, env: process.env, stdio: ['ignore', 'pipe', 'pipe'] });
        let o = '', e = ''; p.stdout.on('data', d => o += d); p.stderr.on('data', d => e += d);
        p.on('close', code => { const last = o.trim().split('\n').pop(); try { res(JSON.parse(last)); } catch (x) { res({ k, crashed: code, errors: [e.slice(-600) || o.slice(-600)] }); } });
      });
      const v = r.crashed != null ? { lines: ['  FAIL ' + k + ': the child crashed (' + r.crashed + '): ' + r.errors[0]], bad: ['crash'] } : verdict(r);
      console.log(k + ' (' + Math.round((Date.now() - t0) / 1000) + ' s)'); for (const l of v.lines) console.log(l);
      pBad += v.bad.length;
    }
  } else console.log('(--no-page: the three starts not run)');
  const n = N.fails + Bk.bad + pBad;
  console.log('GATE GDSLICE: ' + (n ? 'FAIL (' + n + ')' : 'PASS'));
  process.exit(n ? 1 : 0);
})();
