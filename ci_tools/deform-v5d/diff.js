// the DC-3 and the Minimax: the v5 key of J vs def.spec vs the second build's spec, the differing paths (raw canon, before certStrip too)
const path = require('path'), R = process.cwd();
const C = require(path.join(R, 'tools/flight_core.js')), LB = require(path.join(R, 'tools/_load_build.js'));
const flat = (o, p, out) => { if (o && typeof o === 'object') { for (const k of Object.keys(o)) flat(o[k], p + '.' + k, out); } else out[p] = o; return out; };
const cmp = (A, B, tag) => { const a = flat(A, '', {}), c = flat(B, '', {}), diff = []; for (const k of new Set([...Object.keys(a), ...Object.keys(c)])) if (a[k] !== c[k]) diff.push(k + ': ' + JSON.stringify(a[k]) + ' | ' + JSON.stringify(c[k])); console.log('  ' + tag + ' ' + diff.length); for (const l of diff.slice(0, 25)) console.log('    ' + l.slice(0, 220)); };
for (const f of ['builds/candidates/dc3_2026-10.json', 'builds/player/minimax_2026-12-04.json']) {
  const J = LB.loadBuild(path.join(R, f)).spec, d1 = C.buildGen(JSON.parse(JSON.stringify(J))), d2 = C.buildGen(JSON.parse(JSON.stringify(d1.spec)));
  console.log('==', f, 'applied', !!(d1.parts.sizing && d1.parts.sizing.applied), !!(d2.parts.sizing && d2.parts.sizing.applied));
  cmp(JSON.parse(C.genSizeSpecKey(J)), JSON.parse(C.genSizeSpecKey(d1.spec)), 'key J vs def.spec');
  cmp(JSON.parse(C.genSizeSpecKey(d1.spec)), JSON.parse(C.genSizeSpecKey(d2.spec)), 'key def.spec vs 2nd spec');
  cmp(C.genSizeTidy(C.genSizeCanon(J)), C.genSizeTidy(C.genSizeCanon(d1.spec)), 'canon J vs def.spec');
}
