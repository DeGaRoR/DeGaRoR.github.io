#!/bin/bash
# REDS job camjit-1 (28 Dec): Game claude/game/camjit-1 e4c960656a (WS-794, the camera moving at a standstill): build, then four camjit runs, one process each. Node, counts not timings.
# Usage (repo root): bash ci/camjit-1/run.sh OUT
OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "camjit-1 HEAD $(git rev-parse HEAD)" > "$S"; echo "RUNNING camjit-1" >> "$S"; cd flyDiy || exit 2
st() { T0=$(date +%s); "$@"; E=$?; echo "$STEP | exit $E | $(( $(date +%s)-T0 )) s" >> "$S"; }
STEP=BUILD; st node tools/build.js > "$OUT/build.txt" 2>&1
STEP=HOME0; st node tools/camjit_check.js --root=. --out="$OUT/home0.json" --at=home > "$OUT/home0.txt" 2>&1
STEP=W20_0; st node tools/camjit_check.js --root=. --out="$OUT/w20_0.json" --at=w20 > "$OUT/w20_0.txt" 2>&1
STEP=HOME8; st node tools/camjit_check.js --root=. --out="$OUT/home8.json" --at=home --wind=8 > "$OUT/home8.txt" 2>&1
STEP=W20_8; st node tools/camjit_check.js --root=. --out="$OUT/w20_8.json" --at=w20 --wind=8 > "$OUT/w20_8.txt" 2>&1
git checkout -q -- . 2>/dev/null
sed -i "s/^RUNNING camjit-1/RAN camjit-1/" "$S"; echo "DONE camjit-1" >> "$S"
