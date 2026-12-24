#!/usr/bin/env node
// boat_keel_side.js - A FLYING BOAT'S DRAWN HULL AGAINST ITS FLOWN HULL, SIDE ON (A0-BOATHULL, 22 Dec 2026)
//
// The join's own snapshot (tools/_dmg_wall_lib.js snapshotOf: every drawn point of the flown visual, in the model frame
// app.js poses) as grey dots, side on, and the physics' hull nodes carried into the same frame (the keel HLK red, the
// gunwales HLD orange, every other node pale blue). The two agree when the red keel line runs along the drawn keel.
// No GPU: an SVG from node. GATE BOATLAB B4 is the number; this is the picture of it (the user judges looks in game:
// this is the measurement's picture, not the look).
//
//   node tools/boat_keel_side.js <build.json> <out.svg> [--title "text"]
'use strict';
const fs = require('fs'), path = require('path');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] != null ? argv[i + 1] : d; };
const pos = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1].startsWith('--')));
if (pos.length < 2) { console.error('usage: node tools/boat_keel_side.js <build.json> <out.svg> [--title "text"]'); process.exit(2); }
const WL = require('./_dmg_wall_lib.js');
const R = WL.snapshotOf(pos[0]);
const N = R.def.nodes, rest = R.rest;
const hull = (R.def.parts.floats || []).find(f => f.hull);
// the drawn points (a 4 cm grid in the side view keeps the file small: one dot a cell)
const cells = new Map();
let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
for (const g of R.groups) for (let i = 0; i < g.nv; i++) {
  const x = g.pos[i * 3], y = g.pos[i * 3 + 1];
  if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
  const k = Math.round(x / 0.04) + ',' + Math.round(y / 0.04);
  if (!cells.has(k)) cells.set(k, [x, y]);
  x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
}
for (let i = 0; i < N.length; i++) { const x = rest[i * 3], y = rest[i * 3 + 1]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
const W = 1400, H = Math.round(W * (y1 - y0 + 0.6) / (x1 - x0 + 0.6)) + 60, S = (W - 40) / (x1 - x0 + 0.6);
const X = x => 20 + (x - x0 + 0.3) * S, Y = y => H - 30 - (y - y0 + 0.3) * S;
const f1 = v => v.toFixed(1);
let o = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="sans-serif">\n<rect width="${W}" height="${H}" fill="#fff"/>\n`;
o += '<g fill="#9a9a9a">' + [...cells.values()].map(([x, y]) => `<rect x="${f1(X(x) - 1)}" y="${f1(Y(y) - 1)}" width="2" height="2"/>`).join('') + '</g>\n';
const tag = i => String(N[i].tag || '');
o += '<g fill="#7fb2e5">' + N.map((n, i) => /^HL[KD]/.test(tag(i)) ? '' : `<circle cx="${f1(X(rest[i * 3]))}" cy="${f1(Y(rest[i * 3 + 1]))}" r="2"/>`).join('') + '</g>\n';
let gap = null;
if (hull) {
  const line = (ids, col) => `<polyline fill="none" stroke="${col}" stroke-width="2.5" points="${ids.map(i => f1(X(rest[i * 3])) + ',' + f1(Y(rest[i * 3 + 1]))).join(' ')}"/>` +
    ids.map(i => `<circle cx="${f1(X(rest[i * 3]))}" cy="${f1(Y(rest[i * 3 + 1]))}" r="4.5" fill="${col}"/>`).join('');
  o += line(hull.DL, '#e8912d') + line(hull.K, '#d62728') + '\n';
  // the drawn keel at the step (GATE BOATLAB B4's measure) and the flown one
  const k = hull.K[2], kx = rest[k * 3], ky = rest[k * 3 + 1], kz = rest[k * 3 + 2];
  let lo = Infinity;
  for (const g of R.groups) for (let i = 0; i < g.nv; i++) if (Math.abs(g.pos[i * 3] - kx) < 0.25 && Math.abs(g.pos[i * 3 + 2] - kz) < 0.12) lo = Math.min(lo, g.pos[i * 3 + 1]);
  gap = lo - ky;
  o += `<line x1="${f1(X(kx) - 60)}" x2="${f1(X(kx) + 60)}" y1="${f1(Y(lo))}" y2="${f1(Y(lo))}" stroke="#333" stroke-width="1.5" stroke-dasharray="5 3"/>`;
  o += `<text x="${f1(X(kx) + 66)}" y="${f1(Y(lo) + 4)}" font-size="15" fill="#333">drawn keel at the step</text>`;
  o += `<text x="${f1(X(kx) + 66)}" y="${f1(Y(ky) + 20)}" font-size="15" fill="#d62728">flown keel (HLK)</text>\n`;
}
const title = opt('title', path.basename(pos[0]));
o += `<text x="20" y="26" font-size="20" fill="#111">${title.replace(/&/g, '&amp;').replace(/</g, '&lt;')}${gap != null ? ` - drawn keel ${gap >= 0 ? '+' : ''}${(100 * gap).toFixed(1)} cm from the flown keel` : ''}</text>\n`;
o += `<text x="20" y="48" font-size="13" fill="#555">grey: the drawn aeroplane (the join's snapshot) · red: the hull's keel nodes · orange: its gunwales · blue: the other nodes · side on</text>\n</svg>\n`;
fs.writeFileSync(pos[1], o);
console.log('BOAT_KEEL_SIDE ' + pos[0] + ' gap ' + (gap == null ? 'n/a' : (100 * gap).toFixed(1) + ' cm') + ' -> ' + pos[1]);
