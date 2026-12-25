#!/bin/bash
# [CLOUD] DEFORM deform-trim (A0 25 Dec): the Camel three ways + the six heaviest trimmed, 4 at a time
R=$(pwd); T=$R/ci_tools/deform-trim; O=$R/ci/deform-trim; mkdir -p $O
cd flyDiy && node tools/build.js > $O/build.txt 2>&1 || { echo "FAIL build" > $O/summary.txt; exit 1; }
C=builds/candidates/camel_2026-10.json
{ echo "$C fresh -"; echo "$C fromold $T/camel_old.json"; echo "$C trim $T/camel_heavy.json"
  for f in builds/candidates/pc6_drafting_2026-11-11.json builds/candidates/dc3_2026-10.json builds/player/spitfire_wip_2026-12-04.json \
    builds/player/beaver_2026-12-04.json builds/player/garage_touring_prototype_2026-12-04.json builds/cessna172r_2026-11-08.json; do echo "$f trim $f"; done
} | xargs -P 4 -L 1 bash -c 'b=$(basename $0 .json)_$1; fr=""; [ "$2" != "-" ] && fr="--from=$2"; timeout 14000 node '$T'/trim.js $0 --mode=$1 $fr --out='$O'/$b.json > '$O'/$b.txt 2>&1; echo "$b rc $?" >> '$O'/table.txt'
{ echo "DONE deform-trim"; cat $O/table.txt; grep -h "^RESULT" $O/*.txt; } > $O/summary.txt
