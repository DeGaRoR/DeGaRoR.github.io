#!/bin/bash
# REDS job drawcensus-1 (28 Dec): Perf Lead WS-777 draw_census.js (731388a175) on tree 1 source 3959b95e17 and live 1caec30089, + tree 1 with the mirror switches off. Node only, no build.
# Usage (repo root, a full clone): bash ci/drawcensus-1/run.sh OUT
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"; ROOT="$PWD"
echo "drawcensus-1 HEAD $(git rev-parse HEAD)" > "$S"; echo "RUNNING drawcensus-1" >> "$S"
F=731388a175f522630c59eb1c617397f0ae828ae3
git show $F:flyDiy/tools/perf/draw_census.js > "$OUT/draw_census.js"; node --check "$OUT/draw_census.js" > "$OUT/check.txt" 2>&1; echo "CHECK | exit $?" >> "$S"
run() { N=$1; SHA=$2; shift 2; D="$ROOT/../dc-$N"; rm -rf "$D"; git worktree add -q --detach "$D" $SHA; echo "TREE $N $(git -C "$D" rev-parse HEAD)" >> "$S"; cp "$OUT/draw_census.js" "$D/flyDiy/tools/perf/draw_census.js"; ( cd "$D" && timeout 2400 node flyDiy/tools/perf/draw_census.js "$@" ) > "$OUT/census_$N.txt" 2>&1; echo "CENSUS_$N | exit $?" >> "$S"; grep -E "^DRAWCENSUS_OK" "$OUT/census_$N.txt" | tail -1 >> "$S"; git worktree remove --force "$D"; }
run tree1 3959b95e179234b6d344068cc38220ea4d14e385 --preset gamer --size 5120x1384
run live 1caec300894c47542fed68956ea862864ac9f92f --preset gamer --size 5120x1384
run tree1-nomirror 3959b95e179234b6d344068cc38220ea4d14e385 --preset gamer --size 5120x1384 --query "mirreach=0&mirkeep=0&hullclip=0&hullmat=0"
sed -i "s/^RUNNING drawcensus-1/RAN drawcensus-1/" "$S"; echo "DONE drawcensus-1" >> "$S"
