#!/usr/bin/env node
// SCRATCH (* Planes, WS-571 prep, 25 Dec; never merged). Run from OUTSIDE a tree: node /tmp/_pc6_cgprobe.js <tree>/flyDiy
// Prints the PC-6 card's empty mass, as-drawn CG and corners (% MAC + mm from the TCDS datum) on that tree, whatever
// its age: it uses only buildGen + genShakedown and falls back where old trees lack a field.
'use strict';
const path = require('path'), R = path.resolve(process.argv[2] || '.');
const C = require(path.join(R, 'tools/flight_core.js'));
const f = path.join(R, 'builds/candidates/pc6_drafting_2026-11-11.json');
const raw = JSON.parse(require('fs').readFileSync(f, 'utf8'));
let spec = null;
try { spec = require(path.join(R, 'tools/_load_build.js')).loadBuild(f).spec; } catch (e) { spec = raw.spec || raw; }
spec = JSON.parse(JSON.stringify(spec)); delete spec.sizing;
const d = C.buildGen(spec), sh = C.genShakedown(d);
const w0 = d.spec.wings && d.spec.wings[0], cBar = sh.cBar || sh.mac || (w0 && w0.chord);
const E = sh.envelope || {}, c0 = E.corners && E.corners[0];
const xLE = (c0 && c0.cgPct != null) ? (c0.cgX - c0.cgPct * cBar) : (w0 && (w0.xLEmac != null ? w0.xLEmac : w0.xLE));
const pct = x => ((x - xLE) / cBar * 100).toFixed(1) + ' %', mm = x => Math.round((x - xLE) * 1000 + 3000) + ' mm';
let em = 0, pm = 0; const Lg = (d.parts && d.parts.ledger) || {};
for (const k in Lg) { if (Lg[k].payload) pm += Lg[k].mass; else em += Lg[k].mass; }
console.log('tree ' + R + ' | layoutV ' + (spec.layoutV || '-') + ' | seats ' + (d.spec.seats | 0) + ' | xLE ' + (+xLE).toFixed(3) + ' cBar ' + (+cBar).toFixed(3));
console.log('  empty (ledger non-payload) ' + em.toFixed(1) + ' kg, payload ' + pm.toFixed(1) + ' kg');
console.log('  as drawn: mass ' + (+sh.mass).toFixed(1) + ' cg ' + pct(sh.cgX) + ' ' + mm(sh.cgX) + ' SM ' + (sh.staticMargin * 100).toFixed(1) + ' %');
for (const c of E.corners || []) console.log('  corner ' + c.label.padEnd(26) + ' mass ' + c.mass.toFixed(1) + ' cg ' + pct(c.cgX) + ' ' + mm(c.cgX) + ' SM ' + (c.staticMargin * 100).toFixed(1) + ' %');
// the heaviest ledger lines with an x, to see what moved
const rows = []; for (const k in Lg) { const r = Lg[k]; const x = r.x != null ? r.x : (r.cx != null ? r.cx : r.cgX); rows.push([k, r.mass, x, !!r.payload]); }
rows.sort((a, b) => b[1] - a[1]); for (const r of rows.slice(0, 25)) console.log('  ledger ' + String(r[0]).padEnd(24) + ' ' + (+r[1]).toFixed(1) + ' kg' + (r[2] != null ? ' at ' + mm(r[2]) : '') + (r[3] ? ' (payload)' : ''));
