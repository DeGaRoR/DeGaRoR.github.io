#!/usr/bin/env bash
# ceilgrid-10 (* Engines · heat, 29 Dec 2026; WS-791). Node only, NOT timing. B = HEAD^ (CEIL-GRID 7c); HEAD adds ci/ only.
# The Petrel's path in 11e (ceilgrid-8/-9: 4.2 m/s at mk_sea, short of the beach from 35 m and from 20 m): mk_sea and SEA, the
# Petrel as 11e sets it (thr 0.33, from rest, 20 m off) and, for the shore, the float Cub (thr 0, 3 m/s, 20 m), 900 frames each.
#   bash ci/ceilgrid10/run.sh <outdir>   -> <outdir>/summary.txt ends in DONE
OUT=${1:-$PWD/ci/ceilgrid-10-out}; mkdir -p "$OUT"; S="$OUT/summary.txt"; : > "$S"
echo "B $(git rev-parse HEAD^) (CEIL-GRID 7c; HEAD $(git rev-parse --short HEAD) = + ci)" >> "$S"
( cd flyDiy && node tools/build.js > "$OUT/build.log" 2>&1 ); echo "build exit $?" >> "$S"
for c in "mk_sea candidates/superpetrel_V4_2.json 0.33 0 20" "SEA candidates/superpetrel_V4_2.json 0.33 0 20" "mk_sea pa18_floats_2026-10-23.json 0 3 20"; do
  set -- $c; L="$OUT/path_$1_$(basename $2 .json).log"
  timeout 600 node --max-old-space-size=4000 ci/ceilgrid10/path.js $c > "$L" 2>&1; echo "== $c: exit $?" >> "$S"
  cut -c1-330 "$L" >> "$S"
done
echo DONE >> "$S"
