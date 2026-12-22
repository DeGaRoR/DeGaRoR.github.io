#!/bin/bash
# REDS ENGCONFIG trace (never to land). Bakes the three engine starter cards (tools/engconfig_fixtures.js --write) at
# each SHA given, each in its own detached git worktree, and copies the three files to $OUT/bake/<sha>/.
# Usage (from the repo root, on this branch): OUT=ci/<job id> bash ci/reds-eng/bake.sh <sha> <sha> ...
OUT=${OUT:-ci/reds-eng-out}; mkdir -p "$OUT/bake"; ROOT=$(pwd)
for s in "$@"; do
  W=/tmp/eb_$s; rm -rf "$W"; git worktree add -q --detach "$W" "$s" || { echo "$s: worktree failed" | tee -a "$OUT/bake.log"; continue; }
  H=$(git -C "$W" rev-parse HEAD); T0=$(date +%s)
  ( cd "$W/flyDiy" && node tools/engconfig_fixtures.js --write ) > "$OUT/bake/$s.log" 2>&1; E=$?
  mkdir -p "$OUT/bake/$s"; cp "$W"/flyDiy/tools/fixtures/test_copies/build_v10_engcfg_*_2026-10-22.json "$W"/flyDiy/tools/fixtures/build_v10_engcfg_*_2026-10-22.json "$OUT/bake/$s/" 2>/dev/null
  echo "$s HEAD $H write exit $E $(( $(date +%s) - T0 )) s, files $(ls "$OUT/bake/$s" | wc -l)" | tee -a "$OUT/bake.log"
  git worktree remove --force "$W"
done
echo "DONE $(date -u +%FT%TZ)" | tee -a "$OUT/bake.log"
