#!/usr/bin/env bash
# surfid-1g (* Engines · heat, 28 Dec 2026): surfid-1's GATE step again, every gate at ITS OWN default.
#   surfid-1's run.sh exported FLYDIY_GROUND_RASTER=1 to the whole job (meant for its trajectories, which fly as the page),
#   so its gates ran raster ON against their own defaults: PREMRASTER "off by default", GROUNDCEIL "raster off ... to the
#   bit", WATERRAMP (b) 6 mm are that, not the cure. Here the variable is UNSET for everything.
#   A = this tree (claude/engines-surf-1 f307ca888b + this ci commit), B = d33acdc92a in its own worktree; both built fresh.
#   The gates on A (GROUNDCEIL alone, --jobs=1: it was OOM-killed beside PREMRASTER); every red re-run on B the same way.
#   A gate with no verdict line on A (or on B when re-run) = ERROR, never a pass.   bash ci/surfid1g/run.sh <abs out dir>
set -u
unset FLYDIY_GROUND_RASTER
OUT="${1:?out dir}"; mkdir -p "$OUT"; S="$OUT/summary.txt"; : > "$S"
ROOT="$(git rev-parse --show-toplevel)"; A="$ROOT/flyDiy"; BW="$ROOT/../surf1g_B"; B="$BW/flyDiy"
echo "A $(git -C "$ROOT" rev-parse HEAD)  FLYDIY_GROUND_RASTER=${FLYDIY_GROUND_RASTER-unset}" | tee -a "$S"
rm -rf "$BW"; git -C "$ROOT" worktree prune; git -C "$ROOT" worktree add -f "$BW" d33acdc92a > /dev/null 2>&1; echo "B $(git -C "$BW" rev-parse HEAD)" | tee -a "$S"
(cd "$A" && node tools/build.js > "$OUT/build_A.log" 2>&1); echo "build A exit $?" | tee -a "$S"
(cd "$B" && node tools/build.js > "$OUT/build_B.log" 2>&1); echo "build B exit $?" | tee -a "$S"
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
RED=$(grep -E " FAIL" "$OUT/gates_A.lines" | awk '{print $1}' | sed 's/\[.*//' | grep -E '^[A-Z0-9]+$' | sort -u | paste -sd, -)
if [ -n "$RED" ]; then echo "A's reds: $RED - re-run on B" | tee -a "$S"; run_side "$B" B "$RED"
  for g in $(echo "$RED" | tr , ' '); do a=$(grep -E "^$g " "$OUT/gates_A.lines" | awk '{print $2}' | head -1); b=$(grep -E "^$g " "$OUT/gates_B.lines" | awk '{print $2}' | head -1)
    echo "$g: A $a, B ${b:-NONE} -> $([ "$b" = FAIL ] && echo 'same red on B (not the cure; rows compared below)' || echo 'RED ON A ONLY = the cure')" | tee -a "$S"; done
  for g in $(echo "$RED" | tr , ' '); do echo "== $g FAIL rows A / B" >> "$S"; for t in A B; do echo "-- $t" >> "$S"; cat "$OUT/gates_$t.log" "$OUT/gates_${t}_gc.log" 2>/dev/null | awk -v g="=== $g ===" '$0==g{f=1;next} /^=== /{f=0} f' | grep -E "FAIL|PARKED" | grep -vE "^GATE " >> "$S"; done; done
else echo "A: no red" | tee -a "$S"; fi
echo DONE | tee -a "$S"
