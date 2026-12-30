#!/bin/bash
# REDS runner fr-1 (30 Dec, A0): GATE FLIGHTREC plain with FULL output on Perf b560a8b8c2 (this commit's tree) and on TV2b d8d0841379 beside it.
# From the REPO ROOT: bash ci/fr/run.sh OUT   (OUT = absolute out dir); push OUT to claude/ci-results-fr-1.
OUT="$1"; [ -n "$OUT" ] || { echo "usage: bash ci/fr/run.sh <abs out dir>"; exit 2; }
mkdir -p "$OUT"; S="$OUT/summary.txt"; echo "fr-1 HEAD $(git rev-parse HEAD) start $(date -u +%FT%TZ)" > "$S"
leg() { local L="$1"; ( cd flyDiy && rm -rf tools/.joincache && node tools/build.js > /dev/null 2>&1; echo "BUILD $L exit $?" >> "$S"; node tools/_flightrec_check.js > "$OUT/flightrec_$L.txt" 2>&1; echo "FLIGHTREC $L | exit $? | $(grep -a 'GATE FLIGHTREC' "$OUT/flightrec_$L.txt" | tail -1)" >> "$S"; grep -aE '^(FAIL|  FAIL)|FAIL ' "$OUT/flightrec_$L.txt" | head -20 | sed "s/^/  $L /" >> "$S"; node tools/run_gates.js --no-build --jobs=1 --verbose --only=FLIGHTREC > "$OUT/rungates_$L.txt" 2>&1; echo "RUNGATES $L | exit $? | $(grep -a 'GATE FLIGHTREC' "$OUT/rungates_$L.txt" | tail -1)" >> "$S" ); }
leg b560
git checkout -q d8d0841379 -- flyDiy && echo "TREE tv2b = d8d0841379 (flyDiy/ checked out)" >> "$S"
leg tv2b
git checkout -q HEAD -- flyDiy; git clean -fdq flyDiy 2>/dev/null; echo "DONE fr-1 $(date -u +%T)" >> "$S"
