(() => { const out = { scenery: GFX.get().scenery, ground: GFX.get().ground, patches: [] };
  WORLD.scene.traverse(o => { if (!o.isMesh || !/premises/.test(o.name || '')) return;
    const a = o.geometry && o.geometry.attributes && o.geometry.attributes.aPav; let n = 0, full = 0, mx = 0;
    if (a && a.array) for (let i = 0; i < a.count; i++) { const v = a.array[i]; n++; if (v >= 0.999) full++; if (v > mx) mx = v; }
    out.patches.push({ name: o.name, vis: o.visible, mat: o.material && o.material.type, key: o.material && o.material.customProgramCacheKey ? String(o.material.customProgramCacheKey()).slice(0, 60) : '?', aPav: !!a, n, full, mx: +mx.toFixed(3), verts: o.geometry && o.geometry.attributes.position ? o.geometry.attributes.position.count : 0 });
  });
  const P = WORLD.premises, st = P && P.patchState ? P.patchState() : null;
  out.nPatch = out.patches.length; out.withPav = out.patches.filter(p => p.aPav).length; out.anyFull = out.patches.filter(p => p.full > 0).length; out.maxAll = Math.max(...out.patches.map(p => p.mx)); out.visFull = out.patches.filter(p => p.vis && p.full > 0).map(p => p.verts + ':' + p.full); out.patches = undefined; out.st = st;
  return out; })()
