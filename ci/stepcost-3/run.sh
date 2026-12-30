#!/bin/bash
# REDS job stepcost-3 (30 Dec, SMOOTH BRUTUS-5 row 6b): Pilot 209286cdd7 on TV2b = the crown index (STEPCOST-3) over the probe.
# A = the cure built; B = the same tree with the two core files of the cure put back to bcf4fd1604 (TV2b's), rebuilt.
# Each: GATE PILOTSTEP --show at 20000 and 60000 trees a km2. The TRACKS must match A vs B (the same flight to the bit);
# the slowest steps say what the cure bought. Then the gate through run_gates --jobs=1 on A.
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "stepcost-3 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
cd flyDiy
for f in tools/_pilotstep_check.js src/core/29_obstacles.js src/core/44_vprofile.js; do node --check $f >> "$S" 2>&1; echo "CHECK $f | exit $?" >> "$S"; done
leg() { local L="$1"; rm -rf tools/.joincache; node tools/build.js > "$OUT/build_$L.log" 2>&1; echo "BUILD $L | exit $?" >> "$S"
  for F in 20000 60000; do timeout 1800 node tools/_pilotstep_check.js --show --fill=$F > "$OUT/show_${L}_$F.txt" 2>&1
    echo "SHOW $L $F | exit $? | $(grep '^GATE' "$OUT/show_${L}_$F.txt")" >> "$S"; grep -E "steps, track|slowest|most questions" "$OUT/show_${L}_$F.txt" | sed "s/^/  $L $F /" | cut -c1-260 >> "$S"; done; }
leg A
git checkout -q bcf4fd1604 -- src/core/29_obstacles.js src/core/44_vprofile.js
leg B
git checkout -q HEAD -- src/core/29_obstacles.js src/core/44_vprofile.js
for F in 20000 60000; do a=$(grep -o "steps, track [0-9a-f]*" "$OUT/show_A_$F.txt" | tr '\n' ' '); b=$(grep -o "steps, track [0-9a-f]*" "$OUT/show_B_$F.txt" | tr '\n' ' ');
  [ -n "$a" ] && [ "$a" = "$b" ] && echo "TRACKS $F | SAME | $a" >> "$S" || echo "TRACKS $F | DIFFER | A $a | B $b" >> "$S"; done
rm -rf tools/.joincache; node tools/build.js > "$OUT/build_A2.log" 2>&1; echo "BUILD A2 | exit $?" >> "$S"
timeout 1800 node tools/run_gates.js --jobs=1 --only=PILOTSTEP > "$OUT/run_gates_pilotstep.txt" 2>&1; echo "RUNGATES | exit $? | $(grep 'GATE PILOTSTEP' "$OUT/run_gates_pilotstep.txt" | tail -1)" >> "$S"
cd ..; git checkout -q -- flyDiy; echo "DONE stepcost-3" >> "$S"
