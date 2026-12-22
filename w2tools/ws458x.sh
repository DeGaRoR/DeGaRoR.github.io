#!/bin/bash
# pl-ws458-g1, after the battery: _workshop_check.js on the ref (workshop_full.txt), then the mutant (render_field.js from 08d542c6f; rows 4a must be red) - in /workspace/wt, the file put back after
S=${W2S:?}; ID=pl-ws458-g1; O=$S/out-$ID; W=/workspace/wt; OUT=claude/ci-results-$ID; REF=d0a7c21d2876d0a6e46f14ac1e5f561da53bce7f
exec 9>$S/wt.lock; flock 9; echo "START $ID workshop extras $(date -u +%T)"
cd $W && git config core.autocrlf false && git reset -q --hard && git clean -qfdx -e node_modules && git checkout -q --detach $REF || { echo "checkout failed $ID extras"; exit 3; }
. $S/hchk.sh; hc $W $REF
( cd $W/flyDiy && node tools/_workshop_check.js ) > $O/workshop_full.txt 2>&1; FE=$?; echo "workshop_full: node tools/_workshop_check.js from flyDiy on the ref: exit $FE" >> $O/meta.txt
cd /workspace/DeGaRoR.github.io; git cat-file -e 08d542c6f:flyDiy/src/viewer/render_field.js 2>/dev/null || git fetch -q origin 'refs/heads/claude/perf-*:refs/remotes/origin/perf-scan/*' 2>/dev/null
M=$(git rev-parse -q --verify '08d542c6f^{commit}' 2>/dev/null)
if [ -n "$M" ] && git cat-file -e $M:flyDiy/src/viewer/render_field.js; then
  ( cd $W/flyDiy && git show $M:flyDiy/src/viewer/render_field.js > src/viewer/render_field.js && node tools/_workshop_check.js; e=$?; git checkout -- src/viewer/render_field.js; exit $e ) > $O/workshop_mut_ground.txt 2>&1; ME=$?
  git -C $W diff --quiet && echo "mutant: render_field.js from $M, exit $ME; file put back (tree clean)" >> $O/meta.txt
  grep -qE '^  FAIL 4a' $O/workshop_mut_ground.txt && MV="mutant caught (4a red)" || MV="mutant NOT caught (no FAIL 4a row)"
else ME=x; MV="mutant NOT RUN: ENV:08d542c6f (the commit is on no origin branch; fetched claude/perf-* too)"; echo "$MV" | tee $O/workshop_mut_ground.txt >> $O/meta.txt; fi
FF=$(grep -c '^  FAIL ' $O/workshop_full.txt); B=$(head -1 $O/summary.txt | awk '{print $1}')
{ echo; echo "== after the battery: node tools/_workshop_check.js on the ref: exit $FE, $FF FAIL row(s) (workshop_full.txt)"; grep -E '^  FAIL ' $O/workshop_full.txt
  echo "== the mutant (render_field.js from 08d542c6f; rows 4a must be red): $MV (workshop_mut_ground.txt)"; grep -E '^  FAIL ' $O/workshop_mut_ground.txt; } >> $O/summary.txt
if [ "$B" = DONE ] && [ "$FE" = 0 ] && [ "$FF" = 0 ] && [[ "$MV" == "mutant caught"* ]]; then V=DONE; else V=FAIL; fi
sed -i "1s/^\(DONE\|FAIL\)/$V (battery $B; workshop_full $FF FAIL; $MV)/" $O/summary.txt
$S/push3.sh $ID $OUT $REF $O " battery $B, workshop_full exit $FE, $MV - $V" >/dev/null 2>&1; echo "$ID pushed (extras) $V $(date -u +%T)"; echo "END $ID extras $(date -u +%T)"
