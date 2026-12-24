#!/bin/bash
# livery-skinsurf-1 (* Livery, 24 Dec): the gates for the SURF fold's ready (SKIN-PROGRAMS). A = the fold efe3a75c9 (one
# commit on brutus-1), B = its parent, brutus-1 c3e527099. The 32 gates that read aeroskin.js / aeroweather.js (+
# SKINMAT, PROGRAMS), run on both, and the card-vs-parent table: a row red on A and not on B is the fold's.
# Forced checkouts, HEAD checked, built, caches off. Never commits; writes only ci/livery-skinsurf-1/.
# Usage from the repo root of a full clone: bash livery_skinsurf_1.sh
set -u
REPO=$(pwd); OUT=$REPO/ci/livery-skinsurf-1; mkdir -p "$OUT"; LOG=$OUT/summary.txt
A=efe3a75c94b788b4794e61f3c2ff1dd514700b6f
B=c3e5270997a0f2db2ca2e19e244820a2739cc13d
G=SKINMAT,PROGRAMS,ASSETS,ATMO,BENCH,DESIGN,DMGGLASS,EDBUGS,FLOATLETTERS,FLOWNBAKE,GFXLOOK,LIVERY10,LIVERY,LIVERYFRAME,LIVERYREACH,LIVERYSTROKE,LIVERYTEXT,LIVERYSET,LIVERYSTICKERS,MEDIA,MUDCOAT,PANEL,PARKED,PARTS,PHONEFX,PODEDITOR,RAIN,TAILSKIN,TRAILER,WEATHER,WINCH,WINGSTRUCT
JOBS=${JOBS:-3}
export FLYDIY_PROCURE_NOCACHE=1 FLYDIY_JOIN_NOCACHE=1 FLYDIY_CONTRACTS_NOCACHE=1 FLYDIY_FREIGHT_NOCACHE=1
git fetch -q origin claude/skinsurf-wip claude/a0-brutus-1 || true
WT=$REPO/../livery-skinsurf1-wt
[ -d "$WT" ] || git worktree add -q --detach "$WT" $B
echo "livery-skinsurf-1: A = fold $A, B = parent $B; gates $G; --jobs=$JOBS" > "$LOG"
for side in A B; do
  s=${!side}
  cd "$WT" && git checkout -q -f --detach "$s" && git clean -fdq flyDiy && rm -rf flyDiy/tools/.joincache
  if [ "$(git rev-parse HEAD)" != "$s" ]; then echo "$side CHECKOUT FAILED" >> "$LOG"; cd "$REPO"; continue; fi
  echo "side $side HEAD $(git rev-parse HEAD) $(date -u +%T)" >> "$LOG"
  (cd flyDiy && node tools/build.js > "$OUT/build_$side.log" 2>&1) || echo "$side BUILD FAILED" >> "$LOG"
  (cd flyDiy && timeout 9000 node tools/run_gates.js --no-build --jobs=$JOBS --verbose --only=$G > "$OUT/gates_$side.log" 2>&1)
  echo "gates $side exit $? $(date -u +%T)" >> "$LOG"
  grep -E "GATE [A-Z0-9_-]+: (PASS|FAIL)" "$OUT/gates_$side.log" | sed -E 's/.*GATE ([A-Z0-9_-]+): (PASS|FAIL).*/\1 \2/' | sort -u > "$OUT/verdicts_$side.txt"
  grep -E "^\s*FAIL" "$OUT/gates_$side.log" | sed -E 's/[0-9]+(\.[0-9]+)? ?(s|ms)\b//g' | sort -u > "$OUT/fails_$side.txt"
  git checkout -q -f -- . ; cd "$REPO"
done
{
  echo "== verdicts (A | B)"; join -a1 -a2 -e '-' -o 0,1.2,2.2 "$OUT/verdicts_A.txt" "$OUT/verdicts_B.txt"
  echo "== FAIL rows on A, not on B (the fold's):"; comm -23 "$OUT/fails_A.txt" "$OUT/fails_B.txt" | head -80
  echo "== FAIL rows on B, not on A:"; comm -13 "$OUT/fails_A.txt" "$OUT/fails_B.txt" | head -40
  echo "livery-skinsurf-1 DONE"
} >> "$LOG"
cat "$LOG"
