#!/bin/bash
# REDS job ws739-1 (28 Dec): World-airfields' claude/ws739-src-1 5414dfdf16 (WS-739 PARKCLEAR, master 4d5 + 4 tool files). CPU only, no Chrome.
# Usage (repo root): bash ci/ws739-1/run.sh OUT   - each step's output and exit code kept; a first-run red is expected.
OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "ws739-1 HEAD $(git rev-parse HEAD)" > "$S"; echo "RUNNING ws739-1" >> "$S"; cd flyDiy || exit 2
st() { T0=$(date +%s); "$@"; E=$?; echo "$STEP | exit $E | $(( $(date +%s)-T0 )) s" >> "$S"; }
STEP=CHECK; st sh -c 'for f in tools/park_clear.js tools/_parkclear_check.js tools/_zones_check.js tools/run_gates.js; do node --check $f || exit 1; done' > "$OUT/check.txt" 2>&1
STEP=DRY_STAND; st node tools/park_clear.js --json="$OUT/plan_stand.json" > "$OUT/dry_stand.txt" 2>&1
STEP=DRY_SB20; st node tools/park_clear.js --setback=20 --json="$OUT/plan_sb20.json" > "$OUT/dry_sb20.txt" 2>&1
STEP=WRITE; st node tools/park_clear.js --write > "$OUT/write.txt" 2>&1
cp tools/fixtures/island_jolene.json "$OUT/island_jolene.json"
STEP=PARKCLEAR; st node tools/_parkclear_check.js --selftest --verbose > "$OUT/gate_parkclear.txt" 2>&1
grep -E "^GATE" "$OUT/gate_parkclear.txt" | tail -1 >> "$S"
STEP=ZONES; st node tools/_zones_check.js --selftest > "$OUT/gate_zones.txt" 2>&1
grep -E "^GATE" "$OUT/gate_zones.txt" | tail -1 >> "$S"
git checkout -- tools/fixtures/island_jolene.json
sed -i 's/^RUNNING ws739-1/RAN ws739-1/' "$S"; echo "DONE ws739-1" >> "$S"
