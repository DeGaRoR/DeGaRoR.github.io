#!/usr/bin/env node
// progsort_pics.js - ONE FROZEN FRAME DRAWN WITH AND WITHOUT THE PROGRAM SORT (* World piers 16 Dec 2026). What ?progsort=1 can change is which
// of two surfaces at exactly the same depth is seen (the later draw wins). At each view the same frame is drawn off, on, off, on inside one
// script turn, the clock held, and read back after each: what differs off / off is the frame's own noise, what differs off / on beyond it is
// the sort. A control follows: one draw left out must show up, or the comparison is blind.
//   node tools/perf/progsort_pics.js --out <dir> [--q gfx=retro] [--size 960x540] [--soft 1] [--cap 3300] [--views hold,strip,...]
// Prints a line a view and 'PROGSORT-PICS: SAME | DIFFERENT | NO ANSWER'; writes <view>_off.png, and <view>_on.png + _diff.png where they differ.
'use strict';
const fs = require('fs'), path = require('path'), argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const OUT = opt('out', 'progsort_pics'), log = t => console.log(new Date().toTimeString().slice(0, 8) + ' ' + String(t).slice(0, 400));
const HOOK = `(() => { if (window.PS_PICS) return 1; const AA = window.FLYDIY_AA, R = window.FLYDIY_RENDERER, gl = R.getContext(), orig = AA.render; let want = null;
  AA.render = function () { const r = orig.apply(this, arguments); if (!want) return r; const job = want; want = null; const self = this, args = arguments, t = performance.now(), d = Date.now(), dn = Date.now;
    performance.now = () => t; Date.now = () => d; const c = R.domElement, w = c.width, h = c.height, PS = window.PROG_SORT, was = PS.on, shots = [], lists = [];
    const one = on => { PS.set(on); const l0 = PS.stats.lists; orig.apply(self, args); const px = new Uint8Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); shots.push(px); lists.push(PS.stats.lists - l0); };
    try { one(false); for (const on of [false, true, false, true]) one(on);   // (the first draws whatever was owed and is not compared)
      shots.shift(); lists.shift(); const rb = R.renderBufferDirect, own = Object.prototype.hasOwnProperty.call(R, 'renderBufferDirect'); let n = 0;   // the control: the biggest opaque draw of the first 40 left out
      const size = []; R.renderBufferDirect = function (a, s, g, m, o) { if (s && !m.transparent) size.push([o, (g.index ? g.index.count : g.attributes.position.count)]); return rb.apply(R, arguments); }; orig.apply(self, args);
      const skip = new Set(size.sort((x, y) => y[1] - x[1]).slice(0, 5).map(x => x[0])); R.renderBufferDirect = function (a, s, g, m, o) { if (s && skip.has(o)) { n++; return; } return rb.apply(R, arguments); }; one(false); lists.pop(); if (own) R.renderBufferDirect = rb; else delete R.renderBufferDirect; job({ w, h, shots, lists, n });
    } catch (e) { job({ miss: String(e && e.stack || e) }); } finally { PS.set(was); delete performance.now; Date.now = dn; } return r; };
  const cmp = (a, b, w, h, mask) => { let n = 0, big = 0, max = 0, x0 = w, x1 = -1, y0 = h, y1 = -1; for (let i = 0; i < w * h; i++) { const d = Math.max(Math.abs(a[i * 4] - b[i * 4]), Math.abs(a[i * 4 + 1] - b[i * 4 + 1]), Math.abs(a[i * 4 + 2] - b[i * 4 + 2])); if (!d || mask && mask[i]) continue; n++; if (d > 8) { big++; const x = i % w, y = h - 1 - (i / w | 0); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } if (d > max) max = d; } return { n, big, max, box: x1 < 0 ? null : [x0, y0, x1, y1] }; };
  const png = async (w, h, at) => { const c = new OffscreenCanvas(w, h), x = c.getContext('2d'), D = x.createImageData(w, h); for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const p = at((h - 1 - y) * w + i), o = (y * w + i) * 4; D.data[o] = p[0]; D.data[o + 1] = p[1]; D.data[o + 2] = p[2]; D.data[o + 3] = 255; } x.putImageData(D, 0, 0); const u = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
  window.PS_PICS = async () => { const g = await Promise.race([new Promise(r => { want = r; }), new Promise(r => setTimeout(() => r(null), 600000))]); if (!g) { want = null; return { miss: 'no frame in 600 s' }; } if (g.miss) return g; const { w, h, shots: [a, b, a2, b2, ctl], lists, n } = g;
    const noise = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) for (let k = 0; k < 3; k++) if (a[i * 4 + k] !== a2[i * 4 + k] || b[i * 4 + k] !== b2[i * 4 + k]) noise[i] = 1;
    const out = { w, h, lists, off: cmp(a, a2, w, h), on: cmp(b, b2, w, h), sort: cmp(a, b, w, h), beyond: cmp(a, b, w, h, noise), control: cmp(a, ctl, w, h), left: n, pics: { off: await png(w, h, i => [a[i * 4], a[i * 4 + 1], a[i * 4 + 2]]) } };
    if (out.beyond.n) { out.pics.on = await png(w, h, i => [b[i * 4], b[i * 4 + 1], b[i * 4 + 2]]); out.pics.diff = await png(w, h, i => { const d = Math.max(Math.abs(a[i * 4] - b[i * 4]), Math.abs(a[i * 4 + 1] - b[i * 4 + 1]), Math.abs(a[i * 4 + 2] - b[i * 4 + 2])); return noise[i] ? [0, 0, 60] : d ? [255, Math.min(255, d * 8), 0] : [0, 0, 0]; }); } return out; };
  return 1; })()`;
(async () => {
  fs.mkdirSync(OUT, { recursive: true }); const soft = !!+opt('soft', 1); let bad = 0, diff = 0, done = 0;
  const rig = await require('../page_rig.js').start({ needGpu: !soft, soft, q: opt('q', 'gfx=retro'), cap: +opt('cap', 3300), boot: 1200, size: opt('size', '960x540'), name: 'progsort-pics', log });
  try {
    await rig.fly(); await rig.pause(); await rig.ev(HOOK); const A = (await rig.anchor()).at, S = await rig.J("(() => { const sw = WORLD.premises.aerodromes().find(a => a.id === 'w3'), p = sw && (sw.at || sw.pos || [sw.x, sw.z]); const F = WORLD.premises.frame; return { w3: sw ? JSON.parse(JSON.stringify({ id: sw.id, x: sw.x, z: sw.z, at: sw.at, yaw: sw.yaw, runway: sw.runway && sw.runway.id, keys: Object.keys(sw).slice(0, 40) })) : null }; })()").catch(e => ({ err: String(e.message || e) }));
    log('the aircraft at ' + JSON.stringify(A) + '; w3 as the page has it: ' + JSON.stringify(S));
    const w3 = opt('w3', '').split(',').map(Number), V = {
      hold: async () => { await rig.eyeNear(14, 3, 14, Math.PI / 4, -0.15); },                                        // the aircraft, its livery, the apron
      strip: async () => { await rig.eye(A[0], A[1] + 35, A[2], 0.6, -0.55); },                                       // HOME from above: markings, roads over the ground
      strip2: async () => { await rig.eye(A[0], A[1] + 120, A[2], 3.6, -0.5); },
      cockpit: async () => { await rig.ev("(() => { FLIGHT_PROBE.camMode('cockpit'); HEAD_CAM.yaw = 0; HEAD_CAM.pitch = -22 * Math.PI / 180; return 1; })()"); },
      cabin: async () => { await rig.ev("(() => { FLIGHT_PROBE.camMode('cockpit'); HEAD_CAM.yaw = 1.2; HEAD_CAM.pitch = -0.35; return 1; })()"); },
      w3: async () => { const x = w3.length === 2 ? w3[0] : S.w3 && (S.w3.x !== undefined ? S.w3.x : S.w3.at && S.w3.at[0]), z = w3.length === 2 ? w3[1] : S.w3 && (S.w3.z !== undefined ? S.w3.z : S.w3.at && S.w3.at[S.w3.at.length - 1]); if (!Number.isFinite(x) || !Number.isFinite(z)) throw new Error('w3 not found: give --w3 x,z'); const p = await rig.place(x, z, 3); await rig.eye(p.target[0], p.target[1] + 40, p.target[2], 0.6, -0.6); },
      town: async () => { const p = await rig.place(610, -2600, 60); await rig.eye(p.target[0], p.target[1], p.target[2], -0.77, -0.35); },
      town2: async () => { const p = rig.plane.target; await rig.eye(p[0], p[1] - 45, p[2], 0.9, -0.05); } };
    for (const v of opt('views', 'hold,strip,strip2,cockpit,cabin,w3,town,town2').split(',')) {
      try { await V[v](); await rig.frames(20); if (/w3|town/.test(v)) { await rig.ev("(async () => { const P = WORLD.premises, t0 = performance.now(); while (performance.now() - t0 < 400000) { const o = P.owed && P.owed(); if (!(o && (o.hlod || o.hit))) break; await new Promise(r => setTimeout(r, 1000)); } return 1; })()", 500000); await rig.frames(20); }
        const r = JSON.parse(await rig.ev('PS_PICS().then(v => JSON.stringify(v))', 900000)); if (!r || r.miss) throw new Error(r && r.miss || 'nothing came back');
        for (const k in r.pics) fs.writeFileSync(path.join(OUT, v + '_' + k + '.png'), Buffer.from(r.pics[k], 'base64')); const f = c => c.n + ' px (' + c.big + ' by more than 8, most ' + c.max + (c.box ? ', within ' + c.box.join(' ') : '') + ')';
        const ran = r.lists[0] === 0 && r.lists[2] === 0 && r.lists[1] > 0 && r.lists[3] > 0, sees = r.left > 0 && r.control.big > 50 && r.control.n > 4 * r.off.n; if (!ran || !sees) bad++; else done++; if (r.beyond.n) diff++;
        log('VIEW ' + v + ' ' + r.w + 'x' + r.h + ': THE SORT ' + f(r.beyond) + ' beyond the noise | noise off/off ' + f(r.off) + ', on/on ' + f(r.on) + ' | off/on whole ' + f(r.sort) + ' | lists gathered ' + r.lists.join(' ') + (ran ? '' : ' THE SWITCH DID NOT RUN AS MEANT') + ' | control, ' + r.left + ' draws left out: ' + f(r.control) + (sees ? '' : ' THE COMPARISON SEES NOTHING'));
      } catch (e) { bad++; log('VIEW ' + v + ': NO ANSWER ' + String(e && e.message || e)); if (e && e.stop) break; }
    }
    const ex = rig.errors.filter(t => /^EXC /.test(t)); log('page exceptions: ' + (ex.length ? ex.length + ', first ' + ex[0] : 'none'));
  } catch (e) { bad++; log('THE RUN THREW ' + String(e && e.stack || e)); } finally { try { await rig.close(); } catch (e) {} }
  console.log('PROGSORT-PICS: ' + (diff ? 'DIFFERENT in ' + diff + ' of ' + (done + bad) + ' views' : bad ? 'NO ANSWER in ' + bad + ', the same in ' + done : 'SAME in ' + done + ' views') + (diff && bad ? ', no answer in ' + bad : '')); process.exit(diff || bad ? 1 : 0);
})();
