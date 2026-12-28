#!/bin/bash
# DATA job modelfree-2 (28 Dec, Garage-phone; WS-813/814, A0): read only, never merged. GATE MODELFREE with --detail on three routes:
#   A the gate's own (Cub, C172, Super Petrel LS: the launch card now answered)   B C172, DC-3, Cub   C DC-3, C172, Cub
# Each: what holds each held plane (heap-snapshot path) and what it keeps (MB in the page, MB still uploaded = video memory).
# Usage (repo root): bash ci/modelfree-2/run.sh OUT     Chromium, software GL, one route at a time (the snapshots are big: 8 GB heap)
OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "modelfree-2 HEAD $(git rev-parse HEAD)" > "$S"; echo "RUNNING modelfree-2" >> "$S"
node --check flyDiy/tools/_modelfree_check.js > "$OUT/check.txt" 2>&1; E=$?; echo "CHECK | exit $E" >> "$S"; [ $E -eq 0 ] || { echo "DONE modelfree-2 (syntax)" >> "$S"; exit 1; }
for leg in "A:" "B:--route=172,dc-?3,cub" "C:--route=dc-?3,172,cub"; do n=${leg%%:*}; a=${leg#*:}
  T0=$(date +%s); timeout 3000 node --max-old-space-size=8192 flyDiy/tools/_modelfree_check.js --detail --cap=2700 $a > "$OUT/route_$n.txt" 2>&1; E=$?
  echo "ROUTE $n $a | exit $E | $(( $(date +%s)-T0 )) s | $(grep -E '^GATE' "$OUT/route_$n.txt" | tail -1)" >> "$S"; done
sed -i 's/^RUNNING modelfree-2/RAN modelfree-2/' "$S"; echo "DONE modelfree-2" >> "$S"
