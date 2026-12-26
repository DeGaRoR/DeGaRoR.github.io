// _tw_sink.js (scratch, * Planes 26 Dec, b11): does the DC-3's tail wheel sink in the PHYSICS or only in the DRAWING?
//   node tools/_tw_sink.js [card]   (from flyDiy; default the listed DC-3, builds/candidates/dc3_2026-10.json)
'use strict';
const path = require('path'), fs = require('fs');
const T = __dirname, C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js'));
const r3 = v => v == null || !isFinite(v) ? v : Math.round(v * 1000) / 1000;
const card = process.argv[2] || 'builds/candidates/dc3_2026-10.json';
const raw = JSON.parse(fs.readFileSync(path.join(T, '..', card), 'utf8'));
const spec = LB.gameSpec(raw);
const def = C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(spec))));
const out = { card, mass: r3(def.params && def.params.mass), twMode: def.params.twMode || 1, gear: {} };
for (const k of Object.keys(spec.gear || {})) if (/^(tw|s2|tail|type)/i.test(k)) out.gear[k] = spec.gear[k];
out.cage = {}; for (const k of Object.keys(spec.cage || {})) if (/^s2/.test(k)) out.cage[k] = spec.cage[k];
const tw = [def.refs.tw, def.refs.tw2].filter(i => i != null && i >= 0);
out.twNodes = tw.map(i => ({ i, p0: def.nodes[i].p.map(r3), r: r3((def.nodes[i].r != null ? def.nodes[i].r : null)) }));
const sim = C.makeSim(def, C.makeWorld ? { terrainH: () => 0, waterH: () => -1e9, surface: () => 5, trees: [], treesNear: (x, z, q) => { q.length = 0; return q; } } : null);
sim.reset(0); if (sim.stance) sim.stance();
const snap = tag => ({ tag, tw: tw.map(i => ({ y: r3(sim.p[i * 3 + 1]), r: r3(sim.r[i]), clear: r3(sim.p[i * 3 + 1] - sim.r[i]) })),
  mains: (def.refs.mains || []).map(i => ({ y: r3(sim.p[i * 3 + 1]), r: r3(sim.r[i]), clear: r3(sim.p[i * 3 + 1] - sim.r[i]) })),
  contacts: sim.wheelContacts ? sim.wheelContacts() : null });
out.atStance = snap('stance');
for (let f = 0; f < 240; f++) sim.step(1 / 60);
out.after4s = snap('4 s');
for (const k of Object.keys(def.params)) if (/^tw|tail|s2/i.test(k) && typeof def.params[k] !== 'object') (out.params = out.params || {})[k] = def.params[k];
// the DRAWING: the drawn gear's contacts (the wheel the player sees), headless
try { const SH = require(path.join(T, '_scene_headless.js')); const S = SH.sceneBuild(spec, { over: {}, garage: spec }); const G = S.W.CAGE_GEAR || {};
  out.drawn = (G.contacts || []).map(c => { const o = {}; for (const k of Object.keys(c)) if (k !== 'st' && typeof c[k] !== 'object') o[k] = typeof c[k] === 'number' ? r3(c[k]) : c[k];
    for (const k of ['p', 'pos', 'at', 'hub']) if (Array.isArray(c[k])) o[k] = c[k].map(r3); return o; }); }
catch (e) { out.drawnError = String(e).slice(0, 200); }
console.log(JSON.stringify(out, null, 1));
