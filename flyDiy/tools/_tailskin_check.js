#!/usr/bin/env node
// GATE TAILSKIN - WS-158 (the user, 1 Dec ~23:15: "The DC-3 and the PA-28 don't show any normals on the fin and stabs;
// that doesn't seem normal"). Measured, the before stills (DC-3, PA-28, C172R): the tail's materials were the same on
// the three, and the same as one another's grammar - what the tail lacked was the WING'S MEMBER: a tail states its rib
// pitch in metres (ribM: its field is too coarse for the station index, G97), and aeroGrammarU zeroed the member print
// (uG4.x) with the index, so the metric rib carried only the grammar's tape - 0.08 mm on alloy against the 1.1 mm print
// every wing rib wears. The metal tails drew flat beside their wings.
//
// Node, the garage's own layers built headless (tools/_scene_headless.js, the quickshot door: every material carries
// the section's class, its grammar request and its rib pitch), the real aeroGrammarU (aeroskin.js, run in the context):
//   MEMBER   on every bundled card and the DC-3: each tail skin material (class 2 the fin, 3 the stab, with a rib pitch)
//            has the wing's member print and the wing's rivets on members - its uniforms equal the same grammar's on a
//            wing (uG4.x print, uG4.y its width, uG4.w the rivet gain) - and the rib pitch on uG0.x
//   SHADER   aeroStructure puts that member on the METRIC rib of a tail (dSt = df on class 2/3 with a rib pitch), with
//            no index rail, no index sag and no tape on top
//   node tools/_tailskin_check.js [--selftest] [--only <file,...>]  -> "GATE TAILSKIN: PASS|FAIL"
//   --selftest: the old grammar (the print zeroed with the index) and the old shader (the index member only) go red
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const SELF = process.argv.includes('--selftest');
const only = (() => { const i = process.argv.indexOf('--only'); return i > 0 ? process.argv[i + 1].split(',') : null; })();
const SH = require('./_scene_headless.js');
const C = SH.context({ whole: true }), W = C.ctx;
const SKIN_SRC = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'aeroskin.js'), 'utf8').replace(/\r\n/g, '\n');

// the factory's own grammar writer, from the source (so a mutated copy can be judged beside it)
function fnSrc(src, name) {
  const i = src.indexOf('function ' + name + '(');
  if (i < 0) throw new Error('no ' + name + ' in aeroskin.js');
  let d = 0;
  for (let j = src.indexOf('{', i); j < src.length; j++) {
    if (src[j] === '{') d++;
    else if (src[j] === '}' && --d === 0) return src.slice(i, j + 1);
  }
  throw new Error(name + ' never closes');
}
const grammarOf = src => vm.runInContext('(' + fnSrc(src, 'aeroGrammarU') + ')', W);
const GU = grammarOf(SKIN_SRC);
const uniforms = (gu, o) => { const U = {}; gu(W.THREE, U, Object.assign({ struct: 1 }, o)); return U; };
const v4 = (U, k) => U[k] ? U[k].value.toArray().map(x => +x.toFixed(6)) : null;

// the cards: the plane list's player classes with a file, and the DC-3 (WS-157/158's card)
const rows = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds', 'lists', 'plane_lists.json'), 'utf8')).planes;
const files = [...new Set(rows.filter(p => ['reproduction', 'story', 'original', 'wip'].includes(p.list) && p.file && fs.existsSync(path.join(ROOT, p.file))).map(p => p.file)
  .concat(['builds/candidates/dc3_2026-10.json']))]
  .filter(f => fs.existsSync(path.join(ROOT, f)) && (!only || only.some(o => f.includes(o))));
const nameOf = f => (rows.find(p => p.file === f) || {}).name || path.basename(f);

function checkCard(gu, f) {
  const doc = JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')), spec = doc.spec || doc;
  const r = SH.sceneBuild(spec, { garage: spec, ms: true });   // (ms: CAGE_UI.P published - the tail reads its construction off it)
  const tails = new Map(), bad = [];
  r.scene.traverse(o => {
    if (!o.isMesh) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      const s = m && m.userData && m.userData.sec;
      if (!s || !(s.cls === 2 || s.cls === 3) || !(s.ribM > 0) || !s.grm) continue;
      tails.set((s.name || '?') + '|' + s.grm + '|' + s.cls + '|' + s.ribM, s);
    }
  });
  for (const s of tails.values()) {
    const T = uniforms(gu, { grm: s.grm, wing: s.cls, ribM: s.ribM }), Wg = uniforms(GU, { grm: s.grm, wing: 1 });
    const t4 = v4(T, 'uG4'), w4 = v4(Wg, 'uG4'), t0 = v4(T, 'uG0');
    if (!(t0 && Math.abs(t0[0] - s.ribM) < 1e-6)) bad.push(`${s.name} (${s.grm}): the rib pitch is not on uG0.x (${t0})`);
    if (!(t4 && w4 && w4[0] > 0 && Math.abs(t4[0] - w4[0]) < 1e-9 && Math.abs(t4[1] - w4[1]) < 1e-9 && Math.abs(t4[3] - w4[3]) < 1e-9))
      bad.push(`${s.name} (${s.grm}): the tail's member ${JSON.stringify(t4)} is not the wing's ${JSON.stringify(w4)}`);
  }
  return { name: nameOf(f), f, tails: [...tails.values()].map(s => s.name + ':' + s.grm), bad };
}

// THE SHADER: the tail's rib is the wing's member, at the metric distance
function shaderBad(src) {
  const b = [];
  if (!/float aeroTailRib = \(uG5\.w > 1\.5 && uG0\.x > 0\.0\) \? 1\.0 : 0\.0;/.test(src)) b.push('SHADER: no tail switch (class 2/3 with a metric rib pitch)');
  if (!/dSt = \(aeroTailRib > 0\.5\) \? df : \(fract\(vSurf\.z \+ 0\.5\) - 0\.5\) \* mSt;/.test(src)) b.push('SHADER: the member is not on the tail\'s metric rib');
  if (!/dLv = \(aeroTailRib > 0\.5\) \? 1e3 : /.test(src)) b.push('SHADER: the tail keeps the index rail (it wanders on the coarse field)');
  if (!/if \(uG1\.z > 0\.0 && aeroTailRib < 0\.5\) \{/.test(src)) b.push('SHADER: the index sag runs on the tail (the metric sag is its own)');
  if (!/if \(uG1\.y > 0\.0 && uG1\.x > 0\.0 && aeroTailRib < 0\.5\) \{/.test(src)) b.push('SHADER: the tape rides on the tail\'s member (the wing has none)');
  return b;
}

const fails = [];
let nTail = 0;
for (const f of files) {
  let r;
  try { r = checkCard(GU, f); } catch (e) { fails.push(f + ': threw ' + (e && e.message)); console.log('  FAIL ' + f + ': threw ' + (e && e.stack || e)); continue; }
  nTail += r.tails.length;
  console.log(`  ${r.bad.length ? 'FAIL' : 'ok  '} ${r.name} (${path.basename(f)}): ${r.tails.length} tail skin(s) ${[...new Set(r.tails)].join(' ')}`);
  for (const b of r.bad.slice(0, 4)) console.log('         ' + b);
  if (r.bad.length) fails.push(r.name + ': ' + r.bad.length + ' tail skin(s) without the wing\'s member');
}
for (const b of shaderBad(SKIN_SRC)) fails.push(b);
const dc = files.find(f => /dc3_2026-10/.test(f));
const alloyU = uniforms(GU, { grm: 'alloy', wing: 3, ribM: 0.26 });
console.log(`  MEMBER: ${files.length} cards, ${nTail} tail skins; the alloy stab's member print ${v4(alloyU, 'uG4')} (the wing's ${v4(uniforms(GU, { grm: 'alloy', wing: 1 }), 'uG4')})`);
if (!nTail) fails.push('no tail skin found - the check is blind');
if (SELF) {
  // the old grammar: the print zeroed with the index on a tail (the shipped writer before WS-158)
  const anchor = 'if (o.ribM > 0) U.uG0.value.x = o.ribM;';
  const oldG = grammarOf(SKIN_SRC.replace(anchor, 'if (o.ribM > 0) { U.uG0.value.x = o.ribM; U.uG4.value.x = 0; }'));
  const r1 = dc ? checkCard(oldG, dc) : { bad: [] };
  const red1 = SKIN_SRC.includes(anchor) && r1.bad.length > 0;
  console.log('  selftest the old grammar on the DC-3: ' + (red1 ? 'red (ok) - ' + r1.bad[0] : 'GREEN - the check is blind'));
  if (!red1) fails.push('selftest: the old grammar passes');
  // the old shader: the index member only
  const oldS = SKIN_SRC.replace(/dSt = \(aeroTailRib > 0\.5\) \? df : (\(fract\(vSurf\.z \+ 0\.5\) - 0\.5\) \* mSt;)/, 'dSt = $1');
  const red2 = oldS !== SKIN_SRC && shaderBad(oldS).length > 0;
  console.log('  selftest the old shader: ' + (red2 ? 'red (ok) - ' + shaderBad(oldS)[0] : 'GREEN - the check is blind'));
  if (!red2) fails.push('selftest: the old shader passes');
}
for (const f of fails) console.log('  FAIL ' + f);
console.log('GATE TAILSKIN: ' + (fails.length ? 'FAIL (' + fails.length + ')' : 'PASS'));
process.exit(fails.length ? 1 : 0);
