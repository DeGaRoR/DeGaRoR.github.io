#!/bin/bash
# deform-obstarm PART 2 of 5 (WORKER-2): ci_tools/deform-obstarm/run.sh (2d04b3e33) line for line, cut at its stage boundaries (2: the candidate build and eqv cand) because the whole job (~2-3 h) outlasts the 2-hour cap of one task here. Added: FAILS carried between parts in $O/w2_fails; parts 2-5 drop the steps.txt truncation and the HEAD line.
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
R=$(pwd); O=$R/ci/deform-obstarm; mkdir -p $O
E=$R/flyDiy/tools/_dmg_eqv.js; M=stand,tilt,crash,dive,nearcar,crashcar,divecar; ROWS=446
FAILS=0
eqv() {   # eqv <name> <modes> [params]
  local P=""; [ -n "$3" ] && P="--params=$3"
  for pair in "0 1" "2 3"; do for s in $pair; do (timeout 5400 node $E --shard=$s/4 --modes=$2 $P > $O/eqv_$1_$s.jsonl 2> $O/eqv_$1_$s.err; echo "  eqv $1 $s/4 rc $? $(date +%T) $(wc -l < $O/eqv_$1_$s.jsonl) lines" >> $O/steps.txt) & done; wait; done
  cat $O/eqv_$1_[0-3].jsonl > $O/eqv_$1.jsonl
}
summ() { { echo "$1 deform-obstarm"; cat $O/steps.txt; for f in cmp_base_cand cmp_base_ctl cmp_cand_mut; do [ -f $O/$f.txt ] && { echo "== $f"; head -120 $O/$f.txt | cut -c1-300; }; done;
  for f in $O/gates_a.txt $O/gates_b.txt; do [ -f $f ] && { echo "== $(basename $f)"; grep -E "^GATE|  FAIL|^FAIL|NO VERDICT" $f | cut -c1-260 | head -60; }; done;
  for f in $O/*.err; do [ -s $f ] && { echo "== $(basename $f)"; head -3 $f | cut -c1-300; }; done; } > $O/summary.txt; }
FAILS=$(cat $O/w2_fails)  # WORKER-2: carried from the part before
cd flyDiy
git -C $R checkout -- flyDiy/src/core/30_solver.js
rm -rf tools/.joincache; timeout 1800 node tools/build.js > $O/build_cand.txt 2>&1; RC=$?; echo "cand build rc $RC $(date +%T) solver $(git hash-object src/core/30_solver.js | cut -c1-10)" >> $O/steps.txt
[ $RC = 0 ] || FAILS=$((FAILS+1))
eqv cand $M
echo $FAILS > $O/w2_fails  # WORKER-2: carried to the next part
