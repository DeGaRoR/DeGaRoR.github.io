# deform-ringfleet: the 7 cards, power then dive at 1.2 V_D (if the dive capture breaks members: again at 1.0, then 0.9 V_D), 4 cards at a time -> out/<name>_<case>.out
cd /workspace/wt/tm/flyDiy; O=../ci/deform-ringfleet; mkdir -p $O/out
run1() { n=$1; f=$2; timeout 1200 node --max-old-space-size=4096 $O/rf_ring.js $f power > $O/out/${n}_power.out 2>&1; echo "exit $?" >> $O/out/${n}_power.out
  for d in 1.2 1.0 0.9; do timeout 1200 node --max-old-space-size=4096 $O/rf_ring.js $f dive --dvf=$d > $O/out/${n}_dive$d.out 2>&1; echo "exit $?" >> $O/out/${n}_dive$d.out
    grep -q "BREAKS IN CAPTURE" $O/out/${n}_dive$d.out || break; done; }
export -f run1; export O
printf '%s\n' "stearman builds/candidates/stearman_2026-10.json" "stolcub builds/candidates/stol_cub_showcase.json" "chinook builds/player/chinook_modified_2026-12-04.json" "pusherlight builds/candidates/build_v8_pusher_2026-09-11.json" "rufus builds/rufus_2026-10-18_certified.json" "jodel builds/jodel_2026-09-20_corrected.json" "cub builds/cub_2026-09-20_corrected.json" | xargs -P 4 -L 1 bash -c 'run1 $0 $1'
echo ALLDONE
