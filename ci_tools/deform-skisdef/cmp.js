// node cmp.js <base.json> <new.json> : every leaf that differs; then the new def with the base's parts.dmg.lump put back -> its sha1 digest
const fs = require('fs'), crypto = require('crypto'), [bf, nf] = process.argv.slice(2);
const A = JSON.parse(fs.readFileSync(bf, 'utf8')), B = JSON.parse(fs.readFileSync(nf, 'utf8'));
const dig = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 12);
const diffs = [];
const walk = (a, b, p) => { if (diffs.length > 60) return;
  if (a && b && typeof a === 'object' && typeof b === 'object') { const ks = new Set([...Object.keys(a), ...Object.keys(b)]); for (const k of ks) walk(a[k], b[k], p + '.' + k); }
  else if (JSON.stringify(a) !== JSON.stringify(b)) diffs.push(p + ': ' + JSON.stringify(a) + ' -> ' + JSON.stringify(b)); };
walk(A, B, '');
const onlyLump = diffs.every(d => d.startsWith('.parts.dmg.lump'));
// put the base's lump list back (the key keeps its place: an assignment to an existing key does not reorder it)
const B2 = JSON.parse(fs.readFileSync(nf, 'utf8')); if (B2.parts && B2.parts.dmg && A.parts && A.parts.dmg) B2.parts.dmg.lump = A.parts.dmg.lump;
console.log(JSON.stringify({ roundtrip: dig(JSON.stringify(A)) === dig(fs.readFileSync(bf, "utf8")), base: dig(fs.readFileSync(bf, "utf8")), new: dig(fs.readFileSync(nf, 'utf8')), diffs: diffs.length, onlyLump,
  lumpBase: A.parts && A.parts.dmg && A.parts.dmg.lump, lumpNew: B.parts && B.parts.dmg && B.parts.dmg.lump, newWithBaseLump: dig(JSON.stringify(B2)), first: diffs.slice(0, 12) }));
