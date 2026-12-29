#!/bin/bash
# fcq-cand1 extra (from flyDiy/): FRAMECOST on candidate 1 with each switch off (A0 29 Dec split)
i=0
for Q in "" "plantahead=0" "bedtab=0&ptmemo=0&meshpool=0" "mirreach=0&mirkeep=0" "plantahead=0&bedtab=0&ptmemo=0&meshpool=0&mirreach=0&mirkeep=0"; do
  i=$((i+1)); echo "== q$i FRAMECOST_QUERY=[$Q] $(date -u +%T)"
  FRAMECOST_QUERY="$Q" node tools/run_gates_long.js --no-build --jobs=1 --verbose --only=FRAMECOST > "$OUT/fc_q$i.log" 2>&1; echo "q$i exit $?"
  grep -E "GATE FRAMECOST|^\s+(FAIL|ALLOW)|taxi/(bytes|grow)\.texSubImage2D|taxi/three\.renders|taxi/world\.grHeight|taxi/world\.terrainH" "$OUT/fc_q$i.log" | cut -c1-200
done
