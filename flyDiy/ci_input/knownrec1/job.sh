#!/usr/bin/env bash
# ci input known-rec-1 (WS-849 / WS-752, not for merging; read only): node --check, the build, then GATE SAMEBITS's BUILT +
# SAVED rows (--only SAVED) on list:11 and list:95 - their BUILT lines are not recorded yet, so BUILT is red and prints the
# whole difference (BUILT-DIFF) and the crew's census (CREW) - and on list:109 (must pass). ~60 min.
# From flyDiy/: bash ci_input/knownrec1/job.sh <out>
OUT=${1:?out}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
st() { echo "$(date -u +%T) $*" >> "$OUT/steps.txt"; }
st "HEAD $(git rev-parse HEAD)"
for f in tools/_samebits_check.js tools/run_gates.js; do
  node --check "$f" >> "$OUT/check.txt" 2>&1 || { st "node --check $f FAILED"; { echo "FAILED known-rec-1: node --check $f"; cat "$OUT/check.txt"; } > "$OUT/summary.txt"; exit 1; }; done
node -e "JSON.parse(require('fs').readFileSync('tools/samebits_known.json','utf8'))" >> "$OUT/check.txt" 2>&1 || st "samebits_known.json does not parse"
node tools/build.js > "$OUT/build.txt" 2>&1; st "build exit $?"
for n in 11 95 109; do node --max-old-space-size=6144 tools/_samebits_check.js --planes list:$n --one --only SAVED > "$OUT/rec_$n.txt" 2>&1; st "SAMEBITS list:$n --only SAVED exit $?"; done
{ echo "DONE known-rec-1"; cat "$OUT/steps.txt"; for n in 11 95 109; do echo; echo "#### list:$n"; grep -E "GATE |  ok |  FAIL |^== |THREW|CREW|BUILT" "$OUT/rec_$n.txt" | cut -c1-400 | head -30; done; echo DONE-SUM; } > "$OUT/summary.txt"
