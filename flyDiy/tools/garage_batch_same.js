// garage_batch_same.js - GARAGE-BATCH (WS-469) PICTURE CHECK IN ONE PAGE, ONE TASK (* Garage · phone UI, 24 Dec; the model is
// * Livery's samerun.js for DEFMAP). A plane_shot --probe: in the garage, with the build settled, the batch is warmed (its
// STILL frames and every chunk merged, drawn into a small target), then inside ONE synchronous call each view is drawn three
// times into a render target with nothing stepped between: ON (the batch's merged copies stand in), ON again (the in-run
// floor: must be identical), OFF (the editor's own meshes, the batch not armed). Views: the whole aeroplane from two sides,
// the plan, and a close view on the merged members' box. The crew's idle clip is stopped first (it poses at the wall clock).
// Returns JSON: per view the px differing ON/ON and ON/OFF (at all and beyond 1 step) and the max step; the batch's stats.
//   node tools/plane_shot.js --build <a.json,b.json,...> --out <dir> --views q --probe tools/garage_batch_same.js --probe-out
// Verdict 'identical' = every view 0 px ON/OFF and ON/ON (the user's same-run stills rule: identical, not close).
(() => {
  const B = window.GARAGE_BATCH, P = window.FLIGHT_PROBE, THREE = window.THREE, R = P && P.renderer && P.renderer();
  const root = window.CAGE_UI_SCENE;
  if (!B || !R || !root || !THREE) return JSON.stringify({ err: 'no batch / renderer / editor root', B: !!B, R: !!R, root: !!root });
  let S = root; while (S.parent) S = S.parent;
  const C = window.CAGE_CHAR; try { if (C) { if (C.restPose) C.restPose(); if (C.clearAnims) C.clearAnims(); } } catch (e) {}
  const onWas = B.on; B.on = true; B.editAt = -1e9; B.reset(); B.arm(S, root);
  const draw0 = (rt, cam, on) => { B.want = on ? root : null; R.setRenderTarget(rt); R.clear(); R.render(S, cam); R.setRenderTarget(null); B.want = null; if (B.active) B.end(); };
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root), ctr = box.getCenter(new THREE.Vector3()), rad = Math.max(0.5, box.getSize(new THREE.Vector3()).length() / 2);
  const W = 960, H = 640, rt = new THREE.WebGLRenderTarget(W, H, { samples: 0 }), small = new THREE.WebGLRenderTarget(64, 64, { samples: 0 });
  const cam = new THREE.PerspectiveCamera(35, W / H, 0.01, 500);
  const sph = (yaw, el, dist, at) => { const y = yaw * Math.PI / 180, e = el * Math.PI / 180;
    return { pos: new THREE.Vector3(at.x + dist * Math.cos(e) * Math.sin(y), at.y + dist * Math.sin(e), at.z + dist * Math.cos(e) * Math.cos(y)), at: at.clone() }; };
  // (shadow: the floor under the aeroplane from above, its own shadow in the frame - Perf Lead: the depth pass must draw the
  // copies with the same shadow flags)
  const floorAt = new THREE.Vector3(ctr.x, box.min.y, ctr.z);
  const views = [Object.assign({ name: 'whole-a' }, sph(38, 12, rad * 3.0, ctr)), Object.assign({ name: 'whole-b' }, sph(220, 10, rad * 3.0, ctr)),
    Object.assign({ name: 'plan' }, sph(10, 80, rad * 3.0, ctr)), Object.assign({ name: 'shadow' }, sph(150, 55, rad * 2.6, floorAt))];
  const aim = v => { cam.position.copy(v.pos); cam.lookAt(v.at); cam.updateMatrixWorld(true); };
  // warm: the STILL frames, then until every chunk is merged (BUDGET per render), at most 400 small draws
  aim(views[0]); let warm = 0; for (; warm < 400; warm++) { draw0(small, cam, true); if (warm > B.STILL + 2 && B.deferred === 0) break; }
  const st = B.stats();
  // THE MATRIX CENSUS (Perf Lead, 24 Dec): the batch merges only meshes of the same world matrix - how the editor's visible
  // meshes spread over matrices says what that costs (most on one matrix: the gain stays; mostly singles: the per-part groups)
  const census = (() => { const m = new Map(); root.traverseVisible(o => { if (!o.isMesh || (o.userData && (o.userData.edHi || o.userData.gbMerged))) return;
    const k = o.matrixWorld.elements.join(','); m.set(k, (m.get(k) || 0) + 1); });
    const g = [...m.values()].sort((a, b) => b - a); return { meshes: g.reduce((a, b) => a + b, 0), matrices: g.length, top5: g.slice(0, 5), singles: g.filter(x => x === 1).length }; })();
  { const b = new THREE.Box3(); let n = 0; for (const g of B.groups.values()) if (g.mesh) for (const o of g.members) { b.expandByObject(o); n++; }
    if (n) { const c = b.getCenter(new THREE.Vector3()), r = Math.max(0.2, b.getSize(new THREE.Vector3()).length() / 2); views.push(Object.assign({ name: 'close-merged(' + n + ')' }, sph(30, 20, r * 2.2, c))); } }
  const buf = () => new Uint8Array(W * H * 4);
  const shot = on => { const px = buf(); draw0(rt, cam, on); R.readRenderTargetPixels(rt, 0, 0, W, H, px); return px; };
  const cmp = (a, b) => { let n = 0, n2 = 0, mx = 0; for (let i = 0; i < a.length; i += 4) { let dd = 0; for (let c = 0; c < 3; c++) dd = Math.max(dd, Math.abs(a[i + c] - b[i + c])); if (dd) { n++; if (dd > 1) n2++; if (dd > mx) mx = dd; } } return { px: n, beyond1: n2, max: mx }; };
  const lit = a => { let n = 0; for (let i = 0; i < a.length; i += 4) if (a[i] + a[i + 1] + a[i + 2] > 30) n++; return n; };
  const out = { stats: st, census, warm, views: [] };
  out.shadows = !!(R.shadowMap && R.shadowMap.enabled);
  for (const v of views) { aim(v); const a = shot(true), a2 = shot(true), b = shot(false); out.views.push({ name: v.name, lit: lit(a), floor: cmp(a, a2), batch: cmp(a, b) }); }
  // HIGHLIGHT (Perf Lead): the editor's part highlight hangs its fill ON the layer mesh (editor.js hiBuild: o.add(m), renderOrder
  // 6, edHi). One merged member, of the biggest chunk, gets that overlay (the editor's own fill settings); the chunk stays merged and
  // the overlay rides the batch's holder for the render (app.js begin), so ON draws it as OFF does
  { let host = null, hk = '', big = 0; for (const [k, g] of B.groups) if (g.mesh && g.members.length > big) { big = g.members.length; host = g.members[0]; hk = k; }
    if (host) {
      const hm = new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const ov = new THREE.Mesh(host.geometry, hm); ov.renderOrder = 6; ov.userData.edHi = 1; host.add(ov); ov.updateMatrixWorld(true);
      const hb = new THREE.Box3().setFromObject(host), hc = hb.getCenter(new THREE.Vector3()), hr = Math.max(0.2, hb.getSize(new THREE.Vector3()).length() / 2);
      const v = Object.assign({ name: 'highlight' }, sph(35, 25, Math.max(hr * 2.6, rad * 0.8), hc)); aim(v);
      const a = shot(true), stillMerged = !!(B.per.get(host) && B.per.get(host).batched), a2 = shot(true), b = shot(false);
      out.views.push({ name: v.name, chunk: hk.slice(0, 60), stillMerged, lit: lit(a), floor: cmp(a, a2), batch: cmp(a, b) });
      host.remove(ov); hm.dispose();
    } }
  rt.dispose(); small.dispose(); B.on = onWas;
  const bad = out.views.filter(v => v.batch.px > 0 || v.floor.px > 0 || v.stillMerged === false);   // (a highlight must not rebuild its chunk - Perf Lead)
  out.verdict = !st.groups ? 'NOTHING MERGED (check the batch is eligible here)' : bad.length ? bad.length + ' view(s) NOT identical' : 'identical';
  return JSON.stringify(out);
})()
