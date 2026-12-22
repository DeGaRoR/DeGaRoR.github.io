#!/bin/bash
# b1.sh <id> <sha> <branch text> <from text> <gates>: build (node flyDiy/tools/build.js, never committed), then one line from the repo root:
#   node --max-old-space-size=2048 flyDiy/tools/run_gates.js --no-build --jobs=2 --only=<gates>; killed / GATE-less gates once more alone (--jobs=1); push the log and the GATE table
S=${W2S:?}; ID=$1; REF=$2; BR=$3; FROM=$4; GL=$5; O=$S/out-$ID; W=/workspace/wt; OUT=claude/ci-results-$ID
P="node --max-old-space-size=2048 flyDiy/tools/run_gates.js --no-build"; L="$P --jobs=2 --only=$GL"
G=/sys/fs/cgroup/memory/$(grep memory /proc/self/cgroup | cut -d: -f3); oc() { awk '/oom_kill /{print $2}' $G/memory.oom_control 2>/dev/null; }
exec 9>$S/wt.lock; flock 9; mkdir -p $O; echo "START $ID $(date -u +%T)"
cd /workspace/DeGaRoR.github.io && git fetch -q origin $REF || { echo "REF MISSING $ID"; exit 2; }
cd $W && git config core.autocrlf false && git reset -q --hard && git clean -qfdx -e node_modules && git checkout -q --detach $REF || { echo "checkout failed $ID"; exit 3; }
echo "$L" > $O/lines.txt
{ echo "job: $ID ($FROM)"; echo "ref: $REF ($BR) in $W"; echo "build first, as asked: node flyDiy/tools/build.js in the worktree; never committed or pushed"
  echo "cmd (from the repo root, capped at 4 h outside): $L"; echo "a gate whose section shows a killed child or has no GATE line runs once more alone (--jobs=1): L01_rerun_<GATE>.log"; echo "start: $(date -u +%FT%TZ)"; } > $O/meta.txt
. $S/hchk.sh; hc $W $REF
( cd $W && echo "===== BUILD $(date -u +%FT%TZ): node flyDiy/tools/build.js" && $S/cap.sh 1800 "node flyDiy/tools/build.js"; echo "===== EXIT $? $(date -u +%FT%TZ)" ) > $O/build.log 2>&1; echo "build: $(tail -1 $O/build.log)" >> $O/meta.txt
TT="$ID ($FROM): ref $REF ($BR), built here first (not committed); one line from the repo root (lines.txt)"
if ! tail -1 $O/build.log | grep -q 'EXIT 0 '; then python3 $S/gsum.py $O $O/lines.txt "$TT" "STOPPED $ID: the build failed (build.log); no gate run" >/dev/null; $S/push3.sh $ID $OUT $REF $O " (build failed) FAIL" >/dev/null 2>&1; echo "STOPPED $ID build"; echo "END $ID $(date -u +%T)"; exit 4; fi
F=$O/L01.log; k0=$(oc); ( cd $W && echo "===== LINE 1/1 $(date -u +%FT%TZ): $L" && $S/cap.sh ${B1CAP:-14400} "$L"; echo "===== EXIT $? $(date -u +%FT%TZ)" ) > $F 2>&1; echo "memory kills during the line: $(( $(oc) - k0 ))" >> $O/meta.txt
for g in $(echo $GL | tr , ' '); do s=$(awk -v h="=== $g ===" '$0==h{f=1;next} /^=== [^ ]+ ===$/{f=0} f' $F)
  if ! grep -qE "^GATE $g: " $F || echo "$s" | grep -qiE 'exit null|SIGKILL|signal|out of memory|heap limit'; then
  ( cd $W && echo "===== ALONE AGAIN $(date -u +%FT%TZ): $P --jobs=1 --verbose --only=$g" && $S/cap.sh 14400 "$P --jobs=1 --verbose --only=$g"; echo "===== EXIT $? $(date -u +%FT%TZ)" ) > $O/L01_rerun_$g.log 2>&1; fi; done
echo "end: $(date -u +%FT%TZ)" >> $O/meta.txt; V=$(python3 $S/gsum.py $O $O/lines.txt "$TT" final)
python3 $S/frows_all.py $F >> $O/summary.txt; for r in $O/L01_rerun_*.log; do [ -f $r ] && { g=${r##*_rerun_}; g=${g%.log}; python3 $S/frows_all.py $r | sed "1s/.*/\nFAIL rows of the run alone ($g):/"; } >> $O/summary.txt; done
$S/push3.sh $ID $OUT $REF $O " $V" >/dev/null 2>&1; echo "$ID pushed ($V) $(date -u +%T)"; echo "DONE $ID"; echo "END $ID $(date -u +%T)"
