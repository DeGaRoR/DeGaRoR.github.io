#!/bin/bash
# REDS job hbclear-1 (28 Dec): Garage-phone claude/garage-hbclear-1 03b6fdb0c5 (WS-775): node --check x3, COMMITHYGIENE, the new gate HBCLEAR via run_gates --jobs=1, its --selftest with shots. Chromium (one page).
# Usage (repo root): bash ci/hbclear-1/run.sh OUT
OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT/shots"; S="$OUT/summary.txt"
echo "hbclear-1 HEAD $(git rev-parse HEAD)" > "$S"; echo "RUNNING hbclear-1" >> "$S"; cd flyDiy || exit 2
st() { T0=$(date +%s); "$@"; E=$?; echo "$STEP | exit $E | $(( $(date +%s)-T0 )) s" >> "$S"; }
STEP=CHECK; st sh -c "node --check src/viewer/handbook/boot_hb.js && node --check tools/_hbclear_check.js && node --check tools/run_gates.js" > "$OUT/check.txt" 2>&1
STEP=COMMITHYGIENE; st node tools/run_gates.js --jobs=1 --only=COMMITHYGIENE > "$OUT/rg_commithygiene.txt" 2>&1
grep -E "^GATE COMMITHYGIENE" "$OUT/rg_commithygiene.txt" | tail -1 >> "$S"
STEP=HBCLEAR; st node tools/run_gates.js --jobs=1 --verbose --only=HBCLEAR > "$OUT/rg_hbclear.txt" 2>&1
grep -E "^GATE HBCLEAR" "$OUT/rg_hbclear.txt" | tail -1 >> "$S"
STEP=SELFTEST; st node tools/_hbclear_check.js --selftest --shot="$OUT/shots" > "$OUT/selftest.txt" 2>&1
grep -E "^GATE HBCLEAR" "$OUT/selftest.txt" | tail -1 >> "$S"
sed -i "s/^RUNNING hbclear-1/RAN hbclear-1/" "$S"; echo "DONE hbclear-1" >> "$S"
