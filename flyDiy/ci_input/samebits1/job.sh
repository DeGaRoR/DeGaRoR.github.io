#!/usr/bin/env bash
# ci input samebits-1 (WS-752, not for merging): GATE SAMEBITS's first run, through the runner (--jobs=1 --only), the core
# cards (GATES_CORE=1: 109, 113, 50, 1) and its selftest, on claude/planes-floor-1 2fb5084cc7 with the Cherokee's new card
# (fd8c151849, WS-751) in builds/player/. From flyDiy/: bash ci_input/samebits1/job.sh <out>
OUT=${1:?out}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
st() { echo "$(date -u +%T) $*" >> "$OUT/steps.txt"; }
st "HEAD $(git rev-parse HEAD)"
for f in tools/_samebits_check.js tools/run_gates.js src/viewer/app.js; do node --check "$f" >> "$OUT/check.txt" 2>&1 || { st "node --check $f FAILED"; { echo "FAILED samebits-1: node --check $f"; cat "$OUT/check.txt"; } > "$OUT/summary.txt"; exit 1; }; done
node tools/build.js > "$OUT/build.txt" 2>&1; st "build exit $?"
GATES_CORE=1 node tools/run_gates.js --jobs=1 --only=SAMEBITS > "$OUT/gate_samebits.txt" 2>&1; st "SAMEBITS exit $?"
GATES_CORE=1 node tools/run_gates.js --jobs=1 --only=SAMEBITSSELF > "$OUT/gate_self.txt" 2>&1; st "SAMEBITSSELF exit $?"
{ echo "DONE samebits-1"; cat "$OUT/steps.txt"; for g in samebits self; do echo; echo "#### $g"; grep -E "GATE |  ok |  FAIL |^== |NO VERDICT|selftest|cards here" "$OUT/gate_$g.txt" | cut -c1-900 | head -120; done; echo DONE-SUM; } > "$OUT/summary.txt"
