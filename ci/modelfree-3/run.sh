#!/bin/bash
# DATA job modelfree-3 (28 Dec, Garage-phone; WS-813/814, A0): read only, never merged. GATE MODELFREE --detail on ONE route,
# C172 > DC-3 > Cub: each held plane's .parent chain, the paths from window globals that reach it, then a heap-snapshot path
# (now capped 15 min, progress logged, a dead Chrome named, Chrome's last words kept). modelfree-2: every route stopped at the snapshot.
# Usage (repo root): bash ci/modelfree-3/run.sh OUT     Chromium, software GL, 8 GB node heap
OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "modelfree-3 HEAD $(git rev-parse HEAD)" > "$S"; echo "RUNNING modelfree-3" >> "$S"
node --check flyDiy/tools/_modelfree_check.js > "$OUT/check.txt" 2>&1; E=$?; echo "CHECK | exit $E" >> "$S"; [ $E -eq 0 ] || { echo "DONE modelfree-3 (syntax)" >> "$S"; exit 1; }
T0=$(date +%s); timeout 4200 node --max-old-space-size=8192 flyDiy/tools/_modelfree_check.js --detail --cap=3900 --route=172,dc-?3,cub > "$OUT/route_B.txt" 2>&1; E=$?
echo "ROUTE B | exit $E | $(( $(date +%s)-T0 )) s | $(grep -E '^GATE' "$OUT/route_B.txt" | tail -1)" >> "$S"
sed -i 's/^RUNNING modelfree-3/RAN modelfree-3/' "$S"; echo "DONE modelfree-3" >> "$S"
