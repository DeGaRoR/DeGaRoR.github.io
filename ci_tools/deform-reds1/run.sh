#!/bin/bash
# [CLOUD] DEFORM deform-reds1 (A0 25 Dec): the PHYSICS trial's early reds - SKIS row 1's cause per build at each commit
# point of the trial's first parent, the DMG gates on the trial as is and with every build unsized, the Beaver's VA.
# Run from the repo root on claude/scratch-deform-reds1; writes ci/deform-reds1/ (summary.txt first line DONE/FAIL).
R=$(pwd); D=$(mktemp -d); T=$R/ci_tools/deform-reds1; O=$R/ci/deform-reds1; mkdir -p $O; : > $O/table.txt
W=$(mktemp -d)/wt; git worktree add -q --detach $W f1b796d932 || { echo "FAIL worktree" > $O/summary.txt; exit 1; }
cd $W
for P in 88761dc5ad c992e4ef79 4d0145d131 9b2a3586f1 3686555af0 ba97f058c6 c6737b9030 9de0dae54c 4e52e8036a 4117ae1b5b f1b796d932; do
  git checkout -q -f --detach $P || { echo "CHECKOUT FAIL $P" >> $O/table.txt; continue; }
  [ "$(git rev-parse --short=10 HEAD)" = "$P" ] || { echo "HEAD MISMATCH $P" >> $O/table.txt; continue; }
  (cd flyDiy && node tools/build.js > $O/build_$P.txt 2>&1) || { echo "BUILD FAIL $P" >> $O/table.txt; continue; }
  echo "== $P $(git log -1 --format=%s | cut -c1-90)" >> $O/table.txt
  (cd flyDiy && node $T/defdump.js $D/def_$P >> $O/table.txt 2>&1)
done
node $T/defdiff.js $D/def_88761dc5ad $D/def_f1b796d932 > $O/diff_master_trial.txt 2>&1
cd flyDiy
for G in _dmg_instruments_check.js _dmg_skin_check.js _dmg_settle_check.js; do
  node tools/$G > $O/gate_${G%.js}.txt 2>&1; echo "$G rc $?" >> $O/table.txt
  NODE_OPTIONS="-r $T/unsized_preload.js" node tools/$G > $O/gate_${G%.js}_unsized.txt 2>&1; echo "$G UNSIZED rc $?" >> $O/table.txt
done
node $T/va.js > $O/beaver_va.txt 2>&1; echo "va rc $?" >> $O/table.txt
cd $R; git worktree remove --force $W
n=$(grep -c "^== " $O/table.txt); echo "DONE deform-reds1: $n/11 points dumped; gates + VA in table.txt" > $O/summary.txt
cat $O/table.txt >> $O/summary.txt
