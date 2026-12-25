#!/bin/bash
cd "/tmp/claude-0/s/037449165271/scratchpad/ld4/repo/../livery-diffs4-wt" || exit 125
git clean -fdq flyDiy; rm -rf flyDiy/tools/.joincache
h=$(git rev-parse HEAD)
(cd flyDiy && node tools/build.js > "/tmp/claude-0/s/037449165271/scratchpad/ld4/repo/ci/livery-diffs-4/build_${h:0:10}.log" 2>&1) || { echo "PRED ${h:0:10} BUILD FAILED (skip)" >> "/tmp/claude-0/s/037449165271/scratchpad/ld4/repo/ci/livery-diffs-4/summary.txt"; git checkout -q -f -- .; exit 125; }
cp "/tmp/claude-0/s/037449165271/scratchpad/ld4/repo/ci/livery-diffs-4/pinned_pushpull.json" "flyDiy/tools/fixtures/test_copies/build_v10_engcfg_pushpull_2026-10-22.json"
(cd flyDiy && timeout 600 node --max-old-space-size=4096 "/tmp/claude-0/s/037449165271/scratchpad/ld4/repo/jobs/savedvsload.js" "/tmp/claude-0/s/037449165271/scratchpad/ld4/repo/../livery-diffs4-wt/flyDiy" "tools/fixtures/test_copies/build_v10_engcfg_pushpull_2026-10-22.json" > "/tmp/claude-0/s/037449165271/scratchpad/ld4/repo/ci/livery-diffs-4/B_${h:0:10}.txt" 2>&1)
git checkout -q -f -- .
n=$(grep -c "cooling.heads" "/tmp/claude-0/s/037449165271/scratchpad/ld4/repo/ci/livery-diffs-4/B_${h:0:10}.txt")
grep -q "differences" "/tmp/claude-0/s/037449165271/scratchpad/ld4/repo/ci/livery-diffs-4/B_${h:0:10}.txt" || { echo "PRED ${h:0:10} NO VERDICT (skip)" >> "/tmp/claude-0/s/037449165271/scratchpad/ld4/repo/ci/livery-diffs-4/summary.txt"; exit 125; }
echo "PRED ${h:0:10} heads-rows $n  $(git log -1 --format=%s HEAD | cut -c1-120)" >> "/tmp/claude-0/s/037449165271/scratchpad/ld4/repo/ci/livery-diffs-4/summary.txt"
[ "$n" = "0" ] && exit 0 || exit 1
