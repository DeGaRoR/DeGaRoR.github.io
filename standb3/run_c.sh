#!/bin/bash
# (REDS split c of 3 of deform-standb3 a5aa78e851, A0 26 Dec: points 13-17 of 17; run from the repo root at a5aa78e851)
# [CLOUD] DEFORM deform-standb3 (A0 26 Dec, the physics blocker "no plane may yield or break by standing"): the yields standing
# are 0 on live 00457e2f31 (deform-settle) but there on Brutus-3 2da4199fd9 (Game's physics-prelim "before"). The settle
# probe (raw + certificate stamped, 1200 frames parked, damage on) on live, every Brutus-3 first-parent merge touching
# src/core, and its tip; the taildraggers, the Cessna STOL, the Beaver, the Lazair, the Twin Otter where the card exists.
# Each point: checkout -f, build, the probe - NEVER a checkout after the build
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
if [ "$0" != "/tmp/standb3_run.sh" ]; then cp "$0" /tmp/standb3_run.sh; cp ci_tools/deform-standb3/settle.js /tmp/standb3_settle.js; exec bash /tmp/standb3_run.sh; fi
R=$(pwd); O=$R/ci/deform-standb3; mkdir -p $O; : > $O/steps.txt
CARDS="builds/candidates/carbon_cub_ss.json builds/candidates/stol_cub_showcase.json builds/candidates/dc3_2026-10.json builds/cessna_stol_2026-12-07.json builds/player/beaver_c-iyuk_2026-12-10.json builds/player/lazair_2026-12-04.json builds/player/twin_otter_v2_2026-12-24.json"
for c in 6b5e6c57873f7056b88b52bcfce5172e5f3640b1 61886294b2bbc31fe504524d8fcc3b915065a963 400129cdedf87ce6f6f40ac0b70271c247a3253c 6365c00b11eed5e79f996040062aabb974a54cd6 2da4199fd9c1b2d0ed7ff8e19609f84f60ec9ab2; do
  n=$(echo $c | cut -c1-10)
  git checkout -q -f $c || { echo "$n checkout FAILED" >> $O/steps.txt; continue; }
  echo "$n HEAD $(git rev-parse --short=10 HEAD) $(git log -1 --format=%s | cut -c1-90)" >> $O/steps.txt
  rm -rf flyDiy/tools/.joincache
  (cd flyDiy && node tools/build.js > $O/build_$n.txt 2>&1; echo "  build rc $?" >> $O/steps.txt
   for f in $CARDS; do [ -f $f ] || continue; timeout 600 node /tmp/standb3_settle.js $f > $O/tmp.txt 2>&1; echo "  $(grep RESULT $O/tmp.txt | sed 's/ | nb [0-9]*//' | cut -c1-420)" >> $O/steps.txt; grep -q RESULT $O/tmp.txt || echo "  $f ERR $(tail -2 $O/tmp.txt | tr '\n' ' ' | cut -c1-200)" >> $O/steps.txt; done)
done
{ echo "DONE deform-standb3"; cat $O/steps.txt; } > $O/summary.txt; cat $O/summary.txt
