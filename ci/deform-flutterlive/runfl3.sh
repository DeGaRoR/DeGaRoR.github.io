# deform-flutterlive pass 3: BOTH game laws (--gameail --gameelev) -> out/*_game2_*
cd /workspace/wt/tm/flyDiy; O=../ci/deform-flutterlive
J=builds/jodel_2026-09-20_corrected.json; K=builds/player/chinook_modified_2026-12-04.json; P=builds/candidates/build_v8_pusher_2026-09-11.json
{ echo "chinook_hold_game2_0.8_3000 $K 0.8 hold --watch=261,319 --alt=3000 --T=30 --gameail --gameelev"; echo "chinook_hold_game2_0.7_3000 $K 0.7 hold --watch=261,319 --alt=3000 --T=30 --gameail --gameelev"
  for x in 0.4 0.5 0.6 0.7 0.8; do echo "jodel_hold_game2_$x $J $x hold --watch=316,317 --gameail --gameelev"; echo "jodel_level_game2_$x $J $x level --watch=316,317 --gameail --gameelev"; done
  for x in 0.4 0.5 0.6; do echo "chinook_level_game2_$x $K $x level --watch=261,319 --gameail --gameelev"; done
  for x in 0.6 0.7; do echo "pusher_hold_game2_$x $P $x hold --watch=111,141 --gameail --gameelev"; done; } |
xargs -P 4 -L 1 bash -c 'n=$0; timeout 900 node --max-old-space-size=4096 '$O'/fl_fly.js "$@" > '$O'/out/$n.out 2>&1; echo "exit $?" >> '$O'/out/$n.out'
echo ALLDONE
