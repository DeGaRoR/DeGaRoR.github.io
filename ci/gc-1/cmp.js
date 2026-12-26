// cmp.js <dir> : every master/branch pair, bitwise: the cg of every frame and every node at the end
const fs = require('fs'), path = require('path'), DIR = process.argv[2], out = []; let anyDiff = false;
for (const f of fs.readdirSync(DIR).filter(f => /^ma_.*\.json$/.test(f)).sort()) { const k = f.slice(3, -5), A = JSON.parse(fs.readFileSync(path.join(DIR, f))), bf = path.join(DIR, 'br_' + k + '.json'); if (!fs.existsSync(bf)) { out.push(`${k}: no branch run`); continue; }
  const Bj = JSON.parse(fs.readFileSync(bf)); const ca = fs.readFileSync(path.join(DIR, 'ma_' + k + '.cg.bin')), cb = fs.readFileSync(path.join(DIR, 'br_' + k + '.cg.bin')), pa = fs.readFileSync(path.join(DIR, 'ma_' + k + '.p.bin')), pb = fs.readFileSync(path.join(DIR, 'br_' + k + '.p.bin'));
  const fa = new Float64Array(ca.buffer, ca.byteOffset, ca.length / 8), fb = new Float64Array(cb.buffer, cb.byteOffset, cb.length / 8); let first = -1, nd = 0; const n = Math.min(fa.length, fb.length);
  for (let i = 0; i < n; i++) if (!Object.is(fa[i], fb[i])) { nd++; if (first < 0) first = i; }
  const pA = new Float64Array(pa.buffer, pa.byteOffset, pa.length / 8), pB = new Float64Array(pb.buffer, pb.byteOffset, pb.length / 8); let pd = 0; for (let i = 0; i < Math.min(pA.length, pB.length); i++) if (!Object.is(pA[i], pB[i])) pd++;
  const same = A.frames === Bj.frames && nd === 0 && pd === 0 && ca.equals(cb) && pa.equals(pb); if (!same) anyDiff = true;
  out.push(`${k.padEnd(22)} frames ${A.frames}/${Bj.frames}  cg words differ ${nd}${first >= 0 ? ' (first at frame ' + Math.floor(first / 3) + ')' : ''}  end nodes ${pA.length / 3}: words differ ${pd}  bytes equal cg ${ca.equals(cb)} p ${pa.equals(pb)}  => ${same ? 'BIT-IDENTICAL' : 'DIFFERENT'}  [${A.phases.map(s => s[0]).join('>')}]`); }
console.log(out.join('\n')); console.log(anyDiff ? 'ANY DIFFERENCE: YES' : 'ANY DIFFERENCE: NO'); process.exit(anyDiff ? 1 : 0);
