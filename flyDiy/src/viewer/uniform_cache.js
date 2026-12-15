// uniform_cache.js - UNI-CACHE (PERF-LEAD 15 Dec; ?unicache=1, OFF by default): an ARRAY uniform goes to the card only when it changed.
// three keeps the last value of every SINGLE uniform and compares before it sends (SingleUniform.cache); an array (PureArrayUniform: the
// aeroplane's wear and decal rows, the mist's, the clouds' points, the shadow's matrices) it sends at every change of material, changed or
// not. Counted on the C172's taxi on Retro: 2 716 of the frame's 9 540 GL calls, every one the same bytes the program already held.
// Here each array of each program gets the same compare three gives the single ones. The same values reach the same programs, so the
// picture is the same; a program's uniforms are its own and nothing else writes them, so the last value sent IS what it holds.
//   the hook: renderer.info.programs (three's own list) is heard on push, and a program's getUniforms on its FIRST use - never before it
//   (reading the uniforms of a program still linking would wait for the link); a restored context brings a new list, heard again
(function () {
  'use strict';
  const W = typeof window !== 'undefined' ? window : globalThis;
  const FLOATS = { 5126: 1, 35664: 2, 35665: 3, 35666: 4, 35674: 4, 35675: 9, 35676: 16 };   // float, vec2-4, mat2-4 (samplers and ints stay three's)
  const S = { on: false, seen: 0, arrays: 0, sent: 0, kept: 0 };
  // differs(c, v, w): v (numbers, or three's vectors, colours, matrices) against the last bytes sent; c takes v's
  function differs(c, v, w) {
    let ch = false, f; const n = v.length;
    if (typeof v[0] === 'number') { if (n > c.length) { c[0] = NaN; return true; } for (let i = 0; i < n; i++) { f = Math.fround(v[i]); if (c[i] !== f) { c[i] = f; ch = true; } } return ch; }
    const m = Math.min(n, c.length / w | 0); let k = 0;
    for (let i = 0; i < m; i++) { const q = v[i]; if (!q) { c[0] = NaN; return true; } const e = q.elements;
      if (e) { for (let j = 0; j < w; j++, k++) { f = Math.fround(e[j]); if (c[k] !== f) { c[k] = f; ch = true; } } continue; }
      const col = q.isColor;
      f = Math.fround(col ? q.r : q.x); if (c[k] !== f) { c[k] = f; ch = true; } k++;
      f = Math.fround(col ? q.g : q.y); if (c[k] !== f) { c[k] = f; ch = true; } k++;
      if (w > 2) { f = Math.fround(col ? q.b : q.z); if (c[k] !== f) { c[k] = f; ch = true; } k++; }
      if (w > 3) { f = Math.fround(q.w); if (c[k] !== f) { c[k] = f; ch = true; } k++; } }
    return ch;
  }
  function wrap(u) {
    if (u.seq) { for (const q of u.seq) wrap(q); return; }
    const w = FLOATS[u.type]; if (!w || !(u.size > 1) || typeof u.setValue !== 'function' || u.uniCache) return;
    const set = u.setValue; let c = new Float32Array(u.size * w).fill(NaN); u.uniCache = true; S.arrays++;   // (NaN: never equal, so the first value always goes)
    u.setValue = function (gl, v, t) { if (!S.on) { c[0] = NaN; return set.call(this, gl, v, t); } if (!v || !v.length || differs(c, v, w)) { S.sent++; return set.call(this, gl, v, t); } S.kept++; };
  }
  function hear(p) {
    if (!p || p.uniHeard || typeof p.getUniforms !== 'function') return; p.uniHeard = true; S.seen++;
    const get = p.getUniforms; p.getUniforms = function () { const u = get.call(p); if (u && u.seq) { wrap(u); p.getUniforms = get; } return u; };
  }
  function install(renderer) {
    const L = renderer && renderer.info && renderer.info.programs; if (!L || L.uniHeard) return false;
    Object.defineProperty(L, 'uniHeard', { value: true }); for (const p of L) hear(p);
    Object.defineProperty(L, 'push', { configurable: true, writable: true, value: function () { for (let i = 0; i < arguments.length; i++) hear(arguments[i]); return Array.prototype.push.apply(this, arguments); } });
    return true;
  }
  // start(renderer, canvas): app.js, once the renderer is made. Nothing is hooked without the switch
  function start(renderer, canvas) {
    const q = typeof location !== 'undefined' && location.search ? location.search : '';
    if (!/[?&]unicache=1(?:&|$)/.test(q)) return false;
    if (!install(renderer)) return S.on; S.on = true;   // (once a renderer, whichever of app.js and this file comes last)
    if (canvas && canvas.addEventListener) canvas.addEventListener('webglcontextrestored', () => install(renderer));   // (after three's own handler: its list is new)
    return true;
  }
  const API = { start, install, differs, wrap, stats: S, set(b) { S.on = !!b; } };
  W.UNI_CACHE = API; if (typeof module !== 'undefined' && module.exports) module.exports = API;
  // THE BUILT PAGE runs the world's files after app.js has made its renderer (dev.html runs them before): started here then. The programs
  // made meanwhile are heard too (three asks a program for its uniforms at every use). 15 Dec: the first browser run measured nothing for this
  if (W.FLYDIY_RENDERER) start(W.FLYDIY_RENDERER, W.FLYDIY_RENDERER.domElement);
})();
