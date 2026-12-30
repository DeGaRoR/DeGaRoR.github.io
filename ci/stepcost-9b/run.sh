#!/bin/bash
# REDS job stepcost-9b (30 Dec, WS-858, on STEPCOST-4j: the plan re-timed x9 for the A/B, LOW PRIORITY - the held ready's next cut, not Brutus-5): the A/B the -7 / -8 B legs lost to the
# gate's own throw on a core without VPROFILE.stats (fixed in STEPCOST-4h). A = the cure, B = TV2b's two core files; the TRACKS of the
# three flights compared (w14 from the line-up) at 20000 trees a km2 and at the page's own load (12000 + the woodland's set).
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "stepcost-9b HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
cd flyDiy
node --check tools/_pilotstep_check.js >> "$S" 2>&1; echo "CHECK | exit $?" >> "$S"
build() { rm -rf tools/.joincache; node tools/build.js > "$OUT/build_$1.log" 2>&1; echo "BUILD $1 | exit $?" >> "$S"; }
show() { local L="$1" T="$2"; shift 2; timeout 1800 node tools/_pilotstep_check.js --show "$@" > "$OUT/show_${L}_$T.txt" 2>&1
  echo "SHOW $L $T | exit $? | $(grep '^GATE' "$OUT/show_${L}_$T.txt")" >> "$S"
  grep -E "steps, track|first air|slowest|most trunks|re-timed|FAIL the check" "$OUT/show_${L}_$T.txt" | sed "s/^/  $L $T /" | cut -c1-300 >> "$S"; }
tracks() { local T="$1"; a=$(grep -o "steps, track [0-9a-f]*" "$OUT/show_A_$T.txt" | tr '\n' ' '); b=$(grep -o "steps, track [0-9a-f]*" "$OUT/show_B_$T.txt" | tr '\n' ' ')
  [ -n "$a" ] && [ "$a" = "$b" ] && echo "TRACKS $T | SAME | $a" >> "$S" || echo "TRACKS $T | DIFFER | A $a | B $b" >> "$S"; }
build A; show A 20000 --fill=20000; show A page --fill=12000 --wood
git checkout -q bcf4fd1604 -- src/core/29_obstacles.js src/core/44_vprofile.js; build B; show B 20000 --fill=20000; show B page --fill=12000 --wood
tracks 20000; tracks page
git checkout -q HEAD -- src/core/29_obstacles.js src/core/44_vprofile.js
cd ..; git checkout -q -- flyDiy; echo "DONE stepcost-9b" >> "$S"
