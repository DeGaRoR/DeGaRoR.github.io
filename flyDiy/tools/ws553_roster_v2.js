#!/usr/bin/env node
// WS-553 ROSTER TO THE V2 LAYOUT (a one-off tool, kept for the record): the shipped roster (builds/lists/official_planes.json)
// moves to `systems.layoutV: 2` - A LAYOUT-ONLY MOVE (A0, 23 Dec: "zero mass/physics digests moved"). A card moves only
// when the v2 layout leaves off EXACTLY what the v1 layout leaves off (the overflow, the screens and breakers named, the
// controls): then the card's stored noRoom - what the game bills - still says what the dash draws, and nothing is added
// or taken off the aeroplane. Any other card stays v1 and is named, with what would change.
//
//   node tools/ws553_roster_v2.js <out.json>            -> lays out every roster card both ways, writes the table
//   node tools/ws553_roster_v2.js --digest <out.json>   -> each roster card's built aeroplane (buildGen, the whole record
//                                                          but functions) hashed as loaded and with layoutV 2: any moved
//                                                          digest is a bug (A0: a layout-only release)
//   node tools/ws553_roster_v2.js --apply <out.json>    -> writes "layoutV": 2 into each eligible card's systems
//                                                          (a text insert: the file's bytes otherwise untouched)
// The first is a node run of the headless scene (~2-4 min: a cloud worker's job); the second only edits text.
'use strict';
const fs = require('fs');
const path = require('path');
const T = __dirname, ROOT = path.join(T, '..');
const APPLY = process.argv.includes('--apply'), DIGEST = process.argv.includes('--digest');
const outFile = process.argv.slice(2).filter(a => a !== '--apply' && a !== '--digest')[0];
if (!outFile) { console.log('usage: node tools/ws553_roster_v2.js [--apply] <out.json>'); process.exit(2); }

if (APPLY) {
  const tab = JSON.parse(fs.readFileSync(outFile, 'utf8'));
  let n = 0;
  for (const r of tab.cards) {
    if (!r.eligible) continue;
    const f = path.join(ROOT, r.file);
    let s = fs.readFileSync(f, 'latin1');
    if (/"layoutV"\s*:/.test(s)) { console.log('  has it: ' + r.file); continue; }
    const m = s.match(/"systems"\s*:\s*\{/g);
    if (!m || m.length !== 1) { console.log('  SKIP (systems x' + (m ? m.length : 0) + '): ' + r.file); continue; }
    // the key first in the block, in the block's own spacing (pretty: a new line at the next key's indent; compact: inline)
    s = s.replace(/("systems"\s*:\s*\{)(\s*)/, (all, head, ws) => head + ws + '"layoutV":' + (/\n/.test(ws) || / /.test(ws) ? ' ' : '') + '2,' + (ws || ''));
    JSON.parse(s);                                         // (still JSON)
    fs.writeFileSync(f, s, 'latin1');
    n++; console.log('  v2: ' + r.file);
  }
  console.log(n + ' cards moved to layoutV 2');
  process.exit(0);
}

const SH = require(path.join(T, '_scene_headless.js'));
for (const f of ['_bay_site.js', '_vessel_gen.js', '_vessel_mesh.js', '_cage_energy.js', '_cage_crew.js', '_cage_char.js', '_panel_gen.js', '_cage_panel.js']) SH.EXCLUDE.delete(f);
const BJ = require(path.join(T, '_bake_joined.js'));
const { C: CC } = BJ.loadPanel();
const LB = require(path.join(T, '_load_build.js'));
const W = SH.context().ctx; SH.stubCanvas();
const cl = o => JSON.parse(JSON.stringify(o));
const LIST = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds', 'lists', 'plane_lists.json'), 'utf8')).planes;
const OFF = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds', 'lists', 'official_planes.json'), 'utf8')).rows;

function lost(file, v2) {
  const spec = cl(LB.loadBuild(path.join(ROOT, file)).spec);
  spec.systems = Object.assign({}, spec.systems || {});
  delete spec.systems.noRoom;
  if (v2) spec.systems.layoutV = 2; else delete spec.systems.layoutV;
  const cerr = console.error; console.error = () => {};
  let err = null, def = null, n = 0;
  try {
    def = CC.buildGen(cl(spec));
    W.CAGE_ENERGY.fromSpec(spec.energy, spec);
    W.CAGE_PANEL.fromSpec(spec.systems);
    const lay0 = W.PANEL_GEN.layout;
    W.PANEL_GEN.layout = (A, o) => { n++; return lay0(A, o); };
    try { SH.sceneBuild(spec, { garage: spec, resolved: () => def.spec, inGame: true }); }
    finally { W.PANEL_GEN.layout = lay0; }
  } catch (e) { err = String(e && e.message || e); }
  console.error = cerr;
  const last = W.CAGE_PANEL.last && W.CAGE_PANEL.last();
  if (err || !n || !last) return { err: err || 'no layout' };
  const L = last.layout;
  return { lost: [...new Set((L.overflow || []).concat(L.extraOverflow || [], L.swLost || []))].sort(),
           v2: !!L.v2, fb: !!L.v2fallback, dials: (L.dials || []).length, switches: (L.switches || []).length, screens: (L.screens || []).length };
}

if (DIGEST) {
  // the built aeroplane as data: every own key but functions, cycles cut, the layout key itself left out
  const crypto = require('crypto');
  const digestOf = def => { const seen = new WeakSet();
    const j = JSON.stringify(def, (k, v) => { if (k === 'layoutV' || typeof v === 'function') return undefined;
      if (v && typeof v === 'object') { if (seen.has(v)) return '[cycle]'; seen.add(v); } return v; });
    return crypto.createHash('sha1').update(j).digest('hex').slice(0, 16); };
  const rows = []; let moved = 0;
  for (const id of OFF) {
    const p = LIST.find(q => q.n === id); if (!p) continue;
    const s0 = LB.loadBuild(path.join(ROOT, p.file)).spec;
    const a = cl(s0); if (a.systems) delete a.systems.layoutV;
    const b = cl(s0); b.systems = Object.assign({}, b.systems || {}, { layoutV: 2 });
    const cerr = console.error; console.error = () => {};
    let da, db, err = null;
    try { da = digestOf(CC.buildGen(cl(a))); db = digestOf(CC.buildGen(b)); if (digestOf(CC.buildGen(cl(a))) !== da) err = 'the digest is not stable (built twice, two digests)'; } catch (e) { err = String(e && e.message || e); }
    console.error = cerr;
    const same = !err && da === db; if (!same) moved++;
    rows.push({ n: id, name: p.name, file: p.file, v1: da, v2: db, same, err });
    console.log((same ? 'SAME  ' : 'MOVED ') + '#' + id + ' ' + p.name + ' ' + da + ' / ' + db + (err ? ' ERR ' + err : ''));
  }
  fs.mkdirSync(path.dirname(path.resolve(outFile)), { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify({ what: 'ws553-roster-digest', rows }, null, 1));
  console.log(moved ? 'DIGESTS MOVED: ' + moved + ' of ' + rows.length : 'digests: all ' + rows.length + ' the same');
  process.exit(moved ? 1 : 0);
}
const cards = [];
for (const id of OFF) {
  const p = LIST.find(q => q.n === id);
  if (!p) { cards.push({ n: id, err: 'not in plane_lists' }); continue; }
  const t0 = Date.now();
  const stored = (() => { try { const j = JSON.parse(fs.readFileSync(path.join(ROOT, p.file), 'utf8')); const s = j.spec || j; return (s.systems && s.systems.noRoom) || []; } catch (e) { return null; } })();
  const a = lost(p.file, false), b = lost(p.file, true);
  const rec = { n: id, name: p.name, file: p.file, stored: (stored || []).slice().sort() };
  if (a.err || b.err) Object.assign(rec, { eligible: false, err: a.err || b.err });
  else Object.assign(rec, { v1: a, v2: b, eligible: (b.v2 || b.fb) && JSON.stringify(a.lost) === JSON.stringify(b.lost) });
  rec.ms = Date.now() - t0;
  cards.push(rec);
  console.log((rec.eligible ? 'MOVE ' : 'KEEP ') + '#' + id + ' ' + p.name + ' | v1 lost [' + (a.lost || []).join(',') + '] v2 lost [' + (b.lost || []).join(',') +
    '] stored [' + rec.stored.join(',') + ']' + (b.fb ? ' (v1 stands in: v2fallback)' : '') + (rec.err ? ' ERR ' + rec.err : '') + ' ' + rec.ms + ' ms');
}
fs.mkdirSync(path.dirname(path.resolve(outFile)), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify({ what: 'ws553-roster-v2', cards }, null, 1));
console.log(cards.filter(c => c.eligible).length + ' of ' + cards.length + ' cards eligible for layoutV 2');
