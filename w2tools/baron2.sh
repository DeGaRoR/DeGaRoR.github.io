#!/bin/bash
# baron-2 (* Livery lane, WS-404 before/after on the user's Baron): on 79d60030b (claude/baron-test, never lands): build (not committed), then _wingmount_rig.js on ci/inputs/baron_spec.json and on every builds/player card
# pushed: ONLY baron_rig.txt and twins_rig.txt, as ci/baron-2/ on top of master cand7 28eb53644 (not on the test ref, so the input file is not carried along); notes stay in out-baron-2.meta
S=${W2S:?}; ID=baron-2; O=$S/out-$ID; M=$S/out-$ID.meta; W=/workspace/wt; OUT=claude/ci-results-$ID
REF=79d60030bbb86796d6e2e66776961ccf24628334; BASE=28eb53644d1633992c9a4fd50a2f758dd4221a6e
exec 9>$S/wt.lock; flock 9; mkdir -p $O $M; echo "START $ID $(date -u +%T)"
cd /workspace/DeGaRoR.github.io && git fetch -q origin $REF || { echo "REF MISSING $ID"; exit 2; }
cd $W && git config core.autocrlf false && git reset -q --hard && git clean -qfdx -e node_modules && git checkout -q --detach $REF || { echo "checkout failed $ID"; exit 3; }
O0=$O; O=$M; . $S/hchk.sh; hc $W $REF; O=$O0
( cd $W/flyDiy && echo "===== BUILD $(date -u +%FT%TZ): node tools/build.js" && $S/cap.sh 1800 "node tools/build.js"; echo "===== EXIT $? $(date -u +%FT%TZ)" ) > $M/build.log 2>&1
if tail -1 $M/build.log | grep -q 'EXIT 0 '; then
  ( cd $W/flyDiy && $S/cap.sh 3600 "node tools/_wingmount_rig.js ../ci/inputs/baron_spec.json > baron_rig.txt 2>&1 ; echo \"exit \$?\" >> baron_rig.txt"; $S/cap.sh 3600 "node tools/_wingmount_rig.js > twins_rig.txt 2>&1" )
  cp $W/flyDiy/baron_rig.txt $W/flyDiy/twins_rig.txt $O/ 2>/dev/null; V="$(tail -1 $O/baron_rig.txt 2>/dev/null)"
else printf 'the build failed (node tools/build.js in flyDiy on %s); the rig was not run\n%s\n' "$REF" "$(tail -5 $M/build.log)" | tee $O/baron_rig.txt > $O/twins_rig.txt; V="build failed"; fi
git -C $W status --short | grep -v -E '^\?\? flyDiy/(baron|twins)_rig.txt$' | head -5 > $M/tree_after.txt
$S/push3.sh $ID $OUT $BASE $O " baron rig: $V" >/dev/null 2>&1; echo "$ID pushed ($V) $(date -u +%T)"; echo "DONE $ID"; echo "END $ID $(date -u +%T)"
