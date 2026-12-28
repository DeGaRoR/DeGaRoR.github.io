#!/bin/bash
# REDS job ws785-3 (28 Dec): World-airfields probe 2 claude/ws785-probe-1 9e53b63f71 (scratch, +1 debug line at the roll-out stop): build, MISSIONFEAS --show with FLYDIY_DBG_TAXI=1. Node only.
# Usage (repo root): bash ci/ws785-3/run.sh OUT
OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "ws785-3 HEAD $(git rev-parse HEAD)" > "$S"; echo "RUNNING ws785-3" >> "$S"
T0=$(date +%s); node flyDiy/tools/build.js > "$OUT/build.txt" 2>&1; echo "BUILD | exit $? | $(( $(date +%s)-T0 )) s" >> "$S"
T0=$(date +%s); FLYDIY_DBG_TAXI=1 timeout 3000 node flyDiy/tools/_missionfeas_check.js --show > "$OUT/missionfeas.txt" 2>&1; echo "MISSIONFEAS | exit $? | $(( $(date +%s)-T0 )) s" >> "$S"; grep -E "^GATE MISSIONFEAS" "$OUT/missionfeas.txt" | tail -1 >> "$S"
git checkout -q -- flyDiy
sed -i "s/^RUNNING ws785-3/RAN ws785-3/" "$S"; echo "DONE ws785-3" >> "$S"
