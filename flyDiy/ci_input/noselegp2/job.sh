#!/usr/bin/env bash
# ci input noseleg-p2-1 (not for merging): noseleg-1 after the noseleg-p1 fix-up (d1b1d0234: mountKind not enumerable,
# _noseleg_check declared to JOINPARITY) - the two reds of noseleg-p1 and the gear's own gates, ~1 h.
# From flyDiy/ of THIS branch: bash ci_input/noselegp2/job.sh <out>
OUT=${1:?out}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
st() { echo "$(date -u +%T) $*" >> "$OUT/steps.txt"; }
st "HEAD $(git rev-parse HEAD)"
node tools/build.js > "$OUT/build.txt" 2>&1; st "build exit $?"
node tools/run_gates.js --only=ANGLEDLEG,JOINPARITY,NOSELEG,GEAR,PROPCLEAR,COMMITHYGIENE --jobs=2 > "$OUT/gates.txt" 2>&1; st "run_gates exit $?"
{ echo "DONE noseleg-p2-1"; cat "$OUT/steps.txt"; echo; grep -E "^GATE [A-Z]+: " "$OUT/gates.txt"; echo; echo "== FAIL lines:"; grep -hE "^ *FAIL" "$OUT/gates.txt" | cut -c1-260 | head -30
  echo; echo "== ANGLEDLEG pins:"; grep -E "joins and draws its gear" "$OUT/gates.txt" | cut -c1-220
  echo DONE-SUM; } > "$OUT/summary.txt"
git checkout -q -- . 2>/dev/null
