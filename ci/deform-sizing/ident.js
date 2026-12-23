// ident.js - deform-sizing 0): node ident.js (from a flyDiy/ dir). For every builds/lists/plane_lists.json planes[] row: the def as _size_probe builds it with
// NO map (LB.loadBuild(file).spec -> C.buildGen), serialised (JSON, every number round-trips exactly; typed arrays as arrays; functions by their source),
// sha256. One line per file: <sha> <file> (or ERR <message>).
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const T = path.join(process.cwd(), 'tools'), C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js'));
const L = JSON.parse(fs.readFileSync('builds/lists/plane_lists.json', 'utf8'));
let files = [...new Set(L.planes.map(p => p.file).filter(Boolean))];
// --only=a,b: just these files. Cycle-safe: an object met again ON THE CURRENT PATH is written as '[cycle]' (the float / boat defs point back to themselves)
const ONLY = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7); if (ONLY) files = ONLY.split(',');
const rep = (k, v) => ArrayBuffer.isView(v) ? Array.from(v) : typeof v === 'function' ? 'fn:' + v.toString() : (v === Infinity ? 'Inf' : v === -Infinity ? '-Inf' : (typeof v === 'number' && isNaN(v)) ? 'NaN' : v);
for (const f of files) {
  try { if (C.genSizeMapSet) C.genSizeMapSet(null); const def = C.buildGen(LB.loadBuild(path.resolve(f)).spec);
    const stack = []; const rep2 = function (k, v) { v = rep(k, v); if (v && typeof v === 'object') { while (stack.length && stack[stack.length - 1] !== this) stack.pop(); if (stack.includes(v)) return '[cycle]'; stack.push(v); } return v; };
    console.log(crypto.createHash('sha256').update(JSON.stringify(def, ONLY ? rep2 : rep)).digest('hex').slice(0, 20) + ' ' + f); }
  catch (e) { console.log('ERR ' + f + ' ' + (e && e.message || e).slice(0, 200)); }
}
