#!/usr/bin/env node
// DASH LAYOUT DUMP (WS-553, the dash editor's design): a card's panel AS THE AUTO LAYOUT PLACES IT TODAY, headless.
// The recipe is GATE GPSFACE's --dash: the spec the game flies (tools/_load_build.js, the page's own load chain), the
// editor's layers with the crew and the panel loaded (tools/_scene_headless.js), PANEL_GEN.layout wrapped to catch the
// plate it was given. Writes, per card, <out>/<name>.json (the plate's outline, the keep-outs, the pilot's line, every
// placed item, what found no room) and <out>/<name>.svg (the plate seen from the pilot's seat: +x cage = the pilot's
// LEFT, so the drawing's x is -x). A probe, not a gate: nothing is judged.
//
//   node tools/dash_layout_dump.js <out dir> [--v2] <build.json> [<build.json> ...]
//   --v2: the card laid out with the v2 rules (WS-553 Part A: systems.layoutV 2), written as <name>_v2.json / .svg
'use strict';
const fs = require('fs');
const path = require('path');
const T = __dirname;
const V2 = process.argv.includes('--v2');
const [out, ...files] = process.argv.slice(2).filter(a => a !== '--v2');
if (!out || !files.length) { console.log('usage: node tools/dash_layout_dump.js <out dir> <build.json> [...]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const SH = require(path.join(T, '_scene_headless.js'));
for (const f of ['_bay_site.js', '_vessel_gen.js', '_vessel_mesh.js', '_cage_energy.js', '_cage_crew.js', '_cage_char.js', '_panel_gen.js', '_cage_panel.js']) SH.EXCLUDE.delete(f);
const BJ = require(path.join(T, '_bake_joined.js'));
const { C: CC } = BJ.loadPanel();
const LB = require(path.join(T, '_load_build.js'));
const W = SH.context().ctx; SH.stubCanvas();
const cl = o => JSON.parse(JSON.stringify(o));
const r3 = v => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v);
const rnd = o => JSON.parse(JSON.stringify(o, (k, v) => r3(v)));

for (const file of files) {
  const name = path.basename(file, '.json') + (V2 ? '_v2' : '');
  const t0 = Date.now();
  const s0 = LB.loadBuild(file).spec;
  const cerr = console.error; console.error = () => {};
  const spec = cl(s0);
  if (spec.systems) delete spec.systems.noRoom;
  if (V2) spec.systems = Object.assign({}, spec.systems || {}, { layoutV: 2 });
  let def = null, args = null, r = null, err = null;
  try {
    def = CC.buildGen(cl(spec));
    W.CAGE_ENERGY.fromSpec(spec.energy, spec);
    W.CAGE_PANEL.fromSpec(spec.systems);
    const lay0 = W.PANEL_GEN.layout;
    W.PANEL_GEN.layout = (A, o) => { args = { A, o }; return lay0(A, o); };
    r = SH.sceneBuild(spec, { garage: spec, resolved: () => def.spec, inGame: true });
    W.PANEL_GEN.layout = lay0;
  } catch (e) { err = String(e && e.stack || e); }
  console.error = cerr;
  const last = W.CAGE_PANEL.last && W.CAGE_PANEL.last();
  if (err || !args || !last) { console.log(name + ': FAILED ' + (err || 'no layout')); continue; }
  const L = last.layout, A = args.A, o = args.o, F = A.face || null;
  const R = W.CAGE_PANEL.resolve(null, true);
  const rec = rnd({
    name, file, ms: Date.now() - t0,
    fit: spec.systems && spec.systems.fit, items: o.items, side: o.side, pilotX: o.pilotX, radios: o.radios,
    screensAsked: o.screens, flapSwitch: !!o.flapSwitch, extLights: o.extLights, intLights: o.intLights, gearLever: o.gearLever || null,
    plate: F ? { yTop: F.yTop, yBot: F.yBot, xMax: F.xMax, cols: (F.cols || []).map(c => [c.x, c.y0, c.y1]) } : null,
    band: { halfW: A.halfW, dashTop: A.dashTop, dashLip: A.dashLip }, keepOut: A.keepOut || [],
    dials: (L.dials || []).map(d => ({ k: d.k, x: d.cx, y: d.cy, r: d.r, coaming: !!d.coaming })),
    switches: (L.switches || []).map(s => ({ k: s.k, kind: s.kind, x: s.x, y: s.y })),
    screens: (L.screens || []).map(s => ({ k: s.k, x: s.cx, y: s.cy, w: s.w, h: s.h, coaming: !!s.coaming, side: !!s.side, line: s.line })),
    breakers: L.breakers && L.breakers.row ? L.breakers.row.map(b => ({ k: b.k, x: b.x, y: b.y })) : [],
    gear: L.gear || null, overflow: L.overflow || [], extraOverflow: L.extraOverflow || [], swLost: L.swLost || [], v2: L.v2 || null,
    dropped: (R && R.dropped) || [],
  });
  fs.writeFileSync(path.join(out, name + '.json'), JSON.stringify(rec, null, 1));
  fs.writeFileSync(path.join(out, name + '.svg'), svg(rec));
  console.log(name + ': ' + rec.dials.length + ' dials, ' + rec.switches.length + ' switches, ' + rec.screens.length + ' screens, ' +
    rec.breakers.length + ' breakers; overflow [' + rec.overflow.join(',') + '] extra [' + rec.extraOverflow.join(',') + '] in ' + rec.ms + ' ms');
}

// the plate from the pilot's seat, 1 px = 1 mm; x drawn = -x cage (the pilot's left on the left)
function svg(q) {
  const xm = q.plate ? q.plate.xMax + 0.04 : (q.band.halfW || 0.6);
  const yT = (q.plate ? q.plate.yTop : q.band.dashTop || 1) + 0.05, yB = (q.plate ? q.plate.yBot : q.band.dashLip || 0.6) - 0.05;
  const W = Math.round(2 * xm * 1000), H = Math.round((yT - yB) * 1000);
  const X = x => Math.round((xm - x) * 1000), Y = y => Math.round((yT - y) * 1000);
  const p = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H + 40}" font-family="sans-serif" font-size="11">`,
    `<rect width="${W}" height="${H + 40}" fill="#1b1d21"/>`];
  if (q.plate && q.plate.cols.length) {
    const top = q.plate.cols.map(c => `${X(c[0])},${Y(c[2])}`), bot = q.plate.cols.slice().reverse().map(c => `${X(c[0])},${Y(c[1])}`);
    p.push(`<polygon points="${top.concat(bot).join(' ')}" fill="#2b2e34" stroke="#555"/>`);
  }
  for (const k of q.keepOut) p.push(`<rect x="${X(k.x1)}" y="${Y(k.y1)}" width="${Math.round((k.x1 - k.x0) * 1000)}" height="${Math.round((k.y1 - k.y0) * 1000)}" fill="none" stroke="#a33" stroke-dasharray="4 3"/>`);
  if (q.v2 && q.v2.zone) for (const [nm, z] of Object.entries(q.v2.zone)) if (z) p.push(`<rect x="${X(z[1])}" y="2" width="${Math.round((z[1] - z[0]) * 1000)}" height="${H - 4}" fill="none" stroke="${nm === 'pilot' ? '#4a7' : '#a7a'}" stroke-opacity="0.35"/>`);
  if (Number.isFinite(q.pilotX)) p.push(`<line x1="${X(q.pilotX)}" y1="0" x2="${X(q.pilotX)}" y2="${H}" stroke="#4a7" stroke-dasharray="2 4"/><text x="${X(q.pilotX) + 3}" y="12" fill="#4a7">pilot</text>`);
  for (const s of q.screens) p.push(`<rect x="${X(s.x + s.w / 2)}" y="${Y(s.y + s.h / 2)}" width="${Math.round(s.w * 1000)}" height="${Math.round(s.h * 1000)}" fill="#123" stroke="#6af"/><text x="${X(s.x) - 12}" y="${Y(s.y) + 4}" fill="#6af">${s.k}</text>`);
  for (const d of q.dials) p.push(`<circle cx="${X(d.x)}" cy="${Y(d.y)}" r="${Math.round(d.r * 1000)}" fill="#101214" stroke="${d.coaming ? '#c90' : '#bbb'}"/><text x="${X(d.x)}" y="${Y(d.y) + 4}" fill="#eee" text-anchor="middle">${d.k}</text>`);
  for (const s of q.switches) p.push(`<rect x="${X(s.x) - 6}" y="${Y(s.y) - 8}" width="12" height="16" fill="#3a3e46" stroke="#999"/><text x="${X(s.x)}" y="${Y(s.y) + 20}" fill="#ccc" font-size="8" text-anchor="middle">${s.k}</text>`);
  for (const b of q.breakers) p.push(`<circle cx="${X(b.x)}" cy="${Y(b.y)}" r="4" fill="#222" stroke="#e8a"/>`);
  if (q.gear && Number.isFinite(q.gear.x)) p.push(`<rect x="${X(q.gear.x) - 12}" y="${Y(q.gear.y) - 33}" width="24" height="66" fill="none" stroke="#7d7"/><text x="${X(q.gear.x)}" y="${Y(q.gear.y)}" fill="#7d7" text-anchor="middle">gear</text>`);
  const lost = q.overflow.concat(q.extraOverflow, q.swLost || []);
  p.push(`<text x="6" y="${H + 16}" fill="#ddd">${q.name} · fit ${q.fit} · ${q.dials.length} dials · ${q.screens.length} screens · ${q.switches.length} switches · ${q.breakers.length} breakers</text>`);
  p.push(`<text x="6" y="${H + 32}" fill="${lost.length ? '#e08a5a' : '#8a8'}">${lost.length ? 'no room: ' + lost.join(', ') : 'everything placed'}</text>`);
  p.push('</svg>');
  return p.join('\n');
}
