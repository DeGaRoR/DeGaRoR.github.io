#!/bin/bash
# a0-labwater-m1 (A0 Integration, Lab water lane WS-476): build (uncommitted), then 18 + 2 gates in 2 batches from the repo root on master 28eb53644 (the master side of a by-name compare); push after every batch; killed / GATE-less gates once more alone
S=${W2S:?}; ID=a0-labwater-m1; O=$S/out-$ID; W=/workspace/wt; OUT=claude/ci-results-$ID; REF=28eb53644d1633992c9a4fd50a2f758dd4221a6e
G=/sys/fs/cgroup/memory/$(grep memory /proc/self/cgroup | cut -d: -f3); oc() { awk '/oom_kill /{print $2}' $G/memory.oom_control 2>/dev/null; }
exec 9>$S/wt.lock; flock 9; mkdir -p $O; echo "START $ID $(date -u +%T)"
cd /workspace/DeGaRoR.github.io && git fetch -q origin $REF || { echo "REF MISSING $ID"; exit 2; }
cd $W && git config core.autocrlf false && git reset -q --hard && git clean -qfdx -e node_modules && git checkout -q --detach $REF || { echo "checkout failed $ID"; exit 3; }
R="node --max-old-space-size=4096 flyDiy/tools/run_gates.js --no-build --jobs=3 --only="
printf "%s\n" "${R}TESTFIELD,WORKSHOP,PHONETRIP,FLOATS,FLOATSCLASSIC,FLOATLETTERS,FLOATKIT,HYDRODYN,WATER,WATERDAMP,WATERRAMP,STRIPSURF,SKIS,STOL,WORLD,HYDRO,BEAMSIMD,COMMITHYGIENE" "${R}SEAPLANE,FLOATSCLASSIC-WATER" > $O/lines.txt
{ echo "job: $ID (A0 Integration, from A0's fork: the Lab water lane, WS-476; the master side for a by-name compare)"; echo "ref: $REF (origin/master, cand7; built here as asked: node flyDiy/tools/build.js, never committed) in $W"
  echo "cmd from the repo root, in 2 batches, --jobs=3 (nproc 4 - 1), each capped at 4 h outside: lines.txt"; echo "a gate whose section shows a killed child or has no GATE line runs once more alone (--jobs=1): L<NN>_rerun_<GATE>.log"; echo "start: $(date -u +%FT%TZ)"; } > $O/meta.txt
. $S/hchk.sh; hc $W $REF
( cd $W && echo "===== BUILD $(date -u +%FT%TZ): node flyDiy/tools/build.js" && $S/cap.sh 1800 "node flyDiy/tools/build.js"; echo "===== EXIT $? $(date -u +%FT%TZ)" ) > $O/build.log 2>&1; echo "build: $(tail -1 $O/build.log)" >> $O/meta.txt
TT="$ID (A0 Integration): ref $REF (origin/master, cand7), built here first (not committed); 2 batches from the repo root (lines.txt)"
if ! tail -1 $O/build.log | grep -q 'EXIT 0 '; then python3 $S/gsum.py $O $O/lines.txt "$TT" "STOPPED $ID: the build failed (build.log); no gate run" >/dev/null; $S/push3.sh $ID $OUT $REF $O " (build failed) FAIL" >/dev/null 2>&1; echo "STOPPED $ID build"; echo "END $ID $(date -u +%T)"; exit 4; fi
i=0; while IFS= read -r L; do i=$((i+1)); n=$(printf %02d $i); F=$O/L$n.log; k0=$(oc)
  ( cd $W && echo "===== LINE $i/2 $(date -u +%FT%TZ): $L" && $S/cap.sh 14400 "$L"; echo "===== EXIT $? $(date -u +%FT%TZ)" ) > $F 2>&1; echo "line $i: memory kills $(( $(oc) - k0 ))" >> $O/meta.txt
  for g in $(echo "$L" | grep -oE -- '--only=[^ ]+' | cut -d= -f2 | tr , ' '); do s=$(awk -v h="=== $g ===" '$0==h{f=1;next} /^=== [^ ]+ ===$/{f=0} f' $F)
    if ! grep -qE "^GATE $g: " $F || echo "$s" | grep -qiE 'exit null|SIGKILL|signal|out of memory|heap limit'; then
      ( cd $W && echo "===== ALONE AGAIN $(date -u +%FT%TZ): ${R%--jobs=3 --only=}--jobs=1 --verbose --only=$g" && $S/cap.sh 14400 "${R%--jobs=3 --only=}--jobs=1 --verbose --only=$g"; echo "===== EXIT $? $(date -u +%FT%TZ)" ) > $O/L${n}_rerun_$g.log 2>&1; fi; done
  python3 $S/gsum.py $O $O/lines.txt "$TT" "$ID: batch $i/2 in $(date -u +%T)" >/dev/null; $S/push3.sh $ID $OUT $REF $O " (batch $i/2)" >/dev/null 2>&1; echo "$ID pushed (batch $i/2) $(date -u +%T)"
done < $O/lines.txt
echo "end: $(date -u +%FT%TZ)" >> $O/meta.txt; V=$(python3 $S/gsum.py $O $O/lines.txt "$TT" final)
$S/push3.sh $ID $OUT $REF $O " $V" >/dev/null 2>&1; echo "$ID pushed ($V) $(date -u +%T)"; echo "DONE $ID"; echo "END $ID $(date -u +%T)"
