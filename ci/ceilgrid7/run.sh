#!/usr/bin/env bash
# ceilgrid-7 (* Engines · heat, 29 Dec 2026; WS-791). Node only, NOT timing. B = engines-ceilgrid 2a047ec6ea (HEAD^; HEAD adds ci/ only).
# Where GATE GROUNDCEIL row 11e hangs (ceilgrid-6: nothing printed in 11e for 8300 s): each 11e leg in its own node under
# timeout 600, three ways - CEIL-GRID on, FLYDIY_CEILGRID=0, FLYDIY_EXACT_GROUND=1 - a line every 25 frames (diag.js).
#   bash ci/ceilgrid7/run.sh <outdir>   -> <outdir>/summary.txt ends in DONE
OUT=${1:-$PWD/ci/ceilgrid-7-out}; mkdir -p "$OUT"; S="$OUT/summary.txt"; : > "$S"
echo "B $(git rev-parse HEAD^) (engines-ceilgrid; HEAD $(git rev-parse --short HEAD) = + ci)" >> "$S"
( cd flyDiy && node tools/build.js > "$OUT/build.log" 2>&1 ); echo "build exit $?" >> "$S"
for mode in cg nocg exact; do
  for leg in 0 1 2 3; do
    L="$OUT/leg${leg}_${mode}.log"; t=$(date +%s)
    case $mode in
      cg)    timeout 600 node --max-old-space-size=4000 ci/ceilgrid7/diag.js $leg $mode > "$L" 2>&1 ;;
      nocg)  FLYDIY_CEILGRID=0 timeout 600 node --max-old-space-size=4000 ci/ceilgrid7/diag.js $leg $mode > "$L" 2>&1 ;;
      exact) FLYDIY_EXACT_GROUND=1 timeout 600 node --max-old-space-size=4000 ci/ceilgrid7/diag.js $leg $mode > "$L" 2>&1 ;;
    esac
    RC=$?
    echo "leg $leg $mode: exit $RC, $(( $(date +%s) - t )) s | $(grep -E '^leg |^shore ' "$L" | tr '\n' ' ' | cut -c1-160)" >> "$S"
    grep -E '^END|Error|^f ' "$L" | tail -4 | cut -c1-260 | sed 's/^/    /' >> "$S"
  done
done
echo DONE >> "$S"
