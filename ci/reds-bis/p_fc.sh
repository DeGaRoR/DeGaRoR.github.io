#!/bin/bash
# bisect probe (run in flyDiy/): FRAMECOST's boot/garage rise. bad = "cub boot/garage:landing/draws.total rose" printed
node tools/run_gates.js --no-build --jobs=1 --verbose --only=FRAMECOST > /tmp/reds-bis/fc.log 2>&1
cat /tmp/reds-bis/fc.log | grep -E "FAIL|GATE FRAMECOST|rose|fell" | head -40
grep -q "GATE FRAMECOST" /tmp/reds-bis/fc.log || exit 125
grep -q "cub boot/garage:landing/draws.total rose" /tmp/reds-bis/fc.log && exit 1
exit 0
