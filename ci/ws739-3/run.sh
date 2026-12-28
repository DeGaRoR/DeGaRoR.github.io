#!/bin/bash
# REDS job ws739-3 (28 Dec): World-airfields' claude/ws739-src-3 fc1098c70f (WS-739 round 3, the user's simpler rule via A0): build, node --check,
# park_clear dry + --write, PARKCLEAR --selftest --verbose, ZONES, PARKCLEAR via run_gates --jobs=1; the written fixture kept, then restored. Node only.
# Usage (repo root): bash ci/ws739-3/run.sh OUT
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "ws739-3 HEAD $(git rev-parse HEAD)" > "$S"; echo "RUNNING ws739-3" >> "$S"
st() { T0=$(date +%s); "$@"; E=$?; echo "$STEP | exit $E | $(( $(date +%s)-T0 )) s" >> "$S"; }
STEP=BUILD; st node flyDiy/tools/build.js > "$OUT/build.txt" 2>&1
STEP=CHECK; st sh -c 'for f in flyDiy/tools/park_clear.js flyDiy/tools/_parkclear_check.js flyDiy/src/viewer/premises_ui.js flyDiy/src/core/27_premises.js; do node --check $f || exit 1; done' > "$OUT/check.txt" 2>&1
STEP=DRY; st node flyDiy/tools/park_clear.js --json="$OUT/plan.json" > "$OUT/dry.txt" 2>&1
STEP=WRITE; st node flyDiy/tools/park_clear.js --write > "$OUT/write.txt" 2>&1
STEP=PARKCLEAR_SELFTEST; st node flyDiy/tools/_parkclear_check.js --selftest --verbose > "$OUT/parkclear.txt" 2>&1; grep -E "^GATE PARKCLEAR" "$OUT/parkclear.txt" | tail -1 >> "$S"
STEP=ZONES; st node flyDiy/tools/_zones_check.js > "$OUT/zones.txt" 2>&1; grep -E "^GATE ZONES" "$OUT/zones.txt" | tail -1 >> "$S"
STEP=RG_PARKCLEAR; st node flyDiy/tools/run_gates.js --no-build --jobs=1 --verbose --only=PARKCLEAR > "$OUT/rg_parkclear.txt" 2>&1; grep -E "^GATE PARKCLEAR|^PARKCLEAR +(PASS|FAIL)" "$OUT/rg_parkclear.txt" | tail -2 >> "$S"
cp flyDiy/tools/fixtures/island_jolene.json "$OUT/island_jolene.json"
git checkout -q -- flyDiy
sed -i 's/^RUNNING ws739-3/RAN ws739-3/' "$S"; echo "DONE ws739-3" >> "$S"
