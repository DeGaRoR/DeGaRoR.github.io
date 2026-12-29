#!/usr/bin/env bash
# ci input tank-diag-8 (WS-752, not for merging; read only): the nose fit following the mount on a build too (planes-floor-1
# f661810979: placeEditor -> CAGE_ENERGY.mountMoved) - GATE SAMEBITS straight on the two tank cards samebits-2 found red on
# BUILT (list:11 camel, list:95 pc6 skis), ~20 min. From flyDiy/: bash ci_input/tank8/job.sh <out>
OUT=${1:?out}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
st() { echo "$(date -u +%T) $*" >> "$OUT/steps.txt"; }
st "HEAD $(git rev-parse HEAD)"
for f in tools/_samebits_check.js tools/run_gates.js tools/_cage_energy.js src/viewer/app.js; do node --check "$f" >> "$OUT/check.txt" 2>&1 || { st "node --check $f FAILED"; { echo "FAILED tank-diag-8: node --check $f"; cat "$OUT/check.txt"; } > "$OUT/summary.txt"; exit 1; }; done
node tools/build.js > "$OUT/build.txt" 2>&1; st "build exit $?"
node --max-old-space-size=6144 tools/_samebits_check.js --planes list:11,list:95 > "$OUT/gate_tank2.txt" 2>&1; st "SAMEBITS list:11,list:95 exit $?"
{ echo "DONE tank-diag-8"; cat "$OUT/steps.txt"; echo; grep -E "GATE |  ok |  FAIL |^== |NO VERDICT|cards here" "$OUT/gate_tank2.txt" | cut -c1-900; echo DONE-SUM; } > "$OUT/summary.txt"
