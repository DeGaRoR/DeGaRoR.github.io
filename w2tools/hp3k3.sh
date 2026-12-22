#!/bin/bash
# reds-hp3t-k3 (* A0 REDS, URGENT: A0's hp-test-3 publish waits on it): KS=default NOCAP=1 OUT=ci/reds-hp3t-k3 bash ci/reds-hp3/run3.sh from the repo root on d61cdc51d (claude/reds-hp3t, built, no build)
# pushed: ONLY ci/reds-hp3t-k3/ (what run3.sh wrote there), as a commit on top of the ref; my notes stay in out-reds-hp3t-k3.meta
S=${W2S:?}; ID=reds-hp3t-k3; O=$S/out-$ID; M=$S/out-$ID.meta; W=/workspace/wt; OUT=claude/ci-results-$ID; REF=d61cdc51d10a1ae090ae46b496e320f42136f8ee
exec 9>$S/wt.lock; flock 9; exec 8>$S/wtfix.lock; flock 8; mkdir -p $O $M; echo "START $ID $(date -u +%T)"
cd /workspace/DeGaRoR.github.io && git fetch -q origin $REF || { echo "REF MISSING $ID"; exit 2; }
cd $W && git config core.autocrlf false && git reset -q --hard && git clean -qfdx -e node_modules && git checkout -q --detach $REF || { echo "checkout failed $ID"; exit 3; }
{ echo "job: $ID (* A0 REDS, urgent: hp-test-3's publish waits on it)"; echo "ref: $REF (claude/reds-hp3t = a0-hp-test-gate + perf-aerostep-3, built 06468190b014, + ci/reds-hp3/ scripts; built as committed, no build) in $W"
  echo "cmd (repo root, capped at 3 h outside): KS=default NOCAP=1 OUT=ci/reds-hp3t-k3 bash ci/reds-hp3/run3.sh"; echo "both lanes held: nothing beside it"; echo "NOCAP=1 (run3.sh's own switch): A0 REDS said the core is superseded, the capture is not needed - the gate half only, its logs for diagnosis"; echo "start: $(date -u +%FT%TZ)"; } > $M/meta.txt
O0=$O; O=$M; . $S/hchk.sh; hc $W $REF; O=$O0
( cd $W && $S/cap.sh 10800 "KS=default NOCAP=1 OUT=ci/reds-hp3t-k3 bash ci/reds-hp3/run3.sh"; echo "exit $?" ) > $M/wrapper.out 2>&1
echo "end: $(date -u +%FT%TZ); $(tail -1 $M/wrapper.out); tree after: $(git -C $W status --porcelain | tr '\n' ';' | cut -c1-300)" >> $M/meta.txt
rm -rf "${O:?}"/*; cp -r $W/ci/reds-hp3t-k3/. $O/ 2>/dev/null
GL=$(grep -hE '^GATE [A-Z]+: ' $O/run.log 2>/dev/null | sed 's/^GATE //' | tr '\n' ';' | sed 's/;$//'); [ -n "$GL" ] || GL="no GATE lines in run.log"
$S/push3.sh $ID $OUT $REF $O " K=default: $GL" >/dev/null 2>&1; echo "$ID pushed ($GL) $(date -u +%T)"; echo "DONE $ID"; echo "END $ID $(date -u +%T)"
