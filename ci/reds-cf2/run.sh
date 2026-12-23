#!/bin/bash
# REDS (never to land): on claude/reds-cowlframe-2 (master 30bc6dbc9 + COWL-FRAME): build (test only, never committed),
# re-capture the metal Cessna's fixture row with the official tool, keep the fixture, then JOINPARITY + POD, then engx.
# Run from the repo root: OUT=ci/<id> bash ci/reds-cf2/run.sh
set -u; R=$(pwd); O="$R/$OUT"; mkdir -p "$O"; cd flyDiy
echo "HEAD $(git rev-parse HEAD)" >> "$O/run.txt"
node tools/build.js > "$O/build.log" 2>&1; echo "build exit $?" >> "$O/run.txt"
node tools/join_parity_page.js --only metal --jobs 1 > "$O/jpp.log" 2>&1; echo "jpp exit $?" >> "$O/run.txt"
cp tools/fixtures/join_parity_page.json "$O/join_parity_page.json"
git diff --stat -- tools/fixtures/join_parity_page.json >> "$O/run.txt"
node tools/run_gates.js --no-build --jobs=1 --verbose --only=JOINPARITY,POD > "$O/gates.log" 2>&1; echo "gates exit $?" >> "$O/run.txt"
grep -hE "^(PASS|FAIL) |^GATE [A-Z]+:" "$O/gates.log" >> "$O/run.txt"
node ../ci/reds-cf2/engx.js >> "$O/run.txt" 2>&1
git checkout -q -- . ; git clean -qfd tools/fixtures 2>/dev/null
echo "END 0" >> "$O/run.txt"
