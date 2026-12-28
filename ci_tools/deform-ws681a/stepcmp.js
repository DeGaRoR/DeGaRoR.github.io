// [CLOUD] DEFORM stepcmp.js <base.jsonl> <cand.jsonl> <label>: the first frame whose state (sha1 of p and v), yields or breaks differ,
// against the base's first break (and first cut) - "parts AFTER the first break" or "parts BEFORE it: a NEW difference" (REDS 28 Dec)
'use strict';
const fs = require('fs'), [bf, cf, lab] = process.argv.slice(2);
const rd = f => fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(JSON.parse) : null;
const B = rd(bf), X = rd(cf);
if (!B || !X) { console.log(lab + ': FAIL no record (' + (!B ? 'base' : 'cand') + ') - a crash is red, never identical'); process.exit(0); }
const fb = B.find(r => r.b > 0 || r.cl > 0), n = Math.min(B.length, X.length);
let d = -1; for (let i = 0; i < n; i++) if (B[i].h !== X[i].h || B[i].y !== X[i].y || B[i].b !== X[i].b) { d = i; break; }
if (d < 0 && B.length === X.length) { console.log(lab + ': IDENTICAL every frame (' + n + ')'); process.exit(0); }
if (d < 0) d = n;
const at = B[Math.min(d, B.length - 1)];
const v = !fb ? 'with NO break in the base - a NEW difference' : fb.f < B[d].f ? 'AFTER the first break' : fb.f === B[d].f ? 'IN the first break\'s own frame (to read in its log)' : 'BEFORE the first break - a NEW difference';
console.log(lab + ': parts at frame ' + B[d].f + ' (base y ' + at.y + ' b ' + at.b + ' | cand y ' + X[d].y + ' b ' + X[d].b + '); the base\'s first break at frame ' + (fb ? fb.f : 'none') + ' -> ' + v);
