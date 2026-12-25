#!/usr/bin/env node
// _farslots_check.js - GATE FARSLOTS (PERF-LEAD, 29 Nov 2026): the far terrain's slot rows (render_world.js slotAlloc /
// buildQuadSlots, ?farslots, ON by default on a real page) draw exactly the cut they were asked for.
//
// The user's L40N showed the far mountains TRANSPARENT: a row that grew copied only its live slots' indices, so the slots
// between the old live count and the old capacity kept ZERO indices - a patch written there later was never drawn. This
// gate runs the two functions' own text (sliced from render_world.js) on a fake GL that keeps every buffer's bytes, through
// a few thousand random cuts (nodes leaving, coming, rows growing, holes closed from the end), and after each one reads the
// GPU's copy back: every live slot's indices are its template + its base, its vertices are its node's patch, the live
// slots are exactly the cut, and the draw range covers them and no more.
//   node tools/_farslots_check.js
'use strict';
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'render_world.js'), 'utf8');
let fails = 0, oks = 0;
const ok = (c, m, d) => { if (c) { oks++; } else { fails++; console.log('  FAIL ' + m + (d ? ' - ' + d : '')); } };
// (PERF-MEM 1, 19 Dec: the slot functions read FSHARE / sharedIndex, declared just above slotAlloc - the cut starts there when they are present)
const a0 = src.indexOf('const slotAlloc = (cap, from) => {'), aS = src.indexOf('let FSHARE = null;'), a = aS > 0 && aS < a0 ? aS : a0, b = src.indexOf('const buildQuad = Q => {');
ok(a > 0 && b > a, 'the slot functions are found in render_world.js');
if (!(a > 0 && b > a)) { console.log('GATE FARSLOTS: FAIL'); process.exit(1); }
const body = src.slice(a, b);
ok(/c0 = live\b/.test(body), 'a grown row writes the indices of every slot past the LIVE ones (not past the old capacity)');
ok(src.includes("if (!(real && !/[?&]farslots=0(?:&|$)/.test(S))) return null;"), 'ON by default on a real page (29 Nov 18:30: both causes fixed and proven in the browser); ?farslots=0 the old way, the node page off');

// ---- a fake GL that keeps the bytes
const gl = (() => {
  // WebGL2's BUFFER TYPES (spec 5.1; the second cause of the transparent mountains, 29 Nov): a buffer's type is set at its
  // first bind - ELEMENT_ARRAY_BUFFER makes it 'element', any other target but the two COPY ones makes it 'other', and a first
  // bind to COPY_READ / COPY_WRITE makes it 'other' too; binding it later to a target of the other type is INVALID_OPERATION.
  // Kept here as the real driver does, so a row's index buffer that could never be bound as an index fails this gate.
  const bound = {}; let next = 1; const bufs = new Map(), types = new Map(); let vao = null;
  const g = { COPY_WRITE_BUFFER: 1, COPY_READ_BUFFER: 2, DYNAMIC_DRAW: 3, FLOAT: 4, UNSIGNED_INT: 5, ELEMENT_ARRAY_BUFFER: 6, ARRAY_BUFFER: 7, VERTEX_ARRAY_BINDING: 8,
    errors: 0, types,
    createBuffer() { const id = { id: next++ }; bufs.set(id, new Uint8Array(0)); return id; },
    getParameter(p) { return p === 8 ? vao : null; },
    bindVertexArray(v) { vao = v; },
    bindBuffer(t, b) {
      if (b) { const want = t === 6 ? 'element' : 'other', ty = types.get(b), copy = t === 1 || t === 2;
        if (ty === undefined) types.set(b, want);
        else if (!copy && ty !== want) { g.errors++; return; }   // INVALID_OPERATION: the bind does not happen
        if (t === 6 && vao !== null) g.vaoMoved = (g.vaoMoved || 0) + 1; }   // (an element bind with a VAO bound moves that VAO's index)
      bound[t] = b; },
    canBindAsIndex(b) { const ty = types.get(b); return ty === undefined || ty === 'element'; },
    bufferData(t, n) { bufs.set(bound[t], new Uint8Array(n)); },
    bufferSubData(t, off, data) { const d = bufs.get(bound[t]), s = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
      if (off + s.length > d.length) throw new Error('bufferSubData past the end'); d.set(s, off); },
    copyBufferSubData(r, w, ro, wo, n) { const S = bufs.get(bound[r]), D = bufs.get(bound[w]); if (ro + n > S.length || wo + n > D.length) throw new Error('copy past the end'); D.set(S.subarray(ro, ro + n), wo); },
    deleteBuffer(b) { bufs.delete(b); },
    read(b) { return bufs.get(b); } };
  return g;
})();
const NV = 9, TPL = [0, 1, 4, 1, 5, 4, 4, 5, 8, 2, 3, 6];   // a small patch: the template only has to be fixed and offset per slot
class BufferGeometry { constructor() { this.attributes = {}; this.drawRange = { start: 0, count: Infinity }; } setAttribute(k, v) { this.attributes[k] = v; } setIndex(v) { this.index = v; } setDrawRange(s, c) { this.drawRange = { start: s, count: c }; } dispose() { this.disposed = true; } }
class GLBufferAttribute { constructor(buffer, type, size, bpe, count) { Object.assign(this, { buffer, type, size, bpe, count }); } }
const THREE = { BufferGeometry, GLBufferAttribute, Sphere: class { constructor(c, r) { this.center = c; this.radius = r; } }, Vector3: class { constructor() { this.x = this.y = this.z = 0; } }, Box3: class { constructor(a, b) { this.min = a; this.max = b; } } };
const patchOf = n => { const pos = new Float32Array(NV * 3), nor = new Float32Array(NV * 3), uv = new Float32Array(NV * 2);
  for (let i = 0; i < pos.length; i++) pos[i] = n.fid * 1000 + i; for (let i = 0; i < nor.length; i++) nor[i] = -n.fid - i / 100; for (let i = 0; i < uv.length; i++) uv[i] = n.fid + i / 1000;
  return { pos, nor, uv }; };
const FARLOD = { slots: { on: true, sentKB: 0, grows: 0, moved: 0, writes: 0 }, stats: { rebuilds: 0 } };
const farBounds = () => {}, performance = { now: () => 0 };
const make = new Function('gl0', 'THREE', 'NV', 'TPL', 'patchOf', 'FARLOD', 'farBounds', 'performance', 'window',
  'const FSLOT = gl0;\n' + body + '\nreturn buildQuadSlots;');
const buildQuadSlots = make(gl, THREE, NV, TPL, patchOf, FARLOD, farBounds, performance, undefined);

// ---- random cuts: a quadrant's want list walks a pool of 6000 nodes, swelling in waves (each wave past the row's capacity grows it)
let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296;
const pool = Array.from({ length: 6000 }, (_, i) => ({ fid: i + 1 }));
const Q = { m: { geometry: new BufferGeometry() }, sig: '', want: [], wantSig: '' };
let cur = new Set(), checks = 0, bad = 0, firstBad = '';
for (let step = 0; step < 3000; step++) {
  // the cut moves: some leave, some come; now and then a big swing (a grow), now and then most leave (holes closed from the end)
  const r = rnd(), next = new Set(cur);
  const leave = r < 0.08 ? Math.floor(cur.size * 0.8) : Math.floor(rnd() * Math.min(12, cur.size + 1));
  const come = r > 0.92 ? 60 + Math.floor(rnd() * (40 + step)) : Math.floor(rnd() * 14);
  const arr = [...next]; for (let i = 0; i < leave && arr.length; i++) next.delete(arr.splice(Math.floor(rnd() * arr.length), 1)[0]);
  for (let i = 0; i < come; i++) next.add(1 + Math.floor(rnd() * pool.length));
  cur = next;
  Q.want = [...cur].map(f => pool[f - 1]); Q.wantSig = Q.want.map(n => n.fid).join(',');
  if (rnd() < 0.03) { Q.sig = ''; Q.dirty = null; }   // a re-sink of everything now and then
  buildQuadSlots(Q);
  const S = Q.slots, geo = Q.m.geometry, I = new Uint32Array(gl.read(S.idx).buffer), Pz = new Float32Array(gl.read(S.pos).buffer);
  checks++;
  const live = new Set(); let why = '';
  if (geo !== S.geo) why = 'the mesh does not draw the row';
  if (!why && geo.drawRange.count !== S.n * TPL.length) why = 'draw range ' + geo.drawRange.count + ' for ' + S.n + ' slots';
  for (let s = 0; !why && s < S.n; s++) {
    const fid = S.fids[s]; if (fid < 0) { why = 'slot ' + s + ' is a hole inside the draw range'; break; }
    live.add(fid);
    for (let k = 0; k < TPL.length; k++) if (I[s * TPL.length + k] !== TPL[k] + s * NV) { why = 'slot ' + s + ' index ' + k + ' is ' + I[s * TPL.length + k] + ', not ' + (TPL[k] + s * NV) + ' (n ' + S.n + ', cap ' + S.cap + ')'; break; }
    if (!why && Pz[s * NV * 3] !== fid * 1000) why = 'slot ' + s + ' holds the vertices of ' + Pz[s * NV * 3] / 1000 + ', not node ' + fid;
  }
  if (!why && !gl.canBindAsIndex(S.idx)) why = 'the row\'s index buffer is typed ' + gl.types.get(S.idx) + ': three cannot bind it to ELEMENT_ARRAY_BUFFER (the draw would read another mesh\'s indices)';
  if (!why && (gl.types.get(S.pos) === 'element' || gl.types.get(S.nor) === 'element' || gl.types.get(S.uv) === 'element')) why = 'a vertex buffer is typed element';
  if (!why && live.size !== cur.size) why = live.size + ' live slots for a cut of ' + cur.size;
  if (!why) for (const f of cur) if (!live.has(f)) { why = 'node ' + f + ' of the cut has no slot'; break; }
  if (why) { bad++; if (!firstBad) firstBad = 'step ' + step + ': ' + why; }
}
ok(bad === 0, 'every cut of ' + checks + ' is drawn exactly: each live slot indexed and filled, no hole, no extra', bad ? bad + ' bad, first at ' + firstBad : '');
ok(gl.errors === 0, 'no bind against a buffer\'s WebGL2 type (' + gl.errors + ' INVALID_OPERATION)');
ok(!gl.vaoMoved, 'no index bind while a vertex array is bound (a VAO\'s index would move)', 'moved ' + gl.vaoMoved);
ok(FARLOD.slots.grows >= 6 && FARLOD.slots.moved > 10, 'the walk grew rows and closed holes (grows ' + FARLOD.slots.grows + ', moved ' + FARLOD.slots.moved + ')');
console.log('  ok   ' + oks + ' checks' + (fails ? ', ' + fails + ' failed' : ''));
console.log('GATE FARSLOTS: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
