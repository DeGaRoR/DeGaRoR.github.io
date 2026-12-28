#!/usr/bin/env bash
# corebuild-1 (* Engines · heat, 28 Dec 2026; WS-791's 1060 leg). Node only, ~3 min: the two flight cores the 1060 leg runs, each
# from build.js on a fresh tree (no node on the box during a GPU turn): CEIL-GRID 4 3ebc2a8910 (HEAD^) and master 4d5ce1961a.
#   bash ci/corebuild/run.sh <outdir>   -> <outdir>/core_cg4.js, core_m4d.js, summary.txt ending in DONE
OUT=${1:-$PWD/ci/corebuild-out}; mkdir -p "$OUT"; S="$OUT/summary.txt"; : > "$S"; ROOT=$PWD
(cd flyDiy && node tools/build.js > "$OUT/build_cg4.log" 2>&1); echo "cg4 $(git rev-parse HEAD^) build exit $?" >> "$S"
cp flyDiy/tools/flight_core.js "$OUT/core_cg4.js"
W="$ROOT/../corebuild_m"; rm -rf "$W"; git worktree add -q --detach "$W" 4d5ce1961a >> "$OUT/wt.log" 2>&1
(cd "$W/flyDiy" && node tools/build.js > "$OUT/build_m4d.log" 2>&1); echo "m4d $(git -C "$W" rev-parse HEAD) build exit $?" >> "$S"
cp "$W/flyDiy/tools/flight_core.js" "$OUT/core_m4d.js"; git worktree remove --force "$W" >> "$OUT/wt.log" 2>&1
sha256sum "$OUT"/core_*.js | sed "s#$OUT/##" >> "$S"; grep -c "CG_CELL" "$OUT/core_cg4.js" "$OUT/core_m4d.js" | sed "s#$OUT/##" >> "$S"
echo DONE >> "$S"
