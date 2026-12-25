#!/bin/bash
# [CLOUD] DEFORM deform-ab1 (REDS 25 Dec): the head's open reds classed - every open gate as is and with every build
# UNSIZED (a red that passes unsized is the maps'), the 4-path probe (TOUR / DMGCERT / REALBAND pc6), the wing-flex block
R=$(pwd); T=$R/ci_tools/deform-ab1; O=$R/ci/deform-ab1; mkdir -p $O
cd flyDiy && node tools/build.js > $O/build.txt 2>&1 || { echo "FAIL build" > $O/summary.txt; exit 1; }
: > $O/table.txt
node $T/keyprobe.js > $O/keyprobe.txt 2>&1; echo "keyprobe rc $?" >> $O/table.txt
node $T/twopaths.js > $O/twopaths.txt 2>&1; echo "twopaths rc $?" >> $O/table.txt
ab() { G=$1; timeout 3000 node tools/$G > $O/g_${G%.js}.txt 2>&1; a=$?
  NODE_OPTIONS="-r $T/unsized_preload.js" timeout 3000 node tools/$G > $O/g_${G%.js}_unsized.txt 2>&1; u=$?
  echo "$G as-is rc $a | unsized rc $u" >> $O/table.txt; }
export -f ab; export O T
printf '%s\n' _dmg_wall_check.js _dmg_members_check.js _dmg_clusters_check.js _dmg_settle_check.js _dmg_skin_check.js \
  _dmg_instruments_check.js _dmg_cert_check.js _tour_check.js _realband_check.js _wingflex_check.js _flightq_check.js \
  _profile_check.js _route_check.js _missionfeas_check.js _instant_check.js | xargs -P 3 -I{} bash -c 'ab {}'
node $T/flex.js > $O/flex_all.txt 2>&1; echo "flex_all rc $?" >> $O/table.txt
node $T/flex.js "ls4" --split > $O/flex_ls4.txt 2>&1; echo "flex_ls4 rc $?" >> $O/table.txt
node $T/flex.js "ls4|cub_2026|cessna172r|pc6|archaeopteryx" --hk=4 > $O/flex_hk4.txt 2>&1; echo "flex_hk4 rc $?" >> $O/table.txt
node $T/flex.js "ls4" --hk=12 > $O/flex_ls4_hk12.txt 2>&1; echo "flex_ls4_hk12 rc $?" >> $O/table.txt
{ echo "DONE deform-ab1"; cat $O/table.txt; } > $O/summary.txt
