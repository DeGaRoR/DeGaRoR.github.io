#!/bin/bash
# run from the job worktree: waits for /tmp/claude-0/s/347597138356/scratchpad/q/cand3_gates.txt (one gate per line, written by me from ci/cand-3-WN/for-w1.txt, TREESHEETS left out), runs each alone, then TREESHEETS last; push after each
WT=$PWD; O=$WT/ci/cand-3-WP
until [ -s /tmp/claude-0/s/347597138356/scratchpad/q/cand3_gates.txt ]; do sleep 10; done
cp /tmp/claude-0/s/347597138356/scratchpad/q/cand3_gates.txt $O/gates_from_for-w1.txt
for g in $(cat /tmp/claude-0/s/347597138356/scratchpad/q/cand3_gates.txt) TREESHEETS; do
  ( cd $WT/flyDiy && node tools/run_gates_long.js --no-build --jobs=1 --verbose --only=$g > $O/$g.log 2>&1; echo "$g exit $?" | tee -a $O/$g.log; grep -E "^GATE $g:|^$g +(PASS|FAIL)" $O/$g.log )
  bash /tmp/claude-0/s/347597138356/scratchpad/q/fbpush.sh $WT cand-3-WP "after $g"
done
