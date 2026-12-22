// _tree_check.js — GATE TREES: the baked tree payload decodes to the tree that
// was baked. Run: node tools/_tree_check.js
//
// What it is really guarding. Every fault this pipeline met in the bench looked
// like something else: an atlas keyed on a name outliving its fixes, a bake
// racing texture decode, a tile rect on the wrong object, a cutout threshold
// that was an absolute number over packs on different alpha scales. None of
// those announced itself — each presented as "the tree is missing or wrong".
// So this gate does not check that a file exists; it checks that what comes
// back out is a TREE: standing on the ground, inside its own box, with an AO
// channel that carries information and rungs that share a frame.
'use strict';
const fs = require('fs'), path = require('path');
const { readGeo } = require('./_media_lib.js');   // G930: the geo bins are gzip on disk
const { decodeTreePart } = require(path.join(__dirname, '..', 'src', 'core', '53_tree_codec.js'));

const ROOT = path.join(__dirname, '..');
const PACK = path.join(ROOT, 'src', 'core', 'trees_pack.json');
const fail = [];
const note = m => process.stdout.write('  ' + m + '\n');

function check() {
  if (!fs.existsSync(PACK)) { fail.push('no trees_pack.json — run tools/tree_prep.py'); return; }
  const pack = JSON.parse(fs.readFileSync(PACK, 'utf8'));
  if (pack.materials) for (const C of pack.collections) if (!C.materials) C.materials = pack.materials[C.file] || {};
  if (!pack.collections || !pack.collections.length) { fail.push('pack has no collections'); return; }

  let nSub = 0, nRung = 0, nPart = 0, nVert = 0, nTri = 0, bytes = 0;
  // THE BIOMES (BIOMES-IN-GAME-2026-09-20.md): the mixes and the terrain-type map ride with the
  // species; every code names a mix that exists, every species a mix names is in the payload
  const names = new Set(pack.collections.map(C => C.name));
  const B = pack.biomes || {};
  if (!B.mixes || !Object.keys(B.mixes).length) fail.push('biomes: no mixes in the payload');
  for (const [code, mix] of Object.entries(B.map || {})) if (!B.mixes || !B.mixes[mix]) fail.push('biomes: code ' + code + ' names a mix that is not in the payload (' + mix + ')');
  for (const [mix, M] of Object.entries(B.mixes || {})) for (const k of Object.keys(M.species || {}))
    if (!names.has(k) && k !== 'dead_stick') fail.push('biomes: mix ' + mix + ' names a species that is not in the payload (' + k + ')');
  for (const C of pack.collections) {
    if (!C.licence) fail.push(C.name + ': no licence in the manifest');
    // A FLOWER is pictures, no geometry: each picture a PNG with an alpha channel
    if (C.maps) {
      if (!C.maps.length) fail.push(C.name + ': a flower with no pictures');
      for (const m of C.maps) {
        const fp = path.join(ROOT, ...m.split('/'));
        if (!fs.existsSync(fp)) { fail.push(C.name + ': missing ' + m); continue; }
        const h = fs.readFileSync(fp);
        if (h.slice(1, 4).toString() !== 'PNG' || ![4, 6].includes(h[25])) fail.push(C.name + ': ' + m + ' is not a PNG with alpha');
      }
      continue;
    }
    const bp = path.join(ROOT, ...C.bin.split('/'));
    if (!fs.existsSync(bp)) { fail.push(C.name + ': missing ' + C.bin); continue; }
    const bin = readGeo(bp);
    bytes += bin.length;
    if (bin.length !== C.bytes) fail.push(C.name + ': bin is ' + bin.length + ', pack says ' + C.bytes);

    // ---- the maps ------------------------------------------------------
    // A CUTOUT MAP THAT LOST ITS ALPHA IS A SOLID GREEN BOX and nothing else
    // says so: the geometry is fine, the manifest is fine, and the tree draws
    // as a slab. So the PNG header is read and the colour type checked — 6 is
    // RGBA, 4 is grey+alpha, anything else means the channel is gone.
    const mats = C.materials || {};
    for (const [name, M] of Object.entries(mats)) {
      for (const k of ['base', 'nor']) {
        if (!M[k]) continue;
        const fp = path.join(ROOT, ...M[k].split('/'));
        if (!fs.existsSync(fp)) { fail.push(name + ': missing ' + M[k]); continue; }
        if (k === 'base' && M.mode !== 'OPAQUE') {
          const h = fs.readFileSync(fp);
          if (h.slice(1, 4).toString() !== 'PNG')
            fail.push(name + ': cutout map is not a PNG — JPEG cannot carry alpha');
          else if (![4, 6].includes(h[25]))
            fail.push(name + ': cutout map has PNG colour type ' + h[25] + ' — no alpha channel');
        }
      }
      if (M.mode !== 'OPAQUE') {
        if (M.mode === 'MASK' && !(M.cutoff > 0 && M.cutoff < 1))   // a BLEND's cut is the species' alpha dial
          fail.push(name + ': cutout with no usable alphaCutoff (' + M.cutoff + ')');
        // the renderer cannot know the threshold coverage must be preserved
        // against unless the material carries it
        if (!M.coverageMips) fail.push(name + ': cutout not flagged for coverage mips');
      }
    }

    for (const S of C.subjects) {
      nSub++;
      const [x0, y0, z0, x1, y1, z1] = S.bb;
      const span = [x1 - x0, y1 - y0, z1 - z0];
      if (!(span[0] > 0 && span[1] > 0 && span[2] > 0)) fail.push(S.name + ': degenerate bb');
      if (Math.abs(y0) > 1e-3) fail.push(S.name + ': base is at y=' + y0 + ', not 0');

      // THREE SERIES SHARE ONE FRAME AND ONE BOX. `rungs` is the specimen
      // ladder, `stand` the tree inside a wood, `snag` the standing dead one;
      // every rung of every series is decoded, bounded and AO-checked alike,
      // and every one of them has to sit inside the subject's single bb.
      const centres = [];
      const series = [['rungs', S.rungs || []], ['stand', S.stand || []], ['snag', S.snag || []]];
      // only a TREE gets the three series (a bush has no trunk for a stick, a tuft is one card)
      if ((C.kind || 'tree') === 'tree') {
        if (!(S.stand && S.stand.length)) fail.push(S.name + ': no stand series');
        if (!(S.snag && S.snag.length)) fail.push(S.name + ': no snag series');
      }
      // a generated ladder has to be a LADDER: each rung cheaper than the last
      for (const [sname, list] of series)
        for (let i = 1; i < list.length; i++)
          if (list[i].tris >= list[i - 1].tris)
            fail.push(S.name + ' ' + sname + ': L' + list[i].lod + ' (' + list[i].tris +
                      ' tris) is not cheaper than L' + list[i - 1].lod + ' (' + list[i - 1].tris + ')');
      for (const [sname, list] of series) for (const R of list) {
        const tag = ' ' + sname + ' L' + R.lod;
        nRung++;
        let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
        let aoMin = 2, aoMax = -1, aoSum = 0, aoN = 0;
        for (const P of R.parts) {
          nPart++;
          let d;
          try { d = decodeTreePart(S.bb, P, bin); }
          catch (e) { fail.push(S.name + tag + ' ' + P.mat + ': ' + e.message); continue; }
          const nv = d.pos.length / 3;
          nVert += nv; nTri += d.idx.length / 3;
          if (d.idx.length % 3) fail.push(S.name + ': index count not a multiple of 3');
          for (let i = 0; i < d.idx.length; i++) {
            if (d.idx[i] >= nv) { fail.push(S.name + ' ' + P.mat + ': index out of range'); break; }
          }
          for (let i = 0; i < nv; i++) {
            for (let k = 0; k < 3; k++) {
              const v = d.pos[i * 3 + k];
              if (!isFinite(v)) { fail.push(S.name + ': non-finite position'); break; }
              if (v < lo[k]) lo[k] = v;
              if (v > hi[k]) hi[k] = v;
            }
            const a = d.ao[i];
            if (a < aoMin) aoMin = a;
            if (a > aoMax) aoMax = a;
            aoSum += a; aoN++;
          }
          if (!['OPAQUE', 'MASK', 'BLEND'].includes(d.mode))
            fail.push(S.name + ' ' + P.mat + ': odd alphaMode ' + d.mode);
          if (!mats[P.mat]) fail.push(S.name + ': part material "' + P.mat +
            '" is not in the collection materials - its maps were not baked');
        }
        // inside its own box, and actually filling it: a wrong frame or a
        // wrong bb both show up here and nowhere else
        for (let k = 0; k < 3; k++) {
          if (lo[k] < S.bb[k] - 1e-3 || hi[k] > S.bb[k + 3] + 1e-3)
            fail.push(S.name + tag + ': geometry outside its bb on axis ' + k);
        }
        if (sname === 'rungs' && R.lod === S.rungs[0].lod) {
          for (let k = 0; k < 3; k++) {
            if ((hi[k] - lo[k]) < span[k] * 0.9)
              fail.push(S.name + ': finest rung fills only ' +
                (100 * (hi[k] - lo[k]) / span[k]).toFixed(0) + '% of its bb on axis ' + k);
          }
        }
        // An AO channel that is all 1 is a channel that was never baked —
        // EXCEPT on a billboard rung. LOLIPOP's LOD3 is a 20-triangle card
        // with no interior to occlude, and a flat 1 there is the right answer,
        // not a missing bake.
        if (aoN && R.tris > 200 && (C.kind || 'tree') !== 'cover') {   // a grass card's AO is flat by nature
          if (aoMax > 1.0001 || aoMin < -1e-6) fail.push(S.name + ': AO outside [0,1]');
          if (aoMax - aoMin < 0.05) fail.push(S.name + tag + ': AO is flat (' +
            aoMin.toFixed(3) + '..' + aoMax.toFixed(3) + ') — not baked');
          if (aoSum / aoN > 0.995) fail.push(S.name + tag + ': AO mean is 1 — not baked');
        }
        centres.push([sname, (lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2]);
      }
      // every rung of a SERIES shares the subject's frame, or the tree jumps sideways as
      // the ladder switches. Per series since the deciduous pack (G454.12): a leaning birch's
      // stand series is its crown alone, whose centre sits a metre off the specimen's - the
      // same frame, a different shape - and the rule is about the frame.
      for (let i = 1; i < centres.length; i++) {
        const j = centres.findIndex(c => c[0] === centres[i][0]);
        if (j === i) continue;
        const dx = centres[i][1] - centres[j][1], dz = centres[i][2] - centres[j][2];
        if (Math.hypot(dx, dz) > Math.max(0.25, span[0] * 0.08))
          fail.push(S.name + ' ' + centres[i][0] + ': rung ' + i + ' is off-centre by ' + Math.hypot(dx, dz).toFixed(2) + ' m');
      }
    }
  }
  let nMat = 0, texBytes = 0;
  const seen = new Set();   // the maps of a shared file ride on every species of it: counted once
  for (const C of pack.collections)
    for (const M of Object.values(C.materials || {})) {
      nMat++;
      for (const k of ['base', 'nor']) {
        if (!M[k] || seen.has(M[k])) continue;
        seen.add(M[k]);
        const fp = path.join(ROOT, ...M[k].split('/'));
        if (fs.existsSync(fp)) texBytes += fs.statSync(fp).size;
      }
    }
  note(pack.collections.length + ' collections · ' + nSub + ' subjects · ' + nRung +
       ' rungs · ' + nPart + ' parts · ' + nMat + ' materials');
  note('maps ' + (texBytes / 1e6).toFixed(2) + ' MB');
  note(nVert.toLocaleString() + ' vertices · ' + nTri.toLocaleString() + ' triangles · ' +
       (bytes / 1e6).toFixed(2) + ' MB');
}

// THE REACHABLE CATALOGUE (AS1, G908): src/viewer/trees.js treeReachOf on the composed Jolene - the map's codes after
// the premises' stamps (the town filter applied), the three derived codes, the kinds no mix gates, the premises' own
// trees. With Metlakatla cut (the page's default) the six the asset census found unplantable are out, and ONLY
// those; with the town on, `borders` (code 15, Metlakatla's stamps) brings maple back; every species a reached mix
// names is reached; the analytic world (no ttype) is the whole pack. treeReach narrows treeList / the warm and grows.
function reach() {
  const vm = require('vm');
  const C = require('./flight_core.js'), IN = require('./island_node.js');
  const ctx = { console, BIOMES: require(path.join(ROOT, 'src', 'core', '28c_biomes.js')), TREE_PACK: require(path.join(ROOT, 'src', 'viewer', 'trees_pack.js')), Image: function () {} };
  ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'trees.js'), 'utf8'), ctx, { filename: 'trees.js' });
  const TP = ctx.TREE_PACK, all = TP.collections.map(c => c.name);
  const fx = fs.readFileSync(path.join(ROOT, 'tools', 'fixtures', 'island_jolene.json'), 'utf8'), U = C.PREMISES_GEN.unwrap(fx);
  const cut = C.PREMISES_GEN.envelope(U.name, C.PREMISES_GEN.dropPlaces(U.rec, ['mk_']).rec, U.plaque, U.log);
  const out = {}, named = {};
  for (const [nm, rec] of [['cut', cut], ['town', fx]]) {
    const W = IN.islandWorld('jolene', { premises: rec });
    const got = ctx.treeReachOf(W);
    // what the premises itself names (a cover polygon's own or named biome, a forest zone's palette, a placed tree): the user's
    // record may bring a census-unplantable species in on purpose (rev 27, 12 Oct: cover a16's own deciduous mix names ash)
    { const O = W.premises && W.premises.overlay, L = W.premises && W.premises.rec && W.premises.rec.layers, Bp = ctx.BIOMES.make(ctx.TREE_PACK), S = named[nm] = new Set();
      if (O && O.vegPolys) for (const v of O.vegPolys) { const M = v.mix && (Bp.mixOf(v.mix) || (O.vegMixes && O.vegMixes[v.mix])); if (M && M.species) for (const sp of Object.keys(M.species)) S.add(sp); }
      if (L) { for (const z of L.zones || []) if (z.kind === 'forest' && z.palette) for (const k of z.palette) S.add(String(k).split('|')[0]);
               for (const ob of L.objects || []) if (ob.kind === 'tree' && ob.key) S.add(String(ob.key).split('|')[0]); } }
    if (!got) { fail.push('reach: treeReachOf answered null on Jolene (' + nm + ')'); continue; }
    out[nm] = all.filter(n => !got.includes(n));
    // every species of every mix a code on this map names
    const B = ctx.BIOMES.make(TP), T = W.island.ttype, seen = new Set(); for (let k = 0; k < T.length; k++) seen.add(T[k]);
    for (const [a, d] of [[6, 12], [8, 13], [7, 14], [1, 18]]) if (seen.has(a)) seen.add(d);   // (18: a lake's shore band, G3430)
    const miss = [];
    for (const c of seen) { const m = B.mixAt(c); if (m) for (const sp of Object.keys(B.mixOf(m).species || {})) if (all.includes(sp) && !got.includes(sp)) miss.push(c + ':' + sp); }
    for (const c of TP.collections) if (['rock', 'debris', 'cliff'].includes(c.kind) && !got.includes(c.name)) miss.push(c.kind + ':' + c.name);
    if (!got.includes('grass_dry')) miss.push('grass_dry');
    if (!got.includes('grass_plates')) miss.push('grass_plates (the lawn ring, GRASS-CARDS)');
    if (miss.length) fail.push('reach (' + nm + '): a reachable species is not reached: ' + miss.join(', '));
  }
  // the six the asset census found unplantable on the map's own biomes; the cut's expectation drops those its premises names
  // (grass_plates left the census's six with GRASS-CARDS 3d66d2a4e, 16 Nov: the lawn ring's cards, reached on every map like grass_dry -
  //  trees.js treeReachOf's `names`; pinned as reached above, re-pinned here 30 Nov, WS-117, on A0's ask: TREES was red on master ce878c683)
  // (MASTER-GREEN 22 Nov: FIVE now. grass_plates left the list with GRASS-CARDS 3d66d2a4e, train L40f - the user, 16 Nov:
  // "all mown grass needs to be addressed through grass cards": the lawn ring plants it and trees.js treeReachOf always
  // names it beside grass_dry. The row still asks for EXACTLY the rest)
  const six = ['ash', 'birch_autumn', 'grass_scan', 'maple', 'pine_lampi.glb'];
  const sixCut = six.filter(n => !(named.cut && named.cut.has(n)));
  const outCut = (out.cut || []).slice().sort();
  if (JSON.stringify(outCut) !== JSON.stringify(sixCut)) fail.push('reach: with Metlakatla cut the unreached should be exactly ' + sixCut.join(', ') + ' (the census five less what the premises names: ' + (six.filter(n => !sixCut.includes(n)).join(', ') || 'none') + ') - got ' + outCut.join(', '));
  if (!out.town || out.town.includes('maple')) fail.push('reach: with the town on, `borders` (code 15) should reach maple');
  if (ctx.treeReachOf({ island: null }) !== null) fail.push('reach: the analytic world should answer null (the whole pack)');
  // the narrowing and the growth
  const n0 = ctx.treeList('all').length;
  ctx.treeReach(TP.collections.map(c => c.name).filter(n => !six.includes(n)));
  const n1 = ctx.treeList('all').length, has = n => ctx.treeList('all').some(e => e.col.name === n);
  if (!(n1 < n0) || has('maple')) fail.push('reach: treeReach did not narrow treeList (' + n0 + ' -> ' + n1 + ')');
  const grew = ctx.treeReach(['maple']);
  if (grew.length !== 1 || grew[0] !== 'maple' || !has('maple') || !has('spruce_tree.glb')) fail.push('reach: a grown catalogue should add maple and keep the rest (' + grew.join(',') + ')');
  note('reach: Metlakatla cut, ' + outCut.length + ' of ' + all.length + ' collections unreached (' + outCut.join(', ') + '); the town on, ' + (out.town || []).length + ' (' + (out.town || []).join(', ') + ')');
}

try { check(); } catch (e) { fail.push('threw: ' + e.message); }
try { reach(); } catch (e) { fail.push('reach threw: ' + e.message); }
for (const f of fail) process.stdout.write('  FAIL ' + f + '\n');
process.stdout.write('GATE TREES: ' + (fail.length ? 'FAIL' : 'PASS') + '\n');
process.exit(fail.length ? 1 : 0);
