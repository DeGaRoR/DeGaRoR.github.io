#!/bin/bash
# bisect probe (run in flyDiy/): ROUNDTRIP's "no background loading in flight" row. bad = that row FAILs
node tools/run_gates.js --no-build --jobs=1 --verbose --only=ROUNDTRIP > /tmp/reds-bis/rt.log 2>&1
cat /tmp/reds-bis/rt.log | grep -E "FAIL|ok |GATE ROUNDTRIP|MB" | head -40
grep -q "GATE ROUNDTRIP" /tmp/reds-bis/rt.log || exit 125
grep -qE "FAIL +no background loading in flight" /tmp/reds-bis/rt.log && exit 1
grep -q "no background loading in flight" /tmp/reds-bis/rt.log || exit 125
exit 0
