#!/bin/bash
# REDS job stepcost-8 (30 Dec, SMOOTH BRUTUS-5 row 6b, WS-858): THE PAGE'S OWN LOAD (A0: "how many trunks and sets the page sends the
# worker by the crosswind turn ... make one run with that number"). The fill at its ceiling (render_world: 12 544 grid points a 1024 m
# chunk, so ~12000 trees a km2 at most, base + fill, within HIT_ON 1200 m) + the woodland's ONE whole-island set (--wood), + the rocks.
# A = the cure (and the gate's limits), B = TV2b's two core files: the slowest steps side by side, the TRACKS compared.
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "stepcost-8 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
cd flyDiy
node --check tools/_pilotstep_check.js >> "$S" 2>&1; echo "CHECK | exit $?" >> "$S"
build() { rm -rf tools/.joincache; node tools/build.js > "$OUT/build_$1.log" 2>&1; echo "BUILD $1 | exit $?" >> "$S"; }
show() { local L="$1"; timeout 1800 node tools/_pilotstep_check.js --show --fill=12000 --wood > "$OUT/show_$L.txt" 2>&1
  echo "SHOW $L 12000+wood | exit $? | $(grep '^GATE' "$OUT/show_$L.txt")" >> "$S"
  grep -E "steps, track|first air|slowest|most questions|most trunks|  (ok  |FAIL) |      phase .*(CROSSWIND|DOWNWIND|BASE|FINAL|ENROUTE)" "$OUT/show_$L.txt" | sed "s/^/  $L /" | cut -c1-330 >> "$S"; }
build A; show A
git checkout -q bcf4fd1604 -- src/core/29_obstacles.js src/core/44_vprofile.js; build B; show B
a=$(grep -o "steps, track [0-9a-f]*" "$OUT/show_A.txt" | tr '\n' ' '); b=$(grep -o "steps, track [0-9a-f]*" "$OUT/show_B.txt" | tr '\n' ' ')
[ -n "$a" ] && [ "$a" = "$b" ] && echo "TRACKS 12000+wood | SAME | $a" >> "$S" || echo "TRACKS 12000+wood | DIFFER | A $a | B $b" >> "$S"
git checkout -q HEAD -- src/core/29_obstacles.js src/core/44_vprofile.js
cd ..; git checkout -q -- flyDiy; echo "DONE stepcost-8" >> "$S"
