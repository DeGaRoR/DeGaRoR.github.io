(async () => { try { const R = window.FLYDIY_RENDERER, FP = window.FLIGHT_PROBE, m = FP.model(), grp = m.grp; const drawn = new Map(), objs = [];
  grp.traverse(o => { if (!(o.isMesh || o.isSkinnedMesh)) return; const had = Object.prototype.hasOwnProperty.call(o, 'onBeforeRender') ? o.onBeforeRender : null; objs.push([o, had]);
    const own = o.onBeforeRender; o.onBeforeRender = function () { drawn.set(o, (drawn.get(o) || 0) + 1); return own.apply(this, arguments); }; });
  let fr = 0; await new Promise(res => { const t = () => { if (++fr >= 8) res(); else requestAnimationFrame(t); }; requestAnimationFrame(t); });
  for (const [o, had] of objs) { if (had) o.onBeforeRender = had; else delete o.onBeforeRender; }
  const keyOf = new Map(); for (const [k, v] of Object.entries(m.meshes || {})) if (v) keyOf.set(v, k);
  const by = {}, add = (k, n) => { by[k] = (by[k] || 0) + n; }; let tot = 0; const mats = new Set(); const top = [];
  for (const [o, n] of drawn) { const per = n / fr; tot += per; const mt = Array.isArray(o.material) ? o.material[0] : o.material; mats.add(mt && mt.uuid);
    const ud = Object.keys(o.userData || {}).filter(k => k !== 'craft').sort().join(',') || '-'; let top0 = o; while (top0.parent && top0.parent !== grp) top0 = top0.parent;
    const k = keyOf.get(o) || keyOf.get(top0) || ''; const cls = o.name === 'craftStill' ? 'still' : /^char:/.test(o.name) || /crew/i.test(top0.name || '') ? 'crew' : o.name === 'cabinFar' ? 'cabinFar' : ud !== '-' ? ud : top0 === o ? 'bucket:' + k.replace(/[0-9a-f]{6}/g, '#').slice(0, 14) : 'part:' + (top0.name || top0.type).replace(/[0-9]+/g, '#').slice(0, 16);
    add(cls, per); }
  const S = window.CABIN_FAR ? window.CABIN_FAR.stats(m) : null;
  const out = { frames: fr, drawsPerFrame: +tot.toFixed(1), objects: drawn.size, materials: mats.size, cabinFar: S, by: Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 40).map(([k, v]) => k + ' ' + (+v.toFixed(1))) };
  return JSON.stringify(out); } catch (e) { return 'ERR ' + (e && e.stack || e); } })()
