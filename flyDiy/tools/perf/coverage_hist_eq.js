// old vs new coverage/rescale: identical outputs on random and leaf-like alpha (Uint8ClampedArray)
function covOld(data, cut, scale) { let n = 0; for (let i = 3; i < data.length; i += 4) if (Math.min(255, data[i] * scale) >= cut) n++; return n / (data.length / 4); }
function resOld(data, target, cut) { if (target <= 0) return; let lo = 0, hi = 64, best = 1; for (let it = 0; it < 12; it++) { const mid = (lo + hi) * 0.5; if (covOld(data, cut, mid) < target) lo = mid; else { hi = mid; best = mid; } } if (Math.abs(best - 1) < 0.02) return; for (let i = 3; i < data.length; i += 4) data[i] = Math.min(255, data[i] * best); }
function alphaHist(data) { const H = new Uint32Array(256); for (let i = 3; i < data.length; i += 4) H[data[i]]++; return H; }
function coverageH(H, n, cut, scale) { let c = 0; for (let a = 0; a < 256; a++) if (H[a] && Math.min(255, a * scale) >= cut) c += H[a]; return c / n; }
function covNew(data, cut, scale) { return coverageH(alphaHist(data), data.length / 4, cut, scale); }
function resNew(data, target, cut) { if (target <= 0) return; const H = alphaHist(data), N = data.length / 4; let lo = 0, hi = 64, best = 1; for (let it = 0; it < 12; it++) { const mid = (lo + hi) * 0.5; if (coverageH(H, N, cut, mid) < target) lo = mid; else { hi = mid; best = mid; } } if (Math.abs(best - 1) < 0.02) return; for (let i = 3; i < data.length; i += 4) data[i] = Math.min(255, data[i] * best); }
let bad = 0, runs = 0; let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
for (const n of [1, 3, 64, 4096, 65536]) for (const kind of ['rand', 'leaf', 'sparse']) for (const cut of [1, 77, 128, 200, 255]) {
  const a = new Uint8ClampedArray(n * 4); for (let i = 0; i < n; i++) { const r = rnd(); a[i * 4 + 3] = kind === 'rand' ? r * 256 : kind === 'leaf' ? (r < 0.45 ? 0 : r < 0.55 ? r * 255 : 255) : (r < 0.97 ? 0 : r * 255); a[i * 4] = r * 255; }
  for (const s of [0.5, 1, 1.7, 3.3]) { runs++; if (covOld(a, cut, s) !== covNew(a, cut, s)) bad++; }
  for (const tgt of [0, 0.01, covOld(a, cut, 1), 0.5, 0.9]) { const x = a.slice(), y = a.slice(); resOld(x, tgt, cut); resNew(y, tgt, cut); runs++; for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) { bad++; break; } }
}
// speed on a 2048x2048 leaf map's level 1 (1024x1024)
const big = new Uint8ClampedArray(1024 * 1024 * 4); for (let i = 3; i < big.length; i += 4) { const r = rnd(); big[i] = r < 0.45 ? 0 : r < 0.55 ? r * 255 : 255; }
const tg = 0.5; let t = Date.now(); resOld(big.slice(), tg, 128); const tOld = Date.now() - t; t = Date.now(); resNew(big.slice(), tg, 128); const tNew = Date.now() - t;
console.log('cases ' + runs + ', mismatches ' + bad + ' | rescale 1024x1024: old ' + tOld + ' ms, new ' + tNew + ' ms');
