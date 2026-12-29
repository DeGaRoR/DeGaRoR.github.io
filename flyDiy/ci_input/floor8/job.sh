#!/usr/bin/env bash
# ci input floor-diag-8 (WS-752, not for merging; read only): where the floor settle's time goes - claude/planes-floor-1
# f661810979 (the buildGen census: callers + spec hash) against master 4d5ce1961a, on the Cherokee's new card, the DC-3-alike
# (list:12) and the Cessna 172 (list:50). From flyDiy/: bash ci_input/floor8/job.sh <out>
OUT=${1:?out}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
HERE=$(pwd); IN="$HERE/ci_input/floor8"
st() { echo "$(date -u +%T) $*" >> "$OUT/steps.txt"; }
st "HEAD $(git rev-parse HEAD)"
for f in "$IN/floor_diag8.js" src/viewer/app.js; do node --check "$f" >> "$OUT/check.txt" 2>&1 || { st "node --check $f FAILED"; { echo "FAILED floor-diag-8: node --check $f"; cat "$OUT/check.txt"; } > "$OUT/summary.txt"; exit 1; }; done
node tools/build.js > "$OUT/build_cure.txt" 2>&1; st "build cure exit $?"
MT="$HERE/../../_floor8_master"
git worktree add -f --detach "$MT" 4d5ce1961a > "$OUT/wt.txt" 2>&1; st "worktree master exit $?"
( cd "$MT/flyDiy" && node tools/build.js > "$OUT/build_master.txt" 2>&1 ); st "build master exit $?"
CARDS="pa28:builds/player/pa28_cherokee_2026-12-04.json dc3:builds/candidates/dc3_2026-10.json c172:builds/cessna172r_2026-12-26.json"
for c in $CARDS; do n=${c%%:*}; f="$HERE/${c#*:}"
  timeout 2400 node --max-old-space-size=6144 "$IN/floor_diag8.js" "$f" "cure/$n" > "$OUT/diag_cure_$n.txt" 2>&1; st "diag cure $n exit $?"
  ( cd "$MT/flyDiy" && timeout 2400 node --max-old-space-size=6144 "$IN/floor_diag8.js" "$f" "master/$n" > "$OUT/diag_master_$n.txt" 2>&1 ); st "diag master $n exit $?"
done
git worktree remove --force "$MT" >> "$OUT/wt.txt" 2>&1; git worktree prune
{ echo "DONE floor-diag-8"; cat "$OUT/steps.txt"; for x in "$OUT"/diag_*.txt; do echo; echo "#### $(basename $x)"; grep -E "^RES |THREW|DIAG-END" "$x" | cut -c1-12000; done; echo DONE-SUM; } > "$OUT/summary.txt"
