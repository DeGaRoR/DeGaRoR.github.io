#!/bin/bash
# bisect probe (run in flyDiy/): PILOTMATRIX's six Cub HOME regressions against pilot_baseline.json (pinned d95dfacc5, 8 Nov)
# bad = any "REGRESSED cub:HOME" line; the log keeps every REGRESSED row so the step says which ones moved
node tools/run_gates.js --no-build --jobs=1 --verbose --only=PILOTMATRIX > /tmp/reds-bis/pm.log 2>&1
grep -E "REGRESSED|ratchet|GATE PILOTMATRIX" /tmp/reds-bis/pm.log | head -30
grep -q "GATE PILOTMATRIX" /tmp/reds-bis/pm.log || exit 125
grep -q "REGRESSED cub:HOME" /tmp/reds-bis/pm.log && exit 1
exit 0
