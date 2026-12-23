# deform-divergence (a): the held dives; args: card list; 4 at a time -> out/<card>_<alt>_<frac>.out
cd /workspace/wt/tm/flyDiy; O=../ci/deform-divergence
declare -A F=( [jodel]=builds/jodel_2026-09-20_corrected.json [pusherlight]=builds/candidates/build_v8_pusher_2026-09-11.json [chinook]=builds/player/chinook_modified_2026-12-04.json [cub]=builds/cub_2026-09-20_corrected.json )
for n in "$@"; do for a in 0 3000; do for x in 0.4 0.5 0.6 0.7 0.8 0.9 1.0; do echo "$n ${F[$n]} $a $x"; done; done; done |
xargs -P 4 -L 1 bash -c 'timeout 900 node --max-old-space-size=4096 '$O'/dv_hold.js $1 $3 $2 > '$O'/out/$0_$2_$3.out 2>&1; echo "exit $?" >> '$O'/out/$0_$2_$3.out'
echo ALLDONE "$@"
