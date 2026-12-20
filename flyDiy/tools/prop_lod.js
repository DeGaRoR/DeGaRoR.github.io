#!/usr/bin/env node
// prop_lod.js — LEVELS OF DETAIL for baked props (G301, the user: "For the
// people, could you handle the decimation and texture remapping? And generate
// a couple of LODs yourself? It is important to see people from far away, but
// not to carry their full detail until up close ... As much as we can keep a
// self-contained package here, I like it better").
//
// WHAT IT DOES. Reads a baked pack (the pier kit's people by default) through
// the same pack files the page loads, decimates every listed prop to the
// triangle counts in LEVELS with a quadric-error half-edge collapse, and
// writes the levels back as props of their own — `person_andrew_l1`, `_l2`,
// `_l3` — in a pack of their own (src/pier/pier_lods.js, bins under
// media/geo/pier_lod/), each carrying `lodOf` (the full prop) and `lodDist`
// (the metres past which it stands in for it). props.js reads those two
// fields and places a THREE.LOD; nothing else in the pipeline knows.
//
// WHY HALF-EDGE (a vertex slides onto its neighbour, never to a new point):
// a surviving vertex keeps its position, its normal and its UV EXACTLY as the
// author exported them, so the level wears the same atlas with no re-bake and
// no drift — "texture remapping" is then the trivial case, the map stays and
// the mesh is a subset. The pack's int16 positions ride through untouched.
//
// WHY SEAMS ARE HANDLED. The atlas is cut into islands; at a cut the mesh
// carries two vertices at one position (two "wedges"). Collapsing one wedge
// and not its twin opens a crack. So the topology is the wedge graph, the
// quadric is per POSITION (both wedges share it), a seam edge gets a
// boundary penalty (a plane through it, normal to the face) so it stays where
// it was drawn, and a position may only collapse when EVERY wedge of it has
// a wedge of the target to collapse into along a shared triangle — a seam
// vertex collapses along its seam or not at all.
//
// Usage: node tools/prop_lod.js            (bake the levels)
//        node tools/prop_lod.js --base     (cut the BASE of the props BASE names first: G2905, see below)
//        node tools/prop_lod.js --report   (decimate, print, write nothing)
//        node tools/prop_lod.js --kit props   (the HANGAR's props, AS5b below)
// Run after tools/pier_prep.py (the levels are cut from its bins) - or, for
// --kit props, after tools/prop_prep.py.
//
// THE HANGAR'S PROPS (AS5b, G933; futureDesigns/ASSETS-2026-09-27.md §5.3
// M11). The 45 props of media/geo/props/ - a 137k bandsaw, a 120k thicknesser,
// ~1 M triangles in all - had no level at all. `--kit props` cuts them the pier
// kit's way, BESIDE the as-is: the bins prop_prep.py wrote are read, never
// rewritten ([[import-models-as-is]]); the levels are props of their own in
// src/props/props_lods.js (listed in props_packs.json, which prop_prep.py keeps
// as a foreign pack), bins under media/geo/props_lod/. One ladder for all of
// them, the pier kit's YARD ladder - its ratios and its distances (a quarter
// past 20 m, 6 % past 60 m, never under 1 200 / 400 triangles) - so a 414-
// triangle crate gets nothing and the bandsaw 34k / 8k. The Jodel airframes
// (media/geo/airframe/, flat-shaded structures) are not in the kit.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { writeMedia, pruneMedia, BASE_DECL, readGeo } = require('./_media_lib.js');

const ROOT = path.join(__dirname, '..');
// THE KITS: where the packs are read, where the levels go. `ladder` names the
// LEVELS row every prop of the kit takes (the pier kit's props take their own
// group's row); `only` keeps the kit to the props whose bin is in that folder.
const KITS = {
  pier:  { dir: 'pier', manifest: 'pier_packs.json', out: 'pier_lods.js', sub: 'geo/pier_lod',
           from: 'baked pier packs', tex: 'media/tex/pier/' },
  props: { dir: 'props', manifest: 'props_packs.json', out: 'props_lods.js', sub: 'geo/props_lod',
           from: 'baked hangar prop packs', tex: 'media/tex/props/', ladder: 'shed', only: 'media/geo/props/' },
  // THE LOADS (FREIGHT-ASSETS, G2405; tools/load_table.py): each group its own ladder
  loads: { dir: 'loads', manifest: 'loads_packs.json', out: 'loads_lods.js', sub: 'geo/loads_lod',
           from: 'baked load packs', tex: 'media/tex/loads/', only: 'media/geo/loads/' },
  // THE SCENERY KIT (ASSETS-OCT, G2904; tools/scenery_table.py): each group its own ladder
  scenery: { dir: 'scenery', manifest: 'scenery_packs.json', out: 'scenery_lods.js', sub: 'geo/scenery_lod',
             from: 'baked scenery packs', tex: 'media/tex/scenery/', only: 'media/geo/scenery/' },
  // THE DRIVEABLE CARS (ASSETS-OCT G2908; tools/car_table.py): the 'car' ladder (the body; a wheel, the
  // steering wheel and the lamp groups are under its floor and get no level)
  cars: { dir: 'cars', manifest: 'cars_packs.json', out: 'cars_lods.js', sub: 'geo/cars_lod',
          from: 'baked car packs', tex: 'media/tex/cars/', only: 'media/geo/cars/' },
  // THE CAMPING KIT (ASSETS-OCT G3145; tools/camp_table.py): the user's tents, the 'camp' ladder
  camp: { dir: 'camp', manifest: 'camp_packs.json', out: 'camp_lods.js', sub: 'geo/camp_lod',
          from: 'baked camp packs', tex: 'media/tex/camp/', only: 'media/geo/camp/', ladder: 'camp' },
};
let KIT_NAME = 'pier', KIT = KITS.pier, PIER = path.join(ROOT, 'src', KIT.dir), SUB = KIT.sub,
    OUT = path.join(PIER, KIT.out), MANIFEST = path.join(PIER, KIT.manifest);
function useKit(name) {
  KIT = KITS[name]; KIT_NAME = name;
  if (!KIT) throw new Error('prop_lod: no kit ' + name + ' (' + Object.keys(KITS).join(', ') + ')');
  PIER = path.join(ROOT, 'src', KIT.dir); SUB = KIT.sub; OUT = path.join(PIER, KIT.out); MANIFEST = path.join(PIER, KIT.manifest);
}

// THE LEVELS, per group: [target, floor, metres] - the target a triangle
// count (>= 1) or a share of the prop's own (< 1), never cut below `floor`
// triangles, standing in past `metres`. A level whose target is not well
// under the prop (< 0.7 of it) is not cut: a 2k K-car gets no 24k level.
// A 1.8 m person on a 1080-pixel view at 50 deg is ~85 px tall at 25 m and
// ~24 px at 90 m; 5k triangles is dense at the first, 1.2k a silhouette at
// the second. Level 1 is a fifth of a person's delivered mesh - still every
// fold of the jacket - for the middle distance, where most of a village is
// seen from. The boats, the cars, the pier modules and the yard (G303) cut
// by share: a 370k Grady-White to 92k / 22k / 5.5k, a 12k pier run to
// 3.6k / 1k.
const LEVELS = {
  people: [[24000, 24000, 8], [5000, 5000, 30], [1200, 1200, 90]],
  boat:   [[0.25, 3000, 15], [0.06, 800, 45], [0.015, 250, 120]],
  car:    [[0.25, 2500, 15], [0.06, 700, 45], [0.015, 200, 120]],
  vehicle: [[0.25, 2500, 15], [0.06, 700, 45], [0.015, 200, 120]],   // the fire trucks (G410): 2k-triangle game assets, cut like the cars
  // the construction machines (ASSETS-OCT): seen at a site from the road or the air - a quarter past 25 m, 6 % past
  // 80 m, 1.5 % past 200 m (a 25k cut excavator -> 6k / 1.5k / 400)
  construction: [[0.25, 2500, 25], [0.06, 700, 80], [0.015, 250, 200]],
  auto:   [[0.25, 2500, 15], [0.06, 700, 45], [0.015, 200, 120]],   // the everyday vehicles (G432): 0.4-9k-triangle game assets, cut like the cars - the 2k bodies get a 700 and a 200, the semis a 2.5k first
  pier:   [[0.3, 2000, 20], [0.08, 600, 60]],
  yard:   [[0.25, 1200, 20], [0.06, 400, 60]],
  // the hangar's props (AS5b, G933): the yard's ladder, as is - the same kind of
  // thing (a workshop's furniture, drums, carts) seen from the same distances
  shed:   [[0.25, 1200, 20], [0.06, 400, 60]],
  // the freight loads (G2405): the budget a load strapped in a cabin is held to
  // (<= ~2k triangles; the coordinator's FREIGHT-ASSETS brief) is _l1, standing
  // in from 2 m - the loading view's close-up keeps the as-is; 400 past 15 m,
  // where a load is a box seen through an open door. A load under 2.9k (the
  // cement bag, the tote) gets no _l1: it already is in budget.
  load:   [[2000, 2000, 2], [400, 400, 15]],
  // the camp / medevac dressing stands at a site, seen like the yard
  camp:   [[0.25, 1200, 20], [0.06, 400, 60]],
  // THE SCENERY KIT (ASSETS-OCT, futureDesigns/SCENERY-OCT-2026-10-11.md): landmarks are
  // seen from the air - a quarter past 150 m, 5 % past 600 m (the boiler house 60k ->
  // 15k / 3k); ships a little nearer; the wrecks are props (the F-104 16k -> 4k / 1k)
  landmark: [[0.25, 1500, 150], [0.05, 400, 600]],
  vessel:   [[0.25, 2000, 150], [0.06, 500, 500]],
  wreck:    [[0.25, 1200, 60], [0.06, 400, 200]],
};
// THE BASE CUTS (ASSETS-OCT G2905, 2026-10-15; the user: "couldn't we cut the worst offenders through our current
// pipeline" - and of the pier's scanned people, 13 Oct: "that's ridiculous", CUT to <= 8 k). totem_lod.js's rule
// for a photoscan - the as-is base is the scanner's noise floor, so the BASE is a cut too - on the props named here:
// `--base` decimates each to its cap with the same half-edge collapse (a surviving vertex keeps its int16 position,
// normal and uv: the delivered map stays, no re-bake), writes its new bin beside the pack's, deletes the superseded
// one, rewrites the prop's record in its OWN pack (`srcNt` keeps what it was cut from) - and the levels are then cut
// from the new base by the plain run. A re-bake by the kit's own baker (tools/pier_prep.py) would bring the scan back:
// GATE ASSETBUDGET holds every cap below, so it cannot pass unseen. Idempotent: a prop at its cap is left alone.
const BASE = {
  pier: { person_andrew: 8000, person_charles: 8000, person_john: 8000, person_koky: 8000, person_luke: 8000,
          boat_grady: 30000,
          // the construction machines (ASSETS-OCT): the three heavy exports, a site prop's budget
          machine_excavator: 25000, machine_backhoe: 25000, tractor_farm: 25000 },
};
function cutBase(report) {
  const caps = BASE[KIT_NAME] || {};
  if (!Object.keys(caps).length) { console.log('prop_lod --base: kit ' + KIT_NAME + ' has no base caps'); return; }
  const files = JSON.parse(fs.readFileSync(MANIFEST, 'utf8')).filter(f => f !== path.basename(OUT));
  const loaded = files.map(f => {
    const got = [], sb = { registerPropPack: p => got.push(p), console };
    vm.createContext(sb);
    vm.runInContext(fs.readFileSync(path.join(PIER, f), 'utf8'), sb, { filename: f });
    return { f, pack: got[0] };
  });
  const usedBins = new Set();
  for (const { pack } of loaded) for (const k in pack.props) if (pack.props[k].bin) usedBins.add(pack.props[k].bin);
  for (const { f, pack } of loaded) {
    let changed = false;
    for (const key of pack.order) {
      const cap = caps[key], prop = pack.props[key];
      if (!cap || !prop) continue;
      if (prop.nt <= cap * 1.02) { console.log('%s  already %d tris (cap %d)', key, prop.nt, cap); continue; }
      const t0 = Date.now(), bin = readGeo(prop.bin), byMat = new Map();
      for (const part of prop.parts) (byMat.get(part.mat) || byMat.set(part.mat, []).get(part.mat)).push(readPart(bin, part));
      const meshes = [...byMat].map(([mat, parts]) => [mat, mergeParts(parts)]);
      const total = meshes.reduce((s, m) => s + m[1].nt, 0);
      const parts = [];
      for (const [mat, M] of meshes) {
        const D = decimate(M, prop.bb, Math.max(MIN_TRIS, Math.round(cap * M.nt / total)));
        for (const p of packParts(mat, M, D.idx)) parts.push(p);
      }
      const nt = parts.reduce((s, p) => s + p.nt, 0), nv = parts.reduce((s, p) => s + p.nv, 0);
      console.log('%s  BASE %d -> %d tris (%d verts, %d parts)  %ss', key, prop.nt, nt, nv, parts.length, ((Date.now() - t0) / 1000).toFixed(1));
      if (report) continue;
      const buf = Buffer.concat(parts.map(p => p.bytes));
      let off = 0;
      for (const p of parts) { p.off = off; p.len = p.bytes.length; off += p.len; delete p.bytes; }
      const old = prop.bin, sub = path.posix.dirname(old).replace(/^media\//, '');
      prop.srcNt = prop.srcNt || prop.nt;
      prop.note = (prop.note ? prop.note + ' ' : '') + 'BASE CUT (tools/prop_lod.js --base, G2905): ' + prop.srcNt + ' -> ' + nt + ' tris.';
      Object.assign(prop, { parts, nv, nt, bin: writeMedia(sub, key, 'bin', buf) });
      usedBins.delete(old);
      if (old !== prop.bin && ![...usedBins].includes(old)) { try { fs.unlinkSync(path.join(ROOT, ...old.split('/'))); } catch (e) { /* gone */ } }
      changed = true;
    }
    if (changed) {
      // the pack file keeps its header and its wrapper; only the payload is the rewritten one
      const text = fs.readFileSync(path.join(PIER, f), 'utf8').replace(/\r\n/g, '\n');
      const i = text.lastIndexOf('})('), j = text.lastIndexOf('));');
      if (i < 0 || j < i) throw new Error('prop_lod --base: cannot find the payload in ' + f);
      fs.writeFileSync(path.join(PIER, f), text.slice(0, i + 3) + JSON.stringify(pack) + text.slice(j));
      console.log('rewrote %s', path.relative(ROOT, path.join(PIER, f)));
    }
  }
}
// the levels a prop actually gets: [target tris, metres]
function levelsFor(prop, ladder) {
  const out = [];
  for (const [t, floor, d] of LEVELS[ladder || prop.group] || []) {
    const want = Math.max(floor, t < 1 ? Math.round(t * prop.nt) : t);
    if (want < 0.7 * prop.nt) out.push([want, d]);
  }
  return out;
}
// per material: the small props on a person (a phone, the notes) shrink in
// the same ratio as the body but never below this many triangles
const MIN_TRIS = 60;
// boundary penalties, in units of edge length squared (the face quadrics are
// area-weighted): a true border is stiff, an atlas seam a little less
const W_BORDER = 10, W_SEAM = 1;
// a collapse that turns a triangle over (its normal past this cosine from
// where it was) is refused
const FLIP_COS = 0.2;

// ---------------------------------------------------------------------------
// reading the packs the way the page does: the file is a script that calls
// registerPropPack(pack) with B = '' here, so `bin` is the media path
// ---------------------------------------------------------------------------
function readPacks() {
  const raw = [];
  const sb = { registerPropPack: p => raw.push(p), console };
  vm.createContext(sb);
  for (const f of JSON.parse(fs.readFileSync(MANIFEST, 'utf8')))
    if (f !== path.basename(OUT))
      vm.runInContext(fs.readFileSync(path.join(PIER, f), 'utf8'), sb, { filename: f });
  return raw;
}

// one part of a prop's bin, RAW: the int16/int8/uint16 exactly as packed
function readPart(bin, part) {
  const dv = new DataView(bin.buffer, bin.byteOffset + part.off, part.len);
  const nv = dv.getUint32(0, true), nt = dv.getUint32(4, true);
  let o = 8;
  const pos = new Int16Array(nv * 3);
  for (let i = 0; i < nv * 3; i++, o += 2) pos[i] = dv.getInt16(o, true);
  const nrm = new Int8Array(nv * 3);
  for (let i = 0; i < nv * 3; i++, o++) nrm[i] = dv.getInt8(o);
  const uv = new Float32Array(nv * 2);
  const [u0, v0] = part.uvMin, [us, vs] = part.uvScl;
  for (let i = 0; i < nv; i++, o += 4) {
    uv[i * 2] = u0 + dv.getUint16(o, true) / 65535 * us;
    uv[i * 2 + 1] = v0 + dv.getUint16(o + 2, true) / 65535 * vs;
  }
  const idx = new Uint32Array(nt * 3);
  for (let i = 0; i < nt * 3; i++, o += 2) idx[i] = dv.getUint16(o, true);
  return { nv, nt, pos, nrm, uv, idx };
}

// ---------------------------------------------------------------------------
// one material's mesh out of its parts (prop_prep cuts a material at 65 536
// vertices, duplicating the vertices on the cut - welded back here so a cut
// line is not a border the decimator would keep)
// ---------------------------------------------------------------------------
// A WEDGE IS A TOLERANCE, NOT A KEY: two exports of these (andrew, koky)
// carry every vertex twice with UVs a quantisation step apart (< 1e-4, a
// tenth of a texel) and identical normals - an exact key kept 300k wedges
// for 176k positions and the seam rule then refused half the collapses. Same
// position, normal within a few int8 steps, uv within UV_TOL: one wedge.
const UV_TOL = 3e-4, NRM_TOL = 3;
function mergeParts(parts) {
  const key = new Map();        // 'x,y,z' -> [wedge, ...] at that position
  const pos = [], nrm = [], uv = [], idx = [];
  for (const P of parts) {
    const map = new Int32Array(P.nv);
    for (let i = 0; i < P.nv; i++) {
      const k = P.pos[i * 3] + ',' + P.pos[i * 3 + 1] + ',' + P.pos[i * 3 + 2];
      let ws = key.get(k);
      if (!ws) key.set(k, ws = []);
      let j = -1;
      for (const w of ws) {
        if (Math.abs(nrm[w * 3] - P.nrm[i * 3]) > NRM_TOL || Math.abs(nrm[w * 3 + 1] - P.nrm[i * 3 + 1]) > NRM_TOL ||
            Math.abs(nrm[w * 3 + 2] - P.nrm[i * 3 + 2]) > NRM_TOL) continue;
        if (Math.abs(uv[w * 2] - P.uv[i * 2]) > UV_TOL || Math.abs(uv[w * 2 + 1] - P.uv[i * 2 + 1]) > UV_TOL) continue;
        j = w; break;
      }
      if (j < 0) {
        j = pos.length / 3;
        ws.push(j);
        pos.push(P.pos[i * 3], P.pos[i * 3 + 1], P.pos[i * 3 + 2]);
        nrm.push(P.nrm[i * 3], P.nrm[i * 3 + 1], P.nrm[i * 3 + 2]);
        uv.push(P.uv[i * 2], P.uv[i * 2 + 1]);
      }
      map[i] = j;
    }
    for (let t = 0; t < P.nt; t++) {
      const a = map[P.idx[t * 3]], b = map[P.idx[t * 3 + 1]], c = map[P.idx[t * 3 + 2]];
      if (a === b || b === c || a === c) continue;
      idx.push(a, b, c);
    }
  }
  return { nv: pos.length / 3, nt: idx.length / 3,
           pos: Int16Array.from(pos), nrm: Int8Array.from(nrm),
           uv: Float32Array.from(uv), idx: Uint32Array.from(idx) };
}

// ---------------------------------------------------------------------------
// THE DECIMATOR. Garland-Heckbert quadrics per position, half-edge collapses
// on the wedge graph, lazy heap.
// ---------------------------------------------------------------------------
// THE DECIMATOR MOVED (G411): the body that stood here is src/core/54_decimate.js's
// meshDecimate, byte for byte (the game cuts a parked aeroplane's levels with it at
// run time; one decimator, two callers). The knobs above are handed to it.
function decimate(M, bb, target) {
  const { meshDecimate } = require('./flight_core.js');
  return meshDecimate(M, bb, target, { W_BORDER, W_SEAM, FLIP_COS });
}

// ---------------------------------------------------------------------------
// back into pack parts: <= 65 534 vertices each, the pack's own layout
// ---------------------------------------------------------------------------
function packParts(name, M, idx) {
  const parts = [];
  const CAP = 65534;
  let t = 0;
  const nt = idx.length / 3;
  while (t < nt) {
    const map = new Map(), verts = [], tris = [];
    while (t < nt) {
      const a = idx[t * 3], b = idx[t * 3 + 1], c = idx[t * 3 + 2];
      let need = 0;
      for (const w of [a, b, c]) if (!map.has(w)) need++;
      if (verts.length + need > CAP) break;
      const tr = [];
      for (const w of [a, b, c]) {
        let j = map.get(w);
        if (j === undefined) { j = verts.length; map.set(w, j); verts.push(w); }
        tr.push(j);
      }
      tris.push(tr);
      t++;
    }
    const nv = verts.length;
    let u0 = Infinity, v0 = Infinity, u1 = -Infinity, v1 = -Infinity;
    for (const w of verts) {
      const u = M.uv[w * 2], v = M.uv[w * 2 + 1];
      if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v;
    }
    const ur = (u1 - u0) || 1.0, vr = (v1 - v0) || 1.0;
    const buf = Buffer.alloc(8 + nv * 6 + nv * 3 + nv * 4 + tris.length * 6);
    let o = 0;
    buf.writeUInt32LE(nv, 0); buf.writeUInt32LE(tris.length, 4); o = 8;
    for (const w of verts) { buf.writeInt16LE(M.pos[w * 3], o); buf.writeInt16LE(M.pos[w * 3 + 1], o + 2); buf.writeInt16LE(M.pos[w * 3 + 2], o + 4); o += 6; }
    for (const w of verts) { buf.writeInt8(M.nrm[w * 3], o); buf.writeInt8(M.nrm[w * 3 + 1], o + 1); buf.writeInt8(M.nrm[w * 3 + 2], o + 2); o += 3; }
    for (const w of verts) {
      buf.writeUInt16LE(Math.round((M.uv[w * 2] - u0) / ur * 65535), o);
      buf.writeUInt16LE(Math.round((M.uv[w * 2 + 1] - v0) / vr * 65535), o + 2);
      o += 4;
    }
    for (const tr of tris) { buf.writeUInt16LE(tr[0], o); buf.writeUInt16LE(tr[1], o + 2); buf.writeUInt16LE(tr[2], o + 4); o += 6; }
    parts.push({ mat: name, nv, nt: tris.length,
                 uvMin: [+u0.toFixed(6), +v0.toFixed(6)], uvScl: [+ur.toFixed(6), +vr.toFixed(6)],
                 bytes: buf });
  }
  return parts;
}

// ---------------------------------------------------------------------------
// THE PLAIN LEVEL (POLE-FAR, 19 Dec 2026; the AFB inventory of WS-389): the power poles' last level. The collapse cannot take
// a pole under ~1 600 triangles: its fittings are ~400 separate little solids (bolts, insulator skirts), each stuck at a handful
// of triangles, and 1.35 M of the AFB's 8 M triangles in a view were poles past 60 m. This level is BUILT instead, from the
// full prop's own connected pieces: the pole a six-sided taper, every piece big enough to be seen (`min` m^2 of skin, `long` m)
// its own box (its long sides only, the ends where it is thick), a piece of a few triangles kept as it is, the rest (bolts) left out.
// Every corner wears the uv of the nearest vertex of the piece on that side, so the picture stays the delivered map; same
// materials, same parts, same distance: no draw more.
// ---------------------------------------------------------------------------
const PLAIN = { pole_a: { pole: 'modular_electricity_poles' }, pole_b: { pole: 'modular_electricity_poles' }, pole_c: { pole: 'modular_electricity_poles' } };
const PLAIN_LAW = { min: 0.02, long: 0.152, keep: 12, sides: 6, thick: 0.1, round: 0.2, flat: 0.03 };
const PLAIN_FAT = 1.04;   // a six-sided prism on the corners of a circle is a little thin seen from the side: its mean outline is the circle's
function plainMesh(M, bb, isPole, law) {
  const L = law || PLAIN_LAW, sc = [0, 1, 2].map(a => (bb[a + 3] - bb[a]) / 65535);
  const at = v => [0, 1, 2].map(a => bb[a] + (M.pos[v * 3 + a] + 32768) * sc[a]);
  const pos = [], nrm = [], uv = [], idx = [];
  const put = (p, n, t) => { for (let a = 0; a < 3; a++) pos.push(Math.max(-32768, Math.min(32767, Math.round((p[a] - bb[a]) / sc[a] - 32768)))); const l = Math.hypot(n[0], n[1], n[2]) || 1; for (let a = 0; a < 3; a++) nrm.push(Math.round(n[a] / l * 127)); uv.push(t[0], t[1]); return pos.length / 3 - 1; };
  // the connected pieces (over positions)
  const par = new Map(), find = a => { while (par.get(a) !== a) { par.set(a, par.get(par.get(a))); a = par.get(a); } return a; };
  const id = v => M.pos[v * 3] + ',' + M.pos[v * 3 + 1] + ',' + M.pos[v * 3 + 2];
  const ids = []; for (let v = 0; v < M.nv; v++) { const k = id(v); ids.push(k); if (!par.has(k)) par.set(k, k); }
  for (let t = 0; t < M.nt; t++) { const a = find(ids[M.idx[t * 3]]); par.set(find(ids[M.idx[t * 3 + 1]]), a); par.set(find(ids[M.idx[t * 3 + 2]]), a); }
  const pieces = new Map();
  for (let t = 0; t < M.nt; t++) {
    const k = find(ids[M.idx[t * 3]]); let c = pieces.get(k);
    if (!c) pieces.set(k, c = { tris: [], verts: new Set(), lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9], area: 0 });
    const T = [0, 1, 2].map(q => M.idx[t * 3 + q]), P = T.map(at); c.tris.push(T);
    P.forEach((p, q) => { c.verts.add(T[q]); for (let a = 0; a < 3; a++) { c.lo[a] = Math.min(c.lo[a], p[a]); c.hi[a] = Math.max(c.hi[a], p[a]); } });
    const u = P[1].map((x, a) => x - P[0][a]), w = P[2].map((x, a) => x - P[0][a]);
    c.area += 0.5 * Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]);
  }
  // the uv at a corner of a face looking along n: the piece's nearest vertex whose own normal looks that way
  const uvAt = (c, p, n) => { let b = -1, bd = Infinity; for (const v of c.verts) { const q = at(v), f = (M.nrm[v * 3] * n[0] + M.nrm[v * 3 + 1] * n[1] + M.nrm[v * 3 + 2] * n[2]) / 127, d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) + (f > 0.5 ? 0 : 5); if (d < bd) { bd = d; b = v; } } return [M.uv[b * 2], M.uv[b * 2 + 1]]; };
  // a can's face wears one patch, its own biggest triangle that way: corner by corner the uv fell on either side of the map's cuts, the face was
  // drawn across them and the drum came out 40 % darker than its skin (A0, 20 Dec, on the pictures)
  const patchAt = (c, n) => { let b = null, bs = 0; for (const T of c.tris) { const P = T.map(at), u = P[1].map((x, a) => x - P[0][a]), w = P[2].map((x, a) => x - P[0][a]), A = Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]), g = T.reduce((q, v) => q + M.nrm[v * 3] * n[0] + M.nrm[v * 3 + 1] * n[1] + M.nrm[v * 3 + 2] * n[2], 0) / 381; if (g > 0.5 && A * g > bs) { bs = A * g; b = T; } } return b; };
  const uvOf = (T, p) => { let b = T[0], bd = Infinity; for (const v of T) { const q = at(v), d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); if (d < bd) { bd = d; b = v; } } return [M.uv[b * 2], M.uv[b * 2 + 1]]; };
  const quad = (c, P, N, n, can) => { const T = can ? patchAt(c, n) : null, t = P.map(p => T ? uvOf(T, p) : uvAt(c, p, n)), v = P.map((p, i) => put(p, N[i], t[i])); idx.push(v[0], v[1], v[2], v[0], v[2], v[3]); };
  // a prism up the y axis: k sides round the piece's own outline at its foot and its head, smooth, capped on top
  const prism = (c, k, can) => {
    const ring = y0 => { let lo = [1e9, 1e9], hi = [-1e9, -1e9]; for (const v of c.verts) { const p = at(v); if (Math.abs(p[1] - y0) > 0.15 * (c.hi[1] - c.lo[1])) continue; lo = [Math.min(lo[0], p[0]), Math.min(lo[1], p[2])]; hi = [Math.max(hi[0], p[0]), Math.max(hi[1], p[2])]; } return { x: (lo[0] + hi[0]) / 2, z: (lo[1] + hi[1]) / 2, rx: PLAIN_FAT * (hi[0] - lo[0]) / 2, rz: PLAIN_FAT * (hi[1] - lo[1]) / 2 }; };
    const F = ring(c.lo[1]), H = ring(c.hi[1]), dir = i => [Math.cos(i / k * 2 * Math.PI), Math.sin(i / k * 2 * Math.PI)];
    const on = (R, y, i) => { const d = dir(i); return [R.x + d[0] * R.rx, y, R.z + d[1] * R.rz]; };
    for (let i = 0; i < k; i++) { const a = dir(i), b = dir(i + 1), m = dir(i + 0.5); quad(c, [on(F, c.lo[1], i), on(H, c.hi[1], i), on(H, c.hi[1], i + 1), on(F, c.lo[1], i + 1)], [[a[0], 0, a[1]], [a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], 0, b[1]]], [m[0], 0, m[1]], can); }
    const t = uvAt(c, [H.x, c.hi[1], H.z], [0, 1, 0]), v = []; for (let i = 0; i < k; i++) v.push(put(on(H, c.hi[1], i), [0, 1, 0], t)); for (let i = 1; i < k - 1; i++) idx.push(v[0], v[i + 1], v[i]);
  };
  // a box: its sides along the longest axis, its two ends only when they are thick enough to be seen
  const box = c => {
    const s = [0, 1, 2].map(a => c.hi[a] - c.lo[a]), long = s.indexOf(Math.max(...s));
    for (let a = 0; a < 3; a++) { if (a === long && Math.min(s[(a + 1) % 3], s[(a + 2) % 3]) < L.thick) continue;
      const b = (a + 1) % 3, d = (a + 2) % 3;
      for (const sg of [1, -1]) { const n = [0, 0, 0]; n[a] = sg; const p = (x, y) => { const q = [0, 0, 0]; q[a] = sg > 0 ? c.hi[a] : c.lo[a]; q[b] = x ? c.hi[b] : c.lo[b]; q[d] = y ? c.hi[d] : c.lo[d]; return q; };
        quad(c, sg > 0 ? [p(0, 0), p(1, 0), p(1, 1), p(0, 1)] : [p(0, 0), p(0, 1), p(1, 1), p(1, 0)], [n, n, n, n], n); } }
  };
  // a slanting flat strut (the crossarms' braces): one strip down its own slope, as wide as its skin says, seen from both faces
  const strip = (c, th) => {
    const b = (th + 1) % 3, d = (th + 2) % 3, m = [(c.lo[b] + c.hi[b]) / 2, (c.lo[d] + c.hi[d]) / 2]; let up = 0; for (const v of c.verts) { const p = at(v); up += (p[b] - m[0]) * (p[d] - m[1]); }
    const A = [c.lo[b], up > 0 ? c.lo[d] : c.hi[d]], B = [c.hi[b], up > 0 ? c.hi[d] : c.lo[d]], l = Math.hypot(B[0] - A[0], B[1] - A[1]), w = Math.min(0.3 * l, c.area / 2 / l) / 2, e = [-(B[1] - A[1]) / l * w, (B[0] - A[0]) / l * w], y = (c.lo[th] + c.hi[th]) / 2, n = [0, 0, 0]; n[th] = 1;
    const p = (Q, g) => { const q = [0, 0, 0]; q[th] = y; q[b] = Math.max(c.lo[b], Math.min(c.hi[b], Q[0] + g * e[0])); q[d] = Math.max(c.lo[d], Math.min(c.hi[d], Q[1] + g * e[1])); return q; };
    quad(c, [p(A, -1), p(B, -1), p(B, 1), p(A, 1)], [n, n, n, n], n);
  };
  for (const c of [...pieces.values()].sort((a, b) => b.area - a.area)) {
    const s = [0, 1, 2].map(a => c.hi[a] - c.lo[a]);
    if (isPole) { prism(c, L.sides); continue; }
    if (c.area < L.min || Math.max(...s) < L.long) continue;
    if (c.tris.length <= L.keep) { for (const T of c.tris) idx.push(...T.map(v => put(at(v), [M.nrm[v * 3], M.nrm[v * 3 + 1], M.nrm[v * 3 + 2]], [M.uv[v * 2], M.uv[v * 2 + 1]]))); continue; }
    const th = s.indexOf(Math.min(...s)); if (s[th] < L.flat && s[(th + 1) % 3] > 0.15 && s[(th + 2) % 3] > 0.15) { strip(c, th); continue; }
    if (s[1] > 0.3 && s[0] > L.round && s[2] > L.round) prism(c, L.sides, true); else box(c);   // (the transformer's can is round)
  }
  return { nv: pos.length / 3, nt: idx.length / 3, pos: Int16Array.from(pos), nrm: Int8Array.from(nrm), uv: Float32Array.from(uv), idx: Uint32Array.from(idx) };
}

// ---------------------------------------------------------------------------
function main(argv) {
  const report = argv.includes('--report');
  const ki = argv.indexOf('--kit');
  if (ki >= 0) useKit(argv[ki + 1]);
  if (argv.includes('--base')) return cutBase(report);
  const only = argv.filter((a, i) => !a.startsWith('--') && !(ki >= 0 && i === ki + 1));
  const packs = readPacks();
  const texs = {};
  for (const p of packs) Object.assign(texs, p.texs);
  const props = {}, order = [], emitted = [], usedTex = new Set();
  let tris0 = 0, tris1 = 0;
  for (const pack of packs) for (const key of pack.order) {
    const prop = pack.props[key];
    if (KIT.only && !(prop.bin && prop.bin.startsWith(KIT.only))) continue;
    const levels = levelsFor(prop, KIT.ladder);
    if (!levels.length || (only.length && !only.includes(key))) continue;
    const bin = readGeo(prop.bin);
    // the material meshes, welded across the baker's 65k cuts
    const byMat = new Map();
    for (const part of prop.parts) (byMat.get(part.mat) || byMat.set(part.mat, []).get(part.mat)).push(readPart(bin, part));
    const meshes = [];
    for (const [mat, parts] of byMat) meshes.push([mat, mergeParts(parts)]);
    const total = meshes.reduce((s, m) => s + m[1].nt, 0);
    console.log('%s  %d parts, %d materials, %d tris (%d welded)', key, prop.parts.length, meshes.length, prop.nt, total);
    tris0 += prop.nt;
    let prev = null;
    levels.forEach(([target, dist], li) => {
      const lk = key + '_l' + (li + 1);
      const t0 = Date.now();
      const parts = [], next = new Map();
      let nt = 0, note = [];
      const plain = PLAIN[key] && li === levels.length - 1 ? PLAIN[key] : null;
      for (const [mat, M] of meshes) {
        if (plain) { const Q = plainMesh(M, prop.bb, mat === plain.pole); next.set(mat, Q); for (const p of packParts(mat, Q, Q.idx)) parts.push(p); nt += Q.nt; continue; }
        const want = Math.max(MIN_TRIS, Math.round(target * M.nt / total));
        const src = prev ? prev.get(mat) : M;
        const D = decimate(src, prop.bb, want);
        next.set(mat, { nv: src.nv, nt: D.nt, pos: src.pos, nrm: src.nrm, uv: src.uv, idx: Uint32Array.from(D.idx) });
        for (const p of packParts(mat, src, D.idx)) parts.push(p);
        nt += D.nt;
        if (D.nBorder !== undefined) note.push(mat + ' ' + src.nt + '->' + D.nt + (D.nSeam ? ' seam ' + D.nSeam : '') + (D.nBorder ? ' border ' + D.nBorder : '') + ' refused ' + D.refused + '/' + D.refSeam);
      }
      // one level is cut from the one above it, so the chain is consistent
      // and the small levels fall out fast
      prev = next;
      const nv = parts.reduce((s, p) => s + p.nv, 0);
      const rec = { key: lk, group: 'lod', label: prop.label + ', LOD ' + (li + 1), lodOf: key, lodDist: dist,
                    place: prop.place, bb: prop.bb, dim: prop.dim, nv, nt, src: prop.src,
                    mats: JSON.parse(JSON.stringify(prop.mats)), parts };
      for (const m in rec.mats) for (const f of ['map', 'nor', 'arm', 'emisMap', 'aoMap'])
        if (rec.mats[m][f]) usedTex.add(rec.mats[m][f]);
      const geo = parts.reduce((s, p) => s + p.bytes.length, 0);
      console.log('  ' + lk.padEnd(20) + String(nt).padStart(7) + ' tris' + String(nv).padStart(7) + ' verts ' + String(parts.length).padStart(2) + ' parts ' + (geo / 1024).toFixed(1).padStart(6) + ' KB  past ' + String(dist).padStart(3) + ' m  ' + ((Date.now() - t0) / 1000).toFixed(1) + 's  ' + note.join(', '));
      tris1 += nt;
      props[lk] = rec;
      order.push(lk);
    });
  }
  if (report) return;
  for (const k of order) {
    const rec = props[k];
    const buf = Buffer.concat(rec.parts.map(p => p.bytes));
    let off = 0;
    for (const p of rec.parts) { p.off = off; p.len = p.bytes.length; off += p.len; delete p.bytes; }
    rec.bin = writeMedia(SUB, k, 'bin', buf);
    emitted.push(rec.bin);
  }
  const gone = pruneMedia(SUB, emitted);
  const pack = { v: 2, groups: [['lod', 'levels of detail']], order,
                 texs: Object.fromEntries([...usedTex].map(id => [id, texs[id]])), props };
  const body = '// GENERATED FILE - DO NOT EDIT. Built by tools/prop_lod.js from the\n' +
    '// ' + KIT.from + '. Group: levels of detail - every prop here\n' +
    '// is a decimated stand-in for the prop named by its `lodOf`, used past\n' +
    '// `lodDist` metres (src/viewer/props.js places a THREE.LOD). Decoded by\n' +
    '// src/core/51_prop_codec.js; geometry in media/' + SUB + '/, textures the\n' +
    '// full props\' own in ' + KIT.tex + '.\n' +
    'registerPropPack((p => {\n  ' + BASE_DECL + '\n' +
    "  for (const k in p.texs) if (typeof p.texs[k] === 'string') p.texs[k] = B + p.texs[k];\n" +
    '  for (const k in p.props) if (p.props[k].bin) p.props[k].bin = B + p.props[k].bin;\n' +
    '  return p;\n})(' + JSON.stringify(pack) + '));\n';
  fs.writeFileSync(OUT, body);
  const mf = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));
  if (!mf.includes(path.basename(OUT))) {
    mf.push(path.basename(OUT));
    fs.writeFileSync(MANIFEST, JSON.stringify(mf, null, 1));
  }
  console.log('---\n%s: %d levels of %d props, %s -> %s tris in the levels, %d bins in media/%s/%s',
    path.relative(ROOT, OUT), order.length, new Set(order.map(k => props[k].lodOf)).size, tris0.toLocaleString(), tris1.toLocaleString(),
    emitted.length, SUB, gone.length ? ' · pruned ' + gone.join(', ') : '');
}

if (require.main === module) main(process.argv.slice(2));
module.exports = { decimate, mergeParts, packParts, readPart, LEVELS, levelsFor, KITS, BASE, PLAIN, plainMesh };
