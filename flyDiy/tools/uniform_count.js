// uniform_count.js - THE AEROPLANE'S UNIFORM VECTORS, BY SHADER STAGE (LIVERY-10, 10 Dec).
//
// A phone may offer as few as 224 vec4 to a fragment shader (WebGL2's guaranteed minimum) and 256 to a vertex shader.
// This opens the page in node (tools/_page_node.js), reads every program it links in the garage and in the roll-out,
// and counts for each one that draws markings (uDecA) what each stage REACHES from its main(): a driver drops the rest.
//   rows    one vec4 for every float, vec2, vec3 or vec4, four for a mat4, times the array: the upper bound
//   packed  the floats, vec2 and vec3 sharing rows, as GLSL ES lets a driver pack them: the lower bound
// Samplers are counted apart (they are not uniform vectors).
//
//   node tools/uniform_count.js [--gfx laptop|gamer|...] [--query a=b&c=d] [--build <card.json>] [--no-roll] [--root <flyDiy>] [--out f.json] [--src progs.json]
//   --src: those programs' sources, once each, for tools/perf/cold_links_bench.js (the marking loop's link time)
'use strict';
const fs = require('fs'), path = require('path');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const ROOT = path.resolve(arg('root', path.join(__dirname, '..')));
const { preprocess } = require(path.join(ROOT, 'tools/_fake_gl.js'));
const { openPage } = require(path.join(ROOT, 'tools/_page_node.js'));
const SIZE = { float: [1, 1], int: [1, 1], uint: [1, 1], bool: [1, 1], vec2: [1, 2], ivec2: [1, 2], vec3: [1, 3], ivec3: [1, 3], vec4: [1, 4], ivec4: [1, 4], uvec4: [1, 4],
  mat2: [2, 2], mat3: [3, 3], mat4: [4, 4] };   // [rows, columns]

// the functions of a stage and what main() reaches through them (by name: an overload counts with its namesake)
function reached(text) {
  const fn = new Map(), re = /(?:^|[;}\n])\s*(?:(?:lowp|mediump|highp)\s+)?\w+\s+(\w+)\s*\(([^;{}()]*)\)\s*\{/g;
  let m; const cuts = [];
  while ((m = re.exec(text))) {
    let i = re.lastIndex, d = 1; while (i < text.length && d) { const c = text[i++]; if (c === '{') d++; else if (c === '}') d--; }
    fn.set(m[1], (fn.get(m[1]) || '') + ' ' + text.slice(re.lastIndex, i)); cuts.push([m.index, i]); re.lastIndex = i - 1;
  }
  let globals = '', at = 0; for (const [a, b] of cuts) { globals += text.slice(at, a) + ';'; at = b; } globals += text.slice(at);
  const seen = new Set(), todo = ['main'], ids = new Set();
  while (todo.length) { const f = todo.pop(); if (seen.has(f) || !fn.has(f)) continue; seen.add(f);
    for (const w of fn.get(f).match(/[A-Za-z_]\w*/g) || []) { ids.add(w); if (fn.has(w)) todo.push(w); } }
  return { ids, globals, main: fn.has('main') };
}
function stage(src, defsText) {
  const P = preprocess(src), R = reached(P.text);
  // a #define may name a uniform: the body's words are expanded one level at a time
  for (let n = 0; n < 4; n++) for (const w of Array.from(R.ids)) { const b = P.defs.get(w); if (b) for (const x of String(b).match(/[A-Za-z_]\w*/g) || []) R.ids.add(x); }
  const structs = new Map(); let m; const sre = /\bstruct\s+(\w+)\s*\{([^}]*)\}/g;
  while ((m = sre.exec(P.text))) structs.set(m[1], m[2].split(';').map(d => /^\s*(?:(?:lowp|mediump|highp)\s+)?(\w+)\s+(\w+)\s*(?:\[([^\]]+)\])?\s*$/.exec(d)).filter(Boolean).map(d => ({ type: d[1], n: d[3] ? P.size(d[3]) : 1 })));
  let rows = 0, samplers = 0; const part = [0, 0, 0, 0, 0], list = [];   // part[c]: rows of c columns
  const add = (type, n) => { if (/sampler/.test(type)) { samplers += n; return 0; }
    if (SIZE[type]) { const r = SIZE[type][0] * n; rows += r; part[SIZE[type][1]] += r; return r; }
    let t = 0; for (const f of structs.get(type) || []) t += add(f.type, f.n * n); return t; };
  const ure = /(?:^|[;\n])\s*(?:layout\s*\([^)]*\)\s*)?uniform\s+(?:(?:lowp|mediump|highp)\s+)?(\w+)\s+([^;{]+);/g, done = new Set();
  while ((m = ure.exec(P.text))) { ure.lastIndex--; for (const nm of m[2].split(',')) { const am = /^\s*(\w+)\s*(?:\[([^\]]+)\])?\s*$/.exec(nm);
    if (!am || done.has(am[1]) || !R.ids.has(am[1])) continue; done.add(am[1]); list.push([am[1], add(m[1], am[2] ? P.size(am[2]) : 1)]); } }
  // vec3 rows take a float each; vec2 rows pair up; the floats left go four to a row
  const fl = Math.max(0, part[1] - part[3]), v2 = Math.ceil(part[2] / 2), room = part[2] % 2 ? 2 : 0;
  return { rows, packed: part[4] + part[3] + v2 + Math.ceil(Math.max(0, fl - room) / 4), samplers, main: R.main, list: list.sort((a, b) => b[1] - a[1]) };
}
(async () => {
  const storage = {}; if (arg('build')) storage['flydiy.wip'] = fs.readFileSync(arg('build'), 'utf8');
  const q = [arg('gfx') ? 'gfx=' + arg('gfx') : '', 'town=0', arg('query', '')].filter(Boolean).join('&');
  const P = await openPage({ quiet: true, storage, query: q }), W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
  const nG = P.glLinks.length, eG = P.errors.length; let trip = null;
  if (!process.argv.includes('--no-roll')) {
    // (the phone's Test reloads its page: --query 'profile=phone&phtrip=1&boot=garagefirst&phbehind=0' keeps it in this one, as GATE PHONETRIP)
    const phone = !!(W.PROFILE && W.PROFILE.is && W.PROFILE.is('trip', 'page')); await P.until(() => !!W.CAGE_UI, 60000); await P.until(() => false, 3000);
    phone ? W.PHONE_FLY_UX.ask() : W.document.getElementById('bGo').click();
    await P.until(() => { const T = W.FLYDIY_TRIPS, t = T && T[T.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); }, 900000);
    await P.frames(30);
    { const T = W.FLYDIY_TRIPS, t = T && T[T.length - 1]; trip = { trips: T ? T.length : 0, kind: t && t.kind, done: !!(t && t.done), boot: W.BOOT.state, body: W.document.body.className }; }
  }
  const out = { query: q, links: P.glLinks.length, garageLinks: nG, errors: P.errors.length, errorsGarage: eG, trip, programs: [] };
  // (the flown model's programs are linked under the garage's loading screen: a roll-out that adds none is the normal case)
  if (trip && !(trip.kind === 'rollout' && trip.done)) console.log('  NO ROLL-OUT: the flight is not in these figures'), process.exitCode = 1;
  if (trip) console.log('  the roll-out:', JSON.stringify(trip));
  { const c = {}; for (const e of P.errors) { const k = String(e).replace(/[0-9]+/g, '#').slice(0, 200); c[k] = (c[k] || 0) + 1; } for (const [k, n] of Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 6)) console.log('  error x' + n + ': ' + k); }
  P.glLinks.forEach((L, i) => { if (!/\buDecA\b/.test(L.fs)) return; const f = stage(L.fs), v = stage(L.vs);
    if (!f.main || !v.main) throw new Error('no main() read in link ' + i);
    out.programs.push({ i, where: i < nG ? 'garage' : 'flight', surf: (/#define AEROSKIN_SURF (\d)/.exec(L.fs) || [])[1], frag: f.rows, fragPacked: f.packed, fragSamplers: f.samplers, vert: v.rows, vertPacked: v.packed, top: f.list.slice(0, 14), topV: v.list.slice(0, 6) }); });
  console.log(q, '-', out.links, 'links,', nG, 'in the garage;', out.programs.length, 'draw markings; page errors', out.errors);
  for (const where of ['garage', 'flight']) { const L = out.programs.filter(p => p.where === where); if (!L.length) { console.log('  ' + where + ': none linked'); continue; }
    const w = L.reduce((a, b) => b.frag > a.frag ? b : a), x = L.reduce((a, b) => b.vert > a.vert ? b : a);
    console.log('  ' + where + ': ' + L.length + ' programs; the heaviest fragment ' + w.frag + ' rows (' + w.fragPacked + ' packed), ' + w.fragSamplers + ' samplers; over 224 rows: ' + L.filter(p => p.frag > 224).length + ', packed: ' + L.filter(p => p.fragPacked > 224).length + '; the heaviest vertex ' + x.vert + ' (' + x.vertPacked + ' packed)');
    console.log('    fragment: ' + w.top.map(t => t.join(' ')).join(', ')); console.log('    vertex: ' + x.topV.map(t => t.join(' ')).join(', ')); }
  if (arg('src')) { const seen = new Set(), L = []; P.glLinks.forEach((l, i) => { if (!/\buDecA\b/.test(l.fs)) return; const k = l.vs + l.fs; if (seen.has(k)) return; seen.add(k); L.push({ name: (i < nG ? 'garage' : 'flight') + '-' + i, vs: l.vs, fs: l.fs }); });
    fs.writeFileSync(arg('src'), JSON.stringify(L)); console.log('  ' + L.length + ' sources -> ' + arg('src')); }
  if (arg('out')) fs.writeFileSync(arg('out'), JSON.stringify(out));
  process.exit(process.exitCode || 0);
})().catch(e => { console.error(e); process.exit(1); });
