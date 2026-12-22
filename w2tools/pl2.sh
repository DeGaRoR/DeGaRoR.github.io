#!/bin/bash
# pl2.sh <id> <full sha> <branch> <gate list> <description>: Perf Lead's one-line gate job on a built ref (no build), from flyDiy/; whole log, framecost_rows.txt, FAIL rows with detail, FRAMECOST against a0-cand7-3's table; last commit DONE/FAIL
S=${W2S:?}; ID=$1; REF=$2; BR=$3; GL=$4; DESC=$5; O=$S/out-$ID; W=/workspace/wt; OUT=claude/ci-results-$ID
exec 9>$S/wt.lock; flock 9; mkdir -p $O; echo "START $ID $(date -u +%T)"
cd /workspace/DeGaRoR.github.io && git fetch -q origin $REF || { echo "REF MISSING $ID"; exit 2; }
git fetch -q origin claude/ci-results-a0-cand7-3 && C73=$(git rev-parse FETCH_HEAD) && git show $C73:ci/a0-cand7-3/run.log > $O/cand7-3_run.log
cd $W && git config core.autocrlf false && git reset -q --hard && git clean -qfdx -e node_modules && git checkout -q --detach $REF || { echo "checkout failed $ID"; exit 3; }
L="node tools/run_gates.js --no-build --jobs=2 --verbose --only=$GL"; echo "$L" > $O/lines.txt
{ echo "job: $ID (* Perf Lead): $DESC"; echo "ref: $REF ($BR, built as committed, no build; on cand7 28eb53644) in $W"; echo "cmd (from flyDiy, capped at 4 h outside): $L"
  echo "FRAMECOST compared with a0-cand7-3's table: claude/ci-results-a0-cand7-3 ${C73:0:9} ci/a0-cand7-3/run.log (on 28eb53644), copied as cand7-3_run.log"
  echo "the last commit's subject ends DONE when every gate is PASS, else FAIL"; echo "start: $(date -u +%FT%TZ)"; } > $O/meta.txt
. $S/hchk.sh; hc $W $REF
TT="$ID (* Perf Lead): ref $REF ($BR, built, no build); one line from flyDiy/ (lines.txt)"
F=$O/L01.log; ( cd $W/flyDiy && echo "===== LINE 1/1 $(date -u +%FT%TZ): $L" && $S/cap.sh 14400 "$L"; echo "===== EXIT $? $(date -u +%FT%TZ)" ) > $F 2>&1
for g in $(echo $GL | tr , ' '); do grep -qE "^GATE $g: " $F && continue
  ( cd $W/flyDiy && echo "===== ALONE AGAIN $(date -u +%FT%TZ): node tools/run_gates.js --no-build --jobs=1 --verbose --only=$g" && $S/cap.sh 14400 "node tools/run_gates.js --no-build --jobs=1 --verbose --only=$g"; echo "===== EXIT $? $(date -u +%FT%TZ)" ) > $O/L01_rerun_$g.log 2>&1; done
echo "end: $(date -u +%FT%TZ)" >> $O/meta.txt; V=$(python3 $S/gsum.py $O $O/lines.txt "$TT" final)
python3 $S/fcrows.py $F $O/framecost_rows.txt > /dev/null; echo "the whole FRAMECOST section: framecost_rows.txt ($(wc -l < $O/framecost_rows.txt) lines)" >> $O/summary.txt
python3 $S/frows_all.py $F >> $O/summary.txt; python3 $S/fccmp.py $F $O/cand7-3_run.log >> $O/summary.txt
$S/push3.sh $ID $OUT $REF $O " $V" >/dev/null 2>&1; echo "$ID pushed ($V) $(date -u +%T)"; echo "DONE $ID"; echo "END $ID $(date -u +%T)"
