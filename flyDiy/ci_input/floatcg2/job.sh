#!/usr/bin/env bash
# ci input floatcg2-2 (not for merging): planes-floatcg-2 (8d6edffa8d) merged onto 186e652de6. From flyDiy/ of this branch:
#   bash ci_input/floatcg2/job.sh <out>     (~1.5-2 h). FIRST the twin floatplane's SKIS bytes alone (minutes): push it as a PARTIAL.
OUT=${1:?out}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
st() { echo "$(date -u +%T) $*" >> "$OUT/steps.txt"; }
st "HEAD $(git rev-parse HEAD)"
node tools/build.js > "$OUT/build.txt" 2>&1; st "build exit $?"
FLYDIY_JOIN_NOCACHE=1 node tools/_skis_bytes.js tools/fixtures/build_v7_ultralight_2026-09-05.json > "$OUT/bytes_twin.txt" 2>&1; st "twin floatplane bytes exit $? (base 2c3738deac86 / 388c961209c3 / d3aee65b3f44): $(tail -1 $OUT/bytes_twin.txt)"
node --max-old-space-size=6144 tools/_floatcg_check.js > "$OUT/floatcg.txt" 2>&1; st "FLOATCG exit $?"
for L in 58 27 25 6 4; do echo "## DERIVED list:$L" >> "$OUT/derived.txt"; node --max-old-space-size=6144 tools/_derived_check.js --planes list:$L >> "$OUT/derived.txt" 2>&1; echo "## exit $?" >> "$OUT/derived.txt"; done; st "derived done"
node tools/run_gates.js --only=SKIS,STOL,DMGCLUSTERS,FLOATS,FLOATSCLASSIC,FLOATKIT,SEAPLANE,JOINPARITY,SAVE,HULL,COMMITHYGIENE --jobs=2 > "$OUT/gates.txt" 2>&1; st "run_gates exit $?"
{ echo "DONE floatcg2-2 on $(git rev-parse HEAD) (planes-floatcg-2 8d6edffa8d onto 186e652de6)"; echo; cat "$OUT/steps.txt"; echo
  echo "== FLOATCG:"; grep -E "ok |FAIL|GATE|    1:" "$OUT/floatcg.txt" | cut -c1-400
  echo "== DERIVED:"; grep -E "^## |GATE DERIVED: (PASS|FAIL)|FAIL list" "$OUT/derived.txt"
  echo "== gates:"; grep -E "^GATE [A-Z]+: " "$OUT/gates.txt"
  echo "== SKIS rows:"; sed -n '/=== SKIS ===/,/GATE SKIS/p' "$OUT/gates.txt" | grep -E "FAIL|ultralight|GATE" | cut -c1-300
  echo "== STOL twinFloats + DMGCLUSTERS twin rows:"; grep -E "twinFloats|twin" "$OUT/gates.txt" | grep -iE "STOL|SEVERE|DIFFERS|same|twinFloats" | cut -c1-300 | head -20
  echo DONE-SUM; } > "$OUT/summary.txt"
