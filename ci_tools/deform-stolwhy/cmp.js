// node cmp.js <base.json> <new.json>: per card - the fixture vs base vs new fingerprints, damage-off flight base vs new, damage-on the
// first differing step and the base's first yield (and whether that member is lumped on the new core); the decision per card
const fs = require('fs'), [bf, nf] = process.argv.slice(2), B = JSON.parse(fs.readFileSync(bf, 'utf8')), N = JSON.parse(fs.readFileSync(nf, 'utf8'));
let allOk = true;
for (const k of Object.keys(B)) { const b = B[k], n = N[k];
  const fd = (x, y) => { for (let i = 0; i < 240; i++) if (x.H[i] !== y.H[i]) return i + 1; return -1; };
  const dOn = fd(b.asBuilt, n.asBuilt), dOff = fd(b.off, n.off), bf1 = b.asBuilt.first, nf1 = n.asBuilt.first;
  const bLumped = bf1 ? n.lump.indexOf(bf1.bi) >= 0 : null, bWasLumped = bf1 ? b.lump.indexOf(bf1.bi) >= 0 : null;
  const proof = dOff < 0 && (dOn < 0 || (bf1 && bf1.step <= dOn && bLumped && !bWasLumped));
  if (!proof) allOk = false;
  console.log(k.padEnd(10) + ' fixture def/fly/draw ' + b.fix.def + '/' + b.fix.fly + '/' + b.fix.draw);
  console.log('           base    ' + b.fp.def + (b.fp.def === b.fix.def ? '=' : '!') + ' ' + b.fp.fly + (b.fp.fly === b.fix.fly ? '=' : '!') + ' ' + b.fp.draw + (b.fp.draw === b.fix.draw ? '=' : '!') + '  (= the fixture)');
  console.log('           new     ' + n.fp.def + (n.fp.def === b.fp.def ? '=' : '*') + ' ' + n.fp.fly + (n.fp.fly === b.fp.fly ? '=' : '*') + ' ' + n.fp.draw + (n.fp.draw === b.fp.draw ? '=' : '*') + '  (* moved vs base)');
  console.log('           damage OFF flight base vs new: ' + (dOff < 0 ? 'SAME to the bit (240 steps)' : 'DIFFER from step ' + dOff));
  console.log('           damage ON  flight base vs new: ' + (dOn < 0 ? 'SAME' : 'DIFFER from step ' + dOn) + ' | yields base ' + b.asBuilt.yields + ' new ' + n.asBuilt.yields + ', breaks ' + b.asBuilt.breaks + ' / ' + n.asBuilt.breaks);
  console.log('           base first yield ' + JSON.stringify(bf1) + (bf1 ? ' lumped on new: ' + bLumped + ' (on base: ' + bWasLumped + ')' : '') + ' | new first ' + JSON.stringify(nf1));
  console.log('           base yielded: ' + JSON.stringify(b.asBuilt.yielded) + ' | lumped base ' + b.lump.length + ' new ' + n.lump.length);
  console.log('           PROOF ' + (proof ? 'HOLDS' : 'FAILS'));
}
console.log(allOk ? 'ALL FIVE: the proof holds' : 'THE PROOF FAILS FOR ONE OR MORE: stop');
