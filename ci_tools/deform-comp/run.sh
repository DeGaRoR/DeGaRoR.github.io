#!/bin/bash
# [CLOUD] DEFORM deform-comp (A0 25 Dec, the composite table): every composite plane on the list on the certified bench,
# first break vs its own ultimate, on live master, on M1 7b8044a5ba (trial-4b + maps) and on M1 without the composite
# shear change (086182c8ef2bba8d0c7cee327dc1366e32c47c6b) - which tree makes the gap. checkout -f, then build, NEVER a checkout after the build
if [ "$0" != "/tmp/comp_run.sh" ]; then cp "$0" /tmp/comp_run.sh; cp ci_tools/deform-comp/probe.js /tmp/comp_probe.js; exec bash /tmp/comp_run.sh; fi
R=$(pwd); O=$R/ci/deform-comp; mkdir -p $O; : > $O/steps.txt
for c in origin/master 7b8044a5ba 086182c8ef2bba8d0c7cee327dc1366e32c47c6b; do
  git checkout -q -f $c || { echo "$c checkout FAILED" >> $O/steps.txt; continue; }
  n=$(echo $c | tr '/' '_' | cut -c1-14); echo "$c HEAD $(git rev-parse --short HEAD)" >> $O/steps.txt
  (cd flyDiy && node tools/build.js > $O/build_$n.txt 2>&1; echo "build rc $?" >> $O/steps.txt; PROBE_ROOT=$R/flyDiy F=tools/fixtures/test_copies/superpetrel_V4_1.json; [ -f $F ] || F=; node /tmp/comp_probe.js "$F" > $O/probe_$n.txt 2> $O/err_$n.txt; echo "probe rc $? $(date +%T)" >> $O/steps.txt)
done
{ echo "DONE deform-comp"; cat $O/steps.txt; for f in $O/probe_*.txt; do echo "== $(basename $f)"; cat $f | cut -c1-260; done; } > $O/summary.txt; cat $O/summary.txt
