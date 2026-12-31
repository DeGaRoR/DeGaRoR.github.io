// gen_comp.js - GEN-COMP (A0 31 Dec 2026, the user: "don't forget you have suggested we could compress the textures that we
// generate"): THE PICTURES THE GAME MAKES ITSELF, COMPRESSED BEHIND. The island's colour grids (render_world: the albedo, the
// tint) are derived in the page and went up as raw RGBA8, 46 MiB each on the 3095 x 3920 grid, never released in flight. Once a
// grid is on the card its bytes are free (gpuOnly dropped them); with GEN-COMP they are TRANSFERRED to one worker instead, which
// writes BC7 blocks (bc7_enc.js: mode 6, its text pasted in, house_tarr.js's way) - a quarter, 11.6 MiB - and the page swaps the
// compressed texture in when they come back (a message event: between two pictures, never inside one) and frees the raw one.
// The same filtering as the raw texture (no mips: it had none), the same sRGB decode in the hardware, the same sampler slot: no
// program changes, nothing links. No BPTC on the card, no Worker, no BC7: nothing happens, the raw texture stays.
// OFF by default until measured: ?gencomp=1 turns it on (?gencomp=0 / absent: off). ?gencompq=1: the worker also reads its blocks
// back and gives the error (PSNR of the colour and of the alpha, apart) - for the rig, not the game.
//
//   GEN_COMP.on(renderer)          -> bool   (asked once a load: the switch, the extension, a Worker, BC7)
//   GEN_COMP.encode(name, rgba, w, h) -> Promise<{ data (BC7 blocks), ms (the worker's), q: null | { rgb, a } }>
//                                     rgba: a Uint8Array over its OWN buffer, which is TRANSFERRED (the caller must not keep it)
//   GEN_COMP.stats                 { want, jobs, done, failed, workerMs, swaps: [{ name, w, h, rawMB, bc7MB, workerMs, uploadMs, q, freed }] }
var GEN_COMP = (function () {
  'use strict';
  const stats = { want: null, jobs: 0, done: 0, failed: 0, workerMs: 0, swaps: [], why: '' };
  const qs = () => { try { return typeof location !== 'undefined' ? location.search || '' : ''; } catch (e) { return ''; } };
  function on(renderer) {
    if (stats.want !== null) return stats.want;
    const B = typeof window !== 'undefined' && window.BC7;
    const why = !/[?&]gencomp=1(?:&|$)/.test(qs()) ? 'off (?gencomp=1 turns it on)'
      : typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL ? 'no Worker'
      : !(B && B.bc7Encode) ? 'no BC7 encoder'
      : !(typeof THREE !== 'undefined' && THREE.CompressedTexture && THREE.RGBA_BPTC_Format) ? 'no CompressedTexture'
      : !(renderer && renderer.extensions && renderer.extensions.has && renderer.extensions.has('EXT_texture_compression_bptc')) ? 'no BPTC on this card' : '';
    stats.why = why || 'on'; stats.want = !why;
    return stats.want;
  }
  // the worker: bc7Encode's own text and one message - the bytes in, the blocks out (both transferred); with q the blocks are read
  // back here (mode 6 only, the one the encoder writes) and the error given as PSNR, the colour and the alpha apart
  const WORKER = `const WT = [0, 4, 9, 13, 17, 21, 26, 30, 34, 38, 43, 47, 51, 55, 60, 64];
function psnrOf(b, src, w, h) {
  const bw = Math.max(1, (w + 3) >> 2); let sc = 0, sa = 0, nc = 0, na = 0, maxA = 0;
  const E0 = [0, 0, 0, 0], E1 = [0, 0, 0, 0];
  for (let k = 0, n = b.length >> 4; k < n; k++) {
    const P = k * 16; let at = 0;
    const bits = c => { let r = 0; for (let i = 0; i < c; i++, at++) r |= ((b[P + (at >> 3)] >> (at & 7)) & 1) << i; return r; };
    if (bits(7) !== 64) return null;
    for (let c = 0; c < 4; c++) { E0[c] = bits(7); E1[c] = bits(7); }
    const p0 = bits(1), p1 = bits(1); for (let c = 0; c < 4; c++) { E0[c] = E0[c] * 2 + p0; E1[c] = E1[c] * 2 + p1; }
    const bx = (k % bw) * 4, by = ((k / bw) | 0) * 4;
    for (let i = 0; i < 16; i++) { const t = WT[bits(i ? 4 : 3)], x = bx + (i & 3), y = by + (i >> 2); if (x >= w || y >= h) continue;
      const o = (y * w + x) * 4;
      for (let c = 0; c < 4; c++) { const v = ((64 - t) * E0[c] + t * E1[c] + 32) >> 6, d = v - src[o + c];
        if (c < 3) { sc += d * d; nc++; } else { sa += d * d; na++; if (Math.abs(d) > maxA) maxA = Math.abs(d); } } }
  }
  const P = (s, n) => s ? +(10 * Math.log10(65025 * n / s)).toFixed(2) : 99;
  return { rgb: P(sc, nc), a: P(sa, na), maxA };
}
onmessage = e => {
  const m = e.data;
  try {
    const src = new Uint8Array(m.buf), t0 = performance.now(), out = bc7Encode(src, m.w, m.h), ms = Math.round(performance.now() - t0);
    const q = m.q ? psnrOf(out, src, m.w, m.h) : null;
    postMessage({ id: m.id, out, ms, q }, [out.buffer]);
  } catch (err) { postMessage({ id: m.id, err: String(err && err.message || err) }); }
};`;
  let W = null, seq = 0;
  const pend = new Map();
  function worker() {
    if (W) return W;
    const url = URL.createObjectURL(new Blob([window.BC7.bc7Encode.toString() + '\n' + WORKER], { type: 'text/javascript' }));
    W = new Worker(url);
    W.onmessage = e => { const r = e.data, p = pend.get(r.id); if (!p) return; pend.delete(r.id);
      if (r.err) { stats.failed++; p.rej(new Error(r.err)); return; }
      stats.done++; stats.workerMs += r.ms; p.res({ data: r.out, ms: r.ms, q: r.q }); };
    W.onerror = e => { for (const p of pend.values()) { stats.failed++; p.rej(new Error('gen_comp worker: ' + (e && e.message))); } pend.clear(); };
    return W;
  }
  // the jobs run one after the other in the worker (its own queue: one message at a time), so only one picture is ever being worked
  function encode(name, rgba, w, h) {
    return new Promise((res, rej) => {
      if (!stats.want) { rej(new Error('gen_comp is off')); return; }
      if (rgba.byteOffset || rgba.byteLength !== rgba.buffer.byteLength) rgba = rgba.slice();   // (a view on a bigger buffer: its own copy goes)
      const id = ++seq; pend.set(id, { res, rej, name }); stats.jobs++;
      worker().postMessage({ id, buf: rgba.buffer, w, h, q: /[?&]gencompq=1(?:&|$)/.test(qs()) }, [rgba.buffer]);
    });
  }
  const API = { on, encode, stats, workerSrc: () => WORKER };   // (workerSrc: GATE GENCOMP runs the worker's text in node)
  if (typeof window !== 'undefined') window.GEN_COMP = API;
  return API;
})();
