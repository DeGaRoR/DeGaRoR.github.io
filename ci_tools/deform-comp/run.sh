#!/bin/bash
# [CLOUD] DEFORM deform-comp-4: the composite table on LIVE master 00457e2f31 alone (-3 gave ERR there: no genSizeMapSet on master,
# now guarded). checkout -f, then build, NEVER a checkout after the build
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
if [ "$0" != "/tmp/comp_run.sh" ]; then cp "$0" /tmp/comp_run.sh; cp ci_tools/deform-comp/probe.js /tmp/comp_probe.js; exec bash /tmp/comp_run.sh; fi
R=$(pwd); O=$R/ci/deform-comp; mkdir -p $O; : > $O/steps.txt
for c in 00457e2f319d5690143eb84f28a4b85997a1b7a4; do
  git checkout -q -f $c || { echo "$c checkout FAILED" >> $O/steps.txt; continue; }
  n=$(echo $c | tr '/' '_' | cut -c1-14); echo "$c HEAD $(git rev-parse --short HEAD)" >> $O/steps.txt
  (cd flyDiy && node tools/build.js > $O/build_$n.txt 2>&1; echo "build rc $?" >> $O/steps.txt; export PROBE_ROOT=$R/flyDiy; F=tools/fixtures/test_copies/superpetrel_V4_1.json; [ -f $F ] || F=; node /tmp/comp_probe.js "$F" > $O/probe_$n.txt 2> $O/err_$n.txt; echo "probe rc $? $(date +%T)" >> $O/steps.txt)
done
{ echo "DONE deform-comp"; cat $O/steps.txt; for f in $O/probe_*.txt; do echo "== $(basename $f)"; cat $f | cut -c1-260; done; } > $O/summary.txt; cat $O/summary.txt
