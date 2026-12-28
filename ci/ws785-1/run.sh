#!/bin/bash
# REDS job ws785-1 (28 Dec): World-airfields claude/ws785-probe-1 63fd2eb217 (WS-785 probe, SCRATCH): a fresh build, LINEUP --show and MISSIONFEAS --show with FLYDIY_DBG_TAXI=1. Node only.
# Usage (repo root): bash ci/ws785-1/run.sh OUT
OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "ws785-1 HEAD $(git rev-parse HEAD)" > "$S"; echo "RUNNING ws785-1" >> "$S"
st() { T0=$(date +%s); "$@"; E=$?; echo "$STEP | exit $E | $(( $(date +%s)-T0 )) s" >> "$S"; }
STEP=BUILD; st node flyDiy/tools/build.js > "$OUT/build.txt" 2>&1
export FLYDIY_DBG_TAXI=1
STEP=LINEUP; st node flyDiy/tools/_lineup_check.js --show > "$OUT/lineup.txt" 2>&1; grep -E "^GATE LINEUP" "$OUT/lineup.txt" | tail -1 >> "$S"
STEP=MISSIONFEAS; st node flyDiy/tools/_missionfeas_check.js --show > "$OUT/missionfeas.txt" 2>&1; grep -E "^GATE MISSIONFEAS" "$OUT/missionfeas.txt" | tail -1 >> "$S"
git checkout -q -- flyDiy 2>/dev/null
sed -i "s/^RUNNING ws785-1/RAN ws785-1/" "$S"; echo "DONE ws785-1" >> "$S"
