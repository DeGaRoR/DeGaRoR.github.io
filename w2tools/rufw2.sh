#!/bin/bash
# rufusw1-2 (* Pilot, WS-515): the Rufus flies the Cabin Strip circuit w1->w1 from its stand (as PILOTPAGE's cabin_expert leg), once on the game day (wind 1 kt from 131), once calm; master 8dec759d6 as committed (no build); flyDiy/ci/rufusw1-2/ pushed
S=${W2S:-/tmp/claude-0/s/227682572163/scratchpad}; ID=rufusw1-2; O=$S/out-$ID; W=/workspace/wt; OUT=claude/ci-results-$ID; REF=8dec759d69ab53a0ca2d5745bd10ef3e4429c302
C='mkdir -p ci/rufusw1-2 && R=builds/rufus_2026-10-18_certified.json; node --max-old-space-size=3500 tools/pilot_trace.js $R --world jolene --from w1 --to w1 --stand --day-wind 1,131 --max 1500 --csv ci/rufusw1-2/w1c.csv --json ci/rufusw1-2/w1c.json > ci/rufusw1-2/w1c.txt 2>&1; echo "w1c exit $?"; node --max-old-space-size=3500 tools/pilot_trace.js $R --world jolene --from w1 --to w1 --stand --max 1500 --csv ci/rufusw1-2/w1calm.csv --json ci/rufusw1-2/w1calm.json > ci/rufusw1-2/w1calm.txt 2>&1; echo "w1calm exit $?"'
exec 9>$S/wt.lock; flock 9; mkdir -p $O; echo "START $ID $(date -u +%T)"
cd /workspace/DeGaRoR.github.io && git fetch -q origin $REF || { echo "REF MISSING $ID"; exit 2; }
cd $W && git config core.autocrlf false && git reset -q --hard && git clean -qfdx -e node_modules && git checkout -q --detach $REF || { echo "checkout failed $ID"; exit 3; }
{ echo "job: $ID (* Pilot, WS-515: the Cabin Strip circuit from the stand, as PILOTPAGE's cabin_expert leg)"; echo "ref: $REF (origin/master as committed, no build) in $W"; echo "cmd (from flyDiy, capped at 2 h outside): $C"; echo "start: $(date -u +%FT%TZ)"; } > $O/meta.txt
. $S/hchk.sh; hc $W $REF
( cd $W/flyDiy && $S/cap.sh 7200 "$C"; echo "===== EXIT $? $(date -u +%FT%TZ)" ) > $O/run.log 2>&1
echo "end: $(date -u +%FT%TZ); $(tail -1 $O/run.log)" >> $O/meta.txt
cp -r $W/flyDiy/ci/rufusw1-2/. $O/ 2>/dev/null
{ echo "$ID: $(grep -E '^w1c(alm)? exit' $O/run.log | tr '\n' ';' | sed 's/;$//') (the two legs' exit codes; no gate, no verdict)"; echo "$ID (* Pilot, WS-515): pilot_trace.js of builds/rufus_2026-10-18_certified.json on jolene, w1->w1 --stand --max 1500: w1c with day wind 1 kt from 131, w1calm calm; on $REF"
  echo; echo "files:"; (cd $O && ls -la --time-style=+ | awk 'NR>1{print "  "$NF" "$5" bytes"}'); for n in w1c w1calm; do echo; echo "== $n.txt, the last 25 lines:"; tail -25 $O/$n.txt 2>/dev/null || echo "  (missing)"; done; } > $O/summary.txt
$S/push3.sh $ID $OUT $REF $O " $(grep -cE '^w1c(alm)? exit 0' $O/run.log)/2 legs exit 0" >/dev/null 2>&1; echo "$ID pushed $(date -u +%T)"; touch $S/done/$ID; echo "DONE $ID"; echo "END $ID $(date -u +%T)"
