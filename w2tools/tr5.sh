#!/bin/bash
# rg-treerows-5 (* World - rocks & ground, TREE-ROWS final gates): 12 gates on A (built, /workspace/wt), then the reds on A but FRAMECOST on B (built, /workspace/wtfix); push after each batch
S=${W2S:?}; ID=rg-treerows-5; O=$S/out-$ID; OUT=claude/ci-results-$ID
A=5a1264c357137af6466e1c492ca6ba86ff76a152; B=b280efcf1eb879d69a120e79fcc52135c5207592
GL=TREEWALK,FRAMECOST,WORLDRENDER,TREES,TREE,BIOME,STAND,COVER,COVERGROW,GREENGRASS,COMMITHYGIENE,RWYTREES
G=/sys/fs/cgroup/memory/$(grep memory /proc/self/cgroup | cut -d: -f3); oc() { awk '/oom_kill /{print $2}' $G/memory.oom_control 2>/dev/null; }
exec 9>$S/wt.lock; flock 9; exec 8>$S/wtfix.lock; flock 8; mkdir -p $O; echo "START $ID $(date -u +%T)"
cd /workspace/DeGaRoR.github.io && git fetch -q origin $A && git fetch -q origin $B || { echo "REF MISSING $ID"; exit 2; }
{ echo "job: $ID (* World - rocks & ground, TREE-ROWS final gates)"; echo "A: $A (claude/tree-rows-1) in /workspace/wt; B: $B (claude/tree-walk-2) in /workspace/wtfix"
  echo "each built with node flyDiy/tools/build.js in its own checkout (never committed); gates from flyDiy/: node tools/run_gates.js --no-build --jobs=2 --verbose --only=<list>; capped at 4 h outside"
  echo "1) A: $GL; 2) B: every gate red on A, FRAMECOST excepted (its B side is in rg-treewalk-2)"; echo "a gate whose section shows a killed child or has no GATE line runs once more alone (--jobs=1): rerun_<side>_<gate>.log"; echo "start: $(date -u +%FT%TZ)"; } > $O/meta.txt
. $S/hchk.sh
run() { local x=$1 w=$2 r=$3 l=$4 g s
  cd $w && git config core.autocrlf false && git reset -q --hard && git clean -qfdx -e node_modules && git checkout -q --detach $r || { echo "checkout failed $ID $x"; exit 3; }
  hc $w $r; ( cd $w && echo "===== BUILD $(date -u +%FT%TZ): node flyDiy/tools/build.js" && $S/cap.sh 1800 "node flyDiy/tools/build.js"; echo "===== EXIT $? $(date -u +%FT%TZ)" ) > $O/build_$x.log 2>&1; echo "build $x: $(tail -1 $O/build_$x.log)" >> $O/meta.txt
  local C="node tools/run_gates.js --no-build --jobs=2 --verbose --only=$l" k0=$(oc); echo "$x cmd: $C" >> $O/meta.txt
  ( cd $w/flyDiy && echo "===== $x $(date -u +%FT%TZ): $C" && $S/cap.sh 14400 "$C"; echo "===== EXIT $? $(date -u +%FT%TZ)" ) > $O/run_$x.log 2>&1; echo "memory kills during $x: $(( $(oc) - k0 ))" >> $O/meta.txt
  for g in $(echo $l | tr , ' '); do s=$(awk -v h="=== $g ===" '$0==h{f=1;next} /^=== [^ ]+ ===$/{f=0} f' $O/run_$x.log)
    if ! grep -qE "^GATE $g: " $O/run_$x.log || echo "$s" | grep -qiE 'exit null|SIGKILL|signal|out of memory|heap limit'; then k0=$(oc)
      ( cd $w/flyDiy && echo "===== ALONE AGAIN $(date -u +%FT%TZ): node tools/run_gates.js --no-build --jobs=1 --verbose --only=$g" && $S/cap.sh 14400 "node tools/run_gates.js --no-build --jobs=1 --verbose --only=$g"; echo "===== EXIT $? $(date -u +%FT%TZ)" ) > $O/rerun_${x}_$g.log 2>&1
      echo "$x $g once more alone: memory kills during it $(( $(oc) - k0 )); $(grep -E "^GATE $g: " $O/rerun_${x}_$g.log | tail -1)" >> $O/meta.txt; fi; done; }
run A /workspace/wt $A $GL
python3 $S/tr5sum.py $O "$ID: batch 1 (A) in $(date -u +%T); B next"; $S/push3.sh $ID $OUT $A $O " (batch 1: A)" >/dev/null 2>&1; echo "$ID pushed (batch 1: A) $(date -u +%T)"
NB=$(python3 $S/tr5sum.py $O --needbase); echo "$NB" > $O/blist.txt; echo "B list: ${NB:-none}" >> $O/meta.txt
[ -n "$NB" ] && run B /workspace/wtfix $B $NB
echo "end: $(date -u +%FT%TZ)" >> $O/meta.txt; python3 $S/tr5sum.py $O final; $S/push3.sh $ID $OUT $A $O " (batch 2: B) DONE" >/dev/null 2>&1; echo "$ID pushed (done) $(date -u +%T)"; echo "DONE $ID"; echo "END $ID $(date -u +%T)"
