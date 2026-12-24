    const STOCK = m => m && (m.isMeshStandardMaterial || m.isMeshPhysicalMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshBasicMaterial || m.isMeshMatcapMaterial || m.isMeshToonMaterial);
    const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
    // eligible: false, 'W' (a plain material: shares a material of the same settings) or 'F' (a hooked skin: its material object only)
    function eligible(o, rootLayers) {
      if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || o.isBatchedMesh || (o.userData && (o.userData.edHi || o.userData.gbMerged))) return false;
      const m = o.material, g = o.geometry;
      if (!m || Array.isArray(m) || !STOCK(m) || m.visible === false || m.transparent || m.opacity < 1 || m.alphaHash || m.depthTest === false || m.depthWrite === false) return false;
      // (a hook: since G432.2 atmo.js serves Material.prototype.onBeforeCompile as an ACCESSOR and keeps a material's own hook
      // on _atmoHook - never an own property. The HP's pixel A/B, 24 Dec: AEROSKIN's skins slipped through and were baked to
      // world space, but their shader reads OBJECT space (vObjPos = transformed: the detail's triplanar field) and the craft's
      // rest place (aeroRestP x modelMatrix): the surface detail moved, 1-2 of 255 all over; and collapsed on colour alone, a
      // glossy black tip took a matte black's finish (its aeroD block rides userData) - up to 80 of 255)
      // A SKIN (Perf Lead, 24 Dec, as the flight's mergeStill does) is merged only with meshes of the same world matrix sharing
      // its material OBJECT - its vertices byte for byte, its modelMatrix its own: vObjPos, aeroRestP x modelMatrix and uCraftInv
      // read exactly what they read (keyOf: 'H:' + the material's uuid; see SAME MATRIX below)
      const hooked = own(m, 'onBeforeCompile') || !!m._atmoHook || own(m, 'customProgramCacheKey');
      if (m.displacementMap || (m.normalMap && m.normalMapType === 1)) return false;   // (1: THREE.ObjectSpaceNormalMap)
      if (own(o, 'onBeforeRender') || own(o, 'onAfterRender') || o.morphTargetInfluences || o.layers.mask !== rootLayers || o.customDepthMaterial || o.customDistanceMaterial) return false;
      if (!g || !g.isBufferGeometry || !g.attributes.position || (g.groups && g.groups.length) || (g.morphAttributes && g.morphAttributes.position)) return false;
      const n = g.index ? g.index.count : g.attributes.position.count;
      if (g.drawRange.start !== 0 || (g.drawRange.count !== Infinity && g.drawRange.count < n)) return false;
      for (const k in g.attributes) { const a = g.attributes[k]; if (a.isInterleavedBufferAttribute || a.isInstancedBufferAttribute || !a.array) return false; }
      return hooked ? 'F' : 'W';
    }
    // has the mesh changed since the last look (its world matrix, material, geometry, the geometry's versions)? Plain compares
    // against its record - the HP's profile: a hash of every mesh every frame was 5 ms of a 41 ms frame
    function changed(o, e) {
      const m = o.matrixWorld.elements, w = e.mw, g = o.geometry; let ch = o.material !== e.m || g !== e.g;
      for (let i = 0; i < 16; i++) if (w[i] !== m[i]) { w[i] = m[i]; ch = true; }
      let v = g.index ? g.index.version : 0; for (const k in g.attributes) v += g.attributes[k].version * 7 + 1;
      if (v !== e.v) { e.v = v; ch = true; }
      const c = o.material.color; if (c && (c.r !== e.cr || c.g !== e.cg || c.b !== e.cb)) { e.cr = c.r; e.cg = c.g; e.cb = c.b; ch = true; }
      if (ch) { e.m = o.material; e.g = g; e.ver++; }
      return ch;
    }
    const attrSig = g => Object.keys(g.attributes).sort().map(k => { const a = g.attributes[k]; return k + a.itemSize + (a.normalized ? 'n' : '') + a.array.constructor.name; }).join(',');
    // GARAGE-COLLAPSE (A0 22 Dec): materials that differ ONLY in colour are drawn as one - the colour moved to the vertices
    // (a 'color' attribute of the part's own linear colour, the material white with vertexColors: the same multiply in the
    // shader, the same pixel). Its key: every setting of the material but its colour, textures by uuid (re-read every 30th
    // render, and whenever a member changed)
    const MSKIP = new Set(['uuid', 'name', 'id', 'userData', 'version', 'needsUpdate', 'uniforms', 'defines', 'color']);
    const mval = v => { if (v == null) return String(v); if (v.isTexture) return 'T' + v.uuid; if (v.isColor) return v.r + ',' + v.g + ',' + v.b; if (Array.isArray(v)) return 'A' + v.length;
      if (typeof v.toArray === 'function') return v.toArray().join(','); if (typeof v === 'object') return 'O'; if (typeof v === 'function') return 'F'; return String(v); };
    const mkeys = new WeakMap();
    function matKey(m, f) {
      let r = mkeys.get(m); if (r && f - r.at < 30) return r.k;
      // (clipping planes - the cutaway - are an array of objects the key cannot read by value: such a material shares nothing)
      let k; if (m.vertexColors || !m.color || (m.clippingPlanes && m.clippingPlanes.length)) k = 'own:' + m.uuid;
      else { k = m.type; for (const p of Object.keys(m)) if (!MSKIP.has(p) && p[0] !== '_') k += '|' + p + '=' + mval(m[p]);
        // (everything the program sees beyond three's fields: its defines by value and its program key - A0 / Perf Lead 24 Dec)
        k += '|D=' + JSON.stringify(m.defines || null) + '|P=' + (typeof m.customProgramCacheKey === 'function' ? m.customProgramCacheKey() : ''); }
      mkeys.set(m, r = { k, at: f }); return k;
    }
    const collapseKey = (o, f) => o.geometry.attributes.color ? 'own:' + o.material.uuid : matKey(o.material, f);
    // SAME MATRIX, NOTHING BAKED (the 20-plane proof, 24 Dec: baking to world space left single edge pixels - up to 81 of 255 -
    // on 4 planes of 20, the JS rounding of the baked positions against the GPU's own M x v). Meshes are merged only with meshes
    // of the SAME world matrix (exact, element by element): the vertices are copied as they are and the copy is drawn with that
    // matrix - modelMatrix, the normal matrix, the facing of a mirrored part and every object-space read are the members' own.
    // A hooked material (a skin) shares only its material OBJECT; a plain one shares a material of exactly the same settings
    // COLOUR INCLUDED (read live: the material key is cached), drawn with the first member's material - the same program, the
    // same uniforms. The colour collapse (A0 22 Dec) interpolates a colour that was a constant: off unless ?gbatch=collapse
    const msig = o => { const e = o.matrixWorld.elements; let s = ''; for (let i = 0; i < 16; i++) s += e[i] + ','; return s; };
    const colKey = m => (B.COLLAPSE || !m.color) ? '' : '|c=' + m.color.r + ',' + m.color.g + ',' + m.color.b;
    const keyOf = (o, f, kind) => (kind === 'F' ? 'H:' + o.material.uuid : collapseKey(o, f) + colKey(o.material)) + '|M=' + msig(o) + '|' + o.renderOrder + '|' + (o.castShadow ? 1 : 0) + (o.receiveShadow ? 1 : 0) + (o.frustumCulled ? 1 : 0) + '|' + attrSig(o.geometry);
