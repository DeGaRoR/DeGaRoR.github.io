#!/usr/bin/env bash
# ci input floor-diag-5 (WS-752, not for merging; read only): the proof of claude/planes-floor-1 ef8c208c13 (app.js
# floorSettle) against its base origin/master 4d5ce1961a, on the Cherokee's new card (fd8c151849) and master's (d33acdc92a):
# floor + save in session (anchor by its checkbox, the nose drop by its range) == a fresh open's / the reopen's, and the
# card's fresh open the same on both trees. Tree = the cure commit + this folder. From flyDiy/: bash ci_input/floor5/job.sh <out>
OUT=${1:?out}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
HERE=$(pwd); IN="$HERE/ci_input/floor5"
st() { echo "$(date -u +%T) $*" >> "$OUT/steps.txt"; }
st "HEAD $(git rev-parse HEAD)"
for f in floor_diag5.js compare.js; do node --check "$IN/$f" >> "$OUT/check.txt" 2>&1 || { st "node --check $f FAILED"; { echo "FAILED floor-diag-5: node --check $f"; cat "$OUT/check.txt"; } > "$OUT/summary.txt"; exit 1; }; done
node --check src/viewer/app.js >> "$OUT/check.txt" 2>&1 || { st "node --check app.js FAILED"; { echo "FAILED floor-diag-5: node --check src/viewer/app.js"; cat "$OUT/check.txt"; } > "$OUT/summary.txt"; exit 1; }
node tools/build.js > "$OUT/build_cure.txt" 2>&1; st "build cure exit $?"
MT="$HERE/../../_floor5_master"
git worktree add -f --detach "$MT" 4d5ce1961a > "$OUT/wt.txt" 2>&1; st "worktree master exit $?"
( cd "$MT/flyDiy" && node tools/build.js > "$OUT/build_master.txt" 2>&1 ); st "build master exit $?"
for c in new master; do
  timeout 3600 node --max-old-space-size=6144 "$IN/floor_diag5.js" "$IN/card_$c.json" "cure/$c" > "$OUT/diag_cure_$c.txt" 2>&1; st "diag cure $c exit $?"
  ( cd "$MT/flyDiy" && timeout 3600 node --max-old-space-size=6144 "$IN/floor_diag5.js" "$IN/card_$c.json" "master/$c" > "$OUT/diag_master_$c.txt" 2>&1 ); st "diag master $c exit $?"
done
node "$IN/compare.js" "$OUT" > "$OUT/compare.txt" 2>&1; st "compare exit $?"
git worktree remove --force "$MT" >> "$OUT/wt.txt" 2>&1; git worktree prune
{ echo "DONE floor-diag-5"; cat "$OUT/steps.txt"; echo; cat "$OUT/compare.txt"; echo DONE-SUM; } > "$OUT/summary.txt"
