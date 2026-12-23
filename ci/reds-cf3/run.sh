#!/bin/bash
# REDS (never to land): the JOINPARITY ready's final tree (claude/reds-cowlframe-2 09636b35b on master 30bc6dbc9): build (testing
# only, never committed); the metal Cessna's fixture row re-captured with the official tool and KEPT; then JOINPARITY,
# JOINPARITY --selftest, POD, INSTANT, INSTANTREL. Run from the repo root: OUT=ci/<id> bash ci/reds-cf3/run.sh
set -u; R=$(pwd); O="$R/$OUT"; mkdir -p "$O"; cd flyDiy
echo "HEAD $(git rev-parse HEAD)" >> "$O/run.txt"
node tools/build.js > "$O/build.log" 2>&1; echo "build exit $?" >> "$O/run.txt"
node tools/join_parity_page.js --only metal --jobs 1 > "$O/jpp.log" 2>&1; echo "jpp exit $?" >> "$O/run.txt"
cp tools/fixtures/join_parity_page.json "$O/join_parity_page.json"; git diff --stat -- tools/fixtures/join_parity_page.json >> "$O/run.txt"
node tools/_joinparity_check.js --selftest > "$O/selftest.log" 2>&1; echo "selftest exit $?" >> "$O/run.txt"; grep -E "selftest" "$O/selftest.log" | tail -2 >> "$O/run.txt"
node tools/run_gates.js --no-build --jobs=1 --verbose --only=JOINPARITY,POD,INSTANT,INSTANTREL > "$O/gates.log" 2>&1; echo "gates exit $?" >> "$O/run.txt"
grep -hE "^(PASS|FAIL) |^GATE [A-Z]+:|wgSpan|DIFFER" "$O/gates.log" >> "$O/run.txt"
git checkout -q -- . ; echo "END 0" >> "$O/run.txt"
