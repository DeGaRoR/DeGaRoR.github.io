// [CLOUD] DEFORM armwhy_patch.js <30_solver.js>: THE ARM-TERM PROBE's patch (a job's own core, never committed to src): armFrame
// writes onto DMG, every frame, WHY it armed - DMG.aw: 0 not armed, 1 PEAK, 2 the probe (_prN), 3 an obstacle record, 4 a
// scrape, 5 the water, 6 a cluster cut (clArm), 7 the load pass (a member past ARM_FRAC of its own cap), 8 the old rule - and
// WHAT: DMG.awI (the member, the cut k, -1-ci a cluster's twist, the scraping node) and DMG.awR (its ratio to its cap; for a
// scrape its slide speed, or its closing speed when negative). It writes only DMG's own new fields: p, v and every force
// are untouched (the job checks the probed core's state hash against W's).
'use strict';
const fs = require('fs'), f = process.argv[2];
let s = fs.readFileSync(f, 'latin1');
const rep = (a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error('armwhy_patch: ' + n + ' x ' + a.slice(0, 70)); s = s.replace(a, b); };
rep('  function clCuts() {\n    let arm = false;', '  function clCuts() {\n    let arm = false; DMG.clR = 0; DMG.clK = -1;');
rep('      if (r > ARM_FRAC) arm = true;', '      if (r > ARM_FRAC) { arm = true; if (r > DMG.clR) { DMG.clR = r; DMG.clK = k; } }');
rep('      if (C.ms && C.twR > ARM_FRAC) arm = true;', '      if (C.ms && C.twR > ARM_FRAC) { arm = true; if (C.twR > DMG.clR) { DMG.clR = C.twR; DMG.clK = -1 - ci; } }');
rep('    armed = false; graceG = false;\n    if (!DMG_ON) return;', '    armed = false; graceG = false; DMG.aw = 0; DMG.awI = -1; DMG.awR = 0;\n    if (!DMG_ON) return;');
rep('|| clArm) { armed = true; scrape = false; DMG.armedN++; return; }',
  '|| clArm) { DMG.aw = PEAK ? 1 : _prN ? 2 : _obstRecs.length ? 3 : scrape ? 4 : armX ? 5 : clArm ? 6 : 8; if (DMG.aw === 6) { DMG.awI = DMG.clK; DMG.awR = DMG.clR; } else if (DMG.aw === 4) { DMG.awI = DMG.scrI; DMG.awR = DMG.scrSp; } armed = true; scrape = false; DMG.armedN++; return; }');
rep('      if (Fs > ARM_FRAC * FY[bi] || -Fs > ARM_FRAC * FC[bi]) { armed = true; DMG.armedN++; break; }',
  '      if (Fs > ARM_FRAC * FY[bi] || -Fs > ARM_FRAC * FC[bi]) { DMG.aw = 7; DMG.awI = bi; DMG.awR = Fs > 0 ? Fs / FY[bi] : Fs / FC[bi]; armed = true; DMG.armedN++; break; }');
rep('        if (ARM_OLD || sp > SCR_SLIDE || vc < -SCR_CLOSE) scrape = true;', '        if (ARM_OLD || sp > SCR_SLIDE || vc < -SCR_CLOSE) { scrape = true; DMG.scrI = i; DMG.scrSp = sp > SCR_SLIDE ? sp : vc; }');
fs.writeFileSync(f, s, 'latin1');
console.log('armwhy_patch: 7 edits on ' + f);
