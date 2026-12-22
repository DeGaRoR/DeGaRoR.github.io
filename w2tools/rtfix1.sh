#!/bin/bash
# a0-rt-fix-1 (A0 Integration, a fork): the job's command exactly, from the repo root, on c4c17a7b0b917ad5704bf13aefeab89924cbe735 (claude/a0-roundtrip, source only: run_gates builds, never committed); push the whole log and its exit code
S=${W2S:?}; ID=a0-rt-fix-1; O=$S/out-$ID; W=/workspace/wt; OUT=claude/ci-results-$ID; REF=c4c17a7b0b917ad5704bf13aefeab89924cbe735
C='mkdir -p flyDiy/ci/a0-rt-fix-1 && cd flyDiy && node tools/run_gates.js --only=ROUNDTRIP --jobs=1 > ci/a0-rt-fix-1/roundtrip.log 2>&1'
exec 9>$S/wt.lock; flock 9; mkdir -p $O; echo "START $ID $(date -u +%T)"
cd /workspace/DeGaRoR.github.io && git fetch -q origin $REF || { echo "REF MISSING $ID"; exit 2; }
cd $W && git config core.autocrlf false && git reset -q --hard && git clean -qfdx -e node_modules && git checkout -q --detach $REF || { echo "checkout failed $ID"; exit 3; }
{ echo "job: $ID (A0 Integration, a fork)"; echo "ref: $REF (claude/a0-roundtrip, source only; run_gates has no --no-build, so it builds first - never committed) in $W"; echo "cmd (repo root, capped at 4 h outside): $C"; echo "start: $(date -u +%FT%TZ)"; } > $O/meta.txt
. $S/hchk.sh; hc $W $REF
( cd $W && $S/cap.sh 14400 "$C" ); E=$?; echo "exit $E" > $O/exit_code.txt; echo "end: $(date -u +%FT%TZ); exit $E" >> $O/meta.txt
cp $W/flyDiy/ci/a0-rt-fix-1/roundtrip.log $O/roundtrip.log 2>/dev/null || echo "(no roundtrip.log was written)" > $O/roundtrip.log
V=$(grep -E '^GATE ROUNDTRIP: ' $O/roundtrip.log | tail -1); case "$V" in *": PASS"*) W2=DONE;; *FAIL*) W2=FAIL;; *) W2="NO VERDICT - FAIL"; V="no GATE ROUNDTRIP line";; esac
{ echo "$W2 $ID: $V (exit $E)"; echo "$ID (A0 Integration): $C on $REF; verdict from the GATE line only"; echo; echo "FAIL rows, word for word:"; grep -E '^\s*FAIL\s' $O/roundtrip.log || echo "  none"; } > $O/summary.txt
$S/push3.sh $ID $OUT $REF $O " exit $E, $W2" >/dev/null 2>&1; echo "$ID pushed ($W2) $(date -u +%T)"; echo "DONE $ID"; echo "END $ID $(date -u +%T)"
