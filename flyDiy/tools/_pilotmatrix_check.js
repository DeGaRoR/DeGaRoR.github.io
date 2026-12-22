#!/usr/bin/env node
// GATE PILOTMATRIX (P0.3 of PILOT-ROADMAP-2026-09-14.md): the quick matrix
// as a RATCHET against tools/pilot_baseline.json — no cell may get worse
// than the committed baseline (see pilot_matrix.js `ratchet`). Known-bad
// cells stay known-bad until a pilot change fixes them and the baseline is
// moved forward BY HAND (a --out onto tools/pilot_baseline.json, said in
// the HANDOVER with the numbers). Full tier: ~13 min on a loaded machine.
// RE-PINNED BY ORDER (PILOT-REDS, 22 Dec, A0's call (b) via the Pilot coordinator): cub:HOME:calm:hamfist only, to the
// measured cell of cadfbfd6b (sink 0.82 -> 1.97, swing 2.6 -> 8.1, the verdict true -> warn), its `repin` field saying why.
// The cause is PHYSICS-AUDIT 1d (cc0bf3f4c, the built plan and the seven cards): its parent 56047b34e flies the cell at sink
// 0.99 / swing 3.4, cc0bf3f4c at 2.04 / 8.2. A pilot fix was tried first (A0's (a): the sag pull for the cushioned flare) -
// it cleared the sink (1.30) but not the swing (the touch's crab) and regressed cub calm / A3 / sand and x4 - not committed.
'use strict';
const { spawnSync } = require('child_process');
const path = require('path');
const r = spawnSync(process.execPath, [path.join(__dirname, 'pilot_matrix.js'), '--set', 'quick', '--ratchet', path.join(__dirname, 'pilot_baseline.json')],
                    { cwd: __dirname, encoding: 'utf8', stdio: ['ignore', 'inherit', 'inherit'] });
process.exit(r.status || 0);
