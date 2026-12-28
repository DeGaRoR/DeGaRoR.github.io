#!/usr/bin/env bash
# wearmemo-1 (* Engines · heat, 28 Dec 2026; WS-768). A TIMING JOB (a worker alone), node only, ~10 min. The tree = master 4d5ce1961a
# (HEAD^; HEAD adds ci/ only): no code change - the opt-in ?terrainwearmemo=1 against the default, standing at w8, w20, w1, HOME, w15 + every weather strip; standing, standing soft, rolling soft.
#   bash ci/wearmemo/run.sh <outdir>   -> <outdir>/summary.txt ends in DONE
OUT=${1:-$PWD/ci/wearmemo-out}; mkdir -p "$OUT"; S="$OUT/summary.txt"; : > "$S"
echo "tree $(git rev-parse HEAD^) (master; HEAD $(git rev-parse --short HEAD) = + ci)" >> "$S"
(cd flyDiy && node tools/build.js > "$OUT/build.log" 2>&1); echo "build exit $?" >> "$S"
for rep in 1 2; do
  FLYDIY_GROUND_RASTER=1 timeout 1800 node --max-old-space-size=4000 ci/wearmemo/wm.js "$PWD/flyDiy" "$OUT/wm$rep.json" > "$OUT/wm$rep.log" 2>&1
  echo "== rep $rep (exit $?)" >> "$S"; cut -c1-400 "$OUT/wm$rep.log" >> "$S"
done
echo DONE >> "$S"
