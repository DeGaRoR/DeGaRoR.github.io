#!/bin/bash
# run.sh (FORK-COCKPIT 24 Dec, job claude/job-skincensus-1): the 6 census pages, one after another, one node process at a time.
# bash flyDiy/tools/perf/skincensus/run.sh [outdir]   (outdir relative to flyDiy/, default tools/perf/skincensus/out)
cd "$(dirname "$0")/../../.." || exit 1
O=${1:-tools/perf/skincensus/out}; mkdir -p "$O"
for B in builds/twin_v2_bench.json builds/cessna172r_2026-11-08.json builds/cub_2026-09-20_corrected.json; do
  for G in gfx_retro_R gfx_A_medium; do
    k=$(basename "$B" .json)_$G
    echo "$(date +%T) start $k" >> "$O/summary.txt"
    timeout 2400 node --max-old-space-size=6144 tools/perf/skincensus/skincensus.js --build="$B" --gfx="tools/perf/skincensus/$G.json" --out="$O/$k.json" > "$O/$k.log" 2>&1; rc=$?
    echo "$(date +%T) $k rc=$rc $(grep SKINCENSUS "$O/$k.log" | cut -c1-600)" >> "$O/summary.txt"
  done
done
echo "$(date +%T) done" >> "$O/summary.txt"
