#!/usr/bin/env bash
# ENGUNITS E0, the panel follows the engines: three planes loaded one after the other in one page. bash ci/engunits-e0/run.sh <out dir>
OUT=${1:?out dir}; mkdir -p "$OUT"; C=ci/engunits-e0; F=flyDiy/tools/fixtures/test_copies; B=
for k in pushpull trimotor four; do cp $F/build_v10_engcfg_${k}_2026-10-22.json "$OUT/e0_$k.json"; B="$B${B:+,}$OUT/e0_$k.json"; done
node flyDiy/tools/plane_shot.js --page dev.html --build "$B" --out "$OUT/ui" --query profile=desktop --keep-ui --probe $C/tree.js --views s > "$OUT/ui.log" 2>&1
echo "ui exit $?" >> "$OUT/ui.log"
