#!/usr/bin/env bash
# ci input tank-diag-7b (WS-752; 7 threw in cdiff on a key missing on one side - guarded, a throw exits 1, not for merging; read only): which field of the save s0 differs from the card and moves the energy group (diag-6: inv.13/14 moved, the floor did not), on planes-floor-1 (diag-6: master reads the same), camel_2026-10 and pc6_skis.
# Tree = planes-floor-1 a111530965 + this folder.
# From flyDiy/: bash ci_input/tank7/job.sh <out>
OUT=${1:?out}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
HERE=$(pwd); IN="$HERE/ci_input/tank7"
st() { echo "$(date -u +%T) $*" >> "$OUT/steps.txt"; }
st "HEAD $(git rev-parse HEAD)"
node --check "$IN/tank_diag7.js" > "$OUT/check.txt" 2>&1 || { st "node --check FAILED"; { echo "FAILED tank-diag-7b: node --check"; cat "$OUT/check.txt"; } > "$OUT/summary.txt"; exit 1; }
node tools/build.js > "$OUT/build_cure.txt" 2>&1; st "build cure exit $?"
for c in builds/candidates/camel_2026-10.json tools/fixtures/test_copies/pc6_skis.json; do b=$(basename $c .json)
  timeout 3000 node --max-old-space-size=6144 "$IN/tank_diag7.js" "$HERE/$c" > "$OUT/diag_cure_$b.txt" 2>&1; st "diag cure $b exit $?"
done
{ echo "DONE tank-diag-7b"; cat "$OUT/steps.txt"; for f in "$OUT"/diag_*.txt; do echo; echo "#### $(basename $f)"; grep -E "^==|^  " "$f" | cut -c1-6000; done; echo DONE-SUM; } > "$OUT/summary.txt"
