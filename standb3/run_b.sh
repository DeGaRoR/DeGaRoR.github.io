#!/bin/bash
# (REDS split b of 3 of deform-standb3 a5aa78e851, A0 26 Dec: points 7-12 of 17; run from the repo root at a5aa78e851)
# [CLOUD] DEFORM deform-standb3 (A0 26 Dec, the physics blocker "no plane may yield or break by standing"): the yields standing
# are 0 on live 00457e2f31 (deform-settle) but there on Brutus-3 2da4199fd9 (Game's physics-prelim "before"). The settle
# probe (raw + certificate stamped, 1200 frames parked, damage on) on live, every Brutus-3 first-parent merge touching
# src/core, and its tip; the taildraggers, the Cessna STOL, the Beaver, the Lazair, the Twin Otter where the card exists.
# Each point: checkout -f, build, the probe - NEVER a checkout after the build
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
if [ "$0" != "/tmp/standb3_run.sh" ]; then cp "$0" /tmp/standb3_run.sh; cp ci_tools/deform-standb3/settle.js /tmp/standb3_settle.js; exec bash /tmp/standb3_run.sh; fi
R=$(pwd); O=$R/ci/deform-standb3; mkdir -p $O; : > $O/steps.txt
CARDS="builds/candidates/carbon_cub_ss.json builds/candidates/stol_cub_showcase.json builds/candidates/dc3_2026-10.json builds/cessna_stol_2026-12-07.json builds/player/beaver_c-iyuk_2026-12-10.json builds/player/lazair_2026-12-04.json builds/player/twin_otter_v2_2026-12-24.json"
for c in 8508ba202d9fae98dc364b54a075a51fac9a9d15 98a78b1dfca25ef8b95a89ddce43d4551142c3a8 d15d9cc38aef0b4fa376c9609eaa7a91b66bb8d6 b9438a38449c3167ee4fe3ccd3031996d4a2720a 51c5dc15480f3197d6ef0e4f009c8ad6b0e17f91 e445286453fcb5d3cd34ee089a8ef2c701618eb0; do
  n=$(echo $c | cut -c1-10)
  git checkout -q -f $c || { echo "$n checkout FAILED" >> $O/steps.txt; continue; }
  echo "$n HEAD $(git rev-parse --short=10 HEAD) $(git log -1 --format=%s | cut -c1-90)" >> $O/steps.txt
  rm -rf flyDiy/tools/.joincache
  (cd flyDiy && node tools/build.js > $O/build_$n.txt 2>&1; echo "  build rc $?" >> $O/steps.txt
   for f in $CARDS; do [ -f $f ] || continue; timeout 600 node /tmp/standb3_settle.js $f > $O/tmp.txt 2>&1; echo "  $(grep RESULT $O/tmp.txt | sed 's/ | nb [0-9]*//' | cut -c1-420)" >> $O/steps.txt; grep -q RESULT $O/tmp.txt || echo "  $f ERR $(tail -2 $O/tmp.txt | tr '\n' ' ' | cut -c1-200)" >> $O/steps.txt; done)
done
{ echo "DONE deform-standb3"; cat $O/steps.txt; } > $O/summary.txt; cat $O/summary.txt
