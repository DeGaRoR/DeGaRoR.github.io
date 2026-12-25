#!/bin/bash
# [CLOUD] DEFORM deform-scar2h: DMGSCAR 2H probe on trial-4b c7f0187a23 and on the no-keel arm 906746f11d (the Cub's
# 2.5 m-out crash; also the Jodel's and the Cessna's), then the same on live master for comparison
if [ "$0" != "/tmp/scar2h_run.sh" ]; then cp "$0" /tmp/scar2h_run.sh; cp ci_tools/deform-scar2h/probe.js /tmp/scar2h_probe.js; exec bash /tmp/scar2h_run.sh; fi
R=$(pwd); O=$R/ci/deform-scar2h; mkdir -p $O; : > $O/steps.txt
for c in c7f0187a23 906746f11d origin/master; do
  git checkout -q -f $c || { echo "$c checkout FAILED" >> $O/steps.txt; continue; }
  n=$(echo $c | tr '/' '_'); (cd flyDiy && node tools/build.js > $O/build_$n.txt 2>&1)   # (no checkout after the build: it put the commit's stale built core back - run 1)
  cp /tmp/scar2h_probe.js flyDiy/tools/_scar2h_probe.js
  for k in cub jodel metal; do (cd flyDiy/tools && timeout 900 node _scar2h_probe.js $k fly25 > $O/p_${n}_$k.txt 2>&1); echo "$c $k $(grep RESULT $O/p_${n}_$k.txt) $(date +%T)" >> $O/steps.txt; done
  rm -f flyDiy/tools/_scar2h_probe.js
done
{ echo "DONE deform-scar2h"; cat $O/steps.txt; for f in $O/p_*.txt; do echo "== $(basename $f)"; grep -v "vmax log\|its track" $f | cut -c1-300; grep "its track" $f | cut -c1-1500; done; } > $O/summary.txt; cat $O/summary.txt
