#!/bin/bash
# REDS job stepcost-4 (30 Dec, SMOOTH BRUTUS-5 row 6b, WS-858): Pilot cd749561b0 on TV2b = the crown index (STEPCOST-3) + the probe
# fixed (STEPCOST-4a: the made-up sets off the strip's clearing; row C, every flight reaches the air). stepcost-3 never flew.
# A = the cure built; B = the two core files of the cure put back to bcf4fd1604 (TV2b's), rebuilt. Order: the quick control first
# (A, no trees: does the probe fly?), then A/B at 20000 trees a km2 and their TRACKS (the same flight to the bit), then 60000, then
# the gate through run_gates --jobs=1 on A. Each step pushes its line to summary.txt as it lands.
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "stepcost-4 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
cd flyDiy
for f in tools/_pilotstep_check.js src/core/29_obstacles.js src/core/44_vprofile.js; do node --check $f >> "$S" 2>&1; echo "CHECK $f | exit $?" >> "$S"; done
build() { rm -rf tools/.joincache; node tools/build.js > "$OUT/build_$1.log" 2>&1; echo "BUILD $1 | exit $?" >> "$S"; }
show() { local L="$1" F="$2"; timeout 1800 node tools/_pilotstep_check.js --show --fill=$F > "$OUT/show_${L}_$F.txt" 2>&1
  echo "SHOW $L $F | exit $? | $(grep '^GATE' "$OUT/show_${L}_$F.txt")" >> "$S"
  grep -E "steps, track|first air|said t|slowest|most questions|FAIL" "$OUT/show_${L}_$F.txt" | sed "s/^/  $L $F /" | cut -c1-260 >> "$S"; }
tracks() { local F="$1"; a=$(grep -o "steps, track [0-9a-f]*" "$OUT/show_A_$F.txt" | tr '\n' ' '); b=$(grep -o "steps, track [0-9a-f]*" "$OUT/show_B_$F.txt" | tr '\n' ' ')
  [ -n "$a" ] && [ "$a" = "$b" ] && echo "TRACKS $F | SAME | $a" >> "$S" || echo "TRACKS $F | DIFFER | A $a | B $b" >> "$S"; }
toB() { git checkout -q bcf4fd1604 -- src/core/29_obstacles.js src/core/44_vprofile.js; build B; }
toA() { git checkout -q HEAD -- src/core/29_obstacles.js src/core/44_vprofile.js; build A; }
build A
show A 0
show A 20000
toB; show B 20000; tracks 20000
toA; show A 60000
toB; show B 60000; tracks 60000
toA
timeout 1800 node tools/run_gates.js --jobs=1 --only=PILOTSTEP > "$OUT/run_gates_pilotstep.txt" 2>&1; echo "RUNGATES | exit $? | $(grep 'GATE PILOTSTEP' "$OUT/run_gates_pilotstep.txt" | tail -1)" >> "$S"
cd ..; git checkout -q -- flyDiy; echo "DONE stepcost-4" >> "$S"
