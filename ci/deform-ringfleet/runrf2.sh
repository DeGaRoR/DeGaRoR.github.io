# deform-ringfleet v2 (rf_ring2.js, raw signals in sig/): power on the 7 cards; the dive at the highest V_D fraction that did not break in pass 1 (out/)
cd /workspace/wt/tm/flyDiy; O=../ci/deform-ringfleet
{ for p in "stearman builds/candidates/stearman_2026-10.json" "stolcub builds/candidates/stol_cub_showcase.json" "chinook builds/player/chinook_modified_2026-12-04.json" "pusherlight builds/candidates/build_v8_pusher_2026-09-11.json" "rufus builds/rufus_2026-10-18_certified.json" "jodel builds/jodel_2026-09-20_corrected.json" "cub builds/cub_2026-09-20_corrected.json"; do echo "$p power"; done
  echo "stearman builds/candidates/stearman_2026-10.json dive 0.9"; echo "stolcub builds/candidates/stol_cub_showcase.json dive 1.0"; echo "rufus builds/rufus_2026-10-18_certified.json dive 1.0"; echo "cub builds/cub_2026-09-20_corrected.json dive 0.9"; } |
xargs -P 4 -L 1 bash -c 'n=$0; f=$1; c=$2; d=${3:-}; tag=${n}_${c}${d}; timeout 1200 node --max-old-space-size=4096 '$O'/rf_ring2.js $f $c ${d:+--dvf=$d} --dump='$O'/sig/$tag.json > '$O'/out2/$tag.out 2>&1; echo "exit $?" >> '$O'/out2/$tag.out'
echo ALLDONE
