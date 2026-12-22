#!/bin/bash
# REDS (never to land): POD with the old stepping forced AND PHYSICS_V put back to 10 (built here, never committed): does
# it give the base's certificate bytes? If so, POD's cert moves are AEROSTEP's (the stepping + its version stamp) alone.
# Usage (repo root): OUT=ci/<id> bash ci/reds-hp3/podpv.sh
OUT=${OUT:-ci/reds-podpv}; mkdir -p "$OUT"; R=$(pwd)
sed -i 's/^const PHYSICS_V = 11;/const PHYSICS_V = 10;/' flyDiy/src/core/60_gen_spec.js; grep -n "^const PHYSICS_V" flyDiy/src/core/60_gen_spec.js >> "$OUT/run.log"
BUILD=1 KS=1 G=POD NOCAP=1 OUT=$OUT bash ci/reds-hp3/run3.sh
grep -E "FAIL|ok .*no pod" "$OUT/k1.log" | cut -c1-300 >> "$OUT/run.log"
git checkout -q -- flyDiy; echo "PODPV END $(date -u +%T)" >> "$OUT/run.log"
