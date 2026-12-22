#!/bin/bash
# skis-b1 (A0 Integration, A0-SKIS fork, the branch side): the job's command as given from flyDiy/ on 9cf992c462be057cda5f42ee45891b205cdca3b5 (claude/a0-skis at 9cf992c46 as A0 named it (the branch tip has since moved to 1f60f66dd); run_gates builds first, never committed)
S=${W2S:?}; ID=skis-b1; O=$S/out-$ID; W=/workspace/wt; OUT=claude/ci-results-$ID; REF=9cf992c462be057cda5f42ee45891b205cdca3b5
GL=INPUT,SKIS,SKISEL,PANEL,PANELGEAR,UISMOKE,GEAR,GEARFALL,RETRACT,FLAPS,SIMWORKER,PILOTACT,COMMITHYGIENE,BUILT; L="node tools/run_gates.js --only=$GL --jobs=2"
G=/sys/fs/cgroup/memory/$(grep memory /proc/self/cgroup | cut -d: -f3); oc() { awk '/oom_kill /{print $2}' $G/memory.oom_control 2>/dev/null; }
exec 9>$S/wt.lock; flock 9; mkdir -p $O; echo "START $ID $(date -u +%T)"
cd /workspace/DeGaRoR.github.io && git fetch -q origin $REF || { echo "REF MISSING $ID"; exit 2; }
cd $W && git config core.autocrlf false && git reset -q --hard && git clean -qfdx -e node_modules && git checkout -q --detach $REF || { echo "checkout failed $ID"; exit 3; }
echo "$L" > $O/lines.txt
{ echo "job: $ID (A0 Integration, from A0's fork A0-SKIS: the branch side; the master side is on WORKER-5)"; echo "ref: $REF (claude/a0-skis; no (built) commit yet - card hold - so BUILT may be red) in $W"
  echo "cmd (from flyDiy, exactly as given, capped at 4 h outside): $L - no --no-build, so run_gates builds first (in the worktree, never committed)"
  echo "a gate whose section shows a killed child or has no GATE line runs once more alone: node tools/run_gates.js --no-build --jobs=1 --verbose --only=<GATE> (L01_rerun_<GATE>.log)"; echo "start: $(date -u +%FT%TZ)"; } > $O/meta.txt
. $S/hchk.sh; hc $W $REF
TT="$ID (A0 Integration): ref $REF (claude/a0-skis); the job's command from flyDiy/ (lines.txt)"
F=$O/L01.log; k0=$(oc); ( cd $W/flyDiy && echo "===== LINE 1/1 $(date -u +%FT%TZ): cd flyDiy && $L" && $S/cap.sh 14400 "$L"; echo "===== EXIT $? $(date -u +%FT%TZ)" ) > $F 2>&1; echo "memory kills during the line: $(( $(oc) - k0 ))" >> $O/meta.txt
for g in $(echo $GL | tr , ' '); do s=$(awk -v h="=== $g ===" '$0==h{f=1;next} /^=== [^ ]+ ===$/{f=0} f' $F)
  if ! grep -qE "^GATE $g: " $F || echo "$s" | grep -qiE 'exit null|SIGKILL|signal|out of memory|heap limit'; then
  ( cd $W/flyDiy && echo "===== ALONE AGAIN $(date -u +%FT%TZ): node tools/run_gates.js --no-build --jobs=1 --verbose --only=$g" && $S/cap.sh 14400 "node tools/run_gates.js --no-build --jobs=1 --verbose --only=$g"; echo "===== EXIT $? $(date -u +%FT%TZ)" ) > $O/L01_rerun_$g.log 2>&1; fi; done
echo "end: $(date -u +%FT%TZ)" >> $O/meta.txt; V=$(python3 $S/gsum.py $O $O/lines.txt "$TT" final)
for g in $(echo $GL | tr , ' '); do f=$F; [ -f $O/L01_rerun_$g.log ] && f=$O/L01_rerun_$g.log; grep -E "^GATE $g: " $f | grep -q FAIL || continue
  { echo; echo "== $g FAIL: the last 40 lines of its section ($(basename $f)):"; awk -v h="=== $g ===" '$0==h{f=1;next} /^=== [^ ]+ ===$/{f=0} f' $f | tail -40; } >> $O/summary.txt; done
$S/push3.sh $ID $OUT $REF $O " $V" >/dev/null 2>&1; echo "$ID pushed ($V) $(date -u +%T)"; echo "DONE $ID"; echo "END $ID $(date -u +%T)"
