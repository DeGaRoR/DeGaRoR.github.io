#!/bin/bash
# bisect probe (run in flyDiy/): FRAMECOST's stand/world.terrainH rise (137.5 -> 140.5 on 58785f053; baseline 7ad1ce0b8, 6 Dec)
# bad = a "stand/world.terrainH rose" row; the log keeps every FAIL/rose row so the step says what else moved
node tools/run_gates.js --no-build --jobs=1 --verbose --only=FRAMECOST > /tmp/reds-bis/th.log 2>&1
grep -E "FAIL|GATE FRAMECOST|terrainH" /tmp/reds-bis/th.log | head -30
grep -q "GATE FRAMECOST" /tmp/reds-bis/th.log || exit 125
grep -q "stand/world.terrainH rose" /tmp/reds-bis/th.log && exit 1
exit 0
