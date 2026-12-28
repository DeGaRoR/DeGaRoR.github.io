#!/usr/bin/env bash
# surf3-2 PART 2 of 2 (WORKER-2): the lines of ci/surf3/run.sh (8d9588650) verbatim, cut before section 6 because the whole job may outlast the 2-hour cap of one task here; the out dir and B tree carry over.
set -u
unset FLYDIY_GROUND_RASTER FLYDIY_MAXRECT SURF_GMTIME
OUT="${1:?out dir}"; mkdir -p "$OUT/tA" "$OUT/tB" "$OUT/prof"; S="$OUT/summary.txt"
ROOT="$(git rev-parse --show-toplevel)"; CI="$ROOT/ci/surf3"; C4="$ROOT/ci/surfid4"; A="$ROOT/flyDiy"; BW="$ROOT/../surf3_B"; B="$BW/flyDiy"
# 6. gates on A; reds on B
L=GRASSSIDES,PREMISES,PREMRASTER,SCENERYED,TESTFIELD,DUST,MUDLADDER,TAXICLEAR,LOOKS,TOUR,VEHICLE,TOW,TRAILER,WATERRAMP,DMGDRIVE,DMGNOSEOVER,FLOATSCLASSIC,LIGHT
pick() { grep -hE "^[A-Z0-9]+(\[[0-9/]+\])? +(PASS|FAIL|SKIP)" "$@" | sort -u; }
gates() { local T="$1" tag="$2" only="$3"; (cd "$T" && node tools/run_gates.js --no-build --only=$only --jobs=2 > "$OUT/gates_$tag.log" 2>&1); echo "gates $tag exit $?" | tee -a "$S"; pick "$OUT/gates_$tag.log" > "$OUT/gates_$tag.lines"; }
gates "$A" A "$L"; miss=""; for g in $(echo "$L" | tr , ' '); do grep -qE "^$g(\[[0-9/]+\])? +(PASS|FAIL|SKIP)" "$OUT/gates_A.lines" || miss="$miss $g"; done
cat "$OUT/gates_A.lines" | tee -a "$S"; [ -n "$miss" ] && echo "ERROR gates with no verdict line on A:$miss" | tee -a "$S"
RED=$(grep -E " FAIL" "$OUT/gates_A.lines" | awk '{print $1}' | sed 's/\[.*//' | sort -u | paste -sd, -)
if [ -n "$RED" ]; then gates "$B" B "$RED"; echo "== reds on A ($RED), the same gates on B:" | tee -a "$S"; cat "$OUT/gates_B.lines" | tee -a "$S"
  for g in $(echo "$RED" | tr , ' '); do echo "== $g FAIL rows A / B" >> "$S"; for t in A B; do echo "-- $t" >> "$S"; awk -v g="=== $g ===" '$0==g{f=1;next} /^=== /{f=0} f' "$OUT/gates_$t.log" | grep -E "FAIL" | grep -vE "^GATE " | head -20 >> "$S"; done; done
else echo "gates: no red on A" | tee -a "$S"; fi
git -C "$ROOT" worktree remove --force "$BW" > /dev/null 2>&1
echo DONE | tee -a "$S"

