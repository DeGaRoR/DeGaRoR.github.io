#!/usr/bin/env bash
# ci input truex-rb-1 (not for merging): re-take REALBAND's c172v2 height and length on the user's 26 Dec card, with the user's
# yes (27 Dec, via * Planes: "ok for the new cessna figures"), by the gate's OWN write (--write --only, field by field), then
# the gate again. Tree = claude/planes-truex-1 81f00bd556. From flyDiy/: bash ci_input/truexrb/job.sh <out>
OUT=${1:?out}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
st() { echo "$(date -u +%T) $*" >> "$OUT/steps.txt"; }
st "HEAD $(git rev-parse HEAD)"
node tools/build.js > "$OUT/build.txt" 2>&1; st "build exit $?"
node tools/_realband_check.js --write --only="c172v2:height,length" --jobs=2 \
  --reason='T-RUEX (27 Dec): REAL-FIGURES c172v2 is the user'"'"'s card of 26 Dec (builds/cessna172r_2026-12-26.json, A0 (A)); USER 27 Dec, via * Planes: "ok for the new cessna figures" - the looks: height 2.976 -> 2.911, length 8.04 -> 7.93; the REAL-FIGURES verdicts 17/17 the same (truex-rf-1); no other figure taken' \
  > "$OUT/write.txt" 2>&1; st "write exit $?"
cp tools/realband_baseline.json "$OUT/realband_baseline.json"
git diff --stat > "$OUT/diff_stat.txt"; git diff tools/realband_baseline.json > "$OUT/baseline.diff"
node tools/run_gates.js --only=REALBAND,REALREFS,PLANELISTS --jobs=1 > "$OUT/gates.txt" 2>&1; st "gates exit $?"
{ echo "DONE truex-rb-1"; cat "$OUT/steps.txt"; echo; cat "$OUT/write.txt" | tail -8; echo; cat "$OUT/diff_stat.txt"; echo
  grep -E "^GATE [A-Z]+: " "$OUT/gates.txt"; grep -hE "^ *FAIL" "$OUT/gates.txt" | cut -c1-260 | head -20; echo DONE-SUM; } > "$OUT/summary.txt"
