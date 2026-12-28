#!/bin/bash
# Game job camjit-2 (28 Dec, WS-794, placed by * A0 REDS): the f32 wobble (res32) in flight and at idle, home + the far strip(s). Node, counts not timings.
# Usage (repo root): bash ci/camjit-2/run.sh OUT
OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "camjit-2 HEAD $(git rev-parse HEAD)" > "$S"; echo "RUNNING camjit-2" >> "$S"; cd flyDiy || exit 2; R="$PWD"
st() { T0=$(date +%s); "$@"; E=$?; echo "$STEP | exit $E | $(( $(date +%s)-T0 )) s" >> "$S"; }
STEP=CHECK; st node --check tools/camjit_check.js > "$OUT/check.txt" 2>&1
STEP=BUILD; st node tools/build.js > "$OUT/build.txt" 2>&1
C172=builds/cessna172r_2026-12-26.json
for AT in home w7; do
  STEP=FLY_$AT;    st node tools/camjit_check.js --root="$R" --out="$OUT/fly_$AT.json" --at=$AT --fly=1 --n=1800 > "$OUT/fly_$AT.txt" 2>&1
  STEP=C172_$AT;   st node tools/camjit_check.js --root="$R" --out="$OUT/c172_$AT.json" --at=$AT --build=$C172 > "$OUT/c172_$AT.txt" 2>&1
done
git checkout -q -- . 2>/dev/null
sed -i "s/^RUNNING camjit-2/RAN camjit-2/" "$S"; echo "DONE camjit-2" >> "$S"
