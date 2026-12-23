# deform-flutterlive pass 2: the aileron law. The game's autopilot aileron law (--gameail) vs no ailerons (--noail) vs my loop (default) -> out/
cd /workspace/wt/tm/flyDiy; O=../ci/deform-flutterlive
J=builds/jodel_2026-09-20_corrected.json; K=builds/player/chinook_modified_2026-12-04.json; P=builds/candidates/build_v8_pusher_2026-09-11.json
{ for x in 0.4 0.5 0.6 0.7 0.8; do echo "jodel_level_gameail_$x $J $x level --watch=316,317 --gameail"; echo "jodel_hold_gameail_$x $J $x hold --watch=316,317 --gameail"; done
  for x in 0.4 0.5 0.6; do echo "jodel_level_noail_$x $J $x level --watch=316,317 --noail"; done
  for x in 0.6 0.7; do echo "pusher_hold_$x $P $x hold --watch=111,141"; echo "pusher_hold_noail_$x $P $x hold --watch=111,141 --noail"; echo "pusher_hold_gameail_$x $P $x hold --watch=111,141 --gameail"; done
  for x in 0.6 0.7 0.8; do echo "chinook_level_gameail_$x $K $x level --watch=261,319 --gameail"; done
  echo "chinook_hold_0.8_3000 $K 0.8 hold --watch=261,319 --alt=3000 --T=30"; echo "chinook_hold_noail_0.8_3000 $K 0.8 hold --watch=261,319 --alt=3000 --T=30 --noail"; echo "chinook_hold_gameail_0.8_3000 $K 0.8 hold --watch=261,319 --alt=3000 --T=30 --gameail"; } |
xargs -P 4 -L 1 bash -c 'n=$0; timeout 900 node --max-old-space-size=4096 '$O'/fl_fly.js "$@" > '$O'/out/$n.out 2>&1; echo "exit $?" >> '$O'/out/$n.out'
echo ALLDONE
