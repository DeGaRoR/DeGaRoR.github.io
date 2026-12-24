#!/bin/bash
# livery-defmap-2 (* Livery, 24 Dec): A0's question - which materials got ?defmap=1's white map on the cessnaF build's flown
# model (garage + after the roll-out), skin included or not. The node page (tools/_page_node.js), claude/defmap-wip 3617dd964,
# built. Never commits; writes only ci/livery-defmap-2/. Usage from the repo root of a full clone: bash livery_defmap_2.sh
set -u
REPO=$(pwd); OUT=$REPO/ci/livery-defmap-2; mkdir -p "$OUT"; LOG=$OUT/summary.txt
C=3617dd9644ae1cf35d1790550f3b5dfc4065c2d1
git fetch -q origin claude/defmap-wip || true
WT=$REPO/../livery-defmap2-wt
[ -d "$WT" ] || git worktree add -q --detach "$WT" $C
cd "$WT" && git checkout -q -f --detach "$C" && git clean -fdq flyDiy
echo "livery-defmap-2: HEAD $(git rev-parse HEAD) (want $C)" > "$LOG"
[ "$(git rev-parse HEAD)" = "$C" ] || { echo "CHECKOUT FAILED" >> "$LOG"; exit 1; }
(cd flyDiy && node tools/build.js > "$OUT/build.log" 2>&1) || echo "BUILD FAILED" >> "$LOG"
cd flyDiy
timeout 2400 node --max-old-space-size=4096 "$REPO/jobs/defmap_probe.js" bugReports/cessnaFloatsWOrks.json "$OUT/probe.json" > "$OUT/probe.log" 2>&1
echo "probe exit $?" >> "$LOG"
cd "$REPO"
{ grep -v "^\s*$" "$OUT/probe.log" | head -120; echo "livery-defmap-2 DONE"; } >> "$LOG"
cat "$LOG"
