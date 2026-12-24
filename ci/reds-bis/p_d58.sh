#!/bin/bash
# bisect probe (run in flyDiy/): GATE DERIVED on list:58 "PC-6 on Wiplines" alone (A0 24 Dec: red on brutus-1, PASS on
# master 9bc7a13a5; not WS-553 - reds-pc6ab-1 has it red at 1b9c6913e~1 and at 1b9c6913e alike: "the stand DIFFER 19
# (noise 8)"). bad = the plane FAILs; good = it passes; 125 = the check did not run (no verdict line).
node tools/_derived_check.js --planes 58 > /tmp/reds-bis/d58.log 2>&1
grep -E "the stand|FAIL|GATE DERIVED|aeroplanes looked at" /tmp/reds-bis/d58.log | head -8
grep -qE "GATE DERIVED: (PASS|FAIL)" /tmp/reds-bis/d58.log || exit 125
grep -qE "FAIL list:58 " /tmp/reds-bis/d58.log && exit 1
grep -qE "GATE DERIVED: PASS" /tmp/reds-bis/d58.log && exit 0
exit 125
