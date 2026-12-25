#!/bin/bash
# [CLOUD] DEFORM deform-reds2 (REDS 25 Dec): ENERGYBASE's carbon case and etrainer's -8.6 kg - named at the skin-shear pair?
R=$(pwd); T=$R/ci_tools/deform-reds2; O=$R/ci/deform-reds2; mkdir -p $O; : > $O/table.txt
W=$(mktemp -d)/wt; git worktree add -q --detach $W 88761dc5ad || { echo "FAIL worktree" > $O/summary.txt; exit 1; }
cd $W
for P in 88761dc5ad 275d762eec c4a525f10c bee9695fa4 4d0145d131 9b2a3586f1 f1b796d932; do
  git checkout -q -f --detach $P || { echo "CHECKOUT FAIL $P" >> $O/table.txt; continue; }
  (cd flyDiy && node tools/build.js > $O/build_$P.txt 2>&1) || { echo "BUILD FAIL $P" >> $O/table.txt; continue; }
  echo "== $P $(git log -1 --format=%s | cut -c1-90)" >> $O/table.txt
  (cd flyDiy && node $T/kg.js >> $O/table.txt 2>&1)
  (cd flyDiy && node tools/_energy_base.js > $O/energy_$P.txt 2>&1; echo "ENERGYBASE rc $?" >> $O/table.txt; grep -i "carbon" $O/energy_$P.txt | cut -c1-200 | head -6 >> $O/table.txt)
done
cd $R; git worktree remove --force $W
echo "DONE deform-reds2: $(grep -c '^== ' $O/table.txt)/7 points" > $O/summary.txt; cat $O/table.txt >> $O/summary.txt
