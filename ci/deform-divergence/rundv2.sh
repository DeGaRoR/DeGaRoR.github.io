# deform-divergence (a) pass 2: the points whose pass-1 break came at release (t < 0.5 s, the jump onto the load) or late (Chinook ~26 s: the ground?), re-run with
# --ramp=0.5 (placed at 0.5 V_D, the asked speed ramped to the target over 18 s, placed 1200 m over the asked altitude) -> out2/<card>_<alt>_<frac>.out
cd /workspace/wt/tm/flyDiy; O=../ci/deform-divergence
{ for x in 0.8 0.9 1.0; do echo "cub builds/cub_2026-09-20_corrected.json 0 $x"; done; for x in 0.9 1.0; do echo "cub builds/cub_2026-09-20_corrected.json 3000 $x"; done
  for x in 0.7 0.8 0.9 1.0; do echo "chinook builds/player/chinook_modified_2026-12-04.json 0 $x"; done; for x in 0.8 0.9 1.0; do echo "chinook builds/player/chinook_modified_2026-12-04.json 3000 $x"; done; } |
xargs -P 4 -L 1 bash -c 'timeout 900 node --max-old-space-size=4096 '$O'/dv_hold.js $1 $3 $2 --ramp=0.5 > '$O'/out2/$0_$2_$3.out 2>&1; echo "exit $?" >> '$O'/out2/$0_$2_$3.out'
echo ALLDONE
