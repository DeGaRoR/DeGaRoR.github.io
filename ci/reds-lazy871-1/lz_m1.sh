#!/bin/bash
# lz_m1.sh <job worktree>: M1 = a cp -a COPY of the worktree, the one line inserted, LAZY alone in the copy; nothing committed; the copy removed after
W=$1; M=/workspace/wt-mut-lazy871-1; O=$W/ci/reds-lazy871-1; S=/tmp/claude-0/s/347597138356/scratchpad
rm -rf $M; cp -a $W $M || { echo "M1: copy failed" | tee $O/M1_mutant.txt; exit 1; }
python3 $S/lz_mut.py $M/flyDiy/tools/_lazy_check.js > $O/M1_mutant.txt 2>&1 || { echo "M1: anchor line not found exactly once - not run" | tee -a $O/M1_mutant.txt; rm -rf $M; exit 1; }
( cd $M/flyDiy && node --check tools/_lazy_check.js && echo "node --check (mutant) ok" ) >> $O/M1_mutant.txt 2>&1
diff -U1 $W/flyDiy/tools/_lazy_check.js $M/flyDiy/tools/_lazy_check.js >> $O/M1_mutant.txt
echo "M1 copy: a plain cp -a of the worktree; only tools/_lazy_check.js edited (the diff above); no git command run in it, nothing committed" >> $O/M1_mutant.txt
cat $O/M1_mutant.txt
bash $S/lz_one.sh $M/flyDiy LAZY $O/M1_LAZY.log
rm -rf $M; echo "M1 copy removed"
