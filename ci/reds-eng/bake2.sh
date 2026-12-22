#!/bin/bash
# REDS ENGCONFIG trace v2 (never to land): like bake.sh, two SHAs at a time, and a SHA whose tools/flight_core.js is stale
# is BUILT first in its own worktree (node tools/build.js, never committed) and baked after; bake.log says "built" then.
# Usage (repo root): OUT=ci/<id> bash ci/reds-eng/bake2.sh <sha> ...
OUT=${OUT:-ci/reds-eng-out}; mkdir -p "$OUT/bake"; export OUT
one() { s=$1; W=/tmp/eb_$s; rm -rf "$W"; git worktree add -q --detach "$W" "$s" 2>/dev/null || { echo "$s worktree failed" >> "$OUT/bake.log"; return; }
  H=$(git -C "$W" rev-parse HEAD); T0=$(date +%s); B=asis
  ( cd "$W/flyDiy" && node tools/engconfig_fixtures.js --write ) > "$OUT/bake/$s.log" 2>&1; E=$?
  if [ $E != 0 ] && grep -q "STALE CORE" "$OUT/bake/$s.log"; then B=built
    ( cd "$W/flyDiy" && node tools/build.js && node tools/engconfig_fixtures.js --write ) > "$OUT/bake/$s.log" 2>&1; E=$?; fi
  mkdir -p "$OUT/bake/$s"; cp "$W"/flyDiy/tools/fixtures/test_copies/build_v10_engcfg_*_2026-10-22.json "$W"/flyDiy/tools/fixtures/build_v10_engcfg_*_2026-10-22.json "$OUT/bake/$s/" 2>/dev/null
  echo "$s HEAD $H $B write exit $E $(( $(date +%s) - T0 )) s" >> "$OUT/bake.log"; git worktree remove --force "$W"; }
export -f one
printf '%s\n' "$@" | xargs -P 2 -I{} bash -c 'one {}'
echo "DONE $(date -u +%FT%TZ)" >> "$OUT/bake.log"
