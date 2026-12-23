#!/bin/bash
# REDS probe (never to land), run in flyDiy/ by step.sh: capture the twin floatplane on the page (join_parity_page.js),
# then compare its float station with node's (tools/_load_build.js loadValidated, the deterministic handshake).
# exit 0 = within 5 mm (good), 1 = apart (bad), 125 = cannot run. The fixture is put back either way (step.sh resets too).
node tools/join_parity_page.js --only twinFloats --jobs 1 > /tmp/reds-bis/jpf_page.log 2>&1; p=$?
tail -3 /tmp/reds-bis/jpf_page.log
[ $p -eq 0 ] || exit 125
node /tmp/reds-bis/jpfloat.js; r=$?
git checkout -q -- tools/fixtures/join_parity_page.json
exit $r
