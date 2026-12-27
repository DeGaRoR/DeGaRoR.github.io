#!/bin/bash
# [CLOUD] DEFORM deform-upper (A0 27 Dec): MOUNT-2's honest upper row - the Twin Otter and the Baron, certificate stamped,
# the wing into a trunk (at the engine's station, at 0.75 semi) and a 40 deg cartwheel, 45 and 60 m/s: does the engine's
# mount go, before or after the wing? On MOUNT-2 (this ref's parent 67a7e17a81) and on master's rule (5297af921a's
# 61_gen_frame laid over, rebuilt). Node only, ~15 min.
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
R=$(pwd); O=$R/ci/deform-upper; mkdir -p $O; : > $O/steps.txt
echo "HEAD $(git rev-parse --short=10 HEAD) parent $(git rev-parse --short=10 HEAD~1)" >> $O/steps.txt
P=$R/ci_tools/deform-upper/upper.js; CARDS="builds/player/twin_otter_v2_2026-12-24.json builds/player/baron_2026-12-20.json"
rm -rf flyDiy/tools/.joincache
cd flyDiy && node tools/build.js > $O/build.txt 2>&1; echo "build rc $? $(date +%T)" >> $O/steps.txt
node $P $CARDS > $O/cure.txt 2>&1; echo "  MOUNT-2 probe rc $? $(date +%T)" >> $O/steps.txt
git -C $R show 5297af921a:flyDiy/src/core/61_gen_frame.js > src/core/61_gen_frame.js
rm -rf tools/.joincache; node tools/build.js > $O/build_base.txt 2>&1; echo "base build rc $? $(date +%T)" >> $O/steps.txt
node $P $CARDS > $O/base.txt 2>&1; echo "  master's rule probe rc $? $(date +%T)" >> $O/steps.txt
git -C $R checkout -- flyDiy/src/core/61_gen_frame.js
cd $R; { echo "DONE deform-upper"; cat $O/steps.txt; echo "== MOUNT-2"; cut -c1-400 $O/cure.txt; echo "== master's rule"; cut -c1-400 $O/base.txt; } > $O/summary.txt; cat $O/summary.txt
