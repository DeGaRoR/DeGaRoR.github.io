#!/bin/bash
# [CLOUD] DEFORM deform-specs-rc: eqv2's planes' game specs (_load_build.js, the page's own load chain) on the release candidate 933949d592,
# for Housekeeping's remote_calc port of eqv2 (A0 28 Dec: rc-2 against the RC, page against page on the 1060; plane_lists.json and cessna172r_2026-12-26.json moved since 2447). Builds the core first (_load_build.js
# reads the committed core, fresh), dumps, puts the tree back. Exits non-zero (FAIL) when the dump fails or a plane has no spec.
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
R=$(pwd); O=$R/ci/deform-specs-rc; mkdir -p $O; : > $O/steps.txt
echo "HEAD $(git rev-parse --short=10 HEAD) parent $(git rev-parse --short=10 HEAD~1)" >> $O/steps.txt
cd flyDiy; rm -rf tools/.joincache; node tools/build.js > $O/build.txt 2>&1; echo "build rc $? $(date +%T)" >> $O/steps.txt
node $R/ci_tools/deform-ws681a/dump_specs88.js tools $O/specs_rc.json > $O/dump.txt 2>&1; RCD=$?; echo "dump rc $RCD $(date +%T) $(tail -1 $O/dump.txt)" >> $O/steps.txt
[ $RCD = 0 ] && [ -s $O/specs_rc.json ] && ST=DONE || ST=FAIL
echo "specs_rc.json sha256 $(sha256sum $O/specs_rc.json 2>/dev/null | cut -c1-16)" >> $O/steps.txt
cd $R; git checkout -q -- flyDiy; { echo "$ST deform-specs-rc"; cat $O/steps.txt; tail -20 $O/dump.txt; } > $O/summary.txt; cat $O/summary.txt; [ $ST = DONE ]
