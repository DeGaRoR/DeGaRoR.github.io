#!/bin/bash
# [CLOUD] DEFORM deform-obstarm (WS-768, A0 + Engines 28 Dec: an obstacle arms the frame only when it is IN REACH - its occupied
# cells / pieces within the nodes' box grown by 1 + 2 vmax dtFrame - never because it is in the 15 m list). Node only, ~2 h.
#   1. the BASE (1733560589's 30_solver laid over, built FIRST): tools/_dmg_eqv.js, 7 modes (stand tilt crash dive + nearcar crashcar
#      divecar), 4 shards two at a time
#   2. the CANDIDATE (this ref, built LAST): the same eqv; the same with --params=obstArmOld (THE CONTROL: the old rule on the new
#      core must be the base's bits, every row); --params=obstArmMg0 on crashcar,divecar (THE MUTANT: no margin, no travel - must
#      change some row against the candidate)
#   3. compares: base vs cand (expected: identical but the standing rows near a car, which may only lose yields; 'a' falls),
#      base vs control (IDENTICAL), cand vs mutant (DIFFER)
#   4. run_gates --no-build on the candidate: COMMITHYGIENE OBSTACLE TREEHIT ARMLOAD RESTCAREFUL DMGNOSE HANGAR, then TREECRASH and
#      STANDYIELD (sharded)
# Deletes nothing (the laid-over solver is checked out again before the candidate's build).
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
R=$(pwd); O=$R/ci/deform-obstarm; mkdir -p $O; : > $O/steps.txt
E=$R/flyDiy/tools/_dmg_eqv.js; M=stand,tilt,crash,dive,nearcar,crashcar,divecar; ROWS=446
echo "HEAD $(git rev-parse --short=10 HEAD) parent $(git rev-parse --short=10 HEAD~1) solver $(git rev-parse --short=10 HEAD:flyDiy/src/core/30_solver.js) base solver $(git rev-parse --short=10 1733560589:flyDiy/src/core/30_solver.js)" >> $O/steps.txt
FAILS=0
eqv() {   # eqv <name> <modes> [params]
  local P=""; [ -n "$3" ] && P="--params=$3"
  for pair in "0 1" "2 3"; do for s in $pair; do (timeout 5400 node $E --shard=$s/4 --modes=$2 $P > $O/eqv_$1_$s.jsonl 2> $O/eqv_$1_$s.err; echo "  eqv $1 $s/4 rc $? $(date +%T) $(wc -l < $O/eqv_$1_$s.jsonl) lines" >> $O/steps.txt) & done; wait; done
  cat $O/eqv_$1_[0-3].jsonl > $O/eqv_$1.jsonl
}
summ() { { echo "$1 deform-obstarm"; cat $O/steps.txt; for f in cmp_base_cand cmp_base_ctl cmp_cand_mut; do [ -f $O/$f.txt ] && { echo "== $f"; head -120 $O/$f.txt | cut -c1-300; }; done;
  for f in $O/gates_a.txt $O/gates_b.txt; do [ -f $f ] && { echo "== $(basename $f)"; grep -E "^GATE|  FAIL|^FAIL|NO VERDICT" $f | cut -c1-260 | head -60; }; done;
  for f in $O/*.err; do [ -s $f ] && { echo "== $(basename $f)"; head -3 $f | cut -c1-300; }; done; } > $O/summary.txt; }
cd flyDiy
# 1. the base, built first
git -C $R show 1733560589:flyDiy/src/core/30_solver.js > src/core/30_solver.js
rm -rf tools/.joincache; timeout 1800 node tools/build.js > $O/build_base.txt 2>&1; RB=$?; echo "base build rc $RB $(date +%T) solver $(git hash-object src/core/30_solver.js | cut -c1-10)" >> $O/steps.txt
[ $RB = 0 ] || FAILS=$((FAILS+1))
eqv base $M
# 2. the candidate, built last
git -C $R checkout -- flyDiy/src/core/30_solver.js
rm -rf tools/.joincache; timeout 1800 node tools/build.js > $O/build_cand.txt 2>&1; RC=$?; echo "cand build rc $RC $(date +%T) solver $(git hash-object src/core/30_solver.js | cut -c1-10)" >> $O/steps.txt
[ $RC = 0 ] || FAILS=$((FAILS+1))
eqv cand $M
eqv ctl $M obstArmOld
eqv mut crashcar,divecar obstArmMg0
# 3. the compares
timeout 120 node $E --compare $O/eqv_base.jsonl $O/eqv_cand.jsonl --rows=$ROWS > $O/cmp_base_cand.txt 2>&1; echo "cmp base/cand rc $? $(tail -1 $O/cmp_base_cand.txt)" >> $O/steps.txt
timeout 120 node $E --compare $O/eqv_base.jsonl $O/eqv_ctl.jsonl --rows=$ROWS > $O/cmp_base_ctl.txt 2>&1; RK=$?; echo "cmp base/control rc $RK $(tail -1 $O/cmp_base_ctl.txt) (must be IDENTICAL)" >> $O/steps.txt
[ $RK = 0 ] || FAILS=$((FAILS+1))
grep -E '"m":"(crashcar|divecar)"' $O/eqv_cand.jsonl > $O/eqv_cand_obst.jsonl
timeout 120 node $E --compare $O/eqv_cand_obst.jsonl $O/eqv_mut.jsonl > $O/cmp_cand_mut.txt 2>&1; echo "cmp cand/mutant rc $? $(tail -1 $O/cmp_cand_mut.txt) (must be DIFFER)" >> $O/steps.txt
grep -q "^EQV: DIFFER" $O/cmp_cand_mut.txt || { FAILS=$((FAILS+1)); echo "  THE MUTANT DOES NOT BITE" >> $O/steps.txt; }
# the base/cand compare: a row may differ only if it is a nearcar row that LOST yields; anything else is a breach
B=$(grep -E "^  DIFFER" $O/cmp_base_cand.txt | grep -v " nearcar:" | wc -l); echo "  base/cand: $B differing rows outside nearcar" >> $O/steps.txt
[ "$B" = 0 ] || FAILS=$((FAILS+1))
NB=$(grep -E "^  DIFFER .* nearcar:" $O/cmp_base_cand.txt | sed -E 's/.*: y ([0-9]+) \/ ([0-9]+), b ([0-9]+) \/ ([0-9]+).*/\1 \2 \3 \4/' | awk '!($2 < $1 && $4 == $3)' | wc -l)
NC=$(grep -E "^  DIFFER .* nearcar:" $O/cmp_base_cand.txt | wc -l); echo "  base/cand: $NC nearcar rows differ, $NB of them NOT a pure loss of yields" >> $O/steps.txt
[ "$NB" = 0 ] || FAILS=$((FAILS+1))
grep -E "^  (MISSING|ERR)" $O/cmp_base_cand.txt > /dev/null && FAILS=$((FAILS+1))
cd $R; summ "PARTIAL (eqv done, gates running)"; cd flyDiy
# 4. the gates, on the candidate's build
timeout 7200 node tools/run_gates.js --no-build --jobs=2 --verbose --only=COMMITHYGIENE,OBSTACLE,TREEHIT,ARMLOAD,RESTCAREFUL,DMGNOSE,HANGAR > $O/gates_a.txt 2>&1; RA=$?; echo "gates A rc $RA $(date +%T)" >> $O/steps.txt
timeout 7200 node tools/run_gates.js --no-build --jobs=2 --verbose --only=TREECRASH,STANDYIELD > $O/gates_b.txt 2>&1; RG=$?; echo "gates B rc $RG $(date +%T)" >> $O/steps.txt
[ $RA = 0 ] || FAILS=$((FAILS+1)); [ $RG = 0 ] || FAILS=$((FAILS+1))
cd $R
ST=DONE; [ $FAILS = 0 ] || ST=FAIL
echo "fails $FAILS" >> $O/steps.txt
summ $ST; cat $O/summary.txt; [ $ST = DONE ]
