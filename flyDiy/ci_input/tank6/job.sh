#!/usr/bin/env bash
# ci input tank-diag-6 (WS-752, not for merging; read only): the nose tank's settle-once, on master 4d5ce1961a (the base) and on
# claude/planes-floor-1 (the floor cure), camel_2026-10 and pc6_skis. Tree = planes-floor-1 a111530965 + this folder.
# From flyDiy/: bash ci_input/tank6/job.sh <out>
OUT=${1:?out}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
HERE=$(pwd); IN="$HERE/ci_input/tank6"
st() { echo "$(date -u +%T) $*" >> "$OUT/steps.txt"; }
st "HEAD $(git rev-parse HEAD)"
node --check "$IN/tank_diag6.js" > "$OUT/check.txt" 2>&1 || { st "node --check FAILED"; { echo "FAILED tank-diag-6: node --check"; cat "$OUT/check.txt"; } > "$OUT/summary.txt"; exit 1; }
node tools/build.js > "$OUT/build_cure.txt" 2>&1; st "build cure exit $?"
MT="$HERE/../../_tank6_master"
git worktree add -f --detach "$MT" 4d5ce1961a > "$OUT/wt.txt" 2>&1; st "worktree master exit $?"
( cd "$MT/flyDiy" && node tools/build.js > "$OUT/build_master.txt" 2>&1 ); st "build master exit $?"
for c in builds/candidates/camel_2026-10.json tools/fixtures/test_copies/pc6_skis.json; do b=$(basename $c .json)
  timeout 3000 node --max-old-space-size=6144 "$IN/tank_diag6.js" "$HERE/$c" > "$OUT/diag_cure_$b.txt" 2>&1; st "diag cure $b exit $?"
  ( cd "$MT/flyDiy" && timeout 3000 node --max-old-space-size=6144 "$IN/tank_diag6.js" "$MT/flyDiy/$c" > "$OUT/diag_master_$b.txt" 2>&1 ); st "diag master $b exit $?"
done
git worktree remove --force "$MT" >> "$OUT/wt.txt" 2>&1; git worktree prune
{ echo "DONE tank-diag-6"; cat "$OUT/steps.txt"; for f in "$OUT"/diag_*.txt; do echo; echo "#### $(basename $f)"; grep -E "^==|^  " "$f" | cut -c1-6000; done; echo DONE-SUM; } > "$OUT/summary.txt"
