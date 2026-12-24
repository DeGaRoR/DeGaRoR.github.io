#!/bin/bash
# REDS (never to land): GATE FRAMECOST at each first-parent step of Perf Lead's range 58785f053 (good) .. b46dcb9b7 (bad):
# hotfixes 92 editor-wins-29, 93 reds-8, 94 ws171-snagfloor-1, 95 contracts-stol-2. Each BUILT (testing only, never
# committed); every FAIL row kept, so the step where each row first appears names its hotfix. Copy out first:
#   cp ci/reds-fc92/run.sh /tmp/fc92.sh && OUT=ci/<id> bash /tmp/fc92.sh
set -u; R=$(pwd); O="$R/$OUT"; mkdir -p "$O"
cp "$R/ci/reds-fc92/rows11.awk" /tmp/fc_rows11.awk   # (copied before any checkout: the steps don't hold it)
STEPS="${STEPS:-58785f053 7da4f5836 6fa1b83f9 b39b4c4ad b46dcb9b7}"   # (STEPS env: any list of commits, run in order)
prev=
for s in $STEPS; do
  cd "$R"; git checkout -q --detach "$s" && echo "== $s $(git log -1 --format='%s' | cut -c1-80)" >> "$O/run.txt"; cd flyDiy
  node tools/build.js > "$O/build_$s.log" 2>&1; echo "build exit $?" >> "$O/run.txt"
  node tools/run_gates.js --no-build --jobs=1 --verbose --only=FRAMECOST > "$O/fc_$s.log" 2>&1; echo "FRAMECOST exit $?" >> "$O/run.txt"
  grep -hE "^GATE FRAMECOST" "$O/fc_$s.log" >> "$O/run.txt"
  awk -f /tmp/fc_rows11.awk "$O/fc_$s.log" > "$O/numbers_$s.txt"; echo "-- the 11 rows + stand terrainH at $s (plane, counter, baseline, now, mark):" >> "$O/run.txt"; cat "$O/numbers_$s.txt" >> "$O/run.txt"
  grep -hE "^\s*FAIL\b|rose|fell" "$O/fc_$s.log" | sed -E 's/^\s+//' | sort -u > "$O/rows_$s.txt"
  if [ -n "$prev" ]; then echo "-- new at $s:" >> "$O/run.txt"; comm -13 "$O/rows_$prev.txt" "$O/rows_$s.txt" | head -40 >> "$O/run.txt"
    echo "-- gone at $s:" >> "$O/run.txt"; comm -23 "$O/rows_$prev.txt" "$O/rows_$s.txt" | head -20 >> "$O/run.txt"; fi
  prev=$s
  cd "$R"; git checkout -q -- flyDiy; git clean -qfd flyDiy
done
echo "END 0" >> "$O/run.txt"
