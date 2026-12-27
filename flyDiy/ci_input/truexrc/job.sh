#!/usr/bin/env bash
# ci input truex-rc-1 (not for merging): the T-RUEX re-cut on master d33acdc92a (claude/ready/planes-truex-2-1 a7f8b74c38) -
# REALBAND's c172v2 rows were taken on master 129e7b9ce3's core; this reads them on today's core (Brutus-4: noseleg-1 etc.),
# read only, no write. From flyDiy/: bash ci_input/truexrc/job.sh <out>
OUT=${1:?out}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
st() { echo "$(date -u +%T) $*" >> "$OUT/steps.txt"; }
st "HEAD $(git rev-parse HEAD)"
node tools/build.js > "$OUT/build.txt" 2>&1; st "build exit $?"
node tools/run_gates.js --only=REALBAND,REALREFS,PLANELISTS,COMMITHYGIENE --jobs=1 > "$OUT/gates.txt" 2>&1; st "gates exit $?"
{ echo "DONE truex-rc-1"; cat "$OUT/steps.txt"; echo
  grep -E "^GATE [A-Z]+: " "$OUT/gates.txt"; grep -hE "^ *FAIL" "$OUT/gates.txt" | cut -c1-260 | head -30; echo DONE-SUM; } > "$OUT/summary.txt"
