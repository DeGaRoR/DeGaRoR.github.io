#!/bin/bash
# bisect probe (run in flyDiy/): PILOTMATRIX's OTHER three Cub HOME regressions (reds-pmbis-2 placed the first three at
# 28ff894f7, REAL-CANON 4/5): bad = cub:HOME:x2 verdict, cub:HOME:x4 swing, or cub:HOME:calm:hamfist sink REGRESSED
node tools/run_gates.js --no-build --jobs=1 --verbose --only=PILOTMATRIX > /tmp/reds-bis/pm.log 2>&1
grep -E "REGRESSED|ratchet|GATE PILOTMATRIX" /tmp/reds-bis/pm.log | head -30
grep -q "GATE PILOTMATRIX" /tmp/reds-bis/pm.log || exit 125
grep -qE "REGRESSED cub:HOME:x2: verdict|REGRESSED cub:HOME:x4: swing|REGRESSED cub:HOME:calm:hamfist: sink" /tmp/reds-bis/pm.log && exit 1
exit 0
