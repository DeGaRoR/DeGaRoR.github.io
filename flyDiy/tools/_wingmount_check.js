// GATE WINGMOUNT (WS-404b, * Livery 22 Dec; A0: "a gate row that catches a strut-braced wing that doesn't solve under
// the determinate mount, so it can't slip again"). The determinate engine mount (GEN_RULES.mountDeterminate, WS-404)
// hangs a wing engine's block {nacelle node, foot, CG} on exactly six members to the spar box. On a strutted wing's
// flat inner bay that left the bay a mechanism (the Lazair: HELD with the old fans, NOT SOLVED with the block), so the
// block stands only on a boxed bay (GEN_RULES.mountNeedsBox). This gate builds every committed card with a wing engine,
// JOINED as the game flies it (tools/_load_build.js gameSpec), as drawn and with its wing STRUT-BRACED (bracing.type 'strut'), twice: the determinate mount (today) and the old
// fans (mountDeterminate false), under the static load test (genLoadStatic), and holds:
//   1 wherever the old fans solve, the determinate mount solves too (no 'NOT SOLVED' it did not have)
//   2 where the determinate block is built (its beam count differs from the fans'), no mount member (a node tagged
//     ENG / MNT / CGE) is the first to let go
//   --selftest: mountNeedsBox false (the block on any bay) - 1 must catch at least one strutted card
//   node tools/_wingmount_check.js [--selftest]        FLYDIY_STALE_OK=1 for a tree built from other sources
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname, ROOT = path.join(T, '..');
const C = require(path.join(T, 'flight_core.js'));
const LB = require(path.join(T, '_load_build.js'));   // the game's spec: the load door's join, never the raw file
const R = C.GEN_RULES || (C.GEN && C.GEN.RULES);
const SELF = process.argv.includes('--selftest');
let bad = 0;
const check = (ok, what, why) => { console.log((ok ? '  PASS ' : '  FAIL ') + what + (ok || !why ? '' : '  (' + why + ')')); if (!ok) bad++; return ok; };
if (!R || !('mountDeterminate' in R) || !('mountNeedsBox' in R)) {
  console.log('  FAIL this core has no GEN_RULES.mountDeterminate / mountNeedsBox');
  console.log('GATE WINGMOUNT: FAIL (1)'); process.exit(1);
}
// the corpus: every committed json card with a wing engine (builds/** and tools/fixtures/**)
const walk = (d, out) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) {
  const p = path.join(d, f.name);
  if (f.isDirectory()) walk(p, out); else if (f.name.endsWith('.json')) out.push(p); } return out; };
const wingEng = s => !!s && Array.isArray(s.engines) && s.engines.some(e => e && e.mount === 'wing');
const cards = [];
for (const f of walk(path.join(ROOT, 'builds'), []).concat(walk(path.join(T, 'fixtures'), []))) {
  let j; try { j = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { continue; }
  const s = j && (j.spec || j);
  if (!wingEng(s)) continue;
  let g = null; try { g = LB.gameSpec(j); } catch (e) { console.log('   (the load door refused ' + f + ': ' + String(e && e.message || e).slice(0, 100) + ')'); continue; }
  cards.push({ f: path.relative(ROOT, f).replace(/\\/g, '/'), j, raw: s, s: g });
}
const MOUNT = t => /^(ENG|MNT|CGE)/.test(String(t || ''));
const run = (spec, det, needsBox) => {
  const keep = [R.mountDeterminate, R.mountNeedsBox];
  R.mountDeterminate = det; R.mountNeedsBox = needsBox;
  try {
    const d = C.buildGen(JSON.parse(JSON.stringify(spec)));
    const L = C.genLoadStatic(d, { material: (spec.fuselage && spec.fuselage.material) || undefined,
      wingMaterial: typeof C.genSurfKey === 'function' ? C.genSurfKey(spec, 'wing', 0) : undefined });
    let first = '-', mount = false;
    if (L.breakFirst && L.breakFirst.bi >= 0) {
      const b = d.beams[L.breakFirst.bi], A = d.nodes[b.a], B = d.nodes[b.b];
      mount = MOUNT(A.tag) || MOUNT(B.tag);
      first = L.breakFirst.how + ' ' + L.breakFirst.cls + ' ' + A.tag + '-' + B.tag + ' at ' + (+L.breakFirst.at || 0).toFixed(1) + ' g';
    } else if (L.breakFirst) first = L.breakFirst.how + ' at ' + (+L.breakFirst.at || 0).toFixed(1) + ' g';
    return { v: String(L.verdict), solved: !/NOT SOLVED/.test(String(L.verdict)), first, mount, beams: d.beams.length };
  } catch (e) {
    return { v: 'THREW ' + String(e && e.message || e).slice(0, 120), solved: false, first: '-', mount: false, beams: -1 };
  } finally { R.mountDeterminate = keep[0]; R.mountNeedsBox = keep[1]; }
};
const variants = c => {
  const out = [['as drawn', c.s]];
  // the strutted wing is drawn on the RAW card and joined like it (the join fills the strut's own rows)
  const br = c.raw.bracing || {};
  if (br.type !== 'strut') {
    const rs = Object.assign({}, c.raw, { bracing: Object.assign({}, br, { type: 'strut' }) });
    try { out.push(['strutted', LB.gameSpec(c.j.spec ? Object.assign({}, c.j, { spec: rs }) : rs)]); }
    catch (e) { console.log('   (the load door refused ' + c.f + ' strutted: ' + String(e && e.message || e).slice(0, 100) + ')'); }
  }
  return out;
};
const pass = (needsBox, tag) => {
  let caught = 0;
  for (const c of cards) for (const [vn, s] of variants(c)) {
    const a = run(s, false, true), b = run(s, true, needsBox);
    const name = tag + c.f + ' (' + vn + ')';
    console.log('   ' + name + ': fans ' + a.v + ' [' + a.first + ', ' + a.beams + ' beams] | determinate ' + b.v + ' [' + b.first + ', ' + b.beams + ' beams]');
    if (!a.solved) continue;
    if (!check(b.solved, name + ': 1 the old fans solve, so the determinate mount solves', b.v)) caught++;
    if (b.solved && b.beams !== a.beams)
      check(!b.mount, name + ': 2 no mount member is the first to let go', b.first);
  }
  return caught;
};
console.log('WINGMOUNT: ' + cards.length + ' committed cards with a wing engine');
check(cards.length >= 4, 'the corpus has the wing-engine cards (at least four)', cards.length + '');
pass(true, '');
if (SELF) {
  const before = bad;
  console.log('  (selftest: the determinate block on any bay - FAILs expected)');
  const caught = pass(false, 'selftest any bay: ');
  bad = before;
  check(caught > 0, 'selftest: the block on a strutted wing\'s flat bay is caught by 1', 'caught ' + caught);
}
console.log('GATE WINGMOUNT: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS'));
process.exit(bad ? 1 : 0);
