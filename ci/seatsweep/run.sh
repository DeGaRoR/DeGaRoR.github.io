#!/bin/bash
# REDS job seatsweep (28 Dec): World's world/seatsweep 08a645797f = seatcull-1 + tools/perf/seat_sweep.js. A READING, not a gate.
# Usage: bash ci/seatsweep/run.sh <i> OUT   (i = shard 1..4 of 4). Builds, then the sweep's shard; writes OUT/summary.txt.
I="$1"; OUT="$2"; [ -n "$I" ] && [ -n "$OUT" ] || { echo "usage: run.sh <shard 1-4> OUT"; exit 2; }
mkdir -p "$OUT"; ROOT="$(git rev-parse --show-toplevel)"; cd "$ROOT/flyDiy" || exit 2
echo "seatsweep-$I HEAD $(git rev-parse HEAD)" > "$OUT/summary.txt"; echo "RUNNING seatsweep-$I" >> "$OUT/summary.txt"
node tools/build.js > "$OUT/build.txt" 2>&1; B=$?; echo "BUILD | exit $B" >> "$OUT/summary.txt"; [ $B -eq 0 ] || { echo "FAIL seatsweep-$I (build)" >> "$OUT/summary.txt"; exit 1; }
T0=$(date +%s); node tools/perf/seat_sweep.js --shard "$I"/4 --jobs 2 --out "$OUT/seatsweep-$I.json" > "$OUT/sweep.log" 2>&1; E=$?; T=$(( $(date +%s) - T0 ))
echo "SWEEP | exit $E | $T s" >> "$OUT/summary.txt"; grep -E "^SWEEP SUMMARY" "$OUT/sweep.log" >> "$OUT/summary.txt" || echo "NO SWEEP SUMMARY line" >> "$OUT/summary.txt"
echo "ROW lines: $(grep -c '^ROW' "$OUT/sweep.log")" >> "$OUT/summary.txt"
sed -i 's/^RUNNING seatsweep/RAN seatsweep/' "$OUT/summary.txt"; echo "DONE seatsweep-$I (a reading: exit $E)" >> "$OUT/summary.txt"; exit 0
