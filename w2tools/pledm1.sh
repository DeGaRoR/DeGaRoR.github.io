#!/bin/bash
# pl-edit-m1 (* Perf Lead, FORK-EDIT): the master side of three reds: build, then INSTANT on the cub (halfW,roofY,noseDroop,dashBack) and DERIVED on list:106, on master b9fafbf67 (as named; an ancestor of origin/master); the build is never committed or pushed
S=${W2S:?}; ID=pl-edit-m1; O=$S/out-$ID; W=/workspace/wt; OUT=claude/ci-results-$ID; REF=b9fafbf677f9fcfe2038fc0f3a1dc6038607798a
C='node tools/build.js && node --max-old-space-size=8192 tools/_instant_check.js --builds cub --only halfW,roofY,noseDroop,dashBack > ../instant_master.log 2>&1 ; node --max-old-space-size=6144 tools/_derived_check.js --planes list:106 > ../derived106_master.log 2>&1 ; grep -h "DIFFER\|same\|GATE\|FAIL" ../instant_master.log ../derived106_master.log'
exec 9>$S/wt.lock; flock 9; mkdir -p $O; echo "START $ID $(date -u +%T)"
cd /workspace/DeGaRoR.github.io && git fetch -q origin $REF || { echo "REF MISSING $ID"; exit 2; }
cd $W && git config core.autocrlf false && git reset -q --hard && git clean -qfdx -e node_modules && git checkout -q --detach $REF || { echo "checkout failed $ID"; exit 3; }
{ echo "job: $ID (* Perf Lead, FORK-EDIT: the master side of INSTANT cub halfW/roofY/noseDroop/dashBack and DERIVED list:106)"; echo "ref: $REF (master as named; an ancestor of origin/master) in $W"; echo "cmd (from flyDiy, capped at 3 h outside): $C"; echo "the build stays in the worktree: never committed or pushed"; echo "start: $(date -u +%FT%TZ)"; } > $O/meta.txt
. $S/hchk.sh; hc $W $REF
( cd $W/flyDiy && echo "===== $(date -u +%FT%TZ): cd flyDiy && $C" && $S/cap.sh 10800 "$C"; echo "===== EXIT $? $(date -u +%FT%TZ)" ) > $O/log.txt 2>&1
cp $W/instant_master.log $W/derived106_master.log $O/ 2>/dev/null
echo "end: $(date -u +%FT%TZ); $(tail -1 $O/log.txt)" >> $O/meta.txt
v() { GL=$(grep -E '^GATE [A-Z]+: ' "$1" 2>/dev/null | tail -1); case "$GL" in *": PASS"*) echo "PASS: $GL";; *FAIL*) echo "FAIL: $GL";; *) echo "NO VERDICT: no GATE line ($(tail -1 "$1" 2>/dev/null))";; esac; }
VI=$(v $O/instant_master.log); VD=$(v $O/derived106_master.log)
{ echo "DONE $ID  INSTANT ${VI%%:*} / DERIVED ${VD%%:*}"; echo "$ID (* Perf Lead, FORK-EDIT) on $REF; verdicts from each check's own GATE line only; both logs whole: instant_master.log, derived106_master.log; the command's output: log.txt"; echo "INSTANT (cub; halfW,roofY,noseDroop,dashBack): $VI"; echo "DERIVED (list:106): $VD"; echo; echo "FAIL / DIFFER rows, word for word:"; grep -hE 'DIFFER|^\s*FAIL\s' $O/instant_master.log $O/derived106_master.log || echo "  none"; } > $O/summary.txt
$S/push3.sh $ID $OUT $REF $O " DONE" >/dev/null 2>&1; echo "$ID pushed (done) $(date -u +%T)"; touch $S/done/$ID; echo "DONE $ID"; echo "END $ID $(date -u +%T)"
