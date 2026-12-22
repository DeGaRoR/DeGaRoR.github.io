#!/bin/bash
# REDS 22 Dec 2026, GATE ENGCONFIG: rebake the three engine-layout cards on this tree (engconfig_fixtures.js --write),
# keep the written files, then run GATE ENGCONFIG and its --pin table on the written tree. Nothing is committed here:
# REDS reads every field against the cause table and makes the commit. Run from the repo root:
#   OUT=ci/<job> bash ci/reds-bis/engwrite.sh
set -u
ROOT=$(git rev-parse --show-toplevel); cd "$ROOT"; O="$ROOT/$OUT"; mkdir -p "$O/fixtures"
cd flyDiy
node tools/engconfig_fixtures.js > "$O/compare_before.log" 2>&1; echo "exit $?" >> "$O/compare_before.log"
node tools/engconfig_fixtures.js --write > "$O/write.log" 2>&1; echo "exit $?" >> "$O/write.log"
cp tools/fixtures/test_copies/build_v10_engcfg_*_2026-10-22.json "$O/fixtures/"
git diff --stat > "$O/diffstat.txt"
node tools/engconfig_fixtures.js > "$O/compare_after.log" 2>&1; echo "exit $?" >> "$O/compare_after.log"
node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=2 --verbose --only=ENGCONFIG > "$O/gate.log" 2>&1; echo "exit $?" >> "$O/gate.log"
node tools/_engconfig_check.js --pin > "$O/pin.log" 2>&1; echo "exit $?" >> "$O/pin.log"
git -C "$ROOT" checkout -q -- flyDiy
echo "END 0" >> "$O/gate.log"
