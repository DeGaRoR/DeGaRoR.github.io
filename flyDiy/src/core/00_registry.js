// ============================================================
// CUB FLIGHT CORE — M1
// node-beam chassis + strip-theory aero + prop + ground
// Units: m, kg, N, s, rad. Axes: x aft (nose -x), y up, z right.
// ============================================================

// ---- G2355 (DMG-DETERMINISM) / G2370 (DMG-MATHLOCAL): THE CORE'S OWN sin, cos AND pow - plain JS (fdlibm), ONE NAME: CORE_MATH ----
// A crash flown in the page is not the crash flown in node: measured (GATE DMGDETERMINISM 4), Chrome 141 (V8 14.1) and
// node 22 (V8 12.4) disagree in the last bit on Math.sin / Math.cos (2-4 % of arguments: Chrome's are glibc-derived,
// node's fdlibm) and Math.pow with a general exponent (4-8 %: Chrome's ~correctly rounded, node's not); every other
// Math function, x ** 2, pow(x, 2), pow(x, 0.5) and the hyp2 / hyp3 below agree to the bit. The solver calls them every
// substep (the polar's sin: 15 million calls in one 30 m/s crash; the atmosphere's pow), so the page's wreck was its own
// from the first frame. Plain JS on doubles (+ - * / and the bits of a double, strict IEEE in every tier of every
// engine) is the same everywhere: fdlibm 5.3's (V8's own ieee754.cc / FreeBSD msun: e_rem_pio2 + k_rem_pio2 (2/pi's
// 1584 bits generated, not typed), k_sin, k_cos, e_pow), ECMAScript's NaN cases for pow first. sin / cos equal node's
// Math.sin / cos to the bit (node's ARE fdlibm: 0 of 3 million arguments differ, the huge reductions and the specials
// among them); pow is V8 12.4's e_pow - fdlibm's with one change read off node's own binary (gdb on
// v8::base::ieee754::pow): the polynomial's tail (w + z w) taken inside the divisor - node's Math.pow to the bit (0 of
// 4 million arguments differ). So NOTHING node computes moves, and a page computes node's numbers.
// G2370 (DMG-MATHLOCAL, A0's ruling): NEVER THE PAGE'S GLOBAL Math. G2355 shadowed Math itself (a top-level
// `const Math`); the core is a classic script in a page, so that shadow was the SHARED global scope's and every viewer
// script and three.js paid fsin / fcos / fpow (2-2.5 x a call) for nothing. Now the core calls CORE_MATH.sin / .cos /
// .pow at each site whose result feeds the simulation (the census: HANDOVER G2370-G2372) and the builtin Math
// everywhere else; nothing in src/core binds `Math` (GATE DMGDETERMINISM 4 checks the page's Math untouched, and
// the sources). Everything here is inside one closure: CORE_MATH is the block's only global name.
// (AN OBJECT LITERAL: a fast-mode object whose frozen fields TurboFan folds to the functions and inlines. Built by
// Object.create(null) + assign it was a dictionary-mode object: 10 x slower a call, the step +35 % - measured, G2355)
const CORE_MATH = (() => {
  const _fdF = new Float64Array(1), _fdU = new Int32Array(_fdF.buffer);
  const _fdLE = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1, _FD_HI = _fdLE ? 1 : 0, _FD_LO = _fdLE ? 0 : 1;
  const _fdHi = x => { _fdF[0] = x; return _fdU[_FD_HI]; };
  const _fdLo = x => { _fdF[0] = x; return _fdU[_FD_LO]; };
  const _fdWithHi = (x, h) => { _fdF[0] = x; _fdU[_FD_HI] = h; return _fdF[0]; };
  const _fdWithLo = (x, l) => { _fdF[0] = x; _fdU[_FD_LO] = l; return _fdF[0]; };
  const _fdWords = (h, l) => { _fdU[_FD_HI] = h; _fdU[_FD_LO] = l; return _fdF[0]; };
  // x * 2^n exactly (one rounding, as fdlibm's _fdScalbn for these callers)
  function _fdScalbn(x, n) {   // musl's: the last multiply the only rounding (a subnormal result rounded once)
    if (n > 1023) { x *= 8.98846567431158e307; n -= 1023; if (n > 1023) { x *= 8.98846567431158e307; n -= 1023; if (n > 1023) n = 1023; } }
    else if (n < -1022) { x *= 2.0041683600089728e-292; n += 969; if (n < -1022) { x *= 2.0041683600089728e-292; n += 969; if (n < -1022) n = -1022; } }
    return x * _fdWords((n + 1023) << 20, 0);
  }
  const _FD_2OPI = [0xA2F983, 0x6E4E44, 0x1529FC, 0x2757D1, 0xF534DD, 0xC0DB62, 0x95993C, 0x439041, 0xFE5163, 0xABDEBB, 0xC561B7, 0x246E3A, 0x424DD2, 0xE00649, 0x2EEA09, 0xD1921C, 0xFE1DEB, 0x1CB129, 0xA73EE8, 0x8235F5, 0x2EBB44, 0x84E99C, 0x7026B4, 0x5F7E41, 0x3991D6, 0x398353, 0x39F49C, 0x845F8B, 0xBDF928, 0x3B1FF8, 0x97FFDE, 0x05980F, 0xEF2F11, 0x8B5A0A, 0x6D1F6D, 0x367ECF, 0x27CB09, 0xB74F46, 0x3F669E, 0x5FEA2D, 0x7527BA, 0xC7EBE5, 0xF17B3D, 0x0739F7, 0x8A5292, 0xEA6BFB, 0x5FB11F, 0x8D5D08, 0x560330, 0x46FC7B, 0x6BABF0, 0xCFBC20, 0x9AF436, 0x1DA9E3, 0x91615E, 0xE61B08, 0x659985, 0x5F14A0, 0x68408D, 0xFFD880, 0x4D7327, 0x310606, 0x1556CA, 0x73A8C9, 0x60E27B, 0xC08C6B];
  const _FD_NPIO2 = [0x3FF921FB, 0x400921FB, 0x4012D97C, 0x401921FB, 0x401F6A7A, 0x4022D97C, 0x4025FDBB, 0x402921FB, 0x402C463A, 0x402F6A7A, 0x4031475C, 0x4032D97C, 0x40346B9C, 0x4035FDBB, 0x40378FDB, 0x403921FB, 0x403AB41B, 0x403C463A, 0x403DD85A, 0x403F6A7A, 0x40407E4C, 0x4041475C, 0x4042106C, 0x4042D97C, 0x4043A28C, 0x40446B9C, 0x404534AC, 0x4045FDBB, 0x4046C6CB, 0x40478FDB, 0x404858EB, 0x404921FB];
  const _FD_PIO2 = [1.57079625129699707031e+00, 7.54978941586159635335e-08, 5.39030252995776476554e-15, 3.28200341580791294123e-22, 1.27065575308067607349e-29, 1.22933308981111328932e-36, 2.73370053816464559624e-44, 2.16741683877804819444e-51];
  const _FD_2P24 = 1.67772160000000000000e+07, _FD_2M24 = 5.96046447753906250000e-08;
  const _fdKx = new Float64Array(3), _fdKy = new Float64Array(2), _fdKf = new Float64Array(20), _fdKq = new Float64Array(20), _fdKfq = new Float64Array(20), _fdKiq = new Int32Array(20);
  // k_rem_pio2.c, prec 2 (jk 4)
  function _fdKRem(x, y, e0, nx) {
    const jk = 4, jp = jk, jx = nx - 1, f = _fdKf, q = _fdKq, fq = _fdKfq, iq = _fdKiq, ip = _FD_2OPI;
    let jv = ((e0 - 3) / 24) | 0; if (jv < 0) jv = 0;
    let q0 = e0 - 24 * (jv + 1), jz, i, j, k, m, n, ih, carry, z, fw;
    j = jv - jx; m = jx + jk;
    for (i = 0; i <= m; i++, j++) f[i] = j < 0 ? 0 : ip[j];
    for (i = 0; i <= jk; i++) { for (j = 0, fw = 0.0; j <= jx; j++) fw += x[j] * f[jx + i - j]; q[i] = fw; }
    jz = jk;
    for (;;) {   // recompute
      for (i = 0, j = jz, z = q[jz]; j > 0; i++, j--) { fw = (_FD_2M24 * z) | 0; iq[i] = (z - _FD_2P24 * fw) | 0; z = q[j - 1] + fw; }
      z = _fdScalbn(z, q0);
      z -= 8.0 * Math.floor(z * 0.125);
      n = z | 0;
      z -= n;
      ih = 0;
      if (q0 > 0) { i = iq[jz - 1] >> (24 - q0); n += i; iq[jz - 1] -= i << (24 - q0); ih = iq[jz - 1] >> (23 - q0); }
      else if (q0 === 0) ih = iq[jz - 1] >> 23;
      else if (z >= 0.5) ih = 2;
      if (ih > 0) {
        n += 1; carry = 0;
        for (i = 0; i < jz; i++) { j = iq[i]; if (carry === 0) { if (j !== 0) { carry = 1; iq[i] = 0x1000000 - j; } } else iq[i] = 0xffffff - j; }
        if (q0 > 0) { if (q0 === 1) iq[jz - 1] &= 0x7fffff; else if (q0 === 2) iq[jz - 1] &= 0x3fffff; }
        if (ih === 2) { z = 1 - z; if (carry !== 0) z -= _fdScalbn(1, q0); }
      }
      if (z === 0) {
        j = 0; for (i = jz - 1; i >= jk; i--) j |= iq[i];
        if (j === 0) {
          for (k = 1; iq[jk - k] === 0; k++) { /* k = the terms needed */ }
          for (i = jz + 1; i <= jz + k; i++) { f[jx + i] = ip[jv + i]; for (j = 0, fw = 0.0; j <= jx; j++) fw += x[j] * f[jx + i - j]; q[i] = fw; }
          jz += k; continue;
        }
      }
      break;
    }
    if (z === 0) { jz -= 1; q0 -= 24; while (iq[jz] === 0) { jz--; q0 -= 24; } }
    else {
      z = _fdScalbn(z, -q0);
      if (z >= _FD_2P24) { fw = (_FD_2M24 * z) | 0; iq[jz] = (z - _FD_2P24 * fw) | 0; jz += 1; q0 += 24; iq[jz] = fw; }
      else iq[jz] = z | 0;
    }
    fw = _fdScalbn(1, q0);
    for (i = jz; i >= 0; i--) { q[i] = fw * iq[i]; fw *= _FD_2M24; }
    for (i = jz; i >= 0; i--) { for (fw = 0.0, k = 0; k <= jp && k <= jz - i; k++) fw += _FD_PIO2[k] * q[i + k]; fq[jz - i] = fw; }
    fw = 0.0; for (i = jz; i >= 0; i--) fw += fq[i];
    y[0] = ih === 0 ? fw : -fw;
    fw = fq[0] - fw; for (i = 1; i <= jz; i++) fw += fq[i];
    y[1] = ih === 0 ? fw : -fw;
    return n & 7;
  }
  const _FD_INVPIO2 = 6.36619772367581382433e-01, _FD_PIO2_1 = 1.57079632673412561417e+00, _FD_PIO2_1T = 6.07710050650619224932e-11,
    _FD_PIO2_2 = 6.07710050630396597660e-11, _FD_PIO2_2T = 2.02226624879595063154e-21, _FD_PIO2_3 = 2.02226624871116645580e-21, _FD_PIO2_3T = 8.47842766036889956997e-32;
  // e_rem_pio2.c: x reduced to y[0] + y[1] in [-pi/4, pi/4], returns n
  function _fdRem(x, y) {
    const hx = _fdHi(x), ix = hx & 0x7fffffff;
    let z, w, t, r, fn, n, i, j;
    if (ix <= 0x3fe921fb) { y[0] = x; y[1] = 0; return 0; }
    if (ix < 0x4002d97c) {
      if (hx > 0) { z = x - _FD_PIO2_1; if (ix !== 0x3ff921fb) { y[0] = z - _FD_PIO2_1T; y[1] = (z - y[0]) - _FD_PIO2_1T; } else { z -= _FD_PIO2_2; y[0] = z - _FD_PIO2_2T; y[1] = (z - y[0]) - _FD_PIO2_2T; } return 1; }
      z = x + _FD_PIO2_1; if (ix !== 0x3ff921fb) { y[0] = z + _FD_PIO2_1T; y[1] = (z - y[0]) + _FD_PIO2_1T; } else { z += _FD_PIO2_2; y[0] = z + _FD_PIO2_2T; y[1] = (z - y[0]) + _FD_PIO2_2T; } return -1;
    }
    if (ix <= 0x413921fb) {
      t = Math.abs(x);
      n = (t * _FD_INVPIO2 + 0.5) | 0;
      fn = n;
      r = t - fn * _FD_PIO2_1;
      w = fn * _FD_PIO2_1T;
      if (n < 32 && ix !== _FD_NPIO2[n - 1]) y[0] = r - w;
      else {
        j = ix >> 20;
        y[0] = r - w;
        i = j - ((_fdHi(y[0]) >> 20) & 0x7ff);
        if (i > 16) {
          t = r; w = fn * _FD_PIO2_2; r = t - w; w = fn * _FD_PIO2_2T - ((t - r) - w); y[0] = r - w;
          i = j - ((_fdHi(y[0]) >> 20) & 0x7ff);
          if (i > 49) { t = r; w = fn * _FD_PIO2_3; r = t - w; w = fn * _FD_PIO2_3T - ((t - r) - w); y[0] = r - w; }
        }
      }
      y[1] = (r - y[0]) - w;
      if (hx < 0) { y[0] = -y[0]; y[1] = -y[1]; return -n; }
      return n;
    }
    if (ix >= 0x7ff00000) { y[0] = y[1] = x - x; return 0; }
    const e0 = (ix >> 20) - 1046;
    z = _fdWords(ix - (e0 << 20), _fdLo(x));
    for (i = 0; i < 2; i++) { _fdKx[i] = z | 0; z = (z - _fdKx[i]) * _FD_2P24; }
    _fdKx[2] = z;
    let nx = 3; while (_fdKx[nx - 1] === 0) nx--;
    n = _fdKRem(_fdKx, y, e0, nx);
    if (hx < 0) { y[0] = -y[0]; y[1] = -y[1]; return -n; }
    return n;
  }
  const _FD_S1 = -1.66666666666666324348e-01, _FD_S2 = 8.33333333332248946124e-03, _FD_S3 = -1.98412698298579493134e-04, _FD_S4 = 2.75573137070700676789e-06, _FD_S5 = -2.50507602534068634195e-08, _FD_S6 = 1.58969099521155010221e-10;
  // (the high-word tests of the common paths as comparisons of |x| against the doubles they bound - the same branches,
  // no store and load through the typed array: |x| < 2^-27 is hi < 0x3e400000, < _FD_HI_PIO4 is hi <= 0x3fe921fb, ...)
  const _FD_2M27 = 7.450580596923828e-9, _FD_HI_PIO4 = 0.7853984832763672, _FD_HI_03 = 0.2999999523162842, _FD_HI_078 = 0.7812504768371582;
  function _fdKSin(x, y, iy) {
    if (Math.abs(x) < _FD_2M27) return x;
    const z = x * x, v = z * x, r = _FD_S2 + z * (_FD_S3 + z * (_FD_S4 + z * (_FD_S5 + z * _FD_S6)));
    if (iy === 0) return x + v * (_FD_S1 + z * r);
    return x - ((z * (0.5 * y - v * r) - y) - v * _FD_S1);
  }
  const _FD_C1 = 4.16666666666666019037e-02, _FD_C2 = -1.38888888888741095749e-03, _FD_C3 = 2.48015872894767294178e-05, _FD_C4 = -2.75573143513906633035e-07, _FD_C5 = 2.08757232129817482790e-09, _FD_C6 = -1.13596475577881948265e-11;
  function _fdKCos(x, y) {
    const ax = Math.abs(x);
    if (ax < _FD_2M27) return 1;
    const z = x * x, r = z * (_FD_C1 + z * (_FD_C2 + z * (_FD_C3 + z * (_FD_C4 + z * (_FD_C5 + z * _FD_C6)))));
    if (ax < _FD_HI_03) return 1 - (0.5 * z - (z * r - x * y));
    const qx = ax >= _FD_HI_078 ? 0.28125 : _fdWords((_fdHi(x) & 0x7fffffff) - 0x00200000, 0), hz = 0.5 * z - qx, a = 1 - qx;
    return a - (hz - (z * r - x * y));
  }
  function fsin(x) {
    const ax = Math.abs(x);
    if (ax < _FD_HI_PIO4) return _fdKSin(x, 0, 0);
    if (!(ax < Infinity)) return x - x;
    const n = _fdRem(x, _fdKy), y0 = _fdKy[0], y1 = _fdKy[1];
    switch (n & 3) { case 0: return _fdKSin(y0, y1, 1); case 1: return _fdKCos(y0, y1); case 2: return -_fdKSin(y0, y1, 1); default: return -_fdKCos(y0, y1); }
  }
  function fcos(x) {
    const ax = Math.abs(x);
    if (ax < _FD_HI_PIO4) return _fdKCos(x, 0);
    if (!(ax < Infinity)) return x - x;
    const n = _fdRem(x, _fdKy), y0 = _fdKy[0], y1 = _fdKy[1];
    switch (n & 3) { case 0: return _fdKCos(y0, y1); case 1: return -_fdKSin(y0, y1, 1); case 2: return -_fdKCos(y0, y1); default: return _fdKSin(y0, y1, 1); }
  }
  // e_pow.c
  const _FD_BP = [1.0, 1.5], _FD_DPH = [0.0, 5.84962487220764160156e-01], _FD_DPL = [0.0, 1.35003920212974897128e-08],
    _FD_2P53 = 9007199254740992.0, _FD_HUGE = 1.0e300, _FD_TINY = 1.0e-300,
    _FD_L1 = 5.99999999999994648725e-01, _FD_L2 = 4.28571428578550184252e-01, _FD_L3 = 3.33333329818377432918e-01, _FD_L4 = 2.72728123808534006489e-01, _FD_L5 = 2.30660745775561754067e-01, _FD_L6 = 2.06975017800338417784e-01,
    _FD_P1 = 1.66666666666666019037e-01, _FD_P2 = -2.77777777770155933842e-03, _FD_P3 = 6.61375632143793436117e-05, _FD_P4 = -1.65339022054652515390e-06, _FD_P5 = 4.13813679705723846039e-08,
    _FD_LG2 = 6.93147180559945286227e-01, _FD_LG2H = 6.93147182464599609375e-01, _FD_LG2L = -1.90465429995776804525e-09, _FD_OVT = 8.0085662595372944372e-17,
    _FD_CP = 9.61796693925975554329e-01, _FD_CPH = 9.61796700954437255859e-01, _FD_CPL = -7.02846165095275826516e-09,
    _FD_IVLN2 = 1.44269504088896338700e+00, _FD_IVLN2H = 1.44269502162933349609e+00, _FD_IVLN2L = 1.92596299112661746887e-08;
  function fpow(x, y) {
    // ECMAScript's own cases first (C's pow differs): y NaN -> NaN; |x| = 1 with y infinite -> NaN
    if (y !== y) return NaN;
    if ((y === Infinity || y === -Infinity) && (x === 1 || x === -1)) return NaN;
    let z, ax, z_h, z_l, p_h, p_l, y1, t1, t2, r, s, t, u, v, w, i, j, k, yisint, n;
    _fdF[0] = x; const hx = _fdU[_FD_HI], lx = _fdU[_FD_LO] >>> 0;
    _fdF[0] = y; const hy = _fdU[_FD_HI], ly = _fdU[_FD_LO] >>> 0;
    let ix = hx & 0x7fffffff; const iy = hy & 0x7fffffff;
    if ((iy | ly) === 0) return 1;
    if (hx === 0x3ff00000 && lx === 0) return 1;
    if (ix > 0x7ff00000 || (ix === 0x7ff00000 && lx !== 0) || iy > 0x7ff00000 || (iy === 0x7ff00000 && ly !== 0)) return (x + 0.0) + (y + 0.0);
    yisint = 0;
    if (hx < 0) {
      if (iy >= 0x43400000) yisint = 2;
      else if (iy >= 0x3ff00000) {
        k = (iy >> 20) - 0x3ff;
        if (k > 20) { j = ly >>> (52 - k); if (((j << (52 - k)) >>> 0) === ly) yisint = 2 - (j & 1); }
        else if (ly === 0) { j = iy >> (20 - k); if ((j << (20 - k)) === iy) yisint = 2 - (j & 1); }
      }
    }
    if (ly === 0) {
      if (iy === 0x7ff00000) {
        if (((ix - 0x3ff00000) | lx) === 0) return 1;
        else if (ix >= 0x3ff00000) return hy >= 0 ? y : 0;
        else return hy < 0 ? -y : 0;
      }
      if (iy === 0x3ff00000) return hy < 0 ? 1 / x : x;
      if (hy === 0x40000000) return x * x;
      if (hy === 0x3fe00000) { if (hx >= 0) return Math.sqrt(x); }
    }
    ax = Math.abs(x);
    if (lx === 0) {
      if (ix === 0x7ff00000 || ix === 0 || ix === 0x3ff00000) {
        z = ax;
        if (hy < 0) z = 1 / z;
        if (hx < 0) { if (((ix - 0x3ff00000) | yisint) === 0) z = (z - z) / (z - z); else if (yisint === 1) z = -z; }
        return z;
      }
    }
    n = (hx >>> 31) - 1;
    if ((n | yisint) === 0) return (x - x) / (x - x);
    s = 1;
    if ((n | (yisint - 1)) === 0) s = -1;
    if (iy > 0x41e00000) {
      if (iy > 0x43f00000) {
        if (ix <= 0x3fefffff) return hy < 0 ? _FD_HUGE * _FD_HUGE : _FD_TINY * _FD_TINY;
        if (ix >= 0x3ff00000) return hy > 0 ? _FD_HUGE * _FD_HUGE : _FD_TINY * _FD_TINY;
      }
      if (ix < 0x3fefffff) return hy < 0 ? s * _FD_HUGE * _FD_HUGE : s * _FD_TINY * _FD_TINY;
      if (ix > 0x3ff00000) return hy > 0 ? s * _FD_HUGE * _FD_HUGE : s * _FD_TINY * _FD_TINY;
      t = ax - 1;
      w = (t * t) * (0.5 - t * (0.3333333333333333333333 - t * 0.25));
      u = _FD_IVLN2H * t;
      v = t * _FD_IVLN2L - w * _FD_IVLN2;
      t1 = _fdWithLo(u + v, 0);
      t2 = v - (t1 - u);
    } else {
      let ss, s2, s_h, s_l, t_h, t_l;
      n = 0;
      if (ix < 0x00100000) { ax *= _FD_2P53; n -= 53; ix = _fdHi(ax); }
      n += (ix >> 20) - 0x3ff;
      j = ix & 0x000fffff;
      ix = j | 0x3ff00000;
      if (j <= 0x3988E) k = 0;
      else if (j < 0xBB67A) k = 1;
      else { k = 0; n += 1; ix -= 0x00100000; }
      ax = _fdWithHi(ax, ix);
      u = ax - _FD_BP[k];
      v = 1 / (ax + _FD_BP[k]);
      ss = u * v;
      s_h = _fdWithLo(ss, 0);
      t_h = _fdWords(((ix >> 1) | 0x20000000) + 0x00080000 + (k << 18), 0);
      t_l = ax - (t_h - _FD_BP[k]);
      s_l = v * ((u - s_h * t_h) - s_h * t_l);
      s2 = ss * ss;
      r = s2 * s2 * (_FD_L1 + s2 * (_FD_L2 + s2 * (_FD_L3 + s2 * (_FD_L4 + s2 * (_FD_L5 + s2 * _FD_L6)))));
      r += s_l * (s_h + ss);
      s2 = s_h * s_h;
      t_h = _fdWithLo(3.0 + s2 + r, 0);
      t_l = r - ((t_h - 3.0) - s2);
      u = s_h * t_h;
      v = s_l * t_h + t_l * ss;
      p_h = _fdWithLo(u + v, 0);
      p_l = v - (p_h - u);
      z_h = _FD_CPH * p_h;
      z_l = _FD_CPL * p_h + p_l * _FD_CP + _FD_DPL[k];
      t = n;
      t1 = _fdWithLo(((z_h + z_l) + _FD_DPH[k]) + t, 0);
      t2 = z_l - (((t1 - t) - _FD_DPH[k]) - z_h);
    }
    y1 = _fdWithLo(y, 0);
    p_l = (y - y1) * t1 + y * t2;
    p_h = y1 * t1;
    z = p_l + p_h;
    _fdF[0] = z; j = _fdU[_FD_HI]; i = _fdU[_FD_LO];
    if (j >= 0x40900000) {
      if (((j - 0x40900000) | i) !== 0) return s * _FD_HUGE * _FD_HUGE;
      if (p_l + _FD_OVT > z - p_h) return s * _FD_HUGE * _FD_HUGE;
    } else if ((j & 0x7fffffff) >= 0x4090cc00) {
      if (((j - 0xc090cc00) | i) !== 0) return s * _FD_TINY * _FD_TINY;
      if (p_l <= z - p_h) return s * _FD_TINY * _FD_TINY;
    }
    i = j & 0x7fffffff;
    k = (i >> 20) - 0x3ff;
    n = 0;
    if (i > 0x3fe00000) {
      n = j + (0x00100000 >> (k + 1));
      k = ((n & 0x7fffffff) >> 20) - 0x3ff;
      t = _fdWords(n & ~(0x000fffff >> k), 0);
      n = ((n & 0x000fffff) | 0x00100000) >> (20 - k);
      if (j < 0) n = -n;
      p_h -= t;
    }
    t = _fdWithLo(p_l + p_h, 0);
    u = t * _FD_LG2H;
    v = (p_l - (t - p_h)) * _FD_LG2 + t * _FD_LG2L;
    z = u + v;
    w = v - (z - u);
    t = z * z;
    t1 = z - t * (_FD_P1 + t * (_FD_P2 + t * (_FD_P3 + t * (_FD_P4 + t * _FD_P5))));
    r = (z * t1) / ((t1 - 2) - (w + z * w));   // (V8's e_pow: the tail inside the divisor - read off node's binary; fdlibm's is (z t1)/(t1 - 2) - (w + z w))
    z = 1 - (r - z);
    j = _fdHi(z);
    j += (n << 20) | 0;
    if ((j >> 20) <= 0) z = _fdScalbn(z, n);
    else z = _fdWithHi(z, j);
    return s * z;
  }
  return Object.freeze({ sin: fsin, cos: fcos, pow: fpow });
})();

// THE REFERENCE DENSITY, and it is a datum rather than "the density". Every
// design-time number in this project is computed in this air — Vs, the plant
// gains and their derivatives, the synthesised propeller, every anchored gate
// metric — and it is what defines EQUIVALENT airspeed. The air the solver
// actually flies in varies with height and with the day (05_atmos.js); this
// does not. ATM.RHO0 is the same number, and 05_atmos.js keeps them exactly
// equal on purpose.
const RHO = 1.225;

// ---- hyp2 / hyp3: Math.hypot, TO THE BIT, seven times cheaper (PHYSICS PERF 2026-09-24) ----
// V8's Math.hypot is a builtin call that scales by the largest argument and sums the squares
// with Kahan compensation: 47 ns a call against 2.3 for sqrt(x*x + y*y + z*z) - and the solver's
// beam loop makes one call per beam per substep (100 000 a frame on a 200-substep alloy build).
// sqrt of the plain sum is NOT the same number (36 % of calls differ in the last bit, and every
// anchored gate would move); these are V8's own algorithm (src/builtins/math.tq MathHypot:
// Infinity first, then NaN, max 0 -> 0, the scaled Kahan sum, sqrt x max) written out, so the
// JIT inlines them: 6-7 ns, and equal to Math.hypot with Object.is on 4e7 random triples over
// forty decades plus the specials (tools/_hypot_check.js holds it). Use them in the per-substep
// loops; anywhere else Math.hypot is fine.
function hyp3(x, y, z) {
  x = Math.abs(x); y = Math.abs(y); z = Math.abs(z);
  // (WS-391: finite numbers first, with the zero carries left out - 0 + q, (q - 0) - q and q - 0 are exact: the same bits)
  let M = x > y ? x : y; if (z > M) M = z;
  if (M > 0 && M < Infinity && x === x && y === y && z === z) {
    const a = x / M, b = y / M, d = z / M, q0 = a * a, q1 = b * b, s1 = q0 + q1;
    return Math.sqrt(s1 + (d * d - ((s1 - q0) - q1))) * M;
  }
  if (x === Infinity || y === Infinity || z === Infinity) return Infinity;
  let m = x > y ? x : y; if (z > m) m = z;
  if (m !== m || x !== x || y !== y || z !== z) return NaN;
  if (m === 0) return 0;
  let s = 0, c = 0, n, q, pr;
  n = x / m; q = n * n - c; pr = s + q; c = (pr - s) - q; s = pr;
  n = y / m; q = n * n - c; pr = s + q; c = (pr - s) - q; s = pr;
  n = z / m; q = n * n - c; pr = s + q; c = (pr - s) - q; s = pr;
  return Math.sqrt(s) * m;
}
function hyp2(x, y) {
  x = Math.abs(x); y = Math.abs(y);
  if (x === Infinity || y === Infinity) return Infinity;
  if (x !== x || y !== y) return NaN;
  const m = x > y ? x : y;
  if (m === 0) return 0;
  let s = 0, c = 0, n, q, pr;
  n = x / m; q = n * n - c; pr = s + q; c = (pr - s) - q; s = pr;
  n = y / m; q = n * n - c; pr = s + q; c = (pr - s) - q; s = pr;
  return Math.sqrt(s) * m;
}


// ============================================================
// REGISTRIES — powerplants (engine + propeller) and airfoil polars.
// Thrust model per prop: T = thr * max(0, Tstatic - kV2 * V^2),
// propwash from momentum theory over the actual disk.
// ============================================================
// `price` is what the powerplant COSTS, in credits, second-hand and installed —
// added for the GARAGE's build ledger (G3). Inert for the hand-written fiches.
//
// `aspiration` is PHYSICS-BEARING (G72) and is the only thing in this table the
// atmosphere reads. It says how this engine's shaft power responds to thin air:
//   'na'       breathes it, so power lapses with density (Gagg-Ferrar)
//   'electric' does not — the power comes out of the pack, and only the
//              PROPELLER notices the altitude
//   'turbine'  is FLAT-RATED (2026-09-05): the core makes more than the
//              rating and the fuel control holds rated power until the
//              thinning air brings the core down to it — `flatK` on the row
//              is that margin (core over rated), and the row may also carry
//              `length` (flange to accessory case, m) for the engine box,
//              because a turbine is light for its length
// The difference is large enough to change which aeroplane gets out of a
// mountain strip in August, which is exactly why it is declared per row rather
// than sniffed from the name. See 05_atmos.js for both scalings.
//
// `family` + `cooling` are PHYSICS-BEARING too (G134): the thermo laws below
// read them — specific consumption for the coming burn model, and the heat a
// cowl must reject for the coming ventilation model. Declared per row for the
// same reason aspiration is: a 582 is liquid-cooled and a 912 carries
// radiators, and sniffing that from a name is how a table starts lying.
//   family   'four' | 'two' | 'electric' | 'turbine'   (the SFC class)
//   cooling  'air'  | 'liquid'             (fins vs a radiator carry the heat)
//
// THE BLOWER (2026-09-05). Until this date the R-1830 was declared 'na' as an
// honest cut — "'turbo' is reserved for when there is something behind it".
// There is now: 05_atmos holds a blown engine's rated power to its critical
// altitude and lapses it as a piston from that air. Two values, one law:
//   aspiration 'super'   a mechanical supercharger (its drive is inside the
//                        rated figure — every big radial, the M-14P)
//   aspiration 'turbo'   an exhaust turbocharger (a Rotax 914/915, a TIO-540)
//   critAlt              metres of ISA pressure altitude the blower holds the
//                        rating to; 0 = ground-boosted, which is the NA law
// A blown row MUST carry critAlt and no other row may (GATE ATMOS §8).
// ENGINE-DIALS C (A0's ruling, 9 Nov): EACH ROW'S prop.Tstatic / prop.kV2 FLIES NOTHING, KEPT FOR THE CERTIFICATE
// KEYS. Every garage build synthesises its own propeller (params.prop, read by the solver, the pilot, the drive and the
// hydro ahead of the row); the A-65 / Sensenich pair is also GATE GEN's calibration anchor and the shaft law's
// reference. But the resolved spec carries the row (spec.pplant), and genCertKey, the bench's and the parked fleet's
// fingerprints hash it: deleting them moved every certificate key (measured: the STOL Cub f801025a -> 217bc677). They
// are dropped at the next GEN_CERT_V bump (a board item of its own), when every key moves anyway.
// THE MASS CONVENTION (ENGINE ROWS, 22 Dec 2026, the user's ruling): a piston row's `mass` is the DRY ENGINE WITHOUT
// its starter and WITHOUT its alternator / generator - those are the electrical ledger's own rows (60_gen_spec.js:
// starter 3.5 / 4 / 15 kg, alternator or generator 0.9-15 kg, and their cables), so a row that carried them would weigh
// them twice. Where a source weighs the engine WITH them (Lycoming's operator manuals: 'includes ... starter and
// generator or alternator with mounting bracket'), the row takes them off and says how. Electric rows are MOTOR +
// CONTROLLER (the ledger has no controller row); turbines the TCDS dry weight (the starter-generator is the airframe's).
const POWERPLANTS = {
  a65_sensenich74: {
    price: 11000,   // PRICE-CAL: 9000 -> 11000 (shop overhaul $9.5-13k)
    engine: { name: 'Continental A-65', mass: 80, powerW: 48500, aspiration: 'na', family: 'four', cooling: 'air', rpm: 2300 },
    // G158: 1202 N / 0.1941, the generator's own synthesis at standard pitch
    // (figure of merit 0.477 on a 1.88 m disc absorbing 48.5 kW) and inside
    // the published 250-280 lbf band for this combination. The old 900 / 0.26
    // was fitted to make a 23 %-light J-3 fiche reproduce a GROSS-weight climb
    // figure, and it is what set GEN_RULES.propV0K to a 42 %-efficient
    // propeller for the whole garage. See that constant, and
    // futureDesigns/PROP-THRUST-2026-09-02.md.
    prop:   { name: 'Sensenich 74CK', D: 1.88, Tstatic: 1202, kV2: 0.1941 },
  },
  r1830_hs23e50: {
    price: 78000,   // PRICE-CAL: 65000 -> 78000 (overhaul $60-100k (est.))
    // 'super' since the blower model (2026-09-05): rated to 1 500 m, the
    // -92's 4 900 ft low-blower critical altitude
    // (PHYSICS-AUDIT step 6, 2026-11-22: `cs` - the propeller of this row is the Hamilton Standard 23E50 Hydromatic, a
    //  constant-speed propeller: it flies the governed law, 60_gen_spec genPropGovern, and its tachometer holds the
    //  rated speed, as the turbines' rows do)
    engine: { name: 'P&W R-1830 Twin Wasp', mass: 750, powerW: 895000, aspiration: 'super', critAlt: 1500, family: 'four', cooling: 'air', layout: 'radial', rpm: 2700, gear: 1.78, cs: true },
    prop:   { name: 'Hamilton Standard 23E50', D: 3.4, Tstatic: 11000, kV2: 0.543 },
  },
  // ENGINE ROWS (WS-425, 22 Dec 2026; the dry convention): 268 lb = 121.6 kg, EASA TCDS IM.E.032 (v), read as WITHOUT
  // starter and alternator (d: Lycoming's sister sheets IM.E.097 / IM.E.027 say so in words, and this one prints the
  // AEIO-360-A1E and IO-360-C1A 30-31 lb under Lycoming's manual 60297-12, whose weights include them; the L2A sits
  // 10 lb under the manual's 278 lb). Was 138 kg.
  io360_mccauley: {
    price: 52000,   // PRICE-CAL: 38000 -> 52000 (overhaul / rebuilt exchange $48-56k)
    engine: { name: 'Lycoming IO-360-L2A', mass: 121.6, powerW: 134000, aspiration: 'na', family: 'four', cooling: 'air', rpm: 2700 },
    prop:   { name: 'McCauley 1C235 fixed-pitch', D: 1.93, Tstatic: 2290, kV2: 0.136 },
  },
  rotax277_pusher: {
    price: 5300,   // PRICE-CAL: 3500 -> 5300 (the two-stroke median x1.5)
    engine: { name: 'Rotax 277 (pusher)', mass: 30, powerW: 21000, aspiration: 'na', family: 'two', cooling: 'air', rpm: 6250, gear: 2.58 },
    prop:   { name: '2-pale bois 1.42 m', D: 1.42, Tstatic: 800, kV2: 0.545 },
  },
  // THE SMALL END (SMALL-ENGINES, 24 Nov; the user: "We start at 21 kW, so I need smaller stuff ... we're lacking on the
  // real small end"): the Lazair's two engines, the Minimax 1100R's official list (Hirth F-33, Polini Thor 202 / 250 /
  // 303, Simonini Mini 3) and, in the electric ladder below, the E-Lazair's Joby JM1. Tstatic / kV2 as every row's:
  // genResolveProp's synthesis at the row's own diameter (fm 0.477, propV0K 1.95 - the A-65 reproduces to 0.1 N), flying
  // nothing (the build synthesises its own propeller), kept for the certificate keys. `mass` is DRY ENGINE as above (the
  // reduction drive in, where the engine is sold with one). Prices: the two-stroke rule above (the real new price x1.5;
  // a used / out-of-production engine at its market). An ESTIMATE is marked so; every figure has its source.
  //   ROTAX 185: a 185 cc single, built for fire pumps, adopted by the Lazair (replacing its Pioneers) - 62 x 61 mm, 9 hp
  //     at 5000 (Rotax 185 engine data, via en.wikipedia.org/wiki/Rotax_185) and 9.5 hp at 5800 as the Lazair flies it
  //     (pilotmix.com/lazair; the user: "about 9.5 HP"); DIRECT DRIVE on the Lazair, ~4 L/h. MASS AN ESTIMATE: no source
  //     gives it; 12 kg for a pull-started 185 cc industrial single with its exhaust. Out of production (the rights went
  //     to the Wildfire Group): priced at a used unit's ~$800. Prop: the Lazair's small direct-drive pusher, 27 in.
  rotax185_direct: {
    price: 1200,
    engine: { name: 'Rotax 185 (direct drive)', mass: 12, powerW: 7000, aspiration: 'na', family: 'two', cooling: 'air', rpm: 5800 },
    prop:   { name: '2-pale bois 0.69 m', D: 0.69, Tstatic: 169.5, kV2: 0.0261 },
  },
  //   PIONEER CHAINSAW: the Lazair Series I's original pair - two modified Pioneer chainsaw engines of ~5.5 hp each
  //     (planeandpilotmag.com, "Sixth in the Vintage Series: UltraFlight Lazair", Apr 2020; kitplanes.com "Light Stuff";
  //     the user: "rotax 185 or Pioneer chainsaw engines (5.5 hp each)"). Direct drive. MASS, RPM AND PRICE ESTIMATES: a
  //     chainsaw powerhead without its bar and chain ~6 kg, its working speed ~7500 rpm; a conversion's ~$300. Prop 22 in.
  pioneer55_chainsaw: {
    price: 450,
    engine: { name: 'Pioneer chainsaw 5.5 hp', mass: 6, powerW: 4100, aspiration: 'na', family: 'two', cooling: 'air', rpm: 7500 },
    prop:   { name: '2-pale bois 0.56 m', D: 0.56, Tstatic: 103.3, kV2: 0.0172 },
  },
  //   HIRTH F-33: a 312 cc single (76 x 69 mm), 28 hp at 6500 rpm (22 at 5200), 16 kg base - "extremely light"
  //     (en.wikipedia.org/wiki/Hirth_F-33, citing Recreational Power Engineering; hirthengines.com 33 series: displacement
  //     and bore / stroke), the G33 cog-belt reduction 1:1.8 / 2.2 / 2.5 (the 33 series datasheet, nwuav.com): 2.2 here,
  //     its mass in (19 kg). New ~$3 900. Prop 54 in.
  hirthf33_belt: {
    price: 5900,
    engine: { name: 'Hirth F-33 + 2.2 belt', mass: 19, powerW: 20900, aspiration: 'na', family: 'two', cooling: 'air', rpm: 6500, gear: 2.2 },
    prop:   { name: '2-pale bois 1.37 m', D: 1.37, Tstatic: 555.3, kV2: 0.1031 },
  },
  //   POLINI THOR (the paramotor family the Minimax lists): Thor 202 - 205 cc, 33 hp, 16.8 kg, air-cooled, ~90 kg of
  //     static thrust on a 51 in prop (polinithor.com technical area; flyminimax.com/products/polini-thor-202); Thor 250 -
  //     244 cc, 36 hp, 18 kg WITHOUT its radiator, 105 kg on a 150 cm prop (polinithor.com "Thor 250 - 250 DS"); Thor 303
  //     EVO - 281 cc, 38 hp at 8000 rpm, 21.5 kg WITH its radiator, 120 kg on a 160 cm prop (polinithor.com "Thor 303
  //     EVO"). Each has its own gear reduction. THE RATED RPM AND THE RATIO ARE ESTIMATES (not in what was found): 9000 on
  //     the 202, 8500 on the 250, 8000 (published) on the 303, ~3.3 to a ~2600 rpm prop. The 250's mass takes its radiator
  //     (+1.5 kg). New ~$3 800 / $4 500 / $5 200.
  thor202_belt: {
    price: 5700,
    engine: { name: 'Polini Thor 202', mass: 16.8, powerW: 24600, aspiration: 'na', family: 'two', cooling: 'air', rpm: 9000, gear: 3.4 },
    prop:   { name: '2-pale carbone 1.30 m', D: 1.30, Tstatic: 597.8, kV2: 0.0928 },
  },
  thor250_belt: {
    price: 6750,
    engine: { name: 'Polini Thor 250', mass: 19.5, powerW: 26800, aspiration: 'na', family: 'two', cooling: 'liquid', rpm: 8500, gear: 3.3 },
    prop:   { name: '2-pale carbone 1.50 m', D: 1.50, Tstatic: 696.2, kV2: 0.1236 },
  },
  thor303_belt: {
    price: 7800,
    engine: { name: 'Polini Thor 303 EVO', mass: 21.5, powerW: 28300, aspiration: 'na', family: 'two', cooling: 'liquid', rpm: 8000, gear: 3.1 },
    prop:   { name: '2-pale carbone 1.60 m', D: 1.60, Tstatic: 753.7, kV2: 0.1406 },
  },
  //   SIMONINI MINI 3: a 270 cc air-cooled single (aeroenginesaz.com, brand Simonini), 33 hp at 7000 rpm (en.wikipedia.org
  //     /wiki/Simonini_Mini_3, citing the World Directory of Leisure Aviation 2011-12; dealers quote 36 hp at 7500 -
  //     aceaviation.co.uk, flyminimax.com/shop/p/mini-3: the directory's figure kept), "under 50 lb" (flyminimax.com): 20 kg
  //     with its reduction (AN ESTIMATE under that ceiling), ratio ~2.6 (estimate). New ~$4 500. Prop 54 in.
  simonini_mini3: {
    price: 6750,
    engine: { name: 'Simonini Mini 3', mass: 20, powerW: 24600, aspiration: 'na', family: 'two', cooling: 'air', rpm: 7000, gear: 2.6 },
    prop:   { name: '2-pale bois 1.37 m', D: 1.37, Tstatic: 619.0, kV2: 0.1031 },
  },
  // THE MIDDLE OF THE MARKET. The six entries above skip from a 3 500 cr
  // two-stroke straight to a 9 000 cr A-65 and then to 24 000, which left the
  // garage with no way to build the aeroplane most people actually build: the
  // cheapest engine that will fly two seats cost 9 000, and the next one up
  // cost 24 000. That gap — not the airframe — is why a build could not come
  // in under 30-40k. These four fill it, in both price AND power (21 -> 44 ->
  // 48 -> 48.5 -> 59.6 -> 63 -> 74.6 kW).
  //
  // Tstatic is on the A-65's OWN curve: static thrust of a fixed-pitch prop
  // goes as P^(2/3) D^(2/3), so scaling from it keeps the whole fleet on one
  // anchor rather than adding four new hand-tuned opinions. kV2 then comes
  // from GEN_RULES.propV0K exactly as the generator's own prop synthesis
  // derives it (60_gen_spec.js), so registry and generator agree.
  //
  // G158: RE-DERIVED, every one of them, when the anchor moved. These rows are
  // not opinions to re-fit — they are `genResolveProp`'s output at each row's
  // own diameter, blade count and standard pitch, and the four here plus the
  // seven in the electric ladder below were all recomputed by running that
  // synthesis with propV0K 1.95 and fm 0.477. The two 3-blade rows also gained
  // the +5.5 %/blade solidity bonus, which the first pass had left out.
  //
  // `mass` is DRY ENGINE, the convention the entries above already use (A-65
  // 80 kg against a real 77). The 582 is the exception and says so: a two-
  // stroke without its reduction gearbox is not a powerplant, so its 43 kg is
  // engine + gearbox + radiator + coolant.
  vw2180_wood: {
    price: 8700,   // PRICE-CAL: 6000 -> 8700 (the four-stroke median x1.45)
    engine: { name: 'VW 2180 conversion', mass: 66, powerW: 44000, aspiration: 'na', family: 'four', cooling: 'air', rpm: 3200 },
    prop:   { name: '2-pale bois 1.60 m', D: 1.60, Tstatic: 1012, kV2: 0.1406 },
  },
  rotax582_ivo: {
    price: 8800,   // PRICE-CAL: 5500 -> 8800 (new with its gearbox $8.2-9.5k)
    engine: { name: 'Rotax 582 + 2.62 red.', mass: 43, powerW: 48000, aspiration: 'na', family: 'two', cooling: 'liquid', rpm: 6500, gear: 2.62 },
    prop:   { name: 'IVO 3-pale 1.68 m', D: 1.68, Tstatic: 1168, kV2: 0.182 },
  },
  // ENGINE ROWS (22 Dec 2026, the dry convention): 61 kg 'ramp weight' with exhaust, carburettor, starter motor, alternator
  // and ignition (vc, Jabiru's installation and maintenance manuals, on manual mirrors) less the ledger's ultralight
  // starter 3.5 kg and integrated generator 0.9 kg (60_gen_spec.js; no breakdown published, d) = 56.6 kg. Was 60 kg.
  jabiru2200_std: {
    price: 21800,   // PRICE-CAL: 15000 -> 21800 (the four-stroke median x1.45)
    engine: { name: 'Jabiru 2200A', mass: 56.6, powerW: 63000, aspiration: 'na', family: 'four', cooling: 'air', rpm: 3300 },
    prop:   { name: '2-pale bois 1.52 m', D: 1.52, Tstatic: 1242, kV2: 0.1269 },
  },
  // ENGINE ROWS (22 Dec 2026, the dry convention): 55.4 kg with the 2.27 gearbox (v, flyrotax.com/products/912-ul-a-f),
  // 57.1 kg with the overload clutch (vc, the 912 UL operator's manual: electric starter, carburettors, internal
  // generator, ignition and oil tank in), less the ledger's Rotax-class starter 3.5 kg and integrated generator 0.9 kg (60_gen_spec.js; no breakdown
  // published, d) = 52.7 kg. Was 58 kg.
  rotax912_warp: {
    price: 22000,   // PRICE-CAL: 18000 -> 22000 (new $20.6-23.7k)
    engine: { name: 'Rotax 912 UL', mass: 52.7, powerW: 59600, aspiration: 'na', family: 'four', cooling: 'liquid', rpm: 5800, gear: 2.27 },
    prop:   { name: 'Warp Drive 3-pale 1.73 m', D: 1.73, Tstatic: 1376, kV2: 0.193 },
  },
  // HULL-B49 (the user: "you may add the 912iS"): THE 100 hp 912 - the Super Petrel LS's engine. Rotax 912 iS Sport:
  // 73.5 kW (100 hp) at 5 800 rpm, 1 352 cm3 (84 x 61 mm), fuel-injected, gearbox i = 2.43, 63.6 kg 'engine with
  // propeller speed reduction gearbox i = 2,43 with overload clutch' (v, flyrotax.com/products/912-is-sport-isc-sport;
  // the fuel pumps 1.6 kg and an external alternator listed apart), less the ledger's Rotax-class starter 3.5 kg and integrated generator 0.9 kg (60_gen_spec.js; no breakdown
  // published, d) = 59.2 kg (ENGINE ROWS, 22 Dec
  // 2026, the dry convention; was 63.6). The prop is the 912 UL's Warp Drive at the
  // new power through genPropSynth (the same call gives the UL row's 1376 / 0.193 exactly). Price: the ladder, +22 %
  rotax912is_warp: {
    price: 22000,
    engine: { name: 'Rotax 912 iS', mass: 59.2, powerW: 73500, aspiration: 'na', family: 'four', cooling: 'liquid', rpm: 5800, gear: 2.43 },
    prop:   { name: 'Warp Drive 3-pale 1.73 m', D: 1.73, Tstatic: 1583, kV2: 0.193 },
  },
  // ENGINE ROWS (WS-425, 22 Dec 2026; the dry convention): 190 lb = 86.2 kg dry (v, FAA TCDS E-252 rev 34 and EASA
  // IM.E.101), the C90's basis on the same sheets - without starter and generator (the C90-8F, built with neither, is
  // only 4 lb lighter). Was 85 kg.
  o200_eprops: {
    price: 43000,   // PRICE-CAL: 24000 -> 43000 (rebuilt / new $40-47.5k)
    engine: { name: 'Continental O-200-A', mass: 86.2, powerW: 74600, aspiration: 'na', family: 'four', cooling: 'air', rpm: 2750 },
    prop:   { name: 'E-Props Durandal carbone', D: 1.73, Tstatic: 1700, kV2: 0.177 },
  },
  // THE AMATEUR RADIALS (G157, the user: "More radial engines and inline for
  // small planes. Let's shoot for the amateur range to be fully filled"). The
  // registry jumped from a 100 hp flat four straight to a 1200 hp Twin Wasp,
  // so the only round engine in the game was a DC-3's. These two are what a
  // homebuilder actually bolts on, and they are the engines G154's radial cowl
  // was built for.
  // MASS AND POWER ARE THE PUBLISHED ONES. The PROP row is not published —
  // a radial like these swings whatever its owner chose — so Tstatic and kV2
  // are scaled from the neighbours above at ~18 N per kW, and are estimates
  // wearing a real prop's diameter rather than measurements.
  // THE BUSH RADIAL (2026-09-04, the user: "we could do something like the
  // DC3 / Beaver now that we have large radial engines"): the R-985 Wasp
  // Junior, the Beaver's own — 450 hp, 290 kg. Mass and power are the
  // published ones; like the R-1830 it is SUPERCHARGED — 'super', held to
  // 1 500 m (its 5 000 ft rating) since the blower model. The PROP is DERIVED,
  // not chosen: genPropSynth's own output at 2.59 m, two blades, alloy,
  // standard pitch — the Hamilton Standard 2B20 the Beaver swings.
  r985_hs2b20: {
    price: 52000,   // PRICE-CAL: 48000 -> 52000 (overhaul $45-60k (est.))
    engine: { name: 'P&W R-985 Wasp Junior', mass: 290, powerW: 336000, aspiration: 'super', critAlt: 1500, family: 'four', cooling: 'air', layout: 'radial', rpm: 2300 },
    prop:   { name: 'Hamilton Standard 2B20', D: 2.59, Tstatic: 5408, kV2: 0.368 },
  },
  // ENGINE ROWS (WS-425, 22 Dec 2026, re-read on the maker's page): the Scarlett 7U makes 124 bhp (91 kW) at 2 300 rpm,
  // 103 bhp (75 kW) continuous at 2 000, direct drive, 92 x 102 mm, 4 740 cc, "complete dry weight 88 kg" (v,
  // vernermotor.com/page1.html); the home page's 83 kg is taken as the dry engine without its starter and alternator (d:
  // the 5 kg between them is the ledger's 4 kg starter and a small alternator; the dry convention). Was 78 kW / 78 kg /
  // 2 400 rpm. The prop keeps the G157 rule (~18 N per kW:
  // Tstatic and kV2 x 91/78, V0 unchanged).
  verner7u_wood: {
    price: 31900,   // PRICE-CAL: 22000 -> 31900 (the four-stroke median x1.45)
    engine: { name: 'Verner Scarlett 7U', mass: 83, powerW: 91000, aspiration: 'na', family: 'four', cooling: 'air', layout: 'radial', rpm: 2300 },
    prop:   { name: '2-pale bois 1.80 m', D: 1.80, Tstatic: 1633, kV2: 0.292 },
  },
  // NEW-SHAPES-1 (the user, 27 Oct: "you may build a new engine ... DO a new model yourself"): THE CLERGET 9B, the
  // Sopwith Camel's rotary - 130 hp (97 kW) at 1 250 rpm, direct drive, 173 kg, nine cylinders of 120 x 160 mm
  // (16.3 L); flown as a radial (the case does not turn here, the power, the mass and the prop do). The prop is
  // DERIVED as the catalogue's are: its static thrust 0.43 of the momentum ideal for 97 kW on a 2.59 m disc, the
  // Camel's 8 ft 6 in wooden two-blade.
  clerget9b_wood: {
    price: 37700,   // PRICE-CAL: 26000 -> 37700 (the four-stroke median x1.45)
    engine: { name: 'Clerget 9B', mass: 173, powerW: 97000, aspiration: 'na', family: 'four', cooling: 'air', layout: 'radial', rpm: 1250 },
    prop:   { name: '2-blade wood 2.59 m', D: 2.59, Tstatic: 2130, kV2: 0.300 },
  },
  // THE ROLLS-ROYCE MERLIN 66 (the user, 27 Oct: "I would want a spitfire" - the Mk IX's engine): 1 720 hp
  // (1 283 kW) at +18 lb boost, rated to 5 790 ft (1 765 m, the low supercharger gear: the armedconflicts.com
  // data sheet), 1 640 lb dry (744 kg: the Merlin manual, airpages.ru; aarg.com.au), 3 000 rpm through the
  // 0.477 reduction (2.096), a 60 deg upright V12 of 5.4 x 6.0 in, liquid cooled. The prop is DERIVED as the
  // catalogue's are (genPropSynth at four blades, 3.27 m - the Mk IX's 10 ft 9 in Rotol, standard pitch).
  merlin66_rotol4: {
    price: 261000,   // PRICE-CAL: 180000 -> 261000 (the four-stroke median x1.45)
    engine: { name: 'Rolls-Royce Merlin 66', mass: 744, powerW: 1283000, aspiration: 'super', critAlt: 1765, family: 'four', cooling: 'liquid', rpm: 3000, gear: 2.096 },
    prop:   { name: 'Rotol 4-blade 3.27 m', D: 3.27, Tstatic: 17131, kV2: 0.8032 },
  },
  // ENGINE ROWS (WS-425, 22 Dec 2026): 150 hp (112 kW) at 3 600 rpm through a 3:2 planetary PSRU, prop 2 300-2 400
  // take-off; 120 kg dry bare (v, rotecaerosport.com/r3600), the dry convention (the store page's "125 kg (275 lbs)
  // includes bolt-on acc's" carries the starter and alternator the ledger weighs). Was 102 kg and gear 2 (the prop turned
  // 1 800).
  rotec3600_std: {
    price: 43500,   // PRICE-CAL: 30000 -> 43500 (the four-stroke median x1.45)
    engine: { name: 'Rotec R3600', mass: 120, powerW: 112000, aspiration: 'na', family: 'four', cooling: 'air', layout: 'radial', rpm: 3600, gear: 1.5 },
    prop:   { name: '2-pale 1.95 m', D: 1.95, Tstatic: 1950, kV2: 0.240 },
  },
  // THE ENGINE ROWS (WS-426, 22 Dec 2026; the user's top-10 of the target study, "1 yes", 21 Dec): the engines the target
  // planes fly that the catalogue lacked. Sources per row, marked (v) seen on a TCDS or the maker's page/manual, (vc) on a
  // copy of a primary (a mirror of the TCDS or manual), (s) secondary only - FLAGGED, (d) derived as written, (k) memory.
  // `mass` is DRY, WITHOUT starter and alternator/generator (the convention at the top of POWERPLANTS: those are the
  // electrical ledger's). A TCDS 'without starter and alternator' figure is taken as it is; a Lycoming manual weight
  // (which includes them, 60297-12 p.2-7) takes off 30 lb (d: the AEIO-360-A1E and IO-360-C1A's TCDS-to-manual gap); a
  // source that weighs them in without a breakdown takes off the ledger's own rows (d). The props are genPropSynth's output (fm 0.477, +5.5 %/blade, propV0K 1.95) at a typical installation's
  // diameter (k); they fly nothing (the build cuts its own), kept for the certificate keys. Prices: a public price where
  // one exists, else the family's law (genEnginePrice: the four-stroke x1.45 / turbine x1.56 calibration), rounded.
  // Research notes and every URL: D:/Dev/_tmp/engrows/research/ (the lane's), summarised in the lane file ENGINE-ROWS.md.
  //
  // the Rotax 912 ULS / S: 73.5 kW (100 PS) at 5 800 for 5 min, 69 kW continuous at 5 500; 84 x 61 mm, 1 352 cc; gear
  // 2.4286; 58.3 kg with starter, internal generator, carburettors, oil tank and overload clutch, without muffler,
  // airbox and radiator (v, EASA TCDS E.121 issue 17, the 912 S - the ULS is its uncertified twin, the same figures on
  // flyrotax.com's datasheet, 56.6 kg + the 1.7 kg clutch), less the ledger's Rotax-class starter 3.5 kg and integrated
  // generator 0.9 kg (d, no breakdown published) = 53.9 kg. $24 469 new (v, motive.aero)
  rotax912uls_3blade: {
    price: 24500,
    engine: { name: 'Rotax 912 ULS', mass: 53.9, powerW: 73500, aspiration: 'na', family: 'four', cooling: 'liquid', rpm: 5800, gear: 2.4286 },
    prop:   { name: 'ground-adjustable 3-blade 1.73 m', D: 1.73, Tstatic: 1583, kV2: 0.193 },
  },
  // the Continental C85-12F: 85 hp (63.4 kW) at 2 575, take-off = continuous; 4.062 x 3.625 in; 181 lb = 82.1 kg without starter
  // and generator (vc, FAA TCDS E-233 rev 18, a copy).
  // Out of production: the law's price
  c85_wood: {
    price: 19200,
    engine: { name: 'Continental C85-12F', mass: 82.1, powerW: 63400, aspiration: 'na', family: 'four', cooling: 'air', rpm: 2575 },
    prop:   { name: '2-blade wood 1.83 m', D: 1.83, Tstatic: 1411, kV2: 0.1839 },
  },
  // the Continental C90-12F: 95 hp (70.8 kW) at 2 625 take-off, 90 hp at 2 475 continuous; 4.0625 x 3.875 in, 201 cu in;
  // 188 lb = 85.3 kg without starter and generator (v, FAA E-252 rev 34 and EASA IM.E.101 agree); 795 x 800 x 730 mm (v, IM.E.101)
  c90_wood: {
    price: 22100,
    engine: { name: 'Continental C90-12F', mass: 85.3, powerW: 70800, aspiration: 'na', family: 'four', cooling: 'air', rpm: 2625 },
    prop:   { name: '2-blade wood 1.83 m', D: 1.83, Tstatic: 1519, kV2: 0.1839 },
  },
  // the Lycoming O-235-L2C (the Cessna 152's): 118 hp (88.0 kW) at 2 800 take-off, 115 hp at 2 700 continuous; 4.375 x
  // 3.875 in; 248 lb WITH starter and generator (v, Lycoming manual 60297-9; FAA TCDS
  // E-223 rev 19, a copy, 249 lb) - 30 lb (d) = 218 lb = 98.9 kg
  o235_mccauley: {
    price: 29300,
    engine: { name: 'Lycoming O-235-L2C', mass: 98.9, powerW: 88000, aspiration: 'na', family: 'four', cooling: 'air', rpm: 2800 },
    prop:   { name: '2-blade alloy 1.75 m', D: 1.75, Tstatic: 1705, kV2: 0.1682 },
  },
  // the Lycoming O-360-A4M: 180 hp (134.2 kW) at 2 700 (v, Lycoming SSP-110-3); 5.125 x 4.375 in; 295 lb with starter and
  // alternator (v, Lycoming operator manual 60297-12 p.2-8, lycoming.com) - 30 lb (d) = 265 lb = 120.2 kg
  o360_sensenich: {
    price: 49300,
    engine: { name: 'Lycoming O-360-A4M', mass: 120.2, powerW: 134200, aspiration: 'na', family: 'four', cooling: 'air', rpm: 2700 },
    prop:   { name: '2-blade alloy 1.88 m', D: 1.88, Tstatic: 2369, kV2: 0.1941 },
  },
  // the CubCrafters CC363i (the Carbon Cub EX-3 / FX-3's): 186 hp (138.7 kW), fuel injected, experimental; 272.1 lb =
  // 123.4 kg, fixed-pitch build, no contents line (v, cubcrafters.com and its service instruction CK-SI003), taken as
  // WITH starter and alternator (d: CubCrafters calls its CC340, 268.9 lb on the same sheet, 45 lb lighter than an O-320,
  // which only fits the O-320's figure with starter and alternator) - 30 lb (d, the Lycoming family's; FLAGGED, its
  // lighter starter unpublished) = 242.1 lb = 109.8 kg. Its rpm is
  // not published: 2 700 (k, the O-360 family's rating), FLAGGED
  cc363i_catto: {
    price: 49800,
    engine: { name: 'CubCrafters CC363i', mass: 109.8, powerW: 138700, aspiration: 'na', family: 'four', cooling: 'air', rpm: 2700 },
    prop:   { name: '2-blade composite 2.03 m', D: 2.03, Tstatic: 2549, kV2: 0.2263 },
  },
  // the Lycoming AEIO-360-A1E (the Extra 200's): 200 hp (149 kW) at 2 700 (v, EASA TCDS IM.E.032); 301 lb = 136.5 kg
  // without starter and alternator (v, IM.E.032; Lycoming's manual 60297-21 prints 331 lb with them)
  aeio360_mt3: {
    price: 51100,
    engine: { name: 'Lycoming AEIO-360-A1E', mass: 136.5, powerW: 149000, aspiration: 'na', family: 'four', cooling: 'air', rpm: 2700 },
    prop:   { name: 'MT 3-blade 1.80 m', D: 1.80, Tstatic: 2603, kV2: 0.209 },
  },
  // the Lycoming IO-390-A3A6 (the RV-14's): 210 hp (157 kW) at 2 700; 5.319 x 4.375 in; 307 lb = 139.3 kg without
  // starter and alternator (v, EASA TCDS IM.E.097); 780 x 492 x 870 mm (v)
  io390_hartzell: {
    price: 52000,
    engine: { name: 'Lycoming IO-390-A3A6', mass: 139.3, powerW: 157000, aspiration: 'na', family: 'four', cooling: 'air', rpm: 2700 },
    prop:   { name: '2-blade alloy 1.88 m', D: 1.88, Tstatic: 2630, kV2: 0.1941 },
  },
  // the Lycoming IO-540s, 5.125 x 4.375 in, 541.5 cu in (v, SSP-110-3 for the ratings; the weights from Lycoming's manual
  // 60297-10, read on a ManualsLib copy (vc), WITH starter and alternator, - 30 lb (d), as the O-540-B2C5 row):
  //   -AB1A5 (the Cessna 182S/T's): 230 hp (171.5 kW) at 2 400, 382 - 30 = 352 lb = 159.7 kg
  //   -D4A5 (the RV-10's; the Panthera's -V4A5 the same 260 hp, 414 lb): 260 hp (193.9 kW) at 2 700, 412 - 30 = 382 lb =
  //       173.3 kg
  //   -K1B5 (the Wilga 2000's): 300 hp (223.7 kW) at 2 700, 469 - 30 = 439 lb = 199.1 kg
  io540ab_hartzell3: {
    price: 53700,
    engine: { name: 'Lycoming IO-540-AB1A5', mass: 159.7, powerW: 171500, aspiration: 'na', family: 'four', cooling: 'air', rpm: 2400 },
    prop:   { name: '3-blade alloy 2.01 m', D: 2.01, Tstatic: 3077, kV2: 0.2606 },
  },
  io540d_hartzell3: {
    price: 56000,
    engine: { name: 'Lycoming IO-540-D4A5', mass: 173.3, powerW: 193900, aspiration: 'na', family: 'four', cooling: 'air', rpm: 2700 },
    prop:   { name: '3-blade alloy 2.03 m', D: 2.03, Tstatic: 3362, kV2: 0.2658 },
  },
  io540k_hartzell3: {
    price: 58900,
    engine: { name: 'Lycoming IO-540-K1B5', mass: 199.1, powerW: 223700, aspiration: 'na', family: 'four', cooling: 'air', rpm: 2700 },
    prop:   { name: '3-blade alloy 2.03 m', D: 2.03, Tstatic: 3698, kV2: 0.2658 },
  },
  // the aerobatic Lycomings (the Extras'): AEIO-540-L1B5, 300 hp (224 kW) at 2 700, 476 lb with starter and alternator
  // (v, Lycoming's manual 60297-21; the rating also EASA TCDS A.362) - 30 lb (d) = 446 lb = 202.3 kg; AEIO-580-B1A, 315 hp
  // (235 kW) at 2 700, 5.319 x 4.375 in, 446 lb = 202.3 kg without starter and alternator (v, EASA TCDS IM.E.027), 948 x 625 x 870 mm (v)
  aeio540_mt3: {
    price: 58900,
    engine: { name: 'Lycoming AEIO-540-L1B5', mass: 202.3, powerW: 224000, aspiration: 'na', family: 'four', cooling: 'air', rpm: 2700 },
    prop:   { name: 'MT 3-blade 2.00 m', D: 2.00, Tstatic: 3665, kV2: 0.258 },
  },
  aeio580_mt4: {
    price: 59900,
    engine: { name: 'Lycoming AEIO-580-B1A', mass: 202.3, powerW: 235000, aspiration: 'na', family: 'four', cooling: 'air', rpm: 2700 },
    prop:   { name: 'MT 4-blade 1.90 m', D: 1.90, Tstatic: 3847, kV2: 0.2712 },
  },
  // the Continental IO-360 SIX (the Skymaster's -C, the Be-103's -ES): 210 hp (157 kW) at 2 800, take-off = continuous;
  // 4.438 x 3.875 in, 360 cu in; 298 lb = 135.2 kg without starter and alternator (v, FAA TCDS E1CE rev 17 (vc) and EASA
  // IM.E.005); 930 x 840 x 670 mm (v)
  io360c_mccauley: {
    price: 52000,
    engine: { name: 'Continental IO-360-C', mass: 135.2, powerW: 157000, aspiration: 'na', family: 'four', cooling: 'air', rpm: 2800 },
    prop:   { name: '2-blade alloy 1.93 m', D: 1.93, Tstatic: 2677, kV2: 0.2046 },
  },
  // THE RADIALS the targets fly:
  // the Ivchenko AI-14RA (the Wilga 35/80's and the Gawron's): 260 bhp (193.9 kW) at 2 350 take-off, 220 bhp at 2 050
  // continuous (v, EASA TCDS A.061, the Wilga). MASS AND GEAR (s), FLAGGED: 197 kg dry and a 0.787 reduction (Jane's
  // 1982-83 via Wikipedia; no primary found). Its blower's rated altitude is not found: flown as sea-level rated ('na')
  ai14ra_us122: {
    price: 56000,
    engine: { name: 'Ivchenko AI-14RA', mass: 197, powerW: 193900, aspiration: 'na', family: 'four', cooling: 'air', layout: 'radial', rpm: 2350, gear: 1.2706 },
    prop:   { name: '2-blade wood 2.65 m', D: 2.65, Tstatic: 3806, kV2: 0.3857 },
  },
  // the PZL ASz-62IR-16 (the Dromader's): 721 kW at 2 200 take-off, 605 kW at 2 100 continuous at 1 500 m, single-speed
  // supercharger; 155.5 x 174.5 mm x 9, 29.87 L; reduction 0.687; 1 302 lb = 590.6 kg max dry; 1 328 mm long, 1 380 mm
  // across (v, EASA TCDS E.140 and FAA TCDS E10NE). On the dry convention as printed: E10NE says 'Starter, aircraft
  // accessories, propeller, and engine oil not included in engine weight'. The cap: below the R-1830 (DC-3 class)
  asz62ir_aw4: {
    price: 88700,
    engine: { name: 'PZL ASz-62IR-16', mass: 590.6, powerW: 721000, aspiration: 'super', critAlt: 1500, family: 'four', cooling: 'air', layout: 'radial', rpm: 2200, gear: 1.4556 },
    prop:   { name: '4-blade alloy 3.30 m', D: 3.30, Tstatic: 11737, kV2: 0.818 },
  },
  // the Warner radials (the Gee Bee Sportsters', the Fairchild 24's), seven cylinders, direct drive, dry WITHOUT starter
  // and generator (the TCDSs list them as additions, NOTE 5), the dry convention as printed. Scarab (FAA TCDS E-2, a copy):
  // 125 hp (93.2 kW) at 2 050, 4.25 x 4.25 in, 292 lb = 132.4 kg with magnetos; Super Scarab 165 (FAA TCDS E-214, a copy):
  // 175 hp (130.5 kW) at 2 250 take-off, 165 hp at 2 100 continuous, 4.625 x 4.25 in, 500 cu in, 341 lb = 154.7 kg
  scarab_wood: {
    price: 31600,
    engine: { name: 'Warner Scarab', mass: 132.4, powerW: 93200, aspiration: 'na', family: 'four', cooling: 'air', layout: 'radial', rpm: 2050 },
    prop:   { name: '2-blade wood 2.13 m', D: 2.13, Tstatic: 2019, kV2: 0.2492 },
  },
  superscarab165_wood: {
    price: 48800,
    engine: { name: 'Warner Super Scarab 165', mass: 154.7, powerW: 130500, aspiration: 'na', family: 'four', cooling: 'air', layout: 'radial', rpm: 2250 },
    prop:   { name: '2-blade wood 2.29 m', D: 2.29, Tstatic: 2652, kV2: 0.288 },
  },
  // THE AMATEUR IN-LINES (G165, the other half of the user's "more radial
  // engines and inline for small planes"). G157 added the radials and held
  // these back for a stated reason — an in-line was DRAWN on its side then,
  // and could only be a two-stroke besides, so the classic small in-lines
  // could not exist. Both are true no longer: G163 stood the bank up, G164
  // gave it an aim, and the two-stroke is a default rather than a law.
  //
  // BOTH ARE INVERTED, which is what an aero in-line almost always is — the
  // crankcase on top puts the crankshaft high and the propeller with it, and
  // it is the whole reason G164's `down` aim exists. The 3 kg of prop-shaft
  // extension a Gipsy carries is not modelled and not claimed.
  //
  // MASS AND POWER ARE PUBLISHED. The PROPS ARE DERIVED, not chosen: Tstatic
  // and kV2 are `genPropSynth`'s own output at each row's diameter, blade
  // count and standard pitch (propV0K 1.95, fm 0.477), which is the rule the
  // G158 rows above state and the reason registry and generator agree about
  // thrust. Reproducing the Jabiru row exactly from the same three numbers is
  // how I know I ran the right formula.
  mikron3_wood: {
    price: 23200,   // PRICE-CAL: 16000 -> 23200 (the four-stroke median x1.45)
    engine: { name: 'Walter Mikron III', mass: 74, powerW: 48000, aspiration: 'na', family: 'four', cooling: 'air', rpm: 2600 },
    prop:   { name: '2-pale bois 1.65 m', D: 1.65, Tstatic: 1094, kV2: 0.1495 },
  },
  gipsymajor1_wood: {
    price: 55000,   // PRICE-CAL: 26000 -> 55000 (zero-timed / overhauled GBP 34-55k)
    engine: { name: 'DH Gipsy Major 1', mass: 139, powerW: 97000, aspiration: 'na', family: 'four', cooling: 'air', rpm: 2350 },
    prop:   { name: '2-pale bois 1.98 m', D: 1.98, Tstatic: 1975, kV2: 0.2153 },
  },
  // THE AERO Vs (2026-09-05, the V test — the user: "test the V configs,
  // since they've never been done"). The registry had no V at all, the
  // bench's V row was marked UNVALIDATED and the panel could not even
  // select it (no 8 or 12 in the cylinder drop). These two are the published
  // normally-aspirated air-cooled inverted V8s the family's kM was fitted
  // on: the Hirth HM 508 (Arado Ar 79, Klemm Kl 35) and the Argus As 10
  // (Fieseler Storch, Bf 108 Taifun). Mass and power are published; the
  // PROPS are genPropSynth's own output at two wooden blades of 2.30 and
  // 2.40 m at standard pitch; the prices are the bent four-stroke law's.
  hirth508_wood: {
    price: 58000,   // PRICE-CAL: 40000 -> 58000 (the four-stroke median x1.45)
    engine: { name: 'Hirth HM 508D', mass: 186, powerW: 209000, aspiration: 'na', family: 'four', cooling: 'air', rpm: 3000, gear: 1.5 },
    prop:   { name: '2-pale bois 2.30 m', D: 2.30, Tstatic: 3641, kV2: 0.2905 },
  },
  argus10c_wood: {
    price: 55100,   // PRICE-CAL: 38000 -> 55100 (the four-stroke median x1.45)
    engine: { name: 'Argus As 10C', mass: 213, powerW: 176000, aspiration: 'na', family: 'four', cooling: 'air', rpm: 2000 },
    prop:   { name: '2-pale bois 2.40 m', D: 2.40, Tstatic: 3340, kV2: 0.3163 },
  },
  // THE COVERAGE FILL (2026-09-05, the engine-coverage study — the user:
  // "make sure we cover the whole scale from 50 HP to 1000 HP, on almost
  // all types"). The registry had NOTHING between 100 and 180 hp in a flat,
  // nothing at all between 200 and 300 hp in any layout, nothing between
  // 450 and 600, and no V. Every row here is a published engine: mass and
  // power are the manufacturer's, the PROP is genPropSynth's own output at
  // a stated diameter, blade count and standard pitch (never fitted), and
  // the price is the bent four-stroke law's (or the family's) rounded.
  // The blown ones say so and carry their critical altitude.
  //
  // THE FLATS: 100 -> 150 -> 180 -> 235 -> 310 -> 400 hp
  // ENGINE ROWS (WS-425, 22 Dec 2026; the dry convention): 268 lb with starter and alternator (v, Lycoming O-320
  // operator manual 'Detail weights', which says it includes them) - 30 lb (d: the AEIO-360 and IO-360-C1A's TCDS-to-manual
  // gap) = 238 lb = 108.0 kg. Was 122 kg (the manual's figure).
  o320_mccauley: {
    price: 52000,   // PRICE-CAL: 28000 -> 52000 (overhaul exchange $48-56k)
    engine: { name: 'Lycoming O-320-E2D', mass: 108.0, powerW: 112000, aspiration: 'na', family: 'four', cooling: 'air', rpm: 2700 },
    prop:   { name: '2-blade alloy 1.93 m', D: 1.93, Tstatic: 2137, kV2: 0.2046 },
  },
  // ENGINE ROWS (WS-425, 22 Dec 2026; the dry convention): 402 lb for the O-540-B2C5 / -E4A5, Lycoming's operator manual
  // 60297-10 weight table (vc, a ManualsLib copy, p.22), WITH starter and alternator (Lycoming's manuals say so: 60297-12
  // p.2-7), - 30 lb (d: the AEIO-360 and IO-360-C1A's TCDS-to-manual gap) = 372 lb = 168.7 kg. Was 176 kg.
  o540_hartzell: {
    price: 64000,   // PRICE-CAL: 38000 -> 64000 (overhaul exchange $61-67k)
    engine: { name: 'Lycoming O-540-B2C5', mass: 168.7, powerW: 175000, aspiration: 'na', family: 'four', cooling: 'air', rpm: 2575 },
    prop:   { name: '2-blade alloy 2.13 m', D: 2.13, Tstatic: 3073, kV2: 0.2492 },
  },
  // ENGINE ROWS (WS-425, 22 Dec 2026; the dry convention): 428.97 lb = 194.6 kg, 'weight without starter and alternator'
  // (v, EASA TCDS IM.E.100). Was 195 kg.
  io550_hartzell3: {
    price: 60900,   // PRICE-CAL: 42000 -> 60900 (the four-stroke median x1.45)
    engine: { name: 'Continental IO-550-N', mass: 194.6, powerW: 231000, aspiration: 'na', family: 'four', cooling: 'air', rpm: 2700 },
    prop:   { name: '3-blade alloy 1.98 m', D: 1.98, Tstatic: 3716, kV2: 0.2528 },
  },
  // ENGINE ROWS (WS-425, 22 Dec 2026; the dry convention): 601 lb, A1A / A1B, including the starter, the alternator, the
  // injection, magnetos, harness, plugs and baffles (v, Lycoming IO-720 operator manual 60297-19, 'Detail weights',
  // lycoming.com), - 30 lb (d: the AEIO-360 and IO-360-C1A's TCDS-to-manual gap) = 571 lb = 259.0 kg. Was 257 kg.
  io720_hartzell3: {
    price: 65300,   // PRICE-CAL: 45000 -> 65300 (the four-stroke median x1.45)
    engine: { name: 'Lycoming IO-720-A1A', mass: 259.0, powerW: 298000, aspiration: 'na', family: 'four', cooling: 'air', rpm: 2650 },
    prop:   { name: '3-blade alloy 2.03 m', D: 2.03, Tstatic: 4477, kV2: 0.2658 },
  },
  // the amateur turbo (the 912's blown sibling): 'turbo', held to 4 600 m. ENGINE ROWS (22 Dec 2026, the dry convention):
  // 82.2 kg 'engine with propeller speed reduction gearbox i = 2,54 with overload clutch, turbocharger, intercooler,
  // exhaust system' (v, flyrotax.com/products/915-is-a-isc-a; an older brochure's 84 kg added the ECU and injection) less
  // the ledger's Rotax-class starter 3.5 kg and integrated generator 0.9 kg (60_gen_spec.js; no breakdown
  // published, d) = 77.8 kg. Was 84 kg.
  rotax915_carbon: {
    price: 51600,   // PRICE-CAL: 34000 -> 51600 (new $48.5-55k)
    engine: { name: 'Rotax 915 iS', mass: 77.8, powerW: 105000, aspiration: 'turbo', critAlt: 4600, family: 'four', cooling: 'liquid', rpm: 5800, gear: 2.54 },
    prop:   { name: '3-blade carbon 1.80 m', D: 1.80, Tstatic: 2061, kV2: 0.2090 },
  },
  // THE 915's BIG BROTHER (FLAGSHIP, the user 2 Nov: "add the 916 iS engine row" - four aboard on floats wanted more
  // than the 915's T/W 0.24). Rotax's product page (flyrotax.com/products/916-is-c, read 2 Nov 2026): take-off power
  // 117 kW / 160 hp at 5 800 rpm (5 min; max continuous 101 kW / 137 hp at 5 500), full take-off power to 15 000 ft
  // (4 600 m, rounded as the 915's), gearbox i = 2.54, 1 352 cm3 (84 x 61 mm, the 915's bore and stroke), 85.8 kg with
  // the gearbox, overload clutch, turbocharger, intercooler and exhaust (the 915's 84 kg is the same scope).
  // Wikipedia (en.wikipedia.org/wiki/Rotax_916_iS) rounds the power to 119 kW; the maker's 117 is used. Its fuel flow
  // (10-20 % under the 915's at the same continuous power, the same page) is not a row: the family's SFC law reads
  // 'four' for both. The prop is genPropSynth's at 1.80 m, 3 carbon blades, standard pitch, 117 kW (the 915's row
  // through the same call gives its 2061 / 0.2090 exactly). Price: the game's ladder, the 915's +12 % with the power.
  // ENGINE ROWS (22 Dec 2026, the dry convention): 85.8 kg, the same scope as the 915's 82.2 (v, flyrotax.com/products/
  // 916-is-c), less the ledger's Rotax-class starter 3.5 kg and integrated generator 0.9 kg (60_gen_spec.js; no breakdown
  // published, d) = 81.4 kg. Was 85.8 kg.
  rotax916_carbon: {
    price: 55300,   // PRICE-CAL: 38000 -> 55300 (new $51-60k)
    engine: { name: 'Rotax 916 iS', mass: 81.4, powerW: 117000, aspiration: 'turbo', critAlt: 4600, family: 'four', cooling: 'liquid', rpm: 5800, gear: 2.54 },
    prop:   { name: '3-blade carbon 1.80 m', D: 1.80, Tstatic: 2216, kV2: 0.2090 },
  },
  // THE IN-LINE'S CEILING: the inverted six of the PT-19 trainer
  ranger440_wood: {
    price: 50800,   // PRICE-CAL: 35000 -> 50800 (the four-stroke median x1.45)
    engine: { name: 'Ranger L-440-5', mass: 170, powerW: 149000, aspiration: 'na', family: 'four', cooling: 'air', rpm: 2450 },
    prop:   { name: '2-blade wood 2.20 m', D: 2.20, Tstatic: 2821, kV2: 0.2658 },
  },
  // THE CLASSIC RADIALS: 150 -> 220 -> 300 -> 360 -> 450 -> 600 hp
  w670_hs2b: {
    price: 52200,   // PRICE-CAL: 36000 -> 52200 (the four-stroke median x1.45)
    engine: { name: 'Continental W-670-6A', mass: 211, powerW: 164000, aspiration: 'na', family: 'four', cooling: 'air', layout: 'radial', rpm: 2075 },
    prop:   { name: '2-blade alloy 2.59 m', D: 2.59, Tstatic: 3352, kV2: 0.3684 },
  },
  r755_hs2b: {
    price: 59500,   // PRICE-CAL: 41000 -> 59500 (the four-stroke median x1.45)
    engine: { name: 'Jacobs R-755-A2', mass: 230, powerW: 224000, aspiration: 'na', family: 'four', cooling: 'air', layout: 'radial', rpm: 2200 },
    prop:   { name: '2-blade alloy 2.59 m', D: 2.59, Tstatic: 4127, kV2: 0.3684 },
  },
  // the aerobatic radial of today (Yak-52, Sukhoi): supercharged, and
  // nearly ground-boosted — rated to 500 m
  m14p_v530: {
    price: 62400,   // PRICE-CAL: 43000 -> 62400 (the four-stroke median x1.45)
    engine: { name: 'Vedeneyev M-14P', mass: 214, powerW: 268000, aspiration: 'super', critAlt: 500, family: 'four', cooling: 'air', layout: 'radial', rpm: 2900, gear: 1.52 },
    prop:   { name: '2-blade alloy 2.40 m', D: 2.40, Tstatic: 4421, kV2: 0.3163 },
  },
  // the Wasp (Harvard, Otter, Ag Cat): ground-boosted — 600 hp at the
  // strip, 550 at 5 000 ft, so its ceiling is nearly the NA law
  r1340_hs12d40: {
    price: 75400,   // PRICE-CAL: 52000 -> 75400 (the four-stroke median x1.45)
    engine: { name: 'P&W R-1340-AN-1 Wasp', mass: 400, powerW: 447000, aspiration: 'super', critAlt: 300, family: 'four', cooling: 'air', layout: 'radial', rpm: 2250 },
    prop:   { name: '2-blade alloy 2.74 m', D: 2.74, Tstatic: 6792, kV2: 0.4123 },
  },
  // the two-stroke's 50 hp rung (mass with its gearbox, the 582's convention)
  rotax503_wood: {
    price: 4700,   // PRICE-CAL: 4000 -> 4700 (zero-time rebuild ~$4.8k)
    engine: { name: 'Rotax 503 UL + B red.', mass: 38, powerW: 37000, aspiration: 'na', family: 'two', cooling: 'air', rpm: 6800, gear: 2.58 },
    prop:   { name: '2-blade wood 1.60 m', D: 1.60, Tstatic: 901, kV2: 0.1406 },
  },
  // the electric ladder's missing rung: the 268 was one of the five motors
  // the electric mass law was fitted on and had no row of its own
  // ENGINE ROWS (WS-425, 22 Dec 2026, datasheet v1.7 C, emrax.com): continuous S1 by cooling AC 64 / LC 91 / CC 101 kW
  // (medium voltage; HV 58 / 82 / 90), 210 kW peak, 21.4 kg air-cooled (21.9 CC, 22.3 LC) (v). The row and its preset
  // are AIR-cooled (no coolant loop in the mass, the preset draws no liquid), so AC: 64 kW. Mass = motor 21.4 + an
  // Emsiso W90 controller 5.0 kg (LC/AC, 470 V class: EMRAX's recommended-controller list v1.4, 10 Apr 2026) = 26.4 kg,
  // the electric convention below (motor + controller). Was 107 kW / 20.3 kg (an old datasheet, the motor alone).
  // The prop stays on its curve (Tstatic x (64/107)^(2/3); kV2 unchanged through propV0K).
  emrax268_carbon: {
    price: 32000,
    engine: { name: 'EMRAX 268 / 64 kW', mass: 26.4, powerW: 64000, aspiration: 'electric', family: 'electric', cooling: 'air', rpm: 2400 },
    prop:   { name: '3-blade carbon 1.90 m', D: 1.90, Tstatic: 1536, kV2: 0.2328 },
  },
  outrunner2212_9x47: {
    price: 25,
    engine: { name: '2212 outrunner 1000KV / 3S', mass: 0.10, powerW: 180, aspiration: 'electric', family: 'electric', cooling: 'air', rpm: 9000 },
    prop:   { name: 'GWS 9x4.7 SlowFly', D: 0.229, Tstatic: 8.0, kV2: 0.0155 },
  },
  // THE ELECTRIC LADDER (G25). One 180 W park-flyer can was the whole
  // electric market; these seven run it from a 2 m RC model to an aerobatic
  // monster, matching the real market in both power AND price: 0.8 -> 2.2 ->
  // 12 -> 22 -> 55 -> 57.6 -> 260 kW against 55 -> 130 -> 3800 -> 9500 ->
  // 11000 -> 28000 -> 90000 cr.
  //
  // CONVENTIONS, because an electric row means slightly different things:
  //   - `mass` is MOTOR + CONTROLLER (the powerplant as normally equipped —
  //     the dry-engine convention's electric reading). THE BATTERY IS NOT
  //     IN IT: it is the fuel tank's analog, priced and weighed by the
  //     energy module (see HANDOVER riders), exactly as combustion rows
  //     exclude fuel. That is also why an EMRAX undercuts a Rotax 912 in
  //     credits and the sticker shock arrives with the packs.
  //   - `powerW` is the rating the market sells the unit by (continuous for
  //     the aircraft motors, takeoff/max for FES and the e-PPG, burst for
  //     RC cans) — tools/_eng_check.js prints the model's continuous
  //     reading against each so the gap stays visible.
  //   - EMRAX 228 vs E-811: nearly the same numbers, 2.5x the price — the
  //     difference IS the type certificate, and that is the honest market.
  // Tstatic on the A-65's own curve (P^2/3 D^2/3) and kV2 through
  // GEN_RULES.propV0K, like the middle-market rows above — and re-derived with
  // them at G158 when that constant moved.
  outrunner3548_12x6: {
    price: 55,
    engine: { name: '3548 outrunner 900KV / 4S', mass: 0.35, powerW: 800, aspiration: 'electric', family: 'electric', cooling: 'air', rpm: 11000 },
    prop:   { name: 'APC 12x6E', D: 0.305, Tstatic: 23.2, kV2: 0.0051 },
  },
  outrunner6374_18x10: {
    price: 130,
    engine: { name: '6374 outrunner 170KV / 12S', mass: 0.75, powerW: 2200, aspiration: 'electric', family: 'electric', cooling: 'air', rpm: 6300 },
    prop:   { name: 'carbone 18x10', D: 0.457, Tstatic: 59.5, kV2: 0.0115 },
  },
  eppg_direct_130: {
    price: 3800,
    engine: { name: 'e-PPG 12 kW direct drive', mass: 7.0, powerW: 12000, aspiration: 'electric', family: 'electric', cooling: 'air', rpm: 2500 },
    prop:   { name: '2-pale carbone 1.30 m', D: 1.30, Tstatic: 370, kV2: 0.0928 },
  },
  // THE ARCHAEOPTERYX'S DRIVE (GLIDERS WS-524, A0 for the user 23 Dec: 'do your research yourself'): the Ruppert
  // Archaeopteryx E's electric self-launch drive - 10.5 kW at 3800 rpm, and its propeller's thrust 370 N AT 75 km/h (the
  // flight manual v2.2 of 27 Dec 2016, as quoted on en.wikipedia 'Ruppert Archaeopteryx'; battery 14s Kokam 40 Ah,
  // 2.07 kWh). Sustainable Skies (2 May 2014, hedged) names an MGM Compro REX 30 at 15-18 kW: the manual prevails. A
  // folding propeller on a shaft, its diameter not published - the row's D is the drawn one's (the user's reprojection,
  // 0.95 m). maker: the one quoted point, which the pitch row's 'maker' value flies (64_gen_build: the curve through it,
  // the static bounded by momentum theory on the drawn disc, GEN_RULES.propMaker); Tstatic / kV2 below are that curve
  // on 0.95 m. mass: the motor + controller convention (the REX 30's 5.2 kg + ~1.8 kg controller, an ESTIMATE)
  ruppert_e105: {
    price: 4200,
    engine: { name: 'Ruppert 10.5 kW electric drive', mass: 7.0, powerW: 10500, aspiration: 'electric', family: 'electric', cooling: 'air', rpm: 3800 },
    prop:   { name: 'folding 2-blade 0.95 m', D: 0.95, Tstatic: 432, kV2: 0.143, maker: { V: 20.83, T: 370 } },
  },
  // THE E-LAZAIR'S MOTOR (SMALL-ENGINES, 24 Nov; the user: "twin Joby JM1 powerplants with Jeti SPIN Pro 300 controllers
  // and dual 16 cell 4 amp-hour battery packs that produce 63 volts, mounted in the wings"): the JOBY JM1, a high-torque
  // outer-rotor brushless motor - ~10 kW and ~21 N.m (the user; 10 kW / 21 N.m is 4550 rpm at the rating); Joby Motors'
  // own test (jobymotors.blogspot.com, 6 Feb 2014): more than 13 kW continuous and more than 4.5 kW/kg, one winding 13 kW
  // at 6500 rpm on 63 V - so ~2.9 kg of motor (13 / 4.5, derived). With its Jeti SPIN Pro 300 ESC (~0.6 kg, an
  // ESTIMATE) the row is 3.5 kg, the motor + controller convention above. Direct drive on 32 in props (the electric
  // Lazair, endless-sphere.com "Electric Lazair Takes Flight"). The thinner JM1S (~13 N.m continuous, 1.6x the speed per
  // winding - the same blog) is a note, not a row. ~$2 000 with its controller.
  jobyjm1_direct: {
    price: 3000,
    engine: { name: 'Joby JM1 10 kW + Jeti SPIN Pro 300', mass: 3.5, powerW: 10000, aspiration: 'electric', family: 'electric', cooling: 'air', rpm: 4550 },
    prop:   { name: '2-pale bois 0.81 m', D: 0.81, Tstatic: 239.3, kV2: 0.036 },
  },
  fes_folding_100: {
    price: 9500,
    engine: { name: 'FES sustainer 22 kW', mass: 9.0, powerW: 22000, aspiration: 'electric', family: 'electric', cooling: 'air', rpm: 4500 },
    prop:   { name: 'lames repliables 1.00 m', D: 1.00, Tstatic: 466, kV2: 0.0549 },
  },
  // ENGINE ROWS (WS-425, 22 Dec 2026, datasheet v1.7, emrax.com): continuous S1 AC 48 / LC 68 / CC 75 kW, 124 kW peak at
  // 5 500 rpm, 12.9 kg air-cooled (13.2 CC, 13.5 LC) (v). Air-cooled as the row and its preset are: 48 kW; mass = motor
  // 12.9 + the Emsiso W90 controller 5.0 kg (EMRAX's list v1.4) = 17.9 kg. Was 55 kW / 19.5 kg (the 2015 figures).
  // The prop stays on its curve (Tstatic x (48/55)^(2/3); kV2 unchanged).
  emrax228_3blade: {
    price: 11000,
    engine: { name: 'EMRAX 228 / 48 kW', mass: 17.9, powerW: 48000, aspiration: 'electric', family: 'electric', cooling: 'air', rpm: 2400 },
    prop:   { name: '3-pale composite 1.65 m', D: 1.65, Tstatic: 1154, kV2: 0.1756 },
  },
  // ELECTRIC-TRAINER (18 Nov; the user: "the radiators, the pumps, the coolant, everything, the cabling ... should just be
  // part of the engine"; "we have to modify the existing E811"): the E-811 AS INSTALLED - motor 23 kg + H300C controller
  // 8.1 kg + the motor and battery coolant loops (6.3 L, two radiators, two pumps, tanks, hoses) + the HV junction box and
  // cabling (POH-128 7-12..7-17; the loops and cabling DERIVED): 53 kg, liquid (was 30 kg, air: the motor and controller
  // only). The cards that carry it: the LS4 (unpowered: engOn 0, no mass), the e-trainer archetype (follows)
  e811_velis: {
    price: 31500,
    engine: { name: 'Pipistrel E-811 (certified)', mass: 53.0, powerW: 57600, aspiration: 'electric', family: 'electric', cooling: 'liquid', rpm: 2500 },
    prop:   { name: 'composite fixe 1.64 m', D: 1.64, Tstatic: 1231, kV2: 0.1477 },
  },
  // ENGINE ROWS (WS-425, 22 Dec 2026): CHECKED, UNCHANGED. Siemens: "a weight of just 50 kilograms, delivers a continuous
  // output of about 260 kilowatts" at 2 500 rpm, direct drive (v, Siemens press releases 24 Mar 2015 and 4 Jul 2016) - the
  // MOTOR. The row is motor + controller (the convention below); Siemens never published its inverter, so the 18 kg is
  // (d): the 500 A / 540-580 V controller class (Cascadia CM350DZ, 17.4 kg, EMRAX's list v1.4). No maker today: Rolls-
  // Royce closed the ex-Siemens eAircraft unit in 2024.
  sp260d_class: {
    price: 90000,
    engine: { name: 'SP260D-class 260 kW', mass: 68.0, powerW: 260000, aspiration: 'electric', family: 'electric', cooling: 'air', rpm: 2500 },
    prop:   { name: 'MT 3-pale 2.20 m', D: 2.20, Tstatic: 4313, kV2: 0.3121 },
  },
  // THE TURBOPROPS (2026-09-05, futureDesigns/TURBOPROP-2026-09-05.md §4) —
  // the PT6A reverse-flow pair the user named, a Caravan's and a Kodiak's.
  // Dry masses are P&W's (with the reduction gearbox, without the prop);
  // `flatK` is the flat-rating margin 05_atmos reads (core ~850 shp behind a
  // 675 rating; ~1 000 behind a 750); `length` is flange to accessory case,
  // for the engine box. The props are genPropSynth's own output at each
  // row's diameter, blades and rated power (standard pitch, aluminium) —
  // 7.7 kN static on the Caravan's 2.69 m three-blade is inside the
  // published band. Prices are the second-hand market's: 5-7x an R-985.
  pt6a114a_hartzell3: {
    price: 390000,   // PRICE-CAL: 240000 -> 390000 (P&WC flat-rate overhaul $350-433k (2025))
    engine: { name: 'P&W PT6A-114A', mass: 160, powerW: 503000, aspiration: 'turbine', family: 'turbine', cooling: 'air', flatK: 1.26, length: 1.60, rpm: 1900, cs: true },
    prop:   { name: 'Hartzell 3-blade 2.69 m', D: 2.69, Tstatic: 7657, kV2: 0.4667 },
  },
  pt6a34_hartzell4: {
    price: 420000,   // PRICE-CAL: 265000 -> 420000 (P&WC flat rate $387-455k (2026))
    engine: { name: 'P&W PT6A-34', mass: 150, powerW: 560000, aspiration: 'turbine', family: 'turbine', cooling: 'air', flatK: 1.33, length: 1.57, rpm: 2200, cs: true },
    prop:   { name: 'Hartzell 4-blade 2.44 m', D: 2.44, Tstatic: 8109, kV2: 0.4472 },
  },
  // THE MEDIUM PT6s (2026-09-05, the coverage fill — inside the study's
  // ruling 3, PT6 only): a King Air B200's -42 and a King Air 350's -60A,
  // the 850 and 1 050 shp rungs. Dry masses are P&W's; the props are
  // genPropSynth's output at each installation's four-blade diameter.
  pt6a42_hartzell4: {
    price: 455000,   // PRICE-CAL: 300000 -> 455000 (P&WC flat rate $420-489k (2026))
    engine: { name: 'P&W PT6A-42', mass: 183, powerW: 634000, aspiration: 'turbine', family: 'turbine', cooling: 'air', flatK: 1.24, length: 1.70, rpm: 2000, cs: true },
    prop:   { name: 'Hartzell 4-blade 2.36 m', D: 2.36, Tstatic: 8615, kV2: 0.4183 },
  },
  pt6a60a_hartzell4: {
    price: 590000,   // PRICE-CAL: 380000 -> 590000 (the turbine median x1.56)
    engine: { name: 'P&W PT6A-60A', mass: 218, powerW: 783000, aspiration: 'turbine', family: 'turbine', cooling: 'air', flatK: 1.20, length: 1.85, rpm: 1700, cs: true },
    prop:   { name: 'Hartzell 4-blade 2.67 m', D: 2.67, Tstatic: 10767, kV2: 0.5355 },
  },
  // THE PC-6's PT6A-27 (12 Nov, FIT-PROCEDURE; the user: "create your engine"), off the locked reference
  // tools/drafting/refs/pc6.json: 550 shp take-off and max continuous (FOCA TCDS F 56-10), 680 shp thermodynamic
  // (flatK 680/550), the P&WC dry mass ~149 kg (thin: the reference marks it so), the Hartzell HC-B3TN-3D three-blade
  // of 99-101 in (2.54 m, the middle) turning 2 200 rpm; the prop is genPropSynth's output (alu, standard) like every
  // PT6 row; length the -34's frame (62 in). PRICE: P&WC's 2026 flat-rate overhaul for the -27, $372k (capped $450k)
  pt6a27_hartzell3: {
    price: 410000,   // P&WC flat rate $372-450k (2026), the middle as the -114A / -34 rows take theirs
    engine: { name: 'P&W PT6A-27', mass: 149, powerW: 410135, aspiration: 'turbine', family: 'turbine', cooling: 'air', flatK: 1.236, length: 1.57, rpm: 2200, cs: true },
    prop:   { name: 'Hartzell 3-blade 2.54 m', D: 2.54, Tstatic: 6432, kV2: 0.4161 },
  },
  // THE SMALL PT6As the targets fly (WS-426, 22 Dec 2026; the conventions in the engine-rows block above): each row is
  // the ENGINE's certified take-off rating; `flatK` (d) from the TCDS's flat-rating corner, the inlet temperature the
  // rating holds to at sea level: 05_atmos flies min(1, flatK x sigma), so flatK = (273.15 + T) / 288.15 (no TCDS states a
  // thermodynamic shp). Dry weights as the TCDS defines them (basic engine with fuel and ignition systems).
  // (The turbines' basis is the TCDS dry weight, as the PT6A-27/-34/-114A rows': the starter-generator is the airframe's.)
  //   -20 (Twin Otter 100/200, Turbo Beaver): 550 shp (410.1 kW) / 579 eshp at 2 200 prop rpm, flat to 21.1 C; 286 lb =
  //       129.7 kg without the governor; 1 572 mm long (vc, FAA TCDS E4EA rev 26, a copy). Price on request: the law
  //   -135A (Dornier Seastar / ORCA, which derate it to 650 shp): 750 shp (559 kW) at 1 900, flat to 33.9 C; 157 kg;
  //       1 572 mm (v, EASA TCDS IM.E.094). P&WC flat-rate overhaul $386 000 (v, 2027 pricing)
  //   -140 (Grand Caravan EX): 867 shp (647 kW) at 1 900, flat to 39 C for take-off; 189 kg; 1 629 mm (v, IM.E.094; the
  //       Caravan's IM.A.226). P&WC overhaul programme $646 000 (v)
  //   -25C (PZL-130 Orlik TC-II): 750 shp (559.3 kW) at 2 200, flat to 30.6 C; 355 lb = 161.0 kg with the governor;
  //       1 598 mm (vc, E4EA). Price on request: the law
  pt6a20_hartzell3: {
    price: 291900,
    engine: { name: 'P&W PT6A-20', mass: 129.7, powerW: 410100, aspiration: 'turbine', family: 'turbine', cooling: 'air', flatK: 1.021, length: 1.572, rpm: 2200, cs: true },
    prop:   { name: 'Hartzell 3-blade 2.59 m', D: 2.59, Tstatic: 6516, kV2: 0.4326 },
  },
  pt6a135a_hartzell3: {
    price: 386000,
    engine: { name: 'P&W PT6A-135A', mass: 157, powerW: 559000, aspiration: 'turbine', family: 'turbine', cooling: 'air', flatK: 1.066, length: 1.572, rpm: 1900, cs: true },
    prop:   { name: 'Hartzell 3-blade 2.36 m', D: 2.36, Tstatic: 7529, kV2: 0.3592 },
  },
  pt6a140_hartzell3: {
    price: 646000,
    engine: { name: 'P&W PT6A-140', mass: 189, powerW: 647000, aspiration: 'turbine', family: 'turbine', cooling: 'air', flatK: 1.083, length: 1.629, rpm: 1900, cs: true },
    prop:   { name: 'Hartzell 3-blade 2.69 m', D: 2.69, Tstatic: 9057, kV2: 0.4667 },
  },
  pt6a25c_hartzell3: {
    price: 410700,
    engine: { name: 'P&W PT6A-25C', mass: 161.0, powerW: 559300, aspiration: 'turbine', family: 'turbine', cooling: 'air', flatK: 1.054, length: 1.598, rpm: 2200, cs: true },
    prop:   { name: 'Hartzell 3-blade 2.44 m', D: 2.44, Tstatic: 7701, kV2: 0.384 },
  },
};
// ============================================================
// ENGINE THERMO LAWS (G134). Two numbers per family, both quoted at RATED
// power because that is the sizing case (a climb at Vy, full throttle, on a
// hot day is what a cowl and a fuel plan are designed for):
//
//   sfcKgKWh  brake specific fuel consumption, kg per kWh of SHAFT work.
//             Four-strokes on avgas run 0.27-0.32 (the classic 0.45-0.52
//             lb/hp-h); simple two-strokes are half as thermally honest at
//             0.45-0.55. Electric burns nothing — its draw is powerW/eta
//             out of the pack, and eta carries that instead.
//   cool      fraction of SHAFT power rejected through the COOLING PATH the
//             `cooling` field names (fins or radiator — oil cooling rides in
//             it). SI aero engines shed roughly 0.4-0.5 x shaft power that
//             way (the exhaust's larger share leaves by the pipe and is not
//             a cowl's problem); two-strokes run hotter per kW, liquid
//             jackets recover a little as radiator-duct pressure. Electric
//             is (1/eta - 1): a 90%-efficient motor+controller rejects ~11%.
//
// One keeper: genEngineThermo() below is the ONLY reader — the burn model
// (arc 3) and the ventilation model (arc 4) both consume its output, so the
// constants live here once, next to the rows they annotate.
const GEN_ENG_THERMO = {
  four:     { sfcKgKWh: 0.30, eta: null, cool: { air: 0.45, liquid: 0.42 } },
  two:      { sfcKgKWh: 0.50, eta: null, cool: { air: 0.55, liquid: 0.50 } },
  // (VELIS-INSTALL, proto 17 Nov, the user: "a simple yet accurate thermal model for the electric engine ... mostly a kW
  // load"): an air-cooled motor rejects its own and its controller's loss, 11 % of the shaft (the E-811's 89 %, POH-128
  // 7-12); a LIQUID-cooled drive's loops also carry the packs' - ~2 % of a ~64 kW draw at take-off, 1.3 kW - 15 %
  electric: { sfcKgKWh: 0,    eta: 0.90, cool: { air: 0.11, liquid: 0.15 } },
  // A TURBINE (2026-09-05, futureDesigns/TURBOPROP-2026-09-05.md §1): a PT6
  // burns 0.33-0.37 kg/kWh at rated power (the classic 0.55-0.60 lb/shp-h);
  // the heat leaves BY THE PIPE and the cowl only cools the oil — ~5 % of
  // shaft power, which is why a turboprop nacelle is closed where a radial's
  // is a ring. Quoted at RATED like the rest; a turbine's part-load SFC is the
  // worst of the four (~1.3x at half power) and is the burn model's to carry.
  turbine:  { sfcKgKWh: 0.35, eta: null, cool: { air: 0.05, liquid: 0.05 } },
};

// `layout: 'radial'` (PERF STUDY chantier 2, 2026-09-15) on the radial rows:
// the drag build-up's cooling term reads it (a bare radial is a wall of
// cylinders; a Townend ring or a NACA cowl takes two thirds of that off) and
// the exhaust count (a collector ring's stubs). Additive; no other reader.
// The thermo sheet for one engine dict ({powerW, family, cooling, ...}).
// Legacy dicts predate the fields: an electric aspiration says 'electric',
// and every pre-G134 piston row without a declaration was a four-stroke on
// fins — the registry rows that are not (277, 582, 912) now say so.
function genEngineThermo(engine) {
  const e = engine || {};
  const family = GEN_ENG_THERMO[e.family] ? e.family
    : (e.aspiration === 'electric' ? 'electric' : 'four');
  const T = GEN_ENG_THERMO[family];
  const cooling = (e.cooling === 'liquid') ? 'liquid' : 'air';
  const kW = (e.powerW || 0) / 1000;
  return {
    family, cooling,
    sfcKgKWh: T.sfcKgKWh,
    eta: T.eta,
    // heat to reject through fins or radiator at rated power, kW
    coolKW: T.cool[cooling] * kW,
    // what full throttle actually consumes: kg/h of fuel, or kW of pack draw
    burnKgH: T.sfcKgKWh * kW,
    drawKW: T.eta ? kW / T.eta : 0,
  };
}

// THE SHAFT SPEED (the panel arc, session 1, 2026-09-11). Until this date the
// model had NO PROPELLER RPM in it (60_gen_spec.js says so, and names the
// missing rpm limit as a defect) and the tachometer on the dash was a
// decoration. The user's ruling: a DERIVED rpm law in core, one function,
// so the F0 chantier (torque, swirl) inherits it and the gates can test it.
//
// Every row now carries `rpm` — the RATED ENGINE speed, the number on the
// tacho — and, where a reduction unit sits between the crank and the prop,
// `gear` (prop = rpm / gear; the 912's 2.27, the 582's 2.62, the Twin Wasp's
// 16:9). A turbine row carries `cs: true`: its propeller is governed to a
// constant speed and the gauge that moves is torque, so `rpm` is Np at 100 %.
//
// THE LAW, for a fixed-pitch propeller. Engine torque is flat with speed at
// a throttle setting (true within a few per cent over the 60-100 % band of
// every aero piston); propeller torque falls with advance ratio with the
// SAME quadratic shape the model's own thrust law already has:
//     Qe = thrEff · powerK · Qr                    Qr = Pr / omegaR
//     Qp = Cq0 · rho · D^5 · (n^2 - (V / (D J1))^2)   Cq(J) = Cq0 (1 - (J/J1)^2)
// and equating the two gives the closed form
//     n = sqrt( thrEff · (powerK / sigma) · nS^2 + (V / (D J1))^2 )
// with nS = staticK · nR, the full-throttle STATIC speed as a fraction of
// rated (0.92: the A-65/74CK turns 2150 tied down against 2300 rated, the
// O-200 2400 against 2750 — the 0.87-0.94 band of every cruise prop), and
// J1 = V0 / (nR D): the torque runs out where the model's thrust runs out
// (V0 = sqrt(Tstatic / kV2), the synthesis's own zero-thrust speed). ONE new
// constant, and the anchors it reproduces on the A-65 (V0 = 78.7 m/s):
//     static 2116 · climb 24 m/s 2225 · cruise 33 m/s 2325
// against the J-3's real 2150 / 2200-2250 / 2300. A dead engine windmills
// at n = V / (D J1), which is what the second term is. Electric rows use the
// same law (a motor's torque is flat with speed at a command). A `cs` row
// returns nR whenever the engine is running.
//
// `thrEff` carries the IDLE: a running piston never turns slower than
// ~0.28 nR (the A-65 idles at 650), so the throttle maps to torque as
// idle + (1 - idle) thr with idle = (0.28 nR / nS)^2.
const GEN_SHAFT = {
  staticK: 0.92,     // static full-throttle rpm / rated, fixed-pitch cruise prop
  idleK: 0.28,       // idle rpm / rated
};
// PROPELLER shaft speed in rpm. `eng` is the engine dict (rpm, gear, cs),
// `pr` the prop record (D, Tstatic, kV2), `thr` 0..1, V the TRUE airspeed
// into the disc (m/s), `sigma` the density ratio and `powerK` the
// powerplant's own altitude ratio (05_atmos). `running` false = windmilling.
function genShaftRpm(eng, pr, thr, V, sigma, powerK, running) {
  const e = eng || {}, p = pr || {};
  const gear = e.gear > 0 ? e.gear : 1;
  const nR = (e.rpm > 0 ? e.rpm : 2300) / gear;
  const D = p.D > 0 ? p.D : 1.8;
  if (e.cs) return running === false ? 0 : nR;
  // (PHYSICS-AUDIT step 3, 2026-11-21: a FITTED propeller's torque runs out at its own pitch speed, pr.V1 - the redline
  //  speed over sqrt(1 - staticK^2), 60_gen_spec genPropFit - and a running engine is held at its rated speed (the
  //  solver's thrLimit keeps the throttle there; a caller that passes more reads the redline). A record without V1 -
  //  a registry row, an old def - keeps the law it had: the torque running out where the thrust does)
  const V0 = p.V1 > 0 ? p.V1 : (p.Tstatic > 0 && p.kV2 > 0) ? Math.sqrt(p.Tstatic / p.kV2) : 60;
  const J1 = V0 / (nR * D);
  const wind = Math.max(0, V) / (D * J1);
  const nS = GEN_SHAFT.staticK * nR;
  const idle = Math.pow(GEN_SHAFT.idleK * nR / nS, 2);
  const t = running === false ? 0
          : idle + (1 - idle) * Math.max(0, Math.min(1, thr || 0));
  const sig = sigma > 0 ? sigma : 1, pk = powerK >= 0 ? powerK : 1;
  const n = Math.sqrt(t * (pk / sig) * nS * nS + wind * wind);
  return p.V1 > 0 && running !== false && n > nR ? nR : n;
}
// the number on the tacho: engine speed, through the reduction unit
function genEngineRpm(eng, propRpm) {
  return propRpm * ((eng && eng.gear > 0) ? eng.gear : 1);
}

// A CUSTOM ENGINE'S PRICE (G134) — the market curve the registry's own rows
// sit on, fitted per family. Nobody certifies a garage engine, so the law
// tracks the UNCERTIFIED side of each ladder (an E-811 costs 2.5x an EMRAX
// for the paperwork; a custom build gets EMRAX pricing, which is the honest
// direction). Fit checked in tools/_engcustom_check.js against every row.
// PRICE-CAL 2026-11 (credits = USD 2025-26 at parity): each family's coefficient x its benchmarked rows' median
// real/game ratio - four-stroke 60 -> 87 (x1.45, sixteen engines against overhaul / exchange or new prices), two-stroke
// 90 -> 135 (x1.5), turbine 250 -> 390 (x1.56, the PT6As against P&WC's flat-rate overhaul); electric unchanged (no
// benchmark). The shape (the exponents, the knee) is G134's / 2026-09-05's, unchanged.
function genEnginePrice(family, powerW) {
  const kW = Math.max(0.05, (powerW || 0) / 1000);
  if (family === 'electric')
    return Math.round(kW < 3 ? 60 * CORE_MATH.pow(kW, 0.9)
                             : 300 * kW);
  if (family === 'two') return Math.round(135 * CORE_MATH.pow(kW, 1.15));
  // a turbine is the dear end of the market — 5-7x a radial of the same
  // power second-hand (a used PT6A-34 against a used R-985); fitted on the
  // two PT6A rows and banded by _engcustom_check like every other family
  if (family === 'turbine') return Math.round(390 * CORE_MATH.pow(kW, 1.1));
  // THE FOUR-STROKE LAW BENDS (2026-09-05): kW^1.3 is the AMATEUR market and
  // holds to the IO-360; above it the second-hand warbird market prices by
  // provenance more than by kilowatts. Fitted on the R-985 (336 kW, 48k) and
  // the R-1830 (895 kW, 65k): a knee at 130 kW, then kW^0.35 — within 2 % of
  // both, where the straight law read 2.4x and 6.4x. The R-1830's waiver in
  // _engcustom_check is retired by this line.
  const knee = 130;
  if (kW <= knee) return Math.round(87 * CORE_MATH.pow(kW, 1.3));
  return Math.round(87 * CORE_MATH.pow(knee, 1.3) * CORE_MATH.pow(kW / knee, 0.35));
}

// ============================================================
// WHERE AN ENGINE'S MASS SITS (2026-09-05, the cgFwd half-session of
// futureDesigns/TURBOPROP-2026-09-05.md §8). `cgAft` is the engine's centre
// of mass AFT OF ITS PROP FLANGE, in metres — engine-intrinsic, so it means
// the same thing on a nose, a nacelle and a pusher. The frame used to hang
// the whole engine on its mount nodes at the flange station: a PT6's mass sat
// 0.63 m ahead of where it is, a boxer's 0.20 — the longest arm on the
// aeroplane, wrong by the engine's own half-length.
//
// MEASURED, NOT DECLARED: every number is the bench's own `cgZ` for the
// preset that maps to the row (tools/_eng_gen.js resolve of the
// _eng_page.js preset, through CAGE_JOIN_ENGINES), which is the sum of the
// resolve's mass items along the crank. GATE ENGID §10 re-measures each one
// against the bench and goes red at 2 cm, so this table cannot drift from the
// engine it describes. A row whose entry is null (no preset behind it: the
// 3548 outrunner) hangs its mass where it always did, byte for byte. A row with
// NO entry at all (a row added later, in this file or at runtime) is not left
// at the flange: genEngineCgAft below reads the same engine's measurement
// under another key, else the table's own law (2026-11-12, the runtime-row fix).
const GEN_ENG_CG = {
  a65_sensenich74: 0.20, o200_eprops: 0.21, io360_mccauley: 0.24,
  jabiru2200_std: 0.20, vw2180_wood: 0.19, rotax912_warp: 0.23, rotax912is_warp: 0.23,
  rotax277_pusher: 0.11, rotax582_ivo: 0.17, rotax503_wood: 0.16,
  rotax185_direct: 0.11, pioneer55_chainsaw: 0.10, hirthf33_belt: 0.12, thor202_belt: 0.11,   // SMALL-ENGINES (24 Nov):
  thor250_belt: 0.11, thor303_belt: 0.12, simonini_mini3: 0.11, jobyjm1_direct: 0.08,              // the bench's, GATE ENGID
  verner7u_wood: 0.12, rotec3600_std: 0.12, clerget9b_wood: 0.14,
  mikron3_wood: 0.31, gipsymajor1_wood: 0.39,
  hirth508_wood: 0.35, argus10c_wood: 0.39,
  o320_mccauley: 0.24, o540_hartzell: 0.33, io550_hartzell3: 0.34,
  io720_hartzell3: 0.42, rotax915_carbon: 0.24, rotax916_carbon: 0.24, ranger440_wood: 0.50,
  w670_hs2b: 0.15, r755_hs2b: 0.16, m14p_v530: 0.14, r1340_hs12d40: 0.16,
  r985_hs2b20: 0.15, r1830_hs23e50: 0.16, merlin66_rotol4: 0.63,
  outrunner2212_9x47: 0.02, outrunner6374_18x10: 0.06, eppg_direct_130: 0.13, ruppert_e105: 0.13,
  fes_folding_100: 0.12, emrax228_3blade: 0.12, e811_velis: 0.19,
  sp260d_class: 0.31, emrax268_carbon: 0.14,
  pt6a114a_hartzell3: 0.63, pt6a34_hartzell4: 0.65, pt6a42_hartzell4: 0.71, pt6a27_hartzell3: 0.61,   // (the -27: measured on its preset, 0.606 - GATE ENGID's bench)
  pt6a60a_hartzell4: 0.78,
  // ENGINE ROWS (WS-426, 22 Dec 2026): the new presets' bench cgZ (GATE ENGID 10, measured on the box 21 Dec 22:01)
  rotax912uls_3blade: 0.24, c85_wood: 0.21, c90_wood: 0.21, o235_mccauley: 0.22, o360_sensenich: 0.24, cc363i_catto: 0.24,
  aeio360_mt3: 0.24, io390_hartzell: 0.25, io540ab_hartzell3: 0.33, io540d_hartzell3: 0.33, io540k_hartzell3: 0.33,
  aeio540_mt3: 0.33, aeio580_mt4: 0.34, io360c_mccauley: 0.30, ai14ra_us122: 0.14, asz62ir_aw4: 0.17, scarab_wood: 0.14,
  superscarab165_wood: 0.14, pt6a20_hartzell3: 0.59, pt6a135a_hartzell3: 0.62, pt6a140_hartzell3: 0.67, pt6a25c_hartzell3: 0.63,
  outrunner3548_12x6: null,
};
// THE SAME ENGINE UNDER ANOTHER KEY (2026-11-12). The per-key tables (GEN_ENG_CG
// here, GEN_DRIVE.eng in 33_drive) are keyed by the registry key, so a row they
// were never told about read NOTHING off them. Measured: a PC-6 on a runtime copy
// of the PT6A-114A row (the row unchanged, a new key) hung its 160 kg on the
// flange nodes instead of 0.63 m behind them, its prop bit the ground 0.5 s into
// the settle (the strike seized the engine) and the pilot rejected the take-off
// at 0 thrust, while every probe, which flies no settle, saw the full power.
// `genEngineRowKey(table, key, engine)` is the key a table knows for this row:
// the key itself when the table has it (every registry row today: no number
// moves), else the first key of the table whose registry engine is the SAME
// ENGINE (GEN_ENG_SAME: what fixes the block - name, dry mass, family, layout,
// length; power, rpm and the prop move neither its CG nor its cylinders), else
// the key (absent stays absent).
const GEN_ENG_SAME = ['name', 'mass', 'family', 'layout', 'length'];
function genEngineRowKey(table, key, engine) {
  if (!table || key == null || Object.prototype.hasOwnProperty.call(table, key)) return key;
  const E = engine || (POWERPLANTS[key] && POWERPLANTS[key].engine);
  if (!E) return key;
  for (const k of Object.keys(table)) {
    const R = POWERPLANTS[k] && POWERPLANTS[k].engine;
    if (R && GEN_ENG_SAME.every(f => R[f] === E[f])) return k;
  }
  return key;
}
// THE LAW FOR AN ENGINE NOBODY MEASURED: the CG aft of the flange goes as the
// block's size, mass^(1/3), with the coefficient the median of the measured
// rows of its class (a radial; else its family) - read off the table itself,
// so it cannot drift from it. Leave-one-out over the 43 measured rows: within
// 5 cm on most, 18 cm at worst (the inverted Ranger) - hanging the lump on the
// flange is wrong by the whole cgAft (0.63 m on a PT6). null when the class has
// no measured row.
function genEngineCgLaw(engine) {
  if (!engine || !(engine.mass > 0)) return null;
  const cls = e => (e.layout === 'radial' ? 'radial' : e.family);
  const c = cls(engine), cs = [];
  for (const k of Object.keys(GEN_ENG_CG)) {
    const v = GEN_ENG_CG[k], R = POWERPLANTS[k] && POWERPLANTS[k].engine;
    if (v != null && R && R.mass > 0 && cls(R) === c) cs.push(v / CORE_MATH.pow(R.mass, 1 / 3));
  }
  if (!cs.length) return null;
  cs.sort((a, b) => a - b);
  const n = cs.length, med = n % 2 ? cs[(n - 1) / 2] : (cs[n / 2 - 1] + cs[n / 2]) / 2;
  return Math.round(med * CORE_MATH.pow(engine.mass, 1 / 3) * 100) / 100;
}
// the one reader: a custom row's own number outranks the table's; a key the
// table does not know reads the same engine's entry, else the law
function genEngineCgAft(key, engine) {
  if (engine && engine.cgAft != null && isFinite(engine.cgAft)) return engine.cgAft;
  const k = genEngineRowKey(GEN_ENG_CG, key, engine);
  if (Object.prototype.hasOwnProperty.call(GEN_ENG_CG, k)) { const v = GEN_ENG_CG[k]; return v == null ? null : v; }
  return genEngineCgLaw(engine || (POWERPLANTS[key] && POWERPLANTS[key].engine));
}

const POLARS = {
  usa35b_AR7: { a3d: 4.34, Cl0: 0.35, aStall: 0.297, Cd0: 0.010, eAR: Math.PI * 0.75 * 6.95, Cm0: -0.080 },
  flat_tail_cub: { a3d: 3.4, Cl0: 0, aStall: 0.24, Cd0: 0.008, eAR: Math.PI * 0.7 * 3.7, Cm0: 0 },
  naca2215_AR9: { a3d: 4.66, Cl0: 0.22, aStall: 0.28, Cd0: 0.010, eAR: Math.PI * 0.8 * 9.14, Cm0: -0.045 },
  metal_tail_dc3: { a3d: 3.6, Cl0: 0, aStall: 0.25, Cd0: 0.009, eAR: Math.PI * 0.7 * 4.2, Cm0: 0 },
  naca2412_AR75: { a3d: 4.30, Cl0: 0.25, aStall: 0.314, Cd0: 0.008, eAR: Math.PI * 0.75 * 7.47, Cm0: -0.050 },
  metal_tail_c172: { a3d: 3.5, Cl0: 0, aStall: 0.24, Cd0: 0.009, eAR: Math.PI * 0.7 * 3.5, Cm0: 0 },
  chinook_wing_AR87: { a3d: 4.44, Cl0: 0.35, aStall: 0.293, Cd0: 0.010, eAR: Math.PI * 0.78 * 8.75, Cm0: -0.060 },
  fabric_tail: { a3d: 3.3, Cl0: 0, aStall: 0.26, Cd0: 0.010, eAR: Math.PI * 0.7 * 3.0, Cm0: 0 },
  jodel_wing_AR55: { a3d: 4.11, Cl0: 0.25, aStall: 0.28, Cd0: 0.0075, eAR: Math.PI * 0.85 * 5.55, Cm0: -0.050 },
  wood_tail: { a3d: 3.3, Cl0: 0, aStall: 0.24, Cd0: 0.009, eAR: Math.PI * 0.7 * 3.4, Cm0: 0 },
  foam_wing_AR56: { a3d: 4.0, Cl0: 0.25, aStall: 0.24, Cd0: 0.022, eAR: Math.PI * 0.8 * 5.6, Cm0: -0.055 },
  foam_tail: { a3d: 3.2, Cl0: 0, aStall: 0.22, Cd0: 0.015, eAR: Math.PI * 0.7 * 3.0, Cm0: 0 },
};

const PAR = {
  stabTrim: -0.0983,   // tuned: tunnel trim 24 m/s; in-flight bias acceptable
  rudderSign: 1,        // dr>0 = nose-left (probe reading corrected: +My = nose-LEFT)
  twSteer: 0.5,         // tailwheel deg per rudder deg
  fusCdA: [0.55, 1.30, 1.30], // body-axis CdA: axial, vertical, lateral
  // G2080 ENGINE-TORQUE: the propeller's four moments (30_solver propMoments), each 1 = on, 0 = off; read once per
  // makeSim, so an A/B sets it before building the sim. All on is the physics; the switch is the evidence's lever.
  propFx: { torque: 1, gyro: 1, pfactor: 1, swirl: 1 },
};

const CRR = 0.05, MU_LAT = 0.8, MU_BRAKE = 0.45;
// THE GROUND HAS A SURFACE (G115, the review's S2: "a takeoff run off a paved
// airfield and off a gravel bench are identical" — surfaceAt existed and was
// never asked). Rows are [rolling resistance, brake mu, lateral mu], keyed by
// the SURFACE enum. THE GRASS ROW IS THE THREE CLASSIC CONSTANTS ABOVE,
// verbatim: grass is HOME, and HOME is the datum every fleet gate was
// calibrated on — so the whole calm battery is bit-identical through this
// change, and only the paved field and the gravel benches read differently.
// Off-strip (surfaceAt returns -1) also reads the grass row for the same
// reason; a rougher off-field row is a decision to take with the fleet
// watching, not a default.
const GROUND_SURF = {
  0: [CRR, MU_BRAKE, MU_LAT],       // GRASS — the calibration datum
  // G121.3 — THE OFF-STRIP ROWS, the decision G115 deliberately deferred
  // "with the fleet watching" (a full --all battery judged this landing).
  // The biome classifier has answered these classes off-strip all along;
  // until now every one of them read as lawn.
  1: [0.06, 0.50, 0.75],            // ROCK — firm but uneven; rolls hard, grips
  2: [0.14, 0.25, 0.50],            // SCREE — loose stone rolling under the tyre
  3: [0.10, 0.30, 0.60],            // FOREST FLOOR — duff and roots, soft
  // WATER: hydrodynamic drag standing in for the hull this sim does not
  // have. The wheels reach the LAKEBED through the column (terrainH is the
  // bed), brakes do nothing in water, and there is almost no side grip —
  // a ditching decelerates hard and slews, which is the honest half of the
  // story; buoyancy and floats are a named cut, not a pretence.
  4: [0.35, 0.0, 0.20],
  5: [0.02, 0.55, 0.9],  // BISECT
  6: [0.045, 0.38, 0.75],           // GRAVEL — rolls almost as easy, brakes worse
  7: [0.10, 0.30, 0.6],             // SAND — reserved with the enum
  // SNOW-MUD (13 Nov 2026, the user: "if we develop snow, maybe we just develop mud; it's pretty much the same thing in the
  // end"): THE SOFT ROWS. Their three numbers are the FIRM BASE under the layer (what a tyre would roll on with nothing
  // to sink into); the layer itself - what a tyre or a ski SINKS into, and the drag that sinking costs - is GROUND_SOFT
  // below, by the same key. Placed only where a world or a premises record says so (27_premises RUNWAY_LOOKS 'snow' ...
  // 'softmud'); nothing in either world carries one by default, so every row above and every saved build reads as before.
  // Sources (each the middle of its range; ESTIMATES where said): Raymer, Aircraft Design (table 17.1, take-off ground roll):
  // firm dirt rolling 0.04 / brakes 0.3, soft turf 0.07 / 0.3, wet grass 0.08 / 0.2, icy concrete 0.02 / 0.06-0.10; ICAO
  // GRF / RCAM (Doc 9981, Circ 355) braking bands: compacted snow 'medium' ~0.30-0.35, dry snow over 3 mm 'medium' ~0.30,
  // wet snow / slush 'medium to poor' ~0.26-0.29, 'poor' <= 0.25. Side grip: a tyre's lateral limit sits a little over its
  // braking one on a loose surface (ESTIMATE, as the off-strip rows above).
  8:  [0.025, 0.30, 0.35],          // SNOW, PACKED: a groomed / rolled snow strip, cold (the altiport's)
  9:  [0.025, 0.25, 0.30],          // SNOW, POWDER: dry fresh snow over a packed base - the layer is deep
  10: [0.035, 0.18, 0.22],          // SNOW, WET: near 0 C, heavy and sticky ("worse than mud or even beach sand")
  11: [0.050, 0.28, 0.45],          // MUD, FIRM: a drying clay strip, the community field's first stage
  12: [0.060, 0.18, 0.30],          // MUD, SOFT: wet clay after rain - the wheels go in
  // SNOW-MUD LADDER (15 Nov, the user: grass "dry grass and wet grass and auto", "the sand gets firmer"): the WET RUNGS a
  // weather look climbs (07f GROUND_WX) or a fixed wet look stands on. Raymer table 17.1: wet grass rolls 0.08 and brakes
  // 0.2 (dry hard turf 0.05 / 0.4 - the grass row's datum); its side grip a little over its braking (ESTIMATE, as above).
  // Wet sand: a packed, damp beach - firm where dry sand is loose (the sand row's 0.10 is the loose one): rolls ~0.05,
  // brakes and grips better than the loose (ESTIMATE: no table in hand; the beach pilots' rule, firm wet sand below the
  // tide line, soft dry sand above it)
  13: [0.080, 0.20, 0.45],          // GRASS, WET: after rain or under dew - slippery to brake, a little draggier to roll
  14: [0.050, 0.40, 0.65],          // SAND, WET: firm, packed by its water
};
// (the weather codes 20-22 read their DRY rung's row wherever a reader has no world to resolve them with - 07f GROUND_WX)
GROUND_SURF[20] = GROUND_SURF[6]; GROUND_SURF[21] = GROUND_SURF[0]; GROUND_SURF[22] = GROUND_SURF[7];
const GROUND_DEF = GROUND_SURF[0];
// SNOW-MUD: THE SOFT LAYER - what a contact sinks into, keyed by the SURFACE code (GROUND_SURF's soft rows only; absent =
// a hard surface, the solver's line is the one it always was). THE FORM is Bekker's pressure-sinkage law p = k z^n
// (M.G. Bekker, Theory of Land Locomotion 1956 / Introduction to Terrain-Vehicle Systems 1969; J.Y. Wong, Theory of
// Ground Vehicles, ch. 2: the rigid wheel's sinkage and its COMPACTION RESISTANCE), k lumped (Bekker's kc/b + kphi), and
// the layer's DEPTH zMax (the firm base under it: nothing sinks deeper than the snow is). THE NUMBERS ARE FIT, not
// measured: the exponents sit in Bekker's families (fresh snow n ~1.4-1.6, wet clays and loams lower; Wong's table,
// RECALLED), the stiffness k is fit so that the stock wheel (D 0.4 m, standard carcass, 3 kN) reads the operational
// rules (FAA-H-8083-23's skiplane chapter; mountainflying.com's rule of thumb; AvWeb): soft ground lengthens a light
// aeroplane's take-off 20-50 %, wet or powder snow 2-3 x or stops it (the wheels' limit is about 4 in of dry snow, 1 in
// of wet). The published fresh-snow k (~200 kPa/m^n) is a virgin snowpack a man sinks into to the knee; a strip is
// settled, and these k are 10-30 x stiffer. Fit at the stock wheel, read at the others (GATE SOFTGROUND prints all):
//                   the extra rolling coefficient F/N, sinkage   stock 3 kN   C172 5 kN   tundra 3 kN   slim 3 kN
//   packed snow                                                  0.015 5 mm   0.019 7 mm  0.001 1 mm    0.023 7 mm
//   powder (DEEP SNOW: fresh)  all four through to the 30 cm base: compaction F/N 0.14 at 3 kN + the bulldozing, 192 N at rest,
//                              768 at 10 m/s, 2496 at 20 (the stock tyre) - no light aeroplane on wheels reaches flying speed
//   wet snow (DEEP SNOW)       through to the 15 cm base: compaction 0.12 at 3 kN + the bulldozing, 154 / 922 / 3226 N at 0 / 10 / 20 m/s
//   firm mud                                                     0.014 4 mm   0.019 6 mm  0.001 1 mm    0.023 6 mm   (FINISH 15 Nov: stiffened -
//                the C172's 0.28 m nose wheel at ~310 kPa bottomed the first fit's 6 cm and could not fly; now it rolls +36 %)
//   soft mud                                                     0.22 6.5 cm  0.30 10 cm  0.014 9 mm    0.29 9 cm
//   k     Pa/m^n, the layer's stiffness           n     the pressure-sinkage exponent
//   zMax  m, the layer's depth (the base under)   ski   [kinetic, static breakout] of a UHMW/PTFE ski bottom on it
//                                                       (SKI-REFERENCES-2026-11-13 4.1 / 4.6: ideal -3 C 0.03-0.05,
//                                                       cold dry 0.10-0.20, wet 0.08-0.12; breakout ~2 x)
// A NAMED CUT for the skis: one power law per layer. Fit at a tyre's 30-200 kPa, it lets a 7-10 kPa ski sink only cm into
// the powder, where real fresh snow takes a ski deeper and then stiffens as it compacts - a two-regime snow is the SKIS
// session's to add if its gates need it (a row field, absent = this law)
const GROUND_SOFT = {
  8:  { k: 3.0e7, n: 1.0, zMax: 0.03, ski: [0.04, 0.08] },   // packed: a little loose on a rolled base, cold (ski: ideal)
  // DEEP SNOW (the user, 15 Nov: "model the deep snow wheel effect ... I would expect this to fail without skis. That's the
  // whole point"): powder and wet snow are a VIRGIN layer, not a settled strip - Bekker's own fresh-snow stiffness (Wong's
  // table: n 1.6, kc 4.37 kN/m^2.6, kphi 196.72 kN/m^3.6 -> ~2e5 at a tyre's width; SKIS' sole reads the same), so a tyre
  // (100-300 kPa) goes through to the base - and the BULLDOZING it then pays, `bull` (groundBullWheel): the snow it shoves
  // ahead of its buried face, sig (Pa, the snow's resistance to being pushed: its strength at the face) + rho v^2 (the snow
  // driven to the wheel's speed: its bulk density, fresh powder ~150 kg/m^3, wet snow ~400). A ski PLANES on it (SKIS' law);
  // a wheel ploughs. The FAA's wheel limits (4 in of dry snow, 1 in of wet) are far under these layers' 30 and 15 cm
  9:  { k: 2.0e5, n: 1.6, zMax: 0.30, ski: [0.12, 0.24], bull: { rho: 150, sig: 5e3 } },   // powder: fresh, cold and dry, 30 cm over the base
  10: { k: 4.0e5, n: 1.2, zMax: 0.15, ski: [0.10, 0.20], bull: { rho: 400, sig: 8e3 } },   // wet: near 0 C, heavy and sticky, 15 cm
  11: { k: 1.2e7, n: 0.8, zMax: 0.03, ski: [0.25, 0.40] },   // firm mud: a skin over a firm base (no ski belongs here: ESTIMATE); FINISH: stiffened so a C172 operates (+36 %)
  12: { k: 1.3e6, n: 0.8, zMax: 0.25, ski: [0.30, 0.45] },   // soft mud: wet clay; the wheels go in (ski: ESTIMATE)
};
// A SKI's sliding friction on EVERY surface (the ski gear's interface, SKIS session): [kinetic, static breakout]. The
// soft rows read GROUND_SOFT's; the rest are ESTIMATES (a UHMW bottom on wet grass slides, on the hard ground it
// grinds; no source in hand) and water none (the water's own pass carries a ski that is in it)
const GROUND_SKI_MU = { 0: [0.25, 0.40], 1: [0.50, 0.60], 2: [0.45, 0.55], 3: [0.35, 0.50], 4: null, 5: [0.40, 0.50], 6: [0.45, 0.55], 7: [0.40, 0.50], 13: [0.18, 0.30], 14: [0.40, 0.50], 20: [0.45, 0.55], 21: [0.25, 0.40], 22: [0.40, 0.50] };   // (LADDER: a ski on wet grass slides better than on dry - ESTIMATE; the weather codes their dry rung's)
for (const k in GROUND_SOFT) GROUND_SKI_MU[k] = GROUND_SOFT[k].ski;
// THE TYRE ON SOFT GROUND, per carcass (TYRE_CN's keys): w the tread's width over the wheel's diameter, d its rated
// deflection over its section height (taken = its width). A tyre's FOOTPRINT on firm ground is then an ellipse
// pi/4 x l x 0.8 w, l = 2 sqrt(D d w) (the chord at that deflection), and THE PRESSURE IT PUTS ON THE GROUND IS ITS LOAD
// OVER THAT AREA (a tyre inflated for its aeroplane: the C172's 6.00-6 at 5 kN reads ~180 kPa, 26 psi, against its
// 29-38 psi; a tundra tyre ~40 kPa, 6 psi, against 6-15). RECALLED proportions (aircraft tyre tables; the low-pressure
// tundra tyre runs deeper deflection, a narrow high-pressure tyre shallower), ESTIMATES each
const TYRE_SOFT = { standard: { w: 0.32, d: 0.32 }, tundra: { w: 0.40, d: 0.40 }, slim: { w: 0.16, d: 0.25 },
                    tailwheel: { w: 0.30, d: 0.25 }, nosewheel: { w: 0.33, d: 0.30 } };
// -> [tread width b (m), footprint area A (m^2)] of a wheel of diameter D (m) of carcass `cls`
function tyreFootprint(cls, D) {
  const T = TYRE_SOFT[cls] || TYRE_SOFT.standard, b = T.w * D;
  return [b, Math.PI / 4 * 2 * Math.sqrt(D * T.d * b) * 0.8 * b];
}
// THE SINK: one scratch the two readers fill (no allocation in the solver's loop): z the sinkage (m), p the ground's
// pressure under the contact (Pa), F the compaction resistance (N, against the motion), cap 1 when the layer bottomed
// (the firm base carries the rest)
const GROUND_SINK = { z: 0, p: 0, F: 0, cap: 0 };
// A WHEEL (Bekker's rigid wheel, Wong eq. 2.60-2.62): sinkage z = [3 N / ((3 - n) b k sqrt D)]^(2 / (2n + 1)). A
// pneumatic tyre presses at most its load over its footprint (A, tyreFootprint): where the rigid wheel would press harder
// (k z^n > N / A) it flattens and sinks only to (N / (A k))^(1/n); never deeper than the layer. Resistance
// F = b k z^(n+1) / (n+1) (the trench compacted per metre) - in the rigid regime F / N ~ sqrt(z / D): a heavier load, a
// narrower or smaller wheel, a softer layer, all drag more. N newtons on the contact, b, D, A as above. -> F (N);
// GROUND_SINK holds the rest
function groundSinkWheel(S, N, b, D, A) {
  const G_ = GROUND_SINK;
  if (!(N > 0) || !S) { G_.z = 0; G_.p = 0; G_.F = 0; G_.cap = 0; return 0; }
  const n = S.n, k = S.k;
  let z = CORE_MATH.pow(3 * N / ((3 - n) * b * k * Math.sqrt(D)), 2 / (2 * n + 1));
  if (A > 0) { const zt = CORE_MATH.pow(N / (A * k), 1 / n); if (zt < z) z = zt; }
  G_.cap = 0; if (z > S.zMax) { z = S.zMax; G_.cap = 1; }
  G_.z = z; G_.p = k * CORE_MATH.pow(z, n);
  return (G_.F = b * k * CORE_MATH.pow(z, n + 1) / (n + 1));
}
// SNOW-MUD FINISH: THE DRAWN SINK - the pose the eye sees on a soft layer. The physics contact stays at the hard ground
// (the solver's sinkage is a drag and a readout, its named cut); the DRAWN aeroplane is lowered and tilted so its wheels
// (and skis) stand in the layer by what they sink. The plane through the contacts' sinkage in the world: pts [x, z, s]...
// (s >= 0, m), at least one; the best-fit plane s = a + b x + c z (one point: level; two: through both, level across them;
// three or more: least squares), returned as out = [s at (px, pz), ds/dx, ds/dz] - the drop under the pivot and the two
// slopes. Pure; the viewer (app.js poseModel) smooths it and turns it into a small rigid motion about the pivot
function groundSinkPose(pts, px, pz, out) {
  const N = pts.length; out = out || [0, 0, 0];
  if (!N) { out[0] = out[1] = out[2] = 0; return out; }
  let mx = 0, mz = 0, ms = 0;
  for (const q of pts) { mx += q[0]; mz += q[1]; ms += q[2]; }
  mx /= N; mz /= N; ms /= N;
  let sxx = 0, sxz = 0, szz = 0, sxs = 0, szs = 0;
  for (const q of pts) { const dx = q[0] - mx, dz = q[1] - mz, ds = q[2] - ms; sxx += dx * dx; sxz += dx * dz; szz += dz * dz; sxs += dx * ds; szs += dz * ds; }
  const det = sxx * szz - sxz * sxz;
  let b = 0, c = 0;
  if (N >= 3 && det > 1e-6 * (sxx + szz) * (sxx + szz)) { b = (sxs * szz - szs * sxz) / det; c = (szs * sxx - sxs * sxz) / det; }
  else if (sxx + szz > 1e-9) {
    // collinear (two wheels, or a line of them): the slope along the line's direction (the covariance's principal axis), level across it
    const tr = sxx + szz, dd = Math.sqrt(Math.max(0, (sxx - szz) * (sxx - szz) / 4 + sxz * sxz)), l1 = tr / 2 + dd;
    let ux = sxz, uz = l1 - sxx; if (Math.abs(ux) + Math.abs(uz) < 1e-12) { ux = sxx >= szz ? 1 : 0; uz = sxx >= szz ? 0 : 1; }
    const ul = Math.hypot(ux, uz); ux /= ul; uz /= ul;
    let tt = 0, ts = 0; for (const q of pts) { const t = (q[0] - mx) * ux + (q[1] - mz) * uz; tt += t * t; ts += t * (q[2] - ms); }
    const k = tt > 1e-12 ? ts / tt : 0; b = k * ux; c = k * uz;
  }
  out[0] = ms + b * (px - mx) + c * (pz - mz); out[1] = b; out[2] = c;
  return out;
}
// ...and the rigid motion it means, as a column-major 4x4 (THREE.Matrix4's order): about the pivot (px, py, pz), a roll
// about world x by +ds/dz and a pitch about world z by -ds/dx (small: a contact at +x goes down by ds/dx per metre), then a
// drop of v[0]. v = [drop, ds/dx, ds/dz] (groundSinkPose's, eased). The viewer premultiplies the drawn aeroplane's matrix by it
function groundSinkMatrix(v, px, py, pz, out) {
  out = out || new Array(16);
  const b = v[1], c = v[2], cb = CORE_MATH.cos(b), sb = CORE_MATH.sin(b), cc = CORE_MATH.cos(c), sc = CORE_MATH.sin(c);
  // R = Rx(c) * Rz(-b)
  const r00 = cb, r01 = sb, r02 = 0;
  const r10 = -cc * sb, r11 = cc * cb, r12 = -sc;
  const r20 = -sc * sb, r21 = sc * cb, r22 = cc;
  // t = p - R p + (0, -drop, 0)
  const tx = px - (r00 * px + r01 * py + r02 * pz), ty = py - (r10 * px + r11 * py + r12 * pz) - v[0], tz = pz - (r20 * px + r21 * py + r22 * pz);
  out[0] = r00; out[1] = r10; out[2] = r20; out[3] = 0;
  out[4] = r01; out[5] = r11; out[6] = r21; out[7] = 0;
  out[8] = r02; out[9] = r12; out[10] = r22; out[11] = 0;
  out[12] = tx; out[13] = ty; out[14] = tz; out[15] = 1;
  return out;
}
// DEEP SNOW: A WHEEL'S BULLDOZING (the row's optional `bull`, absent = none: the packed snow and the muds pay compaction
// only). Sunk z into a deep layer, a tyre's buried face (b wide, min(z, D) high) shoves the snow ahead: it resists by its
// strength, sig, and by the momentum of the snow driven to the wheel's speed v, rho v^2 (the ram that keeps a wheel in deep
// powder under flying speed whatever its power). Bekker's / Wong's bulldozing resistance in its simplest dynamic form; the
// numbers are ESTIMATES (fresh powder 100-200 kg/m^3, wet snow 300-500). -> F (N); call after groundSinkWheel (its z)
function groundBullWheel(S, z, b, D, v) {
  const B = S && S.bull;
  if (!B || !(z > 0)) return 0;
  return b * Math.min(z, D) * (B.sig + B.rho * v * v);
}
// A PLATE (a ski, a skid, a float's keel on the snow): N newtons over its bearing area A (m^2), w wide (m). The ground's
// pressure p = N / A sinks it to z = (p / k)^(1/n), never deeper than the layer; the PLOUGH - the trench its front compacts
// - resists F = w k z^(n+1) / (n+1) (SKI-REFERENCES 4.6: "plough drag proportional to sinkage times ski width"). The
// sliding friction is the ski's own (GROUND_SKI_MU), on top. -> F; GROUND_SINK holds the rest
function groundSinkPlate(S, N, A, w) {
  const G_ = GROUND_SINK;
  if (!(N > 0) || !(A > 0) || !S) { G_.z = 0; G_.p = 0; G_.F = 0; G_.cap = 0; return 0; }
  let z = CORE_MATH.pow(N / A / S.k, 1 / S.n);
  G_.cap = 0; if (z > S.zMax) { z = S.zMax; G_.cap = 1; }
  G_.z = z; G_.p = N / A;
  return (G_.F = w * S.k * CORE_MATH.pow(z, S.n + 1) / (S.n + 1));
}
// G1844 (DMG-TYRE): THE TYRE'S CORNERING STIFFNESS, per unit of its load (/rad): a rolling tyre's side force is
// C_alpha * tan(slip angle), linear, until it reaches the surface's Coulomb limit mu * N (the lateral mu of the row
// above), and C_alpha = TYRE_CN[class] * N. Per unit load because C_alpha/Fz of a pneumatic tyre near its rated
// load is roughly size-independent (a bigger tyre carries a bigger rated load); the class is the carcass and its
// pressure. RANGES RECALLED from the tyre literature, not measured here (A0 to check against a source in hand):
// light-aircraft and car-sized pneumatic tyres at rated load and pressure read ~0.1-0.2 /deg = 6-11 /rad (NASA TR
// R-64, Smiley & Horne 1960, aircraft tyres; Pacejka's car tyres ~0.15-0.2 /deg); a low-pressure bush ("tundra")
// tyre at 6-15 psi is softer, ~3-6 /rad; a narrow high-pressure tyre stiffer, ~8-13; a solid or small hard
// tailwheel tyre ~8-15; a 5.00-5 nose wheel ~6-10. Each value the middle of its range. Keyed by the build's wheel
// carcass (the cage's whProfile: standard, tundra balloon, slim) for the mains and by the gear type for the third.
const TYRE_CN = { standard: 8, tundra: 4.5, slim: 10, tailwheel: 10, nosewheel: 8 };
// G3800 (TAILWHEELS): THE STEERABLE TAILWHEEL, the Scott 3200 class (30_solver twLine, law 1) - and the castoring
// fork's friction for laws 1 and 2. What the sources give, and what is derived (reports/evidence/TAILWHEELS/README.md):
//  arc     THE BREAKOUT, the pawl's arc: 35 deg a side. "Steerable within a limit each side of center; beyond it the
//          tailwheel breaks free and becomes full swiveling" (FAA-H-8083-3 ch.14); Univair's 3200 sheet: "positive
//          steering control far BEYOND rudder travel, and release easily and automatically to full swivel when the
//          aircraft is turned around" - so wider than the linked wheel's own 28.6 deg (twSteer 0.5 rad, full pedal):
//          a wheel rolling on its steered line stays inside it, a tail DRAGGED round (a braked pivot, full rudder and
//          power) takes its track past it and the tyre turns the fork out. The published arc (Scott's Handbook 16) was
//          not reachable from this session; 35 = the linked travel plus a margin. The brief asked for the trigger as
//          "the side force over the detent": MEASURED, the side force cannot tell a pivot from a take-off - with the
//          breakout off, the held side force over the tyre's static grip read 1.05-1.30 at the autopilot's own full-
//          power start (the tail creeping, the tyre at its at-rest Coulomb law) and 1.18-1.52 in a braked pivot
//          (Cub, Jodel, Rufus; tools/tw_probe.js) - what differs is the tail SLIDING past the arc
//  vSlide  the contact's own ground speed under which its track is not read (0.15 m/s: the creep, not a slide)
//  tau     the track held over 0.25 s: the lattice's substep jitter is not a slide (G3575: a breakout on the raw node's
//          side force castored the DC-3 into a weave)
//  Mf0     the kingpin's swivel friction, Scott's own setting as owners quote it: "5 to 6 pounds (approximately 23 to
//          28 pound inches of torque)" at the 3.5 in steering arm - 25 lb in = 2.8 N m - read as at a Cessna 170's tail
//          load (Nref 980 N: ~10 % of its 998 kg gross): the free fork lags its track by it (the castor's damping)
//  trailK  the fork's trail over the wheel's radius (an 8 in 3200: ~1.4 in, 0.35 r) - DERIVED from the fork's
//          proportions, not a published number
//  defl    the steering springs' give at the tyre's full grip (lateral mu x N x trail): 0.06 rad - DERIVED (the 3239
//          kit's rate is not published); the DRAWN fork's angle (out.twAng), not flown: in series with the tyre, 0.35 rad
//          cut a lightly loaded tail's cornering stiffness 5x (the inverted V's tip wheels ground-looped on the roll-out,
//          132 deg) and even 0.06 tightened the Jodel's taxi turn by 21 % (GATE DMGTYRE); the arc's breakout needs no give
//  E       the pawl's catch: it drops in within 0.12 rad of the arm (G3575's, kept)
//  wRl     WS-076: the rate (rad/s) the steering springs (or the lock pin's cam) bring a caught fork onto its arm once the
//          pawl is in - the fork was where the castor left it, within E: no step in the line or the drawing (a CHOSEN
//          rate, 0.12 rad in 30 ms; nothing published)
const TW_SCOTT = { arc: 0.61, vSlide: 0.15, Mf0: 2.8, Nref: 980, trailK: 0.35, defl: 0.06, tau: 0.25, E: 0.12, wRl: 4 };
// G3800: THE TAIL SKID's steel shoe, sliding mu by the SURFACE enum (GROUND_SURF's keys). A flat steel skid on a dry
// lakebed averages 0.36 (NASA TM, Sefie 1979, after Dreher & Batterson TN D-999, metal skids on concrete, asphalt and
// lakebed) - the grass row; steel on concrete 0.45 (casex's aircraft-materials table) - the paved rows; the loose and
// soft rows dig the shoe in a little more; on a lakebed under water the shoe hardly drags (the water's own drag is the
// wet pass's)
const TW_SKID_MU = { 0: 0.36, 1: 0.45, 2: 0.50, 3: 0.40, 4: 0.10, 5: 0.45, 6: 0.42, 7: 0.45, 8: 0.10, 9: 0.15, 10: 0.15, 11: 0.40, 12: 0.40, 13: 0.30, 14: 0.45 };   // (LADDER 13 wet grass: the shoe slides a little more; 14 wet sand: as sand)   // SNOW-MUD: a steel shoe on snow ~0.10-0.15 (ESTIMATE: a sled's steel runner; Engineering Toolbox's 0.35-0.40 is aluminium on snow), on mud the soft ground's

