// SCRATCH, never lands (* Planes, 15 Dec): the hinge options, side by side, in the garage's own scene and light.
// Run by plane_shot.js --probe. full / simple (one flat box a piece) / none, close and at the true size of 5, 15, 40 m.
(async () => {
  const T = window.THREE, R = window.FLYDIY_RENDERER, root = window.CAGE_UI_SCENE; let scene = root; while (scene.parent) scene = scene.parent;
  scene.updateMatrixWorld(true);
  const hw = []; root.traverse(o => { if (o.isMesh && /^(edHinge_|edLink_)/.test(o.name)) hw.push(o); });
  const out = { pieces: hw.map(o => [o.name, (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3, o.material.uuid.slice(0, 6), !!o.visible]) };
  if (!hw.length) return Object.assign(out, { error: 'no hinge meshes; names: ' + (() => { const s = new Set(); root.traverse(o => o.name && s.add(o.name)); return [...s].slice(0, 80).join(','); })() });
  // the pieces of one mesh: vertices welded at 0.1 mm, joined by triangles, then boxes that touch (6 mm) taken as one fitting
  const split = o => { const p = o.geometry.attributes.position, ix = o.geometry.index ? o.geometry.index.array : Array.from({ length: p.count }, (_, i) => i), par = Array.from({ length: p.count }, (_, i) => i);
    const f = a => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; }, u = (a, b) => { par[f(a)] = f(b); }, w = new Map();
    for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(x => Math.round(x * 1e4)).join(); if (w.has(k)) u(i, w.get(k)); else w.set(k, i); }
    for (let i = 0; i < ix.length; i += 3) { u(ix[i], ix[i + 1]); u(ix[i], ix[i + 2]); }
    const B = new Map(), v = new T.Vector3(); for (let i = 0; i < p.count; i++) { const k = f(i); if (!B.has(k)) B.set(k, new T.Box3()); B.get(k).expandByPoint(v.fromBufferAttribute(p, i)); }
    let L = [...B.values()]; for (let ch = true; ch;) { ch = false; out: for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) if (L[i].clone().expandByScalar(0.006).intersectsBox(L[j])) { const m = L[i].clone().union(L[j]); if (Math.max(...m.getSize(new T.Vector3()).toArray()) > 0.35 && !/^edLink/.test(o.name)) continue; L[i] = m; L.splice(j, 1); ch = true; break out; } }
    return L; };
  const simple = [], spots = {};
  for (const o of hw) { const L = /^edLink/.test(o.name) ? [] : split(o);
    if (L.length) { const g = new T.Group(); for (const b of L) { const s = b.getSize(new T.Vector3()), m = new T.Mesh(new T.BoxGeometry(Math.max(s.x, 0.002), Math.max(s.y, 0.002), Math.max(s.z, 0.002)), o.material); for (const k in o.geometry.attributes) if (!m.geometry.attributes[k]) { const a = o.geometry.attributes[k], n = m.geometry.attributes.position.count; m.geometry.setAttribute(k, new T.BufferAttribute(new Float32Array(n * a.itemSize).fill(/aDmg/.test(k) ? 0 : 1), a.itemSize)); } m.position.copy(b.getCenter(new T.Vector3())); g.add(m); }
      g.visible = false; o.parent.add(g); g.position.copy(o.position); g.quaternion.copy(o.quaternion); g.scale.copy(o.scale); simple.push(g);
      const m = /^edHinge_(.+)_metal$/.exec(o.name); if (m && m[1] !== 'static') { o.updateMatrixWorld(true); spots[m[1]] = L.map(b => b.clone().applyMatrix4(o.matrixWorld).getCenter(new T.Vector3())); } } }
  scene.updateMatrixWorld(true); out.boxes = simple.reduce((s, g) => s + g.children.length, 0); out.surfaces = Object.keys(spots);
  const all = new T.Box3().setFromObject(root), C = all.getCenter(new T.Vector3());
  const set = m => { for (const o of hw) o.visible = m === 0 || (m === 1 && /^edLink/.test(o.name)); for (const g of simple) g.visible = m === 1; };
  const pick = [/ail/i, /flap/i, /elev|stab/i, /rud/i].map(r => Object.keys(spots).find(k => r.test(k))).filter(Boolean), keys = pick.length ? pick : Object.keys(spots).slice(0, 4);
  const NA = ['Today', 'Simple shapes', 'None'], DI = [5, 15, 40], CW = 520, CH = 390, SPAN = 0.9, RH = CH + 30, W = 30 + 3 * CW + 20, H = 50 + keys.length * (RH + 250);
  const S = document.createElement('canvas'); S.width = W; S.height = H; const g = S.getContext('2d'); g.fillStyle = '#1d2329'; g.fillRect(0, 0, W, H);
  const size = R.getSize(new T.Vector2()), pr = R.getPixelRatio(), vp = R.getViewport(new T.Vector4()), st = R.getScissorTest(), cv = R.domElement; out.canvas = [size.x, size.y, pr];
  const shot = (w, h, at, dir, spanM) => { const cam = new T.PerspectiveCamera(30, w / h, 0.02, 200), d = spanM / 2 / Math.tan(Math.PI / 12); cam.position.copy(at).addScaledVector(dir, d); cam.lookAt(at); cam.updateMatrixWorld(true);
    R.setScissorTest(true); R.setViewport(0, 0, w, h); R.setScissor(0, 0, w, h); R.setRenderTarget(null); R.render(scene, cam); return [0, cv.height - h * pr, w * pr, h * pr]; };
  out.diff = {}; let y = 40; g.fillStyle = '#f2ead6'; g.font = 'bold 20px sans-serif'; NA.forEach((s, i) => g.fillText(s, 34 + i * CW, 28));
  for (const k of keys) { const L = spots[k].sort((a, b) => a.distanceTo(C) - b.distanceTo(C)), at = L[Math.floor(L.length / 2)], wing = /ail|flap/i.test(k), side = new T.Vector3(at.x - C.x, 0, at.z - C.z).normalize();
    // the open side: try a ring of eyes, take the one where the hardware covers most pixels
    let best = null; for (let a = 0; a < 12; a++) for (const e of wing ? [-35, 30] : [25, 5]) { const az = a * Math.PI / 6, el = e * Math.PI / 180, dir = new T.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)); if (at.y + dir.y * 1.7 < 0.15) continue;
      const px = [0, 2].map(m => { set(m); const r = shot(200, 150, at, dir, SPAN), t = document.createElement('canvas'); t.width = 200; t.height = 150; const c = t.getContext('2d', { willReadFrequently: true }); c.drawImage(cv, ...r, 0, 0, 200, 150); return c.getImageData(0, 0, 200, 150).data; });
      let n = 0; for (let i = 0; i < px[0].length; i += 4) if (Math.abs(px[0][i] - px[1][i]) + Math.abs(px[0][i + 1] - px[1][i + 1]) + Math.abs(px[0][i + 2] - px[1][i + 2]) > 30) n++; if (!best || n > best.n) best = { n, dir, az: a * 30, e }; }
    for (let m = 0; m < 3; m++) { set(m); const r = shot(CW - 10, CH, at, best.dir, SPAN); g.drawImage(cv, ...r, 30 + m * CW, y, CW - 10, CH); }
    g.fillStyle = '#f2ead6'; g.font = '17px sans-serif'; g.fillText(k + ', close', 34, y + CH + 20);
    let x = 34; const yy = y + CH + 50; out.diff[k] = { eye: [best.az, best.e], seen: best.n };
    for (const D of DI) { const h = Math.max(24, Math.round(1158 / D * SPAN)), w = Math.round(h * 4 / 3), px = []; g.fillStyle = '#f2ead6'; g.fillText('true size at ' + D + ' m: today, simple, none', x, yy - 6);
      let x1 = x; for (let m = 0; m < 3; m++) { set(m); const r = shot(w, h, at, best.dir, SPAN); g.drawImage(cv, ...r, x1, yy, w, h); const t = document.createElement('canvas'); t.width = w; t.height = h; const c = t.getContext('2d', { willReadFrequently: true }); c.drawImage(cv, ...r, 0, 0, w, h); px.push(c.getImageData(0, 0, w, h).data); x1 += w + 4; }
      out.diff[k][D] = [1, 2].map(m => { let n = 0; for (let i = 0; i < px[0].length; i += 4) if (Math.max(Math.abs(px[0][i] - px[m][i]), Math.abs(px[0][i + 1] - px[m][i + 1]), Math.abs(px[0][i + 2] - px[m][i + 2])) > 24) n++; return n; }); x = Math.max(x1 + 30, x + 360); }
    y += RH + 250; }
  set(0); R.setViewport(vp); R.setScissorTest(st); out.png = S.toDataURL('image/png').split(',')[1]; return out;
})().catch(e => ({ error: String(e && e.stack || e).slice(0, 900) }))
