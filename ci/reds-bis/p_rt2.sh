#!/bin/bash
# bisect probe (run in flyDiy/): ROUNDTRIP's card-only row on brutus-1 (A0 Assist 24 Dec): "the first 40 frames of each
# flight link nothing (the one loading drew the world once, the craft compiled in its light)". bad = that row FAILs
node tools/run_gates.js --no-build --jobs=1 --verbose --only=ROUNDTRIP > /tmp/reds-bis/rt.log 2>&1
grep -E "FAIL|first 40 frames|GATE ROUNDTRIP" /tmp/reds-bis/rt.log | head -40
grep -q "GATE ROUNDTRIP" /tmp/reds-bis/rt.log || exit 125
grep -qE "FAIL .*first 40 frames of each flight link nothing" /tmp/reds-bis/rt.log && exit 1
grep -q "first 40 frames of each flight link nothing" /tmp/reds-bis/rt.log || exit 125
exit 0
