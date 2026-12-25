// [CLOUD] DEFORM deform-cgfix: each sized card's own shakedown envelope (the game's CG readout, no tool override): the four
// corners' static margin + cg % MAC, and for the fix a topology check - every corner's build has the parent's members
const fs = require('fs'), path = require('path'), R = process.cwd();
const C = require(path.join(R, 'tools/flight_core.js')), LB = require(path.join(R, 'tools/_load_build.js'));
const src = fs.readFileSync(path.join(R, 'tools/size_cards.js'), 'utf8'), CARDS = eval(src.match(/const CARDS = (\[[\s\S]*?\]);/)[1]);
const p1 = x => x == null || !isFinite(x) ? '-' : (100 * x).toFixed(2), out = [];
for (const f of CARDS) {
  const spec = LB.loadBuild(path.join(R, f)).spec; if (!spec.sizing || !spec.sizing.map) continue;
  const d = C.buildGen(JSON.parse(JSON.stringify(spec))), sh = C.genShakedown(d), E = sh.envelope || {};
  const cs = (E.corners || []).map(c => ({ label: c.label, sm: +p1(c.staticMargin), cg: +p1(c.cgPct) }));
  // topology: the full cabin, reserves loading built with the parent's map forced, against the parent's members
  let topo = 'n/a';
  try { const S = JSON.parse(JSON.stringify(d.spec)); S.cabin.pilots = 1; S.cabin.pax = Math.max(0, (S.seats | 0) - 1); S.cabin.occupied = null;
    if (S.fuel && S.fuel.litres > 10) S.fuel.litres = Math.max(4, 0.15 * S.fuel.litres);
    C.genSizeMapSet(spec.sizing.map); const d1 = C.buildGen(S); C.genSizeMapSet(undefined);
    const same = d1.beams.length === d.beams.length && d1.beams.every((b, i) => C.genSizeKey(b) === C.genSizeKey(d.beams[i]));
    topo = same ? 'same members (' + d.beams.length + ')' : 'DIFFERENT MEMBERS ' + d1.beams.length + ' vs ' + d.beams.length; } catch (e) { C.genSizeMapSet(undefined); topo = 'err ' + e.message; }
  const r = { card: path.basename(f, '.json'), applied: !!(d.parts.sizing && d.parts.sizing.applied), sm: +p1(sh.staticMargin), worst: +p1(E.staticMarginAft), worstAt: E.worst && E.worst.label, aft: +p1(E.aft && E.aft.cgPct), corners: cs, topo };
  out.push(r); console.log(r.card.padEnd(38), 'applied', r.applied, '| sm', r.sm, '| worst', r.worst, '(' + r.worstAt + ') | aft', r.aft, '% MAC |', cs.map(c => c.label + ' ' + c.sm).join(', '), '|', topo);
}
fs.writeFileSync(path.join(process.env.O || '.', 'corners.json'), JSON.stringify(out, null, 1));
