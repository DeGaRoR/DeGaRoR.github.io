#!/bin/bash
# Game job worldorigin-1 (28 Dec, WS-794, placed by * A0 REDS): the CENSUS of GATE WORLDORIGIN before it is registered - its
# three shards, one process each; shard 0 is expected to FAIL (EXCEPT empty) and print the list that fills it. Node only.
# Usage (repo root): bash ci/worldorigin-1/run.sh OUT
OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "worldorigin-1 HEAD $(git rev-parse HEAD)" > "$S"; echo "RUNNING worldorigin-1" >> "$S"; cd flyDiy || exit 2; R="$PWD"
st() { T0=$(date +%s); "$@"; E=$?; echo "$STEP | exit $E | $(( $(date +%s)-T0 )) s" >> "$S"; }
STEP=CHECK; st bash -c 'node --check tools/camjit_check.js && node --check tools/_worldorigin_check.js' > "$OUT/check.txt" 2>&1
STEP=BUILD; st node tools/build.js > "$OUT/build.txt" 2>&1
for I in 0 1 2; do STEP=SHARD$I; st node tools/_worldorigin_check.js --root="$R" --shard=$I/3 > "$OUT/shard$I.txt" 2>&1; done
git checkout -q -- . 2>/dev/null
sed -i "s/^RUNNING worldorigin-1/RAN worldorigin-1/" "$S"; echo "DONE worldorigin-1" >> "$S"
