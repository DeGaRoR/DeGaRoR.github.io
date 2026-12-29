#!/bin/bash
# [CLOUD] DEFORM deform-obstarm2 (WS-768, round 2). Round 1 (claude/ci-results-deform-obstarm bd880c8c02) failed TREEHIT, DMGNOSE and
# TREECRASH on a slip of the refactor: trunkFrame still read its own v2 (now frameBox's) for propTrunk - a ReferenceError in any world
# with trees. The fix: frameBox keeps the fastest node's speed (_fbV), propTrunk reads it - the same number. Node only, ~2 h.
#   1. the BASE (1733560589's 30_solver laid over, built FIRST): the Super Petrel's TREECRASH part a (the load test failed in round 1's
#      candidate; the garage rig has no world, so the change cannot reach it - this run shows whether the base fails it too)
#   2. the CANDIDATE (this ref, built LAST): tools/_dmg_eqv.js, the 7 modes, 4 shards two at a time, compared with round 1's candidate
#      (prev_eqv_cand.jsonl, beside this script): must be IDENTICAL, all 446 rows (no eqv world has trees: the fix is inert there)
#   3. run_gates --no-build on the candidate: COMMITHYGIENE OBSTACLE TREEHIT ARMLOAD RESTCAREFUL DMGNOSE HANGAR, then TREECRASH and
#      STANDYIELD (sharded)
# Deletes nothing (the laid-over solver is checked out again before the candidate's build).
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
R=$(pwd); O=$R/ci/deform-obstarm2; mkdir -p $O; : > $O/steps.txt
E=$R/flyDiy/tools/_dmg_eqv.js; M=stand,tilt,crash,dive,nearcar,crashcar,divecar; ROWS=446; PREV=$R/ci_tools/deform-obstarm2/prev_eqv_cand.jsonl
echo "HEAD $(git rev-parse --short=10 HEAD) parent $(git rev-parse --short=10 HEAD~1) solver $(git rev-parse --short=10 HEAD:flyDiy/src/core/30_solver.js) base solver $(git rev-parse --short=10 1733560589:flyDiy/src/core/30_solver.js) prev $(git hash-object $PREV | cut -c1-10) $(wc -l < $PREV) lines" >> $O/steps.txt
FAILS=0
eqv() {   # eqv <name> <modes> [params]
  local P=""; [ -n "$3" ] && P="--params=$3"
  for pair in "0 1" "2 3"; do for s in $pair; do (timeout 5400 node $E --shard=$s/4 --modes=$2 $P > $O/eqv_$1_$s.jsonl 2> $O/eqv_$1_$s.err; echo "  eqv $1 $s/4 rc $? $(date +%T) $(wc -l < $O/eqv_$1_$s.jsonl) lines" >> $O/steps.txt) & done; wait; done
  cat $O/eqv_$1_[0-3].jsonl > $O/eqv_$1.jsonl
}
summ() { { echo "$1 deform-obstarm2"; cat $O/steps.txt; [ -f $O/petrel_base.txt ] && { echo "== petrel_base (the base's part a)"; grep -E "ok |FAIL|load test|Error" $O/petrel_base.txt | cut -c1-300 | head -20; };
  [ -f $O/cmp_prev_cand.txt ] && { echo "== cmp_prev_cand"; head -60 $O/cmp_prev_cand.txt | cut -c1-300; };
  for f in $O/gates_h.txt $O/gates_a.txt $O/gates_b.txt; do [ -f $f ] && { echo "== $(basename $f)"; grep -E "^GATE|  FAIL|^FAIL|NO VERDICT|Error" $f | cut -c1-260 | head -60; }; done;
  for f in $O/*.err; do [ -s $f ] && { echo "== $(basename $f)"; head -3 $f | cut -c1-300; }; done; } > $O/summary.txt; }
cd flyDiy
# 1. the base, built first: the Super Petrel's part a
git -C $R show 1733560589:flyDiy/src/core/30_solver.js > src/core/30_solver.js
rm -rf tools/.joincache; timeout 1800 node tools/build.js > $O/build_base.txt 2>&1; RB=$?; echo "base build rc $RB $(date +%T) solver $(git hash-object src/core/30_solver.js | cut -c1-10)" >> $O/steps.txt
[ $RB = 0 ] || FAILS=$((FAILS+1))
timeout 3600 node tools/_treecrash_check.js --build petrel --part a > $O/petrel_base.txt 2>&1; echo "petrel part a on the base rc $? $(date +%T) (read, not judged)" >> $O/steps.txt
# 2. the candidate, built last
git -C $R checkout -- flyDiy/src/core/30_solver.js
rm -rf tools/.joincache; timeout 1800 node tools/build.js > $O/build_cand.txt 2>&1; RC=$?; echo "cand build rc $RC $(date +%T) solver $(git hash-object src/core/30_solver.js | cut -c1-10)" >> $O/steps.txt
[ $RC = 0 ] || FAILS=$((FAILS+1))
eqv cand $M
timeout 120 node $E --compare $PREV $O/eqv_cand.jsonl --rows=$ROWS > $O/cmp_prev_cand.txt 2>&1; RP=$?; echo "cmp round-1 cand / cand rc $RP $(tail -1 $O/cmp_prev_cand.txt) (must be IDENTICAL)" >> $O/steps.txt
[ $RP = 0 ] || FAILS=$((FAILS+1))
grep -q "^EQV: IDENTICAL" $O/cmp_prev_cand.txt || { FAILS=$((FAILS+1)); echo "  NOT IDENTICAL to round 1's candidate" >> $O/steps.txt; }
cd $R; summ "PARTIAL (eqv done, gates running)"; cd flyDiy
# 3. the gates, on the candidate's build
# (REDS 29 Dec: run_gates' spawn cap is 1800 s a gate - DMGNOSE and TREECRASH's shards pass it on a worker at --jobs=2 and die with NO
# VERDICT; COMMITHYGIENE first on the clean tree, then a copy capped at 10800 s, --jobs=1)
timeout 1800 node tools/run_gates.js --no-build --jobs=1 --verbose --only=COMMITHYGIENE > $O/gates_h.txt 2>&1; RH=$?; echo "gates COMMITHYGIENE rc $RH $(date +%T)" >> $O/steps.txt
sed "s/job.gate.timeout || 1800_000/job.gate.timeout || 10800_000/" tools/run_gates.js > tools/run_gates_long.js
grep -q "job.gate.timeout || 10800_000" tools/run_gates_long.js || { FAILS=$((FAILS+1)); echo "  run_gates_long: the cap was not replaced" >> $O/steps.txt; }
timeout 14400 node tools/run_gates_long.js --no-build --jobs=1 --verbose --only=OBSTACLE,TREEHIT,ARMLOAD,RESTCAREFUL,DMGNOSE,HANGAR > $O/gates_a.txt 2>&1; RA=$?; echo "gates A rc $RA $(date +%T)" >> $O/steps.txt
timeout 14400 node tools/run_gates_long.js --no-build --jobs=1 --verbose --only=TREECRASH,STANDYIELD > $O/gates_b.txt 2>&1; RG=$?; echo "gates B rc $RG $(date +%T)" >> $O/steps.txt
[ $RH = 0 ] || FAILS=$((FAILS+1)); [ $RA = 0 ] || FAILS=$((FAILS+1)); [ $RG = 0 ] || FAILS=$((FAILS+1))
cd $R
ST=DONE; [ $FAILS = 0 ] || ST=FAIL
echo "fails $FAILS" >> $O/steps.txt
summ $ST; cat $O/summary.txt; [ $ST = DONE ]
