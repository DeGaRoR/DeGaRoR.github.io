#!/bin/bash
# REDS job plateau-probe-2 (28 Dec): Pilot 44f0757bd9 (live master 4d5 + _plateau_probe), the C172 departure from w15 in the page, RETRO x6 dials. No build (master committed built files).
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "plateau-probe-2 HEAD $(git rev-parse HEAD)" > "$S"; echo "RUNNING plateau-probe-2" >> "$S"
cd flyDiy; SOFT=""; [ -n "$PLATEAU_SOFT" ] && SOFT="--soft"
bash tools/_plateau_probe_run.sh "$OUT" $SOFT > "$OUT/run.log" 2>&1; echo "PROBE | exit $? $SOFT" >> "$S"; ls "$OUT" >> "$S"
cd ..; git checkout -q -- flyDiy; sed -i "s/^RUNNING plateau-probe-2/RAN plateau-probe-2/" "$S"; echo "DONE plateau-probe-2" >> "$S"
