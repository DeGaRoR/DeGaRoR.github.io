#!/usr/bin/env bash
# surfid-5 PART 3 of 4 (WORKER-2): the lines of ci/surfid4/run5.sh (e6c91b54b) verbatim, cut at section boundaries because the whole job (~3 h) outlasts the 2-hour cap of one task here; the out dir and both trees carry over.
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
run_side "$A" A "$ALL"
