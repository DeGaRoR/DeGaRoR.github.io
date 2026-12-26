#!/bin/bash
# [CLOUD] DEFORM deform-touch: touch.js (the peak probe, stamped: a touchdown from the settled pose at the log's speed and at
# rest, sinks 0.5-3 m/s) on SPAWN-GRACE -2 fb128901ea (this ref's parent) for the planes of the user's 26 Dec log: their
# own 172 (ci_tools/deform-touch/user172.json, the user's card of 26 Dec - user planes are not private), Rufus, the
# Cessna STOL, the DC-3, the Cherokee, the Minimax, the Jodel. Build once, no checkout
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
R=$(pwd); O=$R/ci/deform-touch; mkdir -p $O; : > $O/out.txt
cp ci_tools/deform-touch/touch.js /tmp/touch.js; cp ci_tools/deform-touch/user172.json /tmp/user172.json
echo "HEAD $(git rev-parse --short=10 HEAD)" >> $O/out.txt
rm -rf flyDiy/tools/.joincache
cd flyDiy && node tools/build.js > $O/build.txt 2>&1; echo "build rc $?" >> $O/out.txt
while read f V; do
  [ -f $f ] || { echo "MISSING $f" >> $O/out.txt; continue; }
  timeout 900 node /tmp/touch.js $f $V >> $O/out.txt 2>&1 || echo "  rc $? on $f" >> $O/out.txt
done <<LIST
/tmp/user172.json 25
builds/rufus_2026-10-18_certified.json 10
builds/cessna_stol_2026-12-07.json 20
builds/candidates/dc3_2026-10.json 30
builds/player/pa28_cherokee_2026-12-04.json 28
builds/player/minimax_2026-12-04.json 12
builds/jodel_2026-09-20_corrected.json 22
LIST
cd $R; { echo "DONE deform-touch"; cat $O/out.txt | cut -c1-300; } > $O/summary.txt; cat $O/summary.txt
