#!/usr/bin/env bash
# ci input tank-diag-9 (WS-752, not for merging; read only): which input of the nose fit moves between two builds on the old
# tank cards (list:11 camel, list:95 pc6 skis), on planes-floor-1 28b208b010 with a probe-only _cage_energy.js (the key's parts
# published per fit, ci input only). From flyDiy/: bash ci_input/tank9/job.sh <out>
OUT=${1:?out}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
HERE=$(pwd); IN="$HERE/ci_input/tank9"
st() { echo "$(date -u +%T) $*" >> "$OUT/steps.txt"; }
st "HEAD $(git rev-parse HEAD)"
for f in "$IN/tank_diag9.js" tools/_cage_energy.js; do node --check "$f" >> "$OUT/check.txt" 2>&1 || { st "node --check $f FAILED"; { echo "FAILED tank-diag-9: node --check $f"; cat "$OUT/check.txt"; } > "$OUT/summary.txt"; exit 1; }; done
node tools/build.js > "$OUT/build.txt" 2>&1; st "build exit $?"
for c in camel:builds/candidates/camel_2026-10.json pc6:tools/fixtures/test_copies/pc6_skis.json; do n=${c%%:*}
  timeout 2400 node --max-old-space-size=6144 "$IN/tank_diag9.js" "$HERE/${c#*:}" "$n" > "$OUT/diag_$n.txt" 2>&1; st "diag $n exit $?"
done
{ echo "DONE tank-diag-9"; cat "$OUT/steps.txt"; for x in "$OUT"/diag_*.txt; do echo; echo "#### $(basename $x)"; grep -E "^RES (boot|b[0-9])\.(state|moved)|THREW|DIAG-END" "$x" | cut -c1-1500; done; echo DONE-SUM; } > "$OUT/summary.txt"
