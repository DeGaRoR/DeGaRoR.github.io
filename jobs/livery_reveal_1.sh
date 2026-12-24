#!/bin/bash
# livery-reveal-1 (* Livery, 24 Dec): which programs the garage's first frames use that the boot did not - plain vs ?latelinks=bg
# (A0: the 2.7 s freeze at +0.8 s after the reveal, cold 3080, bg only). The node page; claude/slicelinks-wip e7f4ce3d0 built.
# Never commits; writes only ci/livery-reveal-1/. Usage from the repo root of a full clone: bash jobs/livery_reveal_1.sh
set -u
REPO=$(pwd); OUT=$REPO/ci/livery-reveal-1; mkdir -p "$OUT"; LOG=$OUT/summary.txt
C=e7f4ce3d08b3993593bdec3292579b31f4617688
git fetch -q origin claude/slicelinks-wip || true
WT=$REPO/../livery-reveal1-wt
[ -d "$WT" ] || git worktree add -q --detach "$WT" $C
cd "$WT" && git checkout -q -f --detach "$C" && git clean -fdq flyDiy
echo "livery-reveal-1: HEAD $(git rev-parse HEAD) (want $C)" > "$LOG"
[ "$(git rev-parse HEAD)" = "$C" ] || { echo "CHECKOUT FAILED" >> "$LOG"; exit 1; }
(cd flyDiy && node tools/build.js > "$OUT/build.log" 2>&1) || echo "BUILD FAILED" >> "$LOG"
cd flyDiy
for V in "plain:day=noon" "bg:day=noon&latelinks=bg"; do K=${V%%:*}; Q=${V#*:}
  GFX_FILE="$REPO/jobs/gfx_A_medium.json" timeout 2400 node --max-old-space-size=6144 "$REPO/jobs/reveal_probe.js" "$Q" "$OUT/$K.json" > "$OUT/$K.log" 2>&1
  echo "$K exit $?" >> "$LOG"; grep -v "^\s*$" "$OUT/$K.log" | head -100 >> "$LOG"
done
cd "$REPO"; echo "livery-reveal-1 DONE" >> "$LOG"; cat "$LOG"
