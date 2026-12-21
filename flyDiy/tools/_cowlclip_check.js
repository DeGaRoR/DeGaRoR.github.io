// GATE COWLCLIP - NOTHING OF THE ENGINE OUTSIDE ITS COWL, on the cards that are held to it (the user, 21 Dec 2026).
//
// The user, after the width fix (width-1: the big-bore flat engines drawn to their makers' widths): "don't refit any
// cowls, just remove the 2 bulges from the cherokee cowl and take a picture ensuring nothing clips out anymore". The
// Cherokee's cowl carried two cheeks (cw_lobeN 2) over cylinder heads that the old, too-wide engine pushed out; with
// the engine at Lycoming's width they go (cw_lobeN 0), and this holds it: every engine vertex (the propeller, spinner
// and hub excluded) against the cowl skin's radius at its bearing, per 2 cm slab (tools/ref_match/cowl_clip.js, the
// fit-to-reference tool's own reader; an inlet or the open front is not counted). 0 outside = fits.
//
//   1 each card here: 0 engine vertices outside its cowl;
//   --selftest: the same card with its cowl made 25 % narrower at the firewall (cw_aftW) must show vertices outside
//     (the check can fail).
//
//   node tools/_cowlclip_check.js [--selftest]   -> "GATE COWLCLIP: PASS|FAIL"
'use strict';
const path = require('path'), cp = require('child_process'), fs = require('fs');
const T = __dirname, ROOT = path.join(T, '..');
const SELF = process.argv.includes('--selftest');
const CARDS = [
  ['the PA-28 Cherokee (IO-360, the cheeks gone)', 'builds/player/pa28_cherokee_2026-12-04.json'],
];
let bad = 0;
const check = (ok, label, why) => { console.log((ok ? '  PASS ' : '  FAIL ') + label + (ok || !why ? '' : '  (' + why + ')')); if (!ok) bad++; return ok; };
const clip = (file, over) => {
  const r = cp.spawnSync(process.execPath, [path.join(T, 'ref_match', 'cowl_clip.js'), path.join(ROOT, file), JSON.stringify(over || {})],
                         { encoding: 'utf8', cwd: ROOT, maxBuffer: 64 << 20, timeout: 600000 });
  const m = /engine verts outside the cowl: (\d+)/.exec(r.stdout || '');
  return { n: m ? +m[1] : null, out: (r.stdout || '') + (r.stderr || '') };
};
for (const [tag, file] of CARDS) {
  if (!check(fs.existsSync(path.join(ROOT, file)), tag + ': the card is there', file)) continue;
  const r = clip(file);
  check(r.n === 0, tag + ': 0 engine vertices outside the cowl', r.n == null ? r.out.split('\n').slice(-4).join(' / ') : r.out.split('\n').filter(l => /outside|by part/.test(l)).join(' / '));
  if (SELF) {
    const P = JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));
    const w = +((P.spec || P).cage.cw_aftW) || 0.5;
    const s = clip(file, { cw_aftW: +(w * 0.75).toFixed(4) });
    check(s.n > 0, tag + ': selftest - the cowl 25 % narrower at the firewall shows the engine outside', 'outside ' + s.n);
  }
}
console.log('GATE COWLCLIP: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS'));
process.exit(bad ? 1 : 0);
