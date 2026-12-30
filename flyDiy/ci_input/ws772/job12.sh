#!/bin/bash
# JOB ws772-12 (WS-772, * Planes · seaplanes, SCRATCH): THE BEFORE / AFTER of Deform's boat water cases, one worker, from flyDiy/
# of a fresh worktree at THIS commit (claude/deform-ws772-wip 95fa59dfed + ci_input/ws772/). Node only, reads only, three legs:
#   AFTER      this tree (95fa59dfed): a fresh build, survey2 v3 (21 cards, the FULL thin list), probe10 W0 (be103, the page's
#              own water start: the 0.316 m drop)
#   AFTER-OLD  the same build, survey2 v3 with SURVEY2_CERTWATEROLD=1 (params.certWaterOld): must equal BEFORE (Deform's control)
#   BEFORE     46c25b6488 (the same physics scratch without WS-772) in its own worktree, its own fresh build, survey2 v3 + probe10 W0
# then a text diff BEFORE vs AFTER-OLD (stamp times stripped): EMPTY = the control holds.
# Usage: bash ci_input/ws772/job12.sh <outdir>
mkdir -p "${1:?outdir}"; O=$(cd "$1" && pwd); FD=$(pwd); BEF=46c25b648884d8dc0376a0f20ef7b0fa76adcd53
echo "tree $(git rev-parse HEAD) before $BEF $(date -u +%FT%TZ)" > "$O/exit.txt"
node tools/build.js > "$O/build_after.txt" 2>&1; echo "build_after $?" >> "$O/exit.txt"
timeout 2400 node ci_input/ws772/probe10.js --modes W0 > "$O/page_after.txt" 2>&1; echo "page_after $?" >> "$O/exit.txt"
timeout 9000 node ci_input/ws772/survey2.js "$FD" > "$O/survey_after.txt" 2>&1; echo "survey_after $?" >> "$O/exit.txt"
SURVEY2_CERTWATEROLD=1 timeout 9000 node ci_input/ws772/survey2.js "$FD" > "$O/survey_after_old.txt" 2>&1; echo "survey_after_old $?" >> "$O/exit.txt"
# BEFORE: its own worktree (fetched by its branch if this clone is shallow), the probes copied in
WT="$(cd "$FD/.." && pwd)_ws772_12_before"
git cat-file -e "$BEF^{commit}" 2>/dev/null || git fetch -q origin claude/scratch-deform-phys-tv2b-2 2>/dev/null || git fetch -q --unshallow 2>/dev/null
if git worktree add -f -q --detach "$WT" "$BEF" 2>"$O/before_wt.txt"; then
  mkdir -p "$WT/flyDiy/ci_input/ws772"; cp ci_input/ws772/survey2.js ci_input/ws772/probe10.js "$WT/flyDiy/ci_input/ws772/"
  ( cd "$WT/flyDiy" || exit 1; echo "before tree $(git rev-parse HEAD)" >> "$O/exit.txt"
    node tools/build.js > "$O/build_before.txt" 2>&1; echo "build_before $?" >> "$O/exit.txt"
    timeout 2400 node ci_input/ws772/probe10.js --modes W0 > "$O/page_before.txt" 2>&1; echo "page_before $?" >> "$O/exit.txt"
    timeout 9000 node ci_input/ws772/survey2.js "$(pwd)" > "$O/survey_before.txt" 2>&1; echo "survey_before $?" >> "$O/exit.txt" )
  git worktree remove -f "$WT" 2>/dev/null
else echo "before NO TREE (see before_wt.txt)" >> "$O/exit.txt"; fi
# the control: BEFORE vs AFTER-OLD, stamp times stripped
strip() { sed -E 's/"stamped [0-9]+ ms"/"stamped"/' "$1"; }
if [ -s "$O/survey_before.txt" ] && [ -s "$O/survey_after_old.txt" ]; then
  diff <(strip "$O/survey_before.txt") <(strip "$O/survey_after_old.txt") > "$O/control_diff.txt"; echo "control_diff $? ($(wc -l < "$O/control_diff.txt") lines; 0 = equal)" >> "$O/exit.txt"
fi
echo "ALL DONE $(date -u +%FT%TZ)" >> "$O/exit.txt"
