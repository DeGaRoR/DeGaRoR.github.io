#!/bin/bash
# reds-full8d-2 (* A0 REDS: the fresh full count of master): every line of full8d/reds-full8d-2.txt (claude/reds-full-jobs 3dfee2d61) from flyDiy/ on master 8dec759d6 (BUILT, no build), alone, push after every line; no base step
S=${W2S:?}; ID=reds-full8d-2; O=$S/out-$ID; W=/workspace/wt; WB=/workspace/wtfix; OUT=claude/ci-results-$ID
REF=8dec759d69ab53a0ca2d5745bd10ef3e4429c302; LB=3dfee2d6196a2dbecc3419bb99d4c23badd95bb5; P=$S/rf8d2.progress
G=/sys/fs/cgroup/memory/$(grep memory /proc/self/cgroup | cut -d: -f3); oc() { awk '/oom_kill /{print $2}' $G/memory.oom_control 2>/dev/null; }
exec 9>$S/wt.lock; flock 9; exec 8>$S/wtfix.lock; flock 8
mkdir -p $O; echo "START $ID $(date -u +%T)"
cd /workspace/DeGaRoR.github.io && git fetch -q origin $REF $LB || { echo "REF MISSING $ID"; exit 2; }
git show $LB:full8d/reds-full8d-2.txt > $O/reds-full8d-2.txt; git show $LB:full8d/README.txt > $O/README.txt
cd $W && git config core.autocrlf false && git reset -q --hard && git clean -qfdx -e node_modules && git checkout -q --detach $REF || { echo "checkout failed $ID"; exit 3; }
mapfile -t LN < <(grep -v '^#' $O/reds-full8d-2.txt | grep -v '^[[:space:]]*$'); N=${#LN[@]}
{ echo "job: $ID"; echo "ref: $REF (origin/master after hotfix 2, BUILT: no build step) in $W"; echo "list: full8d/reds-full8d-2.txt from claude/reds-full-jobs 3dfee2d61 ($N lines); README.txt beside it"; echo "start: $(date -u +%FT%TZ)"; echo "node: $(node -v); nproc $(nproc)"
  echo "each line run with bash from $W/flyDiy, in order, capped at 4 h a line; logs L<NN>.log; a gate with no GATE line or killed for memory: once more alone --jobs=1, L<NN>_rerun_<GATE>.log"
  echo "one lane: both worktree locks held for the whole job, nothing else runs; HEAD checked and origin/master fetched before line 1 (hchk); line 1 makes tools/run_gates_long.js (never committed) and is redone on any restart"; } >> $O/meta.txt
. $S/hchk.sh; hc $W $REF
sm() { python3 $S/rf8dsum.py $O "$@"; }
for ((i=1;i<=N;i++)); do L="${LN[$((i-1))]}"; F=$O/L$(printf %02d $i).log
  [ $i -gt 1 ] && grep -qx $i $P 2>/dev/null && continue
  k0=$(oc); ( cd $W/flyDiy && echo "===== LINE $i/$N $(date -u +%FT%TZ): $L" && $S/cap.sh 14400 "$L"; echo "===== EXIT $? $(date -u +%FT%TZ)" ) > $F 2>&1; k1=$(oc)
  echo "$i $((k1-k0))" >> $O/oom.txt
  if { echo "$L" | grep -q "writeFileSync('tools/run_gates_long.js'" && [ ! -s $W/flyDiy/tools/run_gates_long.js ]; }; then sm "STOPPED $ID: line $i failed ($(tail -1 $F)); nothing else run"; $S/push3.sh $ID $OUT $REF $O " (stopped: line $i)" >/dev/null 2>&1; echo "STOPPED $ID line $i"; echo "END $ID $(date -u +%T)"; exit 4; fi
  GL=$(echo "$L" | grep -oE -- '--only=[^ ]+' | cut -d= -f2 | tr , ' ')
  for g in $GL; do sec=$(awk -v h="=== $g ===" '$0==h{f=1;next} /^=== [^ ]+ ===$/{f=0} f' $F)
    if ! grep -qE "^GATE $g: " $F || { [ $((k1-k0)) -gt 0 ] && echo "$sec" | grep -qiE 'SIGKILL|exit code null|exit null|signal|out of memory|heap limit'; }; then
      ( cd $W/flyDiy && echo "===== ALONE AGAIN $(date -u +%FT%TZ): node tools/run_gates_long.js --no-build --jobs=1 --verbose --only=$g" && $S/cap.sh 14400 "node tools/run_gates_long.js --no-build --jobs=1 --verbose --only=$g"; echo "===== EXIT $? $(date -u +%FT%TZ)" ) > $O/L$(printf %02d $i)_rerun_$g.log 2>&1; fi; done
  sm "$ID: line $i/$N in $(date -u +%T)"; $S/push3.sh $ID $OUT $REF $O " (line $i/$N)" >/dev/null 2>&1; echo $i >> $P; echo "$ID pushed (line $i/$N) $(date -u +%T)"
done
echo "lines end: $(date -u +%FT%TZ)" >> $O/meta.txt
echo "end: $(date -u +%FT%TZ)" >> $O/meta.txt; sm final; $S/push3.sh $ID $OUT $REF $O " REDS FULL 2 DONE" >/dev/null 2>&1; echo "$ID pushed (done) $(date -u +%T)"; touch $S/done/$ID; echo "DONE $ID"; echo "END $ID $(date -u +%T)"
