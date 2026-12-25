#!/bin/bash
# (scar2h3: the cure 817d169052, keel strip on body nodes, against its base 4b-2b - is the Cub's never-resting node 45 the straddling keel strip?)
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
# [CLOUD] DEFORM deform-scar2h3: DMGSCAR 2H probe on trial-4b c7f0187a23 and on the no-keel arm 906746f11d (the Cub's
# 2.5 m-out crash; also the Jodel's and the Cessna's), then the same on live master for comparison
if [ "$0" != "/tmp/scar2h3_run.sh" ]; then cp "$0" /tmp/scar2h3_run.sh; cp ci_tools/deform-scar2h3/probe.js /tmp/scar2h3_probe.js; exec bash /tmp/scar2h3_run.sh; fi
R=$(pwd); O=$R/ci/deform-scar2h3; mkdir -p $O; : > $O/steps.txt
for c in 817d1690526f5a9fc5397660a8cdfffed333dec8 9e64b7af1940a2feee767913483556e6fb1428d2; do
  git checkout -q -f $c || { echo "$c checkout FAILED" >> $O/steps.txt; continue; }
  n=$(echo $c | tr '/' '_'); (cd flyDiy && node tools/build.js > $O/build_$n.txt 2>&1)   # (no checkout after the build: it put the commit's stale built core back - run 1)
  cp /tmp/scar2h3_probe.js flyDiy/tools/_scar2h_probe.js
  for k in cub jodel metal; do (cd flyDiy/tools && timeout 900 node _scar2h_probe.js $k fly25 > $O/p_${n}_$k.txt 2>&1); echo "$c $k $(grep RESULT $O/p_${n}_$k.txt) $(date +%T)" >> $O/steps.txt; done
  rm -f flyDiy/tools/_scar2h_probe.js
done
{ echo "DONE deform-scar2h3"; cat $O/steps.txt; for f in $O/p_*.txt; do echo "== $(basename $f)"; grep -v "vmax log\|its track" $f | cut -c1-300; grep "its track" $f | cut -c1-1500; done; } > $O/summary.txt; cat $O/summary.txt
