#!/bin/bash
# REDS job stepcost-7 (30 Dec, SMOOTH BRUTUS-5 row 6b, WS-858): THE READY'S RUN - Pilot's tree-walk cure with GATE PILOTSTEP's limits
# set (A 30 ms for now, B1/B2 at the cure's own numbers from stepcost-6, C). A = the cure built: the gate at its default (20000 drawn
# trees a km2) and at 60000; B = the two core files back to TV2b's (bcf4fd1604): the same flights, the TRACKS compared to the bit
# (B's own rows are not the point: its core has no trunk count); then the gate through run_gates --jobs=1 on A (the door).
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "stepcost-7 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
cd flyDiy
for f in tools/_pilotstep_check.js src/core/29_obstacles.js src/core/44_vprofile.js tools/run_gates.js; do node --check $f >> "$S" 2>&1; echo "CHECK $f | exit $?" >> "$S"; done
build() { rm -rf tools/.joincache; node tools/build.js > "$OUT/build_$1.log" 2>&1; echo "BUILD $1 | exit $?" >> "$S"; }
show() { local L="$1" F="$2"; timeout 1800 node tools/_pilotstep_check.js --show --fill=$F > "$OUT/show_${L}_$F.txt" 2>&1
  echo "SHOW $L $F | exit $? | $(grep '^GATE' "$OUT/show_${L}_$F.txt")" >> "$S"
  grep -E "steps, track|first air|slowest|most questions|most trunks|  (ok  |FAIL) " "$OUT/show_${L}_$F.txt" | sed "s/^/  $L $F /" | cut -c1-330 >> "$S"; }
tracks() { local F="$1"; a=$(grep -o "steps, track [0-9a-f]*" "$OUT/show_A_$F.txt" | tr '\n' ' '); b=$(grep -o "steps, track [0-9a-f]*" "$OUT/show_B_$F.txt" | tr '\n' ' ')
  [ -n "$a" ] && [ "$a" = "$b" ] && echo "TRACKS $F | SAME | $a" >> "$S" || echo "TRACKS $F | DIFFER | A $a | B $b" >> "$S"; }
build A
timeout 1800 node tools/run_gates.js --jobs=1 --only=PILOTSTEP > "$OUT/run_gates_pilotstep.txt" 2>&1; echo "RUNGATES | exit $? | $(grep 'GATE PILOTSTEP' "$OUT/run_gates_pilotstep.txt" | tail -1)" >> "$S"
show A 20000
git checkout -q bcf4fd1604 -- src/core/29_obstacles.js src/core/44_vprofile.js; build B; show B 20000; tracks 20000
git checkout -q HEAD -- src/core/29_obstacles.js src/core/44_vprofile.js; build A2; show A 60000
git checkout -q bcf4fd1604 -- src/core/29_obstacles.js src/core/44_vprofile.js; build B2; show B 60000; tracks 60000
git checkout -q HEAD -- src/core/29_obstacles.js src/core/44_vprofile.js
cd ..; git checkout -q -- flyDiy; echo "DONE stepcost-7" >> "$S"
