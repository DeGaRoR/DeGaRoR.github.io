// node petrel_collect.js <build>: GATE CLIP's scene path (sceneBuild with the build's spec from loadBuild, as _clip_check.js
// line 377/182) + _pose_headless.js collect: every object's name, chain, cageLayer, join kind; grouped by layer+kind, with
// vertex counts and world bbox (the cage frame: x span, y up, z across), and the objects whose name/chain/layer say float/tank/vessel/fuel
const path = require('path'), T = path.join(process.cwd(), 'tools');
const SH = require(path.join(T, '_scene_headless.js')), LB = require(path.join(T, '_load_build.js')), PH = require(path.join(T, '_pose_headless.js'));
const spec = LB.loadBuild(process.argv[2]).spec;
const S = SH.sceneBuild(spec, { garage: spec }); const THREE = SH.context().THREE;
const objs = PH.collect(S, THREE);
const box = o => { const b = o.base, n = b.length / 3, a = [1e9, 1e9, 1e9], c = [-1e9, -1e9, -1e9]; for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const v = b[i*3+j]; a[j] = Math.min(a[j], v); c[j] = Math.max(c[j], v); } return a.map((v, j) => v.toFixed(2) + '..' + c[j].toFixed(2)).join(' '); };
const g = new Map();
for (const o of objs) { const k = (o.layer || '-') + ' | ' + o.kind + (o.surf ? ':' + o.surf : ''); const e = g.get(k) || { n: 0, v: 0, names: new Set() }; e.n++; e.v += o.n || (o.base.length / 3); e.names.add(o.name || '(unnamed)'); g.set(k, e); }
console.log('objects ' + objs.length + '; by cageLayer | join kind:');
for (const [k, e] of [...g].sort()) console.log('  ' + k + ': ' + e.n + ' meshes, ' + e.v + ' vertices; names: ' + [...e.names].slice(0, 12).join(', ') + (e.names.size > 12 ? ' ...' : ''));
console.log('\nfloat / tank / vessel / fuel objects (by name, chain or layer):');
for (const o of objs) { const t = [o.name, o.layer, ...(o.chain || [])].join(' '); if (!/float|tank|vessel|fuel|energy|sponson|pontoon/i.test(t)) continue;
  console.log('  ' + (o.name || '(unnamed)') + ' | layer ' + o.layer + ' | kind ' + o.kind + (o.partOf ? ' partOf ' + o.partOf : '') + ' | chain ' + (o.chain || []).slice(0, 6).join(' < ') + ' | nv ' + (o.base.length / 3) + ' | bbox(x y z) ' + box(o)); }
console.log('\nspec.energy vessels: ' + JSON.stringify(((spec.energy || {}).vessels || []).map(v => ({ bay: v.bay, cap: v.capacity, along: v.along, lv: v.lv, form: v.form }))));
console.log('spec floats: ' + JSON.stringify(spec.floats || spec.float || (spec.gear && spec.gear.floats) || null).slice(0, 300));
console.log('spec.wings (planes): ' + JSON.stringify((spec.wings || []).map(w => w && ({ y: w.y, span: w.span, chord: w.chord, xLE: w.xLE }))) + ' wing ' + JSON.stringify({ y: spec.wing.y, span: spec.wing.span, chord: spec.wing.chord, xLE: spec.wing.xLE }));
