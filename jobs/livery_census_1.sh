#!/bin/bash
# livery-census-1 (* Livery, 24 Dec): SKIN-PROGRAMS - the AEROSKIN_SURF fold (claude/skinsurf-wip efe3a75c9) against its
# parent brutus-1 c3e527099: does every skin program still compile and link, and how many programs does a boot make.
# program_census.js, 1 boot, linkless (the counts: three's sources and keys; the compile itself is proven on a real GPU). Forced checkouts, HEAD checked, built. Never commits; writes only ci/livery-census-1/.
# Usage from the repo root of a full clone: bash livery_census_1.sh
set -u
REPO=$(pwd); OUT=$REPO/ci/livery-census-1; mkdir -p "$OUT"; LOG=$OUT/summary.txt
A=efe3a75c94b788b4794e61f3c2ff1dd514700b6f   # the fold
B=c3e5270997a0f2db2ca2e19e244820a2739cc13d   # its parent
git fetch -q origin claude/skinsurf-wip claude/a0-brutus-1 || true
WT=$REPO/../livery-census-wt
[ -d "$WT" ] || git worktree add -q --detach "$WT" $B
echo "livery-census-1: A = fold $A, B = parent $B" > "$LOG"
for side in B A; do
  s=${!side}
  cd "$WT" && git checkout -q -f --detach "$s" && git clean -fdq flyDiy
  if [ "$(git rev-parse HEAD)" != "$s" ]; then echo "$side CHECKOUT FAILED" >> "$LOG"; cd "$REPO"; continue; fi
  (cd flyDiy && node tools/build.js > "$OUT/build_$side.log" 2>&1) || echo "$side BUILD FAILED" >> "$LOG"
  node flyDiy/tools/_serve.js 8361 . > "$OUT/serve_$side.log" 2>&1 & SV=$!
  sleep 3
  # 1. linkless: the counts (three's sources and keys)
  timeout 1500 node flyDiy/tools/program_census.js --url "http://localhost:8361/flyDiy/dev.html?world=jolene" --boots 1 --linkless \
    --out "$OUT/census_$side.json" > "$OUT/census_$side.out" 2>&1
  echo "census $side exit $?" >> "$LOG"
  kill $SV 2>/dev/null; wait $SV 2>/dev/null
  git checkout -q -f -- . ; cd "$REPO"
  { echo "== $side ($s)"; grep -E "boot 1: [0-9]+ links|keyed apart|ERROR|error|Error|failed" "$OUT/census_$side.out" | head -8; } >> "$LOG"
done
# the skin's programs, by owner, on each side (progOwner 'aircraft / skin / ...')
for side in B A; do
  node -e "
    const j = JSON.parse(require('fs').readFileSync(process.argv[1], 'utf8'));
    const s = JSON.stringify(j); const m = s.match(/aircraft \\/ skin[^\"]*/g) || [];
    console.log('$side: ' + m.length + ' skin owner mentions');" "$OUT/census_$side.json" >> "$LOG" 2>&1
done
echo "livery-census-1 DONE" >> "$LOG"
cat "$LOG"
