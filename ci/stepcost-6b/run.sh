#!/bin/bash
# REDS job stepcost-6b (30 Dec, on STEPCOST-4e: the sets where the woodland plants, SMOOTH BRUTUS-5 row 6b, WS-858): THE MEASURE for row B's limits (A0: "the cure's own numbers") -
# Pilot's cure + VPROFILE.stats (the trunks the walk reads) at 0, 20000 and 60000 drawn trees a km2: the most questions and the most
# trunks walked in one step per flight, and the tracks (they must equal stepcost-4's A tracks: the counter changes no value).
# Each SHOW pushes its own lines as it lands.
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "stepcost-6b HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
cd flyDiy
for f in tools/_pilotstep_check.js src/core/44_vprofile.js; do node --check $f >> "$S" 2>&1; echo "CHECK $f | exit $?" >> "$S"; done
rm -rf tools/.joincache; node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"
for F in 20000 60000 0; do timeout 1800 node tools/_pilotstep_check.js --show --fill=$F > "$OUT/show_$F.txt" 2>&1
  echo "SHOW $F | exit $? | $(grep '^GATE' "$OUT/show_$F.txt")" >> "$S"
  grep -E "steps, track|first air|slowest|most questions|most trunks|  (ok  |FAIL) " "$OUT/show_$F.txt" | sed "s/^/  $F /" | cut -c1-330 >> "$S"; done
cd ..; git checkout -q -- flyDiy; echo "DONE stepcost-6b" >> "$S"
