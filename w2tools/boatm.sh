#!/bin/bash
# a0-boathull-m (A0 Integration, from A0-BOAT): the MASTER side: master 28eb53644 with GATE BOATLAB's new file from 9d9311c70 laid over it (uncommitted), then run_gates (builds itself) --only=<16> --jobs=2, from flyDiy/, exactly the job's command
S=${W2S:?}; ID=a0-boathull-m; O=$S/out-$ID; W=/workspace/wt; OUT=claude/ci-results-$ID; REF=28eb53644d1633992c9a4fd50a2f758dd4221a6e
GL=BOATLAB,HULL,FLOATS,FLOATSCLASSIC,FLOATKIT,FLOATLETTERS,HYDRODYN,HYDRO,SEAPLANE,WATER,WATERDAMP,WATERRAMP,PIERS,PLANELISTS,CARDS,COMMITHYGIENE
C="git fetch -q origin claude/a0-boathull && git checkout 9d9311c7004c4da7ccbfe8e25af47e8c75da203c -- tools/_boatlab_check.js && node tools/run_gates.js --only=$GL --jobs=2"
G=/sys/fs/cgroup/memory/$(grep memory /proc/self/cgroup | cut -d: -f3); oc() { awk '/oom_kill /{print $2}' $G/memory.oom_control 2>/dev/null; }
exec 9>$S/wt.lock; flock 9; mkdir -p $O; echo "START $ID $(date -u +%T)"
cd /workspace/DeGaRoR.github.io && git fetch -q origin $REF && git fetch -q origin 9d9311c7004c4da7ccbfe8e25af47e8c75da203c || { echo "REF MISSING $ID"; exit 2; }
cd $W && git config core.autocrlf false && git reset -q --hard && git clean -qfdx -e node_modules && git checkout -q --detach $REF || { echo "checkout failed $ID"; exit 3; }
echo "node tools/run_gates.js --only=$GL --jobs=2" > $O/lines.txt
{ echo "job: $ID (A0 Integration, from A0-BOAT: the boat-hull fix, the MASTER side)"; echo "ref: $REF (master cand7) in $W, with flyDiy/tools/_boatlab_check.js from 9d9311c70 (claude/a0-boathull) laid over it, never committed"
  echo "cmd (from flyDiy, exactly as given, capped at 4 h outside): $C"; echo "run_gates has no --no-build here, so it builds first (in the worktree, never committed)"
  echo "a gate whose section shows a killed child or has no GATE line runs once more alone: node tools/run_gates.js --no-build --jobs=1 --verbose --only=<GATE> (L01_rerun_<GATE>.log)"; echo "start: $(date -u +%FT%TZ)"; } > $O/meta.txt
. $S/hchk.sh; hc $W $REF
TT="$ID (A0 Integration): master $REF with BOATLAB's file from 9d9311c70 laid over it; the job's command from flyDiy/"
F=$O/L01.log; k0=$(oc); ( cd $W/flyDiy && echo "===== LINE 1/1 $(date -u +%FT%TZ): cd flyDiy && $C" && $S/cap.sh 14400 "$C"; echo "===== EXIT $? $(date -u +%FT%TZ)" ) > $F 2>&1; echo "memory kills during the line: $(( $(oc) - k0 ))" >> $O/meta.txt
echo "tree after the line: $(git -C $W status --short | tr '\n' ';' | cut -c1-300)" >> $O/meta.txt
for g in $(echo $GL | tr , ' '); do s=$(awk -v h="=== $g ===" '$0==h{f=1;next} /^=== [^ ]+ ===$/{f=0} f' $F)
  if ! grep -qE "^GATE $g: " $F || echo "$s" | grep -qiE 'exit null|SIGKILL|signal|out of memory|heap limit'; then
  ( cd $W/flyDiy && echo "===== ALONE AGAIN $(date -u +%FT%TZ): node tools/run_gates.js --no-build --jobs=1 --verbose --only=$g" && $S/cap.sh 14400 "node tools/run_gates.js --no-build --jobs=1 --verbose --only=$g"; echo "===== EXIT $? $(date -u +%FT%TZ)" ) > $O/L01_rerun_$g.log 2>&1; fi; done
( cd $W/flyDiy && echo "===== BOATLAB in full $(date -u +%FT%TZ): node tools/_boatlab_check.js" && $S/cap.sh 3600 "node tools/_boatlab_check.js"; echo "===== EXIT $? $(date -u +%FT%TZ)" ) > $O/boatlab_full.txt 2>&1
echo "end: $(date -u +%FT%TZ)" >> $O/meta.txt; V=$(python3 $S/gsum.py $O $O/lines.txt "$TT" final)
python3 $S/frows_all.py $F >> $O/summary.txt; for r in $O/L01_rerun_*.log; do [ -f $r ] && python3 $S/frows_all.py $r | sed "1s/.*/\nFAIL rows of the run alone ($(basename $r .log | sed 's\/L01_rerun_\/\/')):/" >> $O/summary.txt; done
{ echo; echo "BOATLAB in full (run_gates hides ok rows without --verbose): node tools/_boatlab_check.js from flyDiy/ on the same tree, also in boatlab_full.txt; its B4 rows:"; grep -E '(^|\s)B4' $O/boatlab_full.txt || echo "  (no line with B4)"; echo; echo "boatlab_full.txt, whole:"; cat $O/boatlab_full.txt; } >> $O/summary.txt
$S/push3.sh $ID $OUT $REF $O " $V" >/dev/null 2>&1; echo "$ID pushed ($V) $(date -u +%T)"; echo "DONE $ID"; echo "END $ID $(date -u +%T)"
