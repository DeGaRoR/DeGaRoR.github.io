# deform-flutterlive: (a) level powered 0.4-0.8 V_D, (b) frozen at trim + tip kick 0.4-0.8 V_D (Jodel, Chinook), (c) the Jodel 0.5 V_D hold at c x1 / x1.5 / x2 and no cert -> out/
cd /workspace/wt/tm/flyDiy; O=../ci/deform-flutterlive
J=builds/jodel_2026-09-20_corrected.json; K=builds/player/chinook_modified_2026-12-04.json
# the frozen trims: the elevator of dv_hold's slow loop at that speed (deform-divergence: the clean hold, else the loop's value just before the growth/break)
declare -A DJ=( [0.4]=0.070 [0.5]=0.008 [0.6]=-0.029 [0.7]=-0.067 [0.8]=-0.069 ) DK=( [0.4]=-0.006 [0.5]=-0.042 [0.6]=-0.056 [0.7]=-0.054 [0.8]=-0.056 )
{ for x in 0.4 0.5 0.6 0.7 0.8; do echo "jodel_level_$x $J $x level --watch=316,317"; echo "chinook_level_$x $K $x level --watch=261,319"; done
  for x in 0.4 0.5 0.6 0.7 0.8; do echo "jodel_frozen_$x $J $x frozen --watch=316,317 --de=${DJ[$x]}"; echo "chinook_frozen_$x $K $x frozen --watch=261,319 --de=${DK[$x]}"; done
  echo "jodel_hold_0.5_c1 $J 0.5 hold --watch=316,317"; echo "jodel_hold_0.5_c1.5 $J 0.5 hold --watch=316,317 --cmul=1.5"; echo "jodel_hold_0.5_c2 $J 0.5 hold --watch=316,317 --cmul=2"; echo "jodel_hold_0.5_nocert $J 0.5 hold --watch=316,317 --nocert"; } |
xargs -P 4 -L 1 bash -c 'n=$0; shift 0; timeout 900 node --max-old-space-size=4096 '$O'/fl_fly.js "$@" > '$O'/out/$n.out 2>&1; echo "exit $?" >> '$O'/out/$n.out'
echo ALLDONE
