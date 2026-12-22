#!/bin/bash
# rufusw1-1 (* Pilot, WS-515: the Rufus slipping hard onto the cabin strip w1 on short finals): three pilot_trace legs on master 8dec759d6 as committed (no build); the whole flyDiy/ci/rufusw1-1/ pushed
S=${W2S:?}; ID=rufusw1-1; O=$S/out-$ID; W=/workspace/wt; OUT=claude/ci-results-$ID; REF=8dec759d69ab53a0ca2d5745bd10ef3e4429c302
C='mkdir -p ci/rufusw1-1 && R=tools/fixtures/test_copies/rufus_2026-10-18_certified.json; for leg in HOME:w1 w1:w1 w3:w1; do f=${leg%%:*}; t=${leg##*:}; n=${f}_${t}; node --max-old-space-size=3500 tools/pilot_trace.js $R --world jolene --from $f --to $t --day-wind 1,131 --max 2400 --csv ci/rufusw1-1/$n.csv --json ci/rufusw1-1/$n.json > ci/rufusw1-1/$n.txt 2>&1; echo "$n exit $?"; done'
exec 9>$S/wt.lock; flock 9; mkdir -p $O; echo "START $ID $(date -u +%T)"
cd /workspace/DeGaRoR.github.io && git fetch -q origin $REF || { echo "REF MISSING $ID"; exit 2; }
cd $W && git config core.autocrlf false && git reset -q --hard && git clean -qfdx -e node_modules && git checkout -q --detach $REF || { echo "checkout failed $ID"; exit 3; }
{ echo "job: $ID (* Pilot, board item WS-515: the Rufus slips hard onto the cabin strip w1 on short finals)"; echo "ref: $REF (origin/master as committed, no build) in $W"; echo "cmd (from flyDiy, capped at 3 h outside): $C"; echo "start: $(date -u +%FT%TZ)"; } > $O/meta.txt
. $S/hchk.sh; hc $W $REF
( cd $W/flyDiy && $S/cap.sh 10800 "$C"; echo "===== EXIT $? $(date -u +%FT%TZ)" ) > $O/run.log 2>&1
echo "end: $(date -u +%FT%TZ); $(tail -1 $O/run.log)" >> $O/meta.txt
cp -r $W/flyDiy/ci/rufusw1-1/. $O/ 2>/dev/null
{ echo "$ID: $(grep -E '_w1 exit' $O/run.log | tr '\n' ';' | sed 's/;$//') (the three legs' exit codes; no gate, no verdict)"; echo "$ID (* Pilot, WS-515): pilot_trace.js of rufus_2026-10-18_certified.json on jolene, legs HOME->w1, w1->w1, w3->w1, day wind 1 kt from 131, --max 2400, on $REF"
  echo; echo "files:"; (cd $O && ls -la --time-style=+ | awk 'NR>1{print "  "$NF" "$5" bytes"}'); for n in HOME_w1 w1_w1 w3_w1; do echo; echo "== $n.txt, the last 25 lines:"; tail -25 $O/$n.txt 2>/dev/null || echo "  (missing)"; done; } > $O/summary.txt
$S/push3.sh $ID $OUT $REF $O " $(grep -cE 'exit 0' $O/run.log)/3 legs exit 0" >/dev/null 2>&1; echo "$ID pushed $(date -u +%T)"; echo "DONE $ID"; echo "END $ID $(date -u +%T)"
