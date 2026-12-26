#!/usr/bin/env bash
# ENGINE-MIX E4-1 re-run of GATE ENGMIX only (* Engines - heat). bash ci/engmix2/run.sh <abs out dir>
set -u
OUT="${1:?out dir}"; mkdir -p "$OUT"
ROOT="$(git rev-parse --show-toplevel)"
cd "$ROOT/flyDiy" && node tools/build.js > "$OUT/build.log" 2>&1; echo "build exit $?" | tee "$OUT/summary.txt"
node tools/_engmix_check.js > "$OUT/engmix.log" 2>&1; echo "engmix exit $?" | tee -a "$OUT/summary.txt"
tail -1 "$OUT/engmix.log" | tee -a "$OUT/summary.txt"
echo DONE | tee -a "$OUT/summary.txt"
