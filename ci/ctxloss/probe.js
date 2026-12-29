#!/usr/bin/env node
// probe.js - WS-832 (Garage·phone, 29 Dec; the user: "I look things up in other tabs and apps, come back, and most of the time have
// to reload the game"). A READ, not a gate. Chromium through tools/page_rig.js (software GL: no GPU slot).
// Two garages: the phone's (?profile=phone, the Lab's start page) and the desktop's (?gfx=laptop). Each:
//   A  the garage up, settled: a screenshot; the scene's textures listed with what three needs to re-upload them after a loss
//      (an image / data still held, or dropped after upload: flown_bake, house_tarr, matlib's sealed pages, a render target)
//   L  WEBGL_lose_context.loseContext(): 2 s later a screenshot (what the player sees while it is lost) and the page's text overlay
//   B  restoreContext(): 8 s later a screenshot; the renderer's counts, the studio's restores, the skin GPU's state, errors
//      A vs B: the pixels compared (mean difference, the share changed, by thirds of the screen)
//   N  a second load: lost and NEVER restored - 15 s later a screenshot and the overlay's text
// Writes <out>/<case>_{A,L,B,N}.png and the JSON to stdout. Usage: node probe.js <flyDiy dir> <out dir>
'use strict';
const path = require('path'), fs = require('fs'), zlib = require('zlib');
const FLY = path.resolve(process.argv[2] || '.'), OUT = path.resolve(process.argv[3] || 'out');
const t00 = Date.now(), log = s => console.error('[+' + Math.round((Date.now() - t00) / 1000) + 's] ' + s);
const sleep = ms => new Promise(r => setTimeout(r, ms));
// a small PNG reader (8-bit RGB / RGBA, non-interlaced: what Chrome's screenshot writes)
function png(buf) {
  let p = 8, w = 0, h = 0, ct = 0; const idat = [];
  while (p < buf.length) { const n = buf.readUInt32BE(p), t = buf.toString('ascii', p + 4, p + 8), d = buf.slice(p + 8, p + 8 + n);
    if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ct = d[9]; } else if (t === 'IDAT') idat.push(d); else if (t === 'IEND') break; p += 12 + n; }
  const bpp = ct === 6 ? 4 : 3, raw = zlib.inflateSync(Buffer.concat(idat)), stride = w * bpp, px = Buffer.alloc(w * h * bpp);
  for (let y = 0; y < h; y++) { const f = raw[y * (stride + 1)], src = y * (stride + 1) + 1, o = y * stride;
    for (let x = 0; x < stride; x++) { const a = x >= bpp ? px[o + x - bpp] : 0, b = y ? px[o - stride + x] : 0, c = x >= bpp && y ? px[o - stride + x - bpp] : 0; let v = raw[src + x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1; else if (f === 4) { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      px[o + x] = v & 255; } }
  return { w, h, bpp, px };
}
function diff(A, B) {
  if (!A || !B || A.w !== B.w || A.h !== B.h) return { size: 'differs' };
  const thirds = [[0, 0], [0, 0], [0, 0]]; let sum = 0, ch = 0;
  for (let y = 0; y < A.h; y++) for (let x = 0; x < A.w; x++) { const i = (y * A.w + x) * A.bpp, j = (y * B.w + x) * B.bpp;
    const d = (Math.abs(A.px[i] - B.px[j]) + Math.abs(A.px[i + 1] - B.px[j + 1]) + Math.abs(A.px[i + 2] - B.px[j + 2])) / 3; sum += d; const t = Math.min(2, Math.floor(3 * y / A.h)); thirds[t][0] += d; thirds[t][1]++; if (d > 24) ch++; }
  return { mean: +(sum / (A.w * A.h)).toFixed(2), changedPct: +(100 * ch / (A.w * A.h)).toFixed(2), thirds: thirds.map(t => +(t[0] / t[1]).toFixed(2)) };
}
const mean = I => { let s = 0; for (let i = 0; i < I.px.length; i += I.bpp) s += (I.px[i] + I.px[i + 1] + I.px[i + 2]) / 3; return +(s / (I.w * I.h)).toFixed(1); };
const STATE = `(() => { const W = window, R = W.FLYDIY_RENDERER, FP = W.FLIGHT_PROBE || {}, out = {};
  try { out.info = R ? { programs: (R.info.programs || []).length, textures: R.info.memory.textures, geometries: R.info.memory.geometries, frame: R.info.render.frame, calls: R.info.render.calls } : null; } catch (e) {}
  try { out.studio = W.STUDIO ? { restores: W.STUDIO.restores, bakes: W.STUDIO.bakes, env: !!(W.STUDIO.last && W.STUDIO.last.environment) } : null; } catch (e) {}
  try { const G = W.SKIN_GPU || W.FLYDIY_SKIN_GPU; out.skinGpu = G ? { ok: G.ok, err: G.err || null } : null; } catch (e) {}
  try { const gl = R.getContext(); out.lost = gl.isContextLost(); } catch (e) {}
  const ov = document.getElementById('welcome'); out.overlay = ov ? ov.textContent.slice(0, 200) : null;
  // the scene's textures: can three upload them again after a loss?
  const seen = new Set(), tex = []; const scenes = [FP.scene, FP.hangarScene].map(f => { try { return typeof f === 'function' ? f() : f; } catch (e) { return null; } }).filter((s, i, A) => s && s.isScene && A.indexOf(s) === i);   // (FLIGHT_PROBE.scene / hangarScene are getters)
  const kind = t => t.isRenderTargetTexture ? 'render target' : t.isCompressedTexture ? 'compressed' : t.isDataTexture ? 'data' : t.isCanvasTexture ? 'canvas' : t.isCubeTexture ? 'cube' : 'image';
  const held = t => { if (t.isRenderTargetTexture) return false; const im = t.image; if (!im) return false;
    if (t.isCompressedTexture) return !!(t.mipmaps && t.mipmaps.length && t.mipmaps.every(m => m && m.data)); if (t.isDataTexture || t.isData3DTexture || t.isDataArrayTexture) return !!im.data;
    if (Array.isArray(im)) return im.every(Boolean); return !!(im.width || im.videoWidth || im.naturalWidth); };
  const see = (t, owner) => { if (!t || !t.isTexture || seen.has(t)) return; seen.add(t); tex.push({ name: t.name || '', kind: kind(t), held: held(t), owner, w: t.image && t.image.width || 0 }); };
  for (const sc of scenes) { try { if (sc.environment) see(sc.environment, 'scene.environment'); if (sc.background && sc.background.isTexture) see(sc.background, 'scene.background');
    sc.traverse(o => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const m of ms) for (const k in m) { const v = m[k]; if (v && v.isTexture) see(v, (o.name || o.type) + ' / ' + (m.name || m.type) + '.' + k); } }); } catch (e) {} }
  out.textures = { n: tex.length, notHeld: tex.filter(t => !t.held) };
  out.errors = (W.__errs || []).length; return out; })()`;
// a picture, never a throw (null = no picture): 'canvas' = page_rig's grab (the drawn frame read back, RIG-PROCEDURE 3), 'page' = what
// the player sees, the DOM layer over the canvas (rig.cmd returns the raw CDP reply: the PNG is reply.result.data)
const SHOTS = {};
async function shot(rig, name, kind) {
  try {
    let b = null;
    if (kind === 'canvas') { await rig.ev('(() => { try { window.FLYDIY_IDLE && window.FLYDIY_IDLE.wake(); } catch (e) {} return true; })()'); b = await rig.grab({ settle: 4, craft: false, retryBlank: false }); }   // (the phone's idle hold draws nothing until woken)
    else { const r = await rig.cmd('Page.captureScreenshot', { format: 'png' }), d = r && r.result && r.result.data; if (d) b = Buffer.from(d, 'base64'); else SHOTS[name] = 'no data ' + JSON.stringify(r && r.error || null).slice(0, 160); }
    if (!b) return null;
    fs.writeFileSync(path.join(OUT, name + '.png'), b); SHOTS[name] = b.length + ' bytes';
    try { return png(b); } catch (e) { SHOTS[name] += ', not decoded: ' + e.message; return null; }
  } catch (e) { SHOTS[name] = 'failed: ' + String(e && e.message || e).slice(0, 200); return null; }
}
async function oneCase(name, q) {
  const res = { name, q };
  let rig = await require(path.join(FLY, 'tools', 'page_rig.js')).start({ cap: 900, q, size: name === 'phone' ? '873x393' : '1280x720', needGpu: false, soft: true, boot: 480, allowLoss: true, name: 'ctx-' + name });
  try {
    if (name === 'phone') await rig.cmd('Emulation.setDeviceMetricsOverride', { width: 873, height: 393, deviceScaleFactor: 2, mobile: true });
    await rig.cmd('Runtime.enable', {});
    const cons = []; rig.onEvent = m => { if (m.method === 'Runtime.consoleAPICalled' && /warn|error/.test(m.params.type)) cons.push(m.params.type + ': ' + (m.params.args || []).map(a => a.value || a.description || '').join(' ').slice(0, 200)); if (m.method === 'Runtime.exceptionThrown') cons.push('exception: ' + JSON.stringify(m.params.exceptionDetails && m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description || '').slice(0, 300)); };
    await sleep(6000);
    const A = await shot(rig, name + '_A', 'canvas'), Ap = await shot(rig, name + '_Apage', 'page'); res.before = await rig.J(STATE);
    await rig.ev('(() => { const gl = window.FLYDIY_RENDERER.getContext(); window.__lc = gl.getExtension("WEBGL_lose_context"); window.__lc.loseContext(); return true; })()');
    await sleep(2000);
    const L = await shot(rig, name + '_L', 'page'); res.lost = await rig.J(STATE);
    await rig.ev('(() => { window.__lc.restoreContext(); return true; })()');
    await sleep(8000);
    // what the player sees 8 s after the restore WITHOUT touching (the idle hold not woken: the blue screen?), then woken and grabbed
    const B0 = await shot(rig, name + '_B0page', 'page'); res.afterUntouched = { mean: B0 ? mean(B0) : null, idleHeld: await rig.J('window.FLYDIY_IDLE ? window.FLYDIY_IDLE.held : null') };
    const B = await shot(rig, name + '_B', 'canvas'), Bp = await shot(rig, name + '_Bpage', 'page'); res.after = await rig.J(STATE);
    res.console = cons.slice(0, 30);
    const M = I => (I ? mean(I) : null);
    res.sum = { AvsB: A && B ? diff(A, B) : null, pageAvsB: Ap && Bp ? diff(Ap, Bp) : null, lostMean: M(L), aMean: M(A), bMean: M(B), notHeld: res.before.textures.notHeld.length, overlayLost: res.lost.overlay, overlayAfter: res.after.overlay,
      studioRestores: res.after.studio && res.after.studio.restores, skinGpu: res.after.skinGpu, framesAfter: res.after.info && res.before.info ? res.after.info.frame - res.lost.info.frame : null };
  } catch (e) { res.error = String(e && e.stack || e).slice(0, 400); }
  finally { await rig.close().catch(() => {}); }
  // N: never restored
  try {
    rig = await require(path.join(FLY, 'tools', 'page_rig.js')).start({ cap: 600, q, size: name === 'phone' ? '873x393' : '1280x720', needGpu: false, soft: true, boot: 480, allowLoss: true, name: 'ctxN-' + name });
    await sleep(5000);
    await rig.ev('(() => { const gl = window.FLYDIY_RENDERER.getContext(); gl.getExtension("WEBGL_lose_context").loseContext(); return true; })()');
    await sleep(15000);
    const N = await shot(rig, name + '_N', 'page'); const s = await rig.J(STATE);
    res.never = { mean: N ? mean(N) : null, overlay: s.overlay, lost: s.lost };
    if (res.sum) res.sum.never = res.never;
  } catch (e) { res.neverError = String(e && e.message || e).slice(0, 300); }
  finally { try { await rig.close(); } catch (e) {} }
  res.shots = Object.assign({}, SHOTS);
  log(name + ' ' + JSON.stringify(res.sum || res.error).slice(0, 400));
  return res;
}
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const out = { at: new Date().toISOString(), cases: [] };
  for (const [name, q] of [['phone', 'profile=phone&audio=0'], ['desktop', 'gfx=laptop&audio=0&boot=garagefirst']]) out.cases.push(await oneCase(name, q));
  console.log(JSON.stringify(out, null, 1));
})();
