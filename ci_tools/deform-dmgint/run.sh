#!/bin/bash
# [CLOUD] DEFORM deform-dmgint (A0 + REDS 25 Dec): GATE DMGINTEGRITY green on trial-1, red on trial-3 - bisect over Deform's
# own chain between them (the physics maps 4117ae1b5b .. the canopy clamp 437c381bcc): per point checkout -f, HEAD checked,
# build, the gate; its verdict and its failing rows
# (the checkouts remove this file from the tree: run from a copy outside it)
if [ "$0" != "/tmp/dmgint_run.sh" ]; then cp "$0" /tmp/dmgint_run.sh; exec bash /tmp/dmgint_run.sh; fi
R=$(pwd); O=$R/ci/deform-dmgint; mkdir -p $O; : > $O/steps.txt
for c in 4117ae1b5b f06b365286 9b66214209 e897ad086f 62e82484c1 437c381bcc; do
  git checkout -q -f $c || { echo "$c checkout FAILED" >> $O/steps.txt; continue; }
  h=$(git rev-parse --short=10 HEAD); [ "${h:0:10}" = "${c:0:10}" ] || { echo "$c HEAD is $h, skipped" >> $O/steps.txt; continue; }
  (cd flyDiy && node tools/build.js > $O/build_$c.txt 2>&1; git checkout -q -f $c; timeout 900 node tools/_dmg_integrity_check.js > $O/gate_$c.txt 2>&1)
  echo "$c $(git log -1 --format=%s $c | cut -c1-70) :: $(grep -h '^GATE DMGINTEGRITY' $O/gate_$c.txt) :: $(grep -c 'FAIL' $O/gate_$c.txt) FAIL lines $(date +%T)" >> $O/steps.txt
done
{ echo "DONE deform-dmgint"; cat $O/steps.txt; for f in $O/gate_*.txt; do echo "== $f"; grep "FAIL" $f | cut -c1-260 | head -8; done; } > $O/summary.txt; cat $O/summary.txt
