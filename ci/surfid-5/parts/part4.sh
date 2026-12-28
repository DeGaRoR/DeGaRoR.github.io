#!/usr/bin/env bash
# surfid-5 PART 4 of 4 (WORKER-2): the lines of ci/surfid4/run5.sh (e6c91b54b) verbatim, cut at section boundaries because the whole job (~3 h) outlasts the 2-hour cap of one task here; the out dir and both trees carry over.
set -u
unset FLYDIY_GROUND_RASTER FLYDIY_MAXRECT
OUT="${1:?out dir}"; mkdir -p "$OUT/tA" "$OUT/tB" "$OUT/tM"; S="$OUT/summary.txt"
ROOT="$(git rev-parse --show-toplevel)"; CI="$ROOT/ci/surfid4"; A="$ROOT/flyDiy"; BW="$ROOT/../surf5_B"; B="$BW/flyDiy"
# 6. the gates on A at their own defaults; reds on B
G=COOKRETRY,DMGDRIVE,DMGNOSEOVER,DUST,FLOATSCLASSIC,GRASSSIDES,LIGHT,LOOKS,MUDLADDER,PREMISES,PREMRASTER,SCENERYED,TESTFIELD,TOW,TRAILER,VEHICLE,WATERRAMP,TAXICLEAR,TOUR
ALL="$G,GROUNDCEIL"
pick() { grep -h -E "^[A-Z0-9]+(\[[0-9/]+\])? +(PASS|FAIL|SKIP)" "$@"; }
run_side() {  # <tree> <tag> <list>
  local T="$1" tag="$2" L="$3" rest gc=""
  rest=$(echo "$L" | tr , '\n' | grep -vx GROUNDCEIL | paste -sd, -)
  echo "$L" | tr , '\n' | grep -qx GROUNDCEIL && gc=1
  : > "$OUT/gates_$tag.log"
  if [ -n "$rest" ]; then (cd "$T" && node tools/run_gates.js --no-build --only=$rest --jobs=2 >> "$OUT/gates_$tag.log" 2>&1); echo "gates $tag ($rest) exit $?" | tee -a "$S"; fi
  if [ -n "$gc" ]; then (cd "$T" && node tools/run_gates.js --no-build --only=GROUNDCEIL --jobs=1 > "$OUT/gates_${tag}_gc.log" 2>&1); echo "gates $tag GROUNDCEIL alone exit $?" | tee -a "$S"; fi
  pick "$OUT/gates_$tag.log" "$OUT/gates_${tag}_gc.log" 2>/dev/null > "$OUT/gates_$tag.lines"
  local miss=""; for g in $(echo "$L" | tr , ' '); do grep -qE "^$g(\[[0-9/]+\])? +(PASS|FAIL|SKIP)" "$OUT/gates_$tag.lines" || miss="$miss $g"; done
  cat "$OUT/gates_$tag.lines" | tee -a "$S"
  [ -n "$miss" ] && echo "ERROR $tag: no verdict line for:$miss" | tee -a "$S"
}
RED=$(grep -E " FAIL" "$OUT/gates_A.lines" | awk '{print $1}' | sed 's/\[.*//' | grep -E '^[A-Z0-9]+$' | sort -u | paste -sd, -)
if [ -n "$RED" ]; then echo "A's reds: $RED - re-run on B" | tee -a "$S"; run_side "$B" B "$RED"
  for g in $(echo "$RED" | tr , ' '); do a=$(grep -E "^$g " "$OUT/gates_A.lines" | awk '{print $2}' | head -1); b=$(grep -E "^$g " "$OUT/gates_B.lines" | awk '{print $2}' | head -1)
    echo "$g: A $a, B ${b:-NONE} -> $([ "$b" = FAIL ] && echo 'same red on B (not the cure; rows compared below)' || echo 'RED ON A ONLY = the cure')" | tee -a "$S"; done
  for g in $(echo "$RED" | tr , ' '); do echo "== $g FAIL rows A / B" >> "$S"; for t in A B; do echo "-- $t" >> "$S"; cat "$OUT/gates_$t.log" "$OUT/gates_${t}_gc.log" 2>/dev/null | awk -v g="=== $g ===" '$0==g{f=1;next} /^=== /{f=0} f' | grep -E "FAIL|PARKED" | grep -vE "^GATE " >> "$S"; done; done
else echo "A: no red" | tee -a "$S"; fi
rm -f "$OUT"/mr_*.json   # (the per-rectangle arrays; mr_cmp.txt holds the verdicts)
echo DONE | tee -a "$S"

