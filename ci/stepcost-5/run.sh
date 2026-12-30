#!/bin/bash
# REDS job stepcost-5 (30 Dec, SMOOTH BRUTUS-5 row 6b, WS-858): Pilot 7a86299542 = the cure (STEPCOST-3) + the fixed probe + its
# profiler (STEPCOST-4c). A0's question "which function takes it": GATE PILOTSTEP --show --prof=3 at 0 and 20000 drawn trees a km2 -
# each flight flown again with its 3 slowest steps profiled (node's inspector). The gate's rows are not this job's point (stepcost-4
# times them alone on W4); the profile's SHARES are what it is for.
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "stepcost-5 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
cd flyDiy
node --check tools/_pilotstep_check.js >> "$S" 2>&1; echo "CHECK | exit $?" >> "$S"
rm -rf tools/.joincache; node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"
for F in 0 20000; do timeout 2400 node tools/_pilotstep_check.js --show --prof=3 --fill=$F > "$OUT/prof_$F.txt" 2>&1
  echo "PROF $F | exit $? | $(grep '^GATE' "$OUT/prof_$F.txt")" >> "$S"
  grep -E "steps, track|first air|slowest|PROFILE|step t |own time|with calls|FAIL the check" "$OUT/prof_$F.txt" | sed "s/^/  $F /" | cut -c1-900 >> "$S"; done
cd ..; git checkout -q -- flyDiy; echo "DONE stepcost-5" >> "$S"
