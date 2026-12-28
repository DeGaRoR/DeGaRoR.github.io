#!/bin/bash
# deform-obstarm PART 4 of 5 (WORKER-2): ci_tools/deform-obstarm/run.sh (2d04b3e33) line for line, cut at its stage boundaries (4: eqv mut, the compares, PARTIAL) because the whole job (~2-3 h) outlasts the 2-hour cap of one task here. Added: FAILS carried between parts in $O/w2_fails; parts 2-5 drop the steps.txt truncation and the HEAD line.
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
echo $FAILS > $O/w2_fails  # WORKER-2: carried to the next part
