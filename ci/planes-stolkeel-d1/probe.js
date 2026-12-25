// planes-stolkeel-d1 probe (* Planes' spec, written by WORKER-2; read-only): run from a built flyDiy/.
'use strict';
const path = require('path'), R = process.cwd();
const C = require(path.join(R, 'tools/flight_core.js')), LB = require(path.join(R, 'tools/_load_build.js')), FP = require(path.join(R, 'tools/_stol_fp.js'));
const S = v => { const s = JSON.stringify(v); return s === undefined ? 'undefined' : (s.length > 300 ? s.slice(0, 300) + '...(' + s.length + ' chars)' : s); };
const diff = (a, b, label) => { const o = []; for (const k of Object.keys(a || {})) if (!(k in (b || {}))) o.push('  ' + label + '.' + k + ' = ' + S(a[k])); return o; };
for (const k of ['cub_2026-09-20_corrected', 'jodel_2026-09-20_corrected', 'cessna172r_2026-11-08']) {
  console.log('==== ' + k);
  try {
    const J = LB.loadBuild('builds/' + k + '.json').spec, P = FP.preStol(J, C.GEN_CAGE_ROW_NEUTRAL);
    const d1 = [...diff(J, P, 'top'), ...diff(J.tail, P.tail, 'tail'), ...diff(J.cage, P.cage, 'cage')];
    console.log('(1) keys present in J and absent in P: ' + (d1.length ? '' : 'none')); if (d1.length) console.log(d1.join('\n'));
    const of = J.sizing && J.sizing.of; console.log('(2) J.sizing.of = ' + S(of));
    for (const [nm, X] of [['J', J], ['P', P]]) {
      try {
        const d = C.buildGen(JSON.parse(JSON.stringify(X)));
        const sig = C.genSizeSig(d.beams, X, d.spec && d.spec.category);
        const led = (d.parts && d.parts.ledger) || {}; let em = 0; for (const q of Object.keys(led)) if (!led[q].payload) em += led[q].mass || 0;
        const fl = []; for (const [w, o] of [['d.spec.sizing', d.spec && d.spec.sizing], ['d.sizing', d.sizing]]) if (o && typeof o === 'object') for (const f of Object.keys(o)) if (/appl|stale|ok|match|state|status/i.test(f)) fl.push(w + '.' + f + '=' + S(o[f]));
        console.log('(3) ' + nm + ': genSizeSig ' + S(sig) + ' | equals J.sizing.of: ' + (JSON.stringify(sig) === JSON.stringify(of)) + ' | empty mass ' + em + ' kg | flags: ' + (fl.join(', ') || 'none') +
          ' | d.spec.sizing keys: ' + S(d.spec && d.spec.sizing && Object.keys(d.spec.sizing)) + ' | d.sizing keys: ' + S(d.sizing && Object.keys(d.sizing)));
      } catch (e) { console.log('(3) ' + nm + ': THREW ' + (e && e.stack || e).toString().split('\n').slice(0, 3).join(' | ')); }
    }
    console.log('(4) genSizeSpecKey(J) === genSizeSpecKey(P): ' + (C.genSizeSpecKey(J) === C.genSizeSpecKey(P)) + ' (J ' + S(C.genSizeSpecKey(J)) + ', P ' + S(C.genSizeSpecKey(P)) + ')');
  } catch (e) { console.log('THREW ' + (e && e.stack || e).toString().split('\n').slice(0, 4).join(' | ')); }
}
