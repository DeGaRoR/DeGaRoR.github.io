// World·airfields' pixel diff (28 Dec), kept as sent: node pngdiff.js <old.png> <new.png> <new proj.json>
const fs = require('fs'), zlib = require('zlib');
function dec(f) { const b = fs.readFileSync(f); let o = 8, w, h, bd, ct, idat = [], pal = null;
  while (o < b.length) { const n = b.readUInt32BE(o), t = b.toString('ascii', o + 4, o + 8), d = b.subarray(o + 8, o + 8 + n);
    if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); bd = d[8]; ct = d[9]; } if (t === 'PLTE') pal = d; if (t === 'IDAT') idat.push(d); o += 12 + n; }
  const raw = zlib.inflateSync(Buffer.concat(idat)), bpp = ct === 3 ? 1 : ct === 2 ? 3 : 4, stride = w * bpp + 1;
  for (let y = 0; y < h; y++) if (raw[y * stride] !== 0) throw new Error('filter ' + raw[y * stride] + ' on row ' + y);
  return { w, h, bd, ct, raw, stride, bpp, pal }; }
const A = dec(process.argv[2]), B = dec(process.argv[3]), P = JSON.parse(fs.readFileSync(process.argv[4], 'utf8'));
console.log('old', A.w + 'x' + A.h, 'ct', A.ct, 'new', B.w + 'x' + B.h, 'ct', B.ct, 'palette same', A.pal && B.pal && A.pal.equals(B.pal));
if (A.w !== B.w || A.h !== B.h) { console.log('SIZE DIFFERS'); process.exit(1); }
const px = (I, x, y) => { const p = y * I.stride + 1 + x * I.bpp; const v = I.raw.subarray(p, p + I.bpp); return I.ct === 3 ? I.pal.subarray(v[0] * 3, v[0] * 3 + 3).toString('hex') : v.toString('hex'); };
const diff = []; for (let y = 0; y < A.h; y++) for (let x = 0; x < A.w; x++) if (px(A, x, y) !== px(B, x, y)) diff.push([x, y]);
console.log('pixels differing: ' + diff.length + ' of ' + A.w * A.h);
const cl = []; for (const [x, y] of diff) { let c = cl.find(c => x >= c.x0 - 40 && x <= c.x1 + 40 && y >= c.y0 - 40 && y <= c.y1 + 40); if (!c) cl.push(c = { x0: x, x1: x, y0: y, y1: y, n: 0 }); c.x0 = Math.min(c.x0, x); c.x1 = Math.max(c.x1, x); c.y0 = Math.min(c.y0, y); c.y1 = Math.max(c.y1, y); c.n++; }
const x0 = P.x0, z0 = P.z0, mpp = P.mpp; console.log('proj x0', x0, 'z0', z0, 'mpp', mpp);
for (const c of cl) { const cx = ((c.x0 + c.x1) / 2) * mpp + x0, cz = ((c.y0 + c.y1) / 2) * mpp + z0;
  console.log('  cluster px [' + c.x0 + '..' + c.x1 + '] x [' + c.y0 + '..' + c.y1 + '], ' + c.n + ' px, centre world (' + cx.toFixed(0) + ', ' + cz.toFixed(0) + ')'); }
