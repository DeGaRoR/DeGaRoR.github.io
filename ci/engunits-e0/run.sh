#!/usr/bin/env bash
# ENGUNITS E0: the engine tree and the unit's panel in the page, from the repo root: bash ci/engunits-e0/run.sh <out dir>
OUT=${1:?out dir}; mkdir -p "$OUT"; C=ci/engunits-e0
cp flyDiy/tools/fixtures/test_copies/build_v10_engcfg_pushpull_2026-10-22.json "$OUT/e0_pushpull.json"
cp flyDiy/tools/fixtures/test_copies/build_v10_engcfg_four_2026-10-22.json "$OUT/e0_four.json"
node flyDiy/tools/plane_shot.js --page dev.html --build "$OUT/e0_pushpull.json,$OUT/e0_four.json" --out "$OUT/ui" --query profile=desktop --keep-ui --probe $C/tree.js --views s > "$OUT/ui.log" 2>&1
echo "ui exit $?" >> "$OUT/ui.log"
