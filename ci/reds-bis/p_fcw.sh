#!/bin/bash
# bisect probe (run in flyDiy/): FLOATSCLASSIC-WATER's DC-3 row on brutus-1 (A0 24 Dec): "DC-3 on EDO 78-28000: the
# hydroplane run lifts off - NO lift-off in 75 s". bad = that row FAILs; every FAIL row of the gate is printed each step
node tools/run_gates.js --no-build --jobs=1 --verbose --only=FLOATSCLASSIC-WATER > /tmp/reds-bis/fcw.log 2>&1
grep -E "FAIL|lifts off|GATE FLOATSCLASSIC-WATER" /tmp/reds-bis/fcw.log | head -30
grep -q "GATE FLOATSCLASSIC-WATER" /tmp/reds-bis/fcw.log || exit 125
grep -qE "FAIL +DC-3 on EDO.*hydroplane run lifts off" /tmp/reds-bis/fcw.log && exit 1
grep -qE "DC-3 on EDO.*hydroplane run lifts off" /tmp/reds-bis/fcw.log || exit 125
exit 0
