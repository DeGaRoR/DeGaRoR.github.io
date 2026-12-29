#!/bin/bash
# deform-obstarm2 PART 3 of 4 (WORKER-2): ci_tools/deform-obstarm2/run.sh (45be04f8d) line for line, cut at its stage boundaries (3: COMMITHYGIENE, run_gates_long, gates A) because the whole job (~2 h or more, its gates now --jobs=1) outlasts the 2-hour cap of one task here. Added: FAILS/RH/RA carried between parts in $O/w2_vars; parts 2-4 drop the steps.txt truncation and the HEAD line.
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
R=$(pwd); O=$R/ci/deform-obstarm2; mkdir -p $O
E=$R/flyDiy/tools/_dmg_eqv.js; M=stand,tilt,crash,dive,nearcar,crashcar,divecar; ROWS=446; PREV=$R/ci_tools/deform-obstarm2/prev_eqv_cand.jsonl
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
. $O/w2_vars  # WORKER-2: carried from the part before
cd flyDiy
timeout 1800 node tools/run_gates.js --no-build --jobs=1 --verbose --only=COMMITHYGIENE > $O/gates_h.txt 2>&1; RH=$?; echo "gates COMMITHYGIENE rc $RH $(date +%T)" >> $O/steps.txt
sed "s/job.gate.timeout || 1800_000/job.gate.timeout || 10800_000/" tools/run_gates.js > tools/run_gates_long.js
grep -q "job.gate.timeout || 10800_000" tools/run_gates_long.js || { FAILS=$((FAILS+1)); echo "  run_gates_long: the cap was not replaced" >> $O/steps.txt; }
timeout 14400 node tools/run_gates_long.js --no-build --jobs=1 --verbose --only=OBSTACLE,TREEHIT,ARMLOAD,RESTCAREFUL,DMGNOSE,HANGAR > $O/gates_a.txt 2>&1; RA=$?; echo "gates A rc $RA $(date +%T)" >> $O/steps.txt
declare -p FAILS RH RA 2>/dev/null > $O/w2_vars  # WORKER-2: carried to the next part
